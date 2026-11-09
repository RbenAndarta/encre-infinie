import { Container, Sprite, Texture } from 'pixi.js'
import { poserValeur } from './panneau-ui'

/**
 * VAGUE 7, TRANCHE 9 — IMAGE DE RÉFÉRENCE (docs/vague7-tranches.md, mur n°5).
 *
 * Le mur n°5 pose la question franchement : où vivent les pixels dans un moteur
 * vectoriel ? Réponse : **nulle part**. Un `StrokeRec` est fait de points, d'une
 * brosse et d'une couleur ; un `ChunkField` par calque ne connaît que des chunks
 * vectoriels. Accueillir un vrai calque-image toucherait au moins SIX
 * sous-systèmes — composition, persistance, cuisson des tuiles, vignettes,
 * export, transformation de sélection — soit trois à quatre tranches.
 *
 * D'où le périmètre, tranché par le plan et appliqué ici à la lettre : **une
 * image affichée POUR DÉCALQUER, hors calques, hors tuiles, hors export.**
 * Elle délivre la valeur réelle — dessiner par-dessus une photo — pour une
 * fraction du coût, et surtout **elle ne ment sur rien, parce qu'elle ne
 * prétend pas faire partie du document.**
 *
 * ─────────── CE QUI REND LES TROIS « HORS » VRAIS PAR CONSTRUCTION ───────────
 *
 *  • hors CALQUES : le sprite est un enfant direct du `stage`, jamais d'un
 *    `sc.root` de calque. `LayerStack.compose` ne compose que ses scènes ; sous
 *    l'encre, il rend l'image seulement comme FOND de l'accumulateur (sinon
 *    celui-ci, opaque, la recouvrirait — constat A22), jamais en capture.
 *  • hors TUILES : le champ lointain cuit `strokes[]`. L'image n'y est pas.
 *  • hors EXPORT : le sprite rejoint les SURCOUCHES, que la capture éteint déjà
 *    (le cadre de sélection, le lasso, la lame). Le mécanisme est celui de la
 *    7.1, prouvé, et non un second.
 *
 * Le vectoriel n'a même pas besoin de ce mécanisme : SVG et PDF écrivent
 * `strokes[]` trait par trait, une image ne peut pas s'y glisser.
 *
 * ──────────────── DIVERGENCE ASSUMÉE AVEC LA « REFERENCE » DE PROCREATE ──────
 *
 * Chez Procreate, la Reference est une FENÊTRE FLOTTANTE : un petit panneau qui
 * montre une image pendant qu'on peint à côté. C'est un viseur, pas un calque à
 * décalquer. La nôtre vit DANS LE MONDE : elle se pose sur le canvas, elle
 * zoome et panne avec le dessin, et on trace par-dessus.
 *
 * Le choix vient de notre géométrie, pas d'une préférence : sur un canvas
 * INFINI, « à côté » n'existe pas — il n'y a pas de bord contre lequel poser une
 * fenêtre, et l'échelle de la référence n'aurait aucun rapport avec celle du
 * trait. Une image ancrée au monde est la seule qui garde son alignement quand
 * on zoome sur un détail pour le décalquer.
 *
 * ────────────────────── LA PERSISTANCE : SESSION SEULEMENT ───────────────────
 *
 * La référence ne survit pas à la fermeture, et c'est cohérent plutôt
 * qu'économique. La persister demanderait de mettre plusieurs mégaoctets de
 * pixels dans la base du document — que la duplication de la Galerie recopie
 * enregistrement par enregistrement, et que le `.encre` devrait porter. On
 * ferait donc entrer dans le document une chose dont tout le périmètre dit
 * qu'elle n'en fait PAS partie. Le coût est nommé au dossier, l'utilisateur
 * réimporte son image.
 */

/** Côté maximal, en pixels de texture. Au-delà, l'image est redimensionnée à
 * l'import et on le DIT. 2 048² en RGBA pèse 16 Mo de VRAM ; une photo moderne
 * de 50 Mpx en pèserait 200, sur une machine plancher de 8 Go — c'est un mur
 * mémoire avant d'être une lenteur, et il vaut mieux le prévenir que le subir. */
