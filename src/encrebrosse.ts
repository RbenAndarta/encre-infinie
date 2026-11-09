import { citer, type BrosseDef } from './bibliotheque'

/**
 * LE FICHIER DE BROSSES — `.encrebrosse` (une brosse) et `.encrebrosses` (une
 * famille, ou toutes les brosses perso) — moteur de brosses, tranche L2a
 * (`docs/moteur-brosses/spec.md` § 3.3, tableau § 1.7 : « Export / partage de
 * brosse, glisser-déposer »).
 *
 * Comme `encre.ts` pour les documents, ce module ne sait RIEN du moteur : il
 * transforme des définitions de brosse (`BrosseDef`) en octets, et des octets en
 * une liste BRUTE à relire. La validation des réglages vit chez `tools.ts`
 * (`relirePreset`, aux bornes du moteur de chaque brosse) : UNE règle pour tout ce
 * qui relit un réglage, qu'il vienne du disque, d'un emplacement de mémoire ou
 * d'un fichier (leçon n°60).
 *
 * ────────────────────────── LE CONTENEUR, EN CLAIR ─────────────────────────
 *
 * Le conteneur du `.encre`, à la signature près — un programme qui sait lire l'un
 * sait lire l'autre. Le fichier est un GZIP ; une fois décompressé :
 *
 *   octets 0..7    magie ASCII « ENCREBRS »
 *   octets 8..11   uint32 petit-boutiste : longueur du manifeste, en octets
 *   octets 12..    manifeste JSON en UTF-8, PADDÉ à un multiple de 4 par des
 *                  espaces (le padding est dans la longueur annoncée)
 *   ensuite        RÉGION BINAIRE, réservée aux images des brosses (forme, grain,
 *                  vignette — tranches R2/D5) ; la v1 n'en écrit pas, et sa
 *                  lecture l'ignore.
 *
 * Le manifeste (v1) :
 *
 *   { "format": "encre-brosses", "version": 1, "app", "build", "date",
 *     "famille": <la famille exportée, ou null>,
 *     "brosses": [ BrosseDef, … ] }
 *
 * Chaque brosse est l'enveloppe que la base `encre-brosses` range déjà
 * (`bibliotheque.ts`) : `format: 'encre-brosse'`, `version: 1`, `id`, `nom`,
 * `famille`, `moteur` (la brosse d'usine dont elle descend), `creee`, et ses
 * réglages — `reglages` (l'état courant), `retour` (son point de retour),
 * `memoires` (ses quatre emplacements). Les réglages v1 sont l'instantané
 * complet de la mémoire de brosse (`Preset`, `tools.ts` : `base` + `courbe`,
 * `dyn`, `stab`, `tilt`, `couleur`), tels quels ; la structure par sections du
 * Studio (spec § 3.3) sera une v2, montée à la lecture.
 *
 * `.encrebrosse` et `.encrebrosses` ont le MÊME conteneur : l'extension dit à
 * l'utilisateur ce qu'il partage (une brosse, plusieurs), la lecture ne la
 * regarde pas — elle lit la signature.
 *
 * ─────────────────────────── LA LECTURE DÉFENSIVE ──────────────────────────
 *
 * Tout ce qui empêche de lire le fichier est un REFUS NOMMÉ (`ErreurFichierBrosses`,
 * un code et une phrase), jamais une exception muette : gzip illisible, fichier
 * ou décompression trop gros, en-tête tronqué, signature étrangère (un `.encre`
 * est reconnu et NOMMÉ comme tel), JSON corrompu, format inconnu, version plus
 * récente, aucune brosse. Un champ de manifeste inconnu est NOMMÉ et ignoré —
 * c'est ce qui laisse une v1.x ajouter une clef sans casser cette version. Et
 * l'importeur (`tools.ts`) valide TOUTES les brosses avant d'en écrire UNE : un
 * fichier dont une seule brosse est illisible est refusé en entier, rien d'écrit.
 */

export const BROSSES_MAGIE = 'ENCREBRS'
/** La signature d'un DOCUMENT — reconnue pour être nommée (`encre.ts`, `ENCRE_MAGIE`). */
const DOCUMENT_MAGIE = 'ENCREDOC'
/** Version du conteneur et du manifeste. */
export const BROSSES_VERSION = 1
const ENTETE = 12
export const EXT_BROSSE = '.encrebrosse'
export const EXT_BROSSES = '.encrebrosses'
/** Un fichier de brosses pèse quelques kilo-octets par brosse : 16 Mo compressés
 * et 32 Mo décompressés sont des bornes de SÛRETÉ (un fichier trafiqué qui se
 * décompresse sans fin ne doit pas remplir la mémoire de la machine plancher). */
