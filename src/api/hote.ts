import type { BrushOptions } from '../tessellate'
import type { Camera } from '../camera'
import type { History, HistoryOp } from '../history'
import type { CleMetaApi } from '../persist'
import type { StrokeRec } from '../types'

/**
 * CE QUE LA FAÇADE DEMANDE À `main.ts` — et rien d'autre.
 *
 * Même motif que `RepereHote`, `ExportHote`, `TexteHote`, `RejeuHote` : le
 * moteur reste chez lui. C'est ce qui rend `src/api/` testable, remplaçable et
 * — surtout — incapable d'atteindre le chemin pointeur→pixel autrement que par
 * les portes énumérées ici.
 *
 * L'interface grandit tranche par tranche ; ce qui est ajouté plus tard est
 * marqué de sa tranche.
 */
export interface ApiHote {
  /* ─────────── T1 : le socle ─────────── */
  build: string
  /** Un geste RÉEL est-il en cours ? (`gestureActive()` de main.ts.) */
  gesteEnCours(): boolean
  /**
   * DEUX OBJETS VIVANTS DU MOTEUR, ET LA FAÇADE NE LES LIT QUE POUR CE QUE
   * LEUR NOM DIT — c'est une portée écrite, pas une promesse.
   *
   * `camera` sert à UNE chose (`cadre.ts` : lire la pose pour résoudre le cadre
   * « vue ») ; tout déplacement passe par `allerA`, `cadrerRectangle` ou
   * `zoomer`, qui savent, eux, ce qu'il faut invalider. `history` porte les
   * lots et l'annulation, dont la façade est un appelant ordinaire — au même
   * titre que ⌘Z.
   *
   * ⚠️ ILS RESTENT MUTABLES parce qu'`History` EST une API d'écriture (`push`,
   * `undo`, `ouvrirLot`) : la marquer `Readonly` mentirait sur ce que la façade
   * en fait. `Camera`, elle, est lue seule ici, mais son type porte des champs
   * publics que le moteur écrit à chaque frame — la figer côté façade
   * n'apporterait qu'un `as` de plus au site de l'hôte.
   *
   * `stack` a été RETIRÉ : `src/api/` ne l'a jamais lu. Une porte ouverte que
   * personne n'emprunte est une portée annoncée plus large qu'elle n'est.
   */
  camera: Camera
  history: History
  /** LE DOCUMENT, EN LECTURE SEULE. La façade le parcourt (`document.*`,
   * `objets.*`, `cadre.ts`) ; elle n'y écrit que par `poserTrait` et les portes
   * nommées ci-dessous, qui seules savent ce qu'il faut ré-enrôler et
   * invalider. `readonly` est ce qui l'empêche de pousser un `StrokeRec` à la
   * main dans un tableau que le moteur indexe (leçon n°36). */
  strokes: readonly StrokeRec[]
  /** La frame courante est périmée. */
  repeindre(): void
  toast(msg: string): void

  /* ─────────── T2 : dessiner ─────────── */