const COTE_MAX = 2048

export interface RefRect {
  x0: number
  y0: number
  x1: number
  y1: number
}

export interface ReferenceHote {
  /** Le conteneur du sprite, à placer dans la scène par l'appelant (qui seul
   * sait ce qu'est « sous l'encre » dans son graphe). */
  monter(conteneur: Container, dessus: boolean): void
  /** Rectangle MONDE d'une image de `w × h` posée dans la vue courante. */
  poseInitiale(w: number, h: number): RefRect
  /** Monde → écran, pour poser le sprite et pour le mode d'ajustement. */
  versEcran(x: number, y: number): [number, number]
  versMonde(px: number, py: number): [number, number]
  /** Zoom et angle courants — le sprite suit la caméra comme un trait. */
  zoom(): number
  angle(): number
  gesteActif(): boolean
  toast(msg: string): void
  /** Redessiner : la référence a bougé, la frame courante est périmée. */
  repeindre(): void
}

let hote: ReferenceHote | null = null
const conteneur = new Container()
let sprite: Sprite | null = null
/** Le rectangle MONDE de l'image. C'est LE détenteur de coordonnées monde de la
 * tranche — le troisième du projet après les repères et le cadre d'export. */
let rect: RefRect | null = null
let opacite = 0.5
let dessus = false
let nomFichier = ''
let ajuste = false

let elAjust: HTMLDivElement | null = null
let cadreEl: HTMLDivElement | null = null
let infoEl: HTMLElement | null = null
let geste: { pid: number; fin: () => void } | null = null

export function referenceConteneur(): Container {
  return conteneur
}

export function referenceEtat(): {
  chargee: boolean
  nom: string
  monde: RefRect | null
  opacite: number
  dessus: boolean
  ajuste: boolean
  texture: { w: number; h: number } | null
  visible: boolean
} {
  return {
    chargee: sprite !== null,
    nom: nomFichier,
    monde: rect === null ? null : { ...rect },
    opacite,
    dessus,
    ajuste,
    texture: sprite === null ? null : { w: sprite.texture.width, h: sprite.texture.height },
    visible: conteneur.visible,
  }
}

/**
 * LE REBASAGE — troisième application du motif (repères 7.5, cadre d'export
 * 7.8, image ici). Un détenteur de coordonnées monde qui n'y participe pas
 * pointe, après un rebasage, sur du vide décalé de `dx, dy` : la référence
 * glisserait sous le dessin sans que rien ne le signale.
 */
export function shiftReference(dx: number, dy: number): void {
  if (rect === null) return
  rect.x0 -= dx
  rect.x1 -= dx
  rect.y0 -= dy
  rect.y1 -= dy
}

/**
 * OUBLIER la référence — appelé au teardown de document (leçon de la 7.8 : le
 * siège est `viderDocument`, qui couvre la bascule ET l'import `.encre`). Une
 * image posée sur le dessin A n'a rien à faire sur B, et ses coordonnées y
 * désigneraient un endroit arbitraire (origines flottantes indépendantes).
 */
export function oublierReference(): void {
  fermerAjustement()
  if (sprite !== null) {
    sprite.destroy({ texture: true, textureSource: true })
    sprite = null
  }
  conteneur.removeChildren()
  rect = null
  nomFichier = ''
  majPanneau()
}

/**
 * Place le sprite pour la frame courante. Appelée par le ticker, comme
 * `layoutMounted` : ce qui se déplace avec la caméra se pose **à chaque frame
 * où la caméra a bougé** (bloc `camera.dirty`).
 *
 * La précision compte, et pas seulement pour le lecteur : l'inertie du pan
 * bouge la caméra SANS événement pendant ~90 ms après le lâcher, et
 * `camera.dirty` est le seul signal qui couvre ce cas. Se fier à un événement
 * de pointeur laisserait la référence en arrière pendant toute la glisse
 * (leçon n°9).
 *
 * Sort en une comparaison quand il n'y a pas de référence.
 */
