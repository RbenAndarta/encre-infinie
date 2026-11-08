import { auBoutonUi, fermerBulles, poserLectures } from './panneau-ui'
import { installerMenu, refleterMenu } from './menu-ui'
import { dansUnChamp } from './champs'
import { studioGardeClavier } from './brushstudio'
import { setCanvasClair } from './theme'
import { annonceCouleurActive } from './prefs'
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

import { installRowDrag, type Cible } from './rowdrag'
import { setPopoverFlottant } from './tools'
import { bornesPanneau, placerPanneau } from './placement'

export const COULEURS = [
  '#1c1c1e', // encre
  '#e04a3f', // rouge
  '#2662d9', // bleu
  '#2e9245', // vert
  '#f2a33c', // orange
  '#f7f5f0', // blanc papier (utile pour dessiner dans l'encre)
] as const

/**
 * Palettes v1 : une liste PLATE d'hexadécimaux (les « pastilles perso »). Depuis
 * la T6, cette clé est en LECTURE SEULE — elle n'est plus écrite, et surtout
 * jamais effacée : on ne détruit pas la source d'une migration. Un utilisateur
 * qui reviendrait sur une version antérieure retrouve ses couleurs.
 */
const LS_KEY = 'encre-palette-v1'
/** Palettes v2 : des palettes NOMMÉES de swatches, la palette active, et les
 * noms donnés aux couleurs. Écrite seule ; lue avec v1 en repli. */
const LS_PALETTES = 'encre-palettes-v2'
/** Fenêtre flottante (T7) : détachée ou non, et où. Clé à part des autres —
 * une position illisible ne doit emporter ni les palettes ni l'onglet actif. */
const LS_FENETRE = 'encre-couleur-fenetre-v1'
/** Thème de canvas courant (T8) : un identifiant, rien d'autre. Le fond réel
 * reste persisté avec le document (meta `background`) — cette clé ne dit que
 * QUEL thème a été choisi, pour que la palette « Défaut » existe dès le premier
 * affichage (voir `themeId`). */
const LS_THEME = 'encre-theme-v1'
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

// ——— palettes NOMMÉES (T6) : modèle, migration, noms de couleur ———

/** Une couleur d'une palette. `nom` est celui que l'utilisateur a DONNÉ ; quand
 * il manque, la vue Cards affiche le nom APPROXIMATIF dérivé de la couleur —
 * deux choses distinctes, et c'est pourquoi le champ reste optionnel plutôt que
 * pré-rempli (un nom pré-rempli deviendrait un nom donné au premier chargement,
 * et on ne saurait plus le recalculer si la couleur changeait). */
export interface Swatch {
  hex: string
  nom?: string
}

export interface PaletteRec {
  id: string
  nom: string
  swatches: Swatch[]
  /** La palette par DÉFAUT : ni renommable, ni supprimable, ni modifiable. Elle
   * n'est jamais persistée — elle est REconstruite à chaque chargement, si bien
   * que le thème de la T8 pourra la fournir sans avoir à migrer quoi que ce
   * soit. `Dupliquer` en donne une copie éditable : la fixité n'enferme pas. */
  fixe?: boolean
}

export interface ModelePalettes {
  palettes: PaletteRec[]
  activeId: string
}

const ID_DEFAUT = 'defaut'

/** Les six pastilles rapides (touches 1-6) SONT la palette par défaut. Elle est
 * fabriquée à chaque appel : personne ne peut la muter par mégarde. Ses couleurs
 * viennent du THÈME (T8) — c'est le sens de « le thème fournit les palettes par
 * défaut » ; elles ne sont donc jamais persistées, et changer de thème n'a
 * aucune donnée à migrer. */
const paletteDefaut = (couleurs: readonly string[] = COULEURS): PaletteRec => ({
  id: ID_DEFAUT,
  nom: 'Défaut',
  fixe: true,
  swatches: couleurs.map((hex) => ({ hex })),
})

const hexNormalise = (v: unknown): string | null => {
  if (typeof v !== 'string') return null
  const m = /^#?([0-9a-f]{6})$/i.exec(v.trim())
  return m === null ? null : '#' + m[1]!.toLowerCase()
}

/**
 * Lecture des DEUX formats, écriture du neuf seul (`ecrirePalettes`) — et v1
 * n'est JAMAIS effacée. C'est une fonction PURE : elle ne lit ni n'écrit
 * `localStorage`, elle reçoit les deux textes bruts. C'est ce qui la rend
 * testable sans navigateur ET incapable de détruire quoi que ce soit en cas de
 * bug — ce projet a déjà perdu un trait de Reda sur une migration silencieuse
 * (leçon n°36), et la garantie qui compte ici est structurelle, pas prudente.
 *
 * Défensif à chaque étage, dans l'esprit de `lireListeHex` : une palette
 * illisible ne fait pas perdre les autres, une couleur illisible ne fait pas
 * perdre les autres couleurs, et un v2 entièrement inexploitable retombe sur la
 * migration de v1 plutôt que sur du vide.
 */
export function lirePalettes(
  brutV2: string | null,
  brutV1: string | null,
  /** Couleurs de la palette FIXE — fournies par le thème (T8). */
  couleursDefaut: readonly string[] = COULEURS,
): { modele: ModelePalettes; source: 'v2' | 'v1' | 'defaut'; v2Illisible: boolean } {
  const depuisV2 = (): ModelePalettes | null => {
    if (brutV2 === null) return null
    let o: unknown
    try {
      o = JSON.parse(brutV2)
    } catch {
      return null
    }
    if (o === null || typeof o !== 'object') return null
    const brut = (o as { palettes?: unknown }).palettes
    if (!Array.isArray(brut)) return null
    const palettes: PaletteRec[] = []
    for (const p of brut) {
      if (p === null || typeof p !== 'object') continue
      const r = p as { id?: unknown; nom?: unknown; swatches?: unknown }
      // L'id de la palette FIXE ne peut pas venir du disque : deux entrées de
      // même id feraient deux vérités pour une seule palette active.
      if (typeof r.id !== 'string' || r.id === '' || r.id === ID_DEFAUT) continue
      if (palettes.some((x) => x.id === r.id)) continue
      const swatches: Swatch[] = []
      if (Array.isArray(r.swatches)) {
        for (const s of r.swatches) {
          // Deux formes acceptées : la chaîne nue et l'objet nommé. La première
          // n'existe pas encore sur disque ; elle est là pour qu'un export à la
          // main (vague 7) reste lisible sans cérémonie.
          const hex = hexNormalise(typeof s === 'string' ? s : (s as { hex?: unknown } | null)?.hex)
          if (hex === null) continue
          const nom =
            s !== null && typeof s === 'object' && typeof (s as { nom?: unknown }).nom === 'string'
              ? ((s as { nom: string }).nom.trim() || undefined)
              : undefined
          swatches.push(nom === undefined ? { hex } : { hex, nom })
        }
      }
      palettes.push({
        id: r.id,
        nom: typeof r.nom === 'string' && r.nom.trim() !== '' ? r.nom.trim() : 'Palette',
        swatches,
      })
    }
    // Un v2 dont il ne reste RIEN d'exploitable n'est pas un v2 : on retombe sur
    // v1 plutôt que d'annoncer une migration faite sur du vide.
    if (palettes.length === 0) return null
    const active = (o as { active?: unknown }).active
    const activeId =
      typeof active === 'string' && (active === ID_DEFAUT || palettes.some((p) => p.id === active))
        ? active
        : palettes[0]!.id
    return { palettes, activeId }
  }

  const v2 = depuisV2()
  if (v2) {
    return {
      modele: { ...v2, palettes: [paletteDefaut(couleursDefaut), ...v2.palettes] },
      source: 'v2',
      v2Illisible: false,
    }
  }
  // Un v2 PRÉSENT mais inexploitable n'est pas la même chose qu'un v2 absent :
  // l'appelant ne doit pas l'écraser au chargement (on ne remplace pas un
  // fichier qu'on n'a pas su lire — il est peut-être réparable à la main), et
  // il doit pouvoir le DIRE. Un repli silencieux serait exactement la migration
  // muette de la leçon n°36.
  const v2Illisible = brutV2 !== null

  // Migration v1 → v2 : la liste plate devient UNE palette nommée, dans le même
  // ORDRE. Rien n'est jeté au passage — le plafond de 12 de l'ancien « + » a
  // disparu avec lui (voir `rangerCourante`).
  const v1 = lireListeHex(brutV1, Infinity)
  if (v1.length > 0) {
    const perso: PaletteRec = {
      id: 'perso',
      nom: 'Perso',
      swatches: v1.map((hex) => ({ hex })),
    }
    return {
      modele: { palettes: [paletteDefaut(couleursDefaut), perso], activeId: perso.id },
      source: 'v1',
      v2Illisible,
    }
  }
  return {
    modele: { palettes: [paletteDefaut(couleursDefaut)], activeId: ID_DEFAUT },
    source: 'defaut',
    v2Illisible,
  }
}

/**
 * Auto-test de la migration (T6). Il ne prouve rien tant qu'on ne l'a pas vu
 * CRIER (leçon n°75, temps 1) : `saboter` remplace le résultat de la lecture par
 * une version volontairement fautive et le même vérificateur doit alors
 * échouer. Le sabotage vit ici, pas dans le chemin de production — il n'est
 * atteignable que par l'argument.
 *
 * Les attendus sont écrits en DUR, jamais dérivés de `lirePalettes` : des
 * échantillons fabriqués par la fonction testée se seraient décalés des deux
 * côtés à la fois et l'auto-test serait resté vert sur du faux (leçon n°79).
 */
export function palettesMigrationSelfTest(saboter = 0): {
  saboter: number
  total: number
  echecs: number
  details: Array<{ cas: string; ok: boolean; dit: string }>
} {
  const V1 = '["#ff0000","#00ff00","#0000ff","#123456","#abcdef"]'
  const ATTENDU_V1 = ['#ff0000', '#00ff00', '#0000ff', '#123456', '#abcdef']
  const V2 = JSON.stringify({
    v: 2,
    active: 'p2',
    palettes: [
      { id: 'p1', nom: 'Terres', swatches: [{ hex: '#8b5a2b' }, { hex: '#c19a6b', nom: 'Sable' }] },
      { id: 'p2', nom: 'Nuit', swatches: ['#0b1026', '#1b2a4a', '#2e4372'] },
    ],
  })
  const lire = (
    v2: string | null,
    v1: string | null,
  ): { modele: ModelePalettes; source: string; v2Illisible: boolean } => {
    const r = lirePalettes(v2, v1)
    if (saboter === 0) return r
    const p = r.modele.palettes.map((x) => ({ ...x, swatches: [...x.swatches] }))
    // 1 : la dernière couleur migrée est perdue (le mode d'échec HISTORIQUE —
    // une migration qui « marche » à une entrée près) ;
    // 2 : l'ordre est inversé ; 3 : v1 l'emporte sur v2 (le mauvais gagnant).
    if (saboter === 1 && p[1]) p[1].swatches.pop()
    if (saboter === 2 && p[1]) p[1].swatches.reverse()
    if (saboter === 3 && v1 !== null) return lirePalettes(null, v1)
    return { modele: { ...r.modele, palettes: p }, source: r.source, v2Illisible: r.v2Illisible }
  }
  const details: Array<{ cas: string; ok: boolean; dit: string }> = []
  const verifier = (cas: string, ok: boolean, dit: string): void => {
    details.push({ cas, ok, dit })
  }
  const hexs = (m: ModelePalettes, i: number): string[] =>
    (m.palettes[i]?.swatches ?? []).map((s) => s.hex)

  // 1. v1 SEUL → migré, zéro couleur perdue, ORDRE préservé
  {
    const { modele, source } = lire(null, V1)
    const got = hexs(modele, 1)
    verifier(
      'v1 seul → migré',
      source === 'v1' &&
        modele.palettes.length === 2 &&
        got.length === ATTENDU_V1.length &&
        got.every((h, i) => h === ATTENDU_V1[i]) &&
        modele.activeId === 'perso',
      `source=${source} couleurs=${got.join(',')} active=${modele.activeId}`,
    )
  }
  // 2. v2 PRÉSENT (v1 absent) → v2 lu tel quel, nom de swatch conservé.
  // Les accès sont en `?.` : un vérificateur qui PLANTE sur une donnée sabotée
  // ne dit pas « défaut », il dit « erreur » — et une exception n'est pas un
  // résultat de test (leçon n°75 : la contre-preuve doit CRIER, pas casser).
  {
    const { modele, source } = lire(V2, null)
    verifier(
      'v2 présent → v2 lu',
      source === 'v2' &&
        modele.palettes.length === 3 &&
        modele.palettes[1]?.nom === 'Terres' &&
        modele.palettes[1]?.swatches[1]?.nom === 'Sable' &&
        modele.activeId === 'p2' &&
        hexs(modele, 2).join(',') === '#0b1026,#1b2a4a,#2e4372',
      `source=${source} palettes=${modele.palettes.map((p) => p.nom).join('/')}`,
    )
  }
  // 3. LES DEUX → v2 gagne, et v1 est IGNORÉE (aucune de ses couleurs)
  {
    const { modele, source } = lire(V2, V1)
    const toutes = modele.palettes.flatMap((p) => p.swatches.map((s) => s.hex))
    verifier(
      'les deux → v2 gagne',
      source === 'v2' && !ATTENDU_V1.some((h) => toutes.includes(h)),
      `source=${source} v1 présente ? ${ATTENDU_V1.some((h) => toutes.includes(h))}`,
    )
  }
  // 4. v2 CORROMPU → repli sur v1, sans rien détruire (la lecture est pure)
  for (const [nom, brut] of [
    ['jsonCassé', 'zz{'],
    ['pasUnObjet', '"texte"'],
    ['sansPalettes', '{"v":2}'],
    ['palettesVide', '{"v":2,"palettes":[]}'],
    ['entréesIllisibles', '{"v":2,"palettes":[3,null,{"nom":"sans id"}]}'],
  ] as const) {
    const { modele, source, v2Illisible } = lire(brut, V1)
    const got = hexs(modele, 1)
    verifier(
      `v2 corrompu (${nom}) → repli v1, v2 signalée illisible`,
      source === 'v1' &&
        v2Illisible &&
        got.length === ATTENDU_V1.length &&
        got.every((h, i) => h === ATTENDU_V1[i]),
      `source=${source} illisible=${v2Illisible} couleurs=${got.length}`,
    )
  }
  // 5. AUCUN des deux → la palette par défaut, seule, et RIEN à réécrire
  {
    const { modele, source, v2Illisible } = lire(null, null)
    verifier(
      'aucun → palette par défaut seule',
      source === 'defaut' &&
        !v2Illisible &&
        modele.palettes.length === 1 &&
        modele.palettes[0]?.fixe === true &&
        hexs(modele, 0).join(',') === COULEURS.join(','),
      `source=${source} palettes=${modele.palettes.length} couleurs=${hexs(modele, 0).length}`,
    )
  }
  // 6. v1 ABÎMÉE → les entrées illisibles sautent, les autres restent en ordre
  {
    const { modele } = lire(null, '["#ff0000",42,"pas une couleur",null,"#0000ff","#FF0000"]')
    const got = hexs(modele, 1)
    verifier(
      'v1 abîmée → le reste survit',
      got.join(',') === '#ff0000,#0000ff',
      `couleurs=${got.join(',')}`,
    )
  }
  // 7. La palette FIXE ne peut pas venir du disque (une seule vérité)
  {
    const { modele } = lire(
      '{"v":2,"active":"defaut","palettes":[{"id":"defaut","nom":"Faux défaut","swatches":["#010101"]},{"id":"p","nom":"P","swatches":["#020202"]}]}',
      null,
    )
    const defauts = modele.palettes.filter((p) => p.id === ID_DEFAUT)
    verifier(
      'id « defaut » du disque → ignoré',
      defauts.length === 1 &&
        defauts[0]?.fixe === true &&
        hexs(modele, 0).join(',') === COULEURS.join(','),
      `entrées defaut=${defauts.length}`,
    )
  }
  return { saboter, total: details.length, echecs: details.filter((d) => !d.ok).length, details }
}

// ——— thèmes de canvas (T8) ———

/**
 * Un thème = un fond, six couleurs par défaut (la palette « Défaut », donc les
 * touches 1-6), et une encre par défaut. La source d'Endless Paper
 * (`analyse-endlesspaper-app.md:172-174`) donne les NOMS et la RÈGLE — « change
 * fond et palettes par défaut, PAS les traits existants » — mais AUCUNE valeur
 * hexadécimale : les six jeux ci-dessous sont les NÔTRES, dérivés des noms.
 * Divergence à faire trancher à l'œil.
 *
 * `Whiteboard` est EXACTEMENT l'état par défaut du projet (papier `#f7f5f0`,
 * encre `#1c1c1e`, les six `COULEURS`) : un document neuf est donc déjà dans un
 * thème, personne n'a rien à migrer, et l'appliquer ne recuit rien.
 *
 * Invariant vérifié par `themesSelfTest` : un thème SOMBRE fournit une encre
 * CLAIRE. Sans ça, le premier trait posé après un changement de thème serait
 * invisible, et un échec indiscernable d'un succès (leçon n°64).
 */
export interface ThemeCanvas {
  id: string
  nom: string
  fond: string
  encre: string
  palette: readonly string[]
}

export const THEMES: readonly ThemeCanvas[] = [
  {
    id: 'whiteboard',
    nom: 'Whiteboard',
    fond: '#f7f5f0',
    encre: COULEURS[0],
    palette: COULEURS,
  },
  {
    id: 'carbon',
    nom: 'Carbon',
    fond: '#16161a',
    encre: '#f2f2f5',
    palette: ['#f2f2f5', '#ffb020', '#35c8e0', '#ff5c8a', '#9bd94a', '#6f6f7a'],
  },
  {
    id: 'chill',
    nom: 'Chill',
    fond: '#eaf1f6',
    encre: '#22333f',
    palette: ['#22333f', '#2f7fb5', '#46b3a6', '#7d8fa8', '#c96f6f', '#f0b429'],
  },
  {
    id: 'warm',
    nom: 'Warm',
    fond: '#f7efe2',
    encre: '#3a2f26',
    palette: ['#3a2f26', '#c1502e', '#d9884a', '#8a6a3f', '#6b8e4e', '#b23a48'],
  },
  {
    id: 'chalkboard',
    nom: 'Chalkboard',
    fond: '#24352c',
    encre: '#f3f1e7',
    palette: ['#f3f1e7', '#ffd9a0', '#a8d8ff', '#ffb3c6', '#b8e986', '#dcd0ff'],
  },
  {
    id: 'blueprint',
    nom: 'Blueprint',
    fond: '#10335c',
    encre: '#dfe9f5',
    palette: ['#dfe9f5', '#7fb3ff', '#a8c8e8', '#ffd166', '#9ad1c0', '#ef8a7a'],
  },
]

/** Luminance relative sRGB (WCAG) — la même formule que partout ailleurs dans
 * l'industrie, écrite ici parce qu'elle sert de CRITÈRE et pas de décoration. */
