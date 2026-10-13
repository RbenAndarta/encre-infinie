/**
 * HARNAIS DE BANC — pilote le VRAI Chrome sur le serveur de dev.
 *
 * Il vit DANS LE DÉPÔT (point 11A-4) : le scratchpad de session meurt à chaque
 * `/clear`, et un harnais qu'on reconstruit à chaque fois est un harnais qu'on
 * ne durcit jamais. Ce qui est écrit ici est acquis.
 *
 * DEUX RÈGLES DE FOND, tirées des leçons du projet :
 *
 * 1. **Un banc rend UNE LIGNE par cas** (`nom | attendu | mesuré | OK/KO`).
 *    Aucune capture ne remonte tant qu'un cas ne tombe pas. C'est ce qui rend
 *    une campagne de plusieurs centaines de cas lisible — et abordable.
 *
 * 2. **Un banc vert sans CONTRE-PREUVE ne compte pas** (leçon n°95 : quatre
 *    bancs successifs ont validé un aperçu assombri de 40 %). Tout banc doit
 *    exercer au moins un cas qu'il DOIT faire tomber. `bilan()` refuse de
 *    conclure « vert » si aucune contre-preuve n'a été jouée.
 *
 * Les gestes passent par CDP (`Input.dispatchMouseEvent`), pas par des
 * `PointerEvent` fabriqués en page : les événements sont alors DE CONFIANCE,
 * `setPointerCapture` fonctionne, et `pointerType`/`force` sont réellement
 * portés jusqu'au code de dessin. Un événement synthétique en page échouerait
 * sur la capture de pointeur et ne prouverait rien du chemin réel.
 */

import { chromium } from 'playwright-core'

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173'

/**
 * LES PORTS PROTÉGÉS — 5173, le serveur de dev de Reda (un onglet neuf y prend
 * la main sur son document), et 4180, le build de l'atelier (que
 * `bancs/atelier/poste.mjs` ouvre lui-même, sans ce harnais). `ouvrir`, et
 * `recharger` de `pilote.mjs`, refusent d'y aller AVANT toute navigation, sauf
 * `ENCRE_PORT_PROTEGE=1` posé À DESSEIN.
 *
 * ⚠️ Un banc lancé sans `ENCRE_URL` échoue donc NET au lieu d'ouvrir 5173 :
 * `BASE` y retombe, et c'est par là — ce défaut, et un `recharger` qui le
 * relisait — que des pages de banc sont arrivées sur le serveur de Reda (trois
 * fois pendant A38, le 30/09 : profil séparé et `?seed=1`, sans dommage, mais
 * par chance).
 */
export function refuserPortProtege(url, qui) {
  if (process.env.ENCRE_PORT_PROTEGE === '1') return
  const port = new URL(url).port
  if (port === '5173' || port === '4180') {
    throw new Error(`${qui} : ${url} est un port PROTÉGÉ (5173 = serveur de dev de Reda, 4180 = build de l'atelier) — servir l'app à part et passer ENCRE_URL (ou \`base\`), ou poser ENCRE_PORT_PROTEGE=1 à dessein`)
  }
}

/* ───────────────────────────── ouverture ───────────────────────────── */

/**
 * Ouvre l'app et rend `{ page, cdp, fermer }`.
 *
 * @param {object} [o]
 * @param {string} [o.query]  suffixe d'URL, ex. `'?seed=1'`
 * @param {number} [o.w]      largeur de la fenêtre
 * @param {number} [o.h]      hauteur
 */
/**
 * ⚠️ `base` EN PARAMÈTRE (2026-08-19) — et c'est un correctif, pas un confort.
 * `BASE` est figé à l'IMPORT du module : un appelant qui écrivait
 * `process.env.ENCRE_URL` APRÈS l'import (pour ouvrir un second serveur témoin)
 * obtenait silencieusement le PREMIER serveur, et comparait donc un arbre à
 * LUI-MÊME. Mesuré : un témoin délibérément faux rendait « identique ». Une
 * comparaison à deux serveurs passe désormais l'URL, jamais l'environnement.
 */
