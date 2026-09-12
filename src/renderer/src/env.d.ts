/// <reference types="vite/client" />

import type { ImgerApi } from '../../shared/api'

declare global {
  interface Window {
    api: ImgerApi
  }
}

export {}
