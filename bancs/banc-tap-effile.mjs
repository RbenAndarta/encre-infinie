/**
 * BANC DU TAP EFFILÉ — un tap, ou un geste à peu de points, laisse une touche
 * avec une brosse à fuseaux (constat A28 de l'atelier).
 *
 * LE DÉFAUT QU'IL ÉPINGLE. La rampe des fuseaux pince les DEUX bouts d'un trait
 * à zéro, quelle que soit la longueur du fuseau, et elle ne s'évalue qu'aux
 * points de la ligne centrale. Or `getStrokePoints` saute tout point tant que
 * la longueur parcourue n'atteint pas `size` (sauf le dernier), et donne à un
 * point SEUL un second point fabriqué à ~0,8 px : un tap, un tap tremblé, une
 * touche de 12 px ou un jeté de 120 px en 3 points n'ont que DEUX points, leurs
 * deux bouts, pincés. Mesuré (Pinceau souple 30 px, pression 0,8) : tap → 0,8 ×
 * 0,8 px de géométrie ; 120 px en 3 points → 92,8 × 0,1 px. Le Marqueur, sans
 * fuseau, n'a jamais eu le défaut.
 *
 * ⚠️ DEUX INSTRUMENTS, ET CHACUN A SON DOMAINE.
 *  1. Le NAVIGATEUR : de vrais gestes CDP au stylet (force 0,8), le vrai
 *     sélecteur de brosse, le vrai curseur de taille. On y lit la géométrie
 *     (`__encre.tessGeo`, le vrai constructeur d'options) et le PIXEL au centre
 *     de la touche, après le fondu de naissance en ms RÉELLES (n°41/46).
 *  2. NODE, pour la NEUTRALITÉ au bit : les points RANGÉS par l'app pour des
 *     gestes denses (droite, courbe, boucle fermée, pression variable) sont
 *     retessellés par le tessellateur de la BASE (`git show`, comme
 *     `banc-boucle-ronde`) et par celui de l'arbre, sur les MÊMES entrées.
 *     Rejouer deux fois des gestes dans deux navigateurs ne comparerait pas les
 *     mêmes points ; ici, si. Prémisse : Node reproduit `tessGeo` du navigateur
 *     AU BIT — sans elle, on comparerait une fiction.
 *
 *     BANC_BASE=<commit> node bancs/banc-tap-effile.mjs   (défaut c28b9a8)
 *
 * Le corpus (points + options + géométries) est écrit dans
 * `bancs/sorties/tap-effile-corpus.json` (ignoré par git) pour relecture.
 */

import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { frame, geste, jouer, outilCourant, ouvrir, refermerApresTuile, segment } from './harnais.mjs'
import { obstacle, recharger, reglerTaille } from './pilote.mjs'

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..')
/** Commit de base : le tessellateur « avant » sort de là (le commit qui précède
 * la tranche A28). */
const BASE = process.env.BANC_BASE ?? 'c28b9a8'

/* ─────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────── */

/** ⚠️ `?seed=N` avec N ≥ 1 COUPE la persistance : sans lui le banc écrirait dans
 * l'IndexedDB du document de Reda. Ne jamais « simplifier » cette query. */
const SEMIS = '?seed=1'
const W = 1280
const H = 800
/** Force du stylet CDP — celle de l'atelier où le constat est né. */
const PRESSION = 0.8
/** Les brosses du constat : trois à fuseaux, le Marqueur (sans fuseau) en
 * témoin. La taille est celle de l'atelier, bornée au maximum de la brosse
 * (la Plume plafonne à 20). */
const BROSSES = [
  { titre: 'Pinceau souple', taille: 30, fuseaux: true },
  { titre: "Plume d'encrage", taille: 20, fuseaux: true },
  { titre: 'Pinceau (b)', taille: 30, fuseaux: true },
  { titre: 'Marqueur', taille: 30, fuseaux: false },
]
/** Largeur minimale attendue d'une touche : ½ × taille × pression (le critère
 * du constat). Le corps d'un Pinceau souple 30 px à 0,8 en vaut 45. */
