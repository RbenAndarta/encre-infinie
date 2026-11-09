import { simplifier } from './quickshape'
import { citer } from './citer'

/**
 * TAS 2, A19 — LES SÉLECTIONS NOMMÉES (« la zone du toit »).
 *
 * Le motif EXACT de `src/reperes.ts` : un module de MODÈLE, sans accès au
 * moteur, dont l'hôte fournit et consomme les nombres. Une liste nommée,
 * persistée dans une méta opaque (`selections`, `CLES_META_API`), relue
 * défensivement avec des avertissements plutôt que des exceptions.
 *
 * ─────────── ON ENREGISTRE LE POLYGONE, PAS LES IDS ───────────
 *
 * `selLassoWorld` porte la FRONTIÈRE de la sélection en coordonnées monde.
 * Enregistrer cette frontière et la rejouer, c'est nommer une ZONE ;
 * enregistrer des ids, ce serait nommer un jeu de traits qui n'existera plus
 * après une découpe (les morceaux prennent des ids NEUFS, leçon n°61) ni après
 * un undo. Une zone rechargée attrape donc ce qui s'y trouve MAINTENANT — ce
 * qu'on attend de « la zone du toit », et ce que le banc mesure plutôt que de
 * le supposer.
 */

/**
 * ⚠️ LE POLYGONE EST UNE FRONTIÈRE EN MONDE, ET IL PORTE SON ORIGINE.
 *
 * `selLassoWorld` n'est PAS décalé par le rite de rebasage (`main.ts`, où le
 * défaut est nommé et versé à `docs/dettes-zoom-phase2.md`) : une zone
 * enregistrée avant un rebasage désignerait, après, un endroit où il n'y a
 * rien. On enregistre donc l'origine flottante du moment, et le rechargement
 * REFUSE une zone dont l'origine ne correspond plus — avec son motif.
 *
 * Refuser plutôt que corriger, et c'est un choix : appliquer le décalage
 * demanderait de connaître tous les rebasages survenus depuis, ce que rien ne
 * garde. Un refus nommé est honnête ; une zone silencieusement décalée serait
 * la pire des deux (leçon n°64).
 *
 * L'ORIGINE COURANTE VIT DANS CE MODULE ET SE PERSISTE AVEC LA LISTE, et c'est
 * ce qui la rend juste APRÈS UN RECHARGEMENT. Le référentiel du disque est
 * celui de la session qui a écrit (`encre.ts`, `origine.convention` :
 * « flottante-relative-a-la-session ») : un compteur remis à zéro à l'ouverture
 * accepterait exactement les zones qu'il faut refuser et refuserait les autres.
 */
export interface SelectionNommee {
  id: number
  nom: string
  /** Le polygone de la frontière, en MONDE, à plat : x0, y0, x1, y1, … */
  poly: number[]
  /** La pose de rebasage au moment de l'enregistrement — voir ci-dessus. Une
   * zone dont l'origine a changé se REFUSE avec son motif. */
  origineX: number
  origineY: number
  cree: number
}

/** Ce qui se persiste (méta `selections`) et voyage dans le `.encre`. */
export interface EtatSelections {
  selections: SelectionNommee[]
  nextId: number
  /** L'origine flottante COURANTE — le référentiel dans lequel les polygones
   * ci-dessus sont écrits, cumulée par `noterRebasage`. */
  origineX: number
  origineY: number
}

/** Longueur d'un nom de zone. Alignée sur le champ des repères (`reperes.ts`)
 * pour que les deux listes se lisent pareil : c'est une contrainte
 * d'affichage, pas un invariant partagé. */
const NOM_MAX = 40

