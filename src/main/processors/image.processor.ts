import { createRequire } from 'module'
import { Worker } from 'worker_threads'
import path from 'path'
import fs from 'fs/promises'

const require = createRequire(import.meta.url)
const sharp = require('sharp') as typeof import('sharp').default
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const exifr = require('exifr') as any
const heicDecoderPath = require.resolve('heic-decode')

const HEIC_EXTENSIONS = new Set(['.heic', '.heif'])

export type OutputFormat = 'jpg' | 'jpeg' | 'png' | 'webp' | 'avif' | 'gif' | 'tiff'

export interface CompressOptions {
  quality?: number
  format?: OutputFormat
  outputBasename?: string  // overrides source basename when set
}

export interface ResizeOptions {
  width?: number
  height?: number
  fit?: 'contain' | 'cover' | 'fill' | 'inside' | 'outside'
  crop?: boolean
  format?: OutputFormat
  outputBasename?: string
}

export interface JobResult {
  src: string
  outPath: string
  originalSize?: number
  outputSize?: number
  error?: string
}

export function isHeicPath(src: string): boolean {
  return HEIC_EXTENSIONS.has(path.extname(src).toLowerCase())
}

export function getOutputExtension(src: string, requested?: OutputFormat): string {
  if (requested) return requested === 'jpeg' ? 'jpg' : requested
  if (isHeicPath(src)) return 'jpg'
  const extension = path.extname(src).toLowerCase().slice(1)
  return extension === 'jpeg' ? 'jpg' : extension
}

async function openImage(src: string): Promise<ReturnType<typeof sharp>> {
  if (!isHeicPath(src)) return sharp(src)

  const encoded = await fs.readFile(src)
  const decoded = await decodeHeicOffThread(encoded)
  const pixels = Buffer.from(decoded.data)
  return sharp(pixels, {
    raw: {
      width: decoded.width,
      height: decoded.height,
      channels: 4,
    },
  })
}

interface WorkerDecodedImage {
  width: number
  height: number
  data: ArrayBuffer
}

function decodeHeicOffThread(encoded: Buffer): Promise<WorkerDecodedImage> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(`
      const { parentPort, workerData } = require('worker_threads');
      const decode = require(workerData.decoderPath);
      parentPort.once('message', async (encoded) => {
        try {
          const decoded = await decode({ buffer: Buffer.from(encoded) });
          const pixels = new Uint8ClampedArray(decoded.data);
          parentPort.postMessage({ width: decoded.width, height: decoded.height, data: pixels.buffer }, [pixels.buffer]);
        } catch (error) {
          parentPort.postMessage({ error: error instanceof Error ? error.message : String(error) });
        }
      });
    `, {
      eval: true,
      workerData: { decoderPath: heicDecoderPath },
    })
    let settled = false
    const timer = setTimeout(() => finish(new Error('HEIC decoding timed out after 30 seconds.')), 30_000)
    timer.unref()

    const finish = (error?: Error, result?: WorkerDecodedImage) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      void worker.terminate()
      if (error) reject(error)
      else if (result) resolve(result)
    }

    worker.once('message', (message: WorkerDecodedImage & { error?: string }) => {
      if (message.error) finish(new Error(message.error))
      else finish(undefined, message)
    })
    worker.once('error', (error) => finish(error))
    worker.once('exit', (code) => {
      if (!settled && code !== 0) finish(new Error(`HEIC decoder worker exited with code ${code}.`))
    })

    const transferable = Uint8Array.from(encoded).buffer
    worker.postMessage(transferable, [transferable])
  })
}

