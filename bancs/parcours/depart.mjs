/**
 * PARCOURS « depart » — bloc A du dossier de gate (§ 1.0) : le neutre, et la
 * seule chose bloquante.
 *
 *  A1 · SCRIPTÉ — « deux minutes de dessin » condensées : traits à pression
 *       variable, départ lent, zoom molette, pan (bouton du milieu = le vrai
 *       geste souris de nav.ts), ⌘Z / ⇧⌘Z, un calque ajouté puis dessiné.
 *       Ce qu'il PROUVE : aucune erreur page, compte de traits exact à chaque
 *       étape, pression réellement portée dans les points, caméra qui bouge et
 *       encre qui suit, undo/redo bit-exacts sur le compte, calque neuf actif
 *       et porteur. Ce qu'il NE PROUVE PAS : le ressenti (latence, glissé du
 *       zoom, « rien n'a bougé depuis mon dernier test ») — ça reste à Reda.
 *  A2 · MAIN — prémisse matérielle Wacom : aucun banc ne peut la prouver, le
 *       harnais fabrique lui-même le tremblement qu'il prétend mesurer.
 */

import { geste, segment, frame } from '../harnais.mjs'

export const ONGLET = 'depart'

/* ───────────────────────── petits gestes réels ───────────────────────── */

/** Un coup de molette « souris à crans » (deltaY entier ≥ 100, dx = 0) : c'est
 * la branche `notched` de nav.ts, donc un ZOOM, sans modificateur. Sens :
 * deltaY < 0 = zoom avant. */
async function molette(cdp, x, y, deltaY) {
  await cdp.send('Input.dispatchMouseEvent', {
    type: 'mouseWheel', x, y, deltaX: 0, deltaY, pointerType: 'mouse',
  })
}

/** Attend que le zoom lissé (~90 ms sur rAF) se pose. */
async function zoomPose(page) {
  let prec = -1
  for (let k = 0; k < 60; k++) {
    await frame(page, 2)
    const z = await page.evaluate(() => window.__encre.camera.zoom)
    if (Math.abs(z - prec) < 1e-12) return z
    prec = z
  }
  return prec
}

/** PAN à la souris par le BOUTON DU MILIEU (nav.ts `isMousePan` : button 1),
 * de (x0,y0) à (x1,y1), échantillonné. */
async function panMilieu(cdp, x0, y0, x1, y1, n = 16) {
  const commun = { button: 'middle', buttons: 4, clickCount: 1, pointerType: 'mouse' }
  await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mousePressed', x: x0, y: y0 })
  for (let i = 1; i <= n; i++) {
    const u = i / n
    await cdp.send('Input.dispatchMouseEvent', {
      ...commun, type: 'mouseMoved', x: x0 + (x1 - x0) * u, y: y0 + (y1 - y0) * u,
    })
  }
  await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseReleased', buttons: 0, x: x1, y: y1 })
}

/** Attend l'arrêt de l'inertie de pan (4.11) : la caméra ne bouge plus. */
async function camPosee(page) {
  let prec = null
  for (let k = 0; k < 90; k++) {
    await frame(page, 2)
    const c = await page.evaluate(() => [window.__encre.camera.x, window.__encre.camera.y])
    if (prec !== null && Math.abs(c[0] - prec[0]) < 1e-9 && Math.abs(c[1] - prec[1]) < 1e-9) return c
    prec = c
  }
  return prec
}

/** Un trait avec un profil de pression VARIABLE (léger → appuyé → léger) et un
 * DÉPART LENT (les 4 premiers points serrés, 1 px d'écart). */
function traitPression(x0, y0, x1, y1, n = 30) {
  const pts = []
  for (let i = 0; i < 4; i++) pts.push([x0 + i, y0, 0.12 + i * 0.03])
  for (let i = 0; i <= n; i++) {
    const u = i / n
    const p = 0.15 + 0.75 * Math.sin(Math.PI * u) // 0,15 → 0,9 → 0,15
    pts.push([x0 + 4 + (x1 - x0 - 4) * u, y0 + (y1 - y0) * u, +p.toFixed(3)])
  }
  return pts
}

const lire = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    const st = E.state()
    const vivants = E.strokes.filter((s) => !s.deleted)
    return {
      traits: vivants.length,
      total: E.strokes.length,
      zoom: E.camera.zoom,
      x: E.camera.x,
      y: E.camera.y,
      calques: st.calques.length,
      actif: st.actif,
      parCalque: vivants.reduce((m, s) => ((m[s.layerId] = (m[s.layerId] ?? 0) + 1), m), {}),
      dernierPressions: vivants.length === 0 ? [] : (() => {
        const s = vivants[vivants.length - 1]
        const out = []
        for (let i = 2; i < s.points.length; i += 3) out.push(s.points[i])
        return out
      })(),
      outil: E.tools.tool,
    }
  })

/* ───────────────────────────── A1 ───────────────────────────── */