/**
 * PLAFOND DE SOMMETS d'une zone enregistrée, et il MORD.
 *
 * MESURÉ (ruling 11, leçon n°99) — `bancs/banc-selections-nommees.mjs`, cas
 * « mesure · SOMMETS_MAX », trois lassos à main levée joués par le vrai chemin
 * (CDP → `pointermove` → `lassoPts` → `selLassoWorld`), chacun échantillonné à
 * la densité que le dépôt documente déjà : stylet de référence 240 Hz
 * (`HZ_REF`, `src/stabilize.ts`) et vitesse de main 0,3 à 2 px/ms (le
 * calibrage de `VITESSE_REF`, `src/dynamics.ts` : « un tracé posé couvre
 * ~200-600 px en 300-600 ms »). Un sommet est donc espacé de 1,25 px (main
 * lente) à 8,33 px (geste lancé), UNITÉ : PIXEL ÉCRAN.
 *
 *   contour d'objet, main lente (1,25 px/sommet, périmètre mesuré 621 px) : 497
 *   tour de zone, main ordinaire (4,17 px/sommet, périmètre 1 640 px) : 394
 *   tracé rapide (8,33 px/sommet, périmètre 924 px) : 111
 *
 * 512 sommets : au-dessus des trois, donc le plafond ne mord sur aucun lasso
 * de la plage documentée — il mord sur ce qui la dépasse (un contour repassé
 * plusieurs fois, une zone tracée à la loupe), et là il SIMPLIFIE plutôt que
 * de tronquer. La marge sur le pire cas mesuré est de 15 sommets : mince, et
 * c'est voulu — un plafond qu'aucune entrée réelle n'atteint ne protège de
 * rien (leçon n°48 : un seuil doit être atteignable dans le domaine réel).
 *
 * ⚠️ CE QUE LA MESURE ÉTABLIT ET CE QU'ELLE SUPPOSE, séparés (leçon n°78). Elle
 * ÉTABLIT, par le vrai chemin, que l'app retient UN sommet par événement de
 * pointeur, sans seuil ni décimation — c'est ce fait-là qui rend le compte
 * prévisible. Elle SUPPOSE la cadence (240 Hz) et la vitesse de main (0,3 à
 * 2 px/ms), toutes deux reprises du dépôt et nommées ci-dessus : ce sont des
 * gestes SYNTHÉTIQUES joués à ces densités, pas une capture de la main de Reda
 * sur sa Wacom. Le chiffre est donc un modèle mesuré, pas un relevé — et c'est
 * le gate qui dira si la plage est la bonne.
 *
 * Au-delà du plafond, la zone est SIMPLIFIÉE par `simplifier` de
 * `src/quickshape.ts` — le simplificateur du dépôt, jamais une copie — et
 * l'enregistrement DIT qu'il a simplifié (l'hôte compare `poly.length`).
 */
const SOMMETS_MAX = 512

/**
 * SIMPLIFIE UN POLYGONE PLAT, par le simplificateur du dépôt.
 *
 * Trois conversions, et elles sont écrites parce qu'elles sont réelles :
 * `simplifier` parle en `number[][]` et rend des INDICES ; `poly` est plat.
 * Les recopier chaque fois qu'on en a besoin ferait diverger deux formats ;
 * réimplémenter Douglas-Peucker ici ferait un second producteur (leçon n°96 :
 * les jumeaux se déplacent, jamais ne se recopient).
 *
 * `tol` est en unités de MONDE, comme `poly` — ce module n'a pas d'autre
 * repère, et un pixel d'écran n'y voudrait rien dire (leçon n°50).
 */
function simplifierPlat(poly: number[], tol: number): number[] {
  const pts: number[][] = []
  for (let i = 0; i + 1 < poly.length; i += 2) pts.push([poly[i]!, poly[i + 1]!])
  const idx = simplifier(pts, tol)
  const out: number[] = []
  for (const i of idx) {
    out.push(pts[i]![0]!, pts[i]![1]!)
  }
  return out
}

/**
 * RAMÈNE UN POLYGONE SOUS LE PLAFOND, en unités de MONDE et sans chiffre en dur.
 * Rend `null` quand il n'y arrive pas — l'appelant DIT le refus.
 *
 * La tolérance de départ se dérive de la DIAGONALE de la zone (un millième),
 * jamais d'un nombre de pixels : une zone tracée à ×4096 et la même zone tracée
 * à ×1 ont des diagonales monde qui diffèrent d'autant, et une tolérance fixe
 * aurait effacé l'une en laissant l'autre intacte (leçon n°50). Elle DOUBLE
 * tant que le plafond est dépassé, et le compteur de tours borne la boucle.
 *
 * ⚠️ MOINS DE TROIS SOMMETS N'EST PAS UN POLYGONE, ET C'EST UN REFUS (constat 1
 * de la garde). `simplifier` rend les deux seules extrémités dès que la
 * tolérance dépasse l'écart maximal des points à leur corde — sur un anneau
 * très plat, cette chute est brutale et arrive au premier tour. Rendre ce
 * résultat-là enregistrait une zone qui ne sélectionne rien PUIS disparaissait
 * en silence au chargement suivant (le garde `poly.length < 6` de
 * `chargerSelections` l'écartait), c'est-à-dire une donnée perdue sans que rien
 * ne le dise — exactement ce que ce module existe pour empêcher (leçon n°64).
 * On refuse AVANT d'enregistrer, et l'appelant nomme le motif.
 */
