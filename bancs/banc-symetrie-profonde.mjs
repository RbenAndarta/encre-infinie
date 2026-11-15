/**
 * BANC — LA SYMÉTRIE (ET LES GUIDES QUI PARTAGENT SON ANCRE) EN ZOOM PROFOND
 * (constat A74 de l'atelier, `docs/atelier/constats.md` — Reda, 01/10 : « les
 * quatre symétries ne fonctionnent pas à ce niveau de zoom »).
 *
 * Le soupçon : tout `src/guides.ts` vivait en unités de la RACINE (ancre posée
 * par `screenToWorld`, projetée par `worldToScreenX/Y`, mémo sur la pose
 * COMPOSÉE), alors que le trait naît dans le nœud de la caméra — et
 * `emettreRepliques` appliquait l'isométrie autour d'une ancre de racine à une
 * origine exprimée dans le nœud du trait. Même classe que A1 (gomme, n°162) et
 * A9 (aimant, `banc-snap-profond.mjs`, dont ce banc reprend le protocole).
 *
 * ═══════════════ CE QU'IL MESURE, ET POURQUOI CE PROTOCOLE-LÀ ═══════════════
 *
 * LE MÊME GESTE D'ÉCRAN À CHAQUE PALIER : la symétrie allumée PAR SON BOUTON
 * (le centre de la vue, le chemin de l'utilisateur), puis un trait hors axe,
 * dans UN secteur du radial (−80° → −55° autour du centre), pour les quatre
 * modes (V, H, quadrant, radial) en MIROIR puis en ROTATIONNEL. Paliers : ×1 et
 * ×10⁶ (racine), ×10¹² (étage 1), ×10²⁰ (étage 2), ×10⁴⁰ (étage 4, échelon
 * d'encre à ×10³⁰ pour que le plafond du document le permette).
 *
 * TOUT SE DÉRIVE DU DOCUMENT (n°48) : les traits vivants, projetés à l'écran
 * depuis LEUR nœud (`noeudVersEcran`). Le centre attendu est celui de la VUE
 * (là où le bouton pose l'ancre, où un zoom centré la laisse), jamais une
 * projection de l'état du guide ; ce contrat est asserté à part
 * (`ancreAuCentre`) après chaque allumage, « Réinitialiser » et zoom centré. Le GROUPE attendu est écrit ici à la main (réflexions et rotations
 * nommées), jamais relu dans `isometriesMonde` : un oracle qui recopie la
 * fonction qu'il juge ne prouve rien.
 *
 * LES ORACLES, par palier et par mode :
 *  1. le DOCUMENT : n − 1 répliques, toutes dans le nœud du trait ;
 *  2. chaque réplique = l'isométrie EXACTE de l'original autour de l'ancre, à
 *     l'écran (origine, milieu, dernier point ; 0,5 px) ;
 *  3. de l'ENCRE au pixel au milieu attendu de chaque réplique (capture de ce
 *     que l'écran montre, après le fondu en millisecondes RÉELLES, n°41/46) ;
 *  4. pendant le geste, les répliques VIVES (`guidesMatrices`,
 *     `guidesRepliques`) tombent là où tombe le définitif ;
 *  5. l'axe DESSINÉ (instructions du Graphics `guides`) : autant de lignes que
 *     le mode en montre, toutes par le centre attendu ; et après un PAN de
 *     (37, 23) px, l'axe a suivi l'ENCRE (n°179 : un mémo clé sur la pose
 *     composée ne voit pas un pan à ×10²⁰).
 * Contre-preuves : le pixel à 30 px du trait est du papier ; le groupe de V ne
 * reconnaît pas les répliques de H ; l'axe ne passe pas 40 px à côté.
 *
 * DÉCORS EN PLUS (une page chacun) :
 *  · À CHEVAL : axe posé à la racine (×10⁶), zoom ×10¹² SUR l'axe, trait né
 *    dans l'étage 1 ;
 *  · À CHEVAL PROFOND (garde) : même chose jusqu'à ×10²⁰ et ×10⁴⁰ — la descente
 *    de l'ancre sur 2 et 4 étages, jugée contre le centre de la vue ;
 *  · TROP LOIN (garde) : axe à la racine, plongée ×10³⁰ ailleurs — refus nommé,
 *    aucune réplique, index du nœud non agrandi ;
 *  · TROP LOIN À L'ÉTAGE 1 (garde v2) : juste après une bascule, une ancre racine
 *    « joignable » en px mais à ~2⁵² unités du nœud — même refus ;
 *  · REBASAGE PENDANT UNE ROTATION (garde v2) : le rite racine pointe posée sur
 *    le nœud vert, l'axe suit la pointe ;
 *  · PERSPECTIVE (garde v2) : l'allumer n'écrit pas le nœud de la caméra ; et
 *    (A74c, N-f) l'éditeur ouvert n'y dessine pas les nœuds de l'ancre ;
 *  · GRILLE PROFONDE NON RECENTRÉE (garde v3, B1′) : grille allumée à la
 *    racine, plongée ×10¹⁰ à 300 px de son centre SANS repasser par « Aucun »
 *    — elle reste tracée, À SA PHASE (A74c : `(ligne − ancre) mod pas ≈ 0`,
 *    contre-preuve à pas/2) ; Symétrie rechoisie de là (A74c) : l'axe REVIENT
 *    au centre de la vue, style gardé (la sortie douce, annoncée), et la note
 *    le suit dans le même tour (N-a) ; puis une symétrie suspendue → Grille :
 *    l'ancre, JOIGNABLE de la grille, n'est PAS recentrée ; un appel sans
 *    centre (banc, pont) ne recentre rien ; une ancre joignable rechoisie reste
 *    au bit ;
 *  · RAFALE (A74c) : cinq traits vite sous une symétrie suspendue → UN seul
 *    toast « suspendue » ; sortie puis retour hors de portée → un de plus ;
 *    `copies` vaut 1 tant qu'elle est suspendue (N-e) ;
 *  · SUR L'AXE (garde v3, N3) : plongée SUR la droite miroir, loin du point
 *    d'ancre — REFUS CONNU (ni axe ni copie), question de goût pour Reda :
 *    `dette: 'A74-axe'` ;
 *  · GOMME (garde v3, C1) : sous une symétrie SUSPENDUE la découpe revient ;
 *    sous une symétrie active, le refus « symétrie » reste ;
 *  · AU-DESSUS : axe posé dans l'étage 1 (×10¹²), dézoom à ×10⁶ (racine) — le
 *    guide reste visible et réplique (non-régression vs HEAD, où tout était
 *    racine) ;
 *  · HORS DE PORTÉE : axe posé dans un étage, trait dans un étage SŒUR — rien
 *    de tracé, un indicateur, un refus NOMMÉ au relâché, « Réinitialiser » le
 *    ramène ; plus un `nd` inconnu de la table ;
 *  · PERSISTANCE : axe posé dans un étage VIERGE (provisoire), rechargement, et
 *    aller-retour `.encre` ; relectures hostiles, dont l'id que le prochain
 *    `adopter` RECRÉERA (garde v3, N9 b).
 *
 * MESURES SUR LES VOISINS (même module, même ancre) : grille, isométrique,
 * points — une ligne par l'ancre, et après le pan elle a suivi l'encre ;
 * perspective (points de fuite : un AUTRE lieu, hors du correctif A74) — rouge
 * CONNU au-delà de 2⁵² px de précision, déclaré `dette: 'A74b'` ; assistance
 * (grille) — le trait posé reste droit.
 *
 * ⚠️ SANS `?seed=` — un semis pose des traits dans le décor. Le contexte
 * Playwright fournit une IndexedDB VIERGE et ÉPHÉMÈRE, sur un port qui n'est
 * pas celui de Reda : son document n'est jamais touché.
 *
 *   ENCRE_URL=http://localhost:5261 npm run banc:symetrie-profonde
 *   ENCRE_URL=http://localhost:5261 BANC_QUERY='?legacy=1' npm run banc:symetrie-profonde
 *   BANC_PARTIES=paliers,cheval,profond,loin,loin1,rebase,perspective,grille,rafale,axe,gomme,dessus,portee,persistance (défaut : tout)
 */

import { frame, geste, jouer, ouvrir, relacher, segment } from './harnais.mjs'
import { choisirOutil, obstacle, reglerTaille, verrouEpaisseur } from './pilote.mjs'
import { appuyerGuides, ouvrirOngletActions } from './barre-pilote.mjs'

const W = 1280
const H = 800
const QUERY = process.env.BANC_QUERY ?? ''
const PARTIES = process.env.BANC_PARTIES ? process.env.BANC_PARTIES.split(',') : null
const joue = (p) => PARTIES === null || PARTIES.includes(p)

/** Tolérance de position, px écran. */
const EPS_PX = 0.5
/** Le centre de la vue : là où le bouton pose l'ancre. */
const CX = W / 2
const CY = H / 2
/** Le trait hors axe, dans UN secteur du radial (−80° → −55° autour du centre,
 * rayons 260 → 150 px) : ses huit copies tombent dans huit secteurs distincts,
 * toutes à l'écran. */
const P0 = [CX + 260 * Math.cos((-80 * Math.PI) / 180), CY + 260 * Math.sin((-80 * Math.PI) / 180)]
const P1 = [CX + 150 * Math.cos((-55 * Math.PI) / 180), CY + 150 * Math.sin((-55 * Math.PI) / 180)]
const TRAIT = segment(P0[0], P0[1], P1[0], P1[1], 24, 0.5)
/** Le témoin d'encre du palier (et l'échelon du plafond de zoom) : loin du
 * décor et du point de zoom. */
const TEMOIN = segment(1040, 640, 1160, 668, 16, 0.5)
/** Le point vers lequel on zoome entre deux paliers : vide, loin de tout. */
const ANCRE_ZOOM = [1200, 96]
/** Le pan qui doit faire suivre l'axe (n°179). */
const PAN = [37, 23]
const MODES = [
  ['v', false],
  ['h', false],
  ['quadrant', false],
  ['radial', false],
  ['v', true],
  ['h', true],
  ['quadrant', true],
  ['radial', true],
]
const COPIES = { v: 2, h: 2, quadrant: 4, radial: 8 }

/* ─────────────────────────── le groupe attendu ─────────────────────────── */

/** Convention Pixi : x' = a·x + c·y, y' = b·x + d·y. */
const ROT = (t) => [Math.cos(t), Math.sin(t), -Math.sin(t), Math.cos(t)]
/** Réflexion d'axe de direction φ. */
const REFL = (phi) => [Math.cos(2 * phi), Math.sin(2 * phi), Math.sin(2 * phi), -Math.cos(2 * phi)]
const DEG = Math.PI / 180
/** LE GROUPE, ÉCRIT À LA MAIN (guide non incliné) — sans l'identité. */
function groupeAttendu(sym, rot) {
  if (rot) {
    const n = COPIES[sym]
    const out = []
    for (let k = 1; k < n; k++) out.push(ROT((k * 360 * DEG) / n))
    return out
  }
  if (sym === 'v') return [[-1, 0, 0, 1]] // axe vertical : gauche ↔ droite
  if (sym === 'h') return [[1, 0, 0, -1]] // axe horizontal : haut ↔ bas
  if (sym === 'quadrant') return [[-1, 0, 0, 1], [1, 0, 0, -1], [-1, 0, 0, -1]]
  // radial : quatre axes (0°, 45°, 90°, 135°) et les rotations de 90°
  return [REFL(0), REFL(45 * DEG), REFL(90 * DEG), REFL(135 * DEG), ROT(90 * DEG), ROT(180 * DEG), ROT(270 * DEG)]
}
const appliquer = (M, s, p) => [s[0] + M[0] * (p[0] - s[0]) + M[2] * (p[1] - s[1]), s[1] + M[1] * (p[0] - s[0]) + M[3] * (p[1] - s[1])]
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const r2 = (v) => (Number.isFinite(v) ? Math.round(v * 100) / 100 : v)

/* ─────────────────────────────── outillage ─────────────────────────────── */

const dodo = async (page, ms = 300) => {
  await page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
  await frame(page, 4)
}

/** Le zoom TOTAL visé autour d'un point d'écran — `zoomAtDirect`, l'écrivain du
 * pincement, qui exerce la bascule d'étage. */
const poserZoom = async (page, z, [px, py]) => {
  await page.evaluate(
    ([zz, x, y]) => {
      const c = window.__encre.camera
      c.zoomAtDirect(x, y, zz / c.tzoom)
    },
    [z, px, py],
  )
  await dodo(page, 450)
}

/**
 * ×10⁶ LOIN DE L'ORIGINE, sur une coordonnée IRRÉGULIÈRE (mantisse pleine) :
 * zoomer droit sur le centre d'une vue neuve garde l'ancre en (0, 0), où « 0 en
 * racine » et « 0 dans le nœud » coïncident — le témoin HEAD y passait par
 * accident (mesuré au premier passage du banc). Un pan fractionnaire à ×1, puis
 * un zoom autour d'un point décentré.
 */
async function decentrer(page) {
  await page.evaluate(() => window.__encre.camera.panDirect(-523.37, 287.91))
  await dodo(page, 150)
  await poserZoom(page, 1e6, [CX + 211, CY - 97])
}

const cam = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    const e = E.etageCam()
    return { node: E.camera.node, etage: e.etage, zoomTotal: e.zoomTotal, zoomLocal: e.zoomLocal }
  })

const guidesEtat = (page) =>
  page.evaluate(() => {
    const g = window.__encre.guides()
    return {
      mode: g.etat.mode,
      sym: g.etat.sym,
      rotational: g.etat.rotational,
      x: g.etat.x,
      y: g.etat.y,
      angle: g.etat.angle,
      // ABSENT sur un build d'avant A74 : l'ancre y est TOUJOURS à la racine.
      nd: g.etat.nd ?? 0,
      ndPublie: g.etat.nd !== undefined,
      // ABSENT avant A74 aussi : `undefined`, jamais confondu avec « joignable ».
      hors: g.horsDePortee,
      lignes: g.lignes,
      decade: g.decade,
    }
  })

/** L'ANCRE À L'ÉCRAN, dérivée de l'état du guide : projetée depuis SON nœud
 * (`noeudVersEcran`) ; si elle est plus PROFONDE que la caméra (on a dézoomé
 * au-dessus d'elle), composée d'abord vers le nœud de la caméra par la
 * définition même des nœuds (`ox + x·2⁻³²`). `null` : hors de portée. */
const ancreEcran = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    const c = E.camera
    const g = E.guides().etat
    const nd = g.nd ?? 0
    if (c.noeudVersEcran(g.x, g.y, nd)) return [c.ecrX, c.ecrY]
    let x = g.x
    let y = g.y
    let n = c.table.get(nd)
    while (n !== undefined && n.id !== c.node) {
      if (n.parent === -1) return null
      x = n.ox + x * 2 ** -32
      y = n.oy + y * 2 ** -32
      n = c.table.get(n.parent)
    }
    if (n === undefined || !c.noeudVersEcran(x, y, c.node)) return null
    return [c.ecrX, c.ecrY]
  })

/** Le centre de la VUE, en px : là où le bouton pose l'ancre et où un zoom
 * centré la laisse — l'attendu INDÉPENDANT de `etat` (n°48). */
const CENTRE = [CX, CY]

/** Le CONTRAT « l'ancre est au centre de la vue » (bouton, « Réinitialiser »,
 * zoom centré), jugé sur la projection de l'état contre le centre — une ancre
 * mal posée mais cohérente avec elle-même tombe ICI, pas en NON JOUÉ plus loin. */
async function ancreAuCentre(page, j, tag) {
  const s = await ancreEcran(page)
  return j.cas(
    `${tag} · l'ancre est au CENTRE de la vue`,
    `à ≤ ${EPS_PX} px de (${CX}, ${CY})`,
    s === null ? 'hors de portée' : `(${r2(s[0])}, ${r2(s[1])}) · écart ${r2(dist(s, CENTRE))} px`,
    s !== null && dist(s, CENTRE) <= EPS_PX,
  )
}

const vivants = (page) =>
  page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).map((s) => s.id))

/** Les traits `ids`, à l'écran : nœud, couleur, origine / milieu / dernier
 * point projetés depuis leur nœud (canevas non tourné). */
