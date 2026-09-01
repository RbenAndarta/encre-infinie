/**
 * BANC — UN TRAIT DU CHAMP SOUS UNE LOUPE QUI COUVRE L'ÉCRAN : L'ÉCRAN LE
 * MONTRE, ET **L'EXPORT AUSSI** (dette B54 — SOLDÉE, ce banc en est la preuve).
 *
 * ✅ **REMÈDE LIVRÉ** : `Exporteur.capturerCanvas` (src/exporter.ts) alloue
 * lui-même la cible d'extraction et lui pose son tampon de profondeur, que
 * `extract` ne demande jamais. Le cas B54 ci-dessous est passé de `export 0 px ·
 * ÉCRAN 109 px` à `export 103 px · ÉCRAN 109 px` SANS être réécrit — c'est très
 * exactement ce que le motif « rouge connu écrit avant le remède » achetait.
 * Tout ce qui suit décrit le monde D'AVANT, et reste vrai comme histoire.
 *
 * ═══════════════ CE BANC A ACCUSÉ LE MOTEUR PENDANT UNE JOURNÉE ═══════════════
 * Il s'est appelé « dessiner dans l'uni », puis « un trait du champ sous une
 * loupe », et il a porté un rouge nommé B40 qui disait : *le trait frais n'est
 * pas rendu*. **C'était faux.** Le trait frais est rendu, il l'a toujours été,
 * et **Reda avait raison depuis le premier jour** — on peut dessiner dans l'uni
 * au fond du zoom, y compris sous une loupe qui couvre tout l'écran.
 *
 * Ce que le banc mesurait n'était pas l'écran : c'était l'EXPORT. Sur le même
 * montage, au même instant, avec le même critère de teinte :
 *
 *     export   0 px          ÉCRAN   109 px
 *
 * Et le mécanisme, isolé en forçant la profondeur du trait du dessous au plus
 * proche sur deux traits superposés :
 *
 *     export 104 → 104  (Δ 0)        l'export IGNORE la profondeur
 *     ÉCRAN  109 → 0    (Δ −109)     l'écran l'APPLIQUE
 *
 * `exporter()` finit sur `r.extract.canvas()` — un rendu vers TEXTURE, dont la
 * cible n'a pas de tampon de profondeur. L'ordre de dessin y décide seul, donc
 * le mesh de loupe, dessiné après le champ (conteneurs à l'index 1 et 2 d'un
 * parent à `sortableChildren` faux, ordre voulu et documenté dans `layers.ts`),
 * recouvre le trait frais. **À l'écran, la profondeur départage correctement**
 * — les deux structures partagent bien leur passe (même `renderGroup`, aucun
 * filtre, aucun cache : mesuré).
 *
 * ⚠️ **LE DÉFAUT ÉTAIT DONC RÉEL, MAIS AILLEURS, ET IL TOUCHAIT REDA** : c'est
 * le bouton « Exporter » qui passe par ce chemin. **Ce qu'il exportait pouvait
 * ne pas être ce qu'il voyait** (dette B54). Ce banc en a été le témoin, puis
 * la preuve du remède.
 *
 * ⚠️ **CE BANC A ÉTÉ RENOMMÉ ET RECADRÉ APRÈS QUE REDA A CONTREDIT SA PREMIÈRE
 * VERSION**, et c'est lui qui avait raison. Elle s'appelait « dessiner dans
 * l'uni » et accusait un défaut BEAUCOUP plus large que le réel : la mesure
 * discriminante montre que **le défaut ne suit pas l'uni, il suit le RÉGIME du
 * trait ancien**. Trois montages, tous « écran entièrement dans l'uni »
 * (prémisse vérifiée : encre 20 000 · papier 0), rejoués au bit :
 *
 *   ancien SOUS LOUPE (A 4,5e8 ≫ seuil 8,4e5) → **0 px à l'export, 109 à l'écran**
 *   ancien AU CHAMP   (A 2,4e2 ≪ seuil)       → 103 px, aux DEUX cibles
 *   ancien AU CHAMP, posé en profondeur (« à la Reda », zoomₐ 10^3)
 *                                             → 103 px, aux DEUX cibles
 *
 * Les trois ont le MÊME uni ; les deux premiers ont en plus le MÊME zoomₐ
 * (10^6), le MÊME `drawZoom`, la MÊME épaisseur écran : **la seule variable est
 * le point de pivot du zoom**, qui décide de `A = |origine − caméra| × zoom`,
 * donc du régime. Viser l'EXTRÉMITÉ du trait éloigne la caméra de son ancre et
 * déclenche la loupe ; viser son ORIGINE la garde au champ.
 *
 * Ce découpage garde toute sa valeur, mais il ne dit plus ce qu'on croyait :
 * **le régime décide de la présence d'un MESH INDIVIDUEL à l'écran**, et c'est
 * cette présence — pas l'uni, pas le zoom — qui déclenche l'écart entre les
 * deux cibles de rendu. Là où tout est au champ, l'ordre d'insertion EST l'ordre
 * de création (invariant n°40) et l'absence de profondeur ne se voit pas : c'est
 * exactement pourquoi le défaut d'export a pu vivre si longtemps sans témoin.
 *
 * ⚠️ **CE QUE CE BANC N'A JAMAIS EU LE DROIT D'ACCUSER** : le dessin. Dessiner
 * dans l'uni marche dans TOUS les régimes, y compris sous loupe. Le geste réel
 * de Reda (son nd 33 : `drawZoom` médian 5,3e8 regardé à 2,47e8, soit zoomₐ
 * ≈ 0,47) n'a même pas besoin de loupe. La philosophie du projet n'a jamais été
 * en cause.
 *
 * ⚠️ **CE BANC A ÉTÉ ÉCRIT AVANT LE REMÈDE, ET C'ÉTAIT VOULU** : un rouge connu
 * posé avant devient vert SANS RÉÉCRITURE le jour où l'on corrige, ce qui est
 * la seule façon d'être sûr que le remède a agi sur le défaut décrit. Motif
 * `⌛ ROUGE CONNU` de B21 dans `banc-loupe-noeud`. **Il a rempli son office** :
 * le harnais a crié `DETTE SOLDÉE` au premier passage du correctif, et le cas
 * a été reclassé en INVARIANT — c'est lui qui interdit désormais la rechute.
 *
 * ═══ ORACLE 1 — LA TEINTE, ET POURQUOI AUCUN AUTRE ORACLE DE PIXEL NE TIENT ═══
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
 *
 * ═══ ORACLE 2 — L'ÉPAISSEUR ENCODÉE, PARCE QUE « 0 px » NE NOMME RIEN ═══
 * Le compte de teinte dit ce que Reda VERRAIT ; il ne dit pas POURQUOI, et il
 * rend le même `0` pour quatre mondes différents — un trait jamais cuit, un
 * trait culé, un trait caché derrière un autre, un trait cuit mais trop mince.
 * Le second oracle lit l'épaisseur du trait frais LÀ OÙ ELLE EST ÉCRITE, dans
 * les sommets de son slot de chunk, et la rapporte à la taille de sa brosse.
 * Il répond en px, pas en présent/absent, et c'est **leur accord** qui fait la
 * preuve : le jour du remède, les deux doivent verdir ENSEMBLE (un pixel qui
 * s'allume sans que l'épaisseur revienne signalerait un autre chemin, pas ce
 * défaut-ci).
 *
 * ⚠️ **CE QUE L'ORACLE 2 A RÉFUTÉ — ET C'ÉTAIT LA CAUSE QU'ON CROYAIT TENIR.**
 * L'enquête avait conclu « le trait frais est cuit à une échelle soixante fois
 * trop petite ». Mesuré ici, slot lu par son `id` : **6,0000 px écran pour une
 * brosse de 6 px, facteur 1,000**, dans les TROIS montages. La sonde qui avait
 * annoncé le facteur 60 lisait les douze premiers sommets du buffer — le disque
 * de NAISSANCE du trait, là où la pression part de zéro et où 0,05 est la bonne
 * valeur. Elle a pris le début d'un trait pour le trait, et le pixel qui
 * manquait par ailleurs a rendu la conclusion crédible.
 *
 * L'algèbre du code disait déjà que cette cause ne pouvait pas tenir, et elle
 * reste vraie : l'échelle du chunk intervient DEUX fois, en sens inverse —
 * `k = entry.scale / drawZoom` à l'écriture (`ChunkField.convert`), puis
 * `mesh.scale = camZoom / entry.scale` au rendu (ses trois sites, et `layer`
 * n'a pas d'échelle propre). Donc `épaisseur_écran = épaisseur_draw × camZoom /
 * drawZoom` : **`entry.scale` s'annule**, et le niveau du chunk d'accueil ne
 * décide que de la PRÉCISION f32, jamais de la taille rendue. Le routage vers
 * le chunk de tête l'impose d'ailleurs lui-même (`top.level === level` pour le
 * flux) : un trait n'entre jamais dans un chunk d'un autre niveau.
 *
 * L'oracle 2 garde toute sa valeur maintenant que la cause est connue : il
 * établit **positivement** que la géométrie est juste, et c'est lui qui
 * interdira, le jour du remède de B54, de « corriger » l'export en déplaçant
 * quelque chose dans les chunks.
 *
 * ═══ ORACLE 3 — L'ÉCRAN, PARCE QUE L'EXPORT N'EST PAS L'ÉCRAN ═══
 * Le troisième compte la même teinte sur une CAPTURE D'ÉCRAN réelle. Il n'est
 * pas là pour prouver le document — la leçon n°121 a raison d'imposer l'export
 * pour cela, l'écran portant curseurs, HUD et sélections. Il est là pour
 * mesurer **l'écart entre les deux cibles**, qui est le sujet du rouge B54.
 * Sa garde de non-vacuité est posée là où les deux cibles DOIVENT coïncider :
 * à zoom 1, tout au champ, rien qui recouvre — si elles divergent là, ce ne
 * sont pas deux cibles qu'on compare mais deux instruments qui ne parlent pas
 * de la même chose.
 *
 * ⚠️ **LA LEÇON DE MÉTHODE QUE CE BANC A COÛTÉE** : une garde de non-vacuité
 * prouve qu'un oracle voit son SUJET. Elle ne prouve pas qu'il regarde la BONNE
 * CIBLE. Et elle ne peut pas le prouver, puisqu'elle s'exerce là où la réponse
 * est connue — c'est-à-dire, ici, très exactement là où les deux cibles
 * coïncident. **Un oracle doit prouver qu'il mesure la même cible de rendu que
 * celle dont on parle**, et c'est une seconde garde, pas la même.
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
 * LES PIXELS DE LA TEINTE **À L'ÉCRAN** — l'instrument neuf, et celui qui a
 * renversé tout le chantier.
 *
 * ⚠️ **POURQUOI IL EXISTE, ALORS QUE LA LEÇON n°121 IMPOSE L'EXPORT.** Cette
 * règle (« toute mesure de pixels du DOCUMENT passe par l'export, jamais par
 * l'écran ») est juste et reste la règle : l'écran superpose curseurs, HUD et
 * sélections, qu'un compteur de teinte prendrait pour du document. Mais elle
 * suppose que les deux cibles rendent LA MÊME IMAGE — et c'est faux dès qu'une
 * profondeur doit départager : l'export passe par `r.extract.canvas()`, un
 * rendu vers TEXTURE, dont la cible n'a pas de tampon de profondeur. Ce banc
 * est donc l'un des rares où l'écran est un oracle LÉGITIME : il ne mesure pas
 * le document, il mesure **l'écart entre les deux cibles**, et cet écart est
 * son sujet.
 *
 * Il est compté avec le MÊME critère de teinte et la MÊME densité
 * d'échantillons que l'oracle d'export, pour que les deux chiffres soient
 * comparables. Sa zone est relative à la taille de l'image, jamais des
 * coordonnées devinées.
 */