export function layoutReference(): void {
  if (sprite === null || rect === null || hote === null) return
  const [sx, sy] = hote.versEcran(rect.x0, rect.y0)
  sprite.position.set(sx, sy)
  const k = (hote.zoom() * (rect.x1 - rect.x0)) / sprite.texture.width
  sprite.scale.set(k)
  sprite.rotation = hote.angle()
}

// ------------------------------------------------------------------ l'import

async function texturePour(f: File): Promise<{ tex: Texture; w: number; h: number; reduite: boolean }> {
  const bmp = await createImageBitmap(f)
  const grand = Math.max(bmp.width, bmp.height)
  if (grand <= COTE_MAX) {
    return { tex: Texture.from(bmp), w: bmp.width, h: bmp.height, reduite: false }
  }
  // Redimensionnement À L'IMPORT plutôt qu'un refus : une photo de téléphone
  // dépasse toujours ce plafond, et refuser toutes les photos de l'utilisateur
  // pour une raison de VRAM serait un refus qui ne sert personne.
  const k = COTE_MAX / grand
  const w = Math.max(1, Math.round(bmp.width * k))
  const h = Math.max(1, Math.round(bmp.height * k))
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  c.getContext('2d')!.drawImage(bmp, 0, 0, w, h)
  bmp.close()
  return { tex: Texture.from(c), w, h, reduite: true }
}

export async function chargerReference(f: File): Promise<{ ok: boolean; refus: string | null }> {
  if (hote === null) return { ok: false, refus: 'non installé' }
  if (hote.gesteActif()) {
    const m = "Terminez le geste avant d'importer une référence"
    hote.toast(m)
    return { ok: false, refus: m }
  }
  if (!/^image\//.test(f.type)) {
    const m = `« ${f.name} » n'est pas une image (${f.type || 'type inconnu'})`
    hote.toast(m)
    return { ok: false, refus: m }
  }
  let t: Awaited<ReturnType<typeof texturePour>>
  try {
    t = await texturePour(f)
  } catch (err) {
    const m = `Image illisible — ${err instanceof Error ? err.message : String(err)}`
    hote.toast(m)
    return { ok: false, refus: m }
  }
  oublierReference()
  sprite = new Sprite(t.tex)
  sprite.alpha = opacite
  conteneur.addChild(sprite)
  rect = hote.poseInitiale(t.w, t.h)
  nomFichier = f.name
  hote.monter(conteneur, dessus)
  layoutReference()
  hote.repeindre()
  majPanneau()
  hote.toast(
    t.reduite
      ? `« ${f.name} » importée, réduite à ${t.w} × ${t.h} px (plafond de ${COTE_MAX} px de côté)`
      : `« ${f.name} » importée — ${t.w} × ${t.h} px`,
  )
  return { ok: true, refus: null }
}

/**
 * Pose le rectangle monde directement. FENÊTRE DE BANC : le geste réel de
 * l'utilisateur est le mode d'ajustement, et rien dans l'interface n'appelle
 * ceci — c'est ce qui permet à une sonde de placer la référence à un endroit
 * choisi sans dépendre de la vue (le motif de `__encre.setAngle`, T22).
 */
export function referencePoserRect(r: RefRect): void {
  if (sprite === null) return
  rect = { ...r }
  layoutReference()
  if (ajuste) poserCadre()
  hote?.repeindre()
}

export function setOpaciteReference(v: number): void {
  opacite = Math.max(0, Math.min(1, v))
  if (sprite !== null) sprite.alpha = opacite
  hote?.repeindre()
  majPanneau()
}

export function setDessusReference(v: boolean): void {
  dessus = v
  if (sprite !== null) hote?.monter(conteneur, dessus)
  hote?.repeindre()
  majPanneau()
}

// --------------------------------------------------------------- l'ajustement

