import { Geometry, GlProgram, Shader, Texture, UniformGroup } from 'pixi.js'
import type { Camera } from './camera'

/**
 * VAGUE 8, TRANCHE 9 — LE GRAIN « TEXTURIZED ».
 * (docs/vague8-tranches.md, rangée 8.9 et §0-D ; mur n°1 de la vague.)
 *
 * ───────────────── LE FAIT DE CODE QUI DÉCIDE DE TOUT LE RESTE ──────────────
 *
 * **Notre encre n'a AUCUNE coordonnée de texture.** `scratchUv` du tessellateur
 * porte le commentaire d'origine « jamais écrit : que des zéros », et le shader
 * du champ chunké ne déclare ni attribut UV ni sampler : l'encre cuite est une
 * couleur par sommet, point.
 *
 * Ouvrir les UV, c'est les écrire sur le chemin CHAUD pour chaque sommet du
 * ruban, puis les porter jusque dans les tuiles raster, puis inventer un atlas
 * pour ne pas casser le batch qui tient 100 000 traits. C'est le mur n°1, et il
 * n'est pas dans cette vague.
 *
 * D'où le SEUL grain qui tombe dans notre architecture, et c'est celui que le
 * handbook appelle *Texturized* : « une texture FIXE DERRIÈRE le trait ». Fixe
 * dans l'espace — donc échantillonnable depuis la POSITION, que le shader a
 * déjà. Zéro UV, zéro atlas, zéro tampon.
 *
 * ─────────────────────── POURQUOI L'ESPACE MONDE, ET SON PRIX ───────────────
 *
 * Le prélèvement se fait en coordonnées MONDE, pas écran, parce que le monde
 * est la seule grandeur que la caméra ne change pas : le grain reste alors
 * COLLÉ au dessin. En espace écran il « nagerait » sous le trait à chaque pan,
 * ce qui est le défaut le plus visible qu'un grain puisse avoir.
 *
 * **Le prix, à dire franchement** : un grain de taille monde GRANDIT quand on
 * zoome, comme l'encre. Procreate, lui, régénère son grain à l'échelle de
 * l'écran — son grain garde la même finesse à tous les zooms, mais il ne
 * désigne alors plus le même endroit du dessin. Les deux sont défendables ;
 * c'est une question de gate, écrite au dossier.
 *
 * ───────────────────────────── LA TEXTURE, ET SA LOI ────────────────────────
 *
 * Elle est PROCÉDURALE — rien à télécharger, rien à licencier, et la formule
 * est ici plutôt que dans un binaire opaque : bruit de valeur sur réseau
 * PÉRIODIQUE, quatre octaves de périodes 4, 8, 16 et 32 cellules sur une
 * texture de 256 px, d'amplitudes 8/15, 4/15, 2/15 et 1/15.
 *
 * La périodicité du réseau est ce qui garantit l'absence de COUTURE : chaque
 * octave se referme exactement sur la largeur de la texture (toutes les
 * périodes divisent 256), donc le bord droit continue le bord gauche au texel
 * près. Ce n'est pas un réglage heureux, c'est une identité — et le banc la
 * vérifie de part et d'autre de la frontière au lieu de la croire.
 *
 * ──────────────── LE MÉLANGE SE FAIT EN SHADER, PARTOUT (correctif) ─────────
 *
 * La première version de cette tranche cuisait la couleur DANS des texels : une
 * texture 256×256 par (encre, papier, intensité), fabriquée sur un canvas DOM.
 * La relecture adverse l'a tuée, et elle avait raison sur les deux points :
 *
 * - **le coût tombait dans le chemin chaud** — 1,2 à 3,5 ms de canvas + 256 Ko
 *   d'upload sur un `pointerdown`, et de nouveau dans le ticker dès que la
 *   dynamique de couleur repeignait le ruban. Pire, cette dynamique tire une
 *   couleur par trait quantifiée sur 32 niveaux, soit exactement la taille du
 *   cache : un seul trait pouvait le remplir et faire basculer les suivants en
 *   éviction-reconstruction PERMANENTE ;
 * - **des textures encore RÉFÉRENCÉES étaient détruites** — un changement de
 *   fond jetait toutes les variantes peintes, y compris celles portées par des
 *   meshes vivants (verrou d'épaisseur, sélection en déplacement), qui
 *   restaient avec une texture morte.
 *
 * Les deux défauts avaient la même racine : le pipe `MeshSimple` standard sait
 * multiplier une texture par une teinte, pas calculer un `mix` vers un papier.
 * On lui écrit donc SON shader, jumeau de celui des chunks — même formule, même
 * bruit, même repère monde. Ce qui coûtait un canvas et un upload coûte
 * désormais trois uniformes, et la taille du motif comme la couleur du papier
 * deviennent vivantes sans recuire quoi que ce soit.
 */

/** Côté de la texture, en texels. Toutes les périodes d'octave le divisent. */
const COTE = 256
/** Périodes du réseau, en CELLULES ; amplitudes relatives associées. */
const OCTAVES: ReadonlyArray<readonly [number, number]> = [
  [4, 8],
  [8, 4],
  [16, 2],
  [32, 1],
]

