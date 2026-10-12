/**
 * BANC DE L'ALPHA LOCK QUI GLISSE — un trait verrouillé alpha reste MASQUÉ par
 * l'encre du calque pendant qu'on le déplace, comme au repos.
 *
 * ⚠️ CE QUE CE BANC MESURE, ET OÙ IL LE LIT. L'oracle est le PIXEL de la scène
 * composée, lu par `app.renderer.extract.pixels` sur `app.stage` — le seul
 * chemin qui voie les MESHES DU GLISSEMENT (l'export PNG et les vignettes, eux,
 * ne passent pas par eux). C'est une exception assumée à « la vérité est dans le
 * document » (leçon n°48) : le défaut visé n'existe QUE dans le rendu, le
 * document, lui, ne bouge pas d'un bit pendant le geste.
 *
 * LE DÉFAUT QU'IL ÉPINGLE (constat n°29 (a) de Reda, reproduit en scripté par
 * `bancs/parcours/constats.mjs`). Un trait `alphaLocked` est peint avec le blend
 * custom `alpha-lock` (DST_ALPHA : il ne dépose son encre QUE là où le calque en
 * a déjà) — posé par `chunkfield.ts` sur le chunk et par `main.ts` sur le ruban
 * vif, mais par PERSONNE sur le mesh individuel. Or `beginSelectionDrag` sort le
 * trait du champ et lui donne exactement ce mesh-là : le temps du geste, le
 * verrou tombait et le trait s'étalait en PAVÉ plein, recouvrant l'encre qu'il
 * était censé teinter. Au relâché, le champ le reprenait et tout redevenait
 * normal — un défaut qui ne vit que pendant le geste.
 *
 * LA GRANDEUR MESURÉE, et pourquoi celle-là. Deux nombres, tous deux lus dans
 * la MÊME fenêtre écran et le MÊME mode de composition (leçon n°57 (b)) :
 *  - la COUVERTURE : combien de pixels portent la teinte du trait verrouillé.
 *    Confiné, il n'en couvre que l'intersection avec l'encre du tag ; libéré, il
 *    couvre tout son ruban. Le rapport pendant/repos est l'assertion.
 *  - le TAUX DE REMPLISSAGE DE SA PROPRE BOÎTE (`couverture / aire(bbox)`) :
 *    sans échelle, sans caméra, sans conversion monde→écran. Une encre confinée
 *    laisse des trous dans sa boîte ; un pavé la remplit. C'est lui qui porte la
 *    contre-preuve d'instrument, et il survit au correctif.
 *
 * LA GARDE DE PRÉMISSE. Sans elle, ce banc serait vert sur une scène où le
 * verrou ne masque rien (un ruban qui ne toucherait que de l'encre, ou pas
 * d'encre du tout). Elle exige donc, sur la scène construite :
 *  - le calque porte `alphaLock` et le trait porte `alphaLocked` (DOCUMENT) ;
 *  - au repos, le trait verrouillé est VISIBLE (couverture > 0) et sa couleur
 *    NE REMPLIT PAS sa boîte (le verrou agit — c'est la CP) ;
 *  - le glisser a bien eu lieu : la boîte de sélection (`__encre.poignees()`,
 *    vérité de la sélection, pas des pixels) a avancé de ≈ +150 px. On ne le
 *    prouve PAS par le centre de masse de l'encre : avant le correctif le pavé
 *    RECOUVRE le tag, et cette prémisse-là tomberait sur le défaut qu'on mesure.
 */

import { frame, geste, journal, ouvrir, relacher, segment } from './harnais.mjs'
import { choisirOutil, etat, obstacle, recharger, reglerOpacite, reglerTaille } from './pilote.mjs'

/* ─────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────── */

/** ⚠️ `?seed=N` avec N ≥ 1 est ce qui COUPE la persistance (`persist.enabled =
 * false`, main.ts) : sans lui le banc écrirait dans l'IndexedDB du document de
 * Reda. Ne jamais « simplifier » cette query. */
/** La query est un PARAMÈTRE (`node bancs/banc-alpha-lock-glisse.mjs
 * '?seed=1&legacy=1'`) : le défaut visé vit sur le mesh individuel d'un trait,
 * et `?legacy=1` est justement le mode où TOUS les traits en prennent un —
 * c'est le mode le plus PAUVRE au sens de la leçon n°52, celui qu'un banc écrit
 * dans le mode par défaut ne visite jamais. */
const SEMIS = process.argv[2] ?? '?seed=1'
/** Traits du semis, tous très loin de la zone du banc. */
const TRAITS_SEMIS = 1

