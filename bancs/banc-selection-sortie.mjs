/**
 * BANC — L'OUTIL SÉLECTION : SON INDICATEUR ET SES SORTIES (T7, gate IA C.12,
 * arbitrage 2.2.3, geste C.9).
 *
 * Ce que Reda a écrit : « il reste activé quand il ne le faut pas, je dois
 * cliquer sur un autre outil pour le désactiver mais c'est pas forcément pris
 * en compte parfois » ; « même avec un Échap on ne peut pas en sortir ; sur
 * tablette je ferai comment » ; « la réaction du lasso puis du mode ligne, ça
 * n'a aucun sens ». C'est la règle UX du projet prise en défaut sur un MODE :
 * jamais d'état sans indicateur NI sortie.
 *
 * ─────────────────────────── CE QUI EST MESURÉ ───────────────────────────
 *
 * L'OUTIL se lit sur `tools.tool` ET sur la CLASSE que le bouton porte, côte à
 * côte : un écart entre ce que le modèle croit et ce que l'interface montre est
 * précisément la classe de bug de la leçon n°83, et c'est le SECOND qui décide
 * (« la règle UX porte sur l'état VISIBLE »). Les traits se comptent sur le
 * DOCUMENT (`strokes[]` moins les effacés, leçon n°48), jamais sur un mesh. Les
 * sorties se jouent par les VRAIS contrôles — la touche, le bouton — jamais par
 * un appel de façade : une sortie qu'on ne peut pas atteindre à la main n'est
 * pas une sortie.
 *
 * ⚠️ LA PRÉMISSE DU CAS (c) EST UNE MESURE, PAS UNE SUPPOSITION. Le brief
 * proposait « le bouton Annuler Échap, sans sélection, ferme l'outil ». Ce
 * bouton vit dans `#sel-commun`, que `syncSelectionBar` masque tant qu'aucune
 * sélection ne vit : sans clavier, il n'est donc PAS joignable dans l'état où
 * l'on veut sortir. Le cas mesure cette invisibilité avant d'asserter la sortie
 * réellement offerte à la tablette — le SECOND tap sur le bouton de l'outil.
 *
 *   ENCRE_URL=http://localhost:5174 npm run banc:selection-sortie
 */

import { frame, geste, jouer, ouvrir, relacher, segment } from './harnais.mjs'
import { choisirOutil, obstacle, recharger } from './pilote.mjs'

const W = 1280, H = 800
/** ⚠️ `?seed=1` et JAMAIS `?seed=0` : seul N ≥ 1 coupe la persistance — avec 0
 * le banc prendrait le verrou d'écriture du document de Reda (cf. les autres
 * bancs du dossier). */
const QUERY = process.env.BANC_QUERY ?? '?seed=1'

/**
 * UNE PHOTO DE L'ÉTAT, modèle ET interface dans le même objet.
 *
 * `barreCommun` est lu à part des autres : c'est LUI que la prémisse du cas (c)
 * interroge, et le lire sur le rectangle rendu (et non sur `style.display`)
 * couvre aussi le cas d'un parent masqué.
 */
