import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { normalizeTheme } from '../lib/themes'
import type {
  AppMode,
  ThemeId,
  FileItem,
  CompressSettings,
  ResizeSettings,
  ConvertSettings,
  ExtractSettings,
  PresetSettings,
  MetadataSettings,
  MetadataFields,
  DownloadSettings,
  DownloadItem,
  RenameSettings,
  OutputNamingSettings,
  BackgroundSettings,
} from '../types'

const savedCookieSource = (() => {
  try {
    const value = localStorage.getItem('imger.download.cookieSource')
    return value === 'chrome' || value === 'edge' || value === 'firefox' ? value : 'none'
  } catch {
    return 'none'
  }
})()

interface AppState {
  mode: AppMode
  theme: ThemeId
  files: FileItem[]
  outputDir: string
  defaultOutputDir: string
  rememberOutputDir: boolean
  isProcessing: boolean
  progress: number
  progressLabel: string

  // Selected file (shared across panels that need it)
  selectedFileId: string | null

  // Mode settings
  compressSettings: CompressSettings
  resizeSettings: ResizeSettings
  convertSettings: ConvertSettings
  extractSettings: ExtractSettings
  backgroundSettings: BackgroundSettings
  presetSettings: PresetSettings
  metadataSettings: MetadataSettings

  // Per-file metadata overrides (used in 'perFile' metadata mode)
  fileMetadata: Record<string, Partial<MetadataFields>>

  // Rename
  renameSettings: RenameSettings
  outputNaming: OutputNamingSettings

  // Download
  downloadSettings: DownloadSettings
  downloads: DownloadItem[]

  // Actions
  setMode: (mode: AppMode) => void
  setTheme: (theme: ThemeId) => void
  addFiles: (items: FileItem[]) => void
  removeFile: (id: string) => void
  clearFiles: () => void
  updateFile: (id: string, update: Partial<FileItem>) => void
  setOutputDir: (dir: string) => void
  setDefaultOutputDir: (dir: string) => void
  setRememberOutputDir: (remember: boolean) => void
  setIsProcessing: (v: boolean) => void
  setProgress: (percent: number, label?: string) => void
  setSelectedFileId: (id: string | null) => void
  updateCompressSettings: (s: Partial<CompressSettings>) => void
  updateResizeSettings: (s: Partial<ResizeSettings>) => void
  updateConvertSettings: (s: Partial<ConvertSettings>) => void
  updateExtractSettings: (s: Partial<ExtractSettings>) => void
  updateBackgroundSettings: (s: Partial<BackgroundSettings>) => void
  updatePresetSettings: (s: Partial<PresetSettings>) => void
  updateMetadataSettings: (s: Partial<MetadataSettings>) => void
  setFileMetadata: (id: string, m: Partial<MetadataFields>) => void
  updateRenameSettings: (s: Partial<RenameSettings>) => void
  updateOutputNaming: (s: Partial<OutputNamingSettings>) => void
  updateDownloadSettings: (s: Partial<DownloadSettings>) => void
  addDownload: (item: DownloadItem) => void
  updateDownload: (id: string, patch: Partial<DownloadItem>) => void
  removeDownload: (id: string) => void
}

