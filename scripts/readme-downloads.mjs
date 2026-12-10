import fs from 'node:fs'

// Keeps the README's download buttons and table pointing at the current
// release. Asset names carry the version, so the links have to as well.
//   node scripts/readme-downloads.mjs          rewrite both blocks for package.json's version
//   node scripts/readme-downloads.mjs --check  fail if either block is out of date
// `npm version` runs the rewrite automatically (see the "version" script).

const readmeUrl = new URL('../README.md', import.meta.url)
const { version } = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const base = `https://github.com/dluss/imger/releases/download/v${version}`

// GitHub replaces spaces in uploaded asset names with dots, so the portable
// build "IMGer <version>.exe" is served as "IMGer.<version>.exe".
const assets = {
  windows: `IMGer-Setup-${version}.exe`,
  portable: `IMGer.${version}.exe`,
  arm64: `IMGer-${version}-arm64.dmg`,
  x64: `IMGer-${version}-x64.dmg`,
}
const url = (asset) => `${base}/${assets[asset]}`

const blocks = {
  'download-buttons': [
    '<p align="center">',
    `  <a href="${url('windows')}"><img src="docs/buttons/windows.svg" height="60" alt="Download for Windows" /></a>`,
    `  <a href="${url('arm64')}"><img src="docs/buttons/macos-apple-silicon.svg" height="60" alt="Download for Mac with Apple silicon" /></a>`,
    `  <a href="${url('x64')}"><img src="docs/buttons/macos-intel.svg" height="60" alt="Download for Mac with Intel processor" /></a>`,
    '</p>',
  ].join('\n'),
  downloads: [
    '| Platform | Download | Hardware |',
    '| --- | --- | --- |',
    `| Windows installer | [${assets.windows}](${url('windows')}) | Windows 10 and 11, x64 |`,
    `| Windows portable | [${assets.portable}](${url('portable')}) | Windows 10 and 11, x64, no install |`,
    `| macOS Apple silicon | [${assets.arm64}](${url('arm64')}) | M1, M2, M3, M4, and newer Apple chips |`,
    `| macOS Intel | [${assets.x64}](${url('x64')}) | Intel Macs |`,
  ].join('\n'),
}

// Work on LF text: a Windows checkout has CRLF line endings, which would
// otherwise never match the generated blocks.
const raw = fs.readFileSync(readmeUrl, 'utf8')
const eol = raw.includes('\r\n') ? '\r\n' : '\n'
const readme = raw.replace(/\r\n/g, '\n')
let updated = readme
for (const [name, body] of Object.entries(blocks)) {
  const start = `<!-- ${name}:start -->`
  const end = `<!-- ${name}:end -->`
  const from = updated.indexOf(start)
  const to = updated.indexOf(end)
  if (from === -1 || to === -1) {
    console.error(`README.md is missing the ${start} / ${end} markers.`)
    process.exit(1)
  }
  updated = updated.slice(0, from) + `${start}\n${body}\n${end}` + updated.slice(to + end.length)
}

if (process.argv.includes('--check')) {
  if (updated !== readme) {
    console.error(`README download links are not for v${version}. Run: node scripts/readme-downloads.mjs`)
    process.exit(1)
  }
  console.log(`README download links verified for v${version}.`)
} else if (updated !== readme) {
  fs.writeFileSync(readmeUrl, updated.replace(/\n/g, eol))
  console.log(`README download links updated to v${version}.`)
}
