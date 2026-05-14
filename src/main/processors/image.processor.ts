import { createRequire } from 'module'
import path from 'path'
import fs from 'fs/promises'

const require = createRequire(import.meta.url)
const sharp = require('sharp') as typeof import('sharp').default
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const exifr = require('exifr') as any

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
    const outFormat: OutputFormat = opts.format ?? (ext as OutputFormat)
    const outExt = outFormat === 'jpeg' ? 'jpg' : outFormat

    await fs.mkdir(outDir, { recursive: true })

    let pipeline = sharp(src)

    switch (outFormat) {
      case 'png':
        pipeline = pipeline.png({
          compressionLevel: 9,
          palette: true,
          quality: opts.quality ?? 85,
          effort: 10,
        })
        break
      case 'jpg':
      case 'jpeg':
        pipeline = pipeline.jpeg({
          quality: opts.quality ?? 82,
          mozjpeg: true,
          progressive: true,
          trellisQuantisation: true,
          overshootDeringing: true,
        })
        break
      case 'webp':
        pipeline = pipeline.webp({
          quality: opts.quality ?? 82,
          effort: 6,
          smartSubsample: true,
        })
        break
      case 'avif':
        pipeline = pipeline.avif({
          quality: opts.quality ?? 60,
          effort: 7,
        })
        break
      case 'gif':
        pipeline = pipeline.gif({ effort: 10 })
        break
      case 'tiff':
        pipeline = pipeline.tiff({ quality: opts.quality ?? 90, compression: 'lzw' })
        break
    }

    outPath = await resolveOutputPath(src, outDir, name, outExt, 'compressed')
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

export async function resizeImage(
  src: string,
  outDir: string,
  opts: ResizeOptions
): Promise<JobResult> {
  let outPath = ''
  try {
    const ext = path.extname(src)
    const name = opts.outputBasename || path.basename(src, ext)
    const outFormat = opts.format
    const outExt = outFormat ? (outFormat === 'jpeg' ? 'jpg' : outFormat) : ext.slice(1)

    await fs.mkdir(outDir, { recursive: true })

    let pipeline = sharp(src)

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

    const pipeline = applyFormat(sharp(src), targetFormat)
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
    const buf = await sharp(src)
      .resize(600, 600, { fit: 'inside' })
      .jpeg({ quality: 80 })
      .toBuffer()
    return `data:image/jpeg;base64,${buf.toString('base64')}`
  } catch {
    return ''
  }
}

export async function getImageMeta(
  src: string
): Promise<{ width: number; height: number; format: string; size: number }> {
  const [meta, stat] = await Promise.all([sharp(src).metadata(), fs.stat(src)])
  return {
    width: meta.width ?? 0,
    height: meta.height ?? 0,
    format: meta.format ?? '',
    size: stat.size,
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
  const [meta, stat] = await Promise.all([sharp(src).metadata(), fs.stat(src)])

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
    format: meta.format ?? '',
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
    const outFormat: OutputFormat = (formatOverride as OutputFormat) ?? (ext === 'jpg' ? 'jpeg' : (ext as OutputFormat))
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
    let pipeline = opts.clearAll
      ? sharp(src).withExif(exifData)
      : sharp(src).withExifMerge(exifData)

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