const largeurMin = (taille) => 0.5 * taille * PRESSION
/** Le papier par défaut (#f7f5f0) et l'encre : une touche se lit comme une
 * chute de luminance franche. Seuil large : le GRAIN de certaines brosses
 * éclaircit l'encre par endroits, jamais jusqu'au papier.
 *
 * ⚠️ ET UN PIXEL OPAQUE — correctif d'instrument, trouvé par la contre-preuve
 * du papier. Un seul calque = chemin DIRECT, où `pick` rend l'image PRÉ-papier
 * (leçon n°57 b) : hors encre, (0,0,0,0), dont la luminance est nulle. Sans
 * l'alpha, ce noir transparent passait pour de l'encre. */
const lum = (p) => 0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2]
const LUM_PAPIER = lum([0xf7, 0xf5, 0xf0])
const encre = (p) => p !== null && p[3] >= 200 && lum(p) < LUM_PAPIER - 120

/* ─────────────────────────────── les gestes ─────────────────────────────── */

/** Les gestes À PEU DE POINTS, sur une rangée haute. `centre` = où sonder. */
const Y_COURTS = 230
const COURTS = [
  { nom: 'tap (1 point)', pts: [[280, Y_COURTS, PRESSION]], centre: [280, Y_COURTS] },
  {
    nom: 'tap tremblé (4 points sur < 1 px)',
    pts: [[400, Y_COURTS, PRESSION], [400.3, Y_COURTS + 0.2, PRESSION], [400.5, Y_COURTS + 0.4, PRESSION], [400.7, Y_COURTS + 0.1, PRESSION]],
    centre: [400, Y_COURTS],
  },
  { nom: 'touche de 12 px en 3 points', pts: [[520, Y_COURTS, PRESSION], [526, Y_COURTS, PRESSION], [532, Y_COURTS, PRESSION]], centre: [526, Y_COURTS] },
  { nom: 'jeté de 120 px en 3 points', pts: [[640, Y_COURTS, PRESSION], [700, Y_COURTS, PRESSION], [760, Y_COURTS, PRESSION]], centre: [700, Y_COURTS] },
]
/** Un point de PAPIER, loin de tout geste : la contre-preuve de la sonde. */
const PAPIER_XY = [900, Y_COURTS]

/** Les gestes DENSES du corpus de neutralité — plus longs que leurs fuseaux,
 * échantillonnés comme une main (~2 px). */
function arc(cx, cy, r, a0, a1, k, p) {
  return Array.from({ length: k + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / k
    return [cx + r * Math.cos(a), cy + r * Math.sin(a), p]
  })
}
const DENSES = [
  { nom: 'droite', pts: segment(250, 380, 510, 380, 130, 0.7) },
  {
    nom: 'pression variable',
    pts: segment(600, 380, 860, 380, 130, 0.7).map(([x, y], i) => [x, y, 0.3 + 0.6 * Math.abs(Math.sin(i / 9))]),
  },
  { nom: 'courbe', pts: arc(420, 700, 170, (205 * Math.PI) / 180, (335 * Math.PI) / 180, 190, 0.65) },
  {
    nom: 'boucle fermée',
    pts: (() => {
      const b = arc(960, 560, 60, -Math.PI / 2, (3 * Math.PI) / 2, 190, 0.7)
      b[b.length - 1] = [...b[0]]
      return b
    })(),
  },
]

/* ─────────────────────────────── outillage ─────────────────────────────── */

const visible = (page, sel) =>
  page.evaluate((s) => {
    const el = document.querySelector(s)
    if (el === null) return false
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0
  }, sel)

/** Choisit une brosse par la VRAIE bibliothèque (`#btn-brosse`, tuile par son
 * `title` exact — le motif de `pilote.choisirOutil`), puis la referme. */
