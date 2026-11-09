/**
 * BANC DES SURFACES SUR PETIT ÉCRAN (bloc 7) — la barre latérale, la carte
 * d'Ajustement et la voie haute (toast, bandeaux) tiennent dans la fenêtre et
 * sous les barres, du téléphone à l'iPad.
 *
 * Par les vrais contrôles (CDP), Chrome headless, lu AU RENDU (rects et
 * elementFromPoint) :
 *  (L) BARRE LATÉRALE — 320 × 568, 375 × 667, 414 × 896, sous-barre fermée et
 *      ouverte : sous les barres, dans la fenêtre, le curseur de Taille
 *      atteignable sur toute sa course (9 points), chaque contrôle sous son
 *      centre. iPad portrait et paysage (768 × 1024, 820 × 1180, 1024 × 768,
 *      1180 × 820) : la pose d'origine (aucune variable, centrée). Téléphone en
 *      paysage (568 × 320) : dans la fenêtre, sous la barre, et elle défile
 *      jusqu'à son dernier contrôle ;
 *  (A) CARTE D'AJUSTEMENT — les 14 effets aux trois tailles de téléphone :
 *      dans la fenêtre, aucun enfant hors de la carte en largeur, Appliquer et
 *      Annuler atteignables ; sous-barre ouverte, la carte est SOUS elle ; à
 *      1180 × 820, sa largeur d'origine (406) ;
 *  (V) VOIE HAUTE — sous-barre ouverte, le toast se pose sous elle ; refermée,
 *      il revient à 52 ;
 *  (G) GESTES — à 568 × 320, un VRAI glisser tactile (CDP dispatchTouchEvent)
 *      sur le curseur de Taille règle la valeur et la barre latérale ne défile
 *      pas, alors qu'un glisser sur un bouton la fait défiler ; souris, stylet
 *      et clavier règlent toujours le curseur ; à 320 × 460, la carte des
 *      Courbes défile, et un glisser tactile sur un nœud du graphe le déplace
 *      sans faire défiler la carte ;
 *  (F) FOCUS — Bruit, Chroma, Courbes, Teinte/Saturation à 320 : au Tab,
 *      aucun anneau de focus ni aucune ombre rognés par la carte défilante ;
 *  (S) BARRE DE SÉLECTION — téléphones (main droite et miroir) : plus large
 *      que la moitié de la fenêtre, dans la fenêtre, elle ne couvre aucun
 *      contrôle de la barre latérale ; iPad : 600 px centrée ; 1200 et 1470 :
 *      la pose d'origine au pixel (moitié de la fenêtre, centrée) ;
 *  (P) PELLICULE DES REPÈRES — ouverte à 320 × 568 et 375 × 667 : la barre
 *      latérale finit au-dessus d'elle, Annuler et Rétablir atteignables ;
 *      refermée, la pose d'avant ; à 1200, ouverte, la barre latérale ne bouge
 *      pas.
 *
 * NOTE (G) : Chromium donne déjà le bon résultat SANS `touch-action: none` sur
 * le curseur de Taille (un `<input type=range>` natif garde le toucher) — la
 * règle vaut pour Safari, et n'a donc pas de contre-preuve ici ; celle du graphe
 * des Courbes, elle, tombe sans la règle (déjà présente avant cette tranche).
 *
 * CONTRE-PREUVES : la variable de voie retirée (lue « sous la sous-barre ») ;
 * les variables de la barre latérale retirées à 320 × 568 (lue « Taille
 * atteignable ») ; la carte forcée à 406 px (lue « dans la fenêtre ») ; une
 * variable de barre latérale posée à la main sur l'iPad (lue « pose
 * d'origine ») ; le glisser tactile sur un BOUTON lu « ne défile pas » (la
 * barre défile bien quand elle le doit) ; le graphe sans `touch-action`, lu
 * « le nœud suit » ; la barre de sélection reposée à `left: 50%` (la règle
 * d'avant), lue « plus large que la moitié » ; les variables de la barre
 * latérale retirées pellicule ouverte, lue « Annuler atteignable ».
 *
 * ROUGE SUR LA BASE (fd7c589) : à 320 × 568 la barre latérale commence sous la
 * barre haute (18 px du curseur de Taille cachés) ; la carte d'Ajustement
 * déborde de 43 px de chaque côté à 320 et chevauche la sous-barre ; Bruit et
 * Chroma finissent sous le bas de l'écran ; le toast passe sur la sous-barre.
 *
 *   ENCRE_HEADED=0 ENCRE_URL=http://127.0.0.1:4296/ npm run banc:petit-ecran
 *
 * Profil neuf par ouverture ; ports 5173, 4180 et 7331 refusés.
 */

