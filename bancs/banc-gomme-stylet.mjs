/**
 * BANC DU BOUT GOMME DU STYLET (P0 n°4 des écarts V1, IG1) — « retourner le
 * stylet efface, puis rend l'outil ».
 *
 * ═══ CE QU'IL ÉPINGLE ═══
 *
 * Le posé du canvas rejetait tout `button !== 0` : le bout gomme d'un Wacom
 * (Pointer Events : `pointerType 'pen'`, `button 5` au posé, `buttons & 32`
 * pendant le glissé) ne faisait RIEN. Voulu : tant que le bout gomme est posé,
 * le geste est celui de la GOMME COURANTE (son mode pixel/trait, sa taille, ses
 * réglages d'entrée à elle), et au relâché l'outil est celui d'avant — sans
 * qu'aucun bouton de la barre n'ait basculé.
 *
 * ═══ CE QUE LA GARDE A AJOUTÉ (1er jet bloqué, 30/09) ═══
 *
 * Blocs 11 à 16 : Espace/R + bout gomme NAVIGUENT (11) ; Texte et Guides en
 * édition l'avalent sans effet (12) ; le masque d'ajustement est EFFACÉ en
 * Peindre et laissé tel quel en Régler (13) ; une sélection vivante ou une
 * découpe en attente l'éteint (14) ; un relâché perdu de gomme AU TRAIT est
 * finalisé quand la pointe revient (15) ; et un défaut PRÉEXISTANT de la même
 * famille — la gomme pixel « tous les calques » interrompue ne mordait que le
 * calque actif (16, leçon n°172). Chacun a son témoin rouge (1er jet ou HEAD).
 *
 * ═══ ⚠️ LES ÉVÉNEMENTS DU BOUT GOMME SONT SYNTHÉTIQUES, ET C'EST ANNONCÉ ═══
 *
 * CDP (`Input.dispatchMouseEvent`) ne connaît que `mouse` et `pen` : il n'a
 * pas de bout gomme, et son champ `buttons` ne porte que les cinq bits souris.
 * Le banc le MESURE d'abord (bloc 0, la sonde) au lieu de le supposer, puis
 * fabrique le bout gomme EN PAGE : `new PointerEvent(…, { pointerType: 'pen',
 * button: 5, buttons: 32 })` envoyé sur le canvas. Ce que ça ne prouve PAS :
 * que Chrome sur macOS présente bien la Wacom ainsi — c'est le premier geste
 * du script de Reda (console, une ligne). Ce que ça prouve : que le code, une
 * fois ces valeurs reçues, route le geste vers la gomme et rend l'outil.
 * `setPointerCapture` échoue sur un pointeur fabriqué ; le posé l'avale déjà
 * (`catch`), et les événements sont envoyés au canvas lui-même, qui n'a donc
 * pas besoin de capture pour les recevoir.
 *
 * Tout le RESTE passe par les vrais chemins : le trait posé au stylet de
 * confiance (CDP), les outils choisis par la barre, la taille par le curseur,
 * ⌘Z et Échap au clavier.
 *
 * ═══ LES ORACLES ═══
 *
 *  - l'ENCRE par l'EXPORT (`exporter({cadre:'vue'})`), jamais l'écran : le
 *    curseur de gomme y serait compté comme de l'encre (banc-gomme-destructive) ;
 *  - l'ANNEAU du curseur par la CAPTURE — c'est justement ce que l'export ne
 *    montre pas, et c'est ce que la main voit ;
 *  - l'OUTIL par la classe du bouton ET par le modèle (`etat()` du pilote) ;
 *  - la TABLE D'ENTRÉE active par `__encre.stabilisation().reglages.stab` :
 *    la gomme porte une stabilisation que le pinceau n'a pas, donc la valeur
 *    lue dit laquelle des deux tables le moteur lit. C'est l'état qui pourrait
 *    rester COINCÉ, et c'est pourquoi chaque sortie le relit.
 *
 * ⚠️ `?seed=N` (N ≥ 1) : persistance coupée, le document de Reda n'est jamais
 * touché. Le réglage de stabilisation de la gomme est posé dans le localStorage
 * d'un profil Chrome JETABLE (celui de Playwright), jamais dans celui de Reda.
 */

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, etat, obstacle, recharger, reglerTaille, verrouEpaisseur } from './pilote.mjs'
import { appuyerGuides, appuyerTexte, cliquerReglageGomme, ouvrirStudio } from './barre-pilote.mjs'

/* ─────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────── */

const SEMIS = '?seed=1'
/** Le Pinceau (opaque) à 24 px : la gomme de 40 px le traverse de part en part. */
const TAILLE = 24
/** La gomme, PLUS LARGE que le pinceau — c'est ce qui rend « sa taille à elle »
 * mesurable : une encoche de ~40 px ne peut pas venir d'un profil de 24. */
const GOMME = 40
/** Largeur d'encoche exigée sur l'axe du trait : 80 % de la gomme. Le pinceau
 * n'en ferait qu'au plus ~26 (sa taille + l'anticrénelage). */
const ENCOCHE_MIN = 0.8 * GOMME
/** Stabilisation posée sur la GOMME seule (le pinceau reste à 0). */
const STAB_GOMME = 0.6
/** Tolérance de couleur du relevé, en niveaux par canal. */
const TOL = 40
/** L'identifiant du pointeur fabriqué : aucun pointeur de confiance ne le porte. */
const PID = 77
/** Le trait : horizontal, sur y = 420. */
const Y = 420
const X0 = 420
const X1 = 980
/** Le passage du bout gomme : vertical en x = 700, de part et d'autre du trait. */
const XG = 700
const YG0 = 340
const YG1 = 510
/** Le cœur de l'encoche (px écran, cadre « vue ») et un témoin loin d'elle. */
const FEN_ENCOCHE = [692, 412, 708, 428]
const FEN_TEMOIN = [460, 412, 540, 428]
/** La ligne où se mesure la largeur de l'encoche : l'axe du trait. */
const FEN_AXE = [600, Y, 800, Y]
/** Ce qui doit rester de l'encoche après la gomme (fraction de l'avant). */
const RESTE_MAX = 0.02
/** Ce que le témoin doit garder (fraction de l'avant). */
const TEMOIN_MIN = 0.95
/** L'anneau du curseur : gris 0x666666, tolérance large (anticrénelage). */
const GRIS_ANNEAU = '#666666'
const TOL_ANNEAU = 48
/** Au moins ceci de pixels d'anneau pour le dire présent (circonférence ~250). */
const ANNEAU_MIN = 40
/** Au plus ceci pour le dire absent. */
const ANNEAU_MAX_ABSENT = 4

/* ─────────────────────────────── outillage ─────────────────────────────── */

/** Des MILLISECONDES RÉELLES : le fondu d'apparition court sur l'horloge murale
 * (leçon n°47) — un relevé pris trop tôt compte moins d'encre que le document. */
const reposer = async (page, ms = 500) => {
  await page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
  await frame(page, 6)
}

/**
 * LE BOUT GOMME, FABRIQUÉ EN PAGE (voir l'en-tête). `type` ∈ pointerdown,
 * pointermove, pointerup, pointercancel. `button`/`buttons` suivent la table de
 * la spécification W3C (« Pen eraser button » : 5 / 32) et ce que Blink en fait :
 * `button` 5 au posé et au relâché, −1 en glissé ; `buttons` 32 tant que la
 * pointe est sur la vitre, 0 au relâché.
 *
 * `bout` = 'pointe' fabrique la POINTE du même stylet (button 0 / buttons 1) :
 * c'est le moyen de reposer le MÊME `pointerId` après un relâché perdu, ce que
 * CDP ne sait pas faire (il attribue ses propres identifiants).
 *
 * ⚠️ L'HORLOGE (correctif d'instrument, 14/10) : chaque événement fabriqué porte
 * un `timeStamp` RÉGULIER à 240 Hz (`horlogeFabriquee`), comme ceux de CDP
 * depuis A38 (`HZ_GESTE`, harnais). Sans elle, `new PointerEvent` est daté de sa
 * création : toute une boucle tombe dans la même fraction de milliseconde, et le
 * lissage à constante de TEMPS de l'échantillonnage v2 (`lisserPas`, A38a, que
 * la gomme suit) ne déplace PAS la ligne lissée — la bande restait collée au
 * posé, au-dessus du trait (`mordus 0`). C'était la cause des 16 KO de ce banc
 * depuis acc00a5 ; une vraie main (Wacom, CDP) espace ses échantillons.
 */
