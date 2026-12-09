import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';

// En GitHub Actions se define BASE_PATH=/<repo>/ ; en local, '/'.
const base = process.env.BASE_PATH || '/';

export default defineConfig({
  base,
  build: { chunkSizeWarningLimit: 900 },
  plugins: [
    preact(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      injectRegister: false,
      injectManifest: { globPatterns: ['**/*.{js,css,html,svg,png,woff2,webmanifest}'] },
      manifest: {
        name: 'WishTogether',
        short_name: 'WishTogether',
        description: 'Lista de deseos para dos',
        lang: 'es',
        display: 'standalone',
        orientation: 'portrait',
        // Android pinta la barra de navegación del sistema con este color y no deja cambiarlo en vivo:
        // blanco, como la barra inferior de la app, para que sirva a los dos. La barra de arriba la
        // cambia en vivo el meta theme-color (acento de quien se está viendo).
        theme_color: '#FFFFFF',
        background_color: '#FFFAF6',
        start_url: base,
        scope: base,
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        share_target: {
          action: `${base}share-target`,
          method: 'POST',
          enctype: 'multipart/form-data',
          params: {
            title: 'title',
            text: 'text',
            url: 'url',
            files: [{ name: 'image', accept: ['image/*'] }],
          },
        },
      } as any,
    }),
  ],
});
