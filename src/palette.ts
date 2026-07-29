/**
 * Couleurs (DOM, hors chemin chaud) : pastilles rapides (touches 1-6),
 * pastilles personnalisées (persistées en localStorage), et panneau couleur à
 * ONGLETS façon Procreate — en-tête commun (carrés actuel/précédent + champ
 * hexadécimal), vue active au centre, palette en pied, barre d'onglets en bas.
 *
 * Deux invariants tiennent tout le panneau :
 *  • UN seul modèle `(hue, sat, val)` et UN seul chemin de commit
 *    (`applyPicker` → `setColor`). Une vue LIT et ÉCRIT ce modèle, jamais son
 *    propre état de couleur — deux états, ce serait deux vérités.
 *  • UN seul porteur de pointeur (`pickSurface`) pour TOUTES les surfaces de
 *    picking. Le `try/catch` de `setPointerCapture` et les trois filets sur
 *    `window` sont quatre bugs déjà payés (4.2bis, 4.2ter, leçons n°49/55/71) ;
 *    les recopier dans chaque géométrie, ce serait les réintroduire à chaque
 *    fois. Une vue neuve ne fournit que sa lecture `(x → modèle)` et son rendu.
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
/** Préférences d'INTERFACE du panneau (onglet actif). Séparée de la palette :
 * perdre l'une ne doit pas emporter l'autre. Lecture DÉFENSIVE — un onglet
 * inconnu ou une entrée illisible retombe sur la première vue enregistrée. */
const LS_UI = 'encre-couleur-ui-v1'

/** Largeur commune des surfaces de la vue (carré sat/val et curseurs) : c'est
 * elle qui donne sa largeur au panneau. */
const VUE_W = 200
const SV_H = 150
const CURSEUR_H = 22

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

const clamp01 = (t: number): number => Math.min(1, Math.max(0, t))

/**
 * Contexte d'une surface du panneau, à la densité de l'ÉCRAN : le bitmap fait
 * `dpr` fois la taille CSS et le contexte est mis à l'échelle, si bien que tout
 * le code de dessin continue de raisonner en px CSS — le même référentiel que
 * le picking, qui lit `getBoundingClientRect` (leçon n°50 : une seule unité des
 * deux côtés). Même motif que le bloc d'essai du Studio (`brushstudio.ts`).
 *
 * La densité se relit à CHAQUE dessin : faire glisser la fenêtre d'un écran
 * Retina vers un écran ordinaire change `devicePixelRatio` sans émettre le
 * moindre événement ici. Écrire `width` efface la toile et réinitialise le
 * contexte — on ne le fait donc que sur un vrai changement de densité.
 *
 * Le garde compare les DEUX côtés, et ce n'est pas de la prudence décorative :
 * à `dpr = 1,5` (Windows à 150 %, ou ce Mac à 75 % de zoom navigateur),
 * `round(200 × 1,5)` vaut 300 — exactement la largeur de NAISSANCE d'un canvas.
 * Un garde sur la seule largeur aurait donc sauté la branche et laissé la
 * hauteur à 150 au lieu de 225 : tiers bas du carré écrêté, picking et
 * affichage désaccordés, et collant tant que la densité vaut 1,5.
 */
function contexteSurface(cv: HTMLCanvasElement, w: number, h: number): CanvasRenderingContext2D {
  const dpr = window.devicePixelRatio || 1
  const bw = Math.round(w * dpr)
  const bh = Math.round(h * dpr)
  if (cv.width !== bw || cv.height !== bh) {
    cv.width = bw
    cv.height = bh
  }
  const ctx = cv.getContext('2d')!
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  return ctx
}

/**
 * Une VUE du panneau couleur (un onglet). La barre d'onglets est pilotée par
 * cette liste et par elle seule : elle n'affiche que ce qui est enregistré, et
 * un onglet sans contenu — donc un état sans sortie — ne peut pas exister.
 * Ajouter le Disque, l'Harmonie ou la Valeur = un `enregistrerVue` de plus.
 */
