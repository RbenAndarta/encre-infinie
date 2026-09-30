/**
 * BANC DE LA GOMME DESTRUCTIVE (découpe T7) — « effacé donc effacé ».
 *
 * ═══ CE QU'IL MESURE, ET AVEC QUOI ═══
 *
 * ⚠️ **UNE GOMME DESTRUCTIVE ET UNE BANDE DE PROFONDEUR RENDENT LA MÊME IMAGE.**
 * C'est la propriété qui rend cette tranche tenable — et c'est aussi ce qui rend
 * son succès INVISIBLE. Un banc qui ne regarderait que l'écran ne saurait pas
 * dire lequel des deux mécanismes a tourné. Il en faut donc TROIS, et aucun
 * n'est déductible d'un autre :
 *  - le **DOCUMENT** (`strokes`, `galerieDoc().empreinte`) — reste-t-il une
 *    bande ? l'undo rend-il le même document au bit ?
 *  - le **BILAN** (`__encre.gomme()`) — la matérialisation a-t-elle tourné, et
 *    sinon POURQUOI ? Sans lui, un build où T7 serait mort passerait tous les
 *    cas d'image (c'est le piège de `f9b7305`) ;
 *  - le **PIXEL**, par l'EXPORT et jamais par l'écran.
 *
 * ⚠️ **L'INSTRUMENT DE PIXEL EST L'EXPORT** (`exporter({cadre:'vue'})`), pas
 * `extract.pixels` sur le stage, et ce n'est pas un détail de goût. L'outil
 * gomme reste sélectionné après le geste et son **anneau de curseur** est
 * dessiné à l'écran : un relevé d'écran le compte comme de l'encre. Mesuré
 * pendant l'écriture de cette tranche — **+284 px après un ⌘Z**, localisés sous
 * le trait sur le passage de la gomme, et attribués à tort au correctif parce
 * que les Ciseaux (qui n'ont pas d'anneau) rendaient Δ 0. L'export rend le
 * DOCUMENT : ni curseur, ni fondu, ni teinte de sélection.
 *
 * ═══ LE TEST DE REDA, ET SON TÉMOIN ═══
 *
 * « Déposer une sélection sur une zone anciennement gommée. » Avant T7 la zone
 * est PIÉGÉE — la bande est vivante et mord tout trait plus ancien qui passe
 * dessous, où qu'il aille. Après T7 elle est VIDE. Le cas mesure l'encre APRÈS
 * le dépôt : sur le build d'avant elle reste creuse, sur celui-ci elle se
 * remplit. **C'est LE geste que Reda refera.**
 */

import { frame, geste, jouer, ouvrir, relacher, segment } from './harnais.mjs'
import { recharger, choisirOutil, reglerTaille, verrouEpaisseur, etat, obstacle, contour } from './pilote.mjs'

/* ─────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────── */

/** ⚠️ `?seed=N` avec N ≥ 1 COUPE la persistance. */
const SEMIS = '?seed=1'
/** Le PINCEAU (opaque) — la découpe transverse épargne le translucide. */
const TAILLE = 32
/** La gomme, plus large que le trait : sa morsure doit le traverser. */
const GOMME = 40
/** Tolérance de couleur du relevé, en niveaux par canal — celle de la garde T5. */
const TOL = 40
/** La fenêtre de comptage, en px écran. */
const FEN = [300, 330, 1050, 640]
/**
 * L'ÉCART TOLÉRÉ entre les deux mécanismes, en fraction de l'encre de la scène.
 * ANNONCÉ AVANT LA MESURE : **1 %**. La source du chiffre : le contour de bande
 * est une approximation de corde dont l'auto-test (`__encre.bandeTest()`) borne
 * l'écart à un liseré — un ordre de grandeur en dessous. 1 % laisse de la place
 * à la rastérisation sans laisser passer une différence de FORME.
 */
const EQUIV_MAX = 0.01
/**
 * LE BUDGET DU RELÂCHÉ, en ms, ANNONCÉ AVANT LA MESURE — pour une RAFALE de
 * 20 traits mordus d'un seul geste. **50 ms.**
 *
 * D'où vient le chiffre : le relâché est le seul instant où l'utilisateur
 * attend, et le lasso — qui fait le même travail de découpe sur davantage de
 * traits — se donne 100 et 120 ms dans ses propres bancs. La gomme mord moins
 * large qu'un lasso n'enferme, donc la moitié de sa borne est un plafond
 * exigeant et non un plancher confortable. Le chiffre vient du bilan du MOTEUR
 * (`__encre.gomme().ms`), jamais du temps mural du banc, qui contient ses
 * propres attentes de frames et ne dirait rien.
 */
const BUDGET_MS = 50
/** La rafale : autant de traits parallèles qu'un seul coup de gomme traverse. */
const RAFALE = 20
/**
 * LA GOMME FINE du constat de Reda (14/09) — **12 px**. Elle doit tenir ENTRE
 * les deux pas d'échantillonnage que le cas exerce : ~47 px sur un tracé à 12
 * subdivisions, ~2,5 px sur un tracé à 220. C'est sa seule contrainte, et TROIS
 * prémisses la VÉRIFIENT au lieu de la supposer — les deux pas, et surtout
 * l'existence des DEUX régimes le long d'un pas balayé, que seul le moteur peut
 * dire. Un pas qui aurait bougé, par un lissage ou une simplification, rendrait
 * le cas muet sans le dire.
 */
const GOMME_FINE = 12
/**
 * L'ÉCART TOLÉRÉ, en px, entre les deux entailles : celle que la BANDE creuse
 * (geste refusé, pas large) et celle que la DÉCOUPE creuse sur le même trait
 * échantillonné serré. **4 px**, ANNONCÉ AVANT LA MESURE.
 *
 * Sa source : le tranchage net recule son plan d'environ 0,7 px écran à chaque
 * bout (`eps`, bloc `netCut` de `tessellate.ts`), soit ~1,4 px d'écart
 * STRUCTUREL entre les deux mécanismes, plus la rastérisation. 4 px laisse cette
 * place sans laisser passer le défaut visé, qui vaut la LARGEUR ENTIÈRE de la
 * gomme — 12 px d'entaille contre 0.
 */
const ENTAILLE_ECART = 4

/* ─────────────────────────────── outillage ─────────────────────────────── */

/**
 * LA FENÊTRE DE L'ENCOCHE — le carré que la gomme a creusé, et RIEN d'autre.
 *
 * ⚠️ C'est la fenêtre qui rend le test de Reda décidable, et ma première version
 * ne l'avait pas : je comparais l'encre TOTALE avant et après le dépôt. Or
 * déposer un trait SUR un autre les superpose, donc l'encre totale BAISSE — sur
 * les deux builds, et de la même façon. Le cas était rouge sur le correctif qui
 * marche. Ce qu'il faut regarder est LOCAL : l'encoche se remplit-elle ?
 */
const FEN_ENCOCHE = [660, 395, 745, 448]

/** L'encre du DOCUMENT et l'empreinte de sa FORME, par l'export. */
const releve = (page, hex, fen = FEN) =>
  page.evaluate(
    async ([f, h, tol]) => {
      const E = window.__encre
      const b = await E.exporter({ cadre: 'vue', telecharger: false })
      if (!b.ok) return { erreur: `export refusé : ${b.refus}` }
      const v = parseInt(h.replace('#', ''), 16)
      const enc = [(v >> 16) & 255, (v >> 8) & 255, v & 255]
      const plein = (p) =>
        p !== null && Math.max(Math.abs(p[0] - enc[0]), Math.abs(p[1] - enc[1]), Math.abs(p[2] - enc[2])) <= tol
      let n = 0
      let sig = 2166136261
      for (let y = f[1]; y <= f[3]; y++) {
        for (let x = f[0]; x <= f[2]; x++) {
          if (plein(E.exportPixel(x, y))) {
            n++
            sig ^= x
            sig = Math.imul(sig, 16777619)
            sig ^= y
            sig = Math.imul(sig, 16777619)
          }
        }
      }
      return { n, sig: (sig >>> 0).toString(16) }
    },
    [fen, hex, TOL],
  )

/**
 * LA GRILLE D'ENCRE d'une fenêtre, par l'EXPORT — `1` de l'encre, `0` du papier,
 * indexée en px ÉCRAN comme `releve`.
 *
 * ⚠️ `releve` COMPTE ; celle-ci laisse MESURER UNE FORME, et les deux ne
 * répondent pas à la même question (leçon n°122 : quand le défaut possible est
 * une forme, un scalaire de couleur ne peut pas le voir — le profil de luminance
 * disait « pas d'assombrissement » pendant que la gomme découpait le surligneur).
 * Même instrument, même prédicat, même tolérance : seule la RESTITUTION change.
 */
const grille = async (page, hex, fen) => {
  const g = await page.evaluate(
    async ([f, h, tol]) => {
      const E = window.__encre
      const b = await E.exporter({ cadre: 'vue', telecharger: false })
      if (!b.ok) return { erreur: `export refusé : ${b.refus}` }
      const v = parseInt(h.replace('#', ''), 16)
      const enc = [(v >> 16) & 255, (v >> 8) & 255, v & 255]
      const out = []
      for (let y = f[1]; y <= f[3]; y++) {
        const l = []
        for (let x = f[0]; x <= f[2]; x++) {
          const p = E.exportPixel(x, y)
          l.push(
            p !== null &&
              Math.max(Math.abs(p[0] - enc[0]), Math.abs(p[1] - enc[1]), Math.abs(p[2] - enc[2])) <= tol
              ? 1
              : 0,
          )
        }
        out.push(l)
      }
      return { out, fen: f }
    },
    [fen, hex, TOL],
  )
  // Un export refusé LÈVE ici, avec sa cause : plus bas, il ne laisserait qu'un
  // `undefined` que les mesures de forme transformeraient en NaN silencieux.
  if (g.erreur) throw new Error(`grille : ${g.erreur}`)
  return g
}

/**
 * LA FENÊTRE RELEVÉE À L'ÉCRAN, rendue comme `grille` — l'UNIQUE mesure de ce
 * banc qui ne passe pas par l'export, et la seule qui ne PEUT pas y passer.
 *
 * ⚠️ L'APERÇU D'UN COUP DE GOMME N'EST PAS AU DOCUMENT. `liveEraseMesh` vit le
 * temps du geste, dans la composition ; `exporter({cadre:'vue'})` rend le
 * DOCUMENT. Lui demander ce que l'aperçu creuse ne rendrait pas une mesure
 * fausse — il rendrait une mesure VIDE.
 *
 * ⚠️ ET CE N'EST PAS NON PLUS `extract.pixels`, QUE TOUT LE RESTE DU DÉPÔT
 * EMPLOIE POUR « L'ÉCRAN » — c'est MESURÉ, pas supposé. Pendant le geste, sur la
 * ligne de la gomme, `extract.pixels` sur le stage rend **55 px d'encre continue
 * moins un trou de 2 px**, quand la capture rend **52 px de papier** au même
 * instant et au même endroit. La raison est connue du dépôt : l'aperçu de gomme
 * creuse par le TAMPON DE PROFONDEUR, et `extract` re-rend la scène dans une
 * cible temporaire qui n'en a pas — c'est la famille du B40, « le coupable est le
 * FBO d'export sans depth ». On lit donc la CAPTURE, c'est-à-dire ce que Reda
 * voit, décodée dans la page comme le fait `banc-qs-modificateurs`.
 *
 * ⚠️ CE QU'ON LUI DEMANDE EST UNE PRÉSENCE OU UNE SURFACE, JAMAIS UN COMPTE FIN
 * — et c'est la raison pour laquelle la capture est acceptable ICI et nulle part
 * ailleurs dans ce banc. L'anneau du curseur de gomme y est dessiné (c'est le
 * +284 px du doc-comment en tête) : il ne peut qu'ÉLARGIR une plage de papier,
 * jamais en créer une plus large que son propre DIAMÈTRE. Le seuil du cas qui
 * l'emploie se pose donc au-dessus de ce diamètre (`entailleLigne`), ou en
 * FRACTION de ce que l'aperçu promet, calibrée sur des positions dont on sait
 * déjà qu'elles sont fidèles (`encreEcran`, bloc 5bis-G).
 *
 * La restitution est celle de `grille` — un `0`/`1` par px, indexé en px ÉCRAN —
 * donc `entailleLigne` comme `encreEcran` s'y appliquent sans savoir d'où vient
 * l'image.
 */
const ecran = async (page, hex, fen) => {
  const w = fen[2] - fen[0] + 1
  const h = fen[3] - fen[1] + 1
  const buf = await page.screenshot({ type: 'png', clip: { x: fen[0], y: fen[1], width: w, height: h } })
  return page.evaluate(
    async ([b64, f, larg, haut, hx, tol]) => {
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
      // La capture peut être en 2× (DPR) : on rend UN point par px ÉCRAN, en
      // lisant le pixel d'image correspondant — le contrat de `grille`.
      const k = cv.width / larg
      const out = []
      for (let y = 0; y < haut; y++) {
        const ligne = Math.min(cv.height - 1, Math.round(y * k))
        const l = []
        for (let x = 0; x < larg; x++) {
          const i = (ligne * cv.width + Math.min(cv.width - 1, Math.round(x * k))) * 4
          let m = 0
          for (let c = 0; c < 3; c++) m = Math.max(m, Math.abs(d[i + c] - enc[c]))
          l.push(m <= tol ? 1 : 0)
        }
        out.push(l)
      }
      return { out, fen: f }
    },
    [buf.toString('base64'), fen, w, h, hex, TOL],
  )
}

/** LA LIGNE `y` À L'ÉCRAN — `ecran` sur une fenêtre d'UNE ligne, pas une seconde
 * définition (leçon n°94 : le jumeau ne se signale pas quand on l'écrit). */
const ligneEcran = (page, hex, fen, y) => ecran(page, hex, [fen[0], y, fen[2], y])

/** L'ENCRE d'une grille — la somme de ses `1`. Elle vaut pour `grille` (le
 * document, par l'export) comme pour `ecran` (ce que Reda VOIT) : la lecture est
 * séparée de l'instrument, comme `entailleLigne` juste en dessous. */
const encreEcran = (g) => g.out.reduce((n, l) => n + l.reduce((a, b) => a + b, 0), 0)

/**
 * LA LARGEUR DE L'ENTAILLE sur la ligne `y` — la plus longue plage SANS encre,
 * en px. **`0` = le trait est CONTINU**, c'est-à-dire que rien n'a été ouvert :
 * c'est exactement le symptôme de Reda, et c'est pour ça que la grandeur est une
 * largeur et pas une quantité d'encre (une quantité ne distingue pas « l'entaille
 * s'est refermée » de « le trait a un peu maigri »).
 */
function entailleLigne(g, y) {
  const l = g.out[y - g.fen[1]]
  if (l === undefined) return -1
  let best = 0
  let cur = 0
  for (const v of l) {
    if (v === 1) cur = 0
    else {
      cur++
      if (cur > best) best = cur
    }
  }
  return best
}

/**
 * LA LARGEUR DE L'ENTAILLE QUI CONTIENT LA COLONNE `x`, sur la ligne `y`, en px.
 * **`0` = il y a de l'encre EN `x`** — donc rien n'est ouvert là ; `-1` = la
 * colonne est hors de la fenêtre relevée, et l'instrument le DIT au lieu de
 * rendre un 0 qu'on lirait comme un trait continu.
 *
 * ⚠️ POURQUOI ELLE EXISTE À CÔTÉ DE `entailleLigne`, QUI SEMBLE Y RÉPONDRE.
 * `entailleLigne` rend la PLUS LONGUE plage de papier de la ligne. Sur un geste
 * qui croise le même trait DEUX fois, un croisement ouvert et l'autre refermé,
 * elle rend la largeur de l'OUVERT : le croisement refermé — le défaut qu'on
 * traque — lui est rigoureusement invisible. Ici on demande l'entaille D'UN
 * croisement, nommé par son abscisse.
 */
function entailleA(g, y, x) {
  const l = g.out[y - g.fen[1]]
  const i = x - g.fen[0]
  if (l === undefined || l[i] === undefined) return -1
  if (l[i] === 1) return 0
  let a = i
  let b = i
  while (a - 1 >= 0 && l[a - 1] === 0) a--
  while (b + 1 < l.length && l[b + 1] === 0) b++
  return b - a + 1
}

/** L'ÉPAISSEUR du trait dans la colonne `x` — la plus longue plage AVEC encre. */
function epaisseurColonne(g, x) {
  const i = x - g.fen[0]
  let best = 0
  let cur = 0
  for (const l of g.out) {
    if (l[i] === 1) {
      cur++
      if (cur > best) best = cur
    } else cur = 0
  }
  return best
}

/**
 * LE PAS D'ÉCHANTILLONNAGE du dernier trait posé, en px de dessin — la grandeur
 * qui DÉCIDE du refus « bande plus fine que le pas du trait ». Lue sur le
 * DOCUMENT : un banc qui la supposerait depuis le nombre de subdivisions du
 * geste mesurerait son propre pilote, pas le moteur (le lissage `streamline`
 * déplace les points).
 */
const pasDuTrait = (page) =>
  page.evaluate(() => {
    const v = window.__encre.strokes.filter((s) => !s.deleted && !s.erase)
    const s = v[v.length - 1]
    const n = s.points.length / 3
    const d = []
    for (let i = 1; i < n; i++) {
      d.push(Math.hypot(s.points[i * 3] - s.points[(i - 1) * 3], s.points[i * 3 + 1] - s.points[(i - 1) * 3 + 1]))
    }
    d.sort((a, b) => a - b)
    return { n, median: +d[Math.floor(d.length / 2)].toFixed(2) }
  })

/** Le bilan de la gomme, TOLÉRANT À SON ABSENCE — ce banc doit pouvoir se jouer
 * sur le build d'AVANT T7 (c'est l'A/B qui prouve que la tranche corrige
 * quelque chose), et un `TypeError` y remplacerait la mesure par une exception
 * qui ne dit rien. `sondeAbsente` est une MESURE, et elle se nomme. */
const bilan = (page) =>
  page.evaluate(() =>
    typeof window.__encre.gomme === 'function' ? window.__encre.gomme() : { sondeAbsente: true },
  )

const doc = (page) =>
  page.evaluate(() => ({
    vivants: window.__encre.strokes.filter((s) => !s.deleted).length,
    bandes: window.__encre.strokes.filter((s) => !s.deleted && s.erase).length,
    bakes: window.__encre.strokes.filter((s) => !s.deleted && s.brush.bakedRadius === true).length,
    empreinte: window.__encre.galerieDoc().empreinte,
  }))

/** La couleur du trait, LUE sur le DOCUMENT — le seuil du relevé s'y rapporte,
 * donc elle ne peut pas venir d'une constante de thème. */