function sousLePlafond(poly: number[]): number[] | null {
  if (poly.length / 2 <= SOMMETS_MAX) return poly
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (let i = 0; i + 1 < poly.length; i += 2) {
    if (poly[i]! < x0) x0 = poly[i]!
    if (poly[i]! > x1) x1 = poly[i]!
    if (poly[i + 1]! < y0) y0 = poly[i + 1]!
    if (poly[i + 1]! > y1) y1 = poly[i + 1]!
  }
  const diag = Math.hypot(x1 - x0, y1 - y0)
  // Tous les sommets confondus : pas de diagonale, donc aucune tolérance à en
  // dériver, et rien qui ressemble à une zone. Refus, plutôt qu'un contour
  // au-dessus du plafond rendu tel quel.
  if (!(diag > 0)) return null
  let tol = diag / 1000
  for (let tour = 0; tour < 32; tour++) {
    const out = simplifierPlat(poly, tol)
    if (out.length < 6) return null
    if (out.length / 2 <= SOMMETS_MAX) return out
    tol *= 2
  }
  return null
}

// ------------------------------------------------------------- état du module

let selections: SelectionNommee[] = []
let nextId = 1
/** L'origine flottante courante — cumul des rebasages, persisté avec la liste. */
let origineX = 0
let origineY = 0

// ------------------------------------------------------------------- le modèle

/**
 * UNE ZONE PAR SON ID, SANS COPIE — et rendue en LECTURE SEULE, comme
 * `repereParId`. `etatSelections()` clone tout (c'est ce qu'il faut pour un
 * état qui part à la persistance), et c'est de trop pour lire un champ.
 */
export function selectionParId(id: number): Readonly<SelectionNommee> | null {
  return selections.find((s) => s.id === id) ?? null
}

/**
 * LE NOM EST-IL DÉJÀ PRIS ? (constat I5)
 *
 * ⚠️ IL EXISTE PARCE QU'UNE ZONE SE DÉSIGNE PAR SON NOM. C'est la raison d'être
 * d'A19 (« la zone du toit »), et le mécanisme frère — les objets nommés de
 * `src/api/objets.ts` — est indexé par nom pour exactement cette raison. Deux
 * zones « toit » rendraient la désignation ambiguë par construction, et
 * l'ambiguïté se paierait chez celui qui désigne, pas ici.
 *
 * Comparaison sur le nom NORMALISÉ (`texte` : trimé, coupé à `NOM_MAX`), et
 * SENSIBLE À LA CASSE comme `parNomMap` : « Toit » et « toit » sont deux noms,
 * et rabattre la casse ici ferait de ce module le seul du dépôt à en décider.
 *
 * `saufId` exclut la zone qu'on renomme : sans lui, renommer « toit » en
 * « toit » se refuserait lui-même.
 */
export function nomSelectionPris(nom: string, saufId?: number): boolean {
  const n = texte(nom, '')
  if (n === '') return false
  return selections.some((s) => s.id !== saufId && s.nom === n)
}

/**
 * LE NOM NORMALISÉ, tel que ce module le COMPARE et le STOCKE : trimé, coupé à
 * `NOM_MAX`. `''` quand il ne reste rien (constats 3 et 4 de la garde).
 *
 * ⚠️ IL EXISTE POUR QUE LE REFUS NOMME LA CHAÎNE QUI A COLLISIONNÉ, et pas celle
 * qui a été tapée : au-delà de 40 caractères les deux diffèrent, et un message
 * qui cite un autre nom que celui qu'il a testé est pire qu'un message muet.
 * L'hôte s'en sert pour son toast, ce module pour sa comparaison — une seule
 * règle, deux consommateurs (leçon n°66).
 */
export function nomZoneNormalise(nom: string): string {
  return texte(nom, '')
}