  /**
   * POSE UN TRAIT. Le seul chemin d'écriture d'encre de la façade — `addStroke`
   * puis l'enrôlement dans les structures de rendu, exactement comme le relâché
   * du pinceau et la pose d'un bloc de texte (`enrolerTrait`, main.ts).
   *
   * Ne pousse RIEN dans l'historique : c'est l'appelant qui décide de l'op,
   * parce que lui seul sait si le trait fait partie d'un lot. Et n'invalide
   * NI tuile NI vignette : c'est `rafraichirEmprise`, une fois par pas.
   */
  poserTrait(o: {
    points: Float32Array
    ox: number
    oy: number
    drawZoom: number
    brosse: BrushOptions
    couleur: string
    alpha: number
    layerId: number
    nd: number
  }): number
  /** Le profil géométrique d'une brosse, par son IDENTIFIANT (`tools.brushParams`) —
   * celui que `resoudreBrosse` rend, jamais un nom brut. */
  profilBrosse(kind: string): { geo: BrushOptions; size: number; alpha: number }
  /**
   * DÉSIGNE UNE BROSSE (L2a) : l'identifiant d'une brosse d'usine, celui d'une
   * brosse perso, ou le NOM d'une brosse perso. Rend son identifiant, ou la raison
   * du refus — qui nomme ce qui existe (`tools.resoudreBrosse`).
   */
  resoudreBrosse(nom: string): string | { refus: string }
  /** La bibliothèque de brosses, dans l'ordre d'affichage (`tools.bibliotheque`). */
  bibliotheque(): Array<{ id: string; nom: string; famille: string; moteur: string; usine: boolean; cachee: boolean }>
  /**
   * Un repère par son id, ou `null` — **en lecture seule**.
   *
   * ⚠️ C'EST UN ALIAS DE L'ENTRÉE VIVANTE DU CARNET, pas une copie : l'hôte le
   * rend sans cloner, parce que cloner tout le carnet pour lire un champ serait
   * O(repères) à chaque résolution de cadre. Le prix de ce choix est que la
   * façade tient un pointeur sur l'état du moteur, et `Readonly` est ce qui
   * l'empêche de l'écrire — déplacer un repère par un `r.x = …` dans
   * `cadre.ts` aurait été accepté par le typecheck et n'aurait rien persisté,
   * donc le repère serait revenu à sa place au rechargement, sans que rien ne
   * le dise. Qui veut modifier passe par `src/reperes.ts`, qui seul sait quoi
   * persister.
   */
  repereParId(id: number): Readonly<{
    id: number; nom: string; x: number; y: number; zoom: number; angle: number; nd?: number
  }> | null
  /** Le calque courant. */
  calqueCourant(): number
  /** La garde des deux refus d'un calque (verrouillé, masqué), ou `null`. */
  refusDeCalque(layerId: number): string | null
  /** Ce trait doit être réécrit sur le disque. */
  marquerSale(id: number): void
  /**
   * L'UNION DES EMPRISES D'UN PAS : tuiles du champ lointain à recuire et
   * vignette du calque à refaire, en UN appel.
   *
   * ⚠️ UN APPEL PAR PAS, JAMAIS PAR TRAIT — `TileField.invalidate` abandonne le
   * job de cuisson en cours. Appelé soixante-quatre fois sur seize frames, il
   * relance puis retue la cuisson à chaque frame et aucune tuile ne finit.
   * `wx0..wy1` sont des unités MONDE du nœud où les traits sont nés — `nd`,
   * OBLIGATOIRE (A99 a1) : les tuiles de ce nœud seules sont concernées.
   */
  rafraichirEmprise(e: { wx0: number; wy0: number; wx1: number; wy1: number; nd: number; layerId: number }): void
  /**
   * LA BUTÉE DE ZOOM DU DOCUMENT et le zoom demandé, DANS LES MÊMES UNITÉS
   * (celles de la racine) — la conversion depuis le nœud `nd` appartient à
   * l'hôte, qui seul connaît la table des nœuds. Les comparer soi-même à
   * partir d'un `drawZoom` local serait le piège d'unité n°50.
   */
  buteeDeZoom(drawZoom: number, nd: number): { demande: number; butee: number }

  /* ─────────── T7 : voir et cadrer ─────────── */