/**
 * `init` (atelier S2, A30) : une fonction exécutée dans la page AVANT le moindre
 * script de l'app (`contexte.addInitScript`, posé avant `goto`) — le seul moyen
 * d'instrumenter ce que l'app crée dès son démarrage (compteurs WebGL de
 * `banc-peinture-dense`). `initArg` lui est passé tel quel (sérialisable). Absent
 * = rien de changé pour les appelants existants.
 */
/**
 * `dpr` (atelier S2, A31) : le `deviceScaleFactor` du contexte — 2 rejoue un
 * écran Retina (suréchantillonnage des tuiles, `TILE_OVERSAMPLE`). Absent = rien
 * de changé pour les appelants existants.
 */
export async function ouvrir({ query = '', w = 1280, h = 800, base = BASE, init = null, initArg = undefined, dpr = null } = {}) {
  // Avant le navigateur même : cf. `refuserPortProtege`.
  refuserPortProtege(base, 'ouvrir')
  /**
   * CHROME RÉEL (campagne de finalisation, 2026-09-01) : `ENCRE_HEADED=1` ouvre
   * une vraie fenêtre — GPU, compositeur, rAF à la cadence de l'écran — là où
   * le headless rend en logiciel et plafonne rAF à 30 Hz. Même code, même
   * harnais : c'est ce qui rend une ligne CHROME-RÉEL rejouable sans la main.
   * La fenêtre doit rester au premier plan (rAF gelé en onglet occlus).
   */
  const navigateur = await chromium.launch({ executablePath: CHROME, headless: process.env.ENCRE_HEADED !== '1' })
  const contexte = await navigateur.newContext({ viewport: { width: w, height: h }, ...(dpr !== null ? { deviceScaleFactor: dpr } : {}) })
  const page = await contexte.newPage()

  const erreurs = []
  page.on('pageerror', (e) => erreurs.push(String(e)))

  // L'app n'est prête que quand sa fenêtre de banc existe : attendre le `load`
  // du document prouverait seulement que Vite a servi le HTML.
  //
  // ⚠️ UN ÉCHEC REFERME LE NAVIGATEUR AVANT DE REMONTER (atelier S1, 29/09) :
  // sans ce `try`, une app qui ne démarre pas laissait son Chrome ouvert, et ce
  // Chrome orphelin gardait le processus du banc en vie APRÈS son verdict —
  // `banc:build` (dont le témoin NE DOIT PAS démarrer) tournait encore une
  // heure plus tard, invisible, jusqu'à ce qu'on le tue à la main.
  try {
    if (init !== null) await contexte.addInitScript(init, initArg)
    await page.goto(base + query, { waitUntil: 'load' })
    await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null,
      null, { timeout: 20000 })
  } catch (e) {
    await navigateur.close()
    throw e
  }
  /**
   * GARDE D'OCCLUSION (corpus Q16, 2026-09-02) : en fenêtre RÉELLE, une page
   * cachée a son rAF gelé et ses mesures GPU ne valent rien (leçon n°21). Le
   * harnais REFUSE d'ouvrir plutôt que de laisser un banc conclure sur une
   * fenêtre occluse — le commentaire ne suffisait pas, il fallait un garde.
   * En headless la page est toujours « visible » : le garde y est inerte.
   */
  const visibilite = await page.evaluate(() => document.visibilityState)
  if (visibilite !== 'visible') {
    await navigateur.close()
    throw new Error(`fenêtre occluse (visibilityState = ${visibilite}) : les mesures seraient fausses — ramène la fenêtre au premier plan`)
  }
  // Une frame rendue, sinon les premières mesures portent sur une scène vide.
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))

  const cdp = await contexte.newCDPSession(page)

  return {
    page,
    cdp,
    erreurs,
    async fermer() { await navigateur.close() },
  }
}

/* ───────────────────────────── gestes ───────────────────────────── */

