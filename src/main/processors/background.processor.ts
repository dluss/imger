import { createRequire } from 'module'
import { Worker } from 'worker_threads'
import { createHash } from 'crypto'
import { createReadStream, existsSync } from 'fs'
import fs from 'fs/promises'
import path from 'path'

const require = createRequire(import.meta.url)
const sharp = require('sharp') as typeof import('sharp').default
const ort = require('onnxruntime-node') as typeof import('onnxruntime-node')

const MODEL_SIZE = 1024
const MODEL_FILE = 'birefnet-lite-matting.onnx'
const MODEL_SHA256 = '234f71260aacf1dd17922a0fcafbfd64c742e627150845bf90bb561e5cf2ec9b'
const IMAGENET_MEAN = [0.485, 0.456, 0.406] as const
const IMAGENET_STD = [0.229, 0.224, 0.225] as const

export type BackgroundModel = 'small' | 'medium'
export type EdgeTreatment = 'detail' | 'balanced' | 'crisp'

export interface BackgroundRemovalOptions {
  model?: BackgroundModel
  edge?: EdgeTreatment
  preserveShadows?: boolean
  outputBasename?: string
}

export interface BackgroundProgress {
  phase: 'model' | 'cutout' | 'refine' | 'encode'
  percent: number
}

export interface BackgroundResult {
  src: string
  outPath: string
  originalSize?: number
  outputSize?: number
  error?: string
}

interface RawImage {
  data: Buffer
  width: number
  height: number
  channels: 4
}

interface Bounds {
  left: number
  top: number
  width: number
  height: number
}

/**
 * Inference runs on a worker thread: a BiRefNet pass is ~5s of synchronous CPU
 * work, which freezes the window if run on the main thread. The worker is kept
 * alive between cutouts so the ~2s model load is paid only once.
 */
/**
 * onnxruntime's CPU memory arena crashes (SIGTRAP during inference) inside
 * Electron on Apple silicon: it conflicts with the allocator Electron installs
 * there. Plain Node and every other platform are unaffected, so the arena,
 * which makes inference ~20% faster, stays on everywhere else.
 */
export function inferenceSessionOptions(
  platform: NodeJS.Platform = process.platform,
  arch: string = process.arch
): Record<string, unknown> {
  const options: Record<string, unknown> = { executionProviders: ['cpu'], graphOptimizationLevel: 'all' }
  if (platform === 'darwin' && arch === 'arm64') {
    options.enableCpuMemArena = false
    options.enableMemPattern = false
  }
  return options
}

let workerPromise: Promise<Worker> | undefined
let nextRequestId = 0

const WORKER_SOURCE = `
  const { parentPort, workerData } = require('worker_threads');
  const ort = require(workerData.ortPath);
  const MODEL_SIZE = 1024;
  const ready = ort.InferenceSession.create(workerData.modelPath, workerData.sessionOptions);
  parentPort.on('message', async (message) => {
    try {
      const session = await ready;
      const result = await session.run({
        input_image: new ort.Tensor('float32', new Float32Array(message.input), [1, 3, MODEL_SIZE, MODEL_SIZE]),
      });
      const output = result.output_image ?? Object.values(result)[0];
      if (!output || output.data.length !== MODEL_SIZE * MODEL_SIZE) {
        throw new Error('BiRefNet returned an unexpected matte shape.');
      }
      const logits = output.data;
      const mask = new Uint8Array(logits.length);
      for (let i = 0; i < logits.length; i += 1) {
        const logit = Math.max(-30, Math.min(30, logits[i]));
        mask[i] = Math.round(255 / (1 + Math.exp(-logit)));
      }
      parentPort.postMessage({ id: message.id, mask: mask.buffer }, [mask.buffer]);
    } catch (error) {
      parentPort.postMessage({ id: message.id, error: error instanceof Error ? error.message : String(error) });
    }
  });
`

function getWorker(): Promise<Worker> {
  workerPromise ??= (async () => {
    const modelPath = resolveBackgroundModelPath()
    try {
      await fs.access(modelPath)
    } catch {
      // The weights ship as a release asset rather than in git, so a source
      // checkout that skipped the download lands here. Name the fix, not the path.
      throw new Error(
        'The background removal model is not installed. Run "npm run fetch:model" to download it.'
      )
    }
    const hash = createHash('sha256')
    for await (const chunk of createReadStream(modelPath)) hash.update(chunk)
    if (hash.digest('hex') !== MODEL_SHA256) {
      throw new Error('The bundled BiRefNet model failed its integrity check.')
    }
    const worker = new Worker(WORKER_SOURCE, {
      eval: true,
      workerData: {
        modelPath,
        ortPath: require.resolve('onnxruntime-node'),
        sessionOptions: inferenceSessionOptions(),
      },
    })
    worker.unref()
    worker.once('error', () => {
      workerPromise = undefined
    })
    return worker
  })().catch((error) => {
    workerPromise = undefined
    throw error
  })
  return workerPromise
}