const pxEcran = async (page, hex) => {
  const buf = await page.screenshot({ type: 'png' })
  return page.evaluate(async ([b64, h]) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + b64
    await img.decode()
    const cv = document.createElement('canvas')
    cv.width = img.width
    cv.height = img.height
    const ctx = cv.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(img, 0, 0)
    const d = ctx.getImageData(0, 0, cv.width, cv.height).data
    const c = [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
    let n = 0
    const x0 = Math.floor(cv.width * 0.25), x1 = Math.floor(cv.width * 0.75)
    const y0 = Math.floor(cv.height * 0.25), y1 = Math.floor(cv.height * 0.75)
    for (let y = y0; y < y1; y += 4) for (let x = x0; x < x1; x += 4) {
      const k = (y * cv.width + x) * 4
      if (Math.max(Math.abs(d[k] - c[0]), Math.abs(d[k + 1] - c[1]), Math.abs(d[k + 2] - c[2])) <= 40) n++
    }
    return n
  }, [buf.toString('base64'), hex])
}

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

/**
 * L'ÉPAISSEUR DU TRAIT FRAIS TELLE QU'ELLE EST ENCODÉE DANS SON CHUNK — et la
 * VENTILATION des termes qui la produisent.
 *
 * ⚠️ **CE N'EST PAS UN DOUBLON DE L'ORACLE DE TEINTE, LES DEUX SONT
 * NÉCESSAIRES.** Le compte de pixels dit ce que Reda verrait ; celui-ci dit
 * POURQUOI, et il le dit en px, pas en « présent/absent ». Un trait encodé
 * soixante fois trop fin rend `0 px` exactement comme un trait jamais cuit,
 * comme un trait caché derrière un autre, ou comme un trait culé : le pixel
 * SEUL ne sait pas les distinguer. Leur ACCORD est la preuve — et le jour où
 * le remède agit, ils doivent verdir ENSEMBLE.
 *
 * ⚠️ **IL VISE LE TRAIT PAR SON `id`, JAMAIS PAR LE GRAPHE PIXI.** La sonde
 * d'enquête qui a trouvé ce défaut partait du `mesh` du trait ANCIEN et prenait
 * le premier enfant porteur d'un `aDepth` : sur le montage où l'ancien reste au
 * champ, il n'a pas de mesh, et elle rendait `{}` — un chunk introuvable qu'on
 * aurait pu lire comme « rien de cuit ». `byStroke` est la table que `has()`
 * interroge (`has(id) === byStroke.has(id)`) : si `dansChamp` est vrai, elle
 * répond, et si elle ne répond pas c'est `lu:false` — jamais un zéro muet.
 *
 * ⚠️ **CE QU'IL LIT EST `private` EN TYPESCRIPT, ET C'EST VIVANT EN JS.**
 * `byStroke`, `chunk.pos` et `camZoom` n'existent pas pour le compilateur hors
 * de leur classe, mais l'exécution ne connaît pas ce mot-clef. Aucune API n'a
 * donc été ajoutée à `src/` pour ce banc. Le risque assumé est le renommage :
 * il ne peut pas rendre un FAUX VERT, seulement `lu:false`, sur lequel la garde
 * de non-vacuité tombe avant toute conclusion.
 *
 * ═══ POURQUOI VENTILER, ET PAS RENDRE UN SEUL NOMBRE (n°105) ═══
 * L'épaisseur à l'écran est le produit de deux termes que le code pose à deux
 * endroits opposés, et qui doivent s'annuler :
 *   `k = entry.scale / drawZoom`      — à l'ÉCRITURE (`ChunkField.convert`)
 *   `mesh.scale = camZoom / entry.scale` — au RENDU (trois sites)
 * d'où `épaisseur_écran = épaisseur_draw × camZoom / drawZoom`, où **l'échelle
 * du chunk s'annule** : elle ne décide que de la précision f32, jamais de la
 * taille rendue. Un seul nombre ne dirait donc pas LEQUEL ment. On rend les
 * deux, plus `épaisseur_draw` reconstituée (`épaisseur_locale / k`) : si elle
 * vaut la taille de la brosse, la géométrie source est saine et c'est le
 * rapport des zooms qui est faux ; si elle est déjà trop fine, le défaut est en
 * AMONT de `add` et le routage n'y peut rien.
 */
