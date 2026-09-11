import React, { useEffect, useState } from 'react'
import { Aperture, ArrowUpRight, Cpu, FileText, Github, HardDrive, ShieldCheck } from 'lucide-react'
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
          <span className="about-version">Version {info?.version ?? 'Loading'}</span>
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
          <div className="about-detail">
            <Aperture size={18} />
            <div><strong>BiRefNet local matting</strong><span>MIT-licensed AI cutouts powered by ONNX Runtime.</span></div>
          </div>

          <div className="about-links">
            <button type="button" onClick={() => window.api.openExternal('https://github.com/dluss/imger')}>
              <Github size={16} /> GitHub <ArrowUpRight size={14} />
            </button>
            <button type="button" onClick={() => window.api.openExternal('https://github.com/dluss/imger/releases/latest')}>
              Latest release <ArrowUpRight size={14} />
            </button>
            <button type="button" onClick={() => window.api.openExternal('https://github.com/dluss/imger/blob/main/THIRD_PARTY_NOTICES.md')}>
              <FileText size={16} /> Open-source licences <ArrowUpRight size={14} />
            </button>
          </div>
        </section>

        <section className="about-story-card" aria-labelledby="about-story-heading">
          <div className="about-story-icon"><Aperture size={22} /></div>
          <div className="about-story-copy">
            <p className="about-story-label">Why IMGer exists</p>
            <h2 id="about-story-heading">Small media jobs deserved a real home.</h2>
            <p>
              IMGer began with a practical frustration: compressing a folder, converting a phone photo,
              rescuing a video frame, or cleaning filenames should not require a heavyweight editor or an
              upload to somebody else&apos;s server.
            </p>
            <p>
              That idea became a private media studio, one calm desktop app for repeatable work. It is built
              in public around local processing, clear destinations, and tools that stay out of the way.
            </p>
          </div>
          <dl className="about-principles">
            <div><dt>Local first</dt><dd>Processing stays on your machine whenever the job allows it.</dd></div>
            <div><dt>One useful studio</dt><dd>Everyday image and video tasks share one consistent workflow.</dd></div>
            <div><dt>User controlled</dt><dd>You choose the files, permissions, downloads, and output folders.</dd></div>
          </dl>
        </section>
      </div>
    </div>
  )
}
