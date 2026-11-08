import {
  ancreDyadique,
  descendre,
  doitDescendre,
  doitMonter,
  E as ETAGE_E,
  monter,
  normaliserPose,
  RACINE,
  SEUIL_EXACT,
  TableNoeuds,
  ZOOM_PLAFOND_ETAGE,
  type Vue,
  vue as vueDepuis,
} from './etage'
import { planifierVol, poserVol, type PoseVol, type Vol } from './vol'

/**
 * Caméra infinie : centre monde (f64) + zoom composé (f64, ~10^12 de
 * profondeur). Cible + valeur rendue interpolée exponentiellement (~90 ms)
 * sur la boucle rAF — le zoom « glisse » comme dans le viewer EP.
 *
 * Précision : toutes les positions monde sont relatives à une origine
 * flottante. Quand |centre| × zoom devient grand, `rebasePropose` DEMANDE un
 * décalage de l'origine du monde ; c'est l'appelant (main.ts) qui l'accepte ou
 * le REFUSE — au nom de l'encre déjà posée, dont la finesse borne la distance
 * qu'une origine peut prendre sans l'écraser (bug de l'encre fine,
 * docs/bug-effondrement-encre-fine.md) — puis `rebaseAppliquer` l'exécute et
 * l'appelant décale les origines des traits du même offset.
 */

/**
 * LE VIEWPORT PENCHÉ, exprimé en MONDE (T23).
 *
 * `viewWorldBounds` rend l'AABB de ce quadrilatère, et cette AABB attrape
 * jusqu'à **×1,9 d'items de plus à 45°** — tous hors écran (mesuré à 100 000
 * traits : 2 443 items à 0°, 4 806 à 45°, dont 2 576 seulement sont dans le
 * quad). Le surcoût CPU n'est pas le problème ; ce qui l'est, c'est que la
 * DÉCISION de densité (`MAX_MOUNTED`) se prend sur ce compte-là et bascule le
 * moteur en champ lointain pour un canevas simplement penché.
 *
 * D'où ce quad, que l'index consomme comme un filtre de plus : deux axes de
 * SÉPARATION supplémentaires, ceux du viewport — les deux axes du monde étant
 * déjà faits par le test de bbox. `null` = canevas droit, et rien de tout ceci
 * ne s'exécute.
 *
 * `u` et `v` sont les axes ÉCRAN vus depuis le monde ; `hu`/`hv` leurs
 * demi-longueurs en unités MONDE. Un point est à l'écran ssi ses projections
 * sur u et v tiennent dans hu et hv — ce qui est exactement la définition de
 * `worldToScreen`, écrite dans l'autre sens.
 */
export interface ViewQuad {
  cx: number
  cy: number
  ux: number
  uy: number
  vx: number
  vy: number
  hu: number
  hv: number
}

const SMOOTH_TAU_MS = 90
const MIN_ZOOM = 1e-9
/**
 * ⚠️ `MAX_ZOOM = 1e15` A ÉTÉ RETIRÉE (T4, `docs/zoom-profond.md` §6.0 : « aucune
 * constante de profondeur maximale, nulle part »). Ce commentaire reste à sa
 * place parce qu'une constante qui disparaît sans dire pourquoi se réécrit.
 *
 * Ce qu'elle protégeait : « au-delà de 1e15 la chaîne f64 elle-même perd son
 * sens » — l'erreur d'origine flottante ramenée à l'écran, `1e12 × 2⁻⁵³`. Cette
 * phrase parle des coordonnées de RACINE. Depuis la phase 2, la caméra ne vit
 * plus à la racine : elle vit dans un nœud où sa pose est petite et où son zoom
 * LOCAL est borné par la bande stable `[2⁻⁴, 2³²)`. La protection est donc
 * passée à la bascule elle-même, et le seul mur restant est celui du DOMAINE du
 * double (`Camera.basculer`, `ZOOM_PLAFOND_ETAGE`), pas un chiffre choisi.
 *
 * Ce que ça change, et c'est le seul changement OBSERVABLE hors profondeur :
 * sur un document dont l'encre a été tracée profond, la butée était
 * `min(RATIO_MAX × maxDrawZoom, 1e15)` et devient `RATIO_MAX × maxDrawZoom`.
 * Un document tracé à ×1 bute toujours à 10^11 : rien ne bouge (`banc:etage`).
 */
const REBASE_THRESHOLD = 1e12
/**
 * LE PRODUIT MAXIMAL SANS REBASAGE — la seconde butée de zoom, celle de la
 * PRÉCISION (2026-09-01, bug de l'encre fine).
 *
 * Quand main.ts REFUSE le rebasage (l'encre fine du document ne survivrait pas
 * à la translation), la caméra continue de vivre loin de l'origine, et son
 * erreur écran croît comme `|centre| × zoom × 2⁻⁵²`. À 10¹² c'est 2·10⁻⁴ px ;
 * à 10¹⁴, 2·10⁻² px — encore invisible ; à 10¹⁶ ce serait 2 px, un tremblement.
 * On s'arrête donc à 10¹⁴ : `zoomAt` écrête le zoom à `10¹⁴ / |centre|` tant
 * que le refus tient, et le dit (`buteePrecision`, annoncé par main.ts).
 * Par la main, un pan ne fait croître le produit que d'UN par pixel parcouru :
 * c'est le ZOOM, loin de l'origine, qui le fait bondir — d'où le site.
 */
const PRODUIT_MAX_SANS_REBASE = 1e14
/** La soupape du rite EN VOL : facteur sur `REBASE_THRESHOLD` au-delà duquel
 * une caméra non posée demande quand même (voir `rebaseDemande`). 100 ⇒ le
 * produit rendu ne dépasse jamais 10¹⁴ = `PRODUIT_MAX_SANS_REBASE`. */
const SOUPAPE_EN_VOL = 100

/**
 * INERTIE DU PAN (tranche 4.11). Le viewer EP décrit un « momentum décrémenté
 * image par image » sans le chiffrer (analyse-zoom-endlesspaper.md §5) : la
 * seule constante calibrée du doc est celle du zoom (~90 ms). Faute de source,
 * physique standard — décroissance exponentielle — et une constante de temps
 * SEULE à juger par la main de Reda : distance totale d'un lâcher = v₀ × τ
 * (2 px/ms de lancer → 640 px), durée jusqu'au seuil d'arrêt = τ·ln(v₀/vArrêt).
 */
const GLIDE_TAU_MS = 320
/** Sous ce lancer, AUCUNE glisse : un pan posé lentement ne dérive pas. */
const GLIDE_MIN_PX_MS = 0.15
/** Arrêt NET : sous ce seuil il reste τ×v = 9,6 px à parcourir, invisibles —
 * et surtout plus aucun travail par frame (la caméra n'est plus `dirty`). */
const GLIDE_STOP_PX_MS = 0.03
/** Garde-fou : une frame perdue (GC, onglet) peut faire arriver un mouvement
 * coalescé énorme en 1 ms. 6 px/ms = 1 920 px de glisse, déjà au-delà de
 * l'écran ; au-delà c'est du bruit de mesure, pas un geste. */
const GLIDE_MAX_PX_MS = 6
/** `2^SEUIL_EXACT`, pré-élevé UNE fois : le seuil du chemin neutre de
 * `poserVue` (Δ = 0), écrit par trait visible et par frame — pas
 * d'exponentielle sur ce chemin-là. */
const SEUIL_EXACT_LIN = 2 ** SEUIL_EXACT
/** La bande d'hystérésis de la bascule par trait (cf. `Camera.exigeExact`) :
 * un trait en ARÊTE ne la rend qu'à `zoomₐ` ×4 sous le seuil d'entrée. */
const EXACT_SORTIE = 4

export class Camera {
  /* ─────────── LA POSE LOCALE — l'état AUTORITAIRE (phase 2, T1) ───────────
   *
   * Ces six nombres sont la caméra DANS LES UNITÉS DE SON NŒUD (`node`), et
   * c'est sur eux que tous les écrivains travaillent. Ce que le reste du moteur
   * lit — `x`, `y`, `zoom`, `tx`, `ty`, `tzoom` — sont des ACCESSEURS qui
   * composent jusqu'à la racine.
   *
   * ⚠️ TANT QUE `node === 0`, LA COMPOSITION EST L'IDENTITÉ : les accesseurs
   * rendent ces champs tels quels, au bit. C'est ce qui rend le neutre de cette
   * tranche prouvable PAR CONSTRUCTION plutôt que vérifiable site par site — et
   * c'est la raison pour laquelle on ne câble pas `vue(nd)` aux ~105 sites de
   * classe A : ils demandent tous la vue depuis le nœud des objets qu'ils
   * traitent, et en T1 tous les objets sont à la racine.
   */
  /* ─── LA RÈGLE, EN UNE LIGNE : qui a le droit de lire `_x/_y/_z` ───
   *
   * Ce partage a produit CINQ défauts pendant l'écriture de la tranche — la
   * butée débranchée, `fitTo` qui envoyait le document 2³² fois trop loin, six
   * fonctions-frontière qui lisaient encore le local, et la composition qui
   * allouait un couple par appel dans le chemin chaud — tous invisibles au
   * typecheck et tous du même motif. Il s'énonce donc UNE fois, ici :
   *
   *  • **ARITHMÉTIQUE INTERNE → champs LOCAUX.** Tout ce qui n'exprime que des
   *    DELTAS ou des ancres dérivées de la pose elle-même : `panBy`,
   *    `panDirect`, `zoomAt`, `zoomAtDirect`, `update`, `startGlide`. Un delta
   *    écran vaut `dPx / zoomLocal` en unités du nœud — c'est exactement
   *    `dPx / zoomTotal` en unités de racine, la même chose écrite deux fois.
   *    Y composer serait FAUX.
   *
   *  • **FRONTIÈRES (elles rendent ou reçoivent du MONDE) → accesseurs
   *    COMPOSÉS.** `screenToWorld`, `worldToScreenX/Y`, `screenVecToWorld`,
   *    `viewWorldBounds`, `viewQuad`, `worldRectToScreen`. Le document est en
   *    unités de RACINE (en T1, tout y vit) : leur faire lire un champ local
   *    mélangerait deux référentiels dans une même soustraction (n°50).
   *
   *  • **ÉCRIVAINS DE POSE ABSOLUE → `racine()` d'abord.** Les six setters,
   *    `fitTo`, `setAngleAround` : on leur donne un point du monde, ils ne
   *    peuvent pas l'écrire dans un champ de nœud.
   *
   *  • **COMPARAISONS À UNE BORNE DE RACINE → grandeur TOTALE.** La butée de
   *    `zoomAt` (`plafondZoom`, `MAX_ZOOM`) ; le seuil de `rebaseDemande`,
   *    qui s'y soustrait en REFUSANT hors racine.
   *
   * ⚠️ Et la précision, elle, ne vient PAS d'ici en T1 : composer jusqu'à la
   * racine rend exactement l'arithmétique d'avant la tranche. C'est voulu — le
   * document est encore tout entier à la racine, et c'est le ré-ancrage de la
   * phase 1 qui tient la précision. Le gain de précision est en T2, quand les
   * traits porteront leur propre `nd`.
   */
  private _x = 0
  private _y = 0
  private _z = 1
  private _tx = 0
  private _ty = 0
  private _tz = 1
  dirty = true

  /* ─────────────────── L'ÉTAGE (phase 2, T1) ─────────────────── */

  /**
   * LE NŒUD DE LA CAMÉRA. `0` = la racine, et c'est l'état de tout document
   * jusqu'à ce qu'on plonge. La caméra POSSÈDE son `node` ; la table de nœuds,
   * elle, appartient au document (§6.3) — T3 la persistera.
   */
  node = 0

  /**
   * La table de nœuds. Elle vit ici pour l'instant parce que T1 est la seule
   * tranche qui en crée, et que rien d'autre ne la lit encore ; T2/T3 la
   * remonteront au document, où elle appartient.
   */
  readonly table = new TableNoeuds()

  /**
   * ⚠️ COMBIEN DE BASCULES ONT EU LIEU — un compteur, pas un drapeau.
   *
   * Il n'est lu par AUCUNE décision : il existe pour que le banc puisse
   * demander « la bascule a-t-elle eu lieu ? » au lieu de le déduire d'un
   * pixel. Un mécanisme qu'on ne peut pas interroger est un mécanisme qui peut
   * mourir en silence — c'est `f9b7305`, et ça a coûté une tranche entière.
   */
  bascules = 0

  /**
   * COMBIEN DE DESCENTES LE DOMAINE DU f64 A REFUSÉES (T4) — le seul mur de
   * profondeur qui reste, et il se DIT.
   *
   * Il ne vaut zéro que parce qu'on n'a pas atteint l'étage 32 ; ce n'est pas
   * un drapeau d'erreur, c'est la frontière nommée de la tranche. Le banc le
   * lit pour prouver que la butée qu'il rencontre est bien celle-là et pas une
   * constante oubliée quelque part.
   */
  descentesRefusees = 0

  /* ── LES ACCESSEURS — la caméra vue depuis la RACINE ──
   *
   * `composer` remonte les origines des nœuds traversés. Quand `node === 0` la
   * chaîne est VIDE : les accesseurs rendent le champ local tel quel, sans une
   * opération flottante ni un appel, donc AU BIT.
   */

