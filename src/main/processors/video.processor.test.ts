import fs from 'fs/promises'
import os from 'os'
import path from 'path'
import { describe, expect, it } from 'vitest'
import { getVideoFramePreview, parseFfmpegDuration } from './video.processor'
import { runFfmpeg } from './media-tools'

describe('video duration parsing', () => {
  it('reads FFmpeg duration diagnostics as seconds', () => {
    expect(parseFfmpegDuration('Duration: 01:02:03.456, start: 0.000000, bitrate: 900 kb/s'))
      .toBeCloseTo(3723.456)
  })

  it('returns zero when duration is unavailable', () => {
    expect(parseFfmpegDuration('Duration: N/A, start: 0.000000')).toBe(0)
  })

  it('renders and caches a preview at the selected timestamp', async () => {
    const temporaryDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'imger-preview-test-'))
    const videoPath = path.join(temporaryDirectory, 'clip.mp4')
    try {
      await runFfmpeg([
        '-f', 'lavfi',
        '-i', 'color=c=white:s=96x64:d=1',
        '-c:v', 'libx264',
        '-pix_fmt', 'yuv420p',
        '-y', videoPath,
      ])
      const first = await getVideoFramePreview(videoPath, temporaryDirectory, '00:00:00.500')
      const cached = await getVideoFramePreview(videoPath, temporaryDirectory, '00:00:00.500')
      expect(first).toMatch(/^data:image\/jpeg;base64,/)
      expect(cached).toBe(first)
    } finally {
      await fs.rm(temporaryDirectory, { recursive: true, force: true })
    }
  })
})
