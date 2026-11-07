import earcut from 'earcut'
import {
  calculerCarte,
  creneauDOrdre,
  etiquetteEn,
  zoneDeLaGraine,
  zoneEstAplat,
  zoneRecouvreAplat,
  type Carte,
  type LotSource,
  type ReglagesCarte,
} from './noyau'
import type { DemandeCarte, ReponseCarte } from './protocole'

/**
 * LE WORKER DU POT DE PEINTURE (ColorDrop T4, spec § 3.6) — tout le calcul lourd
 * du geste vit ici, JAMAIS sur le fil principal (consigne de la garde de T1 : pas
 * de Worker = pas de ColorDrop, refus annoncé) :
 *  - la CARTE des zones de la vue, à l'appui sur la pastille (≈ 100 ms sur une
 *    vue dense, 56 Mo à 4 Mpx) ;
 *  - l'APERÇU sous la goutte, quand l'étiquette sous la pointe change ;
 *  - le RÉGLAGE du maintien (T5) : la carte refaite avec un autre seuil ou une
 *    autre fermeture, sur le lot gardé, et l'aperçu de la zone de la goutte ;
 *  - la ZONE à poser au relâché, son créneau d'ordre (spec § 3.2) et ses
 *    TRIANGLES — 12 à 15 ms pour 5 000 sommets au fil principal (mesure de T3),
 *    calculés ici avec le même `earcut` que Pixi réexporte (le paquet `earcut`
 *    lui-même, que `pixi.js` importe — importer `pixi.js` ici embarquerait tout
 *    le moteur dans le Worker), sur le tampon f32 même qui deviendra `anneaux` :
 *    le fil principal range le résultat dans son cache (`amorcerTriangulation`).
 *
 * Le noyau est le MÊME module que celui que le banc de T1 mesure en Node (leçon
 * n°66) ; `centerlineFor` y vient de `tessellate.ts`, importé — la forme d'encre
 * de l'écran, pas une copie. Le drapeau `?pression=v1` de `tessellate.ts` se lit
 * sur `location.search`, ici l'URL du Worker : le fil principal l'y recopie
 * (T0 § 6), et la carte rend ce qu'elle a lu (`requete`) pour que le banc le voie.
 *
 * UNE carte à la fois : une demande `carte` remplace la précédente, `liberer` la
 * rend. Le lot est GARDÉ avec elle (ses tampons ont été transférés) : la graine
 * d'un aplat refait la carte avec une autre couleur sans rien redemander.
 */

interface PorteeWorker {
  onmessage: ((ev: MessageEvent<DemandeCarte>) => void) | null
  postMessage(message: ReponseCarte, options?: { transfer?: Transferable[] }): void
}
const portee = self as unknown as PorteeWorker

let gen = -1
let lot: LotSource | null = null
let reglages: ReglagesCarte | null = null
let carte: Carte | null = null
/** L'étiquette du dernier aperçu rendu (−1 = aucun) : même étiquette, même zone. */
let dernierApercu = -1

/** Les triangles d'anneaux (x, y bout à bout, débuts en sommets) — `earcut` à
 * trous, exactement l'appel de `trianglesAplat` (`aplat-rendu.ts`). */
function trianguler(anneaux: Float32Array, debuts: Uint32Array): Uint32Array {
  let trous: number[] | undefined
  if (debuts.length > 2) {
    trous = []
    for (let k = 1; k + 1 < debuts.length; k++) trous.push(debuts[k]!)
  }
  return Uint32Array.from(earcut(anneaux, trous, 2))
}

function refaireCarte(r: ReglagesCarte): void {
  reglages = r
  carte = calculerCarte(lot!, r)
  dernierApercu = -1
}

const memeGraine = (a: readonly number[], b: readonly number[]): boolean => a[0] === b[0] && a[1] === b[1] && a[2] === b[2]