/** Releases the warm inference worker; safe to call when idle. */
export async function disposeBackgroundWorker(): Promise<void> {
  const pending = workerPromise
  workerPromise = undefined
  if (!pending) return
  try {
    await (await pending).terminate()
  } catch {
    // Already gone; nothing to release.
  }
}

/** Maps the model's soft matte to one of three human-friendly edge intents. */
export function refineAlphaValue(
  byte: number,
  edge: EdgeTreatment,
  preserveShadows: boolean
): number {
  const alpha = Math.max(0, Math.min(1, byte / 255))
  let refined: number

  if (edge === 'detail') {
    // Fur and hair live in the soft band, so keep the ramp wide here.
    refined = alpha < 0.015 ? 0 : Math.pow(alpha, 0.82)
  } else if (edge === 'crisp') {
    const t = Math.max(0, Math.min(1, (alpha - 0.12) / 0.76))
    refined = t * t * (3 - 2 * t)
  } else {
    // The model's matte ramps over ~7px; without added contrast that reads as a
    // halo. Steepening around the midpoint pulls the transition in to ~3px
    // (matching a dedicated cutout service) while still leaving it anti-aliased.
    const contrast = 2.2
    const t = Math.max(0, Math.min(1, (alpha - 0.5) * contrast + 0.5))
    refined = t * t * (3 - 2 * t)
  }

  if (preserveShadows && alpha > 0.05 && alpha < 0.30) {
    // A cast shadow is a broad, low-alpha region; a soft edge is a narrow ramp
    // that climbs past this band. Flooring the whole ramp (as a wider band did)
    // re-introduced the halo the contrast curve above exists to remove, so keep
    // the floor low and well under the ramp's midpoint, and blend it in rather
    // than clamping to it.
    const shadow = Math.pow(alpha, 0.78) * 0.62
    const edgeOfBand = Math.min(1, (alpha - 0.05) / 0.10, (0.30 - alpha) / 0.10)
    const weight = Math.max(0, edgeOfBand)
    refined = Math.max(refined, shadow * weight)
  } else if (!preserveShadows && alpha < 0.2) {
    refined *= alpha / 0.2
  }

  return Math.round(Math.max(0, Math.min(1, refined)) * 255)
}

function isPackaged(): boolean {
  // Read lazily so the module stays importable (and testable) outside Electron.
  try {
    return require('electron').app?.isPackaged === true
  } catch {
    return false
  }
}

/** Walks up from `from` to the first ancestor holding resources/models/<model>. */
function findRepoModel(from: string): string | undefined {
  let dir = from
  while (true) {
    const candidate = path.join(dir, 'resources', 'models', MODEL_FILE)
    if (existsSync(candidate)) return candidate
    const parent = path.dirname(dir)
    if (parent === dir) return undefined
    dir = parent
  }
}

export function resolveBackgroundModelPath(packaged = isPackaged()): string {
  // Electron always defines resourcesPath, but in dev it points at the prebuilt
  // Electron shell -- the bundled model only lives there once packaged.
  const resourcesPath = (process as NodeJS.Process & { resourcesPath?: string }).resourcesPath
  if (packaged && resourcesPath) return path.join(resourcesPath, 'models', MODEL_FILE)
  // In dev the model sits in the repo, but __dirname differs between the built
  // bundle (out/main) and the sources under test, so search upward for it.
  return (
    findRepoModel(__dirname) ??
    findRepoModel(process.cwd()) ??
    path.resolve(__dirname, '../../resources/models', MODEL_FILE)
  )
}

async function uniqueOutputPath(outDir: string, baseName: string): Promise<string> {
  let attempt = 0
  while (true) {
    const suffix = attempt === 0 ? '' : `-${attempt + 1}`
    const candidate = path.join(outDir, `${baseName}${suffix}.png`)
    try {
      await fs.access(candidate)
      attempt += 1
    } catch {
      return candidate
    }
  }
}

