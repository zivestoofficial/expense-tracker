import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Relative paths, so the build works from any folder on any host.
  base: './',
  // GitHub Pages can publish the docs folder directly.
  build: { outDir: 'docs' },
  plugins: [react()],
  test: { environment: 'jsdom', setupFiles: './src/setupTests.ts', globals: true },
})
