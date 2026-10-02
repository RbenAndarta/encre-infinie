/**
 * BANC DU BRUSH STUDIO SANS PROSE (tranche UI-1, bloc 7 / P6, 02/10).
 *
 * Reda : « les pages qu'on a sont ridicules ». Le Studio portait ≈ 8 000 caractères
 * de prose d'ingénieur entre ses curseurs ; Procreate n'en porte AUCUN — un
 * libellé, une capsule de valeur, une piste, sous des en-têtes de groupe. La
 * tranche retire la prose SANS QU'UN RÉGLAGE PERDE SA FONCTION. Trois parties :
 *
 *  (S) STRUCTURE — sur cinq outils (Stylo, Fusain, Surligneur, Gomme, Aérographe
 *      `?labo=1`) et CHAQUE section visible : aucun nœud de texte affiché de plus
 *      de 80 caractères (la plus longue ligne utile — une lecture de matériel,
 *      « aucune inclinaison remontée (souris, doigt, ou stylet sans capteur) » —
 *      en fait 67 ; un paragraphe en fait 150 à 450) ; aucun `<p>` ; chaque
 *      curseur a son libellé ET sa valeur affichée ; en-têtes en casse normale
 *      (≥ 14 px) ; capsules sans chasse fixe ; les on/off sont des
 *      INTERRUPTEURS (`role="switch"`), les choix à deux options des SEGMENTÉS
 *      (`aria-pressed`). Rouge sur HEAD, vert patché. Les infobulles (`title`)
 *      ne comptent pas : ce sont elles qui reçoivent ce qui doit rester dit.
 *
 *  (F) FONCTION — pour CHAQUE contrôle du Studio, manipulé par un VRAI pointeur
 *      (clic CDP sur la piste, l'interrupteur, le segment, glisser dans la
 *      courbe) : la valeur du MODÈLE change (`tools.facets()`,
 *      `tools.instantane()`, `__encre.grain()`, `__encre.prediction()`,
 *      `__encre.pression()` — jamais le DOM), la valeur AFFICHÉE change avec
 *      elle, et la valeur du curseur égale celle du modèle. Puis, au pixel : un
 *      trait posé après réglage diffère d'un trait posé avant (taille, opacité,
 *      lissage, grain, pression), bien au-delà du bruit d'un même trait rejoué
 *      deux fois. Puis ⌘Z, fermeture/réouverture et rechargement conservent les
 *      réglages. Vert sur HEAD ET patché : c'est le TÉMOIN du banc — il prouve
 *      qu'on mesure la même chose des deux côtés.
 *
 *  (C) CLAVIER ET FOCUS — Tab parcourt tous les contrôles de la section, sans
 *      repasser deux fois, sans fermer le Studio, et en ressort (aucun piège) ;
 *      Espace bascule un interrupteur atteint au clavier ; une flèche règle un
 *      curseur focalisé ; Échap ferme le Studio depuis un curseur, un
 *      interrupteur et un segment.
 *
 * CONTRE-PREUVES : un paragraphe injecté dans la section DOIT faire tomber (S) ;
 * un même trait rejoué sans réglage NE DOIT PAS être déclaré différent (F) ; un
 * clic hors du curseur ne doit rien changer au modèle (F) ; Maj ne doit pas
 * fermer le Studio (C).
 *
 *     ENCRE_URL=http://localhost:5293 npm run banc:ui-studio
 *     BANC_SEUL=S,F,C …   (parties)
 */

import { frame, geste, jouer, ouvrir } from './harnais.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173'
const SEUL = process.env.BANC_SEUL?.split(',') ?? null
const joue = (k) => SEUL === null || SEUL.includes(k)
/** Borne d'un texte affiché, en caractères. Voir l'en-tête. */
const BORNE = 80

/* ─────────────────────────── outillage ─────────────────────────── */

const studioOuvert = (page) => page.evaluate(() => document.getElementById('studio').classList.contains('ouvert'))

async function ouvrirStudio(page) {
  for (let i = 0; i < 2 && !(await studioOuvert(page)); i++) {
    await page.click('#btn-modify')
    await page.waitForTimeout(200)
  }
  return studioOuvert(page)
}

/** Ferme par Échap (le geste de la main), et vérifie. */
async function fermerStudio(page) {
  if (!(await studioOuvert(page))) return true
  await page.keyboard.press('Escape')
  await page.waitForTimeout(150)
  return !(await studioOuvert(page))
}

/** Choisit la section par son libellé EXACT (le geste : `pointerdown`). */
async function section(page, nom) {
  const ok = await page.evaluate((nom) => {
    const b = [...document.querySelectorAll('#studio-sections button')].find((x) => x.textContent.trim() === nom)
    if (b === undefined || b.getBoundingClientRect().width === 0) return false
    const r = b.getBoundingClientRect()
    b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r.x + 4, clientY: r.y + 4 }))
    return true
  }, nom)
  await page.waitForTimeout(80)
  return ok
}

/** Sections visibles pour l'outil courant. */
const sectionsVisibles = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('#studio-sections button')].filter((b) => b.getBoundingClientRect().width > 0).map((b) => b.textContent.trim()),
  )

