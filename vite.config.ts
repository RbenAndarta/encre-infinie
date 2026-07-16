import { defineConfig } from 'vite'

export default defineConfig({
  // top-level await (boot Pixi) : cible moderne requise
  build: { target: 'es2022' },
  esbuild: { target: 'es2022' },
  optimizeDeps: { esbuildOptions: { target: 'es2022' } },
})
