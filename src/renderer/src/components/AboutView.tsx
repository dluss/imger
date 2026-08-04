import React, { useEffect, useState } from 'react'
import { ArrowUpRight, Cpu, Github, HardDrive, ShieldCheck } from 'lucide-react'
import type { AppInfo } from '../../../shared/api'
import iconUrl from '../assets/icon.png'

const platformName = (platform?: NodeJS.Platform): string => {
  if (platform === 'darwin') return 'macOS'
  if (platform === 'win32') return 'Windows'
  if (platform === 'linux') return 'Linux'
  return platform ?? 'Desktop'
}

export const AboutView: React.FC = () => {
  const [info, setInfo] = useState<AppInfo | null>(null)

  useEffect(() => {
    window.api.getAppInfo().then(setInfo).catch(() => setInfo(null))
  }, [])

  return (
    <div className="about-view flex-1 overflow-y-auto">
      <div className="about-shell">
        <section className="about-brand-card">
          <div className="about-mark"><img src={iconUrl} alt="" /></div>
          <p className="about-kicker">Private media studio</p>
          <h1>IMGer</h1>
          <p className="about-statement">Your images, engineered.</p>
          <span className="about-version">Version {info?.version ?? '1.1.7'}</span>
        </section>

        <section className="about-details-card">
          <div className="about-detail">
            <ShieldCheck size={18} />
            <div><strong>Local by default</strong><span>Image and frame processing stays on your device.</span></div>
          </div>
          <div className="about-detail">
            <Cpu size={18} />
            <div><strong>{platformName(info?.platform)} {info?.arch ?? ''}</strong><span>Electron {info?.electron ?? '43'} · Chromium {info?.chromium ?? ''}</span></div>
          </div>
          <div className="about-detail">
            <HardDrive size={18} />
            <div><strong>Your destinations</strong><span>IMGer only writes to folders you choose.</span></div>
          </div>

          <div className="about-links">
            <button type="button" onClick={() => window.api.openExternal('https://github.com/dluss/imger')}>
              <Github size={16} /> GitHub <ArrowUpRight size={14} />
            </button>
            <button type="button" onClick={() => window.api.openExternal('https://github.com/dluss/imger/releases/latest')}>
              Latest release <ArrowUpRight size={14} />
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}