const FICHIER_MAX = 16 * 1024 * 1024
const DECOMPRESSE_MAX = 32 * 1024 * 1024
/** Combien de brosses un fichier porte, au plus — une bibliothèque, pas une collection. */
export const BROSSES_PAR_FICHIER_MAX = 512

export type CodeErreurBrosses =
  | 'gzip'
  | 'trop-gros'
  | 'tronque'
  | 'magie'
  | 'document'
  | 'json'
  | 'format'
  | 'version'
  | 'vide'
  | 'trop-de-brosses'

/** Un refus de lecture, NOMMÉ : `message` est la phrase qu'on montre. */
export class ErreurFichierBrosses extends Error {
  constructor(
    readonly code: CodeErreurBrosses,
    message: string,
  ) {
    super(message)
  }
}

/** Ce nom de fichier est-il un fichier de brosses ? (le routage du dépôt, l'extension seule). */
export function estFichierBrosses(nom: string): boolean {
  const n = nom.toLowerCase()
  return n.endsWith(EXT_BROSSE) || n.endsWith(EXT_BROSSES)
}

/** Un nom de fichier sûr : les caractères interdits par les systèmes de fichiers deviennent des tirets. */
export function nomFichierBrosses(nom: string, plusieurs: boolean): string {
  const propre = nom.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-').trim() || 'brosse'
  return propre + (plusieurs ? EXT_BROSSES : EXT_BROSSE)
}

// ------------------------------------------------------------------ gzip

async function gzip(octets: Uint8Array): Promise<Uint8Array> {
  const flux = new Blob([octets as BlobPart]).stream().pipeThrough(new CompressionStream('gzip'))
  return new Uint8Array(await new Response(flux).arrayBuffer())
}

