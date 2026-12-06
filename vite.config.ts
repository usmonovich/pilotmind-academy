import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

const base = process.env.BASE_PATH ?? '/pilotmind-academy/'

export default defineConfig({
  base,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'PilotMind Academy — тренажёры ППО',
        short_name: 'PilotMind',
        description: 'Бесплатные офлайн-тренажёры для подготовки к психологическому отбору в авиации',
        lang: 'ru',
        start_url: base,
        scope: base,
        display: 'standalone',
        background_color: '#0b1220',
        theme_color: '#0b1220',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,json,woff2}'],
        navigateFallback: base + 'index.html',
        // записи диктантов кешируются при первом прослушивании и затем доступны офлайн
        runtimeCaching: [{
          urlPattern: /\/audio\/.*\.(mp3|m4a|ogg|opus|wav)$/,
          handler: 'CacheFirst',
          options: { cacheName: 'pm-audio', rangeRequests: true, cacheableResponse: { statuses: [0, 200] }, expiration: { maxEntries: 20 } },
        }],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    setupFiles: ['src/test-setup.ts'],
  },
})
