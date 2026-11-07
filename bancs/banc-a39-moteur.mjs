/**
 * BANC A39 DANS LE MOTEUR — « la lame et le lasso perdent-ils de l'encre quand
 * ils coupent un trait ? », mesuré AU PIXEL dans la vraie app, et non plus dans
 * une réplique.
 *
 * POURQUOI CE BANC. Tous les relevés A39 venaient de `docs/atelier/a39-releve.mjs`,
 * une RÉPLIQUE hors navigateur (esbuild de `tessellate.ts`/`transverse.ts`, sa
 * propre copie de `cutBakedByLine` et de `selectByLasso`, son propre raster au
 * ¼ px). Elle a produit un soupçon (« le chemin transverse du lasso perd PARTOUT,
 * pas seulement au départ ») que son auteur tenait lui-même pour un artefact
 * possible. Ici rien n'est répliqué : le trait est TRACÉ (CDP, pointeur de
 * confiance, horodaté — géométrie v2 des traits neufs, prouvée en prémisse), la
 * coupe est le VRAI geste (outil Lame ; lasso puis déplacement aux flèches),
 * et la mesure est la CAPTURE D'ÉCRAN (le composite réellement affiché).
 *
 * ═══════════════════ LA MESURE ═══════════════════
 *
 * Deux captures, avant et après. Par pixel, la NOIRCEUR `d = max_c |p_c − papier_c|`
 * avec le PAPIER DU DOCUMENT pour référence (`stack.background.color`, leçon
 * n°131 — jamais un échantillon d'écran), normalisée par la noirceur d'une encre
 * PLEINE du trait (couleur et opacité lues sur le DOCUMENT, n°48) : `c ∈ [0, 1]`
 * est la couverture. Un pixel est PERDU quand `c_avant − c_après > CHUTE`, GAGNÉ
 * quand `c_après − c_avant > CHUTE`.
 *  - `CHUTE = 0,5` — la TOLÉRANCE D'ANTICRÉNELAGE, nommée : un pixel de bord qui
 *    perd moins de la moitié de sa couverture est du liseré (un bord de ruban qui
 *    glisse d'un sous-pixel), pas de l'encre perdue. On rend AUSSI l'aire
 *    perdue `Σ max(0, c_avant − c_après)` (px², couverture comprise) sur les
 *    pixels hors bande, pour qu'une perte diffuse sous le seuil reste visible.
 *  - `BANDE = 2` px — autour du bord de coupe (la ligne de lame, le contour du
 *    lasso), rien n'est compté : la face de coupe y est par construction.
 *
 * LES MORCEAUX SONT SÉPARÉS AVANT D'ÊTRE LUS. Lasso : la sélection est DÉPLACÉE de
 * `D = (0, 320)` px aux flèches (`glisserSelection`) puis désélectionnée. Lame : la
 * coupe est d'abord lue EN PLACE (ce que l'œil voit à l'instant), puis le plus long
 * des deux morceaux est pris d'un tap et déplacé de D. Chaque pixel est alors lu
 * dans le SEUL morceau qui le possède — `c(p + D)` du côté emporté, `c(p)` du côté resté — et l'encre lue dans
 * l'autre morceau est comptée à part (« emportés du mauvais côté »). ⚠️ JAMAIS la
 * réunion `max(c(p), c(p + D))` : elle reconstitue le trait entier quand un morceau
 * porte l'encre de l'autre côté de la coupe (un disque qui déborde du plan, une
 * face de coupe carrée sous une lame oblique) — mesuré : lame à 45°, Pinceau 12,
 * s = 50 px : 0 px perdu EN PLACE, 23 perdus + 39 emportés une fois séparés. 320 est un
 * multiple du motif de grain (64 px monde à ×1, `GRAIN_TAILLE_USINE`) : le grain, ancré
 * au MONDE, retombe sur lui-même — et un TÉMOIN le prouve (le trait pris ENTIER,
 * déplacé de D, doit rendre 0 px perdu). On ne revient JAMAIS à la place d'origine :
 * A84 tranche 1 y restitue le parent (`restituerLignee`) et la coupe deviendrait
 * invisible par construction.
 *
 * FORME, PAS SEULEMENT QUANTITÉ (n°133). Chaque pixel perdu est rangé par sa
 * position sur le trait (abscisse et écart latéral au tracé d'ENTRÉE) :
 *   départ   — abscisse < `size` (la rampe de départ, cause A38 : les disques des
 *              points d'après la coupure y débordent en arrière du plan) ;
 *   coupe    — à moins de `size` du bord de coupe (hors bande) ;
 *   fin      — abscisse > longueur − `size` ;
 *   bord     — tout le reste : le LONG des bords du trait, loin du départ et de
 *              la coupe (la signature du soupçon « transverse partout »).
 *
 * UN REFUS SE MESURE AUSSI. La lame qui refuse (morceau plus court que son rayon,
 * trait translucide épargné) ne coupe rien : 0 perdu, et la ligne dit « NON coupé ».
 * Le lasso qui « prend entier » (garde d'arc près du départ) emporte TOUT le trait,
 * y compris l'encre hors du lasso : c'est mesuré comme tel (perdue côté resté,
 * emportée côté déplacé), parce que c'est ce que l'œil voit.
 *
 * ⚠️ CE BANC EST ROUGE SUR c95eeff, ET C'EST VOULU : il est le juge de la coupe
 * exacte (`docs/conception-coupe-exacte.md`, R4-slots). Relevé du 06/11 (stylet,
 * géométrie v2) : lame à 90° exacte de s = 8 au milieu ; lame à 45° → face CARRÉE
 * (plan refusé par `planFaisable`), 20-24 px perdus aux brosses de 12, 306-516 aux
 * brosses de 32-60, autant d'encre emportée, à TOUTE abscisse ; lasso en travers
 * exact loin du départ, mais transverse (45°, 0°) qui EMPORTE 211-911 px hors du
 * lasso à toute abscisse ; au départ (s = 8) 3-132 px perdus, ou le trait pris
 * entier. Un cas ne passera au vert qu'avec la coupe exacte, pas par un filet.
 *
 * DURÉE : ~5 s par cas sur une machine calme, 20-40 s sous charge ; la matrice
 * complète (9 brosses × 24 coupes) prend donc de 20 min à plus d'une heure — la
 * filtrer (`A39_BROSSES`, `A39_S`) pour un rejeu ciblé. Headless, au premier plan.
 *
 *     ENCRE_URL=http://localhost:4295 npm run banc:a39-moteur
 *     A39_BROSSES=stylo-6,fusain-60  A39_FAMILLES=lame,lasso  A39_DETAIL=1
 *     A39_GESTES=stylet,souris,pression  A39_S=8,50,mid  A39_FORMES=droite,courbe  A39_PNG=dossier
 */

