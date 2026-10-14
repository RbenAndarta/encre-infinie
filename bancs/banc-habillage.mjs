/**
 * BANC — L'HABILLAGE DES ÉTATS DE LA BARRE (T8 · T9).
 *
 * Deux arbitrages du gate IA de Reda, et une seule doctrine derrière eux :
 * **un état ne compte que s'il se VOIT**, et il se voit au PIXEL, pas dans une
 * classe (leçon n°83, bug 9bis — deux boutons d'état OPPOSÉ rendaient
 * `rgb(42,42,46)` tous les deux).
 *
 *   · T8 / arbitrage 2.2.2 — « un bouton actif qui paraît éteint sous la
 *     souris ». La règle de survol portait `:not(:disabled)`, donc (1,2,1) :
 *     elle battait `.actif` (1,1,1) EN SPÉCIFICITÉ, quel que soit l'ordre
 *     d'écriture. Le bouton allumé rendait le gris de survol — et son glyphe
 *     restait blanc, donc en thème clair du blanc sur du gris pâle.
 *   · T9 / arbitrage 2.2.1 — « un réglage qui n'agit pas sous l'outil courant :
 *     cacher, atténuer, ou laisser ? » Tranché en ATTÉNUER, et appliqué par UNE
 *     classe (`hors-outil`) aux quatre endroits qui divergeaient : les trois
 *     bascules de la barre latérale et la rangée d'échelle de la gomme.
 *
 * ═══════════════════ L'ORACLE ═══════════════════
 *
 * LE PIXEL RÉELLEMENT AFFICHÉ, relu d'une capture de l'élément sur un canvas
 * 2D. C'est la seule mesure qui compose vraiment les couches : un
 * `getComputedStyle` rend `rgba(255,255,255,0.06)` sans jamais dire ce que
 * l'œil voit par-dessus le fond de la barre, et une OPACITÉ calculée ne dit pas
 * si l'accent reste lisible. Le style calculé est relevé AUSSI, en second —
 * les deux ensemble disent « la règle s'applique » ET « elle se voit ».
 *
 * ⚠️ LE CENTRE, ET PAS UN COIN. Un bouton `.actif` porte `--rayon-pastille` :
 * échantillonné en (2,2) il rend le fond de la BARRE, pas le sien — mesuré
 * pendant l'écriture de ce banc, où les quatre états rendaient le même
 * `[55,55,56]` et où le cas serait passé au vert sans rien prouver (n°75).
 *
 * ═══════════════════ LES DEUX THÈMES ═══════════════════
 *
 * Reda a écrit « surtout en thème clair », et c'est mesurable : le survol y est
 * `rgba(0,0,0,0.08)` contre `rgba(255,255,255,0.06)` en sombre. Chaque section
 * se joue donc deux fois. Le thème est posé par le VRAI gestionnaire des
 * boutons de préférences (`[data-apparence-choix]`), jamais en écrivant
 * `dataset.apparence` à la main : l'attribut est le point d'écriture unique de
 * `theme.ts`, et un banc qui l'écrirait lui-même prouverait sa propre écriture.
 *
 * COMMENT ON LE JOUE :
 *   ENCRE_URL=http://localhost:5174 npm run banc:habillage
 */
import { reglerApparencePreference } from './prefs-pilote.mjs'
import { frame, jouer, ouvrir } from './harnais.mjs'
import { choisirOutil } from './pilote.mjs'

/** Même semis que les autres bancs de la barre : `?seed=1` coupe la
 * persistance (avec `?seed=0` l'app prendrait le verrou du document de Reda). */
const SEMIS = '?seed=1'
const LARGEUR = 1280
const HAUTEUR = 800
/** Loin de toute barre : la position de repos du curseur entre deux mesures. */
const REPOS = [640, 740]
/** L'écart RGB au-delà duquel deux fonds ne se confondent plus à l'œil. Il ne
 * sert qu'aux cas de POLARITÉ (« la bascule se voit ») ; les cas de T8 comparent
 * deux écarts entre eux, ce qui ne demande aucun seuil. */
const ECART_VISIBLE = 20

/* ───────────────────────────── les sondes ───────────────────────────── */

/** Le thème, posé par le vrai gestionnaire. Rend l'apparence RÉSOLUE. */
const theme = async (page, choix) => {
  await reglerApparencePreference(page, choix)
  await page.click('#btn-actions') // Le panneau est fermé avant les pixels d'habillage.
  return page.evaluate(() => document.documentElement.dataset.apparence)
}

