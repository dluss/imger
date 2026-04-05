import React from 'react'
import { useAppStore } from '../../store/useAppStore'
import { cn } from '../../lib/utils'

export const ExtractPanel: React.FC = () => {
  const { extractSettings, updateExtractSettings, files } = useAppStore()
  const videoCount = files.filter((f) => f.isVideo).length

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h3 className="text-[15px] font-semibold text-text">Frame Extraction</h3>
        <p className="text-[13px] text-text-muted mt-1">Export a frame from each video</p>
      </div>

      <div className="h-px bg-border" />

      {videoCount === 0 ? (
        <div className="rounded-lg bg-warning/8 border border-warning/20 p-4 text-[13px] text-warning">
          Add video files to extract frames — MP4, MOV, AVI, MKV and more.
        </div>
      ) : (
        <div className="rounded-lg bg-success/8 border border-success/20 p-4 text-[13px] text-success">
          {videoCount} video{videoCount !== 1 ? 's' : ''} ready for extraction.
        </div>
      )}

      <div className="flex flex-col gap-2.5">
        <span className="text-[13px] text-text-muted">Output format</span>
        <div className="grid grid-cols-2 gap-2">
          {(['png', 'jpg'] as const).map((fmt) => {
            const active = extractSettings.format === fmt
            return (
              <button
                key={fmt}
                onClick={() => updateExtractSettings({ format: fmt })}
                className={cn(
                  'flex flex-col items-start gap-1 px-3 py-3 rounded-lg border text-left transition-colors',
                  active
                    ? 'border-accent bg-accent-subtle'
                    : 'border-white/10 bg-white/6 hover:border-white/22'
                )}
              >
                <span className={cn('text-[14px] font-semibold uppercase', active ? 'text-accent' : 'text-text')}>
                  {fmt}
                </span>
                <span className="text-[12px] text-text-muted">
                  {fmt === 'png' ? 'Lossless' : 'Smaller size'}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-[13px] text-text-muted">Timestamp</label>
        <input
          type="text"
          value={extractSettings.timestamp}
          onChange={(e) => updateExtractSettings({ timestamp: e.target.value })}
          placeholder="00:00:00.001"
          className="h-9 w-full rounded-md text-text text-[14px] px-3 font-mono focus:outline-none transition-colors placeholder:text-text-subtle"
          style={{ background: 'rgba(20,25,38,0.75)', border: '1px solid rgba(255,255,255,0.12)' }}
        />
        <span className="text-[12px] text-text-subtle">HH:MM:SS.mmm — position in the video</span>
      </div>
    </div>
  )
}
