import { createFileItem, isImageFile, isVideoFile } from './utils'
import type { FileItem } from '../types'

type AddFiles = (items: FileItem[]) => void
type UpdateFile = (id: string, update: Partial<FileItem>) => void

export async function addAndInspectFiles(
  paths: string[],
  addFiles: AddFiles,
  updateFile: UpdateFile,
  concurrency = 4
): Promise<FileItem[]> {
  const items = paths
    .filter((filePath) => isImageFile(filePath) || isVideoFile(filePath))
    .map((filePath) => createFileItem(filePath))
  if (items.length === 0) return []
  addFiles(items)
  let nextIndex = 0

  const inspect = async () => {
    while (true) {
      const index = nextIndex++
      if (index >= items.length) return
      const item = items[index]
      try {
        const result = await window.api.inspectFile(item.path)
        updateFile(item.id, {
          size: result.size,
          width: result.width,
          height: result.height,
          duration: result.duration,
          preview: result.preview,
          error: result.error,
        })
      } catch (error) {
        updateFile(item.id, { error: error instanceof Error ? error.message : String(error) })
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, inspect))
  return items
}
