import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'
import { initSpeech } from './lib/speech'
import { initStorage, inArtifact } from './lib/storage'

initSpeech()
void initStorage().finally(() => {
  createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
})
if (!inArtifact && import.meta.env.PROD) void import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true })).catch(() => {})