  /**
   * CAPTURE UN CADRE, ET REND SON IMAGE.
   *
   * ⚠️ LA POSE DE CAPTURE EST DONNÉE **DANS LES UNITÉS DU NŒUD `nd`**, et
   * c'est la seule forme qui marche en profondeur : au-delà du premier étage,
   * une pose de RACINE ne sait plus désigner ce cadre-là (`Camera.poserVue`
   * refuse un nœud qui n'est pas un ancêtre du nœud courant — la chaîne ne
   * descend pas). Le cadre est donc décrit par son CENTRE, son ANGLE et le
   * ZOOM LOCAL qui l'inscrit exactement dans l'image ; l'hôte épingle cette
   * pose, capture, et remet la sienne dans la MÊME tâche JS.
   *
   * `refus` porte le message CHIFFRÉ de l'exporteur quand il refuse (drain
   * incomplet, tuiles sans effets, allocation impossible) — la façade le rend
   * tel quel plutôt que d'inventer le sien : un refus déjà écrit et déjà
   * chiffré ne se réécrit pas plus mal (leçon n°78).
   */
  capturerCadre(o: {
    nd: number
    /** Centre du cadre, en unités MONDE de `nd`. */
    centreX: number
    centreY: number
    /** Angle du cadre, en RADIANS (au sens de `Camera.angle`). */
    angle: number
    /** Zoom LOCAL (px d'image par unité monde de `nd`) qui inscrit le cadre. */
    zoom: number
    largeurPx: number
    hauteurPx: number
    fond: boolean
    format: 'png' | 'jpeg'
    /**
     * Budget de CUISSON avant la capture, en ms — et il borne à lui seul les
     * trois termes de `drainerPourCapture` (file de montage, tuiles, LOD), qui
     * prennent leurs propres plafonds en `Math.min` avec lui. La façade en
     * choisit un petit : une capture d'API tourne dans le ticker de drainage,
     * pas au bout d'un clic.
     */
    drainMs: number
  }): {
    canvas: HTMLCanvasElement | null
    refus: string | null
    /** Traits encore à cuire au moment du refus — 0 quand ce n'est pas la cause. */
    reste: number
  }
  /**
   * LES DEUX PLAFONDS D'IMAGE DE L'EXPORTEUR — côté maximal (texture GPU, lu
   * au runtime) et nombre de pixels. Publiés parce que la façade doit refuser
   * un cadre trop allongé AVANT que quoi que ce soit soit redimensionné : le
   * refus de l'exporteur, lui, arrive après. Les recopier ici en aurait fait
   * deux vérités (leçon n°79).
   */
  plafondsImage(): { cote: number; pixels: number }
  /** La pose courante, dans les unités de son nœud. `angle` en DEGRÉS. */
  poseCourante(): PoseApi
  /**
   * LA POSE **VISÉE** — les cibles `tx/ty/tzoom`, dans les unités du même nœud.
   *
   * ⚠️ ELLE EXISTE PARCE QU'UN VOYAGE QUI GLISSE N'EST PAS ARRIVÉ. `allerA`
   * sans `instantane` n'écrit QUE les cibles : l'interpolation du ticker fait
   * le trajet sur plusieurs frames. Rendre `poseCourante()` juste après, c'est
   * rendre la pose d'AVANT le voyage en la présentant comme son résultat — un
   * chiffre faux est pire qu'un chiffre absent (leçon n°78). Le modèle reçoit
   * donc la pose où la caméra VA, et le drapeau qui dit qu'elle y va encore.
   */
  poseVisee(): PoseApi
  /**
   * VA À UNE POSE — le chemin de voyage des repères, tel quel (`allerAPose`).
   * `angle` en RADIANS ici : c'est la porte du moteur, pas celle du modèle.
   *
   * Rend **false** quand le voyage n'a PAS eu lieu : `nd` valide mais absent de
   * la table du document (un `.encre` importé sans son étage). La caméra n'a
   * alors pas bougé, et l'appelant NOMME le refus — rendre une pose visée pour
   * un voyage qui n'a pas eu lieu serait un chiffre faux présenté comme un
   * résultat (leçon n°78).
   */
  allerA(p: { x: number; y: number; zoom: number; angle: number; nd?: number }, instantane: boolean): boolean
  /**
   * Amène la vue sur un rectangle du nœud `nd`, par le MÊME voyage.
   *
   * ⚠️ **UN DISCRIMINANT, PAS UN BOOLÉEN**, parce que ce refus a DEUX causes
   * qui ne se corrigent pas pareil : un rectangle dénormal ne donne pas de
   * zoom utilisable (`viewW / w = Infinity`, et l'écrire dans la pose sortirait
   * des `NaN` sur toute la frame suivante — n°64), tandis qu'un nœud absent de
   * la table est un lieu qui n'existe pas dans ce document. Un `false` unique
   * les avait fondues sous un seul message (« élargis le cadre »), qui est faux
   * pour la seconde. Dans les deux cas la caméra n'a PAS bougé.
   */
  cadrerRectangle(
    rect: { x0: number; y0: number; x1: number; y1: number }, nd: number, angle: number,
  ): 'ok' | 'zoom-inutilisable' | 'noeud-inconnu'
  /** Multiplie le zoom autour du centre de la fenêtre. */
  zoomer(facteur: number): void
  reperes(): RepereApi[]
  /** Pose un repère sur la vue courante, ou `null` s'il a été refusé. */
  creerRepere(nom?: string): RepereApi | null

