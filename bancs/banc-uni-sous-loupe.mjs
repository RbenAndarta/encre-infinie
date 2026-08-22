/**
 * BANC — UN TRAIT DU CHAMP SOUS UNE LOUPE QUI COUVRE L'ÉCRAN (dette B40,
 * ROUGE CONNU tant qu'elle est ouverte).
 *
 * ⚠️ **CE BANC A ÉTÉ RENOMMÉ ET RECADRÉ APRÈS QUE REDA A CONTREDIT SA PREMIÈRE
 * VERSION**, et c'est lui qui avait raison. Elle s'appelait « dessiner dans
 * l'uni » et accusait un défaut BEAUCOUP plus large que le réel : la mesure
 * discriminante montre que **le défaut ne suit pas l'uni, il suit le RÉGIME du
 * trait ancien**. Trois montages, tous « écran entièrement dans l'uni »
 * (prémisse vérifiée : encre 20 000 · papier 0), rejoués au bit :
 *
 *   ancien SOUS LOUPE (A 4,5e8 ≫ seuil 8,4e5) → trait frais **0 px, INVISIBLE**
 *   ancien AU CHAMP   (A 2,4e2 ≪ seuil)       → trait frais **103 px, VISIBLE**
 *   ancien AU CHAMP, posé en profondeur (« à la Reda », zoomₐ 10^3)
 *                                             → trait frais **103 px, VISIBLE**
 *
 * Les deux premiers ont le MÊME uni, le MÊME zoomₐ (10^6), le MÊME `drawZoom`,
 * la MÊME épaisseur écran (6e6 px) : **la seule variable est le point de pivot
 * du zoom**, qui décide de `A = |origine − caméra| × zoom`, donc du régime.
 * Viser l'EXTRÉMITÉ du trait éloigne la caméra de son ancre et déclenche la
 * loupe ; viser son ORIGINE la garde au champ.
 *
 * LE DÉFAUT RÉEL, tel que ce banc le mesure : **un trait cuit dans le CHAMP est
 * invisible quand un trait ancien passé sur MESH DE LOUPE couvre l'écran.** Il
 * est cuit (`dansChamp true`) : ce n'est ni la persistance ni le document.
 * C'est la famille n°27 — une règle doit valoir dans TOUS les modes de rendu —
 * et le code nomme lui-même le piège : « l'`order` est cuit dans TROIS
 * structures (le `zIndex` d'un mesh individuel, la profondeur par sommet d'un
 * slot de chunk, l'ordre d'une tuile) ; en oublier une laisserait un mode
 * empiler autrement que les deux autres ».
 *
 * ⚠️ **CE QUE CE BANC N'ACCUSE PLUS, ET POURQUOI ÇA COMPTE** : dessiner dans
 * l'uni MARCHE dès que le trait ancien est au champ — c'est-à-dire dans le
 * geste réel de Reda, qui pose ses traits à la profondeur où il les regarde
 * (son nd 33 : `drawZoom` médian 5,3e8 regardé à 2,47e8, soit zoomₐ ≈ 0,47,
 * aucun besoin de loupe). La philosophie du projet n'est pas cassée. Un rouge
 * qui aurait promis le contraire aurait fait chercher une cause inexistante.
 *
 * ⚠️ **CE BANC EST ÉCRIT AVANT LE REMÈDE, ET C'EST VOULU** : un rouge connu
 * posé avant devient vert SANS RÉÉCRITURE le jour où l'on corrige, ce qui est
 * la seule façon d'être sûr que le remède a agi sur le défaut décrit. Motif
 * `⌛ ROUGE CONNU` de B21 dans `banc-loupe-noeud` : ce rouge est LÉGITIME et
 * MARQUÉ — il ne doit ni verdir par accident, ni être compté OK.
 *
 * ═══ L'ORACLE, ET POURQUOI C'EST LE SEUL QUI TIENNE ═══
 * Il pose le trait frais dans une COULEUR DIFFÉRENTE de l'uni et compte les
 * pixels DE CETTE TEINTE. Six oracles ont menti avant lui sur cette question,
 * et AUCUN n'a été démasqué par relecture :
 *  1. `px` comparé à une référence prise À L'ÉCRAN — au fond du zoom l'écran
 *     EST l'encre, donc il compare l'encre à l'encre (papier 5 000 / coin 0) ;
 *  2. le DELTA de pixels — l'encre est OPAQUE (`alpha 1`), quatre traits
 *     superposés rendent `28,28,30` CONSTANT à zoom 1 : il dirait « invisible »
 *     sur un moteur parfait ;
 *  3. la RECOLORATION (`field.recolor`) — aveugle : 0 pixel changé à zoom 1 ;
 *  4. « apparaît-il au DÉZOOM ? » — INVALIDE : le trait y devient sous-pixel ;
 *  5. un cas « sur le papier » qui ne déplaçait pas la caméra — sa prémisse
 *     affichée l'a dit (« papier 0 » avant le tracé) ;
 *  6. le MONTAGE de la v1 de ce banc : son trait de garde, tracé à zoom 1 donc
 *     épais de 6 unités MONDE, couvrait tout l'écran à 10^6 — les prémisses
 *     l'ont dit (« encre 0 · papier 0 »), pas la relecture.
 * ⚠️ Et il ne compte JAMAIS « non-fond » : l'oracle saturerait (`px 20000` =
 * 100 × 200 échantillons) et ne distinguerait pas le trait frais de l'uni.
 */

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'

