import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

// Turns raw captures from capture-screenshots.cjs into README images:
// rounded window corners, a soft drop shadow, a transparent background (so
// they sit well on GitHub's light and dark themes), and a theme gallery.
//   node scripts/compose-screenshots.mjs <rawDir> [outDir=docs/screenshots]

const [rawDir, outDir = 'docs/screenshots'] = process.argv.slice(2)
if (!rawDir) throw new Error('Usage: node scripts/compose-screenshots.mjs <rawDir> [outDir]')
fs.mkdirSync(outDir, { recursive: true })

const raw = (name) => path.join(rawDir, `${name}.png`)

async function framed(input, width) {
  const window = await sharp(input).resize(width).toBuffer()
  const { height } = await sharp(window).metadata()
  const radius = Math.round(width * 0.009)
  const pad = Math.round(width * 0.03)
  const mask = Buffer.from(
    `<svg width="${width}" height="${height}"><rect width="${width}" height="${height}" rx="${radius}" ry="${radius}"/></svg>`
  )
  const border = Buffer.from(
    `<svg width="${width}" height="${height}"><rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="${radius}" ry="${radius}" fill="none" stroke="rgba(255,255,255,0.12)"/></svg>`
  )
  const rounded = await sharp(window)
    .ensureAlpha()
    .composite([{ input: mask, blend: 'dest-in' }, { input: border }])
    .png()
    .toBuffer()
  const shadow = await sharp({
    create: { width: width + pad * 2, height: height + pad * 2, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([{
      input: Buffer.from(
        `<svg width="${width}" height="${height}"><rect width="${width}" height="${height}" rx="${radius}" fill="rgba(0,0,0,0.45)"/></svg>`
      ),
      left: pad,
      top: Math.round(pad * 1.25),
    }])
    .png()
    .toBuffer()
  return sharp(shadow)
    .blur(pad / 2.5)
    .composite([{ input: rounded, left: pad, top: pad }])
    .png()
    .toBuffer()
}

async function save(buffer, name) {
  const file = path.join(outDir, `${name}.webp`)
  await sharp(buffer).webp({ quality: 88, alphaQuality: 90, effort: 6 }).toFile(file)
  console.log(`${file}  ${Math.round(fs.statSync(file).size / 1024)} KB`)
}

await save(await framed(raw('home'), 1600), 'hero')
for (const name of ['remove-background', 'compress', 'extract-frame']) {
  await save(await framed(raw(name), 1400), name)
}

// Theme gallery: four home screens in a 2x2 grid.
const themes = ['theme-hikari', 'theme-aura', 'theme-yoru', 'theme-mineral']
const tiles = await Promise.all(themes.map((name) => framed(raw(name), 800)))
const tile = await sharp(tiles[0]).metadata()
const gap = -Math.round(tile.width * 0.03) // overlap the transparent shadow padding
const gallery = await sharp({
  create: {
    width: tile.width * 2 + gap,
    height: tile.height * 2 + gap,
    channels: 4,
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  },
})
  .composite(tiles.map((input, index) => ({
    input,
    left: (index % 2) * (tile.width + gap),
    top: Math.floor(index / 2) * (tile.height + gap),
  })))
  .png()
  .toBuffer()
await save(gallery, 'themes')
