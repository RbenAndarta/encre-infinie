/**
 * BANC — LE BUILD DE PRODUCTION DÉMARRE (constat A20 de l'atelier, 29/09).
 *
 * Tous les bancs jouent le serveur de DEV. Or le dev et la production ne
 * découpent pas le code pareil : en dev, Vite sert Pixi comme un module à part
 * (pré-bundle esbuild) ; en production, Rollup range le cœur de Pixi DANS le
 * morceau d'entrée, à côté de `main.ts`. Et `main.ts` attend `app.init` au
 * premier niveau (top-level await) — qui importe dynamiquement le moteur
 * WebGL, dont le morceau importe… le morceau d'entrée, encore suspendu sur cet
 * `await`. Interblocage : l'interface s'affiche, le moteur ne démarre jamais,
 * aucune erreur nulle part. Mesuré le 29/09 : `window.encre` absent après 20 s,
 * sur le premier build servi de l'histoire du projet — la mise en ligne des
 * testeurs aurait montré une page morte.
 *
 * Le banc bâtit DEUX fois : le vrai build, et un TÉMOIN qui retire le morceau
 * `pixi` (`ENCRE_TEMOIN_SANS_CHUNK_PIXI=1`, lu par `vite.config.ts`). Le témoin
 * DOIT rester bloqué : c'est la contre-preuve que ce banc sait voir la panne.
 *
 *   npm run banc:build
 */

import { spawn, spawnSync } from 'node:child_process'
import path from 'node:path'
import { jouer, ouvrir, geste, segment, frame } from './harnais.mjs'

const RACINE = path.resolve(import.meta.dirname, '..')
const dormir = (ms) => new Promise((r) => setTimeout(r, ms))

function batir(dossier, env) {
  const r = spawnSync('npx', ['vite', 'build', '--outDir', dossier, '--emptyOutDir'],
    { cwd: RACINE, env: { ...process.env, ...env }, encoding: 'utf8', timeout: 240000 })
  if (r.status !== 0) throw new Error(`vite build a échoué (${r.status}) : ${(r.stderr || '').slice(-400)}`)
}

async function servir(dossier, port) {
  const p = spawn('npx', ['vite', 'preview', '--outDir', dossier, '--port', String(port), '--strictPort'],
    { cwd: RACINE, stdio: 'ignore', detached: true })
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(`http://localhost:${port}/`)).ok) return p } catch { /* pas encore */ }
    await dormir(150)
  }
  process.kill(-p.pid)
  throw new Error(`vite preview ne répond pas sur ${port}`)
}

/** Démarre-t-il ? Rend `{ demarre, trait, erreurs }` — jamais d'exception. */
async function essayer(port) {
  let s
  try {
    s = await ouvrir({ base: `http://localhost:${port}/`, query: '?seed=1' })
  } catch (e) {
    return { demarre: false, trait: false, erreurs: [String(e.message).slice(0, 120)] }
  }
  try {
    const avant = await s.page.evaluate(() => window.__encre.strokes.filter((t) => !t.deleted).length)
    await geste(s.cdp, segment(400, 300, 700, 420, 30, 0.6))
    await frame(s.page, 3)
    const apres = await s.page.evaluate(() => window.__encre.strokes.filter((t) => !t.deleted).length)
    const api = await s.page.evaluate(async () => (await window.encre.appeler('api.version')).ok)
    return { demarre: true, trait: apres === avant + 1, api, erreurs: s.erreurs.slice(0, 3) }
  } finally {
    await s.fermer()
  }
}

await jouer('Le build de production démarre (A20)', async (j) => {
  const variantes = [
    { nom: 'témoin sans morceau pixi', env: { ENCRE_TEMOIN_SANS_CHUNK_PIXI: '1' }, port: 4191, temoin: true },
    { nom: 'build réel', env: {}, port: 4192, temoin: false },
  ]
  for (const v of variantes) {
    const dossier = path.join('bancs/sorties', `build-${v.temoin ? 'temoin' : 'reel'}`)
    batir(dossier, v.env)
    const serveur = await servir(dossier, v.port)
    try {
      const r = await essayer(v.port)
      if (v.temoin) {
        j.cas(`${v.nom} : le moteur démarre`, 'window.encre en ≤ 20 s', r, r.demarre, { contrePreuve: true })
      } else {
        j.cas(`${v.nom} : le moteur démarre`, 'window.encre en ≤ 20 s', { demarre: r.demarre, erreurs: r.erreurs }, r.demarre)
        j.cas(`${v.nom} : un trait de stylet se pose`, '+1 trait', r.trait, r.trait === true)
        j.cas(`${v.nom} : la façade répond`, 'api.version ok', r.api, r.api === true)
        j.cas(`${v.nom} : aucune erreur de page`, '[]', r.erreurs, r.demarre && r.erreurs.length === 0)
      }
    } finally {
      process.kill(-serveur.pid)
    }
  }
})