/**
 * LE NOM QUE LE MODÈLE RETIENDRA, tel quel — un seul producteur de cette règle
 * (leçon n°66). Un champ laissé vide retombe sur le nom d'usine, et c'est CE
 * nom-là qui doit être libre : sans lui, l'hôte testerait « » (jamais pris),
 * `ajouterSelection` refuserait sur le nom d'usine déjà pris, et l'utilisateur
 * lirait le motif d'un AUTRE refus. Recopier la règle chez l'hôte l'aurait fait
 * diverger au premier changement de libellé.
 */
export function nomZoneRetenu(nom: string): string {
  return texte(nom, `Zone ${selections.length + 1}`)
}

/**
 * COMBIEN DE ZONES, sans rien copier. `syncSelectionBar` a besoin de savoir s'il
 * en existe au moins une, et elle est appelée à chaque changement de sélection
 * ou d'outil : lui faire cloner tous les polygones pour lire une longueur
 * coûterait O(sommets) là où c'est O(1).
 */
export function nombreSelections(): number {
  return selections.length
}

export function etatSelections(): EtatSelections {
  return {
    selections: selections.map((s) => ({ ...s, poly: s.poly.slice() })),
    nextId,
    origineX,
    origineY,
  }
}

/** L'origine flottante courante, telle que ce module la connaît — l'hôte
 * l'estampille sur les zones qu'il fait enregistrer. */
export function origineSelections(): { x: number; y: number } {
  return { x: origineX, y: origineY }
}

/**
 * LA ZONE EST-ELLE ÉCRITE DANS LE RÉFÉRENTIEL COURANT ?
 *
 * Égalité EXACTE, et elle est légitime : les deux membres sortent du même
 * accumulateur f64, l'un recopié au moment de l'enregistrement, l'autre lu
 * maintenant. Aucun calcul ne les sépare, donc aucune tolérance n'a de sens ici
 * — et une tolérance laisserait passer précisément le petit rebasage qui décale
 * une zone d'un demi-écran.
 */
export function zoneDansLeReferentiel(s: SelectionNommee): boolean {
  return s.origineX === origineX && s.origineY === origineY
}

/**
 * LE RITE DE REBASAGE, NOTÉ ET NON SUBI. L'origine avance ; les polygones
 * enregistrés, eux, NE BOUGENT PAS — c'est le choix écrit en tête de fichier.
 * Rend `true` quand l'état a changé et doit être réécrit (l'hôte persiste), et
 * `false` sur un document sans zone : la méta reste alors absente, et un
 * document qui n'en a jamais eu s'écrit à l'octet près comme avant la tranche.
 */
export function noterRebasage(dx: number, dy: number): boolean {
  origineX += dx
  origineY += dy
  return selections.length > 0
}

