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
/** Dix dernières couleurs UTILISÉES. Clé à part des deux autres : une History
 * illisible ne doit emporter ni la palette ni l'onglet actif. */
const LS_HISTORY = 'encre-couleur-history-v1'
/** Couleur secondaire, une seule chaîne. Clé à part elle aussi : trois
 * préférences indépendantes, trois lectures qui échouent indépendamment. */
const LS_SECOND = 'encre-couleur-secondary-v1'
const HISTORY_MAX = 10

/** Une liste d'hexadécimaux relue DÉFENSIVEMENT : ce qui n'est pas un `#rrggbb`
 * est ignoré SANS casser le reste de la liste — une entrée abîmée ne fait pas
 * perdre les neuf autres. Normalise en minuscules, déduplique, plafonne. */
function lireListeHex(brut: string | null, plafond: number): string[] {
  if (brut === null) return []
  let tab: unknown
  try {
    tab = JSON.parse(brut)
  } catch {
    return []
  }
  if (!Array.isArray(tab)) return []
  const out: string[] = []
  for (const v of tab) {
    if (typeof v !== 'string') continue
    const m = /^#?([0-9a-f]{6})$/i.exec(v.trim())
    if (m === null) continue
    const hex = '#' + m[1]!.toLowerCase()
    if (!out.includes(hex)) out.push(hex)
    if (out.length >= plafond) break
  }
  return out
}

/** Largeur commune des surfaces de la vue (carré sat/val et curseurs) : c'est
 * elle qui donne sa largeur au panneau. */
const VUE_W = 200
const SV_H = 150
const CURSEUR_H = 22

/** Disque (T2) et roue d'Harmonie (T3) : même toile carrée, deux géométries
 * DIFFÉRENTES. Disque = anneau de teinte + carré sat/lum écrêté au cercle
 * inscrit ; Harmonie = teinte en angle, saturation en rayon. */
const ROUE_D = VUE_W
const R_EXT = 98
const R_ANNEAU = 18
const R_INT = R_EXT - R_ANNEAU
const R_SV = R_INT - 8

/**
 * Teinte ↔ angle : 0° (rouge) EN HAUT, croissant dans le SENS HORAIRE.
 * Procreate ne documente pas son orientation et ses captures montrent une autre
 * origine ; celle-ci est la nôtre, choisie parce qu'elle est la plus répandue et
 * qu'elle rend le raisonnement d'harmonie lisible (un complémentaire est en bas).
 * Divergence assumée, écrite au dossier de gate.
 */
const angleDeTeinte = (h: number): number => ((h - 90) * Math.PI) / 180
const teinteDAngle = (a: number): number => (((a * 180) / Math.PI + 90) % 360 + 360) % 360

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

/** RVB 0-255 → TSL. Une seule implémentation, appelée aussi par `hexToHsv` :
 * la vue Valeur écrit en RVB et l'en-tête en hexadécimal, deux portes sur le
 * même modèle — deux conversions séparées en feraient deux vérités. */
