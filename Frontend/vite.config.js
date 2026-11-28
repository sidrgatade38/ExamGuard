import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt', // Controlled prompt update strategy
      strategies: 'generateSW',
      manifestFilename: 'manifest.webmanifest',
      includeAssets: [
        'favicon.ico',
        'favicon-16x16.png',
        'favicon-32x32.png',
        'apple-touch-icon.png',
        'icon.svg',
        'icons/*.png',
      ],
      manifest: {
        id: 'examguard-secure-pwa',
        name: 'ExamGuard – Secure Question Paper Management System',
        short_name: 'ExamGuard',
        description: 'Secure Examination Question Paper Management System for the Department of Computer Engineering',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        dir: 'ltr',
        lang: 'en-IN',
        theme_color: '#0f172a',
        background_color: '#0f172a',
        categories: ['education', 'productivity', 'utilities'],
        prefer_related_applications: false,
        icons: [
          {
            src: '/icons/icon-48x48.png',
            sizes: '48x48',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/icon-72x72.png',
            sizes: '72x72',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/icon-96x96.png',
            sizes: '96x96',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/icon-128x128.png',
            sizes: '128x128',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/icon-144x144.png',
            sizes: '144x144',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/icon-152x152.png',
            sizes: '152x152',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/icon-180x180.png',
            sizes: '180x180',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/icon-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/icon-384x384.png',
            sizes: '384x384',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/icon-maskable-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: '/icons/icon-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: '/icons/icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
        ],
        shortcuts: [
          {
            name: 'Open ExamGuard',
            short_name: 'ExamGuard',
            description: 'Launch the ExamGuard workspace',
            url: '/',
            icons: [{ src: '/icons/icon-96x96.png', sizes: '96x96', type: 'image/png' }],
          },
          {
            name: 'My Dashboard',
            short_name: 'Dashboard',
            description: 'Access examination management workspace',
            url: '/teacher',
            icons: [{ src: '/icons/icon-96x96.png', sizes: '96x96', type: 'image/png' }],
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        // Strictly exclude API routes, storage, and dynamic PDFs from SPA navigation fallback
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api/, /^\/storage/, /.*\.pdf$/],
        runtimeCaching: [
          {
            // Public Google Fonts stylesheets & webfont binaries
            urlPattern: /^https:\/\/fonts\.(?:googleapis|gstatic)\.com\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'google-fonts',
              expiration: {
                maxEntries: 15,
                maxAgeSeconds: 60 * 60 * 24 * 365, // 1 year
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            // Public institutional branding logo/favicon assets strictly from branding bucket
            urlPattern: /^https:\/\/.*\.supabase\.co\/storage\/v1\/object\/public\/examguard-branding\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'public-branding-assets',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            // STRICT SECURITY RULE (Module 29 / Section 8):
            // All API endpoints, private question papers, cryptographic material, and auth routes
            // must NEVER be cached by the service worker. Always NetworkOnly!
            urlPattern: /\/api\/.*/i,
            handler: 'NetworkOnly',
            options: {
              // Bypass cache completely
            },
          },
        ],
      },
    }),
  ],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
});
