import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// "artifact" builds the copy that runs inside claude.ai, where service workers are not allowed.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), tailwindcss(), VitePWA({
    disable: mode === 'artifact', registerType: 'autoUpdate', injectRegister: false,
    includeAssets: ['icon.svg', 'apple-touch-icon.png', 'fonts/*.woff2', 'data/strokes.json'],
    workbox: { globPatterns: ['**/*.{js,css,html,woff2,json,svg,png}'], maximumFileSizeToCacheInBytes: 6_000_000, navigateFallback: 'index.html',
      // Recordings are large and never change under one name, so each is kept the first time it arrives.
      runtimeCaching: [{ urlPattern: ({ url }) => /\/audio\/.+\.mp3$/.test(url.pathname), handler: 'CacheFirst', options: { cacheName: 'voice', cacheableResponse: { statuses: [200] } } }] },
    manifest: {
      name: '小步 Xiǎobù: read Taiwanese Mandarin', short_name: '小步', description: 'Learn to read Taiwanese Mandarin, one little step at a time.', lang: 'en', dir: 'ltr',
      start_url: './', scope: './', display: 'standalone', background_color: '#f5efdf', theme_color: '#f5efdf', categories: ['education'],
      icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }, { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
    },
  })],
  build: { outDir: mode === 'artifact' ? 'dist-artifact' : 'dist', target: 'es2022', chunkSizeWarningLimit: 1200 },
}))
