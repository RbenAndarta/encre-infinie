/**
 * BANC DU MASQUE DE PROFONDEUR AU CLEAR — toute passe de rendu commence sous
 * `depthMask` vrai (défaut préexistant de D1, relevé par le banc de D3′a ;
 * leçon n°173, troisième site).
 *
 * LE DÉFAUT. Pixi ne pose le masque de profondeur qu'au DRAW ; le clear de
 * profondeur du bind n'écrit que sous un masque vrai. Un trait doux (D1) teste
 * sans écrire : dernier draw de la frame en chemin DIRECT, il laissait le masque
 * faux, le clear d'écran suivant ne vidait rien, et l'encre du champ échouait
 * contre sa propre profondeur périmée — la ligne de Stylo DISPARAISSAIT. Le
 * navigateur re-vide l'écran après chaque composition (masques forcés) : la
 * frame ordinaire n'en voyait rien, d'où un défaut resté invisible au ressenti
 * comme aux bancs qui lisent par `app.render()` dans une tâche neuve.
 *
 *  (S) SANS trait doux : la ligne seule, frames pilotées — le décor du banc.
 *  (P) DIRECT, FRAMES PILOTÉES (`ticker.update` en boucle, comme tout banc et
 *      toute capture pilotée) : une ligne de Stylo, puis un trait d'Aérographe
 *      qui la croise (le plus récent : dernier draw de la frame) — la ligne
 *      reste VISIBLE à chacune de 12 frames, à deux abscisses loin du trait
 *      doux ; et CHAQUE clear de profondeur d'une cible qui en porte (écran
 *      compris) se fait sous `DEPTH_WRITEMASK` vrai.
 *  (D) DIRECT, FRAMES RÉELLES (rAF, compositeur) : la frame ordinaire garde la
 *      ligne (déjà vrai avant) ; une SECONDE passe d'écran dans la frame, à la
 *      place de la repeinture de la capture de l'API (après le rendu de Pixi),
 *      la garde ; la frame qui suit un EXPORT lancé depuis une tâche (comme un
 *      clic) la garde — c'est elle que le navigateur compose.
 *  (C) COMPOSITE (un second calque, vide) : même scène, frames pilotées — la
 *      ligne et les masques. Déjà juste avant (le blit de chaque calque repose
 *      le masque) : non-régression du mode.
 *  (T) TÉMOIN (`ENCRE_URL_TEMOIN`, l'arbre d'avant) : (P) et (D) y DOIVENT
 *      tomber. Sans témoin : NON JOUÉ (code 3).
 *
 * CONTRE-PREUVES : la sonde « ligne présente » lue sur du papier nu doit
 * tomber ; un clear d'écran FORCÉ sous masque faux (sabotage, l'état exact du
 * défaut) doit faire tomber la ligne et les masques ; le témoin.
 *
 * Mesure : le canal le plus sombre d'une colonne de 13 px CSS autour de la
 * ligne, relu au tampon (`readPixels`) juste après la passe — l'encre du Stylo
 * y vaut ≈ 28, le papier ≈ 240 ; seuil 120. La sonde ne lit QUE l'écran
 * (framebuffer lié nul) et ne compte un pixel qu'opaque (alpha 255) : une cible
 * liée par un rappel postérieur, un tampon déjà composé ou une lecture hors
 * bornes rendent 255 (papier), donc un échec — jamais un faux vert (garde du
 * 01/10). Chaque lecture de la ligne est COUPLÉE, dans la même frame, à une
 * lecture du papier (y = 600, ≥ 200) : une frame entièrement noire ou vide ne
 * passe pas pour « la ligne visible ».
 *
 * Le TÉMOIN est OBLIGATOIRE (seule mise en échec réelle de l'oracle « 0 faux ») :
 * sans `ENCRE_URL_TEMOIN`, le banc refuse de rendre un verdict.
 *
 *     ENCRE_URL=http://localhost:55xx/ [ENCRE_URL_TEMOIN=…] npm run banc:masque-profondeur
 */

import { geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil } from './pilote.mjs'

const BASE = process.env.ENCRE_URL
if (!BASE) throw new Error('ENCRE_URL obligatoire (jamais 5173 ni 4180)')
const TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
if (TEMOIN === null) throw new Error('ENCRE_URL_TEMOIN obligatoire : servir l\'arbre de base à part (seule contre-preuve de l\'oracle « 0 faux »)')
/** Le papier, lu dans la même frame que la ligne, doit rester clair. */
const PAPIER_MIN = 200
const SEUIL = 120
const FRAMES = 12

