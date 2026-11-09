/**
 * VAGUE 7, TRANCHE 8 — LE RECTANGLE D'EXPORT TIRÉ À L'ÉCRAN.
 *
 * La décision B de la vague promettait trois cadres et n'en livrait que deux :
 * « une région choisie demande une UI de rectangle, c'est la tranche 7.8 ». La
 * voici, et elle est en DOM pur — voile, rectangle, poignées.
 *
 * POURQUOI EN DOM ET PAS EN PIXI. Le rectangle ne fait pas partie du dessin :
 * c'est un outil de cadrage, il ne doit jamais entrer dans une image exportée
 * et il n'a rien à faire dans le chemin pointeur→pixel. Le DOM le tient à
 * distance par construction — un `<div>` ne peut pas se retrouver dans un
 * `renderer.extract`. C'est le même raisonnement que le panneau des calques.
 *
 * CHOISIR UNE RÉGION EST UN ÉTAT, donc il a un indicateur et des sorties
 * (règle UX de Reda) : le voile assombrit tout ce qui sortira du cadre, la
 * barre nomme le geste et ses touches, et Échap comme le bouton « Annuler »
 * referment sans rien retenir. Un état modal qui ne se voit pas ou dont on ne
 * sort pas est le défaut que cette règle vise.
 *
 * LA SIGNALÉTIQUE EST CELLE DE LA BOÎTE DE TRANSFORM (3E) : poignées carrées
 * BLEUES, huit d'entre elles, coins et arêtes. Décision de la 3E — « Procreate
 * fidèle » — et la reprendre ici évite d'inventer une seconde grammaire pour un
 * geste qui ressemble au premier.
 */

export interface RegionEcran {
  x: number
  y: number
  w: number
  h: number
}

export interface RegionHote {
  /** Le geste est-il libre ? On n'ouvre pas un cadrage sous une pointe posée. */
  gesteActif(): boolean
  /** Rectangle validé, en px ÉCRAN — l'appelant le convertit en monde. */
  valider(r: RegionEcran): void
  toast(msg: string): void
}

/** Taille de la zone de saisie d'une poignée, en px. Plus grande que sa marque
 * visible (10 px) : viser un carré de 10 px à la souris est un travail, et au
 * doigt c'est impossible. */
const PRISE = 22
/** Côté minimal d'une région, en px écran. En dessous, l'image exportée serait
 * d'un ou deux pixels — un refus qui s'annonce vaut mieux qu'un fichier vide. */
const MIN_COTE = 12

let hote: RegionHote | null = null
let el: HTMLDivElement | null = null
let cadreEl: HTMLDivElement | null = null
let infoEl: HTMLElement | null = null
let actif = false
let rect: RegionEcran = { x: 0, y: 0, w: 0, h: 0 }
/**
 * Geste en cours : `null` au repos. UN SEUL porteur (leçons n°70/71) — un
 * second doigt ne vole pas le geste — et sa sortie vit sur `window`, pour
 * survivre à un relâché hors de l'élément (capture refusée, stylet sorti de
 * proximité).
 *
 * `fin` est la fermeture du geste courant : elle RETIRE les écouteurs qu'il a
 * posés. C'est ce qui permet à `fermerRegion` de ne rien laisser derrière, même
 * si le mode se referme au milieu d'un glissement.
 */
let geste: { pid: number; fin: () => void } | null = null

export function regionActive(): boolean {
  return actif
}

/** Ferme le mode. Rend VRAI s'il était ouvert — Échap sait alors que sa touche
 * a été consommée et n'ira pas désélectionner derrière. */
export function fermerRegion(): boolean {
  if (!actif || el === null) return false
  actif = false
  // Le mode peut se refermer EN PLEIN GLISSEMENT (Échap d'une autre main, clic
  // sur Valider avec un doigt encore posé) : le geste doit démonter ses propres
  // écouteurs, sinon ils survivraient au mode qui les a fait naître.
  geste?.fin()
  el.classList.remove('ouvert')
  return true
}

function poser(): void {
  if (cadreEl === null || infoEl === null) return
  cadreEl.style.left = `${rect.x}px`
  cadreEl.style.top = `${rect.y}px`
  cadreEl.style.width = `${rect.w}px`
  cadreEl.style.height = `${rect.h}px`
  // Le chiffre pendant le geste : des pixels d'ÉCRAN, dits comme tels. La
  // conversion en pixels d'image dépend de la taille choisie ensuite, et
  // l'annoncer ici serait un chiffre sans son hypothèse (leçon n°78).
  infoEl.textContent = `${Math.round(rect.w)} × ${Math.round(rect.h)} px écran`
}

/** Quelle poignée est sous ce point ? `''` = aucune, `deplacer` = l'intérieur. */
function prise(px: number, py: number): string {
  const { x, y, w, h } = rect
  const g = PRISE / 2
  const surX = Math.abs(px - x) < g ? 'o' : Math.abs(px - (x + w)) < g ? 'e' : ''
  const surY = Math.abs(py - y) < g ? 'n' : Math.abs(py - (y + h)) < g ? 's' : ''
  if (surX || surY) {
    // Il faut être DANS la bande du rectangle sur l'autre axe, sinon un clic
    // très loin d'un coin attraperait quand même son arête.
    const dansX = px > x - g && px < x + w + g
    const dansY = py > y - g && py < y + h + g
    if (dansX && dansY) return `${surY}${surX}`
  }
  if (px > x && px < x + w && py > y && py < y + h) return 'deplacer'
  return ''
}