  /* ─────────── T8 : lot, brouillon, objets nommés, calques ─────────── */

  /**
   * TOUTES CES PORTES POUSSENT LEUR PROPRE OP D'HISTORIQUE ET RENDENT SON
   * `opId` — contrairement à `poserTrait`, qui n'historise rien.
   *
   * L'asymétrie est voulue et tient en une phrase : un trait posé peut faire
   * partie d'un lot de traits que la façade assemble (elle seule sait
   * lesquels), tandis qu'un groupe, un déplacement ou une suppression sont des
   * pas ENTIERS dont l'hôte connaît seul la forme exacte (les tableaux
   * avant/après, les ids, l'index d'un calque). Écrire l'op ici, au site de la
   * mutation, est ce qui empêche le document et sa pile de diverger (leçon
   * n°36) ; et comme le lot vit dans `History`, ces ops y tombent toutes seules
   * quand un lot est ouvert.
   */

  /** Un identifiant de groupe de traits jamais utilisé. */
  nouveauGroupe(): number
  /** Range ces traits dans ce groupe, en un pas d'annulation. */
  grouperTraits(ids: number[], groupId: number): number
  /**
   * LES TRAITS VIVANTS DE PLUSIEURS GROUPES, EN UN SEUL BALAYAGE — et c'est la
   * raison de la forme plurielle. Une porte par groupe obligeait `objets.lister`
   * et la fabrique d'étiquettes à parcourir `strokes[]` une fois PAR OBJET :
   * O(objets × traits), donc des dizaines de millisecondes sur un document
   * dense pour une simple LECTURE, dans le ticker de drainage. La table rendue
   * porte une entrée par groupe demandé, vide comprise.
   */
  idsParGroupe(groupIds: readonly number[]): Map<number, number[]>
  /** Translate des traits. `dx`/`dy` en unités MONDE du nœud où ils sont nés. */
  deplacerTraits(ids: number[], dx: number, dy: number): number
  /**
   * Réécrit la couleur de traits déjà cuits — le chemin des ajustements.
   * `null` quand AUCUN trait ne change de couleur : un pas d'annulation qui ne
   * défait rien de visible n'entre pas dans la pile, la règle que le panneau
   * d'ajustement applique déjà en refusant des « réglages neutres ».
   */
  recolorerTraits(ids: number[], hex: string): number | null
  /**
   * ÉCHELLE ET ROTATION D'UN OBJET, par le MÊME chemin que la transformation
   * d'une sélection (`applyXformToStroke` + `setStrokeGeometry`), donc par
   * RE-SWAP de géométrie : on rend ce qu'on a pris, on ne rejoue jamais
   * l'opération inverse (doctrine de la 3E). Exact par construction, et sans
   * re-simulation de la pression (leçon n°56).
   *
   * `centre` est en unités MONDE du nœud des traits ; `theta` en RADIANS ;
   * `k` est un facteur d'échelle uniforme. Rend l'`opId`, ou `null` si aucun
   * trait vivant n'a été touché.
   */
  transformerObjet(
    ids: number[], centre: { x: number; y: number }, k: number, theta: number,
  ): number | null
  /**
   * LA MÊME TRANSFORMATION RENDRAIT-ELLE UNE IMAGE ILLISIBLE ? (calque-image T2)
   * — la raison, ou `null`. Lecture PURE, mêmes arguments que `transformerObjet` :
   * l'appelant la prend AVANT sa première écriture (la règle de `objets.modifier`).
   */
  refusTransformation(
    ids: number[], centre: { x: number; y: number }, k: number, theta: number,
  ): string | null
  /** Gomme LOGIQUE (le trait n'est jamais détruit), en un pas d'annulation. */
  effacerTraits(ids: number[]): number
  /** Le nœud dans lequel un trait est né — pour refuser d'additionner les
   * unités de deux référentiels différents (leçon n°50). */
  noeudDuTrait(id: number): number | null
  /**
   * L'ID DU PREMIER TRAIT EN GLISSEMENT parmi ceux-ci, ou `null`.
   *
   * ⚠️ ELLE EXISTE POUR REFUSER, ET NON POUR CONTOURNER. Un trait `dragging`
   * est SORTI de son champ de chunks et vit dans le conteneur de meshes le
   * temps du geste ; le remettre par `setStrokeGeometry` le rendrait au champ
   * au milieu du glissement, là où le moteur, lui, écrit la géométrie à la main
   * puis referme le geste d'un bloc (`applyTransformOp` + `endSelectionDrag`).
   * Reprendre cette branche-là demanderait de la dupliquer pour un objet
   * arbitraire — elle referme la SÉLECTION entière, pas un objet. On refuse
   * donc, en le nommant : le seul état qui y mène est une salve de flèches en
   * cours, et un refus de plus y coûte moins qu'un trait rendu au champ à
   * l'instant où la main le déplace.
   */
  enGlissement(ids: readonly number[]): number | null

