import type { BlendKind, LayerRec, LayerStack } from './layers'
import { MAX_LAYERS } from './layers'

/**
 * Panneau calques (DOM, hors chemin pointeur→pixel). Rangées haut → bas =
 * calque du dessus → calque du fond. Toute la logique (historique, tuiles,
 * persistance) vit dans main.ts via les hooks — ici : uniquement l'UI.
 */

export interface LayerPanelHooks {
  onAdd(): void
  onDelete(id: number): void
  onMove(id: number, dir: 1 | -1): void
  /** Pendant le glissement (aperçu temps réel, pas d'historique). */
  onOpacityLive(id: number, v: number): void
  /** Fin de geste : historique + persistance. */
  onOpacityCommit(id: number, from: number, to: number): void
  onBlend(id: number, from: BlendKind, to: BlendKind): void
  onToggleVisible(id: number): void
  onRename(id: number, name: string): void
  onActivate(id: number): void
}

const BLENDS: Array<[BlendKind, string]> = [
  ['normal', 'Normal'],
  ['multiply', 'Multiplier (assombrit)'],
  ['screen', 'Écran (éclaircit)'],
  ['add', 'Addition (lumière)'],
]

export function installLayerPanel(stack: LayerStack, hooks: LayerPanelHooks): { refresh(): void } {
  const host = document.getElementById('calques') as HTMLDivElement

  const header = document.createElement('div')
  header.className = 'entete'
  const title = document.createElement('span')
  title.textContent = 'Calques'
  const addBtn = document.createElement('button')
  addBtn.textContent = '＋'
  addBtn.title = 'Nouveau calque (au-dessus du calque actif)'
  addBtn.addEventListener('pointerdown', (e) => {
    e.stopPropagation()
    e.preventDefault()
    hooks.onAdd()
  })
  header.append(title, addBtn)

  const rows = document.createElement('div')
  rows.className = 'rangées'

  // --- contrôles du calque actif ---
  const controls = document.createElement('div')
  controls.className = 'reglages'

  const opacityLabel = document.createElement('div')
  opacityLabel.className = 'libelle'
  const opacity = document.createElement('input')
  opacity.type = 'range'
  opacity.min = '0.05'
  opacity.max = '1'
  opacity.step = '0.05'
  opacity.title = 'Opacité du calque actif'
  let opacityFrom = 1
  opacity.addEventListener('pointerdown', (e) => {
    e.stopPropagation()
    opacityFrom = stack.active.opacity
  })
  opacity.addEventListener('input', () => {
    const v = Number(opacity.value)
    opacityLabel.textContent = `Opacité ${Math.round(v * 100)} %`
    hooks.onOpacityLive(stack.activeId, v)
  })
  opacity.addEventListener('change', () => {
    const v = Number(opacity.value)
    if (v !== opacityFrom) hooks.onOpacityCommit(stack.activeId, opacityFrom, v)
  })

  const blendSel = document.createElement('select')
  blendSel.title = 'Mode de fusion du calque actif'
  for (const [value, label] of BLENDS) {
    const o = document.createElement('option')
    o.value = value
    o.textContent = label
    blendSel.appendChild(o)
  }
  blendSel.addEventListener('pointerdown', (e) => e.stopPropagation())
  blendSel.addEventListener('change', () => {
    const from = stack.active.blend
    const to = blendSel.value as BlendKind
    if (from !== to) hooks.onBlend(stack.activeId, from, to)
  })

  const actions = document.createElement('div')
  actions.className = 'actions'
  const upBtn = document.createElement('button')
  upBtn.textContent = '▲'
  upBtn.title = 'Monter le calque actif'
  const downBtn = document.createElement('button')
  downBtn.textContent = '▼'
  downBtn.title = 'Descendre le calque actif'
  const delBtn = document.createElement('button')
  delBtn.textContent = '🗑'
  delBtn.title = 'Supprimer le calque actif (annulable, ⌘Z)'
  upBtn.addEventListener('pointerdown', (e) => {
    e.stopPropagation()
    e.preventDefault()
    hooks.onMove(stack.activeId, 1)
  })
  downBtn.addEventListener('pointerdown', (e) => {
    e.stopPropagation()
    e.preventDefault()
    hooks.onMove(stack.activeId, -1)
  })
  delBtn.addEventListener('pointerdown', (e) => {
    e.stopPropagation()
    e.preventDefault()
    hooks.onDelete(stack.activeId)
  })
  actions.append(upBtn, downBtn, delBtn)

  controls.append(opacityLabel, opacity, blendSel, actions)
  host.append(header, rows, controls)

  function makeRow(rec: LayerRec): HTMLDivElement {
    const row = document.createElement('div')
    row.className = 'rangée'
    if (rec.id === stack.activeId) row.classList.add('actif')
    if (!rec.visible) row.classList.add('masque')

    const eye = document.createElement('button')
    eye.className = 'oeil'
    eye.textContent = rec.visible ? '👁' : '—'
    eye.title = rec.visible ? 'Masquer le calque' : 'Afficher le calque'
    eye.addEventListener('pointerdown', (e) => {
      e.stopPropagation()
      e.preventDefault()
      hooks.onToggleVisible(rec.id)
    })

    const name = document.createElement('span')
    name.className = 'nom'
    name.textContent = rec.name
    name.title = 'Clic : activer — double-clic : renommer'

    row.addEventListener('pointerdown', (e) => {
      e.stopPropagation()
      hooks.onActivate(rec.id)
    })
    name.addEventListener('dblclick', () => {
      const input = document.createElement('input')
      input.type = 'text'
      input.value = rec.name
      input.maxLength = 24
      // les raccourcis clavier (brosses, couleurs…) ne volent pas la saisie
      input.addEventListener('keydown', (e) => {
        e.stopPropagation()
        if (e.key === 'Enter') input.blur()
        if (e.key === 'Escape') {
          input.value = rec.name
          input.blur()
        }
      })
      input.addEventListener('pointerdown', (e) => e.stopPropagation())
      input.addEventListener('blur', () => {
        const v = input.value.trim()
        if (v && v !== rec.name) hooks.onRename(rec.id, v)
        else refresh()
      })
      name.replaceWith(input)
      input.focus()
      input.select()
    })

    row.append(eye, name)
    return row
  }

  function refresh(): void {
    rows.textContent = ''
    const list = stack.layers()
    // haut de pile en haut du panneau
    for (let i = list.length - 1; i >= 0; i--) rows.appendChild(makeRow(list[i]!))
    const active = stack.active
    opacityLabel.textContent = `Opacité ${Math.round(active.opacity * 100)} %`
    opacity.value = String(active.opacity)
    blendSel.value = active.blend
    const idx = stack.orderIndex(active.id)
    upBtn.disabled = idx >= list.length - 1
    downBtn.disabled = idx <= 0
    delBtn.disabled = list.length <= 1
    addBtn.disabled = list.length >= MAX_LAYERS
    addBtn.title =
      list.length >= MAX_LAYERS
        ? `Plafond de ${MAX_LAYERS} calques atteint`
        : 'Nouveau calque (au-dessus du calque actif)'
  }

  refresh()
  return { refresh }
}