/** `COULEURS[0]`, `[1]` et `[5]` de `palette.ts`. Le blanc papier y porte le
 * commentaire « utile pour dessiner dans l'encre » : la fonctionnalité que ce
 * banc borne est explicitement prévue. */
const ENCRE = '#1c1c1e'
const ROUGE = '#e04a3f'
const PAPIER = '#f7f5f0'

const dodo = async (page, ms = 260) => {
  await page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
  await frame(page, 4)
}

/**
 * Choisir une couleur PAR LE GESTE — pastille, onglet « Palettes », swatch.
 * Aucune API n'est exposée pour ce banc : événements de confiance, le chemin de
 * l'utilisateur.
 * ⚠️ L'ONGLET EST OBLIGATOIRE : le panneau s'ouvre sur « Disque », et les
 * swatches n'existent dans le DOM qu'une fois « Palettes » ouvert. La garde de
 * non-vacuité l'a dit au premier essai (« 0 swatch vue ») — un geste qui ne
 * mord pas est indistinguable d'un moteur qui refuse.
 */
const choisirCouleur = async (page, hex) => {
  await page.click('#btn-couleur')
  await dodo(page, 200)
  const onglet = page.locator('button[title="Onglet Palettes"]')
  if ((await onglet.count()) > 0) { await onglet.first().click(); await dodo(page, 200) }
  const sw = page.locator(`.cc-swatch[title*="${hex}"]`)
  if ((await sw.count()) === 0) return false
  await sw.first().click()
  await dodo(page, 200)
  await page.keyboard.press('Escape')
  await dodo(page, 160)
  return true
}

/** Les pixels de la TEINTE demandée, par l'EXPORT (n°121) — jamais « non-fond ». */
const pxTeinte = (page, hex) =>
  page.evaluate(async (h) => {
    const E = window.__encre
    const r = await E.exporter({ cadre: 'vue', telecharger: false })
    if (!r.ok) return -1
    const c = [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
    let n = 0
    for (let y = 200; y < 600; y += 4) for (let x = 440; x < 1240; x += 4) {
      const q = E.exportPixel(x, y)
      if (q && Math.max(Math.abs(q[0] - c[0]), Math.abs(q[1] - c[1]), Math.abs(q[2] - c[2])) <= 40) n++
    }
    return n
  }, hex)

/**
 * LE RÉGIME DU TRAIT ANCIEN, NOMMÉ ET NON SUPPOSÉ — c'est la grandeur qui
 * décide, et sans elle on ne sait pas de quel monde on parle. Un seul trait
 * ancien par montage : le compte d'arêtes actives suffit à distinguer l'arête
 * de la loupe ordinaire (idiome de `banc-loupe-noeud`).
 */
const regimeAncien = (page, id) =>
  page.evaluate((i) => {
    const E = window.__encre
    const s = E.strokes[i]
    const re = E.reancrage()
    const sousLoupe = s.loupe === true
    let A = -1
    let za = -1
    if (E.camera.poserVue(s.nd ?? 0)) {
      const c = E.camera
      A = Math.max(Math.abs(s.originX - c.vueX), Math.abs(s.originY - c.vueY)) * c.vueZoom
      za = c.vueZoom / s.drawZoom
    }
    return {
      nom: !sousLoupe ? 'CHAMP' : re.aretes > 0 ? 'ARÊTE' : 'LOUPE',
      A, za, seuil: re.seuilHaut, actifs: re.actifs, aretes: re.aretes,
      drawZoom: s.drawZoom,
      epaisseurEcran: (s.brush.size * E.camera.zoom) / s.drawZoom,
    }
  }, id)

/** Le trait FRAIS : sa teinte et sa présence AU DOCUMENT. */
const traitFrais = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    const s = E.strokes.filter((x) => x && !x.deleted).pop()
    const nd = s.nd ?? 0
    return { color: String(s.color).toLowerCase(), dansChamp: E.stack.fieldFor(s.layerId, nd).has(s.id) }
  })