  calques(): Array<{
    id: number; nom: string; visible: boolean; opacite: number; fusion: string; verrouille: boolean
  }>
  /** `null` = plafond de calques atteint, ou `auDessusDe` inconnu. */
  creerCalque(nom: string | undefined, auDessusDe: number): { id: number; nom: string; opId: number } | null
  /** `opId` à `null` = rien d'annulable n'a changé (visibilité, calque actif). */
  modifierCalque(o: {
    id: number; visible?: boolean; opacite?: number; fusion?: string; actif?: boolean
  }): { id: number; opId: number | null } | null
  /** Combien de traits VIVANTS ce calque porte — lu sur le document, pour
   * refuser une suppression trop grosse AVANT d'en retirer le premier. */
  traitsDuCalque(id: number): number
  /** `null` = calque inconnu, verrouillé, ou dernier de la pile. */
  supprimerCalque(id: number): { traits: number; opId: number } | null
  /** `null` = la liste ne décrit pas exactement la pile. */
  reordonnerCalques(ordre: number[]): number | null
  /**
   * FUSION VERS LE BAS, par le chemin du bouton du panneau — donc avec ses
   * refus (écrêtage, flou, masque, opacité, mode ou visibilité du calque du
   * dessus ou de celui du dessous), que l'utilisateur connaît déjà.
   *
   * `o.dessinerDansLaCible` : RÉSERVÉ à `brouillon.valider` — l'aspect de la
   * cible n'est alors plus une cause de refus, seul celui du brouillon l'est
   * (sémantique et raison : `layerOps.onMergeDown`).
   *
   * ⚠️ CE CHEMIN-LÀ REFUSE EN SILENCE (un toast, et il rend la main). La
   * réponse dit donc si le calque a VRAIMENT disparu : sans ça,
   * `brouillon.valider` aurait annoncé une fusion qui n'a pas eu lieu et
   * refermé le lot sur un calque de brouillon resté là — un état sans sortie.
   *
   * ⚠️ ET ELLE REND LA CIBLE, lue AVANT la fusion. « Vers le bas » désigne le
   * calque d'en dessous dans l'ordre COURANT de la pile, pas celui qu'un
   * appelant visait plus tôt : un réordonnancement entre les deux fait verser
   * ailleurs, et l'annoncer d'après l'intention serait un chiffre
   * juste-en-apparence (leçon n°78). `null` = il n'y a pas de calque en
   * dessous, donc rien à fusionner.
   */
  fusionnerVersLeBas(layerId: number, o?: { dessinerDansLaCible?: boolean }): { fusionne: boolean; cible: number | null }
  /** Ce calque existe-t-il encore dans la pile ? */
  calqueExiste(id: number): boolean

