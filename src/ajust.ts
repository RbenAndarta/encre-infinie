import { hsvToRgb, rgbToHsv } from './palette'
import { togglePopover } from './tools'

/**
 * VAGUE 9, TRANCHE 1 — LA COQUILLE NON DESTRUCTIVE + HSB.
 *
 * Le menu Ajustements (`docs/vague9-tranches.md` §2.1) et le premier effet qui
 * le traverse. Tout ce qui est ici est réutilisé par T2→T4 : le mode nommé, le
 * geste de réglage, la passe budgétée, la sortie honnête.
 *
 * CE MODULE NE CONNAÎT PAS LE DOCUMENT. Il tient un réglage, une cible figée et
 * deux curseurs ; c'est `main.ts` (l'hôte) qui sait ce qu'est un trait, un
 * chunk, une tuile. La frontière est celle de `region.ts` : le module fait
 * l'état et le geste, l'hôte fait la matière.
 *
 * ⚠️ NE PAS CONFONDRE avec `reference.ts`, qui exporte déjà `ouvrirAjustement`
 * / `fermerAjustement` / `layoutAjustement` — c'est le cadrage de l'IMAGE DE
 * RÉFÉRENCE (7.9), un tout autre sujet. D'où le préfixe `ajust` ici, choisi
 * pour que les deux familles ne se ressemblent pas dans une liste d'imports.
 *
 * LES TROIS PROMESSES DE LA TRANCHE, et où elles sont tenues :
 *
 * 1. **Le neutre est un COURT-CIRCUIT** (leçon n°76) — `ajusterRgb`, première
 *    ligne. Réglages à zéro : aucune conversion TSV, aucune quantification,
 *    l'entier d'entrée ressort tel quel. C'est ce qui rend « ouvrir, ne rien
 *    toucher, ressortir » bit-identique par CONSTRUCTION, et non par mesure.
 * 2. **Rien ne s'engage en silence** (arbitrage 3) — `fermer(false)` remet le
 *    réglage au neutre et repasse sur TOUTE la cible : les couleurs de base
 *    reviennent au bit, sans opération inverse rejouée (doctrine du re-swap de
 *    la 3E). Échap, « Annuler » et la fermeture du mode passent par là.
 * 3. **L'aperçu ne touche ni les tuiles ni la persistance** (arbitrage 5) — il
 *    n'appelle QUE `hote.peindre`, dont c'est tout le contrat ; les tuiles, le
 *    disque, la vignette et l'historique n'existent que dans `hote.engager`.
 *
 * CE QUE L'APERÇU ÉCRIT, ET POURQUOI CE N'EST PAS UN ENGAGEMENT. Il écrit la
 * couleur de document EN MÉMOIRE (`s.color`), pas seulement le tampon GPU du
 * chunk — parce que la cuisson ET la recuisson de LOD relisent `s.color` par
 * elles-mêmes (`chunkfield.ts`, deux sites). Un aperçu qui ne vivrait que dans
 * les tampons se DÉFERAIT au premier changement de zoom : c'est exactement la
 * leçon n°66, celle des deux constructeurs d'options de tessellation, et elle a
 * déjà mordu la teinte de sélection. Une seule vérité relue par tous les chemins
 * de rendu, donc — et rien d'autre : ni tuile invalidée, ni octet écrit sur le
 * disque, ni pas d'annulation poussé. La sortie sans « Appliquer » réécrit les
 * couleurs de base.
 */

export type AjustCanal = 'h' | 's' | 'b'

/**
 * Les effets de la moitié « corrections ». UN seul est livré ; la table existe
 * parce que T2→T4 s'y ajoutent sans toucher à la coquille — et parce qu'un mode
 * doit être NOMMÉ à l'écran par la même donnée qui l'a ouvert, jamais par un
 * libellé recopié dans le HTML (leçon n°79 : une liste tenue à la main est un
 * oubli en attente).
 */
export const AJUST_EFFETS = {
  hsb: 'Teinte, saturation, luminosité',
} as const
export type AjustEffet = keyof typeof AJUST_EFFETS

/** Le réglage HSB : un décalage de teinte en DEGRÉS, deux poussées en POURCENTS
 * signés. Zéro sur les trois = neutre, et le neutre ne calcule rien. */
export interface Reglage {
  h: number
  s: number
  b: number
}

/**
 * Bornes et unités des trois canaux — l'unité fait partie de la grandeur
 * (leçon n°78 : un chiffre affiché sans ses hypothèses est invérifiable). La
 * teinte est en degrés parce que c'est ce qu'elle EST (une rotation sur la
 * roue) ; la saturation et la luminosité sont en pourcents SIGNÉS, où le signe
 * dit vers quel bout on pousse.
 */
export const AJUST_CANAUX: Record<AjustCanal, { nom: string; min: number; max: number; unite: string }> = {
  h: { nom: 'Teinte', min: -180, max: 180, unite: '°' },
  s: { nom: 'Saturation', min: -100, max: 100, unite: ' %' },
  b: { nom: 'Luminosité', min: -100, max: 100, unite: ' %' },
}

const NEUTRE: Reglage = { h: 0, s: 0, b: 0 }

