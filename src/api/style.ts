import { erreur } from './schema'
import type { ApiHote, BrushOptions } from './hote'

export interface Preset {
  brosse: string
  taille: number
  couleur: string
  opacite: number
}

export interface Kit {
  presets: Record<string, Preset>
  palette: string[]
  prompt: string
}

export function kitVide(): Kit {
  return { presets: {}, palette: [], prompt: '' }
}

/**
 * REMET LE KIT DANS L'ÉTAT DU DOCUMENT OUVERT — appelée par la façade à chaque
 * bascule de document, repérée par le jeton (`ApiHote.jetonDocument`).
 *
 * ⚠️ EN T8 ELLE NE FAIT QUE VIDER, ET C'EST DÉJÀ LE COMPORTEMENT JUSTE. Les
 * presets et la palette ne sont pas encore persistés (T9 les range dans les
 * métas `style` et `promptCanevas`) : ce qu'un document neuf doit hériter du
 * précédent est donc RIEN, exactement comme les repères, les guides et le texte
 * que `appliquerBase` recharge inconditionnellement. Elle est écrite ici, au
 * jour où la persistance n'existe pas, précisément pour que T9 n'ait qu'à
 * remplir ce corps — et non à trouver l'endroit où brancher l'oubli.
 *
 * Elle MUTE le kit au lieu d'en rendre un neuf : la façade en a distribué la
 * référence aux commandes de dessin, et remplacer l'objet laisserait celles-ci
 * lire l'ancien.
 */
export function chargerKit(kit: Kit, brutStyle: unknown, brutPrompt: unknown): void {
  void brutStyle
  void brutPrompt
  kit.presets = {}
  kit.palette = []
  kit.prompt = ''
}

/**
 * DE CE QUE LE MODÈLE ÉCRIT À CE QUE LE MOTEUR MANGE.
 *
 * Deux façons de dire le même profil : un nom de preset (`style: "trait-fin"`)
 * ou les quatre paramètres. Le preset gagne, et les paramètres explicites le
 * SURCHARGENT champ par champ — c'est ce qui permet « le trait fin, mais en
 * rouge » sans définir un second preset.
 *
 * ⚠️ `simulatePressure: false`, TOUJOURS, et ce n'est pas un détail. La
 * pression simulée est une heuristique VITESSE→largeur (leçon n°56) : elle
 * relit un accumulateur que seul un geste humain alimente. Un chemin posé par
 * l'API n'a pas de vitesse ; la laisser active donnerait des largeurs tirées
 * du néant. Le troisième canal des points porte le profil demandé, et rien
 * d'autre ne décide de la largeur.
 *
 * ⚠️ LES FUSEAUX SUIVENT LA TAILLE. `taperStart`/`taperEnd` de `brushParams`
 * sont en px de dessin, calibrés sur la taille par défaut de la brosse. Poser
 * `size` sans les remettre à l'échelle donnerait à une plume de 40 unités le
 * fuseau d'une plume de 6. On met à l'échelle le FUSEAU (une longueur), jamais
 * `size` (qui sert aussi de seuil et de dénominateur — leçon n°60).
 */
export function profilDuStyle(
  kit: Kit,
  e: { style?: string; brosse?: string; taille?: number; couleur?: string; opacite?: number },
  hote: ApiHote,
): { brosse: BrushOptions; couleur: string; alpha: number } {
  let base: Preset | null = null
  if (e.style !== undefined) {
    const p = kit.presets[e.style]
    if (p === undefined) {
      throw erreur('inconnu',
        `style : preset « ${e.style} » inconnu — définis-le avec style.definir. Connus : ${Object.keys(kit.presets).join(', ') || '(aucun)'}`)
    }
    base = p
  }
  const nomBrosse = e.brosse ?? base?.brosse
  const taille = e.taille ?? base?.taille
  const couleur = e.couleur ?? base?.couleur
  const opacite = e.opacite ?? base?.opacite ?? 1
  if (nomBrosse === undefined || taille === undefined || couleur === undefined) {
    throw erreur('entree-invalide',
      'style : donne un preset (`style`) ou les trois paramètres `brosse`, `taille` et `couleur`')
  }
  const p = hote.profilBrosse(nomBrosse)
  /**
   * LE FACTEUR EST SANS UNITÉ : `taille` (unités de cadre = px de dessin) sur
   * `p.geo.size` (px de dessin, la taille calibrée de la brosse). Il ne
   * multiplie QUE des longueurs de fuseau, jamais `size`, qui reçoit la
   * demande telle quelle.
   */
  const facteur = taille / p.geo.size
  const brosse: BrushOptions = {
    ...p.geo,
    size: taille,
    simulatePressure: false,
    ...(p.geo.taperStart === undefined ? {} : { taperStart: p.geo.taperStart * facteur }),
    ...(p.geo.taperEnd === undefined ? {} : { taperEnd: p.geo.taperEnd * facteur }),
  }
  return { brosse, couleur, alpha: opacite }
}
