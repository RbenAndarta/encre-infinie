import type { LotSource, ReglagesCarte } from './noyau'

/**
 * LE PROTOCOLE ENTRE LE GESTE DU POT DE PEINTURE ET SON WORKER (ColorDrop T4) —
 * des TYPES seulement : le fil principal et le Worker l'importent tous les deux,
 * aucun code n'y vit (rien n'entre dans le chunk principal par ici).
 *
 * Chaque demande porte la GÉNÉRATION de la carte qu'elle vise : une carte
 * refaite (caméra qui a bougé, autre couleur de graine) rend périmées toutes les
 * réponses de la précédente, et le fil principal les jette sur ce seul nombre.
 *
 * UNITÉS : `x, y` sont des px de VUE (px CSS de l'écran au moment de la carte) ;
 * les anneaux d'un APERÇU aussi ; ceux d'une ZONE à poser sont en px de DESSIN
 * de l'aplat, relatifs à son origine (`versSortie`, spec § 2.5 étape 4).
 */
export type DemandeCarte =
  /** La carte des zones de la vue (spec § 3.6, à l'appui sur la pastille). Les
   * tampons du lot sont TRANSFÉRÉS (`tamponsDe`). */
  | { type: 'carte'; gen: number; lot: LotSource; reglages: ReglagesCarte }
  /** L'aperçu sous la goutte : la zone sous `(x, y)`. Une demande à la fois. */
  | { type: 'survol'; gen: number; x: number; y: number }
  /**
   * LE RÉGLAGE PENDANT LE MAINTIEN (T5, spec § 1.2 étapes 4b-6) : la carte est
   * refaite sur le lot GARDÉ avec ce seuil et cette fermeture, et la zone sous
   * `(x, y)` (le point où la goutte s'est posée) revient en aperçu — toujours
   * entière, jamais « même » (les étiquettes de la carte neuve ne sont pas
   * celles de l'ancienne). Une demande à la fois, la dernière valeur gagne ; la
   * graine du relâché la suit dans la file, donc sur la carte réglée.
   */
  | {
      type: 'reglage'; gen: number; seuil: number; fermeture: number; x: number; y: number
      /** T6c : le réglage tenu sur un APLAT prend SA couleur pour graine (spec
       * § 1.8) ; `null` : la graine de la carte (le papier). */
      graine: [number, number, number] | null
    }
  /**
   * La zone à POSER sous la graine `(x, y)` : anneaux en px de dessin, créneau
   * d'ordre, triangles. `graine` : la couleur à comparer quand elle n'est pas
   * celle de la carte (graine sur un aplat, spec § 1.8) — la carte est alors
   * refaite sur le lot gardé ; `cible` : l'index dans le lot de cet aplat
   * (-1 sans), pour décider « recolorer ou remplir la sous-zone ».
   */
  | {
      type: 'graine'
      gen: number
      x: number
      y: number
      versSortie: Float64Array
      graine: [number, number, number] | null
      cible: number
      /** L'aplat visé HORS du lot (T7, seconde goutte avec un calque de
       * référence) : ses sommets au format du lot (x, y, anneau) et son affine
       * dessin → vue. Prime sur `cible`. */
      aplat?: { points: Float32Array; versVue: Float64Array }
    }
  /** Fin du geste : la carte et le lot sont rendus (≈ 60 Mo à 4 Mpx). */
  | { type: 'liberer' }

export type EtatZone = 'zone' | 'fuite' | 'encre' | 'etroit' | 'hors-cadre'

export type ReponseCarte =
  | {
      type: 'carte'
      gen: number
      /** Durée du calcul dans le Worker, ms. */
      ms: number
      nZones: number
      objetsRasterises: number
      objetsNonFinis: number
      /** px du masque (≤ 4 Mpx). */
      pixels: number
      /** Ce que le Worker lit de son URL (`?pression=v1` doit y arriver, T0 § 6). */
      requete: string
    }
  | {
      type: 'apercu'
      gen: number
      /** L'étiquette sous la pointe (0 = aucune) : même étiquette, même aperçu. */
      cle: number
      etat: EtatZone
      /** `meme` : la zone n'a pas changé depuis la réponse précédente. */
      meme: boolean
      /** Anneaux en px de VUE et leurs triangles — seulement pour `zone`, pas `meme`. */
      positions: Float32Array | null
      indices: Uint32Array | null
      /** La réponse à un `reglage` (T5) : la carte a été refaite en `ms`. */
      reglage?: { seuil: number; fermeture: number; ms: number }
    }
  | {
      type: 'zone'
      gen: number
      /** `recolorer` : la graine visait un aplat que la zone recouvre (≥ 95 %,
       * et rien d'autre) — on recolore l'aplat au lieu d'en empiler un second. */
      etat: EtatZone | 'recolorer'
      anneaux: Float32Array | null
      debuts: Uint32Array | null
      indices: Uint32Array | null
      /** Le créneau d'ordre `]lo ; hi[` (spec § 3.2) ; `bord` : il était vide, la
       * frontière a été posée au BORD de l'encre (le repli). */
      lo: number
      hi: number
      bord: boolean
      aireVue: number
      ms: number
      sondes: number
    }
  | { type: 'erreur'; gen: number; message: string }