const couleur = (page) =>
  page.evaluate(() => {
    const v = window.__encre.strokes.filter((s) => !s.deleted && !s.erase && s.points.length > 30)
    const s = v.reduce((a, b) => (b.points.length > a.points.length ? b : a), v[0])
    return `#${(s.color >>> 0).toString(16).padStart(6, '0')}`
  })

/** Des MILLISECONDES RÉELLES, pas des frames : le fondu d'apparition est une
 * horloge murale (leçon n°47), et un relevé pris trop tôt compte moins d'encre
 * que le document n'en porte. */
const reposer = async (page, ms = 600) => {
  await page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
  await frame(page, 6)
}

/**
 * UN TRAIT. `subdiv` est EXPLICITE et vaut 24 par défaut — même précaution que
 * la `taille` de `gommer` : c'est le paramètre qui fixe le PAS d'échantillonnage
 * du tracé, et le pas décide d'un refus de la gomme. Le passer en 7ᵉ valeur
 * silencieuse à une fonction qui en prend six est l'erreur que `gommer` porte
 * déjà en commentaire.
 */
async function tracer(page, cdp, x0, y0, x1, y1, subdiv = 24) {
  const pts = segment(x0, y0, x1, y1, subdiv, 0.9)
  const g = await obstacle(page, pts)
  if (g !== null) throw new Error(`le trait ne va pas au canvas : ${g}`)
  await geste(cdp, pts, { type: 'pen' })
  await reposer(page, 400)
}

/**
 * UN COUP DE GOMME. `taille` est EXPLICITE et vaut `GOMME` par défaut.
 *
 * ⚠️ Elle ne l'était pas : un appel passait une 7ᵉ valeur à une fonction qui en
 * prenait six, **ignorée en silence** — le cas du budget croyait gommer à 200 et
 * gommait à 40. Il passait quand même (la planche dense en donne assez), mais il
 * ne mesurait pas ce qu'il annonçait.
 */
async function gommer(page, cdp, x0, y0, x1, y1, taille = GOMME) {
  await choisirOutil(page, 'gomme')
  await reglerTaille(page, taille)
  const pts = segment(x0, y0, x1, y1, 20, 0.9)
  const g = await obstacle(page, pts)
  if (g !== null) throw new Error(`la gomme ne va pas au canvas : ${g}`)
  await geste(cdp, pts, { type: 'pen' })
  await reposer(page)
}

