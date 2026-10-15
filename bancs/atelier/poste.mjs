/**
 * POSTE DE L'ATELIER — Claude peint EN ARTISTE sur un build servi à part.
 *
 * Décision de Reda (29/09) : il ne joue plus les gestes du pupitre ; Claude
 * peint une vraie scène avec tous les outils, corrige chaque bug bloquant et
 * reprend (mémoire `reda-atelier-claude-teste`, `docs/plan-v1-testeurs.md`).
 * Ce fichier est l'établi : il tient UN Chrome ouvert pendant toute la séance
 * et reçoit les commandes par HTTP local, une par requête.
 *
 * POURQUOI UN SERVEUR ET PAS UN SCRIPT. Un artiste regarde, pose un trait,
 * regarde encore. Un script d'un seul tenant peindrait à l'aveugle ; ici chaque
 * geste est une requête, et entre deux requêtes Claude lit une capture.
 *
 * TROIS CHOIX qui viennent de leçons payées :
 *  • PROFIL PERSISTANT (`.atelier/profil-chrome`) : le document vit dans
 *    l'IndexedDB de ce profil, la séance 2 reprend la toile de la séance 1, et
 *    l'autosave RÉEL est exercé (pas de `?seed=`, qui le coupe).
 *  • BUILD À PART (port 4180, `.atelier/dist`) : le serveur de dev recharge par
 *    HMR toute page ouverte à chaque édition de `src/` (constat A8).
 *  • GESTES PAR CDP, de confiance, `pointerType: 'pen'` et `force` portés
 *    jusqu'au code de dessin — la même voie que `harnais.mjs`.
 *
 * LE JOURNAL (`.atelier/journal-s<N>.jsonl`) consigne chaque commande qui
 * AGIT (geste, clic, touche, molette, api, fichier) : c'est le « parcours
 * artiste » rejouable. Les lectures (capture, état, eval) n'y vont pas.
 *
 * Lancer :  node bancs/atelier/poste.mjs        (headless, ne dérange pas Reda)
 *           ATELIER_VISIBLE=1 node bancs/atelier/poste.mjs   (« je veux regarder »)
 * Parler :  curl -s localhost:7402 -d '{"op":"etat"}'
 */

import { chromium } from 'playwright-core'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { bitsModif, outilCourant, refermerApresTuile, taperCarte } from '../harnais.mjs'
import { champHexCouleurs, choisirOutil, reglerTaille, reglerOpacite, verrouEpaisseur } from '../pilote.mjs'

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const RACINE = path.resolve(import.meta.dirname, '../..')
const PORT = +(process.env.ATELIER_PORT ?? 7402)
const URL = process.env.ATELIER_URL ?? 'http://localhost:4180/'
const SEANCE = process.env.ATELIER_SEANCE ?? '1'
const PROFIL = path.join(RACINE, '.atelier/profil-chrome')
const TL_DIR = path.join(RACINE, `.atelier/timelapse-s${SEANCE}`)
const TL_MS = +(process.env.ATELIER_TL_MS ?? 4000)
const JOURNAL = path.join(RACINE, `.atelier/journal-s${SEANCE}.jsonl`)
const W = +(process.env.ATELIER_W ?? 1320)
const H = +(process.env.ATELIER_H ?? 840)

fs.mkdirSync(TL_DIR, { recursive: true })

const contexte = await chromium.launchPersistentContext(PROFIL, {
  executablePath: CHROME,
  headless: process.env.ATELIER_VISIBLE !== '1',
  viewport: { width: W, height: H },
  // Un onglet d'arrière-plan gèle rAF (leçon n°21) : l'atelier ne doit jamais
  // peindre dans une fenêtre que Chrome croit cachée.
  args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'],
})
const page = contexte.pages()[0] ?? await contexte.newPage()

/** Ce que la page a dit de travers depuis la dernière lecture. */
const incidents = []
page.on('pageerror', (e) => incidents.push({ t: Date.now(), type: 'pageerror', texte: String(e) }))
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') incidents.push({ t: Date.now(), type: m.type(), texte: m.text() })
})
page.on('dialog', (d) => { incidents.push({ t: Date.now(), type: 'dialog', texte: d.message() }); d.dismiss().catch(() => {}) })

async function pret() {
  await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null && typeof window.encre === 'object',
    null, { timeout: 30000 })
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
}

await page.goto(URL, { waitUntil: 'load' })
await pret()
const cdp = await contexte.newCDPSession(page)