async function choisirBrosse(page, titre) {
  for (let i = 0; i < 3 && !(await visible(page, '#brosses')); i++) {
    await page.click('#btn-brosse')
    await page.waitForTimeout(120)
  }
  if (!(await visible(page, '#brosses'))) throw new Error('la bibliothèque de brosses ne s’ouvre pas')
  const avant = await outilCourant(page)
  await page.click(`#brosses .grille button[title="${titre}"]`)
  await page.waitForTimeout(80)
  // UI-2 : la tuile ACTIVE ouvre le Studio PLEIN ÉCRAN — Échap le referme.
  await refermerApresTuile(page, avant)
  await page.waitForTimeout(120)
  await frame(page, 2)
  return page.evaluate(() => ({ tool: window.__encre.tools.tool, ouverte: document.getElementById('brosses').classList.contains('ouvert') }))
}

const pick = (page, x, y) => page.evaluate(([a, b]) => window.__encre.pick(a, b), [Math.round(x), Math.round(y)])
const nbTraits = (page) => page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)

/** Le dernier trait vivant : ses points RANGÉS, les options de `tessOptionsFor`
 * reconstruites à l'identique (main.ts), et `tessGeo` du navigateur. */
const releve = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    const vifs = E.strokes.filter((s) => !s.deleted)
    const s = vifs[vifs.length - 1]
    // Reconstruction de `tessOptionsFor(s)` (main.ts) — la prémisse Node ≡
    // navigateur dit si elle est fidèle.
    let mult = 1
    let detail = Math.min(Math.max(E.camera.zoom / s.drawZoom, 1), 1e6)
    if (s.thicknessLocked) {
      mult = s.drawZoom / E.camera.zoom
      if (!(mult >= 1e-9)) mult = 1e-9
      else if (mult > 1e9) mult = 1e9
      detail = 1
    }
    const opts = { ...s.brush, minRadius: 0.35, detail, radiusScale: mult, netCut: s.alpha >= 1 }
    const g = E.tessGeo(s.id)
    return { id: s.id, points: Array.from(s.points), opts, geo: g.pos, sommets: g.sommets }
  })

/** Boîte de la géométrie ; la LARGEUR d'une touche est son plus petit côté. */
function boite(pos) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (let i = 0; i + 1 < pos.length; i += 2) {
    if (pos[i] < x0) x0 = pos[i]
    if (pos[i] > x1) x1 = pos[i]
    if (pos[i + 1] < y0) y0 = pos[i + 1]
    if (pos[i + 1] > y1) y1 = pos[i + 1]
  }
  if (x0 === Infinity) return { w: 0, h: 0, largeur: 0 }
  return { w: x1 - x0, h: y1 - y0, largeur: Math.min(x1 - x0, y1 - y0) }
}
const fmtBoite = (b) => `${b.w.toFixed(1)} × ${b.h.toFixed(1)} px`
const rgb = (p) => (p === null ? 'null' : `(${p.join(',')})`)

/* ───────────────────── les deux tessellateurs, dans Node ───────────────────── */

async function bâtir() {
  const tmp = mkdtempSync(join(tmpdir(), 'banc-tap-'))
  const src = execFileSync('git', ['show', `${BASE}:src/tessellate.ts`], { cwd: RACINE, encoding: 'utf8', maxBuffer: 1 << 24 })
  writeFileSync(join(tmp, 'base.ts'), src)
  const esbuild = await import('esbuild')
  for (const [nom, entree] of [['base', join(tmp, 'base.ts')], ['arbre', join(RACINE, 'src/tessellate.ts')]]) {
    await esbuild.build({
      entryPoints: [entree], bundle: true, format: 'esm', platform: 'node',
      outfile: join(tmp, `${nom}.mjs`), logLevel: 'warning', absWorkingDir: RACINE,
      nodePaths: [join(RACINE, 'node_modules')],
    })
  }
  return { base: await import(join(tmp, 'base.mjs')), arbre: await import(join(tmp, 'arbre.mjs')) }
}

