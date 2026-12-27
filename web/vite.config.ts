import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'favicon.ico',
        'assets/site_logo.png',
        'assets/background.jpg',
        'assets/unflipped.jpg',
        'pwa-192.png',
        'pwa-512.png',
      ],
      manifest: {
        name: 'Small Town — Werewolf',
        short_name: 'Small Town',
        description: 'Real-time Werewolf card game for playing with friends.',
        theme_color: '#1c2816',
        background_color: '#141e10',
        display: 'standalone',
        orientation: 'portrait-primary',
        start_url: '/',
        icons: [
          {
            src: '/pwa-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: '/pwa-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,jpg,svg,webp,woff2}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//, /\.php$/],
        runtimeCaching: [
          {
            urlPattern: /\/assets\/cards\/.*\.jpg$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'smalltown-cards',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 30 },
            },
          },
        ],
      },
    }),
  ],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:8090',
      '/settings.php': 'http://localhost:8090',
      '/simple_ajax.php': 'http://localhost:8090',
      '/smltown_ajax.php': 'http://localhost:8090',
      '/smltown_websocket.php': {
        target: 'ws://localhost:8090',
        ws: true,
      },
    },
  },
});