/**
 * LA table nom → bit des modificateurs de CDP, et il n'y en a qu'une.
 *
 * `Input.dispatchMouseEvent` prend un entier ; l'ordre alt/ctrl/meta/shift =
 * 1/2/4/8 est celui du protocole, pas un choix. Exportée parce que `pilote.mjs`
 * en a besoin pour ses gestes maintenus : trois copies de la même table auraient
 * divergé le jour où `meta` demande un traitement à part sur macOS (leçon n°66).
 *
 * @param {{alt?: boolean, ctrl?: boolean, meta?: boolean, shift?: boolean}} [modif]
 */
export function bitsModif(modif = {}) {
  let m = 0
  if (modif.alt) m |= 1
  if (modif.ctrl) m |= 2
  if (modif.meta) m |= 4
  if (modif.shift) m |= 8
  return m
}

/**
 * L'HORLOGE DES GESTES (A38) : chaque événement d'un geste porte un `timestamp`
 * CDP RÉGULIER, à `HZ_GESTE`, au lieu de l'heure où CDP a fini de l'acheminer.
 *
 * ⚠️ C'EST UN CORRECTIF D'INSTRUMENT, et il est devenu nécessaire avec
 * l'échantillonnage v2 (A38a) : les traits de la main y sont lissés à la saisie
 * par une constante de TEMPS (`lisserPas`, sur `event.timeStamp`). Sans horodatage,
 * `event.timeStamp` est l'heure d'arrivée — 1 à 5 ms par événement selon la
 * charge de la machine —, si bien que le MÊME geste de banc rangeait des points
 * différents d'une exécution à l'autre, et qu'une coupe ou une gomme jouée
 * dessus tombait un coup sur un sommet, un coup entre deux (mesuré : la lame de
 * `banc:plan-lame` détruisait 9 ou 18 px selon un décalage de 3 px du trait, sur
 * HEAD comme sur la v2). Horodaté, le geste est le même à chaque exécution
 * AU GRAIN DE CHROME PRÈS — voir ci-dessous. Rien d'autre que la saisie ne lit
 * `event.timeStamp` (lissage, stabilisation, prédiction, dynamiques de vitesse).
 *
 * ⚠️ LE RÉSIDU, IRRÉDUCTIBLE DEPUIS UN BANC : Chrome arrondit `event.timeStamp`
 * à 100 µs avec un seuil pseudo-aléatoire par case (son « clamping » anti-
 * minutage). Les écarts reçus valent donc 4,1, 4,2 ou 4,3 ms au lieu de
 * 4,1667 — et encore 4,1/4,2/4,3 avec un pas de 4,2 ms, multiple du grain
 * (mesuré) : aucun pas ne l'annule. Le geste est le même à ±0,1 ms près (contre
 * 1 à 5 ms sans horodatage) : assez pour qu'une coupe ne saute plus d'un sommet
 * à l'autre, PAS pour une égalité au pixel entre deux exécutions — l'empreinte
 * d'une séance de traits v2 bouge de quelques pixels d'antialiasing d'une
 * exécution à l'autre. Un banc qui compare des traits NEUFS au pixel doit le
 * savoir.
 *
 * Monotone d'un geste à l'autre (jamais avant le dernier horodatage émis), et
 * jamais avant l'heure réelle au posé.
 */
const HZ_GESTE = 240
let horlogeGeste = 0
function horodatage(i, t0) {
  return t0 + i / HZ_GESTE
}

/**
 * Un geste de pointeur complet, DE CONFIANCE.
 *
 * @param {object} cdp
 * @param {Array<[number, number] | [number, number, number]>} pts
 *        `[x, y]` ou `[x, y, pression]` en px de VIEWPORT.
 * @param {object} [o]
 * @param {'pen'|'mouse'} [o.type]     pointerType réellement porté par l'événement
 * @param {number} [o.pression]        pression par défaut si le point ne la porte pas
 * @param {boolean} [o.sansRelache]    ne pas relâcher (geste laissé EN COURS)
 * @param {object} [o.modif]           `{ alt, shift, meta, ctrl }`
 */