/** Décompresse en BORNANT la sortie : la lecture s'arrête à `DECOMPRESSE_MAX`. */
async function gunzipBorne(octets: Uint8Array): Promise<Uint8Array> {
  const morceaux: Uint8Array[] = []
  let total = 0
  try {
    const lecteur = new Blob([octets as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip')).getReader()
    for (;;) {
      const { done, value } = await lecteur.read()
      if (done) break
      total += value.length
      if (total > DECOMPRESSE_MAX) {
        await lecteur.cancel()
        throw new ErreurFichierBrosses('trop-gros', `Fichier de brosses refusé : il se décompresse au-delà de ${DECOMPRESSE_MAX / 1048576} Mo.`)
      }
      morceaux.push(value)
    }
  } catch (e) {
    if (e instanceof ErreurFichierBrosses) throw e
    throw new ErreurFichierBrosses('gzip', 'Ce n’est pas un fichier de brosses : la décompression a échoué.')
  }
  const out = new Uint8Array(total)
  let o = 0
  for (const m of morceaux) {
    out.set(m, o)
    o += m.length
  }
  return out
}

// ---------------------------------------------------------------- écriture

/** Écrit un fichier de brosses. Rend les octets GZIPPÉS, prêts à télécharger. */
export async function ecrireFichierBrosses(o: { brosses: BrosseDef[]; famille: string | null; build: string }): Promise<Uint8Array> {
  const manifeste = {
    format: 'encre-brosses',
    version: BROSSES_VERSION,
    app: 'Encre Infinie',
    build: o.build,
    date: new Date().toISOString(),
    famille: o.famille,
    brosses: o.brosses,
  }
  let json = JSON.stringify(manifeste)
  const enc = new TextEncoder()
  let corps = enc.encode(json)
  // Padding à 4 octets, DANS la longueur annoncée (le motif du `.encre`).
  const reste = corps.length % 4
  if (reste !== 0) {
    json += ' '.repeat(4 - reste)
    corps = enc.encode(json)
  }
  const buf = new Uint8Array(ENTETE + corps.length)
  for (let i = 0; i < 8; i++) buf[i] = BROSSES_MAGIE.charCodeAt(i)
  new DataView(buf.buffer).setUint32(8, corps.length, true)
  buf.set(corps, ENTETE)
  return gzip(buf)
}

// ----------------------------------------------------------------- lecture

/**
 * Lit un fichier de brosses. Rend les brosses BRUTES (à relire par l'importeur),
 * la famille annoncée et les avertissements ; JETTE `ErreurFichierBrosses` sur
 * tout ce qui empêche la lecture.
 */
export async function lireFichierBrosses(donnees: Uint8Array | ArrayBuffer): Promise<{
  version: number
  famille: string | null
  brosses: unknown[]
  avertissements: string[]
}> {
  const brut = donnees instanceof Uint8Array ? donnees : new Uint8Array(donnees)
  if (brut.length > FICHIER_MAX) {
    throw new ErreurFichierBrosses('trop-gros', `Fichier de brosses refusé : ${(brut.length / 1048576).toFixed(1)} Mo, au-delà de ${FICHIER_MAX / 1048576} Mo.`)
  }
  const buf = await gunzipBorne(brut)
  if (buf.length < ENTETE) {
    throw new ErreurFichierBrosses('tronque', 'Fichier de brosses tronqué : il ne contient même pas son en-tête.')
  }
  let magie = ''
  for (let i = 0; i < 8; i++) magie += String.fromCharCode(buf[i]!)
  if (magie === DOCUMENT_MAGIE) {
    throw new ErreurFichierBrosses('document', 'C’est un DOCUMENT .encre, pas un fichier de brosses — ouvrez-le depuis Partager → Document.')
  }
  if (magie !== BROSSES_MAGIE) {
    throw new ErreurFichierBrosses('magie', `Ce n’est pas un fichier de brosses (signature « ${magie} » au lieu de « ${BROSSES_MAGIE} »).`)
  }
  const lenJson = new DataView(buf.buffer, buf.byteOffset, buf.byteLength).getUint32(8, true)
  if (ENTETE + lenJson > buf.length) {
    throw new ErreurFichierBrosses('tronque', `Fichier de brosses tronqué : le manifeste annonce ${lenJson} octets, il n’en reste que ${buf.length - ENTETE}.`)
  }
  let m: Record<string, unknown>
  try {
    const v = JSON.parse(new TextDecoder().decode(buf.subarray(ENTETE, ENTETE + lenJson))) as unknown
    if (v === null || typeof v !== 'object' || Array.isArray(v)) throw new Error('pas un objet')
    m = v as Record<string, unknown>
  } catch {
    throw new ErreurFichierBrosses('json', 'Fichier de brosses illisible : le manifeste est corrompu.')
  }
  if (m.format !== 'encre-brosses') {
    throw new ErreurFichierBrosses('format', `Ce fichier annonce le format « ${citer(m.format)} », pas « encre-brosses ».`)
  }
  const version = typeof m.version === 'number' && Number.isInteger(m.version) ? m.version : 0
  if (version > BROSSES_VERSION) {
    throw new ErreurFichierBrosses('version', `Ce fichier de brosses a été écrit par une version plus récente (format v${version}, cette application lit jusqu’à v${BROSSES_VERSION}) — mettez l’application à jour.`)
  }
  if (version < 1) {
    throw new ErreurFichierBrosses('format', `Fichier de brosses sans version lisible (« ${citer(m.version)} »).`)
  }
  const avertissements: string[] = []
  const CONNUS = new Set(['format', 'version', 'app', 'build', 'date', 'famille', 'brosses'])
  /**
   * Les champs inconnus, NOMMÉS mais PLAFONNÉS (garde L2a-bis) : un avertissement
   * par clef, recopiée telle quelle, puis un `console.warn` chacun — un manifeste
   * de 2,3 Mo à un million de clefs gelait la page ~10 s, une clef de 30 Mo
   * partait entière en console. Les cinq premières sont citées, les autres comptées.
   *
   * LA MAIN RENDUE AVANT DE LES ÉNUMÉRER : sur ce manifeste, `JSON.parse` coûte
   * ~260 ms (inévitable) et `Object.keys` ~150 ms de plus (V8 retrie l'ordre
   * d'insertion d'un objet en mode dictionnaire). Dans la même tâche, le gel
   * s'additionne ; séparées, une frame passe entre les deux (mesuré : 455 → 280 ms).
   * Un saut de tâche (~1 ms) sur un fichier sain : c'est un dépôt, pas une frame.
   */
  await new Promise<void>((ok) => setTimeout(ok, 0))
  const inconnus: string[] = []
  let autres = 0
  for (const k of Object.keys(m)) {
    if (CONNUS.has(k)) continue
    if (inconnus.length < 5) inconnus.push(`« ${citer(k)} »`)
    else autres++
  }
  if (inconnus.length > 0) {
    avertissements.push(`champ(s) de manifeste inconnu(s), ignoré(s) : ${inconnus.join(', ')}${autres > 0 ? ` et ${autres} autre(s)` : ''}`)
  }
  if (!Array.isArray(m.brosses) || m.brosses.length === 0) {
    throw new ErreurFichierBrosses('vide', 'Ce fichier de brosses ne contient aucune brosse.')
  }
  if (m.brosses.length > BROSSES_PAR_FICHIER_MAX) {
    throw new ErreurFichierBrosses('trop-de-brosses', `Ce fichier porte ${m.brosses.length} brosses, au-delà de ${BROSSES_PAR_FICHIER_MAX}.`)
  }
  return {
    version,
    famille: typeof m.famille === 'string' ? m.famille : null,
    brosses: m.brosses as unknown[],
    avertissements,
  }
}
