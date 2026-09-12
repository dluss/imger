import type { Preset } from '../types'

export const PRESETS: Record<string, Preset[]> = {
  Instagram: [
    { id: 'ig-square', name: 'Square', platform: 'Instagram', width: 1080, height: 1080, ratio: '1:1', description: 'Feed post' },
    { id: 'ig-portrait', name: 'Portrait', platform: 'Instagram', width: 1080, height: 1350, ratio: '4:5', description: 'Feed portrait' },
    { id: 'ig-story', name: 'Story / Reels', platform: 'Instagram', width: 1080, height: 1920, ratio: '9:16', description: 'Story & Reels' },
    { id: 'ig-landscape', name: 'Landscape', platform: 'Instagram', width: 1080, height: 566, ratio: '1.91:1', description: 'Feed landscape' },
  ],
  TikTok: [
    { id: 'tt-video', name: 'Video', platform: 'TikTok', width: 1080, height: 1920, ratio: '9:16', description: 'Standard TikTok' },
    { id: 'tt-square', name: 'Square', platform: 'TikTok', width: 1080, height: 1080, ratio: '1:1', description: 'Square post' },
    { id: 'tt-landscape', name: 'Landscape', platform: 'TikTok', width: 1920, height: 1080, ratio: '16:9', description: 'Landscape post' },
  ],
  YouTube: [
    { id: 'yt-thumb', name: 'Thumbnail', platform: 'YouTube', width: 1280, height: 720, ratio: '16:9', description: 'Video thumbnail' },
    { id: 'yt-banner', name: 'Channel Banner', platform: 'YouTube', width: 2560, height: 1440, ratio: '16:9', description: 'Channel art' },
    { id: 'yt-profile', name: 'Profile Photo', platform: 'YouTube', width: 800, height: 800, ratio: '1:1', description: 'Channel icon' },
  ],
  'Twitter / X': [
    { id: 'tw-post', name: 'Post Image', platform: 'Twitter / X', width: 1200, height: 675, ratio: '16:9', description: 'Feed post' },
    { id: 'tw-header', name: 'Header', platform: 'Twitter / X', width: 1500, height: 500, ratio: '3:1', description: 'Profile header' },
    { id: 'tw-profile', name: 'Profile Photo', platform: 'Twitter / X', width: 400, height: 400, ratio: '1:1', description: 'Avatar' },
  ],
  Facebook: [
    { id: 'fb-cover', name: 'Cover Photo', platform: 'Facebook', width: 851, height: 315, ratio: '2.7:1', description: 'Page cover' },
    { id: 'fb-post', name: 'Post Image', platform: 'Facebook', width: 1200, height: 630, ratio: '1.91:1', description: 'Feed post' },
    { id: 'fb-story', name: 'Story', platform: 'Facebook', width: 1080, height: 1920, ratio: '9:16', description: 'Facebook story' },
  ],
  Common: [
    { id: 'hd', name: 'Full HD', platform: 'Common', width: 1920, height: 1080, ratio: '16:9' },
    { id: '4k', name: '4K UHD', platform: 'Common', width: 3840, height: 2160, ratio: '16:9' },
    { id: 'square-1k', name: 'Square 1000', platform: 'Common', width: 1000, height: 1000, ratio: '1:1' },
    { id: 'a4', name: 'A4 Print 300dpi', platform: 'Common', width: 2480, height: 3508, ratio: 'A4' },
    { id: 'a5', name: 'A5 Print 300dpi', platform: 'Common', width: 1748, height: 2480, ratio: 'A5' },
    { id: 'banner-web', name: 'Web Banner', platform: 'Common', width: 1200, height: 628, ratio: '1.91:1' },
  ],
}

export const ALL_PRESETS: Preset[] = Object.values(PRESETS).flat()