export async function geste(cdp, pts, o = {}) {
  const { type = 'pen', pression = 0.5, sansRelache = false, modif = {} } = o
  const m = bitsModif(modif)
  const commun = { button: 'left', buttons: 1, clickCount: 1, pointerType: type, modifiers: m }
  const p = (pt) => (pt.length > 2 ? pt[2] : pression)
  // secondes depuis l'époque, comme le veut `Input.dispatchMouseEvent`
  const t0 = Math.max(Date.now() / 1000, horlogeGeste + 1 / HZ_GESTE)
  horlogeGeste = horodatage(pts.length - 1, t0)

  await cdp.send('Input.dispatchMouseEvent',
    { ...commun, type: 'mousePressed', x: pts[0][0], y: pts[0][1], force: p(pts[0]), timestamp: horodatage(0, t0) })
  for (let i = 1; i < pts.length; i++) {
    await cdp.send('Input.dispatchMouseEvent',
      { ...commun, type: 'mouseMoved', x: pts[i][0], y: pts[i][1], force: p(pts[i]), timestamp: horodatage(i, t0) })
  }
  if (!sansRelache) {
    const d = pts[pts.length - 1]
    await cdp.send('Input.dispatchMouseEvent',
      { ...commun, type: 'mouseReleased', buttons: 0, x: d[0], y: d[1], force: 0, timestamp: horodatage(pts.length - 1, t0) })
  }
}

/** Relâche un geste laissé en cours par `geste(..., {sansRelache:true})`. */
export async function relacher(cdp, x, y, type = 'pen') {
  await cdp.send('Input.dispatchMouseEvent',
    { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1, pointerType: type, force: 0 })
}

/** Une frame rendue, pour que ce qui vient d'être posé soit observable. */
export async function frame(page, n = 2) {
  await page.evaluate((k) => new Promise((r) => {
    let i = 0
    const t = () => (++i >= k ? r() : requestAnimationFrame(t))
    requestAnimationFrame(t)
  }), n)
}

/**
 * L'OUTIL COURANT du modèle — à lire AVANT le tap d'une tuile, pour
 * `refermerApresTuile`.
 */
export const outilCourant = (page) => page.evaluate(() => window.__encre.tools.tool)

/**
 * APRÈS LE TAP D'UNE TUILE de la bibliothèque, la refermer (UI-2, 05/10).
 * Taper la tuile de la brosse DÉJÀ active ouvre le Studio (geste Procreate), qui
 * referme la bibliothèque et, depuis UI-2, couvre TOUT l'écran : le clic sur
 * `#btn-brosse` qui servait à refermer ne passe plus (Playwright attend 30 s un
 * bouton recouvert). Avant UI-2 il passait — et refermait le Studio modal par
 * son filet de « clic dehors », par accident. Échap referme le Studio (= Terminé,
 * rien ne change) ; sinon le bouton referme la bibliothèque, comme avant.
 *
 * ⚠️ UN STUDIO OUVERT N'EST ACCEPTÉ QUE S'IL DEVAIT S'OUVRIR (garde UI-2) :
 * `outilAvant` est l'outil lu AVANT le tap (`outilCourant`). Si le Studio est
 * ouvert alors que le tap a CHANGÉ d'outil, ou s'il est encore ouvert après
 * Échap, l'helper JETTE — un banc qui avalerait ce Studio masquerait un défaut
 * (la tuile d'une AUTRE brosse ne doit jamais l'ouvrir).
 */
export async function refermerApresTuile(page, outilAvant) {
  const etat = () => page.evaluate(() => ({
    studio: document.getElementById('studio')?.classList.contains('ouvert') ?? false,
    outil: window.__encre.tools.tool,
  }))
  const e0 = await etat()
  if (!e0.studio) {
    await page.click('#btn-brosse')
    return
  }
  if (outilAvant === undefined || e0.outil !== outilAvant) {
    throw new Error(`refermerApresTuile : le Studio s'est ouvert sur le tap d'une tuile qui n'était PAS l'outil actif (${outilAvant} → ${e0.outil})`)
  }
  await page.keyboard.press('Escape')
  await page.waitForTimeout(60)
  const e1 = await etat()
  if (e1.studio) throw new Error('refermerApresTuile : le Studio est ENCORE ouvert après Échap')
}

