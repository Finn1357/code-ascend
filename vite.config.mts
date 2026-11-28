import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// Webview bundle. File names are fixed (no hashes) so the extension host can reference them.
export default defineConfig(({ mode }) => ({
  root: path.resolve(import.meta.dirname, 'src/webview'),
  base: './',
  plugins: [react()],
  define: {
    __ASCEND_PREVIEW__: JSON.stringify(mode === 'preview'),
  },
  server: { port: 5199, strictPort: false },
  build: {
    outDir: path.resolve(import.meta.dirname, 'dist/webview'),
    emptyOutDir: true,
    sourcemap: mode !== 'production',
    minify: mode === 'production',
    cssCodeSplit: false,
    assetsInlineLimit: 0,
    rollupOptions: {
      input: path.resolve(import.meta.dirname, 'src/webview/index.html'),
      output: {
        entryFileNames: 'assets/index.js',
        chunkFileNames: 'assets/[name].js',
        assetFileNames: (info) => (info.names?.[0]?.endsWith('.css') ? 'assets/index.css' : 'assets/[name][extname]'),
      },
    },
  },
}));
