/**
 * BANC DE LA JONCTION — « une forme fermée n'a pas deux bouts » (constat de Reda
 * au gate IA : « la jonction doit être parfaite »).
 *
 * ═══ L'ORACLE, ET POURQUOI CE N'EST PAS UNE CAPTURE ═══
 *
 * La GÉOMÉTRIE ÉMISE, rasterisée ici même. C'est ce que `tessellateStroke` remet
 * au GPU — en amont de l'écran ET de l'export —, c'est déterministe au bit, et
 * c'est insensible à la charge de la machine. Même doctrine que
 * `banc-boucle-ronde`, et pour la même raison : la question posée est
 * géométrique, pas colorimétrique.
 *
 * La contrepartie est réelle et se paie ailleurs : un banc qui appelle le module
 * ne prouve pas le CÂBLAGE de l'application. C'est `banc-qs-modificateurs` qui
 * le tient, avec ses cas « câblage » lus sur le `brush` du trait RANGÉ.
 *
 * ═══ LA GRANDEUR MESURÉE ═══
 *
 * La COUVERTURE d'une fenêtre carrée : l'aire réellement peinte par les
 * triangles, échantillonnée 4 × 4 par pixel. On la relève à la jonction et aux
 * mêmes positions ailleurs sur la MÊME figure — un rapport entre deux endroits
 * d'une même géométrie, jamais un absolu.
 *
 * ⚠️ CE QUE CE BANC NE VOIT PAS (leçon n°122) : il ne juge pas le RESSENTI et il
 * ne voit pas la couleur. Une jonction géométriquement parfaite sur une brosse
 * TRANSLUCIDE peut encore s'assombrir par recouvrement — le banc rendrait le
 * même chiffre. C'est l'œil de Reda qui tranche ça.
 *
 *     node bancs/banc-jonction-fermee.mjs
 */
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { jouer } from './harnais.mjs'

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..')
const tmp = mkdtempSync(join(tmpdir(), 'banc-jonction-'))
writeFileSync(join(tmp, 'e.ts'),
  `export { tessellateStroke, brosseFermee } from '${RACINE}/src/tessellate'\n` +
  `export { rectPoints, ellipsePoints, etoilePoints, linePoints } from '${RACINE}/src/primitives'\n`)
const esbuild = await import('esbuild')
await esbuild.build({
  entryPoints: [join(tmp, 'e.ts')], bundle: true, format: 'esm', platform: 'node',
  outfile: join(tmp, 'e.mjs'), logLevel: 'warning',
  absWorkingDir: RACINE, nodePaths: [join(RACINE, 'node_modules')],
})
const M = await import(join(tmp, 'e.mjs'))

/**
 * AIRE PEINTE dans une fenêtre carrée de côté `2·demi`, centrée en `(cx, cy)`.
 * Balayage 4 × 4 par pixel, un pixel compté UNE fois quel que soit le nombre de
 * triangles qui le couvrent : c'est de la COUVERTURE, pas une somme d'aires —
 * l'auto-recouvrement d'un ruban ne doit pas se lire comme de l'encre en plus.
 */
function couverture(geo, cx, cy, demi, ss = 4) {
  const n = demi * 2 * ss
  const g = new Uint8Array(n * n)
  const p = geo.positions
  const idx = geo.indices
  for (let t = 0; t < geo.indexCount; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2]
    const ax = p[a * 2], ay = p[a * 2 + 1]
    const bx = p[b * 2], by = p[b * 2 + 1]
    const cx2 = p[c * 2], cy2 = p[c * 2 + 1]
    const d = (bx - ax) * (cy2 - ay) - (by - ay) * (cx2 - ax)
    if (d === 0) continue
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx2) - (cx - demi)) * ss))
    const i1 = Math.min(n - 1, Math.ceil((Math.max(ax, bx, cx2) - (cx - demi)) * ss))
    const j0 = Math.max(0, Math.floor((Math.min(ay, by, cy2) - (cy - demi)) * ss))
    const j1 = Math.min(n - 1, Math.ceil((Math.max(ay, by, cy2) - (cy - demi)) * ss))
    for (let j = j0; j <= j1; j++) {
      const y = cy - demi + (j + 0.5) / ss
      for (let i = i0; i <= i1; i++) {
        if (g[j * n + i]) continue
        const x = cx - demi + (i + 0.5) / ss
        const w0 = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / d
        const w1 = ((cx2 - bx) * (y - by) - (cy2 - by) * (x - bx)) / d
        const w2 = ((ax - cx2) * (y - cy2) - (ay - cy2) * (x - cx2)) / d
        if (w0 >= 0 && w1 >= 0 && w2 >= 0) g[j * n + i] = 1
      }
    }
  }
  let s = 0
  for (let k = 0; k < g.length; k++) s += g[k]
  return +(s / (ss * ss)).toFixed(2)
}

const med = (t) => [...t].sort((a, b) => a - b)[Math.floor(t.length / 2)]

