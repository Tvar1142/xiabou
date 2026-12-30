import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'
import { keepClips } from './lib/clips'
import { initSpeech } from './lib/speech'
import { initStorage, inArtifact } from './lib/storage'

initSpeech()
void initStorage().finally(() => {
  createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
})
if (!inArtifact && import.meta.env.PROD) void import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true })).then(() => setTimeout(() => void keepClips(), 6000)).catch(() => {})