interface VueCouleur {
  id: string
  nom: string
  el: HTMLElement
  /** Redessine la vue DEPUIS le modèle. Appelée à l'entrée du panneau et à
   * chaque changement du modèle — jamais par frame, jamais sur une vue cachée. */
  draw(): void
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
  /** Dernière couleur ENGAGÉE avant l'épisode d'édition en cours — le carré de
   * droite de l'en-tête. Égale à l'actuelle au premier affichage. (T5 en
   * raffinera la sémantique avec l'History et le Secondary.) */
  let previousColor: string = COULEURS[0]
  let customColors: string[] = []
  try {
    customColors = JSON.parse(localStorage.getItem(LS_KEY) ?? '[]') as string[]
  } catch {
    customColors = []
  }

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

  // --- panneau : en-tête commun, vue active, pied de palette, onglets ---
  const pop = document.createElement('div')
  pop.id = 'selecteur-couleur'
  let hue = 210
  let sat = 0.8
  let val = 0.8

  const carreActuel = document.createElement('span')
  carreActuel.className = 'cc-carre'
  carreActuel.title = 'Couleur actuelle'
  const carrePrecedent = document.createElement('span')
  carrePrecedent.className = 'cc-carre'
  carrePrecedent.title = 'Couleur précédente'
  const paire = document.createElement('div')
  paire.className = 'cc-paire'
  paire.append(carreActuel, carrePrecedent)
  const hexInput = document.createElement('input')
  hexInput.type = 'text'
  hexInput.spellcheck = false
  hexInput.title = 'Code hexadécimal — Entrée pour appliquer'
  const entete = document.createElement('div')
  entete.className = 'cc-entete'
  entete.append(paire, hexInput)

  const vueHost = document.createElement('div')
  vueHost.className = 'cc-vue'
  const ongletsHost = document.createElement('div')
  ongletsHost.className = 'cc-onglets'

  const addBtn = document.createElement('button')
  addBtn.textContent = '+ palette'
  addBtn.title = 'Ajouter à la palette personnalisée'
  const pied = document.createElement('div')
  pied.className = 'cc-pied'
  pied.append(dotsHost, addBtn)

  // Ordre Procreate : en-tête, vue, palette en pied (visible quel que soit
  // l'onglet), barre d'onglets tout en bas.
  pop.append(entete, vueHost, pied, ongletsHost)

  const currentHex = (): string => {
    const [r, g, b] = hsvToRgb(hue, sat, val)
    return rgbToHex(r, g, b)
  }

  const rafraichirEntete = (hex: string): void => {
    carreActuel.style.background = hex
    carrePrecedent.style.background = previousColor
    hexInput.value = hex
  }

  const dotButtons = new Map<string, HTMLButtonElement>()

  /** Porteur PROPRIÉTAIRE du geste de picking, PARTAGÉ par toutes les surfaces
   * (-1 = aucun). Un porteur par surface aurait laissé deux doigts écrire le
   * même modèle en même temps, et aurait multiplié les filets `window` par le
   * nombre de vues : un seul modèle, un seul geste à la fois. */
  let pickPointer = -1

  const setColor = (color: string, final = true): void => {
    // La mémoire du carré « précédent » se prend à l'ENTRÉE d'un épisode
    // d'édition, jamais à son commit : sinon le dernier APERÇU d'un glissement
    // deviendrait le « précédent ». Un épisode ponctuel (pastille, touche,
    // pipette, hexa) n'a pas de porteur armé ; un glissement en pose un AVANT
    // son premier aperçu (voir `pickSurface`) et le rend APRÈS son commit.
    if (!targetApply && pickPointer === -1 && color !== current) previousColor = current
    rafraichirEntete(color)
    if (targetApply) {
      targetApply(color, final)
      return
    }
    current = color
    for (const [c, b] of dotButtons) b.classList.toggle('actif', c === color)
    onChange(color)
  }

