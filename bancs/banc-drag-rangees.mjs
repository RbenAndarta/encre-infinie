/**
 * BANC DU GLISSER DE RANGÉES — le fantôme reste SOUS LA POINTE, y compris dans
 * un panneau qui DÉFILE.
 *
 * ⚠️ CE QU'IL MESURE, ET OÙ IL LE LIT. L'oracle est la GÉOMÉTRIE DU DOM
 * (`getBoundingClientRect`, coordonnées de viewport, la même unité que le
 * `clientY` d'un événement de pointeur) : à chaque étape du geste, le haut du
 * fantôme doit valoir `pointeurY − grabDY`, où `grabDY` est la distance
 * pointe↔haut de la rangée relevée AU POINTERDOWN — c'est la définition même de
 * « ça suit la main ». Aucune lecture de pixels : le défaut est un décalage de
 * mise en page, et un comparateur d'image dirait « il y a de l'encre partout »
 * sans dire OÙ (leçon n°132 : un delta ne distingue pas deux positions d'un
 * même motif). Le SECOND oracle, celui de la destination, se lit au contraire
 * dans le DOCUMENT (`__encre.reperes()`) et non dans la liste rendue — « où la
 * rangée a atterri » est un fait du modèle (leçon n°48) ; la liste est
 * confrontée à lui dans un cas à part.
 *
 * LE DÉFAUT QU'IL ÉPINGLE (signalé par Reda, panneau des repères ouvert sur une
 * quinzaine de lignes). `rowdrag.ts` place le fantôme en `position: absolute`
 * DANS le panneau et écrit `top = clientY − grabDY − panelRect.top`. Or le
 * panneau des repères est LUI-MÊME la boîte de défilement
 * (`#reperes { max-height: 70vh; overflow: auto }`) : le `top` d'un enfant
 * absolu s'y compte depuis le haut du CONTENU, pas depuis le haut de la partie
 * visible. Le fantôme est donc dessiné `scrollTop` px TROP HAUT — collé en
 * haut de la liste, superposé à la première rangée visible, pendant que
 * l'espace de dépôt (mesuré, lui, en coordonnées de viewport) reste juste :
 * l'élément traîné semble être à deux endroits et la destination à un
 * troisième. Les panneaux Calques et Palettes ne le montraient pas — leur
 * défilement est délégué à la LISTE, jamais au panneau, donc leur `scrollTop`
 * de panneau est nul par construction.
 *
 * LA GARDE DE PRÉMISSE QUI PORTE TOUT (leçon n°101, n°126). Sans elle, ce banc
 * mesurerait un panneau qui ne défile pas — c'est-à-dire exactement le régime
 * où le code fautif est juste — et il serait VERT sur un chemin jamais
 * emprunté. Elle exige donc, sur la scène construite : le panneau OUVERT, son
 * contenu plus haut que sa boîte, et un `scrollTop` STRICTEMENT positif obtenu
 * à la MOLETTE (le geste réel : `nav.ts` laisse le défilement natif dès que la
 * cible n'est pas la surface de dessin). Toute prémisse fausse est un cas KO
 * NOMMÉ, jamais un banc silencieux.
 *
 * LA CONTRE-PREUVE D'INSTRUMENT. Le fantôme est déplacé de force de 30 px en
 * fin de geste : l'oracle DOIT tomber. Sans elle, « écart ≤ tolérance » pourrait
 * être vrai parce que la mesure ne regarde rien (leçon n°132).
 */

import { frame, jouer, ouvrir } from './harnais.mjs'

/* ─────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────── */

/** `?seed=N` avec N ≥ 1 COUPE la persistance (main.ts) : sans lui le banc
 * écrirait des repères dans le document de Reda. Ne jamais « simplifier ». */
const SEMIS = '?seed=1'
const W = 1280
const H = 800

