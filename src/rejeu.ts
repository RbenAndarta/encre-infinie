import type { Camera } from './camera'
import type { LayerStack, RejeuMemo } from './layers'
import type { StrokeRec } from './types'
import { onPopoverChange, togglePopover } from './tools'
import { poserLectures } from './panneau-ui'

/**
 * VAGUE 10, TRANCHE 8 — LE REJEU VIDÉO WebM (docs/vague10-tranches.md §T8).
 *
 * LE PARTI PRIS, ET IL EST DÉMONTRÉ AU §3 MUR N°1 DU PLAN : on ne rejoue pas
 * l'historique, on rejoue le DOCUMENT. `history.ts` vit en mémoire seule, il est
 * vide au rechargement, ses ops ne portent aucune géométrie et rien, nulle part
 * dans ce projet, ne porte le TEMPS qu'un dessin a pris. `StrokeRec.id`, lui, est
 * l'ordre de création et il est persisté depuis toujours : c'est une chronologie
 * complète, sessions précédentes comprises. Le coût est O(N) — celui d'un
 * chargement de document, déjà mesuré aux bancs.
 *
 * Les quatre propriétés qui font tenir la tranche :
 *
 *  1. **Le document est INTOUCHABLE.** Le rejeu n'ajoute, ne retire, ne
 *     renumérote rien : il remplit un champ de chunks NEUF (`stack.rejeuDebut`)
 *     avec des traits qui existent déjà, pendant que les champs de travail
 *     attendent, intacts, à côté. `strokes[]`, l'historique, la persistance et
 *     les compteurs d'encre ne sont jamais écrits.
 *  2. **Mode MODAL sur le canvas VIVANT**, et pas un second moteur de rendu :
 *     un doublon de `LayerStack` coûterait ses render targets plein écran et
 *     surtout un SECOND chemin de composition, qui divergerait du vrai à la
 *     première tranche suivante (leçon n°27). La caméra, l'angle et le viewport
 *     sont sauvegardés et rendus au bit, sur le patron de `exporter.ts:589`.
 *  3. **Le budget de 8,33 ms n'a PAS à tenir ici**, et c'est écrit : personne ne
 *     dessine, l'entrée est gelée. Ce qui doit tenir, c'est que l'onglet ne
 *     GÈLE pas — la reconstruction avance donc par PALIERS budgétés en temps
 *     (le patron des cuissons de coulisse), une image capturée au plus tous les
 *     `1/FPS` de seconde.
 *  4. **Les refus arrivent AVANT les surprises** : document vide (prouvé sur
 *     `strokes[]` vivants et jamais sur un champ de chunks — leçon n°48),
 *     encodeur absent (nommé, navigateur cité), moteur `?legacy=1`, document
 *     au-dessus du plafond. Jamais un fichier vide.
 *
 * CE QUE LE REJEU N'EST PAS, et le panneau le DIT (question de gate n°14,
 * tranchée : divergences assumées) : ce n'est pas un enregistrement du passé,
 * c'est une reconstruction de la construction. Un trait déplacé apparaît à sa
 * place FINALE, un recoloré de sa couleur FINALE, un supprimé n'apparaît JAMAIS,
 * et les réglages de calque sont à leur état final.
 */

/** Images par seconde VISÉES. La cadence réelle ne peut que descendre : c'est
 * une borne haute de capture, jamais une cadence forcée — `MediaRecorder`
 * horodate au temps RÉEL, une image poussée trop tôt ne serait pas une image de
 * plus, ce serait la même deux fois. */
const FPS = 30

/** Durée VISÉE par défaut, en secondes — les 30 s de Procreate (question de
 * gate n°15). La durée est tenue par le TEMPS et non par un compte d'images :
 * l'avancement est `écoulé / durée`, si bien qu'une machine lente rend une
 * vidéo moins fluide, jamais une vidéo plus longue. */
const DUREE_DEFAUT = 30

/** Durée pendant laquelle l'image FINALE est tenue avant de couper. Sans elle,
 * la vidéo s'arrête sur le dernier trait à l'instant où il se pose — on ne voit
 * jamais le dessin fini, qui est pourtant ce qu'on voulait montrer. */
const QUEUE_MS = 1200

/** Budget de tessellation PAR PALIER. C'est la seule chose qui empêche l'onglet
 * de geler : un document dense demande des centaines de traits par image, et
 * les cuire d'un bloc rendrait la main plusieurs centaines de millisecondes plus
 * tard. Au-delà du budget, le palier s'arrête où il en est et la reprise se fait
 * à l'image suivante — le rejeu prend alors du retard sur sa durée visée, ce que
 * le bilan CHIFFRE (`retardMs`) plutôt que de le taire. */
const PALIER_MS = 12

