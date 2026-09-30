import { VITESSE_REF } from '../dynamics'

/**
 * L'OPACITÉ D'UN TRAIT DOUX (moteur de brosses, tranche D2) — pression → opacité,
 * vitesse → opacité, fondus d'extrémité et atténuation, FIGÉS par point dans le
 * canal `opa` du trait (`StrokeRec.opa`, spec § 3.3).
 *
 * DEUX TEMPS, et c'est ce qui décide où vit chaque réglage :
 *  - à la SAISIE (`opaciteSaisie`, une fois par point ingéré) : ce qui dépend de
 *    l'ÉVÉNEMENT — la pression du stylet après sa courbe, la vitesse de la main.
 *    Un événement ne se rejoue pas : ces deux facteurs sont perdus s'ils ne sont
 *    pas rangés au point. Ils voyagent en 4ᵉ canal de `livePoints` (le contrat
 *    des points l'autorise : `buildProfile` ne lit que p[0..2]).
 *  - au RELÂCHÉ (`opaciteTrait`) : ce qui dépend de la LONGUEUR du trait — les
 *    fondus de début et de fin, l'atténuation. Le trait VIF les recalcule à chaque
 *    frame par la MÊME fonction (la fin suit la pointe : Q6 de la spec) ; le
 *    relâché les calcule une dernière fois et range le produit dans `opa`.
 * Après le relâché, RIEN n'est recalculé : la relecture (disque, `.encre`), une
 * copie, un undo, une transformation relisent `opa`, jamais les réglages (leçon
 * n°59 : on fige la grandeur FINALE, pas une grandeur intermédiaire). Les
 * réglages restent dans la brosse du trait (`couverture.opacite`) à titre de
 * mémoire : aucun lecteur ne les rejoue.
 *
 * NEUTRE = COURT-CIRCUIT (leçon n°76) : tant qu'aucun réglage n'est tiré de zéro,
 * la brosse ne porte pas `opacite`, le trait ne porte pas `opa`, et le trait doux
 * est celui de D1 au bit. Un trait dont toutes les opacités valent 1 (réglage de
 * pression tiré, mais tracé à la souris) ne porte pas non plus de canal.
 *
 * UNITÉS (leçon n°50) : longueurs (fondus, atténuation) en px de DESSIN — l'unité
 * des points rangés et de `BrushOptions.size`, et celle des fuseaux de taille ;
 * vitesse en px ÉCRAN par ms (celle de `dynamics.ts`, sur la position
 * stabilisée) ; opacités et quantités sans unité.
 *
 * Aucune dépendance à Pixi ni au DOM : les bancs l'importent en Node.
 */

/** Les réglages d'opacité d'une brosse à couverture, tels que la saisie et le relâché les lisent. */
export interface OpaciteTrait {
  /** Pression → opacité, 0 à 1 : l'opacité vaut `1 − pression × (1 − p)`. Stylet seulement. */
  pression: number
  /** Vitesse → opacité, −1 à 1 : le SIGNE choisit le bout qui s'éclaircit (positif = le rapide), comme `dynamics.ts`. */
  vitesse: number
  /** Fondu de début, px de dessin : l'opacité monte de 0 à pleine sur cette longueur (0 = aucun). */
  fonduDebut: number
  /** Fondu de fin, px de dessin (0 = aucun). */
  fonduFin: number
  /** Atténuation (« Fall Off »), px de dessin : longueur au bout de laquelle le trait s'est éteint (0 = aucune). */
  attenuation: number
}

/**
 * Longueur d'extinction de l'atténuation à 100 %, en DIAMÈTRES de brosse : à 50 %
 * le trait s'éteint après deux fois plus. Calibrage de départ, à juger à la main.
 */
export const ATTENUATION_DIAMETRES = 10

/** Tous les réglages au neutre ? (Le producteur n'émet alors pas `opacite`.) */
export function opaciteNeutre(o: OpaciteTrait): boolean {
  return o.pression === 0 && o.vitesse === 0 && o.fonduDebut === 0 && o.fonduFin === 0 && o.attenuation === 0
}

/** La saisie a-t-elle quelque chose à ranger au point (pression ou vitesse) ? */
export function opaciteALaSaisie(o: OpaciteTrait): boolean {
  return o.pression !== 0 || o.vitesse !== 0
}

/**
 * Opacité LOCALE d'un point, à la saisie — le 4ᵉ canal de `livePoints`.
 *
 * `pression` : la pression COURBÉE (`shapePressure`) d'un STYLET, ou `null`
 * (souris, doigt : 0,5 par spécification, qui n'est pas une mesure — la
 * réponse à la pression n'y mord pas, comme chez Procreate au doigt).
 * `vitesse` : la vitesse LISSÉE de `avancerSuivi`, px écran/ms ; négative = pas
 * de geste ouvert, aucun effet. Même normalisation que la vitesse → taille
 * (`VITESSE_REF`), sans le plancher de largeur de `dynamics.ts` : une opacité
 * peut aller à zéro, une largeur non.
 *
 * CHEMIN CHAUD — une fois par point ingéré : deux comparaisons au neutre, aucune
 * allocation.
 */