import zlib from 'node:zlib'
import fs from 'node:fs'
import path from 'node:path'
import { frame, geste, jouer, ouvrir, segment, taperCarte } from './harnais.mjs'
import { choisirModeSelection, choisirOutil, obstacle, recharger, reglerMagnetisme, reglerTaille } from './pilote.mjs'

/* ─────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────── */

/** `?seed=1` : UN trait synthétique hors vue ET la persistance coupée. */
/**
 * LA COUPE EXACTE (tranche 1) : `A39_COUPE=exacte` allume le drapeau
 * `?coupe=exacte`. `A39_PRODUCTEUR=api` (tranche 1a, avant les gestes) remplace le
 * geste du lasso par la porte de banc `__encre.coupeExacte(id, contour)` — MÊME
 * contour, même déplacement aux flèches, même mesure. Le témoin « pris entier »
 * reste un vrai lasso. La lame n'est pas concernée (tranche 5).
 * Sans `A39_PRODUCTEUR` (tranche 1b), c'est le GESTE RÉEL : le lasso met le trait
 * en attente par région (prémisse), son APERÇU est lu au pixel avant le premier ⇧↓
 * (`mesurerApercu`), puis le déplacement coupe (`materializeSelection`).
 */
const COUPE_EXACTE = process.env.A39_COUPE === 'exacte'
const PRODUCTEUR_API = process.env.A39_PRODUCTEUR === 'api'
const SEMIS = COUPE_EXACTE ? '?seed=1&coupe=exacte' : '?seed=1'
const W = 1280
const H = 800
const CHUTE = 0.5
const BANDE = 2
/** Déplacement des morceaux, vertical, multiple du motif de grain (64 px) ET du pas
 * des flèches (⇧↓ = 10 px) : 320 = 5 × 64 = 32 × 10. */
const D = 320
/** Le trait : départ, longueur, vitesse de croisière, pression stylet. */
const X0 = 300
const Y0 = 230
const L = 360
const PRESSION = 0.7
/** Courbe (lame seulement) : rayon, tournant vers le haut — 0,72 rad au total, 124 px
 * de montée. Assez plate pour que la fenêtre d'un Fusain 60, DÉPLACÉE de D, reste au-
 * dessus de la barre de sélection du bas (mesuré : à 0,9 rad, la barre entrait dans la
 * lecture de `p + D` et y comptait 7 840 px « gagnés »). */
const RAYON_COURBE = 500
/** Seuil de « perte » d'un cas : au-delà, la coupe a perdu de l'encre. */
const PERTE_MAX_PX = 2

/**
 * LES BROSSES — d'usine, à fuseaux. Le Surligneur n'en a pas et il est
 * TRANSLUCIDE : la lame l'épargne par conception (couture claire du tranchage net,
 * `performCut`), le lasso le coupe SANS tranchage net (`netCut` réservé à l'opaque)
 * — ses bouts de coupe restent ronds. Il est là pour le dire, pas comme témoin.
 * `titre` = la carte de la bibliothèque (le pilote ne connaît pas toutes les
 * brosses ; on tape la carte nous-mêmes pour celles qu'il ignore).
 */
const BROSSES = [
  { nom: 'stylo-6', outil: 'stylo', taille: 6 },
  { nom: 'stylo-12', outil: 'stylo', taille: 12 },
  { nom: 'pinceau-12', outil: 'pinceau', taille: 12 },
  { nom: 'pinceau-32', outil: 'pinceau', taille: 32 },
  { nom: 'surligneur-22', outil: 'surligneur', taille: 22 },
  { nom: 'pinceauSec-16', titre: 'Pinceau sec', taille: 16 },
  { nom: 'pinceauSec-44', titre: 'Pinceau sec', taille: 44 },
  { nom: 'fusain-20', outil: 'fusain', taille: 20 },
  { nom: 'fusain-60', outil: 'fusain', taille: 60 },
]

/**
 * LES COUPES. `s` = abscisse du croisement le long du tracé d'ENTRÉE, depuis
 * son premier point ; `a` = angle entre le bord de coupe et la tangente locale
 * (90 = en travers). `mid` = le milieu.
 */
const LAMES = [
  { forme: 'droite', s: 2, a: 90 },
  { forme: 'droite', s: 8, a: 90 },
  { forme: 'droite', s: 20, a: 90 },
  { forme: 'droite', s: 50, a: 90 },
  { forme: 'droite', s: 'mid', a: 90 },
  { forme: 'droite', s: 8, a: 45 },
  { forme: 'droite', s: 50, a: 45 },
  { forme: 'droite', s: -8, a: 90 }, // abscisse NÉGATIVE = depuis la FIN (le fuseau de fin)
  { forme: 'droite', s: -20, a: 90 },
  { forme: 'courbe', s: 8, a: 90 },
  { forme: 'courbe', s: 50, a: 90 },
  { forme: 'courbe', s: 'mid', a: 90 },
]
/** Les GESTES (`A39_GESTES`, défaut `stylet`) : stylet à pression constante,
 * souris (pression simulée), stylet à pression variable. */
const GESTES = (process.env.A39_GESTES ?? 'stylet').split(',')
const LASSOS = [
  { s: 'entier', a: 90 }, // le TÉMOIN : le trait pris entier, déplacé de D
  { s: 8, a: 90 },
  { s: 50, a: 90 },
  { s: 'mid', a: 90 },
  { s: 8, a: 45 },
  { s: 50, a: 45 },
  { s: 'mid', a: 45 },
  { s: 8, a: 15 },
  { s: 50, a: 15 },
  { s: 'mid', a: 15 },
  { s: -20, a: 90 },
  { s: 'mid', a: 0 }, // bord LE LONG du trait : la moitié haute du tiers central
  // MORSURE DE LA LARGEUR, médiane DEHORS (garde 1b, bloquant) : le bord longe le trait
  // à un quart de taille de son axe — aucun point du tracé n'est dans le lasso.
  { s: 'mid', a: 0, lat: 0.25 },
]

const filtre = (env, nom) => {
  const v = process.env[env]
  return v === undefined || v === '' ? true : v.split(',').includes(nom)
}
const DETAIL = process.env.A39_DETAIL === '1'

/* ─────────────────────────────── outillage ─────────────────────────────── */