/**
 * TAPE LA CARTE D'UNE BROSSE dans la bibliothèque OUVERTE (bloc 7, TL) — par son
 * `title` (« Stylo (p) », le nom d'une perso). La bibliothèque à deux colonnes ne
 * MONTRE que les cartes du rayon ouvert : une carte cachée l'est parce qu'une
 * autre famille est affichée, et la main ouvre alors SA famille (`data-rayon`)
 * avant de taper — le geste de Reda, jamais un clic forcé sur un élément caché.
 * Sur un arbre d'avant la TL (une grille par famille, tout visible), le clic seul.
 */
export async function taperCarte(page, titre, o = {}) {
  const sel = `#brosses .grille button[title="${titre.replace(/"/g, '\\"')}"]`
  const rayon = await page.evaluate((s) => {
    const b = document.querySelector(s)
    return b instanceof HTMLElement && b.hidden ? (b.dataset.rayon ?? null) : null
  }, sel)
  if (rayon !== null) {
    await page.click(`#bib-rayon-${rayon}`)
    await page.waitForTimeout(60)
  }
  await page.click(sel, o)
}

/* ─────────────────────── comparer deux images, TOLÉRANT ─────────────────────── */

/**
 * LES NEUTRES AU HACHAGE SONT MORTS AVEC L'HORLOGE DES GESTES (A82 n°6, UI-2).
 * Un hachage exige l'égalité au BIT ; or depuis A38a la saisie lisse sur
 * `event.timeStamp`, que Chrome arrondit à 100 µs avec un seuil pseudo-aléatoire
 * (cf. `horodatage`) : le MÊME geste rejoué sur le MÊME build bouge de quelques
 * pixels d'antialiasing. Mesuré le 05/10 : les cas NEUTRE de `banc:brosses` et
 * `banc:vignettes` rougissaient HEAD contre HEAD. Ces deux outils les remplacent
 * par un compte de pixels qui changent FRANCHEMENT, sous une tolérance FIXE
 * mesurée — et la contre-preuve d'un décalage d'UN pixel doit, elle, la crever.
 */

/**
 * Lit une région de l'image EXPORTÉE (`__encre.exportPixel`, après
 * `__encre.exporter`) et la rend en base64 (RGBA, ligne par ligne). À passer
 * tel quel à `page.evaluate` — la fonction est autonome.
 */
export async function lireExportBase64({ x0, y0, w, h }) {
  const E = window.__encre
  const b = await E.exporter({ cadre: 'vue', telecharger: false })
  if (!b.ok) return null
  const px = new Uint8Array(w * h * 4)
  let n = 0
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = E.exportPixel(x0 + x, y0 + y)
    if (p === null) continue
    const k = (y * w + x) * 4
    px[k] = p[0]
    px[k + 1] = p[1]
    px[k + 2] = p[2]
    px[k + 3] = p[3]
    n++
  }
  let bin = ''
  for (let i = 0; i < px.length; i += 8192) bin += String.fromCharCode(...px.subarray(i, i + 8192))
  return { px: btoa(bin), n }
}

/**
 * Nombre de pixels dont un canal (RGBA) diffère de plus de `canal` niveaux, et
 * le plus grand écart vu. `a`, `b` : base64 RGBA de même taille (sinon `n = -1`).
 */
export function ecartPixels(a, b, canal = 32) {
  const A = Buffer.from(a, 'base64')
  const B = Buffer.from(b, 'base64')
  if (A.length !== B.length) return { n: -1, max: -1 }
  let n = 0
  let max = 0
  for (let k = 0; k < A.length; k += 4) {
    const d = Math.max(Math.abs(A[k] - B[k]), Math.abs(A[k + 1] - B[k + 1]), Math.abs(A[k + 2] - B[k + 2]), Math.abs(A[k + 3] - B[k + 3]))
    if (d > max) max = d
    if (d > canal) n++
  }
  return { n, max }
}

/** La même image décalée de `dx` pixels vers la droite (bord gauche répété) —
 * la contre-preuve des neutres tolérants : un pixel de décalage doit se voir. */