const projeter = (page, ids) =>
  page.evaluate((liste) => {
    const E = window.__encre
    const c = E.camera
    return liste.map((id) => {
      const s = E.strokes[id]
      const nd = s.nd ?? 0
      if (!c.noeudVersEcran(s.originX, s.originY, nd)) return { id, nd, joignable: false }
      const k = c.vueZoom / s.drawZoom
      const ox = c.ecrX
      const oy = c.ecrY
      const n = s.points.length / 3
      const p = (i) => [ox + s.points[i * 3] * k, oy + s.points[i * 3 + 1] * k]
      return { id, nd, joignable: true, color: s.color, n, o: p(0), m: p(Math.floor(n / 2)), l: p(n - 1), erase: s.erase === true }
    })
  }, ids)

/** Les SEGMENTS et les DISQUES que le Graphics `guides` porte, lus dans ses
 * instructions (pas dans l'état qui les a produites). */
const traceGuides = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    // Depuis A81, les surcouches vivent dans un groupe de rendu dédié : on les
    // trouve par la sonde `__encre.surcouches()`, sinon (build d'avant) sur le
    // stage. INTROUVABLE = ÉCHEC NET (garde A81) : sans cela, chaque cas
    // d'ABSENCE (« hors de portée », 0 segment) passerait au vert sans rien prouver.
    const g = typeof E.surcouches === 'function' && E.surcouches().guides !== undefined
      ? E.surcouches().guides
      : E.app.stage.children.find((x) => x.label === 'guides')
    if (g === undefined) throw new Error('banc : Graphics « guides » introuvable (ni dans les surcouches ni sur le stage)')
    const segs = []
    const disques = []
    for (const i of g?.context?.instructions ?? []) {
      let dep = null
      for (const p of i.data?.path?.instructions ?? []) {
        if (p.action === 'moveTo') dep = [p.data[0], p.data[1]]
        else if (p.action === 'lineTo' && dep !== null) {
          segs.push([dep[0], dep[1], p.data[0], p.data[1]])
          dep = [p.data[0], p.data[1]]
        } else if (p.action === 'circle') disques.push([p.data[0], p.data[1], p.data[2]])
      }
    }
    return { trouve: g !== undefined, segs, disques }
  })

/** Distance d'un point à la DROITE portée par un segment. */
const distDroite = ([x0, y0, x1, y1], [px, py]) => {
  const L = Math.hypot(x1 - x0, y1 - y0)
  return L === 0 ? Infinity : Math.abs((x1 - x0) * (y0 - py) - (x0 - px) * (y1 - y0)) / L
}

/** L'ENCRE AU PIXEL, sur ce que l'écran MONTRE (capture décodée dans la page) :
 * pour chaque point, le nombre de px d'une fenêtre 5×5 dont la couleur est à
 * `tol` de l'encre. */
async function encreAux(page, pts, hex, tol = 48) {
  const buf = await page.screenshot({ type: 'png' })
  return page.evaluate(
    async ([b64, liste, hx, t]) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + b64
      await img.decode()
      const cv = document.createElement('canvas')
      cv.width = img.width
      cv.height = img.height
      const ctx = cv.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(img, 0, 0)
      const k = cv.width / window.innerWidth
      const v = parseInt(String(hx).replace('#', ''), 16)
      const enc = [(v >> 16) & 255, (v >> 8) & 255, v & 255]
      return liste.map(([x, y]) => {
        let n = 0
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const X = Math.round((x + dx) * k)
            const Y = Math.round((y + dy) * k)
            if (X < 0 || Y < 0 || X >= cv.width || Y >= cv.height) continue
            const d = ctx.getImageData(X, Y, 1, 1).data
            let m = 0
            for (let c = 0; c < 3; c++) m = Math.max(m, Math.abs(d[c] - enc[c]))
            if (m <= t) n++
          }
        }
        return n
      })
    },
    [buf.toString('base64'), pts, hex, tol],
  )
}

/** Un point est-il SUR le canvas (aucune barre, aucun panneau dessus) ? */
const surCanvas = (page, pts) =>
  page.evaluate(
    (liste) =>
      liste.map(([x, y]) => {
        if (!(x >= 4 && y >= 4 && x <= window.innerWidth - 4 && y <= window.innerHeight - 4)) return false
        const el = document.elementFromPoint(Math.round(x), Math.round(y))
        return el !== null && el.tagName === 'CANVAS'
      }),
    pts,
  )

async function panneauGuides(page, ouvert) {
  const est = await page.evaluate(() => document.getElementById('guides')?.classList.contains('ouvert') === true)
  if (est !== ouvert) {
    await appuyerGuides(page)
    await page.waitForTimeout(150)
  }
  // Le focus ne reste jamais dans un réglage du panneau : ⌘Z doit aller au canvas.
  await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : null))
}

/** « Aucun » : le bouton du popover d'avant, ou — l'écran d'édition n'en ayant
 * plus (l'interrupteur vit dans Actions › Toile) — la MÊME porte, `setModeGuide`. */
async function aucun(page) {
  if (await page.locator('#gd-aucun').isVisible().catch(() => false)) return page.click('#gd-aucun')
  await page.evaluate(() => window.__encre.guidesOps.mode('aucun'))
}
/** Les sous-modes vivent dans le menu « Options » de l'écran : le déplier. */
async function options(page) {
  const b = page.locator('#gd-options-btn')
  if ((await b.count()) > 0 && (await b.isVisible()) && (await b.getAttribute('aria-expanded')) !== 'true') await b.click()
}

/** Allume le guide `mode` PAR SES BOUTONS, en repassant par « Aucun » : c'est
 * l'allumage depuis éteint qui recentre l'ancre sur la vue. */
async function allumer(page, mode) {
  await panneauGuides(page, true)
  await aucun(page)
  await page.waitForTimeout(60)
  // L'écran d'édition range « Points » dans les Options de « Grille 2D » : on
  // allume la grille (recentrage depuis éteint), puis on choisit le motif.
  if (mode === 'points' && (await page.locator('#gd-options-btn').count()) > 0) {
    await page.click('#gd-grille')
    await options(page)
    await page.click('#gd-points')
  } else await page.click(`#gd-${mode}`)
  await page.waitForTimeout(60)
  await panneauGuides(page, false)
  await frame(page, 3)
}

async function eteindre(page) {
  await panneauGuides(page, true)
  await aucun(page)
  await page.waitForTimeout(60)
  await panneauGuides(page, false)
  await frame(page, 2)
}

/** Le type de symétrie et le toggle rotationnel, sans recentrer l'ancre. */
async function reglerSym(page, sym, rot) {
  await panneauGuides(page, true)
  await options(page)
  await page.click(`#gd-sym-${sym}`)
  await page.waitForTimeout(50)
  await page.setChecked('#gd-rotational', rot)
  await page.waitForTimeout(50)
  await panneauGuides(page, false)
  await frame(page, 3)
}

async function tracer(page, cdp, pts) {
  const gene = await obstacle(page, pts)
  if (gene !== null) return gene
  await geste(cdp, pts, { type: 'pen' })
  await dodo(page, 350)
  return null
}

const toastTexte = (page) => page.evaluate(() => document.getElementById('toast')?.textContent ?? '')
/** T1b garde cause + sortie dans la rangée live ; le détail du style se lit
 * dans l’Aide, au lieu de répéter un paragraphe dans le panneau. */
const noteHorsPortee = (s) => /⚠\s*(?:trop loin|ailleurs dans le zoom)/i.test(s) || /HORS DE PORTÉE/i.test(s)
const sortieGuideVisible = (s) => /rechoisissez (?:le guide|«)/i.test(s)
const noteAucuneReplique = (s) => /aucune réplique ici|rien n’est tracé ni répliqué|rien n'est tracé ni répliqué/i.test(s)
const noteAssistance = (s) => /assistance conservée si active|assistance.{0,80}reste active/i.test(s)
const aideGuidesTexte = (page) => page.evaluate(() => document.getElementById('aide-guides')?.textContent ?? '')

/**
 * LE COMPTE DES TOASTS (A74c) : un observateur de mutations note chaque texte
 * posé dans `#toast`, quel que soit le moment où le banc lit (lire `#toast` à la
 * fin ne dit que le DERNIER). ⚠️ Blink peut court-circuiter `textContent =` sur
 * un enfant texte au MÊME contenu (aucune mutation — garde A74c) : deux toasts
 * identiques À LA SUITE s'y confondraient. D'où `viderToast` AVANT chaque geste
 * compté : chaque toast part d'un élément vide et ajoute toujours un nœud. Un
 * effacement (`textContent = ''`) n'ajoute aucun nœud, donc rien au compte.
 */
const compterToasts = (page) =>
  page.evaluate(() => {
    if (window.__a74cToasts) return
    const vus = (window.__a74cToasts = [])
    const el = document.getElementById('toast')
    new MutationObserver((recs) => {
      for (const r of recs) for (const n of r.addedNodes) vus.push(n.textContent ?? '')
    }).observe(el, { childList: true })
  })
const toastsVus = (page) => page.evaluate(() => [...(window.__a74cToasts ?? [])])
const viderToast = (page) =>
  page.evaluate(() => {
    const el = document.getElementById('toast')
    if (el) el.textContent = ''
  })

/**
 * Le tracé du Graphics `guides` PAR LOT (une instruction `stroke`/`fill`), avec
 * son alpha (A74c) : une grille met chaque famille dans UN lot, la subdivision
 * plus pâle (`opacite · alphaSub · 0,6`) que les lignes principales
 * (`opacite`) — c'est ce qui permet de juger la phase sur le pas PRINCIPAL.
 * Le Graphics se cherche comme dans `traceGuides` après A81 (la sonde des
 * surcouches si elle existe, sinon l'enfant du stage), et son absence LÈVE :
 * un tracé introuvable lu comme « aucune ligne » ferait passer les cas
 * d'absence sans rien prouver.
 */
const traceLots = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    const g = (typeof E.surcouches === 'function' ? E.surcouches()?.guides : undefined) ?? E.app.stage.children.find((x) => x.label === 'guides')
    if (g === undefined) throw new Error('traceLots : Graphics « guides » introuvable')
    const lots = []
    for (const i of g?.context?.instructions ?? []) {
      const segs = []
      let dep = null
      for (const p of i.data?.path?.instructions ?? []) {
        if (p.action === 'moveTo') dep = [p.data[0], p.data[1]]
        else if (p.action === 'lineTo' && dep !== null) {
          segs.push([dep[0], dep[1], p.data[0], p.data[1]])
          dep = [p.data[0], p.data[1]]
        }
      }
      lots.push({ action: i.action, alpha: i.data?.style?.alpha ?? null, segs })
    }
    return lots
  })

/**
 * LA PHASE D'UNE GRILLE NON TOURNÉE (A74c) : chaque ligne est à un multiple du
 * pas de l'ancre `a` le long de sa normale — x pour une verticale, y pour une
 * horizontale. Rend le pire résidu `min(r, pas − r)`, en px. L'ancre attendue
 * est dérivée de la GÉOMÉTRIE du zoom (point fixe, facteur), jamais relue dans
 * l'état du guide (n°48).
 */
function pirePhase(segs, a, pas) {
  let pire = 0
  for (const [x0, y0, x1, y1] of segs) {
    const vert = Math.abs(x1 - x0) < Math.abs(y1 - y0)
    const d = vert ? x0 - a[0] : y0 - a[1]
    const r = ((d % pas) + pas) % pas
    pire = Math.max(pire, Math.min(r, pas - r))
  }
  return pire
}

/** Clique un bouton du panneau ET lit la note dans le MÊME tour (A74c, N-a) :
 * un `majPanneau` qui lirait une observation périmée se voit ici, avant que la
 * frame suivante ne la récrive. Le panneau doit être ouvert. */
const lireNoteDansPage = () => {
  const note = document.getElementById('gd-note')
  const etatEl = document.getElementById('gd-etat')
  const porteeEl = document.getElementById('gd-portee')
  // Base antérieure : le texte vivait dans le parent (et avait remplacé ses
  // enfants). Patch : deux rangées explicites, même si le panneau est masqué.
  if (etatEl === null && porteeEl === null) return note?.textContent ?? ''
  const etat = etatEl?.textContent ?? ''
  const portee = porteeEl?.textContent ?? ''
  return [etat, portee].filter(Boolean).join(' · ')
}
const lireNote = (page) => page.evaluate(lireNoteDansPage)
const cliquerEtLireNote = (page, id) =>
  page.evaluate((sel) => {
    document.getElementById(sel).click()
    const note = document.getElementById('gd-note')
    const etatEl = document.getElementById('gd-etat')
    const porteeEl = document.getElementById('gd-portee')
    if (etatEl === null && porteeEl === null) return note?.textContent ?? ''
    const etat = etatEl?.textContent ?? ''
    const portee = porteeEl?.textContent ?? ''
    return [etat, portee].filter(Boolean).join(' · ')
  }, id)

/** Le bilan du dernier relâché de gomme (`__encre.gomme()`), et les bandes
 * vivantes du DOCUMENT (n°48) — le motif de `banc-gomme-destructive`. */
const bilanGomme = (page) => page.evaluate(() => window.__encre.gomme())
const bandes = (page) => page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted && s.erase).length)

/** Un passage de gomme (40 px, plus large que le pinceau de 32 px : une
 * traversée PLEINE, la seule que la découpe accepte). */
async function gommer(page, cdp, pts) {
  await choisirOutil(page, 'gomme')
  await reglerTaille(page, 40)
  const gene = await obstacle(page, pts)
  if (gene !== null) return gene
  await geste(cdp, pts, { type: 'pen' })
  await dodo(page, 600)
  return null
}

/** Écrit la méta `guides` d'une base EN DIRECT (motif d'`ecrireCameraEnBase`
 * de `banc-persistance-profonde`) — après un vidage, pour qu'aucune écriture
 * de l'app ne la recouvre au rechargement. */
const ecrireMetaGuides = (page, nom, enreg) =>
  page.evaluate(async ([base, g]) => {
    const db = await new Promise((res, rej) => {
      const rq = indexedDB.open(base)
      rq.onsuccess = () => res(rq.result)
      rq.onerror = () => rej(rq.error)
    })
    await new Promise((res, rej) => {
      const tx = db.transaction('meta', 'readwrite')
      tx.objectStore('meta').put(g, 'guides')
      tx.oncomplete = () => res()
      tx.onerror = () => rej(tx.error)
    })
    db.close()
  }, [nom, enreg])

/* ──────────────────────── un mode, joué au pixel ──────────────────────── */

/**
 * Trace le trait, lit les répliques VIVES pointe posée, relâche, attend le
 * fondu en ms réelles, puis juge les cinq oracles. Rend l'état utile au pan.
 */
