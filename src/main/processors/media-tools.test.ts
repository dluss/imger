import { describe, expect, it } from 'vitest'
import { getFfmpegPath, normalizeAsarPath } from './media-tools'

describe('normalizeAsarPath', () => {
  it('rewrites Windows packaged executable paths', () => {
    expect(normalizeAsarPath('C:\\app\\resources\\app.asar\\node_modules\\ffmpeg-static\\ffmpeg.exe', true))
      .toBe('C:\\app\\resources\\app.asar.unpacked\\node_modules\\ffmpeg-static\\ffmpeg.exe')
  })

  it('rewrites POSIX packaged executable paths and leaves development paths alone', () => {
    expect(normalizeAsarPath('/Applications/IMGer.app/Contents/Resources/app.asar/node_modules/ffmpeg-static/ffmpeg', true))
      .toContain('/app.asar.unpacked/node_modules/')
    expect(normalizeAsarPath('/repo/node_modules/ffmpeg-static/ffmpeg', false))
      .toBe('/repo/node_modules/ffmpeg-static/ffmpeg')
  })

  it('resolves the installed development binary', () => {
    expect(getFfmpegPath(false)).toMatch(/ffmpeg(?:\.exe)?$/)
  })
})