/**
 * Bornes EXPORTÉES : les réglages se lisent au modèle, jamais sur les attributs
 * d'un `<input>` (motif `GUIDES_BORNES` / `TEXTE_BORNES`).
 *
 * La TAILLE seulement. L'INTENSITÉ n'est pas ici et ne doit pas y revenir : sa
 * vérité est `GRAIN_DEF` (`tools.ts`), qui pilote réellement le curseur. Une
 * copie a existé une semaine, sans un seul consommateur, et pourtant publiée au
 * banc — un chiffre que personne n'applique est un piège pour la revue
 * suivante, qui le croira normatif (leçon n°66 par son autre bout : deux
 * vérités pour une grandeur, dont une morte).
 */
export const GRAIN_BORNES = {
  /** Taille du motif, en px MONDE. */
  echelle: { min: 8, max: 512 },
} as const

/**
 * Hachage entier déterministe d'une cellule du réseau. Un `Math.random()`
 * donnerait une texture différente à chaque ouverture — donc un dessin qui
 * change d'aspect au rechargement, ce qu'aucun utilisateur ne pardonne.
 */
function hache(x: number, y: number, octave: number): number {
  let h = (x * 374761393 + y * 668265263 + octave * 2147483647) | 0
  h = (h ^ (h >>> 13)) | 0
  h = Math.imul(h, 1274126177) | 0
  h = (h ^ (h >>> 16)) >>> 0
  return h / 4294967295
}

/** Interpolation en S (3t² − 2t³) : une interpolation linéaire laisserait des
 * arêtes visibles sur les frontières de cellule, ce qui se lirait comme une
 * grille et non comme un grain. */
const doux = (t: number): number => t * t * (3 - 2 * t)

function valeur(x: number, y: number, periode: number, octave: number): number {
  const cx = Math.floor(x)
  const cy = Math.floor(y)
  const fx = x - cx
  const fy = y - cy
  // Le MODULO est le cœur de l'absence de couture : la cellule qui suit la
  // dernière EST la première, donc le motif se referme sur lui-même.
  const x0 = ((cx % periode) + periode) % periode
  const y0 = ((cy % periode) + periode) % periode
  const x1 = (x0 + 1) % periode
  const y1 = (y0 + 1) % periode
  const a = hache(x0, y0, octave)
  const b = hache(x1, y0, octave)
  const c = hache(x0, y1, octave)
  const d = hache(x1, y1, octave)
  const u = doux(fx)
  const v = doux(fy)
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v
}

/**
 * Le bruit, en niveaux 8 bits, calculé UNE fois — un second générateur donnerait
 * deux matières qui ne se ressemblent pas selon le chemin de rendu (n°66).
 *
 * Le tampon est alloué d'emblée et se remplit LIGNE PAR LIGNE : c'est ce qui
 * permet de le construire en tranches budgétées (`prechaufferGrain`) au lieu de
 * payer ses 16,7 ms d'un bloc. `bruitLigne` est le curseur — `COTE` = fini.
 */
const bruit = new Uint8Array(COTE * COTE)
let bruitLigne = 0
/** Somme des amplitudes, calculée une fois : elle normalise chaque échantillon. */
const AMPLITUDE_TOTALE = OCTAVES.reduce((s, [, amp]) => s + amp, 0)

/** UNE ligne de bruit. 0,018 ms mesurée — c'est la granularité, donc aussi le
 * dépassement maximal d'une tranche budgétée. */
function bruitUneLigne(j: number): void {
  for (let i = 0; i < COTE; i++) {
    let v = 0
    for (let o = 0; o < OCTAVES.length; o++) {
      const [periode, amp] = OCTAVES[o]!
      // Coordonnée en CELLULES du réseau de cette octave.
      v += valeur((i / COTE) * periode, (j / COTE) * periode, periode, o) * amp
    }
    bruit[j * COTE + i] = Math.round((v / AMPLITUDE_TOTALE) * 255)
  }
}

/** Le bruit ENTIER, tout de suite : le REPLI synchrone de `prechaufferGrain`.
 * Ne paie que ce qui reste à faire — appelé après un préchauffage complet, il
 * ne coûte rien. */
function bruitBrut(): Uint8Array {
  while (bruitLigne < COTE) bruitUneLigne(bruitLigne++)
  return bruit
}

/**
 * Fabrique une texture depuis une fonction alpha. RVB BLANC : cf. le
 * commentaire de `grainTexture`.
 *
 * SUR UN CANVAS, et pas sur un `Uint8Array` — c'est une correction, pas un
 * goût. La première version passait le tampon brut à `TextureSource` : le
 * shader de chunk, qui lie la source à la main, l'échantillonnait
 * correctement, mais le pipe `Mesh` standard de Pixi n'en tirait RIEN. Le
 * ruban vif était donc parfaitement invisible dès qu'il était grainé —
 * géométrie juste, UV justes, teinte juste, zéro pixel (mesuré : les UV
 * forcées au centre de la texture ne changeaient rien, ce qui a écarté les UV
 * et désigné la source).
 *
 * `textureFor` de `main.ts` fabriquait ses couleurs unies par canvas, et ce
 * chemin-là était éprouvé dans les trois pipes. On l'emprunte — pour UNE
 * texture ici, pas une par couleur (c'est ce « une par couleur » qui a épuisé
 * les IOSurfaces de Chrome sur macOS, constat A30).
 */