async function jouerMode(page, cdp, j, nom, sym, rot, { pan = false, contre = false } = {}) {
  const cas = j.cas.bind(j)
  const tag = `${nom} · ${sym}${rot ? ' rot.' : ''}`
  const avant = new Set(await vivants(page))
  const gene = await obstacle(page, TRAIT)
  if (gene !== null) {
    cas(`${tag} · prémisse — le trait va au canvas`, 'aucun obstacle', gene, false)
    return
  }
  await geste(cdp, TRAIT, { type: 'pen', sansRelache: true })
  await frame(page, 3)
  const vif = await page.evaluate(() => ({
    mats: window.__encre.guidesMatrices(),
    reps: window.__encre.guidesRepliques().filter((r) => r.visible).length,
  }))
  const fin = TRAIT[TRAIT.length - 1]
  await relacher(cdp, fin[0], fin[1], 'pen')
  // Le fondu de naissance court sur l'horloge MURALE (n°41/46).
  await dodo(page, 650)
  const camNd = (await cam(page)).node
  const neufs = (await vivants(page)).filter((id) => !avant.has(id)).sort((a, b) => a - b)
  const n = COPIES[sym]
  const P = await projeter(page, neufs)
  const orig = P[0]
  const reps = P.slice(1)

  /* 1. le document */
  cas(
    `${tag} · (1) document — ${n - 1} réplique(s), toutes dans le nœud du trait`,
    `${n} traits neufs, nd = ${camNd} pour tous`,
    `${neufs.length} neuf(s) · nd ${JSON.stringify(P.map((t) => t.nd))}`,
    neufs.length === n && P.every((t) => t.nd === camNd && t.joignable),
  )
  if (orig === undefined || !orig.joignable) return null

  /* 2. l'isométrie exacte, autour de l'ancre attendue — le CENTRE DE LA VUE,
   * pas une projection de `etat` (n°48 : `ancreEcran` recopierait la
   * composition du code jugé ; une ancre mal placée mais cohérente passerait).
   * Le contrat « le bouton pose au centre, un zoom centré l'y laisse » est
   * asserté à part (`ancreAuCentre`). */
  const s = CENTRE
  const G = groupeAttendu(sym, rot)
  const libres = new Set(reps.filter((r) => r.joignable).map((r) => r.id))
  let pire = 0
  let trouves = 0
  const attendus = []
  for (const M of G) {
    const eo = appliquer(M, s ?? [NaN, NaN], orig.o)
    const em = appliquer(M, s ?? [NaN, NaN], orig.m)
    const el = appliquer(M, s ?? [NaN, NaN], orig.l)
    attendus.push(em)
    let best = null
    for (const r of reps) {
      if (!libres.has(r.id)) continue
      const e = Math.max(dist(r.o, eo), dist(r.m, em), dist(r.l, el))
      if (best === null || e < best.e) best = { id: r.id, e }
    }
    if (best !== null && best.e <= EPS_PX) {
      libres.delete(best.id)
      trouves++
      pire = Math.max(pire, best.e)
    } else {
      pire = Math.max(pire, best === null ? Infinity : best.e)
    }
  }
  cas(
    `${tag} · (2) chaque réplique = l'isométrie EXACTE de l'original autour de l'ancre`,
    `${G.length} isométrie(s) retrouvée(s), écart ≤ ${EPS_PX} px`,
    `ancre ${s === null ? 'HORS DE PORTÉE' : `(${r2(s[0])}, ${r2(s[1])})`} · ${trouves}/${G.length} · pire ${r2(pire)} px`,
    s !== null && trouves === G.length && reps.length === G.length,
  )
  if (contre) {
    // Le groupe de V ne doit PAS reconnaître les répliques de H.
    const V = [-1, 0, 0, 1]
    const ev = appliquer(V, s ?? [CX, CY], orig.o)
    const ok = reps.some((r) => dist(r.o, ev) <= EPS_PX)
    j.cas(`${tag} · (2) l'oracle d'isométrie doit TOMBER sur le groupe d'un autre mode (V pour H)`, 'une réplique à l’image par V', `${ok}`, ok, { contrePreuve: true })
  }

  /* 3. de l'encre au pixel, là où chaque réplique doit être */
  const visibles = await surCanvas(page, [orig.m, ...attendus])
  if (visibles.every(Boolean)) {
    const enc = await encreAux(page, [orig.m, ...attendus], orig.color)
    const vides = enc.slice(1).filter((k) => k < 5).length
    cas(
      `${tag} · (3) de l'encre AU PIXEL au milieu attendu de chaque réplique`,
      `≥ 5 px d'encre (fenêtre 5×5) sur l'original et sur les ${attendus.length} réplique(s)`,
      `original ${enc[0]} px · répliques ${JSON.stringify(enc.slice(1))}`,
      enc[0] >= 5 && vides === 0,
    )
    if (contre) {
      // À 30 px du trait, perpendiculairement : du papier.
      const ux = orig.l[0] - orig.o[0]
      const uy = orig.l[1] - orig.o[1]
      const L = Math.hypot(ux, uy)
      const q = [orig.m[0] - (uy / L) * 30, orig.m[1] + (ux / L) * 30]
      const [k] = await encreAux(page, [q], orig.color)
      j.cas(`${tag} · (3) l'oracle pixel doit TOMBER à 30 px du trait (papier)`, '≥ 5 px d’encre', `${k} px`, k >= 5, { contrePreuve: true })
    }
  } else {
    j.nonJoue(`${tag} · (3) encre au pixel`, `un milieu attendu est hors du canvas ou sous l'interface : ${JSON.stringify(visibles)}`)
  }

  /* 4. les répliques vives tombent là où tombe le définitif */
  let pireVif = 0
  let vusVif = 0
  const libresVif = new Set(reps.map((r) => r.id))
  for (const m of vif.mats) {
    const L = (p) => [m.a * p[0] + m.c * p[1] + m.tx, m.b * p[0] + m.d * p[1] + m.ty]
    const eo = L(orig.o)
    const el = L(orig.l)
    let best = null
    for (const r of reps) {
      if (!libresVif.has(r.id)) continue
      const e = Math.max(dist(r.o, eo), dist(r.l, el))
      if (best === null || e < best.e) best = { id: r.id, e }
    }
    if (best !== null && best.e <= EPS_PX) {
      libresVif.delete(best.id)
      vusVif++
    }
    pireVif = Math.max(pireVif, best === null ? Infinity : best.e)
  }
  cas(
    `${tag} · (4) pendant le geste, les répliques VIVES tombent sur le définitif`,
    `${n - 1} vive(s) visible(s), ${n - 1} matrice(s), chacune sur une réplique posée à ${EPS_PX} px`,
    `${vif.reps} visible(s) · ${vif.mats.length} matrice(s) · ${vusVif} retrouvée(s) · pire ${r2(pireVif)} px`,
    vif.reps === n - 1 && vif.mats.length === n - 1 && vusVif === n - 1,
  )

  /* 5. l'axe dessiné passe par le centre attendu */
  const tr = await traceGuides(page)
  const lignesAttendues = n / 2
  const parS = s === null ? [] : tr.segs.filter((g) => distDroite(g, s) <= EPS_PX)
  cas(
    `${tag} · (5) l'axe DESSINÉ : ${lignesAttendues} ligne(s), toutes par le centre attendu`,
    `${lignesAttendues} segment(s), tous à ≤ ${EPS_PX} px de l'ancre`,
    `${tr.segs.length} segment(s) · ${parS.length} par l'ancre`,
    tr.segs.length === lignesAttendues && parS.length === lignesAttendues,
  )
  if (contre && s !== null) {
    // À côté de l'ancre, sur AUCUNE des directions 0°, 45°, 90°, 135°.
    const faux = [s[0] + 31, s[1] + 43]
    const ok = tr.segs.length > 0 && tr.segs.every((g) => distDroite(g, faux) <= EPS_PX)
    j.cas(`${tag} · (5) l'oracle d'axe doit TOMBER 53 px à côté`, 'toutes les lignes par (s.x+31, s.y+43)', `${ok}`, ok, { contrePreuve: true })
  }

  /* 5b. le pan : l'axe suit l'ENCRE */
  if (pan && s !== null) {
    await page.evaluate(([dx, dy]) => window.__encre.camera.panDirect(dx, dy), PAN)
    await dodo(page, 200)
    const [o2] = await projeter(page, [orig.id])
    const d = [o2.o[0] - orig.o[0], o2.o[1] - orig.o[1]]
    const tr2 = await traceGuides(page)
    const cible = [s[0] + d[0], s[1] + d[1]]
    const par = tr2.segs.filter((g) => distDroite(g, cible) <= EPS_PX)
    cas(
      `${tag} · (5b) après un pan de (${PAN.join(', ')}) px, l'axe a SUIVI l'encre`,
      `l'encre bouge de ~${r2(Math.hypot(...PAN))} px ; ${lignesAttendues} ligne(s) par l'ancre + ce déplacement`,
      `encre Δ (${r2(d[0])}, ${r2(d[1])}) · ${tr2.segs.length} segment(s) · ${par.length} par la cible`,
      Math.hypot(d[0], d[1]) > 30 && par.length === lignesAttendues && tr2.segs.length === lignesAttendues,
    )
    await page.evaluate(([dx, dy]) => window.__encre.camera.panDirect(-dx, -dy), PAN)
    await dodo(page, 200)
  }

  // Le coup entier s'annule d'un ⌘Z (un seul pas d'historique) : le décor
  // suivant repart d'un écran propre.
  await page.keyboard.press('Meta+z')
  await dodo(page, 250)
  const apres = new Set(await vivants(page))
  cas(
    `${tag} · ⌘Z retire le coup ENTIER (original et répliques)`,
    `aucun des ${neufs.length} traits neufs vivant`,
    `${neufs.filter((id) => apres.has(id)).length} encore vivant(s)`,
    neufs.every((id) => !apres.has(id)),
  )
  return true
}

/* ───────────────────── les voisins : grilles, perspective ───────────────────── */

/** Familles de lignes par l'ancre, et après le pan par l'ancre + Δ de l'encre. */
async function jouerGrille(page, j, nom, mode, idTemoin, familles) {
  const tag = `${nom} · ${mode}`
  await allumer(page, mode)
  await dodo(page, 150)
  await ancreAuCentre(page, j, tag)
  const s = CENTRE
  const tr = await traceGuides(page)
  const parS = (t, p) => (mode === 'points' ? t.disques.filter((dq) => dist(dq, p) <= EPS_PX).length : t.segs.filter((g) => distDroite(g, p) <= EPS_PX).length)
  const n0 = s === null ? 0 : parS(tr, s)
  const [t0] = await projeter(page, [idTemoin])
  await page.evaluate(([dx, dy]) => window.__encre.camera.panDirect(dx, dy), PAN)
  await dodo(page, 200)
  const [t1] = await projeter(page, [idTemoin])
  const d = [t1.o[0] - t0.o[0], t1.o[1] - t0.o[1]]
  const tr2 = await traceGuides(page)
  const n1 = s === null ? 0 : parS(tr2, [s[0] + d[0], s[1] + d[1]])
  await page.evaluate(([dx, dy]) => window.__encre.camera.panDirect(-dx, -dy), PAN)
  await dodo(page, 150)
  const g = await guidesEtat(page)
  j.cas(
    `${tag} · ${mode === 'points' ? 'un point' : `${familles} ligne(s)`} par l'ancre, et après le pan par l'ancre + Δ de l'encre`,
    `≥ ${familles} avant, ≥ ${familles} après (Δ ≈ ${r2(Math.hypot(...PAN))} px)`,
    `ancre ${s === null ? 'hors de portée' : `(${r2(s[0])}, ${r2(s[1])})`} · ${tr.segs.length} seg./${tr.disques.length} pts · par l'ancre ${n0} · Δ (${r2(d[0])}, ${r2(d[1])}) · après ${n1} · pas écran ${r2(g.decade?.pasEcran)}`,
    s !== null && n0 >= familles && n1 >= familles && Math.hypot(d[0], d[1]) > 30,
  )
}

/** Perspective : un point de fuite posé d'un TAP (panneau ouvert), les rayons
 * par lui, et après le pan par lui + Δ. Les points de fuite sont un AUTRE lieu
 * que l'ancre (hors du correctif A74) : au-delà de la précision composée, rouge
 * CONNU — `dette: 'A74b'`. */
async function jouerPerspective(page, cdp, j, nom, idTemoin, profond) {
  const tag = `${nom} · perspective`
  await allumer(page, 'perspective')
  // Les points de fuite d'un palier précédent survivent à « Aucun » : on les
  // retire par la commande du panneau, un par un.
  await page.evaluate(() => {
    const E = window.__encre
    for (let k = 0; k < 4 && E.guides().pf.length > 0; k++) {
      E.guidesOps.pfSelectionner(0)
      E.guidesOps.pfRetirer()
    }
  })
  await panneauGuides(page, true)
  const PF = [930, 250]
  const libre = await obstacle(page, [PF])
  if (libre !== null) {
    j.nonJoue(`${tag} · rayons par le point de fuite`, `le tap tombe sous l'interface : ${libre}`)
    await panneauGuides(page, false)
    return
  }
  await geste(cdp, [[PF[0], PF[1], 0.5]], { type: 'pen' })
  await dodo(page, 150)
  await panneauGuides(page, false)
  await dodo(page, 100)
  const tr = await traceGuides(page)
  const n0 = tr.segs.filter((g) => distDroite(g, PF) <= EPS_PX).length
  const [t0] = await projeter(page, [idTemoin])
  await page.evaluate(([dx, dy]) => window.__encre.camera.panDirect(dx, dy), PAN)
  await dodo(page, 200)
  const [t1] = await projeter(page, [idTemoin])
  const d = [t1.o[0] - t0.o[0], t1.o[1] - t0.o[1]]
  const tr2 = await traceGuides(page)
  const n1 = tr2.segs.filter((g) => distDroite(g, [PF[0] + d[0], PF[1] + d[1]]) <= EPS_PX).length
  await page.evaluate(([dx, dy]) => window.__encre.camera.panDirect(-dx, -dy), PAN)
  await dodo(page, 150)
  const pf = await page.evaluate(() => window.__encre.guides().pf.length)
  j.cas(
    `${tag} · rayons par le point de fuite TAPÉ, et après le pan par lui + Δ de l'encre`,
    '1 point posé ; ≥ 8 rayons par le tap avant comme après',
    `${pf} point(s) · ${tr.segs.length} seg. · par le tap ${n0} · Δ (${r2(d[0])}, ${r2(d[1])}) · après ${n1}`,
    pf === 1 && n0 >= 8 && n1 >= 8,
    profond ? { dette: 'A74b' } : {},
  )
}

/** L'assistance (grille) : un trait tremblé presque horizontal se pose DROIT. */
async function jouerAssist(page, cdp, j, nom) {
  const tag = `${nom} · assistance (grille)`
  await allumer(page, 'grille')
  await panneauGuides(page, true)
  const coche = await page.evaluate(() => document.getElementById('gd-assist')?.checked === true)
  if (!coche) await page.click('#gd-assist')
  await page.waitForTimeout(80)
  await panneauGuides(page, false)
  const pts = []
  for (let i = 0; i <= 30; i++) {
    const x = 700 + i * 10
    pts.push([x, 560 + (x > 730 ? 7 * Math.sin(i * 0.9) : 0), 0.5])
  }
  const avant = new Set(await vivants(page))
  const g = await tracer(page, cdp, pts)
  const neufs = (await vivants(page)).filter((id) => !avant.has(id))
  let ecart = NaN
  if (g === null && neufs.length === 1) {
    const ys = await page.evaluate((id) => {
      const E = window.__encre
      const c = E.camera
      const s = E.strokes[id]
      if (!c.noeudVersEcran(s.originX, s.originY, s.nd ?? 0)) return null
      const k = c.vueZoom / s.drawZoom
      const out = []
      for (let i = 0; i < s.points.length / 3; i++) out.push(c.ecrY + s.points[i * 3 + 1] * k)
      return out
    }, neufs[0])
    if (ys !== null) ecart = Math.max(...ys) - Math.min(...ys)
  }
  j.cas(
    `${tag} · le trait tremblé (±7 px) se pose DROIT`,
    `1 trait, écart vertical ≤ ${EPS_PX} px`,
    g !== null ? `OBSTACLE ${g}` : `${neufs.length} trait(s) · écart ${r2(ecart)} px`,
    g === null && neufs.length === 1 && ecart <= EPS_PX,
  )
  await page.keyboard.press('Meta+z')
  await dodo(page, 200)
  await panneauGuides(page, true)
  if (await page.evaluate(() => document.getElementById('gd-assist')?.checked === true)) await page.click('#gd-assist')
  await page.waitForTimeout(80)
  await panneauGuides(page, false)
}

/* ─────────────────────────────── un palier ─────────────────────────────── */