export function decalerBase64(b64, w, h, dx) {
  const A = Buffer.from(b64, 'base64')
  const B = Buffer.alloc(A.length)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const sx = Math.max(0, Math.min(w - 1, x - dx))
    A.copy(B, (y * w + x) * 4, (y * w + sx) * 4, (y * w + sx) * 4 + 4)
  }
  return B.toString('base64')
}

/** Segment droit échantillonné — un vrai geste, pas deux points téléportés. */
export function segment(x0, y0, x1, y1, n = 24, pression = 0.5) {
  const out = []
  for (let i = 0; i <= n; i++) {
    const u = i / n
    out.push([x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, pression])
  }
  return out
}

/* ───────────────────────────── le journal ───────────────────────────── */

/**
 * Le journal d'un banc : une ligne par cas, et rien d'autre.
 *
 * `contrePreuve: true` marque un cas qui DOIT tomber. Il est compté à part, et
 * son échec est un SUCCÈS du banc — c'est lui qui prouve que l'instrument sait
 * encore dire non.
 *
 * `dette: 'Bxx'` marque un ROUGE CONNU : le cas asserte la RÉPARATION d'une
 * dette du registre (`docs/dettes-zoom-phase2.md`), que personne n'a livrée.
 * Compté à part, HORS `ko` — un banc n'est pas rouge d'un défaut déjà nommé,
 * sans quoi il naît rouge-normalisé et ne peut jamais servir de garde
 * (leçon n°104 : une règle non comptée par le harnais est une intention).
 * Mais il CRIE le jour où le cas PASSE : une dette soldée encore marquée
 * serait un vert qui ment (n°109) — sortie non-zéro tant que l'option n'est
 * pas retirée (« reclasser »).
 *
 * `nonJoue(nom, raison)` déclare un cas QU'ON N'A PAS PU JOUER — témoin absent,
 * machine trop chargée pour un chronomètre, montage indisponible. Ni vert ni
 * rouge : compté à part, et le processus sort en **3** (zéro rouge, mais le banc
 * n'a pas tout vérifié). Trois choses à savoir, toutes payées d'expérience :
 *
 *  • POURQUOI PAS ROUGE. Le cas neutre de `banc-brosses` rougissait à chaque
 *    exécution faute de témoin ; ce rouge permanent s'est NORMALISÉ dans les
 *    rapports (« 7 OK · 1 KO — le même ») au point qu'un sabotage réel de la
 *    table des brosses, que SEUL ce cas voit, rendait la même ligne de bilan et
 *    passait inaperçu. Un rouge qui ne varie jamais n'informe plus.
 *  • POURQUOI C'EST DÉCLARATIF, et pas un comptage automatique. Le journal ne
 *    voit que les cas qu'on lui ENVOIE : un cas sauté par un `return` ou par une
 *    branche non prise ne l'atteint jamais. Compter des absents demanderait un
 *    TOTAL ATTENDU, que seul le banc connaît. D'où cette API, qui remplace six
 *    compteurs locaux divergents — et NON une détection, qui serait impossible.
 *  • CE QU'ELLE NE FERME PAS. Un cas sauté SANS être déclaré reste invisible :
 *    `banc-etage` a rendu 39 cas dans un run et 44 dans l'autre (n°128) sans que
 *    rien ne le dise. Ce qui manque là n'est pas « combien de non joués » mais
 *    « cette prémisse fausse a coûté 5 cas » — c'est une autre tranche, écrite
 *    en dette.
 */
