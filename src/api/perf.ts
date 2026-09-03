/**
 * LE CHRONO — l'instrument de mesure de la façade (`perf.mesurer`).
 *
 * Il est alimenté par le ticker de drainage, donc il voit CHAQUE frame, file
 * vide comprise. Une fenêtre glissante de 2 048 horodatages suffit à couvrir
 * 17 s à 120 Hz, et elle est allouée UNE fois : rien n'est créé par frame.
 */

const CAPACITE = 2048

export interface Mesure {
  frames: number
  fps: number
  frameMaxMs: number
  framesSautees: number
  commandesDrainees: number
}

export class Chrono {
  private t = new Float64Array(CAPACITE)
  private n = 0
  private tete = 0

  /** Appelé une fois par frame, en tête du ticker de drainage. */
  frame(nowMs: number): void {
    this.t[this.tete] = nowMs
    this.tete = (this.tete + 1) % CAPACITE
    if (this.n < CAPACITE) this.n++
  }

  /**
   * Les frames tombées dans `[depuisMs, jusquaMs]`, et la PIRE d'entre elles.
   * `frameMaxMs` est un intervalle entre deux horodatages consécutifs : il vaut
   * donc pour la frame qui SE TERMINE au second, ce qui est la grandeur que le
   * HUD affiche.
   */
  fenetre(depuisMs: number, jusquaMs: number): { frames: number; frameMaxMs: number } {
    let frames = 0
    let pire = 0
    for (let k = 1; k < this.n; k++) {
      const i = (this.tete - 1 - k + CAPACITE * 2) % CAPACITE
      const j = (i + 1) % CAPACITE
      const a = this.t[i]!
      const b = this.t[j]!
      if (b < depuisMs || a > jusquaMs) continue
      frames++
      const dt = b - a
      if (dt > pire) pire = dt
    }
    return { frames, frameMaxMs: Math.round(pire * 100) / 100 }
  }
}