function texturiser(alpha: (n: number) => number, label: string): Texture {
  const src = bruitBrut()
  const cv = document.createElement('canvas')
  cv.width = COTE
  cv.height = COTE
  const ctx = cv.getContext('2d')!
  const img = ctx.createImageData(COTE, COTE)
  for (let k = 0; k < src.length; k++) {
    img.data[k * 4] = 255
    img.data[k * 4 + 1] = 255
    img.data[k * 4 + 2] = 255
    img.data[k * 4 + 3] = alpha(src[k]!)
  }
  ctx.putImageData(img, 0, 0)
  const t = Texture.from(cv)
  // `repeat` : le prélèvement se fait en coordonnées MONDE, donc sur des
  // valeurs sans borne. Sans répétition, tout le dessin au-delà d'une tuile
  // prendrait le texel du bord, étiré à l'infini.
  t.source.style.addressMode = 'repeat'
  // Pas de mipmap : le grain est échantillonné à une échelle qui change en
  // continu avec le zoom, et une chaîne de mip le ferait fondre en gris uni au
  // dézoom au lieu de disparaître dans le sous-pixel.
  t.source.autoGenerateMipmaps = false
  t.source.label = label
  return t
}

function composantes(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  const v = m ? parseInt(m[1]!, 16) : 0
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255]
}

let texture: Texture | null = null

/**
 * La texture de grain, fabriquée à la PREMIÈRE demande.
 *
 * Paresseuse pour la même raison que les fontes : quelqu'un qui ne met jamais
 * de grain ne doit pas payer 256 Ko de tampon ni la boucle qui le remplit, et
 * la règle n°1 du projet est que rien ne retarde le premier trait.
 *
 * RVB BLANC, ALPHA modulé — et ce choix n'est pas cosmétique : il rend la même
 * texture utilisable par le shader de chunk (qui multiplie une couleur
 * prémultipliée par un scalaire) ET par le chemin `MeshSimple` (qui multiplie
 * la texture par une teinte). Une texture grise, elle, aurait donné deux
 * formules différentes pour un seul aspect.
 */
export function grainTexture(): Texture {
  if (texture !== null) return texture
  texture = texturiser((n) => n, 'grain')
  return texture
}

/**
 * PRÉCHAUFFAGE — le bruit hors du chemin de finalisation d'un trait.
 *
 * « Paresseuse » ci-dessus voulait dire : payée à la PREMIÈRE demande. Or le
 * shader de chunk déclare le sampler, si bien que la première demande tombe à la
 * naissance du premier chunk, c'est-à-dire à la FINALISATION DU PREMIER TRAIT —
 * y compris sur un document qui n'aura jamais une once de grain. 16,7 ms
 * mesurées pour le bruit, 3,0 ms pour la mise en RGBA : le pire endroit du
 * projet pour les dépenser.
 *
 * On les déplace donc dans le TEMPS MORT, en tranches budgétées — le motif des
 * recuissons de coulisse, appliqué au CPU pur : `requestIdleCallback` quand le
 * navigateur le connaît (Safari, non), `setTimeout` en repli, et dans les deux
 * cas une deadline de 4 ms relue entre chaque ligne. Le dépassement maximal
 * d'une tranche est donc UNE ligne, soit 0,018 ms.
 *
 * `grainTexture()` garde son chemin synchrone en REPLI et reste correct : si un
 * chunk naît avant la fin du préchauffage, il paie ce qui RESTE (jamais plus),
 * et le préchauffage suivant n'a plus rien à faire. Le pire cas résiduel est
 * donc « premier trait finalisé pendant la toute première tranche » : ~13 ms de
 * bruit restant + 3,0 ms de RGBA. Sur un boot normal, le préchauffage est fini
 * bien avant que la main ait posé un trait.
 */
export function prechaufferGrain(apres?: () => void): void {
  if (texture !== null) {
    apres?.()
    return
  }
  const planifier = (f: () => void): void => {
    // `requestIdleCallback` n'existe pas partout (Safari) : repli sur un
    // `setTimeout` de 0, qui cède quand même la main entre deux tranches.
    //
    // `timeout: 500` n'est pas décoratif : sans lui, un onglet occupé n'a
    // jamais de temps mort à donner et le préchauffage n'arrive JAMAIS — le
    // premier trait repaierait alors les 16,7 ms qu'on est en train de
    // déplacer. Le délai force la tranche à passer, temps mort ou pas.
    if (typeof requestIdleCallback === 'function') requestIdleCallback(() => f(), { timeout: 500 })
    else setTimeout(f, 0)
  }
  const tranche = (): void => {
    // Un chunk (ou un mesh grainé) est arrivé avant nous et a tout payé par le
    // repli synchrone : il n'y a plus rien à préchauffer.
    if (texture !== null) {
      apres?.()
      return
    }
    const fin = performance.now() + 4
    while (bruitLigne < COTE && performance.now() < fin) bruitUneLigne(bruitLigne++)
    if (bruitLigne < COTE) {
      planifier(tranche)
      return
    }
    // Le bruit est prêt : la texture elle-même (boucle RGBA + upload) tient en
    // une tranche, et la découper obligerait à garder un canvas à demi rempli
    // en état visible — un coût de complexité sans rapport avec les 3 ms.
    grainTexture()
    // `apres` : ce que l'appelant veut voir construit AVANT le premier geste
    // grainé, et surtout pas pendant (le shader du ruban vif). Appelé dans le
    // temps mort, comme tout le reste de cette fonction.
    apres?.()
  }
  planifier(tranche)
}

