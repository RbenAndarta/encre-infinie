/**
 * BANC DE LA GESTION DES REPÈRES DANS LA PELLICULE (TP2, bloc 7) — « un appui
 * long sur une carte ouvre le menu Renommer · Mettre à jour avec la vue
 * courante · Dupliquer · Supprimer ; on glisse une carte pour réordonner »
 * (`docs/ui-procreate/5-audit-captures-reda-05-10.md` § 5), puis ⚙ disparaît.
 *
 * Ce qui est prouvé, sur le DOCUMENT (`__encre.reperes()`) et au RENDU (leçon
 * n°83), à 1320×840 et 1470×800, sur `?seed=300` et trois repères posés à
 * trois vues (API, sans vignette), pellicule ouverte :
 *
 *  A. L'APPUI LONG (souris tenue 650 ms, doigt tenu 700 ms, clic droit) ouvre
 *     le menu de la carte, DANS l'écran, au-dessus de la bande, pointe vers la
 *     carte ; six rangées à 13 px, Supprimer en rouge. AUCUN vol : compteur de
 *     vols inchangé ET caméra identique AU BIT, pendant l'appui et après le
 *     relâché. Échap ferme le menu SEUL (la pellicule reste ouverte).
 *  B. Le TAP COURT vole toujours (+1 vol).
 *  C. La MOLETTE fait défiler la bande, et le DOIGT aussi (geste de défilement
 *     tactile) — sans menu ni vol.
 *  D. RENOMMER : Entrée valide (document + carte), Échap annule.
 *  E. DUPLIQUER : même pose (nœud, x, y, zoom, angle), même dossier, juste
 *     APRÈS l'original, « … copie ».
 *  F. METTRE À JOUR : la pose du repère = la vue courante, vignette décodée non
 *     uniforme, caméra inchangée au bit par la capture, la carte est la bleue.
 *  G. SUPPRIMER en deux temps : le premier tap arme (rien n'est supprimé), le
 *     second supprime ; armé puis laissé 4 s, il se désarme sans supprimer.
 *  H. RANGER : « Nouveau dossier » crée le dossier AVEC le repère, un second
 *     repère y est rangé (coché ensuite), « Hors dossier » l'en sort.
 *  I. GLISSER : après l'appui long, 8 étapes de glissé — le fantôme reste sous
 *     la pointe à chaque étape, la bande défilée comprise —, le relâché fixe
 *     l'ordre ; lâcher sur le titre d'un dossier y range.
 *  J. ÉCHAP PENDANT LE GLISSER : le document ne bouge pas, le fantôme part, la
 *     pellicule reste ; le relâché qui suit ne vole pas.
 *  K. DOSSIER : appui long sur son titre → Renommer · Supprimer le dossier ;
 *     supprimer GARDE ses repères (hors dossier) et le DIT.
 *  L. CLAVIER : carte focalisée + Maj+F10 (puis la touche Menu) ouvrent le
 *     menu, focus sur la 1re rangée, ↓ avance ; Échap le ferme seul et rend le
 *     focus à la carte ; ← / → volent encore.
 *  M. SANS ⚙ : ni ⚙ ni l'ancien panneau ; « Copier le lien de la vue » est
 *     dans Actions › Partager et répond ; Actions › Aide › Repères ouvre l'Aide
 *     à sa section, qui parle de l'appui long.
 *  O. LE GLISSER DANS UNE BANDE DÉFILÉE (le portage de `banc:drag-rangees`,
 *     dont le panneau des repères était le sujet) : bande défilée à la
 *     molette, fantôme sous la pointe aux 8 étapes ; la carte atterrit DANS LE
 *     DOCUMENT là où le trait de dépôt l'annonçait, et la bande dit pareil ;
 *     sortie propre (0 fantôme, 0 trait, 0 carte estompée) ; la molette PENDANT
 *     le geste (un mouvement plus tard, le fantôme est sous la pointe, et la
 *     destination annoncée tient) ; DÉSARMEMENT sans rien décider quand la
 *     pellicule se ferme sous le geste, et au mouvement bouton relevé ; et une
 *     carte À VIGNETTE (posée au « + ») se soulève aussi — le glisser natif de
 *     son image annulait le pointeur (contre-preuve : l'image rendue
 *     glissable fait tomber le cas) ; lâchée HORS de la bande, elle n'écrit
 *     rien (G20, la règle du glisser des rangées).
 *  P. LES SORTIES DE TRAVERS (garde TP2) : `pointercancel` en plein glisser
 *     (rien ne reste, ordre inchangé, le tap suivant vole) ; tap sur une AUTRE
 *     carte menu ouvert (il ferme, 0 vol) ; menu ouvert puis plein écran (un
 *     seul Échap en sort) ; menu ouvert puis autre document (il se ferme).
 *  N. PERSISTANCE (sans `?seed`, profil temporaire) : l'ordre fixé par un
 *     glisser est relu tel quel après rechargement (IndexedDB), et il diffère
 *     de l'ordre d'avant.
 *
 * Contre-preuves (leçon n°95) : une caméra poussée de 1e-9 pendant l'appui
 * DOIT faire tomber l'oracle « au bit » ; un fantôme décalé de 30 px DOIT faire
 * tomber l'oracle « sous la pointe » ; un menu poussé hors de l'écran DOIT
 * faire tomber l'oracle « dans l'écran » ; un appui de 150 ms (un tap) NE DOIT
 * PAS ouvrir le menu.
 *
 * Rouge sur la base 041fbd0 (TP1 : l'appui long y est un tap lent, il vole),
 * vert sur TP2. Captures : `ENCRE_PEL_CAPTURES=<dossier>` (+ `ENCRE_PEL_ETIQUETTE`).
 *
 *   ENCRE_URL=http://127.0.0.1:4276 npm run banc:pellicule-gestion
 */

import { jouer, ouvrir } from './harnais.mjs'

const QUERY = process.env.BANC_QUERY ?? '?seed=300'
const TAILLES = (process.env.TAILLES ?? '1320x840,1470x800').split(',').map((t) => t.split('x').map(Number))
const CAPTURES = process.env.ENCRE_PEL_CAPTURES ?? null
const ETIQUETTE = process.env.ENCRE_PEL_ETIQUETTE ?? 'banc'
/** Tenue d'un appui long au banc, en ms RÉELLES : au-delà des 500 ms du code,
 * en deçà des 650 ms de l'appui long natif du toucher. */
const TENUE = 650
const TOL = 1.5

const attendre = (page, ms) => page.waitForTimeout(ms)
const existe = (page, sel) => page.evaluate((s) => document.querySelector(s) !== null, sel)
async function capture(page, T, nom) {
  if (CAPTURES === null) return
  await page.screenshot({ path: `${CAPTURES}/${ETIQUETTE}-${T}-${nom}.png` })
}

/** Le centre (et la boîte) d'un élément, px écran, ou `null`. */
const boite = (page, sel) => page.evaluate((s) => {
  const e = document.querySelector(s)
  if (e === null) return null
  const r = e.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }
}, sel)
const carte = (id) => `#pel-defile .pel-carte[data-id="${id}"]`

const souris = (cdp, type, x, y, buttons = 1, button = 'left') =>
  cdp.send('Input.dispatchMouseEvent', { type, x, y, button, buttons, clickCount: 1, pointerType: 'mouse' })

/** Pose la souris sur `sel`, la TIENT `ms` réelles ; relâche si demandé. */
async function tenir(page, cdp, sel, ms = TENUE, relacher = true) {
  // La carte à l'écran d'abord, comme la main la cherche (la bande défile).
  await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'nearest', inline: 'nearest' }), sel)
  await attendre(page, 80)
  const p = await boite(page, sel)
  if (p === null) return null
  await souris(cdp, 'mousePressed', p.x, p.y)
  await attendre(page, ms)
  if (relacher) {
    await souris(cdp, 'mouseReleased', p.x, p.y, 0)
    await attendre(page, 120)
  }
  return p
}

/** Le menu tel qu'on le VOIT, et la carte qui le porte. */
const menu = (page) => page.evaluate(() => {
  const m = document.getElementById('pel-menu')
  const pel = document.getElementById('pellicule')
  const vu = m !== null && !m.hidden && m.getBoundingClientRect().width > 0 && m.checkVisibility({ opacityProperty: true })
  const c = document.querySelector('#pel-defile [aria-expanded="true"]')
  const r = m?.getBoundingClientRect()
  const rp = pel?.getBoundingClientRect()
  const rc = c?.getBoundingClientRect()
  const sup = vu ? [...m.querySelectorAll('button')].find((b) => /^Supprimer|^Confirmer/.test(b.textContent.trim())) : undefined
  const a = document.activeElement
  return {
    ouvert: vu,
    cle: c?.dataset.cle ?? null,
    rangees: vu ? [...m.querySelectorAll('button')].map((b) => b.textContent.trim()) : [],
    polices: vu ? [...new Set([...m.querySelectorAll('button')].map((b) => getComputedStyle(b).fontSize))] : [],
    supCouleur: sup === undefined ? null : getComputedStyle(sup).color,
    supArme: sup?.classList.contains('arme') === true,
    dedans: vu && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
    auDessus: vu && rp !== undefined && r.bottom <= rp.top + 1,
    pointe: m?.dataset.pointe ?? null,
    // La pointe (le `::before`, `--pointe-x` dans la padding box) vise-t-elle le centre de la carte ?
    viseCarte: vu && rc !== undefined && Math.abs(r.left + m.clientLeft + (parseFloat(getComputedStyle(m).getPropertyValue('--pointe-x')) || 0) + 8 - (rc.left + rc.width / 2)) <= 4,
    pellicule: pel?.classList.contains('ouvert') === true,
    focus: a === null ? null : (m?.contains(a) ? 'menu:' + a.textContent.trim() : (a.dataset?.cle ?? a.id ?? a.tagName)),
    champ: vu ? (m.querySelector('input')?.value ?? null) : null,
  }
})

