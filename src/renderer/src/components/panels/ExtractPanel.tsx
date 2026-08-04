import React from 'react'
import { useAppStore } from '../../store/useAppStore'
import { cn } from '../../lib/utils'
import { Slider } from '../ui/Slider'
import { formatTimecode, formatTimelineTime, parseTimecode } from '../../lib/timecode'

export const ExtractPanel: React.FC = () => {
  const { extractSettings, updateExtractSettings, files } = useAppStore()
  const videoCount = files.filter((f) => f.isVideo).length
  const durations = files
    .filter((file) => file.isVideo && file.duration && file.duration > 0)
    .map((file) => file.duration as number)
  const maxDuration = durations.length > 0 ? Math.min(...durations) : 0
  const parsedTimestamp = parseTimecode(extractSettings.timestamp)
  const sliderValue = maxDuration > 0 ? Math.min(parsedTimestamp ?? 0, maxDuration) : 0
  const timestampInvalid = parsedTimestamp === null || (maxDuration > 0 && parsedTimestamp > maxDuration)

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h3 className="text-[15px] font-semibold text-text">Frame Extraction</h3>
        <p className="text-[13px] text-text-muted mt-1">Export a frame from each video</p>
      </div>

      <div className="h-px bg-border/10" />

      {videoCount === 0 ? (
        <div className="liquid-control rounded-xl p-4 text-[13px] text-warning">
          Add video files to extract frames. MP4, MOV, AVI, MKV and more are supported.
        </div>
      ) : (
        <div className="liquid-control rounded-xl p-4 text-[13px] text-success">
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
                  'liquid-control flex flex-col items-start gap-1 px-3 py-3 rounded-xl border text-left transition-colors',
                  active
                    ? 'border-accent/70 bg-white/12 shadow-[inset_0_1px_0_rgba(255,255,255,.13)]'
                    : 'border-white/10 hover:border-white/22'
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

      <div className="liquid-control flex flex-col gap-3 rounded-xl p-3.5">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="extract-timestamp" className="text-[13px] text-text-muted">Frame position</label>
          <output className="rounded-md border border-white/10 bg-black/20 px-2 py-1 font-mono text-[11px] tabular-nums text-text">
            {parsedTimestamp === null ? '--:--' : formatTimelineTime(parsedTimestamp)}
          </output>
        </div>

        <Slider
          value={sliderValue}
          min={0}
          max={maxDuration || 1}
          step={0.001}
          showValue={false}
          disabled={!maxDuration}
          ariaLabel="Video timeline"
          className="gap-1"
          onChange={(value) => updateExtractSettings({ timestamp: formatTimecode(value) })}
        />

        <div className="-mt-2 flex justify-between font-mono text-[10px] tabular-nums text-text-subtle">
          <span>0:00</span>
          <span>{maxDuration ? formatTimelineTime(maxDuration) : 'Reading duration...'}</span>
        </div>

        <input
          id="extract-timestamp"
          type="text"
          value={extractSettings.timestamp}
          onChange={(event) => updateExtractSettings({ timestamp: event.target.value })}
          placeholder="00:00:00.001"
          aria-invalid={timestampInvalid}
          className={cn(
            'glass-input h-9 w-full rounded-lg border px-3 font-mono text-[13px] text-text tabular-nums focus:outline-none transition-colors placeholder:text-text-subtle',
            timestampInvalid && 'border-danger/55'
          )}
        />
        <span className={cn('text-[11px] leading-relaxed', timestampInvalid ? 'text-danger' : 'text-text-subtle')}>
          {timestampInvalid
            ? maxDuration > 0 && parsedTimestamp !== null
              ? `Choose a position before ${formatTimecode(maxDuration)}.`
              : 'Use HH:MM:SS.mmm format.'
            : videoCount > 1
              ? 'Range uses the shortest selected video.'
              : 'Drag to seek, or enter an exact timecode.'}
        </span>
      </div>
    </div>
  )
}