const nombre = (v: unknown, defaut: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? v : defaut
/**
 * LE NORMALISEUR DE NOM, ET IL EST IDEMPOTENT — le second `trim()` est là pour
 * ça, et il a été trouvé au banc.
 *
 * Sans lui, un nom de plus de `NOM_MAX` dont la coupe tombe sur une ESPACE
 * gardait cette espace : `texte(x)` rendait 40 caractères, `texte(texte(x))` en
 * rendait 39. Or l'hôte teste la collision sur le nom normalisé et le modèle le
 * re-normalise en le stockant — le nom REFUSÉ n'était donc pas le nom STOCKÉ,
 * exactement le désaccord que le constat 3 de la garde demandait de fermer.
 * `texte(texte(x)) === texte(x)` pour toute entrée, désormais.
 */
const texte = (v: unknown, defaut: string): string =>
  typeof v === 'string' && v.trim().length > 0 ? v.trim().slice(0, NOM_MAX).trim() : defaut

/** Les champs qu'une zone porte AUJOURD'HUI. Tout le reste vient d'une version
 * future : on le NOMME et on garde l'entrée (leçon n°80 — une clef inconnue
 * n'est pas une entrée abîmée). */
const CHAMPS_ZONE = new Set(['id', 'nom', 'poly', 'origineX', 'origineY', 'cree'])

/**
 * RELECTURE DÉFENSIVE (leçon n°80), pour le disque comme pour le `.encre` : un
 * champ douteux est NOMMÉ puis remplacé par son usine, jamais fatal. Des zones
 * abîmées ne valent pas qu'on refuse d'ouvrir un dessin — ce ne sont que des
 * raccourcis de sélection. Rend les avertissements plutôt que de les crier :
 * l'appelant sait s'il lit un disque (console) ou un fichier (bilan d'import).
 *
 * ⚠️ ELLE ABSORBE AUSSI LES APPELS D'API MAL FORMÉS. `selections` entre dans
 * `CLES_META_API` (`persist.ts`), donc la façade peut l'écrire : c'est ici que
 * se paie ce prix, et nulle part ailleurs.
 */
export function chargerSelections(brut: unknown): string[] {
  selections = []
  nextId = 1
  origineX = 0
  origineY = 0
  const av: string[] = []
  if (brut === null || brut === undefined) return av
  if (typeof brut !== 'object') {
    return ['zones nommées : enregistrement illisible — ignoré']
  }
  const o = brut as Record<string, unknown>
  origineX = nombre(o.origineX, 0)
  origineY = nombre(o.origineY, 0)
  if (o.selections !== undefined && !Array.isArray(o.selections)) {
    av.push('zones nommées : la liste n’est pas un tableau — ignorée')
  }
  const brutS = Array.isArray(o.selections) ? (o.selections as Record<string, unknown>[]) : []
  for (let i = 0; i < brutS.length; i++) {
    const z = brutS[i]
    if (z === null || typeof z !== 'object') {
      av.push(`zone #${i} : entrée illisible — ignorée`)
      continue
    }
    const id = nombre(z.id, -1)
    if (!Number.isInteger(id) || id < 0) {
      av.push(`zone #${i} : identifiant invalide — ignorée`)
      continue
    }
    // Le POLYGONE ne se remplace PAS par une usine : une zone sans frontière
    // n'est pas une zone, et un contour inventé désignerait un endroit au
    // hasard — la même règle que les coordonnées d'un repère (`reperes.ts`).
    const poly = Array.isArray(z.poly) ? z.poly.filter((v) => typeof v === 'number' && Number.isFinite(v)) : []
    if (!Array.isArray(z.poly) || poly.length !== (z.poly as unknown[]).length) {
      av.push(`zone « ${texte(z.nom, '?')} » : contour illisible — ignorée`)
      continue
    }
    if (poly.length % 2 !== 0) {
      av.push(`zone « ${texte(z.nom, '?')} » : contour à ${poly.length} coordonnées (nombre impair) — ignorée`)
      continue
    }
    if (poly.length < 6) {
      av.push(`zone « ${texte(z.nom, '?')} » : contour à moins de 3 sommets — ignorée`)
      continue
    }
    const ox = nombre(z.origineX, NaN)
    const oy = nombre(z.origineY, NaN)
    // Une origine illisible ne se remplace pas par 0 : « zéro » serait un
    // référentiel, et un faux référentiel fait ACCEPTER une zone décalée, ce
    // que tout ce module existe pour empêcher.
    if (!Number.isFinite(ox) || !Number.isFinite(oy)) {
      av.push(`zone « ${texte(z.nom, '?')} » : référentiel illisible — ignorée`)
      continue
    }
    const nom = texte(z.nom, `Zone ${selections.length + 1}`)
    if (texte(z.nom, '') === '') av.push(`zone #${i} : nom vide — nommée « ${nom} »`)
    for (const k of Object.keys(z)) {
      if (!CHAMPS_ZONE.has(k)) av.push(`zone « ${nom} » : champ inconnu ignoré — « ${citer(k)} »`)
    }
    // Le plafond mord aussi À LA RELECTURE : la méta est écrivable par la
    // façade, et un contour de cent mille sommets coûterait à chaque rappel.
    const rogne = sousLePlafond(poly)
    // Refusée à la relecture comme elle l'aurait été à l'enregistrement : un
    // contour qu'on ne sait pas ramener sous le plafond sans le réduire à une
    // ligne n'est pas une zone. NOMMÉE, jamais écartée en silence.
    if (rogne === null) {
      av.push(`zone « ${nom} » : contour de ${poly.length / 2} sommets irréductible sans le dégénérer — ignorée`)
      continue
    }
    if (rogne.length < poly.length) {
      av.push(`zone « ${nom} » : ${poly.length / 2} sommets — simplifiée à ${rogne.length / 2}`)
    }
    selections.push({ id, nom, poly: rogne, origineX: ox, origineY: oy, cree: nombre(z.cree, 0) })
    if (id >= nextId) nextId = id + 1
  }
  /**
   * DÉDOUBLONNAGE À LA RELECTURE (constat I5) — et il garde la PLUS RÉCENTE.
   *
   * Le refus d'`ajouterSelection` ne suffit pas : la méta est écrivable par la
   * façade et par un `.encre` d'une autre version, donc deux « toit » peuvent
   * arriver du disque sans être jamais passés par une commande. Les écarter en
   * silence serait une donnée perdue sans que rien le dise (leçon n°64) : on
   * NOMME chaque zone écartée.
   *
   * `cree` fait foi, pas l'ordre de la liste : c'est le seul champ qui date la
   * zone, et l'ordre du disque n'est qu'un reflet de l'ordre d'insertion. À
   * `cree` égal, la première rencontrée gagne — la liste est écrite en tête
   * (`unshift`), donc c'est déjà la plus récente. L'ordre relatif des zones
   * GARDÉES ne bouge pas : un `filter`, jamais un tri.
   */
  const parNom = new Map<string, SelectionNommee>()
  for (const z of selections) {
    const p = parNom.get(z.nom)
    if (p === undefined || z.cree > p.cree) parNom.set(z.nom, z)
  }
  if (parNom.size < selections.length) {
    const gardees = new Set(parNom.values())
    for (const z of selections) {
      if (!gardees.has(z)) av.push(`zone « ${z.nom} » : nom en double — seule la plus récente est gardée`)
    }
    selections = selections.filter((z) => gardees.has(z))
  }
  const n = nombre(o.nextId, 0)
  if (Number.isInteger(n) && n > nextId) nextId = n
  return av
}

// ---------------------------------------------------------------- les commandes

/**
 * ENREGISTRE UNE ZONE. `poly` est COPIÉ : l'appelant lui passe
 * `selLassoWorld`, que le prochain lasso remplace — garder la référence ferait
 * d'une zone enregistrée le reflet de la sélection courante.
 *
 * `null` quand il n'y a rien à enregistrer — pas de polygone (moins de trois
 * sommets, ou un tableau de longueur impaire), contour irréductible sous le
 * plafond, ou NOM DÉJÀ PRIS (constat I5) : c'est l'hôte qui le DIT à
 * l'utilisateur, ce module ne parle pas à l'écran.
 *
 * `ox, oy` viennent de l'hôte (`origineSelections()`) : le référentiel dans
 * lequel `poly` est écrit. Ils sont recopiés tels quels — ce module ne devine
 * pas où se trouve l'origine, il enregistre ce que l'appelant affirme.
 */
export function ajouterSelection(nom: string, poly: number[], ox: number, oy: number): SelectionNommee | null {
  if (poly.length < 6 || poly.length % 2 !== 0) return null
  // NOM DÉJÀ PRIS : refus (constat I5), sur le nom RETENU et pas sur celui qui
  // a été tapé — un champ vide retombe sur l'usine, et c'est ce nom-là qui
  // entre dans la liste. L'hôte teste le même avant d'appeler, pour nommer le
  // motif ; ce refus-ci est la garde du modèle, celle qui vaut aussi pour un
  // appelant futur qui aurait oublié de demander.
  const nomRetenu = nomZoneRetenu(nom)
  if (nomSelectionPris(nomRetenu)) return null
  // Le plafond MORD avant l'enregistrement : un contour qu'il faudrait réduire
  // à moins de trois sommets est refusé, `nextId` n'est pas consommé, et rien
  // n'entre dans la liste (constat 1 de la garde).
  const rogne = sousLePlafond(poly.slice())
  if (rogne === null) return null
  const z: SelectionNommee = {
    id: nextId++,
    nom: nomRetenu,
    poly: rogne,
    origineX: ox,
    origineY: oy,
    cree: Date.now(),
  }
  // En TÊTE, comme les repères : la dernière enregistrée est celle qu'on
  // cherche.
  selections.unshift(z)
  return z
}

export function supprimerSelection(id: number): boolean {
  const n = selections.length
  selections = selections.filter((s) => s.id !== id)
  return selections.length !== n
}

/** Rend `false` quand la zone n'existe pas OU quand une AUTRE porte déjà ce nom
 * (constat I5) — l'hôte distingue les deux par `nomSelectionPris` et nomme le
 * motif. Le nom courant est toujours accepté : renommer « toit » en « toit »
 * n'est pas un doublon. */
export function renommerSelection(id: number, nom: string): boolean {
  const z = selections.find((s) => s.id === id)
  if (z === undefined) return false
  if (nomSelectionPris(nom, id)) return false
  z.nom = texte(nom, z.nom)
  return true
}