function luminance(hex: string): number {
  const hsv = hexToHsv(hex)
  if (hsv === null) return 0
  const [r, g, b] = hsvToRgb(hsv[0], hsv[1], hsv[2]).map((c) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/**
 * Auto-test des thèmes (T8). Il ne vérifie pas des goûts — il vérifie
 * l'invariant qui rend un thème UTILISABLE : l'encre par défaut doit trancher
 * sur le fond, sinon le premier trait est invisible (leçon n°64). Six couleurs
 * exactement, toutes lisibles, et un contraste d'au moins 0,35 de luminance.
 * `saboter = 1` met une encre noire sur le thème sombre : la vérification DOIT
 * crier (leçon n°75, temps 1).
 */
export function themesSelfTest(saboter = 0): {
  saboter: number
  total: number
  echecs: number
  details: Array<{ theme: string; contraste: number; ok: boolean; dit: string }>
} {
  const details: Array<{ theme: string; contraste: number; ok: boolean; dit: string }> = []
  for (const t of THEMES) {
    const encre = saboter === 1 && luminance(t.fond) < 0.25 ? '#000000' : t.encre
    const contraste = Math.abs(luminance(encre) - luminance(t.fond))
    // Tous les littéraux en MINUSCULES, dérivé de la structure et non
    // réénuméré (leçon n°79) : les comparaisons de `appliquerTheme` normalisent
    // les deux côtés, mais un thème écrit en majuscules rendrait le no-op
    // dépendant d'un détail d'écriture — autant l'interdire ici, une fois.
    const casseOk = [t.fond, t.encre, ...t.palette].every((h) => h === h.toLowerCase())
    const hexOk =
      casseOk &&
      hexToHsv(t.fond) !== null &&
      hexToHsv(encre) !== null &&
      t.palette.length === 6 &&
      t.palette.every((h) => hexToHsv(h) !== null)
    details.push({
      theme: t.nom,
      contraste: +contraste.toFixed(3),
      ok: hexOk && contraste >= 0.35,
      dit:
        `fond ${t.fond} (L=${luminance(t.fond).toFixed(3)}) · encre ${encre} ` +
        `(L=${luminance(encre).toFixed(3)}) · ${t.palette.length} couleurs` +
        (casseOk ? '' : ' · LITTÉRAL EN MAJUSCULES'),
    })
  }
  return { saboter, total: details.length, echecs: details.filter((d) => !d.ok).length, details }
}

/**
 * Nom APPROXIMATIF d'une couleur (vue Cards, handbook §6) : une table de
 * secteurs teinte/saturation/luminosité, pas un dictionnaire. Il est approximatif
 * et le dit — c'est un repère de lecture et le pont d'accessibilité vers les
 * Color Cards de la vague 10, jamais une identité (deux hexadécimaux voisins
 * portent le même nom, et c'est voulu).
 */
const TEINTES: Array<[number, string]> = [
  [15, 'Rouge'],
  [45, 'Orange'],
  [70, 'Jaune'],
  [100, 'Jaune vert'],
  [150, 'Vert'],
  [175, 'Vert d’eau'],
  [200, 'Cyan'],
  [240, 'Bleu'],
  [270, 'Bleu violet'],
  [300, 'Violet'],
  [330, 'Magenta'],
  [345, 'Rose'],
]

export function nomApproximatif(hex: string): string {
  const hsv = hexToHsv(hex)
  if (hsv === null) return 'Couleur'
  const [h, s, v] = hsv
  if (v <= 0.06) return 'Noir'
  if (s <= 0.1) {
    if (v >= 0.94) return 'Blanc'
    if (v >= 0.75) return 'Gris clair'
    if (v >= 0.45) return 'Gris'
    if (v >= 0.2) return 'Gris foncé'
    return 'Noir'
  }
  // Au-delà du dernier seuil (345°) on revient au ROUGE : la teinte est
  // circulaire, et `find` ne le sait pas.
  const base = TEINTES.find(([max]) => h < max)?.[1] ?? 'Rouge'
  if (v <= 0.32) return `${base} sombre`
  if (s <= 0.3) return `${base} grisé`
  if (v >= 0.85 && s <= 0.5) return `${base} pâle`
  if (v >= 0.85 && s >= 0.85) return `${base} vif`
  return base
}

/** Largeur commune des surfaces de la vue (carré sat/val et curseurs) : c'est
 * la largeur de CONTENU du panneau (bloc 7, Couleurs T3 : 360 de large,
 * rembourrage 12 — `#palette` dans index.html porte la même cote). */
const VUE_W = 336

/**
 * Disque (bloc 7, Couleurs T3 — la géométrie de Procreate) : Ø 296, anneau de
 * teinte de 40, jeu de 8, disque intérieur Ø 200 (le carré sat/lum écrêté au
 * cercle inscrit). La toile déborde le disque de 4 px de chaque côté : le
 * réticule d'anneau (Ø 36, centré sur le milieu de l'anneau) et son ombre
 * dépassent le bord extérieur de 1 à 3 px, et une toile au Ø exact les
 * écrêterait. Tout le dessin et tout le picking se font en px CSS depuis le
 * CENTRE de la toile — la marge n'entre dans aucun rayon.
 */
const DISQUE_D = 296
const DISQUE_TOILE = DISQUE_D + 2 * 4
const D_R_EXT = DISQUE_D / 2
const D_ANNEAU = 40
const D_R_INT = D_R_EXT - D_ANNEAU
const D_R_SV = D_R_INT - 8

/** Roue d'Harmonie (T3 de la vague 5) : teinte en angle, saturation en rayon —
 * une géométrie DIFFÉRENTE de celle du Disque, au même diamètre que lui (B5). */
const ROUE_D = DISQUE_D
const R_EXT = ROUE_D / 2 - 2

/**
 * COLOR COMPANION RÉDUIT (Calques T11c, B9) : la fenêtre flottante fait 232 de
 * large (contenu 206, rembourrage 12, liseré 1) ; le Disque et la roue d'Harmonie
 * y passent à Ø 196, le champ Classique à la largeur du contenu. Les surfaces
 * gardent leur géométrie de DESSIN (296, 336 × 260) : seule leur taille
 * d'AFFICHAGE change. Le picking se ramène déjà à la boîte rendue (`r.width`,
 * leçon n°50) et le bitmap reste cuit à la densité pleine — plus fin que
 * l'affichage, jamais plus flou, et aucune couche à recuire au détachement.
 */
const COMPAGNON_CONTENU = 206
const COMPAGNON_ECHELLE_ROUE = 196 / DISQUE_D
const COMPAGNON_ECHELLE_CHAMP = COMPAGNON_CONTENU / VUE_W

/**
 * Teinte ↔ angle : 0° (rouge) EN HAUT, croissant dans le SENS HORAIRE.
 * Procreate ne documente pas son orientation et ses captures montrent une autre
 * origine ; celle-ci est la nôtre, choisie parce qu'elle est la plus répandue et
 * qu'elle rend le raisonnement d'harmonie lisible (un complémentaire est en bas).
 * Divergence assumée, écrite au dossier de gate.
 */
const angleDeTeinte = (h: number): number => ((h - 90) * Math.PI) / 180
const teinteDAngle = (a: number): number => (((a * 180) / Math.PI + 90) % 360 + 360) % 360

/**
 * Les quatre conversions de couleur du projet. EXPORTÉES depuis la vague 5 T9 :
 * la dynamique de couleur (`colordyn.ts`) tire ses teintes par les MÊMES
 * fonctions que le sélecteur, sans quoi deux algèbres du même aller-retour
 * divergeraient au premier arrondi (leçon n°60). Elles restent définies ici
 * parce que c'est ici qu'elles sont le plus utilisées, et parce que
 * `colorRoundTripSelfTest` les garde déjà au bit.
 */
export function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const f = (n: number) => {
    const k = (n + h / 60) % 6
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1))
  }
  return [Math.round(f(5) * 255), Math.round(f(3) * 255), Math.round(f(1) * 255)]
}

export function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')
}

/** RVB 0-255 → TSL. Une seule implémentation, appelée aussi par `hexToHsv` :
 * la vue Valeur écrit en RVB et l'en-tête en hexadécimal, deux portes sur le
 * même modèle — deux conversions séparées en feraient deux vérités. */
export function rgbToHsv(r255: number, g255: number, b255: number): [number, number, number] {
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

/** Hexadécimal → RVB 0-255, ou `null` si la chaîne n'est pas une couleur. Le
 * SEUL endroit qui lit la forme `#rrggbb` — `hexToHsv` passe par lui, et la
 * dynamique de couleur (T9) aussi : un second analyseur aurait sa propre idée
 * du dièse, de la casse et des espaces. */
export function hexToRgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return null
  const v0 = parseInt(m[1]!, 16)
  return [(v0 >> 16) & 255, (v0 >> 8) & 255, v0 & 255]
}

export function hexToHsv(hex: string): [number, number, number] | null {
  const rgb = hexToRgb(hex)
  if (rgb === null) return null
  return rgbToHsv(rgb[0], rgb[1], rgb[2])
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
  /** Glyphe de l'onglet (B2) : le contenu d'un SVG 20 × 20 au trait 1,5. */
  icone: string
  el: HTMLElement
  /** Redessine la vue DEPUIS le modèle. Appelée à l'entrée du panneau et à
   * chaque changement du modèle — jamais par frame, jamais sur une vue cachée. */
  draw(): void
}

export interface PaletteApi {
  setColor(color: string): void
  getColor(): string
  /** Couleur SECONDAIRE (T5). Lue — jamais écrite — par la dynamique de couleur
   * de la brosse (T9), qui tire ses traits entre la primaire et elle. */
  getSecondary(): string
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
  /** Reprend la couleur PRÉCÉDENTE (appui long sur la pastille, B10 — T11b) :
   * `'reprise'`, ou le motif du refus (`'vide'` : aucune ; `'ciblage'` : un
   * choix ciblé est en cours) — l'appelant le dit. */
  reprendrePrecedente(): 'reprise' | 'vide' | 'ciblage'
  /** La couleur PRÉCÉDENTE, sans la reprendre (le second arrêt d'un dégradé neuf). */
  getPrecedente(): string
}