// ──────────────── le mélange en SHADER pour les chemins MeshSimple ───────────

/**
 * LES UNIFORMES DE FRAME, partagés par les DEUX programmes (chunks et meshes).
 *
 * Une écriture par frame sert tout le monde : c'est ce qui rend la taille du
 * motif et la couleur du papier VIVANTES partout, sans recuire une tuile ni
 * refabriquer une texture. Le groupe est passé PAR RÉFÉRENCE aux deux shaders ;
 * Pixi mémorise sa fonction de synchronisation par couple (signature de groupe,
 * programme) — `GlUniformGroupSystem._uniformGroupSyncHash[group._signature]
 * [program._key]` — donc un groupe partagé entre deux programmes se lie
 * proprement, chacun avec ses propres emplacements (leçon n°8 : lu au source).
 *
 * Il n'est PAS `isStatic` : il se ré-uploade à chaque liaison, donc aucun
 * appelant ne peut oublier de le marquer sale.
 */
export const grainFrame = new UniformGroup({
  uGrainEchelle: { value: 1 / 64, type: 'f32' },
  uGrainPapier: { value: new Float32Array([1, 1, 1]), type: 'vec3<f32>' },
})

/**
 * Réglages de GRAIN de la frame : la taille du motif et la couleur du papier.
 * Une écriture par frame pour tout le moteur.
 *
 * `echelle` est en motifs par px MONDE : `1 / taille`, calculé par l'appelant
 * qui connaît le réglage en px.
 */
export function setGrainFrame(echelle: number, papier: Float32Array): void {
  const u = grainFrame.uniforms as { uGrainEchelle: number; uGrainPapier: Float32Array }
  u.uGrainEchelle = echelle
  u.uGrainPapier = papier
}

// Contrat GL du pipe Mesh de Pixi v8, le MÊME que celui des chunks : uniformes
// simples synchronises par nom depuis les bind groups 100 (globaux) et 101
// (locaux). On declare de ce dernier `uTransformMatrix` ET `uColor` : le pipe
// standard multiplie par uColor (teinte x alpha du mesh) et par
// uWorldColorAlpha (chaine de parents), et un shader qui les oublierait
// rendrait un mesh grain insensible a l'opacite de son conteneur.
const MESH_VERTEX_SRC = /* glsl */ `#version 300 es
  precision highp float;
  in vec2 aPosition;

  uniform mat3 uProjectionMatrix;
  uniform mat3 uWorldTransformMatrix;
  uniform vec4 uWorldColorAlpha;
  uniform mat3 uTransformMatrix;
  uniform vec4 uColor;
  // LOCAL → MONDE de CE mesh. Le vec3 des chunks (origine + 1/échelle) en est
  // le cas particulier ; ici il faut la mat3 complète, parce que le ruban VIF a
  // ses sommets en px ÉCRAN et que son passage au monde tourne avec le canevas.
  uniform mat3 uVersMonde;
  uniform float uGrainEchelle;
  // PROFONDEUR de ce mesh, dans la convention EXACTE des chunks
  // (Chunk.depthFor(order)), ou 0 pour « devant tout ».
  //
  // ATTENTION : commentaires en // ici, jamais de bloc — cette source vit dans
  // un template literal, et un backtick (autour d'un nom de symbole, par
  // réflexe) le refermerait au milieu du GLSL.
  //
  // 0 est la valeur historique — elle était écrite en dur ici — donc tout mesh
  // qui ne la règle pas exécute la même chose qu'avant : le ruban VIF (chemin
  // chaud) et les traits verrouillés n'ont rien à connaître de cet uniforme.
  //
  // Ce qui la règle, c'est l'APERÇU DE DÉCOUPE : il sort son trait du champ de
  // chunks, donc du depth buffer où la gomme PIXEL creuse son trou — et l'encre
  // effacée réapparaissait entière dès qu'un lasso coupait le trait (« spectre »
  // signalé par Reda le 2026-08-02 ; mesuré 5,7 % → 11,4 % d'encre au rendu).
  // Le depth buffer étant PARTAGÉ entre le champ et les meshes d'un calque
  // (layers.ts), écrire cette profondeur suffit à lui rendre son trou.
  uniform float uDepth;
  // MASQUE : 0 = ce mesh ne rend AUCUNE couleur, il ne pose que sa profondeur.
  // C'est la bande de GOMME PIXEL pendant qu'on la DÉPLACE : le champ, lui,
  // obtient le même résultat en cuisant une couleur de sommet nulle (aColor = 0
  // pour une bande, chunks.ts) — ce qu'un mesh individuel ne peut pas faire, sa
  // couleur venant d'un uniforme.
  //
  // Pourquoi pas simplement alpha 0 sur le mesh : Pixi SAUTE le mesh entier
  // (MeshPipe.execute sort sur isRenderable, qui exige groupAlpha superieur a
  // zero — lu au source, pas suppose), donc ni couleur NI profondeur. Le seul
  // endroit qui peut annuler la couleur en gardant le fragment est ici.
  //
  // Le neutre est un COURT-CIRCUIT et pas un facteur a 1 (leçon n°76) : a 1 la
  // ligne executee est EXACTEMENT celle d'avant, sans une multiplication de
  // plus, donc rien a prouver au bit pour les 100 % des meshes qui rendent leur
  // couleur.
  uniform float uMasque;

  out vec4 vColor;
  // highp DES DEUX CÔTÉS (le fragment est en mediump) : une coordonnée monde
  // dépasse 65 504 dès qu'on s'éloigne de l'origine flottante, et un fp16 y
  // écraserait le motif en bandes.
  out highp vec2 vMonde;

  void main() {
    mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
    gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, uDepth, 1.0);
    vColor = uMasque > 0.5 ? uColor * uWorldColorAlpha : vec4(0.0);
    vMonde = (uVersMonde * vec3(aPosition, 1.0)).xy * uGrainEchelle;
  }
`