export function ajustementActif(): boolean {
  return ajuste
}

/** Ferme le mode d'ajustement. Rend VRAI s'il était ouvert — Échap sait alors
 * que sa touche a été consommée. */
export function fermerAjustement(): boolean {
  if (!ajuste) return false
  ajuste = false
  geste?.fin()
  elAjust?.classList.remove('ouvert')
  majPanneau()
  return true
}

export function ouvrirAjustement(): void {
  if (sprite === null || rect === null || hote === null || elAjust === null) return
  if (hote.gesteActif()) {
    hote.toast("Terminez le geste avant d'ajuster la référence")
    return
  }
  ajuste = true
  elAjust.classList.add('ouvert')
  poserCadre()
  majPanneau()
}

/** Le cadre d'ajustement suit l'image à l'écran. Appelé par le ticker en même
 * temps que `layoutReference` — sinon le cadre resterait en arrière d'une frame
 * pendant un pan. */
export function layoutAjustement(): void {
  if (ajuste) poserCadre()
}

function poserCadre(): void {
  if (cadreEl === null || rect === null || hote === null) return
  const [x0, y0] = hote.versEcran(rect.x0, rect.y0)
  const [x1, y1] = hote.versEcran(rect.x1, rect.y1)
  cadreEl.style.left = `${Math.min(x0, x1)}px`
  cadreEl.style.top = `${Math.min(y0, y1)}px`
  cadreEl.style.width = `${Math.abs(x1 - x0)}px`
  cadreEl.style.height = `${Math.abs(y1 - y0)}px`
  if (infoEl !== null && sprite !== null) {
    const k = (rect.x1 - rect.x0) / sprite.texture.width
    infoEl.textContent = `${nomFichier} — ×${k < 1 ? k.toFixed(3) : k.toFixed(2)}`
  }
}

const PRISE = 22

/** Quelle poignée, ou `deplacer`, ou rien. Mêmes règles que le sélecteur de
 * région (7.8) : la saisie se fait à la DISTANCE, une cible de 10 px ne se vise
 * pas à la main. */
function prise(px: number, py: number): string {
  if (cadreEl === null) return ''
  const r = cadreEl.getBoundingClientRect()
  const g = PRISE / 2
  const surX = Math.abs(px - r.left) < g ? 'o' : Math.abs(px - r.right) < g ? 'e' : ''
  const surY = Math.abs(py - r.top) < g ? 'n' : Math.abs(py - r.bottom) < g ? 's' : ''
  if ((surX || surY) && px > r.left - g && px < r.right + g && py > r.top - g && py < r.bottom + g) {
    return `${surY}${surX}`
  }
  if (px > r.left && px < r.right && py > r.top && py < r.bottom) return 'deplacer'
  return ''
}

function majPanneau(): void {
  const etat = referenceEtat()
  const bloc = document.getElementById('ref-controles')
  if (bloc !== null) bloc.style.display = etat.chargee ? '' : 'none'
  const btn = document.getElementById('ref-ajuster')
  if (btn !== null) {
    btn.classList.toggle('actif', etat.ajuste)
    btn.textContent = etat.ajuste ? '✓ Terminer l’ajustement' : '⤢ Ajuster la référence'
  }
  const nom = document.getElementById('ref-nom')
  if (nom !== null) nom.textContent = etat.nom
  // La valeur du curseur (T3a) se lit au MODÈLE, comme le reste du panneau.
  poserValeur(document.getElementById('ref-opacite-val'), `${Math.round(opacite * 100)} %`)
}

