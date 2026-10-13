/**
 * MENUS (bloc 7, T3b) — la rangée Procreate « Libellé ····· valeur ⌄ » qui
 * ouvre une liste cochée, à la place du `<select>` natif.
 *
 * LE `<select>` RESTE LA VÉRITÉ. Il est caché (`hidden` : ni vu, ni atteint au
 * Tab) mais garde ses options et sa valeur : choisir une ligne écrit
 * `select.value` puis émet `input` et `change`, ce qu'émet le contrôle natif —
 * aucun lecteur (exporter.ts, rejeu.ts, prefs.ts) ne change. La liste se
 * CONSTRUIT à chaque ouverture depuis les options du moment : un repeuplement
 * (les tailles d'export selon le cadre) n'a rien à prévenir. Seule la valeur
 * écrite sur la rangée doit suivre un écrivain qui pose `value` SANS événement :
 * celui-là appelle `refleterMenu` (un `change` émis, lui, est suivi tout seul).
 *
 * UNE liste pour tous les menus (un seul ouvert à la fois), posée par
 * `placerPanneau` sous sa rangée, au-dessus quand la place manque. Hors du
 * chemin pointeur→pixel : aucun écouteur de document tant qu'aucun menu n'est
 * ouvert ; ouvert, un posé hors de la liste ou un défilement la referme.
 */
import { auBoutonUi, poserValeur } from './panneau-ui'
import { placerPanneau, type Cote, type Placement } from './placement'

interface Menu {
  select: HTMLSelectElement
  bouton: HTMLButtonElement
  valeur: HTMLElement
  /** La rangée entière (le `<label>`) : un posé dessus appartient au menu. */
  rangee: HTMLElement
}

const menus = new WeakMap<HTMLSelectElement, Menu>()
let liste: HTMLElement | null = null
let pose: Placement | null = null
let ouvert: Menu | null = null
/** Les lignes choisissables de la liste ouverte, et celle que vise le clavier. */
let lignes: HTMLElement[] = []
let active = -1
/** Le haut de la rangée quand la liste s'est posée (px écran). */
let rangeeHaut = 0

/** Remplace le `<select>` par sa rangée. À appeler APRÈS l'installeur qui le
 * peuple : la rangée naît avec la valeur du moment. */