  const vues: VueCouleur[] = []
  let vueActive: VueCouleur | null = null
  const ongletBoutons = new Map<string, HTMLButtonElement>()

  /** Redessine la vue ACTIVE, et seulement quand le panneau est VISIBLE : une
   * couleur venue d'ailleurs (pipette, touche 1-6) ne peint rien dans un
   * panneau fermé, et les vues inactives ne se dessinent jamais. */
  const rafraichirVue = (): void => {
    if (!host.classList.contains('ouvert')) return
    vueActive?.draw()
  }

  /** `final=false` pendant les drags (aperçu) ; le relâcher recommet en
   * final=true — indispensable au ciblage fond (recuisson des tuiles au
   * commit seulement, revue hot-path). */
  const applyPicker = (final = true): void => {
    rafraichirVue()
    setColor(currentHex(), final)
  }

  /**
   * Le commit n'est pas une simple extinction : il RECOMMET la couleur en
   * `final=true`, sans quoi le glissement resterait en aperçu et le ciblage fond
   * ne recuirait jamais ses tuiles. Il doit donc s'exécuter sur CHAQUE sortie,
   * y compris celles qui n'atteignent pas la surface — capture échouée puis
   * relâché ailleurs, pointeur annulé, onglet du NAVIGATEUR quitté (le `blur`
   * ci-dessous ; les onglets de VUE, eux, soldent depuis `montrerVue`). Les
   * écouteurs de la surface restent : ils court-circuitent le cas nominal, et
   * le passage par `window` est alors un no-op (le porteur est déjà retombé).
   *
   * Le porteur ne retombe qu'APRÈS le commit (`finally`) : `setColor` le lit
   * pour savoir si l'épisode a commencé au posé. Le `finally` garantit qu'aucun
   * jet ne le laisse armé — un porteur collé rendrait le panneau mort pour la
   * session (leçon n°71).
   */
  const pickCommit = (e?: PointerEvent): void => {
    if (pickPointer === -1) return
    if (e !== undefined && e.pointerId !== pickPointer) return
    try {
      setColor(currentHex(), true)
    } finally {
      pickPointer = -1
    }
  }
  window.addEventListener('pointerup', pickCommit)
  window.addEventListener('pointercancel', pickCommit)
  // Aucun pointeur n'émettra plus : extinction FORCÉE, sans filtre (même filet
  // que les pastilles de la sidebar et que les gestes du canvas).
  window.addEventListener('blur', () => pickCommit())

  /**
   * Branche une surface de picking : `lire` traduit la position du pointeur en
   * écriture du modèle, le reste (porteur, capture, aperçu, commit) est commun.
   * C'est le seul endroit du panneau qui touche à un `PointerEvent`.
   */
  const pickSurface = (el: HTMLElement, lire: (e: PointerEvent) => void): void => {
    el.addEventListener('pointerdown', (e) => {
      e.stopPropagation()
      // Le porteur ne se laisse pas VOLER : un second doigt posé pendant un
      // glissement n'en prend pas la main, même sur une AUTRE surface — même
      // règle que les trois autres porteurs du projet (rafale d'Annuler/
      // Rétablir, porteur de geste du canvas, pan). Sa propagation reste
      // coupée : refusé ne veut pas dire laissé au canvas. Cette garde n'est
      // sûre que PARCE QUE les sorties ci-dessus couvrent tous les chemins
      // (leçon n°49) : sans elles, un porteur resté armé rendrait le panneau
      // mort pour la session.
      if (pickPointer !== -1) return
      if (!targetApply) previousColor = current
      pickPointer = e.pointerId
      try {
        el.setPointerCapture(e.pointerId)
      } catch {
        // pointeur déjà relâché (événement synthétique, stylet sorti)
      }
      lire(e)
      applyPicker(false)
    })
    el.addEventListener('pointermove', (e) => {
      if (e.pointerId !== pickPointer) return
      lire(e)
      applyPicker(false)
    })
    el.addEventListener('pointerup', pickCommit)
    el.addEventListener('pointercancel', pickCommit)
  }