export function opaciteSaisie(pression: number | null, vitesse: number, o: OpaciteTrait): number {
  let v = 1
  if (pression !== null && o.pression !== 0) {
    const p = !(pression > 0) ? 0 : pression > 1 ? 1 : pression
    v = 1 - o.pression * (1 - p)
  }
  if (o.vitesse !== 0 && vitesse >= 0) {
    const u = vitesse >= VITESSE_REF ? 1 : vitesse / VITESSE_REF
    const part = o.vitesse > 0 ? u : 1 - u
    v *= 1 - (o.vitesse > 0 ? o.vitesse : -o.vitesse) * part
  }
  return v < 0 ? 0 : v > 1 ? 1 : v
}

/**
 * Les opacités de SAISIE d'une suite de points de `livePoints` (4ᵉ canal) dans
 * `sortie[0..n)`. Un point sans 4ᵉ canal — point PRÉDIT (`predict.ts` recopie les
 * trois premiers), forme synthétisée (QuickShape, ligne), trait sans réglage de
 * saisie — reprend la valeur du point précédent, 1 au départ : la continuité,
 * jamais une constante injectée (même règle que la largeur prédite).
 */
export function opacitesDeSaisie(pts: ReadonlyArray<ArrayLike<number>>, n: number, sortie: Float32Array): void {
  let v = 1
  for (let i = 0; i < n; i++) {
    const p = pts[i]!
    if (p.length > 3) v = p[3]!
    sortie[i] = v
  }
}

/** Rampe des fondus : `t·(2 − t)`, la forme des fuseaux de taille (`rampes`, tessellate.ts). */
function rampe(t: number): number {
  return t * (2 - t)
}

/**
 * OPACITÉ FINALE de chaque point d'un trait : saisie × fondus × atténuation,
 * écrite dans `sortie[0..n)` (qui peut être `base` lui-même : chaque point ne lit
 * que sa propre entrée). Rend `false` quand toutes valent exactement 1 — le trait
 * ne portera alors PAS de canal (neutre = court-circuit).
 *
 * `pts` : les points RANGÉS (triplets `Float32Array` du trait posé), ou leurs
 * jumeaux f32 du trait vif (`vifDouxPts`, `Math.fround` des mêmes expressions) :
 * la longueur parcourue se calcule sur les MÊMES nombres des deux côtés, donc la
 * dernière frame du vif et le relâché rendent le même canal au bit quand ils
 * appliquent la même règle.
 *
 * LES FONDUS suivent les deux règles des fuseaux de taille (A38, `buildProfile`),
 * et pour les mêmes raisons :
 *  - VIF (`vif` vrai) : le fondu de DÉBUT garde sa longueur réglée. Réduit à 40 %
 *    du trait comme au relâché, il GRANDIRAIT avec le trait et éclaircirait une
 *    tête déjà affichée — l'encre fantôme (leçons n°166, 184). Le fondu de FIN
 *    suit la pointe : il n'agit que dans la fenêtre de queue, où une encre qui
 *    change est le propre d'un effilage en direct (Q6).
 *  - RELÂCHÉ : chaque fondu est ramené à 40 % du trait, et leur PROFONDEUR à
 *    `min(1, longueur / (début + fin))` — un tap ou un trait plus court que ses
 *    fondus garde sa touche (leçon n°166 : l'effilage se proportionne à ce qui
 *    existe). Les deux ne font qu'AUGMENTER l'opacité par rapport à la dernière
 *    frame du vif : au relâché, jamais moins d'encre que ce qui était affiché ;
 *    sur un trait plus long que 2,5 fondus et que la somme des deux, rien ne
 *    change.
 * L'ATTÉNUATION ne dépend que de la longueur parcourue depuis le début : un point
 * déjà dessiné ne la voit jamais changer.
 */
