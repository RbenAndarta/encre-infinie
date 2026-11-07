import { G_ANNULER, G_PLEIN_ECRAN, G_RETABLIR, G_VIDER, scrubActif, seuilTapMs, tapVers } from './gestes'
import type { Camera } from './camera'
import { dansUnChamp } from './champs'
// Le routage du dépôt par EXTENSION — une fonction pure du module de format
// (`encrebrosse.ts` n'importe que des types) : aucun cycle, aucun DOM.
import { estFichierBrosses } from './encrebrosse'
import { estBoutGomme } from './types'

/**
 * Navigation : molette/pincement (calibrage du viewer EP), pan trackpad,
 * espace+glisser / clic molette, deux doigts tactiles. Écouteurs natifs
 * non-passifs — la page ne zoome/défile jamais.
 *
 * Calibrage zoom (analyse-zoom-endlesspaper.md) : normalisation deltaMode,
 * correction par périphérique (souris à crans → ±100, trackpad → ×0,625),
 * facteur 1 − 0,0025·Δ clampé [0,7 ; 1,3] par événement, zoom vers le
 * curseur, lissage temporel dans Camera.update.
 *
 * Inertie du pan (4.11) : ce module DÉRIVE la vitesse (px écran/ms, EMA) et la
 * remet à `Camera.startGlide` au relâché ; l'amortissement, lui, vit dans
 * `Camera.update` — aucun second ticker. Les deux sources de pan 1:1 la
 * nourrissent (souris/Espace, deux doigts) ; le pan trackpad par `panBy` non
 * (macOS envoie son propre momentum).
 */

export interface NavHooks {
  isDrawing(): boolean
  /** Le geste EN COURS, quel qu'il soit, est ABANDONNÉ — le deuxième contact
   * fait de ce geste de la navigation. Les SIX drapeaux, pas seulement le
   * tracé : une gomme ou une lame laissée levée ici détruit pendant le pan. */
  abandonGeste(): void
  /** Un GESTE est en cours : tracé, gomme, lasso, CUTTER, déplacement,
   * transformation — les six de `gestureActive`. Distinct d'`isDrawing`, qui
   * n'arbitre que la molette et ignore la transformation : celui-ci VERROUILLE
   * undo/redo, comme Procreate. */
  gestureActive(): boolean
  /**
   * LE POINTEUR QUI PORTE LE GESTE EN COURS (`gesturePointer` de `main.ts`), ou
   * −1 s'il n'y en a pas.
   *
   * Il ne sert qu'à UNE question, et elle n'a pas d'autre réponse : le geste que
   * le deuxième contact s'apprête à abandonner appartient-il à CETTE main, ou à
   * quelqu'un d'autre (un stylet, une souris) ? De la réponse dépend le droit de
   * cette main à devenir un tap d'annulation — cf. `tapPossible`.
   */
  porteurDuGeste(): number
  /**
   * UN POINTEUR NON TACTILE EST-IL POSÉ sur la surface (stylet, souris) ?
   *
   * Distinct de `porteurDuGeste` et il le fallait : après un premier abandon, le
   * stylet est encore SUR LA VITRE mais ne possède plus rien. La présence et la
   * propriété sont deux grandeurs, et c'est la présence qui dit « la main qui
   * arrive est une paume ».
   */
  styletPose(): boolean
  /** tap bref à 2 doigts */
  undo(): void
  /** tap bref à 3 doigts */
  redo(): void
  /** Plein écran (T7) — bascule tout le chrome. Le canvas continue de dessiner. */
  pleinEcran(): void
  /** SCRUB à 3 doigts (va-et-vient) = vider le calque actif. Le hook fait le
   * travail ET l'annonce : ce module ne connaît ni les calques ni le DOM. */
  scrubClear(): void
  /**
   * L'angle du canevas vient de changer (T24). Ce module fait la GÉOMÉTRIE ;
   * tout ce qui s'ensuit — la pastille de retour à 0°, la lecture d'angle en
   * temps réel, l'abandon du mémo de cadrage — appartient à main.ts, qui seul
   * connaît le DOM et le document.
   *
   * `enCours` distingue le pendant du après : la lecture d'angle ne vit que
   * pendant le geste, la pastille lui survit. `sx`/`sy` sont le point ÉCRAN où
   * poser la lecture (le curseur), sans objet à la fin du geste.
   */
  onCanvasRotate(enCours: boolean, sx: number, sy: number): void
  /**
   * Un fichier `.encre` a été LÂCHÉ sur la page (O28). OPTIONNEL, et c'est
   * délibéré : ce module sait empêcher le navigateur de quitter le document,
   * il ne sait ni lire un fichier, ni afficher un toast, ni demander « veux-tu
   * remplacer ton document ? ». Non câblé, le dépôt est simplement neutralisé
   * (rien ne navigue) et la console dit ce qui a été ignoré.
   */
  importerFichier?(f: File): void
  /**
   * Un fichier de BROSSES (`.encrebrosse`, `.encrebrosses`, L2a) a été lâché sur la
   * page — la toile ou le panneau des brosses. Optionnel, même contrat que
   * `importerFichier` : non câblé, le dépôt est neutralisé et nommé en console.
   */
  importerBrosses?(f: File): void
  /**
   * Des IMAGES ont été lâchées sur la page (calque-image T5, spec § 6.3) — tous
   * les fichiers image du dépôt, et le point de dépôt en px CLIENT. Optionnel,
   * même contrat : non câblé, le dépôt est neutralisé et nommé en console.
   */
  insererImages?(fichiers: File[], clientX: number, clientY: number): void
}

/** Un fichier IMAGE ? Le type MIME d'abord, l'extension faute de type. */
function estFichierImage(f: File): boolean {
  if (f.type.startsWith('image/')) return true
  return f.type === '' && /\.(jpe?g|png|webp|avif|gif|bmp|heic|heif|tiff?)$/i.test(f.name)
}

export interface Navigation {
  /** Vrai si ce pointerdown appartient à la navigation (le dessin doit l'ignorer). */
  capturesPointer(e: PointerEvent): boolean
  /** Les contacts tactiles que la navigation croit POSÉS (sonde des bancs :
   * un contact fantôme y resterait). */
  contacts(): number
  /** Recale la position d'un contact posé dont les mouvements sont allés à un
   * AUTRE élément (le pot de peinture « Continuer à remplir » capture le doigt) :
   * sans elle, le pincement qui suit partirait de la position du POSÉ, et la
   * caméra sauterait au premier mouvement. Sans effet sur un contact inconnu. */
  suivreContact(id: number, x: number, y: number): void
  /** Diagnostic du scrub à trois doigts (4.15), exposé en `__encre.scrub()`.
   * Il sert à RÉGLER le seuil de dérive sur une vraie main plutôt que sur mon
   * idée de ce qu'est un frottement — cf. `docs/tests-tablette.md` §6. */
  scrubDiag(): {
    /** Plus grande dérive relative vue sur un demi-tour candidat (session). */
    deriveVue: number
    /** Seuil au-delà duquel un demi-tour est refusé. */
    deriveSeuil: number
    /** Demi-tours RETENUS, et demi-tours refusés par la dérive (session). */
    demiToursVus: number
    refusesParDerive: number
    /** Les trois autres seuils, pour que la lecture se suffise à elle-même. */
    passePx: number
    demiToursExiges: number
    fenetreMs: number
  }
}

