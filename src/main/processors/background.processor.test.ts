import fs from 'fs/promises'
import os from 'os'
import path from 'path'
import { createRequire } from 'module'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  contentExtent,
  decontaminateEdges,
  inferenceSessionOptions,
  refineAlphaValue,
  removeImageBackground,
  resolveBackgroundModelPath,
} from './background.processor'

const require = createRequire(import.meta.url)
const sharp = require('sharp') as typeof import('sharp').default

describe('inference session options', () => {
  it('disables the CPU memory arena only on Apple silicon', () => {
    expect(inferenceSessionOptions('darwin', 'arm64')).toMatchObject({
      enableCpuMemArena: false,
      enableMemPattern: false,
    })
    for (const [platform, arch] of [['darwin', 'x64'], ['win32', 'x64'], ['linux', 'x64']] as const) {
      expect(inferenceSessionOptions(platform, arch)).not.toHaveProperty('enableCpuMemArena')
    }
  })
})

describe('background matte refinement', () => {
  let smokeDir = ''

  beforeAll(async () => {
    if (process.env.IMGER_BACKGROUND_SMOKE) {
      smokeDir = await fs.mkdtemp(path.join(os.tmpdir(), 'imger-background-'))
    }
  })

  afterAll(async () => {
    if (smokeDir) await fs.rm(smokeDir, { recursive: true, force: true })
  })

  it('keeps solid foreground and removes empty background', () => {
    expect(refineAlphaValue(0, 'balanced', true)).toBe(0)
    expect(refineAlphaValue(255, 'balanced', true)).toBe(255)
  })

  it('retains more translucent detail in detail mode', () => {
    const source = 72
    expect(refineAlphaValue(source, 'detail', false)).toBeGreaterThan(
      refineAlphaValue(source, 'balanced', false)
    )
  })

  it('preserves soft shadow opacity when requested', () => {
    const source = 32
    expect(refineAlphaValue(source, 'balanced', true)).toBeGreaterThan(
      refineAlphaValue(source, 'balanced', false)
    )
  })

  it('gives product cutouts a firmer edge', () => {
    expect(refineAlphaValue(210, 'crisp', false)).toBeGreaterThan(210)
    expect(refineAlphaValue(35, 'crisp', false)).toBeLessThan(35)
  })

  it('gives balanced a tighter edge ramp than detail', () => {
    // Halo width is set by how many input levels stay mid-alpha. Detail keeps
    // the ramp wide for fur; balanced must pull it in or edges read as a glow.
    const midRange = (edge: 'detail' | 'balanced'): number => {
      let count = 0
      for (let byte = 0; byte <= 255; byte += 1) {
        const value = refineAlphaValue(byte, edge, false)
        if (value > 8 && value < 247) count += 1
      }
      return count
    }
    expect(midRange('balanced')).toBeLessThan(midRange('detail'))
  })

  it('keeps the shadow floor from widening the balanced edge ramp', () => {
    // Preserving shadows must not re-introduce the halo the contrast curve
    // removes: a matte value that reads as background has to stay transparent,
    // and the ramp above the shadow band has to match the no-shadow curve.
    expect(refineAlphaValue(10, 'balanced', true)).toBe(0)
    for (const byte of [90, 110, 130, 160, 200]) {
      expect(refineAlphaValue(byte, 'balanced', true)).toBe(
        refineAlphaValue(byte, 'balanced', false)
      )
    }
  })

  it('still lifts a broad cast shadow into visible alpha', () => {
    // The shadow band itself must survive, or preserveShadows does nothing.
    expect(refineAlphaValue(50, 'balanced', true)).toBeGreaterThan(
      refineAlphaValue(50, 'balanced', false)
    )
  })

  it('clears backdrop tint from wispy pixels with no solid neighbour', () => {
    // Hair and netting leave low-alpha pixels several px from anything opaque.
    // Those were skipped entirely, which is what left a grey halo around them.
    const width = 24
    const height = 24
    const data = Buffer.alloc(width * height * 4)
    const backdrop = [206, 196, 186]

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const index = (y * width + x) * 4
        // A lone wisp in the middle: partly transparent, with no fully-opaque
        // pixel anywhere near it. Its colour is what a camera records - the
        // dark strand blended over the pale backdrop - so un-mixing must
        // recover the strand rather than leave the backdrop tint behind.
        const isWisp = x === 12 && y >= 10 && y <= 13
        if (isWisp) {
          const a = 70 / 255
          const strand = [40, 30, 25]
          for (let channel = 0; channel < 3; channel += 1) {
            data[index + channel] = Math.round(strand[channel] * a + backdrop[channel] * (1 - a))
          }
          data[index + 3] = 70
        } else {
          data[index] = backdrop[0]
          data[index + 1] = backdrop[1]
          data[index + 2] = backdrop[2]
          data[index + 3] = 0
        }
      }
    }

    decontaminateEdges({ data, width, height, channels: 4 })

    const wisp = (11 * width + 12) * 4
    const tint =
      Math.abs(data[wisp] - backdrop[0]) +
      Math.abs(data[wisp + 1] - backdrop[1]) +
      Math.abs(data[wisp + 2] - backdrop[2])
    // Un-mixing should recover something close to the true strand colour
    // rather than leaving the observed backdrop-tinted blend.
    expect(tint).toBeGreaterThan(60)
    expect(data[wisp]).toBeLessThan(120)
  })

  it('un-mixes a light backdrop out of a soft edge ramp', () => {
    // The halo case: a multi-pixel soft ramp against a light studio wall, so
    // the pixels a blend would reference are themselves contaminated. Pulling
    // toward that average can only interpolate and leaves a share of the wall
    // behind, which reads as a bright rim once composited on a dark backdrop.
    const width = 40
    const height = 40
    const data = Buffer.alloc(width * height * 4)
    const backdrop = [190, 183, 177]
    const subject = [110, 88, 74]
    // A three-pixel ramp, matching the matte's real edge width.
    const ramp = [0.25, 0.55, 0.85]

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const index = (y * width + x) * 4
        const rampIndex = x - 17
        if (x >= 20) {
          data[index] = subject[0]
          data[index + 1] = subject[1]
          data[index + 2] = subject[2]
          data[index + 3] = 255
        } else if (rampIndex >= 0 && rampIndex < ramp.length) {
          const a = ramp[rampIndex]
          for (let channel = 0; channel < 3; channel += 1) {
            data[index + channel] = Math.round(
              subject[channel] * a + backdrop[channel] * (1 - a)
            )
          }
          data[index + 3] = Math.round(a * 255)
        } else {
          data[index] = backdrop[0]
          data[index + 1] = backdrop[1]
          data[index + 2] = backdrop[2]
          data[index + 3] = 0
        }
      }
    }

    decontaminateEdges({ data, width, height, channels: 4 })

    // The outermost ramp pixel is the one that shows as halo: lowest alpha,
    // furthest from anything solid, most backdrop in the recorded blend. The
    // alpha is known exactly here, so un-mixing has a single right answer and
    // the recovered colour should land on the subject rather than merely lean
    // toward it -- a partial pull leaves the residue that reads as a rim.
    const outer = (20 * width + 17) * 4
    const residue =
      Math.abs(data[outer] - subject[0]) +
      Math.abs(data[outer + 1] - subject[1]) +
      Math.abs(data[outer + 2] - subject[2])
    expect(residue).toBeLessThanOrEqual(12)
  })

  it('resolves the bundled model from the repo in development', async () => {
    const resolved = resolveBackgroundModelPath(false)
    expect(resolved.endsWith(path.join('resources', 'models', 'birefnet-lite-matting.onnx'))).toBe(true)
    await expect(fs.access(resolved)).resolves.toBeUndefined()
  })

  it('resolves the model from resourcesPath once packaged', () => {
    const proc = process as NodeJS.Process & { resourcesPath?: string }
    const original = proc.resourcesPath
    proc.resourcesPath = path.join(os.tmpdir(), 'imger-resources')
    try {
      expect(resolveBackgroundModelPath(true)).toBe(
        path.join(proc.resourcesPath, 'models', 'birefnet-lite-matting.onnx')
      )
    } finally {
      if (original === undefined) delete (proc as { resourcesPath?: string }).resourcesPath
      else proc.resourcesPath = original
    }
  })

  it('writes a full-size matte without striping or row misalignment', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'imger-bg-shape-'))
    try {
      const src = path.join(dir, 'input.png')
      await sharp({
        create: { width: 640, height: 481, channels: 3, background: { r: 238, g: 238, b: 236 } },
      })
        .composite([
          {
            input: await sharp({
              create: { width: 300, height: 300, channels: 3, background: { r: 24, g: 24, b: 26 } },
            }).png().toBuffer(),
            left: 170,
            top: 90,
          },
        ])
        .png()
        .toFile(src)

      const result = await removeImageBackground(src, dir, { model: 'medium', edge: 'balanced' })
      expect(result.error).toBeUndefined()

      const { data, info } = await sharp(result.outPath)
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true })
      expect(info.width).toBe(640)
      expect(info.height).toBe(481)

      // A mask indexed at the wrong channel stride walks through the matte at a
      // fraction of the real rate, which shows up as high-frequency alternation
      // between vertically adjacent pixels. A correctly aligned matte is smooth.
      let jagged = 0
      for (let y = 1; y < info.height; y += 1) {
        for (let x = 0; x < info.width; x += 1) {
          const prev = data[((y - 1) * info.width + x) * 4 + 3]
          const curr = data[(y * info.width + x) * 4 + 3]
          if (Math.abs(curr - prev) > 96) jagged += 1
        }
      }
      const ratio = jagged / (info.width * info.height)
      expect(ratio).toBeLessThan(0.01)
    } finally {
      await fs.rm(dir, { recursive: true, force: true })
    }
  }, 300_000) // real CPU inference; GitHub's Intel macOS runners need over a minute

  it('maps a non-square subject back to its true position', async () => {
    // Registration is a pure geometry property: a letterboxed mask must map
    // back onto the source without scaling the padding over the image. Assert
    // it directly instead of depending on what the model segments.
    const width = 900
    const height = 420
    const extent = contentExtent(width, height)

    // 'contain' fits the long edge, so the content fills one axis exactly.
    expect(Math.max(extent.width, extent.height)).toBe(1024)
    // Aspect ratio must survive the trip into model space.
    expect(extent.width / extent.height).toBeCloseTo(width / height, 2)

    const square = contentExtent(500, 500)
    expect(square.width).toBe(1024)
    expect(square.height).toBe(1024)

    const tall = contentExtent(300, 900)
    expect(tall.height).toBe(1024)
    expect(tall.width / tall.height).toBeCloseTo(300 / 900, 2)
  })

  it.skipIf(!process.env.IMGER_BACKGROUND_SMOKE)('runs the local model and writes a transparent PNG', async () => {
    const result = await removeImageBackground(process.env.IMGER_BACKGROUND_SMOKE!, smokeDir, {
      model: 'medium',
      edge: 'detail',
      preserveShadows: true,
    })
    expect(result.error).toBeUndefined()
    expect(result.outPath).toMatch(/-cutout\.png$/)
    expect((await fs.stat(result.outPath)).size).toBeGreaterThan(0)
    const { data, info } = await sharp(result.outPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    let minAlpha = 255
    let maxAlpha = 0
    for (let pixel = 0; pixel < info.width * info.height; pixel += 1) {
      minAlpha = Math.min(minAlpha, data[pixel * 4 + 3])
      maxAlpha = Math.max(maxAlpha, data[pixel * 4 + 3])
    }
    expect(minAlpha).toBeLessThan(16)
    expect(maxAlpha).toBeGreaterThan(239)
  }, 30_000)
})