/** LE MODÈLE, à plat — lu là où il est APPLIQUÉ, jamais au DOM. */
const lireModele = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    const T = E.tools
    const f = T.facets()
    const p = T.instantane()
    const o = {
      outil: T.tool,
      size: f.size.value,
      opacity: f.opacity.value,
      streamline: f.streamline.value,
      pressure: f.pressure.value,
      taperDebut: f.taperMul.debut,
      taperFin: f.taperMul.fin,
      pointe: f.pointe.value,
      lie: f.taperLie,
      tip: f.tip,
      grain: f.grain.value,
      durete: f.durete.value,
      opaPression: f.opacite.pression.value,
      opaVitesse: f.opacite.vitesse.value,
      fonduDebut: f.opacite.fonduDebut.value,
      fonduFin: f.opacite.fonduFin.value,
      attenuation: f.opacite.attenuation.value,
      eraserMode: f.eraserMode,
      grainTaille: E.grain().taille,
      prediction: E.prediction().reglage.horizonMs,
    }
    if (p !== null) {
      o.courbe = JSON.stringify(p.courbe)
      o.dyn = p.dyn
      o.stab = p.stab[0]
      o.filtre = p.stab[1]
      o.expression = p.stab[2]
      o.tiltAmount = p.tilt?.[0]
      o.tiltSeuil = p.tilt?.[1]
      ;(p.couleur ?? []).forEach((v, i) => (o['cd' + i] = v))
    }
    const n = E.pression(16).noeuds
    o.noeudsGlobale = n.globale
    o.noeudsBrosse = n.brosse
    return o
  })

/** La rangée d'un réglage, par le texte EXACT d'un de ses libellés candidats
 * (HEAD et patché ne nomment pas les on/off pareil). Ramenée dans la vue. */
const rangee = (page, libelles) =>
  page.evaluate((libelles) => {
    const row = [...document.querySelectorAll('#studio-reglages .reglage')].find(
      (r) => libelles.includes(r.querySelector('label')?.textContent ?? '') && r.getBoundingClientRect().height > 0,
    )
    if (!row) return null
    const i = row.querySelector("input[type='range']")
    const bascule = row.querySelector('[role="switch"]') ?? (i ? null : row.querySelector('button'))
    const cible = i ?? bascule
    if (!cible) return null
    cible.scrollIntoView({ block: 'center' })
    const r = cible.getBoundingClientRect()
    const etat = bascule ? (bascule.hasAttribute('aria-checked') ? bascule.getAttribute('aria-checked') === 'true' : bascule.classList.contains('actif')) : null
    return {
      x: r.x, y: r.y, w: r.width, h: r.height,
      curseur: !!i, desactive: cible.disabled, v: i ? i.value : null, min: i ? +i.min : null, max: i ? +i.max : null,
      cap: row.querySelector('.valeur')?.textContent ?? null, etat,
    }
  }, libelles)

/** Un segment, par son texte exact, dans la section visible. */
const segment = (page, texte) =>
  page.evaluate((texte) => {
    const b = [...document.querySelectorAll('#studio-reglages button')].find((x) => x.textContent.trim() === texte && x.getBoundingClientRect().width > 0)
    if (!b) return null
    b.scrollIntoView({ block: 'center' })
    const r = b.getBoundingClientRect()
    const etat = b.hasAttribute('aria-pressed') ? b.getAttribute('aria-pressed') === 'true' : b.classList.contains('actif')
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, etat, desactive: b.disabled }
  }, texte)

/* ───────────────────── la structure d'une section ───────────────────── */

const auditer = (page) =>
  page.evaluate((BORNE) => {
    const host = document.getElementById('studio-reglages')
    const vu = (el) => {
      const r = el.getBoundingClientRect()
      return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'
    }
    const w = document.createTreeWalker(host, NodeFilter.SHOW_TEXT)
    const longs = []
    let total = 0
    let n
    while ((n = w.nextNode())) {
      const t = n.textContent.replace(/\s+/g, ' ').trim()
      if (t === '' || !vu(n.parentElement)) continue
      total += t.length
      if (t.length > BORNE) longs.push(`${t.slice(0, 50)}…(${t.length})`)
    }
    const paragraphes = [...host.querySelectorAll('p')].filter(vu).length
    const curseurs = [...host.querySelectorAll("input[type='range']")].filter(vu)
    const sansLibelle = curseurs.filter((i) => {
      const row = i.closest('.reglage')
      return !(row?.querySelector('label')?.textContent.trim()) || !(row?.querySelector('.valeur')?.textContent.trim())
    }).length
    const h3 = [...host.querySelectorAll('h3')].filter(vu)
    const crient = h3.filter((h) => {
      const cs = getComputedStyle(h)
      return cs.textTransform === 'uppercase' || parseFloat(cs.fontSize) < 14
    }).length
    const caps = [...host.querySelectorAll('.valeur')].filter(vu)
    const capsMono = caps.filter((c) => /mono|menlo|courier/i.test(getComputedStyle(c).fontFamily)).length
    const interrupteurs = [...host.querySelectorAll('[role="switch"][aria-checked]')].filter(vu).length
    const segments = [...host.querySelectorAll('[role="group"] button[aria-pressed]')].filter(vu).length
    return { total, longs, paragraphes, curseurs: curseurs.length, sansLibelle, h3: h3.length, crient, caps: caps.length, capsMono, interrupteurs, segments }
  }, BORNE)

