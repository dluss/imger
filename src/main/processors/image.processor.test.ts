import { createRequire } from 'module'
import os from 'os'
import path from 'path'
import fs from 'fs/promises'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { compressImage, getOutputExtension, inspectImage, isHeicPath } from './image.processor'

const require = createRequire(import.meta.url)
const sharp = require('sharp') as typeof import('sharp').default

describe('HEIC input handling', () => {
  it('recognizes HEIC and HEIF extensions case-insensitively', () => {
    expect(isHeicPath('photo.HEIC')).toBe(true)
    expect(isHeicPath('photo.heif')).toBe(true)
    expect(isHeicPath('photo.avif')).toBe(false)
  })

  it('uses JPEG when an HEIC source cannot preserve its original encoder', () => {
    expect(getOutputExtension('photo.heic')).toBe('jpg')
    expect(getOutputExtension('photo.heic', 'webp')).toBe('webp')
    expect(getOutputExtension('photo.png')).toBe('png')
  })

  it.skipIf(!process.env.IMGER_HEIC_SMOKE)('decodes a real HEIC fixture off the main thread', async () => {
    const result = await inspectImage(process.env.IMGER_HEIC_SMOKE!)
    expect(result.width).toBeGreaterThan(0)
    expect(result.height).toBeGreaterThan(0)
    expect(result.format).toBe('heic')
    expect(result.preview).toMatch(/^data:image\/webp;base64,/)
  })
})

describe('compression never inflates the output', () => {
  let dir = ''
  let outDir = ''

  /** Smooth, photo-like content — the case where PNG palette quantisation backfires. */
  const photoish = (width: number, height: number): ReturnType<typeof sharp> => {
    const raw = Buffer.alloc(width * height * 3)
    for (let i = 0; i < width * height; i += 1) {
      const x = i % width
      const y = Math.floor(i / width)
      const v = 128 + 90 * Math.sin(x / 300) * Math.cos(y / 380)
      raw[i * 3] = Math.max(0, Math.min(255, v * 1.05))
      raw[i * 3 + 1] = Math.max(0, Math.min(255, v * 0.88))
      raw[i * 3 + 2] = Math.max(0, Math.min(255, v * 0.76))
    }
    return sharp(raw, { raw: { width, height, channels: 3 } })
  }

  beforeAll(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), 'imger-compress-'))
    outDir = path.join(dir, 'out')
  })

  afterAll(async () => {
    await fs.rm(dir, { recursive: true, force: true })
  })

  it('keeps a photographic PNG from growing', async () => {
    const src = path.join(dir, 'photo.png')
    await photoish(1080, 1350).png({ compressionLevel: 9 }).toFile(src)

    const result = await compressImage(src, outDir, {})

    expect(result.error).toBeUndefined()
    expect(result.outputSize).toBeLessThanOrEqual(result.originalSize!)
  })

  it('keeps an already-optimised JPEG from growing', async () => {
    const src = path.join(dir, 'photo.jpg')
    await photoish(1080, 1350).jpeg({ quality: 40 }).toFile(src)

    // Default quality is 82 — above the source's, so a naive re-encode inflates.
    const result = await compressImage(src, outDir, {})

    expect(result.error).toBeUndefined()
    expect(result.outputSize).toBeLessThanOrEqual(result.originalSize!)
  })

  it('keeps a phone JPEG from growing when converted to WebP at 100%', async () => {
    // Sensor-like noise is what a high-quality re-encode spends bytes on.
    const width = 480
    const height = 600
    const raw = Buffer.alloc(width * height * 3)
    let seed = 7
    for (let i = 0; i < raw.length; i += 1) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff
      raw[i] = 110 + (seed % 60)
    }
    const src = path.join(dir, 'phone.jpg')
    await sharp(raw, { raw: { width, height, channels: 3 } }).jpeg({ quality: 70 }).toFile(src)
    const naive = await sharp(src).webp({ quality: 100, effort: 6, smartSubsample: true }).toBuffer()
    const original = (await fs.stat(src)).size
    expect(naive.length).toBeGreaterThan(original) // the case this test guards

    const result = await compressImage(src, outDir, { format: 'webp', quality: 100 })

    expect(result.error).toBeUndefined()
    expect(result.outputSize).toBeLessThan(original)
  }, 60_000) // several WebP encodes; slow CI runners need the headroom

  it('still shrinks a PNG that palette quantisation genuinely helps', async () => {
    const src = path.join(dir, 'flat.png')
    await sharp({
      create: { width: 800, height: 600, channels: 3, background: { r: 20, g: 90, b: 200 } },
    })
      .png({ compressionLevel: 0 })
      .toFile(src)

    const result = await compressImage(src, outDir, {})

    expect(result.error).toBeUndefined()
    expect(result.outputSize).toBeLessThan(result.originalSize!)
  })
})