/** LE TAG : trois barres noires VERTICALES, bien SÉPARÉES — c'est le masque du
 * verrou, et ses trous comptent autant que son encre. Trois traits qui se
 * croiseraient au milieu du ruban rempliraient presque sa boîte, et le taux de
 * remplissage (la CP1) n'aurait plus de marge : la scène doit laisser du vide
 * ENTRE l'encre, sinon « confiné » et « pavé » se ressemblent. */
const TAG = [
  [380, 280, 380, 460],
  [500, 280, 500, 460],
  [620, 280, 620, 460],
]
const EPAISSEUR_TAG = 24

/** LE RUBAN VERROUILLÉ : un trait LARGE qui traverse le tag de part en part.
 * Large exprès — c'est l'écart entre « ce qu'il couvrirait sans verrou » et
 * « ce qu'il couvre avec » qui rend le défaut mesurable. */
const RUBAN = [300, 370, 700, 370]
const EPAISSEUR_RUBAN = 90

/** Le glissement, en px ÉCRAN, vers la droite. */
const DX = 150

/** La fenêtre de mesure, en px écran : le tag, le ruban, et la place où le
 * geste les emmène. Loin de la barre haute et de la barre de sélection. */
const FEN = [250, 235, 900, 505]

/** Le seuil du cas : la couverture PENDANT le glisser, rapportée au repos.
 * 1,3 laisse passer l'antialiasing du déplacement sub-pixel et le fait que la
 * teinte glisse sur un fond différent ; un pavé, lui, multiplie par 3 ou plus. */
const TOLERANCE = 1.3

/** Au repos, la couleur verrouillée ne doit pas REMPLIR sa boîte : au-delà de
 * ce taux, la scène ne prouverait rien (le verrou ne masquerait rien). */
const TAUX_PAVE = 0.8

const sleep = (page, ms) => page.waitForTimeout(ms)

/* ───────────────────────────── outillage ───────────────────────────── */

/** Le serveur de dev est PARTAGÉ : une sauvegarde dans `src/` fait recharger la
 * page entière (Vite), et toute lecture tombée dans la fenêtre lève. */
async function pret(page) {
  await page.waitForFunction(() => window.__encre != null, null, { timeout: 20000 })
}

/** Pose un trait, en vérifiant qu'aucun élément DOM ne couvre son chemin. */
async function tracer(page, cdp, pts) {
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`tracé masqué : ${gene}`)
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 4)
}

/* ───── panneau de calques, par ses VRAIS contrôles (clic, clic droit) ───── */

async function ouvrirCalques(page, ouvert = true) {
  const est = () => page.evaluate(() => document.getElementById('calques').classList.contains('ouvert'))
  for (let i = 0; i < 3 && (await est()) !== ouvert; i++) {
    await page.click('#btn-calques')
    await sleep(page, 150)
  }
  if ((await est()) !== ouvert) throw new Error(`le panneau Calques ne ${ouvert ? 's’ouvre' : 'se ferme'} pas`)
  await frame(page, 2)
}

const calques = (page) =>
  page.evaluate(() =>
    window.__encre.state().calques.map((l) => ({ id: l.id, alphaLock: l.alphaLock === true })),
  )

/** Sélecteur de la rangée d'un calque (`data-stack` = rang d'empilement, écrit
 * par le panneau lui-même — jamais une position devinée à l'écran). */
async function rangee(page, layerId) {
  await ouvrirCalques(page) // un geste au canvas referme le panneau : on le rouvre à chaque lecture
  const idx = await page.evaluate((id) => window.__encre.stack.orderIndex(id), layerId)
  const sel = `#calques .rangée[data-stack="${idx}"]`
  if ((await page.$(sel)) === null) throw new Error(`rangée du calque ${layerId} introuvable (${sel})`)
  return sel
}

async function activerCalque(page, layerId) {
  await page.click(`${await rangee(page, layerId)} .nom`)
  await sleep(page, 120)
  await frame(page, 2)
  return page.evaluate(() => window.__encre.state().actif)
}

/** Le ＋ de l'entête : ajoute un calque au-dessus de l'actif, rend son id. */
async function ajouterCalque(page) {
  await ouvrirCalques(page)
  const avant = (await calques(page)).map((l) => l.id)
  const pos = await page.evaluate(() => {
    const b = [...document.querySelectorAll('#calques .entete button')].find((x) => x.textContent.trim() === '＋')
    if (!b) return null
    const r = b.getBoundingClientRect()
    return [r.x + r.width / 2, r.y + r.height / 2]
  })
  if (pos === null) throw new Error('bouton ＋ du panneau introuvable')
  await page.mouse.click(pos[0], pos[1])
  await sleep(page, 150)
  await frame(page, 2)
  const neuf = (await calques(page)).map((l) => l.id).filter((id) => !avant.includes(id))
  if (neuf.length !== 1) throw new Error(`＋ : ${neuf.length} calque(s) né(s)`)
  return neuf[0]
}