  const enregistrerVue = (v: VueCouleur): void => {
    vues.push(v)
    v.el.style.display = 'none'
    vueHost.appendChild(v.el)
    const b = document.createElement('button')
    b.textContent = v.nom
    b.title = `Onglet ${v.nom}`
    b.addEventListener('pointerdown', (e) => {
      e.stopPropagation()
      e.preventDefault()
      montrerVue(v.id, true)
    })
    ongletBoutons.set(v.id, b)
    ongletsHost.appendChild(b)
  }

  function montrerVue(id: string, persister: boolean): void {
    const v = vues.find((x) => x.id === id) ?? vues[0]
    if (!v) return
    // Changer de vue retire du DOM la surface sous le doigt : le geste ne peut
    // plus ni bouger ni se relâcher dessus. On le solde ICI — le filet `window`
    // finirait par le faire, mais après un `pointermove` qui aurait déjà pické
    // dans la nouvelle géométrie avec la lecture de l'ancienne.
    pickCommit()
    vueActive = v
    for (const x of vues) x.el.style.display = x === v ? '' : 'none'
    for (const [vid, b] of ongletBoutons) b.classList.toggle('actif', vid === v.id)
    // `rafraichirVue` et non `v.draw()` : la garde « panneau ouvert » vaut aussi
    // pour ce site, qui est appelé une fois au démarrage, panneau fermé.
    rafraichirVue()
    if (!persister) return
    try {
      localStorage.setItem(LS_UI, JSON.stringify({ onglet: v.id }))
    } catch {
      // stockage indisponible (mode privé, quota) : l'onglet reste choisi pour
      // la session, il ne survivra simplement pas au rechargement
    }
  }

  /** Onglet mémorisé, ou la chaîne vide — tout ce qui n'est pas une chaîne
   * exploitable (clé absente, JSON cassé, forme inattendue) y retombe. Le nom
   * rendu ici n'est PAS supposé exister : c'est `montrerVue` qui décide, et il
   * retombe sur la première vue enregistrée. */
  const ongletMemorise = (): string => {
    try {
      const brut = localStorage.getItem(LS_UI)
      if (brut === null) return ''
      const o = JSON.parse(brut) as { onglet?: unknown } | null
      return o !== null && typeof o === 'object' && typeof o.onglet === 'string' ? o.onglet : ''
    } catch {
      return ''
    }
  }

  // ——— vue « Classique » : carré saturation/luminosité + 3 curseurs H/S/L ———

  // Taille CSS posée ICI, taille du bitmap par `contexteSurface` : la première
  // fixe la mise en page dès le démarrage (panneau fermé, rien n'est encore
  // dessiné), la seconde suit la densité de l'écran. Les attributs sont posés
  // eux aussi, pour qu'aucune surface ne naisse aux 300×150 par défaut — une
  // taille de naissance qui se confond avec une taille légitime à certaines
  // densités (voir le garde à deux membres de `contexteSurface`).
  const sv = document.createElement('canvas')
  sv.width = VUE_W
  sv.height = SV_H
  sv.style.width = `${VUE_W}px`
  sv.style.height = `${SV_H}px`
  sv.title = 'Saturation (→) et luminosité (↑)'

  const drawSv = (): void => {
    const ctx = contexteSurface(sv, VUE_W, SV_H)
    for (let x = 0; x < VUE_W; x += 2) {
      const g = ctx.createLinearGradient(0, 0, 0, SV_H)
      const s = x / VUE_W
      const [r1, g1, b1] = hsvToRgb(hue, s, 1)
      g.addColorStop(0, `rgb(${r1},${g1},${b1})`)
      g.addColorStop(1, '#000')
      ctx.fillStyle = g
      ctx.fillRect(x, 0, 2, SV_H)
    }
    // repère
    const px = sat * VUE_W
    const py = (1 - val) * SV_H
    ctx.beginPath()
    ctx.arc(px, py, 6, 0, Math.PI * 2)
    ctx.strokeStyle = val > 0.5 ? '#000' : '#fff'
    ctx.lineWidth = 2
    ctx.stroke()
  }

