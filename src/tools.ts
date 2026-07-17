import type { BrushKind } from './types'

/**
 * Barre d'outils DOM (hors chemin chaud) : 4 brosses façon EP, gomme, lasso,
 * curseur de taille par outil. Raccourcis : p/b/t/h brosses, e gomme, v lasso.
 */

export type ToolKind = BrushKind | 'eraser' | 'lasso'

interface BrushDef {
  label: string
  title: string
  min: number
  max: number
  step: number
  def: number
}

/** Comportements façon EP : Pen stable, Paint Brush très sensible à la
 *  pression, Technical Pen constant (13 tailles), Highlighter translucide. */
const BRUSHES: Record<BrushKind, BrushDef> = {
  pen: { label: '✒︎', title: 'Stylo (p)', min: 2, max: 12, step: 0.5, def: 6 },
  paint: { label: '🖌', title: 'Pinceau (b)', min: 4, max: 32, step: 0.5, def: 12 },
  tech: { label: '⊙', title: 'Stylo technique (t)', min: 1, max: 25, step: 2, def: 5 },
  highlight: { label: '▮', title: 'Surligneur (h)', min: 10, max: 48, step: 1, def: 22 },
}

const KEYS: Record<string, ToolKind> = {
  p: 'pen',
  b: 'paint',
  t: 'tech',
  h: 'highlight',
  e: 'eraser',
  v: 'lasso',
}

export class Tools {
  tool: ToolKind = 'pen'
  sizes: Record<BrushKind, number> = {
    pen: BRUSHES.pen.def,
    paint: BRUSHES.paint.def,
    tech: BRUSHES.tech.def,
    highlight: BRUSHES.highlight.def,
  }
  eraserSize = 14

  private buttons = new Map<ToolKind, HTMLButtonElement>()
  private slider!: HTMLInputElement

  /** Paramètres de pinceau du trait à dessiner. */
  brushParams(): { size: number; thinning: number; alpha: number; pressureFromPen: boolean } {
    switch (this.tool) {
      case 'pen':
        return { size: this.sizes.pen, thinning: 0.35, alpha: 1, pressureFromPen: true }
      case 'paint':
        return { size: this.sizes.paint, thinning: 0.8, alpha: 1, pressureFromPen: true }
      case 'tech':
        return { size: this.sizes.tech, thinning: 0, alpha: 1, pressureFromPen: false }
      case 'highlight':
        return { size: this.sizes.highlight, thinning: 0, alpha: 0.45, pressureFromPen: false }
      default:
        return { size: this.sizes.pen, thinning: 0.35, alpha: 1, pressureFromPen: true }
    }
  }

  install(onChange: () => void): void {
    const host = document.getElementById('toolbar') as HTMLDivElement

    const defs: Array<[ToolKind, string, string]> = [
      ['pen', BRUSHES.pen.label, BRUSHES.pen.title],
      ['paint', BRUSHES.paint.label, BRUSHES.paint.title],
      ['tech', BRUSHES.tech.label, BRUSHES.tech.title],
      ['highlight', BRUSHES.highlight.label, BRUSHES.highlight.title],
      ['eraser', '◌', 'Gomme — efface au passage (e)'],
      ['lasso', '⬡', 'Lasso — sélection / déplacement / suppr. (v)'],
    ]
    for (const [kind, label, title] of defs) {
      const b = document.createElement('button')
      b.textContent = label
      b.title = title
      b.addEventListener('pointerdown', (ev) => {
        ev.stopPropagation()
        ev.preventDefault()
        this.select(kind, onChange)
      })
      host.appendChild(b)
      this.buttons.set(kind, b)
    }

    this.slider = document.createElement('input')
    this.slider.type = 'range'
    this.slider.title = 'Taille'
    this.slider.addEventListener('input', () => {
      const v = Number(this.slider.value)
      if (this.tool === 'eraser') this.eraserSize = v
      else if (this.tool !== 'lasso') this.sizes[this.tool] = v
      onChange()
    })
    this.slider.addEventListener('pointerdown', (ev) => ev.stopPropagation())
    host.appendChild(this.slider)

    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const t = KEYS[e.key]
      if (t) this.select(t, onChange)
    })

    this.select('pen', onChange)
  }

  private select(kind: ToolKind, onChange: () => void): void {
    this.tool = kind
    for (const [k, b] of this.buttons) b.classList.toggle('actif', k === kind)
    if (kind === 'lasso') {
      this.slider.style.display = 'none'
    } else {
      this.slider.style.display = ''
      if (kind === 'eraser') {
        this.slider.min = '6'
        this.slider.max = '60'
        this.slider.step = '1'
        this.slider.value = String(this.eraserSize)
      } else {
        const d = BRUSHES[kind]
        this.slider.min = String(d.min)
        this.slider.max = String(d.max)
        this.slider.step = String(d.step)
        this.slider.value = String(this.sizes[kind])
      }
    }
    onChange()
  }
}