export function journal(titre) {
  /**
   * `ENCRE_LIVE=1` : chaque ligne est AUSSI écrite sur stderr au moment où le
   * cas se joue — le bilan, lui, ne change pas. Sans ça, un banc de 270 cas qui
   * cale au 200e reste muet vingt minutes, et rien ne dit OÙ il cale.
   */
  const lignes = process.env.ENCRE_LIVE === '1'
    ? { push: (l) => { console.error(l); return brut.push(l) }, get length() { return brut.length }, [Symbol.iterator]: () => brut[Symbol.iterator]() }
    : []
  const brut = []
  let ok = 0, ko = 0, cp = 0, cpRatee = 0, rougeConnu = 0, detteSoldee = 0, nonJoues = 0

  const fmt = (v) => (typeof v === 'object' ? JSON.stringify(v) : String(v))

  return {
    /**
     * @param {string} nom
     * @param {*} attendu      description courte de ce qui est attendu
     * @param {*} mesure       ce qui a été mesuré
     * @param {boolean} verdict `true` si le cas passe
     * @param {object} [o]     `{ contrePreuve: true }` ou `{ dette: 'Bxx' }`
     */
    cas(nom, attendu, mesure, verdict, o = {}) {
      if (o.contrePreuve) {
        cp++
        // Une contre-preuve passe quand elle ÉCHOUE : le cas est saboté.
        const bon = verdict === false
        if (!bon) cpRatee++
        lignes.push(`  ⊘ ${nom} | doit tomber : ${fmt(attendu)} | ${fmt(mesure)} | ${bon ? 'TOMBE (bon)' : 'PASSE — BANC COMPLAISANT'}`)
        return bon
      }
      if (o.dette) {
        // Le 4e état : ni OK ni KO — l'assertion dit la propriété DÉSIRÉE, le
        // registre dit pourquoi elle ne tient pas encore.
        if (verdict) {
          detteSoldee++
          lignes.push(`  ‼ ${nom} | ${fmt(attendu)} | ${fmt(mesure)} | DETTE SOLDÉE (${o.dette}) — reclasser ce cas`)
        } else {
          rougeConnu++
          lignes.push(`  ⌛ ${nom} | ${fmt(attendu)} | ${fmt(mesure)} | ROUGE CONNU (${o.dette})`)
        }
        return verdict
      }
      verdict ? ok++ : ko++
      lignes.push(`  ${verdict ? '·' : '✗'} ${nom} | ${fmt(attendu)} | ${fmt(mesure)} | ${verdict ? 'OK' : 'KO'}`)
      return verdict
    },

    /**
     * Un cas QU'ON N'A PAS PU JOUER. `raison` doit dire ce qui manque ET
     * comment le monter : c'est ce qui distingue un non-joué utile d'un trou.
     * @param {string} nom
     * @param {string} raison
     */
    nonJoue(nom, raison) {
      nonJoues++
      lignes.push(`  ⊘ ${nom} | NON JOUÉ | ${raison}`)
      return false
    },

    note(txt) { lignes.push(`  … ${txt}`) },

    /**
     * Rend le rapport complet et le code de sortie.
     *
     * ⚠️ LA DERNIÈRE LIGNE SE DÉRIVE DE `vert`, elle ne le re-calcule PAS — et
     * c'est un correctif. Elle énumérait ses raisons de rougir (`sansCP`,
     * `cpRatee`, `ko`) et retombait sur « ✓ vert » pour tout le reste : quand le
     * 4e état est arrivé, une DETTE SOLDÉE laissait donc le processus sortir en
     * code 1 pendant que le texte annonçait « vert » à l'humain qui le lit.
     * Un mensonge d'instrument DANS l'instrument qui sert à détecter les
     * mensonges (famille n°126), déjà relevé en réserve le 2026-08-21 —
     * « le harnais ne connaît que deux états » — et vrai depuis.
     *
     * La forme compte autant que le correctif : le « ✓ vert » est maintenant
     * GARDÉ par la même valeur que celle qu'on rend, et le repli final nomme un
     * rouge sans raison connue plutôt que d'inventer un vert. Le jour où
     * quelqu'un ajoutera une cinquième condition à `vert` sans toucher au pied,
     * la sortie dira « rouge (raison non nommée) » — peu informatif, mais VRAI,
     * là où l'ancienne forme aurait dit « vert » sur un banc qui bloque.
     */
    bilan() {
      const sansCP = cp === 0
      const vert = ko === 0 && cpRatee === 0 && !sansCP && detteSoldee === 0
      /**
       * LE CODE DE SORTIE, ET C'EST DE LUI QUE LE PIED SE DÉRIVE.
       *   0 — tout vert ET tout joué · 1 — au moins un rouge ·
       *   3 — zéro rouge mais au moins un cas NON JOUÉ (le banc n'a pas tout
       *       vérifié). Codes repris de `banc-brosses` et `banc-boucle-ronde`,
       *       qui les portaient déjà chacun de leur côté.
       * `vert` reste ce qu'il était (aucun des bancs qui l'utilisent pour leur
       * `process.exitCode` ne change de comportement tant qu'il ne déclare pas
       * de non-joué), mais il ne suffit plus à écrire la dernière ligne : un
       * banc VERT avec des non-joués sort en 3, et annoncer « ✓ vert » y serait
       * le mensonge que ce pied vient justement de cesser de dire.
       */
      const code = !vert ? 1 : nonJoues > 0 ? 3 : 0
      const raison = sansCP
        ? `  ⚠ AUCUNE CONTRE-PREUVE — ce banc ne prouve rien (leçon n°95)`
        : cpRatee > 0
          ? `  ⚠ BANC COMPLAISANT : ${cpRatee} sabotage(s) non détecté(s)`
          : ko > 0
            ? `  ✗ ${ko} cas en échec`
            : detteSoldee > 0
              ? `  ✗ ROUGE — ${detteSoldee} dette(s) soldée(s) à reclasser`
              : `  ✗ ROUGE — raison non nommée par ce pied (voir le verdict rendu)`
      const tete = `\n══ ${titre} ══`
      const pied = [
        `  ── ${ok} OK · ${ko} KO · ${cp} contre-preuve(s), ${cpRatee} ratée(s)` +
          (rougeConnu + detteSoldee > 0 ? ` · ${rougeConnu} rouge(s) CONNU(S)` : '') +
          (nonJoues > 0 ? ` · ${nonJoues} NON JOUÉ(S)` : ''),
        ...(detteSoldee > 0
          ? [`  ‼ ${detteSoldee} DETTE(S) SOLDÉE(S) — reclasser ces cas (retirer leur option \`dette\`)`]
          : []),
        code === 0
          ? `  ✓ vert, contre-preuves jouées`
          : code === 3
            ? `  ⊘ ${nonJoues} cas NON JOUÉ(S) — ce banc n’a PAS tout vérifié (code 3)`
            : raison,
      ].join('\n')
      return { texte: [tete, ...lignes, pied].join('\n'), vert, code, ok, ko, cp, cpRatee, rougeConnu, detteSoldee, nonJoues }
    },
  }
}