export async function compressImage(
  src: string,
  outDir: string,
  opts: CompressOptions
): Promise<JobResult> {
  let outPath = ''
  try {
    const extRaw = path.extname(src).toLowerCase().slice(1)
    const ext = extRaw === 'jpg' ? 'jpeg' : extRaw
    const name = opts.outputBasename || path.basename(src, path.extname(src))
    const outFormat: OutputFormat = opts.format ?? (isHeicPath(src) ? 'jpeg' : (ext as OutputFormat))
    const outExt = outFormat === 'jpeg' ? 'jpg' : outFormat

    await fs.mkdir(outDir, { recursive: true })

    const origStat = await fs.stat(src)
    let encoded = await encodeSmallest(src, outFormat, opts.quality)

    // Converting an already-compressed photo (a phone JPEG to WebP, say) at a
    // high quality setting re-encodes its noise in detail and comes out heavier.
    // This is the compression tool, so step the quality down until the result
    // is smaller than the source, keeping the best size reached if none is.
    if (encoded.length >= origStat.size && !sameContainer(src, outFormat) && LOSSY_FORMATS.has(outFormat)) {
      const start = opts.quality ?? 100
      for (const quality of FALLBACK_QUALITIES.filter((step) => step < start)) {
        const attempt = await encodeSmallest(src, outFormat, quality)
        if (attempt.length < encoded.length) encoded = attempt
        if (attempt.length < origStat.size) break
      }
    }

    outPath = await resolveOutputPath(src, outDir, name, outExt, 'compressed')

    // Never emit a file larger than the source. Re-encoding an already-optimised
    // image can inflate it; in that case copy the original through untouched, as
    // long as we aren't changing container format.
    const keepOriginal = encoded.length >= origStat.size && sameContainer(src, outFormat)
    if (keepOriginal) {
      await fs.copyFile(src, outPath)
    } else {
      await fs.writeFile(outPath, encoded)
    }

    const outStat = await fs.stat(outPath)
    return { src, outPath, originalSize: origStat.size, outputSize: outStat.size }
  } catch (err) {
    return {
      src,
      outPath,
      error: `${String(err)}${outPath ? ` [src=${src}] [out=${outPath}]` : ` [src=${src}] [outDir=${outDir}]`}`,
    }
  }
}

const LOSSY_FORMATS = new Set<OutputFormat>(['jpg', 'jpeg', 'webp', 'avif'])
const FALLBACK_QUALITIES = [90, 82, 75, 68, 60]

/** True when the output format writes the same container the source already uses. */
function sameContainer(src: string, outFormat: OutputFormat): boolean {
  if (isHeicPath(src)) return false
  const srcExt = path.extname(src).toLowerCase().slice(1)
  const normalise = (value: string): string => (value === 'jpeg' ? 'jpg' : value)
  return normalise(srcExt) === normalise(outFormat)
}

/**
 * Encode `src` to `outFormat`, returning the smallest valid result.
 *
 * PNG is the notable case: `palette: true` quantises to <=256 colours, which is a
 * large win for flat graphics and screenshots but *inflates* photographic images,
 * where the palette plus dithering costs more than plain truecolor. Rather than
 * guessing from the content, encode both ways and keep the smaller buffer.
 */
async function encodeSmallest(
  src: string,
  outFormat: OutputFormat,
  quality?: number
): Promise<Buffer> {
  switch (outFormat) {
    case 'png': {
      const [palette, truecolor] = await Promise.all([
        (await openImage(src))
          .png({ compressionLevel: 9, palette: true, quality: quality ?? 85, effort: 10 })
          .toBuffer(),
        (await openImage(src))
          .png({ compressionLevel: 9, palette: false, effort: 10 })
          .toBuffer(),
      ])
      return palette.length <= truecolor.length ? palette : truecolor
    }
    case 'jpg':
    case 'jpeg':
      return (await openImage(src))
        .jpeg({
          quality: quality ?? 82,
          mozjpeg: true,
          progressive: true,
          trellisQuantisation: true,
          overshootDeringing: true,
        })
        .toBuffer()
    case 'webp':
      return (await openImage(src))
        .webp({ quality: quality ?? 82, effort: 6, smartSubsample: true })
        .toBuffer()
    case 'avif':
      return (await openImage(src))
        .avif({ quality: quality ?? 60, effort: 7 })
        .toBuffer()
    case 'gif':
      return (await openImage(src)).gif({ effort: 10 }).toBuffer()
    case 'tiff':
      return (await openImage(src))
        .tiff({ quality: quality ?? 90, compression: 'lzw' })
        .toBuffer()
    default:
      return (await openImage(src)).toBuffer()
  }
}

export async function resizeImage(
  src: string,
  outDir: string,
  opts: ResizeOptions
): Promise<JobResult> {
  let outPath = ''
  try {
    const ext = path.extname(src)
    const name = opts.outputBasename || path.basename(src, ext)
    const outFormat = opts.format ?? (isHeicPath(src) ? 'jpeg' : undefined)
    const outExt = getOutputExtension(src, outFormat)

    await fs.mkdir(outDir, { recursive: true })

    let pipeline = await openImage(src)

    if (opts.crop && opts.width && opts.height) {
      pipeline = pipeline.resize(opts.width, opts.height, {
        fit: 'cover',
        position: sharp.strategy.attention,
      })
    } else {
      pipeline = pipeline.resize(opts.width ?? null, opts.height ?? null, {
        fit: opts.fit ?? 'inside',
        withoutEnlargement: true,
      })
    }

    if (outFormat) {
      pipeline = applyFormat(pipeline, outFormat)
    }

    outPath = await resolveOutputPath(src, outDir, name, outExt, 'resized')
    await pipeline.toFile(outPath)

    const [origStat, outStat] = await Promise.all([fs.stat(src), fs.stat(outPath)])
    return { src, outPath, originalSize: origStat.size, outputSize: outStat.size }
  } catch (err) {
    return {
      src,
      outPath,
      error: `${String(err)}${outPath ? ` [src=${src}] [out=${outPath}]` : ` [src=${src}] [outDir=${outDir}]`}`,
    }
  }
}