  /* ─────────── T9 : le texte, et la lecture du document ─────────── */

  /**
   * POSE UN TEXTE SANS CLAVIER — par la composition ORDINAIRE, jamais par un
   * second chemin de glyphes (`poserTexteApi`, `src/texte.ts`).
   *
   * ⚠️ `centre` EST EN UNITÉS MONDE DE LA RACINE et `tailleMonde` EN UNITÉS
   * MONDE, pas en px de dessin : le module de texte fige le zoom de la vue à
   * l'ouverture de sa composition, et lui seul peut donc convertir un corps
   * (leçon n°50 — la conversion vit là où les deux unités sont connues). La
   * façade refuse d'ailleurs tout cadre hors racine avant d'arriver ici.
   *
   * Rend un refus NOMMÉ plutôt qu'une exception (le module de texte parle en
   * toasts), et l'`opId` du pas d'annulation que le poseur a poussé — un seul
   * `batch` pour tout le bloc. `null` quand rien n'a été posé.
   */
  poserTexte(o: {
    centre: { x: number; y: number }
    texte: string
    police?: string
    tailleMonde: number
    largeurMonde?: number
    alignement?: 'gauche' | 'centre' | 'droite' | 'justifie'
    couleur?: string
    contour?: boolean
    epaisseurMonde?: number
    opacite?: number
  }): { ok: boolean; raison: string | null; code: 'entree-invalide' | 'verrou' | 'interne' | null; avertissements: string[]; opId: number | null }
  /** Les polices EMBARQUÉES, prêtes. Attendue avant le premier `dessin.texte` :
   * un refus rendu au modèle doit être une vraie impossibilité, pas une course
   * perdue au premier appel. */
  preparerPolices(): Promise<void>
  /**
   * EMPRUNTE LE CALQUE ACTIF, et rend la fonction qui remet TOUT en place.
   *
   * La façade s'en sert pour un `dessin.texte` visant un autre calque : le
   * poseur de bloc écrit dans le calque ACTIF, c'est le chemin du bouton, et on
   * ne s'en écarte pas.
   *
   * ⚠️ ELLE REND UNE FONCTION, ET NON UN SIMPLE `setActive`, PARCE QUE
   * `setActive` DÉTRUIT DE L'ÉTAT AU PASSAGE : il retire le calque visé de la
   * SÉLECTION SECONDAIRE de l'utilisateur (« le Primary n'est jamais aussi
   * Secondary »). Rendre l'actif ne suffit donc pas — le calque emprunté serait
   * sorti de la sélection multiple sans que rien ne le dise. La restauration
   * vit ICI, au site qui connaît l'état détruit, plutôt que recopiée à chaque
   * emprunt (leçon n°79).
   *
   * Emprunter le calque DÉJÀ actif ne fait rien du tout, et rend une fonction
   * qui ne fait rien non plus : un aller-retour sur soi-même re-parenterait les
   * conteneurs vifs et notifierait le panneau pour rien.
   */
  emprunterCalque(id: number): () => void
  /** Les ids de la sélection courante de l'utilisateur, les effacés exclus. */
  selection(): number[]
  /** Le nom du document ouvert, tel que la Galerie l'affiche. `''` quand
   * l'index de la Galerie ne dit rien — un champ vide vaut mieux qu'un nom
   * inventé (leçon n°78). */
  nomDocument(): string

  /**
   * LES MÉTAS DE LA FAÇADE, rangées avec le document. `objets` en T8 ; `style`
   * et `promptCanevas` en T9 — la table des clés vit dans `metas.ts`
   * (`CLES_META_API`), pas ici.
   */
  lireMeta(cle: CleMetaApi): unknown
  ecrireMeta(cle: CleMetaApi, v: unknown): void
  /**
   * LE JETON DE DOCUMENT — incrémenté à chaque bascule de document. La façade
   * s'en sert pour savoir que ses métas ne sont plus celles du document ouvert :
   * un compteur, jamais un rappel à câbler dans un ordre d'initialisation
   * (leçon n°11).
   */
  jetonDocument(): number