/** Géométrie complète (positions ET index), copiée hors des tampons scratch. */
function geoNode(M, points, opts) {
  const g = M.tessellateStroke(new Float32Array(points), opts)
  return {
    pos: Array.from(g.positions.subarray(0, g.vertexCount * 2)),
    idx: Array.from(g.indices.subarray(0, g.indexCount)),
  }
}
function memesBits(a, b) {
  if (a.length !== b.length) return false
  for (let k = 0; k < a.length; k++) if (!Object.is(a[k], b[k])) return false
  return true
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('TAP ET GESTE COURT AUX BROSSES EFFILÉES (A28)', async (j) => {
  const T = await bâtir()
  const corpus = []
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: SEMIS, w: W, h: H })
  try {
    for (const B of BROSSES) {
      await recharger(page, { query: SEMIS })
      const ch = await choisirBrosse(page, B.titre)
      const taille = await reglerTaille(page, B.taille)
      j.cas(`${B.titre} · prémisse : brosse choisie, bibliothèque refermée, taille ${B.taille}`, `taille ${B.taille}`,
        `${ch.tool}, ouverte=${ch.ouverte}, taille ${taille}`, ch.ouverte === false && taille === B.taille)

      const traces = []
      for (const g of [...COURTS.map((c) => ({ ...c, court: true })), ...DENSES.map((d) => ({ ...d, court: false }))]) {
        const gene = await obstacle(page, g.pts)
        if (gene !== null) throw new Error(`${B.titre} / ${g.nom} : tracé masqué — ${gene}`)
        const avant = await nbTraits(page)
        await geste(cdp, g.pts, { type: 'pen', pression: PRESSION })
        await frame(page, 3)
        const apres = await nbTraits(page)
        if (apres !== avant + 1) {
          j.cas(`${B.titre} · prémisse : « ${g.nom} » pose UN trait`, `${avant + 1}`, apres, false)
          continue
        }
        traces.push({ ...g, r: await releve(page) })
      }
      // Le fondu de naissance court sur l'horloge RÉELLE (leçons n°41/46).
      await page.waitForTimeout(450)
      await frame(page, 3)

      for (const t of traces.filter((x) => x.court)) {
        const b = boite(t.r.geo)
        const p = await pick(page, ...t.centre)
        const min = largeurMin(B.taille)
        j.cas(`${B.titre} · ${t.nom} : géométrie d’au moins ½ × taille × pression`, `largeur ≥ ${min.toFixed(1)} px`,
          `${fmtBoite(b)} (${t.r.points.length / 3} pt rangé${t.r.points.length > 3 ? 's' : ''})`, b.largeur >= min)
        j.cas(`${B.titre} · ${t.nom} : le pixel au centre est de l’ENCRE`, 'luminance ≤ papier − 120', rgb(p), encre(p))
      }
      if (B === BROSSES[0]) {
        const pp = await pick(page, ...PAPIER_XY)
        j.cas('contre-preuve : un point de PAPIER, loin de toute touche, serait de l’encre', 'encre', rgb(pp), encre(pp), { contrePreuve: true })
      }
      for (const t of traces) corpus.push({ brosse: B.titre, geste: t.nom, court: t.court, ...t.r })
    }

    /* ── NODE : les mêmes points, deux tessellateurs, au bit ── */
    let fideles = 0
    const infideles = []
    for (const c of corpus) {
      const n = geoNode(T.arbre, c.points, c.opts)
      if (memesBits(n.pos, c.geo)) fideles++
      else infideles.push(`${c.brosse}/${c.geste}`)
    }
    j.cas('prémisse : Node (arbre) reproduit tessGeo du navigateur AU BIT, trait par trait', `${corpus.length}/${corpus.length}`,
      `${fideles}/${corpus.length}${infideles.length ? ' — ' + infideles.join(', ') : ''}`, fideles === corpus.length && corpus.length > 0)

    /**
     * La neutralité se juge à l'ÉCHANTILLONNAGE D'AVANT (champ `echantillonnage`
     * retiré) : c'est celui des documents existants, que ce banc garde au bit.
     * Les traits NEUFS de la main portent la version 2 (A38a), qui change leur
     * départ PAR CONSTRUCTION — elle a son banc (`banc:harmonie`, `banc:ruban-vif`).
     */
    const v2 = corpus.filter((x) => x.opts.echantillonnage === 2).length
    j.note(`traits de la main à l’échantillonnage v2 : ${v2}/${corpus.length} — la neutralité ci-dessous rejoue leurs points à l’échantillonnage d’avant`)
    for (const c of corpus.filter((x) => !x.court)) {
      const { echantillonnage: _, ...avant } = c.opts
      const a = geoNode(T.base, c.points, avant)
      const b = geoNode(T.arbre, c.points, avant)
      const same = memesBits(a.pos, b.pos) && memesBits(a.idx, b.idx)
      j.cas(`neutralité · ${c.brosse} · ${c.geste} (${c.points.length / 3} pts) : base ≡ arbre au bit, échantillonnage d’avant`, 'positions + index identiques',
        same ? `identiques (${a.pos.length / 2} sommets)` : `DIFFÉRENTS (${a.pos.length / 2} / ${b.pos.length / 2} sommets)`, same)
    }
    // Le correctif SE VOIT au comparateur : sur une brosse effilée, le tap
    // change ; sur le Marqueur, rien ne change.
    for (const c of corpus.filter((x) => x.court && x.geste.startsWith('tap (1'))) {
      const a = geoNode(T.base, c.points, c.opts)
      const b = geoNode(T.arbre, c.points, c.opts)
      const same = memesBits(a.pos, b.pos) && memesBits(a.idx, b.idx)
      const fuseaux = BROSSES.find((x) => x.titre === c.brosse).fuseaux
      j.cas(`${c.brosse} · le tap ${fuseaux ? 'CHANGE' : 'ne change PAS'} entre base et arbre`, fuseaux ? 'différents' : 'identiques',
        same ? 'identiques' : `différents — base ${fmtBoite(boite(a.pos))}, arbre ${fmtBoite(boite(b.pos))}`, fuseaux ? !same : same)
    }
    // CONTRE-PREUVES D'INSTRUMENT.
    const d0 = corpus.find((x) => !x.court)
    const g0 = geoNode(T.arbre, d0.points, d0.opts)
    const nudge = g0.pos.slice()
    nudge[1] = Math.fround(nudge[1] + Math.abs(nudge[1]) * 2 ** -20 + 1e-6)
    j.cas('contre-preuve : le comparateur tiendrait pour égales deux géométries dont UN sommet diffère', 'égales',
      memesBits(g0.pos, nudge) ? 'égales' : 'différentes', memesBits(g0.pos, nudge), { contrePreuve: true })
    const t0 = corpus.find((x) => x.court && x.brosse === 'Pinceau souple' && x.geste.startsWith('tap (1'))
    if (t0) {
      const lb = boite(geoNode(T.base, t0.points, t0.opts).pos).largeur
      j.cas('contre-preuve : le tap du Pinceau souple par le tessellateur de BASE atteindrait la largeur minimale',
        `≥ ${largeurMin(30).toFixed(1)} px`, `${lb.toFixed(2)} px`, lb >= largeurMin(30), { contrePreuve: true })
    }
    mkdirSync(join(RACINE, 'bancs/sorties'), { recursive: true })
    writeFileSync(join(RACINE, 'bancs/sorties/tap-effile-corpus.json'), JSON.stringify({ base: BASE, corpus }, null, 1))
    j.note(`corpus : ${corpus.length} traits → bancs/sorties/tap-effile-corpus.json (base ${BASE})`)
    j.cas('aucune erreur de page', '0', erreurs.length ? erreurs.join(' / ').slice(0, 200) : '0', erreurs.length === 0)
  } finally {
    await fermer()
  }
})
