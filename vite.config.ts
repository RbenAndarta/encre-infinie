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

/**
 * LE SERVEUR DE DEV NE SURVEILLE QUE LE PROJET, pas les copies de travail des
 * agents (30/09, Reda : « je vois un écran blanc qui se charge ») : chaque
 * édition d'un `index.html` dans `.claude/worktrees/…` faisait RECHARGER
 * l'onglet de Reda sur 5173 (`page reload .claude/worktrees/agent-…/index.html`
 * dans le journal de Vite), une dizaine de fois par heure. Chemins absolus
 * depuis la racine où tourne le serveur : dans un worktree, sa propre `src/`
 * reste surveillée (son `.claude/` à lui est vide).
 */
const racine = process.cwd()
const horsProjet = [`${racine}/.claude/`, `${racine}/.atelier/`, `${racine}/bancs/sorties/`]

export default defineConfig({
  server: {
    watch: { ignored: [(chemin: string) => horsProjet.some((d) => chemin.startsWith(d))] },
  },
  define: {
    __ENCRE_BUILD__: JSON.stringify(`${commit} · ${new Date().toLocaleString('fr-FR')}`),
  },
  // top-level await (boot Pixi) : cible moderne requise
  build: {
    target: 'es2022',
    rollupOptions: {
      output: {
        /**
         * PIXI DANS SON PROPRE MORCEAU — sans quoi le build de production NE
         * DÉMARRE PAS (constat A20 de l'atelier, `npm run banc:build`).
         *
         * `main.ts` attend `app.init` au premier niveau. `app.init` importe
         * dynamiquement le moteur WebGL de Pixi ; si le cœur de Pixi vit dans
         * le morceau d'ENTRÉE (le choix par défaut de Rollup), le morceau du
         * moteur importe l'entrée — encore suspendue sur cet `await` — et
         * chacun attend l'autre pour toujours : interface affichée, moteur
         * jamais prêt, aucune erreur. En dev, Vite sert Pixi comme un module à
         * part, d'où une panne invisible à tous les bancs joués sur 5173.
         * Isolé ici, Pixi s'évalue en entier AVANT l'entrée, et l'import
         * dynamique ne dépend plus de rien de suspendu.
         *
         * `ENCRE_TEMOIN_SANS_CHUNK_PIXI=1` rend la découpe d'avant : c'est le
         * témoin du banc, qui DOIT rester bloqué (contre-preuve).
         */
        manualChunks: process.env.ENCRE_TEMOIN_SANS_CHUNK_PIXI === '1'
          ? undefined
          : (id) => (id.includes('/node_modules/pixi.js/') || id.includes('/node_modules/@pixi/') ? 'pixi' : undefined),
      },
    },
  },
  esbuild: { target: 'es2022' },
  optimizeDeps: { esbuildOptions: { target: 'es2022' } },
})
