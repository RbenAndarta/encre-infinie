/**
 * BANC COLONNE — « la zone de dessin est très large, non ? » (constat n°20).
 *
 * La question de Reda est tranchée : ce n'est PAS un défaut. Le cadre bleu ne
 * montre pas le texte, il montre la COLONNE — `largeurD = bl × zoomBase`, posée
 * une fois pour toutes à l'ouverture (460 px d'écran) et jamais recalculée sur
 * le contenu. Et c'est son rôle : cette largeur EST le retour à la ligne, la
 * justification et l'alignement, avec ses deux poignées. La redresser sur
 * l'encre retirerait une fonctionnalité pour répondre à une question.
 *
 * Ce qui manquait était un INDICATEUR. Ce banc prouve les deux moitiés :
 * le DIAGNOSTIC (le cadre ne suit pas le texte) et le REMÈDE (un second repère
 * à la largeur d'encre, avec ses deux exclusions).
 *
 * ═══════════════ L'ORACLE EST UNE SOUSTRACTION, ET UNE INVARIANCE ═══════════
 *
 * `__encre.texte().composition` expose `bl`, `zoomBase` et
 * `lignesPos: [{x0, largeur, y}]` — l'avance typographique de chaque ligne,
 * espaces de fin déjà retirés. Deux grandeurs, deux questions :
 *
 *  - la SOUSTRACTION `bl × zoomBase − max(largeur)` chiffre le blanc que Reda a
 *    vu ; prise seule, elle ne prouve rien — un cadre qui suivrait le texte de
 *    loin donnerait le même écart ;
 *  - l'INVARIANCE le prouve : taper « O » puis « ONELOVE » doit laisser
 *    `bl × zoomBase` **strictement inchangé** pendant que `max(largeur)` change.
 *    C'est le cas 3, et c'est lui la démonstration.
 *
 * Le repère, lui, ne se mesure PAS en pixels : `texteLecture().overlay
 * .repereEncre` rend l'abscisse RÉELLEMENT tracée, écrite par `dessinerTexte`
 * à l'endroit même où la décision se prend. Un banc qui recalculerait la
 * condition prouverait sa propre arithmétique, pas le tracé (leçon n°46).
 */

import { fileURLToPath } from 'node:url'
import { mkdirSync } from 'node:fs'

import { frame, geste, jouer, ouvrir } from './harnais.mjs'
import { recharger } from './pilote.mjs'

/* ─────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────── */

/** Le mot de la capture de Reda, et le mot d'une seule lettre qui lui sert de
 * témoin d'invariance. */
const MOT = 'ONELOVE'
const LETTRE = 'O'

/**
 * LA BORNE DU CAS 2, DÉRIVÉE AVANT D'ÊTRE MESURÉE (et pas ajustée après).
 *
 * `largeurEcran = 460` px est figé à l'ouverture (`texte.ts`), la caméra est au
 * repos donc `zoomBase = 1` : la colonne vaut **460 px de dessin**.
 * « ONELOVE » au corps 64 : sept capitales d'avance moyenne ~0,67 em, soit
 * 7 × 64 × 0,67 ≈ **300 px** d'encre. L'écart attendu est donc **~160 px**, et
 * le constat annonce la fourchette 150-170. On l'ouvre à [130, 200] — assez
 * large pour absorber les avances réelles de DejaVu Sans, assez étroite pour
 * qu'un cadre qui suivrait le texte (écart ~0) ou une colonne double (écart
 * ~760) la fassent tomber.
 */
const ECART_MIN = 130
const ECART_MAX = 200

/**
 * OÙ LE BLOC S'OUVRE, en px d'ÉCRAN — et le banc le convertit en monde à
 * l'intérieur de la page, là où la caméra est connue.
 *
 * Choisi pour que la colonne de 460 px ET ses deux poignées tiennent
 * largement dans la fenêtre de 1280 × 800, marges comprises : la boîte occupe
 * alors x ∈ [270, 730] et y ∈ [263, 337]. Le cas 4 GARDE cette prémisse au lieu
 * de la supposer.
 */
const POSE_ECRAN = [500, 300]

/** Ce que la poignée droite tire, en px d'écran. Vers la DROITE : élargir ne
 * peut pas déclencher de retour à la ligne, donc `largeur` doit rester figée —
 * c'est ce qui rend la contre-preuve du cas 4 concluante. */
const TIRAGE_PX = 120

/** Marge d'égalité pour les abscisses en px de dessin. Les sondes arrondissent
 * `lignesPos` à 3 décimales ; le repère, lui, n'est pas arrondi. */
const EPS = 0.01

/** Élargissement qui doit faire RÉAPPARAÎTRE le repère après l'exclusion de
 * coïncidence — nettement au-dessus des 3 px écran du seuil, pour que le cas
 * teste le seuil et non la précision du banc. */
const DEGAGEMENT = 40

/**
 * LE CAS DU DÉBORDEMENT — une colonne plus étroite qu'un seul glyphe.
 *
 * `composer` interdit la césure au premier caractère de la ligne : un « O » au
 * corps 64 déborde donc d'une colonne de 20 px, et la fin d'encre mesurée
 * atteint ~43,8 px, soit 2,2 × la colonne. Le cas 14 EXIGE ce débordement avant
 * de conclure quoi que ce soit — sans quoi il prouverait l'absence d'un repère
 * dans une situation qui n'est jamais arrivée.
 */
const COLONNE_ETROITE = 20

/** Deux lignes explicites (`\n`) plutôt qu'un retour à la ligne obtenu par
 * débordement : la largeur de coupure dépendrait alors des avances de la fonte,
 * et le cas mesurerait la mise en page au lieu du repère. */
const MOT_DEUX_LIGNES = 'ONELOVE\nONE'

/**
 * ANGLE DU CANEVAS pour les cas 15 et 16, en radians (≈ 22,9°).
 *
 * Choisi FRANCHEMENT oblique et non multiple de 90° : à 90° les projections
 * échangent simplement `x` et `y`, et une erreur de référentiel qui ne
 * mélangerait que les axes passerait inaperçue. À 0,4 rad, `cos` et `sin`
 * valent 0,921 et 0,389 — une distance mal projetée se trompe alors d'un
 * facteur qu'aucun seuil n'absorbe.
 */
const ANGLE = 0.4