async function makeModelTensor(image: RawImage, bounds?: Bounds): Promise<Float32Array> {
  let pipeline = sharp(image.data, {
    raw: { width: image.width, height: image.height, channels: image.channels },
  })
  if (bounds) pipeline = pipeline.extract(bounds)

  const { data } = await pipeline
    .flatten({ background: { r: 255, g: 255, b: 255 } })
    .resize(MODEL_SIZE, MODEL_SIZE, {
      // 'contain' keeps the subject's aspect ratio; squashing a non-square crop
      // to 1024x1024 makes the returned matte fail to register with the source.
      fit: 'contain',
      position: 'left top',
      background: { r: 255, g: 255, b: 255 },
      kernel: sharp.kernel.lanczos3,
    })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  const plane = MODEL_SIZE * MODEL_SIZE
  const tensor = new Float32Array(plane * 3)
  for (let pixel = 0; pixel < plane; pixel += 1) {
    const source = pixel * 3
    tensor[pixel] = (data[source] / 255 - IMAGENET_MEAN[0]) / IMAGENET_STD[0]
    tensor[plane + pixel] = (data[source + 1] / 255 - IMAGENET_MEAN[1]) / IMAGENET_STD[1]
    tensor[plane * 2 + pixel] = (data[source + 2] / 255 - IMAGENET_MEAN[2]) / IMAGENET_STD[2]
  }
  return tensor
}

/** Size of the real (non-padded) content inside the letterboxed model square. */
export function contentExtent(width: number, height: number): { width: number; height: number } {
  const scale = Math.min(MODEL_SIZE / width, MODEL_SIZE / height)
  return {
    width: Math.max(1, Math.min(MODEL_SIZE, Math.round(width * scale))),
    height: Math.max(1, Math.min(MODEL_SIZE, Math.round(height * scale))),
  }
}

async function inferMask(image: RawImage, bounds?: Bounds): Promise<Uint8Array> {
  const input = await makeModelTensor(image, bounds)
  const worker = await getWorker()
  const id = (nextRequestId += 1)

  return new Promise<Uint8Array>((resolve, reject) => {
    const onMessage = (message: { id: number; mask?: ArrayBuffer; error?: string }): void => {
      if (message.id !== id) return
      cleanup()
      if (message.error) reject(new Error(message.error))
      else resolve(new Uint8Array(message.mask!))
    }
    const onError = (error: Error): void => {
      cleanup()
      reject(error)
    }
    const cleanup = (): void => {
      worker.off('message', onMessage)
      worker.off('error', onError)
    }

    worker.on('message', onMessage)
    worker.once('error', onError)
    const payload = input.buffer as ArrayBuffer
    worker.postMessage({ id, input: payload }, [payload])
  })
}

function subjectBounds(mask: Uint8Array, image: RawImage): Bounds | undefined {
  let minX = MODEL_SIZE
  let minY = MODEL_SIZE
  let maxX = -1
  let maxY = -1
  for (let y = 0; y < MODEL_SIZE; y += 1) {
    for (let x = 0; x < MODEL_SIZE; x += 1) {
      if (mask[y * MODEL_SIZE + x] < 26) continue
      minX = Math.min(minX, x)
      minY = Math.min(minY, y)
      maxX = Math.max(maxX, x)
      maxY = Math.max(maxY, y)
    }
  }
  if (maxX < minX || maxY < minY) return undefined

  // The mask is letterboxed at the top-left, so model space maps back through
  // the content extent rather than the full 1024 square.
  const extent = contentExtent(image.width, image.height)
  const scaleX = image.width / extent.width
  const scaleY = image.height / extent.height
  const left = Math.floor(minX * scaleX)
  const top = Math.floor(minY * scaleY)
  const right = Math.ceil((maxX + 1) * scaleX)
  const bottom = Math.ceil((maxY + 1) * scaleY)
  const margin = Math.round(Math.max(right - left, bottom - top) * 0.12)
  const expandedLeft = Math.max(0, left - margin)
  const expandedTop = Math.max(0, top - margin)
  return {
    left: expandedLeft,
    top: expandedTop,
    width: Math.min(image.width, right + margin) - expandedLeft,
    height: Math.min(image.height, bottom + margin) - expandedTop,
  }
}