/**
 * LE PIXEL CENTRAL D'UN ÉLÉMENT, tel que l'écran le compose.
 *
 * La capture traverse le compositeur (opacités, fonds translucides, filtres) ;
 * la relecture se fait sur un canvas 2D EN PAGE, faute de décodeur PNG côté
 * node. Rend `null` si l'élément n'est pas là — « sonde absente » est une
 * mesure, pas un saut.
 */
async function pixel(page, sel) {
  const h = await page.$(sel)
  if (h === null) return null
  const png = await h.screenshot({ type: 'png' })
  return page.evaluate(
    (d) =>
      new Promise((r) => {
        const img = new Image()
        img.onload = () => {
          const c = document.createElement('canvas')
          c.width = img.width
          c.height = img.height
          const g = c.getContext('2d')
          g.drawImage(img, 0, 0)
          const p = g.getImageData(img.width >> 1, img.height >> 1, 1, 1).data
          r([p[0], p[1], p[2]])
        }
        img.onerror = () => r(null)
        img.src = d
      }),
    `data:image/png;base64,${png.toString('base64')}`,
  )
}

/** L'état APPLIQUÉ d'un bouton — la seconde moitié de la preuve. */
const applique = (page, sel) =>
  page.evaluate((s) => {
    const e = document.querySelector(s)
    if (e === null) return null
    const c = getComputedStyle(e)
    const r = e.getBoundingClientRect()
    return {
      actif: e.classList.contains('actif'),
      ouvert: e.classList.contains('ouvert'),
      retrait: e.classList.contains('hors-outil'),
      aria: e.getAttribute('aria-pressed'),
      ariaOff: e.getAttribute('aria-disabled'),
      dis: e.disabled === true,
      fond: c.backgroundColor,
      opacite: c.opacity,
      curseur: c.cursor,
      titre: e.getAttribute('title') ?? '',
      vu: r.width > 0 && r.height > 0,
    }
  }, sel)

/** Distance RGB. Deux fonds « du même matériau » en rendent moins de 50 ; deux
 * matériaux différents (accent plein contre gris de barre) plus de 150. */
const dist = (a, b) =>
  a === null || b === null ? NaN : Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const r1 = (v) => (Number.isFinite(v) ? v.toFixed(1) : '—')

/**
 * LA CHARGE DE BLEU D'UN PIXEL — `bleu − rouge`, et c'est la bonne grandeur
 * pour la SEULE question de T9 : « ce bouton se lit-il encore comme ALLUMÉ ? »
 *
 * ⚠️ C'EST UN CORRECTIF D'INSTRUMENT, écrit après coup et assumé. La première
 * version de ce cas comparait des DISTANCES RGB : la pastille en retrait
 * (`[35,89,146]` en sombre) sortait à 119,8 de l'accent plein et à 98,3 du
 * bouton éteint, donc « plus près de l'éteint » — et le cas rougissait sur un
 * rendu parfaitement lisible. La distance euclidienne pèse surtout la
 * LUMINOSITÉ, or une atténuation ne fait par construction que baisser la
 * luminosité : l'oracle mesurait l'atténuation elle-même et la comptait comme
 * une extinction. Ce qui distingue « allumé » de « éteint » ici n'est pas la
 * clarté mais la TEINTE — l'accent est bleu, la barre est neutre —, et c'est
 * elle qu'on mesure. Un vrai sabotage (opacité écroulée, `actif` retiré) fait
 * toujours tomber le cas : la charge de bleu suit l'opacité.
 */
const bleu = (p) => (p === null ? NaN : p[2] - p[0])

/* ───────────────────────────── les gestes ───────────────────────────── */

/** Le curseur AILLEURS : sans ça, toute mesure « sans survol » serait fausse
 * dès que le geste précédent a laissé la souris sur un bouton. */
async function eloigner(page, cdp) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: REPOS[0], y: REPOS[1] })
  await page.waitForTimeout(60)
  await frame(page, 1)
}

/**
 * UN VRAI `:hover`, par CDP — jamais une classe simulée. `:hover` n'est pas
 * scriptable : seul un mouvement de souris DE CONFIANCE le lève, et c'est
 * exactement le chemin qu'on veut prouver.
 */
