/**
 * LES CONVERSIONS TSV ↔ RVB, SANS DOM (image-T8b) — extraites de `palette.ts`, qui
 * les réexporte telles quelles : le Worker du décodeur les importe pour cuire les
 * ajustements des photos (`ajust-pur.ts`), et un module qui touche au DOM ne
 * s'importe pas dans un Worker. Une seule écriture, pour l'encre, le sélecteur et
 * les photos (leçon n°60).
 */

export function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const f = (n: number) => {
    const k = (n + h / 60) % 6
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1))
  }
  return [Math.round(f(5) * 255), Math.round(f(3) * 255), Math.round(f(1) * 255)]
}

/** RVB 0-255 → TSL. Une seule implémentation, appelée aussi par `hexToHsv` :
 * la vue Valeur écrit en RVB et l'en-tête en hexadécimal, deux portes sur le
 * même modèle — deux conversions séparées en feraient deux vérités. */
export function rgbToHsv(r255: number, g255: number, b255: number): [number, number, number] {
  const r = r255 / 255
  const g = g255 / 255
  const b = b255 / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const d = max - min
  let h = 0
  if (d > 0) {
    if (max === r) h = 60 * (((g - b) / d) % 6)
    else if (max === g) h = 60 * ((b - r) / d + 2)
    else h = 60 * ((r - g) / d + 4)
  }
  if (h < 0) h += 360
  return [h, max === 0 ? 0 : d / max, max]
}