  pickSurface(sv, (e) => {
    const r = sv.getBoundingClientRect()
    sat = clamp01((e.clientX - r.left) / r.width)
    val = clamp01(1 - (e.clientY - r.top) / r.height)
  })

  const vueClassiqueEl = document.createElement('div')
  vueClassiqueEl.className = 'cc-classique'
  vueClassiqueEl.appendChild(sv)

  /**
   * Un curseur à piste DÉGRADÉE. La piste montre le RÉSULTAT : les deux autres
   * composantes y sont figées à leur valeur courante, donc elle se recalcule à
   * chaque changement du modèle — et seulement là, jamais par frame.
   *
   * `arrets` est petit parce que le dégradé est EXACT à ce compte-là : à teinte
   * fixe, chaque canal RVB est affine en `s` et en `v` (2 arrêts suffisent), et
   * affine par morceaux de 60° en teinte (7 arrêts). Pas de boucle par colonne
   * comme dans le carré, qui lui varie en deux dimensions.
   */
  const faireCurseur = (
    nom: string,
    infobulle: string,
    arrets: number,
    piste: (t: number) => [number, number, number],
    lire: () => number,
    ecrire: (t: number) => void,
    valeur: () => string,
  ): VueCouleur['draw'] => {
    const cv = document.createElement('canvas')
    cv.width = VUE_W
    cv.height = CURSEUR_H
    cv.style.width = `${VUE_W}px`
    cv.style.height = `${CURSEUR_H}px`
    cv.title = infobulle
    const draw = (): void => {
      const ctx = contexteSurface(cv, VUE_W, CURSEUR_H)
      const g = ctx.createLinearGradient(0, 0, VUE_W, 0)
      for (let i = 0; i <= arrets; i++) {
        const t = i / arrets
        const [r, gg, b] = piste(t)
        g.addColorStop(t, `rgb(${r},${gg},${b})`)
      }
      ctx.fillStyle = g
      ctx.fillRect(0, 0, VUE_W, CURSEUR_H)
      ctx.save()
      ctx.shadowColor = 'rgba(0,0,0,0.65)'
      ctx.shadowBlur = 3
      // pouce : rentré d'un demi-trait à chaque bout pour rester entièrement
      // visible aux extrémités de la course
      const px = Math.min(VUE_W - 2, Math.max(2, Math.round(lire() * VUE_W)))
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(px, 1)
      ctx.lineTo(px, CURSEUR_H - 1)
      ctx.stroke()
      ctx.fillStyle = '#fff'
      ctx.font = '600 11px -apple-system, sans-serif'
      ctx.textBaseline = 'middle'
      ctx.textAlign = 'left'
      ctx.fillText(nom, 7, CURSEUR_H / 2)
      ctx.textAlign = 'right'
      ctx.fillText(valeur(), VUE_W - 7, CURSEUR_H / 2)
      ctx.restore()
    }
    pickSurface(cv, (e) => {
      const r = cv.getBoundingClientRect()
      ecrire(clamp01((e.clientX - r.left) / r.width))
    })
    vueClassiqueEl.appendChild(cv)
    return draw
  }

  // Les valeurs affichées sont des ARRONDIS du modèle, qui reste en flottant :
  // l'infobulle le dit, sinon un « 210° » relu plus tard passerait pour la
  // vérité du modèle (leçon n°78).
  const drawH = faireCurseur(
    'Teinte',
    'Teinte 0-360° — modèle en flottant, affichage arrondi',
    6,
    (t) => hsvToRgb(t * 360, sat, val),
    () => hue / 360,
    (t) => (hue = t * 360),
    () => `${Math.round(hue)}°`,
  )
  const drawS = faireCurseur(
    'Saturation',
    'Saturation 0-100 % — modèle en flottant, affichage arrondi',
    1,
    (t) => hsvToRgb(hue, t, val),
    () => sat,
    (t) => (sat = t),
    () => `${Math.round(sat * 100)} %`,
  )
  const drawL = faireCurseur(
    'Luminosité',
    'Luminosité 0-100 % — modèle en flottant, affichage arrondi',
    1,
    (t) => hsvToRgb(hue, sat, t),
    () => val,
    (t) => (val = t),
    () => `${Math.round(val * 100)} %`,
  )