async function survoler(page, cdp, sel) {
  const r = await page.evaluate((s) => {
    const e = document.querySelector(s)
    if (e === null) return null
    const b = e.getBoundingClientRect()
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
  }, sel)
  if (r === null) return false
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: r.x, y: r.y })
  await page.waitForTimeout(90)
  await frame(page, 1)
  return true
}

/** Les quatre mesures d'une bascule : {allumé,éteint} × {survolé,non}. */
async function quatreCoins(page, cdp, sel, allumer) {
  const prendre = async () => ({ px: await pixel(page, sel), css: await applique(page, sel) })
  await eloigner(page, cdp)
  const eteintLoin = await prendre()
  await survoler(page, cdp, sel)
  const eteintSurvol = await prendre()
  await eloigner(page, cdp)
  await allumer()
  const allumeLoin = await prendre()
  await survoler(page, cdp, sel)
  const allumeSurvol = await prendre()
  await eloigner(page, cdp)
  return { eteintLoin, eteintSurvol, allumeLoin, allumeSurvol }
}

/** Le popover de brosse OUVERT — c'est lui qui porte la rangée d'échelle. */
async function ouvrirPopover(page, bouton) {
  const vu = () =>
    page.evaluate(() => {
      const e = document.getElementById('brosses')
      if (e === null) return false
      const r = e.getBoundingClientRect()
      return r.width > 0 && r.height > 0
    })
  for (let i = 0; i < 3 && !(await vu()); i++) {
    await page.click(bouton)
    await page.waitForTimeout(160)
  }
  await frame(page, 2)
  return vu()
}

/** La rangée « Échelle » du popover de la gomme, désignée par le bouton qui
 * porte un id (jamais par position dans le DOM : un bouton inséré à côté
 * casserait le banc, cf. le commentaire de `tools.ts`).
 *
 * TG : la rangée est descendue au Studio, section Gomme, où ses boutons vivent
 * dans un segmenté — la RANGÉE est leur `.reglage` (sur l'arbre d'avant, c'est
 * leur parent direct : le même nœud). */
const ECHELLE = '#btn-gomme-echelle-cette'
const rangeeEchelle = (page) =>
  page.evaluate((id) => {
    const b = document.getElementById(id)
    const r = b === null ? null : (b.closest('.reglage') ?? b.parentElement)
    if (r === null) return null
    const c = getComputedStyle(r)
    const box = r.getBoundingClientRect()
    return {
      vu: c.display !== 'none' && box.width > 0 && box.height > 0,
      display: c.display,
      opacite: c.opacity,
      ariaOff: r.getAttribute('aria-disabled'),
      titre: r.getAttribute('title') ?? '',
      boutons: Array.from(r.querySelectorAll('button')).map((x) => ({
        txt: x.textContent ?? '',
        dis: x.disabled === true,
        actif: x.classList.contains('actif'),
        curseur: getComputedStyle(x).cursor,
        opacite: getComputedStyle(x).opacity,
      })),
    }
  }, ECHELLE.slice(1))

/** Le mode de gomme, choisi par son VRAI bouton du popover. */
async function modeGomme(page, libelle) {
  const ok = await page.evaluate((lib) => {
    // TG : « Trait » s'écrit « Trait entier », au Studio où la rangée d'échelle
    // est descendue ; l'arbre d'avant garde ses rangées du popover.
    const libs = lib === 'Trait' ? ['Trait', 'Trait entier'] : [lib]
    const b = Array.from(document.querySelectorAll('#brosses .reglage button, #studio-section-gomme .reglage button')).find(
      (x) => libs.includes((x.textContent ?? '').trim()) && x.getClientRects().length > 0,
    )
    if (b === undefined) return false
    b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }))
    return true
  }, libelle)
  await page.waitForTimeout(140)
  await frame(page, 2)
  return ok
}

/**
 * TG — LA RANGÉE D'ÉCHELLE EST AU STUDIO, section Gomme : panneau ouvert, son
 * résumé (`#bib-studio-gomme`) y mène. Rend vrai si on y est allé ; sur l'arbre
 * d'avant (rangée dans le popover), ne fait rien et rend faux.
 */
async function studioGomme(page) {
  const auStudio = await page.evaluate((id) => document.getElementById(id)?.closest('#studio') != null, ECHELLE.slice(1))
  if (!auStudio) return false
  await page.click('#bib-studio-gomme')
  await page.waitForTimeout(200)
  await frame(page, 2)
  return true
}

