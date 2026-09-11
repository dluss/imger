import React from 'react'
import { ArrowUpRight, Files } from 'lucide-react'
import { useAppStore } from '../store/useAppStore'
import { addAndInspectFiles } from '../lib/fileInspection'
import { HeroArtwork } from './HeroArtwork'

export const HomeScreen: React.FC = () => {
  const addFiles = useAppStore((state) => state.addFiles)
  const updateFile = useAppStore((state) => state.updateFile)
  const setMode = useAppStore((state) => state.setMode)

  const handleBrowse = async () => {
    const paths = await window.api.selectFiles()
    if (paths.length === 0) return
    setMode(/\.(mp4|mov|avi|mkv|webm|flv|wmv|m4v|3gp|ts|mts|mpeg|mpg)$/i.test(paths[0]) ? 'extract' : 'compress')
    await addAndInspectFiles(paths, addFiles, updateFile)
  }

  return (
    <section className="home-hero relative flex-1 h-full overflow-hidden isolate select-none">
      <HeroArtwork />
      <div className="hero-atmosphere" aria-hidden="true" />

      <div className="hero-layout relative z-10 h-full w-full">
        <div className="hero-copy">
          <h1 aria-label="IMGer" className="hero-wordmark">IMGer</h1>
          <p className="hero-statement">Your images, engineered.</p>
          <p className="hero-description">
            Remove backgrounds, compress, convert, resize and extract media privately on your device.
          </p>

          <div className="hero-actions">
            <button onClick={handleBrowse} className="hero-primary primary-action-surface min-h-12 px-6 flex items-center gap-2.5 text-[14px] font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
              <Files size={17} strokeWidth={1.8} /> Browse files
            </button>
            <button onClick={() => setMode('download')} className="hero-secondary min-h-12 px-5 flex items-center gap-2.5 rounded-xl text-[14px] font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
              Download video <ArrowUpRight size={16} strokeWidth={1.8} />
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