/** La scène de base : un trait horizontal opaque, prêt à être gommé. */
async function planter(page, cdp, y = 420) {
  await recharger(page, { query: SEMIS })
  await choisirOutil(page, 'pinceau')
  const taille = await reglerTaille(page, TAILLE)
  const verrou = await verrouEpaisseur(page, false)
  await tracer(page, cdp, 420, y, 980, y)
  return { taille, verrou, ...(await etat(page)) }
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC DE LA GOMME DESTRUCTIVE (T7) — effacé donc effacé', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: SEMIS, w: 1280, h: 800 })

  try {
    /* ══ 1. LA GOMME DÉCOUPE, ET NE LAISSE AUCUNE BANDE ══ */
    let avant = null
    let apres = null
    let bil = null
    /**
     * L'EMPREINTE DU DOCUMENT AVANT LA GOMME — c'est ELLE que ⌘Z doit rendre.
     *
     * ⚠️ Ce cas comparait l'empreinte d'APRÈS la gomme à celle d'après l'undo :
     * deux documents qui DOIVENT différer, sous un titre qui affirmait le bit,
     * et une assertion qui ne regardait que `bakes === 0 && bandes === 0`. Il
     * était **vert à vie** — un undo restaurant un document FAUX (géométrie
     * altérée, ordre changé) l'aurait passé. L'empreinte juste existait pourtant
     * quinze lignes plus haut. Motif n°116 au sens strict : le titre disait plus
     * que le cas ne mesurait, dans l'artefact durable.
     */
    let empAvantGomme = ''
    /** Les bandes AU MOMENT DU CAS 1, capturées — et pas relues à la fin.
     * Le cas 6 laisse délibérément une bande vivante au document ; une
     * contre-preuve qui relirait l'état courant deviendrait complaisante sans
     * qu'aucun code de production n'ait changé. Une contre-preuve doit porter
     * sur la mesure qu'elle conteste, pas sur l'état du monde à l'instant où on
     * la formule. */
    let bandesCas1 = -1
    {
      const dep = await planter(page, cdp)
      j.cas(
        'prémisse · un trait épais et OPAQUE, verrou ÉTEINT, aucune bande au départ',
        `taille ${TAILLE}, verrou false, 2 traits, 0 bande`,
        `taille ${dep.taille} · verrou ${dep.verrou} · traits ${dep.traits} · bandes ${(await doc(page)).bandes}`,
        dep.taille === TAILLE && dep.verrou === false && dep.traits === 2,
      )
      const hex = await couleur(page)
      avant = await releve(page, hex)
      const d0 = await doc(page)
      empAvantGomme = d0.empreinte
      await gommer(page, cdp, 700, 340, 700, 500)
      apres = await releve(page, hex)
      bil = await bilan(page)
      const d1 = await doc(page)
      bandesCas1 = d1.bandes
      j.cas(
        'la gomme RETIRE de l’encre pour de bon',
        'au moins 5 % de l’encre de la scène en moins',
        `${avant.n} → ${apres.n} px (−${avant.n - apres.n}, −${((100 * (avant.n - apres.n)) / avant.n).toFixed(2)} %)`,
        avant.n > 0 && (avant.n - apres.n) / avant.n >= 0.05,
      )
      // ⚠️ LE CAS QUI SÉPARE LES DEUX MÉCANISMES. L'image ne le dirait pas.
      j.cas(
        'et elle ne laisse AUCUNE BANDE au document — le trait est DÉCOUPÉ',
        '0 bande de gomme, et des morceaux bakés à la place',
        `bandes ${d1.bandes} · bakés ${d1.bakes} · vivants ${d0.vivants} → ${d1.vivants}`,
        d1.bandes === 0 && d1.bakes >= 2,
      )
      j.cas(
        'le bilan le DIT, et sans lui l’écran ne pourrait pas répondre',
        'materialisee true, aucun refus, au moins une coupe',
        JSON.stringify(bil),
        bil.materialisee === true && bil.refus === null && bil.coupes >= 1,
      )
    }

    /* ══ 2. ⌘Z REND TOUT — au DOCUMENT et au PIXEL ══ */
    {
      const hex = await couleur(page)
      await page.keyboard.down('Meta')
      await page.keyboard.press('z')
      await page.keyboard.up('Meta')
      await reposer(page)
      const r = await releve(page, hex)
      const d = await doc(page)
      j.cas(
        '⌘Z rend le DOCUMENT au bit — un seul pas pour tout le geste',
        'l’empreinte du document redevient CELLE D’AVANT LA GOMME, et plus aucun morceau baké',
        `${empAvantGomme} → ${d.empreinte} · bakés ${d.bakes} · bandes ${d.bandes}`,
        d.empreinte === empAvantGomme && d.bakes === 0 && d.bandes === 0,
      )
      j.cas(
        '…et l’image redevient la MÊME, au pixel',
        'même empreinte de forme qu’avant la gomme',
        `${avant.sig} → ${r.sig} (encre ${avant.n} → ${r.n})`,
        r.sig === avant.sig,
      )
    }

    /* ══ 3. LE TEST DE REDA — déposer sur une zone gommée ══ */
    let deposee = 0
    {
      await recharger(page, { query: SEMIS })
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, TAILLE)
      await verrouEpaisseur(page, false)
      await tracer(page, cdp, 420, 420, 980, 420) // celui qu’on gomme
      await tracer(page, cdp, 420, 600, 980, 600) // celui qu’on déposera dessus
      const hex = await couleur(page)
      await gommer(page, cdp, 700, 340, 700, 500)
      const apG = await releve(page, hex)
      const encocheVide = await releve(page, hex, FEN_ENCOCHE)
      await choisirOutil(page, 'selection')
      const poly = [[380, 560], [1020, 560], [1020, 650], [380, 650], [380, 560]]
      const lp = contour(poly, 14)
      const g = await obstacle(page, lp)
      if (g !== null) throw new Error(`le lasso ne va pas au canvas : ${g}`)
      await geste(cdp, lp, { type: 'pen' })
      await reposer(page, 400)
      const sel = await etat(page)
      j.cas(
        'prémisse · le second trait est bien SÉLECTIONNÉ avant d’être déposé',
        'au moins 1 trait dans la sélection',
        `sélection ${sel.selection}`,
        sel.selection >= 1,
      )
      const drag = segment(700, 600, 700, 420, 20, 0.7)
      const g2 = await obstacle(page, drag)
      if (g2 !== null) throw new Error(`le glissement ne va pas au canvas : ${g2}`)
      await geste(cdp, drag, { type: 'pen' })
      await reposer(page)
      await page.keyboard.press('Escape')
      await reposer(page, 400)
      const fin = await releve(page, hex, FEN_ENCOCHE)
      deposee = fin.n - encocheVide.n
      // ⚠️ LE GESTE DE REDA, mesuré DANS L'ENCOCHE. Sur le build d’avant, la
      // bande est vivante et MORD le trait qui arrive : l’encoche reste creuse.
      j.cas(
        'LE TEST DE REDA · déposer sur une zone gommée ne MORD PLUS — la zone est vide, pas piégée',
        'l’encre DANS L’ENCOCHE remonte d’au moins 1 000 px après le dépôt',
        `encoche : ${encocheVide.n} px après la gomme → ${fin.n} px après le dépôt (+${deposee}) · bandes ${(await doc(page)).bandes}`,
        deposee >= 1000,
      )
    }

    /* ══ 4. LES TROIS REFUS — chacun garde la BANDE, et chacun DIT sa cause ══ */
    {
      // ⚠️ CES TROIS CHEMINS SONT CEUX DE LA PRODUCTION D'AUJOURD'HUI, pas des
      // replis inventés (leçon n°58) : tout document `?legacy=1` et tout trait à
      // épaisseur verrouillée y passent. Un banc qui ne les exercerait pas
      // laisserait la moitié du diff non couverte.
      await recharger(page, { query: SEMIS })
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, TAILLE)
      await verrouEpaisseur(page, true)
      await tracer(page, cdp, 500, 420, 900, 420)
      await gommer(page, cdp, 700, 340, 700, 500)
      const bLock = await bilan(page)
      const dLock = await doc(page)
      j.cas(
        'refus 1 · un trait à ÉPAISSEUR VERROUILLÉE garde la BANDE, et le refus se nomme',
        'materialisee false, refus « épaisseur verrouillée », une bande au document',
        `${JSON.stringify(bLock)} · bandes ${dLock.bandes}`,
        bLock.materialisee === false && bLock.refus === 'épaisseur verrouillée' && dLock.bandes === 1,
      )

      await recharger(page, { query: `${SEMIS}&legacy=1` })
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, TAILLE)
      await verrouEpaisseur(page, false)
      await tracer(page, cdp, 500, 420, 900, 420)
      await gommer(page, cdp, 700, 340, 700, 500)
      const bLeg = await bilan(page)
      const dLeg = await doc(page)
      j.cas(
        'refus 2 · en `?legacy=1` la gomme RESTE une bande — pas de champ, pas de découpe',
        'materialisee false, refus « legacy », une bande au document',
        `${JSON.stringify(bLeg)} · bandes ${dLeg.bandes}`,
        bLeg.materialisee === false && bLeg.refus === 'legacy' && dLeg.bandes === 1,
      )

      /**
       * ⚠️ REFUS 3 — L'ENCRE TRANSLUCIDE, et c'est une CAPTURE qui l'a imposé.
       *
       * Sans ce refus, la gomme COUPE le surligneur — la mesure de luminance ne
       * le voit pas (min 46 avant, min 46 après : aucun assombrissement) mais
       * l'image le montre : la découpe laisse un bout BOMBÉ d'un côté et CREUSÉ
       * de l'autre, là où la bande laisse des bords DROITS. C'est le mur n°4
       * (`netCut` est conditionné à `alpha >= 1`), et la lame le refuse déjà.
       *
       * Le refus porte sur le GESTE ENTIER : épargner le seul surligneur le
       * laisserait INTACT sous une gomme qui vient de passer dessus.
       */
      await recharger(page, { query: SEMIS })
      await choisirOutil(page, 'surligneur')
      await reglerTaille(page, GOMME)
      await verrouEpaisseur(page, false)
      const ptsS = segment(420, 420, 980, 420, 24, 0.9)
      const gS = await obstacle(page, ptsS)
      if (gS !== null) throw new Error(`le surligneur ne va pas au canvas : ${gS}`)
      await geste(cdp, ptsS, { type: 'pen' })
      await reposer(page, 400)
      const alphas = await page.evaluate(() =>
        window.__encre.strokes.filter((z) => !z.deleted).map((z) => z.alpha),
      )
      j.cas(
        'prémisse · le trait posé est bien TRANSLUCIDE',
        'au moins un trait d’alpha < 1 au document',
        `alphas ${JSON.stringify(alphas)}`,
        alphas.some((a) => a < 1),
      )
      await gommer(page, cdp, 700, 340, 700, 500)
      const bTr = await bilan(page)
      const dTr = await doc(page)
      j.cas(
        'refus 3 · l’encre TRANSLUCIDE garde la bande — trancher sa géométrie y ferait des bouts RONDS',
        'materialisee false, refus « translucide », une bande au document, aucun morceau baké',
        `${JSON.stringify(bTr)} · bandes ${dTr.bandes} · bakés ${dTr.bakes}`,
        bTr.materialisee === false && bTr.refus === 'translucide' && dTr.bandes === 1 && dTr.bakes === 0,
      )
    }

    /* ══ 5. LA RAFALE, ET SON COÛT ══ */
    {
      await recharger(page, { query: SEMIS })
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, TAILLE)
      await verrouEpaisseur(page, false)
      for (let k = 0; k < RAFALE; k++) {
        const y = 380 + k * 12
        const pts = segment(500, y, 900, y, 12, 0.9)
        const g = await obstacle(page, pts)
        if (g !== null) throw new Error(`le trait ${k} ne va pas au canvas : ${g}`)
        await geste(cdp, pts, { type: 'pen' })
      }
      await reposer(page)
      const d0 = await doc(page)
      await gommer(page, cdp, 700, 340, 700, 640)
      const b = await bilan(page)
      const d1 = await doc(page)
      j.cas(
        `la RAFALE · un seul geste découpe ${RAFALE} traits d’un coup`,
        `${RAFALE} traits coupés, aucune bande, deux fois plus de morceaux bakés`,
        `coupes ${b.coupes} · avales ${b.avales} · bandes ${d1.bandes} · bakés ${d1.bakes} · vivants ${d0.vivants} → ${d1.vivants}`,
        b.coupes === RAFALE && d1.bandes === 0 && d1.bakes === 2 * RAFALE,
      )
      j.cas(
        'et elle tient le BUDGET du relâché',
        `coût moteur ≤ ${BUDGET_MS} ms (le lasso se donne 100 et 120 ms pour le même travail)`,
        `${b.ms} ms pour ${b.coupes} traits`,
        typeof b.ms === 'number' && b.ms <= BUDGET_MS,
      )
    }

    /* ══ 4bis. LE REFUS SE DÉCIDE SUR LA MORSURE, PAS SUR LA BBOX ══ */
    {
      /**
       * ⚠️ UN SURLIGNEUR PROCHE NE DOIT PAS FAIRE REFUSER LE GESTE.
       *
       * Les refus par trait se décidaient sur les candidats de l'INDEX, donc sur
       * des rectangles : un translucide dont la bbox coupait celle de la gomme
       * — sans jamais être touché — forçait la bande pour tout le geste. Ce cas
       * pose exactement cette scène : un surligneur VERTICAL dont la boîte
       * traverse la ligne de la gomme, mais dont l'encre est AILLEURS.
       */
      await recharger(page, { query: SEMIS })
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, TAILLE)
      await verrouEpaisseur(page, false)
      await tracer(page, cdp, 420, 420, 700, 420) // l'opaque, sous la gomme
      /**
       * LE SURLIGNEUR EN DIAGONALE — sa BOÎTE croise celle de la gomme par un
       * coin, son ENCRE en est loin. C'est toute la construction du cas : une
       * bbox sécante ne veut pas dire une morsure, et c'est précisément ce que
       * l'ancien ordre des tests confondait.
       */
      await choisirOutil(page, 'surligneur')
      await reglerTaille(page, TAILLE)
      const ptsH = segment(600, 150, 1000, 395, 24, 0.9)
      const gH = await obstacle(page, ptsH)
      if (gH !== null) throw new Error(`le surligneur ne va pas au canvas : ${gH}`)
      await geste(cdp, ptsH, { type: 'pen' })
      await reposer(page, 400)
      // La gomme, COURTE, sur l'opaque seulement : sa boîte touche le coin bas
      // gauche de celle du surligneur, dont l'encre est à ~250 px de là.
      await gommer(page, cdp, 560, 420, 640, 420)
      const bM = await bilan(page)
      j.cas(
        'un TRANSLUCIDE proche mais NON MORDU ne fait plus refuser le geste POUR CETTE RAISON-LÀ',
        'la cause rendue n’est pas « translucide » — et moins de traits MORDUS que de candidats (arbitrage du 18/09 : la découpe n’est plus autorisée que sur une traversée PLEINE, donc ce geste garde la bande, mais pas à cause du surligneur voisin)',
        JSON.stringify(bM),
        bM.refus !== 'translucide' && bM.mordus < bM.candidats,
      )
    }

    /* ══ 5bis. MULTI-CALQUES — la portée décide, et ⌘Z rend tout ══ */
    {
      // ⚠️ LE GESTE QUE REDA FAIT TOUS LES JOURS. La portée de la gomme n'est
      // pas touchée par cette tranche (arbitrage 2) : ce cas garde qu'elle
      // continue de décider, et que l'undo rend le document AU BIT dans les deux
      // réglages — pas seulement dans le plus simple.
      await recharger(page, { query: SEMIS })
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, TAILLE)
      await verrouEpaisseur(page, false)
      await tracer(page, cdp, 420, 400, 980, 400)
      for (const y of [460, 520]) {
        await page.evaluate(() => window.__encre.stack.addLayer())
        await frame(page, 6)
        await tracer(page, cdp, 420, y, 980, y)
      }
      const nCalques = await page.evaluate(() => window.__encre.stack.count())
      j.cas(
        'prémisse · trois calques, un trait sur chacun',
        '3 calques au document',
        `calques ${nCalques}`,
        nCalques === 3,
      )
      await page.evaluate(() => window.__encre.tools.setEraserAllLayers(false))
      await frame(page, 4)
      const empActif = (await doc(page)).empreinte
      await gommer(page, cdp, 700, 360, 700, 560)
      const bActif = await bilan(page)
      j.cas(
        'portée « CALQUE ACTIF » · la gomme ne coupe QUE le calque actif',
        'exactement 1 trait coupé, alors que la bande traverse les trois',
        `coupes ${bActif.coupes} · avales ${bActif.avales} · ${bActif.ms} ms`,
        bActif.coupes === 1 && bActif.avales === 0,
      )
      await page.keyboard.down('Meta')
      await page.keyboard.press('z')
      await page.keyboard.up('Meta')
      await reposer(page)
      const empActifApres = (await doc(page)).empreinte
      j.cas(
        '…et ⌘Z rend le document AU BIT',
        'même empreinte de document qu’avant le geste',
        `${empActif} → ${empActifApres}`,
        empActif === empActifApres,
      )
      await page.evaluate(() => window.__encre.tools.setEraserAllLayers(true))
      await frame(page, 4)
      const empTous = (await doc(page)).empreinte
      await gommer(page, cdp, 760, 360, 760, 560)
      const bTous = await bilan(page)
      // ⚠️ LA POLARITÉ : sans ce cas, un build où la portée serait ignorée
      // couperait les trois dans les DEUX réglages et le cas précédent seul ne
      // le dirait pas.
      j.cas(
        'portée « TOUS CALQUES » · la gomme coupe les TROIS',
        '3 traits coupés — la portée décide, et elle décide autrement',
        `coupes ${bTous.coupes} · avales ${bTous.avales} · ${bTous.ms} ms`,
        bTous.coupes === 3 && bTous.avales === 0,
      )
      await page.keyboard.down('Meta')
      await page.keyboard.press('z')
      await page.keyboard.up('Meta')
      await reposer(page)
      j.cas(
        '…et ⌘Z rend le document AU BIT là aussi — un seul pas pour trois calques',
        'même empreinte de document qu’avant le geste',
        `${empTous} → ${(await doc(page)).empreinte}`,
        (await doc(page)).empreinte === empTous,
      )
    }

    /* ══ 5ter. LE BUDGET, EXERCÉ POUR DE VRAI ══ */
    {
      // Un refus qu'aucun cas n'atteint est un chemin en attente (leçon n°58).
      // Il faut une VRAIE planche dense : à `?seed=8000` dézoomé, une gomme
      // large passe au-dessus de centaines de traits d'un coup.
      await recharger(page, { query: '?seed=8000' })
      await reposer(page, 1500)
      await page.evaluate(() => {
        const c = window.__encre.camera
        c.zoomAtDirect(640, 400, 0.08 / c.tzoom)
      })
      await reposer(page, 1200)
      await gommer(page, cdp, 640, 200, 640, 600, 200)
      const b = await bilan(page)
      j.cas(
        'refus 4 · au-delà du BUDGET, la gomme garde la bande — et le refus CHIFFRE sa cause',
        'materialisee false, refus « budget (N > 64) » avec N le nombre réel de candidats',
        `${JSON.stringify(b)} · bandes ${(await doc(page)).bandes}`,
        b.materialisee === false &&
          typeof b.refus === 'string' &&
          // Le NOMBRE est asserté, pas seulement le préfixe : un `budget (2 > 64)`
          // absurde passerait un `startsWith` et dirait n'importe quoi à qui le lit.
          /^budget \((\d+) > 64\)$/.test(b.refus) &&
          Number(/^budget \((\d+)/.exec(b.refus)[1]) > 64 &&
          (await doc(page)).bandes >= 1,
      )
    }

    /* ══ 5quater. LA SYMÉTRIE — refus 5, et le miroir doit VRAIMENT s'effacer ══ */
    {
      /**
       * ⚠️ LE REFUS QUE LA GARDE D'INTÉGRITÉ A TROUVÉ AU FLUX DE CONTRÔLE.
       *
       * Sous un guide de symétrie, l'aperçu montre le miroir en train de
       * s'effacer. Sans ce refus, le chemin de succès sortait AVANT la ligne qui
       * matérialise les répliques : **l'encre du côté miroir réapparaissait au
       * relâché**, en silence, `materialisee: true`. La moitié d'un geste
       * destructif, perdue sans un mot.
       *
       * DEUX CAS, ET C'EST UNE POLARITÉ (n°117) : le refus se nomme, ET le
       * miroir s'efface pour de bon (par la bande). Sans le second, un build qui
       * refuserait sans rien effacer passerait le premier.
       */
      await recharger(page, { query: SEMIS })
      // Symétrie VERTICALE, axe au milieu du canevas.
      /**
       * ⚠️ LE CENTRE DU GUIDE EST EN COORDONNÉES MONDE, pas écran. Posé à
       * `{x: 640, y: 400}` littéral, l'axe tombait loin à droite et la réplique
       * naissait HORS DE LA VUE : la fenêtre de mesure rendait 0 px des deux
       * côtés, et le cas ne pouvait rien dire. On demande donc à la caméra où se
       * trouve le milieu de l'écran, et on y pose l'axe.
       */
      await page.evaluate(() => {
        const [wx, wy] = window.__encre.camera.screenToWorld(640, 400)
        window.__encre.guidesOps.mode('symetrie', { x: wx, y: wy })
        window.__encre.guidesOps.sym('v')
      })
      await frame(page, 8)
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, TAILLE)
      await verrouEpaisseur(page, false)
      // Un trait À GAUCHE de l'axe : la symétrie en pose un jumeau à droite.
      await tracer(page, cdp, 300, 420, 580, 420)
      const dSym = await doc(page)
      j.cas(
        'prémisse · la symétrie a bien posé un trait MIROIR',
        'au moins 2 traits de plus qu’un tracé simple (l’original et sa réplique)',
        `traits vivants ${dSym.vivants}`,
        dSym.vivants >= 3,
      )
      const hexS = await couleur(page)
      /**
       * LA FENÊTRE DU MIROIR, CALCULÉE SUR LE TRAIT MIROIR RÉEL — pas posée au
       * jugé. Ma première version la plaçait par symétrie supposée autour de
       * l'axe et mesurait **0 px des deux côtés** : la fenêtre ne contenait rien,
       * donc le cas ne pouvait rien dire. On demande donc au DOCUMENT où la
       * réplique se trouve, et on cadre dessus.
       */
      const FEN_MIROIR = await page.evaluate(() => {
        const E = window.__encre
        const c = E.camera
        const v = E.strokes.filter((z) => !z.deleted && !z.erase && z.points.length > 30)
        // La réplique est le trait le plus À DROITE : l'original a été tracé à
        // gauche de l'axe.
        const sx = (z) => c.worldToScreenX(z.wx0, z.wy0)
        const rep = v.reduce((a, b) => (sx(b) > sx(a) ? b : a), v[0])
        const x0 = Math.min(c.worldToScreenX(rep.wx0, rep.wy0), c.worldToScreenX(rep.wx1, rep.wy1))
        const x1 = Math.max(c.worldToScreenX(rep.wx0, rep.wy0), c.worldToScreenX(rep.wx1, rep.wy1))
        const y0 = Math.min(c.worldToScreenY(rep.wx0, rep.wy0), c.worldToScreenY(rep.wx1, rep.wy1))
        const y1 = Math.max(c.worldToScreenY(rep.wx0, rep.wy0), c.worldToScreenY(rep.wx1, rep.wy1))
        return [Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1)]
      })
      const miroirAvant = await releve(page, hexS, FEN_MIROIR)
      // ⚠️ SANS CETTE PRÉMISSE, une fenêtre vide rendrait « 0 → 0 » et le cas
      // suivant serait vert ou rouge pour une raison qui n'est pas la sienne.
      j.cas(
        'prémisse · la fenêtre du miroir contient bien de l’encre AVANT la gomme',
        'au moins 1 000 px d’encre miroir à mesurer',
        `fenêtre ${JSON.stringify(FEN_MIROIR)} · ${miroirAvant.n} px`,
        miroirAvant.n >= 1000,
      )
      // On gomme LE TRAIT DE GAUCHE ; le miroir doit s’effacer aussi.
      await gommer(page, cdp, 440, 340, 440, 500)
      const bSym = await bilan(page)
      j.cas(
        'refus 5 · sous SYMÉTRIE la gomme garde la bande — seule elle sait creuser le miroir',
        'materialisee false, refus « symétrie », une bande au document',
        `${JSON.stringify(bSym)} · bandes ${(await doc(page)).bandes}`,
        bSym.materialisee === false && bSym.refus === 'symétrie' && (await doc(page)).bandes >= 1,
      )
      const miroirApres = await releve(page, hexS, FEN_MIROIR)
      // ⚠️ L'AUTRE POLARITÉ : le refus ne suffit pas, le miroir doit disparaître.
      j.cas(
        '…et l’encre MIROIR s’efface pour de bon — le geste ne rate pas de l’autre côté',
        'au moins 500 px d’encre en moins dans la fenêtre du miroir',
        `miroir ${miroirAvant.n} → ${miroirApres.n} px (−${miroirAvant.n - miroirApres.n})`,
        miroirAvant.n - miroirApres.n >= 500,
      )
      // Et la contre-épreuve du réglage : symétrie ÉTEINTE, la découpe revient.
      await page.evaluate(() => window.__encre.guidesOps.mode('aucun'))
      await frame(page, 8)
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, TAILLE)
      await tracer(page, cdp, 420, 600, 980, 600)
      await gommer(page, cdp, 700, 540, 700, 660)
      const bOff = await bilan(page)
      j.cas(
        'symétrie ÉTEINTE · la découpe REVIENT — le refus est bien conditionné au guide',
        'materialisee true, aucun refus',
        JSON.stringify(bOff),
        bOff.materialisee === true && bOff.refus === null,
      )
    }

    /* ══ 5quinquies. LE PEIGNE — `trop de tronçons`, exercé ══ */
    {
      /**
       * ⚠️ MA PREMIÈRE TENTATIVE SONDAIT DANS LE MAUVAIS SENS. J'avais essayé
       * une gomme en ZIGZAG sur un trait droit : la bande est UN polygone dont
       * le contour enveloppe toute la zone, donc elle ne fabrique pas un tronçon
       * par dent — `coupes: 1` jusqu'à 100 dents. Le bon sens est l'inverse :
       * une gomme DROITE en travers d'un TRAIT en peigne. Chaque dent traversée
       * est un tronçon. (Constat de la garde adverse.)
       */
      /**
       * ⚠️ ET L'ÉCHANTILLONNAGE DU PEIGNE COMPTE AUTANT QUE SON NOMBRE DE DENTS.
       *
       * Ma première géométrie (pas de 6 px, 4 points par dent) rendait
       * `candidats: 1 · mordus: 0` — le peigne était bien candidat, et AUCUNE de
       * ses sections ne tombait dans la bande : trop peu de points échantillonnés
       * près de la ligne de la gomme. Le compteur `mordus` du bilan a été ajouté
       * pour ça — sans lui, « 0 coupe » ne distingue pas « la gomme a raté sa
       * cible » de « le garde a refusé », deux causes qui demandent deux actions
       * différentes de qui les lit (leçon n°64).
       */
      const peigne = async (dents, pas, ptsParDent) => {
        await recharger(page, { query: SEMIS })
        await choisirOutil(page, 'pinceau')
        await reglerTaille(page, 12)
        await verrouEpaisseur(page, false)
        const som = []
        for (let k = 0; k <= dents; k++) som.push([340 + k * pas, k % 2 === 0 ? 330 : 520])
        const pts = []
        for (let i = 0; i + 1 < som.length; i++) {
          const seg = segment(som[i][0], som[i][1], som[i + 1][0], som[i + 1][1], ptsParDent, 0.9)
          pts.push(...(i === 0 ? seg : seg.slice(1)))
        }
        const gP = await obstacle(page, pts)
        if (gP !== null) throw new Error(`le peigne ne va pas au canvas : ${gP}`)
        await geste(cdp, pts, { type: 'pen' })
        await reposer(page)
        // Une gomme DROITE et HORIZONTALE, en travers de toutes les dents.
        await gommer(page, cdp, 330, 425, Math.min(340 + dents * pas + 10, 1240), 425, 20)
        return bilan(page)
      }
      const bP = await peigne(70, 10, 8)
      j.cas(
        'refus 6 · un TRAIT EN PEIGNE (70 dents) sous une gomme droite garde la BANDE',
        'materialisee false, la cause de la morsure partielle, un trait mordu, une bande au document',
        `${JSON.stringify(bP)} · bandes ${(await doc(page)).bandes}`,
        bP.materialisee === false && bP.refus === 'morsure partielle (la découpe n’est exacte que sur une traversée pleine)' && bP.mordus === 1 && (await doc(page)).bandes >= 1,
      )
      // ⚠️ ARBITRAGE DU 18/09 — ET UNE CAUSE QUI N'EST PLUS ATTEIGNABLE ICI. Une
      // gomme droite en travers d'un peigne ne prend pas QUE des sections pleines :
      // les dents sont inclinées, donc près des bords de la bande leur section est
      // coupée. La règle unique tombe AVANT le plafond de tronçons, qui n'est donc
      // plus exercé par ce banc — c'est écrit au doc-comment de `gommeBilan`, seul
      // endroit qui tienne cette liste. Le peigne moins dense ne sert donc plus de
      // polarité au plafond : il vérifie que la CAUSE ne dépend pas de la densité
      // de dents.
      const bP2 = await peigne(40, 18, 8)
      j.cas(
        '…et un peigne de 40 dents garde la bande AUSSI — la cause ne dépend pas de la densité de dents',
        'materialisee false, la cause de la morsure partielle, un trait mordu',
        JSON.stringify(bP2),
        bP2.materialisee === false && bP2.refus === 'morsure partielle (la découpe n’est exacte que sur une traversée pleine)' && bP2.mordus === 1,
      )
    }

    /* ══ 5bis. LA BANDE PLUS FINE QUE LE PAS DU TRAIT (constat de Reda, 14/09) ══ */
    /** Les entailles relevées aux positions où T1 est AVEUGLE, capturées AU cas. */
    let entaillesAveugles = []
    /** Celles des positions où T1 VOIT la bande et la découpe. */
    let entaillesVoyantes = []
    {
      /**
       * ⚠️ CE QUE CE CAS ATTRAPE, ET IL A ÉTÉ MESURÉ AVANT D'ÊTRE ÉCRIT.
       *
       * `sectionsTransverses` n'interroge le contour de la bande qu'AUX POINTS du
       * tracé baké. Une gomme plus étroite que le PAS d'échantillonnage passe donc
       * ENTRE deux points : `mordus 0`, `coupes 0`, et comme aucun trait n'est
       * mordu, aucun refus ne tombe — la bande n'est pas posée non plus. Le
       * relâché devient un NON-ÉVÉNEMENT : l'aperçu creusait une entaille nette,
       * elle se REFERME. Reproduit au navigateur le 2026-09-15 sur le geste de
       * Reda : six traits de 16 px échantillonnés tous les 20 px, gomme de 8 px —
       * entaille de 10 px pendant le geste, **0 px après**, et 18 876 px d'encre
       * avant comme après, au pixel.
       *
       * ⚠️ POURQUOI LA GRANDEUR EST UNE LARGEUR ET PAS UNE QUANTITÉ D'ENCRE : une
       * quantité ne sépare pas « l'entaille s'est refermée » de « le trait a
       * maigri ». Le défaut est une FORME (leçon n°122).
       *
       * ⚠️ ET POURQUOI ON BALAIE AU LIEU DE POSER LA GOMME À UN ENDROIT CHOISI.
       * La grille qui décide n'est PAS celle des points stockés : `bakeRadius`
       * repasse par `getStrokePoints`, dont le lissage `streamline` retarde chaque
       * point d'une fraction du pas. Deux versions de ce cas ont visé un « creux »
       * calculé sur les points STOCKÉS — l'une par règle de trois, l'autre par la
       * caméra du moteur — et les deux ont posé la gomme SUR un point baké : le
       * cas rendait `materialisee true` là où il annonçait un refus. Mesuré au
       * balayage : pour un pas de 46,7 px, le décalage vaut ~20 px, et la fenêtre
       * de capture d'un point ne fait qu'une dizaine de px.
       *
       * On ne MODÉLISE donc pas le lissage : on BALAIE un pas entier et on laisse
       * le MOTEUR dire, position par position, s'il voit la bande ou non. La
       * prémisse exige que les DEUX régimes apparaissent — c'est la preuve,
       * mesurée et non supposée, que le pas est bien plus large que la gomme.
       */
      const YT = 420
      const X0 = 700
      const FEN_FINE = [640, YT - 30, 800, YT + 30]
      /** Les décalages balayés, en px — un PAS entier (~47 px) en huit positions. */
      const BALAYAGE = [0, 6, 12, 18, 24, 30, 36, 42]
      /**
       * 12 SUBDIVISIONS SUR 560 px, soit ~47 px par point. ⚠️ **Il y a un
       * PLANCHER** : `couleur` ne lit que les traits de plus de 30 flottants, donc
       * de plus de 10 points, et un tracé à 8 subdivisions (9 points, 27 flottants)
       * lui a rendu `undefined` — le banc levait au lieu de mesurer.
       */
      const SUBDIV = 12
      const releves = []
      let pasLarge = null
      let entailleAvant = -1
      for (const d of BALAYAGE) {
        await recharger(page, { query: SEMIS })
        await choisirOutil(page, 'pinceau')
        await reglerTaille(page, TAILLE)
        await verrouEpaisseur(page, false)
        await tracer(page, cdp, 420, YT, 980, YT, SUBDIV)
        const hexF = await couleur(page)
        if (pasLarge === null) {
          pasLarge = await pasDuTrait(page)
          entailleAvant = entailleLigne(await grille(page, hexF, FEN_FINE), YT)
        }
        const x = X0 + d
        await gommer(page, cdp, x, YT - 90, x, YT + 90, GOMME_FINE)
        const b = await bilan(page)
        const dd = await doc(page)
        releves.push({
          d,
          x,
          aveugle: b.refus === 'bande plus fine que le pas du trait',
          refus: b.refus,
          materialisee: b.materialisee,
          mordus: b.mordus,
          coupes: b.coupes,
          bandes: dd.bandes,
          entaille: entailleLigne(await grille(page, hexF, FEN_FINE), YT),
        })
      }
      const aveugles = releves.filter((r) => r.aveugle)
      const voyantes = releves.filter((r) => !r.aveugle)
      entaillesAveugles = aveugles.map((r) => r.entaille)
      entaillesVoyantes = voyantes.map((r) => r.entaille)
      const toutes = releves.map((r) => r.entaille)

      j.cas(
        'prémisse · le trait à pas LARGE est bien échantillonné plus lâche que la gomme',
        `pas médian > ${GOMME_FINE} px (sinon le cas n’exerce rien)`,
        `${pasLarge.n} points · pas médian ${pasLarge.median} px · gomme ${GOMME_FINE} px`,
        pasLarge.median > GOMME_FINE,
      )
      j.cas(
        'prémisse · le trait est CONTINU avant la gomme — la fenêtre a la place de s’ouvrir',
        'aucune plage de papier sur la ligne du trait (entaille 0)',
        `entaille avant ${entailleAvant} px sur ${FEN_FINE[2] - FEN_FINE[0] + 1} px de fenêtre`,
        entailleAvant === 0,
      )
      // ⚠️ LA PRÉMISSE QUI REND LE CAS FALSIFIABLE, et c'est le MOTEUR qui la
      // rend : sans les deux régimes, le balayage ne mesurerait qu'un seul monde.
      j.cas(
        'prémisse · le balayage d’un PAS trouve les DEUX régimes — T1 aveugle ici, voyant là',
        'au moins une position refusée et au moins une position découpée sur les huit',
        releves.map((r) => `+${r.d}:${r.aveugle ? 'aveugle' : 'coupe'}`).join(' '),
        aveugles.length >= 1 && voyantes.length >= 1,
      )
      j.cas(
        'refus 7 · à CHAQUE position aveugle, la gomme garde la BANDE et le refus se nomme',
        'materialisee false, refus « bande plus fine que le pas du trait », au moins un trait mordu, une bande au document',
        aveugles.map((r) => `+${r.d}:{mat ${r.materialisee}, mordus ${r.mordus}, bandes ${r.bandes}}`).join(' '),
        aveugles.every((r) => r.materialisee === false && r.mordus >= 1 && r.bandes === 1),
      )
      // ⚠️ LE CAS DE REDA, AU PIXEL. C'est celui-ci qui rougit sur le build d'avant.
      j.cas(
        'LE CONSTAT DE REDA · aux positions aveugles, l’entaille NE SE REBOUCHE PAS au relâché',
        `une entaille d’au moins ${GOMME_FINE - ENTAILLE_ECART} px à chacune (le défaut les refermait toutes à 0)`,
        `entailles aveugles [${entaillesAveugles.join(', ')}] px, pour une gomme de ${GOMME_FINE} px`,
        entaillesAveugles.length >= 1 && entaillesAveugles.every((v) => v >= GOMME_FINE - ENTAILLE_ECART),
      )
      j.cas(
        'LA RÈGLE PRODUIT · les deux mécanismes rendent la MÊME entaille — la forme de la gomme',
        `moins de ${ENTAILLE_ECART} px entre la plus étroite et la plus large des huit positions`,
        `aveugles [${entaillesAveugles.join(', ')}] · découpes [${entaillesVoyantes.join(', ')}] · amplitude ${Math.max(...toutes) - Math.min(...toutes)}`,
        Math.max(...toutes) - Math.min(...toutes) <= ENTAILLE_ECART,
      )

      // ── LA POLARITÉ : le MÊME trait ÉCHANTILLONNÉ SERRÉ, la MÊME gomme, à une
      //    position AVEUGLE — et là, ça se découpe. C'est le PAS qui décide.
      const xAveugle = aveugles.length > 0 ? aveugles[0].x : X0
      await recharger(page, { query: SEMIS })
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, TAILLE)
      await verrouEpaisseur(page, false)
      await tracer(page, cdp, 420, YT, 980, YT, 220)
      const pasSerre = await pasDuTrait(page)
      j.cas(
        'prémisse · le trait à pas SERRÉ est bien échantillonné plus fin que la gomme',
        `pas médian < ${GOMME_FINE} px (c’est la POLARITÉ du cas)`,
        `${pasSerre.n} points · pas médian ${pasSerre.median} px · gomme ${GOMME_FINE} px`,
        pasSerre.median < GOMME_FINE,
      )
      await gommer(page, cdp, xAveugle, YT - 90, xAveugle, YT + 90, GOMME_FINE)
      const bS = await bilan(page)
      const dS = await doc(page)
      j.cas(
        '…et la MÊME gomme, à la MÊME abscisse, DÉCOUPE le trait serré — c’est le PAS qui décide, pas la largeur',
        'materialisee true, aucun refus, une coupe, aucune bande',
        `x ${xAveugle} · ${JSON.stringify(bS)} · bandes ${dS.bandes} · bakés ${dS.bakes}`,
        bS.materialisee === true && bS.refus === null && bS.coupes === 1 && dS.bandes === 0,
      )
    }
    /* ══ 5bis-U. LE MÊME TRAIT CROISÉ DEUX FOIS (constat de Reda, 16/09) ══ */
    {
      /**
       * ⚠️ CE QUE CE CAS ATTRAPE — LE REFUS SE DÉCIDAIT PAR TRAIT.
       *
       * Le refus de la leçon n°150 se lisait `!mord && axeRencontrePoly(…)` : il
       * ne tombait donc QUE si le trait n'avait AUCUN point sous la bande. Un
       * trait qui en avait UN (croisement « voyant ») était mordu, le plan
       * passait — et ses AUTRES croisements, tombés entre deux points, n'étaient
       * vus ni par T1 (qui n'interroge le polygone qu'aux POINTS) ni par T2 (qui
       * ne bissecte qu'entre un point PRIS et un point LIBRE) : rien ne les
       * découpait, et comme `plan.refus` restait nul, la bande de profondeur
       * n'était pas posée non plus. Ces croisements-là SE REFERMAIENT au
       * relâché. L'aveuglement est une propriété du CROISEMENT ; le refus se
       * décidait à la maille du TRAIT.
       *
       * MESURÉ SUR LE BUILD D'AVANT (7e85123) — et c'est bien le geste de Reda,
       * qui gomme un tag en ZIGZAG, donc croise plusieurs fois le même trait :
       * balayage d'un pas entier avec un U de 12 px croisant deux fois un trait
       * à 12 subdivisions (pas médian 46,67 px), **six positions sur huit**
       * passaient en DÉCOUPE en laissant un croisement à 0 px d'entaille ; les
       * deux autres (les deux croisements aveugles) refusaient et gardaient les
       * deux entailles. C'est exactement ce que Reda décrit : « l'aperçu creuse
       * toutes les entailles, au relâché presque tout se referme ».
       *
       * ⚠️ POURQUOI `entailleA` ET PAS `entailleLigne` : cf. le doc-comment de
       * `entailleA` — la plus longue plage de la ligne est celle du croisement
       * OUVERT, et elle masque précisément le croisement refermé qu'on traque.
       */
      const YT = 420
      const X0 = 700
      /** 12 subdivisions sur 560 px, soit le pas LARGE du 5bis (~47 px) — et son
       * plancher de points pour `couleur`, qui ignore les traits de moins de
       * 30 flottants. */
      const SUBDIV = 12
      /**
       * L'ÉCART ENTRE LES DEUX PASSAGES, en px — **117**, soit ~2,5 pas. Le
       * demi-pas de reste met les deux croisements en PHASES OPPOSÉES le long du
       * pas balayé : c'est la condition pour que l'un soit voyant pendant que
       * l'autre est aveugle, qui est le cas que le défaut exige.
       */
      const ECART = 117
      /** Un PAS entier en huit positions — même balayage que le 5bis, et pour la
       * même raison : la grille qui décide est celle de `bakeRadius`, décalée par
       * le lissage `streamline`, donc on ne la calcule pas, on la balaie. */
      const BALAYAGE = [0, 6, 12, 18, 24, 30, 36, 42]
      const relevesU = []
      let pasU = null
      for (const d of BALAYAGE) {
        await recharger(page, { query: SEMIS })
        await choisirOutil(page, 'pinceau')
        await reglerTaille(page, TAILLE)
        await verrouEpaisseur(page, false)
        await tracer(page, cdp, 420, YT, 980, YT, SUBDIV)
        if (pasU === null) pasU = await pasDuTrait(page)
        const hexU = await couleur(page)
        const x1 = X0 + d
        const x2 = x1 + ECART
        await choisirOutil(page, 'gomme')
        await reglerTaille(page, GOMME_FINE)
        // LE U : descente en x1, traversée SOUS le trait, remontée en x2. Les
        // `slice(1)` ne doublent pas les sommets — un point répété est un
        // segment de longueur nulle, que `normaleEn` traite en rebroussement.
        const u = [
          ...segment(x1, YT - 90, x1, YT + 90, 20, 0.9),
          ...segment(x1, YT + 90, x2, YT + 90, 12, 0.9).slice(1),
          ...segment(x2, YT + 90, x2, YT - 90, 20, 0.9).slice(1),
        ]
        const gObs = await obstacle(page, u)
        if (gObs !== null) throw new Error(`la gomme ne va pas au canvas : ${gObs}`)
        await geste(cdp, u, { type: 'pen' })
        await reposer(page, 700)
        const bU = await bilan(page)
        const dU = await doc(page)
        const grU = await grille(page, hexU, [x1 - 40, YT - 30, x2 + 40, YT + 30])
        relevesU.push({
          d,
          x1,
          x2,
          e1: entailleA(grU, YT, x1),
          e2: entailleA(grU, YT, x2),
          materialisee: bU.materialisee,
          refus: bU.refus,
          mordus: bU.mordus,
          coupes: bU.coupes,
          bandes: dU.bandes,
        })
      }
      const refuseesU = relevesU.filter((r) => r.refus === 'bande plus fine que le pas du trait')
      const decoupeesU = relevesU.filter((r) => r.materialisee === true)
      const refermesU = relevesU.filter((r) => r.e1 < GOMME_FINE - ENTAILLE_ECART || r.e2 < GOMME_FINE - ENTAILLE_ECART)
      const detailU = relevesU
        .map((r) => `+${r.d}:{${r.materialisee ? 'coupe' : 'bande'} e1 ${r.e1} e2 ${r.e2} m${r.mordus} b${r.bandes}}`)
        .join(' ')

      j.cas(
        'prémisse · le trait croisé deux fois est bien échantillonné plus lâche que la gomme',
        `pas médian > ${GOMME_FINE} px (sinon le U n’exerce aucun croisement aveugle)`,
        `${pasU.n} points · pas médian ${pasU.median} px · gomme ${GOMME_FINE} px · écart entre passages ${ECART} px`,
        pasU.median > GOMME_FINE,
      )
      // ⚠️ LA PRÉMISSE QUI REND LE CAS FALSIFIABLE. Elle ne peut PAS être « le
      // balayage trouve une position découpée et une position refusée » : c'est
      // vrai sur le build d'avant et FAUX sur le correctif, qui refuse dès qu'UN
      // croisement est aveugle — une prémisse verte avant et rouge après testerait
      // le défaut, pas la règle. Ce qu'on exige ici, c'est que la bande MORDE le
      // trait aux huit positions : sans morsure, le balayage ne mesurerait rien.
      // La polarité (« le refus n'est pas un veto ») est le dernier cas du bloc.
      j.cas(
        'prémisse · aux huit positions, la bande mord bien le trait — le balayage exerce quelque chose',
        'mordus ≥ 1 aux huit positions du pas',
        detailU,
        relevesU.every((r) => r.mordus >= 1),
      )
      // ⚠️ LE CAS DE REDA DU 16/09, AU PIXEL. C'est celui-ci qui rougit sur le
      // build d'avant : six positions sur huit y laissent un croisement à 0 px.
      j.cas(
        'LE CONSTAT DE REDA (16/09) · les DEUX croisements gardent leur entaille au relâché',
        `une entaille d’au moins ${GOMME_FINE - ENTAILLE_ECART} px aux DEUX abscisses, aux huit positions`,
        `${refermesU.length} position(s) sur ${relevesU.length} avec un croisement refermé · ${detailU}`,
        relevesU.length === BALAYAGE.length &&
          relevesU.every((r) => r.e1 >= GOMME_FINE - ENTAILLE_ECART && r.e2 >= GOMME_FINE - ENTAILLE_ECART),
      )
      j.cas(
        'la règle · une position refusée garde SA bande, une position découpée n’en laisse aucune',
        'refusée → materialisee false, mordus ≥ 1, une bande au document ; découpée → une coupe, aucune bande',
        `refusées ${refuseesU.length} · découpées ${decoupeesU.length} · ${detailU}`,
        refuseesU.every((r) => r.materialisee === false && r.mordus >= 1 && r.bandes === 1) &&
          decoupeesU.every((r) => r.coupes === 1 && r.bandes === 0) &&
          refuseesU.length + decoupeesU.length === relevesU.length,
      )

      // ── LA POLARITÉ : le MÊME U, la MÊME gomme, sur un trait échantillonné
      //    SERRÉ — et là, les deux croisements se DÉCOUPENT. Sans ce cas, un
      //    correctif qui refuserait TOUT rendrait le constat de Reda vert pour
      //    rien : le refus est une borne, jamais un veto.
      await recharger(page, { query: SEMIS })
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, TAILLE)
      await verrouEpaisseur(page, false)
      await tracer(page, cdp, 420, YT, 980, YT, 220)
      const pasSerreU = await pasDuTrait(page)
      const hexS = await couleur(page)
      const xs1 = X0
      const xs2 = xs1 + ECART
      await choisirOutil(page, 'gomme')
      await reglerTaille(page, GOMME_FINE)
      const uS = [
        ...segment(xs1, YT - 90, xs1, YT + 90, 20, 0.9),
        ...segment(xs1, YT + 90, xs2, YT + 90, 12, 0.9).slice(1),
        ...segment(xs2, YT + 90, xs2, YT - 90, 20, 0.9).slice(1),
      ]
      const gObsS = await obstacle(page, uS)
      if (gObsS !== null) throw new Error(`la gomme ne va pas au canvas : ${gObsS}`)
      await geste(cdp, uS, { type: 'pen' })
      await reposer(page, 700)
      const bS2 = await bilan(page)
      const dS2 = await doc(page)
      const grS = await grille(page, hexS, [xs1 - 40, YT - 30, xs2 + 40, YT + 30])
      j.cas(
        'la POLARITÉ · le MÊME U sur un trait échantillonné SERRÉ découpe les DEUX croisements',
        `pas médian < ${GOMME_FINE} px, materialisee true, aucun refus, une coupe, aucune bande, deux entailles ouvertes`,
        `pas ${pasSerreU.median} px · ${JSON.stringify(bS2)} · bandes ${dS2.bandes} · e1 ${entailleA(grS, YT, xs1)} · e2 ${entailleA(grS, YT, xs2)}`,
        pasSerreU.median < GOMME_FINE &&
          bS2.materialisee === true &&
          bS2.refus === null &&
          bS2.coupes === 1 &&
          dS2.bandes === 0 &&
          entailleA(grS, YT, xs1) >= GOMME_FINE - ENTAILLE_ECART &&
          entailleA(grS, YT, xs2) >= GOMME_FINE - ENTAILLE_ECART,
      )
    }
    /* ══ 5bis-F. LE FRÔLEMENT DE BORD ENTRE DEUX POINTS (constat de Reda, 17/09) ══ */
    {
      /**
       * ⚠️ CE QUE CE CAS ATTRAPE — LE TROISIÈME TROU DE LA MÊME FAMILLE, ET LE
       * PREMIER QUI NE DEMANDE AUCUNE TRAVERSÉE.
       *
       * Les deux précédents (n°150, n°158) parlaient d'une bande qui TRAVERSE le
       * trait entre deux points. Celui-ci ne le traverse pas : la gomme longe le
       * BORD, à distance de l'axe, sur une longueur PLUS COURTE que le pas. Deux
       * régimes en sortent, et aucun des deux mécanismes ne les couvre :
       *  - la bande ne touche AUCUN point : les deux sections du segment sont
       *    vides, l'axe n'est pas croisé — ni T1 ni le garde par croisement ne la
       *    voient. `mordus 0`, `refus null`, rien n'est posé : le geste est un
       *    NON-ÉVÉNEMENT, l'aperçu se referme (c'est le cas de la leçon n°150,
       *    sans sa traversée) ;
       *  - la bande touche UN point : T1 la voit, le plan passe — mais T2
       *    (`rubansDepuisSections`) bissecte la frontière LE LONG DE L'AXE entre
       *    ce point pris et ses voisins libres, et l'axe ne croisant jamais le
       *    polygone, la frontière retombe sur le point. La morsure est réduite à
       *    UNE TRANCHE.
       *
       * MESURÉ SUR HEAD (775c70b), balayage d'un pas entier, trait de 40 px à 8
       * subdivisions (pas médian 70 px), gomme de 12 px longue de 34 px posée
       * 13 px au-dessus de l'axe : encre retirée **0, 14, 6, 3, 8, 15, 0 px** aux
       * sept positions, pour un aperçu de ~400 px. Deux positions ne retirent
       * RIEN (`mordus 0 · refus null`), les cinq autres DÉCOUPENT en ne retirant
       * qu'une tranche. Captures : entaille blanche nette pendant le geste, trait
       * INTACT après.
       *
       * ⚠️ POURQUOI ON BALAIE — même raison qu'au 5bis et au 5bis-U : la grille
       * qui décide est celle de `bakeRadius`, décalée par le lissage `streamline`,
       * donc on ne la calcule pas, on la parcourt et on laisse le MOTEUR dire.
       *
       * ⚠️ LA GRANDEUR EST ICI UNE QUANTITÉ D'ENCRE, PAS UNE LARGEUR D'ENTAILLE —
       * et c'est le seul cas de ce banc où c'est le bon choix. Le défaut n'est pas
       * « l'entaille s'est refermée » (elle l'est à deux positions sur sept
       * seulement) : c'est « la morsure a été réduite à une tranche ». Une largeur
       * d'entaille sur une ligne ne sépare pas ces deux-là ; l'encre RETIRÉE dans
       * la fenêtre, si.
       */
      const YT = 420
      /** Le début du balayage — la bande est COURTE, elle n'est pas centrée. */
      const X0 = 690
      /**
       * LE TRAIT EST PLUS ÉPAIS QUE CELUI DU RESTE DU BANC — **40 px** et non 32,
       * et c'est une contrainte de géométrie, pas un réglage : la gomme doit mordre
       * le BORD sans atteindre l'AXE, donc il faut `DY_F + rayon de gomme` sous le
       * rayon du trait (13 + 6 < 20). À 32 px la bande déborderait par-dessus le
       * bord et le cas mesurerait autre chose.
       */
      const TAILLE_F = 40
      /** 8 subdivisions sur 560 px : ~70 px de pas, soit DEUX FOIS la longueur de
       * la bande — c'est la condition du cas, et la prémisse la VÉRIFIE. */
      const SUBDIV_F = 8
      /** La bande, en px écran : **34**, donc plus courte que le pas. */
      const LONG_F = 34
      /** La gomme passe **13 px AU-DESSUS** de l'axe : elle mord le bord et
       * n'atteint jamais la ligne centrale. C'est ce qui rend le test d'axe
       * inopérant — il n'y a rien à croiser. */
      const DY_F = 13
      /** Un PAS entier en sept positions. */
      const BALAYAGE_F = [0, 10, 20, 30, 40, 50, 60]
      /**
       * L'ENCRE QUE LA MORSURE DOIT RETIRER de la fenêtre, en px, ANNONCÉE AVANT
       * LA MESURE : **150**. D'où vient le chiffre : l'aperçu creuse 34 × 12 px,
       * soit ~408 px moins ses deux embouts ; HEAD rendait 0, 14, 6, 3, 8, 15, 0.
       * Le seuil sépare donc « la morsure est rendue » de « elle est réduite à la
       * tranche d'un point », avec une marge de 2,5× qui ne dépend d'aucun bord
       * antialiasé.
       */
      const RETIRE_MIN = 150
      /**
       * L'ENTAILLE DE L'APERÇU attendue, en px : **24**, soit DEUX FOIS le
       * diamètre de l'anneau de curseur (12 px). Au-dessus de ce seuil, la plage
       * de papier relevée à l'écran ne peut pas venir de l'anneau seul — elle
       * vient de la bande, qui en couvre 46 (34 + deux embouts de 6).
       */
      const APERCU_MIN = 24
      /**
       * LA COULEUR DU TRAIT, lue ICI et pas par `couleur` — et ce n'est pas un
       * doublon de complaisance. `couleur` ignore par construction les tracés de
       * moins de 30 flottants, pour choisir le trait PRINCIPAL d'une scène qui en
       * porte plusieurs ; un tracé à 8 subdivisions en porte 27 et lui rendrait
       * `undefined` (le 5bis le dit : le banc LEVAIT au lieu de mesurer, et c'est
       * pour ça qu'il tient ses deux pas à 12 et 220 subdivisions). La scène d'ici
       * n'a qu'UN trait non-gomme, et le pas de 70 px EST le sujet du cas : on le
       * lit sans plancher.
       */
      const couleurF = (p) =>
        p.evaluate(() => {
          const v = window.__encre.strokes.filter((s) => !s.deleted && !s.erase)
          const s = v[v.length - 1]
          return `#${(s.color >>> 0).toString(16).padStart(6, '0')}`
        })

      const relevesF = []
      let pasF = null
      for (const d of BALAYAGE_F) {
        await recharger(page, { query: SEMIS })
        await choisirOutil(page, 'pinceau')
        await reglerTaille(page, TAILLE_F)
        await verrouEpaisseur(page, false)
        await tracer(page, cdp, 420, YT, 980, YT, SUBDIV_F)
        if (pasF === null) pasF = await pasDuTrait(page)
        const hexF = await couleurF(page)
        const x0 = X0 + d
        const x1 = x0 + LONG_F
        const FEN_F = [x0 - 10, YT - 30, x1 + 10, YT + 30]
        const avantF = await releve(page, hexF, FEN_F)
        await choisirOutil(page, 'gomme')
        await reglerTaille(page, GOMME_FINE)
        const gp = segment(x0, YT - DY_F, x1, YT - DY_F, 8, 0.9)
        const gObsF = await obstacle(page, gp)
        if (gObsF !== null) throw new Error(`la gomme ne va pas au canvas : ${gObsF}`)
        // LE GESTE EST LAISSÉ EN COURS : l'aperçu ne vit que là, et c'est lui que
        // l'utilisateur voit promettre l'effacement.
        await geste(cdp, gp, { type: 'pen', sansRelache: true })
        await frame(page, 3)
        const apercu = entailleLigne(await ligneEcran(page, hexF, FEN_F, YT - DY_F), YT - DY_F)
        await relacher(cdp, x1, YT - DY_F, 'pen')
        await reposer(page, 700)
        const bF = await bilan(page)
        const dF = await doc(page)
        const apresF = await releve(page, hexF, FEN_F)
        relevesF.push({
          d,
          apercu,
          retire: avantF.n - apresF.n,
          materialisee: bF.materialisee,
          refus: bF.refus,
          mordus: bF.mordus,
          coupes: bF.coupes,
          bandes: dF.bandes,
        })
      }
      const detailF = relevesF
        .map((r) => `+${r.d}:{${r.materialisee ? 'coupe' : 'bande'} retiré ${r.retire} aperçu ${r.apercu} m${r.mordus} b${r.bandes}}`)
        .join(' ')

      j.cas(
        'prémisse · la bande TIENT ENTRE DEUX POINTS — elle est plus courte que le pas',
        `pas médian > ${LONG_F} px (la longueur de la bande), sinon le cas n’exerce rien`,
        `${pasF.n} points · pas médian ${pasF.median} px · bande ${LONG_F} px · gomme ${GOMME_FINE} px`,
        pasF.median > LONG_F,
      )
      // ⚠️ LA PRÉMISSE QUI DIT QUE LE GESTE PROMET QUELQUE CHOSE. Sans elle, un
      // cas vert ne prouverait que l'absence de promesse : une gomme qui ne
      // creuse rien à l'aperçu n'a rien à tenir au relâché.
      j.cas(
        'prémisse · à CHAQUE position, l’APERÇU entame bien le bord du trait',
        `une plage de papier d’au moins ${APERCU_MIN} px sur la ligne de la gomme, pendant le geste (relevé d’ÉCRAN : l’aperçu n’est pas au document)`,
        relevesF.map((r) => `+${r.d}:${r.apercu}`).join(' '),
        relevesF.length === BALAYAGE_F.length && relevesF.every((r) => r.apercu >= APERCU_MIN),
      )
      // ⚠️ LE CAS DE REDA DU 17/09, AU PIXEL. C'est celui-ci qui rougit sur HEAD :
      // deux positions à 0 px retiré, cinq sous 20 px, pour un aperçu de ~400.
      j.cas(
        'LE CONSTAT DE REDA (17/09) · le FRÔLEMENT DE BORD retire vraiment son encre',
        `au moins ${RETIRE_MIN} px d’encre retirés dans la fenêtre à chacune des sept positions (HEAD : 0, 14, 6, 3, 8, 15, 0)`,
        `retirés [${relevesF.map((r) => r.retire).join(', ')}] px · ${detailF}`,
        relevesF.length === BALAYAGE_F.length && relevesF.every((r) => r.retire >= RETIRE_MIN),
      )
      j.cas(
        'la règle · à CHAQUE position, la gomme garde la BANDE et le refus se nomme',
        'materialisee false, refus « bande plus fine que le pas du trait », au moins un trait mordu, une bande au document',
        detailF,
        relevesF.every(
          (r) =>
            r.materialisee === false &&
            r.refus === 'bande plus fine que le pas du trait' &&
            r.mordus >= 1 &&
            r.bandes === 1,
        ),
      )

      // ── LA POLARITÉ : une TRAVERSÉE FRANCHE par une gomme de 44 px. Sans ce cas,
      //    un correctif qui refuserait TOUT rendrait le constat de Reda vert pour
      //    rien — le refus est une borne, jamais un veto (même précaution qu'au
      //    5bis-U). Le balayage est là parce qu'une gomme de 44 px sur un pas de
      //    ~60 px tombe PARFOIS entre deux points : ces positions-là sont refusées
      //    depuis la leçon n°150, et c'est le comportement voulu.
      //
      //    ⚠️ DEPUIS LE ROUND 2 DE LA TRANCHE 4c, LE PAS DÉCIDE — et le cas le dit
      //    en deux temps. Une frontière pleine est bissectée à pas / 32 près (le jeu
      //    de `sectionsTransverses`) ; la découpe n'est permise que si cette borne
      //    tient sous 2 px ÉCRAN (« dans le doute, la bande »). À 8 subdivisions
      //    (pas 70, borne 2,19 px) la traversée garde donc la BANDE : c'est la
      //    règle, pas une régression, et le rendu est l'aperçu lui-même. Le refus
      //    se nomme par son mécanisme — le jeu de bissection —, jamais « morsure
      //    partielle » : une traversée perpendiculaire n'a rien de partiel (n°64). La
      //    polarité se prouve à 9 subdivisions (pas 62, borne 1,94 px) : juste sous
      //    la tolérance, la découpe DOIT revenir — la borne tranche, elle ne mure pas.
      const GOMME_LARGE = 44
      /** 9 subdivisions sur 560 px : 62 px de pas, 62 / 32 = 1,94 px < 2. */
      const SUBDIV_POLE = 9
      const traverser = async (subdiv, balayage) => {
        const releves = []
        for (const d of balayage) {
          await recharger(page, { query: SEMIS })
          await choisirOutil(page, 'pinceau')
          await reglerTaille(page, TAILLE_F)
          await verrouEpaisseur(page, false)
          await tracer(page, cdp, 420, YT, 980, YT, subdiv)
          const x = X0 + d
          await gommer(page, cdp, x, YT - 90, x, YT + 90, GOMME_LARGE)
          const bT = await bilan(page)
          const dT = await doc(page)
          releves.push({
            d,
            materialisee: bT.materialisee,
            refus: bT.refus,
            coupes: bT.coupes,
            erreur: bT.erreurFrontierePx,
            bakes: dT.bakes,
            bandes: dT.bandes,
          })
        }
        return releves
      }
      const detailT = (rs) =>
        rs
          .map(
            (r) =>
              `+${r.d}:{${r.materialisee ? 'coupe' : `bande(${r.refus})`} borne ${r.erreur} px c${r.coupes} bakés ${r.bakes} b${r.bandes}}`,
          )
          .join(' ')
      const relevesL = await traverser(SUBDIV_F, [0, 18, 36, 54])
      j.cas(
        'la POLARITÉ · à pas 70 px, la traversée franche garde la BANDE et publie sa borne',
        'à chaque position : bande, refus « jeu de bissection, pas lâche », borne publiée entre 2 et 2,3 px (70 / 32), aucune coupe',
        detailT(relevesL),
        relevesL.every(
          (r) =>
            r.materialisee === false &&
            r.refus === 'frontière de découpe (jeu de bissection, pas lâche)' &&
            r.erreur > 2 &&
            r.erreur < 2.3 &&
            r.bakes === 0 &&
            r.bandes === 1,
        ),
      )
      const relevesT = await traverser(SUBDIV_POLE, [0, 16, 32, 48])
      const coupeesT = relevesT.filter((r) => r.materialisee === true)
      j.cas(
        'la POLARITÉ · à pas 62 px, une TRAVERSÉE FRANCHE du même trait reste DÉCOUPÉE',
        'au moins une position sur quatre découpe, et chaque découpe rend une coupe, deux morceaux, aucune bande, une borne ≤ 2 px',
        detailT(relevesT),
        coupeesT.length >= 1 &&
          coupeesT.every((r) => r.coupes === 1 && r.bakes === 2 && r.bandes === 0 && r.erreur <= 2),
      )
    }
    /* ══ 5bis-G. L'EMBOUT ROND ET LA MORSURE PARTIELLE À PAS LÂCHE (constat de Reda, 17/09 soir) ══ */
    /** Le pire coût moteur du bloc, en ms — capturé AU cas, relu à la fin. */
    let msEmbout = -1
    /** Les DÉCOUPES du bloc et ce qu'elles ont vraiment retiré, en fraction de ce
     * que l'aperçu promettait — CAPTURÉES au cas, jamais relues du monde à la fin
     * (même précaution que `entaillesAveugles` : la section 6 change tout). */
    let coupesEmbout = []
    {
      /**
       * ⚠️ CE QUE CE CAS ATTRAPE — LA DÉCOUPE QUI TOURNE, RÉUSSIT SES COMPTEURS,
       * ET NE RETIRE RIEN.
       *
       * Reda, 17/09 au soir : « si je gomme avec une pointe moins grande au niveau
       * du DÉBUT d'un trait, à chaque gomme posée on voit que la gomme
       * dysfonctionne ; si on gomme un trait dont les bords sont plats ça passe ;
       * si on gomme un ARRONDI avec une gomme de diamètre plus petit la gomme ne
       * fonctionne pas. » Et sa console : les gestes qui gomment BIEN affichent le
       * refus « bande plus fine que le pas du trait » ; ceux qui gomment MAL
       * n'affichent rien et rendent `materialisee: true`. **La bande est toujours
       * juste ; c'est la DÉCOUPE qui rate**, pour deux raisons distinctes :
       *
       *  1. **L'EMBOUT ROND** — `rubansDepuisSections` redonne le RAYON PLEIN à
       *     chaque ruban au point 0 d'un trait à `capStart` (et au point n−1 à
       *     `capEnd`) : « la moitié d'un embout rond n'est pas exprimable en
       *     rubans ». C'est juste pour le LASSO (le pris s'en va, le reste garde
       *     son disque de cap) et FAUX pour la GOMME (le pris est DÉTRUIT, et le
       *     survivant RECOUVRE la morsure avec son disque plein). Une morsure
       *     posée DANS le disque mais AU-DELÀ du point 0 n'est même vue par
       *     personne : T1 n'interroge que les points, `bandeInvisibleAT1` ne
       *     sous-échantillonne qu'ENTRE deux points — `mordus 0`, `refus null`,
       *     rien n'est posé (le non-événement de la n°150, version cap) ;
       *  2. **LA MORSURE PARTIELLE À PAS LÂCHE** — quand une section est PARTIELLE
       *     (l'intervalle n'est pas [−1, 1]) à un point ISOLÉ dont les segments
       *     voisins sont longs devant la bande, T2 pose un point de ruban décalé
       *     (`mid · r`) et rétréci (`half · r`), et `tessellateStroke` lisse une
       *     spline À TRAVERS ces points : le décrochement se propage sur tout le
       *     pas voisin, avec dépassement — l'encre rendue peut même AUGMENTER.
       *
       * ⚠️ LA BROSSE EST UN **STYLO TECHNIQUE**, ET C'EST UNE CONTRAINTE DE
       * GÉOMÉTRIE, PAS UN GOÛT. Le Pinceau de tout le reste de ce banc porte
       * `taperStart: 0.8` : son rayon tend vers ZÉRO au point 0, donc son embout
       * n'a pas de disque et la classe (1) ne peut pas s'y montrer — la première
       * reproduction, faite au Pinceau, a rendu des écarts de 60 à 235 px qui ne
       * nommaient pas la cause. Le Stylo technique porte `taperStart: 0`,
       * `taperEnd: 0`, `defPressure: false` et `defTip: 'round'` : rayon CONSTANT,
       * embout rond PLEIN — le marqueur de Reda. La prémisse le VÉRIFIE au pixel
       * au lieu de le supposer.
       *
       * MESURÉ SUR HEAD (c5d428e), Stylo technique 25 px à 8 subdivisions (pas
       * médian 70 px), dab de gomme de 5 px posé autour du point 0 :
       * **quatorze positions sur vingt-quatre** rendent `materialisee: true` en
       * retirant **0 px** d'encre, pour un aperçu qui en creuse 145 à 691. Deux
       * d'entre elles rendent même `mordus 0` (la morsure est dans le disque, au
       * delà du point 0 : personne ne la voit). Les positions déjà fidèles — celles
       * que le refus « bande plus fine que le pas » garde depuis le 17/09 matin —
       * retirent 65 à 84 % de ce que l'aperçu promet.
       *
       * ⚠️ LA GRANDEUR EST UNE FRACTION DE CE QUE L'APERÇU PROMET, et pas une
       * quantité absolue : la morsure d'un dab varie d'un facteur 5 entre la plus
       * petite position (un coin de disque, 145 px) et la plus grande (un dab de
       * 20 px en travers, 691 px), donc un seuil unique en px serait soit muet sur
       * les unes, soit impossible pour les autres. Le rapport, lui, est une
       * propriété du MÉCANISME.
       */
      const YG = 420
      /** Le point 0 du trait — l'embout rond, le sujet du cas. */
      const X0G = 420
      /** 25 px : le MAXIMUM du Stylo technique, donc un disque d'embout de 12,5 px
       * de rayon — deux fois la gomme fine, « une gomme de diamètre plus petit ». */
      const TAILLE_G = 25
      /** 8 subdivisions sur 560 px : ~70 px de pas, quatorze fois le dab. */
      const SUBDIV_G = 8
      /** LE DAB : 5 px de long, quatre points — « à chaque gomme posée ». */
      const LONG_G = 5
      /** Les deux gommes du constat : plus fine que l'arrondi, et moitié moins. */
      const GOMMES_G = [GOMME_FINE, 20]
      /** Les positions du dab relativement au point 0, en px écran. Négatif =
       * AVANT le début du trait, donc dans le disque d'embout et au-delà du
       * point 0 — le cas que personne ne voit. 45 tombe au milieu du premier pas. */
      const DXS_G = [-12, -6, 0, 6, 12, 45]
      /** Sur l'axe, et 8 px au-dessus — un frôlement d'arrondi. */
      const DYS_G = [0, 8]
      /**
       * LA FRACTION DE L'APERÇU QUE LE DOCUMENT DOIT PERDRE — **40 %**, ANNONCÉE
       * AVANT LA MESURE.
       *
       * D'où vient le chiffre, et pourquoi il n'est pas 100 % : la mesure d'écran
       * SUR-ESTIME la morsure de deux façons connues — l'anneau du curseur de
       * gomme masque de l'encre qu'il n'efface pas (c'est le +284 px du
       * doc-comment en tête de ce banc), et les bords antialiasés comptent des px
       * partiels des deux côtés. Les positions dont on sait DÉJÀ qu'elles sont
       * fidèles (celles que le refus « bande plus fine que le pas » garde) rendent
       * 65 à 84 % sur cette même scène. Le seuil est posé SOUS le pire de ces
       * rapports et très au-dessus des **0 à 1 %** que HEAD rend aux positions du
       * constat : il sépare « la morsure est rendue » de « elle est avalée par le
       * disque d'embout », sans dépendre d'un liseré.
       */
      const RETIRE_FRAC = 0.4
      /** CE QUE L'APERÇU DOIT PROMETTRE pour que la position exerce quelque chose,
       * en px d'écran : **100**. Sans cette prémisse, un cas vert ne prouverait que
       * l'absence de promesse — une gomme qui ne creuse rien n'a rien à tenir. */
      const APERCU_MIN_G = 100
      /** Le budget moteur du bloc, en ms — celui du 5bis-B, pour la même raison. */
      const MS_MAX_G = 30
      const FEN_G = [X0G - 40, YG - 40, X0G + 90, YG + 40]
      /** Le trait n'a qu'UN tracé non-gomme et 27 flottants : `couleur` le
       * refuserait (plancher de 30, cf. le 5bis-F, même raison, même remède). */
      const couleurG = (p) =>
        p.evaluate(() => {
          const v = window.__encre.strokes.filter((s) => !s.deleted && !s.erase)
          const s = v[v.length - 1]
          return `#${(s.color >>> 0).toString(16).padStart(6, '0')}`
        })
      /** La scène : un seul trait à embout rond plein, posé au Stylo technique. */
      const planterG = async (subdiv = SUBDIV_G) => {
        await recharger(page, { query: SEMIS })
        const kind = await choisirOutil(page, 'technique')
        const taille = await reglerTaille(page, TAILLE_G)
        await verrouEpaisseur(page, false)
        await tracer(page, cdp, X0G, YG, 980, YG, subdiv)
        return { kind, taille }
      }
      /**
       * UN DAB POSÉ, MESURÉ DES DEUX CÔTÉS — l'aperçu pendant le geste (l'ÉCRAN,
       * seul instrument qui voie une morsure creusée par le depth, n°160) et le
       * document après le relâché (l'EXPORT).
       */
      const dabG = async (hexG, cx, cy, taille, long = LONG_G, fen = FEN_G) => {
        const avantEcran = encreEcran(await ecran(page, hexG, fen))
        const avant = await releve(page, hexG, fen)
        await choisirOutil(page, 'gomme')
        await reglerTaille(page, taille)
        const pts = segment(cx, cy, cx + long, cy, Math.max(4, Math.round(long / 5)), 0.9)
        const oG = await obstacle(page, pts)
        if (oG !== null) throw new Error(`le dab de gomme ne va pas au canvas : ${oG}`)
        // LE GESTE EST LAISSÉ EN COURS : l'aperçu ne vit que là, et c'est lui qui
        // promet l'effacement à Reda.
        await geste(cdp, pts, { type: 'pen', sansRelache: true })
        await frame(page, 3)
        const apercu = avantEcran - encreEcran(await ecran(page, hexG, fen))
        await relacher(cdp, cx + long, cy, 'pen')
        await reposer(page, 700)
        const b = await bilan(page)
        const d = await doc(page)
        const apres = await releve(page, hexG, fen)
        return {
          apercu,
          retire: avant.n - apres.n,
          materialisee: b.materialisee,
          refus: b.refus,
          mordus: b.mordus,
          coupes: b.coupes,
          bandes: d.bandes,
          ms: b.ms,
        }
      }

      const relevesG = []
      let pasG = null
      let brosseG = ''
      let epBout = -1
      let epMilieu = -1
      for (const taille of GOMMES_G) {
        for (const dy of DYS_G) {
          for (const dx of DXS_G) {
            const dep = await planterG()
            const hexG = await couleurG(page)
            if (pasG === null) {
              pasG = await pasDuTrait(page)
              const g0 = await grille(page, hexG, FEN_G)
              // Le disque d'embout se prouve au PIXEL : deux colonnes, l'une à
              // deux px du bout, l'autre loin. Un fuseau les sépare, un embout
              // rond plein les égalise.
              epBout = epaisseurColonne(g0, X0G + 2)
              epMilieu = epaisseurColonne(g0, X0G + 80)
              brosseG = `${dep.kind} ${dep.taille} px`
            }
            relevesG.push({ taille, dx, dy, ...(await dabG(hexG, X0G + dx, YG - dy, taille)) })
          }
        }
      }
      msEmbout = Math.max(...relevesG.map((r) => r.ms))
      const ratio = (r) => (r.apercu > 0 ? r.retire / r.apercu : 0)
      const manques = relevesG.filter((r) => ratio(r) < RETIRE_FRAC)
      coupesEmbout = relevesG
        .filter((r) => r.materialisee === true)
        .map((r) => ({ nom: `g${r.taille}/${r.dx},${r.dy}`, frac: ratio(r) }))
      const detailG = relevesG
        .map(
          (r) =>
            `g${r.taille}/${r.dx},${r.dy}:{${r.materialisee ? 'coupe' : 'bande'} ${r.retire}/${r.apercu}=${(100 * ratio(r)).toFixed(0)}% m${r.mordus} b${r.bandes}}`,
        )
        .join(' ')

      j.cas(
        'prémisse · la brosse a un EMBOUT ROND PLEIN, sans fuseau — sinon la classe ne peut pas se montrer',
        'le trait est aussi épais à deux px de son début qu’en plein milieu (moins de 3 px d’écart)',
        `brosse ${brosseG} · épaisseur au bout ${epBout} px · au milieu ${epMilieu} px`,
        epBout > 0 && Math.abs(epBout - epMilieu) <= 3,
      )
      j.cas(
        'prémisse · le pas du trait est LÂCHE devant le dab — la morsure tient entre deux points',
        `pas médian > ${LONG_G + 2 * 10} px (le dab plus le diamètre de la plus grosse gomme)`,
        `${pasG.n} points · pas médian ${pasG.median} px · dab ${LONG_G} px · gommes ${GOMMES_G.join(' et ')} px`,
        pasG.median > LONG_G + 20,
      )
      // ⚠️ SANS CETTE PRÉMISSE, LE CAS SUIVANT SERAIT VERT PAR VACUITÉ : un aperçu
      // qui ne creuse rien ne promet rien, donc il n'y a rien à tenir au relâché.
      j.cas(
        'prémisse · à CHAQUE position, l’APERÇU entame vraiment le trait',
        `au moins ${APERCU_MIN_G} px d’encre en moins à l’écran pendant le geste, aux ${relevesG.length} positions`,
        relevesG.map((r) => `g${r.taille}/${r.dx},${r.dy}:${r.apercu}`).join(' '),
        relevesG.length === GOMMES_G.length * DYS_G.length * DXS_G.length &&
          relevesG.every((r) => r.apercu >= APERCU_MIN_G),
      )
      // ⚠️ LE CAS DE REDA DU 17/09 AU SOIR, AU PIXEL. C'est celui-ci qui rougit sur
      // HEAD : quatorze positions sur vingt-quatre à 0 % pour un aperçu de 145-691.
      j.cas(
        'LE CONSTAT DE REDA (17/09 soir) · au bord d’un EMBOUT ROND, l’encre part vraiment',
        `le document perd au moins ${(100 * RETIRE_FRAC).toFixed(0)} % de ce que l’aperçu promet, aux ${relevesG.length} positions (HEAD : 14 d’entre elles rendent 0 %)`,
        `${manques.length} position(s) sous le seuil · ${detailG}`,
        manques.length === 0,
      )
      // ⚠️ ET LE COROLLAIRE QUI NOMME LE MÉCANISME : une découpe qui ne retire rien
      // est le défaut ; garder la bande est la réponse, à condition de DIRE pourquoi
      // (une gomme silencieuse est un état sans indicateur, règle UX de Reda).
      /**
       * LE LISERÉ TOLÉRÉ (4c) — une cause d'échantillonnage de la même table : T1 a
       * tenu pour pleine une section prise à un px de dessin près. Aucun geste de
       * banc ne le déclenchait ; le trait NEUF (échantillonnage et contour v2,
       * A38) le déclenche ici, à UNE position — la gomme de 20 px posée 45 px
       * au-delà du bout rond, sur l'axe. Mécanisme NON isolé : il est donc
       * accepté à CETTE position seule (leçon n°166 — un filet ne s'élargit pas
       * au-delà de ce qu'on a vu), et la position est IMPRIMÉE : s'il gagne une
       * autre position, ou disparaît de celle-ci, le cas le dira. Bande gardée,
       * cause nommée : l'issue sûre, la même qu'au témoin.
       */
      const lisereIci = (r) => r.taille === 20 && r.dx === 45 && r.dy === 0
      const liseres = relevesG.filter((r) => r.refus === 'frontière de découpe (liseré toléré)')
      j.note(`la règle · « liseré toléré » vu à : ${liseres.length ? liseres.map((r) => `g${r.taille}/${r.dx},${r.dy}`).join(' ') : 'aucune position'}`)
      j.cas(
        'la règle · ce qui n’est pas découpé garde la BANDE, avec une cause NOMMÉE',
        'chaque refus porte une des causes d’échantillonnage et laisse une bande au document ; chaque découpe n’en laisse aucune',
        detailG,
        relevesG.every((r) =>
          r.materialisee === false
            ? (['bande plus fine que le pas du trait', 'embout rond mordu en partie', 'morsure partielle (la découpe n’est exacte que sur une traversée pleine)'].includes(
                r.refus,
              ) || (r.refus === 'frontière de découpe (liseré toléré)' && lisereIci(r))) && r.bandes === 1
            : r.refus === null && r.bandes === 0,
        ),
      )
      j.cas(
        'LE RELÂCHÉ NE GÈLE PAS · le garde de l’embout coûte ce qu’il annonce',
        `coût moteur < ${MS_MAX_G} ms au pire des ${relevesG.length} dabs (budget de relâché : ${BUDGET_MS} ms)`,
        `pire ${msEmbout.toFixed(1)} ms · [${relevesG.map((r) => r.ms.toFixed(1)).join(', ')}]`,
        msEmbout >= 0 && msEmbout < MS_MAX_G,
      )

      // ── LA POLARITÉ 1 : le bout ENTIÈREMENT AVALÉ par une grosse gomme. Le
      //    survivant ne contient PLUS le point 0, donc son rayon plein ne recouvre
      //    rien : le refus D'EMBOUT ne doit pas tomber. Sans ce cas, un correctif
      //    qui refuserait tout ce qui approche un embout rendrait le constat vert
      //    pour rien.
      //
      //    ⚠️ ET LE RÉSULTAT SE JUGE À LA FORME, QUEL QUE SOIT LE MÉCANISME (garde,
      //    round 1 de la tranche 4c). La version précédente acceptait la découpe
      //    sur un TOTAL (« l'encre part ») : or cette découpe rongeait HORS de la
      //    bande — un total ne le voit pas (n°122). Trois captures, AVANT / PENDANT
      //    / APRÈS, au même endroit : « rongé » = effacé après sans l'être pendant,
      //    « rebouché » = effacé pendant et revenu après, chacun à plus d'un pixel
      //    du bord de ce que l'aperçu creusait, rapporté à l'aire creusée. L'anneau
      //    du curseur est le même pendant et après (la pointe n'a pas bougé) : il
      //    s'annule dans la différence.
      const GOMME_AVALE = 60
      const FORME_MAX_A = 0.1
      {
        await planterG()
        const hexA = await couleurG(page)
        const gAv = await ecran(page, hexA, FEN_G)
        await choisirOutil(page, 'gomme')
        await reglerTaille(page, GOMME_AVALE)
        const cxA = X0G - 10
        const ptsA = segment(cxA, YG, cxA + LONG_G, YG, Math.max(4, Math.round(LONG_G / 5)), 0.9)
        const oA = await obstacle(page, ptsA)
        if (oA !== null) throw new Error(`le dab de gomme ne va pas au canvas : ${oA}`)
        await geste(cdp, ptsA, { type: 'pen', sansRelache: true })
        await frame(page, 3)
        const gP = await ecran(page, hexA, FEN_G)
        await relacher(cdp, cxA + LONG_G, YG, 'pen')
        await reposer(page, 700)
        const bA = await bilan(page)
        const dA = await doc(page)
        const gAp = await ecran(page, hexA, FEN_G)
        const hA = gAv.out.length
        const wA = gAv.out[0].length
        const at = (g, x, y) => x >= 0 && y >= 0 && x < wA && y < hA && g.out[y][x] === 1
        const creuse = (x, y) => at(gAv, x, y) && !at(gP, x, y)
        const voisin = (x, y, f) => {
          for (let yy = y - 1; yy <= y + 1; yy++) for (let xx = x - 1; xx <= x + 1; xx++) if (f(xx, yy)) return true
          return false
        }
        let aireA = 0
        let rongeA = 0
        let reboucheA = 0
        for (let y = 0; y < hA; y++) {
          for (let x = 0; x < wA; x++) {
            if (creuse(x, y)) aireA++
            if (at(gP, x, y) && !at(gAp, x, y) && !voisin(x, y, creuse)) rongeA++
            if (creuse(x, y) && at(gAp, x, y) && !voisin(x, y, (xx, yy) => at(gAv, xx, yy) && !creuse(xx, yy))) reboucheA++
          }
        }
        j.cas(
          'la POLARITÉ · un bout ENTIÈREMENT couvert n’est PAS refusé au titre de l’EMBOUT, et ce qui reste a la FORME de l’aperçu',
          `aucun refus « embout rond mordu en partie » ; rongé hors de l’aperçu et rebouché dedans < ${100 * FORME_MAX_A} % de l’aire creusée, quel que soit le mécanisme`,
          `gomme ${GOMME_AVALE} en ${cxA} · aire creusée ${aireA} · rongé ${rongeA} · rebouché ${reboucheA} · ${JSON.stringify({ mat: bA.materialisee, refus: bA.refus, coupes: bA.coupes, bandes: dA.bandes })}`,
          bA.refus !== 'embout rond mordu en partie' &&
            aireA > 0 &&
            rongeA / aireA < FORME_MAX_A &&
            reboucheA / aireA < FORME_MAX_A,
        )
      }
      // ── LE RELEVÉ NON ASSERTÉ DE LA RÉSERVE n°160 : un frôlement qui couvre DEUX
      //    points d'un tracé lâche. Il échappe par construction au refus « points
      //    trop espacés », qui exige un point ISOLÉ, et on veut son chiffre au
      //    journal plutôt qu'une supposition. Mesuré à l'écriture : 890 px retirés
      //    sur 969 promis, soit 92 %, AU-DESSUS des 65-84 % des positions déjà
      //    fidèles — c'est ce chiffre qui interdit d'élargir le refus.
      {
        await planterG()
        const hexL = await couleurG(page)
        // Fenêtre ÉLARGIE pour ce relevé-là : le dab de 80 px sort de celle du
        // balayage, et une fenêtre qui coupe la morsure mesurerait autre chose.
        const rL = await dabG(hexL, X0G + 80, YG - 10, GOMME_FINE, 80, [X0G + 60, YG - 40, X0G + 190, YG + 40])
        j.cas(
          'relevé (NON ASSERTÉ) · un frôlement qui couvre DEUX points d’un tracé lâche',
          'aucune exigence : c’est la réserve écrite de la leçon n°160, et son chiffre sert à décider si le refus doit s’élargir',
          `long 80 px à 10 px de l’axe · retiré ${rL.retire} / aperçu ${rL.apercu} = ${(100 * ratio(rL)).toFixed(0)} % · ${rL.materialisee ? 'DÉCOUPE' : `bande(${rL.refus})`}`,
          true,
        )
      }

      // ── LA POLARITÉ 2 : UN DAB DE BORD, à la même abscisse, sur le MÊME trait
      //    échantillonné SERRÉ. C'est le PAS qui décide (leçon n°160) : à 220
      //    subdivisions chaque point voit la bande, la découpe est fidèle, et elle
      //    doit rester. C'est la polarité qui garde la classe (2) d'être un veto.
      //
      // ⚠️ LE DAB EST DÉCALÉ DE 10 px, ET CE N'EST PAS UN CONFORT. Sur l'AXE, la
      //    morsure d'un dab plus étroit que le trait est INTÉRIEURE : l'intervalle
      //    pris ne touche aucun bord de la section, donc son complément a DEUX
      //    composantes, et T2 les apparie à un seul ruban ouvert qui reprend la
      //    pleine largeur. MESURÉ sur le trait DENSE, à dab et gomme identiques,
      //    la seule différence étant les 10 px de décalage : **6 px retirés sur
      //    l'axe contre 49 px au bord** — la densité ne sauve pas ce cas-là. C'est
      //    un TROISIÈME mécanisme, distinct des deux que cette tranche ferme ; il
      //    est SIGNALÉ, pas corrigé ici (protocole §1 : un correctif, un diff). La
      //    polarité prend donc la morsure de BORD, celle que le dépôt sait déjà
      //    rendre juste (cas 5ter, 52 → 28 px).
      {
        await planterG(220)
        const pasSerreG = await pasDuTrait(page)
        const hexS = await couleurG(page)
        const rS = await dabG(hexS, X0G + 45, YG - 10, GOMME_FINE)
        j.cas(
          'prémisse · le même trait échantillonné SERRÉ est plus fin que la gomme',
          `pas médian < ${GOMME_FINE} px (c’est la POLARITÉ du cas)`,
          `${pasSerreG.n} points · pas médian ${pasSerreG.median} px · gomme ${GOMME_FINE} px`,
          pasSerreG.median < GOMME_FINE,
        )
        // ⚠️ CE CAS NE PROMET QUE LA DÉCISION, PAS LA FRACTION — et ce n'est pas une
        //    précaution de style, c'est une LIMITE DE L'INSTRUMENT, mesurée. Le
        //    biais de la mesure d'écran (l'anneau du curseur, les bords
        //    antialiasés) est un DÉCALAGE À PEU PRÈS CONSTANT, pas un facteur : à
        //    profondeur et densité égales, l'écart `aperçu − retiré` vaut
        //    **188, 193, 189 et 189 px** pour des morsures de 5, 20, 60 et 200 px
        //    de long. La FRACTION s'effondre donc mécaniquement sur une morsure
        //    courte (21 %, 47 %, 75 %, 91 %) sans que le moteur perde quoi que ce
        //    soit. Elle reste le bon discriminant là où l'écart est ÉNORME devant
        //    ce biais (le balayage ci-dessus : 0 % contre 43-85 %), et elle ne
        //    l'est pas ici. Ce que ce cas garde est donc ce qu'il mesure : les
        //    deux refus de cette tranche sont des BORNES, pas des vetos.
        // ⚠️ ARBITRAGE DU 18/09 : la densité ne décide plus. Une morsure de BORD
        //    prend des sections partielles, donc elle garde la bande même sur un
        //    tracé à 220 subdivisions — et l'encre part quand même, c'est ce que le
        //    cas vérifie désormais.
        j.cas(
          '…et le MÊME dab sur le trait serré garde la bande AUSSI — la densité ne décide plus',
          `materialisee false, la cause de la morsure partielle, et au moins ${(100 * RETIRE_FRAC).toFixed(0)} % de ce que l’aperçu promet`,
          `retiré ${rS.retire} / aperçu ${rS.apercu} = ${(100 * ratio(rS)).toFixed(0)} % · ${JSON.stringify({ mat: rS.materialisee, refus: rS.refus, coupes: rS.coupes, bandes: rS.bandes })}`,
          rS.materialisee === false && rS.refus === 'morsure partielle (la découpe n’est exacte que sur une traversée pleine)' && ratio(rS) >= RETIRE_FRAC,
        )
      }

      // ── LE TROISIÈME TROU, FERMÉ PAR LA RÈGLE UNIQUE, ET CHIFFRÉ AU JOURNAL.
      //    Même trait dense, même gomme, même abscisse que la polarité juste
      //    au-dessus : seul le décalage change. Sur l'AXE, l'intervalle pris ne
      //    touche aucun bord, son complément a DEUX composantes, et T2 les rabattait
      //    sur un ruban de pleine largeur — la fente se refermait, 6 px rendus
      //    contre 49 px au bord, sur le MÊME tracé, la densité n'y pouvant rien.
      //    Un intervalle strictement intérieur n'est pas PLEIN : la règle du 18/09
      //    le refuse comme tout le reste, sans avoir eu à le nommer.
      //
      // ⚠️ LA GRANDEUR RELEVÉE EST L'ENTAILLE, PAS LA FRACTION, et c'est mesuré :
      //    sur cette position la fraction est BRUITÉE d'un run à l'autre (6/466
      //    puis 49/331 sur deux builds qui ne la touchent pas), parce que la
      //    morsure est courte devant le biais constant de la mesure d'écran.
      //    « La fente reste-t-elle ouverte ? » ne l'est pas.
      {
        await planterG(220)
        const hexI = await couleurG(page)
        const rI = await dabG(hexI, X0G + 45, YG, GOMME_FINE)
        const entI = entailleA(await grille(page, hexI, FEN_G), YG, X0G + 45 + 8)
        j.cas(
          'relevé (NON ASSERTÉ) · la morsure INTÉRIEURE, le troisième trou — FERMÉ par la règle unique',
          'aucune exigence : un refus taillé pour ce seul cas avait été écrit puis retiré (il faisait basculer le 5ter et la traversée du cas 1 sans le dire) ; la règle du 18/09 le couvre sans cas particulier — fente 19 px là où le moteur en laissait 0, 242 px retirés contre 6',
          `sur l’AXE du trait dense · fente ${entI} px · retiré ${rI.retire} / aperçu ${rI.apercu} · ${JSON.stringify({ mat: rI.materialisee, refus: rI.refus, coupes: rI.coupes, bandes: rI.bandes })}`,
          true,
        )
      }
    }
    /* ══ 5bis-H. LA TRAVERSÉE EN BIAIS (constat de Reda, 18/09 — le N de son tag) ══ */
    {
      /**
       * ⚠️ CE QUE CE CAS ATTRAPE — UNE DÉCOUPE JUSTE EN QUANTITÉ ET FAUSSE EN FORME.
       *
       * Reda gomme la diagonale du N de son tag avec une petite gomme, EN TRAVERS.
       * L'aperçu creuse une entaille nette ; le relâché laisse un biseau ONDULÉ.
       * L'encre retirée, elle, est presque juste — 964 à 1092 px, l'ordre de
       * grandeur de l'aperçu. **Un compteur d'encre ne peut donc pas voir ce
       * défaut** (leçon n°122), et c'est pourquoi ce bloc mesure une FORME.
       *
       * LE MÉCANISME : la bande traverse la LARGEUR du trait, donc son intervalle
       * CHANGE d'un point au suivant ([−1, −0,2] puis [0,3, 1]). Les points de
       * ruban que T2 pose sautent latéralement d'un pas à l'autre, et
       * `tessellateStroke` lisse ces sauts en VAGUE. C'est un cas de plus de la
       * même famille, et c'est ce bloc qui a achevé de montrer qu'il fallait une
       * RÈGLE et non des cas : depuis l'arbitrage du 18/09, toute section partielle
       * garde la bande, celle-ci comprise. Ce que le bloc mesure n'est donc plus
       * « quel mécanisme a tourné » mais **la FORME rendue**, la seule grandeur qui
       * distingue une entaille d'un biseau ondulé — un compteur d'encre n'y arrive
       * pas, l'encre retirée étant presque juste (leçon n°122).
       *
       * MESURÉ SUR 6246631, Stylo technique 25 à 8 subdivisions, pas 70 px, gomme
       * 12, traversée à 20° : les positions +35, +70 et +85 DÉCOUPAIENT, et les
       * morceaux survivants portaient un rayon allant de 5,2 à 12,5 px là où le
       * parent l'avait constant — **453 à 482 px d'encre rongés HORS de la bande et
       * 572 à 590 px rebouchés DEDANS**, pour une aire de 1122 px. À 45° et à 70°,
       * la bande était déjà gardée et la forme était juste.
       *
       * ⚠️ LA GRANDEUR EST DOUBLE, et aucune des deux ne se déduit de l'autre :
       * l'encre RONGÉE À TORT (de l'encre disparue HORS de la bande) et l'encre
       * REBOUCHÉE (de l'encre restée DANS la bande). Une vague fait les deux, et un
       * total d'encre les compense.
       */
      const YH = 420
      const X0H = 420
      const TAILLE_H = 25
      const SUBDIV_H = 8
      /** Demi-course de la gomme : 55 px le long du trait pour 20 en travers, soit
       * ~20° — l'angle du constat, celui où la découpe passe et ondule. */
      const [DXH, DYH] = [55, 20]
      /** Les trois positions qui DÉCOUPENT sur 6246631. */
      const DS_H = [35, 70, 85]
      /**
       * LA PART TOLÉRÉE, en fraction de l'aire de la bande sur le trait :
       * **10 %**, ANNONCÉE AVANT LA MESURE. D'où vient le chiffre : les deux
       * mécanismes diffèrent structurellement d'un liseré — le tranchage net recule
       * son plan d'environ 0,7 px à chaque bout — et la rastérisation en ajoute un
       * autre. Sur une bande de 12 px de large et 110 de long, 10 % valent ~130 px,
       * soit un liseré d'un px sur tout le tour. La vague, elle, ronge des
       * CENTAINES de px.
       */
      const FORME_MAX = 0.1
      const couleurH = (p) =>
        p.evaluate(() => {
          const v = window.__encre.strokes.filter((s) => !s.deleted && !s.erase)
          const s = v[v.length - 1]
          return `#${(s.color >>> 0).toString(16).padStart(6, '0')}`
        })
      /**
       * LE RAYON RÉEL DE LA BANDE, MESURÉ À L'IMAGE — et surtout PAS lu sur le
       * document : `StrokeRec.points` porte la PRESSION, pas le rayon, tant que
       * `brush.bakedRadius` est faux. La première version de ce cas lisait 0,9 px
       * pour une gomme de 12 et rendait toute la mesure de forme absurde ; 0,9 est
       * la pression que le pilote pose. Seuls les MORCEAUX d'une découpe portent un
       * rayon baké, et une bande gardée n'en est pas un.
       *
       * On le prend donc là où il est visible : une traversée PERPENDICULAIRE
       * ouvre sur la ligne de l'axe une plage de papier large de deux rayons,
       * capsule comprise, que les deux mécanismes creusent pareil.
       *
       * ⚠️ CE QU'ELLE REND EST LE RAYON DE LA MORSURE VISIBLE, PAS LE RAYON
       * GÉOMÉTRIQUE, et c'est bien celui qu'il faut : une plage de PAPIER inclut
       * le liseré antialiasé de ses deux bords, que le seuil de couleur range du
       * côté papier. Mesuré : **8 px pour une gomme réglée à 12**, soit ~2 px de
       * liseré par bord. Comme toute la mesure de forme compare des PIXELS à cette
       * même capsule, c'est le rayon visible qui la rend juste — et la polarité
       * droite le confirme en rendant 0 rongé et 0 rebouché.
       */
      const rayonDeLEntaille = (g) => entailleLigne(g, YH) / 2
      /**
       * LA FORME, PAR DIFFÉRENCE DE DEUX GRILLES D'EXPORT — trois compteurs sur la
       * même boucle : l'aire de la bande sur le trait (le dénominateur), l'encre
       * disparue HORS de la bande, et l'encre restée DEDANS. La « bande » est la
       * CAPSULE du segment de gomme, embouts ronds compris, d'où la projection
       * bornée. Le tampon de 1 px de part et d'autre du bord écarte l'antialiasing
       * sans rien cacher : la vague se joue sur des dizaines de px.
       */
      const formeH = (gAv, gAp, seg, R) => {
        const [ax, ay, bx, by] = seg
        const dx = bx - ax
        const dy = by - ay
        const l2 = dx * dx + dy * dy
        let aire = 0
        let ronge = 0
        let rebouche = 0
        for (let y = gAv.fen[1]; y <= gAv.fen[3]; y++) {
          for (let x = gAv.fen[0]; x <= gAv.fen[2]; x++) {
            const av = gAv.out[y - gAv.fen[1]][x - gAv.fen[0]]
            const ap = gAp.out[y - gAp.fen[1]][x - gAp.fen[0]]
            const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0
            const qx = ax + dx * t - x
            const qy = ay + dy * t - y
            const d = Math.hypot(qx, qy)
            if (av === 1 && d <= R) aire++
            if (av === 1 && ap === 0 && d > R + 1) ronge++
            if (ap === 1 && d <= R - 1) rebouche++
          }
        }
        return { aire, ronge, rebouche }
      }
      /**
       * ⚠️ ELLE VÉRIFIE QUE SON TRAIT EST POSÉ, et ce n'est pas de la ceinture :
       * un tap sur un outil DÉJÀ actif ouvre son popover, et le geste suivant est
       * alors dépensé à le refermer sans dessiner (constat n°32). Mesuré ici : la
       * scène du bloc est arrivée VIDE, `couleurH` est tombée sur le trait de la
       * graine, et le rayon mesuré valait 70,5 px — toute la mesure de forme s'y
       * est effondrée sans que rien ne le dise. On retrace une fois plutôt que de
       * mesurer un geste qui n'a pas eu lieu (leçon n°155 : le remède est dans
       * l'instrument).
       */
      const compteH = () => page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted && !s.erase).length)
      const planterH = async () => {
        await recharger(page, { query: SEMIS })
        await choisirOutil(page, 'technique')
        await reglerTaille(page, TAILLE_H)
        await verrouEpaisseur(page, false)
        const av = await compteH()
        await tracer(page, cdp, X0H, YH, 980, YH, SUBDIV_H)
        if ((await compteH()) === av) await tracer(page, cdp, X0H, YH, 980, YH, SUBDIV_H)
        return (await compteH()) - av
      }
      /** LA TRAVERSÉE : les deux grilles et le segment, la FORME se calcule après —
       * le rayon qui la normalise est lui-même mesuré sur l'une d'elles. */
      const traverseeH = async (hexH, cx, dx, dy) => {
        const FEN_H = [cx - 70, YH - 50, cx + 70, YH + 50]
        const gAv = await grille(page, hexH, FEN_H)
        await choisirOutil(page, 'gomme')
        await reglerTaille(page, GOMME_FINE)
        const pts = segment(cx - dx, YH - dy, cx + dx, YH + dy, 12, 0.9)
        const oH = await obstacle(page, pts)
        if (oH !== null) throw new Error(`la gomme ne va pas au canvas : ${oH}`)
        await geste(cdp, pts, { type: 'pen' })
        await reposer(page, 700)
        const b = await bilan(page)
        const gAp = await grille(page, hexH, FEN_H)
        return { gAv, gAp, seg: [cx - dx, YH - dy, cx + dx, YH + dy], materialisee: b.materialisee, refus: b.refus, ms: b.ms }
      }

      // LA TRAVERSÉE DROITE D'ABORD : elle donne le rayon, et elle est ensuite la
      // POLARITÉ du bloc — même gomme, même endroit, même mesure, seul l'angle
      // change entre elle et les trois obliques.
      const poseH = await planterH()
      j.cas(
        'prémisse · la scène du bloc porte bien SON trait — un geste dépensé à refermer un popover ne mesure rien',
        'exactement un trait de plus au document après le tracé',
        `traits ajoutés : ${poseH}`,
        poseH === 1,
      )
      const tP = await traverseeH(await couleurH(page), X0H + 280 + 70, 0, 45)
      const RH = rayonDeLEntaille(tP.gAp)
      j.cas(
        'prémisse · le RAYON de la bande est MESURÉ à l’image, jamais lu du document',
        `une demi-entaille entre ${GOMME_FINE / 2 - 2} et ${GOMME_FINE / 2 + 3} px sur une traversée droite — le rayon VISIBLE, liseré antialiasé compris (le document, lui, porte la PRESSION)`,
        `rayon ${RH} px pour une gomme réglée à ${GOMME_FINE} px`,
        RH >= GOMME_FINE / 2 - 2 && RH <= GOMME_FINE / 2 + 3,
      )

      const relevesH = []
      for (const d of DS_H) {
        await planterH()
        const t = await traverseeH(await couleurH(page), X0H + 280 + d, DXH, DYH)
        relevesH.push({ d, materialisee: t.materialisee, refus: t.refus, ...formeH(t.gAv, t.gAp, t.seg, RH) })
      }
      const detailH = relevesH
        .map(
          (r) =>
            `+${r.d}:{${r.materialisee ? 'coupe' : 'bande'} aire ${r.aire} rongé ${r.ronge} rebouché ${r.rebouche}}`,
        )
        .join(' ')
      j.cas(
        'prémisse · la bande recouvre bien de l’encre aux trois positions',
        'au moins 400 px d’encre sous la capsule de la gomme, sinon la traversée n’exerce rien',
        relevesH.map((r) => `+${r.d}:${r.aire}`).join(' '),
        relevesH.length === DS_H.length && relevesH.every((r) => r.aire >= 400),
      )
      // ⚠️ LE CAS DE REDA DU 18/09, EN FORME. Sur 6246631 la vague ronge des
      // centaines de px HORS de la bande, pour une encre retirée presque juste.
      j.cas(
        'LE CONSTAT DE REDA (18/09) · une traversée EN BIAIS ne ronge rien hors de la bande',
        `moins de ${100 * FORME_MAX} % de l’aire de la bande en encre disparue HORS d’elle, aux trois positions`,
        detailH,
        relevesH.every((r) => r.aire > 0 && r.ronge / r.aire < FORME_MAX),
      )
      j.cas(
        '…et elle ne laisse rien DANS la bande non plus — l’entaille de l’aperçu, au pixel',
        `moins de ${100 * FORME_MAX} % de l’aire de la bande en encre restée DEDANS`,
        detailH,
        relevesH.every((r) => r.aire > 0 && r.rebouche / r.aire < FORME_MAX),
      )
      // ── LA POLARITÉ LOCALE : la MÊME gomme, à la MÊME position, mais DROITE.
      //    Elle doit rendre la même forme juste — sinon le cas ne mesurerait que
      //    la difficulté de la mesure. Les deux autres polarités (le cas 5ter, qui
      //    longe le bord, et la traversée franche du 5bis-F) vivent à leur place et
      //    ne sont pas dupliquées ici.
      {
        const rP = { materialisee: tP.materialisee, refus: tP.refus, ...formeH(tP.gAv, tP.gAp, tP.seg, RH) }
        j.cas(
          'la POLARITÉ · la MÊME gomme DROITE, au MÊME endroit, rend une forme juste',
          `rongé et rebouché sous ${100 * FORME_MAX} % de l’aire`,
          `{${rP.materialisee ? 'coupe' : `bande(${rP.refus})`} aire ${rP.aire} rongé ${rP.ronge} rebouché ${rP.rebouche}}`,
          rP.aire > 0 && rP.ronge / rP.aire < FORME_MAX && rP.rebouche / rP.aire < FORME_MAX,
        )
      }
    }
    /* ══ 5bis-B. LE BUDGET DE SOUS-ÉCHANTILLONNAGE (garde adverse, 17/09) ══ */
    {
      /**
       * ⚠️ CE QUE CE CAS ATTRAPE — LE PRIX DU GARDE PRÉCÉDENT, PAS SA JUSTESSE.
       *
       * `bandeInvisibleAT1` sous-échantillonne le trait à la finesse de la BANDE
       * sur tout segment aux deux sections vides dont la bbox ÉLARGIE rencontre
       * celle du polygone. Or l'écrémage est la BBOX de la bande, pas la bande :
       * un geste en **U** englobe tout ce qu'il encercle sans en toucher un seul
       * trait, et chaque segment survolé paie `k − 1` sections complètes, chacune
       * en O(sommets du contour). Le produit explose quand le pas du trait est
       * grand DEVANT le rayon de la gomme — c'est-à-dire le geste fin sur un tracé
       * rapide, le cas même pour lequel le garde existe.
       *
       * MESURÉ PAR LA GARDE ADVERSE hors navigateur (64 candidats sous la bbox
       * d'un U, aucun touché) : 22 ms pour une gomme de 40 sur un pas de 12, mais
       * **54 ms pour la gomme PAR DÉFAUT** (14 px, pas 20) — le budget de relâché
       * en vaut 50 —, 222 ms pour la gomme minimale sur un pas de 40, et jusqu'à
       * **37 secondes** quand le plancher de sous-pas prend la main, ce qui arrive
       * dès qu'on a zoomé ~6× depuis le tracé. Un relâché qui gèle est le défaut
       * que toute cette tranche existe pour ne pas produire.
       *
       * LE REMÈDE MESURÉ ICI n'est pas un plafond de `k` — il rendrait le garde
       * muet sur les tracés les plus lâches, c'est-à-dire là où il sert (c'est le
       * plafond de `segTs`, leçon écrite dans `transverse.ts`). C'est un BUDGET DE
       * TRAVAIL par geste : au dépassement, on REFUSE en le nommant, et la bande
       * garde l'aperçu au pixel. La grandeur qui compte est donc le TEMPS.
       *
       * ⚠️ LA SCÈNE EST ADVERSE PAR CONSTRUCTION, et ses trois propriétés sont
       * VÉRIFIÉES et non supposées : 64 candidats (le plafond de traits, pour que
       * ce ne soit pas LUI qui tombe), AUCUN touché, et un pas de trait très large
       * devant la gomme.
       */
      const YB0 = 200
      const YB1 = 578
      /** 64 traits — exactement le plafond `GOMME_BUDGET_TRAITS`, pour que le
       * refus mesuré ne soit pas celui du budget de TRAITS. */
      const TRAITS = 64
      /** 4 subdivisions sur 700 px : ~175 px de pas, soit ~50 fois le rayon de la
       * gomme minimale — c'est ce rapport qui fixe le nombre de sous-points. */
      const SUBDIV_B = 4
      /** La gomme la plus FINE de l'outil : le pire rapport pas/rayon. */
      const GOMME_MIN = 6
      /**
       * LE TEMPS DU RELÂCHÉ, en ms, ANNONCÉ AVANT LA MESURE : **30**, et c'est le
       * bilan du MOTEUR (`__encre.gomme().ms`), jamais le temps mural du banc.
       * D'où vient le chiffre : le budget du relâché est de 50 ms pour une rafale
       * de 20 traits MORDUS ; une scène où la gomme ne touche RIEN doit rester
       * franchement en dessous, sans quoi le travail inutile est devenu la
       * dépense principale.
       */
      const MS_MAX = 30
      /** Le U qui ENCERCLE sans toucher : il longe la gauche, le dessous et la
       * droite de la pile. Ses branches sont hors des traits, sa bbox les contient
       * tous — c'est exactement la configuration que l'écrémage ne sait pas
       * écarter. Beaucoup de points : le contour de la bande est le facteur O() de
       * chaque section virtuelle, donc il fait partie de l'adversité. */
      const uLarge = () => [
        ...segment(200, 150, 200, 690, 120, 0.9),
        ...segment(200, 690, 1100, 690, 120, 0.9).slice(1),
        ...segment(1100, 690, 1100, 150, 120, 0.9).slice(1),
      ]
      const poserPile = async (n) => {
        await recharger(page, { query: SEMIS })
        await choisirOutil(page, 'pinceau')
        await reglerTaille(page, TAILLE)
        await verrouEpaisseur(page, false)
        for (let i = 0; i < n; i++) {
          const y = Math.round(YB0 + ((YB1 - YB0) * i) / (TRAITS - 1))
          await tracer(page, cdp, 300, y, 1000, y, SUBDIV_B)
        }
      }
      const gommerEnU = async () => {
        await choisirOutil(page, 'gomme')
        await reglerTaille(page, GOMME_MIN)
        const u = uLarge()
        const gObsB = await obstacle(page, u)
        if (gObsB !== null) throw new Error(`la gomme ne va pas au canvas : ${gObsB}`)
        await geste(cdp, u, { type: 'pen' })
        await reposer(page, 700)
        return { b: await bilan(page), d: await doc(page) }
      }

      await poserPile(TRAITS)
      const pasB = await pasDuTrait(page)
      const { b: bB, d: dB } = await gommerEnU()

      j.cas(
        'prémisse · la scène est bien ADVERSE — 64 candidats sous la bbox du U, aucun touché',
        `exactement ${TRAITS} candidats (le plafond de traits ne doit PAS être la cause) et 0 mordu`,
        `candidats ${bB.candidats} · mordus ${bB.mordus} · refus ${bB.refus}`,
        bB.candidats === TRAITS && bB.mordus === 0,
      )
      j.cas(
        'prémisse · le pas du trait est très large DEVANT la gomme — c’est lui qui fixe le nombre de sous-points',
        `pas médian > 10 × ${GOMME_MIN} px`,
        `${pasB.n} points · pas médian ${pasB.median} px · gomme ${GOMME_MIN} px`,
        pasB.median > 10 * GOMME_MIN,
      )
      // ⚠️ LE CAS DE LA GARDE, ET SA GRANDEUR EST LE TEMPS. Sans budget, ce même
      // geste paie 15 000 sections virtuelles complètes pour ne rien apprendre.
      j.cas(
        'LE RELÂCHÉ NE GÈLE PAS · le sous-échantillonnage a un BUDGET, et il le tient',
        `coût moteur < ${MS_MAX} ms sur la scène adverse (budget de relâché : 50 ms)`,
        `${bB.ms} ms · ${JSON.stringify(bB)}`,
        bB.ms < MS_MAX,
      )
      j.cas(
        'refus 8 · au dépassement, la cause est NOMMÉE à part et la bande est gardée',
        'materialisee false, refus commençant par « budget de sous-échantillonnage », une bande au document',
        `refus ${bB.refus} · materialisee ${bB.materialisee} · bandes ${dB.bandes}`,
        bB.materialisee === false &&
          typeof bB.refus === 'string' &&
          bB.refus.startsWith('budget de sous-échantillonnage') &&
          dB.bandes === 1,
      )

      // ── LA POLARITÉ : la MÊME gomme, le MÊME U, sur TROIS traits. Le travail
      //    tombe d'un facteur 20 et le budget ne doit PAS se déclencher — sans ce
      //    cas, un budget réglé trop bas refuserait tout et le cas ci-dessus
      //    serait vert pour rien.
      await poserPile(3)
      const { b: b3, d: d3 } = await gommerEnU()
      j.cas(
        'la POLARITÉ · sur 3 traits, le MÊME geste ne déclenche AUCUN refus de budget',
        'aucun refus de budget de sous-échantillonnage, et aucune bande laissée au document',
        `candidats ${b3.candidats} · refus ${b3.refus} · ${b3.ms} ms · bandes ${d3.bandes}`,
        !(typeof b3.refus === 'string' && b3.refus.startsWith('budget de sous-échantillonnage')) && d3.bandes === 0,
      )
    }
    /* ══ 5ter. LA MORSURE PARTIELLE — la gomme longe le BORD sans traverser ══ */
    /** L'épaisseur du trait avant / après la morsure, capturées AU cas. */
    let epaisseurAvant = -1
    let epaisseurApres = -1
    {
      /**
       * LA GOMME LONGE LE BORD d'un trait épais sans le traverser. La découpe
       * transverse sait représenter ça — le complément d'une section est un ruban
       * DÉCALÉ, de demi-largeur — et c'est ce que le cas garde : le trait doit
       * MAIGRIR de la largeur de la gomme, sans être coupé en deux ni rester
       * intact.
       *
       * ⚠️ CE CAS N'EST PAS SENSIBLE AU PAS, et c'est structurel : la gomme court
       * PARALLÈLEMENT au trait, donc la section de CHAQUE point la rencontre.
       * C'est pourquoi il tient sur un tracé ordinaire (24 subdivisions) là où le
       * cas 5bis a dû fabriquer ses deux pas.
       *
       * Mesuré à l'écriture par la sonde du diagnostic, à l'écran COMME à
       * l'export : 54 → 29 px d'épaisseur, aperçu et relâché confondus, écart 0
       * sur huit colonnes. Ce cas-ci, sur sa propre scène, rend 52 → 28.
       */
      const YM = 420
      const GOMME_MORSURE = 16
      // La gomme décalée d'un demi-rayon de trait vers le haut : elle mord le
      // BORD, pas l'axe — décalée de l'épaisseur entière, elle ne mordrait rien.
      const YG = YM - 12
      const FEN_M = [560, YM - 40, 860, YM + 40]
      const XS = [600, 660, 720, 780, 840]
      await recharger(page, { query: SEMIS })
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, TAILLE)
      await verrouEpaisseur(page, false)
      await tracer(page, cdp, 420, YM, 980, YM)
      const hexM = await couleur(page)
      const gM0 = await grille(page, hexM, FEN_M)
      const epAv = XS.map((x) => epaisseurColonne(gM0, x))
      epaisseurAvant = Math.min(...epAv)
      j.cas(
        'prémisse · le trait est bien ÉPAIS avant la morsure, et la fenêtre le contient en entier',
        `au moins ${GOMME_MORSURE + 8} px d’épaisseur sur les cinq colonnes, et moins que la hauteur de la fenêtre`,
        `épaisseurs [${epAv.join(', ')}] px · fenêtre ${FEN_M[3] - FEN_M[1] + 1} px`,
        epaisseurAvant >= GOMME_MORSURE + 8 && Math.max(...epAv) < FEN_M[3] - FEN_M[1] + 1,
      )
      await gommer(page, cdp, 500, YG, 900, YG, GOMME_MORSURE)
      const bM = await bilan(page)
      const dM = await doc(page)
      const gM1 = await grille(page, hexM, FEN_M)
      const epAp = XS.map((x) => epaisseurColonne(gM1, x))
      epaisseurApres = Math.max(...epAp)
      // ⚠️ ARBITRAGE DU 18/09, ET C'EST LE CAS QUI LE PORTE. Ce geste se DÉCOUPAIT,
      //    et sa découpe était fidèle en épaisseur (52 → 28 px, mesuré au cas
      //    suivant, inchangé). Il bascule VOLONTAIREMENT sur la bande parce que la
      //    règle ne se décide plus cas par cas : T2 reconstruit par rubans et
      //    spline, donc il n'est exact que sur une traversée PLEINE.
      //    Pixel-identique, une bande vivante de plus au document.
      j.cas(
        'la MORSURE PARTIELLE garde la BANDE — la découpe n’est exacte que sur une traversée pleine',
        'materialisee false, la cause de la morsure partielle, une bande au document, aucun morceau baké',
        `${JSON.stringify(bM)} · bandes ${dM.bandes} · bakés ${dM.bakes}`,
        bM.materialisee === false && bM.refus === 'morsure partielle (la découpe n’est exacte que sur une traversée pleine)' && dM.bandes === 1 && dM.bakes === 0,
      )
      j.cas(
        '…et le trait MAIGRIT de la largeur de la gomme, sans être coupé en deux',
        `épaisseur réduite d’au moins ${GOMME_MORSURE - ENTAILLE_ECART} px, et strictement positive partout`,
        `épaisseurs [${epAv.join(', ')}] → [${epAp.join(', ')}] px, gomme ${GOMME_MORSURE} px`,
        epaisseurAvant - epaisseurApres >= GOMME_MORSURE - ENTAILLE_ECART && Math.min(...epAp) > 0,
      )
    }

    /* ══ 6. LA FRONTIÈRE ENTRE LES DEUX MONDES — les bandes ANCIENNES ══ */
    let encocheAncienne = 0
    {
      /**
       * ⚠️ CE CAS MESURE UN COMPORTEMENT QU'ON GARDE, PAS UN QU'ON CORRIGE.
       *
       * Les documents enregistrés AVANT cette tranche contiennent des bandes de
       * gomme persistées, et elles ne sont PAS matérialisées — ni au chargement
       * (muter un document à l'ouverture, sans geste et donc sans pas d'undo
       * naturel, est la classe de risque qu'on ne prend pas), ni ailleurs. Leurs
       * zones restent donc PIÉGÉES.
       *
       * La bande de ce cas est fabriquée par le chemin de production qui en crée
       * encore : le refus « épaisseur verrouillée ». C'est la même bande, au
       * même mécanisme, que celles des vieux documents — pas une contrefaçon.
       *
       * **Ce que le cas garde**, et il faut être exact : que **la bande vivante
       * d'un refus continue de mordre ce qu'on dépose dessus**. Il ne recharge
       * PAS le document — la bande naît et meurt dans la session — donc il ne
       * garde PAS « on ne matérialise pas au chargement ». Cette phrase-là était
       * écrite ici et elle était fausse deux fois.
       */
      await recharger(page, { query: SEMIS })
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, TAILLE)
      /**
       * ⚠️ TROIS TRAITS, ET LA SCÈNE A DÛ ÊTRE REFAITE — elle était INFALSIFIABLE.
       *
       * Version d'avant : le trait VERROUILLÉ était seul sous la bande. Or **une
       * bande ne mord pas le trait verrouillé lui-même** : la fenêtre de mesure
       * était donc SATURÉE par son encre (4 386 px sur 4 644, soit 94 %) avant
       * même le dépôt. Le delta maximal atteignable valait **+258 px** contre un
       * seuil d'échec à **1 000** : l'assertion ne pouvait pas tomber, et le
       * « +0 px » qu'elle imprimait ne distinguait pas « la bande mord encore »
       * d'« les bandes sont devenues inertes ». Un cas vert à vie, adossé à une
       * décision demandée à Reda. (Constat de la garde adverse « bancs », qui a
       * mesuré la saturation.)
       *
       * Version d'aujourd'hui, et elle sépare les deux rôles :
       *  - un trait VERROUILLÉ **hors du champ de mesure**, qui ne sert qu'à
       *    faire REFUSER la gomme, donc à laisser une bande vivante ;
       *  - un trait NORMAL **sous le passage de la bande** : c'est lui que la
       *    bande mord, et c'est SON encoche qu'on mesure ;
       *  - un troisième trait, ailleurs, qu'on déposera dans cette encoche.
       * La fenêtre n'est plus saturée, et le seuil de 1 000 px redevient
       * honnête — la marge réelle est de ~2 800 px.
       */
      await verrouEpaisseur(page, true)
      await tracer(page, cdp, 420, 250, 980, 250) // le verrouillé, HORS mesure
      await verrouEpaisseur(page, false)
      await tracer(page, cdp, 420, 420, 980, 420) // le NORMAL, sous la bande
      await tracer(page, cdp, 420, 600, 980, 600) // celui qu'on déposera
      const hex = await couleur(page)
      // La bande traverse le verrouillé (y=250) ET le normal (y=420).
      await gommer(page, cdp, 700, 200, 700, 500)
      const b = await bilan(page)
      const d = await doc(page)
      j.cas(
        'prémisse · une BANDE ANCIENNE existe bien au document (chemin de refus)',
        'la gomme a refusé pour cause d’épaisseur verrouillée, et une bande vivante est restée',
        `${JSON.stringify(b)} · bandes ${d.bandes}`,
        b.materialisee === false && b.refus === 'épaisseur verrouillée' && d.bandes === 1,
      )
      const vide = await releve(page, hex, FEN_ENCOCHE)
      // ⚠️ LA PRÉMISSE QUI RENDAIT LE CAS FALSIFIABLE, ET QUI MANQUAIT : la
      // fenêtre doit contenir une VRAIE encoche, donc ne pas être saturée. Sans
      // elle, « +0 px » ne veut rien dire.
      j.cas(
        'prémisse · la bande a bien CREUSÉ une encoche dans le trait normal, et la fenêtre n’est pas saturée',
        'l’encre de la fenêtre laisse au moins 2 000 px de marge sous son maximum',
        `encoche ${vide.n} px sur une fenêtre de ${(FEN_ENCOCHE[2] - FEN_ENCOCHE[0] + 1) * (FEN_ENCOCHE[3] - FEN_ENCOCHE[1] + 1)} px`,
        (FEN_ENCOCHE[2] - FEN_ENCOCHE[0] + 1) * (FEN_ENCOCHE[3] - FEN_ENCOCHE[1] + 1) - vide.n >= 2000,
      )
      await choisirOutil(page, 'selection')
      const poly = [[380, 560], [1020, 560], [1020, 650], [380, 650], [380, 560]]
      const lp = contour(poly, 14)
      const g = await obstacle(page, lp)
      if (g !== null) throw new Error(`le lasso ne va pas au canvas : ${g}`)
      await geste(cdp, lp, { type: 'pen' })
      await reposer(page, 400)
      const drag = segment(700, 600, 700, 420, 20, 0.7)
      const g2 = await obstacle(page, drag)
      if (g2 !== null) throw new Error(`le glissement ne va pas au canvas : ${g2}`)
      await geste(cdp, drag, { type: 'pen' })
      await reposer(page)
      await page.keyboard.press('Escape')
      await reposer(page, 400)
      const fin = await releve(page, hex, FEN_ENCOCHE)
      encocheAncienne = fin.n - vide.n
      j.cas(
        'une bande ANCIENNE mord ENCORE ce qu’on dépose dessus — et c’est le comportement DIT',
        'l’encoche ne se remplit pas : moins de 1 000 px de plus après le dépôt',
        `encoche : ${vide.n} → ${fin.n} px (${encocheAncienne >= 0 ? '+' : ''}${encocheAncienne}) · bandes ${(await doc(page)).bandes}`,
        encocheAncienne < 1000,
      )
    }

    /* ══ CONTRE-PREUVES ══ */
    j.cas(
      'contre-preuve n°1 · la gomme laisse une BANDE au document',
      'au moins une bande vivante après le geste du cas 1 (c’est le mécanisme d’avant la tranche)',
      `bandes au cas 1 : ${bandesCas1} · bilan ${JSON.stringify(bil)}`,
      bandesCas1 > 0 || bil.sondeAbsente === true,
      { contrePreuve: true },
    )
    j.cas(
      'contre-preuve n°2 · la gomme ne retire aucune encre',
      'moins de 1 % d’encre en moins après le geste',
      `${avant.n} → ${apres.n} px`,
      (avant.n - apres.n) / avant.n < 0.01,
      { contrePreuve: true },
    )
    j.cas(
      'contre-preuve n°3 · la zone gommée MORD encore ce qu’on y dépose',
      'le dépôt ne remplit pas l’encoche (moins de 1 000 px de plus)',
      `encoche : +${deposee} px après le dépôt`,
      deposee < 1000,
      { contrePreuve: true },
    )

    /**
     * ⚠️ LES DEUX GRANDEURS DE CES CONTRE-PREUVES SONT CAPTURÉES **AU CAS**
     * (`entaillesAveugles`, `epaisseurApres`), jamais relues du monde à la fin :
     * la section 6 laisse délibérément une bande vivante et un document tout
     * autre, et une contre-preuve qui relirait l'état courant contesterait le cas
     * qu'elle ne vise pas — le défaut exact de la leçon n°120.
     */
    j.cas(
      'contre-preuve n°4 · l’entaille d’une gomme plus fine que le pas se REFERME au relâché',
      `toutes les entailles aveugles restent sous ${GOMME_FINE - ENTAILLE_ECART} px (c’est le défaut du constat de Reda)`,
      `entailles après les gestes refusés : [${entaillesAveugles.join(', ')}] px`,
      entaillesAveugles.length >= 1 && entaillesAveugles.every((v) => v < GOMME_FINE - ENTAILLE_ECART),
      { contrePreuve: true },
    )
    j.cas(
      'contre-preuve n°5 · la morsure PARTIELLE laisse l’épaisseur inchangée',
      'moins de 4 px d’épaisseur en moins après le passage de la gomme le long du bord',
      `épaisseur ${epaisseurAvant} → ${epaisseurApres} px`,
      epaisseurAvant - epaisseurApres < 4,
      { contrePreuve: true },
    )
    // ⚠️ CELLE-CI EST LE DÉFAUT DE HEAD, ÉCRIT COMME UNE ASSERTION. Sur c5d428e
    // elle PASSE (quatorze positions découpées à 0 %) ; après le correctif elle
    // doit TOMBER — aucune découpe du bloc ne doit plus laisser le disque
    // d'embout reboucher la morsure.
    j.cas(
      'contre-preuve n°6 · une DÉCOUPE au bord d’un embout rond ne retire (presque) rien',
      'il existe au moins une position découpée qui rend moins de 5 % de ce que l’aperçu promettait',
      `découpes du bloc : ${coupesEmbout.map((c) => `${c.nom}:${(100 * c.frac).toFixed(0)}%`).join(' ') || 'aucune'}`,
      coupesEmbout.some((c) => c.frac <= 0.05),
      { contrePreuve: true },
    )

    // ⚠️ LA POLARITÉ DE LA FRONTIÈRE (n°117) : les deux mondes doivent DIFFÉRER.
    // Sans ce cas, un build où la gomme neuve serait cassée montrerait deux
    // encoches également creuses et les deux cas passeraient.
    j.cas(
      'les DEUX MONDES diffèrent, et c’est la frontière que la tranche installe',
      'la zone gommée NEUVE se remplit, l’ANCIENNE non — au moins 1 000 px d’écart',
      `neuve +${deposee} px · ancienne ${encocheAncienne >= 0 ? '+' : ''}${encocheAncienne} px · écart ${deposee - encocheAncienne}`,
      deposee - encocheAncienne >= 1000,
    )

    j.cas(
      'aucune erreur de page',
      '0 pageerror',
      erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '),
      erreurs.length === 0,
    )
  } finally {
    await fermer()
  }
})
