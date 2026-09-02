/**
 * PRIMITIVES GÉOMÉTRIQUES — le générateur COMMUN de formes du projet.
 *
 * POURQUOI CE MODULE EXISTE. Avant lui, le dépôt produisait les mêmes formes à
 * trois endroits : les générateurs de `quickshape.ts`, son `polyPoints` privé,
 * et le `marqueePoly` de `main.ts` avec sa propre ellipse. Un quatrième
 * allait naître avec le parseur de chemins SVG de l'API. C'est exactement le
 * motif de la leçon n°66 — deux constructeurs de la même chose, un correctif
 * posé sur un seul, et la divergence est acquise sans que rien ne la signale.
 *
 * ⚠️ CE MODULE N'A PAS D'UNITÉ, et c'est sa règle de fond (leçon n°50). Ses
 * entrées et ses sorties sont des nombres dans le repère de l'APPELANT : px
 * écran pour la marquee, px de dessin pour l'API, peu importe. Il n'importe
 * ni la caméra, ni le moteur, ni un état de session, et il ne doit JAMAIS le
 * faire — un générateur qui lirait le zoom ne saurait plus servir un repère
 * profond, qui est tout l'intérêt du référentiel local.
 *
 * ⚠️ CE MODULE N'ALLOUE QUE CE QU'IL REND. Les quatre fonctions ci-dessous
 * rendent un `number[][]` neuf, et c'est tout ce qu'elles allouent. La marquee
 * de sélection, elle, est appelée jusqu'à 120 fois par seconde pendant un
 * glisser et ne peut pas s'offrir une allocation par frame : elle recevra des
 * variantes `…Plat`, qui écrivent dans un tableau fourni par l'appelant et
 * n'allouent rien. Elles n'existent pas encore — ce paragraphe dit où elles
 * iront, il ne décrit pas du code d'aujourd'hui.
 *
 * ⚠️ LES QUATRE CORPS SONT DÉPLACÉS DEPUIS `quickshape.ts`, PAS RÉÉCRITS
 * (leçon n°96) : pas une opération flottante, pas un parenthésage, pas une
 * constante n'a bougé. Le banc `bancs/banc-primitives.mjs` le prouve contre un
 * témoin d'empreinte relevé AVANT le déplacement, sur un `src` propre.
 */

export function linePoints(x0: number, y0: number, x1: number, y1: number, press: number): number[][] {
  const out: number[][] = []
  for (let i = 0; i <= 16; i++) {
    out.push([x0 + ((x1 - x0) * i) / 16, y0 + ((y1 - y0) * i) / 16, press])
  }
  return out
}

export function ellipsePoints(
  ex: number,
  ey: number,
  rx: number,
  ry: number,
  a0: number,
  dir: number,
  press: number,
  rot = 0,
): number[][] {
  const cr = Math.cos(rot)
  const sr = Math.sin(rot)
  const out: number[][] = []
  for (let i = 0; i <= 64; i++) {
    const a = a0 + dir * (i / 64) * Math.PI * 2
    const px = Math.cos(a) * rx
    const py = Math.sin(a) * ry
    out.push([ex + px * cr - py * sr, ey + px * sr + py * cr, press])
  }
  return out
}

/** Échantillonne un arc de cercle. */
export function arcPoints(
  cx: number,
  cy: number,
  r: number,
  a0: number,
  a1: number,
  press: number,
): number[][] {
  const out: number[][] = []
  for (let i = 0; i <= 48; i++) {
    const a = a0 + ((a1 - a0) * i) / 48
    out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, press])
  }
  return out
}

/** Échantillonne une suite de sommets en points de trait (16 par segment, la
 * densité de `linePoints`). */
export function polyPoints(sommets: number[][], ferme: boolean, press: number): number[][] {
  const out: number[][] = []
  const n = sommets.length
  const fin = ferme ? n : n - 1
  for (let s = 0; s < fin; s++) {
    const a = sommets[s]!
    const b = sommets[(s + 1) % n]!
    for (let i = 0; i < 16; i++) {
      out.push([a[0]! + ((b[0]! - a[0]!) * i) / 16, a[1]! + ((b[1]! - a[1]!) * i) / 16, press])
    }
  }
  const dernier = ferme ? sommets[0]! : sommets[n - 1]!
  out.push([dernier[0]!, dernier[1]!, press])
  return out
}