function appliquer(quoi: string, base: RegionEcran, dx: number, dy: number): void {
  if (quoi === 'deplacer') {
    rect = { x: base.x + dx, y: base.y + dy, w: base.w, h: base.h }
    return
  }
  let { x, y, w, h } = base
  if (quoi.includes('o')) {
    x = base.x + dx
    w = base.w - dx
  }
  if (quoi.includes('e')) w = base.w + dx
  if (quoi.includes('n')) {
    y = base.y + dy
    h = base.h - dy
  }
  if (quoi.includes('s')) h = base.h + dy
  // Largeur négative : on RETOURNE le rectangle plutôt que de le bloquer. Une
  // poignée qui « colle » au bord est plus déroutante qu'un rectangle qui se
  // retourne, et l'utilisateur voit exactement ce qu'il fait.
  if (w < 0) {
    x += w
    w = -w
  }
  if (h < 0) {
    y += h
    h = -h
  }
  rect = { x, y, w, h }
}

export function ouvrirRegion(depart?: RegionEcran): void {
  if (el === null || hote === null) return
  if (hote.gesteActif()) {
    hote.toast('Terminez le geste avant de choisir une région')
    return
  }
  // Un cadre de départ raisonnable : le centre de la fenêtre, aux deux tiers.
  // Partir d'un rectangle VIDE obligerait à tirer avant de voir quoi que ce
  // soit, et le voile n'aurait rien à assombrir.
  rect =
    depart ??
    (rect.w > MIN_COTE && rect.h > MIN_COTE
      ? rect
      : {
          x: Math.round(innerWidth * 0.17),
          y: Math.round(innerHeight * 0.17),
          w: Math.round(innerWidth * 0.66),
          h: Math.round(innerHeight * 0.66),
        })
  actif = true
  el.classList.add('ouvert')
  poser()
}

export function installRegion(h: RegionHote): void {
  hote = h
  el = document.getElementById('region') as HTMLDivElement | null
  cadreEl = document.getElementById('region-cadre') as HTMLDivElement | null
  infoEl = document.getElementById('region-info')
  if (el === null || cadreEl === null || infoEl === null) {
    console.warn('[encre] Région : coquille absente du DOM')
    return
  }
  document.getElementById('region-valider')?.addEventListener('click', () => {
    if (rect.w < MIN_COTE || rect.h < MIN_COTE) {
      hote?.toast(`Région trop petite (${Math.round(rect.w)} × ${Math.round(rect.h)} px) — tirez un rectangle plus grand`)
      return
    }
    const r = { ...rect }
    fermerRegion()
    hote?.valider(r)
  })
  document.getElementById('region-annuler')?.addEventListener('click', () => {
    fermerRegion()
    hote?.toast('Choix de région abandonné')
  })

  /**
   * DÉMARRER UN GESTE — et poser SES écouteurs, qui mourront avec lui.
   *
   * Le motif est celui de `rowdrag.ts` (glisser de rangée), et c'est un choix :
   * la vague 5 avait exactement cette forme en écouteurs PERMANENTS pour le
   * glissement de la fenêtre couleur, et elle en est délibérément sortie. Un
   * `pointermove` posé à demeure sur `window` tire à CHAQUE mouvement de la
   * pointe pendant qu'on dessine — quelques centaines de fois par seconde au
   * stylet — pour ne rien faire. Le coût est inmesurable ; « presque rien dans
   * le chemin pointeur→pixel » n'est pas « rien », et le dépôt a déjà tranché
   * cette question une fois.
   */
  const demarrer = (e: PointerEvent, quoi: string): void => {
    const pid = e.pointerId
    const base = { ...rect }
    const dx0 = e.clientX
    const dy0 = e.clientY
    const bouger = (ev: PointerEvent): void => {
      if (ev.pointerId !== pid) return
      appliquer(quoi, base, ev.clientX - dx0, ev.clientY - dy0)
      poser()
    }
    const fin = (): void => {
      window.removeEventListener('pointermove', bouger)
      window.removeEventListener('pointerup', relacher)
      window.removeEventListener('pointercancel', relacher)
      window.removeEventListener('blur', fin)
      geste = null
    }
    const relacher = (ev: PointerEvent): void => {
      // FILTRÉ PAR LE PORTEUR : le relâché d'un doigt étranger ne doit pas
      // fermer le geste de celui-ci (leçon n°70, prise à l'envers).
      if (ev.pointerId !== pid) return
      fin()
    }
    geste = { pid, fin }
    window.addEventListener('pointermove', bouger)
    window.addEventListener('pointerup', relacher)
    window.addEventListener('pointercancel', relacher)
    // `blur` SANS filtre : un onglet quitté ne rendra plus jamais la main, il
    // n'y a personne à filtrer (leçon n°71).
    window.addEventListener('blur', fin)
  }

  el.addEventListener('pointerdown', (e) => {
    if (!actif || e.button !== 0) return
    // La barre de commandes est DANS le voile : ses clics ne doivent pas
    // démarrer un cadrage.
    if ((e.target as HTMLElement).closest('#region-barre') !== null) return
    e.stopPropagation()
    e.preventDefault()
    // Un geste est déjà en cours : le second doigt ne le vole pas.
    if (geste !== null) return
    const quoi = prise(e.clientX, e.clientY)
    if (quoi === '') {
      // Hors du rectangle : on en TIRE un neuf depuis ce point. C'est le geste
      // que la main attend d'un cadrage, et il évite d'avoir à viser le cadre
      // par défaut pour le remplacer.
      rect = { x: e.clientX, y: e.clientY, w: 0, h: 0 }
      demarrer(e, 'se')
    } else {
      demarrer(e, quoi)
    }
    poser()
  })
}