/** Interrupteurs et segmentés ATTENDUS par section (le patché les a, HEAD non). */
const ATTENDUS = {
  'Apple Pencil': { interrupteurs: 1, segments: 2 },
  Effilage: { interrupteurs: 1, segments: 0 },
  Forme: { interrupteurs: 0, segments: 2 },
  Gomme: { interrupteurs: 0, segments: 2 },
}

/* ─────────────────────────── le pixel ─────────────────────────── */

/** Le geste d'essai : une ligne qui ondule ET tremble (le lissage doit avoir de
 * quoi lisser), à pression montante (la pression doit avoir de quoi piloter). */
function gesteEssai() {
  const pts = []
  for (let i = 0; i <= 60; i++) {
    const u = i / 60
    pts.push([330 + 560 * u, 430 + 40 * Math.sin(u * Math.PI * 3) + (i % 2 ? 5 : -5), 0.12 + 0.88 * u])
  }
  return pts
}

/** Échantillon de l'image EXPORTÉE (le chemin du bouton d'export) sur la bande du geste. */
const signature = (page) =>
  page.evaluate(async () => {
    const E = window.__encre
    const b = await E.exporter({ cadre: 'vue', telecharger: false })
    if (!b.ok) return null
    const out = []
    for (let y = 360; y < 500; y += 2) for (let x = 300; x < 920; x += 2) {
      const p = E.exportPixel(x, y)
      out.push(p === null ? 0 : p[0], p === null ? 0 : p[1], p === null ? 0 : p[2])
    }
    return out
  })

/** Nombre d'échantillons qui diffèrent de plus de 10 sur un canal. */
function ecart(a, b) {
  if (a === null || b === null || a.length !== b.length) return -1
  let n = 0
  for (let k = 0; k < a.length; k += 3) {
    if (Math.abs(a[k] - b[k]) > 10 || Math.abs(a[k + 1] - b[k + 1]) > 10 || Math.abs(a[k + 2] - b[k + 2]) > 10) n++
  }
  return n
}

/** Pose le geste d'essai, mesure, annule. Studio FERMÉ (le trait va au canvas). */
async function tracerEtMesurer(page, cdp) {
  await geste(cdp, gesteEssai(), { type: 'pen' })
  await frame(page, 4)
  // Fondu de naissance : des millisecondes RÉELLES (leçon n°41).
  await page.waitForTimeout(400)
  const sig = await signature(page)
  await page.evaluate(() => window.__encre.history.undo())
  await frame(page, 3)
  return sig
}

/* ─────────────────────────── le jeu ─────────────────────────── */