async function resizeMask(mask: Uint8Array, width: number, height: number): Promise<Buffer> {
  // The model saw a top-left letterboxed square, so only that sub-region holds
  // real matte; the rest is padding that must not be stretched over the output.
  const extent = contentExtent(width, height)
  // toColourspace('b-w') is required: sharp promotes a raw 1-channel input to
  // 3-channel sRGB otherwise, and callers index the result as packed 1-byte-per-pixel.
  const resized = await sharp(Buffer.from(mask), {
    raw: { width: MODEL_SIZE, height: MODEL_SIZE, channels: 1 },
  })
    .extract({ left: 0, top: 0, width: extent.width, height: extent.height })
    // Mitchell rather than Lanczos: a matte is a step function, and Lanczos
    // rings on steps (it undershoots below 0 and overshoots past 255). Clamped,
    // that ringing became a non-monotonic alpha ramp -- 33, 4, 189 across three
    // pixels -- which reads as a glow along the silhouette instead of an edge.
    .resize(width, height, { fit: 'fill', kernel: sharp.kernel.mitchell })
    .toColourspace('b-w')
    .raw()
    .toBuffer()
  if (resized.length !== width * height) {
    throw new Error(
      `Matte resize produced ${resized.length} bytes for ${width}x${height}; expected one byte per pixel.`
    )
  }
  return resized
}

async function createFullResolutionMask(
  image: RawImage,
  quality: BackgroundModel,
  onProgress?: (progress: BackgroundProgress) => void
): Promise<Buffer> {
  const baseMask = await inferMask(image)
  onProgress?.({ phase: 'cutout', percent: quality === 'medium' ? 56 : 76 })
  const fullMask = await resizeMask(baseMask, image.width, image.height)
  if (quality !== 'medium') return fullMask

  const bounds = subjectBounds(baseMask, image)
  if (!bounds || bounds.width >= image.width * 0.92 || bounds.height >= image.height * 0.92) return fullMask

  const focusedMask = await inferMask(image, bounds)
  const focusedFullSize = await resizeMask(focusedMask, bounds.width, bounds.height)
  const feather = Math.max(4, Math.round(Math.min(bounds.width, bounds.height) * 0.045))
  for (let y = 0; y < bounds.height; y += 1) {
    for (let x = 0; x < bounds.width; x += 1) {
      const edgeDistance = Math.min(x, y, bounds.width - 1 - x, bounds.height - 1 - y)
      const t = Math.max(0, Math.min(1, edgeDistance / feather))
      const weight = t * t * (3 - 2 * t)
      const target = (bounds.top + y) * image.width + bounds.left + x
      const focused = focusedFullSize[y * bounds.width + x]
      fullMask[target] = Math.round(fullMask[target] * (1 - weight) + focused * weight)
    }
  }
  onProgress?.({ phase: 'cutout', percent: 78 })
  return fullMask
}

/**
 * Removes the halo left by semi-transparent edge pixels.
 *
 * A pixel that is partly transparent is a blend of subject and background, so
 * compositing it onto a new backdrop keeps a rim of the *old* background (the
 * grey outline under a subject shot on pavement). For each such pixel we
 * estimate the subject colour from confidently-opaque neighbours and un-mix it.
 */