export function opaciteTrait(
  pts: Float32Array | ReadonlyArray<ArrayLike<number>>,
  n: number,
  base: ArrayLike<number> | null,
  o: OpaciteTrait,
  vif: boolean,
  sortie: Float32Array,
): boolean {
  const plat = !Array.isArray(pts)
  const P = pts as Float32Array
  const Q = pts as ReadonlyArray<ArrayLike<number>>
  // Longueur totale d'abord : le fondu de fin la lit à chaque point.
  let total = 0
  let px = 0
  let py = 0
  for (let i = 0; i < n; i++) {
    const x = plat ? P[i * 3]! : Q[i]![0]!
    const y = plat ? P[i * 3 + 1]! : Q[i]![1]!
    // `sqrt` et non `hypot` : dix fois moins cher, et sans débordement possible
    // sur des px de dessin locaux. La même expression aux deux passes.
    if (i > 0) total += Math.sqrt((x - px) * (x - px) + (y - py) * (y - py))
    px = x
    py = y
  }
  const fd = o.fonduDebut > 0 ? o.fonduDebut : 0
  const ff = o.fonduFin > 0 ? o.fonduFin : 0
  const tD = vif ? fd : Math.min(fd, total * 0.4)
  const tF = Math.min(ff, total * 0.4)
  const prof = vif || fd + ff === 0 ? 1 : Math.min(1, total / (fd + ff))
  const att = o.attenuation > 0 ? o.attenuation : 0
  let neutre = true
  let s = 0
  for (let i = 0; i < n; i++) {
    const x = plat ? P[i * 3]! : Q[i]![0]!
    const y = plat ? P[i * 3 + 1]! : Q[i]![1]!
    if (i > 0) s += Math.sqrt((x - px) * (x - px) + (y - py) * (y - py))
    px = x
    py = y
    let v = base === null ? 1 : base[i]!
    if (tD > 0 && s < tD) v *= 1 - prof + prof * rampe(s / tD)
    if (tF > 0) {
      const reste = total - s
      if (reste < tF) v *= 1 - prof + prof * rampe(reste / tF)
    }
    if (att > 0) v *= s < att ? 1 - s / att : 0
    v = v < 0 ? 0 : v > 1 ? 1 : v
    sortie[i] = v
    if (v !== 1) neutre = false
  }
  return !neutre
}

/**
 * Un canal relu (disque, `.encre`, façade) est-il LISIBLE pour un trait de `n`
 * points ? Un `Float32Array` de longueur `n`, chaque valeur finie dans [0, 1].
 * Sinon l'appelant l'ÉCARTE et le NOMME (leçon n°152 : une donnée relue se
 * vérifie à l'entrée) — le trait se lit alors à opacité pleine, jamais avec un
 * NaN dans une texture ni une opacité décalée d'un point.
 */
export function opaciteLisible(opa: unknown, n: number): opa is Float32Array {
  if (!(opa instanceof Float32Array) || opa.length !== n) return false
  for (let i = 0; i < n; i++) {
    const v = opa[i]!
    if (!(v >= 0 && v <= 1)) return false
  }
  return true
}

/**
 * Opacité MOYENNE d'un canal LE LONG DU TRAIT — `Σ oᵢ·ℓᵢ / Σ ℓᵢ`, où `ℓᵢ` est la
 * demi-somme des segments voisins du point i dans `points` (les triplets rangés) :
 * la masse perçue du champ lointain (leçon n°14, `tiles.ts`), qui doit égaler ce
 * que montre le mesh.
 *
 * ⚠️ PAS LA MOYENNE PAR POINT, et c'est un correctif de la garde D2 : la densité
 * des points suit la VITESSE de la main — un départ et une arrivée lents serrent
 * les points justement là où les fondus éclaircissent, et la moyenne par point
 * faisait un SAUT DE TEINTE à la bascule mesh → tuile (mesuré sur un geste
 * « minimum jerk » à 120 Hz : ×0,75 aux fondus ×1, ×0,68 aux fondus ×2, ×1,87 à
 * la vitesse → opacité +100 %, ×0,74 à −100 %).
 *
 * Pondérée par la LONGUEUR seule, pas par le rayon : le ruban de la tuile a une
 * largeur CONSTANTE (la taille de la brosse, D1), c'est l'hypothèse de masse que
 * D1 fait déjà pour tout trait doux ; une pression qui épaissit ET fonce à la fois
 * n'y pèse pas son surcroît de largeur (dette nommée, écart imprimé par le banc).
 *
 * Un trait de longueur nulle (un tap) : la moyenne par point. Un canal désaccordé
 * de ses points : 1, comme au rendu (`opaciteDe`, main.ts). Hors chemin chaud :
 * une passe O(points) à la cuisson d'une tuile, qui parcourt déjà ces points.
 */
export function opaciteMoyenne(opa: Float32Array, points: Float32Array): number {
  const n = opa.length
  if (n === 0 || n * 3 !== points.length) return 1
  let somme = 0
  let longueur = 0
  let parPoint = 0
  // Longueur du segment qui ARRIVE au point i (0 au premier).
  let arrivee = 0
  for (let i = 0; i < n; i++) {
    let depart = 0
    if (i + 1 < n) {
      const dx = points[(i + 1) * 3]! - points[i * 3]!
      const dy = points[(i + 1) * 3 + 1]! - points[i * 3 + 1]!
      depart = Math.sqrt(dx * dx + dy * dy)
    }
    const l = (arrivee + depart) / 2
    somme += opa[i]! * l
    longueur += l
    parPoint += opa[i]!
    arrivee = depart
  }
  return longueur > 0 ? somme / longueur : parPoint / n
}
