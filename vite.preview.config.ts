// Single-file build for shareable previews (no service worker) — `npm run build:preview`.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
  plugins: [react(), viteSingleFile()],
  define: { 'import.meta.env.VITE_PREVIEW': '"1"' },
  build: { outDir: 'dist-preview' }
});