export const PARCOURS = {
  A1: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: 1280,
    h: 800,
    async jouer({ page, cdp, j, capture, erreurs, pilote }) {
      const CX = 640, CY = 430
      const e0 = await pilote.etat(page)
      // `?seed=1` SÈME un trait (main.ts ~16954) : tous les comptes sont RELATIFS à n0.
      const n0 = e0.traits
      j.cas('prémisse · stylo actif, document semé (?seed=1 → 1 trait)', 'brosse/pen, 1', `${e0.outil}/${e0.outilModele}, ${n0}`,
        e0.outil === 'brosse' && e0.outilModele === 'pen' && n0 === 1)
      await capture('avant')

      /* ── 1 · huit traits à pression variable, départ lent ── */
      const traits = [
        traitPression(300, 250, 620, 260), traitPression(300, 320, 640, 300),
        traitPression(320, 400, 600, 470), traitPression(700, 250, 980, 420),
        traitPression(720, 480, 960, 300), traitPression(300, 560, 980, 580),
        traitPression(360, 620, 520, 500), traitPression(820, 640, 1000, 520),
      ]
      let k = 0
      for (const t of traits) {
        const obs = await pilote.obstacle(page, t)
        if (obs !== null) { j.cas(`trait ${k} · obstacle`, 'aucun', obs, false); return { verdict: 'KO', preuve: obs } }
        await geste(cdp, t, { type: 'pen' })
        await frame(page, 2)
        k++
      }
      let s = await lire(page)
      j.cas('1 · 8 traits stylet posés', n0 + 8, s.traits, s.traits === n0 + 8)
      const pr = s.dernierPressions
      const pMin = Math.min(...pr), pMax = Math.max(...pr)
      j.cas('1 · pression VARIABLE portée jusqu\'aux points du dernier trait', 'min < 0,3 et max > 0,7',
        `min ${pMin.toFixed(2)} max ${pMax.toFixed(2)} sur ${pr.length} pts`, pMin < 0.3 && pMax > 0.7)
      await capture('traits')

      /* ── 2 · zoom molette vers un point, puis retour ── */
      const z0 = s.zoom
      for (let i = 0; i < 6; i++) { await molette(cdp, 640, 400, -120); await frame(page, 1) }
      const zIn = await zoomPose(page)
      j.cas('2 · zoom avant à la molette (6 crans)', `> ${(z0 * 2).toFixed(2)}`, zIn.toFixed(3), zIn > z0 * 2)
      await capture('zoom-avant')
      for (let i = 0; i < 6; i++) { await molette(cdp, 640, 400, +120); await frame(page, 1) }
      const zBack = await zoomPose(page)
      // Calibrage EP (nav.ts) : un cran = f = 1 ∓ 0,25, donc 6 crans arrière =
      // ×0,75⁶ depuis zIn — PAS l'inverse du zoom avant (1,25 × 0,75 = 0,9375).
      const zAttendu = zIn * 0.75 ** 6
      j.cas('2 · zoom arrière = ×0,75 par cran (calibrage EP)', `≈ ${zAttendu.toFixed(3)} (±5 %)`, zBack.toFixed(3),
        Math.abs(zBack - zAttendu) / zAttendu < 0.05)
      s = await lire(page)
      j.cas('2 · le zoom ne touche pas au compte de traits', n0 + 8, s.traits, s.traits === n0 + 8)

      /* ── 3 · pan au bouton du milieu, puis retour ── */
      const [px0, py0] = [s.x, s.y]
      await panMilieu(cdp, CX, CY, CX - 200, CY - 120)
      const [px1, py1] = await camPosee(page)
      const dep = Math.hypot(px1 - px0, py1 - py0) * s.zoom
      j.cas('3 · pan bouton-milieu déplace la caméra', '≥ 200 px écran', `${dep.toFixed(0)} px`, dep >= 200)
      await capture('pan')
      await panMilieu(cdp, CX - 200, CY - 120, CX, CY)
      const [px2, py2] = await camPosee(page)
      const retour = Math.hypot(px2 - px0, py2 - py0) * s.zoom
      // L'inertie (4.11) peut prolonger le lâcher : tolérance 40 px écran.
      j.cas('3 · pan retour ramène près du départ', '≤ 40 px écran', `${retour.toFixed(0)} px`, retour <= 40)
      s = await lire(page)
      j.cas('3 · le pan ne touche pas au compte de traits', n0 + 8, s.traits, s.traits === n0 + 8)

      /* ── 4 · ⌘Z ×2, ⇧⌘Z ×1 ── */
      await page.keyboard.press('Meta+z'); await frame(page, 2)
      await page.keyboard.press('Meta+z'); await frame(page, 2)
      s = await lire(page)
      j.cas('4 · deux ⌘Z retirent deux traits', n0 + 6, s.traits, s.traits === n0 + 6)
      await page.keyboard.press('Shift+Meta+z'); await frame(page, 2)
      s = await lire(page)
      j.cas('4 · un ⇧⌘Z en rend un', n0 + 7, s.traits, s.traits === n0 + 7)
      await capture('undo')
      // Le trait REFAIT est apparu HACHURÉ sur la capture à 2 frames (1er run) :
      // on suit le transitoire — frames 4, 10, 30 — et la file de cuisson.
      const suivi = []
      for (const [nom, n] of [['redo-f4', 2], ['redo-f10', 6], ['redo-f30', 20]]) {
        await frame(page, n)
        const st = await page.evaluate(() => { const x = window.__encre.state(); return { far: x.farMode, mounted: x.mounted, queue: x.queue } })
        suivi.push(`${nom}: far=${st.far} mounted=${st.mounted} queue=${st.queue}`)
        await capture(nom)
      }
      j.note(`transitoire après ⇧⌘Z · ${suivi.join(' · ')}`)

      /* ── 5 · calque neuf par le panneau, un trait dessus ── */
      const calques0 = s.calques, actif0 = s.actif
      for (let i = 0; i < 3 && !(await page.evaluate(() => document.getElementById('calques').classList.contains('ouvert'))); i++) {
        await page.click('#btn-calques'); await page.waitForTimeout(140)
      }
      const ouvert = await page.evaluate(() => document.getElementById('calques').classList.contains('ouvert'))
      j.cas('5 · le panneau Calques s\'ouvre par son bouton', true, ouvert, ouvert)
      await page.click('#calques .entete button:last-child'); await page.waitForTimeout(160); await frame(page, 2)
      s = await lire(page)
      j.cas('5 · « ＋ » ajoute un calque et l\'active', `${calques0 + 1} calques, actif ≠ ${actif0}`,
        `${s.calques} calques, actif ${s.actif}`, s.calques === calques0 + 1 && s.actif !== actif0)
      await capture('calques')
      // Refermer le panneau par le même bouton pour dessiner sans obstacle.
      for (let i = 0; i < 3 && (await page.evaluate(() => document.getElementById('calques').classList.contains('ouvert'))); i++) {
        await page.click('#btn-calques'); await page.waitForTimeout(140)
      }
      const t9 = segment(400, 700, 900, 690, 24, 0.6)
      const obs9 = await pilote.obstacle(page, t9)
      j.cas('5 · le canvas est libre après fermeture du panneau', 'aucun obstacle', obs9 ?? 'aucun', obs9 === null)
      await geste(cdp, t9, { type: 'pen' })
      await frame(page, 2)
      s = await lire(page)
      j.cas('5 · le trait va sur le calque NEUF', `${n0 + 8} traits, 1 sur ${s.actif}`,
        `${s.traits} traits, ${s.parCalque[s.actif] ?? 0} sur ${s.actif}`, s.traits === n0 + 8 && (s.parCalque[s.actif] ?? 0) === 1)
      await frame(page, 3)
      await capture('apres')

      /* ── 6 · stabilité et erreurs page ── */
      const fin = await lire(page)
      j.cas('6 · compte final stable (n0 + 8 vivants)', n0 + 8, fin.traits, fin.traits === n0 + 8)
      j.cas('6 · aucune erreur page pendant les deux minutes', 0, erreurs.length, erreurs.length === 0)
      /* Contre-preuve : le journal sait encore dire non (leçon n°95). */
      j.cas('CP · « n0 + 9 traits vivants »', 'doit tomber', fin.traits, fin.traits === n0 + 9, { contrePreuve: true })

      const ok = fin.traits === n0 + 8 && erreurs.length === 0 && pMin < 0.3 && pMax > 0.7 && zIn > z0 * 2 && dep >= 200
      return {
        verdict: ok ? 'OK' : 'KO',
        preuve: `8 traits stylet + 1 semé (pression ${pMin.toFixed(2)}→${pMax.toFixed(2)}), zoom ×${(zIn / z0).toFixed(1)} puis ×0,75⁶, pan ${dep.toFixed(0)} px, ⌘Z ${n0 + 8}→${n0 + 6}→${n0 + 7}, calque neuf porteur, ${erreurs.length} erreur page`,
        note: 'Ressenti (latence, glissé du zoom, « rien n\'a bougé ») à Reda ; le banc ne mesure que l\'état et l\'absence d\'erreur. Vu sur capture : le trait REFAIT par ⇧⌘Z apparaît HACHURÉ à 2 frames (capture undo) puis plein dès la frame 4 (redo-f4) — transitoire de recuisson ≤ 4 frames, état final juste ; à Reda de dire s\'il le voit clignoter sur son écran.',
      }
    },
  },

  /* ───────────────────────────── A2 ───────────────────────────── */
  A2: {
    mode: 'MAIN',
    raison: 'Prémisse MATÉRIELLE : une pointe Wacom posée et immobile doit continuer d\'émettre des pointermove (> 10 events/s). Le harnais CDP FABRIQUE le tremblement qu\'il prétend mesurer : aucun banc ne peut la prouver (gate-manuel-constats.md:837).',
    consigne: 'Sur ton canvas, touche `d` (overlay d\'entrée), pose la pointe de la Wacom sur la tablette et tiens-la immobile ~2 s. Regarde `events/s` : il doit rester > 10, et la ligne `quickshape` passer à VERROUILLÉ après ~550 ms. Si events/s tombe à 0 : bloquant (le correctif n°19 tuerait QuickShape au stylet).',
  },
}