/** Les outils de mesure, posés dans la page. */
function instruments() {
  const E = window.__encre
  const gl = E.gl
  const LIGNE_Y = 450
  // Après la passe de rendu de Pixi (LOW), comme le drainage de l'API.
  const UTILITE = -50
  /** Le plus sombre d'une colonne de 13 px CSS centrée sur `y`, au tampon de
   * l'ÉCRAN seulement ; un pixel non opaque compte pour du papier (255). */
  const sombre = (x, y = LIGNE_Y) => {
    if (gl.getParameter(gl.FRAMEBUFFER_BINDING) !== null) return 255
    const k = gl.drawingBufferWidth / innerWidth
    const n = Math.round(13 * k)
    const px = new Uint8Array(4 * n)
    gl.readPixels(Math.round(x * k), gl.drawingBufferHeight - 1 - Math.round((y + 6) * k), 1, n, gl.RGBA, gl.UNSIGNED_BYTE, px)
    let m = 255
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 3] !== 255) continue
      m = Math.min(m, px[i], px[i + 1], px[i + 2])
    }
    return m
  }
  /** La ligne (le pire des deux abscisses) et le papier, dans la même frame. */
  const ligne = () => Math.max(sombre(300), sombre(1100))
  const papier = () => Math.min(sombre(300, 600), sombre(1100, 600))
  /** La cible liée porte-t-elle une profondeur ? (l'écran : attribut du contexte) */
  const aProfondeur = () => {
    if (gl.getParameter(gl.FRAMEBUFFER_BINDING) === null) return gl.getContextAttributes().depth === true
    try {
      return gl.getFramebufferAttachmentParameter(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE) !== gl.NONE
    } catch {
      return false
    }
  }
  const clears = []
  const clearBrut = gl.clear.bind(gl)
  let saboter = false
  gl.clear = (bits) => {
    if ((bits & gl.DEPTH_BUFFER_BIT) !== 0 && aProfondeur()) {
      const ecran = gl.getParameter(gl.FRAMEBUFFER_BINDING) === null
      // Sabotage (contre-preuve) : l'état exact du défaut — le clear d'écran
      // sous masque faux — puis le masque rendu tel que le cache de Pixi le croit.
      if (saboter && ecran) gl.depthMask(false)
      clears.push({ ecran, masque: gl.getParameter(gl.DEPTH_WRITEMASK) === true })
      clearBrut(bits)
      if (saboter && ecran) gl.depthMask(true)
      return
    }
    clearBrut(bits)
  }
  const tick = () => E.app.ticker.update(performance.now())
  const rafs = (n) => new Promise((ok) => {
    let i = 0
    const t = () => (++i >= n ? ok() : requestAnimationFrame(t))
    requestAnimationFrame(t)
  })
  window.__mp = {
    sombre,
    saboter: (v) => { saboter = v },
    /** `n` frames pilotées : la ligne aux deux abscisses, et les clears de profondeur. */
    pilotees(n) {
      clears.length = 0
      const lignes = []
      const papiers = []
      for (let i = 0; i < n; i++) {
        tick()
        lignes.push(ligne())
        papiers.push(papier())
      }
      const c = clears.splice(0)
      return { pire: Math.max(...lignes), lignes, papierMin: Math.min(...papiers), clears: c.length, ecran: c.filter((x) => x.ecran).length, faux: c.filter((x) => !x.masque).length }
    },
    /** Frames RÉELLES : la frame ordinaire, puis une seconde passe d'écran dans la frame. */
    async reelles(n) {
      const ordinaire = []
      const doublee = []
      const papiers = []
      let doubler = false
      const lire = () => {
        ordinaire.push(ligne())
        papiers.push(papier())
        if (doubler) {
          E.app.render()
          doublee.push(ligne())
          papiers.push(papier())
        }
      }
      E.app.ticker.add(lire, undefined, UTILITE)
      await rafs(n)
      doubler = true
      await rafs(n)
      E.app.ticker.remove(lire)
      return { ordinaire: Math.max(...ordinaire.slice(0, n)), doublee: Math.max(...doublee), nDoublee: doublee.length, papierMin: Math.min(...papiers) }
    },
    /** L'EXPORT lancé depuis une tâche (comme un clic), puis la frame suivante. */
    async export() {
      const apres = []
      const papiers = []
      const lire = () => {
        apres.push(ligne())
        papiers.push(papier())
      }
      await rafs(2)
      await new Promise((ok) => setTimeout(() => {
        E.exporter({ cadre: 'vue', taille: 1 })
        ok()
      }, 0))
      E.app.ticker.add(lire, undefined, UTILITE)
      await rafs(3)
      E.app.ticker.remove(lire)
      return { suivante: apres[0], pire: Math.max(...apres), n: apres.length, papierMin: Math.min(...papiers) }
    },
  }
}