/**
 * PLAFOND DE TRAITS, et son hypothèse.
 *
 * Le rejeu tient un SECOND champ de chunks, qui finit par contenir tout le
 * document : la mémoire GPU des traits est donc DOUBLÉE le temps du rejeu, sur
 * la machine plancher de 8 Go. 200 000 = deux fois la planche de banc la plus
 * lourde du projet (`?seed=100000`), ce qui laisse passer tout document réel et
 * arrête net le cas pathologique.
 *
 * ⚠️ C'est une ESTIMATION d'allocation, pas une mesure de pic — comme le
 * plafond de pixels de l'export, il est à rejuger avec Reda, sur sa machine.
 */
const PLAFOND_TRAITS = 200_000

/** Débit vidéo demandé à l'encodeur. `MediaRecorder` par défaut vise 2,5 Mb/s,
 * ce qui bave visiblement sur un trait fin à 1080p ; 12 Mb/s tient un plein
 * écran net. Le chiffre est DIT dans la ligne de lecture avec la taille de
 * fichier qu'il implique (leçon n°78). */
const DEBIT_BPS = 12_000_000

/** Marge de cadrage, en pixels d'écran — la vidéo ne commence pas sur le trait,
 * contrairement à un export « tout le dessin » qui, lui, cadre au pixel près. */
const MARGE_PX = 24

/**
 * Les types MIME essayés, du meilleur au plus universel. VP9 est plus net à
 * débit égal ; VP8 est le repli historique ; `video/webm` nu laisse le
 * navigateur choisir. Aucun n'est supposé : chacun passe par
 * `isTypeSupported`, et si aucun ne passe, le refus NOMME le navigateur.
 */
const MIMES = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']

export interface RejeuDemande {
  /** Durée VISÉE, en secondes. */
  dureeS: number
  /** Banc : rejouer et mesurer sans déclencher le téléchargement. */
  telecharger?: boolean
}

export interface RejeuBilan {
  ok: boolean
  /** Non nul = rien n'a été enregistré, et voici pourquoi, avec les chiffres. */
  refus: string | null
  /** Traits vivants que le rejeu a reconstruits. */
  traits: number
  /** Images réellement poussées à l'encodeur. */
  images: number
  /** Durée RÉELLE du rejeu, en ms (le temps mur, celui de la vidéo). */
  ms: number
  /** Retard accumulé sur la durée visée par le budget des paliers, en ms. */
  retardMs: number
  /** Plus grand écart entre deux images capturées, en ms — la mesure de « le
   * fil principal respire ». Il englobe TOUT : le palier, la composition, et le
   * rendu de Pixi. Les deux chiffres suivants le décomposent, parce qu'un écart
   * sans son attribution ne dit pas quoi corriger (leçon n°78). */
  ecartMaxMs: number
  /** Plus grand palier de reconstruction (tessellation + insertion), en ms.
   * C'est la seule part que ce module tient : elle est bornée par `PALIER_MS`. */
  palierMaxMs: number
  /** Plus grande frame de rejeu (palier + layout + compose), en ms. Le reste de
   * l'écart est le RENDU de la scène, qui n'appartient pas à cette tranche. */
  frameMaxMs: number
  /** Octets du WebM produit (0 tant que l'encodeur n'a pas rendu son blob). */
  octets: number
  type: string
  fichier: string | null
  /** Annulé par l'utilisateur (Échap, bouton, redimensionnement). */
  annule: boolean
}

/** Ce que le rejeu demande à `main.ts` — le moteur reste chez lui. */
export interface RejeuHote {
  camera: Camera
  stack: LayerStack
  /** Le canvas VIVANT : c'est lui qu'on filme, il n'y en a pas un second. */
  canvas: HTMLCanvasElement
  /**
   * La chronologie du DOCUMENT : les traits VIVANTS, dans l'ordre de création.
   * Prouvée sur `strokes[]` et jamais sur un champ de chunks (leçon n°48) —
   * « le document est vide » ne se lit pas sur une structure de rendu.
   */
  chronologie(): StrokeRec[]
  /** Bbox MONDE de l'encre visible, ou `null`. Le cadrage du rejeu (question de
   * gate n°13 : fixe sur l'étendue du dessin, façon Procreate). */
  etendue(): { x0: number; y0: number; x1: number; y1: number } | null
  /** Moteur chunké ? Le rejeu n'existe pas sans champ de chunks (`?legacy=1`). */
  moteurChunke(): boolean
  gesteActif(): boolean
  /** Surcouches d'outillage (lasso, boîte de sélection, curseur de gomme,
   * référence, guides, texte) : elles disent un état d'OUTIL, jamais le
   * document — jamais dans une vidéo. Le chemin exact de l'export. */
  surcouches(visibles: boolean): void
  teinteSelection(on: boolean): void
  /** Tuiles du champ lointain : cachées le temps du rejeu. Elles sont cuites
   * depuis `strokes[]` et non depuis les champs, donc elles afficheraient le
   * document ENTIER dès la première image. */
  tuiles(visibles: boolean): void
  /** Tessellation + insertion d'UN trait dans le champ (neuf) de son calque. */
  monter(s: StrokeRec): void
  /** Une frame complète tout de suite, après restauration. */
  repeindre(): void
  toast(msg: string): void
}