/** La caméra, au bit : pose locale, angle, cibles. */
const camera = (page) => page.evaluate(() => {
  const c = window.__encre.camera
  return JSON.stringify({ p: c.poseLocale(), a: c.angle, tx: c.tx, ty: c.ty, tz: c.tzoom })
})
const vols = (page) => page.evaluate(() => window.__encre.vol().lances)
const doc = (page) => page.evaluate(() => window.__encre.reperes())
async function attendreArrivee(page) {
  await page.waitForFunction(() => !window.__encre.vol().actif, null, { timeout: 10000 })
  await attendre(page, 450) // fondu de retour (0,2 s) + un pas de suivi (0,1 s), en ms RÉELLES
}
/** Tape une rangée du menu par son libellé (le clic de la souris). */
async function choisir(page, libelle) {
  const l = page.locator('#pel-menu button', { hasText: libelle }).first()
  if ((await l.count()) === 0) return false
  await l.click()
  await attendre(page, 150)
  return true
}
/** Pellicule ouverte, menu fermé. */
async function repos(page) {
  if ((await menu(page)).ouvert) {
    await page.keyboard.press('Escape')
    await attendre(page, 100)
  }
  if (!(await page.evaluate(() => document.getElementById('pellicule')?.classList.contains('ouvert') === true))) {
    await page.click('#btn-reperes')
    await attendre(page, 200)
  }
}
/** Ouvre le menu de `sel` par l'appui long à la souris. */
async function ouvrirMenu(page, cdp, sel) {
  await repos(page)
  await tenir(page, cdp, sel)
  return menu(page)
}

/** Une vignette DÉCODÉE : teintes distinctes (16 niveaux/canal) et part de la
 * dominante — la même mesure que `banc:pellicule`. */
const teintesVignette = (page, id) => page.evaluate(async (i) => {
  const img = document.querySelector(`#pel-defile .pel-carte[data-id="${i}"] img`)
  if (img === null) return null
  const im = new Image()
  im.src = img.getAttribute('src')
  await im.decode()
  const c = document.createElement('canvas')
  c.width = im.naturalWidth
  c.height = im.naturalHeight
  const g = c.getContext('2d', { willReadFrequently: true })
  g.drawImage(im, 0, 0)
  const d = g.getImageData(0, 0, c.width, c.height).data
  const n = new Map()
  for (let k = 0; k < d.length; k += 4) {
    const cle = ((d[k] >> 4) << 8) | ((d[k + 1] >> 4) << 4) | (d[k + 2] >> 4)
    n.set(cle, (n.get(cle) ?? 0) + 1)
  }
  const max = Math.max(...n.values())
  return { w: c.width, teintes: n.size, dominante: +(max / (d.length / 4)).toFixed(4) }
}, id)

const LIBELLES = ['Renommer', 'Mettre à jour avec la vue', 'Dupliquer', 'Copier le lien', 'Ranger dans… ›', 'Supprimer']

