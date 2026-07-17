import type { BrushKind } from './types'

/**
 * Barre d'outils DOM (hors chemin chaud) : 4 brosses façon EP, gomme, lasso.
 * Chaque brosse a ses réglages (esprit Procreate) : taille, opacité, et
 * pression activable/désactivable. Raccourcis : p/b/t/h brosses, e gomme,
 * v lasso.
 */

export type ToolKind = BrushKind | 'eraser' | 'lasso'

interface BrushDef {
  label: string
  title: string
  min: number
  max: number
  step: number
  def: number
  /** réponse à la pression quand elle est activée */
  thinning: number
  defPressure: boolean
  defOpacity: number
  defStreamline: number
  /** fuseaux d'extrémités (× la taille de brosse) */
  taperStart: number
  taperEnd: number
}

const BRUSHES: Record<BrushKind, BrushDef> = {
  pen: { label: '✒︎', title: 'Stylo (p)', min: 2, max: 12, step: 0.5, def: 6, thinning: 0.35, defPressure: true, defOpacity: 1, defStreamline: 0.3, taperStart: 0.6, taperEnd: 1.4 },
  paint: { label: '🖌', title: 'Pinceau (b)', min: 4, max: 32, step: 0.5, def: 12, thinning: 0.8, defPressure: true, defOpacity: 1, defStreamline: 0.4, taperStart: 0.8, taperEnd: 2 },
  tech: { label: '⊙', title: 'Stylo technique (t)', min: 1, max: 25, step: 2, def: 5, thinning: 0.5, defPressure: false, defOpacity: 1, defStreamline: 0.25, taperStart: 0, taperEnd: 0 },
  highlight: { label: '▮', title: 'Surligneur (h)', min: 10, max: 48, step: 1, def: 22, thinning: 0.45, defPressure: true, defOpacity: 0.45, defStreamline: 0.3, taperStart: 0, taperEnd: 0 },
}

const NOMS: Record<ToolKind, string> = {
  pen: 'Stylo',
  paint: 'Pinceau',
  tech: 'Technique',
  highlight: 'Surligneur',
  eraser: 'Gomme',
  lasso: 'Lasso',
}

const KEYS: Record<string, ToolKind> = {
  p: 'pen',
  b: 'paint',
  t: 'tech',
  h: 'highlight',
  e: 'eraser',
  v: 'lasso',
}

interface BrushSettings {
  size: number
  opacity: number
  pressure: boolean
  streamline: number
}

function defaultsFor(kind: BrushKind): BrushSettings {
  const d = BRUSHES[kind]
  return { size: d.def, opacity: d.defOpacity, pressure: d.defPressure, streamline: d.defStreamline }
}

export class Tools {
  tool: ToolKind = 'pen'
  settings: Record<BrushKind, BrushSettings> = {
    pen: defaultsFor('pen'),
    paint: defaultsFor('paint'),
    tech: defaultsFor('tech'),
    highlight: defaultsFor('highlight'),
  }
  eraserSize = 14

  private buttons = new Map<ToolKind, HTMLButtonElement>()
  private sizeSlider!: HTMLInputElement
  private opacitySlider!: HTMLInputElement
  private streamlineSlider!: HTMLInputElement
  private pressureBtn!: HTMLButtonElement
  private slidersRow!: HTMLDivElement
  private labelsRow!: HTMLDivElement
  private nameEl!: HTMLDivElement