  /**
   * La composition `local → racine` d'un point. Elle écrit dans `_cx/_cy` et ne
   * rend RIEN.
   *
   * ⚠️ Pas de couple rendu par valeur, et ce n'est pas un détail de style :
   * `worldToScreenX/Y` appellent les accesseurs, et elles tournent par chunk et
   * par frame. Un `[x, y]` par appel serait de la pression GC dans le chemin
   * pointeur→pixel — précisément là où la tranche promet d'être invisible.
   *
   * `_cx/_cy` ne sont PAS un état au sens de la classe n°49 : ils n'ont ni
   * cycle de vie, ni branche qui les monte ou les démonte. Ils sont écrits puis
   * lus dans la même expression, sans qu'aucun appel ne s'intercale (rien
   * ici n'appelle de rappel).
   */
  private _cx = 0
  private _cy = 0
  private composer(lx: number, ly: number): void {
    let x = lx
    let y = ly
    let n = this.table.get(this.node)
    while (n !== undefined && n.parent !== RACINE) {
      x = n.ox + x * 2 ** -ETAGE_E
      y = n.oy + y * 2 ** -ETAGE_E
      n = this.table.get(n.parent)
    }
    this._cx = x
    this._cy = y
  }

  /**
   * MÉMO DE PROFONDEUR, **CLÉ SUR `node`** — donc auto-invalidant : il n'y a
   * aucune invalidation à ne pas oublier quelque part (classe n°49), la clé EST
   * l'état. La profondeur d'un nœud ne change jamais : sa chaîne de parents est
   * immuable dès sa création.
   *
   * Pourquoi : `chunkfield.layout` lit `x`, `y` et `zoom` par entrée et par
   * frame ; sans mémo, chaque `get zoom` retraverse la table de nœuds. À la
   * racine rien de tout ça ne s'exécute (les accesseurs sortent avant), donc ce
   * mémo ne coûte ni ne rapporte quoi que ce soit au neutre — il ne sert que
   * pendant un plongeon, qui est justement le moment où l'on regarde le fps.
   *
   * La composition des ORIGINES (`composer`) continue, elle, de traverser la
   * chaîne : sa forme fermée ferait UN arrondi au lieu de `d`, ce qui changerait
   * le résultat au dernier bit à partir de la profondeur 2. Inatteignable en T1
   * (`node ∈ {0, 1}`), mais je ne change pas une sémantique d'exactitude pour
   * un gain qui n'existe pas encore : à revoir en T2, mesures à l'appui.
   */
  private _memoNode = -1
  private _memoProf = 0
  private _memoFacteur = 1
  private majMemo(): void {
    if (this._memoNode === this.node) return
    let d = 0
    let n = this.table.get(this.node)
    while (n !== undefined && n.parent !== RACINE) {
      d++
      n = this.table.get(n.parent)
    }
    this._memoProf = d
    this._memoFacteur = 2 ** (ETAGE_E * d)
    this._memoNode = this.node
  }

  /** Le facteur qui passe un zoom LOCAL en zoom RACINE : `2^(E · profondeur)`. */
  private get facteurRacine(): number {
    if (this.node === 0) return 1
    this.majMemo()
    return this._memoFacteur
  }

  /** La profondeur du nœud courant, en nombre d'étages sous la racine. */
  private get profondeurNoeud(): number {
    this.majMemo()
    return this._memoProf
  }

  /**
   * UNE BORNE DE ZOOM **TOTAL**, RAMENÉE DANS LES UNITÉS DU NŒUD COURANT (T4).
   *
   * ⚠️ C'est la forme que le §6.0 impose et la raison pour laquelle `MAX_ZOOM`
   * a disparu : la comparaison d'avant montait le zoom LOCAL jusqu'à la racine
   * (`nz × 2^(E·d)`), et ce produit déborde à l'étage 32 — le zoom devenait
   * alors `Infinity`, la butée le trouvait dépassé, et `plafond / Infinity`
   * rendait un zoom NUL. Une descente cassait la caméra au lieu de la borner.
   * On descend donc la BORNE au lieu de monter le zoom, par une SOUSTRACTION
   * D'EXPOSANTS, qui ne peut pas déborder.
   *
   * ⚠️ À LA RACINE, C'EST L'IDENTITÉ — la valeur est rendue TELLE QUELLE, sans
   * une opération flottante. C'est ce qui garde le neutre bit-identique : sur
   * tout document qui n'a jamais plongé, `zoomAt` compare exactement les mêmes
   * nombres qu'avant la tranche.
   *
   * Les deux écrêtages ne sont pas des bornes de profondeur mais les bords du
   * DOMAINE : rendre `0` ferait diviser par zéro plus bas, rendre `Infinity`
   * annulerait la butée. Une borne locale qui s'effondre veut dire « cet étage
   * est trop profond pour le document » — la bande stable fera remonter.
   */
  private borneLocale(total: number): number {
    if (this.node === 0 || !Number.isFinite(total)) return total
    /**
     * ⚠️ LA DIVISION D'ABORD, ET C'EST `banc:etage` QUI L'A EXIGÉE. La première
     * écriture passait toujours par `2^(log₂ borne − E·d)` — mathématiquement
     * juste, et FAUX AU DERNIER BIT : `log₂` puis `2**` ne rendent pas
     * `borne / 2^(E·d)`, et le banc a vu la butée s'écarter d'un ulp (deux
     * bascules au lieu de quatre sur un balayage). Une division par une
     * puissance de deux est EXACTE ; c'est aussi, mot pour mot, l'expression
     * d'avant la tranche (`plafond / f0`). Le chemin par les exposants n'est
     * donc que le repli des cas où le quotient sort du domaine.
     */
    const f = this.facteurRacine
    const q = total / f
    if (q > 0 && Number.isFinite(q)) return q
    const l = Math.log2(total) - ETAGE_E * this.profondeurNoeud
    return l > 1023 ? Number.MAX_VALUE : l < -1021 ? 2 ** -1021 : 2 ** l
  }

  get x(): number {
    if (this.node === 0) return this._x
    this.composer(this._x, this._y)
    return this._cx
  }
  get y(): number {
    if (this.node === 0) return this._y
    this.composer(this._x, this._y)
    return this._cy
  }
  get zoom(): number {
    return this.node === 0 ? this._z : this._z * this.facteurRacine
  }
  get tx(): number {
    if (this.node === 0) return this._tx
    this.composer(this._tx, this._ty)
    return this._cx
  }
  get ty(): number {
    if (this.node === 0) return this._ty
    this.composer(this._tx, this._ty)
    return this._cy
  }
  get tzoom(): number {
    return this.node === 0 ? this._tz : this._tz * this.facteurRacine
  }

  /**
   * ⚠️ ÉCRIRE UNE POSE RACINE RAMÈNE LA CAMÉRA À LA RACINE, et c'est délibéré.
   *
   * Les six écrivains externes de ces champs (`fitMemo`, la restauration de
   * caméra, les repères, le rejeu, l'export, la sonde de banc) restaurent tous
   * une pose ABSOLUE, enregistrée en unités de la racine — en T1 il n'en existe
   * pas d'autre, `nd` n'entrant au fichier qu'en T3. Écrire une telle pose sans
   * remettre `node` à 0 laisserait la caméra prétendre être à un étage dont
   * elle ne porte plus les coordonnées : une position juste-en-apparence, la
   * classe d'erreur exacte que `Vue.exigeExact` existe pour rendre impossible.
   *
   * Quand `node === 0` — c'est-à-dire TOUJOURS, tant qu'on n'a pas plongé — la
   * remise est un test et une affectation : le neutre est intact au bit.
   */
  private racine(): void {
    // Une pose ABSOLUE écrite pendant un vol le remplace : sans cette ligne, le
    // vol réécrirait la sienne à la frame suivante et la commande serait perdue
    // (les six setters, `fitTo`, `setAngleAround`, `viderTable` passent tous
    // par ici — A36).
    this.vol = null
    if (this.node === 0) return
    this.composer(this._x, this._y)
    const x = this._cx
    const y = this._cy
    this.composer(this._tx, this._ty)
    const tx = this._cx
    const ty = this._cy
    const f = this.facteurRacine
    this._x = x
    this._y = y
    this._z = this._z * f
    this._tx = tx
    this._ty = ty
    this._tz = this._tz * f
    this.node = 0
  }

  /**
   * ═══ LA POSE LOCALE, TELLE QUELLE — pour qui doit la REPOSER À L'IDENTIQUE ═══
   *
   * ⚠️ **ELLE EXISTE POUR UNE SEULE RAISON, ET T4 L'A RENDUE OBLIGATOIRE**
   * (dette B14). Les six setters écrivent une pose ABSOLUE, donc ils rejoignent
   * la racine d'abord — c'est juste pour un repère ou un rejeu, qui portent des
   * coordonnées de racine. Ce n'est PAS juste pour un appelant qui vient de LIRE
   * la pose courante et veut la remettre : ce qu'il relit par les accesseurs est
   * la pose composée, et la ré-écrire fait redescendre la caméra depuis la
   * racine — c'est-à-dire convertir VERS LE BAS, l'opération dont le §6.2-3 a
   * mesuré qu'elle ne survit pas (ORACLE 3).
   *
   * Le coût est proportionnel à la profondeur, et c'est ce qui rend la dette
   * urgente maintenant : mesuré à ~3 px d'écart à 5·10¹⁰ (rapport T2b-2/T4), il
   * vaut l'ulp de la position de racine multipliée par le zoom TOTAL — soit
   * 10^30 px à 10^40. À cette profondeur, un export déplaçait la vue en un
   * endroit qui n'a plus rien à voir avec ce qu'on regardait. **C'est le banc de
   * cette tranche qui l'a trouvé, en mesurant : son instrument passe par
   * l'export, et l'instrument déplaçait ce qu'il mesurait.**
   *
   * ⚠️ ELLE NE TOUCHE PAS `dirty` : c'est à l'appelant de restaurer le sien,
   * comme il le fait déjà pour l'angle, le viewport et l'inertie. Sans cette
   * réserve, la restauration ne serait plus bit-identique à la racine.
   */
  poseLocale(): { nd: number; x: number; y: number; z: number; tx: number; ty: number; tz: number } {
    return { nd: this.node, x: this._x, y: this._y, z: this._z, tx: this._tx, ty: this._ty, tz: this._tz }
  }

  /**
   * ═══ VIDER LA TABLE SANS LAISSER LA CAMÉRA POINTER DANS LE VIDE (T5b, A2) ═══
   *
   * Les DEUX chargements de document (disque et `.encre`) remplacent la table.
   * Avant T5b, ils appelaient `table.vider()` directement et le registre notait
   * la fenêtre « sans conséquence aujourd'hui : tous les chemins finissent par
   * les setters → `racine()` ». T5b ferme cette sortie de secours — le lecteur
   * d'étage pose `node` par `restaurerPose`, plus par les setters — donc la
   * fenêtre devient réelle, et elle a DEUX dents :
   *  1. `node` pointerait un nœud disparu : `composer` sortirait sans rien
   *     composer et la pose LOCALE passerait pour une pose de racine — fausse
   *     d'un facteur 2^(E·profondeur), en silence.
   *  2. le MÉMO de profondeur est clé sur `node` et suppose la table immuable :
   *     rechargée sous les MÊMES ids avec d'autres parents, un `node` réadopté
   *     garderait la profondeur de l'ANCIEN document (zoom total, butée et HUD
   *     faux d'un facteur 2^32 par étage d'écart).
   * D'où : `racine()` D'ABORD (composer pendant que la table est encore vraie —
   * après, il serait trop tard), puis le vidage, puis l'invalidation du mémo.
   * Une méthode et non deux appels chez l'appelant : la règle a déjà deux
   * clients, une troisième copie aurait fini par en oublier une moitié (n°115).
   */
  viderTable(): void {
    this.racine()
    this.table.vider()
    this._memoNode = -1
  }

  restaurerPose(p: { nd: number; x: number; y: number; z: number; tx: number; ty: number; tz: number }): void {
    this.node = p.nd
    this._x = p.x
    this._y = p.y
    this._z = p.z
    this._tx = p.tx
    this._ty = p.ty
    this._tz = p.tz
  }

  /**
   * ═══ ALLER À UNE POSE D'ÉTAGE (T5c — le clic d'un repère profond) ═══
   *
   * La cousine NAVIGABLE de `restaurerPose` : même contrat de référentiel
   * (`x/y/zoom` en unités de `nd`, jamais les setters — ils composent depuis
   * la racine, et la redescente adoptait une chaîne SŒURE de celle où l'encre
   * est née : le bug n°1 du gate, « je clique un repère, je perds le dessin »).
   *
   * DEUX allures, décidées ici pour que les deux appelants (repère, sonde de
   * téléportation) ne divergent pas :
   *  · MÊME étage, pas d'instantané : GLISSEMENT — seules les CIBLES bougent,
   *    l'interpolation existante du ticker fait le voyage en unités locales ;
   *  · AUTRE étage (ou instantané demandé) : SAUT NET — il n'existe pas
   *    d'interpolation entre deux référentiels séparés de 2^(E·Δ), et
   *    l'arbitrage du gate (« le repère penché redresse net ») couvre déjà ce
   *    style de bascule franche.
   *
   * Rend `false` si `nd` est inconnu de la table — l'appelant NOMME le refus
   * (règle UX), la caméra n'a pas bougé. Ne touche ni l'angle ni `dirty` :
   * l'appelant les gère, comme pour `restaurerPose`.
   */
  allerEtage(nd: number, x: number, y: number, zoom: number, instantane: boolean): boolean {
    if (this.table.get(nd) === undefined) return false
    this.vol = null // une pose d'étage remplace un vol en cours (A36)
    if (nd === this.node && !instantane) {
      this._tx = x
      this._ty = y
      this._tz = zoom
    } else {
      this.restaurerPose({ nd, x, y, z: zoom, tx: x, ty: y, tz: zoom })
    }
    return true
  }