export interface ConvertOptions {
  outputBasename?: string
}

export async function convertImage(
  src: string,
  outDir: string,
  targetFormat: OutputFormat,
  opts: ConvertOptions = {}
): Promise<JobResult> {
  let outPath = ''
  try {
    const name = opts.outputBasename || path.basename(src, path.extname(src))
    const outExt = targetFormat === 'jpeg' ? 'jpg' : targetFormat

    await fs.mkdir(outDir, { recursive: true })

    const pipeline = applyFormat(await openImage(src), targetFormat)
    outPath = await resolveOutputPath(src, outDir, name, outExt, 'converted')
    await pipeline.toFile(outPath)

    const [origStat, outStat] = await Promise.all([fs.stat(src), fs.stat(outPath)])
    return { src, outPath, originalSize: origStat.size, outputSize: outStat.size }
  } catch (err) {
    return {
      src,
      outPath,
      error: `${String(err)}${outPath ? ` [src=${src}] [out=${outPath}]` : ` [src=${src}] [outDir=${outDir}]`}`,
    }
  }
}

export async function getPreview(src: string): Promise<string> {
  try {
    const buf = await (await openImage(src))
      .resize(384, 384, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 76, effort: 3 })
      .toBuffer()
    return `data:image/webp;base64,${buf.toString('base64')}`
  } catch {
    return ''
  }
}

export async function getImageMeta(
  src: string
): Promise<{ width: number; height: number; format: string; size: number }> {
  const [pipeline, stat] = await Promise.all([openImage(src), fs.stat(src)])
  const meta = await pipeline.metadata()
  return {
    width: meta.width ?? 0,
    height: meta.height ?? 0,
    format: isHeicPath(src) ? 'heic' : (meta.format ?? ''),
    size: stat.size,
  }
}

export async function inspectImage(
  src: string
): Promise<{ width: number; height: number; format: string; size: number; preview: string }> {
  const [pipeline, stat] = await Promise.all([openImage(src), fs.stat(src)])
  const [meta, preview] = await Promise.all([
    pipeline.metadata(),
    pipeline.clone()
      .resize(384, 384, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 76, effort: 3 })
      .toBuffer(),
  ])
  return {
    width: meta.width ?? 0,
    height: meta.height ?? 0,
    format: isHeicPath(src) ? 'heic' : (meta.format ?? ''),
    size: stat.size,
    preview: `data:image/webp;base64,${preview.toString('base64')}`,
  }
}

function applyFormat(pipeline: ReturnType<typeof sharp>, format: OutputFormat): ReturnType<typeof sharp> {
  switch (format) {
    case 'jpg':
    case 'jpeg':
      return pipeline.jpeg({ quality: 90, mozjpeg: true, progressive: true })
    case 'png':
      return pipeline.png({ compressionLevel: 6 })
    case 'webp':
      return pipeline.webp({ quality: 85 })
    case 'avif':
      return pipeline.avif({ quality: 65 })
    case 'gif':
      return pipeline.gif()
    case 'tiff':
      return pipeline.tiff({ compression: 'lzw' })
    default:
      return pipeline
  }
}

async function resolveOutputPath(
  src: string,
  outDir: string,
  baseName: string,
  ext: string,
  fallbackSuffix: string
): Promise<string> {
  const candidate = path.join(outDir, `${baseName}.${ext}`)

  // If the output path would overwrite the source file, use a suffixed name
  if (await isSameTarget(src, candidate)) {
    return createUniquePath(outDir, `${baseName}-${fallbackSuffix}`, ext)
  }

  // If a file already exists at the candidate path, create a unique name to avoid overwriting
  try {
    await fs.access(candidate)
    return createUniquePath(outDir, baseName, ext)
  } catch {
    return candidate
  }
}

async function isSameTarget(src: string, outPath: string): Promise<boolean> {
  const [srcResolved, outDirResolved] = await Promise.all([
    fs.realpath(src).catch(() => path.resolve(src)),
    fs.realpath(path.dirname(outPath)).catch(() => path.resolve(path.dirname(outPath))),
  ])

  const normalizedSrc = normalizePath(srcResolved)
  const normalizedOut = normalizePath(path.join(outDirResolved, path.basename(outPath)))
  return normalizedSrc === normalizedOut
}