/** Joue un banc et sort avec le bon code — un banc rouge doit BLOQUER. */
export async function jouer(titre, fn) {
  const j = journal(titre)
  let boom = null
  try {
    await fn(j)
  } catch (e) {
    boom = e
    j.cas('exception', 'aucune', String(e && e.message ? e.message : e), false)
  }
  const b = j.bilan()
  console.log(b.texte)
  if (boom) console.error(boom)
  /**
   * `b.code` et non `b.vert ? 0 : 1` : identique pour tout banc qui ne déclare
   * aucun non-joué (0 vert / 1 rouge), et 3 pour celui qui en déclare — sans
   * quoi un banc incomplet sortirait en 0 après l'avoir écrit à l'écran.
   *
   * ⚠️ **LE PIRE VERDICT GAGNE, et c'est un correctif (T10, API interne).**
   * L'affectation était NUE : dans un fichier qui ouvre deux fois (`banc-api`
   * en a deux, un par base de persistance), le SECOND `jouer` écrasait le
   * verdict du premier. Un rouge suivi d'un vert sortait donc en 0 — le banc
   * l'écrivait à l'écran et le processus disait « tout va bien », ce qui est
   * exactement le vert-qui-ment de la leçon n°109, à l'échelle du fichier.
   *
   * L'ordre de gravité n'est PAS l'ordre des nombres : 1 (rouge) prime sur
   * 3 (incomplet), qui prime sur 0. Un `Math.max` aurait fait sortir 3 un banc
   * rouge, donc dégradé un échec en avertissement.
   */
  const gravite = (c) => (c === 1 ? 2 : c === 3 ? 1 : 0)
  if (gravite(b.code) > gravite(process.exitCode ?? 0)) process.exitCode = b.code
  return b
}