const MESH_FRAGMENT_SRC = /* glsl */ `#version 300 es
  precision mediump float;
  in vec4 vColor;
  in highp vec2 vMonde;
  uniform sampler2D uGrainTex;
  uniform vec3 uGrainPapier;
  // Intensite et couleur d'encre par UNIFORME : un mesh individuel et le ruban
  // vif ont chacun UNE brosse, donc UNE intensite et UNE couleur. C'est la seule
  // difference avec le shader de chunk (et celui des lots de tuile, depuis A31),
  // dont l'intensite est par sommet parce qu'un chunk mele les brosses.
  uniform float uGrain;
  uniform vec3 uEncre;
  out vec4 finalColor;

  void main() {
    /**
     * LA MEME FORMULE QUE LE CHUNK, mot pour mot (commentaire jumeau, leçon
     * n°66) : la couleur va vers le PAPIER la ou le grain mord, l'alpha reste
     * plein. Moduler l'alpha d'un ruban qui se recouvre lui-meme ne peut pas
     * tenir — chaque fragment recompose vers l'opaque et le grain visible
     * finirait par dependre du nombre de recouvrements, donc de la geometrie
     * (mesure : alpha moyen 230 la ou la formule en predisait 127).
     *
     * PAS de branche neutre ici, et ce n'est pas un oubli de la leçon n°76 :
     * elle est INUTILE. Sans grain, uGrain vaut 0, donc f = mix(1.0, g, 0.0)
     * = 1.0 EXACTEMENT, donc mix(uGrainPapier, uEncre, f) = uEncre — la couleur
     * demandée, à l'identique, sans que la texture de grain n'entre en jeu.
     *
     * CE COMMENTAIRE DISAIT AUTRE CHOSE, et c'était devenu faux : « un mesh
     * sans grain ne porte pas ce shader du tout ». L'APERÇU DE DÉCOUPE le porte
     * désormais toujours, pour sa PROFONDEUR (uDepth). L'appelant qui
     * court-circuitait sur grain superieur a zero renvoyait alors le mesh vers
     * sa texture — que Pixi ne lie JAMAIS quand un shader maison est pose — et
     * uEncre restait a (0,0,0) : un aplat NOIR sur toute brosse standard. La
     * regle qui reste vraie : l'apparence d'un mesh se decide sur « porte-t-il
     * ce shader ? », jamais sur « est-il graine ? ».
     *
     * (Aucun BACKTICK dans ce commentaire : il vit DANS un template literal,
     * et seul U+0060 y ferme la chaine — leçon n°86. Ce bloc disait « accent
     * grave », ce qui est faux et coûteux : un « à » ne ferme rien, alors que
     * le réflexe d'encadrer un nom de symbole, lui, casse le GLSL. J'ai rejoué
     * la leçon deux fois dans la même session en écrivant des backticks ici,
     * pendant que le commentaire du VERTEX énonçait, lui, la règle juste. Deux
     * formulations de la même leçon dans un même fichier, dont une imprécise :
     * c'est le motif qui fabrique la récidive. Dite en « backtick », la règle
     * se vérifie mécaniquement — grep U+0060 — au lieu de se lire.)
     */
    float g = texture(uGrainTex, vMonde).a;
    float f = mix(1.0, g, uGrain);
    finalColor = vec4(mix(uGrainPapier, uEncre, f), 1.0) * vColor;
  }
`

