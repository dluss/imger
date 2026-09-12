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
    id: 'atelier-light',
    name: 'Atelier Hikari',
    description: 'Minimal glass pavilion',
    hero: './themes/atelier-light.webp',
    swatches: ['#faf8fc', '#de91b1', '#b8a8cb'],
  },
  {
    id: 'atelier-dark',
    name: 'Atelier Yoru',
    description: 'Minimal nocturnal pavilion',
    hero: './themes/atelier-dark.webp',
    swatches: ['#0b0911', '#cf7599', '#f4f1f7'],
  },
  {
    id: 'aura',
    name: 'Aura',
    description: 'Dichroic glass ribbon',
    hero: './themes/aura.webp',
    swatches: ['#f4f5ff', '#684ca8', '#e9b8ee'],
  },
]

export const themeById = (id: ThemeId): ThemeDefinition =>
  THEMES.find((theme) => theme.id === id) ?? THEMES[0]

export function normalizeTheme(theme: unknown): ThemeId {
  // Keep existing Atelier users on the new dark variant after the theme split.
  if (theme === 'anime') return 'atelier-dark'
  return THEMES.some((item) => item.id === theme) ? theme as ThemeId : 'midnight'
}

export function getStoredTheme(): ThemeId {
  try {
    const raw = localStorage.getItem('imger.preferences.v1')
    const theme = raw ? JSON.parse(raw)?.state?.theme : undefined
    return normalizeTheme(theme)
  } catch {
    return 'midnight'
  }
}