/**
 * LE JEU DU CAS ZOOM, dérivé du seuil et non choisi à la main.
 *
 * L'exclusion de coïncidence compare une distance en px ÉCRAN à
 * `REPERE_MIN_PX = 3`. Avec `zoomBase = 1`, cette distance vaut
 * `JEU_DESSIN × camera.zoom` : le seuil est donc franchi exactement à
 * `zoom = 3 / JEU_DESSIN = 0,3`. On encadre ce point des DEUX côtés —
 * 0,25 rend 2,5 px (éteint), 0,40 rend 4 px (rallumé) — plutôt que de dézoomer
 * loin, ce qui prouverait seulement qu'un dézoom violent éteint quelque chose.
 *
 * ⚠️ C'est ce cas, et lui seul, qui prouve que le seuil devait être en px
 * ÉCRAN : à géométrie de document CONSTANTE (le banc l'assère), un seuil en px
 * de dessin ne bougerait jamais.
 */
const JEU_DESSIN = 10
/**
 * ⚠️ LES PALIERS SONT DES ÉCHELLES APPARENTES (`camera.zoom / zoomBase`), PAS
 * DES ZOOMS DE CAMÉRA — et la différence a fait rougir un cas.
 *
 * `dessinerTexte` projette par `px(X) = worldToScreenX(bx + X / zoomBase)` :
 * l'écart écran vaut donc `Δdessin × camera.zoom / zoomBase`. Or `zoomBase` est
 * figé au zoom qu'avait la caméra À L'OUVERTURE du bloc — il ne vaut 1 que si
 * personne n'a zoomé avant. Mesuré : après un cas laissant la caméra à ×0,4,
 * `zoomBase = 0,4`, et un palier « ×0,25 » produit 6,25 px d'écart au lieu des
 * 2,5 attendus — le repère reste allumé, à juste titre, et le banc accuse le
 * code. En pilotant l'ÉCHELLE APPARENTE, les cas deviennent indépendants de ce
 * que la caméra traînait.
 */
const ECH_ALLUME = 1
const ECH_ETEINT = 0.25
const ECH_RALLUME = 0.4
/** Ce que chaque palier DOIT produire à l'écran, et que le banc assère avant de
 * conclure quoi que ce soit sur le repère. */
const ECART_ATTENDU = { [ECH_ALLUME]: 10, [ECH_ETEINT]: 2.5, [ECH_RALLUME]: 4 }
/** Tolérance sur cet écart : les abscisses sont exactes, seule l'arithmétique
 * flottante joue. */
const EPS_ECRAN = 0.05

/* ─────────────────────────────── outillage ─────────────────────────────── */

const SORTIES = new URL('./sorties/', import.meta.url)

async function capture(page, nom) {
  // `fileURLToPath` et non `.pathname` : le dépôt vit dans un chemin à ESPACES.
  const dossier = fileURLToPath(SORTIES)
  mkdirSync(dossier, { recursive: true })
  const chemin = `${dossier}${nom}.png`
  await page.screenshot({ path: chemin })
  return chemin
}

function ecartDe(vu, attendu) {
  for (const [k, v] of Object.entries(attendu)) {
    if (vu[k] !== v) return `${k} = ${JSON.stringify(vu[k])} au lieu de ${JSON.stringify(v)}`
  }
  return null
}

/**
 * UN BLOC NEUF, et un mot dedans. Rend la lecture complète APRÈS une frame — le
 * repère est écrit par `dessinerTexte`, donc il n'existe qu'une fois la frame
 * rendue (leçon n°41 par son autre bout : ne pas lire avant que le dessinateur
 * ait parlé).
 *
 * ⚠️ `annuler()` D'ABORD, ET C'EST LE BANC QUI L'A APPRIS. Première version :
 * `reset()` puis `ouvrir()`. Or `resetTexte` remet le STYLE d'usine et ne
 * touche pas à la composition, et `ouvrirTexte` sort à sa première ligne quand
 * une composition vit déjà (`if (composition !== null) return`). Les mots
 * s'ACCUMULAIENT donc d'un cas à l'autre : « O » mesurait en réalité
 * « ONELOVEO », et le cas du bloc vide mesurait un bloc plein qui ne devait son
 * repère nul qu'à l'exclusion de coïncidence — un vert sur un chemin jamais
 * emprunté, exactement le défaut de la leçon n°95. Seul `annulerTexte` ferme
 * une composition sans la poser.
 */
async function bloc(page, mot, { caret = 'fin' } = {}) {
  await page.evaluate(
    async ([m, POSE_ECRAN]) => {
      const E = window.__encre
      await E.texteOps.pretes()
      E.texteOps.annuler() // ferme SANS poser — la seule remise à zéro réelle
      E.texteOps.reset() // style d'usine : la taille décide de la hauteur de boîte
      // ⚠️ `ouvrirTexte` prend un centre en coordonnées MONDE, et la caméra
      // n'est pas à l'origine : ouvrir « à (300, 400) » plaçait la poignée
      // droite à y = 805 sur une fenêtre de 800 — hors écran, donc insaisissable
      // (leçon n°50, la bonne unité dans le mauvais référentiel). Le point de
      // POSE est choisi à l'écran, puis converti là où la caméra est connue.
      const [wx, wy] = E.camera.screenToWorld(POSE_ECRAN[0], POSE_ECRAN[1])
      E.texteOps.ouvrir(wx, wy)
      if (m !== '') E.texteOps.taper(m)
    },
    [mot, POSE_ECRAN],
  )
  if (caret === 'debut') await deplacerCaretAuDebut(page)
  await frame(page, 3)
  return lireEtGarder(page)
}

/**
 * RAMÈNE LE CURSEUR EN DÉBUT DE LIGNE — par la touche `Home`, c'est-à-dire par
 * le VRAI chemin clavier (`texteOps.touche` fabrique un `KeyboardEvent` et le
 * donne à `surTouche`, qui traite `Home` par `bordDeLigne(false)`).
 *
 * `texteOps.caret(i)` existait et aurait fait la même chose en une ligne — mais
 * il ÉCRIT `composition.caret` en direct, donc il prouverait un chemin que
 * l'utilisateur n'a pas (doctrine de `pilote.mjs`). La touche coûte un appel de
 * plus et exerce la chaîne réelle.
 *
 * POURQUOI CES CAS EN ONT BESOIN, et ce n'est pas un contournement : `composer`
 * pose `caretX[fin] = x0 + largeur`, donc sur un bloc qu'on vient de taper le
 * caret est EXACTEMENT sur la fin d'encre, et le repère s'y efface par
 * l'exclusion de voisinage. Un cas qui veut mesurer le repère doit donc aller
 * le chercher là où il est censé se voir. Le cas 13 mesure l'exclusion
 * elle-même, et c'est lui qui rend cette manœuvre honnête plutôt
 * qu'accommodante.
 */