const gomme = (page, pts, types, bout = 'gomme') =>
  page.evaluate(
    ([pp, tt, pid, b]) => {
      const cv = window.__encre.app.canvas
      const pointe = b === 'pointe'
      for (let i = 0; i < pp.length; i++) {
        const t = tt[i]
        const leve = t === 'pointerup' || t === 'pointercancel'
        cv.dispatchEvent(
          horlogeFabriquee(new PointerEvent(t, {
            bubbles: true,
            cancelable: true,
            composed: true,
            pointerId: pid,
            pointerType: 'pen',
            isPrimary: true,
            clientX: pp[i][0],
            clientY: pp[i][1],
            pressure: leve ? 0 : 0.6,
            button: t === 'pointermove' || t === 'pointercancel' ? -1 : pointe ? 0 : 5,
            buttons: leve ? 0 : pointe ? 1 : 32,
          })),
        )
      }
    },
    [pts, types, PID, bout],
  )

/** Un geste COMPLET fabriqué : posé, glissé, relâché. */
const gesteFabrique = (page, pts, bout = 'gomme') =>
  gomme(page, [...pts, pts[pts.length - 1]], [
    ...pts.map((_, i) => (i === 0 ? 'pointerdown' : 'pointermove')),
    'pointerup',
  ], bout)

/** Le PASSAGE du bout gomme, posé et glissé, SANS relâché (le geste reste en cours). */
async function poserGomme(page, pts) {
  await gomme(page, pts, pts.map((_, i) => (i === 0 ? 'pointerdown' : 'pointermove')))
}
const leverGomme = (page, x, y) => gomme(page, [[x, y]], ['pointerup'])
const annulerGomme = (page, x, y) => gomme(page, [[x, y]], ['pointercancel'])

/** Le passage vertical standard. */
const passage = () => segment(XG, YG0, XG, YG1, 30, 0.6).map((p) => [p[0], p[1]])

/** L'encre du DOCUMENT dans une fenêtre, par l'EXPORT. */
const releve = (page, hex, fen) =>
  page.evaluate(
    async ([f, h, tol]) => {
      const E = window.__encre
      const b = await E.exporter({ cadre: 'vue', telecharger: false })
      if (!b.ok) return { erreur: `export refusé : ${b.refus}`, n: -1, ligne: [] }
      const v = parseInt(h.replace('#', ''), 16)
      const enc = [(v >> 16) & 255, (v >> 8) & 255, v & 255]
      const plein = (p) =>
        p !== null && Math.max(Math.abs(p[0] - enc[0]), Math.abs(p[1] - enc[1]), Math.abs(p[2] - enc[2])) <= tol
      let n = 0
      const ligne = []
      for (let y = f[1]; y <= f[3]; y++) {
        for (let x = f[0]; x <= f[2]; x++) {
          const k = plein(E.exportPixel(x, y)) ? 1 : 0
          n += k
          if (f[1] === f[3]) ligne.push(k)
        }
      }
      return { n, ligne }
    },
    [fen, hex, TOL],
  )

/** La plus longue plage SANS encre qui contient `x` sur une ligne relevée. */
function encoche(ligne, x0, x) {
  const i = x - x0
  if (ligne[i] !== 0) return 0
  let a = i
  let b = i
  while (a > 0 && ligne[a - 1] === 0) a--
  while (b < ligne.length - 1 && ligne[b + 1] === 0) b++
  return b - a + 1
}

/** Les pixels d'ANNEAU (gris du curseur) autour d'un point, par la CAPTURE. */
/**
 * LE RAYON DE L'ANNEAU (TS) : celui de la zone que la gomme TOUCHE — la moitié
 * de la taille en « Pixel » (un trait de diamètre `taille`), la taille en
 * « Trait entier » (disque de touche de rayon `taille`). Avant TS l'anneau
 * avait le rayon `taille` dans les deux modes, et montrait en Pixel le double de
 * la largeur effacée (`banc:barre-laterale` (X)). Les absences (« anneau
 * éteint ») se cherchent sur la MÊME couronne : une couronne fausse les rendrait
 * vraies d'office.
 */
const rayonAnneau = (page) =>
  page.evaluate(() => {
    const t = window.__encre.tools
    return t.eraserMode === 'pixel' ? t.eraserSize / 2 : t.eraserSize
  })
async function anneau(page, x, y, r) {
  const m = Math.ceil(r + 6)
  const fen = { x: x - m, y: y - m, width: 2 * m, height: 2 * m }
  const buf = await page.screenshot({ type: 'png', clip: fen })
  return page.evaluate(
    async ([b64, w, hx, tol, rr]) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + b64
      await img.decode()
      const cv = document.createElement('canvas')
      cv.width = img.width
      cv.height = img.height
      const ctx = cv.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(img, 0, 0)
      const d = ctx.getImageData(0, 0, cv.width, cv.height).data
      const v = parseInt(hx.replace('#', ''), 16)
      const g = [(v >> 16) & 255, (v >> 8) & 255, v & 255]
      const k = cv.width / w
      const c = w / 2
      let n = 0
      for (let py = 0; py < w; py++) {
        for (let px = 0; px < w; px++) {
          // Seulement la couronne où l'anneau doit être : ni le centre, ni les coins.
          const dist = Math.hypot(px - c, py - c)
          if (Math.abs(dist - rr) > 3) continue
          const i = (Math.min(cv.height - 1, Math.round(py * k)) * cv.width + Math.min(cv.width - 1, Math.round(px * k))) * 4
          let e = 0
          for (let q = 0; q < 3; q++) e = Math.max(e, Math.abs(d[i + q] - g[q]))
          if (e <= tol) n++
        }
      }
      return n
    },
    [buf.toString('base64'), fen.width, GRIS_ANNEAU, TOL_ANNEAU, r],
  )
}

/** La table de stabilisation que le moteur lit EN CE MOMENT. */
const stabActive = (page) => page.evaluate(() => window.__encre.stabilisation().reglages.stab)

/**
 * POSE LA STABILISATION DE L'OUTIL COURANT, par son contrôle du Studio.
 *
 * ⚠️ PRÉMISSE, PAS SUJET : le Studio est le vrai contrôle, mais ce banc n'en
 * teste pas le panneau — il a seulement besoin que la gomme et le pinceau aient
 * des tables DIFFÉRENTES pour pouvoir dire laquelle est lue. Un build ne sert
 * pas l'instance /src/stabilize.ts chargée par Vite : le vrai contrôle règle
 * celle du moteur dans les deux modes. Le retour reste relu sur `__encre`.
 */
const poserStab = async (page, v) => {
  // TL2 : le carré est la pipette — le Studio s'ouvre par sa porte.
  await ouvrirStudio(page)
  await page.click('#studio-sections [data-section="stabilisation"]')
  await page.evaluate((val) => {
    const row = [...document.querySelectorAll('#studio-reglages .reglage')]
      .find((e) => e.querySelector('label')?.textContent.trim() === 'Stabilisation')
    const input = row?.querySelector('input[type="range"]')
    if (!input || input.getBoundingClientRect().width === 0) throw new Error('prémisse : curseur Stabilisation absent du Studio')
    input.value = String(val)
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
  }, v)
  await page.click('#studio-fermer')
  return stabActive(page)
}