export function installerMenu(select: HTMLSelectElement): void {
  if (menus.has(select)) return
  const rangee = select.closest('label') ?? select.parentElement ?? select
  const bouton = document.createElement('button')
  bouton.type = 'button'
  bouton.className = 'ui-menu'
  if (select.id !== '') bouton.id = `${select.id}-menu`
  bouton.setAttribute('aria-haspopup', 'listbox')
  bouton.setAttribute('aria-expanded', 'false')
  const valeur = document.createElement('span')
  valeur.className = 'ui-valeur'
  const chevron = document.createElement('span')
  chevron.className = 'ui-chevron'
  chevron.setAttribute('aria-hidden', 'true')
  chevron.textContent = '⌄'
  bouton.append(valeur, chevron)
  // AVANT le select : le premier contrôle d'un `<label>` est celui qu'il
  // désigne, si bien qu'un tap sur le libellé ouvre aussi le menu.
  select.before(bouton)
  select.hidden = true
  select.tabIndex = -1
  const m: Menu = { select, bouton, valeur, rangee }
  menus.set(select, m)
  auBoutonUi(bouton, () => {
    if (ouvert === m) fermerMenu(true)
    else ouvrir(m)
  })
  // ↑/↓ sur la rangée ouvrent, comme sur un `<select>` ; sans cet arrêt, les
  // flèches iraient au nudge de la sélection (main.ts).
  bouton.addEventListener('keydown', (ev) => {
    if (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp') return
    ev.preventDefault()
    ev.stopPropagation()
    if (ouvert !== m) ouvrir(m)
  })
  select.addEventListener('change', () => refleterMenu(select))
  refleterMenu(select)
}

/** La rangée relit son `<select>` : à appeler par tout écrivain qui pose
 * `value`, repeuple ou désactive sans émettre `change`. N'écrit que ce qui
 * change ; une liste ouverte sur une coche périmée se referme. */
export function refleterMenu(select: HTMLSelectElement | null): void {
  const m = select === null ? undefined : menus.get(select)
  if (m === undefined) return
  const o = m.select.options[m.select.selectedIndex]
  poserValeur(m.valeur, o === undefined ? '' : o.label)
  if (m.bouton.disabled !== m.select.disabled) m.bouton.disabled = m.select.disabled
  if (ouvert === m) fermerMenu(false)
}

/** Ferme le menu ouvert, sans rien choisir. `true` s'il y en avait un. */
export function fermerMenu(rendreFocus = false): boolean {
  const m = ouvert
  if (m === null || liste === null) return false
  ouvert = null
  liste.hidden = true
  liste.removeAttribute('aria-activedescendant')
  pose?.liberer()
  m.bouton.setAttribute('aria-expanded', 'false')
  m.bouton.removeAttribute('aria-controls')
  document.removeEventListener('pointerdown', dehors, true)
  document.removeEventListener('scroll', defile, true)
  if (rendreFocus) m.bouton.focus({ preventScroll: true })
  return true
}

function ouvrir(m: Menu): void {
  fermerMenu(false)
  const l = listeCommune()
  l.replaceChildren()
  lignes = []
  active = -1
  for (const enfant of m.select.children) {
    if (enfant instanceof HTMLOptionElement) ligne(l, enfant, false)
    else if (enfant instanceof HTMLOptGroupElement) {
      const titre = document.createElement('div')
      titre.className = 'ui-menu-groupe'
      titre.setAttribute('role', 'presentation')
      titre.textContent = enfant.label
      l.append(titre)
      for (const o of enfant.children) if (o instanceof HTMLOptionElement) ligne(l, o, enfant.disabled)
    }
  }
  const libelle = m.rangee.querySelector('.ui-libelle')?.textContent?.trim() ?? ''
  if (libelle === '') l.removeAttribute('aria-label')
  else l.setAttribute('aria-label', libelle)
  ouvert = m
  m.bouton.setAttribute('aria-expanded', 'true')
  m.bouton.setAttribute('aria-controls', l.id)
  // La liste couvre sa rangée : elle se lit comme son prolongement.
  const largeur = `${Math.round(m.rangee.getBoundingClientRect().width)}px`
  if (l.style.minWidth !== largeur) l.style.minWidth = largeur
  l.hidden = false
  pose?.actualiser()
  rangeeHaut = m.rangee.getBoundingClientRect().top
  activer(active >= 0 ? active : suivante(-1, 1))
  l.focus({ preventScroll: true })
  document.addEventListener('pointerdown', dehors, true)
  document.addEventListener('scroll', defile, true)
}

/** Une ligne : la coche devant l'option en vigueur, grisée si inactive. */
function ligne(l: HTMLElement, o: HTMLOptionElement, groupeInactif: boolean): void {
  const d = document.createElement('div')
  d.id = `ui-menu-option-${lignes.length}`
  d.setAttribute('role', 'option')
  d.dataset.valeur = o.value
  d.setAttribute('aria-selected', String(o.selected))
  if (o.disabled || groupeInactif) d.setAttribute('aria-disabled', 'true')
  const coche = document.createElement('span')
  coche.className = 'ui-menu-coche'
  coche.setAttribute('aria-hidden', 'true')
  coche.textContent = o.selected ? '✓' : ''
  const texte = document.createElement('span')
  texte.textContent = o.label
  d.append(coche, texte)
  l.append(d)
  if (o.selected) active = lignes.length
  lignes.push(d)
}

const inactive = (i: number): boolean => lignes[i]?.getAttribute('aria-disabled') === 'true'

/** La prochaine ligne choisissable dans le sens `pas`, ou `depuis` si aucune. */
function suivante(depuis: number, pas: 1 | -1): number {
  for (let i = depuis + pas; i >= 0 && i < lignes.length; i += pas) if (!inactive(i)) return i
  return depuis
}

function activer(i: number): void {
  if (liste === null || i < 0 || i >= lignes.length) return
  lignes[active]?.classList.remove('actif')
  active = i
  const d = lignes[i]!
  d.classList.add('actif')
  liste.setAttribute('aria-activedescendant', d.id)
  // La liste défile seule (jamais `scrollIntoView`, qui peut faire défiler ses
  // ancêtres — et un défilement d'ailleurs la referme).
  const haut = d.offsetTop
  const bas = haut + d.offsetHeight
  if (haut < liste.scrollTop) liste.scrollTop = haut
  else if (bas > liste.scrollTop + liste.clientHeight) liste.scrollTop = bas - liste.clientHeight
}

/** Écrit le choix dans le `<select>` et émet ce qu'il aurait émis — rien
 * quand la valeur ne change pas, comme le contrôle natif. */
function choisir(i: number): void {
  const m = ouvert
  const d = lignes[i]
  if (m === null || d === undefined || inactive(i)) return
  fermerMenu(true)
  const v = d.dataset.valeur ?? ''
  if (m.select.value === v) return
  m.select.value = v
  m.select.dispatchEvent(new Event('input', { bubbles: true }))
  m.select.dispatchEvent(new Event('change', { bubbles: true }))
}

/** Un posé hors de la liste et de sa rangée ferme sans choisir. Sur la
 * rangée, c'est son propre clic qui referme. */
function dehors(ev: PointerEvent): void {
  const t = ev.target
  if (ouvert === null || liste === null || !(t instanceof Node)) return
  if (liste.contains(t) || ouvert.rangee.contains(t)) return
  fermerMenu(false)
}

/** Le panneau défile sous la liste : elle ne viserait plus sa rangée. Un
 * défilement est annoncé à la frame qui SUIT : celui qui a précédé l'ouverture
 * (la rangée amenée dans la vue avant le tap) arrive après elle, la rangée n'a
 * alors pas bougé depuis la pose, et la liste reste. */
function defile(ev: Event): void {
  const t = ev.target
  if (ouvert === null || liste === null || (t instanceof Node && liste.contains(t))) return
  if (Math.abs(ouvert.rangee.getBoundingClientRect().top - rangeeHaut) < 0.5) return
  fermerMenu(false)
}

/** Sous la rangée s'il y a la place (ou plus qu'au-dessus), sinon au-dessus. */
function coteListe(): Cote {
  if (ouvert === null || liste === null) return 'bas'
  const r = ouvert.rangee.getBoundingClientRect()
  const h = liste.scrollHeight + liste.offsetHeight - liste.clientHeight
  const dessous = innerHeight - 16 - r.bottom
  const dessus = r.top - 16
  return h <= dessous || dessous >= dessus ? 'bas' : 'haut'
}

function listeCommune(): HTMLElement {
  if (liste !== null) return liste
  const l = document.createElement('div')
  l.id = 'ui-menu-liste'
  l.className = 'ui-menu-liste'
  l.setAttribute('role', 'listbox')
  l.tabIndex = -1
  l.hidden = true
  // Le posé reste dans la liste : ni focus perdu, ni filet du canvas.
  l.addEventListener('pointerdown', (ev) => {
    ev.stopPropagation()
    ev.preventDefault()
  })
  l.addEventListener('pointermove', (ev) => {
    const d = ev.target instanceof Element ? ev.target.closest<HTMLElement>('[role="option"]') : null
    const i = d === null ? -1 : lignes.indexOf(d)
    if (i >= 0 && i !== active && !inactive(i)) activer(i)
  })
  l.addEventListener('click', (ev) => {
    ev.stopPropagation()
    const d = ev.target instanceof Element ? ev.target.closest<HTMLElement>('[role="option"]') : null
    if (d !== null) choisir(lignes.indexOf(d))
  })
  // Ouverte, la liste garde le clavier, comme la liste native qu'elle
  // remplace (champs.ts la compte comme un champ : un texte en cours ne lui
  // prend ni Échap ni les flèches). Échap ne ferme QUE le menu.
  l.addEventListener('keydown', (ev) => {
    if (ouvert === null) return
    ev.stopPropagation()
    if (ev.key === 'Tab') {
      fermerMenu(true)
      return
    }
    if (ev.key === 'ArrowDown') activer(suivante(active, 1))
    else if (ev.key === 'ArrowUp') activer(suivante(active, -1))
    else if (ev.key === 'Home') activer(suivante(-1, 1))
    else if (ev.key === 'End') activer(suivante(lignes.length, -1))
    else if (ev.key === 'Enter' || ev.key === ' ') choisir(active)
    else if (ev.key === 'Escape') fermerMenu(true)
    else return
    ev.preventDefault()
  })
  // Le focus parti AILLEURS (pas vers le corps du document, pas vers la rangée
  // qui va refermer elle-même) : la liste ne reste pas ouverte sans clavier.
  l.addEventListener('focusout', (ev) => {
    const vers = ev.relatedTarget
    if (ouvert === null || !(vers instanceof Node) || l.contains(vers) || ouvert.rangee.contains(vers)) return
    fermerMenu(false)
  })
  document.body.appendChild(l)
  liste = l
  pose = placerPanneau(l, {
    ancre: () => ouvert?.bouton ?? null,
    appui: () => ouvert?.rangee ?? null,
    cote: coteListe,
    align: 'debut',
    ouvert: () => ouvert !== null,
  })
  return l
}