/**
 * LA GÉOMÉTRIE DE CE PROGRAMME — `aPosition` et des indices, RIEN d'autre (A75).
 *
 * Le vertex ci-dessus ne lit qu'`aPosition`. Un `MeshSimple`, lui, porte
 * TOUJOURS `aUV` : `MeshGeometry` la crée d'office (chez nous, que des zéros —
 * cf. `scratchUv`). Pixi le relève à la CRÉATION de chaque VAO géométrie ×
 * programme (`GlGeometrySystem.initGeometryVao` → `ensureAttributes`, lu au
 * source de Pixi 8.19, pas supposé) : UN avertissement par mesh neuf sous ce
 * shader. Or ces meshes se refont souvent — un trait grainé sous verrou
 * d'épaisseur à CHAQUE cran de molette, un trait sous loupe à chaque pas de sa
 * grille — et Pixi se TAIT après 500 : la console de Reda en était pleine
 * (499, document de 111 traits), donc muette pour tout le reste. Mesuré au
 * diagnostic A75 : 111 traits « Stylo bille » sous verrou rendaient 112
 * avertissements au tracé puis 20 à 54 par cran de molette, et ~65 Ko de zéros
 * alloués par cran — envoyés au GPU avec le reste (`updateBuffers` charge TOUS
 * les tampons d'une géométrie, lu au source), et que personne ne lit.
 *
 * `positions` et `indices` y sont lisibles comme sur une `MeshGeometry` : les
 * lecteurs de la géométrie d'un trait (`__encre.reancrage`, les bancs de loupe,
 * `MeshPipe.addRenderable` de Pixi) n'ont pas à savoir laquelle ils tiennent.
 * `uvs` n'y est PAS, et c'est le contrat : rien ne lit les UV d'un mesh sous ce
 * shader. Chaque tableau devient un `Buffer` comme dans `MeshGeometry` (même
 * cible GL, même indication `DYNAMIC_DRAW` — lu au source).
 *
 * ⚠️ LE RUBAN VIF N'EN PORTE PAS, et ce n'est pas un oubli. Il ALTERNE entre le
 * pipe standard (qui lit `aUV`) et ce shader ; lui échanger sa géométrie au
 * posé a été écrit, et `banc:brosses` l'a fait PLANTER (« reading 'buffer' ») :
 * quand la structure du groupe change dans la même frame (son `visible` passe à
 * vrai à chaque posé), Pixi SAUTE `validateRenderable` et `MeshPipe` relit un
 * `batched` PÉRIMÉ (relevé à la sonde : `true` sous le shader de grain, après
 * un tap lisse de 30 sommets) — le lot reçoit alors cette géométrie et lui
 * demande `getBuffer('aUV')`. Il garde donc sa `MeshGeometry`, et son unique
 * avertissement : UN par paire géométrie × programme, donc au premier trait
 * grainé de la session (et, lu au source sans être mesuré, après un ramassage
 * du VAO par le GC de Pixi, ~1 min sans tracer) — jamais par frame ni par
 * trait. (Le même drapeau périmé rendait BLANCHES les frames d'un trait grainé
 * qui suivait un tap lisse — A76 : le ruban vif est désormais HORS LOT
 * (`batchMode = 'no-batch'`, `main.ts`), son drapeau ne peut plus être périmé.
 * Un échange au posé vers une `GeometrieMaison` (jamais en lot) y est donc sûr ;
 * mais `batchMode` vit sur l'INSTANCE : toute `MeshGeometry` NEUVE posée sur le
 * ruban doit porter `'no-batch'`, sinon la classe se rouvre. L'échange n'est pas
 * fait : c'est la dette A75-vif, une tranche à part.)
 */
export class GeometrieMaison extends Geometry {
  constructor(positions: Float32Array, indices: Uint32Array) {
    super({
      attributes: { aPosition: { buffer: positions, format: 'float32x2', stride: 2 * 4, offset: 0 } },
      indexBuffer: indices,
    })
  }
  get positions(): Float32Array {
    return this.getBuffer('aPosition').data as Float32Array
  }
  get indices(): Uint32Array {
    return this.indexBuffer.data as Uint32Array
  }
}

/**
 * UN Shader PAR MESH GRAINÉ — même architecture que les chunks, et pour la même
 * raison : le programme GL compilé et le groupe de frame sont partagés par
 * RÉFÉRENCE, seul le petit groupe du mesh (repère, intensité, encre) lui est
 * propre, et Pixi ne lie les uniformes que par le shader du mesh.
 *
 * Pourquoi pas UN shader partagé écrit dans `onRender` : `RenderGroup.runOnRender`
 * exécute TOUS les `onRender` du groupe en boucle AVANT la moindre instruction
 * (`RenderGroupSystem._updateRenderGroups`) — le dernier mesh écraserait les
 * uniformes de tous les autres. Vérifié au source, pas supposé.
 *
 * La fonction de synchronisation étant mémorisée par PROGRAMME et générée
 * depuis le premier shader lié, tous les shaders de mesh doivent déclarer les
 * mêmes ressources dans le MÊME ordre : d'où un seul site de construction.
 *
 * ⚠️ Le `BindGroup` pose un écouteur `change` sur la texture de grain et sur son
 * style, deux ressources PARTAGÉES : un shader de mesh se DÉTRUIT avec son mesh
 * (`detruireMeshGrain` dans main.ts), sinon chaque mesh monté puis démonté en
 * laisse deux de plus, à vie. (Les lots de tuile ne portent plus ce shader depuis
 * A31 : le leur est unique et partagé, `tiles.ts`.)
 */
let meshProgram: GlProgram | null = null