const epaisseurEncodee = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    const s = E.strokes.filter((x) => x && !x.deleted).pop()
    const nd = s.nd ?? 0
    const f = E.stack.fieldFor(s.layerId, nd)
    const rec = f.byStroke?.get(s.id)
    const pos = rec?.entry?.chunk?.pos
    if (!rec?.slot || !pos) return { lu: false }
    const { entry, slot } = rec
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (let k = 0; k < slot.vertexCount; k++) {
      const x = pos[(slot.vertexStart + k) * 2]
      const y = pos[(slot.vertexStart + k) * 2 + 1]
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
    }
    // Le geste de ce banc est HORIZONTAL et la caméra n'est jamais tournée :
    // l'étendue en Y EST l'épaisseur, celle en X la longueur. La garde de forme
    // ci-dessous refuse de conclure si ce n'est plus vrai (n°133 : un seuil qui
    // qualifie une forme doit nommer la forme).
    const epLocale = y1 - y0
    const lgLocale = x1 - x0
    const wt = entry.chunk.mesh.worldTransform
    return {
      lu: true,
      epLocale,
      lgLocale,
      sommets: slot.vertexCount,
      // l'échelle POSÉE sur le mesh, et celle qu'il porte RÉELLEMENT une fois
      // ses parents composés — divergentes, un conteneur mettrait son grain de
      // sel entre le calcul du champ et le pixel
      echelleMesh: entry.chunk.mesh.scale.x,
      echelleMonde: Math.hypot(wt.a, wt.b),
      entryScale: entry.scale,
      niveau: entry.level,
      drawZoom: s.drawZoom,
      // le zoom que le CHAMP a reçu (celui qui pose `mesh.scale`) — pour un
      // champ de nœud c'est un zoom LOCAL, pas le composé de la racine
      camZoomChamp: f.camZoom,
      camZoom: E.camera.zoom,
      nd,
      taille: s.brush.size,
    }
  })

