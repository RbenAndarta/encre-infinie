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

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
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
        'un TRANSLUCIDE proche mais NON MORDU ne fait plus refuser le geste',
        'materialisee true, aucun refus, une coupe — et moins de traits MORDUS que de candidats',
        JSON.stringify(bM),
        bM.materialisee === true && bM.refus === null && bM.coupes === 1 && bM.mordus < bM.candidats,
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
        'refus 6 · un TRAIT EN PEIGNE (70 dents) sous une gomme droite dépasse le plafond de tronçons',
        'materialisee false, refus « trop de tronçons (N > 128) » avec N > 128, une bande au document',
        `${JSON.stringify(bP)} · bandes ${(await doc(page)).bandes}`,
        bP.materialisee === false &&
          typeof bP.refus === 'string' &&
          /^trop de tronçons \((\d+) > 128\)$/.test(bP.refus) &&
          Number(/^trop de tronçons \((\d+)/.exec(bP.refus)[1]) > 128 &&
          bP.mordus === 1 &&
          (await doc(page)).bandes >= 1,
      )
      // ⚠️ LA POLARITÉ : sous le plafond, le MÊME geste sur un peigne moins dense
      // DÉCOUPE. Sans ce cas, un build qui refuserait tous les peignes passerait
      // le précédent.
      const bP2 = await peigne(40, 18, 8)
      j.cas(
        '…et un peigne de 40 dents, lui, se DÉCOUPE — le plafond est une borne, pas un veto',
        'materialisee true, aucun refus, une coupe',
        JSON.stringify(bP2),
        bP2.materialisee === true && bP2.refus === null && bP2.coupes === 1,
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
      j.cas(
        'la MORSURE PARTIELLE se découpe — elle n’est ni refusée ni traitée comme une traversée',
        'materialisee true, aucun refus, une coupe, aucune bande',
        `${JSON.stringify(bM)} · bandes ${dM.bandes} · bakés ${dM.bakes}`,
        bM.materialisee === true && bM.refus === null && bM.coupes === 1 && dM.bandes === 0,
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