await jouer('BANC GESTION DES REPÈRES (TP2) — l\'appui long, le menu, le glisser, ⚙ retiré', async (j) => {
  for (const [W, H] of TAILLES) {
    const T = `${W}×${H}`
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await attendre(page, 500)
      const decor = await page.evaluate(([w, h]) => {
        const E = window.__encre, c = E.camera
        E.reperesOps.ajouter('Départ')
        c.zoomAtDirect(w * 0.3, h * 0.35, 6)
        E.reperesOps.ajouter('Coin')
        c.zoomAtDirect(w * 0.7, h * 0.6, 1 / 30)
        E.reperesOps.ajouter('Loin')
        return E.reperes().reperes.map((r) => ({ id: r.id, nom: r.nom }))
      }, [W, H])
      if (decor.length !== 3) throw new Error(`décor : 3 repères attendus, ${decor.length} mesurés`)
      const [loin, coin, depart] = decor
      await page.click('#btn-reperes')
      await attendre(page, 250)
      const pelOk = await existe(page, carte(coin.id))
      j.cas(`${T} · prémisse : pellicule ouverte, une carte par repère`, 'cartes Loin, Coin, Départ', pelOk, pelOk)

      /* ══ A. L'APPUI LONG ══ */
      const cam0 = await camera(page)
      const v0 = await vols(page)
      await tenir(page, cdp, carte(coin.id), TENUE, false)
      const mPendant = await menu(page)
      const camP = await camera(page)
      const vP = await vols(page)
      j.cas(`${T} · A1 · souris tenue ${TENUE} ms sur « Coin » : son MENU s'ouvre, sans vol, caméra identique au bit`, 'menu de r' + coin.id + ' · 0 vol · caméra =',
        { menu: mPendant.ouvert, cle: mPendant.cle, vols: vP - v0, camera: camP === cam0 }, mPendant.ouvert && mPendant.cle === `r${coin.id}` && vP === v0 && camP === cam0)
      const pc = await boite(page, carte(coin.id))
      await souris(cdp, 'mouseReleased', pc?.x ?? 0, pc?.y ?? 0, 0)
      await attendre(page, 250)
      const mApres = await menu(page)
      const camA = await camera(page)
      const vA = await vols(page)
      j.cas(`${T} · A2 · au relâché : le menu reste, toujours AUCUN vol, caméra identique au bit`, 'menu ouvert · 0 vol · caméra =',
        { menu: mApres.ouvert, vols: vA - v0, camera: camA === cam0 }, mApres.ouvert && vA === v0 && camA === cam0)
      j.cas(`${T} · A3 · six rangées, dans l'ordre, à 13 px ; Supprimer en ROUGE`, LIBELLES.join(' · ') + ' · 13px · rgb(255, 69, 58)',
        { rangees: mApres.rangees.join(' · '), polices: mApres.polices, sup: mApres.supCouleur },
        mApres.rangees.join('|') === LIBELLES.join('|') && mApres.polices.length === 1 && mApres.polices[0] === '13px' && mApres.supCouleur === 'rgb(255, 69, 58)')
      j.cas(`${T} · A4 · le menu est DANS l'écran, AU-DESSUS de la bande, sa pointe vise la carte (±4 px)`, 'dedans · au-dessus · pointe bas sur la carte',
        { dedans: mApres.dedans, auDessus: mApres.auDessus, pointe: mApres.pointe, vise: mApres.viseCarte },
        mApres.dedans && mApres.auDessus && mApres.pointe === 'bas' && mApres.viseCarte)
      await capture(page, T, '1-menu')
      // Contre-preuve : le même menu poussé hors de l'écran.
      const horsEcran = await page.evaluate(() => {
        const m = document.getElementById('pel-menu')
        if (m === null || m.hidden) return null
        const avant = m.style.translate
        m.style.translate = '0 -2000px'
        const r = m.getBoundingClientRect()
        const dedans = r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight
        m.style.translate = avant
        return dedans
      })
      j.cas(`${T} · ⊘1 · menu poussé de 2000 px : l'oracle « dans l'écran »`, 'dedans', horsEcran, horsEcran === true, { contrePreuve: true })
      await page.keyboard.press('Escape')
      await attendre(page, 150)
      const mEsc = await menu(page)
      j.cas(`${T} · A5 · Échap ferme le menu SEUL : pellicule ouverte, focus rendu à la carte`, 'menu fermé · pellicule ouverte · focus r' + coin.id,
        { avant: mApres.ouvert, menu: mEsc.ouvert, pellicule: mEsc.pellicule, focus: mEsc.focus }, mApres.ouvert && !mEsc.ouvert && mEsc.pellicule && mEsc.focus === `r${coin.id}`)
      // Contre-preuve d'instrument : la caméra poussée de 1e-9 pendant l'appui.
      const camS0 = await camera(page)
      await tenir(page, cdp, carte(coin.id), TENUE, false)
      await page.evaluate(() => { window.__encre.camera.tx += 1e-9 })
      const camS1 = await camera(page)
      await page.evaluate(() => { window.__encre.camera.tx -= 1e-9 })
      const pS = await boite(page, carte(coin.id))
      await souris(cdp, 'mouseReleased', pS?.x ?? 0, pS?.y ?? 0, 0)
      await attendre(page, 120)
      j.cas(`${T} · ⊘2 · caméra poussée de 1e-9 pendant l'appui : l'oracle « au bit »`, 'caméra =', camS1 === camS0 ? 'identique' : 'différente', camS1 === camS0, { contrePreuve: true })
      await repos(page)
      // Au DOIGT : un appui tenu 700 ms (geste tactile synthétisé).
      const camT0 = await camera(page)
      const vT0 = await vols(page)
      const pt = await boite(page, carte(loin.id))
      let tactile = true
      try {
        await cdp.send('Input.synthesizeTapGesture', { x: pt.x, y: pt.y, duration: 700, tapCount: 1, gestureSourceType: 'touch' })
      } catch { tactile = false }
      await attendre(page, 250)
      const mT = await menu(page)
      j.cas(`${T} · A6 · au DOIGT, tenu 700 ms sur « Loin » : son menu, sans vol, caméra identique au bit`, 'menu de r' + loin.id + ' · 0 vol',
        { tactile, menu: mT.ouvert, cle: mT.cle, vols: (await vols(page)) - vT0, camera: (await camera(page)) === camT0 },
        tactile && mT.ouvert && mT.cle === `r${loin.id}` && (await vols(page)) === vT0 && (await camera(page)) === camT0)
      // Au doigt, le navigateur rend le focus à la carte APRÈS l'ouverture :
      // Échap doit fermer le menu seul quand même.
      await page.keyboard.press('Escape')
      await attendre(page, 150)
      const mTE = await menu(page)
      j.cas(`${T} · A7 · après l'appui au doigt, Échap ferme le menu SEUL (la pellicule reste)`, 'menu fermé · pellicule ouverte',
        { avant: mT.ouvert, menu: mTE.ouvert, pellicule: mTE.pellicule }, mT.ouvert && !mTE.ouvert && mTE.pellicule)
      await repos(page)
      // Clic DROIT.
      const vR0 = await vols(page)
      await page.click(carte(depart.id), { button: 'right' })
      await attendre(page, 200)
      const mR = await menu(page)
      j.cas(`${T} · A8 · clic DROIT sur « Départ » : son menu, sans vol`, 'menu de r' + depart.id + ' · 0 vol',
        { menu: mR.ouvert, cle: mR.cle, vols: (await vols(page)) - vR0 }, mR.ouvert && mR.cle === `r${depart.id}` && (await vols(page)) === vR0)
      await repos(page)
      // Un appui de 150 ms N'EST PAS un appui long.
      await tenir(page, cdp, carte(depart.id), 150, false)
      const mCourt = await menu(page)
      const pd = await boite(page, carte(depart.id))
      await souris(cdp, 'mouseReleased', pd.x, pd.y, 0)
      await attendre(page, 60)
      j.cas(`${T} · ⊘3 · tenu 150 ms : PAS de menu (l'oracle A1 sait dire non)`, 'menu ouvert', mCourt.ouvert, mCourt.ouvert, { contrePreuve: true })

      /* ══ B. LE TAP COURT VOLE ══ */
      // (Le relâché de ⊘3 EST un tap court : il a lancé le vol vers « Départ ».)
      const vB0 = await vols(page)
      await attendreArrivee(page)
      await page.click(carte(coin.id))
      await attendre(page, 40)
      const vB1 = await vols(page)
      const mB = await menu(page)
      j.cas(`${T} · B1 · le TAP court sur une carte VOLE toujours (A36), sans menu`, '+1 vol · menu fermé', { vols: vB1 - vB0, menu: mB.ouvert }, vB1 - vB0 === 1 && !mB.ouvert)
      await attendreArrivee(page)

      /* ══ C. LE DÉFILEMENT ══ */
      await page.evaluate(() => { for (let i = 0; i < 24; i++) window.__encre.reperesOps.ajouter('Rangée ' + i) })
      await attendre(page, 200)
      const bd = await boite(page, '#pel-defile')
      const zC = await page.evaluate(() => window.__encre.camera.tzoom)
      await page.evaluate(() => { document.getElementById('pel-defile').scrollLeft = 0 })
      await page.mouse.move(bd.x, bd.y)
      await page.mouse.wheel(0, 300)
      await attendre(page, 250)
      const sC1 = await page.evaluate(() => ({ x: document.getElementById('pel-defile').scrollLeft, z: window.__encre.camera.tzoom }))
      j.cas(`${T} · C1 · molette verticale sur la bande : défilement HORIZONTAL, la toile ne zoome pas`, 'scrollLeft > 0 · zoom =', sC1, sC1.x > 0 && sC1.z === zC)
      await page.evaluate(() => { document.getElementById('pel-defile').scrollLeft = 0 })
      await attendre(page, 100)
      const vC0 = await vols(page)
      let glisseOk = true
      try {
        await cdp.send('Input.synthesizeScrollGesture', { x: Math.round(bd.x), y: Math.round(bd.y), xDistance: -300, yDistance: 0, gestureSourceType: 'touch', speed: 1200 })
      } catch { glisseOk = false }
      await attendre(page, 400)
      const sC2 = await page.evaluate(() => document.getElementById('pel-defile').scrollLeft)
      const mC = await menu(page)
      j.cas(`${T} · C2 · le DOIGT fait défiler la bande (geste tactile) — ni menu ni vol`, 'scrollLeft > 100 · menu fermé · 0 vol',
        { geste: glisseOk, scrollLeft: sC2, menu: mC.ouvert, vols: (await vols(page)) - vC0 }, glisseOk && sC2 > 100 && !mC.ouvert && (await vols(page)) === vC0)
      await page.evaluate(() => { document.getElementById('pel-defile').scrollLeft = 0 })
      await attendre(page, 100)

      /* ══ D. RENOMMER ══ */
      await ouvrirMenu(page, cdp, carte(coin.id))
      await choisir(page, 'Renommer')
      const mD = await menu(page)
      j.cas(`${T} · D1 · « Renommer » : un champ, avec le nom, focalisé`, 'champ « Coin » focalisé', { champ: mD.champ, focus: mD.focus },
        mD.champ === 'Coin' && (await page.evaluate(() => document.activeElement?.tagName === 'INPUT')))
      await page.keyboard.press('ControlOrMeta+A')
      await page.keyboard.type('Atelier')
      await page.keyboard.press('Enter')
      await attendre(page, 150)
      const nD = await page.evaluate((id) => ({ doc: window.__encre.reperes().reperes.find((r) => r.id === id)?.nom, carte: document.querySelector(`#pel-defile .pel-carte[data-id="${id}"] .pel-nom`)?.textContent }), coin.id)
      const mD2 = await menu(page)
      j.cas(`${T} · D2 · Entrée VALIDE : document et carte renommés, menu fermé`, 'Atelier · Atelier · fermé', { ...nD, menu: mD2.ouvert }, nD.doc === 'Atelier' && nD.carte === 'Atelier' && !mD2.ouvert)
      await ouvrirMenu(page, cdp, carte(coin.id))
      await choisir(page, 'Renommer')
      await page.keyboard.press('ControlOrMeta+A')
      await page.keyboard.type('Brouillon')
      await page.keyboard.press('Escape')
      await attendre(page, 150)
      const nE = await page.evaluate((id) => window.__encre.reperes().reperes.find((r) => r.id === id)?.nom, coin.id)
      const mD3 = await menu(page)
      j.cas(`${T} · D3 · Échap ANNULE : le nom reste, menu fermé, pellicule ouverte`, 'Atelier · fermé · pellicule', { nom: nE, menu: mD3.ouvert, pellicule: mD3.pellicule },
        nE === 'Atelier' && !mD3.ouvert && mD3.pellicule)

      /* ══ E. DUPLIQUER ══ */
      await ouvrirMenu(page, cdp, carte(coin.id))
      const e0 = await doc(page)
      await choisir(page, 'Dupliquer')
      const e1 = await doc(page)
      const iE = e1.reperes.findIndex((r) => r.id === coin.id)
      const o = e1.reperes[iE]
      const c = e1.reperes[iE + 1]
      const memePose = c !== undefined && c.id !== coin.id && !e0.reperes.some((r) => r.id === c.id) &&
        c.x === o.x && c.y === o.y && c.zoom === o.zoom && c.angle === o.angle && (c.nd ?? 0) === (o.nd ?? 0) && c.dossierId === o.dossierId
      j.cas(`${T} · E1 · « Dupliquer » : un repère NEUF juste après l'original, même pose et même dossier, « … copie »`, 'Atelier copie, pose identique',
        { n: e1.reperes.length - e0.reperes.length, nom: c?.nom, memePose }, e1.reperes.length - e0.reperes.length === 1 && memePose && c.nom === 'Atelier copie')
      const ordreCartes = await page.evaluate(() => [...document.querySelectorAll('#pel-defile .pel-carte[data-id]')].map((x) => Number(x.dataset.id)))
      j.cas(`${T} · E2 · … et sa carte est juste après celle de l'original dans la bande`, 'adjacentes', ordreCartes.slice(0, 6),
        memePose && ordreCartes.indexOf(c.id) === ordreCartes.indexOf(coin.id) + 1)

      /* ══ F. METTRE À JOUR AVEC LA VUE ══ */
      // Une vue qui MONTRE de l'encre (la vue globale, un peu zoomée) et
      // qu'aucun repère ne porte : la vignette doit pouvoir être non uniforme.
      await page.evaluate(() => window.__encre.reperesOps.allerPredefini('globale'))
      await attendreArrivee(page)
      await page.evaluate(([w, h]) => { window.__encre.camera.zoomAtDirect(w * 0.5, h * 0.45, 1.5) }, [W, H])
      await attendre(page, 400)
      await ouvrirMenu(page, cdp, carte(depart.id))
      const camF0 = await camera(page)
      await choisir(page, 'Mettre à jour avec la vue')
      await attendre(page, 150)
      const camF1 = await camera(page)
      const f = await page.evaluate((id) => {
        const E = window.__encre
        const r = E.reperes().reperes.find((x) => x.id === id)
        const p = E.camera.poseLocale()
        return { ok: r !== undefined && (r.nd ?? 0) === p.nd && Math.abs(r.x - p.x) * p.z <= 1e-6 && Math.abs(r.y - p.y) * p.z <= 1e-6 && Math.abs(r.zoom / p.z - 1) < 1e-9, ici: document.querySelector('#pel-defile .pel-carte.ici')?.dataset.id }
      }, depart.id)
      const tvF = await teintesVignette(page, depart.id)
      j.cas(`${T} · F1 · « Mettre à jour » : la pose du repère EST la vue courante, la carte est la bleue`, 'pose = vue · ici = r' + depart.id, f,
        f.ok && f.ici === String(depart.id))
      j.cas(`${T} · F2 · … sa vignette est la vue (décodée : ≥ 3 teintes, aucune à 99,5 %) ; caméra inchangée au bit`, 'vignette non uniforme · caméra =',
        { vignette: tvF, camera: camF1 === camF0 }, tvF !== null && tvF.w >= 200 && tvF.teintes >= 3 && tvF.dominante < 0.995 && camF1 === camF0)
      await capture(page, T, '2-mise-a-jour')

      /* ══ G. SUPPRIMER EN DEUX TEMPS ══ */
      const cible = e1.reperes[iE + 1]?.id ?? coin.id // la copie
      await ouvrirMenu(page, cdp, carte(cible))
      const nG0 = (await doc(page)).reperes.length
      await choisir(page, 'Supprimer')
      const mG1 = await menu(page)
      const nG1 = (await doc(page)).reperes.length
      j.cas(`${T} · G1 · premier tap sur « Supprimer » : rien n'est supprimé, la rangée ARME (« Confirmer… », cernée de rouge)`, 'n inchangé · armée',
        { n: nG1 - nG0, rangees: mG1.rangees.slice(-1), arme: mG1.supArme }, nG1 === nG0 && mG1.ouvert && mG1.supArme && mG1.rangees.at(-1) === 'Confirmer la suppression')
      await choisir(page, 'Confirmer la suppression')
      const dG = await doc(page)
      const mG2 = await menu(page)
      j.cas(`${T} · G2 · second tap : le repère est supprimé, sa carte disparaît, le menu se ferme`, '−1 · carte absente · fermé',
        { n: dG.reperes.length - nG0, carte: await existe(page, carte(cible)), menu: mG2.ouvert }, dG.reperes.length === nG0 - 1 && !dG.reperes.some((r) => r.id === cible) && !(await existe(page, carte(cible))) && !mG2.ouvert)
      await ouvrirMenu(page, cdp, carte(depart.id))
      await choisir(page, 'Supprimer')
      await attendre(page, 4300)
      const mG3 = await menu(page)
      const nG3 = (await doc(page)).reperes.some((r) => r.id === depart.id)
      j.cas(`${T} · G3 · armé puis laissé 4 s : il se DÉSARME, sans rien supprimer`, '« Supprimer » · présent', { rangee: mG3.rangees.at(-1), arme: mG3.supArme, present: nG3 },
        mG3.rangees.at(-1) === 'Supprimer' && !mG3.supArme && nG3)
      await repos(page)

      /* ══ H. RANGER ══ */
      await ouvrirMenu(page, cdp, carte(loin.id))
      await choisir(page, 'Ranger dans')
      const mH0 = await menu(page)
      j.cas(`${T} · H0 · « Ranger dans… » : sa page — retour, Hors dossier (coché), Nouveau dossier`, '‹ Ranger dans… · ✓Hors dossier · Nouveau dossier',
        mH0.rangees, mH0.rangees[0] === '‹ Ranger dans…' && mH0.rangees.includes('✓Hors dossier') && mH0.rangees.includes('Nouveau dossier'))
      await choisir(page, 'Nouveau dossier')
      const dH1 = await doc(page)
      const rL = dH1.reperes.find((r) => r.id === loin.id)
      const dos = dH1.dossiers.find((d) => d.id === rL?.dossierId)
      j.cas(`${T} · H1 · « Nouveau dossier » : un dossier créé AVEC « Loin » dedans, et son groupe titré dans la bande`, 'dossier + groupe',
        { dossier: dos?.nom ?? null, groupe: dos === undefined ? false : await existe(page, `#pel-defile .pel-dossier[data-dossier="${dos.id}"] .pel-carte[data-id="${loin.id}"]`) },
        dos !== undefined && (await existe(page, `#pel-defile .pel-dossier[data-dossier="${dos.id}"] .pel-carte[data-id="${loin.id}"]`)))
      await ouvrirMenu(page, cdp, carte(coin.id))
      await choisir(page, 'Ranger dans')
      if (dos !== undefined) await choisir(page, dos.nom)
      const dH2 = await doc(page)
      const membres = dH2.reperes.filter((r) => r.dossierId === dos?.id).map((r) => r.id)
      j.cas(`${T} · H2 · « Atelier » rangé dans ce dossier : deux membres, consécutifs`, `[${loin.id},${coin.id}]`, membres,
        membres.length === 2 && membres.includes(coin.id) && membres.includes(loin.id))
      await ouvrirMenu(page, cdp, carte(coin.id))
      await choisir(page, 'Ranger dans')
      const mH3 = await menu(page)
      j.cas(`${T} · H3 · la page coche le dossier courant`, `✓${dos?.nom}`, mH3.rangees, dos !== undefined && mH3.rangees.includes(`✓${dos.nom}`) && mH3.rangees.includes('Hors dossier'))
      await choisir(page, 'Hors dossier')
      const dH4 = await doc(page)
      j.cas(`${T} · H4 · « Hors dossier » : « Atelier » sort, le dossier garde « Loin »`, 'hors · Loin dedans',
        { coin: dH4.reperes.find((r) => r.id === coin.id)?.dossierId ?? null, loin: dH4.reperes.find((r) => r.id === loin.id)?.dossierId ?? null },
        dos !== undefined && dH4.reperes.find((r) => r.id === coin.id)?.dossierId === undefined && dH4.reperes.find((r) => r.id === loin.id)?.dossierId === dos.id)
      await capture(page, T, '3-dossier')

      /* ══ I. GLISSER POUR RÉORDONNER ══ */
      await repos(page)
      await page.evaluate(() => { document.getElementById('pel-defile').scrollLeft = 0 })
      await attendre(page, 100)
      // Les trois premières cartes HORS dossier, dans l'ordre de la bande.
      const hors = await page.evaluate(() => [...document.querySelectorAll('#pel-defile > .pel-carte[data-id]')].map((x) => Number(x.dataset.id)))
      const [g1, g2, g3] = hors
      const pg1 = await boite(page, carte(g1))
      const pg3 = await boite(page, carte(g3))
      const ordreI0 = (await doc(page)).reperes.map((r) => r.id)
      await souris(cdp, 'mousePressed', pg1.x, pg1.y)
      await attendre(page, TENUE)
      const ecarts = []
      // 8 étapes vers la droite, jusqu'à passer le centre de la 3e carte.
      const fin = pg3.x + pg3.w * 0.3
      for (let k = 1; k <= 8; k++) {
        const x = pg1.x + ((fin - pg1.x) * k) / 8
        const y = pg1.y - 6 * Math.sin((k / 8) * Math.PI)
        await souris(cdp, 'mouseMoved', x, y)
        await attendre(page, 40)
        const f = await page.evaluate(() => {
          const g = document.querySelector('#pel-fantome .pel-carte')
          if (g === null) return null
          const r = g.getBoundingClientRect()
          return { l: r.left, t: r.top }
        })
        ecarts.push(f === null ? null : +Math.max(Math.abs(f.l - (x - (pg1.x - pg1.l))), Math.abs(f.t - (y - (pg1.y - pg1.t)))).toFixed(2))
      }
      const enGlisse = await page.evaluate(() => ({ fantome: document.getElementById('pel-fantome') !== null, depot: document.getElementById('pel-depot')?.hidden === false, estompee: document.querySelector('#pel-defile .pel-carte.glisse') !== null, menu: document.getElementById('pel-menu')?.hidden === false }))
      j.cas(`${T} · I1 · tenu puis glissé (8 étapes) : le menu se ferme, la carte se SOULÈVE — fantôme sous la pointe à chaque étape (≤ ${TOL} px)`, 'fantôme · trait de dépôt · originale estompée',
        { ecarts, ...enGlisse }, ecarts.every((e) => e !== null && e <= TOL) && enGlisse.fantome && enGlisse.depot && enGlisse.estompee && !enGlisse.menu)
      // Contre-preuve : le fantôme décalé de 30 px.
      const decale = await page.evaluate(() => {
        const g = document.getElementById('pel-fantome')
        if (g === null) return null
        const avant = g.style.translate
        g.style.translate = '30px 0'
        const r = g.querySelector('.pel-carte').getBoundingClientRect()
        g.style.translate = avant
        return r.left
      })
      const xFin = pg1.x + (fin - pg1.x)
      j.cas(`${T} · ⊘4 · fantôme décalé de 30 px : l'oracle « sous la pointe »`, `≤ ${TOL} px`, decale === null ? null : +Math.abs(decale - (xFin - (pg1.x - pg1.l))).toFixed(2),
        decale !== null && Math.abs(decale - (xFin - (pg1.x - pg1.l))) <= TOL, { contrePreuve: true })
      await capture(page, T, '4-glisser')
      const vI0 = await vols(page)
      await souris(cdp, 'mouseReleased', fin, pg1.y, 0)
      await attendre(page, 250)
      const ordreI1 = (await doc(page)).reperes.map((r) => r.id)
      const attendu = ordreI0.filter((x) => x !== g1)
      attendu.splice(attendu.indexOf(g3) + 1, 0, g1)
      j.cas(`${T} · I2 · le relâché FIXE l'ordre : la 1re carte passe après la 3e (document), sans vol`, attendu.slice(0, 5).join(','),
        { ordre: ordreI1.slice(0, 5).join(','), vols: (await vols(page)) - vI0, fantome: await existe(page, '#pel-fantome') },
        ordreI1.join() === attendu.join() && (await vols(page)) === vI0 && !(await existe(page, '#pel-fantome')))
      const cartesI = await page.evaluate(() => [...document.querySelectorAll('#pel-defile .pel-carte[data-id]')].map((x) => Number(x.dataset.id)))
      j.cas(`${T} · I3 · … et la bande le montre`, 'g2, g3, g1', cartesI.filter((x) => [g1, g2, g3].includes(x)).join(','),
        cartesI.filter((x) => [g1, g2, g3].includes(x)).join() === [g2, g3, g1].join())
      // Lâcher sur le TITRE d'un dossier : rangé dedans. Le titre au milieu de
      // la bande (loin des bords qui la font défiler), et la carte hors dossier
      // visible la plus proche de lui.
      if (dos !== undefined) await page.evaluate((id) => document.querySelector(`#pel-defile .pel-dossier-titre[data-cle="d${id}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center' }), dos.id)
      await attendre(page, 120)
      const titre = dos === undefined ? null : await boite(page, `#pel-defile .pel-dossier-titre[data-cle="d${dos.id}"]`)
      const gI4 = titre === null ? null : await page.evaluate((tx) => {
        const b = document.getElementById('pel-defile').getBoundingClientRect()
        let best = null
        for (const c of document.querySelectorAll('#pel-defile > .pel-carte[data-id]')) {
          const r = c.getBoundingClientRect()
          if (r.left < b.left + 60 || r.right > b.right - 60) continue
          if (best === null || Math.abs(r.left - tx) < Math.abs(best.x - tx)) best = { id: Number(c.dataset.id), x: r.left }
        }
        return best?.id ?? null
      }, titre.x)
      const pg2 = gI4 === null ? null : await boite(page, carte(gI4))
      if (titre !== null && pg2 !== null) {
        await souris(cdp, 'mousePressed', pg2.x, pg2.y)
        await attendre(page, TENUE)
        for (let k = 1; k <= 8; k++) {
          await souris(cdp, 'mouseMoved', pg2.x + ((titre.x - pg2.x) * k) / 8, pg2.y)
          await attendre(page, 30)
        }
        const allume = await page.evaluate((id) => document.querySelector(`#pel-defile .pel-dossier-titre[data-cle="d${id}"]`)?.classList.contains('depot') === true, dos.id)
        await souris(cdp, 'mouseReleased', titre.x, pg2.y, 0)
        await attendre(page, 250)
        const dI = await doc(page)
        j.cas(`${T} · I4 · lâchée sur le TITRE du dossier (allumé pendant le survol) : la carte y est RANGÉE`, 'titre allumé · dans le dossier',
          { allume, dossier: dI.reperes.find((r) => r.id === gI4)?.dossierId ?? null }, allume && dI.reperes.find((r) => r.id === gI4)?.dossierId === dos.id)
      } else j.cas(`${T} · I4 · prémisse : un titre de dossier et une carte à y glisser`, 'présents', { titre, pg2 }, false)

      /* ══ J. ÉCHAP PENDANT LE GLISSER ══ */
      await repos(page)
      await page.evaluate(() => { document.getElementById('pel-defile').scrollLeft = 0 })
      await attendre(page, 100)
      const hors2 = await page.evaluate(() => [...document.querySelectorAll('#pel-defile > .pel-carte[data-id]')].map((x) => Number(x.dataset.id)))
      const pj = await boite(page, carte(hors2[0]))
      const pj2 = await boite(page, carte(hors2[2]))
      const ordreJ0 = (await doc(page)).reperes.map((r) => `${r.id}:${r.dossierId ?? '-'}`).join()
      const vJ0 = await vols(page)
      await souris(cdp, 'mousePressed', pj.x, pj.y)
      await attendre(page, TENUE)
      for (let k = 1; k <= 4; k++) {
        await souris(cdp, 'mouseMoved', pj.x + ((pj2.x - pj.x) * k) / 4, pj.y)
        await attendre(page, 30)
      }
      const avantEsc = await existe(page, '#pel-fantome')
      await page.keyboard.press('Escape')
      await attendre(page, 120)
      const jApres = await page.evaluate(() => ({ fantome: document.getElementById('pel-fantome') !== null, depot: document.getElementById('pel-depot') !== null, estompee: document.querySelector('#pel-defile .pel-carte.glisse') !== null, pellicule: document.getElementById('pellicule').classList.contains('ouvert') }))
      // La pointe bouge encore puis se relâche : rien ne repart, rien ne vole.
      await souris(cdp, 'mouseMoved', pj2.x + 40, pj.y)
      await souris(cdp, 'mouseReleased', pj.x, pj.y, 0)
      await attendre(page, 250)
      const ordreJ1 = (await doc(page)).reperes.map((r) => `${r.id}:${r.dossierId ?? '-'}`).join()
      j.cas(`${T} · J1 · Échap PENDANT le glisser : le document ne bouge pas, fantôme et trait partis, pellicule ouverte ; le relâché ne vole pas`,
        'ordre = · rien à l\'écran · pellicule · 0 vol', { avantEsc, ...jApres, ordre: ordreJ1 === ordreJ0, vols: (await vols(page)) - vJ0, fantomeFin: await existe(page, '#pel-fantome') },
        avantEsc && !jApres.fantome && !jApres.depot && !jApres.estompee && jApres.pellicule && ordreJ1 === ordreJ0 && (await vols(page)) === vJ0 && !(await existe(page, '#pel-fantome')))

      /* ══ K. LE DOSSIER ══ */
      await repos(page)
      const selTitre = dos === undefined ? null : `#pel-defile .pel-dossier-titre[data-cle="d${dos.id}"]`
      const mK = selTitre === null ? { ouvert: false, rangees: [] } : await ouvrirMenu(page, cdp, selTitre)
      j.cas(`${T} · K1 · appui long sur le TITRE d'un dossier : Renommer · Supprimer le dossier (rouge)`, 'Renommer · Supprimer le dossier',
        { rangees: mK.rangees, sup: mK.supCouleur, cle: mK.cle }, mK.ouvert && mK.rangees.join('|') === 'Renommer|Supprimer le dossier' && mK.supCouleur === 'rgb(255, 69, 58)')
      await choisir(page, 'Renommer')
      await page.keyboard.press('ControlOrMeta+A')
      await page.keyboard.type('Voyage')
      await page.keyboard.press('Enter')
      await attendre(page, 150)
      const dK = await doc(page)
      j.cas(`${T} · K2 · le dossier se RENOMME (document et titre)`, 'Voyage', { doc: dK.dossiers.find((d) => d.id === dos?.id)?.nom, titre: selTitre === null ? null : await page.evaluate((s) => document.querySelector(s)?.textContent, selTitre) },
        dK.dossiers.find((d) => d.id === dos?.id)?.nom === 'Voyage' && selTitre !== null && (await page.evaluate((s) => document.querySelector(s)?.textContent?.endsWith('Voyage') === true, selTitre)))
      const membresK = dK.reperes.filter((r) => r.dossierId === dos?.id).map((r) => r.id)
      const nK0 = dK.reperes.length
      if (selTitre !== null) await ouvrirMenu(page, cdp, selTitre)
      await choisir(page, 'Supprimer le dossier')
      const nK1 = (await doc(page)).dossiers.length
      await page.evaluate(() => { window.__toasts = []; const t = document.getElementById('toast'); if (t) new MutationObserver(() => window.__toasts.push(t.textContent)).observe(t, { childList: true, characterData: true, subtree: true }) })
      await choisir(page, 'Confirmer')
      await attendre(page, 100)
      const dK2 = await doc(page)
      const toastK = await page.evaluate(() => (window.__toasts ?? []).join(' | ') || document.getElementById('toast')?.textContent || '')
      j.cas(`${T} · K3 · « Supprimer le dossier » (deux temps) : le dossier part, ses ${membresK.length} repères RESTENT hors dossier, et le message le dit`,
        'dossier absent · repères présents, hors dossier · « restent »',
        { armeSansEffet: nK1 === dK.dossiers.length, dossier: dK2.dossiers.some((d) => d.id === dos?.id), n: dK2.reperes.length - nK0, membres: membresK.map((id) => dK2.reperes.find((r) => r.id === id)?.dossierId ?? 'hors'), toast: toastK },
        nK1 === dK.dossiers.length && !dK2.dossiers.some((d) => d.id === dos?.id) && dK2.reperes.length === nK0 && membresK.length >= 2 &&
        membresK.every((id) => { const r = dK2.reperes.find((x) => x.id === id); return r !== undefined && r.dossierId === undefined }) && /restent/.test(toastK))

      /* ══ L. LE CLAVIER ══ */
      await repos(page)
      await page.evaluate(() => { document.getElementById('pel-defile').scrollLeft = 0 })
      const premier = await page.evaluate(() => Number(document.querySelector('#pel-defile .pel-carte[data-id]').dataset.id))
      // Le focus au CLAVIER (Tab depuis la carte d'avant), comme la main.
      await page.evaluate(() => document.querySelector('#pel-defile .pel-carte.predefini[data-cle="globale"]').focus())
      await page.keyboard.press('Tab')
      const fL = await page.evaluate(() => document.activeElement?.dataset?.cle ?? null)
      await page.keyboard.press('Shift+F10')
      await attendre(page, 150)
      const mL = await menu(page)
      await page.keyboard.press('ArrowDown')
      const mL2 = await menu(page)
      j.cas(`${T} · L1 · carte focalisée au Tab + Maj+F10 : son menu, focus sur « Renommer » ; ↓ passe à la suivante`, `r${premier} · menu:Renommer → menu:Mettre à jour avec la vue`,
        { focus: fL, menu: mL.cle, f1: mL.focus, f2: mL2.focus }, fL === `r${premier}` && mL.ouvert && mL.cle === `r${premier}` && mL.focus === 'menu:Renommer' && mL2.focus === 'menu:Mettre à jour avec la vue')
      await page.keyboard.press('Escape')
      await attendre(page, 120)
      const mL3 = await menu(page)
      j.cas(`${T} · L2 · Échap : le menu SEUL se ferme, focus rendu à la carte, pellicule ouverte`, `fermé · r${premier} · ouverte`, { menu: mL3.ouvert, focus: mL3.focus, pellicule: mL3.pellicule },
        !mL3.ouvert && mL3.focus === `r${premier}` && mL3.pellicule)
      await page.keyboard.press('ContextMenu')
      await attendre(page, 150)
      const mL4 = await menu(page)
      j.cas(`${T} · L3 · la touche Menu ouvre aussi le menu de la carte focalisée`, `r${premier}`, { menu: mL4.ouvert, cle: mL4.cle }, mL4.ouvert && mL4.cle === `r${premier}`)
      await page.keyboard.press('Escape')
      await attendre(page, 120)
      // ← / → après le menu : sur une carte du MILIEU (elle a un voisin de
      // chaque côté), rejointe au tap, focalisée, son menu ouvert puis fermé.
      await repos(page)
      const milieu = await page.evaluate(() => Number([...document.querySelectorAll('#pel-defile > .pel-carte[data-id]')][2]?.dataset.id))
      await page.click(carte(milieu))
      await attendreArrivee(page)
      await page.evaluate((s) => document.querySelector(s)?.focus(), carte(milieu))
      await page.keyboard.press('Shift+F10')
      await attendre(page, 120)
      const mL5 = await menu(page)
      await page.keyboard.press('Escape')
      await attendre(page, 120)
      const vL0 = await vols(page)
      await page.keyboard.press('ArrowRight')
      await attendre(page, 60)
      const vL1 = await vols(page)
      await attendreArrivee(page)
      const voisin = await page.evaluate((m) => { const ids = [...document.querySelectorAll('#pel-defile .pel-carte[data-id]')].map((x) => Number(x.dataset.id)); return ids[ids.indexOf(m) + 1] }, milieu)
      const iciL = await page.evaluate(() => document.querySelector('#pel-defile .pel-carte.ici')?.dataset.id ?? null)
      // Les « Rangée » sont posées à la MÊME vue : le voyage n'y vole pas (même
      // pose, `lancerVol` refuse), c'est la carte bleue qui prouve que → a agi.
      j.cas(`${T} · L4 · menu ouvert puis fermé à Échap, carte focalisée : → passe encore au repère voisin`, `menu r${milieu} · ici = r${voisin}`,
        { menu: mL5.cle, vols: vL1 - vL0, ici: iciL }, mL5.cle === `r${milieu}` && iciL === String(voisin) && iciL !== String(milieu))

      /* ══ O. LE GLISSER DANS UNE BANDE DÉFILÉE, ET SES DÉSARMEMENTS ══ */
      await repos(page)
      const ordreDoc = () => page.evaluate(() => window.__encre.reperes().reperes.map((r) => `${r.id}${r.dossierId === undefined ? '' : '@' + r.dossierId}`).join())
      const etatGlisse = () => page.evaluate(() => ({
        fantome: document.querySelectorAll('#pel-fantome').length,
        trait: document.querySelectorAll('#pel-depot').length,
        estompees: document.querySelectorAll('#pel-defile .pel-carte.glisse').length,
      }))
      /** Le repère ANNONCÉ par le trait de dépôt : la première carte (hors la
       * soulevée) dont le bord gauche est à droite du trait — `null` : fin. */
      const annonce = () => page.evaluate(() => {
        const t = document.getElementById('pel-depot')
        if (t === null || t.hidden) return { trait: false }
        const x = t.getBoundingClientRect().left
        const c = [...document.querySelectorAll('#pel-defile .pel-carte[data-id]:not(.glisse)')].find((e) => e.getBoundingClientRect().left >= x - 1)
        return { trait: true, avant: c === undefined ? null : Number(c.dataset.id) }
      })
      const bandeO = await boite(page, '#pel-defile')
      await page.evaluate(() => { document.getElementById('pel-defile').scrollLeft = 0 })
      await page.mouse.move(bandeO.x, bandeO.y)
      await page.mouse.wheel(0, 360)
      await attendre(page, 250)
      const sO = await page.evaluate(() => document.getElementById('pel-defile').scrollLeft)
      // Une carte hors dossier ENTIÈREMENT visible, loin des bords qui font défiler.
      const visibles = () => page.evaluate(() => {
        const b = document.getElementById('pel-defile').getBoundingClientRect()
        return [...document.querySelectorAll('#pel-defile > .pel-carte[data-id]')]
          .map((c) => ({ id: Number(c.dataset.id), r: c.getBoundingClientRect() }))
          .filter((c) => c.r.left >= b.left + 60 && c.r.right <= b.right - 60)
          .map((c) => ({ id: c.id, x: c.r.left + c.r.width / 2, y: c.r.top + c.r.height / 2, l: c.r.left, t: c.r.top }))
      })
      const vO = await visibles()
      j.cas(`${T} · O0 · prémisse : bande défilée à la MOLETTE, trois cartes visibles à saisir`, 'scrollLeft > 0 · ≥ 3 cartes', { scrollLeft: sO, cartes: vO.length }, sO > 0 && vO.length >= 3)
      if (sO > 0 && vO.length >= 3) {
        const [o1, , o3] = vO
        const ordreO0 = await ordreDoc()
        await souris(cdp, 'mousePressed', o1.x, o1.y)
        await attendre(page, TENUE)
        const ecartsO = []
        const finO = o3.x + 20
        for (let k = 1; k <= 8; k++) {
          const x = o1.x + ((finO - o1.x) * k) / 8
          await souris(cdp, 'mouseMoved', x, o1.y)
          await attendre(page, 40)
          const f = await page.evaluate(() => document.querySelector('#pel-fantome .pel-carte')?.getBoundingClientRect().left ?? null)
          ecartsO.push(f === null ? null : +Math.abs(f - (x - (o1.x - o1.l))).toFixed(2))
        }
        j.cas(`${T} · O1 · bande DÉFILÉE (${Math.round(sO)} px) : le fantôme reste sous la pointe aux 8 étapes (≤ ${TOL} px)`, `≤ ${TOL}`, ecartsO, ecartsO.every((e) => e !== null && e <= TOL))
        const ann = await annonce()
        await souris(cdp, 'mouseReleased', finO, o1.y, 0)
        await attendre(page, 250)
        const dO = (await doc(page)).reperes.map((r) => r.id)
        const iO = dO.indexOf(o1.id)
        const bandeOrdre = await page.evaluate(() => [...document.querySelectorAll('#pel-defile .pel-carte[data-id]')].map((c) => Number(c.dataset.id)))
        j.cas(`${T} · O2 · la carte atterrit DANS LE DOCUMENT là où le trait l'annonçait, et la bande dit pareil`, ann.avant === null ? 'en fin' : `juste avant r${ann.avant}`,
          { trait: ann.trait, suivant: dO[iO + 1] ?? null, bande: bandeOrdre.indexOf(o1.id) === bandeOrdre.indexOf(ann.avant) - 1 },
          ann.trait && (await ordreDoc()) !== ordreO0 && (ann.avant === null ? iO === dO.length - 1 : dO[iO + 1] === ann.avant) &&
            (ann.avant === null || bandeOrdre.indexOf(o1.id) === bandeOrdre.indexOf(ann.avant) - 1))
        const sortie = await etatGlisse()
        // Prémisse : il y AVAIT un glisser (un trait de dépôt avant le lâché) — sans
        // lui, « rien à l'écran » serait vrai sur une bande où rien ne se soulève.
        j.cas(`${T} · O3 · sortie propre après le lâché : 0 fantôme · 0 trait · 0 carte estompée`, 'glisser vu · 0 · 0 · 0', { glisser: ann.trait, ...sortie },
          ann.trait && sortie.fantome === 0 && sortie.trait === 0 && sortie.estompees === 0)
      }
      // O4 — la MOLETTE pendant le geste.
      const vO4 = await visibles()
      if (vO4.length >= 2) {
        const a = vO4[0]
        await souris(cdp, 'mousePressed', a.x, a.y)
        await attendre(page, TENUE)
        await souris(cdp, 'mouseMoved', a.x + 40, a.y)
        await attendre(page, 40)
        const s0 = await page.evaluate(() => document.getElementById('pel-defile').scrollLeft)
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: a.x + 40, y: a.y, deltaX: 0, deltaY: 240, pointerType: 'mouse' })
        await attendre(page, 150)
        const s1 = await page.evaluate(() => document.getElementById('pel-defile').scrollLeft)
        await souris(cdp, 'mouseMoved', a.x + 60, a.y)
        await attendre(page, 40)
        const f = await page.evaluate(() => document.querySelector('#pel-fantome .pel-carte')?.getBoundingClientRect().left ?? null)
        const ann = await annonce()
        await souris(cdp, 'mouseReleased', a.x + 60, a.y, 0)
        await attendre(page, 250)
        const dA = (await doc(page)).reperes.map((r) => r.id)
        const iA = dA.indexOf(a.id)
        j.cas(`${T} · O4 · la molette PENDANT le geste : la bande défile, un mouvement plus tard le fantôme est sous la pointe, et la carte atterrit où le trait l'annonçait`,
          `Δ défilement > 0 · écart ≤ ${TOL} · avant r${ann.avant}`,
          { defile: s1 - s0, ecart: f === null ? null : +Math.abs(f - (a.x + 60 - (a.x - a.l))).toFixed(2), trait: ann.trait, suivant: dA[iA + 1] ?? null },
          s1 - s0 > 0 && f !== null && Math.abs(f - (a.x + 60 - (a.x - a.l))) <= TOL && ann.trait && (ann.avant === null ? iA === dA.length - 1 : dA[iA + 1] === ann.avant))
      } else j.cas(`${T} · O4 · prémisse : deux cartes visibles`, '≥ 2', vO4.length, false)
      // O5 — la PELLICULE FERMÉE sous le geste (un second doigt sur l'icône).
      const vO5 = await visibles()
      if (vO5.length >= 3) {
        const a = vO5[0]
        const ordre5 = await ordreDoc()
        await souris(cdp, 'mousePressed', a.x, a.y)
        await attendre(page, TENUE)
        await souris(cdp, 'mouseMoved', vO5[2].x, a.y)
        await attendre(page, 40)
        const arme5 = (await etatGlisse()).fantome
        await page.evaluate(() => document.getElementById('btn-reperes').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 77, pointerType: 'touch', isPrimary: false })))
        await attendre(page, 80)
        await souris(cdp, 'mouseMoved', vO5[2].x + 30, a.y)
        await souris(cdp, 'mouseReleased', vO5[2].x + 30, a.y, 0)
        await attendre(page, 250)
        const apres5 = await etatGlisse()
        j.cas(`${T} · O5 · la pellicule FERMÉE sous le geste : rien n'est décidé (document identique), plus rien à l'écran`, 'glisser armé · ordre = · 0 · 0 · 0',
          { arme: arme5, ordre: (await ordreDoc()) === ordre5, ...apres5, pellicule: await page.evaluate(() => document.getElementById('pellicule').classList.contains('ouvert')) },
          arme5 === 1 && (await ordreDoc()) === ordre5 && apres5.fantome === 0 && apres5.trait === 0 && apres5.estompees === 0)
        await repos(page)
      } else j.cas(`${T} · O5 · prémisse : trois cartes visibles`, '≥ 3', vO5.length, false)
      // O6 — un mouvement BOUTON RELEVÉ (le relâché perdu hors de la fenêtre).
      const vO6 = await visibles()
      if (vO6.length >= 3) {
        const a = vO6[0]
        const ordre6 = await ordreDoc()
        const vols6 = await vols(page)
        await souris(cdp, 'mousePressed', a.x, a.y)
        await attendre(page, TENUE)
        await souris(cdp, 'mouseMoved', vO6[2].x, a.y)
        await attendre(page, 40)
        const arme6 = (await etatGlisse()).fantome
        // Le mouvement SANS bouton (pas de `button` : c'est ainsi que CDP dit
        // « rien n'est enfoncé », comme `banc:drag-rangees` § 11).
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: vO6[2].x + 20, y: a.y, buttons: 0, pointerType: 'mouse' })
        await attendre(page, 80)
        const apres6 = await etatGlisse()
        await souris(cdp, 'mouseReleased', vO6[2].x + 20, a.y, 0)
        await attendre(page, 200)
        j.cas(`${T} · O6 · mouvement BOUTON RELEVÉ : le glisser tombe sans rien décider, et rien ne vole`, 'glisser armé · ordre = · 0 · 0 · 0 · 0 vol',
          { arme: arme6, ordre: (await ordreDoc()) === ordre6, ...apres6, vols: (await vols(page)) - vols6 },
          arme6 === 1 && (await ordreDoc()) === ordre6 && apres6.fantome === 0 && apres6.trait === 0 && apres6.estompees === 0 && (await vols(page)) === vols6)
      } else j.cas(`${T} · O6 · prémisse : trois cartes visibles`, '≥ 3', vO6.length, false)
      // O7 — une carte À VIGNETTE (le « + ») : son image ne part pas en glisser natif.
      await repos(page)
      await page.evaluate(() => { document.getElementById('pel-defile').scrollLeft = 0 })
      await page.click('#pel-ajouter')
      await attendre(page, 300)
      const avecImage = await page.evaluate(() => {
        const c = document.querySelector('#pel-defile > .pel-carte[data-id]')
        return c?.querySelector('img') ? Number(c.dataset.id) : null
      })
      /** Soulève la carte à vignette et la glisse de 3 cartes ; rend ce qu'on a vu. */
      const glisserImage = async (id) => {
        await page.evaluate(() => { document.getElementById('pel-defile').scrollLeft = 0 })
        await attendre(page, 80)
        const p = await boite(page, carte(id))
        const ordre0 = await ordreDoc()
        await souris(cdp, 'mousePressed', p.x, p.y)
        await attendre(page, TENUE)
        for (let k = 1; k <= 6; k++) {
          await souris(cdp, 'mouseMoved', p.x + (360 * k) / 6, p.y)
          await attendre(page, 30)
        }
        const fantome = (await etatGlisse()).fantome
        await souris(cdp, 'mouseReleased', p.x + 360, p.y, 0)
        await attendre(page, 250)
        return { fantome, deplace: (await ordreDoc()) !== ordre0 }
      }
      if (avecImage !== null) {
        const g7 = await glisserImage(avecImage)
        j.cas(`${T} · O7 · une carte À VIGNETTE (posée au « + ») se soulève et se range aussi`, 'fantôme · ordre changé', g7, g7.fantome === 1 && g7.deplace)
        // Contre-preuve : l'image rendue glissable (le défaut d'avant).
        await page.evaluate((id) => { const i = document.querySelector(`#pel-defile .pel-carte[data-id="${id}"] img`); if (i) i.draggable = true }, avecImage)
        const g7s = await glisserImage(avecImage)
        j.cas(`${T} · ⊘5 · son image rendue glissable : l'oracle O7`, 'fantôme · ordre changé', g7s, g7s.fantome === 1 && g7s.deplace, { contrePreuve: true })
        await repos(page)
      } else j.cas(`${T} · O7 · prémisse : la carte posée au « + » porte sa vignette`, 'une image', 'aucune', false)
      // O8 — LÂCHÉ HORS DE LA BANDE (corpus G20, la règle des rangées) : le
      // trait s'efface dehors, revient dedans, et le lâcher dehors n'écrit rien.
      const vO8 = await visibles()
      if (vO8.length >= 3) {
        const a = vO8[0]
        const ordre8 = await ordreDoc()
        await souris(cdp, 'mousePressed', a.x, a.y)
        await attendre(page, TENUE)
        await souris(cdp, 'mouseMoved', vO8[2].x, a.y)
        await attendre(page, 40)
        const dedans1 = (await annonce()).trait
        await souris(cdp, 'mouseMoved', vO8[2].x, a.y - 200)
        await attendre(page, 40)
        const dehors = (await annonce()).trait
        await souris(cdp, 'mouseMoved', vO8[2].x, a.y)
        await attendre(page, 40)
        const dedans2 = (await annonce()).trait
        await souris(cdp, 'mouseMoved', vO8[2].x, a.y - 200)
        await attendre(page, 40)
        await souris(cdp, 'mouseReleased', vO8[2].x, a.y - 200, 0)
        await attendre(page, 250)
        const apres8 = await etatGlisse()
        j.cas(`${T} · O8 · lâché HORS de la bande : le trait s'efface dehors et revient dedans ; le lâcher dehors n'écrit rien`, 'trait dedans · aucun dehors · revient · ordre = · 0 · 0 · 0',
          { dedans1, dehors, dedans2, ordre: (await ordreDoc()) === ordre8, ...apres8 },
          dedans1 && !dehors && dedans2 && (await ordreDoc()) === ordre8 && apres8.fantome === 0 && apres8.trait === 0 && apres8.estompees === 0)
      } else j.cas(`${T} · O8 · prémisse : trois cartes visibles`, '≥ 3', vO8.length, false)

      /* ══ P. LES SORTIES DE TRAVERS (garde TP2) ══ */
      await repos(page)
      // Deux repères à DEUX vues propres, puis la caméra ailleurs : un tap sur
      // eux VOLE à coup sûr (un repère à la vue courante ne vole pas — même pose).
      const [pA, pB] = await page.evaluate(([w, h]) => {
        const E = window.__encre, c = E.camera
        c.zoomAtDirect(w * 0.2, h * 0.3, 3)
        const a = E.reperesOps.ajouter('P-a')
        c.zoomAtDirect(w * 0.8, h * 0.6, 1 / 5)
        const b = E.reperesOps.ajouter('P-b')
        c.panBy(300, 120)
        return [a.id, b.id]
      }, [W, H])
      const ailleurs = () => page.evaluate(() => window.__encre.camera.panBy(-260, 90))
      await attendre(page, 300)
      await page.evaluate(() => { document.getElementById('pel-defile').scrollLeft = 0 })
      await attendre(page, 100)
      // P1 — `pointercancel` en plein glisser (le navigateur reprend le doigt).
      const vP1 = await visibles()
      if (vP1.length >= 3) {
        const a = vP1[0]
        const ordreP = await ordreDoc()
        await souris(cdp, 'mousePressed', a.x, a.y)
        await attendre(page, TENUE)
        await souris(cdp, 'mouseMoved', vP1[2].x, a.y)
        await attendre(page, 40)
        const arme = (await etatGlisse()).fantome
        // Le pointeur de la souris porte l'id 1 dans Chrome : l'annulation que
        // le navigateur enverrait, dispatchée telle quelle.
        await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1, pointerType: 'mouse', bubbles: true })))
        await attendre(page, 60)
        const apres = await etatGlisse()
        await souris(cdp, 'mouseReleased', vP1[2].x, a.y, 0)
        await attendre(page, 150)
        const vols0 = await vols(page)
        await page.click(carte(pA))
        await attendre(page, 60)
        const vols1 = await vols(page)
        j.cas(`${T} · P1 · pointercancel en plein glisser : ni fantôme ni carte estompée, ordre inchangé ; le tap suivant VOLE`, 'armé · 0 · 0 · 0 · ordre = · +1 vol',
          { arme, ...apres, ordre: (await ordreDoc()) === ordreP, vols: vols1 - vols0 },
          arme === 1 && apres.fantome === 0 && apres.trait === 0 && apres.estompees === 0 && (await ordreDoc()) === ordreP && vols1 - vols0 === 1)
        await attendreArrivee(page)
      } else j.cas(`${T} · P1 · prémisse : trois cartes visibles`, '≥ 3', vP1.length, false)
      // P2 — un TAP sur une AUTRE carte, menu ouvert : il ferme, et rien d'autre.
      await repos(page)
      await ailleurs()
      await attendre(page, 300)
      await page.evaluate(() => { document.getElementById('pel-defile').scrollLeft = 0 })
      const vP2 = (await visibles()).filter((c) => c.id !== pB)
      if (vP2.length >= 1 && (await existe(page, carte(pB)))) {
        await ouvrirMenu(page, cdp, carte(vP2[0].id))
        const ouvertAvant = (await menu(page)).ouvert
        const v0 = await vols(page)
        await page.click(carte(pB))
        await attendre(page, 120)
        const m1 = await menu(page)
        const v1 = await vols(page)
        // Et le tap suivant, menu fermé, vole bien (l'oracle sait dire oui).
        await page.click(carte(pB))
        await attendre(page, 60)
        const v2 = await vols(page)
        j.cas(`${T} · P2 · menu ouvert, tap sur une AUTRE carte : le menu se ferme, 0 vol ; le tap suivant vole`, 'menu fermé · 0 vol · puis +1',
          { avant: ouvertAvant, menu: m1.ouvert, vols: v1 - v0, ensuite: v2 - v1 }, ouvertAvant && !m1.ouvert && v1 === v0 && v2 - v1 === 1)
        await attendreArrivee(page)
      } else j.cas(`${T} · P2 · prémisse : une carte visible et « P-b »`, '≥ 1 + P-b', vP2.length, false)
      // P3 — menu ouvert, puis PLEIN ÉCRAN (⇧F, focus hors du menu comme au
      // doigt) : un SEUL Échap sort du plein écran, le menu est fermé.
      await repos(page)
      const vP3 = await visibles()
      if (vP3.length >= 1) {
        const menuP3 = (await ouvrirMenu(page, cdp, carte(vP3[0].id))).ouvert
        await page.evaluate(() => document.activeElement?.blur?.())
        await page.keyboard.press('Shift+F')
        await attendre(page, 150)
        const plein = await page.evaluate(() => document.documentElement.dataset.pleinEcran === '1')
        await page.keyboard.press('Escape')
        await attendre(page, 150)
        const apres = await page.evaluate(() => ({ plein: document.documentElement.dataset.pleinEcran === '1', menu: document.getElementById('pel-menu')?.hidden === false }))
        j.cas(`${T} · P3 · menu ouvert puis plein écran : UN Échap sort du plein écran, et le menu est fermé`, 'plein écran avant · aucun après · menu fermé',
          { menu0: menuP3, avant: plein, ...apres }, menuP3 && plein && !apres.plein && !apres.menu)
        if (apres.plein) { await page.keyboard.press('Escape'); await attendre(page, 150) }
      } else j.cas(`${T} · P3 · prémisse : une carte visible`, '≥ 1', vP3.length, false)
      // P4 — menu ouvert, puis CHANGEMENT DE DOCUMENT (import d'un .encre).
      await repos(page)
      const vP4 = await visibles()
      if (vP4.length >= 1) {
        await ouvrirMenu(page, cdp, carte(vP4[0].id))
        const ouvertAvant = (await menu(page)).ouvert
        const imp = await page.evaluate(async () => {
          const E = window.__encre
          const r = await E.encreExporter(false)
          if (!r.ok) return { ok: false }
          return E.encreImporter(E.encreOctets())
        })
        await attendre(page, 300)
        const apres = await page.evaluate(() => ({
          menu: document.getElementById('pel-menu')?.hidden === false,
          expanded: document.querySelectorAll('#pel-defile [aria-expanded="true"]').length,
          cartes: document.querySelectorAll('#pel-defile .pel-carte[data-id]').length,
          doc: window.__encre.reperes().reperes.length,
        }))
        j.cas(`${T} · P4 · menu ouvert puis autre document (import) : le menu se ferme, aucune carte ne le porte, la bande montre le document`, 'import ok · menu fermé · 0 · cartes = document',
          { avant: ouvertAvant, import: imp?.ok === true, ...apres }, ouvertAvant && imp?.ok === true && !apres.menu && apres.expanded === 0 && apres.cartes === apres.doc)
      } else j.cas(`${T} · P4 · prémisse : une carte visible`, '≥ 1', vP4.length, false)

      /* ══ M. SANS ⚙ ══ */
      const sans = await page.evaluate(() => ({ gerer: document.getElementById('pel-gerer') !== null, panneau: document.getElementById('reperes') !== null }))
      j.cas(`${T} · M1 · ⚙ et l'ancien panneau de gestion sont RETIRÉS`, 'absents', sans, !sans.gerer && !sans.panneau)
      await page.keyboard.press('Escape')
      await attendre(page, 120)
      await page.click('#btn-actions')
      await attendre(page, 150)
      await page.click('#hub-tab-partager')
      await attendre(page, 150)
      const lien = page.locator('#hub-vue-partager #rep-lien')
      let lienVu = false
      if ((await lien.count()) > 0) {
        await lien.scrollIntoViewIfNeeded()
        lienVu = await lien.isVisible()
      }
      await page.evaluate(() => { window.__toasts = []; const t = document.getElementById('toast'); if (t) new MutationObserver(() => window.__toasts.push(t.textContent)).observe(t, { childList: true, characterData: true, subtree: true }) })
      if (lienVu) await lien.click()
      await attendre(page, 300)
      const tM = await page.evaluate(() => (window.__toasts ?? []).join(' | ') || document.getElementById('toast')?.textContent || '')
      j.cas(`${T} · M2 · « Copier le lien de la vue » est dans Actions › Partager, et il répond`, 'visible · « Lien de la vue copié » ou refus dit',
        { visible: lienVu, toast: tM }, lienVu && /Lien de la vue|Presse-papier refusé/.test(tM))
      await page.click('#hub-tab-aide')
      await attendre(page, 150)
      const rangeeAide = page.locator('#hub-vue-aide [data-ui-aide="aide-reperes"]')
      const aideVue = (await rangeeAide.count()) > 0 && (await rangeeAide.isVisible())
      if (aideVue) await rangeeAide.click()
      await attendre(page, 300)
      const aide = await page.evaluate(() => {
        const s = document.getElementById('aide-reperes')
        if (s === null) return null
        const r = s.getBoundingClientRect()
        return { ouverte: document.getElementById('aide')?.classList.contains('ouvert') === true || document.getElementById('aide')?.checkVisibility() === true, visible: r.height > 0 && r.top < innerHeight && r.bottom > 0, appuiLong: /appui long/i.test(s.textContent), gerer: /⚙/.test(s.textContent) }
      })
      j.cas(`${T} · M3 · Actions › Aide › « Repères » ouvre l'Aide à sa section, qui parle de l'appui long (et plus de ⚙)`, 'aide ouverte · section visible · appui long',
        { rangee: aideVue, ...aide }, aideVue && aide !== null && aide.ouverte && aide.visible && aide.appuiLong && !aide.gerer)
      await page.keyboard.press('Escape')
      await attendre(page, 150)

      j.cas(`${T} · Z · aucune erreur de page`, '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ N. PERSISTANCE : l'ordre d'un glisser survit au rechargement ══ */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '', w: 1320, h: 840 })
    try {
      await attendre(page, 600)
      await page.evaluate(() => { const E = window.__encre; for (const n of ['P1', 'P2', 'P3']) E.reperesOps.ajouter(n) })
      await page.click('#btn-reperes')
      await attendre(page, 250)
      const ids = await page.evaluate(() => [...document.querySelectorAll('#pel-defile > .pel-carte[data-id]')].map((x) => Number(x.dataset.id)))
      const ordre0 = (await doc(page)).reperes.map((r) => r.nom)
      const pa = await boite(page, carte(ids[0]))
      const pc = await boite(page, carte(ids[2]))
      if (pa !== null && pc !== null) {
        await souris(cdp, 'mousePressed', pa.x, pa.y)
        await attendre(page, TENUE)
        for (let k = 1; k <= 8; k++) {
          await souris(cdp, 'mouseMoved', pa.x + ((pc.x + pc.w * 0.3 - pa.x) * k) / 8, pa.y)
          await attendre(page, 30)
        }
        await souris(cdp, 'mouseReleased', pc.x + pc.w * 0.3, pa.y, 0)
        await attendre(page, 250)
      }
      const ordre1 = (await doc(page)).reperes.map((r) => r.nom)
      await page.evaluate(async () => { if (typeof window.__encre.flushEcritures === 'function') await window.__encre.flushEcritures() })
      await attendre(page, 1500)
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await attendre(page, 800)
      const ordre2 = (await doc(page)).reperes.map((r) => r.nom)
      j.cas('N1 · sans ?seed : l\'ordre fixé par un glisser est RELU tel quel après rechargement (IndexedDB), et il diffère de celui d\'avant',
        `${ordre1.join(',')} (≠ ${ordre0.join(',')})`, { avant: ordre0.join(','), glisse: ordre1.join(','), relu: ordre2.join(',') },
        ordre2.length === 3 && ordre2.join() === ordre1.join() && ordre1.join() !== ordre0.join())
      j.cas('N · aucune erreur de page', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
})