  /* ────── T10 : le ruban vif, la mesure, les fichiers ────── */

  /**
   * LE RUBAN VIF, PILOTÉ — le rythme `vivant`.
   *
   * ⚠️ C'EST LE MÊME PIPELINE QUE LA MAIN, et c'est tout l'intérêt : ces
   * quatre portes écrivent dans le ruban PROVISOIRE de `main.ts`, le bloc par
   * frame le tessellle, et la fin de trait ORDINAIRE le finalise. Aucun second
   * chemin de rendu, aucune seconde fin de trait — un ruban parallèle aurait
   * sa propre latence, son propre fondu et ses propres bugs, et il divergerait
   * à la première tranche de sensation. Le trait qui en sort n'est pas
   * « comme » un trait de la main : c'en est un.
   *
   * `vifDebut` REFUSE quand un geste réel est en cours : la main a toujours la
   * priorité. Elle rend le REFUS, jamais une exception — voir juste en dessous.
   */
  /**
   * `null` quand la pointe est posée ; sinon **le refus, en clair**. Deux
   * causes qui ne se corrigent pas pareil — un geste réel (attends) et un
   * calque verrouillé ou masqué (déverrouille-le) — donc jamais un booléen
   * qui les fondrait sous un seul message (leçon n°78).
   */
  vifDebut(o: {
    /** px ÉCRAN — l'unité du ruban provisoire. */
    x: number
    y: number
    /** Pression du premier point, dans [0, 1]. */
    p: number
    brosse: BrushOptions
    couleur: string
    alpha: number
    layerId: number
  }): string | null
  /** Pousse un point dans le ruban. `false` = le ruban n'est plus le nôtre. */
  vifPoint(x: number, y: number, p: number): boolean
  /**
   * LA FIN ORDINAIRE, celle du relâché de la main. Rend les ids des traits nés
   * et l'`opId` de leur pas d'annulation — lus APRÈS la pose, sur le document.
   * `null` quand le ruban n'était plus le nôtre.
   */
  vifFin(): { ids: number[]; opId: number | null } | null
  /** Abandonne le trait vif s'il court encore, et rend le calque emprunté. */
  vifAnnuler(): void
  /**
   * LE RUBAN EST-IL ENCORE CELUI DU VIF ?
   *
   * ⚠️ CE N'EST PAS « DESSINE-T-ON ? ». Un `pointerdown` de la main pendant un
   * trait vif REMPLACE le ruban : `drawing` reste vrai, mais les points qui y
   * entrent appartiennent désormais à la pointe. Le pilote interroge donc
   * l'IDENTITÉ du ruban, pas l'état du dessin — sinon il continuerait à
   * pousser ses points dans le trait de Reda.
   */
  vifTientLeRuban(): boolean
  /**
   * LA CAMÉRA EST-ELLE RESTÉE EXACTEMENT OÙ ELLE ÉTAIT AU DÉPART DU TRAIT VIF ?
   *
   * ⚠️ SANS ELLE, UN PAN PENDANT UN TRAIT VIF REND UNE ENCRE FAUSSE SOUS UN
   * `ok: true`. Le ruban est en px ÉCRAN et la fin de trait convertit avec la
   * caméra de LA FIN : un déplacement en cours de route met une marche dans le
   * trait, une rotation le tord. Sous la main l'invariant tient tout seul ; un
   * trait vif dure des secondes, les mains libres.
   */
  vifCameraImmobile(): boolean
  /** La caméra est-elle arrivée ET sans inertie ? Lu avant de démarrer un
   * rythme vivant : une caméra qui glisse encore ferait refuser le premier pas. */
  cameraAuRepos(): boolean
  /** Le nœud de la caméra — celui dans lequel une fin de trait convertit. */
  noeudCourant(): number
  /**
   * Monde → px écran dans le nœud `nd`. **Rend un booléen et n'alloue rien** :
   * le résultat se lit dans `camera.ecrX` / `camera.ecrY`, exactement comme
   * chez l'appelant du moteur. Appelée une fois par point poussé dans le ruban
   * vif, elle ne peut pas rendre d'objet (leçon du chemin chaud). `false` = le
   * nœud n'est pas dans la chaîne de la caméra.
   */
  mondeVersEcran(wx: number, wy: number, nd: number): boolean
  /**
   * ÉCRIT LE DOCUMENT AU FORMAT NATIF et rend son poids, son nom et ses
   * octets en base64. Asynchrone : la compression ne tient pas dans une frame.
   */
  exporterDocument(): Promise<{
    ok: boolean; refus: string | null; nom: string | null; octets: number; traits: number
  }>
  /** REMPLACE le document par ces octets. Asynchrone, et il incrémente le
   * jeton de document — la garde de reprise de la file s'en charge. */
  importerDocument(octets: Uint8Array): Promise<{
    ok: boolean; refus: string | null; cause: string | null
    traits: number; calques: number; avertissements: string[]; copie: string | null
  }>
  /**
   * LA GÉNÉRATION DES OCTETS DU DERNIER EXPORT — un compteur incrémenté à
   * chaque écriture, par QUI QUE CE SOIT (le bouton du panneau, le bandeau
   * « sans sauvegarde », une sonde, la façade).
   *
   * ⚠️ ELLE EXISTE PARCE QUE L'ENCODAGE S'ÉTALE SUR PLUSIEURS FRAMES : sans
   * elle, un export déclenché à la main pendant qu'un agent exporte ferait
   * concaténer les octets de deux fichiers sous un `ok: true`. La façade la
   * capture à la résolution de son écriture et la compare à chaque tranche.
   */
  octetsGeneration(): number
  /** La taille du dernier export, en octets. `0` s'il n'y en a pas eu. */
  octetsLongueur(): number
  /**
   * UNE TRANCHE du dernier export, en base64 — parce que `btoa` ne se découpe
   * pas tout seul et qu'il coûte 77,8 ms sur 4 Mo (mesuré), soit cinq frames
   * hors budget. `longueur` doit être un MULTIPLE DE 3, sauf pour la dernière
   * tranche : sinon `btoa` remplit son groupe de `=` et la concaténation est
   * invalide.
   */
  octetsBase64Tranche(debut: number, longueur: number): string
}

