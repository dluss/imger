import { describe, expect, it } from 'vitest'
import { getOutputExtension, inspectImage, isHeicPath } from './image.processor'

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