/**
 * TOLÉRANCE, en px de viewport. 1,5 et pas 0 : le `top` d'un enfant absolu se
 * compte depuis la PADDING box du panneau, donc son liseré (`#reperes`,
 * `border: 1px`) s'ajoute au placement — un décalage CONSTANT d'un pixel, hérité
 * du glisser des calques (3D (B)) et sans rapport avec le défaut mesuré ici, qui
 * vaut `scrollTop` (des dizaines de px). Le résidu réel est journalisé à chaque
 * étape : si un jour il dépasse 1, c'est une autre histoire et elle se verra.
 */
const TOL = 1.5

/** Rangées à semer. Assez pour que 70vh de panneau déborde à coup sûr en 800 px
 * de haut ; le banc en rajoute tant que la prémisse « ça défile » est fausse. */
const SEMIS_MIN = 15
const SEMIS_MAX = 40

/** Les 8 étapes du geste (protocole §5 : « 8 étapes de drag »), en px depuis le
 * centre de la rangée prise — négatif = vers le haut. La première dépasse le
 * seuil d'armement du glisser (6 px). */
const ETAPES = [-8, -20, -35, -50, -65, -80, 15, 40]

/* ─────────────────────────────── outillage ─────────────────────────────── */

const clic = async (cdp, x, y) => {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1, pointerType: 'mouse' })
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1, pointerType: 'mouse' })
}

const presser = (cdp, x, y) =>
  cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1, pointerType: 'mouse' })
const bouger = (cdp, x, y) =>
  cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'left', buttons: 1, pointerType: 'mouse' })
const relacher = (cdp, x, y) =>
  cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1, pointerType: 'mouse' })

/** L'état du panneau, tel que l'écran le montre — jamais un second état. */
const panneau = (page) => page.evaluate(() => {
  const p = document.getElementById('reperes')
  if (p === null) return null
  const r = p.getBoundingClientRect()
  const g = p.querySelector('.drag-ghost')
  const gap = p.querySelector('.drop-gap')
  const rangees = [...p.querySelectorAll('#rep-liste .rep-rangee[data-stack]')].map((e) => {
    const b = e.getBoundingClientRect()
    return { stack: Number(e.dataset.stack), nom: e.querySelector('.rep-nom')?.textContent ?? '', top: b.top, bottom: b.bottom, h: b.height }
  })
  // Rangées (hors source dimmée) situées AVANT l'espace de dépôt dans l'ordre du
  // DOM : c'est l'index d'atterrissage que l'espace ANNONCE à l'œil.
  let avantGap = null
  if (gap !== null) {
    avantGap = 0
    for (const e of p.querySelectorAll('#rep-liste > *')) {
      if (e === gap) break
      if (e.dataset.stack !== undefined && !e.classList.contains('glisse')) avantGap++
    }
  }
  return {
    ouvert: p.classList.contains('ouvert'),
    rect: { x: r.left, y: r.top, w: r.width, h: r.height },
    scrollTop: p.scrollTop, scrollHeight: p.scrollHeight, clientHeight: p.clientHeight,
    ghost: g === null ? null : { top: g.getBoundingClientRect().top, nom: g.querySelector('.rep-nom')?.textContent ?? '' },
    gap: gap === null ? null : { top: gap.getBoundingClientRect().top, avant: avantGap },
    glisse: [...p.querySelectorAll('.glisse')].length,
    nbGhost: p.querySelectorAll('.drag-ghost').length,
    nbGap: p.querySelectorAll('.drop-gap').length,
    rangees,
    ordre: rangees.map((x) => x.nom),
    // LA VÉRITÉ DE L'ORDRE EST LE DOCUMENT (leçon n°48), pas la liste rendue :
    // `reperes()` est la lecture d'état que l'application elle-même consulte.
    // Le DOM est gardé à côté, et le banc exige que les deux CONCORDENT — un
    // rendu qui divergerait du modèle se ferait prendre ici.
    doc: window.__encre.reperes().reperes.map((r) => r.nom),
  }
})

const arrondi = (v) => Math.round(v * 10) / 10

/** Monte la scène : document neuf, panneau ouvert, assez de rangées pour qu'il
 * déborde, et le panneau DÉFILÉ à la molette. Rend l'état ou une raison. */