const photo = (page) =>
  page.evaluate(() => {
    const cls = (id, c) => document.getElementById(id)?.classList.contains(c) === true
    const vu = (id) => {
      const el = document.getElementById(id)
      if (el === null) return false
      const r = el.getBoundingClientRect()
      return r.width > 0 && r.height > 0
    }
    const t = document.getElementById('toast')
    return {
      outil: window.__encre.tools.tool,
      S: cls('btn-selection', 'ouvert'),
      V: cls('btn-transform', 'ouvert'),
      brosse: cls('btn-brosse', 'actif'),
      gomme: cls('btn-gomme', 'actif'),
      barre: vu('selection-bar'),
      modes: vu('sel-modes'),
      barreCommun: vu('sel-commun'),
      annuler: vu('btn-sel-annuler'),
      ligneModele: window.__encre.modeLigne(),
      ligneVue: cls('btn-ligne', 'actif'),
      /**
       * LE RETRAIT EST UNE CLASSE DEPUIS LA T9, plus un `disabled` (arbitrage
       * 2.2.1 tranché en « atténuer ») : le bouton reste ALLUMÉ s'il est armé
       * — « je suis armé, mais pas ici » — et reste CLIQUABLE, parce qu'un
       * refus muet passe pour un bouton cassé. Les deux faits se lisent donc
       * séparément, et `ligneDis` garde la trace de l'ancien contrat : il doit
       * rester FAUX (leçon n°155 — un changement de contrat d'entrée impose de
       * rejouer le corpus qui partage ce posé).
       */
      ligneRetrait: cls('btn-ligne', 'hors-outil'),
      ligneDis: document.getElementById('btn-ligne')?.disabled === true,
      /**
       * L'ÉTAT DU BOUTON SE PROUVE AU RENDU (leçon n°83) : la classe et
       * l'attribut sont l'état APPLIQUÉ, le fond et l'opacité CALCULÉS sont
       * l'état VISIBLE — et c'est le second que la règle UX de Reda gouverne.
       * Le bug 9bis, c'était exactement ça : deux états opposés rendant
       * `rgb(42,42,46)` tous les deux.
       */
      ligneRendu: (() => {
        const el = document.getElementById('btn-ligne')
        if (el === null) return null
        const s = getComputedStyle(el)
        return `${s.backgroundColor} @${s.opacity}`
      })(),
      selection: window.__encre.state().selection,
      traits: window.__encre.strokes.filter((s) => !s.deleted).length,
      toast: t?.classList.contains('visible') === true ? t.textContent : '',
    }
  })

/** Le trait qu'on lassera — au milieu, loin de toute barre. */
async function traitTemoin(page, cdp) {
  await choisirOutil(page, 'stylo')
  const pts = segment(500, 400, 760, 400, 24, 0.6)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`trait témoin masqué : ${gene}`)
  await geste(cdp, pts)
  await frame(page, 4)
}

/** Un lasso franc AUTOUR du trait témoin, échantillonné comme un vrai geste. */
const CADRE = [[440, 330], [820, 330], [820, 470], [440, 470], [440, 335]]
function boucle(n = 10) {
  const out = []
  for (let i = 1; i < CADRE.length; i++) {
    const [x0, y0] = CADRE[i - 1]
    const [x1, y1] = CADRE[i]
    for (let k = 0; k <= n; k++) out.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, 0.5])
  }
  return out
}

const echap = async (page) => {
  await page.keyboard.press('Escape')
  await page.waitForTimeout(140)
  await frame(page, 2)
}

/** Le menu d'un calque, ouvert au clic droit, puis l'item PAR SON LIBELLÉ —
 * jamais par position (l'ordre du menu bouge à chaque tranche). Motif repris de
 * `banc-visee-calques.mjs`. */
async function menuCalque(page, libelle) {
  await page.click('#btn-calques')
  await page.waitForTimeout(200)
  const rang = await page.evaluate(() =>
    document.querySelector('#calques .rangée[data-stack]')?.dataset.stack ?? null)
  if (rang === null) throw new Error('aucune rangée de calque dans le panneau')
  await page.click(`#calques .rangée[data-stack="${rang}"] .nom`, { button: 'right' })
  await page.waitForTimeout(160)
  const pos = await page.evaluate((lib) => {
    const m = document.getElementById('calque-menu')
    if (m === null || m.style.display === 'none') return { erreur: 'menu fermé' }
    const b = [...m.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith(lib))
    if (b === undefined) return { erreur: `item « ${lib} » absent` }
    if (b.disabled) return { erreur: `item « ${lib} » désactivé` }
    const r = b.getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  }, libelle)
  if (pos.erreur !== undefined) throw new Error(`menu calque : ${pos.erreur}`)
  await page.mouse.click(pos.x, pos.y)
  await page.waitForTimeout(220)
  await frame(page, 3)
}

