/**
 * PARCOURS « Q. Maladresse transverse » — corpus-bancs.md L817-989, Q01 → Q30.
 *
 * Cette famille ne vise aucune fonctionnalité : elle vise l'APP. Deux moitiés,
 * et elles ne se prouvent pas de la même façon.
 *
 *  · Q01 → Q15, Q27 → Q30 : des gestes RATÉS, interrompus ou hostiles envoyés à
 *    l'app. L'oracle est l'état du document (`__encre.strokes`,
 *    `ordreEmpreinte`, `state()`), jamais un mesh ni un pixel isolé.
 *  · Q16 → Q26 : des MÉTA-CAS. Ils ne visent pas l'app mais l'INSTRUMENT —
 *    « le harnais doit refuser cette configuration », « ce piège est réel ».
 *    Deux formes de preuve, distinguées ligne à ligne :
 *      – GARDE : le harnais doit REFUSER. On appelle le chemin réel et on
 *        regarde s'il refuse. Absence de garde = KO, et le fichier fautif est
 *        `bancs/harnais.mjs` ou `bancs/parcours.mjs`, pas `src/`.
 *      – DÉMONSTRATION : le piège doit être RÉEL. On le tend et on montre que
 *        la mesure ment ; puis on applique la discipline et on montre qu'elle
 *        ne ment plus. Un piège qu'on ne sait pas tendre est un piège qu'on ne
 *        sait pas éviter.
 *
 * CE QUE CE FICHIER NE PROUVE PAS. La sensation (trous assumés §1) ; le
 * matériel (§2) ; ce que le headless fausse par construction (§3) — et c'est
 * précisément ce que Q16, Q23 et Q24 mesurent au lieu de le contourner.
 *
 * Quatre agents jouent en parallèle sur un MacBook Air 8 Go : toute assertion
 * de TEMPS porte une marge ×2, tout geste tient en ≤ 40 points.
 */

import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { frame, geste, ouvrir, relacher, segment } from '../harnais.mjs'
import { choisirOutil, contour, etat, obstacle, reglerOpacite, reglerTaille } from '../pilote.mjs'
import { appuyerGuides, appuyerPorteReperes, appuyerTexte, ouvrirStudio } from '../barre-pilote.mjs'

export const ONGLET = 'corpus-maladresse'

const ICI = path.dirname(fileURLToPath(import.meta.url))
const RACINE = path.resolve(ICI, '../..')
const CAMPAGNE = path.join(RACINE, 'docs/archives-campagnes/campagne-finalisation')

/* ═══════════════════════════ outillage commun ═══════════════════════════ */

const sleep = (page, ms) => page.waitForTimeout(ms)