function rgbToHsv(r255: number, g255: number, b255: number): [number, number, number] {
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

function hexToHsv(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return null
  const v0 = parseInt(m[1]!, 16)
  return rgbToHsv((v0 >> 16) & 255, (v0 >> 8) & 255, v0 & 255)
}

/**
 * Auto-test de l'aller-retour hexadécimal → TSL → hexadécimal (T4). Il doit
 * être stable AU BIT : les six pastilles, les seize sommets du cube RVB (les
 * cas dégénérés — gris sans teinte, noir sans saturation) et un millier de
 * tirages DÉTERMINISTES. Un tirage non graine rendrait la preuve irrejouable :
 * une seule couleur fautive sur mille, et la session suivante ne la retrouve
 * pas. Espace **sRGB implicite** dans tout ce module — non mesuré, écrit.
 */
export function colorRoundTripSelfTest(cases = 1000): {
  total: number
  echecs: number
  premiers: Array<{ hex: string; rendu: string }>
} {
  // Les échantillons se fabriquent SANS `rgbToHex` — par assemblage direct de
  // chiffres hexadécimaux. C'est ce qui rend le test capable de voir une faute
  // DANS `rgbToHex` : construits par la fonction testée, ils se seraient
  // décalés des deux côtés à la fois et l'auto-test serait resté vert sur du
  // faux (mesuré : sabotage de `rgbToHex`, 0 échec sur 1 022 — le gardien
  // atteint de la maladie qu'il dépiste, leçon n°79).
  const CH = '0123456789abcdef'
  const echantillons: string[] = [...COULEURS]
  // Les 8 sommets du cube RVB, plus les 8 points qui les JOUXTENT : c'est là
  // que la conversion dégénère (d = 0 ⇒ teinte indéfinie, max = 0 ⇒ saturation
  // indéfinie), et un sommet exact peut passer là où son voisin échoue.
  for (let i = 0; i < 8; i++) {
    let sommet = '#'
    let voisin = '#'
    for (let b = 2; b >= 0; b--) {
      sommet += (i >> b) & 1 ? 'ff' : '00'
      voisin += (i >> b) & 1 ? 'fe' : '01'
    }
    echantillons.push(sommet, voisin)
  }
  // mulberry32, graine fixe : même suite à chaque exécution
  let graine = 0x9e3779b9
  const alea = (): number => {
    graine = (graine + 0x6d2b79f5) | 0
    let t = Math.imul(graine ^ (graine >>> 15), 1 | graine)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  for (let i = 0; i < cases; i++) {
    let s = '#'
    for (let k = 0; k < 6; k++) s += CH[Math.floor(alea() * 16)]
    echantillons.push(s)
  }
  const premiers: Array<{ hex: string; rendu: string }> = []
  let echecs = 0
  for (const hex of echantillons) {
    const hsv = hexToHsv(hex)
    const rendu = hsv === null ? '(illisible)' : rgbToHex(...hsvToRgb(hsv[0], hsv[1], hsv[2]))
    if (rendu !== hex) {
      echecs++
      if (premiers.length < 8) premiers.push({ hex, rendu })
    }
  }
  return { total: echantillons.length, echecs, premiers }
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
 * Une COUCHE cuite hors écran. Les roues sont faites de fonds qui ne dépendent
 * pas du geste en cours — l'anneau de teinte ne dépend de rien, le carré du
 * Disque de la seule teinte, la roue d'Harmonie de la seule luminosité — et les
 * recuire à chaque `pointermove` coûtait 180 arcs + 72 bandes par mouvement
 * (360 secteurs à dégradé radial pour l'Harmonie). On les cuit une fois et on
 * les REPORTE ; le mouvement courant ne paie plus qu'un `drawImage` et ses
 * réticules.
 */
interface Couche {
  cv: HTMLCanvasElement
  cle: string
}

const faireCouche = (): Couche => ({ cv: document.createElement('canvas'), cle: '' })

/**
 * Cuit `dessiner` dans la couche si sa clé a changé, et rend la toile à
 * reporter. La clé doit énumérer TOUT ce dont le dessin dépend, densité
 * comprise : `contexteSurface` EFFACE la toile quand le bitmap change de
 * taille, donc une clé qui ignorerait le `dpr` rendrait une couche VIDE après
 * un changement d'écran — un garde qui ne compare qu'une partie de son état ne
 * garde rien (leçon n°85).
 */
function cuireCouche(
  c: Couche,
  cle: string,
  w: number,
  h: number,
  dessiner: (ctx: CanvasRenderingContext2D) => void,
): HTMLCanvasElement {
  // La géométrie fait partie de la clé au même titre que la densité. Rien ne
  // l'atteint aujourd'hui (`ROUE_D` est une constante), mais le contrat écrit
  // au-dessus dit « TOUT ce dont le dessin dépend » : le laisser vrai à un item
  // près, c'est laisser au prochain appelant une garantie qu'il croira acquise.
  const cleComplete = `${window.devicePixelRatio || 1}|${w}×${h}|${cle}`
  if (c.cle !== cleComplete) {
    const ctx = contexteSurface(c.cv, w, h)
    ctx.clearRect(0, 0, w, h)
    dessiner(ctx)
    c.cle = cleComplete
  }
  return c.cv
}

/**
 * Reporte une couche cuite, transformation REMISE À L'IDENTITÉ : un blit à la
 * résolution de l'appareil, sans arithmétique de destination — donc sans
 * rééchantillonnage possible, à n'importe quelle densité.
 *
 * Ce que ce report ne rend PAS : l'égalité au bit avec le dessin direct. Passer
 * par une toile intermédiaire dévie les BORDS ANTIALIASÉS — mesuré au même
 * geste, 204 octets sur 160 000 pour le Disque (97 pixels, tous sur le liseré
 * de l'anneau, alpha 4 à 15) et 139 pour la roue d'Harmonie (écart ≤ 7/255 sur
 * des pixels opaques, aux coutures entre secteurs). Le rendu direct, lui, est
 * DÉTERMINISTE (deux exécutions : 0 octet d'écart), donc l'écart est structurel
 * et non du bruit : deux toiles différentes ne rasterisent pas identiquement.
 * Passer l'identité de la transformation ne l'a pas réduit d'un octet — c'est
 * dit ici plutôt que promis ailleurs.
 */
function reporterCouche(ctx: CanvasRenderingContext2D, couche: HTMLCanvasElement): void {
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.drawImage(couche, 0, 0)
  ctx.restore()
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
  /** Une couleur vient d'être RÉELLEMENT posée (trait terminé, fond engagé) :
   * elle entre dans l'History. À n'appeler qu'au succès — un trait annulé
   * (`cancelStroke`) n'a rien posé, et un geste de choix n'est pas un usage. */
  noterUsage(hex: string): void
}

export function installPalette(
  onChange: (color: string) => void,
  /** Messages transitoires. Injecté plutôt que réécrit ici : le toast de
   * `main.ts` porte SON minuteur, et un second minuteur sur le même élément
   * éteindrait le message de l'autre au milieu. */
  toast: (msg: string) => void,
): PaletteApi {
  const host = document.getElementById('palette') as HTMLDivElement
  let current: string = COULEURS[0]
  /** Dernière couleur ENGAGÉE avant l'épisode d'édition en cours — le carré de
   * droite de l'en-tête. Égale à l'actuelle au premier affichage. (T5 en
   * raffinera la sémantique avec l'History et le Secondary.) */
  let previousColor: string = COULEURS[0]
  /** Couleur SECONDAIRE : une réserve, pas un second modèle. Seul le primaire
   * est édité par les vues ; permuter échange deux chaînes et rien d'autre.
   * (Elle alimentera les Color Dynamics de la T9.) */
  let secondary: string = COULEURS[5]
  /** Dix dernières couleurs RÉELLEMENT UTILISÉES, la plus récente en tête. */
  let historique: string[] = []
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

  // PRIMAIRE et SECONDAIRE (T5, handbook §1) : deux rectangles, le primaire à
  // gauche. Le secondaire n'est PAS un second modèle — c'est un hexadécimal en
  // réserve ; seul le primaire est édité par les vues, et permuter ne fait
  // qu'échanger les deux chaînes.
  const carrePrimaire = document.createElement('span')
  carrePrimaire.className = 'cc-carre cc-primaire'
  carrePrimaire.title = 'Couleur primaire — ⌥clic : permuter avec la secondaire'
  const carreSecondaire = document.createElement('span')
  carreSecondaire.className = 'cc-carre'
  carreSecondaire.title = 'Couleur secondaire — clic ou touche X : permuter'
  const pairePS = document.createElement('div')
  pairePS.className = 'cc-paire'
  pairePS.append(carrePrimaire, carreSecondaire)

  // La couleur PRIMAIRE est la couleur en cours d'édition : le carré de gauche
  // ci-dessus la montre déjà, et un second carré « actuelle » aurait affiché la
  // même valeur deux fois. Il ne reste donc de la paire de comparaison que la
  // couleur PRÉCÉDENTE — l'autre moitié de la comparaison est le primaire, et
  // dans le Disque le réticule SCINDÉ la refait sous la pointe.
  const carrePrecedent = document.createElement('span')
  carrePrecedent.className = 'cc-carre cc-petit'
  carrePrecedent.title = 'Couleur précédente — à comparer avec la primaire'
  const paire = document.createElement('div')
  paire.className = 'cc-paire cc-comparaison'
  paire.append(carrePrecedent)
  const hexInput = document.createElement('input')
  hexInput.type = 'text'
  hexInput.spellcheck = false
  hexInput.title = 'Code hexadécimal — Entrée pour appliquer'
  const rangeeCarres = document.createElement('div')
  rangeeCarres.className = 'cc-carres'
  rangeeCarres.append(pairePS, paire)
  const entete = document.createElement('div')
  entete.className = 'cc-entete'
  entete.append(rangeeCarres, hexInput)

  const vueHost = document.createElement('div')
  vueHost.className = 'cc-vue'
  const ongletsHost = document.createElement('div')
  ongletsHost.className = 'cc-onglets'

  // ——— History (T5) : dix créneaux + Vider, au-dessus de la palette ———
  const histHost = document.createElement('div')
  histHost.className = 'cc-history'
  const histTitre = document.createElement('div')
  histTitre.className = 'cc-aide'
  histTitre.textContent = 'History'
  const histVider = document.createElement('button')
  histVider.textContent = 'Vider'
  histVider.title = 'Vider les dix dernières couleurs utilisées'
  const histBarre = document.createElement('div')
  histBarre.className = 'cc-aide cc-history-titre'
  histBarre.append(histTitre, histVider)

  const addBtn = document.createElement('button')
  addBtn.textContent = '+ palette'
  addBtn.title = 'Ajouter à la palette personnalisée'
  const pied = document.createElement('div')
  pied.className = 'cc-pied'
  pied.append(dotsHost, addBtn)

  // Ordre Procreate : en-tête, vue, palette en pied (visible quel que soit
  // l'onglet), barre d'onglets tout en bas.
  pop.append(entete, vueHost, histBarre, histHost, pied, ongletsHost)

  const currentHex = (): string => {
    const [r, g, b] = hsvToRgb(hue, sat, val)
    return rgbToHex(r, g, b)
  }

  /**
   * La paire de COMPARAISON est GELÉE pendant un ciblage `pickFor` : elle
   * compare la couleur de brosse qu'on avait à celle qu'on construit, et sous
   * ciblage on ne construit pas une couleur de brosse. Une paire par
   * destination aurait créé une seconde mémoire à tenir d'accord pour un mode
   * transitoire ; le bandeau, lui, dit déjà où va le choix. La paire
   * primaire/secondaire est gelée pour la même raison — le secondaire n'a rien
   * à voir avec un fond de canvas.
   */
  const rafraichirEntete = (hex: string): void => {
    hexInput.value = hex
    if (targetApply) return
    carrePrimaire.style.background = hex
    carreSecondaire.style.background = secondary
    carrePrecedent.style.background = previousColor
  }

  const dotButtons = new Map<string, HTMLButtonElement>()

  /** Le secondaire SURVIT à la session (Procreate le garde ; cap de parité).
   * Deux sites d'écriture seulement — la permutation et le ⌥clic d'harmonie —
   * tous deux des événements discrets. */
  const ecrireSecondaire = (): void => {
    try {
      localStorage.setItem(LS_SECOND, secondary)
    } catch {
      // stockage indisponible : le secondaire tient pour la session
    }
  }

  const ecrireHistorique = (): void => {
    try {
      localStorage.setItem(LS_HISTORY, JSON.stringify(historique))
    } catch {
      // stockage indisponible : l'History tient pour la session
    }
  }

  /** Même discipline que `rafraichirVue` (T1) : rien ne se peint dans un
   * panneau fermé. Ce n'est pas une question de coût — dix boutons ne coûtent
   * rien — mais de cohérence : un seul endroit décide qu'on ne dessine pas ce
   * que personne ne regarde. L'ouverture du panneau rappelle cette fonction. */
  const rendreHistorique = (): void => {
    if (!host.classList.contains('ouvert')) return
    histHost.textContent = ''
    for (let i = 0; i < HISTORY_MAX; i++) {
      const hex = historique[i]
      const b = document.createElement('button')
      b.className = 'cc-hist' + (hex === undefined ? ' vide' : '')
      if (hex !== undefined) {
        b.style.background = hex
        b.title = `${hex} — clic : reprendre`
        b.addEventListener('pointerdown', (e) => {
          e.stopPropagation()
          e.preventDefault()
          adopter(hex)
        })
      } else {
        b.title = 'créneau libre'
        b.disabled = true
      }
      histHost.appendChild(b)
    }
  }

  /**
   * Entrée dans l'History : au premier USAGE ENGAGÉ (trait TERMINÉ, fond posé),
   * jamais au mouvement d'un réticule. C'est le point de conception de la
   * tranche, et il se chiffre : un seul glissement émet des dizaines de valeurs
   * — capturer au geste viderait les dix créneaux en une seconde, et l'History
   * ne comparerait plus rien. Le handbook ne donne pas l'instant exact ; sa
   * propre interface le corrobore (le réticule scindé compare « nouvelle » à
   * « dernière de l'History », ce qui n'a de sens que si la couleur en cours
   * d'édition n'y est PAS encore). Déduplication : ré-utiliser une couleur la
   * remonte en tête au lieu de la doubler.
   */
  const noterUsage = (hex: string): void => {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
    if (m === null) return
    const norm = '#' + m[1]!.toLowerCase()
    const i = historique.indexOf(norm)
    // Cette sortie est PORTEUSE, pas décorative : c'est elle qui borne
    // l'écriture `localStorage` au CHANGEMENT de couleur. La retirer ferait
    // écrire à CHAQUE fin de trait — deux cents hachures de la même couleur
    // valent zéro écriture avec elle, deux cents sans.
    if (i === 0) return
    if (i > 0) historique.splice(i, 1)
    historique.unshift(norm)
    if (historique.length > HISTORY_MAX) historique.length = HISTORY_MAX
    ecrireHistorique()
    rendreHistorique()
    rafraichirVue() // le réticule scindé du Disque montre la dernière de l'History
  }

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
   *
   * `debut` distingue le POSÉ des mouvements suivants. Une surface à plusieurs
   * zones (l'anneau et le disque du Disque partagent une toile) s'en sert pour
   * décider UNE FOIS de la zone qu'elle pilote : re-décider à chaque mouvement
   * ferait sauter un glissement parti de l'anneau vers le disque dès qu'il
   * rentre — le geste appartient à la zone où il a commencé.
   */
  const pickSurface = (el: HTMLElement, lire: (e: PointerEvent, debut: boolean) => void): void => {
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
      lire(e, true)
      applyPicker(false)
    })
    el.addEventListener('pointermove', (e) => {
      if (e.pointerId !== pickPointer) return
      lire(e, false)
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

  /** Le DÉFAUT est le Disque — celui de Procreate comme celui d'Endless Paper.
   * `vues[0]` reste le dernier recours : il ne suppose pas qu'une vue nommée
   * existe, ce qui garde la barre d'onglets pilotée par ses seules données. */
  const vueParDefaut = (): VueCouleur | undefined =>
    vues.find((x) => x.id === 'disque') ?? vues[0]

  function montrerVue(id: string, persister: boolean): void {
    const v = vues.find((x) => x.id === id) ?? vueParDefaut()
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
    if (persister) ecrirePrefs()
  }

  /** Préférences d'interface relues d'un bloc, chacune DÉFENSIVEMENT et
   * INDÉPENDAMMENT : un onglet illisible ne doit pas emporter le mode
   * d'harmonie, ni l'inverse. Rien de ce qui sort d'ici n'est supposé exister —
   * `montrerVue` et `ecartsCourants` retombent chacun sur leur défaut. */
  const lirePrefs = (): { onglet: string; harmonie: string } => {
    try {
      const brut = localStorage.getItem(LS_UI)
      if (brut === null) return { onglet: '', harmonie: '' }
      const o = JSON.parse(brut) as { onglet?: unknown; harmonie?: unknown } | null
      if (o === null || typeof o !== 'object') return { onglet: '', harmonie: '' }
      return {
        onglet: typeof o.onglet === 'string' ? o.onglet : '',
        harmonie: typeof o.harmonie === 'string' ? o.harmonie : '',
      }
    } catch {
      return { onglet: '', harmonie: '' }
    }
  }

  function ecrirePrefs(): void {
    try {
      localStorage.setItem(LS_UI, JSON.stringify({ onglet: vueActive?.id ?? '', harmonie }))
    } catch {
      // stockage indisponible (mode privé, quota) : les choix tiennent pour la
      // session, ils ne survivront simplement pas au rechargement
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
    largeur = VUE_W,
  ): { el: HTMLCanvasElement; draw: VueCouleur['draw'] } => {
    const cv = document.createElement('canvas')
    cv.width = largeur
    cv.height = CURSEUR_H
    cv.style.width = `${largeur}px`
    cv.style.height = `${CURSEUR_H}px`
    cv.title = infobulle
    const draw = (): void => {
      const ctx = contexteSurface(cv, largeur, CURSEUR_H)
      const g = ctx.createLinearGradient(0, 0, largeur, 0)
      for (let i = 0; i <= arrets; i++) {
        const t = i / arrets
        const [r, gg, b] = piste(t)
        g.addColorStop(t, `rgb(${r},${gg},${b})`)
      }
      ctx.fillStyle = g
      ctx.fillRect(0, 0, largeur, CURSEUR_H)
      ctx.save()
      ctx.shadowColor = 'rgba(0,0,0,0.65)'
      ctx.shadowBlur = 3
      // pouce : rentré d'un demi-trait à chaque bout pour rester entièrement
      // visible aux extrémités de la course
      const px = Math.min(largeur - 2, Math.max(2, Math.round(lire() * largeur)))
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
      // La valeur n'est peinte dans la piste que si RIEN d'autre ne la porte :
      // dans la vue Valeur c'est un champ de saisie qui la montre, et deux
      // affichages du même nombre sont deux choses à lire pour une seule vérité.
      const txt = valeur()
      if (txt !== '') {
        ctx.textAlign = 'right'
        ctx.fillText(txt, largeur - 7, CURSEUR_H / 2)
      }
      ctx.restore()
    }
    pickSurface(cv, (e) => {
      const r = cv.getBoundingClientRect()
      ecrire(clamp01((e.clientX - r.left) / r.width))
    })
    return { el: cv, draw }
  }

  // Les valeurs affichées sont des ARRONDIS du modèle, qui reste en flottant :
  // l'infobulle le dit, sinon un « 210° » relu plus tard passerait pour la
  // vérité du modèle (leçon n°78).
  const curseurH = faireCurseur(
    'Teinte',
    'Teinte 0-360° — modèle en flottant, affichage arrondi',
    6,
    (t) => hsvToRgb(t * 360, sat, val),
    () => hue / 360,
    (t) => (hue = t * 360),
    () => `${Math.round(hue)}°`,
  )
  const curseurS = faireCurseur(
    'Saturation',
    'Saturation 0-100 % — modèle en flottant, affichage arrondi',
    1,
    (t) => hsvToRgb(hue, t, val),
    () => sat,
    (t) => (sat = t),
    () => `${Math.round(sat * 100)} %`,
  )
  const curseurL = faireCurseur(
    'Luminosité',
    'Luminosité 0-100 % — modèle en flottant, affichage arrondi',
    1,
    (t) => hsvToRgb(hue, sat, t),
    () => val,
    (t) => (val = t),
    () => `${Math.round(val * 100)} %`,
  )
  vueClassiqueEl.append(curseurH.el, curseurS.el, curseurL.el)

  // ——— vue « Disque » (T2) : anneau de teinte + carré sat/lum écrêté ———

  /** Réticule commun aux deux roues. `creux` = la couleur visée n'est pas
   * REPRÉSENTABLE ici (les coins du carré sat/lum tombent hors du disque, cf.
   * `dessinerDisque`) : le réticule est alors posé au bord et dessiné en
   * pointillés — un indicateur qui ne peut pas dire la vérité doit au moins dire
   * qu'il ne la dit pas, plutôt que de mentir en silence (leçon n°64). */
  const dessinerReticule = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    rayon: number,
    clair: boolean,
    creux = false,
  ): void => {
    ctx.save()
    ctx.setLineDash(creux ? [3, 3] : [])
    ctx.lineWidth = 2
    ctx.strokeStyle = clair ? '#000' : '#fff'
    ctx.beginPath()
    ctx.arc(x, y, rayon, 0, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.strokeStyle = clair ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.5)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.arc(x, y, rayon + 1.5, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }

  /** Anneau de teinte : 180 secteurs de 2°. Ils se CHEVAUCHENT de 5 % — deux
   * remplissages adjacents composent leur couverture d'antialiasing au lieu de
   * la saturer et laissent un cheveu de fond entre eux (corollaire de la
   * leçon n°72, déjà payé au bloc d'essai du Studio). */
  const dessinerAnneau = (ctx: CanvasRenderingContext2D, c: number): void => {
    const pas = (Math.PI * 2) / 180
    ctx.save()
    ctx.lineWidth = R_ANNEAU
    for (let i = 0; i < 180; i++) {
      const a0 = i * pas
      const [r, g, b] = hsvToRgb((i / 180) * 360, 1, 1)
      ctx.strokeStyle = `rgb(${r},${g},${b})`
      ctx.beginPath()
      ctx.arc(c, c, (R_EXT + R_INT) / 2, a0 + angleDeTeinte(0), a0 + pas * 1.05 + angleDeTeinte(0))
      ctx.stroke()
    }
    ctx.restore()
  }

  const disque = document.createElement('canvas')
  disque.width = ROUE_D
  disque.height = ROUE_D
  disque.style.width = `${ROUE_D}px`
  disque.style.height = `${ROUE_D}px`
  disque.title =
    'Anneau : teinte. Disque : saturation (→) et luminosité (↑). Double-clic dans le disque : valeurs pures'

  /**
   * Le disque intérieur porte le MÊME carré saturation/luminosité que la vue
   * Classique, simplement ÉCRÊTÉ au cercle. C'est la géométrie de Procreate
   * (vérifiée sur ses captures) et elle a une conséquence à assumer : les quatre
   * coins du carré — dont le blanc pur et la couleur pleinement saturée —
   * tombent HORS du cercle et ne sont donc pas atteignables ici. C'est
   * exactement pour ça que le double-clic de snapping existe.
   */
  /** L'anneau ne dépend QUE de la densité — il est cuit une fois pour la
   * session. Le carré ne dépend que de la teinte : le glisser dans le disque
   * (saturation/luminosité) ne le recuit pas du tout. */
  const coucheAnneau = faireCouche()
  const coucheCarre = faireCouche()

  const dessinerDisque = (): void => {
    const c = ROUE_D / 2
    const ctx = contexteSurface(disque, ROUE_D, ROUE_D)
    ctx.clearRect(0, 0, ROUE_D, ROUE_D)
    reporterCouche(ctx, cuireCouche(coucheAnneau, '', ROUE_D, ROUE_D, (o) => dessinerAnneau(o, c)))
    reporterCouche(
      ctx,
      cuireCouche(coucheCarre, String(hue), ROUE_D, ROUE_D, (o) => {
        o.save()
        o.beginPath()
        o.arc(c, c, R_SV, 0, Math.PI * 2)
        o.clip()
        const x0 = c - R_SV
        const y0 = c - R_SV
        const cote = R_SV * 2
        for (let x = 0; x < cote; x += 2) {
          const g = o.createLinearGradient(0, y0, 0, y0 + cote)
          const [r1, g1, b1] = hsvToRgb(hue, x / cote, 1)
          g.addColorStop(0, `rgb(${r1},${g1},${b1})`)
          g.addColorStop(1, '#000')
          o.fillStyle = g
          o.fillRect(x0 + x, y0, 2, cote)
        }
        o.restore()
      }),
    )
    const x0 = c - R_SV
    const y0 = c - R_SV
    const cote = R_SV * 2
    // réticule de teinte, sur l'anneau
    const a = angleDeTeinte(hue)
    dessinerReticule(ctx, c + Math.cos(a) * ((R_EXT + R_INT) / 2), c + Math.sin(a) * ((R_EXT + R_INT) / 2), 7, false)
    // réticule saturation/luminosité, dans le carré écrêté
    const px = x0 + sat * cote
    const py = y0 + (1 - val) * cote
    const d = Math.hypot(px - c, py - c)
    const dehors = d > R_SV
    const k = dehors ? R_SV / d : 1
    const rx = c + (px - c) * k
    const ry = c + (py - c) * k
    // Réticule SCINDÉ (handbook §1) : la couleur en construction en haut, la
    // dernière de l'History en bas. La comparaison n'a de sens que parce que
    // l'History ne se remplit qu'à l'USAGE — sans quoi les deux moitiés
    // montreraient la même chose en permanence.
    const dernier = historique[0]
    if (dernier !== undefined) {
      ctx.save()
      ctx.beginPath()
      ctx.arc(rx, ry, 8, 0, Math.PI)
      ctx.closePath()
      ctx.fillStyle = dernier
      ctx.fill()
      ctx.beginPath()
      ctx.arc(rx, ry, 8, Math.PI, Math.PI * 2)
      ctx.closePath()
      ctx.fillStyle = currentHex()
      ctx.fill()
      ctx.restore()
    }
    dessinerReticule(ctx, rx, ry, dernier === undefined ? 6 : 8, val > 0.5, dehors)
  }

  /** Zone pilotée par le geste EN COURS. Décidée au posé et tenue jusqu'au
   * relâcher : sans elle, un glissement parti de l'anneau basculerait sur le
   * disque en le traversant. Elle n'est LUE que pendant un geste (le porteur
   * garantit qu'il y en a un), donc rien à remettre à faux sur les sorties. */
  let zoneDisque: 'anneau' | 'sv' = 'sv'
  pickSurface(disque, (e, debut) => {
    const r = disque.getBoundingClientRect()
    const c = ROUE_D / 2
    const x = ((e.clientX - r.left) / r.width) * ROUE_D
    const y = ((e.clientY - r.top) / r.height) * ROUE_D
    if (debut) zoneDisque = Math.hypot(x - c, y - c) >= R_INT ? 'anneau' : 'sv'
    if (zoneDisque === 'anneau') {
      hue = teinteDAngle(Math.atan2(y - c, x - c))
      return
    }
    const cote = R_SV * 2
    sat = clamp01((x - (c - R_SV)) / cote)
    val = clamp01(1 - (y - (c - R_SV)) / cote)
  })

  /**
   * Snapping du double-clic (handbook §2 : « valeurs pures, sans saisie
   * numérique »). La grille est le QUART : saturation et luminosité tombent sur
   * 0, 25, 50, 75 ou 100 %. Les combinaisons remarquables portent leur nom, les
   * autres se lisent en chiffres — dans les deux cas le toast NOMME ce qui a été
   * atteint, sans quoi un snap réussi et un snap raté seraient indiscernables
   * (leçon n°64). Le double-clic ne peut pas « manquer » : il arrondit toujours.
   */
  const nommerSnap = (s: number, v: number): string => {
    if (v === 0) return 'Noir pur'
    if (s === 0 && v === 1) return 'Blanc pur'
    if (s === 0 && v === 0.5) return 'Gris moyen'
    if (s === 0) return `Gris ${Math.round(v * 100)} %`
    if (s === 1 && v === 1) return 'Teinte pure'
    return `Saturation ${Math.round(s * 100)} % · Luminosité ${Math.round(v * 100)} %`
  }
  disque.addEventListener('dblclick', (e) => {
    e.preventDefault()
    const r = disque.getBoundingClientRect()
    const c = ROUE_D / 2
    const x = ((e.clientX - r.left) / r.width) * ROUE_D
    const y = ((e.clientY - r.top) / r.height) * ROUE_D
    if (Math.hypot(x - c, y - c) >= R_INT) return // l'anneau ne snappe pas
    sat = Math.round(sat * 4) / 4
    val = Math.round(val * 4) / 4
    applyPicker(true)
    toast(`Valeur pure : ${nommerSnap(sat, val)}`)
  })

  const vueDisqueEl = document.createElement('div')
  vueDisqueEl.className = 'cc-roue'
  vueDisqueEl.appendChild(disque)

  // ——— vue « Harmonie » (T3) : roue teinte/saturation + curseur de luminosité ———

  /** Les cinq schémas, en DÉCALAGES DE TEINTE depuis la couleur primaire. Le
   * mode ne porte rien d'autre : les secondaires sont recalculés à chaque
   * dessin depuis le modèle unique, jamais mémorisés — un secondaire stocké
   * serait un second état de couleur. */
  const HARMONIES = [
    { id: 'complementaire', nom: 'Complémentaire', court: 'Compl.', ecarts: [180] },
    { id: 'split', nom: 'Complémentaire divisé', court: 'Divisé', ecarts: [150, -150] },
    { id: 'analogue', nom: 'Analogue', court: 'Analog.', ecarts: [30, -30] },
    { id: 'triade', nom: 'Triade', court: 'Triade', ecarts: [120, -120] },
    { id: 'tetrade', nom: 'Tétrade', court: 'Tétra.', ecarts: [90, 180, 270] },
  ] as const
  type IdHarmonie = (typeof HARMONIES)[number]['id']
  let harmonie: IdHarmonie = 'complementaire'
  const ecartsCourants = (): readonly number[] =>
    (HARMONIES.find((h) => h.id === harmonie) ?? HARMONIES[0]).ecarts

  const roue = document.createElement('canvas')
  roue.width = ROUE_D
  roue.height = ROUE_D
  roue.style.width = `${ROUE_D}px`
  roue.style.height = `${ROUE_D}px`
  roue.title = 'Teinte en angle, saturation du centre vers le bord — la luminosité est au curseur'

  /** Roue teinte × saturation : 180 secteurs, chacun rempli d'un dégradé RADIAL
   * du centre (désaturé) au bord (saturation pleine). Ce n'est PAS la géométrie
   * du Disque, et la ligne d'aide sous la roue le dit — sans ça les deux onglets
   * passeraient pour un doublon. */
  /** La roue ne dépend que de la LUMINOSITÉ : tourner la teinte ou tirer la
   * saturation ne la recuit pas — seul le curseur du dessous le fait. */
  const coucheRoue = faireCouche()

  const dessinerRoue = (): void => {
    const c = ROUE_D / 2
    const ctx = contexteSurface(roue, ROUE_D, ROUE_D)
    ctx.clearRect(0, 0, ROUE_D, ROUE_D)
    reporterCouche(
      ctx,
      cuireCouche(coucheRoue, String(val), ROUE_D, ROUE_D, (o) => {
        const pas = (Math.PI * 2) / 180
        for (let i = 0; i < 180; i++) {
          const h = (i / 180) * 360
          const a0 = angleDeTeinte(h) - pas * 0.55
          const a1 = a0 + pas * 1.1
          const [r0, g0, b0] = hsvToRgb(h, 0, val)
          const [r1, g1, b1] = hsvToRgb(h, 1, val)
          const g = o.createRadialGradient(c, c, 0, c, c, R_EXT)
          g.addColorStop(0, `rgb(${r0},${g0},${b0})`)
          g.addColorStop(1, `rgb(${r1},${g1},${b1})`)
          o.fillStyle = g
          o.beginPath()
          o.moveTo(c, c)
          o.arc(c, c, R_EXT, a0, a1)
          o.closePath()
          o.fill()
        }
      }),
    )
    // secondaires d'abord, primaire par-dessus : le primaire est celui qu'on
    // saisit, il ne doit jamais se retrouver sous un autre réticule
    for (const d of ecartsCourants()) {
      const a2 = angleDeTeinte((((hue + d) % 360) + 360) % 360)
      dessinerReticule(ctx, c + Math.cos(a2) * sat * R_EXT, c + Math.sin(a2) * sat * R_EXT, 6, val > 0.5)
    }
    const a = angleDeTeinte(hue)
    dessinerReticule(ctx, c + Math.cos(a) * sat * R_EXT, c + Math.sin(a) * sat * R_EXT, 9, val > 0.5)
  }

  pickSurface(roue, (e, debut) => {
    const r = roue.getBoundingClientRect()
    const c = ROUE_D / 2
    const x = ((e.clientX - r.left) / r.width) * ROUE_D
    const y = ((e.clientY - r.top) / r.height) * ROUE_D
    // Taper un SECONDAIRE en fait la couleur active (handbook §4). Testé au POSÉ
    // seulement : en cours de glissement, le primaire suit le doigt et croiser
    // un secondaire ne doit pas faire sauter la teinte. Un seul chemin
    // d'écriture — on décale `hue`, le modèle de T1 fait le reste.
    // Le ⌥clic, lui, envoie ce secondaire à la couleur SECONDAIRE sans toucher
    // au primaire (T5) : c'est le geste qui construit une paire depuis un
    // schéma d'harmonie. Il ne passe pas par `hue` — donc pas par le modèle —
    // parce qu'il n'édite pas la couleur en cours.
    if (debut) {
      for (const d of ecartsCourants()) {
        const h = (((hue + d) % 360) + 360) % 360
        const a2 = angleDeTeinte(h)
        const sx = c + Math.cos(a2) * sat * R_EXT
        const sy = c + Math.sin(a2) * sat * R_EXT
        if (Math.hypot(x - sx, y - sy) <= 11) {
          if (e.altKey) {
            const [r2, g2, b2] = hsvToRgb(h, sat, val)
            secondary = rgbToHex(r2, g2, b2)
            ecrireSecondaire()
            rafraichirEntete(currentHex())
            toast(`Secondaire : ${secondary}`)
            return
          }
          hue = h
          return
        }
      }
    }
    hue = teinteDAngle(Math.atan2(y - c, x - c))
    sat = clamp01(Math.hypot(x - c, y - c) / R_EXT)
  })

  const curseurLumHarmonie = faireCurseur(
    'Luminosité',
    'Luminosité 0-100 % — la roue ci-dessus ne porte que teinte et saturation',
    1,
    (t) => hsvToRgb(hue, sat, t),
    () => val,
    (t) => (val = t),
    () => `${Math.round(val * 100)} %`,
  )

  const aideHarmonie = document.createElement('div')
  aideHarmonie.className = 'cc-aide'
  aideHarmonie.textContent =
    'Ici la teinte tourne et la saturation s’éloigne du centre — ce n’est pas la géométrie du Disque.'

  const modesHost = document.createElement('div')
  modesHost.className = 'cc-modes'
  const modeBoutons = new Map<IdHarmonie, HTMLButtonElement>()
  for (const m of HARMONIES) {
    const b = document.createElement('button')
    b.textContent = m.court
    b.title = `${m.nom} — ${m.ecarts.map((d) => `${d > 0 ? '+' : ''}${d}°`).join(', ')}`
    b.addEventListener('pointerdown', (ev) => {
      ev.stopPropagation()
      ev.preventDefault()
      harmonie = m.id
      ecrirePrefs()
      rafraichirVue()
    })
    modeBoutons.set(m.id, b)
    modesHost.appendChild(b)
  }

  const vueHarmonieEl = document.createElement('div')
  vueHarmonieEl.className = 'cc-roue'
  vueHarmonieEl.append(roue, curseurLumHarmonie.el, modesHost, aideHarmonie)

  // ——— vue « Valeur » (T4) : curseurs doublés de champs numériques ———

  const LARG_PISTE = 146

  /** Un champ numérique adossé au modèle. Il ne porte AUCUN état : il affiche ce
   * que `lire` rend et écrit par `ecrire`. Une saisie hors domaine ou illisible
   * est REFUSÉE À VOIX HAUTE et la valeur d'avant revient — le silence de
   * l'ancien champ hexadécimal (`if (hsv)` sans `else`) rendait un refus
   * indiscernable d'un bug (leçon n°64, règle UX de Reda). */
  const faireChamp = (
    unite: string,
    min: number,
    max: number,
    decimales: number,
    lire: () => number,
    ecrire: (v: number) => void,
  ): { el: HTMLInputElement; refresh: () => void } => {
    const el = document.createElement('input')
    el.type = 'text'
    el.spellcheck = false
    el.className = 'cc-num'
    el.title = `${unite} — de ${min} à ${max}`
    const refresh = (): void => {
      el.value = lire().toFixed(decimales).replace('.', ',')
    }
    el.addEventListener('pointerdown', (e) => e.stopPropagation())
    el.addEventListener('change', () => {
      // La saisie fautive se retient AVANT la restauration : `refresh()` écrase
      // le champ, et lire `el.value` après aurait fait nommer au message la
      // valeur RESTAURÉE — un refus qui accuse la bonne valeur est pire que
      // muet (mesuré au banc : « 128 refusé » pour une saisie de 999).
      const saisie = el.value
      const v = Number(saisie.trim().replace(',', '.'))
      if (!Number.isFinite(v) || v < min || v > max) {
        refresh()
        toast(`${unite} : « ${saisie} » refusé (attendu ${min} à ${max}) — ${el.value} restauré`)
        return
      }
      ecrire(v)
      applyPicker(true)
    })
    return { el, refresh }
  }

  const rangeeValeur = (curseur: HTMLCanvasElement, champ: HTMLInputElement): HTMLDivElement => {
    const d = document.createElement('div')
    d.className = 'cc-rangee'
    d.append(curseur, champ)
    return d
  }

  const vH = faireCurseur('T', 'Teinte 0-360°, une décimale', 6, (t) => hsvToRgb(t * 360, sat, val), () => hue / 360, (t) => (hue = t * 360), () => '', LARG_PISTE)
  const vS = faireCurseur('S', 'Saturation 0-100 %', 1, (t) => hsvToRgb(hue, t, val), () => sat, (t) => (sat = t), () => '', LARG_PISTE)
  const vL = faireCurseur('L', 'Luminosité 0-100 %', 1, (t) => hsvToRgb(hue, sat, t), () => val, (t) => (val = t), () => '', LARG_PISTE)
  const chH = faireChamp('Teinte (°)', 0, 360, 1, () => hue, (v) => (hue = v >= 360 ? 0 : v))
  const chS = faireChamp('Saturation (%)', 0, 100, 0, () => sat * 100, (v) => (sat = v / 100))
  const chL = faireChamp('Luminosité (%)', 0, 100, 0, () => val * 100, (v) => (val = v / 100))

  /** Les trois canaux RVB passent par le MÊME modèle TSL : écrire R, c'est
   * recomposer (R,G,B) depuis le modèle, remplacer un canal, et reconvertir.
   * Un état RVB parallèle serait la deuxième vérité que toute la tranche évite. */
  const ecrireCanal = (i: number, v: number): void => {
    const rgb = hsvToRgb(hue, sat, val)
    rgb[i] = Math.round(v)
    ;[hue, sat, val] = rgbToHsv(rgb[0], rgb[1], rgb[2])
  }
  const pisteCanal = (i: number) => (t: number): [number, number, number] => {
    const rgb = hsvToRgb(hue, sat, val)
    rgb[i] = Math.round(t * 255)
    return rgb
  }
  const vR = faireCurseur('R', 'Rouge 0-255', 1, pisteCanal(0), () => hsvToRgb(hue, sat, val)[0] / 255, (t) => ecrireCanal(0, t * 255), () => '', LARG_PISTE)
  const vG = faireCurseur('V', 'Vert 0-255', 1, pisteCanal(1), () => hsvToRgb(hue, sat, val)[1] / 255, (t) => ecrireCanal(1, t * 255), () => '', LARG_PISTE)
  const vB = faireCurseur('B', 'Bleu 0-255', 1, pisteCanal(2), () => hsvToRgb(hue, sat, val)[2] / 255, (t) => ecrireCanal(2, t * 255), () => '', LARG_PISTE)
  const chR = faireChamp('Rouge', 0, 255, 0, () => hsvToRgb(hue, sat, val)[0], (v) => ecrireCanal(0, v))
  const chG = faireChamp('Vert', 0, 255, 0, () => hsvToRgb(hue, sat, val)[1], (v) => ecrireCanal(1, v))
  const chB = faireChamp('Bleu', 0, 255, 0, () => hsvToRgb(hue, sat, val)[2], (v) => ecrireCanal(2, v))

  const hexValeur = document.createElement('input')
  hexValeur.type = 'text'
  hexValeur.spellcheck = false
  hexValeur.title = 'Code hexadécimal — le même modèle que celui de l’en-tête (sRGB implicite)'

  const vueValeurEl = document.createElement('div')
  vueValeurEl.className = 'cc-valeur'
  const titreHsb = document.createElement('div')
  titreHsb.className = 'cc-aide'
  titreHsb.textContent = 'TSL — sRGB'
  const titreRgb = document.createElement('div')
  titreRgb.className = 'cc-aide'
  titreRgb.textContent = 'RVB 0-255'
  vueValeurEl.append(
    titreHsb,
    rangeeValeur(vH.el, chH.el),
    rangeeValeur(vS.el, chS.el),
    rangeeValeur(vL.el, chL.el),
    titreRgb,
    rangeeValeur(vR.el, chR.el),
    rangeeValeur(vG.el, chG.el),
    rangeeValeur(vB.el, chB.el),
    hexValeur,
  )

  enregistrerVue({
    id: 'disque',
    nom: 'Disque',
    el: vueDisqueEl,
    draw: dessinerDisque,
  })
  enregistrerVue({
    id: 'classique',
    nom: 'Classique',
    el: vueClassiqueEl,
    draw: () => {
      drawSv()
      curseurH.draw()
      curseurS.draw()
      curseurL.draw()
    },
  })
  enregistrerVue({
    id: 'harmonie',
    nom: 'Harmonie',
    el: vueHarmonieEl,
    draw: () => {
      dessinerRoue()
      curseurLumHarmonie.draw()
      for (const [id, b] of modeBoutons) b.classList.toggle('actif', id === harmonie)
    },
  })
  enregistrerVue({
    id: 'valeur',
    nom: 'Valeur',
    el: vueValeurEl,
    draw: () => {
      for (const c of [vH, vS, vL, vR, vG, vB]) c.draw()
      for (const c of [chH, chS, chL, chR, chG, chB]) c.refresh()
      hexValeur.value = currentHex()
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

  /** Permute primaire et secondaire. Le secondaire n'étant qu'une chaîne en
   * réserve, permuter = adopter l'autre et ranger l'ancienne — le modèle
   * (h,s,v) suit par `adopter`, il n'y a jamais deux modèles vivants. */
  const permuter = (): void => {
    // SOLDER d'abord, comme `montrerVue` : presser X pendant un glissement
    // rangerait sinon dans le secondaire la couleur d'un APERÇU, et le porteur
    // continuerait d'écrire dans un modèle qu'on vient d'échanger.
    pickCommit()
    const ancien = current
    adopter(secondary)
    secondary = ancien
    ecrireSecondaire()
    rafraichirEntete(currentHex())
  }
  carreSecondaire.addEventListener('pointerdown', (e) => {
    e.stopPropagation()
    e.preventDefault()
    permuter()
  })
  carrePrimaire.addEventListener('pointerdown', (e) => {
    e.stopPropagation()
    e.preventDefault()
    if (e.altKey) permuter()
  })
  histVider.addEventListener('pointerdown', (e) => {
    e.stopPropagation()
    e.preventDefault()
    if (historique.length === 0) {
      toast('History déjà vide')
      return
    }
    const n = historique.length
    historique = []
    ecrireHistorique()
    rendreHistorique()
    rafraichirVue()
    toast(`History vidée (${n} couleur${n > 1 ? 's' : ''})`)
  })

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

  /** Les DEUX champs hexadécimaux — celui de l'en-tête et celui de la vue
   * Valeur — passent par ici. C'est ce qui les empêche d'être deux vérités : ils
   * n'ont aucun état, ils affichent le modèle et lui écrivent. Un refus se dit
   * et restaure : jusqu'ici, une saisie invalide ne faisait RIEN et la valeur
   * fautive restait affichée — indiscernable d'un bug (leçon n°64). */
  const appliquerHex = (champ: HTMLInputElement): void => {
    const saisie = champ.value
    const hsv = hexToHsv(saisie)
    if (hsv === null) {
      const bon = currentHex()
      champ.value = bon
      toast(`« ${saisie} » n’est pas un code hexadécimal (#rrggbb) — ${bon} restauré`)
      return
    }
    ;[hue, sat, val] = hsv
    applyPicker()
  }
  for (const champ of [hexInput, hexValeur]) {
    champ.addEventListener('change', () => appliquerHex(champ))
    champ.addEventListener('pointerdown', (e) => e.stopPropagation())
  }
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
    rendreHistorique() // elle ne peint que panneau ouvert : c'est ICI qu'elle rattrape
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
    // `X` permute primaire et secondaire. Il vit dans CE gestionnaire, et c'est
    // ce qui le rend sûr : le filtre de modificateurs ci-dessus a déjà écarté
    // ⌘/Ctrl/⌥, donc le ⌘X qui coupe une sélection (main.ts) n'arrive jamais
    // ici. Ajouter un second écouteur aurait redemandé la même garde, et une
    // garde recopiée est une garde qu'on oublie.
    if (e.key === 'x' || e.key === 'X') {
      permuter()
      return
    }
    const n = Number(e.key)
    if (n >= 1 && n <= COULEURS.length) adopter(COULEURS[n - 1]!)
  })

  historique = lireListeHex(localStorage.getItem(LS_HISTORY), HISTORY_MAX)
  // Le secondaire relu par le MÊME filtre défensif que l'History (une liste
  // d'un élément) : une clé absente, cassée ou pas hexadécimale retombe sur le
  // défaut sans exception et sans emporter les deux autres préférences.
  secondary = lireListeHex(JSON.stringify([localStorage.getItem(LS_SECOND)]), 1)[0] ?? COULEURS[5]
  rendreHistorique()
  renderDots()
  {
    const prefs = lirePrefs()
    // Le mode d'harmonie se relit AVANT la vue : `montrerVue` dessine, et
    // dessiner l'Harmonie sur un mode encore par défaut la ferait clignoter
    // d'un schéma à l'autre au premier affichage.
    const m = HARMONIES.find((h) => h.id === prefs.harmonie)
    if (m) harmonie = m.id
    montrerVue(prefs.onglet, false)
  }
  setColor(COULEURS[0])
  return { setColor: adopter, getColor: () => current, pickFor, noterUsage }
}