  /** Paramètres du trait à dessiner avec l'outil courant. */
  brushParams(): {
    size: number
    thinning: number
    alpha: number
    pressureOn: boolean
    streamline: number
    taperStart: number
    taperEnd: number
    tip: 'round' | 'flat'
  } {
    const kind = this.tool
    if (kind === 'eraser' || kind === 'lasso') {
      return { size: this.settings.pen.size, thinning: 0.35, alpha: 1, pressureOn: true, streamline: 0.3, taperStart: 0, taperEnd: 0, tip: 'round' }
    }
    const s = this.settings[kind]
    const d = BRUSHES[kind]
    return {
      size: s.size,
      thinning: s.pressure ? d.thinning : 0,
      alpha: s.opacity,
      pressureOn: s.pressure,
      streamline: s.streamline,
      taperStart: d.taperStart * s.size,
      taperEnd: d.taperEnd * s.size,
      // embout rectangulaire du surligneur, rond partout ailleurs
      tip: kind === 'highlight' ? 'flat' : 'round',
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

    // pression on/off pour la brosse courante
    this.pressureBtn = document.createElement('button')
    this.pressureBtn.textContent = '✑'
    this.pressureBtn.title = 'Pression → épaisseur (on/off)'
    this.pressureBtn.addEventListener('pointerdown', (ev) => {
      ev.stopPropagation()
      ev.preventDefault()
      const kind = this.tool
      if (kind === 'eraser' || kind === 'lasso') return
      this.settings[kind].pressure = !this.settings[kind].pressure
      this.refreshControls()
      onChange()
    })
    host.appendChild(this.pressureBtn)

    // libellés T / O / L au-dessus des curseurs
    const labels = document.createElement('div')
    labels.className = 'labels'
    for (const [txt, title] of [
      ['T', 'Taille du trait'],
      ['O', 'Opacité'],
      ['L', 'Lissage (StreamLine)'],
    ] as const) {
      const sp = document.createElement('span')
      sp.textContent = txt
      sp.title = title
      labels.appendChild(sp)
    }
    host.appendChild(labels)
    this.labelsRow = labels

    // trois curseurs : taille + opacité + lissage
    this.slidersRow = document.createElement('div')
    this.slidersRow.className = 'sliders'
    this.sizeSlider = document.createElement('input')
    this.sizeSlider.type = 'range'
    this.sizeSlider.title = 'Taille du trait'
    this.sizeSlider.addEventListener('input', () => {
      const v = Number(this.sizeSlider.value)
      if (this.tool === 'eraser') this.eraserSize = v
      else if (this.tool !== 'lasso') this.settings[this.tool].size = v
      onChange()
    })
    this.opacitySlider = document.createElement('input')
    this.opacitySlider.type = 'range'
    this.opacitySlider.title = 'Opacité'
    this.opacitySlider.min = '0.05'
    this.opacitySlider.max = '1'
    this.opacitySlider.step = '0.05'
    this.opacitySlider.addEventListener('input', () => {
      if (this.tool !== 'eraser' && this.tool !== 'lasso') {
        this.settings[this.tool].opacity = Number(this.opacitySlider.value)
      }
      onChange()
    })
    this.streamlineSlider = document.createElement('input')
    this.streamlineSlider.type = 'range'
    this.streamlineSlider.title = 'Lissage (StreamLine)'
    this.streamlineSlider.min = '0'
    this.streamlineSlider.max = '0.75'
    this.streamlineSlider.step = '0.05'
    this.streamlineSlider.addEventListener('input', () => {
      if (this.tool !== 'eraser' && this.tool !== 'lasso') {
        this.settings[this.tool].streamline = Number(this.streamlineSlider.value)
      }
      onChange()
    })
    for (const s of [this.sizeSlider, this.opacitySlider, this.streamlineSlider]) {
      s.addEventListener('pointerdown', (ev) => ev.stopPropagation())
      this.slidersRow.appendChild(s)
    }
    host.appendChild(this.slidersRow)

    // nom de l'outil courant, en bas de la barre
    this.nameEl = document.createElement('div')
    this.nameEl.className = 'nom-outil'
    host.appendChild(this.nameEl)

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
    this.refreshControls()
    onChange()
  }

  private refreshControls(): void {
    const kind = this.tool
    this.nameEl.textContent = NOMS[kind]
    if (kind === 'lasso') {
      this.slidersRow.style.display = 'none'
      this.labelsRow.style.display = 'none'
      this.pressureBtn.style.display = 'none'
      return
    }
    this.slidersRow.style.display = ''
    this.labelsRow.style.display = kind === 'eraser' ? 'none' : ''
    if (kind === 'eraser') {
      this.pressureBtn.style.display = 'none'
      this.opacitySlider.style.display = 'none'
      this.streamlineSlider.style.display = 'none'
      this.sizeSlider.min = '6'
      this.sizeSlider.max = '60'
      this.sizeSlider.step = '1'
      this.sizeSlider.value = String(this.eraserSize)
      return
    }
    this.pressureBtn.style.display = ''
    this.opacitySlider.style.display = ''
    this.streamlineSlider.style.display = ''
    const d = BRUSHES[kind]
    const s = this.settings[kind]
    this.pressureBtn.classList.toggle('actif', s.pressure)
    this.sizeSlider.min = String(d.min)
    this.sizeSlider.max = String(d.max)
    this.sizeSlider.step = String(d.step)
    this.sizeSlider.value = String(s.size)
    this.opacitySlider.value = String(s.opacity)
    this.streamlineSlider.value = String(s.streamline)
  }
}
