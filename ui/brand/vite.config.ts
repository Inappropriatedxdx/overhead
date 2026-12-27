import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  root: import.meta.dirname,
  base: './',
  plugins: [react()],
  build: { outDir: '../../brand/page', emptyOutDir: true, assetsInlineLimit: 1e7, chunkSizeWarningLimit: 900 },
})