portee.onmessage = (ev) => {
  const d = ev.data
  try {
    if (d.type === 'liberer') {
      lot = null
      reglages = null
      carte = null
      dernierApercu = -1
      return
    }
    if (d.type === 'carte') {
      const t0 = performance.now()
      gen = d.gen
      lot = d.lot
      refaireCarte(d.reglages)
      const c = carte!
      portee.postMessage({
        type: 'carte',
        gen,
        ms: performance.now() - t0,
        nZones: c.nZones,
        objetsRasterises: c.objetsRasterises,
        objetsNonFinis: c.objetsNonFinis,
        pixels: c.w * c.h,
        requete: location.search,
      })
      return
    }
    // survol et graine : une carte de CETTE génération, ou rien
    if (d.gen !== gen || carte === null || lot === null || reglages === null) return
    if (d.type === 'survol') {
      const cle = etiquetteEn(carte, d.x, d.y)
      if (cle === dernierApercu) {
        portee.postMessage({ type: 'apercu', gen, cle, etat: 'zone', meme: true, positions: null, indices: null })
        return
      }
      dernierApercu = cle
      const r = zoneDeLaGraine(carte, d.x, d.y, null)
      if (r.etat !== 'zone') {
        portee.postMessage({ type: 'apercu', gen, cle, etat: r.etat, meme: false, positions: null, indices: null })
        return
      }
      const indices = trianguler(r.anneaux, r.debuts)
      portee.postMessage(
        { type: 'apercu', gen, cle, etat: 'zone', meme: false, positions: r.anneaux, indices },
        { transfer: [r.anneaux.buffer as ArrayBuffer, indices.buffer as ArrayBuffer] },
      )
      return
    }
    if (d.type === 'reglage') {
      // T5 : la carte refaite avec le réglage du maintien, la zone de la goutte
      // rendue ENTIÈRE (les étiquettes ont changé avec la carte)
      const t0 = performance.now()
      refaireCarte({ ...reglages, seuil: d.seuil, fermeture: d.fermeture, ...(d.graine !== null && d.graine !== undefined ? { graine: d.graine } : {}) })
      const c = carte!
      const reglage = { seuil: d.seuil, fermeture: d.fermeture, ms: performance.now() - t0 }
      const cle = etiquetteEn(c, d.x, d.y)
      dernierApercu = cle
      const r = zoneDeLaGraine(c, d.x, d.y, null)
      if (r.etat !== 'zone') {
        portee.postMessage({ type: 'apercu', gen, cle, etat: r.etat, meme: false, positions: null, indices: null, reglage })
        return
      }
      const indices = trianguler(r.anneaux, r.debuts)
      portee.postMessage(
        { type: 'apercu', gen, cle, etat: 'zone', meme: false, positions: r.anneaux, indices, reglage },
        { transfer: [r.anneaux.buffer as ArrayBuffer, indices.buffer as ArrayBuffer] },
      )
      return
    }
    // d.type === 'graine'
    const t0 = performance.now()
    if (d.graine !== null && !memeGraine(d.graine, reglages.graine)) refaireCarte({ ...reglages, graine: d.graine })
    const c = carte!
    const vide = (etat: Extract<ReponseCarte, { type: 'zone' }>['etat']): ReponseCarte => ({
      type: 'zone', gen, etat, anneaux: null, debuts: null, indices: null,
      lo: -Infinity, hi: Infinity, bord: false, aireVue: 0, ms: performance.now() - t0, sondes: 0,
    })
    const r0 = zoneDeLaGraine(c, d.x, d.y, d.versSortie)
    if (r0.etat !== 'zone') {
      portee.postMessage(vide(r0.etat))
      return
    }
    if (d.aplat !== undefined || d.cible >= 0) {
      // l'aplat visé hors du lot (T7) : un lot d'UN objet, sur le cadre de la carte
      const m = d.aplat !== undefined
        ? zoneRecouvreAplat(c, { cadre: lot.cadre, points: d.aplat.points, debuts: Uint32Array.of(0, d.aplat.points.length / 3), versVue: d.aplat.versVue }, 0, r0.etiquette)
        : zoneRecouvreAplat(c, lot, d.cible, r0.etiquette)
      if (zoneEstAplat(m)) {
        portee.postMessage(vide('recolorer'))
        return
      }
    }
    const cr = creneauDOrdre(c, lot, r0.etiquette, r0.boite)
    // CRÉNEAU VIDE (R1) : l'aplat ne peut pas passer sous son encre sans qu'une
    // gomme plus récente le troue — le repli le pose au-dessus, frontière au BORD
    const bord = !(cr.lo < cr.hi)
    const r = bord ? zoneDeLaGraine(c, d.x, d.y, d.versSortie, true) : r0
    if (r.etat !== 'zone') {
      portee.postMessage(vide(r.etat))
      return
    }
    const indices = trianguler(r.anneaux, r.debuts)
    portee.postMessage(
      {
        type: 'zone', gen, etat: 'zone', anneaux: r.anneaux, debuts: r.debuts, indices,
        lo: cr.lo, hi: cr.hi, bord, aireVue: r.aireVue, ms: performance.now() - t0, sondes: cr.sondes,
      },
      { transfer: [r.anneaux.buffer as ArrayBuffer, r.debuts.buffer as ArrayBuffer, indices.buffer as ArrayBuffer] },
    )
  } catch (e) {
    portee.postMessage({ type: 'erreur', gen: 'gen' in d ? d.gen : gen, message: e instanceof Error ? e.message : String(e) })
  }
}