async function scene(page, cdp, j) {
  const btn = await page.evaluate(() => {
    const b = document.getElementById('btn-reperes')
    const r = b.getBoundingClientRect()
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
  })
  await clic(cdp, btn.x, btn.y)
  await frame(page, 2)
  let e = await panneau(page)
  if (e === null || !e.ouvert) {
    j.cas('PRÉMISSE — le panneau des repères s’ouvre', 'ouvert', e === null ? 'coquille absente' : 'fermé', false)
    return null
  }
  // Semis par le VRAI bouton du panneau, jusqu'à ce que le contenu déborde.
  let n = 0
  while (n < SEMIS_MAX && (n < SEMIS_MIN || e.scrollHeight <= e.clientHeight + 120)) {
    await page.click('#rep-ajouter')
    n++
    e = await panneau(page)
  }
  await frame(page, 2)
  e = await panneau(page)
  j.note(`semis : ${n} repères posés par « ＋ » · contenu ${e.scrollHeight} px pour une boîte de ${e.clientHeight} px`)
  if (e.scrollHeight <= e.clientHeight) {
    j.cas('PRÉMISSE — le panneau DÉBORDE (sinon rien à défiler)', 'scrollHeight > clientHeight', `${e.scrollHeight} ≤ ${e.clientHeight}`, false)
    return null
  }
  // Le défilement, à la MOLETTE (le geste réel).
  const cx = e.rect.x + e.rect.w / 2
  const cy = e.rect.y + e.rect.h / 2
  for (let i = 0; i < 3; i++) {
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: cx, y: cy, deltaX: 0, deltaY: 120, pointerType: 'mouse' })
  }
  await frame(page, 2)
  e = await panneau(page)
  if (!(e.scrollTop > 0)) {
    j.cas('PRÉMISSE — la molette FAIT défiler le panneau', 'scrollTop > 0', `scrollTop = ${e.scrollTop}`, false)
    return null
  }
  j.cas('PRÉMISSE — panneau ouvert, débordant et DÉFILÉ', 'scrollTop > 0', `scrollTop = ${arrondi(e.scrollTop)} px · ${e.rangees.length} rangées`, true)
  return e
}

/** La rangée à prendre : la première ENTIÈREMENT dans la partie visible, à
 * distance des bords (le geste doit rester dans la boîte). */
function rangeeSaisissable(e) {
  return e.rangees.find((r) => r.top > e.rect.y + 40 && r.bottom < e.rect.y + e.rect.h - 120) ?? null
}

/* ────────────────────────────────── banc ────────────────────────────────── */

