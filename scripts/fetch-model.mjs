import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { pipeline } from 'node:stream/promises'
import path from 'node:path'
import { Readable } from 'node:stream'
import { fileURLToPath } from 'node:url'

// The BiRefNet weights are ~224 MB, so they are distributed as a release asset
// rather than committed. resources/models/model.json is the single source of
// truth for which artifact is expected; the checksum there is the same one the
// app enforces at load time in background.processor.ts.
const modelsDirectory = fileURLToPath(new URL('../resources/models/', import.meta.url))
const manifest = JSON.parse(fs.readFileSync(path.join(modelsDirectory, 'model.json'), 'utf8'))
const destination = path.join(modelsDirectory, manifest.artifact)

// The upstream Hugging Face repo publishes PyTorch weights only, so the ONNX
// export cannot be fetched from there. This release asset is the artifact the
// checksum in model.json pins, and is the only source for it.
const sources = [manifest.download]

// Release assets of a private repository are not served from the public
// download URL. When a token is available (GITHUB_TOKEN in CI), resolve the
// asset through the API instead. undici drops the Authorization header on the
// cross-origin redirect to storage, so the token is never sent there.
const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN

async function resolveAuthenticatedSource() {
  const match = /^https:\/\/github\.com\/([^/]+)\/([^/]+)\/releases\/download\/([^/]+)\/([^/]+)$/.exec(manifest.download)
  if (!token || !match) return null
  const [, owner, repo, tag, name] = match
  const headers = { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' }
  const response = await fetch(`https://api.github.com/repos/${owner}/${repo}/releases/tags/${tag}`, { headers })
  if (!response.ok) throw new Error(`release ${tag}: HTTP ${response.status} ${response.statusText}`)
  const asset = (await response.json()).assets?.find((candidate) => candidate.name === name)
  if (!asset) throw new Error(`release ${tag} has no asset named ${name}`)
  return {
    url: asset.url,
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/octet-stream' },
  }
}

async function sha256(file) {
  const hash = createHash('sha256')
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk)
  return hash.digest('hex')
}

async function verified(file) {
  if (!fs.existsSync(file)) return false
  return (await sha256(file)) === manifest.sha256
}

async function download(url, file, headers = {}) {
  const response = await fetch(url, { redirect: 'follow', headers })
  if (!response.ok || !response.body) throw new Error(`HTTP ${response.status} ${response.statusText}`)
  const total = Number(response.headers.get('content-length')) || 0
  let received = 0
  let lastReport = 0
  const body = Readable.fromWeb(response.body)
  body.on('data', (chunk) => {
    received += chunk.length
    const megabytes = received / 1_000_000
    if (megabytes - lastReport < 25) return
    lastReport = megabytes
    const suffix = total ? ` of ${Math.round(total / 1_000_000)} MB` : ''
    process.stdout.write(`  ${Math.round(megabytes)} MB${suffix}\n`)
  })
  await pipeline(body, fs.createWriteStream(file))
}

if (await verified(destination)) {
  console.log(`${manifest.name} is already present and matches its checksum.`)
  process.exit(0)
}

if (process.env.IMGER_SKIP_MODEL_DOWNLOAD === '1') {
  console.log('IMGER_SKIP_MODEL_DOWNLOAD=1 is set; skipping the background removal model.')
  console.log('Background removal stays disabled until you run: npm run fetch:model')
  process.exit(0)
}

fs.mkdirSync(path.dirname(destination), { recursive: true })
const temporary = `${destination}.partial`
const failures = []

const attempts = sources.map((url) => async () => ({ url, headers: {} }))
if (token) attempts.unshift(resolveAuthenticatedSource)

for (const attempt of attempts) {
  let url = manifest.download
  try {
    const source = await attempt()
    if (!source) continue
    url = source.url
    console.log(`Fetching ${manifest.name} (~224 MB) from ${new URL(url).host}...`)
    await download(url, temporary, source.headers)
    const digest = await sha256(temporary)
    if (digest !== manifest.sha256) throw new Error(`checksum mismatch (got ${digest})`)
    fs.renameSync(temporary, destination)
    console.log(`${manifest.name} verified and installed.`)
    process.exit(0)
  } catch (error) {
    failures.push(`${new URL(url).host}: ${error instanceof Error ? error.message : String(error)}`)
    fs.rmSync(temporary, { force: true })
  }
}

console.error(`Could not obtain ${manifest.artifact}:`)
for (const failure of failures) console.error(`- ${failure}`)
console.error('')
console.error('Everything except background removal still works. Retry with: npm run fetch:model')
console.error(`Or download ${manifest.artifact} manually from`)
console.error(`  ${manifest.download}`)
console.error(`and place it in resources/models/.`)
// A failed download must not break `npm ci`; the app degrades to "model missing".
process.exit(0)
