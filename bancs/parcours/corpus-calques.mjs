/**
 * CORPUS — famille « G. Calques » (G01 → G36, docs/corpus-bancs.md L415-457).
 *
 * Ce que ce fichier PROUVE : le panneau de calques, ses portes, ses vignettes,
 * ses modes de fusion, son glisser-déposer, le scrub à trois doigts et la
 * recompaction d'ordres — par les VRAIS contrôles (bouton, touche, clic droit,
 * menu, curseur du popover blend), et jamais par un drapeau basculé à la main.
 *
 * Ce qu'il NE PROUVE PAS : le ressenti (règle n°1), et tout ce qui dépend d'une
 * dalle tactile réelle (le scrub y est joué en événements CDP `Input.
 * dispatchTouchEvent` — de confiance, mais synthétiques).
 *
 * Les oracles : le DOCUMENT (`state().calques`, `strokes`, `ordreEmpreinte`)
 * pour tout ce qui est structure ; une composition RECALCULÉE EN JS depuis deux
 * aplats de couleur connue pour les modes de fusion ; les pixels du composite
 * (`extract.pixels` sur `app.stage`, moyenne de ZONE) pour ce qui se voit ; et
 * le canvas de la vignette lui-même pour la famille G06-G10.
 *
 * Quatre agents jouent en parallèle sur un MacBook Air 8 Go : toute assertion
 * de temps porte une marge ×2, et les gestes tiennent en ≤ 40 points.
 */

import { frame, geste, relacher, segment } from '../harnais.mjs'
import { choisirOutil, contour, etat, obstacle, reglerOpacite, reglerTaille, cliquerBarreSelection } from '../pilote.mjs'

export const ONGLET = 'corpus-calques'

const W = 1280
const H = 800

/* ═══════════════════════════ outillage commun ═══════════════════════════ */

const sleep = (page, ms) => page.waitForTimeout(ms)

/** L'ouverture du panneau, lue comme la voit l'utilisateur : le `display`
 * CALCULÉ (la règle vit sur `.ouvert`, jamais sur l'id nu — L89) + la classe. */
const etatPanneau = (page) =>
  page.evaluate(() => {
    const el = document.getElementById('calques')
    if (el === null) return { display: 'absent', classe: false }
    return { display: getComputedStyle(el).display, classe: el.classList.contains('ouvert') }
  })

const estOuvert = async (page) => (await etatPanneau(page)).display !== 'none'

/** Ouvre / referme par le VRAI bouton `#btn-calques`. */
async function panneau(page, veut) {
  for (let i = 0; i < 4 && (await estOuvert(page)) !== veut; i++) {
    await page.click('#btn-calques')
    await sleep(page, 160)
  }
  await frame(page, 2)
  if ((await estOuvert(page)) !== veut) {
    throw new Error(`le panneau Calques refuse de ${veut ? 's’ouvrir' : 'se fermer'}`)
  }
  return etatPanneau(page)
}

/** Le DOCUMENT des calques — jamais un compte de meshes (leçon n°48). */
const doc = (page) =>
  page.evaluate(() => {
    const st = window.__encre.state()
    return {
      calques: st.calques.map((l) => ({
        id: l.id,
        nom: l.name,
        visible: l.visible,
        opacity: l.opacity,
        blend: l.blend,
        alphaLock: l.alphaLock === true,
        locked: l.locked === true,
        rang: window.__encre.stack.orderIndex(l.id),
      })),
      actif: st.actif,
      composite: st.composite,
      nextOrder: st.nextOrder,
      plancherOrdre: st.plancherOrdre,
      mounted: st.mounted,
      selection: st.selection,
      soloId: window.__encre.stack.soloId ?? null,
      empreinte: window.__encre.ordreEmpreinte(),
      traits: window.__encre.strokes
        .filter((s) => !s.deleted)
        .map((s) => ({ id: s.id, order: s.order, layerId: s.layerId, erase: s.erase === true })),
    }
  })

const vivants = (d) => d.traits.filter((t) => !t.erase).map((t) => t.id)
const apresIds = (d) => d.traits.map((t) => t.id)

/** Le ＋ de l'entête (dernier bouton de `.entete`). Rend l'id du calque né. */
async function ajouterCalque(page) {
  await panneau(page, true)
  const avant = (await doc(page)).calques.map((l) => l.id)
  const pos = await page.evaluate(() => {
    const b = [...document.querySelectorAll('#calques .entete button')].find((x) => x.textContent.trim() === '＋')
    if (b === undefined || b.disabled) return null
    const r = b.getBoundingClientRect()
    return [r.x + r.width / 2, r.y + r.height / 2]
  })
  if (pos === null) throw new Error('le bouton ＋ est absent ou désactivé')
  await page.mouse.click(pos[0], pos[1])
  await sleep(page, 170)
  await frame(page, 2)
  const apres = (await doc(page)).calques.map((l) => l.id)
  const nes = apres.filter((id) => !avant.includes(id))
  if (nes.length !== 1) throw new Error(`＋ : ${nes.length} calque(s) né(s) au lieu d’un`)
  return nes[0]
}

/** Le sélecteur de la rangée d'un calque — `data-stack` est le RANG que le
 * panneau y écrit lui-même, jamais une position devinée. */
async function rangee(page, layerId) {
  await panneau(page, true)
  const idx = await page.evaluate((id) => window.__encre.stack.orderIndex(id), layerId)
  const sel = `#calques .rangée[data-stack="${idx}"]`
  if ((await page.$(sel)) === null) throw new Error(`rangée du calque ${layerId} introuvable (${sel})`)
  return sel
}

async function activerCalque(page, layerId) {
  await page.click(`${await rangee(page, layerId)} .nom`)
  await sleep(page, 140)
  await frame(page, 2)
  return (await doc(page)).actif
}

/** Clic droit sur une rangée, puis un item du menu par son libellé. */
async function menuCalque(page, layerId, libelle) {
  const sel = await rangee(page, layerId)
  await page.click(`${sel} .nom`, { button: 'right' })
  await sleep(page, 140)
  const pos = await page.evaluate((lib) => {
    const m = document.getElementById('calque-menu')
    if (m === null || m.style.display !== 'block') return { erreur: 'menu fermé' }
    const b = [...m.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith(lib))
    if (b === undefined) return { erreur: `item « ${lib} » absent` }
    if (b.disabled) return { erreur: `item « ${lib} » DÉSACTIVÉ`, desactive: true }
    const r = b.getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, texte: b.textContent.trim() }
  }, libelle)
  if (pos.erreur) {
    await page.keyboard.press('Escape')
    await sleep(page, 80)
    throw new Error(`menu calque : ${pos.erreur}`)
  }
  await page.mouse.click(pos.x, pos.y)
  await sleep(page, 180)
  await frame(page, 3)
  return pos.texte
}

/** Un trait posé par le vrai pipeline, avec sa garde de prémisse. */
async function tracer(page, cdp, pts, o = {}) {
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`le tracé ne va pas au canvas : ${gene}`)
  await geste(cdp, pts, { type: 'pen', ...o })
  await frame(page, 5)
}

/** Moyenne de ZONE du composite à l'écran (jamais un pixel isolé — L67). */
const zone = (page, x, y, w, h) =>
  page.evaluate(
    ([px, py, pw, ph]) => {
      const app = window.__encre.app
      const R = app.screen.constructor
      let o
      try {
        o = app.renderer.extract.pixels({ target: app.stage, frame: new R(px, py, pw, ph), resolution: 1 })
      } catch (e) {
        return { erreur: String(e) }
      }
      const d = o.pixels
      const n = d.length / 4
      // ⚠️ LE PAPIER N'EST PAS TOUJOURS TRANSPARENT DANS CETTE EXTRACTION, et
      // c'est un correctif payé d'un rouge : en mode DIRECT le fond du canvas
      // est la couleur d'effacement du renderer, absente du stage (le papier y
      // vaut (0,0,0,0)) ; dès que le composite s'arme (2 calques, une gomme, un
      // Alpha Lock), `compose()` peint la base DANS le stage et le même papier
      // devient opaque. Compter « alpha > 16 » mesurait donc le MODE DE
      // COMPOSITION, pas l'encre. On compte ce qui DIFFÈRE du papier.
      const bg = window.__encre.stack.background
      const pv = bg !== undefined && bg !== null && bg.visible !== false
      const m = pv ? /^#?([0-9a-f]{6})$/i.exec(String(bg.color).trim()) : null
      const q = m === null ? -1 : parseInt(m[1], 16)
      const pr = q < 0 ? -1 : (q >> 16) & 255
      const pg = q < 0 ? -1 : (q >> 8) & 255
      const pb = q < 0 ? -1 : q & 255
      let r = 0
      let g = 0
      let b = 0
      let a = 0
      let encre = 0
      for (let i = 0; i < d.length; i += 4) {
        r += d[i]
        g += d[i + 1]
        b += d[i + 2]
        a += d[i + 3]
        if (d[i + 3] <= 16) continue
        if (q >= 0 && Math.abs(d[i] - pr) + Math.abs(d[i + 1] - pg) + Math.abs(d[i + 2] - pb) <= 24) continue
        encre++
      }
      return { r: +(r / n).toFixed(2), g: +(g / n).toFixed(2), b: +(b / n).toFixed(2), a: +(a / n).toFixed(2), n, encre, papier: q < 0 ? null : [pr, pg, pb] }
    },
    [Math.round(x), Math.round(y), Math.round(w), Math.round(h)],
  )

/**
 * Moyenne de ZONE sur l'IMAGE EXPORTÉE (`exporter` + `exportPixel`), qui
 * contient le FOND du canvas — `extract.pixels` sur le stage ne le voit pas :
 * le fond est la couleur d'effacement du renderer, et le papier y vaut
 * (0,0,0,0). Sans cette porte, « le fond a changé » serait inmesurable.
 */
async function zoneExportee(page, x, y, w, h, pas = 5) {
  const t = await page.evaluate(() => window.__encre.exporter({ cadre: 'vue', taille: 1, fond: true, telecharger: false }))
  const k = await page.evaluate(() => {
    const d = window.__encre.exportTaille()
    return d !== null && d !== undefined && d.w ? d.w / window.innerWidth : 1
  })
  return page.evaluate(
    ([px, py, pw, ph, n, ech]) => {
      let r = 0
      let g = 0
      let b = 0
      let a = 0
      let c = 0
      for (let i = 0; i < n; i++) {
        for (let jj = 0; jj < n; jj++) {
          const sx = Math.round((px + (pw * (i + 0.5)) / n) * ech)
          const sy = Math.round((py + (ph * (jj + 0.5)) / n) * ech)
          const p = window.__encre.exportPixel(sx, sy)
          if (p === null || p === undefined) continue
          r += p[0]
          g += p[1]
          b += p[2]
          a += p[3]
          c++
        }
      }
      return c === 0 ? { erreur: 'aucun pixel lu' } : { r: +(r / c).toFixed(2), g: +(g / c).toFixed(2), b: +(b / c).toFixed(2), a: +(a / c).toFixed(2), n: c }
    },
    [x, y, w, h, pas, k],
  ).then((z) => ({ ...z, capture: t !== null && t !== undefined }))
}

/** La VIGNETTE d'un calque, lue sur son canvas de rangée (panneau ouvert). */
const vignette = (page, layerId) =>
  page.evaluate((id) => {
    const idx = window.__encre.stack.orderIndex(id)
    const row = document.querySelector(`#calques .rangée[data-stack="${idx}"]`)
    if (row === null) return { erreur: 'rangée absente' }
    const cv = row.querySelector('.vignette canvas')
    if (cv === null) return { erreur: 'canvas de vignette absent' }
    const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data
    let encre = 0
    let somme = 0
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] > 16) encre++
      somme = (somme * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7 + d[i + 3] * 11) % 1000000007
    }
    return { w: cv.width, h: cv.height, encre, total: d.length / 4, hash: somme }
  }, layerId)

/** Les DEUX fractions qui décident d'une capture, RECALCULÉES hors production
 * depuis les bornes de contenu du champ et l'écran — l'oracle du seuil. */
const fractionsVignette = (page, layerId) =>
  page.evaluate((id) => {
    const st = window.__encre
    const f = st.stack.fieldFor(id, 0)
    const b = f.contentBounds()
    if (b === null || b === undefined) return null
    const c = st.camera
    const [sx0, sy0, sx1, sy1] = c.worldRectToScreen(b.x0, b.y0, b.x1, b.y1)
    const w = st.app.renderer.screen.width
    const h = st.app.renderer.screen.height
    const bw = Math.max(sx1 - sx0, 1)
    const bh = Math.max(sy1 - sy0, 1)
    const ix = Math.max(0, Math.min(sx1, w) - Math.max(sx0, 0))
    const iy = Math.max(0, Math.min(sy1, h) - Math.max(sy0, 0))
    return { vis: +((ix * iy) / (bw * bh)).toFixed(3), ecran: +((ix * iy) / (w * h)).toFixed(3) }
  }, layerId)

/** Attend qu'une vignette soit CAPTURÉE (throttle 400 ms + garde 300 ms de
 * champ au calme) — de vraies millisecondes, jamais un compte de frames (L46). */
async function attendreVignette(page, layerId, msMax = 4000) {
  const t0 = Date.now()
  let v = await vignette(page, layerId)
  while (Date.now() - t0 < msMax && (v.erreur !== undefined || v.encre === 0)) {
    await sleep(page, 200)
    await frame(page, 2)
    v = await vignette(page, layerId)
  }
  return v
}

/** Épingle la caméra (L57) et la déplace : `x=tx`, `y=ty`, `zoom=tzoom`. */
const poserCamera = (page, o) =>
  page.evaluate((p) => {
    const c = window.__encre.camera
    if (p.dx !== undefined) {
      c.x += p.dx
      c.tx = c.x
    }
    if (p.dy !== undefined) {
      c.y += p.dy
      c.ty = c.y
    }
    if (p.zoom !== undefined) {
      c.zoom = p.zoom
      c.tzoom = p.zoom
    }
    c.dirty = true
    return { x: c.x, y: c.y, zoom: c.zoom }
  }, o)

/** Choisit une couleur par une PASTILLE réelle du panneau Couleur. */
async function choisirPastille(page, index) {
  const est = () => page.evaluate(() => document.getElementById('palette').classList.contains('ouvert'))
  for (let i = 0; i < 3 && !(await est()); i++) {
    await page.click('#btn-couleur')
    await sleep(page, 160)
  }
  if (!(await est())) throw new Error('le panneau Couleur ne s’ouvre pas')
  const info = await page.evaluate((k) => {
    let bs = [...document.querySelectorAll('#palette .pastilles button')]
    if (bs.length === 0) bs = [...document.querySelectorAll('.pastilles button')]
    const b = bs[k]
    if (b === undefined) return { erreur: `pastille ${k} absente (${bs.length} pastilles)` }
    const r = b.getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  }, index)
  if (info.erreur) throw new Error(info.erreur)
  await page.mouse.click(info.x, info.y)
  await sleep(page, 120)
  for (let i = 0; i < 3 && (await est()); i++) {
    await page.click('#btn-couleur')
    await sleep(page, 160)
  }
  await frame(page, 2)
  return true
}

/** Remplit un calque de la couleur courante, par le menu contextuel. Rend la
 * couleur EFFECTIVEMENT posée, lue sur le trait de remplissage né. */
async function remplir(page, layerId) {
  const avant = new Set((await doc(page)).traits.map((t) => t.id))
  await menuCalque(page, layerId, 'Remplir le calque')
  const nes = await page.evaluate(
    (liste) =>
      window.__encre.strokes
        .filter((s) => !s.deleted && !liste.includes(s.id))
        .map((s) => ({ id: s.id, color: s.color, layerId: s.layerId })),
    [...avant],
  )
  if (nes.length !== 1) throw new Error(`remplissage : ${nes.length} trait(s) né(s)`)
  return nes[0]
}

const hexRgb = (hex) => {
  const v = parseInt(String(hex).replace('#', ''), 16)
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255]
}

/* ─────────────────────────────── tactile ─────────────────────────────── */

async function tactileArmer(cdp) {
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
}

const tp = (pts) => pts.map((p, i) => ({ x: Math.round(p[0]), y: Math.round(p[1]), id: i + 1, force: 1 }))

const touchStart = (cdp, pts) => cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: tp(pts) })
const touchMove = (cdp, pts) => cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: tp(pts) })
const touchEnd = (cdp) => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })

/** Trois doigts en triangle autour d'un centroïde. */
const trois = (cx, cy) => [
  [cx - 55, cy - 18],
  [cx, cy + 22],
  [cx + 55, cy - 18],
]

/**
 * Un VA-ET-VIENT à trois doigts. `derive` ajoute une dérive PERPENDICULAIRE
 * (fraction de l'amplitude), `demiToursFautifs` en tourne un à 45°.
 */
async function scrubTroisDoigts(cdp, page, o = {}) {
  const { cx = 480, cy = 420, amp = 170, passes = 4, derive = 0, angle45 = -1, pas = 6, pause = 8 } = o
  await touchStart(cdp, trois(cx, cy))
  await sleep(page, 20)
  let sens = 1
  for (let k = 0; k < passes; k++) {
    for (let i = 1; i <= pas; i++) {
      const u = i / pas
      let dx = sens * amp * u
      let dy = derive * amp * Math.sin(u * Math.PI)
      if (k === angle45) {
        dy = sens * amp * u * 0.7
        dx = sens * amp * u * 0.7
      }
      await touchMove(cdp, trois(cx + (sens > 0 ? 0 : amp) + dx - (sens > 0 ? 0 : 0), cy + dy))
      await sleep(page, pause)
    }
    sens = -sens
  }
  await touchEnd(cdp)
  await frame(page, 4)
}

/* ═══════════════════════════ les 36 parcours ═══════════════════════════ */