await jouer('BANC — un trait du CHAMP sous une LOUPE qui couvre l’écran (B40)', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1' })
  try {
    const tracer = async () => {
      await geste(cdp, segment(400, 300, 880, 300, 12), { type: 'pen' })
      await dodo(page, 300)
    }

    /**
     * UN MONTAGE COMPLET, sur son propre coin de monde.
     * @param pivotX l'abscisse ÉCRAN vers laquelle on zoome — c'est ELLE qui
     * décide du régime : viser l'extrémité du trait (850) éloigne la caméra de
     * son ancre et fait exploser `A` ; viser son origine (400) la garde au champ.
     */
    const montage = async (cx, cy, pivotX, avant, apres) => {
      await page.evaluate(([x, y]) => { window.__encre.teleporter(0, x, y, 1) }, [cx, cy])
      await dodo(page, 350)
      await choisirCouleur(page, ENCRE)
      for (const f of avant) { await page.evaluate((k) => { window.__encre.camera.zoomAtDirect(640, 300, k) }, f); await dodo(page, 220) }
      await tracer()
      const idAncien = await page.evaluate(() => window.__encre.strokes.filter((x) => x && !x.deleted).pop().id)
      for (const f of apres) { await page.evaluate(([k, p]) => { window.__encre.camera.zoomAtDirect(p, 300, k) }, [f, pivotX]); await dodo(page, 220) }
      const uni = await pxTeinte(page, ENCRE)
      const papier = await pxTeinte(page, PAPIER)
      const reg = await regimeAncien(page, idAncien)
      await choisirCouleur(page, ROUGE)
      await tracer()
      return { uni, papier, reg, frais: await traitFrais(page), rouge: await pxTeinte(page, ROUGE) }
    }

    /* ═══ LA GARDE DE NON-VACUITÉ DE L'ORACLE — À ZOOM 1, ET AVANT TOUT ═══
     * Là où la réponse est CONNUE. Un oracle neuf qui n'a pas prouvé qu'il voit
     * son sujet ne vaut rien (n°129), et c'est cette garde — pas la relecture —
     * qui a arrêté trois conclusions fausses. BLOQUANTE. */
    await tracer()
    const okCouleur = await choisirCouleur(page, ROUGE)
    await tracer()
    const tG = await traitFrais(page)
    const rougeG = await pxTeinte(page, ROUGE)
    const garde = j.cas(
      'GARDE · l’oracle VOIT sa cible à zoom 1 — le geste de couleur mord, et la teinte se compte (sans quoi TOUT ce qui suit serait nul)',
      `le trait posé porte ${ROUGE} ET l’oracle compte des pixels de cette teinte`,
      okCouleur ? `couleur ${tG.color} · px ${ROUGE} = ${rougeG}` : 'LE GESTE DE COULEUR N’A PAS MORDU',
      okCouleur && tG.color === ROUGE && rougeG > 0,
    )
    if (!garde) return

    /* ═══ M1 — L'ANCIEN SOUS LOUPE (pivot sur son EXTRÉMITÉ) ═══ */
    const m1 = await montage(1e5, 1e5, 850, [], [10, 10, 10, 10, 10, 10])
    j.note(`M1 · ancien ${m1.reg.nom} · A ${m1.reg.A.toExponential(1)} (seuil ${m1.reg.seuil.toExponential(1)}) · zoomₐ ${m1.reg.za.toExponential(1)} · loupes ${m1.reg.actifs} · uni ${m1.uni}/${m1.papier} · ROUGE ${m1.rouge}`)
    const premisseM1 = j.cas(
      'prémisse M1 · l’écran est DANS L’UNI **et** le trait ancien est passé SOUS LOUPE — les deux moitiés du monde que ce cas décrit',
      'uni plein (aucun papier) ET régime LOUPE (A > seuil d’entrée)',
      `uni ${m1.uni} · papier ${m1.papier} · régime ${m1.reg.nom} · A ${m1.reg.A.toExponential(1)} > ${m1.reg.seuil.toExponential(1)}`,
      m1.uni > 19000 && m1.papier === 0 && m1.reg.nom === 'LOUPE',
    )
    j.cas(
      'B40 · sous une LOUPE qui couvre l’écran, le trait frais du CHAMP est RENDU (aujourd’hui : 0 px de sa teinte, alors qu’il est cuit au champ)',
      `au moins un pixel de ${ROUGE}`,
      `px ${ROUGE} = ${m1.rouge} · dansChamp ${m1.frais.dansChamp}`,
      premisseM1 && m1.rouge > 0,
      { dette: 'B40' },
    )

    /* ═══ M2 — LE MÊME UNI, MAIS L'ANCIEN RESTE AU CHAMP (pivot sur son ORIGINE)
     * C'est LUI qui borne le défaut, et qui donne raison à Reda. ═══ */
    const m2 = await montage(3e5, 3e5, 400, [], [10, 10, 10, 10, 10, 10])
    j.note(`M2 · ancien ${m2.reg.nom} · A ${m2.reg.A.toExponential(1)} · zoomₐ ${m2.reg.za.toExponential(1)} · loupes ${m2.reg.actifs} · uni ${m2.uni}/${m2.papier} · ROUGE ${m2.rouge}`)
    const premisseM2 = j.cas(
      'prémisse M2 · MÊME uni, MÊME zoomₐ, MÊME épaisseur — mais l’ancien est resté AU CHAMP (seule la cible du zoom a changé)',
      'uni plein, régime CHAMP, et un zoomₐ égal à celui de M1',
      `uni ${m2.uni} · papier ${m2.papier} · régime ${m2.reg.nom} · A ${m2.reg.A.toExponential(1)} · zoomₐ ${m2.reg.za.toExponential(1)} (M1 : ${m1.reg.za.toExponential(1)})`,
      m2.uni > 19000 && m2.papier === 0 && m2.reg.nom === 'CHAMP' &&
        Math.abs(Math.log10(m2.reg.za) - Math.log10(m1.reg.za)) < 0.5,
    )
    j.cas(
      'B40 · LA FRONTIÈRE — dans le MÊME uni, si l’ancien est au CHAMP, le trait frais est VISIBLE : le défaut suit le RÉGIME, pas l’uni (c’est ce que Reda affirmait, et il avait raison)',
      `des pixels de ${ROUGE}, dans un uni identique à celui de M1`,
      `px ${ROUGE} = ${m2.rouge} (M1 : ${m1.rouge}) · dansChamp ${m2.frais.dansChamp}`,
      premisseM2 && m2.rouge > 0,
    )

    /* ═══ M3 — LE MONDE DE REDA : l'ancien POSÉ en profondeur, zoomₐ modeste ═══ */
    const m3 = await montage(6e5, 6e5, 640, [10, 10, 10, 10, 10, 10], [10, 10, 10])
    j.note(`M3 · ancien ${m3.reg.nom} · drawZoom ${m3.reg.drawZoom.toExponential(1)} · zoomₐ ${m3.reg.za.toExponential(1)} · uni ${m3.uni}/${m3.papier} · ROUGE ${m3.rouge}`)
    j.cas(
      'B40 · LE GESTE DE REDA — un trait POSÉ à la profondeur où on le regarde n’a pas besoin de loupe, et l’on dessine dedans sans rien perdre (son nd 33 : drawZoom 5,3e8 regardé à 2,47e8)',
      'ancien au CHAMP avec un zoomₐ modeste, et trait frais visible dans son uni',
      `régime ${m3.reg.nom} · zoomₐ ${m3.reg.za.toExponential(1)} · uni ${m3.uni} · px ${ROUGE} = ${m3.rouge}`,
      m3.uni > 19000 && m3.reg.nom === 'CHAMP' && m3.rouge > 0,
    )

    /* ═══ L'INVARIANT QUI DIT CE QUE LE DÉFAUT N'EST PAS ═══ */
    j.cas(
      'B40 · le trait n’est JAMAIS perdu — il est cuit au champ dans les TROIS montages (ce n’est ni la persistance ni le document : c’est le RENDU)',
      '`dansChamp` vrai partout, y compris là où rien ne s’affiche',
      `M1 ${m1.frais.dansChamp} · M2 ${m2.frais.dansChamp} · M3 ${m3.frais.dansChamp}`,
      m1.frais.dansChamp && m2.frais.dansChamp && m3.frais.dansChamp,
    )

    /* ═══ CONTRE-PREUVE — l'oracle sait-il rendre ZÉRO ? Elle porte sur
     * l'INSTRUMENT (n°104), pas sur le sujet. ═══ */
    await page.evaluate(() => { window.__encre.teleporter(0, 9e5, 9e5, 1) })
    await dodo(page, 500)
    const rougeVide = await pxTeinte(page, ROUGE)
    j.cas(
      'CP · loin de toute encre, l’oracle de TEINTE rend zéro',
      `px ${ROUGE} > 0 sur du papier vierge (un compteur qui accepte le fond dirait oui)`,
      `px ${ROUGE} = ${rougeVide}`,
      rougeVide > 0,
      { contrePreuve: true },
    )

    j.cas('aucune erreur de page', '0 pageerror', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
  } finally {
    await fermer()
  }
})