async function deplacerCaretAuDebut(page) {
  await page.evaluate(() => window.__encre.texteOps.touche('Home'))
  await frame(page, 2)
}

/** La lecture d'état, en un objet court — composition ET overlay. */
function lire(page) {
  return page.evaluate(() => {
    const t = window.__encre.texte()
    const c = t.composition
    const lignes = c === null ? [] : c.lignesPos
    const encre = lignes.filter((l) => l.largeur > 0)
    return {
      actif: t.actif,
      police: t.policeCourante,
      taille: t.etat.taille,
      alignement: t.etat.alignement,
      bl: c === null ? null : c.bl,
      zoomBase: c === null ? null : c.zoomBase,
      colonne: c === null ? null : c.bl * c.zoomBase,
      lignes: lignes.length,
      // Les DEUX lectures de la largeur d'encre : celle du constat (`largeur`
      // seule) et celle que le repère trace (`x0 + largeur`). Rendues côte à
      // côte pour qu'un désaccord se VOIE au lieu d'être arbitré en silence.
      maxLargeur: encre.length === 0 ? null : Math.max(...encre.map((l) => l.largeur)),
      maxFin: encre.length === 0 ? null : Math.max(...encre.map((l) => l.x0 + l.largeur)),
      repere: t.overlay.repereEncre,
      rebuilds: t.overlay.rebuilds,
      /**
       * L'ÉCART ÉCRAN entre le bord de colonne et la fin d'encre, projeté
       * EXACTEMENT comme `dessinerTexte` le fait (`px`/`py`, donc rotation
       * comprise).
       *
       * ⚠️ CE N'EST PAS L'ORACLE — l'oracle reste `repereEncre`, écrit par le
       * dessinateur. C'est la PRÉMISSE des cas de zoom : elle dit si le banc a
       * bien créé l'écart qu'il CROIT avoir créé. Sans elle, un cas peut viser
       * 2,5 px, en produire 6,25 et accuser le code — c'est arrivé, cf. le cas
       * 11quater.
       */
      ecartEcran:
        c === null || encre.length === 0
          ? null
          : (() => {
              const cam = window.__encre.camera
              const largeurD = c.bl * c.zoomBase
              const fin = Math.max(...encre.map((l) => l.x0 + l.largeur))
              const sx = (X) => cam.worldToScreenX(c.bx + X / c.zoomBase, c.by)
              const sy = (X) => cam.worldToScreenY(c.bx + X / c.zoomBase, c.by)
              return +Math.hypot(sx(largeurD) - sx(fin), sy(largeurD) - sy(fin)).toFixed(4)
            })(),
      ech: c === null ? null : +(window.__encre.camera.zoom / c.zoomBase).toFixed(4),
    }
  })
}

/** Tous les relevés du banc, pour l'invariant global du cas 16. */
const releves = []

/** `lire`, mais qui GARDE ce qu'elle a lu. Toutes les lectures passent par ici :
 * l'invariant du cas 16 porte donc sur la campagne entière, pas sur un cas. */
async function lireEtGarder(page) {
  const v = await lire(page)
  releves.push(v)
  return v
}

/** La position ÉCRAN de la poignée droite, telle que `surPointerDown` la teste :
 * (largeurD, hauteurD/2) en coordonnées de mise en page. */