/**
 * UNE POSE DE CAMÉRA TELLE QUE LA FAÇADE LA REND. `x/y/zoom` dans les unités
 * de `nd` ; `angle` en DEGRÉS ; `etage` le nombre d'étages sous la racine et
 * `log2` le logarithme du zoom TOTAL — la seule grandeur d'échelle qui reste
 * lisible quand le zoom composé sort du domaine du f64.
 */
export interface PoseApi {
  x: number
  y: number
  zoom: number
  angle: number
  nd: number
  etage: number
  log2: number
}

/**
 * UN REPÈRE TEL QUE LA FAÇADE LE REND — la MÊME forme pour la liste et pour
 * celui qu'on vient de poser. Deux formes auraient divergé au premier champ
 * ajouté, et c'est celle de la liste que le modèle aurait apprise (n°79).
 *
 * `x/y/zoom` sont dans les unités de `nd` ; `angle` en DEGRÉS, comme celui de
 * `camera.pose` — l'API ne doit avoir qu'UNE unité d'angle du côté du modèle
 * (n°50), et les radians restent du côté du moteur, où `camera.allerRepere`
 * les lit sur le carnet lui-même sans passer par cette forme-ci.
 */
export interface RepereApi {
  id: number
  nom: string
  x: number
  y: number
  zoom: number
  angle: number
  nd?: number
  /** L'étage du nœud du repère, ou `null` si ce nœud est inconnu du document. */
  etage: number | null
}

export type { BrushOptions, HistoryOp }