export const PARCOURS = {
  /* ───────────────── G01-G02 — les portes du panneau ───────────────── */

  G01: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, j }) {
      const ferme = await etatPanneau(page)
      const okFerme = j.cas(
        'au chargement, le panneau Calques est FERMÉ',
        "display calculé « none », classe .ouvert absente",
        `display « ${ferme.display} » · classe ${ferme.classe}`,
        ferme.display === 'none' && ferme.classe === false,
      )
      const ouvert = await panneau(page, true)
      const okOuvert = j.cas(
        'et la MÊME sonde le voit ouvert quand il l’est',
        'display « flex »',
        `display « ${ouvert.display} » · classe ${ouvert.classe}`,
        ouvert.display !== 'none' && ouvert.classe === true,
      )
      const cp = j.cas(
        'contre-preuve — une sonde aveugle rendrait « none » sur le panneau OUVERT',
        'none',
        ouvert.display,
        ouvert.display === 'none',
        { contrePreuve: true },
      )
      await panneau(page, false)
      const refer = await etatPanneau(page)
      const okRefer = j.cas(
        'le sens de l’EXTINCTION (L83) — il se referme',
        'display « none »',
        `display « ${refer.display} »`,
        refer.display === 'none',
      )
      const ok = okFerme && okOuvert && cp && okRefer
      return { verdict: ok ? 'OK' : 'KO', preuve: `fermé « ${ferme.display} » → ouvert « ${ouvert.display} » → refermé « ${refer.display} »` }
    },
  },

  G02: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, j }) {
      // porte 1 : le bouton
      await page.click('#btn-calques')
      await sleep(page, 180)
      const b1 = await etatPanneau(page)
      await page.click('#btn-calques')
      await sleep(page, 180)
      const b2 = await etatPanneau(page)
      const okB = j.cas(
        'porte 1 — le bouton #btn-calques ouvre ET ferme',
        'flex puis none',
        `${b1.display} puis ${b2.display}`,
        b1.display !== 'none' && b2.display === 'none',
      )
      // porte 2 : la touche L
      await page.keyboard.press('l')
      await sleep(page, 180)
      const l1 = await etatPanneau(page)
      await page.keyboard.press('L')
      await sleep(page, 180)
      const l2 = await etatPanneau(page)
      const okL = j.cas(
        'porte 2 — la touche « l » ouvre, « L » ferme',
        'flex puis none',
        `${l1.display} puis ${l2.display}`,
        l1.display !== 'none' && l2.display === 'none',
      )
      // porte 3 : le secteur du QuickMenu (« ≡ Calques »), assigné par appui long
      let okQ = false
      let detailQ = ''
      try {
        await page.keyboard.press('q')
        await sleep(page, 200)
        const ouvertQ = await page.evaluate(() => document.getElementById('quickmenu').classList.contains('ouvert'))
        if (!ouvertQ) throw new Error('le QuickMenu ne s’ouvre pas (touche q)')
        const s = await page.evaluate(() => {
          const b = document.querySelectorAll('#quickmenu .qm-secteur')[0]
          const r = b.getBoundingClientRect()
          return [r.x + r.width / 2, r.y + r.height / 2]
        })
        await page.mouse.move(s[0], s[1])
        await page.mouse.down()
        await sleep(page, 700) // appui long : ouvre la liste de réassignation
        await page.mouse.up()
        await sleep(page, 150)
        const ouvertChoix = await page.evaluate(() => document.getElementById('qm-choix')?.classList.contains('ouvert') === true)
        if (!ouvertChoix) throw new Error('l’appui long n’ouvre pas la liste de réassignation')
        // `page.click` fait DÉFILER l'item dans la vue : la liste des 21 actions
        // déborde de la fenêtre (mesuré : y = 812 sur 800), et un clic aux
        // coordonnées brutes tombait à côté et refermait le menu.
        const selChoix = '#qm-choix button[data-action="panel-layers"]'
        if ((await page.$(selChoix)) === null) throw new Error('la liste de réassignation n’expose pas « ≡ Calques »')
        await page.click(selChoix)
        await sleep(page, 200)
        const assigne = await page.evaluate(() =>
          (document.querySelectorAll('#quickmenu .qm-secteur')[0].textContent ?? '').trim(),
        )
        if (!assigne.includes('Calques')) throw new Error(`le secteur n’a pas pris l’action (« ${assigne} »)`)
        const s2 = await page.evaluate(() => {
          const b = document.querySelectorAll('#quickmenu .qm-secteur')[0]
          const r = b.getBoundingClientRect()
          return [r.x + r.width / 2, r.y + r.height / 2]
        })
        await page.mouse.click(s2[0], s2[1])
        await sleep(page, 220)
        const q1 = await etatPanneau(page)
        await page.keyboard.press('q')
        await sleep(page, 180)
        const s3 = await page.evaluate(() => {
          const b = document.querySelectorAll('#quickmenu .qm-secteur')[0]
          const r = b.getBoundingClientRect()
          return [r.x + r.width / 2, r.y + r.height / 2]
        })
        await page.mouse.click(s3[0], s3[1])
        await sleep(page, 220)
        const q2 = await etatPanneau(page)
        detailQ = `${q1.display} puis ${q2.display}`
        okQ = q1.display !== 'none' && q2.display === 'none'
      } catch (e) {
        detailQ = `injouable : ${e.message}`
      }
      const okQcas = j.cas(
        'porte 3 — le secteur QuickMenu « ≡ Calques » ouvre ET ferme',
        'flex puis none',
        detailQ,
        okQ,
      )
      const cp = j.cas(
        'contre-preuve — la sonde ne lit PAS le `display` de l’id nu (L89)',
        'un id nu sans classe rendrait « flex » en permanence',
        `#calques sans .ouvert → ${(await etatPanneau(page)).display}`,
        (await etatPanneau(page)).display !== 'none',
        { contrePreuve: true },
      )
      const ok = okB && okL && okQcas && cp
      return { verdict: ok ? 'OK' : 'KO', preuve: `bouton ${okB ? 'OK' : 'KO'} · touche L ${okL ? 'OK' : 'KO'} · QuickMenu ${detailQ}` }
    },
  },

  /* ───────────────── G03-G05 — créer, supprimer, renommer ───────────────── */

  G03: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, j }) {
      await panneau(page, true)
      const av = await doc(page)
      const rangs = await page.evaluate(() => document.querySelectorAll('#calques .rangée[data-stack]').length)
      const neuf = await ajouterCalque(page)
      const ap = await doc(page)
      const rangs2 = await page.evaluate(() => document.querySelectorAll('#calques .rangée[data-stack]').length)
      const rec = ap.calques.find((l) => l.id === neuf)
      const ok1 = j.cas('+1 calque au document', `${av.calques.length + 1}`, `${ap.calques.length}`, ap.calques.length === av.calques.length + 1)
      const ok2 = j.cas('+1 rangée dans le panneau', `${rangs + 1}`, `${rangs2}`, rangs2 === rangs + 1)
      const ok3 = j.cas('le calque ACTIF est le nouveau', `${neuf}`, `${ap.actif}`, ap.actif === neuf)
      const rangAvantActif = av.calques.find((l) => l.id === av.actif)?.rang ?? -1
      const ok4 = j.cas(
        'orderIndex cohérent — il naît JUSTE AU-DESSUS de l’ancien actif',
        `rang ${rangAvantActif + 1}`,
        `rang ${rec?.rang}`,
        rec !== undefined && rec.rang === rangAvantActif + 1,
      )
      const ok5 = j.cas(
        'les rangs restent une permutation SANS trou',
        `0…${ap.calques.length - 1}`,
        JSON.stringify([...ap.calques.map((l) => l.rang)].sort((a, b) => a - b)),
        JSON.stringify([...ap.calques.map((l) => l.rang)].sort((a, b) => a - b)) ===
          JSON.stringify([...Array(ap.calques.length).keys()]),
      )
      const cp = j.cas(
        'contre-preuve — le calque né n’est PAS l’ancien actif',
        `actif ${av.actif}`,
        `né ${neuf}`,
        neuf === av.actif,
        { contrePreuve: true },
      )
      const ok = ok1 && ok2 && ok3 && ok4 && ok5 && cp
      return { verdict: ok ? 'OK' : 'KO', preuve: `${av.calques.length}→${ap.calques.length} calques, actif=${ap.actif} (né ${neuf}), rang ${rec?.rang}` }
    },
  },

  G04: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, j }) {
      await panneau(page, true)
      const d0 = await doc(page)
      // 1) comportement sur le DERNIER calque : l'item doit être désactivé
      let refusAnnonce = false
      let detail = ''
      if (d0.calques.length === 1) {
        const info = await page.evaluate(async () => {
          const row = document.querySelector('#calques .rangée[data-stack]')
          const r = row.getBoundingClientRect()
          return [r.x + 40, r.y + r.height / 2]
        })
        await page.mouse.click(info[0], info[1], { button: 'right' })
        await sleep(page, 150)
        const item = await page.evaluate(() => {
          const m = document.getElementById('calque-menu')
          const b = [...m.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith('Supprimer'))
          return { ouvert: m.style.display === 'block', desactive: b?.disabled === true, texte: b?.textContent }
        })
        await page.keyboard.press('Escape')
        await sleep(page, 100)
        refusAnnonce = item.ouvert && item.desactive
        detail = `menu ${item.ouvert ? 'ouvert' : 'fermé'}, « ${item.texte} » ${item.desactive ? 'DÉSACTIVÉ' : 'actif'}`
      }
      const ok1 = j.cas(
        'sur le DERNIER calque, « Supprimer » est refusé VISIBLEMENT (item désactivé)',
        'item présent et désactivé',
        detail,
        refusAnnonce,
      )
      // 2) le refus tient aussi au fond : la commande ne fait rien
      await page.evaluate(() => window.__encre.layerHooks.onDelete(window.__encre.state().actif))
      await sleep(page, 200)
      await frame(page, 2)
      const d1 = await doc(page)
      const ok2 = j.cas(
        'et la commande elle-même ne supprime rien (comportement UNIQUE)',
        '1 calque',
        `${d1.calques.length} calque(s)`,
        d1.calques.length === 1,
      )
      // 3) contre-preuve : à 2 calques, la même commande supprime
      await ajouterCalque(page)
      const d2 = await doc(page)
      await page.evaluate(() => window.__encre.layerHooks.onDelete(window.__encre.state().actif))
      await sleep(page, 220)
      await frame(page, 2)
      const d3 = await doc(page)
      const cp = j.cas(
        'contre-preuve — à 2 calques, « Supprimer » ne fait RIEN non plus',
        `${d2.calques.length} calques conservés`,
        `${d3.calques.length}`,
        d3.calques.length === d2.calques.length,
        { contrePreuve: true },
      )
      const ok = ok1 && ok2 && cp
      return {
        verdict: ok ? 'OK' : 'KO',
        preuve: `dernier calque : ${detail} ; onDelete inerte (1→${d1.calques.length}) ; à 2 calques ${d2.calques.length}→${d3.calques.length}`,
      }
    },
  },

  G05: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, j }) {
      await panneau(page, true)
      const d0 = await doc(page)
      const id = d0.actif
      const nomInitial = d0.calques.find((l) => l.id === id).nom
      // — chaîne VIDE —
      await menuCalque(page, id, 'Renommer')
      const champ = '#calques .rangée input[type="text"]'
      if ((await page.$(champ)) === null) throw new Error('le champ de renommage n’apparaît pas')
      await page.click(champ)
      await page.keyboard.press('Meta+a')
      await page.keyboard.press('Backspace')
      await page.keyboard.press('Enter')
      await sleep(page, 200)
      const dVide = await doc(page)
      const nomVide = dVide.calques.find((l) => l.id === id).nom
      const rangeeVide = await page.evaluate((k) => {
        const idx = window.__encre.stack.orderIndex(k)
        const el = document.querySelector(`#calques .rangée[data-stack="${idx}"] .nom`)
        return el === null ? null : el.textContent
      }, id)
      const ok1 = j.cas(
        'renommer en «» — le nom précédent est RESTAURÉ, jamais vide',
        `« ${nomInitial} »`,
        `document « ${nomVide} » · rangée « ${rangeeVide} »`,
        nomVide === nomInitial && typeof rangeeVide === 'string' && rangeeVide.trim().length > 0,
      )
      // — chaîne LONGUE (vraies frappes : c'est le seul chemin qui honore maxLength) —
      await menuCalque(page, id, 'Renommer')
      await page.click(champ)
      await page.keyboard.press('Meta+a')
      const long = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghij' // 36 caractères
      await page.type(champ, long, { delay: 4 })
      const valeurChamp = await page.evaluate((s) => document.querySelector(s).value, champ)
      await page.keyboard.press('Enter')
      await sleep(page, 200)
      const dLong = await doc(page)
      const nomLong = dLong.calques.find((l) => l.id === id).nom
      const ok2 = j.cas(
        'renommer en 36 caractères — TRONQUÉ à la borne du champ (maxLength 24)',
        '≤ 24 caractères',
        `champ ${valeurChamp.length} · document ${nomLong.length} (« ${nomLong} »)`,
        nomLong.length <= 24 && nomLong.length > 0,
      )
      const ok3 = j.cas(
        'aucune rangée sans étiquette après les deux gestes',
        'toutes les rangées portent un nom non vide',
        await page.evaluate(() =>
          JSON.stringify([...document.querySelectorAll('#calques .rangée[data-stack] .nom')].map((e) => e.textContent)),
        ),
        await page.evaluate(() =>
          [...document.querySelectorAll('#calques .rangée[data-stack] .nom')].every((e) => (e.textContent ?? '').trim().length > 0),
        ),
      )
      const cp = j.cas(
        'contre-preuve — la chaîne vide passerait telle quelle',
        'nom = «»',
        `nom = « ${nomVide} »`,
        nomVide === '',
        { contrePreuve: true },
      )
      const ok = ok1 && ok2 && ok3 && cp
      return { verdict: ok ? 'OK' : 'KO', preuve: `vide → « ${nomVide} » (initial « ${nomInitial} ») ; 36 car. → ${nomLong.length} car.` }
    },
  },

  /* ───────────────── G06-G10 — les vignettes ───────────────── */

  G06: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, cdp, j, capture }) {
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 30)
      await tracer(page, cdp, segment(320, 260, 720, 560, 28, 0.7))
      const d = await doc(page)
      const id = d.actif
      const vide = d.calques.find((l) => l.id !== id)?.id ?? null
      const okDoc = j.cas(
        'oracle DOCUMENT — le calque actif porte de l’encre',
        '≥ 1 trait vivant sur le calque',
        `${d.traits.filter((t) => t.layerId === id && !t.erase).length} trait(s)`,
        d.traits.filter((t) => t.layerId === id && !t.erase).length >= 1,
      )
      await panneau(page, true)
      const v = await attendreVignette(page, id)
      await capture('vignette')
      const okVig = j.cas(
        'la vignette d’un calque plein N’EST PAS blanche',
        '> 5 % de pixels encrés',
        `${v.encre}/${v.total} pixels (${((100 * v.encre) / Math.max(1, v.total)).toFixed(1)} %)`,
        v.erreur === undefined && v.encre > v.total * 0.05,
      )
      // contre-preuve : un calque VIDE rend une vignette vide
      const neuf = await ajouterCalque(page)
      await sleep(page, 900)
      await frame(page, 3)
      const vNeuf = await vignette(page, neuf)
      const cp = j.cas(
        'contre-preuve — un calque VIDE rendrait la même vignette encrée',
        `≈ ${v.encre} pixels encrés`,
        `${vNeuf.encre} pixels`,
        vNeuf.encre > v.total * 0.05,
        { contrePreuve: true },
      )
      void vide
      const ok = okDoc && okVig && cp
      return { verdict: ok ? 'OK' : 'KO', preuve: `plein : ${v.encre}/${v.total} px encrés ; calque vide né : ${vNeuf.encre} px` }
    },
  },

  G07: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, cdp, j }) {
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 30)
      await tracer(page, cdp, segment(300, 250, 700, 550, 28, 0.7))
      const id = (await doc(page)).actif
      await panneau(page, true)
      const avant = await attendreVignette(page, id)
      const okPre = j.cas('prémisse — la vignette est encrée AVANT le départ', '> 0 px', `${avant.encre} px`, avant.encre > 0)
      // caméra très loin, puis au repos : le contenu sort de la vue
      await poserCamera(page, { dx: 40000, dy: 40000 })
      await sleep(page, 1200)
      await frame(page, 4)
      const ecran = await zone(page, 60, 120, 700, 600)
      const apres = await vignette(page, id)
      const okGarde = j.cas(
        'contenu HORS VUE — la dernière BONNE vignette est CONSERVÉE',
        `hash ${avant.hash} · ${avant.encre} px`,
        `hash ${apres.hash} · ${apres.encre} px`,
        apres.encre === avant.encre && apres.hash === avant.hash,
      )
      const cp = j.cas(
        'contre-preuve — une capture CADRÉE SUR LA VUE rendrait du papier (L43)',
        'la vue contient autant d’encre que la vignette',
        `vue : ${ecran.encre} px non transparents sur ${ecran.n} ; vignette : ${apres.encre}`,
        ecran.encre > 0 && apres.encre > 0 && ecran.encre / ecran.n > 0.02,
        { contrePreuve: true },
      )
      const ok = okPre && okGarde && cp
      return {
        verdict: ok ? 'OK' : 'KO',
        preuve: `vignette ${avant.encre}px/hash ${avant.hash} → ${apres.encre}px/hash ${apres.hash} ; vue vidée (${ecran.encre}/${ecran.n})`,
      }
    },
  },

  G08: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, cdp, j }) {
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 28)
      // (a) trait qui remplit la largeur, PUIS zoom : son contenu déborde de
      // l'écran des deux côtés. Le geste, lui, reste DANS la fenêtre (un point
      // hors fenêtre n'est pas un geste, `obstacle` le refuse à juste titre).
      await tracer(page, cdp, segment(95, 400, 1250, 400, 34, 0.7))
      const idA = (await doc(page)).actif
      const z0 = await page.evaluate(() => window.__encre.camera.zoom)
      await poserCamera(page, { zoom: z0 * 1.8 })
      await sleep(page, 900)
      await frame(page, 4)
      await panneau(page, true)
      const fracA = await fractionsVignette(page, idA)
      const vA = await attendreVignette(page, idA)
      const okA = j.cas(
        'trait PLUS LARGE que l’écran — le seuil est ATTEIGNABLE, la vignette se remplit',
        'visFrac ≥ 0,35 OU screenFrac ≥ 0,25, et vignette encrée',
        `visFrac ${fracA?.vis} · screenFrac ${fracA?.ecran} · ${vA.encre} px`,
        fracA !== null && (fracA.vis >= 0.35 || fracA.ecran >= 0.25) && vA.encre > 0,
      )
      // (b) contenu SORTANT PAR LA DROITE (0,58 mesuré par Reda), sur un calque neuf
      await poserCamera(page, { zoom: z0 })
      await sleep(page, 500)
      const idB = await ajouterCalque(page)
      await panneau(page, false)
      await tracer(page, cdp, segment(95, 620, 1250, 620, 32, 0.7))
      const dec = await page.evaluate(() => 520 / window.__encre.camera.zoom)
      await poserCamera(page, { dx: dec })
      await sleep(page, 900)
      await frame(page, 4)
      await panneau(page, true)
      const fracB = await fractionsVignette(page, idB)
      const vB = await attendreVignette(page, idB)
      const okB = j.cas(
        'contenu SORTANT PAR LA DROITE — accepté lui aussi',
        'vignette encrée',
        `visFrac ${fracB?.vis} · screenFrac ${fracB?.ecran} · ${vB.encre} px`,
        vB.encre > 0,
      )
      const okSeuil = j.cas(
        'le seuil de 65 % qui rendait la vignette éternellement vierge est LEVÉ',
        'les deux ratios sont < 0,65 et pourtant acceptés',
        `${fracA?.vis} et ${fracB?.vis}`,
        fracA !== null && fracB !== null && fracA.vis < 0.65 && fracB.vis < 0.65 && vA.encre > 0 && vB.encre > 0,
      )
      // (c) LE REFUS TIENT ENCORE : contenu essentiellement HORS vue
      const idC = await ajouterCalque(page)
      await panneau(page, false)
      await poserCamera(page, { dx: -dec })
      await sleep(page, 500)
      await tracer(page, cdp, segment(200, 250, 420, 300, 20, 0.7))
      await panneau(page, true)
      const vC0 = await attendreVignette(page, idC)
      const decC = await page.evaluate(() => 1180 / window.__encre.camera.zoom)
      await poserCamera(page, { dx: decC })
      await sleep(page, 1400)
      await frame(page, 4)
      const fracC = await fractionsVignette(page, idC)
      const vC1 = await vignette(page, idC)
      const okC = j.cas(
        'et le REFUS de la leçon n°43 tient : contenu essentiellement hors vue → dernière bonne vignette gardée',
        `visFrac < 0,35 ET screenFrac < 0,25 · vignette inchangée (${vC0.encre} px)`,
        `visFrac ${fracC?.vis} · screenFrac ${fracC?.ecran} · ${vC1.encre} px, hash ${vC1.hash === vC0.hash ? 'identique' : 'CHANGÉ'}`,
        fracC !== null && fracC.vis < 0.35 && fracC.ecran < 0.25 && vC1.hash === vC0.hash,
      )
      const cp = j.cas(
        'contre-preuve — le seuil accepterait TOUT, même le contenu hors vue',
        'la vignette C change',
        `hash ${vC0.hash} → ${vC1.hash}`,
        vC1.hash !== vC0.hash,
        { contrePreuve: true },
      )
      const ok = okA && okB && okSeuil && okC && cp
      return {
        verdict: ok ? 'OK' : 'KO',
        preuve: `A visFrac ${fracA?.vis} → ${vA.encre} px ; B visFrac ${fracB?.vis} → ${vB.encre} px ; C (hors vue) visFrac ${fracC?.vis}/screenFrac ${fracC?.ecran} → vignette gardée`,
      }
    },
  },

  G09: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, cdp, j }) {
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 30)
      await tracer(page, cdp, segment(320, 280, 700, 540, 28, 0.7))
      const src = (await doc(page)).actif
      await panneau(page, true)
      const v0 = await attendreVignette(page, src)
      const okPre = j.cas('prémisse — le calque source a une vignette encrée', '> 0 px', `${v0.encre} px`, v0.encre > 0)
      // TROIS collages D'AFFILÉE, par la porte du panneau, sans laisser 300 ms
      // s'écouler entre eux : c'est le geste du cas (« coller 3 calques, lire
      // les 3 vignettes TOUT DE SUITE »).
      const nes = await page.evaluate((s) => {
        const av = window.__encre.stack.layers().map((l) => l.id)
        for (let k = 0; k < 3; k++) window.__encre.layerHooks.onDuplicate(s)
        return window.__encre.stack.layers().map((l) => l.id).filter((id) => !av.includes(id))
      }, src)
      const okNes = j.cas('prémisse — 3 calques collés', '3', `${nes.length}`, nes.length === 3)
      await frame(page, 2)
      const t0 = Date.now()
      const immediat = []
      for (const id of nes) immediat.push(await vignette(page, id))
      const dt = Date.now() - t0
      const okRefus = j.cas(
        'capture REFUSÉE tant que le champ bouge (< 300 ms depuis lastAddAt)',
        'aucune des 3 vignettes n’est encore capturée',
        `${immediat.map((v) => v.encre).join(', ')} px (lues en ${dt} ms)`,
        immediat.every((v) => v.encre === 0),
      )
      await sleep(page, 1600)
      await frame(page, 4)
      const tard = []
      for (const id of nes) tard.push(await attendreVignette(page, id, 4000))
      const okTard = j.cas(
        'le calque est resté SALE et la vignette arrive (jamais figée « planche vide », L54)',
        'les 3 vignettes encrées',
        `${tard.map((v) => v.encre).join(', ')} px`,
        tard.every((v) => v.encre > 0),
      )
      const cp = j.cas(
        'contre-preuve — sans la garde, l’immédiat serait DÉJÀ encré (et figé)',
        'les 3 immédiats > 0',
        `${immediat.map((v) => v.encre).join(', ')}`,
        immediat.every((v) => v.encre > 0),
        { contrePreuve: true },
      )
      const ok = okPre && okNes && okRefus && okTard && cp
      return {
        verdict: ok ? 'OK' : 'KO',
        preuve: `collage ×3 : immédiat ${immediat.map((v) => v.encre).join('/')} px (${dt} ms) → après repos ${tard.map((v) => v.encre).join('/')} px`,
      }
    },
  },

  G10: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, cdp, j }) {
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 30)
      await tracer(page, cdp, segment(300, 260, 680, 400, 26, 0.8))
      await tracer(page, cdp, segment(300, 500, 680, 640, 26, 0.8))
      const id = (await doc(page)).actif
      await panneau(page, true)
      const v0 = await attendreVignette(page, id)
      const okPre = j.cas('prémisse — vignette encrée (2 traits), caméra garée', '> 0 px', `${v0.encre} px`, v0.encre > 0)
      // ─ premier écrivain de `root.visible` : l'ŒIL ─
      const caseSel = `${await rangee(page, id)} input[type="checkbox"]`
      await page.click(caseSel)
      await sleep(page, 250)
      // le CONTENU change pendant que le calque est masqué (⌘Z retire le 2e
      // trait — dessiner y est refusé par l'app, l'annulation ne l'est pas) :
      // la capture est sautée, donc la dernière BONNE vignette reste telle quelle
      await page.keyboard.press('Meta+z')
      await sleep(page, 900)
      await frame(page, 4)
      await panneau(page, true)
      const dCache = await doc(page)
      const vCache = await vignette(page, id)
      const okCache = j.cas(
        'calque MASQUÉ — la dernière bonne vignette est gardée, jamais vidée ni mise à jour (L43)',
        `hash ${v0.hash} · ${v0.encre} px`,
        `visible=${dCache.calques.find((l) => l.id === id).visible} · hash ${vCache.hash} · ${vCache.encre} px`,
        dCache.calques.find((l) => l.id === id).visible === false && vCache.hash === v0.hash,
      )
      // ré-affichage : le mémo d'invariance est invalidé, la vignette CHANGE
      await page.click(caseSel)
      await sleep(page, 1500)
      await frame(page, 4)
      const vRevu = await attendreVignette(page, id)
      const okChange = j.cas(
        'ré-affichage — la vignette est RECAPTURÉE : elle montre le document ANNULÉ (L51a)',
        `hash ≠ ${v0.hash}, moins d’encre que ${v0.encre} px`,
        `hash ${vRevu.hash} · ${vRevu.encre} px`,
        vRevu.hash !== v0.hash && vRevu.encre > 0 && vRevu.encre < v0.encre,
      )
      // ─ second écrivain de `root.visible` : le SOLO ─
      const autre = await ajouterCalque(page)
      await menuCalque(page, autre, 'Solo')
      await sleep(page, 1200)
      await frame(page, 4)
      const dSolo = await doc(page)
      const vSolo = await vignette(page, id)
      const okSolo = j.cas(
        'SOLO sur un AUTRE calque — celui-ci devient invisible et garde sa vignette',
        `soloId ${autre} · hash ${vRevu.hash}`,
        `soloId ${dSolo.soloId} · hash ${vSolo.hash} · ${vSolo.encre} px`,
        dSolo.soloId === autre && vSolo.hash === vRevu.hash && vSolo.encre > 0,
      )
      await page.click('#calques .rangée .etat[data-etat="solo"]')
      await sleep(page, 1200)
      await frame(page, 4)
      const vSortie = await vignette(page, id)
      const okSortie = j.cas(
        'sortie du Solo — la vignette est toujours là et cohérente',
        `${vRevu.encre} px`,
        `${vSortie.encre} px`,
        vSortie.encre === vRevu.encre,
      )
      const cp = j.cas(
        'contre-preuve — un calque masqué rendrait une vignette VIDE',
        '0 px',
        `${vCache.encre} px`,
        vCache.encre === 0,
        { contrePreuve: true },
      )
      const ok = okPre && okCache && okChange && okSolo && okSortie && cp
      return {
        verdict: ok ? 'OK' : 'KO',
        preuve: `masqué (⌘Z sous le masque) : hash inchangé ${vCache.hash} ; ré-affiché : ${v0.encre}→${vRevu.encre} px, hash ${vRevu.hash} ; solo : gardée`,
        note: 'la vignette est cadrée CONTENU, donc invariante par pan/zoom : la preuve passe par un changement de DOCUMENT sous le masque (⌘Z), pas par un déplacement de caméra. Dessiner sur un calque masqué est refusé par l’app (toast).',
      }
    },
  },

  G11: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, cdp, j }) {
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 30)
      await tracer(page, cdp, segment(300, 300, 700, 500, 28, 0.8))
      const id = (await doc(page)).actif
      const mesure = () =>
        page.evaluate((k) => {
          const st = window.__encre
          const root = st.stack.fieldFor(k, 0).layer.parent
          const R = st.app.screen.constructor
          let o
          try {
            o = st.app.renderer.extract.pixels({
              target: root,
              frame: new R(0, 0, st.app.renderer.screen.width, st.app.renderer.screen.height),
              resolution: 1,
            })
          } catch (e) {
            return { erreur: String(e) }
          }
          let n = 0
          for (let i = 3; i < o.pixels.length; i += 4) if (o.pixels[i] > 16) n++
          return { encre: n, visible: root.visible, blend: root.blendMode }
        }, id)
      const a = await mesure()
      const okA = j.cas('extraction de la racine — encre présente', '> 200 px', `${a.encre} px`, a.encre > 200)
      await page.evaluate((k) => {
        window.__encre.stack.fieldFor(k, 0).layer.parent.visible = false
      }, id)
      await frame(page, 2)
      const b = await mesure()
      const okB = j.cas("l'extraction RESPECTE `root.visible`", '0 px', `${b.encre} px`, b.encre === 0)
      await page.evaluate((k) => {
        window.__encre.stack.fieldFor(k, 0).layer.parent.visible = true
      }, id)
      await frame(page, 2)
      const c = await mesure()
      const okC = j.cas('retour à visible — le compte revient au bit', `${a.encre} px`, `${c.encre} px`, c.encre === a.encre)
      // le blendMode, lui, est IGNORÉ par l'extraction
      await page.evaluate((k) => {
        window.__encre.stack.fieldFor(k, 0).layer.parent.blendMode = 'multiply'
      }, id)
      await frame(page, 2)
      const d = await mesure()
      await page.evaluate((k) => {
        window.__encre.stack.fieldFor(k, 0).layer.parent.blendMode = 'normal'
      }, id)
      const okD = j.cas(
        "l'extraction IGNORE le `blendMode` de la racine (L51b, L38)",
        `${a.encre} px, inchangé`,
        `blend « ${d.blend} » → ${d.encre} px`,
        d.encre === a.encre,
      )
      const cp = j.cas(
        'contre-preuve — les deux propriétés auraient le même sort',
        'visible et blendMode changent tous deux le compte',
        `visible : ${a.encre}→${b.encre} ; blend : ${a.encre}→${d.encre}`,
        b.encre !== a.encre && d.encre !== a.encre,
        { contrePreuve: true },
      )
      const ok = okA && okB && okC && okD && cp
      return { verdict: ok ? 'OK' : 'KO', preuve: `visible : ${a.encre} → 0 → ${c.encre} px ; blendMode multiply : ${d.encre} px (inchangé)` }
    },
  },

  G12: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, j, capture }) {
      // deux APLATS de couleur connue, sur deux calques
      await choisirPastille(page, 0)
      const bas = (await doc(page)).actif
      const fBas = await remplir(page, bas)
      const haut = await ajouterCalque(page)
      await choisirPastille(page, 3)
      const fHaut = await remplir(page, haut)
      const okPre = j.cas(
        'prémisse — deux aplats de couleur DISTINCTE, sur deux calques',
        'deux couleurs différentes',
        `bas ${fBas.color} · haut ${fHaut.color}`,
        fBas.color !== fHaut.color,
      )
      const Cb = hexRgb(fBas.color).map((v) => v / 255)
      const Cs = hexRgb(fHaut.color).map((v) => v / 255)
      const oracle = {
        normal: Cs,
        multiply: Cb.map((b, i) => b * Cs[i]),
        screen: Cb.map((b, i) => b + Cs[i] - b * Cs[i]),
        add: Cb.map((b, i) => Math.min(1, b + Cs[i])),
        overlay: Cb.map((b, i) => (b <= 0.5 ? 2 * b * Cs[i] : 1 - 2 * (1 - b) * (1 - Cs[i]))),
      }
      const modes = [
        ['normal', 'Normal'],
        ['multiply', 'Multiplier'],
        ['screen', 'Filtrer'],
        ['add', 'Ajouter'],
        ['overlay', 'Incrustation'],
      ]
      const mesures = {}
      const ecarts = {}
      for (const [clef] of modes) {
        await page.evaluate(
          ([id, m]) => {
            const rec = window.__encre.stack.layers().find((l) => l.id === id)
            window.__encre.layerHooks.onBlend(id, rec.blend, m)
          },
          [haut, clef],
        )
        await sleep(page, 200)
        await frame(page, 4)
        const z = await zone(page, 420, 320, 200, 160)
        mesures[clef] = [z.r, z.g, z.b]
        const att = oracle[clef].map((v) => Math.round(v * 255))
        ecarts[clef] = Math.max(...att.map((v, i) => Math.abs(v - mesures[clef][i])))
      }
      await capture('overlay')
      let tousBons = true
      for (const [clef, libelle] of modes) {
        const att = oracle[clef].map((v) => Math.round(v * 255))
        const bon = j.cas(
          `mode ${libelle} — oracle RECALCULÉ en JS depuis les deux aplats`,
          `rgb(${att.join(',')}) ± 14`,
          `rgb(${mesures[clef].map((v) => Math.round(v)).join(',')}) · écart max ${ecarts[clef].toFixed(1)}`,
          ecarts[clef] <= 14,
        )
        tousBons = tousBons && bon
      }
      const distincts = new Set(modes.map(([c]) => mesures[c].map((v) => Math.round(v)).join(','))).size
      const okDistincts = j.cas(
        'les cinq modes FONT quelque chose de DIFFÉRENT',
        '5 résultats distincts',
        `${distincts} distinct(s) : ${modes.map(([c]) => c + '=' + mesures[c].map((v) => Math.round(v)).join('/')).join(' · ')}`,
        distincts === 5,
      )
      const cp = j.cas(
        'contre-preuve — un mode qui ne changerait rien rendrait la couleur de Normal',
        'multiply = normal',
        `${mesures.multiply.join(',')} vs ${mesures.normal.join(',')}`,
        mesures.multiply.join(',') === mesures.normal.join(','),
        { contrePreuve: true },
      )
      const ok = okPre && tousBons && okDistincts && cp
      return {
        verdict: ok ? 'OK' : 'KO',
        preuve: `Cb ${fBas.color} · Cs ${fHaut.color} — écarts à l’oracle : ${modes.map(([c]) => c + ' ' + ecarts[c].toFixed(0)).join(', ')}`,
      }
    },
  },

  G13: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, j }) {
      await choisirPastille(page, 0)
      const bas = (await doc(page)).actif
      const fBas = await remplir(page, bas)
      const haut = await ajouterCalque(page)
      await choisirPastille(page, 3)
      const fHaut = await remplir(page, haut)
      const Cb = hexRgb(fBas.color)
      const Cs = hexRgb(fHaut.color)
      const regler = async (v) => {
        await page.evaluate(
          ([id, val]) => {
            const rec = window.__encre.stack.layers().find((l) => l.id === id)
            window.__encre.layerHooks.onOpacityCommit(id, rec.opacity, val)
          },
          [haut, v],
        )
        await sleep(page, 180)
        await frame(page, 4)
        const z = await zone(page, 420, 320, 200, 160)
        return [z.r, z.g, z.b]
      }
      const m100 = await regler(1)
      const m50 = await regler(0.5)
      const m0 = await regler(0.05)
      const m100b = await regler(1)
      const att50 = Cb.map((b, i) => Math.round(b + (Cs[i] - b) * 0.5))
      const att05 = Cb.map((b, i) => Math.round(b + (Cs[i] - b) * 0.05))
      const ok1 = j.cas('100 % — la couleur du calque du dessus', `rgb(${Cs.join(',')}) ± 10`, `rgb(${m100.map(Math.round).join(',')})`, Math.max(...Cs.map((v, i) => Math.abs(v - m100[i]))) <= 10)
      const ok2 = j.cas('50 % — mélange LINÉAIRE recalculé en JS', `rgb(${att50.join(',')}) ± 12`, `rgb(${m50.map(Math.round).join(',')})`, Math.max(...att50.map((v, i) => Math.abs(v - m50[i]))) <= 12)
      const ok3 = j.cas('5 % (le minimum du curseur) — quasiment la couleur du dessous', `rgb(${att05.join(',')}) ± 12`, `rgb(${m0.map(Math.round).join(',')})`, Math.max(...att05.map((v, i) => Math.abs(v - m0[i]))) <= 12)
      const ok4 = j.cas(
        'aller-retour 100 → 5 → 100 BIT-IDENTIQUE',
        `rgb(${m100.map(Math.round).join(',')})`,
        `rgb(${m100b.map(Math.round).join(',')})`,
        m100.join(',') === m100b.join(','),
      )
      const cp = j.cas(
        'contre-preuve — l’opacité ne changerait rien',
        '100 % et 5 % rendent la même couleur',
        `${m100.map(Math.round).join(',')} vs ${m0.map(Math.round).join(',')}`,
        m100.join(',') === m0.join(','),
        { contrePreuve: true },
      )
      const ok = ok1 && ok2 && ok3 && ok4 && cp
      return {
        verdict: ok ? 'OK' : 'KO',
        preuve: `Cb ${fBas.color} Cs ${fHaut.color} — 100 % ${m100.map(Math.round).join('/')} · 50 % ${m50.map(Math.round).join('/')} (oracle ${att50.join('/')}) · retour identique ${m100.join(',') === m100b.join(',')}`,
      }
    },
  },

  /* ───────────────── G14-G15 — Alpha Lock, Solo ───────────────── */

  G14: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, cdp, j, capture }) {
      await choisirPastille(page, 0)
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 40)
      await reglerOpacite(page, 1)
      // un trait ÉPAIS horizontal — la sonde vise un point PROUVÉ encré
      await tracer(page, cdp, segment(300, 400, 700, 400, 30, 0.9))
      const id = (await doc(page)).actif
      // l'image EXPORTÉE : elle contient TOUJOURS le papier, donc « rien ne
      // s'est déposé » se lit pareil en mode direct et en composite (l'Alpha
      // Lock arme justement le composite, ce qui change le stage sans rien
      // changer à ce que Reda voit).
      const surEncre = await zoneExportee(page, 480, 392, 40, 16)
      const aCote = await zoneExportee(page, 480, 300, 40, 16)
      const okPre = j.cas(
        'prémisse — un point PROUVÉ encré et un point PROUVÉ vierge (jamais le milieu géométrique, L44b)',
        'zone encrée ≠ zone vierge',
        `encre rgb(${[surEncre.r, surEncre.g, surEncre.b].map(Math.round).join(',')}) · papier rgb(${[aCote.r, aCote.g, aCote.b].map(Math.round).join(',')})`,
        Math.abs(surEncre.r - aCote.r) + Math.abs(surEncre.g - aCote.g) + Math.abs(surEncre.b - aCote.b) > 40,
      )
      // Alpha Lock par le menu contextuel, puis un trait VERTICAL de couleur
      // différente qui croise l'existant ET déborde très au-dessus
      await menuCalque(page, id, 'Verrou alpha')
      const dLock = await doc(page)
      const okArme = j.cas(
        'Alpha Lock armé sur le calque (et sa pastille α existe)',
        'alphaLock = true',
        `${dLock.calques.find((l) => l.id === id).alphaLock}`,
        dLock.calques.find((l) => l.id === id).alphaLock === true,
      )
      await choisirPastille(page, 3)
      await panneau(page, false)
      await tracer(page, cdp, segment(500, 250, 500, 550, 30, 0.9))
      await capture('alpha-lock')
      const apresEncre = await zoneExportee(page, 480, 392, 40, 16)
      const apresCote = await zoneExportee(page, 480, 300, 40, 16)
      const bougeSurEncre =
        Math.abs(apresEncre.r - surEncre.r) + Math.abs(apresEncre.g - surEncre.g) + Math.abs(apresEncre.b - surEncre.b)
      const bougeACote =
        Math.abs(apresCote.r - aCote.r) + Math.abs(apresCote.g - aCote.g) + Math.abs(apresCote.b - aCote.b)
      const ok1 = j.cas(
        'l’encre se dépose SUR l’encre sous-jacente',
        'la zone encrée change de couleur (> 40)',
        `Δ = ${bougeSurEncre.toFixed(1)}`,
        bougeSurEncre > 40,
      )
      const ok2 = j.cas(
        'et RIEN ne se dépose à côté',
        'la zone vierge ne bouge pas (Δ ≤ 6)',
        `Δ = ${bougeACote.toFixed(1)}`,
        bougeACote <= 6,
      )
      const cp = j.cas(
        'contre-preuve — sans Alpha Lock, la zone à côté aurait changé elle aussi',
        'Δ à côté > 40',
        `${bougeACote.toFixed(1)}`,
        bougeACote > 40,
        { contrePreuve: true },
      )
      const ok = okPre && okArme && ok1 && ok2 && cp
      return { verdict: ok ? 'OK' : 'KO', preuve: `sur encre Δ=${bougeSurEncre.toFixed(0)} · à côté Δ=${bougeACote.toFixed(0)}` }
    },
  },

  G15: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, cdp, j }) {
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 34)
      await tracer(page, cdp, segment(280, 300, 680, 300, 26, 0.9))
      const bas = (await doc(page)).actif
      const haut = await ajouterCalque(page)
      await panneau(page, false)
      await tracer(page, cdp, segment(280, 520, 680, 520, 26, 0.9))
      const zBasAvant = await zone(page, 400, 288, 120, 26)
      const zHautAvant = await zone(page, 400, 508, 120, 26)
      const okPre = j.cas(
        'prémisse — les DEUX traits sont à l’écran, sur deux calques',
        'deux zones encrées',
        `bas ${zBasAvant.encre}/${zBasAvant.n} · haut ${zHautAvant.encre}/${zHautAvant.n}`,
        zBasAvant.encre > 0 && zHautAvant.encre > 0,
      )
      await menuCalque(page, haut, 'Solo')
      await sleep(page, 250)
      await frame(page, 4)
      const dSolo = await doc(page)
      const indic = await page.evaluate(() => ({
        chip: (() => {
          const c = document.querySelector('#calques .entete .solo-chip')
          return c === null ? 'absente' : getComputedStyle(c).display
        })(),
        mini: document.querySelectorAll('#calques .rangée .etat[data-etat="solo"]').length,
      }))
      const zBasSolo = await zone(page, 400, 288, 120, 26)
      const zHautSolo = await zone(page, 400, 508, 120, 26)
      const okIndic = j.cas(
        'Solo actif — il y a un INDICATEUR et une SORTIE (règle UX de Reda)',
        'mot « Solo » sous le nom de la rangée + « Solo — sortir » dans l’entête',
        `soloId ${dSolo.soloId} · chip ${indic.chip} · ${indic.mini} mot(s) « Solo »`,
        dSolo.soloId === haut && indic.mini >= 1 && indic.chip !== 'none' && indic.chip !== 'absente',
      )
      const okRendu = j.cas(
        'AU RENDU — l’autre calque disparaît, celui en Solo reste',
        'zone du bas vidée, zone du haut intacte',
        `bas ${zBasAvant.encre}→${zBasSolo.encre} · haut ${zHautAvant.encre}→${zHautSolo.encre}`,
        zBasSolo.encre < zBasAvant.encre * 0.2 && zHautSolo.encre > zHautAvant.encre * 0.8,
      )
      // la sortie : le mot « Solo » de la rangée (Calques T1 ; la pastille « S » avant)
      await page.click('#calques .rangée .etat[data-etat="solo"]')
      await sleep(page, 250)
      await frame(page, 4)
      const dSortie = await doc(page)
      const zBasSortie = await zone(page, 400, 288, 120, 26)
      const okSortie = j.cas(
        'la SORTIE marche, et dans les deux sens au rendu (L83)',
        'soloId null et la zone du bas revient',
        `soloId ${dSortie.soloId} · bas ${zBasSortie.encre}`,
        dSortie.soloId === null && zBasSortie.encre > zBasAvant.encre * 0.8,
      )
      const cp = j.cas(
        'contre-preuve — le Solo n’éteindrait rien',
        'la zone du bas reste encrée sous Solo',
        `${zBasSolo.encre} px`,
        zBasSolo.encre > zBasAvant.encre * 0.8,
        { contrePreuve: true },
      )
      void bas
      const ok = okPre && okIndic && okRendu && okSortie && cp
      return {
        verdict: ok ? 'OK' : 'KO',
        preuve: `solo ${haut} : bas ${zBasAvant.encre}→${zBasSolo.encre}→${zBasSortie.encre} px, chip « ${indic.chip} », ${indic.mini} mot(s) « Solo »`,
      }
    },
  },

  /* ───────────────── G16-G20 — fusion, ordre, glisser ───────────────── */

  G16: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, cdp, j }) {
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 34)
      await tracer(page, cdp, segment(280, 300, 680, 300, 26, 0.9))
      const bas = (await doc(page)).actif
      const haut = await ajouterCalque(page)
      await panneau(page, false)
      await tracer(page, cdp, segment(280, 460, 680, 460, 26, 0.9))
      // une GOMME sur le calque du haut. ⚠️ Dans ce build la gomme pixel est
      // DESTRUCTIVE (mesuré : `gomme()` rend `coupes: 1`, le trait est remplacé
      // par deux morceaux) — il n'y a donc AUCUN trait `erase` à compter. Ce qui
      // doit survivre à la fusion, c'est le TROU, et il se mesure au pixel.
      await choisirOutil(page, 'gomme')
      await reglerTaille(page, 30)
      const nAvantGomme = vivants(await doc(page)).length
      await tracer(page, cdp, segment(520, 430, 520, 490, 12, 0.9))
      const avant = await doc(page)
      const zA = await zone(page, 300, 288, 340, 26)
      const zB = await zone(page, 300, 448, 340, 26)
      const zTrou = await zone(page, 512, 452, 16, 18)
      const zPlein = await zone(page, 340, 452, 16, 18)
      const gommes = avant.traits.filter((t) => t.erase).length
      const morceaux = vivants(avant).length - nAvantGomme
      const okPre = j.cas(
        'prémisse — deux calques encrés, un TROU creusé par la gomme (destructive : 2 morceaux)',
        '2 calques, +1 morceau, trou ≪ plein',
        `${avant.calques.length} calques · ${gommes} trait(s) erase · ${morceaux} morceau(x) de plus · trou ${zTrou.encre}/${zTrou.n} px vs plein ${zPlein.encre}/${zPlein.n}`,
        avant.calques.length === 2 && morceaux >= 1 && zPlein.encre > zPlein.n * 0.8 && zTrou.encre < zPlein.encre * 0.3,
      )
      const ordreAvant = avant.empreinte
      await menuCalque(page, haut, 'Fusionner vers le bas')
      const apres = await doc(page)
      const zA2 = await zone(page, 300, 288, 340, 26)
      const zB2 = await zone(page, 300, 448, 340, 26)
      const ok1 = j.cas('un calque de moins', `${avant.calques.length - 1}`, `${apres.calques.length}`, apres.calques.length === avant.calques.length - 1)
      const ok2 = j.cas(
        'encre CONSERVÉE au pixel (moyenne de zone, les deux traits)',
        `A ${zA.encre} px, B ${zB.encre} px`,
        `A ${zA2.encre} px, B ${zB2.encre} px`,
        Math.abs(zA2.encre - zA.encre) <= zA.n * 0.02 && Math.abs(zB2.encre - zB.encre) <= zB.n * 0.02,
      )
      const zTrou2 = await zone(page, 512, 452, 16, 18)
      const zPlein2 = await zone(page, 340, 452, 16, 18)
      const ok3 = j.cas(
        'le TROU de la gomme est CONSERVÉ par la fusion, et le plein aussi (D18)',
        `trou ${zTrou.encre} px · plein ${zPlein.encre} px, inchangés`,
        `trou ${zTrou2.encre} px · plein ${zPlein2.encre} px`,
        zTrou2.encre === zTrou.encre && zPlein2.encre === zPlein.encre,
      )
      const relAvant = ordreAvant.filter((id) => apres.empreinte.includes(id))
      const relApres = apres.empreinte.filter((id) => ordreAvant.includes(id))
      const ok4 = j.cas(
        'ordre RELATIF des traits survivants préservé',
        relAvant.join(','),
        relApres.join(','),
        relAvant.join(',') === relApres.join(','),
      )
      const cp = j.cas(
        'contre-preuve — la fusion aurait perdu de l’encre',
        'zone A vidée',
        `${zA2.encre} px`,
        zA2.encre < zA.encre * 0.5,
        { contrePreuve: true },
      )
      void bas
      const ok = okPre && ok1 && ok2 && ok3 && ok4 && cp
      return {
        verdict: ok ? 'OK' : 'KO',
        preuve: `2→${apres.calques.length} calques ; encre A ${zA.encre}→${zA2.encre}, B ${zB.encre}→${zB2.encre} ; trou ${zTrou.encre}→${zTrou2.encre} px ; ordre relatif préservé`,
      }
    },
  },

  G17: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, cdp, j }) {
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 30)
      await tracer(page, cdp, segment(300, 300, 660, 300, 24, 0.9))
      const bas = (await doc(page)).actif
      const haut = await ajouterCalque(page)
      await panneau(page, false)
      await tracer(page, cdp, segment(300, 450, 660, 450, 24, 0.9))
      const d2 = await doc(page)
      const okPre = j.cas('prémisse — 2 calques, le composite est ARMÉ', 'composite = true', `${d2.composite} (${d2.calques.length} calques)`, d2.composite === true)
      await menuCalque(page, haut, 'Fusionner vers le bas')
      const d1 = await doc(page)
      const ok1 = j.cas(
        'fusion jusqu’à UN calque — bascule composite → DIRECT détectée',
        'composite = false, 1 calque',
        `${d1.composite} (${d1.calques.length} calque)`,
        d1.calques.length === 1 && d1.composite === false,
      )
      // toute fonction qui exige le render target plein écran force son mode
      // (L52, L63). ⚠️ Ce n'est PAS la gomme dans ce build : mesuré, la gomme
      // pixel y est DESTRUCTIVE (elle coupe le trait, `eraseEver` reste faux).
      // L'Alpha Lock, lui, est lu dans le balayage des scènes de `syncMode`.
      await menuCalque(page, (await doc(page)).actif, 'Verrou alpha')
      await sleep(page, 250)
      await frame(page, 3)
      const dG = await doc(page)
      const ok2 = j.cas(
        'une fonction qui exige le render target (Alpha Lock) force le composite même à 1 calque (L52, L63)',
        'composite = true',
        `${dG.composite} (${dG.calques.length} calque, alphaLock ${dG.calques[0].alphaLock})`,
        dG.composite === true && dG.calques[0].alphaLock === true,
      )
      const cp = j.cas(
        'contre-preuve — `composite` serait figé et ne dirait rien',
        'la même valeur dans les trois états',
        `${d2.composite} / ${d1.composite} / ${dG.composite}`,
        d2.composite === d1.composite && d1.composite === dG.composite,
        { contrePreuve: true },
      )
      void bas
      const ok = okPre && ok1 && ok2 && cp
      return { verdict: ok ? 'OK' : 'KO', preuve: `2 calques composite=${d2.composite} → 1 calque composite=${d1.composite} → +Alpha Lock composite=${dG.composite}` }
    },
  },

  G18: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, cdp, j }) {
      await panneau(page, true)
      await ajouterCalque(page)
      await ajouterCalque(page)
      const avant = await doc(page)
      const okPre = j.cas('prémisse — 3 calques', '3', `${avant.calques.length}`, avant.calques.length === 3)
      const ordreAvant = avant.calques.slice().sort((a, b) => a.rang - b.rang).map((l) => l.id)
      // la rangée du HAUT de pile (rang 2) descend en rang 0
      const boite = await page.evaluate(() => {
        const out = {}
        for (const el of document.querySelectorAll('#calques .rangée[data-stack]')) {
          const r = el.getBoundingClientRect()
          out[el.dataset.stack] = { x: r.x + r.width / 2, y: r.y + r.height / 2, h: r.height }
        }
        return out
      })
      const src = boite['2']
      const dst = boite['0']
      if (src === undefined || dst === undefined) throw new Error('rangées 0 et 2 introuvables')
      await page.mouse.move(src.x, src.y)
      await page.mouse.down()
      const pas = 10
      for (let i = 1; i <= pas; i++) {
        await page.mouse.move(src.x, src.y + ((dst.y + 6 - src.y) * i) / pas)
        await sleep(page, 16)
      }
      const pendant = await page.evaluate(() => ({
        ghost: document.querySelectorAll('#calques .drag-ghost').length,
        gap: document.querySelectorAll('#calques .drop-gap').length,
      }))
      await page.mouse.up()
      await sleep(page, 250)
      await frame(page, 3)
      const apres = await doc(page)
      const ordreApres = apres.calques.slice().sort((a, b) => a.rang - b.rang).map((l) => l.id)
      const attendu = [ordreAvant[2], ordreAvant[0], ordreAvant[1]]
      const net = await page.evaluate(() => ({
        ghost: document.querySelectorAll('#calques .drag-ghost').length,
        gap: document.querySelectorAll('#calques .drop-gap').length,
        glisse: document.querySelectorAll('#calques .glisse').length,
      }))
      const ok1 = j.cas('un seul fantôme, un seul espace pendant le glisser', '1 fantôme · ≤ 1 espace', `${pendant.ghost} · ${pendant.gap}`, pendant.ghost === 1 && pendant.gap <= 1)
      const ok2 = j.cas(
        'la rangée du haut arrive en position 1 (rang 0) — le fantôme n’a pas décalé la cible',
        JSON.stringify(attendu),
        JSON.stringify(ordreApres),
        JSON.stringify(ordreApres) === JSON.stringify(attendu),
      )
      const ok3 = j.cas('rien ne reste à l’écran après le lâcher', '0 · 0 · 0', `${net.ghost} · ${net.gap} · ${net.glisse}`, net.ghost === 0 && net.gap === 0 && net.glisse === 0)
      const ok4 = j.cas(
        'l’empilement RENDU suit (ordreEmpreinte suit le rang, pas l’id)',
        'empreinte cohérente avec les nouveaux rangs',
        JSON.stringify(apres.empreinte),
        JSON.stringify(apres.empreinte) === JSON.stringify(avant.empreinte.slice().sort((a, b) => {
          const ra = apres.traits.find((t) => t.id === a)
          const rb = apres.traits.find((t) => t.id === b)
          const la = apres.calques.find((l) => l.id === ra?.layerId)?.rang ?? 0
          const lb = apres.calques.find((l) => l.id === rb?.layerId)?.rang ?? 0
          return la - lb || (ra?.order ?? 0) - (rb?.order ?? 0)
        })),
      )
      const cp = j.cas(
        'contre-preuve — le glisser n’aurait rien réordonné',
        JSON.stringify(ordreAvant),
        JSON.stringify(ordreApres),
        JSON.stringify(ordreApres) === JSON.stringify(ordreAvant),
        { contrePreuve: true },
      )
      const ok = okPre && ok1 && ok2 && ok3 && ok4 && cp
      return { verdict: ok ? 'OK' : 'KO', preuve: `${JSON.stringify(ordreAvant)} → ${JSON.stringify(ordreApres)} (attendu ${JSON.stringify(attendu)}), résidus ${net.ghost}/${net.gap}/${net.glisse}` }
    },
  },

  G19: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, cdp, j }) {
      await tactileArmer(cdp)
      await panneau(page, true)
      await ajouterCalque(page)
      await ajouterCalque(page)
      const avant = await doc(page)
      const ordreAvant = avant.calques.slice().sort((a, b) => a.rang - b.rang).map((l) => l.id)
      const boite = await page.evaluate(() => {
        const out = {}
        for (const el of document.querySelectorAll('#calques .rangée[data-stack]')) {
          const r = el.getBoundingClientRect()
          out[el.dataset.stack] = { x: r.x + r.width / 2, y: r.y + r.height / 2 }
        }
        return out
      })
      const a = boite['0']
      const b = boite['2']
      if (a === undefined || b === undefined) throw new Error('rangées introuvables')
      // premier glisser (souris), laissé EN COURS
      await page.mouse.move(a.x, a.y)
      await page.mouse.down()
      await page.mouse.move(a.x, a.y - 26)
      await sleep(page, 30)
      const apres1 = await page.evaluate(() => ({
        ghost: document.querySelectorAll('#calques .drag-ghost').length,
        gap: document.querySelectorAll('#calques .drop-gap').length,
      }))
      // second glisser (tactile) SIMULTANÉ sur une autre rangée
      let tactileOk = true
      try {
        await touchStart(cdp, [[b.x, b.y]])
        await sleep(page, 30)
        await touchMove(cdp, [[b.x, b.y + 30]])
        await sleep(page, 30)
      } catch (e) {
        tactileOk = false
        j.note(`tactile refusé : ${e.message}`)
      }
      const pendant = await page.evaluate(() => ({
        ghost: document.querySelectorAll('#calques .drag-ghost').length,
        gap: document.querySelectorAll('#calques .drop-gap').length,
      }))
      const okGaps = j.cas(
        'DEUX glissers armés — jamais plus d’UN espace de dépôt à l’écran (clearGaps, L55)',
        '≤ 1 .drop-gap et ≤ 1 .drag-ghost',
        `avant le 2e : ${apres1.ghost}/${apres1.gap} · pendant les deux : ${pendant.ghost}/${pendant.gap}`,
        pendant.gap <= 1 && pendant.ghost <= 1,
      )
      if (tactileOk) await touchEnd(cdp)
      await page.mouse.up()
      await sleep(page, 300)
      await frame(page, 3)
      const net = await page.evaluate(() => ({
        ghost: document.querySelectorAll('#calques .drag-ghost').length,
        gap: document.querySelectorAll('#calques .drop-gap').length,
        glisse: document.querySelectorAll('#calques .glisse').length,
        rangees: document.querySelectorAll('#calques .rangée[data-stack]').length,
      }))
      const apres = await doc(page)
      const ordreApres = apres.calques.slice().sort((x, y) => x.rang - y.rang).map((l) => l.id)
      const okNet = j.cas(
        'après les deux lâchers — aucun résidu, aucune rangée fantôme',
        '0 fantôme · 0 espace · 0 dimmée · 3 rangées',
        `${net.ghost} · ${net.gap} · ${net.glisse} · ${net.rangees}`,
        net.ghost === 0 && net.gap === 0 && net.glisse === 0 && net.rangees === 3,
      )
      const okOrdre = j.cas(
        'la pile reste une permutation des mêmes calques (aucun perdu, aucun dupliqué)',
        `{${ordreAvant.join(',')}}`,
        `{${ordreApres.join(',')}}`,
        new Set(ordreApres).size === 3 && ordreApres.every((id) => ordreAvant.includes(id)),
      )
      const cp = j.cas(
        'contre-preuve — deux glissers laisseraient DEUX espaces (le drop serait mal ciblé)',
        '≥ 2 .drop-gap',
        `${pendant.gap}`,
        pendant.gap >= 2,
        { contrePreuve: true },
      )
      const ok = okGaps && okNet && okOrdre && cp
      return {
        verdict: ok ? 'OK' : 'KO',
        preuve: `2 glissers (souris + tactile${tactileOk ? '' : ' REFUSÉ'}) : gaps ${apres1.gap}→${pendant.gap} · résidus ${net.ghost}/${net.gap}/${net.glisse} · ordre ${JSON.stringify(ordreApres)}`,
      }
    },
  },

  G20: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, j }) {
      await panneau(page, true)
      await ajouterCalque(page)
      await ajouterCalque(page)
      const boite = await page.evaluate(() => {
        const r = document.getElementById('calques').getBoundingClientRect()
        return { x: r.x, y: r.y, w: r.width, h: r.height }
      })
      const ordre = () => page.evaluate(() => window.__encre.layers.layers().map((l) => l.id))
      const residus = () =>
        page.evaluate(() => ({
          ghost: document.querySelectorAll('#calques .drag-ghost').length,
          gap: document.querySelectorAll('#calques .drop-gap').length,
          glisse: document.querySelectorAll('#calques .glisse').length,
          rangees: document.querySelectorAll('#calques .rangée[data-stack]').length,
        }))
      /** Y du MILIEU de la rangée du BAS de pile (data-stack="0") : une cible
       * qui, si elle était honorée, réordonnerait pour de bon. */
      const yBas = await page.evaluate(() => {
        const r = document.querySelector('#calques .rangée[data-stack="0"]').getBoundingClientRect()
        return r.top + r.height / 2
      })
      /** Glisse la rangée du HAUT de pile jusqu'à (cx, cy) et lâche là. Le
       * chemin commence par un CROCHET vertical de 20 px DANS le panneau : sans
       * lui, `rowdrag` n'arme rien (seuil `|Δy| > 6`) et le geste n'est pas un
       * glisser mais un clic — la variante « sortie latérale » du premier jeu
       * gardait le Y de départ et tombait dans ce piège, son OK ne prouvait
       * donc rien (fantôme mesuré : 0). Rend ce qu'il y avait SOUS LE POINTEUR
       * au lâcher — la preuve que le geste finissait bien HORS du panneau, et
       * non « à côté de ce que je crois ». */
      const glisserVers = async (cx, cy, retour = null) => {
        const src = await page.evaluate(() => {
          const el = document.querySelector('#calques .rangée[data-stack="2"]')
          const r = el.getBoundingClientRect()
          return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
        })
        await page.mouse.move(src.x, src.y)
        await page.mouse.down()
        for (let i = 1; i <= 4; i++) {
          await page.mouse.move(src.x, src.y + (20 * i) / 4)
          await sleep(page, 14)
        }
        const armeDans = await residus()
        for (let i = 1; i <= 12; i++) {
          await page.mouse.move(src.x + ((cx - src.x) * i) / 12, src.y + 20 + ((cy - src.y - 20) * i) / 12)
          await sleep(page, 14)
        }
        const arme = await residus()
        const sous = await page.evaluate(
          ([x, y]) => {
            const el = document.elementFromPoint(x, y)
            if (el === null) return 'hors fenêtre'
            return el.tagName + (el.id ? '#' + el.id : '') + (el.closest('#calques') === null ? '' : ' DANS #calques')
          },
          [cx, cy],
        )
        // Variante « aller-retour » : on RENTRE dans la liste avant de lâcher —
        // le pointillé doit revenir et le dépôt se faire (garde de non-vacuité).
        let rentre = null
        if (retour !== null) {
          for (let i = 1; i <= 8; i++) {
            await page.mouse.move(cx + ((retour.x - cx) * i) / 8, cy + ((retour.y - cy) * i) / 8)
            await sleep(page, 14)
          }
          rentre = await residus()
        }
        await page.mouse.up()
        await sleep(page, 320)
        await frame(page, 3)
        return { armeDans, arme, sous, rentre, net: await residus(), y: cy }
      }
      // — variante A : sortie LATÉRALE, à la hauteur de la rangée du BAS —
      const avA = await ordre()
      const A = await glisserVers(120, yBas)
      const apA = await ordre()
      const okArme = j.cas(
        'prémisse — le glisser est ARMÉ dans le panneau, et l’est encore dehors',
        '1 fantôme dedans · 1 fantôme dehors',
        `${A.armeDans.ghost} · ${A.arme.ghost}`,
        A.armeDans.ghost === 1 && A.arme.ghost === 1,
      )
      const okSorti = j.cas(
        'prémisse — le lâcher a bien lieu HORS du panneau, latéralement',
        'l’élément sous le pointeur n’est pas dans #calques',
        `« ${A.sous} » (panneau x ${Math.round(boite.x)}…${Math.round(boite.x + boite.w)}, y ${Math.round(boite.y)}…${Math.round(boite.y + boite.h)} · lâcher x 120 y ${Math.round(A.y)})`,
        !A.sous.includes('DANS #calques'),
      )
      const okA = j.cas(
        'sortie LATÉRALE (à la hauteur du bas de pile) — aucun réordre',
        JSON.stringify(avA),
        JSON.stringify(apA),
        JSON.stringify(apA) === JSON.stringify(avA),
      )
      const okNetA = j.cas(
        'et rien ne reste à l’écran',
        '0 fantôme · 0 espace · 0 dimmée · 3 rangées',
        `${A.net.ghost} · ${A.net.gap} · ${A.net.glisse} · ${A.net.rangees}`,
        A.net.ghost === 0 && A.net.gap === 0 && A.net.glisse === 0 && A.net.rangees === 3,
      )
      // — variante B : sortie latérale ET SOUS le panneau (le vrai « dehors ») —
      const avB = await ordre()
      const B = await glisserVers(120, Math.min(795, boite.y + boite.h + 300))
      const apB = await ordre()
      const okSortiB = j.cas(
        'prémisse — le second lâcher est lui aussi hors du panneau, et SOUS lui',
        `y > ${Math.round(boite.y + boite.h)} · fantôme armé`,
        `y ${Math.round(B.y)} · fantôme ${B.arme.ghost} · sous le pointeur « ${B.sous} »`,
        B.y > boite.y + boite.h && B.arme.ghost === 1 && !B.sous.includes('DANS #calques'),
      )
      const okB = j.cas(
        'sortie SOUS le panneau — aucun réordre non plus',
        JSON.stringify(avB),
        JSON.stringify(apB),
        JSON.stringify(apB) === JSON.stringify(avB),
      )
      const okNetB = j.cas(
        'et rien ne reste à l’écran',
        '0 fantôme · 0 espace · 0 dimmée · 3 rangées',
        `${B.net.ghost} · ${B.net.gap} · ${B.net.glisse} · ${B.net.rangees}`,
        B.net.ghost === 0 && B.net.gap === 0 && B.net.glisse === 0 && B.net.rangees === 3,
      )
      const okPointille = j.cas(
        'le pointillé de cible s’efface dès qu’on sort (les deux sorties)',
        '0 espace dehors · 1 dedans',
        `dehors ${A.arme.gap} et ${B.arme.gap} · dedans ${A.armeDans.gap} et ${B.armeDans.gap}`,
        A.arme.gap === 0 && B.arme.gap === 0 && A.armeDans.gap === 1 && B.armeDans.gap === 1,
      )
      // — variante C : SOUS le panneau mais À L'APLOMB de la liste — la sortie
      // que le seul Y ne distingue pas d'un dépôt en bas de pile, et que les
      // variantes A/B ne prouvent pas (elles sortent AUSSI latéralement).
      const avC = await ordre()
      const C = await glisserVers(boite.x + boite.w / 2, Math.min(795, boite.y + boite.h + 300))
      const apC = await ordre()
      const okSortiC = j.cas(
        'prémisse — le troisième lâcher est SOUS le panneau, à l’aplomb de la liste',
        `x dans [${Math.round(boite.x)}…${Math.round(boite.x + boite.w)}] · y > ${Math.round(boite.y + boite.h)} · hors #calques`,
        `x ${Math.round(boite.x + boite.w / 2)} · y ${Math.round(C.y)} · sous le pointeur « ${C.sous} »`,
        C.y > boite.y + boite.h && C.arme.ghost === 1 && !C.sous.includes('DANS #calques'),
      )
      const okC = j.cas(
        'sortie SOUS le panneau À L’APLOMB de la liste — aucun réordre',
        JSON.stringify(avC),
        JSON.stringify(apC),
        JSON.stringify(apC) === JSON.stringify(avC),
      )
      // — variante D : sortir PUIS RENTRER — le pointillé revient et le dépôt
      // se fait (sans elle, une garde qui annulerait TOUT passerait A/B/C).
      const avD = await ordre()
      const D = await glisserVers(120, yBas, { x: boite.x + boite.w / 2, y: yBas })
      const apD = await ordre()
      const okRentre = j.cas(
        'le pointillé REVIENT quand on rentre dans la liste',
        '0 espace dehors → 1 espace rentré',
        `${D.arme.gap} → ${D.rentre === null ? 'n/a' : D.rentre.gap}`,
        D.arme.gap === 0 && D.rentre !== null && D.rentre.gap === 1,
      )
      const okD = j.cas(
        'garde de non-vacuité — sorti puis RENTRÉ, le lâcher dépose bien',
        `ordre différent de ${JSON.stringify(avD)}`,
        JSON.stringify(apD),
        JSON.stringify(apD) !== JSON.stringify(avD) && new Set(apD).size === 3,
      )
      const okNetD = j.cas(
        'et rien ne reste à l’écran après ce dépôt',
        '0 fantôme · 0 espace · 0 dimmée · 3 rangées',
        `${D.net.ghost} · ${D.net.gap} · ${D.net.glisse} · ${D.net.rangees}`,
        D.net.ghost === 0 && D.net.gap === 0 && D.net.glisse === 0 && D.net.rangees === 3,
      )
      const okCalques = j.cas('aucun calque perdu', '3', `${(await doc(page)).calques.length}`, (await doc(page)).calques.length === 3)
      const cp = j.cas(
        'contre-preuve — le glisser n’était pas armé (rien à déposer, verdict sans objet)',
        '0 fantôme au moment du lâcher',
        `${A.arme.ghost} puis ${B.arme.ghost}`,
        A.arme.ghost === 0 && B.arme.ghost === 0,
        { contrePreuve: true },
      )
      const ok =
        okArme && okSorti && okA && okNetA && okSortiB && okB && okNetB &&
        okPointille && okSortiC && okC && okRentre && okD && okNetD && okCalques && cp
      return {
        verdict: ok ? 'OK' : 'KO',
        preuve: `latéral (x 120, y ${Math.round(A.y)}) ${JSON.stringify(avA)}→${JSON.stringify(apA)} · sous le panneau (y ${Math.round(B.y)}) ${JSON.stringify(avB)}→${JSON.stringify(apB)} · à l’aplomb (y ${Math.round(C.y)}) ${JSON.stringify(avC)}→${JSON.stringify(apC)} · sorti puis rentré ${JSON.stringify(avD)}→${JSON.stringify(apD)} · résidus 0`,
        note: 'un lâcher hors du rectangle de la liste (± 6 px) annule : rien n’est déposé, le pointillé s’efface en sortant et revient en rentrant. Non couvert : stylet et multi-touch, et le lâcher hors de la LISTE mais dans le panneau (entête, boutons), qui annule lui aussi.',
      }
    },
  },

  /* ───────────────── G21-G23 — menu, sélection, verrou ───────────────── */

  G21: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, j }) {
      await panneau(page, true)
      const lire = () =>
        page.evaluate(() => {
          const m = document.getElementById('calque-menu')
          return { style: m === null ? 'absent' : m.style.display, calcule: m === null ? 'absent' : getComputedStyle(m).display }
        })
      const ferme0 = await lire()
      const okFerme = j.cas('au départ, #calque-menu est FERMÉ (le fermé d’abord, L83)', 'display none', `${ferme0.style} / ${ferme0.calcule}`, ferme0.calcule === 'none')
      await page.click('#calques .rangée[data-stack] .nom', { button: 'right' })
      await sleep(page, 160)
      const ouvert = await lire()
      const items = await page.evaluate(() => [...document.querySelectorAll('#calque-menu button')].map((b) => b.textContent.trim()))
      const okOuvre = j.cas('clic droit — il s’ouvre', 'display block', `${ouvert.calcule} · ${items.length} items`, ouvert.calcule === 'block' && items.length > 3)
      await page.keyboard.press('Escape')
      await sleep(page, 160)
      const apEchap = await lire()
      const panneauApresEchap = await etatPanneau(page)
      const okEchap = j.cas('Échap le referme', 'display none', apEchap.calcule, apEchap.calcule === 'none')
      j.note(`Échap referme aussi le PANNEAU (display « ${panneauApresEchap.display} ») — il faut le rouvrir pour la suite`)
      await panneau(page, true)
      await page.click('#calques .rangée[data-stack] .nom', { button: 'right' })
      await sleep(page, 160)
      await page.mouse.click(200, 700)
      await sleep(page, 200)
      const apClic = await lire()
      const okClic = j.cas('un clic DEHORS le referme aussi', 'display none', apClic.calcule, apClic.calcule === 'none')
      const cp = j.cas(
        'contre-preuve — le menu serait affiché en permanence',
        'display block au repos',
        ferme0.calcule,
        ferme0.calcule === 'block',
        { contrePreuve: true },
      )
      const ok = okFerme && okOuvre && okEchap && okClic && cp
      return { verdict: ok ? 'OK' : 'KO', preuve: `fermé ${ferme0.calcule} → ouvert ${ouvert.calcule} (${items.length} items) → Échap ${apEchap.calcule} → clic dehors ${apClic.calcule}` }
    },
  },

  G22: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, cdp, j }) {
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 16)
      const nSemis = vivants(await doc(page)).length
      for (let k = 0; k < 5; k++) {
        await tracer(page, cdp, segment(320, 300 + k * 40, 640, 300 + k * 40, 14, 0.8))
      }
      const d0 = await doc(page)
      const okPre = j.cas(
        'prémisse — 5 traits POSÉS (le semis de ?seed=1 en compte un de plus, hors zone)',
        `${nSemis} + 5`,
        `${vivants(d0).length}`,
        vivants(d0).length === nSemis + 5,
      )
      await choisirOutil(page, 'lasso')
      const poly = contour(
        [
          [280, 260],
          [700, 260],
          [700, 500],
          [280, 500],
          [280, 260],
        ],
        8,
      )
      const gene = await obstacle(page, poly)
      if (gene !== null) throw new Error(`le lasso ne va pas au canvas : ${gene}`)
      await geste(cdp, poly, { type: 'pen' })
      await frame(page, 4)
      const dSel = await doc(page)
      const okSel = j.cas('prémisse — 5 traits sélectionnés', '5', `${dSel.selection}`, dSel.selection === 5)
      const id = dSel.calques.find((l) => l.id === d0.actif)?.id ?? d0.actif
      // masquer LEUR calque, sélection vivante
      await page.evaluate((k) => window.__encre.layerHooks.onToggleVisible(k), id)
      await sleep(page, 300)
      await frame(page, 4)
      const dCache = await doc(page)
      const stable = []
      for (let k = 0; k < 3; k++) {
        await frame(page, 3)
        stable.push((await doc(page)).selection)
      }
      const okAnnonce = j.cas(
        'la sélection est COHÉRENTE : soit vidée, soit survivante — jamais autre chose',
        '0 ou 5',
        `${dCache.selection}`,
        dCache.selection === 0 || dCache.selection === 5,
      )
      const okStable = j.cas(
        'et elle est STABLE sur les frames suivantes',
        `${dCache.selection} × 3`,
        stable.join(','),
        stable.every((v) => v === dCache.selection),
      )
      const okCalque = j.cas('le calque est bien masqué', 'visible = false', `${dCache.calques.find((l) => l.id === id).visible}`, dCache.calques.find((l) => l.id === id).visible === false)
      const cp = j.cas(
        'contre-preuve — la sélection prendrait une valeur intermédiaire',
        'ni 0 ni 5',
        `${dCache.selection}`,
        dCache.selection !== 0 && dCache.selection !== 5,
        { contrePreuve: true },
      )
      const ok = okPre && okSel && okAnnonce && okStable && okCalque && cp
      return { verdict: ok ? 'OK' : 'KO', preuve: `5 sélectionnés → calque masqué → sélection ${dCache.selection} (stable ${stable.join('/')})` }
    },
  },

  G23: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, cdp, j, erreurs }) {
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 26)
      await tracer(page, cdp, segment(300, 300, 640, 300, 22, 0.8))
      const d0 = await doc(page)
      const id = d0.actif
      const n0 = vivants(d0).length
      // un geste EN COURS
      const pts = segment(300, 450, 640, 450, 22, 0.8)
      const gene = await obstacle(page, pts)
      if (gene !== null) throw new Error(`le tracé ne va pas au canvas : ${gene}`)
      await geste(cdp, pts, { type: 'pen', sansRelache: true })
      await frame(page, 2)
      const pendant = await doc(page)
      // verrouiller PENDANT le glisser, par la porte du panneau
      await page.evaluate((k) => window.__encre.layerHooks.onLayerLock(k), id)
      await sleep(page, 120)
      await frame(page, 2)
      await relacher(cdp, 640, 450)
      await frame(page, 5)
      const apres = await doc(page)
      const okFin = j.cas(
        'le geste se termine proprement — le document reste cohérent',
        `${n0} ou ${n0 + 1} trait(s) vivants`,
        `${vivants(apres).length}`,
        vivants(apres).length === n0 || vivants(apres).length === n0 + 1,
      )
      const okVerrou = j.cas('le calque est verrouillé', 'locked = true', `${apres.calques.find((l) => l.id === id).locked}`, apres.calques.find((l) => l.id === id).locked === true)
      const okOrph = j.cas(
        'aucun mesh orphelin — `mounted` ne dépasse pas le nombre de traits vivants',
        `≤ ${vivants(apres).length}`,
        `${apres.mounted}`,
        apres.mounted <= vivants(apres).length,
      )
      // un second tracé DOIT être refusé sur un calque verrouillé
      await tracer(page, cdp, segment(300, 560, 640, 560, 22, 0.8))
      const apres2 = await doc(page)
      const okRefus = j.cas(
        'et le verrou tient ensuite : plus rien ne se dessine dessus',
        `${vivants(apres).length} traits, inchangé`,
        `${vivants(apres2).length}`,
        vivants(apres2).length === vivants(apres).length,
      )
      const okErr = j.cas('aucune erreur de page', '0', `${erreurs.length}${erreurs.length ? ' — ' + erreurs[0].slice(0, 90) : ''}`, erreurs.length === 0)
      const cp = j.cas(
        'contre-preuve — le verrou n’empêcherait rien',
        'un trait de plus après verrouillage',
        `${vivants(apres2).length} vs ${vivants(apres).length}`,
        vivants(apres2).length > vivants(apres).length,
        { contrePreuve: true },
      )
      void pendant
      const ok = okFin && okVerrou && okOrph && okRefus && okErr && cp
      return { verdict: ok ? 'OK' : 'KO', preuve: `verrou posé pendant le glisser : ${n0} → ${vivants(apres).length} traits, mounted ${apres.mounted}, refus ensuite OK, ${erreurs.length} erreur(s)` }
    },
  },

  /* ───────────────── G24-G27 — le scrub à trois doigts ───────────────── */

  G24: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, cdp, j }) {
      await tactileArmer(cdp)
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 22)
      for (let k = 0; k < 3; k++) await tracer(page, cdp, segment(300, 250 + k * 60, 660, 250 + k * 60, 18, 0.8))
      const d0 = await doc(page)
      const n0 = vivants(d0).length
      const diag0 = await page.evaluate(() => window.__encre.scrub())
      const okPre = j.cas('prémisse — des traits vivants sur le calque actif (3 posés + le semis)', '≥ 3', `${n0}`, n0 >= 3)
      await scrubTroisDoigts(cdp, page, { cx: 420, cy: 620, amp: 180, passes: 5, pas: 6, pause: 10 })
      await sleep(page, 300)
      await frame(page, 4)
      const d1 = await doc(page)
      const diag1 = await page.evaluate(() => window.__encre.scrub())
      const okVide = j.cas(
        'le scrub franc à 3 doigts VIDE le calque actif',
        '0 trait vivant',
        `${vivants(d1).length} (demi-tours vus ${diag1.demiToursVus}, dérive ${diag1.deriveVue}/${diag1.deriveSeuil})`,
        vivants(d1).length === 0,
      )
      await page.keyboard.press('Meta+z')
      await sleep(page, 400)
      await frame(page, 4)
      const d2 = await doc(page)
      const okUndo = j.cas('un pas d’undo existe : ⌘Z rend TOUT', `${n0} traits`, `${vivants(d2).length}`, vivants(d2).length === n0)
      const cp = j.cas(
        'contre-preuve — le geste n’aurait rien fait (aucun demi-tour vu)',
        'demiToursVus inchangé',
        `${diag0.demiToursVus} → ${diag1.demiToursVus}`,
        diag1.demiToursVus === diag0.demiToursVus,
        { contrePreuve: true },
      )
      const ok = okPre && okVide && okUndo && cp
      return { verdict: ok ? 'OK' : 'KO', preuve: `${n0} traits → ${vivants(d1).length} après scrub (${diag1.demiToursVus} demi-tours) → ${vivants(d2).length} après ⌘Z` }
    },
  },

  G25: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, cdp, j }) {
      await tactileArmer(cdp)
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 22)
      for (let k = 0; k < 3; k++) await tracer(page, cdp, segment(300, 250 + k * 60, 660, 250 + k * 60, 18, 0.8))
      const n0 = vivants(await doc(page)).length
      const diag0 = await page.evaluate(() => window.__encre.scrub())
      // un CERCLE à trois contacts : projeté sur un axe c'est une sinusoïde,
      // donc le seul rempart honnête est la dérive PERPENDICULAIRE (0,35)
      const cx = 420
      const cy = 600
      const R = 110
      await touchStart(cdp, trois(cx + R, cy))
      for (let i = 1; i <= 36; i++) {
        const t = (i / 36) * 2 * Math.PI
        await touchMove(cdp, trois(cx + R * Math.cos(t), cy + R * Math.sin(t)))
        await sleep(page, 8)
      }
      await touchEnd(cdp)
      await frame(page, 4)
      await sleep(page, 250)
      const d1 = await doc(page)
      const diag1 = await page.evaluate(() => window.__encre.scrub())
      const okInerte = j.cas(
        'un CERCLE à 3 contacts NE VIDE PAS le calque',
        `${n0} traits conservés`,
        `${vivants(d1).length}`,
        vivants(d1).length === n0,
      )
      const okDerive = j.cas(
        'et le refus vient de la DÉRIVE PERPENDICULAIRE, pas d’un seuil plus sévère (L84)',
        `dérive vue > seuil ${diag1.deriveSeuil} OU refus compté`,
        `dérive ${diag1.deriveVue} · refusesParDerive ${diag0.refusesParDerive} → ${diag1.refusesParDerive}`,
        diag1.refusesParDerive > diag0.refusesParDerive || diag1.deriveVue > diag1.deriveSeuil,
      )
      const cp = j.cas(
        'contre-preuve — le cercle passerait pour un frottement et viderait',
        '0 trait',
        `${vivants(d1).length}`,
        vivants(d1).length === 0,
        { contrePreuve: true },
      )
      const ok = okInerte && okDerive && cp
      return { verdict: ok ? 'OK' : 'KO', preuve: `cercle 3 doigts : ${n0} → ${vivants(d1).length} traits ; dérive ${diag1.deriveVue}/${diag1.deriveSeuil}, refus ${diag1.refusesParDerive}` }
    },
  },

  G26: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, cdp, j }) {
      await tactileArmer(cdp)
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 22)
      for (let k = 0; k < 3; k++) await tracer(page, cdp, segment(300, 250 + k * 60, 660, 250 + k * 60, 18, 0.8))
      const n0 = vivants(await doc(page)).length
      const cx = 420
      const cy = 620
      const regimes = []
      const jouer = async (nom, fn) => {
        const av = vivants(await doc(page)).length
        await fn()
        await sleep(page, 250)
        await frame(page, 4)
        const ap = vivants(await doc(page)).length
        regimes.push({ nom, av, ap })
        return ap === av
      }
      let tous = true
      tous =
        (await jouer('hachures (perpendiculaires à l’axe)', async () => {
          await touchStart(cdp, trois(cx, cy))
          for (let i = 0; i < 16; i++) {
            await touchMove(cdp, trois(cx + (i % 2 ? 24 : -24), cy + i * 6))
            await sleep(page, 10)
          }
          await touchEnd(cdp)
        })) && tous
      tous =
        (await jouer('DEUX doigts seulement', async () => {
          await touchStart(cdp, [
            [cx - 40, cy],
            [cx + 40, cy],
          ])
          for (let i = 1; i <= 12; i++) {
            const dx = i % 2 ? 160 : 0
            await touchMove(cdp, [
              [cx - 40 + dx, cy],
              [cx + 40 + dx, cy],
            ])
            await sleep(page, 12)
          }
          await touchEnd(cdp)
        })) && tous
      tous =
        (await jouer('TAP à 3 doigts (aucun mouvement)', async () => {
          await touchStart(cdp, trois(cx, cy))
          await sleep(page, 90)
          await touchEnd(cdp)
        })) && tous
      tous =
        (await jouer('PINCEMENT à 3 doigts (le centroïde ne bouge pas)', async () => {
          await touchStart(cdp, trois(cx, cy))
          for (let i = 1; i <= 10; i++) {
            const k = 1 + i * 0.12
            await touchMove(cdp, [
              [cx - 55 * k, cy - 18 * k],
              [cx, cy + 22 * k],
              [cx + 55 * k, cy - 18 * k],
            ])
            await sleep(page, 12)
          }
          await touchEnd(cdp)
        })) && tous
      tous =
        (await jouer('FAIBLE amplitude (< 40 px par passe)', async () => {
          await scrubTroisDoigts(cdp, page, { cx, cy, amp: 22, passes: 6, pas: 4, pause: 8 })
        })) && tous
      tous =
        (await jouer('LENT (chaque demi-tour au-delà de la fenêtre de 1000 ms)', async () => {
          // 6 pas × 260 ms = 1,56 s par passe : deux demi-tours consécutifs sont
          // séparés de plus de SCRUB_FENETRE_MS, donc le compteur retombe.
          await scrubTroisDoigts(cdp, page, { cx, cy, amp: 180, passes: 4, pas: 6, pause: 260 })
        })) && tous
      const okTous = j.cas(
        'les SIX régimes sont INERTES — aucun ne vide le calque (L84)',
        `6 × ${n0} traits conservés`,
        regimes.map((r) => `${r.nom} ${r.av}→${r.ap}`).join(' · '),
        tous,
      )
      // la garde de non-vacuité : le VRAI scrub, lui, vide bien
      const avVrai = vivants(await doc(page)).length
      await scrubTroisDoigts(cdp, page, { cx, cy, amp: 180, passes: 5, pas: 6, pause: 10 })
      await sleep(page, 300)
      await frame(page, 4)
      const apVrai = vivants(await doc(page)).length
      const okVrai = j.cas(
        'garde de non-vacuité — un scrub FRANC, lui, vide (sinon les six inerties ne prouvent rien)',
        '0 trait',
        `${avVrai} → ${apVrai}`,
        apVrai === 0 && avVrai > 0,
      )
      const cp = j.cas(
        'contre-preuve — un détecteur trop large aurait vidé sur l’un des six',
        'au moins un régime destructeur',
        regimes.map((r) => `${r.av}→${r.ap}`).join(','),
        regimes.some((r) => r.ap < r.av),
        { contrePreuve: true },
      )
      const ok = okTous && okVrai && cp
      return { verdict: ok ? 'OK' : 'KO', preuve: regimes.map((r) => `${r.nom.split(' ')[0]} ${r.av}→${r.ap}`).join(' · ') + ` ; franc ${avVrai}→${apVrai}` }
    },
  },

  G27: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, cdp, j }) {
      await tactileArmer(cdp)
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 22)
      for (let k = 0; k < 3; k++) await tracer(page, cdp, segment(300, 250 + k * 60, 660, 250 + k * 60, 18, 0.8))
      const n0 = vivants(await doc(page)).length
      const diag0 = await page.evaluate(() => window.__encre.scrub())
      // trois passes franches puis un demi-tour à 45° : le geste doit être DÉSARMÉ
      const cx = 420
      const cy = 620
      const amp = 180
      // DEUX passes franches (le geste est armé mais n'a pas encore ses trois
      // demi-tours), puis LE demi-tour fautif : c'est lui qui devrait conclure.
      await touchStart(cdp, trois(cx, cy))
      let x = cx
      for (let passe = 0; passe < 2; passe++) {
        const sens = passe % 2 === 0 ? 1 : -1
        for (let i = 1; i <= 6; i++) {
          x += (sens * amp) / 6
          await touchMove(cdp, trois(x, cy))
          await sleep(page, 10)
        }
      }
      let y = cy
      for (let i = 1; i <= 6; i++) {
        x += amp / 6
        y += amp / 6
        await touchMove(cdp, trois(x, y))
        await sleep(page, 10)
      }
      await touchEnd(cdp)
      await frame(page, 4)
      await sleep(page, 250)
      const d1 = await doc(page)
      const diag1 = await page.evaluate(() => window.__encre.scrub())
      const okDesarme = j.cas(
        'un demi-tour fautif à 45° DÉSARME le geste — il n’est pas exécuté',
        `${n0} traits conservés`,
        `${vivants(d1).length} (dérive ${diag1.deriveVue}/${diag1.deriveSeuil}, refus ${diag0.refusesParDerive}→${diag1.refusesParDerive})`,
        vivants(d1).length === n0,
      )
      const okVu = j.cas(
        'et le geste avait bien été VU (le frottement est armé, la dérive est mesurée)',
        'demiToursVus ou deriveVue a bougé',
        `demi-tours ${diag0.demiToursVus} → ${diag1.demiToursVus} · dérive ${diag0.deriveVue} → ${diag1.deriveVue}`,
        diag1.demiToursVus > diag0.demiToursVus || diag1.deriveVue !== diag0.deriveVue,
      )
      const cp = j.cas(
        'contre-preuve — le demi-tour fautif serait accepté et viderait',
        '0 trait',
        `${vivants(d1).length}`,
        vivants(d1).length === 0,
        { contrePreuve: true },
      )
      const ok = okDesarme && okVu && cp
      return { verdict: ok ? 'OK' : 'KO', preuve: `2 passes franches + 1 demi-tour à 45° : ${n0} → ${vivants(d1).length} traits, demi-tours ${diag0.demiToursVus}→${diag1.demiToursVus}` }
    },
  },

  /* ───────────────── G28-G32 — fond, charge, effets, transport ───────────────── */

  G28: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, cdp, j }) {
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 30)
      await tracer(page, cdp, segment(300, 300, 660, 300, 24, 0.9))
      const d0 = await doc(page)
      // l'image EXPORTÉE, pas le stage : le fond du canvas est la couleur
      // d'effacement du renderer, absente de `extract.pixels` (le papier y vaut
      // (0,0,0,0)) — sans cette porte, « le fond a changé » serait inmesurable.
      const zEncre0 = await zoneExportee(page, 400, 288, 120, 26)
      const zFond0 = await zoneExportee(page, 300, 600, 200, 120)
      await panneau(page, true)
      const fond = await page.evaluate(() => {
        const el = document.querySelector('#calques .rangée.fond')
        if (el === null) return null
        const r = el.getBoundingClientRect()
        return { x: r.x + 90, y: r.y + r.height / 2, nom: el.querySelector('.nom')?.textContent }
      })
      const okRangee = j.cas('la rangée « Couleur de fond » existe et se désigne', 'rangée .fond présente', fond === null ? 'absente' : `« ${fond.nom} »`, fond !== null && fond.nom === 'Couleur de fond')
      if (fond === null) return { verdict: 'KO', preuve: 'la rangée « Couleur de fond » est absente du panneau' }
      await page.mouse.click(fond.x, fond.y)
      await sleep(page, 250)
      const cible = await page.evaluate(() => {
        const p = document.getElementById('palette')
        return { ouvert: p !== null && p.classList.contains('ouvert'), titre: document.querySelector('#palette .cible, #palette .bandeau')?.textContent ?? '' }
      })
      const okCible = j.cas('le clic sur la rangée OUVRE le sélecteur ciblé sur le fond', 'panneau Couleur ouvert', `${cible.ouvert} · « ${cible.titre.slice(0, 60)} »`, cible.ouvert === true)
      await choisirPastille(page, 2)
      await sleep(page, 300)
      await frame(page, 4)
      const d1 = await doc(page)
      const zEncre1 = await zoneExportee(page, 400, 288, 120, 26)
      const zFond1 = await zoneExportee(page, 300, 600, 200, 120)
      const dFond = Math.abs(zFond1.r - zFond0.r) + Math.abs(zFond1.g - zFond0.g) + Math.abs(zFond1.b - zFond0.b)
      const dEncre = Math.abs(zEncre1.r - zEncre0.r) + Math.abs(zEncre1.g - zEncre0.g) + Math.abs(zEncre1.b - zEncre0.b)
      const okFond = j.cas('le FOND change de couleur', 'Δ > 20 sur la zone vierge', `${dFond.toFixed(1)}`, dFond > 20)
      const okDoc = j.cas(
        'et aucun CALQUE n’est touché (ni traits, ni structure)',
        `${d0.calques.length} calques, ${vivants(d0).length} traits`,
        `${d1.calques.length} calques, ${vivants(d1).length} traits`,
        d1.calques.length === d0.calques.length && vivants(d1).length === vivants(d0).length,
      )
      const cp = j.cas(
        'contre-preuve — le changement aurait repeint l’ENCRE aussi',
        'Δ > 20 sur la zone encrée',
        `${dEncre.toFixed(1)}`,
        dEncre > 20,
        { contrePreuve: true },
      )
      const ok = okRangee && okCible && okFond && okDoc && cp
      return { verdict: ok ? 'OK' : 'KO', preuve: `fond Δ=${dFond.toFixed(0)} · encre Δ=${dEncre.toFixed(0)} · calques ${d0.calques.length}→${d1.calques.length}, traits ${vivants(d0).length}→${vivants(d1).length}` }
    },
  },

  G29: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, cdp, j }) {
      const chrono = () =>
        page.evaluate(
          () =>
            new Promise((r) => {
              const t = []
              let last = performance.now()
              let n = 0
              const tick = () => {
                const now = performance.now()
                t.push(now - last)
                last = now
                if (++n < 30) requestAnimationFrame(tick)
                else {
                  const s = t.slice(5).sort((a, b) => a - b)
                  r({ median: +s[Math.floor(s.length / 2)].toFixed(2), p90: +s[Math.floor(s.length * 0.9)].toFixed(2) })
                }
              }
              requestAnimationFrame(tick)
            }),
        )
      const base = await chrono()
      const d0 = await doc(page)
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 20)
      let crees = 1
      for (let k = 0; k < 19; k++) {
        try {
          await ajouterCalque(page)
          crees++
        } catch (e) {
          j.note(`création interrompue au calque ${crees + 1} : ${e.message}`)
          break
        }
        await panneau(page, false)
        await tracer(page, cdp, segment(280, 200 + (k % 12) * 34, 620, 200 + (k % 12) * 34, 14, 0.8))
      }
      const d1 = await doc(page)
      const okCrees = j.cas('20 calques créés, un trait sur chacun', '20 calques · ≥ 19 traits', `${d1.calques.length} calques · ${vivants(d1).length} traits`, d1.calques.length === 20 && vivants(d1).length >= 19)
      const charge = await chrono()
      const okComposite = j.cas('le composite est armé et ne s’effondre pas', 'composite = true', `${d1.composite}`, d1.composite === true)
      const okFps = j.cas(
        'temps de frame STABLE (marge ×2 : ≤ 33,3 ms de médiane, machine partagée)',
        '≤ 33,3 ms',
        `à vide ${base.median} ms → 20 calques ${charge.median} ms (p90 ${charge.p90} ms)`,
        charge.median <= 33.3,
      )
      const perf = await page.evaluate(() => window.__encre.perf())
      const cp = j.cas(
        'contre-preuve — la charge n’aurait rien changé au document',
        `${d0.calques.length} calques`,
        `${d1.calques.length}`,
        d1.calques.length === d0.calques.length,
        { contrePreuve: true },
      )
      const ok = okCrees && okComposite && okFps && cp
      return {
        verdict: ok ? 'OK' : 'KO',
        preuve: `20 calques : frame ${base.median}→${charge.median} ms (p90 ${charge.p90}), composite ${d1.composite}, compose ${perf.compose ?? '—'}`,
      }
    },
  },

  G30: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, cdp, j }) {
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 30)
      await tracer(page, cdp, segment(300, 300, 660, 300, 24, 0.9))
      const id = (await doc(page)).actif
      // poser un FLOU par la voie des Ajustements
      const pose = await page.evaluate(() => {
        window.__encre.ajustOuvrir('blur')
        window.__encre.ajustRegler({ rayon: 18 })
        return window.__encre.ajustAppliquer()
      })
      await sleep(page, 400)
      await frame(page, 4)
      const fxAvant = await page.evaluate(() => window.__encre.fxDoc())
      const okPose = j.cas(
        'prémisse — un flou est posé sur le calque actif',
        '1 calque porteur d’effet',
        JSON.stringify(fxAvant),
        Array.isArray(fxAvant) && fxAvant.length === 1 && fxAvant[0].layerId === id,
      )
      // G30bis — la source porte aussi des ATTRIBUTS DE COMPOSITION non neutres
      await page.evaluate((id) => {
        const h = window.__encre.layerHooks
        h.onOpacityCommit(id, 1, 0.4)
        h.onBlend(id, 'normal', 'multiply')
        h.onAlphaLock(id)
      }, id)
      await frame(page, 2)
      const dAvant = await doc(page)
      const srcAttr = dAvant.calques.find((l) => l.id === id)
      const okAttr = j.cas(
        'prémisse — la source est Multiply à 40 % sous Alpha Lock',
        '{opacity:0.4, blend:multiply, alphaLock:true}',
        JSON.stringify(srcAttr),
        srcAttr !== undefined && Math.abs(srcAttr.opacity - 0.4) < 1e-9 && srcAttr.blend === 'multiply' && srcAttr.alphaLock === true,
      )
      const copie = await (async () => {
        const av = dAvant.calques.map((l) => l.id)
        await menuCalque(page, id, 'Dupliquer')
        const ap = (await doc(page)).calques.map((l) => l.id)
        return ap.filter((x) => !av.includes(x))[0]
      })()
      await sleep(page, 400)
      await frame(page, 4)
      // GARDE D'ARTEFACT : sans elle, « la copie n'a pas l'effet » serait
      // indistinguable de « la duplication n'a rien fait ». On exige que la
      // copie ait bien reçu l'ENCRE avant de juger ses effets.
      const dApres = await doc(page)
      const nSrc = dAvant.traits.filter((t) => t.layerId === id).length
      const nCopie = dApres.traits.filter((t) => t.layerId === copie).length
      const okDup = j.cas(
        'prémisse — la duplication a bien eu lieu (l’encre a suivi)',
        `${nSrc} trait(s) sur la copie`,
        `calque ${copie} : ${nCopie} trait(s)`,
        copie !== undefined && nSrc > 0 && nCopie === nSrc,
      )
      const fxApres = await page.evaluate(() => window.__encre.fxDoc())
      const src = fxApres.find((e) => e.layerId === id)
      const dst = fxApres.find((e) => e.layerId === copie)
      const okSuit = j.cas(
        'les effets SUIVENT la copie',
        'le calque copié porte le même effet',
        JSON.stringify(fxApres),
        dst !== undefined,
      )
      const okIdentique = j.cas(
        '`fxDoc()` identique passe pour passe (jamais `fx()`, qui porte un chronomètre)',
        JSON.stringify(src?.passes),
        JSON.stringify(dst?.passes),
        src !== undefined && dst !== undefined && JSON.stringify(src.passes) === JSON.stringify(dst.passes),
      )
      const cp = j.cas(
        'contre-preuve — la copie serait NUE (effet perdu)',
        'aucun effet sur la copie',
        dst === undefined ? 'aucun' : JSON.stringify(dst.passes),
        dst === undefined,
        { contrePreuve: true },
      )
      void pose
      const cpAttr = dApres.calques.find((l) => l.id === copie)
      const memeAttr = (l) => l !== undefined && Math.abs(l.opacity - 0.4) < 1e-9 && l.blend === 'multiply' && l.alphaLock === true && l.visible === true
      const okCompo = j.cas(
        'G30bis — opacité, mode de fusion et Alpha Lock SUIVENT la copie',
        JSON.stringify(srcAttr),
        JSON.stringify(cpAttr),
        memeAttr(cpAttr),
      )
      // ⌘Z retire la copie ET ses réglages ; ⌘⇧Z les remet ensemble
      await page.keyboard.down('Meta'); await page.keyboard.press('z'); await page.keyboard.up('Meta')
      await frame(page, 3)
      const dUndo = await doc(page)
      const okUndo = j.cas(
        '⌘Z retire la copie (effets et réglages avec elle)',
        'la copie n’existe plus',
        JSON.stringify(dUndo.calques.map((l) => l.id)),
        !dUndo.calques.some((l) => l.id === copie),
      )
      await page.keyboard.down('Meta'); await page.keyboard.down('Shift'); await page.keyboard.press('z'); await page.keyboard.up('Shift'); await page.keyboard.up('Meta')
      await sleep(page, 300)
      await frame(page, 3)
      const dRedo = await doc(page)
      const cpRedo = dRedo.calques.find((l) => l.id === copie)
      const fxRedo = (await page.evaluate(() => window.__encre.fxDoc())).find((e) => e.layerId === copie)
      const okRedo = j.cas(
        '⌘⇧Z remet la copie avec ses réglages ET ses effets',
        `{opacity:0.4, multiply, alphaLock} + ${JSON.stringify(src?.passes)}`,
        `${JSON.stringify(cpRedo)} + ${JSON.stringify(fxRedo?.passes)}`,
        memeAttr(cpRedo) && fxRedo !== undefined && JSON.stringify(fxRedo.passes) === JSON.stringify(src?.passes),
      )
      const ok = okPose && okDup && okSuit && okIdentique && cp && okAttr && okCompo && okUndo && okRedo
      return {
        verdict: ok ? 'OK' : 'KO',
        preuve: `flou sur ${id} → copie ${copie} : ${nCopie}/${nSrc} traits suivis, effets ${JSON.stringify(dst?.passes)} (source ${JSON.stringify(src?.passes)}) ; réglages ${JSON.stringify(cpAttr)} ; ⌘Z/⌘⇧Z ${okUndo && okRedo ? 'OK' : 'KO'}`,
      }
    },
  },

  G31: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, cdp, j }) {
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 30)
      await tracer(page, cdp, segment(300, 300, 660, 300, 24, 0.9))
      const id = (await doc(page)).actif
      await panneau(page, true)
      const lirePastille = () =>
        page.evaluate((k) => {
          const idx = window.__encre.stack.orderIndex(k)
          const row = document.querySelector(`#calques .rangée[data-stack="${idx}"]`)
          if (row === null) return { erreur: 'rangée absente' }
          const b = row.querySelector('.etat[data-etat="effet"]') ?? undefined
          return b === undefined
            ? { presente: false, display: 'absente' }
            : { presente: true, display: getComputedStyle(b).display, texte: b.textContent, titre: b.title.slice(0, 60) }
        }, id)
      // LE FERMÉ D'ABORD (L83)
      const avant = await lirePastille()
      const okAvant = j.cas('avant tout effet — le mot « Effet » (pastille « ≈ » avant Calques T1) est ABSENT', 'absente', avant.display, avant.presente === false)
      await page.evaluate(() => {
        window.__encre.ajustOuvrir('blur')
        window.__encre.ajustRegler({ rayon: 18 })
        return window.__encre.ajustAppliquer()
      })
      await sleep(page, 450)
      await frame(page, 4)
      await panneau(page, true)
      const pendant = await lirePastille()
      const okPendant = j.cas(
        'flou posé — le mot « Effet » est PRÉSENT et rendu',
        'présente, display ≠ none',
        `${pendant.display} · « ${pendant.texte} »`,
        pendant.presente === true && pendant.display !== 'none',
      )
      const fx1 = await page.evaluate(() => window.__encre.fxDoc())
      // le mot EST sa propre sortie : le cliquer retire l'effet
      await page.evaluate((k) => {
        const idx = window.__encre.stack.orderIndex(k)
        const row = document.querySelector(`#calques .rangée[data-stack="${idx}"]`)
        const b = row.querySelector('.etat[data-etat="effet"]') ?? undefined
        b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
      }, id)
      await sleep(page, 400)
      await frame(page, 4)
      await panneau(page, true)
      const apres = await lirePastille()
      const fx2 = await page.evaluate(() => window.__encre.fxDoc())
      const okApres = j.cas(
        'le sens de l’EXTINCTION — la pastille disparaît avec l’effet (L83)',
        'absente, et fxDoc() vide',
        `${apres.display} · fxDoc ${JSON.stringify(fx2)}`,
        apres.presente === false && Array.isArray(fx2) && fx2.length === 0,
      )
      const cp = j.cas(
        'contre-preuve — la pastille serait toujours là (état sans sortie)',
        'présente au repos',
        avant.display,
        avant.presente === true,
        { contrePreuve: true },
      )
      const ok = okAvant && okPendant && okApres && cp
      return { verdict: ok ? 'OK' : 'KO', preuve: `absente → présente (« ${pendant.texte} », fxDoc ${JSON.stringify(fx1)}) → absente (fxDoc ${JSON.stringify(fx2)})` }
    },
  },

  G32: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, cdp, j }) {
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 18)
      // le semis de `?seed=1` pose DÉJÀ un trait sur le calque du bas : on le
      // met de côté, sinon il compterait comme une « source » jamais copiée.
      const idsSemis = apresIds(await doc(page))
      // deux traits sur le calque du bas, deux sur celui du haut
      await tracer(page, cdp, segment(300, 280, 640, 280, 16, 0.8))
      await tracer(page, cdp, segment(300, 320, 640, 320, 16, 0.8))
      const bas = (await doc(page)).actif
      const haut = await ajouterCalque(page)
      await panneau(page, false)
      await tracer(page, cdp, segment(300, 360, 640, 360, 16, 0.8))
      await tracer(page, cdp, segment(300, 400, 640, 400, 16, 0.8))
      const cible = await ajouterCalque(page)
      await panneau(page, false)
      // sélection multi-calques (le lasso porte sur les calques du groupe :
      // on arme le Secondary sur les deux calques source)
      await panneau(page, true)
      await activerCalque(page, bas)
      await page.click(`${await rangee(page, haut)} .nom`, { modifiers: ['Meta'] })
      await sleep(page, 160)
      await panneau(page, false)
      await choisirOutil(page, 'lasso')
      const poly = contour(
        [
          [260, 240],
          [700, 240],
          [700, 440],
          [260, 440],
          [260, 240],
        ],
        8,
      )
      const gene = await obstacle(page, poly)
      if (gene !== null) throw new Error(`le lasso ne va pas au canvas : ${gene}`)
      await geste(cdp, poly, { type: 'pen' })
      await frame(page, 4)
      const dSel = await doc(page)
      const okSel = j.cas('prémisse — 4 traits sélectionnés sur DEUX calques', '4', `${dSel.selection}`, dSel.selection === 4)
      const avantEmpreinte = dSel.empreinte
      const ordreSource = avantEmpreinte.filter(
        (id) => !idsSemis.includes(id) && dSel.traits.some((t) => t.id === id && (t.layerId === bas || t.layerId === haut)),
      )
      // LA VRAIE PORTE : « Copier » de la barre de sélection (`#btn-sel-copier`)
      // — l'app n'a PAS de ⌘V de traits : copier une sélection multi-calques
      // crée UN calque par calque source, ordre relatif préservé.
      const idsAvant = new Set(apresIds(dSel))
      const calquesAvant = dSel.calques.map((l) => l.id)
      if ((await page.$('#btn-sel-copier')) === null) throw new Error('la barre de sélection n’expose pas « Copier »')
      // depuis d91f755 (deux barres), « Copier » vit sous « Plus ⋯ » : on passe
      // par la porte qui ouvre le conteneur, jamais par un clic à l'aveugle
      await cliquerBarreSelection(page, 'btn-sel-copier')
      await sleep(page, 600)
      await frame(page, 5)
      const apres = await doc(page)
      const colles = apres.traits.filter((t) => !idsAvant.has(t.id) && !t.erase).map((t) => t.id)
      const neufsCalques = apres.calques.filter((l) => !calquesAvant.includes(l.id))
      const okColles = j.cas(
        '4 traits copiés, dans 2 calques neufs (un par calque source)',
        '4 traits · 2 calques',
        `${colles.length} traits · ${neufsCalques.length} calques (${neufsCalques.map((l) => l.nom).join(' | ')})`,
        colles.length === 4 && neufsCalques.length === 2,
      )
      const ordreColles = apres.empreinte.filter((id) => colles.includes(id))
      const okOrdre = j.cas(
        'l’ordre de CRÉATION fait foi : les copies s’empilent dans le même ordre relatif que les sources (L12, L56b)',
        `${ordreSource.length} sources dans cet ordre : ${JSON.stringify(ordreSource)}`,
        `copies ${JSON.stringify(ordreColles)}`,
        ordreColles.length === ordreSource.length && ordreColles.every((v, i) => i === 0 || ordreColles[i - 1] < v),
      )
      const okPredictible = j.cas(
        'ordreEmpreinte reste PRÉDICTIBLE — calque puis order, sans repli',
        'orderFallbacks = 0',
        `${await page.evaluate(() => window.__encre.state().orderFallbacks)}`,
        (await page.evaluate(() => window.__encre.state().orderFallbacks)) === 0,
      )
      const cp = j.cas(
        'contre-preuve — les copies arriveraient dans le désordre',
        'ordre relatif inversé',
        JSON.stringify(ordreColles),
        ordreColles.length > 1 && ordreColles.some((v, i) => i > 0 && ordreColles[i - 1] > v),
        { contrePreuve: true },
      )
      const ok = okSel && okColles && okOrdre && okPredictible && cp
      void cible
      return {
        verdict: ok ? 'OK' : 'KO',
        preuve: `4 traits de 2 calques → « Copier » : ${JSON.stringify(ordreColles)} dans ${neufsCalques.length} calque(s) neuf(s) (sources ${JSON.stringify(ordreSource)})`,
      }
    },
  },

  /* ───────────────── G33-G36 — Compress ZIndexes, plancher ───────────────── */

  G33: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, cdp, j }) {
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 18)
      for (let k = 0; k < 4; k++) await tracer(page, cdp, segment(300, 260 + k * 50, 640, 260 + k * 50, 16, 0.8))
      const av = await doc(page)
      const ordersAv = av.traits.map((t) => `${t.id}:${t.order}`).join(',')
      const sim = await page.evaluate(() => window.__encre.compressOrders(true))
      const ap = await doc(page)
      const ordersAp = ap.traits.map((t) => `${t.id}:${t.order}`).join(',')
      const ok1 = j.cas('la simulation ANNONCE un gain', 'simule = true, champs avant/apres/gagne', JSON.stringify(sim), sim.simule === true && typeof sim.gagne === 'number')
      const ok2 = j.cas('`strokes.length` inchangé', `${av.traits.length}`, `${ap.traits.length}`, ap.traits.length === av.traits.length)
      const ok3 = j.cas('`ordreEmpreinte()` inchangée', JSON.stringify(av.empreinte), JSON.stringify(ap.empreinte), JSON.stringify(ap.empreinte) === JSON.stringify(av.empreinte))
      const ok4 = j.cas('les `order` eux-mêmes ne bougent pas non plus', ordersAv, ordersAp, ordersAp === ordersAv)
      const ok5 = j.cas('`nextOrder` inchangé', `${av.nextOrder}`, `${ap.nextOrder}`, ap.nextOrder === av.nextOrder)
      const cp = j.cas(
        'contre-preuve — la simulation muterait le document',
        'les order changent',
        ordersAp === ordersAv ? 'identiques' : 'différents',
        ordersAp !== ordersAv,
        { contrePreuve: true },
      )
      const ok = ok1 && ok2 && ok3 && ok4 && ok5 && cp
      return { verdict: ok ? 'OK' : 'KO', preuve: `simulation : ${JSON.stringify(sim)} — strokes ${av.traits.length}→${ap.traits.length}, nextOrder ${av.nextOrder}→${ap.nextOrder}, empreinte identique` }
    },
  },

  G34: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, cdp, j }) {
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 18)
      for (let k = 0; k < 3; k++) await tracer(page, cdp, segment(300, 260 + k * 50, 640, 260 + k * 50, 16, 0.8))
      const haut = await ajouterCalque(page)
      await panneau(page, false)
      for (let k = 0; k < 3; k++) await tracer(page, cdp, segment(300, 440 + k * 50, 640, 440 + k * 50, 16, 0.8))
      // une COUPE : les morceaux héritent de l'`order` du parent (mesuré) — le
      // document a donc des `order` partagés, la forme la plus proche d'une
      // dette d'ordre qu'un document `?seed=` sache produire.
      await choisirOutil(page, 'gomme')
      await reglerTaille(page, 30)
      await tracer(page, cdp, segment(480, 270, 480, 320, 10, 0.9))
      const av = await doc(page)
      const ordersAv = av.traits.map((t) => `${t.id}:${t.order}`).join(',')
      const distinctsAv = new Set(av.traits.map((t) => t.order)).size
      const zAv = await zone(page, 300, 250, 360, 360)
      const res = await page.evaluate(() => window.__encre.compressOrders(false))
      await frame(page, 4)
      const ap = await doc(page)
      const ordersAp = ap.traits.map((t) => `${t.id}:${t.order}`).join(',')
      const zAp = await zone(page, 300, 250, 360, 360)
      const ok1 = j.cas('la recompaction s’applique et rend son bilan', 'simule = false, `gagne` numérique', JSON.stringify(res), res.simule === false && typeof res.gagne === 'number')
      const ok2 = j.cas(
        'l’empreinte d’EMPILEMENT est STRICTEMENT identique',
        JSON.stringify(av.empreinte),
        JSON.stringify(ap.empreinte),
        JSON.stringify(ap.empreinte) === JSON.stringify(av.empreinte),
      )
      const ok3 = j.cas('aucun trait perdu', `${av.traits.length}`, `${ap.traits.length}`, ap.traits.length === av.traits.length)
      const ok4 = j.cas(
        'le RENDU ne bouge pas (moyenne de zone)',
        `${zAv.encre} px encrés, rgb(${[zAv.r, zAv.g, zAv.b].map(Math.round).join(',')})`,
        `${zAp.encre} px, rgb(${[zAp.r, zAp.g, zAp.b].map(Math.round).join(',')})`,
        Math.abs(zAp.encre - zAv.encre) <= zAv.n * 0.01,
      )
      // CE QUE CE DOCUMENT NE SAIT PAS PRODUIRE — et c'est mesuré, pas supposé :
      // `compacterOrdres` ne renumérote que si les `order` distincts ne sont pas
      // déjà 0…n−1. Sous `?seed=`, `addStroke` les donne contigus et une coupe
      // les fait HÉRITER du parent : aucun trou ne peut naître, donc `gagne`
      // vaut 0 et aucun `order` ne change. La moitié forte du cas — « l'empreinte
      // survit à une renumérotation qui change TOUS les order » — reste donc
      // hors de portée d'un document jetable.
      const gainImpossible = res.gagne === 0 && ordersAp === ordersAv
      if (gainImpossible) {
        j.nonJoue(
          'recompaction avec GAIN RÉEL (tous les `order` renumérotés)',
          `sous ?seed=, les order distincts sont déjà 0…n−1 (${distinctsAv} distincts pour nextOrder ${av.nextOrder}) : compacterOrdres court-circuite sur l’identité, gagne = 0. Pour la jouer il faut CHARGER un document porteur d’un trou d’ordre (base IndexedDB dédiée ou import .encre), ce que la campagne s’interdit sur le document de Reda.`,
        )
      }
      // contre-preuve d'INSTRUMENT : l'empreinte n'est pas une constante — un
      // vrai réordre de calque la fait bouger. Sans elle, « identique » ne
      // prouverait que la cécité de la sonde.
      const rangs = ap.calques.slice().sort((a, b) => a.rang - b.rang).map((l) => l.id)
      await page.evaluate((id) => window.__encre.layerHooks.onMoveTo(id, 0), rangs[rangs.length - 1])
      await sleep(page, 250)
      await frame(page, 3)
      const bouge = await doc(page)
      const cp = j.cas(
        'contre-preuve d’instrument — `ordreEmpreinte()` serait une constante aveugle',
        'elle ne change pas même après un vrai réordre de calque',
        `${JSON.stringify(ap.empreinte)} → ${JSON.stringify(bouge.empreinte)}`,
        JSON.stringify(bouge.empreinte) === JSON.stringify(ap.empreinte),
        { contrePreuve: true },
      )
      const ok = ok1 && ok2 && ok3 && ok4 && cp
      if (!ok) return { verdict: 'KO', preuve: `${JSON.stringify(res)} — empreinte ${JSON.stringify(ap.empreinte)}` }
      return {
        verdict: gainImpossible ? 'MAIN' : 'OK',
        preuve: gainImpossible
          ? `INERTIE prouvée (${JSON.stringify(res)}, empreinte identique, rendu ${zAv.encre}→${zAp.encre} px) — mais un document ?seed= ne peut pas porter de trou d’ordre : la recompaction n’a rien à gagner (gagne 0, aucun order changé), donc la propriété forte n’est pas jouée.`
          : `${JSON.stringify(res)} — empreinte identique, order renumérotés, rendu ${zAv.encre}→${zAp.encre} px`,
        note: gainImpossible ? 'à rejouer sur un document CHARGÉ (base dédiée ou import .encre) porteur d’un trou d’ordre.' : '',
      }
    },
  },

  G35: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, cdp, j }) {
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 20)
      await tracer(page, cdp, segment(300, 300, 640, 300, 20, 0.8))
      const libre = await page.evaluate(() => window.__encre.compressOrders(false))
      const okLibre = j.cas('au repos, la recompaction est ACCEPTÉE (garde de non-vacuité)', 'aucun refus', JSON.stringify(libre), libre.refus === undefined)
      // un geste EN COURS
      const pts = segment(300, 450, 640, 450, 20, 0.8)
      const gene = await obstacle(page, pts)
      if (gene !== null) throw new Error(`le tracé ne va pas au canvas : ${gene}`)
      await geste(cdp, pts, { type: 'pen', sansRelache: true })
      await frame(page, 2)
      const pendant = await page.evaluate(() => window.__encre.compressOrders(false))
      const avantRelache = await doc(page)
      await relacher(cdp, 640, 450)
      await frame(page, 4)
      const okRefus = j.cas(
        'PENDANT un glissement, la recompaction est REFUSÉE et le dit',
        'un champ `refus` explicite',
        JSON.stringify(pendant),
        typeof pendant.refus === 'string' && pendant.refus.length > 0,
      )
      // et le second cas du refus : une sélection vivante
      await choisirOutil(page, 'lasso')
      const poly = contour(
        [
          [260, 250],
          [700, 250],
          [700, 350],
          [260, 350],
          [260, 250],
        ],
        8,
      )
      await geste(cdp, poly, { type: 'pen' })
      await frame(page, 4)
      const dSel = await doc(page)
      const surSel = await page.evaluate(() => window.__encre.compressOrders(false))
      const okSel = j.cas(
        'et sur une SÉLECTION vivante aussi',
        'un champ `refus`',
        `sélection ${dSel.selection} → ${JSON.stringify(surSel)}`,
        dSel.selection > 0 && typeof surSel.refus === 'string',
      )
      const cp = j.cas(
        'contre-preuve — la recompaction passerait pendant le geste',
        'aucun refus pendant le glissement',
        JSON.stringify(pendant),
        pendant.refus === undefined,
        { contrePreuve: true },
      )
      void avantRelache
      const ok = okLibre && okRefus && okSel && cp
      return { verdict: ok ? 'OK' : 'KO', preuve: `repos ${JSON.stringify(libre)} · pendant le geste ${JSON.stringify(pendant)} · sur sélection ${JSON.stringify(surSel)}` }
    },
  },

  G36: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer({ page, cdp, j }) {
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 26)
      for (let k = 0; k < 4; k++) await tracer(page, cdp, segment(300, 260 + k * 60, 660, 260 + k * 60, 20, 0.8))
      const d0 = await doc(page)
      const plancherCalcule = +(d0.nextOrder / 1200000).toFixed(5)
      const ok1 = j.cas(
        '`plancherOrdre` est bien `nextOrder / 1,2 M` — une grandeur ABSOLUE',
        `${plancherCalcule}`,
        `${d0.plancherOrdre} (nextOrder ${d0.nextOrder})`,
        Math.abs(d0.plancherOrdre - plancherCalcule) < 1e-6,
      )
      // LE POINT DU CAS : une DÉCOUPE fait avancer `strokes.length` SANS
      // toucher `nextOrder` — les deux unités divergent, et l'écart s'inverse.
      // la gomme PIXEL de ce build est destructive : elle COUPE le trait en deux
      // morceaux qui héritent de l'`order` du parent (mesuré) — exactement la
      // situation où `strokes.length` avance sans que `nextOrder` bouge.
      await choisirOutil(page, 'gomme')
      await reglerTaille(page, 30)
      const nAvant = d0.traits.length
      const orderAvant = d0.nextOrder
      await tracer(page, cdp, segment(480, 240, 480, 290, 10, 0.9))
      await sleep(page, 400)
      await frame(page, 5)
      const d1 = await doc(page)
      const okDecoupe = j.cas(
        'après une DÉCOUPE : `strokes.length` avance…',
        `> ${nAvant}`,
        `${d1.traits.length}`,
        d1.traits.length > nAvant,
      )
      const okOrder = j.cas(
        '…et `nextOrder` NE bouge PAS (les morceaux prennent un order fractionnaire)',
        `${orderAvant}`,
        `${d1.nextOrder}`,
        d1.nextOrder === orderAvant,
      )
      const ok2 = j.cas(
        'donc `plancherOrdre` suit `nextOrder`, pas `strokes.length` — mesuré en ABSOLU',
        `${plancherCalcule} (inchangé)`,
        `${d1.plancherOrdre} · strokes/1,2M vaudrait ${(d1.traits.length / 1200000).toFixed(5)}`,
        Math.abs(d1.plancherOrdre - plancherCalcule) < 1e-6,
      )
      const ok3 = j.cas(
        'et le plancher est très loin d’être atteint sur ce document',
        '< 0,01',
        `${d1.plancherOrdre}`,
        d1.plancherOrdre < 0.01,
      )
      const cp = j.cas(
        'contre-preuve — un plancher dérivé de `strokes.length` donnerait le même chiffre',
        `${(d1.traits.length / 1200000).toFixed(5)} = ${d1.plancherOrdre}`,
        `${(d1.traits.length / 1200000).toFixed(5)} vs ${d1.plancherOrdre}`,
        Math.abs(d1.traits.length / 1200000 - d1.plancherOrdre) < 1e-9,
        { contrePreuve: true },
      )
      const ok = ok1 && okDecoupe && okOrder && ok2 && ok3 && cp
      return {
        verdict: ok ? 'OK' : 'KO',
        preuve: `nextOrder ${orderAvant}→${d1.nextOrder}, strokes ${nAvant}→${d1.traits.length}, plancherOrdre ${d0.plancherOrdre}→${d1.plancherOrdre} (absolu)`,
        note: 'pousser réellement `nextOrder` à 1,2 M exigerait ~1,2 million de traits : le cas prouve la GRANDEUR (absolue, insensible à la découpe), pas la saturation.',
      }
    },
  },
}