function nb(n: number): string {
  return Math.round(n).toLocaleString('fr-FR')
}

function mo(octets: number): string {
  return (octets / 1048576).toFixed(1).replace('.', ',') + ' Mo'
}

/** Le premier type WebM que CE navigateur sait encoder, ou `null`. */
function mimeDisponible(): string | null {
  if (typeof MediaRecorder === 'undefined') return null
  for (const m of MIMES) {
    if (MediaRecorder.isTypeSupported(m)) return m
  }
  return null
}

/** SABOTAGE de banc (leçon n°75, temps 1) : force le chemin « ce navigateur ne
 * sait pas encoder ». Sans témoin, un refus qu'on n'a jamais vu se produire ne
 * prouve rien. Rien dans l'interface ne l'arme. */
let sabotageEncodeur = false

export function rejeuSabotageEncodeur(v: boolean): void {
  sabotageEncodeur = v
}

export class Rejeu {
  private etat: 'inactif' | 'rejeu' | 'queue' = 'inactif'
  private traits: StrokeRec[] = []
  private curseur = 0
  private t0 = 0
  private dureeMs = 0
  private finQueueA = 0
  private derniereImageA = 0
  private images = 0
  private ecartMax = 0
  private palierMax = 0
  private frameMax = 0
  private retardMs = 0
  private telecharger = true

  private memo: RejeuMemo | null = null
  private pose: {
    x: number; y: number; zoom: number
    tx: number; ty: number; tzoom: number
    angle: number; viewW: number; viewH: number
    gvx: number; gvy: number; dirty: boolean
  } | null = null

  private flux: MediaStream | null = null
  private piste: CanvasCaptureMediaStreamTrack | null = null
  private enregistreur: MediaRecorder | null = null
  private morceaux: Blob[] = []
  private mime = ''

  /** Dernier bilan CLOS — c'est lui que le banc et le panneau lisent. */
  dernier: RejeuBilan | null = null

  constructor(
    private hote: RejeuHote,
    private voile: HTMLElement | null,
    private bandeau: HTMLElement | null,
    private texte: HTMLElement | null,
  ) {}

  actif(): boolean {
    return this.etat !== 'inactif'
  }

  /** Vue de l'état en cours, pour le banc et pour la ligne de lecture. */
  progres(): { actif: boolean; traits: number; total: number; images: number; pourcent: number } {
    return {
      actif: this.actif(),
      traits: this.curseur,
      total: this.traits.length,
      images: this.images,
      pourcent: this.traits.length === 0 ? 0 : Math.round((this.curseur / this.traits.length) * 100),
    }
  }