import { frame, geste, jouer, ouvrir, refuserPortProtege, segment } from './harnais.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
refuserPortProtege(BASE, 'banc-petit-ecran')
if (new URL(BASE).port === '7331') throw new Error('banc-petit-ecran : port protégé')

const TELEPHONES = [[320, 568], [375, 667], [414, 896]]
const IPAD = [[768, 1024], [820, 1180], [1024, 768], [1180, 820]]

const sousOuverte = (page) => page.evaluate(() => { const s = document.getElementById('sous-barre'); return s !== null && !s.hidden })
async function sousBarre(page, veut) {
  const repliee = await page.evaluate(() => document.getElementById('topbar').dataset.barre === 'repliee')
  if (!repliee) return false
  if ((await sousOuverte(page)) !== veut) await page.click('#btn-modifier')
  await frame(page, 2)
  return true
}

/** La barre latérale lue au rendu. */
const lireLaterale = (page) =>
  page.evaluate(() => {
    const lat = document.getElementById('sidebar')
    const s = lat.getBoundingClientRect()
    const sb = document.getElementById('sous-barre')
    const barresBas = sb !== null && !sb.hidden ? sb.getBoundingClientRect().bottom : document.getElementById('topbar').getBoundingClientRect().bottom
    const t = document.getElementById('curseur-taille')
    const r = t.getBoundingClientRect()
    const course = []
    for (let k = 0; k <= 8; k++) {
      const e = document.elementFromPoint(r.left + r.width / 2, r.top + 2 + (r.height - 4) * (k / 8))
      course.push(e === t)
    }
    const controles = [...lat.children].filter((e) => e.getClientRects().length > 0 && e.id !== '')
    const couverts = controles.filter((e) => {
      const q = e.getBoundingClientRect()
      const x = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2)
      return x === null || !e.contains(x)
    }).map((e) => e.id)
    return {
      haut: s.top, bas: s.bottom, H: innerHeight, barresBas, course, couverts,
      vars: ['--laterale-decalage', '--laterale-plafond', '--laterale-defilement'].map((v) => lat.style.getPropertyValue(v)).filter((v) => v !== ''),
      centree: Math.abs((s.top + s.bottom) / 2 - innerHeight / 2) <= 0.5,
      defile: lat.scrollHeight > lat.clientHeight + 1,
    }
  })

/** La carte d'Ajustement lue au rendu. */
const lireCarte = (page) =>
  page.evaluate(() => {
    const b = document.getElementById('ajust-barre')
    const r = b.getBoundingClientRect()
    const sb = document.getElementById('sous-barre')
    const sous = sb !== null && !sb.hidden ? sb.getBoundingClientRect().bottom : null
    const hors = [...b.querySelectorAll('*')].filter((e) => {
      if (!e.getClientRects().length) return false
      const q = e.getBoundingClientRect()
      return q.width > 0 && (q.right > r.right + 0.5 || q.left < r.left - 0.5)
    }).map((e) => e.id || e.className || e.tagName).slice(0, 4)
    const atteint = (texte) => {
      const x = [...b.querySelectorAll('button')].find((e) => e.textContent.trim() === texte && e.getClientRects().length)
      if (!x) return false
      x.scrollIntoView({ block: 'nearest' })
      const q = x.getBoundingClientRect()
      const e = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2)
      return e !== null && x.contains(e)
    }
    return {
      ouvert: b.classList.contains('ouvert'), l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, W: innerWidth, H: innerHeight, sous, hors,
      appliquer: atteint('Appliquer'), annuler: atteint('Annuler'),
    }
  })

const dansFenetre = (c) => c.l >= -0.5 && c.r <= c.W + 0.5 && c.t >= -0.5 && c.b <= c.H + 0.5

