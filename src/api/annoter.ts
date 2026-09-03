import type { CadreResolu } from './schema'

/**
 * L'ANNOTATION D'UNE CAPTURE — grille, graduations, noms d'objets.
 *
 * Elle existe pour une raison mesurée ailleurs et vraie ici : la précision
 * spatiale d'un modèle de vision monte nettement quand l'image porte des
 * repères visibles. Sans grille, « déplace le toit de 40 unités vers la
 * gauche » est une estimation ; avec, c'est une lecture.
 *
 * ⚠️ ELLE NE TOUCHE JAMAIS LA SCÈNE. Tout se dessine sur le canvas 2D de
 * SORTIE, après la capture, après la restauration de la caméra. Rien de ce
 * qui suit n'existe dans le document, ne s'exporte en PNG par le panneau, ni
 * ne se persiste : une annotation cuite dans le dessin serait un vandalisme.
 * La seule chose que ce module connaisse du moteur est un `CadreResolu` — en
 * LECTURE, et pour son seul champ `hUnites`.
 */

export interface Annotations {
  /** Pas de la grille, en unités de cadre. `0` ou absent = pas de grille. */
  grille?: number
  /** Chiffrer les lignes de la grille sur les deux bords. */
  graduations?: boolean
  /** Encadrer et nommer chaque objet. */
  objets?: boolean
}

export interface Etiquette {
  nom: string
  /** Boîte en unités de CADRE. */
  x: number
  y: number
  w: number
  h: number
}

/**
 * LE PAS DE GRADUATION PAR DÉFAUT, quand `graduations` est demandé sans
 * grille. Cent unités = un dixième de la largeur du cadre, donc onze
 * chiffres sur le bord haut quelle que soit la taille de l'image.
 *
 * ⚠️ EXPORTÉ, ET C'EST UN CORRECTIF DE REVUE. `vision.capturer` COMPTE les
 * graduations avant de les laisser dessiner : il lui faut le même pas, et il
 * le recopiait en littéral sous un commentaire qui prétendait le lire ici.
 * Deux chiffres pour une même règle divergent au premier changement (n°66), et
 * la divergence aurait été MUETTE — des graduations comptées à un pas et
 * dessinées à un autre, donc refusées ou tracées sans que rien ne le dise.
 */
export const PAS_GRADUATION = 100

/**
 * LE PAS LISIBLE MINIMAL, en pixels d'image. Sous deux pixels, deux lignes de
 * grille voisines se touchent : la grille cesse d'être une aide et devient un
 * aplat. C'est `vision.capturer` qui REFUSE avec ce chiffre — ici il ne sert
 * qu'à borner le travail si un appelant interne l'oubliait, parce qu'une
 * boucle en unités de cadre sur un cadre très allongé peut compter des
 * centaines de milliers de tours.
 */
export const PAS_MIN_PX = 2

/**
 * LE NOMBRE MAXIMAL DE LIGNES DE GRILLE (ou de graduations) PAR AXE.
 *
 * ⚠️ IL EXISTE PARCE QUE LE PAS EN PIXELS NE BORNE QUE LA LARGEUR. Les boucles
 * de ce module comptent en unités de CADRE : l'axe horizontal en a mille par
 * construction, mais l'axe vertical en a `hUnites`, qui vaut des centaines de
 * milliers sur un cadre très allongé. Un pas de deux pixels y donnait ~8 000
 * lignes et ~5 000 textes, tracés dans le ticker de drainage (relevé de la
 * garde). C'est `vision.capturer` qui REFUSE au-delà, en chiffrant ; ce
 * plafond-ci est la borne dure du module, celle qui tient même si un appelant
 * interne oubliait de compter avant.
 *
 * 256 par axe : une grille plus dense qu'un quart de millier de lignes n'est
 * plus lue, elle est regardée.
 */
export const LIGNES_MAX = 256

