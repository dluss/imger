import React from 'react'
import { Check, FolderOpen, RotateCcw, Sparkles } from 'lucide-react'
import { useAppStore } from '../store/useAppStore'
import { THEMES } from '../lib/themes'
import { Toggle } from './ui/Toggle'
import { cn } from '../lib/utils'

export const PreferencesView: React.FC = () => {
  const theme = useAppStore((state) => state.theme)
  const setTheme = useAppStore((state) => state.setTheme)
  const outputDir = useAppStore((state) => state.outputDir)
  const defaultOutputDir = useAppStore((state) => state.defaultOutputDir)
  const setDefaultOutputDir = useAppStore((state) => state.setDefaultOutputDir)
  const rememberOutputDir = useAppStore((state) => state.rememberOutputDir)
  const setRememberOutputDir = useAppStore((state) => state.setRememberOutputDir)

  const chooseDefaultFolder = async () => {
    const folder = await window.api.selectOutputFolder()
    if (folder) setDefaultOutputDir(folder)
  }

  return (
    <div className="preferences-view flex-1 overflow-y-auto">
      <div className="preferences-shell">
        <header className="preferences-header">
          <span className="preferences-eyebrow"><Sparkles size={13} /> Preferences</span>
          <h1>Make IMGer feel like yours.</h1>
          <p>Appearance and folders are stored on this device. Changes save automatically.</p>
        </header>

        <section className="preferences-section" aria-labelledby="appearance-heading">
          <div className="preferences-section-heading">
            <div>
              <h2 id="appearance-heading">Appearance</h2>
              <p>Each theme changes the full interface and its hero artwork.</p>
            </div>
            <span className="saved-indicator"><Check size={12} /> Saved locally</span>
          </div>

          <div className="theme-grid" role="radiogroup" aria-label="Application theme">
            {THEMES.map((item) => {
              const selected = item.id === theme
              return (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setTheme(item.id)}
                  className={cn('theme-card', selected && 'theme-card--selected')}
                >
                  <span className="theme-card-preview" style={{ backgroundImage: `url('${item.hero}')` }}>
                    <span className="theme-card-swatches" aria-hidden="true">
                      {item.swatches.map((swatch) => <i key={swatch} style={{ background: swatch }} />)}
                    </span>
                    {selected && <span className="theme-card-check"><Check size={13} /></span>}
                  </span>
                  <span className="theme-card-copy">
                    <strong>{item.name}</strong>
                    <small>{item.description}</small>
                  </span>
                </button>
              )
            })}
          </div>
        </section>

        <section className="preferences-section" aria-labelledby="folders-heading">
          <div className="preferences-section-heading">
            <div>
              <h2 id="folders-heading">Output folder</h2>
              <p>Set where new jobs should save, or remember the last folder you picked.</p>
            </div>
          </div>

          <div className="folder-preference-card">
            <div className="folder-preference-icon"><FolderOpen size={20} /></div>
            <div className="folder-preference-copy">
              <strong>Default destination</strong>
              <span title={defaultOutputDir || outputDir || undefined}>
                {defaultOutputDir || 'No fixed default. IMGer will use the last remembered folder.'}
              </span>
            </div>
            <button type="button" className="preferences-button" onClick={chooseDefaultFolder}>
              {defaultOutputDir ? 'Change' : 'Choose folder'}
            </button>
            {defaultOutputDir && (
              <button
                type="button"
                className="preferences-icon-button"
                onClick={() => setDefaultOutputDir('')}
                title="Clear fixed default"
                aria-label="Clear fixed default output folder"
              >
                <RotateCcw size={15} />
              </button>
            )}
          </div>

          <div className="preference-toggle-row">
            <Toggle
              checked={rememberOutputDir}
              onChange={setRememberOutputDir}
              label="Remember the last output folder"
              description="Used at the next launch when no fixed default is set."
            />
          </div>
        </section>
      </div>
    </div>
  )
}