await jouer('GLISSER DE RANGÉES — le fantôme sous la pointe (panneau défilant)', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: SEMIS, w: W, h: H })
  try {
    const e0 = await scene(page, cdp, j)
    if (e0 === null) return

    /* ── § 1 — LA PRÉHENSION : le fantôme suit la main, panneau défilé ── */
    const cible = rangeeSaisissable(e0)
    if (cible === null) {
      j.cas('PRÉMISSE — une rangée entièrement visible à saisir', 'une rangée', 'aucune', false)
      return
    }
    const px = e0.rect.x + 40
    const y0 = cible.top + cible.h / 2
    const grabDY = y0 - cible.top
    j.note(`rangée prise : « ${cible.nom} » (pile ${cible.stack}) · grabDY = ${arrondi(grabDY)} px · scrollTop = ${arrondi(e0.scrollTop)}`)

    await presser(cdp, px, y0)
    let dernier = null
    let ecartMax = 0
    for (const dy of ETAPES) {
      const py = y0 + dy
      await bouger(cdp, px, py)
      await frame(page, 1)
      const e = await panneau(page)
      dernier = { e, py }
      if (e.ghost === null) {
        j.cas(`préhension dy=${dy} — un fantôme existe`, 'un fantôme', 'aucun', false)
        continue
      }
      const attendu = py - grabDY
      const ecart = e.ghost.top - attendu
      if (Math.abs(ecart) > ecartMax) ecartMax = Math.abs(ecart)
      j.cas(
        `préhension dy=${dy} — le fantôme est sous la pointe`,
        `|haut − (pointeur − grabDY)| ≤ ${TOL} px`,
        `écart ${arrondi(ecart)} px (haut ${arrondi(e.ghost.top)} · attendu ${arrondi(attendu)} · scrollTop ${arrondi(e.scrollTop)})`,
        Math.abs(ecart) <= TOL,
      )
    }
    j.note(`écart maximal du geste : ${arrondi(ecartMax)} px`)

    /* ── § 2 — CONTRE-PREUVE D'INSTRUMENT : le fantôme déplacé de force ── */
    const saboté = await page.evaluate(() => {
      const g = document.querySelector('#reperes .drag-ghost')
      if (g === null) return null
      g.style.top = `${parseFloat(g.style.top) + 30}px`
      return g.getBoundingClientRect().top
    })
    if (saboté === null) {
      j.cas('CONTRE-PREUVE — sabotage du fantôme', 'un fantôme à saboter', 'aucun', false)
    } else {
      const attendu = dernier.py - grabDY
      j.cas(
        'CONTRE-PREUVE — fantôme poussé de 30 px : l’oracle doit voir',
        `|haut − (pointeur − grabDY)| ≤ ${TOL} px`,
        `écart ${arrondi(saboté - attendu)} px`,
        Math.abs(saboté - attendu) <= TOL,
        { contrePreuve: true },
      )
    }

    /* ── § 3 — LA DESTINATION : l'espace de dépôt ne ment pas ── */
    const avant = dernier.e
    const annonce = avant.gap === null ? null : avant.gap.avant
    await relacher(cdp, px, dernier.py)
    await frame(page, 2)
    const apres = await panneau(page)
    const arrivee = apres.doc.indexOf(cible.nom)
    j.cas(
      'destination — la rangée atterrit DANS LE DOCUMENT là où l’espace l’annonçait',
      `index ${annonce}`,
      `index ${arrivee} (document : ${apres.doc.slice(0, 6).join(', ')}…)`,
      annonce !== null && arrivee === annonce,
    )
    j.cas(
      'destination — la liste rendue dit la même chose que le document',
      'ordres identiques',
      apres.ordre.join(',') === apres.doc.join(',') ? 'identiques' : `DOM ${apres.ordre.slice(0, 4).join(',')}… ≠ doc ${apres.doc.slice(0, 4).join(',')}…`,
      apres.ordre.join(',') === apres.doc.join(','),
    )

    /* ── § 4 — SORTIE PROPRE après le lâché ── */
    j.cas(
      'sortie — plus de fantôme, d’espace ni de rangée dimmée après le lâché',
      '0 · 0 · 0',
      `${apres.nbGhost} · ${apres.nbGap} · ${apres.glisse}`,
      apres.nbGhost === 0 && apres.nbGap === 0 && apres.glisse === 0,
    )

    /* ── § 5 — SORTIE PROPRE quand on lâche HORS du panneau ── */
    const e2 = await panneau(page)
    const c2 = rangeeSaisissable(e2)
    if (c2 !== null) {
      const y2 = c2.top + c2.h / 2
      await presser(cdp, e2.rect.x + 40, y2)
      await bouger(cdp, e2.rect.x + 40, y2 - 30)
      await frame(page, 1)
      const pendant = await panneau(page)
      j.cas('geste armé hors panneau — le fantôme existe d’abord', '1 fantôme', `${pendant.nbGhost}`, pendant.nbGhost === 1)
      await bouger(cdp, 200, H - 60)
      await relacher(cdp, 200, H - 60)
      await frame(page, 2)
      const net = await panneau(page)
      j.cas(
        'sortie — lâché LOIN du panneau : la liste revient propre',
        '0 fantôme · 0 espace · 0 dimmée',
        `${net.nbGhost} · ${net.nbGap} · ${net.glisse}`,
        net.nbGhost === 0 && net.nbGap === 0 && net.glisse === 0,
      )
    }

    /* ── § 6 — NON-RÉGRESSION : le même geste SANS défilement ── */
    await page.evaluate(() => { document.getElementById('reperes').scrollTop = 0 })
    await frame(page, 2)
    const e3 = await panneau(page)
    const c3 = rangeeSaisissable(e3)
    if (e3.scrollTop !== 0 || c3 === null) {
      j.cas('non-régression — scène à scrollTop 0', 'scrollTop 0 + une rangée', `${e3.scrollTop} / ${c3 === null ? 'aucune' : 'ok'}`, false)
    } else {
      const y3 = c3.top + c3.h / 2
      const g3 = y3 - c3.top
      await presser(cdp, e3.rect.x + 40, y3)
      let pire = 0
      for (const dy of [-8, -24, -48]) {
        await bouger(cdp, e3.rect.x + 40, y3 + dy)
        await frame(page, 1)
        const e = await panneau(page)
        if (e.ghost !== null) pire = Math.max(pire, Math.abs(e.ghost.top - (y3 + dy - g3)))
      }
      await relacher(cdp, e3.rect.x + 40, y3 - 48)
      await frame(page, 2)
      j.cas(
        'non-régression — panneau NON défilé : le fantôme suit déjà (et suit toujours)',
        `écart ≤ ${TOL} px`,
        `écart max ${arrondi(pire)} px`,
        pire <= TOL,
      )
    }

    /* ── § 7 — L'AXE X, sous une condition que le produit n'a pas encore ──
     * ARTIFICE ANNONCÉ : rien ne déborde horizontalement dans le panneau
     * d'aujourd'hui (chaque enfant large sait se rétrécir), donc `scrollLeft`
     * y vaut 0 et la symétrie du placement ne se prouverait sur rien. Le cas
     * FABRIQUE la condition — un enfant trop large, puis un `scrollLeft`
     * imposé — pour tenir l'invariant le jour où un badge à largeur fixe la
     * créera pour de vrai. Aucune valeur d'`overflow` ne l'empêcherait : la
     * boîte reste défilable des deux côtés dès qu'un axe défile (mesuré).
     */
    const labo = await page.evaluate((dx) => {
      const p = document.getElementById('reperes')
      const d = document.createElement('div')
      d.id = 'sonde-large'
      d.style.cssText = 'width:1000px;height:4px;flex:none'
      document.getElementById('rep-liste').appendChild(d)
      p.scrollTop = 0
      p.scrollLeft = dx
      const pr = p.getBoundingClientRect()
      // Le point de saisie se calcule sur le NOM de la rangée, jamais à une
      // abscisse fixe : décalée de `scrollLeft`, la rangée amène ses boutons
      // d'action là où le geste tapait avant — et ceux-là arrêtent la
      // propagation, donc le glisser ne s'armerait même pas (le premier jet de
      // ce cas est tombé là-dessus, en accusant le produit).
      for (const el of p.querySelectorAll('#rep-liste .rep-rangee[data-stack]')) {
        const b = el.getBoundingClientRect()
        if (b.top <= pr.top + 40 || b.bottom >= pr.top + pr.height - 120) continue
        const nom = el.querySelector('.rep-nom')
        const nb = nom.getBoundingClientRect()
        const x = Math.max(pr.left + 4, Math.min(nb.left + nb.width / 2, pr.left + pr.width - 4))
        const y = b.top + b.height / 2
        return {
          scrollLeft: p.scrollLeft, deborde: p.scrollWidth > p.clientWidth,
          x, y, srcLeft: b.left, nom: nom.textContent,
          // GARDE D'INSTRUMENT : le point vise-t-il la rangée, ou un bouton ?
          vise: document.elementFromPoint(x, y)?.closest('.rep-rangee') === el,
        }
      }
      return { scrollLeft: p.scrollLeft, deborde: p.scrollWidth > p.clientWidth, x: null }
    }, 60)
    await frame(page, 2)
    if (!labo.deborde || labo.scrollLeft <= 0 || labo.x === null || !labo.vise) {
      j.cas(
        'PRÉMISSE — panneau débordant, défilé en X, et un point de saisie SUR la rangée',
        'scrollLeft > 0 · le point vise la rangée',
        `scrollLeft ${labo.scrollLeft} · déborde ${labo.deborde} · vise ${labo.vise ?? 'aucun point'}`,
        false,
      )
    } else {
      await presser(cdp, labo.x, labo.y)
      await bouger(cdp, labo.x, labo.y - 30)
      await frame(page, 1)
      const pend = await page.evaluate(() => {
        const g = document.querySelector('#reperes .drag-ghost')
        return g === null ? null : g.getBoundingClientRect().left
      })
      await relacher(cdp, labo.x, labo.y - 30)
      await frame(page, 2)
      await page.evaluate(() => {
        document.getElementById('sonde-large')?.remove()
        document.getElementById('reperes').scrollLeft = 0
      })
      j.cas(
        'axe X — le fantôme est dans la colonne de sa rangée, panneau défilé horizontalement',
        `|gauche − ${arrondi(labo.srcLeft)}| ≤ ${TOL} px (scrollLeft ${labo.scrollLeft})`,
        pend === null ? 'aucun fantôme' : `écart ${arrondi(pend - labo.srcLeft)} px`,
        pend !== null && Math.abs(pend - labo.srcLeft) <= TOL,
      )
    }

    /* ── § 8 — LE PANNEAU DÉFILE *PENDANT* LE GESTE ──
     * Les deux phrases que le commentaire de `rowdrag.ts` avance sur ce cas
     * sont vérifiées ici plutôt qu'affirmées (n°118) : (a) après un mouvement,
     * le fantôme est revenu sous la pointe, parce que le terme est RELU ;
     * (b) entre la molette et ce mouvement, il a dérivé — `update` ne court que
     * sur `pointermove`. Le second n'est pas un échec : c'est la limite écrite,
     * et un cas qui la mesure empêche qu'on la croie plus grande ou plus petite.
     */
    const e5 = await panneau(page)
    const c5 = rangeeSaisissable(e5)
    if (c5 !== null) {
      const y5 = c5.top + c5.h / 2
      const g5 = y5 - c5.top
      await presser(cdp, e5.rect.x + 40, y5)
      await bouger(cdp, e5.rect.x + 40, y5 - 20)
      await frame(page, 1)
      const avantMolette = await panneau(page)
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: e5.rect.x + e5.rect.w / 2, y: e5.rect.y + e5.rect.h / 2, deltaX: 0, deltaY: 120, pointerType: 'mouse' })
      await frame(page, 2)
      const sansBouger = await panneau(page)
      const dS = sansBouger.scrollTop - avantMolette.scrollTop
      await bouger(cdp, e5.rect.x + 40, y5 - 21)
      await frame(page, 1)
      const apresMove = await panneau(page)
      await relacher(cdp, e5.rect.x + 40, y5 - 21)
      await frame(page, 2)
      if (dS <= 0) {
        j.cas('PRÉMISSE — la molette défile bien le panneau EN COURS de geste', 'Δ scrollTop > 0', `Δ ${arrondi(dS)}`, false)
      } else {
        const ecartSans = sansBouger.ghost === null ? null : sansBouger.ghost.top - (y5 - 20 - g5)
        const ecartApres = apresMove.ghost === null ? null : apresMove.ghost.top - (y5 - 21 - g5)
        j.cas(
          'défilement en cours de geste — un mouvement plus tard, le fantôme est revenu sous la pointe',
          `écart ≤ ${TOL} px (Δ scrollTop ${arrondi(dS)})`,
          ecartApres === null ? 'aucun fantôme' : `écart ${arrondi(ecartApres)} px`,
          ecartApres !== null && Math.abs(ecartApres) <= TOL,
        )
        j.cas(
          'défilement SANS mouvement — la dérive annoncée vaut bien le défilement, ni plus ni moins',
          `écart ≈ −${arrondi(dS)} px (limite écrite dans rowdrag.ts)`,
          ecartSans === null ? 'aucun fantôme' : `écart ${arrondi(ecartSans)} px`,
          ecartSans !== null && Math.abs(ecartSans + dS) <= TOL,
        )
      }
    }

    j.cas('aucune erreur de page pendant le banc', '0', `${erreurs.length}${erreurs.length ? ' — ' + erreurs[0] : ''}`, erreurs.length === 0)
  } finally {
    await fermer()
  }
})
