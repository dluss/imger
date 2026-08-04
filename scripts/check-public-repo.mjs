import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const tracked = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
  .split('\0')
  .filter(Boolean)

const forbiddenFiles = [
  { test: (file) => /(^|\/)\.env(\.|$)/i.test(file) && !file.endsWith('.example'), reason: 'tracked environment file' },
  { test: (file) => /\.(p8|p12|cer|mobileprovision)$/i.test(file), reason: 'tracked signing material' },
]

const forbiddenText = [
  { pattern: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/, reason: 'embedded private key' },
  { pattern: /(?:C:\\Users\\|D:\\repo\\)/i, reason: 'local machine path' },
  { pattern: /\bgh[pousr]_[A-Za-z0-9_]{24,}\b/, reason: 'GitHub token-shaped value' },
  { pattern: /\bsk-[A-Za-z0-9_-]{20,}\b/, reason: 'API token-shaped value' },
]

const failures = []

for (const file of tracked) {
  for (const check of forbiddenFiles) {
    if (check.test(file)) failures.push(`${file}: ${check.reason}`)
  }

  let contents
  try {
    contents = readFileSync(file)
  } catch {
    continue
  }
  if (contents.includes(0)) continue

  const text = contents.toString('utf8')
  for (const check of forbiddenText) {
    if (check.pattern.test(text)) failures.push(`${file}: ${check.reason}`)
  }
}

if (failures.length) {
  console.error('Public repository check failed:')
  for (const failure of failures) console.error(`- ${failure}`)
  process.exit(1)
}

console.log(`Public repository check passed (${tracked.length} tracked files scanned).`)
