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
 *
 * ─────────────── LA SECONDE PROPRIÉTÉ : LE DÉSARMEMENT (§ 9 à 13) ────────────
 *
 * Un glisser interrompu ne doit RIEN décider — et l'enjeu n'est pas cosmétique :
 * sur un panneau refermé, toutes les boîtes mesurent 0×0, `dropTargetIndex`
 * compare des distances toutes égales et garde la PREMIÈRE rangée du DOM, ce qui
 * expédie le repère à l'index 0 et le calque tout en HAUT de la pile. L'effet
 * est ÉCRIT (splice, dossier réaffecté, `enregistrer`), donc l'oracle se lit sur
 * le DOCUMENT — `__encre.reperes()` et `__encre.layers.layers()` — jamais sur le
 * DOM. Quatre interruptions sont exercées : Échap, fermeture du panneau sous le
 * geste, mouvement bouton relevé (le retour d'un relâché ailleurs), et le même
 * Échap sur le SECOND porteur du module, les calques. Un cinquième cas garde
 * l'oracle de la vacuité : un glisser mené à terme doit, lui, CHANGER le
 * document — sans quoi trois « document identique » décriraient aussi bien un
 * panneau où plus rien ne fonctionne.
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

/**
 * LA BOÎTE QUI DÉFILE (bloc 7, T2). Depuis que tout panneau tient dans l'écran,
 * la coquille `#reperes` ne défile plus — sa pointe vit hors d'elle — et c'est
 * son CORPS (`#reperes > .panneau-corps`) qui porte l'ascenseur ; le fantôme,
 * lui, reste un enfant de la coquille. Chaque lecture de défilement ci-dessous
 * prend le corps, avec repli sur la coquille pour l'arbre d'avant, où elle
 * défilait elle-même : le banc se joue sur les deux.
 */

/** L'état du panneau, tel que l'écran le montre — jamais un second état. */
const panneau = (page) => page.evaluate(() => {
  const p = document.getElementById('reperes')
  if (p === null) return null
  const d = p.querySelector(':scope > .panneau-corps') ?? p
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
    // La partie VISIBLE de la liste : la boîte qui défile (sous l'en-tête fixe
    // depuis la T2 ; la coquille entière avant).
    vue: (() => { const v = d.getBoundingClientRect(); return { y: v.top, h: v.height } })(),
    scrollTop: d.scrollTop, scrollHeight: d.scrollHeight, clientHeight: d.clientHeight,
    // La coquille défile-t-elle ELLE-MÊME (l'arbre d'avant la T2) ? C'est le seul
    // régime où le fantôme, enfant de la coquille, dérive au défilement (§ 8).
    hoteDefile: d === p,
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

/** Le centre de ⚙ de la pellicule des Repères (TP1), ou `null` s'il n'est pas
 * rendu (base, ou pellicule fermée). */
const centreGerer = (page) => page.evaluate(() => {
  const b = document.getElementById('pel-gerer')
  if (b === null || b.getClientRects().length === 0) return null
  const r = b.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
})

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
  // TP1 : l'icône ouvre la PELLICULE ; le panneau s'ouvre par son ⚙ (absent
  // sur la base, où l'icône l'a déjà ouvert).
  const gerer = await centreGerer(page)
  if (gerer !== null) {
    await clic(cdp, gerer.x, gerer.y)
    await frame(page, 2)
  }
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
 * distance des bords (le geste doit rester dans la boîte). La partie visible
 * est celle de la boîte qui défile — sous l'en-tête fixe depuis la T2 : une
 * rangée remontée sous le titre est coupée, et le posé tomberait sur lui. */
function rangeeSaisissable(e) {
  return e.rangees.find((r) => r.top > e.vue.y + 40 && r.bottom < e.vue.y + e.vue.h - 120) ?? null
}

/* ────────────────────────────────── banc ────────────────────────────────── */

await jouer('GLISSER DE RANGÉES — le fantôme sous la pointe (panneau défilant)', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: SEMIS, w: W, h: H })
  try {
    /**
     * TP2 (bloc 7) : le panneau des repères — le SUJET des § 1 à 12 — est
     * retiré ; la gestion des repères est la pellicule, dont le glisser (bande
     * défilée, 8 étapes, destination annoncée, molette pendant le geste,
     * désarmements à Échap, à la fermeture, bouton relevé) est éprouvé par
     * `banc:pellicule-gestion` (§ I, J, O). `rowdrag.ts`, lui, sert toujours
     * aux calques et aux palettes : ses § 1 à 12 sont rejoués sur la liste
     * des calques DÉFILÉE (§ 15), sur les deux arbres.
     */
    const tp2 = await page.evaluate(() => document.getElementById('reperes') === null && document.getElementById('pel-menu') !== null)
    let ouvrirReperes = async () => {}
    reperes: {
    if (tp2) {
      j.note('TP2 : panneau des repères retiré — § 1 à 12 portés sur la pellicule (banc:pellicule-gestion, § I, J, O) et rejoués sur les calques défilés (§ 15)')
      break reperes
    }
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

    /* ── § 5 bis — AU-DESSUS DE L'EN-TÊTE FIXE, liste défilée (bloc 7, T2) ──
     * Depuis la T2, le titre et la barre « ＋ Poser un repère » restent à
     * l'écran pendant que la liste défile DESSOUS : des rangées sont alors
     * cachées sous l'en-tête, hors de la partie visible. Survoler l'en-tête
     * n'est pas survoler la liste (G20) : aucun espace de dépôt ne doit s'ouvrir
     * — il s'ouvrirait près d'une rangée invisible — et le lâché n'y dépose
     * rien. Sur l'arbre d'avant, l'en-tête défilait avec la liste : rien à
     * survoler, le cas n'est pas joué.
     */
    {
      let e = await panneau(page)
      if (!(e.scrollTop > 0)) {
        for (let i = 0; i < 3; i++) {
          await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: e.rect.x + e.rect.w / 2, y: e.vue.y + e.vue.h / 2, deltaX: 0, deltaY: 120, pointerType: 'mouse' })
        }
        await frame(page, 2)
        e = await panneau(page)
      }
      const barre = await page.evaluate(() => {
        const b = document.querySelector('#reperes .rep-barre')
        if (b === null) return null
        const r = b.getBoundingClientRect()
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, bas: r.bottom }
      })
      const cachees = e.rangees.filter((r) => r.top < e.vue.y).length
      const c = rangeeSaisissable(e)
      if (barre === null || !(barre.bas <= e.vue.y) || !(e.scrollTop > 0) || cachees === 0 || c === null) {
        j.nonJoue(
          'en-tête fixe — glisser au-dessus de la barre d’ajout, liste défilée',
          `il faut un en-tête FIXE au-dessus de la liste défilée et des rangées cachées dessous (bas de la barre ${barre === null ? 'absente' : arrondi(barre.bas)} · haut de la liste ${arrondi(e.vue.y)} · scrollTop ${arrondi(e.scrollTop)} · ${cachees} rangée(s) cachée(s))`,
        )
      } else {
        const docAvant = e.doc.join(',')
        const y = c.top + c.h / 2
        await presser(cdp, e.rect.x + 40, y)
        await bouger(cdp, e.rect.x + 40, y - 10)
        await frame(page, 1)
        await bouger(cdp, e.rect.x + 40, barre.y)
        await frame(page, 1)
        const dessus = await panneau(page)
        await relacher(cdp, e.rect.x + 40, barre.y)
        await frame(page, 2)
        const fin = await panneau(page)
        j.cas(
          'en-tête fixe — au-dessus de la barre d’ajout, liste défilée : AUCUN espace de dépôt',
          `0 espace (${cachees} rangée(s) cachée(s) sous l’en-tête)`,
          `${dessus.nbGap} espace(s) · fantôme ${dessus.nbGhost}`,
          dessus.nbGhost === 1 && dessus.nbGap === 0,
        )
        j.cas(
          'en-tête fixe — le lâché sur l’en-tête ne dépose RIEN (document inchangé)',
          'ordre identique',
          fin.doc.join(',') === docAvant ? 'identique' : `${docAvant.split(',').slice(0, 5).join(',')}… → ${fin.doc.slice(0, 5).join(',')}…`,
          fin.doc.join(',') === docAvant,
        )
      }
    }

    /* ── § 6 — NON-RÉGRESSION : le même geste SANS défilement ── */
    await page.evaluate(() => {
      const p = document.getElementById('reperes')
      ;(p.querySelector(':scope > .panneau-corps') ?? p).scrollTop = 0
    })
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
      const coquille = document.getElementById('reperes')
      const p = coquille.querySelector(':scope > .panneau-corps') ?? coquille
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
        const p = document.getElementById('reperes')
        ;(p.querySelector(':scope > .panneau-corps') ?? p).scrollLeft = 0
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
        // La dérive n'existe que si la boîte qui défile EST l'hôte du fantôme
        // (l'arbre d'avant la T2) ; quand c'est le corps, le fantôme, enfant de
        // la coquille immobile, ne bouge pas d'un pixel sous la pointe.
        const derive = sansBouger.hoteDefile ? -dS : 0
        j.cas(
          'défilement SANS mouvement — la dérive annoncée vaut bien le défilement, ni plus ni moins',
          `écart ≈ ${arrondi(derive)} px (${sansBouger.hoteDefile ? 'limite écrite dans rowdrag.ts' : 'le corps défile, pas l’hôte du fantôme'})`,
          ecartSans === null ? 'aucun fantôme' : `écart ${arrondi(ecartSans)} px`,
          ecartSans !== null && Math.abs(ecartSans - derive) <= TOL,
        )
      }
    }

    /* ═══════════ § 9 à 12 — LE DÉSARMEMENT DU GESTE ═══════════
     * Un glisser interrompu ne doit RIEN décider. Sans filet, le lâché qui suit
     * l'interruption dépose quand même : le panneau caché rend des rectangles
     * tous nuls, `dropTargetIndex` compare des distances toutes égales et sa
     * comparaison stricte garde la PREMIÈRE rangée du DOM — index 0 pour les
     * repères, HAUT de la pile pour les calques, dont le DOM descend. Et
     * l'effet est ÉCRIT (splice, dossier réaffecté, `enregistrer`), pas
     * seulement affiché : l'oracle se lit donc sur le DOCUMENT.
     *
     * DEUX PRÉMISSES portent toute la section, et chacune a déjà rendu un cas
     * vacant pendant l'écriture de ce banc : (1) la rangée saisie ne doit pas
     * être DÉJÀ à la destination dégradée — une rangée d'index 0 partirait à
     * l'index 0 et le document ne bougerait pas, sur un moteur cassé comme sur
     * un moteur sain ; (2) il faut assez de rangées pour que « bouger » se
     * distingue de « ne pas bouger » (un seul calque : aucun ordre à changer).
     */
    const docR = () => page.evaluate(() =>
      window.__encre.reperes().reperes.map((r) => `${r.nom}${r.dossierId === undefined ? '' : '@' + r.dossierId}`))

    /** Saisit une rangée de repère d'index ≥ 3 et l'amène en glissement. */
    const armerR = async () => {
      const r = await page.evaluate(() => {
        const p = document.getElementById('reperes')
        const pr = p.getBoundingClientRect()
        for (const el of p.querySelectorAll('#rep-liste .rep-rangee[data-stack]')) {
          const b = el.getBoundingClientRect()
          if (Number(el.dataset.stack) < 3) continue
          if (b.top <= pr.top + 40 || b.bottom >= pr.top + pr.height - 120) continue
          const n = el.querySelector('.rep-nom').getBoundingClientRect()
          return { x: n.left + 20, y: b.top + b.height / 2, nom: el.querySelector('.rep-nom').textContent, stack: Number(el.dataset.stack) }
        }
        return null
      })
      if (r === null) return null
      await presser(cdp, r.x, r.y)
      await bouger(cdp, r.x, r.y - 40)
      await frame(page, 1)
      return r
    }

    ouvrirReperes = async () => {
      const e = await panneau(page)
      if (e.ouvert) return
      // TP1 : la pellicule déjà ouverte (elle survit aux autres panneaux) ne
      // se retape pas — l'icône la FERMERAIT ; on passe directement à ⚙.
      if ((await centreGerer(page)) === null) {
        const b = await page.evaluate(() => {
          const x = document.getElementById('btn-reperes').getBoundingClientRect()
          return { x: x.left + x.width / 2, y: x.top + x.height / 2 }
        })
        await presser(cdp, b.x, b.y)
        await relacher(cdp, b.x, b.y)
        await frame(page, 2)
      }
      const g = await centreGerer(page) // TP1 : ⚙ de la pellicule
      if (g !== null) {
        await presser(cdp, g.x, g.y)
        await relacher(cdp, g.x, g.y)
        await frame(page, 2)
      }
    }

    /* ── § 9 — ÉCHAP pendant le glisser (repères) ── */
    await ouvrirReperes()
    const doc9 = await docR()
    const a9 = await armerR()
    const pend9 = await panneau(page)
    if (a9 === null || pend9.nbGhost !== 1) {
      j.cas('PRÉMISSE — un glisser ARMÉ sur une rangée d’index ≥ 3', '1 fantôme', a9 === null ? 'aucune rangée éligible' : `${pend9.nbGhost} fantôme`, false)
    } else {
      await page.keyboard.press('Escape')
      await frame(page, 2)
      const e9 = await panneau(page)
      j.cas(
        'Échap — le geste est désarmé TOUT DE SUITE (rien à l’écran)',
        '0 fantôme · 0 espace · 0 dimmée',
        `${e9.nbGhost} · ${e9.nbGap} · ${e9.glisse}`,
        e9.nbGhost === 0 && e9.nbGap === 0 && e9.glisse === 0,
      )
      await relacher(cdp, a9.x, a9.y - 40)
      await frame(page, 2)
      const apres9 = await docR()
      j.cas(
        'Échap — le DOCUMENT n’a pas bougé (ni ordre, ni dossier)',
        `« ${a9.nom} » reste à l’index ${a9.stack}`,
        apres9.join(',') === doc9.join(',') ? 'document identique' : `→ ${apres9.slice(0, 4).join(', ')}…`,
        apres9.join(',') === doc9.join(','),
      )
    }

    /* ── § 10 — LE PANNEAU SE FERME sous le geste (repères) ── */
    await ouvrirReperes()
    const doc10 = await docR()
    const a10 = await armerR()
    const pend10 = await panneau(page)
    if (a10 === null || pend10.nbGhost !== 1) {
      j.cas('PRÉMISSE — un glisser armé avant la fermeture du panneau', '1 fantôme', a10 === null ? 'aucune rangée éligible' : `${pend10.nbGhost} fantôme`, false)
    } else {
      const b10 = await page.evaluate(() => {
        const x = document.getElementById('btn-reperes').getBoundingClientRect()
        return { x: x.left + x.width / 2, y: x.top + x.height / 2 }
      })
      await presser(cdp, b10.x, b10.y) // ferme le panneau (togglePopover sur pointerdown)
      await relacher(cdp, b10.x, b10.y) // …et termine le glisser, panneau déjà caché
      await frame(page, 2)
      const e10 = await panneau(page)
      const apres10 = await docR()
      j.cas(
        'panneau refermé sous le geste — rien n’est déposé sur une surface disparue',
        'document identique',
        apres10.join(',') === doc10.join(',') ? 'document identique' : `→ ${apres10.slice(0, 4).join(', ')}…`,
        apres10.join(',') === doc10.join(','),
      )
      j.cas(
        'panneau refermé sous le geste — la liste revient propre',
        '0 fantôme · 0 espace · 0 dimmée',
        `${e10.nbGhost} · ${e10.nbGap} · ${e10.glisse}`,
        e10.nbGhost === 0 && e10.nbGap === 0 && e10.glisse === 0,
      )
    }

    /* ── § 11 — LE BOUTON A ÉTÉ RELÂCHÉ AILLEURS (onglet, autre app) ──
     * Ni `blur`, ni `visibilitychange`, ni `pointercancel` ne sont émis dans ce
     * cas (mesuré : compteurs à 0 après une bascule d'onglet en pilotage). Ce
     * qui le dit, c'est l'état du bouton porté par le mouvement lui-même. */
    await ouvrirReperes()
    const doc11 = await docR()
    const a11 = await armerR()
    const pend11 = await panneau(page)
    if (a11 === null || pend11.nbGhost !== 1) {
      j.cas('PRÉMISSE — un glisser armé avant le mouvement sans bouton', '1 fantôme', a11 === null ? 'aucune rangée éligible' : `${pend11.nbGhost} fantôme`, false)
    } else {
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: a11.x, y: a11.y - 80, buttons: 0, pointerType: 'mouse' })
      await frame(page, 1)
      const e11 = await panneau(page)
      j.cas(
        'mouvement bouton RELEVÉ — le geste ne suit plus le curseur',
        '0 fantôme · 0 espace · 0 dimmée',
        `${e11.nbGhost} · ${e11.nbGap} · ${e11.glisse}`,
        e11.nbGhost === 0 && e11.nbGap === 0 && e11.glisse === 0,
      )
      await relacher(cdp, a11.x, a11.y - 80)
      await frame(page, 2)
      const apres11 = await docR()
      j.cas(
        'mouvement bouton RELEVÉ — le document n’a pas bougé',
        'document identique',
        apres11.join(',') === doc11.join(',') ? 'document identique' : `→ ${apres11.slice(0, 4).join(', ')}…`,
        apres11.join(',') === doc11.join(','),
      )
    }

    /* ── § 12 — L'ORACLE N'EST PAS AVEUGLE : un glisser MENÉ À TERME déplace ──
     * Sans ce cas, « document identique » trois fois de suite pourrait aussi
     * bien décrire un panneau où plus rien ne marche (n°132). */
    await ouvrirReperes()
    const doc12 = await docR()
    const a12 = await armerR()
    if (a12 !== null) {
      // −120 et non −200 (G20, 2026-09-02) : hors du panneau, un lâcher ANNULE désormais.
      await bouger(cdp, a12.x, a12.y - 120)
      await frame(page, 1)
      await relacher(cdp, a12.x, a12.y - 120)
      await frame(page, 2)
      const apres12 = await docR()
      j.cas(
        'garde de non-vacuité — un glisser MENÉ À TERME, lui, déplace bien la rangée',
        'document CHANGÉ',
        apres12.join(',') !== doc12.join(',') ? `→ ${apres12.slice(0, 4).join(', ')}…` : 'document identique — l’oracle ne voit rien',
        apres12.join(',') !== doc12.join(','),
      )
    }

    } // fin du bloc `reperes` (§ 1 à 12)

    /* ── § 13 — LE SECOND PORTEUR : les CALQUES, où le dépôt dégradé est pire ── */
    const ouvrirCalques = async () => {
      const b = await page.evaluate(() => {
        const x = document.getElementById('btn-calques').getBoundingClientRect()
        return { x: x.left + x.width / 2, y: x.top + x.height / 2 }
      })
      await presser(cdp, b.x, b.y)
      await relacher(cdp, b.x, b.y)
      await frame(page, 2)
      return page.evaluate(() => document.getElementById('calques').classList.contains('ouvert'))
    }
    const ordreC = () => page.evaluate(() => window.__encre.layers.layers().map((l) => l.id))
    await ouvrirReperes() // referme les repères (exclusion mutuelle des popovers)
    const calquesOuverts = await ouvrirCalques()
    if (!calquesOuverts) {
      j.cas('PRÉMISSE — le panneau des calques s’ouvre', 'ouvert', 'fermé', false)
    } else {
      for (let i = 0; i < 4; i++) {
        const plus = await page.evaluate(() => {
          const b = [...document.querySelectorAll('#calques .entete button')].find((x) => x.textContent === '＋')
          if (b === undefined || b.disabled) return null
          const r = b.getBoundingClientRect()
          return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
        })
        if (plus === null) break
        await presser(cdp, plus.x, plus.y)
        await relacher(cdp, plus.x, plus.y)
        await frame(page, 2)
      }
      const av13 = await ordreC()
      const bas = await page.evaluate(() => {
        for (const el of document.querySelectorAll('#calques .rangée[data-stack]')) {
          if (Number(el.dataset.stack) !== 0) continue
          const b = el.getBoundingClientRect()
          return { x: b.left + b.width / 2, y: b.top + b.height / 2 }
        }
        return null
      })
      if (av13.length < 3 || bas === null) {
        j.cas('PRÉMISSE — au moins 3 calques et la rangée du BAS visible', '≥ 3 calques', `${av13.length} calque(s) · rangée ${bas === null ? 'absente' : 'trouvée'}`, false)
      } else {
        await presser(cdp, bas.x, bas.y)
        await bouger(cdp, bas.x, bas.y - 30)
        await frame(page, 1)
        const armeC = await page.evaluate(() => document.querySelectorAll('#calques .drag-ghost').length)
        await page.keyboard.press('Escape')
        await frame(page, 2)
        const netC = await page.evaluate(() => {
          const p = document.getElementById('calques')
          return { ghost: p.querySelectorAll('.drag-ghost').length, gap: p.querySelectorAll('.drop-gap').length, glisse: p.querySelectorAll('.glisse').length }
        })
        await relacher(cdp, bas.x, bas.y - 30)
        await frame(page, 2)
        const ap13 = await ordreC()
        j.cas('PRÉMISSE — le glisser de calque était bien armé', '1 fantôme', `${armeC}`, armeC === 1)
        j.cas(
          'calques · Échap — le geste est désarmé, rien ne reste à l’écran',
          '0 fantôme · 0 espace · 0 dimmée',
          `${netC.ghost} · ${netC.gap} · ${netC.glisse}`,
          netC.ghost === 0 && netC.gap === 0 && netC.glisse === 0,
        )
        j.cas(
          'calques · Échap — le calque du BAS ne part pas tout en HAUT de la pile',
          `ordre ${JSON.stringify(av13)}`,
          `ordre ${JSON.stringify(ap13)}`,
          ap13.join(',') === av13.join(','),
        )      }
    }

    /* ── § 14 — NON-RÉGRESSION DU CLIC SIMPLE ──
     * Le filet de `up` court AVANT `onClick` : s'il refusait à tort, le clic
     * sur une rangée deviendrait muet — un panneau entier rendu inerte pour
     * fermer un dépôt fantôme. Le clic s'observe sur le DOCUMENT : le calque
     * cliqué devient l'ACTIF (`stack.activeId`), pas sur une classe CSS
     * (leçon n°83 : l'état appliqué et l'état visible sont deux faits). */
    if (await ouvrirCalques()) {
      const avantActif = await page.evaluate(() => window.__encre.layers.activeId)
      const cible14 = await page.evaluate((actif) => {
        for (const el of document.querySelectorAll('#calques .rangée[data-stack]')) {
          const b = el.getBoundingClientRect()
          if (b.width === 0) continue
          const t = el.querySelector('.nom')?.textContent ?? el.textContent
          if (String(t).length === 0) continue
          const st = Number(el.dataset.stack)
          const ids = window.__encre.layers.layers().map((l) => l.id)
          if (ids[st] !== undefined && ids[st] !== actif) return { x: b.left + b.width / 2, y: b.top + b.height / 2, attendu: ids[st] }
        }
        return null
      }, avantActif)
      if (cible14 === null) {
        j.cas('PRÉMISSE — une rangée de calque NON active à cliquer', 'une rangée', 'aucune', false)
      } else {
        await presser(cdp, cible14.x, cible14.y)
        await relacher(cdp, cible14.x, cible14.y) // clic net : aucun mouvement
        await frame(page, 2)
        const apresActif = await page.evaluate(() => window.__encre.layers.activeId)
        j.cas(
          'non-régression — un CLIC simple sur une rangée agit encore (calque activé)',
          `actif ${avantActif} → ${cible14.attendu}`,
          `actif ${apresActif}`,
          apresActif === cible14.attendu,
        )
      }
    }

    /* ═══════════ § 15 — LES § 1 À 12 SUR LES CALQUES DÉFILÉS ═══════════
     * TP2 a retiré le panneau des repères, sujet des § 1 à 12 — mais
     * `rowdrag.ts` sert toujours aux Calques (et aux Palettes). Sa couverture se
     * rejoue ici sur la liste des calques à TRENTE calques, défilée à la
     * molette : fantôme sous la pointe aux 8 étapes, contre-preuve sur le
     * fantôme du PRODUIT, destination annoncée par l'espace (document et liste
     * d'accord), sortie propre, lâcher HORS du panneau, molette PENDANT le
     * geste, Échap, fermeture sous le geste, bouton relevé, garde de
     * non-vacuité. Joué sur les deux arbres. Les calques défilent leur LISTE
     * (`.rangées`), pas leur coquille : le fantôme vit dans la coquille. */
    const listeC = (page) => page.evaluate(() => {
      const p = document.getElementById('calques')
      const d = p?.querySelector('.rangées')
      if (!p || !d) return null
      const g = p.querySelector('.drag-ghost')
      const gap = p.querySelector('.drop-gap')
      const rangees = [...d.querySelectorAll('.rangée[data-stack]')].map((e) => {
        const b = e.getBoundingClientRect()
        const n = e.querySelector('.nom')?.getBoundingClientRect()
        return { nom: e.querySelector('.nom')?.textContent ?? '', top: b.top, bottom: b.bottom, h: b.height, nx: n ? n.left + Math.min(20, n.width / 2) : b.left + 90 }
      })
      let avantGap = null
      if (gap !== null) {
        avantGap = 0
        for (const e of d.querySelectorAll('.rangée[data-stack], .drop-gap')) {
          if (e === gap) break
          if (!e.classList.contains('glisse')) avantGap++
        }
      }
      const r = p.getBoundingClientRect()
      const v = d.getBoundingClientRect()
      return {
        ouvert: p.classList.contains('ouvert'),
        rect: { x: r.left, y: r.top, w: r.width, h: r.height },
        vue: { y: v.top, h: v.height },
        scrollTop: d.scrollTop, scrollHeight: d.scrollHeight, clientHeight: d.clientHeight,
        ghost: g === null ? null : { top: g.getBoundingClientRect().top },
        gap: gap === null ? null : { avant: avantGap },
        glisse: p.querySelectorAll('.glisse').length,
        nbGhost: p.querySelectorAll('.drag-ghost').length,
        nbGap: p.querySelectorAll('.drop-gap').length,
        rangees,
        ordre: rangees.map((x) => x.nom),
        // Le DOCUMENT : la pile, du HAUT (première rangée) vers le bas.
        doc: window.__encre.layers.layers().map((l) => l.name).reverse(),
      }
    })
    const saisissableC = (e, min = 0) => e.rangees.find((r, i) => i >= min && r.top > e.vue.y + 40 && r.bottom < e.vue.y + e.vue.h - 120) ?? null
    const docC = () => page.evaluate(() => window.__encre.layers.layers().map((l) => l.id).join(','))
    const proprete = (e) => `${e.nbGhost} · ${e.nbGap} · ${e.glisse}`
    const propre = (e) => e.nbGhost === 0 && e.nbGap === 0 && e.glisse === 0
    if (!(await page.evaluate(() => document.getElementById('calques').classList.contains('ouvert')))) await ouvrirCalques()
    await page.evaluate(() => { for (let i = window.__encre.layers.layers().length; i < 30; i++) window.__encre.layerHooks.onAdd() })
    await frame(page, 2)
    let c0 = await listeC(page)
    const noms = c0 === null ? [] : c0.doc
    const decorC = c0 !== null && c0.ouvert && noms.length >= 30 && new Set(noms).size === noms.length && c0.scrollHeight > c0.clientHeight
    j.cas('§ 15 · PRÉMISSE — calques ouverts, ≥ 30 calques aux noms DISTINCTS, liste débordante', '≥ 30 · noms distincts · scrollHeight > clientHeight',
      c0 === null ? 'liste absente' : `${noms.length} calques · ${new Set(noms).size} noms · ${c0.scrollHeight}/${c0.clientHeight}`, decorC)
    if (decorC) {
      const molC = async (dy) => {
        for (let i = 0; i < 2; i++) await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: c0.rect.x + c0.rect.w / 2, y: c0.vue.y + c0.vue.h / 2, deltaX: 0, deltaY: dy, pointerType: 'mouse' })
        await frame(page, 2)
      }
      await molC(120)
      c0 = await listeC(page)
      j.cas('§ 15 · PRÉMISSE — la molette FAIT défiler la liste des calques', 'scrollTop > 0', `scrollTop = ${arrondi(c0.scrollTop)}`, c0.scrollTop > 0)
      /** Saisit une rangée visible (index ≥ `min`) et l'amène en glissement. */
      const armerC = async (min = 3) => {
        const e = await listeC(page)
        if (!e.ouvert) return null
        const r = saisissableC(e, min)
        if (r === null) return null
        await presser(cdp, r.nx, r.top + r.h / 2)
        await bouger(cdp, r.nx, r.top + r.h / 2 - 40)
        await frame(page, 1)
        // La prise se lit AU POSÉ : après le premier mouvement, l'espace de dépôt
        // inséré au-dessus de la source la décale déjà.
        return { x: r.nx, y: r.top + r.h / 2, grab: r.h / 2, nom: r.nom, h: r.h, pend: await listeC(page) }
      }

      // § 15.1 — préhension en liste défilée, 8 étapes.
      const cC = saisissableC(c0, 2)
      if (cC === null) j.cas('§ 15 · PRÉMISSE — une rangée de calque visible à saisir', 'une', 'aucune', false)
      else {
        const y0 = cC.top + cC.h / 2
        const grab = y0 - cC.top
        await presser(cdp, cC.nx, y0)
        let dern = null
        for (const dy of ETAPES) {
          const py = y0 + dy
          await bouger(cdp, cC.nx, py)
          await frame(page, 1)
          const e = await listeC(page)
          dern = { e, py }
          const ecart = e.ghost === null ? null : e.ghost.top - (py - grab)
          j.cas(`§ 15 · calques défilés, dy=${dy} — le fantôme est sous la pointe`, `|haut − (pointeur − grab)| ≤ ${TOL} px`,
            ecart === null ? 'aucun fantôme' : `écart ${arrondi(ecart)} px (scrollTop ${arrondi(e.scrollTop)})`, ecart !== null && Math.abs(ecart) <= TOL)
        }
        // § 15.2 — contre-preuve sur le PRODUIT : le fantôme réel poussé de 30 px.
        const sab = await page.evaluate(() => {
          const g = document.querySelector('#calques .drag-ghost')
          if (g === null) return null
          g.style.top = `${parseFloat(g.style.top) + 30}px`
          return g.getBoundingClientRect().top
        })
        j.cas('§ 15 · CONTRE-PREUVE — le fantôme des calques poussé de 30 px : l’oracle doit voir', `≤ ${TOL} px`,
          sab === null ? 'aucun fantôme' : `écart ${arrondi(sab - (dern.py - grab))} px`, sab !== null && Math.abs(sab - (dern.py - grab)) <= TOL, { contrePreuve: true })
        // § 15.3 — destination. Le dernier pas se pose dans la MOITIÉ BASSE de
        // la rangée trois crans plus bas : là, l'espace et le dépôt sont d'accord
        // (la moitié haute en descendant : § 15.3 bis, l'invariant C1).
        const cibleY = cC.top + cC.h / 2 + 3 * cC.h + cC.h * 0.25
        await bouger(cdp, cC.nx, cibleY)
        await frame(page, 1)
        dern = { e: await listeC(page), py: cibleY }
        const annonceC = dern.e.gap === null ? null : dern.e.gap.avant
        await relacher(cdp, cC.nx, dern.py)
        await frame(page, 2)
        const ap = await listeC(page)
        const arrivee = ap.doc.indexOf(cC.nom)
        j.cas('§ 15 · destination — le calque atterrit DANS LE DOCUMENT là où l’espace l’annonçait', `index ${annonceC}`, `index ${arrivee}`, annonceC !== null && arrivee === annonceC)
        j.cas('§ 15 · destination — la liste rendue dit la même chose que la pile', 'ordres identiques', ap.ordre.join('|') === ap.doc.join('|') ? 'identiques' : 'DIFFÈRENT', ap.ordre.join('|') === ap.doc.join('|'))
        j.cas('§ 15 · sortie — plus de fantôme, d’espace ni de rangée estompée après le lâché', '0 · 0 · 0', proprete(ap), propre(ap))
      }

      // § 15.3 bis — INVARIANT C1 (rouge connu jusqu'à la tranche C1) : en
      // DESCENDANT, lâchée dans la moitié HAUTE d'une rangée, l'espace s'ouvre
      // AVANT elle ; le calque atterrissait APRÈS (il prenait l'index de la
      // rangée, sans le côté), un cran sous ce qu'on lui avait montré. Le dépôt
      // lit désormais la fente de l'espace (`rowdrag` → `fente`, layerpanel.ts).
      // Contre-preuve : le défaut d'avant (un cran plus bas) doit être absent.
      {
        const e = await listeC(page)
        const src = saisissableC(e, 2)
        if (src !== null) {
          const y0 = src.top + src.h / 2
          await presser(cdp, src.nx, y0)
          await bouger(cdp, src.nx, y0 + 10)
          const y1 = src.top + 3 * src.h + src.h * 0.3
          await bouger(cdp, src.nx, y1)
          await frame(page, 1)
          const an = (await listeC(page)).gap?.avant ?? null
          await relacher(cdp, src.nx, y1)
          await frame(page, 2)
          const arr = (await listeC(page)).doc.indexOf(src.nom)
          j.cas('§ 15 · destination EN DESCENDANT, moitié haute d’une rangée — le calque atterrit où l’espace l’annonçait', `index ${an}`, `index ${arr}`, an !== null && arr === an)
          j.cas('§ 15 · CONTRE-PREUVE — le même lâcher lu « un cran sous l’espace » (le défaut C1)', `index ${an === null ? '—' : an + 1}`, `index ${arr}`, an !== null && arr === an + 1, { contrePreuve: true })
        }
      }

      // § 15.4 — lâcher HORS du panneau : annulation.
      let d0 = await docC()
      let a = await armerC()
      if (a === null || a.pend.nbGhost !== 1) j.cas('§ 15 · PRÉMISSE hors panneau — glisser armé', '1 fantôme', a === null ? 'aucune rangée' : `${a.pend.nbGhost}`, false)
      else {
        await bouger(cdp, 200, a.y - 40)
        await relacher(cdp, 200, a.y - 40)
        await frame(page, 2)
        const e = await listeC(page)
        j.cas('§ 15 · lâché LOIN du panneau — rien n’est déposé, liste propre', 'pile identique · 0 · 0 · 0', `${(await docC()) === d0 ? 'identique' : 'CHANGÉE'} · ${proprete(e)}`, (await docC()) === d0 && propre(e))
      }

      // § 15.5 — la molette PENDANT le geste.
      a = await armerC()
      if (a === null || a.pend.nbGhost !== 1) j.cas('§ 15 · PRÉMISSE molette — glisser armé', '1 fantôme', a === null ? 'aucune rangée' : `${a.pend.nbGhost}`, false)
      else {
        const s0 = a.pend.scrollTop
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: a.x, y: a.y - 40, deltaX: 0, deltaY: 120, pointerType: 'mouse' })
        await frame(page, 2)
        // Un mouvement plus tard : en DESCENDANT, moitié basse de la rangée
        // trois crans sous la source telle que la liste défilée la montre (C1
        // écarté : là, espace et dépôt sont d'accord).
        const e1 = await listeC(page)
        const k = e1.rangees.findIndex((r) => r.nom === a.nom)
        const t = e1.rangees[Math.min(e1.rangees.length - 1, k + 3)]
        const yM = t.top + t.h * 0.75
        await bouger(cdp, a.x, yM)
        await frame(page, 1)
        const e = await listeC(page)
        const grab = a.grab
        const ecart = e.ghost === null ? null : e.ghost.top - (yM - grab)
        const annonceM = e.gap === null ? null : e.gap.avant
        await relacher(cdp, a.x, yM)
        await frame(page, 2)
        const ap = await listeC(page)
        j.cas('§ 15 · molette PENDANT le geste — un mouvement plus tard, le fantôme est sous la pointe, et le calque atterrit où l’espace l’annonçait',
          `Δ scrollTop > 0 · écart ≤ ${TOL} · index annoncé`, `Δ ${arrondi(e.scrollTop - s0)} · écart ${ecart === null ? '—' : arrondi(ecart)} · annoncé ${annonceM} → ${ap.doc.indexOf(a.nom)}`,
          e.scrollTop - s0 > 0 && ecart !== null && Math.abs(ecart) <= TOL && annonceM !== null && ap.doc.indexOf(a.nom) === annonceM)
      }

      // § 15.6 — Échap pendant le geste.
      d0 = await docC()
      a = await armerC()
      if (a === null || a.pend.nbGhost !== 1) j.cas('§ 15 · PRÉMISSE Échap — glisser armé', '1 fantôme', a === null ? 'aucune rangée' : `${a.pend.nbGhost}`, false)
      else {
        await page.keyboard.press('Escape')
        await frame(page, 2)
        const e = await listeC(page)
        await relacher(cdp, a.x, a.y - 40)
        await frame(page, 2)
        j.cas('§ 15 · Échap — rien à l’écran, pile identique après le relâché', '0 · 0 · 0 · identique', `${proprete(e)} · ${(await docC()) === d0 ? 'identique' : 'CHANGÉE'}`, propre(e) && (await docC()) === d0)
      }
      if (!(await page.evaluate(() => document.getElementById('calques').classList.contains('ouvert')))) await ouvrirCalques()

      // § 15.7 — le panneau FERMÉ sous le geste (l'icône).
      d0 = await docC()
      a = await armerC()
      if (a === null || a.pend.nbGhost !== 1) j.cas('§ 15 · PRÉMISSE fermeture — glisser armé', '1 fantôme', a === null ? 'aucune rangée' : `${a.pend.nbGhost}`, false)
      else {
        const b = await page.evaluate(() => { const x = document.getElementById('btn-calques').getBoundingClientRect(); return { x: x.left + x.width / 2, y: x.top + x.height / 2 } })
        await presser(cdp, b.x, b.y)
        await relacher(cdp, b.x, b.y)
        await frame(page, 2)
        const e = await listeC(page)
        j.cas('§ 15 · fermeture sous le geste — rien n’est déposé, liste propre', 'fermé · identique · 0 · 0 · 0', `${e.ouvert ? 'OUVERT' : 'fermé'} · ${(await docC()) === d0 ? 'identique' : 'CHANGÉE'} · ${proprete(e)}`, !e.ouvert && (await docC()) === d0 && propre(e))
      }
      if (!(await page.evaluate(() => document.getElementById('calques').classList.contains('ouvert')))) await ouvrirCalques()

      // § 15.8 — mouvement bouton RELEVÉ.
      d0 = await docC()
      a = await armerC()
      if (a === null || a.pend.nbGhost !== 1) j.cas('§ 15 · PRÉMISSE bouton relevé — glisser armé', '1 fantôme', a === null ? 'aucune rangée' : `${a.pend.nbGhost}`, false)
      else {
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: a.x, y: a.y - 80, buttons: 0, pointerType: 'mouse' })
        await frame(page, 1)
        const e = await listeC(page)
        await relacher(cdp, a.x, a.y - 80)
        await frame(page, 2)
        j.cas('§ 15 · mouvement bouton RELEVÉ — le geste ne suit plus, pile identique', '0 · 0 · 0 · identique', `${proprete(e)} · ${(await docC()) === d0 ? 'identique' : 'CHANGÉE'}`, propre(e) && (await docC()) === d0)
      }

      // § 15.9 — garde de non-vacuité : mené à terme, il DÉPLACE.
      d0 = await docC()
      a = await armerC()
      if (a !== null) {
        // Trois crans plus bas, moitié basse : dans la liste, jamais hors d'elle.
        const y = a.y + 3 * a.h + a.h * 0.25
        await bouger(cdp, a.x, y)
        await frame(page, 1)
        await relacher(cdp, a.x, y)
        await frame(page, 2)
      }
      j.cas('§ 15 · garde — un glisser de calque mené à terme change la pile', 'pile changée', a === null ? 'aucune rangée' : ((await docC()) !== d0 ? 'changée' : 'IDENTIQUE (oracle aveugle)'), a !== null && (await docC()) !== d0)

      // § 15.10 — NON-RÉGRESSION : le même geste, liste NON défilée (scrollTop 0).
      await page.evaluate(() => { const d = document.querySelector('#calques .rangées'); if (d) d.scrollTop = 0 })
      await frame(page, 2)
      const n0 = await listeC(page)
      const c6 = n0.scrollTop === 0 ? saisissableC(n0, 2) : null
      if (c6 === null) j.cas('§ 15 · PRÉMISSE — liste à scrollTop 0 et une rangée à saisir', 'scrollTop 0 · une rangée', `${n0.scrollTop}`, false)
      else {
        const y0 = c6.top + c6.h / 2
        await presser(cdp, c6.nx, y0)
        for (const dy of ETAPES) {
          await bouger(cdp, c6.nx, y0 + dy)
          await frame(page, 1)
          const e = await listeC(page)
          const ecart = e.ghost === null ? null : e.ghost.top - (y0 + dy - c6.h / 2)
          j.cas(`§ 15 · liste NON défilée, dy=${dy} — le fantôme est sous la pointe`, `≤ ${TOL} px`, ecart === null ? 'aucun fantôme' : `écart ${arrondi(ecart)} px`, ecart !== null && Math.abs(ecart) <= TOL)
        }
        await page.keyboard.press('Escape')
        await relacher(cdp, c6.nx, y0 + 40)
        await frame(page, 2)
      }
    }

    j.cas('aucune erreur de page pendant le banc', '0', `${erreurs.length}${erreurs.length ? ' — ' + erreurs[0] : ''}`, erreurs.length === 0)
  } finally {
    await fermer()
  }
})
