/**
 * PARCOURS — joue le PUPITRE DE GATE (docs/pupitre-de-gate.html) à la place de Reda.
 *
 * Campagne de finalisation (2026-09-01). Un parcours = UNE ligne du pupitre,
 * jouée comme un humain sur le vrai Chrome (harnais CDP + pilote par les vrais
 * contrôles), regardée par l'agent qui la joue (captures), et rendue en UNE
 * ligne : `id | mode | verdict | preuve`.
 *
 * Les parcours vivent dans `bancs/parcours/<onglet>.mjs` — un fichier par
 * onglet du pupitre, un seul écrivain par fichier. Chaque fichier exporte :
 *
 *   export const ONGLET = 'jour'
 *   export const PARCOURS = {
 *     J1: {
 *       mode: 'SCRIPTÉ' | 'CHROME-RÉEL' | 'MAIN',
 *       seed: 1,                 // ?seed=N (N ≥ 1) — JAMAIS 0, jamais le document de Reda
 *       w: 1280, h: 800,         // fenêtre
 *       raison: '…',             // MAIN / CHROME-RÉEL : pourquoi le headless ne suffit pas
 *       consigne: '…',           // MAIN / CHROME-RÉEL : le geste exact à faire, ce qu'il faut regarder
 *       async jouer(ctx) { …; return { verdict: 'OK'|'KO', preuve: '…', note: '…' } },
 *     },
 *   }
 *
 * `ctx` = { page, cdp, j, capture(nom), base, erreurs, harnais, pilote, id }.
 *  - `j` est le journal du harnais : `j.cas(nom, attendu, mesure, verdict)`
 *    — chaque assertion intermédiaire y laisse une ligne, c'est la PREUVE.
 *  - `capture(nom)` écrit `captures/<ID>-<nom>.jpg` et rend son chemin. L'agent
 *    qui joue REGARDE la capture (Read) avant de rendre un verdict visuel.
 *
 * Résultat : `docs/archives-campagnes/campagne-finalisation/joue/<ID>.json`
 *   { id, onglet, mode, verdict, preuve, note, date, par, captures, lignes, erreursPage }
 * que `bancs/pupitre-joue.mjs` verse dans le pupitre (champ `joue`).
 *
 * Trois verdicts, et pas d'autre : OK · KO · MAIN (réservé à Reda). Une ligne
 * CHROME-RÉEL rend MAIN-CHROME tant qu'elle n'a pas été rejouée dans le Chrome
 * réel (pas headless) ; le rejeu écrit alors OK ou KO par-dessus.
 *
 * Usage :
 *   ENCRE_URL=http://localhost:5174 node bancs/parcours.mjs --onglet jour [--test J1,J2] [--par agent-jour]
 * Sortie : une ligne par cas, code 1 si un KO, 3 si un cas n'a pas pu être joué.
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import * as harnais from './harnais.mjs'
import * as pilote from './pilote.mjs'

const ICI = path.dirname(fileURLToPath(import.meta.url))
const RACINE = path.resolve(ICI, '..')
const CAMPAGNE = path.join(RACINE, 'docs/archives-campagnes/campagne-finalisation')
const DIR_JOUE = path.join(CAMPAGNE, 'joue')
const DIR_CAPT = path.join(CAMPAGNE, 'captures')
const BASE = process.env.ENCRE_URL ?? 'http://localhost:5174'

if (/5173/.test(BASE)) {
  console.error('REFUS : le port 5173 est celui de Reda. Lance un serveur dédié (npx vite --port 5174) et passe ENCRE_URL.')
  process.exit(2)
}

function args() {
  const a = process.argv.slice(2)
  const o = { onglet: null, tests: null, par: 'campagne', garder: false }
  for (let i = 0; i < a.length; i++) {
    if (a[i] === '--onglet') o.onglet = a[++i]
    else if (a[i] === '--test') o.tests = a[++i].split(',').map((s) => s.trim()).filter(Boolean)
    else if (a[i] === '--par') o.par = a[++i]
    else if (a[i] === '--garder') o.garder = true
  }
  if (!o.onglet) {
    console.error('usage : node bancs/parcours.mjs --onglet <id> [--test A,B] [--par nom]')
    process.exit(2)
  }
  return o
}

export async function jouerUn(id, p, { onglet, par }) {
  fs.mkdirSync(DIR_JOUE, { recursive: true })
  fs.mkdirSync(DIR_CAPT, { recursive: true })
  const j = harnais.journal(`${onglet}/${id}`)
  const captures = []
  const date = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16).replace('T', ' ')
  const res = { id, onglet, mode: p.mode ?? 'SCRIPTÉ', verdict: 'MAIN', preuve: '', note: '', date, par, captures, lignes: [], erreursPage: [] }

  if (p.mode === 'MAIN' || (p.mode === 'CHROME-RÉEL' && typeof p.jouer !== 'function')) {
    res.verdict = p.mode === 'MAIN' ? 'MAIN' : 'MAIN-CHROME'
    res.preuve = `${p.mode} — ${p.raison ?? '(raison manquante)'}`
    res.note = p.consigne ?? ''
    res.raison = p.raison ?? ''
    res.consigne = p.consigne ?? ''
    ecrire(res)
    return res
  }

  const seed = p.seed ?? 1
  if (!(seed >= 1)) throw new Error(`${id} : seed doit être ≥ 1 (jamais le document de Reda)`)
  const query = p.query ?? `?seed=${seed}`
  const s = await harnais.ouvrir({ query, w: p.w ?? 1280, h: p.h ?? 800, base: BASE })
  const ctx = {
    id, page: s.page, cdp: s.cdp, j, base: BASE, erreurs: s.erreurs, harnais, pilote, query,
    async capture(nom) {
      const f = path.join(DIR_CAPT, `${id}-${nom}.jpg`)
      await s.page.screenshot({ path: f, type: 'jpeg', quality: 72 })
      captures.push(path.relative(RACINE, f))
      return f
    },
  }
  let sortie
  try {
    sortie = await p.jouer(ctx)
  } catch (e) {
    j.cas('exception', 'aucune', String(e && e.stack ? e.stack.split('\n').slice(0, 3).join(' ⏎ ') : e), false)
    sortie = { verdict: 'KO', preuve: `exception : ${e && e.message ? e.message : e}` }
  } finally {
    await s.fermer()
  }
  const b = j.bilan()
  res.lignes = b.texte.split('\n').filter((l) => /^\s+[·✗⊘⌛‼…]/.test(l)).map((l) => l.trim())
  res.erreursPage = s.erreurs.slice(0, 5)
  if (p.mode === 'CHROME-RÉEL' && process.env.ENCRE_HEADED !== '1') {
    // Le scripté ne fait que préparer ; le verdict final vient du rejeu en Chrome réel
    // (`ENCRE_HEADED=1` : vraie fenêtre, GPU — le même parcours rend alors OK/KO).
    res.verdict = 'MAIN-CHROME'
    res.raison = p.raison ?? ''
    res.consigne = p.consigne ?? ''
    res.preuve = `CHROME-RÉEL à rejouer — scripté : ${sortie?.verdict ?? '?'} · ${sortie?.preuve ?? ''}`
  } else {
    if (p.mode === 'CHROME-RÉEL') res.mode = 'CHROME-RÉEL (fenêtre réelle, GPU)'
    res.verdict = sortie?.verdict === 'OK' && b.ko === 0 ? 'OK' : sortie?.verdict === 'MAIN' ? 'MAIN' : 'KO'
    res.preuve = sortie?.preuve ?? (b.ko === 0 ? `${b.ok} assertion(s) OK` : `${b.ko} assertion(s) KO`)
    if (sortie?.verdict === 'OK' && b.ko > 0) res.preuve += ` — mais ${b.ko} assertion(s) du journal KO`
  }
  res.note = sortie?.note ?? ''
  if (s.erreurs.length) res.note += (res.note ? ' · ' : '') + `${s.erreurs.length} erreur(s) page : ${s.erreurs[0].slice(0, 120)}`
  ecrire(res)
  return res
}

function ecrire(res) {
  fs.writeFileSync(path.join(DIR_JOUE, `${res.id}.json`), JSON.stringify(res, null, 1) + '\n')
}

export function ligne(res) {
  return `${res.id} | ${res.mode} | ${res.verdict} | ${res.preuve.replace(/\s+/g, ' ').slice(0, 140)}`
}

async function main() {
  const o = args()
  const fichier = path.join(ICI, 'parcours', `${o.onglet}.mjs`)
  if (!fs.existsSync(fichier)) {
    console.error(`pas de parcours pour l'onglet ${o.onglet} (${fichier})`)
    process.exit(2)
  }
  const mod = await import(pathToFileURL(fichier).href)
  const ids = o.tests ?? Object.keys(mod.PARCOURS)
  let ko = 0, nonJoue = 0
  for (const id of ids) {
    const p = mod.PARCOURS[id]
    if (!p) { console.log(`${id} | ? | NON JOUÉ | pas de parcours dans ${o.onglet}.mjs`); nonJoue++; continue }
    const r = await jouerUn(id, p, { onglet: mod.ONGLET ?? o.onglet, par: o.par })
    if (r.verdict === 'KO') ko++
    console.log(ligne(r))
  }
  process.exitCode = ko ? 1 : nonJoue ? 3 : 0
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