/** Clic droit sur la rangée d'un calque puis un item du menu, par son libellé. */
async function menuCalque(page, layerId, libelle) {
  const sel = await rangee(page, layerId)
  await page.click(`${sel} .nom`, { button: 'right' })
  await sleep(page, 120)
  const pos = await page.evaluate((lib) => {
    const m = document.getElementById('calque-menu')
    if (!m || m.style.display === 'none') return { erreur: 'menu fermé' }
    const b = [...m.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith(lib))
    if (!b) return { erreur: `item « ${lib} » absent` }
    if (b.disabled) return { erreur: `item « ${lib} » désactivé` }
    const r = b.getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, texte: b.textContent.trim() }
  }, libelle)
  if (pos.erreur) throw new Error(`menu calque : ${pos.erreur}`)
  await page.mouse.click(pos.x, pos.y)
  await sleep(page, 150)
  await frame(page, 3)
  return pos.texte
}

/** Choisit une couleur par une pastille RÉELLE du panneau Couleur. */
async function choisirPastille(page, index) {
  const est = () => page.evaluate(() => document.getElementById('palette').classList.contains('ouvert'))
  for (let i = 0; i < 3 && !(await est()); i++) {
    await page.click('#btn-couleur')
    await sleep(page, 150)
  }
  if (!(await est())) throw new Error('le panneau Couleur ne s’ouvre pas')
  const info = await page.evaluate((k) => {
    let bs = [...document.querySelectorAll('#palette .pastilles button')]
    if (bs.length === 0) bs = [...document.querySelectorAll('.pastilles button')]
    const b = bs[k]
    if (!b) return { erreur: `pastille ${k} absente (${bs.length} pastilles)` }
    const r = b.getBoundingClientRect()
    const m = /#[0-9a-fA-F]{6}/.exec(b.title ?? '')
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, hex: m ? m[0].toLowerCase() : null }
  }, index)
  if (info.erreur) throw new Error(info.erreur)
  await page.mouse.click(info.x, info.y)
  await sleep(page, 100)
  for (let i = 0; i < 3 && (await est()); i++) {
    await page.click('#btn-couleur')
    await sleep(page, 150)
  }
  await frame(page, 2)
  return info.hex
}

/* ───────────────────── pixels de l'ÉCRAN (scène composée) ───────────────────── */

/**
 * Classe les pixels d'une fenêtre écran par proximité à des couleurs cibles, et
 * rend, par cible, le COMPTE et la BBOX. Même chemin que la pipette et que le
 * parcours des constats : `extract.pixels` sur `app.stage`.
 */
async function pixels(page, fen, cibles, tol = 30) {
  return page.evaluate(
    ([f, c, t]) => {
      const app = window.__encre.app
      const R = app.screen.constructor
      const w0 = f[2] - f[0]
      const h0 = f[3] - f[1]
      let out
      try {
        out = app.renderer.extract.pixels({ target: app.stage, frame: new R(f[0], f[1], w0, h0), resolution: 1 })
      } catch (e) {
        return { erreur: String(e) }
      }
      const d = out.pixels
      const w = out.width
      const h = out.height
      const k = w / w0
      const hexs = Object.entries(c).map(([nom, hx]) => {
        const v = parseInt(hx.replace('#', ''), 16)
        return [nom, (v >> 16) & 255, (v >> 8) & 255, v & 255]
      })
      const res = { total: w * h, autre: 0, k }
      const bb = {}
      for (const [nom] of hexs) {
        res[nom] = 0
        bb[nom] = [Infinity, Infinity, -Infinity, -Infinity]
      }
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4
          let pris = false
          for (const [nom, r, g, b] of hexs) {
            if (Math.max(Math.abs(d[i] - r), Math.abs(d[i + 1] - g), Math.abs(d[i + 2] - b)) <= t) {
              res[nom]++
              const B = bb[nom]
              const sx = f[0] + x / k
              const sy = f[1] + y / k
              if (sx < B[0]) B[0] = sx
              if (sy < B[1]) B[1] = sy
              if (sx > B[2]) B[2] = sx
              if (sy > B[3]) B[3] = sy
              pris = true
              break
            }
          }
          if (!pris) res.autre++
        }
      }
      res.bbox = {}
      for (const nom in bb) res.bbox[nom] = bb[nom][0] === Infinity ? null : bb[nom].map((v) => Math.round(v))
      return res
    },
    [fen, cibles, tol],
  )
}

