import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

// Production only: the dev server needs inline scripts.
const contentSecurityPolicy: Plugin = {
  name: 'content-security-policy',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      injectTo: 'head-prepend',
      attrs: {
        'http-equiv': 'Content-Security-Policy',
        content:
          "default-src 'self'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'none'",
      },
    },
  ],
};

export default defineConfig({
  base: '/laixe/',
  plugins: [
    react(),
    contentSecurityPolicy,
    VitePWA({
      registerType: 'prompt',
      manifest: {
        name: 'LaiChac: lý thuyết lái xe hạng B',
        short_name: 'LaiChac',
        lang: 'vi',
        display: 'standalone',
        background_color: '#f4f6f8',
        theme_color: '#f4f6f8',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      // Every question must work offline: the app and pack.json are precached here,
      // the figures are downloaded by src/ui/offline.ts.
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,json}'],
        globIgnores: ['packs/*/images/**'],
        runtimeCaching: [{
          urlPattern: ({ url, sameOrigin }) => sameOrigin && /\/packs\/[^/]+\/images\//.test(url.pathname),
          handler: 'CacheFirst',
          options: { cacheName: 'laixe-figures' },
        }],
        cleanupOutdatedCaches: true,
        // Take over the very first page too, so it works offline without a restart.
        clientsClaim: true,
      },
    }),
  ],
  build: { target: 'es2022' },
  test: { include: ['src/**/*.test.ts'] },
});
