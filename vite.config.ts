import { execFileSync } from 'node:child_process'
import { defineConfig } from 'vite'

// Tampon de version : commit + heure de build, loggé au boot et visible dans
// l'overlay debug — fini les sessions de debug sur un onglet qui tourne une
// vieille version sans que personne ne le sache.
let commit = 'inconnu'
try {
  commit = execFileSync('git', ['rev-parse', '--short', 'HEAD']).toString().trim()
} catch {
  // hors dépôt git : tampon horaire seul
}

export default defineConfig({
  define: {
    __ENCRE_BUILD__: JSON.stringify(`${commit} · ${new Date().toLocaleString('fr-FR')}`),
  },
  // top-level await (boot Pixi) : cible moderne requise
  build: { target: 'es2022' },
  esbuild: { target: 'es2022' },
  optimizeDeps: { esbuildOptions: { target: 'es2022' } },
})
