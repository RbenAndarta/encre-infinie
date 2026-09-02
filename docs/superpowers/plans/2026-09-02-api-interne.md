# API interne d'Encre Infinie (`src/api/`) — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** poser sur le document vivant d'Encre Infinie une façade typée, versionnée et sans souris — `window.encre` — où un modèle de langage dessine en chemins SVG dans un cadre de 1000 unités, capture ce qu'il a fait, le nomme, le retouche et l'annule d'un coup, sans qu'un trait tracé à la main pendant ce temps perde une frame.

**Architecture :** deux modules, et l'ordre entre eux est la décision de fond. D'abord `src/primitives.ts`, le **générateur commun de formes** — sans unité, sans état, sans caméra : le dépôt en comptait déjà trois qui produisaient les mêmes courbes, et le parseur SVG de l'API allait en faire un quatrième. Les trois premières tâches le posent et y branchent l'existant ; rien de l'API n'est écrit avant. Ensuite `src/api/`, isolé, importé par `main.ts` par un unique `creerApi(hote)`. Toute commande entre dans une **file** drainée dans un ticker Pixi de priorité `UPDATE_PRIORITY.UTILITY` — c'est-à-dire APRÈS le rendu de la frame — sous un budget de 3 ms, et la file **ne draine pas du tout** tant qu'un geste réel est en cours. `main.ts` ne fournit qu'un objet `ApiHote` (même motif que `RepereHote`, `ExportHote`, `TexteHote`) : la façade ne connaît ni Pixi, ni le DOM du canvas, ni le moteur. Les schémas JSON des commandes sont écrits une seule fois dans `src/api/schema.ts` et serviront tels quels de définitions d'outils aux sous-projets 2 (agent intégré) et 3 (MCP).

**Tech Stack :** Vite + TypeScript strict, PixiJS v8, perfect-freehand. Aucune dépendance nouvelle : la validation, le parseur de chemins SVG et l'annotation d'image sont écrits à la main. Bancs : Playwright-core piloté par `bancs/harnais.mjs` (CDP, gestes de confiance).

**Spec :** `docs/superpowers/specs/2026-09-02-api-interne-design.md` (v2). Cap d'ensemble : `docs/superpowers/specs/2026-09-02-ia-api-mcp-cap.md`.

## Global Constraints

Ces contraintes valent pour **chaque** tâche du plan. Elles ne sont pas répétées tâche par tâche.

- **Budget de la file : 3 ms par frame** (`BUDGET_MS = 3`). Le drainage s'arrête dès que `performance.now()` dépasse la borne, la commande découpable reprend à la frame suivante.
- **+30 ko gzip maximum** sur le bundle principal, mesuré à la sortie de `npm run build` (colonne `gzip` de la ligne du chunk principal), comparée à la mesure prise avant la Task 4.
- **Aucun appel de la façade dans les handlers pointeur ni dans `endStroke`.** Le sens unique est : la façade appelle l'hôte, jamais l'inverse. Le seul point de contact par frame est le ticker de drainage, à `UPDATE_PRIORITY.UTILITY`.
- **Frame sautée si un geste réel est en cours** (`hote.gesteEnCours()`), et le compteur `framesSautees` l'enregistre. Reprise au relâché, sans perdre la file.
- **Un commit par tranche**, avec dans l'ordre : auto-checklist des 6 classes de `docs/protocole-modif.md` §2, agent `hot-path-guard` **EN BLOQUANT** avec verdict « RAS » exigé, puis banc chiffré. **Ne JAMAIS committer sans garde RAS.**
- **Messages de commit en français**, forme du dépôt (`git log --oneline -15` : « Sujet — ce qui change, en une phrase »).
- **UN SEUL PRODUCTEUR DE GÉOMÉTRIE.** Toute forme — segment, ellipse, arc, polygone, rectangle, étoile, Bézier — sort de `src/primitives.ts` et de nulle part ailleurs. Aucun autre fichier n'échantillonne une courbe ni ne subdivise quoi que ce soit. C'est la contrainte qui décide de l'ordre des tâches : les trois premières posent ce module et y branchent l'existant, avant qu'une seule ligne d'API ne soit écrite (leçon n°66 — deux constructeurs de la même chose divergent au premier correctif appliqué à un seul).
- **`src/primitives.ts` n'a AUCUNE UNITÉ** : il n'importe ni la caméra, ni le moteur, ni un état de session, et il ne le fera jamais. Ses nombres sont dans le repère de son appelant.
- **Jamais « Endless Paper » dans le code ni dans l'UI.** Le nom du produit est « Encre Infinie ».
- **Jamais de merge sur `main`.** Le travail vit sur la branche courante ; le feu vert de Reda est la seule porte.
- **Français partout**, avec tous les accents : noms de symboles, commentaires, messages d'erreur, libellés d'UI, lignes de banc.
- **TypeScript strict** : aucun `any`, aucun `@ts-ignore`. `npm run build` (qui lance `tsc` puis `vite build`) doit être vert avant chaque commit.
- **Rien de nouveau dans `package.json` `dependencies`.**

---

## File Structure

### Créés

| Fichier | Responsabilité |
|---|---|
| `src/api/schema.ts` | Le langage de schémas fermés (`Schema`), la table `SCHEMAS` (une entrée par commande : schéma d'entrée + description courte), et les types partagés de la façade (`ApiErreur`, `Reponse`, `Cadre`, `CadreResolu`). Source unique consommée par la validation, `api.schemas` et, plus tard, les sous-projets 2 et 3. |
| `src/api/valider.ts` | `valider(schema, valeur)` — validation maison, schémas **fermés** (une clé inconnue est une erreur qui la nomme), messages en français avec le chemin du champ fautif. Zéro dépendance. |
| `src/api/cadre.ts` | Le cadre « mille » : `resoudreCadre(cadre, hote)` → `CadreResolu` ; `versMonde` / `versCadre` (les deux conversions, l'une inverse de l'autre) ; `triadePourAddStroke`. C'est le seul endroit du sous-projet qui parle de coordonnées monde. |
| `src/api/chemin.ts` | Parseur de chemins SVG (`M L H V C S Q T A Z`, absolu et relatif), conversion des arcs `A` en Béziers cubiques, échantillonnage adaptatif borné, profils de pression. Rend un `CheminEchantillonne`. |
| `src/api/file.ts` | `FileCommandes` : `soumettre`, `drainer(now)`, `annulerTout`, `etat`. Le budget, le grain de reprise, les compteurs, et la règle « geste réel ⇒ on ne draine pas ». |
| `src/api/objets.ts` | Le registre des objets nommés : `Objet`, chargement/sérialisation de la méta `objets`, résolution nom → `groupId` → ids de traits. |
| `src/api/style.ts` | Le kit de style d'un canevas : `Preset`, `Kit`, chargement/sérialisation des métas `style` et `promptCanevas`, et `profilDuStyle` (preset ou paramètres explicites → `BrushOptions` + couleur + alpha). |
| `src/api/annoter.ts` | Grille, graduations et étiquettes d'objets dessinées **sur le canvas 2D de sortie** d'une capture, jamais dans la scène. |
| `src/api/perf.ts` | `Chrono` : fenêtre glissante d'horodatages de frames alimentée par le ticker de drainage ; `mesurer(dureeMs)`. |
| `src/api/badge.ts` | Le badge « Pilotage · N » : montrer/masquer, écrire le compte, câbler « Couper » une seule fois. Toggle de `hidden` sur du DOM déclaré dans `index.html`, aucun style injecté par JS. |
| `src/api/hote.ts` | L'interface `ApiHote` — tout ce que la façade demande à `main.ts`, et rien d'autre. |
| `src/api/index.ts` | `creerApi(hote): EncreApi` — assemble la table des commandes, la file, le badge, le chrono ; expose `appeler`, `schemas`, `aide`, `etat`, `version` et les raccourcis par famille. |
| `src/api/commandes/session.ts` | `session.cadre`, `session.rythme`, `session.etat`. |
| `src/api/commandes/meta.ts` | `api.version`, `api.schemas`, `api.aide`. |
| `src/api/commandes/dessin.ts` | `dessin.chemins`, `dessin.trait`, `dessin.primitive`, `dessin.texte`. |
| `src/api/commandes/calques.ts` | `calques.lister`, `.creer`, `.modifier`, `.supprimer`, `.reordonner`. |
| `src/api/commandes/vision.ts` | `vision.capturer`, `vision.vue`. |
| `src/api/commandes/camera.ts` | `camera.pose`, `.allerRepere`, `.cadrer`, `.zoomer`, `reperes.lister`, `reperes.creer`. |
| `src/api/commandes/historique.ts` | `historique.annuler`, `.retablir`, `.lot.ouvrir`, `.lot.fermer`, `brouillon.ouvrir`, `.valider`, `.rejeter`. |
| `src/api/commandes/objets.ts` | `objets.lister`, `.nommer`, `.modifier`, `.supprimer`. |
| `src/api/commandes/style.ts` | `style.kit`, `.definir`, `.oublier`, `.prompt`, `.promptDefinir`. |
| `src/api/commandes/document.ts` | `document.infos`, `.traits`, `.trait`, `.selection`. |
| `src/api/commandes/fichiers.ts` | `fichiers.exporter`, `.importer`. |
| `src/api/commandes/perf.ts` | `perf.mesurer`. |
| `src/primitives.ts` | **Le générateur COMMUN de formes du projet**, sans unité et sans état : segment, ellipse, arc, polyligne, rectangle (droit ou arrondi), polygone régulier, étoile, Bézier, plus la boîte de geste et le rotateur. Variantes `…Plat` sans allocation pour le chemin chaud de la marquee. Posé et branché par les Tasks 1 à 3 et 6, consommé par tout le reste. |
| `bancs/banc-primitives.mjs` | Le banc de la géométrie : empreintes bit-identiques de l'extraction, aire et périmètre exacts des formes neuves, flèche mesurée de l'aplatissement. Mode `--capture` sur le motif de `banc-etage.mjs`. |
| `bancs/ligne-de-base-primitives.json` | Le TÉMOIN de l'extraction, relevé sur le commit parent avec `src` propre, committé avec la tranche. Un témoin qui vit dans le scratchpad meurt au premier `/clear`, et le banc redevient un banc qui se compare à lui-même. |
| `bancs/banc-selection-marquee.mjs` | Le banc de la sélection par rectangle et par ellipse : 24 combinaisons (3 documents × 2 modes × 4 régimes) doivent attraper les mêmes ids qu'avant le branchement. Mode `--capture`, même motif que `banc-primitives`. |
| `bancs/ligne-de-base-marquee.json` | Le TÉMOIN de la marquee, relevé sur le commit parent avec `src` propre, committé avec la tranche. |
| `bancs/banc-api.mjs` | Le banc du sous-projet. Il GRANDIT tranche après tranche ; son squelette et ses contre-preuves sont posés en Task 4. |
| `docs/api.md` | La documentation de la façade : les commandes, le cadre « mille », les erreurs, les exemples. Écrite en Task 10. |

### Modifiés

| Fichier | Modification |
|---|---|
| `src/main.ts` | Import des générateurs depuis `./primitives` (Task 1) ; `marqueePoly` et `ellipseSegments` branchés sur ce module (Task 6) ; construction de l'`ApiHote` et appel unique à `creerApi` (près de l'exposition de `__encre`, ~ligne 22957) ; extraction bit-identique de `allerA` (21983-22028) en `allerAPose` ; ajout de `regionApi` + branche `'api'` dans `rectangleCadre` (19839) et `noteCadre` ; quatre passe-plats vifs pour le rythme `vivant`. |
| `src/history.ts` | `ouvrirLot(nom)` / `fermerLot()` / `lotOuvert()` sur la classe `History` — un lot capture **toutes** les ops poussées pendant sa durée, y compris celles poussées par `main.ts` lui-même (fusion de calques, texte). |
| `src/persist.ts` | Trois clés de méta neuves — `objets`, `style`, `promptCanevas` — ajoutées par une table dérivée `CLES_META_API`, jamais par trois copies du motif. |
| `src/exporter.ts` | `'api'` ajouté à `ExportCadre` ; méthode `reprendreDernier()` qui rend le canvas de la dernière capture et le relâche. |
| `src/quickshape.ts` | **Perd ses quatre générateurs** (Task 1) et redevient un pur classifieur ; gagne `regulariser` et quatre valeurs de plus à `ShapeResult.poly.forme` (Task 6) ; `simplifier` exporté pour `document.trait` (Task 9). |
| `src/texte.ts` | `poserTexteApi(...)` : ouvre une composition, y écrit un texte, la pose par `poserLeBloc()`, restaure les réglages. Aucun second chemin de glyphes. |
| `index.html` | Le DOM et le CSS du badge « Pilotage », sur le modèle exact de `#sans-sauvegarde` (~lignes 1828 et 5004). |
| `package.json` | Cinq scripts : `banc:primitives`, `banc:capture-primitives`, `banc:selection-marquee`, `banc:capture-marquee`, `banc:api`. |

---

## Task 1 (P1) : extraction pure de `src/primitives.ts`

> **Pourquoi cette tâche vient AVANT tout le reste.** Le dépôt compte déjà **trois** producteurs des mêmes formes : `linePoints` / `ellipsePoints` / `arcPoints` de `src/quickshape.ts`, le `polyPoints` privé du même fichier, et le `marqueePoly` de `src/main.ts:8054` avec sa propre ellipse. Le parseur de chemins SVG de la Task 5 a besoin d'un aplatissement de Bézier ; s'il l'écrit chez lui, il devient le **quatrième**. La leçon n°66 dit exactement ce qui arrive ensuite : un correctif appliqué à un seul producteur, et les autres divergent en silence. On pose donc le module commun d'abord, et on y branche les consommateurs un par un.

**Files:**
- Create: `src/primitives.ts`
- Modify: `src/quickshape.ts` (suppression des quatre fonctions déplacées, import depuis `./primitives`)
- Modify: `src/main.ts:15` (l'import de `linePoints` et `ellipsePoints` vient désormais de `./primitives`)
- Create: `bancs/banc-primitives.mjs`, `bancs/ligne-de-base-primitives.json` (le témoin, **committé avec la tranche**)
- Modify: `package.json` (scripts `banc:primitives` et `banc:capture-primitives`)

**Interfaces:**
- Consumes: rien. C'est la tâche racine.
- Produces:
  ```ts
  // src/primitives.ts — AUCUNE UNITÉ. Entrées et sorties en px de dessin ;
  // aucune lecture de la caméra, aucun import du moteur.
  export function linePoints(x0: number, y0: number, x1: number, y1: number, press: number): number[][]
  export function ellipsePoints(
    ex: number, ey: number, rx: number, ry: number,
    a0: number, dir: number, press: number, rot?: number,
  ): number[][]
  export function arcPoints(cx: number, cy: number, r: number, a0: number, a1: number, press: number): number[][]
  export function polyPoints(sommets: number[][], ferme: boolean, press: number): number[][]
  ```

---

- [ ] **Step 1 : mesurer le bundle AVANT de toucher à quoi que ce soit**

La contrainte « +30 ko gzip max » n'a de sens que contre un point de départ mesuré, et ce point de départ est ici — avant la première ligne du chantier, pas avant la première ligne de `src/api/`.

```bash
cd "/Users/redabenlaid/Bureau - MacBook Air de Reda/endless paper"
npm run build 2>&1 | grep -E "dist/assets/.*\.js"
```

Attendu : une ou plusieurs lignes de la forme `dist/assets/index-XXXX.js   1,234.56 kB │ gzip: 345.67 kB`. **Noter le chiffre `gzip` du plus gros chunk** dans le message de commit de cette tâche, sous la forme `bundle : 345,67 ko gzip (référence du chantier)`. C'est ce chiffre que la Task 10 comparera.

- [ ] **Step 2 : écrire le banc et son mode CAPTURE**

Créer `bancs/banc-primitives.mjs`. Le cas 1 est un **témoin d'extraction**, et il suit **exactement** le motif que `bancs/banc-etage.mjs` a établi dans ce dépôt : un mode `--capture` qui écrit un fichier de ligne de base sur le build NU, puis un mode ordinaire qui le relit et le diffe. Le fichier porte le commit et la propreté de `src` au moment du relevé, et une prémisse **refuse** une base relevée sur un arbre modifié — sans quoi le banc comparerait le build patché à lui-même et serait vert à tort.

```js
/**
 * BANC — `src/primitives.ts`, le générateur COMMUN de formes.
 *
 * Il grandit en trois temps : P1 l'extraction (empreinte bit-identique),
 * P2 les trois formes neuves (aire, périmètre, comptes exacts), P3
 * l'aplatissement de Bézier (flèche mesurée).
 *
 * ⚠️ LE NEUTRE SE MESURE CONTRE UN TÉMOIN, PAS CONTRE UNE ATTENTE (doctrine de
 * `banc-etage.mjs`). Un banc qui n'affirmerait « rien n'a bougé » que sur le
 * build modifié ne saurait pas distinguer « identique » de « cassé des deux
 * côtés ».
 *
 * COMMENT ON LE JOUE, dans l'ordre :
 *
 *   1. sur le build NU (le commit parent de P1, `src` PROPRE) :
 *        npm run banc:capture-primitives  → écrit bancs/ligne-de-base-primitives.json
 *   2. après l'extraction :
 *        npm run banc:primitives          → relit ce fichier et le diffe
 *
 * Le MÊME code (`relever`) produit les deux côtés : une empreinte relevée par
 * un second chemin ne prouverait que l'accord de ce chemin avec lui-même.
 */
import { execSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { frame, geste, jouer, ouvrir } from './harnais.mjs'
import { choisirOutil } from './pilote.mjs'

const FICHIER_BASE = fileURLToPath(new URL('./ligne-de-base-primitives.json', import.meta.url))

/**
 * Le commit sur lequel la ligne de base DOIT avoir été relevée : le PARENT de
 * la tranche P1. À renseigner au moment du relevé (`git rev-parse --short
 * HEAD` sur l'arbre nu), et annoncé ici pour qu'une prémisse le vérifie.
 */
const BASE_ATTENDUE = '________'

/** L'identité du build qui relève — commit ET propreté de `src`. La propreté
 * n'est pas cosmétique : une base relevée sur l'arbre PATCHÉ comparerait le
 * build à lui-même. `-- src` et non l'arbre entier — étendre la propreté à
 * `bancs` rendrait la prémisse impossible à satisfaire, puisqu'on vient d'y
 * écrire ce fichier. */
const identite = () => ({
  build: execSync('git rev-parse --short HEAD').toString().trim(),
  propre: execSync('git status --porcelain -- src').toString().trim() === '',
  quand: new Date().toISOString(),
})

/**
 * FNV-1a sur les octets de CHAQUE trait vivant : les points bruts, plus la
 * triade `originX/originY/drawZoom`. Les octets et non les valeurs — c'est le
 * seul niveau où « bit-identique » veut dire quelque chose, et le seul qui
 * attrape un signe de zéro retourné (le piège nommé au commentaire
 * d'`endStroke`, main.ts:17178).
 */
const empreinte = (page) => page.evaluate(() => {
  const E = window.__encre
  let h = 0x811c9dc5
  const oct = (b) => { h ^= b; h = Math.imul(h, 0x01000193) >>> 0 }
  const nombre = (v) => {
    const buf = new DataView(new ArrayBuffer(8))
    buf.setFloat64(0, v)
    for (let i = 0; i < 8; i++) oct(buf.getUint8(i))
  }
  const vivants = E.strokes.filter((s) => !s.deleted).sort((a, b) => a.order - b.order || a.id - b.id)
  for (const s of vivants) {
    nombre(s.originX); nombre(s.originY); nombre(s.drawZoom)
    const u8 = new Uint8Array(s.points.buffer, s.points.byteOffset, s.points.byteLength)
    for (let i = 0; i < u8.length; i++) oct(u8[i])
  }
  return { h: h.toString(16).padStart(8, '0'), traits: vivants.length }
})

/** Le tracé TÉMOIN : une ligne tremblée puis un cercle tremblé, chacun
 * MAINTENU jusqu'à la cristallisation. C'est lui, et lui seul, qui exerce
 * `linePoints` et `ellipsePoints` — le semis, lui, n'appelle aucun générateur. */
async function tracerTemoin(page, cdp) {
  await choisirOutil(page, 'pinceau')
  const droite = []
  for (let i = 0; i <= 40; i++) droite.push([220 + i * 16, 260 + ((i * 7) % 3) - 1, 0.7])
  const rond = []
  for (let i = 0; i <= 72; i++) {
    const t = (i / 72) * Math.PI * 2
    rond.push([760 + Math.cos(t) * 150 + ((i * 5) % 3) - 1, 460 + Math.sin(t) * 150 + ((i * 3) % 3) - 1, 0.7])
  }
  for (const pts of [droite, rond]) {
    await geste(cdp, pts, { type: 'pen', sansRelache: true })
    await page.waitForTimeout(950)
    await frame(page, 3)
    const d = pts[pts.length - 1]
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased', x: d[0], y: d[1], button: 'left', buttons: 0,
      clickCount: 1, pointerType: 'pen', force: 0,
    })
    await frame(page, 3)
  }
}

/** LE RELEVÉ, une seule fonction pour les deux côtés. */
async function relever() {
  const out = { ...identite(), semis: null, temoin: null }
  {
    const { page, fermer } = await ouvrir({ query: '?seed=200' })
    try {
      await frame(page, 3)
      out.semis = await empreinte(page)
    } finally { await fermer() }
  }
  {
    const { page, cdp, fermer } = await ouvrir({ query: '?seed=1' })
    try {
      await tracerTemoin(page, cdp)
      await frame(page, 3)
      out.temoin = await empreinte(page)
    } finally { await fermer() }
  }
  return out
}

/* ═══════════ MODE CAPTURE — `npm run banc:capture-primitives` ═══════════ */
if (process.argv.includes('--capture')) {
  const out = await relever()
  writeFileSync(FICHIER_BASE, JSON.stringify(out, null, 1))
  console.log(`\n══ ligne de base ÉCRITE — ${FICHIER_BASE}`)
  console.log(`  build ${out.build} · arbre ${out.propre ? 'PROPRE' : '⚠️ MODIFIÉ'} · ${out.quand}`)
  console.log(`  semis  ${out.semis.h} (${out.semis.traits} traits)`)
  console.log(`  témoin ${out.temoin.h} (${out.temoin.traits} traits)`)
  console.log(`\n  → renseigne BASE_ATTENDUE = '${out.build}' dans bancs/banc-primitives.mjs`)
  process.exit(out.propre ? 0 : 1)
}

/* ═══════════════════════ MODE ORDINAIRE ═══════════════════════ */
const base = existsSync(FICHIER_BASE) ? JSON.parse(readFileSync(FICHIER_BASE, 'utf8')) : null

await jouer('BANC — primitives partagées', async (j) => {
  /* ── PRÉMISSE : le témoin existe, il vient du bon build, arbre propre ── */
  j.cas('prémisse · ligne de base présente, relevée sur le bon commit et sur un `src` PROPRE',
    `fichier présent · build ${BASE_ATTENDUE} · src propre au relevé`,
    base === null
      ? `ABSENT — joue « npm run banc:capture-primitives » sur ${BASE_ATTENDUE} nu`
      : `build ${base.build} · arbre ${base.propre ? 'propre' : '⚠️ MODIFIÉ'} · ${base.quand}`,
    base !== null && base.build === BASE_ATTENDUE && base.propre === true)

  const mesure = await relever()

  /* ── CAS 1 : le semis, témoin LARGE de non-régression ── */
  j.cas('semis ?seed=200 · empreinte bit-identique après extraction',
    base === null ? '(pas de témoin)' : `${base.semis.h} (${base.semis.traits} traits)`,
    `${mesure.semis.h} (${mesure.semis.traits} traits)`,
    base !== null && mesure.semis.h === base.semis.h)
  /**
   * ⚠️ CE QUE CE CAS NE VOIT PAS, et il faut le dire (leçon n°122) : le semis
   * n'appelle AUCUN générateur de formes. Il est un témoin large — « le
   * déplacement de module n'a rien perturbé ailleurs » — jamais la preuve que
   * `linePoints` rend les mêmes octets. Cette preuve-là, c'est le cas 1bis.
   */

  /* ── CAS 1bis : LES GÉNÉRATEURS, exercés par un vrai geste ── */
  j.cas('tracé témoin · `linePoints` et `ellipsePoints` rendent les mêmes octets après extraction',
    base === null ? '(pas de témoin)' : `${base.temoin.h} (${base.temoin.traits} traits)`,
    `${mesure.temoin.h} (${mesure.temoin.traits} traits)`,
    base !== null && mesure.temoin.h === base.temoin.h)
  j.cas('prémisse · les deux formes ont bien CRISTALLISÉ (sinon l’empreinte ne mesure aucun générateur)',
    '2 traits posés', `${mesure.temoin.traits} trait(s)`, mesure.temoin.traits === 2)

  /**
   * CONTRE-PREUVE — elle sabote l'INSTRUMENT, pas le sujet (leçon n°104) : on
   * perturbe UN caractère de l'empreinte attendue et l'oracle doit le voir.
   * Elle survit à tous les correctifs, parce qu'elle interroge la capacité de
   * l'instrument à VOIR un écart, jamais l'état du code.
   */
  const fausse = mesure.temoin.h.slice(0, -1) + (mesure.temoin.h.slice(-1) === '0' ? '1' : '0')
  j.cas('contre-preuve · une empreinte perturbée d’un seul caractère DOIT faire tomber la comparaison',
    'l’oracle accepte une empreinte fausse', `${fausse} vs ${mesure.temoin.h}`,
    fausse === mesure.temoin.h, { contrePreuve: true })
})
```

Ajouter dans `package.json`, à la suite de `"banc:loupes-orphelines"` :

```json
    "banc:primitives": "node bancs/banc-primitives.mjs",
    "banc:capture-primitives": "node bancs/banc-primitives.mjs --capture"
```

- [ ] **Step 3 : relever la ligne de base sur l'arbre NU**

C'est l'étape qui donne au banc sa valeur, et elle se joue **avant** de déplacer une ligne. `src` doit être **propre** — sinon le mode capture sort en 1 et le dit.

```bash
git status --porcelain -- src   # doit être VIDE
git rev-parse --short HEAD      # le commit à reporter dans BASE_ATTENDUE
npm run dev &                   # laisser tourner
npm run banc:capture-primitives
```

Attendu : `ligne de base ÉCRITE — …/bancs/ligne-de-base-primitives.json`, deux empreintes hexadécimales, `arbre PROPRE`, et la ligne `→ renseigne BASE_ATTENDUE = 'abc1234'`. Reporter ce commit dans `BASE_ATTENDUE`, puis lancer le banc ordinaire :

```bash
npm run banc:primitives
```

Attendu : **vert** — le code n'a pas encore bougé, il se compare à lui-même, ce qui est normal et n'est acceptable qu'à cet instant précis. La contre-preuve doit TOMBER.

⚠️ `bancs/ligne-de-base-primitives.json` est **committé avec la tranche**, comme `ligne-de-base-etage.json` l'est déjà : un témoin qui vit dans le scratchpad meurt au premier `/clear`, et le banc redevient un banc qui se compare à lui-même.

- [ ] **Step 4 : créer `src/primitives.ts` — DÉPLACEMENT, pas réécriture**

Les quatre corps de fonction sont copiés **caractère pour caractère** depuis `src/quickshape.ts` (lignes 63-70, 71-90, 159-174, 142-156). Aucune opération flottante ne change, aucun ordre d'évaluation ne change, aucune constante ne bouge. C'est la règle de la leçon n°96 : les jumeaux se **déplacent**, ils ne se recopient jamais — et un déplacement se vérifie au diff, pas à la relecture.

```ts
/**
 * PRIMITIVES GÉOMÉTRIQUES — le générateur COMMUN de formes du projet.
 *
 * POURQUOI CE MODULE EXISTE. Avant lui, le dépôt produisait les mêmes formes à
 * trois endroits : les générateurs de `quickshape.ts`, son `polyPoints` privé,
 * et le `marqueePoly` de `main.ts` avec sa propre ellipse. Un quatrième
 * allait naître avec le parseur de chemins SVG de l'API. C'est exactement le
 * motif de la leçon n°66 — deux constructeurs de la même chose, un correctif
 * posé sur un seul, et la divergence est acquise sans que rien ne la signale.
 *
 * ⚠️ CE MODULE N'A PAS D'UNITÉ, et c'est sa règle de fond (leçon n°50). Ses
 * entrées et ses sorties sont des nombres dans le repère de l'APPELANT : px
 * écran pour la marquee, px de dessin pour l'API, peu importe. Il n'importe
 * ni la caméra, ni le moteur, ni un état de session, et il ne doit JAMAIS le
 * faire — un générateur qui lirait le zoom ne saurait plus servir un repère
 * profond, qui est tout l'intérêt du référentiel local.
 *
 * ⚠️ CE MODULE N'ALLOUE QUE CE QU'IL REND. Les variantes `…Plat` écrivent dans
 * un tableau fourni par l'appelant et n'allouent rien : c'est ce qui permet à
 * la marquee de sélection — appelée jusqu'à 120 fois par seconde pendant un
 * glisser — de les consommer sans une allocation par frame. Les variantes qui
 * rendent un `number[][]` sont bâties dessus.
 */

export function linePoints(x0: number, y0: number, x1: number, y1: number, press: number): number[][] {
  const out: number[][] = []
  for (let i = 0; i <= 16; i++) {
    out.push([x0 + ((x1 - x0) * i) / 16, y0 + ((y1 - y0) * i) / 16, press])
  }
  return out
}

export function ellipsePoints(
  ex: number,
  ey: number,
  rx: number,
  ry: number,
  a0: number,
  dir: number,
  press: number,
  rot = 0,
): number[][] {
  const cr = Math.cos(rot)
  const sr = Math.sin(rot)
  const out: number[][] = []
  for (let i = 0; i <= 64; i++) {
    const a = a0 + dir * (i / 64) * Math.PI * 2
    const px = Math.cos(a) * rx
    const py = Math.sin(a) * ry
    out.push([ex + px * cr - py * sr, ey + px * sr + py * cr, press])
  }
  return out
}

/** Échantillonne un arc de cercle. */
export function arcPoints(
  cx: number,
  cy: number,
  r: number,
  a0: number,
  a1: number,
  press: number,
): number[][] {
  const out: number[][] = []
  for (let i = 0; i <= 48; i++) {
    const a = a0 + ((a1 - a0) * i) / 48
    out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, press])
  }
  return out
}

export function polyPoints(sommets: number[][], ferme: boolean, press: number): number[][] {
  const out: number[][] = []
  const n = sommets.length
  const fin = ferme ? n : n - 1
  for (let s = 0; s < fin; s++) {
    const a = sommets[s]!
    const b = sommets[(s + 1) % n]!
    for (let i = 0; i < 16; i++) {
      out.push([a[0]! + ((b[0]! - a[0]!) * i) / 16, a[1]! + ((b[1]! - a[1]!) * i) / 16, press])
    }
  }
  const dernier = ferme ? sommets[0]! : sommets[n - 1]!
  out.push([dernier[0]!, dernier[1]!, press])
  return out
}
```

- [ ] **Step 5 : retirer les quatre fonctions de `src/quickshape.ts` et les importer**

Supprimer les corps de `linePoints` (63-70), `ellipsePoints` (71-90), `polyPoints` (142-156) et `arcPoints` (159-174), et ajouter en tête de fichier :

```ts
import { arcPoints, ellipsePoints, linePoints, polyPoints } from './primitives'
```

`quickshape.ts` ne garde que ce qui est de la **classification** : `meanPressure`, `simplifier`, `cercleTroisPoints`, `quickShape`, et le type `ShapeResult`. Le fichier redevient ce que son nom dit — un classifieur de gestes, pas un atelier de géométrie.

⚠️ `simplifier` et `cercleTroisPoints` **restent ici** : ce sont des outils de reconnaissance, pas des générateurs. Les déplacer aurait fait de `primitives.ts` un fourre-tout, et la frontière du module serait devenue indéfendable au prochain ajout.

- [ ] **Step 6 : rediriger l'import de `src/main.ts:15`**

Remplacer :

```ts
import { quickShape, linePoints, ellipsePoints, type ShapeResult } from './quickshape'
```

par :

```ts
import { quickShape, type ShapeResult } from './quickshape'
import { ellipsePoints, linePoints } from './primitives'
```

**UNE seule porte de lecture, pas deux.** `quickshape.ts` ne ré-exporte pas les générateurs : un module qui redonne ce qu'il vient d'importer offre deux chemins vers la même chose, et c'est la moitié du défaut que ce chantier ferme. Les trois sites d'appel de `main.ts` (16745, 16801, 16810) ne changent pas d'un caractère.

- [ ] **Step 7 : relancer le banc — l'extraction doit être invisible**

```bash
npm run banc:primitives
```

Attendu : **les deux empreintes identiques à celles de `bancs/ligne-de-base-primitives.json`**, donc `── 4 OK · 0 KO · 1 contre-preuve(s), 0 ratée(s)` et `✓ vert, contre-preuves jouées`. Toute différence d'empreinte signale que le déplacement n'était pas pur : **relire le diff, et surtout ne jamais rejouer `banc:capture-primitives`** — ce serait effacer le témoin avec le défaut qu'il vient d'attraper.

- [ ] **Step 8 : les bancs voisins qui exercent ces générateurs**

```bash
npm run banc:quickshape
npm run banc:t3
```

Attendu : les deux **inchangés et verts**.

- [ ] **Step 9 : `npm run build`**

```bash
npm run build 2>&1 | grep -E "error|dist/assets/.*\.js"
```

Attendu : zéro `error`, et un `gzip` égal à la référence du Step 1 à quelques octets près (un déplacement de module ne change pas la quantité de code).

- [ ] **Step 10 : auto-checklist des 6 classes**

1. **Unités (n°50)** — c'est la raison d'être du module : il n'en a AUCUNE, et son doc-comment l'écrit. Aucune comparaison numérique nouvelle ; les quatre corps sont déplacés à l'octet.
2. **État transitoire (n°49)** — aucun drapeau, aucun état. `primitives.ts` est sans mémoire.
3. **TDZ (n°11)** — `main.ts:15` est un import de module, résolu avant l'exécution ; `quickshape.ts` en fait autant. Aucune variable n'entre dans `tools.install` ni dans `clearSelection`.
4. **Boucle de travail de fond (n°33/50)** — rien de fond n'est touché.
5. **Fondu et geste (n°47/41)** — aucun chemin de montage ni de fondu n'est touché.
6. **Vérité document vs état de rendu (n°48/43)** — l'empreinte du banc se prend sur `strokes[]`, jamais sur un mesh ni un chunk.

- [ ] **Step 11 : garde `hot-path-guard`, EN BLOQUANT**

> Relis UNIQUEMENT le diff non committé (`git diff -- src/`). Contexte : extraction PURE de quatre générateurs de formes (`linePoints`, `ellipsePoints`, `arcPoints`, `polyPoints`) de `src/quickshape.ts` vers un nouveau module `src/primitives.ts`, sans unité et sans état ; `main.ts` les importe désormais depuis là. Vérifie spécifiquement, et c'est la seule question qui compte : (a) qu'AUCUNE opération flottante n'a changé — compare les quatre corps caractère par caractère avec leur version d'origine et signale toute différence, y compris un parenthésage, un ordre d'opérandes ou une constante déplacée ; (b) qu'aucun ré-export ne crée une seconde porte vers les mêmes fonctions ; (c) que `primitives.ts` n'importe rien du moteur, de la caméra ni d'un état de session ; (d) que les trois sites d'appel de `main.ts` (16745, 16801, 16810), qui sont sur le chemin d'édition de forme pendant un `pointermove`, n'ont ni changé de signature ni gagné une allocation ; (e) qu'aucun cycle d'import n'apparaît entre `primitives.ts` et `quickshape.ts`. Réponds par une liste fichier:ligne argumentée, ou « RAS ».

- [ ] **Step 12 : commit**

```bash
git add src/primitives.ts src/quickshape.ts src/main.ts bancs/banc-primitives.mjs bancs/ligne-de-base-primitives.json package.json
git commit -m "$(cat <<'EOM'
Primitives P1 — extraction PURE de src/primitives.ts : les quatre générateurs de formes quittent quickshape.ts sans qu'une opération flottante change

Le dépôt avait TROIS producteurs des mêmes formes et le parseur SVG de l'API
allait en faire un quatrième (leçon n°66). Le module commun est posé d'abord,
sans unité et sans état : ni caméra, ni moteur, ni session — un générateur qui
lirait le zoom ne saurait plus servir un repère profond. `quickshape.ts`
redevient ce que son nom dit, un classifieur ; `simplifier` et
`cercleTroisPoints` y restent, ce sont des outils de reconnaissance.

Une SEULE porte de lecture : pas de ré-export, `main.ts` importe depuis
`primitives.ts` directement.

Auto-checklist (protocole §2) : unités — le module n'en a aucune, par
contrat · aucun état transitoire · TDZ RAS (imports de module) · aucun
travail de fond touché · aucun fondu touché · empreinte prise sur
`strokes[]`.

Banc : `npm run banc:primitives` — 4 OK · 0 KO · 1 contre-preuve jouée, les
DEUX empreintes (semis ?seed=200 et tracé témoin ligne+cercle cristallisés)
relevées AVANT l'extraction dans `bancs/ligne-de-base-primitives.json` par
`banc:capture-primitives`, sur un `src` PROPRE, et inchangées après. Le motif
est celui de `banc-etage.mjs` : le témoin porte son commit et sa propreté, et
une prémisse refuse une base relevée sur l'arbre patché. `banc:quickshape` et
`banc:t3` inchangés et verts.
Bundle : XXX,XX ko gzip (référence du chantier).
Garde `hot-path-guard` : RAS.

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01Ds85RCdcSpgcrgAW9AvUJF
EOM
)"
```

---

## Task 2 (P2) : rectangle, polygone régulier, étoile — et les variantes sans allocation

**Files:**
- Modify: `src/primitives.ts` (six fonctions neuves)
- Modify: `bancs/banc-primitives.mjs` (cas 2)

**Interfaces:**
- Consumes: `polyPoints`, `ellipsePoints` (Task 1).
- Produces:
  ```ts
  /** Le RECTANGLE par ses deux coins. Densité alignée sur `linePoints` :
   *  16 échantillons par côté, plus le point de fermeture — 65 points. */
  export function rectPoints(x0: number, y0: number, x1: number, y1: number, press: number): number[][]
  export function rectArrondiPoints(
    x0: number, y0: number, x1: number, y1: number, r: number, press: number,
  ): number[][]
  export function polygonePoints(
    cx: number, cy: number, r: number, n: number, rot: number, press: number,
  ): number[][]
  export function etoilePoints(
    cx: number, cy: number, rExt: number, rInt: number, n: number, rot: number, press: number,
  ): number[][]
  /** La boîte d'un geste à deux points, avec ses deux modificateurs. */
  export function boiteDuGeste(
    x0: number, y0: number, x1: number, y1: number, carre: boolean, centre: boolean,
  ): { x0: number; y0: number; x1: number; y1: number }
  /** Écriture SANS ALLOCATION dans un tableau plat `[x, y, x, y, …]`. */
  export function rectPlat(out: number[], x0: number, y0: number, x1: number, y1: number): number[]
  export function ellipsePlat(
    out: number[], cx: number, cy: number, rx: number, ry: number, n: number,
    a0?: number, dir?: number, rot?: number, ferme?: boolean,
  ): number[]
  /** Nombre de segments d'une ellipse pour une erreur de flèche donnée. */
  export function ellipseSegments(rayon: number, errPx: number): number
  /** Rotation d'un nuage de points autour d'un centre, en place dans un neuf. */
  export function tournerPoints(pts: number[][], cx: number, cy: number, theta: number): number[][]
  ```

---

- [ ] **Step 1 : écrire le cas 2 du banc, qui échoue**

Ces trois générateurs sont de la géométrie **pure** : leur oracle n'est pas une image mais une **mesure exacte**. Le banc les évalue dans la page, sans dessiner.

Dans `bancs/banc-primitives.mjs`, ajouter un troisième bloc :

```js
  /* ── CAS 2 : les formes neuves, mesurées EXACTEMENT ── */
  {
    const { page, erreurs, fermer } = await ouvrir({ query: '?seed=1' })
    try {
      /**
       * L'AIRE ET LE PÉRIMÈTRE d'une polyligne fermée, calculés dans la page.
       * Aire par la formule du lacet, périmètre par somme des côtés. Ce sont
       * des mesures DIRECTES : elles ne passent par aucun rendu, aucun pixel,
       * aucun proxy (leçon n°96 — la mesure directe bat tout proxy).
       *
       * ⚠️ Le dernier point d'une forme fermée DOUBLE le premier : on l'exclut
       * du lacet, sinon il ajoute une arête de longueur nulle au périmètre et
       * fausse le compte des sommets.
       */
      await page.evaluate(() => {
        window.__mesure = (pts, ferme) => {
          const p = ferme ? pts.slice(0, -1) : pts
          let aire = 0
          let perim = 0
          for (let i = 0; i < p.length; i++) {
            const a = p[i]
            const b = p[(i + 1) % p.length]
            if (!ferme && i === p.length - 1) break
            aire += a[0] * b[1] - b[0] * a[1]
            perim += Math.hypot(b[0] - a[0], b[1] - a[1])
          }
          return { aire: Math.abs(aire) / 2, perim, n: pts.length }
        }
      })
      const P = (expr) => page.evaluate(`(() => { const P = window.__primitives; return ${expr} })()`)

      const carre = await P('window.__mesure(P.rectPoints(0, 0, 100, 100, 0.5), true)')
      j.cas('P2 · un carré de côté 100 : aire 10 000, périmètre 400, 65 points',
        'aire 10000 ± 1e-9 · périmètre 400 ± 1e-9 · 65 points',
        `aire ${carre.aire} · périmètre ${carre.perim} · ${carre.n} points`,
        Math.abs(carre.aire - 10000) < 1e-9 && Math.abs(carre.perim - 400) < 1e-9 && carre.n === 65)

      const sommetsCarre = await P(
        'P.rectPoints(0, 0, 100, 100, 0.5).filter((_, i) => i % 16 === 0).slice(0, 4)')
      j.cas('P2 · le carré rend ses QUATRE sommets exacts, aux indices multiples de 16',
        '(0,0) (100,0) (100,100) (0,100)',
        JSON.stringify(sommetsCarre.map((p) => [p[0], p[1]])),
        JSON.stringify(sommetsCarre.map((p) => [p[0], p[1]])) === '[[0,0],[100,0],[100,100],[0,100]]')

      const rect = await P('window.__mesure(P.rectPoints(-30, 10, 70, 60, 0.5), true)')
      j.cas('P2 · un rectangle 100 × 50 posé par ses coins : aire 5 000, périmètre 300',
        'aire 5000 ± 1e-9 · périmètre 300 ± 1e-9',
        `aire ${rect.aire} · périmètre ${rect.perim}`,
        Math.abs(rect.aire - 5000) < 1e-9 && Math.abs(rect.perim - 300) < 1e-9)

      // Polygone régulier à n côtés, rayon r : aire = n·r²·sin(2π/n)/2.
      for (const n of [3, 5, 6, 12]) {
        const attendueAire = (n * 200 * 200 * Math.sin((2 * Math.PI) / n)) / 2
        const attenduPerim = 2 * n * 200 * Math.sin(Math.PI / n)
        const poly = await P(`window.__mesure(P.polygonePoints(0, 0, 200, ${n}, 0, 0.5), true)`)
        j.cas(`P2 · polygone régulier à ${n} côtés : aire et périmètre exacts`,
          `aire ${attendueAire.toFixed(6)} · périmètre ${attenduPerim.toFixed(6)} · ${n * 16 + 1} points`,
          `aire ${poly.aire.toFixed(6)} · périmètre ${poly.perim.toFixed(6)} · ${poly.n} points`,
          Math.abs(poly.aire - attendueAire) < 1e-9 * attendueAire &&
            Math.abs(poly.perim - attenduPerim) < 1e-9 * attenduPerim && poly.n === n * 16 + 1)
      }

      // Étoile à n branches : 2n sommets alternés, aire = n·rExt·rInt·sin(π/n).
      const attendueEtoile = 5 * 250 * 110 * Math.sin(Math.PI / 5)
      const etoile = await P('window.__mesure(P.etoilePoints(0, 0, 250, 110, 5, 0, 0.5), true)')
      j.cas('P2 · étoile à 5 branches : aire exacte et 10 sommets alternés',
        `aire ${attendueEtoile.toFixed(6)} · 161 points`,
        `aire ${etoile.aire.toFixed(6)} · ${etoile.n} points`,
        Math.abs(etoile.aire - attendueEtoile) < 1e-9 * attendueEtoile && etoile.n === 161)

      // La boîte du geste, avec ses deux modificateurs — le motif de la marquee.
      const boites = await P(`JSON.stringify([
        P.boiteDuGeste(100, 100, 300, 250, false, false),
        P.boiteDuGeste(100, 100, 300, 250, true, false),
        P.boiteDuGeste(100, 100, 300, 250, false, true),
        P.boiteDuGeste(100, 100, 60, 40, true, false),
      ])`)
      j.cas('P2 · `boiteDuGeste` : libre, carré, centré, et carré vers le HAUT-GAUCHE (le signe est gardé)',
        '[{100,100,300,250},{100,100,300,300},{-100,-50,300,250},{100,100,40,40}]',
        boites,
        boites === JSON.stringify([
          { x0: 100, y0: 100, x1: 300, y1: 250 },
          { x0: 100, y0: 100, x1: 300, y1: 300 },
          { x0: -100, y0: -50, x1: 300, y1: 250 },
          { x0: 100, y0: 100, x1: 40, y1: 40 },
        ]))

      // Les variantes PLATES n'allouent pas : le même tableau ressort.
      const memeTableau = await P(`(() => {
        const buf = []
        const a = P.rectPlat(buf, 0, 0, 10, 10)
        const b = P.ellipsePlat(buf, 0, 0, 10, 10, 24)
        return a === buf && b === buf && buf.length === 48
      })()`)
      j.cas('P2 · les variantes plates écrivent DANS le tableau reçu, sans en allouer un second',
        'même référence · 24 points = 48 nombres', String(memeTableau), memeTableau === true)

      j.cas('contre-preuve · un rectangle de côté 100 dont on attendrait une aire de 9 999 DOIT tomber',
        'aire = 9999', `aire ${carre.aire}`, Math.abs(carre.aire - 9999) < 1e-9, { contrePreuve: true })
      j.cas('page saine (formes)', '0 erreur JS', String(erreurs.length), erreurs.length === 0)
    } finally { await fermer() }
  }
```

⚠️ Le banc lit `window.__primitives`. Exposer le module **au même endroit et de la même façon que la sonde existante** : dans `src/main.ts`, à côté de `window.__encre` (ligne ~22957), ajouter

```ts
// Les primitives, exposées pour le banc de géométrie : elles n'ont ni état ni
// unité, donc les exposer ne donne accès à rien du document.
;(window as unknown as Record<string, unknown>).__primitives = primitives
```

avec `import * as primitives from './primitives'` en tête de fichier.

- [ ] **Step 2 : lancer et constater l'échec**

```bash
npm run banc:primitives
```

Attendu : rouge sur tous les cas `P2 · …` — `P.rectPoints is not a function`, remontée par la garde d'exception de `jouer`.

- [ ] **Step 3 : écrire les six fonctions dans `src/primitives.ts`**

```ts
/**
 * LA BOÎTE D'UN GESTE À DEUX POINTS, avec ses deux modificateurs.
 *
 * Déplacée depuis `marqueePoly` (main.ts), dont elle était la première moitié.
 * `carre` force le côté long sur les deux axes — carré parfait, cercle
 * parfait — **en gardant le SIGNE de chaque direction** : on tire vers le haut
 * à gauche comme vers le bas à droite. `centre` fait de l'ancre le CENTRE au
 * lieu du coin. Les deux se composent, dans cet ordre : on carre d'abord le
 * vecteur, on l'étale ensuite de part et d'autre.
 *
 * ⚠️ Elle rend la boîte TELLE QUELLE, sans normaliser `x0 < x1` : c'est ce que
 * `marqueePoly` faisait, et normaliser changerait l'ordre des sommets du
 * polygone de sélection — donc son sens de parcours, donc le signe des
 * croisements de la règle non nulle. Une « propreté » qui casserait la
 * sélection.
 */
export function boiteDuGeste(
  x0: number, y0: number, x1: number, y1: number, carre: boolean, centre: boolean,
): { x0: number; y0: number; x1: number; y1: number } {
  let dx = x1 - x0
  let dy = y1 - y0
  if (carre) {
    const m = Math.max(Math.abs(dx), Math.abs(dy))
    dx = dx < 0 ? -m : m
    dy = dy < 0 ? -m : m
  }
  return {
    x0: centre ? x0 - dx : x0,
    y0: centre ? y0 - dy : y0,
    x1: x0 + dx,
    y1: y0 + dy,
  }
}

/**
 * LE RECTANGLE, EN PLAT — quatre sommets, dans l'ordre de parcours du geste.
 * Écrit dans `out` et le rend ; n'alloue rien.
 */
export function rectPlat(out: number[], x0: number, y0: number, x1: number, y1: number): number[] {
  out.length = 0
  out.push(x0, y0, x1, y0, x1, y1, x0, y1)
  return out
}

/**
 * L'ELLIPSE, EN PLAT. `n` segments, `ferme` ajoute le point de fermeture.
 *
 * ⚠️ `rot === 0` EST UN COURT-CIRCUIT, pas une machinerie réglée à zéro
 * (leçon n°76). À `rot = 0` la version tournée calculerait `px * 1 - py * 0`,
 * qui vaut `px` pour toute valeur finie — SAUF qu'elle peut retourner le SIGNE
 * d'un zéro, et ces octets-là finissent dans un `Float32Array` que les
 * empreintes de banc lisent byte à byte. Le neutre se prouve, il ne
 * s'argumente pas.
 */
export function ellipsePlat(
  out: number[], cx: number, cy: number, rx: number, ry: number, n: number,
  a0 = 0, dir = 1, rot = 0, ferme = false,
): number[] {
  out.length = 0
  const fin = ferme ? n : n - 1
  if (rot === 0) {
    for (let i = 0; i <= fin; i++) {
      const a = a0 + dir * (i / n) * Math.PI * 2
      out.push(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry)
    }
    return out
  }
  const cr = Math.cos(rot)
  const sr = Math.sin(rot)
  for (let i = 0; i <= fin; i++) {
    const a = a0 + dir * (i / n) * Math.PI * 2
    const px = Math.cos(a) * rx
    const py = Math.sin(a) * ry
    out.push(cx + px * cr - py * sr, cy + px * sr + py * cr)
  }
  return out
}

/**
 * NOMBRE DE SEGMENTS d'une ellipse pour une erreur de flèche donnée.
 *
 * Déplacée depuis `main.ts` (`ellipseSegments`), avec son plafond et son
 * plancher. Le plafond de 128 tient l'erreur sous `errPx` jusqu'à un rayon très
 * au-delà de la diagonale d'une fenêtre : il ne mord jamais dans le domaine
 * réel des gestes, il n'est là que pour borner le coût — pas pour arbitrer une
 * qualité, ce qui serait un refus déguisé (leçon n°48).
 */
export function ellipseSegments(rayon: number, errPx: number): number {
  const n = Math.ceil(Math.PI * Math.sqrt(Math.max(rayon, 1) / (2 * errPx)))
  return Math.min(128, Math.max(24, n))
}

/**
 * LE RECTANGLE, par ses deux coins. Densité alignée sur `linePoints` :
 * 16 échantillons par côté, plus le point de fermeture — 65 points pour
 * quatre côtés, et les sommets tombent exactement aux indices 0, 16, 32, 48.
 * C'est ce qui permet à un consommateur de retrouver les coins sans les
 * recalculer.
 */
export function rectPoints(x0: number, y0: number, x1: number, y1: number, press: number): number[][] {
  return polyPoints(
    [[x0, y0, press], [x1, y0, press], [x1, y1, press], [x0, y1, press]],
    true,
    press,
  )
}

/**
 * LE RECTANGLE À COINS ARRONDIS. `r` est écrêté à la moitié du plus petit
 * côté : au-delà, il ne resterait aucun côté droit à raccorder et la forme se
 * croiserait elle-même. `r === 0` retombe sur `rectPoints`, au bit — c'est le
 * court-circuit du neutre, pas un cas particulier bricolé.
 */
export function rectArrondiPoints(
  x0: number, y0: number, x1: number, y1: number, r: number, press: number,
): number[][] {
  const ax = Math.min(x0, x1)
  const ay = Math.min(y0, y1)
  const bx = Math.max(x0, x1)
  const by = Math.max(y0, y1)
  const rr = Math.max(0, Math.min(r, Math.min(bx - ax, by - ay) / 2))
  if (rr === 0) return rectPoints(x0, y0, x1, y1, press)
  const out: number[][] = []
  out.push([ax + rr, ay, press])
  out.push([bx - rr, ay, press])
  // Quatre quarts de cercle, dans l'ordre du parcours : haut-droit, bas-droit,
  // bas-gauche, haut-gauche. `arcPoints` est le seul producteur d'arc.
  const quarts: Array<[number, number, number]> = [
    [bx - rr, ay + rr, -Math.PI / 2],
    [bx - rr, by - rr, 0],
    [ax + rr, by - rr, Math.PI / 2],
    [ax + rr, ay + rr, Math.PI],
  ]
  const cotes: Array<[number, number]> = [
    [bx, by - rr], [ax + rr, by], [ax, ay + rr], [ax + rr, ay],
  ]
  for (let k = 0; k < 4; k++) {
    const [qx, qy, a0] = quarts[k]!
    for (const p of arcPoints(qx, qy, rr, a0, a0 + Math.PI / 2, press)) out.push(p)
    const [sx, sy] = cotes[k]!
    for (const p of linePoints(out[out.length - 1]![0]!, out[out.length - 1]![1]!, sx, sy, press).slice(1)) {
      out.push(p)
    }
  }
  return out
}

/**
 * LE POLYGONE RÉGULIER à `n` côtés, premier sommet à l'angle `rot`. Rayon
 * CIRCONSCRIT (le sommet est à `r` du centre), la convention qu'un modèle
 * emploie quand il dit « un hexagone de rayon 200 ».
 */
export function polygonePoints(
  cx: number, cy: number, r: number, n: number, rot: number, press: number,
): number[][] {
  const c = Math.max(3, Math.min(64, Math.round(n)))
  const sommets: number[][] = []
  for (let i = 0; i < c; i++) {
    const a = rot + (i / c) * Math.PI * 2
    sommets.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, press])
  }
  return polyPoints(sommets, true, press)
}

/** L'ÉTOILE : `n` pointes, rayons extérieur et intérieur ALTERNÉS, donc `2n`
 * sommets. Première pointe à l'angle `rot`. */
export function etoilePoints(
  cx: number, cy: number, rExt: number, rInt: number, n: number, rot: number, press: number,
): number[][] {
  const b = Math.max(3, Math.min(32, Math.round(n)))
  const sommets: number[][] = []
  for (let i = 0; i < b * 2; i++) {
    const a = rot + (i / (b * 2)) * Math.PI * 2
    const r = i % 2 === 0 ? rExt : rInt
    sommets.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, press])
  }
  return polyPoints(sommets, true, press)
}

/**
 * ROTATION d'un nuage de points autour d'un centre. Elle vit ici et pas chez
 * l'appelant parce que c'est de la géométrie, et que trois appelants qui
 * écriraient chacun leur matrice de rotation seraient trois occasions
 * d'inverser un signe. `theta === 0` est un court-circuit qui rend le tableau
 * reçu — donc le neutre ne touche pas un seul bit.
 */
export function tournerPoints(pts: number[][], cx: number, cy: number, theta: number): number[][] {
  if (theta === 0) return pts
  const co = Math.cos(theta)
  const si = Math.sin(theta)
  return pts.map((p) => {
    const dx = p[0]! - cx
    const dy = p[1]! - cy
    return [cx + dx * co - dy * si, cy + dx * si + dy * co, p[2] ?? 0.5]
  })
}
```

- [ ] **Step 4 : relancer le banc**

```bash
npm run banc:primitives
```

Attendu : les cas P2 passent au vert, la contre-preuve de l'aire TOMBE, et le cas 1 reste vert (les fonctions neuves ne touchent pas les quatre déplacées). Ligne de bilan : `── 14 OK · 0 KO · 2 contre-preuve(s), 0 ratée(s)`.

- [ ] **Step 5 : `npm run build`**

```bash
npm run build 2>&1 | grep -E "error|dist/assets/.*\.js"
```

- [ ] **Step 6 : auto-checklist des 6 classes**

1. **Unités (n°50)** — `ellipseSegments` reçoit son `errPx` en PARAMÈTRE au lieu de lire une constante de module : c'était le seul endroit où le déplacement risquait d'emporter une unité (des pixels ÉCRAN) dans un module qui n'en a pas. L'appelant fournit la sienne.
2. **État transitoire (n°49)** — aucun. Les variantes plates écrivent dans un tableau **fourni**, elles n'en retiennent aucun.
3. **TDZ (n°11)** — aucune variable ajoutée à `tools.install` ni à `clearSelection` ; `__primitives` est posé à côté de `__encre`, en toute fin de module.
4. **Boucle de travail de fond (n°33/50)** — rien de fond n'est touché.
5. **Fondu et geste (n°47/41)** — aucun consommateur n'est encore branché : cette tâche n'ajoute que des fonctions non appelées en production.
6. **Vérité document vs état de rendu (n°48/43)** — le banc mesure l'aire et le périmètre **directement** sur les points rendus, sans passer par un pixel ni un mesh.

- [ ] **Step 7 : garde `hot-path-guard`, EN BLOQUANT**

> Relis UNIQUEMENT le diff non committé (`git diff -- src/`). Contexte : trois formes neuves (`rectPoints`, `polygonePoints`, `etoilePoints`), leur variante à coins arrondis, la boîte de geste avec ses modificateurs `carre`/`centre` déplacée depuis `marqueePoly`, et deux variantes PLATES (`rectPlat`, `ellipsePlat`) qui écrivent sans allouer — elles seront consommées par la marquee de sélection, appelée jusqu'à 120 fois par seconde pendant un glisser. Vérifie spécifiquement : (a) que `rectPlat` et `ellipsePlat` n'allouent RIEN (ni tableau, ni objet, ni closure) et rendent bien le tableau reçu ; (b) que `ellipsePlat` avec `rot = 0` prend un chemin qui ne peut pas retourner le signe d'un zéro, et que ce chemin produit exactement la même suite de nombres que la boucle de `marqueePoly` d'aujourd'hui (main.ts:8084-8088) — déroule les deux ; (c) que `boiteDuGeste` reproduit `marqueePoly` (main.ts:8062-8073) au caractère près, y compris le fait de NE PAS normaliser `x0 < x1` ; (d) que `ellipseSegments` déplacée rend exactement la même valeur que celle de `main.ts:8027` pour la même erreur en pixels ; (e) que `rectArrondiPoints` ne peut pas produire de forme auto-sécante au rayon maximal, et que `r = 0` retombe sur `rectPoints` au bit ; (f) qu'aucune de ces fonctions n'est encore appelée depuis un chemin de production. Réponds par une liste fichier:ligne argumentée, ou « RAS ».

- [ ] **Step 8 : commit**

```bash
git add src/primitives.ts src/main.ts bancs/banc-primitives.mjs
git commit -m "$(cat <<'EOM'
Primitives P2 — rectangle, rectangle arrondi, polygone régulier et étoile, plus les variantes PLATES sans allocation pour la marquee

Densité alignée sur `linePoints` : 16 échantillons par côté, sommets aux
indices multiples de 16 — un consommateur retrouve les coins sans les
recalculer. `boiteDuGeste` et `ellipseSegments` sont déplacées depuis
`marqueePoly`, qui les consommera à la tranche P4.

`ellipsePlat` court-circuite `rot === 0` : la version tournée vaut la même
chose pour toute valeur finie, sauf qu'elle peut retourner le SIGNE d'un zéro,
et ces octets-là finissent dans un `Float32Array` que les empreintes lisent
byte à byte (leçon n°76 — le neutre est un court-circuit).

Auto-checklist (protocole §2) : unités — `ellipseSegments` reçoit son erreur
en PARAMÈTRE, le module n'a toujours aucune unité · aucun état, les variantes
plates écrivent dans un tableau fourni · TDZ RAS · aucun travail de fond ·
aucun consommateur branché · mesures d'aire et de périmètre DIRECTES.

Banc : `npm run banc:primitives` — 14 OK · 0 KO · 2 contre-preuves jouées
(carré 100 → aire 10 000 et 65 points à 1e-9 ; polygones à 3/5/6/12 côtés ;
étoile à 5 branches).
Garde `hot-path-guard` : RAS.

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01Ds85RCdcSpgcrgAW9AvUJF
EOM
)"
```

---

## Task 3 (P3) : `bezierPoints` — l'aplatissement, écrit UNE fois

> C'est la tâche qui justifie l'ordre entier. Sans elle, `src/api/chemin.ts` (Task 5) écrit son propre aplatissement de Bézier, et le projet a un quatrième producteur de géométrie le jour même où il vient d'en supprimer trois.

**Files:**
- Modify: `src/primitives.ts` (`TOL_PRIMITIVE`, `bezierPoints`, `bezierQuadPoints`)
- Modify: `bancs/banc-primitives.mjs` (cas 3)

**Interfaces:**
- Consumes: rien (l'aplatissement est autonome).
- Produces:
  ```ts
  /** Tolérance d'aplatissement par défaut, en px de DESSIN. */
  export const TOL_PRIMITIVE = 0.02
  /** Cubique. Le premier point est INCLUS. */
  export function bezierPoints(
    x0: number, y0: number, c1x: number, c1y: number, c2x: number, c2y: number,
    x1: number, y1: number, press: number, tol?: number,
  ): number[][]
  /** Quadratique — élevée en cubique, donc un seul aplatisseur. */
  export function bezierQuadPoints(
    x0: number, y0: number, qx: number, qy: number, x1: number, y1: number,
    press: number, tol?: number,
  ): number[][]
  ```

---

- [ ] **Step 1 : écrire le cas 3 du banc, qui échoue**

L'oracle d'un aplatissement est sa **flèche** : la plus grande distance entre la courbe vraie et la polyligne qui la remplace. Le banc la mesure sur 200 courbes tirées au hasard, avec le même générateur pseudo-aléatoire que le semis — `mulberry32`, déterministe, donc un échec est rejouable.

Dans `bancs/banc-primitives.mjs`, ajouter un quatrième bloc :

```js
  /* ── CAS 3 : l'aplatissement de Bézier, mesuré à la FLÈCHE ── */
  {
    const { page, erreurs, fermer } = await ouvrir({ query: '?seed=1' })
    try {
      const mesure = await page.evaluate(() => {
        const P = window.__primitives
        // mulberry32, comme `src/seed.ts` : même graine, même tirage, donc un
        // échec se rejoue à l'identique au lieu de disparaître au run suivant.
        const rnd = ((a) => () => {
          a |= 0
          a = (a + 0x6d2b79f5) | 0
          let t = Math.imul(a ^ (a >>> 15), 1 | a)
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296
        })(20260902)
        const tol = P.TOL_PRIMITIVE
        /** La courbe VRAIE, échantillonnée très finement — l'oracle. */
        const surCourbe = (p, t) => {
          const u = 1 - t
          return [
            u * u * u * p[0] + 3 * u * u * t * p[2] + 3 * u * t * t * p[4] + t * t * t * p[6],
            u * u * u * p[1] + 3 * u * u * t * p[3] + 3 * u * t * t * p[5] + t * t * t * p[7],
          ]
        }
        let pireFleche = 0
        let pirePoints = 0
        let totalPoints = 0
        for (let k = 0; k < 200; k++) {
          const p = []
          for (let i = 0; i < 8; i++) p.push((rnd() - 0.5) * 1200)
          const plat = P.bezierPoints(p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7], 0.5)
          totalPoints += plat.length
          if (plat.length > pirePoints) pirePoints = plat.length
          // Pour 2 000 points de la courbe vraie, la distance au SEGMENT le plus
          // proche de la polyligne. Mesurer point à point comparerait deux
          // paramétrages, pas deux formes (leçon n°85).
          for (let s = 0; s <= 2000; s++) {
            const [qx, qy] = surCourbe(p, s / 2000)
            let d = Infinity
            for (let i = 0; i < plat.length - 1; i++) {
              const ax = plat[i][0]
              const ay = plat[i][1]
              const dx = plat[i + 1][0] - ax
              const dy = plat[i + 1][1] - ay
              const l2 = dx * dx + dy * dy
              const u = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((qx - ax) * dx + (qy - ay) * dy) / l2))
              const e = Math.hypot(qx - (ax + dx * u), qy - (ay + dy * u))
              if (e < d) d = e
            }
            if (d > pireFleche) pireFleche = d
          }
        }
        // La quadratique EST une cubique élevée en degré : les deux chemins
        // doivent rendre les mêmes octets, sinon il y a deux aplatisseurs.
        const q = P.bezierQuadPoints(0, 0, 300, -400, 600, 0, 0.5)
        const c = P.bezierPoints(0, 0, 200, -800 / 3, 400, -800 / 3, 600, 0, 0.5)
        const memes = q.length === c.length && q.every((pt, i) =>
          pt[0] === c[i][0] && pt[1] === c[i][1] && pt[2] === c[i][2])
        return { pireFleche, pirePoints, moyPoints: totalPoints / 200, tol, memes }
      })
      j.cas('P3 · la flèche maximale reste sous la tolérance, sur 200 courbes tirées au hasard',
        `≤ ${mesure.tol} px de dessin`,
        `flèche max ${mesure.pireFleche.toExponential(3)} · tolérance ${mesure.tol}`,
        mesure.pireFleche <= mesure.tol)
      j.cas('P3 · l’aplatissement reste BORNÉ (il ne subdivise pas indéfiniment)',
        'pire cas ≤ 2 048 points · moyenne ≤ 400',
        `pire ${mesure.pirePoints} · moyenne ${mesure.moyPoints.toFixed(1)}`,
        mesure.pirePoints <= 2048 && mesure.moyPoints <= 400)
      j.cas('P3 · une quadratique est une CUBIQUE élevée en degré — un seul aplatisseur, octets identiques',
        'les deux chemins rendent les mêmes points', String(mesure.memes), mesure.memes === true)
      j.cas('contre-preuve · « la flèche serait sous le millième de la tolérance » doit TOMBER',
        `≤ ${mesure.tol / 1000}`, `flèche max ${mesure.pireFleche.toExponential(3)}`,
        mesure.pireFleche <= mesure.tol / 1000, { contrePreuve: true })
      j.cas('page saine (bézier)', '0 erreur JS', String(erreurs.length), erreurs.length === 0)
    } finally { await fermer() }
  }
```

- [ ] **Step 2 : lancer et constater l'échec**

```bash
npm run banc:primitives
```

Attendu : rouge — `P.bezierPoints is not a function`.

- [ ] **Step 3 : écrire l'aplatissement dans `src/primitives.ts`**

```ts
/**
 * TOLÉRANCE D'APLATISSEMENT PAR DÉFAUT, en px de DESSIN.
 *
 * Même doctrine que `TOL_DESSIN` de `src/texte.ts` (0,004 px de dessin, la
 * finesse à laquelle les contours de fonte sont aplatis) : une tolérance se
 * dit en unités de LONGUEUR, jamais en profondeur de subdivision. Une
 * profondeur est un réglage sans signification — on ne sait pas ce qu'elle
 * garantit ; une longueur se mesure au banc, et c'est exactement ce que fait
 * le cas 3.
 *
 * 0,02 et non 0,004 : un contour de glyphe est agrandi jusqu'à des corps de
 * 800 px, une courbe de dessin vit à sa taille. Le facteur cinq se paie en
 * points, et le banc mesure les deux (flèche ET compte).
 */
export const TOL_PRIMITIVE = 0.02

/** Profondeur de garde de la subdivision. À 24, une courbe est coupée en
 * 16,7 millions de morceaux au pire : la borne n'existe que pour qu'une
 * entrée adverse (points infinis, NaN filtrés en amont) ne fasse pas déborder
 * la pile — jamais pour arbitrer une qualité, ce qui serait un refus déguisé
 * (leçon n°48). Le banc prouve que le domaine réel reste très en deçà. */
const PROFONDEUR_MAX = 24

/**
 * APLATISSEMENT D'UNE CUBIQUE PAR SUBDIVISION ADAPTATIVE À LA PLATITUDE.
 *
 * Le critère est la distance des deux points de contrôle à la corde : tant
 * qu'elle dépasse la tolérance, on coupe en deux par de Casteljau (des
 * moyennes, donc exact en binaire à l'arrondi près) et on recommence. Là où la
 * courbe est droite, un seul segment ; là où elle tourne, autant qu'il faut.
 * C'est ce que « adaptatif à la courbure » veut dire, et c'est ce qui rend le
 * nombre de points proportionnel à ce qu'on voit plutôt qu'à la longueur.
 *
 * LE PREMIER POINT EST INCLUS. Un appelant qui enchaîne des segments jette le
 * premier point de chaque suivant (`.slice(1)`) — c'est explicite chez lui, là
 * où une omission ici serait un piège silencieux pour le premier segment d'un
 * chemin.
 */
export function bezierPoints(
  x0: number, y0: number, c1x: number, c1y: number, c2x: number, c2y: number,
  x1: number, y1: number, press: number, tol = TOL_PRIMITIVE,
): number[][] {
  const out: number[][] = [[x0, y0, press]]
  const t2 = tol * tol
  const sub = (
    ax: number, ay: number, bx: number, by: number,
    cx: number, cy: number, dx: number, dy: number, prof: number,
  ): void => {
    const ux = dx - ax
    const uy = dy - ay
    const d1 = Math.abs((bx - dx) * uy - (by - dy) * ux)
    const d2 = Math.abs((cx - dx) * uy - (cy - dy) * ux)
    const somme = d1 + d2
    // `somme² ≤ tol² · |corde|²` : la forme sans division du test de platitude
    // classique. Une division par une corde nulle rendrait NaN et la
    // subdivision ne s'arrêterait jamais — d'où la forme multipliée, et le
    // garde de profondeur qui la double.
    if (somme * somme <= t2 * (ux * ux + uy * uy) || prof >= PROFONDEUR_MAX) {
      out.push([dx, dy, press])
      return
    }
    const abx = (ax + bx) / 2, aby = (ay + by) / 2
    const bcx = (bx + cx) / 2, bcy = (by + cy) / 2
    const cdx = (cx + dx) / 2, cdy = (cy + dy) / 2
    const mx = (abx + bcx) / 2, my = (aby + bcy) / 2
    const nx = (bcx + cdx) / 2, ny = (bcy + cdy) / 2
    const ox = (mx + nx) / 2, oy = (my + ny) / 2
    sub(ax, ay, abx, aby, mx, my, ox, oy, prof + 1)
    sub(ox, oy, nx, ny, cdx, cdy, dx, dy, prof + 1)
  }
  sub(x0, y0, c1x, c1y, c2x, c2y, x1, y1, 0)
  return out
}

/**
 * APLATISSEMENT D'UNE QUADRATIQUE — par ÉLÉVATION DE DEGRÉ, jamais par un
 * second aplatisseur.
 *
 * Une quadratique EST une cubique : `c1 = p0 + 2/3·(q − p0)`,
 * `c2 = p1 + 2/3·(q − p1)`, exactement, sans approximation. Lui écrire son
 * propre critère de platitude aurait été un second producteur de la même
 * chose — le défaut que ce module entier existe pour fermer (leçon n°66). Le
 * banc le prouve : les deux chemins rendent les MÊMES octets.
 */
export function bezierQuadPoints(
  x0: number, y0: number, qx: number, qy: number, x1: number, y1: number,
  press: number, tol = TOL_PRIMITIVE,
): number[][] {
  return bezierPoints(
    x0, y0,
    x0 + (2 / 3) * (qx - x0), y0 + (2 / 3) * (qy - y0),
    x1 + (2 / 3) * (qx - x1), y1 + (2 / 3) * (qy - y1),
    x1, y1, press, tol,
  )
}
```

- [ ] **Step 4 : relancer le banc**

```bash
npm run banc:primitives
```

Attendu : `── 18 OK · 0 KO · 3 contre-preuve(s), 0 ratée(s)` et `✓ vert`. La flèche mesurée doit être **strictement inférieure** à 0,02 — si elle l'égale exactement, le critère de platitude est plus lâche que ce qu'il promet : relire la formule avant de conclure.

- [ ] **Step 5 : `npm run build`**

```bash
npm run build 2>&1 | grep -E "error|dist/assets/.*\.js"
```

- [ ] **Step 6 : auto-checklist des 6 classes**

1. **Unités (n°50)** — `TOL_PRIMITIVE` est en px de DESSIN et son doc-comment le dit, avec la comparaison chiffrée à `TOL_DESSIN` du texte. Le test de platitude compare `somme²` à `tol² · |corde|²` : les deux membres sont des longueurs au carré, dans la même unité.
2. **État transitoire (n°49)** — aucun. `bezierPoints` est sans mémoire ; sa récursion ne porte qu'une profondeur locale.
3. **TDZ (n°11)** — aucune variable de module ajoutée.
4. **Boucle de travail de fond (n°33/50)** — la récursion est bornée deux fois : par le critère de platitude ET par `PROFONDEUR_MAX`. Une corde nulle ne peut pas la faire diverger, parce que le test est écrit sans division. À dérouler explicitement dans le prompt de la garde.
5. **Fondu et geste (n°47/41)** — aucun consommateur branché.
6. **Vérité document vs état de rendu (n°48/43)** — la flèche se mesure contre la courbe VRAIE évaluée analytiquement, pas contre un rendu.

- [ ] **Step 7 : garde `hot-path-guard`, EN BLOQUANT**

> Relis UNIQUEMENT le diff non committé (`git diff -- src/`). Contexte : un aplatissement de Bézier par subdivision adaptative dans `src/primitives.ts`, avec sa tolérance en px de dessin et une élévation de degré pour la quadratique. Vérifie spécifiquement : (a) que la récursion ne peut PAS diverger — déroule le cas d'une corde de longueur nulle (points de départ et d'arrivée confondus, points de contrôle éloignés), celui de points de contrôle colinéaires, et celui d'une courbe en boucle ; dis si `PROFONDEUR_MAX` est atteint dans un cas du domaine réel ; (b) que le test de platitude compare bien deux grandeurs de même unité, et qu'il ne contient aucune division ; (c) que `bezierQuadPoints` n'introduit aucun second critère de platitude et que son élévation de degré est exacte (déroule l'algèbre) ; (d) que le nombre de points rendus est borné pour une entrée adverse ; (e) qu'aucune de ces fonctions n'est appelée depuis un chemin de production dans ce diff. Réponds par une liste fichier:ligne argumentée, ou « RAS ».

- [ ] **Step 8 : commit**

```bash
git add src/primitives.ts bancs/banc-primitives.mjs
git commit -m "$(cat <<'EOM'
Primitives P3 — bezierPoints : l'aplatissement adaptatif écrit UNE fois, tolérance en px de dessin, quadratique par élévation de degré

C'est la tranche qui justifie l'ordre du chantier : sans elle, le parseur de
chemins SVG de l'API écrivait son propre aplatissement, et le projet gagnait
un quatrième producteur de géométrie le jour même où il venait d'en supprimer
trois.

La tolérance se dit en LONGUEUR (0,02 px de dessin, doctrine `TOL_DESSIN` du
texte) et jamais en profondeur de subdivision : une profondeur ne garantit
rien de mesurable. Le test de platitude est écrit SANS division — une corde
nulle rendrait NaN et la subdivision ne s'arrêterait jamais.

Auto-checklist (protocole §2) : unités — deux longueurs au carré comparées ·
aucun état · TDZ RAS · récursion bornée DEUX fois (platitude + profondeur),
divergence impossible sur corde nulle · aucun consommateur branché · flèche
mesurée contre la courbe VRAIE évaluée analytiquement.

Banc : `npm run banc:primitives` — 18 OK · 0 KO · 3 contre-preuves jouées ;
flèche maximale sous 0,02 px de dessin sur 200 courbes tirées par mulberry32
(déterministe, donc rejouable), et quadratique bit-identique à sa cubique.
Garde `hot-path-guard` : RAS.

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01Ds85RCdcSpgcrgAW9AvUJF
EOM
)"
```

---

## Task 4 : squelette de la façade — schémas, validation, file, hôte, badge

**Files:**
- Create: `src/api/schema.ts`, `src/api/valider.ts`, `src/api/file.ts`, `src/api/perf.ts`, `src/api/badge.ts`, `src/api/hote.ts`, `src/api/index.ts`, `src/api/commandes/session.ts`, `src/api/commandes/meta.ts`
- Create: `bancs/banc-api.mjs`
- Modify: `index.html` (CSS près de la ligne 1858, DOM près de la ligne 5007)
- Modify: `src/main.ts:22957` (construction de l'hôte et appel de `creerApi`, juste avant l'exposition de `__encre`)
- Modify: `package.json` (script `banc:api`)

**Interfaces:**
- Consumes: `gestureActive()` (`src/main.ts:6495`), `strokes: StrokeRec[]`, `stack: LayerStack`, `camera: Camera`, `app.ticker`, `UPDATE_PRIORITY` (déjà importé, cf. `src/main.ts:20019`).
- Produces:
  ```ts
  export type CodeErreur = 'entree-invalide' | 'inconnu' | 'verrou' | 'budget' | 'annule' | 'interne'
  export interface ApiErreur { code: CodeErreur; message: string; detail?: unknown }
  export type Reponse<S = unknown> = { ok: true; sortie: S } | { ok: false; erreur: ApiErreur }
  export type Schema = /* cf. Step 3 */
  export interface Commande<E, S> { /* cf. Step 3 */ }
  export interface FileCommandes { /* cf. Step 7 */ }
  export interface ApiHote { /* cf. Step 9 */ }
  export interface EncreApi {
    version: string
    appeler(nom: string, entree?: unknown): Promise<Reponse>
    schemas(): Record<string, { entree: Schema; description: string; mutante: boolean }>
    aide(nom: string): string | null
    etat(): EtatApi
    drainer(nowMs: number): void
  }
  export function creerApi(hote: ApiHote): EncreApi
  ```

---

- [ ] **Step 1 : écrire le cas de banc qui échoue — `window.encre` n'existe pas**

Créer `bancs/banc-api.mjs` avec le squelette complet. Il ouvre **sans `?ro`** (⚠️ `main.ts:17851` teste `params.has('ro')`, pas sa valeur : `?ro=0` mettrait la page en LECTURE SEULE) et **avec `?seed=1`** pour les cas qui dessinent (`?seed=N ≥ 1` coupe la persistance, cf. `bancs/pilote.mjs` — c'est le seul régime où un banc peut écrire sans toucher au document de Reda).

```js
/**
 * BANC — L'API INTERNE (`window.encre`), sous-projet 1.
 *
 * Il grandit tranche par tranche (T1 → T7). Deux règles héritées du harnais :
 * une LIGNE par cas, et une contre-preuve qui doit TOMBER — sinon `bilan()`
 * refuse de conclure vert (leçon n°95).
 *
 * ⚠️ OUVERTURE SANS `?ro` : `main.ts` teste `params.has('ro')` et non sa
 * valeur, donc `?ro=0` passerait la page en lecture seule et le cas de
 * persistance du kit de style (T6) mesurerait un refus d'écriture au lieu d'un
 * aller-retour disque. `?seed=1` coupe la persistance pour tout le reste.
 */
import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'

/** Un appel de la façade, depuis la page, rendu tel quel au banc. */
const appeler = (page, nom, entree) =>
  page.evaluate(
    ([n, e]) => window.encre.appeler(n, e),
    [nom, entree ?? {}],
  )

await jouer('BANC — API interne window.encre', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1' })
  try {
    /* ─────────────────────────── T1 — la façade existe ─────────────────── */
    const version = await page.evaluate(() =>
      typeof window.encre === 'object' && window.encre !== null ? window.encre.version : null)
    j.cas('la façade est exposée et versionnée',
      'window.encre.version = "1"', String(version), version === '1')

    const sonde = await page.evaluate(() =>
      typeof window.__encre === 'object' && window.__encre !== null)
    j.cas('la sonde de debug __encre COEXISTE avec la façade',
      'true', String(sonde), sonde === true)

    const v = await appeler(page, 'api.version')
    j.cas('api.version répond une enveloppe { ok, sortie }',
      'ok true · sortie.version "1"',
      `ok ${v.ok} · ${JSON.stringify(v.sortie ?? v.erreur)}`,
      v.ok === true && v.sortie.version === '1')

    const inconnu = await appeler(page, 'api.nexistepas')
    j.cas('une commande inconnue rend une erreur TYPÉE, jamais une exception',
      'ok false · code "inconnu"',
      `ok ${inconnu.ok} · code ${inconnu.erreur?.code}`,
      inconnu.ok === false && inconnu.erreur.code === 'inconnu')

    const malForme = await appeler(page, 'session.rythme', { rythme: 'galop' })
    j.cas('une entrée hors du schéma rend « entree-invalide » qui NOMME le champ',
      'code "entree-invalide" · message contenant "rythme"',
      `code ${malForme.erreur?.code} · ${malForme.erreur?.message}`,
      malForme.ok === false && malForme.erreur.code === 'entree-invalide' &&
        malForme.erreur.message.includes('rythme'))

    const cleEnTrop = await appeler(page, 'session.rythme', { rythme: 'instant', vitesee: 1 })
    j.cas('les schémas sont FERMÉS : une clé inconnue est refusée et nommée',
      'code "entree-invalide" · message contenant "vitesee"',
      `code ${cleEnTrop.erreur?.code} · ${cleEnTrop.erreur?.message}`,
      cleEnTrop.ok === false && cleEnTrop.erreur.message.includes('vitesee'))

    const schemas = await appeler(page, 'api.schemas')
    const nbSchemas = schemas.ok ? Object.keys(schemas.sortie.schemas).length : 0
    j.cas('api.schemas rend la table complète des commandes',
      'au moins 5 commandes en T1', String(nbSchemas), nbSchemas >= 5)

    const raccourci = await page.evaluate(() => window.encre.api.version())
    j.cas('les raccourcis par famille passent par la MÊME porte que `appeler`',
      'encre.api.version() rend la même enveloppe',
      JSON.stringify(raccourci),
      raccourci.ok === true && raccourci.sortie.version === '1')

    /* ── LE BADGE : apparition, compte, disparition, « Couper » ── */
    const badgeAuRepos = await page.evaluate(() =>
      document.getElementById('pilotage')?.hidden ?? null)
    j.cas('au repos, le badge « Pilotage » est masqué',
      'hidden true', String(badgeAuRepos), badgeAuRepos === true)

    /**
     * LE GESTE RÉEL BLOQUE LE DRAINAGE. On laisse un geste EN COURS (pointeur
     * non relâché), on soumet, on laisse passer des frames : rien ne doit
     * s'exécuter et le badge doit apparaître avec son compte.
     */
    await geste(cdp, segment(300, 300, 600, 300), { type: 'pen', sansRelache: true })
    const promesse = page.evaluate(() => {
      window.__bancPromesse = window.encre.appeler('session.etat')
      return true
    })
    await promesse
    await frame(page, 6)
    const pendantGeste = await page.evaluate(() => ({
      hidden: document.getElementById('pilotage')?.hidden ?? null,
      texte: document.getElementById('pilotage-texte')?.textContent ?? '',
      etat: window.encre.etat(),
    }))
    j.cas('un geste réel EN COURS suspend le drainage (la file garde sa commande)',
      'enAttente ≥ 1 · framesSautees ≥ 1',
      `enAttente ${pendantGeste.etat.file.enAttente} · framesSautees ${pendantGeste.etat.file.framesSautees}`,
      pendantGeste.etat.file.enAttente >= 1 && pendantGeste.etat.file.framesSautees >= 1)
    j.cas('le badge « Pilotage » apparaît dès que la file n’est pas vide, avec son compte',
      'visible · texte contenant "Pilotage · 1"',
      `hidden ${pendantGeste.hidden} · « ${pendantGeste.texte} »`,
      pendantGeste.hidden === false && pendantGeste.texte.includes('Pilotage · 1'))
    j.cas('contre-preuve · « la file draine malgré le geste » doit TOMBER',
      'enAttente 0 pendant le geste', `enAttente ${pendantGeste.etat.file.enAttente}`,
      pendantGeste.etat.file.enAttente === 0, { contrePreuve: true })

    /* relâché : la file repart, la promesse se résout, le badge s'efface */
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased', x: 600, y: 300, button: 'left', buttons: 0,
      clickCount: 1, pointerType: 'pen', force: 0,
    })
    await frame(page, 6)
    const apres = await page.evaluate(async () => ({
      resolue: await window.__bancPromesse,
      hidden: document.getElementById('pilotage')?.hidden ?? null,
      etat: window.encre.etat(),
    }))
    j.cas('au relâché, la file reprend et la promesse se résout',
      'ok true · enAttente 0',
      `ok ${apres.resolue.ok} · enAttente ${apres.etat.file.enAttente}`,
      apres.resolue.ok === true && apres.etat.file.enAttente === 0)
    j.cas('le badge disparaît quand la file se vide (jamais d’état sans sortie ni indicateur)',
      'hidden true', String(apres.hidden), apres.hidden === true)

    j.cas('page saine', '0 erreur JS remontée',
      erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
  } finally {
    await fermer()
  }
})
```

Ajouter le script dans `package.json`, à la suite de `"banc:loupes-orphelines"` :

```json
    "banc:api": "node bancs/banc-api.mjs"
```

- [ ] **Step 2 : lancer le banc et constater l'échec**

```bash
npm run dev &   # laisser tourner ; le harnais attend http://localhost:5173
npm run banc:api
```

Attendu : **rouge**, sur le premier cas — `la façade est exposée et versionnée | window.encre.version = "1" | null | KO`, puis une cascade d'exceptions `Cannot read properties of undefined (reading 'appeler')` capturées par `jouer`. Code de sortie 1.

- [ ] **Step 3 : écrire `src/api/schema.ts`**

```ts
/**
 * LES SCHÉMAS DE LA FAÇADE — source UNIQUE.
 *
 * Ils servent trois consommateurs : la validation d'entrée (`valider.ts`),
 * `api.schemas` (ce que le sous-projet 2 donnera à Claude comme définitions
 * d'outils) et `api.aide`. Écrits une fois, jamais traduits : une seconde
 * description des mêmes commandes divergerait au premier ajout (leçon n°79 —
 * dériver de la structure, jamais réénumérer).
 *
 * Ils sont FERMÉS par construction : une clé absente de `champs` est une
 * erreur qui la NOMME. Un modèle qui invente `opacité` au lieu d'`opacite`
 * doit l'apprendre du message, pas d'un silence.
 */

export type CodeErreur =
  | 'entree-invalide'
  | 'inconnu'
  | 'verrou'
  | 'budget'
  | 'annule'
  | 'interne'

export interface ApiErreur {
  code: CodeErreur
  message: string
  detail?: unknown
}

export type Reponse<S = unknown> =
  | { ok: true; sortie: S }
  | { ok: false; erreur: ApiErreur }

/** Fabrique la seule forme d'échec que la façade laisse sortir. */
export function erreur(code: CodeErreur, message: string, detail?: unknown): ApiErreur {
  return detail === undefined ? { code, message } : { code, message, detail }
}

export type Schema =
  | { t: 'nombre'; min?: number; max?: number; entier?: boolean }
  | { t: 'texte'; max?: number; motif?: string }
  | { t: 'booleen' }
  | { t: 'enum'; valeurs: readonly string[] }
  | { t: 'liste'; de: Schema; min?: number; max?: number }
  | { t: 'objet'; champs: Readonly<Record<string, Schema>>; requis: readonly string[] }
  | { t: 'union'; de: readonly Schema[] }
  /** Nombre OU liste de paires `[t, p]` OU raccourci nommé — le profil de
   * pression, seule forme qui ne se dit pas dans les briques ci-dessus. */
  | { t: 'pression' }

/** LE CADRE — toute commande géométrique en porte un. */
export type Cadre =
  | { type: 'repere'; id: number }
  | { type: 'boite'; x: number; y: number; w: number; h: number; nd?: number }
  | { type: 'vue' }

/**
 * LE CADRE RÉSOLU — ce que `cadre.ts` en fait, et la seule forme que le reste
 * de la façade manipule.
 *
 * ⚠️ UNITÉS (leçon n°50). Trois référentiels cohabitent ici et chacun est
 * nommé : `xm/ym/wm/hm` sont en unités MONDE du nœud `nd` ; `u` est le facteur
 * monde-par-unité-de-cadre ; les coordonnées de CADRE valent 0..1000 en
 * largeur et 0..`hUnites` en hauteur. `drawZoom` est le zoom de DESSIN qu'un
 * trait posé dans ce cadre portera — il vaut `1000 / wm` par construction,
 * c'est-à-dire l'inverse de `u` : **une unité de cadre = un pixel de dessin**,
 * ce qui fait que `taille: 6` veut dire « 6 unités de cadre » sans conversion.
 */
export interface CadreResolu {
  nd: number
  xm: number
  ym: number
  u: number
  /** Angle du cadre, en radians, au sens de `camera.angle`. */
  a: number
  wm: number
  hm: number
  hUnites: number
  drawZoom: number
}

/** Une commande de la façade. `E` = entrée validée, `S` = sortie JSON. */
export interface Commande<E, S> {
  nom: string
  /** Mutante = elle change le document, donc elle rend un `opId` et alimente
   * le lot ouvert. Les lectures ne passent PAS par l'historique. */
  mutante: boolean
  entree: Schema
  description: string
  /** Exécution ATOMIQUE : rend la sortie ou jette une `ApiErreur`. */
  executer?(e: E): S
  /**
   * Exécution DÉCOUPABLE. `pas(finMs)` travaille jusqu'à la borne et rend
   * `true` quand il n'y a plus rien à faire.
   *
   * ⚠️ LE GRAIN DE REPRISE EST LE CHEMIN, jamais un morceau de chemin : un
   * `addStroke` ne se coupe pas en deux, et un chemin est borné à 4 096 points
   * par le parseur. Une reprise à l'intérieur d'un trait laisserait un
   * enregistrement à moitié écrit dans le document.
   */
  demarrer?(e: E): { pas(finMs: number): boolean; sortie(): S }
}

const VIDE: Schema = { t: 'objet', champs: {}, requis: [] }

/** Le cadre, en schéma. Réutilisé par toutes les commandes géométriques. */
export const S_CADRE: Schema = {
  t: 'union',
  de: [
    { t: 'objet', champs: { type: { t: 'enum', valeurs: ['repere'] }, id: { t: 'nombre', entier: true, min: 0 } }, requis: ['type', 'id'] },
    {
      t: 'objet',
      champs: {
        type: { t: 'enum', valeurs: ['boite'] },
        x: { t: 'nombre' }, y: { t: 'nombre' },
        w: { t: 'nombre', min: 1e-300 }, h: { t: 'nombre', min: 1e-300 },
        nd: { t: 'nombre', entier: true, min: 0 },
      },
      requis: ['type', 'x', 'y', 'w', 'h'],
    },
    { t: 'objet', champs: { type: { t: 'enum', valeurs: ['vue'] } }, requis: ['type'] },
  ],
}

/**
 * LA TABLE. Une entrée par commande ; elle est remplie tranche par tranche.
 * `mutante` y figure parce que c'est ce que le sous-projet 2 lira pour décider
 * s'il faut demander une confirmation avant d'appeler.
 */
export const SCHEMAS: Record<string, { entree: Schema; description: string; mutante: boolean }> = {
  'api.version': {
    entree: VIDE,
    description: 'Version de la façade et build de l’application.',
    mutante: false,
  },
  'api.schemas': {
    entree: VIDE,
    description: 'Tous les schémas d’entrée, prêts à servir de définitions d’outils.',
    mutante: false,
  },
  'api.aide': {
    entree: { t: 'objet', champs: { commande: { t: 'texte', max: 64 } }, requis: ['commande'] },
    description: 'Documentation courte d’une commande.',
    mutante: false,
  },
  'session.cadre': {
    entree: { t: 'objet', champs: { cadre: S_CADRE }, requis: ['cadre'] },
    description:
      'Fixe le cadre de travail par défaut et rend son mapping : boîte monde, unités, nœud. 1000 unités = la largeur du cadre.',
    mutante: false,
  },
  'session.rythme': {
    entree: {
      t: 'objet',
      champs: {
        rythme: { t: 'enum', valeurs: ['instant', 'vivant'] },
        vitesse: { t: 'nombre', min: 50, max: 20000 },
      },
      requis: ['rythme'],
    },
    description:
      'instant = chaque chemin est posé d’un bloc ; vivant = le trait se dessine à une vitesse humaine (unités par seconde, défaut 1500).',
    mutante: false,
  },
  'session.etat': {
    entree: VIDE,
    description: 'File, badge, lot ouvert, cadre courant, rythme, clients connectés.',
    mutante: false,
  },
}
```

- [ ] **Step 4 : écrire `src/api/valider.ts`**

```ts
import { erreur, type ApiErreur, type Schema } from './schema'

/**
 * VALIDATION MAISON, SCHÉMAS FERMÉS.
 *
 * Pas de dépendance : un validateur JSON Schema tiers pèserait plus lourd que
 * tout ce sous-projet et n'aurait rien de mieux à dire. Ce qui compte ici,
 * c'est le MESSAGE — un modèle qui se trompe de clé doit lire laquelle et où,
 * pas « invalid input ».
 *
 * Le chemin du champ fautif est construit à la descente (`chemins[0].d`), et
 * il est le seul détail que le message porte en plus de la règle violée.
 */

/** Le raccourci nommé du profil de pression, et le seul. */
export const PROFILS_NOMMES: Readonly<Record<string, ReadonlyArray<readonly [number, number]>>> = {
  'fin>plein>fin': [[0, 0.3], [0.5, 1], [1, 0.3]],
  'plein>fin': [[0, 1], [1, 0.3]],
  'fin>plein': [[0, 0.3], [1, 1]],
}

export type Verdict = { ok: true; valeur: unknown } | { ok: false; erreur: ApiErreur }

function refus(chemin: string, quoi: string): Verdict {
  return { ok: false, erreur: erreur('entree-invalide', `${chemin || 'entrée'} : ${quoi}`) }
}

export function valider(s: Schema, v: unknown, chemin = ''): Verdict {
  switch (s.t) {
    case 'nombre': {
      if (typeof v !== 'number' || !Number.isFinite(v)) return refus(chemin, 'un nombre fini est attendu')
      if (s.entier === true && !Number.isInteger(v)) return refus(chemin, 'un entier est attendu')
      if (s.min !== undefined && v < s.min) return refus(chemin, `au moins ${s.min} (reçu ${v})`)
      if (s.max !== undefined && v > s.max) return refus(chemin, `au plus ${s.max} (reçu ${v})`)
      return { ok: true, valeur: v }
    }
    case 'texte': {
      if (typeof v !== 'string') return refus(chemin, 'un texte est attendu')
      if (s.max !== undefined && v.length > s.max) return refus(chemin, `au plus ${s.max} caractères (reçu ${v.length})`)
      if (s.motif !== undefined && !new RegExp(s.motif).test(v)) return refus(chemin, `ne correspond pas à ${s.motif}`)
      return { ok: true, valeur: v }
    }
    case 'booleen':
      return typeof v === 'boolean' ? { ok: true, valeur: v } : refus(chemin, 'un booléen est attendu')
    case 'enum':
      return typeof v === 'string' && s.valeurs.includes(v)
        ? { ok: true, valeur: v }
        : refus(chemin, `l’une de ces valeurs : ${s.valeurs.join(', ')} (reçu ${JSON.stringify(v)})`)
    case 'liste': {
      if (!Array.isArray(v)) return refus(chemin, 'une liste est attendue')
      if (s.min !== undefined && v.length < s.min) return refus(chemin, `au moins ${s.min} élément(s) (reçu ${v.length})`)
      if (s.max !== undefined && v.length > s.max) return refus(chemin, `au plus ${s.max} élément(s) (reçu ${v.length})`)
      const out: unknown[] = []
      for (let i = 0; i < v.length; i++) {
        const r = valider(s.de, v[i], `${chemin}[${i}]`)
        if (!r.ok) return r
        out.push(r.valeur)
      }
      return { ok: true, valeur: out }
    }
    case 'objet': {
      if (typeof v !== 'object' || v === null || Array.isArray(v)) return refus(chemin, 'un objet est attendu')
      const src = v as Record<string, unknown>
      // FERMÉ : la clé inconnue est nommée, et les clés connues sont listées.
      for (const cle of Object.keys(src)) {
        if (!(cle in s.champs)) {
          const connues = Object.keys(s.champs).join(', ')
          return refus(chemin ? `${chemin}.${cle}` : cle,
            `clé inconnue — les clés acceptées ici sont : ${connues || '(aucune)'}`)
        }
      }
      const out: Record<string, unknown> = {}
      for (const cle of s.requis) {
        if (src[cle] === undefined) return refus(chemin ? `${chemin}.${cle}` : cle, 'champ obligatoire absent')
      }
      for (const [cle, sousSchema] of Object.entries(s.champs)) {
        if (src[cle] === undefined) continue
        const r = valider(sousSchema, src[cle], chemin ? `${chemin}.${cle}` : cle)
        if (!r.ok) return r
        out[cle] = r.valeur
      }
      return { ok: true, valeur: out }
    }
    case 'union': {
      for (const membre of s.de) {
        const r = valider(membre, v, chemin)
        if (r.ok) return r
      }
      return refus(chemin, 'aucune des formes acceptées ne correspond')
    }
    case 'pression': {
      if (typeof v === 'number') {
        return v >= 0 && v <= 1 ? { ok: true, valeur: v } : refus(chemin, 'une pression est entre 0 et 1')
      }
      if (typeof v === 'string') {
        return v in PROFILS_NOMMES
          ? { ok: true, valeur: v }
          : refus(chemin, `profil nommé inconnu — connus : ${Object.keys(PROFILS_NOMMES).join(', ')}`)
      }
      if (!Array.isArray(v)) return refus(chemin, 'un nombre, un profil nommé ou une liste de paires [t, p]')
      let tPrec = -1
      for (let i = 0; i < v.length; i++) {
        const paire: unknown = v[i]
        if (!Array.isArray(paire) || paire.length !== 2) return refus(`${chemin}[${i}]`, 'une paire [t, p] est attendue')
        const [t, p] = paire as [unknown, unknown]
        if (typeof t !== 'number' || typeof p !== 'number' || !Number.isFinite(t) || !Number.isFinite(p)) {
          return refus(`${chemin}[${i}]`, 'deux nombres finis sont attendus')
        }
        if (t < 0 || t > 1) return refus(`${chemin}[${i}][0]`, 't est entre 0 et 1')
        if (p < 0 || p > 1) return refus(`${chemin}[${i}][1]`, 'p est entre 0 et 1')
        if (t <= tPrec) return refus(`${chemin}[${i}][0]`, 't doit croître strictement le long du chemin')
        tPrec = t
      }
      return v.length >= 1 ? { ok: true, valeur: v } : refus(chemin, 'au moins une paire [t, p]')
    }
  }
}
```

- [ ] **Step 5 : écrire `src/api/perf.ts`**

```ts
/**
 * LE CHRONO — l'instrument de mesure de la façade (`perf.mesurer`).
 *
 * Il est alimenté par le ticker de drainage, donc il voit CHAQUE frame, file
 * vide comprise. Une fenêtre glissante de 2 000 horodatages suffit à couvrir
 * 16 s à 120 Hz, et elle est allouée UNE fois : rien n'est créé par frame.
 */

const CAPACITE = 2048

export interface Mesure {
  frames: number
  fps: number
  frameMaxMs: number
  framesSautees: number
  commandesDrainees: number
}

export class Chrono {
  private t = new Float64Array(CAPACITE)
  private n = 0
  private tete = 0

  /** Appelé une fois par frame, en tête du ticker de drainage. */
  frame(nowMs: number): void {
    this.t[this.tete] = nowMs
    this.tete = (this.tete + 1) % CAPACITE
    if (this.n < CAPACITE) this.n++
  }

  /**
   * Les frames tombées dans `[depuisMs, jusquaMs]`, et la PIRE d'entre elles.
   * `frameMaxMs` est un intervalle entre deux horodatages consécutifs : il vaut
   * donc pour la frame qui SE TERMINE au second, ce qui est la grandeur que le
   * HUD affiche.
   */
  fenetre(depuisMs: number, jusquaMs: number): { frames: number; frameMaxMs: number } {
    let frames = 0
    let pire = 0
    for (let k = 1; k < this.n; k++) {
      const i = (this.tete - 1 - k + CAPACITE * 2) % CAPACITE
      const j = (i + 1) % CAPACITE
      const a = this.t[i]!
      const b = this.t[j]!
      if (b < depuisMs || a > jusquaMs) continue
      frames++
      const dt = b - a
      if (dt > pire) pire = dt
    }
    return { frames, frameMaxMs: +pire.toFixed(2) }
  }
}
```

- [ ] **Step 6 : écrire `src/api/file.ts`**

```ts
import { erreur, type ApiErreur, type Commande } from './schema'

/**
 * LA FILE — le seul endroit du sous-projet qui touche à la cadence.
 *
 * TROIS RÈGLES, et chacune est une contrainte du chemin chaud, pas un confort :
 *
 *  1. **Rien ne s'exécute à l'appel.** `soumettre` rend une promesse et pose la
 *     commande en file. Un modèle qui envoie quarante chemins ne peut donc pas
 *     décider du moment où le moteur les paie.
 *  2. **Le drainage a lieu APRÈS le rendu**, dans un ticker de priorité
 *     `UPDATE_PRIORITY.UTILITY`, sous `BUDGET_MS`. Une commande découpable
 *     reprend à la frame suivante, au grain du CHEMIN.
 *  3. **Un geste réel en cours ⇒ on ne draine pas du tout.** Pas « moins », pas
 *     « en priorité basse » : rien. C'est la seule forme qui tienne la promesse
 *     « un trait tracé à la main pendant ce temps ne perd pas une frame », et
 *     le compteur `framesSautees` la rend mesurable (leçon n°104 : une règle
 *     non comptée est une intention).
 */
export const BUDGET_MS = 3

export interface EtatFile {
  enAttente: number
  drainees: number
  execMaxMs: number
  framesSautees: number
  framesDrainees: number
}

interface Entree {
  nom: string
  entreeValidee: unknown
  resoudre(v: unknown): void
  rejeter(e: ApiErreur): void
  commande: Commande<never, unknown>
  /** Créé au premier pas d'une commande découpable, `null` pour une atomique. */
  travail: { pas(finMs: number): boolean; sortie(): unknown } | null
}

export class FileCommandes {
  private attente: Entree[] = []
  private drainees = 0
  private execMaxMs = 0
  private framesSautees = 0
  private framesDrainees = 0
  /**
   * LE VIF TIENT LA MAIN. Pendant le rythme `vivant`, la façade est
   * elle-même l'auteur du geste : `gesteEnCours()` répond vrai, et la règle 3
   * bloquerait la file sur sa PROPRE commande. Ce drapeau est local à la file,
   * et il ne peut donc jamais masquer un geste de la main.
   */
  vif = false
  /** Notifié à chaque changement de longueur — le badge s'y accroche. */
  onChange: (() => void) | null = null

  constructor(
    private gesteEnCours: () => boolean,
    private mesurer: (nowMs: number) => void,
  ) {}

  soumettre(commande: Commande<never, unknown>, entreeValidee: unknown): Promise<unknown> {
    return new Promise((resoudre, rejeter) => {
      this.attente.push({
        nom: commande.nom, entreeValidee, commande, travail: null,
        resoudre, rejeter: (e) => rejeter(e),
      })
      this.onChange?.()
    })
  }

  /** Appelé une fois par frame, APRÈS le rendu. */
  drainer(nowMs: number): void {
    this.mesurer(nowMs)
    if (this.attente.length === 0) return
    if (this.gesteEnCours() && !this.vif) {
      this.framesSautees++
      return
    }
    this.framesDrainees++
    const fin = nowMs + BUDGET_MS
    while (this.attente.length > 0 && performance.now() < fin) {
      const e = this.attente[0]!
      const t0 = performance.now()
      try {
        if (e.commande.demarrer !== undefined) {
          if (e.travail === null) e.travail = e.commande.demarrer(e.entreeValidee as never)
          const finiPas = e.travail.pas(fin)
          if (!finiPas) {
            const dt = performance.now() - t0
            if (dt > this.execMaxMs) this.execMaxMs = +dt.toFixed(3)
            return // la frame est finie, la commande reprend à la suivante
          }
          const sortie = e.travail.sortie()
          this.attente.shift()
          this.drainees++
          e.resoudre(sortie)
        } else {
          const sortie = e.commande.executer!(e.entreeValidee as never)
          this.attente.shift()
          this.drainees++
          e.resoudre(sortie)
        }
      } catch (err) {
        this.attente.shift()
        e.rejeter(estApiErreur(err) ? err : erreur('interne', String(err instanceof Error ? err.message : err)))
      }
      const dt = performance.now() - t0
      if (dt > this.execMaxMs) this.execMaxMs = +dt.toFixed(3)
      this.onChange?.()
    }
  }

  /** Vide la file. Chaque commande en attente est REJETÉE et le dit. */
  annulerTout(): number {
    const n = this.attente.length
    for (const e of this.attente) e.rejeter(erreur('annule', 'file coupée par « Couper » du badge de pilotage'))
    this.attente.length = 0
    this.vif = false
    this.onChange?.()
    return n
  }

  etat(): EtatFile {
    return {
      enAttente: this.attente.length,
      drainees: this.drainees,
      execMaxMs: this.execMaxMs,
      framesSautees: this.framesSautees,
      framesDrainees: this.framesDrainees,
    }
  }
}

export function estApiErreur(e: unknown): e is ApiErreur {
  return typeof e === 'object' && e !== null && 'code' in e && 'message' in e
}
```

- [ ] **Step 7 : écrire `src/api/badge.ts` et le DOM/CSS dans `index.html`**

`src/api/badge.ts` :

```ts
/**
 * LE BADGE « PILOTAGE » — la seule UI de ce sous-projet, et elle existe pour
 * une règle : jamais d'état sans indicateur NI SORTIE (règle UX de Reda).
 *
 * Il ne fabrique aucun style et n'injecte aucun nœud : le DOM et le CSS vivent
 * dans `index.html`, comme `#sans-sauvegarde` dont il copie exactement le
 * motif. Un badge stylé en JS aurait deux vérités de thème à tenir d'accord.
 */
export interface Badge {
  maj(compte: number, lotOuvert: boolean, clients: number): void
  visible(): boolean
}

export function installBadge(couper: () => void): Badge {
  const el = document.getElementById('pilotage')
  const txt = document.getElementById('pilotage-texte')
  const btn = document.getElementById('pilotage-couper')
  if (el === null || txt === null || btn === null) {
    // Le DOM manque : on ne peut pas se taire, mais on ne peut pas non plus
    // empêcher la façade de fonctionner. On le DIT, une fois.
    console.warn('[encre] badge de pilotage absent du DOM — l’état de la façade n’aura pas d’indicateur')
    return { maj: () => {}, visible: () => false }
  }
  btn.addEventListener('click', () => couper())
  return {
    maj(compte, lotOuvert, clients) {
      const actif = compte > 0 || lotOuvert || clients > 0
      if (!actif) {
        el.hidden = true
        return
      }
      // DÉVOILER PUIS ÉCRIRE (même raison que le bandeau de sauvegarde : un
      // `role="status"` masqué est absent de l'arbre d'accessibilité).
      el.hidden = false
      const morceaux = [`Pilotage · ${compte}`]
      if (lotOuvert) morceaux.push('lot ouvert')
      if (clients > 0) morceaux.push(`${clients} client${clients > 1 ? 's' : ''}`)
      txt.textContent = morceaux.join(' · ')
    },
    visible: () => el.hidden === false,
  }
}
```

Dans `index.html`, juste après le bloc CSS `body.sans-sauvegarde #toast { top: 100px; }` (~ligne 1889) :

```html
      /* BADGE DE PILOTAGE (API interne, sous-projet 1). Même matériau et même
         couloir que `#sans-sauvegarde`, mais à DROITE : les deux peuvent être
         là en même temps, et deux messages centrés au même `top` sont un seul
         message lisible. `--accent` et pas `--alerte` : rien n'est en panne,
         quelque chose pilote. */
      #pilotage {
        position: fixed;
        top: 52px;
        right: 16px;
        display: flex;
        align-items: center;
        gap: 10px;
        background: var(--charbon);
        color: var(--texte);
        border: 1px solid var(--bord);
        border-left: 3px solid var(--accent);
        border-radius: var(--rayon-petit);
        padding: 7px 12px;
        font: 0.75rem -apple-system, sans-serif;
        backdrop-filter: var(--flou);
        z-index: 71;
      }
      #pilotage[hidden] {
        display: none;
      }
      #pilotage button {
        flex: none;
        padding: 4px 9px;
        background: var(--surface);
        color: var(--texte);
        border: 1px solid var(--bord);
        border-radius: var(--rayon-petit);
        font: inherit;
        font-size: 0.6875rem;
        cursor: pointer;
      }
      #pilotage button:hover {
        background: var(--surface-survol);
      }
```

Et juste après le `<div id="sans-sauvegarde">…</div>` (~ligne 5008) :

```html
    <div id="pilotage" role="status" aria-live="polite" hidden>
      <span id="pilotage-texte"></span>
      <button id="pilotage-couper" type="button">Couper</button>
    </div>
```

- [ ] **Step 8 : écrire `src/api/hote.ts`**

```ts
import type { BrushOptions } from '../tessellate'
import type { Camera } from '../camera'
import type { LayerStack } from '../layers'
import type { History, HistoryOp } from '../history'
import type { StrokeRec } from '../types'

/**
 * CE QUE LA FAÇADE DEMANDE À `main.ts` — et rien d'autre.
 *
 * Même motif que `RepereHote`, `ExportHote`, `TexteHote`, `RejeuHote` : le
 * moteur reste chez lui. C'est ce qui rend `src/api/` testable, remplaçable et
 * — surtout — incapable d'atteindre le chemin pointeur→pixel autrement que par
 * les portes énumérées ici.
 *
 * L'interface grandit tranche par tranche ; ce qui est ajouté plus tard est
 * marqué de sa tranche.
 */
export interface ApiHote {
  /* ─────────── T1 : le socle ─────────── */
  build: string
  /** Un geste RÉEL est-il en cours ? (`gestureActive()` de main.ts.) */
  gesteEnCours(): boolean
  camera: Camera
  stack: LayerStack
  history: History
  strokes: StrokeRec[]
  /** La frame courante est périmée. */
  repeindre(): void
  toast(msg: string): void
}

/** Un profil de dessin complet, prêt pour `addStroke`. */
export interface ProfilTrait {
  brosse: BrushOptions
  couleur: string
  alpha: number
}

export type { BrushOptions, HistoryOp }
```

- [ ] **Step 9 : écrire `src/api/commandes/meta.ts` et `session.ts`**

`src/api/commandes/meta.ts` :

```ts
import { SCHEMAS, type Commande } from '../schema'
import { erreur } from '../schema'

export const VERSION_API = '1'

export function commandesMeta(build: string): Commande<never, unknown>[] {
  return [
    {
      nom: 'api.version', mutante: false,
      entree: SCHEMAS['api.version']!.entree,
      description: SCHEMAS['api.version']!.description,
      executer: () => ({ version: VERSION_API, build }),
    },
    {
      nom: 'api.schemas', mutante: false,
      entree: SCHEMAS['api.schemas']!.entree,
      description: SCHEMAS['api.schemas']!.description,
      executer: () => ({ version: VERSION_API, schemas: SCHEMAS }),
    },
    {
      nom: 'api.aide', mutante: false,
      entree: SCHEMAS['api.aide']!.entree,
      description: SCHEMAS['api.aide']!.description,
      executer: (e: { commande: string }) => {
        const s = SCHEMAS[e.commande]
        if (s === undefined) {
          throw erreur('inconnu', `commande inconnue : ${e.commande}`, { connues: Object.keys(SCHEMAS) })
        }
        return { commande: e.commande, description: s.description, entree: s.entree, mutante: s.mutante }
      },
    },
  ] as Commande<never, unknown>[]
}
```

`src/api/commandes/session.ts` :

```ts
import { SCHEMAS, type Cadre, type Commande } from '../schema'

/** L'état de session de la façade : ce qui persiste d'un appel à l'autre. */
export interface Session {
  cadre: Cadre
  rythme: 'instant' | 'vivant'
  vitesse: number
  clients: number
}

export const SESSION_DEFAUT: Session = {
  cadre: { type: 'vue' },
  rythme: 'instant',
  vitesse: 1500,
  clients: 0,
}

export function commandesSession(
  session: Session,
  etatComplet: () => unknown,
  // `resoudre` est branché en T2 ; en T1 il rend `null` et `session.cadre`
  // se contente d'enregistrer le cadre demandé.
  resoudre: ((c: Cadre) => unknown) | null,
): Commande<never, unknown>[] {
  return [
    {
      nom: 'session.cadre', mutante: false,
      entree: SCHEMAS['session.cadre']!.entree,
      description: SCHEMAS['session.cadre']!.description,
      executer: (e: { cadre: Cadre }) => {
        session.cadre = e.cadre
        return { cadre: e.cadre, mapping: resoudre === null ? null : resoudre(e.cadre) }
      },
    },
    {
      nom: 'session.rythme', mutante: false,
      entree: SCHEMAS['session.rythme']!.entree,
      description: SCHEMAS['session.rythme']!.description,
      executer: (e: { rythme: 'instant' | 'vivant'; vitesse?: number }) => {
        session.rythme = e.rythme
        if (e.vitesse !== undefined) session.vitesse = e.vitesse
        return { rythme: session.rythme, vitesse: session.vitesse }
      },
    },
    {
      nom: 'session.etat', mutante: false,
      entree: SCHEMAS['session.etat']!.entree,
      description: SCHEMAS['session.etat']!.description,
      executer: () => etatComplet(),
    },
  ] as Commande<never, unknown>[]
}
```

- [ ] **Step 10 : écrire `src/api/index.ts`**

```ts
import { installBadge } from './badge'
import { FileCommandes, estApiErreur, type EtatFile } from './file'
import { Chrono } from './perf'
import { erreur, type ApiErreur, type Commande, type Reponse, type Schema } from './schema'
import { valider } from './valider'
import { commandesMeta, VERSION_API } from './commandes/meta'
import { SESSION_DEFAUT, commandesSession, type Session } from './commandes/session'
import type { ApiHote } from './hote'

export interface EtatApi {
  version: string
  file: EtatFile
  badge: boolean
  lotOuvert: string | null
  cadre: unknown
  rythme: 'instant' | 'vivant'
  vitesse: number
  clients: number
}

export interface EncreApi {
  version: string
  appeler(nom: string, entree?: unknown): Promise<Reponse>
  schemas(): Record<string, { entree: Schema; description: string; mutante: boolean }>
  aide(nom: string): string | null
  etat(): EtatApi
  /** Appelé une fois par frame par `main.ts`, APRÈS le rendu. */
  drainer(nowMs: number): void
  /**
   * RACCOURCIS PAR FAMILLE (spec §7) — `encre.dessin.chemins({…})` au lieu de
   * `encre.appeler('dessin.chemins', {…})`. Ils sont DÉRIVÉS de la table des
   * commandes, jamais énumérés à la main : une commande de plus les obtient
   * gratuitement, et il n'existe pas de raccourci vers une commande morte
   * (leçon n°79). Ils appellent `appeler`, donc ils héritent de la validation,
   * de la file et de l'enveloppe `{ ok, … }` — ce ne sont pas une seconde
   * porte, juste une autre façon d'écrire la même.
   */
  [famille: string]: unknown
}

/**
 * L'ASSEMBLAGE. Un seul point d'entrée pour `main.ts` — c'est ce qui rend la
 * contrainte de bundle vérifiable : `src/api/` n'est atteint que par ici.
 */
export function creerApi(hote: ApiHote): EncreApi {
  const session: Session = { ...SESSION_DEFAUT }
  const chrono = new Chrono()
  const file = new FileCommandes(() => hote.gesteEnCours(), (now) => chrono.frame(now))

  const table = new Map<string, Commande<never, unknown>>()
  const inscrire = (cs: Commande<never, unknown>[]): void => {
    for (const c of cs) table.set(c.nom, c)
  }

  const etat = (): EtatApi => ({
    version: VERSION_API,
    file: file.etat(),
    badge: badge.visible(),
    lotOuvert: null, // renseigné en T5
    cadre: session.cadre,
    rythme: session.rythme,
    vitesse: session.vitesse,
    clients: session.clients,
  })

  const badge = installBadge(() => {
    /**
     * « COUPER » COUPE TOUT, et c'est la définition d'une sortie (règle UX de
     * Reda). Vider la file en laissant un brouillon ouvert et un lot pendant
     * laisserait l'utilisateur devant un calque « Brouillon IA » qu'aucun
     * bouton ne referme — un état sans sortie, exactement ce que ce badge
     * existe pour empêcher. L'ordre compte : la file d'abord (plus rien ne
     * pousse), le brouillon ensuite (il annule ce qui a été poussé).
     */
    const n = file.annulerTout()
    const b = rejeterBrouillonOuvert()
    hote.toast(
      n > 0 || b
        ? `Pilotage coupé — ${n} commande(s) annulée(s)${b ? ', brouillon rejeté' : ''}`
        : 'Pilotage coupé',
    )
    rafraichirBadge()
  })
  /**
   * Rejette le brouillon ouvert s'il y en a un, et rend `true` dans ce cas.
   * En T1 il n'existe pas encore : la fonction rend `false`, et la Task 8 la
   * remplace par la vraie. Déclaration de fonction, donc hissée au-dessus de
   * `installBadge` qui la capture (leçon n°11 : le typecheck ne voit pas cette
   * classe de piège).
   */
  function rejeterBrouillonOuvert(): boolean {
    return false
  }

  function rafraichirBadge(): void {
    badge.maj(file.etat().enAttente, false /* lot : T5 */, session.clients)
  }
  file.onChange = rafraichirBadge

  inscrire(commandesMeta(hote.build))
  inscrire(commandesSession(session, etat, null))

  const api: EncreApi = {
    version: VERSION_API,
    async appeler(nom, entreeBrute) {
      const c = table.get(nom)
      if (c === undefined) {
        return { ok: false, erreur: erreur('inconnu', `commande inconnue : ${nom}`, { connues: [...table.keys()] }) }
      }
      const v = valider(c.entree, entreeBrute ?? {})
      if (!v.ok) return { ok: false, erreur: v.erreur }
      try {
        const sortie = await file.soumettre(c, v.valeur)
        return { ok: true, sortie }
      } catch (err) {
        // RIEN DE BRUT NE TRAVERSE LA FAÇADE (spec §5) : une exception non
        // typée devient `interne`, avec son message, jamais une pile.
        const e: ApiErreur = estApiErreur(err)
          ? err
          : erreur('interne', String(err instanceof Error ? err.message : err))
        return { ok: false, erreur: e }
      }
    },
    schemas: () => {
      const out: Record<string, { entree: Schema; description: string; mutante: boolean }> = {}
      for (const [nom, c] of table) out[nom] = { entree: c.entree, description: c.description, mutante: c.mutante }
      return out
    },
    aide: (nom) => table.get(nom)?.description ?? null,
    etat,
    drainer: (nowMs) => {
      file.drainer(nowMs)
      rafraichirBadge()
    },
  }

  /**
   * LES RACCOURCIS PAR FAMILLE, dérivés de la table. `dessin.chemins` devient
   * `api.dessin.chemins`. Un nom à trois segments (`historique.lot.ouvrir`)
   * donne `api.historique.lot.ouvrir` — la boucle descend l'arbre au lieu de
   * supposer deux niveaux.
   */
  for (const nom of table.keys()) {
    const parties = nom.split('.')
    let noeud = api as unknown as Record<string, unknown>
    for (let i = 0; i < parties.length - 1; i++) {
      const p = parties[i]!
      if (typeof noeud[p] !== 'object' || noeud[p] === null) noeud[p] = {}
      noeud = noeud[p] as Record<string, unknown>
    }
    noeud[parties[parties.length - 1]!] = (entree?: unknown) => api.appeler(nom, entree)
  }
  return api
}
```

⚠️ La boucle des raccourcis tourne **après** toutes les inscriptions : dans les tranches suivantes, elle reste la dernière chose que `creerApi` fait avant son `return`. Une commande inscrite après elle n'aurait pas de raccourci — un manque silencieux, exactement ce que la dérivation existe pour empêcher.

- [ ] **Step 11 : brancher dans `src/main.ts`**

Ajouter l'import en tête de fichier, avec les autres imports de modules du projet :

```ts
import { creerApi } from './api/index'
```

Puis, **juste avant** la ligne `;(window as unknown as Record<string, unknown>).__encre = {` (`src/main.ts:22957`) :

```ts
/**
 * LA FAÇADE (sous-projet 1). Un SEUL point de contact avec `src/api/` — c'est
 * ce qui rend la contrainte de bundle (+30 ko gzip) vérifiable et la règle
 * « aucun appel de la façade dans le chemin chaud » structurelle : la flèche
 * va de la façade vers l'hôte, jamais l'inverse.
 *
 * ⚠️ `window.encre` et `window.__encre` COEXISTENT et ne se confondent pas :
 * `__encre` est une sonde de banc (141 clés, aucune promesse de stabilité),
 * `encre` est l'API publique, curée, versionnée, documentée.
 */
const api = creerApi({
  build: __ENCRE_BUILD__,
  gesteEnCours: gestureActive,
  camera,
  stack,
  history,
  strokes,
  repeindre: () => {
    camera.dirty = true
  },
  toast,
})
;(window as unknown as Record<string, unknown>).encre = api
/**
 * LE DRAINAGE A LIEU APRÈS LE RENDU, et `UPDATE_PRIORITY.UTILITY` est ce qui
 * le garantit : `Application` de Pixi ajoute sa passe de rendu à
 * `UPDATE_PRIORITY.LOW`, qui s'exécute avant `UTILITY`. C'est le même ressort
 * que le ticker de capture du rejeu vidéo (main.ts ~20014), et pour la même
 * raison — travailler sur une frame déjà peinte.
 */
app.ticker.add(
  () => {
    api.drainer(performance.now())
  },
  undefined,
  UPDATE_PRIORITY.UTILITY,
)
```

- [ ] **Step 12 : relancer le banc — il doit passer au vert**

```bash
npm run banc:api
```

Attendu : `── 11 OK · 0 KO · 1 contre-preuve(s), 0 ratée(s)` puis `✓ vert, contre-preuves jouées`. Code de sortie 0.

- [ ] **Step 13 : `npm run build`**

```bash
npm run build 2>&1 | grep -E "error|dist/assets/.*\.js"
```

Attendu : aucune ligne `error`, et une ligne de chunk dont le `gzip` ne dépasse pas la référence de l'étape 1 de plus de 30 ko.

- [ ] **Step 14 : auto-checklist des 6 classes (protocole §2)**

Écrire les six réponses dans le corps du message de commit (section `Auto-checklist`), en une ligne chacune :

1. **Unités (n°50)** — aucune comparaison géométrique nouvelle en T1 ; les seuls nombres comparés sont des millisecondes (`performance.now()` contre `nowMs + BUDGET_MS`), toutes du même référentiel.
2. **État transitoire (n°49)** — un seul drapeau ajouté : `FileCommandes.vif`. Il est LOCAL à la file, posé et retiré par la file elle-même (T7), et `annulerTout()` le rabaisse. Aucun état transitoire n'est porté par un trait ni par un calque.
3. **TDZ (n°11)** — `creerApi` est appelé à la ligne 22957, très en aval de `tools.install` ; `gestureActive`, `camera`, `stack`, `history`, `strokes` et `toast` sont tous déclarés bien avant. Vérifier par `grep -n "^const camera\|^const stack\|^const history\|^const strokes\|^function gestureActive\|^function toast" src/main.ts` que chaque numéro de ligne est inférieur à 22957.
4. **Boucle de travail de fond (n°33/50)** — la file ne se ré-arme pas : `drainer` ne soumet rien, et `soumettre` n'est atteignable que depuis `appeler`. Après convergence + 1 commande, la file revient à zéro.
5. **Fondu et geste (n°47/41)** — rien n'est monté ni démonté en T1, aucun fondu n'est touché.
6. **Vérité document vs état de rendu (n°48/43)** — aucune commande de T1 n'affirme quoi que ce soit sur le document.

- [ ] **Step 15 : garde `hot-path-guard`, EN BLOQUANT**

Lancer l'agent `hot-path-guard` avec ce prompt, et **attendre son verdict** avant de committer :

> Relis UNIQUEMENT le diff non committé (`git diff -- src/ index.html`). Contexte : première tranche de l'API interne `src/api/` — une façade `window.encre` avec schémas fermés, validation maison, une file de commandes drainée dans un ticker Pixi de priorité `UPDATE_PRIORITY.UTILITY` (donc après le rendu) sous un budget de 3 ms, et un badge DOM « Pilotage ». `main.ts` ne fait qu'un `creerApi(hote)` et ajoute un ticker. Pour chaque état transitoire ajouté/modifié : liste les branches qui montent/démontent/cuisent et dis lesquelles l'honorent. Pour chaque comparaison numérique nouvelle : donne l'unité des deux membres. Pour tout travail de fond touché : peut-il se ré-armer en boucle (déroule le cycle après convergence + 1 commande soumise) ? Vérifie spécifiquement : (a) qu'aucun appel de `src/api/` n'apparaît dans un handler pointeur ni dans `endStroke` ; (b) que le ticker ajouté n'alloue rien par frame quand la file est vide ; (c) que `Chrono.frame` est O(1) et sans allocation ; (d) que la règle « geste réel en cours ⇒ aucun drainage » n'a pas de porte dérobée. Réponds par une liste fichier:ligne argumentée, ou « RAS ».

Chaque violation se **vérifie dans le code** avant correction ; un faux positif se réfute par citation, pas par confiance. Si la garde reste muette plus de 10 minutes, la relancer par message direct (elle finit puis se met en veille sans rapport).

- [ ] **Step 16 : commit**

```bash
git add src/api index.html package.json bancs/banc-api.mjs src/main.ts
git commit -m "$(cat <<'EOM'
API interne T1 — squelette : schémas fermés, validation maison, file drainée après le rendu sous 3 ms, badge « Pilotage » avec sa sortie, window.encre versionnée

Auto-checklist (protocole §2) : unités RAS (millisecondes seules) · état
transitoire = `FileCommandes.vif`, local à la file, rabaissé par
`annulerTout()` · TDZ RAS (`creerApi` en 22957, toutes ses dépendances
déclarées plus haut) · aucune boucle de fond (la file ne se soumet rien) ·
aucun fondu touché · aucune affirmation sur le document.

Banc : `npm run banc:api` — 11 OK · 0 KO · 1 contre-preuve jouée.
Garde `hot-path-guard` : RAS.

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01Ds85RCdcSpgcrgAW9AvUJF
EOM
)"
```

---

## Task 5 : le cadre « mille » et les chemins SVG

**Files:**
- Create: `src/api/cadre.ts`, `src/api/chemin.ts`, `src/api/style.ts` (kit en mémoire ; la persistance et les commandes `style.*` arrivent en Task 9), `src/api/commandes/dessin.ts`
- Modify: `src/api/schema.ts` (schémas de `dessin.chemins`, `dessin.trait`, du profil de brosse et du profil de pression)
- Modify: `src/api/hote.ts` (`poserTrait`, `profilBrosse`, `materialiserNoeud`, `repereParId`, `marquerSale`)
- Modify: `src/api/index.ts` (inscription des commandes de dessin, `resoudre` branché sur `session.cadre`)
- Modify: `src/main.ts:22957` (les cinq nouvelles portes de l'hôte)
- Modify: `bancs/banc-api.mjs` (cas T2 : bancs 1, 2 et 4 de la spec §9)

**Interfaces:**
- Consumes: `ApiHote`, `Commande`, `Schema`, `Cadre`, `CadreResolu`, `erreur`, `valider`, `FileCommandes` (Task 4).
- Consumes de `src/primitives.ts` (Tasks 1 à 3) : `linePoints`, `bezierPoints`, `bezierQuadPoints`, `TOL_PRIMITIVE`. **`chemin.ts` n'écrit aucun aplatissement** — c'est la contrainte que l'ordre de ce plan existe pour tenir.
- Consumes du moteur : `addStroke(points, ox, oy, drawZoom, brush, color, locked, alpha, layerId, nd)` (`src/main.ts:16861`), `tools.brushParams(kind)` (`src/tools.ts:1158`), `camera.viewW/viewH/angle/node/vueZoom`, `camera.ecranVersNoeud(px, py, nd)` (`src/camera.ts:699`), `etatReperes()` (`src/reperes.ts`), `materialiserNoeud(nd)` (utilisé en `src/main.ts:21971`), `persist.markDirty(id)`.
- Produces:
  ```ts
  // src/api/cadre.ts
  export function resoudreCadre(c: Cadre, hote: ApiHote): CadreResolu
  export function versMonde(r: CadreResolu, fx: number, fy: number): { x: number; y: number }
  export function versCadre(r: CadreResolu, wx: number, wy: number): { x: number; y: number }
  export function triadePourAddStroke(
    r: CadreResolu, pts: readonly number[][],
  ): { points: Float32Array; ox: number; oy: number; drawZoom: number; nd: number }

  // src/api/chemin.ts
  export type ProfilPression = number | string | ReadonlyArray<readonly [number, number]>
  export interface CheminEchantillonne { points: number[][]; longueur: number; ferme: boolean }
  export function echantillonnerChemin(d: string, o: { taille: number; pression: ProfilPression }): CheminEchantillonne

  // src/api/style.ts
  export interface Preset { brosse: string; taille: number; couleur: string; opacite: number }
  export interface Kit { presets: Record<string, Preset>; palette: string[]; prompt: string }
  export function kitVide(): Kit
  export function profilDuStyle(
    kit: Kit, e: { style?: string; brosse?: string; taille?: number; couleur?: string; opacite?: number },
    hote: ApiHote,
  ): { brosse: BrushOptions; couleur: string; alpha: number }
  ```

---

- [ ] **Step 1 : écrire les cas de banc qui échouent (bancs 1, 2 et 4 de la spec §9)**

Dans `bancs/banc-api.mjs`, **avant** la ligne `j.cas('page saine', …)`, insérer :

```js
    /* ─────────────────── T2 — le cadre « mille » et les chemins ─────────── */

    /** BANC 4 — LE PARSEUR : les dix commandes, absolu et relatif, Z et A. */
    const parseur = [
      ['M puis L absolus', 'M 100 100 L 900 100', 2],
      ['l relatif', 'M 100 100 l 800 0', 2],
      ['H et V', 'M 100 100 H 900 V 500', 3],
      ['h et v relatifs', 'M 100 100 h 800 v 400', 3],
      ['C cubique', 'M 100 500 C 100 100 900 100 900 500', 2],
      ['S enchaînée', 'M 100 500 C 100 300 300 100 500 100 S 900 300 900 500', 2],
      ['Q quadratique', 'M 100 500 Q 500 100 900 500', 2],
      ['T enchaînée', 'M 100 500 Q 300 300 500 500 T 900 500', 2],
      ['A arc', 'M 300 500 A 200 200 0 1 1 700 500', 2],
      ['Z ferme sur le premier point', 'M 200 200 L 800 200 L 800 800 Z', 3],
    ]
    for (const [nom, d, minPts] of parseur) {
      const r = await appeler(page, 'dessin.chemins', {
        cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
        chemins: [{ d, brosse: 'tech', taille: 4, couleur: '#101010' }],
      })
      const n = r.ok
        ? await page.evaluate((id) => window.__encre.strokes[id].points.length / 3, r.sortie.ids[0])
        : 0
      j.cas(`parseur · ${nom}`, `1 trait, ≥ ${minPts} points`,
        `ok ${r.ok} · ${r.ok ? `${r.sortie.ids.length} trait(s), ${n} points` : r.erreur.message}`,
        r.ok === true && r.sortie.ids.length === 1 && n >= minPts)
    }

    const malFormé = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      chemins: [{ d: 'M 100 100 L 900 Q', brosse: 'tech', taille: 4, couleur: '#101010' }],
    })
    j.cas('parseur · un `d` malformé rend « entree-invalide » AVEC sa position',
      'code "entree-invalide" · message contenant "position"',
      `code ${malFormé.erreur?.code} · ${malFormé.erreur?.message}`,
      malFormé.ok === false && malFormé.erreur.code === 'entree-invalide' &&
        /position \d+/.test(malFormé.erreur.message))
    j.cas('contre-preuve · « le parseur accepte tout » doit TOMBER',
      'un d malformé passe', `ok ${malFormé.ok}`, malFormé.ok === true, { contrePreuve: true })

    /** LE CADRE : 1000 unités = la largeur du cadre, une unité = un px de dessin. */
    const traceCadre = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', x: 5000, y: 7000, w: 2000, h: 2000 },
      chemins: [{ d: 'M 0 0 L 1000 0', brosse: 'tech', taille: 4, couleur: '#101010' }],
    })
    const geoCadre = await page.evaluate((id) => {
      const s = window.__encre.strokes[id]
      return {
        ox: s.originX, oy: s.originY, dz: s.drawZoom, nd: s.nd ?? 0,
        dernierX: s.points[(s.points.length / 3 - 1) * 3],
        dernierY: s.points[(s.points.length / 3 - 1) * 3 + 1],
      }
    }, traceCadre.sortie.ids[0])
    j.cas('cadre boîte · l’origine du trait est le coin du cadre, drawZoom = 1000/w',
      'ox 5000 · oy 7000 · drawZoom 0,5 · nd 0',
      `ox ${geoCadre.ox} · oy ${geoCadre.oy} · dz ${geoCadre.dz} · nd ${geoCadre.nd}`,
      geoCadre.ox === 5000 && geoCadre.oy === 7000 && geoCadre.dz === 0.5 && geoCadre.nd === 0)
    j.cas('cadre boîte · 1000 unités de cadre = 1000 px de dessin (donc 2000 unités monde)',
      'dernier point x ≈ 1000 · y ≈ 0',
      `x ${geoCadre.dernierX.toFixed(3)} · y ${geoCadre.dernierY.toFixed(3)}`,
      Math.abs(geoCadre.dernierX - 1000) < 0.5 && Math.abs(geoCadre.dernierY) < 0.5)

    /** BANC 2 — `dessin.trait` REND LE MÊME ENREGISTREMENT QUE LE SEMIS. */
    const bit = await page.evaluate(async () => {
      const E = window.__encre
      // Le trait 0 du semis `?seed=1` : sa géométrie et son profil exacts.
      const s = E.strokes[0]
      const pts = []
      for (let i = 0; i < s.points.length / 3; i++) {
        pts.push([s.points[i * 3], s.points[i * 3 + 1], s.points[i * 3 + 2]])
      }
      const r = await window.encre.appeler('dessin.trait', {
        // u = 1 et a = 0 : une unité de cadre EST un px de dessin, et l'origine
        // du cadre est celle du trait — la triade sort donc identique.
        cadre: { type: 'boite', x: s.originX, y: s.originY, w: 1000, h: 1000, nd: 0 },
        points: pts,
        profil: { size: 6, thinning: 0.55, streamline: 0.35, simulatePressure: false },
        couleur: s.color,
        opacite: 1,
      })
      if (!r.ok) return { erreur: r.erreur.message }
      const t = E.strokes[r.sortie.id]
      const memesOctets =
        s.points.length === t.points.length &&
        new Uint8Array(s.points.buffer, s.points.byteOffset, s.points.byteLength).every(
          (o, i) => o === new Uint8Array(t.points.buffer, t.points.byteOffset, t.points.byteLength)[i])
      return {
        memesOctets,
        ox: s.originX === t.originX, oy: s.originY === t.originY,
        dz: s.drawZoom === t.drawZoom, nd: (s.nd ?? 0) === (t.nd ?? 0),
        couleur: s.color === t.color, alpha: s.alpha === t.alpha,
        brosse: JSON.stringify(s.brush) === JSON.stringify(t.brush),
      }
    })
    j.cas('dessin.trait · l’enregistrement est BIT-IDENTIQUE à celui du semis',
      'points identiques octet à octet · triade, couleur, alpha et brosse identiques',
      JSON.stringify(bit),
      bit.memesOctets === true && bit.ox && bit.oy && bit.dz && bit.nd &&
        bit.couleur && bit.alpha && bit.brosse)
    const bitSabote = await page.evaluate(async () => {
      const E = window.__encre
      const s = E.strokes[0]
      const pts = []
      for (let i = 0; i < s.points.length / 3; i++) {
        // UN point déplacé de 7 unités : l'instrument doit le VOIR (leçon n°104
        // — une contre-preuve sabote l'instrument, elle ne redit pas le défaut).
        pts.push([s.points[i * 3] + (i === 1 ? 7 : 0), s.points[i * 3 + 1], s.points[i * 3 + 2]])
      }
      const r = await window.encre.appeler('dessin.trait', {
        cadre: { type: 'boite', x: s.originX, y: s.originY, w: 1000, h: 1000, nd: 0 },
        points: pts,
        profil: { size: 6, thinning: 0.55, streamline: 0.35, simulatePressure: false },
        couleur: s.color, opacite: 1,
      })
      const t = E.strokes[r.sortie.id]
      return s.points.every((v, i) => v === t.points[i])
    })
    j.cas('contre-preuve · un point décalé de 7 unités DOIT casser l’identité bit à bit',
      'octets identiques', `identiques ${bitSabote}`, bitSabote === true, { contrePreuve: true })

    /** BANC 1 — 40 CHEMINS PENDANT UN GESTE RÉEL DE 3 s. */
    const quaranteChemins = []
    for (let k = 0; k < 40; k++) {
      const y = 20 + k * 24
      quaranteChemins.push({
        d: `M 20 ${y} C 260 ${y - 40} 740 ${y + 40} 980 ${y}`,
        brosse: 'pen', taille: 5, couleur: '#203040', pression: 'fin>plein>fin',
      })
    }
    await page.evaluate(() => { window.__bancAvant = window.encre.etat().file })
    // Le geste RÉEL commence et NE SE RELÂCHE PAS.
    await geste(cdp, segment(200, 700, 210, 700, 2), { type: 'pen', sansRelache: true })
    await page.evaluate((chemins) => {
      window.__bancGros = window.encre.appeler('dessin.chemins', {
        cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
        chemins,
      })
      return true
    }, quaranteChemins)
    // 3 s de geste, échantillonnées comme une vraie main.
    const t0 = Date.now()
    let k = 0
    while (Date.now() - t0 < 3000) {
      k++
      await cdp.send('Input.dispatchMouseEvent', {
        type: 'mouseMoved', x: 210 + (k % 400), y: 700 + ((k * 7) % 60),
        button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', force: 0.6,
      })
      await frame(page, 1)
    }
    const pendant = await page.evaluate(() => window.encre.etat().file)
    const avantDrainees = await page.evaluate(() => window.__bancAvant.drainees)
    j.cas('40 chemins soumis pendant un geste de 3 s : la file n’a RIEN drainé',
      'drainees inchangé · framesSautees ≥ 30',
      `drainees ${pendant.drainees} (avant ${avantDrainees}) · framesSautees ${pendant.framesSautees}`,
      pendant.drainees === avantDrainees && pendant.framesSautees >= 30)
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased', x: 300, y: 720, button: 'left', buttons: 0,
      clickCount: 1, pointerType: 'pen', force: 0,
    })
    await frame(page, 40)
    const gros = await page.evaluate(async () => ({
      r: await window.__bancGros, file: window.encre.etat().file,
    }))
    j.cas('au relâché, les 40 chemins sont posés',
      '40 ids', `ok ${gros.r.ok} · ${gros.r.ok ? gros.r.sortie.ids.length : gros.r.erreur.message} ids`,
      gros.r.ok === true && gros.r.sortie.ids.length === 40)
    j.cas('le coût de la file DANS une frame reste sous deux fois son budget',
      'execMaxMs ≤ 8 (budget 3 ms + le chemin qui déborde)',
      `execMaxMs ${gros.file.execMaxMs} ms`, gros.file.execMaxMs <= 8)
    j.cas('la commande a bien été DÉCOUPÉE sur plusieurs frames',
      'framesDrainees ≥ 3', `framesDrainees ${gros.file.framesDrainees}`,
      gros.file.framesDrainees >= 3)
```

- [ ] **Step 2 : lancer et constater l'échec**

```bash
npm run banc:api
```

Attendu : rouge dès le premier cas du parseur — `code inconnu` pour `dessin.chemins` (la commande n'existe pas). Code de sortie 1.

- [ ] **Step 3 : écrire `src/api/cadre.ts`**

```ts
import { erreur, type Cadre, type CadreResolu } from './schema'
import type { ApiHote } from './hote'

/**
 * LE CADRE « MILLE » — le seul module de la façade qui parle monde.
 *
 * LA CONVENTION, en une phrase : **1000 unités de cadre = la largeur du cadre,
 * et une unité de cadre = un pixel de dessin**. La seconde moitié n'est pas
 * décorative : c'est elle qui fait que `taille: 6` veut dire « 6 unités de
 * cadre » sans conversion, parce que `BrushOptions.size` est en px de dessin
 * (relatifs à `drawZoom`). On pose donc `drawZoom = 1000 / wm`, l'inverse
 * exact de `u`.
 *
 * L'ANGLE. Un cadre de repère est penché quand la vue mémorisée l'était. Les
 * axes du cadre sont alors ceux de l'ÉCRAN à cette pose, et la conversion
 * cadre → monde est exactement celle qu'`endStroke` applique aux points vifs
 * (`src/main.ts:17178`) : `wdx = (fx·cos a + fy·sin a)·u`,
 * `wdy = (fy·cos a − fx·sin a)·u`. C'est l'inverse de
 * `Camera.worldToScreenX/Y`, et le fait de la réécrire ici plutôt que de la
 * dériver d'un second calcul est délibéré — deux formules pour une même règle
 * divergent (leçon n°66) ; celle-ci est écrite UNE fois, et `versCadre` en est
 * l'inverse algébrique, pas une seconde dérivation.
 */

export function resoudreCadre(c: Cadre, hote: ApiHote): CadreResolu {
  const cam = hote.camera
  if (c.type === 'boite') {
    const nd = c.nd ?? 0
    if (nd !== 0 && cam.table.get(nd) === undefined) {
      throw erreur('entree-invalide', `cadre.nd : le nœud ${nd} est inconnu du document`)
    }
    return fabriquer(nd, c.x, c.y, c.w, c.h, 0)
  }
  if (c.type === 'vue') {
    const nd = cam.node
    // Le coin haut-gauche de la fenêtre, dans les unités du nœud de la caméra.
    if (!cam.ecranVersNoeud(0, 0, nd)) {
      throw erreur('interne', 'la caméra n’a pas su exprimer le coin de la vue dans son propre nœud')
    }
    const x0 = cam.ptX
    const y0 = cam.ptY
    const z = cam.vueZoom
    return fabriquer(nd, x0, y0, cam.viewW / z, cam.viewH / z, cam.angle)
  }
  // Repère : x/y est le CENTRE de la vue mémorisée, dans les unités de `nd`.
  const r = hote.repereParId(c.id)
  if (r === null) throw erreur('inconnu', `cadre.id : aucun repère ${c.id}`)
  const nd = r.nd ?? 0
  if (nd !== 0 && cam.table.get(nd) === undefined) {
    throw erreur('inconnu', `le repère ${c.id} vit dans le nœud ${nd}, inconnu du document`)
  }
  const wm = cam.viewW / r.zoom
  const hm = cam.viewH / r.zoom
  // Du centre au coin haut-gauche, par la MÊME rotation que `ecranVersNoeud`.
  const co = Math.cos(r.angle)
  const si = Math.sin(r.angle)
  const sdx = -cam.viewW / 2
  const sdy = -cam.viewH / 2
  const x0 = r.x + (sdx * co + sdy * si) / r.zoom
  const y0 = r.y + (sdy * co - sdx * si) / r.zoom
  return fabriquer(nd, x0, y0, wm, hm, r.angle)
}

function fabriquer(nd: number, xm: number, ym: number, wm: number, hm: number, a: number): CadreResolu {
  if (!(wm > 0) || !(hm > 0) || !Number.isFinite(wm) || !Number.isFinite(hm)) {
    throw erreur('entree-invalide', `cadre : largeur et hauteur doivent être finies et positives (reçu ${wm} × ${hm})`)
  }
  const u = wm / 1000
  return { nd, xm, ym, u, a, wm, hm, hUnites: (1000 * hm) / wm, drawZoom: 1000 / wm }
}

export function versMonde(r: CadreResolu, fx: number, fy: number): { x: number; y: number } {
  const co = Math.cos(r.a)
  const si = Math.sin(r.a)
  return {
    x: r.xm + (fx * co + fy * si) * r.u,
    y: r.ym + (fy * co - fx * si) * r.u,
  }
}

export function versCadre(r: CadreResolu, wx: number, wy: number): { x: number; y: number } {
  const co = Math.cos(r.a)
  const si = Math.sin(r.a)
  const dx = wx - r.xm
  const dy = wy - r.ym
  return { x: (dx * co - dy * si) / r.u, y: (dx * si + dy * co) / r.u }
}

/**
 * LA TRIADE `addStroke`. Trois grandeurs qui sortent ENSEMBLE du même nœud —
 * les dissocier poserait une géométrie d'un repère à l'origine d'un autre
 * (le commentaire d'`endStroke`, main.ts:17209).
 *
 * Les points stockés sont dans les axes du MONDE, à l'échelle `drawZoom`, et
 * relatifs au PREMIER point. Comme `u · drawZoom = 1` par construction, la
 * conversion se réduit à une rotation de −`a` : aucune multiplication
 * d'échelle ne traverse les points, donc aucun arrondi de plus qu'une
 * rotation. À `a = 0` (cadre boîte, cadre de vue non penchée) c'est
 * l'identité, écrite en COURT-CIRCUIT — le neutre se prouve, il ne s'argumente
 * pas (leçon n°76).
 */
export function triadePourAddStroke(
  r: CadreResolu,
  pts: readonly number[][],
): { points: Float32Array; ox: number; oy: number; drawZoom: number; nd: number } {
  if (pts.length === 0) throw erreur('entree-invalide', 'points : au moins un point est attendu')
  const p0 = pts[0]!
  const fx0 = p0[0]!
  const fy0 = p0[1]!
  const out = new Float32Array(pts.length * 3)
  if (r.a === 0) {
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i]!
      out[i * 3] = p[0]! - fx0
      out[i * 3 + 1] = p[1]! - fy0
      out[i * 3 + 2] = p[2] ?? 0.5
    }
  } else {
    const co = Math.cos(r.a)
    const si = Math.sin(r.a)
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i]!
      const dx = p[0]! - fx0
      const dy = p[1]! - fy0
      out[i * 3] = dx * co + dy * si
      out[i * 3 + 1] = dy * co - dx * si
      out[i * 3 + 2] = p[2] ?? 0.5
    }
  }
  const o = versMonde(r, fx0, fy0)
  return { points: out, ox: o.x, oy: o.y, drawZoom: r.drawZoom, nd: r.nd }
}
```

- [ ] **Step 4 : écrire `src/api/chemin.ts` — la GRAMMAIRE, jamais la géométrie**

> ⚠️ **Interdit dans ce fichier : écrire un aplatissement de courbe.** `src/primitives.ts` (Tasks 1 à 3) est le générateur commun du projet, et la raison d'être de l'ordre de ce plan est que ce parseur n'en devienne pas le quatrième (leçon n°66). `chemin.ts` lit la grammaire SVG, calcule les points de contrôle que chaque commande implique, et **délègue** : `linePoints` pour un segment droit, `bezierPoints` pour une cubique, `bezierQuadPoints` pour une quadratique, `bezierPoints` encore pour chaque morceau d'arc. Si ce fichier finit par contenir une fonction qui subdivise quoi que ce soit, la tranche est à refaire.

```ts
import { bezierPoints, bezierQuadPoints, linePoints, TOL_PRIMITIVE } from '../primitives'
import { erreur } from './schema'
import { PROFILS_NOMMES } from './valider'

/**
 * LE PARSEUR DE CHEMINS SVG.
 *
 * C'est la brique qui décide de la v2 : un modèle de langage écrit
 * `M 100 100 C 300 20 700 180 900 100` naturellement, en cinq à dix fois moins
 * de jetons qu'une liste de points, et avec des COURBES au lieu d'une
 * polyligne. Tout ce qui suit sert à transformer cette chaîne en points de
 * trait ordinaires — rien de neuf ne descend dans le moteur.
 *
 * CE FICHIER NE FAIT QUE TROIS CHOSES :
 *
 *  1. **Lire la grammaire** — les dix commandes, absolues et relatives, la
 *     répétition implicite, les drapeaux d'arc collés, les erreurs avec leur
 *     position dans la chaîne.
 *  2. **Traduire** — `H`/`V` en segments, `S`/`T` en réfléchissant le point de
 *     contrôle précédent, `A` en une suite de cubiques (conversion endpoint →
 *     centre du SVG 1.1, annexe F.6.5).
 *  3. **Appeler `src/primitives.ts`** pour l'échantillonnage, et rien d'autre.
 *
 * La PRESSION est appliquée APRÈS coup, en abscisse curviligne : c'est le seul
 * paramétrage qui donne le même profil quel que soit le nombre de points
 * retenus par l'adaptatif. Un profil indexé sur l'indice de point changerait
 * de forme avec la finesse de la courbe.
 */

export type ProfilPression = number | string | ReadonlyArray<readonly [number, number]>

export interface CheminEchantillonne {
  /** Triplets `x, y, p` en unités de CADRE. */
  points: number[][]
  longueur: number
  ferme: boolean
}

const MAX_POINTS = 4096
const MIN_POINTS = 2

/* ───────────────────────────── lecture ───────────────────────────── */

class Scanner {
  i = 0
  constructor(readonly d: string) {}

  sauterSeparateurs(): void {
    while (this.i < this.d.length) {
      const c = this.d.charCodeAt(this.i)
      // espace, tab, CR, LF, virgule
      if (c === 32 || c === 9 || c === 13 || c === 10 || c === 44) this.i++
      else break
    }
  }

  finiG(): boolean {
    this.sauterSeparateurs()
    return this.i >= this.d.length
  }

  /** La prochaine lettre de commande, ou `null` si le caractère n'en est pas une. */
  lettre(): string | null {
    this.sauterSeparateurs()
    if (this.i >= this.d.length) return null
    const c = this.d[this.i]!
    return /[MmLlHhVvCcSsQqTtAaZz]/.test(c) ? (this.i++, c) : null
  }

  nombre(quoi: string): number {
    this.sauterSeparateurs()
    const debut = this.i
    if (this.d[this.i] === '+' || this.d[this.i] === '-') this.i++
    let chiffres = 0
    while (this.i < this.d.length && this.d[this.i]! >= '0' && this.d[this.i]! <= '9') { this.i++; chiffres++ }
    if (this.d[this.i] === '.') {
      this.i++
      while (this.i < this.d.length && this.d[this.i]! >= '0' && this.d[this.i]! <= '9') { this.i++; chiffres++ }
    }
    if (chiffres === 0) {
      throw erreur('entree-invalide',
        `d : un nombre est attendu pour ${quoi}, position ${debut} — lu « ${this.d.slice(debut, debut + 12)} »`)
    }
    if (this.d[this.i] === 'e' || this.d[this.i] === 'E') {
      const sauvegarde = this.i
      this.i++
      if (this.d[this.i] === '+' || this.d[this.i] === '-') this.i++
      let expChiffres = 0
      while (this.i < this.d.length && this.d[this.i]! >= '0' && this.d[this.i]! <= '9') { this.i++; expChiffres++ }
      if (expChiffres === 0) this.i = sauvegarde
    }
    const v = Number(this.d.slice(debut, this.i))
    if (!Number.isFinite(v)) {
      throw erreur('entree-invalide', `d : nombre non fini pour ${quoi}, position ${debut}`)
    }
    return v
  }

  /**
   * UN DRAPEAU D'ARC — et il a sa propre lecture, parce que la grammaire SVG
   * autorise `a1 1 0 1150 50` : les deux drapeaux peuvent être collés au
   * nombre suivant. Les lire par `nombre()` avalerait « 1150 » comme premier
   * drapeau et le chemin partirait ailleurs, en silence.
   */
  drapeau(quoi: string): 0 | 1 {
    this.sauterSeparateurs()
    const c = this.d[this.i]
    if (c === '0' || c === '1') { this.i++; return c === '1' ? 1 : 0 }
    throw erreur('entree-invalide', `d : ${quoi} doit valoir 0 ou 1, position ${this.i} — lu « ${String(c)} »`)
  }

  /** Un nombre suit-il ? (répétition implicite d'une commande) */
  suiteDeNombres(): boolean {
    this.sauterSeparateurs()
    if (this.i >= this.d.length) return false
    const c = this.d[this.i]!
    return (c >= '0' && c <= '9') || c === '+' || c === '-' || c === '.'
  }
}

/* ───────────────────────── accumulation ───────────────────────── */

interface Etat {
  pts: number[][]
  x: number
  y: number
  /** Départ du sous-chemin courant — la cible de `Z`. */
  sx: number
  sy: number
  /** Dernier point de contrôle réfléchi (`S` et `T`), ou `null`. */
  cx: number | null
  cy: number | null
  /** Tolérance d'aplatissement passée à `bezierPoints`, en unités de CADRE. */
  tol: number
}

function pousser(e: Etat, x: number, y: number): void {
  const n = e.pts.length
  if (n > 0) {
    const p = e.pts[n - 1]!
    // Deux points confondus n'apportent rien à la tessellation et faussent la
    // longueur parcourue : on ne les garde pas.
    if (Math.abs(p[0]! - x) < 1e-9 && Math.abs(p[1]! - y) < 1e-9) return
  }
  if (e.pts.length >= MAX_POINTS) {
    throw erreur('budget',
      `d : ce chemin dépasse ${MAX_POINTS} points d’échantillonnage — découpe-le en plusieurs chemins`)
  }
  e.pts.push([x, y, 0.5])
}

/**
 * VERSER un morceau produit par `src/primitives.ts`, PREMIER POINT EXCLU.
 *
 * Les générateurs incluent leur point de départ ; ici il est déjà dans `pts`
 * (c'est la position courante). Le jeter est le geste explicite de l'appelant,
 * comme le doc-comment de `bezierPoints` le prévoit — plutôt qu'un générateur
 * qui l'omettrait et piégerait silencieusement le premier segment d'un chemin.
 */
function verser(e: Etat, morceau: number[][]): void {
  for (let i = 1; i < morceau.length; i++) pousser(e, morceau[i]![0]!, morceau[i]![1]!)
}

/**
 * `A` → CUBIQUES. Conversion endpoint → centre du SVG 1.1 (annexe F.6.5),
 * puis découpe en arcs de 90° au plus, chacun exprimé par une cubique de
 * facteur `k = 4/3 · tan(θ/4)`.
 *
 * ⚠️ CE BLOC NE SUBDIVISE RIEN : il produit des points de CONTRÔLE, et c'est
 * `bezierPoints` qui les aplatit. La frontière est là, et elle est la raison
 * d'être des Tasks 1 à 3.
 */
function arc(
  e: Etat, x0: number, y0: number,
  rxIn: number, ryIn: number, rotDeg: number, grand: 0 | 1, balayage: 0 | 1,
  x1: number, y1: number,
): void {
  if (rxIn === 0 || ryIn === 0) {
    verser(e, linePoints(x0, y0, x1, y1, 0.5))
    return
  }
  let rx = Math.abs(rxIn)
  let ry = Math.abs(ryIn)
  const phi = (rotDeg * Math.PI) / 180
  const co = Math.cos(phi)
  const si = Math.sin(phi)
  const dx2 = (x0 - x1) / 2
  const dy2 = (y0 - y1) / 2
  const x1p = co * dx2 + si * dy2
  const y1p = -si * dx2 + co * dy2
  const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry)
  if (lambda > 1) {
    const s = Math.sqrt(lambda)
    rx *= s
    ry *= s
  }
  const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p
  const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p
  const facteur = (grand === balayage ? -1 : 1) * Math.sqrt(Math.max(0, num / den))
  const cxp = (facteur * rx * y1p) / ry
  const cyp = (-facteur * ry * x1p) / rx
  const cx = co * cxp - si * cyp + (x0 + x1) / 2
  const cy = si * cxp + co * cyp + (y0 + y1) / 2
  const angle = (ux: number, uy: number, vx: number, vy: number): number => {
    const a = Math.atan2(uy, ux)
    const b = Math.atan2(vy, vx)
    let d = b - a
    while (d > Math.PI) d -= 2 * Math.PI
    while (d < -Math.PI) d += 2 * Math.PI
    return d
  }
  const theta0 = Math.atan2((y1p - cyp) / ry, (x1p - cxp) / rx)
  let dTheta = angle((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry)
  if (balayage === 0 && dTheta > 0) dTheta -= 2 * Math.PI
  if (balayage === 1 && dTheta < 0) dTheta += 2 * Math.PI
  const morceaux = Math.max(1, Math.ceil(Math.abs(dTheta) / (Math.PI / 2)))
  const pas = dTheta / morceaux
  const k = (4 / 3) * Math.tan(pas / 4)
  let ax = x0
  let ay = y0
  for (let m = 0; m < morceaux; m++) {
    const t0 = theta0 + m * pas
    const t1 = t0 + pas
    const pt = (t: number): [number, number] => {
      const px = rx * Math.cos(t)
      const py = ry * Math.sin(t)
      return [co * px - si * py + cx, si * px + co * py + cy]
    }
    const tg = (t: number): [number, number] => {
      const px = -rx * Math.sin(t)
      const py = ry * Math.cos(t)
      return [co * px - si * py, si * px + co * py]
    }
    const [bx, by] = pt(t1)
    const [d0x, d0y] = tg(t0)
    const [d1x, d1y] = tg(t1)
    verser(e, bezierPoints(ax, ay, ax + k * d0x, ay + k * d0y, bx - k * d1x, by - k * d1y, bx, by, 0.5, e.tol))
    ax = bx
    ay = by
  }
}

/* ───────────────────────────── la porte ──────────────────────────── */

export function echantillonnerChemin(
  d: string,
  o: { taille: number; pression: ProfilPression },
): CheminEchantillonne {
  const s = new Scanner(d)
  /**
   * LA TOLÉRANCE EST PROPORTIONNELLE À LA TAILLE DE BROSSE, et le plancher est
   * celui de `src/primitives.ts`. Sous-échantillonner une courbe fine se voit ;
   * sur-échantillonner une brosse large coûte des points pour rien. C'est le
   * seul réglage que ce fichier apporte à l'aplatissement — il ne l'implémente
   * pas, il le paramètre.
   */
  const e: Etat = {
    pts: [], x: 0, y: 0, sx: 0, sy: 0, cx: null, cy: null,
    tol: Math.max(TOL_PRIMITIVE, o.taille * 0.01),
  }
  let commande: string | null = null
  let ferme = false
  let premiere = true

  while (!s.finiG()) {
    const l = s.lettre()
    if (l !== null) commande = l
    else if (commande === null) {
      throw erreur('entree-invalide', `d : un chemin doit commencer par une commande, position ${s.i}`)
    } else if (!s.suiteDeNombres()) {
      throw erreur('entree-invalide', `d : caractère inattendu « ${d[s.i]} », position ${s.i}`)
    }
    if (premiere && commande !== 'M' && commande !== 'm') {
      throw erreur('entree-invalide', `d : un chemin doit commencer par M ou m, position 0`)
    }
    premiere = false
    const rel = commande === commande!.toLowerCase()
    const bx = rel ? e.x : 0
    const by = rel ? e.y : 0
    switch (commande!.toUpperCase()) {
      case 'M': {
        const x = s.nombre('M.x') + bx
        const y = s.nombre('M.y') + by
        e.x = x; e.y = y; e.sx = x; e.sy = y; e.cx = null; e.cy = null
        pousser(e, x, y)
        // Répétition implicite d'un `M` : les paires suivantes sont des `L`.
        commande = rel ? 'l' : 'L'
        break
      }
      case 'L': {
        const x = s.nombre('L.x') + bx
        const y = s.nombre('L.y') + by
        verser(e, linePoints(e.x, e.y, x, y, 0.5))
        e.x = x; e.y = y; e.cx = null; e.cy = null
        break
      }
      case 'H': {
        const x = s.nombre('H.x') + bx
        verser(e, linePoints(e.x, e.y, x, e.y, 0.5))
        e.x = x; e.cx = null; e.cy = null
        break
      }
      case 'V': {
        const y = s.nombre('V.y') + by
        verser(e, linePoints(e.x, e.y, e.x, y, 0.5))
        e.y = y; e.cx = null; e.cy = null
        break
      }
      case 'C': {
        const c1x = s.nombre('C.x1') + bx, c1y = s.nombre('C.y1') + by
        const c2x = s.nombre('C.x2') + bx, c2y = s.nombre('C.y2') + by
        const x = s.nombre('C.x') + bx, y = s.nombre('C.y') + by
        verser(e, bezierPoints(e.x, e.y, c1x, c1y, c2x, c2y, x, y, 0.5, e.tol))
        e.cx = c2x; e.cy = c2y; e.x = x; e.y = y
        break
      }
      case 'S': {
        const c2x = s.nombre('S.x2') + bx, c2y = s.nombre('S.y2') + by
        const x = s.nombre('S.x') + bx, y = s.nombre('S.y') + by
        // Le premier contrôle est le RÉFLÉCHI du dernier — ou le point courant
        // si la commande précédente n'était pas une cubique (règle SVG 1.1).
        const c1x = e.cx === null ? e.x : 2 * e.x - e.cx
        const c1y = e.cy === null ? e.y : 2 * e.y - e.cy
        verser(e, bezierPoints(e.x, e.y, c1x, c1y, c2x, c2y, x, y, 0.5, e.tol))
        e.cx = c2x; e.cy = c2y; e.x = x; e.y = y
        break
      }
      case 'Q': {
        const qx = s.nombre('Q.x1') + bx, qy = s.nombre('Q.y1') + by
        const x = s.nombre('Q.x') + bx, y = s.nombre('Q.y') + by
        verser(e, bezierQuadPoints(e.x, e.y, qx, qy, x, y, 0.5, e.tol))
        e.cx = qx; e.cy = qy; e.x = x; e.y = y
        break
      }
      case 'T': {
        const x = s.nombre('T.x') + bx, y = s.nombre('T.y') + by
        const qx = e.cx === null ? e.x : 2 * e.x - e.cx
        const qy = e.cy === null ? e.y : 2 * e.y - e.cy
        verser(e, bezierQuadPoints(e.x, e.y, qx, qy, x, y, 0.5, e.tol))
        e.cx = qx; e.cy = qy; e.x = x; e.y = y
        break
      }
      case 'A': {
        const rx = s.nombre('A.rx'), ry = s.nombre('A.ry')
        const rot = s.nombre('A.rotation')
        const grand = s.drapeau('A.grand-arc'), balayage = s.drapeau('A.balayage')
        const x = s.nombre('A.x') + bx, y = s.nombre('A.y') + by
        arc(e, e.x, e.y, rx, ry, rot, grand, balayage, x, y)
        e.cx = null; e.cy = null; e.x = x; e.y = y
        break
      }
      case 'Z': {
        verser(e, linePoints(e.x, e.y, e.sx, e.sy, 0.5))
        e.x = e.sx; e.y = e.sy; e.cx = null; e.cy = null
        ferme = true
        break
      }
    }
  }

  if (e.pts.length < MIN_POINTS) {
    throw erreur('entree-invalide', `d : ce chemin ne produit que ${e.pts.length} point(s) — il en faut au moins ${MIN_POINTS}`)
  }
  const longueur = appliquerPression(e.pts, o.pression)
  return { points: e.pts, longueur, ferme }
}

/**
 * LA PRESSION, EN ABSCISSE CURVILIGNE. Rend la longueur totale, qui sert au
 * banc et au rythme `vivant`.
 */
function appliquerPression(pts: number[][], profil: ProfilPression): number {
  const n = pts.length
  const cumul = new Float64Array(n)
  for (let i = 1; i < n; i++) {
    cumul[i] = cumul[i - 1]! + Math.hypot(pts[i]![0]! - pts[i - 1]![0]!, pts[i]![1]! - pts[i - 1]![1]!)
  }
  const total = cumul[n - 1]!
  if (typeof profil === 'number') {
    for (const p of pts) p[2] = profil
    return total
  }
  const table = typeof profil === 'string' ? PROFILS_NOMMES[profil]! : profil
  if (total === 0) {
    for (const p of pts) p[2] = table[0]![1]
    return 0
  }
  for (let i = 0; i < n; i++) {
    const t = cumul[i]! / total
    let k = 0
    while (k < table.length - 1 && table[k + 1]![0] < t) k++
    const a = table[k]!
    const b = table[Math.min(k + 1, table.length - 1)]!
    const dt = b[0] - a[0]
    pts[i]![2] = dt <= 0 ? a[1] : a[1] + ((b[1] - a[1]) * (t - a[0])) / dt
  }
  return total
}
```

- [ ] **Step 5 : écrire `src/api/style.ts` (partie mémoire ; la persistance arrive en Task 9)**

```ts
import { erreur } from './schema'
import type { ApiHote } from './hote'
import type { BrushOptions } from '../tessellate'

export interface Preset {
  brosse: string
  taille: number
  couleur: string
  opacite: number
}

export interface Kit {
  presets: Record<string, Preset>
  palette: string[]
  prompt: string
}

export function kitVide(): Kit {
  return { presets: {}, palette: [], prompt: '' }
}

/**
 * DE CE QUE LE MODÈLE ÉCRIT À CE QUE LE MOTEUR MANGE.
 *
 * Deux façons de dire le même profil : un nom de preset (`style: "trait-fin"`)
 * ou les quatre paramètres. Le preset gagne, et les paramètres explicites le
 * SURCHARGENT champ par champ — c'est ce qui permet « le trait fin, mais en
 * rouge » sans définir un second preset.
 *
 * ⚠️ `simulatePressure: false`, TOUJOURS, et ce n'est pas un détail. La
 * pression simulée est une heuristique VITESSE→largeur (leçon n°56) : elle
 * relit un accumulateur que seul un geste humain alimente. Un chemin posé par
 * l'API n'a pas de vitesse ; la laisser active donnerait des largeurs tirées
 * du néant. Le troisième canal des points porte le profil demandé, et rien
 * d'autre ne décide de la largeur.
 *
 * ⚠️ LES FUSEAUX SUIVENT LA TAILLE. `taperStart`/`taperEnd` de `brushParams`
 * sont en px de dessin, calibrés sur la taille par défaut de la brosse. Poser
 * `size` sans les remettre à l'échelle donnerait à une plume de 40 unités le
 * fuseau d'une plume de 6. On met à l'échelle le FUSEAU (une longueur), jamais
 * `size` (qui sert aussi de seuil et de dénominateur — leçon n°60).
 */
export function profilDuStyle(
  kit: Kit,
  e: { style?: string; brosse?: string; taille?: number; couleur?: string; opacite?: number },
  hote: ApiHote,
): { brosse: BrushOptions; couleur: string; alpha: number } {
  let base: Preset | null = null
  if (e.style !== undefined) {
    const p = kit.presets[e.style]
    if (p === undefined) {
      throw erreur('inconnu',
        `style : preset « ${e.style} » inconnu — définis-le avec style.definir. Connus : ${Object.keys(kit.presets).join(', ') || '(aucun)'}`)
    }
    base = p
  }
  const nomBrosse = e.brosse ?? base?.brosse
  const taille = e.taille ?? base?.taille
  const couleur = e.couleur ?? base?.couleur
  const opacite = e.opacite ?? base?.opacite ?? 1
  if (nomBrosse === undefined || taille === undefined || couleur === undefined) {
    throw erreur('entree-invalide',
      'style : donne un preset (`style`) ou les trois paramètres `brosse`, `taille` et `couleur`')
  }
  const p = hote.profilBrosse(nomBrosse)
  const facteur = taille / p.geo.size
  const brosse: BrushOptions = {
    ...p.geo,
    size: taille,
    simulatePressure: false,
    ...(p.geo.taperStart === undefined ? {} : { taperStart: p.geo.taperStart * facteur }),
    ...(p.geo.taperEnd === undefined ? {} : { taperEnd: p.geo.taperEnd * facteur }),
  }
  return { brosse, couleur, alpha: opacite }
}
```

- [ ] **Step 6 : compléter `src/api/hote.ts`**

Ajouter à l'interface `ApiHote`, sous un intertitre `/* ─────────── T2 : dessiner ─────────── */` :

```ts
  /**
   * POSE UN TRAIT. Le seul chemin d'écriture d'encre de la façade — il appelle
   * `addStroke` et rien d'autre, comme le semis `?seed=` (main.ts:17817).
   *
   * Ne pousse RIEN dans l'historique : c'est l'appelant qui décide de l'op,
   * parce que lui seul sait si le trait fait partie d'un lot.
   */
  poserTrait(o: {
    points: Float32Array
    ox: number
    oy: number
    drawZoom: number
    brosse: BrushOptions
    couleur: string
    alpha: number
    layerId: number
    nd: number
  }): number
  /** Le profil géométrique d'une brosse nommée (`tools.brushParams`). */
  profilBrosse(kind: string): { geo: BrushOptions; size: number; alpha: number }
  /** Un nœud PROVISOIRE entre au fichier — un trait qui y naît le matérialise. */
  materialiserNoeud(nd: number): void
  /** Un repère par son id, ou `null`. */
  repereParId(id: number): { id: number; nom: string; x: number; y: number; zoom: number; angle: number; nd?: number } | null
  /** Le calque courant, et la garde de ses deux refus (verrouillé, masqué). */
  calqueCourant(): number
  refusDeCalque(layerId: number): string | null
```

- [ ] **Step 7 : écrire `src/api/commandes/dessin.ts`**

```ts
import { erreur, type Cadre, type Commande } from '../schema'
import { resoudreCadre, triadePourAddStroke, versCadre } from '../cadre'
import { echantillonnerChemin, type ProfilPression } from '../chemin'
import { profilDuStyle, type Kit } from '../style'
import type { ApiHote } from '../hote'
import type { Session } from './session'

interface EntreeChemins {
  cadre?: Cadre
  calqueId?: number
  objet?: string
  chemins: Array<{
    d: string
    style?: string
    brosse?: string
    taille?: number
    couleur?: string
    opacite?: number
    pression?: ProfilPression
  }>
}

interface EntreeTrait {
  cadre?: Cadre
  points: number[][]
  style?: string
  brosse?: string
  taille?: number
  couleur?: string
  opacite?: number
  profil?: Record<string, unknown>
  calqueId?: number
}

/** La boîte d'un lot de traits, en unités de CADRE. */
function boiteDesTraits(hote: ApiHote, ids: number[], r: ReturnType<typeof resoudreCadre>): {
  x: number; y: number; w: number; h: number
} | null {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const id of ids) {
    const s = hote.strokes[id]
    if (s === undefined || s.deleted) continue
    for (const [wx, wy] of [[s.wx0, s.wy0], [s.wx1, s.wy0], [s.wx1, s.wy1], [s.wx0, s.wy1]] as const) {
      const c = versCadre(r, wx, wy)
      if (c.x < x0) x0 = c.x
      if (c.x > x1) x1 = c.x
      if (c.y < y0) y0 = c.y
      if (c.y > y1) y1 = c.y
    }
  }
  return x1 > x0 ? { x: +x0.toFixed(3), y: +y0.toFixed(3), w: +(x1 - x0).toFixed(3), h: +(y1 - y0).toFixed(3) } : null
}

export function commandesDessin(
  hote: ApiHote,
  session: Session,
  kit: () => Kit,
  /** Pousse l'op d'un trait posé (dans le lot ouvert s'il y en a un). */
  noterAjout: (id: number) => void,
  /** Nomme d'un coup ce qui vient d'être posé (branché en Task 8, `null` avant). */
  nommer: ((ids: number[], nom: string) => void) | null,
  /**
   * Les deux compteurs du rythme vivant (branchés en Task 10). Ils vivent sur la
   * file, parce que c'est elle que le banc interroge — et une règle non comptée
   * par l'instrument n'est qu'une intention (leçon n°104). En Task 5 : deux
   * fonctions vides, le rythme `vivant` n'existant pas encore.
   */
  compteurs: { point(): void; trait(): void },
): Commande<never, unknown>[] {
  const calqueVise = (demande: number | undefined): number => {
    const id = demande ?? hote.calqueCourant()
    const refus = hote.refusDeCalque(id)
    if (refus !== null) throw erreur('verrou', refus)
    return id
  }

  return [
    {
      nom: 'dessin.chemins', mutante: true,
      entree: SCHEMA_CHEMINS,
      description:
        'Pose un ou plusieurs traits décrits en chemins SVG (M L H V C S Q T A Z) dans le cadre. C’est la commande principale : un trait = un `d`.',
      /**
       * DÉCOUPABLE AU GRAIN DU CHEMIN. Un `addStroke` ne se coupe pas en deux —
       * il écrirait un enregistrement à moitié fait dans le document. Un chemin
       * est borné à 4 096 points d'échantillonnage par le parseur, donc ce grain
       * a un coût borné, et c'est ce qui rend le budget de 3 ms tenable sans
       * jamais laisser le document dans un état intermédiaire.
       */
      demarrer: (e: EntreeChemins) => {
        const r = resoudreCadre(e.cadre ?? session.cadre, hote)
        if (r.nd !== 0) hote.materialiserNoeud(r.nd)
        const layerId = calqueVise(e.calqueId)
        const ids: number[] = []
        let i = 0
        return {
          pas(finMs: number): boolean {
            while (i < e.chemins.length) {
              const c = e.chemins[i]!
              const profil = profilDuStyle(kit(), c, hote)
              const ech = echantillonnerChemin(c.d, {
                taille: profil.brosse.size,
                pression: c.pression ?? 0.5,
              })
              const t = triadePourAddStroke(r, ech.points)
              const id = hote.poserTrait({
                points: t.points, ox: t.ox, oy: t.oy, drawZoom: t.drawZoom,
                brosse: profil.brosse, couleur: profil.couleur, alpha: profil.alpha,
                layerId, nd: t.nd,
              })
              ids.push(id)
              noterAjout(id)
              i++
              if (performance.now() >= finMs) return i >= e.chemins.length
            }
            return true
          },
          sortie() {
            if (e.objet !== undefined && nommer !== null) nommer(ids, e.objet)
            hote.repeindre()
            return { ids, boite: boiteDesTraits(hote, ids, r), opId: ids.length }
          },
        }
      },
    },
    {
      nom: 'dessin.trait', mutante: true,
      entree: SCHEMA_TRAIT,
      description:
        'Pose UN trait à partir de points bruts [[x, y, p?], …] dans le cadre. Le niveau brut : rejeu de gestes, bancs bit-identiques au semis.',
      executer: (e: EntreeTrait) => {
        const r = resoudreCadre(e.cadre ?? session.cadre, hote)
        if (r.nd !== 0) hote.materialiserNoeud(r.nd)
        const layerId = calqueVise(e.calqueId)
        /**
         * `profil` — L'ÉCHAPPATOIRE BRUTE, et elle a une raison unique : rendre
         * `dessin.trait` capable de reproduire un enregistrement EXISTANT au bit
         * près (le semis, un rejeu, un `.encre` relu). Le construire par
         * `profilDuStyle` y ajouterait les champs de `brushParams` et l'égalité
         * ne serait plus qu'approximative. Les champs absents restent ABSENTS
         * de l'objet stocké : c'est ce qui rend l'identité littérale.
         */
        const p = e.profil !== undefined
          ? { brosse: e.profil as unknown as import('../../tessellate').BrushOptions,
              couleur: e.couleur ?? '#000000', alpha: e.opacite ?? 1 }
          : profilDuStyle(kit(), e, hote)
        const t = triadePourAddStroke(r, e.points)
        const id = hote.poserTrait({
          points: t.points, ox: t.ox, oy: t.oy, drawZoom: t.drawZoom,
          brosse: p.brosse, couleur: p.couleur, alpha: p.alpha, layerId, nd: t.nd,
        })
        noterAjout(id)
        hote.repeindre()
        return { id, opId: id }
      },
    },
  ] as Commande<never, unknown>[]
}
```

Et, dans `src/api/schema.ts`, ajouter avant `SCHEMAS` :

```ts
const S_PROFIL_STYLE: Readonly<Record<string, Schema>> = {
  style: { t: 'texte', max: 64 },
  brosse: {
    t: 'enum',
    valeurs: [
      'pen', 'paint', 'tech', 'highlight', 'crayon', 'crayonGras', 'fusain', 'bille',
      'plume', 'calligraphie', 'monoligne', 'traceur', 'marqueur', 'feutre',
      'pinceauSouple', 'pinceauSec',
    ],
  },
  taille: { t: 'nombre', min: 0.1, max: 4000 },
  couleur: { t: 'texte', max: 9, motif: '^#[0-9a-fA-F]{6}$' },
  opacite: { t: 'nombre', min: 0.01, max: 1 },
}

/** `BrushOptions` en schéma — l'échappatoire brute de `dessin.trait`. */
export const S_PROFIL_BRUT: Schema = {
  t: 'objet',
  champs: {
    size: { t: 'nombre', min: 0.01, max: 4000 },
    thinning: { t: 'nombre', min: -1, max: 1 },
    streamline: { t: 'nombre', min: 0, max: 1 },
    simulatePressure: { t: 'booleen' },
    minRadius: { t: 'nombre', min: 0, max: 1000 },
    taperStart: { t: 'nombre', min: 0, max: 4000 },
    taperEnd: { t: 'nombre', min: 0, max: 4000 },
    taperTip: { t: 'nombre', min: 0, max: 1 },
    tip: { t: 'enum', valeurs: ['round', 'flat'] },
  },
  requis: ['size', 'thinning', 'streamline', 'simulatePressure'],
}

export const SCHEMA_CHEMINS: Schema = {
  t: 'objet',
  champs: {
    cadre: S_CADRE,
    calqueId: { t: 'nombre', entier: true, min: 0 },
    objet: { t: 'texte', max: 120 },
    chemins: {
      t: 'liste', min: 1, max: 500,
      de: {
        t: 'objet',
        champs: { d: { t: 'texte', max: 20000 }, ...S_PROFIL_STYLE, pression: { t: 'pression' } },
        requis: ['d'],
      },
    },
  },
  requis: ['chemins'],
}

export const SCHEMA_TRAIT: Schema = {
  t: 'objet',
  champs: {
    cadre: S_CADRE,
    calqueId: { t: 'nombre', entier: true, min: 0 },
    profil: S_PROFIL_BRUT,
    ...S_PROFIL_STYLE,
    points: {
      t: 'liste', min: 1, max: 4096,
      de: { t: 'liste', min: 2, max: 3, de: { t: 'nombre' } },
    },
  },
  requis: ['points'],
}
```

et deux entrées de plus dans `SCHEMAS` :

```ts
  'dessin.chemins': {
    entree: SCHEMA_CHEMINS,
    description:
      'Pose un ou plusieurs traits décrits en chemins SVG (M L H V C S Q T A Z) dans le cadre. Un trait = un `d`. `objet` nomme d’un coup tout ce qui est posé.',
    mutante: true,
  },
  'dessin.trait': {
    entree: SCHEMA_TRAIT,
    description:
      'Pose UN trait à partir de points bruts [[x, y, p?], …]. Le niveau brut : rejeu de gestes et bancs bit-identiques.',
    mutante: true,
  },
```

- [ ] **Step 8 : brancher dans `src/api/index.ts`**

Après `inscrire(commandesSession(...))`, remplacer par :

```ts
  const kit = kitVide()
  const noterAjout = (id: number): void => {
    hote.history.push({ type: 'add', id })
    hote.marquerSale(id)
  }
  inscrire(commandesSession(session, etat, (c) => resoudreCadre(c, hote)))
  inscrire(commandesDessin(hote, session, () => kit, noterAjout, null, { point: () => {}, trait: () => {} }))
```

avec les imports correspondants (`resoudreCadre` depuis `./cadre`, `kitVide` depuis `./style`, `commandesDessin` depuis `./commandes/dessin`).

- [ ] **Step 9 : brancher les cinq portes dans `src/main.ts`**

Dans l'objet passé à `creerApi`, ajouter :

```ts
  poserTrait: (o) => {
    const rec = addStroke(
      o.points, o.ox, o.oy, o.drawZoom, o.brosse, o.couleur,
      // Jamais verrouillé en épaisseur : un trait posé par la façade doit
      // grossir avec le dessin, comme l'encre tracée à côté de lui.
      false,
      o.alpha, o.layerId, o.nd,
    )
    persist.markDirty(rec.id)
    return rec.id
  },
  profilBrosse: (kind) => {
    const p = tools.brushParams(kind as ToolKind)
    return { geo: p.geo, size: p.size, alpha: p.alpha }
  },
  materialiserNoeud: (nd) => materialiserNoeud(nd),
  repereParId: (id) => etatReperes().reperes.find((r) => r.id === id) ?? null,
  calqueCourant: () => stack.activeId,
  refusDeCalque: (layerId) => {
    // LES MÊMES DEUX REFUS que le posé de pinceau et que le texte
    // (main.ts:21574), par la même porte : une exception ici serait une
    // exception à retenir, et un refus muet serait indiscernable d'un bug.
    if (stack.isLocked(layerId)) return `Calque ${layerId} verrouillé — déverrouille-le pour y poser de l’encre`
    const rec = stack.layers().find((l) => l.id === layerId)
    if (rec === undefined) return `Calque ${layerId} inconnu`
    if (!stack.effVisible(rec)) return `Calque ${layerId} masqué — rends-le visible pour y poser de l’encre`
    return null
  },
  marquerSale: (id) => persist.markDirty(id),
```

et ajouter `marquerSale(id: number): void` à `ApiHote`.

- [ ] **Step 10 : relancer le banc**

```bash
npm run banc:api
```

Attendu : les cas de T1 restent verts, les seize cas du parseur passent, le cas bit-à-bit passe et ses deux contre-preuves TOMBENT. Ligne de bilan attendue : `── 28 OK · 0 KO · 3 contre-preuve(s), 0 ratée(s)` puis `✓ vert, contre-preuves jouées`.

- [ ] **Step 11 : `npm run build`**

```bash
npm run build 2>&1 | grep -E "error|dist/assets/.*\.js"
```

Attendu : zéro `error`, gzip du chunk principal toujours sous référence + 30 ko.

- [ ] **Step 12 : auto-checklist des 6 classes**

1. **Unités (n°50)** — c'est LA classe de cette tranche. `CadreResolu` nomme ses trois référentiels (`xm/ym/wm/hm` monde du nœud `nd`, `u` monde-par-unité, coordonnées de cadre 0..1000). L'invariant `u · drawZoom = 1` est écrit et testé par le cas « cadre boîte · drawZoom = 1000/w ». `versCadre` est l'inverse algébrique de `versMonde`, pas une seconde dérivation. La tolérance passée à `bezierPoints` est en unités de CADRE, comme `taille` — et elle est un PARAMÈTRE, l'aplatissement vivant dans `src/primitives.ts`.
2. **État transitoire (n°49)** — aucun nouveau drapeau porté par un trait ou un calque. La reprise de `dessin.chemins` porte sur un index local `i`, détruit avec la commande.
3. **TDZ (n°11)** — `addStroke`, `tools`, `stack`, `persist`, `etatReperes`, `materialiserNoeud` sont tous atteints depuis l'objet passé à `creerApi` (ligne 22957), donc bien après `tools.install`. Vérifier par `grep -n "^function addStroke\|^function materialiserNoeud\|^const tools\|^const persist" src/main.ts` que chaque ligne est inférieure à 22957.
4. **Boucle de travail de fond (n°33/50)** — `poserTrait` appelle `addStroke`, qui met en file de montage : convergence normale du moteur. Aucune recuisson n'est déclenchée par la façade ; après convergence + 1 chemin, le système se stabilise comme avec un trait de la main.
5. **Fondu et geste (n°47/41)** — un trait posé par la façade APPARAÎT, il suit donc le fondu normal d'un trait neuf, ce qui est exact : c'est bien une apparition, pas un déplacement.
6. **Vérité document vs état de rendu (n°48/43)** — `boiteDesTraits` lit `s.wx0..wy1` sur `strokes[]`, jamais un chunk, un mesh ni une tuile.

- [ ] **Step 13 : garde `hot-path-guard`, EN BLOQUANT**

> Relis UNIQUEMENT le diff non committé (`git diff -- src/`). Contexte : deuxième tranche de l'API interne — le cadre « mille » (`src/api/cadre.ts` : conversions cadre ⇄ monde et triade `addStroke`), le parseur de chemins SVG avec échantillonnage adaptatif (`src/api/chemin.ts`), et deux commandes `dessin.chemins` / `dessin.trait` qui appellent `addStroke` depuis la file, hors chemin chaud. Pour chaque comparaison numérique nouvelle : donne l'unité des DEUX membres et le nœud dans lequel elle est exprimée. Vérifie spécifiquement : (a) que `triadePourAddStroke` produit `originX/originY`, `drawZoom` et `nd` issus du MÊME nœud, comme `endStroke` le fait à main.ts:17208-17213 ; (b) que la rotation appliquée aux points est bien celle d'`endStroke` (main.ts:17188-17196) et pas son inverse ; (c) que `versCadre` est l'inverse exact de `versMonde` (déroule l'algèbre) ; (d) que `chemin.ts` ne contient AUCUN aplatissement de courbe et délègue tout à `src/primitives.ts` — cite chaque appel ; (e) que le lecteur de drapeaux d'arc ne peut pas avaler un nombre ; (e-bis) que `verser()` jette bien le premier point de chaque morceau et ne peut donc pas dupliquer un point de jonction ; (f) qu'aucune allocation par frame n'est introduite dans le ticker de drainage ; (g) que `profilDuStyle` ne met JAMAIS `size` à l'échelle d'un facteur externe (leçon n°60) et qu'il force `simulatePressure: false` (leçon n°56). Réponds par une liste fichier:ligne argumentée, ou « RAS ».

- [ ] **Step 14 : commit**

```bash
git add src/api bancs/banc-api.mjs src/main.ts
git commit -m "$(cat <<'EOM'
API interne T2 — le cadre « mille » et les chemins SVG : 1000 unités = la largeur du cadre, une unité = un pixel de dessin, parseur M L H V C S Q T A Z avec échantillonnage adaptatif et profil de pression

`drawZoom = 1000 / largeur` par construction, donc `taille: 6` veut dire
« 6 unités de cadre » sans conversion. `chemin.ts` lit la GRAMMAIRE et rien
d'autre : il calcule les points de contrôle et délègue l'échantillonnage à
`src/primitives.ts` — aucun aplatissement n'est écrit ici, c'est la raison
d'être des tranches P1 à P3. `A` converti en cubiques, drapeaux d'arc lus à
part (ils peuvent être collés au nombre suivant). Pression appliquée en
abscisse curviligne, `simulatePressure` toujours faux (n°56), fuseaux mis à
l'échelle et jamais `size` (n°60).

Auto-checklist (protocole §2) : unités — trois référentiels NOMMÉS dans
`CadreResolu`, invariant u·drawZoom = 1 asserté au banc · aucun drapeau porté
par un trait · TDZ RAS · aucune boucle de fond · fondu normal d'apparition ·
la boîte se lit sur `strokes[]`.

Banc : `npm run banc:api` — 28 OK · 0 KO · 3 contre-preuves jouées ;
`dessin.trait` bit-identique au semis (points octet à octet).
Garde `hot-path-guard` : RAS.

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01Ds85RCdcSpgcrgAW9AvUJF
EOM
)"
```

---

## Task 6 (P4 + P5 + `dessin.primitive`) : les trois derniers producteurs branchés sur `src/primitives.ts`

> Cette tâche ferme le chantier ouvert par les Tasks 1 à 3. **P4** : la marquee de sélection cesse d'avoir sa propre ellipse. **P5** : `quickShape` cesse de construire ses points et gagne les quatre formes que le classifieur n'atteignait pas. Et `dessin.primitive` de l'API naît directement sur le générateur commun — c'était tout l'objet de l'ordre choisi.

**Files:**
- Modify: `src/main.ts:8020-8090` (`ellipseSegments` et `marqueePoly` consomment `src/primitives.ts`)
- Modify: `src/quickshape.ts` (union `ShapeResult.poly.forme` élargie, fonction `regulariser`, branchement dans `quickShape()` ligne ~269)
- Modify: `src/api/schema.ts` (`SCHEMA_PRIMITIVE`, `FORMES`, `REQUIS_PAR_FORME`)
- Modify: `src/api/commandes/dessin.ts` (`dessin.primitive`)
- Create: `bancs/banc-selection-marquee.mjs`, `bancs/ligne-de-base-marquee.json` (le témoin, **committé avec la tranche**)
- Modify: `package.json` (scripts `banc:selection-marquee` et `banc:capture-marquee`)
- Modify: `bancs/banc-api.mjs` (cas T6)
- Vérifier : `npm run banc:quickshape` et `npm run banc:primitives` doivent rester **verts**

**Interfaces:**
- Consumes de `src/primitives.ts` : `rectPlat`, `ellipsePlat`, `ellipseSegments`, `boiteDuGeste`, `rectPoints`, `rectArrondiPoints`, `polygonePoints`, `etoilePoints`, `polyPoints`, `linePoints`, `ellipsePoints`, `arcPoints`, `bezierPoints`, `tournerPoints`.
- Consumes du moteur : `marqueeBuf` (`src/main.ts:8034`), `SelMode`, `selectByLasso`, `simplifier` (`src/quickshape.ts:98`), `MARQUEE_ERR_PX`.
- Produces:
  ```ts
  // src/quickshape.ts — l'union s'élargit, rien d'autre ne change de type.
  //   forme: 'polyline' | 'triangle' | 'quad' | 'rectangle' | 'carre' | 'polygone' | 'etoile'
  // src/api/schema.ts
  export const FORMES = [
    'ligne', 'polyligne', 'polygone', 'rectangle', 'carre',
    'ellipse', 'cercle', 'arc', 'etoile', 'bezier',
  ] as const
  export type Forme = (typeof FORMES)[number]
  export const REQUIS_PAR_FORME: Readonly<Record<Forme, readonly string[]>>
  export const SCHEMA_PRIMITIVE: Schema
  ```

---

- [ ] **Step 1 : écrire `bancs/banc-selection-marquee.mjs` et son mode CAPTURE**

`ls bancs` ne contient **aucun** banc de marquee : `banc-cout-lasso.mjs` mesure un coût, `banc-rotation-selection.mjs` une transformation. Il en faut donc un neuf, et il suit le **même motif de témoin** que `banc-primitives` — c'est-à-dire celui de `banc-etage.mjs` : un mode `--capture` sur le build nu, un fichier de ligne de base committé, et une prémisse qui refuse une base relevée sur l'arbre patché.

P4 touche la sélection, c'est-à-dire un geste que Reda utilise tous les jours. Son oracle est **les ids sélectionnés**, sur quatre régimes, deux modes et trois documents : si un seul id change, la géométrie du polygone a bougé.

```js
/**
 * BANC — LA MARQUEE DE SÉLECTION, avant / après P4.
 *
 * `marqueePoly` (main.ts:8054) avait sa PROPRE ellipse et sa propre boîte de
 * geste — le troisième producteur de formes du dépôt. P4 les remplace par
 * `src/primitives.ts`.
 *
 * L'ORACLE N'EST PAS LA FORME DU POLYGONE, qui n'est visible nulle part, mais
 * ce que la sélection ATTRAPE : les ids. Un id de différence = une géométrie
 * qui a bougé. C'est une mesure indirecte, et il faut le dire (leçon n°122) :
 * elle ne verrait pas un déplacement de polygone trop petit pour changer le
 * jeu de traits mordus. Le cas « polygone octet à octet » qui le verrait est
 * déclaré NON JOUÉ plus bas, avec ce qui manque pour le monter.
 *
 * COMMENT ON LE JOUE, dans l'ordre :
 *
 *   1. sur le build NU (le commit parent de P4, `src` PROPRE) :
 *        npm run banc:capture-marquee   → écrit bancs/ligne-de-base-marquee.json
 *   2. après la tranche :
 *        npm run banc:selection-marquee → relit ce fichier et le diffe
 */
import { execSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { frame, geste, jouer, ouvrir } from './harnais.mjs'
import { choisirOutil } from './pilote.mjs'

const FICHIER_BASE = fileURLToPath(new URL('./ligne-de-base-marquee.json', import.meta.url))
/** Le commit du relevé : le PARENT de la tranche P4. À renseigner au relevé. */
const BASE_ATTENDUE = '________'

const identite = () => ({
  build: execSync('git rev-parse --short HEAD').toString().trim(),
  propre: execSync('git status --porcelain -- src').toString().trim() === '',
  quand: new Date().toISOString(),
})

/** Les trois documents : clairsemé, dense, et un mélange d'échelles. */
const DOCUMENTS = ['?seed=40', '?seed=900', '?seed=3000']
/** Les quatre régimes du geste : libre, carré (⇧), centré (⌥), et les deux. */
const REGIMES = [
  { nom: 'libre', shift: false, alt: false },
  { nom: 'carré (⇧)', shift: true, alt: false },
  { nom: 'centré (⌥)', shift: false, alt: true },
  { nom: 'carré + centré', shift: true, alt: true },
]

/** LE RELEVÉ, une seule fonction pour les deux côtés — 24 combinaisons. */
async function relever() {
  const out = { ...identite(), ids: {} }
  for (const doc of DOCUMENTS) {
    for (const mode of ['rect', 'ellipse']) {
      const { page, cdp, fermer } = await ouvrir({ query: doc })
      try {
        await choisirOutil(page, 'selection')
        await page.click(`#btn-sel-mode-${mode}`)
        await frame(page, 2)
        for (const r of REGIMES) {
          // Un vrai glisser, échantillonné : pas deux points téléportés.
          const pts = []
          for (let i = 0; i <= 20; i++) pts.push([360 + (i * 300) / 20, 300 + (i * 190) / 20, 0.5])
          await geste(cdp, pts, { type: 'mouse', modif: { shift: r.shift, alt: r.alt } })
          await frame(page, 3)
          const ids = await page.evaluate(() =>
            [...window.__encre.selection()].map((s) => s.id ?? s).sort((a, b) => a - b))
          out.ids[`${doc}|${mode}|${r.nom}`] = ids.join(',')
          // UN CAS RANGE CE QU'IL A SORTI (leçon n°102) : une sélection laissée
          // en place fixerait silencieusement la prémisse de la suivante.
          await page.keyboard.press('Escape')
          await frame(page, 2)
        }
      } finally { await fermer() }
    }
  }
  return out
}

/* ═══════════ MODE CAPTURE — `npm run banc:capture-marquee` ═══════════ */
if (process.argv.includes('--capture')) {
  const out = await relever()
  writeFileSync(FICHIER_BASE, JSON.stringify(out, null, 1))
  const n = Object.keys(out.ids).length
  console.log(`\n══ ligne de base ÉCRITE — ${FICHIER_BASE}`)
  console.log(`  build ${out.build} · arbre ${out.propre ? 'PROPRE' : '⚠️ MODIFIÉ'} · ${n} combinaisons`)
  console.log(`\n  → renseigne BASE_ATTENDUE = '${out.build}' dans bancs/banc-selection-marquee.mjs`)
  process.exit(out.propre ? 0 : 1)
}

/* ═══════════════════════ MODE ORDINAIRE ═══════════════════════ */
const base = existsSync(FICHIER_BASE) ? JSON.parse(readFileSync(FICHIER_BASE, 'utf8')) : null

await jouer('BANC — marquee de sélection : rectangle et ellipse sur primitives.ts', async (j) => {
  j.cas('prémisse · ligne de base présente, relevée sur le bon commit et sur un `src` PROPRE',
    `fichier présent · build ${BASE_ATTENDUE} · src propre au relevé`,
    base === null
      ? `ABSENT — joue « npm run banc:capture-marquee » sur ${BASE_ATTENDUE} nu`
      : `build ${base.build} · arbre ${base.propre ? 'propre' : '⚠️ MODIFIÉ'} · ${base.quand}`,
    base !== null && base.build === BASE_ATTENDUE && base.propre === true)

  const mesure = await relever()
  const cles = base === null ? Object.keys(mesure.ids) : Object.keys(base.ids)
  j.cas('prémisse · les 24 combinaisons ont été jouées des deux côtés',
    '24 combinaisons', `${cles.length} attendues · ${Object.keys(mesure.ids).length} mesurées`,
    cles.length === 24 && Object.keys(mesure.ids).length === 24)

  for (const cle of cles) {
    const attendu = base === null ? null : base.ids[cle]
    const obtenu = mesure.ids[cle] ?? ''
    j.cas(`marquee · ${cle} attrape EXACTEMENT les mêmes traits qu’avant P4`,
      attendu === null ? '(pas de témoin)' : `${attendu.split(',').filter(Boolean).length} id(s)`,
      `${obtenu.split(',').filter(Boolean).length} id(s)`,
      attendu !== null && obtenu === attendu)
  }

  /**
   * CONTRE-PREUVE — elle sabote l'INSTRUMENT (leçon n°104) : on ampute une des
   * listes attendues d'un élément, et l'oracle doit le voir. Elle interroge la
   * capacité du banc à VOIR un écart, jamais l'état de la sélection, donc elle
   * survit à tous les correctifs.
   */
  const uneCle = cles[0]
  const reference = base === null ? '' : (base.ids[uneCle] ?? '')
  const ampute = reference.split(',').slice(1).join(',')
  j.cas('contre-preuve · une liste d’ids amputée d’un élément DOIT faire tomber la comparaison',
    'l’oracle accepte une liste amputée', `${ampute.length} vs ${reference.length} caractères`,
    ampute === reference, { contrePreuve: true })

  /**
   * CE QUE CE BANC NE VOIT PAS, déclaré plutôt que tu (leçon n°122) : un
   * polygone déplacé de moins que l'écart au trait le plus proche attrape les
   * mêmes ids. La preuve directe serait la comparaison de `marqueeBuf` octet à
   * octet, et elle demande une sonde que `__encre` n'expose pas aujourd'hui.
   */
  j.nonJoue('le POLYGONE lui-même est identique octet à octet',
    '`__encre` n’expose pas `marqueeBuf` — pour monter ce cas, publier une sonde de lecture seule à côté de `__encre.selection()`, puis comparer les tableaux plats des deux côtés')
})
```

Ajouter dans `package.json` :

```json
    "banc:selection-marquee": "node bancs/banc-selection-marquee.mjs",
    "banc:capture-marquee": "node bancs/banc-selection-marquee.mjs --capture"
```

⚠️ Deux points à **vérifier au code avant de lancer** : le sélecteur des onglets de mode (`#btn-sel-mode-rect` / `#btn-sel-mode-ellipse`) se relève dans `src/tools.ts` (`SEL_MODES`, ~ligne 903) — `bancs/pilote.mjs` documente le motif ; et la sonde de sélection, par `grep -n "selection" src/main.ts | grep "__encre"` — si `__encre` l'expose sous un autre nom, employer celui-là, **jamais** en ajouter un second.

- [ ] **Step 2 : relever la ligne de base sur l'arbre NU**

```bash
git status --porcelain -- src   # doit être VIDE
git rev-parse --short HEAD      # le commit à reporter dans BASE_ATTENDUE
npm run dev &
npm run banc:capture-marquee
```

Attendu : `ligne de base ÉCRITE`, `arbre PROPRE`, 24 combinaisons, et la ligne `→ renseigne BASE_ATTENDUE = '…'`. Reporter le commit, puis lancer le banc ordinaire : **26 cas verts**, la contre-preuve qui tombe, un cas non joué déclaré, code de sortie **3**.

- [ ] **Step 3 : P4 — `marqueePoly` consomme `src/primitives.ts`**

Dans `src/main.ts`, **supprimer** la fonction `ellipseSegments` (lignes ~8027-8030) et son doc-comment de plafond, puis remplacer le corps de `marqueePoly` (8054-8090) par :

```ts
/**
 * RECTANGLE et ELLIPSE → un POLYGONE en px écran (T4).
 *
 * C'est tout ce que les deux modes sont : aucune géométrie neuve n'entre dans
 * le moteur de sélection. Le polygone repart dans `selectByLasso` TEL QUEL, et
 * hérite donc sans une ligne de plus de la règle non nulle, de la découpe
 * différée, du garde d'arc de la 2bis et de la teinte de la T1.
 *
 * P4 — LA GÉOMÉTRIE VIENT DE `src/primitives.ts`. Cette fonction avait sa
 * PROPRE ellipse et sa propre boîte de geste ; c'était le troisième producteur
 * des mêmes formes du dépôt (leçon n°66). Il n'en reste que le pilotage :
 * décider quelle forme, avec quelle finesse, dans quel tampon.
 *
 * ⚠️ LES VARIANTES PLATES, ET C'EST UNE CONTRAINTE DE CHEMIN CHAUD, pas un
 * goût. Cette fonction est appelée à chaque `pointermove` d'un glisser de
 * marquee — jusqu'à 120 fois par seconde. `rectPoints` et `ellipsePoints`
 * rendent un `number[][]`, donc une allocation par point et par frame ;
 * `rectPlat` et `ellipsePlat` écrivent dans `marqueeBuf`, qui est réécrit en
 * place et jamais recréé. Le tampon reste la propriété de `main.ts` : les
 * primitives ne retiennent rien.
 *
 * ⚠️ `MARQUEE_ERR_PX` est passée en PARAMÈTRE et non lue par le module de
 * primitives : elle est en pixels ÉCRAN, et `primitives.ts` n'a pas d'unité
 * (leçon n°50). C'est l'appelant qui sait dans quel repère il travaille.
 */
function marqueePoly(
  mode: SelMode,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  carre: boolean,
  centre: boolean,
): number[] {
  const b = boiteDuGeste(x0, y0, x1, y1, carre, centre)
  if (mode !== 'ellipse') return rectPlat(marqueeBuf, b.x0, b.y0, b.x1, b.y1)
  const cx = (b.x0 + b.x1) / 2
  const cy = (b.y0 + b.y1) / 2
  const rx = Math.abs(b.x1 - b.x0) / 2
  const ry = Math.abs(b.y1 - b.y0) / 2
  // `ferme` reste FAUX : le polygone de sélection ne double pas son premier
  // point, et le doubler ajouterait une arête de longueur nulle au comptage
  // des croisements de la règle non nulle.
  return ellipsePlat(marqueeBuf, cx, cy, rx, ry, ellipseSegments(Math.max(rx, ry), MARQUEE_ERR_PX))
}
```

et compléter l'import en tête de `src/main.ts` :

```ts
import { boiteDuGeste, ellipsePlat, ellipsePoints, ellipseSegments, linePoints, rectPlat } from './primitives'
```

⚠️ Vérifier que `MARQUEE_ERR_PX` est bien le nom de la constante d'erreur (`grep -n "MARQUEE_ERR_PX" src/main.ts`) et qu'elle reste déclarée dans `main.ts` : c'est une tolérance en pixels d'écran, elle appartient à l'appelant.

- [ ] **Step 4 : relancer le banc de la marquee — l'échange doit être invisible**

```bash
npm run banc:selection-marquee
```

Attendu : **les 24 mêmes listes d'ids** que dans `bancs/ligne-de-base-marquee.json`, donc 26 cas verts, la contre-preuve qui tombe, et le code **3** du cas non joué. Toute différence d'ids signale que la boîte de geste ou le nombre de segments a changé : **relire le diff, et surtout ne jamais rejouer `banc:capture-marquee`** — ce serait effacer le témoin avec le défaut qu'il vient d'attraper.

- [ ] **Step 5 : écrire les cas de banc de P5 et de `dessin.primitive`, qui échouent**

Dans `bancs/banc-api.mjs`, après les cas de la Task 5 :

```js
    /* ─────────────────── T6 — les primitives de l'API ───────────────────── */
    const primitives = [
      ['ligne', { forme: 'ligne', x1: 100, y1: 100, x2: 900, y2: 300 }],
      ['polyligne', { forme: 'polyligne', sommets: [[100, 400], [300, 500], [500, 400], [700, 520]] }],
      ['polygone régulier à 6 côtés', { forme: 'polygone', cx: 500, cy: 500, r: 200, cotes: 6 }],
      ['rectangle', { forme: 'rectangle', x1: 300, y1: 400, x2: 700, y2: 600 }],
      ['rectangle à coins arrondis', { forme: 'rectangle', x1: 300, y1: 400, x2: 700, y2: 600, coins: 40 }],
      ['rectangle tourné de 30°', { forme: 'rectangle', x1: 300, y1: 400, x2: 700, y2: 600, rotation: 30 }],
      ['carré', { forme: 'carre', cx: 500, cy: 500, cote: 300 }],
      ['ellipse', { forme: 'ellipse', cx: 500, cy: 500, rx: 300, ry: 150 }],
      ['cercle', { forme: 'cercle', cx: 500, cy: 500, r: 220 }],
      ['arc', { forme: 'arc', cx: 500, cy: 500, r: 250, a0: 0, a1: 120 }],
      ['étoile à 5 branches', { forme: 'etoile', cx: 500, cy: 500, rExt: 250, rInt: 110, branches: 5 }],
      ['bézier cubique', { forme: 'bezier', x1: 100, y1: 800, cx1: 300, cy1: 600, cx2: 700, cy2: 950, x2: 900, y2: 800 }],
    ]
    for (const [nom, forme] of primitives) {
      const r = await appeler(page, 'dessin.primitive', {
        cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
        ...forme, brosse: 'tech', taille: 4, couleur: '#101010',
      })
      j.cas(`primitive · ${nom}`, '1 trait posé',
        `ok ${r.ok} · ${r.ok ? `${r.sortie.ids.length} id(s)` : r.erreur.message}`,
        r.ok === true && r.sortie.ids.length === 1)
    }

    /**
     * LA PREUVE QUE L'API ET LA MAIN PARTAGENT LE GÉNÉRATEUR : un carré posé
     * par `dessin.primitive` a exactement 65 points, le compte que
     * `banc:primitives` a mesuré sur `rectPoints`. Un second producteur ne
     * tomberait pas sur ce chiffre par hasard.
     */
    const carreApi = await appeler(page, 'dessin.primitive', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      forme: 'carre', cx: 500, cy: 500, cote: 100, brosse: 'tech', taille: 4, couleur: '#101010',
    })
    const nbPts = await page.evaluate((id) => window.__encre.strokes[id].points.length / 3, carreApi.sortie.ids[0])
    j.cas('primitive · le carré de l’API a les 65 points de `rectPoints` (même générateur que la main)',
      '65 points', String(nbPts), nbPts === 65)

    const champManquant = await appeler(page, 'dessin.primitive', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      forme: 'cercle', cx: 500, cy: 500, brosse: 'tech', taille: 4, couleur: '#101010',
    })
    j.cas('primitive · un champ obligatoire absent est NOMMÉ avec sa forme',
      'code "entree-invalide" · message contenant "cercle" et "r"',
      `${champManquant.erreur?.code} · ${champManquant.erreur?.message}`,
      champManquant.ok === false && champManquant.erreur.code === 'entree-invalide' &&
        champManquant.erreur.message.includes('cercle'))
    j.cas('contre-preuve · « une primitive incomplète passe » doit TOMBER',
      'ok true', `ok ${champManquant.ok}`, champManquant.ok === true, { contrePreuve: true })

    /**
     * P5 — LES MÊMES GÉNÉRATEURS DES DEUX CÔTÉS (leçon n°66) : un carré tracé
     * À LA MAIN, maintenu, doit être reconnu ET redessiné parfait.
     */
    const cote = [[420, 300], [700, 305], [705, 585], [423, 580], [420, 302]]
    const chemin = []
    for (let s = 0; s < cote.length - 1; s++) {
      for (let i = 0; i < 14; i++) {
        const t = i / 14
        chemin.push([
          cote[s][0] + (cote[s + 1][0] - cote[s][0]) * t + (i % 3) - 1,
          cote[s][1] + (cote[s + 1][1] - cote[s][1]) * t + ((i * 5) % 3) - 1,
          0.7,
        ])
      }
    }
    const avantQs = await page.evaluate(() => window.__encre.strokes.length)
    await geste(cdp, chemin, { type: 'pen', sansRelache: true })
    await page.waitForTimeout(950)
    await frame(page, 4)
    const formeQs = await page.evaluate(() => window.__encre.shapeState?.() ?? null)
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased', x: chemin[chemin.length - 1][0], y: chemin[chemin.length - 1][1],
      button: 'left', buttons: 0, clickCount: 1, pointerType: 'pen', force: 0,
    })
    await frame(page, 3)
    j.cas('P5 · un carré tracé à la main est reconnu comme « carre »',
      'forme "poly:carre"', String(formeQs),
      typeof formeQs === 'string' && formeQs === 'poly:carre')
    const apresQs = await page.evaluate(() => window.__encre.strokes.length)
    j.cas('P5 · le trait cristallisé a bien été posé',
      `${avantQs + 1} traits`, String(apresQs), apresQs === avantQs + 1)
    const ptsQs = await page.evaluate((id) => window.__encre.strokes[id].points.length / 3, avantQs)
    j.cas('P5 · la forme cristallisée sort de `rectPoints` — 65 points, comme l’API',
      '65 points', String(ptsQs), ptsQs === 65)
```

⚠️ `window.__encre.shapeState` : vérifier son nom exact (`grep -n "shapeState" src/main.ts`, la sonde existe autour de la ligne 24317). Si `__encre` l'expose autrement, corriger l'appel du banc — **jamais** ajouter une seconde sonde.

- [ ] **Step 6 : lancer et constater l'échec**

```bash
npm run banc:api
```

Attendu : rouge sur les douze cas `primitive · …` (`code inconnu`) et sur le cas P5 (`poly:quad` au lieu de `poly:carre`, et un compte de points qui n'est pas 65).

- [ ] **Step 7 : P5 — élargir `ShapeResult` et brancher la régularisation**

Dans `src/quickshape.ts`, ligne ~44, remplacer :

```ts
      /** `triangle` et `quad` sont des polygones FERMÉS ; `polyline` est ouverte.
       * Le mot dit ce que l'utilisateur voit, la mécanique est la même. */
      forme: 'polyline' | 'triangle' | 'quad'
```

par :

```ts
      /**
       * `polyline` est ouverte ; tout le reste est FERMÉ. Le mot dit ce que
       * l'utilisateur voit, la mécanique est la même — ce sont des points de
       * trait ordinaires, jamais un genre de géométrie nouveau.
       *
       * Les quatre derniers sont RÉGULARISÉS : le classifieur reconnaît la
       * forme puis la REDESSINE parfaite (angles droits exacts, rayons égaux),
       * exactement comme la ligne et l'ellipse le font depuis l'étape 4 — et
       * par les MÊMES générateurs que `dessin.primitive` de l'API
       * (`src/primitives.ts`). Un `quad` reste ce qu'il a toujours été —
       * quatre coins tels que tracés — quand aucune régularisation ne
       * s'applique.
       */
      forme: 'polyline' | 'triangle' | 'quad' | 'rectangle' | 'carre' | 'polygone' | 'etoile'
```

Compléter l'import de `./primitives` :

```ts
import {
  arcPoints, ellipsePoints, etoilePoints, linePoints, polyPoints, polygonePoints, rectPoints,
} from './primitives'
```

Remplacer le bloc du polygone fermé (ligne ~269) :

```ts
  if (diagP >= 40 && dBoucle < Math.max(18, diagP * 0.16)) {
    idx = simplifier(points, tol)
    if (idx.length >= 4 && idx.length <= 5) {
      const coinsP = idx.slice(0, -1).map((i) => [points[i]![0]!, points[i]![1]!, press])
      return {
        kind: 'poly',
        forme: coinsP.length === 3 ? 'triangle' : 'quad',
        points: polyPoints(coinsP, true, press),
        sommets: coinsP,
        ferme: true,
        press,
      }
    }
  }
```

par :

```ts
  if (diagP >= 40 && dBoucle < Math.max(18, diagP * 0.16)) {
    idx = simplifier(points, tol)
    /**
     * ⚠️ LA BORNE MONTE DE 5 À 14 SOMMETS, et c'est strictement additif : le
     * cas 4-5 rend EXACTEMENT ce qu'il rendait (triangle, quad), la
     * régularisation ne s'appliquant qu'aux tracés qui passent ses tests
     * serrés. Au-delà de 5, `regulariser` rend `null` dès que ce n'est ni un
     * polygone régulier ni une étoile — et le classifieur retombe alors sur
     * l'arc puis la polyligne, comme avant ce diff, aux mêmes seuils.
     */
    if (idx.length >= 4 && idx.length <= 14) {
      const coinsP = idx.slice(0, -1).map((i) => [points[i]![0]!, points[i]![1]!, press])
      const reg = regulariser(coinsP, press)
      if (reg !== null) return reg
    }
  }
```

et ajouter, juste avant `export function quickShape(` :

```ts
/**
 * LA RÉGULARISATION — reconnaître, puis REDESSINER PARFAIT.
 *
 * C'est ce que la ligne et l'ellipse font depuis l'étape 4 : QuickShape ne
 * lisse pas un tracé, il le REMPLACE par la forme idéale. Les quatre formes de
 * cette tranche font pareil, et elles appellent les générateurs de
 * `src/primitives.ts` — les MÊMES que `dessin.primitive`. C'est la fin du
 * chantier des Tasks 1 à 3 : plus un seul producteur de forme en dehors de ce
 * module.
 *
 * Rend `null` quand rien ne s'applique : l'appelant retombe alors sur le
 * chemin d'avant, à l'octet près.
 */
function regulariser(coins: number[][], press: number): ShapeResult | null {
  const n = coins.length
  if (n === 3) {
    return { kind: 'poly', forme: 'triangle', points: polyPoints(coins, true, press), sommets: coins, ferme: true, press }
  }
  if (n === 4) {
    // Les quatre angles internes. Un rectangle les a tous à 90°.
    let pireEcart = 0
    for (let i = 0; i < 4; i++) {
      const a = coins[(i + 3) % 4]!
      const b = coins[i]!
      const c = coins[(i + 1) % 4]!
      const u = Math.atan2(a[1]! - b[1]!, a[0]! - b[0]!)
      const v = Math.atan2(c[1]! - b[1]!, c[0]! - b[0]!)
      let d = Math.abs(u - v)
      while (d > Math.PI) d = Math.PI * 2 - d
      const ecart = Math.abs(d - Math.PI / 2)
      if (ecart > pireEcart) pireEcart = ecart
    }
    // 12° de tolérance : un rectangle tracé à la main tremble, un losange non.
    if (pireEcart > (12 * Math.PI) / 180) {
      return { kind: 'poly', forme: 'quad', points: polyPoints(coins, true, press), sommets: coins, ferme: true, press }
    }
    // Boîte ORIENTÉE sur le plus long côté : c'est l'axe du rectangle.
    let meilleur = 0
    let longMax = 0
    for (let i = 0; i < 4; i++) {
      const l = Math.hypot(coins[(i + 1) % 4]![0]! - coins[i]![0]!, coins[(i + 1) % 4]![1]! - coins[i]![1]!)
      if (l > longMax) { longMax = l; meilleur = i }
    }
    const rot = Math.atan2(
      coins[(meilleur + 1) % 4]![1]! - coins[meilleur]![1]!,
      coins[(meilleur + 1) % 4]![0]! - coins[meilleur]![0]!,
    )
    const co = Math.cos(-rot)
    const si = Math.sin(-rot)
    let ax0 = Infinity, ay0 = Infinity, ax1 = -Infinity, ay1 = -Infinity
    for (const p of coins) {
      const px = p[0]! * co - p[1]! * si
      const py = p[0]! * si + p[1]! * co
      if (px < ax0) ax0 = px
      if (px > ax1) ax1 = px
      if (py < ay0) ay0 = py
      if (py > ay1) ay1 = py
    }
    let w = ax1 - ax0
    let h = ay1 - ay0
    const mx = (ax0 + ax1) / 2
    const my = (ay0 + ay1) / 2
    const cx = mx * Math.cos(rot) - my * Math.sin(rot)
    const cy = mx * Math.sin(rot) + my * Math.cos(rot)
    // 12 % d'écart entre les côtés : au-delà, c'est un rectangle, pas un carré.
    const carre = Math.abs(w - h) <= 0.12 * Math.max(w, h)
    if (carre) { const c = (w + h) / 2; w = c; h = c }
    // LE GÉNÉRATEUR COMMUN, puis la rotation commune : deux fonctions de
    // `primitives.ts`, aucune géométrie écrite ici.
    const pts = tournerPoints(
      rectPoints(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2, press), cx, cy, rot)
    return {
      kind: 'poly', forme: carre ? 'carre' : 'rectangle',
      // Les sommets tombent aux indices multiples de 16 (contrat de
      // `rectPoints`) : on les LIT au lieu de les recalculer.
      points: pts, sommets: [pts[0]!, pts[16]!, pts[32]!, pts[48]!], ferme: true, press,
    }
  }
  // n ≥ 5 : polygone régulier ou étoile, ou rien.
  let sx = 0
  let sy = 0
  for (const p of coins) { sx += p[0]!; sy += p[1]! }
  const cx = sx / n
  const cy = sy / n
  const rayons = coins.map((p) => Math.hypot(p[0]! - cx, p[1]! - cy))
  const angles = coins.map((p) => Math.atan2(p[1]! - cy, p[0]! - cx))
  const rMin = Math.min(...rayons)
  const rMax = Math.max(...rayons)
  if (rMin <= 0) return null
  if (rMax / rMin <= 1.12) {
    const r = rayons.reduce((a, b) => a + b, 0) / n
    return {
      kind: 'poly', forme: 'polygone',
      points: polygonePoints(cx, cy, r, n, angles[0]!, press),
      sommets: coins, ferme: true, press,
    }
  }
  if (n % 2 === 0 && n >= 6) {
    const pairs = rayons.filter((_, i) => i % 2 === 0)
    const impairs = rayons.filter((_, i) => i % 2 === 1)
    const moy = (t: number[]): number => t.reduce((a, b) => a + b, 0) / t.length
    const disp = (t: number[]): number => Math.max(...t) / Math.max(1e-9, Math.min(...t))
    const gros = moy(pairs) >= moy(impairs) ? pairs : impairs
    const petits = gros === pairs ? impairs : pairs
    if (moy(gros) >= 1.4 * moy(petits) && disp(gros) <= 1.15 && disp(petits) <= 1.15) {
      const iGros = gros === pairs ? 0 : 1
      return {
        kind: 'poly', forme: 'etoile',
        points: etoilePoints(cx, cy, moy(gros), moy(petits), n / 2, angles[iGros]!, press),
        sommets: coins, ferme: true, press,
      }
    }
  }
  return null
}
```

⚠️ Ajouter `tournerPoints` à l'import de `./primitives` dans `quickshape.ts`.

- [ ] **Step 8 : `dessin.primitive` de l'API**

Dans `src/api/schema.ts` :

```ts
export const FORMES = [
  'ligne', 'polyligne', 'polygone', 'rectangle', 'carre',
  'ellipse', 'cercle', 'arc', 'etoile', 'bezier',
] as const
export type Forme = (typeof FORMES)[number]

/**
 * LES CHAMPS OBLIGATOIRES PAR FORME. Une table et non un `switch` : c'est elle
 * que le message d'erreur cite, donc la liste que le modèle lit est LA liste
 * que le code exige — pas une seconde énumération à tenir d'accord (n°79).
 *
 * ⚠️ `rectangle` prend ses DEUX COINS et non un centre plus une taille : c'est
 * la signature de `rectPoints` dans `src/primitives.ts`, et l'API n'invente
 * pas un second paramétrage de la même forme. `carre`, lui, prend un centre et
 * un côté — parce que c'est ainsi qu'on le nomme, et parce que la conversion
 * tient en une ligne au site d'appel.
 */
export const REQUIS_PAR_FORME: Readonly<Record<Forme, readonly string[]>> = {
  ligne: ['x1', 'y1', 'x2', 'y2'],
  polyligne: ['sommets'],
  polygone: ['cx', 'cy', 'r', 'cotes'],
  rectangle: ['x1', 'y1', 'x2', 'y2'],
  carre: ['cx', 'cy', 'cote'],
  ellipse: ['cx', 'cy', 'rx', 'ry'],
  cercle: ['cx', 'cy', 'r'],
  arc: ['cx', 'cy', 'r', 'a0', 'a1'],
  etoile: ['cx', 'cy', 'rExt', 'rInt', 'branches'],
  bezier: ['x1', 'y1', 'cx1', 'cy1', 'cx2', 'cy2', 'x2', 'y2'],
}

export const SCHEMA_PRIMITIVE: Schema = {
  t: 'objet',
  champs: {
    cadre: S_CADRE,
    calqueId: { t: 'nombre', entier: true, min: 0 },
    objet: { t: 'texte', max: 120 },
    forme: { t: 'enum', valeurs: FORMES },
    ...S_PROFIL_STYLE,
    pression: { t: 'pression' },
    x1: { t: 'nombre' }, y1: { t: 'nombre' }, x2: { t: 'nombre' }, y2: { t: 'nombre' },
    cx1: { t: 'nombre' }, cy1: { t: 'nombre' }, cx2: { t: 'nombre' }, cy2: { t: 'nombre' },
    cx: { t: 'nombre' }, cy: { t: 'nombre' },
    r: { t: 'nombre', min: 1e-6 }, rx: { t: 'nombre', min: 1e-6 }, ry: { t: 'nombre', min: 1e-6 },
    cote: { t: 'nombre', min: 1e-6 },
    coins: { t: 'nombre', min: 0 },
    cotes: { t: 'nombre', entier: true, min: 3, max: 64 },
    branches: { t: 'nombre', entier: true, min: 3, max: 32 },
    rExt: { t: 'nombre', min: 1e-6 }, rInt: { t: 'nombre', min: 1e-6 },
    /** Degrés — l'unité qu'un modèle écrit. Convertis en radians au seul site
     * d'appel des générateurs, qui eux travaillent en radians comme tout
     * `src/primitives.ts`. */
    a0: { t: 'nombre' }, a1: { t: 'nombre' }, rotation: { t: 'nombre' },
    sommets: { t: 'liste', min: 2, max: 512, de: { t: 'liste', min: 2, max: 2, de: { t: 'nombre' } } },
  },
  requis: ['forme'],
}
```

et l'entrée de table :

```ts
  'dessin.primitive': {
    entree: SCHEMA_PRIMITIVE,
    description:
      'Pose une forme parfaite : ligne, polyligne, polygone régulier, rectangle (coins arrondis et rotation possibles), carré, ellipse, cercle, arc, étoile, bézier cubique. Angles en degrés. Les mêmes générateurs que ceux de la main.',
    mutante: true,
  },
```

Dans `src/api/commandes/dessin.ts`, ajouter la commande :

```ts
    {
      nom: 'dessin.primitive', mutante: true,
      entree: SCHEMA_PRIMITIVE,
      description:
        'Pose une forme parfaite : ligne, polyligne, polygone régulier, rectangle (coins arrondis et rotation possibles), carré, ellipse, cercle, arc, étoile, bézier cubique. Angles en degrés. Les mêmes générateurs que ceux de la main.',
      executer: (e: Record<string, unknown> & { forme: Forme }) => {
        for (const champ of REQUIS_PAR_FORME[e.forme]) {
          if (e[champ] === undefined) {
            throw erreur('entree-invalide',
              `${champ} : obligatoire pour la forme « ${e.forme} » — elle exige ${REQUIS_PAR_FORME[e.forme].join(', ')}`)
          }
        }
        const r = resoudreCadre((e.cadre as Cadre | undefined) ?? session.cadre, hote)
        if (r.nd !== 0) hote.materialiserNoeud(r.nd)
        const layerId = calqueVise(e.calqueId as number | undefined)
        const profil = profilDuStyle(kit(), e as never, hote)
        const p = typeof e.pression === 'number' ? e.pression : 0.5
        const deg = (v: unknown): number => ((v as number) * Math.PI) / 180
        const rot = e.rotation === undefined ? 0 : deg(e.rotation)
        const n = (c: string): number => e[c] as number
        const arrondi = (e.coins as number | undefined) ?? 0
        /**
         * ⚠️ TOUT SORT DE `src/primitives.ts`, sans exception. Cette commande
         * n'est qu'un aiguillage : elle lit les champs, convertit les degrés en
         * radians, et appelle. Une seule ligne de géométrie écrite ici ferait
         * de l'API le quatrième producteur que les tranches P1 à P3 viennent
         * de supprimer (leçon n°66).
         */
        let pts: number[][]
        let centreRot: [number, number] = [0, 0]
        switch (e.forme) {
          case 'ligne':
            pts = linePoints(n('x1'), n('y1'), n('x2'), n('y2'), p)
            centreRot = [(n('x1') + n('x2')) / 2, (n('y1') + n('y2')) / 2]
            break
          case 'polyligne': {
            const som = (e.sommets as number[][]).map((s) => [s[0]!, s[1]!, p])
            pts = polyPoints(som, false, p)
            centreRot = [som[0]![0]!, som[0]![1]!]
            break
          }
          case 'polygone':
            pts = polygonePoints(n('cx'), n('cy'), n('r'), n('cotes'), rot, p)
            centreRot = [n('cx'), n('cy')]
            break
          case 'rectangle':
            pts = arrondi > 0
              ? rectArrondiPoints(n('x1'), n('y1'), n('x2'), n('y2'), arrondi, p)
              : rectPoints(n('x1'), n('y1'), n('x2'), n('y2'), p)
            centreRot = [(n('x1') + n('x2')) / 2, (n('y1') + n('y2')) / 2]
            break
          case 'carre': {
            const d = n('cote') / 2
            pts = arrondi > 0
              ? rectArrondiPoints(n('cx') - d, n('cy') - d, n('cx') + d, n('cy') + d, arrondi, p)
              : rectPoints(n('cx') - d, n('cy') - d, n('cx') + d, n('cy') + d, p)
            centreRot = [n('cx'), n('cy')]
            break
          }
          case 'ellipse':
            pts = ellipsePoints(n('cx'), n('cy'), n('rx'), n('ry'), 0, 1, p, rot)
            centreRot = [n('cx'), n('cy')]
            break
          case 'cercle':
            pts = ellipsePoints(n('cx'), n('cy'), n('r'), n('r'), 0, 1, p, 0)
            centreRot = [n('cx'), n('cy')]
            break
          case 'arc':
            pts = arcPoints(n('cx'), n('cy'), n('r'), deg(e.a0), deg(e.a1), p)
            centreRot = [n('cx'), n('cy')]
            break
          case 'etoile':
            pts = etoilePoints(n('cx'), n('cy'), n('rExt'), n('rInt'), n('branches'), rot, p)
            centreRot = [n('cx'), n('cy')]
            break
          case 'bezier':
            pts = bezierPoints(
              n('x1'), n('y1'), n('cx1'), n('cy1'), n('cx2'), n('cy2'), n('x2'), n('y2'),
              p, Math.max(TOL_PRIMITIVE, profil.brosse.size * 0.01))
            centreRot = [(n('x1') + n('x2')) / 2, (n('y1') + n('y2')) / 2]
            break
        }
        /**
         * LA ROTATION EST APPLIQUÉE UNE SEULE FOIS, ET SEULEMENT AUX FORMES
         * QUI N'ONT PAS DE PARAMÈTRE `rot`. `polygone`, `ellipse` et `etoile`
         * l'ont reçu dans leur générateur (elles savent tourner sans
         * déformation) ; les autres passent par `tournerPoints`, le rotateur
         * commun. La tourner deux fois serait un doublement silencieux — d'où
         * cette liste explicite.
         */
        const dejaTournee = e.forme === 'polygone' || e.forme === 'ellipse' || e.forme === 'etoile'
        if (rot !== 0 && !dejaTournee) pts = tournerPoints(pts, centreRot[0], centreRot[1], rot)
        const t = triadePourAddStroke(r, pts)
        const id = hote.poserTrait({
          points: t.points, ox: t.ox, oy: t.oy, drawZoom: t.drawZoom,
          brosse: profil.brosse, couleur: profil.couleur, alpha: profil.alpha, layerId, nd: t.nd,
        })
        noterAjout(id)
        if (typeof e.objet === 'string' && nommer !== null) nommer([id], e.objet)
        hote.repeindre()
        return { ids: [id], boite: boiteDesTraits(hote, [id], r), opId: id }
      },
    },
```

avec, en tête du fichier :

```ts
import {
  arcPoints, bezierPoints, ellipsePoints, etoilePoints, linePoints, polyPoints, polygonePoints,
  rectArrondiPoints, rectPoints, TOL_PRIMITIVE, tournerPoints,
} from '../../primitives'
```

- [ ] **Step 9 : relancer les quatre bancs**

```bash
npm run banc:primitives
npm run banc:selection-marquee
npm run banc:quickshape
npm run banc:api
```

Attendu : `banc:primitives` et `banc:selection-marquee` **inchangés et verts** ; `banc:quickshape` **inchangé et vert** — son empreinte de tracé témoin doit rester identique au bit, ce qui prouve que la régularisation est additive et que le passage par `primitives.ts` n'a rien perturbé ; `banc:api` vert avec seize cas de plus et une contre-preuve de plus.

Si `banc:quickshape` rougit, c'est que la régularisation attrape un tracé qu'elle ne devait pas, ou que `rectPoints` ne rend pas les mêmes octets que l'ancien `polyPoints` sur quatre coins : **resserrer les tolérances ou corriger le générateur, jamais assouplir le banc**.

- [ ] **Step 10 : `npm run build`**

```bash
npm run build 2>&1 | grep -E "error|dist/assets/.*\.js"
```

- [ ] **Step 11 : auto-checklist des 6 classes**

1. **Unités (n°50)** — `MARQUEE_ERR_PX` reste dans `main.ts` et se passe en paramètre : elle est en pixels ÉCRAN, et `primitives.ts` n'a pas d'unité. Les angles de l'API sont en DEGRÉS, convertis en radians à un seul endroit (`deg()`) ; les générateurs travaillent en radians, comme depuis toujours. Le rayon de coins est dans l'unité de la boîte, écrêté par `rectArrondiPoints`.
2. **État transitoire (n°49)** — aucun drapeau ajouté. `marqueeBuf` reste la propriété de `main.ts`, réécrit en place ; `quickShaped` et `shapeState` sont inchangés.
3. **TDZ (n°11)** — `regulariser` est une déclaration de fonction (hissée), appelée seulement depuis `quickShape` ; les imports de `primitives.ts` sont résolus avant l'exécution.
4. **Boucle de travail de fond (n°33/50)** — aucun travail de fond touché.
5. **Fondu et geste (n°47/41)** — la cristallisation QuickShape et la sélection passent par leurs chemins existants, inchangés.
6. **Vérité document vs état de rendu (n°48/43)** — le banc de la marquee compare des **ids de traits** ; celui de l'API compte les points sur `strokes[]`. Aucun pixel n'est interrogé.

- [ ] **Step 12 : garde `hot-path-guard`, EN BLOQUANT**

> Relis UNIQUEMENT le diff non committé (`git diff -- src/`). Contexte : les trois derniers producteurs de géométrie du dépôt sont branchés sur `src/primitives.ts` — la marquee de sélection (`marqueePoly`, appelée à chaque `pointermove` d'un glisser, jusqu'à 120 fois par seconde), le classifieur QuickShape (qui gagne au passage quatre formes régularisées), et `dessin.primitive` de l'API. Vérifie spécifiquement : (a) que `marqueePoly` n'alloue RIEN de plus qu'avant — le tampon `marqueeBuf` est-il toujours réécrit en place, et les variantes plates rendent-elles bien ce tampon ? déroule un glisser de 120 frames ; (b) que `boiteDuGeste` + `ellipsePlat` produisent, pour les mêmes entrées, exactement la même suite de nombres que le `marqueePoly` d'avant ce diff — compare ligne à ligne, et dis en particulier si `ellipseSegments` déplacée peut rendre une valeur différente ; (c) que le chemin des tracés qui rendaient `triangle` ou `quad` avant ce diff est INCHANGÉ (déroule un quad dont les angles s'écartent de 20° de l'angle droit) ; (d) que la borne de sommets passée de 5 à 14 ne peut pas voler un tracé aux tests d'arc et de polyligne qui suivent (montre par où sort un tracé fermé à 9 sommets irréguliers) ; (e) que `regulariser` lit les sommets du rectangle aux indices 0/16/32/48 sans supposer une densité qu'un générateur pourrait changer — ou dis si cette lecture est fragile ; (f) que `dessin.primitive` n'écrit AUCUNE géométrie et se contente d'aiguiller — cite chaque appel ; (g) que la rotation n'est jamais appliquée deux fois (la liste `dejaTournee` est-elle exacte ?) ; (h) qu'aucun cycle d'import n'apparaît. Réponds par une liste fichier:ligne argumentée, ou « RAS ».

- [ ] **Step 13 : commit**

```bash
git add src/primitives.ts src/quickshape.ts src/main.ts src/api bancs/banc-selection-marquee.mjs bancs/ligne-de-base-marquee.json bancs/banc-api.mjs package.json
git commit -m "$(cat <<'EOM'
Primitives P4+P5 et dessin.primitive — la marquee, QuickShape et l'API consomment tous src/primitives.ts : le dépôt n'a plus qu'UN producteur de formes

P4 : `marqueePoly` perd son ellipse et sa boîte de geste, il ne lui reste que
le pilotage — quelle forme, quelle finesse, quel tampon. Les variantes PLATES
sont une contrainte de chemin chaud, pas un goût : cette fonction tourne à
chaque `pointermove` d'un glisser, jusqu'à 120 fois par seconde, et
`marqueeBuf` reste réécrit en place.

P5 : `quickShape` cesse de construire ses points et gagne quatre formes
RÉGULARISÉES — reconnaître puis REDESSINER parfait, ce que la ligne et
l'ellipse font depuis l'étape 4. Strictement additif : la borne de sommets
monte de 5 à 14, et `regulariser` rend `null` dès que rien ne s'applique.

`dessin.primitive` naît directement sur le générateur commun, avec la même
signature que `rectPoints` (deux coins, pas un centre) : l'API n'invente pas
un second paramétrage de la même forme. C'était tout l'objet de l'ordre P1-P3
avant T2.

Auto-checklist (protocole §2) : unités — `MARQUEE_ERR_PX` reste chez
l'appelant (pixels écran) et se passe en paramètre, `primitives.ts` n'a
toujours aucune unité ; degrés côté API, radians côté générateurs, une seule
conversion · aucun drapeau ajouté, `marqueeBuf` reste chez `main.ts` · TDZ
RAS · aucun travail de fond · chemins de geste inchangés · oracles sur les
ids et sur `strokes[]`, aucun pixel.

Bancs : `banc:selection-marquee` — 24 combinaisons (3 documents × 2 modes ×
4 régimes) attrapent les mêmes ids qu'avant, relevés AVANT la tranche dans
`bancs/ligne-de-base-marquee.json` sur un `src` PROPRE (motif de
`banc-etage.mjs`), plus un cas NON JOUÉ déclaré : le polygone octet à octet
demanderait une sonde que `__encre` n'expose pas ;
`banc:quickshape` inchangé et vert au bit ; `banc:primitives` vert ;
`banc:api` vert, 16 cas de plus, dont le carré de l'API à 65 points — le
compte de `rectPoints`, que deux producteurs ne partageraient pas.
Garde `hot-path-guard` : RAS.

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01Ds85RCdcSpgcrgAW9AvUJF
EOM
)"
```

---

## Task 7 : vision — capturer un cadre, l'annoter, et piloter la caméra

**Files:**
- Create: `src/api/annoter.ts`, `src/api/commandes/vision.ts`, `src/api/commandes/camera.ts`
- Modify: `src/exporter.ts:61` (`ExportCadre` gagne `'api'`), `src/exporter.ts:830` (méthode `reprendreDernier`)
- Modify: `src/main.ts:19839` (`rectangleCadre` : branche `'api'`), `noteCadre` (branche `'api'`), extraction bit-identique de `allerA` en `allerAPose` (21983-22028), et les portes de l'hôte
- Modify: `src/api/schema.ts`, `src/api/hote.ts`, `src/api/index.ts`
- Modify: `bancs/banc-api.mjs` (cas T4, dont le **banc 3** de la spec §9)
- Vérifier : `npm run banc:export-teinte` doit rester **vert**

**Interfaces:**
- Consumes: `Exporteur.capturer(demande)` (`src/exporter.ts:454`), `ExportDemande` (ligne 86), `ExportHote.rectangleCadre` (ligne 238), `camera.poseLocale()`, `camera.restaurerPose(p)`, `camera.angle`, `camera.zoomAtDirect`, `camera.profondeur()` (`src/camera.ts:815`), `ajouterRepere(nom?)` (`src/reperes.ts:377`), `etatReperes()`.
- Produces:
  ```ts
  export interface Annotations { grille?: number; graduations?: boolean; objets?: boolean }
  export function annoter(
    source: HTMLCanvasElement, r: CadreResolu, largeurPx: number,
    o: Annotations, etiquettes: ReadonlyArray<{ nom: string; x: number; y: number; w: number; h: number }>,
  ): HTMLCanvasElement
  ```
  et sur l'hôte : `capturerCadre(...)`, `poseCourante()`, `allerA(pose, instantane)`, `cadrerRectangle(...)`, `zoomer(k)`, `reperes()`, `creerRepere(nom)`.

---

- [ ] **Step 1 : écrire les cas de banc qui échouent (dont le banc 3 de la spec)**

Dans `bancs/banc-api.mjs`, après les cas T3 :

```js
    /* ─────────────────── T4 — vision et caméra ──────────────────────────── */
    const capt = await appeler(page, 'vision.capturer', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      largeurPx: 400, fond: true, format: 'png',
    })
    j.cas('vision.capturer rend une image PNG en base64 à la largeur demandée',
      'largeur 400 · image data:image/png',
      `ok ${capt.ok} · ${capt.ok ? `${capt.sortie.largeur}×${capt.sortie.hauteur} · ${capt.sortie.image.slice(0, 22)}` : capt.erreur.message}`,
      capt.ok === true && capt.sortie.largeur === 400 &&
        capt.sortie.image.startsWith('data:image/png;base64,'))

    const captAnnotee = await appeler(page, 'vision.capturer', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      largeurPx: 400, fond: true, format: 'png',
      annoter: { grille: 100, graduations: true },
    })
    j.cas('l’annotation change l’image, et JAMAIS le document',
      'image différente · nbTraits inchangé',
      `image ≠ ${captAnnotee.sortie.image !== capt.sortie.image} · traits ${await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)}`,
      captAnnotee.ok === true && captAnnotee.sortie.image !== capt.sortie.image)

    const pose0 = await appeler(page, 'camera.pose')
    await appeler(page, 'vision.capturer', {
      cadre: { type: 'boite', x: 12345, y: 6789, w: 500, h: 500 },
      largeurPx: 256, fond: true, format: 'png',
    })
    const pose1 = await appeler(page, 'camera.pose')
    j.cas('une capture d’une région ARBITRAIRE ne déplace pas la caméra',
      'pose identique au bit',
      `${JSON.stringify(pose0.sortie)} vs ${JSON.stringify(pose1.sortie)}`,
      JSON.stringify(pose0.sortie) === JSON.stringify(pose1.sortie))
    j.cas('contre-preuve · « la caméra a bougé » doit TOMBER',
      'pose différente', 'comparaison des deux poses',
      JSON.stringify(pose0.sortie) !== JSON.stringify(pose1.sortie), { contrePreuve: true })

    /**
     * BANC 3 (spec §9) — UN CADRE DE REPÈRE PROFOND (nd ≠ 0).
     *
     * On plonge, on pose un repère (donc son nœud est matérialisé), on remonte,
     * puis on dessine `M 100 100 L 900 100` DANS ce cadre et on le capture. Le
     * trait doit se lire sur la ligne y = 100 de l'image, à ±1 px près.
     *
     * ⚠️ La référence de couleur est le PAPIER DU DOCUMENT, jamais un
     * échantillon d'écran (leçon n°131 : au fond du zoom, ce qui « devrait
     * être du fond » peut être du sujet).
     */
    await page.evaluate(async () => {
      const E = window.__encre
      for (let k = 0; k < 14; k++) {
        E.camera.zoomAtDirect(E.camera.viewW / 2, E.camera.viewH / 2, 10)
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      }
      await new Promise((r) => setTimeout(r, 300))
    })
    await frame(page, 3)
    const rep = await appeler(page, 'reperes.creer', { nom: 'banc-profond' })
    const prof = await page.evaluate(() => window.__encre.profondeur())
    j.cas('prémisse · le repère créé est PROFOND (sinon le cas ne teste rien)',
      'étage ≥ 1', `étage ${prof.etage} · zoomLog2 ${prof.log2.toFixed(1)}`, prof.etage >= 1)
    // On remonte : la commande doit atteindre le cadre profond SANS y naviguer.
    await page.evaluate(async () => {
      const E = window.__encre
      E.camera.zoomAtDirect(E.camera.viewW / 2, E.camera.viewH / 2, 1 / E.camera.zoom)
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    })
    await frame(page, 3)
    const traitProfond = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'repere', id: rep.sortie.id },
      chemins: [{ d: 'M 100 100 L 900 100', brosse: 'tech', taille: 12, couleur: '#e01020' }],
    })
    const vue = await appeler(page, 'vision.capturer', {
      cadre: { type: 'repere', id: rep.sortie.id },
      largeurPx: 1000, fond: true, format: 'png',
      annoter: { grille: 100, graduations: true },
    })
    const colonne = await page.evaluate(async (dataUrl) => {
      const img = new Image()
      await new Promise((r) => { img.onload = r; img.src = dataUrl })
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      const ctx = c.getContext('2d')
      ctx.drawImage(img, 0, 0)
      const d = ctx.getImageData(500, 0, 1, img.height).data
      // La LIGNE DE ROUGE la plus marquée dans la colonne du milieu.
      let meilleur = -1
      let score = 0
      for (let y = 0; y < img.height; y++) {
        const s = d[y * 4] - Math.max(d[y * 4 + 1], d[y * 4 + 2])
        if (s > score) { score = s; meilleur = y }
      }
      return { y: meilleur, score, hauteur: img.height }
    }, vue.sortie.image)
    j.cas('banc 3 · un chemin posé dans un cadre de repère PROFOND tombe sur la ligne 100 de la capture',
      'y = 100 ± 1 px sur une image de 1000 px de large',
      `y ${colonne.y} · marque rouge ${colonne.score} · hauteur ${colonne.hauteur}`,
      traitProfond.ok === true && vue.ok === true && Math.abs(colonne.y - 100) <= 1 && colonne.score > 60)
    j.cas('contre-preuve · « le trait est n’importe où » doit TOMBER',
      'y hors de [99, 101]', `y ${colonne.y}`,
      Math.abs(colonne.y - 100) > 1, { contrePreuve: true })
```

- [ ] **Step 2 : lancer et constater l'échec**

```bash
npm run banc:api
```

Attendu : rouge sur `vision.capturer` (`code inconnu`), puis sur les cas caméra et repères.

- [ ] **Step 3 : ouvrir l'exporteur à un rectangle monde arbitraire**

Dans `src/exporter.ts`, ligne 61 :

```ts
/**
 * `'api'` (sous-projet 1) — un rectangle MONDE fourni par l'appelant, et non
 * choisi à la souris. Il rejoint les trois cadres qui ne diffèrent que par le
 * rectangle qu'ils visent : `rectangleCadre` le fournit comme les autres, tout
 * le pilotage de caméra est celui d'aujourd'hui, et RIEN dans le panneau ne le
 * propose — le `<select>` ne connaît que ses quatre options, et un cadre de
 * plus dans l'union ne lui en ajoute aucune (`banc:export-teinte` le prouve en
 * restant vert au bit).
 */
export type ExportCadre = 'vue' | 'tout' | 'region' | 'selection' | 'api'
```

Puis, dans `planifier` (~ligne 353), le message de refus doit nommer le cas `'api'` — remplacer :

```ts
        const m =
          d.cadre === 'region'
            ? "Aucune région choisie — clique « Choisir une région » pour tirer un rectangle"
            : d.cadre === 'selection'
              ? 'Aucune sélection — sélectionne des traits au lasso'
              : 'Rien à exporter — aucune encre visible dans le document'
```

par :

```ts
        const m =
          d.cadre === 'region'
            ? "Aucune région choisie — clique « Choisir une région » pour tirer un rectangle"
            : d.cadre === 'selection'
              ? 'Aucune sélection — sélectionne des traits au lasso'
              : d.cadre === 'api'
                ? 'Aucun rectangle fourni par la façade — c’est un défaut de la façade, pas de l’export'
                : 'Rien à exporter — aucune encre visible dans le document'
```

et, dans `hypothese` (~ligne 375), remplacer :

```ts
      const quoi =
        d.cadre === 'region' ? 'Région choisie' : d.cadre === 'selection' ? 'Sélection' : 'Tout le dessin'
```

par :

```ts
      const quoi =
        d.cadre === 'region' ? 'Région choisie'
          : d.cadre === 'selection' ? 'Sélection'
            : d.cadre === 'api' ? 'Cadre de la façade'
              : 'Tout le dessin'
```

Enfin, ajouter après `dernieres()` (~ligne 829) :

```ts
  /**
   * L'IMAGE DE LA DERNIÈRE CAPTURE, et l'exporteur la RELÂCHE.
   *
   * Pour la façade (sous-projet 1), qui l'annote puis l'encode elle-même. Elle
   * la relâche pour la même raison que `vignette` : retenir un canvas plein
   * format par capture ferait vivre autant d'images que d'appels de l'API dans
   * la session, sur la machine plancher.
   */
  reprendreDernier(): HTMLCanvasElement | null {
    const c = this.dernier
    this.dernier = null
    return c
  }
```

- [ ] **Step 4 : brancher le rectangle dans `src/main.ts`**

Juste au-dessus de `function rectangleCadre` (ligne 19839) :

```ts
/**
 * LE RECTANGLE DU CADRE `'api'` — posé par la façade avant `capturer`, retiré
 * juste après, dans la MÊME tâche JS. Une variable de module et non un
 * paramètre de `ExportDemande` : `rectangleCadre` est déjà le seul endroit qui
 * sache ce que chaque cadre désigne, et lui laisser cette responsabilité-là
 * garde l'exporteur ignorant de la façade.
 */
let regionApi: { x0: number; y0: number; x1: number; y1: number } | null = null
```

Dans `rectangleCadre`, en PREMIÈRE ligne du corps :

```ts
  if (cadre === 'api') return regionApi === null ? null : { ...regionApi }
```

Dans `noteCadre`, en première ligne du corps :

```ts
  // La façade cadre ce qu'elle a demandé : aucune note à donner à un panneau
  // qui ne propose pas ce cadre.
  if (cadre === 'api') return null
```

- [ ] **Step 5 : extraire `allerAPose` (extraction bit-identique)**

Dans `src/main.ts`, **juste avant** l'appel `installReperes({` (ligne 21959), déclarer :

```ts
/**
 * LE VOYAGE DE CAMÉRA, EXTRAIT TEL QUEL du callback `allerA` de l'hôte des
 * repères pour que la façade emprunte le MÊME chemin (leçon n°66 : deux
 * pilotages de caméra pour une même règle divergeraient). Aucune ligne du
 * corps n'est modifiée — c'est un déplacement, pas une réécriture (n°96 :
 * les jumeaux se DÉPLACENT, jamais ne se recopient).
 */
function allerAPose(p: Pose, instantane: boolean): void {
  /* … le corps EXACT des lignes 21984-22027, sans une modification … */
}
```

et remplacer, dans l'objet passé à `installReperes`, la propriété `allerA: (p: Pose, instantane: boolean) => { … }` par :

```ts
  allerA: allerAPose,
```

Vérifier l'extraction :

```bash
git diff -U0 src/main.ts | grep -E "^[-+]" | grep -vE "^(\+\+\+|---)" | wc -l
```

Attendu : le nombre de lignes changées doit être **exactement** celui de l'entête déplacée plus les lignes de commentaire ajoutées — aucune ligne du corps ne doit apparaître à la fois en `-` et en `+` avec un contenu différent. Contrôler visuellement le diff avant de continuer.

- [ ] **Step 6 : écrire `src/api/annoter.ts`**

```ts
import type { CadreResolu } from './schema'

/**
 * L'ANNOTATION D'UNE CAPTURE — grille, graduations, noms d'objets.
 *
 * Elle existe pour une raison mesurée ailleurs et vraie ici : la précision
 * spatiale d'un modèle de vision monte nettement quand l'image porte des
 * repères visibles. Sans grille, « déplace le toit de 40 unités vers la
 * gauche » est une estimation ; avec, c'est une lecture.
 *
 * ⚠️ ELLE NE TOUCHE JAMAIS LA SCÈNE. Tout se dessine sur le canvas 2D de
 * SORTIE, après la capture, après la restauration de la caméra. Rien de ce
 * qui suit n'existe dans le document, ne s'exporte en PNG par le panneau, ni
 * ne se persiste : une annotation cuite dans le dessin serait un vandalisme.
 */

export interface Annotations {
  /** Pas de la grille, en unités de cadre. `0` ou absent = pas de grille. */
  grille?: number
  /** Chiffrer les lignes de la grille sur les deux bords. */
  graduations?: boolean
  /** Encadrer et nommer chaque objet. */
  objets?: boolean
}

export interface Etiquette {
  nom: string
  /** Boîte en unités de CADRE. */
  x: number
  y: number
  w: number
  h: number
}

export function annoter(
  source: HTMLCanvasElement,
  r: CadreResolu,
  largeurPx: number,
  o: Annotations,
  etiquettes: readonly Etiquette[],
): HTMLCanvasElement {
  const grille = o.grille ?? 0
  if (grille <= 0 && o.graduations !== true && (o.objets !== true || etiquettes.length === 0)) return source
  const ctx = source.getContext('2d')
  if (ctx === null) return source
  // px d'image par unité de cadre : la seule conversion de ce module.
  const k = largeurPx / 1000
  const hauteurUnites = r.hUnites

  ctx.save()
  ctx.lineWidth = Math.max(1, largeurPx / 1000)
  ctx.font = `${Math.max(9, Math.round(largeurPx / 80))}px -apple-system, sans-serif`
  ctx.textBaseline = 'top'

  if (grille > 0) {
    ctx.strokeStyle = 'rgba(10, 132, 255, 0.35)'
    ctx.beginPath()
    for (let x = 0; x <= 1000 + 1e-6; x += grille) {
      ctx.moveTo(Math.round(x * k) + 0.5, 0)
      ctx.lineTo(Math.round(x * k) + 0.5, source.height)
    }
    for (let y = 0; y <= hauteurUnites + 1e-6; y += grille) {
      ctx.moveTo(0, Math.round(y * k) + 0.5)
      ctx.lineTo(source.width, Math.round(y * k) + 0.5)
    }
    ctx.stroke()
  }

  if (o.graduations === true) {
    const pas = grille > 0 ? grille : 100
    ctx.fillStyle = 'rgba(10, 132, 255, 0.95)'
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'
    ctx.lineWidth = 3
    for (let x = 0; x <= 1000 + 1e-6; x += pas) {
      const t = String(Math.round(x))
      ctx.strokeText(t, Math.round(x * k) + 3, 3)
      ctx.fillText(t, Math.round(x * k) + 3, 3)
    }
    for (let y = pas; y <= hauteurUnites + 1e-6; y += pas) {
      const t = String(Math.round(y))
      ctx.strokeText(t, 3, Math.round(y * k) + 3)
      ctx.fillText(t, 3, Math.round(y * k) + 3)
    }
    ctx.lineWidth = Math.max(1, largeurPx / 1000)
  }

  if (o.objets === true) {
    ctx.strokeStyle = 'rgba(255, 45, 85, 0.9)'
    ctx.fillStyle = 'rgba(255, 45, 85, 0.95)'
    for (const e of etiquettes) {
      ctx.strokeRect(e.x * k, e.y * k, e.w * k, e.h * k)
      ctx.fillText(e.nom, e.x * k + 3, Math.max(0, e.y * k - 14))
    }
  }
  ctx.restore()
  return source
}
```

- [ ] **Step 7 : écrire `src/api/commandes/vision.ts` et `camera.ts`**

`src/api/commandes/vision.ts` :

```ts
import { erreur, type Cadre, type Commande } from '../schema'
import { resoudreCadre } from '../cadre'
import { annoter, type Annotations, type Etiquette } from '../annoter'
import type { ApiHote } from '../hote'
import type { Session } from './session'

export function commandesVision(
  hote: ApiHote,
  session: Session,
  /** Les boîtes des objets nommés, en unités de cadre (branché en Task 8). */
  etiquettes: ((r: ReturnType<typeof resoudreCadre>) => Etiquette[]) | null,
): Commande<never, unknown>[] {
  const capturer = (e: {
    cadre?: Cadre; largeurPx?: number; fond?: boolean; format?: 'png' | 'jpeg'; annoter?: Annotations
  }, cadreForce: Cadre | null): unknown => {
    if (hote.gesteEnCours()) throw erreur('verrou', 'Termine le geste avant de capturer')
    const r = resoudreCadre(cadreForce ?? e.cadre ?? session.cadre, hote)
    const largeurPx = e.largeurPx ?? 1000
    const format = e.format ?? 'png'
    const canvas = hote.capturerCadre({
      rect: { x0: r.xm, y0: r.ym, x1: r.xm + r.wm, y1: r.ym + r.hm },
      nd: r.nd,
      angle: r.a,
      largeurPx,
      fond: e.fond ?? true,
      format,
    })
    if (canvas === null) throw erreur('interne', 'la capture a été refusée par l’exporteur (drain incomplet ou plafond de pixels)')
    const image = annoter(canvas, r, largeurPx, e.annoter ?? {}, etiquettes === null ? [] : etiquettes(r))
    return {
      image: image.toDataURL(format === 'png' ? 'image/png' : 'image/jpeg', 0.9),
      largeur: image.width,
      hauteur: image.height,
      cadre: { nd: r.nd, x: r.xm, y: r.ym, w: r.wm, h: r.hm, unites: { largeur: 1000, hauteur: +r.hUnites.toFixed(2) } },
    }
  }
  return [
    {
      nom: 'vision.capturer', mutante: false,
      entree: SCHEMA_CAPTURE,
      description:
        'Rend une image du cadre, en base64. Une unité de cadre = un pixel de l’image (largeurPx = 1000 par défaut). `annoter` ajoute grille, graduations et noms d’objets SUR L’IMAGE, jamais dans le document.',
      executer: (e: never) => capturer(e, null),
    },
    {
      nom: 'vision.vue', mutante: false,
      entree: SCHEMA_CAPTURE,
      description: 'La vue courante, avec les mêmes options que vision.capturer.',
      executer: (e: never) => capturer(e, { type: 'vue' }),
    },
  ] as Commande<never, unknown>[]
}
```

`src/api/commandes/camera.ts` :

```ts
import { erreur, type Cadre, type Commande } from '../schema'
import { resoudreCadre } from '../cadre'
import type { ApiHote } from '../hote'
import type { Session } from './session'

export function commandesCamera(hote: ApiHote, session: Session): Commande<never, unknown>[] {
  return [
    {
      nom: 'camera.pose', mutante: false,
      entree: { t: 'objet', champs: {}, requis: [] },
      description: 'La pose courante : x, y, zoom, angle (degrés), nœud, étage et log₂ du zoom total.',
      executer: () => hote.poseCourante(),
    },
    {
      nom: 'camera.allerRepere', mutante: false,
      entree: {
        t: 'objet',
        champs: { id: { t: 'nombre', entier: true, min: 0 }, instantane: { t: 'booleen' } },
        requis: ['id'],
      },
      description: 'Va à un repère. `instantane` saute au lieu de glisser.',
      executer: (e: { id: number; instantane?: boolean }) => {
        const r = hote.repereParId(e.id)
        if (r === null) throw erreur('inconnu', `aucun repère ${e.id}`)
        hote.allerA({ x: r.x, y: r.y, zoom: r.zoom, angle: r.angle, nd: r.nd }, e.instantane ?? true)
        return hote.poseCourante()
      },
    },
    {
      nom: 'camera.cadrer', mutante: false,
      entree: {
        t: 'objet',
        champs: { cadre: S_CADRE_REF, marge: { t: 'nombre', min: 0, max: 0.9 } },
        requis: [],
      },
      description: 'Amène la vue sur un cadre, avec une marge en fraction de sa largeur (0,05 par défaut).',
      executer: (e: { cadre?: Cadre; marge?: number }) => {
        const r = resoudreCadre(e.cadre ?? session.cadre, hote)
        const m = (e.marge ?? 0.05) * r.wm
        hote.cadrerRectangle(
          { x0: r.xm - m, y0: r.ym - m, x1: r.xm + r.wm + m, y1: r.ym + r.hm + m },
          r.nd, r.a,
        )
        return hote.poseCourante()
      },
    },
    {
      nom: 'camera.zoomer', mutante: false,
      entree: { t: 'objet', champs: { facteur: { t: 'nombre', min: 1e-9, max: 1e9 } }, requis: ['facteur'] },
      description: 'Multiplie le zoom autour du centre de la vue.',
      executer: (e: { facteur: number }) => {
        hote.zoomer(e.facteur)
        return hote.poseCourante()
      },
    },
    {
      nom: 'reperes.lister', mutante: false,
      entree: { t: 'objet', champs: {}, requis: [] },
      description: 'Tous les repères du document, avec leur nœud et leur étage.',
      executer: () => ({ reperes: hote.reperes() }),
    },
    {
      nom: 'reperes.creer', mutante: true,
      entree: { t: 'objet', champs: { nom: { t: 'texte', max: 40 } }, requis: [] },
      description: 'Pose un repère sur la vue courante. Son nœud est matérialisé s’il était provisoire.',
      executer: (e: { nom?: string }) => {
        const r = hote.creerRepere(e.nom)
        if (r === null) throw erreur('interne', 'le repère n’a pas pu être posé')
        return { ...r, opId: r.id }
      },
    },
  ] as Commande<never, unknown>[]
}
```

où `S_CADRE_REF` est simplement `S_CADRE` importé de `../schema`, et `SCHEMA_CAPTURE` est ajouté dans `src/api/schema.ts` :

```ts
export const SCHEMA_CAPTURE: Schema = {
  t: 'objet',
  champs: {
    cadre: S_CADRE,
    largeurPx: { t: 'nombre', entier: true, min: 32, max: 2048 },
    fond: { t: 'booleen' },
    format: { t: 'enum', valeurs: ['png', 'jpeg'] },
    annoter: {
      t: 'objet',
      champs: {
        grille: { t: 'nombre', min: 1, max: 1000 },
        graduations: { t: 'booleen' },
        objets: { t: 'booleen' },
      },
      requis: [],
    },
  },
  requis: [],
}
```

avec les entrées correspondantes dans `SCHEMAS` (`vision.capturer`, `vision.vue`, `camera.pose`, `camera.allerRepere`, `camera.cadrer`, `camera.zoomer`, `reperes.lister`, `reperes.creer`), chacune reprenant **mot pour mot** la `description` de sa commande.

- [ ] **Step 7bis : inscrire les commandes dans `src/api/index.ts`**

À la suite de `inscrire(commandesDessin(...))`, avant la boucle des raccourcis :

```ts
  inscrire(commandesVision(hote, session, null))
  inscrire(commandesCamera(hote, session))
```

avec les imports `commandesVision` (`./commandes/vision`) et `commandesCamera` (`./commandes/camera`). Le troisième argument de `commandesVision` — la fabrique d'étiquettes d'objets — reste `null` jusqu'à la Task 8, où les objets existent : d'ici là, `annoter: { objets: true }` ne dessine aucune étiquette et c'est vrai, il n'y a aucun objet.

- [ ] **Step 8 : les portes de l'hôte dans `src/main.ts`**

Ajouter à `ApiHote` :

```ts
  /* ─────────── T4 : voir et cadrer ─────────── */
  /**
   * CAPTURE UN RECTANGLE MONDE ARBITRAIRE, dans le nœud `nd`, et rend le
   * canvas de l'image. `null` = l'exporteur a refusé (drain incomplet, plafond
   * de pixels) — il l'a déjà chiffré dans son bilan.
   */
  capturerCadre(o: {
    rect: { x0: number; y0: number; x1: number; y1: number }
    nd: number
    angle: number
    largeurPx: number
    fond: boolean
    format: 'png' | 'jpeg'
  }): HTMLCanvasElement | null
  poseCourante(): { x: number; y: number; zoom: number; angle: number; nd: number; etage: number; log2: number }
  allerA(p: { x: number; y: number; zoom: number; angle: number; nd?: number }, instantane: boolean): void
  cadrerRectangle(rect: { x0: number; y0: number; x1: number; y1: number }, nd: number, angle: number): void
  zoomer(facteur: number): void
  reperes(): Array<{ id: number; nom: string; x: number; y: number; zoom: number; angle: number; nd?: number; etage: number | null }>
  creerRepere(nom?: string): { id: number; nom: string } | null
```

et leur implémentation dans l'objet passé à `creerApi` :

```ts
  /**
   * ⚠️ TOUT SE JOUE DANS UNE SEULE TÂCHE JS. Le navigateur ne peint pas au
   * milieu d'une tâche : la pose de capture n'est donc JAMAIS affichée, même
   * quand elle exige de descendre dans un autre nœud. C'est la propriété que
   * l'exporteur a payée à la 7.1 et que l'on hérite ici sans la repayer.
   *
   * Deux restaurations imbriquées, et l'ordre compte : l'exporteur restaure la
   * pose qu'il TROUVE (donc celle de `nd`), et c'est nous qui rendons ensuite
   * celle d'AVANT le voyage. Le `finally` garantit les deux, exception comprise.
   */
  capturerCadre: (o) => {
    const poseAvant = camera.poseLocale()
    const angleAvant = camera.angle
    const voyage = o.nd !== camera.node
    try {
      if (voyage) {
        const cx = (o.rect.x0 + o.rect.x1) / 2
        const cy = (o.rect.y0 + o.rect.y1) / 2
        allerAPose({ x: cx, y: cy, zoom: camera.zoom, angle: 0, nd: o.nd }, true)
      }
      regionApi = { ...o.rect }
      const bw = o.rect.x1 - o.rect.x0
      const bh = o.rect.y1 - o.rect.y0
      // `taille` de l'exporteur = le PLUS GRAND côté en pixels ; nous voulons
      // que la LARGEUR vaille `largeurPx`, d'où le rapport (leçon n°50 : ce
      // champ porte deux unités selon le cadre, et le cadre `api` est du côté
      // « plus grand côté, en pixels »).
      const taille = (o.largeurPx * Math.max(bw, bh)) / bw
      const bilan = exporteur.capturer({
        cadre: 'api', format: o.format, taille, fond: o.fond, qualite: 0.9,
        telecharger: false, silencieux: true,
      })
      if (!bilan.ok) return null
      return exporteur.reprendreDernier()
    } finally {
      regionApi = null
      camera.restaurerPose(poseAvant)
      camera.setAngle(angleAvant)
      camera.dirty = true
    }
  },
  poseCourante: () => {
    const p = camera.profondeur()
    return {
      x: camera.vueX, y: camera.vueY, zoom: camera.vueZoom,
      angle: (camera.angle * 180) / Math.PI, nd: camera.node,
      etage: p.etage, log2: p.log2,
    }
  },
  allerA: (p, instantane) => allerAPose({ x: p.x, y: p.y, zoom: p.zoom, angle: p.angle, nd: p.nd }, instantane),
  cadrerRectangle: (rect, nd, angle) => {
    // Le MÊME chemin que « aller à un repère » : le centre du rectangle, et le
    // zoom qui l'inscrit dans la fenêtre — jamais un second pilotage.
    const w = rect.x1 - rect.x0
    const h = rect.y1 - rect.y0
    const zoom = Math.min(camera.viewW / w, camera.viewH / h)
    allerAPose({ x: (rect.x0 + rect.x1) / 2, y: (rect.y0 + rect.y1) / 2, zoom, angle, nd }, true)
  },
  zoomer: (facteur) => {
    camera.zoomAtDirect(camera.viewW / 2, camera.viewH / 2, facteur)
    camera.dirty = true
  },
  reperes: () =>
    etatReperes().reperes.map((r) => ({
      id: r.id, nom: r.nom, x: r.x, y: r.y, zoom: r.zoom, angle: r.angle,
      ...(r.nd === undefined ? {} : { nd: r.nd }),
      etage: r.nd === undefined ? 0 : camera.table.get(r.nd) === undefined ? null : camera.table.etage(r.nd),
    })),
  creerRepere: (nom) => {
    const r = ajouterRepere(nom)
    return r === null ? null : { id: r.id, nom: r.nom }
  },
```

⚠️ Avant d'écrire ces lignes, **vérifier au code** que `camera.vueX`, `camera.vueY`, `camera.vueZoom` sont bien renseignés pour le nœud courant sans appel préalable (`grep -n "vueX\|poserVue" src/camera.ts`). Si `poserVue(camera.node)` est nécessaire, l'appeler en tête de `poseCourante` — c'est le chemin NEUTRE de `poserVue` (`src/camera.ts:607`), sans allocation.

- [ ] **Step 9 : relancer les bancs, dont celui de l'export**

```bash
npm run banc:export-teinte
npm run banc:api
```

Attendu : `banc:export-teinte` **vert et inchangé** — c'est la preuve que le cadre `'api'` n'a rien changé à l'export existant. `banc:api` vert, avec le banc 3 profond au vert et ses deux contre-preuves tombées.

- [ ] **Step 10 : `npm run build`**

```bash
npm run build 2>&1 | grep -E "error|dist/assets/.*\.js"
```

- [ ] **Step 11 : auto-checklist des 6 classes**

1. **Unités (n°50)** — `taille` de `ExportDemande` porte DEUX unités selon le cadre (multiplicateur de densité pour `'vue'`, plus grand côté en px sinon) ; le cadre `'api'` est du second côté, et la conversion `largeurPx → taille` est écrite avec sa raison. `annoter` fait une seule conversion, `k = largeurPx / 1000`, px d'image par unité de cadre. `poseCourante` rend l'angle en DEGRÉS et le dit.
2. **État transitoire (n°49)** — un seul état ajouté : `regionApi`. Il est posé et remis à `null` dans le même `try/finally`, donc honoré sur TOUS les chemins de sortie, exception comprise. Aucune autre branche du moteur ne le lit (`grep -n regionApi src/main.ts` doit rendre exactement trois occurrences : la déclaration, la pose/remise, la lecture dans `rectangleCadre`).
3. **TDZ (n°11)** — `allerAPose` est une déclaration de fonction, donc hissée ; `exporteur` et `ajouterRepere` sont atteints depuis `creerApi` (22957), bien après leur déclaration (19889 et l'import).
4. **Boucle de travail de fond (n°33/50)** — `capturerCadre` déclenche le drain de l'exporteur, borné par `drainMs`, et rend la main. Après convergence + 1 capture, rien ne se ré-arme.
5. **Fondu et geste (n°47/41)** — la capture refuse pendant un geste (`gesteEnCours`), comme l'export ; la restauration de pose passe par `restaurerPose`, le chemin que l'exporteur utilise déjà.
6. **Vérité document vs état de rendu (n°48/43)** — le banc 3 lit un PIXEL de l'image rendue, avec pour référence le papier du document et non un échantillon d'écran (leçon n°131).

- [ ] **Step 12 : garde `hot-path-guard`, EN BLOQUANT**

> Relis UNIQUEMENT le diff non committé (`git diff -- src/`). Contexte : quatrième tranche de l'API interne — un cadre d'export `'api'` alimenté par une variable `regionApi` de `main.ts`, une capture d'un rectangle monde arbitraire pouvant exiger un voyage vers un autre nœud, l'annotation de l'image de sortie, et les commandes caméra/repères. Pour chaque état transitoire ajouté : liste les branches qui le posent et le retirent, et dis lesquelles l'honorent — en particulier `regionApi` sur un chemin d'exception. Pour chaque comparaison numérique nouvelle : donne l'unité des deux membres. Vérifie spécifiquement : (a) que la pose de caméra est restaurée sur TOUS les chemins de `capturerCadre`, voyage vers un autre nœud compris, et qu'aucune frame ne peut être peinte entre le voyage et la restauration (montre qu'il n'y a aucun `await` dans la fenêtre) ; (b) que l'extraction de `allerAPose` est bit-identique au callback d'origine (compare ligne à ligne) ; (c) que `ExportCadre` élargi n'ajoute aucune option au `<select>` du panneau ni ne change une branche existante de `planifier` ; (d) que `annoter` ne touche jamais la scène Pixi ni un `StrokeRec` ; (e) que `reprendreDernier` ne laisse pas fuir un canvas plein format. Réponds par une liste fichier:ligne argumentée, ou « RAS ».

- [ ] **Step 13 : commit**

```bash
git add src/api src/exporter.ts src/main.ts bancs/banc-api.mjs
git commit -m "$(cat <<'EOM'
API interne T4 — vision : capture d'un rectangle monde arbitraire par un cadre d'export « api », annotation grille/graduations sur l'image de sortie, pilotage caméra et repères

Le cadre `'api'` rejoint les trois qui ne diffèrent que par le rectangle
visé : `rectangleCadre` le fournit, tout le pilotage de caméra est celui
d'aujourd'hui, et le panneau n'en propose aucune option de plus. La capture
d'un cadre profond descend dans son nœud et remonte DANS LA MÊME TÂCHE JS —
la pose d'export n'est jamais peinte. `allerAPose` est une extraction
bit-identique du callback des repères : un seul chemin de voyage.

Auto-checklist (protocole §2) : unités — `taille` porte deux unités selon le
cadre, la conversion est écrite avec sa raison · `regionApi` posé et retiré
dans le même try/finally · TDZ RAS · aucun travail de fond ré-armé · capture
refusée pendant un geste · le banc profond lit un pixel contre le PAPIER du
document (n°131).

Bancs : `npm run banc:export-teinte` vert et inchangé ; `npm run banc:api`
vert — banc 3 de la spec au vert, trait sur la ligne 100 ± 1 px dans un
cadre de repère profond.
Garde `hot-path-guard` : RAS.

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01Ds85RCdcSpgcrgAW9AvUJF
EOM
)"
```

---

## Task 8 : lot d'annulation, brouillon, objets nommés, calques

**Files:**
- Create: `src/api/objets.ts`, `src/api/commandes/historique.ts`, `src/api/commandes/objets.ts`, `src/api/commandes/calques.ts`
- Modify: `src/history.ts:178-260` (`ouvrirLot`, `fermerLot`, `lotOuvert`, et les quatre méthodes qu'ils traversent)
- Modify: `src/api/hote.ts`, `src/api/index.ts`, `src/api/schema.ts`, `src/api/commandes/dessin.ts` (branchement de `nommer`), `src/api/commandes/vision.ts` (branchement des étiquettes)
- Modify: `src/main.ts` (portes de l'hôte : groupes, transformations, calques, fusion vers le bas)
- Modify: `bancs/banc-api.mjs` (bancs 6 et 7 de la spec §9)

**Interfaces:**
- Consumes: `History.push/undo/redo/top/mergeTop/clear` (`src/history.ts:200-270`), `HistoryOp` dont `batch`, `group`, `recolor`, `move`, `transform`, `erase`, `layer-add`, `layer-merge` (`src/history.ts:38-140`), `appliquerGroupes(ids, gids)` (`src/main.ts:11777`), `moveStrokes(ids, dx, dy)` (`src/main.ts:6989`), `setStrokeGeometry(s, geom)` (`src/main.ts:14194`), `peindreCouleurs(...)` par le hook `applyColors` (`src/main.ts:7061`), `removeStroke(id)`, `layerOps.onMergeDown(id)` (`src/main.ts:18199`), `stack.addLayer/deleteLayer/setActive/setOpacity/setVisible/setBlend/reorder/isLocked/layers/effVisible` (`src/layers.ts`), `MAX_LAYERS = 64` (`src/layers.ts:285`), `StrokeRec.groupId` (`src/types.ts:271`), `nextGroupId` (`src/main.ts:11727`).
- Produces:
  ```ts
  // src/history.ts
  ouvrirLot(nom: string): void
  fermerLot(): { nom: string; n: number } | null
  lotOuvert(): string | null

  // src/api/objets.ts
  export interface Objet { nom: string; groupId: number; tags: string[]; cree: number }
  export class RegistreObjets {
    charger(brut: unknown): void
    serialiser(): { v: 1; objets: Objet[] }
    lister(): Objet[]
    parNom(nom: string): Objet | null
    nommer(nom: string, groupId: number, tags: string[]): Objet
    oublier(nom: string): boolean
  }
  ```

---

- [ ] **Step 1 : écrire les bancs 6 et 7 qui échouent**

Dans `bancs/banc-api.mjs`, après les cas T4 :

```js
    /* ────────── T5 — lot, brouillon, objets (bancs 6 et 7 de la spec) ───── */

    /** CONTRE-PREUVE HORS LOT : 3 chemins hors lot = 3 pas d'annulation. */
    const avantHorsLot = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
    await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      chemins: [0, 1, 2].map((k) => ({
        d: `M 100 ${200 + k * 30} L 900 ${200 + k * 30}`, brosse: 'tech', taille: 3, couleur: '#334455',
      })),
    })
    await appeler(page, 'historique.annuler')
    const apresUnUndo = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
    j.cas('contre-preuve · HORS lot, un seul annuler ne retire QU’UN trait',
      'les 3 traits retirés d’un coup',
      `${apresUnUndo - avantHorsLot} trait(s) restant(s) sur 3`,
      apresUnUndo === avantHorsLot, { contrePreuve: true })
    await appeler(page, 'historique.annuler')
    await appeler(page, 'historique.annuler')

    /** BANC 6 — LE BROUILLON : 20 chemins, valider, UN annuler retire tout. */
    const cible = await page.evaluate(() => window.__encre.stack.activeId)
    const avantBrouillon = await page.evaluate(() => ({
      traits: window.__encre.strokes.filter((s) => !s.deleted).length,
      calques: window.__encre.stack.layers().length,
    }))
    const ouv = await appeler(page, 'brouillon.ouvrir', { calqueCible: cible, nom: 'essai' })
    j.cas('brouillon.ouvrir crée un calque au-dessus de la cible et ouvre un lot',
      'un calque de plus · lot ouvert',
      `ok ${ouv.ok} · calques ${await page.evaluate(() => window.__encre.stack.layers().length)} · lot ${(await appeler(page, 'session.etat')).sortie.lotOuvert}`,
      ouv.ok === true &&
        (await page.evaluate(() => window.__encre.stack.layers().length)) === avantBrouillon.calques + 1)
    await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      chemins: Array.from({ length: 20 }, (_, k) => ({
        d: `M 80 ${60 + k * 20} Q 500 ${20 + k * 20} 920 ${60 + k * 20}`,
        brosse: 'pen', taille: 4, couleur: '#2a4d8f',
      })),
    })
    const val = await appeler(page, 'brouillon.valider')
    const apresValider = await page.evaluate(() => ({
      traits: window.__encre.strokes.filter((s) => !s.deleted).length,
      calques: window.__encre.stack.layers().length,
    }))
    j.cas('brouillon.valider fusionne dans la cible et referme le calque de brouillon',
      `${avantBrouillon.traits + 20} traits · ${avantBrouillon.calques} calques`,
      `${apresValider.traits} traits · ${apresValider.calques} calques · ok ${val.ok}`,
      val.ok === true && apresValider.traits === avantBrouillon.traits + 20 &&
        apresValider.calques === avantBrouillon.calques)
    await appeler(page, 'historique.annuler')
    const apresUndoLot = await page.evaluate(() => ({
      traits: window.__encre.strokes.filter((s) => !s.deleted).length,
      calques: window.__encre.stack.layers().length,
    }))
    j.cas('banc 6 · UN SEUL annuler retire les 20 chemins ET le calque de brouillon',
      `${avantBrouillon.traits} traits · ${avantBrouillon.calques} calques`,
      `${apresUndoLot.traits} traits · ${apresUndoLot.calques} calques`,
      apresUndoLot.traits === avantBrouillon.traits && apresUndoLot.calques === avantBrouillon.calques)
    await appeler(page, 'historique.retablir')

    /** BANC 6 (suite) — REJETER ne laisse NI trait NI calque. */
    const avantRejet = await page.evaluate(() => ({
      traits: window.__encre.strokes.filter((s) => !s.deleted).length,
      calques: window.__encre.stack.layers().length,
    }))
    await appeler(page, 'brouillon.ouvrir', { calqueCible: cible })
    await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      chemins: [{ d: 'M 200 200 L 800 800', brosse: 'pen', taille: 6, couleur: '#c02040' }],
    })
    const rej = await appeler(page, 'brouillon.rejeter')
    const apresRejet = await page.evaluate(() => ({
      traits: window.__encre.strokes.filter((s) => !s.deleted).length,
      calques: window.__encre.stack.layers().length,
      lot: window.encre.etat().lotOuvert,
    }))
    j.cas('banc 6 · brouillon.rejeter ne laisse ni trait ni calque, et referme le lot',
      `${avantRejet.traits} traits · ${avantRejet.calques} calques · lot null`,
      `${apresRejet.traits} traits · ${apresRejet.calques} calques · lot ${apresRejet.lot} · ok ${rej.ok}`,
      rej.ok === true && apresRejet.traits === avantRejet.traits &&
        apresRejet.calques === avantRejet.calques && apresRejet.lot === null)

    /** BANC 7 — LES OBJETS. */
    const maison = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      objet: 'maison/toit',
      chemins: [
        { d: 'M 300 500 L 500 340 L 700 500 Z', brosse: 'tech', taille: 6, couleur: '#204080' },
      ],
    })
    const liste = await appeler(page, 'objets.lister')
    j.cas('un objet nommé à la pose apparaît dans objets.lister avec sa boîte',
      '1 objet « maison/toit » · boîte non nulle',
      `ok ${liste.ok} · ${JSON.stringify(liste.sortie?.objets?.map((o) => [o.nom, o.ids.length]))}`,
      liste.ok === true && liste.sortie.objets.some((o) => o.nom === 'maison/toit' && o.ids.length === 1))

    const couleurAvant = await page.evaluate((id) => window.__encre.strokes[id].color, maison.sortie.ids[0])
    await appeler(page, 'objets.modifier', { nom: 'maison/toit', couleur: '#d02020' })
    const couleurApres = await page.evaluate((id) => window.__encre.strokes[id].color, maison.sortie.ids[0])
    await appeler(page, 'historique.annuler')
    const couleurUndo = await page.evaluate((id) => window.__encre.strokes[id].color, maison.sortie.ids[0])
    j.cas('objets.modifier · couleur, et son annulation rend la couleur d’origine',
      `${couleurAvant} → #d02020 → ${couleurAvant}`,
      `${couleurAvant} → ${couleurApres} → ${couleurUndo}`,
      couleurApres.toLowerCase() === '#d02020' && couleurUndo === couleurAvant)

    const boiteAvant = (await appeler(page, 'objets.lister')).sortie.objets.find((o) => o.nom === 'maison/toit').boite
    await appeler(page, 'objets.modifier', { nom: 'maison/toit', deplacer: { dx: 120, dy: -40 } })
    const boiteApres = (await appeler(page, 'objets.lister')).sortie.objets.find((o) => o.nom === 'maison/toit').boite
    j.cas('objets.modifier · déplacer bouge la boîte de l’objet, en unités de cadre',
      'dx +120 · dy −40 (± 0,5)',
      `dx ${(boiteApres.x - boiteAvant.x).toFixed(2)} · dy ${(boiteApres.y - boiteAvant.y).toFixed(2)}`,
      Math.abs(boiteApres.x - boiteAvant.x - 120) < 0.5 && Math.abs(boiteApres.y - boiteAvant.y + 40) < 0.5)
    await appeler(page, 'historique.annuler')

    const larg = (await appeler(page, 'objets.lister')).sortie.objets.find((o) => o.nom === 'maison/toit').boite.w
    await appeler(page, 'objets.modifier', { nom: 'maison/toit', echelle: { k: 2 } })
    const larg2 = (await appeler(page, 'objets.lister')).sortie.objets.find((o) => o.nom === 'maison/toit').boite.w
    j.cas('objets.modifier · échelle ×2 double la largeur de la boîte',
      `${(larg * 2).toFixed(1)} ± 1`, `${larg2.toFixed(1)} (avant ${larg.toFixed(1)})`,
      Math.abs(larg2 - larg * 2) < 1)
    await appeler(page, 'historique.annuler')

    const supp = await appeler(page, 'objets.supprimer', { nom: 'maison/toit' })
    const visibleApresSuppr = await page.evaluate((id) => !window.__encre.strokes[id].deleted, maison.sortie.ids[0])
    await appeler(page, 'historique.annuler')
    const visibleApresUndo = await page.evaluate((id) => !window.__encre.strokes[id].deleted, maison.sortie.ids[0])
    j.cas('objets.supprimer efface (logiquement) et l’annulation rend l’encre',
      'effacé puis rendu', `ok ${supp.ok} · après suppr ${visibleApresSuppr} · après undo ${visibleApresUndo}`,
      supp.ok === true && visibleApresSuppr === false && visibleApresUndo === true)

    const captObj = await appeler(page, 'vision.capturer', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      largeurPx: 500, fond: true, format: 'png', annoter: { objets: true },
    })
    const captNue = await appeler(page, 'vision.capturer', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      largeurPx: 500, fond: true, format: 'png',
    })
    j.cas('la capture « objets: true » ajoute quelque chose à l’image',
      'image annotée ≠ image nue',
      `identiques ${captObj.sortie.image === captNue.sortie.image}`,
      captObj.ok === true && captObj.sortie.image !== captNue.sortie.image)
```

- [ ] **Step 2 : lancer et constater l'échec**

```bash
npm run banc:api
```

Attendu : rouge dès `brouillon.ouvrir` (`code inconnu`), puis sur tous les cas d'objets.

- [ ] **Step 3 : le lot dans `src/history.ts`**

Ajouter le champ, sous `private undone: HistoryOp[] = []` :

```ts
  /**
   * LE LOT D'ANNULATION OUVERT (API interne, sous-projet 1) — `null` la
   * plupart du temps.
   *
   * IL VIT ICI, ET NON DANS LA FAÇADE, pour une raison précise : une session
   * de dessin par l'IA pousse des ops depuis PLUSIEURS endroits de `main.ts`
   * qui ne savent rien de la façade — la fusion d'un calque de brouillon
   * (`layerOps.onMergeDown`, main.ts:18483) et la pose d'un bloc de texte
   * (main.ts:21617) poussent la leur directement. Un lot tenu par la façade
   * les manquerait, et « ⌘Z retire toute la maison d'un coup » deviendrait
   * « ⌘Z retire la maison SAUF la fusion ». Ici, tout ce qui passe par `push`
   * est capturé, par construction.
   */
  private lot: { nom: string; ops: HistoryOp[] } | null = null
```

Puis les trois méthodes, à la suite de `mergeTop` :

```ts
  /** Ouvre un lot. Un lot déjà ouvert est REFERMÉ d'abord — jamais imbriqué :
   * un arbre de lots demanderait de savoir où l'on est, ce que rien ne réclame
   * et que l'utilisateur ne verrait pas. */
  ouvrirLot(nom: string): void {
    if (this.lot !== null) this.fermerLot()
    this.lot = { nom, ops: [] }
    this.onChange?.()
  }

  /**
   * Ferme le lot et pousse UNE seule opération. Zéro op poussée ⇒ rien n'entre
   * dans la pile : un pas d'annulation qui ne défait rien est le « succès
   * indiscernable d'un échec » de la leçon n°64, à l'envers.
   */
  fermerLot(): { nom: string; n: number } | null {
    const l = this.lot
    if (l === null) return null
    this.lot = null
    if (l.ops.length === 1) this.push(l.ops[0]!)
    else if (l.ops.length > 1) this.push({ type: 'batch', ops: l.ops })
    else this.onChange?.()
    return { nom: l.nom, n: l.ops.length }
  }

  lotOuvert(): string | null {
    return this.lot === null ? null : this.lot.nom
  }
```

Et les quatre méthodes traversées :

- `push` — en tête :
  ```ts
    if (this.lot !== null) {
      this.lot.ops.push(op)
      // Le rétablissement meurt quand même : une mutation neuve invalide la
      // pile de redo, lot ouvert ou pas.
      this.undone.length = 0
      this.onChange?.()
      return
    }
  ```
- `top` — en tête : `if (this.lot !== null) return this.lot.ops[this.lot.ops.length - 1] ?? null`
- `mergeTop` — en tête :
  ```ts
    if (this.lot !== null) {
      const n = this.lot.ops.length
      if (n > 0 && this.lot.ops[n - 1] === expected) {
        this.lot.ops[n - 1] = { type: 'batch', ops: [expected, op] }
        return
      }
      this.push(op)
      return
    }
  ```
- `undo` et `redo` — en tête de chacune :
  ```ts
    // ⌘Z PENDANT UN LOT LE FERME D'ABORD, et c'est exactement l'UX voulue :
    // « ⌘Z retire toute la maison d'un coup ». Le refuser laisserait
    // l'utilisateur devant une commande qui ne répond pas.
    if (this.lot !== null) this.fermerLot()
  ```
- `clear` — en tête : `this.lot = null`

- [ ] **Step 4 : écrire `src/api/objets.ts`**

```ts
/**
 * LE REGISTRE DES OBJETS NOMMÉS.
 *
 * Un objet, c'est un NOM posé sur un `groupId` — le groupe de traits de la
 * vague 6 (T14), qui existe déjà, se persiste déjà par trait
 * (`SavedStroke.groupId`) et survit déjà à l'undo par l'op `group`. Le
 * registre n'ajoute donc qu'une table nom → groupe, rangée avec le document
 * dans la méta `objets`.
 *
 * C'est ce qui rend « agrandis le toit » possible sans redessiner : le modèle
 * nomme une fois, retouche ensuite.
 *
 * Le `/` du nom est une HIÉRARCHIE PLATE (`maison/toit`) : une convention de
 * lecture, jamais un arbre. Un arbre demanderait une navigation — entrer,
 * sortir, montrer où l'on est — que rien ne réclame ici, exactement comme les
 * groupes de traits n'ont qu'un seul niveau.
 */
export interface Objet {
  nom: string
  groupId: number
  tags: string[]
  /** Horodatage de création, pour trier une liste sans la re-trier ailleurs. */
  cree: number
}

const NOM_MAX = 120

export class RegistreObjets {
  private parNomMap = new Map<string, Objet>()

  /** RELECTURE DÉFENSIVE, champ par champ : une méta illisible ne doit jamais
   * empêcher un document de s'ouvrir (même doctrine que `SavedStroke.nd`). */
  charger(brut: unknown): void {
    this.parNomMap.clear()
    if (typeof brut !== 'object' || brut === null) return
    const src = (brut as { objets?: unknown }).objets
    if (!Array.isArray(src)) return
    for (const o of src) {
      if (typeof o !== 'object' || o === null) continue
      const r = o as Record<string, unknown>
      if (typeof r.nom !== 'string' || typeof r.groupId !== 'number' || !Number.isFinite(r.groupId)) {
        console.warn('[encre] objet ignoré (nom ou groupe invalide)', o)
        continue
      }
      this.parNomMap.set(r.nom, {
        nom: r.nom.slice(0, NOM_MAX),
        groupId: r.groupId,
        tags: Array.isArray(r.tags) ? r.tags.filter((t): t is string => typeof t === 'string') : [],
        cree: typeof r.cree === 'number' ? r.cree : Date.now(),
      })
    }
  }

  serialiser(): { v: 1; objets: Objet[] } {
    return { v: 1, objets: [...this.parNomMap.values()].map((o) => ({ ...o, tags: [...o.tags] })) }
  }

  lister(): Objet[] {
    return [...this.parNomMap.values()].sort((a, b) => a.cree - b.cree || a.nom.localeCompare(b.nom))
  }

  parNom(nom: string): Objet | null {
    return this.parNomMap.get(nom) ?? null
  }

  nommer(nom: string, groupId: number, tags: string[]): Objet {
    const o: Objet = { nom: nom.slice(0, NOM_MAX), groupId, tags: [...tags], cree: Date.now() }
    this.parNomMap.set(o.nom, o)
    return o
  }

  oublier(nom: string): boolean {
    return this.parNomMap.delete(nom)
  }
}
```

- [ ] **Step 5 : écrire `src/api/commandes/historique.ts`**

```ts
import { erreur, type Commande } from '../schema'
import type { ApiHote } from '../hote'
import type { Session } from './session'

/** Le brouillon ouvert : un calque, sa cible, et le nom du lot. */
export interface Brouillon {
  calqueId: number
  cible: number
  nom: string
}

export function commandesHistorique(
  hote: ApiHote,
  session: Session,
  etatBrouillon: { courant: Brouillon | null },
): Commande<never, unknown>[] {
  const fermerBrouillon = (): void => {
    etatBrouillon.courant = null
  }
  return [
    {
      nom: 'historique.annuler', mutante: true,
      entree: { t: 'objet', champs: {}, requis: [] },
      description: 'Annule le dernier pas. Un lot ouvert est refermé d’abord, donc il part d’un coup.',
      executer: () => {
        if (!hote.history.canUndo() && hote.history.lotOuvert() === null) {
          throw erreur('inconnu', 'rien à annuler')
        }
        hote.history.undo()
        fermerBrouillon()
        hote.repeindre()
        return { canUndo: hote.history.canUndo(), canRedo: hote.history.canRedo() }
      },
    },
    {
      nom: 'historique.retablir', mutante: true,
      entree: { t: 'objet', champs: {}, requis: [] },
      description: 'Rétablit le dernier pas annulé.',
      executer: () => {
        if (!hote.history.canRedo()) throw erreur('inconnu', 'rien à rétablir')
        hote.history.redo()
        hote.repeindre()
        return { canUndo: hote.history.canUndo(), canRedo: hote.history.canRedo() }
      },
    },
    {
      nom: 'historique.lot.ouvrir', mutante: false,
      entree: { t: 'objet', champs: { nom: { t: 'texte', max: 60 } }, requis: ['nom'] },
      description: 'Ouvre un lot : tout ce qui suit ne coûtera qu’UN pas d’annulation.',
      executer: (e: { nom: string }) => {
        hote.history.ouvrirLot(e.nom)
        return { lotOuvert: hote.history.lotOuvert() }
      },
    },
    {
      nom: 'historique.lot.fermer', mutante: true,
      entree: { t: 'objet', champs: {}, requis: [] },
      description: 'Ferme le lot ouvert et le pousse comme un seul pas d’annulation.',
      executer: () => {
        const r = hote.history.fermerLot()
        if (r === null) throw erreur('inconnu', 'aucun lot ouvert')
        return { nom: r.nom, operations: r.n }
      },
    },
    {
      nom: 'brouillon.ouvrir', mutante: true,
      entree: {
        t: 'objet',
        champs: { calqueCible: { t: 'nombre', entier: true, min: 0 }, nom: { t: 'texte', max: 60 } },
        requis: [],
      },
      description:
        'Crée un calque « Brouillon IA » au-dessus de la cible, en fait le calque courant, et ouvre un lot. Le dessin de l’IA naît là.',
      executer: (e: { calqueCible?: number; nom?: string }) => {
        if (etatBrouillon.courant !== null) {
          throw erreur('verrou', `un brouillon est déjà ouvert (calque ${etatBrouillon.courant.calqueId}) — valide-le ou rejette-le`)
        }
        const cible = e.calqueCible ?? hote.calqueCourant()
        const refus = hote.refusDeCalque(cible)
        if (refus !== null) throw erreur('verrou', refus)
        const nom = e.nom ?? 'Brouillon IA'
        // LE LOT S'OUVRE AVANT LA CRÉATION : sans ça, le `layer-add` du
        // brouillon resterait hors du lot et un seul ⌘Z laisserait le calque.
        hote.history.ouvrirLot(nom)
        const c = hote.creerCalque(nom, cible)
        if (c === null) {
          hote.history.fermerLot()
          throw erreur('budget', 'plafond de 64 calques atteint — supprime un calque avant d’ouvrir un brouillon')
        }
        etatBrouillon.courant = { calqueId: c.id, cible, nom }
        session.cadre = session.cadre // le cadre ne change pas ; le calque, si
        return { calqueId: c.id, cible, lotOuvert: hote.history.lotOuvert(), opId: c.id }
      },
    },
    {
      nom: 'brouillon.valider', mutante: true,
      entree: { t: 'objet', champs: {}, requis: [] },
      description:
        'Fusionne le brouillon dans sa cible et ferme le lot : tout le dessin de l’IA ne coûte qu’UN annuler.',
      executer: () => {
        const b = etatBrouillon.courant
        if (b === null) throw erreur('inconnu', 'aucun brouillon ouvert')
        // La fusion passe par le MÊME chemin que le bouton du panneau
        // (`layerOps.onMergeDown`) : ses trois refus (écrêtage, flou, masque)
        // sont ceux que l'utilisateur connaît, et son op `layer-merge` tombe
        // dans le lot puisque le lot vit dans `History` (cf. history.ts).
        hote.fusionnerVersLeBas(b.calqueId)
        const r = hote.history.fermerLot()
        etatBrouillon.courant = null
        hote.repeindre()
        return { fusionne: true, operations: r?.n ?? 0, calqueCible: b.cible, opId: b.calqueId }
      },
    },
    {
      nom: 'brouillon.rejeter', mutante: true,
      entree: { t: 'objet', champs: {}, requis: [] },
      description: 'Annule tout le lot et supprime le calque de brouillon. Il ne reste ni trait ni calque.',
      executer: () => {
        const b = etatBrouillon.courant
        if (b === null) throw erreur('inconnu', 'aucun brouillon ouvert')
        const r = hote.history.fermerLot()
        etatBrouillon.courant = null
        // UN SEUL `undo`, parce que le lot est UNE op : c'est la même garantie
        // que celle qu'on vend à l'utilisateur, exercée ici sur nous-mêmes.
        if (r !== null && r.n > 0) hote.history.undo()
        hote.repeindre()
        return { rejete: true, operations: r?.n ?? 0 }
      },
    },
  ] as Commande<never, unknown>[]
}
```

- [ ] **Step 6 : écrire `src/api/commandes/objets.ts`**

```ts
import { erreur, type Cadre, type Commande } from '../schema'
import { resoudreCadre, versCadre } from '../cadre'
import type { RegistreObjets } from '../objets'
import type { ApiHote } from '../hote'
import type { Session } from './session'

/** La boîte d'un groupe de traits, en unités de cadre. */
export function boiteDesIds(
  hote: ApiHote, ids: readonly number[], r: ReturnType<typeof resoudreCadre>,
): { x: number; y: number; w: number; h: number } | null {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const id of ids) {
    const s = hote.strokes[id]
    if (s === undefined || s.deleted) continue
    for (const [wx, wy] of [[s.wx0, s.wy0], [s.wx1, s.wy0], [s.wx1, s.wy1], [s.wx0, s.wy1]] as const) {
      const c = versCadre(r, wx, wy)
      if (c.x < x0) x0 = c.x
      if (c.x > x1) x1 = c.x
      if (c.y < y0) y0 = c.y
      if (c.y > y1) y1 = c.y
    }
  }
  return x1 > x0 ? { x: +x0.toFixed(3), y: +y0.toFixed(3), w: +(x1 - x0).toFixed(3), h: +(y1 - y0).toFixed(3) } : null
}

export function commandesObjets(
  hote: ApiHote,
  session: Session,
  registre: () => RegistreObjets,
  enregistrer: () => void,
): Commande<never, unknown>[] {
  const idsDe = (nom: string): { ids: number[]; groupId: number } => {
    const o = registre().parNom(nom)
    if (o === null) {
      throw erreur('inconnu',
        `objet « ${nom} » inconnu — connus : ${registre().lister().map((x) => x.nom).join(', ') || '(aucun)'}`)
    }
    const ids = hote.idsDuGroupe(o.groupId)
    if (ids.length === 0) throw erreur('inconnu', `l’objet « ${nom} » ne contient plus aucun trait vivant`)
    return { ids, groupId: o.groupId }
  }

  return [
    {
      nom: 'objets.lister', mutante: false,
      entree: { t: 'objet', champs: { cadre: S_CADRE_OBJ }, requis: [] },
      description: 'Tous les objets nommés, avec leurs ids, leur boîte en unités de cadre, leur calque et leurs tags.',
      executer: (e: { cadre?: Cadre }) => {
        const r = resoudreCadre(e.cadre ?? session.cadre, hote)
        return {
          objets: registre().lister().map((o) => {
            const ids = hote.idsDuGroupe(o.groupId)
            const s = ids.length > 0 ? hote.strokes[ids[0]!] : undefined
            return {
              nom: o.nom, tags: o.tags, ids,
              calqueId: s?.layerId ?? null,
              boite: boiteDesIds(hote, ids, r),
            }
          }),
        }
      },
    },
    {
      nom: 'objets.nommer', mutante: true,
      entree: {
        t: 'objet',
        champs: {
          ids: { t: 'liste', min: 1, max: 100000, de: { t: 'nombre', entier: true, min: 0 } },
          nom: { t: 'texte', max: 120 },
          tags: { t: 'liste', max: 32, de: { t: 'texte', max: 40 } },
        },
        requis: ['ids', 'nom'],
      },
      description: 'Groupe des traits et leur donne un nom (le « / » fait une hiérarchie plate : maison/toit).',
      executer: (e: { ids: number[]; nom: string; tags?: string[] }) => {
        const vivants = e.ids.filter((id) => hote.strokes[id] !== undefined && !hote.strokes[id]!.deleted)
        if (vivants.length === 0) throw erreur('inconnu', 'aucun de ces ids ne désigne un trait vivant')
        const existant = registre().parNom(e.nom)
        const gid = existant?.groupId ?? hote.nouveauGroupe()
        hote.grouperTraits(vivants, gid)
        registre().nommer(e.nom, gid, e.tags ?? [])
        enregistrer()
        return { nom: e.nom, ids: vivants, opId: gid }
      },
    },
    {
      nom: 'objets.modifier', mutante: true,
      entree: SCHEMA_OBJET_MODIFIER,
      description:
        'Retouche un objet sans le redessiner : couleur, déplacement, échelle, rotation. Les unités sont celles du cadre, les angles en degrés.',
      executer: (e: {
        nom: string; couleur?: string
        deplacer?: { dx: number; dy: number }
        echelle?: { k: number; cx?: number; cy?: number }
        rotation?: number
      }) => {
        const { ids } = idsDe(e.nom)
        const r = resoudreCadre(session.cadre, hote)
        let fait = 0
        if (e.couleur !== undefined) { hote.recolorerTraits(ids, e.couleur); fait++ }
        if (e.deplacer !== undefined) {
          // Unités de CADRE → unités MONDE : `u` et rien d'autre. La rotation
          // du cadre s'applique au VECTEUR comme aux points (leçon n°50 : deux
          // nombres d'un référentiel différent ne s'additionnent pas).
          const co = Math.cos(r.a)
          const si = Math.sin(r.a)
          const dx = (e.deplacer.dx * co + e.deplacer.dy * si) * r.u
          const dy = (e.deplacer.dy * co - e.deplacer.dx * si) * r.u
          hote.deplacerTraits(ids, dx, dy)
          fait++
        }
        if (e.echelle !== undefined || e.rotation !== undefined) {
          const b = boiteDesIds(hote, ids, r)
          if (b === null) throw erreur('inconnu', `l’objet « ${e.nom} » n’a pas de boîte mesurable`)
          const centreCadre = {
            x: e.echelle?.cx ?? b.x + b.w / 2,
            y: e.echelle?.cy ?? b.y + b.h / 2,
          }
          const k = e.echelle?.k ?? 1
          if (k < 1e-6 || k > 1e6) {
            throw erreur('budget', `echelle.k doit rester entre 1e-6 et 1e6 (reçu ${k}) — au-delà, le zoom de dessin du trait sort du domaine du document`)
          }
          const theta = ((e.rotation ?? 0) * Math.PI) / 180
          hote.transformerObjet(ids, r, centreCadre, k, theta)
          fait++
        }
        if (fait === 0) throw erreur('entree-invalide', 'objets.modifier : donne au moins couleur, deplacer, echelle ou rotation')
        hote.repeindre()
        return { nom: e.nom, ids, modifications: fait, opId: ids[0]! }
      },
    },
    {
      nom: 'objets.supprimer', mutante: true,
      entree: { t: 'objet', champs: { nom: { t: 'texte', max: 120 } }, requis: ['nom'] },
      description: 'Efface l’encre d’un objet (gomme LOGIQUE, annulable) et oublie son nom.',
      executer: (e: { nom: string }) => {
        const { ids } = idsDe(e.nom)
        hote.effacerTraits(ids)
        registre().oublier(e.nom)
        enregistrer()
        hote.repeindre()
        return { nom: e.nom, traits: ids.length, opId: ids[0]! }
      },
    },
  ] as Commande<never, unknown>[]
}
```

Ajouter dans `src/api/schema.ts` (avec `S_CADRE_OBJ = S_CADRE`) :

```ts
export const SCHEMA_OBJET_MODIFIER: Schema = {
  t: 'objet',
  champs: {
    nom: { t: 'texte', max: 120 },
    couleur: { t: 'texte', max: 9, motif: '^#[0-9a-fA-F]{6}$' },
    deplacer: { t: 'objet', champs: { dx: { t: 'nombre' }, dy: { t: 'nombre' } }, requis: ['dx', 'dy'] },
    echelle: {
      t: 'objet',
      champs: { k: { t: 'nombre', min: 1e-6, max: 1e6 }, cx: { t: 'nombre' }, cy: { t: 'nombre' } },
      requis: ['k'],
    },
    rotation: { t: 'nombre', min: -3600, max: 3600 },
  },
  requis: ['nom'],
}
```

> **Écart assumé et NOMMÉ par rapport à la spec §4.** `objets.modifier` de la spec liste aussi `opacite` et `calqueId`. Aucun des deux n'a de chemin d'annulation dans le moteur d'aujourd'hui : l'op `recolor` ne porte que `color` (`src/history.ts:74`), et déplacer un trait d'un calque à l'autre n'existe que par `layer-paste` / `layer-merge`, qui **créent** de nouveaux traits. Les livrer sans op d'historique mettrait le document et sa pile en désaccord — exactement le défaut de la leçon n°36. Les deux champs sont donc **absents du schéma**, et une entrée qui les porte reçoit le message fermé standard (« clé inconnue — les clés acceptées ici sont : … »). La dette est écrite dans `docs/api.md` en Task 10, sous « ce que l'API ne fait pas encore, et pourquoi » : pour changer l'opacité ou le calque d'un objet, on le redessine.

- [ ] **Step 7 : écrire `src/api/commandes/calques.ts`**

```ts
import { erreur, type Commande } from '../schema'
import type { ApiHote } from '../hote'

export function commandesCalques(hote: ApiHote): Commande<never, unknown>[] {
  return [
    {
      nom: 'calques.lister', mutante: false,
      entree: { t: 'objet', champs: {}, requis: [] },
      description: 'La pile, du bas vers le haut : id, nom, visibilité, opacité, mode de fusion, verrou, actif.',
      executer: () => ({ calques: hote.calques(), actif: hote.calqueCourant() }),
    },
    {
      nom: 'calques.creer', mutante: true,
      entree: {
        t: 'objet',
        champs: { nom: { t: 'texte', max: 60 }, auDessusDe: { t: 'nombre', entier: true, min: 0 } },
        requis: [],
      },
      description: 'Ajoute un calque au-dessus de celui indiqué (le calque actif par défaut). Plafond : 64.',
      executer: (e: { nom?: string; auDessusDe?: number }) => {
        const c = hote.creerCalque(e.nom, e.auDessusDe ?? hote.calqueCourant())
        if (c === null) throw erreur('budget', 'plafond de 64 calques atteint')
        return { ...c, opId: c.id }
      },
    },
    {
      nom: 'calques.modifier', mutante: true,
      entree: {
        t: 'objet',
        champs: {
          id: { t: 'nombre', entier: true, min: 0 },
          visible: { t: 'booleen' },
          opacite: { t: 'nombre', min: 0, max: 1 },
          fusion: {
            t: 'enum',
            valeurs: ['normal', 'multiply', 'screen', 'add', 'overlay', 'darken', 'lighten', 'difference'],
          },
          actif: { t: 'booleen' },
        },
        requis: ['id'],
      },
      description: 'Change visibilité, opacité, mode de fusion, ou rend le calque actif.',
      executer: (e: { id: number; visible?: boolean; opacite?: number; fusion?: string; actif?: boolean }) => {
        const r = hote.modifierCalque(e)
        if (r === null) throw erreur('inconnu', `aucun calque ${e.id}`)
        hote.repeindre()
        return { ...r, opId: e.id }
      },
    },
    {
      nom: 'calques.supprimer', mutante: true,
      entree: { t: 'objet', champs: { id: { t: 'nombre', entier: true, min: 0 } }, requis: ['id'] },
      description: 'Supprime un calque et son encre. Refuse s’il n’en reste qu’un.',
      executer: (e: { id: number }) => {
        const n = hote.supprimerCalque(e.id)
        if (n === null) throw erreur('verrou', 'impossible de supprimer : calque inconnu, verrouillé, ou dernier de la pile')
        hote.repeindre()
        return { supprime: e.id, traits: n, opId: e.id }
      },
    },
    {
      nom: 'calques.reordonner', mutante: true,
      entree: {
        t: 'objet',
        champs: { ordre: { t: 'liste', min: 1, max: 64, de: { t: 'nombre', entier: true, min: 0 } } },
        requis: ['ordre'],
      },
      description: 'Réordonne la pile, du bas vers le haut. La liste doit contenir tous les ids, une fois chacun.',
      executer: (e: { ordre: number[] }) => {
        if (!hote.reordonnerCalques(e.ordre)) {
          throw erreur('entree-invalide', 'ordre : la liste doit contenir exactement tous les ids de la pile, une fois chacun')
        }
        hote.repeindre()
        return { ordre: e.ordre, opId: e.ordre[0]! }
      },
    },
  ] as Commande<never, unknown>[]
}
```

- [ ] **Step 8 : les portes de l'hôte dans `src/main.ts`**

Ajouter à `ApiHote` :

```ts
  /* ─────────── T5 : lot, brouillon, objets, calques ─────────── */
  nouveauGroupe(): number
  grouperTraits(ids: number[], groupId: number): void
  idsDuGroupe(groupId: number): number[]
  deplacerTraits(ids: number[], dx: number, dy: number): void
  recolorerTraits(ids: number[], hex: string): void
  /**
   * ÉCHELLE ET ROTATION D'UN OBJET, par RE-SWAP de géométrie — la doctrine de
   * la 3E : on rend ce qu'on a pris, on ne rejoue jamais l'opération inverse.
   * Exact par construction, et sans re-tessellation (donc sans le piège de la
   * leçon n°56 : rien n'est re-simulé).
   */
  transformerObjet(
    ids: number[], r: CadreResolu, centreCadre: { x: number; y: number }, k: number, theta: number,
  ): void
  effacerTraits(ids: number[]): void
  calques(): Array<{ id: number; nom: string; visible: boolean; opacite: number; fusion: string; verrouille: boolean }>
  creerCalque(nom: string | undefined, auDessusDe: number): { id: number; nom: string } | null
  modifierCalque(o: { id: number; visible?: boolean; opacite?: number; fusion?: string; actif?: boolean }): { id: number } | null
  supprimerCalque(id: number): number | null
  reordonnerCalques(ordre: number[]): boolean
  fusionnerVersLeBas(layerId: number): void
  /** Les métas de la façade, et le jeton du document qui les invalide. */
  lireMeta(cle: 'objets' | 'style' | 'promptCanevas'): unknown
  ecrireMeta(cle: 'objets' | 'style' | 'promptCanevas', v: unknown): void
  jetonDocument(): number
```

Implémentation dans l'objet passé à `creerApi` :

```ts
  nouveauGroupe: () => nextGroupId++,
  grouperTraits: (ids, gid) => {
    const avant = ids.map((id) => strokes[id]?.groupId)
    const apres = ids.map(() => gid as number | undefined)
    appliquerGroupes(ids, apres)
    history.push({ type: 'group', ids, before: avant, after: apres })
  },
  idsDuGroupe: (gid) => strokes.filter((s) => !s.deleted && s.groupId === gid).map((s) => s.id),
  deplacerTraits: (ids, dx, dy) => {
    moveStrokes(ids, dx, dy)
    history.push({ type: 'move', ids, dx, dy })
    for (const id of ids) persist.markDirtyQuiet(id)
    persist.schedulePending()
  },
  recolorerTraits: (ids, hex) => {
    const packee = Number.parseInt(hex.slice(1), 16)
    const idsU = new Uint32Array(ids)
    const avant = new Uint32Array(ids.length)
    const apres = new Uint32Array(ids.length)
    for (let i = 0; i < ids.length; i++) {
      avant[i] = Number.parseInt(strokes[ids[i]!]!.color.slice(1), 16)
      apres[i] = packee
    }
    historyHooks.applyColors(idsU, apres)
    history.push({ type: 'recolor', ids: idsU, before: avant, after: apres })
  },
  transformerObjet: (ids, r, centreCadre, k, theta) => {
    const centre = versMondeApi(r, centreCadre.x, centreCadre.y)
    const co = Math.cos(theta)
    const si = Math.sin(theta)
    const avant: StrokeGeom[] = []
    const apres: StrokeGeom[] = []
    for (const id of ids) {
      const s = strokes[id]
      if (s === undefined || s.deleted) continue
      avant.push({ points: s.points, originX: s.originX, originY: s.originY, drawZoom: s.drawZoom })
      // L'ORIGINE tourne et s'éloigne du centre ; les POINTS, qui sont déjà
      // relatifs au premier et en axes MONDE, ne font que tourner ; l'ÉCHELLE
      // passe par `drawZoom`, en une division — donc la largeur du trait suit
      // sa taille, ce que « agrandis le toit » veut dire, et sans jamais
      // retesseller (aucune re-simulation, cf. leçon n°56).
      const dx = s.originX - centre.x
      const dy = s.originY - centre.y
      const ox = centre.x + (dx * co - dy * si) * k
      const oy = centre.y + (dx * si + dy * co) * k
      let pts = s.points
      if (theta !== 0) {
        pts = new Float32Array(s.points.length)
        for (let i = 0; i < s.points.length / 3; i++) {
          const px = s.points[i * 3]!
          const py = s.points[i * 3 + 1]!
          pts[i * 3] = px * co - py * si
          pts[i * 3 + 1] = px * si + py * co
          pts[i * 3 + 2] = s.points[i * 3 + 2]!
        }
      }
      apres.push({ points: pts, originX: ox, originY: oy, drawZoom: s.drawZoom / k })
    }
    const vivants = ids.filter((id) => strokes[id] !== undefined && !strokes[id]!.deleted)
    historyHooks.transformGeom(vivants, apres)
    history.push({ type: 'transform', ids: vivants, before: avant, after: apres })
    for (const id of vivants) persist.markDirtyQuiet(id)
    persist.schedulePending()
  },
  effacerTraits: (ids) => {
    for (const id of ids) removeStroke(id)
    history.push({ type: 'erase', ids })
  },
  calques: () =>
    stack.layers().map((l) => ({
      id: l.id, nom: l.name, visible: l.visible, opacite: l.opacity,
      fusion: l.blend, verrouille: stack.isLocked(l.id),
    })),
  creerCalque: (nom, auDessusDe) => {
    const actifAvant = stack.activeId
    stack.setActive(auDessusDe)
    const rec = stack.addLayer()
    stack.setActive(actifAvant)
    if (rec === null) return null
    if (nom !== undefined) rec.name = nom
    stack.setActive(rec.id)
    const index = stack.layers().findIndex((l) => l.id === rec.id)
    history.push({ type: 'layer-add', rec: { ...rec }, index })
    persist.markLayers(stack.layers())
    return { id: rec.id, nom: rec.name }
  },
  modifierCalque: (o) => {
    const rec = stack.layers().find((l) => l.id === o.id)
    if (rec === undefined) return null
    const ops: HistoryOp[] = []
    if (o.opacite !== undefined && o.opacite !== rec.opacity) {
      ops.push({ type: 'layer-opacity', layerId: o.id, from: rec.opacity, to: o.opacite })
      stack.setOpacity(o.id, o.opacite)
    }
    if (o.fusion !== undefined && o.fusion !== rec.blend) {
      ops.push({ type: 'layer-blend', layerId: o.id, from: rec.blend, to: o.fusion as BlendKind })
      stack.setBlend(o.id, o.fusion as BlendKind)
    }
    if (o.visible !== undefined) stack.setVisible(o.id, o.visible)
    if (o.actif === true) stack.setActive(o.id)
    if (ops.length === 1) history.push(ops[0]!)
    else if (ops.length > 1) history.push({ type: 'batch', ops })
    persist.markLayers(stack.layers())
    return { id: o.id }
  },
  supprimerCalque: (id) => {
    if (stack.isLocked(id)) return null
    const ids = strokes.filter((s) => s.layerId === id && !s.deleted).map((s) => s.id)
    for (const sid of ids) removeStroke(sid)
    const res = stack.deleteLayer(id)
    if (res === null) return null
    history.push({ type: 'layer-delete', rec: { ...res.rec }, index: res.index, strokeIds: ids })
    persist.markLayers(stack.layers())
    return ids.length
  },
  reordonnerCalques: (ordre) => {
    const avant = stack.layers().map((l) => l.id)
    if (!stack.reorder(ordre)) return false
    history.push({ type: 'layer-reorder', before: avant, after: [...ordre] })
    persist.markLayers(stack.layers())
    return true
  },
  fusionnerVersLeBas: (layerId) => layerOps.onMergeDown(layerId),
  lireMeta: (cle) => metasApi[cle] ?? null,
  ecrireMeta: (cle, v) => {
    metasApi[cle] = v
    persist.markMetaApi(cle, v)
  },
  jetonDocument: () => jetonDocument,
```

⚠️ `versMondeApi` est l'import de `versMonde` depuis `./api/cadre` (renommé à l'import pour ne pas se confondre avec les conversions du moteur) ; `historyHooks` est le nom de l'objet passé à `new History(...)` (`src/main.ts:7031`) — **vérifier son nom réel** par `grep -n "new History(" src/main.ts` et l'adapter. `persist.markMetaApi`, `metasApi` et `jetonDocument` arrivent en Task 9 : en Task 8, écrire `lireMeta: () => null`, `ecrireMeta: () => {}` et `jetonDocument: () => 0`, et les compléter en Task 9.

Déclarer aussi, près de `let regionApi`, la variable :

```ts
/** Le JETON DE DOCUMENT : incrémenté à chaque `appliquerBase`. La façade s'en
 * sert pour savoir que ses métas (objets, kit de style, prompt) ne sont plus
 * celles du document ouvert — un compteur, jamais un rappel à câbler dans un
 * ordre d'initialisation (leçon n°11). */
let jetonDocument = 0
```

et, en **première ligne** du corps de `appliquerBase` (`src/main.ts:17908`) : `jetonDocument++`.

- [ ] **Step 9 : brancher dans `src/api/index.ts`**

```ts
  const registre = new RegistreObjets()
  const brouillon: { courant: Brouillon | null } = { courant: null }
  let jetonCharge = -1
  /** Chargement PARESSEUX des métas, contrôlé par le jeton du document : aucun
   * ordre d'initialisation à garantir, et une bascule de document est vue. */
  const metas = (): { registre: RegistreObjets; kit: Kit } => {
    const j = hote.jetonDocument()
    if (j !== jetonCharge) {
      jetonCharge = j
      registre.charger(hote.lireMeta('objets'))
      chargerKit(kit, hote.lireMeta('style'), hote.lireMeta('promptCanevas'))
    }
    return { registre, kit }
  }
  const enregistrerObjets = (): void => hote.ecrireMeta('objets', registre.serialiser())
  const nommer = (ids: number[], nom: string): void => {
    const existant = registre.parNom(nom)
    const gid = existant?.groupId ?? hote.nouveauGroupe()
    hote.grouperTraits(ids, gid)
    registre.nommer(nom, gid, existant?.tags ?? [])
    enregistrerObjets()
  }
  inscrire(commandesDessin(hote, session, () => metas().kit, noterAjout, nommer, { point: () => {}, trait: () => {} }))
  inscrire(commandesHistorique(hote, session, brouillon))
  inscrire(commandesObjets(hote, session, () => metas().registre, enregistrerObjets))
  inscrire(commandesCalques(hote))
  inscrire(commandesVision(hote, session, (r) =>
    metas().registre.lister().flatMap((o) => {
      const b = boiteDesIds(hote, hote.idsDuGroupe(o.groupId), r)
      return b === null ? [] : [{ nom: o.nom, ...b }]
    })))
```

et, dans `etat()`, remplacer `lotOuvert: null` par `lotOuvert: hote.history.lotOuvert()`, et dans `rafraichirBadge()` remplacer `false /* lot : T5 */` par `hote.history.lotOuvert() !== null || brouillon.courant !== null`.

Enfin, remplacer le corps provisoire de `rejeterBrouillonOuvert` (Task 4, Step 10) par sa version réelle — c'est ce qui donne au bouton « Couper » sa sortie complète :

```ts
  function rejeterBrouillonOuvert(): boolean {
    const ouvert = brouillon.courant !== null || hote.history.lotOuvert() !== null
    if (!ouvert) return false
    const r = hote.history.fermerLot()
    brouillon.courant = null
    // UN SEUL `undo`, parce que le lot est UNE op — la même garantie que celle
    // qu'on vend à l'utilisateur, exercée ici sur nous-mêmes.
    if (r !== null && r.n > 0) hote.history.undo()
    hote.repeindre()
    return true
  }
```

`chargerKit(kit, brutStyle, brutPrompt)` est écrite en Task 9 ; en Task 8, écrire une fonction locale à `style.ts` qui ne fait rien tant que la persistance n'existe pas :

```ts
/** Complété en Task 9, quand les métas de la façade sont persistées. */
export function chargerKit(kit: Kit, brutStyle: unknown, brutPrompt: unknown): void {
  void brutStyle
  void brutPrompt
  kit.presets = {}
  kit.palette = []
  kit.prompt = ''
}
```

- [ ] **Step 10 : relancer le banc**

```bash
npm run banc:api
```

Attendu : vert. Les bancs 6 et 7 passent, la contre-preuve « hors lot » TOMBE.

- [ ] **Step 11 : `npm run build`, puis les bancs voisins qui touchent l'historique**

```bash
npm run build 2>&1 | grep -E "error|dist/assets/.*\.js"
npm run banc:gomme-ordre
npm run banc:visee-calques
npm run banc:rotation
```

Attendu : les trois bancs voisins **inchangés et verts** — c'est ce qui prouve que le lot n'a rien changé au comportement de `History` quand aucun lot n'est ouvert.

- [ ] **Step 12 : auto-checklist des 6 classes**

1. **Unités (n°50)** — `objets.modifier.deplacer` est en unités de CADRE et la conversion vers le monde applique `u` ET la rotation du cadre, comme les points. `echelle.k` divise `drawZoom` (px de dessin par unité monde) : agrandir le dessin diminue `drawZoom`, ce qui est le bon sens et est asserté au banc par la largeur de boîte.
2. **État transitoire (n°49)** — deux états : `History.lot` et `Brouillon.courant`. Le lot est fermé par `fermerLot`, par `undo`, par `redo` et par `clear` — les quatre chemins de sortie de la pile ; le brouillon est remis à `null` par `valider`, par `rejeter` et par `historique.annuler`. Lister ces chemins dans le message de commit.
3. **TDZ (n°11)** — `nextGroupId`, `appliquerGroupes`, `moveStrokes`, `removeStroke`, `layerOps`, `historyHooks` sont tous déclarés avant 22957 ; le vérifier par `grep -n "^let nextGroupId\|^function appliquerGroupes\|^function moveStrokes\|^function removeStroke\|^const layerOps" src/main.ts`.
4. **Boucle de travail de fond (n°33/50)** — `transformerObjet` écrit `drawZoom`, qui pilote `detail` à la recuisson : après convergence + 1 transformation, la cellule se recuit UNE fois et se stabilise, exactement comme après un `transform` de sélection (chemin identique, `setStrokeGeometry`).
5. **Fondu et geste (n°47/41)** — un objet DÉPLACÉ ou TRANSFORMÉ passe par `moveStrokes` / `setStrokeGeometry`, les chemins de l'undo d'un `move` / `transform` : aucun fondu d'apparition ne redémarre.
6. **Vérité document vs état de rendu (n°48/43)** — `idsDuGroupe` et `boiteDesIds` lisent `strokes[]` ; le banc compte les traits vivants sur `strokes.filter(s => !s.deleted)` et les calques sur `stack.layers()`, jamais sur un rendu.

- [ ] **Step 13 : garde `hot-path-guard`, EN BLOQUANT**

> Relis UNIQUEMENT le diff non committé (`git diff -- src/`). Contexte : cinquième tranche de l'API interne — un LOT d'annulation posé dans `History` (les ops poussées pendant un lot s'accumulent et sortent en un seul `batch`), un brouillon (calque + lot + fusion par `layerOps.onMergeDown`), des objets nommés adossés à `StrokeRec.groupId`, et les commandes de calques. Pour chaque état transitoire ajouté (`History.lot`, `Brouillon.courant`) : liste EXHAUSTIVEMENT les chemins qui le posent et le retirent, et dis lesquels l'honorent — undo, redo, clear, valider, rejeter, annuler, bascule de document, exception au milieu d'une commande. Pour chaque comparaison numérique nouvelle : donne l'unité des deux membres. Vérifie spécifiquement : (a) qu'aucun code de `main.ts` qui poussait dans `History` ne change de comportement quand aucun lot n'est ouvert (déroule `push`, `top`, `mergeTop`) ; (b) que `transformerObjet` produit un `transform` bit-exact à l'undo (le `before` retient-il bien les MÊMES `Float32Array` que ceux du document, et non des copies périmées ?) ; (c) que diviser `drawZoom` par `k` ne peut pas faire sortir un trait du domaine numérique du document ni ré-armer une recuisson en boucle ; (d) que `creerCalque` restaure le calque actif si `addLayer` échoue ; (e) que le brouillon ne peut pas rester ouvert après une exception. Réponds par une liste fichier:ligne argumentée, ou « RAS ».

- [ ] **Step 14 : commit**

```bash
git add src/api src/history.ts src/main.ts bancs/banc-api.mjs
git commit -m "$(cat <<'EOM'
API interne T5 — un lot d'annulation dans History, le brouillon IA (calque + lot + fusion), les objets nommés adossés aux groupes de traits, et les calques

Le lot vit dans `History` et non dans la façade : une session de dessin IA
pousse des ops depuis des endroits de main.ts qui ne connaissent pas la
façade (fusion de calque, bloc de texte), et un lot tenu ailleurs les
manquerait. Tout ce qui passe par `push` est capturé, par construction. ⌘Z
pendant un lot le FERME d'abord — c'est l'UX voulue, « ⌘Z retire toute la
maison d'un coup ».

Écart NOMMÉ avec la spec §4 : `objets.modifier` ne prend ni `opacite` ni
`calqueId` — aucun des deux n'a d'op d'historique dans le moteur
d'aujourd'hui, et les livrer sans op mettrait le document en désaccord avec
sa pile (n°36). Dette écrite pour docs/api.md.

Auto-checklist (protocole §2) : unités — déplacement en unités de cadre,
converti par `u` ET la rotation du cadre · deux états transitoires, leurs
chemins de sortie énumérés (fermerLot, undo, redo, clear ; valider, rejeter,
annuler) · TDZ RAS · recuisson convergente comme après un `transform` de
sélection · aucun fondu redémarré · vérités lues sur `strokes[]`.

Bancs : `npm run banc:api` vert (bancs 6 et 7 de la spec) ;
`banc:gomme-ordre`, `banc:visee-calques` et `banc:rotation` inchangés et
verts — la preuve que `History` sans lot est le `History` d'avant.
Garde `hot-path-guard` : RAS.

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01Ds85RCdcSpgcrgAW9AvUJF
EOM
)"
```

---

## Task 9 : kit de style persisté, texte, et lecture du document en chemins SVG

**Files:**
- Modify: `src/persist.ts` (trois clés de méta neuves par une table dérivée : lignes ~46-56, ~265-290, ~424-445, ~666-681, ~707-740, ~830-870, ~1006-1022, ~1050-1070, ~1115-1155)
- Modify: `src/texte.ts` (`poserTexteApi`, `preparerPolices`)
- Modify: `src/quickshape.ts` (export de `simplifier`)
- Create: `src/api/commandes/style.ts`, `src/api/commandes/document.ts`
- Modify: `src/api/style.ts` (`chargerKit` réel), `src/api/hote.ts`, `src/api/index.ts`, `src/api/schema.ts`, `src/api/commandes/dessin.ts` (`dessin.texte`)
- Modify: `src/main.ts` (portes `lireMeta` / `ecrireMeta` / `jetonDocument` complétées, `poserTexte`, `infosDocument`)
- Modify: `bancs/banc-api.mjs` (bancs 5 et 8 de la spec §9)
- Vérifier : `npm run banc:pannes`, `npm run banc:texte` et `npm run banc:persistance-profonde` doivent rester **verts**

**Interfaces:**
- Consumes: `Persist.markGuides/markTexte/markGrain` comme MOTIF (`src/persist.ts:840-866`), le `Lot` (ligne 36), `rienAEcrire` (1005), `flush` (1025), `init` (~666) ; `ouvrirTexte`, `poserLeBloc`, `annulerTexte`, `setPoliceTexte`, `setTailleTexte`, `setAlignementTexte`, `texteLecture`, `TEXTE_BORNES` (`src/texte.ts`) ; `simplifier` (`src/quickshape.ts:98`).
- Produces:
  ```ts
  // src/persist.ts
  export const CLES_META_API = ['objets', 'style', 'promptCanevas'] as const
  export type CleMetaApi = (typeof CLES_META_API)[number]
  markMetaApi(cle: CleMetaApi, v: unknown): void
  // et `Chargement.api: Record<CleMetaApi, unknown>`

  // src/texte.ts
  export function preparerPolices(): Promise<void>
  export function poserTexteApi(o: {
    centre: { x: number; y: number }; texte: string; police?: string; taille?: number
    alignement?: Alignement; couleur?: string
  }): { ok: boolean; raison: string | null }

  // src/quickshape.ts
  export function simplifier(points: number[][], tol: number): number[]  // désormais exporté
  ```

---

- [ ] **Step 1 : écrire les bancs 5 et 8 qui échouent**

```js
    /* ────────── T6 — kit de style, texte, lecture du document ───────────── */

    /** BANC 5 — L'ALLER-RETOUR : document.trait rend un `d` qui redonne le trait. */
    const source = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      chemins: [{ d: 'M 120 620 C 320 420 620 820 880 560', brosse: 'pen', taille: 8, couleur: '#1a5f3c' }],
    })
    const relu = await appeler(page, 'document.trait', {
      id: source.sortie.ids[0], cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
    })
    j.cas('document.trait rend un chemin SVG et un profil de pression',
      'd commençant par « M » · profil non vide',
      `${relu.ok ? relu.sortie.d.slice(0, 24) : relu.erreur.message} · profil ${relu.ok ? relu.sortie.pression.length : 0}`,
      relu.ok === true && relu.sortie.d.startsWith('M') && relu.sortie.pression.length >= 2)
    const rejoue = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      chemins: [{ d: relu.sortie.d, brosse: 'pen', taille: 8, couleur: '#1a5f3c' }],
    })
    const ecart = await page.evaluate(([a, b]) => {
      const E = window.__encre
      const pts = (id) => {
        const s = E.strokes[id]
        const out = []
        for (let i = 0; i < s.points.length / 3; i++) {
          out.push([s.originX + s.points[i * 3] / s.drawZoom, s.originY + s.points[i * 3 + 1] / s.drawZoom])
        }
        return out
      }
      const A = pts(a)
      const B = pts(b)
      // Distance de chaque point de B au SEGMENT le plus proche de A : mesurer
      // « point i contre point i » compterait la différence d'échantillonnage,
      // pas l'écart de forme (leçon n°85 — une grandeur qui ne sépare pas les
      // cas qu'elle prétend distinguer ne mesure rien).
      let pire = 0
      for (const p of B) {
        let d = Infinity
        for (let i = 0; i < A.length - 1; i++) {
          const [x0, y0] = A[i]
          const [x1, y1] = A[i + 1]
          const dx = x1 - x0
          const dy = y1 - y0
          const l2 = dx * dx + dy * dy
          const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - x0) * dx + (p[1] - y0) * dy) / l2))
          d = Math.min(d, Math.hypot(p[0] - (x0 + dx * t), p[1] - (y0 + dy * t)))
        }
        if (d > pire) pire = d
      }
      // Unités MONDE → unités de CADRE : le cadre fait 1000 unités pour 1000
      // de large, donc le facteur vaut 1 ici, et on l'écrit quand même.
      return pire * (1000 / 1000)
    }, [source.sortie.ids[0], rejoue.sortie.ids[0]])
    j.cas('banc 5 · l’aller-retour `document.trait` → `dessin.chemins` tient à 0,5 unité près',
      'écart maximal ≤ 0,5 unité', `${ecart.toFixed(3)} unité(s)`, ecart <= 0.5)
    j.cas('contre-preuve · « l’instrument ne voit aucun écart » doit TOMBER (source translatée de 7)',
      'écart ≥ 6,5 sur une source décalée de 7', 'mesure sur la source translatée',
      (await page.evaluate(async () => {
        const r = await window.encre.appeler('dessin.chemins', {
          cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
          chemins: [{ d: 'M 127 620 C 327 420 627 820 887 560', brosse: 'pen', taille: 8, couleur: '#1a5f3c' }],
        })
        return r.ok
      })) && ecart >= 6.5, { contrePreuve: true })

    /** BANC 8 — LE KIT DE STYLE : défini, utilisé, PERSISTÉ, oublié. */
    await appeler(page, 'style.definir', {
      nom: 'trait-fin', brosse: 'plume', taille: 2, couleur: '#101014', opacite: 1,
    })
    const parPreset = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      chemins: [{ d: 'M 150 900 L 850 900', style: 'trait-fin' }],
    })
    const profilPose = await page.evaluate((id) => {
      const s = window.__encre.strokes[id]
      return { size: s.brush.size, couleur: s.color, alpha: s.alpha }
    }, parPreset.sortie.ids[0])
    j.cas('style · un chemin qui cite un preset prend sa brosse, sa taille et sa couleur',
      'size 2 · #101014 · alpha 1',
      `size ${profilPose.size} · ${profilPose.couleur} · alpha ${profilPose.alpha}`,
      profilPose.size === 2 && profilPose.couleur.toLowerCase() === '#101014' && profilPose.alpha === 1)
    const presetInconnu = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      chemins: [{ d: 'M 0 0 L 10 10', style: 'nexistepas' }],
    })
    j.cas('style · un preset inconnu est refusé et la liste des connus est donnée',
      'code "inconnu" · message contenant "trait-fin"',
      `${presetInconnu.erreur?.code} · ${presetInconnu.erreur?.message}`,
      presetInconnu.ok === false && presetInconnu.erreur.code === 'inconnu' &&
        presetInconnu.erreur.message.includes('trait-fin'))
    await appeler(page, 'style.promptDefinir', { texte: 'Dessine à la plume, traits secs, sans hachures.' })
    // La persistance du kit se prouve par un ALLER-RETOUR DISQUE, donc dans le
    // second `jouer` ci-dessous : cet onglet-ci tourne sous `?seed=1`, qui coupe
    // la persistance. Un cas de survie posé ici mesurerait la mémoire de la
    // session et rendrait vert sans rien prouver.
  } finally {
    await fermer()
  }
})

/**
 * SECONDE OUVERTURE, base RÉELLE (aucun `?seed=`) : le kit de style et le
 * prompt du canevas se rangent AVEC le document, donc leur preuve est un
 * aller-retour disque — la persistance a deux moitiés et rien n'oblige la
 * relecture à suivre l'écriture (leçon n°80).
 */
await jouer('BANC — API interne : le kit de style survit au rechargement', async (j) => {
  const { page, erreurs, fermer } = await ouvrir({ query: '' })
  try {
    const appeler2 = (nom, entree) =>
      page.evaluate(([n, e]) => window.encre.appeler(n, e), [nom, entree ?? {}])
    await appeler2('style.definir', { nom: 'aplat', brosse: 'marqueur', taille: 30, couleur: '#c8a03c', opacite: 0.6 })
    await appeler2('style.promptDefinir', { texte: 'Palette ocre, formes pleines.' })
    // L'autosave est débouncée de 800 ms : on attend qu'elle ait écrit.
    await page.waitForTimeout(1400)
    await page.reload({ waitUntil: 'load' })
    await page.waitForFunction(() => typeof window.encre === 'object' && window.encre !== null, null, { timeout: 20000 })
    const kit = await appeler2('style.kit')
    const prompt = await appeler2('style.prompt')
    j.cas('banc 8 · le preset survit au rechargement, avec ses quatre champs',
      'aplat = marqueur 30 #c8a03c 0,6',
      JSON.stringify(kit.sortie?.presets?.aplat ?? null),
      kit.ok === true && kit.sortie.presets.aplat !== undefined &&
        kit.sortie.presets.aplat.brosse === 'marqueur' && kit.sortie.presets.aplat.taille === 30 &&
        kit.sortie.presets.aplat.couleur.toLowerCase() === '#c8a03c' && kit.sortie.presets.aplat.opacite === 0.6)
    j.cas('banc 8 · le prompt du canevas survit au rechargement',
      'texte restitué', String(prompt.sortie?.texte),
      prompt.ok === true && prompt.sortie.texte === 'Palette ocre, formes pleines.')
    await appeler2('style.oublier', { nom: 'aplat' })
    await page.waitForTimeout(1400)
    await page.reload({ waitUntil: 'load' })
    await page.waitForFunction(() => typeof window.encre === 'object' && window.encre !== null, null, { timeout: 20000 })
    const apresOubli = await appeler2('style.kit')
    j.cas('banc 8 · l’oubli survit aussi au rechargement (les DEUX valeurs exercées)',
      'aplat absent', JSON.stringify(Object.keys(apresOubli.sortie?.presets ?? {})),
      apresOubli.ok === true && apresOubli.sortie.presets.aplat === undefined)
    j.cas('contre-preuve · « le preset est encore là » doit TOMBER après oubli + rechargement',
      'aplat présent', String(apresOubli.sortie?.presets?.aplat !== undefined),
      apresOubli.sortie?.presets?.aplat !== undefined, { contrePreuve: true })

    /** LE TEXTE, dans le même onglet à polices chargées. */
    const txt = await appeler2('dessin.texte', {
      cadre: { type: 'vue' }, x: 200, y: 300, texte: 'Encre', taille: 90, couleur: '#202020',
    })
    j.cas('dessin.texte pose des contours de glyphes, en UN pas d’annulation',
      'au moins 5 traits', `ok ${txt.ok} · ${txt.ok ? txt.sortie.ids.length : txt.erreur.message}`,
      txt.ok === true && txt.sortie.ids.length >= 5)
    const avantUndo = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
    await appeler2('historique.annuler')
    const apresUndo = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
    j.cas('un seul annuler retire tout le bloc de texte',
      `${avantUndo - txt.sortie.ids.length} traits`, String(apresUndo),
      apresUndo === avantUndo - txt.sortie.ids.length)

    j.cas('page saine', '0 erreur JS remontée',
      erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
  } finally {
    await fermer()
  }
})
```

- [ ] **Step 2 : lancer et constater l'échec**

```bash
npm run banc:api
```

Attendu : rouge sur `document.trait`, `style.definir` et `dessin.texte` (`code inconnu`), et le second `jouer` rouge de bout en bout.

- [ ] **Step 3 : les trois clés de méta dans `src/persist.ts`**

Après la déclaration de `SavedStroke` (~ligne 68), ajouter :

```ts
/**
 * LES CLÉS DE MÉTA DE LA FAÇADE (API interne, sous-projet 1) — une TABLE, et
 * pas trois copies du motif « valeur + drapeau ».
 *
 * Le motif des guides, du texte et du grain est bon mais il se recopie : trois
 * champs privés, trois `markX`, trois lignes dans le lot, trois dans la remise
 * à zéro, trois dans la lecture, trois dans `rienAEcrire`, trois dans le
 * flush — dix-huit endroits pour trois clés, et un oubli dans l'un d'eux donne
 * exactement la leçon n°80 (un réglage écrit et jamais relu). Ici, la liste
 * est DÉRIVÉE de cette constante à chacun des six endroits : une clé de plus
 * ne se déclare qu'ici (leçon n°79 — dériver de la structure, jamais
 * réénumérer).
 *
 * `null` = « efface la clef », comme pour les guides : c'est ce qui rend
 * l'oubli d'un preset persistable.
 */
export const CLES_META_API = ['objets', 'style', 'promptCanevas'] as const
export type CleMetaApi = (typeof CLES_META_API)[number]
```

Dans l'interface `Lot` (~ligne 55, après `grainSale`) :

```ts
  /** Les métas de la façade, capturées comme les onze autres surfaces. */
  readonly api: ReadonlyArray<readonly [CleMetaApi, unknown]>
```

Dans la classe, près de `private grainDirty` (~ligne 850) :

```ts
  /** Valeur courante par clé, et l'ensemble des clés SALES — la paire du motif
   * des guides, tenue une fois pour toutes les clés de la façade. */
  private apiDirty = new Map<CleMetaApi, unknown>()
  private apiSale = new Set<CleMetaApi>()

  markMetaApi(cle: CleMetaApi, v: unknown): void {
    if (!this.enabled) return
    this.apiDirty.set(cle, v ?? null)
    this.apiSale.add(cle)
    this.schedule()
  }
```

Dans `reprendre` (~ligne 443, après le bloc `grainSale`) :

```ts
    // Même règle que les autres : on ne restaure que ce qui n'a pas été
    // ré-écrit depuis.
    for (const [cle, v] of lot.api) {
      if (!this.apiSale.has(cle)) {
        this.apiDirty.set(cle, v)
        this.apiSale.add(cle)
      }
    }
```

Dans `init`, à la remise à zéro (~ligne 680, après `this.grainSale = false`) :

```ts
    this.apiDirty.clear()
    this.apiSale.clear()
```

Dans `init`, à la lecture (~ligne 716, après `ndReq`) :

```ts
    const apiReqs = new Map<CleMetaApi, IDBRequest<unknown>>(
      CLES_META_API.map((c) => [c, tx.objectStore('meta').get(c)] as const),
    )
```

et dans le `resolve` (~ligne 740, après `noeuds:`) :

```ts
          api: Object.fromEntries(
            CLES_META_API.map((c) => [c, apiReqs.get(c)!.result ?? null] as const),
          ) as Record<CleMetaApi, unknown>,
```

avec, dans le type de retour d'`init` (~ligne 599, après `grain: unknown`) :

```ts
    /** MÉTAS DE LA FAÇADE (sous-projet 1) — rendues BRUTES comme les repères
     * et les guides : leur validation vit avec le modèle qu'elle protège
     * (`src/api/objets.ts`, `src/api/style.ts`). Clefs neuves, purement
     * additives : un document écrit avant ce sous-projet n'en a aucune et se
     * relit sans elles. */
    api: Record<CleMetaApi, unknown>
```

Dans `rienAEcrire` (~ligne 1020, avant la parenthèse fermante) :

```ts
      &&
      // La TAILLE de l'ensemble, pas les valeurs : `null` est une valeur
      // légitime (« efface la clef »), exactement comme pour les guides.
      this.apiSale.size === 0
```

Dans la construction du `Lot` (~ligne 1068, après `noeuds:`) :

```ts
      api: [...this.apiSale].map((c) => [c, this.apiDirty.get(c) ?? null] as const),
```

Et dans le flush (~ligne 1152, après le bloc `grainSale`) :

```ts
    for (const cle of this.apiSale) {
      const v = this.apiDirty.get(cle) ?? null
      if (v === null) tx.objectStore('meta').delete(cle)
      else tx.objectStore('meta').put(v, cle)
    }
    this.apiSale.clear()
    this.apiDirty.clear()
```

- [ ] **Step 4 : brancher la lecture et l'écriture dans `src/main.ts`**

Près de `let jetonDocument = 0`, ajouter :

```ts
/** Les métas de la façade, telles que le document les porte. Écrites au
 * chargement par `appliquerBase`, relues paresseusement par la façade au
 * changement de `jetonDocument`. */
const metasApi: Record<'objets' | 'style' | 'promptCanevas', unknown> = {
  objets: null, style: null, promptCanevas: null,
}
```

Dans `appliquerBase`, à la suite de `jetonDocument++`, y verser ce que la base a rendu :

```ts
  metasApi.objets = base.api.objets
  metasApi.style = base.api.style
  metasApi.promptCanevas = base.api.promptCanevas
```

(⚠️ adapter `base` au nom réel du paramètre d'`appliquerBase` — le lire à `src/main.ts:17908`.)

Puis remplacer les trois portes provisoires de Task 8 par leur version réelle :

```ts
  lireMeta: (cle) => metasApi[cle],
  ecrireMeta: (cle, v) => {
    metasApi[cle] = v
    persist.markMetaApi(cle, v)
  },
  jetonDocument: () => jetonDocument,
```

- [ ] **Step 5 : `chargerKit` réel dans `src/api/style.ts`**

Remplacer la version provisoire par :

```ts
/**
 * RELECTURE DÉFENSIVE, champ par champ, et par les MÊMES bornes que
 * l'écriture — un preset dont la taille serait devenue `NaN` sur le disque ne
 * doit ni faire tomber l'ouverture ni poser un trait de largeur inconnue. Le
 * champ fautif est NOMMÉ dans la console et remplacé par sa valeur d'usine :
 * on n'expulse pas le dessinateur pour la ligne oubliée d'un développeur
 * (leçon n°80).
 */
export function chargerKit(kit: Kit, brutStyle: unknown, brutPrompt: unknown): void {
  kit.presets = {}
  kit.palette = []
  kit.prompt = typeof brutPrompt === 'string' ? brutPrompt.slice(0, 8000) : ''
  if (typeof brutStyle !== 'object' || brutStyle === null) return
  const src = brutStyle as { presets?: unknown; palette?: unknown }
  if (Array.isArray(src.palette)) {
    kit.palette = src.palette.filter((c): c is string => typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c))
  }
  if (typeof src.presets !== 'object' || src.presets === null) return
  for (const [nom, brut] of Object.entries(src.presets as Record<string, unknown>)) {
    if (typeof brut !== 'object' || brut === null) {
      console.warn(`[encre] preset « ${nom} » ignoré : ce n’est pas un objet`)
      continue
    }
    const p = brut as Record<string, unknown>
    const taille = typeof p.taille === 'number' && Number.isFinite(p.taille) && p.taille > 0 ? p.taille : 6
    const opacite = typeof p.opacite === 'number' && p.opacite > 0 && p.opacite <= 1 ? p.opacite : 1
    const couleur = typeof p.couleur === 'string' && /^#[0-9a-fA-F]{6}$/.test(p.couleur) ? p.couleur : '#000000'
    const brosse = typeof p.brosse === 'string' ? p.brosse : 'pen'
    if (taille !== p.taille || opacite !== p.opacite || couleur !== p.couleur || brosse !== p.brosse) {
      console.warn(`[encre] preset « ${nom} » : champ(s) invalide(s) remplacé(s) par l’usine`)
    }
    kit.presets[nom] = { brosse, taille, couleur, opacite }
  }
}

/** Ce qui part sur le disque. `v` pour qu'un lecteur futur sache lire. */
export function serialiserKit(kit: Kit): { v: 1; presets: Record<string, Preset>; palette: string[] } {
  return { v: 1, presets: { ...kit.presets }, palette: [...kit.palette] }
}
```

- [ ] **Step 6 : écrire `src/api/commandes/style.ts`**

```ts
import { erreur, type Commande } from '../schema'
import { serialiserKit, type Kit } from '../style'
import type { ApiHote } from '../hote'

export function commandesStyle(hote: ApiHote, kit: () => Kit): Commande<never, unknown>[] {
  const enregistrer = (): void => hote.ecrireMeta('style', serialiserKit(kit()))
  return [
    {
      nom: 'style.kit', mutante: false,
      entree: { t: 'objet', champs: {}, requis: [] },
      description: 'Le kit du canevas : les presets nommés et la palette.',
      executer: () => ({ presets: { ...kit().presets }, palette: [...kit().palette] }),
    },
    {
      nom: 'style.definir', mutante: false,
      entree: {
        t: 'objet',
        champs: {
          nom: { t: 'texte', max: 64 },
          brosse: {
            t: 'enum',
            valeurs: [
              'pen', 'paint', 'tech', 'highlight', 'crayon', 'crayonGras', 'fusain', 'bille',
              'plume', 'calligraphie', 'monoligne', 'traceur', 'marqueur', 'feutre',
              'pinceauSouple', 'pinceauSec',
            ],
          },
          taille: { t: 'nombre', min: 0.1, max: 4000 },
          couleur: { t: 'texte', max: 9, motif: '^#[0-9a-fA-F]{6}$' },
          opacite: { t: 'nombre', min: 0.01, max: 1 },
        },
        requis: ['nom', 'brosse', 'taille', 'couleur'],
      },
      description: 'Définit un preset nommé, rangé avec le document. Un chemin dira `style: "<nom>"` au lieu de quatre paramètres.',
      executer: (e: { nom: string; brosse: string; taille: number; couleur: string; opacite?: number }) => {
        kit().presets[e.nom] = { brosse: e.brosse, taille: e.taille, couleur: e.couleur, opacite: e.opacite ?? 1 }
        enregistrer()
        return { nom: e.nom, presets: Object.keys(kit().presets) }
      },
    },
    {
      nom: 'style.oublier', mutante: false,
      entree: { t: 'objet', champs: { nom: { t: 'texte', max: 64 } }, requis: ['nom'] },
      description: 'Retire un preset du kit du canevas.',
      executer: (e: { nom: string }) => {
        if (kit().presets[e.nom] === undefined) throw erreur('inconnu', `preset « ${e.nom} » inconnu`)
        delete kit().presets[e.nom]
        enregistrer()
        return { oublie: e.nom, presets: Object.keys(kit().presets) }
      },
    },
    {
      nom: 'style.prompt', mutante: false,
      entree: { t: 'objet', champs: {}, requis: [] },
      description: 'Le prompt système propre à ce canevas.',
      executer: () => ({ texte: kit().prompt }),
    },
    {
      nom: 'style.promptDefinir', mutante: false,
      entree: { t: 'objet', champs: { texte: { t: 'texte', max: 8000 } }, requis: ['texte'] },
      description: 'Écrit le prompt système propre à ce canevas. Persisté avec le document.',
      executer: (e: { texte: string }) => {
        kit().prompt = e.texte
        hote.ecrireMeta('promptCanevas', e.texte)
        return { texte: e.texte }
      },
    },
  ] as Commande<never, unknown>[]
}
```

- [ ] **Step 7 : écrire `src/api/commandes/document.ts`**

```ts
import { erreur, type Cadre, type Commande } from '../schema'
import { resoudreCadre, versCadre } from '../cadre'
import { simplifier } from '../../quickshape'
import { boiteDesIds } from './objets'
import type { RegistreObjets } from '../objets'
import type { ApiHote } from '../hote'
import type { Session } from './session'

/**
 * UN TRAIT DU DOCUMENT, RE-EXPRIMÉ EN CHEMIN SVG.
 *
 * C'est la symétrie qui rend la retouche possible : le modèle RELIT dans le
 * langage où il ÉCRIT. Sans elle, il devrait raisonner sur des listes de
 * points qu'il n'a pas produites.
 *
 * La polyligne est SIMPLIFIÉE (Douglas-Peucker, `src/quickshape.ts`) à 0,25
 * unité de cadre — le MÊME simplificateur que le classifieur de formes, pas
 * une seconde implémentation (leçon n°96 : les jumeaux se déplacent, jamais ne
 * se recopient). 0,25 est délibérément la moitié de la tolérance d'aller-retour
 * promise (0,5 unité) : la simplification en consomme au plus la moitié, le
 * ré-échantillonnage n'en ajoute pas sur un segment droit.
 */
function traitVersChemin(
  hote: ApiHote, id: number, r: ReturnType<typeof resoudreCadre>,
): { d: string; pression: Array<[number, number]>; points: number } {
  const s = hote.strokes[id]
  if (s === undefined || s.deleted) throw erreur('inconnu', `aucun trait ${id}`)
  const nd = s.nd ?? 0
  if (nd !== r.nd) {
    throw erreur('entree-invalide',
      `le trait ${id} vit dans le nœud ${nd}, le cadre est dans le nœud ${r.nd} — deux nœuds ne se comparent pas`)
  }
  const n = s.points.length / 3
  const brut: number[][] = []
  for (let i = 0; i < n; i++) {
    // px de dessin → monde → unités de cadre. Les deux conversions, nommées.
    const wx = s.originX + s.points[i * 3]! / s.drawZoom
    const wy = s.originY + s.points[i * 3 + 1]! / s.drawZoom
    const c = versCadre(r, wx, wy)
    brut.push([c.x, c.y, s.points[i * 3 + 2]!])
  }
  const idx = simplifier(brut, 0.25)
  const arr = (v: number): string => (Math.round(v * 100) / 100).toString()
  let d = `M ${arr(brut[idx[0]!]![0]!)} ${arr(brut[idx[0]!]![1]!)}`
  for (let k = 1; k < idx.length; k++) {
    d += ` L ${arr(brut[idx[k]!]![0]!)} ${arr(brut[idx[k]!]![1]!)}`
  }
  const pression: Array<[number, number]> = []
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    const i = Math.min(n - 1, Math.round(t * (n - 1)))
    pression.push([t, +brut[i]![2]!.toFixed(3)])
  }
  return { d, pression, points: idx.length }
}

export function commandesDocument(
  hote: ApiHote,
  session: Session,
  registre: () => RegistreObjets,
  kitPrompt: () => string,
  /** Le kit du canevas, en lecture — `document.infos` le rend avec le reste,
   * pour qu'un client obtienne tout le contexte du canevas en UN appel. */
  kitLecture: () => { presets: Record<string, Preset>; palette: string[] },
): Commande<never, unknown>[] {
  const objetDuTrait = (id: number): string | null => {
    const g = hote.strokes[id]?.groupId
    if (g === undefined) return null
    return registre().lister().find((o) => o.groupId === g)?.nom ?? null
  }
  return [
    {
      nom: 'document.infos', mutante: false,
      entree: { t: 'objet', champs: {}, requis: [] },
      description: 'Nom, version, calques, repères, objets, kit de style, prompt du canevas, bornes et nombre de traits.',
      executer: () => {
        const vivants = hote.strokes.filter((s) => !s.deleted && !s.erase)
        return {
          ...hote.infosDocument(),
          versionApi: VERSION_API,
          nbTraits: vivants.length,
          calques: hote.calques(),
          reperes: hote.reperes(),
          objets: registre().lister().map((o) => o.nom),
          kit: kitLecture(),
          promptCanevas: kitPrompt(),
        }
      },
    },
    {
      nom: 'document.traits', mutante: false,
      entree: {
        t: 'objet',
        champs: {
          cadre: S_CADRE_DOC,
          calqueId: { t: 'nombre', entier: true, min: 0 },
          objet: { t: 'texte', max: 120 },
          max: { t: 'nombre', entier: true, min: 1, max: 5000 },
        },
        requis: [],
      },
      description:
        'Résumés des traits visibles dans le cadre : id, calque, objet, couleur, brosse, boîte en unités de cadre, nombre de points.',
      executer: (e: { cadre?: Cadre; calqueId?: number; objet?: string; max?: number }) => {
        const r = resoudreCadre(e.cadre ?? session.cadre, hote)
        const max = e.max ?? 200
        const filtreObjet = e.objet === undefined ? null : registre().parNom(e.objet)
        if (e.objet !== undefined && filtreObjet === null) throw erreur('inconnu', `objet « ${e.objet} » inconnu`)
        const out: unknown[] = []
        for (const s of hote.strokes) {
          if (s.deleted || s.erase) continue
          if ((s.nd ?? 0) !== r.nd) continue
          if (e.calqueId !== undefined && s.layerId !== e.calqueId) continue
          if (filtreObjet !== null && s.groupId !== filtreObjet.groupId) continue
          const b = boiteDesIds(hote, [s.id], r)
          if (b === null) continue
          // Hors du cadre : on ne le décrit pas (le cadre EST la question).
          if (b.x + b.w < 0 || b.x > 1000 || b.y + b.h < 0 || b.y > r.hUnites) continue
          out.push({
            id: s.id, calqueId: s.layerId, objet: objetDuTrait(s.id),
            couleur: s.color, opacite: s.alpha, taille: s.brush.size,
            boite: b, nbPoints: s.points.length / 3,
          })
          if (out.length >= max) break
        }
        return { traits: out, tronque: out.length >= max }
      },
    },
    {
      nom: 'document.trait', mutante: false,
      entree: {
        t: 'objet',
        champs: { id: { t: 'nombre', entier: true, min: 0 }, cadre: S_CADRE_DOC },
        requis: ['id'],
      },
      description:
        'Un trait, RE-EXPRIMÉ en chemin SVG dans le cadre, avec son profil de pression approché. Le modèle relit dans le langage où il écrit.',
      executer: (e: { id: number; cadre?: Cadre }) => {
        const r = resoudreCadre(e.cadre ?? session.cadre, hote)
        const s = hote.strokes[e.id]
        if (s === undefined || s.deleted) throw erreur('inconnu', `aucun trait ${e.id}`)
        const c = traitVersChemin(hote, e.id, r)
        return {
          id: e.id, calqueId: s.layerId, objet: objetDuTrait(e.id),
          couleur: s.color, opacite: s.alpha, taille: s.brush.size,
          boite: boiteDesIds(hote, [e.id], r),
          d: c.d, pression: c.pression, nbPoints: c.points,
        }
      },
    },
    {
      nom: 'document.selection', mutante: false,
      entree: { t: 'objet', champs: {}, requis: [] },
      description: 'Les ids de la sélection courante de l’utilisateur.',
      executer: () => ({ ids: hote.selection() }),
    },
  ] as Commande<never, unknown>[]
}
```

où `S_CADRE_DOC` est `S_CADRE` importé de `../schema`.

- [ ] **Step 7bis : inscrire les commandes de style et de document**

Dans `src/api/index.ts`, à la suite des inscriptions de la Task 8 et **avant** la boucle des raccourcis :

```ts
  inscrire(commandesStyle(hote, () => metas().kit))
  inscrire(commandesDocument(
    hote, session,
    () => metas().registre,
    () => metas().kit.prompt,
    () => ({ presets: { ...metas().kit.presets }, palette: [...metas().kit.palette] }),
  ))
```

avec les imports `commandesStyle` (`./commandes/style`) et `commandesDocument` (`./commandes/document`). Dans `src/api/commandes/document.ts`, importer `VERSION_API` depuis `./meta` et le type `Preset` depuis `../style`.

- [ ] **Step 8 : `dessin.texte` et la porte de `src/texte.ts`**

Dans `src/texte.ts`, exporter la préparation des polices (juste après `chargerEmbarquees`) :

```ts
/** Les polices EMBARQUÉES, prêtes. Rendue pour la façade (sous-projet 1), qui
 * doit attendre avant de poser du texte — `poserLeBloc` refuse tant qu'elles
 * ne sont pas là, et un refus de la façade doit être une vraie impossibilité,
 * pas une course. Aucun second chemin de chargement. */
export function preparerPolices(): Promise<void> {
  return chargerEmbarquees()
}
```

et, après `annulerTexte` :

```ts
/**
 * POSER UN TEXTE SANS CLAVIER (API interne, sous-projet 1).
 *
 * Elle n'ouvre AUCUN second chemin de glyphes : elle ouvre la composition
 * ordinaire, y écrit le texte, appelle `poserLeBloc()` — le même code que le
 * bouton « Poser » — puis rend les réglages de l'utilisateur tels qu'elle les
 * a trouvés. Un module de texte parallèle aurait sa propre mise en page, son
 * propre crénage et ses propres bugs (leçon n°66).
 *
 * ⚠️ ELLE RESTAURE `etat` DANS UN `finally`. Ces réglages sont ceux du
 * dessinateur, persistés : les laisser modifiés parce qu'un modèle a demandé
 * un texte en corps 90 changerait son outil sous sa main (leçon n°102 : un cas
 * range ce qu'il a sorti).
 */
export function poserTexteApi(o: {
  centre: { x: number; y: number }
  texte: string
  police?: string
  taille?: number
  alignement?: Alignement
  couleur?: string
}): { ok: boolean; raison: string | null } {
  if (composition !== null) return { ok: false, raison: 'une saisie de texte est déjà ouverte' }
  if (hote !== null && hote.gesteActif()) return { ok: false, raison: 'termine le geste avant de poser du texte' }
  if (!policesPretes) return { ok: false, raison: 'les polices ne sont pas encore chargées' }
  if (o.texte.trim() === '') return { ok: false, raison: 'texte vide' }
  const avant: EtatTexte = { ...etat }
  try {
    if (o.police !== undefined) setPoliceTexte(o.police)
    if (o.taille !== undefined) {
      setTailleTexte(Math.max(TEXTE_BORNES.taille.min, Math.min(TEXTE_BORNES.taille.max, o.taille)))
    }
    if (o.alignement !== undefined) setAlignementTexte(o.alignement)
    ouvrirTexte(o.centre)
    if (composition === null) return { ok: false, raison: 'la composition n’a pas pu s’ouvrir' }
    composition.texte = o.texte
    composition.caret = o.texte.length
    if (o.couleur !== undefined) couleurLue = o.couleur
    poserLeBloc()
    // `poserLeBloc` referme la composition en cas de succès et la LAISSE
    // ouverte sur un refus (contrat de l'hôte) : c'est notre verdict.
    if (composition !== null) {
      const pourquoi = ennuis()
      annulerTexte()
      return { ok: false, raison: pourquoi ?? 'aucun contour à poser' }
    }
    return { ok: true, raison: null }
  } finally {
    Object.assign(etat, avant)
    hote?.enregistrer()
    majPanneau()
  }
}
```

Dans `src/api/commandes/dessin.ts`, ajouter la commande :

```ts
    {
      nom: 'dessin.texte', mutante: true,
      entree: SCHEMA_TEXTE,
      description:
        'Pose un texte en contours de glyphes. `x`/`y` sont le centre du bloc, en unités de cadre ; `taille` est le corps, en unités de cadre. Un seul pas d’annulation.',
      executer: (e: {
        cadre?: Cadre; x: number; y: number; texte: string
        police?: string; taille: number; couleur?: string; style?: string
        alignement?: 'gauche' | 'centre' | 'droite' | 'justifie'
        calqueId?: number; objet?: string
      }) => {
        const r = resoudreCadre(e.cadre ?? session.cadre, hote)
        /**
         * ⚠️ LE TEXTE VIT EN REPÈRE DE RACINE (main.ts:21617 : `nd = 0`,
         * jamais `ndNaissance()`). Un cadre profond ne peut donc pas encore
         * recevoir de texte, et on le DIT plutôt que de poser les glyphes à
         * 2³² de leur place. La dette est écrite dans docs/api.md.
         */
        if (r.nd !== 0) {
          // `budget` et non `verrou` : rien n'est verrouillé, c'est une portée
          // que le module de texte n'a pas encore. Le message dit la RÈGLE et
          // la sortie, pas seulement le refus (leçon n°64).
          throw erreur('budget',
            `dessin.texte : texte en racine seulement — le module de texte vit en repère de racine, et ce cadre est dans le nœud ${r.nd}. Utilise dessin.chemins, ou un cadre de racine.`)
        }
        const layerId = calqueVise(e.calqueId)
        const avant = hote.calqueCourant()
        const centre = versMondeApi(r, e.x, e.y)
        const n0 = hote.strokes.length
        hote.rendreCalqueActif(layerId)
        const res = hote.poserTexte({
          centre, texte: e.texte, police: e.police, taille: e.taille * r.u * r.drawZoom,
          alignement: e.alignement, couleur: e.couleur ?? profilDuStyle(kit(), e, hote).couleur,
        })
        hote.rendreCalqueActif(avant)
        if (!res.ok) throw erreur('interne', `texte refusé — ${res.raison ?? 'raison inconnue'}`)
        const ids: number[] = []
        for (let id = n0; id < hote.strokes.length; id++) {
          if (!hote.strokes[id]!.deleted) ids.push(id)
        }
        if (e.objet !== undefined && nommer !== null) nommer(ids, e.objet)
        hote.repeindre()
        return { ids, boite: boiteDesTraits(hote, ids, r), opId: ids[0] ?? -1 }
      },
    },
```

> ⚠️ `taille: e.taille * r.u * r.drawZoom` vaut exactement `e.taille` puisque `u · drawZoom = 1` : la ligne est écrite **avec ses deux facteurs** pour dire que le corps est en unités de cadre et que le module de texte l'attend en px de dessin — les deux se trouvent être la même chose ici, et ce n'est pas un hasard mais l'invariant du cadre « mille ». Ne pas la « simplifier » : elle deviendrait fausse le jour où l'invariant changerait sans que rien ne le dise.

Schéma correspondant dans `src/api/schema.ts` :

```ts
export const SCHEMA_TEXTE: Schema = {
  t: 'objet',
  champs: {
    cadre: S_CADRE,
    calqueId: { t: 'nombre', entier: true, min: 0 },
    objet: { t: 'texte', max: 120 },
    x: { t: 'nombre' }, y: { t: 'nombre' },
    texte: { t: 'texte', max: 2000 },
    police: { t: 'texte', max: 64 },
    taille: { t: 'nombre', min: 6, max: 800 },
    alignement: { t: 'enum', valeurs: ['gauche', 'centre', 'droite', 'justifie'] },
    ...S_PROFIL_STYLE,
  },
  requis: ['x', 'y', 'texte', 'taille'],
}
```

et les portes d'hôte correspondantes :

```ts
  /* ─────────── T6 : texte et lecture ─────────── */
  poserTexte(o: {
    centre: { x: number; y: number }; texte: string; police?: string; taille: number
    alignement?: 'gauche' | 'centre' | 'droite' | 'justifie'; couleur?: string
  }): { ok: boolean; raison: string | null }
  rendreCalqueActif(id: number): void
  selection(): number[]
  infosDocument(): { nom: string; build: string; bornes: { x0: number; y0: number; x1: number; y1: number } | null }
```

implémentées dans `src/main.ts` :

```ts
  poserTexte: (o) => poserTexteApi(o),
  rendreCalqueActif: (id) => stack.setActive(id),
  selection: () => [...selected].filter((s) => !s.deleted).map((s) => s.id),
  infosDocument: () => ({
    nom: nomDocumentCourant(), build: __ENCRE_BUILD__, bornes: bboxEncreVisible(),
  }),
```

⚠️ `nomDocumentCourant()` : vérifier le nom réel par `grep -n "nom du document\|documentCourant\|nomDocument" src/main.ts src/galerie.ts`. Si aucune fonction ne rend le nom du document courant, rendre `''` et l'écrire tel quel — un champ vide vaut mieux qu'un nom inventé.

Enfin, la façade doit ATTENDRE les polices avant son premier `dessin.texte` : dans `src/api/index.ts`, au moment de l'inscription, ajouter

```ts
  // Le chargement des polices est lancé au premier appel de `dessin.texte` et
  // pas au démarrage : personne ne doit payer 176 ko de fontes pour une
  // façade dont il n'utilisera jamais le texte.
  let policesDemandees = false
  const assurerPolices = async (): Promise<void> => {
    if (policesDemandees) return
    policesDemandees = true
    await hote.preparerPolices()
  }
```

et, dans `appeler`, avant `file.soumettre` :

```ts
      if (nom === 'dessin.texte') await assurerPolices()
```

avec `preparerPolices(): Promise<void>` sur `ApiHote`, implémentée par `preparerPolices` de `src/texte.ts`.

- [ ] **Step 9 : exporter `simplifier` (`src/quickshape.ts:98`)**

Remplacer `function simplifier(` par `export function simplifier(`, et compléter son doc-comment :

```ts
/**
 * …
 * EXPORTÉE depuis le sous-projet 1 : `document.trait` re-exprime un trait en
 * chemin SVG et doit le simplifier avec EXACTEMENT ce simplificateur-ci. Une
 * copie divergerait (leçon n°96 : les jumeaux se déplacent, jamais ne se
 * recopient), et l'aller-retour cesserait d'être mesurable.
 */
```

- [ ] **Step 10 : relancer les bancs**

```bash
npm run banc:api
npm run banc:pannes
npm run banc:texte
npm run banc:persistance-profonde
```

Attendu : `banc:api` vert (bancs 5 et 8 au vert, contre-preuves tombées) ; les trois bancs de persistance et de texte **inchangés et verts** — la preuve que les trois clés de méta neuves sont purement additives.

- [ ] **Step 11 : `npm run build`**

```bash
npm run build 2>&1 | grep -E "error|dist/assets/.*\.js"
```

- [ ] **Step 12 : auto-checklist des 6 classes**

1. **Unités (n°50)** — `document.trait` fait DEUX conversions nommées (px de dessin → monde par `drawZoom` du TRAIT, monde → unités de cadre par `u` du CADRE) ; le refus quand `s.nd !== r.nd` est exactement la règle « deux nombres de nœuds différents ne se comparent pas ». Le corps du texte est en unités de cadre, et la ligne de conversion porte ses deux facteurs.
2. **État transitoire (n°49)** — `poserTexteApi` restaure `etat` dans un `finally` : tous les chemins de sortie, exception comprise. `policesDemandees` est un verrou d'une seule direction, sans sortie à honorer.
3. **TDZ (n°11)** — `poserTexteApi` est appelée depuis l'hôte construit en 22957 ; `metasApi` et `jetonDocument` sont des `const`/`let` de module déclarés près de `regionApi`, bien avant `appliquerBase`.
4. **Boucle de travail de fond (n°33/50)** — l'écriture d'une méta programme un flush débouncé ; un flush n'écrit pas de méta. Après convergence + 1 `style.definir`, la file d'écriture retombe à vide.
5. **Fondu et geste (n°47/41)** — les traits de texte APPARAISSENT (chemin normal) ; `poserTexteApi` refuse pendant un geste.
6. **Vérité document vs état de rendu (n°48/43)** — `document.traits` et `document.trait` lisent `strokes[]` ; le banc 8 prouve la persistance par un ALLER-RETOUR DISQUE avec les DEUX valeurs exercées (défini puis oublié), pas par l'état de la session (leçon n°80).

- [ ] **Step 13 : garde `hot-path-guard`, EN BLOQUANT**

> Relis UNIQUEMENT le diff non committé (`git diff -- src/`). Contexte : sixième tranche de l'API interne — trois clés de méta neuves dans `src/persist.ts` gérées par une table dérivée `CLES_META_API` (au lieu de trois copies du motif valeur+drapeau des guides), un `poserTexteApi` dans `src/texte.ts` qui ouvre la composition ordinaire et restaure les réglages, et `document.trait` qui re-exprime un trait en chemin SVG. Vérifie spécifiquement : (a) que les six endroits du motif de persistance sont TOUS couverts par la table (lot, reprise, remise à zéro d'`init`, lecture d'`init`, `rienAEcrire`, flush) — cite chacun ; (b) qu'un document écrit AVANT ce diff se relit à l'identique (les trois clés absentes) et que rien ne bump une version d'enregistrement ; (c) que `poserTexteApi` restaure `etat` sur TOUS les chemins, y compris quand `poserLeBloc` refuse et quand `ouvrirTexte` ne s'ouvre pas ; (d) que `document.trait` ne compare jamais deux nombres de nœuds différents ; (e) que `simplifier` exporté n'est pas recopié dans `src/api/` ; (f) qu'aucune de ces commandes ne touche le chemin pointeur→pixel. Réponds par une liste fichier:ligne argumentée, ou « RAS ».

- [ ] **Step 14 : commit**

```bash
git add src/api src/persist.ts src/texte.ts src/quickshape.ts src/main.ts bancs/banc-api.mjs
git commit -m "$(cat <<'EOM'
API interne T6 — kit de style et prompt du canevas persistés avec le document, texte posé par le chemin ordinaire, et lecture d'un trait EN CHEMIN SVG

Trois clés de méta neuves (`objets`, `style`, `promptCanevas`) gérées par une
TABLE dérivée `CLES_META_API` et non par trois copies du motif valeur+drapeau
— dix-huit endroits à tenir d'accord devenaient six boucles (n°79), et la
relecture suit l'écriture par construction (n°80). Clés purement additives :
un document écrit avant ce diff se relit à l'identique.

`document.trait` rend le trait dans le LANGAGE OÙ LE MODÈLE ÉCRIT, simplifié
par le simplificateur de `quickshape.ts` — déplacé, jamais recopié (n°96) —
à 0,25 unité, la moitié de la tolérance d'aller-retour promise.

Auto-checklist (protocole §2) : unités — deux conversions nommées, refus
explicite quand les nœuds diffèrent · `poserTexteApi` restaure les réglages
dans un `finally` · TDZ RAS · aucune boucle d'écriture · texte par le chemin
normal, refusé pendant un geste · persistance prouvée par un aller-retour
DISQUE avec les deux valeurs exercées.

Bancs : `npm run banc:api` vert (bancs 5 et 8) ; `banc:pannes`,
`banc:texte` et `banc:persistance-profonde` inchangés et verts.
Garde `hot-path-guard` : RAS.

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01Ds85RCdcSpgcrgAW9AvUJF
EOM
)"
```

---

## Task 10 : rythme vivant, instrument de mesure, fichiers, documentation

**Files:**
- Modify: `src/api/file.ts` (compteurs du vif), `src/api/commandes/dessin.ts` (branche `vivant`), `src/api/index.ts` (`perf.mesurer` hors file), `src/api/hote.ts`, `src/api/schema.ts`
- Create: `src/api/commandes/fichiers.ts`
- Modify: `src/main.ts` (les quatre portes du ruban vif, `exporterEncre`/`importerEncre`)
- Create: `docs/api.md`
- Modify: `bancs/banc-api.mjs` (bancs 9 et 10 de la spec §9)

**Interfaces:**
- Consumes: `livePoints`, `drawing`, `liveBrush`, `liveAlpha`, `liveColor`, `liveIsErase`, `liveLocked`, `livePressureOn`, `liveType`, `liveDirty` (`src/main.ts:5645-5700`), `endStroke()` (17123), `cancelStroke()` (6405), `camera.noeudVersEcran(wx, wy, nd)` (`src/camera.ts:760`), `exporterEncre(telecharger)` (`src/main.ts:20473`), `importerEncre(source)` (20527), `Chrono` (Task 4).
- Produces: `EtatFile` gagne `vifPoints` et `vifTraits` ; `ApiHote` gagne `vifDebut`, `vifPoint`, `vifFin`, `vifAnnuler`, `dessinEnCours`, `noeudCourant`, `mondeVersEcran`, `exporterDocument`, `importerDocument`.

---

- [ ] **Step 1 : écrire les bancs 9 et 10 qui échouent**

Dans le premier `jouer` de `bancs/banc-api.mjs`, après les cas T6 :

```js
    /* ────────── T7 — rythme vivant, mesure, fichiers (bancs 9 et 10) ────── */

    /** BANC 9 — LE RYTHME VIVANT : 2 000 unités à 1 500 u/s ≈ 1,33 s. */
    await appeler(page, 'session.rythme', { rythme: 'vivant', vitesse: 1500 })
    const vifAvant = await page.evaluate(() => window.encre.etat().file)
    const t0Vif = Date.now()
    const vif = await appeler(page, 'dessin.chemins', {
      // Cadre de VUE : le rythme vivant exige que le cadre soit à l'écran, et
      // qu'il soit dans le nœud de la caméra — sinon il n'y a rien à regarder.
      cadre: { type: 'vue' },
      chemins: [{ d: 'M 20 500 L 1020 500', brosse: 'pen', taille: 6, couleur: '#8a2be2' }],
    })
    const dureeVif = Date.now() - t0Vif
    const vifApres = await page.evaluate(() => window.encre.etat().file)
    j.cas('banc 9 · un chemin de ~1 000 unités posé au rythme vivant prend ≈ 0,67 s',
      '670 ms ± 20 % (soit 536-804 ms)', `${dureeVif} ms`,
      vif.ok === true && dureeVif >= 536 && dureeVif <= 804)
    j.cas('banc 9 · le RUBAN PROVISOIRE est bien passé par là (le même pipeline que la main)',
      'vifPoints ≥ 20 · vifTraits +1',
      `vifPoints ${vifApres.vifPoints - vifAvant.vifPoints} · vifTraits ${vifApres.vifTraits - vifAvant.vifTraits}`,
      vifApres.vifPoints - vifAvant.vifPoints >= 20 && vifApres.vifTraits - vifAvant.vifTraits === 1)
    j.cas('contre-preuve · « le vivant est instantané » doit TOMBER',
      'durée < 100 ms', `${dureeVif} ms`, dureeVif < 100, { contrePreuve: true })

    /** LE VIVANT REFUSE quand le cadre n'est pas dans le nœud de la caméra. */
    const vifProfond = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'repere', id: rep.sortie.id },
      chemins: [{ d: 'M 100 200 L 900 200', brosse: 'pen', taille: 6, couleur: '#8a2be2' }],
    })
    j.cas('le rythme vivant retombe sur « instant » quand le cadre n’est pas à l’écran, et le DIT',
      'ok true · rythme "instant" · raison non nulle',
      `ok ${vifProfond.ok} · rythme ${vifProfond.sortie?.rythme} · ${vifProfond.sortie?.raison}`,
      vifProfond.ok === true && vifProfond.sortie.rythme === 'instant' &&
        typeof vifProfond.sortie.raison === 'string')
    await appeler(page, 'session.rythme', { rythme: 'instant' })

    /** BANC 10 — perf.mesurer contre un ORACLE INDÉPENDANT (un rAF compté). */
    const oracle = await page.evaluate(async () => {
      let n = 0
      const t0 = performance.now()
      await new Promise((r) => {
        const tic = () => {
          n++
          if (performance.now() - t0 >= 1000) r()
          else requestAnimationFrame(tic)
        }
        requestAnimationFrame(tic)
      })
      return { frames: n, ms: performance.now() - t0 }
    })
    const mesure = await appeler(page, 'perf.mesurer', { dureeMs: 1000 })
    j.cas('banc 10 · perf.mesurer compte les mêmes frames qu’un rAF indépendant',
      `${oracle.frames} frames ± 15 %`,
      `perf ${mesure.sortie?.frames} · oracle ${oracle.frames} · fps ${mesure.sortie?.fps}`,
      mesure.ok === true && Math.abs(mesure.sortie.frames - oracle.frames) <= Math.max(3, oracle.frames * 0.15))
    j.cas('banc 10 · perf.mesurer rend aussi la pire frame et les frames sautées',
      'frameMaxMs > 0 · framesSautees ≥ 0',
      `frameMaxMs ${mesure.sortie?.frameMaxMs} · framesSautees ${mesure.sortie?.framesSautees}`,
      mesure.ok === true && mesure.sortie.frameMaxMs > 0 && mesure.sortie.framesSautees >= 0)
    j.cas('contre-preuve · « perf.mesurer répond n’importe quoi » doit TOMBER',
      'écart > 50 % avec l’oracle',
      `|${mesure.sortie?.frames} − ${oracle.frames}|`,
      Math.abs(mesure.sortie.frames - oracle.frames) > oracle.frames * 0.5, { contrePreuve: true })

    /** BANC 10 — LES CALQUES et LES ERREURS TYPÉES. */
    const cr = await appeler(page, 'calques.creer', { nom: 'essai-api' })
    const lst = await appeler(page, 'calques.lister')
    j.cas('calques.creer puis calques.lister : le calque est là, sous son nom',
      '« essai-api » présent',
      `${lst.sortie?.calques?.map((c) => c.nom).join(' | ')}`,
      cr.ok === true && lst.sortie.calques.some((c) => c.nom === 'essai-api'))
    await appeler(page, 'calques.modifier', { id: cr.sortie.id, opacite: 0.4, fusion: 'multiply' })
    const lst2 = await appeler(page, 'calques.lister')
    const c2 = lst2.sortie.calques.find((c) => c.id === cr.sortie.id)
    j.cas('calques.modifier écrit l’opacité et le mode de fusion',
      'opacite 0,4 · fusion multiply', `opacite ${c2?.opacite} · fusion ${c2?.fusion}`,
      c2?.opacite === 0.4 && c2?.fusion === 'multiply')
    const supprInconnu = await appeler(page, 'calques.supprimer', { id: 9999 })
    j.cas('les cinq codes d’erreur sont TYPÉS (ici « verrou » sur un calque inconnu)',
      'code parmi inconnu/verrou', `code ${supprInconnu.erreur?.code}`,
      supprInconnu.ok === false && ['inconnu', 'verrou'].includes(supprInconnu.erreur.code))
    await appeler(page, 'calques.supprimer', { id: cr.sortie.id })

    /** BANC 10 — LE BADGE : « Couper » vide la file ET rejette le brouillon. */
    await appeler(page, 'brouillon.ouvrir', {})
    const badgeLot = await page.evaluate(() => ({
      hidden: document.getElementById('pilotage').hidden,
      texte: document.getElementById('pilotage-texte').textContent,
    }))
    j.cas('le badge annonce un LOT ouvert, même file vide',
      'visible · texte contenant "lot ouvert"',
      `hidden ${badgeLot.hidden} · « ${badgeLot.texte} »`,
      badgeLot.hidden === false && badgeLot.texte.includes('lot ouvert'))
    await page.evaluate(() => document.getElementById('pilotage-couper').click())
    await frame(page, 4)
    const apresCouper = await page.evaluate(() => ({
      hidden: document.getElementById('pilotage').hidden,
      lot: window.encre.etat().lotOuvert,
      calques: window.__encre.stack.layers().length,
    }))
    j.cas('« Couper » vide la file, rejette le brouillon et efface le badge',
      'hidden true · lot null',
      `hidden ${apresCouper.hidden} · lot ${apresCouper.lot} · calques ${apresCouper.calques}`,
      apresCouper.hidden === true && apresCouper.lot === null)

    /** BANC 10 — LES FICHIERS. */
    const exp = await appeler(page, 'fichiers.exporter', { format: 'encre' })
    j.cas('fichiers.exporter « encre » rend un nom, des octets et un compte de traits',
      'octets > 0 · traits > 0',
      `ok ${exp.ok} · ${exp.ok ? `${exp.sortie.nom} · ${exp.sortie.octets} o · ${exp.sortie.traits} traits` : exp.erreur.message}`,
      exp.ok === true && exp.sortie.octets > 0 && exp.sortie.traits > 0)

    /** LA TAILLE DU BUNDLE ne se mesure pas depuis la page. */
    j.nonJoue('taille du bundle principal (+30 ko gzip max)',
      'à mesurer hors navigateur : `npm run build`, comparer la colonne `gzip` du plus gros chunk à la référence notée au commit de la Task 1')
```

- [ ] **Step 2 : lancer et constater l'échec**

```bash
npm run banc:api
```

Attendu : le cas du rythme vivant tombe (durée quasi nulle, `vifPoints` absent), `perf.mesurer` et `fichiers.exporter` rendent `code inconnu`, et le banc sort en **3** à cause du cas non joué. Code de sortie attendu à la fin de la tâche : **3** (zéro rouge, un cas non joué déclaré) — c'est le verdict correct, et il ne doit pas être « réparé » en supprimant le cas non joué.

- [ ] **Step 3 : les quatre portes du ruban vif dans `src/main.ts`**

⚠️ **Vérification préalable OBLIGATOIRE, avant d'écrire une ligne.** `endStroke()` appelle `finTrace()`, `finStabTrace()`, `finPrediction()` et `assistFin()`. Lire les quatre et déterminer si chacune est sûre quand son `debut…` n'a jamais été appelé :

```bash
grep -n "function finTrace\|function finStabTrace\|function finPrediction\|function assistFin" src/main.ts
grep -n "function debutTrace\|function debutStabTrace\|function debutPrediction\|function assistDebut\|function assistArmer" src/main.ts
```

Si l'une d'elles suppose un `debut` (accès non gardé à un état de suivi), appeler son `debut…` dans `vifDebut` avec les mêmes arguments que le fait le `pointerdown` — **jamais** contourner `endStroke` par un second chemin de fin de trait.

Puis, dans l'objet passé à `creerApi` :

```ts
  /**
   * LE RUBAN VIF, PILOTÉ (rythme `vivant`).
   *
   * ⚠️ C'EST LE MÊME PIPELINE QUE LA MAIN, et c'est tout l'intérêt : on écrit
   * dans `livePoints`, le bloc par frame reconstruit `liveMesh`, et `endStroke`
   * finalise. AUCUN second chemin de rendu, aucune seconde fin de trait — un
   * ruban parallèle aurait sa propre latence, son propre fondu et ses propres
   * bugs, et il divergerait à la première tranche de sensation.
   *
   * `vifDebut` REFUSE si un geste réel est en cours : la main a toujours la
   * priorité, et la file s'en remet à `gesteEnCours()` pour tout le reste.
   * Réciproquement, pendant un trait vif `gestureActive()` répond vrai, donc
   * les filets de pointeur concurrent de `main.ts` refusent une seconde
   * pointe — c'est le comportement voulu, et le badge « Pilotage » avec son
   * bouton « Couper » en est la sortie (règle UX de Reda).
   */
  vifDebut: (o) => {
    if (gestureActive()) return false
    const refus = refusDeCalqueApi(o.layerId)
    if (refus !== null) return false
    stack.setActive(o.layerId)
    livePoints = [[o.x, o.y, o.p]]
    liveType = 'pen'
    liveColor = o.couleur
    liveAlpha = o.alpha
    liveBrush = o.brosse
    liveIsErase = false
    liveLocked = false
    livePressureOn = false
    cumulPressionActif = false
    drawing = true
    liveDirty = true
    return true
  },
  vifPoint: (x, y, p) => {
    // Le trait a pu être annulé sous nos pieds (Échap, `window.blur`, une
    // pointe réelle qui a pris la main) : on ne réécrit pas dans un ruban qui
    // n'existe plus. Le pilote de la file en fait une commande `annule`.
    if (!drawing) return false
    livePoints.push([x, y, p])
    liveDirty = true
    return true
  },
  vifFin: () => {
    if (!drawing) return false
    // LA FIN ORDINAIRE, celle du relâché de la main. Rien d'autre.
    endStroke()
    return true
  },
  vifAnnuler: () => {
    if (drawing) cancelStroke()
  },
  dessinEnCours: () => drawing,
  noeudCourant: () => camera.node,
  mondeVersEcran: (wx, wy, nd) =>
    camera.noeudVersEcran(wx, wy, nd) ? { x: camera.ecrX, y: camera.ecrY } : null,
  exporterDocument: (format, cadre) => exporterDocumentApi(format, cadre),
  importerDocument: (octets) => importerEncre(octets),
```

où `refusDeCalqueApi` est la fonction déjà écrite en Task 5 pour `refusDeCalque` (l'extraire en déclaration de fonction nommée si elle est encore une lambda inline, pour que `vifDebut` l'appelle), et `exporterDocumentApi` est ajoutée près de `exporterEncre` :

```ts
/**
 * EXPORT PAR LA FAÇADE (sous-projet 1). Deux familles seulement, et le refus
 * des autres est NOMMÉ :
 *  · `encre` — le format natif, par `exporterEncre`, qui rend déjà nom,
 *    octets et compte de traits ;
 *  · `png` / `jpeg` — l'image d'un cadre, rendue en base64 par la façade.
 *
 * SVG et PDF ne sont PAS ici, et c'est écrit plutôt que tu : leurs
 * planificateurs prennent un `ExportCadre` et non un rectangle monde, et leur
 * apprendre le cadre `'api'` est une tranche à part entière (deux
 * planificateurs vectoriels, leurs refus, leurs avertissements). Un refus
 * nommé vaut mieux qu'un export qui cadrerait autre chose que ce qui a été
 * demandé.
 */
async function exporterDocumentApi(
  format: 'encre',
  _cadre: null,
): Promise<{ nom: string | null; octets: number; traits: number; refus: string | null }> {
  const r = await exporterEncre(true)
  return { nom: r.nom, octets: r.octets, traits: r.traits, refus: r.refus }
}
```

- [ ] **Step 4 : la branche `vivant` dans `src/api/commandes/dessin.ts`**

Dans `demarrer` de `dessin.chemins`, remplacer le corps par :

```ts
      demarrer: (e: EntreeChemins) => {
        const r = resoudreCadre(e.cadre ?? session.cadre, hote)
        if (r.nd !== 0) hote.materialiserNoeud(r.nd)
        const layerId = calqueVise(e.calqueId)
        const ids: number[] = []
        /**
         * LE RYTHME VIVANT NE S'APPLIQUE QUE SI LE CADRE EST DEVANT NOUS.
         *
         * Deux conditions, et chacune est une impossibilité, pas une frilosité :
         *  · le cadre doit être dans le nœud de la CAMÉRA — `endStroke` convertit
         *    l'écran vers `ndNaissance()`, qui rend `camera.node` ; poser un
         *    ruban d'un autre nœud écrirait l'encre à 2³² de sa place (n°50) ;
         *  · le cadre doit être visible — le rythme vivant existe pour être
         *    REGARDÉ, et l'appliquer hors écran ne fait qu'attendre.
         * Sinon on retombe sur `instant` et on le DIT dans la sortie (règle UX
         * de Reda : un comportement dégradé s'annonce, il ne se devine pas).
         */
        const vivant = session.rythme === 'vivant' && r.nd === hote.noeudCourant()
        const raisonInstant = session.rythme !== 'vivant'
          ? null
          : r.nd !== hote.noeudCourant()
            ? `le cadre est dans le nœud ${r.nd}, la caméra dans le nœud ${hote.noeudCourant()} — pose instantanée`
            : null
        if (!vivant) {
          let i = 0
          return {
            pas(finMs: number): boolean {
              while (i < e.chemins.length) {
                ids.push(poser(e.chemins[i]!))
                i++
                if (performance.now() >= finMs) return i >= e.chemins.length
              }
              return true
            },
            sortie: () => finir('instant', raisonInstant),
          }
        }
        return pilotageVivant(e, r, layerId, ids, finir)

        function poser(c: EntreeChemins['chemins'][number]): number {
          const profil = profilDuStyle(kit(), c, hote)
          const ech = echantillonnerChemin(c.d, { taille: profil.brosse.size, pression: c.pression ?? 0.5 })
          const t = triadePourAddStroke(r, ech.points)
          const id = hote.poserTrait({
            points: t.points, ox: t.ox, oy: t.oy, drawZoom: t.drawZoom,
            brosse: profil.brosse, couleur: profil.couleur, alpha: profil.alpha, layerId, nd: t.nd,
          })
          noterAjout(id)
          return id
        }

        function finir(rythme: 'instant' | 'vivant', raison: string | null): unknown {
          if (e.objet !== undefined && nommer !== null) nommer(ids, e.objet)
          hote.repeindre()
          return { ids, boite: boiteDesTraits(hote, ids, r), rythme, raison, opId: ids[0] ?? -1 }
        }
      },
```

et ajouter, dans le même fichier, le pilote vivant :

```ts
/**
 * LE PILOTE DU RYTHME VIVANT.
 *
 * Il avance le long du chemin DÉJÀ ÉCHANTILLONNÉ, à `vitesse` unités de cadre
 * par seconde, et pousse chaque position atteinte dans le ruban provisoire —
 * le même que la main. Quand il arrive au bout, il appelle la fin de trait
 * ordinaire. Le trait qui en sort n'est pas « comme » un trait de la main :
 * c'en est un.
 *
 * ⚠️ Il travaille en px ÉCRAN, parce que c'est l'unité de `livePoints`. La
 * conversion passe par `versMonde` puis `mondeVersEcran`, dans le nœud du
 * cadre — qui est celui de la caméra, la branche appelante l'a vérifié.
 *
 * ⚠️ Il RENDS LA MAIN À CHAQUE FRAME sans consommer le budget : le vif est
 * une attente, pas un travail. Une commande vivante ne peut donc pas faire
 * dépasser les 3 ms — elle pousse au plus quelques points par frame.
 */
function pilotageVivant(
  e: EntreeChemins,
  r: ReturnType<typeof resoudreCadre>,
  layerId: number,
  ids: number[],
  finir: (rythme: 'instant' | 'vivant', raison: string | null) => unknown,
): { pas(finMs: number): boolean; sortie(): unknown } {
  let iChemin = 0
  let ech: ReturnType<typeof echantillonnerChemin> | null = null
  let iPoint = 0
  let commence = false
  let dernierT = 0
  let reste = 0
  return {
    pas(): boolean {
      const now = performance.now()
      while (iChemin < e.chemins.length) {
        const c = e.chemins[iChemin]!
        const profil = profilDuStyle(kit(), c, hote)
        if (ech === null) {
          ech = echantillonnerChemin(c.d, { taille: profil.brosse.size, pression: c.pression ?? 0.5 })
          iPoint = 0
          commence = false
          reste = 0
          dernierT = now
        }
        const ecran = (i: number): { x: number; y: number } | null => {
          const p = ech!.points[i]!
          const m = versMonde(r, p[0]!, p[1]!)
          return hote.mondeVersEcran(m.x, m.y, r.nd)
        }
        if (!commence) {
          const s = ecran(0)
          if (s === null) throw erreur('interne', 'le premier point du chemin ne se projette pas à l’écran')
          if (!hote.vifDebut({
            x: s.x, y: s.y, p: ech.points[0]![2]!,
            brosse: profil.brosse, couleur: profil.couleur, alpha: profil.alpha, layerId,
          })) {
            throw erreur('verrou', 'un geste réel est en cours — le rythme vivant attend la main')
          }
          commence = true
          iPoint = 1
          dernierT = now
          return false
        }
        if (!hote.dessinEnCours()) throw erreur('annule', 'le trait vif a été interrompu (Échap, perte de focus, ou seconde pointe)')
        // Distance à parcourir depuis la dernière frame, en unités de cadre.
        reste += ((now - dernierT) / 1000) * session.vitesse
        dernierT = now
        while (iPoint < ech.points.length) {
          const a = ech.points[iPoint - 1]!
          const b = ech.points[iPoint]!
          const d = Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!)
          if (d > reste) break
          reste -= d
          const s = ecran(iPoint)
          if (s !== null && hote.vifPoint(s.x, s.y, b[2]!)) compteurs.point()
          iPoint++
        }
        if (iPoint < ech.points.length) return false // on reprend à la frame suivante
        const avant = hote.strokes.length
        if (!hote.vifFin()) throw erreur('annule', 'la fin du trait vif a été refusée')
        compteurs.trait()
        for (let id = avant; id < hote.strokes.length; id++) {
          if (!hote.strokes[id]!.deleted) {
            ids.push(id)
            noterAjout(id)
          }
        }
        ech = null
        iChemin++
      }
      return true
    },
    sortie: () => finir('vivant', null),
  }
}
```

⚠️ `pilotageVivant` a besoin de `hote`, `session`, `kit`, `noterAjout` : l'écrire **à l'intérieur** de `commandesDessin`, sous forme de déclaration de fonction, pour qu'elle les capture par fermeture — pas au niveau du module.

Et, dans `src/api/file.ts`, lever le drapeau `vif` autour du drainage d'une commande vivante et compter :

```ts
  /** Points poussés dans le ruban provisoire, et traits vifs terminés. Ce sont
   * eux qui prouvent au banc que le rythme vivant a bien emprunté le pipeline
   * de la main, et pas un chemin parallèle (leçon n°104 : une règle non
   * comptée par l'instrument est une intention). */
  vifPoints = 0
  vifTraits = 0
```

exposés dans `EtatFile`, et incrémentés par l'hôte via deux rappels que `creerApi` branche :

```ts
  const compteurs = { point: () => file.vifPoints++, trait: () => file.vifTraits++ }
```

⚠️ Les Tasks 2 et 5 passaient deux fonctions vides à `commandesDessin` à cette place : les remplacer ici par `compteurs`, déclaré **avant** les inscriptions. Enfin, `FileCommandes.drainer` doit lever `this.vif` pendant la commande vivante : la commande le déclare par un champ `vivante: true` sur l'objet rendu par `demarrer`, et `drainer` fait `this.vif = travail.vivante === true` avant `pas()` et `this.vif = false` après.

- [ ] **Step 5 : `perf.mesurer`, HORS de la file**

Dans `src/api/index.ts`, avant `file.soumettre` dans `appeler` :

```ts
      /**
       * `perf.mesurer` NE PASSE PAS PAR LA FILE, et c'est délibéré : la file
       * est un FIFO, donc y mettre une mesure de fenêtre la ferait attendre
       * derrière le travail qu'elle est censée mesurer, puis mesurer le
       * silence qui suit. Ici elle observe le chrono pendant que le reste
       * draine — c'est ce qui en fait un instrument et pas un chronomètre de
       * salle d'attente.
       */
      if (nom === 'perf.mesurer') {
        const e = v.valeur as { dureeMs: number }
        const avant = file.etat()
        const t0 = performance.now()
        await new Promise<void>((r) => setTimeout(r, e.dureeMs))
        const t1 = performance.now()
        const f = chrono.fenetre(t0, t1)
        const apres = file.etat()
        return {
          ok: true,
          sortie: {
            frames: f.frames,
            fps: +((f.frames * 1000) / Math.max(1, t1 - t0)).toFixed(1),
            frameMaxMs: f.frameMaxMs,
            framesSautees: apres.framesSautees - avant.framesSautees,
            commandesDrainees: apres.drainees - avant.drainees,
            dureeMs: +(t1 - t0).toFixed(1),
          },
        }
      }
```

avec le schéma :

```ts
  'perf.mesurer': {
    entree: { t: 'objet', champs: { dureeMs: { t: 'nombre', entier: true, min: 100, max: 30000 } }, requis: ['dureeMs'] },
    description:
      'Mesure une fenêtre : frames, fps, pire frame en ms, frames sautées par la file, commandes drainées. Elle observe pendant que le reste travaille.',
    mutante: false,
  },
```

et une commande inscrite dans la table **uniquement pour que `api.schemas` et `api.aide` la connaissent** — son `executer` jette `erreur('interne', 'perf.mesurer est traitée hors file')`, chemin inatteignable, écrit pour ne pas mentir sur la table.

- [ ] **Step 6 : `src/api/commandes/fichiers.ts`**

```ts
import { erreur, type Cadre, type Commande } from '../schema'
import { resoudreCadre } from '../cadre'
import type { ApiHote } from '../hote'
import type { Session } from './session'

export function commandesFichiers(hote: ApiHote, session: Session): Commande<never, unknown>[] {
  return [
    {
      nom: 'fichiers.exporter', mutante: false,
      entree: {
        t: 'objet',
        champs: {
          format: { t: 'enum', valeurs: ['encre', 'png', 'jpeg'] },
          cadre: S_CADRE_FIC,
          largeurPx: { t: 'nombre', entier: true, min: 32, max: 2048 },
          fond: { t: 'booleen' },
        },
        requis: ['format'],
      },
      description:
        'Écrit le document. « encre » télécharge le format natif et rend son poids ; « png »/« jpeg » rendent l’image du cadre en base64. SVG et PDF ne passent pas encore par la façade.',
      executer: (e: { format: 'encre' | 'png' | 'jpeg'; cadre?: Cadre; largeurPx?: number; fond?: boolean }) => {
        if (hote.gesteEnCours()) throw erreur('verrou', 'Termine le geste avant d’exporter')
        if (e.format === 'encre') {
          // ASYNCHRONE côté moteur : la façade rend la PROMESSE, et la file
          // la résout pour l'appelant. Rendre un poids avant l'écriture serait
          // un chiffre non mesuré (leçon n°78).
          return hote.exporterDocument('encre', null)
        }
        const r = resoudreCadre(e.cadre ?? session.cadre, hote)
        const largeurPx = e.largeurPx ?? 1000
        const canvas = hote.capturerCadre({
          rect: { x0: r.xm, y0: r.ym, x1: r.xm + r.wm, y1: r.ym + r.hm },
          nd: r.nd, angle: r.a, largeurPx, fond: e.fond ?? true, format: e.format,
        })
        if (canvas === null) throw erreur('interne', 'la capture a été refusée par l’exporteur')
        const image = canvas.toDataURL(e.format === 'png' ? 'image/png' : 'image/jpeg', 0.92)
        // Les octets RÉELS de l'image, dérivés de la longueur base64 — pas une
        // estimation : 4 caractères pour 3 octets, moins le remplissage.
        const b64 = image.slice(image.indexOf(',') + 1)
        const octets = Math.floor((b64.length * 3) / 4) - (b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0)
        return { format: e.format, image, octets, largeur: canvas.width, hauteur: canvas.height }
      },
    },
    {
      nom: 'fichiers.importer', mutante: true,
      entree: { t: 'objet', champs: { encre: { t: 'texte', max: 80_000_000 } }, requis: ['encre'] },
      description: 'Importe un document .encre donné en base64. REMPLACE le document courant, historique compris.',
      executer: (e: { encre: string }) => {
        if (hote.gesteEnCours()) throw erreur('verrou', 'Termine le geste avant d’importer')
        const brut = atob(e.encre)
        const octets = new Uint8Array(brut.length)
        for (let i = 0; i < brut.length; i++) octets[i] = brut.charCodeAt(i)
        return hote.importerDocument(octets)
      },
    },
  ] as Commande<never, unknown>[]
}
```

où `S_CADRE_FIC` est `S_CADRE` importé de `../schema` — le même schéma de cadre partout, jamais une seconde définition (les quatre alias `S_CADRE_REF`, `S_CADRE_OBJ`, `S_CADRE_DOC`, `S_CADRE_FIC` existent seulement pour que chaque fichier de commandes nomme son import et qu'un `grep S_CADRE` les trouve tous).

> **Écart NOMMÉ avec la spec §4.** `fichiers.exporter` de la spec liste `{ format, cadre, taille?, fond? }` → `{ octets, nom }` pour tous les formats. SVG et PDF sont **hors de cette tranche** : leurs planificateurs (`planSvg`, `planPdf`, `src/main.ts:21889` et `21835`) prennent un `ExportCadre` et non un rectangle monde, et leur apprendre le cadre `'api'` demande de traverser deux planificateurs vectoriels, leurs refus et leurs avertissements — une tranche à part. Le refus est nommé par le schéma fermé (`format` n'accepte que trois valeurs) et écrit dans `docs/api.md`.

⚠️ La file doit savoir résoudre une commande qui rend une **Promesse** (`fichiers.exporter` format `encre`, `fichiers.importer`) : dans `FileCommandes.drainer`, après `const sortie = e.commande.executer!(…)`, remplacer `e.resoudre(sortie)` par :

```ts
          // Une commande peut rendre une PROMESSE (export/import, qui passent
          // par IndexedDB) : on la chaîne au lieu de la rendre telle quelle,
          // sinon l'appelant recevrait un objet `Promise` en JSON.
          if (sortie instanceof Promise) sortie.then(e.resoudre, (err: unknown) => e.rejeter(estApiErreur(err) ? err : erreur('interne', String(err))))
          else e.resoudre(sortie)
```

et faire le même traitement dans la branche `demarrer`.

- [ ] **Step 6bis : inscrire les commandes de fichiers et de perf**

Dans `src/api/index.ts`, à la suite des inscriptions de la Task 9 et **avant** la boucle des raccourcis :

```ts
  inscrire(commandesFichiers(hote, session))
  inscrire(commandesPerf())
```

où `src/api/commandes/perf.ts` ne contient QUE la déclaration de table, pour que `api.schemas` et `api.aide` connaissent la commande — son exécution est interceptée dans `appeler` :

```ts
import { SCHEMAS, erreur, type Commande } from '../schema'

/**
 * `perf.mesurer` est TRAITÉE HORS FILE (cf. `creerApi`). Cette entrée existe
 * pour que la table des commandes ne mente pas : `api.schemas` et `api.aide`
 * la décrivent comme les autres, et un client qui la lit la trouve. Son
 * `executer` est inatteignable — et il le DIT plutôt que de rendre un objet
 * vide, ce qui serait un succès indiscernable d'un échec (leçon n°64).
 */
export function commandesPerf(): Commande<never, unknown>[] {
  return [
    {
      nom: 'perf.mesurer', mutante: false,
      entree: SCHEMAS['perf.mesurer']!.entree,
      description: SCHEMAS['perf.mesurer']!.description,
      executer: () => {
        throw erreur('interne', 'perf.mesurer est traitée hors file — ce chemin est inatteignable')
      },
    },
  ] as Commande<never, unknown>[]
}
```

- [ ] **Step 7 : relancer le banc**

```bash
npm run banc:api
```

Attendu : zéro KO, toutes les contre-preuves tombées, **un cas non joué déclaré** (la taille du bundle) — donc `⊘ 1 cas NON JOUÉ(S) — ce banc n'a PAS tout vérifié (code 3)` et un code de sortie **3**. C'est le verdict correct.

- [ ] **Step 8 : `npm run build` et la mesure du bundle**

```bash
npm run build 2>&1 | grep -E "error|dist/assets/.*\.js"
```

Attendu : zéro `error`. Comparer la colonne `gzip` du plus gros chunk à la référence notée au commit de la Task 1 : **l'écart doit être ≤ 30 ko**. Reporter les deux chiffres dans le message de commit. Si l'écart dépasse 30 ko, la sortie de secours est de charger `src/api/chemin.ts` et `src/api/annoter.ts` en `import()` dynamique depuis `creerApi` — mais la mesurer AVANT de la faire : le sous-projet entier tient largement sous la borne à ce stade.

- [ ] **Step 9 : écrire `docs/api.md`**

Le document couvre, dans cet ordre, et **sans aucun renvoi à un fichier de code** (il s'adresse à qui appelle, pas à qui maintient) :

1. **Ce que c'est** — `window.encre`, une façade typée et versionnée sur le document vivant ; distincte de `window.__encre`, la sonde de debug.
2. **Le cadre « mille »** — la règle en une phrase (1000 unités = la largeur du cadre, une unité = un pixel de dessin et un pixel de capture), les trois types de cadre, et un exemple de bout en bout : poser un repère, y dessiner une maison en quatre chemins, la capturer annotée.
3. **La forme d'un appel** — `appeler(nom, entree)` rend `{ ok: true, sortie }` ou `{ ok: false, erreur }` ; jamais d'exception. Les six codes d'erreur, avec un exemple de message pour chacun.
4. **Les commandes**, famille par famille, chacune avec son entrée, sa sortie et un exemple JSON réel — la table générée par `api.schemas()` est la source, ce document en est la lecture commentée.
5. **La file et le budget** — rien ne s'exécute à l'appel, le drainage a lieu après le rendu sous 3 ms, un geste réel suspend tout, `perf.mesurer` observe pendant ce temps.
6. **Le rythme vivant** — ce qu'il fait, ses deux conditions, et ce qu'il rend quand il retombe sur `instant`.
7. **Le brouillon** — ouvrir, dessiner, capturer, corriger, valider ou rejeter ; un seul pas d'annulation.
8. **Ce que l'API ne fait pas encore, et pourquoi** — la liste exacte des écarts nommés par ce plan : `objets.modifier` sans `opacite` ni `calqueId` (aucune op d'historique) ; `dessin.texte` refusé dans un cadre profond par un code `budget` (« texte en racine seulement » — le module de texte vit en repère de racine) ; `fichiers.exporter` sans SVG ni PDF (leurs planificateurs prennent un cadre nommé, pas un rectangle) ; pas de gomme programmatique ni de sélection libre (hors périmètre, spec §11).

- [ ] **Step 10 : auto-checklist des 6 classes**

1. **Unités (n°50)** — le rythme vivant travaille en px ÉCRAN (l'unité de `livePoints`), obtenus par `versMonde` puis `mondeVersEcran` dans le nœud du cadre, qui est celui de la caméra — vérifié par la garde de la branche. `vitesse` est en unités de CADRE par seconde ; la distance consommée par frame est en unités de cadre, mesurée sur les points échantillonnés.
2. **État transitoire (n°49)** — c'est LA classe de cette tranche. Le trait vif porte `drawing`, `livePoints`, `liveBrush/Color/Alpha`, `liveIsErase`, `liveLocked`. Ses chemins de sortie : `vifFin` → `endStroke` (nominal), `vifAnnuler` → `cancelStroke` (bouton « Couper »), et les sorties du moteur qui ne passent pas par nous (Échap, `window.blur`, `pointercancel`) — que le pilote DÉTECTE par `dessinEnCours()` à chaque frame et transforme en `annule`. Énumérer ces cinq chemins dans le commit.
3. **TDZ (n°11)** — `endStroke`, `cancelStroke`, `exporterEncre`, `importerEncre` sont des déclarations de fonction, hissées ; `livePoints` et ses frères sont des `let` de module déclarés en 5645, bien avant 22957.
4. **Boucle de travail de fond (n°33/50)** — le pilote vivant rend la main à chaque frame et ne consomme pas le budget de la file ; il ne peut pas se ré-armer, son index avance strictement.
5. **Fondu et geste (n°47/41)** — le trait vif suit exactement le chemin du trait de la main, fondu d'apparition compris ; c'est le but.
6. **Vérité document vs état de rendu (n°48/43)** — `vifTraits` et `ids` se comptent sur `hote.strokes`, jamais sur le ruban.

- [ ] **Step 11 : garde `hot-path-guard`, EN BLOQUANT**

> Relis UNIQUEMENT le diff non committé (`git diff -- src/`). Contexte : septième et dernière tranche de l'API interne — le rythme `vivant`, qui pilote le RUBAN PROVISOIRE de `main.ts` (`livePoints`, `drawing`, `liveBrush`) point par point sur plusieurs frames puis appelle `endStroke()`, plus `perf.mesurer` traité hors file et les commandes de fichiers. C'est la tranche qui touche le plus près du chemin pointeur→pixel : sois adverse. Pour l'état transitoire du trait vif : liste EXHAUSTIVEMENT les chemins qui le posent et le retirent — `vifFin`, `vifAnnuler`, Échap, `window.blur`, `pointercancel`, une seconde pointe réelle, une exception dans le pilote — et dis lesquels l'honorent ; montre en particulier ce qui se passe si l'utilisateur pose son stylet pendant qu'un trait vif court, et si un trait vif est interrompu au milieu (le pilote peut-il continuer à pousser dans un `livePoints` qui appartient désormais à la main ?). Vérifie aussi : (a) que `endStroke()` appelé depuis `vifFin` ne rencontre aucun suivi de geste jamais ouvert (`finTrace`, `finStabTrace`, `finPrediction`, `assistFin` — déroule chacune) ; (b) qu'aucun second chemin de ruban ni de fin de trait n'a été créé ; (c) que le pilote n'alloue rien par frame en régime établi ; (d) que la file ne peut pas dépasser son budget parce qu'une commande vivante attend ; (e) que `perf.mesurer` hors file ne peut pas fausser les compteurs qu'il lit. Réponds par une liste fichier:ligne argumentée, ou « RAS ».

- [ ] **Step 12 : commit**

```bash
git add src/api src/main.ts bancs/banc-api.mjs docs/api.md
git commit -m "$(cat <<'EOM'
API interne T7 — le rythme vivant (on REGARDE l'IA dessiner), perf.mesurer hors file, les fichiers, et docs/api.md

Le vivant pilote le RUBAN PROVISOIRE de la main, point par point sur
plusieurs frames, puis appelle `endStroke()` : le trait qui en sort n'est pas
« comme » un trait de la main, c'en est un. Deux conditions, et chacune est
une impossibilité — le cadre doit être dans le nœud de la caméra (sinon
l'encre partirait à 2³² de sa place) et il doit être à l'écran (le vivant
existe pour être regardé). Sinon on retombe sur `instant` et on le DIT.

`perf.mesurer` ne passe pas par la file : un FIFO la ferait attendre derrière
le travail qu'elle mesure, puis mesurer le silence.

Écart NOMMÉ avec la spec §4 : `fichiers.exporter` ne prend ni SVG ni PDF —
leurs planificateurs prennent un cadre NOMMÉ et non un rectangle monde.

État transitoire du trait vif, ses cinq chemins de sortie : `vifFin` →
`endStroke`, `vifAnnuler` → `cancelStroke` (bouton « Couper »), et Échap /
`window.blur` / seconde pointe, détectés par `dessinEnCours()` à chaque
frame et rendus en erreur `annule`.

Bancs : `npm run banc:api` — 0 KO, toutes contre-preuves tombées, 1 cas NON
JOUÉ déclaré (taille du bundle, qui se mesure hors navigateur), donc code 3.
Bundle : X,XX ko gzip contre Y,YY de référence (écart ≤ 30 ko).
Garde `hot-path-guard` : RAS.

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01Ds85RCdcSpgcrgAW9AvUJF
EOM
)"
```

---

## Après les dix tranches — ce qui reste à Reda

Le sous-projet est **livré, jamais validé** : la seule porte est son gate ressenti. Deux choses sont à regarder, et elles sont de natures différentes.

**D'abord ce qui a bougé sous ses gestes à lui.** Les tranches 1 à 3 et 6 ont remplacé les producteurs de géométrie de la marquee de sélection et de QuickShape. Les bancs prouvent que les ids sélectionnés et l'empreinte du tracé témoin n'ont pas bougé d'un bit — mais un banc ne sent rien. À vérifier à la main : tirer une sélection au rectangle et à l'ellipse, avec et sans ⇧ et ⌥ ; tracer une ligne, un cercle, un carré et une étoile et les laisser cristalliser.

**Ensuite ce qui est neuf.**

Le scénario du gate, tel que la spec §1 le formule — à jouer dans un onglet neuf sur `http://localhost:5173`, console ouverte :

```js
// 1. Un cadre de travail, posé sur ce qu'on regarde.
await encre.appeler('session.cadre', { cadre: { type: 'vue' } })

// 2. Un kit de style, une fois pour ce canevas.
await encre.appeler('style.definir', { nom: 'trait', brosse: 'plume', taille: 4, couleur: '#1b1b20' })

// 3. Un brouillon, puis une petite maison en chemins SVG.
await encre.appeler('brouillon.ouvrir', { nom: 'maison' })
await encre.appeler('dessin.chemins', {
  objet: 'maison/murs',
  chemins: [
    { d: 'M 300 700 L 300 450 L 700 450 L 700 700 Z', style: 'trait' },
    { d: 'M 280 450 L 500 300 L 720 450', style: 'trait' },
    { d: 'M 450 700 L 450 560 L 560 560 L 560 700', style: 'trait' },
  ],
})

// 4. On regarde ce qu'on a fait, avec une grille.
const vu = await encre.appeler('vision.capturer', { annoter: { grille: 100, graduations: true, objets: true } })
// (coller `vu.sortie.image` dans un nouvel onglet)

// 5. On retouche sans redessiner.
await encre.appeler('objets.modifier', { nom: 'maison/murs', echelle: { k: 1.2 } })

// 6. On valide — puis UN SEUL ⌘Z retire tout.
await encre.appeler('brouillon.valider')

// 7. Et on regarde l'IA dessiner, au rythme d'une main.
await encre.appeler('session.rythme', { rythme: 'vivant', vitesse: 900 })
await encre.appeler('dessin.chemins', { chemins: [{ d: 'M 120 850 C 400 780 620 900 900 830', style: 'trait' }] })
```

**Pendant que tout ça tourne, dessiner à la main.** C'est le seul critère qui compte : le trait doit rester sous la pointe, sans une accroche. Le badge « Pilotage » en haut à droite dit qu'une session tourne, et « Couper » l'arrête.

Ce que le gate doit trancher, et que les bancs ne peuvent pas :
- la vitesse par défaut du rythme vivant (1 500 unités/s) est-elle une vitesse de MAIN, ou faut-il la ralentir ?
- le badge est-il à la bonne place, ou entre-t-il en conflit avec la barre haute ?
- un `objets.modifier { echelle }` sur un gros objet se voit-il apparaître d'un coup, ou faut-il l'étaler ?