export const useAppStore = create<AppState>()(persist((set) => ({
  mode: 'home',
  theme: 'midnight',
  files: [],
  outputDir: '',
  defaultOutputDir: '',
  rememberOutputDir: true,
  isProcessing: false,
  progress: 0,
  progressLabel: '',
  selectedFileId: null,
  fileMetadata: {},

  compressSettings: { quality: 80, format: 'original' },
  resizeSettings: {
    width: undefined,
    height: undefined,
    lockAspect: true,
    fit: 'inside',
    crop: false,
    format: 'original',
  },
  convertSettings: { targetFormat: 'webp' },
  extractSettings: { format: 'png', timestamp: '00:00:00.001' },
  backgroundSettings: { model: 'medium', edge: 'balanced', preserveShadows: true },
  presetSettings: { preset: null, format: 'original' },
  renameSettings: {
    mode: 'simple',
    target: 'copy',
    simpleBaseName: '',
    simpleStart: 1,
    cleanup: {
      stripCameraPrefix: false,
      separatorsToSpaces: false,
      collapseSpaces: false,
      stripDuplicateMarks: false,
      trimEdges: false,
    },
    caseTransform: 'none',
    prefix: '',
    suffix: '',
    pattern: '{name}',
    find: '',
    replace: '',
    useRegex: false,
    counterStart: 1,
    counterStep: 1,
    counterPad: 3,
    trim: true,
  },
  outputNaming: {
    enabled: false,
    pattern: '{name}',
    prefix: '',
    suffix: '',
    counterStart: 1,
    counterStep: 1,
    counterPad: 3,
  },
  downloadSettings: {
    url: '',
    quality: 'best',
    noWatermark: false,
    audioOnly: false,
    customFilename: '',
    cookieSource: savedCookieSource,
  },
  downloads: [],
  metadataSettings: {
    mode: 'perFile',
    title: '',
    description: '',
    creator: '',
    copyright: '',
    keywords: '',
    dateTaken: '',
    latitude: '',
    longitude: '',
    cameraMake: '',
    cameraModel: '',
    overwriteOriginals: false,
    stripExisting: false,
    format: 'original',
    quality: 88,
  },

  setMode: (mode) =>
    set((state) => {
      if (state.mode === mode) return state

      // Home is always accessible — just switch without touching files
      if (mode === 'home' || mode === 'settings' || mode === 'about') {
        return { mode, progress: 0, progressLabel: '' }
      }

      // Rename and Download have no queue-kind constraint
      if (mode === 'rename' || mode === 'download') {
        return { mode, progress: 0, progressLabel: '' }
      }

      const hasFiles = state.files.length > 0
      const isVideoQueue = hasFiles && state.files.every((file) => file.isVideo)
      const isImageQueue = hasFiles && state.files.every((file) => !file.isVideo)

      if (isVideoQueue && mode !== 'extract') return state
      if (isImageQueue && mode === 'extract') return state

      // A3: preserve `done` / `error` state across mode switches so users don't lose
      // outputPath info when peeking another tool. Re-running Process restarts them.
      return { mode, progress: 0, progressLabel: '' }
    }),
  setTheme: (theme) => {
    document.documentElement.dataset.theme = theme
    set({ theme })
  },
  addFiles: (items) =>
    set((s) => {
      const targetIsVideo = s.files[0]?.isVideo ?? items[0]?.isVideo
      const acceptedItems = items.filter(
        (item) =>
          item.isVideo === targetIsVideo &&
          !s.files.some((existing) => existing.path === item.path)
      )

      if (acceptedItems.length === 0) return s

      const nextFiles = [...s.files, ...acceptedItems]
      const nextMode = targetIsVideo
        ? 'extract'
        : s.mode === 'extract'
          ? 'compress'
          : s.mode

      return { files: nextFiles, mode: nextMode }
    }),
  removeFile: (id) =>
    set((s) => {
      const files = s.files.filter((f) => f.id !== id)
      const mode =
        files.length === 0
          ? s.mode === 'extract'
            ? 'compress'
            : s.mode
          : files.every((file) => file.isVideo)
            ? 'extract'
            : s.mode === 'extract'
              ? 'compress'
              : s.mode

      const { [id]: _removed, ...fileMetadata } = s.fileMetadata
      const selectedFileId = s.selectedFileId === id ? null : s.selectedFileId

      return { files, mode, fileMetadata, selectedFileId }
    }),
  clearFiles: () =>
    set((s) => ({
      files: [],
      progress: 0,
      progressLabel: '',
      mode: s.mode === 'home' ? 'home' : s.mode === 'extract' ? 'compress' : s.mode,
      selectedFileId: null,
      fileMetadata: {},
    })),
  updateFile: (id, update) =>
    set((s) => ({
      files: s.files.map((f) => (f.id === id ? { ...f, ...update } : f)),
    })),
  setOutputDir: (outputDir) => set({ outputDir }),
  setDefaultOutputDir: (defaultOutputDir) =>
    set((state) => ({
      defaultOutputDir,
      outputDir: defaultOutputDir || state.outputDir,
    })),
  setRememberOutputDir: (rememberOutputDir) => set({ rememberOutputDir }),
  setIsProcessing: (isProcessing) => set({ isProcessing }),
  setProgress: (progress, label) =>
    set({ progress, progressLabel: label ?? '' }),
  setSelectedFileId: (id) => set({ selectedFileId: id }),
  updateCompressSettings: (s) =>
    set((st) => ({ compressSettings: { ...st.compressSettings, ...s } })),
  updateResizeSettings: (s) =>
    set((st) => ({ resizeSettings: { ...st.resizeSettings, ...s } })),
  updateConvertSettings: (s) =>
    set((st) => ({ convertSettings: { ...st.convertSettings, ...s } })),
  updateExtractSettings: (s) =>
    set((st) => ({ extractSettings: { ...st.extractSettings, ...s } })),
  updateBackgroundSettings: (s) =>
    set((st) => ({ backgroundSettings: { ...st.backgroundSettings, ...s } })),
  updatePresetSettings: (s) =>
    set((st) => ({ presetSettings: { ...st.presetSettings, ...s } })),
  updateMetadataSettings: (s) =>
    set((st) => ({ metadataSettings: { ...st.metadataSettings, ...s } })),
  setFileMetadata: (id, m) =>
    set((st) => ({
      fileMetadata: { ...st.fileMetadata, [id]: { ...st.fileMetadata[id], ...m } },
    })),
  updateRenameSettings: (s) =>
    set((st) => ({ renameSettings: { ...st.renameSettings, ...s } })),
  updateOutputNaming: (s) =>
    set((st) => ({ outputNaming: { ...st.outputNaming, ...s } })),
  updateDownloadSettings: (s) =>
    set((st) => {
      const downloadSettings = { ...st.downloadSettings, ...s }
      if (s.cookieSource) {
        try { localStorage.setItem('imger.download.cookieSource', s.cookieSource) } catch { /* storage unavailable */ }
      }
      return { downloadSettings }
    }),
  addDownload: (item) =>
    set((st) => ({ downloads: [item, ...st.downloads] })),
  updateDownload: (id, patch) =>
    set((st) => ({
      downloads: st.downloads.map((d) => (d.id === id ? { ...d, ...patch } : d)),
    })),
  removeDownload: (id) =>
    set((st) => ({ downloads: st.downloads.filter((d) => d.id !== id) })),
}), {
  name: 'imger.preferences.v1',
  version: 2,
  migrate: (persistedState, version) => {
    const saved = (persistedState ?? {}) as Partial<AppState>
    // Version 1 defaulted compression to 100%, which makes already-compressed
    // photos bigger. Move anyone still on that default to the new one.
    if (version < 2 && saved.compressSettings?.quality === 100) {
      saved.compressSettings = { ...saved.compressSettings, quality: 80 }
    }
    return saved as AppState
  },
  storage: createJSONStorage(() => localStorage),
  partialize: (state) => ({
    theme: state.theme,
    outputDir: state.rememberOutputDir ? state.outputDir : '',
    defaultOutputDir: state.defaultOutputDir,
    rememberOutputDir: state.rememberOutputDir,
    compressSettings: state.compressSettings,
    resizeSettings: state.resizeSettings,
    convertSettings: state.convertSettings,
    extractSettings: state.extractSettings,
    backgroundSettings: state.backgroundSettings,
    presetSettings: state.presetSettings,
    metadataSettings: {
      ...state.metadataSettings,
      title: '',
      description: '',
      creator: '',
      copyright: '',
      keywords: '',
      dateTaken: '',
      latitude: '',
      longitude: '',
      cameraMake: '',
      cameraModel: '',
    },
    renameSettings: state.renameSettings,
    outputNaming: state.outputNaming,
    downloadSettings: {
      ...state.downloadSettings,
      url: '',
      customFilename: '',
    },
  }),
  merge: (persistedState, currentState) => {
    const saved = persistedState as Partial<AppState>
    const defaultOutputDir = saved.defaultOutputDir ?? ''
    const rememberOutputDir = saved.rememberOutputDir ?? true
    const outputDir = defaultOutputDir || (rememberOutputDir ? saved.outputDir ?? '' : '')

    return {
      ...currentState,
      ...saved,
      theme: normalizeTheme(saved.theme),
      mode: 'home',
      files: [],
      downloads: [],
      isProcessing: false,
      progress: 0,
      progressLabel: '',
      defaultOutputDir,
      rememberOutputDir,
      outputDir,
    }
  },
  onRehydrateStorage: () => (state) => {
    if (state) document.documentElement.dataset.theme = normalizeTheme(state.theme)
  },
}))