/**
 * Le facteur d'échelle du trait frais : son épaisseur ENCODÉE rapportée à celle
 * de sa brosse. Il vaut 1 au trait posé à zoom 1 **moins ce que la pression a
 * retiré** — et c'est pourquoi on ne l'assère JAMAIS contre 1, mais contre le
 * MÊME facteur mesuré à zoom 1 sur le MÊME geste. La pression, le taper et le
 * StreamLine sont alors des constantes qui se simplifient, au lieu d'être des
 * hypothèses sur la valeur attendue.
 */
const facteurEchelle = (e) => (e.lu ? (e.epLocale * e.echelleMonde) / e.taille : NaN)

/** La ventilation, en une ligne lisible — les deux termes qui doivent s'annuler
 * et l'épaisseur de la géométrie SOURCE qu'ils reconstituent. */
const ventiler = (e) => {
  if (!e.lu) return 'NON LU (le trait frais n’est pas dans `byStroke`)'
  const k = e.entryScale / e.drawZoom
  return (
    `ép. locale ${e.epLocale.toExponential(3)} × échelle monde ${e.echelleMonde.toExponential(3)} = ` +
    `${(e.epLocale * e.echelleMonde).toFixed(4)} px écran pour une brosse de ${e.taille} px ` +
    `→ facteur ${facteurEchelle(e).toExponential(3)} · ` +
    `[écriture k = ${e.entryScale.toExponential(3)}/${e.drawZoom.toExponential(3)} = ${k.toExponential(3)} · ` +
    `rendu mesh ${e.echelleMesh.toExponential(3)} (monde ${e.echelleMonde.toExponential(3)}) · ` +
    `camZoom champ ${e.camZoomChamp.toExponential(3)} · camZoom racine ${e.camZoom.toExponential(3)} · ` +
    `nd ${e.nd} · niveau ${e.niveau}] ` +
    `→ géométrie SOURCE reconstituée ${(e.epLocale / k).toExponential(3)} draw-px`
  )
}

