import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Served from GitHub Pages at /automatic-fiesta/
  base: '/automatic-fiesta/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['pwa-192.png', 'pwa-512.png'],
      manifest: {
        name: 'GrooveBox — Loop Sketchpad',
        short_name: 'GrooveBox',
        description: 'Beginner-friendly drum & chord loop maker. Export MIDI/WAV to your DAW.',
        theme_color: '#14333C',
        background_color: '#14333C',
        display: 'standalone',
        orientation: 'any',
        start_url: '/automatic-fiesta/',
        scope: '/automatic-fiesta/',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,woff2}']
      }
    })
  ]
});