await jouer('Brush Studio sans prose (UI-1)', async (j) => {
  /* ══════════════ (S) STRUCTURE ══════════════ */
  if (joue('S')) {
    const OUTILS = [
      { nom: 'Stylo', query: '?seed=1', brosse: 'pen' },
      { nom: 'Fusain', query: '?seed=1', brosse: 'fusain' },
      { nom: 'Surligneur', query: '?seed=1', brosse: 'highlight' },
      { nom: 'Gomme', query: '?seed=1', gomme: true },
      { nom: 'Aérographe', query: '?seed=1&labo=1', brosse: 'aerographe' },
    ]
    let totalProse = 0
    for (const O of OUTILS) {
      const { page, fermer } = await ouvrir({ query: O.query, w: 1320, h: 840, base: BASE })
      try {
        if (O.gomme) await page.click('#btn-gomme')
        else await page.evaluate((b) => window.__encre.tools.choisirBrosse(b), O.brosse)
        await page.waitForTimeout(150)
        const ouvert = await ouvrirStudio(page)
        j.cas(`(S) ${O.nom} : le Studio s'ouvre`, 'ouvert', ouvert, ouvert)
        if (!ouvert) continue
        for (const s of await sectionsVisibles(page)) {
          await section(page, s)
          const a = await auditer(page)
          totalProse += a.total
          j.cas(`(S) ${O.nom} › ${s} : aucun texte affiché > ${BORNE} car., aucun <p>`, '0 · 0',
            `${a.longs.length} · ${a.paragraphes}${a.longs.length ? ' — ' + a.longs.slice(0, 2).join(' | ') : ''}`,
            a.longs.length === 0 && a.paragraphes === 0)
          j.cas(`(S) ${O.nom} › ${s} : chaque curseur a son libellé ET sa valeur`, '0 sans', `${a.sansLibelle} sans / ${a.curseurs}`, a.sansLibelle === 0)
          j.cas(`(S) ${O.nom} › ${s} : en-têtes en casse normale ≥ 14 px, capsules sans chasse fixe`, '0 · 0',
            `${a.crient}/${a.h3} en-têtes · ${a.capsMono}/${a.caps} capsules`, a.crient === 0 && a.capsMono === 0 && a.h3 > 0)
          const att = ATTENDUS[s]
          if (att) {
            j.cas(`(S) ${O.nom} › ${s} : on/off en interrupteurs, choix à deux en segmentés`,
              `${att.interrupteurs} interrupteur(s) · ≥ ${att.segments} segments`, `${a.interrupteurs} · ${a.segments}`,
              a.interrupteurs >= att.interrupteurs && a.segments >= att.segments && (att.interrupteurs === 0 || a.interrupteurs > 0))
          }
        }
        // CONTRE-PREUVE : un paragraphe injecté doit faire tomber la mesure.
        if (O.nom === 'Stylo') {
          await section(page, 'Propriétés')
          await page.evaluate(() => {
            const p = document.createElement('p')
            p.id = 'banc-paragraphe'
            p.textContent = 'Un paragraphe d’ingénieur injecté par le banc pour prouver que la mesure sait encore dire non : il dépasse largement la borne.'
            document.querySelector('#studio-reglages > div:not([style*="none"])').appendChild(p)
          })
          const a = await auditer(page)
          j.cas('(S) contre-preuve : un paragraphe injecté est vu', 'aucun texte long', `${a.longs.length} long(s), ${a.paragraphes} <p>`,
            a.longs.length === 0 && a.paragraphes === 0, { contrePreuve: true })
          await page.evaluate(() => document.getElementById('banc-paragraphe')?.remove())
        }
      } finally {
        await fermer()
      }
    }
    j.note(`(S) texte affiché dans la colonne des réglages, toutes sections et outils confondus : ${totalProse} caractères`)
  }

  /* ══════════════ (F) FONCTION ══════════════ */
  if (joue('F')) {
    /** Les curseurs, dans un ORDRE qui lève leurs gardes (le seuil exige une
     * inclinaison, l'expression un filtre). `k` = la clé du modèle. */
    const CURSEURS_STYLO = [
      ['Propriétés', 'Taille', 'size'],
      ['Apple Pencil', 'Inclinaison → taille', 'tiltAmount'],
      ['Apple Pencil', 'Seuil', 'tiltSeuil'],
      ['Stabilisation', 'Lissage', 'streamline'],
      ['Stabilisation', 'Filtre de mouvement', 'filtre'],
      ['Stabilisation', 'Expression', 'expression'],
      ['Stabilisation', 'Stabilisation', 'stab'],
      ['Stabilisation', 'Prédiction', 'prediction'],
      ['Effilage', 'Fuseau de début', 'taperDebut'],
      ['Effilage', 'Fuseau de fin', 'taperFin'],
      ['Effilage', 'Pointe', 'pointe'],
      ['Grain', 'Intensité', 'grain'],
      // ROUGE CONNU, PRÉEXISTANT (HEAD comme patché) : la capsule de la taille
      // du motif ne suit pas le curseur — `setGrainTaille` va à l'hôte et ne
      // repasse pas par `refresh`. Signalé, NON corrigé ici (protocole §1 : un
      // second bug = un second diff).
      ['Grain', 'Taille du motif', 'grainTaille', 'capsule du grain (préexistant)'],
      ['Dynamique', 'Vitesse → taille', 'dyn'],
      ['Dynamique de couleur', 'Teinte', 'cd0'],
      ['Dynamique de couleur', 'Saturation', 'cd1'],
      ['Dynamique de couleur', 'Clarté', 'cd2'],
      ['Dynamique de couleur', 'Obscurité', 'cd3'],
      ['Dynamique de couleur', 'Secondaire', 'cd4'],
      ['Dynamique de couleur', 'Pression → secondaire', 'cd5'],
      // En DERNIER : une opacité < 100 % grise le grain (encre opaque seulement).
      ['Propriétés', 'Opacité', 'opacity'],
    ]
    const CURSEURS_DOUX = [
      ['Apple Pencil', 'Pression → opacité', 'opaPression'],
      ['Effilage', 'Fondu de début', 'fonduDebut'],
      ['Effilage', 'Fondu de fin', 'fonduFin'],
      ['Effilage', 'Atténuation', 'attenuation'],
      ['Dynamique', 'Vitesse → opacité', 'opaVitesse'],
      ['Forme', 'Dureté', 'durete'],
    ]

    /** UN curseur, au vrai pointeur : un clic sur la piste, du côté opposé au bouton. */
    async function testerCurseur(page, [s, l, k, dette], quoi) {
      if (!(await section(page, s))) return j.cas(`(F) ${quoi} ${s} › ${l}`, 'section présente', 'ABSENTE', false)
      const r0 = await rangee(page, [l])
      if (r0 === null || !r0.curseur) return j.cas(`(F) ${quoi} ${s} › ${l}`, 'curseur présent', 'ABSENT', false)
      const m0 = await lireModele(page)
      const pos = (Number(r0.v) - r0.min) / (r0.max - r0.min)
      const frac = pos > 0.5 ? 0.15 : 0.85
      await page.mouse.click(r0.x + 8 + (r0.w - 16) * frac, r0.y + r0.h / 2)
      await frame(page, 1)
      const m1 = await lireModele(page)
      const r1 = await rangee(page, [l])
      const ok = !r0.desactive && m1[k] !== m0[k] && r1.v !== r0.v && r1.cap !== r0.cap && Math.abs(Number(r1.v) - m1[k]) < 1e-6
      j.cas(`(F) ${quoi} ${s} › ${l} : le clic règle le modèle et la capsule`, 'modèle ≠, capsule ≠, curseur = modèle',
        `${k} ${m0[k]} → ${m1[k]} · capsule « ${r0.cap} » → « ${r1.cap} » · curseur ${r1.v}${r0.desactive ? ' (DÉSACTIVÉ)' : ''}`, ok,
        dette ? { dette } : {})
    }

    /** UN on/off, au vrai pointeur : deux clics, l'aller et le retour. */
    async function testerBascule(page, s, libelles, k) {
      await section(page, s)
      const r0 = await rangee(page, libelles)
      if (r0 === null || r0.curseur) return j.cas(`(F) ${s} › ${libelles[0]}`, 'bascule présente', 'ABSENTE', false)
      const m0 = await lireModele(page)
      await page.mouse.click(r0.x + r0.w / 2, r0.y + r0.h / 2)
      await frame(page, 1)
      const m1 = await lireModele(page)
      const r1 = await rangee(page, libelles)
      await page.mouse.click(r1.x + r1.w / 2, r1.y + r1.h / 2)
      await frame(page, 1)
      const m2 = await lireModele(page)
      const r2 = await rangee(page, libelles)
      const ok = m1[k] === !m0[k] && r1.etat === m1[k] && m2[k] === m0[k] && r2.etat === m2[k] && r0.etat === m0[k]
      j.cas(`(F) ${s} › ${libelles[0]} : chaque clic bascule le modèle et l'indicateur`, 'aller, retour, indicateur = modèle',
        `${k} ${m0[k]} → ${m1[k]} → ${m2[k]} · indicateur ${r0.etat} → ${r1.etat} → ${r2.etat}`, ok)
    }

    /** UN segmenté : chaque option, au vrai pointeur. */
    async function testerSegments(page, s, options, k) {
      await section(page, s)
      const lus = []
      let ok = true
      for (const [texte, attendu] of options) {
        const b = await segment(page, texte)
        if (b === null) { ok = false; lus.push(`${texte} ABSENT`); continue }
        await page.mouse.click(b.x, b.y)
        await frame(page, 1)
        const m = await lireModele(page)
        const apres = await segment(page, texte)
        const autres = await Promise.all(options.filter(([t]) => t !== texte).map(([t]) => segment(page, t)))
        const bon = m[k] === attendu && apres.etat === true && autres.every((x) => x !== null && x.etat === false)
        if (!bon) ok = false
        lus.push(`${texte} → ${m[k]} (${apres.etat ? 'allumé' : 'éteint'})`)
      }
      j.cas(`(F) ${s} › ${options.map(([t]) => t).join(' | ')} : chaque segment règle le modèle et s'allume seul`, options.map(([t, v]) => `${t}=${v}`).join(', '), lus.join(' · '), ok)
    }

    /** Glisse une poignée de la courbe (des respirations : sans elles, les
     * mouvements CDP se perdent — banc:vignettes). */
    async function glisserCourbe(page, cdp) {
      const b = await page.evaluate(() => {
        const c = document.querySelector('canvas.courbe-pression')
        if (!c) return null
        c.scrollIntoView({ block: 'center' })
        const r = c.getBoundingClientRect()
        return r.width < 20 ? null : { x: r.x, y: r.y, w: r.width, h: r.height }
      })
      if (b === null) return false
      const cx = b.x + b.w * 0.5
      const cy = b.y + b.h * 0.5
      await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: cx, y: cy, button: 'left', clickCount: 1, buttons: 1 })
      await page.waitForTimeout(60)
      for (let i = 1; i <= 8; i++) {
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cx, y: cy - (b.h * 0.3 * i) / 8, button: 'left', buttons: 1 })
        await page.waitForTimeout(25)
      }
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: cx, y: cy - b.h * 0.3, button: 'left', clickCount: 1, buttons: 0 })
      await page.waitForTimeout(150)
      return true
    }

    // ——— Stylo : tous les curseurs, les deux on/off, l'embout, la courbe ———
    {
      const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: 1320, h: 840, base: BASE })
      try {
        await page.evaluate(() => window.__encre.tools.choisirBrosse('pen'))
        j.cas('(F) le Studio s’ouvre sur le Stylo', 'ouvert', await ouvrirStudio(page), await studioOuvert(page))

        // CONTRE-PREUVE : un clic sur le LIBELLÉ du curseur Taille ne règle rien.
        await section(page, 'Propriétés')
        {
          const m0 = await lireModele(page)
          const lab = await page.evaluate(() => {
            const l = [...document.querySelectorAll('#studio-reglages .reglage label')].find((x) => x.textContent === 'Taille' && x.getBoundingClientRect().width > 0)
            const r = l.getBoundingClientRect()
            return { x: r.x + 4, y: r.y + r.height / 2 }
          })
          await page.mouse.click(lab.x, lab.y)
          await frame(page, 1)
          const m1 = await lireModele(page)
          j.cas('(F) contre-preuve : un clic à côté de la piste change la taille', 'inchangée', `${m0.size} → ${m1.size}`, m1.size !== m0.size, { contrePreuve: true })
        }

        for (const c of CURSEURS_STYLO) await testerCurseur(page, c, 'Stylo ›')
        await testerBascule(page, 'Apple Pencil', ['Pression → épaisseur', 'Pression'], 'pressure')
        await testerBascule(page, 'Effilage', ['Lier les deux bouts', 'Lier'], 'lie')
        await testerSegments(page, 'Forme', [['Rectangulaire', 'flat'], ['Rond', 'round']], 'tip')

        // ——— la courbe : portée « Toutes » (globale), glisser, Réinitialiser ; puis « Cette brosse » ———
        await section(page, 'Apple Pencil')
        await testerSegments(page, 'Apple Pencil', [['Toutes', undefined], ['Cette brosse', undefined]], '__aucun')
        for (const [portee, cle] of [['Toutes', 'noeudsGlobale'], ['Cette brosse', 'noeudsBrosse']]) {
          const b = await segment(page, portee)
          await page.mouse.click(b.x, b.y)
          await frame(page, 1)
          const m0 = await lireModele(page)
          const glisse = await glisserCourbe(page, cdp)
          const m1 = await lireModele(page)
          const reset = await page.evaluate(() => {
            const x = [...document.querySelectorAll('#studio-reglages button')].find((e) => e.textContent.trim() === 'Réinitialiser' && e.getBoundingClientRect().width > 0)
            if (!x || x.disabled) return null
            x.scrollIntoView({ block: 'center' })
            const r = x.getBoundingClientRect()
            return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
          })
          if (reset !== null) await page.mouse.click(reset.x, reset.y)
          await frame(page, 1)
          const m2 = await lireModele(page)
          j.cas(`(F) courbe, portée « ${portee} » : glisser ajoute une poignée, Réinitialiser revient à la diagonale`, '2 → 3 → 2',
            `${glisse ? '' : 'GLISSER IMPOSSIBLE · '}${m0[cle]} → ${m1[cle]} → ${m2[cle]}${reset === null ? ' (Réinitialiser grisé)' : ''}`,
            glisse && m0[cle] === 2 && m1[cle] === 3 && m2[cle] === 2)
        }

        // ——— ⌘Z, fermeture, réouverture conservent les réglages ———
        await page.evaluate(() => window.__encre.tools.choisirBrosse('pen'))
        await ouvrirStudio(page)
        await section(page, 'Propriétés')
        const rT = await rangee(page, ['Taille'])
        await page.mouse.click(rT.x + 8 + (rT.w - 16) * 0.6, rT.y + rT.h / 2)
        await frame(page, 1)
        const regle = await lireModele(page)
        await fermerStudio(page)
        await geste(cdp, gesteEssai(), { type: 'pen' })
        await frame(page, 3)
        const traitsAvant = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
        await page.keyboard.press('Meta+z')
        await frame(page, 3)
        const traitsApres = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
        const apresZ = await lireModele(page)
        await ouvrirStudio(page)
        await section(page, 'Propriétés')
        const capRouverte = (await rangee(page, ['Taille'])).cap
        await fermerStudio(page)
        await ouvrirStudio(page)
        await section(page, 'Propriétés')
        const rRouverte = await rangee(page, ['Taille'])
        const memeModele = JSON.stringify({ ...regle }) === JSON.stringify({ ...apresZ })
        j.cas('(F) ⌘Z annule le trait, PAS les réglages ; la réouverture montre la valeur réglée', 'trait −1 · modèle identique · capsule = valeur',
          `traits ${traitsAvant} → ${traitsApres} · modèle ${memeModele ? 'identique' : 'CHANGÉ'} · taille ${regle.size} · capsule « ${capRouverte} » puis « ${rRouverte.cap} » · curseur ${rRouverte.v}`,
          traitsApres === traitsAvant - 1 && memeModele && Number(rRouverte.v) === regle.size && capRouverte === rRouverte.cap)

        // ——— rechargement : ce qui était persisté l'est toujours ———
        await fermerStudio(page)
        const avantF5 = await lireModele(page)
        await page.reload({ waitUntil: 'load' })
        await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
        await frame(page, 2)
        await page.evaluate(() => window.__encre.tools.choisirBrosse('pen'))
        const apresF5 = await lireModele(page)
        // Le grain (taille) est un réglage de DOCUMENT : sous `?seed`, le document
        // ne se persiste pas — comme avant la tranche.
        const differents = Object.keys(avantF5).filter((k) => k !== 'grainTaille' && JSON.stringify(avantF5[k]) !== JSON.stringify(apresF5[k]))
        j.cas('(F) rechargement : tous les réglages de la brosse et les globaux reviennent', 'aucun écart (hors taille du grain, réglage de document)',
          differents.length === 0 ? 'aucun' : differents.map((k) => `${k} ${JSON.stringify(avantF5[k])} → ${JSON.stringify(apresF5[k])}`).join(' · '), differents.length === 0)

        j.cas('(F) aucune erreur de page', '0', erreurs.length ? erreurs.slice(0, 2).join(' | ') : 0, erreurs.length === 0)
      } finally {
        await fermer()
      }
    }

    // ——— au pixel : un trait après réglage diffère d'un trait avant ———
    // Page NEUVE (contexte neuf = réglages d'usine) : la dynamique de couleur,
    // la vitesse et la stabilisation réglées plus haut rendraient chaque trait
    // différent du précédent (couleur tirée au hasard, geste horodaté), et le
    // bruit d'un même trait rejoué noierait l'effet mesuré.
    {
      const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: 1320, h: 840, base: BASE })
      try {
        const PIXEL = [
          ['Propriétés', 'Taille', 'pen'],
          ['Stabilisation', 'Lissage', 'pen'],
          ['Apple Pencil', ['Pression → épaisseur', 'Pression'], 'pen'],
          ['Propriétés', 'Opacité', 'pen'],
          ['Grain', 'Intensité', 'fusain'],
        ]
        for (const [s, l, brosse] of PIXEL) {
          await fermerStudio(page)
          await page.evaluate((b) => window.__encre.tools.choisirBrosse(b), brosse)
          await frame(page, 2)
          const a = await tracerEtMesurer(page, cdp)
          const a2 = await tracerEtMesurer(page, cdp)
          await ouvrirStudio(page)
          await section(page, s)
          const libs = Array.isArray(l) ? l : [l]
          const r = await rangee(page, libs)
          if (r === null) {
            j.cas(`(F) au pixel, ${brosse} › ${libs[0]}`, 'réglage présent', 'ABSENT', false)
            continue
          }
          if (r.curseur) {
            const pos = (Number(r.v) - r.min) / (r.max - r.min)
            await page.mouse.click(r.x + 8 + (r.w - 16) * (pos > 0.5 ? 0.15 : 0.95), r.y + r.h / 2)
          } else await page.mouse.click(r.x + r.w / 2, r.y + r.h / 2)
          await frame(page, 1)
          const fermeOk = await fermerStudio(page)
          const b = await tracerEtMesurer(page, cdp)
          const bruit = ecart(a, a2)
          const d = ecart(a, b)
          const seuil = Math.max(40, 3 * bruit)
          j.cas(`(F) au pixel, ${brosse} › ${libs[0]} : le trait d'après réglage diffère du trait d'avant`, `> ${seuil} échantillons (bruit ${bruit})`,
            `${d}${fermeOk ? '' : ' (STUDIO NON FERMÉ)'}`, fermeOk && bruit >= 0 && d > seuil)
          if (libs[0] === 'Taille') {
            // CONTRE-PREUVE : le même trait rejoué sans réglage n'est pas « différent ».
            j.cas('(F) contre-preuve : le même trait rejoué sans réglage est déclaré différent', `≤ ${seuil}`, `${bruit}`, bruit > seuil, { contrePreuve: true })
          }
        }
        j.cas('(F) pixel : aucune erreur de page', '0', erreurs.length ? erreurs.slice(0, 2).join(' | ') : 0, erreurs.length === 0)
      } finally {
        await fermer()
      }
    }

    // ——— Gomme : Pixel | Trait ———
    {
      const { page, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: 1320, h: 840, base: BASE })
      try {
        await page.click('#btn-gomme')
        await page.waitForTimeout(150)
        await ouvrirStudio(page)
        await testerSegments(page, 'Gomme', [['Trait', 'stroke'], ['Pixel', 'pixel']], 'eraserMode')
        j.cas('(F) gomme : aucune erreur de page', '0', erreurs.length ? erreurs.slice(0, 2).join(' | ') : 0, erreurs.length === 0)
      } finally {
        await fermer()
      }
    }

    // ——— Aérographe (`?labo=1`) : les curseurs du trait doux ———
    {
      const { page, erreurs, fermer } = await ouvrir({ query: '?seed=1&labo=1', w: 1320, h: 840, base: BASE })
      try {
        const ok = await page.evaluate(() => window.__encre.tools.choisirBrosse('aerographe'))
        j.cas('(F) l’Aérographe se choisit sous ?labo=1', 'vrai', ok, ok)
        await ouvrirStudio(page)
        for (const c of CURSEURS_DOUX) await testerCurseur(page, c, 'Aérographe ›')
        j.cas('(F) aérographe : aucune erreur de page', '0', erreurs.length ? erreurs.slice(0, 2).join(' | ') : 0, erreurs.length === 0)
      } finally {
        await fermer()
      }
    }
  }

  /* ══════════════ (C) CLAVIER ET FOCUS ══════════════ */
  if (joue('C')) {
    const { page, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: 1320, h: 840, base: BASE })
    try {
      await page.evaluate(() => window.__encre.tools.choisirBrosse('pen'))
      await ouvrirStudio(page)
      await section(page, 'Apple Pencil')
      // Une inclinaison armée, pour que le Seuil soit vivant (donc focalisable).
      await page.evaluate(() => {
        const i = [...document.querySelectorAll('#studio-reglages input[type=range]')].find((x) => x.getAttribute('aria-label') === 'Inclinaison → taille' || x.title.startsWith('0 % : aucun effet. 100 % : le trait triple'))
        i.value = '0.5'
        i.dispatchEvent(new Event('input', { bubbles: true }))
        i.dispatchEvent(new Event('change', { bubbles: true }))
      })
      await frame(page, 1)
      const attendus = await page.evaluate(() => {
        const vu = (el) => el.getBoundingClientRect().width > 0
        return [...document.querySelectorAll('#studio-reglages input, #studio-reglages button')]
          .filter((e) => vu(e) && !e.disabled)
          .map((e) => (e.getAttribute('aria-label') ?? e.textContent.trim()) || e.title)
      })
      // On part de la croix (premier contrôle du Studio dans l'ordre du DOM).
      await page.evaluate(() => document.getElementById('studio-fermer').focus())
      const parcours = []
      let sorti = false
      let ferme = false
      for (let i = 0; i < 80; i++) {
        await page.keyboard.press('Tab')
        const f = await page.evaluate(() => {
          const a = document.activeElement
          const dedans = a !== null && document.getElementById('studio').contains(a)
          const reglage = a !== null && document.getElementById('studio-reglages').contains(a)
          return { dedans, reglage, nom: a ? (a.getAttribute('aria-label') ?? a.textContent.trim()) || a.title || a.tagName : null, ouvert: document.getElementById('studio').classList.contains('ouvert') }
        })
        if (!f.ouvert) { ferme = true; break }
        if (!f.dedans) { sorti = true; break }
        parcours.push(f)
      }
      const noms = parcours.map((p) => p.nom)
      const doublons = noms.filter((n, i) => noms.indexOf(n) !== i)
      const vusReglages = parcours.filter((p) => p.reglage).map((p) => p.nom)
      const manquants = attendus.filter((n) => !vusReglages.includes(n))
      j.cas('(C) Tab parcourt TOUS les contrôles de la section, une fois chacun, sans fermer le Studio, puis en ressort',
        `${attendus.length} contrôles · 0 doublon · sortie`, `${vusReglages.length} atteints · manquants [${manquants.join(', ')}] · doublons [${doublons.join(', ')}] · ${ferme ? 'STUDIO FERMÉ' : sorti ? 'sorti' : 'PIÉGÉ (80 Tab)'}`,
        manquants.length === 0 && doublons.length === 0 && sorti && !ferme)

      // Espace sur l'interrupteur atteint au clavier.
      await page.evaluate(() => document.getElementById('studio-fermer').focus())
      let surBascule = false
      for (let i = 0; i < 30 && !surBascule; i++) {
        await page.keyboard.press('Tab')
        surBascule = await page.evaluate(() => {
          const a = document.activeElement
          return a !== null && document.getElementById('studio-reglages').contains(a) && (a.getAttribute('role') === 'switch' || a.textContent.trim() === 'Pression → épaisseur')
        })
      }
      const p0 = (await lireModele(page)).pressure
      await page.keyboard.press(' ')
      await frame(page, 1)
      const p1 = (await lireModele(page)).pressure
      await page.keyboard.press(' ')
      await frame(page, 1)
      const p2 = (await lireModele(page)).pressure
      j.cas('(C) Espace bascule l’interrupteur « Pression → épaisseur » atteint au Tab', 'aller, retour', `${surBascule ? '' : 'NON ATTEINT · '}${p0} → ${p1} → ${p2}`, surBascule && p1 === !p0 && p2 === p0)

      // Une flèche sur un curseur focalisé.
      for (let i = 0; i < 10; i++) {
        await page.keyboard.press('Tab')
        if (await page.evaluate(() => document.activeElement?.getAttribute('type') === 'range')) break
      }
      const nomCurseur = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.title)
      const t0 = await lireModele(page)
      await page.keyboard.press('ArrowRight')
      await frame(page, 1)
      const t1 = await lireModele(page)
      const bouge = Object.keys(t0).filter((k) => JSON.stringify(t0[k]) !== JSON.stringify(t1[k]))
      j.cas('(C) une flèche règle le curseur focalisé', 'une valeur du modèle bouge', `${nomCurseur} : [${bouge.join(', ')}]`, bouge.length > 0)

      // CONTRE-PREUVE : Maj ne ferme pas le Studio.
      await page.keyboard.press('Shift')
      await page.waitForTimeout(80)
      j.cas('(C) contre-preuve : Maj ferme le Studio', 'reste ouvert', (await studioOuvert(page)) ? 'ouvert' : 'fermé', !(await studioOuvert(page)), { contrePreuve: true })

      // Échap depuis un curseur, un interrupteur, un segment.
      for (const quoi of ['un curseur', 'un interrupteur', 'un segment']) {
        await ouvrirStudio(page)
        await section(page, 'Apple Pencil')
        await page.evaluate(() => document.getElementById('studio-fermer').focus())
        let atteint = false
        for (let i = 0; i < 30 && !atteint; i++) {
          await page.keyboard.press('Tab')
          atteint = await page.evaluate((quoi) => {
            const a = document.activeElement
            if (a === null || !document.getElementById('studio-reglages').contains(a)) return false
            if (quoi === 'un curseur') return a.getAttribute('type') === 'range'
            if (quoi === 'un interrupteur') return a.getAttribute('role') === 'switch' || a.textContent.trim() === 'Pression → épaisseur'
            return a.textContent.trim() === 'Toutes'
          }, quoi)
        }
        await page.keyboard.press('Escape')
        await page.waitForTimeout(120)
        const ouvert = await studioOuvert(page)
        j.cas(`(C) Échap ferme le Studio depuis ${quoi}`, 'fermé', `${atteint ? '' : 'NON ATTEINT · '}${ouvert ? 'OUVERT' : 'fermé'}`, atteint && !ouvert)
      }
      j.cas('(C) aucune erreur de page', '0', erreurs.length ? erreurs.slice(0, 2).join(' | ') : 0, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
})