await jouer('BANC — un trait du CHAMP sous une LOUPE : l’ÉCRAN le montre, l’EXPORT le perd (B54)', async (j) => {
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
      // l'épaisseur encodée se lit AVANT l'export de teinte : celui-ci rend la
      // main sur plusieurs frames, et le champ peut recuire entre-temps
      const epais = await epaisseurEncodee(page)
      return {
        uni, papier, reg, epais,
        frais: await traitFrais(page),
        rouge: await pxTeinte(page, ROUGE),
        // LA MÊME TEINTE, SUR L'AUTRE CIBLE — c'est leur écart qui est le sujet
        rougeEcran: await pxEcran(page, ROUGE),
      }
    }

    /* ═══ LA GARDE DE NON-VACUITÉ DE L'ORACLE — À ZOOM 1, ET AVANT TOUT ═══
     * Là où la réponse est CONNUE. Un oracle neuf qui n'a pas prouvé qu'il voit
     * son sujet ne vaut rien (n°129), et c'est cette garde — pas la relecture —
     * qui a arrêté trois conclusions fausses. BLOQUANTE. */
    await tracer()
    const okCouleur = await choisirCouleur(page, ROUGE)
    await tracer()
    const tG = await traitFrais(page)
    // AVANT `pxTeinte` : l'export rend la main sur plusieurs frames, pendant
    // lesquelles le champ peut recuire et déplacer le slot qu'on veut lire
    const eG = await epaisseurEncodee(page)
    const rougeG = await pxTeinte(page, ROUGE)
    const rougeEcranG = await pxEcran(page, ROUGE)
    const garde = j.cas(
      'GARDE · l’oracle VOIT sa cible à zoom 1 — le geste de couleur mord, et la teinte se compte (sans quoi TOUT ce qui suit serait nul)',
      `le trait posé porte ${ROUGE} ET l’oracle compte des pixels de cette teinte`,
      okCouleur ? `couleur ${tG.color} · px ${ROUGE} = ${rougeG}` : 'LE GESTE DE COULEUR N’A PAS MORDU',
      okCouleur && tG.color === ROUGE && rougeG > 0,
    )
    if (!garde) return

    /* ═══ LA GARDE DU COMPARATEUR D'ÉCRAN — ET LÀ OÙ LES DEUX CIBLES DOIVENT
     * COÏNCIDER. À zoom 1, tout est au champ, aucun mesh individuel ne recouvre
     * rien : l'export et l'écran rendent la même image, et **les deux comptes
     * doivent être du même ordre**. C'est la seule façon de savoir que l'écart
     * mesuré plus bas est un écart RÉEL et non deux instruments qui ne parlent
     * pas de la même chose. Un comparateur d'écran muet rendrait « 0 » partout
     * et confirmerait l'export par accident. BLOQUANTE. */
    const gardeEcran = j.cas(
      'GARDE · le comparateur d’ÉCRAN voit le même trait que l’export, là où les deux cibles COÏNCIDENT (zoom 1, rien qui recouvre)',
      'les deux comptes non nuls et du même ordre (rapport dans [0,5 ; 2])',
      `export ${rougeG} px · écran ${rougeEcranG} px · rapport ${(rougeEcranG / Math.max(1, rougeG)).toFixed(2)}`,
      rougeEcranG > 0 && rougeEcranG / Math.max(1, rougeG) > 0.5 && rougeEcranG / Math.max(1, rougeG) < 2,
    )
    if (!gardeEcran) return

    /* ═══ LA GARDE DE NON-VACUITÉ DU SECOND ORACLE — MÊME EXIGENCE, MÊME PLACE
     * Un oracle neuf qui n'a pas prouvé qu'il voit son sujet ne vaut rien
     * (n°129), et celui-ci a DEUX façons de mentir sans le dire : lire un slot
     * qui n'est pas là (`lu:false`), et se tromper d'unité entre le repère du
     * chunk et l'écran. La seconde est invisible à la relecture — elle rendrait
     * un facteur constant et faux dans TOUS les montages, donc un banc
     * parfaitement cohérent et parfaitement à côté. Ici la réponse est connue :
     * un trait posé à zoom 1 doit être encodé à l'épaisseur de sa brosse.
     * ⚠️ C'est aussi ce facteur qui sert de RÉFÉRENCE aux trois montages : on ne
     * compare jamais à 1 (la pression retire ce qu'elle veut), on compare au
     * MÊME geste dans le cas connu. BLOQUANTE. */
    const facteur0 = facteurEchelle(eG)
    j.note(`GARDE · zoom 1 — ${ventiler(eG)}`)
    const forme0 = eG.lu && eG.lgLocale / eG.epLocale > 10
    const gardeEp = j.cas(
      'GARDE · l’oracle d’ÉPAISSEUR lit le trait frais DANS son chunk, sur la bonne forme et dans la bonne unité — à zoom 1, l’encodé retrouve la brosse',
      'slot lu · forme allongée (longueur > 10 × épaisseur, sans quoi l’étendue en Y n’est pas l’épaisseur) · facteur encodé/brosse de l’ordre de 1',
      eG.lu
        ? `lu · ${eG.sommets} sommets · longueur/épaisseur ${(eG.lgLocale / eG.epLocale).toFixed(1)} · facteur ${facteur0.toFixed(4)}`
        : 'NON LU — `byStroke` n’a pas rendu le slot du trait frais (renommage ? trait hors champ ?)',
      forme0 && facteur0 > 0.2 && facteur0 < 1.5,
    )
    if (!gardeEp) return

    /* ═══ M1 — L'ANCIEN SOUS LOUPE (pivot sur son EXTRÉMITÉ) ═══ */
    const m1 = await montage(1e5, 1e5, 850, [], [10, 10, 10, 10, 10, 10])
    j.note(`M1 · ancien ${m1.reg.nom} · A ${m1.reg.A.toExponential(1)} (seuil ${m1.reg.seuil.toExponential(1)}) · zoomₐ ${m1.reg.za.toExponential(1)} · loupes ${m1.reg.actifs} · uni ${m1.uni}/${m1.papier} · ROUGE ${m1.rouge}`)
    const premisseM1 = j.cas(
      'prémisse M1 · l’écran est DANS L’UNI **et** le trait ancien est passé SOUS LOUPE — les deux moitiés du monde que ce cas décrit',
      'uni plein (aucun papier) ET régime LOUPE (A > seuil d’entrée)',
      `uni ${m1.uni} · papier ${m1.papier} · régime ${m1.reg.nom} · A ${m1.reg.A.toExponential(1)} > ${m1.reg.seuil.toExponential(1)}`,
      m1.uni > 19000 && m1.papier === 0 && m1.reg.nom === 'LOUPE',
    )
    /* ⚠️ CE CAS ÉTAIT LE ROUGE « B40 », ET IL EST VERT DEPUIS QU'ON REGARDE LA
     * BONNE CIBLE. Il a accusé le moteur une journée entière parce qu'il
     * comptait ses pixels dans l'EXPORT. À l'écran — celui de Reda — le trait
     * frais est là, et il l'a toujours été. C'est la réponse à la question qui
     * a ouvert ce chantier (« peut-on dessiner dans l'uni au fond du zoom ? ») :
     * OUI, y compris sous une loupe qui couvre tout. */
    j.cas(
      'LE DESSIN VA BIEN — sous une LOUPE qui couvre l’écran, le trait frais du CHAMP est RENDU **À L’ÉCRAN**. Il n’y a jamais eu de bug de dessin, et c’est ce que Reda affirmait',
      `au moins un pixel de ${ROUGE} à l’écran, là où l’export n’en voit aucun`,
      `écran ${m1.rougeEcran} px (export ${m1.rouge}) · dansChamp ${m1.frais.dansChamp}`,
      premisseM1 && m1.rougeEcran > 0,
    )
    /* LE DÉFAUT RÉEL, ET IL N'EST PAS OÙ ON LE CHERCHAIT — **SOLDÉ**. Même
     * montage, même teinte, deux cibles : `extract.canvas()` rendait une image
     * où la profondeur n'agissait pas (sa cible n'avait pas de tampon), donc le
     * mesh de loupe dessiné après recouvrait le champ — `export 0 · ÉCRAN 109`.
     * `Exporteur.capturerCanvas` alloue désormais la cible avec son tampon de
     * profondeur : l'écart mesuré est retombé de 109 à 6 px (bordure MSAA).
     * L'assertion est l'ACCORD des deux cibles, dans la même bande de tolérance
     * que la garde de zoom 1 — un « > 0 » aurait accepté un accord de façade. */
    j.cas(
      'B54 · L’EXPORT REND CE QUE L’ÉCRAN REND — la cible d’extraction porte son tampon de profondeur, et le trait du champ recouvert par un mesh de loupe sort dans l’image',
      'les deux cibles comptent des pixels de la même teinte sur le même montage (non nuls, rapport dans [0,5 ; 2])',
      `export ${m1.rouge} px · ÉCRAN ${m1.rougeEcran} px — écart ${m1.rougeEcran - m1.rouge} · rapport ${(m1.rougeEcran / Math.max(1, m1.rouge)).toFixed(2)}`,
      premisseM1 &&
        m1.rouge > 0 &&
        m1.rougeEcran / Math.max(1, m1.rouge) > 0.5 &&
        m1.rougeEcran / Math.max(1, m1.rouge) < 2,
    )
    /* ⚠️ CE CAS A ÉTÉ ÉCRIT ROUGE ET IL EST NÉ VERT — et c'est son résultat le
     * plus utile. Il devait constater « soixante fois trop fin » ; il mesure
     * 6,0000 px écran pour une brosse de 6 px, facteur 1,000. La sonde
     * d'enquête qui avait annoncé le facteur 60 lisait **les douze premiers
     * sommets** du buffer, c'est-à-dire le disque de NAISSANCE du trait, là où
     * la pression démarre à zéro et où l'épaisseur vaut légitimement 0,05 :
     * elle a pris le début d'un trait pour le trait. Le slot entier, lu par son
     * `id`, dit l'inverse. Le cas reste, retourné en INVARIANT : il borne le
     * défaut par ce qu'il n'est pas, et cette borne doit tenir après le remède
     * (un correctif qui déplacerait l'échelle encodée corrigerait autre chose
     * que B40). */
    j.note(`M1 · ÉPAISSEUR — ${ventiler(m1.epais)}`)
    j.cas(
      'CE QUE LE DÉFAUT N’EST PAS — sous la loupe, le trait frais est encodé dans son chunk à l’ÉCHELLE EXACTE de sa brosse : ni le routage, ni l’échelle du chunk, ni la tessellation ne sont en cause. Il est écrit juste, et il ne s’affiche pas',
      `facteur encodé/brosse égal à celui du cas connu de zoom 1 (${facteur0.toFixed(4)}), à un facteur 2 près`,
      `facteur ${facteurEchelle(m1.epais).toExponential(3)} contre ${facteur0.toExponential(3)} à zoom 1 · rapport ${(facteurEchelle(m1.epais) / facteur0).toExponential(3)}`,
      premisseM1 && facteurEchelle(m1.epais) > facteur0 / 2,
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
      'LA FRONTIÈRE — dans le MÊME uni, si l’ancien est au CHAMP, le trait frais est VISIBLE : le défaut suit le RÉGIME, pas l’uni (c’est ce que Reda affirmait, et il avait raison)',
      `des pixels de ${ROUGE}, dans un uni identique à celui de M1`,
      `px ${ROUGE} = ${m2.rouge} (M1 : ${m1.rouge}) · dansChamp ${m2.frais.dansChamp}`,
      premisseM2 && m2.rouge > 0,
    )
    /* L'ACCORD DES DEUX ORACLES, ET C'EST LUI LA PREUVE. Un oracle d'épaisseur
     * qui crierait « trop fin » partout serait cohérent avec M1 et sans valeur :
     * ici il doit rendre l'épaisseur NORMALE là où le pixel dit « visible », au
     * MÊME zoom et dans le MÊME uni que M1. C'est la contre-preuve de
     * l'instrument (n°104) portée par le montage voisin, pas par un cas ajouté
     * qui redirait le défaut. */
    j.note(`M2 · ÉPAISSEUR — ${ventiler(m2.epais)}`)
    j.cas(
      'LES DEUX ORACLES S’ACCORDENT — là où le pixel voit le trait, l’épaisseur encodée est celle de la brosse : l’instrument sait rendre « normal », il ne crie pas au loup partout',
      `facteur comparable au cas connu de zoom 1 (${facteur0.toFixed(4)}) sur le montage que le pixel déclare VISIBLE`,
      `facteur ${facteurEchelle(m2.epais).toExponential(3)} · rapport à zoom 1 ${(facteurEchelle(m2.epais) / facteur0).toExponential(3)} · px ${ROUGE} = ${m2.rouge}`,
      premisseM2 && m2.rouge > 0 && facteurEchelle(m2.epais) > facteur0 / 2,
    )

    /* ═══ M3 — LE MONDE DE REDA : l'ancien POSÉ en profondeur, zoomₐ modeste ═══ */
    const m3 = await montage(6e5, 6e5, 640, [10, 10, 10, 10, 10, 10], [10, 10, 10])
    j.note(`M3 · ancien ${m3.reg.nom} · drawZoom ${m3.reg.drawZoom.toExponential(1)} · zoomₐ ${m3.reg.za.toExponential(1)} · uni ${m3.uni}/${m3.papier} · ROUGE ${m3.rouge}`)
    j.note(`M3 · ÉPAISSEUR — ${ventiler(m3.epais)}`)
    j.cas(
      'LE GESTE DE REDA — un trait POSÉ à la profondeur où on le regarde n’a pas besoin de loupe, et l’on dessine dedans sans rien perdre (son nd 33 : drawZoom 5,3e8 regardé à 2,47e8)',
      'ancien au CHAMP avec un zoomₐ modeste, et trait frais visible dans son uni',
      `régime ${m3.reg.nom} · zoomₐ ${m3.reg.za.toExponential(1)} · uni ${m3.uni} · px ${ROUGE} = ${m3.rouge}`,
      m3.uni > 19000 && m3.reg.nom === 'CHAMP' && m3.rouge > 0,
    )

    /* ═══ L'INVARIANT QUI DIT CE QUE LE DÉFAUT N'EST PAS ═══ */
    j.cas(
      'le trait n’est JAMAIS perdu — il est cuit au champ dans les TROIS montages (ce n’est ni la persistance ni le document : c’est le RENDU)',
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