  /* ─────────────── LE VOL ENTRE REPÈRES (A36 + P1, `src/vol.ts`) ───────────────
   *
   * Un vol est une POSE PAR FRAME calculée depuis le temps, jamais une cible
   * lissée : `update` écrit la pose ET la cible à la même valeur (le lissage
   * exponentiel n'a donc rien à faire), dans le nœud que le vol choisit — le
   * vol franchit les étages lui-même, toujours DANS la bande stable (A43).
   *
   * ⚠️ L'ÉTAT TRANSITOIRE (classe n°49) : `vol` n'a qu'un écrivain qui l'arme
   * (`lancerVol`) et il retombe à `null` sur CHAQUE sortie —
   *  · l'arrivée (`update`, dernier pas posé au bit) ;
   *  · toute entrée de l'utilisateur : `stopGlide` (posé de pointeur en phase
   *    de capture, molette, Espace, R — `nav.ts`), `interrompreVol` (Échap) ;
   *  · toute autre commande de caméra : `zoomAt`/`zoomAtDirect`, `panBy`/
   *    `panDirect`, les six setters, `fitTo`, `setAngleAround`, `viderTable`
   *    (tous par `racine`), `allerEtage`, `rebaseAppliquer`.
   * `restaurerPose` ne l'interrompt PAS, et c'est voulu : les captures du cadre
   * « vue » (`vision.capturer`, `capturerCadre`) posent leur pose puis REPOSENT
   * celle d'avant — le vol reprend à la frame suivante, là où il en était. Un
   * export d'un AUTRE cadre arrête le vol d'abord (`Exporteur.capturer` :
   * `interrompreVol`, sinon son `fitTo` l'arrêterait en silence). Un
   * chargement de document passe par `viderTable`, qui, lui, l'arrête.
   *
   * Pendant un vol la pose est égale à la cible à chaque frame : les prédicats
   * « au repos » le verraient posé. `auRepos` et `rebaseDemande` le lisent donc
   * explicitement (un rite de rebasage au milieu d'un vol viderait les tuiles
   * que le vol précuit).
   */
  private vol: Vol | null = null

  /** Un vol est-il en cours ? Lu par le ticker (précuisson, vignettes, LOD). */
  get volActif(): boolean {
    return this.vol !== null
  }

  /** Où le vol en cours arrive (unités de son nœud), ou `null` — la pose VISÉE
   * de la façade et de la persistance : pendant un vol, `tx/ty/tzoom` valent la
   * pose de la frame, plus la destination. */
  volCible(): Readonly<PoseVol> | null {
    return this.vol === null ? null : this.vol.arrivee
  }

  /** Lecture de banc : où en est le vol (ms), sa durée et sa longueur. */
  volEtat(): { t: number; duree: number; S: number; arrivee: PoseVol } | null {
    const v = this.vol
    return v === null ? null : { t: v.t, duree: v.duree, S: v.S, arrivee: { ...v.arrivee } }
  }

  /**
   * LA POSE DU VOL EN COURS À L'INSTANT `t` (ms depuis son départ), COPIÉE, ou
   * `null` hors vol — pour qui prépare la suite du trajet (la vue de bascule
   * d'une fin de plongée, A59). La copie n'est pas un luxe : `poserVol` écrit
   * dans un objet PARTAGÉ (`sortie`), celui qu'`update` relit à chaque frame.
   */
  volPoseA(t: number): PoseVol | null {
    if (this.vol === null) return null
    const p = poserVol(this.vol, t)
    return { nd: p.nd, x: p.x, y: p.y, zoom: p.zoom }
  }