async function palier(page, cdp, j, nom, etage, { voisins = true, assist = false, profond = false } = {}) {
  const c = await cam(page)
  const camOk = c.etage === etage
  j.cas(
    `${nom} · prémisse — la caméra est à l'étage ${etage}`,
    `étage ${etage}`,
    `node ${c.node} · étage ${c.etage} · zoom total ${Number(c.zoomTotal).toExponential(3)} · local ${Number(c.zoomLocal).toExponential(3)}`,
    camOk,
  )
  if (!camOk) return false
  await choisirOutil(page, 'technique')
  await reglerTaille(page, 9)
  await allumer(page, 'symetrie')
  const g = await guidesEtat(page)
  j.note(`${nom} · ancre posée par le bouton : nœud ${g.ndPublie ? g.nd : '(non publié — racine)'} · caméra ${c.node}`)
  await ancreAuCentre(page, j, `${nom} · bouton Symétrie`)
  for (const [sym, rot] of MODES) {
    await reglerSym(page, sym, rot)
    await jouerMode(page, cdp, j, nom, sym, rot, { pan: sym === 'v' && !rot, contre: sym === 'h' && !rot && nom === '×1' })
  }
  await eteindre(page)
  // Le témoin d'encre (et l'échelon du plafond de zoom du palier suivant).
  const avant = new Set(await vivants(page))
  const gene = await tracer(page, cdp, TEMOIN)
  const temoin = (await vivants(page)).filter((id) => !avant.has(id))[0]
  if (gene !== null || temoin === undefined) {
    j.cas(`${nom} · prémisse — le témoin d'encre est posé`, '1 trait', gene ?? 'aucun', false)
    return false
  }
  if (voisins) {
    await jouerGrille(page, j, nom, 'grille', temoin, 2)
    await jouerGrille(page, j, nom, 'iso', temoin, 3)
    await jouerGrille(page, j, nom, 'points', temoin, 1)
    await jouerPerspective(page, cdp, j, nom, temoin, profond)
    await eteindre(page)
  }
  if (assist) {
    await jouerAssist(page, cdp, j, nom)
    await eteindre(page)
  }
  return true
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC — la symétrie (et les guides) en zoom profond (A74)', async (j) => {
  /* ══ Paliers : ×1 → ×10⁶ → ×10¹² → ×10²⁰ → (×10³⁰) → ×10⁴⁰ ══ */
  if (joue('paliers')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      let ok = await palier(page, cdp, j, '×1', 0, { assist: true })
      for (const [nom, z, etage, o] of [
        ['×10⁶', 1e6, 0, {}],
        ['×10¹²', 1e12, 1, {}],
        ['×10²⁰', 1e20, 2, { assist: true, profond: true }],
        ['×10³⁰ (échelon)', 1e30, 3, null],
        ['×10⁴⁰', 1e40, 4, { profond: true }],
      ]) {
        if (!ok) {
          j.nonJoue(`palier ${nom}`, 'le palier précédent n’a pas planté son témoin d’encre')
          continue
        }
        await poserZoom(page, z, ANCRE_ZOOM)
        if (o === null) {
          // Un échelon d'encre seulement : le plafond de zoom se dérive de l'encre.
          await choisirOutil(page, 'technique')
          const avant = new Set(await vivants(page))
          const gene = await tracer(page, cdp, TEMOIN)
          ok = gene === null && (await vivants(page)).some((id) => !avant.has(id))
          j.cas(`${nom} · prémisse — échelon d'encre posé`, '1 trait', gene ?? (ok ? '1 trait' : 'aucun'), ok)
          continue
        }
        ok = await palier(page, cdp, j, nom, etage, o)
      }
      j.cas('paliers · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ À CHEVAL : axe posé à la racine (×10⁶), zoom ×10¹² SUR l'axe ══ */
  if (joue('cheval')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await choisirOutil(page, 'technique')
      await reglerTaille(page, 9)
      // Une encre à ×10⁶ pour que le plafond du document laisse aller à ×10¹².
      await decentrer(page)
      await tracer(page, cdp, TEMOIN)
      await allumer(page, 'symetrie')
      const g0 = await guidesEtat(page)
      await poserZoom(page, 1e12, [CX, CY])
      const c = await cam(page)
      j.cas(
        'à cheval · prémisse — axe posé à la racine, caméra dans l’étage 1',
        'ancre nd 0, caméra étage 1',
        `ancre nd ${g0.nd} · caméra node ${c.node} étage ${c.etage}`,
        g0.nd === 0 && c.etage === 1,
      )
      if (c.etage === 1) {
        await ancreAuCentre(page, j, 'à cheval · zoom ×10¹² centré')
        for (const [sym, rot] of MODES) {
          await reglerSym(page, sym, rot)
          await jouerMode(page, cdp, j, 'à cheval', sym, rot, { pan: sym === 'v' && !rot })
        }
      }
      j.cas('à cheval · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ À CHEVAL PROFOND : axe posé à la racine, zoom CENTRÉ jusqu'à ×10²⁰ et ×10⁴⁰ ══
   * (garde d'A74, A2a) : la DESCENTE sur plusieurs étages (`ancreDans`, chemin
   * « au-dessous ») — les paliers reposent l'ancre dans le nœud de la caméra
   * (chemin de recopie) et « à cheval » ne descend que d'un étage. L'attendu est
   * INDÉPENDANT de l'état : un zoom centré laisse le centre fixe, l'ancre doit y
   * rester à ≤ 0,5 px, l'axe dessiné passer par lui. */
  if (joue('profond')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await choisirOutil(page, 'technique')
      await reglerTaille(page, 9)
      await decentrer(page)
      await tracer(page, cdp, TEMOIN)
      await allumer(page, 'symetrie')
      const g0 = await guidesEtat(page)
      j.cas('à cheval profond · prémisse — ancre posée à la RACINE', 'nd 0', `nd ${g0.nd}`, g0.nd === 0)
      await ancreAuCentre(page, j, 'à cheval profond · bouton à ×10⁶')
      for (const [nom, z, etage, mesurer] of [
        ['×10¹⁵', 1e15, 1, false],
        ['×10²⁰', 1e20, 2, true],
        ['×10³⁰', 1e30, 3, false],
        ['×10⁴⁰', 1e40, 4, true],
      ]) {
        await poserZoom(page, z, CENTRE)
        const c = await cam(page)
        const tr = await traceGuides(page)
        const par = tr.segs.filter((g) => distDroite(g, CENTRE) <= EPS_PX).length
        j.cas(
          `à cheval profond · ${nom} — zoom centré : l'axe DESSINÉ passe toujours par le centre de la vue`,
          `étage ${etage} ; toutes les lignes par (${CX}, ${CY})`,
          `node ${c.node} · étage ${c.etage} · ${tr.segs.length} seg. · ${par} par le centre`,
          c.etage === etage && tr.segs.length >= 1 && par === tr.segs.length,
        )
        // ⚠️ Ici `ancreAuCentre` est une PRÉMISSE, pas l'oracle (garde v2, N-j) :
        // `ancreEcran` compose la CAMÉRA vers la racine, exact au bit après un
        // zoom centré — il ne passe pas par `ancreDans`. Ce qui juge la descente,
        // ce sont l'axe DESSINÉ ci-dessus et les répliques de `jouerMode`.
        await ancreAuCentre(page, j, `à cheval profond · ${nom}`)
        if (mesurer) {
          for (const [sym, rot] of [['v', false], ['radial', false], ['quadrant', true]]) {
            await reglerSym(page, sym, rot)
            await jouerMode(page, cdp, j, `à cheval profond ${nom}`, sym, rot, { pan: sym === 'v' })
          }
        }
        // L'échelon d'encre du palier suivant (le plafond se dérive de l'encre).
        const gene = await tracer(page, cdp, TEMOIN)
        if (gene !== null) {
          j.cas(`à cheval profond · ${nom} — échelon posé`, 'aucun obstacle', gene, false)
          break
        }
      }
      j.cas('à cheval profond · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ TROP LOIN : axe posé à la racine, plongée ×10³⁰ AILLEURS que sur l'axe ══
   * (garde d'A74, A1) : l'ancre reste JOIGNABLE (la racine est un ancêtre de la
   * caméra) mais tombe à plus de 2⁵³ px — rien de tracé, aucune réplique vive ni
   * posée, un refus NOMMÉ, et l'index du nœud n'est pas agrandi par des répliques
   * à 2⁸⁴ unités (le défaut que la première version introduisait). */
  if (joue('loin')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await choisirOutil(page, 'technique')
      await reglerTaille(page, 9)
      await decentrer(page)
      await tracer(page, cdp, TEMOIN)
      await allumer(page, 'symetrie')
      await reglerSym(page, 'radial', false)
      await ancreAuCentre(page, j, 'trop loin · bouton à ×10⁶')
      const AILLEURS = [CX + 300, CY - 150]
      await poserZoom(page, 1e12, AILLEURS)
      await tracer(page, cdp, TEMOIN)
      await page.evaluate(() => (document.getElementById('toast').textContent = ''))
      await poserZoom(page, 1e20, AILLEURS)
      await dodo(page, 200)
      const g = await guidesEtat(page)
      const c20 = await cam(page)
      const loinPx = await page.evaluate(() => {
        const E = window.__encre
        const gg = E.guides().etat
        const c = E.camera
        return c.noeudVersEcran(gg.x, gg.y, gg.nd ?? 0) ? Math.hypot(c.ecrX - c.viewW / 2, c.ecrY - c.viewH / 2) : NaN
      })
      j.cas(
        'trop loin · prémisse — ancre JOIGNABLE (racine, ancêtre de la caméra) mais à plus de 2⁵³ px',
        `ancre nd 0, caméra étage 2, distance > ${(2 ** 53).toExponential(2)} px`,
        `ancre nd ${g.nd} · caméra étage ${c20.etage} · distance ${loinPx.toExponential(2)} px`,
        g.nd === 0 && c20.etage === 2 && loinPx > 2 ** 53,
      )
      const tr = await traceGuides(page)
      const toast1 = await toastTexte(page)
      const note = await lireNote(page)
      j.cas(
        'trop loin · RIEN de tracé, et un indicateur qui dit « trop loin » (toast au passage, note du panneau)',
        '0 segment ; toast et note « hors de portée … trop loin »',
        `${tr.segs.length} seg. · toast « ${toast1.slice(0, 100)} » · note « ${note.slice(0, 100)} »`,
        tr.segs.length === 0 && /hors de port/i.test(toast1) && /trop loin/i.test(toast1) &&
          /trop loin/i.test(note) && sortieGuideVisible(note) && noteAucuneReplique(note),
      )
      // L'échelon de ×10²⁰ (vers ×10³⁰) : posé, mais SANS réplique — et c'est
      // le PREMIER relâché de l'épisode « trop loin » : le refus s'y NOMME.
      await page.evaluate(() => (document.getElementById('toast').textContent = ''))
      await tracer(page, cdp, TEMOIN)
      const toastE = await toastTexte(page)
      j.cas(
        'trop loin · ×10²⁰ — le PREMIER relâché de l’épisode nomme le refus « Symétrie suspendue … trop loin », et annonce la sortie douce',
        'toast « Symétrie suspendue … trop loin … rechoisissez »',
        `toast « ${toastE.slice(0, 120)} »`,
        /sym/i.test(toastE) && /suspendue/i.test(toastE) && /trop loin/i.test(toastE) && /rechoisis/i.test(toastE),
      )
      await poserZoom(page, 1e30, AILLEURS)
      await dodo(page, 200)
      const c30 = await cam(page)
      const g30 = await guidesEtat(page)
      const avant = new Set(await vivants(page))
      await page.evaluate(() => (document.getElementById('toast').textContent = ''))
      const gene = await obstacle(page, TRAIT)
      await geste(cdp, TRAIT, { type: 'pen', sansRelache: true })
      await frame(page, 3)
      const vif = await page.evaluate(() => {
        const m = window.__encre.guidesMatrices()
        return {
          mats: m.length,
          maxTx: m.reduce((a, x) => Math.max(a, Math.abs(x.tx), Math.abs(x.ty)), 0),
          reps: window.__encre.guidesRepliques().filter((r) => r.visible).length,
        }
      })
      const fin = TRAIT[TRAIT.length - 1]
      await relacher(cdp, fin[0], fin[1], 'pen')
      await dodo(page, 650)
      const neufs = (await vivants(page)).filter((id) => !avant.has(id))
      const toast2 = await toastTexte(page)
      j.cas(
        'trop loin · ×10³⁰ — pendant le geste : aucune réplique vive, aucune matrice',
        '0 vive, 0 matrice',
        gene !== null ? `OBSTACLE ${gene}` : `étage ${c30.etage} · ${vif.reps} vive(s) · ${vif.mats} matrice(s) · |t| max ${vif.maxTx.toExponential(2)}`,
        gene === null && c30.etage === 3 && vif.reps === 0 && vif.mats === 0,
      )
      /**
       * A74c — UN TOAST PAR ÉPISODE : de ×10²⁰ à ×10³⁰ l'ancre n'a jamais cessé
       * d'être « trop loin » (prémisse), le refus a été dit au premier relâché ;
       * celui-ci pose l'original seul SANS relancer le bandeau, et la note du
       * panneau dit toujours l'état et sa sortie.
       */
      const note30 = await lireNote(page)
      j.cas(
        'trop loin · ×10³⁰ — au relâché : l’original SEUL ; même épisode, le refus déjà dit ne relance PAS de toast ; la note le dit toujours',
        'horsDePortee « loin » ; 1 trait ; aucun toast « suspendue » ; note « trop loin » et « Rechoisissez »',
        `horsDePortee « ${g30.hors} » · ${neufs.length} trait(s) · toast « ${toast2.slice(0, 80)} » · note « ${note30.slice(0, 60)}… »`,
        g30.hors === 'loin' && neufs.length === 1 && !/suspendue/i.test(toast2) &&
          noteHorsPortee(note30) && /trop loin/i.test(note30) && sortieGuideVisible(note30) && noteAucuneReplique(note30),
      )
      // L'index d'un nœud étend sa racine jusqu'à chaque trait qu'il a reçu, et
      // ne la rend jamais : supprimés compris, aucun trait du nœud ne doit vivre
      // à des coordonnées astronomiques (vérité du DOCUMENT, n°48).
      const ext = await page.evaluate((nd) => {
        let m = 0
        for (const s of window.__encre.strokes) {
          if ((s.nd ?? 0) !== nd) continue
          m = Math.max(m, Math.abs(s.wx0), Math.abs(s.wx1), Math.abs(s.wy0), Math.abs(s.wy1))
        }
        return m
      }, c30.node)
      j.cas(
        'trop loin · l’index du nœud n’est pas agrandi : aucun trait du nœud (supprimés compris) au-delà de 2⁴⁰ unités',
        '≤ 2⁴⁰',
        `max |coord| ${ext.toExponential(2)} (2^${Math.log2(ext || 1).toFixed(1)})`,
        ext <= 2 ** 40,
      )
      await page.keyboard.press('Meta+z')
      await dodo(page, 200)
      // La sortie : « Réinitialiser » recentre, et les répliques reviennent.
      await panneauGuides(page, true)
      await page.click('#gd-reset')
      await page.waitForTimeout(80)
      await panneauGuides(page, false)
      await dodo(page, 150)
      await ancreAuCentre(page, j, 'trop loin · « Réinitialiser »')
      await jouerMode(page, cdp, j, 'trop loin → réinitialisé', 'radial', false)
      j.cas('trop loin · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ TROP LOIN À L'ÉTAGE 1 (garde v2, B1) : ancre racine, dézoom ×10⁻³, pan de
   * 1 000 px, plongée juste au-delà de 2³² — zoom local ~1,5, l'ancre à ~2⁵² unités
   * du nœud mais « joignable » en px (< 2⁵³) : la borne en px seule laissait poser
   * des répliques à ~2⁵³ unités, et l'index du nœud grandir pour toujours. */
  if (joue('loin1')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await choisirOutil(page, 'technique')
      await reglerTaille(page, 9)
      await tracer(page, cdp, TEMOIN) // l'encre du plafond de zoom
      await allumer(page, 'symetrie')
      await reglerSym(page, 'radial', false)
      await ancreAuCentre(page, j, 'loin à l’étage 1 · bouton à ×1')
      await poserZoom(page, 1e-3, CENTRE)
      await page.evaluate(() => window.__encre.camera.panDirect(1000, 0))
      await dodo(page, 250)
      await page.evaluate(() => (document.getElementById('toast').textContent = ''))
      await poserZoom(page, 1.5 * 2 ** 32, CENTRE)
      await dodo(page, 200)
      const c = await cam(page)
      const loinPx = await page.evaluate(() => {
        const E = window.__encre
        const gg = E.guides().etat
        const cc = E.camera
        return cc.noeudVersEcran(gg.x, gg.y, gg.nd ?? 0) ? Math.hypot(cc.ecrX - cc.viewW / 2, cc.ecrY - cc.viewH / 2) : NaN
      })
      j.cas(
        'loin à l’étage 1 · prémisse — caméra JUSTE sous la bascule, ancre racine JOIGNABLE et sous 2⁵³ px',
        'étage 1, zoom local dans [1, 2), distance < 2⁵³ px',
        `étage ${c.etage} · zoom local ${Number(c.zoomLocal).toFixed(3)} · distance ${loinPx.toExponential(2)} px`,
        c.etage === 1 && c.zoomLocal >= 1 && c.zoomLocal < 2 && loinPx < 2 ** 53,
      )
      const avant = new Set(await vivants(page))
      await page.evaluate(() => (document.getElementById('toast').textContent = ''))
      const gene = await obstacle(page, TRAIT)
      await geste(cdp, TRAIT, { type: 'pen', sansRelache: true })
      await frame(page, 3)
      const vif = await page.evaluate(() => ({
        mats: window.__encre.guidesMatrices().length,
        reps: window.__encre.guidesRepliques().filter((r) => r.visible).length,
      }))
      const fin = TRAIT[TRAIT.length - 1]
      await relacher(cdp, fin[0], fin[1], 'pen')
      await dodo(page, 650)
      const neufs = (await vivants(page)).filter((id) => !avant.has(id))
      const toast2 = await toastTexte(page)
      const ext = await page.evaluate((nd) => {
        let m = 0
        for (const s of window.__encre.strokes) {
          if ((s.nd ?? 0) !== nd) continue
          m = Math.max(m, Math.abs(s.wx0), Math.abs(s.wx1), Math.abs(s.wy0), Math.abs(s.wy1))
        }
        return m
      }, c.node)
      j.cas(
        'loin à l’étage 1 · pendant le geste : aucune réplique vive, aucune matrice',
        '0 vive, 0 matrice',
        gene !== null ? `OBSTACLE ${gene}` : `${vif.reps} vive(s) · ${vif.mats} matrice(s)`,
        gene === null && vif.reps === 0 && vif.mats === 0,
      )
      j.cas(
        'loin à l’étage 1 · au relâché : l’original SEUL, et le refus NOMMÉ « trop loin »',
        '1 trait ; toast « Symétrie suspendue … trop loin »',
        `${neufs.length} trait(s) · toast « ${toast2.slice(0, 110)} »`,
        neufs.length === 1 && /sym/i.test(toast2) && /trop loin/i.test(toast2),
      )
      j.cas(
        'loin à l’étage 1 · l’index du nœud n’est pas agrandi : aucun trait du nœud (supprimés compris) au-delà de 2³⁴ unités',
        '≤ 2³⁴',
        `max |coord| ${ext.toExponential(2)} (2^${Math.log2(ext || 1).toFixed(1)})`,
        ext <= 2 ** 34,
      )
      j.cas('loin à l’étage 1 · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ REBASAGE PENDANT UNE ROTATION (garde v2, C1) : l'axe tourné au nœud VERT,
   * et l'origine flottante de la racine qui bascule pointe posée (un zoom centré
   * fait passer |centre|·zoom au-dessus de 10¹²). L'axe doit continuer de
   * pivoter sous la pointe, pas sauter vers une ancre restée dans l'ANCIEN repère. */
  if (joue('rebase')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await page.evaluate(() => {
        const c = window.__encre.camera
        c.x = c.tx = 9e11
        c.y = c.ty = 0
        c.zoom = c.tzoom = 1
        c.dirty = true
      })
      await dodo(page, 300)
      await allumer(page, 'symetrie')
      await reglerSym(page, 'v', false)
      await ancreAuCentre(page, j, 'rebasage · bouton loin de l’origine')
      const g0 = await guidesEtat(page)
      await panneauGuides(page, true)
      // Le nœud VERT de V : à 76 px SOUS le centre (axe vertical).
      const VERT = [CX, CY + 76]
      const gene = await obstacle(page, [VERT])
      const commun = { button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen' }
      await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mousePressed', x: VERT[0], y: VERT[1], force: 0.5 })
      const vers = async (deg) => {
        const r = 76
        const t = (deg * Math.PI) / 180
        await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseMoved', x: CX + r * Math.cos(t), y: CY + r * Math.sin(t), force: 0.5 })
        await frame(page, 2)
      }
      for (const deg of [85, 80, 75]) await vers(deg)
      const prise = await page.evaluate(() => window.__encre.guides().gesteNoeud)
      const xAvant = await page.evaluate(() => window.__encre.camera.x)
      // Le zoom centré qui déclenche le rite, pointe toujours posée.
      await page.evaluate(([x, y]) => window.__encre.camera.zoomAtDirect(x, y, 1.25), CENTRE)
      await frame(page, 6)
      const xApres = await page.evaluate(() => window.__encre.camera.x)
      for (const deg of [70, 65, 60]) await vers(deg)
      const gMid = await guidesEtat(page)
      await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseReleased', buttons: 0, x: CX + 76 * Math.cos((60 * Math.PI) / 180), y: CY + 76 * Math.sin((60 * Math.PI) / 180), force: 0 })
      await dodo(page, 200)
      await panneauGuides(page, false)
      const g1 = await guidesEtat(page)
      const tr = await traceGuides(page)
      // Attendu : la pointe a tourné de 90° → 60° autour du centre (−30°), l'axe
      // aussi : angle 0 → −30° (l'axe de V est à angle + 90°).
      const attendu = (-30 * Math.PI) / 180
      const ecartDeg = (Math.abs(g1.angle - attendu) * 180) / Math.PI
      const parCentre = tr.segs.filter((g) => distDroite(g, CENTRE) <= EPS_PX).length
      j.cas(
        'rebasage · prémisse — le nœud vert est saisi, et l’origine flottante BASCULE pointe posée',
        'prise « rotation » ; camera.x passe de ~9·10¹¹ à presque 0',
        gene !== null ? `OBSTACLE ${gene}` : `prise ${prise} · camera.x ${xAvant.toExponential(3)} → ${xApres.toExponential(3)}`,
        gene === null && prise === 'rotation' && Math.abs(xAvant) > 1e11 && Math.abs(xApres) < 1e11,
      )
      j.cas(
        'rebasage · l’axe a suivi la pointe à travers le rite : −30° (± 0,5°), et passe toujours par le centre',
        `angle ${(attendu * 180 / Math.PI).toFixed(1)}° ; 1 ligne par (${CX}, ${CY})`,
        `angle ${((g1.angle * 180) / Math.PI).toFixed(3)}° (pendant : ${((gMid.angle * 180) / Math.PI).toFixed(2)}°) · écart ${ecartDeg.toFixed(3)}° · ${tr.segs.length} seg. · ${parCentre} par le centre · ancre nd ${g0.nd}`,
        ecartDeg <= 0.5 && tr.segs.length === 1 && parCentre === 1,
      )
      j.cas('rebasage · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ PERSPECTIVE DANS UN ÉTAGE VIERGE (garde v2, N-f) : l'allumer ne fait pas
   * entrer le nœud au fichier (l'ancre n'y sert qu'aux poignées) ; passer en
   * symétrie, oui (l'ancre y devient un lieu qui se persiste). */
  if (joue('perspective')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await choisirOutil(page, 'technique')
      await reglerTaille(page, 9)
      await tracer(page, cdp, TEMOIN)
      // PRÉMISSE CHANGÉE, PAS LE PRODUIT (écran Guides, étude UI 4 § 4.1) : entrer
      // dans l'écran allume le guide éteint — le dernier, la grille sinon — et une
      // grille écrit son nœud (puis « Annuler » l'en retire : banc:guides-ecran).
      // L'allumage en perspective SEUL passe donc par l'interrupteur d'Actions ›
      // Toile, qui rallume le DERNIER guide : la perspective, choisie puis éteinte
      // à la racine avant la plongée.
      await page.evaluate(() => {
        window.__encre.guidesOps.mode('perspective', { x: 0, y: 0 })
        window.__encre.guidesOps.mode('aucun')
      })
      await poserZoom(page, 1e10, CENTRE)
      const nb = () => page.evaluate(() => window.__encre.noeuds().entrees.length)
      const c = await cam(page)
      const n0 = await nb()
      await ouvrirOngletActions(page, 'toile')
      await page.click('#act-guide')
      await page.waitForTimeout(80)
      if (await page.evaluate(() => document.getElementById('actions')?.classList.contains('ouvert') === true)) await page.click('#btn-actions')
      await frame(page, 3)
      const n1 = await nb()
      const modeInter = await page.evaluate(() => window.__encre.guides().etat.mode)
      await panneauGuides(page, true)
      await frame(page, 3)
      // A74c, N-f : l'éditeur OUVERT en perspective ne trace que les nœuds des
      // points de fuite (aucun ici) — jamais ceux de l'ancre, insaisissables.
      const trP = await traceGuides(page)
      await page.click('#gd-symetrie')
      await page.waitForTimeout(80)
      await frame(page, 3)
      const trS = await traceGuides(page)
      await panneauGuides(page, false)
      await dodo(page, 150)
      const n2 = await nb()
      const pfN = await page.evaluate(() => window.__encre.guides().pf.length)
      // Un nœud est un cercle REMPLI puis CERCLÉ : deux instructions, un lieu.
      const lieux = (t) => new Set(t.disques.map(([x, y, r]) => `${r2(x)},${r2(y)},${r2(r)}`)).size
      j.cas(
        'perspective · éditeur ouvert : AUCUN nœud de l’ancre (insaisissables en perspective, N-f) ; en symétrie, les deux (bleu et vert)',
        'perspective : 0 point de fuite, 0 nœud ; symétrie : 2 nœuds',
        `perspective : ${pfN} pt de fuite · ${lieux(trP)} nœud(s) · symétrie : ${lieux(trS)} nœud(s)`,
        pfN === 0 && lieux(trP) === 0 && lieux(trS) === 2,
      )
      j.cas(
        'perspective · l’allumer dans un étage vierge n’écrit pas son nœud ; passer en symétrie, si',
        `étage 1 ; entrées ${n0} → ${n0} (perspective) → ${n0 + 1} (symétrie)`,
        `étage ${c.etage} · interrupteur → ${modeInter} · entrées ${n0} → ${n1} → ${n2}`,
        c.etage === 1 && modeInter === 'perspective' && n1 === n0 && n2 === n0 + 1,
      )
      j.cas('perspective · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ GRILLE PROFONDE NON RECENTRÉE (garde v3, B1′) : grille allumée à la
   * racine à ×1, puis plongée ×10¹⁰ à 300 px de son centre SANS repasser par
   * « Aucun » — `allumer` recentre chaque guide, le banc ne pouvait donc pas voir
   * une grille qu'une borne de territoire cachait. Une grille ne POSE rien et se
   * répète : elle doit rester tracée, À SA PHASE (A74c — deux familles ne
   * suffisaient pas, une grille décalée les a aussi). La symétrie rechoisie DE
   * LÀ (A74c) ne reste plus suspendue sans sortie : son ancre, hors du
   * territoire de la symétrie, revient au centre de la vue, style gardé — B1
   * n'est pas rouvert, aucune copie ne tombe loin. Puis le contrat inverse :
   * une ancre JOIGNABLE du nouveau guide n'est jamais recentrée. */
  if (joue('grille')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await choisirOutil(page, 'technique')
      await reglerTaille(page, 9)
      await tracer(page, cdp, TEMOIN) // l'encre du plafond de zoom
      await allumer(page, 'grille')
      await ancreAuCentre(page, j, 'grille profonde · bouton à ×1')
      // Un STYLE qui n'est pas l'usine (A74c), par les commandes du panneau : la
      // sortie douce doit le garder.
      await page.evaluate(() => {
        const o = window.__encre.guidesOps
        o.couleur('#d92626')
        o.opacite(0.8)
        o.epaisseur(3)
      })
      await page.evaluate(() => (document.getElementById('toast').textContent = ''))
      /** Le point fixe du zoom, et le zoom de départ : l'ancre attendue à l'écran
       * se DÉRIVE de la géométrie (point fixe + facteur), jamais de `etat`. */
      const PZ = [CX + 300, CY]
      const z0 = Number((await cam(page)).zoomTotal)
      const ancreGeo = (z) => [PZ[0] + (CX - PZ[0]) * (z / z0), PZ[1] + (CY - PZ[1]) * (z / z0)]
      const lignesPrincipales = async () => {
        const opa = await page.evaluate(() => window.__encre.guides().etat.opacite)
        return (await traceLots(page))
          .filter((l) => l.action === 'stroke' && l.alpha !== null && Math.abs(l.alpha - opa) < 1e-9)
          .flatMap((l) => l.segs)
      }
      const sens = (segs) => new Set(segs.map(([x0, y0, x1, y1]) => (Math.abs(x1 - x0) < Math.abs(y1 - y0) ? 'V' : 'H')))
      await poserZoom(page, 1e10, PZ)
      await dodo(page, 200)
      const c = await cam(page)
      const g = await guidesEtat(page)
      // L'écart de l'ancre à la caméra, EN UNITÉS DU NŒUD, par la définition
      // même des nœuds (descente `(x − ox)·2³²`) — la prémisse du décor.
      const terr = await page.evaluate(() => {
        const E = window.__encre
        const cc = E.camera
        const gg = E.guides().etat
        if ((gg.nd ?? 0) !== 0) return NaN
        const ch = []
        let n = cc.table.get(cc.node)
        while (n !== undefined && n.parent !== -1) {
          ch.push(n)
          n = cc.table.get(n.parent)
        }
        let x = gg.x
        let y = gg.y
        for (let i = ch.length - 1; i >= 0; i--) {
          x = (x - ch[i].ox) * 2 ** 32
          y = (y - ch[i].oy) * 2 ** 32
        }
        cc.poserVue(cc.node)
        return Math.max(Math.abs(x - cc.vueX), Math.abs(y - cc.vueY))
      })
      j.cas(
        'grille profonde · prémisse — caméra dans l’étage 1, ancre RACINE à plus de 2³² unités du nœud (hors du territoire des copies)',
        'étage 1 ; ancre nd 0 ; écart > 2³² unités',
        `étage ${c.etage} · ancre nd ${g.nd} · écart ${Number(terr).toExponential(2)} unités`,
        c.etage === 1 && g.nd === 0 && terr > 2 ** 32,
      )
      const tr = await traceGuides(page)
      const familles = new Set(tr.segs.map(([x0, y0, x1, y1]) => ((Math.round((Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI) % 180) + 180) % 180))
      const toast1 = await toastTexte(page)
      const note1 = await lireNote(page)
      j.cas(
        'grille profonde · la grille reste TRACÉE (deux familles), sans toast ni note « hors de portée »',
        '≥ 2 familles de lignes ; horsDePortee « » ; ni toast ni note « hors de portée »',
        `${tr.segs.length} seg. · ${familles.size} famille(s) [${[...familles].join('°, ')}°] · horsDePortee « ${g.hors} » · toast « ${toast1.slice(0, 80)} » · note « ${note1.slice(0, 60)} »`,
        familles.size >= 2 && g.hors === '' && !/hors de port/i.test(toast1) && !noteHorsPortee(note1),
      )
      /**
       * A74c — LA PHASE : chaque ligne PRINCIPALE (lot à l'alpha du guide) est à
       * un multiple du pas écran de l'ancre ATTENDUE (géométrie du zoom), au px.
       * Contre-preuve : la même mesure contre une ancre décalée d'un demi-pas
       * doit tomber — sinon l'oracle ne saurait pas voir une grille déphasée.
       */
      const princ = await lignesPrincipales()
      const pas = g.decade?.pasEcran
      const aG = ancreGeo(Number(c.zoomTotal))
      const aE = await ancreEcran(page)
      const phase = pirePhase(princ, aG, pas)
      j.cas(
        'grille profonde · la grille est tracée À SA PHASE : (ligne − ancre) mod pas ≈ 0 pour chaque ligne principale (A74c)',
        `lignes verticales ET horizontales ; résidu ≤ 1 px`,
        `${princ.length} ligne(s) [${[...sens(princ)].join('+')}] · pas ${r2(pas)} px · ancre attendue (${aG[0].toExponential(9)}, ${r2(aG[1])}) · état (${aE === null ? '—' : `${aE[0].toExponential(9)}, ${r2(aE[1])}`}) · pire résidu ${r2(phase)} px`,
        princ.length >= 2 && sens(princ).size === 2 && Number.isFinite(pas) && phase <= 1,
      )
      const decale = Number.isFinite(pas) ? pirePhase(princ, [aG[0] + pas / 2, aG[1] + pas / 2], pas) : Infinity
      j.cas(
        'grille profonde · l’oracle de phase doit TOMBER contre une ancre décalée d’un demi-pas',
        'résidu ≤ 1 px',
        `pire résidu ${r2(decale)} px`,
        princ.length >= 1 && decale <= 1,
        { contrePreuve: true },
      )
      // PAS de contre-preuve « ancre recentrée » ici (garde A74c, contre-vérif) :
      // sur CE décor, l'écart entre l'ancre gardée et le centre vaut
      // (CX − PZ.x)·(z − 1) en x et 0 en y — un multiple EXACT du pas affiché
      // (décade au zoom total 10¹⁰) ; une grille recentrée y est identique au
      // pixel à une grille gardée, et la contre-preuve ne pourrait pas tomber.
      // Le juge de « gardée contre recentrée » est l'ancre AU BIT (cas « symétrie
      // suspendue → Grille » plus bas), pas la phase.
      /**
       * A74c — LA SORTIE DOUCE, DEPUIS LA GRILLE : Symétrie rechoisie SANS
       * « Aucun ». L'ancre est hors du territoire de la symétrie (prémisse) :
       * elle REVIENT au centre de la vue, dans le nœud de la caméra, et réplique ;
       * le STYLE reste (couleur, opacité, épaisseur, et l'inclinaison posée juste
       * avant sur la MÊME ancre, au bit) ; la note suit dans le même tour (N-a).
       * Avant A74c : l'ancre restait là, la symétrie suspendue, et la seule
       * sortie dite était « Réinitialiser », qui remet aussi l'usine.
       */
      await page.evaluate(([x, y, nd]) => window.__encre.guidesOps.poser(x, y, 0.3, nd), [g.x, g.y, g.nd])
      await dodo(page, 100)
      const styleDe = () =>
        page.evaluate(() => {
          const e = window.__encre.guides().etat
          return { couleur: e.couleur, opacite: e.opacite, epaisseur: e.epaisseur, angle: e.angle }
        })
      const gAv = await guidesEtat(page)
      const stAv = await styleDe()
      await page.evaluate(() => (document.getElementById('toast').textContent = ''))
      await panneauGuides(page, true)
      const noteS = await cliquerEtLireNote(page, 'gd-symetrie')
      await page.waitForTimeout(80)
      await panneauGuides(page, false)
      await dodo(page, 200)
      const gS = await guidesEtat(page)
      const stS = await styleDe()
      const cS = await cam(page)
      const trS = await traceGuides(page)
      const parS = trS.segs.filter((s) => distDroite(s, CENTRE) <= EPS_PX).length
      const mats = await page.evaluate(() => window.__encre.guidesMatrices().length)
      const copiesS = await page.evaluate(() => window.__encre.guides().copies)
      j.cas(
        'grille profonde → Symétrie sans « Aucun » : l’axe REVIENT au centre de la vue (nœud de la caméra) et réplique — la sortie douce (A74c)',
        `ancre posée nd ${gAv.nd} avant ; nd ${cS.node} après ; horsDePortee « » ; 1 ligne, par (${CX}, ${CY}) ; 1 matrice ; copies 2`,
        `nd ${gAv.nd} → ${gS.nd} · horsDePortee « ${gS.hors} » · ${trS.segs.length} seg. · ${parS} par le centre · ${mats} matrice(s) · copies ${copiesS}`,
        gAv.nd === 0 && gS.nd === cS.node && gS.hors === '' && trS.segs.length === 1 && parS === 1 && mats === 1 && copiesS === 2,
      )
      await ancreAuCentre(page, j, 'grille profonde → Symétrie (sortie douce)')
      j.cas(
        'grille profonde → Symétrie : le STYLE est gardé (couleur, opacité, épaisseur, inclinaison)',
        '#d92626 · 0.8 · 3 · 0.3 rad, identiques avant et après',
        `avant ${JSON.stringify(stAv)} · après ${JSON.stringify(stS)}`,
        stAv.couleur === '#d92626' && stAv.opacite === 0.8 && stAv.epaisseur === 3 && stAv.angle === 0.3 &&
          stS.couleur === stAv.couleur && stS.opacite === stAv.opacite && stS.epaisseur === stAv.epaisseur && stS.angle === stAv.angle,
      )
      j.cas(
        'grille profonde → Symétrie : la note du panneau, lue dans le tour du clic, dit la symétrie — pas « hors de portée » (N-a)',
        'note du mode (« copies »), sans « hors de portée »',
        `note « ${noteS.slice(0, 90)} »`,
        !/hors de port/i.test(noteS) && /copies/i.test(noteS),
      )
      // « Réinitialiser » reste une sortie (il remet aussi l'usine), et la
      // symétrie réplique au pixel — guide non incliné pour l'oracle du groupe.
      await panneauGuides(page, true)
      await page.click('#gd-reset')
      await page.waitForTimeout(80)
      await panneauGuides(page, false)
      await dodo(page, 150)
      await ancreAuCentre(page, j, 'grille profonde → symétrie · « Réinitialiser »')
      await reglerSym(page, 'v', false)
      await jouerMode(page, cdp, j, 'grille profonde → réinitialisé', 'v', false)
      /**
       * A74c — « JAMAIS UNE ANCRE JOIGNABLE ». Retour à ×1 autour du même point
       * (le centre d'origine y revient), Symétrie rallumée (ancre RACINE),
       * replongée : suspendue. Puis Grille sans « Aucun » : une grille se répète
       * et n'a pas de borne de territoire, elle JOINT cette ancre — qui n'est
       * PAS recentrée (au bit) et la grille se trace à sa phase. Avant A74c, la
       * décision lisait l'observation du guide PRÉCÉDENT (la symétrie, « loin »)
       * et recentrait.
       */
      await poserZoom(page, z0, PZ)
      await allumer(page, 'symetrie')
      await reglerSym(page, 'v', false)
      await ancreAuCentre(page, j, 'joignable · Symétrie rallumée à ×1')
      await poserZoom(page, 1e10, PZ)
      await dodo(page, 200)
      const gJ = await guidesEtat(page)
      const cJ = await cam(page)
      j.cas(
        'joignable · prémisse — la symétrie est SUSPENDUE (« trop loin »), ancre RACINE',
        'étage 1 ; nd 0 ; horsDePortee « loin »',
        `étage ${cJ.etage} · nd ${gJ.nd} · horsDePortee « ${gJ.hors} »`,
        cJ.etage === 1 && gJ.nd === 0 && gJ.hors === 'loin',
      )
      await panneauGuides(page, true)
      // La note lue dans le TOUR du clic (garde A74c) : le mode change, l'ancre est
      // gardée — la note de la Grille ne doit pas redire le « hors de portée » de
      // la symétrie.
      const noteGr = await cliquerEtLireNote(page, 'gd-grille')
      await page.waitForTimeout(80)
      await panneauGuides(page, false)
      j.cas(
        'symétrie suspendue → Grille : la note, lue dans le tour du clic, est celle de la GRILLE (pas le « hors de portée » de la symétrie)',
        'note de grille, aucun « hors de portée »',
        noteGr.slice(0, 90),
        /grille/i.test(noteGr) && !/hors de port/i.test(noteGr),
      )
      await dodo(page, 200)
      const gG = await guidesEtat(page)
      const princG = await lignesPrincipales()
      const phaseG = pirePhase(princG, ancreGeo(Number(cJ.zoomTotal)), gG.decade?.pasEcran)
      j.cas(
        'symétrie suspendue → Grille sans « Aucun » : l’ancre, JOIGNABLE de la grille, n’est PAS recentrée (au bit) et la grille se trace à sa phase (A74c)',
        'nd 0, x et y au bit ; horsDePortee « » ; lignes verticales ET horizontales ; résidu ≤ 1 px',
        `nd ${gG.nd} · x ${gG.x === gJ.x} · y ${gG.y === gJ.y} · horsDePortee « ${gG.hors} » · ${princG.length} ligne(s) [${[...sens(princG)].join('+')}] · pire résidu ${r2(phaseG)} px`,
        gG.nd === gJ.nd && gG.x === gJ.x && gG.y === gJ.y && gG.hors === '' && sens(princG).size === 2 && phaseG <= 1,
      )
      // Un appel SANS centre (banc, futur pont) ne recentre jamais : la
      // symétrie demandée ainsi depuis cette grille reste suspendue, au bit.
      await page.evaluate(() => window.__encre.guidesOps.mode('symetrie'))
      await dodo(page, 200)
      const gC = await guidesEtat(page)
      const matsC = await page.evaluate(() => window.__encre.guidesMatrices().length)
      j.cas(
        'Grille → Symétrie par un appel SANS centre : rien n’est recentré (ancre au bit), la symétrie reste suspendue',
        'nd 0, x et y au bit ; horsDePortee « loin » ; 0 matrice',
        `nd ${gC.nd} · x ${gC.x === gJ.x} · y ${gC.y === gJ.y} · horsDePortee « ${gC.hors} » · ${matsC} matrice(s)`,
        gC.nd === gJ.nd && gC.x === gJ.x && gC.y === gJ.y && gC.hors === 'loin' && matsC === 0,
      )
      // Le bouton, lui, la ramène ; puis une ancre JOIGNABLE mais décentrée d'un
      // pan, Symétrie rechoisie : rien ne bouge — la sortie douce ne sert
      // qu'hors de portée.
      await panneauGuides(page, true)
      await page.click('#gd-symetrie')
      await page.waitForTimeout(80)
      await panneauGuides(page, false)
      await dodo(page, 150)
      await ancreAuCentre(page, j, 'joignable · Symétrie rechoisie hors de portée (ramenée)')
      await page.evaluate(() => window.__encre.camera.panDirect(200, -120))
      await dodo(page, 200)
      const gP0 = await guidesEtat(page)
      const sP0 = await ancreEcran(page)
      await panneauGuides(page, true)
      await page.click('#gd-symetrie')
      await page.waitForTimeout(80)
      await panneauGuides(page, false)
      await dodo(page, 150)
      const gP1 = await guidesEtat(page)
      const sP1 = await ancreEcran(page)
      j.cas(
        'Symétrie rechoisie avec une ancre JOIGNABLE décentrée d’un pan : rien ne bouge (nœud et coordonnées au bit)',
        `ancre décentrée (> 100 px du centre) ; nd, x, y au bit ; même place à l'écran ± ${EPS_PX} px ; horsDePortee « »`,
        `ancre ${sP0 === null ? 'hors de portée' : `(${r2(sP0[0])}, ${r2(sP0[1])})`} → ${sP1 === null ? 'hors de portée' : `(${r2(sP1[0])}, ${r2(sP1[1])})`} · nd ${gP0.nd === gP1.nd} · x ${gP0.x === gP1.x} · y ${gP0.y === gP1.y} · horsDePortee « ${gP1.hors} »`,
        sP0 !== null && sP1 !== null && dist(sP0, CENTRE) > 100 && dist(sP0, sP1) <= EPS_PX &&
          gP1.nd === gP0.nd && gP1.x === gP0.x && gP1.y === gP0.y && gP1.hors === '',
      )
      j.cas('grille profonde · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ RAFALE (A74c) : un toast « suspendue » par ÉPISODE, pas par relâché ══
   * Cinq traits vite sous une symétrie suspendue (la plongée de « grille
   * profonde » : ancre racine, ×10¹⁰ à 300 px — hors du territoire du nœud) ;
   * le compteur voit chaque `toast()`, même à texte égal (la preuve : les deux
   * toasts de transition identiques, un par entrée). Puis on SORT de l'épisode
   * (retour à ×1 : l'ancre redevient joignable) et on y RENTRE : le premier
   * relâché du nouvel épisode redit le refus, le second non. */
  if (joue('rafale')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await choisirOutil(page, 'technique')
      await reglerTaille(page, 9)
      await tracer(page, cdp, TEMOIN) // l'encre du plafond de zoom
      await allumer(page, 'symetrie')
      await reglerSym(page, 'v', false)
      await ancreAuCentre(page, j, 'rafale · bouton à ×1')
      await compterToasts(page)
      const PZ = [CX + 300, CY]
      const z0 = Number((await cam(page)).zoomTotal)
      await poserZoom(page, 1e10, PZ)
      await dodo(page, 200)
      const c = await cam(page)
      const g = await guidesEtat(page)
      j.cas(
        'rafale · prémisse — la symétrie est allumée mais SUSPENDUE (« trop loin »)',
        'mode symetrie ; étage 1 ; horsDePortee « loin »',
        `mode ${g.mode} · étage ${c.etage} · horsDePortee « ${g.hors} »`,
        g.mode === 'symetrie' && c.etage === 1 && g.hors === 'loin',
      )
      const copies = await page.evaluate(() => window.__encre.guides().copies)
      j.cas('rafale · `copies` dit ce que le relâché posera : 1 sous une symétrie suspendue (N-e)', 'copies 1', `copies ${copies}`, copies === 1)
      const note = await lireNote(page)
      const transition = (await toastsVus(page)).filter((t) => /hors de port/i.test(t))
      const detailAide = await aideGuidesTexte(page)
      j.cas(
        'rafale · toast, cause/sortie dans la rangée et détail du style dans l’Aide',
        'toast « hors de portée … rechoisissez Symétrie … style gardé » ; rangée cause/sortie ; Aide confirme le style gardé',
        `toast « ${(transition[0] ?? '').slice(0, 110)} » · note « ${note} » · Aide « ${detailAide.slice(-180)} »`,
        transition.length === 1 && /rechoisissez « Symétrie »/i.test(transition[0]) && /style gardé/i.test(transition[0]) &&
          noteHorsPortee(note) && sortieGuideVisible(note) && noteAucuneReplique(note) &&
          /rechoisir le mode ramène.*gardant son style/i.test(detailAide),
      )
      // La RAFALE : cinq traits sans attendre (deux frames entre chacun).
      const avant = new Set(await vivants(page))
      const vus0 = (await toastsVus(page)).length
      let gene = null
      for (let k = 0; k < 5; k++) {
        const pts = segment(360 + k * 100, 470, 420 + k * 100, 560, 14, 0.5)
        gene = gene ?? (await obstacle(page, pts))
        await viderToast(page)
        await geste(cdp, pts, { type: 'pen' })
        await frame(page, 2)
      }
      await dodo(page, 500)
      const neufs = (await vivants(page)).filter((id) => !avant.has(id))
      const vus = (await toastsVus(page)).slice(vus0)
      const susp = vus.filter((t) => /suspendue/i.test(t))
      j.cas(
        'rafale · cinq traits vite sous une symétrie suspendue : cinq originaux sans copie, et UN SEUL toast « suspendue » (A74c)',
        '5 traits ; 1 toast « Symétrie suspendue … »',
        gene !== null ? `OBSTACLE ${gene}` : `${neufs.length} trait(s) · ${susp.length} toast(s) « suspendue » sur ${vus.length} vu(s)`,
        gene === null && neufs.length === 5 && susp.length === 1,
      )
      // SORTIR de l'épisode (×1 : l'ancre redevient joignable), puis y RENTRER.
      await poserZoom(page, z0, PZ)
      await dodo(page, 200)
      const gOut = await guidesEtat(page)
      await poserZoom(page, 1e10, PZ)
      await dodo(page, 200)
      const gIn = await guidesEtat(page)
      const avant2 = new Set(await vivants(page))
      const vus1 = (await toastsVus(page)).length
      const A = segment(460, 470, 560, 560, 14, 0.5)
      const B = segment(640, 470, 740, 560, 14, 0.5)
      const gene2 = (await obstacle(page, A)) ?? (await obstacle(page, B))
      await viderToast(page)
      await geste(cdp, A, { type: 'pen' })
      await frame(page, 2)
      await viderToast(page)
      await geste(cdp, B, { type: 'pen' })
      await dodo(page, 500)
      const neufs2 = (await vivants(page)).filter((id) => !avant2.has(id))
      const vus2 = (await toastsVus(page)).slice(vus1)
      const susp2 = vus2.filter((t) => /suspendue/i.test(t))
      j.cas(
        'rafale · sortie puis retour hors de portée : un NOUVEL épisode — son premier relâché redit le refus, le second non',
        'horsDePortee « » puis « loin » ; 2 traits ; 1 toast « suspendue »',
        gene2 !== null ? `OBSTACLE ${gene2}` : `horsDePortee « ${gOut.hors} » → « ${gIn.hors} » · ${neufs2.length} trait(s) · ${susp2.length} toast(s) « suspendue »`,
        gOut.hors === '' && gIn.hors === 'loin' && gene2 === null && neufs2.length === 2 && susp2.length === 1,
      )
      // L'instrument compte des toasts IDENTIQUES séparément : deux entrées hors
      // de portée, deux toasts de transition au même texte.
      const trans = (await toastsVus(page)).filter((t) => /hors de port/i.test(t) && !/suspendue/i.test(t))
      j.cas(
        'rafale · le compteur voit des toasts IDENTIQUES séparément : deux toasts de transition, un par entrée',
        '2 toasts « Guide hors de portée … », même texte',
        `${trans.length} toast(s) · identiques ${trans.length === 2 && trans[0] === trans[1]}`,
        trans.length === 2 && trans[0] === trans[1],
      )
      j.cas('rafale · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ SUR L'AXE, LOIN DU POINT D'ANCRE (garde v3, N3) — UN REFUS CONNU, gardé
   * EXPRÈS. Symétrie V allumée à ×10⁶ (décentrée : une ancre en x = 0 rendrait
   * le témoin d'avant A74 juste par accident, mesuré), pan de 2·10⁶ px LE LONG
   * de l'axe (deux unités racine), plongée ×10¹⁵ SUR la droite miroir (le nez
   * d'un visage retouché en profondeur) : la droite traverse la vue et les
   * copies y tomberaient, mais la borne de territoire se mesure depuis le POINT
   * d'ancre — rien n'est tracé ni répliqué. La lever (une borne par isométrie,
   * sur l'image de la caméra) est une question de goût pour Reda : ce cas
   * asserte la LEVÉE et reste ROUGE CONNU tant qu'elle n'est pas tranchée. */
  if (joue('axe')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await choisirOutil(page, 'technique')
      await reglerTaille(page, 9)
      await decentrer(page)
      await tracer(page, cdp, TEMOIN)
      await allumer(page, 'symetrie')
      await reglerSym(page, 'v', false)
      await ancreAuCentre(page, j, 'sur l’axe · bouton à ×10⁶')
      // Un pan vertical et un zoom centré laissent l'axe en x = CX.
      await page.evaluate(() => window.__encre.camera.panDirect(0, -2e6))
      await dodo(page, 250)
      await poserZoom(page, 1e15, CENTRE)
      await dodo(page, 200)
      const c = await cam(page)
      j.cas('sur l’axe · prémisse — caméra dans l’étage 1, sur la droite miroir', 'étage 1', `étage ${c.etage} · node ${c.node}`, c.etage === 1)
      const avant = new Set(await vivants(page))
      const PTS = segment(CX - 160, CY - 40, CX - 60, CY + 40, 16, 0.5)
      const gene = await tracer(page, cdp, PTS)
      const neufs = (await vivants(page)).filter((id) => !avant.has(id)).sort((a, b) => a - b)
      const P = await projeter(page, neufs)
      const g = await guidesEtat(page)
      const tr = await traceGuides(page)
      // Le miroir d'axe x = CX, écrit à la main (pas relu dans le code jugé).
      const mir = (p) => [2 * CX - p[0], p[1]]
      const e = P.length === 2 && P.every((t) => t.joignable) ? Math.max(dist(P[1].o, mir(P[0].o)), dist(P[1].m, mir(P[0].m)), dist(P[1].l, mir(P[0].l))) : Infinity
      j.note(`sur l’axe · refus connu (N3) : horsDePortee « ${g.hors} », ${tr.segs.length} ligne(s) tracée(s), ${neufs.length} trait(s) posé(s)`)
      j.cas(
        'sur l’axe · la droite miroir traverse la vue : l’axe tracé, le trait ET son miroir (refus connu — question de goût, N3)',
        `2 traits, le second au miroir d'axe x = ${CX} à ≤ ${EPS_PX} px ; 1 ligne`,
        gene !== null ? `OBSTACLE ${gene}` : `${neufs.length} trait(s) · écart au miroir ${r2(e)} px · ${tr.segs.length} seg.`,
        gene === null && neufs.length === 2 && e <= EPS_PX && tr.segs.length === 1,
        { dette: 'A74-axe' },
      )
      j.cas('sur l’axe · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ LA GOMME SOUS UNE SYMÉTRIE SUSPENDUE (garde v3, C1) : `planifierGomme`
   * refusait la découpe sur `symetrieActive()`, même suspendue — la bande était
   * gardée (dette T7) alors que le relâché ne pose aucune copie à creuser. La
   * MÊME décision que les répliques (`symetrieEmet`) : suspendue, la découpe
   * revient ; active, le refus « symétrie » reste. En `?legacy=1` la gomme n'est
   * jamais destructive : le refus « legacy » passe d'abord, des deux côtés. */
  if (joue('gomme')) {
    const legacy = QUERY.includes('legacy')
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 32)
      await verrouEpaisseur(page, false)
      await tracer(page, cdp, TEMOIN) // l'encre du plafond de zoom
      await allumer(page, 'symetrie')
      await reglerSym(page, 'v', false)
      await ancreAuCentre(page, j, 'gomme · bouton à ×1')
      // ACTIVE : un trait à gauche de l'axe (et sa copie), la gomme le traverse.
      await choisirOutil(page, 'pinceau')
      const a0 = new Set(await vivants(page))
      const geneA = await tracer(page, cdp, segment(300, 420, 580, 420, 24, 0.9))
      const nA = (await vivants(page)).filter((id) => !a0.has(id)).length
      const gGA = await gommer(page, cdp, segment(440, 340, 440, 500, 20, 0.9))
      const bA = await bilanGomme(page)
      const refusA = legacy ? 'legacy' : 'symétrie'
      j.cas(
        `gomme · symétrie ACTIVE — la découpe reste refusée (« ${refusA} »), la bande gardée : inchangé`,
        `2 traits (l’original et sa copie) ; materialisee false, refus « ${refusA} »`,
        geneA ?? gGA ?? `${nA} trait(s) · ${JSON.stringify({ materialisee: bA.materialisee, refus: bA.refus })}`,
        geneA === null && gGA === null && nA === 2 && bA.materialisee === false && bA.refus === refusA,
      )
      // SUSPENDUE : la plongée de « loin à l'étage 1 » (ancre racine, caméra
      // juste sous la bascule, l'ancre hors du territoire du nœud).
      await poserZoom(page, 1e-3, CENTRE)
      await page.evaluate(() => window.__encre.camera.panDirect(1000, 0))
      await dodo(page, 250)
      await poserZoom(page, 1.5 * 2 ** 32, CENTRE)
      await dodo(page, 200)
      const c = await cam(page)
      const g = await guidesEtat(page)
      j.cas(
        'gomme · prémisse — la symétrie est allumée mais SUSPENDUE (étage 1, « trop loin »)',
        'mode symetrie ; étage 1 ; horsDePortee « loin »',
        `mode ${g.mode} · étage ${c.etage} · horsDePortee « ${g.hors} »`,
        g.mode === 'symetrie' && c.etage === 1 && g.hors === 'loin',
      )
      await choisirOutil(page, 'pinceau')
      const s0 = new Set(await vivants(page))
      const geneS = await tracer(page, cdp, segment(420, 420, 980, 420, 24, 0.9))
      const nS = (await vivants(page)).filter((id) => !s0.has(id)).length
      const bandes0 = await bandes(page)
      const gGS = await gommer(page, cdp, segment(700, 340, 700, 500, 20, 0.9))
      const bS = await bilanGomme(page)
      const bandes1 = await bandes(page)
      const okS = legacy
        ? bS.materialisee === false && bS.refus === 'legacy'
        : bS.materialisee === true && bS.refus === null && bandes1 === bandes0 && bS.coupes + bS.avales >= 1
      j.cas(
        legacy
          ? 'gomme · symétrie SUSPENDUE (legacy) — le refus « legacy », comme partout'
          : 'gomme · symétrie SUSPENDUE — la découpe est AUTORISÉE : aucune bande gardée, le trait coupé',
        legacy ? '1 trait ; materialisee false, refus « legacy »' : '1 trait (sans copie) ; materialisee true, refus null ; bandes +0 ; ≥ 1 coupe',
        geneS ?? gGS ?? `${nS} trait(s) · ${JSON.stringify({ materialisee: bS.materialisee, refus: bS.refus, coupes: bS.coupes, avales: bS.avales })} · bandes ${bandes0} → ${bandes1}`,
        geneS === null && gGS === null && nS === 1 && okS,
      )
      j.cas('gomme · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ AU-DESSUS : axe posé dans l'étage 1, dézoom à la racine ══ */
  if (joue('dessus')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await choisirOutil(page, 'technique')
      await reglerTaille(page, 9)
      await decentrer(page)
      await tracer(page, cdp, TEMOIN)
      await poserZoom(page, 1e12, [CX, CY])
      await allumer(page, 'symetrie')
      const g0 = await guidesEtat(page)
      const c0 = await cam(page)
      await poserZoom(page, 1e6, [CX, CY])
      const c = await cam(page)
      j.note(`au-dessus · ancre posée dans le nœud ${g0.nd} (caméra ${c0.node}, étage ${c0.etage}) ; caméra maintenant node ${c.node}, étage ${c.etage}`)
      j.cas('au-dessus · prémisse — la caméra est revenue à la racine', 'étage 0', `étage ${c.etage}`, c.etage === 0)
      if (c.etage === 0) {
        await ancreAuCentre(page, j, 'au-dessus · dézoom centré')
        for (const [sym, rot] of [['v', false], ['radial', false], ['quadrant', true]]) {
          await reglerSym(page, sym, rot)
          await jouerMode(page, cdp, j, 'au-dessus', sym, rot, { pan: sym === 'v' })
        }
        /**
         * UN TAP SUR LE NŒUD BLEU, caméra au-dessus de l'ancre, ne la réexprime
         * pas (garde d'A74, N8) : son nœud et ses coordonnées restent AU BIT. Un
         * VRAI glissement, lui, la rapatrie dans le nœud de la caméra.
         */
        const avantTap = await guidesEtat(page)
        const traitsAvantTap = (await vivants(page)).length
        await panneauGuides(page, true)
        const geneTap = await obstacle(page, [CENTRE])
        // Pointe POSÉE d'abord : la prise doit être active (le tap a bien saisi
        // le nœud bleu, garde v2 N-j) — sinon le cas serait un faux vert.
        await geste(cdp, [[CX, CY, 0.5]], { type: 'pen', sansRelache: true })
        await frame(page, 2)
        const priseTap = await page.evaluate(() => window.__encre.guides().gesteNoeud)
        await relacher(cdp, CX, CY, 'pen')
        await dodo(page, 150)
        const apresTap = await guidesEtat(page)
        const traitsApresTap = (await vivants(page)).length
        j.cas(
          'au-dessus · un TAP sur le nœud bleu le SAISIT, ne pose aucun trait et ne touche pas à l’ancre (nœud et coordonnées au bit)',
          `prise « position » pointe posée ; 0 trait ; nd ${avantTap.nd}, x et y identiques au bit`,
          geneTap !== null ? `OBSTACLE ${geneTap}` : `prise ${priseTap} · traits +${traitsApresTap - traitsAvantTap} · nd ${apresTap.nd} · x ${apresTap.x === avantTap.x} · y ${apresTap.y === avantTap.y}`,
          geneTap === null && priseTap === 'position' && traitsApresTap === traitsAvantTap &&
            apresTap.nd === avantTap.nd && apresTap.x === avantTap.x && apresTap.y === avantTap.y,
        )
        await geste(cdp, segment(CX, CY, CX + 40, CY, 8, 0.5), { type: 'pen' })
        await dodo(page, 200)
        const apresGlisse = await guidesEtat(page)
        const sG = await ancreEcran(page)
        const cG = await cam(page)
        await panneauGuides(page, false)
        j.cas(
          'au-dessus · un VRAI glissement du nœud bleu rapatrie l’ancre dans le nœud de la caméra et la suit (+40 px)',
          `nd ${cG.node} ; ancre à (${CX + 40}, ${CY}) ± ${EPS_PX}`,
          `nd ${apresGlisse.nd} · ancre ${sG === null ? 'hors de portée' : `(${r2(sG[0])}, ${r2(sG[1])})`}`,
          apresGlisse.nd === cG.node && sG !== null && dist(sG, [CX + 40, CY]) <= EPS_PX,
        )
        /**
         * N-a (garde v2) : un CHANGEMENT D'ÉTAGE en plein glissement (molette
         * avant pointe posée) arrête le geste et le dit — rien n'est appliqué
         * dans un autre nœud, l'ancre reste au bit.
         */
        await panneauGuides(page, true)
        const avantNa = await guidesEtat(page)
        await geste(cdp, [[CX + 40, CY, 0.5]], { type: 'pen', sansRelache: true })
        await frame(page, 2)
        const prise0 = await page.evaluate(() => window.__encre.guides().gesteNoeud)
        await page.evaluate(() => (document.getElementById('toast').textContent = ''))
        await page.evaluate(([x, y]) => window.__encre.camera.zoomAtDirect(x, y, 1e4), [CX + 40, CY])
        await dodo(page, 300)
        const cNa = await cam(page)
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: CX + 90, y: CY, button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', force: 0.5 })
        await frame(page, 2)
        const prise1 = await page.evaluate(() => window.__encre.guides().gesteNoeud)
        const toastNa = await toastTexte(page)
        const apresNa = await guidesEtat(page)
        await relacher(cdp, CX + 90, CY, 'pen')
        await dodo(page, 150)
        await panneauGuides(page, false)
        j.cas(
          'au-dessus · un changement d’ÉTAGE en plein glissement arrête le geste, le dit, et n’applique rien',
          'prise « position » puis aucune ; caméra passée à l’étage 1 ; ancre au bit ; toast « arrêté »',
          `prise ${prise0} → ${prise1} · étage ${cNa.etage} · nd ${apresNa.nd} · x ${apresNa.x === avantNa.x} · y ${apresNa.y === avantNa.y} · toast « ${toastNa.slice(0, 80)} »`,
          prise0 === 'position' && prise1 === null && cNa.etage === 1 && apresNa.nd === avantNa.nd &&
            apresNa.x === avantNa.x && apresNa.y === avantNa.y && /arrêt/i.test(toastNa),
        )
      }
      j.cas('au-dessus · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ HORS DE PORTÉE : axe dans un étage, trait dans un étage SŒUR ══ */
  if (joue('portee')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await choisirOutil(page, 'technique')
      await reglerTaille(page, 9)
      await poserZoom(page, 1e6, [CX, CY])
      await tracer(page, cdp, TEMOIN)
      await poserZoom(page, 1e12, [CX, CY])
      await tracer(page, cdp, segment(300, 640, 420, 660, 12, 0.5)) // matérialise l'étage A
      await allumer(page, 'symetrie')
      await reglerSym(page, 'v', false)
      const gA = await guidesEtat(page)
      const cA = await cam(page)
      // Remonter à ×10⁶, se décaler de 400 px, replonger AILLEURS : étage sœur.
      await poserZoom(page, 1e6, [CX, CY])
      await page.evaluate(() => window.__encre.camera.panDirect(-400, 0))
      await dodo(page, 250)
      await tracer(page, cdp, segment(1040, 560, 1160, 590, 12, 0.5)) // une encre racine ici
      await page.evaluate(() => (document.getElementById('toast').textContent = ''))
      await poserZoom(page, 1e12, [CX, CY])
      const cB = await cam(page)
      const sœur = cB.etage === 1 && cB.node !== cA.node
      j.cas(
        'hors de portée · prémisse — la caméra est dans un étage SŒUR de celui de l’ancre',
        `étage 1, nœud ≠ ${cA.node}`,
        `ancre nd ${gA.nd} · caméra node ${cB.node} étage ${cB.etage}`,
        sœur,
      )
      if (sœur) {
        await dodo(page, 200)
        const tr = await traceGuides(page)
        const toast1 = await toastTexte(page)
        const note = await lireNote(page)
        j.cas(
          'hors de portée · RIEN de tracé, et un indicateur (toast une fois, note du panneau)',
          '0 segment ; un toast et la note qui disent « hors de portée »',
          `${tr.segs.length} seg. · toast « ${toast1.slice(0, 90)} » · note « ${note.slice(0, 90)} »`,
          tr.segs.length === 0 && /hors de port/i.test(toast1) && noteHorsPortee(note) &&
            sortieGuideVisible(note) && noteAucuneReplique(note),
        )
        const avant = new Set(await vivants(page))
        await page.evaluate(() => (document.getElementById('toast').textContent = ''))
        await tracer(page, cdp, TRAIT)
        const neufs = (await vivants(page)).filter((id) => !avant.has(id))
        const toast2 = await toastTexte(page)
        j.cas(
          'hors de portée · le trait est posé SANS réplique, et le refus est NOMMÉ',
          '1 trait (l’original), un toast « symétrie … hors de portée »',
          `${neufs.length} trait(s) · toast « ${toast2.slice(0, 100)} »`,
          neufs.length === 1 && /sym/i.test(toast2) && /hors de port/i.test(toast2),
        )
        await page.keyboard.press('Meta+z')
        await dodo(page, 200)
        await panneauGuides(page, true)
        // La SORTIE : « Réinitialiser » ramène l'ancre au centre de la vue.
        await page.click('#gd-reset')
        await page.waitForTimeout(80)
        await panneauGuides(page, false)
        await dodo(page, 150)
        const gR = await guidesEtat(page)
        j.note(`hors de portée · après « Réinitialiser » : ancre nd ${gR.nd} (caméra ${cB.node})`)
        await ancreAuCentre(page, j, 'hors de portée · « Réinitialiser »')
        await jouerMode(page, cdp, j, 'hors de portée → réinitialisé', 'v', false)
        // Un nœud INCONNU de la table : jamais rabattu sur la racine.
        await page.evaluate(() => window.__encre.guidesOps.poser(0, 0, 0, 987654))
        await dodo(page, 200)
        const gI = await guidesEtat(page)
        const trI = await traceGuides(page)
        const noteI = await lireNote(page)
        j.cas(
          'nœud INCONNU · l’ancre GARDE son nœud, rien de tracé, la note le dit',
          'nd 987654 conservé, 0 segment, note « hors de portée »',
          `nd ${gI.nd} · ${trI.segs.length} seg. · note « ${noteI.slice(0, 90)} »`,
          gI.nd === 987654 && trI.segs.length === 0 && noteHorsPortee(noteI) &&
            sortieGuideVisible(noteI) && noteAucuneReplique(noteI),
        )
        /**
         * N4 (garde v3) : passer à la GRILLE depuis une ancre hors de portée,
         * sans « Aucun », la RECENTRE sur la vue — comme un allumage ; avant,
         * la grille héritait d'une ancre invisible.
         */
        await panneauGuides(page, true)
        // La note lue dans le TOUR du clic (A74c, N-a) : le recentrage a eu lieu,
        // `majPanneau` ne doit plus dire « hors de portée ».
        const noteN4 = await cliquerEtLireNote(page, 'gd-grille')
        await page.waitForTimeout(80)
        await panneauGuides(page, false)
        await dodo(page, 150)
        const gG = await guidesEtat(page)
        const trG = await traceGuides(page)
        j.cas(
          'hors de portée → grille sans « Aucun » : l’ancre est RECENTRÉE dans le nœud de la caméra, la grille tracée (N4)',
          `nd ${cB.node} ; horsDePortee « » ; au moins 2 lignes`,
          `nd ${gG.nd} · horsDePortee « ${gG.hors} » · ${trG.segs.length} seg.`,
          gG.nd === cB.node && gG.hors === '' && trG.segs.length >= 2,
        )
        j.cas(
          'hors de portée → grille : la note, lue dans le tour du clic, dit déjà la grille — plus « hors de portée » (A74c, N-a)',
          'note « GRILLE 2D … », sans « hors de portée »',
          `note « ${noteN4.slice(0, 80)} »`,
          !noteHorsPortee(noteN4) && /grille/i.test(noteN4),
        )
        await ancreAuCentre(page, j, 'hors de portée → grille (N4)')
        // N9 (garde v2) : une GRILLE hors de portée n'est pas tracée, et la note
        // dit ce qui reste actif (l'assistance ne lit que ses directions, pas
        // l'ancre). Hors de portée PAR un nœud inconnu : depuis N4, changer de
        // guide ne garde plus une ancre hors de portée.
        await page.evaluate(() => window.__encre.guidesOps.poser(0, 0, 0, 987654))
        await dodo(page, 200)
        const trG2 = await traceGuides(page)
        const noteG = await lireNote(page)
        j.cas(
          'hors de portée · une GRILLE n’est pas tracée, et la note dit que l’assistance (directions seules) reste active',
          '0 segment ; note « hors de portée » et « assistance »',
          `${trG2.segs.length} seg. · note « ${noteG.slice(0, 160)} »`,
          trG2.segs.length === 0 && noteHorsPortee(noteG) && sortieGuideVisible(noteG) && noteAssistance(noteG),
        )
        /**
         * A74c — L'ANGLE MORT DE LA PERSPECTIVE : l'ancre remise dans l'étage A
         * (un nœud CONNU, d'une autre branche — pas orpheline), Perspective puis
         * Symétrie sans « Aucun ». La perspective ne lit pas l'ancre (elle ne la
         * voit jamais hors de portée) : la décision prise sur son observation
         * gardait l'ancre, et la symétrie restait suspendue. Décidée pour le
         * NOUVEAU guide, elle la ramène au centre de la vue.
         */
        await page.evaluate(([x, y, nd]) => window.__encre.guidesOps.poser(x, y, 0, nd), [gA.x, gA.y, gA.nd])
        await dodo(page, 200)
        const gA2 = await guidesEtat(page)
        await panneauGuides(page, true)
        await page.click('#gd-perspective')
        await page.waitForTimeout(80)
        await frame(page, 3)
        await page.click('#gd-symetrie')
        await page.waitForTimeout(80)
        await panneauGuides(page, false)
        await dodo(page, 200)
        const gPS = await guidesEtat(page)
        j.cas(
          'ancre dans un étage SŒUR → Perspective → Symétrie sans « Aucun » : ramenée au centre de la vue, dans le nœud de la caméra (A74c)',
          `prémisse : ancre nd ${gA.nd} « ailleurs » ; puis nd ${cB.node}, horsDePortee « »`,
          `nd ${gA2.nd} « ${gA2.hors} » → nd ${gPS.nd} · horsDePortee « ${gPS.hors} »`,
          gA2.nd === gA.nd && gA2.hors === 'ailleurs' && gPS.nd === cB.node && gPS.hors === '',
        )
        await ancreAuCentre(page, j, 'étage sœur → perspective → symétrie (A74c)')
      }
      j.cas('hors de portée · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ PERSISTANCE : axe dans un étage VIERGE, rechargement, aller-retour .encre ══ */
  if (joue('persistance')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await choisirOutil(page, 'technique')
      await reglerTaille(page, 9)
      await decentrer(page)
      await tracer(page, cdp, TEMOIN)
      /**
       * DEUX PLONGÉES, et c'est ce qui rend le cas discriminant (mesuré : avec
       * une seule, un nœud provisoire NON écrit était recréé au rechargement
       * sous le MÊME id et à la même origine par la redescente de la caméra —
       * le cas passait sans la matérialisation). Une première plongée ailleurs
       * occupe l'id 1, la seconde, sous l'ancre, prend l'id 2 : au rechargement,
       * une redescente rendrait l'id 1, et l'ancre (nd 2) ne serait connue que
       * si son nœud est entré au fichier.
       */
      await poserZoom(page, 1e12, [CX - 300, CY + 200])
      await poserZoom(page, 1e6, [CX - 300, CY + 200])
      await poserZoom(page, 1e12, [CX, CY])
      await allumer(page, 'symetrie')
      await reglerSym(page, 'quadrant', false)
      const g0 = await guidesEtat(page)
      const c0 = await cam(page)
      const s0 = await ancreEcran(page)
      j.note(`persistance · ancre posée dans le nœud ${g0.nd} (caméra ${c0.node}, étage ${c0.etage}, provisoire avant l'ancrage)`)
      await page.evaluate(() => window.__encre.flushEcritures())
      await dodo(page, 1000)
      await page.evaluate(() => window.__encre.flushEcritures())
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await dodo(page, 1200)
      const g1 = await guidesEtat(page)
      const c1 = await cam(page)
      const connu = await page.evaluate((nd) => window.__encre.camera.table.get(nd) !== undefined, g1.nd)
      const s1 = await ancreEcran(page)
      const tr1 = await traceGuides(page)
      const par = s1 === null ? 0 : tr1.segs.filter((g) => distDroite(g, s1) <= EPS_PX).length
      j.cas(
        'persistance · après rechargement, l’ancre est dans le MÊME étage, connu, et l’axe passe au même endroit',
        `mode symetrie/quadrant ; nd ${g0.nd} connu ; ancre à ≤ ${EPS_PX} px de (${r2(s0?.[0])}, ${r2(s0?.[1])}) ; 2 lignes par elle`,
        `${g1.mode}/${g1.sym} · nd ${g1.nd} (connu ${connu}) · caméra node ${c1.node} (avant ${c0.node}) · ancre ${s1 === null ? 'hors de portée' : `(${r2(s1[0])}, ${r2(s1[1])})`} · ${par} ligne(s) par elle`,
        g1.mode === 'symetrie' && g1.sym === 'quadrant' && g1.nd === g0.nd && connu && s1 !== null && s0 !== null && dist(s0, s1) <= EPS_PX && par === 2,
      )
      await ancreAuCentre(page, j, 'persistance · après rechargement')
      if (s1 !== null) await jouerMode(page, cdp, j, 'après rechargement', 'quadrant', false)
      // Aller-retour .encre : l'ancre (x, y, nd) revient AU BIT.
      const avant = await guidesEtat(page)
      const b64 = await page.evaluate(async () => {
        const r = await window.__encre.encreExporter(false)
        return r?.ok === false ? null : window.__encre.encreOctets()
      })
      await eteindre(page)
      const imp = b64 === null ? null : await page.evaluate((b) => window.__encre.encreImporter(b), b64)
      await dodo(page, 800)
      const apres = await guidesEtat(page)
      const connu2 = await page.evaluate((nd) => window.__encre.camera.table.get(nd) !== undefined, apres.nd)
      j.cas(
        'persistance · aller-retour .encre — l’ancre revient AU BIT, nœud compris, et le nœud est connu',
        `x/y/nd identiques (${avant.nd}), mode symetrie`,
        b64 === null ? 'export refusé' : `import ${JSON.stringify(imp)?.slice(0, 60)} · mode ${apres.mode} · nd ${apres.nd} (connu ${connu2}) · x ${apres.x === avant.x} · y ${apres.y === avant.y}`,
        b64 !== null && apres.mode === 'symetrie' && apres.nd === avant.nd && apres.x === avant.x && apres.y === avant.y && connu2,
      )
      /**
       * N5 — LE LIEU SE RELIT EN BLOC : un enregistrement du disque dont `y` ne
       * se lit pas donne une ancre ORPHELINE (hors de portée, dit), jamais la
       * racine avec des coordonnées d'ailleurs ; un v4 SANS `nd` reste, lui, à
       * la racine (rétro-compatibilité : l'ancre y était par construction).
       */
      const base = await page.evaluate(() => window.__encre.galerieDoc().base)
      const relire = async (enreg) => {
        await page.evaluate(() => window.__encre.flushEcritures())
        await dodo(page, 1000)
        await page.evaluate(() => window.__encre.flushEcritures())
        await ecrireMetaGuides(page, base, enreg)
        await page.reload({ waitUntil: 'load' })
        await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
        await dodo(page, 1200)
        return {
          g: await guidesEtat(page),
          tr: await traceGuides(page),
          note: await lireNote(page),
        }
      }
      const reglages = { mode: 'symetrie', sym: 'v', rotational: false, angle: 0, couleur: '#2662d9', opacite: 0.55, epaisseur: 1.5, pas: 100, pf: [] }
      const rO = await relire({ v: 5, ...reglages, x: 12.5, y: 'abc', nd: 0 })
      j.cas(
        'relecture · un lieu ILLISIBLE (y = « abc ») donne une ancre ORPHELINE, jamais la racine',
        'mode symetrie, nd −2 (orpheline), 0 segment, note « hors de portée »',
        `mode ${rO.g.mode} · nd ${rO.g.nd} · ${rO.tr.segs.length} seg. · note « ${rO.note.slice(0, 80)} »`,
        rO.g.mode === 'symetrie' && rO.g.nd === -2 && rO.tr.segs.length === 0 && noteHorsPortee(rO.note) &&
          sortieGuideVisible(rO.note) && noteAucuneReplique(rO.note),
      )
      // N-e : un nœud INCONNU de la table au chargement devient orphelin — un
      // id gardé tel quel serait recréé AILLEURS par le prochain `adopter`.
      const rI = await relire({ v: 5, ...reglages, x: 12.5, y: 7.25, nd: 77 })
      j.cas(
        'relecture · un nœud INCONNU de la table (77) devient ORPHELIN au chargement, jamais gardé tel quel',
        'nd −2, 0 segment, note « hors de portée »',
        `mode ${rI.g.mode} · nd ${rI.g.nd} · ${rI.tr.segs.length} seg. · note « ${rI.note.slice(0, 80)} »`,
        rI.g.mode === 'symetrie' && rI.g.nd === -2 && rI.tr.segs.length === 0 && noteHorsPortee(rI.note) &&
          sortieGuideVisible(rI.note) && noteAucuneReplique(rI.note),
      )
      const cc = await page.evaluate(() => ({ x: window.__encre.camera.x, y: window.__encre.camera.y }))
      const r4 = await relire({ v: 4, ...reglages, x: cc.x, y: cc.y })
      j.cas(
        'relecture · un enregistrement v4 SANS nd reste à la RACINE et se trace (rétro-compatibilité)',
        'nd 0, au moins une ligne',
        `nd ${r4.g.nd} · ${r4.tr.segs.length} seg. · note « ${r4.note.slice(0, 60)} »`,
        r4.g.mode === 'symetrie' && r4.g.nd === 0 && r4.tr.segs.length >= 1,
      )
      /**
       * N9 b (garde v3) — LE VRAI DANGER d'un nœud inconnu : l'id que le
       * prochain `adopter` RECRÉERA (la taille de la table), pas un id
       * astronomique. Gardé tel quel, il désignerait le premier étage neuf
       * venu, ailleurs, et l'axe y apparaîtrait avec l'aplomb d'un calcul juste.
       */
      const T = await page.evaluate(() => window.__encre.noeuds().taille)
      const rT = await relire({ v: 5, ...reglages, x: 12.5, y: 7.25, nd: T })
      const T2 = await page.evaluate(() => window.__encre.noeuds().taille)
      j.cas(
        `relecture · l’id que le prochain adopter recréera (${T}, la taille de la table) devient ORPHELIN au chargement`,
        `taille ${T} au rechargement ; nd −2`,
        `taille ${T2} · mode ${rT.g.mode} · nd ${rT.g.nd} · ${rT.tr.segs.length} seg.`,
        T2 === T && rT.g.mode === 'symetrie' && rT.g.nd === -2 && rT.tr.segs.length === 0,
      )
      // Une plongée AILLEURS recrée cet id : l'ancre ne doit pas s'y rattacher.
      await poserZoom(page, 1e6, CENTRE)
      await page.evaluate(() => window.__encre.camera.panDirect(-600, 0))
      await dodo(page, 250)
      await poserZoom(page, 1e12, CENTRE)
      const cT = await cam(page)
      j.cas(`relecture · prémisse — une plongée neuve RECRÉE le nœud ${T}`, `caméra node ${T}`, `caméra node ${cT.node} · étage ${cT.etage}`, cT.node === T)
      const gT = await guidesEtat(page)
      const trT = await traceGuides(page)
      const noteT = await lireNote(page)
      j.cas(
        `relecture · le nœud ${T} recréé ailleurs n’adopte PAS l’ancre orpheline : rien de tracé, la note le dit`,
        'nd −2, 0 segment, rangée qui nomme la cause et « rechoisissez le guide »',
        `nd ${gT.nd} · ${trT.segs.length} seg. · note « ${noteT.slice(0, 80)} »`,
        gT.nd === -2 && trT.segs.length === 0 && noteHorsPortee(noteT) && sortieGuideVisible(noteT) && noteAucuneReplique(noteT),
      )
      /**
       * N4 (garde v3) — LA FAUSSE ORPHELINE VIA LA PERSPECTIVE : passer de la
       * perspective (qui ne fait pas de l'ancre un lieu) à la symétrie SANS
       * « Aucun » ne garde pas une ancre orpheline — elle est recentrée sur la
       * vue, comme un allumage.
       */
      const clic = async (id) => {
        await panneauGuides(page, true)
        await page.click(id)
        await page.waitForTimeout(80)
        await panneauGuides(page, false)
        await dodo(page, 150)
      }
      await clic('#gd-perspective')
      const gP = await guidesEtat(page)
      await clic('#gd-symetrie')
      const gY = await guidesEtat(page)
      const cY = await cam(page)
      const trY = await traceGuides(page)
      const parY = trY.segs.filter((s) => distDroite(s, CENTRE) <= EPS_PX).length
      j.cas(
        'orpheline → perspective → symétrie sans « Aucun » : l’ancre est RECENTRÉE dans le nœud de la caméra (N4)',
        `perspective : nd −2 gardé ; symétrie : nd ${cY.node}, horsDePortee « », l'axe par le centre de la vue`,
        `perspective nd ${gP.nd} · symétrie nd ${gY.nd} · horsDePortee « ${gY.hors} » · ${trY.segs.length} seg. · ${parY} par le centre`,
        gP.nd === -2 && gY.nd === cY.node && gY.hors === '' && trY.segs.length >= 1 && parY === trY.segs.length,
      )
      await ancreAuCentre(page, j, 'orpheline → symétrie (N4)')
      j.cas('persistance · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
})