export function installReference(h: ReferenceHote): void {
  hote = h
  conteneur.label = 'reference'
  elAjust = document.getElementById('refajust') as HTMLDivElement | null
  cadreEl = document.getElementById('refajust-cadre') as HTMLDivElement | null
  infoEl = document.getElementById('refajust-info')
  const fichier = document.getElementById('ref-fichier') as HTMLInputElement | null
  document.getElementById('ref-importer')?.addEventListener('click', () => fichier?.click())
  fichier?.addEventListener('change', () => {
    const f = fichier.files?.[0]
    if (f) {
      void chargerReference(f)
    }
    fichier.value = '' // réimporter le MÊME fichier doit re-déclencher `change`
  })
  document.getElementById('ref-retirer')?.addEventListener('click', () => {
    oublierReference()
    hote?.repeindre()
    hote?.toast('Référence retirée')
  })
  document.getElementById('ref-ajuster')?.addEventListener('click', () => {
    if (ajuste) fermerAjustement()
    else ouvrirAjustement()
  })
  const op = document.getElementById('ref-opacite') as HTMLInputElement | null
  op?.addEventListener('input', () => setOpaciteReference(Number(op.value) / 100))
  const des = document.getElementById('ref-dessus') as HTMLInputElement | null
  des?.addEventListener('change', () => setDessusReference(des.checked))

  if (elAjust === null || cadreEl === null) {
    console.warn('[encre] Référence : coquille d’ajustement absente du DOM')
    return
  }
  /**
   * Les écouteurs de geste sont posés AU POSÉ et retirés à la sortie — le motif
   * de `rowdrag.ts`, celui que le dépôt a retenu (cf. la note de la garde sur la
   * 7.8). Rien ne reste sur `window` quand personne ne glisse, donc rien ne tire
   * pendant qu'on dessine.
   */
  const demarrer = (e: PointerEvent, quoi: string): void => {
    if (rect === null || hote === null) return
    const pid = e.pointerId
    const base = { ...rect }
    const [mx0, my0] = hote.versMonde(e.clientX, e.clientY)
    const bouger = (ev: PointerEvent): void => {
      if (ev.pointerId !== pid || rect === null || hote === null) return
      const [mx, my] = hote.versMonde(ev.clientX, ev.clientY)
      const dx = mx - mx0
      const dy = my - my0
      if (quoi === 'deplacer') {
        rect = { x0: base.x0 + dx, y0: base.y0 + dy, x1: base.x1 + dx, y1: base.y1 + dy }
      } else {
        let { x0, y0, x1, y1 } = base
        if (quoi.includes('o')) x0 = base.x0 + dx
        if (quoi.includes('e')) x1 = base.x1 + dx
        if (quoi.includes('n')) y0 = base.y0 + dy
        if (quoi.includes('s')) y1 = base.y1 + dy
        // Une image RETOURNÉE n'a pas de sens comme référence à décalquer, et
        // un rectangle d'aire nulle ferait exploser l'échelle : on borne au
        // lieu de laisser passer.
        if (x1 - x0 < 1e-6) x1 = x0 + 1e-6
        if (y1 - y0 < 1e-6) y1 = y0 + 1e-6
        rect = { x0, y0, x1, y1 }
      }
      layoutReference()
      poserCadre()
      hote.repeindre()
    }
    const fin = (): void => {
      window.removeEventListener('pointermove', bouger)
      window.removeEventListener('pointerup', relacher)
      window.removeEventListener('pointercancel', relacher)
      window.removeEventListener('blur', fin)
      geste = null
    }
    const relacher = (ev: PointerEvent): void => {
      if (ev.pointerId !== pid) return
      fin()
    }
    geste = { pid, fin }
    window.addEventListener('pointermove', bouger)
    window.addEventListener('pointerup', relacher)
    window.addEventListener('pointercancel', relacher)
    window.addEventListener('blur', fin)
  }
  elAjust.addEventListener('pointerdown', (e) => {
    if (!ajuste || e.button !== 0) return
    if ((e.target as HTMLElement).closest('#refajust-barre') !== null) return
    const quoi = prise(e.clientX, e.clientY)
    // HORS de l'image : on laisse passer. Le mode d'ajustement ne doit pas
    // confisquer tout l'écran — on continue de voir et d'atteindre le reste.
    if (quoi === '') return
    e.stopPropagation()
    e.preventDefault()
    if (geste !== null) return
    demarrer(e, quoi)
  })
  majPanneau()
}