/** Décodeur PNG (8 bits, RGB/RGBA, non entrelacé) — copie de `banc-aplat-rendu`. */
function decoderPng(buf) {
  let o = 8
  let w = 0, h = 0, prof = 0, type = 0, entrelace = 0
  const idat = []
  while (o + 8 <= buf.length) {
    const len = buf.readUInt32BE(o)
    const nom = buf.toString('latin1', o + 4, o + 8)
    const d = buf.subarray(o + 8, o + 8 + len)
    if (nom === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); prof = d[8]; type = d[9]; entrelace = d[12] }
    else if (nom === 'IDAT') idat.push(d)
    else if (nom === 'IEND') break
    o += 12 + len
  }
  if (prof !== 8 || entrelace !== 0 || (type !== 6 && type !== 2)) throw new Error(`PNG non géré (${prof}, ${type}, ${entrelace})`)
  const bpp = type === 6 ? 4 : 3
  const brut = zlib.inflateSync(Buffer.concat(idat))
  const out = Buffer.alloc(w * h * bpp)
  let p = 0
  for (let y = 0; y < h; y++) {
    const f = brut[p++]
    const lig = y * w * bpp, prec = (y - 1) * w * bpp
    for (let i = 0; i < w * bpp; i++) {
      const x = brut[p + i]
      const a = i >= bpp ? out[lig + i - bpp] : 0
      const b = y > 0 ? out[prec + i] : 0
      const c = i >= bpp && y > 0 ? out[prec + i - bpp] : 0
      let v
      if (f === 0) v = x
      else if (f === 1) v = x + a
      else if (f === 2) v = x + b
      else if (f === 3) v = x + ((a + b) >> 1)
      else { const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c); v = x + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c) }
      out[lig + i] = v & 255
    }
    p += w * bpp
  }
  return { w, h, bpp, px: out }
}
const capture = async (page) => { const buf = await page.screenshot({ type: 'png' }); const img = decoderPng(buf); img.png = buf; return img }
/** `A39_PNG=dossier` : les captures des cas fautifs y sont écrites (avant/après). */
const DOSSIER_PNG = process.env.A39_PNG
const rgb = (hex) => { const v = parseInt(String(hex).replace('#', ''), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255] }

/** Le geste d'ENTRÉE (px écran = px de dessin à ×1) : départ LENT (accélération
 * sur 60 ms — leçon n°59 : un banc de tracé sans départ lent valide un régime que
 * la main ne produit jamais), puis 1 000 px/s, échantillonné à 240 Hz (l'horloge
 * de `geste`). */
function tracer(forme, geste) {
  const v = 1000, acc = v / 0.06
  const arc = (t) => (t < 0.06 ? 0.5 * acc * t * t : 0.5 * v * 0.06 + v * (t - 0.06))
  const pts = []
  for (let i = 0; ; i++) {
    const s = Math.min(L, arc(i / 240))
    let x, y
    if (forme === 'courbe') { const th = s / RAYON_COURBE; x = X0 + RAYON_COURBE * Math.sin(th); y = Y0 + 60 - RAYON_COURBE * (1 - Math.cos(th)) }
    else { x = X0 + s; y = Y0 }
    // `pression` : une main qui appuie et relâche le long du trait (0,35 → 0,85),
    // c'est-à-dire un rayon qui VARIE loin du départ — le régime où une coupe
    // pourrait perdre ailleurs qu'au bulbe (n°133 : la forme, pas la quantité).
    pts.push([x, y, geste === 'pression' ? 0.35 + 0.5 * Math.abs(Math.sin(s / 45)) : PRESSION])
    if (s >= L) break
  }
  return pts
}
/** Abscisse cumulée du tracé d'entrée, et le point + la tangente à l'abscisse s. */
function abscisses(pts) {
  const cum = [0]
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  const enS = (s) => {
    let i = 1
    while (i < pts.length - 1 && cum[i] < s) i++
    const f = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1)
    return {
      x: pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f,
      y: pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f,
      a: Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]),
    }
  }
  /** Projection d'un pixel sur le tracé : abscisse et écart latéral. */
  const projeter = (px, py) => {
    let best = Infinity, sb = 0
    for (let i = 1; i < pts.length; i++) {
      const ax = pts[i - 1][0], ay = pts[i - 1][1], bx = pts[i][0], by = pts[i][1]
      const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1
      const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2))
      const d = Math.hypot(px - ax - t * dx, py - ay - t * dy)
      if (d < best) { best = d; sb = cum[i - 1] + t * Math.sqrt(l2) }
    }
    return { s: sb, lat: best }
  }
  return { total: cum[cum.length - 1], enS, projeter }
}
/** Distance d'un point à un segment, et à une polyligne (fermée ou non). */
function distSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2))
  return Math.hypot(px - ax - t * dx, py - ay - t * dy)
}
function distPoly(px, py, poly, ferme) {
  let d = Infinity
  const n = poly.length
  for (let i = ferme ? 0 : 1, j = ferme ? n - 1 : 0; i < n; j = i++) d = Math.min(d, distSeg(px, py, poly[j][0], poly[j][1], poly[i][0], poly[i][1]))
  return d
}

/** Pair-impair (le prédicat du BANC, pas celui de la production — un instrument
 * qui emprunterait le prédicat qu'il vérifie ne pourrait pas le contredire). */
function dansPoly(x, y, poly) {
  let n = 0
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]
    const [xj, yj] = poly[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) n++
  }
  return n % 2 === 1
}

/**
 * DÉPLACE la sélection courante de D vers le bas — aux FLÈCHES (⇧↓ = 10 px écran,
 * `NUDGE_PX_MAJ`), le geste clavier réel.
 *
 * ⚠️ PAS AU GLISSÉ de l'outil Transformer, et c'est mesuré deux fois : un glissé
 * qui part près des poignées ÉTIRE au lieu de déplacer — la moitié haute du cas
 * 0° (6 px de haut) est arrivée étirée à 26 px, et le bout de 20 px d'un Stylo 6
 * (boîte de 20 × 6, toute en poignées) a « perdu » 111 px qui n'étaient qu'un
 * étirement. Les flèches sont une translation EXACTE par construction, sans
 * poignée à éviter. Le premier ⇧↓ matérialise la découpe en attente (comme le
 * premier vrai déplacement), Échap referme la salve.
 */