export function grainMeshShader(): Shader {
  meshProgram ??= GlProgram.from({ vertex: MESH_VERTEX_SRC, fragment: MESH_FRAGMENT_SRC })
  const tex = grainTexture()
  return new Shader({
    glProgram: meshProgram,
    resources: {
      grainFrame,
      grainMesh: {
        uVersMonde: { value: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]), type: 'mat3x3<f32>' },
        uGrain: { value: 0, type: 'f32' },
        /**
         * (0,0,0) NE DOIT JAMAIS ATTEINDRE L'ÉCRAN — et c'est délibérément une
         * valeur ABSURDE, pas une valeur plausible.
         *
         * Tout mesh qui porte ce shader reçoit son encre à la construction :
         * `meshFromGeo` (main.ts, via `appliquerEncreMesh`, trois lignes plus
         * bas — impossible à dissocier par accident). (`tiles.ts` en était le
         * second site jusqu'au constat A31 : ses lots portent désormais leur
         * couleur par sommet.)
         *
         * Le jour où un nouveau site l'oublie, le rendu sort NOIR : personne
         * ne confond ça avec « correct ». Une valeur de repli plausible (du
         * blanc, l'encre courante) rendrait le même oubli invisible — « une
         * couleur un peu à côté ». C'est exactement ce qui est arrivé le
         * 2026-08-02 : l'aperçu de découpe sortait assombri de 40 % et quatre
         * bancs successifs l'ont déclaré vert. Cette valeur absurde est ce qui
         * rend l'invariant FALSIFIABLE ; ne pas la « sécuriser ».
         */
        uEncre: { value: new Float32Array([0, 0, 0]), type: 'vec3<f32>' },
        /** Cf. le vertex : 0 = « devant tout », la valeur historique. */
        uDepth: { value: 0, type: 'f32' },
        /** Cf. le vertex : 1 = ce mesh rend sa couleur, la valeur historique. */
        uMasque: { value: 1, type: 'f32' },
      },
      uGrainTex: tex.source,
      uGrainTexSampler: tex.source.style,
    },
  })
}

/** Sonde (`__encre.sondeGrain`) : écritures de grain reçues par un shader qui
 * n'a NI le groupe du grain NI celui du dégradé — zéro attendu ; un compte non
 * nul est un site qui prend un mesh pour un autre (garde G1a-1). */
export const sondeGrain = { sansGroupe: 0 }

/**
 * Le groupe propre au mesh, typé une fois pour les écrivains ci-dessous — ou
 * `null` si CE shader ne le porte pas (garde G1a-1) : un mesh individuel peut
 * porter un autre shader maison (le DÉGRADÉ, `degrade/maillage.ts`), et un site
 * qui l'aurait pris pour un mesh grainé jetait une TypeError — dans le rite
 * d'origine flottante, un document à moitié rebasé. Les écrivains ne font alors
 * RIEN : la grandeur qu'ils écrivent (repère du grain, profondeur, encre) n'existe
 * pas dans ce shader, son propre écrivain la tient.
 */
function uniformesMesh(sh: Shader): {
  uVersMonde: Float32Array
  uGrain: number
  uEncre: Float32Array
  uDepth: number
  uMasque: number
} | null {
  const g = sh.resources.grainMesh as UniformGroup | undefined
  if (g === undefined) {
    // Le dégradé est le SEUL shader maison sans ce groupe qu'on attend ici ; tout
    // autre est un écrivain qui s'est trompé de mesh — COMPTÉ, jamais muet.
    if (sh.resources.degrade === undefined) sondeGrain.sansGroupe++
    return null
  }
  return g.uniforms as {
    uVersMonde: Float32Array
    uGrain: number
    uEncre: Float32Array
    uDepth: number
    uMasque: number
  }
}

/**
 * Pose la PROFONDEUR d'un mesh individuel, dans la convention des chunks.
 *
 * Deux appelants dans `main.ts` : `meshFromGeo`, pour tout mesh qui sort un
 * trait du champ en gardant sa profondeur (aperçu de découpe, trait glissé ou
 * sous loupe, bande de gomme glissée — le depth buffer où vit le trou de la gomme
 * pixel, et depuis A69 la place du trait dans le flux) ; et `replacerApresOrdre`,
 * quand l'`order` de ce trait change pendant qu'il vit sur son mesh. Un mesh
 * créé sans profondeur garde 0 (« devant tout »).
 */
export function grainMeshDepth(sh: Shader, d: number): void {
  const u = uniformesMesh(sh)
  if (u !== null) u.uDepth = d
}

/**
 * Ce mesh ne rendra AUCUNE couleur — seulement sa profondeur.
 *
 * Le seul appelant est la bande de GOMME PIXEL en cours de déplacement : elle
 * doit emporter son trou avec elle, or le trou est une PROFONDEUR (l'encre
 * reste intacte dessous) et rien de plus. Cuite au champ, la même bande porte
 * une couleur de sommet nulle ; sortie du champ le temps du geste, elle n'a
 * plus que cet uniforme pour dire la même chose.
 */
export function grainMeshSansCouleur(sh: Shader): void {
  const u = uniformesMesh(sh)
  if (u !== null) u.uMasque = 0
}

/**
 * LOCAL → MONDE quand la transformation est une homothétie plus une translation
 * — le cas du mesh individuel (`origine + position / drawZoom`). Écriture EN
 * PLACE : le groupe tient cette instance et se ré-uploade à chaque liaison.
 */