/** Le mode de la gomme, par son popover (second tap sur la gomme active). */
const TITRE_MODE = {
  pixel: 'Efface au passage, comme un pinceau (façon Procreate)',
  stroke: 'Retire le trait entier touché (gomme vectorielle)',
}
async function modeGomme(page, mode) {
  await page.click('#btn-gomme')
  await page.waitForTimeout(150)
  await page.click(`button[title="${TITRE_MODE[mode]}"]`)
  await page.waitForTimeout(120)
  await page.click('#btn-gomme')
  await page.waitForTimeout(150)
  await frame(page, 2)
  return page.evaluate(() => window.__encre.tools.eraserMode)
}

/**
 * LA SCÈNE : la gomme réglée (mode, taille, stabilisation) PUIS l'outil d'avant
 * choisi, et un trait de pinceau horizontal posé au stylet de confiance.
 */
async function planter(page, cdp, { query = SEMIS, mode = 'pixel', outil = 'pinceau' } = {}) {
  await recharger(page, { query })
  await choisirOutil(page, 'gomme')
  const m = await modeGomme(page, mode)
  const tg = await reglerTaille(page, GOMME)
  const sg = await poserStab(page, STAB_GOMME)
  await choisirOutil(page, 'pinceau')
  const tp = await reglerTaille(page, TAILLE)
  await verrouEpaisseur(page, false)
  const pts = segment(X0, Y, X1, Y, 24, 0.9)
  const g = await obstacle(page, pts)
  if (g !== null) throw new Error(`le trait ne va pas au canvas : ${g}`)
  await geste(cdp, pts, { type: 'pen' })
  await reposer(page)
  const id = await page.evaluate(() => window.__encre.strokes.length - 1)
  const hex = await page.evaluate(
    (i) => `#${(window.__encre.strokes[i].color >>> 0).toString(16).padStart(6, '0')}`,
    id,
  )
  if (outil !== 'pinceau') await choisirOutil(page, outil)
  const og = await obstacle(page, passage())
  if (og !== null) throw new Error(`le passage de la gomme ne va pas au canvas : ${og}`)
  return { mode: m, tailleGomme: tg, stabGomme: sg, taille: tp, id, hex }
}

/** Le document, par ensembles d'ids (leçon n°103) : vivants et bandes. */
const docu = (page, id) =>
  page.evaluate((i) => {
    const E = window.__encre
    const S = E.strokes
    return {
      cibleVivante: !S[i].deleted,
      vivants: S.filter((s) => !s.deleted).length,
      bandes: S.filter((s) => !s.deleted && s.erase).length,
      n: S.length,
      undo: E.history.canUndo(),
    }
  }, id)

/** ⌘Z / ⇧⌘Z au CLAVIER — le chemin de la main, verrou de geste compris. */
const annuler = (page) => page.keyboard.press('Meta+z')
const retablir = (page) => page.keyboard.press('Meta+Shift+z')

/**
 * L'EMPREINTE DU DOCUMENT ET DE SA PILE — ce qu'un geste « qui ne fait RIEN » ne
 * doit pas bouger : chaque trait (id, effacé, bande), le sommet de la pile
 * d'annulation, le rétablir, la sélection et les découpes en attente. Une
 * chaîne, comparée à l'égalité (leçon n°103 : par ensembles, jamais par
 * cardinaux).
 */
const empreinte = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    const st = E.state()
    return JSON.stringify({
      traits: E.strokes.map((s) => `${s.id}${s.deleted ? 'x' : ''}${s.erase ? 'e' : ''}`).join(','),
      sommet: E.history.top(),
      undo: E.history.canUndo(),
      redo: E.history.canRedo(),
      selection: st.selection,
      enAttente: st.decoupesEnAttente,
    })
  })

/** L'encre VUE dans une fenêtre, par la CAPTURE — le seul instrument qui voie
 * l'APERÇU d'un coup de gomme (il n'est pas au document, l'export ne le rend
 * pas : banc-gomme-destructive). Un compte, en px écran. */
async function ecranEncre(page, hex, fen) {
  const w = fen[2] - fen[0] + 1
  const h = fen[3] - fen[1] + 1
  const buf = await page.screenshot({ type: 'png', clip: { x: fen[0], y: fen[1], width: w, height: h } })
  return page.evaluate(
    async ([b64, larg, haut, hx, tol]) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + b64
      await img.decode()
      const cv = document.createElement('canvas')
      cv.width = img.width
      cv.height = img.height
      const ctx = cv.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(img, 0, 0)
      const d = ctx.getImageData(0, 0, cv.width, cv.height).data
      const v = parseInt(hx.replace('#', ''), 16)
      const enc = [(v >> 16) & 255, (v >> 8) & 255, v & 255]
      const k = cv.width / larg
      let n = 0
      for (let y = 0; y < haut; y++) {
        for (let x = 0; x < larg; x++) {
          const i = (Math.min(cv.height - 1, Math.round(y * k)) * cv.width + Math.min(cv.width - 1, Math.round(x * k))) * 4
          let m = 0
          for (let c = 0; c < 3; c++) m = Math.max(m, Math.abs(d[i + c] - enc[c]))
          if (m <= tol) n++
        }
      }
      return n
    },
    [buf.toString('base64'), w, h, hex, TOL],
  )
}

/** La pose de caméra (composée) et son angle. */
const pose = (page) =>
  page.evaluate(() => {
    const c = window.__encre.camera
    return { x: c.x, y: c.y, z: c.zoom, a: c.angle }
  })

/* ── calques (motif de banc-visee-calques : les VRAIS contrôles du panneau) ── */
const ouvertCalques = (page) =>
  page.evaluate(() => document.getElementById('calques').classList.contains('ouvert'))
async function panneauCalques(page, veut) {
  for (let i = 0; i < 3 && (await ouvertCalques(page)) !== veut; i++) {
    await page.click('#btn-calques')
    await page.waitForTimeout(140)
  }
  if ((await ouvertCalques(page)) !== veut) throw new Error(`le panneau Calques refuse de ${veut ? 's’ouvrir' : 'se fermer'}`)
  await frame(page, 2)
}
async function ajouterCalque(page) {
  await page.click('#calques .entete button:last-child')
  await page.waitForTimeout(160)
  await frame(page, 2)
}
async function activerCalque(page, rang) {
  await page.click(`#calques .rangée[data-stack="${rang}"]`)
  await page.waitForTimeout(140)
  await frame(page, 2)
}
const TITRE_TOUS =
  'La gomme mord tous les calques VISIBLES et NON VERROUILLÉS — un calque masqué ou verrouillé est épargné en silence'

/**
 * TROIS CALQUES, UN TRAIT DE PINCEAU PAR CALQUE (y = 380, 420, 460), puis la
 * GOMME PIXEL « tous les calques » de 40 px choisie par ses contrôles, calque
 * du BAS actif. Rend les ids des trois traits et la couleur.
 */