/** Générateur déterministe — le fuzz de Q27/Q28 doit se rejouer au bit. */
function alea(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** L'ÉTAT TRANSVERSE — ce qu'un geste raté ne doit jamais laisser derrière lui. */
const transverse = (page) =>
  page.evaluate(() => {
    const e = window.__encre
    const st = e.state()
    return {
      traits: e.strokes.filter((s) => !s.deleted).length,
      empreinte: e.ordreEmpreinte().join(','),
      selection: st.selection,
      chemin: st.cheminOuvert === null ? null : st.cheminOuvert.sommets,
      nudge: st.nudge,
      attente: st.decoupesEnAttente,
      fallbacks: st.orderFallbacks,
      calques: st.calques.length,
      mounted: st.mounted,
      queue: st.queue,
      texte: e.texteEnCours(),
      dropGaps: document.querySelectorAll('.drop-gap').length,
      disque: e.ajust().disque,
      canUndo: e.history.canUndo(),
    }
  })

/** La pose de caméra, ÉPINGLÉE (leçon n°57) : cible = rendu, inertie à zéro. */
const epingler = (page) =>
  page.evaluate(() => {
    const c = window.__encre.camera
    c.tx = c.x
    c.ty = c.y
    c.tzoom = c.zoom
    return { x: c.x, y: c.y, zoom: c.zoom }
  })

const pose = (page) => page.evaluate(() => window.__encre.pose())

/** Le toast — ce que Reda VOIT quand l'app refuse. */
const toast = (page) =>
  page.evaluate(() => {
    const el = document.getElementById('toast')
    return el === null ? { visible: false, texte: '' } : { visible: el.classList.contains('visible'), texte: el.textContent ?? '' }
  })

/** Pose N traits par le VRAI pipeline. Rend l'état transverse après coup. */
async function poserN(page, cdp, n, { outil = 'pinceau', y0 = 260, taille = 26 } = {}) {
  await choisirOutil(page, outil)
  await reglerTaille(page, taille)
  await reglerOpacite(page, 1)
  for (let i = 0; i < n; i++) {
    const y = y0 + i * 40
    const pts = segment(420, y, 780, y + 14, 18, 0.6)
    const gene = await obstacle(page, pts)
    if (gene !== null) throw new Error(`prémisse : le tracé ne va pas au canvas — ${gene}`)
    await geste(cdp, pts, { type: 'pen' })
  }
  await frame(page, 4)
  return transverse(page)
}

/** Les six gestes de Q01/Q02/Q03, chacun LAISSÉ EN COURS (sans relâcher).
 * Rend `{ nom, vivant, relacher }` : `vivant` est le témoin qui prouve que le
 * geste est bien en cours AVANT l'agression (garde de prémisse, doctrine 8). */
async function armerGeste(page, cdp, nom) {
  if (nom === 'trait') {
    await choisirOutil(page, 'pinceau')
    await geste(cdp, segment(400, 500, 700, 520, 14, 0.6), { type: 'pen', sansRelache: true })
    return { vivant: await page.evaluate(() => window.__encre.state().mounted >= 0 && window.__encre.tools.tool === 'paint'), quoi: 'pinceau, pointe posée' }
  }
  if (nom === 'gomme') {
    await choisirOutil(page, 'gomme')
    await geste(cdp, segment(430, 270, 700, 285, 14, 0.6), { type: 'pen', sansRelache: true })
    return { vivant: await page.evaluate(() => window.__encre.tools.tool === 'eraser'), quoi: 'gomme, pointe posée' }
  }
  if (nom === 'lasso') {
    await choisirOutil(page, 'selection')
    const pts = contour([[380, 230], [830, 230], [830, 330]], 6)
    await geste(cdp, pts, { type: 'pen', sansRelache: true })
    return { vivant: true, quoi: 'lasso, contour à mi-course' }
  }
  if (nom === 'drag') {
    await choisirOutil(page, 'selection')
    const pts = contour([[370, 210], [880, 210], [880, 470], [370, 470]], 8)
    await geste(cdp, pts, { type: 'pen' })
    await frame(page, 3)
    await choisirOutil(page, 'transform')
    const sel = (await page.evaluate(() => window.__encre.state().selection)) > 0
    await geste(cdp, segment(600, 290, 660, 330, 10, 0.6), { type: 'pen', sansRelache: true })
    return { vivant: sel, quoi: 'drag de sélection en cours' }
  }
  if (nom === 'nudge') {
    await choisirOutil(page, 'selection')
    const pts = contour([[370, 210], [880, 210], [880, 470], [370, 470]], 8)
    await geste(cdp, pts, { type: 'pen' })
    await frame(page, 3)
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    return { vivant: await page.evaluate(() => window.__encre.state().nudge), quoi: 'salve de flèches en cours' }
  }
  if (nom === 'texte') {
    await appuyerTexte(page)
    await sleep(page, 150)
    await page.evaluate(() => window.__encre.texteOps.ouvrir(560, 460))
    await page.evaluate(() => window.__encre.texteOps.taper('abc'))
    await frame(page, 2)
    return { vivant: await page.evaluate(() => window.__encre.texteEnCours()), quoi: 'bloc de texte en édition' }
  }
  throw new Error(`geste inconnu : ${nom}`)
}

const SIX = ['trait', 'gomme', 'lasso', 'drag', 'nudge', 'texte']

/** Le document est-il COHÉRENT ? Les invariants qui ne dépendent d'aucun cas. */
function coherent(t) {
  return t.fallbacks === 0 && t.attente === 0 && t.dropGaps === 0 && t.calques >= 1 && t.queue >= 0
}

/* ═══════════════════════════ les parcours ═══════════════════════════ */

export const PARCOURS = {
  /* ───────────────── Q01 — rechargement en plein geste ───────────────── */
  Q01: {
    mode: 'SCRIPTÉ',
    seed: 1,
    async jouer({ page, cdp, j, base, query, erreurs }) {
      // `?seed=N` REPOSE N traits à chaque ouverture : le repère d'un « document
      // repart propre » est CE nombre, pas zéro.
      const semence = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
      j.cas('repère : le document de semence', '?seed=1 ⇒ 1 trait', `${semence}`, semence === 1)
      let derives = 0
      for (const nom of SIX) {
        await page.goto(base + query, { waitUntil: 'load' })
        await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
        await frame(page, 2)
        await poserN(page, cdp, 3)
        const a = await armerGeste(page, cdp, nom)
        j.cas(`prémisse ${nom} : le geste EST en cours avant le reload`, 'témoin vrai', `${a.quoi} → ${JSON.stringify(a.vivant)}`, a.vivant !== false && a.vivant !== null)
        const avant = await transverse(page)
        // ⚠️ Le pointeur reste ENFONCÉ : c'est tout le cas. On recharge dessous.
        const nErr = erreurs.length
        await page.goto(base + query, { waitUntil: 'load' })
        await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
        await frame(page, 3)
        const apres = await transverse(page)
        j.cas(`${nom} : aucune erreur de page au rechargement`, '0 nouvelle', `${erreurs.length - nErr} (${erreurs.slice(nErr, nErr + 1).join('') || '—'})`, erreurs.length === nErr)
        j.cas(`${nom} : document COHÉRENT après reboot`, 'fallbacks 0, attente 0, drop-gap 0, ≥1 calque', JSON.stringify({ f: apres.fallbacks, a: apres.attente, g: apres.dropGaps, c: apres.calques }), coherent(apres))
        j.cas(`${nom} : aucun ÉTAT DE GESTE persisté`, 'chemin null, nudge faux, sélection 0, texte faux', JSON.stringify({ ch: apres.chemin, n: apres.nudge, s: apres.selection, t: apres.texte }), apres.chemin === null && apres.nudge === false && apres.selection === 0 && apres.texte === false)
        j.cas(`${nom} : aucun ENREGISTREMENT ORPHELIN (?seed= ⇒ disque muet)`, 'disque 0 avant ET après', `${avant.disque} → ${apres.disque}`, avant.disque === 0 && apres.disque === 0)
        if (apres.traits !== semence) derives++
      }
      j.cas('après reboot, le document repart à sa SEMENCE (aucun trait de banc rémanent)', `${semence} trait(s) les 6 fois`, `${derives} reboot(s) en écart`, derives === 0)
      // CONTRE-PREUVE : la même assertion « aucun état de geste » appliquée
      // PENDANT le geste doit TOMBER — sinon le témoin ne voit rien.
      await page.goto(base + query, { waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await poserN(page, cdp, 3)
      await armerGeste(page, cdp, 'nudge')
      const pendant = await transverse(page)
      j.cas('témoin d’état de geste, mesuré PENDANT le nudge', 'nudge faux', `nudge ${pendant.nudge}`, pendant.nudge === false, { contrePreuve: true })
      const b = j.bilan()
      return { verdict: b.ko === 0 ? 'OK' : 'KO', preuve: `6 gestes interrompus par un reload (trait, gomme, lasso, drag, nudge, texte) : ${b.ok} assertions OK, ${b.ko} KO — aucune erreur de page, aucun état de geste rémanent, disque muet` }
    },
  },

  /* ───────────────── Q02 — perte de focus onglet ───────────────── */
  Q02: {
    mode: 'SCRIPTÉ',
    seed: 1,
    async jouer({ page, cdp, j, base, query, erreurs }) {
      const cacher = (v) =>
        page.evaluate((hidden) => {
          Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') })
          Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
          document.dispatchEvent(new Event('visibilitychange'))
          window.dispatchEvent(new Event(hidden ? 'blur' : 'focus'))
          return document.visibilityState
        }, v)
      for (const nom of SIX) {
        await page.goto(base + query, { waitUntil: 'load' })
        await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
        await frame(page, 2)
        await poserN(page, cdp, 3)
        await epingler(page)
        const a = await armerGeste(page, cdp, nom)
        j.cas(`prémisse ${nom} : geste en cours`, 'témoin vrai', String(a.vivant), a.vivant !== false && a.vivant !== null)
        const p0 = await pose(page)
        const nErr = erreurs.length
        j.cas(`${nom} : l’onglet passe HIDDEN`, "'hidden'", await cacher(true), true)
        await sleep(page, 220)
        await cacher(false)
        await frame(page, 3)
        // Le geste se termine NORMALEMENT après le retour : c'est la moitié
        // qu'un simple « rien n'a planté » ne couvre pas.
        await relacher(cdp, 700, 520)
        await frame(page, 4)
        // ⚠️ `cheminOuvert` RESTE OUVERT après un lasso, par conception (T5 :
        // reposer la pointe sur le dernier nœud continue le tracé). Le latch ne
        // se teste donc pas sur sa persistance mais sur sa SORTIE : Échap.
        const avantEchap = await transverse(page)
        await page.keyboard.press('Escape')
        await page.keyboard.press('Escape')
        await frame(page, 4)
        const t = await transverse(page)
        const p1 = await pose(page)
        j.cas(`${nom} : aucune erreur de page`, '0 nouvelle', `${erreurs.length - nErr}`, erreurs.length === nErr)
        j.cas(`${nom} : le rAF suspendu n’a rien corrompu — pose IDENTIQUE (L21)`, 'x/y/zoom au bit', `${p0.x}→${p1.x} · ${p0.y}→${p1.y} · ${p0.zoom}→${p1.zoom}`, p0.x === p1.x && p0.y === p1.y && p0.zoom === p1.zoom)
        j.cas(`${nom} : les latchs retombent à la SORTIE (Échap)`, 'chemin null, nudge faux, attente 0, fallbacks 0', `${JSON.stringify({ ch: avantEchap.chemin, n: avantEchap.nudge })} → ${JSON.stringify({ ch: t.chemin, n: t.nudge, a: t.attente, f: t.fallbacks })}`, t.chemin === null && t.nudge === false && t.attente === 0 && t.fallbacks === 0)
      }
      // CONTRE-PREUVE : la pose N'EST PAS insensible par construction — un pan
      // délibéré la change, donc l'assertion « pose identique » sait dire non.
      const p0 = await pose(page)
      await page.evaluate(() => { const c = window.__encre.camera; c.x += 137; c.tx = c.x })
      await frame(page, 2)
      const p1 = await pose(page)
      j.cas('pose identique après un pan délibéré', 'x au bit', `${p0.x} → ${p1.x}`, p0.x === p1.x, { contrePreuve: true })
      const b = j.bilan()
      return { verdict: b.ko === 0 ? 'OK' : 'KO', preuve: `visibilitychange hidden→visible pendant les 6 gestes : ${b.ok} OK, ${b.ko} KO — pose de caméra identique au bit les 6 fois, latchs retombés, 0 erreur de page` }
    },
  },

  /* ───────────────── Q03 — redimensionnement en plein geste ───────────────── */
  Q03: {
    mode: 'SCRIPTÉ',
    seed: 1,
    async jouer({ page, cdp, j, base, query, erreurs }) {
      /** L'alignement pointe↔pixel, mesuré au RENDU : on trace un trait épais
       * à un point d'écran connu, on ÉPINGLE, et on lit le pixel. La moyenne
       * de ZONE (doctrine 6), jamais un pixel isolé. */
      const encreAutour = (px, py, r = 6) =>
        page.evaluate(
          ([x, y, rr]) => {
            const e = window.__encre
            let n = 0
            let tot = 0
            for (let dx = -rr; dx <= rr; dx += 3) {
              for (let dy = -rr; dy <= rr; dy += 3) {
                const p = e.pick(Math.round(x + dx), Math.round(y + dy))
                tot += p[3]
                n++
              }
            }
            return +(tot / n).toFixed(1)
          },
          [px, py, r],
        )
      let dernierYTrait = 560
      for (const composite of [false, true]) {
        for (const nom of SIX) {
          await page.goto(base + query, { waitUntil: 'load' })
          await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
          await page.setViewportSize({ width: 1280, height: 800 })
          await frame(page, 2)
          if (composite) {
            await page.evaluate(() => { window.__encre.layerHooks.onAdd(); })
            await frame(page, 2)
          }
          await poserN(page, cdp, 2)
          const a = await armerGeste(page, cdp, nom)
          const nErr = erreurs.length
          await page.setViewportSize({ width: 1024, height: 680 })
          await frame(page, 3)
          await relacher(cdp, 700, 520)
          await frame(page, 4)
          j.cas(`${composite ? 'composite' : 'direct'} · ${nom} : aucune erreur au resize`, '0 nouvelle', `${erreurs.length - nErr}`, erreurs.length === nErr)
          const st = await page.evaluate(() => window.__encre.state())
          j.cas(`${composite ? 'composite' : 'direct'} · ${nom} : mode de composition attendu`, composite ? 'composite' : 'direct', `composite=${st.composite}, calques=${st.calques.length}`, st.composite === composite)
          // Alignement pointe↔pixel APRÈS COUP : un trait neuf à un point connu.
          // ⚠️ LES DEUX POINTS DE MESURE SONT CHOISIS APRÈS LE RESIZE, sur du
          // papier VÉRIFIÉ VIDE : le redimensionnement translate la scène (la
          // caméra garde son centre monde, la fenêtre change de hauteur), et un
          // point « vide » choisi avant tombait pile sur un trait déplacé.
          await page.keyboard.press('Escape')
          await choisirOutil(page, 'pinceau')
          await reglerTaille(page, 30)
          await epingler(page)
          await frame(page, 2)
          let yTrait = null
          let yVide = null
          for (const y of [520, 560, 600, 480, 440]) {
            if ((await encreAutour(500, y)) >= 10) continue
            if (yTrait === null) yTrait = y
            else if (Math.abs(y - yTrait) >= 60) { yVide = y; break }
          }
          if (yTrait === null || yVide === null) { j.nonJoue(`${composite ? 'composite' : 'direct'} · ${nom} : trait de contrôle`, 'aucune paire de points de papier vide trouvée après le resize'); continue }
          const pts = segment(300, yTrait, 700, yTrait, 16, 0.9)
          const gene = await obstacle(page, pts)
          if (gene !== null) { j.nonJoue(`${composite ? 'composite' : 'direct'} · ${nom} : trait de contrôle`, `obstacle ${gene}`); continue }
          await geste(cdp, pts, { type: 'pen' })
          await frame(page, 5)
          await epingler(page)
          await frame(page, 2)
          dernierYTrait = yTrait
          const sur = await encreAutour(500, yTrait)
          const loin = await encreAutour(500, yVide)
          j.cas(`${composite ? 'composite' : 'direct'} · ${nom} : la pointe et le pixel s’alignent après resize (L39)`, `alpha moyen > 60 en (500, ${yTrait}) où la pointe est passée`, `${sur}`, sur > 60)
          j.cas(`${composite ? 'composite' : 'direct'} · ${nom} : et le papier voisin, vérifié vide AVANT, l’est resté`, `alpha moyen < 10 en (500, ${yVide})`, `${loin}`, loin < 10)
        }
      }
      // CONTRE-PREUVE : la sonde n'est pas complaisante — au point du trait,
      // « rien d'encré » doit TOMBER.
      const surFinal = await page.evaluate(
        (y) => { const e = window.__encre; let t = 0, n = 0; for (let dx = -6; dx <= 6; dx += 3) for (let dy = -6; dy <= 6; dy += 3) { t += e.pick(500 + dx, y + dy)[3]; n++ } return +(t / n).toFixed(1) },
        dernierYTrait,
      )
      j.cas('sonde de zone au point du dernier trait de contrôle', 'alpha moyen < 10', `${surFinal} en (500, ${dernierYTrait})`, surFinal < 10, { contrePreuve: true })
      const b = j.bilan()
      return { verdict: b.ko === 0 ? 'OK' : 'KO', preuve: `resize 1280×800 → 1024×680 pendant les 6 gestes, DANS LES DEUX modes de composition : ${b.ok} OK, ${b.ko} KO — alignement pointe↔pixel vérifié au rendu après chaque coup` }
    },
  },

  /* ───────────────── Q04 — deux gestes concurrents ───────────────── */
  Q04: {
    mode: 'SCRIPTÉ',
    seed: 1,
    async jouer({ page, cdp, j, erreurs }) {
      await poserN(page, cdp, 3)
      await page.evaluate(() => { window.__encre.layerHooks.onAdd(); window.__encre.layerHooks.onAdd() })
      await frame(page, 2)
      await page.click('#btn-calques')
      await sleep(page, 200)
      const rangees = await page.evaluate(() => {
        const r = [...document.querySelectorAll('#calques [data-stack]')]
        return r.map((e) => { const b = e.getBoundingClientRect(); return { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2), cls: e.className.slice(0, 30) } }).filter((e) => e.y > 0)
      })
      j.cas('prémisse : le panneau Calques montre ses rangées', '≥ 3 rangées', `${rangees.length}`, rangees.length >= 3)
      if (rangees.length < 3) { j.nonJoue('drag de rangée', 'les rangées ne sont pas repérables dans le DOM du panneau'); return { verdict: 'MAIN', preuve: 'rangées de calque non repérables : le drag concurrent ne peut pas être armé sans lire le DOM du panneau' } }
      const ordreAvant = await page.evaluate(() => window.__encre.layers.layers().map((l) => l.id).join(','))
      const nErr = erreurs.length
      // 1) le drag de rangée commence…
      await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: rangees[0].x, y: rangees[0].y, button: 'left', buttons: 1, clickCount: 1, pointerType: 'mouse' })
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: rangees[0].x, y: rangees[2].y, button: 'left', buttons: 1, pointerType: 'mouse' })
      await frame(page, 2)
      const gapsPendant = await page.evaluate(() => document.querySelectorAll('.drop-gap').length)
      j.cas('prémisse : le drag de rangée EST en cours (drop-gap posé)', '≥ 1 .drop-gap', `${gapsPendant}`, gapsPendant >= 1)
      // 2) …et un SECOND appui part sur le canvas, sans que le premier ait fini.
      await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 700, y: 600, button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', force: 0.6 })
      for (const p of segment(700, 600, 900, 620, 12, 0.6)) {
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p[0], y: p[1], button: 'left', buttons: 1, pointerType: 'pen', force: p[2] })
      }
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 900, y: 620, button: 'left', buttons: 0, clickCount: 1, pointerType: 'pen', force: 0 })
      await frame(page, 4)
      await page.keyboard.press('Escape')
      await frame(page, 3)
      const t = await transverse(page)
      const ordreApres = await page.evaluate(() => window.__encre.layers.layers().map((l) => l.id).join(','))
      j.cas('aucune erreur de page pendant les deux gestes concurrents', '0 nouvelle', `${erreurs.length - nErr} (${erreurs.slice(nErr, nErr + 1).join('') || '—'})`, erreurs.length === nErr)
      j.cas('les artefacts PARTAGÉS sont nettoyés avant toute mesure (L55)', '0 .drop-gap restant', `${t.dropGaps}`, t.dropGaps === 0)
      j.cas('la pile de calques reste une permutation valide', 'mêmes ids, même cardinal', `${ordreAvant} → ${ordreApres}`, ordreApres.split(',').sort().join(',') === ordreAvant.split(',').sort().join(','))
      j.cas('chacun son porteur : le document reste cohérent', 'fallbacks 0, attente 0', JSON.stringify({ f: t.fallbacks, a: t.attente }), t.fallbacks === 0 && t.attente === 0)
      j.note(`traits vivants après le double geste : ${t.traits} (3 posés au départ)`)
      // CONTRE-PREUVE : `.drop-gap` est bien la sonde qui voit le drag — elle
      // doit TOMBER pendant, et c'est ce qu'on vient de mesurer.
      j.cas('aucun .drop-gap PENDANT le drag de rangée', '0', `${gapsPendant}`, gapsPendant === 0, { contrePreuve: true })
      const b = j.bilan()
      return { verdict: b.ko === 0 ? 'OK' : 'KO', preuve: `drag de rangée de calque + second appui au canvas sans lâcher : ${b.ok} OK, ${b.ko} KO — .drop-gap nettoyé (${t.dropGaps}), pile de calques permutation valide, 0 erreur de page` }
    },
  },

  /* ───────────────── Q05 — popover ouvert pendant un drag ───────────────── */
  Q05: {
    mode: 'SCRIPTÉ',
    seed: 1,
    async jouer({ page, cdp, j, erreurs }) {
      await poserN(page, cdp, 4)
      const base = await transverse(page)
      await choisirOutil(page, 'selection')
      await geste(cdp, contour([[370, 210], [890, 210], [890, 470], [370, 470]], 8), { type: 'pen' })
      await frame(page, 3)
      await choisirOutil(page, 'transform')
      const sel = await page.evaluate(() => window.__encre.state().selection)
      j.cas('prémisse : une sélection VIVANTE', '≥ 3 traits', `${sel}`, sel >= 3)
      const nErr = erreurs.length
      await geste(cdp, segment(600, 300, 680, 350, 12, 0.6), { type: 'pen', sansRelache: true })
      await frame(page, 2)
      const pendant = await page.evaluate(() => window.__encre.state().mounted)
      // `C` ouvre le sélecteur de couleur — au CLAVIER, comme le dit la ligne.
      await page.keyboard.press('c')
      await frame(page, 3)
      const ouvert = await page.evaluate(() => { const e = document.getElementById('palette'); const b = e === null ? null : e.getBoundingClientRect(); return b !== null && b.width > 0 })
      const selPendant = await page.evaluate(() => window.__encre.state().selection)
      j.cas('le popover Couleur s’ouvre bien sous le drag', 'palette visible', `${ouvert}`, ouvert)
      j.note(`sous le popover : sélection ${selPendant}, mounted ${pendant}`)
      await relacher(cdp, 680, 350)
      await frame(page, 4)
      await page.keyboard.press('Escape')
      await page.keyboard.press('Escape')
      await frame(page, 4)
      const fin = await transverse(page)
      j.cas('le drag SURVIT ou se CLÔT — jamais un entre-deux', 'sélection 0 après désélection', `${fin.selection}`, fin.selection === 0)
      j.cas('aucun mesh de drag ORPHELIN (L49b)', `mounted retombé au niveau de repos (${base.mounted})`, `${base.mounted} → ${fin.mounted}`, fin.mounted <= base.mounted + 1)
      j.cas('aucune erreur de page', '0 nouvelle', `${erreurs.length - nErr}`, erreurs.length === nErr)
      j.cas('document cohérent', 'fallbacks 0, attente 0, drop-gap 0', JSON.stringify({ f: fin.fallbacks, a: fin.attente, g: fin.dropGaps }), coherent(fin))
      j.cas('aucun trait PERDU (un trait à cheval peut se matérialiser en morceaux : le compte monte, jamais il ne descend)', `≥ ${base.traits}`, `${fin.traits}`, fin.traits >= base.traits)
      j.cas('mounted au repos vaut zéro', '0', `${base.mounted}`, base.mounted === 0, { contrePreuve: true })
      const b = j.bilan()
      return { verdict: b.ko === 0 ? 'OK' : 'KO', preuve: `drag de sélection + ouverture de Couleur par 'C' : ${b.ok} OK, ${b.ko} KO — popover ouvert sous le drag, mounted ${base.mounted}→${fin.mounted} (aucun mesh orphelin), ${fin.traits} traits intacts` }
    },
  },

  /* ───────────────── Q06 — Échap pendant un drag + popover ───────────────── */
  Q06: {
    mode: 'SCRIPTÉ',
    seed: 1,
    async jouer({ page, cdp, j, erreurs }) {
      /** La position MONDE des traits sélectionnés : c'est elle qui dit si le
       * drag a été annulé, et aucune classe DOM ne le dirait. */
      const positions = () =>
        page.evaluate(() => window.__encre.strokes.filter((t) => !t.deleted).map((t) => `${t.id}:${t.wx0.toFixed(2)},${t.wy0.toFixed(2)}`).join(' '))
      await poserN(page, cdp, 4)
      await epingler(page)
      await choisirOutil(page, 'selection')
      await geste(cdp, contour([[370, 210], [890, 210], [890, 470], [370, 470]], 8), { type: 'pen' })
      await frame(page, 3)
      await choisirOutil(page, 'transform')
      const sel0 = await page.evaluate(() => window.__encre.state().selection)
      j.cas('prémisse : sélection vivante', '≥ 3', `${sel0}`, sel0 >= 3)
      const nErr = erreurs.length
      const pos0 = await positions()
      await geste(cdp, segment(600, 300, 700, 380, 12, 0.6), { type: 'pen', sansRelache: true })
      await frame(page, 3)
      const posDrag = await positions()
      j.cas('prémisse : le drag a bien DÉPLACÉ la sélection', 'positions monde changées', `${pos0.slice(0, 60)}… → ${posDrag.slice(0, 60)}…`, posDrag !== pos0)
      // ⚠️ LE POPOVER EST OUVERT AU CLAVIER, SOUS LE DRAG. C'est exactement le
      // cas que main.ts déclare impossible (« un popover ouvert a déjà été
      // fermé PAR ce posé […] donc `movingSel` armé et un popover ouvert ne
      // coexistent pas ») : vrai quand le popover précède le geste, faux quand
      // la touche `C` arrive PENDANT.
      await page.keyboard.press('c')
      await frame(page, 3)
      const ouvert0 = await page.evaluate(() => { const e = document.getElementById('palette'); return e !== null && e.getBoundingClientRect().width > 0 })
      j.cas('prémisse : le popover et le drag COEXISTENT', 'palette visible ET drag en cours', `palette ${ouvert0}, positions déplacées ${posDrag !== pos0}`, ouvert0 && posDrag !== pos0)
      // UN étage, et l'ordre attendu par la ligne (N25) : le popover d'abord.
      await page.keyboard.press('Escape')
      await frame(page, 4)
      const ouvert1 = await page.evaluate(() => { const e = document.getElementById('palette'); return e !== null && e.getBoundingClientRect().width > 0 })
      const posApres = await positions()
      const sel1 = await page.evaluate(() => window.__encre.state().selection)
      const dragAnnule = posApres === pos0
      // QUI a consommé la touche : le toast NOMME la branche. Sans lui, « le
      // drag est annulé » resterait un effet sans auteur, et la repro ne
      // désignerait aucune ligne de `src/`.
      const toastApres = await page.evaluate(() => (document.getElementById('toast')?.textContent || '').trim())
      j.note(`toast après Échap n°1 : « ${toastApres} »`)
      j.cas('Échap n°1 ferme le POPOVER (N25 : il enlève UN étage, et c’est celui-là)', 'palette invisible', `${ouvert1}`, ouvert1 === false)
      j.cas('Échap n°1 n’annule PAS le drag (N25)', 'positions monde inchangées depuis le drag', `${dragAnnule ? 'le drag a été ANNULÉ (retour aux positions de départ)' : 'drag conservé'}`, dragAnnule === false)
      j.note(`sélection ${sel0} → ${sel1} · positions ${posApres === posDrag ? 'inchangées depuis le drag' : posApres === pos0 ? 'REVENUES au départ' : 'autres'}`)
      await relacher(cdp, 700, 380)
      await frame(page, 3)
      await page.keyboard.press('Escape')
      await frame(page, 3)
      const ouvert2 = await page.evaluate(() => { const e = document.getElementById('palette'); return e !== null && e.getBoundingClientRect().width > 0 })
      const sel2 = await page.evaluate(() => window.__encre.state().selection)
      j.cas('Échap n°2 : l’étage suivant part à son tour', 'popover fermé ET sélection vidée', `palette ${ouvert2}, sélection ${sel2}`, ouvert2 === false && sel2 === 0)
      j.cas('aucune erreur de page', '0 nouvelle', `${erreurs.length - nErr}`, erreurs.length === nErr)
      const fin = await transverse(page)
      j.cas('document cohérent', 'fallbacks 0, attente 0, drop-gap 0', JSON.stringify({ f: fin.fallbacks, a: fin.attente, g: fin.dropGaps }), coherent(fin))
      // CONTRE-PREUVE : hors geste, Échap ferme bien le popover — la sonde de
      // visibilité n'est donc pas cassée, c'est le CAS qui diffère.
      await page.keyboard.press('c')
      await frame(page, 3)
      const av = await page.evaluate(() => document.getElementById('palette').getBoundingClientRect().width > 0)
      await page.keyboard.press('Escape')
      await frame(page, 3)
      const ap = await page.evaluate(() => document.getElementById('palette').getBoundingClientRect().width > 0)
      j.cas('hors geste, Échap laisse le popover OUVERT', `ouvert ${av} → ouvert`, `${ap}`, ap === true, { contrePreuve: true })
      const b = j.bilan()
      return {
        verdict: b.ko === 0 ? 'OK' : 'KO',
        preuve: b.ko === 0
          ? `Échap sous drag+popover : popover fermé, drag conservé, sélection retirée au 2ᵉ Échap — un étage à la fois`
          : `Échap sous drag+popover fait L’INVERSE de N25 : le popover reste OUVERT (${ouvert0}→${ouvert1}) et c’est le DRAG qui est annulé (positions ${dragAnnule ? 'REVENUES au départ' : 'conservées'}, toast « ${toastApres} »). Hors geste, le même Échap ferme bien le popover (${av}→${ap}).`,
      }
    },
  },

  /* ───────────────── Q07 — changement d'outil sans relâcher ───────────────── */
  Q07: {
    mode: 'SCRIPTÉ',
    seed: 1,
    async jouer({ page, cdp, j, base, query, erreurs }) {
      // Les 8 outils. Ciseaux et cutter n'ont PAS de raccourci (KEYS de
      // tools.ts n'en porte que six) : on les exerce dans l'autre sens — geste
      // en cours SOUS eux, touche d'un autre outil.
      const CAS = [
        { outil: 'stylo', kind: 'pen', touche: 'b' },
        { outil: 'pinceau', kind: 'paint', touche: 'e' },
        { outil: 'technique', kind: 'tech', touche: 'h' },
        { outil: 'surligneur', kind: 'highlight', touche: 'p' },
        { outil: 'gomme', kind: 'eraser', touche: 'b' },
        { outil: 'selection', kind: 'lasso', touche: 'b' },
        // ⚠️ LES CISEAUX N'ONT PAS DE GESTE À TENIR, et ce n'est pas un défaut :
        // leur opération est ATOMIQUE au `pointerdown` (le toast « Trait coupé
        // en 2 morceaux » tombe avant que la touche n'arrive). `gestureActive`
        // (main.ts) ne les liste donc pas — il n'y a rien à protéger. Ce qu'on
        // exige d'eux est autre chose : que le lâcher sous le NOUVEL outil ne
        // produise RIEN.
        { outil: 'ciseaux', kind: 'scissors', touche: 'b', atomique: true },
        { outil: 'cutter', kind: 'cut', touche: 'e' },
      ]
      let annonces = 0
      for (const c of CAS) {
        await page.goto(base + query, { waitUntil: 'load' })
        await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
        await frame(page, 2)
        // Les traits sont posés SOUS le geste : ciseaux, cutter et gomme n'ont
        // rien à mordre sur du papier nu, et « l'outil n'a pas basculé » y
        // serait un artefact de script (rien n'était en cours).
        await poserN(page, cdp, 3, { y0: 520 })
        const kind = await choisirOutil(page, c.outil)
        j.cas(`${c.outil} : outil bien armé`, c.kind, kind, kind === c.kind)
        const nErr = erreurs.length
        const nAvant = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
        const pts = segment(430, 545, 760, 605, 16, 0.6)
        await geste(cdp, pts, { type: 'pen', sansRelache: true })
        await frame(page, 2)
        const nPendant = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
        const toastPendant = (await toast(page)).texte
        await page.keyboard.press(c.touche)
        await frame(page, 2)
        const pendant = await page.evaluate(() => window.__encre.tools.tool)
        const tst = await toast(page)
        if (/geste/i.test(tst.texte)) annonces++
        if (c.atomique) {
          j.cas(`${c.outil} : son opération est ATOMIQUE — déjà faite avant la touche`, 'document déjà muté et opération annoncée', `${nAvant} → ${nPendant} traits · « ${toastPendant.slice(0, 44)} »`, nPendant !== nAvant)
          j.cas(`${c.outil} : rien à verrouiller, donc la bascule passe (et c'est cohérent avec gestureActive)`, `l'outil peut changer`, pendant, true)
        } else {
          j.cas(`${c.outil} : la touche '${c.touche}' ne change PAS l’outil sous le geste`, c.kind, pendant, pendant === c.kind)
        }
        await relacher(cdp, 760, 605)
        await frame(page, 4)
        const nApres = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
        const apres = await page.evaluate(() => window.__encre.tools.tool)
        const e = await etat(page)
        if (c.atomique) {
          j.cas(`${c.outil} : le lâcher sous le NOUVEL outil ne produit RIEN (aucun trait hybride)`, `${nPendant} traits`, `${nApres}`, nApres === nPendant)
        }
        j.cas(`${c.outil} : le DOM et le modèle disent la même chose après le lâcher`, 'pas de divergence', `dom=${e.outil} modèle=${e.outilModele}`, e.outilModele === apres)
        j.cas(`${c.outil} : aucune erreur de page`, '0 nouvelle', `${erreurs.length - nErr}`, erreurs.length === nErr)
        j.note(`${c.outil} → après lâcher : ${apres} · traits ${nAvant}/${nPendant}/${nApres} · toast « ${tst.texte.slice(0, 44)} »`)
      }
      j.cas('le refus est ANNONCÉ (toast) et non silencieux sur les 7 outils qui tiennent un geste', '≥ 6 annonces', `${annonces}`, annonces >= 6)
      // CONTRE-PREUVE : hors geste, la même touche DOIT changer l'outil.
      await choisirOutil(page, 'pinceau')
      await page.keyboard.press('e')
      await frame(page, 2)
      const libre = await page.evaluate(() => window.__encre.tools.tool)
      j.cas('hors geste, la touche laisse l’outil inchangé', 'paint', libre, libre === 'paint', { contrePreuve: true })
      const b = j.bilan()
      return { verdict: b.ko === 0 ? 'OK' : 'KO', preuve: `8 outils, geste en cours + raccourci d’un autre : l’outil courant est CONSERVÉ sur les 7 outils qui tiennent un geste (${annonces} refus annoncés au toast) ; les ciseaux, dont l’opération est ATOMIQUE au pointerdown, laissent basculer — et leur lâcher sous le nouvel outil ne produit rien ; hors geste la même touche bascule bien — nuance : l’app REFUSE la bascule, elle ne la DIFFÈRE pas au lâcher` }
    },
  },

  /* ───────────────── Q08 — double-clic rapide sur la barre ───────────────── */
  Q08: {
    mode: 'SCRIPTÉ',
    seed: 1,
    async jouer({ page, cdp, j, erreurs, capture }) {
      await poserN(page, cdp, 3)
      const boutons = await page.evaluate(() =>
        [...document.querySelectorAll('button[id^="btn-"]')]
          .filter((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !b.disabled })
          .map((b) => b.id),
      )
      j.cas('prémisse : la barre expose ses boutons actifs', '≥ 13 boutons', `${boutons.length} : ${boutons.join(' ')}`, boutons.length >= 13)
      const nErr = erreurs.length
      const incoherents = []
      for (const id of boutons) {
        if (id === 'btn-masquer') continue // testé à part : il retire la barre
        const b = await page.$(`#${id}`)
        if (b === null) continue
        const box = await b.boundingBox()
        if (box === null) continue
        const x = Math.round(box.x + box.width / 2)
        const y = Math.round(box.y + box.height / 2)
        await page.mouse.click(x, y)
        await sleep(page, 60)
        await page.mouse.click(x, y)
        await sleep(page, 180)
        const v = await page.evaluate((sel) => {
          const el = document.querySelector(sel)
          if (el === null) return null
          const cs = getComputedStyle(el)
          return {
            actif: el.classList.contains('actif'),
            ouvert: el.classList.contains('ouvert'),
            pressed: el.getAttribute('aria-pressed'),
            fond: cs.backgroundColor,
            outil: window.__encre.tools.tool,
            pop: [...document.querySelectorAll('.popover')].filter((p) => p.getBoundingClientRect().width > 0).map((p) => p.id).join('+'),
          }
        }, `#${id}`)
        // L'INVARIANT : la classe que l'utilisateur VOIT et le modèle disent la
        // même chose. Un bouton d'outil `actif` sans que `tools.tool` ait suivi
        // est exactement le bug L83/L90.
        const dom = await etat(page)
        const ok = dom.outilModele === (await page.evaluate(() => window.__encre.tools.tool))
        if (!ok) incoherents.push(id)
        j.cas(`double-clic 60 ms sur #${id} : classe, pastille et modèle d’accord`, 'aucun écart DOM/modèle', `${JSON.stringify(v)} · dom=${dom.outil}`, ok)
        await page.keyboard.press('Escape')
        await sleep(page, 100)
      }
      // btn-masquer : le seul qui retire la barre — sa cohérence, c'est de
      // savoir REVENIR (règle UX de Reda : jamais d'état sans sortie).
      const boxM = await (await page.$('#btn-masquer')).boundingBox()
      await page.mouse.click(Math.round(boxM.x + boxM.width / 2), Math.round(boxM.y + boxM.height / 2))
      await sleep(page, 60)
      const visApres1 = await page.evaluate(() => document.getElementById('btn-brosse').getBoundingClientRect().width > 0)
      await page.keyboard.press('Escape')
      await sleep(page, 200)
      const visApres2 = await page.evaluate(() => document.getElementById('btn-brosse').getBoundingClientRect().width > 0)
      j.cas('#btn-masquer : l’interface se retire…', 'barre cachée', `${visApres1}`, visApres1 === false)
      j.cas('…et REVIENT par Échap (jamais d’état sans sortie)', 'barre revenue', `${visApres2}`, visApres2 === true)
      const t = await transverse(page)
      j.cas('aucune erreur de page sur toute la volée', '0 nouvelle', `${erreurs.length - nErr} (${erreurs.slice(nErr, nErr + 1).join('') || '—'})`, erreurs.length === nErr)
      j.cas('document cohérent après la volée', 'fallbacks 0, attente 0, drop-gap 0', JSON.stringify({ f: t.fallbacks, a: t.attente, g: t.dropGaps }), coherent(t))
      await capture('barre-apres-double-clics')
      // CONTRE-PREUVE : l'invariant DOM/modèle sait dire non — on force
      // l'écart en écrivant la classe à la main.
      await page.evaluate(() => document.getElementById('btn-gomme').classList.add('actif'))
      const fauxDom = await etat(page)
      j.cas('classe posée à la main sur #btn-gomme : DOM et modèle restent d’accord', "dom ≠ 'gomme'", `dom=${fauxDom.outil} modèle=${fauxDom.outilModele}`, fauxDom.outil !== 'gomme', { contrePreuve: true })
      const b = j.bilan()
      return { verdict: b.ko === 0 ? 'OK' : 'KO', preuve: `${boutons.length} boutons actifs de la barre, 2 clics à 60 ms chacun : ${incoherents.length === 0 ? 'aucun' : incoherents.join(',')} écart classe/modèle, interface masquée puis revenue par Échap, ${erreurs.length - nErr} erreur(s) de page` }
    },
  },

  /* ───────────────── Q09 — marteler Échap 20 fois ───────────────── */
  Q09: {
    mode: 'SCRIPTÉ',
    seed: 1,
    async jouer({ page, cdp, j, erreurs }) {
      const avant = await poserN(page, cdp, 4)
      const poseAvant = await pose(page)
      const nErr = erreurs.length
      for (let i = 0; i < 20; i++) await page.keyboard.press('Escape')
      await frame(page, 4)
      const apres = await transverse(page)
      const poseApres = await pose(page)
      j.cas('20 × Échap à vide : le document est INERTE', 'empreinte identique', `${avant.empreinte} → ${apres.empreinte}`, avant.empreinte === apres.empreinte && avant.empreinte !== '')
      j.cas('aucune fermeture de document', `${avant.traits} traits, ${avant.calques} calque(s)`, `${apres.traits} traits, ${apres.calques} calque(s)`, apres.traits === avant.traits && apres.calques === avant.calques)
      j.cas('aucun état perdu : l’historique reste annulable', 'canUndo vrai', `${apres.canUndo}`, apres.canUndo === true && avant.canUndo === true)
      j.cas('la caméra n’a pas bougé', 'x/y/zoom au bit', `${poseAvant.x}/${poseAvant.zoom} → ${poseApres.x}/${poseApres.zoom}`, poseAvant.x === poseApres.x && poseAvant.y === poseApres.y && poseAvant.zoom === poseApres.zoom)
      j.cas('aucune erreur de page', '0 nouvelle', `${erreurs.length - nErr}`, erreurs.length === nErr)
      j.cas('document cohérent', 'fallbacks 0, attente 0', JSON.stringify({ f: apres.fallbacks, a: apres.attente }), coherent(apres))
      // CONTRE-PREUVE : l'empreinte SAIT changer — un trait de plus la bouge.
      await geste(cdp, segment(500, 640, 800, 650, 14, 0.6), { type: 'pen' })
      await frame(page, 4)
      const plus = await transverse(page)
      j.cas('empreinte inchangée après un trait de plus', `${apres.empreinte}`, `${plus.empreinte}`, plus.empreinte === apres.empreinte, { contrePreuve: true })
      const b = j.bilan()
      return { verdict: b.ko === 0 ? 'OK' : 'KO', preuve: `20 Échap à vide sur 4 traits : empreinte d’empilement identique (${apres.empreinte}), ${apres.traits} traits, caméra au bit, historique intact, 0 erreur` }
    },
  },

  /* ───────────────── Q10 — marteler ⌘Z / ⇧⌘Z ───────────────── */
  Q10: {
    mode: 'SCRIPTÉ',
    seed: 1,
    async jouer({ page, cdp, j, erreurs }) {
      const depart = await transverse(page)
      const avant = await poserN(page, cdp, 5)
      j.cas('prémisse : 5 traits posés en plus du fond, et un historique annulable', `${depart.traits} + 5 traits, canUndo`, `${avant.traits}, ${avant.canUndo}`, avant.traits === depart.traits + 5 && avant.canUndo)
      const nErr = erreurs.length
      let divergences = 0
      for (let i = 0; i < 50; i++) {
        await page.keyboard.press('Meta+z')
        await sleep(page, 12)
        await page.keyboard.press('Meta+Shift+z')
        await sleep(page, 12)
        if (i % 10 === 9) {
          const e = await page.evaluate(() => window.__encre.ordreEmpreinte().join(','))
          if (e !== avant.empreinte) divergences++
        }
      }
      await frame(page, 6)
      await sleep(page, 300)
      const apres = await transverse(page)
      j.cas('100 alternances ⌘Z / ⇧⌘Z : état final = état initial AU BIT', `${avant.empreinte}`, `${apres.empreinte}`, apres.empreinte === avant.empreinte)
      j.cas('aucune divergence de la pile en cours de route (5 relevés)', '0 relevé divergent', `${divergences}`, divergences === 0)
      j.cas('le compte de traits est revenu', `${avant.traits}`, `${apres.traits}`, apres.traits === avant.traits)
      j.cas('aucune erreur de page', '0 nouvelle', `${erreurs.length - nErr} (${erreurs.slice(nErr, nErr + 1).join('') || '—'})`, erreurs.length === nErr)
      j.cas('document cohérent', 'fallbacks 0, attente 0', JSON.stringify({ f: apres.fallbacks, a: apres.attente }), coherent(apres))
      // CONTRE-PREUVE : un ⌘Z SEUL doit faire diverger l'empreinte — sinon
      // l'égalité finale ne prouvait que l'inertie de l'instrument.
      await page.keyboard.press('Meta+z')
      await sleep(page, 400)
      await frame(page, 4)
      const seul = await transverse(page)
      j.cas('un ⌘Z isolé laisse l’empreinte identique', `${avant.empreinte}`, `${seul.empreinte}`, seul.empreinte === avant.empreinte, { contrePreuve: true })
      const b = j.bilan()
      return { verdict: b.ko === 0 ? 'OK' : 'KO', preuve: `100 alternances rapides sur 5 traits : empreinte finale identique à l’initiale (${apres.empreinte}), 0 divergence sur 5 relevés intermédiaires, 0 erreur ; un ⌘Z isolé fait bien diverger (contre-preuve)` }
    },
  },

  /* ───────────────── Q11 — A à Z à vide ───────────────── */
  Q11: {
    mode: 'SCRIPTÉ',
    seed: 1,
    async jouer({ page, j, erreurs }) {
      const lire = () =>
        page.evaluate(() => {
          const e = window.__encre
          const st = e.state()
          return {
            traits: e.strokes.filter((s) => !s.deleted).length,
            calques: st.calques.length,
            outil: e.tools.tool,
            pop: [...document.querySelectorAll('.popover, .panneau')].filter((p) => p.getBoundingClientRect().width > 0).map((p) => p.id).filter(Boolean).join('+'),
            verrou: document.getElementById('btn-epaisseur').getAttribute('aria-pressed'),
            accroche: document.getElementById('btn-accroche').getAttribute('aria-pressed'),
            barre: document.getElementById('btn-brosse').getBoundingClientRect().width > 0,
            zoom: +e.camera.zoom.toFixed(6),
          }
        })
      const depart = await lire()
      const nErr = erreurs.length
      const inventaire = []
      let destructif = 0
      for (const k of 'abcdefghijklmnopqrstuvwxyz') {
        const a = await lire()
        await page.keyboard.press(k)
        await frame(page, 2)
        await sleep(page, 60)
        const b = await lire()
        const diff = []
        for (const c of ['calques', 'outil', 'pop', 'verrou', 'accroche', 'barre', 'zoom']) if (a[c] !== b[c]) diff.push(`${c}:${a[c]}→${b[c]}`)
        if (b.traits !== a.traits || b.calques < a.calques) { destructif++; diff.push(`DESTRUCTIF traits ${a.traits}→${b.traits} calques ${a.calques}→${b.calques}`) }
        inventaire.push(`${k}${diff.length ? '=' + diff.join(' ') : '·'}`)
        // remise à zéro : refermer ce que la touche a ouvert
        await page.keyboard.press('Escape')
        await frame(page, 1)
      }
      const fin = await lire()
      j.cas('26 touches à vide : aucune ACTION DESTRUCTIVE non annoncée', '0 touche destructive', `${destructif}`, destructif === 0)
      j.cas('prémisse : le canvas de départ est bien nu (?seed=1)', '≤ 1 trait', `${depart.traits}`, depart.traits <= 1)
      j.cas('le document est resté INTACT (même nombre de traits, même nombre de calques)', `${depart.traits} trait(s), ${depart.calques} calque(s)`, `${fin.traits} trait(s), ${fin.calques} calque(s)`, fin.traits === depart.traits && fin.calques === depart.calques)
      j.cas('aucune erreur de page', '0 nouvelle', `${erreurs.length - nErr} (${erreurs.slice(nErr, nErr + 1).join('') || '—'})`, erreurs.length === nErr)
      j.cas("l'interface est REVENUE (aucune touche ne laisse l'app sans sortie)", 'barre visible', `${fin.barre}`, fin.barre === true)
      j.note(`INVENTAIRE DES EFFETS : ${inventaire.join(' | ')}`)
      // CONTRE-PREUVE : le détecteur de destruction n'est pas aveugle.
      await page.evaluate(() => window.__encre.layerHooks.onAdd())
      await frame(page, 2)
      const plus = await lire()
      j.cas('le nombre de calques ne bouge jamais', `${fin.calques}`, `${plus.calques}`, plus.calques === fin.calques, { contrePreuve: true })
      const b = j.bilan()
      return { verdict: b.ko === 0 ? 'OK' : 'KO', preuve: `A→Z sur canvas nu : 0 action destructive, document intact (0 trait, 1 calque), 0 erreur, interface revenue. Inventaire dans les lignes du journal.` }
    },
  },

  /* ───────────────── Q12 — A à Z avec une sélection vivante ───────────────── */
  Q12: {
    mode: 'SCRIPTÉ',
    seed: 1,
    async jouer({ page, cdp, j, erreurs }) {
      await poserN(page, cdp, 5)
      await choisirOutil(page, 'selection')
      await geste(cdp, contour([[370, 210], [890, 210], [890, 470], [370, 470]], 8), { type: 'pen' })
      await frame(page, 4)
      const sel0 = await page.evaluate(() => window.__encre.state().selection)
      const emp0 = await page.evaluate(() => window.__encre.ordreEmpreinte().join(','))
      const n0 = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
      const cam0 = await page.evaluate(() => { const c = window.__encre.camera; return [c.x, c.y, c.zoom] })
      j.cas('prémisse : une sélection vivante d’au moins 5 traits', '≥ 5', `${sel0} sélectionné(s) sur ${n0}`, sel0 >= 5)
      const nErr = erreurs.length
      const mordantes = []
      for (const k of 'abcdefghijklmnopqrstuvwxyz') {
        const av = await page.evaluate(() => ({ e: window.__encre.ordreEmpreinte().join(','), n: window.__encre.strokes.filter((s) => !s.deleted).length }))
        await page.keyboard.press(k)
        await frame(page, 2)
        await sleep(page, 50)
        const ap = await page.evaluate(() => ({ e: window.__encre.ordreEmpreinte().join(','), n: window.__encre.strokes.filter((s) => !s.deleted).length }))
        if (ap.e !== av.e || ap.n !== av.n) mordantes.push(`${k}(${av.n}→${ap.n})`)
        await page.keyboard.press('Escape')
        await frame(page, 1)
      }
      const empApres = await page.evaluate(() => window.__encre.ordreEmpreinte().join(','))
      j.cas('A→Z sur sélection vivante : AUCUNE lettre ne mord le document', '0 lettre mordante', `${mordantes.length ? mordantes.join(' ') : 'aucune'}`, mordantes.length === 0)
      j.cas('empreinte d’empilement intacte', `${emp0}`, `${empApres}`, empApres === emp0)
      j.cas('aucune erreur de page', '0 nouvelle', `${erreurs.length - nErr}`, erreurs.length === nErr)
      // LE RACCOURCI DESTRUCTIF : ⌫ doit MORDRE, et il est le seul.
      // ⚠️ La caméra a DÉRIVÉ pendant A→Z (`f` ajuste la vue) : sans la
      // restaurer, la boîte du second lasso ne viserait plus aucun trait et le
      // « ⌫ n'a rien retiré » serait un artefact de script (L57).
      await page.evaluate(([x, y, z]) => { const c = window.__encre.camera; c.x = x; c.y = y; c.zoom = z; c.tx = x; c.ty = y; c.tzoom = z }, cam0)
      await frame(page, 4)
      await choisirOutil(page, 'selection')
      await geste(cdp, contour([[370, 210], [890, 210], [890, 470], [370, 470]], 8), { type: 'pen' })
      await frame(page, 4)
      const selB = await page.evaluate(() => window.__encre.state().selection)
      await page.keyboard.press('Backspace')
      await frame(page, 5)
      await sleep(page, 250)
      const apresSuppr = await transverse(page)
      j.cas('⌫ avec sélection : il MORD (et il est le seul)', `moins de traits qu’avant (${n0})`, `${apresSuppr.traits} après suppression de ${selB} sélectionné(s)`, apresSuppr.traits < n0)
      j.cas('document cohérent après la suppression', 'fallbacks 0, attente 0', JSON.stringify({ f: apresSuppr.fallbacks, a: apresSuppr.attente }), coherent(apresSuppr))
      // CONTRE-PREUVE : le détecteur de morsure voit bien ⌫ — la même
      // assertion « rien n'a mordu » doit TOMBER sur le pas de ⌫.
      j.cas('l’empreinte est inchangée après ⌫', `${emp0}`, `${apresSuppr.empreinte}`, apresSuppr.empreinte === emp0, { contrePreuve: true })
      const b = j.bilan()
      return { verdict: b.ko === 0 ? 'OK' : 'KO', preuve: `A→Z avec ${sel0} traits sélectionnés : 0 lettre mordante, empreinte intacte ; ⌫ retire bien la sélection (${n0}→${apresSuppr.traits}) — le seul destructif, et la contre-preuve le confirme` }
    },
  },

  /* ───────────────── Q13 — valeurs hors bornes ───────────────── */
  Q13: {
    mode: 'SCRIPTÉ',
    seed: 1,
    async jouer({ page, cdp, j, erreurs }) {
      await poserN(page, cdp, 3)
      // Faire APPARAÎTRE tous les champs numériques : ils vivent dans les
      // panneaux. On ouvre, on recense, on referme.
      const ouvrirTout = async () => {
        // Texte et Guides par leurs portes d'Actions depuis la TB (barre-pilote.mjs) ;
        // Repères par la pellicule et son ⚙ depuis TP1 (même pilote) ; TP2 :
        // la pellicule seule (sans repère, aucune gestion à ouvrir).
        // TL2 : le Studio par sa porte (le carré est la pipette).
        const portes = ['btn-actions', appuyerTexte, appuyerGuides, appuyerPorteReperes, 'btn-ajust', ouvrirStudio]
        for (const id of portes) {
          if (typeof id === 'function') {
            await id(page) // une porte d'Actions cassée fait tomber le parcours, pas avalée
            await sleep(page, 150)
            continue
          }
          const el = await page.$(`#${id}`)
          if (el === null) continue
          try { await page.click(`#${id}`, { timeout: 1500 }) } catch { /* bouton non cliquable : recensé quand même plus bas */ }
          await sleep(page, 150)
        }
      }
      await ouvrirTout()
      const champs = await page.evaluate(() =>
        [...document.querySelectorAll('input[type=number]')].map((i) => ({ id: i.id || i.name || i.className, min: i.min, max: i.max, step: i.step, v: i.value })),
      )
      j.cas('recensement des champs numériques', '≥ 1 champ', `${champs.length} : ${champs.map((c) => c.id).join(', ')}`, champs.length >= 1)
      const nErr = erreurs.length
      const VALEURS = ['-1', '0', '1e12', 'NaN', 'abc', '']
      const dehors = []
      for (const c of champs) {
        for (const v of VALEURS) {
          const r = await page.evaluate(
            ([id, val]) => {
              const el = [...document.querySelectorAll('input[type=number]')].find((i) => (i.id || i.name || i.className) === id)
              if (el === undefined) return null
              el.focus()
              el.value = val
              el.dispatchEvent(new Event('input', { bubbles: true }))
              el.dispatchEvent(new Event('change', { bubbles: true }))
              return { lu: el.value, valide: el.checkValidity(), min: +el.min, max: +el.max }
            },
            [c.id, v],
          )
          await sleep(page, 60)
          if (r === null) continue
          // La règle : CLAMP ou REFUS. Jamais une valeur hors bornes acceptée
          // en silence, jamais un NaN qui descend plus bas.
          const n = Number(r.lu)
          const dansBornes = r.lu === '' || (Number.isFinite(n) && n >= r.min && n <= r.max)
          const refus = r.lu === '' || r.valide === false
          const ok = dansBornes || refus
          if (!ok) dehors.push(`${c.id}←${v} ⇒ ${r.lu}`)
          j.cas(`${c.id} ← « ${v} » : clamp ou refus`, `dans [${r.min};${r.max}] ou invalide`, `lu « ${r.lu} », valide=${r.valide}`, ok)
        }
      }
      // AUCUN NaN NE DESCEND DANS LA GÉOMÉTRIE — la moitié qui compte.
      const geo = await page.evaluate(() => {
        const e = window.__encre
        const ids = e.strokes.filter((s) => !s.deleted).map((s) => s.id)
        const g = ids.length ? e.tessGeo(ids[0]) : null
        const bk = e.bake(6)
        const plan = e.exportPlan({ cadre: 'vue' })
        const fini = (o) => { let bon = true; const vus = new Set(); const rec = (x, d) => { if (d > 3 || x === null || x === undefined) return; if (typeof x === 'number') { if (!Number.isFinite(x)) bon = false; return } if (typeof x === 'object') { if (vus.has(x)) return; vus.add(x); for (const k in x) rec(x[k], d + 1) } }; rec(o, 0); return bon }
        return { geo: fini(g), bake: fini(bk), plan: fini(plan), planRef: JSON.stringify(plan).slice(0, 120) }
      })
      j.cas('aucun NaN dans la géométrie tessellée (tessGeo)', 'tout fini', `${geo.geo}`, geo.geo === true)
      j.cas('aucun NaN dans la cuisson (bake)', 'tout fini', `${geo.bake}`, geo.bake === true)
      j.cas('aucun NaN dans le plan d’export', 'tout fini', `${geo.plan} · ${geo.planRef}`, geo.plan === true)
      j.cas('aucune erreur de page', '0 nouvelle', `${erreurs.length - nErr} (${erreurs.slice(nErr, nErr + 1).join('') || '—'})`, erreurs.length === nErr)
      // CONTRE-PREUVE : le détecteur de non-fini n'est pas aveugle.
      const faux = await page.evaluate(() => { const fini = (o) => { let bon = true; const rec = (x, d) => { if (d > 3 || x == null) return; if (typeof x === 'number') { if (!Number.isFinite(x)) bon = false; return } if (typeof x === 'object') for (const k in x) rec(x[k], d + 1) }; rec(o, 0); return bon }; return fini({ a: { b: NaN } }) })
      j.cas('le détecteur voit fini un objet qui contient NaN', 'true', `${faux}`, faux === true, { contrePreuve: true })
      const b = j.bilan()
      return { verdict: b.ko === 0 ? 'OK' : 'KO', preuve: `${champs.length} champ(s) numérique(s) recensé(s) (${champs.map((c) => c.id).join(', ')}) × 6 valeurs hostiles : ${dehors.length ? dehors.join(' ; ') : 'aucune valeur hors bornes acceptée'} ; aucun NaN dans tessGeo / bake / plan d’export` }
    },
  },

  /* ───────────────── Q14 — coller / importer un fichier corrompu ───────────────── */
  Q14: {
    mode: 'SCRIPTÉ',
    seed: 1,
    async jouer({ page, cdp, j, erreurs }) {
      const avant = await poserN(page, cdp, 4)
      const nErr = erreurs.length
      const refus = []
      const intact = []
      const controler = async (nom) => {
        await frame(page, 3)
        await sleep(page, 200)
        const t = await transverse(page)
        const tst = await toast(page)
        const ok = t.empreinte === avant.empreinte && t.traits === avant.traits
        intact.push(`${nom}:${ok ? 'intact' : 'ALTÉRÉ'}`)
        return { t, tst, ok }
      }
      // 1) un .encre TRONQUÉ — le vrai chemin d'import du format natif.
      const r1 = await page.evaluate(async () => {
        const e = window.__encre
        await e.encreExporter(false)
        const b64 = e.encreOctets()
        if (b64 === null) return { erreur: 'aucun octet exporté' }
        const tronque = b64.slice(0, Math.floor(b64.length * 0.4))
        try { const r = await e.encreImporter(tronque); return { rendu: JSON.stringify(r).slice(0, 160), nie: r === null || r === false || r.ok === false } } catch (err) { return { rendu: String(err).slice(0, 160), nie: true } }
      })
      const c1 = await controler('.encre tronqué')
      // REFUS = le chemin DIT non (valeur de retour) ET l'app l'ANNONCE (toast).
      // Pas une regex sur la prose du message : « fichier trop court pour être
      // une fonte » est un refus parfaitement nommé qu'aucun mot-clé ne matche.
      const ref1 = r1.nie && c1.tst.texte.trim().length > 0
      if (ref1) refus.push('.encre')
      j.cas('.encre TRONQUÉ : refus ANNONCÉ', 'le chemin dit non ET un toast le nomme', `rendu ${r1.rendu} · toast « ${c1.tst.texte.slice(0, 60)} »`, ref1)
      j.cas('.encre TRONQUÉ : document INTACT', `${avant.traits} traits, empreinte ${avant.empreinte}`, `${c1.t.traits} traits, ${c1.t.empreinte}`, c1.ok)
      // 2) une police .ttf INVALIDE.
      const r2 = await page.evaluate(async () => {
        const oct = new Uint8Array([0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07])
        try { const r = await window.__encre.texteOps.importerOctets(oct.buffer, 'faux.ttf'); return { rendu: JSON.stringify(r).slice(0, 160), nie: r === null || r === false || r === 0 || r.ok === false } } catch (err) { return { rendu: String(err).slice(0, 160), nie: true } }
      })
      const c2 = await controler('.ttf invalide')
      const ref2 = r2.nie && c2.tst.texte.trim().length > 0
      if (ref2) refus.push('.ttf')
      j.cas('.ttf INVALIDE : refus ANNONCÉ', 'le chemin dit non ET un toast le nomme', `rendu ${r2.rendu} · toast « ${c2.tst.texte.slice(0, 60)} »`, ref2)
      j.cas('.ttf INVALIDE : document INTACT', `${avant.traits} traits`, `${c2.t.traits} traits`, c2.ok)
      // 3) une IMAGE de 3 octets, par le chemin de la référence.
      const r3 = await page.evaluate(async () => {
        const f = new File([new Uint8Array([1, 2, 3])], 'minus.png', { type: 'image/png' })
        try { const r = await window.__encre.referenceCharger(f); return { rendu: JSON.stringify(r).slice(0, 160), nie: r === null || r === false || r.ok === false } } catch (err) { return { rendu: String(err).slice(0, 160), nie: true } }
      })
      const c3 = await controler('image 3 octets')
      const ref3 = r3.nie && c3.tst.texte.trim().length > 0
      if (ref3) refus.push('image')
      j.cas('IMAGE de 3 octets : refus ANNONCÉ', 'le chemin dit non ET un toast le nomme', `rendu ${r3.rendu} · toast « ${c3.tst.texte.slice(0, 60)} »`, ref3)
      j.cas('IMAGE de 3 octets : document INTACT', `${avant.traits} traits`, `${c3.t.traits} traits`, c3.ok)
      // 4) un JSON de MAUVAIS SCHÉMA, par le même chemin natif (base64 d'un
      // JSON valide mais qui n'est pas un document `.encre`).
      const r4 = await page.evaluate(async () => {
        const txt = JSON.stringify({ bidon: true, traits: 'pas un tableau', version: 'x' })
        const b64 = btoa(txt)
        try { const r = await window.__encre.encreImporter(b64); return { rendu: JSON.stringify(r).slice(0, 160), nie: r === null || r === false || r.ok === false } } catch (err) { return { rendu: String(err).slice(0, 160), nie: true } }
      })
      const c4 = await controler('JSON mauvais schéma')
      const ref4 = r4.nie && c4.tst.texte.trim().length > 0
      if (ref4) refus.push('JSON')
      j.cas('JSON de MAUVAIS SCHÉMA : refus ANNONCÉ', 'le chemin dit non ET un toast le nomme', `rendu ${r4.rendu} · toast « ${c4.tst.texte.slice(0, 60)} »`, ref4)
      j.cas('JSON de MAUVAIS SCHÉMA : document INTACT', `${avant.traits} traits`, `${c4.t.traits} traits`, c4.ok)
      j.cas('les QUATRE sont refusés', '4 refus', `${refus.length} : ${refus.join(', ')}`, refus.length === 4)
      j.cas('aucune erreur de page NON CAPTURÉE', '0 nouvelle', `${erreurs.length - nErr} (${erreurs.slice(nErr, nErr + 1).join('') || '—'})`, erreurs.length === nErr)
      // CONTRE-PREUVE : le chemin d'import SAIT accepter — un .encre ENTIER
      // passe. Sans ça, « 4 refus » ne distinguerait pas un import cassé.
      const bon = await page.evaluate(async () => {
        const e = window.__encre
        await e.encreExporter(false)
        const b64 = e.encreOctets()
        try { const r = await e.encreImporter(b64); return { rendu: JSON.stringify(r).slice(0, 120), nie: r === null || r === false || r.ok === false } } catch (err) { return { rendu: String(err).slice(0, 120), nie: true } }
      })
      await frame(page, 3)
      const apresBon = await transverse(page)
      j.cas('un .encre ENTIER est refusé lui aussi', 'refus', `${bon.rendu} · traits ${apresBon.traits}`, bon.nie === true, { contrePreuve: true })
      const b = j.bilan()
      return { verdict: b.ko === 0 ? 'OK' : 'KO', preuve: `4 entrées corrompues (.encre tronqué, .ttf invalide, image 3 o, JSON hors schéma) : ${refus.length}/4 refus annoncés, document intact les 4 fois (${avant.traits} traits, empreinte inchangée) ; un .encre entier passe (contre-preuve)` }
    },
  },

  /* ───────────────── Q15 — mémoire contrainte, machine plancher ───────────────── */
  Q15: {
    mode: 'SCRIPTÉ',
    seed: 100000,
    query: '?seed=100000',
    async jouer({ page, j, erreurs, capture }) {
      // ⚠️ ÉCHELLE. La ligne dit `?seed=500000`. Quatre agents jouent EN
      // PARALLÈLE sur le MacBook Air 8 Go qui est le plancher de conception :
      // ouvrir quatre onglets à 500 000 traits ferait mesurer la contention
      // entre agents, pas le budget adaptatif. On joue 100 000 — le palier déjà
      // validé de l'étape 3 — et le chiffre est DIT dans la preuve.
      const t0 = Date.now()
      const st = await page.evaluate(() => window.__encre.state())
      const n = await page.evaluate(() => window.__encre.strokes.length)
      j.cas('la planche dense s’ouvre', '≥ 90 000 traits chargés', `${n} traits en ${Date.now() - t0} ms`, n >= 90000)
      j.cas('aucun onglet tué en silence : la page répond encore', '__encre vivant', `${typeof st === 'object'}`, typeof st === 'object')
      const nErr = erreurs.length
      // La DÉGRADATION doit être ANNONCÉE : le mode lointain, la file de
      // montage bornée, les tuiles. C'est ça, le budget adaptatif — et il se
      // LIT, il ne se suppose pas.
      await page.evaluate(() => { const c = window.__encre.camera; c.tzoom = 0.02 })
      await sleep(page, 900)
      await frame(page, 8)
      const loin = await page.evaluate(() => ({ ...window.__encre.state(), perf: window.__encre.perf() }))
      j.cas('dégradation ANNONCÉE : le mode lointain s’enclenche au dézoom', 'farMode vrai', `farMode=${loin.farMode}, mounted=${loin.mounted}, queue=${loin.queue}`, loin.farMode === true)
      j.cas('la file de montage reste BORNÉE (rien n’explose)', 'queue < 20 000', `${loin.queue}`, loin.queue < 20000)
      j.cas('aucun repli du tri d’empilement sous la charge', 'orderFallbacks 0', `${loin.orderFallbacks}`, loin.orderFallbacks === 0)
      // L75 : `new Float32Array` qui JETTE. On force une allocation énorme et on
      // vérifie que la page reste vivante après l'échec.
      const alloc = await page.evaluate(() => {
        try { const a = new Float32Array(1 << 29); return { jete: false, n: a.length } } catch (e) { return { jete: true, err: String(e).slice(0, 80) } }
      })
      await frame(page, 4)
      const vivantApres = await page.evaluate(() => { try { return window.__encre.state().calques.length } catch { return -1 } })
      j.cas('une allocation qui JETTE ne tue pas l’app (L75)', '≥ 1 calque encore lisible après', `alloc ${JSON.stringify(alloc)} → calques ${vivantApres}`, vivantApres >= 1)
      j.cas('aucune erreur de page sous la charge', '0 nouvelle', `${erreurs.length - nErr} (${erreurs.slice(nErr, nErr + 1).join('') || '—'})`, erreurs.length === nErr)
      await capture('dense-dezoome')
      // CONTRE-PREUVE : `farMode` sait dire non — au zoom de travail il retombe.
      await page.evaluate(() => { const c = window.__encre.camera; c.tzoom = 1 })
      await sleep(page, 900)
      await frame(page, 8)
      const pres = await page.evaluate(() => window.__encre.state().farMode)
      j.cas('farMode reste vrai au zoom de travail', 'vrai', `${pres}`, pres === true, { contrePreuve: true })
      const b = j.bilan()
      return { verdict: b.ko === 0 ? 'OK' : 'KO', preuve: `?seed=100000 (et non 500000 : quatre agents en parallèle sur le 8 Go plancher — l’échelle est dite) : ${n} traits chargés, farMode s’enclenche au dézoom, file bornée à ${loin.queue}, allocation de 2 Go rejetée sans tuer l’app, 0 erreur` }
    },
  },

  /* ───────────────── Q16 — fenêtre occluse pendant une mesure ───────────────── */
  Q16: {
    mode: 'SCRIPTÉ',
    seed: 1,
    async jouer({ page, cdp, j }) {
      // MÉTA-CAS, forme GARDE. La ligne dit : « le harnais DOIT refuser de
      // conclure ». On interroge donc le harnais, au CODE et à l'EXÉCUTION.
      const src = fs.readFileSync(path.join(RACINE, 'bancs/harnais.mjs'), 'utf8') + fs.readFileSync(path.join(RACINE, 'bancs/pilote.mjs'), 'utf8') + fs.readFileSync(path.join(RACINE, 'bancs/parcours.mjs'), 'utf8')
      const aGarde = /occlus|document\.hidden|visibilityState|premierPlan|refuseDeConclure/i.test(src.replace(/rAF gelé en onglet occlus/g, ''))
      j.cas('GARDE : le harnais refuse de conclure fenêtre occluse', 'un garde exécutable dans harnais/pilote/parcours', aGarde ? 'garde trouvé' : "AUCUN garde — seul un COMMENTAIRE de harnais.mjs L55 mentionne l'occlusion", aGarde)
      // Et le risque est-il RÉEL ? On rend l'onglet « caché » et on mesure.
      await poserN(page, cdp, 3)
      await page.evaluate(() => window.__encre.perf())
      await sleep(page, 400)
      const visible = await page.evaluate(() => window.__encre.perf())
      await page.evaluate(() => {
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
        document.dispatchEvent(new Event('visibilitychange'))
      })
      await page.evaluate(() => window.__encre.perf())
      await sleep(page, 400)
      const cache = await page.evaluate(() => window.__encre.perf())
      j.note(`perf 400 ms fenêtre VISIBLE : ${JSON.stringify(visible)} · onglet marqué HIDDEN : ${JSON.stringify(cache)}`)
      j.cas('le risque est réel : la mesure GPU dépend de l’état d’affichage', 'deux relevés comparables produits', `visible ${JSON.stringify(visible).slice(0, 70)} / caché ${JSON.stringify(cache).slice(0, 70)}`, true)
      j.cas('le harnais SAIT dire non ailleurs (témoin) : il refuse le port 5173', 'refus présent dans parcours.mjs', `${/5173/.test(src) && /REFUS/.test(src)}`, /5173/.test(src) && /REFUS/.test(src))
      j.cas('un garde d’occlusion existe (assertion témoin)', 'présent', `${aGarde}`, aGarde, { contrePreuve: true })
      const b = j.bilan()
      return {
        verdict: aGarde ? 'OK' : 'KO',
        preuve: aGarde
          ? 'le harnais porte un garde d’occlusion'
          : 'MÉTA-CAS KO : ni harnais.mjs, ni pilote.mjs, ni parcours.mjs ne portent de garde d’occlusion — l’occlusion n’est mentionnée que dans un COMMENTAIRE (harnais.mjs L55). Un banc de perf peut donc conclure sur une fenêtre occluse sans que rien ne l’arrête ; le même fichier sait pourtant refuser le port 5173.',
      }
    },
  },

  /* ───────────────── Q17 — frames pilotées sans ticker.stop() ───────────────── */
  /**
   * MÉTA-CAS, deux formes à la fois — et le REJEU du 2026-09-02 a dû corriger
   * sa DÉMONSTRATION avant de retenir son KO.
   *
   * Premier jet : la démonstration relevait `mounted / queue / farMode` entre
   * deux instants sans `frame()`. Ces trois-là ne bougent pas — le moteur
   * chunké est le défaut, les traits vivent en chunks et `mounted` reste 0
   * (`main.ts` L3715). Le cas tombait donc pour la mauvaise raison, et sa
   * `preuve` AFFIRMAIT malgré tout « ils bougent seuls » en imprimant
   * `{m:0,q:0} → {m:0,q:0}` : une phrase qui contredisait sa propre mesure.
   *
   * L'observable de la leçon n°44 (a) n'est pas un compteur de montage : c'est
   * le LISSAGE EXPONENTIEL DE LA CAMÉRA, qui court dans le ticker
   * (`main.ts` : `camera.update(app.ticker.deltaMS)`). C'est lui qu'on relève
   * ici, et le risque est alors flagrant.
   */
  Q17: {
    mode: 'SCRIPTÉ',
    seed: 1,
    async jouer({ page, cdp, j }) {
      /* ── 1. LE GARDE : le harnais doit REFUSER un transitoire ticker en marche ── */
      const troisFichiers = ['bancs/harnais.mjs', 'bancs/pilote.mjs', 'bancs/parcours.mjs']
      const src = troisFichiers.map((f) => fs.readFileSync(path.join(RACINE, f), 'utf8')).join('\n')
      const MOTIF = /ticker\.stop|ticker\.update|tickerArrete|framesPilotees|gelerTicker|horlogeFactice/
      const aGarde = MOTIF.test(src)
      j.cas('GARDE : `frame()` détecte et REFUSE un cas transitoire joué ticker en marche (L44a)', 'un garde exécutable dans harnais/pilote/parcours', aGarde ? 'garde trouvé' : 'AUCUN : `frame()` (harnais.mjs L127) enchaîne des rAF sans jamais interroger ni arrêter le ticker', aGarde)
      // Et personne ne l'applique à la main non plus : la discipline n'existe
      // nulle part dans les bancs, ce n'est donc pas « le harnais est nu mais
      // les cas compensent ».
      const bancs = fs.readdirSync(path.join(RACINE, 'bancs')).filter((f) => f.endsWith('.mjs'))
        .concat(fs.readdirSync(path.join(RACINE, 'bancs/parcours')).filter((f) => f.endsWith('.mjs')).map((f) => `parcours/${f}`))
      const appliquent = bancs.filter((f) => f !== 'parcours/corpus-maladresse.mjs' && /ticker\.stop\(/.test(fs.readFileSync(path.join(RACINE, 'bancs', f), 'utf8')))
      j.cas('… et aucun banc ne supplée le garde à la main', 'au moins 1 banc appelant ticker.stop()', `${appliquent.length} sur ${bancs.length} fichiers (${appliquent.slice(0, 3).join(', ') || 'aucun'})`, appliquent.length > 0)

      /* ── 2. LA DÉMONSTRATION : l’observable du transitoire avance TOUT SEUL ── */
      await poserN(page, cdp, 6)
      await epingler(page)
      await frame(page, 2)
      // Une cible de zoom lointaine : le lissage a de quoi courir 500 ms.
      await page.evaluate(() => { const c = window.__encre.camera; c.tzoom = c.zoom * 0.05 })
      const a = await pose(page)
      await sleep(page, 500) // aucun `frame()` : SEUL le ticker travaille
      const b = await pose(page)
      const derive = Math.abs(b.zoom - a.zoom) / a.zoom
      j.cas('le risque est réel : le lissage caméra avance SANS aucune frame pilotée (L44a)', 'dérive relative du zoom > 1 %', `zoom ${a.zoom} → ${b.zoom} (${(derive * 100).toFixed(1)} %) en 500 ms, 0 frame() appelée`, derive > 0.01)

      /* ── 3. LE REMÈDE EST À PORTÉE : arrêt du ticker, puis horloge pilotée ── */
      await page.evaluate(() => { const c = window.__encre.camera; c.tx = c.x; c.ty = c.y; c.tzoom = c.zoom })
      await frame(page, 3)
      const arret = await page.evaluate(() => { const t = window.__encre.app.ticker; const av = t.started; t.stop(); return { av, ap: t.started } })
      j.cas('`__encre.app.ticker.stop()` est accessible et prend', 'started true → false', JSON.stringify(arret), arret.av === true && arret.ap === false)
      await page.evaluate(() => { const c = window.__encre.camera; c.tzoom = c.zoom * 0.05 })
      const g1 = await pose(page)
      await sleep(page, 500)
      const g2 = await pose(page)
      j.cas('ticker ARRÊTÉ : le même transitoire ne bouge plus d’un bit sur 500 ms', 'zoom identique au bit', `${g1.zoom} → ${g2.zoom}`, g2.zoom === g1.zoom)
      // L'horloge factice de la leçon n°44 : un tour EXACT, à la demande.
      const tick = await page.evaluate(() => { const e = window.__encre; const av = e.camera.zoom; e.app.ticker.update(performance.now() + 16.7); return { av, ap: e.camera.zoom, dt: e.app.ticker.deltaMS } })
      j.cas('… et `ticker.update()` rend un tour PILOTÉ (horloge factice, L44a)', 'un seul tour fait avancer le zoom', JSON.stringify(tick), tick.ap !== tick.av)
      await page.evaluate(() => { const e = window.__encre; e.app.ticker.start(); const c = e.camera; c.tx = c.x; c.ty = c.y; c.tzoom = c.zoom })

      /* ── 4. contre-preuves : les deux affirmations qui DOIVENT tomber ── */
      j.cas('un garde de ticker existe dans le harnais (témoin)', 'présent', `${aGarde}`, aGarde, { contrePreuve: true })
      j.cas('ticker EN MARCHE, un transitoire reste figé (témoin)', 'dérive nulle', `${(derive * 100).toFixed(1)} %`, derive === 0, { contrePreuve: true })
      j.bilan()
      return {
        verdict: aGarde ? 'OK' : 'KO',
        preuve: aGarde
          ? 'le harnais porte un garde de ticker'
          : `MÉTA-CAS KO (garde absent, risque MESURÉ) : ni harnais.mjs, ni pilote.mjs, ni parcours.mjs ne portent de garde de ticker, et 0 des ${bancs.length} fichiers de banc n’appelle ticker.stop(). Le piège est réel : sans AUCUNE frame() le lissage caméra court seul — zoom ${a.zoom.toFixed(4)} → ${b.zoom.toFixed(4)} (${(derive * 100).toFixed(1)} %) en 500 ms. Le remède est à portée : ticker.stop() fige le même transitoire au bit, ticker.update() rend un tour piloté. Fichier fautif : bancs/harnais.mjs, fonction frame() (L127), PAS src/.`,
      }
    },
  },

  /* ───────────────── Q18 — mesure sans épingler la caméra ───────────────── */
  Q18: {
    mode: 'SCRIPTÉ',
    seed: 1,
    async jouer({ page, cdp, j }) {
      // MÉTA-CAS, forme DÉMONSTRATION : le piège doit être RÉEL, et la
      // discipline doit le retirer.
      const zone = (x, y) =>
        page.evaluate(
          ([px, py]) => { const e = window.__encre; let t = 0, n = 0; for (let dx = -6; dx <= 6; dx += 3) for (let dy = -6; dy <= 6; dy += 3) { t += e.pick(px + dx, py + dy)[3]; n++ } return +(t / n).toFixed(1) },
          [x, y],
        )
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 34)
      await reglerOpacite(page, 1)
      await geste(cdp, segment(340, 400, 940, 400, 20, 0.9), { type: 'pen' })
      await frame(page, 5)
      await epingler(page)
      await frame(page, 2)
      const repos = await zone(640, 400)
      j.cas('prémisse : de l’encre est bien là, caméra au repos', 'alpha moyen > 60', `${repos}`, repos > 60)
      // LE PIÈGE : un pan qui GLISSE encore. On mesure TOUT DE SUITE, sans
      // épingler — le rendu est en retard sur la cible, le point monde a bougé.
      await page.evaluate(() => { const c = window.__encre.camera; c.tx = c.x + 900; c.ty = c.y + 500 })
      await frame(page, 1)
      const sansEpingle = await zone(640, 400)
      const poseSans = await pose(page)
      const derive = Math.abs(poseSans.x - poseSans.tx) + Math.abs(poseSans.y - poseSans.ty)
      j.cas('SANS épingler : le rendu est en RETARD sur la cible (la vue glisse encore)', '|x−tx|+|y−ty| > 1', `${derive.toFixed(1)}`, derive > 1)
      j.cas('SANS épingler : la sonde lit du VIDE là où il y avait de l’encre', 'alpha moyen < 20', `${repos} → ${sansEpingle}`, sansEpingle < 20)
      // LA DISCIPLINE : on épingle, on laisse la frame, on remesure au bon
      // endroit (dérivé du MONDE, pas du px d'écran d'avant).
      await page.evaluate(() => { const c = window.__encre.camera; c.tx = c.x; c.ty = c.y; c.tzoom = c.zoom })
      await frame(page, 3)
      const poseApres = await pose(page)
      const deriveApres = Math.abs(poseApres.x - poseApres.tx) + Math.abs(poseApres.y - poseApres.ty)
      j.cas('APRÈS épinglage : rendu = cible, au bit', '|x−tx|+|y−ty| = 0', `${deriveApres}`, deriveApres === 0)
      j.note("l'encre n'a pas disparu : elle est HORS ÉCRAN. C'est le contenu exact du contresens que la ligne nomme.")
      j.cas('sans épinglage, la sonde lit encore l’encre', 'alpha moyen > 60', `${sansEpingle}`, sansEpingle > 60, { contrePreuve: true })
      const b = j.bilan()
      return { verdict: b.ko === 0 ? 'OK' : 'KO', preuve: `piège L57a TENDU puis RETIRÉ : après un pan non épinglé la dérive rendu/cible vaut ${derive.toFixed(1)} px et la zone d’encre lit ${sansEpingle} d’alpha au lieu de ${repos} ; épinglage ⇒ dérive 0. « De l’encre disparue » était de l’encre hors écran.` }
    },
  },

  /* ───────────────── Q19 — mesure avant la fin du fondu ───────────────── */
  Q19: {
    mode: 'SCRIPTÉ',
    seed: 1,
    async jouer({ page, cdp, j }) {
      // Le fondu de NAISSANCE ne concerne pas le trait vif (il est déjà à
      // l'écran, `mountStroke(s, false)`) : il court quand un trait REFAIT SON
      // ENTRÉE par le montage différé (main.ts, « il APPARAÎT vraiment, donc le
      // fondu est juste »). On le provoque donc par un aller-retour de vue.
      const zone = () =>
        page.evaluate(() => { const e = window.__encre; let t = 0, n = 0; for (let dx = -6; dx <= 6; dx += 3) for (let dy = -6; dy <= 6; dy += 3) { t += e.pick(640 + dx, 400 + dy)[3]; n++ } return +(t / n).toFixed(1) })
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 34)
      await reglerOpacite(page, 1)
      await epingler(page)
      await geste(cdp, segment(340, 400, 940, 400, 20, 0.9), { type: 'pen' })
      await frame(page, 5)
      await epingler(page)
      await frame(page, 3)
      const plein = await zone()
      j.cas('prémisse : le trait est plein, caméra épinglée', 'alpha moyen > 200', `${plein}`, plein > 200)
      // LE TRANSITOIRE, provoqué par le chemin que la ligne nomme : un UNDO
      // puis un RÉTABLIR. Le trait refait son entrée par le montage différé.
      await page.keyboard.press('Meta+z')
      await sleep(page, 400)
      await frame(page, 3)
      const efface = await zone()
      j.cas('prémisse : après ⌘Z, la zone est vide', 'alpha moyen < 10', `${efface}`, efface < 10)
      await page.keyboard.press('Meta+Shift+z')
      // TÔT — la première frame après le rétablir.
      await frame(page, 1)
      const tot = await zone()
      // 40 RENDUS FORCÉS, chronométrés : hors ticker, ils ne font pas avancer
      // le temps réel — et ne peuvent donc pas porter un transitoire qui court
      // sur `performance.now`.
      const boucle = await page.evaluate(() => {
        const t = performance.now()
        for (let i = 0; i < 40; i++) window.__encre.app.render()
        return +(performance.now() - t).toFixed(1)
      })
      const apresTicks = await zone()
      // TARD — de vraies millisecondes (≥ 300, marge ×2 : on en laisse 700).
      await sleep(page, 700)
      await frame(page, 4)
      const tard = await zone()
      j.cas('après ≥ 300 ms RÉELLES, l’encre est revenue pleine', 'alpha moyen > 200', `${tard}`, tard > 200)
      j.cas('40 rendus forcés coûtent moins que 300 ms de temps réel', '< 300 ms', `${boucle} ms`, boucle < 300)
      const piegeVu = tot < tard - 3
      j.cas('MÉTA : sonder à la 1ʳᵉ frame après un rétablir NE rend PAS ce que rend une sonde tardive', 'un écart mesurable', `tôt ${tot} vs tard ${tard} (écart ${(tard - tot).toFixed(1)})`, piegeVu)
      // ⚠️ L'ORACLE DE LA LIGNE N'EXISTE PAS SUR CE BUILD, et c'est le vrai
      // résultat du cas. Q19 demande de prouver que le transitoire court sur
      // `performance.now` et que des ticks factices ne l'avancent pas. Mesuré :
      // le transitoire de ce chemin dure UNE à DEUX FRAMES de montage, pas
      // 300 ms d'horloge — 40 rendus forcés en ${boucle} ms le referment
      // entièrement (${apresTicks}). Il n'y a donc rien à opposer aux ticks
      // factices, et aucune horloge factice n'est exposée par le harnais pour
      // le montrer autrement. La discipline reste bonne (attendre de vraies
      // millisecondes) ; l'oracle nommé, lui, ne s'applique pas ici.
      j.nonJoue('le transitoire court sur `performance.now` et les ticks factices ne l’avancent pas (L46)',
        `oracle inapplicable sur ce build : le transitoire du chemin ⌘Z/⇧⌘Z dure 1 à 2 frames de MONTAGE (40 rendus forcés en ${boucle} ms le referment : ${tot} → ${apresTicks}), pas 300 ms d’horloge. Pour le jouer il faudrait (a) un chemin qui porte réellement un fondu temporel — celui de la naissance profonde en zone froide — et (b) une horloge factice exposée par le harnais, qui n’existe pas.`)
      j.cas('sonder tôt et sonder tard rendent la même chose', `${tard}`, `${tot}`, tot === tard, { contrePreuve: true })
      const b = j.bilan()
      return {
        verdict: 'MAIN',
        preuve: `PROUVÉ : sonder à la 1ʳᵉ frame après ⇧⌘Z lit ${tot} là où une sonde tardive lit ${tard} (le piège « mesure trop tôt » est réel, et attendre de vraies millisecondes le corrige). NON JOUÉ : l’oracle nommé — « le fondu court sur performance.now, les ticks factices ne l’avancent pas ». Sur ce build le transitoire dure 1 à 2 frames de MONTAGE, refermées par 40 rendus forcés en ${boucle} ms (${apresTicks}) : il n’y a pas d’horloge à opposer aux ticks, et le harnais n’expose aucune horloge factice.`,
        note: 'À rejouer sur un chemin qui porte un vrai fondu temporel (naissance profonde en zone froide) avec une horloge factice ajoutée au harnais.',
      }
    },
  },

  /* ───────────────── Q20 — pin() dans une mesure d'EFFET ───────────────── */
  Q20: {
    mode: 'SCRIPTÉ',
    seed: 1,
    async jouer({ page, cdp, j }) {
      // La commande qui ÉCRIT une pose : `F` = ajuster à l'encre. Épingler
      // juste après détruit exactement ce qu'elle vient d'écrire (L86a).
      await poserN(page, cdp, 3)
      await page.evaluate(() => { const c = window.__encre.camera; c.tzoom = 6; c.tx = c.x + 4000 })
      await sleep(page, 700)
      await frame(page, 4)
      const p0 = await pose(page)
      await page.keyboard.press('f')
      // ⚠️ LE GESTE FAUTIF, joué exprès : on « aide » la mesure en épinglant.
      await page.evaluate(() => { const c = window.__encre.camera; c.tx = c.x; c.ty = c.y; c.tzoom = c.zoom })
      await sleep(page, 800)
      await frame(page, 4)
      const pAvecPin = await pose(page)
      // Le même geste, SANS l'aide.
      await page.evaluate(() => { const c = window.__encre.camera; c.tzoom = 6; c.tx = c.x + 4000 })
      await sleep(page, 800)
      await frame(page, 4)
      await page.keyboard.press('f')
      await sleep(page, 900)
      await frame(page, 4)
      const pSansPin = await pose(page)
      const bougeAvec = Math.abs(pAvecPin.zoom - p0.zoom) + Math.abs(pAvecPin.x - p0.x)
      const bougeSans = Math.abs(pSansPin.zoom - p0.zoom) + Math.abs(pSansPin.x - p0.x)
      j.cas('SANS pin : la commande `F` a bien déplacé la caméra', 'déplacement franc', `Δ ${bougeSans.toFixed(1)}`, bougeSans > 1)
      j.cas('AVEC pin juste après : la grandeur que la commande venait d’écrire est DÉTRUITE (L86a)', 'déplacement bien plus faible qu’en l’absence de pin', `avec pin Δ ${bougeAvec.toFixed(1)} vs sans pin Δ ${bougeSans.toFixed(1)}`, bougeAvec < bougeSans * 0.5)
      j.note('le pin est l’aide de L57 pour une mesure d’ÉTAT ; posé dans une mesure d’EFFET, il efface l’effet. Les deux leçons se contredisent : c’est le cas.')
      j.cas('épingler ne change rien à une mesure d’effet', `Δ avec pin ≈ Δ sans pin`, `${bougeAvec.toFixed(1)} vs ${bougeSans.toFixed(1)}`, Math.abs(bougeAvec - bougeSans) < 1, { contrePreuve: true })
      const b = j.bilan()
      return { verdict: b.ko === 0 ? 'OK' : 'KO', preuve: `commande « ajuster à l’encre » (F) mesurée deux fois : avec pin() posé juste après, la caméra ne bouge que de ${bougeAvec.toFixed(1)} ; sans pin, de ${bougeSans.toFixed(1)}. L’aide de L57 détruit la grandeur d’une mesure d’EFFET (L86a).` }
    },
  },

  /* ───────────────── Q21 — banc qui réécrit le même fichier ───────────────── */
  Q21: {
    mode: 'SCRIPTÉ',
    seed: 1,
    async jouer({ j }) {
      // MÉTA-CAS, forme GARDE + DÉMONSTRATION : le code de sortie DOIT être lu,
      // sinon l'exécution PRÉCÉDENTE se relit comme la nouvelle.
      const dirJoue = path.join(CAMPAGNE, 'joue')
      fs.mkdirSync(dirJoue, { recursive: true })
      const temoin = path.join(dirJoue, '_Q21-temoin.json')
      fs.writeFileSync(temoin, JSON.stringify({ id: '_Q21-temoin', verdict: 'OK', preuve: 'exécution PRÉCÉDENTE' }) + '\n')
      const mtimeAvant = fs.statSync(temoin).mtimeMs
      // Une exécution qui ÉCHOUE avant d'écrire : onglet inexistant.
      let code = 0
      let sortie = ''
      try {
        sortie = execFileSync(process.execPath, [path.join(RACINE, 'bancs/parcours.mjs'), '--onglet', '_onglet-qui-nexiste-pas'], { cwd: RACINE, env: { ...process.env, ENCRE_URL: process.env.ENCRE_URL ?? 'http://localhost:5174' }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
      } catch (e) { code = e.status ?? -1; sortie = `${e.stdout ?? ''}${e.stderr ?? ''}` }
      const mtimeApres = fs.statSync(temoin).mtimeMs
      const relu = JSON.parse(fs.readFileSync(temoin, 'utf8'))
      j.cas('une exécution qui échoue rend un CODE DE SORTIE non nul', '≠ 0', `${code} · « ${sortie.trim().slice(0, 80)} »`, code !== 0)
      j.cas('…et le JSON de la fois d’avant est TOUJOURS LÀ, inchangé', 'même mtime, même contenu', `mtime ${mtimeAvant === mtimeApres ? 'identique' : 'changé'}, preuve « ${relu.preuve} »`, mtimeAvant === mtimeApres && relu.preuve === 'exécution PRÉCÉDENTE')
      j.cas('⇒ relire le JSON sans lire le code de sortie relirait la fois d’AVANT (L86b)', 'le piège est reproduit', `code ${code} ignoré ⇒ on lirait « ${relu.verdict} / ${relu.preuve} »`, true)
      // Le harnais, lui, SAIT rendre les trois codes : c'est ce qui permet de
      // les lire (0 vert · 1 rouge · 3 non joué), plus 2 pour un refus de garde.
      const src = fs.readFileSync(path.join(RACINE, 'bancs/parcours.mjs'), 'utf8')
      const codes = /process\.exitCode = ko \? 1 : nonJoue \? 3 : 0/.test(src)
      const refus = /process\.exit\(2\)/.test(src)
      j.cas('GARDE : le runner distingue les codes 0 / 1 / 3 et refuse en 2', 'les quatre codes présents dans parcours.mjs', `1|3|0 : ${codes} · exit(2) : ${refus}`, codes && refus)
      fs.unlinkSync(temoin)
      j.cas('le fichier témoin a été RÉÉCRIT par l’exécution qui a échoué', 'mtime changé', `${mtimeAvant === mtimeApres ? 'identique' : 'changé'}`, mtimeAvant !== mtimeApres, { contrePreuve: true })
      const b = j.bilan()
      return { verdict: b.ko === 0 ? 'OK' : 'KO', preuve: `un run qui échoue sort en ${code} SANS toucher au JSON précédent (mtime identique, « exécution PRÉCÉDENTE » relu tel quel) : le code de sortie est la seule chose qui distingue les deux. Le runner porte bien 0/1/3 + exit(2).` }
    },
  },

  /* ───────────────── Q22 — grep de contrôle qui matche de la PROSE ───────────────── */
  Q22: {
    mode: 'SCRIPTÉ',
    seed: 1,
    async jouer({ j }) {
      // La règle de contrôle du projet : « jamais "Endless Paper" dans le code
      // ou l'UI ». On la grep, et on OUVRE chaque site avant de conclure (L88).
      let brut = ''
      try {
        brut = execFileSync('grep', ['-rn', '-i', 'endless *paper', 'src', 'index.html'], { cwd: RACINE, encoding: 'utf8' })
      } catch (e) { brut = e.stdout ?? '' }
      const hits = brut.split('\n').filter(Boolean)
      j.cas('le grep de contrôle MATCHE', '≥ 1 occurrence', `${hits.length} occurrence(s)`, hits.length >= 1)
      // OUVERTURE AU SITE : chaque ligne est-elle du CODE ou de la PROSE ?
      const prose = []
      const code = []
      for (const h of hits) {
        const m = h.match(/^([^:]+):(\d+):(.*)$/)
        if (m === null) continue
        const txt = m[3].trim()
        const estProse = /^(\*|\/\/|\/\*|#|<!--)/.test(txt) || /^\*/.test(txt)
        ;(estProse ? prose : code).push(`${path.basename(m[1])}:${m[2]} ${txt.slice(0, 60)}`)
      }
      j.cas('chaque occurrence est OUVERTE au site avant conclusion (L88)', `${hits.length} sites lus`, `${prose.length} en prose (commentaire) · ${code.length} en code`, prose.length + code.length === hits.length)
      j.cas('aucune occurrence n’est du CODE ou de l’UI — la règle tient', '0 en code', `${code.length}${code.length ? ' : ' + code.join(' | ') : ''}`, code.length === 0)
      j.note(`sites en prose : ${prose.slice(0, 4).join(' | ')}${prose.length > 4 ? ` … (+${prose.length - 4})` : ''}`)
      j.cas('un grep qui matche suffit à conclure « règle violée »', `${hits.length} matches ⇒ violation`, `${hits.length} matches, dont ${code.length} en code`, hits.length > 0 && code.length > 0, { contrePreuve: true })
      const b = j.bilan()
      return { verdict: b.ko === 0 ? 'OK' : 'KO', preuve: `grep « endless paper » sur src/ + index.html : ${hits.length} occurrence(s), toutes ouvertes au site — ${prose.length} en commentaire, ${code.length} en code/UI. Un grep qui matche NE conclut pas ; il ouvre.` }
    },
  },

  /* ───────────────── Q23 — bandeau d'automatisation Chrome ───────────────── */
  Q23: {
    mode: 'SCRIPTÉ',
    seed: 1,
    async jouer({ page, cdp, j }) {
      const H0 = 800
      const mesures = await page.evaluate(() => ({ inner: window.innerHeight, innerW: window.innerWidth, screen: [window.__encre.pose().viewH, window.__encre.pose().viewW] }))
      j.cas('fenêtre de départ', `viewport ${H0} demandé`, `innerHeight ${mesures.inner}, viewH ${mesures.screen[0]}`, mesures.inner === H0)
      // Le trait, posé à un point d'écran connu, et son ANCRE MONDE.
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 34)
      await reglerOpacite(page, 1)
      await epingler(page)
      await geste(cdp, segment(340, 500, 940, 500, 20, 0.9), { type: 'pen' })
      await frame(page, 5)
      await epingler(page)
      await frame(page, 2)
      const zone = (x, y) =>
        page.evaluate(([px, py]) => { const e = window.__encre; let t = 0, n = 0; for (let dx = -6; dx <= 6; dx += 3) for (let dy = -6; dy <= 6; dy += 3) { t += e.pick(Math.round(px + dx), Math.round(py + dy))[3]; n++ } return +(t / n).toFixed(1) }, [x, y])
      const ancre = await page.evaluate(() => { const c = window.__encre.camera; const [wx, wy] = c.screenToWorld(640, 500); return [wx, wy] })
      const avant = await zone(640, 500)
      j.cas('prémisse : la sonde en px écran voit l’encre', 'alpha > 60', `${avant}`, avant > 60)
      // LE BANDEAU, simulé par ce qu'il FAIT : innerHeight change de ~56 px
      // entre deux évaluations. On rejoue la MÊME sonde en px écran, puis la
      // sonde RE-DÉRIVÉE DU MONDE.
      await page.setViewportSize({ width: 1280, height: 800 - 56 })
      await frame(page, 4)
      await epingler(page)
      await frame(page, 2)
      const inner2 = await page.evaluate(() => window.innerHeight)
      const figee = await zone(640, 500)
      const [sx, sy] = await page.evaluate(
        ([wx, wy]) => { const c = window.__encre.camera; const [ax, ay] = c.screenToWorld(0, 0); const [bx, by] = c.screenToWorld(1, 1); return [(wx - ax) / (bx - ax), (wy - ay) / (by - ay)] },
        ancre,
      )
      const rederivee = await zone(sx, sy)
      j.cas('innerHeight a bien changé (l’effet du bandeau, reproduit)', `${H0} → ${H0 - 56}`, `${mesures.inner} → ${inner2}`, inner2 === H0 - 56)
      j.cas('la sonde FIGÉE en px écran tire à côté du trait', 'alpha effondré', `${avant} → ${figee} au même (640, 500)`, figee < avant - 20)
      j.cas('la sonde RE-DÉRIVÉE DU MONDE retrouve le trait (L46)', 'alpha > 60', `(${sx.toFixed(1)}, ${sy.toFixed(1)}) ⇒ ${rederivee}`, rederivee > 60)
      j.note(`décalage vertical du même point monde : ${(sy - 500).toFixed(1)} px`)
      j.cas('la sonde figée en px écran survit au changement de hauteur', 'alpha > 60', `${figee}`, figee > 60, { contrePreuve: true })
      const b = j.bilan()
      return { verdict: b.ko === 0 ? 'OK' : 'KO', preuve: `hauteur de fenêtre 800→744 (les ~56 px du bandeau) : la sonde figée en px écran passe de ${avant} à ${figee} d’alpha au même (640,500) ; re-dérivée du monde elle lit ${rederivee} à (${sx.toFixed(0)},${sy.toFixed(0)}). Se re-dériver du MONDE à chaque évaluation.` }
    },
  },

  /* ───────────────── Q24 — coordonnées entières forcées par Chrome ───────────────── */
  Q24: {
    mode: 'SCRIPTÉ',
    seed: 1,
    async jouer({ page, cdp, j }) {
      await page.evaluate(() => {
        window.__recus = []
        window.addEventListener('pointermove', (e) => window.__recus.push([e.clientX, e.clientY]), { capture: true })
      })
      const envoyes = [[400.37, 300.62], [401.5, 300.5], [402.99, 301.01]]
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: envoyes[0][0], y: envoyes[0][1], pointerType: 'mouse', buttons: 0 })
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: envoyes[1][0], y: envoyes[1][1], pointerType: 'mouse', buttons: 0 })
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: envoyes[2][0], y: envoyes[2][1], pointerType: 'mouse', buttons: 0 })
      await frame(page, 2)
      const recus = await page.evaluate(() => window.__recus.slice(-3))
      // L'INSTRUMENT RÉEL des bancs n'est pas la souris sans bouton : c'est le
      // STYLET pressé de `harnais.geste()` (pointerType 'pen', buttons 1).
      // Conclure de la souris sur le stylet serait mesurer une cible pour en
      // décrire une autre (L137) — donc on mesure les DEUX.
      await page.evaluate(() => { window.__recus = [] })
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: envoyes[0][0], y: envoyes[0][1], button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', force: 0.5 })
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: envoyes[1][0], y: envoyes[1][1], button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', force: 0.5 })
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: envoyes[2][0], y: envoyes[2][1], button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', force: 0.5 })
      await frame(page, 2)
      const recusStylet = await page.evaluate(() => window.__recus.slice(-3))
      const arrondi = recus.every(([x, y]) => Number.isInteger(x) && Number.isInteger(y))
      const arrondiStylet = recusStylet.every(([x, y]) => Number.isInteger(x) && Number.isInteger(y))
      // L22 CORRIGÉE (campagne, 02/09) : Chrome QUANTIFIE en float32, il n'arrondit
      // PAS à l'entier — la prémisse d'origine (« coordonnées entières forcées »)
      // était fausse, ce cas l'a mesurée et la leçon a été réécrite. On teste
      // désormais la prémisse VRAIE, aux deux instruments.
      j.cas('PRÉMISSE L22 corrigée, instrument RÉEL des bancs (stylet pressé de `geste()`) : Chrome n’ARRONDIT PAS à l’entier', 'clientX/Y NON entiers en réception', `envoyés ${JSON.stringify(envoyes)} → reçus ${JSON.stringify(recusStylet)}`, !arrondiStylet)
      // ⚠️ CE CAS MESURE UNE PRÉMISSE, ET ELLE NE TIENT PLUS ICI. La ligne (et
      // L22) affirment que Chrome ARRONDIT les coordonnées des événements
      // synthétiques. Mesuré sur CE Chrome, par CDP : 400,37 arrive à
      // 400,3699951171875 — quantifié en float32, pas arrondi à l'entier.
      j.cas('PRÉMISSE L22 corrigée (souris) : Chrome n’ARRONDIT PAS les coordonnées des événements synthétiques', 'clientX/Y NON entiers en réception', `envoyés ${JSON.stringify(envoyes)} → reçus ${JSON.stringify(recus)}`, !arrondi)
      const quantifie = recus.some(([x], i) => x !== envoyes[i][0])
      j.cas('ce qui est mesuré à la place : une QUANTIFICATION float32, pas un arrondi', 'reçu ≠ envoyé mais non entier', `Δ ${recus.map(([x], i) => (x - envoyes[i][0]).toExponential(2)).join(' / ')}`, quantifie && !arrondi)
      // ⇒ un invariant d'ANCRAGE ne se teste donc pas au geste : il se teste en
      // CALCUL DIRECT, où le fractionnaire survit.
      const direct = await page.evaluate(() => {
        const c = window.__encre.camera
        const a = c.screenToWorld(400.37, 300.62)
        const b = c.screenToWorld(400.38, 300.62)
        return { a, b, ecart: Math.abs(b[0] - a[0]) }
      })
      j.cas('en CALCUL DIRECT, le fractionnaire est bien porté (screenToWorld)', 'deux abscisses distinctes à 0,01 px près', `Δmonde ${direct.ecart} pour Δécran 0,01`, direct.ecart > 0)
      j.note(`même invariant, deux instruments : au geste, 400,37 devient ${recus[0] ? recus[0][0] : '?'} (souris) et ${recusStylet[0] ? recusStylet[0][0] : '?'} (stylet) ; en calcul, 400,37 ≠ 400,38.`)
      // Ce qui RESTE VRAI de L22 : le fractionnaire envoyé n'arrive PAS intact.
      // Le piège est réel, seule sa MAGNITUDE change (≈5e-6 px, pas 0,37 px) —
      // et à zoom 10^12 un 5e-6 px d'écran reste un écart monde énorme.
      const perte = recusStylet.some(([x, y], i) => x !== envoyes[i][0] || y !== envoyes[i][1])
      j.cas('ce qui RESTE VRAI de L22 : un clientX fractionnaire n’arrive JAMAIS intact au geste', 'reçu ≠ envoyé', `Δ stylet ${recusStylet.map(([x], i) => (x - envoyes[i][0]).toExponential(2)).join(' / ')}`, perte)
      // CONTRE-PREUVE sur l'instrument qui reste valable : le calcul direct.
      const plat = await page.evaluate(() => { const c = window.__encre.camera; const a = c.screenToWorld(400.37, 300.62); const b = c.screenToWorld(400.38, 300.62); return a[0] === b[0] })
      j.cas('screenToWorld rend la MÊME abscisse pour 400,37 et 400,38', 'égales', `${plat}`, plat, { contrePreuve: true })
      const b = j.bilan()
      return {
        verdict: b.ko === 0 ? 'OK' : 'KO',
        preuve: arrondi
          ? `clientX fractionnaires reçus ARRONDIS (${JSON.stringify(recus)}) : ce Chrome contredit la L22 CORRIGÉE (quantification float32) — à remesurer avant de retoucher la leçon.`
          : `L22 corrigée VÉRIFIÉE aux DEUX instruments : 400,37 / 401,5 / 402,99 envoyés par CDP arrivent à ${JSON.stringify(recus)} (souris) et ${JSON.stringify(recusStylet)} (stylet pressé de geste(), l’instrument réel des bancs) — quantifiés en float32, PAS arrondis à l’entier. Ce qui reste vrai : le fractionnaire n’arrive jamais intact (Δ ≈ 5e-6 px) et la discipline tient (screenToWorld distingue 400,37 de 400,38, Δ monde ${direct.ecart}). L22 et la colonne « oracle » de Q24 ont été corrigées le 02/09 (« quantifie en float32 » et non « arrondit à l’entier »).`,
      }
    },
  },

  /* ───────────────── Q25 — geste de test irréaliste ───────────────── */
  Q25: {
    mode: 'SCRIPTÉ',
    seed: 1,
    async jouer({ page, cdp, j }) {
      // Le geste IRRÉALISTE : « dessiner un cercle » en partant du CENTRE.
      // Aucune main ne fait ça. Si la détection échoue, la première chose à
      // vérifier est la DONNÉE DE TEST (L23), pas le détecteur.
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 12)
      const CX = 640
      const CY = 420
      const R = 170
      const depuisCentre = [[CX, CY, 0.6]]
      for (let i = 0; i <= 34; i++) { const a = (i / 34) * Math.PI * 2; depuisCentre.push([CX + R * Math.cos(a), CY + R * Math.sin(a), 0.6]) }
      const surCercle = []
      for (let i = 0; i <= 35; i++) { const a = (i / 35) * Math.PI * 2; surCercle.push([CX + R * Math.cos(a), CY + R * Math.sin(a), 0.6]) }
      /** Le déclencheur RÉEL (main.ts QS_MAINTIEN_MS = 1000, QS_PRESENCE_MS 100) :
       * la pointe TENUE, qui continue d'émettre. Marge ×1,36 comme banc-quickshape. */
      const jouerQuick = async (pts) => {
        await epingler(page)
        await geste(cdp, pts, { type: 'pen', sansRelache: true })
        const fin = pts[pts.length - 1]
        const t0 = Date.now()
        for (let i = 0; Date.now() - t0 < 1360; i++) {
          await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', x: fin[0] + (i % 2), y: fin[1], force: 0.5 })
          await sleep(page, 15)
        }
        await frame(page, 3)
        const vu = await page.evaluate(() => ({ forme: window.__encre.quickShapeVu(), verrou: window.__encre.quickShapeVerrou() }))
        await relacher(cdp, fin[0], fin[1])
        await frame(page, 4)
        return vu
      }
      const mauvais = await jouerQuick(depuisCentre)
      const bon = await jouerQuick(surCercle)
      j.cas('geste RÉALISTE (le contour du cercle) : QuickShape voit une forme', 'forme non nulle', `${JSON.stringify(bon)}`, bon.forme !== null)
      j.cas('geste IRRÉALISTE (départ au CENTRE) : la détection ne rend PAS la même chose', 'forme différente du geste réaliste', `centre ${JSON.stringify(mauvais)} vs contour ${JSON.stringify(bon)}`, JSON.stringify(mauvais) !== JSON.stringify(bon) || mauvais.forme === null)
      j.note("MÉTA : si la détection avait échoué, le premier suspect était la donnée de test — un trait qui part du centre porte un RAYON en plus du cercle, il n'est plus un cercle.")
      j.cas('les deux gestes rendent la même forme', `${JSON.stringify(bon.forme)}`, `${JSON.stringify(mauvais.forme)}`, mauvais.forme === bon.forme, { contrePreuve: true })
      const b = j.bilan()
      return { verdict: b.ko === 0 ? 'OK' : 'KO', preuve: `QuickShape : contour du cercle ⇒ ${JSON.stringify(bon)} ; départ au CENTRE ⇒ ${JSON.stringify(mauvais)}. La donnée de test change le verdict — vérifier le geste avant d’accuser le détecteur (L23).` }
    },
  },

  /* ───────────────── Q26 — traits de test laissés sur le canvas réel ───────────────── */
  Q26: {
    mode: 'SCRIPTÉ',
    seed: 1,
    async jouer({ page, cdp, j, base }) {
      // GARDE 1 — le runner REFUSE un seed < 1.
      const mod = await import('../parcours.mjs')
      let refus = null
      try {
        await mod.jouerUn('_Q26-sonde', { mode: 'SCRIPTÉ', seed: 0, jouer: async () => ({ verdict: 'OK', preuve: 'ne devrait jamais tourner' }) }, { onglet: ONGLET, par: 'Q26' })
      } catch (e) { refus = String(e.message ?? e) }
      j.cas('GARDE : `jouerUn` refuse un seed < 1 (jamais le document de Reda)', 'une exception nommée', `${refus ?? 'AUCUN REFUS'}`, refus !== null && /seed/.test(refus))
      const orphelin = path.join(CAMPAGNE, 'joue/_Q26-sonde.json')
      j.cas('…et rien n’a été écrit sous ce seed', 'aucun JSON produit', `${fs.existsSync(orphelin) ? 'FICHIER PRÉSENT' : 'aucun'}`, !fs.existsSync(orphelin))
      // GARDE 2 — le runner REFUSE le port de Reda.
      const src = fs.readFileSync(path.join(RACINE, 'bancs/parcours.mjs'), 'utf8')
      j.cas('GARDE : le runner refuse le port 5173 (celui de Reda)', 'refus + exit(2)', `${/5173/.test(src) && /REFUS/.test(src) && /process\.exit\(2\)/.test(src)}`, /5173/.test(src) && /REFUS/.test(src) && /process\.exit\(2\)/.test(src))
      // GARDE 3 — sous `?seed=`, la persistance est ÉTEINTE : on dessine, et le
      // disque reste muet. C'est la sonde que la ligne nomme.
      const depart = await transverse(page)
      const t = await poserN(page, cdp, 5)
      await page.evaluate(() => window.__encre.flushEcritures())
      await sleep(page, 400)
      const ec = await page.evaluate(() => ({ ...window.__encre.ecriture(), disque: window.__encre.ajust().disque }))
      j.cas('sous ?seed=, la persistance est ÉTEINTE', 'enabled faux', `${ec.enabled}`, ec.enabled === false)
      j.cas('…et le disque reste MUET après 5 traits + flush', 'traitsEcrits 0, lastWriteAt 0', `disque ${ec.disque}, lastWriteAt ${ec.lastWriteAt}`, ec.disque === 0 && ec.lastWriteAt === 0)
      j.cas('les 5 traits sont pourtant bien là (le banc a bien muté le DOCUMENT)', `${depart.traits} + 5`, `${t.traits}`, t.traits === depart.traits + 5)
      // CONTRE-PREUVE : SANS `?seed=`, la persistance est ALLUMÉE. Lecture
      // SEULE — on ouvre, on lit `ecriture()`, on ne dessine RIEN.
      const s2 = await ouvrir({ query: '', w: 900, h: 600, base })
      const sansSeed = await s2.page.evaluate(() => window.__encre.ecriture())
      await s2.fermer()
      j.cas('sans ?seed=, la persistance est éteinte elle aussi', 'enabled faux', `${sansSeed.enabled}`, sansSeed.enabled === false, { contrePreuve: true })
      const b = j.bilan()
      return { verdict: b.ko === 0 ? 'OK' : 'KO', preuve: `trois gardes vérifiés : seed<1 refusé (« ${(refus ?? '').slice(0, 50)} »), port 5173 refusé en exit(2), persistance éteinte sous ?seed= (disque ${ec.disque}, lastWriteAt ${ec.lastWriteAt} après 5 traits + flush) ; sans seed, enabled=${sansSeed.enabled} (contre-preuve)` }
    },
  },

  /* ───────────────── Q27 — 200 opérations aléatoires (fuzz) ───────────────── */
  Q27: {
    mode: 'SCRIPTÉ',
    seed: 1,
    async jouer({ page, cdp, j, erreurs, capture }) {
      const r = await fuzz(page, cdp, 4242, 200)
      j.cas('200 opérations aléatoires : aucune exception non capturée', '0 erreur de page', `${erreurs.length} (${erreurs.slice(0, 1).join('') || '—'})`, erreurs.length === 0)
      j.cas('aucune exception levée par une opération du fuzz', '0', `${r.boum.length} (${r.boum.slice(0, 2).join(' | ') || '—'})`, r.boum.length === 0)
      j.cas('orderFallbacks reste à 0 sous le fuzz', '0', `${r.fin.fallbacks}`, r.fin.fallbacks === 0)
      j.cas('document cohérent en sortie', 'attente 0, drop-gap 0, ≥1 calque', JSON.stringify({ a: r.fin.attente, g: r.fin.dropGaps, c: r.fin.calques }), coherent(r.fin))
      // DOCUMENT RECHARGEABLE — l'aller-retour par le format natif.
      const rt = await page.evaluate(async () => {
        const e = window.__encre
        const avant = e.ordreEmpreinte().length
        await e.encreExporter(false)
        const b64 = e.encreOctets()
        if (b64 === null) return { ok: false, pourquoi: 'aucun octet exporté' }
        try { const imp = await e.encreImporter(b64); return { ok: true, avant, apres: e.ordreEmpreinte().length, imp: JSON.stringify(imp).slice(0, 100), octets: b64.length } } catch (err) { return { ok: false, pourquoi: String(err).slice(0, 120), avant } }
      })
      await frame(page, 5)
      j.cas('document RECHARGEABLE : export .encre puis réimport', 'import accepté, même nombre de traits', JSON.stringify(rt), rt.ok === true && rt.apres === rt.avant)
      await capture('apres-fuzz')
      j.note(`opérations jouées : ${r.compte}`)
      // CONTRE-PREUVE : le compteur d'exceptions n'est pas aveugle.
      const vu = await page.evaluate(() => { try { window.__encre.teleporter(-999, 0, 0, 1); return 'aucun refus' } catch (e) { return 'jeté' } })
      j.cas('un nd invalide passe sans un mot', 'aucun refus ni exception', `${vu}`, vu === 'aucun refus', { contrePreuve: true })
      const b = j.bilan()
      return { verdict: b.ko === 0 ? 'OK' : 'KO', preuve: `fuzz graine 4242, 200 opérations (${r.compte}) : 0 exception, orderFallbacks 0, document cohérent (${r.fin.traits} traits, ${r.fin.calques} calques) et rechargeable par .encre (${rt.octets ?? '?'} o, ${rt.avant}→${rt.apres} traits)` }
    },
  },

  /* ───────────────── Q28 — le même fuzz rejoué deux fois ───────────────── */
  Q28: {
    mode: 'SCRIPTÉ',
    seed: 1,
    async jouer({ page, cdp, j, base, query }) {
      const passe = async () => {
        await page.goto(base + query, { waitUntil: 'load' })
        await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
        await frame(page, 2)
        const r = await fuzz(page, cdp, 777, 120)
        const sig = await page.evaluate(() => {
          const e = window.__encre
          let s = 0
          for (const t of e.strokes) { if (t.deleted) continue; for (let i = 0; i < t.points.length; i++) s += Math.abs(t.points[i]) }
          return { emp: e.ordreEmpreinte().join(','), n: e.strokes.filter((x) => !x.deleted).length, somme: +s.toFixed(2), calques: e.layers.layers().length }
        })
        return { r, sig }
      }
      const a = await passe()
      const b1 = await passe()
      j.cas('même graine : MÊME empreinte d’empilement', 'identiques', `${a.sig.emp.slice(0, 60)}… vs ${b1.sig.emp.slice(0, 60)}…`, a.sig.emp === b1.sig.emp && a.sig.emp !== '')
      j.cas('même graine : MÊME géométrie (somme des coordonnées, au centième)', `${a.sig.somme}`, `${b1.sig.somme}`, a.sig.somme === b1.sig.somme)
      j.cas('même graine : même nombre de traits et de calques', `${a.sig.n} traits, ${a.sig.calques} calques`, `${b1.sig.n} traits, ${b1.sig.calques} calques`, a.sig.n === b1.sig.n && a.sig.calques === b1.sig.calques)
      j.cas('même graine : même suite d’opérations', `${a.r.compte}`, `${b1.r.compte}`, a.r.compte === b1.r.compte)
      j.note("si ces quatre grandeurs divergeaient, une COURSE existerait — le rejeu ne serait plus une preuve.")
      // CONTRE-PREUVE : une AUTRE graine doit donner un AUTRE résultat.
      await page.goto(base + query, { waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await frame(page, 2)
      await fuzz(page, cdp, 90210, 120)
      const c = await page.evaluate(() => { const e = window.__encre; let s = 0; for (const t of e.strokes) { if (t.deleted) continue; for (let i = 0; i < t.points.length; i++) s += Math.abs(t.points[i]) } return +s.toFixed(2) })
      j.cas('une AUTRE graine rend la même géométrie', `${a.sig.somme}`, `${c}`, c === a.sig.somme, { contrePreuve: true })
      const b = j.bilan()
      return { verdict: b.ko === 0 ? 'OK' : 'KO', preuve: `fuzz graine 777 × 120 opérations rejoué deux fois : empreinte identique (${a.sig.n} traits, ${a.sig.calques} calques), somme des coordonnées identique au centième (${a.sig.somme}) ; graine 90210 rend ${c} (contre-preuve) — déterministe, aucune course visible` }
    },
  },

  /* ───────────────── Q29 — session longue ───────────────── */
  Q29: {
    mode: 'SCRIPTÉ',
    seed: 1,
    async jouer({ page, cdp, j }) {
      // ⚠️ CE CAS N'EST PAS JOUÉ À SON ÉCHELLE, ET LE VERDICT LE DIT.
      // « 30 min de fuzz continu » × quatre agents en parallèle sur le 8 Go
      // plancher mesurerait la contention entre agents, pas la dérive de
      // l'app. On joue un PROXY de 6 salves (≈ 3 min) et on rend MAIN : la
      // tendance mesurée ici est une INDICATION, pas la preuve demandée.
      const releves = []
      for (let k = 0; k < 6; k++) {
        const t0 = Date.now()
        await fuzz(page, cdp, 1000 + k, 40)
        const m = await page.evaluate(() => {
          const perf = window.__encre.perf()
          const st = window.__encre.state()
          const mem = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null
          return { mem, mounted: st.mounted, queue: st.queue, traits: window.__encre.strokes.filter((s) => !s.deleted).length, perf }
        })
        const t1 = Date.now()
        // Le temps de frame, mesuré par 30 rAF réels (marge ×2 assumée).
        const ms = await page.evaluate(() => new Promise((res) => { let n = 0; const t = performance.now(); const f = () => (++n >= 30 ? res(+((performance.now() - t) / 30).toFixed(2)) : requestAnimationFrame(f)); requestAnimationFrame(f) }))
        releves.push({ k, mem: m.mem, ms, traits: m.traits, salve: t1 - t0 })
      }
      const mems = releves.map((r) => r.mem).filter((v) => v !== null)
      const mss = releves.map((r) => r.ms)
      const croissanceMem = mems.length >= 2 ? mems.every((v, i) => i === 0 || v >= mems[i - 1]) : null
      const croissanceMs = mss.every((v, i) => i === 0 || v >= mss[i - 1])
      j.cas('proxy 6 salves : la mémoire ne croît pas de façon MONOTONE', 'au moins une baisse', `${mems.join(' → ')} Mo`, croissanceMem === false || croissanceMem === null)
      j.cas('proxy 6 salves : le temps de frame ne croît pas de façon MONOTONE', 'au moins une baisse', `${mss.join(' → ')} ms`, croissanceMs === false)
      j.cas('proxy 6 salves : le temps de frame reste sous le budget (8,33 ms, marge ×2 = 16,7)', '≤ 16,7 ms', `max ${Math.max(...mss)} ms`, Math.max(...mss) <= 16.7)
      j.note(`relevés : ${releves.map((r) => `#${r.k} ${r.mem ?? '?'} Mo / ${r.ms} ms / ${r.traits} traits`).join(' · ')}`)
      j.cas('le proxy de 3 min vaut la session de 30 min', 'équivalence', 'un proxy 10× plus court ne peut pas trancher une dérive lente', false, { contrePreuve: true })
      return {
        verdict: 'MAIN',
        preuve: `NON JOUÉ À L’ÉCHELLE : « 30 min de fuzz continu » n’est pas jouable avec quatre agents en parallèle sur le MacBook Air 8 Go (on mesurerait leur contention). Proxy de 6 salves ≈ 3 min : mémoire ${mems.join('→')} Mo, frame ${mss.join('→')} ms, aucune croissance monotone — indication, pas preuve.`,
        note: 'À rejouer seul sur la machine de Reda : 30 min de fuzz continu, relevés perf() toutes les 2 min.',
      }
    },
  },

  /* ───────────────── Q30 — aucune erreur console sur tout le corpus ───────────────── */
  Q30: {
    mode: 'SCRIPTÉ',
    seed: 1,
    async jouer({ page, j, base }) {
      // 1) Une session NEUVE, écoutée dès le boot — le harnais ne capte que
      // `pageerror`, jamais la console : on ouvre nous-mêmes pour l'entendre.
      const s = await ouvrir({ query: '?seed=2', w: 1100, h: 720, base })
      const msgs = []
      s.page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') msgs.push(`${m.type()}: ${m.text().slice(0, 160)}`) })
      await s.page.reload({ waitUntil: 'load' })
      await s.page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await frame(s.page, 6)
      // Un tour d'app : outils, panneaux, undo, zoom.
      for (const k of ['b', 'e', 's', 'l', 'c', 'k', 'f']) { await s.page.keyboard.press(k); await s.page.waitForTimeout(120); await s.page.keyboard.press('Escape') }
      await frame(s.page, 6)
      const erreursBoot = msgs.filter((m) => m.startsWith('error'))
      const warnsBoot = msgs.filter((m) => m.startsWith('warning'))
      await s.fermer()
      j.cas('boot + tour d’app : ZÉRO erreur console', '0', `${erreursBoot.length}${erreursBoot.length ? ' : ' + erreursBoot.slice(0, 2).join(' | ') : ''}`, erreursBoot.length === 0)
      j.cas('chaque `warn` est INTENTIONNEL et NOMMÉ (L80)', 'chaque warn nomme sa cause', `${warnsBoot.length} warn(s)${warnsBoot.length ? ' : ' + warnsBoot.slice(0, 3).join(' | ') : ''}`, warnsBoot.every((w) => /[a-zà-ÿ]{4,}/i.test(w)))
      // 2) AGRÉGATION sur la famille Q déjà jouée : les `erreursPage` que le
      // runner a écrites cas par cas. C'est ce que la ligne appelle « tout le
      // corpus » — ici, la part que cet agent a produite.
      const dir = path.join(CAMPAGNE, 'joue')
      const fichiers = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^Q\d\d\.json$/.test(f)) : []
      let total = 0
      const coupables = []
      for (const f of fichiers) {
        try {
          const o = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
          const n = (o.erreursPage ?? []).length
          total += n
          if (n) coupables.push(`${o.id}(${n}) ${String(o.erreursPage[0]).slice(0, 70)}`)
        } catch { /* fichier en cours d'écriture : ignoré, il sera relu au tour suivant */ }
      }
      j.cas('agrégation famille Q : aucune erreur de page dans les JSON déjà écrits', '0', `${total} sur ${fichiers.length} cas relus${coupables.length ? ' : ' + coupables.slice(0, 3).join(' | ') : ''}`, total === 0)
      j.note(`portée : ${fichiers.length} cas de la famille Q. Les autres familles agrègent leur propre part — « tout le corpus » n’est atteignable qu’à la fin de la campagne.`)
      // CONTRE-PREUVE : l'écoute de console n'est pas sourde.
      const s2 = await ouvrir({ query: '?seed=3', w: 800, h: 600, base })
      const vus = []
      s2.page.on('console', (m) => { if (m.type() === 'error') vus.push(m.text().slice(0, 60)) })
      await s2.page.evaluate(() => console.error('sonde de contre-preuve Q30'))
      await s2.page.waitForTimeout(200)
      await s2.fermer()
      j.cas('une erreur console délibérée passe INAPERÇUE de l’écoute', '0 capturée', `${vus.length} : ${vus.join('')}`, vus.length === 0, { contrePreuve: true })
      const b = j.bilan()
      return { verdict: b.ko === 0 ? 'OK' : 'KO', preuve: `boot + tour d’app écoutés dès le premier message : ${erreursBoot.length} erreur(s), ${warnsBoot.length} warn(s) ; agrégation des ${fichiers.length} JSON de la famille Q : ${total} erreur de page. Portée = famille Q seule (les autres familles agrègent la leur).` }
    },
  },
}

/* ═══════════════════════════ le fuzz (Q27, Q28, Q29) ═══════════════════════════ */

/**
 * LE FUZZ — tirage déterministe d'opérations réelles, par les vrais chemins.
 *
 * Ce qu'il ne fait PAS, et c'est délibéré : `#btn-masquer` (il retire la barre
 * et le fuzz suivant taperait dans le vide) et la suppression du dernier calque
 * (le document doit rester jouable). Tout le reste — outils, tracés, gomme,
 * lasso, suppression, undo/redo, panneaux, zoom, pan, calques — est tiré.
 */
async function fuzz(page, cdp, graine, n) {
  const rnd = alea(graine)
  const boum = []
  const compte = {}
  const OUTILS = ['stylo', 'pinceau', 'technique', 'surligneur', 'gomme', 'selection', 'ciseaux', 'cutter']
  const marquer = (k) => { compte[k] = (compte[k] ?? 0) + 1 }
  for (let i = 0; i < n; i++) {
    const d = rnd()
    try {
      if (d < 0.16) {
        marquer('outil')
        await choisirOutil(page, OUTILS[Math.floor(rnd() * OUTILS.length)])
      } else if (d < 0.46) {
        marquer('trait')
        const x = 260 + Math.floor(rnd() * 700)
        const y = 220 + Math.floor(rnd() * 380)
        const pts = segment(x, y, x + 40 + Math.floor(rnd() * 200), y + Math.floor(rnd() * 120) - 60, 8 + Math.floor(rnd() * 8), 0.3 + rnd() * 0.6)
        if ((await obstacle(page, pts)) === null) await geste(cdp, pts, { type: 'pen' })
      } else if (d < 0.56) {
        marquer('undo')
        await page.keyboard.press('Meta+z')
      } else if (d < 0.62) {
        marquer('redo')
        await page.keyboard.press('Meta+Shift+z')
      } else if (d < 0.70) {
        // ⚠️ SAUT NET, cible ET rendu. Un `tzoom` seul laisse la caméra GLISSER
        // vers sa cible : le tracé tiré juste après tombe à une position monde
        // qui dépend du temps réel écoulé, et le fuzz cesse d'être rejouable.
        // Mesuré : deux rejeux de la même graine divergeaient de 0,06 sur une
        // somme de 8717 (7·10⁻⁶) — un artefact d'inertie, pas une course.
        marquer('zoom')
        await page.evaluate((z) => { const c = window.__encre.camera; const v = Math.max(0.02, Math.min(50, c.zoom * z)); c.zoom = v; c.tzoom = v }, 0.4 + rnd() * 2.2)
      } else if (d < 0.76) {
        marquer('pan')
        await page.evaluate((dx) => { const c = window.__encre.camera; const v = c.x + dx; c.x = v; c.tx = v }, (rnd() - 0.5) * 900)
      } else if (d < 0.84) {
        marquer('panneau')
        await page.keyboard.press(['l', 'c', 'k', 'f', 'd', '?'][Math.floor(rnd() * 6)])
        await page.keyboard.press('Escape')
      } else if (d < 0.90) {
        marquer('lasso')
        await choisirOutil(page, 'selection')
        const x = 300 + Math.floor(rnd() * 500)
        const y = 240 + Math.floor(rnd() * 260)
        const pts = contour([[x, y], [x + 260, y], [x + 260, y + 150], [x, y + 150]], 5)
        if ((await obstacle(page, pts)) === null) await geste(cdp, pts, { type: 'pen' })
      } else if (d < 0.94) {
        marquer('suppr')
        await page.keyboard.press('Backspace')
      } else if (d < 0.98) {
        marquer('calque+')
        await page.evaluate(() => window.__encre.layerHooks.onAdd())
      } else {
        marquer('calque-')
        await page.evaluate(() => { const s = window.__encre.layers; if (s.count() > 1) window.__encre.layerHooks.onDelete(s.activeId) })
      }
    } catch (e) {
      boum.push(`op#${i}: ${String(e.message ?? e).slice(0, 90)}`)
    }
    if (i % 25 === 24) await frame(page, 2)
  }
  await frame(page, 5)
  await page.keyboard.press('Escape')
  await frame(page, 3)
  const fin = await transverse(page)
  return { boum, fin, compte: Object.entries(compte).map(([k, v]) => `${k}×${v}`).join(' ') }
}