async function section(j, nom, fn) {
  try {
    await fn()
  } catch (e) {
    j.cas(`${nom} — exception`, 'aucune', String(e?.message ?? e).split('\n').slice(0, 2).join(' ¦ ').slice(0, 300), false)
  }
}

/** Ouvre un effet par les vraies portes (sous-barre ouverte s'il le faut). */
async function ouvrirEffet(page, id) {
  await sousBarre(page, true)
  await page.click('#btn-ajust')
  await frame(page, 2)
  await page.click('#' + id)
  await frame(page, 3)
}
async function fermerEffet(page) {
  await page.keyboard.press('Escape')
  await frame(page, 2)
}

await jouer('SURFACES SUR PETIT ÉCRAN — barre latérale, carte d’Ajustement, voie haute', async (j) => {
  await section(j, 'L. barre latérale', async () => {
    for (const [w, h] of [...TELEPHONES, ...IPAD, [568, 320]]) {
      const { page, erreurs, fermer } = await ouvrir({ base: BASE, w, h, query: '?seed=1' })
      try {
        await frame(page, 2)
        const telephone = TELEPHONES.some(([a, b]) => a === w && b === h)
        if (w === 568) {
          const l = await lireLaterale(page)
          await page.evaluate(() => { const lat = document.getElementById('sidebar'); lat.scrollTop = lat.scrollHeight })
          await frame(page, 1)
          const fin = await page.evaluate(() => {
            const lat = document.getElementById('sidebar')
            const der = [...lat.children].filter((e) => e.getClientRects().length && e.id !== '').at(-1)
            const q = der.getBoundingClientRect()
            const x = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2)
            return { id: der.id, atteint: x !== null && der.contains(x) }
          })
          j.cas('(L) 568 × 320 (téléphone en paysage) : dans la fenêtre, sous la barre, elle défile jusqu’à son dernier contrôle', 'dedans · sous · défile · dernier atteint',
            { haut: l.haut, bas: l.bas, barresBas: l.barresBas, defile: l.defile, fin }, l.haut >= l.barresBas && l.bas <= l.H && l.defile && fin.atteint)
        } else if (telephone) {
          for (const ouverte of [false, true]) {
            await sousBarre(page, ouverte)
            const l = await lireLaterale(page)
            j.cas(`(L) ${w} × ${h}, sous-barre ${ouverte ? 'ouverte' : 'fermée'} : sous les barres, dans la fenêtre, Taille 9/9, aucun contrôle couvert`, 'sous · dedans · 9/9 · 0',
              l, l.haut >= l.barresBas - 0.5 && l.bas <= l.H + 0.5 && l.course.every(Boolean) && l.couverts.length === 0)
            if (w === 320 && !ouverte) {
              await page.evaluate(() => { const s = document.getElementById('sidebar'); for (const v of ['--laterale-decalage', '--laterale-plafond', '--laterale-defilement']) s.style.removeProperty(v) })
              await frame(page, 1)
              const sab = await lireLaterale(page)
              j.cas('CONTRE-PREUVE — variables de la barre latérale retirées à 320 × 568, lue « Taille atteignable »', '9/9', sab.course, sab.course.every(Boolean) && sab.haut >= sab.barresBas, { contrePreuve: true })
              // le prochain redimensionnement repose la barre latérale
              await page.setViewportSize({ width: w, height: h + 1 })
              await page.setViewportSize({ width: w, height: h })
              await frame(page, 2)
            }
          }
          await sousBarre(page, false)
        } else {
          const l = await lireLaterale(page)
          j.cas(`(L) ${w} × ${h} (iPad) : la pose d’origine — centrée, aucune variable, sous la barre, Taille 9/9`, 'centrée · 0 variable · 9/9', l,
            l.centree && l.vars.length === 0 && l.haut >= l.barresBas && l.course.every(Boolean))
          if (w === 1180) {
            await page.evaluate(() => document.getElementById('sidebar').style.setProperty('--laterale-decalage', '30px'))
            await frame(page, 1)
            const sab = await lireLaterale(page)
            j.cas('CONTRE-PREUVE — décalage posé à la main sur l’iPad, lu « pose d’origine »', 'centrée · 0 variable', { centree: sab.centree, vars: sab.vars }, sab.centree && sab.vars.length === 0, { contrePreuve: true })
          }
        }
        if (erreurs.length) j.cas(`(L) ${w} × ${h} : aucune erreur de page`, 0, erreurs.slice(0, 2), false)
      } finally {
        await fermer()
      }
    }
  })

  await section(j, 'A. carte d’Ajustement', async () => {
    for (const [w, h] of [...TELEPHONES, [1180, 820]]) {
      const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, w, h, query: '?seed=1' })
      try {
        await geste(cdp, segment(w * 0.5, h * 0.45, w * 0.85, h * 0.7, 20, 0.7), { type: 'pen' })
        await frame(page, 2)
        // Les EFFETS, c'est-à-dire les entrées qui ouvrent la carte. Le groupe
        // « Outils » (`#ajust-outils`, Dégradé G3a, `651c8be`) n'en est pas : il
        // ouvre un MODE à sa propre barre, et vit caché derrière le drapeau
        // Expérimental — le cliquer attendait 30 s un bouton invisible (le KO
        // « exception » de ce cas depuis G3a). Exclu par son groupe, pas par sa
        // visibilité : un effet caché par erreur resterait compté, et rougirait.
        const effets = await page.evaluate(() => [...document.querySelectorAll('#ajust button[id^="ajust-"]')].filter((b) => b.closest('#ajust-outils') === null).map((b) => b.id))
        const outils = await page.evaluate(() => [...document.querySelectorAll('#ajust-outils button[id^="ajust-"]')].map((b) => b.id))
        if (w === TELEPHONES[0][0]) j.note(`(A) hors du compte, le groupe Outils (un mode, pas une carte) : ${outils.join(', ') || 'vide'}`)
        const mauvais = []
        let vus = 0
        for (const id of effets) {
          await ouvrirEffet(page, id)
          const c = await lireCarte(page)
          if (!c.ouvert) {
            await fermerEffet(page)
            continue
          }
          vus++
          const sousOk = c.sous === null || c.t >= c.sous - 0.5
          const ok = dansFenetre(c) && c.hors.length === 0 && c.appliquer && c.annuler && sousOk
          if (!ok) mauvais.push({ id, l: Math.round(c.l), r: Math.round(c.r), t: Math.round(c.t), b: Math.round(c.b), sous: c.sous, hors: c.hors, appliquer: c.appliquer, annuler: c.annuler })
          if (w === 1180 && id === 'ajust-hsb') {
            j.cas('(A) 1180 × 820 : Teinte/Saturation garde sa largeur d’origine (406) et sa pose (52)', '406 · 52', { w: c.w, t: c.t }, Math.abs(c.w - 406) <= 0.5 && Math.abs(c.t - 52) <= 0.5)
          }
          if (w === 320 && id === 'ajust-hsb') {
            await page.evaluate(() => { document.getElementById('ajust-barre').style.minWidth = '406px' })
            const sab = await lireCarte(page)
            j.cas('CONTRE-PREUVE — carte forcée à 406 px à 320, lue « dans la fenêtre »', 'dedans', { l: sab.l, r: sab.r }, dansFenetre(sab), { contrePreuve: true })
            await page.evaluate(() => { document.getElementById('ajust-barre').style.minWidth = '' })
            // la voie retirée : la carte remonte sur la sous-barre
            await page.evaluate(() => document.body.style.removeProperty('--voie-haute'))
            await frame(page, 1)
            const sab2 = await lireCarte(page)
            j.cas('CONTRE-PREUVE — variable de voie retirée, carte lue « sous la sous-barre »', `≥ ${sab2.sous}`, sab2.t, sab2.sous !== null && sab2.t >= sab2.sous - 0.5, { contrePreuve: true })
            // la sous-barre refermée puis rouverte repose la voie
            await page.click('#btn-modifier')
            await page.click('#btn-modifier')
            await frame(page, 2)
          }
          await fermerEffet(page)
        }
        j.cas(`(A) ${w} × ${h} : les ${vus} effets — carte dans la fenêtre${w < 1000 ? ', sous la sous-barre' : ''}, rien hors d’elle, Appliquer et Annuler atteignables`, `${effets.length} · 0 défaut`,
          { vus, mauvais: mauvais.slice(0, 3) }, vus === effets.length && vus >= 10 && mauvais.length === 0)
        if (erreurs.length) j.cas(`(A) ${w} × ${h} : aucune erreur de page`, 0, erreurs.slice(0, 2), false)
      } finally {
        await fermer()
      }
    }
  })

  const toucher = async (cdp, x0, y0, x1, y1) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] })
    for (let k = 1; k <= 10; k++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + ((x1 - x0) * k) / 10, y: y0 + ((y1 - y0) * k) / 10 }] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }

  await section(j, 'G. gestes sur la barre latérale défilante', async () => {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, w: 568, h: 320, query: '?seed=1' })
    try {
      await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
      await frame(page, 2)
      const st = () => page.evaluate(() => ({ v: Number(document.getElementById('curseur-taille').value), top: document.getElementById('sidebar').scrollTop }))
      const piste = () => page.evaluate(() => { const t = document.getElementById('curseur-taille').getBoundingClientRect(); return { x: t.left + t.width / 2, bas: t.bottom - 8, haut: t.top + 8 } })
      let p = await piste()
      const a = await st()
      await toucher(cdp, p.x, p.bas, p.x, p.haut)
      await frame(page, 3)
      const b = await st()
      const ta = await page.evaluate(() => getComputedStyle(document.getElementById('curseur-taille')).touchAction)
      j.cas('(G) 568 × 320 : glisser tactile sur le curseur de Taille, la valeur change et la barre latérale ne défile pas', 'valeur changée · scroll 0 · touch-action none', { a, b, ta },
        b.v !== a.v && b.top === a.top && ta === 'none')
      const q = await page.evaluate(() => { const t = document.getElementById('btn-epaisseur').getBoundingClientRect(); return { x: t.left + t.width / 2, y: t.top + t.height / 2 } })
      await toucher(cdp, q.x, q.y, q.x, q.y - 80)
      await page.waitForTimeout(300)
      await frame(page, 3)
      const c = await st()
      j.cas('CONTRE-PREUVE — glisser tactile sur un BOUTON de la barre latérale, lu « ne défile pas »', `${b.top}`, c.top, c.top === b.top, { contrePreuve: true })
      await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false })
      // souris, stylet, clavier : inchangés
      await page.evaluate(() => { document.getElementById('sidebar').scrollTop = 0 })
      await frame(page, 1)
      p = await piste()
      const m0 = await st()
      await page.mouse.move(p.x, p.haut)
      await page.mouse.down()
      await page.mouse.move(p.x, p.bas, { steps: 8 })
      await page.mouse.up()
      await frame(page, 2)
      const m1 = await st()
      await geste(cdp, segment(p.x, p.haut, p.x, (p.haut + p.bas) / 2, 12, 0.5), { type: 'pen' })
      await frame(page, 2)
      const m2 = await st()
      await page.focus('#curseur-taille')
      await page.keyboard.press('ArrowUp')
      await frame(page, 2)
      const m3 = await st()
      j.cas('(G) souris, stylet et clavier règlent toujours le curseur de Taille', 'trois changements', { souris: [m0.v, m1.v], stylet: [m1.v, m2.v], clavier: [m2.v, m3.v] },
        m1.v !== m0.v && m2.v !== m1.v && m3.v !== m2.v)
      if (erreurs.length) j.cas('(G) aucune erreur de page', 0, erreurs.slice(0, 2), false)
    } finally {
      await fermer()
    }
  })

  await section(j, 'G2. graphe des Courbes dans la carte défilante', async () => {
    for (const sab of [false, true]) {
      const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, w: 320, h: 460, query: '?seed=1' })
      try {
        await geste(cdp, segment(150, 250, 280, 400, 20, 0.7), { type: 'pen' })
        await frame(page, 2)
        await ouvrirEffet(page, 'ajust-curves')
        await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
        if (sab) await page.evaluate(() => { document.getElementById('ajust-graphe').style.touchAction = 'auto' })
        const st = () => page.evaluate(() => ({ fin: window.__encre.ajust().courbes?.gamma?.at(-1)?.y ?? null, top: document.getElementById('ajust-barre').scrollTop, defile: document.getElementById('ajust-barre').scrollHeight > document.getElementById('ajust-barre').clientHeight + 1 }))
        const g = await page.evaluate(() => { const r = document.getElementById('ajust-graphe').getBoundingClientRect(); return { x: r.right - 3, y: r.top + 3, h: r.height } })
        const a = await st()
        await toucher(cdp, g.x, g.y, g.x, g.y + 60)
        await frame(page, 3)
        const b = await st()
        // 60 px sur un graphe de h px couvrant 0..255 : le nœud descend d'environ 255 × 60 / h
        const attendu = 255 - (255 * 60) / g.h
        const suit = b.fin !== null && Math.abs(b.fin - attendu) <= 8 && b.top === a.top
        if (!sab) j.cas('(G) 320 × 460 : carte des Courbes défilante, glisser tactile sur un nœud — il suit, la carte ne défile pas', `≈ ${Math.round(attendu)} · scroll 0`, { a, b }, a.defile && suit)
        else j.cas('CONTRE-PREUVE — le graphe sans `touch-action`, lu « le nœud suit, la carte ne défile pas »', `≈ ${Math.round(attendu)}`, { a, b }, suit, { contrePreuve: true })
        if (erreurs.length) j.cas('(G2) aucune erreur de page', 0, erreurs.slice(0, 2), false)
      } finally {
        await fermer()
      }
    }
  })

  await section(j, 'F. focus et ombres dans la carte', async () => {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, w: 320, h: 568, query: '?seed=1' })
    try {
      await geste(cdp, segment(150, 250, 280, 400, 20, 0.7), { type: 'pen' })
      await frame(page, 2)
      for (const eff of ['ajust-noise', 'ajust-chroma', 'ajust-curves', 'ajust-hsb']) {
        await ouvrirEffet(page, eff)
        const n = await page.evaluate(() => document.querySelectorAll('#ajust-barre button').length)
        await page.evaluate(() => document.querySelector('#ajust-barre button').focus())
        const rognes = []
        for (let k = 0; k < n + 2; k++) {
          const m = await page.evaluate(() => {
            const b = document.getElementById('ajust-barre')
            const q = b.getBoundingClientRect()
            const g = q.left + b.clientLeft, d = g + b.clientWidth, h = q.top + b.clientTop, bas = h + b.clientHeight
            const depasse = (r, ext) => r.left - ext < g - 0.5 || r.right + ext > d + 0.5 || r.top - ext < h - 0.5 || r.bottom + ext > bas + 0.5
            const e = document.activeElement
            if (!b.contains(e)) return null
            const c = getComputedStyle(e)
            const ext = c.outlineStyle !== 'none' ? parseFloat(c.outlineWidth) + parseFloat(c.outlineOffset) : 0
            // les ombres portées des enfants visibles (hors défilement : seules
            // celles du contenu actuellement visible)
            const ombres = [...b.querySelectorAll('*')].filter((x) => {
              if (!x.getClientRects().length) return false
              const s = getComputedStyle(x).boxShadow
              if (s === 'none') return false
              const r = x.getBoundingClientRect()
              if (r.bottom < h || r.top > bas) return false
              const px = Math.max(0, ...[...s.matchAll(/(-?[\d.]+)px/g)].map((m) => Math.abs(parseFloat(m[1]))))
              return depasse(r, px) && !s.includes('inset')
            }).map((x) => x.id || x.className)
            return { id: e.id || e.textContent.trim().slice(0, 12), rogne: ext > 0 && depasse(e.getBoundingClientRect(), ext), ombres }
          })
          if (m === null) break
          if (m.rogne) rognes.push(m.id)
          if (m.ombres.length) rognes.push(...m.ombres.map((o) => 'ombre:' + o))
          await page.keyboard.press('Tab')
          await frame(page, 1)
        }
        j.cas(`(F) 320 × 568, ${eff.replace('ajust-', '')} : au Tab, aucun anneau de focus ni aucune ombre rognés par la carte`, '—', [...new Set(rognes)], rognes.length === 0)
        await fermerEffet(page)
      }
      if (erreurs.length) j.cas('(F) aucune erreur de page', 0, erreurs.slice(0, 2), false)
    } finally {
      await fermer()
    }
  })

  /** La barre de sélection lue au rendu, et les contrôles de la barre latérale
   * qu'elle couvre. */
  const lireSelection = (page) =>
    page.evaluate(() => {
      const b = document.getElementById('selection-bar')
      const r = b.getBoundingClientRect()
      const couverts = [...document.querySelectorAll('#sidebar > *')].filter((e) => e.getClientRects().length && e.id !== '').filter((e) => {
        const q = e.getBoundingClientRect()
        const x = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2)
        return x === null || !e.contains(x)
      }).map((e) => e.id)
      return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height, W: innerWidth, H: innerHeight, couverts }
    })
  async function selectionner(page, cdp, w, h) {
    await geste(cdp, segment(w * 0.45, h * 0.3, w * 0.8, h * 0.5, 20, 0.7), { type: 'pen' })
    await frame(page, 2)
    await page.mouse.move(w * 0.6, h * 0.55)
    await page.keyboard.press('Meta+A')
    await frame(page, 3)
  }

  await section(j, 'S. barre de sélection', async () => {
    for (const [w, h, main] of [[320, 568, 'droite'], [320, 568, 'gauche'], [375, 667, 'droite'], [414, 896, 'droite'], [768, 1024, 'droite'], [1024, 768, 'droite'], [1200, 800, 'droite'], [1470, 900, 'droite']]) {
      const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, w, h, query: '?seed=1' })
      try {
        if (main === 'gauche') await page.evaluate(() => { document.documentElement.dataset.main = 'gauche' })
        await frame(page, 2)
        await selectionner(page, cdp, w, h)
        const s = await lireSelection(page)
        const dedans = s.l >= -0.5 && s.r <= s.W + 0.5 && s.b <= s.H + 0.5
        if (w >= 1200) {
          j.cas(`(S) ${w} × ${h} : la pose d’origine au pixel — la moitié de la fenêtre, centrée`, `${w / 2} · centre ${w / 2}`, { w: s.w, centre: (s.l + s.r) / 2 },
            Math.abs(s.w - w / 2) <= 0.5 && Math.abs((s.l + s.r) / 2 - w / 2) <= 0.5)
        } else if (w >= 600) {
          j.cas(`(S) ${w} × ${h} (iPad) : 600 px, centrée, dans la fenêtre, aucun contrôle latéral couvert`, '600 · centrée · 0', s,
            Math.abs(s.w - 600) <= 0.5 && Math.abs((s.l + s.r) / 2 - w / 2) <= 0.5 && dedans && s.couverts.length === 0)
        } else {
          j.cas(`(S) ${w} × ${h}, main ${main} : plus large que la moitié de la fenêtre, dans la fenêtre, aucun contrôle latéral couvert`, `> ${w / 2} · dedans · 0`, s,
            s.w > w / 2 + 40 && dedans && s.couverts.length === 0)
          if (w === 320 && main === 'droite') {
            await page.evaluate(() => { const b = document.getElementById('selection-bar'); Object.assign(b.style, { left: '50%', right: 'auto', transform: 'translateX(-50%)', marginLeft: '0', marginRight: '0', maxWidth: 'calc(100vw - 24px)', boxSizing: 'content-box', width: 'auto' }) })
            await frame(page, 1)
            const sab = await lireSelection(page)
            j.cas('CONTRE-PREUVE — la barre reposée à `left: 50%` (règle d’avant), lue « plus large que la moitié »', `> ${w / 2}`, { w: sab.w, h: sab.h }, sab.w > w / 2 + 40, { contrePreuve: true })
          }
        }
        if (erreurs.length) j.cas(`(S) ${w} × ${h} : aucune erreur de page`, 0, erreurs.slice(0, 2), false)
      } finally {
        await fermer()
      }
    }
  })

  await section(j, 'P. pellicule des Repères', async () => {
    for (const [w, h] of [[320, 568], [375, 667], [1200, 800]]) {
      const { page, erreurs, fermer } = await ouvrir({ base: BASE, w, h, query: '?seed=1' })
      try {
        await frame(page, 2)
        const avant = await page.evaluate(() => document.getElementById('sidebar').getBoundingClientRect().toJSON())
        await sousBarre(page, true)
        await page.click('#btn-reperes')
        await frame(page, 3)
        await sousBarre(page, false)
        const lire = () => page.evaluate(() => {
          const p = document.getElementById('pellicule')
          const s = document.getElementById('sidebar').getBoundingClientRect()
          const atteint = (id) => { const e = document.getElementById(id); const q = e.getBoundingClientRect(); const x = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return x !== null && e.contains(x) }
          return { ouverte: p.classList.contains('ouvert'), pellHaut: p.getBoundingClientRect().top, bas: s.bottom, haut: s.top, annuler: atteint('btn-undo'), retablir: atteint('btn-redo') }
        })
        const o = await lire()
        if (w >= 1200) {
          j.cas('(P) 1200 × 800, pellicule ouverte : la barre latérale ne bouge pas', JSON.stringify([avant.top, avant.bottom]), { o, avant: [avant.top, avant.bottom] },
            o.ouverte && o.haut === avant.top && o.bas === avant.bottom && o.annuler && o.retablir)
        } else {
          j.cas(`(P) ${w} × ${h}, pellicule ouverte : la barre latérale finit au-dessus d’elle, Annuler et Rétablir atteignables`, `≤ ${Math.round(o.pellHaut)} · atteints`, o,
            o.ouverte && o.bas <= o.pellHaut && o.annuler && o.retablir)
          if (w === 320) {
            await page.evaluate(() => { const s = document.getElementById('sidebar'); for (const v of ['--laterale-decalage', '--laterale-plafond', '--laterale-defilement']) s.style.removeProperty(v) })
            await frame(page, 1)
            const sab = await lire()
            j.cas('CONTRE-PREUVE — variables de la barre latérale retirées pellicule ouverte, lue « Annuler atteignable »', 'atteints', sab, sab.annuler && sab.retablir, { contrePreuve: true })
          }
          // refermée (le bouton Repères, depuis la sous-barre) : la pose d'avant
          await sousBarre(page, true)
          await page.click('#btn-reperes')
          await frame(page, 3)
          await sousBarre(page, false)
          const apres = await page.evaluate(() => document.getElementById('sidebar').getBoundingClientRect().toJSON())
          j.cas(`(P) ${w} × ${h}, pellicule refermée : la barre latérale reprend sa pose d’avant`, JSON.stringify([avant.top, avant.bottom]), [apres.top, apres.bottom],
            apres.top === avant.top && apres.bottom === avant.bottom)
        }
        if (erreurs.length) j.cas(`(P) ${w} × ${h} : aucune erreur de page`, 0, erreurs.slice(0, 2), false)
      } finally {
        await fermer()
      }
    }
  })

  await section(j, 'V. voie haute', async () => {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, w: 375, h: 667, query: '?seed=1' })
    try {
      await geste(cdp, segment(200, 300, 330, 450, 20, 0.7), { type: 'pen' })
      await frame(page, 2)
      const toast = () => page.evaluate(() => { const t = document.getElementById('toast'); const r = t.getBoundingClientRect(); const sb = document.getElementById('sous-barre'); return { visible: t.classList.contains('visible'), t: r.top, sous: sb !== null && !sb.hidden ? sb.getBoundingClientRect().bottom : null } })
      await sousBarre(page, true)
      await page.mouse.move(200, 600)
      await page.keyboard.press('Meta+z')
      await page.waitForTimeout(400)
      const t1 = await toast()
      j.cas('(V) sous-barre ouverte : le toast se pose SOUS elle', `visible · ≥ ${t1.sous}`, t1, t1.visible && t1.sous !== null && t1.t >= t1.sous - 0.5)
      await sousBarre(page, false)
      await page.keyboard.press('Meta+Shift+z')
      await page.waitForTimeout(400)
      const t2 = await toast()
      j.cas('(V) sous-barre refermée : le toast revient à la voie d’origine (52)', '52', t2, t2.visible && Math.abs(t2.t - 52) <= 0.5)
      j.cas('(V) aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  })
})