/* ───────────────────────────── le banc ───────────────────────────── */

await jouer('BANC HABILLAGE — l’état allumé sous la souris (T8) · le réglage hors outil (T9)', async (j) => {
  const { page, cdp, fermer } = await ouvrir({ query: SEMIS, w: LARGEUR, h: HAUTEUR })
  const erreurs = []
  page.on('pageerror', (e) => erreurs.push(String(e)))
  try {
    /** La touche `a` est la porte du mode ligne qui ne dépend d'aucun bouton :
     * s'en servir pour ALLUMER évite de mesurer un survol qu'on vient de poser
     * en cliquant (le clic laisse la souris sur la cible). */
    const allumerLigne = async () => {
      await page.keyboard.press('a')
      await page.waitForTimeout(130)
      await frame(page, 2)
    }

    /* ══════════ T8 — L'ÉTAT ALLUMÉ GAGNE SUR LE SURVOL ══════════ */
    const parTheme = {}
    for (const choix of ['sombre', 'clair']) {
      const resolu = await theme(page, choix)
      await frame(page, 2)
      j.cas(`T8 · prémisse — le thème « ${choix} » est bien celui que l’interface porte`,
        choix, resolu, resolu === choix)

      const q = await quatreCoins(page, cdp, '#btn-ligne', allumerLigne)
      parTheme[choix] = q

      /**
       * POLARITÉ D'ABORD (leçon n°117) : sans elle, « allumé ≈ allumé survolé »
       * serait vrai d'une pastille qui ne s'allume pas du tout.
       */
      j.cas(`T8 · ${choix} · prémisse — allumé et éteint ne se ressemblent PAS, hors survol`,
        `écart > ${ECART_VISIBLE}`,
        `éteint ${JSON.stringify(q.eteintLoin.px)} · allumé ${JSON.stringify(q.allumeLoin.px)} → ${r1(dist(q.eteintLoin.px, q.allumeLoin.px))}`,
        dist(q.eteintLoin.px, q.allumeLoin.px) > ECART_VISIBLE)

      /** LE CAS DE LA TRANCHE. Aucun seuil absolu : on compare DEUX écarts, ce
       * qui reste vrai quels que soient les jetons de couleur du thème. */
      const dAllume = dist(q.allumeLoin.px, q.allumeSurvol.px)
      const dEteint = dist(q.allumeLoin.px, q.eteintSurvol.px)
      j.cas(`T8 · ${choix} · ALLUMÉ SOUS LA SOURIS : il reste allumé (le survol n’est qu’une nuance)`,
        'écart(allumé, allumé+survol) < écart(allumé, éteint+survol)',
        `allumé ${JSON.stringify(q.allumeLoin.px)} → survolé ${JSON.stringify(q.allumeSurvol.px)} = ${r1(dAllume)}` +
          ` · contre éteint+survol ${JSON.stringify(q.eteintSurvol.px)} = ${r1(dEteint)}`,
        Number.isFinite(dAllume) && Number.isFinite(dEteint) && dAllume < dEteint)

      /** …ET LA CLASSE N'A PAS BOUGÉ : c'est bien le RENDU qui était en cause,
       * pas l'état appliqué. Si `actif` tombait au survol, le cas ci-dessus
       * pourrait passer pour une tout autre raison. */
      j.cas(`T8 · ${choix} · la classe « actif » traverse le survol (c’était le RENDU, pas l’état)`,
        'actif ● avant et pendant le survol · aria-pressed="true"',
        `avant ${q.allumeLoin.css.actif}/${q.allumeLoin.css.aria} · pendant ${q.allumeSurvol.css.actif}/${q.allumeSurvol.css.aria}`,
        q.allumeLoin.css.actif && q.allumeSurvol.css.actif && q.allumeSurvol.css.aria === 'true')

      /** LE SURVOL N'A PAS ÉTÉ TUÉ — ni sur un bouton éteint (le retour de
       * base), ni sur un bouton allumé (la nuance). Une correction qui
       * supprimerait le survol passerait les deux cas précédents. */
      j.cas(`T8 · ${choix} · le survol RÉPOND encore sur un bouton éteint`,
        `écart > 3`,
        `${JSON.stringify(q.eteintLoin.px)} → ${JSON.stringify(q.eteintSurvol.px)} = ${r1(dist(q.eteintLoin.px, q.eteintSurvol.px))}`,
        dist(q.eteintLoin.px, q.eteintSurvol.px) > 3)
      j.cas(`T8 · ${choix} · …et il répond AUSSI sur un bouton allumé (une nuance, pas rien)`,
        `écart > 3 · fond calculé = l’accent d’appui`,
        `${q.allumeLoin.css.fond} → ${q.allumeSurvol.css.fond} · ${r1(dAllume)}`,
        dAllume > 3 && q.allumeSurvol.css.fond !== q.allumeLoin.css.fond)

      // éteindre, pour repartir propre dans l'autre thème
      await allumerLigne()

      /** LA PASTILLE DE LA BARRE HAUTE (`.ouvert`) souffrait du même
       * recouvrement — même règle de survol, même spécificité. */
      await page.click('#btn-calques')
      await page.waitForTimeout(240)
      await eloigner(page, cdp)
      const ouvLoin = await pixel(page, '#btn-calques')
      await survoler(page, cdp, '#btn-calques')
      const ouvSurvol = await pixel(page, '#btn-calques')
      const ouvCss = await applique(page, '#btn-calques')
      await eloigner(page, cdp)
      await page.keyboard.press('Escape')
      await page.waitForTimeout(220)
      const ouvFerme = await pixel(page, '#btn-calques')
      j.cas(`T8 · ${choix} · la pastille « panneau ouvert » de la barre haute reste allumée sous la souris`,
        'écart(ouvert, ouvert+survol) < écart(ouvert, fermé)',
        `ouvert ${JSON.stringify(ouvLoin)} → survolé ${JSON.stringify(ouvSurvol)} = ${r1(dist(ouvLoin, ouvSurvol))}` +
          ` · fermé ${JSON.stringify(ouvFerme)} = ${r1(dist(ouvLoin, ouvFerme))} · classe ${ouvCss.ouvert}`,
        dist(ouvLoin, ouvSurvol) < dist(ouvLoin, ouvFerme))
    }

    /* ══════════ T9 — LE RÉGLAGE QUI N'AGIT PAS SOUS CET OUTIL ══════════ */
    const TROIS = ['#btn-ligne', '#btn-epaisseur', '#btn-accroche']
    /** Les deux opacités du thème sombre, CAPTURÉES à leur cas (leçon n°120) —
     * la contre-preuve de T9 s'exerce sur elles, pas sur l'état final du monde. */
    let retraitSombre = null
    for (const choix of ['sombre', 'clair']) {
      await theme(page, choix)
      await frame(page, 2)
      await choisirOutil(page, 'stylo')
      await eloigner(page, cdp)
      /** Le repère ÉTEINT, pris ICI et gardé (leçon n°120) : c'est contre lui
       * que « la pastille tient sous le retrait » se mesure, et il ne doit pas
       * être relu d'un monde que trois changements d'outil auront bougé. */
      const eteintBrosse = await pixel(page, '#btn-ligne')
      await allumerLigne() // le mode ARMÉ : c'est lui qui doit survivre au retrait

      const sousBrosse = []
      for (const s of TROIS) sousBrosse.push(await applique(page, s))
      const ligneBrosse = await pixel(page, '#btn-ligne')
      j.cas(`T9 · ${choix} · prémisse — sous une brosse, les trois bascules sont à PLEINE encre`,
        'aucune classe `hors-outil` · opacité 1 · toutes visibles',
        JSON.stringify(sousBrosse.map((x) => `${x.retrait}/${x.opacite}/${x.vu}`)),
        sousBrosse.every((x) => x !== null && !x.retrait && x.opacite === '1' && x.vu))

      await choisirOutil(page, 'gomme')
      await eloigner(page, cdp)
      const sousGomme = []
      for (const s of TROIS) sousGomme.push(await applique(page, s))
      const lignePixelGomme = await pixel(page, '#btn-ligne')

      j.cas(`T9 · ${choix} · sous la gomme, les TROIS passent en retrait — et elles y passent ENSEMBLE`,
        'les trois portent `hors-outil` · opacité 0.45 · toujours visibles',
        JSON.stringify(sousGomme.map((x) => `${x.retrait}/${x.opacite}/${x.vu}`)),
        sousGomme.every((x) => x !== null && x.retrait && x.opacite === '0.45' && x.vu))

      /**
       * LE CŒUR DE T9 : « je suis armé, MAIS PAS ICI ». La T7 posait
       * `disabled` et retirait `actif` — le bouton partait à 0,32 et perdait sa
       * pastille, donc il ne disait plus qu'il était armé. Les deux faits se
       * mesurent séparément : la pastille tient (classe, ARIA, et l'accent
       * encore là AU PIXEL), et le retrait se voit.
       */
      const bRetrait = bleu(lignePixelGomme)
      const bPlein = bleu(ligneBrosse)
      const bEteint = bleu(eteintBrosse)
      j.cas(`T9 · ${choix} · le mode ligne ARMÉ reste ALLUMÉ sous la gomme (« armé, mais pas ici »)`,
        'classe « actif » ● · aria-pressed="true" · au PIXEL, la pastille garde ≥ 40 % de la charge de bleu de l’accent, là où le bouton éteint en a ≤ 10 %',
        `actif ${sousGomme[0].actif} · aria ${sousGomme[0].aria} · bleu : plein ${bPlein}` +
          ` → en retrait ${bRetrait} (${r1((100 * bRetrait) / bPlein)} %) · éteint ${bEteint} (${r1((100 * bEteint) / bPlein)} %)`,
        sousGomme[0].actif && sousGomme[0].aria === 'true' &&
          bRetrait > 0.4 * bPlein && Math.abs(bEteint) < 0.1 * bPlein)

      j.cas(`T9 · ${choix} · …et le retrait SE VOIT quand même : le pixel a bougé`,
        `écart > 3 entre la pastille pleine et la pastille en retrait`,
        `${JSON.stringify(ligneBrosse)} → ${JSON.stringify(lignePixelGomme)} = ${r1(dist(ligneBrosse, lignePixelGomme))}`,
        dist(ligneBrosse, lignePixelGomme) > 3)

      /** LE BOUTON RESTE UNE COMMANDE, et c'est ce qui le distingue d'un
       * `disabled` muet : il répond. Depuis la garde de T9, il BASCULE sous tout
       * outil comme ses deux voisins (verrou d'épaisseur, accroche) — un mode
       * armé visible sous la gomme aurait été un état SANS SORTIE —, et le toast
       * dit la vérité de l'outil courant (« armé … dès que tu reprends un
       * pinceau » / « quitté »), jamais « droite » à un outil qui n'en trace
       * pas. On clique DEUX fois : l'oracle lit la bascule au premier, et le
       * second rend le modèle à sa valeur — les cas suivants supposent le mode
       * encore armé. */
      const avantClic = await page.evaluate(() => window.__encre.modeLigne())
      await page.click('#btn-ligne')
      await page.waitForTimeout(220)
      await frame(page, 2)
      const apresClic = await page.evaluate(() => {
        const t = document.getElementById('toast')
        return {
          modele: window.__encre.modeLigne(),
          toast: t?.classList.contains('visible') === true ? (t.textContent ?? '') : '',
        }
      })
      await page.click('#btn-ligne')
      await page.waitForTimeout(220)
      await frame(page, 2)
      const retabli = await page.evaluate(() => window.__encre.modeLigne())
      await eloigner(page, cdp)
      j.cas(`T9 · ${choix} · le bouton en retrait RESTE CLIQUABLE : il bascule, et le toast dit « armé » ou « quitté », jamais « droite »`,
        'non `disabled` · modèle basculé au clic, rendu au second · un toast sans promesse de droite',
        `disabled ${sousGomme[0].dis} · modèle ${avantClic} → ${apresClic.modele} → ${retabli} · toast « ${apresClic.toast} »`,
        !sousGomme[0].dis && apresClic.modele === !avantClic && retabli === avantClic &&
          apresClic.toast.length > 0 && !apresClic.toast.includes('droite') &&
          (apresClic.modele ? apresClic.toast.includes('armé') : apresClic.toast.includes('quitté')))

      /** LE TITRE DIT POURQUOI. Une atténuation sans cause est un symptôme. */
      j.cas(`T9 · ${choix} · les trois infobulles disent le retrait ET qu’il reste armé`,
        'chaque titre contient « en retrait » et « prochaine brosse »',
        JSON.stringify(sousGomme.map((x) => x.titre.slice(-64))),
        sousGomme.every((x) => /en retrait/i.test(x.titre) && /prochaine brosse/i.test(x.titre)))

      /* ── la rangée « Cette échelle » du popover de la gomme ── */
      const popover = await ouvrirPopover(page, '#btn-gomme')
      // TG : la rangée vit au Studio, section Gomme — on y va par la porte du
      // panneau (le résumé portée · échelle), le geste de la main.
      const auStudio = await studioGomme(page)
      await modeGomme(page, 'Pixel')
      const ePixel = await rangeeEchelle(page)
      await modeGomme(page, 'Trait')
      const eTrait = await rangeeEchelle(page)
      await modeGomme(page, 'Pixel')

      j.cas(`T9 · ${choix} · prémisse — le popover de la gomme est ouvert et porte sa rangée d’échelle`,
        'popover visible · rangée trouvée',
        `popover ${popover} · rangée ${ePixel === null ? 'absente' : 'présente'}`,
        popover === true && ePixel !== null && eTrait !== null)

      j.cas(`T9 · ${choix} · « Cette échelle » sous la gomme PIXEL : VISIBLE et en retrait, plus jamais cachée`,
        'display ≠ none · rect > 0 · opacité 0.45 · aria-disabled="true"',
        `display ${ePixel?.display} · vu ${ePixel?.vu} · opacité ${ePixel?.opacite} · aria ${ePixel?.ariaOff}`,
        ePixel !== null && ePixel.vu && ePixel.opacite === '0.45' && ePixel.ariaOff === 'true')

      j.cas(`T9 · ${choix} · …ses deux contrôles sont hors service, et le curseur le dit`,
        'les deux `disabled` · cursor: not-allowed · leur état actif reste lisible (opacité 1 sur eux)',
        JSON.stringify(ePixel?.boutons),
        ePixel !== null && ePixel.boutons.length === 2 &&
          ePixel.boutons.every((b) => b.dis && b.curseur === 'not-allowed' && b.opacite === '1'))

      j.cas(`T9 · ${choix} · …et un TITRE dit POURQUOI (une atténuation sans cause est un symptôme)`,
        'un titre qui nomme la gomme au passage',
        `« ${ePixel?.titre} »`,
        ePixel !== null && /sans effet/i.test(ePixel.titre) && ePixel.titre.length > 20)

      j.cas(`T9 · ${choix} · sous la gomme TRAIT, la rangée reprend sa pleine encre et redevient active`,
        'opacité 1 · aucun aria-disabled · aucun bouton `disabled` · aucun titre',
        `opacité ${eTrait?.opacite} · aria ${eTrait?.ariaOff} · disabled ${JSON.stringify(eTrait?.boutons.map((b) => b.dis))} · titre « ${eTrait?.titre} »`,
        eTrait !== null && eTrait.opacite === '1' && eTrait.ariaOff === null &&
          eTrait.boutons.every((b) => !b.dis) && eTrait.titre === '')

      if (auStudio) await page.click('#studio-fermer') // referme le Studio (TG)
      else await page.click('#btn-gomme') // referme le popover
      await page.waitForTimeout(160)

      /* ── LE RETOUR : rien de ce retrait ne survit à l'outil ── */
      await choisirOutil(page, 'stylo')
      await eloigner(page, cdp)
      const retour = []
      for (const s of TROIS) retour.push(await applique(page, s))
      const modeleRetour = await page.evaluate(() => window.__encre.modeLigne())
      j.cas(`T9 · ${choix} · de retour sous la brosse : plus de retrait, et le mode est TOUJOURS armé`,
        'aucune classe `hors-outil` · opacité 1 · modèle du mode ligne toujours ●',
        `${JSON.stringify(retour.map((x) => `${x.retrait}/${x.opacite}`))} · modèle ${modeleRetour}`,
        retour.every((x) => !x.retrait && x.opacite === '1') && modeleRetour === true)

      if (choix === 'sombre') {
        retraitSombre = {
          brosse: sousBrosse[0], gomme: sousGomme[0],
          bleuRetrait: bRetrait, bleuEteint: bEteint,
        }
      }
      await allumerLigne() // éteindre avant le thème suivant
    }

    /* ══════════ LES CONTRE-PREUVES (leçon n°95) ══════════ */

    /**
     * L'ORACLE DE T8, SABORDÉ : on lui présente le fond ALLUMÉ+SURVOLÉ en
     * prétendant qu'il doit ressembler au fond ÉTEINT+SURVOLÉ. S'il l'accepte,
     * la comparaison des deux écarts ne mesure rien.
     *
     * ⚠️ Les grandeurs sont celles CAPTURÉES au cas visé (leçon n°120) — le
     * thème sombre, relu de `parTheme` —, jamais relues du monde à la fin :
     * l'interface a changé de thème et d'outil quatre fois depuis.
     */
    const s = parTheme.sombre
    j.cas('contre-preuve · confondre le fond « allumé survolé » avec « éteint survolé » DOIT tomber',
      'l’oracle accepte deux matériaux différents pour un seul',
      `allumé+survol ${JSON.stringify(s.allumeSurvol.px)} vs éteint+survol ${JSON.stringify(s.eteintSurvol.px)} = ${r1(dist(s.allumeSurvol.px, s.eteintSurvol.px))}`,
      dist(s.allumeSurvol.px, s.eteintSurvol.px) < 3,
      { contrePreuve: true })

    /**
     * L'ORACLE DE T9, SABORDÉ SUR LE SEUL POINT QUI COMPTE : le retrait ne doit
     * PAS être confondu avec l'ancien `disabled`. Si 0,45 et 0,32 se valaient
     * pour ce banc, la tranche n'aurait rien changé de mesurable.
     */
    j.cas('contre-preuve · confondre l’encre PLEINE et l’encre EN RETRAIT du même bouton DOIT tomber',
      'l’oracle accepte deux opacités différentes pour une seule',
      `sous brosse ${retraitSombre?.brosse.opacite} vs sous gomme ${retraitSombre?.gomme.opacite}`,
      retraitSombre !== null && retraitSombre.brosse.opacite === retraitSombre.gomme.opacite,
      { contrePreuve: true })

    /**
     * ET L'ORACLE DE LA RANGÉE : « elle est visible » doit tomber sur une
     * rangée que l'on CACHE pour de bon. On la cache, on mesure, on la rend —
     * le style en ligne est retiré, donc la feuille reprend la main.
     */
    /**
     * ET L'ORACLE DE LA CHARGE DE BLEU, SABORDÉ (leçon n°95) : présenter la
     * pastille EN RETRAIT comme si elle devait valoir le bouton ÉTEINT doit
     * tomber. Sans lui, « ≥ 40 % » serait vrai d'un seuil simplement trop bas.
     */
    j.cas('contre-preuve · confondre la charge de bleu de la pastille EN RETRAIT avec celle du bouton ÉTEINT DOIT tomber',
      'l’oracle accepte une pastille bleue pour un bouton neutre',
      `en retrait ${retraitSombre?.bleuRetrait} vs éteint ${retraitSombre?.bleuEteint}`,
      retraitSombre !== null && Math.abs(retraitSombre.bleuRetrait - retraitSombre.bleuEteint) < 10,
      { contrePreuve: true })

    await choisirOutil(page, 'gomme')
    await ouvrirPopover(page, '#btn-gomme')
    await studioGomme(page)
    const sabotee = await page.evaluate((id) => {
      const b = document.getElementById(id)
      const r = b?.closest('.reglage') ?? b?.parentElement
      if (r === undefined || r === null) return null
      const avant = r.style.display
      r.style.display = 'none'
      const c = getComputedStyle(r)
      const box = r.getBoundingClientRect()
      const vu = c.display !== 'none' && box.width > 0 && box.height > 0
      r.style.display = avant
      return { vu, display: c.display }
    }, ECHELLE.slice(1))
    j.cas('contre-preuve · « la rangée d’échelle est visible » DOIT tomber sur une rangée réellement cachée',
      'l’oracle voit une rangée à `display: none`',
      JSON.stringify(sabotee),
      sabotee !== null && sabotee.vu === true,
      { contrePreuve: true })

    j.cas('aucune erreur de page pendant tout le banc (le retrait touche `install`, donc l’ordre d’init)',
      '0 exception', `${erreurs.length} : ${erreurs.slice(0, 2).join(' | ')}`, erreurs.length === 0)

    /**
     * CE QUE CE BANC NE VOIT PAS, déclaré plutôt que tu (leçon n°122).
     */
    j.nonJoue('le rendu du retrait sous un STYLET (pas de `:hover` tactile)',
      '`:hover` n’existe pas au doigt ni au stylet posé : la nuance de survol de T8 est de notre côté seul, et le retrait de T9 n’en dépend pas — pour monter ce cas il faudrait un appareil tactile réel, hors de portée du harnais')
  } finally {
    await fermer()
  }
})
