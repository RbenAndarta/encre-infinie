import type { BrushKind } from './types'

/**
 * Coquille d'interface façon Procreate (DOM, hors chemin chaud) :
 * barre haute (édition à gauche, peinture à droite), sidebar
 * Taille/Modify/Opacité + Undo/Redo (maintien = rafale), popover brosses.
 * Un seul popover ouvert à la fois (brosses / couleur / calques).
 * Raccourcis : p/b/t/h brosses, e gomme, s/v lasso.
 */

export type ToolKind = BrushKind | 'eraser' | 'lasso' | 'cut'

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
  pen: { label: '✒︎', title: 'Stylo (p)', min: 2, max: 12, step: 0.5, def: 6, thinning: 0.6, defPressure: true, defOpacity: 1, defStreamline: 0.3, taperStart: 0.6, taperEnd: 1.4 },
  paint: { label: '🖌', title: 'Pinceau (b)', min: 4, max: 32, step: 0.5, def: 12, thinning: 0.8, defPressure: true, defOpacity: 1, defStreamline: 0.4, taperStart: 0.8, taperEnd: 2 },
  tech: { label: '⊙', title: 'Stylo technique (t)', min: 1, max: 25, step: 2, def: 5, thinning: 0.5, defPressure: false, defOpacity: 1, defStreamline: 0.25, taperStart: 0, taperEnd: 0 },
  highlight: { label: '▮', title: 'Surligneur (h)', min: 10, max: 48, step: 1, def: 22, thinning: 0.45, defPressure: true, defOpacity: 0.45, defStreamline: 0.3, taperStart: 0, taperEnd: 0 },
}

/** Forme de la GOMME (vague 4.1) : une brosse à part entière, réglable comme
 * les autres. Taper 0 / embout rond pour l'instant (taper réglable = vague 4.3 ;
 * opacité/force de gomme partielle = vague 4.4). */
const ERASER_DEF = { min: 6, max: 60, step: 1, def: 14, thinning: 0.3, taperStart: 0, taperEnd: 0, tip: 'round' as const }

const NOMS: Record<ToolKind, string> = {
  pen: 'Stylo',
  paint: 'Pinceau',
  tech: 'Technique',
  highlight: 'Surligneur',
  eraser: 'Gomme',
  lasso: 'Lasso',
  cut: 'Cutter',
}