  /**
   * CE QUE LE REJEU PRODUIRAIT, sans rien toucher — la ligne de lecture du
   * panneau, refus compris, LU AVANT le clic et pas après (règle UX de Reda).
   */
  devis(dureeS: number): { refus: string | null; lecture: string; avertissements: string[]; lecturesUi: string[] } {
    const refus = this.refuser()
    if (refus !== null) return { refus, lecture: refus, avertissements: [], lecturesUi: [`⚠ ${this.refuserBref()?.court ?? 'Rejeu indisponible'}`] }
    const vivants = this.hote.chronologie()
    const w = Math.round(this.hote.canvas.width)
    const h = Math.round(this.hote.canvas.height)
    // LE POIDS EST UN PLAFOND, et il est dit comme tel : `videoBitsPerSecond`
    // est une borne haute que l'encodeur ne dépense que si l'image bouge. Un
    // rejeu passe l'essentiel de son temps sur une image quasi immobile, donc
    // le fichier réel tombe très en dessous (mesuré : 22 ko pour 3 s / 11
    // traits, 0,4 Mo pour 5 s / 8 000 traits). Annoncer ce plafond comme une
    // taille serait un chiffre faux, donc pire qu'absent (leçon n°78).
    const octets = (DEBIT_BPS / 8) * dureeS
    const lecture =
      `${nb(vivants.length)} traits rejoués en ${nb(dureeS)} s visées à ${FPS} im/s au plus — ` +
      `${nb(w)} × ${nb(h)} px (la fenêtre, telle qu'elle est), ${mo(octets)} au maximum ` +
      `(plafond de débit ${nb(DEBIT_BPS / 1e6)} Mb/s ; en pratique bien moins, l'image bouge peu). ` +
      `Le rejeu occupe l'écran : le dessin est gelé pendant ces ${nb(dureeS)} s.`
    const avertissements: string[] = []
    // Ce qui ne sera PAS dans l'image, compté et nommé AVANT le clic — jamais
    // une absence muette dans un fichier déjà écrit (doctrine de `noteCadre`).
    let verrouilles = 0
    for (const s of vivants) if (s.thicknessLocked) verrouilles++
    if (verrouilles > 0) {
      avertissements.push(
        `${nb(verrouilles)} trait${verrouilles > 1 ? 's' : ''} à épaisseur verrouillée ${verrouilles > 1 ? 'ne vivent' : 'ne vit'} pas dans le champ de chunks : ${verrouilles > 1 ? 'ils n’apparaîtront' : 'il n’apparaîtra'} pas dans la vidéo.`,
      )
    }
    // Les traits DOUX (moteur de brosses, D1) : même raison, même aveu. Les
    // APLATS (pot de peinture, et depuis le 15/11 les lettres du texte PLEIN) se
    // voient à l'écran et en PNG depuis T3, mais le rejeu ne les remonte pas
    // encore (`rejeuMonter`) : même aveu, compté à part — un aplat n'a pas de
    // brosse à interroger. Un aplat ne garde pas la trace de ce qui l'a posé :
    // la phrase nomme les DEUX origines plutôt que de parler d'« aplats » à
    // quelqu'un qui a tapé du texte.
    let doux = 0
    let aplats = 0
    // Les IMAGES (calque-image) : rendues à l'écran depuis T3, mais le rejeu ne
    // les remonte pas (il troque les champs, où vivent leurs mailles) — comptées
    // à part, jamais prises pour des aplats.
    let images = 0
    for (const s of vivants) {
      if (s.forme === 'aplat') aplats++
      else if (s.forme === 'image') images++
      else if (s.brush.couverture !== undefined) doux++
    }
    if (doux > 0) {
      avertissements.push(
        `${nb(doux)} trait${doux > 1 ? 's' : ''} doux (aérographe) ${doux > 1 ? 'ne vivent' : 'ne vit'} pas encore dans le champ de chunks : ${doux > 1 ? 'ils n’apparaîtront' : 'il n’apparaîtra'} pas dans la vidéo.`,
      )
    }
    if (images > 0) {
      avertissements.push(
        `${nb(images)} image${images > 1 ? 's' : ''} ${images > 1 ? 'ne sont' : 'n’est'} pas encore ${images > 1 ? 'rejouées' : 'rejouée'} : ${images > 1 ? 'elles n’apparaîtront' : 'elle n’apparaîtra'} pas dans la vidéo.`,
      )
    }
    if (aplats > 0) {
      avertissements.push(
        `${nb(aplats)} aplat${aplats > 1 ? 's' : ''} (remplissages ou lettres de texte plein) ${aplats > 1 ? 'ne sont' : 'n’est'} pas encore ${aplats > 1 ? 'rejoués' : 'rejoué'} : ${aplats > 1 ? 'ils n’apparaîtront' : 'il n’apparaîtra'} pas dans la vidéo.`,
      )
    }
    const lecturesUi = [`${nb(vivants.length)} traits · ${nb(dureeS)} s visées`, `${nb(w)} × ${nb(h)} px · ${FPS} i/s max`, `Poids maximum : ${mo(octets)}`, `Débit maximum : ${nb(DEBIT_BPS / 1e6)} Mb/s`, '⚠ Dessin gelé pendant le rejeu']
    if (verrouilles > 0) lecturesUi.push(`⚠ Épaisseur verrouillée : ${nb(verrouilles)} trait(s) absents`)
    if (doux > 0) lecturesUi.push(`⚠ Traits doux absents : ${nb(doux)}`)
    if (images > 0) lecturesUi.push(`⚠ Images absentes : ${nb(images)}`)
    if (aplats > 0) lecturesUi.push(`⚠ Aplats absents (remplissages, texte plein) : ${nb(aplats)}`)
    return { refus: null, lecture, avertissements, lecturesUi }
  }

  /** Les refus, dans l'ordre où ils coûtent le moins cher à découvrir. Chacun
   * nomme sa sortie : un refus qui ne dit pas ce qui EST possible est une porte
   * fermée sans poignée. */
  private refuser(): string | null {
    return this.refuserBref()?.long ?? null
  }