export function installPalette(
  onChange: (color: string) => void,
  /** Messages transitoires. Injecté plutôt que réécrit ici : le toast de
   * `main.ts` porte SON minuteur, et un second minuteur sur le même élément
   * éteindrait le message de l'autre au milieu. */
  toast: (msg: string) => void,
  /**
   * Le FOND de canvas (T8), injecté comme le reste : ce module ne connaît ni la
   * pile de calques, ni les tuiles, ni la persistance. `poser` est le chemin
   * ENGAGÉ (`commitBackgroundColor`) — celui qui recuit le champ lointain ;
   * il n'est appelé que sur un choix de thème, jamais par un aperçu.
   */
  fond: { lire: () => string; poser: (hex: string) => void },
  /**
   * SWATCHDROP (ColorDrop T6b) : l'appui sur une pastille de palette est OFFERT
   * à `main.ts`, qui en fait un geste de pot de peinture (glisser hors du
   * panneau = remplir avec cette couleur). Rend `true` s'il prend le geste —
   * `adopter` est alors appelé au TAP relâché ; `false` : la couleur est adoptée
   * à l'appui, comme avant.
   */
  appuiNuance: (e: PointerEvent, hex: string, adopter: () => void) => boolean = () => false,
): PaletteApi {
  const host = document.getElementById('palette') as HTMLDivElement
  let current: string = COULEURS[0]
  /** Couleur SECONDAIRE : une réserve, pas un second modèle. Seul le primaire
   * est édité par les vues ; permuter échange deux chaînes et rien d'autre.
   * (Elle alimentera les Color Dynamics de la T9.) */
  let secondary: string = COULEURS[5]
  /** Dix dernières couleurs RÉELLEMENT UTILISÉES, la plus récente en tête. */
  let historique: string[] = []

  /**
   * Palettes NOMMÉES (T6). Les deux formats sont lus, le neuf seul est écrit,
   * et v1 n'est jamais effacée (voir `lirePalettes`). `sourcePalettes` sert au
   * banc et au dossier : dire d'OÙ vient ce qu'on affiche, plutôt que de le
   * deviner d'une longueur de liste.
   */
  /**
   * Thème de canvas COURANT (T8) : un CHOIX mémorisé, pas une valeur dérivée.
   * Le déduire de l'état aurait fait clignoter l'indicateur au premier coup de
   * pinceau — l'encre courante est justement ce que l'utilisateur change tout le
   * temps. Ce qui se DÉRIVE, c'est « le thème est-il encore respecté », et
   * seulement sur le FOND (voir `themeModifie`).
   *
   * Persisté en `localStorage` et non en meta IndexedDB comme le fond, et c'est
   * une divergence assumée avec le plan : la palette « Défaut » doit exister
   * AVANT le premier affichage du panneau, or IndexedDB est asynchrone — un
   * thème lu après coup aurait fait sauter les six pastilles et les touches 1-6
   * une fraction de seconde après le chargement. Le fond, lui, reste persisté là
   * où il l'a toujours été : c'est la partie qui appartient au document.
   */
  let themeId: string | null = null
  try {
    const brut = localStorage.getItem(LS_THEME)
    if (brut !== null && THEMES.some((t) => t.id === brut)) themeId = brut
  } catch {
    // stockage indisponible : on démarre sans thème mémorisé
  }
  const themeCourant = (): ThemeCanvas | null => THEMES.find((t) => t.id === themeId) ?? null

  /**
   * Dit au résolveur d'apparence si le papier courant est CLAIR (T3). Le seuil
   * est celui qui sert déjà à choisir une encre lisible sur un thème
   * (`luminance` > 0,25 dans `themesSelfTest`) : une seule règle de clarté dans
   * le module, pas deux qui divergeraient.
   *
   * Sans thème choisi, le papier est celui du projet depuis toujours — clair.
   */
  const pousserClarteCanvas = (): void => {
    const t = themeCourant()
    setCanvasClair(t === null ? true : luminance(t.fond) >= 0.25)
  }
  pousserClarteCanvas()

  let palettes: PaletteRec[] = []
  let activePaletteId = ID_DEFAUT
  let sourcePalettes: 'v2' | 'v1' | 'defaut' = 'defaut'
  /** Compact ou Cards. Déclarée ICI, tout en haut, et pas avec la vue qui
   * l'utilise : `ecrirePrefs` l'écrit et vit 900 lignes plus haut que l'onglet
   * Palettes — une déclaration « avec ses copines thématiques » l'aurait mise en
   * zone morte temporelle pour tout appel intermédiaire, et le typecheck ne voit
   * PAS ça (leçon n°11, trois récidives). */
  let vuePalettes: 'compact' | 'cards' = 'compact'
  /** Les CARTES de l'onglet Palettes sont-elles à refaire ? Levé par
   * `rendrePalettes` (donc par `majPalettes`, le changement de présentation et
   * le thème) ; baissé par `dessinerPalettes`, qui ne reconstruit qu'à ce prix.
   * Aucune carte ne montre la couleur courante : la fin d'un trait
   * (`noterUsage` → `rafraichirVue`) n'a donc rien à reconstruire, même
   * compagnon ouvert sur Palettes (Couleurs T9). Déclaré ici pour la même
   * raison que `vuePalettes` (leçon n°11). */
  let palettesSales = true
  /** Un fichier v2 PRÉSENT mais illisible : on ne l'écrase pas au chargement, et
   * l'onglet Palettes le DIT tant qu'il est là (un repli muet serait la
   * migration silencieuse de la leçon n°36 vue de l'autre côté). Remis à faux
   * par la première écriture RÉUSSIE, qui remplace justement le fichier fautif. */
  let v2Illisible = false
  /**
   * L'alerte qui porte cet état. Créée ICI, avec l'état qu'elle affiche, et non
   * dans l'onglet Palettes où elle s'affiche : `rendrePalettes` la pilote et vit
   * bien plus haut que cet onglet — la déclarer « avec ses copines visuelles »
   * l'aurait mise en zone morte temporelle pour tout appel intermédiaire, et le
   * typecheck ne voit PAS ça (leçon n°11).
   *
   * PERSISTANTE, pas un toast : un message de trois secondes n'aurait rien
   * signalé du tout — et de toute façon `toast` est intouchable pendant
   * l'installation (son élément est déclaré plus bas, même piège).
   */
  const alertePalettes = document.createElement('div')
  alertePalettes.className = 'ui-lecture cc-alerte'
  alertePalettes.setAttribute('data-ui-lignes', '')
  alertePalettes.setAttribute('aria-live', 'polite')
  alertePalettes.style.display = 'none'
  {
    let brutV2: string | null = null
    let brutV1: string | null = null
    try {
      brutV2 = localStorage.getItem(LS_PALETTES)
      brutV1 = localStorage.getItem(LS_KEY)
    } catch {
      // stockage indisponible : on démarre sur la palette par défaut
    }
    const lu = lirePalettes(brutV2, brutV1, themeCourant()?.palette ?? COULEURS)
    palettes = lu.modele.palettes
    activePaletteId = lu.modele.activeId
    sourcePalettes = lu.source
    v2Illisible = lu.v2Illisible
    poserLectures(alertePalettes, ['⚠ Palettes illisibles', sourcePalettes === 'v1'
      ? 'Anciennes restaurées' : 'Couleurs par défaut',
      'Modifier remplace', 'Export avant'])
    alertePalettes.title = 'Modifier remplace l’original. Exporte avant modification.'
  }
  const paletteActive = (): PaletteRec =>
    palettes.find((p) => p.id === activePaletteId) ?? palettes[0]!

  const dotsHost = document.createElement('div')
  dotsHost.className = 'pastilles'
  /** La grille du pied (B7) : 10 colonnes, au moins 3 rangs. */
  const PIED_COLONNES = 10
  const PIED_RANGS_MIN = 3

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

  // PRIMAIRE et SECONDAIRE (T5, handbook §1) : deux rectangles 40 × 20 à droite
  // du titre, le primaire à gauche (bloc 7, Couleurs T3). Le secondaire n'est
  // PAS un second modèle — c'est un hexadécimal en réserve ; seul le primaire
  // est édité par les vues, et permuter ne fait qu'échanger les deux chaînes.
  // Le carré « précédente » est parti : la comparaison vit sous la pointe, dans
  // le réticule SCINDÉ du Disque (courante / dernière de l'Historique). Le champ
  // hexadécimal aussi : il vit dans l'onglet Valeur (B6).
  const carrePrimaire = document.createElement('span')
  carrePrimaire.className = 'cc-carre cc-primaire'
  carrePrimaire.title = 'Couleur primaire — ⌥clic : permuter avec la secondaire'
  const carreSecondaire = document.createElement('span')
  carreSecondaire.className = 'cc-carre'
  carreSecondaire.title = 'Couleur secondaire — clic ou touche X : permuter'
  const pairePS = document.createElement('div')
  pairePS.className = 'cc-paire'
  pairePS.append(carrePrimaire, carreSecondaire)

  /**
   * La POIGNÉE (B1) remplace le bouton ⇱ : la tirer de plus de
   * `SEUIL_DETACHER` px détache le panneau en fenêtre flottante, comme on tire
   * le Color Companion de Procreate. Un clic sans glisser ne fait rien ; le
   * clavier (Entrée, Espace : un `click` de `detail` 0) détache, pour que le
   * compagnon reste atteignable sans souris. Masquée dans la fenêtre, dont la
   * barre a sa propre sortie (✕).
   */
  const poignee = document.createElement('button')
  poignee.type = 'button'
  poignee.className = 'cc-poignee'
  poignee.title = 'Glisser pour détacher le panneau'
  poignee.setAttribute('aria-label', 'Détacher le panneau Couleurs')

  const vueHost = document.createElement('div')
  vueHost.className = 'cc-vue'
  vueHost.id = 'cc-vue'
  vueHost.setAttribute('role', 'tabpanel')
  // Seule la vue défile : l'en-tête, la palette et les onglets restent des
  // frères fixes. Les listes de palettes gardent leur propre ascenseur.
  const corps = document.createElement('div')
  corps.className = 'cc-corps panneau-corps'
  corps.appendChild(vueHost)
  const ongletsHost = document.createElement('div')
  ongletsHost.className = 'cc-onglets'
  ongletsHost.setAttribute('role', 'tablist')
  ongletsHost.setAttribute('aria-label', 'Vues de la couleur')

  // ——— History (T5) : dix créneaux JOINTIFS + Vider, au-dessus de la palette ———
  const histHost = document.createElement('div')
  histHost.className = 'cc-history'
  const histTitre = document.createElement('div')
  histTitre.className = 'cc-aide'
  histTitre.textContent = 'Historique'
  const histVider = document.createElement('button')
  histVider.textContent = 'Vider'
  histVider.title = 'Vider les dix dernières couleurs utilisées'
  const histBarre = document.createElement('div')
  histBarre.className = 'cc-aide cc-history-titre'
  histBarre.append(histTitre, histVider)

  // Le pied dit QUELLE palette il montre : sans ce nom, les mêmes cases
  // changeraient de contenu sans que rien ne nomme l'état courant (règle UX de
  // Reda — jamais d'état sans indicateur). Sa sortie est le « … » à droite, qui
  // mène à l'onglet Palettes (B7).
  const cocheActive = document.createElement('span')
  cocheActive.className = 'cc-coche'
  cocheActive.textContent = '✓'
  const piedNom = document.createElement('span')
  const piedTitre = document.createElement('span')
  piedTitre.className = 'cc-pal-actif'
  piedTitre.append(piedNom, cocheActive)
  const piedPalettes = document.createElement('button')
  piedPalettes.className = 'cc-pal-plus'
  piedPalettes.textContent = '…'
  piedPalettes.title = 'Ouvrir l’onglet Palettes'
  piedPalettes.setAttribute('aria-label', 'Ouvrir l’onglet Palettes')
  const piedLigne = document.createElement('div')
  piedLigne.className = 'cc-aide cc-pied-titre'
  piedLigne.append(piedTitre, piedPalettes)
  const piedVide = document.createElement('div')
  piedVide.className = 'cc-aide cc-pied-vide'
  piedVide.textContent = 'Cliquez une case vide pour y ranger la couleur courante.'
  const pied = document.createElement('div')
  pied.className = 'cc-pied'
  pied.append(piedLigne, dotsHost, piedVide)

  // Ordre Procreate : poignée, titre (P/S à droite), vue, Historique et palette
  // en pied, barre d'onglets tout en bas. La ligne de titre GARDE la classe
  // `cc-entete` : c'est le nom que les bancs donnent aux frères fixes du panneau.
  const aideCouleurs = document.createElement('div')
  aideCouleurs.className = 'ui-entete cc-entete'
  aideCouleurs.innerHTML = `<h3 class="ui-titre">Couleurs</h3><button class="ui-info" data-ui-info aria-label="Aide : Couleurs et palettes" aria-expanded="false" aria-controls="cc-bulle">ⓘ</button>
    <div class="ui-bulle" id="cc-bulle" role="note" hidden><span class="ui-bulle-texte">Palette cochée : couleurs du pied.<br>Thème : fond et couleurs, sans repeindre.</span><button id="cc-aide-lien" class="ui-aide-lien" data-ui-aide="aide-couleurs">Lire dans l’Aide ›</button></div>`
  aideCouleurs.insertBefore(pairePS, aideCouleurs.querySelector('.ui-bulle'))
  // LE TITRE SUIT L'ONGLET (B8) : « Palettes » et son « + » sur l'onglet
  // Palettes, à la place de la paire P/S — la feuille choisit d'après
  // `data-vue`, `montrerVue` écrit le titre. Le « + » ouvre le menu de
  // création (posé plus bas, avec les cartes).
  const titreCouleurs = aideCouleurs.querySelector('.ui-titre') as HTMLHeadingElement
  const btnCreer = document.createElement('button')
  btnCreer.type = 'button'
  btnCreer.className = 'cc-pal-creer'
  btnCreer.textContent = '+'
  btnCreer.title = 'Créer une palette'
  btnCreer.setAttribute('aria-label', 'Nouvelle palette')
  btnCreer.setAttribute('aria-haspopup', 'menu')
  btnCreer.setAttribute('aria-expanded', 'false')
  aideCouleurs.insertBefore(btnCreer, aideCouleurs.querySelector('.ui-bulle'))
  pop.append(poignee, aideCouleurs, corps, histBarre, histHost, pied, ongletsHost)

  // ——— Color Companion (T7) : la fenêtre flottante ———
  //
  // Ce n'est PAS un troisième panneau plein écran : c'est le MÊME sous-arbre
  // (`pop`) déplacé entre deux hôtes — le dock `#palette` et cette fenêtre. Un
  // second exemplaire aurait été deux vérités pour une seule couleur ; ici il
  // n'y a structurellement qu'un `#selecteur-couleur` dans le document, et
  // « révéler » ne peut donc pas dupliquer quoi que ce soit. La factorisation
  // d'un gestionnaire de fenêtres commun (aide, Studio) ne se déclenche PAS ici,
  // et c'est dit pour qu'on ne la fasse pas à tort : elle n'aurait rien à
  // partager avec un panneau qui ne fait que changer de parent.
  //
  // FRÈRE de `#palette` (tous deux enfants directs de `body`, `position: fixed`),
  // jamais un enfant de la surface de dessin, et aucun écouteur posé sur elle.
  const fenetre = document.createElement('div')
  fenetre.id = 'couleur-fenetre'
  fenetre.style.display = 'none'
  const barreFenetre = document.createElement('div')
  barreFenetre.className = 'cf-barre'
  const barreTitre = document.createElement('span')
  // Le TITRE du compagnon (B9) : la ligne de titre du panneau est masquée dans la
  // fenêtre, c'est donc ce titre-ci que le sous-titre d'Harmonie suit.
  barreTitre.className = 'ui-titre'
  barreTitre.textContent = 'Couleurs'
  const btnDock = document.createElement('button')
  btnDock.textContent = '✕'
  btnDock.title = 'Rattacher le panneau à la barre'
  btnDock.setAttribute('aria-label', 'Rattacher le panneau Couleurs à la barre')
  barreFenetre.append(barreTitre, btnDock)
  barreFenetre.title = 'Glisser pour déplacer la fenêtre'
  fenetre.appendChild(barreFenetre)
  document.body.appendChild(fenetre)

  let detache = false
  /** Les surfaces à taille d'affichage double (B9) : pleine dans le dock,
   * réduite dans la fenêtre flottante. Retaillées au changement d'hôte. */
  const surfacesCompagnon: Array<{ el: HTMLCanvasElement; w: number; h: number; k: number }> = []
  const taillerSurface = (s: { el: HTMLCanvasElement; w: number; h: number; k: number }): void => {
    const k = detache ? s.k : 1
    s.el.style.width = `${s.w * k}px`
    s.el.style.height = `${s.h * k}px`
  }
  const surfaceCompagnon = (el: HTMLCanvasElement, w: number, h: number, k: number): void => {
    const s = { el, w, h, k }
    surfacesCompagnon.push(s)
    taillerSurface(s)
  }
  let fenX = 0
  let fenY = 0
  // La largeur de la fenêtre AVANT sa première mesure (masquée, l'observateur
  // ne la donne pas) : celle du compagnon réduit (B9), dérivée de la même cote
  // que la feuille — une fenêtre collée à droite ne recule plus au chargement.
  let fenW = COMPAGNON_CONTENU + 2 * 12 + 2
  let fenH = 200
  const placementFenetre = placerPanneau(fenetre, {
    ancre: () => ({ x: fenX, y: fenY }),
    cote: 'libre',
    ouvert: () => detache && host.classList.contains('ouvert'),
  })
  // La border box est livrée par le layout, pas relue à chaque mouvement de
  // fenêtre. Masquée, elle ne remplace pas la dernière dimension visible.
  new ResizeObserver(([entree]) => {
    if (entree === undefined) return
    const boite = entree.borderBoxSize[0]
    const w = boite?.inlineSize ?? fenetre.offsetWidth
    const h = boite?.blockSize ?? fenetre.offsetHeight
    if (w > 0 && h > 0) {
      fenW = w
      fenH = h
    }
  }).observe(fenetre)

  const reprendrePositionFenetre = (): void => {
    const x = Number.parseFloat(fenetre.style.left)
    const y = Number.parseFloat(fenetre.style.top)
    if (Number.isFinite(x)) fenX = x
    if (Number.isFinite(y)) fenY = y
  }

  /**
   * Ramène la fenêtre DANS la fenêtre du navigateur. Appelée au chargement, à
   * chaque révélation et à chaque redimensionnement : une position mémorisée
   * hors écran (autre machine, autre résolution, écran débranché) est un état
   * sans sortie, et c'est une ligne à condition d'y penser avant.
   */
  const recadrer = (): boolean => {
    const avantX = fenX
    const avantY = fenY
    if (detache && host.classList.contains('ouvert')) {
      placementFenetre.actualiser()
      reprendrePositionFenetre()
    } else {
      // Le chargement répare aussi une position cachée sans mesurer le DOM.
      const p = bornesPanneau(fenX, fenY, fenW, fenH)
      fenX = p.x
      fenY = p.y
    }
    return avantX !== fenX || avantY !== fenY
  }

  const ecrireFenetre = (): void => {
    // Le helper peut avoir recadré après un resize de contenu : persister la
    // position réellement montrée, jamais l'ancienne cible hors écran.
    reprendrePositionFenetre()
    try {
      localStorage.setItem(LS_FENETRE, JSON.stringify({ detache, x: fenX, y: fenY }))
    } catch {
      // stockage indisponible : la fenêtre tient pour la session
    }
  }

  /** Visibilité de la fenêtre = celle du panneau. UNE seule source de vérité
   * (la classe `ouvert` de `#palette`, écrite par `togglePopover`) : c'est ce
   * qui fait que `C`, le bouton de la barre et l'action du QuickMenu RÉVÈLENT
   * la fenêtre au lieu d'ouvrir un second panneau — ils n'ont rien de spécial à
   * savoir, et aucun d'eux n'a été modifié. */
  const majFenetre = (): void => {
    const ouvert = host.classList.contains('ouvert')
    const visible = detache && ouvert
    if (!visible) {
      // Fermer ou rattacher sous un glissement le termine avant la libération :
      // aucun mouvement suivant ne doit écrire dans une fenêtre cachée.
      finDragFenetre()
      reprendrePositionFenetre()
      placementFenetre.liberer()
    }
    fenetre.style.display = visible ? '' : 'none'
    // Le recadrage RÉPARE la position mémorisée quand il la trouve dehors : on
    // la réécrit alors, sinon la clé garderait sa valeur fautive et il faudrait
    // la rattraper à chaque ouverture.
    if (detache && ouvert && recadrer()) ecrireFenetre()
  }

  const poserDetache = (v: boolean): void => {
    // Le panneau CHANGE DE PARENT : la surface de picking quitte le dock pour
    // la fenêtre (ou l'inverse) et le geste en cours n'aurait plus de sol.
    solderAvantRestructuration()
    detache = v
    host.classList.toggle('detache', v)
    if (v) fenetre.appendChild(pop)
    else host.appendChild(pop)
    // Le compagnon RÉDUIT (B9) : les surfaces changent de taille d'affichage
    // avec leur hôte. Le geste en cours est déjà soldé (ci-dessus) : aucun
    // picking ne lit une boîte qui change sous lui.
    for (const s of surfacesCompagnon) taillerSurface(s)
    // La ligne de titre perd son ⓘ dans la fenêtre : une bulle restée ouverte y
    // n'aurait plus de bouton pour se refermer.
    if (v) fermerBulles(pop)
    // Le dock et la fenêtre s'excluent : tant que le panneau flotte, ouvrir un
    // AUTRE popover ne doit plus le refermer (c'est tout l'intérêt d'un
    // compagnon). Échap, lui, ferme toujours tout — `togglePopover(null)`.
    setPopoverFlottant('palette', v)
    majFenetre()
    ecrireFenetre()
  }

  btnDock.addEventListener('pointerdown', (e) => {
    e.stopPropagation()
    e.preventDefault()
    poserDetache(false)
    toast('Panneau couleur rattaché à la barre')
  })

  /**
   * Glissement de la fenêtre : son PROPRE porteur, et les trois filets `window`
   * de la doctrine 2ter (pointerup, pointercancel, blur). Une fenêtre restée
   * collée au curseur serait un état sans sortie, et c'est exactement ce que
   * produit un porteur qui ne retombe pas (leçon n°71). Le porteur du PICKING
   * (`pickPointer`) est un autre porteur : deux gestes distincts, deux états.
   */
  let fenPointer = -1
  let prisX = 0
  let prisY = 0
  /**
   * Les écouteurs du glissement sont posés AU POSÉ et retirés à la sortie —
   * le motif de `src/rowdrag.ts`, et pas seulement par symétrie : un
   * `pointermove` permanent sur `window` est traversé par CHAQUE mouvement de
   * pointeur, donc par chaque `pointermove` d'un TRACÉ. Il ne coûtait presque
   * rien, mais « presque rien dans le chemin pointeur→pixel » n'est pas la même
   * chose que « rien », et c'est cette différence-là que le projet défend.
   * Au repos, la fenêtre n'écoute plus que le redimensionnement.
   */
  const bougerFenetre = (e: PointerEvent): void => {
    if (e.pointerId !== fenPointer) return
    const p = bornesPanneau(e.clientX - prisX, e.clientY - prisY, fenW, fenH)
    fenX = p.x
    fenY = p.y
    fenetre.style.left = `${fenX}px`
    fenetre.style.top = `${fenY}px`
  }
  const finDragFenetre = (e?: PointerEvent): void => {
    if (fenPointer === -1) return
    if (e !== undefined && e.pointerId !== fenPointer) return
    const porteur = fenPointer
    fenPointer = -1
    window.removeEventListener('pointermove', bougerFenetre)
    window.removeEventListener('pointerup', finDragFenetre)
    window.removeEventListener('pointercancel', finDragFenetre)
    window.removeEventListener('blur', perteDeFocus)
    // Échap/rattachement peuvent terminer avant pointerup : la capture doit
    // rendre aussi son pointeur, même si la fenêtre va devenir invisible.
    try {
      if (barreFenetre.hasPointerCapture(porteur)) barreFenetre.releasePointerCapture(porteur)
    } catch { /* pointeur déjà sorti */ }
    ecrireFenetre()
  }
  const perteDeFocus = (): void => finDragFenetre()
  /** Le posé qui PREND la fenêtre : celui de sa barre, ou le glisser de la
   * poignée qui vient de la détacher et continue de la promener (B1). */
  const prendreFenetre = (e: PointerEvent): void => {
    const r = fenetre.getBoundingClientRect()
    fenW = r.width
    fenH = r.height
    prisX = e.clientX - r.left
    prisY = e.clientY - r.top
    fenPointer = e.pointerId
    try {
      barreFenetre.setPointerCapture(e.pointerId)
    } catch {
      // pointeur déjà relâché (événement synthétique, stylet sorti)
    }
    // Les trois filets de la doctrine 2ter, armés pour la durée du geste seul.
    window.addEventListener('pointermove', bougerFenetre)
    window.addEventListener('pointerup', finDragFenetre)
    window.addEventListener('pointercancel', finDragFenetre)
    window.addEventListener('blur', perteDeFocus)
  }
  barreFenetre.addEventListener('pointerdown', (e) => {
    e.stopPropagation()
    e.preventDefault()
    if (fenPointer !== -1) return // un second doigt ne vole pas le geste
    prendreFenetre(e)
  })

  /**
   * Le glisser de la POIGNÉE (B1) : un porteur à lui, armé au posé et retombé
   * sur chaque sortie — relâché, annulation, perte de focus, fermeture du
   * panneau (l'observateur de classe, plus bas), détachement. Ses écouteurs
   * `window` ne vivent que pendant le geste, comme ceux de la fenêtre.
   * Au-delà du seuil, le panneau part SOUS le pointeur : la fenêtre naît à la
   * place du dock, décalée du glisser déjà fait, et le MÊME geste la promène
   * ensuite (`prendreFenetre`) — on tire le compagnon hors du panneau.
   */
  const SEUIL_DETACHER = 12 // px écran, de la distance au posé
  let poigneePointer = -1
  let poigneeX0 = 0
  let poigneeY0 = 0
  const bougerPoignee = (e: PointerEvent): void => {
    if (e.pointerId !== poigneePointer) return
    const dx = e.clientX - poigneeX0
    const dy = e.clientY - poigneeY0
    if (Math.hypot(dx, dy) <= SEUIL_DETACHER) return
    const r = host.getBoundingClientRect()
    finPoignee()
    fenX = r.left + dx
    fenY = r.top + dy
    poserDetache(true)
    toast('Panneau couleur détaché — le ✕ de sa barre le rattache')
    if (fenPointer === -1) prendreFenetre(e)
  }
  const finPoignee = (e?: PointerEvent): void => {
    if (poigneePointer === -1) return
    if (e !== undefined && e.pointerId !== poigneePointer) return
    const porteur = poigneePointer
    poigneePointer = -1
    window.removeEventListener('pointermove', bougerPoignee)
    window.removeEventListener('pointerup', finPoignee)
    window.removeEventListener('pointercancel', finPoignee)
    window.removeEventListener('blur', perteDePoignee)
    try {
      if (poignee.hasPointerCapture(porteur)) poignee.releasePointerCapture(porteur)
    } catch { /* pointeur déjà sorti */ }
  }
  const perteDePoignee = (): void => finPoignee()
  poignee.addEventListener('pointerdown', (e) => {
    e.stopPropagation()
    e.preventDefault()
    if (detache || poigneePointer !== -1 || fenPointer !== -1) return
    poigneePointer = e.pointerId
    poigneeX0 = e.clientX
    poigneeY0 = e.clientY
    try {
      poignee.setPointerCapture(e.pointerId)
    } catch {
      // pointeur déjà relâché (événement synthétique, stylet sorti)
    }
    window.addEventListener('pointermove', bougerPoignee)
    window.addEventListener('pointerup', finPoignee)
    window.addEventListener('pointercancel', finPoignee)
    window.addEventListener('blur', perteDePoignee)
  })
  // Le clavier détache (un `click` de `detail` 0 : Entrée ou Espace, natifs ou
  // rejoués par le clavier transverse de main.ts) ; un clic de souris, non.
  poignee.addEventListener('click', (e) => {
    e.stopPropagation()
    if (e.detail !== 0 || detache) return
    poserDetache(true)
    toast('Panneau couleur détaché — le ✕ de sa barre le rattache')
  })
  // Redimensionner la fenêtre du navigateur peut mettre la nôtre dehors : même
  // recadrage qu'au chargement, sur un événement discret.
  window.addEventListener('resize', () => {
    if (detache) recadrer()
  })

  const currentHex = (): string => {
    const [r, g, b] = hsvToRgb(hue, sat, val)
    return rgbToHex(r, g, b)
  }

  /**
   * La paire primaire/secondaire est GELÉE pendant un ciblage `pickFor` : sous
   * ciblage on ne construit pas une couleur de brosse, et le secondaire n'a rien
   * à voir avec un fond de canvas ; le bandeau, lui, dit déjà où va le choix.
   */
  const rafraichirEntete = (hex: string): void => {
    if (targetApply) return
    carrePrimaire.style.background = hex
    carreSecondaire.style.background = secondary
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
   * Le porteur ne retombe qu'APRÈS le commit, dans un `finally` : aucun jet ne
   * le laisse armé — un porteur collé rendrait le panneau mort pour la session
   * (leçon n°71).
   */
  /**
   * SOLDER avant de restructurer le panneau. Trois gestes déplacent ou
   * remplacent ce qui est sous le doigt — changer d'onglet (`montrerVue`, T1),
   * permuter la paire (`permuter`, T5), détacher ou rattacher la fenêtre
   * (`poserDetache`, T7) — et tous ont la même conséquence : la surface de
   * picking disparaît ou change de place, alors qu'un glissement peut être en
   * cours. Le filet `window` finirait par le solder, mais après un
   * `pointermove` qui aurait déjà pické dans la nouvelle géométrie avec la
   * lecture de l'ancienne. Un seul endroit dit la règle, et il porte le nom de
   * la famille — c'est la troisième occurrence qui l'a méritée.
   */
  const solderAvantRestructuration = (): void => {
    pickCommit()
  }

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
    b.type = 'button'
    b.title = `Onglet ${v.nom}`
    b.setAttribute('role', 'tab')
    b.id = `cc-onglet-${v.id}`
    b.setAttribute('aria-selected', 'false')
    b.setAttribute('aria-controls', vueHost.id)
    b.tabIndex = -1
    b.innerHTML = `<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${v.icone}</svg>`
    // Le NOM porté par le bouton lui-même : dans le compagnon réduit (B9), le
    // libellé visible est masqué et l'onglet ne serait plus qu'une icône muette.
    b.setAttribute('aria-label', v.nom)
    const nom = document.createElement('span')
    nom.textContent = v.nom
    b.appendChild(nom)
    b.addEventListener('pointerdown', (e) => {
      e.stopPropagation()
      e.preventDefault()
      montrerVue(v.id, true)
    })
    b.addEventListener('keydown', (e) => clavierOnglet(e, v.id))
    ongletBoutons.set(v.id, b)
    ongletsHost.appendChild(b)
  }

  /** ←/→ (et Début/Fin) passent d'un onglet à l'autre et l'OUVRENT, en
   * boucle ; Entrée et Espace : le tap, rejoué par le clavier transverse de
   * main.ts. La flèche s'arrête ici : le nudge d'une sélection derrière le
   * panneau ne la reçoit pas. */
  const clavierOnglet = (e: KeyboardEvent, id: string): void => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const i = vues.findIndex((x) => x.id === id)
    let k = -1
    if (e.key === 'ArrowRight') k = (i + 1) % vues.length
    else if (e.key === 'ArrowLeft') k = (i - 1 + vues.length) % vues.length
    else if (e.key === 'Home') k = 0
    else if (e.key === 'End') k = vues.length - 1
    else return
    e.preventDefault()
    e.stopPropagation()
    const v = vues[k]
    if (v === undefined) return
    montrerVue(v.id, true)
    ongletBoutons.get(v.id)?.focus({ preventScroll: true })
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
    // plus ni bouger ni se relâcher dessus (famille « solder avant de
    // restructurer »).
    solderAvantRestructuration()
    vueActive = v
    for (const x of vues) x.el.style.display = x === v ? '' : 'none'
    for (const [vid, b] of ongletBoutons) {
      b.classList.toggle('actif', vid === v.id)
      b.setAttribute('aria-selected', String(vid === v.id))
      b.tabIndex = vid === v.id ? 0 : -1
    }
    // Le panneau porte le NOM de son onglet (T10) : le lecteur d'écran dit
    // « Classique, panneau d'onglet » en y entrant, pas « panneau » nu.
    vueHost.setAttribute('aria-labelledby', `cc-onglet-${v.id}`)
    // L'Historique et la palette du pied appartiennent aux vues de COULEUR (B7) :
    // l'onglet Palettes montre déjà la palette active en entier. La feuille les
    // masque d'après cet attribut — une donnée, pas un style écrit ici.
    pop.dataset.vue = v.id
    // Le menu « + » / « … » appartient à l'onglet Palettes.
    if (v.id !== 'palettes') fermerMenuPal(false)
    const titre = v.id === 'palettes' ? 'Palettes' : 'Couleurs'
    if (titreCouleurs.textContent !== titre) titreCouleurs.textContent = titre
    // Le compagnon (B9) porte son titre dans SA barre : il suit l'onglet aussi.
    if (barreTitre.textContent !== titre) barreTitre.textContent = titre
    // `rafraichirVue` et non `v.draw()` : la garde « panneau ouvert » vaut aussi
    // pour ce site, qui est appelé une fois au démarrage, panneau fermé.
    rafraichirVue()
    if (detache && host.classList.contains('ouvert')) recadrer()
    if (persister) ecrirePrefs()
  }

  /** Préférences d'interface relues d'un bloc, chacune DÉFENSIVEMENT et
   * INDÉPENDAMMENT : un onglet illisible ne doit pas emporter le mode
   * d'harmonie, ni l'inverse. Rien de ce qui sort d'ici n'est supposé exister —
   * `montrerVue` et `ecartsCourants` retombent chacun sur leur défaut. */
  const lirePrefs = (): { onglet: string; harmonie: string; vuePalettes: string } => {
    const vide = { onglet: '', harmonie: '', vuePalettes: '' }
    try {
      const brut = localStorage.getItem(LS_UI)
      if (brut === null) return vide
      const o = JSON.parse(brut) as
        | { onglet?: unknown; harmonie?: unknown; vuePalettes?: unknown }
        | null
      if (o === null || typeof o !== 'object') return vide
      return {
        onglet: typeof o.onglet === 'string' ? o.onglet : '',
        harmonie: typeof o.harmonie === 'string' ? o.harmonie : '',
        vuePalettes: typeof o.vuePalettes === 'string' ? o.vuePalettes : '',
      }
    } catch {
      return vide
    }
  }

  function ecrirePrefs(): void {
    try {
      // Compact/Cards est une préférence d'INTERFACE, pas une donnée : elle vit
      // avec l'onglet actif et le mode d'harmonie, pas dans le fichier de
      // palettes — un fichier de palettes abîmé ne doit pas emporter la vue, ni
      // l'inverse (même règle que les trois clés séparées de la T5).
      localStorage.setItem(
        LS_UI,
        JSON.stringify({ onglet: vueActive?.id ?? '', harmonie, vuePalettes }),
      )
    } catch {
      // stockage indisponible (mode privé, quota) : les choix tiennent pour la
      // session, ils ne survivront simplement pas au rechargement
    }
  }

  // ——— surfaces communes (bloc 7, Couleurs T8) : pastilles, clavier, pistes ———

  /** Une PASTILLE de réticule (B3) : disque blanc ombré, puis la couleur au
   * centre — le bord blanc est ce qui reste visible autour. L'ombre se règle
   * en px du BITMAP (le contexte ne la met pas à l'échelle) : d'où le `dpr`.
   * `creux` : la couleur visée n'est pas REPRÉSENTABLE (hors du cercle) — le
   * bord est alors un anneau en pointillés, un indicateur qui dit qu'il ne dit
   * pas la vérité plutôt que de mentir en silence (leçon n°64). */
  const pastilleReticule = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    rayon: number,
    bord: number,
    creux: boolean,
  ): void => {
    const dpr = window.devicePixelRatio || 1
    ctx.save()
    ctx.shadowColor = 'rgba(0,0,0,0.45)'
    ctx.shadowBlur = 3 * dpr
    ctx.shadowOffsetY = 1 * dpr
    ctx.beginPath()
    if (creux) {
      ctx.setLineDash([3, 3])
      ctx.lineWidth = bord
      ctx.strokeStyle = '#fff'
      ctx.arc(x, y, rayon - bord / 2, 0, Math.PI * 2)
      ctx.stroke()
    } else {
      ctx.fillStyle = '#fff'
      ctx.arc(x, y, rayon, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }

  /** Une pastille PLEINE : le bord blanc, puis `couleur` au centre. */
  const pastillePleine = (ctx: CanvasRenderingContext2D, x: number, y: number, rayon: number, bord: number, couleur: string): void => {
    pastilleReticule(ctx, x, y, rayon, bord, false)
    ctx.fillStyle = couleur
    ctx.beginPath()
    ctx.arc(x, y, rayon - bord, 0, Math.PI * 2)
    ctx.fill()
  }

  /**
   * LE CLAVIER D'UNE SURFACE du panneau (Disque B3, puis les pistes, le champ
   * Classique et la roue d'Harmonie en T8). Chaque touche est un choix ENGAGÉ,
   * comme un clic — une touche n'a pas de relâcher qui viendrait le solder. La
   * touche prise s'arrête ici : ni nudge d'une sélection derrière le panneau,
   * ni défilement. `agir` reçoit le multiplicateur (1, ou 10 sous Maj) et rend
   * vrai s'il a pris la touche.
   *
   * Seulement si la surface a été ATTEINTE AU CLAVIER : un clic la focalise
   * (toile à `tabIndex`) et le focus y reste, la toile de dessin ne le reprenant
   * pas — compagnon détaché ouvert, les flèches auraient changé la couleur au
   * lieu de pousser la sélection ou de parler à la pellicule. La modalité se
   * relève au `focus`, JAMAIS à la touche : Chrome fait passer `:focus-visible`
   * à vrai dès la première frappe sur un élément cliqué (mesuré sur le disque :
   * faux au focus du clic, vrai au keydown suivant — même constat que
   * `boutonAuClavier`, champs.ts). Un posé sur la surface la rend à la souris.
   */
  const brancherClavier = (el: HTMLElement, agir: (e: KeyboardEvent, k: number) => boolean): void => {
    let auClavier = false
    // La FENÊTRE quittée puis reprise rend le focus à la surface : ce `focus`
    // n'est pas un chemin, il ne doit pas relever la modalité — Chrome y voit
    // `:focus-visible` dès qu'une touche a été frappée sur la surface cliquée,
    // et les flèches auraient changé la couleur au lieu de pousser la sélection
    // (couleurs-360 (M), joué en Chrome réel le 04/11). On garde donc la
    // modalité d'avant le départ, jusqu'au retour ou au premier geste.
    let avantFenetre: boolean | null = null
    el.tabIndex = 0
    el.addEventListener('pointerdown', () => {
      auClavier = false
      avantFenetre = null
    })
    el.addEventListener('focus', () => {
      auClavier = avantFenetre ?? el.matches(':focus-visible')
      avantFenetre = null
    })
    el.addEventListener('blur', () => {
      // Départ de la fenêtre : le document a déjà perdu le focus quand le blur
      // part, et la surface le retrouvera au retour.
      avantFenetre = document.hasFocus() ? null : auClavier
      auClavier = false
    })
    // Retour par un geste ailleurs (clic, Tab) sans que la surface ait repris le
    // focus : la modalité gardée est périmée — le prochain `focus` relit
    // `:focus-visible`. Une affectation, rien d'autre sur le chemin du posé.
    const oublier = (): void => {
      avantFenetre = null
    }
    window.addEventListener('pointerdown', oublier, true)
    window.addEventListener('keydown', oublier, true)
    el.addEventListener('keydown', (e) => {
      if (!auClavier) return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (!agir(e, e.shiftKey ? 10 : 1)) return
      e.preventDefault()
      e.stopPropagation()
      applyPicker(true)
    })
  }

  /** Le clavier d'un PLAN saturation × luminosité (Disque, champ Classique) :
   * ←/→ = saturation, ↑/↓ = luminosité, par 1 % ; Page précédente et
   * suivante = teinte par 1°. */
  const clavierPlan = (e: KeyboardEvent, k: number): boolean => {
    const pas = 0.01 * k
    if (e.key === 'ArrowLeft') sat = clamp01(sat - pas)
    else if (e.key === 'ArrowRight') sat = clamp01(sat + pas)
    else if (e.key === 'ArrowUp') val = clamp01(val + pas)
    else if (e.key === 'ArrowDown') val = clamp01(val - pas)
    else if (e.key === 'PageUp') hue = (hue + k) % 360
    else if (e.key === 'PageDown') hue = (hue - k + 360) % 360
    else return false
    return true
  }

  /**
   * CE QUE DIT UN PLAN au lecteur d'écran (B3, Couleurs T10) : la couleur
   * entière en clair, car ses flèches bougent deux axes et Page↑/↓ la teinte.
   * Un `slider` (le rôle ARIA le plus proche : il n'existe pas de curseur à deux
   * axes) dont la valeur numérique est la luminosité, ↑/↓ ; écrit seulement
   * quand il change, au dessin du plan — jamais par frame.
   */
  const poserPlan = (el: HTMLElement): void => {
    el.setAttribute('role', 'slider')
    el.setAttribute('aria-valuemin', '0')
    el.setAttribute('aria-valuemax', '100')
  }
  const annoncerPlan = (el: HTMLElement): void => {
    const t = `Teinte ${Math.round(hue) % 360}°, saturation ${Math.round(sat * 100)} %, luminosité ${Math.round(val * 100)} %`
    if (el.getAttribute('aria-valuetext') !== t) el.setAttribute('aria-valuetext', t)
    const n = String(Math.round(val * 100))
    if (el.getAttribute('aria-valuenow') !== n) el.setAttribute('aria-valuenow', n)
  }

  /**
   * UNE PISTE (B4-B6) : un fil de 4 au dégradé du canal, un bouton Ø 16 au bord
   * blanc de 2, rempli de la couleur qu'il désigne — la rangée a 28 de haut (le
   * « pas 28 » de la spec). La piste montre le RÉSULTAT (sauf la teinte, en
   * arc-en-ciel pur) : les autres composantes y sont figées à leur valeur
   * courante, donc elle se recalcule à chaque
   * changement du modèle — et seulement là, jamais par frame. Un seul dégradé par
   * dessin : `arrets` est petit parce qu'il est EXACT à ce compte-là (à teinte
   * fixe, chaque canal RVB est affine en `s` et en `v`, et affine par morceaux
   * de 60° en teinte : 7 arrêts).
   *
   * La course du bouton est RENTRÉE de `PISTE_MARGE` à chaque bout : entier aux
   * extrémités, et la couleur sous lui est celle qu'il donne (le dégradé est
   * posé sur la même course, prolongé à ses bouts). Libellés retirés de la vue,
   * gardés en infobulle et en `aria-label` (« Teinte 214° »).
   */
  const PISTE_H = 28
  const PISTE_MARGE = 8
  /**
   * LA LARGEUR RENDUE d'une piste. Une piste de Valeur CÈDE dans sa rangée
   * (`min-width: 0`) quand la valeur s'élargit — texte à 160 % — et un bitmap
   * cuit à la largeur prévue, étiré dans une boîte plus étroite, rendait le
   * bouton OVALE. Un seul observateur pour toutes : à un changement de taille
   * (pas par frame), la piste prend sa largeur rendue et la vue active se
   * redessine. Le bitmap ne touche pas à la mise en page (la boîte CSS est
   * tenue par `style.width` et le flex) : pas de boucle d'observation.
   */
  const largeursRendues = new WeakMap<Element, (w: number) => void>()
  const observateurPistes = new ResizeObserver((entrees) => {
    for (const e of entrees) largeursRendues.get(e.target)?.(Math.round(e.contentRect.width))
  })
  const fairePiste = (
    nom: string,
    arrets: number,
    piste: (t: number) => [number, number, number],
    lire: () => number,
    ecrire: (t: number) => void,
    valeur: () => string,
    pas: number,
    largeur = VUE_W,
  ): { el: HTMLCanvasElement; draw: VueCouleur['draw'] } => {
    const cv = document.createElement('canvas')
    cv.className = 'cc-piste'
    cv.width = largeur
    cv.height = PISTE_H
    cv.style.width = `${largeur}px`
    cv.style.height = `${PISTE_H}px`
    cv.setAttribute('role', 'slider')
    // Bornes ARIA dans l'unité de l'étiquette : `pas` est un cran de l'unité
    // (1/360 = 1°, 0,01 = 1 %, 1/255 = 1 en RVB), d'où le maximum.
    const max = Math.round(1 / pas)
    cv.setAttribute('aria-valuemin', '0')
    cv.setAttribute('aria-valuemax', String(max))
    /** Largeur de DESSIN, en px CSS : la prévue, puis la rendue. */
    let w = largeur
    largeursRendues.set(cv, (nw) => {
      if (nw <= 0 || nw === w) return
      w = nw
      rafraichirVue()
    })
    observateurPistes.observe(cv)
    const draw = (): void => {
      const course = w - 2 * PISTE_MARGE
      const ctx = contexteSurface(cv, w, PISTE_H)
      ctx.clearRect(0, 0, w, PISTE_H)
      const g = ctx.createLinearGradient(PISTE_MARGE, 0, w - PISTE_MARGE, 0)
      for (let i = 0; i <= arrets; i++) {
        const t = i / arrets
        const [r, gg, b] = piste(t)
        g.addColorStop(t, `rgb(${r},${gg},${b})`)
      }
      ctx.fillStyle = g
      ctx.beginPath()
      if (typeof ctx.roundRect === 'function') ctx.roundRect(0, PISTE_H / 2 - 2, w, 4, 2)
      else ctx.rect(0, PISTE_H / 2 - 2, w, 4)
      ctx.fill()
      const t = clamp01(lire())
      const [r, gg, b] = piste(t)
      pastillePleine(ctx, PISTE_MARGE + t * course, PISTE_H / 2, 8, 2, `rgb(${r},${gg},${b})`)
      // L'étiquette et la valeur ARIA suivent le modèle, écrites seulement
      // quand elles changent.
      const lu = `${nom} ${valeur()}`
      if (cv.title !== lu) {
        cv.title = lu
        cv.setAttribute('aria-label', lu)
      }
      const maintenant = String(Math.round(t * max))
      if (cv.getAttribute('aria-valuenow') !== maintenant) cv.setAttribute('aria-valuenow', maintenant)
    }
    pickSurface(cv, (e) => {
      const r = cv.getBoundingClientRect()
      const x = ((e.clientX - r.left) / r.width) * w
      ecrire(clamp01((x - PISTE_MARGE) / (w - 2 * PISTE_MARGE)))
    })
    brancherClavier(cv, (e, k) => {
      let t = clamp01(lire())
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') t += pas * k
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') t -= pas * k
      else if (e.key === 'Home') t = 0
      else if (e.key === 'End') t = 1
      else return false
      ecrire(clamp01(t))
      return true
    })
    return { el: cv, draw }
  }

  // ——— vue « Classique » (B4) : champ saturation/luminosité + 3 pistes T/S/L ———

  /**
   * Le CHAMP (B4) : 336 × 260, rayon 8, réticule Ø 20. La toile déborde le
   * champ de `CHAMP_MARGE` de chaque côté (dans le rembourrage du corps) : un
   * réticule posé au bord reste entier. Même décomposition que le disque
   * intérieur du Disque — un aplat de la teinte pure, voilé d'un blanc qui
   * s'efface de gauche à droite puis d'un noir qui monte de haut en bas, voiles
   * cuits UNE fois par densité. L'ancien carré se repeignait par bandes à chaque
   * dessin (175 dégradés par mouvement à 336 de large, mesuré en T3).
   */
  const SV_H = 260
  const CHAMP_MARGE = 10
  const CHAMP_W = VUE_W + 2 * CHAMP_MARGE
  const CHAMP_TH = SV_H + 2 * CHAMP_MARGE
  const sv = document.createElement('canvas')
  sv.className = 'cc-champ'
  sv.width = CHAMP_W
  sv.height = CHAMP_TH
  surfaceCompagnon(sv, CHAMP_W, CHAMP_TH, COMPAGNON_ECHELLE_CHAMP)
  sv.title = 'Saturation (→) et luminosité (↑)'
  sv.setAttribute('aria-label', 'Champ saturation (→) et luminosité (↑) — flèches : par 1 % (Maj : 10 %), Page précédente et suivante : teinte')
  const coucheVoilesSv = faireCouche()

  /** Le rectangle arrondi du champ, comme chemin courant. */
  const cheminChamp = (ctx: CanvasRenderingContext2D): void => {
    ctx.beginPath()
    if (typeof ctx.roundRect === 'function') ctx.roundRect(CHAMP_MARGE, CHAMP_MARGE, VUE_W, SV_H, 8)
    else ctx.rect(CHAMP_MARGE, CHAMP_MARGE, VUE_W, SV_H)
  }

  const drawSv = (): void => {
    annoncerPlan(sv)
    const ctx = contexteSurface(sv, CHAMP_W, CHAMP_TH)
    ctx.clearRect(0, 0, CHAMP_W, CHAMP_TH)
    const [hr, hg, hb] = hsvToRgb(hue, 1, 1)
    ctx.fillStyle = `rgb(${hr},${hg},${hb})`
    cheminChamp(ctx)
    ctx.fill()
    reporterCouche(
      ctx,
      cuireCouche(coucheVoilesSv, '', CHAMP_W, CHAMP_TH, (o) => {
        o.save()
        cheminChamp(o)
        o.clip()
        const blanc = o.createLinearGradient(CHAMP_MARGE, 0, CHAMP_MARGE + VUE_W, 0)
        blanc.addColorStop(0, 'rgba(255,255,255,1)')
        blanc.addColorStop(1, 'rgba(255,255,255,0)')
        o.fillStyle = blanc
        o.fillRect(CHAMP_MARGE, CHAMP_MARGE, VUE_W, SV_H)
        const noir = o.createLinearGradient(0, CHAMP_MARGE, 0, CHAMP_MARGE + SV_H)
        noir.addColorStop(0, 'rgba(0,0,0,0)')
        noir.addColorStop(1, 'rgba(0,0,0,1)')
        o.fillStyle = noir
        o.fillRect(CHAMP_MARGE, CHAMP_MARGE, VUE_W, SV_H)
        o.restore()
      }),
    )
    pastillePleine(ctx, CHAMP_MARGE + sat * VUE_W, CHAMP_MARGE + (1 - val) * SV_H, 10, 2, currentHex())
  }

  pickSurface(sv, (e) => {
    const r = sv.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * CHAMP_W - CHAMP_MARGE
    const y = ((e.clientY - r.top) / r.height) * CHAMP_TH - CHAMP_MARGE
    sat = clamp01(x / VUE_W)
    val = clamp01(1 - y / SV_H)
  })
  brancherClavier(sv, clavierPlan)
  poserPlan(sv)

  const vueClassiqueEl = document.createElement('div')
  vueClassiqueEl.className = 'cc-classique'
  vueClassiqueEl.appendChild(sv)

  // Les valeurs affichées sont des ARRONDIS du modèle, qui reste en flottant
  // (leçon n°78) : l'étiquette le dit, la piste n'affiche rien d'autre.
  // La piste de TEINTE montre l'arc-en-ciel PUR, comme chez Procreate : à la
  // couleur résultante, une encre sombre la rendait noire d'un bout à l'autre.
  const curseurH = fairePiste(
    'Teinte', 6, (t) => hsvToRgb(t * 360, 1, 1), () => hue / 360, (t) => (hue = t * 360),
    () => `${Math.round(hue)}°`, 1 / 360,
  )
  const curseurS = fairePiste(
    'Saturation', 1, (t) => hsvToRgb(hue, t, val), () => sat, (t) => (sat = t),
    () => `${Math.round(sat * 100)} %`, 0.01,
  )
  const curseurL = fairePiste(
    'Luminosité', 1, (t) => hsvToRgb(hue, sat, t), () => val, (t) => (val = t),
    () => `${Math.round(val * 100)} %`, 0.01,
  )
  vueClassiqueEl.append(curseurH.el, curseurS.el, curseurL.el)

  // ——— vue « Disque » (T2) : anneau de teinte + carré sat/lum écrêté ———

  /** Anneau de teinte : un dégradé CONIQUE à sept arrêts (bloc 7, Couleurs
   * T3). Il est EXACT à ce compte-là : à saturation et luminosité pleines,
   * chaque canal RVB est affine par morceaux de 60° en teinte (même argument
   * que les pistes de `fairePiste`). Les 180 secteurs de 2° d'avant, à Ø 296
   * et 40 de large, laissaient voir leurs coutures en stries. Repli sur des
   * secteurs de 1° qui se CHEVAUCHENT de 5 % là où le dégradé conique manque
   * (Safari avant 16.1) — deux remplissages adjacents composent leur
   * couverture d'antialiasing au lieu de la saturer (corollaire de la leçon
   * n°72, déjà payé au bloc d'essai du Studio). */
  const dessinerAnneau = (ctx: CanvasRenderingContext2D, c: number): void => {
    const rm = (D_R_EXT + D_R_INT) / 2
    ctx.save()
    ctx.lineWidth = D_ANNEAU
    if (typeof ctx.createConicGradient === 'function') {
      const g = ctx.createConicGradient(angleDeTeinte(0), c, c)
      for (let k = 0; k <= 6; k++) {
        const [r, gg, b] = hsvToRgb((k * 60) % 360, 1, 1)
        g.addColorStop(k / 6, `rgb(${r},${gg},${b})`)
      }
      ctx.strokeStyle = g
      ctx.beginPath()
      ctx.arc(c, c, rm, 0, Math.PI * 2)
      ctx.stroke()
    } else {
      const pas = (Math.PI * 2) / 360
      for (let i = 0; i < 360; i++) {
        const a0 = i * pas
        const [r, g, b] = hsvToRgb(i, 1, 1)
        ctx.strokeStyle = `rgb(${r},${g},${b})`
        ctx.beginPath()
        ctx.arc(c, c, rm, a0 + angleDeTeinte(0), a0 + pas * 1.05 + angleDeTeinte(0))
        ctx.stroke()
      }
    }
    ctx.restore()
  }

  const disque = document.createElement('canvas')
  disque.className = 'cc-disque'
  disque.width = DISQUE_TOILE
  disque.height = DISQUE_TOILE
  surfaceCompagnon(disque, DISQUE_TOILE, DISQUE_TOILE, COMPAGNON_ECHELLE_ROUE)
  disque.title =
    'Anneau : teinte. Disque : saturation (→) et luminosité (↑). Double-clic dans le disque : valeurs pures'
  // Le clavier (B3) : focalisable par Tab ; ses flèches ne sont à lui que s'il
  // a été ATTEINT au clavier (`brancherClavier`).
  disque.setAttribute(
    'aria-label',
    'Disque de couleur — flèches : saturation et luminosité (Maj : par 10 %), Page précédente et suivante : teinte',
  )

  /**
   * Le disque intérieur porte le MÊME carré saturation/luminosité que la vue
   * Classique, simplement ÉCRÊTÉ au cercle. C'est la géométrie de Procreate
   * (vérifiée sur ses captures) et elle a une conséquence à assumer : les quatre
   * coins du carré — dont le blanc pur et la couleur pleinement saturée —
   * tombent HORS du cercle et ne sont donc pas atteignables ici. C'est
   * exactement pour ça que le double-clic de snapping existe.
   *
   * Le carré est DÉCOMPOSÉ (bloc 7, Couleurs T3) : à teinte h, la couleur en
   * (s, v) vaut v · (1 − s · (1 − H)) canal par canal, H étant la teinte pure —
   * soit un aplat de H, voilé d'un blanc qui s'efface de gauche à droite
   * (opacité 1 − s), puis d'un noir qui monte de haut en bas (opacité 1 − v).
   * Les deux voiles ne dépendent de RIEN : ils sont cuits une fois par densité,
   * comme l'anneau. L'ancien carré, cuit PAR TEINTE (100 bandes dégradées), se
   * recuisait à chaque mouvement sur l'anneau ; un dessin ne coûte plus qu'un
   * aplat et deux reports, quel que soit le geste.
   */
  const coucheAnneau = faireCouche()
  const coucheVoiles = faireCouche()

  const dessinerVoiles = (o: CanvasRenderingContext2D, c: number): void => {
    const x0 = c - D_R_SV
    const cote = D_R_SV * 2
    o.save()
    o.beginPath()
    o.arc(c, c, D_R_SV, 0, Math.PI * 2)
    o.clip()
    const blanc = o.createLinearGradient(x0, 0, x0 + cote, 0)
    blanc.addColorStop(0, 'rgba(255,255,255,1)')
    blanc.addColorStop(1, 'rgba(255,255,255,0)')
    o.fillStyle = blanc
    o.fillRect(x0, x0, cote, cote)
    const noir = o.createLinearGradient(0, x0, 0, x0 + cote)
    noir.addColorStop(0, 'rgba(0,0,0,0)')
    noir.addColorStop(1, 'rgba(0,0,0,1)')
    o.fillStyle = noir
    o.fillRect(x0, x0, cote, cote)
    o.restore()
  }

  const dessinerDisque = (): void => {
    annoncerPlan(disque)
    const c = DISQUE_TOILE / 2
    const ctx = contexteSurface(disque, DISQUE_TOILE, DISQUE_TOILE)
    ctx.clearRect(0, 0, DISQUE_TOILE, DISQUE_TOILE)
    reporterCouche(ctx, cuireCouche(coucheAnneau, '', DISQUE_TOILE, DISQUE_TOILE, (o) => dessinerAnneau(o, c)))
    const [hr, hg, hb] = hsvToRgb(hue, 1, 1)
    const pure = `rgb(${hr},${hg},${hb})`
    ctx.fillStyle = pure
    ctx.beginPath()
    ctx.arc(c, c, D_R_SV, 0, Math.PI * 2)
    ctx.fill()
    reporterCouche(ctx, cuireCouche(coucheVoiles, '', DISQUE_TOILE, DISQUE_TOILE, (o) => dessinerVoiles(o, c)))
    // Réticule d'anneau : Ø 36 au milieu de l'anneau, rempli de la teinte PURE,
    // bord blanc de 3.
    const a = angleDeTeinte(hue)
    const rm = (D_R_EXT + D_R_INT) / 2
    const tx = c + Math.cos(a) * rm
    const ty = c + Math.sin(a) * rm
    pastilleReticule(ctx, tx, ty, 18, 3, false)
    ctx.fillStyle = pure
    ctx.beginPath()
    ctx.arc(tx, ty, 15, 0, Math.PI * 2)
    ctx.fill()
    // Réticule saturation/luminosité, dans le carré écrêté : Ø 18, bord de 2.
    const x0 = c - D_R_SV
    const cote = D_R_SV * 2
    const px = x0 + sat * cote
    const py = x0 + (1 - val) * cote
    const d = Math.hypot(px - c, py - c)
    const dehors = d > D_R_SV
    const k = dehors ? D_R_SV / d : 1
    const rx = c + (px - c) * k
    const ry = c + (py - c) * k
    pastilleReticule(ctx, rx, ry, 9, 2, dehors)
    // Réticule SCINDÉ (handbook §1) : la couleur en construction en haut, la
    // dernière de l'History en bas. La comparaison n'a de sens que parce que
    // l'History ne se remplit qu'à l'USAGE — sans quoi les deux moitiés
    // montreraient la même chose en permanence. Sans History : la courante seule.
    const dernier = historique[0]
    ctx.fillStyle = currentHex()
    ctx.beginPath()
    if (dernier === undefined) ctx.arc(rx, ry, 7, 0, Math.PI * 2)
    else ctx.arc(rx, ry, 7, Math.PI, Math.PI * 2)
    ctx.closePath()
    ctx.fill()
    if (dernier !== undefined) {
      ctx.fillStyle = dernier
      ctx.beginPath()
      ctx.arc(rx, ry, 7, 0, Math.PI)
      ctx.closePath()
      ctx.fill()
    }
  }

  /** Zone pilotée par le geste EN COURS. Décidée au posé et tenue jusqu'au
   * relâcher : sans elle, un glissement parti de l'anneau basculerait sur le
   * disque en le traversant. Elle n'est LUE que pendant un geste (le porteur
   * garantit qu'il y en a un), donc rien à remettre à faux sur les sorties.
   * `hors` : posé au-delà du bord extérieur (marge de la toile, coins) — le
   * geste ne pilote rien, la couleur reste celle d'avant. */
  let zoneDisque: 'anneau' | 'sv' | 'hors' = 'sv'
  pickSurface(disque, (e, debut) => {
    const r = disque.getBoundingClientRect()
    const c = DISQUE_TOILE / 2
    const x = ((e.clientX - r.left) / r.width) * DISQUE_TOILE
    const y = ((e.clientY - r.top) / r.height) * DISQUE_TOILE
    if (debut) {
      const d = Math.hypot(x - c, y - c)
      zoneDisque = d > D_R_EXT + 4 ? 'hors' : d >= D_R_INT ? 'anneau' : 'sv'
    }
    if (zoneDisque === 'hors') return
    if (zoneDisque === 'anneau') {
      hue = teinteDAngle(Math.atan2(y - c, x - c))
      return
    }
    const cote = D_R_SV * 2
    sat = clamp01((x - (c - D_R_SV)) / cote)
    val = clamp01(1 - (y - (c - D_R_SV)) / cote)
  })

  // Le clavier du Disque (B3) : le plan saturation × luminosité, teinte aux
  // Pages (`clavierPlan`, `brancherClavier`).
  brancherClavier(disque, clavierPlan)
  poserPlan(disque)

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
    const c = DISQUE_TOILE / 2
    const x = ((e.clientX - r.left) / r.width) * DISQUE_TOILE
    const y = ((e.clientY - r.top) / r.height) * DISQUE_TOILE
    if (Math.hypot(x - c, y - c) >= D_R_INT) return // l'anneau ne snappe pas
    sat = Math.round(sat * 4) / 4
    val = Math.round(val * 4) / 4
    applyPicker(true)
    toast(`Valeur pure : ${nommerSnap(sat, val)}`)
  })

  const vueDisqueEl = document.createElement('div')
  vueDisqueEl.className = 'cc-roue'
  vueDisqueEl.appendChild(disque)

  // ——— vue « Harmonie » (B5) : le mode en sous-titre, la roue, la luminosité ———

  /** Les cinq schémas, en DÉCALAGES DE TEINTE depuis la couleur primaire. Le
   * mode ne porte rien d'autre : les secondaires sont recalculés à chaque
   * dessin depuis le modèle unique, jamais mémorisés — un secondaire stocké
   * serait un second état de couleur. */
  const HARMONIES = [
    { id: 'complementaire', nom: 'Complémentaire', ecarts: [180] },
    { id: 'split', nom: 'Complémentaire divisé', ecarts: [150, -150] },
    { id: 'analogue', nom: 'Analogue', ecarts: [30, -30] },
    { id: 'triade', nom: 'Triade', ecarts: [120, -120] },
    { id: 'tetrade', nom: 'Tétrade', ecarts: [90, 180, 270] },
  ] as const
  type IdHarmonie = (typeof HARMONIES)[number]['id']
  let harmonie: IdHarmonie = 'complementaire'
  const ecartsCourants = (): readonly number[] =>
    (HARMONIES.find((h) => h.id === harmonie) ?? HARMONIES[0]).ecarts

  /**
   * Le MODE, en sous-titre sous « Couleurs » (« Complémentaire ⌄ »), comme chez
   * Procreate : un `<select>` habillé par `installerMenu` (menu-ui.ts, T3b) —
   * la liste cochée de tous les menus du projet, clavier et sorties compris.
   * Le `<select>` reste la vérité ; son `change` est le seul écrivain du mode.
   */
  const modeHarmonie = document.createElement('select')
  modeHarmonie.className = 'cc-harmonie-select'
  modeHarmonie.setAttribute('aria-label', 'Schéma d’harmonie')
  for (const m of HARMONIES) {
    const o = document.createElement('option')
    o.value = m.id
    o.textContent = m.nom
    o.label = m.nom
    modeHarmonie.appendChild(o)
  }
  // Un MENU-SOUS-TITRE (`ui-menu-soustitre`) : sans libellé, seul dans
  // l'en-tête de son onglet, juste sous le titre du panneau — les quatre
  // conditions qui l'exemptent du libellé de la règle T3b (banc:prose).
  const ligneMode = document.createElement('label')
  ligneMode.className = 'cc-harmonie-mode ui-menu-soustitre'
  ligneMode.title = 'Schéma d’harmonie — cliquer pour choisir'
  ligneMode.appendChild(modeHarmonie)
  const enteteHarmonie = document.createElement('div')
  enteteHarmonie.className = 'ui-entete-onglet'
  enteteHarmonie.appendChild(ligneMode)
  modeHarmonie.addEventListener('change', () => {
    const m = HARMONIES.find((h) => h.id === modeHarmonie.value)
    if (m === undefined || m.id === harmonie) return
    harmonie = m.id
    ecrirePrefs()
    rafraichirVue()
  })
  installerMenu(modeHarmonie)

  /** La toile déborde la roue (Ø `ROUE_D`) de 18 de chaque côté : le réticule
   * primaire (Ø 34) posé au bord reste entier. Centre de la roue = centre de la
   * toile ; la marge n'entre dans aucun rayon. */
  const ROUE_TOILE = ROUE_D + 36
  const roue = document.createElement('canvas')
  roue.className = 'cc-roue-harmonie'
  roue.width = ROUE_TOILE
  roue.height = ROUE_TOILE
  surfaceCompagnon(roue, ROUE_TOILE, ROUE_TOILE, COMPAGNON_ECHELLE_ROUE)
  roue.title = 'Teinte en angle, saturation du centre vers le bord — la luminosité est à la piste'
  roue.setAttribute('aria-label', 'Roue d’harmonie — ←/→ : teinte, ↑/↓ : saturation (Maj : par 10)')

  /** Roue teinte × saturation : 180 secteurs, chacun rempli d'un dégradé RADIAL
   * du centre (désaturé) au bord (saturation pleine), cuite UNE fois à pleine
   * luminosité. La luminosité courante est un voile noir d'opacité 1 − v posé
   * dessus — exact, la couleur HSV étant linéaire en v : tirer la piste ne
   * recuit plus les 180 dégradés à chaque mouvement. */
  const coucheRoue = faireCouche()

  const dessinerRoue = (): void => {
    const c = ROUE_TOILE / 2
    const ctx = contexteSurface(roue, ROUE_TOILE, ROUE_TOILE)
    ctx.clearRect(0, 0, ROUE_TOILE, ROUE_TOILE)
    reporterCouche(
      ctx,
      cuireCouche(coucheRoue, '', ROUE_TOILE, ROUE_TOILE, (o) => {
        const pas = (Math.PI * 2) / 180
        for (let i = 0; i < 180; i++) {
          const h = (i / 180) * 360
          const a0 = angleDeTeinte(h) - pas * 0.55
          const a1 = a0 + pas * 1.1
          const [r0, g0, b0] = hsvToRgb(h, 0, 1)
          const [r1, g1, b1] = hsvToRgb(h, 1, 1)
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
    if (val < 1) {
      ctx.fillStyle = `rgba(0,0,0,${1 - val})`
      ctx.beginPath()
      ctx.arc(c, c, R_EXT + 0.5, 0, Math.PI * 2)
      ctx.fill()
    }
    // Secondaires d'abord (Ø 18), primaire par-dessus (Ø 34) : le primaire est
    // celui qu'on saisit, il ne doit jamais se retrouver sous un autre.
    for (const d of ecartsCourants()) {
      const h2 = (((hue + d) % 360) + 360) % 360
      const a2 = angleDeTeinte(h2)
      const [r2, g2, b2] = hsvToRgb(h2, sat, val)
      pastillePleine(ctx, c + Math.cos(a2) * sat * R_EXT, c + Math.sin(a2) * sat * R_EXT, 9, 2, `rgb(${r2},${g2},${b2})`)
    }
    const a = angleDeTeinte(hue)
    pastillePleine(ctx, c + Math.cos(a) * sat * R_EXT, c + Math.sin(a) * sat * R_EXT, 17, 3, currentHex())
  }

  /** Posé HORS de la roue (marge de 18, coins) : le geste ne pilote rien —
   * comme le Disque (T3). Décidé au posé, tenu jusqu'au relâcher. */
  let horsRoue = false
  pickSurface(roue, (e, debut) => {
    const r = roue.getBoundingClientRect()
    const c = ROUE_TOILE / 2
    const x = ((e.clientX - r.left) / r.width) * ROUE_TOILE
    const y = ((e.clientY - r.top) / r.height) * ROUE_TOILE
    if (debut) horsRoue = false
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
      // Les secondaires d'abord : à saturation pleine, leur pastille déborde
      // la roue, et un tap sur elle reste un tap sur elle.
      horsRoue = Math.hypot(x - c, y - c) > R_EXT + 4
    }
    if (horsRoue) return
    hue = teinteDAngle(Math.atan2(y - c, x - c))
    sat = clamp01(Math.hypot(x - c, y - c) / R_EXT)
  })
  brancherClavier(roue, (e, k) => {
    if (e.key === 'ArrowRight') hue = (hue + k) % 360
    else if (e.key === 'ArrowLeft') hue = (hue - k + 360) % 360
    else if (e.key === 'ArrowUp') sat = clamp01(sat + 0.01 * k)
    else if (e.key === 'ArrowDown') sat = clamp01(sat - 0.01 * k)
    else return false
    return true
  })

  const curseurLumHarmonie = fairePiste(
    'Luminosité', 1, (t) => hsvToRgb(hue, sat, t), () => val, (t) => (val = t),
    () => `${Math.round(val * 100)} %`, 0.01,
  )

  const vueHarmonieEl = document.createElement('div')
  vueHarmonieEl.className = 'cc-roue'
  vueHarmonieEl.append(enteteHarmonie, roue, curseurLumHarmonie.el)

  // ——— vue « Valeur » (B6) : cartes T/S/L, R/V/B et Hexadécimal ———

  /** Une rangée de 40 : lettre (colonne 16), piste, valeur (colonne 48). La
   * piste prend le reste : 336 − rembourrage de carte 2 × 12 − 16 − 48 − deux
   * écarts de 8. */
  const LARG_PISTE = VUE_W - 2 * 12 - 16 - 48 - 2 * 8

  /** Un champ numérique adossé au modèle, posé comme la VALEUR de la rangée
   * (« 42° », « 85 % », « 255 ») : il se lit comme un texte et se règle en
   * cliquant dessus (Entrée valide, Échap renonce — `champs.ts`). Il ne porte
   * AUCUN état : il affiche ce que `lire` rend et écrit par `ecrire`. Une
   * saisie hors domaine ou illisible est REFUSÉE À VOIX HAUTE et la valeur
   * d'avant revient — le silence de l'ancien champ hexadécimal (`if (hsv)` sans
   * `else`) rendait un refus indiscernable d'un bug (leçon n°64). L'unité
   * affichée se tolère à la saisie (« 42° » comme « 42 »). */
  const faireChamp = (
    unite: string,
    min: number,
    max: number,
    suffixe: string,
    lire: () => number,
    ecrire: (v: number) => void,
  ): { el: HTMLInputElement; refresh: () => void } => {
    const el = document.createElement('input')
    el.type = 'text'
    el.spellcheck = false
    el.className = 'cc-num'
    el.title = `${unite} — de ${min} à ${max}, arrondi du modèle`
    el.setAttribute('aria-label', unite)
    const refresh = (): void => {
      const v = `${Math.round(lire())}${suffixe}`
      if (el.value !== v) el.value = v
    }
    el.addEventListener('pointerdown', (e) => e.stopPropagation())
    el.addEventListener('change', () => {
      // La saisie fautive se retient AVANT la restauration : `refresh()` écrase
      // le champ, et lire `el.value` après aurait fait nommer au message la
      // valeur RESTAURÉE — un refus qui accuse la bonne valeur est pire que
      // muet (mesuré au banc : « 128 refusé » pour une saisie de 999).
      const saisie = el.value
      const brut = saisie.replace(/[°%\s  ]/g, '').replace(',', '.')
      const v = brut === '' ? NaN : Number(brut)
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

  const rangeeValeur = (lettre: string, curseur: HTMLCanvasElement, champ: HTMLInputElement): HTMLDivElement => {
    const d = document.createElement('div')
    d.className = 'cc-rangee'
    const l = document.createElement('span')
    l.className = 'cc-lettre'
    l.textContent = lettre
    l.setAttribute('aria-hidden', 'true')
    d.append(l, curseur, champ)
    return d
  }
  const carte = (...enfants: HTMLElement[]): HTMLDivElement => {
    const d = document.createElement('div')
    d.className = 'cc-carte'
    d.append(...enfants)
    return d
  }

  const vH = fairePiste('Teinte', 6, (t) => hsvToRgb(t * 360, 1, 1), () => hue / 360, (t) => (hue = t * 360), () => `${Math.round(hue)}°`, 1 / 360, LARG_PISTE)
  const vS = fairePiste('Saturation', 1, (t) => hsvToRgb(hue, t, val), () => sat, (t) => (sat = t), () => `${Math.round(sat * 100)} %`, 0.01, LARG_PISTE)
  const vL = fairePiste('Luminosité', 1, (t) => hsvToRgb(hue, sat, t), () => val, (t) => (val = t), () => `${Math.round(val * 100)} %`, 0.01, LARG_PISTE)
  const chH = faireChamp('Teinte (°)', 0, 360, '°', () => hue, (v) => (hue = v >= 360 ? 0 : v))
  const chS = faireChamp('Saturation (%)', 0, 100, ' %', () => sat * 100, (v) => (sat = v / 100))
  const chL = faireChamp('Luminosité (%)', 0, 100, ' %', () => val * 100, (v) => (val = v / 100))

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
  const canal = (i: number): number => hsvToRgb(hue, sat, val)[i]!
  const vR = fairePiste('Rouge', 1, pisteCanal(0), () => canal(0) / 255, (t) => ecrireCanal(0, t * 255), () => String(canal(0)), 1 / 255, LARG_PISTE)
  const vG = fairePiste('Vert', 1, pisteCanal(1), () => canal(1) / 255, (t) => ecrireCanal(1, t * 255), () => String(canal(1)), 1 / 255, LARG_PISTE)
  const vB = fairePiste('Bleu', 1, pisteCanal(2), () => canal(2) / 255, (t) => ecrireCanal(2, t * 255), () => String(canal(2)), 1 / 255, LARG_PISTE)
  const chR = faireChamp('Rouge', 0, 255, '', () => canal(0), (v) => ecrireCanal(0, v))
  const chG = faireChamp('Vert', 0, 255, '', () => canal(1), (v) => ecrireCanal(1, v))
  const chB = faireChamp('Bleu', 0, 255, '', () => canal(2), (v) => ecrireCanal(2, v))

  const hexValeur = document.createElement('input')
  hexValeur.type = 'text'
  hexValeur.spellcheck = false
  hexValeur.title = 'Code hexadécimal — Entrée pour appliquer (sRGB implicite)'
  hexValeur.setAttribute('aria-label', 'Hexadécimal')
  const hexLibelle = document.createElement('span')
  hexLibelle.className = 'cc-carte-libelle'
  hexLibelle.textContent = 'Hexadécimal'
  const carteHexa = carte(hexLibelle, hexValeur)
  carteHexa.classList.add('cc-carte-hexa')

  const vueValeurEl = document.createElement('div')
  vueValeurEl.className = 'cc-valeur'
  vueValeurEl.append(
    carte(rangeeValeur('T', vH.el, chH.el), rangeeValeur('S', vS.el, chS.el), rangeeValeur('L', vL.el, chL.el)),
    carte(rangeeValeur('R', vR.el, chR.el), rangeeValeur('V', vG.el, chG.el), rangeeValeur('B', vB.el, chB.el)),
    carteHexa,
  )

  enregistrerVue({
    id: 'disque',
    nom: 'Disque',
    icone: '<circle cx="10" cy="10" r="7"/>',
    el: vueDisqueEl,
    draw: dessinerDisque,
  })
  enregistrerVue({
    id: 'classique',
    nom: 'Classique',
    icone: '<rect x="4.5" y="4.5" width="11" height="11" rx="2" fill="currentColor"/>',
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
    icone: '<path d="M10 17V10.5M10 10.5 4.5 4M10 10.5 15.5 4"/>',
    el: vueHarmonieEl,
    draw: () => {
      dessinerRoue()
      curseurLumHarmonie.draw()
    },
  })
  enregistrerVue({
    id: 'valeur',
    nom: 'Valeur',
    icone: '<path d="M3 6.5h14M3 13.5h14"/><circle cx="13" cy="6.5" r="2" fill="currentColor"/><circle cx="7" cy="13.5" r="2" fill="currentColor"/>',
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
  /** L'aller-retour de la couleur précédente (B10, T11b) — voir `reprendrePrecedente`. */
  let retourPrecedente: { pose: string; quittee: string } | null = null
  let enReprise = false
  /** L'APPUI sur une pastille de palette (grille, tuile, pied) : offert au
   * SwatchDrop (T6b) ; refusé, la couleur est adoptée tout de suite. */
  const appuyerNuance = (e: PointerEvent, hex: string): void => {
    // EN MODE CIBLÉ (couleur du fond, point de dégradé…), une nuance choisit pour
    // la CIBLE, à l'appui comme avant : pas de SwatchDrop (garde T6b passe 2)
    if (targetApply === null && appuiNuance(e, hex, () => adopter(hex))) return
    adopter(hex)
  }

  const adopter = (hex: string): void => {
    // Un changement de couleur venu d'AILLEURS rompt l'aller-retour.
    if (!enReprise) retourPrecedente = null
    const hsv = hexToHsv(hex)
    if (hsv) [hue, sat, val] = hsv
    rafraichirVue()
    setColor(hex, true)
    /**
     * ANNONCE DU NOM (T6) — les « Color Description Notifications » du handbook
     * §3. Branchée ICI parce qu'`adopter` est le point de passage UNIQUE de tout
     * changement de couleur active : pastille, roue, hexadécimal, pipette,
     * permutation, thème. Un second point d'annonce aurait été un second
     * comportement à tenir d'accord.
     *
     * Le nom passe par le bandeau de message, qui porte `aria-live` depuis cette
     * même tranche : un seul chemin sert donc l'œil et le lecteur d'écran. Et
     * l'annonce est ÉTEINTE par défaut — un message à chaque pastille serait
     * bavard pour qui n'en a pas besoin.
     *
     * ⚠️ Pas d'annonce pendant un GLISSEMENT : `adopter` n'est appelé qu'au
     * solde d'un geste, jamais par échantillon, donc promener le doigt sur la
     * roue ne produit pas cent messages. Si un appelant futur le faisait, c'est
     * ici que la garde devrait sonner.
     */
    if (annonceCouleurActive()) toast(nomApproximatif(hex))
  }

  /** Permute primaire et secondaire. Le secondaire n'étant qu'une chaîne en
   * réserve, permuter = adopter l'autre et ranger l'ancienne — le modèle
   * (h,s,v) suit par `adopter`, il n'y a jamais deux modèles vivants. */
  const permuter = (): void => {
    // SOLDER d'abord : presser X pendant un glissement rangerait sinon dans le
    // secondaire la couleur d'un APERÇU, et le porteur continuerait d'écrire
    // dans un modèle qu'on vient d'échanger.
    solderAvantRestructuration()
    const ancien = current
    adopter(secondary)
    secondary = ancien
    ecrireSecondaire()
    rafraichirEntete(currentHex())
  }
  /**
   * REPRENDRE LA COULEUR PRÉCÉDENTE (B10, Calques T11b) — l'appui long sur la
   * pastille de la barre haute. « Précédente » = la plus récente de l'History qui
   * n'est pas la courante (l'History ne se remplit qu'à l'USAGE). Deux appuis de
   * suite font l'aller-retour : la couleur quittée est retenue, et reprise si la
   * courante est toujours celle que l'appui avait posée — même si elle n'a pas
   * encore servi (donc pas dans l'History). Le souvenir de l'aller-retour est
   * OUBLIÉ dès que la couleur change par un autre chemin (`adopter` hors d'ici) :
   * l'appui suivant reprend alors la plus récente de l'History. Sous un ciblage
   * (`pickFor`), refusé : on n'y construit pas une couleur de brosse.
   */
  const reprendrePrecedente = (): 'reprise' | 'vide' | 'ciblage' => {
    if (targetApply) return 'ciblage'
    solderAvantRestructuration()
    const cur = current.toLowerCase()
    const cible =
      retourPrecedente !== null && retourPrecedente.pose === cur
        ? retourPrecedente.quittee
        : historique.find((h) => h !== cur)
    if (cible === undefined || cible === cur) return 'vide'
    enReprise = true
    try {
      adopter(cible)
    } finally {
      enReprise = false
    }
    retourPrecedente = { pose: current.toLowerCase(), quittee: cur }
    return 'reprise'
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
      toast('Historique déjà vide')
      return
    }
    const n = historique.length
    historique = []
    ecrireHistorique()
    rendreHistorique()
    rafraichirVue()
    toast(`Historique vidé (${n} couleur${n > 1 ? 's' : ''})`)
  })

  // ——— palettes (T6) : écriture, opérations, pied, onglet ———

  /**
   * Écrit le format NEUF, et lui seul. La palette FIXE n'y va pas — elle est
   * reconstruite à chaque chargement, ce qui laissera le thème de la T8 la
   * changer sans migration. Et `encre-palette-v1` n'est ni écrite ni effacée :
   * on ne détruit pas la source d'une migration (leçon n°36).
   */
  const ecrirePalettes = (): void => {
    try {
      localStorage.setItem(
        LS_PALETTES,
        JSON.stringify({
          v: 2,
          active: activePaletteId,
          palettes: palettes
            .filter((p) => p.fixe !== true)
            .map((p) => ({ id: p.id, nom: p.nom, swatches: p.swatches })),
        }),
      )
      // L'ancien fichier illisible VIENT d'être remplacé : l'alerte qui
      // l'annonçait n'a plus d'objet, et son texte (« la prochaine modification
      // le remplacera ») est devenu faux. On l'éteint ICI, après un `setItem`
      // RÉUSSI et jamais avant — en cas d'échec d'écriture, le fichier illisible
      // est toujours là et l'alerte dit encore la vérité.
      v2Illisible = false
    } catch {
      // stockage indisponible (mode privé, quota) : les palettes tiennent pour
      // la session — v1, elle, reste intacte de toute façon
    }
  }

  /** Un seul point de sortie pour TOUTE modification de palette : persister,
   * repeindre le pied (visible sur tous les onglets) et l'onglet Palettes s'il
   * est affiché. Une opération qui oublierait l'un des trois laisserait le
   * panneau montrer un état qui n'existe plus. */
  const majPalettes = (): void => {
    ecrirePalettes()
    rendrePalettes()
  }

  function rendrePalettes(): void {
    // L'alerte du fichier illisible se décide ICI et non à la construction :
    // décidée une fois pour toutes, elle survivait à l'écriture qui la rendait
    // fausse — un état sans sortie, et un message qui ment (relevé par la
    // garde). Elle est pilotée depuis ce point de passage commun plutôt que
    // depuis `dessinerPalettes`, pour être juste même quand l'onglet Palettes
    // n'est pas celui qu'on regarde.
    alertePalettes.style.display = v2Illisible ? '' : 'none'
    palettesSales = true
    renderDots()
    rafraichirVue()
  }

  const nomLibre = (base: string): string => {
    if (!palettes.some((p) => p.nom === base)) return base
    for (let i = 2; ; i++) {
      const n = `${base} ${i}`
      if (!palettes.some((p) => p.nom === n)) return n
    }
  }

  /** Les identifiants sont internes (jamais montrés) et doivent survivre au
   * renommage : un id dérivé du nom se serait retrouvé à deux endroits. */
  const idLibre = (): string => {
    let i = 1
    while (palettes.some((p) => p.id === `p${i}`)) i++
    return `p${i}`
  }

  const activerPalette = (id: string): void => {
    if (activePaletteId === id) return
    activePaletteId = id
    majPalettes()
  }

  /**
   * Ajoute la couleur courante à une palette — l'active par défaut (le pied),
   * celle de sa carte depuis l'onglet Palettes (T9). Deux différences avec
   * l'ancien « + palette » : le PLAFOND DE 12 a disparu (il jetait la pastille
   * la plus ancienne SANS le dire — défaut pré-existant, `customColors.shift()`
   * ; ce qui a déjà été jeté ne revient pas, et c'est écrit au dossier), et un
   * refus s'annonce au lieu de ne rien faire.
   *
   * Sur la palette FIXE, plutôt que de refuser un geste dont l'intention est
   * claire, on l'aiguille : une palette neuve reçoit la couleur, et le bandeau
   * dit exactement ce qui vient de se passer. Un refus sec aurait laissé
   * l'utilisateur sans chemin depuis l'état par défaut.
   */
  const rangerCourante = (vers: PaletteRec = paletteActive()): void => {
    const hex = currentHex()
    let cible = vers
    if (cible.fixe === true) {
      cible = { id: idLibre(), nom: nomLibre('Ma palette'), swatches: [] }
      palettes.push(cible)
      activePaletteId = cible.id
      toast(`« Défaut » est fixe — ${hex} ajoutée à la palette neuve « ${cible.nom} »`)
    } else if (cible.swatches.some((s) => s.hex === hex)) {
      toast(`${hex} est déjà dans « ${cible.nom} »`)
      return
    } else {
      toast(`${hex} ajoutée à « ${cible.nom} » (${cible.swatches.length + 1} couleurs)`)
    }
    cible.swatches.push({ hex })
    majPalettes()
  }

  const retirerSwatch = (pal: PaletteRec, hex: string): void => {
    if (pal.fixe === true) {
      toast('La palette « Défaut » est fixe — la dupliquer pour la modifier')
      return
    }
    const i = pal.swatches.findIndex((s) => s.hex === hex)
    if (i < 0) return
    pal.swatches.splice(i, 1)
    majPalettes()
    toast(`${hex} retirée de « ${pal.nom} »`)
  }

  /**
   * Le pied : la palette ACTIVE en GRILLE JOINTIVE de 10 colonnes (B7), au
   * moins trois rangs, et toujours au moins une case vide — c'est la case vide
   * qui reçoit la couleur courante (l'ancien bouton « + palette »). Les cases
   * PLEINES d'abord, dans l'ordre de la palette : la k-ième case est la
   * k-ième couleur, et les touches 1-6 restent les six premières. Le modèle n'a
   * pas de trous : une couleur rangée par une case vide va APRÈS la dernière,
   * quelle que soit la case cliquée.
   *
   * Il se peint aussi panneau fermé — c'est le comportement d'avant la tranche
   * (les pastilles étaient construites une fois pour toutes à l'installation),
   * et le garder évite qu'une couleur choisie au clavier trouve un pied vide à
   * l'ouverture.
   */
  function renderDots(): void {
    const pal = paletteActive()
    piedNom.textContent = pal.nom
    piedTitre.title =
      `Palette active : ${pal.nom} (${pal.swatches.length} couleur${pal.swatches.length > 1 ? 's' : ''})` +
      (pal.fixe === true ? ' — fixe : une case vide crée une palette neuve' : '')
    dotsHost.textContent = ''
    dotButtons.clear()
    for (const sw of pal.swatches) {
      const b = document.createElement('button')
      b.style.background = sw.hex
      b.title =
        `${sw.nom ?? nomApproximatif(sw.hex)} — ${sw.hex}` +
        (pal.fixe === true ? '' : ' (clic droit : retirer)')
      b.addEventListener('pointerdown', (e) => {
        e.stopPropagation()
        e.preventDefault()
        if (e.button === 2) return
        appuyerNuance(e, sw.hex)
      })
      b.addEventListener('contextmenu', (e) => {
        e.preventDefault()
        retirerSwatch(pal, sw.hex)
      })
      dotsHost.appendChild(b)
      dotButtons.set(sw.hex, b)
    }
    const cases = Math.max(PIED_COLONNES * PIED_RANGS_MIN, Math.ceil((pal.swatches.length + 1) / PIED_COLONNES) * PIED_COLONNES)
    for (let i = pal.swatches.length; i < cases; i++) {
      const b = document.createElement('button')
      b.className = 'vide'
      b.title =
        pal.fixe === true
          ? 'Case vide — clic : ranger la couleur courante (« Défaut » étant fixe, dans une palette neuve)'
          : `Case vide — clic : ranger la couleur courante dans « ${pal.nom} »`
      b.addEventListener('pointerdown', (e) => {
        e.stopPropagation()
        e.preventDefault()
        if (e.button === 2) return
        rangerCourante()
      })
      dotsHost.appendChild(b)
    }
    piedVide.style.display = pal.swatches.length === 0 ? '' : 'none'
    const active = dotButtons.get(current)
    if (active) active.classList.add('actif')
  }

  // ——— vue « Palettes » (T6) : la liste, puis la palette active en Compact/Cards ———

  // ——— thèmes de canvas (T8) ———

  /** Le thème est-il encore RESPECTÉ ? Ne compare que le FOND, et il y a une
   * raison par partie : la palette « Défaut » est FIXE (personne ne peut la
   * modifier, elle ne peut donc pas dériver), et l'encre courante est la
   * couleur de brosse — celle que l'utilisateur change à chaque geste, la
   * comparer ferait afficher « modifié » au premier trait. Reste le fond, qui
   * lui se change à la main par la rangée « Fond de canvas ». */
  const themeModifie = (): boolean => {
    const t = themeCourant()
    return t !== null && fond.lire().toLowerCase() !== t.fond.toLowerCase()
  }

  /**
   * Applique un thème. Trois parties, et chacune n'est écrite QUE si elle
   * change — c'est ce qui rend le re-choix du thème courant gratuit :
   *  • le FOND passe par le chemin engagé de main.ts (`commitBackgroundColor`),
   *    qui recuit le champ lointain parce que l'encre translucide y est
   *    pré-mélangée au fond (`mixToBg`). C'est le SEUL coût moteur de la vague,
   *    déjà validé en 3B.2 — et un tap distrait sur le thème déjà actif ne doit
   *    pas le payer (mesuré au banc : 0 recuisson) ;
   *  • la palette « Défaut » est reconstruite (les touches 1-6 suivent) ;
   *  • l'encre par défaut devient la couleur courante — sinon, sur un thème
   *    sombre, le premier trait serait invisible (leçon n°64).
   * Les traits DÉJÀ POSÉS ne changent jamais : rien ici ne touche `strokes[]`,
   * c'est la règle d'Endless Paper et un invariant du projet.
   */
  const appliquerTheme = (id: string): void => {
    const t = THEMES.find((x) => x.id === id)
    if (!t) return
    // Les DEUX côtés de chaque comparaison sont normalisés en minuscules. Les
    // littéraux de `THEMES` le sont déjà (et `themesSelfTest` le VÉRIFIE), mais
    // une comparaison qui ne tient que par la casse d'une constante est à un
    // futur `#FFFFFF` près de recuire toutes les tuiles à chaque tap (leçon
    // n°85 : ne pas croire une grandeur qui sépare « en général »).
    const faits: string[] = []
    const bas = (s: string): string => s.toLowerCase()
    if (bas(fond.lire()) !== bas(t.fond)) {
      fond.poser(t.fond)
      faits.push('fond')
    }
    const def = palettes.find((p) => p.fixe === true)
    if (def && bas(def.swatches.map((s) => s.hex).join(',')) !== bas(t.palette.join(','))) {
      def.swatches = t.palette.map((hex) => ({ hex }))
      faits.push('palette par défaut')
    }
    if (bas(current) !== bas(t.encre)) {
      adopter(t.encre)
      faits.push('encre')
    }
    if (themeId !== id) {
      themeId = id
      try {
        localStorage.setItem(LS_THEME, id)
      } catch {
        // stockage indisponible : le thème tient pour la session
      }
      // Le PAPIER informe l'INTERFACE (T3), jamais l'inverse. C'est le seul sens
      // qui ne boucle pas : l'apparence « Papier » a besoin de savoir si le fond
      // est clair, et cette connaissance vit ici, avec la table des six thèmes.
      // Faire tirer `theme.ts` supposerait qu'il importe ce module — un cycle,
      // et la table des thèmes recopiée ailleurs (leçon n°79).
      pousserClarteCanvas()
    }
    majPalettes()
    // Un refus muet et un succès muet se ressemblent : on NOMME ce qui a bougé,
    // y compris quand rien n'a bougé (leçon n°64).
    if (faits.length === 0) toast(`Thème « ${t.nom} » — déjà en place, rien à changer`)
    else toast(`Thème « ${t.nom} » : ${faits.join(', ')} — les traits posés sont intacts`)
  }

  const themesHost = document.createElement('div')
  themesHost.className = 'cc-themes'
  const themeLigne = document.createElement('div')
  themeLigne.className = 'cc-aide'
  const themeBoutons = new Map<string, HTMLButtonElement>()
  for (const t of THEMES) {
    const b = document.createElement('button')
    b.className = 'cc-theme'
    b.title = `${t.nom} — fond ${t.fond}, encre ${t.encre}, 6 couleurs par défaut`
    // La vignette MONTRE le thème (fond + trois de ses couleurs) : une rangée de
    // noms obligerait à essayer pour voir.
    b.style.background = t.fond
    for (const hex of t.palette.slice(0, 3)) {
      const d = document.createElement('span')
      d.style.background = hex
      b.appendChild(d)
    }
    b.addEventListener('pointerdown', (e) => {
      e.stopPropagation()
      e.preventDefault()
      appliquerTheme(t.id)
    })
    themeBoutons.set(t.id, b)
    themesHost.appendChild(b)
  }

  const vuePalettesEl = document.createElement('div')
  vuePalettesEl.className = 'cc-palettes'
  const aidePalettes = document.createElement('div')
  aidePalettes.className = 'cc-aide'
  aidePalettes.textContent = ''
  /** Compact / Cartes (B8) : un SEGMENT de deux moitiés sous le titre, l'active
   * en aplat accent — la présentation de TOUTES les cartes, pas d'une seule. */
  const modesVue = document.createElement('div')
  modesVue.className = 'cc-segment'
  modesVue.setAttribute('role', 'group')
  modesVue.setAttribute('aria-label', 'Présentation des palettes')
  /** Les CARTES des palettes, empilées (B8) : la palette fixe en tête, puis les
   * déplaçables dans l'ordre du document. */
  const palRows = document.createElement('div')
  palRows.className = 'pal-rangées'
  vuePalettesEl.append(alertePalettes, themesHost, themeLigne, aidePalettes, modesVue, palRows)

  /** Le glisser des palettes est CELUI des calques (`src/rowdrag.ts`, tranche
   * 3D (B)) : même fantôme, même espace pointillé, même parité multi-touch
   * (leçon n°55). Un second mécanisme aurait redemandé les mêmes preuves.
   * Depuis T9, ce qu'il déplace est la CARTE entière ; on la saisit par son
   * en-tête (la grille, elle, choisit des couleurs).
   *
   * Le fantôme est accroché à `pop`, pas au dock : `pop` DÉMÉNAGE dans la
   * fenêtre flottante (T7), et un fantôme positionné contre un dock masqué
   * n'aurait plus été visible du tout. `#selecteur-couleur` est `position:
   * relative` pour cette raison, et pour elle seule. */
  const palDrag = installRowDrag(pop, palRows)
  /** La FENTE d'une cible de dépôt, dans la liste des palettes DÉPLAÇABLES lue
   * de HAUT en bas (`dataset.stack`) : au-dessus de la carte d'index k = fente
   * k, au-dessous = k + 1. Le sens est l'inverse de la pile des calques, qui se
   * lit de bas en haut (`fente`, layerpanel.ts) : deux listes, deux sens, la
   * même règle. */
  const fenteDe = (c: Cible): number => Number(c.ref.dataset.stack) + (c.apres ? 1 : 0)

  for (const [id, nom, aide, icone] of [
    ['compact', 'Compact', 'Grilles de 10 — la vue dense (défaut)', '<rect x="2.5" y="4.5" width="11" height="7" rx="1.5"/>'],
    ['cards', 'Cartes', 'Tuiles de 3, avec le nom de la couleur — double-clic : renommer', '<rect x="4.5" y="3" width="9" height="7" rx="1.5"/><path d="M2.5 6v5.5a1.5 1.5 0 0 0 1.5 1.5h7"/>'],
  ] as Array<[typeof vuePalettes, string, string, string]>) {
    const b = document.createElement('button')
    b.type = 'button'
    b.dataset.mode = id
    b.title = aide
    b.innerHTML = `<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true">${icone}</svg>`
    b.append(nom)
    b.addEventListener('pointerdown', (e) => {
      e.stopPropagation()
      e.preventDefault()
      vuePalettes = id
      ecrirePrefs()
      rendrePalettes()
    })
    modesVue.appendChild(b)
  }

  const creerPalette = (): void => {
    const p: PaletteRec = { id: idLibre(), nom: nomLibre('Ma palette'), swatches: [] }
    palettes.push(p)
    activePaletteId = p.id
    majPalettes()
    toast(`Palette « ${p.nom} » créée et activée`)
  }

  const dupliquerPalette = (src: PaletteRec): void => {
    const copie: PaletteRec = {
      id: idLibre(),
      nom: nomLibre(`${src.nom} copie`),
      // Copie PROFONDE : partager le tableau de swatches aurait fait de la
      // « copie » un second nom pour la même palette — y compris pour la
      // palette fixe, qu'on aurait alors rendue modifiable par la bande.
      swatches: src.swatches.map((s) => ({ ...s })),
    }
    palettes.push(copie)
    activePaletteId = copie.id
    majPalettes()
    toast(`« ${copie.nom} » créée (${copie.swatches.length} couleurs) et activée`)
  }

  /**
   * Supprimer la palette ACTIVE : BASCULE PROPRE, jamais un refus. La voisine
   * (celle du dessous, sinon celle du dessus, sinon « Défaut » qui existe
   * toujours) devient active et le bandeau la NOMME — c'est la sémantique
   * Procreate, et elle est possible ici précisément parce que la palette par
   * défaut est indestructible : il y a toujours une destination.
   */
  const supprimerPalette = (p: PaletteRec): void => {
    const i = palettes.indexOf(p)
    if (i < 0) return
    palettes.splice(i, 1)
    let suite = ''
    if (activePaletteId === p.id) {
      const voisine = palettes[i] ?? palettes[i - 1] ?? palettes[0]!
      activePaletteId = voisine.id
      suite = ` — « ${voisine.nom} » devient active`
    }
    majPalettes()
    toast(`Palette « ${p.nom} » supprimée${suite}`)
  }

  const renommerPalette = (p: PaletteRec, nom: string): void => {
    const v = nom.trim()
    if (v === '') {
      toast(`Un nom vide est refusé — « ${p.nom} » conservé`)
      rendrePalettes()
      return
    }
    if (v === p.nom) {
      rendrePalettes()
      return
    }
    p.nom = v
    majPalettes()
  }

  /** Renommage sur place, même geste que le panneau calques : double-clic sur
   * le nom, Entrée valide, Échap restaure. */
  const editerNom = (el: HTMLElement, valeur: string, valider: (v: string) => void): void => {
    const input = document.createElement('input')
    input.type = 'text'
    input.value = valeur
    input.maxLength = 24
    input.className = 'cc-nom-edit'
    let annule = false
    input.addEventListener('keydown', (e) => {
      e.stopPropagation()
      if (e.key === 'Enter') input.blur()
      if (e.key === 'Escape') {
        annule = true
        input.blur()
      }
    })
    input.addEventListener('pointerdown', (e) => e.stopPropagation())
    input.addEventListener('blur', () => {
      if (annule) rendrePalettes()
      else valider(input.value)
    })
    el.replaceWith(input)
    input.focus()
    input.select()
  }

  /**
   * ——— LES MENUS « + » ET « … » (B8, T9) ———
   * Une seule surface, posée contre ce qui l'a ouverte, pointe comprise
   * (`placement.ts`) — le matériau du menu d'une carte de brosse (`#bib-menu`).
   * Elle vit dans `body` et non dans `pop` : le panneau DÉMÉNAGE entre le dock
   * et la fenêtre flottante (T7), et un menu enfant du dock disparaîtrait avec
   * lui. Le menu se CONSTRUIT à chaque ouverture depuis le modèle : un état
   * périmé (une palette supprimée ailleurs) n'a rien à prévenir.
   *
   * Sujet : `'plus'` (le « + » du titre) ou l'id de la palette dont on a ouvert
   * le « … ». Page `supprimer` : la question qui remplace le ✕ armé — le menu
   * reste ouvert sur elle jusqu'à une réponse ou une sortie (Échap, Tab, posé
   * ailleurs, défilement, panneau refermé : `fermerMenuPal`, la SEULE sortie).
   *
   * Absents tant qu'ils n'ont pas de moteur (un bouton qui ne fait rien est un
   * refus muet, leçon n°64) : « Exporter » (pas d'import de palettes en face),
   * « Depuis un fichier… », « Depuis une photo… » (extraction de couleurs, P2)
   * et « Restaurer les palettes d'exemple » (aucune palette d'exemple ici).
   */
  const menuPal = document.createElement('div')
  menuPal.id = 'pal-menu'
  menuPal.setAttribute('role', 'menu')
  menuPal.hidden = true
  document.body.appendChild(menuPal)
  let menuPalSujet: string | null = null
  let menuPalPage: 'actions' | 'supprimer' = 'actions'
  /** Le « … » de chaque carte, par id de palette — refait à chaque rendu. */
  const optionsPal = new Map<string, HTMLButtonElement>()
  const ancreMenuPal = (): HTMLButtonElement | null =>
    menuPalSujet === null ? null : menuPalSujet === 'plus' ? btnCreer : (optionsPal.get(menuPalSujet) ?? null)
  const poseMenuPal = placerPanneau(menuPal, {
    ancre: ancreMenuPal,
    // Le « + » ouvre dessous ; un « … » sort du côté de la toile, comme le menu
    // d'options d'un calque (le miroir gaucher retourne le côté).
    cote: () =>
      menuPalSujet === 'plus' ? 'bas' : document.documentElement.dataset.main === 'gauche' ? 'droite' : 'gauche',
    align: 'debut',
    pointe: true,
    ouvert: () => menuPalSujet !== null,
  })
  // Le posé reste au menu : ni filets du canvas (leçon n°70), ni fermeture.
  menuPal.addEventListener('pointerdown', (e) => e.stopPropagation())
  // ↑/↓/Début/Fin entre les rangées, Tab ferme (Échap : `menuPalEchap`) ; toute
  // touche s'arrête ici — les raccourcis de la toile n'agissent pas derrière.
  menuPal.addEventListener('keydown', (e) => {
    if (menuPalSujet === null) return
    e.stopPropagation()
    const rangees = [...menuPal.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')]
    const i = rangees.indexOf(document.activeElement as HTMLButtonElement)
    const viser = (k: number): void => rangees[(k + rangees.length) % rangees.length]?.focus({ preventScroll: false })
    if (e.key === 'ArrowDown') viser(i + 1)
    else if (e.key === 'ArrowUp') viser(i < 0 ? -1 : i - 1)
    else if (e.key === 'Home') viser(0)
    else if (e.key === 'End') viser(-1)
    else if (e.key === 'Tab') {
      fermerMenuPal(true)
      return
    } else return
    e.preventDefault()
  })

  /** Ferme le menu ; `rendreFocus` le rend à ce qui l'a ouvert. Déclarée en
   * `function` : `montrerVue` et l'observateur du panneau l'appellent. */
  function fermerMenuPal(rendreFocus: boolean): void {
    if (menuPalSujet === null) return
    const ancre = ancreMenuPal()
    menuPalSujet = null
    menuPalPage = 'actions'
    menuPal.hidden = true
    menuPal.textContent = ''
    poseMenuPal.liberer()
    document.removeEventListener('pointerdown', menuPalDehors, true)
    window.removeEventListener('keydown', menuPalEchap, true)
    corps.removeEventListener('scroll', menuPalDefile)
    ancre?.setAttribute('aria-expanded', 'false')
    if (rendreFocus && ancre !== null && ancre.isConnected) ancre.focus({ preventScroll: true })
  }

  /** Un posé hors du menu et de ce qui l'a ouvert le ferme (sur son bouton,
   * c'est le clic du bouton qui referme). DANS le panneau, ce posé ferme et
   * rien d'autre — ni carte activée, ni couleur prise, ni onglet changé (la
   * règle du menu d'un calque et d'une carte de brosse) ; sur la toile, le
   * panneau ouvert consomme déjà le geste (`fermerPopoversAuGeste`). */
  const menuPalDehors = (e: PointerEvent): void => {
    const t = e.target
    if (menuPalSujet === null || !(t instanceof Node)) return
    if (menuPal.contains(t) || ancreMenuPal()?.contains(t) === true) return
    fermerMenuPal(false)
    if (pop.contains(t)) {
      e.stopPropagation()
      e.preventDefault()
    }
  }

  /** ÉCHAP FERME LE MENU SEUL (en capture, avant la chaîne d'Échap de `main.ts`,
   * qui refermerait le panneau Couleurs) — la porte du menu d'un calque (A85). */
  const menuPalEchap = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape' || menuPalSujet === null) return
    e.preventDefault()
    e.stopImmediatePropagation()
    fermerMenuPal(true)
  }

  /** La liste défile sous le menu d'une carte : il ne la viserait plus. */
  const menuPalDefile = (): void => {
    if (menuPalSujet !== null && menuPalSujet !== 'plus') fermerMenuPal(false)
  }

  const basculerMenuPal = (sujet: string): void => {
    if (menuPalSujet === sujet) {
      fermerMenuPal(true)
      return
    }
    fermerMenuPal(false)
    menuPalSujet = sujet
    menuPalPage = 'actions'
    menuPal.hidden = false
    construireMenuPal(true)
    ancreMenuPal()?.setAttribute('aria-expanded', 'true')
    poseMenuPal.actualiser()
    document.addEventListener('pointerdown', menuPalDehors, true)
    window.addEventListener('keydown', menuPalEchap, true)
    corps.addEventListener('scroll', menuPalDefile)
  }
  auBoutonUi(btnCreer, () => basculerMenuPal('plus'))

  /** Une rangée du menu ; l'action part au clic (le tap, ou le rejeu du clavier). */
  const rangeeMenuPal = (parent: HTMLElement, libelle: string, action: (e: MouseEvent) => void, titre?: string): HTMLButtonElement => {
    const b = document.createElement('button')
    b.type = 'button'
    b.setAttribute('role', 'menuitem')
    b.textContent = libelle
    if (titre !== undefined) b.title = titre
    b.addEventListener('click', (e) => {
      e.stopPropagation()
      e.preventDefault()
      action(e)
    })
    parent.appendChild(b)
    return b
  }

  /** Le « Supprimer » de la question reste SOURD un moment après l'affichage de
   * la page : la question remplace les entrées sous le pointeur, et le second
   * clic d'un double-clic sur « Supprimer » (page des actions) tombait sur
   * celui de la question dès qu'un nom long la faisait tenir sur deux lignes —
   * une palette perdue, l'historique ne couvrant pas les palettes. Deux gardes
   * par sûreté : grisé `SUPPR_SOURD_MS` après l'affichage (relu au rendu, qui
   * peut refaire la page), et tout clic de rang > 1 ignoré. */
  const SUPPR_SOURD_MS = 300
  let pageSupprDepuis = 0

  /** La page courante du menu, depuis le MODÈLE ; `focaliser` donne le focus à
   * sa première rangée (à l'ouverture et au changement de page, pas quand un
   * rendu des cartes la refait sous un menu ouvert). */
  function construireMenuPal(focaliser: boolean): void {
    const s = menuPalSujet
    if (s === null) return
    menuPal.textContent = ''
    const corpsMenu = document.createElement('div')
    corpsMenu.className = 'pel-menu-corps'
    corpsMenu.setAttribute('role', 'none')
    let premier: HTMLButtonElement | null = null
    if (s === 'plus') {
      menuPal.setAttribute('aria-label', 'Nouvelle palette')
      rangeeMenuPal(corpsMenu, 'Créer une palette', () => {
        fermerMenuPal(true)
        creerPalette()
      }, 'Une palette vide, aussitôt active')
    } else {
      const p = palettes.find((x) => x.id === s)
      if (p === undefined) {
        fermerMenuPal(false)
        return
      }
      menuPal.setAttribute('aria-label', `Palette « ${p.nom} »`)
      const n = `${p.swatches.length} couleur${p.swatches.length > 1 ? 's' : ''}`
      if (menuPalPage === 'supprimer') {
        const q = document.createElement('div')
        q.className = 'pel-menu-tete'
        q.setAttribute('role', 'presentation')
        q.textContent = `Supprimer « ${p.nom} » (${n})\u00a0?`
        corpsMenu.appendChild(q)
        const oui = rangeeMenuPal(corpsMenu, 'Supprimer', (e) => {
          if (e.detail > 1 || performance.now() - pageSupprDepuis < SUPPR_SOURD_MS) return
          fermerMenuPal(false)
          supprimerPalette(p)
        }, 'Définitif : l’historique ne couvre pas les palettes')
        oui.classList.add('danger')
        const reste = SUPPR_SOURD_MS - (performance.now() - pageSupprDepuis)
        if (reste > 0) {
          oui.disabled = true
          setTimeout(() => {
            oui.disabled = false
          }, reste)
        }
        // Le focus va à « Annuler » : deux Entrée distraites ne suppriment rien.
        premier = rangeeMenuPal(corpsMenu, 'Annuler', () => fermerMenuPal(true))
      } else {
        const active = rangeeMenuPal(corpsMenu, 'Définir comme active', () => {
          fermerMenuPal(true)
          activerPalette(p.id)
        })
        active.disabled = p.id === activePaletteId
        active.title = active.disabled
          ? `« ${p.nom} » est déjà la palette active`
          : 'Ses couleurs passent au pied des autres onglets'
        rangeeMenuPal(corpsMenu, 'Dupliquer', () => {
          fermerMenuPal(true)
          dupliquerPalette(p)
        }, p.fixe === true ? 'Une copie modifiable de « Défaut »' : `Une copie de « ${p.nom} » (${n}), aussitôt active`)
        // Palette fixe : pas de Supprimer (B8) — elle est le repli de toutes les
        // autres, et sa carte le dit (« fixe »).
        if (p.fixe !== true) {
          const sup = rangeeMenuPal(corpsMenu, 'Supprimer', () => {
            menuPalPage = 'supprimer'
            pageSupprDepuis = performance.now()
            construireMenuPal(true)
            poseMenuPal.actualiser()
          }, `Supprimer « ${p.nom} » (${n}) — une question suit`)
          sup.classList.add('danger')
        }
      }
    }
    menuPal.appendChild(corpsMenu)
    if (focaliser) (premier ?? menuPal.querySelector<HTMLButtonElement>('button:not(:disabled)'))?.focus({ preventScroll: true })
  }

  /** Une case de la grille COMPACTE d'une carte : la couleur, ou une case vide
   * qui range la couleur courante dans CETTE palette (le pied, B7, sur la
   * carte). Mêmes gestes que le pied : clic = couleur active, clic droit =
   * retirer. */
  const caseCompacte = (p: PaletteRec, s: Swatch | null): HTMLButtonElement => {
    const b = document.createElement('button')
    b.type = 'button'
    if (s === null) {
      b.className = 'vide'
      b.title =
        p.fixe === true
          ? 'Case vide — clic : ranger la couleur courante (« Défaut » étant fixe, dans une palette neuve)'
          : `Case vide — clic : ranger la couleur courante dans « ${p.nom} »`
      b.addEventListener('pointerdown', (e) => {
        e.stopPropagation()
        e.preventDefault()
        if (e.button === 2) return
        rangerCourante(p)
      })
      return b
    }
    b.className = 'cc-swatch'
    b.style.background = s.hex
    b.title = `${s.nom ?? nomApproximatif(s.hex)} — ${s.hex}${p.fixe === true ? '' : ' (clic droit : retirer)'}`
    b.addEventListener('pointerdown', (e) => {
      e.stopPropagation()
      e.preventDefault()
      if (e.button === 2) return
      appuyerNuance(e, s.hex)
    })
    b.addEventListener('contextmenu', (e) => {
      e.preventDefault()
      retirerSwatch(p, s.hex)
    })
    return b
  }

  /** Une tuile de la vue Cartes : la couleur en grand, son nom (donné ou
   * approximatif) en bas à gauche, en clair ou en sombre selon la luminance.
   * Le nom APPROXIMATIF est en italique — un repère calculé et un nom choisi ne
   * doivent pas se confondre. Le double-clic qui renomme est sur le NOM, pas
   * sur la tuile : un clic sur la tuile adopte la couleur, ce qui redessine
   * l'onglet — le second clic tomberait sur une tuile neuve et le double-clic
   * n'arriverait jamais (le geste de la base, gardé). */
  const carteSwatch = (p: PaletteRec, s: Swatch): HTMLDivElement => {
    const carte = document.createElement('div')
    carte.className = 'cc-card'
    const pastille = document.createElement('button')
    pastille.type = 'button'
    pastille.style.background = s.hex
    pastille.title =
      `${s.nom === undefined ? 'Nom approximatif (secteurs teinte/saturation/luminosité)' : 'Nom donné'} — ${s.hex} — clic : couleur active` +
      (p.fixe === true ? '' : ', clic droit : retirer')
    pastille.addEventListener('pointerdown', (e) => {
      e.stopPropagation()
      e.preventDefault()
      if (e.button === 2) return
      appuyerNuance(e, s.hex)
    })
    pastille.addEventListener('contextmenu', (e) => {
      e.preventDefault()
      retirerSwatch(p, s.hex)
    })
    const nom = document.createElement('span')
    nom.className = 'cc-card-nom' + (s.nom === undefined ? ' approx' : '') + (luminance(s.hex) > 0.4 ? ' sombre' : '')
    nom.textContent = s.nom ?? nomApproximatif(s.hex)
    if (p.fixe !== true) {
      nom.title = s.nom === undefined ? 'Double-clic : nommer' : 'Double-clic : renommer'
      nom.addEventListener('dblclick', (e) => {
        e.stopPropagation()
        editerNom(nom, s.nom ?? '', (v) => {
          const t = v.trim()
          // Un nom vidé REND la couleur à son nom approximatif : c'est la
          // sortie de l'état « nommée », pas un refus.
          if (t === '') delete s.nom
          else s.nom = t
          majPalettes()
        })
      })
    }
    carte.append(pastille, nom)
    return carte
  }

  /**
   * Une CARTE de palette (B8) : un en-tête de 32 (rond coché si elle est
   * active, nom, « … ») puis sa grille complète — Compact : 10 colonnes
   * jointives, trois rangs au moins, cases vides visibles ; Cartes : tuiles de
   * 3 jointives. L'en-tête est la PRISE : clic = activer, glisser =
   * réordonner, double-clic sur le nom = renommer. Seules les cartes
   * DÉPLAÇABLES portent `dataset.stack` : `dropTargetIndex` ignore les autres,
   * exactement comme la rangée « Fond de canvas » du panneau calques — la
   * palette fixe reste donc en tête sans code de cas particulier.
   */
  const cartePalette = (p: PaletteRec, indexUtilisateur: number): HTMLDivElement => {
    const carte = document.createElement('div')
    carte.className = 'pal-carte'
    if (p.id === activePaletteId) carte.classList.add('actif')
    if (p.fixe === true) carte.classList.add('fixe')
    if (p.fixe !== true) carte.dataset.stack = String(indexUtilisateur)

    const tete = document.createElement('div')
    tete.className = 'pal-tete'
    tete.title =
      p.fixe === true
        ? 'Palette par défaut (touches 1-6) — fixe : la dupliquer pour la modifier'
        : 'Clic : activer — glisser : réordonner — double-clic sur le nom : renommer'

    const coche = document.createElement('span')
    coche.className = 'cc-coche' + (p.id === activePaletteId ? '' : ' vide')
    coche.textContent = p.id === activePaletteId ? '✓' : ''

    const nom = document.createElement('span')
    nom.className = 'nom'
    nom.textContent = p.nom
    if (p.fixe !== true) {
      nom.addEventListener('dblclick', (e) => {
        e.stopPropagation()
        editerNom(nom, p.nom, (v) => renommerPalette(p, v))
      })
    }
    tete.append(coche, nom)
    if (p.fixe === true) {
      const fixe = document.createElement('span')
      fixe.className = 'cc-aide'
      fixe.textContent = '· fixe'
      tete.appendChild(fixe)
    }

    const options = document.createElement('button')
    options.type = 'button'
    options.className = 'pal-options'
    options.textContent = '…'
    options.title = `Options de « ${p.nom} »`
    options.setAttribute('aria-label', `Options de la palette « ${p.nom} »`)
    options.setAttribute('aria-haspopup', 'menu')
    options.setAttribute('aria-expanded', String(menuPalSujet === p.id))
    auBoutonUi(options, () => basculerMenuPal(p.id))
    optionsPal.set(p.id, options)
    tete.appendChild(options)

    tete.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return
      e.stopPropagation()
      e.preventDefault()
      if (p.fixe === true) {
        // La palette fixe ne se glisse pas : on l'active au posé, sans passer
        // par le porteur de glissement (il n'aurait aucune cible valide).
        activerPalette(p.id)
        return
      }
      palDrag.begin(
        e,
        carte,
        () => activerPalette(p.id),
        (_rangee: number, c: Cible) => {
          // LE DÉPÔT ATTERRIT LÀ OÙ L'ESPACE EST OUVERT (le C1 des calques,
          // rejoué ici) : on recevait l'index de la rangée la plus proche, sans
          // le côté — descendue en moitié haute, la palette tombait un cran
          // sous l'espace ; montée en moitié basse, un cran au-dessus. La fente
          // `s` se lit sur la cible ; elle devient l'index d'ARRIVÉE une fois
          // la palette retirée de la liste (`s > f ? s − 1 : s`).
          const s = fenteDe(c)
          if (s === indexUtilisateur || s === indexUtilisateur + 1) return
          const cible = s > indexUtilisateur ? s - 1 : s
          // `cible` est un index dans la liste des palettes DÉPLAÇABLES (c'est
          // ce que porte `dataset.stack`), pas dans `palettes` qui contient
          // aussi la fixe. On déplace donc DANS cette liste-là, puis on
          // reconstruit — au lieu de convertir un index d'un référentiel à
          // l'autre à la main (leçon n°50 : deux nombres, deux unités).
          const fixes = palettes.filter((x) => x.fixe === true)
          const mobiles = palettes.filter((x) => x.fixe !== true)
          mobiles.splice(mobiles.indexOf(p), 1)
          mobiles.splice(cible, 0, p)
          palettes = [...fixes, ...mobiles]
          majPalettes()
          toast(`« ${p.nom} » déplacée en position ${cible + 1}`)
        },
        // Un dépôt SANS EFFET (l'espace contre la carte tenue, d'un côté ou de
        // l'autre) montre l'espace juste au-dessus d'elle : c'est là qu'elle
        // restera, et deux places d'espace pour un même non-dépôt n'en font
        // qu'une à l'écran. Seulement si la carte tenue est encore DANS la
        // liste : un rendu des palettes pendant le geste (un thème appliqué
        // d'un second pointeur) la remplace, et un espace posé contre une
        // carte détachée lèverait à chaque mouvement.
        (c) => {
          const s = fenteDe(c)
          return carte.isConnected && (s === indexUtilisateur || s === indexUtilisateur + 1) ? { ref: carte, apres: false } : c
        },
      )
    })

    const grilleCarte = document.createElement('div')
    if (vuePalettes === 'cards') {
      grilleCarte.className = 'cc-cards'
      for (const s of p.swatches) grilleCarte.appendChild(carteSwatch(p, s))
      if (p.swatches.length === 0) {
        const vide = document.createElement('div')
        vide.className = 'cc-aide pal-vide'
        vide.textContent = 'Palette vide — en Compact, une case vide range la couleur courante.'
        grilleCarte.appendChild(vide)
      }
    } else {
      grilleCarte.className = 'cc-compact'
      for (const s of p.swatches) grilleCarte.appendChild(caseCompacte(p, s))
      const cases = Math.max(PIED_COLONNES * PIED_RANGS_MIN, Math.ceil((p.swatches.length + 1) / PIED_COLONNES) * PIED_COLONNES)
      for (let i = p.swatches.length; i < cases; i++) grilleCarte.appendChild(caseCompacte(p, null))
    }
    carte.append(tete, grilleCarte)
    return carte
  }

  const dessinerPalettes = (): void => {
    // Le thème COURANT se voit, et son écart aussi : « modifié à la main » dit
    // pourquoi le fond ne ressemble plus à la vignette, et re-taper la vignette
    // est la sortie de cet état.
    const t = themeCourant()
    const modifie = themeModifie()
    for (const [id, b] of themeBoutons) b.classList.toggle('actif', id === t?.id && !modifie)
    themeLigne.textContent =
      t === null
        ? 'Thème : libre'
        : modifie
          ? `Thème : ${t.nom} · modifié`
          : `Thème : ${t.nom}`
    for (const b of modesVue.children) {
      const actif = (b as HTMLElement).dataset.mode === vuePalettes
      b.classList.toggle('actif', actif)
      b.setAttribute('aria-pressed', String(actif))
    }
    // Le thème et le segment se relisent à chaque passage (le fond se change
    // aussi hors d'ici) ; les cartes, seulement si le modèle a bougé.
    if (!palettesSales) return
    palettesSales = false
    palRows.textContent = ''
    optionsPal.clear()
    let i = 0
    for (const p of palettes) {
      palRows.appendChild(cartePalette(p, p.fixe === true ? -1 : i))
      if (p.fixe !== true) i++
    }
    // Un menu de carte ouvert pendant ce rendu vise désormais le « … » NEUF de
    // sa carte, et relit le modèle (sa palette a pu disparaître).
    if (menuPalSujet !== null && menuPalSujet !== 'plus') {
      construireMenuPal(false)
      if (menuPalSujet !== null) poseMenuPal.actualiser()
    }
  }

  piedPalettes.addEventListener('pointerdown', (e) => {
    e.stopPropagation()
    e.preventDefault()
    montrerVue('palettes', true)
  })

  enregistrerVue({
    id: 'palettes',
    nom: 'Palettes',
    icone: '<g fill="currentColor" stroke="none"><rect x="3" y="5" width="4" height="4" rx="1"/><rect x="8" y="5" width="4" height="4" rx="1"/><rect x="13" y="5" width="4" height="4" rx="1"/><rect x="3" y="11" width="4" height="4" rx="1"/><rect x="8" y="11" width="4" height="4" rx="1"/><rect x="13" y="11" width="4" height="4" rx="1"/></g>',
    el: vuePalettesEl,
    draw: dessinerPalettes,
  })

  /** Le champ hexadécimal — dans la vue Valeur depuis le bloc 7 (B1 : il a
   * quitté l'en-tête) — passe par ici. Il n'a aucun état : il affiche le modèle
   * et lui écrit. Un refus se dit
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
  hexValeur.addEventListener('change', () => appliquerHex(hexValeur))
  hexValeur.addEventListener('pointerdown', (e) => e.stopPropagation())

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
      // Un glisser de poignée ne survit pas à son panneau (Échap, `c`), un
      // menu de palette non plus.
      finPoignee()
      fermerMenuPal(false)
      majFenetre()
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
    // La fenêtre flottante suit la MÊME classe : c'est le pont entre
    // `togglePopover` (qui ne la connaît pas) et sa visibilité. EN DERNIER, et
    // ce n'est pas cosmétique : `majFenetre` recadre, donc il MESURE la hauteur
    // du panneau — mesurée avant `rendreHistorique`, elle vaut 18 px de moins et
    // la fenêtre atterrit 18 px trop bas, barre d'onglets sous le bord de
    // l'écran (relevé au banc : 810 px de bas pour une fenêtre de 800).
    majFenetre()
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
    // changeait la couleur courante. Prédicat PARTAGÉ (src/champs.ts, V9) :
    // c'est la cible qui décide, un curseur `range` n'est pas une saisie.
    if (dansUnChamp(e)) return
    // Studio de brosse ouvert = modal (UI-2) : ni permutation ni pastille de
    // palette derrière lui, où la couleur courante n'est pas visible.
    if (studioGardeClavier()) return
    // `X` permute primaire et secondaire. Il vit dans CE gestionnaire, et c'est
    // ce qui le rend sûr : le filtre de modificateurs ci-dessus a déjà écarté
    // ⌘/Ctrl/⌥, donc le ⌘X qui coupe une sélection (main.ts) n'arrive jamais
    // ici. Ajouter un second écouteur aurait redemandé la même garde, et une
    // garde recopiée est une garde qu'on oublie.
    if (e.key === 'x' || e.key === 'X') {
      permuter()
      return
    }
    // Les touches 1-6 adressent la palette « Défaut », qui est désormais
    // FOURNIE PAR LE THÈME (T8) : sur Carbon, `1` donne le blanc de Carbon. Ce
    // n'est toujours PAS la palette active — question de gate ouverte depuis la
    // T6, inchangée ici. Repli sur les couleurs d'origine si la palette fixe
    // manquait : une touche muette serait pire que la couleur d'avant.
    const n = Number(e.key)
    if (n >= 1 && n <= COULEURS.length) {
      const def = palettes.find((p) => p.fixe === true)
      adopter(def?.swatches[n - 1]?.hex ?? COULEURS[n - 1]!)
    }
  })

  // Fenêtre flottante : lecture DÉFENSIVE (comme les trois autres clés). Une
  // position illisible retombe sur le coin haut-gauche, jamais sur `NaN` — un
  // `left: NaNpx` laisserait la fenêtre là où le navigateur veut bien.
  {
    try {
      const brut = localStorage.getItem(LS_FENETRE)
      const o = brut === null ? null : (JSON.parse(brut) as Record<string, unknown> | null)
      if (o !== null && typeof o === 'object') {
        fenX = typeof o.x === 'number' && Number.isFinite(o.x) ? o.x : 60
        fenY = typeof o.y === 'number' && Number.isFinite(o.y) ? o.y : 60
        if (o.detache === true) poserDetache(true)
      }
    } catch {
      // clé absente ou cassée : le panneau reste dans son dock
    }
    // Recadrage AU CHARGEMENT, détachée ou non : la position mémorisée peut
    // venir d'un écran qui n'est plus là. Et on RÉÉCRIT dans la foulée : sans
    // ça, la clé garderait éternellement la position hors écran, recadrée à
    // chaque révélation mais jamais réparée — une donnée fausse qu'on rattrape
    // à l'affichage est une donnée fausse qui attend son prochain lecteur.
    recadrer()
    ecrireFenetre()
  }

  historique = lireListeHex(localStorage.getItem(LS_HISTORY), HISTORY_MAX)
  // Le secondaire relu par le MÊME filtre défensif que l'History (une liste
  // d'un élément) : une clé absente, cassée ou pas hexadécimale retombe sur le
  // défaut sans exception et sans emporter les deux autres préférences.
  secondary = lireListeHex(JSON.stringify([localStorage.getItem(LS_SECOND)]), 1)[0] ?? COULEURS[5]
  rendreHistorique()
  // La migration v1 → v2 s'ÉCRIT au chargement, une fois : sans ça, elle serait
  // refaite à chaque démarrage et le premier ajout de couleur (qui écrit v2)
  // passerait pour la migration. `encre-palette-v1` reste intacte — elle n'est
  // ni écrite ni effacée, ici comme ailleurs.
  //
  // Sauf si un v2 est là et n'a pas pu être lu : on n'écrase pas un fichier
  // qu'on n'a pas su lire. Il reste alors sur le disque, réparable, jusqu'à ce
  // qu'une modification de palette le remplace — ce que l'onglet Palettes
  // annonce en toutes lettres plutôt que de le faire en silence.
  if (sourcePalettes === 'v1' && !v2Illisible) ecrirePalettes()
  // Le pied ET l'alerte passent par le MÊME point d'entrée que toutes les
  // modifications ultérieures : un second chemin de premier affichage aurait pu
  // dire autre chose que celui qui le met à jour ensuite. `rafraichirVue` sort
  // tôt (panneau fermé au démarrage), la vue n'est donc pas dessinée ici.
  rendrePalettes()
  {
    const prefs = lirePrefs()
    // Le mode d'harmonie se relit AVANT la vue : `montrerVue` dessine, et
    // dessiner l'Harmonie sur un mode encore par défaut la ferait clignoter
    // d'un schéma à l'autre au premier affichage.
    const m = HARMONIES.find((h) => h.id === prefs.harmonie)
    if (m) harmonie = m.id
    // Le sous-titre-menu montre le mode relu (sans `change` : rien à réécrire).
    modeHarmonie.value = harmonie
    refleterMenu(modeHarmonie)
    // Idem pour Compact/Cards : la vue des palettes se relit avant que
    // `montrerVue` ne dessine l'onglet Palettes.
    if (prefs.vuePalettes === 'compact' || prefs.vuePalettes === 'cards') {
      vuePalettes = prefs.vuePalettes
    }
    montrerVue(prefs.onglet, false)
  }
  setColor(COULEURS[0])
  // La couleur PRÉCÉDENTE (celle que l'appui long sur la pastille reprendrait, T11b) —
  // le second arrêt d'un dégradé neuf (G3a, Q3) ; la secondaire si l'historique est vide.
  const getPrecedente = (): string => {
    const cur = current.toLowerCase()
    return (retourPrecedente !== null && retourPrecedente.pose === cur ? retourPrecedente.quittee : historique.find((h) => h !== cur)) ?? secondary
  }
  return { setColor: adopter, getColor: () => current, getSecondary: () => secondary, getPrecedente, pickFor, noterUsage, reprendrePrecedente }
}
