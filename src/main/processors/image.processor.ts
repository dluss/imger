import { createRequire } from 'module'
import path from 'path'
import fs from 'fs/promises'

const require = createRequire(import.meta.url)
const sharp = require('sharp') as typeof import('sharp').default

export type OutputFormat = 'jpg' | 'jpeg' | 'png' | 'webp' | 'avif' | 'gif' | 'tiff'

export interface CompressOptions {
  quality?: number
  format?: OutputFormat
}

export interface ResizeOptions {
  width?: number
  height?: number
  fit?: 'contain' | 'cover' | 'fill' | 'inside' | 'outside'
  crop?: boolean
  format?: OutputFormat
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
    const name = path.basename(src, path.extname(src))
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
    const name = path.basename(src, ext)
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

export async function convertImage(
  src: string,
  outDir: string,
  targetFormat: OutputFormat
): Promise<JobResult> {
  let outPath = ''
  try {
    const name = path.basename(src, path.extname(src))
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

async function createUniquePath(outDir: string, baseName: string, ext: string): Promise<string> {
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