  enregistrerVue({
    id: 'classique',
    nom: 'Classique',
    el: vueClassiqueEl,
    draw: () => {
      drawSv()
      drawH()
      drawS()
      drawL()
    },
  })

  // ——— pastilles (pied, présent sur tous les onglets) ———

  /** Reprend une couleur venue D'AILLEURS (pastille, touche 1-6, pipette) : le
   * modèle l'adopte AVANT le commit, sinon la vue et la couleur courante
   * seraient deux vérités. Jamais appelée depuis les vues elles-mêmes — y
   * repasser par l'hexa perdrait la teinte d'un gris ou d'un noir (h et s ne
   * survivent pas à `val = 0`) et ferait sauter le réticule sous le doigt. */
  const adopter = (hex: string): void => {
    const hsv = hexToHsv(hex)
    if (hsv) [hue, sat, val] = hsv
    rafraichirVue()
    setColor(hex, true)
  }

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
        adopter(c)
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
    const active = dotButtons.get(current)
    if (active) active.classList.add('actif')
  }

  hexInput.addEventListener('change', () => {
    const hsv = hexToHsv(hexInput.value)
    if (hsv) {
      ;[hue, sat, val] = hsv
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

  host.append(bandeau, pop)

  /** Reprend le modèle sur une couleur donnée et redessine tout ce qui la
   * montre. Point d'ENTRÉE du panneau : les pistes dégradées se recalculent
   * ici et aux changements du modèle, jamais par frame. */
  const seedFrom = (hex: string): void => {
    const hsv = hexToHsv(hex)
    if (hsv) [hue, sat, val] = hsv
    rafraichirVue()
    rafraichirEntete(hex)
  }

  // Ouverture/fermeture du popover (classe « ouvert » écrite par
  // tools.togglePopover) — même pattern d'observation que le panneau calques
  // pour ses flottants. À l'ENTRÉE le modèle reprend la couleur courante ; sous
  // ciblage (`pickFor`, appelé AVANT le togglePopover du fond de canvas) il ne
  // faut surtout pas l'écraser, on se contente de dessiner.
  new MutationObserver(() => {
    if (!host.classList.contains('ouvert')) {
      // SOLDER avant de démonter : `clearTarget` fait tomber la destination,
      // or un glissement peut être EN COURS (Échap ou `c` pendant le geste).
      // Sans ce commit, l'aperçu du fond ne serait jamais engagé ET le
      // `pointermove`/`pointerup` suivant, trouvant `targetApply` à null,
      // enverrait la couleur du FOND dans la BROSSE. L'ordre est donc l'inverse
      // de l'intuition : on finit le geste, puis on retire sa destination.
      pickCommit()
      clearTarget()
      return
    }
    if (targetApply) rafraichirVue()
    else seedFrom(current)
  }).observe(host, { attributes: true, attributeFilter: ['class'] })

  const pickFor = (
    label: string,
    apply: (color: string, final: boolean) => void,
    initial?: string,
  ): void => {
    targetApply = apply
    bandeau.textContent = label
    bandeau.style.display = ''
    seedFrom(initial ?? current)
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
    if (n >= 1 && n <= COULEURS.length) adopter(COULEURS[n - 1]!)
  })

  renderDots()
  montrerVue(ongletMemorise(), false)
  setColor(COULEURS[0])
  return { setColor: adopter, getColor: () => current, pickFor }
}