/* ───────────────────────── timelapse ───────────────────────── */

let numero = fs.readdirSync(TL_DIR).filter((f) => f.endsWith('.jpg')).length
let tlActif = true
let tlEnCours = false
setInterval(async () => {
  if (!tlActif || tlEnCours) return
  tlEnCours = true
  try {
    numero++
    await page.screenshot({ type: 'jpeg', quality: 78, path: path.join(TL_DIR, `f${String(numero).padStart(5, '0')}.jpg`) })
  } catch { numero-- } finally { tlEnCours = false }
}, TL_MS)

/* ───────────────────────── gestes ───────────────────────── */

const dormir = (ms) => new Promise((r) => setTimeout(r, ms))

/**
 * LA CINÉMATIQUE D'UNE MAIN (30/09, Reda : « accélère la cadence de tes traits, vitesse humaine »).
 *
 * Avant : un point tous les 2 px toutes les ~5 ms, soit 400 px/s CONSTANTS — trop lent, et une vitesse
 * constante est la signature d'un robot. Une main qui dessine : 800 à 2 500 px/s en moyenne, un profil en
 * CLOCHE (départ doux, accélération, freinage avant de lever — Flash & Hogan, « minimum jerk »), un
 * RALENTISSEMENT dans les courbes (loi des deux tiers de Lacquaniti : v ∝ κ^(−1/3)), et un stylet
 * échantillonné à cadence fixe (Apple Pencil 240 Hz, Wacom ~200 Hz) — donc des points SERRÉS aux bouts et
 * ESPACÉS au milieu, comme un vrai trait.
 *
 * Le tracé reçu n'est qu'un CHEMIN : on le rééchantillonne en temps. La pression donnée par point est
 * interpolée le long de l'abscisse curviligne. Rend `[{ x, y, p, t }]`, `t` en ms depuis le posé.
 */
function cinematique(pts, { vitesse, hz = 240, pression = 0.5 }) {
  const n = pts.length
  const P = (i) => (pts[i].length > 2 ? pts[i][2] : pression)
  const L = new Float64Array(n)
  for (let i = 1; i < n; i++) L[i] = L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
  const total = L[n - 1]
  if (n < 2 || total < 0.5) return pts.map((q, i) => ({ x: q[0], y: q[1], p: P(i), t: i * (1000 / hz) }))
  // Courbure discrète à chaque point (angle tourné / longueur moyenne des deux segments), lissée sur ±3.
  const kappa = new Float64Array(n)
  for (let i = 1; i + 1 < n; i++) {
    const ax = pts[i][0] - pts[i - 1][0], ay = pts[i][1] - pts[i - 1][1]
    const bx = pts[i + 1][0] - pts[i][0], by = pts[i + 1][1] - pts[i][1]
    const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by)
    if (la < 1e-6 || lb < 1e-6) continue
    const ang = Math.acos(Math.max(-1, Math.min(1, (ax * bx + ay * by) / (la * lb))))
    kappa[i] = ang / ((la + lb) / 2)
  }
  const kl = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    let s = 0, c = 0
    for (let j = Math.max(0, i - 3); j <= Math.min(n - 1, i + 3); j++) { s += kappa[j]; c++ }
    kl[i] = s / c
  }
  // Vitesse RELATIVE le long du chemin : cloche en espace (plancher 12 % aux bouts) ÷ facteur de courbure
  // (rayon de référence 40 px : un virage serré ralentit, une ligne droite file).
  const vrel = (i) => {
    const x = L[i] / total
    const cloche = 0.12 + 0.88 * Math.pow(Math.sin(Math.PI * x), 0.7)
    return cloche / Math.cbrt(1 + kl[i] * 40)
  }
  // Temps relatif cumulé (∫ ds / v), puis mise à l'échelle pour que la vitesse MOYENNE vaille `vitesse`.
  const T = new Float64Array(n)
  for (let i = 1; i < n; i++) T[i] = T[i - 1] + (L[i] - L[i - 1]) / ((vrel(i) + vrel(i - 1)) / 2)
  const duree = (total / vitesse) * 1000
  const k = duree / T[n - 1]
  const out = []
  const pas = 1000 / hz
  let j = 1
  for (let t = 0; t < duree; t += pas) {
    const tr = t / k
    while (j < n - 1 && T[j] < tr) j++
    const u = T[j] > T[j - 1] ? (tr - T[j - 1]) / (T[j] - T[j - 1]) : 1
    out.push({
      x: pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * u,
      y: pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * u,
      p: P(j - 1) + (P(j) - P(j - 1)) * u,
      t,
    })
  }
  out.push({ x: pts[n - 1][0], y: pts[n - 1][1], p: P(n - 1), t: duree })
  return out
}

