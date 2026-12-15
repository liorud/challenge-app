import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { VitePWA } from 'vite-plugin-pwa';

// `npm run dev:phone` startet mit HTTPS, damit die Kamera (Barcode-Scanner)
// auch auf dem iPhone im lokalen WLAN funktioniert.
// BASE_PATH: Unterordner beim Hosten, z. B. /challenge-app/ bei GitHub Pages. Standard: /
const base = process.env.BASE_PATH || '/';

export default defineConfig(({ mode }) => ({
  base,
  plugins: [
    react(),
    mode === 'https' && basicSsl(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'Challenge – Fitness & Ernährung',
        short_name: 'Challenge',
        description: 'Training, Ernährung, Schlaf und Erfolge an einem Ort.',
        lang: 'de',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#000000',
        theme_color: '#000000',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Startbildschirme lädt iOS selbst, die müssen nicht offline gespeichert werden
        globIgnores: ['**/splash/**'],
        // Die Bibliothek für die KI des Coachs ist gut 6 MB groß und soll offline da sein.
        // Sie wird nur neu geladen, wenn sie sich ändert, nicht bei jedem Update der App.
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.hostname.endsWith('openfoodfacts.org') && url.pathname.includes('/images/'),
            handler: 'CacheFirst',
            options: { cacheName: 'off-images', expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 60 } }
          }
        ]
      }
    })
  ],
  // Eigene Icons als eigene Dateien ausliefern statt ins JS einzubetten;
  // der Service Worker speichert sie trotzdem für offline.
  build: { assetsInlineLimit: (file: string) => (file.replace(/\\/g, '/').includes('/assets/icons/') ? false : undefined) },
  // Die KI des Coachs rechnet in einem Worker, der selbst Module nachlädt
  worker: { format: 'es' },
  server: { host: true }
}));