/** Le taux de remplissage d'une couleur DANS SA PROPRE BOÎTE — sans échelle,
 * sans caméra. Une encre confinée y laisse des trous ; un pavé la remplit. */
function tauxBoite(p, nom) {
  const b = p.bbox[nom]
  if (b === null || p[nom] === 0) return 0
  const aire = Math.max(1, (b[2] - b[0] + 1) * (b[3] - b[1] + 1))
  return p[nom] / aire
}

/** La couleur du trait TELLE QU'ELLE EST PEINTE (teinte de sélection comprise) :
 * `selTint ?? color`, la même expression que `poserMeshDeTrait`. */
const couleurEcran = (page, id) =>
  page.evaluate((k) => {
    const s = window.__encre.strokes[k]
    return (s.selTint ?? s.color).toLowerCase()
  }, id)

/** La boîte de sélection, vérité de la SÉLECTION (pas des pixels). */
async function boite(page) {
  const p = await page.evaluate(() => window.__encre.poignees())
  if (p === null) return null
  return { centre: [(p.nw[0] + p.se[0]) / 2, (p.nw[1] + p.se[1]) / 2] }
}

/** Les traits vivants d'un calque, lus dans le DOCUMENT. */
const traitsDeCalque = (page, layerId) =>
  page.evaluate(
    (id) =>
      window.__encre.strokes
        .filter((s) => !s.deleted && s.layerId === id)
        .map((s) => ({ id: s.id, color: s.color, alock: s.alphaLocked === true, erase: s.erase === true })),
    layerId,
  )

/**
 * ═══ MESURER UN TRAIT DONT ON NE CONNAÎT PAS LA COULEUR À L'ÉCRAN ═══
 *
 * À opacité < 1, l'encre du ruban n'est PAS sa couleur : c'est son mélange avec
 * ce qu'il y a dessous (papier, barre noire), et ce mélange change d'un pixel à
 * l'autre. Compter « les pixels de la teinte » n'a donc aucun sens ici.
 *
 * On compte donc CE QUI A CHANGÉ : une référence est prise AVANT le geste
 * (l'encre noire seule), et chaque mesure rend le nombre de pixels qui en
 * diffèrent. La grandeur est la même pendant et après le tracé, quelle que soit
 * la couleur obtenue — c'est exactement « le ruban se voit-il ? ».
 *
 * La référence reste DANS la page (`window.__bancRef`) : la rapatrier ferait
 * traverser 700 000 octets à chaque mesure.
 */
async function poserReference(page, fen) {
  return page.evaluate(([f]) => {
    const app = window.__encre.app
    const R = app.screen.constructor
    const o = app.renderer.extract.pixels({
      target: app.stage,
      frame: new R(f[0], f[1], f[2] - f[0], f[3] - f[1]),
      resolution: 1,
    })
    window.__bancRef = { d: o.pixels.slice(), w: o.width, h: o.height }
    return { w: o.width, h: o.height }
  }, [fen])
}

