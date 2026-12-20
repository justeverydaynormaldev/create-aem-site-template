import {defineConfig} from 'vite';
import {fileURLToPath} from 'node:url';

export default defineConfig({
  base: './',
  publicDir: false,
  build: {
    lib: {
      entry: fileURLToPath(new URL('./src/theme.ts', import.meta.url)),
      name: 'ReferenceSiteTheme',
      formats: ['iife'],
      fileName: () => 'js/theme.js',
      cssFileName: 'theme'
    },
    assetsInlineLimit: 0,
    // La sortie Adobe est stable; aucune URL absolue.
    rollupOptions: {output: {assetFileNames: asset => asset.names.includes('theme.css') ? 'css/theme.css' : 'resources/[name][extname]'}}
  }
});
