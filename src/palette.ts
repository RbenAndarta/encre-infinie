/**
 * Palette 6 couleurs (pastilles DOM + touches 1-6). Entièrement hors du
 * chemin chaud : ne fait que changer la couleur courante.
 */

export const COULEURS = [
  '#1c1c1e', // encre
  '#e04a3f', // rouge
  '#2662d9', // bleu
  '#2e9245', // vert
  '#f2a33c', // orange
  '#f7f5f0', // blanc papier (utile pour dessiner dans l'encre)
] as const

export function installPalette(onChange: (color: string) => void): void {
  const host = document.getElementById('palette') as HTMLDivElement
  const buttons: HTMLButtonElement[] = []

  const select = (i: number): void => {
    for (let j = 0; j < buttons.length; j++) {
      buttons[j]!.classList.toggle('actif', j === i)
    }
    onChange(COULEURS[i]!)
  }

  COULEURS.forEach((c, i) => {
    const b = document.createElement('button')
    b.style.background = c
    b.title = `couleur ${i + 1}`
    b.addEventListener('pointerdown', (e) => {
      e.stopPropagation()
      e.preventDefault()
      select(i)
    })
    host.appendChild(b)
    buttons.push(b)
  })

  window.addEventListener('keydown', (e) => {
    const n = Number(e.key)
    if (n >= 1 && n <= COULEURS.length) select(n - 1)
  })

  select(0)
}