export function grainMeshRepereEchelle(sh: Shader, k: number, ox: number, oy: number): void {
  const u = uniformesMesh(sh)
  if (u === null) return
  const m = u.uVersMonde
  m[0] = k
  m[1] = 0
  m[3] = 0
  m[4] = k
  m[6] = ox
  m[7] = oy
}

/** LOCAL → MONDE dans le cas général — le ruban VIF, dont les sommets sont en
 * px ÉCRAN : sa matrice est celle de `grainMatrice`, et elle tourne avec le
 * canevas. Réécrite à chaque frame par l'appelant, donc jamais périmée. */
export function grainMeshRepereMatrice(sh: Shader, src: Float32Array): void {
  uniformesMesh(sh)?.uVersMonde.set(src)
}

/**
 * L'ENCRE et l'INTENSITÉ d'un mesh grainé — LA porte unique.
 *
 * Elle existe parce que « la couleur d'un mesh grainé change » a deux
 * appelants : la création (`meshFromGeo`) et la repeinte de sélection
 * (`repaintStroke`). Écrite en deux endroits, elle s'était déjà perdue une fois
 * dans le second : sélectionner un trait grainé lui faisait PERDRE son grain
 * (relevé par la garde — la leçon n°66, encore).
 */
export function grainMeshEncre(sh: Shader, hex: string, intensite: number): void {
  const u = uniformesMesh(sh)
  if (u === null) return
  const [r, g, b] = composantes(hex)
  u.uEncre[0] = r / 255
  u.uEncre[1] = g / 255
  u.uEncre[2] = b / 255
  u.uGrain = intensite
}

/**
 * ÉCRAN → MONDE, sous forme des six coefficients d'une affine.
 *
 * C'est l'inverse EXACT de `worldToScreenX/Y` (`camera.ts`), calculé ICI une
 * fois par frame plutôt que dérivé une seconde fois ailleurs — un second calcul
 * de la même transformation est exactement le motif que la leçon n°66 punit.
 *
 * UN SEUL consommateur : le RUBAN VIF, dont les sommets sont en px ÉCRAN et
 * dont les UV se calculent au CPU au moment du tracé. Le champ chunké, lui, ne
 * passe plus par l'écran du tout : chaque chunk porte son affine locale → monde
 * (`uGrainMonde`), qui est une constante de sa géométrie. Une position monde
 * reconstruite depuis le repère de la PASSE ne vaut que pour la passe de
 * l'écran — elle mentait dans toute extraction à cadre translaté et dans
 * l'export PNG.
 *
 * Rendu en `mat3` colonne-majeur, la disposition que Pixi passe aux uniformes.
 */
export function grainMatrice(cam: Camera, sortie: Float32Array): Float32Array {
  const c = cam.cosA / cam.zoom
  const s = cam.sinA / cam.zoom
  // wx = cam.x + ((px − viewW/2)·cosA + (py − viewH/2)·sinA) / zoom
  // wy = cam.y + ((py − viewH/2)·cosA − (px − viewW/2)·sinA) / zoom
  const hx = cam.viewW / 2
  const hy = cam.viewH / 2
  sortie[0] = c
  sortie[1] = -s
  sortie[2] = 0
  sortie[3] = s
  sortie[4] = c
  sortie[5] = 0
  sortie[6] = cam.x - (hx * c + hy * s)
  sortie[7] = cam.y - (hy * c - hx * s)
  sortie[8] = 1
  return sortie
}

/** Lecture d'état pour le banc — une VUE, jamais un second état. */
export function grainLecture(): { cote: number; octaves: number; construite: boolean } {
  return { cote: COTE, octaves: OCTAVES.length, construite: texture !== null }
}

/**
 * AUTO-TEST DE COUTURE, dans le code plutôt qu'au banc de pixels : la colonne
 * 0 doit continuer la colonne 255, et la ligne 0 la ligne 255. C'est une
 * propriété du GÉNÉRATEUR, elle se prouve donc sur ses valeurs — un banc de
 * rendu y ajouterait le filtrage bilinéaire et l'échelle, deux façons de rater
 * un vrai défaut ou d'en inventer un.
 *
 * Rend l'écart MAXIMAL entre le texel de bord et ce que la continuation
 * périodique y prédit, en niveaux 8 bits.
 */
export function grainCoutureSelfTest(): { ecartMaxX: number; ecartMaxY: number } {
  let total = 0
  for (const [, amp] of OCTAVES) total += amp
  const echantillon = (i: number, j: number): number => {
    let v = 0
    for (let o = 0; o < OCTAVES.length; o++) {
      const [periode, amp] = OCTAVES[o]!
      v += valeur((i / COTE) * periode, (j / COTE) * periode, periode, o) * amp
    }
    return (v / total) * 255
  }
  let ex = 0
  let ey = 0
  for (let k = 0; k < COTE; k++) {
    // Le texel « juste après » le dernier est, par périodicité, le premier.
    ex = Math.max(ex, Math.abs(echantillon(COTE, k) - echantillon(0, k)))
    ey = Math.max(ey, Math.abs(echantillon(k, COTE) - echantillon(k, 0)))
  }
  return { ecartMaxX: +ex.toFixed(6), ecartMaxY: +ey.toFixed(6) }
}