  /** Le même refus, avec sa ligne COURTE pour le panneau (cause · sortie) :
   * un seul jeu de conditions, deux longueurs de texte. */
  private refuserBref(): { long: string; court: string } | null {
    const r = (long: string, court: string): { long: string; court: string } => ({ long, court })
    if (this.actif()) return r('Un rejeu est déjà en cours.', 'Rejeu déjà en cours')
    if (!this.hote.moteurChunke()) {
      return r("Rejeu impossible en moteur de repli (?legacy=1) : il n'a pas de champ de chunks à reconstruire. Rechargez sans ?legacy=1.", 'Moteur de repli · rechargez sans ?legacy=1')
    }
    if (this.hote.gesteActif()) return r('Terminez le geste avant de lancer le rejeu.', 'Terminez le geste en cours')
    // LA VACUITÉ SE PROUVE SUR LE DOCUMENT (leçon n°48). Un champ de chunks vide
    // ne dit rien du contenu — il dit que la vue est ailleurs.
    const vivants = this.hote.chronologie()
    if (vivants.length === 0) {
      return r("Rien à rejouer : ce document n'a aucun trait. Dessinez d'abord.", 'Aucun trait à rejouer')
    }
    if (vivants.length > PLAFOND_TRAITS) {
      return r(
        `Rejeu refusé : ${nb(vivants.length)} traits vivants, le plafond est ${nb(PLAFOND_TRAITS)} — ` +
        `le rejeu tient un SECOND champ de chunks le temps de l'enregistrement, donc la mémoire des traits double.`,
        `Trop de traits · maximum ${nb(PLAFOND_TRAITS)}`,
      )
    }
    if (this.hote.etendue() === null) {
      return r('Rien à cadrer : aucune encre visible (tous les calques sont masqués ?).', 'Aucune encre visible')
    }
    if (sabotageEncodeur || mimeDisponible() === null) {
      const n = navigator.userAgent.includes('Firefox')
        ? 'Firefox'
        : navigator.userAgent.includes('Safari') && !navigator.userAgent.includes('Chrome')
          ? 'Safari'
          : 'ce navigateur'
      return r(`Rejeu impossible : ${n} n'encode pas le WebM (MediaRecorder). Chrome et Edge le font ; l'export PNG, lui, marche partout.`, `${n} n'encode pas la vidéo`)
    }
    return null
  }

