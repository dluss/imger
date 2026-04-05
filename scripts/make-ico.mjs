/**
 * Generates a proper multi-resolution .ico from resources/ico-transparent.png
 * Uses sharp (already a project dependency) — run with: node scripts/make-ico.mjs
 */
import sharp from 'sharp'
import { readFileSync, writeFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = join(__dirname, '..')

const INPUT  = join(root, 'resources', 'ico-transparent.png')
const OUTPUT = join(root, 'resources', 'icon.ico')

const SIZES = [16, 24, 32, 48, 64, 128, 256]

async function buildIco() {
  console.log('Reading source PNG…')

  const pngBuffers = await Promise.all(
    SIZES.map(size =>
      sharp(INPUT)
        .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png()
        .toBuffer()
    )
  )

  // Build ICO binary — modern format stores PNG chunks directly (Vista+)
  const headerSize   = 6
  const dirEntrySize = 16
  const dirSize      = dirEntrySize * SIZES.length
  const dataOffset   = headerSize + dirSize

  // ICONDIR header
  const header = Buffer.alloc(headerSize)
  header.writeUInt16LE(0, 0) // reserved
  header.writeUInt16LE(1, 2) // type: 1 = icon
  header.writeUInt16LE(SIZES.length, 4)

  // Directory entries + collect image buffers
  const dirEntries = []
  let offset = dataOffset

  for (let i = 0; i < SIZES.length; i++) {
    const size = SIZES[i]
    const buf  = pngBuffers[i]
    const entry = Buffer.alloc(dirEntrySize)
    entry.writeUInt8(size === 256 ? 0 : size, 0)  // width  (0 = 256)
    entry.writeUInt8(size === 256 ? 0 : size, 1)  // height (0 = 256)
    entry.writeUInt8(0, 2)   // color count
    entry.writeUInt8(0, 3)   // reserved
    entry.writeUInt16LE(1, 4)  // planes
    entry.writeUInt16LE(32, 6) // bit count
    entry.writeUInt32LE(buf.length, 8)  // bytes in resource
    entry.writeUInt32LE(offset, 12)     // offset
    dirEntries.push(entry)
    offset += buf.length
  }

  const ico = Buffer.concat([header, ...dirEntries, ...pngBuffers])
  writeFileSync(OUTPUT, ico)
  console.log(`✓ Written ${OUTPUT} (${(ico.length / 1024).toFixed(1)} KB, ${SIZES.length} sizes)`)
}

buildIco().catch(err => { console.error(err); process.exit(1) })
