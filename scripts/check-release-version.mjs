import fs from 'node:fs'

const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const refName = process.env.GITHUB_REF_NAME || process.argv[2] || ''

if (!refName) {
  console.log(`Package version: ${pkg.version}`)
  process.exit(0)
}

const tagVersion = refName.startsWith('v') ? refName.slice(1) : refName
if (tagVersion !== pkg.version) {
  console.error(`Release tag ${refName} does not match package version ${pkg.version}.`)
  console.error(`Update package.json/package-lock.json first, then create tag v${pkg.version}.`)
  process.exit(1)
}

console.log(`Release version verified: ${refName}`)