export function installNavigation(
  surface: HTMLCanvasElement,
  camera: Camera,
  hooks: NavHooks,
): Navigation {
  // --- molette / pincement trackpad ---
  window.addEventListener(
    'wheel',
    (e) => {
      // La molette reprend la main sur la glisse d'inertie AVANT le tri
      // ci-dessous : une molette au-dessus d'un panneau reste un geste de la
      // main, et une caméra qui continue de filer sous un panneau qu'on fait
      // défiler serait exactement l'état sans sortie que Reda refuse. Le
      // trackpad, lui, n'a jamais d'inertie de notre fait : macOS envoie déjà
      // ses propres événements de momentum après le lever des doigts, la nôtre
      // s'y ajouterait (pan par `panBy`, cible seule, lissée à 90 ms).
      camera.stopGlide()
      // Molette au-dessus de l'UI (panneaux, popovers, listes) : défilement
      // NATIF — le zoom ne confisque la molette que sur le canvas
      // (retour Reda : « simplifier le scroll dans la partie »).
      //
      // SAUF LE PINCEMENT (lot P0 d'interface) : le trackpad de macOS l'envoie
      // en `wheel` + `ctrlKey`, et laissé au navigateur il zoomait la PAGE
      // entière — barre, panneaux et toile grossis, sortie par un pincement
      // inverse. Au-dessus de l'interface il ne fait RIEN : un pincement n'est
      // pas un défilement (celui-ci reste le glissé à deux doigts, sans `ctrl`),
      // et Procreate ne zoome pas la toile depuis un panneau.
      if (e.target !== surface) {
        if (e.ctrlKey) e.preventDefault()
        return
      }
      e.preventDefault()
      if (hooks.isDrawing()) return
      const mode = e.deltaMode
      const norm = (d: number) => (mode === 1 ? d * 16 : mode === 2 ? d * camera.viewH : d)
      let dy = norm(e.deltaY)
      const dx = norm(e.deltaX)
      // Souris à crans : gros deltas entiers verticaux (ou deltaMode LINE).
      const notched = mode === 1 || (Math.abs(dy) >= 100 && Number.isInteger(dy) && dx === 0)
      if (e.ctrlKey || e.metaKey || notched) {
        if (dy > 120) dy = 120
        else if (dy < -120) dy = -120
        const d = notched ? Math.sign(dy) * 100 : dy * 0.625
        let f = 1 - 0.0025 * d
        if (f < 0.7) f = 0.7
        else if (f > 1.3) f = 1.3
        camera.zoomAt(e.clientX, e.clientY, f)
      } else {
        camera.panBy(dx, dy)
      }
    },
    { passive: false, capture: true },
  )

  // --- espace+glisser / clic molette = pan à la souris ---
  let spaceHeld = false
  /**
   * `R` TENU = rotation du canevas (T24) — miroir exact de `spaceHeld`, mêmes
   * filets : `keyup`, et `blur` pour l'onglet quitté touche tenue (leçon n°71,
   * et le troisième exemplaire du latch d'Espace le disait déjà). Un `R` resté
   * armé ferait TOURNER le canevas au clic gauche suivant, sans indicateur ni
   * sortie — exactement le défaut que le commentaire du `blur` décrit pour
   * Espace.
   *
   * Sans `preventDefault` ici, contrairement à Espace : `R` n'a pas de
   * comportement natif à confisquer, et l'écraser priverait un champ de saisie
   * de sa lettre.
   *
   * NI L'UN NI L'AUTRE DANS UNE SAISIE (lot P0 d'interface, A27) : le prédicat
   * partagé (`dansUnChamp`, src/champs.ts) les écarte ici aussi. Sans lui, Espace
   * était CONFISQUÉE par le `preventDefault` du pan — impossible de taper une
   * espace dans le champ hexadécimal, un champ numérique, un menu déroulant — et
   * un `r` tapé dans un renommage armait la rotation au prochain clic. Le revers
   * est fermé ailleurs : une saisie restée focalisée pendant qu'on redessine
   * (le posé du canvas ne déplace pas le focus) est QUITTÉE par ce posé
   * (champs.ts, `suivreLeFocus`) — sinon « Espace + glisser » y écrirait une
   * espace et poserait un trait au lieu de panner.
   */
  let rotHeld = false
  window.addEventListener('keydown', (e) => {
    if (dansUnChamp(e)) return
    if (e.code === 'Space') {
      spaceHeld = true
      camera.stopGlide() // la touche de pan reprend la main
      e.preventDefault()
    } else if (e.code === 'KeyR' && !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey) {
      rotHeld = true
      camera.stopGlide() // la touche de rotation reprend la main, comme Espace
    }
  })
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') spaceHeld = false
    else if (e.code === 'KeyR') rotHeld = false
  })

  /**
   * TOUT posé de pointeur tue la glisse d'inertie — canvas, panneau Calques,
   * sidebar, popovers, second doigt. En phase de CAPTURE sur `window`, comme la
   * fermeture de salve de flèches de main.ts : elle précède tous les autres
   * écouteurs, y compris ceux qui arrêtent la propagation, si bien qu'aucune
   * interaction ne peut commencer pendant que la caméra file encore. La main
   * reprend TOUJOURS la main. Coût : deux affectations par posé, rien par frame.
   */
  window.addEventListener('pointerdown', () => camera.stopGlide(), true)

  let panPointer = -1
  let lastPX = 0
  let lastPY = 0

  // --- vitesse du pan, pour l'inertie du lâcher (tranche 4.11) ---
  // Dérivée en px ÉCRAN/ms — l'unité des deltas de `panDirect`, jamais du monde
  // (leçon n°50). Lissée par EMA : un seul échantillon est du bruit (un
  // `pointermove` peut valoir 1 px en 2 ms, soit un « lancer » à 0,5 px/ms).
  const VEL_TAU_MS = 40
  /** Au-delà, le dernier mouvement est trop vieux pour être un lancer : la main
   * s'était posée avant de lever. C'est ce qui distingue le lâcher POSÉ du
   * lâcher lancé, et ce qui rend un tap (aucun mouvement) inerte par nature. */
  const VEL_STALE_MS = 90
  let velX = 0
  let velY = 0
  let velT = 0

  /** Armement au DÉBUT d'un pan : sans remise à zéro, la vitesse d'un geste
   * précédent lancerait la glisse d'un lâcher lent (l'EMA n'a pas de mémoire de
   * gestes, seulement d'échantillons). */
  const armerVitesse = (): void => {
    velX = 0
    velY = 0
    velT = performance.now()
  }

  /** Un échantillon de pan : EXACTEMENT les deltas passés à `panDirect`.
   * Coût : un `exp` et six opérations par `pointermove` de PAN — jamais sur le
   * chemin du trait, qui ne passe pas par ici. L'A/B « identique au bit » de la
   * tranche décrit donc l'ÉTAT rendu, pas le travail : chaque mouvement de pan
   * paie désormais cette dérivée (des dizaines de ns), et c'est mesurable au
   * profileur même quand aucun pixel ne bouge. */
  const echantillonner = (dx: number, dy: number): void => {
    const now = performance.now()
    const dt = now - velT
    // Deux bornes DIFFÉRENTES, et c'est voulu : le poids se borne à 100 ms (une
    // frame perdue ne doit ni écraser l'EMA ni la laisser intacte), le diviseur
    // garde le dt RÉEL (plancher 1 ms) — le borner ferait passer un mouvement
    // lent arrivé en retard pour un lancer.
    const w = 1 - Math.exp(-(dt < 1 ? 1 : dt > 100 ? 100 : dt) / VEL_TAU_MS)
    const div = dt < 1 ? 1 : dt
    velX += (dx / div - velX) * w
    velY += (dy / div - velY) * w
    velT = now
  }

  /** Lâcher d'un pan : la caméra continue si le dernier mouvement est FRAIS.
   * `pointercancel` n'appelle jamais ceci — un geste avorté ne lance rien. */
  const lacherPan = (): void => {
    if (performance.now() - velT > VEL_STALE_MS) return
    camera.startGlide(velX, velY)
  }

  // --- deux doigts tactiles = pan + pincement 1:1 ; tap bref 2/3 doigts =
  // undo/redo (façon Procreate) ---
  const touches = new Map<number, { x: number; y: number }>()
  let tapMax = 0
  let tapStart = 0
  let tapMoved = false
  /**
   * CETTE MAIN PEUT-ELLE ENCORE DEVENIR UN TAP ? — armée au PREMIER contact,
   * désarmée si le deuxième abandonne le geste D'UN AUTRE POINTEUR.
   *
   * ═══ LES DEUX DÉFAUTS QU'ELLE FERME (mesurés, huit variantes) ═══
   *
   * ⚠️ La première écriture de ce commentaire annonçait UNE fermeture alors
   * qu'elle n'en tenait que la moitié : la garde adverse a trouvé la 8ᵉ
   * variante — **la DEUXIÈME paume** détruisait encore un trait. La prose
   * porte donc les deux, et le banc a un cas pour chacun (A et H).
   *
   * **Premier défaut.** Une paume brève et immobile posée pendant un tracé au
   * STYLET coûtait DEUX traits : celui qu'on traçait (abandon voulu) ET LE
   * PRÉCÉDENT, annulé sans qu'on l'ait demandé. Quatre maillons :
   *
   *  1. le 2ᵉ contact appelle `hooks.abandonGeste()` — le tracé est jeté, et
   *     `gestureActive()` devient FAUX ;
   *  2. au relâché, le tap était dispatché sous `!hooks.gestureActive()` ;
   *  3. cette garde-là est PRÉCISÉMENT celle qui devait empêcher un tap pendant
   *     un geste — et le maillon 1 venait de la désarmer ;
   *  4. le tap passait → `undo()` → le trait d'avant disparaissait.
   *
   * **Second défaut**, celui de la DEUXIÈME paume : après le premier abandon,
   * `gesturePointer` vaut −1 et le stylet, pourtant toujours sur la vitre, ne
   * possède plus rien. Le premier doigt de la paume suivante démarre un tracé,
   * devient porteur, appartient à `touches` — et le drapeau se ré-armait.
   * Mesuré : `[0,1,2,3]` après la paume 1, `[0,1,2]` après la paume 2. C'est
   * `hooks.styletPose()` qui répond à celui-là, et lui seul le pouvait : la
   * PRÉSENCE du stylet survit à l'effacement de sa PROPRIÉTÉ.
   *
   * ═══ LE PIÈGE, ET POURQUOI LA GARDE A DEUX TERMES ═══
   *
   * « Le geste était-il actif au CONTACT ? » ne suffit PAS, et la mesure l'a dit
   * avant que je le croie : **le premier doigt d'un tap à deux doigts DESSINE**
   * (il n'y a aucune réjection de paume dans l'ingestion). Au deuxième contact,
   * `gestureActive()` est donc VRAI même pour un tap parfaitement ordinaire, et
   * une garde qui s'arrêterait là tuerait le geste d'annulation lui-même —
   * mesuré : le tap à deux doigts cessait d'annuler.
   *
   * La question juste est donc : **le geste abandonné appartient-il à CETTE
   * MAIN ?** Si oui (le premier doigt), la main ne s'est interrompue qu'elle-même
   * et elle a le droit de taper. Si non (un stylet, une souris), elle vient de
   * détruire le travail de quelqu'un d'autre et elle ne peut pas en plus
   * l'annuler. C'est `hooks.porteurDuGeste()` contre `touches`.
   *
   * Un porteur à −1 — un geste SANS propriétaire, l'état pathologique que
   * `c044a14` a fermé — n'est dans aucune main : le tap meurt. C'est le bon côté
   * du doute.
   *
   * ═══ POURQUOI « POSSIBLE » ET NON « A AVORTÉ » ═══
   *
   * La polarité met le défaut de sûreté du bon côté : si une séquence démarrait
   * à `touches.size === 2` sans passer par l'armement — ce que faisait un doigt
   * fantôme avant que le `blur` ne purge la `Map` (O13) —, « a avorté »
   * garderait la valeur de la main précédente ; « possible », lui, ne tape pas.
   * Ne rien faire est récupérable ; annuler ne l'est pas.
   *
   * ═══ SES QUATRE SORTIES (leçon n°49) ═══
   *
   *  - **armement** : `touches.size === 1` au posé, avec `tapMax`/`tapStart`/
   *    `tapMoved` — elle vit et meurt avec eux, elle n'a pas de cycle à elle ;
   *  - **désarmement** : `touches.size === 2` au posé, si un stylet est posé OU
   *    si le geste abandonné est étranger à la main ;
   *  - **fin de séquence** : dernier doigt levé (`release`), INCONDITIONNELLE ;
   *  - **`blur`** : l'onglet part ; elle tombe, et la `Map` des contacts est
   *    purgée avec elle depuis O13.
   *
   * Elle couvre les QUATRE actions de tap d'un coup (annuler, rétablir, vider,
   * plein écran) parce qu'elle garde le DISPATCH et non l'une d'elles : le tap à
   * TROIS doigts avait exactement le même défaut, par la même chaîne — le
   * corriger d'un seul côté aurait été la leçon n°105 rejouée.
   */
  let tapPossible = false

  /**
   * PINCH-TWIST (T24) : torsion accumulée depuis le posé des deux doigts, latch
   * d'armement, et l'angle du canevas à l'instant de l'armement. Trois champs
   * pour un seul geste, parce que la zone morte exige de mémoriser ce qu'on a
   * ignoré avant de commencer à l'appliquer.
   */
  const TWIST_ZONE_MORTE = (8 * Math.PI) / 180
  let twistBrut = 0
  let twistArme = false
  let twistBase = 0
  /** Sortie du twist : posé d'un deuxième doigt, lever, annulation, `blur`. */
  const twistOublier = (): void => {
    twistBrut = 0
    twistArme = false
  }

  /**
   * ═══ SCRUB À TROIS DOIGTS = VIDER LE CALQUE (tranche 4.15) ═══
   *
   * CE QUE DIT LA SOURCE, et c'est un geste MULTI-TOUCH, pas un geste de tracé :
   * « **Three-Finger Scrub** (va-et-vient latéral) = vider le calque (Clear) »
   * (`docs/procreate-handbook/interface-gestures.md:87`, repris au glossaire des
   * gestes composés `actions.md:218` — « Scrub (3 doigts) » — et à la rangée
   * *Layer content* `actions.md:214`). Le comparatif (§1.1) le chiffre pareil :
   * « Scrub 3 doigts = vider le calque | `nav.ts` ne mesure que `tapMax` |
   * détection de va-et-vient ».
   *
   * CE QUE ÇA ÉCARTE GRATUITEMENT : le faux positif redouté — « hachurer vite
   * EST un frottement » — n'existe pas ici. On ne hachure pas à trois doigts, et
   * un trait en cours est de toute façon déjà mort quand le troisième arrive
   * (`hooks.abandonGeste()` part au DEUXIÈME doigt, plus bas). Le détecteur vit
   * donc dans la navigation, jamais dans la chaîne d'ingestion.
   *
   * CE QUI RESTE À ÉCARTER, et ce sont les vrais voisins :
   * - le **tap à 3 doigts = redo** : il exige `!tapMoved` et < 350 ms. Un scrub
   *   lève `tapMoved` dès son premier vrai déplacement (ci-dessous) — sans ça,
   *   un frottement bref aurait vidé le calque PUIS rétabli ;
   * - un **pincement** : la mesure porte sur le CENTROÏDE, que des doigts qui
   *   s'écartent ne déplacent pas ;
   * - un **cercle** : et celui-là m'a eu. J'avais écrit qu'un mouvement
   *   circulaire « ne produit jamais de demi-tour franc » — c'est FAUX, et le
   *   banc l'a montré en vidant le calque : projeté sur un axe FIXE, un cercle
   *   est exactement une sinusoïde, donc un va-et-vient parfait. Une projection
   *   ne peut pas distinguer les deux, par construction : elle jette justement
   *   ce qui les sépare. D'où la mesure de DÉRIVE LATÉRALE ci-dessous — un vrai
   *   frottement revient sur ses pas, un cercle s'écarte d'un rayon entier ;
   * - un **appui qui tremble** : chaque passe doit valoir `SCRUB_PASSE_PX`.
   *
   * SÛRETÉ : trois demi-tours d'au moins 40 px, tous dans la même seconde, à
   * trois doigts simultanés, hors de tout geste en cours — et l'effet est UN pas
   * d'undo annoncé par un toast. Un faux positif est censé être impossible ; il
   * resterait réparable d'un ⌘Z, et l'utilisateur saurait de quoi.
   */
  /** Amplitude minimale d'une passe, en px ÉCRAN — c'est la main qu'on mesure,
   * pas le document (un seuil en px monde vaudrait mille fois plus au dézoom). */
  const SCRUB_PASSE_PX = 40
  /** Retour exigé pour déclarer un demi-tour : hystérésis, pour qu'un tremblement
   * au sommet d'une passe n'en compte pas trois. */
  const SCRUB_RETOUR_PX = 12
  /** Demi-tours exigés — → ← → ←. Deux suffiraient à décrire un va-et-vient ;
   * trois est le cran de SÛRETÉ, et c'est le seul chiffre de cette tranche qui
   * demande un avis à la main (cf. docs/tests-tablette.md). */
  const SCRUB_DEMI_TOURS = 3
  /** Au-delà, le va-et-vient n'est plus un FROTTEMENT : le compteur repart de
   * zéro sans rien déclencher. */
  const SCRUB_FENETRE_MS = 1000
  /**
   * Dérive LATÉRALE tolérée sur une passe, en fraction de son amplitude — le
   * seul critère qui sépare un frottement d'un cercle (cf. l'encadré).
   *
   * Un cercle donne exactement 1,0 : sa demi-passe couvre 2r le long de l'axe ET
   * 2r en travers. Un frottement humain reste sous 0,2 (la main revient sur ses
   * pas). 0,35 laisse donc largement passer un frottement en arc — 42 px de
   * travers sur une passe de 120 — tout en rejetant un cercle par un facteur
   * trois.
   */
  const SCRUB_DERIVE_RATIO = 0.35

  /** Axe du va-et-vient (unitaire), figé sur la première passe ; `scrubDir` à 0
   * = pas encore de direction, donc rien à compter. */
  let scrubAxeX = 0
  let scrubAxeY = 0
  let scrubDir = 0
  /** Abscisse du centroïde le long de l'axe, et les deux bornes de la passe
   * courante (départ, extrême atteint). */
  let scrubS = 0
  let scrubDebut = 0
  let scrubExtreme = 0
  /** Ordonnée PERPENDICULAIRE à l'axe, et son enveloppe sur la passe courante :
   * c'est elle qui dit si la main revient sur ses pas ou décrit une boucle. */
  let scrubW = 0
  let scrubWMin = 0
  let scrubWMax = 0
  let scrubTours = 0
  let scrubDernierTour = 0
  /** Dernier centroïde, en px écran. */
  let scrubCX = 0
  let scrubCY = 0
  /** UN geste = UN effet (même règle que « un clic = un trait effacé »,
   * leçon n°19) : continuer à frotter ne re-vide pas. Ne retombe qu'au lever du
   * DERNIER doigt, pour qu'un troisième doigt qui vacille ne rouvre pas le
   * droit de vider. */
  let scrubFait = false
  /** Diagnostic de SESSION (jamais remis à zéro par un geste, comme l'angle max
   * de la 4.13) : la plus grande dérive relative vue sur un demi-tour candidat,
   * le nombre de demi-tours retenus, et le nombre refusés par la dérive. Lu par
   * `__encre.scrub()` — c'est l'instrument du réglage à la main. */
  let scrubDeriveVue = 0
  let scrubDeriveRefus = 0
  let scrubToursVus = 0

  /**
   * Point de sortie du centroïde, RÉUTILISÉ d'un appel à l'autre — même contrat
   * que le point de sortie de `stabilize.ts` : on lit `.x`/`.y` tout de suite,
   * on ne STOCKE jamais la référence. Il est lu une fois par `pointermove` de la
   * phase à trois doigts, soit jusqu'à ~240 fois par seconde : un objet neuf par
   * appel serait autant d'allocations sur un chemin d'entrée.
   */
  const centro = { x: 0, y: 0 }

  /** Centroïde des contacts courants. Le centroïde et non un doigt : c'est la
   * MAIN qui frotte, et il est insensible au pincement par construction. */
  const centroide = (): { x: number; y: number } => {
    let sx = 0
    let sy = 0
    for (const t of touches.values()) {
      sx += t.x
      sy += t.y
    }
    const n = touches.size || 1
    centro.x = sx / n
    centro.y = sy / n
    return centro
  }

  /** Arme la détection sur la pose courante : appelé quand le TROISIÈME doigt
   * arrive, et à chaque fois qu'on y revient. */
  const scrubArmer = (): void => {
    const c = centroide()
    scrubCX = c.x
    scrubCY = c.y
    scrubAxeX = 0
    scrubAxeY = 0
    scrubDir = 0
    scrubS = 0
    scrubDebut = 0
    scrubExtreme = 0
    scrubW = 0
    scrubWMin = 0
    scrubWMax = 0
    scrubTours = 0
    scrubDernierTour = 0
  }

  /** Sortie complète, `scrubFait` compris — au lever du dernier doigt et au
   * `blur` (leçon n°71 : un état de geste a une sortie qui ne dépend pas du
   * retour du pointeur). */
  const scrubOublier = (): void => {
    scrubArmer()
    scrubFait = false
  }

  /** Un échantillon de frottement : avance la détection d'un pas, et déclenche
   * le vidage si le compte y est. Ne rend rien — le seul effet observable est
   * l'appel au hook, et le diagnostic ci-dessous. */
  const scrubEchantillon = (cx: number, cy: number): void => {
    const dx = cx - scrubCX
    const dy = cy - scrubCY
    scrubCX = cx
    scrubCY = cy
    const now = performance.now()
    if (scrubDir === 0) {
      // Première passe : l'axe se fige sur la direction du premier vrai
      // déplacement. Sous le pixel, c'est du bruit de contact — on attend.
      const n = Math.hypot(dx, dy)
      if (n < 1) return
      scrubAxeX = dx / n
      scrubAxeY = dy / n
      scrubDir = 1
      scrubS = 0
      scrubDebut = 0
      scrubExtreme = 0
      scrubW = 0
      scrubWMin = 0
      scrubWMax = 0
      scrubDernierTour = now
      return
    }
    // Fenêtre : un aller-retour qui traîne n'est pas un frottement. On repart de
    // la position courante SANS toucher à l'axe — la main n'a pas changé d'idée,
    // elle a été trop lente.
    if (scrubTours > 0 && now - scrubDernierTour > SCRUB_FENETRE_MS) {
      scrubTours = 0
      scrubDebut = scrubS
      scrubExtreme = scrubS
      scrubWMin = scrubW
      scrubWMax = scrubW
    }
    scrubS += dx * scrubAxeX + dy * scrubAxeY
    // Perpendiculaire de l'axe : (−axeY, axeX).
    scrubW += dx * -scrubAxeY + dy * scrubAxeX
    if (scrubW < scrubWMin) scrubWMin = scrubW
    if (scrubW > scrubWMax) scrubWMax = scrubW
    let demiTour = false
    if (scrubDir > 0) {
      if (scrubS > scrubExtreme) scrubExtreme = scrubS
      demiTour = scrubExtreme - scrubDebut >= SCRUB_PASSE_PX && scrubS <= scrubExtreme - SCRUB_RETOUR_PX
    } else {
      if (scrubS < scrubExtreme) scrubExtreme = scrubS
      demiTour = scrubDebut - scrubExtreme >= SCRUB_PASSE_PX && scrubS >= scrubExtreme + SCRUB_RETOUR_PX
    }
    if (!demiTour) return
    /**
     * LA PASSE ÉTAIT-ELLE RECTILIGNE ? C'est ici, et pas dans le critère axial,
     * que se joue la différence entre frotter et tourner. Si la main s'est
     * écartée de l'axe de plus de `SCRUB_DERIVE_RATIO` fois l'amplitude qu'elle
     * vient de parcourir, ce n'est pas un va-et-vient : on ne compte pas ce
     * demi-tour, ET on désarme complètement (compteur à zéro, axe à re-figer au
     * prochain mouvement). Sur un cercle, ce désarmement retombe à chaque
     * quart de tour et le compteur ne monte jamais.
     */
    const ampl = Math.abs(scrubExtreme - scrubDebut)
    const ratio = ampl > 0 ? (scrubWMax - scrubWMin) / ampl : 0
    // DIAGNOSTIC (`__encre.scrub()`) : le ratio de dérive de CHAQUE demi-tour
    // candidat, retenu au maximum sur la session. C'est le seul chiffre qui
    // permette de régler ce seuil sur une VRAIE main — sans lui, « ça ne se
    // déclenche pas » resterait indécidable entre le geste, la main et le
    // seuil (leçon n°64). Un maximum et non un journal : une valeur lisible,
    // pas une ligne par mouvement.
    if (ratio > scrubDeriveVue) scrubDeriveVue = ratio
    if (ratio > SCRUB_DERIVE_RATIO) {
      scrubDeriveRefus++
      scrubDir = 0
      scrubTours = 0
      return
    }
    scrubTours++
    scrubToursVus++
    scrubDir = -scrubDir
    scrubDebut = scrubExtreme
    scrubExtreme = scrubS
    scrubWMin = scrubW
    scrubWMax = scrubW
    scrubDernierTour = now
    if (scrubTours < SCRUB_DEMI_TOURS || scrubFait) return
    /**
     * Le verrou de geste (un lasso, un déplacement, une transformation au stylet
     * pendant que la main pose trois doigts) n'est PAS ici : il est dans le
     * hook, avec le toast qui l'annonce — même forme que `shellHooks.onUndo`,
     * qui refuse et le DIT. Un refus muet serait le pire silence possible sur le
     * geste le plus indiscernable du projet.
     *
     * Conséquence assumée : le latch tombe même quand le hook refuse, donc un
     * geste refusé ne se rattrape pas tout seul si la main continue de frotter.
     * C'est exactement ce que le message demande — terminer, puis refaire le
     * geste — et c'est plus sûr qu'un vidage qui surviendrait à retardement au
     * milieu d'un frottement déjà commencé.
     */
    scrubFait = true
    hooks.scrubClear()
  }

  /**
   * ═══ ROTATION DU CANEVAS : `R` + glisser (T24) ═══
   *
   * Miroir d'Espace + glisser, et il en partage la structure ligne pour ligne :
   * un latch de touche, un porteur de pointeur, une capture, les mêmes filets de
   * sortie. Ce qui change est la GRANDEUR mesurée — un angle autour d'une ancre
   * au lieu d'une translation — et le fait que la caméra ne glisse jamais après
   * un lâcher de rotation : on ne « lance » pas un canevas.
   *
   * ANCRE = le curseur AU POSÉ, gardée en MONDE. C'est le point qui doit rester
   * immobile à l'écran pendant tout le geste (`Camera.setAngleAround` pose
   * l'algèbre), et c'est ce qui rend la rotation utile quand on travaille dans
   * un coin : le détail sous la pointe ne s'échappe pas.
   */
  const CRAN_15 = Math.PI / 12
  /** SNAP aux quarts de tour : le seul accrochage ALLUMÉ par défaut du projet,
   * et il l'est parce qu'un canevas « presque droit » est une gêne permanente
   * alors qu'un trait presque aligné ne l'est pas. Entrée à ±3°, SORTIE à ±5° :
   * l'hystérésis est ce qui empêche de vibrer sur le seuil (même forme que
   * l'aimant 15° de la T19, mêmes deux nombres distincts). */
  const SNAP_90_ENTREE = (3 * Math.PI) / 180
  const SNAP_90_SORTIE = (5 * Math.PI) / 180
  let rotPointer = -1
  /** Ancre : point ÉCRAN du posé, et le point MONDE qui s'y trouvait. */
  let rotAncreSX = 0
  let rotAncreSY = 0
  let rotAncreWX = 0
  let rotAncreWY = 0
  /** Angle du canevas au posé. */
  let rotAngle0 = 0
  /**
   * Direction du bras ancre→curseur au mouvement PRÉCÉDENT, et le total tourné
   * depuis l'armement. Deux champs et non un, parce qu'`atan2` saute de 2π en
   * traversant ±π : une différence prise sur l'angle ABSOLU du bras ferait
   * basculer le canevas d'un tour entier au passage, et le compteur affiché
   * annoncerait −350° pour un dixième de tour. On accumule donc des DELTAS
   * ramenés dans (−π, π], ce qui rend le total continu et le geste sans couture.
   *
   * `NaN` = bras pas encore armé (le curseur est encore sur l'ancre).
   */
  let rotBrasPrec = NaN
  let rotTotal = 0
  /**
   * Longueur de bras exigée pour qu'une direction existe, en px ÉCRAN. Au posé
   * le curseur EST l'ancre : `atan2(0, 0)` ne veut rien dire, et à 2 px un
   * tremblement d'un pixel fait sauter l'angle de 30°. On attend donc un bras,
   * puis on prend SA direction comme origine — si bien que le canevas ne bouge
   * pas d'un degré tant que la main n'a pas dit dans quel sens elle part.
   * Même famille que `DRAG_EPS_PX` : sous le seuil, le geste n'existe pas.
   */
  const ROT_BRAS_MIN_PX = 12
  /** Latch du snap 90° (état transitoire du GESTE) : il naît au posé, meurt à
   * chaque sortie du geste, et n'existe pas entre deux gestes. Sans lui,
   * l'hystérésis n'aurait rien à quoi se raccrocher — un seuil unique ferait
   * vibrer le canevas dès qu'on longe un multiple de 90°. */
  let rotColle = false

  /**
   * LE BOUTON QUI PREND LE CANEVAS — le principal, ET le BOUT GOMME du stylet
   * (`estBoutGomme`, P0 n°4). Depuis que main.ts laisse passer le bout gomme
   * pour gommer, Espace ou `R` tenus + bout gomme doivent naviguer comme la
   * pointe — sans ce terme, `capturesPointer` le laissait filer vers la gomme
   * et le document était entamé là où la main demandait un pan.
   * Lu au POSÉ seulement : la suite du geste se suit par `pointerId`.
   */
  const principal = (e: PointerEvent) => e.button === 0 || estBoutGomme(e)

  const isMouseRot = (e: PointerEvent) =>
    (e.pointerType === 'mouse' || e.pointerType === 'pen') &&
    principal(e) &&
    rotHeld &&
    // Espace PRIME sur `R` quand les deux sont tenus : le pan est le geste que
    // la main de Reda connaît depuis l'étape 2, et une combinaison ambiguë doit
    // rendre le comportement ANCIEN, jamais le nouveau.
    !spaceHeld

  /** Les quatre quarts de tour, en représentants CANONIQUES. Ce tableau est la
   * réponse à un piège précis : `k · π/2` pour `k = 4` vaut 2π, dont le cosinus
   * ne fait PAS 1 au bit — un canevas accroché « droit » après un tour complet
   * ne serait donc pas bit-identique à un canevas jamais tourné. On accroche à
   * la valeur canonique, et l'écart visuel de ce repli vaut 2,4e−16 rad. */
  const QUARTS = [0, Math.PI / 2, Math.PI, -Math.PI / 2]

  /** L'angle demandé par la pose courante, crans et snap compris. Fonction du
   * seul état du geste ; elle ne mute que le latch d'hystérésis. */
  const angleVoulu = (shift: boolean): number => {
    const brut = rotAngle0 + rotTotal
    // ⇧ prime sur le snap 90° : demander des crans de 15°, c'est demander un
    // angle CHOISI, pas le plus proche quart de tour (convention 3E).
    if (shift) {
      rotColle = false
      return Math.round(brut / CRAN_15) * CRAN_15
    }
    const k = Math.round(brut / (Math.PI / 2))
    const cible = QUARTS[((k % 4) + 4) % 4]!
    // L'écart se mesure sur `k · π/2` (le quart de tour ATTEINT, pas son
    // représentant) : sans ça, un canevas à 361° serait jugé à 361° du zéro
    // canonique et n'accrocherait jamais.
    const ecart = Math.abs(brut - k * (Math.PI / 2))
    if (rotColle) {
      if (ecart <= SNAP_90_SORTIE) return cible
      rotColle = false
      return brut
    }
    if (ecart <= SNAP_90_ENTREE) {
      rotColle = true
      return cible
    }
    return brut
  }

  const isMousePan = (e: PointerEvent) =>
    (e.pointerType === 'mouse' || e.pointerType === 'pen') &&
    (e.button === 1 || (principal(e) && spaceHeld))

  surface.addEventListener('pointerdown', (e) => {
    // AVANT le pan : `isMouseRot` exige déjà `!spaceHeld`, donc les deux branches
    // sont exclusives — l'ordre ne fait que rendre l'exclusivité lisible.
    if (isMouseRot(e)) {
      rotPointer = e.pointerId
      rotAncreSX = e.clientX
      rotAncreSY = e.clientY
      const [wx, wy] = camera.screenToWorld(e.clientX, e.clientY)
      rotAncreWX = wx
      rotAncreWY = wy
      rotAngle0 = camera.angle
      rotBrasPrec = NaN // pas encore de bras : le curseur EST l'ancre (cf. le move)
      rotTotal = 0
      rotColle = false
      try {
        surface.setPointerCapture(e.pointerId)
      } catch {
        // pointeur déjà relâché (stylet sorti de proximité, événement synthétique)
      }
      e.preventDefault()
      return
    }
    if (isMousePan(e)) {
      panPointer = e.pointerId
      lastPX = e.clientX
      lastPY = e.clientY
      armerVitesse()
      try {
        surface.setPointerCapture(e.pointerId)
      } catch {
        // pointeur déjà relâché (stylet sorti de proximité, événement synthétique)
      }
      e.preventDefault()
      return
    }
    if (e.pointerType === 'touch') {
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (touches.size === 1) {
        tapMax = 1
        tapStart = performance.now()
        tapMoved = false
        tapPossible = true
      }
      if (touches.size > tapMax) tapMax = touches.size
      if (touches.size === 2) {
        // LU AVANT L'APPEL, et c'est tout le correctif : `abandonGeste` remet
        // `gestureActive()` à faux, donc après lui la question n'a plus de
        // réponse. `touches` contient déjà les DEUX contacts (le `set` est plus
        // haut), donc un geste porté par l'un d'eux est bien « de cette main ».
        // DEUX TERMES, et aucun ne couvre l'autre :
        //  - `styletPose()` — un stylet est SUR LA VITRE : cette main est une
        //    paume, même si le stylet ne possède plus rien (8ᵉ variante) ;
        //  - `porteurDuGeste()` — le geste abandonné appartient à un pointeur
        //    qui n'est pas de cette main, y compris s'il vient d'être relâché
        //    (un geste orphelin n'est dans aucune main).
        if (hooks.styletPose() || (hooks.gestureActive() && !touches.has(hooks.porteurDuGeste()))) {
          tapPossible = false
        }
        hooks.abandonGeste()
        armerVitesse() // le pan à deux doigts commence ici
        twistOublier() // et la torsion aussi : une zone morte par geste
      }
      // Le TROISIÈME doigt arme le frottement sur la pose courante (4.15) —
      // c'est la MONTÉE vers trois. La DESCENTE (un quatrième doigt qui se
      // lève) ré-arme de son côté, dans `release` : le va-et-vient se compte
      // toujours sur une main posée, jamais à cheval sur un changement du
      // nombre de contacts, où le centroïde saute d'un coup.
      // Le scrub est désarmable depuis les préférences (T5). `scrubActif` est
      // une variable de module, lue comme l'était la constante implicite d'avant
      // : le geste éteint ne coûte donc pas une frame de plus qu'avant, il coûte
      // une comparaison de moins (l'armement n'a plus lieu).
      if (scrubActif && touches.size === 3) scrubArmer()
    }
  })

  surface.addEventListener('pointermove', (e) => {
    if (e.pointerId === rotPointer) {
      const bras = Math.atan2(e.clientY - rotAncreSY, e.clientX - rotAncreSX)
      if (Number.isNaN(rotBrasPrec)) {
        // Armement : il faut un bras assez long pour qu'une direction ait un
        // sens. Tant qu'il ne l'est pas, RIEN — pas même un `dirty`.
        if (Math.hypot(e.clientX - rotAncreSX, e.clientY - rotAncreSY) < ROT_BRAS_MIN_PX) return
        rotBrasPrec = bras
        return
      }
      // Delta ramené dans (−π, π] : c'est lui qui rend le total continu à la
      // traversée de ±π (cf. `rotBrasPrec`).
      let d = bras - rotBrasPrec
      if (d > Math.PI) d -= 2 * Math.PI
      else if (d < -Math.PI) d += 2 * Math.PI
      rotBrasPrec = bras
      rotTotal += d
      camera.setAngleAround(angleVoulu(e.shiftKey), rotAncreSX, rotAncreSY, rotAncreWX, rotAncreWY)
      hooks.onCanvasRotate(true, e.clientX, e.clientY)
      return
    }
    if (e.pointerId === panPointer) {
      const dx = lastPX - e.clientX
      const dy = lastPY - e.clientY
      camera.panDirect(dx, dy)
      echantillonner(dx, dy)
      lastPX = e.clientX
      lastPY = e.clientY
      return
    }
    if (e.pointerType === 'touch' && touches.has(e.pointerId) && touches.size === 2) {
      let ox = 0
      let oy = 0
      for (const [id, t] of touches) {
        if (id !== e.pointerId) {
          ox = t.x
          oy = t.y
        }
      }
      const prev = touches.get(e.pointerId)!
      const pcx = (prev.x + ox) / 2
      const pcy = (prev.y + oy) / 2
      const pd = Math.hypot(prev.x - ox, prev.y - oy)
      const ncx = (e.clientX + ox) / 2
      const ncy = (e.clientY + oy) / 2
      const nd = Math.hypot(e.clientX - ox, e.clientY - oy)
      if (Math.abs(pcx - ncx) + Math.abs(pcy - ncy) > 1.5 || Math.abs(nd - pd) > 3) tapMoved = true
      const dx = pcx - ncx
      const dy = pcy - ncy
      camera.panDirect(dx, dy)
      // Vitesse du CENTROÏDE seul : un pincement pur (doigts qui s'écartent,
      // centre immobile) ne lance donc aucune glisse, alors qu'il lève bien
      // `tapMoved`.
      echantillonner(dx, dy)
      if (pd > 30 && nd > 30) camera.zoomAtDirect(ncx, ncy, nd / pd)
      /**
       * PINCH-TWIST (T24) — un `atan2` de plus, les deux contacts étant déjà là.
       *
       * ⚠️ **INJOUABLE SUR LA MACHINE DU JUGE, donc NON MESURÉ** : macOS envoie
       * des `wheel` pour un trackpad, jamais des `pointer` tactiles ; cette
       * branche ne s'exécute que sur un VRAI écran tactile. Versé à
       * `docs/tests-tablette.md` comme le scrub de la 4.15.
       *
       * ZONE MORTE avant tout effet, et elle n'est pas un confort : sans elle,
       * un pan à deux doigts ferait dériver l'angle de quelques degrés à chaque
       * geste, puisque deux doigts humains ne restent jamais parfaitement
       * parallèles. On ACCUMULE donc la torsion brute, et on ne touche à la
       * caméra qu'une fois le seuil franchi — après quoi on retranche le seuil
       * pour que la rotation démarre à zéro et non par un saut.
       */
      const twist = Math.atan2(e.clientY - oy, e.clientX - ox) - Math.atan2(prev.y - oy, prev.x - ox)
      let dt = twist
      if (dt > Math.PI) dt -= 2 * Math.PI
      else if (dt < -Math.PI) dt += 2 * Math.PI
      if (pd > 30 && nd > 30) {
        twistBrut += dt
        if (!twistArme && Math.abs(twistBrut) > TWIST_ZONE_MORTE) {
          twistArme = true
          twistBrut = Math.sign(twistBrut) * (Math.abs(twistBrut) - TWIST_ZONE_MORTE)
          twistBase = camera.angle
        }
        if (twistArme) {
          const [awx, awy] = camera.screenToWorld(ncx, ncy)
          camera.setAngleAround(twistBase + twistBrut, ncx, ncy, awx, awy)
          hooks.onCanvasRotate(true, ncx, ncy)
        }
      }
      prev.x = e.clientX
      prev.y = e.clientY
      return
    }
    /**
     * TROIS doigts : le frottement (4.15). C'est la seule chose que trois
     * contacts fassent — la caméra, elle, ne bouge pas (la branche ci-dessus
     * exige exactement deux doigts, et c'était déjà le cas avant cette tranche).
     *
     * ⚠️ EFFET DE BORD DÉCLARÉ ET MESURÉ : ce branchement REND À JOUR les
     * positions du `touches` pendant la phase à trois doigts, ce que personne ne
     * faisait. Un passage 3 → 2 repartait donc des positions du POSÉ, et le
     * premier mouvement à deux doigts sautait de toute la distance parcourue à
     * trois — **204 px mesurés pour un mouvement demandé de 4 px**, contre 4 px
     * exactement depuis ce diff (champ témoin, banc 15). C'est une conséquence
     * directe du sujet (il me faut le centroïde courant), pas un « tant qu'on y
     * est » ; mais ça ferme un défaut de pan qui n'était pas le mien, et ça se
     * dit plutôt que ça ne se découvre.
     */
    if (e.pointerType === 'touch' && touches.has(e.pointerId) && touches.size === 3) {
      const t = touches.get(e.pointerId)!
      t.x = e.clientX
      t.y = e.clientY
      const c = centroide()
      // `tapMoved` AVANT toute autre conséquence : un frottement n'est pas un
      // tap, et sans cette ligne un scrub bref aurait vidé le calque puis
      // déclenché le REDO du tap à trois doigts au relâché.
      if (Math.abs(c.x - scrubCX) + Math.abs(c.y - scrubCY) > 1.5) tapMoved = true
      scrubEchantillon(c.x, c.y)
    }
  })

  /** Sortie de la rotation, commune aux quatre chemins (relâché, annulation,
   * relâché hors canvas, onglet quitté). Idempotente, et elle ne LANCE rien :
   * on ne donne pas d'inertie à un canevas qu'on redresse. */
  const finRotation = (): void => {
    if (rotPointer === -1) return
    rotPointer = -1
    rotBrasPrec = NaN
    rotColle = false
    hooks.onCanvasRotate(false, 0, 0)
  }

  const release = (e: PointerEvent): void => {
    if (e.pointerId === rotPointer) finRotation()
    if (e.pointerId === panPointer) {
      panPointer = -1
      if (e.type === 'pointerup') lacherPan()
    }
    // Sortie du frottement au lever du DERNIER doigt — y compris quand le geste
    // n'a jamais atteint trois contacts (`scrubOublier` est idempotent) et quand
    // il se termine par une ANNULATION système, que le `release` couvre aussi.
    if (touches.has(e.pointerId) && touches.size === 1) scrubOublier()
    // La torsion meurt dès qu'on n'a plus deux doigts : la reprendre avec un
    // couple de contacts différent repartirait d'une base fausse, et un twist
    // armé qui survit à un lever est un état sans sortie.
    if (touches.has(e.pointerId) && touches.size <= 2 && twistArme) hooks.onCanvasRotate(false, 0, 0)
    if (touches.has(e.pointerId) && touches.size <= 2) twistOublier()
    const retire = touches.delete(e.pointerId)
    // DESCENTE 4 → 3 : la moitié symétrique de l'armement du posé, et elle
    // manquait. Le centroïde d'une main SAUTE quand un contact disparaît (un
    // tiers de la distance au doigt levé) : sans ré-armement, le premier
    // échantillon d'après lirait ce saut comme un déplacement de la main, et il
    // pouvait à lui seul compter un faux demi-tour. On repart donc de la
    // nouvelle pose — après le `delete`, pour que le centroïde soit celui des
    // trois doigts qui RESTENT et non des quatre.
    if (retire && touches.size === 3) scrubArmer()
    if (retire && touches.size === 0 && tapMax >= 2) {
      // Glisse au lever du DERNIER doigt seulement : tant qu'il en reste un
      // posé, la main est encore sur le canvas et rien ne doit filer sous elle.
      // `tapMoved` sépare proprement les deux issues d'un geste à deux doigts —
      // il a bougé (glisse possible) ou non (tap undo/redo ci-dessous).
      if (tapMoved && e.type === 'pointerup') lacherPan()
      const dt = performance.now() - tapStart
      // Undo/redo VERROUILLÉS pendant un geste. Ce `pointerup` s'exécute AVANT
      // celui de main.ts (la navigation est installée en premier) : un geste en
      // cours n'y est pas encore retombé, et dépiler sous lui détruirait des
      // ops au lâcher (le geste pousse la sienne après coup).
      /**
       * DISPATCH DU TAP (T5) — configurable, et au MÊME COÛT qu'avant.
       *
       * Ce qui était `dt < 350` est une variable de module (liaison ESM vive) ;
       * ce qui était `tapMax === 2 ? undo : redo` est un index dans un tampon
       * typé compilé à l'écriture des préférences. Aucune allocation, aucune
       * `Map`, aucun appel de résolution, aucune lecture de `localStorage` : une
       * comparaison de bornes, un accès indexé, deux comparaisons d'entiers.
       *
       * La borne est nécessaire et pas décorative : `tapMax` compte des contacts
       * réels et rien n'interdit à un trackpad d'en rendre plus que la table
       * n'a de cases. Au-delà, on ne fait rien — plutôt que de lire hors
       * tableau et de comparer `undefined`.
       */
      // `tapPossible` s'AJOUTE à la garde d'origine, elle ne la remplace pas : la
      // seconde répond à « un geste tourne-t-il ENCORE ? », la première à « cette
      // main a-t-elle tué le geste de quelqu'un d'autre ? ». Deux questions, deux
      // instants — et c'est le second instant qui manquait.
      if (!tapMoved && tapPossible && dt < seuilTapMs && !hooks.gestureActive() && tapMax < tapVers.length) {
        const action = tapVers[tapMax]
        if (action === G_ANNULER) hooks.undo()
        else if (action === G_RETABLIR) hooks.redo()
        else if (action === G_VIDER) hooks.scrubClear()
        else if (action === G_PLEIN_ECRAN) hooks.pleinEcran()
      }
      tapMax = 0
    }
    // FIN DE SÉQUENCE, INCONDITIONNELLE — et c'est ce que le commentaire des
    // quatre sorties annonçait déjà. Elle était dans le `if` ci-dessus, donc une
    // séquence à UN SEUL doigt (qui n'atteint jamais `tapMax >= 2`) laissait le
    // drapeau armé en sortant. Sans conséquence mesurable — le posé suivant
    // ré-arme, le `blur` désarme —, mais une sortie qui dépend du nombre de
    // doigts n'est pas la sortie décrite (garde adverse, constat parqué n°3).
    if (retire && touches.size === 0) tapPossible = false
  }
  surface.addEventListener('pointerup', release)
  surface.addEventListener('pointercancel', release)

  /**
   * FILET DE SORTIE du pan (leçon n°49 : un état de geste se démonte sur CHAQUE
   * sortie, pas seulement la nominale). `release` n'est posé que sur la surface,
   * ce qui suppose que le relâché y revienne — vrai tant que la capture tient.
   * Deux fuites RÉELLES, les mêmes que celles du filet de geste de main.ts :
   * `setPointerCapture` peut échouer (stylet sorti de proximité, événement
   * synthétique — le `catch` du posé), et le relâché tombe alors là où est le
   * pointeur, hors du canvas ; et un changement d'onglet en plein pan ne nous
   * rend jamais la main. `panPointer` resterait armé, donc CHAQUE `pointermove`
   * panoramiquerait pour le reste de la session, sans indicateur ni sortie.
   *
   * Filtré par SON pointeur : le relâché d'un doigt étranger (un bouton tapé de
   * l'autre main pendant le pan) ne termine rien — même règle que le porteur de
   * geste de main.ts, et que le filet de la sidebar. Aucune propagation arrêtée,
   * aucun `preventDefault` : ce filet ne fait que démonter son propre état.
   * Le `blur`, lui, éteint INCONDITIONNELLEMENT (aucun événement de pointeur
   * n'arrivera plus, il n'y a personne à filtrer).
   */
  const oublierPan = (e: PointerEvent): void => {
    /**
     * LE CONTACT FANTÔME (ColorDrop T6a, garde) : un doigt entre dans `touches`
     * au posé sur la surface, mais son relâché peut partir AILLEURS — un autre
     * élément a pris sa capture (le pot de peinture « Continuer à remplir » la
     * donne à la pastille), ou la capture a échoué. `release` n'écoute que la
     * surface : le contact restait alors posé pour la session — le doigt suivant
     * comptait pour deux (pan au lieu du trait, taps à 2 doigts comptés 3). Ce
     * filet le rend par `release`, et SEULEMENT quand la surface ne l'a pas vu
     * (sinon `release` a déjà tourné : l'ordre surface → main est gardé).
     */
    if (touches.has(e.pointerId) && e.target !== surface) release(e)
    // La rotation partage ce filet pour la MÊME raison que le pan : la capture
    // peut échouer, et le relâché tombe alors hors du canvas. `finRotation` est
    // idempotente, donc le second passage (après `release`) est inerte.
    if (e.pointerId === rotPointer) finRotation()
    if (e.pointerId === panPointer) {
      panPointer = -1
      // Un pan relâché HORS canvas reste un pan relâché : il lance sa glisse
      // par le même chemin. `release` (surface) s'exécute avant ce filet
      // (window, phase de bouillonnement) et a déjà démonté `panPointer` quand
      // le relâché revient sur le canvas — le second passage est donc inerte,
      // jamais un second lancement.
      if (e.type === 'pointerup') lacherPan()
    }
  }
  window.addEventListener('pointerup', oublierPan)
  window.addEventListener('pointercancel', oublierPan)
  window.addEventListener('blur', () => {
    panPointer = -1
    // Quatrième sortie de la glisse (posé, molette, Espace, et ici) : un onglet
    // quitté ne rendra jamais la main, et une caméra qui filerait encore au
    // retour serait un mouvement que personne n'a demandé.
    camera.stopGlide()
    // TROISIÈME exemplaire du même latch : `spaceHeld` n'a de sortie que son
    // `keyup`, et un onglet quitté Espace TENU ne le rend jamais. Le drapeau
    // resterait vrai pour la session — et comme `isMousePan` le lit, le clic
    // gauche suivant PANORAMIQUERAIT au lieu de dessiner, sans indicateur ni
    // sortie. Rien à filtrer ici non plus : plus aucun événement clavier de
    // cette touche n'arrivera.
    spaceHeld = false
    // QUATRIÈME exemplaire du même latch (T24), et le raisonnement est celui
    // d'Espace mot pour mot : `R` tenu au moment où l'onglet part ne rend jamais
    // son `keyup`, le drapeau resterait vrai pour la session, et le clic gauche
    // suivant TOURNERAIT le canevas au lieu de dessiner. Le geste en cours se
    // démonte avec, par sa sortie commune.
    rotHeld = false
    finRotation()
    twistOublier()
    // LA TABLE DES CONTACTS, enfin (corpus O13, fuite consignée depuis la 4.15).
    // Un onglet quitté ne rendra jamais les `pointerup` des doigts posés : sans
    // cette purge, les deux contacts restés SUR LA VITRE continuaient de
    // panoramiquer après le blur — mesuré 120 px de caméra pour 120 px de doigts,
    // donc pilotés, pas un reliquat d'inertie. Après elle, plus rien ne les suit
    // (`pointermove` et `release` sont tous gardés par `touches.has`) et le
    // prochain `touchstart` repart de l'armement, à `touches.size === 1`.
    touches.clear()
    // Le compteur de doigts de la séquence part avec eux : il n'est lu que dans
    // la branche « dernier doigt levé », qu'aucun fantôme n'atteindra plus.
    tapMax = 0
    // Le tap se démonte ici aussi : sans lui, un `tapPossible` hérité d'une main
    // qui n'existe plus survivrait à la séquence. Il reste vrai qu'il ne dépend
    // pas de la `Map` pour sa sortie — les deux se démontent côte à côte.
    tapPossible = false
    // Le frottement se démonte ici aussi (4.15). Il ne peut pas se déclencher
    // tout seul — il faut trois contacts ET un va-et-vient — mais un compteur de
    // demi-tours laissé à 2 par un onglet quitté ferait déclencher le PROCHAIN
    // frottement un demi-tour trop tôt. Appelé APRÈS la purge : son `scrubArmer`
    // relit `touches`, et il doit repartir d'une main vide, pas des fantômes.
    scrubOublier()
  })

  /**
   * DÉPÔT DE FICHIER — LA PAGE NE DOIT JAMAIS PARTIR (corpus O28).
   *
   * Aucune cible du chemin du dépôt ne portait `dragover`/`drop` : un fichier
   * lâché sur le canvas rendait la main au NAVIGATEUR, qui l'ouvre à la place du
   * document. Perdre le canevas parce qu'on a raté la zone du panneau Partager
   * est le pire coût possible pour un geste manqué — d'où un filet sur `window`,
   * pour TOUS les types (une image, un `.exe`, un dossier : rien ne navigue).
   *
   * `dragover` DOIT être annulé, sinon Chrome ne livre même pas le `drop`. Et
   * ces deux écouteurs ne vivent que pendant un glisser système : aucun d'eux
   * n'est sur le chemin pointeur→pixel.
   */
  window.addEventListener('dragover', (e) => {
    e.preventDefault()
  })
  window.addEventListener('drop', (e) => {
    // LU AVANT notre propre `preventDefault` : le panneau Partager et le panneau
    // de texte ont leurs propres zones de dépôt, servies AVANT nous (cible puis
    // bulle). Si l'une a déjà pris le fichier, ce filet ne fait que le reste —
    // le router une seconde fois l'importerait deux fois.
    const servie = e.defaultPrevented
    e.preventDefault()
    if (servie) return
    const f = e.dataTransfer?.files?.[0]
    if (f === undefined) return
    // DES IMAGES (calque-image T5) : toutes celles du dépôt, une photo chacune, au
    // point de dépôt. Reconnues au type MIME ou, faute de type (certains dépôts du
    // Finder), à l'extension — le magasin refuse en le nommant ce qu'il ne sait
    // pas lire (HEIC dans Chrome).
    const images = Array.from(e.dataTransfer?.files ?? []).filter(estFichierImage)
    if (images.length > 0) {
      if (hooks.insererImages === undefined) {
        console.info(`[encre] nav : image déposée sans hook d'insertion câblé (${images[0]!.name})`)
        return
      }
      hooks.insererImages(images, e.clientX, e.clientY)
      return
    }
    // Un fichier de BROSSES (L2a) : AJOUTER des brosses ne remplace rien, il
    // s'importe donc d'où qu'il soit lâché — toile comprise, à l'inverse du
    // document, qu'on ne remplace pas sur un geste manqué.
    if (estFichierBrosses(f.name)) {
      if (hooks.importerBrosses === undefined) {
        console.info(`[encre] nav : fichier de brosses déposé sans hook d'import câblé (${f.name})`)
        return
      }
      hooks.importerBrosses(f)
      return
    }
    if (!f.name.toLowerCase().endsWith('.encre')) {
      // Silence à l'écran : ce module n'a pas de toast, et en inventer un ici
      // serait du DOM dans un fichier qui n'en fait pas.
      console.info(`[encre] nav : dépôt ignoré, ce n'est pas un .encre (${f.name})`)
      return
    }
    if (hooks.importerFichier === undefined) {
      console.info(`[encre] nav : .encre déposé sans hook d'import câblé (${f.name})`)
      return
    }
    hooks.importerFichier(f)
  })

  return {
    // Un doigt seul dessine ; à partir de deux doigts c'est de la navigation.
    // `R` tenu en fait autant : sans cette ligne, le posé tracerait un trait ET
    // tournerait le canevas sous lui.
    capturesPointer: (e) =>
      isMouseRot(e) || isMousePan(e) || (e.pointerType === 'touch' && touches.size >= 2),
    contacts: () => touches.size,
    suivreContact: (id, x, y) => {
      const t = touches.get(id)
      if (t === undefined) return
      t.x = x
      t.y = y
    },
    scrubDiag: () => ({
      deriveVue: +scrubDeriveVue.toFixed(3),
      deriveSeuil: SCRUB_DERIVE_RATIO,
      demiToursVus: scrubToursVus,
      refusesParDerive: scrubDeriveRefus,
      passePx: SCRUB_PASSE_PX,
      demiToursExiges: SCRUB_DEMI_TOURS,
      fenetreMs: SCRUB_FENETRE_MS,
    }),
  }
}
