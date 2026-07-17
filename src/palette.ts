/**
 * Couleurs (DOM, hors chemin chaud) : pastilles rapides (touches 1-6),
 * pastilles personnalisées (persistées en localStorage), et sélecteur
 * complet façon Procreate « Classic » : carré saturation/luminosité,
 * curseur de teinte, champ hexadécimal.
 */

export const COULEURS = [
  '#1c1c1e', // encre
  '#e04a3f', // rouge
  '#2662d9', // bleu
  '#2e9245', // vert
  '#f2a33c', // orange
  '#f7f5f0', // blanc papier (utile pour dessiner dans l'encre)
] as const

const LS_KEY = 'encre-palette-v1'

function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const f = (n: number) => {
    const k = (n + h / 60) % 6
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1))
  }
  return [Math.round(f(5) * 255), Math.round(f(3) * 255), Math.round(f(1) * 255)]
}

function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')
}

function hexToHsv(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return null
  const v0 = parseInt(m[1]!, 16)
  const r = ((v0 >> 16) & 255) / 255
  const g = ((v0 >> 8) & 255) / 255
  const b = (v0 & 255) / 255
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

export interface PaletteApi {
  setColor(color: string): void
  getColor(): string
}

export function installPalette(onChange: (color: string) => void): PaletteApi {
  const host = document.getElementById('palette') as HTMLDivElement
  let current: string = COULEURS[0]
  let customColors: string[] = []
  try {
    customColors = JSON.parse(localStorage.getItem(LS_KEY) ?? '[]') as string[]
  } catch {
    customColors = []
  }

  const swatch = document.createElement('button')
  swatch.id = 'couleur-actuelle'
  swatch.title = 'Couleur actuelle — clic : sélecteur complet'

  const dotsHost = document.createElement('div')
  dotsHost.className = 'pastilles'

  const setColor = (color: string): void => {
    current = color
    swatch.style.background = color
    for (const [c, b] of dotButtons) b.classList.toggle('actif', c === color)
    onChange(color)
  }

  const dotButtons = new Map<string, HTMLButtonElement>()
  const renderDots = (): void => {
    dotsHost.textContent = ''
    dotButtons.clear()
    const all = [...COULEURS, ...customColors]
    all.forEach((c, i) => {
      const b = document.createElement('button')
      b.style.background = c
      b.title = i < 6 ? `couleur ${i + 1}` : `${c} (clic droit : retirer)`
      b.addEventListener('pointerdown', (e) => {
        e.stopPropagation()
        e.preventDefault()
        if (e.button === 2) return
        setColor(c)
      })
      if (i >= 6) {
        b.addEventListener('contextmenu', (e) => {
          e.preventDefault()
          customColors = customColors.filter((x) => x !== c)
          localStorage.setItem(LS_KEY, JSON.stringify(customColors))
          renderDots()
        })
      }
      dotsHost.appendChild(b)
      dotButtons.set(c, b)
    })
    swatch.style.background = current
    const active = dotButtons.get(current)
    if (active) active.classList.add('actif')
  }

  // --- sélecteur complet (popover) ---
  const pop = document.createElement('div')
  pop.id = 'selecteur-couleur'
  pop.style.display = 'none'
  let hue = 210
  let sat = 0.8
  let val = 0.8

  const sv = document.createElement('canvas')
  sv.width = 200
  sv.height = 150
  const hueInput = document.createElement('input')
  hueInput.type = 'range'
  hueInput.min = '0'
  hueInput.max = '360'
  hueInput.className = 'teinte'
  const hexInput = document.createElement('input')
  hexInput.type = 'text'
  hexInput.spellcheck = false
  const addBtn = document.createElement('button')
  addBtn.textContent = '+ palette'
  addBtn.title = 'Ajouter à la palette personnalisée'
  const preview = document.createElement('span')
  preview.className = 'apercu'
  const row = document.createElement('div')
  row.className = 'ligne'
  row.append(preview, hexInput, addBtn)
  pop.append(sv, hueInput, row)

  const drawSv = (): void => {
    const ctx = sv.getContext('2d')!
    for (let x = 0; x < sv.width; x += 2) {
      const g = ctx.createLinearGradient(0, 0, 0, sv.height)
      const s = x / sv.width
      const [r1, g1, b1] = hsvToRgb(hue, s, 1)
      g.addColorStop(0, `rgb(${r1},${g1},${b1})`)
      g.addColorStop(1, '#000')
      ctx.fillStyle = g
      ctx.fillRect(x, 0, 2, sv.height)
    }
    // repère
    const px = sat * sv.width
    const py = (1 - val) * sv.height
    ctx.beginPath()
    ctx.arc(px, py, 6, 0, Math.PI * 2)
    ctx.strokeStyle = val > 0.5 ? '#000' : '#fff'
    ctx.lineWidth = 2
    ctx.stroke()
  }

  const currentHex = (): string => {
    const [r, g, b] = hsvToRgb(hue, sat, val)
    return rgbToHex(r, g, b)
  }

  const applyPicker = (): void => {
    drawSv()
    const hex = currentHex()
    preview.style.background = hex
    hexInput.value = hex
    setColor(hex)
  }

  let svDrag = false
  const svPick = (e: PointerEvent): void => {
    const r = sv.getBoundingClientRect()
    sat = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))
    val = Math.min(1, Math.max(0, 1 - (e.clientY - r.top) / r.height))
    applyPicker()
  }
  sv.addEventListener('pointerdown', (e) => {
    e.stopPropagation()
    svDrag = true
    sv.setPointerCapture(e.pointerId)
    svPick(e)
  })
  sv.addEventListener('pointermove', (e) => {
    if (svDrag) svPick(e)
  })
  sv.addEventListener('pointerup', () => {
    svDrag = false
  })
  hueInput.addEventListener('input', () => {
    hue = Number(hueInput.value)
    applyPicker()
  })
  hueInput.addEventListener('pointerdown', (e) => e.stopPropagation())
  hexInput.addEventListener('change', () => {
    const hsv = hexToHsv(hexInput.value)
    if (hsv) {
      ;[hue, sat, val] = hsv
      hueInput.value = String(Math.round(hue))
      applyPicker()
    }
  })
  hexInput.addEventListener('pointerdown', (e) => e.stopPropagation())
  addBtn.addEventListener('pointerdown', (e) => {
    e.stopPropagation()
    e.preventDefault()
    const hex = currentHex()
    if (!customColors.includes(hex) && !COULEURS.includes(hex as (typeof COULEURS)[number])) {
      customColors.push(hex)
      if (customColors.length > 12) customColors.shift()
      localStorage.setItem(LS_KEY, JSON.stringify(customColors))
      renderDots()
    }
  })

  swatch.addEventListener('pointerdown', (e) => {
    e.stopPropagation()
    e.preventDefault()
    const show = pop.style.display === 'none'
    pop.style.display = show ? '' : 'none'
    if (show) {
      const hsv = hexToHsv(current)
      if (hsv) {
        ;[hue, sat, val] = hsv
        hueInput.value = String(Math.round(hue))
      }
      drawSv()
      preview.style.background = current
      hexInput.value = current
    }
  })

  host.append(swatch, dotsHost, pop)

  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const n = Number(e.key)
    if (n >= 1 && n <= COULEURS.length) setColor(COULEURS[n - 1]!)
  })

  renderDots()
  setColor(COULEURS[0])
  return { setColor, getColor: () => current }
}