const Y3 = [380, 420, 460]
async function troisCalques(page, cdp) {
  await recharger(page, { query: SEMIS })
  await panneauCalques(page, true)
  await ajouterCalque(page)
  await ajouterCalque(page)
  await panneauCalques(page, false)
  await choisirOutil(page, 'pinceau')
  await reglerTaille(page, TAILLE)
  await verrouEpaisseur(page, false)
  const ids = []
  for (let k = 0; k < 3; k++) {
    if (k > 0) {
      await panneauCalques(page, true)
      await activerCalque(page, 2 - k)
      await panneauCalques(page, false)
    }
    const pts = segment(X0, Y3[k], X1, Y3[k], 24, 0.9)
    const g = await obstacle(page, pts)
    if (g !== null) throw new Error(`le trait ne va pas au canvas : ${g}`)
    await geste(cdp, pts, { type: 'pen' })
    await reposer(page, 300)
    ids.push(await page.evaluate(() => window.__encre.strokes.length - 1))
  }
  await choisirOutil(page, 'gomme')
  await page.click('#btn-gomme')
  await page.waitForTimeout(150)
  await page.click(`button[title="${TITRE_MODE.pixel}"]`)
  await page.waitForTimeout(120)
  // TG : la portée est au Studio, section Gomme (`cliquerReglageGomme` y va, et referme).
  await cliquerReglageGomme(page, TITRE_TOUS)
  await reglerTaille(page, GOMME)
  await frame(page, 2)
  const hex = await page.evaluate(
    (i) => `#${(window.__encre.strokes[i].color >>> 0).toString(16).padStart(6, '0')}`,
    ids[0],
  )
  const p = await page.evaluate((tt) => {
    const E = window.__encre
    return {
      calques: new Set(tt.map((i) => E.strokes[i].layerId)).size,
      mode: E.tools.eraserMode,
      reglage: E.porteeGomme().reglage,
      portee: (E.porteeGomme().portee ?? []).length,
      actifEstLeBas: E.strokes[tt[2]].layerId === E.stack.activeId,
    }
  }, ids)
  return { ids, hex, p }
}
const fenetreDe = (y) => [692, y - 8, 708, y + 8]

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC DU BOUT GOMME DU STYLET (P0 n°4) — il efface, puis rend l’outil', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: SEMIS, w: 1280, h: 800 })
  // L'horloge des événements fabriqués (voir `gomme`), posée dans la page à
  // chaque chargement : monotone, jamais avant l'heure réelle, 240 Hz.
  await page.addInitScript(() => {
    let dernier = 0
    window.horlogeFabriquee = (ev) => {
      dernier = Math.max(performance.now(), dernier + 1000 / 240)
      Object.defineProperty(ev, 'timeStamp', { value: dernier })
      return ev
    }
  })
  try {
    /* ══ 0. LA SONDE : CDP sait-il émettre le bout gomme ? ══ */
    {
      await page.evaluate(() => {
        const vus = []
        const f = (e) => {
          vus.push(`${e.type}:${e.pointerType}:b${e.button}:bs${e.buttons}`)
          e.stopImmediatePropagation()
        }
        window.__sondeGomme = { vus, f }
        for (const t of ['pointerdown', 'pointermove', 'pointerup']) window.addEventListener(t, f, true)
      })
      for (const [bouton, bits] of [['left', 32], ['none', 32]]) {
        const c = { button: bouton, buttons: bits, clickCount: 1, pointerType: 'pen', force: 0.5 }
        await cdp.send('Input.dispatchMouseEvent', { ...c, type: 'mousePressed', x: 700, y: 700 })
        await cdp.send('Input.dispatchMouseEvent', { ...c, type: 'mouseMoved', x: 710, y: 700 })
        await cdp.send('Input.dispatchMouseEvent', { ...c, type: 'mouseReleased', buttons: 0, x: 710, y: 700 })
      }
      const vus = await page.evaluate(() => {
        const s = window.__sondeGomme
        for (const t of ['pointerdown', 'pointermove', 'pointerup']) window.removeEventListener(t, s.f, true)
        return s.vus
      })
      const gommeVue = vus.some((v) => /:b5:|:bs32$|:bs3[2-9]$/.test(v))
      j.note(`sonde CDP (pen, buttons 32) → la page a reçu : ${vus.join(' · ') || 'rien'}`)
      j.note(
        gommeVue
          ? 'CDP RELAIE le bout gomme — la voie synthétique reste employée (mêmes valeurs), à réévaluer'
          : 'CDP NE SAIT PAS émettre le bout gomme (ni button 5 ni buttons & 32) : voie SYNTHÉTIQUE en page, annoncée',
      )
    }

    /* ══ 1. LA SCÈNE, SES PRÉMISSES ══ */
    const s = await planter(page, cdp)
    const avantEnc = await releve(page, s.hex, FEN_ENCOCHE)
    const avantTem = await releve(page, s.hex, FEN_TEMOIN)
    const e0 = await etat(page)
    const stab0 = await stabActive(page)
    const tablesDistinctes = s.stabGomme === STAB_GOMME && stab0 === 0
    j.cas(
      'prémisse · gomme en mode pixel, 40 px, stab 0,6 ; pinceau 24 px actif, stab 0 ; encre sous le passage',
      `pixel · ${GOMME} · ${STAB_GOMME} · pinceau ${TAILLE} · stab 0 · encoche > 0`,
      `${s.mode} · ${s.tailleGomme} · ${s.stabGomme} · ${e0.outil}/${e0.outilModele} ${s.taille} · stab ${stab0} · encoche ${avantEnc.n} · témoin ${avantTem.n}`,
      s.mode === 'pixel' && s.tailleGomme === GOMME && s.taille === TAILLE && e0.outilModele === 'paint' &&
        avantEnc.n > 100 && avantTem.n > 100,
    )
    if (!tablesDistinctes) {
      j.nonJoue('tables d’entrée', `la stabilisation de la gomme n’a pas pu être posée (lu ${s.stabGomme}, pinceau ${stab0}) — le contrôle du Studio ne règle pas la table attendue`)
    }

    /* ══ 2. PENDANT LE GESTE : la gomme agit, l'outil ne bascule pas ══ */
    const pts = passage()
    await poserGomme(page, pts)
    await frame(page, 3)
    const e1 = await etat(page)
    j.cas(
      'pendant · AUCUN changement d’outil visible (bouton et modèle)',
      'brosse / paint, gomme éteinte',
      `${e1.outil} / ${e1.outilModele} · gomme ${await page.evaluate(() => document.getElementById('btn-gomme').classList.contains('actif'))}`,
      e1.outil === 'brosse' && e1.outilModele === 'paint' &&
        !(await page.evaluate(() => document.getElementById('btn-gomme').classList.contains('actif'))),
    )
    const rayon = await rayonAnneau(page)
    const anPendant = await anneau(page, XG, YG1, rayon)
    j.cas(
      'pendant · l’anneau de la gomme SUIT la pointe (rayon = zone touchée : taille/2 en Pixel)',
      `≥ ${ANNEAU_MIN} px gris sur la couronne r = ${rayon}`,
      `${anPendant} px`,
      anPendant >= ANNEAU_MIN,
    )
    if (tablesDistinctes) {
      const st = await stabActive(page)
      j.cas('pendant · le moteur lit la table de la GOMME', `stab ${STAB_GOMME}`, `stab ${st}`, st === STAB_GOMME)
    }
    await leverGomme(page, XG, YG1)
    await reposer(page)

    /* ══ 3. APRÈS LE RELÂCHÉ ══ */
    const apresEnc = await releve(page, s.hex, FEN_ENCOCHE)
    const apresTem = await releve(page, s.hex, FEN_TEMOIN)
    const axe = await releve(page, s.hex, FEN_AXE)
    const larg = encoche(axe.ligne, FEN_AXE[0], XG)
    const effacePixel = (r) => r.n >= 0 && r.n <= RESTE_MAX * avantEnc.n
    j.cas(
      'après · l’encre est EFFACÉE sous le passage (export)',
      `≤ ${(RESTE_MAX * 100).toFixed(0)} % de ${avantEnc.n} px`,
      `${apresEnc.n} px${apresEnc.erreur ? ` (${apresEnc.erreur})` : ''}`,
      effacePixel(apresEnc),
    )
    j.cas(
      'après · l’encoche a la LARGEUR DE LA GOMME, pas celle du pinceau',
      `≥ ${ENCOCHE_MIN} px sur l’axe`,
      `${larg} px`,
      larg >= ENCOCHE_MIN,
    )
    j.cas(
      'après · le témoin loin du passage est intact',
      `≥ ${(TEMOIN_MIN * 100).toFixed(0)} % de ${avantTem.n}`,
      `${apresTem.n} px`,
      apresTem.n >= TEMOIN_MIN * avantTem.n,
    )
    const e2 = await etat(page)
    j.cas(
      'après · l’outil est CELUI D’AVANT (bouton et modèle), gomme éteinte',
      'brosse / paint',
      `${e2.outil} / ${e2.outilModele}`,
      e2.outil === 'brosse' && e2.outilModele === 'paint',
    )
    if (tablesDistinctes) {
      const st = await stabActive(page)
      j.cas('après · la table d’entrée est RENDUE au pinceau', 'stab 0', `stab ${st}`, st === 0)
    }
    const anApres = await anneau(page, XG, YG1, rayon)
    j.cas('après · l’anneau de gomme a DISPARU', `≤ ${ANNEAU_MAX_ABSENT} px`, `${anApres} px`, anApres <= ANNEAU_MAX_ABSENT)
    const g1 = await page.evaluate(() => window.__encre.gomme())
    j.note(`bilan gomme : matérialisée ${g1.materialisee} · refus ${g1.refus} · mordus ${g1.mordus} · coupes ${g1.coupes}`)
    const d1 = await docu(page, s.id)
    j.cas(
      'après · le document a changé par la GOMME (trait coupé ou bande posée)',
      'cible retirée OU une bande vivante',
      `cible vivante ${d1.cibleVivante} · bandes ${d1.bandes}`,
      !d1.cibleVivante || d1.bandes > 0,
    )

    /* ══ 4. ⌘Z : UN pas rend l'encre ; ⇧⌘Z la reprend ══ */
    await annuler(page)
    await reposer(page, 700)
    const undoEnc = await releve(page, s.hex, FEN_ENCOCHE)
    const d2 = await docu(page, s.id)
    j.cas(
      '⌘Z · UN pas rend l’encre (et le trait de pinceau, lui, reste)',
      `encoche ≥ ${(TEMOIN_MIN * 100).toFixed(0)} % de ${avantEnc.n} · cible vivante · 0 bande`,
      `${undoEnc.n} px · cible ${d2.cibleVivante} · bandes ${d2.bandes}`,
      undoEnc.n >= TEMOIN_MIN * avantEnc.n && d2.cibleVivante && d2.bandes === 0,
    )
    j.cas(
      'contre-preuve · « effacé » relu APRÈS ⌘Z doit tomber',
      `≤ ${(RESTE_MAX * 100).toFixed(0)} % de ${avantEnc.n}`,
      `${undoEnc.n} px`,
      effacePixel(undoEnc),
      { contrePreuve: true },
    )
    await retablir(page)
    await reposer(page, 700)
    const redoEnc = await releve(page, s.hex, FEN_ENCOCHE)
    j.cas('⇧⌘Z · la gomme est rejouée', `≤ ${(RESTE_MAX * 100).toFixed(0)} %`, `${redoEnc.n} px`, effacePixel(redoEnc))

    /* ══ 5. LA POINTE, ENSUITE, DESSINE AVEC LE PINCEAU ══ */
    {
      const avant = await page.evaluate(() => window.__encre.strokes.length)
      await geste(cdp, segment(420, 600, 900, 600, 24, 0.9), { type: 'pen' })
      await reposer(page, 300)
      const t = await page.evaluate((a) => {
        const S = window.__encre.strokes
        const s2 = S[S.length - 1]
        return { n: S.length - a, erase: s2.erase === true, taille: s2.brush.size }
      }, avant)
      j.cas(
        'la pointe dessine ensuite au PINCEAU (ni gomme, ni taille de gomme)',
        `1 trait · erase false · taille ${TAILLE}`,
        `${t.n} trait · erase ${t.erase} · taille ${t.taille}`,
        t.n === 1 && !t.erase && t.taille === TAILLE,
      )
    }

    /* ══ 6. LES SORTIES ANORMALES — chacune doit rendre l'outil ET la table ══ */
    const sorties = [
      ['pointercancel', async () => annulerGomme(page, XG, YG1), 'finalisée'],
      ['blur', async () => page.evaluate(() => window.dispatchEvent(new Event('blur'))), 'finalisée'],
      ['Échap', async () => page.keyboard.press('Escape'), 'annulée'],
      ['touche e (changement d’outil) puis relâché', async () => { await page.keyboard.press('e'); await leverGomme(page, XG, YG1) }, 'finalisée'],
      ['Suppr puis relâché', async () => { await page.keyboard.press('Delete'); await leverGomme(page, XG, YG1) }, 'finalisée'],
    ]
    for (const [nom, sortir, sort] of sorties) {
      const sc = await planter(page, cdp)
      const av = await releve(page, sc.hex, FEN_ENCOCHE)
      await poserGomme(page, passage())
      await sortir()
      // Le relâché qui suivrait une sortie système : il ne doit rien rouvrir.
      if (nom === 'pointercancel' || nom === 'blur' || nom === 'Échap') await leverGomme(page, XG, YG1)
      await reposer(page)
      const ap = await releve(page, sc.hex, FEN_ENCOCHE)
      const es = await etat(page)
      const st = tablesDistinctes ? await stabActive(page) : 0
      const an = await anneau(page, XG, YG1, rayon)
      const efface = ap.n >= 0 && ap.n <= RESTE_MAX * av.n
      const attenduEnc = sort === 'annulée' ? !efface && ap.n >= TEMOIN_MIN * av.n : efface
      j.cas(
        `sortie ${nom} · outil rendu, table rendue, anneau éteint, trait ${sort}`,
        `brosse/paint · stab 0 · anneau ≤ ${ANNEAU_MAX_ABSENT} · encoche ${sort === 'annulée' ? 'intacte' : 'effacée'}`,
        `${es.outil}/${es.outilModele} · stab ${st} · anneau ${an} · encoche ${ap.n}/${av.n}`,
        es.outil === 'brosse' && es.outilModele === 'paint' && st === 0 && an <= ANNEAU_MAX_ABSENT && attenduEnc,
      )
      // AUCUN GESTE COINCÉ : un trait de pointe (pointeur de confiance, autre id)
      // serait refusé comme « intrus » si le porteur fabriqué tenait encore.
      const avant = await page.evaluate(() => window.__encre.strokes.length)
      await geste(cdp, segment(420, 650, 900, 650, 24, 0.9), { type: 'pen' })
      await reposer(page, 250)
      const n = await page.evaluate((a) => window.__encre.strokes.length - a, avant)
      j.cas(`sortie ${nom} · aucun geste coincé (la pointe dessine)`, '1 trait', `${n}`, n === 1)
    }

    /* ══ 6bis. RELÂCHÉ PERDU (gomme PIXEL), PUIS LA POINTE REPOSÉE PAR LE MÊME POINTEUR ══
     * Le posé qui REPREND un geste resté levé (même `pointerId`) le FINALISE
     * (`abortGestures`, garde n°4) : la gomme pixel coupe le trait — jamais
     * jetée —, les tables sont rendues, et la pointe pose un trait de pinceau. */
    {
      const sc6 = await planter(page, cdp)
      await poserGomme(page, passage())
      const pointe = (t, x, y) =>
        page.evaluate(
          ([tt, xx, yy, pid]) => {
            window.__encre.app.canvas.dispatchEvent(
              horlogeFabriquee(new PointerEvent(tt, {
                bubbles: true, cancelable: true, composed: true, pointerId: pid, pointerType: 'pen',
                isPrimary: true, clientX: xx, clientY: yy, pressure: tt === 'pointerup' ? 0 : 0.6,
                button: tt === 'pointermove' ? -1 : 0, buttons: tt === 'pointerup' ? 0 : 1,
              })),
            )
          },
          [t, x, y, PID],
        )
      const avant = await page.evaluate(() => window.__encre.strokes.length)
      await pointe('pointerdown', 420, 700)
      const stPendant = tablesDistinctes ? await stabActive(page) : 0
      for (let k = 1; k <= 12; k++) await pointe('pointermove', 420 + 40 * k, 700)
      await pointe('pointerup', 900, 700)
      await reposer(page, 300)
      const t = await page.evaluate((a) => {
        const S = window.__encre.strokes
        const s2 = S[S.length - 1]
        return { n: S.length - a, erase: s2.erase === true, taille: s2.brush.size }
      }, avant)
      const es = await etat(page)
      const st = tablesDistinctes ? await stabActive(page) : 0
      const d6 = await docu(page, sc6.id)
      j.cas(
        'relâché perdu (gomme PIXEL) · la gomme est FINALISÉE, la pointe reprise trace au PINCEAU, tables rendues',
        `cible coupée · stab 0 pendant et après · dernier trait erase false taille ${TAILLE} · brosse/paint`,
        `cible vivante ${d6.cibleVivante} · stab ${stPendant} → ${st} · +${t.n} trait(s), dernier erase ${t.erase} taille ${t.taille} · ${es.outil}/${es.outilModele}`,
        !d6.cibleVivante && stPendant === 0 && st === 0 && t.n >= 1 && !t.erase && t.taille === TAILLE && es.outilModele === 'paint',
      )
    }

    /* ══ 7. GOMME AU TRAIT : le bout gomme retire le trait entier ══ */
    {
      const sc = await planter(page, cdp, { mode: 'stroke' })
      await poserGomme(page, passage())
      await frame(page, 2)
      const st = tablesDistinctes ? await stabActive(page) : STAB_GOMME
      await leverGomme(page, XG, YG1)
      await reposer(page)
      const d = await docu(page, sc.id)
      const es = await etat(page)
      const stA = tablesDistinctes ? await stabActive(page) : 0
      j.cas(
        'mode trait · le trait touché est RETIRÉ, l’outil et la table rendus',
        `cible retirée · brosse/paint · stab pendant ${STAB_GOMME} → après 0`,
        `cible vivante ${d.cibleVivante} · ${es.outil}/${es.outilModele} · stab ${st} → ${stA}`,
        sc.mode === 'stroke' && !d.cibleVivante && es.outilModele === 'paint' && st === STAB_GOMME && stA === 0,
      )
      await annuler(page)
      await reposer(page)
      const d2 = await docu(page, sc.id)
      j.cas('mode trait · UN ⌘Z rend le trait', 'cible vivante', `cible vivante ${d2.cibleVivante}`, d2.cibleVivante)
    }

    /* ══ 8. SOUS L'OUTIL DE SÉLECTION : il gomme, il n'entoure pas ══ */
    {
      const sc = await planter(page, cdp, { outil: 'selection' })
      const av = await releve(page, sc.hex, FEN_ENCOCHE)
      await poserGomme(page, passage())
      await leverGomme(page, XG, YG1)
      await reposer(page)
      const ap = await releve(page, sc.hex, FEN_ENCOCHE)
      const es = await etat(page)
      j.cas(
        'sous la sélection · le passage EFFACE, n’ouvre ni lasso ni sélection, l’outil reste la sélection',
        `encoche ≤ ${(RESTE_MAX * 100).toFixed(0)} % · outil selection/lasso · chemin null · 0 sélectionné`,
        `encoche ${ap.n}/${av.n} · ${es.outil}/${es.outilModele} · chemin ${es.chemin} · sélection ${es.selection}`,
        ap.n >= 0 && ap.n <= RESTE_MAX * av.n && es.outilModele === 'lasso' && es.chemin === null && es.selection === 0,
      )
    }

    /* ══ 9. NON-RÉGRESSION : les autres boutons ne font toujours rien ══ */
    {
      await planter(page, cdp)
      const avant = await page.evaluate(() => window.__encre.strokes.length)
      for (const type of ['pen', 'mouse']) {
        const c = { button: 'right', buttons: 2, clickCount: 1, pointerType: type, force: 0.5 }
        await cdp.send('Input.dispatchMouseEvent', { ...c, type: 'mousePressed', x: 500, y: 600 })
        for (let k = 1; k <= 8; k++) {
          await cdp.send('Input.dispatchMouseEvent', { ...c, type: 'mouseMoved', x: 500 + 20 * k, y: 600 })
        }
        await cdp.send('Input.dispatchMouseEvent', { ...c, type: 'mouseReleased', buttons: 0, x: 660, y: 600 })
      }
      await reposer(page, 300)
      const n = await page.evaluate((a) => window.__encre.strokes.length - a, avant)
      const es = await etat(page)
      j.cas(
        'bouton latéral (clic droit, stylet et souris) · ne dessine ni ne gomme, outil inchangé',
        '0 trait · paint',
        `${n} trait · ${es.outilModele}`,
        n === 0 && es.outilModele === 'paint',
      )
    }

    /* ══ 10. LEGACY ET DENSE — le même geste, par le document ══ */
    for (const [nom, query] of [['legacy', '?seed=1&legacy=1'], ['dense', '?seed=8000']]) {
      const sc = await planter(page, cdp, { query })
      const av = await docu(page, sc.id)
      await poserGomme(page, passage())
      await leverGomme(page, XG, YG1)
      await reposer(page)
      const ap = await docu(page, sc.id)
      const es = await etat(page)
      const st = tablesDistinctes ? await stabActive(page) : 0
      j.cas(
        `${nom} · le bout gomme agit par la gomme, l’outil et la table sont rendus`,
        'cible retirée OU bande · brosse/paint · stab 0',
        `cible vivante ${ap.cibleVivante} · bandes ${av.bandes}→${ap.bandes} · ${es.outil}/${es.outilModele} · stab ${st}`,
        (!ap.cibleVivante || ap.bandes > av.bandes) && es.outil === 'brosse' && es.outilModele === 'paint' && st === 0,
      )
      await annuler(page)
      await reposer(page, 700)
      const un = await docu(page, sc.id)
      j.cas(
        `${nom} · UN ⌘Z rend le trait tel qu’avant`,
        `cible vivante · bandes ${av.bandes}`,
        `cible vivante ${un.cibleVivante} · bandes ${un.bandes}`,
        un.cibleVivante && un.bandes === av.bandes,
      )
    }

    /* ══ 11. ESPACE / R TENUS + BOUT GOMME : on NAVIGUE, on ne gomme pas ══
     * (garde, bloquant n°1) — `nav` exigeait `button === 0` : le bout gomme
     * filait vers la gomme sous la main qui demandait un pan ou une rotation. */
    const sansFocus = () => page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : null))
    {
      await planter(page, cdp)
      await sansFocus()
      const avant = await empreinte(page)
      const p0 = await pose(page)
      await page.keyboard.down('Space')
      await gesteFabrique(page, passage())
      await page.keyboard.up('Space')
      await reposer(page, 300)
      const p1 = await pose(page)
      const apres = await empreinte(page)
      const bouge = Math.hypot(p1.x - p0.x, p1.y - p0.y) * p0.z
      j.cas(
        'Espace + bout gomme · la caméra se DÉPLACE, aucun trait touché, pile inchangée',
        'déplacement ≥ 50 px écran · empreinte du document identique',
        `déplacement ${bouge.toFixed(1)} px · document ${avant === apres ? 'identique' : 'CHANGÉ'}`,
        bouge >= 50 && avant === apres,
      )
    }
    {
      await planter(page, cdp)
      await sansFocus()
      const avant = await empreinte(page)
      const p0 = await pose(page)
      // Un quart de tour AUTOUR du posé (le bras doit dépasser 12 px avant qu'une
      // direction existe) : posé SUR le trait, là où une gomme le couperait.
      const arc = [[XG, Y]]
      for (let k = 0; k <= 10; k++) {
        const t = (k / 10) * (Math.PI / 2)
        arc.push([XG + 60 * Math.cos(t), Y + 60 * Math.sin(t)])
      }
      await page.keyboard.down('r')
      await gesteFabrique(page, arc)
      await page.keyboard.up('r')
      await reposer(page, 300)
      const p1 = await pose(page)
      const apres = await empreinte(page)
      j.cas(
        'R + bout gomme · le canevas TOURNE, aucun trait touché, pile inchangée',
        'angle changé ≥ 0,1 rad · empreinte identique',
        `angle ${p0.a.toFixed(3)} → ${p1.a.toFixed(3)} · document ${avant === apres ? 'identique' : 'CHANGÉ'}`,
        Math.abs(p1.a - p0.a) >= 0.1 && avant === apres,
      )
    }

    /* ══ 12. LES MODES QUI TIENNENT LE POSÉ : Texte et Guides — il n'y fait RIEN ══ */
    {
      await planter(page, cdp)
      await appuyerTexte(page)
      await page.waitForTimeout(150)
      const t0 = await page.evaluate(() => window.__encre.texte())
      const og = await obstacle(page, passage())
      if (!t0.arme || og !== null) {
        j.nonJoue('Texte armé + bout gomme', `prémisse fausse : armé ${t0.arme}, obstacle ${og}`)
      } else {
        const avant = await empreinte(page)
        await gesteFabrique(page, passage())
        await reposer(page, 300)
        const t1 = await page.evaluate(() => window.__encre.texte())
        const apres = await empreinte(page)
        j.cas(
          'Texte ARMÉ + bout gomme · aucune boîte ouverte, aucun trait touché',
          'composition fermée · document identique',
          `composition ${t1.actif ? 'OUVERTE' : 'fermée'} · document ${avant === apres ? 'identique' : 'CHANGÉ'}`,
          !t1.actif && avant === apres,
        )
        // Une composition VIVANTE : la pointe ouvre la boîte, puis le bout gomme
        // tombe HORS de la boîte — la pointe y poserait le bloc.
        let cible = null
        for (const [x, y] of [[860, 620], [960, 660], [560, 640]]) {
          if ((await obstacle(page, [[x, y, 0.5]])) === null) { cible = [x, y]; break }
        }
        if (cible === null) {
          j.nonJoue('Texte en saisie + bout gomme', 'aucune zone libre pour ouvrir la boîte')
        } else {
          await geste(cdp, [[cible[0], cible[1], 0.5]], { type: 'pen' })
          await reposer(page, 250)
          const t2 = await page.evaluate(() => window.__encre.texte())
          const av2 = await empreinte(page)
          await gesteFabrique(page, passage())
          await reposer(page, 300)
          const t3 = await page.evaluate(() => window.__encre.texte())
          const ap2 = await empreinte(page)
          j.cas(
            'Texte EN SAISIE + bout gomme hors de la boîte · le bloc n’est PAS posé, aucun trait touché',
            'composition ouverte avant ET après · document identique',
            `avant ${t2.actif ? 'ouverte' : 'fermée'} → après ${t3.actif ? 'ouverte' : 'FERMÉE'} · document ${av2 === ap2 ? 'identique' : 'CHANGÉ'}`,
            t2.actif && t3.actif && av2 === ap2,
          )
        }
      }
    }
    {
      await planter(page, cdp)
      await appuyerGuides(page)
      await page.waitForTimeout(150)
      await page.evaluate(() => window.__encre.guidesOps.mode('perspective'))
      await frame(page, 2)
      const g0 = await page.evaluate(() => {
        const l = window.__encre.guides()
        return { ouvert: l.panneauOuvert, mode: l.etat.mode, pf: l.pf.length }
      })
      // UN TAP, posé SUR le trait : en perspective, la pointe y poserait un point
      // de fuite ; une gomme y creuserait un point.
      const tap = [[XG, Y]]
      const og = await obstacle(page, [[XG, Y, 0.5]])
      if (!g0.ouvert || g0.mode !== 'perspective' || og !== null) {
        j.nonJoue('Guides en édition + bout gomme', `prémisse fausse : ${JSON.stringify(g0)}, obstacle ${og}`)
      } else {
        const avant = await empreinte(page)
        await gesteFabrique(page, tap)
        await reposer(page, 300)
        const g1 = await page.evaluate(() => window.__encre.guides().pf.length)
        const apres = await empreinte(page)
        j.cas(
          'Guides en ÉDITION (perspective) + tap du bout gomme · aucun point de fuite, aucun trait touché',
          `points de fuite ${g0.pf} · document identique`,
          `points de fuite ${g0.pf} → ${g1} · document ${avant === apres ? 'identique' : 'CHANGÉ'}`,
          g1 === g0.pf && avant === apres,
        )
      }
      await page.evaluate(() => window.__encre.guidesOps.mode('aucun'))
    }

    /* ══ 13. LE MASQUE D'AJUSTEMENT : en Peindre il EFFACE, en Régler il ne fait rien ══ */
    {
      await planter(page, cdp)
      const a0 = await page.evaluate(() => {
        const E = window.__encre
        E.ajustOuvrir('blur')
        E.ajustSousMode('peindre')
        const s = E.ajust()
        return { actif: s.actif, voie: s.voie, sousMode: s.sousMode, masque: E.fxMasque().length }
      })
      // Le passage part SOUS la barre d'ajustement (elle descend à y ≈ 342 depuis
      // T2 : le passage standard, posé à y = 340, tombait dessus — NON JOUÉ).
      const passageAjust = segment(XG, 360, XG, YG1, 30, 0.6).map((p) => [p[0], p[1]])
      const og = await obstacle(page, passageAjust)
      if (!a0.actif || a0.voie !== 'R' || a0.sousMode !== 'peindre' || og !== null) {
        j.nonJoue('masque d’ajustement + bout gomme', `prémisse fausse : ${JSON.stringify(a0)}, obstacle ${og}`)
      } else {
        const avant = await empreinte(page)
        await gesteFabrique(page, passageAjust)
        await reposer(page, 300)
        const m1 = await page.evaluate(() => window.__encre.fxMasque())
        const neufs = m1.slice(a0.masque)
        const apres = await empreinte(page)
        j.cas(
          'masque en PEINDRE + bout gomme · il EFFACE le masque (traits en retrait), ne le peint jamais, aucun trait touché',
          '≥ 1 trait de masque neuf, TOUS en retrait · document identique',
          `${neufs.length} neuf(s), ${neufs.filter((t) => t.retrait === true).length} en retrait · document ${avant === apres ? 'identique' : 'CHANGÉ'}`,
          neufs.length >= 1 && neufs.every((t) => t.retrait === true) && avant === apres,
        )
        const r0 = await page.evaluate(() => {
          const E = window.__encre
          E.ajustSousMode('regler')
          return { reglage: JSON.stringify(E.ajust().reglage), masque: E.fxMasque().length }
        })
        const av2 = await empreinte(page)
        // HORIZONTAL et long : c'est le glissé qui RÈGLE la valeur en Régler (la
        // largeur de fenêtre balaie la plage) — un passage vertical ne l'aurait
        // pas bougée, et le cas n'aurait rien pu voir (témoin du 1er jet : vert).
        const glisse = segment(420, 600, 1000, 600, 30, 0.6).map((q) => [q[0], q[1]])
        const og2 = await obstacle(page, glisse)
        if (og2 !== null) throw new Error(`le glissé de réglage ne va pas au canvas : ${og2}`)
        await gesteFabrique(page, glisse)
        await reposer(page, 300)
        const r1 = await page.evaluate(() => ({
          reglage: JSON.stringify(window.__encre.ajust().reglage),
          masque: window.__encre.fxMasque().length,
        }))
        const ap2 = await empreinte(page)
        j.cas(
          'ajustement en RÉGLER + bout gomme · rien : ni réglage, ni masque, ni trait',
          'réglage identique · masque identique · document identique',
          `réglage ${r0.reglage === r1.reglage ? 'identique' : `CHANGÉ ${r0.reglage} → ${r1.reglage}`} · masque ${r0.masque} → ${r1.masque} · document ${av2 === ap2 ? 'identique' : 'CHANGÉ'}`,
          r0.reglage === r1.reglage && r0.masque === r1.masque && av2 === ap2,
        )
      }
      await page.evaluate(() => window.__encre.ajustAnnuler())
    }

    /* ══ 14. SÉLECTION VIVANTE + DÉCOUPE EN ATTENTE : il ne fait RIEN ══ */
    for (const mode of ['pixel', 'stroke']) {
      const sc = await planter(page, cdp, { mode, outil: 'selection' })
      const lasso = []
      const coins = [[440, 370], [640, 370], [640, 470], [440, 470], [440, 372]]
      for (let c = 0; c < coins.length - 1; c++) {
        for (const p of segment(coins[c][0], coins[c][1], coins[c + 1][0], coins[c + 1][1], 10, 0.5)) lasso.push(p)
      }
      const ol = await obstacle(page, lasso)
      if (ol !== null) throw new Error(`le lasso ne va pas au canvas : ${ol}`)
      await geste(cdp, lasso, { type: 'pen' })
      await reposer(page, 300)
      const st = await page.evaluate(() => window.__encre.state())
      if (st.decoupesEnAttente < 1) {
        j.nonJoue(`sélection vivante (${mode}) + bout gomme`, `prémisse fausse : aucune découpe en attente (sélection ${st.selection})`)
        continue
      }
      const avant = await empreinte(page)
      const ecAvant = await ecranEncre(page, sc.hex, FEN_ENCOCHE)
      // Le toast du refus (leçon n°64) : vidé d'abord, pour que seul CE posé
      // puisse l'avoir écrit.
      await page.evaluate(() => { document.getElementById('toast').textContent = '' })
      await poserGomme(page, passage())
      await frame(page, 3)
      const dit = await page.evaluate(() => document.getElementById('toast').textContent)
      const ecPendant = await ecranEncre(page, sc.hex, FEN_ENCOCHE)
      const anP = await anneau(page, XG, YG1, await rayonAnneau(page))
      await leverGomme(page, XG, YG1)
      await reposer(page)
      const apres = await empreinte(page)
      const es = await etat(page)
      j.cas(
        `sélection vivante + découpe en attente, gomme ${mode === 'pixel' ? 'PIXEL' : 'AU TRAIT'} · rien : document, pile, aperçu, anneau — et le refus est DIT`,
        `document et pile identiques · encre à l’écran pendant ≥ 95 % de ${ecAvant} · anneau ≤ ${ANNEAU_MAX_ABSENT} · outil lasso · toast « Sélection active… »`,
        `document ${avant === apres ? 'identique' : 'CHANGÉ'} · écran pendant ${ecPendant} · anneau ${anP} · ${es.outilModele} · en attente ${st.decoupesEnAttente} · toast « ${dit} »`,
        avant === apres && ecPendant >= TEMOIN_MIN * ecAvant && anP <= ANNEAU_MAX_ABSENT && es.outilModele === 'lasso' &&
          /^Sélection active/.test(dit ?? ''),
      )
    }

    /* ══ 15. RELÂCHÉ PERDU D'UNE GOMME AU TRAIT, PUIS LA POINTE (même pointerId) ══
     * (garde, n°4) — le 6bis ne couvrait que le pixel. La gomme au trait restée
     * levée doit être FINALISÉE (un pas), et le trait de pointe être un trait. */
    {
      const sc = await planter(page, cdp, { mode: 'stroke' })
      await poserGomme(page, passage())
      const d0 = await docu(page, sc.id)
      const n0 = await page.evaluate(() => window.__encre.strokes.length)
      const pts = segment(420, 700, 900, 700, 12, 0.6).map((p) => [p[0], p[1]])
      await gesteFabrique(page, pts, 'pointe')
      await reposer(page, 300)
      const t = await page.evaluate((a) => {
        const S = window.__encre.strokes
        const s2 = S[S.length - 1]
        return { n: S.length - a, erase: s2.erase === true, taille: s2.brush.size, vivant: !s2.deleted }
      }, n0)
      j.cas(
        'relâché perdu (gomme AU TRAIT) · la gomme a mordu, la pointe reprise pose un trait de PINCEAU',
        `cible retirée · 1 trait vivant erase false taille ${TAILLE}`,
        `cible vivante ${d0.cibleVivante} · ${t.n} trait vivant ${t.vivant} erase ${t.erase} taille ${t.taille}`,
        !d0.cibleVivante && t.n === 1 && t.vivant && !t.erase && t.taille === TAILLE,
      )
      // ⌘Z : le trait de pointe, PUIS la gomme — en UN pas chacun.
      await annuler(page)
      await reposer(page, 300)
      // `undefined` = la pointe n'a jamais été posée (trait resté coincé) : un KO
      // lisible, pas une exception qui masquerait les blocs suivants.
      const u1 = await page.evaluate((a) => {
        const s = window.__encre.strokes[a]
        return { pointe: s !== undefined && !s.deleted }
      }, n0)
      const c1 = await docu(page, sc.id)
      await annuler(page)
      await reposer(page, 300)
      const c2 = await docu(page, sc.id)
      j.cas(
        'relâché perdu (gomme AU TRAIT) · ⌘Z défait la pointe, ⌘Z suivant rend le trait gommé (UN pas)',
        'pointe retirée, cible encore effacée → puis cible vivante',
        `pointe vivante ${u1.pointe} · cible ${c1.cibleVivante} → ${c2.cibleVivante}`,
        !u1.pointe && !c1.cibleVivante && c2.cibleVivante,
      )
      const avant = await page.evaluate(() => window.__encre.strokes.length)
      await geste(cdp, segment(420, 650, 900, 650, 24, 0.9), { type: 'pen' })
      await reposer(page, 250)
      const n = await page.evaluate((a) => window.__encre.strokes.length - a, avant)
      j.cas('relâché perdu (gomme AU TRAIT) · aucun geste coincé (la pointe dessine)', '1 trait', `${n}`, n === 1)
    }

    /* ══ 16. GOMME PIXEL « TOUS LES CALQUES » INTERROMPUE — PRÉEXISTANT (garde, n°7) ══
     * `abortGestures` appelait `finGomme` AVANT `endStroke` : la portée tombait à
     * `null` et le coup finalisé ne mordait que le calque actif. L'OUTIL gomme
     * (pointe fabriquée, button 0) : ce n'est pas un défaut du bout gomme. */
    for (const [nom, sortir] of [
      ['relâché normal (référence)', () => gomme(page, [[XG, YG1]], ['pointerup'], 'pointe')],
      ['blur', () => page.evaluate(() => window.dispatchEvent(new Event('blur')))],
      ['pointercancel', () => gomme(page, [[XG, YG1]], ['pointercancel'], 'pointe')],
    ]) {
      const { hex, p } = await troisCalques(page, cdp)
      const premisse = p.calques === 3 && p.mode === 'pixel' && p.reglage === 'tous' && p.portee === 3 && p.actifEstLeBas
      if (!premisse) {
        j.nonJoue(`tous les calques · ${nom}`, `prémisse fausse : ${JSON.stringify(p)}`)
        continue
      }
      const av = []
      for (const y of Y3) av.push((await releve(page, hex, fenetreDe(y))).n)
      const pts = passage()
      await gomme(page, pts, pts.map((_, i) => (i === 0 ? 'pointerdown' : 'pointermove')), 'pointe')
      await frame(page, 3)
      const vu = []
      for (const y of Y3) vu.push(await ecranEncre(page, hex, fenetreDe(y)))
      await sortir()
      if (!nom.startsWith('relâché')) await gomme(page, [[XG, YG1]], ['pointerup'], 'pointe')
      await reposer(page)
      const ap = []
      for (const y of Y3) ap.push((await releve(page, hex, fenetreDe(y))).n)
      const efface = ap.map((n, k) => n >= 0 && n <= RESTE_MAX * av[k])
      const apercuEfface = vu.map((n, k) => n <= RESTE_MAX * av[k])
      j.note(`tous les calques · ${nom} : aperçu à l’écran pendant le geste ${vu.join('/')} px sur ${av.join('/')} (effacé : ${apercuEfface.join('/')})`)
      j.cas(
        `gomme pixel « tous les calques » · ${nom} · les TROIS calques effacés, jamais moins que l’aperçu`,
        `3 encoches vides (≤ ${(RESTE_MAX * 100).toFixed(0)} %) · aperçu effacé ⇒ final effacé`,
        `encoches ${ap.join('/')} sur ${av.join('/')}`,
        efface.every(Boolean) && apercuEfface.every((a, k) => !a || efface[k]),
      )
    }

    j.cas('aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
  } finally {
    await fermer()
  }
})