export async function createUniquePath(outDir: string, baseName: string, ext: string): Promise<string> {
  let attempt = 0

  while (true) {
    const suffix = attempt === 0 ? '' : `-${attempt + 1}`
    const candidate = path.join(outDir, `${baseName}${suffix}.${ext}`)
    try {
      await fs.access(candidate)
      attempt += 1
    } catch {
      return candidate
    }
  }
}

function normalizePath(inputPath: string): string {
  return path.normalize(inputPath).replace(/[\\/]+/g, path.sep).toLowerCase()
}

export interface ExifData {
  title: string
  description: string
  creator: string
  copyright: string
  keywords: string
  width: number
  height: number
  format: string
  size: number
  dateTaken: string
  gpsLat: number | null
  gpsLon: number | null
  cameraMake: string
  cameraModel: string
}

export interface WriteMetadataOptions {
  title?: string
  description?: string
  creator?: string
  copyright?: string
  keywords?: string
  dateTaken?: string
  latitude?: string
  longitude?: string
  cameraMake?: string
  cameraModel?: string
  format?: OutputFormat
  quality?: number
  overwrite?: boolean
  clearAll?: boolean   // strip all existing EXIF before writing (vs merge)
  outputBasename?: string
}

export async function getExifDate(src: string): Promise<string> {
  try {
    const parsed = (await exifr.parse(src, { tiff: true, xmp: false, iptc: false, icc: false })) ?? {}
    const d = parsed.DateTimeOriginal
    if (d instanceof Date) return d.toISOString()
    if (typeof d === 'string') return d
  } catch {
    // ignore
  }
  try {
    const stat = await fs.stat(src)
    return new Date(stat.mtimeMs).toISOString()
  } catch {
    return ''
  }
}

export async function readExif(src: string): Promise<ExifData> {
  const [pipeline, stat] = await Promise.all([openImage(src), fs.stat(src)])
  const meta = await pipeline.metadata()

  let parsed: Record<string, unknown> = {}
  try {
    parsed = (await exifr.parse(src, {
      iptc: true,
      xmp: true,
      icc: false,
      jfif: false,
      tiff: true,
    })) ?? {}
  } catch {
    // exifr may fail on non-EXIF images — continue with defaults
  }

  const str = (v: unknown): string =>
    Array.isArray(v) ? (v[0] as string) ?? '' : typeof v === 'string' ? v : ''

  const title =
    str(parsed.title) ||
    str(parsed.XPTitle) ||
    str(parsed.ObjectName) ||
    str(parsed.Headline) ||
    ''
  const description =
    str(parsed.description) ||
    str(parsed.ImageDescription) ||
    str(parsed.CaptionAbstract) ||
    ''
  const creator =
    str(parsed.creator) ||
    str(parsed.Artist) ||
    str(parsed['By-line']) ||
    ''
  const copyright =
    str(parsed.rights) ||
    str(parsed.Copyright) ||
    str(parsed.CopyrightNotice) ||
    ''

  let keywords = ''
  const kw = parsed.subject ?? parsed.Keywords ?? parsed.XPKeywords
  if (Array.isArray(kw)) keywords = kw.join(', ')
  else if (typeof kw === 'string') keywords = kw

  const dateTaken =
    (parsed.DateTimeOriginal instanceof Date
      ? parsed.DateTimeOriginal.toISOString()
      : str(parsed.DateTimeOriginal)) || ''

  return {
    title,
    description,
    creator,
    copyright,
    keywords,
    width: meta.width ?? 0,
    height: meta.height ?? 0,
    format: isHeicPath(src) ? 'heic' : (meta.format ?? ''),
    size: stat.size,
    dateTaken,
    gpsLat: typeof parsed.latitude === 'number' ? parsed.latitude : null,
    gpsLon: typeof parsed.longitude === 'number' ? parsed.longitude : null,
    cameraMake: str(parsed.Make),
    cameraModel: str(parsed.Model),
  }
}

function toGpsRational(decimal: number): string {
  const abs = Math.abs(decimal)
  const d = Math.floor(abs)
  const m = Math.floor((abs - d) * 60)
  const s = Math.round(((abs - d) * 60 - m) * 60 * 100)
  return `${d}/1 ${m}/1 ${s}/100`
}