async function glisserSelection(page) {
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
  // PRÉMISSE SUR LE DOCUMENT (n°48) : relevée APRÈS le premier ⇧↓ (il matérialise,
  // les morceaux naissent avec des ids neufs), les origines des traits sélectionnés
  // doivent avoir avancé de EXACTEMENT les 31 pas suivants, en y seulement.
  await page.keyboard.press('Shift+ArrowDown')
  const avant = await page.evaluate(() => {
    const E = window.__encre
    return E.selectionIds().map((id) => [id, E.strokes[id].originX, E.strokes[id].originY])
  })
  for (let i = 1; i < D / 10; i++) await page.keyboard.press('Shift+ArrowDown')
  await frame(page, 3)
  return page.evaluate(([av, pas]) => {
    const E = window.__encre
    const dy = pas / E.camera.zoom
    const mauvais = av.filter(([id, x, y]) => Math.abs(E.strokes[id].originX - x) > 1e-6 || Math.abs(E.strokes[id].originY - y - dy) > 1e-6)
    return { n: av.length, ok: av.length > 0 && mauvais.length === 0, mauvais: mauvais.length }
  }, [avant, D - 10])
}

/**
 * LA DESTINATION DU DÉPLACEMENT EST-ELLE DU CANVAS NU ? Un élément d'interface sous
 * `p + D` y serait lu comme de l'encre (garde de prémisse, n°126) — mesuré : la barre
 * de l'outil Sélection, en bas, comptait 7 840 px « gagnés » sous un Fusain 60 courbe.
 * Lue AU MOMENT DE LA CAPTURE (la barre n'existe que sous l'outil Sélection), sur une
 * grille de 10 px de toute la fenêtre décalée — pas les 12 points d'`obstacle`.
 */
async function destinationLibre(page, fen) {
  return page.evaluate(([f, d]) => {
    for (let y = f[1] + d; y <= f[3] + d; y += 10) for (let x = f[0]; x <= f[2]; x += 10) {
      const el = document.elementFromPoint(x, y)
      if (el === null) return `(${x}, ${y}) hors fenêtre`
      if (el.tagName !== 'CANVAS') return `(${x}, ${y}) : ${el.tagName}${el.id ? '#' + el.id : ''}`
    }
    return null
  }, [fen, D])
}

/** Choisit la brosse ET sa taille. Le Pinceau sec n'est pas au pilote : on tape sa carte. */
async function choisirBrosse(page, b) {
  if (b.outil !== undefined) await choisirOutil(page, b.outil)
  else {
    await choisirOutil(page, 'stylo')
    for (let i = 0; i < 3 && !(await page.evaluate(() => { const e = document.querySelector('#brosses'); return e !== null && e.getBoundingClientRect().width > 0 })); i++) {
      await page.click('#btn-brosse')
      await page.waitForTimeout(120)
    }
    await taperCarte(page, b.titre)
    await page.waitForTimeout(80)
    await page.click('#btn-brosse')
    await page.waitForTimeout(120)
  }
  const t = await reglerTaille(page, b.taille)
  return t
}

/** Les traits VIVANTS hors semis : id, ordre, et ce que la mesure lit du document. */
const vivants = (page) => page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted && s.id !== 0).map((s) => ({
  id: s.id, n: s.points.length / 3, color: s.color, alpha: s.alpha, size: s.brush.size, v2: s.brush.echantillonnage === 2,
  netCut: s.brush.netCut === true, taperStart: s.brush.taperStart, taperEnd: s.brush.taperEnd, grain: s.brush.grain ?? 0,
})))

/** Attente en ms RÉELLES (fondu de naissance, éclair de la lame — n°41/46), puis frames. */
async function reposer(page, ms = 900) {
  await page.waitForTimeout(ms)
  await frame(page, 4)
}

/** Échap jusqu'à ce que plus rien ne soit sélectionné (la teinte fausserait la capture). */
async function deselectionner(page) {
  for (let i = 0; i < 3; i++) {
    const n = await page.evaluate(() => (window.__encre.selectionIds?.() ?? []).length)
    if (n === 0) break
    await page.keyboard.press('Escape')
    await frame(page, 2)
  }
}

/**
 * LA MESURE. `avant`, `apres` : captures ; `fen` = [x0, y0, x1, y1] ; `bord(px, py)`
 * = distance au bord de coupe (px).
 *
 * `mobile(px, py)` (morceaux SÉPARÉS) : vrai du côté de la coupe dont le morceau a
 * été déplacé de D. Chaque pixel n'est alors lu QUE dans le morceau qui le possède —
 * `c(p + D)` côté mobile, `c(p)` côté fixe — et l'encre lue dans l'AUTRE morceau
 * est comptée à part (`travers` : de l'encre emportée du mauvais côté de la coupe).
 * ⚠️ Pas de `max` des deux lectures : il reconstituerait la RÉUNION des morceaux,
 * aveugle à une encre portée par le mauvais morceau — exactement le cas d'un
 * disque qui déborde du plan de coupe (il manque d'un côté, il dépasse de l'autre).
 * Absent : les morceaux sont lus en place, `c(p)`.
 */
function mesurer({ avant, apres, fen, papier, dRef, bord, mobile, geo, size }) {
  const noir = (img, x, y) => {
    if (x < 0 || y < 0 || x >= img.w || y >= img.h) return 0
    const i = (y * img.w + x) * img.bpp
    return Math.max(Math.abs(img.px[i] - papier[0]), Math.abs(img.px[i + 1] - papier[1]), Math.abs(img.px[i + 2] - papier[2])) / dRef
  }
  const r = { perdus: 0, gagnes: 0, travers: 0, airePerdue: 0, aireAvant: 0, aireApres: 0, classes: { depart: 0, coupe: 0, fin: 0, bord: 0 }, exemples: [], latMax: 0, sMin: Infinity, sMax: -Infinity }
  for (let y = fen[1]; y <= fen[3]; y++) for (let x = fen[0]; x <= fen[2]; x++) {
    const ca = Math.min(1, noir(avant, x, y))
    const ici = Math.min(1, noir(apres, x, y))
    const mob = mobile === undefined ? false : mobile(x + 0.5, y + 0.5)
    const la = mobile === undefined ? 0 : Math.min(1, noir(apres, x, y + D))
    const cp = mob ? la : ici
    r.aireAvant += ca
    r.aireApres += cp
    if (bord(x + 0.5, y + 0.5) <= BANDE) continue
    if (mobile !== undefined && (mob ? ici : la) > CHUTE) r.travers++
    const chute = ca - cp
    if (chute > 0) r.airePerdue += chute
    if (chute > CHUTE) {
      r.perdus++
      const pr = geo.projeter(x + 0.5, y + 0.5)
      const dB = bord(x + 0.5, y + 0.5)
      const cl = pr.s < size ? 'depart' : dB <= size ? 'coupe' : pr.s > geo.total - size ? 'fin' : 'bord'
      r.classes[cl]++
      if (pr.lat > r.latMax) r.latMax = pr.lat
      if (pr.s < r.sMin) r.sMin = pr.s
      if (pr.s > r.sMax) r.sMax = pr.s
      if (r.exemples.length < 6) r.exemples.push(`(${x},${y}) s=${pr.s.toFixed(1)} lat=${pr.lat.toFixed(1)} bord=${dB.toFixed(1)} ${ca.toFixed(2)}→${cp.toFixed(2)}`)
    } else if (-chute > CHUTE) r.gagnes++
  }
  r.airePerdue = +r.airePerdue.toFixed(1)
  r.aireAvant = +r.aireAvant.toFixed(0)
  r.aireApres = +r.aireApres.toFixed(0)
  return r
}