function poigneeDroite(page) {
  return page.evaluate(() => {
    const E = window.__encre
    const t = E.texte()
    const c = t.composition
    if (c === null) return null
    const largeurD = c.bl * c.zoomBase
    const hauteurD = Math.max(c.hauteur, t.etat.taille)
    const X = largeurD
    const Y = hauteurD / 2
    const wx = c.bx + X / c.zoomBase
    const wy = c.by + Y / c.zoomBase
    return [E.camera.worldToScreenX(wx, wy), E.camera.worldToScreenY(wx, wy)]
  })
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC COLONNE — cadre de colonne vs largeur d’encre (constat n°20)', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: 1280, h: 800 })
  const tombe = async (nom) => `capture : ${await capture(page, nom)}`

  /** Mesures gardées pour les contre-preuves. */
  let court = null
  let long = null
  let vide = null
  let tire = null

  try {
    await recharger(page)

    /* ── 1. PRÉMISSE — on mesure bien un bloc ouvert, composé, sur une ligne ── */
    long = await bloc(page, MOT)
    const mauvais = ecartDe(long, {
      actif: true,
      police: 'DejaVuSans#0',
      alignement: 'gauche',
      zoomBase: 1,
      lignes: 1,
    })
    const ok1 = mauvais === null
    j.cas(
      '1 · PRÉMISSE — un bloc ouvert, composé sur UNE ligne, caméra au repos',
      'actif, DejaVuSans#0, alignement gauche, zoomBase 1, 1 ligne',
      mauvais === null ? long : `PRÉMISSE FAUSSE — ${mauvais}`,
      ok1,
    )
    // `repere: null` À LA PRÉMISSE N'EST PAS UNE ANOMALIE : le bloc vient d'être
    // tapé, donc le curseur est sur la fin d'encre et le repère s'y efface.
    // C'est exactement ce que le cas 11 mesure — noté ici pour qu'un lecteur du
    // journal ne le prenne pas pour un défaut.
    j.note(`caret en fin de saisie ⇒ repère absent à la prémisse (cf. cas 11) : repere = ${long.repere}`)

    if (!ok1) {
      j.note('les cas suivants mesureraient un bloc qui n’est pas celui qu’ils croient — arrêt')
      j.cas('2..16 · non joués', 'prémisse tenue', 'prémisse fausse', false)
    } else {
      /* ── 2. LA MESURE DU CONSTAT — le blanc que Reda a vu ── */
      const ecart = +(long.colonne - long.maxLargeur).toFixed(2)
      const ok2 = ecart >= ECART_MIN && ecart <= ECART_MAX
      j.cas(
        '2 · le blanc de la colonne',
        `colonne − encre ∈ [${ECART_MIN}, ${ECART_MAX}] px de dessin`,
        { colonne: long.colonne, maxLargeur: long.maxLargeur, ecart },
        ok2,
      )
      if (!ok2) j.note(await tombe('colonne-2-ecart'))

      /* ── 3. L'INVARIANCE — c'est ELLE la démonstration ── */
      court = await bloc(page, LETTRE)
      const memeColonne = court.colonne === long.colonne
      const encreChange = court.maxLargeur < long.maxLargeur
      j.cas(
        '3 · le cadre ne suit PAS le texte',
        `« ${LETTRE} » et « ${MOT} » : colonne STRICTEMENT identique, encre différente`,
        {
          colonne: { [LETTRE]: court.colonne, [MOT]: long.colonne },
          maxLargeur: { [LETTRE]: court.maxLargeur, [MOT]: long.maxLargeur },
        },
        memeColonne && encreChange,
      )
      if (!(memeColonne && encreChange)) j.note(await tombe('colonne-3-invariance'))

      /* ── 4. LES DEUX GRANDEURS SONT INDÉPENDANTES — la poignée le montre ── */
      long = await bloc(page, MOT)
      const p = await poigneeDroite(page)
      /**
       * GARDE DE PRÉMISSE — la poignée est-elle ATTEIGNABLE ?
       *
       * Elle ne l'était pas à la première version : ouverte en coordonnées
       * monde, elle tombait à y = 805 sur une fenêtre de 800. Le geste partait
       * dans le vide et le cas tombait en accusant le code. Un banc doit
       * prouver qu'il touche ce qu'il vise — `elementFromPoint` répond, et il
       * répond aussi pour un popover qui viendrait couvrir le canvas.
       */
      const atteignable =
        p === null
          ? 'poignée introuvable'
          : await page.evaluate(
              ([x, y]) => {
                if (x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight) {
                  return `hors fenêtre (${Math.round(x)}, ${Math.round(y)}) — vue ${window.innerWidth}×${window.innerHeight}`
                }
                const el = document.elementFromPoint(Math.round(x), Math.round(y))
                if (el === null) return `aucun élément en (${Math.round(x)}, ${Math.round(y)})`
                return el.tagName === 'CANVAS' ? null : `${el.tagName}${el.id ? '#' + el.id : ''} couvre le canvas`
              },
              p,
            )
      if (atteignable !== null) {
        j.cas('4 · tirer la poignée change la COLONNE, pas l’ENCRE', 'bl augmente, largeur figée', `PRÉMISSE FAUSSE — ${atteignable}`, false)
      } else {
        await geste(cdp, [
          [p[0], p[1]],
          [p[0] + TIRAGE_PX * 0.25, p[1]],
          [p[0] + TIRAGE_PX * 0.5, p[1]],
          [p[0] + TIRAGE_PX * 0.75, p[1]],
          [p[0] + TIRAGE_PX, p[1]],
        ])
        await frame(page, 3)
        tire = await lireEtGarder(page)
        const ok4 = tire.colonne > long.colonne + 1 && Math.abs(tire.maxLargeur - long.maxLargeur) <= EPS
        j.cas(
          '4 · tirer la poignée change la COLONNE, pas l’ENCRE',
          `colonne > ${long.colonne} et maxLargeur inchangée (± ${EPS})`,
          {
            colonne: { avant: long.colonne, apres: tire.colonne },
            maxLargeur: { avant: long.maxLargeur, apres: tire.maxLargeur },
          },
          ok4,
        )
        if (!ok4) j.note(await tombe('colonne-4-poignee'))
      }

      /* ── 5. LE REPÈRE est tracé, et à l'abscisse de l'encre ── */
      // Curseur ramené en début de ligne : sur un bloc qu'on vient de taper il
      // est sur la fin d'encre, et le repère s'y efface (cas 13).
      long = await bloc(page, MOT, { caret: 'debut' })
      const ok5 = long.repere !== null && Math.abs(long.repere - long.maxFin) <= EPS
      j.cas(
        '5 · le repère est tracé à la fin de l’encre',
        `repereEncre = max(x0 + largeur) = ${long.maxFin} (± ${EPS})`,
        { repere: long.repere, maxFin: long.maxFin, maxLargeur: long.maxLargeur },
        ok5,
      )
      if (!ok5) j.note(await tombe('colonne-5-repere'))
      // Sous l'alignement à GAUCHE, `x0 = 0` : les deux lectures coïncident, et
      // le repère est donc bien à la grandeur du constat. Le noter plutôt que de
      // le supposer — c'est ce qui rendra visible le jour où l'alignement change.
      j.note(`alignement ${long.alignement} : x0 = 0 ⇒ max(largeur) = ${long.maxLargeur} = max(x0+largeur) = ${long.maxFin}`)

      /* ── 6. EXCLUSION — un bloc VIDE n'a pas d'encre à borner ── */
      vide = await bloc(page, '')
      j.cas(
        '6 · EXCLUSION — bloc vide : aucun repère',
        'repereEncre = null',
        { repere: vide.repere, lignes: vide.lignes, maxLargeur: vide.maxLargeur },
        vide.repere === null,
      )

      /* ── 7. EXCLUSION — coïncidence avec le bord de colonne ── */
      /**
       * Une SEULE lettre, et c'est une garde : `composer` ne peut pas couper à
       * l'intérieur d'un glyphe, donc rétrécir la colonne jusqu'à l'encre ne
       * peut pas provoquer de recomposition. Avec un mot, le retour à la ligne
       * changerait `largeur` sous la mesure et le cas ne dirait plus rien.
       */
      // Curseur écarté : sans ça, DEUX exclusions tireraient en même temps (le
      // bord de colonne ET le caret) et le cas ne dirait plus laquelle décide.
      const c1 = await bloc(page, LETTRE, { caret: 'debut' })
      const colle = await page.evaluate(
        async ([fin]) => {
          const E = window.__encre
          const c = E.texte().composition
          // Colonne posée EXACTEMENT sur la fin de l'encre.
          E.texteOps.boite(c.bx, c.by, fin / c.zoomBase)
        },
        [c1.maxFin],
      )
      void colle
      await frame(page, 3)
      const surLeBord = await lireEtGarder(page)
      const ok7 = surLeBord.repere === null
      j.cas(
        '7 · EXCLUSION — colonne posée sur l’encre : aucun repère',
        'repereEncre = null (il doublerait le cadre)',
        { colonne: surLeBord.colonne, maxFin: surLeBord.maxFin, repere: surLeBord.repere },
        ok7,
      )
      if (!ok7) j.note(await tombe('colonne-7-coincidence'))

      /* ── 8. …et l'exclusion est un SEUIL, pas un silence définitif ── */
      await page.evaluate(
        async ([d]) => {
          const E = window.__encre
          const c = E.texte().composition
          E.texteOps.boite(c.bx, c.by, c.bl + d / c.zoomBase)
        },
        [DEGAGEMENT],
      )
      await frame(page, 3)
      const degage = await lireEtGarder(page)
      j.cas(
        `8 · …et il revient dès que la colonne s’écarte de ${DEGAGEMENT} px`,
        'repereEncre non nul',
        { colonne: degage.colonne, maxFin: degage.maxFin, repere: degage.repere },
        degage.repere !== null && Math.abs(degage.repere - degage.maxFin) <= EPS,
      )

      /* ── 8bis. LE REPÈRE MEURT AVEC SA COMPOSITION (leçon n°49) ── */
      /**
       * LES DEUX SORTIES, et pas une seule : poser et annuler. C'est le cas que
       * le diff a failli manquer — la remise à zéro était d'abord écrite dans le
       * retour anticipé de `dessinerTexte`, où elle ne s'exécute JAMAIS après
       * une fermeture (`fermerComposition` pose déjà `memo = null`, donc la
       * frame suivante sort avant d'y arriver). Sans ce cas, la sonde aurait
       * gardé l'abscisse du bloc précédent dans le cas ordinaire, et les cas
       * 5-8 auraient continué de passer.
       */
      const sorties = {}
      for (const [nom, fermer] of [
        ['annuler', () => window.__encre.texteOps.annuler()],
        ['poser', () => window.__encre.texteOps.poser()],
      ]) {
        await bloc(page, MOT, { caret: 'debut' })
        const avant = (await lireEtGarder(page)).repere
        await page.evaluate(fermer)
        await frame(page, 3)
        sorties[nom] = { avant, apres: (await lireEtGarder(page)).repere }
      }
      const ok8b = Object.values(sorties).every((v) => v.avant !== null && v.apres === null)
      j.cas(
        '8bis · le repère meurt avec sa composition, sur les DEUX sorties',
        'repereEncre non nul pendant la saisie, null après « annuler » ET après « poser »',
        sorties,
        ok8b,
      )
      if (!ok8b) j.note(await tombe('colonne-8bis-sorties'))

      /* ── 9. ALIGNEMENT CENTRÉ — là où les deux lectures DIVERGENT ── */
      /**
       * Le cas 5 ne départage pas : sous l'alignement à gauche `x0 = 0`, donc
       * `max(largeur)` et `max(x0 + largeur)` sont le MÊME nombre et un repère
       * posé sur l'une ou l'autre passerait. Au centré, l'encre est poussée à
       * droite de `(colonne − encre) / 2` : le repère doit valoir
       * `(colonne + encre) / 2`, et `largeur` seule le poserait au MILIEU DU
       * BLANC, à `encre`. L'écart entre les deux est la mesure du choix.
       */
      const gauche = await bloc(page, MOT, { caret: 'debut' })
      await page.evaluate(() => window.__encre.texteOps.alignement('centre'))
      await frame(page, 3)
      const centre = await lireEtGarder(page)
      const attenduCentre = (centre.colonne + centre.maxLargeur) / 2
      const okC =
        centre.alignement === 'centre' &&
        centre.repere !== null &&
        Math.abs(centre.repere - attenduCentre) <= EPS &&
        // L'encre elle-même n'a pas bougé : l'alignement déplace `x0`, il ne
        // recompose pas les avances. Sans cette garde, un repère juste par
        // accident sur une encre changée passerait.
        Math.abs(centre.maxLargeur - gauche.maxLargeur) <= EPS &&
        // …et le discriminant : le repère n'est PAS à `max(largeur)`.
        Math.abs(centre.repere - centre.maxLargeur) > 1
      j.cas(
        '9 · ALIGNEMENT CENTRÉ — le repère suit l’encre, pas la seule largeur',
        `repereEncre = (colonne + encre) / 2 = ${attenduCentre} (± ${EPS}), et NON max(largeur) = ${centre.maxLargeur}`,
        {
          alignement: centre.alignement,
          colonne: centre.colonne,
          maxLargeur: centre.maxLargeur,
          maxFin: centre.maxFin,
          repere: centre.repere,
          ecartAvecLargeurSeule: centre.repere === null ? null : +(centre.repere - centre.maxLargeur).toFixed(3),
        },
        okC,
      )
      if (!okC) j.note(await tombe('colonne-9-centre'))

      /* ── 10. LE ZOOM — le seuil est ÉCRAN, il s’éteint et se rallume ── */
      /**
       * UNE SEULE composition, rien de retapé, rien de redimensionné entre les
       * trois lectures : seule la caméra bouge. `zoomAt` est le chemin de la
       * molette, pas une écriture de champ.
       */
      const zoomLu = []
      await bloc(page, LETTRE, { caret: 'debut' })
      await page.evaluate(
        ([jeu]) => {
          const E = window.__encre
          const c = E.texte().composition
          const encre = Math.max(...c.lignesPos.map((l) => l.x0 + l.largeur))
          E.texteOps.boite(c.bx, c.by, (encre + jeu) / c.zoomBase)
        },
        [JEU_DESSIN],
      )
      await frame(page, 3)
      for (const cible of [ECH_ALLUME, ECH_ETEINT, ECH_RALLUME]) {
        const vu = await page.evaluate(
          ([ech]) => {
            const E = window.__encre
            const c = E.texte().composition
            // ÉCHELLE APPARENTE visée, donc zoom caméra = ech × zoomBase.
            const z = ech * c.zoomBase
            // Zoom VERS le centre de la boîte : elle reste dans le cadre, donc
            // ce que le cas mesure est bien le seuil et pas une sortie d’écran.
            const wx = c.bx + (c.bl * c.zoomBase) / 2 / c.zoomBase
            const wy = c.by
            const sx = E.camera.worldToScreenX(wx, wy)
            const sy = E.camera.worldToScreenY(wx, wy)
            /**
             * `zoomAtDirect` — le chemin du PINCEMENT tactile — et non `zoomAt`,
             * qui est celui de la molette. Le banc l'a appris : `zoomAt` n'écrit
             * que la CIBLE (`tzoom`), le zoom rendu la rejoint par le lissage
             * exponentiel de ~90 ms. Les trois paliers lisaient donc un zoom en
             * pleine course — 1 au lieu de 0,25, puis 0,554 au lieu de 0,40 — et
             * le cas accusait le repère d'une latence de caméra. `zoomAtDirect`
             * pose cible ET valeur rendue, comme le pincement.
             */
            E.camera.zoomAtDirect(sx, sy, z / E.camera.zoom)
            return E.camera.zoom
          },
          [cible],
        )
        await frame(page, 3)
        const l = await lireEtGarder(page)
        zoomLu.push({
          ech: l.ech,
          zoom: +vu.toFixed(4),
          zoomBase: l.zoomBase,
          // MESURÉ dans la page, jamais recalculé de ce côté-ci (cf. `lire`).
          ecartEcran: l.ecartEcran,
          attendu: ECART_ATTENDU[cible],
          colonne: l.colonne,
          maxFin: l.maxFin,
          repere: l.repere,
        })
      }
      // LE CAS RANGE CE QU'IL A SORTI : la caméra revient à ×1, comme le cas
      // 11bis remet l'angle à zéro. Un zoom qui survit à son cas fixe le
      // `zoomBase` de tous les blocs ouverts ensuite — c'est précisément ce qui
      // a fait rougir le 11quater (leçon n°49 appliquée au banc lui-même).
      await page.evaluate(() => {
        const E = window.__encre
        E.camera.zoomAtDirect(E.camera.viewW / 2, E.camera.viewH / 2, 1 / E.camera.zoom)
      })
      await frame(page, 2)
      // GÉOMÉTRIE DE DOCUMENT CONSTANTE — c’est la prémisse du cas : si
      // `colonne` ou `maxFin` bougeaient, le repère changerait pour une raison
      // qui n’est pas le zoom, et le cas ne dirait rien.
      const figee =
        zoomLu.every((v) => Math.abs(v.colonne - zoomLu[0].colonne) <= EPS) &&
        zoomLu.every((v) => Math.abs(v.maxFin - zoomLu[0].maxFin) <= EPS)
      // PRÉMISSE : l'écart écran réellement produit est celui qu'on visait.
      const ecartsJustes = zoomLu.every((v) => Math.abs(v.ecartEcran - v.attendu) <= EPS_ECRAN)
      const okZ =
        figee &&
        ecartsJustes &&
        zoomLu[0].repere !== null &&
        zoomLu[1].repere === null &&
        zoomLu[2].repere !== null
      j.cas(
        `10 · le seuil est en px ÉCRAN — éteint à ×${ECH_ETEINT}, rallumé à ×${ECH_RALLUME} (échelle apparente)`,
        `document figé, écarts écran 10 / 2,5 / 4 px comme visés, repère tracé / null / tracé`,
        { documentFige: figee, ecartsJustes, paliers: zoomLu },
        okZ,
      )
      if (!okZ) j.note(await tombe('colonne-10-zoom'))

      /* ── 11. LE COUPLE DU CARET — la seule chose qui change, et elle décide ── */
      /**
       * LE CAS LE PLUS IMPORTANT DU BANC, et celui qui manquait : mes treize
       * verts précédents laissaient TOUS le curseur en fin de ligne, donc aucun
       * n'exerçait le voisin fréquent. `composer` pose `caretX[fin] = x0 +
       * largeur` : sur un bloc mono-ligne qu'on vient de taper, caret et fin
       * d'encre sont le MÊME point, et le repère doit s'y taire — sans quoi un
       * fantôme reste allumé à chaque phase éteinte du caret, qui clignote.
       *
       * Même document, même colonne, même encre : seule la position du curseur
       * bouge, par la touche `Home`. C'est le motif des cas 4bis/4ter du banc
       * QuickShape — une variable, une décision.
       */
      const carFin = await bloc(page, MOT)
      await deplacerCaretAuDebut(page)
      const carDebut = await lireEtGarder(page)
      const memeDoc =
        carFin.colonne === carDebut.colonne && Math.abs(carFin.maxFin - carDebut.maxFin) <= EPS
      /**
       * ⚠️ CE CAS A ÉTÉ RETOURNÉ, et c'est la garde adverse qui l'a exigé.
       *
       * Une exclusion du caret a existé une heure : le repère s'éteignait quand
       * le curseur tombait sur la fin d'encre. Elle supprimait bien le fantôme,
       * mais elle éteignait le repère dans le cas MÊME du constat — bloc
       * mono-ligne qu'on vient de taper — et pendant la phase ÉTEINTE du caret
       * (la moitié du temps) l'image redevenait celle qui a produit la question
       * de Reda. Le banc de l'époque restait vert en passant `caret: 'debut'` à
       * onze de ses cas : il ne cachait pas le trou, il le CONTOURNAIT.
       *
       * Le conflit ne venait pas de la position mais de la FORME : un segment
       * vertical de la teinte du cadre EST un caret. Le repère a maintenant un
       * PIED (`REPERE_PIED`), donc il se distingue par la géométrie et n'a plus
       * à s'effacer. Le couple mesure désormais l'INVARIANCE : le repère est
       * tracé au même endroit, que le caret soit dessus ou non.
       */
      const ok13 =
        memeDoc &&
        carFin.repere !== null &&
        carDebut.repere !== null &&
        Math.abs(carFin.repere - carDebut.repere) <= EPS &&
        Math.abs(carDebut.repere - carDebut.maxFin) <= EPS
      j.cas(
        '11 · LE CARET NE L’ÉTEINT PLUS — il s’en distingue par sa forme (le pied)',
        `document figé (colonne ${carFin.colonne}, encre ${carFin.maxFin}), repère tracé à ${carDebut.maxFin} dans les DEUX positions du curseur`,
        {
          documentFige: memeDoc,
          caretEnFin: { repere: carFin.repere },
          caretAuDebut: { repere: carDebut.repere },
        },
        ok13,
      )
      if (!ok13) j.note(await tombe('colonne-11-caret'))

      /* ── 11bis. LE MÊME COUPLE, CANEVAS TOURNÉ ─────────────────────────
       *
       * LE DERNIER RÉGIME DU DIFF SANS CHIFFRE. Les deux exclusions — bord de
       * colonne et caret — comparent une distance ÉCRAN entre deux points
       * projetés par `px`/`py`, qui portent la rotation du canevas. « Donc
       * c'est juste sous rotation » est une déduction, et c'est exactement la
       * forme de phrase que la leçon n°97 interdit de laisser tenir lieu de
       * preuve : une relecture voit ce que le code rend, jamais ce qu'il coûte
       * — ni, ici, dans quel référentiel il le rend.
       *
       * Le couple est rejoué à l'identique sous un angle non trivial (0,4 rad
       * ≈ 23°, ni 0 ni un multiple de π/2 où sin ou cos s'annulent et où une
       * erreur de référentiel resterait invisible). L'angle est remis à zéro
       * ensuite : un état de caméra qui survit à son cas contaminerait tous les
       * suivants (leçon n°49 appliquée au banc lui-même).
       *
       * (`ANGLE` est la constante de MODULE, avec sa justification : elle sert
       * aussi aux cas 11ter et 11quater, et deux chiffres pour un même angle
       * seraient deux chiffres à tenir d'accord.)
       */
      await page.evaluate((a) => window.__encre.setAngle(a), ANGLE)
      await frame(page, 3)
      const rotFin = await bloc(page, MOT)
      await deplacerCaretAuDebut(page)
      const rotDebut = await lireEtGarder(page)
      await page.evaluate(() => window.__encre.setAngle(0))
      await frame(page, 3)
      const angleLu = await page.evaluate(() => window.__encre.rotation())
      const memeDocR =
        rotFin.colonne === rotDebut.colonne && Math.abs(rotFin.maxFin - rotDebut.maxFin) <= EPS
      const ok11b =
        memeDocR &&
        rotFin.repere !== null &&
        rotDebut.repere !== null &&
        Math.abs(rotFin.repere - rotDebut.repere) <= EPS &&
        Math.abs(rotDebut.repere - rotDebut.maxFin) <= EPS
      j.cas(
        `11bis · CANEVAS TOURNÉ (${ANGLE} rad) — les deux exclusions restent justes`,
        `même couple qu'au cas 11 sous rotation : document figé, repère tracé à ${rotDebut.maxFin} dans les deux positions`,
        {
          angle: ANGLE,
          documentFige: memeDocR,
          caretEnFin: { repere: rotFin.repere },
          caretAuDebut: { repere: rotDebut.repere },
          angleRemisAZero: angleLu,
        },
        ok11b,
      )
      if (!ok11b) j.note(await tombe('colonne-11bis-rotation'))

      /* ── 11ter. L'AUTRE exclusion sous rotation : le BORD DE COLONNE ── */
      /**
       * Le cas 11bis prouve le CARET sous rotation. Il reste la seconde
       * exclusion, écrite plus tôt et pour un autre voisin : le bord de colonne.
       * Les deux partagent le seuil et la façon de mesurer, pas le voisin — et
       * une exclusion qui tient n'en atteste pas une autre (leçon n°8 : deux
       * propriétés du même objet se mesurent chacune).
       *
       * Curseur écarté d'abord : une exclusion à la fois, sinon le cas ne dirait
       * pas laquelle décide.
       */
      await bloc(page, LETTRE, { caret: 'debut' })
      await page.evaluate((a) => window.__encre.setAngle(a), ANGLE)
      await frame(page, 3)
      await page.evaluate(() => {
        const E = window.__encre
        const c = E.texte().composition
        const encre = Math.max(...c.lignesPos.map((l) => l.x0 + l.largeur))
        E.texteOps.boite(c.bx, c.by, encre / c.zoomBase)
      })
      await frame(page, 3)
      const rotColle = await lireEtGarder(page)
      await page.evaluate(
        ([d]) => {
          const E = window.__encre
          const c = E.texte().composition
          E.texteOps.boite(c.bx, c.by, c.bl + d / c.zoomBase)
        },
        [DEGAGEMENT],
      )
      await frame(page, 3)
      const rotDegage = await lireEtGarder(page)
      const ok11t =
        rotColle.repere === null &&
        rotDegage.repere !== null &&
        Math.abs(rotDegage.repere - rotDegage.maxFin) <= EPS
      j.cas(
        `11ter · CANEVAS TOURNÉ (${ANGLE} rad) — le BORD DE COLONNE aussi`,
        `colonne collée à l'encre : null ; écartée de ${DEGAGEMENT} px : tracé`,
        {
          collee: { colonne: rotColle.colonne, maxFin: rotColle.maxFin, repere: rotColle.repere },
          degagee: { colonne: rotDegage.colonne, maxFin: rotDegage.maxFin, repere: rotDegage.repere },
        },
        ok11t,
      )
      if (!ok11t) j.note(await tombe('colonne-11ter-rotation-colonne'))

      /* ── 11quater. ROTATION × ZOOM — là où les deux se composent ── */
      /**
       * LE SEUL ENDROIT OÙ UNE ERREUR DE RÉFÉRENTIEL SE VERRAIT VRAIMENT.
       *
       * Rotation seule ou zoom seul, une distance mal projetée peut encore
       * tomber juste par symétrie. Composées, non : le seuil doit basculer aux
       * MÊMES zooms qu'à plat (×0,25 éteint, ×0,40 rallumé), parce qu'une
       * rotation conserve les distances et que seul le zoom les change. Un
       * basculement à d'autres paliers dirait que le seuil ne regarde pas
       * l'écran.
       *
       * Le canevas est ensuite REDRESSÉ par le chemin réel (`redresser`, celui
       * de la pastille et de ⇧R) : un banc rend l'app dans un état que
       * l'utilisateur peut atteindre, et un état de caméra qui survit à son cas
       * contamine les suivants.
       */
      const rotZoom = []
      await bloc(page, LETTRE, { caret: 'debut' })
      await page.evaluate((a) => window.__encre.setAngle(a), ANGLE)
      await page.evaluate(
        ([jeu]) => {
          const E = window.__encre
          const c = E.texte().composition
          const encre = Math.max(...c.lignesPos.map((l) => l.x0 + l.largeur))
          E.texteOps.boite(c.bx, c.by, (encre + jeu) / c.zoomBase)
        },
        [JEU_DESSIN],
      )
      await frame(page, 3)
      for (const cible of [ECH_ALLUME, ECH_ETEINT, ECH_RALLUME]) {
        const vu = await page.evaluate(
          ([ech]) => {
            const E = window.__encre
            const c = E.texte().composition
            const z = ech * c.zoomBase
            const wx = c.bx + (c.bl * c.zoomBase) / 2 / c.zoomBase
            const wy = c.by
            // `worldToScreen` porte la rotation : l'ancre du zoom est le point
            // ÉCRAN où la boîte se trouve vraiment, canevas penché compris.
            E.camera.zoomAtDirect(
              E.camera.worldToScreenX(wx, wy),
              E.camera.worldToScreenY(wx, wy),
              z / E.camera.zoom,
            )
            return { zoom: E.camera.zoom, angle: E.camera.angle }
          },
          [cible],
        )
        await frame(page, 3)
        const l = await lireEtGarder(page)
        rotZoom.push({
          ech: l.ech,
          zoom: +vu.zoom.toFixed(4),
          angle: +vu.angle.toFixed(4),
          ecartEcran: l.ecartEcran,
          attendu: ECART_ATTENDU[cible],
          repere: l.repere,
        })
      }
      const redresse = await page.evaluate(() => {
        window.__encre.redresser()
        return window.__encre.rotation().rad
      })
      const okRZ =
        rotZoom.every((v) => Math.abs(v.angle - ANGLE) < 1e-6) &&
        // MÊME prémisse qu'au cas 10 : une rotation conserve les distances, donc
        // les trois écarts écran doivent être EXACTEMENT ceux d'à plat.
        rotZoom.every((v) => Math.abs(v.ecartEcran - v.attendu) <= EPS_ECRAN) &&
        rotZoom[0].repere !== null &&
        rotZoom[1].repere === null &&
        rotZoom[2].repere !== null &&
        redresse === 0
      j.cas(
        `11quater · ROTATION × ZOOM — mêmes écarts et mêmes bascules à ${ANGLE} rad qu'à plat`,
        `angle tenu aux 3 paliers, repère tracé / null / tracé, canevas redressé à 0`,
        { paliers: rotZoom, angleApresRedressement: redresse },
        okRZ,
      )
      if (!okRZ) j.note(await tombe('colonne-11quater-rotation-zoom'))

      /* ── 12. DÉBORDEMENT — le repère ne sort JAMAIS de la boîte ── */
      /**
       * Le repère est borné à la colonne (`Math.min`), donc il coïncide avec le
       * bord et l'exclusion l'éteint. La GARDE est ce qui rend le cas prouvant :
       * on exige d'abord que le débordement ait bien eu lieu (`maxFin` >
       * colonne), sinon on mesurerait l'absence d'un repère dans une situation
       * qui n'existe pas. Ce que le cas ferme : `texteSaisir` teste
       * `X <= largeurD + 4`, donc un trait posé hors boîte POSAIT le bloc quand
       * on le touchait.
       */
      await bloc(page, LETTRE, { caret: 'debut' })
      await page.evaluate(
        ([l]) => {
          const E = window.__encre
          const c = E.texte().composition
          E.texteOps.boite(c.bx, c.by, l / c.zoomBase)
        },
        [COLONNE_ETROITE],
      )
      await frame(page, 3)
      const deborde = await lireEtGarder(page)
      const debordementReel = deborde.maxFin > deborde.colonne + 1
      const ok14 = debordementReel && deborde.repere === null
      j.cas(
        '12 · DÉBORDEMENT — encre plus large que la colonne : rien hors de la boîte',
        `encre > colonne (garde), puis repereEncre = null (borné donc confondu avec le bord)`,
        {
          colonne: deborde.colonne,
          maxFin: deborde.maxFin,
          rapport: +(deborde.maxFin / deborde.colonne).toFixed(2),
          debordementReel,
          repere: deborde.repere,
        },
        ok14,
      )
      if (!ok14) j.note(await tombe('colonne-12-debordement'))

      /* ── 13. MULTI-LIGNE — le repère borne la ligne la PLUS LONGUE ── */
      /**
       * Le régime où le caret n'est PAS sur la ligne la plus longue, donc où le
       * repère se voit sans qu'on ait à déplacer quoi que ce soit : le curseur
       * finit sur la ligne COURTE, à ~140 px, pendant que la longue en fait
       * ~309. C'est aussi le seul cas qui exerce le `max` de `finEncre` sur plus
       * d'une ligne — jusqu'ici il choisissait entre un seul candidat.
       */
      const multi = await bloc(page, MOT_DEUX_LIGNES)
      const lignesMulti = await page.evaluate(() =>
        window.__encre.texte().composition.lignesPos.map((l) => +(l.x0 + l.largeur).toFixed(3)),
      )
      const plusLongue = Math.max(...lignesMulti)
      const ok15 =
        multi.lignes === 2 &&
        lignesMulti.length === 2 &&
        // les deux lignes sont bien de longueurs DIFFÉRENTES : sinon « la plus
        // longue » ne désignerait rien et le cas serait vide
        Math.abs(lignesMulti[0] - lignesMulti[1]) > 50 &&
        multi.repere !== null &&
        Math.abs(multi.repere - plusLongue) <= EPS
      j.cas(
        '13 · MULTI-LIGNE — le repère borne la ligne la plus longue, caret sur la courte',
        `2 lignes de longueurs différentes, repereEncre = max = ${plusLongue}`,
        { lignes: multi.lignes, finsDeLigne: lignesMulti, repere: multi.repere },
        ok15,
      )
      if (!ok15) j.note(await tombe('colonne-13-multiligne'))

      /* ── 14. INVARIANT GLOBAL — aucun repère n’a jamais dépassé sa colonne ── */
      /**
       * Recueilli sur TOUTES les mesures du banc, et pas sur un cas dédié : la
       * promesse « le repère ne sort pas de la boîte » est un invariant, donc
       * elle se vérifie partout où le repère a été lu, pas une fois.
       */
      const horsBoite = releves.filter((r) => r.repere !== null && r.repere > r.colonne + EPS)
      j.cas(
        '14 · INVARIANT — repereEncre ≤ colonne, sur TOUS les relevés du banc',
        `0 dépassement sur ${releves.length} relevés`,
        horsBoite.length === 0 ? `${releves.length} relevés, 0 hors boîte` : horsBoite,
        horsBoite.length === 0,
      )

      /* ── 15. LA SECONDE LECTURE EST MORTE — la surface FAIT la fenêtre ── */
      const surface = await page.evaluate(() => {
        const app = window.__encre.app
        return {
          canvas: app.canvas.width / app.renderer.resolution,
          fenetre: window.innerWidth,
        }
      })
      j.cas(
        '15 · la surface de dessin fait EXACTEMENT la fenêtre',
        'canvas.width / resolution === window.innerWidth',
        surface,
        surface.canvas === surface.fenetre,
      )
    }

    /* ── CONTRE-PREUVE n°1 : « le cadre suit le texte » ── */
    j.cas(
      'CP1 · « le cadre bleu se redimensionne sur le texte »',
      `colonne différente entre « ${LETTRE} » et « ${MOT} »`,
      court === null ? 'cas 3 non joué' : { [LETTRE]: court.colonne, [MOT]: long.colonne },
      court !== null && court.colonne !== long.colonne,
      { contrePreuve: true },
    )

    /* ── CONTRE-PREUVE n°2 : « le repère se dessine toujours » ── */
    j.cas(
      'CP2 · « le repère est tracé même sans encre »',
      'repereEncre non nul sur un bloc vide',
      vide === null ? 'cas 6 non joué' : { repere: vide.repere },
      vide !== null && vide.repere !== null,
      { contrePreuve: true },
    )

    /* ── 10. Aucune erreur de page ── */
    j.cas('16 · zéro erreur page', 'aucune', erreurs.length === 0 ? 'aucune' : erreurs, erreurs.length === 0)
  } finally {
    await fermer()
  }
})