export async function writeMetadata(
  src: string,
  outDir: string,
  opts: WriteMetadataOptions
): Promise<JobResult> {
  let outPath = ''
  try {
    const ext = path.extname(src).toLowerCase().slice(1)
    const name = opts.outputBasename || path.basename(src, path.extname(src))
    // When overwriting in-place, always keep the original format/extension
    const formatOverride = opts.overwrite ? undefined : opts.format
    if (isHeicPath(src) && opts.overwrite) {
      throw new Error('HEIC/HEIF metadata cannot be written in place. Choose a converted output format instead.')
    }
    const outFormat: OutputFormat = (formatOverride as OutputFormat) ?? (isHeicPath(src) ? 'jpeg' : ext === 'jpg' ? 'jpeg' : (ext as OutputFormat))
    const outExt = outFormat === 'jpeg' ? 'jpg' : outFormat

    const ifd0: Record<string, string> = {}
    if (opts.title)       ifd0['XPTitle']          = opts.title
    if (opts.description) ifd0['ImageDescription'] = opts.description
    if (opts.creator)     ifd0['Artist']           = opts.creator
    if (opts.copyright)   ifd0['Copyright']        = opts.copyright
    if (opts.keywords)    ifd0['XPKeywords']       = opts.keywords
    if (opts.cameraMake)  ifd0['Make']             = opts.cameraMake
    if (opts.cameraModel) ifd0['Model']            = opts.cameraModel

    const exifData: Record<string, Record<string, string>> = { IFD0: ifd0 }

    // Date taken → IFD2 (ExifIFD) DateTimeOriginal (format: YYYY:MM:DD HH:MM:SS)
    if (opts.dateTaken) {
      const d = new Date(opts.dateTaken)
      if (!isNaN(d.getTime())) {
        const pad = (n: number) => String(n).padStart(2, '0')
        const exifDate = `${d.getFullYear()}:${pad(d.getMonth() + 1)}:${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
        exifData['IFD2'] = { DateTimeOriginal: exifDate, DateTime: exifDate }
      }
    }

    // GPS → IFD3 (GPSIFD) decimal degrees → rational DMS
    if (opts.latitude && opts.longitude) {
      const lat = parseFloat(opts.latitude)
      const lon = parseFloat(opts.longitude)
      if (!isNaN(lat) && !isNaN(lon)) {
        exifData['IFD3'] = {
          GPSLatitudeRef:  lat >= 0 ? 'N' : 'S',
          GPSLatitude:     toGpsRational(lat),
          GPSLongitudeRef: lon >= 0 ? 'E' : 'W',
          GPSLongitude:    toGpsRational(lon),
        }
      }
    }

    // clearAll (strip) → withExif replaces all existing EXIF
    // default (merge) → withExifMerge preserves existing, updates only filled fields
    const sourcePipeline = await openImage(src)
    let pipeline = opts.clearAll
      ? sourcePipeline.withExif(exifData)
      : sourcePipeline.withExifMerge(exifData)

    if (formatOverride && formatOverride !== ('original' as string)) {
      pipeline = applyFormat(pipeline, outFormat)
    } else {
      // No format change — re-encode at configured quality to avoid size inflation
      const q = opts.quality ?? 88
      switch (outFormat) {
        case 'jpg':
        case 'jpeg': pipeline = pipeline.jpeg({ quality: q, mozjpeg: true, progressive: true }); break
        case 'png':  pipeline = pipeline.png({ compressionLevel: 6 }); break
        case 'webp': pipeline = pipeline.webp({ lossless: true }); break
        case 'avif': pipeline = pipeline.avif({ quality: q }); break
        case 'gif':  pipeline = pipeline.gif(); break
        case 'tiff': pipeline = pipeline.tiff({ compression: 'lzw' }); break
      }
    }

    const origStat = await fs.stat(src)

    if (opts.overwrite) {
      // Write to temp file then atomically replace the original
      const tmpPath = path.join(path.dirname(src), `.__imger_tmp_${Date.now()}.${outExt}`)
      try {
        await pipeline.toFile(tmpPath)
        await fs.rename(tmpPath, src)
      } catch (writeErr) {
        await fs.unlink(tmpPath).catch(() => {})
        throw writeErr
      }
      const outStat = await fs.stat(src)
      return { src, outPath: src, originalSize: origStat.size, outputSize: outStat.size }
    }

    await fs.mkdir(outDir, { recursive: true })
    outPath = await resolveOutputPath(src, outDir, name, outExt, 'tagged')
    await pipeline.toFile(outPath)

    const outStat = await fs.stat(outPath)
    return { src, outPath, originalSize: origStat.size, outputSize: outStat.size }
  } catch (err) {
    return {
      src,
      outPath,
      error: `${String(err)} [src=${src}]`,
    }
  }
}