/**
 * `sas` : le trait doux reste sur son MESH (le sas de D1) — `?tuilesCalque=0`.
 * Depuis D3′a, une tuile de calque montrée EXIGE le composite : sans ce
 * paramètre, la scène (P) passerait en composite dès la première cuisson, et ne
 * testerait plus le chemin DIRECT avec un mesh doux en dernier draw — état qui
 * reste celui de toute frame sans tuile (les 250 ms qui suivent un trait, une
 * sélection, un geste, un nœud profond…). Un arbre d'avant D3′a l'ignore.
 */
async function scene(base, { doux = true, composite = false, sas = false } = {}) {
  const o = await ouvrir({ base, query: sas ? '?seed=0&labo=1&tuilesCalque=0' : '?seed=0&labo=1', w: 1440, h: 900, dpr: 2 })
  const { page, cdp } = o
  await choisirOutil(page, 'stylo')
  await page.evaluate(() => window.__encre.tools.setFacet('size', 4))
  await geste(cdp, segment(100, 450, 1340, 450, 60, 0.6), { type: 'pen' })
  if (doux) {
    await choisirOutil(page, 'aerographe')
    await page.evaluate(() => window.__encre.tools.setFacet('size', 120))
    await geste(cdp, segment(720, 200, 728, 700, 40, 0.6), { type: 'pen' })
  }
  if (composite) {
    await page.evaluate(() => { const E = window.__encre; const a = E.stack.activeId; E.stack.addLayer(); E.stack.setActive(a) })
  }
  await page.evaluate(instruments)
  // la scène posée et montée (fondus de naissance en ms réelles)
  await page.waitForTimeout(400)
  await page.evaluate(() => window.__mp.pilotees(4))
  const etat = await page.evaluate(() => ({
    composite: window.__encre.stack.isComposite,
    traits: window.__encre.strokes.filter((s) => !s.deleted).length,
  }))
  return { ...o, etat }
}