  /**
   * LANCE UN VOL de la pose RENDUE vers `(nd, x, y, zoom)` (unités de `nd`).
   *
   * Rend `false` sans rien bouger quand le nœud est inconnu, la pose non finie,
   * le chemin nul ou hors du domaine du f64 (`planifierVol`) — l'appelant fait
   * alors le saut d'avant. Le départ est la pose RENDUE, pas la cible : un vol
   * lancé pendant un lissage part de ce qu'on voit.
   *
   * Les deux bouts sont d'abord ramenés dans leur bande stable
   * (`normaliserPose`, les bascules exactes de `basculer`) : une pose de repère
   * d'avant T5c, composée à la racine au-delà de 2³², redescend ainsi par la
   * même adoption de nœud que la molette l'aurait faite à l'arrivée.
   */
  lancerVol(nd: number, x: number, y: number, zoom: number): boolean {
    if (this.table.get(nd) === undefined) return false
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(zoom) || !(zoom > 0)) return false
    const depart = normaliserPose(this.table, { nd: this.node, x: this._x, y: this._y, zoom: this._z })
    const arrivee = normaliserPose(this.table, { nd, x, y, zoom })
    const v = planifierVol(this.table, depart, arrivee, this.viewW)
    if (v === null) return false
    this.vol = v
    this.gvx = 0
    this.gvy = 0
    if (depart.nd !== this.node) this.bascules++
    this.node = depart.nd
    this._x = this._tx = depart.x
    this._y = this._ty = depart.y
    this._z = this._tz = depart.zoom
    this.dirty = true
    return true
  }

  /** Arrête le vol LÀ OÙ IL EST (Échap). La pose rendue est déjà la cible : la
   * caméra s'immobilise sans glisser. `dirty` pour que la pose d'arrêt soit
   * celle qu'on enregistre (la frame d'avant enregistrait la destination). */
  interrompreVol(): void {
    if (this.vol === null) return
    this.vol = null
    this.dirty = true
  }

  set x(v: number) {
    this.racine()
    this._x = v
  }
  set y(v: number) {
    this.racine()
    this._y = v
  }
  set zoom(v: number) {
    this.racine()
    this._z = v
  }
  set tx(v: number) {
    this.racine()
    this._tx = v
  }
  set ty(v: number) {
    this.racine()
    this._ty = v
  }
  set tzoom(v: number) {
    this.racine()
    this._tz = v
  }

  /**
   * LA CAMÉRA VUE DEPUIS LE NŒUD `nd` (§6.4, classe A) — `{x, y, zoom}` **en
   * unités de `nd`**, plus l'exposant composé et le drapeau d'exactitude.
   *
   * C'est ce que consomment les ~105 sites de classe A : ils n'ont jamais eu
   * besoin d'autre chose qu'un RAPPORT écran/monde dans le repère de l'objet
   * qu'ils traitent. `camera.zoom` était ce rapport tant que tout le document
   * vivait à la racine ; `vue(nd)` l'est en général.
   *
   * ⚠️ TROIS PROPRIÉTÉS À NE PAS PERDRE :
   *
   *  1. **`nd === this.node` est le chemin NEUTRE** : les trois champs sont
   *     RECOPIÉS depuis la pose locale, sans une opération flottante. C'est ce
   *     qui rend le câblage de T2 bit-identique tant que la caméra et l'objet
   *     sont au même étage — c'est-à-dire toujours, tant que rien n'est né en
   *     profondeur.
   *  2. **Elle ALLOUE** (un petit objet par appel). Elle se lit donc UNE FOIS
   *     PAR FRAME ET PAR NŒUD ACTIF — il y en a une poignée — et jamais par
   *     entrée ni par trait. Un appel dans une boucle de layout serait de la
   *     pression GC dans le chemin pointeur→pixel.
   *  3. **Elle peut rendre `null`** : quand `nd` n'est pas dans la table, ou
   *     qu'aucune chaîne ne relie les deux nœuds. `null` veut dire « je ne sais
   *     pas où est cet objet », et l'appelant doit le traiter comme tel — pas
   *     le rabattre silencieusement sur la racine, ce qui afficherait de
   *     l'encre au mauvais endroit avec l'aplomb d'un calcul juste (n°64).
   */
  vue(nd: number): Vue | null {
    return vueDepuis(this.table, { nd: this.node, x: this._x, y: this._y, zoom: this._z }, nd)
  }

  /* ── LA VUE D'UN NŒUD, SANS ALLOCATION (phase 2, T2b) ──
   *
   * `vue(nd)` ci-dessus alloue : elle est parfaite pour le HUD, les repères et
   * les bancs, et **interdite** dans le chemin pointeur→pixel. Or les deux
   * sites de rendu qui restaient à convertir — `layoutStroke` et
   * `refreshVisible` — tournent par trait monté et par frame.
   *
   * ⚠️ J'AVAIS PRÉVU UN CACHE DE VUES PAR FRAME. Je ne l'ai pas écrit, et
   * c'est un choix : un cache demande une INVALIDATION, donc un état qui doit
   * être remis à zéro par chaque écrivain de pose (douze) et à chaque frame —
   * exactement la classe n°49, pour économiser une poignée d'opérations
   * flottantes. `poserVue` recalcule à chaque appel et **ne peut donc pas être
   * périmée**. Le cas courant — dessiner là où l'on regarde, donc `nd` égal au
   * nœud de la caméra — ne fait même pas de parcours : trois recopies.
   *
   * Les trois scalaires suivent la discipline de `_cx/_cy` : écrits puis lus
   * dans la même expression, sans qu'aucun appel ne s'intercale. */
  vueX = 0
  vueY = 0
  vueZoom = 1
  /**
   * `2^(SEUIL_EXACT − E·Δ)` POUR LA VUE QUI VIENT D'ÊTRE POSÉE — le seuil de
   * `_z` au-delà duquel un trait de `drawZoom = 1` du nœud posé exige 2b. La
   * DÉCISION, elle, est PAR TRAIT (`exigeExact`) : c'est le `zoomₐ` du trait
   * (`zoom composé vers son nœud / son drawZoom`) qui dit ce que la loupe f64
   * vaut encore, et le facteur `drawZoom` manquait ici — un trait tracé en
   * plein dézoom (`drawZoom ≪ 1`) voyait sa loupe servir au-delà de sa
   * fidélité, sommets écrasés à zéro, l'encre remplacée par le fond (le bug
   * des cinq captures, dettes B23/B24 du registre `docs/dettes-zoom-phase2.md`).
   *
   * ⚠️ **RIEN NE PASSE PAR UN LOGARITHME**, et c'est un point de coût, pas de
   * style : `poserVue` tourne par trait visible et par frame. La comparaison
   * `log₂ z + E·Δ > S + log₂ drawZoom` se réécrit `z > 2^(S − E·Δ) × drawZoom`
   * — une exponentielle d'entier rangée ici, une multiplication par trait. Sur
   * le chemin NEUTRE (`Δ = 0`) le seuil est une constante pré-élevée.
   *
   * ⚠️ Il est remis à `Infinity` sur le REFUS : aucun trait d'un nœud qu'on ne
   * sait pas placer n'exige l'exact — un appelant qui lirait la valeur d'un
   * nœud précédent après un refus prendrait le mauvais chemin de rendu (n°51).
   */
  vueSeuilExact = Infinity
  /** Δ — le nombre d'étages entre la caméra et le nœud demandé. `0` sur le
   * chemin neutre. Lu par 2b, qui compose ses expansions à cette échelle. */
  vueDelta = 0
  /**
   * Pose `vueX/vueY/vueZoom` dans les unités de `nd`. Rend **false** si le nœud
   * est inconnu, ou ni dans la chaîne ni VOISIN — et l'appelant DOIT alors
   * s'abstenir plutôt que de dessiner à la racine par défaut : afficher de
   * l'encre au mauvais endroit avec l'aplomb d'un calcul juste est pire que ne
   * rien afficher (n°64).
   *
   * A97b : hors de la chaîne des ancêtres, un enfant direct de la caméra ou un
   * FRÈRE se pose par `poserVueVoisin` — c'est ce qui rend leur encre visible
   * (champs de nœud : `LayerStack.vuePourNoeud` ; meshes : `layoutStroke`).
   */
  poserVue(nd: number): boolean {
    if (nd === this.node) {
      this.vueX = this._x
      this.vueY = this._y
      this.vueZoom = this._z
      this.vueDelta = 0
      this.vueSeuilExact = SEUIL_EXACT_LIN
      return true
    }
    const ch = this.table.chaine(this.node, nd)
    if (ch === null) {
      if (this.poserVueVoisin(nd)) return true
      this.vueDelta = 0
      this.vueSeuilExact = Infinity
      return false
    }
    let x = this._x
    let y = this._y
    for (const n of ch) {
      x = n.ox + x * 2 ** -ETAGE_E
      y = n.oy + y * 2 ** -ETAGE_E
    }
    this.vueX = x
    this.vueY = y
    // ⚠️ `vueZoom` peut valoir `Infinity` (il croît comme `2^(E·Δ)`) et c'est
    // `exigeExact` — qui compare `_z` au seuil sans jamais le lire — qui dit
    // de ne pas s'en servir : le contrat de `Vue.exigeExact`, tenu sans allouer.
    this.vueZoom = this._z * 2 ** (ETAGE_E * ch.length)
    this.vueDelta = ch.length
    this.vueSeuilExact = 2 ** (SEUIL_EXACT - ETAGE_E * ch.length)
    return true
  }

  /**
   * A97 — LA VUE D'UN NŒUD VOISIN : un ENFANT direct du nœud de la caméra, ou un
   * FRÈRE (un autre enfant de son parent). `poserVue` ne compose que vers le HAUT
   * (la chaîne des ancêtres) ; ce qui est né dans un étage plus profond ou voisin
   * restait « hors chaîne », donc jamais rendu (constat A97). Pose
   * `vueX/vueY/vueZoom` dans les unités de `nd` ; **false** s'il n'est ni l'un ni
   * l'autre.
   *
   * LA PRÉCISION, et pourquoi deux formules :
   *  - ENFANT : `(cam − o)·2^E` — la caméra est petite dans son nœud, `o` sur la
   *    grille dyadique : la différence est exacte, le produit aussi ;
   *  - FRÈRE : `(o_cam − o_frère)·2^E + cam`, et JAMAIS « remonter au parent puis
   *    redescendre » : la remontée `o + cam·2⁻ᴱ` arrondit à l'ulp du parent, que
   *    la redescente multiplie par 2^E — des millions de px au fond de l'étage.
   *    Ici les deux origines sont dyadiques (leur différence est exacte) et la
   *    caméra n'est jamais arrondie.
   * LE DELTA ET LE SEUIL EXACT, décidés consommateur par consommateur (A97b) :
   *  - `vueSeuilExact` est lu par `exigeExact` (`_z > seuil · drawZoom`), qui
   *    doit dire « `zoomₐ = vueZoom / drawZoom > 2^SEUIL_EXACT` ». D'où le seuil
   *    `2^SEUIL_EXACT · _z / vueZoom` : celui du nœud de la caméra pour un FRÈRE
   *    (même zoom), × 2^E pour un ENFANT (zoom 2^E fois plus petit). L'ancien
   *    choix (celui de la caméra pour les deux) jugeait l'enfant 2³² fois trop
   *    près de l'arithmétique exacte. Dans les faits, ni l'un ni l'autre ne la
   *    prend jamais : un voisin est dessiné à un zoom local ≥ 2⁻⁴ et vu à un
   *    zoom ≤ celui de son étage, donc `zoomₐ ≤ 2³⁶ ≪ 2⁴⁸`.
   *  - `vueDelta` (« combien d'étages au-dessus ») : 0 pour un frère, −1 pour un
   *    enfant. Aucun lecteur hors de cette classe (grep) ; posé juste pour ne pas
   *    mentir.
   *  - Le LOD (`tessOptionsFor`, via `vueZoom`) reçoit le zoom LOCAL du voisin :
   *    plus grossier pour un enfant, comme s'il était regardé depuis son étage.
   *  - La LOUPE (`aChamp`, `ancreGrilleTrait`) passe par `poserVue(s.nd)` : un
   *    frère loin de son origine est ré-ancré comme un trait du nœud de la
   *    caméra, un enfant (zoom minuscule) ne l'est jamais.
   */
  poserVueVoisin(nd: number): boolean {
    const n = this.table.get(nd)
    if (n === undefined || n.parent === RACINE || nd === this.node) return false
    if (n.parent === this.node) {
      this.vueX = (this._x - n.ox) * 2 ** ETAGE_E
      this.vueY = (this._y - n.oy) * 2 ** ETAGE_E
      this.vueZoom = this._z * 2 ** -ETAGE_E
      this.vueDelta = -1
      this.vueSeuilExact = SEUIL_EXACT_LIN * 2 ** ETAGE_E
      return true
    }
    const c = this.table.get(this.node)
    if (c === undefined || c.parent === RACINE || n.parent !== c.parent) return false
    this.vueX = (c.ox - n.ox) * 2 ** ETAGE_E + this._x
    this.vueY = (c.oy - n.oy) * 2 ** ETAGE_E + this._y
    this.vueZoom = this._z
    this.vueDelta = 0
    this.vueSeuilExact = SEUIL_EXACT_LIN
    return true
  }

  /**
   * ═══ LA BASCULE LOUPE → ARÊTE, PAR TRAIT (B23/B24) ═══
   *
   * « Le `zoomₐ` de CE trait (`zoom composé vers son nœud / son drawZoom`)
   * dépasse-t-il `2^SEUIL_EXACT` ? » — posée à la vue qui vient d'être posée
   * (`poserVue(s.nd)`), avec le `drawZoom` du trait. C'est le garde-fou de
   * fidélité de la phase 1, revécu par trait comme seuil de bascule : au-delà,
   * la chaîne loupe (clip + tessellation f64 en px de dessin) quantifie ses
   * sommets sur l'ulp des coordonnées et finit par les écraser à zéro.
   *
   * LA MARGE DU SEUIL, et sa source : la loi mesurée de l'enquête du
   * 2026-08-22 (9 cellules drawZoom × coord, `bancs/banc-mur-f64.mjs`,
   * registre B23) donne la casse de la loupe à `zoomₐ ≈ 1,7e20 / coord`
   * (± 25 %, `coord` = px de dessin des points au voisinage regardé). Au
   * seuil `2⁴⁸ ≈ 2,8e14` : marge ×12 000 pour `coord = 50`, ×300 pour
   * `coord = 2 000` (le geste borné à l'écran plus un pan) ; elle s'effondre
   * vers `coord ≈ 6e5` px de dessin — hors du domaine d'un geste, déclaré au
   * rapport de tranche plutôt que complexifié ici.
   *
   * L'HYSTÉRÉSIS (`enArete`, leçon n°33) : un trait DÉJÀ rendu par son arête
   * ne la rend qu'à `zoomₐ < 2^SEUIL_EXACT / 4`. La bande de ×4 (deux
   * exposants) est intraversable par le bruit d'un geste — le facteur de zoom
   * par frame ne dépasse pas ~1,5 et un cran de molette vaut ×1,3 (mesures du
   * couple `A_HAUT/A_BAS`) — et rester en arête sous le seuil ne coûte aucune
   * fidélité : l'arête est exacte partout, et à ces ratios la géométrie vraie
   * dévie d'un demi-plan de ~6e-11 px (cf. `geoArete`). L'ENTRÉE, elle, reste
   * au seuil plein : c'est une borne de fidélité, elle ne se retarde pas —
   * même partage que `A_HAUT` (tolérance) / `A_BAS` (battement).
   *
   * Pour `drawZoom = 1`, l'entrée rend au bit la comparaison d'avant
   * (`_z > 2^(S − E·Δ)`) ; à `Δ = 0` la bande stable (`_z < 2³² ≪ 2⁴⁸`)
   * garde la réponse fausse pour tout `drawZoom ≥ 2⁻¹⁶` — le monde ordinaire
   * ne voit pas cette ligne.
   */
  exigeExact(drawZoom: number, enArete: boolean): boolean {
    return (enArete ? this._z * EXACT_SORTIE : this._z) > this.vueSeuilExact * drawZoom
  }

  /**
   * UN POINT D'ÉCRAN DANS LES UNITÉS DE `nd` — l'inverse de `poserVue`, et le
   * pendant exact de `screenToWorld` pour un nœud quelconque.
   *
   * `screenToWorld` rend du monde de la RACINE : c'est ce qu'il faut à tout ce
   * qui parle du CADRE (export, guides, ancre de rotation), et c'est faux pour
   * tout ce qui crée ou interroge de l'encre d'un autre nœud. La différence
   * n'est pas visible tant qu'un seul repère existe — elle vaut 2³².
   *
   * Écrit dans `ptX/ptY` — et **surtout pas** dans `vueX/vueY`, qui portent la
   * POSE de la caméra : deux sens dans les mêmes champs, c'est un piège à
   * relecture, et le zoom du nœud (`vueZoom`) reste justement lisible après
   * l'appel parce que l'appelant en a besoin pour son `drawZoom`.
   *
   * Sans allocation DANS LE CAS COURANT — `nd === camera.node`, où `poserVue`
   * ne fait que trois recopies ; ce chemin est celui du trait vif. Tout autre
   * nœud passe par `table.chaine()`, qui ALLOUE un tableau, et le cas est
   * atteignable dès qu'on dessine profond (la naissance reste à la racine
   * quand la caméra n'y est plus). Rend **false** sur un nœud inconnu, et
   * l'appelant s'abstient.
   */
  ptX = 0
  ptY = 0
  ecranVersNoeud(px: number, py: number, nd: number): boolean {
    if (!this.poserVue(nd)) return false
    const ax = px - this.viewW / 2
    const ay = py - this.viewH / 2
    // La MÊME expression que `screenToWorld`, opérande pour opérande : au nœud
    // de la caméra à la racine, les deux rendent le même bit.
    this.ptX = this.vueX + (ax * this.cosA + ay * this.sinA) / this.vueZoom
    this.ptY = this.vueY + (ay * this.cosA - ax * this.sinA) / this.vueZoom
    return true
  }

  /**
   * UN VECTEUR D'ÉCRAN DANS LES UNITÉS DE `nd` — le pendant de
   * `screenVecToWorld`. Un vecteur n'a pas d'origine : seule l'échelle change,
   * donc seul le zoom du nœud intervient.
   *
   * Écrit dans `ptX/ptY`, comme `ecranVersNoeud` — et il partage aussi sa
   * réserve d'allocation : gratuit au nœud de la caméra, un tableau de chaîne
   * ailleurs. Rend **false** sur un nœud inconnu, et l'appelant s'abstient —
   * un déplacement appliqué avec la mauvaise échelle envoie l'encre 2³² fois
   * trop loin, et l'undo ne la ramènerait pas plus près.
   */
  vecteurVersNoeud(dxPx: number, dyPx: number, nd: number): boolean {
    if (!this.poserVue(nd)) return false
    // La MÊME expression que `screenVecToWorld`, opérande pour opérande.
    this.ptX = (dxPx * this.cosA + dyPx * this.sinA) / this.vueZoom
    this.ptY = (dyPx * this.cosA - dxPx * this.sinA) / this.vueZoom
    return true
  }

  /**
   * UN POINT DE `nd` À L'ÉCRAN — l'inverse d'`ecranVersNoeud`, et le pendant de
   * `worldToScreenX/Y` pour un nœud quelconque.
   *
   * C'est ce dont vit toute pioche qui compare en px ÉCRAN : elle projette
   * l'origine du trait qu'elle teste, puis étale la géométrie locale avec
   * `vueZoom / drawZoom`. **Les deux se lisent du MÊME nœud, et c'est
   * l'invariant de la fonction** : projeter l'origine depuis `nd` puis étaler
   * avec le zoom de la RACINE poserait la géométrie d'un repère à l'origine
   * d'un autre — un trait profond apparaîtrait sous la pointe à 2³² près.
   * `vueZoom` reste donc lisible après l'appel, exactement comme après
   * `ecranVersNoeud`, et c'est l'échelle qu'il faut.
   *
   * Écrit dans `ecrX/ecrY` — ni `ptX/ptY` (qui portent un point de MONDE) ni
   * `vueX/vueY` (qui portent la pose) : trois sens dans les mêmes champs, c'est
   * un piège à relecture. Un seul couple par sens.
   *
   * Même réserve d'allocation que ses deux jumelles : gratuit au nœud de la
   * caméra, un tableau de chaîne ailleurs. Rend **false** sur un nœud inconnu,
   * et l'appelant s'abstient — projeter à la racine par défaut afficherait le
   * trait au mauvais endroit avec l'aplomb d'un calcul juste (n°64).
   *
   * ANCRAGE — cette arithmétique est DUPLIQUÉE littéralement (mêmes opérandes,
   * même ordre IEEE) dans `layoutStroke` de `main.ts`, qui ne peut pas payer
   * l'appel : il tourne par trait monté et par frame, et il a déjà posé la vue
   * du nœud pour son échelle. Comme pour `worldToScreenX` et ses trois copies
   * de `chunkfield.ts` : changer la convention ici impose de changer là-bas, et
   * le typecheck ne le verra pas.
   */
  ecrX = 0
  ecrY = 0
  noeudVersEcran(wx: number, wy: number, nd: number): boolean {
    if (!this.poserVue(nd)) return false
    // La MÊME expression que `worldToScreenX/Y`, opérande pour opérande : au
    // nœud de la caméra à la racine, les trois rendent le même bit.
    const cx = this.vueX
    const cy = this.vueY
    const z = this.vueZoom
    this.ecrX = (wx - cx) * z * this.cosA - (wy - cy) * z * this.sinA + this.viewW / 2
    this.ecrY = (wx - cx) * z * this.sinA + (wy - cy) * z * this.cosA + this.viewH / 2
    return true
  }

  /**
   * LE RECTANGLE MONDE DE LA VUE, DANS LES UNITÉS DE `nd` — l'équivalent de
   * `viewWorldBounds` pour un nœud. Écrit dans quatre scalaires, même raison :
   * `refreshVisible` l'appelle par nœud actif et par frame.
   *
   * `marginPx` est en px ÉCRAN et se convertit ICI : une marge en unités de
   * nœud n'aurait pas la même taille apparente d'un étage à l'autre (n°50).
   */
  bx0 = 0
  by0 = 0
  bx1 = 0
  by1 = 0
  bornesVue(nd: number, marginPx: number): boolean {
    if (!this.poserVue(nd)) return false
    const m = marginPx / this.vueZoom
    const hw = this.viewW / 2 / this.vueZoom
    const hh = this.viewH / 2 / this.vueZoom
    if (this.angle === 0) {
      this.bx0 = this.vueX - hw - m
      this.by0 = this.vueY - hh - m
      this.bx1 = this.vueX + hw + m
      this.by1 = this.vueY + hh + m
      return true
    }
    const ca = Math.abs(this.cosA)
    const sa = Math.abs(this.sinA)
    const ex = hw * ca + hh * sa + m
    const ey = hw * sa + hh * ca + m
    this.bx0 = this.vueX - ex
    this.by0 = this.vueY - ey
    this.bx1 = this.vueX + ex
    this.by1 = this.vueY + ey
    return true
  }

  /**
   * LA PROFONDEUR COMPOSÉE (§6.4, classe B) — ce que le HUD affiche et ce que
   * la persistance mémorisera.
   *
   * `log2` est une ADDITION D'EXPOSANTS : elle ne déborde jamais, là où le
   * `zoom` nombre finit par saturer. C'est la grandeur qui rend l'infini
   * représentable, et la seule qu'on ait le droit d'afficher en profondeur.
   */
  profondeur(): { etage: number; zoomLocal: number; log2: number } {
    const d = this.profondeurNoeud
    return { etage: d, zoomLocal: this._z, log2: Math.log2(this._z) + ETAGE_E * d }
  }

  /**
   * LA BASCULE D'ÉTAGE (§6.3) — appelée depuis `update()`, et de NULLE PART
   * AILLEURS.
   *
   * ⚠️ **RIEN D'AUTRE QUE LA CAMÉRA NE PEUT LA DÉCLENCHER** : ni un append, ni
   * une recuisson, ni le montage d'un trait, ni le ré-ancrage de la phase 1 —
   * qui lit `zoomₐ` mais n'écrit jamais l'étage. C'est ce qui rend le déroulé
   * « convergence + 1 zoom » décidable (leçon n°33) : la seule entrée est le
   * zoom local, et l'hystérésis est dans la BANDE elle-même.
   *
   * LA BANDE et son hystérésis, en crans de molette (un cran vaut ×1,3) :
   * après une DESCENTE on atterrit dans [1, 2) — la remontée exige de repasser
   * sous 2⁻⁴, soit un facteur ≥ 16, soit **11 à 13 crans consécutifs dans le
   * même sens**, quand la re-descente en exigerait ~82. Après une MONTÉE on
   * atterrit dans [2²⁸, 2³²) — la re-descente exige 11 crans au pire. **Le pire
   * cas du cycle est donc 11 crans**, un ordre de grandeur au-dessus du bruit
   * d'un geste. Aucune séquence ne peut osciller.
   *
   * LA POSE RENDUE **ET** LA CIBLE basculent ensemble. Ne basculer que l'une
   * des deux ferait converger l'interpolation vers une cible exprimée dans les
   * unités d'un autre étage — la caméra partirait à l'infini en douceur, ce
   * qu'aucun test de zoom ne rattraperait.
   */
  private basculer(): void {
    /**
     * ⚠️ TOUTES LES MARCHES D'UN COUP (A43). Une marche par frame laissait une
     * pose posée d'un saut (`zoomAtDirect` ×10⁶ → ×10²⁰, un repère composé)
     * rendre UNE frame hors de sa bande — zoom local 2,3·10¹⁰ à l'étage 1,
     * mesuré — et plus longtemps si `update` ne tournait pas. On enchaîne donc
     * les bascules jusqu'à la bande. Aucune oscillation possible : une descente
     * atterrit à ≥ 1 (jamais sous 2⁻⁴), une montée sous 2²⁸ (jamais au-dessus de
     * 2³²). La borne (`normaliserPose` a la même) est un filet contre un zoom
     * non fini, pas une borne de profondeur.
     */
    for (let i = 0; i < 64 && this.basculerUneMarche(); i++);
  }

  /** Une bascule au plus ; `true` si elle a eu lieu. */
  private basculerUneMarche(): boolean {
    /**
     * ⚠️ **LE GARDE-FOU DE PROFONDEUR EST RETIRÉ (T4).** Il disait
     * `log₂ zoomₐ ≤ SEUIL_EXACT`, et il n'avait qu'une raison d'être : au-delà
     * du seuil, l'adresse d'un trait ancien calculée en f64 ne veut plus rien
     * dire. C'est exactement ce que 2b répond maintenant (`evaluerArete`,
     * `src/etage.ts`), donc le garde-fou n'a plus de sujet. **Aucune constante
     * ne borne plus la descente** (§6.0).
     *
     * ⚠️ CE QUI RESTE N'EST PAS UNE BORNE DE PROFONDEUR, C'EST LE DOMAINE DU
     * f64 LUI-MÊME, et il se REFUSE au lieu de se subir. Les grandeurs
     * COMPOSÉES JUSQU'À LA RACINE — `facteurRacine`, donc `get zoom`, donc la
     * butée du document et la dérive de LOD — valent `2^(E·d)` et cessent
     * d'être finies à l'étage 32 (§6.2-3, ORACLE 3 : c'est le 10^308 du double).
     * Descendre encore ne rendrait pas l'app plus profonde : elle rendrait
     * `Infinity` en silence, et `Infinity / Infinity = NaN` ferait re-tesseller
     * chaque frame (`retessVisible` compare une dérive). On refuse donc la
     * marche, et le refus SE COMPTE (`descentesRefusees`) — un mur muet est
     * indiscernable d'un zoom cassé (n°64).
     *
     * Le test s'écrit sur le domaine, jamais sur un nombre d'étages : `2^k`
     * fini ou non, c'est le f64 qui répond. Le jour où les grandeurs de racine
     * passeront elles aussi en forme log/étage (T5-T6 du plan, avec la
     * téléportation qui seule permet d'ALLER au-delà de 10^308), cette ligne
     * tombe sans qu'aucune autre ne bouge.
     */
    if (doitDescendre(this._z) && !Number.isFinite(2 ** (ETAGE_E * (this.profondeurNoeud + 1)))) {
      this.descentesRefusees++
      // ⚠️ ET LE ZOOM LOCAL S'ARRÊTE AVEC ELLE. Refuser la marche sans borner
      // le zoom laisserait `_z` grandir pour toujours dans un étage qui ne
      // passe plus la main : `_tz` finirait à `Infinity` et les positions à
      // `NaN` — un mur qui casse au lieu de buter. La bande stable de l'étage
      // devient donc la butée, ce qui est EXACTEMENT le rôle que le §6.0 donne
      // à `MAX_ZOOM` une fois qu'il cesse d'être une borne de profondeur.
      if (this._z > ZOOM_PLAFOND_ETAGE) this._z = ZOOM_PLAFOND_ETAGE
      if (this._tz > ZOOM_PLAFOND_ETAGE) this._tz = ZOOM_PLAFOND_ETAGE
      this.buteeZoom = true
      // ⚠️ LA CAUSE AVEC LE DRAPEAU : ce mur-ci est celui du DOMAINE, pas le
      // plafond du document — l'annonce qui formaterait `buteeEffective` ici
      // referait mot pour mot le défaut du 19/08 (un ×10^17 affiché à une
      // butée 10^15) que le getter interdit deux lignes au-dessus de sa doc.
      this.buteeDomaine = true
      return false
    }
    if (doitDescendre(this._z)) {
      const p = descendre(this.table, { nd: this.node, x: this._x, y: this._y, zoom: this._z })
      // La CIBLE traverse la MÊME transformation, avec la MÊME ancre : c'est
      // l'origine du nœud créé qui la porte, pas un second arrondi.
      const n = this.table.get(p.nd)
      if (n === undefined) return false
      this._tx = (this._tx - n.ox) * 2 ** ETAGE_E
      this._ty = (this._ty - n.oy) * 2 ** ETAGE_E
      this._tz = this._tz * 2 ** -ETAGE_E
      this.node = p.nd
      this._x = p.x
      this._y = p.y
      this._z = p.zoom
      this.bascules++
      return true
    }
    if (doitMonter(this._z) && this.node !== 0) {
      const n = this.table.get(this.node)
      if (n === undefined) return false
      const p = monter(this.table, { nd: this.node, x: this._x, y: this._y, zoom: this._z })
      this._tx = n.ox + this._tx * 2 ** -ETAGE_E
      this._ty = n.oy + this._ty * 2 ** -ETAGE_E
      this._tz = this._tz * 2 ** ETAGE_E
      this.node = p.nd
      this._x = p.x
      this._y = p.y
      this._z = p.zoom
      this.bascules++
      return true
    }
    return false
  }
  viewW: number
  viewH: number
  /**
   * ROTATION DU CANEVAS (T22) — LE MODÈLE, en une ligne :
   *
   *   monde → écran = translation(centre de la fenêtre) ∘ rotation(angle)
   *                   ∘ échelle(zoom) ∘ translation(−caméra)
   *   écran → monde = son inverse EXACT.
   *
   * L'angle tourne la PROJECTION, pas le monde : le document ne bouge pas,
   * c'est la fenêtre qui le regarde de travers. Trois conséquences, et chacune
   * ferme une question qu'on se poserait sinon à chaque site :
   *
   *  1. **Le rebasage d'origine flottante ne le voit pas.** Il translate le
   *     monde et la caméra du MÊME `d`, et
   *     `C + R·z·((w − d) − (c − d)) = C + R·z·(w − c)` : une rotation commute
   *     avec une translation commune. `rebaseDemande` reste donc mot pour mot
   *     celui d'avant la tranche, et l'origine flottante ne tourne pas.
   *  2. **Les grandeurs MONDE ne bougent pas d'un bit** — bboxes de traits,
   *     index spatial, bornes de chunk, cellules : elles vivent dans le
   *     référentiel qui ne tourne pas. C'est l'ÉCRAN qui devient un
   *     quadrilatère penché EN MONDE, et c'est tout le sujet du culling (T23).
   *  3. **Une longueur reste une longueur.** Un rayon en px écran divisé par le
   *     zoom est toujours un rayon monde : une rotation conserve les distances.
   *     Seuls les VECTEURS (deltas de pan, de glissement) traversent R⁻¹.
   *
   * `angle` est en RADIANS et ne s'écrit que par `setAngle`, qui tient
   * `cosA`/`sinA` d'accord — deux membres d'une même grandeur, jamais un cache
   * qu'un appelant pourrait oublier de rafraîchir (leçon n°50 : une unité, un
   * référentiel, et ici une seule porte d'écriture).
   *
   * À angle 0 exactement, `cos = 1` et `sin = 0` : `u·1` et `u·0` sont exacts
   * en IEEE 754 et l'ajout d'un ±0 est neutre, si bien que chaque formule
   * tournée retombe AU BIT sur l'expression d'avant la tranche. Vérifié, pas
   * supposé : 16 formes × 400 000 tirages couvrant le zoom de 1e−9 à 1e15,
   * **0 écart**, contre-preuve armée à 1e−9 rad où les 16 bougent. Le seul
   * résidu connu est le SIGNE d'un zéro sur un tirage entièrement en −0, que
   * le domaine réel ne produit pas (`a − a` rend +0 pour tout `a` fini) — sauf
   * là où ces octets sont STOCKÉS, et ce site-là court-circuite explicitement
   * (cf. la dérotation à la finalisation d'un trait, main.ts).
   */
  angle = 0
  cosA = 1
  sinA = 0
  /**
   * Vitesse de la glisse d'inertie, en px ÉCRAN par ms, MÊME repère et MÊME
   * signe que les deltas de `panDirect` (leçon n°50 : jamais de vitesse en
   * unités monde — un rebasage d'origine ou un zoom en vol la fausseraient).
   * Zéro = aucune glisse, et c'est le court-circuit d'`update`.
   */
  gvx = 0
  gvy = 0

  constructor(w: number, h: number) {
    this.viewW = w
    this.viewH = h
  }

  setViewport(w: number, h: number): void {
    this.viewW = w
    this.viewH = h
    this.dirty = true
  }

  /**
   * L'UNIQUE porte d'écriture de l'angle. Tout `angle` non nul doit passer par
   * ici, sans quoi `cosA`/`sinA` mentiraient sur toute la frame.
   *
   * Aucune normalisation modulo 2π ici, et c'est délibéré : `Math.cos(2π)` ne
   * rend pas 1 au bit (ni `Math.sin(2π)` un 0), donc « revenir à 0 » doit être
   * un `setAngle(0)` LITTÉRAL et pas un tour complet accumulé. Le geste (T24)
   * portera cette responsabilité, avec sa pastille de retour à 0°.
   */
  setAngle(rad: number): void {
    if (this.angle === rad) return
    this.angle = rad
    this.cosA = Math.cos(rad)
    this.sinA = Math.sin(rad)
    this.dirty = true
  }

  screenToWorld(px: number, py: number): [number, number] {
    // FRONTIÈRE : rend des coordonnées de MONDE, donc lit la pose COMPOSÉE.
    // Les accesseurs rendent le champ local mot pour mot à la racine.
    const cx = this.x
    const cy = this.y
    const z = this.zoom
    const ax = px - this.viewW / 2
    const ay = py - this.viewH / 2
    return [cx + (ax * this.cosA + ay * this.sinA) / z, cy + (ay * this.cosA - ax * this.sinA) / z]
  }

  /**
   * MONDE → ÉCRAN, une composante à la fois. Deux fonctions scalaires plutôt
   * qu'un couple alloué : le layout des chunks les appelle par entrée et par
   * frame, et une allocation par appel serait de la pression GC dans le chemin
   * chaud. C'est l'inverse EXACT de `screenToWorld`.
   *
   * ANCRAGE — cette arithmétique est DUPLIQUÉE littéralement (mêmes opérandes,
   * même ordre IEEE) à TROIS sites de `chunkfield.ts` qui ne peuvent pas payer
   * l'appel par entrée : `makeEntry`, `openFresh`, et la boucle de `layout()`.
   * Changer la convention ici (ordre des termes, signe de la rotation) impose
   * de changer les trois copies — le typecheck ne le verra pas.
   */
  worldToScreenX(wx: number, wy: number): number {
    // FRONTIÈRE : `wx/wy` viennent du DOCUMENT (unités de racine) — la pose se
    // lit donc composée. Les trois accesseurs sont hissés en tête plutôt
    // qu'appelés quatre fois : cette fonction tourne par chunk et par frame.
    const cx = this.x
    const cy = this.y
    const z = this.zoom
    return (wx - cx) * z * this.cosA - (wy - cy) * z * this.sinA + this.viewW / 2
  }

  worldToScreenY(wx: number, wy: number): number {
    const cx = this.x
    const cy = this.y
    const z = this.zoom
    return (wx - cx) * z * this.sinA + (wy - cy) * z * this.cosA + this.viewH / 2
  }

  /**
   * Un VECTEUR écran (delta de glissement) en vecteur monde : R⁻¹ puis /zoom,
   * sans le centre de la fenêtre — un déplacement n'a pas d'origine. C'est ce
   * qui fait qu'à l'écran, tirer vers la droite déplace l'encre vers la droite
   * quel que soit l'angle du canevas.
   */
  screenVecToWorld(dxPx: number, dyPx: number): [number, number] {
    // FRONTIÈRE : un vecteur MONDE (les appelants le retranchent d'origines de
    // traits), donc le zoom COMPOSÉ. Un vecteur n'a pas d'origine, seule
    // l'échelle change.
    const z = this.zoom
    return [(dxPx * this.cosA + dyPx * this.sinA) / z, (dyPx * this.cosA - dxPx * this.sinA) / z]
  }

  /** Pan en pixels écran, appliqué à la cible (glisse via le lissage). */
  panBy(dxPx: number, dyPx: number): void {
    this.vol = null // la main reprend la main sur un vol (A36)
    this._tx += (dxPx * this.cosA + dyPx * this.sinA) / this._tz
    this._ty += (dyPx * this.cosA - dxPx * this.sinA) / this._tz
  }

  /** Pan 1:1 (drag) : cible ET valeur rendue. */
  panDirect(dxPx: number, dyPx: number): void {
    this.panBy(dxPx, dyPx)
    this._x = this._tx
    this._y = this._ty
    this.dirty = true
  }

  /**
   * PLAFOND DE ZOOM DU DOCUMENT — la butée que l'utilisateur rencontre.
   *
   * Il n'appartient PAS à la caméra : c'est `main.ts` qui l'écrit, parce qu'il
   * se dérive de l'encre (cf. `RATIO_MAX` là-bas). La caméra ne fait que
   * l'appliquer, et `Infinity` — la valeur d'usine — rend le comportement
   * EXACTEMENT celui d'avant cette lame : un document sans encre ne bute que
   * sur `MAX_ZOOM`.
   */
  plafondZoom = Infinity

  /**
   * La butée EFFECTIVE — celle que le zoom rencontre vraiment. C'est ELLE que
   * l'annonce doit afficher et que le latch doit comparer : formater une autre
   * grandeur a fait dire « ×10^17 » à un toast pendant que le zoom butait à
   * 10^15 (garde des lames, 2026-08-19).
   *
   * ⚠️ **DEPUIS T4 IL N'Y A PLUS DE COMPOSITION** : la borne arithmétique
   * absolue a cessé d'exister (cf. `MAX_ZOOM`), donc la butée effective EST le
   * plafond du document. Le cas qui les distinguait — un document déjà profond,
   * où `MAX_ZOOM` dominait — est précisément celui que cette tranche ouvre.
   */
  get buteeEffective(): number {
    return this.plafondZoom
  }
  /**
   * LA BUTÉE EST-ELLE ATTEINTE ? Vrai tant que la cible de zoom est écrêtée par
   * `plafondZoom`. Lu par `main.ts` pour l'ANNONCER — la règle UX de Reda dit
   * qu'un état sans indicateur n'existe pas, et un mur muet est indiscernable
   * d'un zoom cassé (leçon n°64 : c'est ce qui a coûté deux sessions au cutter).
   *
   * ⚠️ C'est un ÉTAT, pas un événement : il retombe tout seul dès que la cible
   * redescend. L'anti-répétition de l'annonce appartient à l'appelant.
   */
  buteeZoom = false
  /**
   * LA CAUSE DE LA BUTÉE, quand c'est le DOMAINE du f64 qui refuse la marche
   * (`basculer`) et non le plafond du document : les deux murs lèvent le même
   * `buteeZoom`, mais ils ne se formatent pas pareil — `buteeEffective` est la
   * grandeur du PREMIER seulement (cf. sa doc : formater autre chose a déjà
   * fait mentir un toast, 2026-08-19). Même cycle de vie que `buteeZoom` :
   * recalculé par `zoomAt` (à faux — si le mur répond encore, `basculer` le
   * relève à la frame suivante), jamais un événement.
   */
  buteeDomaine = false
  /**
   * LE REFUS DE REBASAGE, écrit par main.ts (règle UX de Reda : jamais d'état
   * sans indicateur). Vrai tant que le rite est demandé (`rebasePropose` ≠
   * null) et refusé au nom de l'encre fine ; remis à faux dès que la caméra
   * revient sous le seuil. `zoomAt` le lit pour écrêter à
   * `PRODUIT_MAX_SANS_REBASE`.
   *
   * RÉSIDU NOMMÉ (garde du 2026-09-01, point 6) : la butée de précision est un
   * filtre de GESTE (`zoomAt`), pas un invariant de pose. `set tzoom`
   * (repère téléporteur), `restaurerPose` (session rouverte), `allerEtage` et
   * `fitTo` écrivent le zoom sans y passer : une caméra ainsi posée au-delà de
   * `PRODUIT_MAX_SANS_REBASE` en état de refus tremble (erreur écran > 2·10⁻²
   * px) sans rien détruire — le rite y est refusé aussi. Un `clampPrecision()`
   * après les poses absolues est la tranche suivante, si ce tremblement se voit.
   */
  rebaseRefuse = false
  /** Le zoom a buté sur la précision (et non sur le plafond du document). */
  buteePrecision = false

  /** Zoom ×f vers un point écran, appliqué à la cible (glisse via le lissage). */
  zoomAt(px: number, py: number, f: number): void {
    this.vol = null // la main reprend la main sur un vol (A36)
    // L'ancre est le point écran ramené dans les axes du MONDE (R⁻¹) : c'est
    // dans ce repère que vivent `tx`/`ty`, et c'est la seule façon que le point
    // sous le curseur reste sous le curseur quand le canevas est de travers.
    const dx = px - this.viewW / 2
    const dy = py - this.viewH / 2
    const ax = dx * this.cosA + dy * this.sinA
    const ay = dy * this.cosA - dx * this.sinA
    const wx = this._tx + ax / this._tz
    const wy = this._ty + ay / this._tz
    let nz = this._tz * f
    // UN seul plafond depuis T4 : celui du DOCUMENT. Voir `MAX_ZOOM`, qui a
    // cessé d'être une borne de profondeur.
    const plafond = this.plafondZoom
    /**
     * ⚠️ LA BUTÉE SE COMPARE SUR LE ZOOM **TOTAL**, PAS SUR LE LOCAL (phase 2).
     *
     * `nz` est le zoom dans les unités du NŒUD courant ; `plafondZoom` et
     * `MAX_ZOOM` sont des grandeurs de la RACINE. Les comparer directement
     * marchait tant que les deux coïncidaient — c'est-à-dire tant qu'aucune
     * bascule n'avait eu lieu. Après une descente, `nz` est divisé par 2³² et
     * ne dépasse plus jamais le plafond : **la butée aurait été mise hors
     * service par le premier plongeon**, silencieusement, alors qu'elle est
     * précisément ce qui protège du régime où l'image se casse (constat n°22).
     *
     * ⚠️ **ET LE PRODUIT NE PEUT PLUS S'ÉCRIRE (T4).** `nz × 2^(E·d)` déborde
     * bien avant que la profondeur ne gêne — c'est l'interdit du §6.0, ici en
     * clair. On ramène donc la BORNE dans les unités du nœud (`borneLocale`,
     * une soustraction d'exposants) au lieu de monter le zoom jusqu'à la
     * racine. À la racine, `borneLocale` rend son argument TEL QUEL : les trois
     * lignes ci-dessous sont alors, au bit, celles d'avant la tranche.
     */
    const plafondLocal = this.borneLocale(plafond)
    const miniLocal = this.borneLocale(MIN_ZOOM)
    this.buteeZoom = nz > plafondLocal
    this.buteeDomaine = false
    // LA BUTÉE DE PRÉCISION : rebasage refusé, donc |centre| ne redescendra pas —
    // c'est le zoom qui doit céder. À la RACINE seulement (`tx` y est en
    // monde ; hors racine le rite se refuse déjà de lui-même et la pose est
    // bornée par construction).
    this.buteePrecision = false
    if (this.rebaseRefuse && this.node === 0) {
      const m = Math.max(Math.abs(this._tx), Math.abs(this._ty))
      if (m > 0) {
        const plafondPrecision = PRODUIT_MAX_SANS_REBASE / m
        if (nz > plafondPrecision) {
          this.buteePrecision = true
          // Ne jamais RECULER au-delà de ce que le geste demande (quatrième
          // passe) : une pose absolue laissée au-dessus du plafond ne doit pas
          // faire plonger le zoom de ×100 au premier cran — on interdit
          // d'augmenter, on ne rapatrie pas.
          nz = Math.max(plafondPrecision, Math.min(nz, this._tz))
        }
      }
    }
    if (nz < miniLocal) nz = miniLocal
    else if (nz > plafondLocal) nz = plafondLocal
    this._tz = nz
    this._tx = wx - ax / nz
    this._ty = wy - ay / nz
  }

  /**
   * Tourne le canevas à un angle ABSOLU en gardant un point MONDE sous un point
   * ÉCRAN (T24). C'est le geste de rotation au complet : `setAngle` seul tourne
   * autour du CENTRE DE LA VUE, donc tourner autour du curseur, c'est cette
   * rotation-là PLUS la translation qui remet l'ancre à sa place.
   *
   * L'algèbre, qui est celle de `zoomAt` avec une autre inconnue :
   *
   *   écran(w) = C + R(a)·z·(w − c)      et on exige   écran(W) = P
   *   ⇒ R(a)·z·(W − c) = P − C
   *   ⇒ W − c = R(−a)·(P − C)/z
   *   ⇒ **c = W − R(−a)·(P − C)/z**
   *
   * et `R(−a)·(d)/z` est exactement `screenVecToWorld(d)` — d'où deux lignes et
   * pas une dérivation. La position se RÉSOUT à chaque appel au lieu de
   * s'accumuler : un geste de 400 mouvements ne dérive donc pas, il repose la
   * même équation 400 fois depuis l'ancre d'origine.
   *
   * 1:1 (cible ET valeur rendue) comme `panDirect` : un canevas qui continuerait
   * de tourner 90 ms après la main serait exactement la rupture de vitesse que
   * l'inertie du pan évite déjà.
   */
  setAngleAround(rad: number, px: number, py: number, wx: number, wy: number): void {
    // `wx/wy` est un point du MONDE fourni par l'appelant : cette méthode écrit
    // donc une pose ABSOLUE, et rejoint la racine avant, comme `fitTo` et les
    // six setters. À la racine — donc toujours, tant qu'on n'a pas plongé —
    // c'est un test et rien d'autre.
    this.racine()
    this.setAngle(rad)
    const [ox, oy] = this.screenVecToWorld(px - this.viewW / 2, py - this.viewH / 2)
    this._x = this._tx = wx - ox
    this._y = this._ty = wy - oy
    this.dirty = true
  }

  /** Zoom 1:1 (pincement tactile) : cible ET valeur rendue. */
  zoomAtDirect(px: number, py: number, f: number): void {
    this.zoomAt(px, py, f)
    this._x = this._tx
    this._y = this._ty
    this._z = this._tz
    this.dirty = true
  }

  /**
   * Lâcher d'un pan : glisse amortie. Vitesse en px écran/ms (les deltas de
   * `panDirect` dérivés par l'appelant). Sous le seuil de lancement on écrit
   * quand même zéro : le lâcher d'un pan est aussi une SORTIE de la glisse.
   */
  startGlide(vx: number, vy: number): void {
    const v2 = vx * vx + vy * vy
    if (v2 < GLIDE_MIN_PX_MS * GLIDE_MIN_PX_MS) {
      this.gvx = 0
      this.gvy = 0
      return
    }
    const c = v2 > GLIDE_MAX_PX_MS * GLIDE_MAX_PX_MS ? GLIDE_MAX_PX_MS / Math.sqrt(v2) : 1
    this.gvx = vx * c
    this.gvy = vy * c
  }

  /** Toute nouvelle entrée reprend la main : arrêt NET, sans queue subpixel —
   * glisse d'inertie ET vol entre repères (A36 : « toute entrée l'interrompt
   * là où il est »). Tous les écrivains d'entrée passent déjà par ici. */
  stopGlide(): void {
    this.gvx = 0
    this.gvy = 0
    this.interrompreVol()
  }

  /**
   * Cadre un rectangle MONDE dans la fenêtre (tranche 12, « Ajuster à
   * l'écran »). Écrit les CIBLES seulement : le lissage exponentiel existant
   * fait le voyage, aucun code d'animation de plus. `marginPx` est une marge en
   * px ÉCRAN de chaque côté — l'unité de la fenêtre, jamais du monde (n°50) ;
   * c'est ce qui rend la marge constante à l'œil quel que soit le zoom obtenu.
   *
   * Le QUOI cadrer n'est pas ici : cette méthode ne connaît qu'un rectangle.
   * La politique (quels traits, quels calques) reste dans main.ts, où vit le
   * document.
   *
   * Rectangle d'aire nulle, ou fenêtre plus étroite que ses deux marges : on
   * CENTRE sans toucher au zoom. Le rapport y partirait à l'infini ou passerait
   * négatif — un cadrage qui explose est pire qu'un cadrage qui ne zoome pas.
   */
  fitTo(x0: number, y0: number, x1: number, y1: number, marginPx: number): void {
    /**
     * ⚠️ `fitTo` VISE UNE POSE ABSOLUE, en coordonnées MONDE : il ramène donc à
     * la racine avant d'écrire, exactement comme les six setters de pose. Sans
     * ça, il écrirait des coordonnées de racine dans des champs qui sont ceux
     * d'un nœud — la caméra atterrirait 2³² fois trop loin, et « Ajuster »
     * enverrait le document hors de l'écran après le premier plongeon.
     *
     * À la racine — c'est-à-dire toujours, tant qu'on n'a pas plongé — c'est un
     * test et rien d'autre : le neutre est intact au bit.
     */
    this.racine()
    this._tx = (x0 + x1) / 2
    this._ty = (y0 + y1) / 2
    const c = this.poseCadrage(x0, y0, x1, y1, marginPx)
    if (c === null) return
    // `racine()` a été appelée en tête : `facteurRacine` vaut 1 ici par
    // construction, et l'expression est celle d'avant la tranche, au bit.
    this._tz = c.zoom
  }

  /**
   * LA POSE DE `fitTo`, CALCULÉE SANS RIEN ÉCRIRE (A36) — le centre et le zoom
   * (unités de RACINE) qui inscrivent le rectangle dans la fenêtre, ou `null`
   * dans le cas dégénéré (où `fitTo` ne fait que centrer). C'est ce que le vol
   * de 🌍 Vue globale vise : `fitTo` ramène d'abord la caméra à la racine
   * (`racine()`), ce qui, depuis un étage, perdrait la chaîne de nœuds d'où le
   * vol doit partir. UNE arithmétique pour les deux (n°66).
   */
  poseCadrage(x0: number, y0: number, x1: number, y1: number, marginPx: number): { x: number; y: number; zoom: number } | null {
    const w = x1 - x0
    const h = y1 - y0
    const dispoW = this.viewW - 2 * marginPx
    const dispoH = this.viewH - 2 * marginPx
    if (w <= 0 || h <= 0 || dispoW <= 0 || dispoH <= 0) return null
    // Sous rotation, le rectangle arrive à l'écran PENCHÉ : ce qu'il faut faire
    // tenir dans la fenêtre est l'étendue de son quad, pas ses côtés. À angle 0
    // les deux valent `w` et `h` au bit (`|w·1| + |h·0|`), donc le cadrage
    // validé ne bouge pas.
    const ew = Math.abs(w * this.cosA) + Math.abs(h * this.sinA)
    const eh = Math.abs(w * this.sinA) + Math.abs(h * this.cosA)
    // px écran / unité monde = un zoom, par définition de `screenToWorld`.
    const z = Math.min(dispoW / ew, dispoH / eh)
    // Le plafond du DOCUMENT s'applique ici aussi : cadrer une sélection d'un
    // millième de pixel de large demanderait un zoom que le rendu ne sait pas
    // tenir, et « Ajuster » y arriverait par la porte de derrière.
    // (T4 : plus de borne arithmétique à composer — cf. `MAX_ZOOM`.)
    const plafondFit = this.plafondZoom
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, zoom: z < MIN_ZOOM ? MIN_ZOOM : z > plafondFit ? plafondFit : z }
  }

  /**
   * Le rectangle MONDE qui couvre la fenêtre, marge en unités MONDE (l'unité
   * qu'emploient déjà les appelants). Un seul endroit dérive cette grandeur,
   * parce qu'elle est le point d'entrée de TOUT le culling — chunks, tuiles,
   * candidats d'accrochage, remplissage de calque.
   *
   * À angle 0 : COURT-CIRCUIT, les quatre expressions d'avant mot pour mot.
   * Sous rotation la fenêtre est un quadrilatère penché en monde et on rend
   * l'AABB de ses quatre coins — **×2,03 de surface à 45°**, mesuré, ce qui est
   * exactement le mur n°6. Cette AABB reste la porte d'entrée de l'index
   * (c'est elle qui descend l'arbre), mais elle ne suffit plus à décider ce
   * qui est visible : `viewQuad` la raffine là où ça compte.
   */
  viewWorldBounds(marginWorld = 0): [number, number, number, number] {
    // FRONTIÈRE : un rectangle du MONDE, comparé à des bbox de traits — pose
    // composée, et le demi-cadre suit le zoom TOTAL.
    const cx = this.x
    const cy = this.y
    const hw = this.viewW / 2 / this.zoom
    const hh = this.viewH / 2 / this.zoom
    if (this.angle === 0) {
      return [cx - hw - marginWorld, cy - hh - marginWorld, cx + hw + marginWorld, cy + hh + marginWorld]
    }
    // Demi-étendues de l'AABB du quad : la projection des deux demi-axes de la
    // fenêtre sur chaque axe du monde, en valeur absolue.
    const ca = Math.abs(this.cosA)
    const sa = Math.abs(this.sinA)
    const ex = hw * ca + hh * sa + marginWorld
    const ey = hw * sa + hh * ca + marginWorld
    return [cx - ex, cy - ey, cx + ex, cy + ey]
  }

  /**
   * Le viewport comme QUADRILATÈRE, pour raffiner ce que `viewWorldBounds`
   * sur-requête (T23). Rend `null` à angle 0 — l'AABB est alors exacte, et un
   * filtre qui ne filtre rien ne doit pas exister : c'est ce `null` qui rend
   * le chemin d'avant la tranche littéralement inchangé, plutôt qu'un test qui
   * répondrait toujours vrai.
   */
  viewQuad(marginWorld = 0): ViewQuad | null {
    if (this.angle === 0) return null
    // FRONTIÈRE, comme `viewWorldBounds` dont il est le raffinement.
    return {
      cx: this.x,
      cy: this.y,
      ux: this.cosA,
      uy: -this.sinA,
      vx: this.sinA,
      vy: this.cosA,
      hu: this.viewW / 2 / this.zoom + marginWorld,
      hv: this.viewH / 2 / this.zoom + marginWorld,
    }
  }

  /**
   * Le trajet inverse : le rectangle ÉCRAN qui englobe un rectangle MONDE.
   *
   * Deux coins opposés suffisaient tant que la projection était monotone en x
   * comme en y ; dès qu'elle tourne, ce sont les DEUX AUTRES coins qui
   * dépassent. On prend donc les quatre. À angle 0, `Math.min` de deux valeurs
   * ordonnées rend la plus petite au bit, donc le cadrage d'avant.
   *
   * `ChunkField.layout` répète ce calcul à la main plutôt que d'appeler ceci :
   * il tourne par entrée et par frame, et une allocation par appel y serait de
   * la pression GC dans le chemin chaud. Deux écritures, une seule règle.
   */
  worldRectToScreen(x0: number, y0: number, x1: number, y1: number): [number, number, number, number] {
    const ax = this.worldToScreenX(x0, y0)
    const bx = this.worldToScreenX(x1, y0)
    const cx = this.worldToScreenX(x1, y1)
    const dx = this.worldToScreenX(x0, y1)
    const ay = this.worldToScreenY(x0, y0)
    const by = this.worldToScreenY(x1, y0)
    const cy = this.worldToScreenY(x1, y1)
    const dy = this.worldToScreenY(x0, y1)
    return [
      Math.min(ax, bx, cx, dx),
      Math.min(ay, by, cy, dy),
      Math.max(ax, bx, cx, dx),
      Math.max(ay, by, cy, dy),
    ]
  }

  /** Interpolation exponentielle vers la cible. À appeler chaque frame. */
  update(dtMs: number): void {
    /**
     * LE VOL (A36) : la pose de la frame se CALCULE depuis le temps écoulé, dans
     * le nœud que le vol a choisi (toujours dans la bande stable), et la cible
     * suit à l'identique — ni glisse (remise à zéro au lancement), ni lissage,
     * ni bascule à faire. Le temps est celui du ticker (`deltaMS`, écrêté à
     * 100 ms comme pour la glisse) : un hoquet étire le vol au lieu de le faire
     * sauter, et un banc à frames pilotées le rejoue au bit.
     */
    if (this.vol !== null) {
      const v = this.vol
      v.t += dtMs
      const p = poserVol(v, v.t)
      if (p.nd !== this.node) {
        this.node = p.nd
        this.bascules++
      }
      this._x = this._tx = p.x
      this._y = this._ty = p.y
      this._z = this._tz = p.zoom
      // Le dernier pas a posé l'ARRIVÉE au bit (`poserVol`) : le vol se termine.
      if (v.t >= v.duree) this.vol = null
      this.dirty = true
      return
    }
    // Inertie : la glisse pousse le MÊME chemin que le pan (`panDirect`, cible
    // ET valeur rendue), donc le lâcher continue exactement à la vitesse qu'y
    // avait la main — un passage par la cible seule y ajouterait le lissage de
    // 90 ms, soit une rupture de vitesse au moment du relâché. Intégrale EXACTE
    // de v₀·e^(−t/τ) sur la frame : la trajectoire ne dépend pas du pas (60 ou
    // 120 Hz parcourent le même chemin) — MAIS seulement tant que `dtMs` dit la
    // vérité, et le ticker Pixi l'ÉCRÊTE à `maxElapsedMS` = 100 ms (minFPS 10,
    // défaut jamais surchargé ici). Après un hoquet plus long (GC, onglet
    // rendu), la glisse est donc ÉTIRÉE dans le temps au lieu d'être rattrapée :
    // jamais de saut, et l'écart s'auto-corrige puisque la vitesse restante ne
    // dépend que de ce qui a été réellement intégré. Le sens conservateur est
    // voulu — mieux vaut une glisse qui a l'air de repartir qu'une caméra qui
    // téléporte.
    if (this.gvx !== 0 || this.gvy !== 0) {
      const k = Math.exp(-dtMs / GLIDE_TAU_MS)
      const d = GLIDE_TAU_MS * (1 - k)
      // `d === 0` (dt nul) : rien à parcourir, et salir la caméra pour un
      // déplacement nul ferait travailler refreshVisible + layout pour rien.
      if (d !== 0) this.panDirect(this.gvx * d, this.gvy * d)
      this.gvx *= k
      this.gvy *= k
      // Arrêt NET : une exponentielle ne s'annule jamais, et sans ce seuil la
      // caméra dériverait en subpixel pour la session en marquant `dirty` à
      // chaque frame (refreshVisible + layout pour rien).
      if (this.gvx * this.gvx + this.gvy * this.gvy < GLIDE_STOP_PX_MS * GLIDE_STOP_PX_MS) {
        this.gvx = 0
        this.gvy = 0
      }
    }
    /**
     * LA BASCULE, ICI ET NULLE PART AILLEURS — et **AVANT le court-circuit**.
     *
     * ⚠️ Je l'avais mise en FIN d'`update`, ce qui paraissait le bon endroit
     * (« après que la pose a convergé »). Elle n'a JAMAIS été atteinte : la ligne
     * suivante sort dès que la pose est stabilisée, et `zoomAtDirect` — le
     * chemin du pincement et de toutes les sondes — pose justement `x = tx`,
     * `y = ty`, `z = tz`. Mesuré : zoom local porté à 5·10⁹, soit au-dessus de
     * 2³², et `bascules` restait à **0**. Le mécanisme était mort-né, et aucun
     * test de zoom ne l'aurait dit — seul un compteur exposé pouvait le montrer.
     *
     * Elle tourne donc à CHAQUE frame, après la glisse (qui a pu déplacer la
     * pose) et avant tout court-circuit. La caméra reste la seule à pouvoir la
     * déclencher : `basculer` ne lit que le zoom local.
     */
    this.basculer()
    if (this._x === this._tx && this._y === this._ty && this._z === this._tz) return
    const a = 1 - Math.exp(-dtMs / SMOOTH_TAU_MS)
    const lz = Math.log(this._z)
    const ltz = Math.log(this._tz)
    const nlz = lz + (ltz - lz) * a
    this._z = Math.exp(nlz)
    this._x += (this._tx - this._x) * a
    this._y += (this._ty - this._y) * a
    if (
      Math.abs(ltz - nlz) < 1e-5 &&
      Math.abs(this._tx - this._x) * this._z < 0.01 &&
      Math.abs(this._ty - this._y) * this._z < 0.01
    ) {
      this._x = this._tx
      this._y = this._ty
      this._z = this._tz
    }
    this.dirty = true
  }

  /**
   * Origine flottante : si le centre s'éloigne trop (en px écran cumulés),
   * ramène la caméra à 0 et retourne l'offset à soustraire de toutes les
   * origines de traits. Sinon retourne null.
   *
   * L'ANGLE N'Y PARAÎT PAS, et c'est une propriété, pas un oubli : le rebasage
   * translate le monde et la caméra du même offset, et la rotation commute avec
   * une translation commune (cf. la doctrine en tête de classe). Un rebasage
   * sous canevas tourné rend donc exactement la même image.
   */
  /**
   * LA GRANDEUR QUE LE SEUIL COMPARE — |centre| × zoom, c'est-à-dire des px
   * ÉCRAN cumulés depuis l'origine du NŒUD courant (leçon n°50 : ce n'est ni
   * du monde ni du dessin).
   *
   * Elle est publique pour une raison de banc, pas de confort : `rebaseDemande`
   * rend `null` de DEUX façons — « refusé hors racine » et « rien à faire » — et
   * un cas qui ne lit que le `null` ne distingue pas les deux. Il passerait au
   * vert sur un seuil jamais atteint en croyant prouver le refus (n°117, les
   * polarités qu'on sépare). Le banc lit donc le produit ET le seuil.
   *
   * La décision et la sonde lisent la MÊME expression : une recopie ici serait
   * un jumeau qui dérive (n°66).
   */
  /**
   * LA POSE A-T-ELLE CONVERGÉ, ET SANS INERTIE ?
   *
   * ⚠️ ELLE LIT LES CHAMPS **LOCAUX**, et c'est tout l'intérêt de la mettre ici
   * plutôt que chez l'appelant. Les getters `x`/`tx`/`zoom`/`tzoom` rendent des
   * valeurs COMPOSÉES (`composer`, `facteurRacine`) : à un nœud profond, un
   * écart local de convergence disparaît dans la composition, si bien qu'un
   * prédicat écrit dehors répondrait « au repos » pendant que la caméra
   * converge encore. C'est la MÊME expression que le court-circuit d'`update`,
   * écrite une seule fois (leçon n°66).
   *
   * `gvx/gvy` est le second terme, et c'est celui qu'on oublie : la glisse
   * d'inertie pousse la pose ET la cible ensemble, donc elles sont égales à
   * chaque frame pendant qu'elle dérive.
   */
  get auRepos(): boolean {
    // Un VOL pose la cible égale à la pose à chaque frame (A36) : sans ce
    // terme, il passerait pour « au repos » d'un bout à l'autre.
    return this.vol === null && this.gvx === 0 && this.gvy === 0 &&
      this._x === this._tx && this._y === this._ty && this._z === this._tz
  }

  get produitRebase(): number {
    const m = Math.max(Math.abs(this._x), Math.abs(this._y), Math.abs(this._tx), Math.abs(this._ty))
    return m * Math.max(this._z, this._tz)
  }

  /** Le seuil, annoncé par le code plutôt que recopié dans le banc (n°78). */
  get seuilRebase(): number {
    return REBASE_THRESHOLD
  }

  /** Le plafond de produit sans rebasage — pour dériver la butée de précision
   * d'un ÉTAT (`rebaseRefuse && produitRebase > plafond`) et non du seul
   * filtre de geste `zoomAt`, que les poses absolues contournent. */
  get plafondProduitSansRebase(): number {
    return PRODUIT_MAX_SANS_REBASE
  }

  /** @deprecated banc seulement — voir le corps. */
  rebaseAveugle(): { dx: number; dy: number } | null {
    /**
     * ⚠️ LE REBASAGE EST UNE OPÉRATION DE RACINE, ET IL SE REFUSE HORS D'ELLE.
     *
     * L'offset rendu ici est SOUSTRAIT par l'appelant aux origines des traits de
     * racine et des enfants de la racine — en unités de la RACINE.
     * Hors racine, `this._x` est une coordonnée LOCALE : la rendre telle quelle
     * ferait décaler le document d'un facteur 2³² du bon déplacement. Ce serait
     * un saut de tout le dessin, silencieux, et déclenché par un simple pan
     * long après un plongeon.
     *
     * On REFUSE plutôt que de composer, et ce n'est pas une facilité : à un
     * étage, la pose locale est BORNÉE PAR CONSTRUCTION — la bascule la ramène
     * dans [1, 2) en zoom et l'ancre dyadique la recentre —, donc le problème
     * que le rebasage résout (des coordonnées trop grandes pour le f64) **ne s'y
     * pose pas**. Chiffré, parce qu'un « ça ne peut pas arriver » se vérifie :
     * au sortir d'une descente, `|centre|` local vaut au plus `2^-(Q+1) · 2^E`
     * ≈ 2·10³ et le zoom local est dans [1, 2), soit un produit ≈ 4·10³ ; et
     * comme il croît d'environ 1 par pixel écran parcouru, atteindre le seuil de
     * 10¹² demanderait 10¹² px de pan SANS changer d'étage. Le banc mesure ce
     * produit au lieu de le supposer. Le document vit désormais à plusieurs
     * étages (`s.nd`) : le rite de RACINE translate les traits de racine ET
     * l'origine des ENFANTS de la racine (A90, `translaterEnfantsRacine`, au bit
     * ou refusé) ; les étages plus profonds, relatifs à leur parent, n'ont rien
     * à suivre. Un rebasage PAR NŒUD (hors racine) reste inutile, pour la raison
     * chiffrée ci-dessus.
     */
    /**
     * ⚠️ AVEUGLE, ET NOMMÉ COMME TEL. Ce chemin applique le rite SANS consulter
     * l'encre : il est réservé aux BANCS qui mesurent la caméra seule
     * (`banc-etage`). Le ticker passe par `rebaseDemande` + le jugement de
     * main.ts (`rebaseAcceptable`) ; un appelant de production qui prendrait
     * cette porte restaurerait le sinistre de l'encre fine en une ligne
     * (garde du 2026-09-01, seconde passe, point 2 — jumeau mort, leçon n°66).
     */
    if (!this.rebaseDemande()) return null
    this.rebaseAppliquer(this.rebaseDx, this.rebaseDy)
    return { dx: this.rebaseDx, dy: this.rebaseDy }
  }

  /** La demande, écrite ici par `rebaseDemande` — des champs et non un objet
   * neuf : le refus est un état DURABLE, et une allocation par frame tant qu'il
   * tient serait un déchet permanent dans le ticker (garde du 2026-09-01). */
  rebaseDx = 0
  rebaseDy = 0

  /**
   * Y a-t-il un rebasage à demander ? Vrai ⇒ `rebaseDx/rebaseDy` portent
   * l'offset. Deux polarités de « non » : hors racine (le rite s'y refuse),
   * ou produit sous le seuil.
   *
   * ⚠️ LA DEMANDE VIENT DE LA POSE RENDUE (`_x`), le seuil regarde AUSSI la
   * cible : pendant un voyage (repère, `f`), la cible franchit le seuil des
   * frames avant la pose rendue. Proposer alors `dx ≈ 0` ferait exécuter tout
   * le rite — `markDirty` sur chaque trait, `tiles.clear()` — pour un offset
   * nul, à chaque frame du voyage (garde du 2026-09-01, point 7 ; le gâchis
   * préexistait à la tranche). Et même avec un offset non nul, un voyage
   * accepterait le rite à CHAQUE frame de son interpolation (≈ 12 frames par
   * décade au-dessus du seuil, seconde passe, point 1) — un balayage et un
   * décalage complets du document par frame. On ne demande donc, en règle
   * générale, que CAMÉRA POSÉE (pose rendue = cible, ce que `update` finit
   * toujours par faire) : un voyage paie UN rite à l'arrivée, pas vingt-cinq.
   *
   * ⚠️ MAIS UNE RAFALE DE MOLETTE NE SE POSE JAMAIS (troisième passe, point 1) :
   * à 60 Hz avec τ = 90 ms, l'écart de log-zoom en régime établi vaut ≈ 0,19,
   * quatre ordres de grandeur au-dessus du critère de snap, et il faut ≈ 0,9 s
   * après le dernier cran pour se poser. Sans soupape, le produit RENDU n'aurait
   * plus aucune borne pendant un pincement de deux secondes (≈ 2·10²⁰ mesuré
   * sur le document de Reda, soit 4·10⁴ px d'erreur écran) — là où l'ancien
   * rite, appelé sans condition, le tenait à 10¹². D'où la SOUPAPE EN VOL :
   * dès que le produit rendu dépasse 100 × le seuil, la demande part quand
   * même — et EN VOL, LA DEMANDE PORTE SUR LA CIBLE (`dx = _tx`, quatrième
   * passe) : `rebaseAppliquer` décale `_x` ET `_tx` du même vecteur, le delta
   * d'interpolation `_tx − _x` est translaté-invariant (bit-identique), et la fin
   * du voyage se déroule autour de la nouvelle origine — UN rite par voyage,
   * quel que soit son produit, au lieu d'un par frame au-dessus de 6·10¹⁴.
   * Une fois la cible à 0, `|_tx| × z < 1` refuse toute nouvelle demande
   * ('infime'), sinon la soupape rejouerait un rite vide à chaque frame.
   * Pendant le reste du vol, la pose rendue vaut le trajet restant (jusqu'à
   * ~2 px d'erreur écran à 10¹⁶, décroissante) : invisible sur une scène qui
   * file, jamais d'écriture. Le banc `banc:origines` (rafale) mesure 1 rite.
   */
  /** Pourquoi la dernière demande n'est PAS partie — quatre polarités que le
   * seul booléen confondait (troisième passe, point 3 ; leçon n°117). */
  rebaseNon: 'racine' | 'envol' | 'seuil' | 'infime' | null = null

  rebaseDemande(): boolean {
    if (this.node !== 0) {
      this.rebaseNon = 'racine'
      return false
    }
    // UN VOL N'EST PAS POSÉ, même si sa cible égale sa pose à chaque frame
    // (A36) : un rite au milieu du vol viderait les tuiles qu'il précuit
    // (`tiles.clear()`) et décalerait les bouts qu'il a planifiés. Le rite a
    // lieu à l'arrivée, caméra posée — UN rite par voyage, comme avant. Au fil
    // du vol la caméra reste dans sa bande (`poserVol`) : à la racine, le zoom
    // local y est < 2³², le produit reste celui d'un zoom de molette.
    if (this.vol !== null) {
      this.rebaseNon = 'envol'
      return false
    }
    const m = Math.max(Math.abs(this._x), Math.abs(this._y))
    const produitRendu = m * this._z
    const posee = this._x === this._tx && this._y === this._ty && this._z === this._tz
    if (!posee && produitRendu < REBASE_THRESHOLD * SOUPAPE_EN_VOL) {
      this.rebaseNon = 'envol'
      return false
    }
    if (this.produitRebase < REBASE_THRESHOLD) {
      this.rebaseNon = 'seuil'
      return false
    }
    // Posée : la demande est la pose ; en vol : la CIBLE (voir plus haut).
    const dx = posee ? this._x : this._tx
    const dy = posee ? this._y : this._ty
    if (Math.max(Math.abs(dx), Math.abs(dy)) * this._z < 1) {
      this.rebaseNon = 'infime'
      return false
    }
    /**
     * A90 — L'OFFSET SUR LA GRILLE DYADIQUE des ancres de bascule (`ancreDyadique`,
     * 2⁻ᵠ). Le rite translate aussi l'origine des enfants de la racine
     * (`TableNoeuds.translaterEnfantsRacine`), qui sont sur cette grille : un
     * offset qui y est aussi les y laisse, au bit, et la redescente au même
     * endroit ADOPTE le nœud d'avant au lieu d'en créer un sœur. La caméra garde
     * un résidu ≤ 2⁻ᵠ⁻¹ (produit ≤ 2¹¹ à la racine, loin du seuil). Un offset
     * sous le demi-pas ne vaut pas un rite (sinon la soupape en vol en rejouerait
     * un vide à chaque frame).
     */
    // Sous un demi-pas de grille (2⁻²¹), l'arrondi rendrait 0 — ou, à ±2⁻²¹ PILE,
    // un pas entier (`Math.round(0,5)`) : un rite superflu (garde A90). Infime.
    if (Math.max(Math.abs(dx), Math.abs(dy)) <= 2 ** -21) {
      this.rebaseNon = 'infime'
      return false
    }
    const gx = ancreDyadique(dx)
    const gy = ancreDyadique(dy)
    this.rebaseNon = null
    this.rebaseDx = gx
    this.rebaseDy = gy
    return true
  }

  /** Exécute un rebasage accepté : cible ET pose rendue, du même offset. */
  rebaseAppliquer(dx: number, dy: number): void {
    // Jamais pendant un vol par le ticker (`rebaseDemande` s'y refuse) ; une
    // sonde de banc qui le forcerait déplacerait le monde sous des bouts déjà
    // planifiés : le vol s'arrête plutôt que de viser à côté.
    this.vol = null
    this._x -= dx
    this._y -= dy
    this._tx -= dx
    this._ty -= dy
    this.dirty = true
  }
}