await jouer('BANC SÉLECTION — indicateur et sorties de l’outil S (T7)', async (j) => {
  const { page, cdp, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
  const erreurs = []
  page.on('pageerror', (e) => erreurs.push(String(e)))
  try {
    /* ─────────── (a) MODE LIGNE + LASSO — une sélection, zéro trait ─────────── */
    await recharger(page, { query: QUERY })
    await traitTemoin(page, cdp)
    await page.keyboard.press('a')
    await page.waitForTimeout(150)
    await frame(page, 2)
    const ligneSousBrosse = await photo(page)
    j.cas('a0 · prémisse · le mode ligne s’allume sous la brosse',
      'modèle ● · bouton ● · pleine encre',
      `modèle ${ligneSousBrosse.ligneModele} · bouton ${ligneSousBrosse.ligneVue} · retrait ${ligneSousBrosse.ligneRetrait}`,
      ligneSousBrosse.ligneModele && ligneSousBrosse.ligneVue && !ligneSousBrosse.ligneRetrait)

    await choisirOutil(page, 'selection')
    const sousS = await photo(page)
    /**
     * L'INDICATEUR NE PROMET PLUS CE QUE L'OUTIL NE FAIT PAS. Sous la sélection,
     * `ligneArmee` n'est jamais armé — la branche de sélection du `pointerdown`
     * sort par `return` bien avant le latch —, donc un bouton allumé y annonce
     * une droite que rien ne trace (leçon n°83 : l'état d'un indicateur se
     * prouve AU RENDU, et la règle UX de Reda porte sur l'état VISIBLE).
     *
     * ⚠️ LA T9 A RENVERSÉ LA FORME, PAS LE FOND (arbitrage 2.2.1, « atténuer »).
     * La T7 ÉTEIGNAIT la pastille et grisait par `disabled` : deux informations
     * perdues pour une, puisque le bouton ne disait plus qu'il restait armé
     * pour la prochaine brosse. Il garde donc sa pastille ET passe en retrait —
     * « armé, mais pas ici » — et il reste cliquable, son refus se disant par
     * un toast (`demanderModeLigne`). Ce que la promesse d'origine interdisait,
     * c'est un bouton allumé À PLEINE ENCRE : c'est cela que le cas mesure.
     */
    j.cas('a1 · sous l’outil S, le bouton « mode ligne » passe EN RETRAIT sans s’éteindre',
      'bouton ● mais atténué (`hors-outil`), non `disabled` — le modèle est gardé',
      `bouton ${sousS.ligneVue} · retrait ${sousS.ligneRetrait} · disabled ${sousS.ligneDis} · modèle ${sousS.ligneModele}`,
      sousS.ligneVue && sousS.ligneRetrait && !sousS.ligneDis && sousS.ligneModele)
    /** LE SECOND SIGNE, MESURÉ DES DEUX CÔTÉS (leçon n°83, bug 9bis) : une
     * bascule qui rend la MÊME chose des deux côtés ne prouve rien, quel que
     * soit l'état des classes. */
    j.cas('a1bis · et la bascule se VOIT : fond et opacité calculés diffèrent',
      'le rendu sous la brosse ≠ le rendu sous l’outil S',
      `brosse « ${ligneSousBrosse.ligneRendu} » · S « ${sousS.ligneRendu} »`,
      ligneSousBrosse.ligneRendu !== sousS.ligneRendu && sousS.ligneRendu !== null)

    const avantLasso = await photo(page)
    const g = boucle()
    const gene = await obstacle(page, g)
    if (gene !== null) throw new Error(`lasso masqué : ${gene}`)
    await geste(cdp, g)
    await frame(page, 4)
    const apresLasso = await photo(page)
    j.cas('a2 · mode ligne allumé, le lasso SÉLECTIONNE et ne pose aucun trait',
      'Δ traits = 0 · sélection = 1',
      `traits ${avantLasso.traits} → ${apresLasso.traits} · sélection ${apresLasso.selection}`,
      apresLasso.traits === avantLasso.traits && apresLasso.selection === 1)

    /* ─────────── (b) ÉCHAP ×2 SANS SÉLECTION → RETOUR À LA BROSSE ─────────── */
    /**
     * LA CHAÎNE D'ÉCHAP FAIT UNE CHOSE À LA FOIS, et la sortie de l'outil est la
     * DERNIÈRE de la file : le premier Échap défait la sélection (et, ici, le
     * mode ligne, que la chaîne désarme déjà sans consommer la touche) ; le
     * second n'a plus rien à défaire et rend la pointe.
     */
    await echap(page)
    const echap1 = await photo(page)
    j.cas('b1 · Échap #1 avec une sélection : elle tombe, l’outil RESTE',
      'sélection 0 · outil lasso · pastille S ●',
      `sélection ${echap1.selection} · outil ${echap1.outil} · S ${echap1.S}`,
      echap1.selection === 0 && echap1.outil === 'lasso' && echap1.S)

    await echap(page)
    const echap2 = await photo(page)
    j.cas('b2 · Échap #2 sans sélection : l’outil se QUITTE, la brosse revient',
      'outil pen · pastille S · · bouton brosse ● · barre de sélection masquée · toast',
      `outil ${echap2.outil} · S ${echap2.S} · brosse ${echap2.brosse} · barre ${echap2.barre} · toast « ${echap2.toast} »`,
      echap2.outil === 'pen' && !echap2.S && echap2.brosse && !echap2.barre && echap2.toast !== '')

    /* ── (g) LE MODE LIGNE ET LA SORTIE NE SE VOLENT PAS LA TOUCHE ── */
    /**
     * Le cas que la garde du chemin chaud a trouvé, et il naît de l'INTERACTION
     * des deux correctifs : le verdict d'Échap lisait le MODÈLE du mode ligne
     * pendant que le bouton montre le DÉRIVÉ. Mode allumé sous une brosse puis
     * un tap sur S, Échap annonçait « Mode ligne quitté » pour un bouton déjà
     * éteint ET refusait de sortir — deux Échap au lieu d'un, c'est-à-dire la
     * plainte C.12 recréée. Le mode doit survivre à la sortie et se rallumer
     * avec la brosse : c'est la propriété que le cas mesure à l'arrivée.
     */
    await recharger(page, { query: QUERY })
    await traitTemoin(page, cdp)
    await page.keyboard.press('a')
    await page.waitForTimeout(150)
    await choisirOutil(page, 'selection')
    await frame(page, 2)
    const avantUnSeul = await photo(page)
    await echap(page)
    const unSeul = await photo(page)
    j.cas('g1 · mode ligne allumé puis outil S : UN SEUL Échap rend la pointe',
      'outil pen · pastille S · · mode ligne de nouveau affiché ET non grisé · modèle intact',
      `outil ${unSeul.outil} · S ${unSeul.S} · bouton ${unSeul.ligneVue} · retrait ${unSeul.ligneRetrait}` +
        ` · modèle ${unSeul.ligneModele} (sous S : retrait ${avantUnSeul.ligneRetrait}, modèle ${avantUnSeul.ligneModele})`,
      unSeul.outil === 'pen' && !unSeul.S && unSeul.ligneVue && !unSeul.ligneRetrait &&
        unSeul.ligneModele && avantUnSeul.ligneModele && avantUnSeul.ligneRetrait)

    /**
     * ET LA TOUCHE `a` DIT LA VÉRITÉ SOUS LE GRISAGE. Avant T7, `a` sous le lasso
     * armait le mode en annonçant « chaque trait est une droite » pendant que le
     * bouton restait ÉTEINT : un état armé INVISIBLE et une promesse que l'outil
     * ne tient pas. Depuis T9 (garde), le bouton montre le MODÈLE, atténué là où
     * le mode n'agit pas, et `a` bascule sous tout outil comme ses deux voisins
     * (verrou d'épaisseur, accroche) : le mode s'ARME, le bouton s'allume EN
     * RETRAIT, et le toast dit « armé » — jamais « droite » à un outil qui n'en
     * trace pas. L'oracle porte sur les DEUX moitiés : l'état est visible, et
     * rien n'est promis.
     */
    await recharger(page, { query: QUERY })
    await traitTemoin(page, cdp)
    await choisirOutil(page, 'selection')
    const avantA = await photo(page)
    await page.keyboard.press('a')
    await page.waitForTimeout(180)
    await frame(page, 2)
    const apresA = await photo(page)
    j.cas('g2 · touche « a » sous l’outil S : le mode s’ARME et se VOIT (allumé, en retrait), rien n’est promis',
      'modèle basculé · bouton allumé ET en retrait · le toast dit « armé » et ne promet pas de droite',
      `modèle ${avantA.ligneModele} → ${apresA.ligneModele} · bouton ${apresA.ligneVue}` +
        ` · retrait ${apresA.ligneRetrait} · toast « ${apresA.toast} »`,
      apresA.ligneModele === !avantA.ligneModele && apresA.ligneVue === apresA.ligneModele &&
        apresA.ligneRetrait && apresA.toast.includes('armé') && !apresA.toast.includes('droite'))

    /* ─────────── (c) SORTIE SANS CLAVIER — le second tap sur S ─────────── */
    await recharger(page, { query: QUERY })
    await traitTemoin(page, cdp)
    await choisirOutil(page, 'selection')
    const sansSel = await photo(page)
    /** La prémisse qui DISQUALIFIE le bouton « Annuler Échap » comme sortie de
     * tablette : sans sélection, il n'est pas à l'écran. */
    j.cas('c0 · prémisse · sans sélection, « Annuler Échap » n’est PAS à l’écran',
      'le groupe commun de la barre est masqué, bouton compris',
      `commun ${sansSel.barreCommun} · bouton ${sansSel.annuler} · barre ${sansSel.barre}`,
      !sansSel.barreCommun && !sansSel.annuler && sansSel.barre)

    await page.click('#btn-selection')
    await page.waitForTimeout(160)
    await frame(page, 2)
    const secondTap = await photo(page)
    const popovers = await page.evaluate(() =>
      [...document.querySelectorAll('#brosses, #calques, #palette, #sel-reglages, #sel-plus')]
        .filter((e) => e.classList.contains('ouvert'))
        .map((e) => e.id))
    /**
     * LE MOTIF PROCREATE, celui que `#btn-brosse` porte déjà : re-taper l'outil
     * ACTIF le quitte. Le second membre est la garde de la leçon n°145 — sur les
     * brosses, ce même second tap OUVRE la bibliothèque ; ici il ne doit rien
     * ouvrir du tout, sinon la sortie serait un piège.
     */
    j.cas('c1 · second tap sur le bouton S : l’outil se quitte, et rien ne s’ouvre',
      'outil pen · pastille S · · aucun popover ouvert',
      `outil ${secondTap.outil} · S ${secondTap.S} · brosse ${secondTap.brosse} · popovers ${JSON.stringify(popovers)}`,
      secondTap.outil === 'pen' && !secondTap.S && secondTap.brosse && popovers.length === 0)

    /* ─────────── (d) « SÉLECTIONNER LE CONTENU » ALLUME L'OUTIL ─────────── */
    await recharger(page, { query: QUERY })
    await traitTemoin(page, cdp)
    const avantMenu = await photo(page)
    await menuCalque(page, 'Sélectionner le contenu')
    const apresMenu = await photo(page)
    j.cas('d1 · « Sélectionner le contenu » allume l’outil S et montre sa barre',
      'outil lasso · pastille S ● · barre ● · onglets de mode ● · sélection > 0',
      `outil ${apresMenu.outil} · S ${apresMenu.S} · barre ${apresMenu.barre}` +
        ` · modes ${apresMenu.modes} · sélection ${apresMenu.selection} (avant ${avantMenu.selection})`,
      apresMenu.outil === 'lasso' && apresMenu.S && apresMenu.barre && apresMenu.modes &&
        apresMenu.selection > 0)

    /* ─────────── (e) CHANGEMENT D'OUTIL PENDANT UN GESTE ─────────── */
    await recharger(page, { query: QUERY })
    await traitTemoin(page, cdp)
    await choisirOutil(page, 'selection')
    const enCours = boucle()
    await geste(cdp, enCours.slice(0, 20), { sansRelache: true })
    await frame(page, 2)
    await page.click('#btn-gomme')
    await page.waitForTimeout(160)
    await frame(page, 2)
    const pendant = await photo(page)
    /**
     * LE REFUS SE DIT (règle UX de Reda). Muet, il serait indiscernable d'un
     * bouton cassé — c'est exactement la plainte C.12 (« pas forcément pris en
     * compte »). Et le geste garde son outil : `select` appelle `clearSelection`,
     * qui annulerait le tracé sous la main (le verrou que le CLAVIER porte
     * depuis la 4.2 et que les boutons ne portaient pas).
     */
    j.cas('e1 · clic d’outil PENDANT un lasso : refusé, et le refus est ANNONCÉ',
      'outil lasso conservé · un toast le dit',
      `outil ${pendant.outil} · gomme ${pendant.gomme} · toast « ${pendant.toast} »`,
      pendant.outil === 'lasso' && !pendant.gomme && pendant.toast !== '')

    const fin = enCours[19]
    await relacher(cdp, fin[0], fin[1])
    await frame(page, 4)
    await page.click('#btn-gomme')
    await page.waitForTimeout(160)
    await frame(page, 2)
    const apresGeste = await photo(page)
    j.cas('e2 · le MÊME clic après le relâché est pris, et la barre s’en va',
      'outil eraser · bouton gomme ● · barre de sélection masquée',
      `outil ${apresGeste.outil} · gomme ${apresGeste.gomme} · barre ${apresGeste.barre} · S ${apresGeste.S}`,
      apresGeste.outil === 'eraser' && apresGeste.gomme && !apresGeste.barre && !apresGeste.S)

    /* ─────────────────────────── CONTRE-PREUVES ─────────────────────────── */
    /**
     * Chacune capture SA grandeur AU MOMENT de son cas (leçon n°120) : une
     * contre-preuve qui relirait l'état du monde à la fin du banc deviendrait
     * complaisante dès qu'un cas voisin change ce monde.
     */
    await recharger(page, { query: QUERY })
    await traitTemoin(page, cdp)
    await choisirOutil(page, 'selection')
    const cp1 = await photo(page)
    await page.click('#btn-gomme')
    await page.waitForTimeout(160)
    await frame(page, 2)
    const cp1apres = await photo(page)
    j.cas('CP1 · « hors geste aussi, le bouton d’outil est refusé »',
      'l’outil resterait lasso alors qu’aucun geste ne court',
      `outil ${cp1.outil} → ${cp1apres.outil}`,
      cp1apres.outil === 'lasso', { contrePreuve: true })

    await recharger(page, { query: QUERY })
    await traitTemoin(page, cdp)
    const cp2avant = await photo(page)
    await page.click('#btn-selection')
    await page.waitForTimeout(160)
    await frame(page, 2)
    const cp2 = await photo(page)
    j.cas('CP2 · « le PREMIER tap sur S ferme l’outil, comme le second »',
      'l’outil resterait une brosse après un tap qui doit l’OUVRIR',
      `outil ${cp2avant.outil} → ${cp2.outil} · S ${cp2.S}`,
      cp2.outil !== 'lasso', { contrePreuve: true })

    // DÉCOR NEUF, et c'est une règle : une contre-preuve qui hérite de l'état
    // laissé par le cas précédent dépend de l'ORDRE des cas (leçons n°102 et
    // n°120). Celle-ci a justement rougi-faux sur cet héritage.
    await recharger(page, { query: QUERY })
    await traitTemoin(page, cdp)
    await choisirOutil(page, 'selection')
    await geste(cdp, boucle())
    await frame(page, 4)
    const cp3avant = await photo(page)
    await echap(page)
    const cp3 = await photo(page)
    j.cas('CP3 · « le premier Échap, sélection vivante, quitte DÉJÀ l’outil »',
      'l’outil serait une brosse après un Échap qui ne doit que désélectionner',
      `sélection ${cp3avant.selection} → ${cp3.selection} · outil ${cp3.outil}`,
      cp3.outil !== 'lasso', { contrePreuve: true })

    j.cas('f · aucune exception de page sur tout le banc', '0 exception',
      `${erreurs.length} · ${JSON.stringify(erreurs)}`, erreurs.length === 0)
  } finally {
    await fermer()
  }
})