/** Combien de pixels de la fenêtre diffèrent de la référence (canal max > tol). */
async function pixelsChanges(page, fen, tol = 12) {
  return page.evaluate(
    ([f, t]) => {
      const ref = window.__bancRef
      if (!ref) return { erreur: 'référence absente' }
      const app = window.__encre.app
      const R = app.screen.constructor
      const o = app.renderer.extract.pixels({
        target: app.stage,
        frame: new R(f[0], f[1], f[2] - f[0], f[3] - f[1]),
        resolution: 1,
      })
      if (o.width !== ref.w || o.height !== ref.h) return { erreur: 'fenêtre de taille différente' }
      const a = o.pixels
      const b = ref.d
      let n = 0
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
      for (let y = 0; y < o.height; y++) {
        for (let x = 0; x < o.width; x++) {
          const i = (y * o.width + x) * 4
          const e = Math.max(
            Math.abs(a[i] - b[i]),
            Math.abs(a[i + 1] - b[i + 1]),
            Math.abs(a[i + 2] - b[i + 2]),
          )
          if (e > t) {
            n++
            if (x < x0) x0 = x
            if (y < y0) y0 = y
            if (x > x1) x1 = x
            if (y > y1) y1 = y
          }
        }
      }
      return { n, bbox: n === 0 ? null : [f[0] + x0, f[1] + y0, f[0] + x1, f[1] + y1] }
    },
    [fen, tol],
  )
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

const j = journal('BANC ALPHA LOCK QUI GLISSE — le verrou tient PENDANT le geste')
const { page, cdp, fermer } = await ouvrir({ query: SEMIS, w: 1280, h: 800 })
const erreursJS = []
page.on('pageerror', (e) => erreursJS.push(String(e)))

const D = { scene: null, repos: null, pendant: null, apres: null, vif: null, vifOpaque: null }

try {
  await pret(page)

  /* ── LA SCÈNE : un tag noir, Alpha Lock, un ruban large par-dessus ── */
  const A = await ajouterCalque(page)
  await activerCalque(page, A)
  await ouvrirCalques(page, false)

  await choisirOutil(page, 'pinceau')
  await reglerTaille(page, EPAISSEUR_TAG)
  for (const [x0, y0, x1, y1] of TAG) await tracer(page, cdp, segment(x0, y0, x1, y1, 24, 0.85))
  const tag = await traitsDeCalque(page, A)
  j.cas('tag posé sur le calque A', `${TAG.length} traits noirs`, { n: tag.length, color: tag[0]?.color }, tag.length === TAG.length)

  const itemLock = await menuCalque(page, A, 'Verrou alpha')
  await ouvrirCalques(page, false)
  const cq = (await calques(page)).find((l) => l.id === A)
  j.cas('Alpha Lock armé sur le calque A', 'alphaLock true', { item: itemLock, alphaLock: cq?.alphaLock }, cq?.alphaLock === true)

  const FILL = await choisirPastille(page, 4)
  await reglerTaille(page, EPAISSEUR_RUBAN)
  await tracer(page, cdp, segment(RUBAN[0], RUBAN[1], RUBAN[2], RUBAN[3], 40, 0.9))
  const apresRuban = await traitsDeCalque(page, A)
  const ruban = apresRuban.find((s) => s.alock && s.color === FILL)
  j.cas(
    'ruban tracé SOUS Alpha Lock → un trait `alphaLocked` de la couleur choisie',
    `${TAG.length + 1} traits sur A dont 1 verrouillé alpha`,
    { n: apresRuban.length, fill: FILL, ruban: ruban && ruban.id },
    ruban !== undefined && apresRuban.length === TAG.length + 1,
  )
  // Le fondu de naissance court sur `performance.now` : on l'attend en ms
  // RÉELLES avant de compter un seul pixel (leçon n°47).
  await sleep(page, 400)
  await frame(page, 3)

  /* ── LE REPOS, sélection faite : c'est la référence du cas ── */
  await page.keyboard.press('Meta+a')
  await frame(page, 3)
  const eSel = await etat(page)
  j.cas('⌘A → toute l’encre du calque A', TAG.length + 1, eSel.selection, eSel.selection === TAG.length + 1)
  const eTr = await choisirOutil(page, 'transform')
  const b0 = await boite(page)
  j.cas('outil Transformation, boîte de sélection présente', 'poignées lisibles', { outil: eTr, centre: b0 && b0.centre.map(Math.round) }, b0 !== null)

  const TEINTE = await couleurEcran(page, ruban.id)
  const pR = await pixels(page, FEN, { verrou: TEINTE })
  const tauxR = tauxBoite(pR, 'verrou')
  D.repos = { teinte: TEINTE, verrou: pR.verrou, bbox: pR.bbox.verrou, taux: +tauxR.toFixed(3), total: pR.total }

  /* ── LE GLISSER, SANS RELÂCHER ── */
  const dep = [Math.round(b0.centre[0]), Math.round(b0.centre[1])]
  const chemin = segment(dep[0], dep[1], dep[0] + DX, dep[1], 30, 0.6)
  const gene = await obstacle(page, chemin)
  if (gene !== null) throw new Error(`glissement masqué : ${gene}`)
  await geste(cdp, chemin, { type: 'pen', sansRelache: true })
  await frame(page, 3)
  const bD = await boite(page)
  const pD = await pixels(page, FEN, { verrou: TEINTE })
  const tauxD = tauxBoite(pD, 'verrou')
  D.pendant = { verrou: pD.verrou, bbox: pD.bbox.verrou, taux: +tauxD.toFixed(3), centreBoite: bD && bD.centre.map(Math.round) }

  const dernier = chemin[chemin.length - 1]
  await relacher(cdp, dernier[0], dernier[1])
  await frame(page, 4)
  await sleep(page, 400)
  await frame(page, 3)
  const pA = await pixels(page, FEN, { verrou: TEINTE })
  D.apres = { verrou: pA.verrou, bbox: pA.bbox.verrou, taux: +tauxBoite(pA, 'verrou').toFixed(3) }

  /* ───────────────────────── LA PRÉMISSE ───────────────────────── */

  const dxBoite = bD === null || b0 === null ? NaN : bD.centre[0] - b0.centre[0]
  const premisse =
    erreursJS.length === 0 &&
    ruban !== undefined &&
    cq?.alphaLock === true &&
    apresRuban.length === TAG.length + 1 &&
    (await etat(page)).traits === TRAITS_SEMIS + TAG.length + 1 &&
    pR.erreur === undefined &&
    pD.erreur === undefined &&
    pR.verrou > 500 && // le verrouillé est VISIBLE au repos
    Number.isFinite(dxBoite) &&
    dxBoite >= DX * 0.6 // …et le glisser a bien eu lieu (vérité de la SÉLECTION)

  j.cas(
    'prémisse · un trait `alphaLocked` VISIBLE au repos, et un glisser qui a lieu',
    `couverture repos > 500 px, boîte avancée de ≥ ${Math.round(DX * 0.6)} px, 0 erreur JS`,
    `ruban id ${ruban?.id} (alock ${ruban?.alock}, calque alphaLock ${cq?.alphaLock})` +
      ` · teinte ${TEINTE} · repos ${pR.verrou} px (bbox ${JSON.stringify(pR.bbox.verrou)}, taux ${tauxR.toFixed(3)})` +
      ` · boîte ${JSON.stringify(b0?.centre.map(Math.round))} → ${JSON.stringify(bD?.centre.map(Math.round))} (dx ${dxBoite})` +
      ` · ${erreursJS.length} erreur(s) JS`,
    premisse,
  )

  /* ───────────────────────────── LES CAS ───────────────────────────── */

  /** ── 1 ── LE CAS. C'est la ligne qui change de valeur avec le correctif. */
  const rapport = pR.verrou === 0 ? Infinity : pD.verrou / pR.verrou
  j.cas(
    '1 · PENDANT le glisser, la teinte du trait verrouillé reste confinée à l’encre',
    `couverture ≤ ${TOLERANCE} × le repos (${Math.round(pR.verrou * TOLERANCE)} px)`,
    `repos ${pR.verrou} px · pendant ${pD.verrou} px · ×${rapport.toFixed(2)}` +
      ` · bbox pendant ${JSON.stringify(pD.bbox.verrou)}`,
    premisse && rapport <= TOLERANCE,
  )

  /** ── 2 ── Et il ne remplit pas sa boîte : ce qu'on voit reste de l'encre
   * masquée, pas un aplat. Deux façons de dire « pavé », pour qu'un correctif
   * qui déplacerait le défaut au lieu de le tuer ne passe pas ici. */
  j.cas(
    '2 · PENDANT le glisser, la teinte ne REMPLIT pas sa boîte (pas d’aplat)',
    `taux < ${TAUX_PAVE}`,
    `repos ${tauxR.toFixed(3)} · pendant ${tauxD.toFixed(3)}`,
    premisse && tauxD < TAUX_PAVE,
  )

  /** ── 3 ── Au relâché, le champ reprend le trait : on retrouve le repos.
   * C'est ce cas qui verrait un correctif « qui casse le retour au champ ». */
  const rapportA = pR.verrou === 0 ? Infinity : pA.verrou / pR.verrou
  j.cas(
    '3 · APRÈS le relâché, la couverture retrouve celle du repos',
    `≤ ${TOLERANCE} × le repos`,
    `repos ${pR.verrou} px · après ${pA.verrou} px · ×${rapportA.toFixed(2)}`,
    premisse && rapportA <= TOLERANCE,
  )

  /**
   * ── CP1 · SABOTAGE DE L'INSTRUMENT ── Un banc qui mesurerait une scène où le
   * verrou ne masque RIEN serait vert sans rien prouver. On lui fait donc dire
   * « au repos, la teinte remplit déjà sa boîte » : si c'était vrai, l'encre
   * verrouillée serait DÉJÀ un aplat et le cas 1 n'aurait aucun contenu.
   * Elle ne meurt PAS le jour du correctif (leçon n°104) : elle interroge la
   * SCÈNE, pas l'état du sujet.
   */
  j.cas(
    'CP1 · « au repos déjà, la teinte verrouillée remplit sa boîte » (le verrou ne masquerait rien)',
    `taux repos ≥ ${TAUX_PAVE}`,
    `taux repos ${tauxR.toFixed(3)} sur bbox ${JSON.stringify(pR.bbox.verrou)}`,
    premisse && tauxR >= TAUX_PAVE,
    { contrePreuve: true },
  )

  /**
   * ── CP2 · LE DÉFAUT D'AVANT ── « pendant le glisser, la teinte s'étale ».
   * Mesurée VRAIE, elle EST le constat n°29 (a). Elle DOIT tomber.
   */
  j.cas(
    'CP2 · « pendant le glisser, la teinte verrouillée s’étale en pavé » (constat n°29 (a))',
    'couverture ≥ 2 × le repos',
    `repos ${pR.verrou} px · pendant ${pD.verrou} px · ×${rapport.toFixed(2)}`,
    premisse && rapport >= 2,
    { contrePreuve: true },
  )

  /* ═══════════════ SCÈNE 2 — LE RUBAN VIF, VERROUILLÉ ET TRANSLUCIDE ═══════════════
   *
   * LE SOUPÇON (relevé au code, pas encore mesuré, en marge du constat n°29).
   * `main.ts:15705` pose `blendMode = 'alpha-lock'` sur le ruban vif, et
   * `main.ts:15725`, vingt lignes plus bas dans le MÊME `pointerdown`, lui pose
   * un AlphaFilter dès que l'opacité de brosse est < 1. Or un filtre rend son
   * sujet dans une RenderTexture VIDE : `DST_ALPHA` y vaut 0, et le blend
   * `alpha-lock` (DST_ALPHA, 1−αs) y annule tout. Si c'est vrai, un trait tracé
   * sous Alpha Lock à opacité 0,5 est INVISIBLE tant qu'on le trace, et
   * n'apparaît qu'au lâcher, quand le champ de chunks le reprend — un trait qui
   * naît d'un coup sous la main.
   *
   * Ce cas ne prouve RIEN sur le correctif du mesh individuel (scène 1) : c'est
   * un TROISIÈME site, sur un objet différent (`liveMesh`, réutilisé pour toute
   * la session), et il est mesuré ici pour être décidé, pas corrigé au passage.
   */
  await recharger(page, { query: SEMIS })
  await pret(page)
  const B = await ajouterCalque(page)
  await activerCalque(page, B)
  await ouvrirCalques(page, false)

  await choisirOutil(page, 'pinceau')
  await reglerTaille(page, EPAISSEUR_TAG)
  for (const [x0, y0, x1, y1] of TAG) await tracer(page, cdp, segment(x0, y0, x1, y1, 24, 0.85))
  await menuCalque(page, B, 'Verrou alpha')
  await ouvrirCalques(page, false)
  const cq2 = (await calques(page)).find((l) => l.id === B)

  await choisirPastille(page, 4)
  const opa = await reglerOpacite(page, 0.5)
  await reglerTaille(page, EPAISSEUR_RUBAN)
  // Le fondu de naissance des barres court en ms RÉELLES : la référence se
  // prend APRÈS lui, sinon elle photographie un état qui bouge encore (n°47).
  await sleep(page, 400)
  await frame(page, 3)
  await poserReference(page, FEN)
  // ── contre-preuve d'instrument : la fenêtre INTACTE, comparée à sa propre
  // référence, doit rendre ~0. Si le compteur bruite ici, tout ce qui suit ment.
  const vierge = await pixelsChanges(page, FEN)

  const cheminV = segment(RUBAN[0], RUBAN[1], RUBAN[2], RUBAN[3], 40, 0.9)
  const geneV = await obstacle(page, cheminV)
  if (geneV !== null) throw new Error(`tracé vif masqué : ${geneV}`)
  await geste(cdp, cheminV, { type: 'pen', sansRelache: true })
  await frame(page, 4)
  await sleep(page, 400)
  await frame(page, 3)
  const vPendant = await pixelsChanges(page, FEN)

  const finV = cheminV[cheminV.length - 1]
  await relacher(cdp, finV[0], finV[1])
  await frame(page, 4)
  await sleep(page, 400)
  await frame(page, 3)
  const vApres = await pixelsChanges(page, FEN)
  const rubanV = (await traitsDeCalque(page, B)).find((s) => s.alock)
  D.vif = {
    opacite: opa,
    vierge: vierge.n,
    pendant: vPendant.n,
    apres: vApres.n,
    bboxPendant: vPendant.bbox,
    bboxApres: vApres.bbox,
  }

  const premisseV =
    erreursJS.length === 0 &&
    cq2?.alphaLock === true &&
    rubanV !== undefined &&
    opa <= 0.6 && // le curseur a VRAIMENT baissé l'opacité
    vierge.erreur === undefined &&
    vPendant.erreur === undefined &&
    vApres.erreur === undefined &&
    vApres.n > 500 // …et le trait EXISTE une fois lâché

  j.cas(
    'prémisse · un ruban VIF tracé sous Alpha Lock à opacité < 1, visible une fois lâché',
    'calque alphaLock, trait alock, opacité ≤ 0,6, > 500 px changés après le lâcher',
    `calque alphaLock ${cq2?.alphaLock} · trait ${rubanV?.id} (alock ${rubanV?.alock})` +
      ` · opacité ${opa} · vierge ${vierge.n} px · après ${vApres.n} px (bbox ${JSON.stringify(vApres.bbox)})`,
    premisseV,
  )

  /** ── 4 ── LE CAS MESURÉ. Le ruban doit se voir PENDANT qu'on le trace, pas
   * seulement au lâcher. Le seuil est lâche (la moitié) : ce n'est pas la
   * fidélité du rendu vif qu'on juge, c'est « existe-t-il à l'écran ». */
  const rapportV = vApres.n === 0 ? 0 : vPendant.n / vApres.n
  j.cas(
    '4 · un trait VIF sous Alpha Lock à opacité < 1 se voit PENDANT le tracé',
    'pixels changés pendant ≥ 0,5 × après le lâcher',
    `pendant ${vPendant.n} px (bbox ${JSON.stringify(vPendant.bbox)}) · après ${vApres.n} px · ×${rapportV.toFixed(2)}`,
    premisseV && rapportV >= 0.5,
  )

  /** ── CP3 · SABOTAGE DE L'INSTRUMENT ── « une fenêtre à laquelle on n'a pas
   * touché compte déjà autant de pixels changés que le ruban » : si c'était
   * vrai, le compteur bruiterait et le cas 4 serait sans contenu. Elle survit au
   * correctif — elle interroge le COMPTEUR, pas le sujet. */
  /* ── ISOLER LA CAUSE : le MÊME geste, à opacité 1 (donc sans AlphaFilter).
   * Sans ce cas, « le ruban vif verrouillé est invisible » ne dirait pas SI le
   * coupable est le filtre ou le blend `alpha-lock` lui-même sur `liveMesh` — et
   * un correctif se mesure, il ne se raisonne pas (leçon n°63). La référence est
   * REPRISE après le lâcher du premier ruban : le delta ne compte que le second.
   */
  const opa1 = await reglerOpacite(page, 1)
  await poserReference(page, FEN)
  const cheminO = segment(RUBAN[0], 310, RUBAN[2], 310, 40, 0.9)
  const geneO = await obstacle(page, cheminO)
  if (geneO !== null) throw new Error(`tracé vif opaque masqué : ${geneO}`)
  await geste(cdp, cheminO, { type: 'pen', sansRelache: true })
  await frame(page, 4)
  await sleep(page, 400)
  await frame(page, 3)
  const oPendant = await pixelsChanges(page, FEN)
  const finO = cheminO[cheminO.length - 1]
  await relacher(cdp, finO[0], finO[1])
  await frame(page, 4)
  await sleep(page, 400)
  await frame(page, 3)
  const oApres = await pixelsChanges(page, FEN)
  D.vifOpaque = { opacite: opa1, pendant: oPendant.n, apres: oApres.n }

  const rapportO = oApres.n === 0 ? 0 : oPendant.n / oApres.n
  j.cas(
    '5 · le MÊME geste à opacité 1 (sans AlphaFilter) se voit, lui, pendant le tracé',
    'pixels changés pendant ≥ 0,5 × après le lâcher',
    `opacité ${opa1} · pendant ${oPendant.n} px · après ${oApres.n} px · ×${rapportO.toFixed(2)}`,
    premisseV && oApres.n > 500 && rapportO >= 0.5,
  )

  j.cas(
    'CP3 · « la fenêtre intacte compte déjà autant de pixels changés que le ruban »',
    'vierge ≥ 0,5 × après',
    `vierge ${vierge.n} px · après ${vApres.n} px`,
    premisseV && vierge.n >= vApres.n * 0.5,
    { contrePreuve: true },
  )
} catch (e) {
  j.cas('exception', 'aucune', String(e && e.message ? e.message : e), false)
  console.error(e)
} finally {
  await fermer()
}

const b = j.bilan()
console.log(b.texte)
console.log('\nDONNÉES\n' + JSON.stringify(D, null, 1))
process.exitCode = b.code
