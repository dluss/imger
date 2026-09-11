import { useAppStore } from '../store/useAppStore'
import type { FileItem, JobResult } from '../types'
import {
  resolveOutputName,
  resolveRename,
  counterForRow,
  patternUsesDate,
} from '../lib/renaming'

export function useProcessing() {
  const {
    mode,
    files,
    outputDir,
    compressSettings,
    resizeSettings,
    convertSettings,
    extractSettings,
    backgroundSettings,
    presetSettings,
    metadataSettings,
    fileMetadata,
    renameSettings,
    outputNaming,
    setIsProcessing,
    setProgress,
    updateFile,
  } = useAppStore()

  const fetchExifDates = async (subset: FileItem[]): Promise<Record<string, string>> => {
    const out: Record<string, string> = {}
    for (const f of subset) {
      if (f.isVideo) continue
      try {
        out[f.path] = await window.api.getExifDate(f.path)
      } catch {
        out[f.path] = ''
      }
    }
    return out
  }

  const buildOutputBasenames = async (subset: FileItem[]): Promise<string[] | undefined> => {
    if (!outputNaming.enabled) return undefined
    const dates = patternUsesDate(outputNaming.pattern) ? await fetchExifDates(subset) : {}
    return subset.map((f, i) =>
      resolveOutputName(outputNaming, {
        file: f,
        index: i + 1,
        counter: counterForRow(i, outputNaming.counterStart, outputNaming.counterStep),
        counterPad: outputNaming.counterPad,
        exifDate: dates[f.path],
        width: f.width,
        height: f.height,
      })
    )
  }

  const process = async () => {
    if (files.length === 0) return
    // Rename in-place doesn't require an output folder
    const isRenameInPlace = mode === 'rename' && renameSettings.target === 'inPlace'
    if (!outputDir && !isRenameInPlace) return

    console.warn('[process] start', {
      mode,
      outputDir,
      files: files.map((file) => file.path),
    })

    setIsProcessing(true)
    setProgress(0, 'Starting…')

    // Mark all files as processing
    files.forEach((f) => updateFile(f.id, { status: 'processing' }))

    // Listen to progress from main process
    const stopProgress = window.api.onProgress((event) => {
      setProgress(event.percent, `${event.index}/${event.total}`)
      const fileIndex = files.findIndex((f) => f.path === event.file)
      if (fileIndex >= 0 && fileIndex < event.index) {
        // file done
      }
    })
    const stopBackgroundProgress = window.api.onBackgroundProgress((event) => {
      const labels = {
        model: 'Loading AI model',
        cutout: 'Finding subject',
        refine: 'Refining fine edges',
        encode: 'Saving transparent PNG',
      }
      setProgress(event.percent, labels[event.phase])
    })

    try {
      const imageFiles = files.filter((f) => !f.isVideo)
      const videoFiles = files.filter((f) => f.isVideo)
      let results: unknown[] = []
      let resultFiles = files

      if (mode === 'compress') {
        const { format, quality } = compressSettings
        resultFiles = imageFiles
        const basenames = await buildOutputBasenames(imageFiles)
        results = await window.api.compressImages(
          imageFiles.map((file) => file.path),
          { quality, format: format === 'original' ? undefined : format },
          outputDir,
          basenames
        )
      } else if (mode === 'remove-bg') {
        resultFiles = imageFiles
        const basenames = await buildOutputBasenames(imageFiles)
        results = await window.api.removeBackgrounds(
          imageFiles.map((file) => file.path),
          backgroundSettings,
          outputDir,
          basenames
        )
      } else if (mode === 'resize') {
        const { width, height, fit, crop, format, lockAspect } = resizeSettings
        // When proportional mode (locked), always use 'inside' fit so Sharp respects aspect ratio
        const effectiveFit = lockAspect ? 'inside' : fit
        resultFiles = imageFiles
        const basenames = await buildOutputBasenames(imageFiles)
        results = await window.api.resizeImages(
          imageFiles.map((file) => file.path),
          { width, height, fit: effectiveFit, crop: lockAspect ? false : crop, format: format === 'original' ? undefined : format },
          outputDir,
          basenames
        )
      } else if (mode === 'convert') {
        resultFiles = imageFiles
        const basenames = await buildOutputBasenames(imageFiles)
        results = await window.api.convertImages(
          imageFiles.map((file) => file.path),
          convertSettings.targetFormat,
          outputDir,
          basenames
        )
      } else if (mode === 'extract') {
        resultFiles = videoFiles
        results = await window.api.extractFrames(
          videoFiles.map((f) => f.path),
          { format: extractSettings.format, timestamp: extractSettings.timestamp },
          outputDir
        )
      } else if (mode === 'metadata') {
        const { mode: metaMode, format, quality, overwriteOriginals, stripExisting } = metadataSettings
        resultFiles = imageFiles
        const sharedOpts = {
          format: format === 'original' ? undefined : format,
          quality,
          overwrite: overwriteOriginals,
          clearAll: stripExisting,
        }
        const fieldsFromObj = (m: Partial<typeof metadataSettings>) => ({
          title:       m.title       || undefined,
          description: m.description || undefined,
          creator:     m.creator     || undefined,
          copyright:   m.copyright   || undefined,
          keywords:    m.keywords    || undefined,
          dateTaken:   m.dateTaken   || undefined,
          latitude:    m.latitude    || undefined,
          longitude:   m.longitude   || undefined,
          cameraMake:  m.cameraMake  || undefined,
          cameraModel: m.cameraModel || undefined,
        })

        if (metaMode === 'batch') {
          const basenames = await buildOutputBasenames(imageFiles)
          results = await window.api.writeMetadata(
            imageFiles.map((f) => f.path),
            { ...fieldsFromObj(metadataSettings), ...sharedOpts },
            outputDir,
            basenames
          )
        } else {
          // Per-file: process each file individually with its own metadata
          const perResults: unknown[] = []
          for (let i = 0; i < imageFiles.length; i++) {
            const f = imageFiles[i]
            const fm = fileMetadata[f.id] ?? {}
            const [r] = await window.api.writeMetadata(
              [f.path],
              { ...fieldsFromObj(fm), ...sharedOpts },
              outputDir
            )
            perResults.push(r)
            setProgress(Math.round(((i + 1) / imageFiles.length) * 100), `${i + 1}/${imageFiles.length}`)
          }
          results = perResults
        }
      } else if (mode === 'presets' && presetSettings.preset) {
        const { preset, format } = presetSettings
        resultFiles = imageFiles
        const basenames = await buildOutputBasenames(imageFiles)
        results = await window.api.resizeImages(
          imageFiles.map((file) => file.path),
          {
            width: preset.width,
            height: preset.height,
            fit: 'cover',
            crop: true,
            format: format === 'original' ? undefined : format,
          },
          outputDir,
          basenames
        )
      } else if (mode === 'rename') {
        resultFiles = files
        const inPlace = renameSettings.target === 'inPlace'
        const dates = patternUsesDate(renameSettings.pattern) ? await fetchExifDates(files) : {}
        const jobs = files.map((f, i) => {
          const { name } = resolveRename(
            renameSettings,
            {
              file: f,
              index: i + 1,
              counter: counterForRow(i, renameSettings.counterStart, renameSettings.counterStep),
              counterPad: renameSettings.counterPad,
              exifDate: dates[f.path],
              width: f.width,
              height: f.height,
            },
            files.length
          )
          const targetName = f.ext ? `${name}.${f.ext}` : name
          return { src: f.path, targetName }
        })
        results = await window.api.renameFiles(jobs, { inPlace, outDir: outputDir })
      }

      // Update file statuses based on results
      ;(results as JobResult[]).forEach((result, i) => {
        const file = resultFiles[i]
        if (!file) return
        if (result.error) {
          updateFile(file.id, { status: 'error', error: result.error })
        } else {
          updateFile(file.id, {
            status: 'done',
            outputPath: result.outPath,
            outputSize: result.outputSize,
          })
        }
      })

      setProgress(100, 'Done!')
    } catch (err) {
      console.error('Processing error:', err)
      files.forEach((f) => {
        if (f.status === 'processing') {
          updateFile(f.id, { status: 'error', error: String(err) })
        }
      })
    } finally {
      stopProgress()
      stopBackgroundProgress()
      setIsProcessing(false)
    }
  }

  return { process }
}
