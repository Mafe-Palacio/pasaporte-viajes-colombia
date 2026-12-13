import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    base: process.env.VITE_BASE ?? '/',
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeManifestIcons: false,
        includeAssets: [],
        manifest: {
          id: '/',
          name: 'Pasaporte de Viajes Colombia',
          short_name: 'Pasaporte',
          description:
            'Bitácora interactiva de viajes por los departamentos y municipios de Colombia',
          theme_color: '#2D0C15',
          background_color: '#F8F4ED',
          display: 'standalone',
          orientation: 'portrait',
          start_url: '/',
          scope: '/',
          lang: 'es-CO',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any'
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any'
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable'
            }
          ]
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,json,woff2}'],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          navigateFallbackDenylist: [/^\/api\//],
          runtimeCaching: [
            // Autenticación: nunca cachear
            {
              urlPattern: ({ url }) => url.pathname.includes('/api/auth'),
              handler: 'NetworkOnly'
            },
            // Catálogo geográfico (solo GET): StaleWhileRevalidate con expiración de 7 días
            {
              urlPattern: ({ url, request }) =>
                request.method === 'GET' && url.pathname.includes('/api/geo'),
              handler: 'StaleWhileRevalidate',
              method: 'GET',
              options: {
                cacheName: 'pasaporte-geo-catalog-v1',
                expiration: {
                  maxEntries: 64,
                  maxAgeSeconds: 7 * 24 * 60 * 60
                },
                cacheableResponse: {
                  statuses: [0, 200]
                }
              }
            }
          ]
        }
      })
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.')
      }
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch:
        process.env.DISABLE_HMR === 'true'
          ? null
          : { ignored: ['**/backend/**'] }
    }
  };
});