/**
 * L'APERÇU d'une attente par région (tranche 1b), lu AVANT tout déplacement :
 * hors de la bande du bord, l'encre de l'avant (> CHUTE) doit être teintée dedans,
 * toute encre du dehors intacte, et le papier pur (≤ 0,02) intact partout.
 * Le test de région saboté (les deux meshes pleins, « dehors » par-dessus) rend
 * le dedans non teinté : `nonTeintes` > 0 ; un dedans absent (papier) aussi.
 * Seuil de « changé » : 8 niveaux.
 */
function mesurerApercu({ avant, vu, fen, papier, dRef, bord, dedans }) {
  const noir = (img, x, y) => {
    const i = (y * img.w + x) * img.bpp
    return Math.max(Math.abs(img.px[i] - papier[0]), Math.abs(img.px[i + 1] - papier[1]), Math.abs(img.px[i + 2] - papier[2])) / dRef
  }
  const change = (x, y) => {
    const i = (y * avant.w + x) * avant.bpp
    return Math.max(Math.abs(avant.px[i] - vu.px[i]), Math.abs(avant.px[i + 1] - vu.px[i + 1]), Math.abs(avant.px[i + 2] - vu.px[i + 2])) > 8
  }
  const r = { teintes: 0, nonTeintes: 0, dehorsChanges: 0, papierChange: 0, exemples: [] }
  for (let y = fen[1]; y <= fen[3]; y++) for (let x = fen[0]; x <= fen[2]; x++) {
    if (bord(x + 0.5, y + 0.5) <= BANDE) continue
    const na = noir(avant, x, y)
    const ch = change(x, y)
    const d = dedans(x + 0.5, y + 0.5)
    let faute = null
    // Teinté = changé ET pas retombé au papier : un dedans au PAPIER (mesh non
    // dessiné — mesuré une fois, conteneur trié) n'est pas une teinte. Le seuil
    // d'encre est la CHUTE (le fusain et le pinceau sec ne sont jamais pleins) ;
    // l'encre plus pâle du dedans (bords lissés) se teinte aussi : non jugée.
    if (na <= 0.02) { if (ch) { r.papierChange++; faute = 'papier changé' } }
    else if (!d) { if (ch) { r.dehorsChanges++; faute = 'dehors changé' } }
    else if (na > CHUTE) { if (ch && noir(vu, x, y) > 0.02) r.teintes++; else { r.nonTeintes++; faute = ch ? 'dedans au papier' : 'non teinté' } }
    if (faute !== null && r.exemples.length < 4) r.exemples.push(`(${x},${y}) ${faute}`)
  }
  return r
}

/** La fenêtre de mesure : bbox du tracé + marge (taille + 8), bornée à l'écran. */
function fenetre(pts, size) {
  const m = size + 8
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]) }
  return [Math.max(0, Math.floor(x0 - m)), Math.max(0, Math.floor(y0 - m)), Math.min(W - 1, Math.ceil(x1 + m)), Math.min(H - 1, Math.ceil(y1 + m))]
}

/** Pose le trait de la brosse ; rend son tracé d'entrée, son id et sa fiche. */
async function poserTrait(page, cdp, b, forme, gst) {
  await choisirBrosse(page, b)
  const pts = tracer(forme, gst)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`tracé masqué : ${gene}`)
  // `souris` : pointerType mouse — la pression est alors SIMULÉE depuis la vitesse
  // (`simulatePressure`), l'autre source de rayon variable.
  await geste(cdp, pts, { type: gst === 'souris' ? 'mouse' : 'pen' })
  await reposer(page, 500)
  const v = await vivants(page)
  return { pts, v }
}

