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
  /** Ciblage temporaire (3B.2) : les choix de couleur vont à `apply` (ex.
   * fond de canvas) au lieu de la brosse, jusqu'à la fermeture du popover.
   * Bandeau visible pendant tout le ciblage (règle UX : état + sortie).
   * `final=false` pendant un drag (aperçu bon marché attendu), true au
   * relâcher/choix direct (commit : tuiles, persistance… — revue hot-path). */
  pickFor(label: string, apply: (color: string, final: boolean) => void, initial?: string): void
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

  // ciblage temporaire : bandeau + destination de remplacement (fond…)
  const bandeau = document.createElement('div')
  bandeau.className = 'cible-bandeau'
  bandeau.style.display = 'none'
  let targetApply: ((c: string, final: boolean) => void) | null = null
  const clearTarget = (): void => {
    targetApply = null
    bandeau.style.display = 'none'
  }

  const setColor = (color: string, final = true): void => {
    if (targetApply) {
      targetApply(color, final)
      return
    }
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

  /** `final=false` pendant les drags (aperçu) ; le relâcher recommet en
   * final=true — indispensable au ciblage fond (recuisson des tuiles au
   * commit seulement, revue hot-path). */
  const applyPicker = (final = true): void => {
    drawSv()
    const hex = currentHex()
    preview.style.background = hex
    hexInput.value = hex
    setColor(hex, final)
  }

  /** Pointeur PROPRIÉTAIRE du glissement dans le carré sat/val (-1 = aucun).
   * Un booléen suffisait tant que les deux seules sorties étaient posées sur le
   * carré lui-même ; le filet de secours vivant sur `window`, il faut désormais
   * pouvoir refuser le relâché d'un pointeur ÉTRANGER (leçon n°55 : plusieurs
   * gestes concurrents partagent une même surface de décision). Le `pointermove`
   * se filtre pareil — les deux chemins portent le même porteur, comme au
   * canvas (main.ts). */
  let svPointer = -1
  const svPick = (e: PointerEvent): void => {
    const r = sv.getBoundingClientRect()
    sat = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))
    val = Math.min(1, Math.max(0, 1 - (e.clientY - r.top) / r.height))
    applyPicker(false)
  }
  sv.addEventListener('pointerdown', (e) => {
    e.stopPropagation()
    // Le porteur ne se laisse pas VOLER : un second doigt posé sur le carré
    // pendant un glissement n'en prend pas la main — même règle que les trois
    // autres porteurs du projet (rafale d'Annuler/Rétablir, porteur de geste du
    // canvas, pan). Sa propagation reste coupée : refusé ne veut pas dire laissé
    // au canvas. Cette garde n'est sûre que PARCE QUE les sorties ci-dessous
    // couvrent tous les chemins (leçon n°49) : sans elles, un porteur resté
    // armé rendrait le sélecteur mort pour la session.
    if (svPointer !== -1) return
    svPointer = e.pointerId
    try {
      sv.setPointerCapture(e.pointerId)
    } catch {
      // pointeur déjà relâché (événement synthétique, stylet sorti)
    }
    svPick(e)
  })
  sv.addEventListener('pointermove', (e) => {
    if (e.pointerId === svPointer) svPick(e)
  })
  /**
   * Le commit n'est pas une simple extinction : il RECOMMET la couleur en
   * `final=true`, sans quoi le glissement resterait en aperçu et le ciblage fond
   * ne recuirait jamais ses tuiles. Il doit donc s'exécuter sur CHAQUE sortie,
   * y compris celles qui n'atteignent pas le carré — capture échouée (le `catch`
   * ci-dessus) puis relâché ailleurs, et changement d'onglet. Les écouteurs du
   * carré restent : ils court-circuitent le cas nominal, et le passage par
   * `window` est alors un no-op (le porteur est déjà retombé).
   */
  const svCommit = (e?: PointerEvent): void => {
    if (svPointer === -1) return
    if (e !== undefined && e.pointerId !== svPointer) return
    svPointer = -1
    setColor(currentHex(), true)
  }
  sv.addEventListener('pointerup', svCommit)
  sv.addEventListener('pointercancel', svCommit)
  window.addEventListener('pointerup', svCommit)
  window.addEventListener('pointercancel', svCommit)
  // Aucun pointeur n'émettra plus : extinction FORCÉE, sans filtre (même filet
  // que les pastilles de la sidebar et que les gestes du canvas).
  window.addEventListener('blur', () => svCommit())
  hueInput.addEventListener('input', () => {
    hue = Number(hueInput.value)
    applyPicker(false)
  })
  hueInput.addEventListener('change', () => {
    hue = Number(hueInput.value)
    applyPicker(true)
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

  host.append(bandeau, swatch, dotsHost, pop)

  // fin du ciblage à la fermeture du popover (classe « ouvert » retirée
  // par tools.togglePopover) — même pattern d'observation que le panneau
  // calques pour ses flottants
  new MutationObserver(() => {
    if (!host.classList.contains('ouvert')) clearTarget()
  }).observe(host, { attributes: true, attributeFilter: ['class'] })

  const pickFor = (
    label: string,
    apply: (color: string, final: boolean) => void,
    initial?: string,
  ): void => {
    targetApply = apply
    bandeau.textContent = label
    bandeau.style.display = ''
    const seed = initial ?? current
    const hsv = hexToHsv(seed)
    if (hsv) {
      ;[hue, sat, val] = hsv
      hueInput.value = String(Math.round(hue))
    }
    drawSv()
    preview.style.background = seed
    hexInput.value = seed
    pop.style.display = '' // sélecteur complet ouvert direct (façon Procreate)
  }

  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    // Jamais pendant une SAISIE : ce raccourci était le dernier des quatre
    // gestionnaires de touches du projet à ne pas porter ce filtre — taper « 1 »
    // dans un renommage de calque ou dans le champ hexadécimal juste au-dessus
    // changeait la couleur courante. Même formulation qu'ailleurs (main.ts,
    // tools.ts) : c'est le tag de la cible qui décide, pas un état global.
    const t = e.target as HTMLElement | null
    if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) return
    const n = Number(e.key)
    if (n >= 1 && n <= COULEURS.length) setColor(COULEURS[n - 1]!)
  })

  renderDots()
  setColor(COULEURS[0])
  return { setColor, getColor: () => current, pickFor }
}
