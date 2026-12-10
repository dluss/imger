import fs from 'node:fs'

// Keeps the README's download table pointing at the current release.
// Asset names carry the version, so the links have to as well.
//   node scripts/readme-downloads.mjs          rewrite the table for package.json's version
//   node scripts/readme-downloads.mjs --check  fail if the table is out of date
// `npm version` runs the rewrite automatically (see the "version" script).

const readmeUrl = new URL('../README.md', import.meta.url)
const { version } = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const START = '<!-- downloads:start -->'
const END = '<!-- downloads:end -->'
const base = `https://github.com/dluss/imger/releases/download/v${version}`

// GitHub replaces spaces in uploaded asset names with dots, so the portable
// build "IMGer <version>.exe" is served as "IMGer.<version>.exe".
const rows = [
  ['Windows installer', `IMGer-Setup-${version}.exe`, 'Windows 10 and 11, x64'],
  ['Windows portable', `IMGer.${version}.exe`, 'Windows 10 and 11, x64, no install'],
  ['macOS Apple silicon', `IMGer-${version}-arm64.dmg`, 'M1, M2, M3, M4, and newer Apple chips'],
  ['macOS Intel', `IMGer-${version}-x64.dmg`, 'Intel Macs'],
]

const table = [
  START,
  '| Platform | Download | Hardware |',
  '| --- | --- | --- |',
  ...rows.map(([platform, file, hardware]) => `| ${platform} | [${file}](${base}/${file}) | ${hardware} |`),
  END,
].join('\n')

const readme = fs.readFileSync(readmeUrl, 'utf8')
const start = readme.indexOf(START)
const end = readme.indexOf(END)
if (start === -1 || end === -1) {
  console.error(`README.md is missing the ${START} / ${END} markers.`)
  process.exit(1)
}
const updated = readme.slice(0, start) + table + readme.slice(end + END.length)

if (process.argv.includes('--check')) {
  if (updated !== readme) {
    console.error(`README download links are not for v${version}. Run: node scripts/readme-downloads.mjs`)
    process.exit(1)
  }
  console.log(`README download links verified for v${version}.`)
} else if (updated !== readme) {
  fs.writeFileSync(readmeUrl, updated)
  console.log(`README download links updated to v${version}.`)
}