const KEYS: Record<string, ToolKind> = {
  p: 'pen',
  b: 'paint',
  t: 'tech',
  h: 'highlight',
  e: 'eraser',
  v: 'lasso',
  s: 'lasso',
  // PAS `k` : c'est déjà le verrou d'épaisseur (main.ts, « k : verrou
  // épaisseur » dans l'aide en bas d'écran). Les deux écouteurs sont sur
  // `window` et aucun n'arrête la propagation — choisir la lame au clavier
  // basculait donc AUSSI un mode de dessin persistant, sans indicateur, qui
  // change le rendu de tous les traits suivants (relevé par la garde).
  // `x` pour la même raison que ⌘X : couper.
  x: 'cut',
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

export interface ShellHooks {
  onUndo(): void
  onRedo(): void
  /** Arme la pipette pour le prochain clic sur le canvas. */
  onPipette(): void
}

const POPOVERS = ['brosses', 'palette', 'calques'] as const

/** Un seul popover ouvert à la fois (comportement Procreate). */
export function togglePopover(id: (typeof POPOVERS)[number] | null): void {
  for (const p of POPOVERS) {
    const el = document.getElementById(p)!
    if (p === id) el.classList.toggle('ouvert')
    else el.classList.remove('ouvert')
  }
}

export class Tools {
  tool: ToolKind = 'pen'
  settings: Record<BrushKind, BrushSettings> = {
    pen: defaultsFor('pen'),
    paint: defaultsFor('paint'),
    tech: defaultsFor('tech'),
    highlight: defaultsFor('highlight'),
  }
  /** Réglages PROPRES de la gomme (vague 4.1) — la gomme est une brosse
   * indépendante : sa taille/pression/streamline ne suivent pas la brosse de
   * peinture. `opacity` n'est PAS utilisée (opacité de gomme = vague 4.4). */
  eraserSettings: BrushSettings = { size: 14, opacity: 1, pressure: true, streamline: 0.3 }
  /** Compat lecture (curseur/hit dans main.ts) : alias de la taille de gomme. */
  get eraserSize(): number {
    return this.eraserSettings.size
  }
  /** Gomme : « pixel » (efface au passage, façon Procreate) ou « trait »
   * (retire le trait entier — le mode vectoriel historique). */
  eraserMode: 'pixel' | 'stroke' = 'pixel'

  private lastBrush: BrushKind = 'pen'
  private brushButtons = new Map<BrushKind, HTMLButtonElement>()
  private topBrush!: HTMLButtonElement
  private topEraser!: HTMLButtonElement
  private topSelect!: HTMLButtonElement
  private topCutter!: HTMLButtonElement
  private topTransform!: HTMLButtonElement
  private sizeSlider!: HTMLInputElement
  private opacitySlider!: HTMLInputElement
  private streamlineSlider!: HTMLInputElement
  private pressureBtn!: HTMLButtonElement
  private sideSize!: HTMLInputElement
  private sideOpacity!: HTMLInputElement
  private nameEl!: HTMLDivElement
  private eraserRow!: HTMLDivElement
  private eraserPixelBtn!: HTMLButtonElement
  private eraserStrokeBtn!: HTMLButtonElement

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
    if (kind === 'eraser') {
      // La gomme = vraie brosse : profil tiré de ses propres réglages (4.1).
      // Opacité = pleine (soft eraser → vague 4.4). Taper = 0 (→ vague 4.3).
      const s = this.eraserSettings
      return {
        size: s.size,
        thinning: s.pressure ? ERASER_DEF.thinning : 0,
        alpha: 1,
        pressureOn: s.pressure,
        streamline: s.streamline,
        taperStart: ERASER_DEF.taperStart,
        taperEnd: ERASER_DEF.taperEnd,
        tip: ERASER_DEF.tip,
      }
    }
    if (kind === 'lasso' || kind === 'cut') {
      return { size: 6, thinning: 0, alpha: 1, pressureOn: false, streamline: 0, taperStart: 0, taperEnd: 0, tip: 'round' }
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

  install(onChange: () => void, shell: ShellHooks): void {
    const press = (el: HTMLElement, fn: () => void): void => {
      el.addEventListener('pointerdown', (ev) => {
        ev.stopPropagation()
        ev.preventDefault()
        fn()
      })
    }

    // ——— barre haute ———
    this.topBrush = document.getElementById('btn-brosse') as HTMLButtonElement
    this.topEraser = document.getElementById('btn-gomme') as HTMLButtonElement
    this.topSelect = document.getElementById('btn-selection') as HTMLButtonElement
    this.topCutter = document.getElementById('btn-cutter') as HTMLButtonElement
    this.topTransform = document.getElementById('btn-transform') as HTMLButtonElement
    press(this.topBrush, () => {
      // façon Procreate : re-taper l'outil actif ouvre sa bibliothèque
      if (this.tool === this.lastBrush || this.tool === 'eraser') {
        if (this.isBrush()) togglePopover('brosses')
        else this.select(this.lastBrush, onChange)
      } else this.select(this.lastBrush, onChange)
      if (this.isBrush() && this.tool !== this.lastBrush) togglePopover(null)
    })
    press(this.topEraser, () => {
      if (this.tool === 'eraser') togglePopover('brosses')
      else this.select('eraser', onChange)
    })
    press(this.topSelect, () => this.select('lasso', onChange))
    press(this.topCutter, () => this.select('cut', onChange))
    press(this.topTransform, () => this.select('lasso', onChange))
    press(document.getElementById('btn-calques')!, () => togglePopover('calques'))
    press(document.getElementById('btn-couleur')!, () => togglePopover('palette'))

    // ——— sidebar : taille / pipette / opacité + undo-redo rafale ———
    this.sideSize = document.getElementById('curseur-taille') as HTMLInputElement
    this.sideOpacity = document.getElementById('curseur-opacite') as HTMLInputElement
    for (const s of [this.sideSize, this.sideOpacity]) {
      s.addEventListener('pointerdown', (ev) => ev.stopPropagation())
    }
    this.sideSize.addEventListener('input', () => {
      const v = Number(this.sideSize.value)
      if (this.tool === 'eraser') this.eraserSettings.size = v
      else if (this.tool !== 'lasso' && this.tool !== 'cut') this.settings[this.tool].size = v
      this.refreshControls()
      onChange()
    })
    this.sideOpacity.addEventListener('input', () => {
      if (this.isBrush()) {
        this.settings[this.tool as BrushKind].opacity = Number(this.sideOpacity.value)
        this.refreshControls()
        onChange()
      }
    })
    press(document.getElementById('btn-modify')!, () => shell.onPipette())

    // maintien = rafale (350 ms puis toutes les 90 ms), façon Procreate
    const rafale = (el: HTMLElement, fn: () => void): void => {
      let delay: ReturnType<typeof setTimeout> | null = null
      let rep: ReturnType<typeof setInterval> | null = null
      const stop = (): void => {
        if (delay !== null) clearTimeout(delay)
        if (rep !== null) clearInterval(rep)
        delay = null
        rep = null
      }
      el.addEventListener('pointerdown', (ev) => {
        ev.stopPropagation()
        ev.preventDefault()
        stop() // un second doigt ne doit jamais orpheliner les timers
        fn()
        delay = setTimeout(() => {
          rep = setInterval(fn, 90)
        }, 350)
      })
      el.addEventListener('pointerup', stop)
      el.addEventListener('pointerleave', stop)
      el.addEventListener('pointercancel', stop)
    }
    rafale(document.getElementById('btn-undo')!, shell.onUndo)
    rafale(document.getElementById('btn-redo')!, shell.onRedo)

    // ——— popover brosses ———
    const host = document.getElementById('brosses') as HTMLDivElement
    const grid = document.createElement('div')
    grid.className = 'grille'
    for (const kind of ['pen', 'paint', 'tech', 'highlight'] as BrushKind[]) {
      const b = document.createElement('button')
      b.textContent = BRUSHES[kind].label
      b.title = BRUSHES[kind].title
      press(b, () => this.select(kind, onChange))
      grid.appendChild(b)
      this.brushButtons.set(kind, b)
    }
    host.appendChild(grid)

    const reglage = (libelle: string, titre: string): HTMLInputElement => {
      const row = document.createElement('div')
      row.className = 'reglage'
      const lab = document.createElement('label')
      lab.textContent = libelle
      lab.title = titre
      const input = document.createElement('input')
      input.type = 'range'
      input.title = titre
      input.addEventListener('pointerdown', (ev) => ev.stopPropagation())
      row.append(lab, input)
      host.appendChild(row)
      return input
    }
    this.sizeSlider = reglage('Taille', 'Taille du trait')
    this.opacitySlider = reglage('Opacité', 'Opacité de la brosse')
    this.opacitySlider.min = '0.05'
    this.opacitySlider.max = '1'
    this.opacitySlider.step = '0.05'
    this.streamlineSlider = reglage('Lissage', 'StreamLine — lissage du tracé')
    this.streamlineSlider.min = '0'
    this.streamlineSlider.max = '0.75'
    this.streamlineSlider.step = '0.05'
    this.sizeSlider.addEventListener('input', () => {
      const v = Number(this.sizeSlider.value)
      if (this.tool === 'eraser') this.eraserSettings.size = v
      else if (this.tool !== 'lasso' && this.tool !== 'cut') this.settings[this.tool].size = v
      this.refreshControls()
      onChange()
    })
    this.opacitySlider.addEventListener('input', () => {
      if (this.isBrush()) {
        this.settings[this.tool as BrushKind].opacity = Number(this.opacitySlider.value)
        this.refreshControls()
        onChange()
      }
    })
    this.streamlineSlider.addEventListener('input', () => {
      const v = Number(this.streamlineSlider.value)
      if (this.tool === 'eraser') this.eraserSettings.streamline = v
      else if (this.isBrush()) this.settings[this.tool as BrushKind].streamline = v
      else return
      onChange()
    })

    // mode de gomme (visible quand la gomme est active)
    this.eraserRow = document.createElement('div')
    this.eraserRow.className = 'reglage'
    const eraserLab = document.createElement('label')
    eraserLab.textContent = 'Gomme'
    eraserLab.title = 'Mode de la gomme'
    this.eraserPixelBtn = document.createElement('button')
    this.eraserPixelBtn.textContent = 'Pixel'
    this.eraserPixelBtn.title = 'Efface au passage, comme un pinceau (façon Procreate)'
    this.eraserStrokeBtn = document.createElement('button')
    this.eraserStrokeBtn.textContent = 'Trait'
    this.eraserStrokeBtn.title = 'Retire le trait entier touché (gomme vectorielle)'
    for (const [btn, mode] of [
      [this.eraserPixelBtn, 'pixel'],
      [this.eraserStrokeBtn, 'stroke'],
    ] as Array<[HTMLButtonElement, 'pixel' | 'stroke']>) {
      btn.style.cssText = 'flex:1;padding:4px 0;background:var(--surface);font-size:12px'
      press(btn, () => {
        this.eraserMode = mode
        this.refreshControls()
        onChange()
      })
    }
    this.eraserRow.append(eraserLab, this.eraserPixelBtn, this.eraserStrokeBtn)
    host.appendChild(this.eraserRow)

    const pied = document.createElement('div')
    pied.className = 'pied'
    this.nameEl = document.createElement('div')
    this.nameEl.className = 'nom-outil'
    this.pressureBtn = document.createElement('button')
    this.pressureBtn.textContent = '✑ pression'
    this.pressureBtn.title = 'Pression → épaisseur (on/off)'
    press(this.pressureBtn, () => {
      if (this.tool === 'eraser') {
        this.eraserSettings.pressure = !this.eraserSettings.pressure
        this.refreshControls()
        onChange()
        return
      }
      if (!this.isBrush()) return
      const kind = this.tool as BrushKind
      this.settings[kind].pressure = !this.settings[kind].pressure
      this.refreshControls()
      onChange()
    })
    pied.append(this.nameEl, this.pressureBtn)
    host.appendChild(pied)

    // ——— raccourcis clavier outils ———
    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) return
      const kind = KEYS[e.key]
      if (kind) this.select(kind, onChange)
    })

    this.select('pen', onChange)
  }

  private isBrush(): boolean {
    return this.tool !== 'eraser' && this.tool !== 'lasso' && this.tool !== 'cut'
  }

  private select(kind: ToolKind, onChange: () => void): void {
    this.tool = kind
    if (this.isBrush()) this.lastBrush = kind as BrushKind
    for (const [k, b] of this.brushButtons) b.classList.toggle('actif', k === kind)
    this.topBrush.classList.toggle('actif', this.isBrush())
    this.topEraser.classList.toggle('actif', kind === 'eraser')
    this.topSelect.classList.toggle('actif', kind === 'lasso')
    this.topCutter.classList.toggle('actif', kind === 'cut')
    this.topTransform.classList.toggle('actif', kind === 'lasso')
    this.refreshControls()
    onChange()
  }

  private refreshControls(): void {
    const kind = this.tool
    this.nameEl.textContent = NOMS[kind]
    // sidebar : reflète l'outil courant
    if (kind === 'eraser') {
      this.sideSize.min = '6'
      this.sideSize.max = '60'
      this.sideSize.step = '1'
      this.sideSize.value = String(this.eraserSize)
      this.sideOpacity.disabled = true
    } else if (kind !== 'lasso' && kind !== 'cut') {
      const d = BRUSHES[kind]
      const s = this.settings[kind]
      this.sideSize.min = String(d.min)
      this.sideSize.max = String(d.max)
      this.sideSize.step = String(d.step)
      this.sideSize.value = String(s.size)
      this.sideOpacity.disabled = false
      this.sideOpacity.value = String(s.opacity)
    }
    // popover : mêmes valeurs
    this.eraserRow.style.display = kind === 'eraser' ? '' : 'none'
    if (kind === 'eraser') {
      this.eraserPixelBtn.classList.toggle('actif', this.eraserMode === 'pixel')
      this.eraserStrokeBtn.classList.toggle('actif', this.eraserMode === 'stroke')
      this.sizeSlider.min = String(ERASER_DEF.min)
      this.sizeSlider.max = String(ERASER_DEF.max)
      this.sizeSlider.step = String(ERASER_DEF.step)
      this.sizeSlider.value = String(this.eraserSettings.size)
      // opacité de gomme = vague 4.4 ; les autres réglages sont vivants (4.1)
      this.opacitySlider.disabled = true
      this.streamlineSlider.disabled = false
      this.streamlineSlider.value = String(this.eraserSettings.streamline)
      this.pressureBtn.style.visibility = ''
      this.pressureBtn.classList.toggle('actif', this.eraserSettings.pressure)
    } else if (kind !== 'lasso' && kind !== 'cut') {
      const d = BRUSHES[kind]
      const s = this.settings[kind]
      this.sizeSlider.min = String(d.min)
      this.sizeSlider.max = String(d.max)
      this.sizeSlider.step = String(d.step)
      this.sizeSlider.value = String(s.size)
      this.opacitySlider.disabled = false
      this.opacitySlider.value = String(s.opacity)
      this.streamlineSlider.disabled = false
      this.streamlineSlider.value = String(s.streamline)
      this.pressureBtn.style.visibility = ''
      this.pressureBtn.classList.toggle('actif', s.pressure)
    }
  }
}