/** Les quatre brosses d'usine qui portent le sujet. Leurs `streamline` et leurs
 * embouts sont lus dans `src/tools.ts` et GRAVÉS ici : si l'un change sans le
 * dire, ce banc mesure une brosse qui n'existe plus (leçon n°116). */
const BROSSES = [
  ['Stylo (rond, streamline 0,3)', 'round', 0.3],
  ['Pinceau (rond, streamline 0,4)', 'round', 0.4],
  ['Plume (rond, streamline 0,45)', 'round', 0.45],
  ['Calligraphie (plat, streamline 0,65)', 'flat', 0.65],
]
const BR = (tip, sl) => ({
  size: 12, thinning: 0.6, streamline: sl, simulatePressure: false,
  minRadius: 0.35, detail: 1, tip, taperStart: 0, taperEnd: 0,
})
const COINS = [[-150, -150], [150, -150], [150, 150], [-150, 150]]
const empreinte = (g) => {
  let h = 0
  for (let i = 0; i < g.vertexCount * 2; i++) h = (h * 31 + Math.round(g.positions[i] * 4096)) | 0
  return `${g.vertexCount}/${g.indexCount}/${h}`
}

await jouer('BANC — la jonction d’une forme FERMÉE (T2-bis)', async (j) => {
  const temoin = M.tessellateStroke(M.rectPoints(-150, -150, 150, 150, 0.5), BR('round', 0.3))
  const aire = couverture(temoin, 150, -150, 25)
  j.cas('prémisse d’instrument · la fenêtre voit un coin, ni du vide ni du plein',
    'entre 5 % et 60 % des 2 500 px² de la fenêtre', `${aire} px²`,
    aire > 125 && aire < 1500)

  for (const [nom, tip, sl] of BROSSES) {
    const nu = BR(tip, sl)
    const fermee = M.brosseFermee(nu)

    const carre = (o) => COINS.map(([x, y]) => couverture(
      M.tessellateStroke(M.rectPoints(-150, -150, 150, 150, 0.5), o), x, y, 25))
    const ecart = (c) => (Math.max(...c) - Math.min(...c)) / med(c)
    const cAvant = carre(nu)
    const cApres = carre(fermee)
    /**
     * ⚠️ L’ASSERTION BORNE LES DEUX SIGNES, et c’est légitime ICI SEULEMENT parce
     * que la cible est l’IDENTITÉ — « le coin de départ est un coin comme les
     * autres ». Quand la promesse est « il n’en manque pas », un écart ne se
     * borne pas des deux côtés (leçon n°117) ; quand elle est « c’est le même »,
     * un excès est aussi faux qu’un déficit.
     */
    j.cas(`${nom} · carré : les QUATRE coins portent la même encre`,
      'écart max−min ≤ 2 % de la médiane',
      { avant: cAvant, apres: cApres,
        ecartAvant: `${(ecart(cAvant) * 100).toFixed(1)} %`,
        ecartApres: `${(ecart(cApres) * 100).toFixed(1)} %` },
      ecart(cApres) <= 0.02)
    j.cas(`contre-preuve · ${nom} · le carré SANS fermeture, relu par le même test, DOIT échouer`,
      'l’oracle voit quatre coins égaux là où celui du départ ne l’est pas',
      { coins: cAvant, ecart: `${(ecart(cAvant) * 100).toFixed(1)} %` },
      ecart(cAvant) <= 0.02, { contrePreuve: true })

    const cercle = (o) => {
      const g = M.tessellateStroke(M.ellipsePoints(0, 0, 240, 240, 0, 1, 0.5), o)
      const jonc = couverture(g, 240, 0, 25)
      const arc = med([1, 2, 3].map((k) => couverture(g,
        Math.cos((k * Math.PI) / 2) * 240, Math.sin((k * Math.PI) / 2) * 240, 25)))
      return jonc / arc
    }
    const rAvant = cercle(nu)
    const rApres = cercle(fermee)
    j.cas(`${nom} · cercle r=240 : la jonction vaut un arc ordinaire`,
      'jonction / arc dans [0,97 ; 1,03]',
      { avant: rAvant.toFixed(3), apres: rApres.toFixed(3) },
      rApres >= 0.97 && rApres <= 1.03)
    /**
     * ⚠️ LA CONTRE-PREUVE NE SE JOUE QUE LÀ OÙ IL Y A QUELQUE CHOSE À SABOTER.
     * À `streamline` 0,3 le creux de jonction du cercle vaut −1,4 %, c'est-à-dire
     * SOUS la tolérance de 3 % : l'état d'avant passe le test, et le déclarer
     * « contre-preuve ratée » rendrait le banc complaisant pour une raison qui
     * n'est pas un défaut d'instrument. On dit alors ce qu'on n'a pas joué,
     * plutôt que de rendre un verdict qui ne veut rien dire.
     */
    if (rAvant < 0.97 || rAvant > 1.03) {
      j.cas(`contre-preuve · ${nom} · le cercle SANS fermeture, relu par le même test, DOIT échouer`,
        'l’oracle voit une jonction ordinaire là où le lissage l’a creusée',
        { jonctionSurArc: rAvant.toFixed(3) },
        rAvant >= 0.97 && rAvant <= 1.03, { contrePreuve: true })
    } else {
      j.nonJoue(`contre-preuve · ${nom} · cercle`,
        `le creux d’avant vaut ${((1 - rAvant) * 100).toFixed(1)} %, SOUS la tolérance de 3 % : rien à saboter à ce streamline-là — pour monter ce cas, resserrer la tolérance au point où elle mordrait aussi sur le bruit de rasterisation`)
    }

    /**
     * ⚠️ C’EST LA GARDE DE `contourFerme` QU’ON EXERCE ICI, et c’est le cas qui
     * protège la DÉCOUPE : un morceau de contour fermé hérite du `brush` de son
     * parent, donc de `ferme: true`, tout en étant OUVERT. S’il se refermait sur
     * lui-même, on aurait échangé un défaut de jonction contre un trait que
     * personne n’a dessiné (famille de la leçon n°56).
     */
    /* ─── LE RÉSIDU CONNU : les polygones à sommets SERRÉS ─── */
    /**
     * ⚠️ L'ÉTOILE ET L'HEXAGONE NE SONT PAS AU NIVEAU DU CARRÉ, et ce cas existe
     * pour le DIRE plutôt que pour le cacher. Leurs sommets sont bien plus vifs
     * (36° à la pointe d'une étoile, 120° sur un hexagone) et leurs côtés bien
     * plus courts : l'arrondi de `CORNER_CLAMP` et le retard du filtre s'y
     * composent autrement qu'aux angles droits d'un carré de 300 px.
     *
     * Mesuré, jonction / médiane des pairs, AVANT → APRÈS :
     *   étoile 5 branches : 1,063 → 0,933 · 1,139 → 0,927 · 1,390 → 0,903
     *   hexagone régulier : 1,132 → 1,084 · 1,139 → 1,089 · 1,091 → 1,121
     * (stylo · plume · calligraphie). Le sens du défaut s'inverse sur l'étoile —
     * l'excès devient un léger déficit —, et la calligraphie recule sur
     * l'hexagone. C'est donc un GAIN sur trois lectures et une PERTE sur une,
     * pas une victoire : il est enregistré en rouge connu, avec ses chiffres.
     *
     * Fermer ce résidu demande de ré-échantillonner le contour sur la grille du
     * filtre — un chantier, pas un seuil.
     */
    const etoileJ = (o) => {
      const g = M.tessellateStroke(M.etoilePoints(0, 0, 200, 85, 5, 0, 0.5), o)
      const p5 = [0, 1, 2, 3, 4].map((k) => couverture(g,
        Math.cos((k * 2 * Math.PI) / 5) * 200, Math.sin((k * 2 * Math.PI) / 5) * 200, 20))
      return p5[0] / med(p5.slice(1))
    }
    const eAvant = etoileJ(nu)
    const eApres = etoileJ(fermee)
    j.cas(`${nom} · étoile 5 branches : la pointe de jonction vaut ses pairs`,
      'jonction / médiane dans [0,98 ; 1,02]',
      { avant: eAvant.toFixed(3), apres: eApres.toFixed(3) },
      eApres >= 0.98 && eApres <= 1.02, { dette: 'T2bis-sommets-serres' })

    const ouvert = M.linePoints(-200, 0, 200, 60, 0.5, 40)
    const avecFuseau = { ...nu, taperStart: 6, taperEnd: 14 }
    const a = empreinte(M.tessellateStroke(ouvert, avecFuseau))
    const b = empreinte(M.tessellateStroke(ouvert, { ...avecFuseau, ferme: true }))
    j.cas(`${nom} · NEUTRE — une fermeture DÉCLARÉE sur un trait OUVERT est IGNORÉE`,
      'géométrie identique au bit, fuseaux compris', { sans: a, avec: b }, a === b)
  }

  const etoile = M.etoilePoints(0, 0, 200, 85, 5, 0, 0.5)
  const e1 = empreinte(M.tessellateStroke(etoile, BR('round', 0.4)))
  const e2 = empreinte(M.tessellateStroke(etoile, { ...BR('round', 0.4), ferme: false }))
  j.cas('NEUTRE · fermeture absente et fermeture FAUSSE rendent la MÊME géométrie, au bit',
    'empreintes identiques', { absent: e1, faux: e2 }, e1 === e2)
  const e3 = empreinte(M.tessellateStroke(etoile, M.brosseFermee(BR('round', 0.4))))
  j.cas('contre-preuve · l’empreinte, opposée à deux géométries DIFFÉRENTES, DOIT échouer',
    'l’empreinte déclare identiques l’étoile ouverte et l’étoile fermée',
    { ouverte: e1, fermee: e3 }, e1 === e3, { contrePreuve: true })
})