export function decontaminateEdges(image: RawImage): void {
  const { data, width, height } = image
  const original = Buffer.from(data)

  // Estimate the backdrop from pixels the matte rejected outright. Edge pixels
  // are a blend of subject and this colour, so knowing it lets us un-mix them
  // even where no fully-opaque neighbour exists (wispy hair, fur).
  let bgR = 0
  let bgG = 0
  let bgB = 0
  let bgCount = 0
  for (let pixel = 0, index = 0; pixel < width * height; pixel += 1, index += 4) {
    if (original[index + 3] !== 0) continue
    bgR += original[index]
    bgG += original[index + 1]
    bgB += original[index + 2]
    bgCount += 1
  }
  const hasBackdrop = bgCount > width * height * 0.02
  if (hasBackdrop) {
    bgR /= bgCount
    bgG /= bgCount
    bgB /= bgCount
  }

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4
      const alpha = data[index + 3]
      // Only blended pixels need fixing; solid and empty ones are already right.
      if (alpha === 0 || alpha >= 250) continue

      // Widen the search until a confidently-opaque neighbour turns up; hair
      // and fur can sit several pixels away from anything solid.
      let subjectR = 0
      let subjectG = 0
      let subjectB = 0
      let found = false
      for (let radius = 2; radius <= 6 && !found; radius += 1) {
        let rSum = 0
        let gSum = 0
        let bSum = 0
        let weight = 0
        for (let dy = -radius; dy <= radius; dy += 1) {
          const ny = y + dy
          if (ny < 0 || ny >= height) continue
          for (let dx = -radius; dx <= radius; dx += 1) {
            const nx = x + dx
            if (nx < 0 || nx >= width) continue
            const neighbour = (ny * width + nx) * 4
            if (original[neighbour + 3] < 250) continue
            rSum += original[neighbour]
            gSum += original[neighbour + 1]
            bSum += original[neighbour + 2]
            weight += 1
          }
        }
        if (weight > 0) {
          subjectR = rSum / weight
          subjectG = gSum / weight
          subjectB = bSum / weight
          found = true
        }
      }

      if (found && hasBackdrop) {
        // Blending toward the neighbour average can only interpolate between
        // the contaminated pixel and the subject estimate, so a low-alpha pixel
        // keeps a fraction of the old backdrop no matter how hard it is pulled.
        // That residue is the halo. Un-mix instead -- recover the true subject
        // colour with C = (observed - (1 - a) * backdrop) / a -- and use the
        // neighbour estimate only to keep the result plausible, since the
        // division amplifies noise as alpha approaches zero.
        const a = Math.max(0.08, alpha / 255)
        const estimate = [subjectR, subjectG, subjectB]
        // Trust the un-mix where there is enough signal; fall back to the
        // neighbour estimate where dividing by a tiny alpha would be unstable.
        const confidence = Math.min(1, a / 0.5)
        for (let channel = 0; channel < 3; channel += 1) {
          const backdrop = channel === 0 ? bgR : channel === 1 ? bgG : bgB
          const unmixed = (original[index + channel] - (1 - a) * backdrop) / a
          const guided = unmixed * confidence + estimate[channel] * (1 - confidence)
          data[index + channel] = Math.round(Math.max(0, Math.min(255, guided)))
        }
        continue
      }

      if (found) {
        // No backdrop estimate available (the matte rejected too little to
        // measure one), so the neighbour blend is the best guess left.
        const transparency = 1 - alpha / 250
        const deviation =
          (Math.abs(data[index] - subjectR) +
            Math.abs(data[index + 1] - subjectG) +
            Math.abs(data[index + 2] - subjectB)) /
          (3 * 255)
        const pull = Math.min(1, Math.max(transparency, deviation * 1.35))
        data[index] = Math.round(data[index] * (1 - pull) + subjectR * pull)
        data[index + 1] = Math.round(data[index + 1] * (1 - pull) + subjectG * pull)
        data[index + 2] = Math.round(data[index + 2] * (1 - pull) + subjectB * pull)
        continue
      }

      if (!hasBackdrop) continue

      // No subject reference nearby: recover the subject colour by removing the
      // backdrop's contribution, C = (observed - (1 - a) * backdrop) / a, which
      // is what leaves a grey halo around hair when skipped.
      const a = Math.max(0.15, alpha / 255)
      for (let channel = 0; channel < 3; channel += 1) {
        const backdrop = channel === 0 ? bgR : channel === 1 ? bgG : bgB
        const unmixed = (original[index + channel] - (1 - a) * backdrop) / a
        data[index + channel] = Math.round(Math.max(0, Math.min(255, unmixed)))
      }
    }
  }
}

export async function removeImageBackground(
  src: string,
  outDir: string,
  options: BackgroundRemovalOptions = {},
  onProgress?: (progress: BackgroundProgress) => void
): Promise<BackgroundResult> {
  let outPath = ''
  try {
    const input = await fs.readFile(src)
    const originalSize = input.byteLength
    const decoded = await sharp(input).rotate().ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    const image: RawImage = {
      data: decoded.data,
      width: decoded.info.width,
      height: decoded.info.height,
      channels: 4,
    }

    onProgress?.({ phase: 'model', percent: 3 })
        onProgress?.({ phase: 'cutout', percent: 30 })
    const mask = await createFullResolutionMask(image, options.model ?? 'medium', onProgress)

    onProgress?.({ phase: 'refine', percent: 82 })
    const edge = options.edge ?? 'balanced'
    const preserveShadows = options.preserveShadows ?? true
    for (let pixel = 0, alpha = 3; pixel < mask.length; pixel += 1, alpha += 4) {
      image.data[alpha] = refineAlphaValue(mask[pixel], edge, preserveShadows)
    }
    decontaminateEdges(image)

    onProgress?.({ phase: 'encode', percent: 94 })
    await fs.mkdir(outDir, { recursive: true })
    const sourceName = path.basename(src, path.extname(src))
    const outputName = options.outputBasename || `${sourceName}-cutout`
    outPath = await uniqueOutputPath(outDir, outputName)
    await sharp(image.data, {
      raw: { width: image.width, height: image.height, channels: image.channels },
    }).png({ compressionLevel: 9, adaptiveFiltering: true }).toFile(outPath)

    const outputSize = (await fs.stat(outPath)).size
    onProgress?.({ phase: 'encode', percent: 100 })
    return { src, outPath, originalSize, outputSize }
  } catch (error) {
    return {
      src,
      outPath,
      error: error instanceof Error ? error.message : String(error),
    }
  }
}