/**
 * LE NOMBRE MAXIMAL D'ÉTIQUETTES D'OBJETS dessinées sur une image.
 *
 * ⚠️ MÊME FAMILLE QUE `LIGNES_MAX`, MÊME RAISON : la boucle des objets tourne
 * dans le ticker de drainage, et rien dans le cadre ne borne le nombre
 * d'objets nommés d'un document. Deux mille étiquettes, c'est deux mille
 * `strokeRect` plus deux mille `fillText` — et une image illisible par-dessus
 * le marché. `vision.capturer` REFUSE au-delà en chiffrant ; ce plafond-ci est
 * la borne dure du module.
 */
export const ETIQUETTES_MAX = 256

export function annoter(
  source: HTMLCanvasElement,
  r: CadreResolu,
  largeurPx: number,
  o: Annotations,
  etiquettes: readonly Etiquette[],
): HTMLCanvasElement {
  const grille = o.grille ?? 0
  const objets = o.objets === true && etiquettes.length > 0
  if (grille <= 0 && o.graduations !== true && !objets) return source
  const ctx = source.getContext('2d')
  if (ctx === null) return source
  // px d'image par unité de cadre : la seule conversion de ce module.
  const k = largeurPx / 1000
  const hauteurUnites = r.hUnites

  ctx.save()
  ctx.lineWidth = Math.max(1, largeurPx / 1000)
  ctx.font = `${Math.max(9, Math.round(largeurPx / 80))}px -apple-system, sans-serif`
  ctx.textBaseline = 'top'

  if (grille > 0 && grille * k >= PAS_MIN_PX && lignesTenables(grille, hauteurUnites)) {
    ctx.strokeStyle = 'rgba(10, 132, 255, 0.35)'
    ctx.beginPath()
    for (let x = 0; x <= 1000 + 1e-6; x += grille) {
      ctx.moveTo(Math.round(x * k) + 0.5, 0)
      ctx.lineTo(Math.round(x * k) + 0.5, source.height)
    }
    for (let y = 0; y <= hauteurUnites + 1e-6; y += grille) {
      ctx.moveTo(0, Math.round(y * k) + 0.5)
      ctx.lineTo(source.width, Math.round(y * k) + 0.5)
    }
    ctx.stroke()
  }

  if (o.graduations === true) {
    const pas = grille > 0 ? grille : PAS_GRADUATION
    if (pas * k >= PAS_MIN_PX && lignesTenables(pas, hauteurUnites)) {
      ctx.fillStyle = 'rgba(10, 132, 255, 0.95)'
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'
      ctx.lineWidth = 3
      for (let x = 0; x <= 1000 + 1e-6; x += pas) {
        const t = String(Math.round(x))
        ctx.strokeText(t, Math.round(x * k) + 3, 3)
        ctx.fillText(t, Math.round(x * k) + 3, 3)
      }
      for (let y = pas; y <= hauteurUnites + 1e-6; y += pas) {
        const t = String(Math.round(y))
        ctx.strokeText(t, 3, Math.round(y * k) + 3)
        ctx.fillText(t, 3, Math.round(y * k) + 3)
      }
      ctx.lineWidth = Math.max(1, largeurPx / 1000)
    }
  }

  if (objets && etiquettes.length <= ETIQUETTES_MAX) {
    ctx.strokeStyle = 'rgba(255, 45, 85, 0.9)'
    ctx.fillStyle = 'rgba(255, 45, 85, 0.95)'
    for (const e of etiquettes) {
      ctx.strokeRect(e.x * k, e.y * k, e.w * k, e.h * k)
      ctx.fillText(e.nom, e.x * k + 3, Math.max(0, e.y * k - 14))
    }
  }
  ctx.restore()
  return source
}

/** Les deux axes tiennent-ils sous `LIGNES_MAX` à ce pas ? La borne dure du
 * module ; le refus CHIFFRÉ, lui, est prononcé par `vision.capturer`. */
function lignesTenables(pas: number, hauteurUnites: number): boolean {
  return Math.floor(1000 / pas) + 1 <= LIGNES_MAX && Math.floor(hauteurUnites / pas) + 1 <= LIGNES_MAX
}