/** Ramène le document à l'état d'avant la coupe par ⌘Z ; vrai si c'est fait. */
async function annulerJusqua(page, id, auMoins = 0) {
  for (let i = 0; i < auMoins + 6; i++) {
    const v = await vivants(page)
    if (i >= auMoins && v.length === 1 && v[0].id === id) return true
    await page.keyboard.press('Meta+z')
    await frame(page, 2)
  }
  const v = await vivants(page)
  return v.length === 1 && v[0].id === id
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC A39 DANS LE MOTEUR — la lame et le lasso perdent-ils de l’encre ?', async (j) => {
  if (process.env.ENCRE_URL === undefined) throw new Error('ENCRE_URL requis (un Vite de banc à part, jamais 5173/4180)')
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: SEMIS, w: W, h: H })
  const synthese = { lame: [], lasso: [] }
  let temoinVu = false
  let contrePreuveJouee = false
  try {
    await frame(page, 4)
    await reglerMagnetisme(page, false)
    const papier = rgb(await page.evaluate(() => window.__encre.stack.background.color))
    if (COUPE_EXACTE && process.env.A39_SABOTAGE === 'sans-test') {
      // CONTRE-PREUVE DE LA TRANCHE : le test de région éteint, chaque cas DOIT rougir.
      await page.evaluate(() => window.__encre.regionsSabotage(true))
    }
    if (COUPE_EXACTE) {
      const r = await page.evaluate(() => window.__encre.regions?.() ?? null)
      j.cas('prémisse · drapeau ?coupe=exacte allumé', 'regions().drapeau vrai', JSON.stringify(r), r !== null && r.drapeau === true)
    }

    for (const gst of GESTES) for (const b of BROSSES) {
      if (!filtre('A39_BROSSES', b.nom)) continue
      for (const famille of ['lame', 'lasso']) {
        if (!filtre('A39_FAMILLES', famille)) continue
        const liste = famille === 'lame' ? LAMES : LASSOS
        let etat = null // { forme, pts, fiche, avant, fen, geo }
        for (const c of liste) {
          // `A39_S=50,mid` : seulement ces abscisses (le témoin du lasso reste toujours joué).
          if (c.s !== 'entier' && !filtre('A39_S', String(c.s))) continue
          const forme = c.forme ?? 'droite'
          if (!filtre('A39_FORMES', forme)) continue
          const nom = `${famille} · ${b.nom} · ${gst} · ${forme} · s=${c.s} · ${c.a}°${c.lat ? ` · lat=${c.lat}` : ''}`
          // (Re)poser le trait si besoin : page neuve, ou ⌘Z qui n'a pas rendu l'avant au pixel.
          if (etat === null || etat.forme !== forme) {
            await recharger(page, { query: SEMIS })
            if (COUPE_EXACTE && process.env.A39_SABOTAGE === 'sans-test') await page.evaluate(() => window.__encre.regionsSabotage(true))
            await reglerMagnetisme(page, false)
            const { pts, v } = await poserTrait(page, cdp, b, forme, gst)
            if (v.length !== 1) { j.cas(`prémisse · ${nom} · un seul trait posé`, '1 trait vivant hors semis', `${v.length}`, false); etat = null; continue }
            const fiche = v[0]
            await deselectionner(page)
            await reposer(page, 300)
            const fen = fenetre(pts, fiche.size)
            const geo = abscisses(pts)
            const avant = await capture(page)
            etat = { forme, pts, fiche, avant, fen, geo }
            if (!fiche.v2) j.cas(`prémisse · ${b.nom} · trait NEUF en géométrie v2`, 'echantillonnage 2', 'v1', false)
          }
          const { pts, fiche, avant, fen, geo } = etat
          const encre = rgb(fiche.color)
          const dRef = Math.max(1, fiche.alpha * Math.max(...[0, 1, 2].map((k) => Math.abs(encre[k] - papier[k]))))
          const sC = c.s === 'mid' ? geo.total / 2 : c.s === 'entier' ? 0 : c.s < 0 ? geo.total + c.s : c.s
          const P = geo.enS(sC)
          const ang = P.a + (c.a * Math.PI) / 180
          const ux = Math.cos(ang), uy = Math.sin(ang)
          const tx = Math.cos(P.a), ty = Math.sin(P.a)
          let bord, mobile, info = {}
          if (famille === 'lame') {
            // La lame : un segment qui croise le trait en (P), à l'angle a, assez long pour le traverser.
            const h = (fiche.size + 30) / Math.max(0.2, Math.abs(Math.sin((c.a * Math.PI) / 180)))
            const A = [P.x - ux * h, P.y - uy * h], B = [P.x + ux * h, P.y + uy * h]
            await choisirOutil(page, 'cutter')
            const lame = segment(A[0], A[1], B[0], B[1], 40, 0.6)
            const gene = await obstacle(page, lame)
            if (gene !== null) throw new Error(`${nom} : lame masquée : ${gene}`)
            await geste(cdp, lame, { type: 'pen' })
            await frame(page, 4)
            info.lame = await page.evaluate(() => window.__encre.lame())
            bord = (px, py) => distSeg(px, py, A[0], A[1], B[0], B[1])
            // Le côté FIN de la lame : la normale de la lame orientée comme la tangente.
            let nLx = -uy, nLy = ux
            if (nLx * tx + nLy * ty < 0) { nLx = -nLx; nLy = -nLy }
            info.cote = (px, py) => (px - P.x) * nLx + (py - P.y) * nLy > 0
            info.A = A
            info.B = B
          } else {
            // Le lasso : un parallélogramme, bord de coupe en (P) à l'angle a, côté FIN du trait.
            let poly
            if (c.s === 'entier') {
              const [fx0, fy0, fx1, fy1] = fen
              poly = [[fx0 - 4, fy0 - 4], [fx1 + 4, fy0 - 4], [fx1 + 4, fy1 + 4], [fx0 - 4, fy1 + 4]]
            } else if (c.a === 0) {
              const s1 = geo.total / 3, s2 = (2 * geo.total) / 3
              const Q1 = geo.enS(s1), Q2 = geo.enS(s2)
              const nx = -ty, ny = tx, e = fiche.size + 20
              const o = (c.lat ?? 0) * fiche.size
              poly = [[Q1.x - nx * o, Q1.y - ny * o], [Q2.x - nx * o, Q2.y - ny * o], [Q2.x - nx * e, Q2.y - ny * e], [Q1.x - nx * e, Q1.y - ny * e]]
            } else {
              const sinA = Math.abs(Math.sin((c.a * Math.PI) / 180)), cosA = Math.cos((c.a * Math.PI) / 180)
              const h = (fiche.size / 2 + 16) / sinA
              const F = geo.total - sC + h * Math.abs(cosA) + 40
              const A = [P.x - ux * h, P.y - uy * h], B = [P.x + ux * h, P.y + uy * h]
              poly = [A, B, [B[0] + tx * F, B[1] + ty * F], [A[0] + tx * F, A[1] + ty * F]]
            }
            await choisirOutil(page, 'selection')
            await choisirModeSelection(page, 'lasso')
            if (PRODUCTEUR_API && c.s !== 'entier') {
              // La porte de banc de la tranche 1a : le contour du lasso, en px écran.
              const r = await page.evaluate(([id, pl]) => window.__encre.coupeExacte(id, pl, true), [fiche.id, poly.flat()])
              await frame(page, 3)
              if (!r.ok) j.cas(`prémisse · ${nom} · coupe exacte acceptée`, 'ok', r.refus, false)
              info.attente = [{ transverse: false, troncons: r.ids.length, region: true }]
              info.sel = await page.evaluate(() => (window.__encre.selectionIds?.() ?? []).length)
              info.deplace = await glisserSelection(page)
              bord = (px, py) => distPoly(px, py, poly, true)
              mobile = (px, py) => dansPoly(px, py, poly)
            } else {
            const contourPts = []
            const fermes = [...poly, poly[0]]
            for (let i = 0; i + 1 < fermes.length; i++) {
              const n = Math.max(4, Math.ceil(Math.hypot(fermes[i + 1][0] - fermes[i][0], fermes[i + 1][1] - fermes[i][1]) / 8))
              for (let k = i === 0 ? 0 : 1; k <= n; k++) contourPts.push([fermes[i][0] + ((fermes[i + 1][0] - fermes[i][0]) * k) / n, fermes[i][1] + ((fermes[i + 1][1] - fermes[i][1]) * k) / n, 0.5])
            }
            const gene = await obstacle(page, contourPts)
            if (gene !== null) throw new Error(`${nom} : lasso masqué : ${gene}`)
            // Un `await` PAR sommet (sinon Chrome coalesce et le polygone perd ses angles).
            await geste(cdp, contourPts, { type: 'pen' })
            await frame(page, 3)
            info.attente = await page.evaluate(() => window.__encre.decoupeEnAttente())
            info.sel = await page.evaluate(() => (window.__encre.selectionIds?.() ?? []).length)
            info.selIds = await page.evaluate(() => window.__encre.selectionIds?.() ?? [])
            if (COUPE_EXACTE && c.s !== 'entier') {
              // LE GESTE RÉEL (tranche 1b) : le lasso met le trait en attente PAR
              // RÉGION, et son aperçu est déjà exact — lu avant le premier ⇧↓.
              const enRegion = info.attente.length === 1 && info.attente[0].region === true
              if (!enRegion) j.cas(`prémisse · ${nom} · attente par région`, '1 attente, region vraie', JSON.stringify(info.attente.map((a) => ({ region: a.region, transverse: a.transverse, troncons: a.troncons }))), false)
              else {
                // Les surcouches (boîte, poignées, contour du lasso) masquées le temps
                // de la capture : elles ne sont pas l'encre, et la boîte passe sur elle.
                await page.evaluate(() => { window.__encre.surcouches().groupe.visible = false })
                await frame(page, 3)
                const vu = await capture(page)
                await page.evaluate(() => { window.__encre.surcouches().groupe.visible = true })
                await frame(page, 2)
                const ap = mesurerApercu({ avant, vu, fen, papier, dRef, bord: (px, py) => distPoly(px, py, poly, true), dedans: (px, py) => dansPoly(px, py, poly) })
                // Un dedans plus mince que la bande du bord (stylo 6, morsure d'un quart de
                // taille) n'a aucun pixel jugeable : on le DIT, sans conclure sur lui.
                if (ap.teintes + ap.nonTeintes === 0) j.cas(`${nom} · aperçu : dehors et papier intacts (dedans entier dans la bande de ${BANDE} px, non jugé)`, 'dehors changés 0, papier changé 0', `dehors changés ${ap.dehorsChanges} · papier changé ${ap.papierChange}`, ap.dehorsChanges === 0 && ap.papierChange === 0)
                else j.cas(`${nom} · aperçu exact (dedans teinté, dehors et papier intacts)`, 'non teintés 0, dehors changés 0, papier changé 0, teintés > 0',
                  `teintés ${ap.teintes} · non teintés ${ap.nonTeintes} · dehors changés ${ap.dehorsChanges} · papier changé ${ap.papierChange}${ap.exemples.length ? ' · ' + ap.exemples.join(' ; ') : ''}${process.env.A39_DETAIL === '1' ? ` · sélection ${JSON.stringify(info.selIds)} · attente ${JSON.stringify(info.attente.map((a) => a.id))}` : ''}`,
                  ap.nonTeintes === 0 && ap.dehorsChanges === 0 && ap.papierChange === 0 && ap.teintes > 0)
                if (DOSSIER_PNG !== undefined && (ap.nonTeintes || ap.dehorsChanges || ap.papierChange)) {
                  fs.mkdirSync(DOSSIER_PNG, { recursive: true })
                  fs.writeFileSync(path.join(DOSSIER_PNG, `apercu-${b.nom}-${gst}-${forme}-s${c.s}-a${c.a}.png`), vu.png)
                }
              }
            }
            info.deplace = await glisserSelection(page)
            bord = (px, py) => distPoly(px, py, poly, true)
            mobile = (px, py) => dansPoly(px, py, poly)
            }
          }
          await deselectionner(page)
          await reposer(page, 1000)
          if (mobile !== undefined) {
            const g = await destinationLibre(page, fen)
            if (g !== null) throw new Error(`${nom} : destination du déplacement masquée : ${g}`)
          }
          let apres = await capture(page)
          const v = await vivants(page)
          const coupe = v.length >= 2
          let enPlace = null
          if (famille === 'lame' && coupe) {
            // LES MORCEAUX DE LA LAME, SÉPARÉS. En place, leur réunion peut couvrir
            // l'avant alors qu'un morceau porte l'encre de l'AUTRE côté de la lame :
            // on la mesure (`enPlace`), puis on emporte le PLUS LONG des deux morceaux
            // de D (tap de sélection sur lui, au quart de sa longueur — loin de la
            // coupe) et chaque côté est relu dans le sien.
            enPlace = mesurer({ avant, apres, fen, papier, dRef, bord, geo, size: fiche.size })
            const finLongue = geo.total - sC >= sC
            const sTap = finLongue ? sC + (geo.total - sC) / 4 : (3 * sC) / 4
            const T = geo.enS(sTap)
            await choisirOutil(page, 'selection')
            await choisirModeSelection(page, 'lasso')
            await geste(cdp, [[T.x, T.y, 0.5], [T.x, T.y, 0.5]], { type: 'pen' })
            await frame(page, 3)
            info.sel = await page.evaluate(() => (window.__encre.selectionIds?.() ?? []).length)
            if (info.sel !== 1) j.cas(`prémisse · ${nom} · le tap prend UN morceau`, '1 trait sélectionné', `${info.sel}`, false)
            info.deplace = await glisserSelection(page)
            await deselectionner(page)
            await reposer(page, 900)
            const g = await destinationLibre(page, fen)
            if (g !== null) throw new Error(`${nom} : destination du déplacement masquée : ${g}`)
            apres = await capture(page)
            mobile = finLongue ? info.cote : (px, py) => !info.cote(px, py)
          }
          const r = mesurer({ avant, apres, fen, papier, dRef, bord, mobile, geo, size: fiche.size })
          if (COUPE_EXACTE && info.attente?.[0]?.region === true) {
            const rs = await page.evaluate(() => window.__encre.regions())
            if (rs.sansStencil > 0 || rs.dessines === 0) j.cas(`${nom} · morceaux dessinés par leur région`, 'dessinés > 0, sansStencil 0', JSON.stringify(rs), false)
          }
          // PRÉMISSE : le déplacement est une TRANSLATION de D des seuls traits pris —
          // sinon une perte mesurée pourrait être un geste raté.
          if (info.deplace !== undefined && !info.deplace.ok) {
            j.cas(`prémisse · ${nom} · déplacé = translation de ${D} px`, 'origines des traits sélectionnés avancées de D en y, au 1e-6', JSON.stringify(info.deplace), false)
          }
          const resume = `${coupe ? `coupé en ${v.length}` : 'NON coupé'}${info.attente ? ` · ${info.attente.map((a) => (a.region ? 'région' : a.transverse ? 'transverse' : 'longitudinal') + '/' + a.troncons).join(',') || 'pris entier'}` : ''} · perdus ${r.perdus} px (départ ${r.classes.depart}, coupe ${r.classes.coupe}, bord ${r.classes.bord}, fin ${r.classes.fin}) · aire perdue ${r.airePerdue} px² (avant ${r.aireAvant}, après ${r.aireApres}) · gagnés ${r.gagnes} · emportés du mauvais côté ${r.travers}${enPlace !== null ? ` · EN PLACE perdus ${enPlace.perdus}, gagnés ${enPlace.gagnes}` : ''}${r.perdus ? ` · s ∈ [${r.sMin.toFixed(0)}, ${r.sMax.toFixed(0)}] lat ≤ ${r.latMax.toFixed(1)}` : ''}`
          synthese[famille].push({ b: b.nom, gst, forme, s: c.s, a: c.a, lat: c.lat, coupe, transverse: info.attente?.some((a) => a.transverse) ?? null, enPlace: enPlace?.perdus ?? null, ...r })
          if (c.s === 'entier') {
            temoinVu = true
            j.cas(`TÉMOIN · ${nom} · pris entier déplacé de ${D} px : l’instrument ne fabrique pas de perte`, `0 px perdu, 0 gagné, 0 emporté (grain ancré monde retombé sur lui-même)`, resume, r.perdus === 0 && r.gagnes === 0 && r.travers === 0 && !coupe)
            // CONTRE-PREUVE : la même mesure, décalée d'UN pixel de trop, DOIT voir une perte.
            if (!contrePreuveJouee) {
              contrePreuveJouee = true
              const faux = mesurer({ avant, apres: { ...apres, px: decalerY(apres, 1) }, fen, papier, dRef, bord, mobile, geo, size: fiche.size })
              j.cas(`contre-preuve · ${nom} · déplacé lu à D + 1 px`, 'aucune perte (un instrument aveugle passerait)', `perdus ${faux.perdus} px`, faux.perdus === 0, { contrePreuve: true })
            }
          } else {
            j.cas(`${nom} · aucune encre perdue hors bande de ${BANDE} px`, `perdus ≤ ${PERTE_MAX_PX} px et emportés ≤ ${PERTE_MAX_PX} px (chute > ${CHUTE})`, resume, r.perdus <= PERTE_MAX_PX && r.travers <= PERTE_MAX_PX)
          }
          if (DOSSIER_PNG !== undefined && (r.perdus > PERTE_MAX_PX || r.travers > PERTE_MAX_PX)) {
            const f = `${famille}-${b.nom}-${gst}-${forme}-s${c.s}-a${c.a}`
            fs.mkdirSync(DOSSIER_PNG, { recursive: true })
            fs.writeFileSync(path.join(DOSSIER_PNG, `${f}-avant.png`), avant.png)
            fs.writeFileSync(path.join(DOSSIER_PNG, `${f}-apres.png`), apres.png)
          }
          if (DETAIL && r.exemples.length) j.note(`${nom} · exemples : ${r.exemples.join(' ; ')}`)
          // Retour à l'avant : ⌘Z, puis l'avant DOIT revenir au pixel — sinon on repose.
          // Un déplacement aux flèches empile UN pas par ⇧↓ (mesuré : chaque ⌘Z rend
          // 10 px) : au moins D/10 ⌘Z, puis jusqu'au trait seul. Une lame refusée n'a
          // rien empilé : un ⌘Z y défairait le trait lui-même.
          const ok = await annulerJusqua(page, fiche.id, info.deplace !== undefined ? D / 10 : 0)
          await deselectionner(page)
          await reposer(page, 600)
          if (ok) {
            const re = await capture(page)
            const ecart = mesurer({ avant, apres: re, fen, papier, dRef, bord: () => 99, geo, size: fiche.size })
            const ecart2 = mesurer({ avant: re, apres: avant, fen, papier, dRef, bord: () => 99, geo, size: fiche.size })
            if (ecart.perdus + ecart2.perdus > 0) {
              j.note(`${nom} · ⌘Z n’a pas rendu l’avant au pixel (perdus ${ecart.perdus}, gagnés ${ecart2.perdus}) — trait reposé`)
              etat = null
            }
          } else {
            j.note(`${nom} · ⌘Z n’a pas ramené le trait seul — trait reposé`)
            etat = null
          }
        }
      }
    }
    if (!temoinVu && filtre('A39_FAMILLES', 'lasso')) j.nonJoue('témoin du lasso', 'aucune brosse jouée au lasso')
    if (!contrePreuveJouee) j.nonJoue('contre-preuve du décalage', 'elle se joue au témoin du lasso : jouer la famille lasso')

    // LA SYNTHÈSE — par famille, chemin et abscisse : la FORME de la perte.
    for (const fam of ['lame', 'lasso']) {
      const L2 = synthese[fam].filter((x) => x.s !== 'entier')
      if (L2.length === 0) continue
      const cles = new Map()
      for (const x of L2) {
        const k = `${fam} ${x.gst} ${x.forme} ${x.a}°${x.lat ? ` lat=${x.lat}` : ''} s=${x.s}${x.transverse === null ? '' : x.transverse ? ' transverse' : ' longitudinal'}`
        const e = cles.get(k) ?? { n: 0, coupes: 0, fautives: 0, pire: 0, cl: { depart: 0, coupe: 0, bord: 0, fin: 0 } }
        e.n++; if (x.coupe) e.coupes++
        if (x.perdus > PERTE_MAX_PX || x.travers > PERTE_MAX_PX) e.fautives++
        e.pire = Math.max(e.pire, x.perdus)
        e.pireT = Math.max(e.pireT ?? 0, x.travers)
        for (const q in e.cl) e.cl[q] += x.classes[q]
        cles.set(k, e)
      }
      for (const [k, e] of cles) j.note(`SYNTHÈSE ${k} : ${e.fautives}/${e.n} fautives (${e.coupes} coupées), pire ${e.pire} px perdus / ${e.pireT} emportés · pertes par lieu : départ ${e.cl.depart}, coupe ${e.cl.coupe}, bord ${e.cl.bord}, fin ${e.cl.fin}`)
    }
    if (COUPE_EXACTE) {
      const r = await page.evaluate(() => window.__encre.regions())
      j.note(`sonde des régions : ${JSON.stringify(r)}`)
      j.cas('aucune cible sans stencil (un morceau à région jamais éteint ni fantôme)', 'sansStencil 0', `sansStencil ${r.sansStencil} · dessinés ${r.dessines}`, r.sansStencil === 0)
    }
    j.cas('aucune erreur de page', '0 pageerror', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
  } finally {
    await fermer()
  }
})

/** L'image décalée d'un pixel vers le bas (bord haut répété) — pour la contre-preuve. */
function decalerY(img, dy) {
  const out = Buffer.alloc(img.px.length)
  const ligne = img.w * img.bpp
  for (let y = 0; y < img.h; y++) {
    const sy = Math.max(0, Math.min(img.h - 1, y - dy))
    img.px.copy(out, y * ligne, sy * ligne, sy * ligne + ligne)
  }
  return out
}