/**
 * Un trait de stylet complet. `pts` = `[x, y]` ou `[x, y, p]` en px de viewport ;
 * `dt` = pause entre deux points (0 = aussi vite que CDP le permet, ~1 ms).
 * `vitesse` (px/s, 30/09) : le trait est joué à la CINÉMATIQUE D'UNE MAIN (cf. `cinematique`), points
 * horodatés à `hz` et envoyés à leur heure, en rafale — `dt` et `rafale` sont alors ignorés.
 */
async function geste({ pts, type = 'pen', pression = 0.5, modif = {}, dt = 0, sansRelache = false, tilt, rafale = false, vitesse, hz = 240 }) {
  const m = bitsModif(modif)
  const commun = { button: 'left', buttons: 1, clickCount: 1, pointerType: type, modifiers: m }
  if (tilt) { commun.tiltX = tilt[0]; commun.tiltY = tilt[1] }
  const p = (pt) => (pt.length > 2 ? pt[2] : pression)
  /**
   * HORODATAGE (A38) : chaque événement porte son heure PRÉVUE (`timestamp` CDP, en
   * secondes depuis l'époque), pas celle où CDP l'a acheminé — la saisie lisse
   * les traits par une constante de temps (`lisserPas`), et un horodatage
   * d'arrivée ferait dépendre le trait de la charge de la machine. Cinématique :
   * l'heure de l'échantillon ; sinon `dt`, ou 240 Hz quand `dt` est nul.
   */
  const T0 = Date.now() / 1000
  if (vitesse > 0 && pts.length > 1) {
    const ech = cinematique(pts, { vitesse, hz, pression })
    await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mousePressed', x: ech[0].x, y: ech[0].y, force: ech[0].p, timestamp: T0 })
    const t0 = performance.now()
    const envois = []
    for (let i = 1; i < ech.length; i++) {
      const attente = t0 + ech[i].t - performance.now()
      if (attente > 0.5) await dormir(attente)
      envois.push(cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseMoved', x: ech[i].x, y: ech[i].y, force: ech[i].p, timestamp: T0 + ech[i].t / 1000 }))
    }
    await Promise.all(envois)
    if (!sansRelache) {
      const d = ech[ech.length - 1]
      await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseReleased', buttons: 0, x: d.x, y: d.y, force: 0, timestamp: T0 + d.t / 1000 })
    }
    return
  }
  const pasS = (dt > 0 ? dt : 1000 / 240) / 1000
  await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mousePressed', x: pts[0][0], y: pts[0][1], force: p(pts[0]), timestamp: T0 })
  if (rafale) {
    // À LA VITESSE D'UNE MAIN (29/09, question de Reda « pourquoi tes traits sont lents ? ») : attendre
    // l'accusé de CHAQUE point cale le pilote sur UN point par image (16,6 ms mesurés) — un trait de 600
    // points durait 10 s. Ici les points partent à leur cadence `dt` SANS attendre leur accusé : Chrome les
    // regroupe par image comme ceux d'un stylet (événements coalescés), et c'est ce chemin-là qu'on éprouve.
    const envois = []
    for (let i = 1; i < pts.length; i++) {
      if (dt > 0) await dormir(dt)
      envois.push(cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseMoved', x: pts[i][0], y: pts[i][1], force: p(pts[i]), timestamp: T0 + i * pasS }))
    }
    await Promise.all(envois)
  } else for (let i = 1; i < pts.length; i++) {
    if (dt > 0) await dormir(dt)
    await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseMoved', x: pts[i][0], y: pts[i][1], force: p(pts[i]), timestamp: T0 + i * pasS })
  }
  if (!sansRelache) {
    const d = pts[pts.length - 1]
    await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseReleased', buttons: 0, x: d[0], y: d[1], force: 0, timestamp: T0 + (pts.length - 1) * pasS })
  }
}

/** Le premier élément DOM qui couvrirait le geste — un trait qui part sur un
 * popover ne dessine rien, et l'artiste doit le savoir. */
async function obstacle(pts) {
  const k = Math.min(pts.length, 10)
  const ech = []
  for (let i = 0; i < k; i++) ech.push(pts[Math.round((i * (pts.length - 1)) / Math.max(1, k - 1))])
  return page.evaluate((liste) => {
    for (const [x, y] of liste) {
      const el = document.elementFromPoint(x, y)
      if (el === null) return `(${x}, ${y}) hors fenêtre`
      if (el.tagName !== 'CANVAS') return `(${x}, ${y}) : ${el.tagName}${el.id ? '#' + el.id : ''}${el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : ''}`
    }
    return null
  }, ech.map(([x, y]) => [Math.round(x), Math.round(y)]))
}

const nbTraits = () => page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)

/* ───────────────────────── commandes ───────────────────────── */

const AGIT = new Set(['geste', 'gestes', 'clic', 'tap', 'touche', 'molette', 'api', 'fichier', 'saisir', 'taper', 'pw',
  'outil', 'brosse', 'taille', 'opacite', 'couleur', 'verrou'])

const visible = (sel) => page.evaluate((s) => {
  const el = document.querySelector(s)
  if (el === null) return false
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0
}, sel)

/** Une brosse de la bibliothèque, par son TITRE exact (`BRUSHES[kind].title`) —
 * par les vrais contrôles, comme la main : ouvrir, taper la tuile, refermer. */
async function brosse(titre) {
  for (let i = 0; i < 3 && !(await visible('#brosses')); i++) {
    await page.click('#btn-brosse')
    await dormir(140)
  }
  if (!(await visible('#brosses'))) throw new Error('la bibliothèque de brosses ne s’ouvre pas')
  const avant = await outilCourant(page)
  await taperCarte(page, titre, { timeout: 3000 })
  await dormir(100)
  // UI-2 : la tuile ACTIVE ouvre le Studio PLEIN ÉCRAN, qui couvrirait le
  // canvas des gestes suivants — `refermerApresTuile` le referme par Échap.
  const studio = await page.evaluate(() => document.getElementById('studio')?.classList.contains('ouvert') ?? false)
  if (studio || (await visible('#brosses'))) { await refermerApresTuile(page, avant); await dormir(120) }
  return page.evaluate(() => ({ tool: window.__encre.tools.tool, brosse: document.getElementById('btn-brosse').title }))
}

/** La couleur par le champ hexadécimal du sélecteur — Entrée applique. */
async function couleur(hex) {
  // L'hexadécimal vit dans l'onglet Valeur depuis le bloc 7 (Couleurs T3) :
  // `champHexCouleurs` y passe s'il le faut.
  const ouvert = () => page.evaluate(() => document.getElementById('palette').classList.contains('ouvert') || getComputedStyle(document.getElementById('couleur-fenetre')).display !== 'none')
  for (let i = 0; i < 2 && !(await ouvert()); i++) { await page.click('#btn-couleur'); await dormir(160) }
  const champ = await champHexCouleurs(page)
  if (champ === null) throw new Error('le champ hexadécimal ne s’affiche pas')
  await page.fill(champ, hex.replace('#', ''))
  await page.press(champ, 'Enter')
  await dormir(80)
  const lu = await page.evaluate(() => getComputedStyle(document.getElementById('pastille-couleur')).backgroundColor)
  await page.keyboard.press('Escape')
  await dormir(100)
  if (await visible(champ)) { await page.click('#btn-couleur'); await dormir(120) }
  return { couleur: lu, fermé: !(await visible(champ)) }
}

const ops = {
  async etat() {
    return page.evaluate(() => {
      const E = window.__encre
      const cam = E.camera ?? null
      return {
        outil: E.tools.tool,
        brosse: document.getElementById('btn-brosse').title,
        couleur: getComputedStyle(document.getElementById('pastille-couleur')).backgroundColor,
        traits: E.strokes.filter((s) => !s.deleted).length,
        zoom: cam ? cam.zoom : null,
        titre: document.title,
      }
    })
  },
  async eval({ js }) { return page.evaluate(`(async () => { ${js} })()`) },
  async api({ nom, entree }) { return page.evaluate(([n, e]) => window.encre.appeler(n, e), [nom, entree ?? {}]) },
  async geste(a) {
    const obs = await obstacle(a.pts)
    const avant = await nbTraits()
    await geste(a)
    await dormir(a.pause ?? 60)
    return { obstacle: obs, traits: await nbTraits(), avant }
  },
  async gestes({ liste, pause }) {
    const avant = await nbTraits()
    const obstacles = []
    for (const g of liste) {
      const o = await obstacle(g.pts)
      if (o !== null) obstacles.push(o)
      await geste(g)
      // Entre deux traits d'une main, le stylet se lève, voyage et se repose : 90 à 220 ms (30/09) ; un
      // `pause` explicite garde la main (0 = enchaîné, l'ancien comportement des gestes sans `vitesse`).
      const p = pause ?? (g.vitesse > 0 ? 90 + Math.random() * 130 : 30)
      if (p > 0) await dormir(p)
    }
    return { obstacles: obstacles.slice(0, 5), nObstacles: obstacles.length, traits: await nbTraits(), avant }
  },
  async clic({ sel, x, y, n = 1 }) {
    if (sel) await page.click(sel, { clickCount: n, timeout: 4000 })
    else await page.mouse.click(x, y, { clickCount: n })
    await dormir(120)
    return { ok: true }
  },
  async tap({ x, y, type = 'pen', modif = {} }) {
    await geste({ pts: [[x, y]], type, modif })
    await dormir(120)
    return { ok: true }
  },
  async touche({ k, n = 1 }) {
    for (let i = 0; i < n; i++) await page.keyboard.press(k)
    await dormir(100)
    return { ok: true }
  },
  async saisir({ sel, texte }) {
    await page.fill(sel, texte, { timeout: 4000 })
    await page.press(sel, 'Enter')
    await dormir(100)
    return { ok: true }
  },
  async molette({ x, y, dy = 0, dx = 0, n = 1, modif = {}, dt = 16 }) {
    for (let i = 0; i < n; i++) {
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: dx, deltaY: dy, modifiers: bitsModif(modif), pointerType: 'mouse' })
      await dormir(dt)
    }
    await dormir(250)
    return { ok: true }
  },
  async capture({ chemin, clip, qualite }) {
    const opts = { path: chemin, clip }
    if (chemin.endsWith('.jpg')) { opts.type = 'jpeg'; opts.quality = qualite ?? 85 }
    await page.screenshot(opts)
    return { chemin }
  },
  async taper({ texte }) { await page.keyboard.type(texte, { delay: 20 }); await dormir(80); return { ok: true } },
  /** Un bout de Playwright sur la page — pour un geste d'interface que les
   * autres commandes ne savent pas faire, sans redémarrer l'atelier. */
  async pw({ code }) {
    const f = new (Object.getPrototypeOf(async () => {}).constructor)('page', 'cdp', 'dormir', code)
    return f(page, cdp, dormir)
  },
  async outil({ nom }) { return { tool: await choisirOutil(page, nom) } },
  async brosse({ titre }) { return brosse(titre) },
  async taille({ px }) { return { taille: await reglerTaille(page, px) } },
  async opacite({ v }) { return { opacite: await reglerOpacite(page, v) } },
  async couleur({ hex }) { return couleur(hex) },
  async verrou({ on }) { return { verrou: await verrouEpaisseur(page, on) } },
  async fichier({ sel, chemin }) { await page.setInputFiles(sel, chemin); await dormir(300); return { ok: true } },
  async recharger() { await page.reload({ waitUntil: 'load' }); await pret(); return { ok: true, traits: await nbTraits() } },
  async incidents() { return incidents.splice(0) },
  async timelapse({ on }) { tlActif = !!on; return { tlActif, numero } },
  async fin() { setTimeout(async () => { await contexte.close(); process.exit(0) }, 50); return { ok: true, numero } },
}

http.createServer((req, res) => {
  let corps = ''
  req.on('data', (c) => { corps += c })
  req.on('end', async () => {
    let rendu
    try {
      const a = JSON.parse(corps || '{}')
      const f = ops[a.op]
      if (!f) throw new Error(`op inconnue : ${a.op} (connues : ${Object.keys(ops).join(', ')})`)
      const t0 = Date.now()
      const r = await f(a)
      if (AGIT.has(a.op)) fs.appendFileSync(JOURNAL, JSON.stringify({ t: t0, ...a }) + '\n')
      rendu = { ok: true, ms: Date.now() - t0, r }
    } catch (e) {
      rendu = { ok: false, erreur: String(e && e.message ? e.message : e) }
    }
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(JSON.stringify(rendu))
  })
}).listen(PORT, '127.0.0.1', () => console.log(`atelier prêt : ${URL} → http://127.0.0.1:${PORT} (timelapse ${TL_DIR})`))