await jouer('MASQUE DE PROFONDEUR AU CLEAR — toute passe commence sous depthMask vrai', async (j) => {
  // (S) le décor : la ligne seule
  {
    const { page, fermer, erreurs, etat } = await scene(BASE, { doux: false })
    try {
      const p = await page.evaluate((n) => window.__mp.pilotees(n), FRAMES)
      j.cas('S · sans trait doux, direct : la ligne visible à chaque frame pilotée', `≤ ${SEUIL}, direct, 1 trait`, { pire: p.pire, papierMin: p.papierMin, ...etat }, p.pire <= SEUIL && p.papierMin >= PAPIER_MIN && !etat.composite && etat.traits === 1)
      j.cas('S · aucune exception', '[]', erreurs, erreurs.length === 0)
    } finally { await fermer() }
  }
  // (P) (D) direct, ligne + trait doux (sur son mesh : cf. `scene`, `sas`)
  {
    const { page, fermer, erreurs, etat } = await scene(BASE, { sas: true })
    try {
      j.cas('P · prémisse : chemin DIRECT, 2 traits (Stylo puis Aérographe)', 'composite faux, 2', etat, !etat.composite && etat.traits === 2)
      const p = await page.evaluate((n) => window.__mp.pilotees(n), FRAMES)
      j.cas(`P · direct, ${FRAMES} frames pilotées : la ligne plus ancienne reste VISIBLE (papier clair dans la même frame)`, `≤ ${SEUIL} à chaque frame, papier ≥ ${PAPIER_MIN}`, { pire: p.pire, lignes: p.lignes.join(' '), papierMin: p.papierMin }, p.pire <= SEUIL && p.papierMin >= PAPIER_MIN)
      j.cas('P · chaque clear de profondeur (écran compris) sous DEPTH_WRITEMASK vrai', '0 faux', { clears: p.clears, ecran: p.ecran, faux: p.faux }, p.faux === 0 && p.ecran >= FRAMES)
      // relu JUSTE APRÈS une passe : dans une tâche neuve, le tampon déjà composé
      // est vide (`preserveDrawingBuffer` faux) et lirait 0 partout
      const papier = await page.evaluate(() => {
        window.__encre.app.ticker.update(performance.now())
        return Math.max(window.__mp.sombre(300, 600), window.__mp.sombre(1100, 600))
      })
      j.cas('P · la sonde « ligne présente » lue sur du papier nu', `≤ ${SEUIL}`, { papier }, papier <= SEUIL, { contrePreuve: true })
      await page.evaluate(() => window.__mp.saboter(true))
      const s = await page.evaluate((n) => window.__mp.pilotees(n), FRAMES)
      await page.evaluate(() => window.__mp.saboter(false))
      j.cas('P · sabotage : clear d\'écran forcé sous masque faux — la ligne', `≤ ${SEUIL} à chaque frame`, { pire: s.pire, lignes: s.lignes.join(' ') }, s.pire <= SEUIL, { contrePreuve: true })
      // INSTRUMENT, pas mise en échec de l'oracle (garde du 01/10) : le relevé lit
      // bien `DEPTH_WRITEMASK` au clear. La vraie contre-preuve de « 0 faux » est
      // le témoin, désormais obligatoire.
      j.cas('P · instrument : un clear d\'écran sous masque faux est bien relevé « faux »', '0 faux', { faux: s.faux }, s.faux === 0, { contrePreuve: true })
      const d = await page.evaluate(() => window.__mp.reelles(6))
      j.cas('D · frames réelles, frame ordinaire : la ligne visible', `≤ ${SEUIL}, papier ≥ ${PAPIER_MIN}`, { pire: d.ordinaire, papierMin: d.papierMin }, d.ordinaire <= SEUIL && d.papierMin >= PAPIER_MIN)
      j.cas('D · frames réelles, seconde passe d\'écran dans la frame (repeinture de l\'API) : la ligne visible', `≤ ${SEUIL}, papier ≥ ${PAPIER_MIN}`, { pire: d.doublee, passes: d.nDoublee, papierMin: d.papierMin }, d.doublee <= SEUIL && d.nDoublee > 0 && d.papierMin >= PAPIER_MIN)
      const e = await page.evaluate(() => window.__mp.export())
      j.cas('D · la frame qui suit un export lancé d\'une tâche (comme un clic) : la ligne visible', `≤ ${SEUIL}, papier ≥ ${PAPIER_MIN}`, e, e.pire <= SEUIL && e.n > 0 && e.papierMin >= PAPIER_MIN)
      j.cas('P/D · aucune exception', '[]', erreurs, erreurs.length === 0)
    } finally { await fermer() }
  }
  // (C) composite
  {
    const { page, fermer, erreurs, etat } = await scene(BASE, { composite: true })
    try {
      j.cas('C · prémisse : COMPOSITE (second calque vide), 2 traits', 'composite vrai, 2', etat, etat.composite && etat.traits === 2)
      const p = await page.evaluate((n) => window.__mp.pilotees(n), FRAMES)
      j.cas(`C · composite, ${FRAMES} frames pilotées : la ligne visible`, `≤ ${SEUIL}, papier ≥ ${PAPIER_MIN}`, { pire: p.pire, papierMin: p.papierMin }, p.pire <= SEUIL && p.papierMin >= PAPIER_MIN)
      j.cas('C · chaque clear de profondeur (RT des calques compris) sous masque vrai', '0 faux', { clears: p.clears, ecran: p.ecran, faux: p.faux }, p.faux === 0 && p.clears > p.ecran)
      j.cas('C · aucune exception', '[]', erreurs, erreurs.length === 0)
    } finally { await fermer() }
  }
  // (T) le témoin : (P) et (D) DOIVENT y tomber
  {
    const { page, fermer, etat } = await scene(TEMOIN, { sas: true })
    try {
      const p = await page.evaluate((n) => window.__mp.pilotees(n), FRAMES)
      j.cas('T · témoin, direct, frames pilotées : la ligne', `≤ ${SEUIL}`, { pire: p.pire, lignes: p.lignes.join(' '), ...etat }, p.pire <= SEUIL, { contrePreuve: true })
      j.cas('T · témoin : les masques au clear', '0 faux', { faux: p.faux, ecran: p.ecran }, p.faux === 0, { contrePreuve: true })
      const d = await page.evaluate(() => window.__mp.reelles(6))
      j.cas('T · témoin, frames réelles, seconde passe dans la frame : la ligne', `≤ ${SEUIL}`, { pire: d.doublee, ordinaire: d.ordinaire }, d.doublee <= SEUIL, { contrePreuve: true })
      const e = await page.evaluate(() => window.__mp.export())
      j.cas('T · témoin, la frame qui suit un export : la ligne', `≤ ${SEUIL}`, e, e.pire <= SEUIL, { contrePreuve: true })
    } finally { await fermer() }
  }
})