  /**
   * LANCEMENT. Tout ce qui suit tient dans UNE tâche : la pose de rejeu n'est
   * donc jamais peinte à moitié posée, exactement comme pour l'export.
   */
  demarrer(d: RejeuDemande): RejeuBilan {
    const bilan = (refus: string | null): RejeuBilan => ({
      ok: refus === null,
      refus,
      traits: 0,
      images: 0,
      ms: 0,
      retardMs: 0,
      ecartMaxMs: 0,
      palierMaxMs: 0,
      frameMaxMs: 0,
      octets: 0,
      type: '',
      fichier: null,
      annule: false,
    })
    const refus = this.refuser()
    if (refus !== null) {
      this.hote.toast(refus)
      this.dernier = bilan(refus)
      return this.dernier
    }
    const mime = mimeDisponible()!
    const cam = this.hote.camera
    const etendue = this.hote.etendue()!

    // LES DOUZE CHAMPS DE LA CAMÉRA, comme l'export (`exporter.ts:473`) : ne
    // restaurer que la pose RENDUE laisserait le lissage repartir vers
    // l'ancienne cible, et la vue « glisserait » toute seule après le rejeu.
    this.pose = {
      x: cam.x, y: cam.y, zoom: cam.zoom,
      tx: cam.tx, ty: cam.ty, tzoom: cam.tzoom,
      angle: cam.angle, viewW: cam.viewW, viewH: cam.viewH,
      gvx: cam.gvx, gvy: cam.gvy, dirty: cam.dirty,
    }

    this.traits = this.hote.chronologie()
    this.curseur = 0
    this.images = 0
    this.ecartMax = 0
    this.palierMax = 0
    this.frameMax = 0
    this.retardMs = 0
    this.dureeMs = Math.max(1, d.dureeS) * 1000
    this.telecharger = d.telecharger !== false
    this.mime = mime
    this.morceaux = []

    this.hote.surcouches(false)
    this.hote.teinteSelection(false)
    this.hote.tuiles(false)

    // CADRAGE FIXE sur l'étendue du dessin (question de gate n°13). Angle 0 : la
    // rotation du canevas tourne la PROJECTION, pas le monde — une vidéo du
    // document se regarde dans les axes du document, sinon le dessin arrive
    // penché et les coins sont du vide.
    cam.setAngle(0)
    cam.fitTo(etendue.x0, etendue.y0, etendue.x1, etendue.y1, MARGE_PX)
    // Pose ÉPINGLÉE (leçon n°57) : `fitTo` n'écrit que les CIBLES, et le lissage
    // ne tournera pas — le ticker de rejeu n'appelle pas `camera.update`.
    cam.x = cam.tx
    cam.y = cam.ty
    cam.zoom = cam.tzoom
    cam.gvx = 0
    cam.gvy = 0
    cam.dirty = true

    // Le troc : champs de travail mis de côté, champs neufs (vides) en place.
    this.memo = this.hote.stack.rejeuDebut()
    // Les tuiles sont cachées : rien ne doit croire la vue « dense » et éteindre
    // les chunks qu'on est en train de remplir.
    this.hote.stack.setFarHidden(false)

    try {
      const flux = this.hote.canvas.captureStream(0)
      const piste = flux.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack | undefined
      if (piste === undefined) throw new Error('aucune piste vidéo sur le flux du canvas')
      this.flux = flux
      this.piste = piste
      const rec = new MediaRecorder(flux, { mimeType: mime, videoBitsPerSecond: DEBIT_BPS })
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) this.morceaux.push(ev.data)
      }
      rec.onstop = () => this.encoder()
      this.enregistreur = rec
      rec.start()
    } catch (err) {
      // Une allocation refusée, un flux impossible : ça s'annonce comme un refus
      // chiffré, ça ne meurt pas dans la console pendant qu'on attend un fichier.
      this.terminer(true)
      const m = `Rejeu impossible : ${err instanceof Error ? err.message : String(err)}`
      this.hote.toast(m)
      this.dernier = bilan(m)
      return this.dernier
    }

    this.etat = 'rejeu'
    this.t0 = performance.now()
    this.derniereImageA = this.t0
    if (this.voile !== null) this.voile.style.display = 'block'
    if (this.bandeau !== null) this.bandeau.style.display = 'flex'
    this.majBandeau()
    // Le hub se referme : il cacherait la moitié de ce qu'on est en train de
    // filmer, et le geste qui vient de lancer le rejeu l'a rendu inutile.
    togglePopover(null, false)
    return bilan(null)
  }

  /**
   * UN PALIER, appelé en tête de ticker — la boucle ordinaire (visibilité,
   * montage, recuisson, tuiles, vignettes) est SUSPENDUE pendant ce temps :
   * elle remplirait le champ neuf d'un coup, puisque `field.has()` y est faux
   * pour tous les traits.
   */
  pas(): void {
    if (this.etat === 'inactif') return
    const now = performance.now()
    if (this.etat === 'rejeu') {
      // AVANCEMENT PILOTÉ PAR LE TEMPS, et pas par un compte d'images : une
      // machine qui rend lentement capture MOINS D'IMAGES sur la même durée,
      // au lieu d'étaler le dessin sur une vidéo plus longue. La durée visée ne
      // cède que dans un seul cas, chiffré juste en dessous — quand la
      // reconstruction elle-même ne tient pas dans son budget de palier.
      const vise = Math.min(
        this.traits.length,
        Math.floor((this.traits.length * (now - this.t0 - this.retardMs)) / this.dureeMs),
      )
      const fin = now + PALIER_MS
      while (this.curseur < vise) {
        this.hote.monter(this.traits[this.curseur]!)
        this.curseur++
        // Le budget est relu TOUS LES HUIT TRAITS : un `performance.now()` par
        // trait coûterait plus cher que la tessellation d'un trait court sur un
        // document léger, et le palier n'a pas besoin d'être précis au trait.
        if ((this.curseur & 7) === 0 && performance.now() >= fin) break
      }
      if (this.curseur >= this.traits.length) {
        this.etat = 'queue'
        this.finQueueA = now + QUEUE_MS
      } else if (this.curseur < vise) {
        /**
         * LE PALIER N'A PAS TENU LA CADENCE. On ne SAUTE pas les traits en
         * retard — la vidéo perdrait de l'encre —, on décale l'horloge du
         * travail non fait et on le DIT.
         *
         * Le décalage est le temps que ces traits-là valaient au barème du
         * rejeu (`traits restants × durée / total`), et surtout PAS le
         * dépassement du budget : celui-ci ne mesure que la dernière
         * milliseconde, si bien que le retard sortait à 0,0 pendant que le
         * rejeu prenait une seconde de retard réelle (mesuré à `?seed=8000`).
         * Un chiffre affiché faux est invérifiable, donc pire qu'absent
         * (leçon n°78). Avec ce calcul l'identité est vérifiable au banc :
         * durée réelle ≈ durée visée + queue + retard.
         */
        this.retardMs += ((vise - this.curseur) * this.dureeMs) / this.traits.length
      }
      const palier = performance.now() - now
      if (palier > this.palierMax) this.palierMax = palier
    } else if (now >= this.finQueueA) {
      this.terminer(false)
      return
    }
    this.majBandeau()
    this.hote.stack.layout(this.hote.camera)
    this.hote.stack.compose(this.hote.camera)
    const frame = performance.now() - now
    if (frame > this.frameMax) this.frameMax = frame
  }

  /**
   * LA CAPTURE, en toute fin de frame — APRÈS le rendu de Pixi (priorité
   * `UTILITY`, sous celle du renderer). `requestFrame()` prélève le canvas TEL
   * QU'IL EST : l'appeler avant le rendu prélèverait l'image précédente, et
   * c'est le genre de décalage d'une frame qui ne se voit sur aucune sonde et
   * qui décale toute la vidéo.
   */
  capturerImage(): void {
    if (this.etat === 'inactif' || this.piste === null) return
    const now = performance.now()
    // Cadence BORNÉE : `MediaRecorder` horodate au temps réel, deux images
    // poussées dans la même milliseconde ne font pas une vidéo plus fluide.
    if (this.images > 0 && now - this.derniereImageA < 1000 / FPS - 1) return
    const ecart = now - this.derniereImageA
    if (this.images > 0 && ecart > this.ecartMax) this.ecartMax = ecart
    this.derniereImageA = now
    this.images++
    this.piste.requestFrame()
  }

  /** Sortie de l'utilisateur (bouton, Échap) ou d'un état extérieur qui rendrait
   * la restauration fausse (redimensionnement). Sans objet si rien ne tourne. */
  interrompre(raison?: string): void {
    if (this.etat === 'inactif') return
    this.terminer(true)
    if (raison !== undefined) this.hote.toast(raison)
  }

  /**
   * LA RESTAURATION — synchrone, complète, et dans l'ordre inverse. « TOUT :
   * une sortie qui oublie un champ est un état transitoire qui survit à son
   * geste » (leçon n°71). Elle ne dépend d'aucune promesse : ni de la fin de
   * l'encodage, ni du succès de quoi que ce soit.
   */
  private terminer(annule: boolean): void {
    const cam = this.hote.camera
    const ms = this.t0 === 0 ? 0 : performance.now() - this.t0
    this.etat = 'inactif'
    if (this.memo !== null) {
      this.hote.stack.rejeuFin(this.memo)
      this.memo = null
    }
    if (this.pose !== null) {
      const p = this.pose
      cam.setViewport(p.viewW, p.viewH)
      cam.setAngle(p.angle)
      cam.x = p.x
      cam.y = p.y
      cam.zoom = p.zoom
      cam.tx = p.tx
      cam.ty = p.ty
      cam.tzoom = p.tzoom
      cam.gvx = p.gvx
      cam.gvy = p.gvy
      cam.dirty = p.dirty
      this.pose = null
    }
    this.hote.tuiles(true)
    this.hote.teinteSelection(true)
    this.hote.surcouches(true)
    if (this.voile !== null) this.voile.style.display = 'none'
    if (this.bandeau !== null) this.bandeau.style.display = 'none'
    this.hote.repeindre()

    this.dernier = {
      ok: !annule,
      refus: null,
      traits: this.curseur,
      images: this.images,
      ms: +ms.toFixed(1),
      retardMs: +this.retardMs.toFixed(1),
      ecartMaxMs: +this.ecartMax.toFixed(1),
      palierMaxMs: +this.palierMax.toFixed(1),
      frameMaxMs: +this.frameMax.toFixed(1),
      octets: 0,
      type: this.mime,
      fichier: null,
      annule,
    }
    // L'encodeur s'arrête APRÈS la restauration : son `onstop` est asynchrone et
    // ne touche plus rien du moteur — c'est la même séparation que l'export
    // (capture synchrone, encodage après). Un rejeu ANNULÉ jette son flux : une
    // vidéo tronquée sans qu'on l'ait demandé serait un fichier qui ment.
    const rec = this.enregistreur
    this.enregistreur = null
    try {
      if (rec !== null && rec.state !== 'inactive') {
        if (annule) {
          rec.onstop = null
          rec.ondataavailable = null
          this.morceaux = []
          rec.stop()
        } else {
          rec.stop()
        }
      }
    } catch {
      // `stop()` est le SEUL appel non gardé qui suive le point de restauration :
      // s'il jetait, la libération des pistes et la voix ci-dessous seraient
      // sautées et une piste de capture fuirait en silence. La conséquence est
      // bornée (le moteur est déjà rendu, `etat` est déjà `inactif`) et il n'y a
      // plus rien à réparer — on avale, pour que la suite ait lieu quoi qu'il
      // arrive. Relevé par la garde adverse, pas par un symptôme.
    }
    this.piste = null
    for (const t of this.flux?.getTracks() ?? []) t.stop()
    this.flux = null
    if (annule) this.hote.toast('Rejeu annulé — rien n’a été enregistré.')
  }

  /** Assemblage et téléchargement, après restauration : plus rien du moteur
   * n'est en jeu ici. */
  private encoder(): void {
    const bilan = this.dernier
    const blob = new Blob(this.morceaux, { type: this.mime })
    this.morceaux = []
    if (bilan !== null) {
      bilan.octets = blob.size
      bilan.type = blob.type
    }
    if (blob.size === 0) {
      // JAMAIS DE FICHIER VIDE : un WebM de 0 octet est indiscernable d'un
      // enregistrement réussi tant qu'on ne l'ouvre pas.
      this.hote.toast("L'encodeur n'a rien produit — aucun fichier écrit.")
      return
    }
    const j = new Date()
    const jour = `${j.getFullYear()}-${String(j.getMonth() + 1).padStart(2, '0')}-${String(j.getDate()).padStart(2, '0')}`
    const fichier = `encre-rejeu-${jour}.webm`
    if (bilan !== null) bilan.fichier = fichier
    if (!this.telecharger) {
      this.hote.toast(`Rejeu enregistré (banc) — ${nb(bilan?.images ?? 0)} images, ${mo(blob.size)}`)
      return
    }
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = fichier
    a.click()
    // Révocation DIFFÉRÉE : révoquer dans la foulée du `click()` coupe le
    // téléchargement sur les navigateurs qui lisent l'URL après coup.
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
    this.hote.toast(`${fichier} — ${nb(bilan?.images ?? 0)} images, ${mo(blob.size)}`)
  }

  /** L'INDICATEUR (règle UX de Reda : tout état a un indicateur ET une sortie).
   * Une écriture DOM par frame de rejeu — on est en mode modal, hors budget, et
   * une progression qui n'avance qu'au dixième de seconde laisse croire que
   * l'onglet est bloqué. */
  private majBandeau(): void {
    if (this.texte === null) return
    const p = this.progres()
    this.texte.textContent =
      this.etat === 'queue'
        ? `Rejeu — 100 % (${nb(p.total)} traits) · enregistrement en cours`
        : `Rejeu — ${p.pourcent} % (${nb(p.traits)} / ${nb(p.total)} traits)`
  }
}

