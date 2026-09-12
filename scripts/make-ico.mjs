/**
 * Builds every production icon from the approved transparent master.
 * Run with: node scripts/make-ico.mjs
 */
import sharp from 'sharp'
import { writeFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const scriptDirectory = dirname(fileURLToPath(import.meta.url))
const root = join(scriptDirectory, '..')
const source = join(root, 'resources', 'icon-source.png')
const packageIcon = join(root, 'resources', 'ico-transparent.png')
const windowsIcon = join(root, 'resources', 'icon.ico')
const rendererIcons = [
  join(root, 'src', 'renderer', 'src', 'assets', 'icon.png'),
  join(root, 'src', 'renderer', 'public', 'icon.png'),
]

const icoSizes = [16, 24, 32, 48, 64, 128, 256]

const renderPng = (size) => sharp(source)
  .resize(size, size, {
    fit: 'contain',
    background: { r: 0, g: 0, b: 0, alpha: 0 },
    kernel: sharp.kernel.lanczos3,
  })
  .png({ compressionLevel: 9, adaptiveFiltering: true })
  .toBuffer()

async function buildIcons() {
  const [packagePng, rendererPng, ...icoPngs] = await Promise.all([
    renderPng(1024),
    renderPng(512),
    ...icoSizes.map(renderPng),
  ])

  writeFileSync(packageIcon, packagePng)
  rendererIcons.forEach((path) => writeFileSync(path, rendererPng))

  const headerSize = 6
  const directoryEntrySize = 16
  const dataOffset = headerSize + directoryEntrySize * icoSizes.length
  const header = Buffer.alloc(headerSize)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(icoSizes.length, 4)

  let offset = dataOffset
  const directoryEntries = icoSizes.map((size, index) => {
    const png = icoPngs[index]
    const entry = Buffer.alloc(directoryEntrySize)
    entry.writeUInt8(size === 256 ? 0 : size, 0)
    entry.writeUInt8(size === 256 ? 0 : size, 1)
    entry.writeUInt8(0, 2)
    entry.writeUInt8(0, 3)
    entry.writeUInt16LE(1, 4)
    entry.writeUInt16LE(32, 6)
    entry.writeUInt32LE(png.length, 8)
    entry.writeUInt32LE(offset, 12)
    offset += png.length
    return entry
  })

  writeFileSync(windowsIcon, Buffer.concat([header, ...directoryEntries, ...icoPngs]))
  console.log(`Built transparent app icons with ${icoSizes.length} Windows sizes.`)
}

buildIcons().catch((error) => {
  console.error(error)
  process.exit(1)
})
