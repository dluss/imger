import type { ThemeId } from '../types'

export interface ThemeDefinition {
  id: ThemeId
  name: string
  description: string
  hero: string
  swatches: [string, string, string]
}

export const THEMES: ThemeDefinition[] = [
  {
    id: 'midnight',
    name: 'Midnight',
    description: 'High-contrast monochrome',
    hero: './hero-media-sculpture.webp',
    swatches: ['#08080b', '#202024', '#f0f0ec'],
  },
  {
    id: 'light',
    name: 'Mineral Light',
    description: 'Clean silver and warm white',
    hero: './themes/light.webp',
    swatches: ['#f4f2ed', '#ffffff', '#2a2927'],
  },
  {
    id: 'soft-dark',
    name: 'Graphite',
    description: 'Low-contrast smoke and plum',
    hero: './themes/soft-dark.webp',
    swatches: ['#181518', '#312a30', '#e6dcdf'],
  },
  {
    id: 'soft-light',
    name: 'Pearl Sage',
    description: 'Soft stone and quiet green',
    hero: './themes/soft-light.webp',
    swatches: ['#ebe8df', '#c9cfc3', '#343833'],
  },
  {
    id: 'anime',
    name: 'Atelier',
    description: 'Editorial anime and dusty rose',
    hero: './themes/anime.webp',
    swatches: ['#171518', '#b88988', '#eee8e3'],
  },
  {
    id: 'crimson',
    name: 'Crimson',
    description: 'Cinematic comic red',
    hero: './themes/crimson.webp',
    swatches: ['#14090b', '#a51f2b', '#f2e8e6'],
  },
]

export const themeById = (id: ThemeId): ThemeDefinition =>
  THEMES.find((theme) => theme.id === id) ?? THEMES[0]

export function getStoredTheme(): ThemeId {
  try {
    const raw = localStorage.getItem('imger.preferences.v1')
    const theme = raw ? JSON.parse(raw)?.state?.theme : undefined
    return THEMES.some((item) => item.id === theme) ? theme : 'midnight'
  } catch {
    return 'midnight'
  }
}