// ------------------------------------------------------------------- panneau

/** Les durées visées proposées. 30 s = le défaut Procreate (question de gate
 * n°15) ; 5 s existe pour les documents courts et pour le banc, où attendre
 * trente secondes n'apporte rien. */
const DUREES = [5, 10, 30, 60]

export function installRejeu(hote: RejeuHote): Rejeu {
  const el = <T extends HTMLElement>(id: string): T | null => {
    const e = document.getElementById(id)
    // Un contrôle absent se SIGNALE : muet, il donnerait un panneau à moitié
    // vivant, et personne ne saurait lequel manque.
    if (e === null) console.warn(`[encre] Rejeu : contrôle « ${id} » absent du DOM`)
    return e as T | null
  }
  const dureeEl = el<HTMLSelectElement>('rej-duree')
  const lectureEl = el<HTMLElement>('rej-lecture')
  const goEl = el<HTMLButtonElement>('rej-go')
  const voile = el<HTMLElement>('rejeu-voile')
  const bandeau = el<HTMLElement>('rejeu-bandeau')
  const texte = el<HTMLElement>('rejeu-texte')
  const stopEl = el<HTMLButtonElement>('rejeu-stop')

  const rejeu = new Rejeu(hote, voile, bandeau, texte)

  if (dureeEl !== null && dureeEl.options.length === 0) {
    for (const s of DUREES) {
      const o = document.createElement('option')
      o.value = String(s)
      o.textContent = `${s} s`
      dureeEl.appendChild(o)
    }
    dureeEl.value = String(DUREE_DEFAUT)
  }

  const duree = (): number => {
    const v = Number(dureeEl?.value)
    return Number.isFinite(v) && v > 0 ? v : DUREE_DEFAUT
  }

  function majLecture(): void {
    if (lectureEl === null) return
    const d = rejeu.devis(duree())
    poserLectures(lectureEl, d.lecturesUi)
    const details = document.getElementById('rej-details')
    if (details !== null) details.textContent = [d.lecture, ...d.avertissements].join('\n')
    lectureEl.classList.toggle('refus', d.refus !== null)
  }

  dureeEl?.addEventListener('change', majLecture)
  goEl?.addEventListener('click', () => {
    rejeu.demarrer({ dureeS: duree() })
    majLecture()
  })
  // Le VOILE gèle l'entrée : le canvas ne reçoit plus rien (il n'est pas un
  // ancêtre du voile, donc aucun `pointerdown` de dessin ne remonte jusqu'à
  // lui), et la molette de `nav.ts` sort sur son test `e.target !== surface`.
  // `passive: false` sur `wheel` et `touchstart` : sans lui, `preventDefault`
  // est ignoré et la page défile sous le rejeu.
  if (voile !== null) {
    for (const t of ['pointerdown', 'pointermove', 'pointerup'] as const) {
      voile.addEventListener(t, (ev) => {
        ev.preventDefault()
        ev.stopPropagation()
      })
    }
    for (const t of ['wheel', 'touchstart', 'touchmove'] as const) {
      voile.addEventListener(
        t,
        (ev) => {
          ev.preventDefault()
          ev.stopPropagation()
        },
        { passive: false },
      )
    }
  }
  // LA SORTIE, sur le bandeau lui-même. Échap en est une seconde, câblée dans
  // `main.ts` avec le reste du clavier — deux chemins, un seul `interrompre`.
  stopEl?.addEventListener('pointerdown', (ev) => {
    ev.stopPropagation()
    ev.preventDefault()
    rejeu.interrompre()
  })
  // Le panneau rouvre dans un document qui a bougé : encre ajoutée, calque
  // masqué, fenêtre redimensionnée. Sans ce signal il rouvrirait sur des
  // chiffres périmés — et un chiffre périmé, ici, c'est un refus qui ne vient
  // pas (même raison que le panneau d'export).
  onPopoverChange(() => {
    if (document.getElementById('actions')?.classList.contains('ouvert') === true) majLecture()
  })
  majLecture()
  return rejeu
}
