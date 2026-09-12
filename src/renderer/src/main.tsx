import React from 'react'
import ReactDOM from 'react-dom/client'
import '@fontsource/archivo-black/latin-400.css'
import { App } from './App'
import { getStoredTheme } from './lib/themes'
import './index.css'

document.documentElement.dataset.theme = getStoredTheme()

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