/**
 * Luminance Rec. 709 sur des composantes 0-255 — la GRANDEUR VERS LAQUELLE une
 * désaturation ramène une encre.
 *
 * Mêmes poids que `tintLuma` (teinte de sélection) et que le `luminance` des
 * thèmes, et ce n'est pas une troisième vérité : ces trois-là ne répondent pas à
 * la même question (quel accent poser ? un thème est-il lisible ? quel gris a la
 * même clarté que cette couleur ?), elles partagent seulement une formule de
 * proxy perceptuel. Les fondre en une seule est un chantier légitime, pas un
 * effet de bord de cette tranche.
 */
function luma(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Approche `c` de `cible` de `t` (0 → 1), sur 0-255. Une seule algèbre pour
 * les quatre poussées de la fonction ci-dessous : ce sont les CIBLES qui
 * changent, jamais le calcul. */
function vers(c: number, cible: number, t: number): number {
  return Math.round(c + (cible - c) * t)
}

/**
 * HSB sur UNE couleur d'encre : `0xrrggbb` → `0xrrggbb`.
 *
 * NEUTRE EN TÊTE (leçon n°76) : les trois réglages à zéro rendent l'entier
 * d'entrée LUI-MÊME, sans aller-retour TSV ni arrondi. Le précédent de la
 * maison est `colordyn.ts:207` (`if (neutreActif) return primaire`), et c'est le
 * même raisonnement : une identité mathématique qui traverse une machinerie
 * d'échantillonnage n'est pas une identité numérique. Chaque canal porte EN
 * PLUS sa propre porte : régler la seule teinte ne fait pas passer la couleur
 * par les deux autres étages.
 *
 * TROIS CANAUX, TROIS ALGÈBRES, et le choix de chacune est un arbitrage mesuré
 * — la version naïve « tout en TSV » a été écrite d'abord, et deux de ses trois
 * canaux étaient inutilisables :
 *
 * 1. **TEINTE** = rotation sur la roue. Le seul canal qui EXIGE l'aller-retour
 *    TSV : une rotation de teinte n'a pas d'expression en RVB. Sur un gris pur
 *    elle ne fait rien, et c'est juste — la roue n'a pas de position à
 *    saturation nulle.
 * 2. **SATURATION** = vers le GRIS DE MÊME LUMINANCE (négatif) ou vers la
 *    couleur PURE (positif). Pas `s` de TSV poussé vers 0 : dans TSV, `s = 0`
 *    à `v = 1` c'est du BLANC — un rouge vif désaturé à fond y devient blanc au
 *    lieu de gris (mesuré : `ff3b30` → `ffffff`). Toute une moitié de course
 *    aurait délavé le dessin au lieu de le décolorer.
 * 3. **LUMINOSITÉ** = vers le NOIR (négatif) ou vers le BLANC (positif) — le
 *    motif exact des canaux Lightness/Darkness de `colordyn.ts`. Pas `v` de TSV
 *    poussé vers 1 : `v` d'une couleur saturée vaut DÉJÀ 1, si bien que le
 *    curseur était MORT sur toute sa moitié droite pour toutes les encres vives
 *    (mesuré : `ff3b30` à +40 % rendait `ff3b30`). Une réponse imperceptible est
 *    inexistante pour la main (leçon n°18).
 */
export function ajusterRgb(rgb: number, r: Reglage): number {
  if (r.h === 0 && r.s === 0 && r.b === 0) return rgb
  let rr = (rgb >> 16) & 255
  let gg = (rgb >> 8) & 255
  let bb = rgb & 255
  if (r.h !== 0) {
    const hsv = rgbToHsv(rr, gg, bb)
    // La roue BOUCLE : un décalage sort du domaine par les deux bouts.
    const o = hsvToRgb((((hsv[0] + r.h) % 360) + 360) % 360, hsv[1], hsv[2])
    rr = o[0]
    gg = o[1]
    bb = o[2]
  }
  // Un gris PUR n'a pas de teinte : la saturer inventerait la teinte 0 (du
  // rouge) à partir de rien. Les quasi-gris, eux, en ont une — faible, mais
  // réelle : ils montent normalement.
  if (r.s !== 0 && !(r.s > 0 && rr === gg && gg === bb)) {
    const t = Math.abs(r.s) / 100
    if (r.s < 0) {
      const l = luma(rr, gg, bb)
      rr = vers(rr, l, t)
      gg = vers(gg, l, t)
      bb = vers(bb, l, t)
    } else {
      const hsv = rgbToHsv(rr, gg, bb)
      const pur = hsvToRgb(hsv[0], 1, hsv[2])
      rr = vers(rr, pur[0]!, t)
      gg = vers(gg, pur[1]!, t)
      bb = vers(bb, pur[2]!, t)
    }
  }
  if (r.b !== 0) {
    const t = Math.abs(r.b) / 100
    const cible = r.b > 0 ? 255 : 0
    rr = vers(rr, cible, t)
    gg = vers(gg, cible, t)
    bb = vers(bb, cible, t)
  }
  return (rr << 16) | (gg << 8) | bb
}

/**
 * Auto-test des DEUX propriétés que les curseurs doivent tenir, sur le cube RVB
 * à pas de 17 (4 096 couleurs, les deux extrêmes de chaque canal inclus) plus
 * les 256 gris purs — le cas dégénéré que `colorRoundTripSelfTest` garde déjà.
 *
 * 1. `neutre` : les trois réglages à zéro rendent l'entier d'entrée.
 * 2. `morts` : combien de couleurs qu'un réglage EXTRÊME laisse INCHANGÉES,
 *    canal par canal, HORS des immobilités légitimes (un gris n'a pas de
 *    teinte à tourner ni de saturation à monter, une couleur déjà pure non
 *    plus, le blanc ne s'éclaircit pas). C'est la vérification qui a de la
 *    valeur ici, et elle a MORDU : mesurée sur ce domaine de 4 352 couleurs, la
 *    première écriture — toute en TSV — laissait **720 couleurs (16,5 %)**
 *    strictement immobiles à +100 % de luminosité (toutes celles dont `v`
 *    valait déjà 1, c'est-à-dire toutes les encres vives), et transformait ces
 *    mêmes **720** en BLANC PUR à −100 % de saturation au lieu d'un gris. Un
 *    curseur mort sur un sixième de son domaine et une désaturation qui délave,
 *    rien d'autre ne les aurait dits avant la main de Reda.
 *
 * `saboter = 1` retire le court-circuit du neutre et le fait passer par la
 * machinerie — le temps 1 de la leçon n°75, celui qui qualifie l'instrument.
 * ⚠️ IL REND 0 : mesuré, l'aller-retour TSV de la maison est bit-exact sur ce
 * domaine (c'est ce que `colorRoundTripSelfTest` garantit par ailleurs). Le
 * court-circuit ne SAUVE donc pas le bit aujourd'hui ; il garantit qu'aucune
 * machinerie future (LUT, gamma, espace de travail) ne le cassera, et il évite
 * la conversion pour les 100 % d'utilisateurs qui n'ont pas d'ajustement. La
 * preuve du neutre de la TRANCHE n'est pas ici : c'est `__encre.ajustEmpreinte`,
 * sur le document, dont la contre-preuve est un vrai réglage.
 */
export function ajustNeutreSelfTest(saboter = 0): {
  total: number
  neutre: { echecs: number; premiers: Array<{ entree: string; rendu: string }> }
  morts: { h: number; s: number; b: number }
} {
  const hex = (v: number): string => '#' + v.toString(16).padStart(6, '0')
  const cas: number[] = []
  for (let r = 0; r < 256; r += 17) {
    for (let g = 0; g < 256; g += 17) {
      for (let b = 0; b < 256; b += 17) cas.push((r << 16) | (g << 8) | b)
    }
  }
  for (let v = 0; v < 256; v++) cas.push((v << 16) | (v << 8) | v)
  let echecs = 0
  const premiers: Array<{ entree: string; rendu: string }> = []
  const morts = { h: 0, s: 0, b: 0 }
  for (const c of cas) {
    // Le sabotage n'invente pas un défaut : il fait EXACTEMENT ce que ferait un
    // neutre écrit comme un calcul plutôt que comme une porte.
    const rendu =
      saboter === 1
        ? (() => {
            const hsv = rgbToHsv((c >> 16) & 255, (c >> 8) & 255, c & 255)
            const o = hsvToRgb((((hsv[0] + 0) % 360) + 360) % 360, hsv[1], hsv[2])
            return (o[0] << 16) | (o[1] << 8) | o[2]
          })()
        : ajusterRgb(c, NEUTRE)
    if (rendu !== c) {
      echecs++
      if (premiers.length < 8) premiers.push({ entree: hex(c), rendu: hex(rendu) })
    }
    // Les immobilités LÉGITIMES sont exclues, sans quoi la vérification
    // crierait sur ce qu'elle approuve (leçon n°75 par l'autre bout : une
    // sonde qui compte des cas conformes ne sépare plus rien). Un gris n'a ni
    // teinte à tourner ni saturation à monter ; une couleur déjà pure (canal
    // minimal à 0) est au bout de sa saturation ; le blanc est au bout de sa
    // clarté.
    const cr = (c >> 16) & 255
    const cg = (c >> 8) & 255
    const cb = c & 255
    const gris = cr === cg && cg === cb
    const pur = Math.min(cr, cg, cb) === 0
    const blanc = cr === 255 && cg === 255 && cb === 255
    if (!gris && ajusterRgb(c, { h: 120, s: 0, b: 0 }) === c) morts.h++
    if (!gris && !pur && ajusterRgb(c, { h: 0, s: 100, b: 0 }) === c) morts.s++
    if (!blanc && ajusterRgb(c, { h: 0, s: 0, b: 100 }) === c) morts.b++
  }
  return { total: cas.length, neutre: { echecs, premiers }, morts }
}

// ═══════════════ la cible et l'hôte ═══════════════

/**
 * Ce sur quoi l'ajustement porte, FIGÉ à l'entrée du mode : le calque ACTIF
 * seul (arbitrage 4), ses traits encrés non verrouillés, et leur couleur de
 * départ. Figé, parce que la sortie doit pouvoir rendre exactement ce qu'elle a
 * pris — et parce qu'un ajustement dont la portée bougerait pendant qu'on règle
 * n'aurait aucune annulation exacte à offrir.
 */
export interface AjustCible {
  layerId: number
  nom: string
  ids: Uint32Array
  /** Couleur de DOCUMENT de chaque trait à l'entrée (`0xrrggbb`). */
  base: Uint32Array
  /** Traits du calque écartés parce que VERROUILLÉS (`StrokeRec.locked`) : un
   * trait verrouillé ne se recolore pas, et le compte le DIT plutôt que de
   * laisser croire à un ajustement qui aurait raté (leçon n°69). */
  verrouilles: number
}

export interface AjustHote {
  /**
   * Pourquoi ce n'est PAS le moment d'ouvrir un ajustement, ou `null`. UNE
   * porte et non un booléen par cause : les raisons vivent chez l'hôte, qui
   * seul les connaît (une pointe posée, un bloc de texte en composition), et
   * une cause de plus s'ajoute à un seul endroit au lieu d'un `&&` recopié ici
   * — c'est la forme que la leçon n°49 réclame pour les listes de sorties,
   * appliquée aux listes d'entrées.
   */
  refusDOuverture(): string | null
  toast(msg: string): void
  /**
   * La cible du moment, ou `null` — et dans ce cas l'hôte a DÉJÀ dit pourquoi
   * (calque verrouillé, masqué, sans encre). Le refus se nomme là où il se
   * décide : c'est l'hôte qui sait ce qu'il a trouvé.
   */
  cible(): AjustCible | null
  /**
   * Prédicat « ce trait est-il sous les yeux ? », dérivé de la caméra AU MOMENT
   * de l'appel. Une fermeture par TRANCHE et non un appel par trait : la vue se
   * lit une fois, pas cent mille fois.
   */
  filtreVisible(): (id: number) => boolean
  /**
   * Peint une liste de traits : couleur de document, tampon de couleur de leur
   * chunk (UN téléversement par chunk touché) et mesh individuel s'ils en ont
   * un. NE TOUCHE NI AUX TUILES NI À LA PERSISTANCE — c'est tout le contrat de
   * l'aperçu (arbitrage 5), et c'est ce qui sépare cette fonction d'`engager`.
   */
  peindre(layerId: number, ids: Uint32Array, rgb: Uint32Array, n: number): void
  /** ENGAGE : pas d'annulation, tuiles, persistance, vignette — une fois. */
  engager(cible: AjustCible, apres: Uint32Array): void
  /**
   * LE MODE SE FERME — appelé sur les DEUX chemins, en dernier.
   *
   * `engage = false` : les couleurs de base viennent d'être rendues, et l'hôte
   * répare ici ce que l'aperçu n'a pas pu empêcher. Trois structures ont pu
   * MÉMORISER une couleur d'aperçu pendant qu'on réglait, chacune parce qu'un
   * autre mécanisme écrit à sa guise : le disque (rebasage d'origine flottante,
   * file débouncée déjà pleine), les TUILES du champ lointain (une cuisson
   * tombée pendant l'aperçu fige la couleur qu'elle a lue) et la VIGNETTE du
   * calque. Aucune n'est invalidée par l'aperçu, qui n'y touche justement pas.
   *
   * `engage = true` : `engager` a déjà tout fait, il ne reste que le relâchement
   * des ressources.
   */
  ferme(cible: AjustCible, engage: boolean): void
}

// ═══════════════ l'état du mode ═══════════════

let hote: AjustHote | null = null
let actif = false
let cible: AjustCible | null = null
/** MUTÉ EN PLACE, jamais remplacé : le glissement l'écrit à chaque
 * `pointermove` et le dossier promet qu'un réglage n'alloue rien. Les deux
 * sorties publiques (`ajustReglage`, `ajustEtat`) en rendent des copies, donc
 * personne d'autre ne peut l'écrire. */
const reglage: Reglage = { h: 0, s: 0, b: 0 }
let canal: AjustCanal = 'h'
/**
 * « Aperçu » MAINTENU = la comparaison avant/après de Procreate : tant que le
 * bouton est tenu, la cible reprend ses couleurs de base. Ce n'est pas un
 * second chemin — le réglage effectif passe au neutre, et toute la passe se
 * rejoue telle quelle. Un aperçu qui aurait son propre code de rendu serait une
 * seconde vérité (leçon n°66).
 */
let compare = false

/**
 * LA PASSE BUDGÉTÉE (mur n°1 du plan). Recolorer 100 000 traits en un tick
 * dépasse les 8,33 ms : le travail se répartit sur les frames, comme les
 * recuissons de coulisse, et il COMMENCE PAR CE QUI EST À L'ÉCRAN.
 *
 * `peints` marque ce que la génération courante a déjà traité — deux curseurs
 * balaient le même tableau, le premier ne retenant que le visible, le second
 * ramassant le reste. Une génération = un réglage : bouger un curseur remet les
 * deux à zéro et vide `peints`.
 *
 * CONVERGENCE (leçon n°33) : rien dans la passe ne fait avancer une génération.
 * Seule une action de l'utilisateur en ouvre une, et les deux curseurs ne font
 * que croître jusqu'à la longueur de la cible — après quoi `passe` sort sur une
 * comparaison d'entiers. Repeindre un trait ne déclenche aucune recuisson (le
 * détail de tessellation et l'ordre ne bougent pas), donc aucun ré-armement par
 * effet de bord.
 */
let peints = new Uint8Array(0)
let lotIds = new Uint32Array(0)
let lotRgb = new Uint32Array(0)
let curVisible = 0
let curReste = 0
/** Mémo `couleur de base → couleur ajustée` de la génération courante. Un
 * document a beaucoup de traits et peu d'encres : c'est ce mémo qui rend le
 * réglage indépendant du nombre de traits. */
const memo = new Map<number, number>()

/** La lecture affichée est en retard d'une frame au plus : le geste écrit un
 * booléen, le ticker écrit le DOM. Aucune écriture de DOM par `pointermove`. */
let lectureSale = false

/** Geste de réglage en cours (un seul porteur — leçons n°70/71). */
let geste: { pid: number; fin: () => void } | null = null

/** Instrumentation du banc : ce que la passe a coûté et ce qu'il lui reste. */
let passeDernierMs = 0
let passePireMs = 0
let passeTraits = 0

let barreEl: HTMLElement | null = null
let lectureEl: HTMLElement | null = null
let jaugeEl: HTMLElement | null = null
let porteeEl: HTMLElement | null = null
let nomEl: HTMLElement | null = null

export function ajustActif(): boolean {
  return actif
}

/** Réglage courant (banc + lecture). */
export function ajustReglage(): Reglage {
  return { ...reglage }
}

function couleurDe(base: number): number {
  const memoise = memo.get(base)
  if (memoise !== undefined) return memoise
  const out = ajusterRgb(base, compare ? NEUTRE : reglage)
  memo.set(base, out)
  return out
}

/** Nouvelle génération : le réglage a changé, tout est à repeindre. */
function generation(): void {
  memo.clear()
  peints.fill(0)
  curVisible = 0
  curReste = 0
  lectureSale = true
}

/**
 * Taille d'un LOT : le grain du budget. Le travail réel n'est pas dans la
 * boucle qui remplit les tableaux (deux écritures et un `Map.get` par trait,
 * quelques dizaines de nanosecondes) mais dans `hote.peindre`, qui remplit les
 * tampons de couleur — ~200 sommets × 4 octets par trait. Le budget ne peut
 * donc se mesurer QU'ENTRE deux appels à `peindre` : c'est tout l'objet du
 * découpage en lots, et une première écriture qui ne mesurait que la boucle de
 * remplissage avait un budget purement décoratif.
 *
 * 2 048 traits ≈ 0,4 M d'octets de couleur écrits, de l'ordre de la
 * milliseconde sur la machine plancher. La borne réelle est donc
 * « budget + un lot », et c'est ce que la signature promet — pas plus.
 */
const LOT = 2048

/**
 * Une tranche de repeinte, bornée par le temps. `budgetMs = Infinity` la mène à
 * son terme (sortie du mode, engagement, banc) — c'est la MÊME fonction, jamais
 * un second chemin qui pourrait diverger de l'aperçu.
 *
 * CE QUE LE BUDGET COUVRE, et il faut le dire : le CPU de remplissage des
 * tampons. `Buffer.update` de Pixi n'écrit rien au GPU — il marque une plage
 * sale et émet un événement ; le téléversement réel a lieu à la liaison du
 * mesh, pendant le rendu de la frame. Le budget borne donc notre part, pas la
 * frame entière : c'est le banc, avec ses `?seed=100000`, qui doit mesurer la
 * frame (point 3 du dossier).
 */
function passe(budgetMs: number): void {
  const c = cible
  if (c === null || hote === null) return
  const n = c.ids.length
  if (curVisible >= n && curReste >= n) return
  const t0 = performance.now()
  let total = 0
  for (;;) {
    // Une lecture de la vue par LOT (unités monde des deux côtés) : elle suit la
    // caméra si elle bouge pendant une longue repeinte, sans coûter un appel
    // par trait.
    const vu = curVisible < n ? hote.filtreVisible() : null
    let k = 0
    // 1. CE QUI EST SOUS LES YEUX. Le balayage traverse aussi les traits hors
    //    champ (une comparaison de bbox chacun, ~0,5 ms sur 100 000) : ils sont
    //    laissés à la seconde boucle, qui les retrouve par `peints`.
    while (k < LOT && curVisible < n && vu !== null) {
      const i = curVisible++
      if (peints[i] === 1 || !vu(c.ids[i]!)) continue
      peints[i] = 1
      lotIds[k] = c.ids[i]!
      lotRgb[k] = couleurDe(c.base[i]!)
      k++
    }
    // 2. LE RESTE, une fois l'écran juste. Conditionné à la fin de la première
    //    boucle : tant qu'elle n'a pas fini, ce qu'on voit passe d'abord.
    while (k < LOT && curVisible >= n && curReste < n) {
      const i = curReste++
      if (peints[i] === 1) continue
      peints[i] = 1
      lotIds[k] = c.ids[i]!
      lotRgb[k] = couleurDe(c.base[i]!)
      k++
    }
    if (k > 0) {
      hote.peindre(c.layerId, lotIds, lotRgb, k)
      total += k
    }
    // Le temps se lit APRÈS le travail, jamais avant : c'est `peindre` qu'il
    // s'agit de borner.
    if (curVisible >= n && curReste >= n) break
    if (performance.now() - t0 > budgetMs) break
    // Un lot vide alors qu'il reste des curseurs à avancer ne peut pas arriver
    // (chaque tour consomme au moins un index), mais s'il arrivait il ferait
    // une boucle infinie : la garde coûte une comparaison par lot.
    if (k === 0) break
  }
  passeDernierMs = performance.now() - t0
  if (passeDernierMs > passePireMs) passePireMs = passeDernierMs
  passeTraits += total
}

/**
 * Une repeinte est-elle EN VOL ? Lu par le ticker de `main.ts` pour suspendre
 * la recuisson de LOD le temps qu'elle converge : chaque cran de glissement
 * repeint toute la cible, ce qui annule le job de recuisson en cours
 * (`ChunkField.recolorBatch`), que `maintain` ré-arme à la frame suivante pour
 * le faire annuler encore. Oscillation bornée mais pure perte — et une
 * recuisson qui lit des couleurs à moitié rafraîchies n'a de toute façon rien à
 * cuire de bon. Elle reprend d'elle-même dès la convergence, donc dès que la
 * main s'arrête.
 */
export function ajustPasseEnCours(): boolean {
  return actif && cible !== null && (curVisible < cible.ids.length || curReste < cible.ids.length)
}

/**
 * Appelé une fois par frame par le ticker de `main.ts`. Sort sur une comparaison
 * de booléen quand aucun ajustement n'est ouvert — c'est-à-dire pendant qu'on
 * dessine.
 */
export function ajustTick(budgetMs: number): void {
  if (!actif) return
  if (lectureSale) {
    majLecture()
    lectureSale = false
  }
  passe(budgetMs)
}

/** Traits restant à repeindre dans la génération courante (banc). */
function restant(): number {
  if (cible === null) return 0
  let n = 0
  for (let i = 0; i < peints.length; i++) if (peints[i] === 0) n++
  return n
}

// ═══════════════ entrée, sortie, réglage ═══════════════

/**
 * Ouvre le mode. Un seul effet pour l'instant ; le paramètre existe pour que
 * T2→T4 s'y branchent sans toucher à la coquille.
 */
export function ouvrirAjust(effet: AjustEffet = 'hsb'): void {
  if (hote === null || actif) return
  const refus = hote.refusDOuverture()
  if (refus !== null) {
    hote.toast(refus)
    return
  }
  const c = hote.cible()
  // `null` = refus DÉJÀ annoncé par l'hôte (leçon n°69 : une portée muette est
  // indiscernable d'un outil cassé).
  if (c === null) return
  cible = c
  reglage.h = 0
  reglage.s = 0
  reglage.b = 0
  canal = 'h'
  compare = false
  peints = new Uint8Array(c.ids.length)
  // Les tampons de lot ne portent qu'un LOT, pas la cible entière : 16 Ko au
  // lieu de 800 Ko sur 100 000 traits, et c'est tout ce qu'un tour de boucle
  // peut y écrire.
  const taille = Math.min(c.ids.length, LOT)
  lotIds = new Uint32Array(taille)
  lotRgb = new Uint32Array(taille)
  passePireMs = 0
  passeTraits = 0
  actif = true
  generation()
  togglePopover(null)
  barreEl?.classList.add('ouvert')
  if (nomEl !== null) nomEl.textContent = AJUST_EFFETS[effet]
  if (porteeEl !== null) {
    const v = c.verrouilles
    porteeEl.textContent =
      `Calque « ${c.nom} » — ${c.ids.length} trait${c.ids.length > 1 ? 's' : ''}` +
      (v > 0 ? ` (${v} verrouillé${v > 1 ? 's' : ''} ignoré${v > 1 ? 's' : ''})` : '')
  }
  majLecture()
  majBouton()
}

/**
 * Ferme le mode. `engager` : la couleur devient celle du document, avec son pas
 * d'annulation. Sinon on RESTAURE — réglage au neutre, passe menée à son terme,
 * donc les couleurs de base au bit (le neutre étant un court-circuit, chaque
 * trait reçoit exactement l'entier qu'il avait à l'entrée).
 *
 * Rend VRAI si le mode était ouvert : Échap sait alors que sa touche a été
 * consommée et n'ira pas toucher au document derrière.
 */
export function fermerAjust(engager = false): boolean {
  if (!actif || cible === null) return false
  const c = cible
  if (engager) {
    const apres = new Uint32Array(c.ids.length)
    for (let i = 0; i < c.ids.length; i++) apres[i] = ajusterRgb(c.base[i]!, reglage)
    hote?.engager(c, apres)
  } else {
    reglage.h = 0
    reglage.s = 0
    reglage.b = 0
    compare = false
    generation()
    passe(Infinity)
  }
  hote?.ferme(c, engager)
  actif = false
  cible = null
  // Le mode peut se refermer EN PLEIN GLISSEMENT (Échap d'une autre main) : le
  // geste démonte ses propres écouteurs, sinon ils survivraient au mode qui les
  // a fait naître (motif de `region.ts`).
  geste?.fin()
  peints = new Uint8Array(0)
  lotIds = new Uint32Array(0)
  lotRgb = new Uint32Array(0)
  memo.clear()
  barreEl?.classList.remove('ouvert')
  majBouton()
  return true
}

/**
 * Écrit UN canal, EN PLACE. Le mutateur unique de `reglage` : le glissement
 * passe par lui à chaque `pointermove`, et il n'alloue rien — ni l'objet
 * littéral d'un appel nommé, ni un `reglage` de remplacement. Rend VRAI si la
 * valeur a bougé (l'arrondi à l'unité fait que la plupart des mouvements de
 * quelques pixels ne changent rien).
 */
function reglerUn(c: AjustCanal, v: number): boolean {
  const n = borner(c, v)
  if (n === reglage[c]) return false
  reglage[c] = n
  return true
}

/** Écrit un réglage — porte des boutons et du banc. Le glissement passe par
 * `reglerUn` directement (zéro allocation) ; les deux finissent sur le même
 * mutateur, donc il n'existe qu'une façon de régler. */
export function ajustRegler(r: Partial<Reglage>): void {
  if (!actif) return
  let change = false
  if (r.h !== undefined && reglerUn('h', r.h)) change = true
  if (r.s !== undefined && reglerUn('s', r.s)) change = true
  if (r.b !== undefined && reglerUn('b', r.b)) change = true
  if (change) generation()
}

function borner(c: AjustCanal, v: number): number {
  const k = AJUST_CANAUX[c]
  if (!Number.isFinite(v)) return 0
  return Math.max(k.min, Math.min(k.max, Math.round(v)))
}

/** Mène la passe à son terme (sortie du mode, banc). Rend ce qu'elle a coûté. */
export function ajustFinir(): { traits: number; ms: number } {
  const avant = passeTraits
  const t0 = performance.now()
  passe(Infinity)
  return { traits: passeTraits - avant, ms: +(performance.now() - t0).toFixed(3) }
}

/** État complet — la porte du banc. Les mêmes grandeurs que la barre affiche. */
export function ajustEtat(): {
  actif: boolean
  canal: AjustCanal
  reglage: Reglage
  compare: boolean
  cible: { layerId: number; nom: string; traits: number; verrouilles: number } | null
  restant: number
  passe: { dernierMs: number; pireMs: number; traits: number }
} {
  return {
    actif,
    canal,
    reglage: { ...reglage },
    compare,
    cible:
      cible === null
        ? null
        : {
            layerId: cible.layerId,
            nom: cible.nom,
            traits: cible.ids.length,
            verrouilles: cible.verrouilles,
          },
    restant: restant(),
    passe: { dernierMs: +passeDernierMs.toFixed(3), pireMs: +passePireMs.toFixed(3), traits: passeTraits },
  }
}

/** Les ids de la cible (banc : empreinte des couleurs avant/après). */
export function ajustCibleIds(): Uint32Array | null {
  return cible === null ? null : cible.ids
}

// ═══════════════ le geste : glisser sur le canvas ═══════════════

/**
 * LE POSÉ RÈGLE, IL NE DESSINE PAS — et le mode le DIT (la barre est à l'écran
 * tout du long). Appelé en tête du `pointerdown` du canvas, comme `texteSaisir`
 * et `guidesSaisir` : sort sur une comparaison de booléen quand aucun ajustement
 * n'est ouvert, donc rien n'est ajouté au chemin pointeur→pixel du dessin.
 *
 * Le geste vit sur `window` (motif de `rowdrag.ts`/`region.ts`) : un relâché
 * hors du canvas — capture refusée, stylet sorti de proximité — ne peut pas
 * laisser le réglage collé à la pointe. Il est FILTRÉ par son porteur, et
 * `blur` l'éteint sans filtre (leçon n°71 : plus personne à filtrer).
 */
export function ajustSaisir(e: PointerEvent): boolean {
  if (!actif) return false
  if (geste !== null) return true // un second doigt ne vole pas le geste
  const pid = e.pointerId
  const x0 = e.clientX
  const depart = reglage[canal]
  const canalDuGeste = canal
  const k = AJUST_CANAUX[canalDuGeste]
  // COURSE : la largeur de la fenêtre balaie la PLAGE ENTIÈRE du canal. Les
  // deux membres sont en px ÉCRAN ; le quotient est sans dimension, et c'est lui
  // seul qui multiplie une amplitude exprimée dans l'unité du canal.
  const amplitude = (k.max - k.min) / Math.max(1, innerWidth)
  const bouger = (ev: PointerEvent): void => {
    if (ev.pointerId !== pid) return
    if (reglerUn(canalDuGeste, depart + (ev.clientX - x0) * amplitude)) generation()
  }
  const fin = (): void => {
    window.removeEventListener('pointermove', bouger)
    window.removeEventListener('pointerup', relacher)
    window.removeEventListener('pointercancel', relacher)
    window.removeEventListener('pointerdown', autreDoigt)
    window.removeEventListener('blur', fin)
    geste = null
  }
  const relacher = (ev: PointerEvent): void => {
    if (ev.pointerId !== pid) return
    fin()
  }
  /**
   * UN SECOND DOIGT TERMINE LE RÉGLAGE, à la valeur où il en est — comme si on
   * avait levé le doigt.
   *
   * Sans ça, pincer pour zoomer pendant un ajustement fait les DEUX à la fois :
   * `nav.capturesPointer` détourne le second contact bien avant que le
   * `pointerdown` du canvas n'arrive jusqu'ici, mais le PREMIER doigt, lui,
   * continue d'envoyer ses `pointermove` à `bouger` — la vue zoome et la teinte
   * tourne. L'écoute est donc sur `window` : elle voit le contact que le
   * handler du canvas ne verra jamais.
   *
   * On ne restaure PAS la valeur de départ : un demi-état (« ton pincement a
   * annulé ton réglage ») serait pire que l'arrêt net. Les boutons de la barre
   * ne la déclenchent pas, ils arrêtent la propagation de leur posé.
   */
  const autreDoigt = (ev: PointerEvent): void => {
    if (ev.pointerId !== pid) fin()
  }
  geste = { pid, fin }
  window.addEventListener('pointermove', bouger)
  window.addEventListener('pointerup', relacher)
  window.addEventListener('pointercancel', relacher)
  window.addEventListener('pointerdown', autreDoigt)
  window.addEventListener('blur', fin)
  return true
}

// ═══════════════ la coquille DOM ═══════════════

function majBouton(): void {
  document.getElementById('btn-ajust')?.classList.toggle('actif', actif)
}

function majLecture(): void {
  if (lectureEl === null || jaugeEl === null) return
  const parts: string[] = []
  for (const c of ['h', 's', 'b'] as AjustCanal[]) {
    const k = AJUST_CANAUX[c]
    const v = reglage[c]
    const txt = `${k.nom} ${v > 0 ? '+' : ''}${v}${k.unite}`
    parts.push(c === canal ? `▸ ${txt}` : txt)
  }
  lectureEl.textContent = compare ? `${parts.join('   ')}   — aperçu : AVANT` : parts.join('   ')
  const k = AJUST_CANAUX[canal]
  jaugeEl.style.left = `${((reglage[canal] - k.min) / (k.max - k.min)) * 100}%`
}

/**
 * Les boutons de la barre. `pointerdown` + `stopPropagation` comme tous les
 * contrôles de la coquille : un tap d'interface ne doit jamais atteindre les
 * filets `window.pointer*` de `main.ts` (leçon n°70, le tap qui tronquait le
 * trait en cours).
 */
function bouton(id: string, run: () => void): void {
  document.getElementById(id)?.addEventListener('pointerdown', (ev) => {
    ev.stopPropagation()
    ev.preventDefault()
    run()
  })
}

export function installAjust(h: AjustHote): void {
  barreEl = document.getElementById('ajust-barre')
  lectureEl = document.getElementById('ajust-lecture')
  jaugeEl = document.getElementById('ajust-jauge')
  porteeEl = document.getElementById('ajust-portee')
  nomEl = document.getElementById('ajust-nom')
  if (barreEl === null || lectureEl === null || jaugeEl === null || porteeEl === null || nomEl === null) {
    console.warn('[encre] Ajustements : coquille absente du DOM')
    return
  }
  // `hote` est posé APRÈS le garde, et c'est ce qui rend le module INERTE quand
  // sa coquille manque : `ouvrirAjust` sort sur `hote === null`. Posé avant, le
  // banc (ou un futur raccourci) aurait pu ouvrir un mode sans bandeau, sans
  // lecture et sans bouton de sortie — l'état sans indicateur ni sortie que la
  // règle UX interdit, et sans même Échap pour en sortir puisque la barre est
  // ce qui l'annonce.
  hote = h
  // La barre est un contrôle, pas une surface de dessin : aucun de ses posés ne
  // descend vers le canvas ni vers les filets de `main.ts`.
  barreEl.addEventListener('pointerdown', (ev) => ev.stopPropagation())
  document.getElementById('btn-ajust')?.addEventListener('pointerdown', (ev) => {
    ev.stopPropagation()
    ev.preventDefault()
    // Mode ouvert : le menu ne se rouvre pas par-dessus. La barre est le seul
    // pilote tant qu'un ajustement vit — et elle nomme ses sorties.
    if (actif) hote?.toast('Ajustement en cours — Appliquer, Annuler ou Échap')
    else togglePopover('ajust')
  })
  bouton('ajust-hsb', () => ouvrirAjust('hsb'))
  for (const c of ['h', 's', 'b'] as AjustCanal[]) {
    bouton(`ajust-canal-${c}`, () => {
      canal = c
      for (const autre of ['h', 's', 'b'] as AjustCanal[]) {
        document.getElementById(`ajust-canal-${autre}`)?.classList.toggle('actif', autre === c)
      }
      majLecture()
    })
  }
  // « Aperçu » se TIENT (comparaison avant/après de Procreate) : il rend les
  // couleurs de base tant que le doigt est dessus, et le réglage au relâché.
  const apercuEl = document.getElementById('ajust-apercu')
  apercuEl?.addEventListener('pointerdown', (ev) => {
    ev.stopPropagation()
    ev.preventDefault()
    if (!actif) return
    compare = true
    apercuEl.classList.add('actif')
    generation()
    // FILTRÉ PAR LE PORTEUR, comme le glissement dix lignes plus haut : sans ce
    // filtre, le relâché d'un doigt étranger — l'autre main sur le canvas, un
    // stylet approché — rendrait le réglage alors que le bouton est toujours
    // tenu. C'est la leçon n°71 prise à l'envers, et l'asymétrie entre les deux
    // gestes du même module était le vrai signal.
    const pid = ev.pointerId
    const fin = (): void => {
      compare = false
      apercuEl.classList.remove('actif')
      generation()
      window.removeEventListener('pointerup', relacher)
      window.removeEventListener('pointercancel', relacher)
      window.removeEventListener('blur', fin)
    }
    const relacher = (e2: PointerEvent): void => {
      if (e2.pointerId !== pid) return
      fin()
    }
    window.addEventListener('pointerup', relacher)
    window.addEventListener('pointercancel', relacher)
    // `blur` SANS filtre : plus aucun événement de pointeur n'arrivera, il n'y a
    // personne à filtrer (leçon n°71).
    window.addEventListener('blur', fin)
  })
  bouton('ajust-reinit', () => ajustRegler({ h: 0, s: 0, b: 0 }))
  bouton('ajust-appliquer', () => fermerAjust(true))
  bouton('ajust-annuler', () => {
    if (fermerAjust(false)) hote?.toast('Ajustement annulé — les couleurs sont revenues')
  })
  majBouton()
}
