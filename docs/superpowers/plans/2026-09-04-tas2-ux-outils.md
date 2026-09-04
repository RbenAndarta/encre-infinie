# Tas 2 — UX des outils — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** rendre aux outils d'Encre Infinie les modificateurs, les indicateurs et les sorties qui leur manquent — cranter une ligne cristallisée, contraindre un cercle, dire qu'une forme vient de mordre, régler les seuils qui la déclenchent, gommer à son échelle, ne jamais détruire un document sans copie, sélectionner le contenu d'un calque, nommer une zone, et tracer droit — sans qu'un seul `pointermove` de trait gagne une opération.

**Architecture :** aucun sous-système neuf. Douze tranches indépendantes qui se greffent sur des mécaniques déjà écrites et déjà mesurées : l'aimant de rotation et son hystérésis (`aimanterAngle`, `src/main.ts:13312`), la branche d'édition de forme cristallisée (`src/main.ts:16877-16945`), le motif de préférence à trois tables de `src/prefs.ts`, la portée de gomme latchée au posé (`eraseScope`, `src/main.ts:7297`), le hook de panneau de calques (`LayerPanelHooks`, `src/layerpanel.ts:14`), la frontière de sélection déjà tenue en monde (`selLassoWorld`, `src/main.ts:2970`), et le modificateur lu sur l'événement du cutter (`src/main.ts:16841`). Toute forme neuve continue de sortir de `src/primitives.ts` et de nulle part ailleurs. Rien n'est ajouté au chemin pointeur→pixel : les deux tranches qui le touchent (la gomme par échelle, le mode ligne) latchent leur réglage au posé et sortent sur une comparaison de booléen quand elles sont éteintes.

**Tech Stack :** Vite + TypeScript strict, PixiJS v8, perfect-freehand. Aucune dépendance nouvelle. Bancs : Playwright-core piloté par `bancs/harnais.mjs` (CDP, gestes de confiance), motif `j.cas(titre, attendu, observé, verdict, {contrePreuve})`.

**Spec :** `docs/superpowers/specs/2026-09-02-ameliorations-fonctionnalites.md` (§ B le tableau des items, § C.2 le tas 2, § D les constats du gate qui contraignent, § F le découpage proposé). Cap d'ensemble : `docs/superpowers/specs/2026-09-02-ia-api-mcp-cap.md` — le tas 2 vient **après** l'API interne et **avant** le MCP, parce qu'il n'attend rien du réseau et qu'il rend l'app meilleure même si le chantier IA s'arrête.

---

## Où le code réel contredit le § F de la spec — lu sur `4a0d756`, à lire avant la Task 1

Le § F a été écrit le 2026-09-02, avant les tranches T6 à T10 de l'API. Cinq de ses lignes ne décrivent plus l'arbre. Aucune de ces corrections n'est un choix de goût : chacune se vérifie par la commande donnée.

| § F | Ce que la spec dit | Ce que l'arbre dit | Résolution retenue |
|---|---|---|---|
| **P1-P5** | Tas 1 à faire | **DÉJÀ LIVRÉ** (`601acce`, `1a52ab9`). `src/primitives.ts` existe, `quickshape.ts` l'importe (`src/quickshape.ts:8-17`), `marqueePoly` le consomme | Le tas 2 démarre directement. Les bancs `banc:primitives`, `banc:quickshape` et `banc:selection-marquee` sont des **témoins à garder verts**, jamais à re-capturer |
| **P6** | « la branche `line` ne lit aucun modificateur (`main.ts:16744`) » | Vrai, mais la ligne est **16879** — et `st.rot` des autres formes est piloté par ⇧/Ctrl, qui est **déjà pris par la rotation** (`src/main.ts:16889`) | Task 1 : ⇧ = crans DURS sur la ligne (la convention 3E de `main.ts:14704`), et l'aimant DOUX ne s'applique à `st.rot` que sous `magnetisme`, comme aux deux sites existants (`14705`, `14754`) |
| **P7** | « contrainte carré / cercle, modificateur d'isotropie pendant l'édition » | L'édition d'un `poly`/`arc` est **déjà une similitude isotrope** (`k` unique, `src/main.ts:16916-16921`) : il n'y a rien à y contraindre. Seule l'**ellipse** a deux canaux indépendants (`u` et `h`, `src/main.ts:16945-16947`) | Task 2 : ⌥ ne mord que sur l'ellipse, et le plan le DIT. Écrire un modificateur qui ne peut pas mordre sur les autres formes serait un seuil inatteignable (leçon n°48) |
| **P10** | « une phrase dans le panneau texte, avant la pose » | La phrase **existe déjà** (`index.html:4936-4940`, « Un bloc de texte se pose en **contours** ») — mais elle vit dans `#tx-vide`, que `majPanneau` masque dès qu'une composition s'ouvre (`src/texte.ts`, `corps.style.display`) | Task 3 : le défaut réel n'est pas l'absence de phrase, c'est qu'elle **disparaît au moment où on tape**. La tranche la rend permanente et la met aussi au moment du « Terminé » |
| **P13** | « un geste qui sélectionne tous les traits du calque actif » | Ce geste **existe** : ⌘A (`toutSelectionner`, `src/main.ts:11716`, portée = calque actif) et « Même calque » (`selectionnerMeme('calque')`, bouton `btn-sel-meme-calque`, `src/main.ts:18923`) | Task 9 se réduit à ce qui manque vraiment : l'entrée **depuis le panneau Calques**, sur un calque qui n'est pas l'actif — un hook et un item de menu, aucun moteur |
| **P12** | « écrire la nouvelle sauvegarde avant d'invalider l'ancienne » | L'autosave est **déjà tout-ou-rien** : une transaction IndexedDB unique (`src/persist.ts:1117`) avec reprise du `Lot` sur `abort` et sur `error` (`:1163-1165`). La bascule de document prend **déjà** une copie `.encre` (`copieSecurite()`, `src/galerie.ts:93`) | Le trou réel est ailleurs : `supprimerDoc` appelle `deleteDatabase` **sans aucune copie** (`src/galerie.ts:889`), et la copie de bascule ne vit **qu'en mémoire de session**. Tasks 7 et 8 ferment ces deux-là, et rien d'autre |

Deux contraintes du § D à porter dans les tranches :

- **Constat n°33** (ruban vif sous Alpha Lock) : corrigé le 2026-09-02, mais « la voie de fond reste une tranche à part ». Le bloc qui pose `liveMesh.filters` (`src/main.ts:16572-16588`) **ne doit pas être touché** par ce tas — les Tasks 11 et 12 écrivent dans `livePoints`, jamais dans le compositeur du ruban.
- **Constat n°31** (les deux barres de sélection) : « en attente du ressenti de Reda. Aucun item de ce document ne doit rouvrir ces barres avant son verdict. » Les Tasks 9 et 10 ajoutent donc leurs entrées dans le **panneau Calques** et dans le menu **Plus ⋯**, jamais dans les deux barres.

---

## Global Constraints

Ces contraintes valent pour **chaque** tâche. Elles ne sont pas répétées tâche par tâche.

- **RÈGLE N°1 — LA SENSATION D'ABORD.** Trait sous la pointe en moins de 10 ms, rien ne bloque jamais. **Zéro travail nouveau par `pointermove`, zéro allocation par frame** dans le chemin pointeur→pixel. Tout réglage neuf lu par un geste est **latché au posé** (motif de `eraseScope`, `src/main.ts:7297`, et de `lassoMode`, `:8095`), jamais relu par point. QuickShape classifie **une fois par geste**, au maintien, jamais par frame — la condition de `src/main.ts:19513` ne gagne aucun terme coûteux.
- **UN SEUL PRODUCTEUR DE GÉOMÉTRIE.** Toute forme — segment, ellipse, arc, polygone, rectangle, étoile, Bézier — sort de `src/primitives.ts`. Aucun autre fichier n'échantillonne une courbe ni ne subdivise quoi que ce soit (leçon n°66). Les Tasks 1, 2, 11 et 12 **consomment** `linePoints` et `ellipsePoints` ; elles n'écrivent pas un point.
- **`src/primitives.ts` N'A AUCUNE UNITÉ** et n'en gagnera pas : il n'importe ni la caméra, ni le moteur, ni un état de session. Une tolérance en px écran se passe en paramètre (leçon n°50).
- **Parité Procreate / Endless Paper pour l'UI/UX** (cap V1 de Reda) : indicateur visible pour tout état, sortie toujours possible et annoncée. Règle UX de Reda : tout s'ouvre, se ferme et se navigue simplement ; **jamais d'état sans indicateur ni sortie**. **Jamais « Endless Paper » dans le code ni dans l'UI** — le produit s'appelle Encre Infinie.
- **BUDGET GZIP : +8 ko pour TOUT le tas 2**, au-delà du chiffre relevé par la Task 1 Step 1 (le plafond de l'API vaut, d'après l'orchestrateur, 355,68 → 363,68 ko ; **le chiffre qui fait foi est celui que la Task 1 mesure**, parce que la Task 10 de l'API n'était pas committée à l'écriture de ce plan). Mesuré à chaque tranche par `npm run build`, colonne `gzip` du plus gros chunk, inscrit dans le message de commit.
- **Un commit par tranche**, et dans cet ordre, jamais un autre (`docs/protocole-modif.md` §1) : auto-checklist des 6 classes (§2 du protocole : unités n°50, état transitoire n°49, TDZ n°11, boucle de fond n°33, fondu et geste n°47, vérité document vs rendu n°48) → agent `hot-path-guard` **EN BLOQUANT** avec le prompt-type du §4, verdict **« RAS » exigé** → banc chiffré avec au moins une contre-preuve → commit. **Ne JAMAIS committer sans garde RAS.** La garde ne transmet son verdict que sur relance : si elle est muette plus de dix minutes, la relancer par message.
- **Messages de commit en français**, forme du dépôt (`git log --oneline -15`) : « Sujet — ce qui change, en une phrase », puis les chiffres du banc et le gzip.
- **JAMAIS de merge sur `main`.** Le travail vit sur `vague10-theme`. Le feu vert de Reda est la seule porte.
- **Les gates ressentis sont DIFFÉRÉS.** Aucune tranche ne s'arrête pour attendre un test manuel. Chaque tâche finit par une section **« Signaux pour le gate »** : ce que Reda verra et sentira, en une phrase par point.
- **BANCS SUR LE PORT 5174.** Le 5173 est l'onglet de Reda et son instrument de debug permanent : `ENCRE_URL=http://localhost:5174 npm run dev -- --port 5174` d'abord, puis les bancs. Un banc joué contre 5173 fausserait son document.
- **Toute constante de seuil est SOURCÉE** (leçon n°99) : chiffre + raison + unité, ou l'aveu écrit « valeur héritée, non sourcée, à mesurer ». **Toute grandeur affichée ou mesurée porte son unité** (leçons n°50, n°78, n°140) : px écran, px de dessin, unités de nœud, millisecondes, octaves — dites, jamais supposées.
- **Toute écriture disque se prouve par un banc SANS `?seed=`** : la persistance est désactivée en mode `?seed=` (`CLAUDE.md`), donc un banc de persistance joué sous `?seed=` mesure le vide. Motif : le second `jouer` de `bancs/banc-api.mjs`.
- **Toute méta neuve passe par une table dérivée**, jamais par une copie du motif à trois branches : `CLES_META_API` (`src/persist.ts:181`) est cette table, et la Task 10 s'y ajoute d'une ligne.
- **TypeScript strict** : aucun `any`, aucun `@ts-ignore`. `npm run build` (tsc puis vite build) vert avant chaque commit.
- **Français partout**, avec tous les accents : symboles, commentaires, messages d'erreur, libellés d'UI, lignes de banc.
- **Rien de nouveau dans `package.json` `dependencies`.**

### Les quinze rulings du pré-scan sont intégrés à ce plan

Le plan a été scanné avant lancement (`.superpowers/sdd/2026-09-04-tas2-ux-outils/prescan.md`, 15 conflits) et l'orchestrateur les a tous tranchés (`progress.md`, « Ruling: 1 » à « 15 »). **Les corrections sont appliquées dans les tâches ci-dessous, à l'endroit exact où elles mordent**, et repérables par la mention `(ruling N)`. Un implémenteur n'a donc pas à lire le pré-scan : il lui suffit de ne pas défaire ces passages. Les cinq qui changent quelque chose au code : le garde `vifRuban === null` conservé dans la condition QuickShape (1), les deux sondes de banc renommées (2), la rangée de gomme construite en JS (3), le jeton CSS `--panneau` (4), et la conversion autour de `simplifier` (5).

### Ce qu'il faut savoir avant de toucher `src/main.ts`

Le fichier fait **25 440 lignes** et un implémenteur de l'API travaille peut-être encore dedans (tâche T10 : rythme vivant, `fichiers.*`, documentation). **Avant chaque tranche : `git log --oneline -3` et `git status --porcelain`.** Si l'arbre a bougé, re-localiser les sites par `grep -n` sur le SYMBOLE cité — jamais par le numéro de ligne de ce plan, qui est un repère et non une adresse.

---

## File Structure

### Créés

| Fichier | Responsabilité |
|---|---|
| `bancs/banc-qs-modificateurs.mjs` | Le banc des modificateurs de QuickShape. Il GRANDIT : Task 1 (crans 15° et hystérésis), Task 2 (isotropie de l'ellipse), Task 4 (indicateur et refus), Task 5 (seuils réglés). Script `banc:qs-modif`. |
| `bancs/banc-gomme-echelle.mjs` | Le banc du filtre d'échelle de la gomme : éteint, l'empreinte des ids effacés est **bit-identique** au témoin ; allumé, l'encre des échelles voisines est épargnée et comptée. Script `banc:gomme-echelle`. |
| `bancs/ligne-de-base-gomme.json` | Le TÉMOIN du neutre de la gomme, relevé sur le commit parent avec `src` propre, **committé avec la tranche**. |
| `bancs/banc-secours.mjs` | Le banc de la copie de secours : écrite sur DISQUE avant une opération structurelle, relisible après un rechargement, retirée seulement au succès prouvé. Sans `?seed=`. Script `banc:secours`. |
| `bancs/banc-selections-nommees.mjs` | Le banc des sélections nommées : aller-retour disque exact, rechargement après reload, relecture défensive aux cinq cas. Script `banc:selections`. |
| `bancs/banc-mode-ligne.mjs` | Le banc du mode ligne : ⇧ tenu rend une ligne exacte, éteint l'empreinte du tracé est bit-identique, coût par `pointermove` mesuré. Script `banc:mode-ligne`. |
| `bancs/ligne-de-base-ligne.json` | Le TÉMOIN du tracé à main levée, relevé sur le commit parent avec `src` propre, **committé avec la tranche**. |
| `src/selections.ts` | Les sélections NOMMÉES : le type `SelectionNommee`, la liste, le chargement et la sérialisation défensive de la méta `selections`, sur le motif exact de `src/reperes.ts` (`chargerReperes` / `etatReperes`). Aucun accès au moteur : l'hôte fournit et consomme les polygones. |

### Modifiés

| Fichier | Modification |
|---|---|
| `src/main.ts` | Task 7 : la sonde de banc `secoursOps` (motif `texteOps` / `guidesOps` — `galerieOps` existe déjà à `:25472`). Task 1 : `aimanterDepuis` extraite de `aimanterAngle` (bit-identique), `qsRotCran`, crans 15° dans la branche `line` (`:16879`) et aimant doux sur `st.rot` (`:16889`, `:16932`). Task 2 : `e.altKey` dans la branche ellipse (`:16945`). Task 4 : `montrerCristallisation` / `masquerCristallisation` et leurs TROIS sorties (les trois `shapeState = null`, comme la Task 1). Task 5 : trois latches lus au `pointerdown` (`:16655`). Task 6 : `echelleGomme` latché au posé et le filtre dans les DEUX branches d'`eraseAt`, éteint aux CINQ sites `eraseScope = null`. Task 9 : `selectionnerContenuCalque`. Task 10 : câblage de `src/selections.ts`. Tasks 11-12 : `ligneArmee`, `ligneDown{X,Y,P}`, la branche de ligne dans `pointermove` et le court-circuit du déclencheur QuickShape. |
| `src/prefs.ts` | Task 5 : trois champs (`qsMaintienMs`, `qsImmobilePx`, `quickShape`) dans `Prefs`, `USINE`, `DOMAINE` — les trois tables que `tsc` force à remplir — plus trois accesseurs scalaires sur le modèle de `rafaleDelaiMs()` et deux cas dans `prefsSelfTest`. |
| `src/texte.ts` | Task 3 : `phrase()` ouvre par l'annonce du contour ; le toast de `poserLeBloc` la redit une fois. |
| `src/tools.ts` | Task 6 : `eraserEchelle` + `setEraserEchelle` + relecture défensive du stockage, sur le motif exact de `eraserAllLayers` (`:3264-3295`) ; **la rangée construite en JS** à côté de `eraserScopeRow` (`:1702-1723`, `className = 'reglage'`, deux boutons à ids explicites), plus son reflet dans `refreshControls` (`:3462`). Task 12 : le bouton du mode ligne et son état actif, sur le motif de `setThicknessLock`. |
| `src/layerpanel.ts` | Task 9 : `onSelectContents(id)` dans `LayerPanelHooks` et un `menuItem` de plus. |
| `src/galerie.ts` | Tasks 7-8 : la copie de secours écrite sur disque avant `deleteDatabase` et avant `changerBase` ; la ligne « Copie de secours » du panneau, avec Restaurer et Jeter. |
| `src/persist.ts` | Task 7 : `ecrireSecours` / `lireSecours` / `oublierSecours` sur une base dédiée `encre-secours`. Task 10 : `'selections'` ajouté à `CLES_META_API` (`:181`) — une ligne, jamais une copie du motif. |
| `index.html` | Task 4 : `#qs-indic`, sur le modèle exact de `#sans-sauvegarde` (`:1828`), avec les jetons `--panneau` / `--texte` / `--bord` qui, eux, existent. Task 5 : trois réglages dans le panneau Préférences. Tasks 10-12 : la liste des sélections nommées, le bouton du mode ligne, et les deux lignes d'aide-mémoire (`#aide`). **Pas la Task 6** : la rangée d'échelle de la gomme se construit en JS dans `tools.ts`, comme son modèle. |
| `package.json` | Cinq scripts : `banc:qs-modif`, `banc:gomme-echelle`, `banc:capture-gomme`, `banc:secours`, `banc:selections`, `banc:mode-ligne`, `banc:capture-ligne`. |

---

## Task 1 (A7) : les crans de 15° sur la ligne cristallisée, et l'aimant sur la rotation

> **Le plus rentable du tas** (§ C.2.1) : l'aimant et son hystérésis existent déjà, mesurés et commentés (`src/main.ts:2760-2762`, `13312-13330`). La branche `line` de l'édition de forme n'en lit **aucun** — une ligne cristallisée ne peut donc pas être mise à l'horizontale, ce qui est exactement la première chose qu'on demande à une ligne parfaite.
>
> **Deux modificateurs, deux natures, et le dépôt les distingue déjà.** ⇧ QUANTIFIE (`Math.round(ang / CRAN_15) * CRAN_15`, `src/main.ts:14704` et `:14753`) ; le magnétisme ATTIRE avec hystérésis (`aimanterAngle`, même paire de lignes). Cette tranche applique **la même convention aux mêmes touches** : ⇧ crante la ligne, et l'aimant doux ne mord sur la rotation d'une forme que si `magnetisme` est allumé — comme aux deux sites existants. Aucun défaut ne change sans que Reda ait allumé quelque chose.

**Files:**
- Modify: `src/main.ts` — `aimanterDepuis` extraite de `aimanterAngle` (~`:13312`), `qsRotCran` déclaré près de `xRotCran` (~`:2760`), la branche `line` (~`:16879`), les deux sites de rotation de forme (~`:16889` et ~`:16932`), les sorties de geste
- Modify: `bancs/pilote.mjs` — deux helpers de geste maintenu, partagés
- Modify: `bancs/banc-quickshape.mjs` — consomme ces helpers au lieu de sa copie locale
- Create: `bancs/banc-qs-modificateurs.mjs`
- Modify: `package.json` — script `banc:qs-modif`
- Vérifier : `npm run banc:quickshape`, `npm run banc:primitives`, `npm run banc:selection-marquee` restent **verts**

**Interfaces:**
- Consumes : `CRAN_15`, `ROT_AIMANT_ENTREE`, `ROT_AIMANT_SORTIE`, `xRotCran`, `magnetisme` (`src/main.ts`) ; `linePoints` (`src/primitives.ts`).
- Produces :
  ```ts
  // src/main.ts
  /** SORTIE de `aimanterDepuis` — le cran retenu, écrit sans allouer. */
  let aimantCran: number | null
  function aimanterDepuis(ang: number, cranTenu: number | null): number
  function aimanterAngle(ang: number): number          // inchangé pour les appelants
  function aimanterQuickShape(ang: number): number     // le même aimant, son propre cran
  let qsRotCran: number | null
  ```
  ```js
  // bancs/pilote.mjs
  export async function maintenirPointe(cdp, x, y, dureeMs, o = {})  // o: {type, modif, trembleMs}
  export async function bougerPointe(cdp, x, y, o = {})              // o: {type, modif, pression}
  ```

---

- [ ] **Step 1 : mesurer le bundle sur un arbre PROPRE, avant la première ligne du tas**

Le budget « +8 ko pour tout le tas 2 » n'a de sens que contre un point de départ mesuré, et un budget mesuré contre du travail non committé ne borne rien.

⚠️ **PRÉMISSE BLOQUANTE (ruling 13).** Cette mesure se relève **après le commit de la Task 10 du sous-projet 1 (API) et sa revue finale**, sur un arbre où `git status --porcelain` est **VIDE**. Au moment de l'écriture de ce plan, dix fichiers étaient modifiés dont `src/main.ts` et cinq de `src/api/` : mesurer là aurait inscrit comme référence un bundle qui contient du travail non livré. **Le tas 2 ne démarre pas avant.** Si l'arbre n'est pas propre, ne pas contourner par un `git stash` silencieux : le dire à l'orchestrateur et attendre.

```bash
cd "/Users/redabenlaid/Bureau - MacBook Air de Reda/endless paper"
git log --oneline -3
git status --porcelain          # DOIT être vide — sinon on n'y va pas
npm run build 2>&1 | grep -E "dist/assets/.*\.js"
```

Attendu : une ligne de la forme `dist/assets/index-XXXX.js   1,234.56 kB │ gzip: 355.68 kB`. **Noter le chiffre `gzip`** dans le message de commit de cette tâche sous la forme `gzip 355,68 ko (référence du tas 2 relevée sur arbre propre, +8 ko de budget)`. C'est ce chiffre que les onze tâches suivantes comparent.

- [ ] **Step 2 : poser les deux helpers de geste maintenu dans `bancs/pilote.mjs`**

`banc-quickshape.mjs` porte une fonction `maintenir` locale (`:260`) et c'est le seul endroit du dépôt qui sait faire trembler une pointe posée. Cinq tâches de ce plan en ont besoin. Elle **se déplace**, elle ne se recopie pas (leçon n°96 : les jumeaux se déplacent, jamais ne se recopient).

Ajouter à la fin de `bancs/pilote.mjs` :

```js
/**
 * MAINTIENT LA POINTE POSÉE, en tremblant — le geste qui fait mordre QuickShape.
 *
 * Un `pointermove` de 1 px (sous `QS_IMMOBILE_PX` = 3, donc l'horloge
 * d'immobilité ne repart pas) toutes les `trembleMs`, ce qu'un stylet posé
 * produit naturellement. L'espacement est SOUS `QS_PRESENCE_MS` (100 ms) : c'est
 * la condition « la pointe est encore là », et un banc dont la cadence la
 * raterait déclarerait QuickShape cassé par sa propre lenteur. 15 ms = 6,7× de
 * marge, ce qui tient sur le MacBook Air 8 Go chargé (le plancher de conception).
 *
 * ⚠️ `modif` est porté par CHAQUE événement, pas seulement le premier : les
 * modificateurs de l'édition de forme sont lus sur l'ÉVÉNEMENT (comme ⇧/⌥ du
 * marquee et ⌥ du cutter), donc un banc qui ne les porterait qu'au posé ne
 * testerait rien.
 *
 * Déplacée depuis `banc-quickshape.mjs` (tas 2, Task 1) : elle y était locale et
 * cinq bancs en avaient besoin.
 */
export async function maintenirPointe(cdp, x, y, dureeMs, o = {}) {
  const { type = 'pen', modif = {}, trembleMs = 15 } = o
  let m = 0
  if (modif.alt) m |= 1
  if (modif.ctrl) m |= 2
  if (modif.meta) m |= 4
  if (modif.shift) m |= 8
  const t0 = Date.now()
  for (let i = 0; Date.now() - t0 < dureeMs; i++) {
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved', button: 'left', buttons: 1, clickCount: 1,
      pointerType: type, modifiers: m, x: x + (i % 2), y, force: 0.5,
    })
    await new Promise((r) => setTimeout(r, trembleMs))
  }
}

/** UN SEUL mouvement de la pointe posée, modificateurs compris — l'édition
 * d'une forme cristallisée se pilote par là. */
export async function bougerPointe(cdp, x, y, o = {}) {
  const { type = 'pen', modif = {}, pression = 0.5 } = o
  let m = 0
  if (modif.alt) m |= 1
  if (modif.ctrl) m |= 2
  if (modif.meta) m |= 4
  if (modif.shift) m |= 8
  await cdp.send('Input.dispatchMouseEvent', {
    type: 'mouseMoved', button: 'left', buttons: 1, clickCount: 1,
    pointerType: type, modifiers: m, x, y, force: pression,
  })
}
```

Puis dans `bancs/banc-quickshape.mjs` : **supprimer** la fonction `maintenir` locale (~`:260-275`), ajouter `maintenirPointe` à l'import de `./pilote.mjs` (~`:53`), et remplacer les appels `maintenir(cdp, x, y, ms)` par `maintenirPointe(cdp, x, y, ms)`. La signature par défaut (`type: 'pen'`, `trembleMs: 15`) est **exactement** l'ancien comportement : aucun cas ne doit bouger.

- [ ] **Step 3 : rejouer `banc:quickshape` — le déplacement doit être invisible**

```bash
npm run dev -- --port 5174 &
ENCRE_URL=http://localhost:5174 npm run banc:quickshape
```

Attendu : **le même bilan qu'avant le déplacement** (même nombre d'OK, de KO, de contre-preuves, même code de sortie). Le noter avant / après dans le message de commit. Toute différence signale que la signature par défaut du helper n'est pas celle de la copie retirée : relire, ne pas ajuster le banc.

- [ ] **Step 4 : écrire les cas de banc de la Task 1, qui échouent**

Créer `bancs/banc-qs-modificateurs.mjs` :

```js
/**
 * BANC — LES MODIFICATEURS DE QUICKSHAPE (tas 2).
 *
 * Il GRANDIT tranche après tranche : Task 1 (crans 15° et hystérésis de la
 * rotation), Task 2 (isotropie de l'ellipse sous ⌥), Task 4 (l'indicateur et le
 * refus), Task 5 (les seuils réglés en préférences).
 *
 * ─────────────────────────────── L'ORACLE ───────────────────────────────
 *
 * `__encre.strokes[dernier].points` — la donnée RANGÉE, jamais l'écran
 * (leçon n°48). Le document garde la géométrie que la main a obtenue ; un pixel
 * ne dirait pas la différence entre « le moteur affiche mal » et « la forme est
 * fausse ». Caméra au repos (zoom 1, angle 0) : px de dessin = px écran, donc
 * les angles mesurés se comparent aux angles demandés.
 *
 * ⚠️ CE QUE CE BANC NE VOIT PAS, dit plutôt que tu (leçon n°122) : il mesure la
 * géométrie POSÉE, pas ce que la main SENT pendant qu'elle tient la pointe.
 * « L'aimant claque » ou « le cran est trop dur » sont des jugements de ressenti
 * et appartiennent au gate de Reda.
 */
import { frame, geste, jouer, ouvrir, relacher } from './harnais.mjs'
import { bougerPointe, choisirOutil, maintenirPointe, recharger } from './pilote.mjs'

/** Le déclencheur, GRAVÉ ici pour que ce banc échoue si quelqu'un le change
 * sans le dire (leçon n°116). 1 000 ms, décision de Reda du 2026-08-19. */
const QS_MAINTIEN_MS = 1000
/** Même marge que `banc-quickshape` : 1,36 × le déclencheur. */
const MAINTIEN_MS = Math.round(QS_MAINTIEN_MS * 1.36)
/** Le cran, en degrés — la valeur de `CRAN_15` (π/12) lue en degrés. */
const CRAN_DEG = 15
/** Tolérance de mesure d'un angle rendu, en degrés. Chrome quantifie les
 * coordonnées synthétiques en float32 (leçon n°22, Δ ≈ 5e-6 px) : sur une ligne
 * de 300 px, ça vaut 1e-6 ° — 0,05° laisse trois ordres de grandeur de marge et
 * reste 300 fois plus fin que le cran mesuré. */
const TOL_DEG = 0.05

/** Une ligne franche, tracée de biais pour qu'AUCUN cran ne soit atteint par
 * hasard : 300 px à 21,8°, soit 6,8° du cran de 15° et 8,2° de celui de 30°. */
const LIGNE = { x0: 400, y0: 500, x1: 700, y1: 380 }

/** Le geste : une ligne franche, puis la pointe TENUE à son extrémité. */
function traceDeLigne(n = 24) {
  const out = []
  for (let i = 0; i <= n; i++) {
    const u = i / n
    out.push([
      LIGNE.x0 + (LIGNE.x1 - LIGNE.x0) * u,
      LIGNE.y0 + (LIGNE.y1 - LIGNE.y0) * u,
      0.5,
    ])
  }
  return out
}

/** L'angle du DERNIER trait rangé, en degrés, mesuré premier point → dernier
 * point. Unité annoncée parce qu'elle se compare à un cran en degrés
 * (leçons n°50 et n°140). */
async function angleDuDernierTrait(page) {
  return page.evaluate(() => {
    const vivants = window.__encre.strokes.filter((s) => s && !s.deleted)
    const s = vivants[vivants.length - 1]
    if (!s) return null
    const p = s.points
    const n = p.length / 3
    const dx = p[(n - 1) * 3] - p[0]
    const dy = p[(n - 1) * 3 + 1] - p[1]
    return (Math.atan2(dy, dx) * 180) / Math.PI
  })
}

/** Longueur du dernier trait rangé, en px de dessin. */
async function longueurDuDernierTrait(page) {
  return page.evaluate(() => {
    const vivants = window.__encre.strokes.filter((s) => s && !s.deleted)
    const s = vivants[vivants.length - 1]
    if (!s) return null
    const p = s.points
    const n = p.length / 3
    return Math.hypot(p[(n - 1) * 3] - p[0], p[(n - 1) * 3 + 1] - p[1])
  })
}

/**
 * UN CAS COMPLET : tracer, laisser cristalliser, éditer sous modificateur,
 * relâcher — puis RANGER (leçon n°102 : un cas range ce qu'il a sorti, sinon il
 * fixe silencieusement la prémisse du suivant).
 *
 * `type: 'mouse'` : `quickShapeArme()` exempte la souris de la condition de
 * PRÉSENCE (`src/main.ts`, `liveType === 'mouse'`), ce qui rend le maintien
 * insensible à une frame longue de la machine de banc. Le tremblement est joué
 * quand même — on ne veut pas d'un banc qui ne prouve que le chemin souris.
 */
async function cristalliserPuisEditer(page, cdp, { vers, modif = {}, type = 'pen' }) {
  await geste(cdp, traceDeLigne(), { type, sansRelache: true })
  await maintenirPointe(cdp, LIGNE.x1, LIGNE.y1, MAINTIEN_MS, { type })
  await frame(page, 2)
  const forme = await page.evaluate(() => window.__encre.quickShapeVu())
  if (vers !== null) {
    await bougerPointe(cdp, vers[0], vers[1], { type, modif })
    await frame(page, 2)
  }
  await relacher(cdp, vers === null ? LIGNE.x1 : vers[0], vers === null ? LIGNE.y1 : vers[1], type)
  await frame(page, 3)
  return forme
}

await jouer('BANC — les modificateurs de QuickShape (tas 2)', async (j) => {
  const { page, cdp, fermer } = await ouvrir({ query: '?seed=1' })
  try {
    await choisirOutil(page, 'stylo')

    /* ───────────── prémisse : la forme mord, sinon rien n'est testé ───────── */
    const forme = await cristalliserPuisEditer(page, cdp, { vers: null })
    j.cas('prémisse · le maintien cristallise bien une LIGNE',
      'line', String(forme), forme === 'line')

    /* ───────────── T1 · ⇧ CRANTE l'angle de la ligne ───────────── */
    // Cible à 40° de l'ancre : entre les crans de 30° et 45°, plus près de 45°.
    const cible = [
      LIGNE.x0 + Math.cos((-40 * Math.PI) / 180) * 300,
      LIGNE.y0 + Math.sin((-40 * Math.PI) / 180) * 300,
    ]
    await recharger(page)
    await choisirOutil(page, 'stylo')
    await cristalliserPuisEditer(page, cdp, { vers: cible, modif: { shift: true } })
    const angCrante = await angleDuDernierTrait(page)
    const ecartAuCran = Math.abs(angCrante - Math.round(angCrante / CRAN_DEG) * CRAN_DEG)
    j.cas('⇧ · l’angle de la ligne tombe EXACTEMENT sur un multiple de 15°',
      `écart au cran ≤ ${TOL_DEG}°`, `${angCrante.toFixed(4)}° · écart ${ecartAuCran.toFixed(4)}°`,
      ecartAuCran <= TOL_DEG)
    j.cas('⇧ · et c’est le cran le PLUS PROCHE (−45°, pas −30°)',
      '−45°', `${angCrante.toFixed(2)}°`, Math.abs(angCrante + 45) <= TOL_DEG)

    /* ───────────── T1 · ⇧ garde la LONGUEUR, il ne tourne que l'angle ───── */
    const lg = await longueurDuDernierTrait(page)
    j.cas('⇧ · la longueur de la ligne est celle du geste (300 px de dessin), pas une projection',
      '300 px de dessin ± 1', `${lg.toFixed(2)} px de dessin`, Math.abs(lg - 300) <= 1)

    /* ───────────── T1 · SANS ⇧, rien ne change ───────────── */
    await recharger(page)
    await choisirOutil(page, 'stylo')
    await cristalliserPuisEditer(page, cdp, { vers: cible, modif: {} })
    const angLibre = await angleDuDernierTrait(page)
    j.cas('sans modificateur · l’angle reste LIBRE, à ce que la main a montré',
      '−40° ± 0,5', `${angLibre.toFixed(3)}°`, Math.abs(angLibre + 40) <= 0.5)

    /**
     * CONTRE-PREUVE — elle saborde l'INSTRUMENT, pas le défaut (leçon n°104),
     * et elle passe PAR LA FONCTION D'ORACLE (ruling 12). Refaire l'écart au
     * cran à la main ne prouverait que `Math.abs` ; ici on pose un trait
     * FABRIQUÉ dont l'angle est délibérément hors cran, on le fait lire par
     * `angleDuDernierTrait` — la fonction même dont dépendent les cas
     * ci-dessus — et on exige qu'elle le voie. Si elle ne le voit pas, aucun
     * des cas de cran ne prouve quoi que ce soit.
     */
    // L'ENTRÉE FABRIQUÉE est le trait RÉEL que le cas précédent vient de poser
    // à −40°, relu par `angleDuDernierTrait` — la fonction d'oracle elle-même,
    // sur un document réel. Aucune sonde neuve, aucun nombre inventé : si le
    // test de cran acceptait CET angle-là, il accepterait n'importe lequel.
    const angHorsCran = await angleDuDernierTrait(page)
    const ecartFaux = Math.abs(angHorsCran - Math.round(angHorsCran / CRAN_DEG) * CRAN_DEG)
    j.cas('contre-preuve · l’angle LIBRE de −40°, relu par l’oracle, DOIT échouer au test de cran',
      'l’oracle voit un cran là où il n’y en a pas',
      `${angHorsCran.toFixed(3)}° · écart au cran ${ecartFaux.toFixed(3)}°`,
      ecartFaux <= TOL_DEG, { contrePreuve: true })

    /**
     * NON JOUÉ, déclaré plutôt que tu (leçon n°122) : l'HYSTÉRÉSIS de l'aimant
     * doux sur `st.rot` (entrée à 1,5°, sortie à 3°) demande de balayer un angle
     * par pas de 0,1° pendant que la forme est tenue, et de lire le cran retenu
     * à chaque pas. `__encre.transform().cranRotationDeg` expose celui de la
     * TRANSFORMATION, pas celui de QuickShape.
     */
    j.nonJoue('l’aimant DOUX sur la rotation d’une forme colle à 1,5° et lâche à 3°',
      '`__encre` n’expose pas `qsRotCran` — pour monter ce cas, publier une lecture seule à côté de `quickShapeVu()`, puis balayer l’angle par pas de 0,1° sous `magnetisme` allumé')
  } finally {
    await fermer()
  }
})
```

Ajouter dans `package.json` :

```json
    "banc:qs-modif": "node bancs/banc-qs-modificateurs.mjs",
```

- [ ] **Step 5 : jouer le banc — il doit ROUGIR sur les crans**

```bash
ENCRE_URL=http://localhost:5174 npm run banc:qs-modif
```

Attendu **avant le correctif** : la prémisse verte, le cas « sans modificateur » vert, et **les trois cas de ⇧ en échec** — l'angle rendu vaut −40° au lieu de −45°, parce que la branche `line` ne lit aucun modificateur. La contre-preuve doit TOMBER. Si les cas de ⇧ passaient déjà, c'est que le geste ne cristallise pas : relire la prémisse avant de toucher au code.

- [ ] **Step 6 : extraire l'aimant de son état, sans changer un bit**

Dans `src/main.ts`, remplacer `aimanterAngle` (~`:13312`) par :

```ts
/**
 * SORTIE de `aimanterDepuis` — le cran retenu après l'appel, écrit sans
 * allouer (même motif que `snapGagnantV`, et même raison : ces fonctions
 * tournent par `pointermove`, un objet de retour y serait une allocation par
 * frame de glissement).
 */
let aimantCran: number | null = null

/**
 * L'AIMANT DE ROTATION (T19), SANS ÉTAT PROPRE — l'angle « colle » aux
 * multiples de 15°, ne se laisse attirer qu'à ±1,5° d'un multiple et
 * n'échappe qu'à ±3°. Sans l'hystérésis, l'angle vibrerait entre collé et
 * libre pile au bord du seuil : un aimant qui claque au lieu de tenir.
 *
 * Distinct des crans de ⇧ (3E), qui QUANTIFIENT : ici l'angle reste continu.
 *
 * ⚠️ EXTRACTION BIT-IDENTIQUE (tas 2, Task 1) : mêmes opérations, même ordre,
 * mêmes constantes. Le cran TENU entre en paramètre et le cran RETENU sort par
 * `aimantCran`, ce qui permet à deux gestes qui ne se rencontrent jamais — la
 * rotation d'une sélection, la rotation d'une forme cristallisée — de partager
 * l'algorithme sans partager la variable. Deux copies de l'hystérésis auraient
 * divergé au premier réglage appliqué à une seule (leçon n°66).
 */
function aimanterDepuis(ang: number, cranTenu: number | null): number {
  if (cranTenu !== null) {
    const e = ang - cranTenu
    if ((e < 0 ? -e : e) <= ROT_AIMANT_SORTIE) {
      aimantCran = cranTenu
      return cranTenu
    }
  }
  const cran = Math.round(ang / CRAN_15) * CRAN_15
  const d = ang - cran
  if ((d < 0 ? -d : d) <= ROT_AIMANT_ENTREE) {
    aimantCran = cran
    return cran
  }
  aimantCran = null
  return ang
}

/** L'aimant de la BOÎTE DE TRANSFORMATION — le porteur d'état d'origine, et
 * ses deux appelants (`boxrot`, `rotate`) n'ont pas changé d'une ligne. */
function aimanterAngle(ang: number): number {
  const a = aimanterDepuis(ang, xRotCran)
  xRotCran = aimantCran
  return a
}

/** Le MÊME aimant, sur le cran de QUICKSHAPE — un second porteur, jamais un
 * second algorithme. Les deux gestes s'excluent (l'un tient une sélection,
 * l'autre tient un trait en cours), mais partager la variable ferait qu'une
 * forme relâchée sur un cran collerait la rotation suivante d'une sélection. */
function aimanterQuickShape(ang: number): number {
  const a = aimanterDepuis(ang, qsRotCran)
  qsRotCran = aimantCran
  return a
}
```

Et déclarer, juste sous `xRotCran` (~`:2760`) :

```ts
/** Cran de rotation TENU par l'aimant pendant l'édition d'une forme
 * cristallisée (radians), `null` = libre. Séparé de `xRotCran` : voir
 * `aimanterQuickShape`. Remis à `null` sur CHAQUE sortie du trait
 * (leçon n°49) — un cran qui survivrait à son geste collerait le suivant. */
let qsRotCran: number | null = null
```

⚠️ Vérifier avant d'écrire : `grep -n "ROT_AIMANT_ENTREE\|ROT_AIMANT_SORTIE\|CRAN_15" src/main.ts` — les trois constantes doivent rester déclarées où elles sont, au-dessus de `aimanterDepuis`.

- [ ] **Step 7 : cranter la ligne, aimanter la rotation**

Dans la branche d'édition de forme (`src/main.ts`, ~`:16879`), remplacer la branche `line` :

```ts
    if (st.kind === 'line') {
      /**
       * ⇧ (ou Ctrl) = CRANS DE 15° SUR L'ANGLE — la convention 3E du dépôt,
       * la même que `boxrot` et `rotate` (`main.ts`, deux `Math.round(ang /
       * CRAN_15) * CRAN_15`). Une ligne cristallisée n'avait jusqu'ici AUCUN
       * modificateur : la mettre à l'horizontale demandait une main parfaite.
       *
       * ⚠️ C'EST L'ANGLE QUI EST CRANTÉ, PAS LE POINT. La longueur du geste est
       * conservée et l'extrémité tourne autour de l'ancre : projeter la pointe
       * sur la droite cranté (l'autre implémentation possible) raccourcirait la
       * ligne à mesure qu'on s'écarte du cran, ce qui donne l'impression que la
       * forme rétrécit quand on tient ⇧.
       *
       * Le modificateur est lu sur l'ÉVÉNEMENT, jamais latché au posé : il
       * s'applique et se retire en cours de geste, comme ⇧/⌥ du marquee et ⌥ du
       * cutter. Le prix est nul — cette branche sort par `return` bien avant le
       * code d'ingestion, donc rien n'est ajouté au tracé ordinaire.
       *
       * Longueur nulle gardée explicitement : `atan2(0, 0)` rend 0, donc une
       * pointe revenue exactement sur l'ancre sauterait à l'horizontale.
       */
      let lx = e.clientX
      let ly = e.clientY
      if (e.shiftKey || e.ctrlKey) {
        const dx = lx - st.x0
        const dy = ly - st.y0
        const l = Math.hypot(dx, dy)
        if (l > 0) {
          const a = Math.round(Math.atan2(dy, dx) / CRAN_15) * CRAN_15
          lx = st.x0 + Math.cos(a) * l
          ly = st.y0 + Math.sin(a) * l
        }
      }
      livePoints = linePoints(st.x0, st.y0, lx, ly, st.press)
    } else if (st.kind === 'poly' || st.kind === 'arc') {
```

Puis, dans la branche `poly`/`arc`, juste après `rot = st.rotBase + (a - st.rotStart)` (~`:16899`) :

```ts
        // AIMANT DOUX sur l'angle, et seulement sous `magnetisme` — la même
        // condition qu'aux deux sites de la boîte de transformation
        // (`main.ts`, `else if (magnetisme) ang = aimanterAngle(ang)`). Éteint
        // par défaut : cette tranche ne change AUCUN comportement que Reda n'a
        // pas allumé lui-même.
        if (magnetisme) rot = aimanterQuickShape(rot)
        st.rot = rot
```
(la ligne `st.rot = rot` existe déjà : l'aimant s'insère **avant** elle, sinon `st.rot` porterait l'angle libre et l'aimant serait sans effet à la frame suivante.)

Et dans la branche ellipse (~`:16932`), même geste :

```ts
      let rot = st.rotBase + (a - st.rotStart)
      if (magnetisme) rot = aimanterQuickShape(rot)
      st.rot = rot
      livePoints = ellipsePoints(st.ex, st.ey, st.curRx, st.curRy, st.a0, st.dir, st.press, st.rot)
```

- [ ] **Step 8 : ranger le cran à CHAQUE sortie du geste (leçon n°49)**

`qsRotCran` est un état transitoire de geste. Il meurt exactement là où `shapeState` meurt :

```bash
grep -n "shapeState = null" src/main.ts
```

Attendu : **TROIS occurrences** (relevées au scan : `:6621` la réinitialisation de geste, `:16735` le posé, `:17718` la fin de trait). `abortGestures` n'en est pas une quatrième — elle passe par `cancelStroke`. Ajouter `qsRotCran = null` à **chacune des trois**, et nulle part ailleurs : les deux meurent ensemble.

⚠️ **TROIS, ET LA TASK 4 DIRA TROIS AUSSI** (ruling 7). Annoncer un compte différent d'une tranche à l'autre ferait chercher à un implémenteur une ligne qui n'existe pas — et il en inventerait une. Un cran laissé armé ferait coller la première rotation du geste suivant, ce qui est exactement le genre de défaut qui ne se voit qu'à la main.

- [ ] **Step 9 : rejouer le banc — les crans mordent, le reste ne bouge pas**

```bash
npm run build
ENCRE_URL=http://localhost:5174 npm run banc:qs-modif
ENCRE_URL=http://localhost:5174 npm run banc:quickshape
ENCRE_URL=http://localhost:5174 npm run banc:primitives
ENCRE_URL=http://localhost:5174 npm run banc:selection-marquee
```

Attendu : `banc:qs-modif` **6 cas verts, 1 contre-preuve qui tombe, 1 non joué, code 3** ; les trois autres bancs **au même bilan qu'au Step 3**. Toute variation de `banc:primitives` ou `banc:selection-marquee` signale que le diff a débordé sur la géométrie : relire, ne jamais re-capturer un témoin.

- [ ] **Step 10 : auto-checklist, garde, commit**

Auto-checklist des 6 classes (`docs/protocole-modif.md` §2), en écrivant la réponse et pas seulement la coche :
- **Unités (n°50)** : `CRAN_15` est en radians, `Math.atan2` rend des radians, `e.clientX/Y` sont des px ÉCRAN et `st.x0/y0` aussi (l'édition de forme travaille en px écran, cf. `linePoints(st.x0, st.y0, e.clientX, …)` d'origine) — les deux membres de chaque comparaison sont dans la même unité.
- **État transitoire (n°49)** : `qsRotCran` — ses sorties sont exactement celles de `shapeState`, listées au Step 8.
- **TDZ (n°11)** : `qsRotCran` et `aimantCran` sont déclarés en tête de module, avant `tools.install`.
- **Boucle de fond (n°33)** : aucune cuisson ni recuisson touchée.
- **Fondu et geste (n°47)** : rien n'apparaît ni ne se déplace ; le ruban vif est réécrit comme avant.
- **Vérité document vs rendu (n°48)** : le banc lit `strokes[]`, jamais un pixel.

Puis la garde, **en bloquant**, avec le prompt-type du §4 adapté :

> Relis UNIQUEMENT le diff non committé (`git diff -- src/ bancs/`). Contexte : la branche `line` de l'édition de forme cristallisée lit désormais ⇧ pour cranter son angle à 15° ; l'aimant de rotation a été extrait de son état (`aimanterDepuis`) pour servir deux porteurs (`xRotCran`, `qsRotCran`) sans être recopié. Pour chaque état transitoire ajouté : liste les branches qui l'écrivent et celles qui le remettent à `null`. Pour chaque comparaison numérique nouvelle : donne l'unité des deux membres. Vérifie que l'extraction de `aimanterAngle` est bit-identique (mêmes opérations, même ordre). Vérifie les interdits du chemin pointeur→pixel. Réponds par une liste fichier:ligne argumentée, ou « RAS ».

Verdict **RAS exigé**. Puis :

```bash
git add src/main.ts bancs/pilote.mjs bancs/banc-quickshape.mjs bancs/banc-qs-modificateurs.mjs package.json
git commit -m "$(cat <<'MSG'
QuickShape A7 — ⇧ crante l'angle d'une ligne cristallisée aux 15°, et l'aimant de rotation sert deux gestes sans être recopié

`aimanterAngle` est extraite en `aimanterDepuis(angle, cranTenu)` : même
algorithme, mêmes constantes, même ordre d'opérations, le cran retenu sortant
par une variable de module plutôt que par une allocation. Deux porteurs
d'état — `xRotCran` pour la boîte de transformation, `qsRotCran` pour la
forme cristallisée — au lieu de deux hystérésis qui auraient divergé.

La branche `line` de l'édition lit ⇧ (ou Ctrl) et crante l'ANGLE en gardant
la LONGUEUR du geste ; l'aimant doux ne mord sur la rotation d'une forme que
sous `magnetisme`, comme aux deux sites existants — rien ne change par défaut.

banc:qs-modif 6 OK · 1 contre-preuve qui tombe · 1 non joué (code 3) ;
banc:quickshape, banc:primitives et banc:selection-marquee inchangés.
gzip XXX,XX ko (référence du tas 2, budget +8 ko)

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01Ds85RCdcSpgcrgAW9AvUJF
MSG
)"
```

**Signaux pour le gate :** tracer une ligne, la laisser cristalliser, tenir ⇧ — la ligne doit sauter aux horizontales, verticales et diagonales et **garder sa longueur** ; relâcher ⇧ la rend libre au même instant. Avec le magnétisme allumé, la rotation d'un triangle ou d'une étoile doit « tenir » aux quinzièmes de tour sans vibrer au bord du seuil.

⚠️ **Une question de ressenti à porter au gate, et à ne pas trancher ici** (ruling 9) : la Task 11 fait de ⇧ **au posé** un tracé droit immédiat. Les deux tranches sont livrées toutes les deux, parce que la spec en fait deux items distincts (§ C.2.1 pour A7, § C.2.11 pour A8) sans arbitrage entre eux. La question pour Reda est donc : **« maintenant que ⇧ trace droit dès le posé, à quoi sert le cran de ⇧ sur une forme déjà cristallisée ? »** Si sa réponse est « à rien », c'est une tranche à retirer — et c'est le seul coût de l'avoir livrée.

---

## Task 2 (A6) : ⌥ contraint le cercle et le carré pendant l'édition

> **La demande explicite de Reda** (§ C.2.2, « créer des carrés »). Aujourd'hui ⇧ pendant l'édition d'une forme cristallisée **fait tourner**, il ne contraint pas (`src/main.ts:16889` pour poly/arc, `:16932` pour l'ellipse) : il n'existe aucun moyen d'obtenir un cercle exact ou un carré exact à partir d'une forme qui a mordu.
>
> **⌥ et pas ⇧+⌥** : ⇧ est pris par la rotation depuis la 8.6, et la Task 1 vient d'en faire aussi le cran de la ligne. ⌥ est libre **pendant** un geste — la pipette est ⌥+**clic**, donc ⌥ au POSÉ, jamais ⌥ en cours de tracé. Le dépôt a déjà tranché cette divergence par écrit (`src/main.ts:16862` : « ⌥ ne peut pas être tenu AU POSÉ : alt+clic est la pipette depuis l'étape 4 — divergence assumée »).
>
> **Où ⌥ mord, et où il ne mord PAS — dit franchement.** L'édition d'un `poly` ou d'un `arc` est **déjà une similitude isotrope** (un seul facteur `k`, `src/main.ts:16916`) : il n'y a rien à y contraindre, et y câbler ⌥ écrirait un modificateur incapable de mordre (leçon n°48). ⌥ agit donc sur exactement deux formes, les deux seules qui ont deux degrés de liberté indépendants : l'**ellipse** (deux rayons, `u` et `h`) et le **rectangle** (deux côtés). Le triangle, le quadrilatère oblique, le polygone régulier, l'étoile et l'arc n'en ont pas — et le plan le dit plutôt que de laisser l'utilisateur chercher.

**Files:**
- Modify: `src/quickshape.ts` — `ShapeResult` du variant `poly` gagne un champ optionnel `rect`, écrit par `regulariser` (~`:445`)
- Modify: `src/main.ts` — la branche ellipse (~`:16943`) et la branche poly (~`:16916`) lisent `e.altKey`
- Modify: `bancs/banc-qs-modificateurs.mjs` — les cas T2
- Vérifier : `npm run banc:quickshape` et `npm run banc:api` restent **verts**

**Interfaces:**
- Consumes de la Task 1 : `cristalliserPuisEditer`, `maintenirPointe`, `bougerPointe`.
- Consumes de `src/primitives.ts` : `rectPoints`, `tournerPoints`, `ellipsePoints`.
- Produces :
  ```ts
  // src/quickshape.ts — le variant `poly` gagne UN champ, optionnel.
  //   rect?: { cx: number; cy: number; w: number; h: number; rot: number }
  // Renseigné pour et seulement pour `forme: 'rectangle' | 'carre'` : ce sont
  // les paramètres que `regulariser` a déjà calculés pour appeler `rectPoints`,
  // et les jeter obligeait l'appelant à les re-dériver — donc à redevenir un
  // second producteur de rectangle (leçon n°66).
  ```

---

- [ ] **Step 1 : écrire les cas de banc de la Task 2, qui échouent**

Ajouter dans `bancs/banc-qs-modificateurs.mjs`, après les cas T1, ce bloc et ses deux gestes. **Un cercle** se trace comme dans `banc-quickshape` (assez de points pour que la simplification rende plus de 5 sommets, sinon le classifieur en fait un quadrilatère avant même de tester l'ellipse) ; **un rectangle** se trace par ses quatre côtés.

```js
    /* ═══════════════ T2 · ⌥ CONTRAINT le cercle et le carré ═══════════════ */

    /** Une ELLIPSE franchement allongée : 200 × 110, donc rx/ry = 1,82 — bien
     * au-delà de tout ce qu'une contrainte pourrait produire par hasard. */
    function ellipseGeste(cx, cy, rx, ry, n = 56) {
      const out = []
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2
        out.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, 0.5])
      }
      return out
    }

    /** Les DEUX rayons du dernier trait rangé, en px de dessin : demi-étendues
     * de sa boîte. Pour un cercle, les deux sont égaux ; pour l'ellipse
     * d'origine, ils sont dans un rapport de 1,82. */
    async function rayonsDuDernierTrait(page) {
      return page.evaluate(() => {
        const vivants = window.__encre.strokes.filter((s) => s && !s.deleted)
        const s = vivants[vivants.length - 1]
        if (!s) return null
        const p = s.points
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
        for (let i = 0; i < p.length; i += 3) {
          if (p[i] < x0) x0 = p[i]
          if (p[i] > x1) x1 = p[i]
          if (p[i + 1] < y0) y0 = p[i + 1]
          if (p[i + 1] > y1) y1 = p[i + 1]
        }
        return { rx: (x1 - x0) / 2, ry: (y1 - y0) / 2 }
      })
    }

    const ELL = { cx: 640, cy: 420, rx: 200, ry: 110 }

    // — l'ellipse mord, puis on tient ⌥ SANS bouger la pointe : elle devient
    //   un cercle. Le geste ne doit rien déplacer d'autre.
    await recharger(page)
    await choisirOutil(page, 'stylo')
    await geste(cdp, ellipseGeste(ELL.cx, ELL.cy, ELL.rx, ELL.ry), { sansRelache: true })
    await maintenirPointe(cdp, ELL.cx + ELL.rx, ELL.cy, MAINTIEN_MS)
    await frame(page, 2)
    const formeE = await page.evaluate(() => window.__encre.quickShapeVu())
    j.cas('prémisse · le maintien cristallise bien une ELLIPSE',
      'ellipse', String(formeE), formeE === 'ellipse')
    await bougerPointe(cdp, ELL.cx + ELL.rx, ELL.cy, { modif: { alt: true } })
    await frame(page, 2)
    await relacher(cdp, ELL.cx + ELL.rx, ELL.cy)
    await frame(page, 3)
    const rC = await rayonsDuDernierTrait(page)
    j.cas('⌥ · l’ellipse devient un CERCLE — les deux rayons sont égaux',
      'rx = ry à 0,5 px de dessin près',
      `rx ${rC.rx.toFixed(2)} · ry ${rC.ry.toFixed(2)} px de dessin`,
      Math.abs(rC.rx - rC.ry) <= 0.5)
    j.cas('⌥ · et le rayon est la MOYENNE des deux, pas le plus grand ni le plus petit',
      `${((ELL.rx + ELL.ry) / 2).toFixed(0)} px de dessin ± 3`,
      `${rC.rx.toFixed(2)} px de dessin`,
      Math.abs(rC.rx - (ELL.rx + ELL.ry) / 2) <= 3)

    // — SANS ⌥, l'ellipse reste allongée : la non-régression, mesurée.
    await recharger(page)
    await choisirOutil(page, 'stylo')
    await geste(cdp, ellipseGeste(ELL.cx, ELL.cy, ELL.rx, ELL.ry), { sansRelache: true })
    await maintenirPointe(cdp, ELL.cx + ELL.rx, ELL.cy, MAINTIEN_MS)
    await frame(page, 2)
    await relacher(cdp, ELL.cx + ELL.rx, ELL.cy)
    await frame(page, 3)
    const rL = await rayonsDuDernierTrait(page)
    j.cas('sans ⌥ · l’ellipse garde son allongement (rapport 1,82)',
      'rx / ry ≥ 1,6', `${(rL.rx / rL.ry).toFixed(3)}`, rL.rx / rL.ry >= 1.6)

    // — le RECTANGLE : 300 × 160, régularisé, puis contraint carré sous ⌥.
    function rectGeste(x0, y0, x1, y1, parCote = 14) {
      const coins = [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]
      const out = []
      for (let s = 0; s < 4; s++) {
        for (let i = 0; i < parCote; i++) {
          const u = i / parCote
          out.push([
            coins[s][0] + (coins[s + 1][0] - coins[s][0]) * u,
            coins[s][1] + (coins[s + 1][1] - coins[s][1]) * u,
            0.5,
          ])
        }
      }
      out.push([x0, y0, 0.5])
      return out
    }
    const RECT = { x0: 420, y0: 340, x1: 720, y1: 500 } // 300 × 160

    await recharger(page)
    await choisirOutil(page, 'stylo')
    await geste(cdp, rectGeste(RECT.x0, RECT.y0, RECT.x1, RECT.y1), { sansRelache: true })
    await maintenirPointe(cdp, RECT.x0, RECT.y0, MAINTIEN_MS)
    await frame(page, 2)
    const formeR = await page.evaluate(() => window.__encre.quickShapeVu())
    j.cas('prémisse · le maintien cristallise bien un RECTANGLE',
      'poly:rectangle', String(formeR), formeR === 'poly:rectangle')
    await bougerPointe(cdp, RECT.x0, RECT.y0, { modif: { alt: true } })
    await frame(page, 2)
    await relacher(cdp, RECT.x0, RECT.y0)
    await frame(page, 3)
    const rR = await rayonsDuDernierTrait(page)
    j.cas('⌥ · le rectangle devient un CARRÉ — largeur et hauteur égales',
      'largeur = hauteur à 0,5 px de dessin près',
      `${(rR.rx * 2).toFixed(2)} × ${(rR.ry * 2).toFixed(2)} px de dessin`,
      Math.abs(rR.rx - rR.ry) <= 0.5)

    /**
     * CONTRE-PREUVE — elle saborde l'INSTRUMENT (leçon n°104) et elle passe PAR
     * `rayonsDuDernierTrait` (ruling 12) : comparer deux nombres écrits à la
     * main ne prouverait que `Math.abs`. L'entrée fabriquée est l'ELLIPSE
     * ALLONGÉE que le cas « sans ⌥ » vient de poser — un trait réel, dont les
     * deux rayons sont dans un rapport de 1,82 — et l'oracle d'isotropie doit
     * la REFUSER. S'il l'acceptait, aucun des cas de contrainte ne prouverait
     * rien.
     */
    j.cas('contre-preuve · l’ellipse allongée, relue par l’oracle, DOIT échouer au test d’isotropie',
      'l’oracle voit rx = ry sur une ellipse 200 × 110',
      `rx ${rL.rx.toFixed(2)} · ry ${rL.ry.toFixed(2)} px de dessin`,
      Math.abs(rL.rx - rL.ry) <= 0.5, { contrePreuve: true })

    /**
     * NON JOUÉ, déclaré (leçon n°122) : ce banc mesure la BOÎTE de la forme,
     * pas ses angles. Un « carré » dont les quatre coins auraient dérivé de
     * quelques degrés aurait la même boîte. La preuve directe demanderait de
     * lire `shapeState.rect` — que `__encre` n'expose pas.
     */
    j.nonJoue('les quatre angles du carré valent exactement 90°',
      '`__encre` n’expose pas `shapeState.rect` — pour monter ce cas, publier une lecture seule à côté de `quickShapeVu()` et comparer les quatre angles internes des sommets lus par `sommetsDe(points, 4)`')
```

- [ ] **Step 2 : jouer le banc — les cas de ⌥ doivent ROUGIR**

```bash
ENCRE_URL=http://localhost:5174 npm run banc:qs-modif
```

Attendu : les quatre prémisses vertes, les cas « sans ⌥ » verts, et **les trois cas de ⌥ en échec** (l'ellipse reste allongée, le rectangle reste rectangle). Si une prémisse rougit, le geste ne cristallise pas la forme attendue : corriger le GESTE, jamais le seuil du classifieur.

- [ ] **Step 3 : `regulariser` garde les paramètres du rectangle qu'elle vient de calculer**

Dans `src/quickshape.ts`, élargir le variant `poly` de `ShapeResult` :

```ts
      forme: 'polyline' | 'triangle' | 'quad' | 'rectangle' | 'carre' | 'polygone' | 'etoile'
      points: number[][]
      sommets: number[][]
      ferme: boolean
      press: number
      /**
       * LES PARAMÈTRES DU RECTANGLE, pour `forme: 'rectangle' | 'carre'` et
       * pour eux seuls — centre, côtés et orientation, en unités de l'appelant.
       *
       * ⚠️ ILS NE SONT PAS UN DOUBLON DE `sommets` : ce sont les nombres que
       * `regulariser` a DÉJÀ calculés pour appeler `rectPoints`, et les jeter
       * obligerait tout consommateur qui veut contraindre la forme (le carré
       * sous ⌥) à les re-dériver de quatre points — c'est-à-dire à réécrire une
       * boîte orientée, donc à redevenir un second producteur de rectangle
       * (leçon n°66). Une forme qui SAIT ce qu'elle est le dit ; elle ne laisse
       * pas ses lecteurs le deviner.
       */
      rect?: { cx: number; cy: number; w: number; h: number; rot: number }
```

Puis, dans `regulariser`, au retour du cas `m === 4` régularisé (~`:445`), ajouter le champ — **sans toucher à `points` ni à `sommets`**, dont l'empreinte est un témoin :

```ts
    return {
      kind: 'poly', forme: estCarre ? 'carre' : 'rectangle',
      points: pts, sommets: sommetsDe(pts, 4), ferme: true, press,
      rect: { cx, cy, w, h, rot },
    }
```

⚠️ `w` et `h` sont réaffectés juste au-dessus quand `estCarre` est vrai (`const c = (w + h) / 2; w = c; h = c`) : le champ porte donc les côtés **effectivement dessinés**, pas ceux d'avant l'égalisation. C'est ce que le consommateur veut — il doit pouvoir reconstruire la même forme.

- [ ] **Step 4 : ⌥ pendant l'édition — le cercle et le carré**

Dans `src/main.ts`, branche ellipse (~`:16943`), remplacer le bloc `else` du redimensionnement :

```ts
    } else {
      st.rotating = false
      const dyv = e.clientY - st.snapY
      const dxv = e.clientX - st.snapX
      const u = Math.exp(-dyv / 250) // monter = agrandir, descendre = rétrécir
      /**
       * ⌥ = CERCLE PARFAIT (A6). Le canal HORIZONTAL — celui qui élargit et
       * aplatit — est COURT-CIRCUITÉ, pas neutralisé : sous ⌥ on ne calcule pas
       * `h` du tout, et les deux rayons partent du MÊME nombre. Écrire
       * `h = 1` aurait laissé `rx * u * 1` et `ry * (u / 1)` produire deux
       * rayons différents dès que l'ellipse d'origine était allongée — c'est-
       * à-dire tout le temps (leçon n°76 : le neutre est un court-circuit,
       * jamais une machinerie réglée à zéro).
       *
       * Le rayon est la MOYENNE des deux rayons d'origine : prendre le plus
       * grand ferait grossir la forme au moment où on la contraint, prendre le
       * plus petit la ferait rétrécir. La moyenne garde l'aire du même ordre,
       * donc la forme reste où la main l'a laissée.
       *
       * `st.rx` / `st.ry` sont la BASE et ne sont jamais mutés : relâcher ⌥
       * rend l'ellipse d'origine mise à l'échelle courante, au même instant.
       */
      if (e.altKey) {
        const r = Math.max(4, ((st.rx + st.ry) / 2) * u)
        st.curRx = r
        st.curRy = r
      } else {
        const h = Math.exp(dxv / 350) // droite = élargir, gauche = aplatir
        st.curRx = Math.max(4, st.rx * u * h)
        st.curRy = Math.max(4, st.ry * (u / h))
      }
      livePoints = ellipsePoints(st.ex, st.ey, st.curRx, st.curRy, st.a0, st.dir, st.press, st.rot)
    }
```

Puis, dans la branche `poly`/`arc`, **juste avant** la boucle de similitude qui écrit `out` (~`:16916`), insérer le cas du carré :

```ts
      /**
       * ⌥ = CARRÉ PARFAIT (A6), et seulement pour un rectangle — la seule
       * forme de cette branche qui ait deux degrés de liberté. Un triangle, un
       * arc, un polygone régulier et une étoile n'en ont qu'un : leur édition
       * EST déjà une similitude isotrope, et y câbler ⌥ écrirait un
       * modificateur qui ne pourrait pas mordre (leçon n°48).
       *
       * LA GÉOMÉTRIE VIENT DE `src/primitives.ts`, comme partout : `rectPoints`
       * puis `tournerPoints`, exactement les deux fonctions que `regulariser` a
       * employées pour construire la forme. Aucun point n'est calculé ici.
       *
       * Le centre est `st.cx0/cy0` — le centroïde, celui autour duquel la voie
       * SANS ⌥ tourne et met à l'échelle — et non `st.rect.cx/cy`, qui en
       * diffère de la fraction que le point de fermeture de `polyPoints` ajoute
       * au barycentre. Les deux voies partagent donc leur centre : tenir puis
       * relâcher ⌥ ne fait pas sauter la forme.
       */
      const r = st.kind === 'poly' ? st.rect : undefined
      if (e.altKey && r !== undefined) {
        const c = ((r.w + r.h) / 2) * k
        livePoints = tournerPoints(
          rectPoints(st.cx0 - c / 2, st.cy0 - c / 2, st.cx0 + c / 2, st.cy0 + c / 2, st.press),
          st.cx0, st.cy0, r.rot + rot,
        )
        liveDirty = true
        return
      }
```

⚠️ Compléter l'import en tête de `src/main.ts` : `rectPoints` et `tournerPoints` viennent de `./primitives`. Vérifier par `grep -n "from './primitives'" src/main.ts` que les deux y sont, et les ajouter à l'import existant sinon — **jamais un second import du même module**.

- [ ] **Step 5 : rejouer les bancs**

```bash
npm run build
ENCRE_URL=http://localhost:5174 npm run banc:qs-modif
ENCRE_URL=http://localhost:5174 npm run banc:quickshape
ENCRE_URL=http://localhost:5174 npm run banc:api
```

Attendu : `banc:qs-modif` **12 cas verts, 2 contre-preuves qui tombent, 2 non joués, code 3** ; `banc:quickshape` et `banc:api` **au bilan inchangé** — l'ajout d'un champ optionnel à `ShapeResult` ne touche ni `points` ni `sommets`, donc aucune empreinte ne bouge. Si `banc:api` rougit, c'est qu'un consommateur de `ShapeResult` énumérait ses clés : le lire avant de conclure.

- [ ] **Step 6 : auto-checklist, garde, commit**

Auto-checklist — les points qui mordent ici :
- **Unités (n°50)** : `st.rx`, `st.ry`, `r.w`, `r.h`, `st.cx0/cy0` sont tous en px ÉCRAN (l'édition de forme travaille en px écran de bout en bout) ; `k` et `u` sont des rapports sans unité ; `r.rot` et `rot` sont des radians. Aucune addition d'unités différentes.
- **État transitoire (n°49)** : `st.rect` vit dans `shapeState`, qui est déjà remis à `null` à toutes les sorties (vérifié en Task 1 Step 8) — aucun état neuf.
- **Vérité document vs rendu (n°48)** : le banc mesure `strokes[].points`.

Garde en bloquant, prompt-type adapté au diff (« ⌥ contraint l'ellipse en cercle et le rectangle en carré pendant l'édition d'une forme cristallisée ; `ShapeResult.poly` gagne un champ optionnel `rect` »). RAS exigé.

```bash
git add src/quickshape.ts src/main.ts bancs/banc-qs-modificateurs.mjs
git commit -m "QuickShape A6 — ⌥ contraint le cercle et le carré pendant l'édition, et la forme régularisée garde les paramètres qu'elle a déjà calculés"
```

Le corps du message dit : où ⌥ mord (ellipse, rectangle) et où il ne mord pas (triangle, arc, polygone, étoile — déjà isotropes), le champ `rect` et sa raison (ne pas re-dériver une boîte orientée dans `main.ts`), le bilan du banc et le gzip.

**Signaux pour le gate :** tracer un ovale, le laisser mordre, tenir ⌥ — il devient un cercle sans se déplacer ni changer de taille ; relâcher le rend ovale au même instant. Idem avec un rectangle tracé à la main : ⌥ l'égalise en carré, en gardant son orientation. Un triangle ou une étoile ne réagissent pas à ⌥, et c'est voulu.

---

## Task 3 (A15) : le texte annonce qu'il se pose en contour — pendant qu'on tape

> **Constat n°13 de Reda** : « le texte se déforme après validation — il se vectorise de manière très sale ». Le registre l'a tranché : ce n'est pas un bug, le texte est posé en **contours** (8.7), les glyphes pleins sont la 8.8 reportée avec son chiffre. « Le défaut réel est que **rien ne le prévient avant** » (`docs/gate-manuel-constats.md:52-56`).
>
> **Ce que le § F ne savait pas.** La phrase existe déjà : `index.html:4936` dit « Un bloc de texte se pose en **contours** : chaque lettre devient des traits ordinaires… ». Mais elle vit dans `#tx-vide`, et `majPanneau` **masque `#tx-vide` dès qu'une composition s'ouvre** (`corps.style.display` / `vide.style.display`, `src/texte.ts`). Autrement dit : elle est lue par qui n'a pas encore de texte, et elle disparaît exactement au moment où on tape. C'est ce trou-là que cette tranche ferme, et rien d'autre — aucun moteur, aucun glyphe.
>
> **Un seul producteur pour la phrase.** `phrase()` (`src/texte.ts:2216`) est déjà « CE QUI CLOCHE, en une phrase, avec un seul producteur pour les deux consommateurs (le panneau et le toast du posé), sinon les deux finiraient par ne plus dire la même chose ». L'annonce entre **dans cette fonction**, jamais à côté.

**Files:**
- Modify: `src/texte.ts` — `phrase()` (~`:2216`) et le toast de `poserLeBloc()` (~`:1712`)
- Modify: `bancs/banc-texte.mjs` — les cas A15
- Vérifier : `npm run banc:texte` et `npm run banc:texte-colonne` restent verts sur leurs cas existants

**Interfaces:**
- Consumes : `texteOps` (`src/texte.ts:2436`) — `pretes`, `reset`, `ouvrir`, `taper`, `poser` ; le DOM `#tx-note` (`index.html:5019`).
- Produces : rien de typé. Le contrat est textuel et le banc l'assertionne : la note du panneau **contient le mot « contour »** dès le premier caractère tapé, et le toast de pose le redit une fois.

---

- [ ] **Step 1 : écrire les cas de banc, qui échouent**

Ajouter à `bancs/banc-texte.mjs`, dans un bloc nommé, en réutilisant le pilotage par `texteOps` déjà employé par ce banc (~`:208`) :

```js
    /* ═══════════ A15 · l'annonce du CONTOUR, avant la pose ═══════════ */
    /**
     * L'ORACLE EST LE TEXTE QUE L'UTILISATEUR PEUT LIRE À CET INSTANT, donc le
     * `textContent` du nœud VISIBLE — pas la chaîne rendue par une fonction.
     * Une phrase juste écrite dans un panneau masqué ne prévient personne,
     * et c'est précisément le défaut que cette tranche corrige : le tester sur
     * la fonction et non sur le DOM le laisserait passer une seconde fois.
     */
    const noteLue = () => page.evaluate(() => {
      const n = document.getElementById('tx-note')
      const vide = document.getElementById('tx-vide')
      const corps = document.getElementById('tx-corps')
      const visible = (el) => el !== null && getComputedStyle(el).display !== 'none'
      return {
        note: n === null ? null : n.textContent,
        noteVisible: visible(n),
        videVisible: visible(vide),
        corpsVisible: visible(corps),
      }
    })

    await page.evaluate(async () => {
      const E = window.__encre
      await E.texteOps.pretes()
      E.texteOps.reset()
      E.texteOps.ouvrir(300, 500)
      E.texteOps.taper('Bonjour')
    })
    await frame(page, 2)
    const lu = await noteLue()

    j.cas('prémisse · la composition est ouverte, donc `#tx-vide` est masqué',
      'corps visible, vide masqué',
      `corps ${lu.corpsVisible} · vide ${lu.videVisible}`,
      lu.corpsVisible === true && lu.videVisible === false)
    j.cas('A15 · pendant la frappe, la note VISIBLE annonce le CONTOUR',
      'la note contient « contour »',
      lu.noteVisible ? `« ${String(lu.note).slice(0, 90)}… »` : 'note MASQUÉE',
      lu.noteVisible === true && /contour/i.test(String(lu.note)))
    j.cas('A15 · elle dit aussi ce que ça n’est PAS (des lettres pleines)',
      'la note contient « plein »',
      `« ${String(lu.note).slice(0, 120)}… »`,
      /plein/i.test(String(lu.note)))

    // Le toast de POSE le redit une fois — la dernière occasion de le lire.
    await page.evaluate(() => window.__encre.texteOps.poser())
    await frame(page, 2)
    const toast = await page.evaluate(() => document.getElementById('toast')?.textContent ?? '')
    j.cas('A15 · le message de pose redit en quoi le texte a été posé',
      'le toast contient « contour »', `« ${toast} »`, /contour/i.test(toast))

    /**
     * CONTRE-PREUVE — elle saborde l'INSTRUMENT (leçon n°104) et elle passe PAR
     * `noteLue()` (ruling 12), pas par une chaîne littérale : on FERME la
     * composition (le panneau retombe alors sur `#tx-vide`, dont la note n'est
     * plus celle qu'on teste) et on exige de l'oracle qu'il rende
     * `noteVisible: false` pour `#tx-note`. S'il rendait « visible » sur un
     * nœud masqué, tous les cas ci-dessus seraient verts sans rien prouver —
     * c'est exactement le défaut que cette tranche corrige.
     */
    await page.evaluate(() => window.__encre.texteOps.annuler())
    await frame(page, 2)
    const ferme = await noteLue()
    j.cas('contre-preuve · composition fermée, l’oracle DOIT voir la note du corps masquée',
      'l’oracle voit encore la note du corps visible',
      `noteVisible ${ferme.noteVisible} · corpsVisible ${ferme.corpsVisible}`,
      ferme.corpsVisible === true, { contrePreuve: true })
```

- [ ] **Step 2 : jouer — les trois cas A15 doivent rougir**

```bash
ENCRE_URL=http://localhost:5174 npm run banc:texte
```

Attendu **avant le correctif** : la prémisse verte (la composition masque bien `#tx-vide`), et les cas A15 en échec — la note visible commence aujourd'hui par « Inter Regular, 48 px de dessin, contour de 2 px » : elle contient bien « contour », mais **au milieu d'une fiche technique** et sans jamais dire ce que ça n'est pas. Si le premier cas passe déjà, remplacer son oracle par le début de la phrase : c'est la **place** de l'annonce qui est en cause, pas sa présence.

- [ ] **Step 3 : l'annonce ouvre la phrase**

Dans `src/texte.ts`, dans `phrase()`, remplacer la chaîne de retour du cas nominal :

```ts
  return (
    // A15 (constat n°13) — L'ANNONCE VIENT EN TÊTE, avant la fiche technique.
    // Elle était écrite dans `#tx-vide`, que `majPanneau` masque dès qu'une
    // composition s'ouvre : elle ne prévenait donc que ceux qui n'avaient pas
    // encore de texte. Ce que Reda a vu (« il se vectorise de manière très
    // sale ») n'est pas un défaut de rendu, c'est le CONTOUR de la 8.7 —
    // annoncé après coup par le bandeau, jamais avant. Un refus muet est
    // indiscernable d'un bug (leçon n°64) ; un refus annoncé APRÈS l'est
    // presque autant.
    `Posé en CONTOURS — chaque lettre devient des traits, pas des lettres pleines. ` +
    `${p.famille} ${p.style}, ${etat.taille} px de dessin, contour de ${etat.epaisseur} px. ` +
    `${composition.texte.length} caractère${composition.texte.length > 1 ? 's' : ''}, ` +
    `${mise.lignes.length} ligne${mise.lignes.length > 1 ? 's' : ''}, ${nGlyphes} glyphe${nGlyphes > 1 ? 's' : ''} ` +
    `— « Terminé » les pose en traits ordinaires (zoomables, gommables, exportables) et FIGE le bloc.` +
    (mal === null ? '' : ` ⚠️ ${mal}`)
  )
```

⚠️ **Ne pas toucher aux deux autres retours de `phrase()`** (composition nulle, polices non prêtes) : ils parlent d'autre chose, et `#tx-vide` porte déjà l'annonce dans le premier cas.

- [ ] **Step 4 : le toast de pose le redit une fois**

Dans `poserLeBloc()` (~`:1710`), le message de succès :

```ts
  hote?.toast(
    `Texte posé en contours — ${n} trait${n > 1 ? 's' : ''} (un seul ⌘Z les retire)` +
      (manquant === null ? '' : ` · ${manquant}`),
  )
```

Trois mots de plus, au seul endroit où l'utilisateur regarde forcément après avoir cliqué « Terminé ». C'est la dernière occasion de lire ce que le bloc est devenu.

- [ ] **Step 5 : rejouer et committer**

```bash
npm run build
ENCRE_URL=http://localhost:5174 npm run banc:texte
ENCRE_URL=http://localhost:5174 npm run banc:texte-colonne
```

Attendu : les quatre cas A15 verts, la contre-preuve qui tombe, **et tous les cas préexistants de `banc:texte` inchangés**. Si un cas ancien assertionne le texte exact du toast, il doit être mis à jour **et le message de commit doit le dire** : un banc qu'on ajuste sans l'annoncer est un banc qui cesse de prouver.

Auto-checklist (aucune classe ne mord vraiment ici : ni unité, ni état transitoire, ni boucle, ni rendu — le noter plutôt que de cocher à blanc), garde en bloquant, RAS exigé, puis :

```bash
git add src/texte.ts bancs/banc-texte.mjs
git commit -m "Texte A15 — l'annonce du contour ouvre la note du panneau et le message de pose : le constat n°13 était un refus annoncé trop tard"
```

**Signaux pour le gate :** ouvrir le panneau Texte, taper trois lettres — la première phrase de la note doit dire « Posé en CONTOURS — chaque lettre devient des traits, pas des lettres pleines », avant toute fiche technique. Cliquer « Terminé » : le bandeau le redit. Ce que Reda doit trancher au gate : est-ce que ça suffit, ou faut-il aussi un aperçu du rendu en contour dans la boîte de composition (ce qui serait une autre tranche).

---

## Task 4 (A11) : l'indicateur de cristallisation, et le rappel de sa sortie

> **Règle UX de Reda, prise en défaut.** QuickShape est aujourd'hui un état **sans indicateur** : la seule lecture est une sonde de debug (`__encre.quickShapeVu()`, `src/main.ts:25251`) et une ligne de l'overlay `d` (`src/debug.ts:277`). Rien côté utilisateur ne dit que le tracé de la main vient d'être **remplacé** — et c'est un geste destructif.
>
> **La sortie, elle, existe déjà** : Échap annule le trait en cours (`src/main.ts:22980`, constat D4, « une cristallisation QuickShape non voulue ne se défaisait qu'en terminant le trait qu'on sait faux »). Cette tranche ne l'invente pas — elle la **rend visible**, ce qui est la moitié manquante : une sortie que personne ne connaît n'est pas une sortie.
>
> **Un élément DOM dédié, jamais `xformAngleEl`.** La bulle de lecture d'angle existe (`showLecture`, `src/main.ts:15318`) et serait tentante, mais `hideLecture()` appelle `syncAngleBox()` : la réutiliser ferait toucher la barre de sélection à chaque fin de trait — un effet de bord hors sujet, et le constat n°31 interdit de rouvrir ces barres avant le verdict de Reda. On déclare donc `#qs-indic` dans `index.html`, sur le modèle exact de `#sans-sauvegarde` (`:1828`) : DOM et CSS déclarés, JS qui ne fait que basculer `hidden` — aucun style injecté par script.

**Files:**
- Modify: `index.html` — `#qs-indic` (DOM + CSS, motif de `#sans-sauvegarde`)
- Modify: `src/main.ts` — `montrerCristallisation` / `masquerCristallisation`, l'appel au moment où la forme mord (~`:19513`) et les sorties de geste
- Modify: `bancs/banc-qs-modificateurs.mjs` — les cas T4
- Modify: `index.html` — une ligne dans `#aide` (section Brosse) : « Échap pendant un trait — annuler le trait (et refuser une forme QuickShape) »

**Interfaces:**
- Consumes : `ShapeResult.kind` et `.forme` (`src/quickshape.ts`), `cancelStroke` (`src/main.ts:6577`).
- Produces :
  ```ts
  // src/main.ts
  /** Le libellé de chaque forme, en français, pour l'indicateur ET pour rien
   * d'autre — un seul producteur de vocabulaire (leçon n°66). */
  const NOM_FORME: Readonly<Record<string, string>>
  function montrerCristallisation(r: ShapeResult): void
  function masquerCristallisation(): void
  ```

---

- [ ] **Step 1 : écrire les cas de banc, qui échouent**

Ajouter dans `bancs/banc-qs-modificateurs.mjs` :

```js
    /* ═══════════ T4 · l'INDICATEUR de cristallisation ═══════════ */
    /**
     * L'ORACLE EST CE QUE L'ŒIL PEUT LIRE : le nœud `#qs-indic`, son attribut
     * `hidden` et son texte. Une sonde qui dirait « la forme a mordu » ne
     * prouverait pas qu'un utilisateur le SAIT — et c'est tout l'objet de la
     * tranche (leçon n°64 : un succès indiscernable d'un échec est un bug).
     */
    const indic = () => page.evaluate(() => {
      const el = document.getElementById('qs-indic')
      if (el === null) return { present: false, visible: false, texte: null }
      return {
        present: true,
        visible: el.hidden === false && getComputedStyle(el).display !== 'none',
        texte: el.textContent,
      }
    })

    await recharger(page)
    await choisirOutil(page, 'stylo')
    const avant = await indic()
    j.cas('au repos · l’indicateur est ABSENT de l’écran',
      'masqué', `présent ${avant.present} · visible ${avant.visible}`,
      avant.present === true && avant.visible === false)

    await geste(cdp, traceDeLigne(), { sansRelache: true })
    await maintenirPointe(cdp, LIGNE.x1, LIGNE.y1, MAINTIEN_MS)
    await frame(page, 2)
    const pendant = await indic()
    j.cas('quand la forme MORD · l’indicateur se montre et NOMME la forme',
      'visible, contient « Ligne »', `visible ${pendant.visible} · « ${pendant.texte} »`,
      pendant.visible === true && /ligne/i.test(String(pendant.texte)))
    j.cas('… et il rappelle la SORTIE (règle UX : jamais d’état sans sortie)',
      'contient « Échap »', `« ${pendant.texte} »`, /échap/i.test(String(pendant.texte)))

    // ÉCHAP refuse la forme ET le trait : c'est la sortie du constat D4.
    const nAvant = await page.evaluate(() =>
      window.__encre.strokes.filter((s) => s && !s.deleted).length)
    await page.keyboard.press('Escape')
    await frame(page, 3)
    const apresEchap = await indic()
    const nApres = await page.evaluate(() =>
      window.__encre.strokes.filter((s) => s && !s.deleted).length)
    j.cas('Échap · l’indicateur disparaît',
      'masqué', `visible ${apresEchap.visible}`, apresEchap.visible === false)
    j.cas('Échap · et AUCUN trait n’est rangé (le tracé est refusé, pas figé)',
      `${nAvant} trait(s) vivants`, `${nApres} trait(s) vivants`, nApres === nAvant)

    // RELÂCHÉ NOMINAL : l'indicateur meurt aussi avec un geste qui réussit.
    await recharger(page)
    await choisirOutil(page, 'stylo')
    await cristalliserPuisEditer(page, cdp, { vers: null })
    const apresPose = await indic()
    j.cas('relâché nominal · l’indicateur disparaît aussi (leçon n°49 : toutes les sorties)',
      'masqué', `visible ${apresPose.visible}`, apresPose.visible === false)

    /**
     * CONTRE-PREUVE — elle saborde l'INSTRUMENT (leçon n°104) et elle passe PAR
     * `indic()` (ruling 12) : on MASQUE le nœud à la main (`el.hidden = true`)
     * alors qu'aucune sortie de geste n'est passée, puis on demande à l'oracle
     * de le voir visible. C'est la fonction même dont dépendent les six cas
     * ci-dessus qui est interrogée — un oracle qui rendrait « visible » sur un
     * nœud caché les rendrait tous verts sans rien prouver.
     */
    await page.evaluate(() => {
      const el = document.getElementById('qs-indic')
      if (el !== null) el.hidden = true
    })
    const masqueALaMain = await indic()
    j.cas('contre-preuve · nœud masqué à la main, l’oracle DOIT le voir masqué',
      'l’oracle rend « visible » sur un nœud caché',
      `présent ${masqueALaMain.present} · visible ${masqueALaMain.visible}`,
      masqueALaMain.visible === true, { contrePreuve: true })
```

- [ ] **Step 2 : jouer — tout ce qui touche `#qs-indic` doit rougir**

```bash
ENCRE_URL=http://localhost:5174 npm run banc:qs-modif
```

Attendu : le premier cas rouge (`présent false`), les deux cas de la cristallisation rouges, les cas de disparition **verts par accident** (un nœud absent n'est jamais visible) — et c'est exactement pourquoi la contre-preuve existe. Le noter : deux cas verts avant le correctif ne sont pas une preuve.

- [ ] **Step 3 : déclarer le nœud et son style dans `index.html`**

Sur le modèle exact de `#sans-sauvegarde` (`index.html:1828`) — même couloir, style déclaré, jamais injecté par JS. À placer dans le même bloc de feuille de style, et le nœud à côté de `#toast` :

```html
      /* INDICATEUR DE CRISTALLISATION (A11) — QuickShape est un geste
         DESTRUCTIF (la forme remplace le tracé de la main) et il n'avait
         jusqu'ici aucun signe visible : la règle UX de Reda interdit un état
         sans indicateur ni sortie. Même couloir que `#toast` et
         `#sans-sauvegarde`, mais EN HAUT : il parle d'un geste en cours, pas
         d'un événement passé, et il ne doit pas recouvrir le message de la
         dernière action. */
      #qs-indic {
        position: fixed;
        top: 12px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 40;
        padding: 6px 12px;
        border-radius: 999px;
        font: 500 12px/1.4 system-ui, sans-serif;
        background: var(--panneau);
        color: var(--texte);
        border: 1px solid var(--bord);
        box-shadow: 0 2px 10px rgb(0 0 0 / 0.25);
        pointer-events: none; /* il annonce, il ne se clique pas */
      }
      #qs-indic[hidden] {
        display: none !important;
      }
```

```html
    <div id="qs-indic" hidden></div>
```

⚠️ **Les trois jetons employés existent, vérifiés au scan** (ruling 4) : `--panneau` (`index.html:51`), `--texte` (`:63`), `--bord` (`:89`). Le jeton `--panneau-fond` **n'existe pas** — l'employer rendrait un badge transparent en thème clair, c'est-à-dire un indicateur invisible, l'inverse exact de la tranche. Si l'arbre a bougé, re-vérifier par `grep -n "\-\-panneau:\|--texte:\|--bord:" index.html` avant d'écrire.

- [ ] **Step 4 : montrer, nommer, et rappeler la sortie**

Dans `src/main.ts`, près de la déclaration de `shapeState` (~`:15960`) :

```ts
/**
 * LE NOM DE CHAQUE FORME, en français — un seul producteur de vocabulaire
 * (leçon n°66). Le jour où une septième forme entre au classifieur, `tsc` ne
 * dira rien : la table retombe donc sur un libellé neutre plutôt que sur
 * `undefined`, et le banc lit le libellé, pas la clef.
 */
const NOM_FORME: Readonly<Record<string, string>> = {
  line: 'Ligne',
  ellipse: 'Ellipse',
  arc: 'Arc',
  'poly:polyline': 'Polyligne',
  'poly:triangle': 'Triangle',
  'poly:quad': 'Quadrilatère',
  'poly:rectangle': 'Rectangle',
  'poly:carre': 'Carré',
  'poly:polygone': 'Polygone',
  'poly:etoile': 'Étoile',
}
const qsIndicEl = document.getElementById('qs-indic') as HTMLDivElement | null

/**
 * LA FORME VIENT DE MORDRE, ET ON LE DIT (A11).
 *
 * Appelée UNE FOIS PAR GESTE, depuis le ticker, à l'instant précis où
 * `quickShaped` passe à vrai — jamais par frame, jamais par `pointermove`.
 * Deux écritures DOM par trait cristallisé, sur un nœud déclaré dans
 * `index.html` : aucun style n'est fabriqué ici.
 *
 * Le texte porte les DEUX choses qu'un état doit porter (règle UX de Reda) :
 * ce qu'il est, et comment on en sort. Échap annulait déjà le trait en cours
 * depuis le constat D4 — personne ne le savait.
 */
function montrerCristallisation(r: ShapeResult): void {
  if (qsIndicEl === null) return
  const cle = r.kind === 'poly' ? `poly:${r.forme}` : r.kind
  qsIndicEl.textContent = `${NOM_FORME[cle] ?? 'Forme'} — Échap pour garder le tracé de la main`
  qsIndicEl.hidden = false
}

/** ET IL MEURT AVEC SON GESTE (leçon n°49) : les TROIS sorties de `shapeState`,
 * et il n'y en a pas de quatrième — `abortGestures` passe par `cancelStroke`. */
function masquerCristallisation(): void {
  if (qsIndicEl !== null) qsIndicEl.hidden = true
}
```

Puis, dans le ticker (~`:19516`), à l'intérieur du `if (shaped)` :

```ts
    if (shaped) {
      livePoints = shaped.points
      montrerCristallisation(shaped)
      shapeState = { ... }   // inchangé
      liveDirty = true
    }
```

⚠️ **DANS le `if (shaped)`, jamais avant** : `quickShaped` passe à vrai même quand le classifieur ne reconnaît rien (c'est le verrou du constat D3, `__encre.quickShapeVerrou()`). Annoncer une forme qui n'existe pas serait pire que se taire.

- [ ] **Step 5 : les TROIS sorties (leçon n°49, ruling 7)**

L'indicateur meurt exactement là où `shapeState` meurt — **aux trois mêmes lignes que `qsRotCran` de la Task 1**, et il n'y en a pas une quatrième :

```bash
grep -n "shapeState = null" src/main.ts
```

Attendu : **TROIS occurrences** (relevées au scan : `:6621` la réinitialisation de geste, `:16735` le posé du geste suivant, `:17718` la fin de trait). `abortGestures`, Échap et le second doigt n'en sont pas d'autres : ils passent tous par `cancelStroke`. Ajouter `masquerCristallisation()` à **chacune des trois**.

⚠️ **Le message de commit dit TROIS**, pas « toutes » et pas « quatre » : un compte annoncé faux enverrait le prochain implémenteur chercher une ligne qui n'existe pas, et il en inventerait une.

Et ajouter la ligne d'aide-mémoire dans `index.html`, section « Brosse » de `#aide` :

```html
            <dt>Échap</dt>
            <dd>Pendant un trait : annuler le trait — c'est aussi la façon de
              refuser une forme QuickShape qui vient de mordre</dd>
```

- [ ] **Step 6 : rejouer, garde, commit**

```bash
npm run build
ENCRE_URL=http://localhost:5174 npm run banc:qs-modif
ENCRE_URL=http://localhost:5174 npm run banc:quickshape
```

Attendu : `banc:qs-modif` **19 cas verts, 3 contre-preuves qui tombent, 2 non joués, code 3** ; `banc:quickshape` inchangé.

Auto-checklist — la classe qui mord ici est **l'état transitoire (n°49)** : `#qs-indic` est un état d'interface porté par un geste, et le Step 5 en liste les sorties **exhaustivement**. Le noter en citant les lignes trouvées par le `grep`. Garde en bloquant avec le prompt-type §4 (« un indicateur DOM neuf apparaît pendant un geste : liste ses sorties, et dis lesquelles l'honorent »), RAS exigé.

```bash
git add index.html src/main.ts bancs/banc-qs-modificateurs.mjs
git commit -m "QuickShape A11 — la forme qui mord se voit et dit comment la refuser : un geste destructif n'avait aucun indicateur, seulement une sonde de debug"
```

**Signaux pour le gate :** tracer et tenir — une pastille apparaît en haut, nomme la forme et rappelle Échap ; taper Échap fait tout disparaître, tracé compris. Ce que Reda doit trancher : la pastille est-elle à la bonne place (elle partage le couloir haut avec la barre d'outils) et le mot « Échap pour garder le tracé de la main » est-il le bon, ou faut-il « Échap pour annuler » ?

---

## Task 5 (A12) : les seuils de QuickShape deviennent réglables, et sourcés

> **Leçon n°99, écrite pour ces deux chiffres-là.** `QS_MAINTIEN_MS = 1000` a une source depuis le 2026-08-19 (« ressenti Procreate ~1 s », décision de Reda). `QS_IMMOBILE_PX = 3` **dit lui-même qu'il n'en a pas** (`src/main.ts:15893-15899` : « valeur héritée, NON SOURCÉE : ni le handbook Procreate ni `docs/recherche-procreate.md` ne donnent de chiffre »). Deux constantes règlent un geste **destructif** — la forme cristallisée remplace le tracé de la main — et l'une d'elles est arbitraire.
>
> **Ce que cette tranche fait, et ce qu'elle ne fait pas.** Elle ne CHOISIT pas un meilleur chiffre : elle rend les deux réglables, avec le troisième réglage qui manquait (« désactiver QuickShape »), et laisse le ressenti de Reda trancher. Les valeurs d'usine sont **exactement** les constantes d'aujourd'hui : la tranche est neutre par construction pour qui n'ouvre jamais le panneau.
>
> **Le piège de chemin chaud, et sa réponse.** `quickShapeArme()` tourne dans le ticker **à chaque frame** tant qu'un trait est en cours (`src/main.ts:19513`). Y appeler `prefsCourantes()` allouerait un objet par frame (`{ ...valeurs }`, `src/prefs.ts:358`) — interdit. Les trois réglages sont donc **latchés au posé du trait**, comme `eraseScope` et `lassoMode` : une lecture par geste, zéro par frame. Et un geste garde le réglage qu'il avait au départ, ce qui est de toute façon la seule sémantique défendable.

**Files:**
- Modify: `src/prefs.ts` — `Prefs`, `USINE`, `DOMAINE`, trois accesseurs, le reflet du panneau, l'auto-test
- Modify: `src/main.ts` — trois latches lus au `pointerdown` (~`:16655`), lus par `quickShapeArme` et par le déclencheur
- Modify: `index.html` — trois réglages dans l'onglet Préférences du hub
- Modify: `bancs/banc-qs-modificateurs.mjs` — les cas T5
- Vérifier : `npm run banc:quickshape` reste vert (il grave `QS_MAINTIEN_MS = 1000`, qui reste l'usine)

**Interfaces:**
- Consumes : `reglerPref`, `prefsCourantes`, `enregistrerPrefs`, `prefsSelfTest` (`src/prefs.ts`).
- Produces :
  ```ts
  // src/prefs.ts — trois champs, donc trois lignes dans CHACUNE des trois
  // tables (`Prefs`, `USINE`, `DOMAINE`) : `Required<Prefs>` et
  // `Record<keyof Prefs, Domaine>` font que l'oubli d'une seule NE COMPILE PAS.
  //   qsMaintienMs: number        // usine 1000, domaine 300..3000 pas 50
  //   qsImmobilePx: number        // usine 3,    domaine 1..12    pas 1
  //   quickShape: 'actif' | 'inactif'   // usine 'actif'
  export function qsMaintienMs(): number
  export function qsImmobilePx(): number
  export function quickShapeActif(): boolean
  ```
  ```ts
  // src/main.ts — les latches, écrits au posé, lus par le ticker.
  let qsMaintienLatch: number
  let qsImmobileLatch: number
  let qsActifLatch: boolean
  ```

---

- [ ] **Step 1 : écrire les cas de banc, qui échouent**

Ajouter dans `bancs/banc-qs-modificateurs.mjs`. **La sonde de réglage est `__encre.prefsOps`** si elle existe ; sinon le banc règle par `localStorage` **puis recharge**, ce qui est le vrai chemin de relecture (`assurerCharge`) et ne demande aucune sonde neuve.

```js
    /* ═══════════ T5 · les seuils de QuickShape, réglés ═══════════ */
    /**
     * ON RÈGLE PAR LE DISQUE PUIS ON RECHARGE, et c'est le chemin RÉEL :
     * `assurerCharge()` lit `localStorage` à la première demande. Une sonde qui
     * écrirait `valeurs` en mémoire prouverait un chemin que l'utilisateur n'a
     * pas (doctrine des sondes complices : un banc ne doit jamais pouvoir
     * prouver un chemin qui n'existe pas pour la main).
     */
    async function reglerPrefs(page, patch) {
      await page.evaluate((p) => {
        const brut = localStorage.getItem('encre-prefs-v1')
        const obj = brut === null ? { v: 1 } : JSON.parse(brut)
        localStorage.setItem('encre-prefs-v1', JSON.stringify({ ...obj, ...p }))
      }, patch)
      await recharger(page)
      await choisirOutil(page, 'stylo')
    }

    // — QUICKSHAPE DÉSACTIVÉ : le maintien ne cristallise plus rien.
    await reglerPrefs(page, { quickShape: 'inactif' })
    await geste(cdp, traceDeLigne(), { sansRelache: true })
    await maintenirPointe(cdp, LIGNE.x1, LIGNE.y1, MAINTIEN_MS)
    await frame(page, 2)
    const vuOff = await page.evaluate(() => window.__encre.quickShapeVu())
    const verrouOff = await page.evaluate(() => window.__encre.quickShapeVerrou())
    await relacher(cdp, LIGNE.x1, LIGNE.y1)
    await frame(page, 3)
    j.cas('QuickShape désactivé · rien ne cristallise',
      'aucune forme', String(vuOff), vuOff === null)
    j.cas('QuickShape désactivé · et le geste n’est même pas VERROUILLÉ (le court-circuit est en amont)',
      'verrou faux', String(verrouOff), verrouOff === false)
    const ondule = await page.evaluate(() => {
      const v = window.__encre.strokes.filter((s) => s && !s.deleted)
      return v.length > 0 ? v[v.length - 1].points.length / 3 : 0
    })
    j.cas('QuickShape désactivé · le tracé de la main est rangé TEL QUEL (plus de 17 points)',
      '> 17 points', `${ondule} points`, ondule > 17)

    // — MAINTIEN RALLONGÉ : le même maintien ne suffit plus.
    await reglerPrefs(page, { quickShape: 'actif', qsMaintienMs: 3000 })
    await geste(cdp, traceDeLigne(), { sansRelache: true })
    await maintenirPointe(cdp, LIGNE.x1, LIGNE.y1, MAINTIEN_MS)
    await frame(page, 2)
    const vuLong = await page.evaluate(() => window.__encre.quickShapeVu())
    await relacher(cdp, LIGNE.x1, LIGNE.y1)
    await frame(page, 3)
    j.cas('maintien réglé à 3 000 ms · 1 360 ms ne suffisent plus',
      'aucune forme', String(vuLong), vuLong === null)

    // — RETOUR À L'USINE : le comportement d'avant la tranche, au geste près.
    await reglerPrefs(page, { qsMaintienMs: 1000 })
    await geste(cdp, traceDeLigne(), { sansRelache: true })
    await maintenirPointe(cdp, LIGNE.x1, LIGNE.y1, MAINTIEN_MS)
    await frame(page, 2)
    const vuUsine = await page.evaluate(() => window.__encre.quickShapeVu())
    await relacher(cdp, LIGNE.x1, LIGNE.y1)
    await frame(page, 3)
    j.cas('usine 1 000 ms · le comportement d’avant la tranche est retrouvé',
      'line', String(vuUsine), vuUsine === 'line')

    // — LA RELECTURE DÉFENSIVE, aux cinq régimes, par l'auto-test du module.
    // La sonde s'appelle `prefs`, pas `prefsSelfTest` (ruling 2) — relevée à
    // `main.ts:24597` : `prefs: (saboter = 0) => prefsSelfTest(saboter)`.
    const auto = await page.evaluate(() => window.__encre.prefs(0))
    j.cas('relecture défensive · l’auto-test des préférences passe en entier',
      '0 échec', `${auto.echecs} échec(s) sur ${auto.total}`, auto.echecs === 0)
    const sabote = await page.evaluate(() => window.__encre.prefs(1))
    j.cas('contre-preuve · SABOTÉ, l’auto-test doit tomber (sinon il ne teste rien)',
      'l’auto-test saboté passe', `${sabote.echecs} échec(s)`,
      sabote.echecs === 0, { contrePreuve: true })
```

⚠️ **La sonde EXISTE et s'appelle `prefs`** (ruling 2, relevé à `src/main.ts:24597` : `prefs: (saboter = 0) => prefsSelfTest(saboter)`). Ne pas en publier une seconde sous le nom de la fonction interne : un banc qui appelle `window.__encre.prefsSelfTest(0)` jette au premier cas, et **un banc qui jette ne rougit pas, il ne prouve rien**.

- [ ] **Step 2 : jouer — tous les cas T5 rougissent**

```bash
ENCRE_URL=http://localhost:5174 npm run banc:qs-modif
```

Attendu : les cinq cas T5 en échec (les préférences n'existent pas, donc rien ne change), la contre-preuve qui tombe, et **le cas « usine » vert par accident** — le noter.

- [ ] **Step 3 : les trois champs, dans les trois tables**

Dans `src/prefs.ts`, ajouter à `Prefs` :

```ts
  /**
   * QUICKSHAPE (A12) — les deux seuils qui règlent un geste DESTRUCTIF, et
   * l'interrupteur qui manquait.
   *
   * `qsMaintienMs` : combien de temps la pointe doit rester immobile avant que
   * la forme remplace le tracé. **Source de l'usine : décision de Reda,
   * 2026-08-19, « ressenti Procreate ~1 s ».** Domaine 300 à 3 000 ms : sous
   * 300 ms, une hésitation ordinaire de fin de trait déclencherait la
   * cristallisation (c'est le défaut que la décision de Reda a corrigé en
   * passant de 550 à 1 000) ; au-delà de 3 000 ms, le geste cesse d'être
   * tenable à la main.
   *
   * `qsImmobilePx` : de combien la pointe a le droit de trembler sans que le
   * chrono reparte, en px ÉCRAN. **VALEUR D'USINE HÉRITÉE, NON SOURCÉE**
   * (leçon n°99) — ni le handbook Procreate ni `docs/recherche-procreate.md`
   * n'en donnent : elle est reprise telle quelle et devient réglable, ce qui
   * est exactement ce qu'une constante sans source doit devenir. Domaine 1 à
   * 12 px : à 0 le moindre bruit du numériseur relancerait le chrono, au-delà
   * de 12 px la « pointe immobile » couvrirait un vrai déplacement.
   *
   * `quickShape` : ACTIF d'usine — la tranche ne retire rien à personne. Sa
   * sortie est ce qui manquait le plus : un geste destructif sans interrupteur.
   */
  qsMaintienMs: number
  qsImmobilePx: number
  quickShape: 'actif' | 'inactif'
```

à `USINE` :

```ts
  // Les CONSTANTES D'AUJOURD'HUI, recopiées sans être touchées : c'est ce qui
  // rend la tranche neutre par construction (même geste que `rafaleDelaiMs`).
  qsMaintienMs: 1000,
  qsImmobilePx: 3,
  quickShape: 'actif',
```

à `DOMAINE` :

```ts
  qsMaintienMs: { type: 'nombre', min: 300, max: 3000, pas: 50 },
  qsImmobilePx: { type: 'nombre', min: 1, max: 12, pas: 1 },
  quickShape: { type: 'choix', valeurs: ['actif', 'inactif'] },
```

et trois accesseurs, sur le modèle **exact** de `rafaleDelaiMs()` (`:392`) — un scalaire, jamais un objet :

```ts
/**
 * LES TROIS LECTEURS DE QUICKSHAPE (A12) — des SCALAIRES, et c'est une
 * contrainte de chemin chaud, pas un goût. `prefsCourantes()` rend une COPIE
 * de l'objet ; l'appeler depuis le ticker allouerait par frame. Ces trois-là
 * rendent un nombre ou un booléen derrière un `assurerCharge()` déjà passé.
 *
 * Leur appelant les lit UNE FOIS PAR GESTE, au posé — pas ici : c'est
 * `main.ts` qui latche, comme il latche déjà la portée de la gomme.
 */
export function qsMaintienMs(): number { assurerCharge(); return valeurs.qsMaintienMs }
export function qsImmobilePx(): number { assurerCharge(); return valeurs.qsImmobilePx }
export function quickShapeActif(): boolean { assurerCharge(); return valeurs.quickShape === 'actif' }
```

- [ ] **Step 4 : `main.ts` latche au posé, et lit les latches**

Remplacer les deux constantes (~`:15918`) par les trois latches, **en gardant le commentaire d'origine et sa source** (il documente maintenant l'USINE, et le dire) :

```ts
/**
 * LES SEUILS DE QUICKSHAPE, LATCHÉS AU POSÉ (A12) — leurs valeurs vivent
 * désormais dans les préférences (`src/prefs.ts`, `qsMaintienMs` /
 * `qsImmobilePx` / `quickShape`), avec leur source et leur domaine.
 *
 * ⚠️ LATCHÉS, ET C'EST UNE CONTRAINTE DE CHEMIN CHAUD. `quickShapeArme()`
 * tourne dans le ticker à CHAQUE frame tant qu'un trait est en cours ; y lire
 * les préférences ferait un appel par frame, et `prefsCourantes()` y ferait une
 * allocation par frame. Une lecture par GESTE, au posé — exactement le motif
 * de `eraseScope` et de `lassoMode`, et la même sémantique : un geste garde le
 * réglage qu'il avait au départ, même si un second doigt ouvre le panneau en
 * cours de route.
 */
let qsMaintienLatch = 1000
let qsImmobileLatch = 3
let qsActifLatch = true
```

Dans le `pointerdown` de dessin, à côté des deux horloges (~`:16655`, juste avant `lastInputT = performance.now()`) :

```ts
  // Les trois réglages de QuickShape pour CE geste — une lecture chacun, ici
  // et nulle part ailleurs (A12).
  qsActifLatch = quickShapeActif()
  qsMaintienLatch = qsMaintienMs()
  qsImmobileLatch = qsImmobilePx()
```

Dans `quickShapeArme()` (~`:16012`) : `now - lastInputT > qsMaintienLatch`.
Dans le `pointermove` (~`:16988`) : `> qsImmobileLatch`.
Dans le ticker (`grep -n "quickShapeArme()" src/main.ts`, ~`:19807`), **le court-circuit en TÊTE de la conjonction** :

```ts
  // `qsActifLatch` EN PREMIER (leçon n°76) : QuickShape éteint, la condition
  // sort sur une lecture de booléen — pas d'appel à `quickShapeArme()`, donc
  // pas de `performance.now()`, et le verrou de geste n'est jamais levé.
  //
  // ⚠️ `vifRuban === null` RESTE, ET IL EST ÉCRIT ICI EN TOUTES LETTRES
  // (ruling 1). C'est un garde du sous-projet 1, livré et commenté quatre
  // lignes plus haut : sans lui, un chemin SVG que l'API vient de poser au
  // rythme « vivant » se cristallise en ligne ou en ellipse parfaite, sans
  // qu'un mot le dise. Cette tranche ajoute un terme à la conjonction, elle
  // n'en retire aucun — et la spec ne demande nulle part d'y toucher (§ B.1
  // A12 ne parle que des seuils).
  if (qsActifLatch && drawing && vifRuban === null && !quickShaped && livePoints.length > 7 && quickShapeArme()) {
```

⚠️ Compléter l'import de `./prefs` en tête de `main.ts` — **jamais un second import du même module** (`grep -n "from './prefs'" src/main.ts`).

- [ ] **Step 5 : le panneau, et le piège du bouton « usine »**

Dans `index.html`, onglet Préférences, à côté de « Rafale d'annulation » (`:4557`), trois contrôles sur le motif exact des existants : deux `input[type=range]` avec leur `<b id="…-val">`, et un `radiogroup` à deux boutons `data-qs-choix` pour l'interrupteur. Chaque libellé **porte son unité** (leçons n°50, n°78) : « Maintien avant cristallisation **1000 ms** », « Tremblement toléré **3 px écran** ».

Dans `installPrefs`, les câbler sur le motif de `rafale` : `input` applique, `change` enregistre.

⚠️ **LE PIÈGE, et il est réel** : le bouton « Retour aux valeurs d'usine » (`:922`) écrit toutes les clefs puis appelle `refleter()`, **qui ne reflète que la rafale**. Trois curseurs neufs y resteraient figés sur l'ancienne valeur après un retour à l'usine — un panneau qui ment sur son propre modèle. `refleter()` doit donc refléter les trois. Le vérifier en jouant le geste : régler, taper « usine », lire les curseurs.

Et trois cas dans `prefsSelfTest`, sur le motif de ses cas 4-7 et 14-16 :

```ts
  // 17-20 : QUICKSHAPE (A12) — un nombre borné, un nombre sur grille, un choix.
  verifier('qsMaintien absent → usine', lu('{"v":1}').qsMaintienMs, 1000)
  verifier('qsMaintien sous la borne → borné', lu('{"v":1,"qsMaintienMs":10}').qsMaintienMs, 300)
  verifier('qsImmobile hors grille → sur grille', lu('{"v":1,"qsImmobilePx":4.6}').qsImmobilePx, 5)
  verifier('quickShape inconnu → usine', String(lu('{"v":1,"quickShape":"peut-être"}').quickShape), 'actif')
```

- [ ] **Step 6 : rejouer, garde, commit**

```bash
npm run build
ENCRE_URL=http://localhost:5174 npm run banc:qs-modif
ENCRE_URL=http://localhost:5174 npm run banc:quickshape
```

Attendu : `banc:qs-modif` **25 cas verts, 4 contre-preuves qui tombent, 2 non joués, code 3** ; `banc:quickshape` **inchangé** — il grave `QS_MAINTIEN_MS = 1000`, qui reste la valeur d'usine.

Auto-checklist — les classes qui mordent : **unités** (`qsImmobileLatch` est en px ÉCRAN, comparé à un `Math.hypot` de `clientX/Y`, donc même unité ; `qsMaintienLatch` en ms, comparé à un écart de `performance.now()`), **état transitoire** (les trois latches sont écrits à chaque posé, donc jamais périmés ; ils n'ont pas besoin d'être remis à zéro puisqu'ils ne sont lus que sous `drawing`), **TDZ** (les trois latches déclarés en tête de module). Garde en bloquant, RAS exigé.

```bash
git add src/prefs.ts src/main.ts index.html bancs/banc-qs-modificateurs.mjs
git commit -m "QuickShape A12 — les deux seuils et l'interrupteur passent aux préférences, latchés au posé : une constante non sourcée devient un réglage qui dit son domaine"
```

**Signaux pour le gate :** ouvrir Préférences, monter le maintien à 2 s — QuickShape cesse de mordre par surprise ; l'éteindre — le tracé de la main est toujours gardé tel quel. Ce que Reda doit trancher : 1 000 ms est-il le bon défaut maintenant qu'il peut comparer, et 3 px écran de tremblement est-il trop peu à la Wacom ?

---

## Task 6 (A20) : la gomme par niveau de zoom

> **La seule fonction d'Endless Paper conçue POUR le canvas infini** (§ B.4), et elle est absente de toutes nos vagues : `grep` sur `src/` ne rend rien. La portée de gomme existe **par calque** (`eraseScope`, `src/main.ts:7297`), jamais par échelle. Sur un canvas où l'on dessine à 10⁻⁶ et à 10⁶, passer la gomme en vue globale détruit du micro-détail **qu'on ne voit pas** — et l'undo ne le rend qu'à qui s'est aperçu de la perte.
>
> **Le motif B42, et il est nommé dans la spec** (§ D, dernière ligne) : « si la gomme gagne un filtre d'échelle, elle devra lire le zoom du NŒUD et non le zoom de caméra ». C'est déjà ce que fait `eraseAt` : `camera.ecranVersNoeud(px, py, nd)` pose `camera.vueZoom` **dans les unités de `nd`** (`src/camera.ts:601`), et le trait testé appartient à ce nœud. Le rapport `vueZoom / s.drawZoom` est donc légitime — c'est exactement celui d'`etendueEcran` (`src/main.ts:3706`), qui porte déjà l'avertissement « les deux se lisent du MÊME nœud ».
>
> **Chemin chaud.** `eraseAt` passe par `pointermove` (`src/main.ts:7378` le dit). Le filtre est donc : un booléen **latché au posé**, testé en tête ; puis, s'il est armé, **deux comparaisons de flottants** par candidat, placées **avant** `strokeHitAt` — le seul coût non trivial de la boucle. Éteint, la gomme retrouve son chemin d'avant **au bit**, et le banc le prouve contre un témoin.

**Files:**
- Modify: `src/tools.ts` — `eraserEchelle`, `setEraserEchelle`, sa relecture défensive, sa rangée de boutons
- Modify: `src/main.ts` — `ECHELLE_FACTEUR`, `echelleGomme` latché au posé (~`:16250`), le filtre dans les **deux** branches d'`eraseAt` (~`:7995` et ~`:8060`)
- Create: `bancs/banc-gomme-echelle.mjs`, `bancs/ligne-de-base-gomme.json` (le témoin, **committé avec la tranche**)

⚠️ **`index.html` n'est PAS dans cette liste, et c'est un correctif** (ruling 3) : le modèle invoqué, `eraserScopeRow`, est **construit en JS** dans `src/tools.ts:1702-1723` (`className = 'reglage'`), pas déclaré dans `index.html`. La rangée d'échelle se construit au même endroit et de la même façon.
- Modify: `package.json` — `banc:gomme-echelle`, `banc:capture-gomme`

**Interfaces:**
- Consumes : `eraseScope`, `noeudsActifs()`, `camera.ecranVersNoeud`, `camera.vueZoom`, `StrokeRec.drawZoom`, `StrokeRec.thicknessLocked` (`src/types.ts:212`), `tools.eraserSize`.
- Produces :
  ```ts
  // src/tools.ts — même forme EXACTE que `eraserAllLayers` (`:1036`, `:3264`).
  eraserEchelle: boolean                     // false = toutes les échelles (le défaut)
  setEraserEchelle(cette: boolean): void     // SEUL écrivain, écrit le disque
  // src/main.ts
  /** 2³ — trois octaves de zoom. Voir son commentaire pour la source. */
  const ECHELLE_FACTEUR = 8
  let echelleGomme: boolean                  // latché au posé, comme `eraseScope`
  ```

---

- [ ] **Step 1 : écrire le banc et son mode CAPTURE**

Créer `bancs/banc-gomme-echelle.mjs`. Le neutre se mesure **contre un témoin**, jamais contre une attente (doctrine de `banc-etage.mjs`, reprise par `banc-primitives` et `banc-selection-marquee`) : un banc qui n'affirmerait « rien n'a bougé » que sur le build modifié ne saurait pas distinguer « identique » de « cassé des deux côtés ».

```js
/**
 * BANC — LA GOMME PAR NIVEAU DE ZOOM (A20).
 *
 * ═══════════════════ LES DEUX POLARITÉS (leçon n°117) ═══════════════════
 *
 * « Le filtre épargne » est vrai d'un filtre qui refuserait TOUT. Ce banc exige
 * donc les deux : ÉTEINT, la gomme efface exactement les mêmes ids qu'avant le
 * diff (témoin bit-identique) ; ALLUMÉ, elle épargne l'encre des échelles
 * voisines ET MORD toujours celle de l'échelle courante.
 *
 * ═══════════════════ L'ORACLE ═══════════════════
 *
 * Les IDS EFFACÉS, lus sur le DOCUMENT (`strokes[].deleted`) — jamais un pixel
 * (leçon n°48). Un id de différence = un trait de plus ou de moins détruit,
 * ce qui est exactement la grandeur qui compte pour un geste destructif.
 *
 * ═══════════════════ LE DOCUMENT DE MESURE ═══════════════════
 *
 * Trois familles de traits AU MÊME ENDROIT, tracées à trois zooms différents :
 * ×1 (l'échelle de gommage), ×64 (le micro-détail, 6 octaves plus fin) et
 * ×1/64 (le macro). C'est le cas d'usage exact d'Endless Paper : on dézoome, on
 * gomme large, et le détail invisible disparaît sans qu'on le sache.
 *
 * COMMENT ON LE JOUE, dans l'ordre :
 *   1. sur le build NU (le commit parent, `src` PROPRE) :
 *        npm run banc:capture-gomme    → écrit bancs/ligne-de-base-gomme.json
 *   2. après la tranche :
 *        npm run banc:gomme-echelle    → relit ce fichier et le diffe
 */
import { execSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { frame, geste, jouer, ouvrir } from './harnais.mjs'
import { choisirOutil, recharger } from './pilote.mjs'

// `fileURLToPath` et JAMAIS `.pathname` : le dépôt vit dans un chemin à
// ESPACES, et `%20` a déjà rendu un banc aveugle sur cinq cas (leçon n°128).
const FICHIER_BASE = fileURLToPath(new URL('./ligne-de-base-gomme.json', import.meta.url))
/** Le commit du relevé : le PARENT de cette tranche. À renseigner au relevé. */
const BASE_ATTENDUE = '________'

const identite = () => ({
  build: execSync('git rev-parse --short HEAD').toString().trim(),
  propre: execSync('git status --porcelain -- src').toString().trim() === '',
  quand: new Date().toISOString(),
})

/**
 * ⚠️ UN SEUL DOCUMENT, TROIS FAMILLES, UN SEUL PASSAGE DE GOMME (ruling 10).
 *
 * La première version de ce banc rechargeait la page entre chaque famille : un
 * document ne contenait alors JAMAIS qu'une seule échelle, et « le micro-détail
 * est épargné » se mesurait sur un document SANS encre de l'échelle courante —
 * c'est-à-dire sur un cas où un filtre qui refuserait TOUT serait vert lui
 * aussi. C'est précisément ce que la docstring ci-dessus s'engage à écarter
 * (leçon n°117, les deux polarités). Les trois familles vivent donc au MÊME
 * endroit, dans le MÊME document, et un seul coup de gomme les traverse toutes.
 *
 * `drawZoom` se fixe au moment du tracé : on règle donc le zoom AVANT chaque
 * famille, à la souris et par la façade — jamais en rechargeant.
 */
const ZOOMS = [
  { nom: 'micro (×64 — 6 octaves plus fin)', zoom: 64 },
  { nom: 'courant (×1)', zoom: 1 },
  { nom: 'macro (×1/64 — 6 octaves plus gros)', zoom: 1 / 64 },
]

/**
 * POSE UNE PROFONDEUR DE ZOOM ABSOLUE.
 *
 * ⚠️ La sonde s'appelle `allerA`, pas `camera.setZoom` (ruling 2) : `__encre`
 * expose `allerA(pose, instantane)` (`main.ts:23823`) et `zoomer(facteur)`
 * (`:23846`), et ce dernier est RELATIF (il compose un facteur). Pour poser un
 * zoom ABSOLU, c'est `allerA` — le même chemin que le saut vers un repère,
 * donc un chemin que l'utilisateur a. Vérifier les deux noms par
 * `grep -n "allerA:\|zoomer:" src/main.ts` avant de lancer.
 */
const poserZoom = (page, z) =>
  page.evaluate((k) => window.__encre.allerA({ x: 0, y: 0, zoom: k, angle: 0 }, true), z)

/** Le relevé, une seule fonction pour les deux côtés. `echelle` = le réglage
 * de la rangée « Échelle » de la gomme. */
async function relever({ echelle }) {
  const { page, cdp, fermer } = await ouvrir({ query: '?seed=0' })
  try {
    await choisirOutil(page, 'stylo')
    // ——— LES TROIS FAMILLES, dans le MÊME document ———
    const poses = {}
    for (const z of ZOOMS) {
      await poserZoom(page, z.zoom)
      await frame(page, 2)
      const avantFamille = await page.evaluate(() =>
        window.__encre.strokes.filter((s) => s && !s.deleted).map((s) => s.id))
      // Cinq traits courts, tous sous le futur passage de gomme. Les
      // coordonnées sont en px ÉCRAN et ne changent pas d'une famille à
      // l'autre : c'est le zoom qui change, donc l'échelle de l'encre.
      for (let i = 0; i < 5; i++) {
        const y = 380 + i * 12
        await geste(cdp, [[560, y, 0.5], [600, y, 0.5], [640, y, 0.5]], { type: 'mouse' })
      }
      await frame(page, 2)
      const apresFamille = await page.evaluate(() =>
        window.__encre.strokes.filter((s) => s && !s.deleted).map((s) => s.id))
      // À QUELLE FAMILLE APPARTIENT CHAQUE ID — sans ça, « épargné » ne
      // pourrait pas être attribué à une échelle plutôt qu'à une autre.
      poses[z.nom] = apresFamille.filter((id) => !avantFamille.includes(id))
    }
    // ——— LE ZOOM DE GOMMAGE : ×1, l'échelle de la famille « courante » ———
    await poserZoom(page, 1)
    await frame(page, 2)
    await choisirOutil(page, 'gomme')
    if (echelle) await page.click('#btn-gomme-echelle-cette')
    await frame(page, 2)
    const avant = await page.evaluate(() =>
      window.__encre.strokes.filter((s) => s && !s.deleted).map((s) => s.id).sort((a, b) => a - b))
    // ——— UN SEUL PASSAGE, qui traverse les trois familles à la fois ———
    await geste(cdp, [[540, 400, 0.5], [580, 410, 0.5], [660, 415, 0.5]], { type: 'mouse' })
    await frame(page, 3)
    const apres = await page.evaluate(() =>
      window.__encre.strokes.filter((s) => s && !s.deleted).map((s) => s.id).sort((a, b) => a - b))
    const efface = new Set(avant.filter((id) => !apres.includes(id)))
    const ids = {}
    for (const z of ZOOMS) {
      const miens = poses[z.nom] ?? []
      ids[z.nom] = {
        poses: miens.length,
        effaces: miens.filter((id) => efface.has(id)).join(','),
      }
    }
    return { ...identite(), ids }
  } finally {
    await fermer()
  }
}

/* ═══════════ MODE CAPTURE — `npm run banc:capture-gomme` ═══════════ */
if (process.argv.includes('--capture')) {
  const out = await relever({ echelle: false })
  writeFileSync(FICHIER_BASE, JSON.stringify(out, null, 1))
  console.log(`\n══ ligne de base ÉCRITE — ${FICHIER_BASE}`)
  console.log(`  build ${out.build} · arbre ${out.propre ? 'PROPRE' : '⚠️ MODIFIÉ'}`)
  console.log(`\n  → renseigne BASE_ATTENDUE = '${out.build}' dans bancs/banc-gomme-echelle.mjs`)
  process.exit(out.propre ? 0 : 1)
}

/* ═══════════════════════ MODE ORDINAIRE ═══════════════════════ */
const base = existsSync(FICHIER_BASE) ? JSON.parse(readFileSync(FICHIER_BASE, 'utf8')) : null

await jouer('BANC — la gomme par niveau de zoom (A20)', async (j) => {
  j.cas('prémisse · ligne de base présente, relevée sur le bon commit et sur un `src` PROPRE',
    `fichier présent · build ${BASE_ATTENDUE} · src propre au relevé`,
    base === null
      ? `ABSENT — joue « npm run banc:capture-gomme » sur ${BASE_ATTENDUE} nu`
      : `build ${base.build} · arbre ${base.propre ? 'propre' : '⚠️ MODIFIÉ'} · ${base.quand}`,
    base !== null && base.build === BASE_ATTENDUE && base.propre === true)

  /* ── LE NEUTRE : réglage ÉTEINT, la gomme d'avant, au bit ── */
  const neutre = await relever({ echelle: false })
  for (const cle of Object.keys(base?.ids ?? neutre.ids)) {
    const att = base === null ? null : base.ids[cle].effaces
    const obt = neutre.ids[cle]?.effaces ?? ''
    j.cas(`neutre · ${cle} — la gomme efface EXACTEMENT les mêmes ids qu’avant la tranche`,
      att === null ? '(pas de témoin)' : `${att.split(',').filter(Boolean).length} id(s)`,
      `${obt.split(',').filter(Boolean).length} id(s)`,
      att !== null && obt === att)
  }

  /* ── LE FILTRE : réglage ALLUMÉ, les deux polarités ── */
  const filtre = await relever({ echelle: true })
  const nEff = (c) => (filtre.ids[c]?.effaces ?? '').split(',').filter(Boolean).length
  const nPos = (c) => filtre.ids[c]?.poses ?? 0

  j.cas('filtre · l’encre de l’ÉCHELLE COURANTE est toujours mordue',
    '5 traits effacés sur 5', `${nEff(ZOOMS[1].nom)} sur ${nPos(ZOOMS[1].nom)}`,
    nEff(ZOOMS[1].nom) === 5)
  j.cas('filtre · le MICRO-DÉTAIL (6 octaves plus fin) est ÉPARGNÉ',
    '0 trait effacé', `${nEff(ZOOMS[0].nom)} sur ${nPos(ZOOMS[0].nom)}`,
    nEff(ZOOMS[0].nom) === 0)
  j.cas('filtre · le MACRO (6 octaves plus gros) est ÉPARGNÉ',
    '0 trait effacé', `${nEff(ZOOMS[2].nom)} sur ${nPos(ZOOMS[2].nom)}`,
    nEff(ZOOMS[2].nom) === 0)

  /**
   * CONTRE-PREUVE — elle saborde l'INSTRUMENT (leçon n°104) : on ampute une
   * liste d'ids du témoin et l'oracle du neutre doit le voir. Elle interroge la
   * capacité du banc à DÉTECTER un écart, jamais l'état de la gomme, donc elle
   * survit à tous les correctifs.
   */
  const ref = base === null ? '' : base.ids[ZOOMS[1].nom].effaces
  const ampute = ref.split(',').slice(1).join(',')
  j.cas('contre-preuve · une liste d’ids amputée DOIT faire tomber la comparaison du neutre',
    'l’oracle accepte une liste amputée', `${ampute.length} vs ${ref.length} caractères`,
    ampute === ref, { contrePreuve: true })

  /**
   * CE QUE CE BANC NE VOIT PAS, déclaré plutôt que tu (leçon n°122) : le COÛT
   * ajouté par `pointermove`. Les deux comparaisons du filtre sont trop petites
   * pour sortir du bruit d'un chronomètre de navigateur ; la preuve utile est
   * le compteur de traits qui ont payé `strokeHitAt`, que la gomme n'expose
   * pas aujourd'hui.
   */
  j.nonJoue('le filtre ne coûte rien de mesurable par `pointermove`',
    'la gomme n’a pas de compteur `candidats/payants` comme la lame (`__encre.lame()`) — pour monter ce cas, publier le même couple de compteurs dans `eraseAt` et comparer allumé/éteint sur 200 mouvements')
})
```

Ajouter dans `package.json` :

```json
    "banc:gomme-echelle": "node bancs/banc-gomme-echelle.mjs",
    "banc:capture-gomme": "node bancs/banc-gomme-echelle.mjs --capture"
```

⚠️ **Trois choses vérifiées au scan, à re-vérifier si l'arbre a bougé** : la sonde de zoom est `__encre.allerA(pose, instantane)` (`main.ts:23823`) — **`camera.setZoom` n'existe pas** (ruling 2), et `__encre.zoomer(facteur)` est relatif, donc inutilisable pour poser une profondeur absolue ; le bouton `#btn-gomme-echelle-cette` doit porter **exactement** l'id que le Step 3 lui donne en JS ; et `?seed=0` doit bien rendre un document VIDE (`grep -n "seed" src/seed.ts`).

- [ ] **Step 2 : relever la ligne de base sur l'arbre NU**

```bash
git status --porcelain -- src   # doit être VIDE
git rev-parse --short HEAD      # le commit à reporter dans BASE_ATTENDUE
ENCRE_URL=http://localhost:5174 npm run banc:capture-gomme
```

Attendu : `ligne de base ÉCRITE`, `arbre PROPRE`. Reporter le commit dans `BASE_ATTENDUE`, puis jouer le banc ordinaire : la prémisse verte, les trois cas du neutre verts, **les trois cas du filtre en échec** (le bouton n'existe pas encore — le clic jette, et le cas rougit en le disant).

- [ ] **Step 3 : le réglage, dans `tools.ts`, sur le motif exact de la portée**

`eraserAllLayers` (`src/tools.ts:1036`, `:3264-3295`) est le modèle : un champ, un seul écrivain qui écrit le disque, une relecture défensive qui retombe **du côté qui ne détruit rien**. Le recopier ligne pour ligne serait une seconde vérité ; l'imiter, c'est le contrat du dépôt.

```ts
  /**
   * PORTÉE D'ÉCHELLE DE LA GOMME (A20) — `false` = toutes les échelles,
   * c'est-à-dire TOUT le comportement d'avant la tranche.
   *
   * `true` = la gomme ne mord que l'encre tracée à moins de trois octaves de
   * zoom de l'échelle courante. C'est la seule fonction d'Endless Paper conçue
   * pour un canvas infini : sans elle, un coup de gomme donné en vue globale
   * détruit du micro-détail qu'on ne voit même pas.
   */
  eraserEchelle = false

  /** SEUL écrivain de la portée d'ÉCHELLE — les deux boutons et la relecture
   * du stockage passent par ici, donc l'indicateur ne peut pas diverger du
   * modèle (doctrine 4.9). Écriture disque immédiate : une bascule se tape,
   * elle ne se glisse pas. */
  setEraserEchelle(cette: boolean): void {
    this.eraserEchelle = cette
    this.saveEraserEchelle()
    this.refreshControls()
    this.changed()
  }
```

plus `saveEraserEchelle` / `loadEraserEchelle` sur le motif de `saveEraserScope` / `loadEraserScope` (clef `LS_ERASER_ECHELLE = 'encre-gomme-echelle-v1'`), avec le même commentaire de doute : **une valeur illisible retombe sur `false`**, c'est-à-dire du côté qui n'épargne rien de neuf et ne surprend personne — le doute ne doit jamais changer ce qu'un geste destructif atteint.

**LA RANGÉE SE CONSTRUIT EN JS, DANS `tools.ts`, JUSTE APRÈS `eraserScopeRow`** (ruling 3) — et non dans `index.html` : son modèle est bâti à l'exécution (`src/tools.ts:1702-1723`), avec `className = 'reglage'` et un `press(btn, …)` par bouton. Le recopier au bon endroit, c'est le contrat du dépôt ; l'écrire en HTML avec des classes inventées (`pop-rangée`, `pop-étiquette` — **aucune des deux n'existe**) donnerait une rangée non stylée.

```ts
    // ÉCHELLE DE LA GOMME (A20) — la rangée SŒUR de `eraserScopeRow` juste
    // au-dessus : même conteneur, même `className`, même idiome de bascule à
    // deux boutons dont l'ACTIF se voit par la feuille de style (leçon n°83,
    // jamais un fond en ligne).
    this.eraserEchelleRow = document.createElement('div')
    this.eraserEchelleRow.className = 'reglage'
    const echLab = document.createElement('label')
    echLab.textContent = 'Échelle'
    echLab.title = 'À quelles échelles de zoom la gomme mord'
    const echToutes = document.createElement('button')
    // ⚠️ DES IDS EXPLICITES, contrairement aux boutons de `eraserScopeRow` qui
    // n'en ont pas : le banc les CLIQUE, et un banc qui viserait par position
    // dans le DOM casserait au premier bouton inséré à côté.
    echToutes.id = 'btn-gomme-echelle-toutes'
    echToutes.textContent = 'Toutes'
    echToutes.title = 'La gomme efface l’encre de toutes les échelles (comportement par défaut)'
    const echCette = document.createElement('button')
    echCette.id = 'btn-gomme-echelle-cette'
    echCette.textContent = 'Cette échelle'
    echCette.title =
      'La gomme n’efface que l’encre tracée à moins de trois octaves de zoom de l’échelle courante — le détail plus fin et le décor plus gros sont épargnés'
    this.eraserEchelleButtons = [
      [echToutes, false],
      [echCette, true],
    ]
    for (const [btn, cette] of this.eraserEchelleButtons) {
      btn.style.cssText = 'flex:1;padding:4px 0;font-size:12px'
      press(btn, () => this.setEraserEchelle(cette))
    }
    this.eraserEchelleRow.append(echLab, echToutes, echCette)
    host.appendChild(this.eraserEchelleRow)
```

Et dans `refreshControls` (~`:3462`), à côté de la rangée de portée : `this.eraserEchelleRow.style.display = kind === 'eraser' ? '' : 'none'`, puis le reflet `btn.classList.toggle('actif', cette === this.eraserEchelle)` sur les deux boutons — exactement la boucle que `eraserScopeButtons` reçoit déjà.

- [ ] **Step 4 : le filtre, latché au posé et testé avant le hit-test**

Dans `src/main.ts`, près de `eraseScope` (~`:7297`) :

```ts
/**
 * FACTEUR D'ÉCHELLE DE LA GOMME (A20) — 8, c'est-à-dire **2³, trois octaves
 * de zoom** de part et d'autre de l'échelle courante.
 *
 * **Source du chiffre.** Un trait vu à trois octaves de son zoom de tracé
 * apparaît à un huitième de son épaisseur : une brosse de 4 px de dessin y
 * rend un demi-pixel écran. C'est exactement la frontière de visibilité que ce
 * dépôt emploie déjà ailleurs (`MARQUEE_ERR_PX`, `src/main.ts` : « un
 * demi-pixel : sous le pixel d'affichage, donc sous le rayon de la plus fine
 * brosse »). Au-delà, l'encre n'est plus quelque chose qu'on peut viser — et
 * détruire ce qu'on ne peut pas viser est précisément ce que ce filtre refuse.
 *
 * Écrit en FACTEUR et non en octaves parce que c'est ainsi qu'il est employé :
 * deux comparaisons de flottants, sans `Math.log2` — cette boucle tourne par
 * `pointermove` (leçon n°78 : la grandeur s'écrit dans l'unité où elle sert).
 */
const ECHELLE_FACTEUR = 8

/**
 * LE FILTRE D'ÉCHELLE EST-IL ARMÉ POUR CE GESTE ? — latché au posé, comme
 * `eraseScope` juste au-dessus et pour les trois mêmes raisons : une seule
 * vérité par coup de gomme, aucune lecture d'interface par `pointermove`, et
 * `false` comme COURT-CIRCUIT (leçon n°76) qui rend le chemin d'avant le diff.
 *
 * Remis à `false` sur CHAQUE sortie de geste, exactement là où `eraseScope`
 * retourne à `null` (leçon n°49).
 */
let echelleGomme = false
```

Au posé (`src/main.ts:16250`, la ligne qui latche déjà la portée) :

```ts
  eraseScope = tools.tool === 'eraser' ? porteeGomme() : null
  echelleGomme = tools.tool === 'eraser' && tools.eraserEchelle
```

Puis, dans `eraseAt`, **dans les DEUX branches** (leçon n°105 : « deux boucles, deux écritures, et elle se paie ici en une ligne plutôt qu'en une session »), après le rejet du verrou et **avant** `strokeHitAt` :

```ts
      /**
       * FILTRE D'ÉCHELLE (A20) — deux comparaisons, et elles sont placées ICI,
       * avant `strokeHitAt` : un candidat qui ne peut plus être mordu ne mérite
       * pas le seul coût par point non trivial de cette boucle (même
       * raisonnement que les trois rejets au-dessus).
       *
       * ⚠️ LES DEUX ZOOMS SORTENT DU MÊME NŒUD, et c'est toute la correction du
       * motif B42 : `camera.vueZoom` vient d'être posé par `ecranVersNoeud(px,
       * py, nd)` quelques lignes plus haut, et `s` appartient à l'index de ce
       * même `nd`. Leur rapport est donc sans unité et il a un sens — c'est le
       * même que celui d'`etendueEcran`. Lire `camera.zoom` (le zoom de CAMÉRA)
       * ferait comparer deux grandeurs de repères différents, ce que la leçon
       * n°50 interdit et ce que le B42 a déjà coûté une fois.
       *
       * ⚠️ LES TRAITS À ÉPAISSEUR VERROUILLÉE SONT TOUJOURS DANS LA PORTÉE :
       * `thicknessLocked` veut dire « ce trait garde son épaisseur À L'ÉCRAN
       * quel que soit le zoom » (`src/types.ts`), donc son `drawZoom` ne dit
       * plus rien de ce qu'on voit. Les filtrer sur un rapport qui ne les
       * décrit pas les ferait disparaître de la gomme sans raison lisible.
       */
      if (echelleGomme && !s.thicknessLocked) {
        const r = camera.vueZoom / s.drawZoom
        if (r > ECHELLE_FACTEUR || r < 1 / ECHELLE_FACTEUR) return
      }
```

⚠️ `camera.vueZoom` est relu **dans** le callback de `query` : vérifier qu'aucun appel intermédiaire ne l'a réécrit entre `ecranVersNoeud` et ce point (`camera.vueZoom` est réécrit par `ecranVersNoeud`, `noeudVersEcran` et `poserVue`). Le code d'origine capture déjà `rw` avant la boucle pour cette raison exacte : **capturer aussi le zoom**, `const zNd = camera.vueZoom`, à côté de `const rw = tools.eraserSize / camera.vueZoom`, et lire `zNd` dans le filtre. C'est la même précaution, au même endroit.

Et les sorties — **CINQ, pas trois** (ruling 6) :

```bash
grep -n "eraseScope = null" src/main.ts
```

Attendu : cinq occurrences, relevées au scan à `:6550`, `:7354`, `:17478`, `:17560`, `:17672`. Ajouter `echelleGomme = false` à **chacune**, et **regarder `:17478` de près avant d'écrire** : c'est l'échec de `planifierGomme` **en cours de geste** — une sortie de PORTÉE sans fin de geste, donc le seul site où l'on pourrait défendre que `echelleGomme` survive. Il ne le doit pas : ce bloc éteint aussi `liveIsErase` et appelle `finQuickShape()`, c'est-à-dire qu'il **referme le geste de gomme** même si la fonction ne s'appelle pas ainsi. Le message de commit dit **cinq**, et nomme le cas de `:17478` — un compte annoncé faux enverrait le prochain implémenteur en chercher un sixième.

- [ ] **Step 5 : rejouer — le neutre au bit, le filtre qui mord des deux côtés**

```bash
npm run build
ENCRE_URL=http://localhost:5174 npm run banc:gomme-echelle
ENCRE_URL=http://localhost:5174 npm run banc:gomme-ordre
ENCRE_URL=http://localhost:5174 npm run banc:gomme-destructive
ENCRE_URL=http://localhost:5174 npm run banc:verrou-gomme
```

Attendu : `banc:gomme-echelle` **7 cas verts, 1 contre-preuve qui tombe, 1 non joué, code 3** ; les trois autres bancs de gomme **inchangés**. Toute différence sur le neutre signale que le filtre s'exécute alors qu'il est éteint : relire le latch, et **ne jamais rejouer `banc:capture-gomme`** — ce serait effacer le témoin avec le défaut qu'il vient d'attraper.

- [ ] **Step 6 : auto-checklist, garde, commit**

Auto-checklist — les classes qui mordent :
- **Unités (n°50)** : `zNd` et `s.drawZoom` sont deux zooms **du même nœud** ; leur rapport est sans unité. `ECHELLE_FACTEUR` est ce rapport. Aucun px n'entre dans la comparaison.
- **État transitoire (n°49)** : `echelleGomme` — ses trois sorties sont celles d'`eraseScope`, listées au Step 4.
- **Vérité document vs rendu (n°48)** : le banc lit `strokes[].deleted`.
- **Chemin chaud** : deux comparaisons par candidat, sous un booléen faux par défaut, avant le seul appel coûteux de la boucle.

Garde en bloquant, avec la question explicite : « la gomme lit-elle le zoom du NŒUD du trait, ou celui de la caméra ? donne les deux lignes ». RAS exigé.

```bash
git add src/tools.ts src/main.ts index.html bancs/banc-gomme-echelle.mjs bancs/ligne-de-base-gomme.json package.json
git commit -m "Gomme A20 — un filtre d'échelle éteint par défaut : la gomme ne détruit plus le micro-détail invisible, et le zoom lu est celui du nœud"
```

**Signaux pour le gate :** dessiner un détail très fin à fort zoom, dézoomer, passer la gomme dessus — avec « Toutes », il disparaît ; avec « Cette échelle », il survit et seule l'encre de la vue courante s'efface. Ce que Reda doit trancher : trois octaves est-il la bonne largeur de fenêtre, et le réglage doit-il rester éteint par défaut ou devenir le défaut ?

---

## Task 7 (A27a) : la copie de secours survit à la session, et la suppression en prend une

> **Le mur n°7 de la vague 7, relu sur l'arbre d'aujourd'hui.** Le § F annonçait « écrire la nouvelle sauvegarde avant d'invalider l'ancienne ». Ce n'est plus le trou : l'autosave est **déjà tout-ou-rien** — une transaction IndexedDB unique (`src/persist.ts:1117`) dont l'échec **reprend le lot entier** (`tx.addEventListener('abort' | 'error', …)`, `:1163-1165`). Et la bascule de document prend **déjà** une copie `.encre` avant de fermer la base (`src/galerie.ts:734`).
>
> **Les deux trous réels, mesurés au code.** (1) `supprimerDoc` appelle `supprimerBase(e.base)` → `indexedDB.deleteDatabase` **sans aucune copie préalable** (`src/galerie.ts:889`) : c'est le seul geste de l'application qui détruit un document pour de bon, et il ne laisse rien derrière lui. (2) La copie de bascule vit **en mémoire de session** (`derniereCopie`, `src/main.ts:21155`) — l'onglet se ferme, elle disparaît, et le commentaire de `galerie.ts:52` l'assume explicitement pour la bascule (« le document quitté n'est pas détruit, il reste dans sa propre base »). Cet argument ne tient plus pour la suppression, qui détruit.
>
> **Ce que la tranche livre.** Une **base de secours** dédiée, `encre-secours`, à une seule entrée : la copie brute (store à store) de la base qu'on s'apprête à détruire, avec sa date, son nom et son compte d'enregistrements. Écrite **avant** `deleteDatabase`, jamais après. La sortie — restaurer ou jeter — est la Task 8 : sans elle, on aurait écrit un état sans sortie, ce que la règle UX de Reda interdit.

**Files:**
- Modify: `src/persist.ts` — `ecrireSecours`, `lireSecours`, `oublierSecours`, `infoSecours`
- Modify: `src/galerie.ts` — `supprimerDoc` prend une copie avant de détruire
- Modify: `src/main.ts` — la sonde de banc `__encre.secoursOps`, sur le motif de `texteOps` et de `guidesOps`
- Create: `bancs/banc-secours.mjs` ; Modify: `package.json` — `banc:secours`

**Interfaces:**
- Produces :
  ```ts
  // src/persist.ts — la base `encre-secours`, store `copies`, clef fixe 'courant'.
  export interface InfoSecours {
    base: string        // le nom de la base copiée
    nom: string         // le nom du document, tel que la Galerie l'affiche
    quand: number       // Date.now() de la copie
    traits: number      // enregistrements du store `strokes` — un COMPTE, pas une taille
  }
  /** Copie la base `base` dans la base de secours. Rend l'info écrite, ou jette. */
  export function ecrireSecours(base: string, nom: string): Promise<InfoSecours>
  /** L'info de la copie en réserve, ou `null` s'il n'y en a pas. */
  export function infoSecours(): Promise<InfoSecours | null>
  /** Réécrit la copie en réserve dans une base NEUVE `vers`. Rend le compte. */
  export function restaurerSecours(vers: string): Promise<{ traits: number }>
  /** Jette la copie. Appelée par la Task 8, jamais automatiquement. */
  export function oublierSecours(): Promise<void>
  ```
  ```ts
  // src/main.ts — LA SONDE DE BANC, produite par CETTE tâche (ruling 8) : le
  // squelette commun des bancs de persistance en dépend, et aucune autre tâche
  // ne la produit. Motif de `texteOps` (`src/texte.ts:2436`) et de `guidesOps`
  // (`src/main.ts`) : elle passe par LES MÊMES fonctions que l'interface,
  // jamais par un chemin parallèle — un banc ne doit pas pouvoir prouver un
  // chemin que l'utilisateur n'a pas.
  secoursOps: {
    info: () => Promise<InfoSecours | null>,
    oublier: () => Promise<void>,
  }
  ```

---

- [ ] **Step 1 : écrire le banc, SANS `?seed=`**

⚠️ **La persistance est COUPÉE en mode `?seed=`** (`CLAUDE.md`, et `galerieIndisponible('mode banc (?seed=), la persistance est coupée')`, `src/main.ts:21168`). Un banc de persistance joué sous `?seed=` mesurerait le vide et serait vert à tort. Celui-ci ouvre **sans query**, comme le second `jouer` de `bancs/banc-api.mjs`, et **range ce qu'il a créé** (leçon n°102).

Créer `bancs/banc-secours.mjs` avec, dans l'ordre :

1. **Prémisse** — la persistance est vivante : `__encre.ecriture()` (ou la sonde équivalente, à relever par `grep -n "ecriture:" src/main.ts`) dit que cet onglet détient le verrou d'écriture. Sans elle, tous les cas suivants seraient verts sur un document qui ne s'écrit pas.
2. **Prémisse** — aucune copie de secours en réserve au départ (`infoSecours()` rend `null`), sinon le cas 4 ne prouverait rien.
3. **Le geste** — créer un second document par la Galerie, y poser trois traits, revenir au premier, puis **supprimer** le second par le panneau (le vrai chemin : deux clics, comme l'utilisateur).
4. **L'oracle** — `infoSecours()` rend une copie qui nomme la base supprimée et compte **3 traits**. Le compte est la grandeur qui distingue « une copie » de « une copie du bon document ».
5. **La survie à la session** — `page.reload()`, puis `infoSecours()` **rend toujours** la copie. C'est la propriété que la copie en mémoire n'avait pas, et le seul cas qui la mesure.
6. **La contre-preuve** — elle saborde l'instrument : demander à l'oracle de trouver une copie **après** `oublierSecours()`. Si elle passe, `infoSecours` rend un objet fabriqué au lieu de lire le disque.
7. **Non joué, déclaré** — « la copie est fidèle au bit » : le banc compare un COMPTE, pas les octets ; monter le cas demanderait de relire les enregistrements des deux côtés, ce que `infoSecours` n'expose pas.
8. **Le rangement** — `oublierSecours()` et suppression du document de test, dans un `finally`.

- [ ] **Step 2 : jouer — les cas 4 à 6 rougissent**

```bash
ENCRE_URL=http://localhost:5174 npm run banc:secours
```

Attendu : les deux prémisses vertes, **les cas 4 et 5 en échec** (`infoSecours` n'existe pas), la contre-preuve qui tombe.

- [ ] **Step 3 : la base de secours dans `persist.ts`**

Une base à part, et c'est délibéré : la copie ne doit pas vivre dans la base qu'on s'apprête à détruire, ni dans l'index de la Galerie (qui peut lui-même être abîmé, cf. `alertesIndex`). Une base, un store `copies`, une clef fixe `'courant'` — **une seule copie en réserve**, et le dire : garder un historique de copies serait un second sujet (quotas, purge, UI) et cette tranche n'en promet pas.

La copie est **store à store**, brute, sans passer par le format `.encre` :

```ts
/**
 * COPIE BRUTE D'UNE BASE, store à store — et non un `.encre`.
 *
 * `copieSecurite()` de `main.ts` sérialise le document EN MÉMOIRE : elle ne
 * peut donc copier que le document OUVERT. La suppression, elle, détruit un
 * document qui n'est pas ouvert (la Galerie le refuse sur le courant), et il
 * n'existe aucun moyen d'en obtenir un `.encre` sans l'ouvrir — c'est-à-dire
 * sans faire, pour sauvegarder, exactement le geste risqué qu'on veut éviter.
 *
 * Une copie d'enregistrements bruts n'a pas ce problème et n'invente aucun
 * format : ce qui sort de `openCursor` rentre par `put`, et une base restaurée
 * est celle qui a été copiée. Le prix est nommé : la copie ne SAIT pas ce
 * qu'elle contient au-delà du compte d'enregistrements, et elle ne se relit
 * donc pas comme un document tant qu'elle n'est pas restaurée.
 */
```

Les quatre fonctions suivent le style défensif du module : chaque échec **se nomme** et laisse le document intact (`console.warn` + rejet), aucun `catch` muet.

⚠️ `ecrireSecours` **efface d'abord** l'ancienne copie, puis écrit la neuve, **dans la même transaction** — sinon un échec en cours d'écriture laisserait une réserve moitié ancienne moitié neuve, c'est-à-dire un document qui n'a jamais existé. C'est l'écriture vérifiée que la tranche promet, appliquée à la réserve elle-même.

- [ ] **Step 4 : la suppression copie avant de détruire**

Dans `src/galerie.ts`, `supprimerDoc`, **avant** l'appel à `supprimerBase` (~`:888`) :

```ts
    if (e.base !== '') {
      /**
       * A27 — LA COPIE AVANT LA DESTRUCTION, et c'est le seul geste de cette
       * application qui détruise un document pour de bon. La bascule prend déjà
       * une copie depuis la 7.4 ; la suppression, elle, appelait
       * `deleteDatabase` sans rien laisser derrière — le mur n°7 de la vague 7,
       * et la leçon n°36 a déjà coûté un trait à Reda.
       *
       * Un ÉCHEC DE COPIE ANNULE LA SUPPRESSION. C'est l'ordre qui fait la
       * garantie : détruire d'abord et copier ensuite serait une copie de ce
       * qui n'existe plus, et copier « au mieux » sans vérifier serait une
       * promesse qu'on ne tient pas.
       */
      try {
        await ecrireSecours(e.base, e.nom)
      } catch (err) {
        hote?.toast(
          `Suppression annulée — la copie de secours a échoué (${err instanceof Error ? err.message : String(err)})`,
        )
        return
      }
      const r = await supprimerBase(e.base)
      …
    }
```

⚠️ Le `finally` qui remet `occupe = false` doit couvrir ce chemin : vérifier que le `return` du `catch` est **dans** le `try` extérieur (~`:886`), sinon le panneau resterait grisé pour la session.

- [ ] **Step 5 : rejouer, garde, commit**

```bash
npm run build
ENCRE_URL=http://localhost:5174 npm run banc:secours
ENCRE_URL=http://localhost:5174 npm run banc:pannes
ENCRE_URL=http://localhost:5174 npm run banc:persistance-profonde
```

Attendu : `banc:secours` vert avec sa contre-preuve tombée et son non-joué (code 3) ; les deux bancs de persistance existants **inchangés**.

Auto-checklist — la classe qui mord : **vérité document vs état de rendu (n°48)** — le compte de traits de la copie se lit sur le store, jamais sur la vignette ni sur l'index de la Galerie, qui peuvent tous deux être périmés. Garde en bloquant, RAS exigé.

```bash
git add src/persist.ts src/galerie.ts bancs/banc-secours.mjs package.json
git commit -m "Persistance A27 — supprimer un document en prend d'abord une copie de secours sur DISQUE, et un échec de copie annule la suppression"
```

**Signaux pour le gate :** rien de visible encore — c'est la Task 8 qui montre la copie. Ce que Reda peut vérifier dès maintenant : supprimer un document de test et voir dans l'inspecteur que la base `encre-secours` existe et porte son compte.

---

## Task 8 (A27b) : la copie de secours a une sortie — restaurer, ou jeter

> **Une copie que personne ne voit n'est pas une sauvegarde**, c'est un état sans indicateur ni sortie — exactement ce que la règle UX de Reda interdit. La Task 7 a écrit la réserve ; celle-ci la rend visible et actionnable, et c'est la moitié qui compte pour l'utilisateur.

**Files:**
- Modify: `src/galerie.ts` — la ligne « Copie de secours » du panneau, avec ses deux boutons
- Modify: `bancs/banc-secours.mjs` — les cas de restauration
- Modify: `index.html` — le style de la ligne, sur le motif des lignes d'alerte de la Galerie (`alertesIndex`)

**Interfaces:**
- Consumes de la Task 7 : `infoSecours`, `restaurerSecours`, `oublierSecours`, `InfoSecours`.

---

- [ ] **Step 1 : les cas de banc, qui échouent**

Ajouter à `bancs/banc-secours.mjs`, après le rangement du cas précédent (donc **avant** le `finally`) :

1. Supprimer un document de test (le geste de la Task 7), rouvrir la Galerie.
2. **La ligne existe et NOMME le document** : le texte du nœud contient le nom du document supprimé et sa date. Un « une copie existe » nu ne dirait pas laquelle.
3. **Restaurer** : cliquer, puis le document réapparaît dans la liste **avec son compte de traits**. L'oracle est le compte, lu sur le document rouvert.
4. **Après restauration, la réserve est vide** — sinon un second « Restaurer » créerait un doublon silencieux.
5. **Jeter** demande une confirmation en deux temps, comme la suppression (`src/galerie.ts:636`, « Un second clic supprime définitivement ce document ») : un seul clic ne doit pas détruire la dernière copie d'un document détruit.
6. **Contre-preuve** : l'oracle du compte doit refuser un document restauré à zéro trait.

- [ ] **Step 2 : la ligne du panneau**

Dans `rendre()` de `src/galerie.ts`, au-dessus de la liste, une ligne qui n'apparaît **que** si `infoSecours()` a rendu quelque chose — jamais une ligne vide « aucune copie », qui serait du bruit permanent pour une fonction qui ne sert qu'après un accident :

```
  ⟲  Copie de secours — « Croquis du 3 septembre », 42 traits, il y a 4 minutes
     [ Restaurer dans un nouveau document ]   [ Jeter ]
```

« Restaurer **dans un nouveau document** » et pas « restaurer » : la base d'origine a été détruite, et réutiliser son nom ferait croire à un retour en arrière alors que c'est une **copie** qui revient. Le libellé dit ce qui va se passer.

⚠️ `infoSecours()` est **asynchrone** et `rendre()` est appelé à chaque frame de panneau : ne pas l'appeler depuis `rendre()`. Lire l'info **une fois** à l'ouverture du panneau (et après chaque suppression), la garder dans une variable de module `secoursConnu: InfoSecours | null`, et rendre depuis elle. Une lecture de base par rendu de liste serait exactement le genre de travail répété que ce dépôt refuse ailleurs.

- [ ] **Step 3 : rejouer, garde, commit**

```bash
npm run build
ENCRE_URL=http://localhost:5174 npm run banc:secours
ENCRE_URL=http://localhost:5174 npm run banc:vignettes
```

Auto-checklist — **état transitoire (n°49)** : `secoursConnu` est un cache d'interface ; lister qui l'invalide (ouverture du panneau, suppression, restauration, rejet) et vérifier que **chacun** le fait. Garde en bloquant, RAS exigé.

```bash
git add src/galerie.ts index.html bancs/banc-secours.mjs
git commit -m "Galerie A27 — la copie de secours se voit, se restaure dans un document neuf et se jette en deux temps : une réserve sans sortie n'est pas une sauvegarde"
```

**Signaux pour le gate :** supprimer un document, ouvrir la Galerie — la ligne de secours nomme ce qu'on vient de perdre et propose de le récupérer ; « Restaurer » le fait revenir sous un nom neuf. Ce que Reda doit trancher : la copie doit-elle aussi être prise avant un **import qui remplace** (7.3 la télécharge déjà, donc le geste existe sous une autre forme), et faut-il en garder plus d'une ?

---

## Task 9 (A18) : « Sélectionner le contenu » depuis le panneau Calques

> **Ce que le § F ne savait pas** (P13, « un geste qui sélectionne tous les traits du calque actif ») : ce geste **existe**. ⌘A sélectionne tout le calque actif (`toutSelectionner`, `src/main.ts:11716`, avec sa portée écrite noir sur blanc : « comme Procreate, la commande porte sur le calque, pas sur le document »), et « Même calque » sélectionne le contenu des calques d'une sélection existante (`selectionnerMeme('calque')`, `src/main.ts:18923`).
>
> **Ce qui manque vraiment**, et c'est le geste de Procreate : partir **du calque**, pas de la sélection. Taper un calque du panneau — n'importe lequel, pas seulement l'actif — et prendre son contenu. Aujourd'hui il faut d'abord l'activer, puis quitter le panneau, puis faire ⌘A. Trois gestes pour un.
>
> **Où l'entrée est posée, et pourquoi pas ailleurs.** Dans le **menu contextuel du calque** (`src/layerpanel.ts:325-362`), à côté de « Vider le calque » et « Remplir le calque » — les deux autres actions qui portent sur le contenu d'un calque désigné. **Pas** dans les deux barres de sélection : le constat n°31 est en attente du verdict de Reda et la spec l'interdit explicitement (§ D).

**Files:**
- Modify: `src/layerpanel.ts` — `onSelectContents(id)` dans `LayerPanelHooks` (~`:24`), un `menuItem` (~`:358`)
- Modify: `src/main.ts` — `selectionnerContenuCalque(id)` et son câblage au hook
- Modify: `bancs/banc-visee-calques.mjs` — les cas A18 (ce banc pilote déjà les calques)

**Interfaces:**
- Consumes : `stack.setActive`, `stack.isLocked`, `stack.effVisible`, `dansCalqueActif` (`src/main.ts:11710`), `clearSelection`, `tintSelected`, `snapshotGeom`, `syncSelectionBar`, `nTraits`, `toast`.
- Produces :
  ```ts
  // src/layerpanel.ts
  /** Sélectionne tous les traits du calque désigné (A18). */
  onSelectContents(id: number): void
  ```

---

- [ ] **Step 1 : les cas de banc, qui échouent**

Ajouter à `bancs/banc-visee-calques.mjs` un bloc A18. Trois calques, trois lots de traits, et **l'oracle est l'ensemble des ids sélectionnés**, lu par la sonde de sélection déjà employée par ce banc (`grep -n "selection" src/main.ts | grep __encre` pour le nom exact) :

1. **Le calque désigné n'est PAS l'actif** — c'est tout l'intérêt : la sélection prend son contenu et **le calque devient actif**, parce qu'une sélection qui porterait sur un calque non actif serait un état que la barre de sélection ne sait pas décrire.
2. **Les bandes de gomme en font partie**, comme pour ⌘A et « Même calque » (leçon n°53 : elles appartiennent au contenu du calque, et les laisser dehors ferait revenir les trous à la première suppression). Le compte le dit, comme le fait déjà `selectionnerMeme`.
3. **Un calque VERROUILLÉ est épargné et NOMMÉ** : le refus se dit, il ne se devine pas (leçon n°64). L'oracle est le texte du toast.
4. **Un calque VIDE le dit aussi** — « Ce calque est vide », le même message que ⌘A (`src/main.ts:11726`), et pas un silence.
5. **Contre-preuve** : l'oracle des ids doit refuser une liste amputée d'un élément.

- [ ] **Step 2 : le hook et l'entrée de menu**

Dans `src/layerpanel.ts`, ajouter au type :

```ts
  /**
   * SÉLECTIONNER LE CONTENU du calque (A18) — le « Select Layer Contents » de
   * Procreate. Le panneau ne sait pas ce qu'est un trait : il désigne un
   * calque, l'hôte fait le reste.
   */
  onSelectContents(id: number): void
```

et l'item, **avant** « Vider le calque » (l'ordre du menu va du moins destructif au plus destructif, et cette entrée ne détruit rien) :

```ts
  const selBtn = menuItem('Sélectionner le contenu', (id) => hooks.onSelectContents(id))
```

⚠️ Regarder ce que font `dupBtn`, `mergeBtn`, `lockBtn` du même bloc : plusieurs sont **grisés** selon l'état (`.disabled`). Griser celui-ci quand le calque est verrouillé serait cohérent **et** insuffisant — un bouton grisé sans explication est un refus muet. Le laisser cliquable et **dire** pourquoi il ne fait rien est le choix retenu, et le message du Step 3 le porte.

- [ ] **Step 3 : la fonction, dans `main.ts`**

À côté de `toutSelectionner` (~`:11716`), en réutilisant **son** prédicat plutôt qu'en écrivant un second :

```ts
/**
 * SÉLECTIONNER LE CONTENU D'UN CALQUE DÉSIGNÉ (A18) — le geste de Procreate,
 * qui part du calque et non de la sélection.
 *
 * ⚠️ IL ACTIVE LE CALQUE D'ABORD, et ce n'est pas un raccourci d'écriture :
 * `dansCalqueActif` — le prédicat de ⌘A, et le seul de ce fichier qui dise ce
 * qu'« appartenir au calque » veut dire — se lit sur `stack.activeId`. En
 * écrire un second qui prendrait un `id` en paramètre ferait deux définitions
 * de la même appartenance, et elles divergeraient au premier correctif appliqué
 * à une seule (leçon n°66). Activer d'abord est aussi ce que l'utilisateur
 * attend : une sélection qui porterait sur un calque non actif ne serait
 * descriptible par aucune barre.
 *
 * Le refus d'un calque verrouillé se DIT (leçon n°64) : un menu qui ne ferait
 * rien serait indiscernable d'un bug.
 */
function selectionnerContenuCalque(id: number): void {
  if (!stack.has(id)) return
  if (stack.isLocked(id)) {
    toast('Ce calque est verrouillé — déverrouille-le pour sélectionner son contenu')
    return
  }
  if (stack.activeId !== id) stack.setActive(id)
  toutSelectionner()
}
```

et le câblage, à l'endroit où les autres hooks du panneau sont fournis (`grep -n "onClear:" src/main.ts`) :

```ts
    onSelectContents: (id) => selectionnerContenuCalque(id),
```

⚠️ `stack.setActive` a des effets (`src/layers.ts:681`) : vérifier qu'il rafraîchit bien le panneau et la barre, sinon ajouter l'appel que les autres hooks font déjà après une activation — **le même**, jamais un second chemin.

- [ ] **Step 4 : rejouer, garde, commit**

```bash
npm run build
ENCRE_URL=http://localhost:5174 npm run banc:visee-calques
ENCRE_URL=http://localhost:5174 npm run banc:selection-marquee
```

Auto-checklist — **état transitoire (n°49)** : `toutSelectionner` appelle déjà `clearSelection`, qui range la teinte et la boîte ; rien de neuf n'est porté. **Vérité document (n°48)** : la sélection est comptée sur `strokes[]`.

Garde en bloquant, RAS exigé.

```bash
git add src/layerpanel.ts src/main.ts bancs/banc-visee-calques.mjs
git commit -m "Calques A18 — « Sélectionner le contenu » depuis le menu d'un calque : le geste partait de la sélection, il part maintenant du calque"
```

**Signaux pour le gate :** clic droit sur un calque qui n'est pas l'actif, « Sélectionner le contenu » — il devient actif et tout son contenu est pris, gommes comprises, avec le compte au bandeau. Sur un calque verrouillé, un message dit pourquoi rien ne se passe.

---

## Task 10 (A19) : les sélections nommées

> **Utile seule, indispensable au tas 3** (§ C.2.10). C'est la brique qui laisse un modèle désigner « la zone du toit » : sans elle, l'IA ne peut parler que de traits par leur numéro. Écartée nommément en vague 6 (`docs/vague6-tranches.md:143`) faute de temps, jamais pour une raison.
>
> **Ce qu'on enregistre : le POLYGONE, pas les ids.** `selLassoWorld` (`src/main.ts:2970`) porte déjà la frontière de la sélection **en coordonnées MONDE**, écrite par `selectByLasso` (`:9436-9443`) et reprojetée à chaque frame par `drawSelectionLasso`. Enregistrer ce polygone et le rejouer, c'est nommer une **zone** ; enregistrer des ids, ce serait nommer un jeu de traits qui n'existera plus après une découpe (les morceaux prennent des ids NEUFS, leçon n°61) ou un undo. Une zone rechargée attrape ce qui s'y trouve **maintenant** — ce qui est exactement ce qu'on attend de « la zone du toit ».
>
> **Une dette connue, à porter dans le code et pas seulement ici.** `selLassoWorld` **n'est pas décalé par le rite de rebasage** — le commentaire de `main.ts:9425-9434` le dit et l'a versé à `docs/dettes-zoom-phase2.md`. Une sélection nommée hérite donc du même défaut : après un rebasage, sa zone est décalée sous elle. Le module doit **enregistrer la pose de rebasage** avec le polygone et refuser de recharger une zone dont l'origine ne correspond plus, plutôt que de rendre une zone fausse en silence.

**Files:**
- Create: `src/selections.ts`
- Modify: `src/main.ts` — le câblage : enregistrer la sélection courante, recharger une zone, la liste
- Modify: `src/persist.ts` — `'selections'` ajouté à `CLES_META_API` (**une ligne**)
- Modify: `index.html` — la liste dans le menu « Plus ⋯ » de la sélection (jamais dans les deux barres : constat n°31)
- Create: `bancs/banc-selections-nommees.mjs` ; Modify: `package.json`

**Interfaces:**
- Produces :
  ```ts
  // src/selections.ts — le motif EXACT de `src/reperes.ts` : un module de
  // modèle, sans accès au moteur, dont l'hôte fournit et consomme les nombres.
  export interface SelectionNommee {
    id: number
    nom: string
    /** Le polygone de la frontière, en MONDE, à plat : x0, y0, x1, y1, … */
    poly: number[]
    /** La pose de rebasage au moment de l'enregistrement — voir la dette
     * ci-dessus. Une zone dont l'origine a changé se REFUSE avec son motif. */
    origineX: number
    origineY: number
    cree: number
  }
  export function etatSelections(): { selections: SelectionNommee[] }
  /** Relecture DÉFENSIVE : rend la liste des avertissements, jamais une
   * exception. Motif de `chargerReperes` (`src/reperes.ts:198`). */
  export function chargerSelections(brut: unknown): string[]
  export function ajouterSelection(nom: string, poly: number[], ox: number, oy: number): SelectionNommee | null
  export function selectionParId(id: number): Readonly<SelectionNommee> | null
  export function supprimerSelection(id: number): boolean
  export function renommerSelection(id: number, nom: string): boolean
  ```

---

- [ ] **Step 1 : le banc, SANS `?seed=`, avec ses cinq régimes de relecture**

Créer `bancs/banc-selections-nommees.mjs`. Sept cas, dans cet ordre :

1. **Prémisse** — la persistance est vivante (même garde que la Task 7).
2. **Enregistrer** — tracer un lasso autour de trois traits, l'enregistrer sous « toit », la liste le contient.
3. **Aller-retour DISQUE exact** — `page.reload()`, la liste le contient toujours, **avec le même nombre de sommets** (l'oracle : `poly.length`, une grandeur qui change si la sérialisation perd un nombre).
4. **Recharger la zone** — après un rechargement complet, cliquer « toit » resélectionne **les mêmes ids**.
5. **Une zone suit le DOCUMENT, pas le passé** — ajouter un trait dans la zone, la recharger : le trait neuf **est pris**. C'est la propriété qui distingue une zone d'une liste d'ids, et elle doit être mesurée, pas supposée.
6. **Relecture défensive, cinq régimes** — méta absente, tableau tronqué, polygone à nombre impair de coordonnées, nom vide, entrée d'une version future avec un champ inconnu. Chacune rend un **avertissement nommé** et **aucune exception** : le motif exact de `chargerReperes`, qui pousse dans `av` (`src/reperes.ts:212`, `:258`).
7. **Contre-preuve** — la comparaison d'ids doit refuser une liste amputée.
8. **Non joué, déclaré** — « une zone enregistrée avant un rebasage se refuse » : le rebasage ne se provoque pas depuis un banc sans la sonde d'origine flottante ; nommer la sonde qu'il faudrait (`banc-origines-distinctes.mjs` sait le faire — dire quoi lui reprendre).

- [ ] **Step 2 : le module, sur le motif de `reperes.ts`**

`src/reperes.ts` est le modèle **exact** : une liste nommée, persistée dans une méta opaque, relue défensivement avec des avertissements plutôt que des exceptions, et qui ne connaît pas le moteur. Le lire (`etatReperes` `:178`, `chargerReperes` `:198`, `ajouterRepere` `:393`) avant d'écrire une ligne, et suivre sa forme — y compris sa manière d'écrire les refus.

Deux points où ce module **doit** diverger, et les écrire :

```ts
/**
 * ⚠️ LE POLYGONE EST UNE FRONTIÈRE EN MONDE, ET IL PORTE SON ORIGINE.
 *
 * `selLassoWorld` n'est PAS décalé par le rite de rebasage (`main.ts`, où le
 * défaut est nommé et versé à `docs/dettes-zoom-phase2.md`) : une zone
 * enregistrée avant un rebasage désignerait, après, un endroit où il n'y a
 * rien. On enregistre donc l'origine flottante du moment, et le rechargement
 * REFUSE une zone dont l'origine ne correspond plus — avec son motif.
 *
 * Refuser plutôt que corriger, et c'est un choix : appliquer le décalage
 * demanderait de connaître tous les rebasages survenus depuis, ce que rien ne
 * garde. Un refus nommé est honnête ; une zone silencieusement décalée serait
 * la pire des deux (leçon n°64).
 */
```

```ts
/**
 * PLAFOND DE SOMMETS d'une zone enregistrée, et il MORD.
 *
 * ⚠️ **À MESURER AVANT D'ÉCRIRE LE CHIFFRE** (ruling 11, leçon n°99). Le tas 2
 * a pour item phare une constante non sourcée devenue réglage (A12) : il ne
 * peut pas en introduire une. L'implémenteur trace **trois lassos à main levée
 * typiques** (un contour d'objet, un tour de zone, un tracé rapide), relève le
 * nombre de sommets de `selLassoWorld` pour chacun (`poly.length / 2`), et
 * écrit ici le chiffre AVEC sa mesure et son unité — par exemple :
 * « 512 sommets ; mesuré : 180, 310 et 470 sommets sur trois lassos à main
 * levée, donc le plafond ne mord que sur un tracé plus long que tous les
 * trois ». À défaut de pouvoir mesurer, écrire l'aveu : « valeur héritée, non
 * sourcée, à mesurer » — jamais une justification reconstruite après coup.
 *
 * Au-delà du plafond, la zone est SIMPLIFIÉE par `simplifier` de
 * `src/quickshape.ts` — le simplificateur du dépôt, jamais une copie — et
 * l'enregistrement DIT qu'il a simplifié.
 */
const SOMMETS_MAX = 512
```

⚠️ **`simplifier` n'a PAS la forme que cette phrase suppose** (ruling 5) : sa signature réelle est `simplifier(points: number[][], tol: number): number[]` — elle prend des **points** et rend des **indices**, alors que `poly` est un tableau **plat** (`x0, y0, x1, y1, …`). La conversion s'écrit donc ici, explicitement, et **l'algorithme ne se recopie jamais** (leçon n°96 : les jumeaux se déplacent, jamais ne se recopient) :

```ts
/**
 * SIMPLIFIE UN POLYGONE PLAT, par le simplificateur du dépôt.
 *
 * Trois conversions, et elles sont écrites parce qu'elles sont réelles :
 * `simplifier` parle en `number[][]` et rend des INDICES ; `poly` est plat.
 * Les recopier chaque fois qu'on en a besoin ferait diverger deux formats ;
 * réimplémenter Douglas-Peucker ici ferait un second producteur.
 *
 * `tol` est en unités de MONDE, comme `poly` — ce module n'a pas d'autre
 * repère, et un pixel d'écran n'y voudrait rien dire (leçon n°50).
 */
function simplifierPlat(poly: number[], tol: number): number[] {
  const pts: number[][] = []
  for (let i = 0; i + 1 < poly.length; i += 2) pts.push([poly[i]!, poly[i + 1]!])
  const idx = simplifier(pts, tol)
  const out: number[] = []
  for (const i of idx) {
    out.push(pts[i]![0]!, pts[i]![1]!)
  }
  return out
}
```

- [ ] **Step 3 : la méta, en une ligne**

Dans `src/persist.ts`, ajouter la clef à la table dérivée — **jamais une quatrième copie du motif `xxxDirty` / `xxxSale`** :

```ts
/**
 * Les métas OPAQUES du document, écrites et relues par une table dérivée
 * plutôt que par une branche chacune. `selections` (tas 2, A19) rejoint les
 * trois métas de la façade : c'est une donnée du même genre — une liste que
 * `persist.ts` transporte sans jamais l'interpréter — et lui donner son propre
 * couple de champs privés aurait recopié le motif une quatrième fois.
 *
 * ⚠️ CE QUE CETTE LIGNE DONNE À L'API, ASSUMÉ PLUTÔT QUE TACITE (ruling 14). `CleMetaApi`
 * est le type des métas de la FAÇADE (`src/api/hote.ts`) : entrer dans cette
 * table rend `selections` lisible ET écrivable par `hote.lireMeta` /
 * `hote.ecrireMeta`. C'est voulu — une zone nommée est précisément ce que le
 * tas 3 veut faire désigner par un modèle (« retouche la zone du toit »), et
 * l'y cacher aujourd'hui obligerait à l'y remettre demain. Le prix : un appel
 * d'API mal formé peut abîmer la liste des zones, et c'est la relecture
 * défensive de `chargerSelections` qui l'absorbe — elle rend des
 * avertissements, jamais une exception.
 */
export const CLES_META_API = ['objets', 'style', 'promptCanevas', 'selections'] as const
```

⚠️ Vérifier que **tous** les consommateurs de `CLES_META_API` dérivent bien de la table et n'énumèrent pas les trois clefs à la main : `grep -n "CLES_META_API\|'promptCanevas'" src/*.ts src/api/*.ts`. Si un site les énumère, c'est **lui** qu'il faut faire dériver — sinon `selections` serait écrite et jamais relue, ce qui est le pire des deux mondes.

- [ ] **Step 4 : le câblage et l'UI**

Dans le menu « Plus ⋯ » de la sélection (`btn-sel-plus`, `src/main.ts:18941`) : « Enregistrer la sélection… » (demande un nom, refuse si aucune frontière n'existe **en le disant**), et la liste des zones enregistrées, chacune avec son nom, son nombre de sommets et une croix de suppression. Une zone se recharge d'un clic.

⚠️ « Enregistrer » n'a de sens que si `selLassoWorld` est non nul : une sélection faite par ⌘A ou par « Même calque » n'a **pas** de frontière (elle a des traits). Le refus se dit : « Cette sélection n'a pas de contour — trace un lasso ou un rectangle pour pouvoir l'enregistrer comme zone. » C'est une divergence à connaître, et le libellé la porte.

- [ ] **Step 5 : rejouer, garde, commit**

```bash
npm run build
ENCRE_URL=http://localhost:5174 npm run banc:selections
ENCRE_URL=http://localhost:5174 npm run banc:api
ENCRE_URL=http://localhost:5174 npm run banc:pannes
```

`banc:api` doit rester vert : l'ajout d'une clef à `CLES_META_API` touche un fichier que le sous-projet 1 consomme. S'il rougit, un site énumérait les trois clefs à la main — le Step 3 le prévoyait.

Auto-checklist — **unités (n°50)** : `poly` est en MONDE, `origineX/Y` aussi ; la reprojection en écran passe par `camera.worldToScreenX/Y`, l'inverse exact de `screenToWorld` employé par `selectByLasso`. **Vérité document (n°48)** : la liste des zones vit dans la méta, pas dans un état de rendu.

Garde en bloquant, RAS exigé.

```bash
git add src/selections.ts src/main.ts src/persist.ts index.html bancs/banc-selections-nommees.mjs package.json
git commit -m "Sélection A19 — des zones NOMMÉES persistées avec le document : on enregistre une frontière, pas une liste d'ids, et une zone rechargée attrape ce qui s'y trouve maintenant"
```

**Signaux pour le gate :** entourer une zone, l'enregistrer sous un nom, recharger la page, la rappeler d'un clic — elle reprend la même encre, et le trait ajouté depuis en fait partie. Ce que Reda doit trancher : est-ce le bon comportement (une zone qui vit) ou faut-il aussi pouvoir figer un jeu de traits ?

---

## Task 11 (A8a) : ⇧ tenu au posé — ce trait-là est une ligne

> **EN DERNIER, et c'est délibéré** (§ C.2.11) : c'est la seule tranche du tas qui touche le chemin pointeur→pixel du **tracé**, et la règle n°1 du projet passe avant tout le reste. Deux sous-tranches : celle-ci pose la mécanique sur un geste unique, la Task 12 en fait un mode.
>
> **Ce que le code dit aujourd'hui.** QuickShape ne se déclenche qu'en **fin** de geste, par maintien (`src/main.ts:19513`), après une seconde. ⇧ au posé ne fait rien : `grep -n "shiftKey" src/main.ts` ne rend aucune occurrence dans le `pointerdown` de dessin. Tracer une ligne droite demande donc de tracer, puis d'attendre une seconde — ce qui n'est pas « tracer une ligne droite ».
>
> **⇧ et pas ⌥, et le dépôt a déjà tranché.** ⌥+clic est la pipette depuis l'étape 4 ; le code le dit à l'endroit exact où la question se pose (`src/main.ts:16862` : « ⌥ ne peut pas être tenu AU POSÉ : alt+clic est la pipette depuis l'étape 4 — divergence assumée »). Le cutter, lui, emploie ⌥ **pendant** le tracé pour sa lame droite (`src/main.ts:16841`) — la brosse ne peut pas faire pareil au posé, d'où ⇧.
>
> **Le prix, chiffré avant d'être payé.** La branche de ligne **remplace** le corps du `pointermove` : au lieu de `livePoints.push(ingerer(…))` sur chaque échantillon coalescé, elle écrit `livePoints = linePoints(x0, y0, x, y, press)` — 17 points, une allocation de tableau, exactement ce que la branche `line` de l'édition de forme fait déjà depuis l'étape 4 (`src/main.ts:16879`). Ce n'est donc pas un chemin neuf : c'est un chemin **prouvé**, atteint par un drapeau au lieu d'un maintien.
>
> **Contrainte n°33 (§ D).** Le ruban vif sous Alpha Lock a été corrigé le 2026-09-02 et « la voie de fond reste une tranche à part ». Cette tranche écrit dans `livePoints` et **ne touche pas** `liveMesh.filters` ni `liveMesh.alpha` (`src/main.ts:16572-16588`).

**Files:**
- Modify: `src/main.ts` — `ligneArmee`, `ligneDownX/Y/P`, la branche dans `pointermove`, le court-circuit du déclencheur QuickShape, les sorties
- Create: `bancs/banc-mode-ligne.mjs`, `bancs/ligne-de-base-ligne.json` (le témoin, **committé avec la tranche**)
- Modify: `package.json` — `banc:mode-ligne`, `banc:capture-ligne`

**Interfaces:**
- Consumes : `linePoints` (`src/primitives.ts:63`), `ingerer` (`src/main.ts:16995`), `livePoints`, `liveDirty`.
- Produces :
  ```ts
  // src/main.ts
  /** Ce geste-ci trace une LIGNE (A8) — latché au posé. */
  let ligneArmee: boolean
  /** L'ancre de la ligne, en px ÉCRAN, et sa pression — celle du posé. */
  let ligneDownX: number
  let ligneDownY: number
  let ligneDownP: number
  ```

---

- [ ] **Step 1 : le banc et son témoin**

Créer `bancs/banc-mode-ligne.mjs`, motif de témoin de `banc-etage.mjs` (mode `--capture`, fichier committé, prémisse qui refuse une base relevée sur un arbre modifié). Six cas :

1. **Prémisse** — témoin présent, relevé sur le bon commit, `src` propre.
2. **NEUTRE, au bit** — un tracé sinueux **sans** ⇧ range exactement les mêmes points qu'avant la tranche. L'oracle : l'empreinte des points du trait (le motif de `banc-quickshape`, `changementsDirection` et l'étendue de pression, plus le **compte**). C'est le cas qui garde la règle n°1.
3. **⇧ tenu au posé** — le même geste sinueux range **exactement 17 points** (`linePoints` avec son `n = 16` par défaut) et un seul changement de cap : c'est une ligne, pas un tracé lissé.
4. **La ligne va de l'ANCRE à la POINTE** — premier point = point du posé, dernier point = dernière position, à 1 px près. Sans ce cas, une ligne « quelque part » passerait.
5. **⇧ relâché en cours de geste** — la ligne **reste** une ligne jusqu'au bout. Divergence avec le cutter (qui, lui, reprend le tracé libre) et elle est **assumée** : le cutter accumule un chemin, la brosse repart d'une ancre, et rendre la main au milieu produirait un trait moitié droit moitié courbe accroché à un point que la main a quitté depuis longtemps. Le banc le mesure, le commit le dit.
6. **QuickShape ne se déclenche pas** sur un trait armé en ligne — `__encre.quickShapeVerrou()` reste faux après un maintien d'une seconde. Un déclencheur qui cristalliserait une ligne déjà parfaite verrouillerait le geste pour rien (constat D3).
7. **Contre-preuve** — l'oracle du compte de points doit refuser 18 points là où il en attend 17.

Le coût par `pointermove` : **non joué, déclaré**. La branche de ligne remplace un `push` par une allocation de 17 triplets ; l'isoler demanderait un compteur d'allocations que le moteur n'expose pas. Nommer ce qu'il faudrait (un `performance.measure` autour du handler, moyenné sur 200 mouvements, à comparer allumé/éteint) plutôt que d'affirmer « gratuit ».

- [ ] **Step 2 : relever le témoin sur l'arbre NU, puis jouer**

```bash
git status --porcelain -- src   # VIDE
git rev-parse --short HEAD
ENCRE_URL=http://localhost:5174 npm run banc:capture-ligne
ENCRE_URL=http://localhost:5174 npm run banc:mode-ligne
```

Attendu : prémisse et neutre verts, **les cas 3 à 6 en échec** (⇧ ne fait rien aujourd'hui : le trait rangé est le tracé sinueux).

- [ ] **Step 3 : latcher au posé**

Dans le `pointerdown` de dessin, à côté des autres latches (~`:16655`, avec ceux de la Task 5) :

```ts
  /**
   * MODE LIGNE (A8) — latché au posé, comme tous les réglages de geste de ce
   * fichier (`lassoMode`, `lassoBehind`, `eraseScope`, les trois seuils de
   * QuickShape). Une seule lecture du modificateur pour tout le geste.
   *
   * ⚠️ ⇧ ET PAS ⌥ : alt+clic est la pipette depuis l'étape 4, donc ⌥ n'est pas
   * disponible AU POSÉ pour la brosse — la divergence est déjà écrite plus haut
   * dans ce fichier, à la branche du marquee.
   *
   * L'ANCRE ET LA PRESSION SONT CELLES DU POSÉ, et la pression est CONSTANTE
   * sur toute la ligne. C'est ce que la ligne cristallisée de QuickShape fait
   * depuis l'étape 4 (`linePoints(st.x0, st.y0, …, st.press)`) : une seule
   * mécanique, un seul rendu. Une rampe de pression le long de la ligne serait
   * plus vivante et c'est une piste, pas cette tranche — elle demanderait un
   * second échantillonneur, donc un second producteur (leçon n°66).
   */
  ligneArmee = !liveIsErase && e.shiftKey
  ligneDownX = e.clientX
  ligneDownY = e.clientY
  ligneDownP = livePoints[0]![2]!
```

⚠️ **Après** la ligne `livePoints = [ingerer(...)]` (~`:16646`), jamais avant : `ligneDownP` lit la largeur **déjà filtrée** du premier point, celle que le trait portera. La lire sur `e.pressure` donnerait une autre grandeur que celle du reste du trait (leçon n°50 : ce sont deux canaux différents, la pression brute et la largeur ingérée).

⚠️ **La gomme est exclue** (`!liveIsErase`) : une bande de gomme est invisible, et lui donner une géométrie parfaite sans qu'on puisse la voir serait un état sans indicateur. C'est le même raisonnement que l'exclusion de la gomme du Ruler Snap (`src/main.ts:16638`).

- [ ] **Step 4 : la branche dans `pointermove`**

Dans le `pointermove` de dessin, **juste après** le `return` de la branche d'édition de forme et **avant** la lecture des événements coalescés (~`:16948`) :

```ts
  /**
   * MODE LIGNE (A8) — le trait EST une ligne, de l'ancre du posé à la pointe.
   *
   * ⚠️ COURT-CIRCUIT EN TÊTE (leçon n°76) : éteint, ce bloc coûte UNE lecture
   * de booléen déjà en cache, et rien du chemin d'avant ne change — le banc le
   * prouve au bit contre un témoin.
   *
   * ⚠️ ARMÉ, IL SORT PAR `return` — ET VOICI LA LISTE EXACTE DE CE QU'IL
   * N'ATTEINT PLUS (ruling 15). Dire « moins de travail » sans l'énumérer
   * laisserait Reda sentir une absence sans pouvoir la nommer :
   *   1. `getCoalescedEvents` — les échantillons intermédiaires du stylet ;
   *   2. `ingerer` — donc la LARGEUR par point (`canalLargeur`) : la ligne
   *      porte la pression du POSÉ, constante, comme la ligne cristallisée ;
   *   3. la STABILISATION (4.6) et le lissage de vitesse (4.5) : sans objet
   *      sur une droite, mais il faut le dire ;
   *   4. la PRÉDICTION d'entrée (4.14) : elle n'a rien à extrapoler ;
   *   5. le DRAWING ASSIST (8.5), qui vit dans `ingerer` : une ligne armée
   *      ignore donc le guide et la symétrie ;
   *   6. l'ACCROCHE AUX TRAITS du Ruler Snap (`accrocherAuVoisin`, ~`:17367`) :
   *      une ligne ne se colle pas au trait voisin ;
   *   7. l'alimentation de `lastMoveT`, `holdX`/`holdY` et `lastInputT`
   *      (~`:17061-17067`) : les deux horloges de QuickShape ne battent pas —
   *      cohérent, un trait DÉJÀ droit n'a rien à cristalliser, et le
   *      déclencheur est de toute façon court-circuité au ticker (Step 5) ;
   *   8. la COULEUR DYNAMIQUE par pression (T9, `cumulPression`) : elle se
   *      somme dans `ingerer`, donc une ligne garde la couleur de son posé.
   *
   * Les points 5, 6 et 8 sont des ABSENCES DE FONCTION, pas des économies :
   * ils entrent dans les signaux pour le gate, et Reda tranche s'il en veut
   * une de retour (chacune se rebranche, au prix d'un appel par frame).
   *
   * `linePoints` vient de `src/primitives.ts`, comme toute géométrie de ce
   * dépôt : aucun point n'est calculé ici (leçon n°66).
   */
  if (ligneArmee) {
    livePoints = linePoints(ligneDownX, ligneDownY, e.clientX, e.clientY, ligneDownP)
    liveDirty = true
    return
  }
```

- [ ] **Step 5 : QuickShape ne cristallise pas une ligne déjà droite**

Dans le ticker (`grep -n "quickShapeArme()" src/main.ts`), ajouter le terme au court-circuit posé par la Task 5 :

```ts
  // `!ligneArmee` : un trait tracé EN LIGNE n'a rien à cristalliser, et laisser
  // le déclencheur partir dessus lèverait `quickShaped` pour rien — c'est-à-dire
  // couperait la prédiction d'entrée et le Ruler Snap du relâché sans qu'aucune
  // forme ne change (le verrou muet du constat D3).
  //
  // ⚠️ `vifRuban === null` RESTE, ÉCRIT EN TOUTES LETTRES (ruling 1) : c'est le
  // garde du sous-projet 1 qui empêche un chemin SVG posé par l'API de se
  // cristalliser. Cette tranche ajoute un terme, elle n'en retire aucun.
  if (qsActifLatch && !ligneArmee && drawing && vifRuban === null && !quickShaped && livePoints.length > 7 && quickShapeArme()) {
```

- [ ] **Step 6 : les sorties (leçon n°49)**

`ligneArmee` est réécrit — vrai comme faux — à **chaque** posé de la branche de dessin, donc il ne peut pas rester armé d'un geste à l'autre, et il n'est lu que sous `drawing`. Le dire, et l'écrire quand même à `false` là où `drawing` est éteint (`cancelStroke`, `endStroke`, la réinitialisation de geste) : un drapeau de geste qui survit à son geste est ce que la leçon interdit, même quand il est inoffensif. Les compter dans le message de commit.

- [ ] **Step 7 : rejouer, garde, commit**

```bash
npm run build
ENCRE_URL=http://localhost:5174 npm run banc:mode-ligne
ENCRE_URL=http://localhost:5174 npm run banc:quickshape
ENCRE_URL=http://localhost:5174 npm run banc:brosses
ENCRE_URL=http://localhost:5174 npm run banc:paume
```

Attendu : `banc:mode-ligne` vert avec sa contre-preuve tombée et son non-joué (code 3) ; **`banc:brosses` et `banc:paume` inchangés** — ce sont eux qui mesurent le tracé ordinaire, et le neutre du nouveau banc ne suffit pas à le prouver seul.

Auto-checklist — **toutes** les classes sont à instruire ici, c'est la tranche la plus exposée du tas :
- **Unités (n°50)** : `ligneDownX/Y` et `e.clientX/Y` sont en px ÉCRAN ; `ligneDownP` est une **largeur ingérée**, le troisième canal d'un point de `livePoints`, et non une pression brute.
- **État transitoire (n°49)** : `ligneArmee`, ses écritures et ses sorties, listées au Step 6.
- **TDZ (n°11)** : les quatre variables déclarées en tête de module.
- **Boucle de fond (n°33)** : aucune cuisson touchée.
- **Fondu et geste (n°47)** : le ruban vif est refait à chaque frame depuis `livePoints`, comme avant ; rien n'apparaît ni ne se déplace.
- **Vérité document vs rendu (n°48)** : le banc lit `strokes[].points`.

Garde en bloquant, avec la question explicite : « ce diff ajoute-t-il du travail par `pointermove` quand le mode est éteint ? déroule le gestionnaire ligne à ligne ». **RAS exigé.**

```bash
git add src/main.ts bancs/banc-mode-ligne.mjs bancs/ligne-de-base-ligne.json package.json
git commit -m "Brosse A8a — ⇧ tenu au posé trace une LIGNE dès le premier pixel : la géométrie vient de primitives.ts et le chemin ordinaire est inchangé au bit"
```

**Signaux pour le gate :** tenir ⇧ et tracer — le trait est droit sous la pointe, sans attendre une seconde. Relâcher ⇧ en cours de geste ne rend pas la main au tracé libre, et c'est assumé.

**Et ce que la ligne N'A PLUS**, à regarder explicitement parce que c'est le genre d'absence qui se sent sans se nommer (ruling 15) : elle porte la **pression du posé, constante** (pas de dynamique de largeur) ; elle **garde la couleur du posé** (pas de couleur dynamique par pression) ; elle **ignore le Drawing Assist** (guide et symétrie) ; et elle **ne s'accroche pas au trait voisin** (Ruler Snap). Ce que Reda doit trancher : la pression constante suffit-elle, ou faut-il une rampe du départ vers l'arrivée ? Et faut-il rendre à la ligne l'une de ces quatre fonctions — chacune se rebranche, au prix d'un appel par frame.

---

## Task 12 (A8b) : le mode ligne persistant, avec son indicateur et sa sortie

> ⇧ tenu convient à un trait ; il ne convient pas à vingt. Le § B (A8) demande « un mode ligne droite **armé au clavier ou au bouton**, où le trait est une ligne dès le posé ». Cette tranche l'ajoute par-dessus la mécanique de la Task 11 — **aucune géométrie neuve**, un drapeau de plus dans le `ligneArmee` du posé.
>
> **Règle UX de Reda, appliquée en entier** : un mode est un état, donc il lui faut un **indicateur** (le bouton allumé, comme le verrou d'épaisseur) et une **sortie** annoncée (la même touche, le même bouton, et Échap).

**Files:**
- Modify: `src/main.ts` — `modeLigne`, sa touche, son reflet
- Modify: `src/tools.ts` — le bouton et son état actif, sur le motif exact de `setThicknessLock` (`:1907`)
- Modify: `index.html` — le bouton dans la barre latérale, et deux lignes dans `#aide`
- Modify: `bancs/banc-mode-ligne.mjs` — les cas du mode

**Interfaces:**
- Consumes de la Task 11 : `ligneArmee`, `linePoints`.
- Produces :
  ```ts
  // src/main.ts
  let modeLigne: boolean
  function setModeLigne(on: boolean): void   // SEUL écrivain — bouton, touche et sortie passent par lui
  // src/tools.ts — motif EXACT de `setThicknessLock` : un reflet POUSSÉ, jamais déduit
  setModeLigne(on: boolean): void
  ```

---

- [ ] **Step 1 : les cas de banc**

Ajouter à `bancs/banc-mode-ligne.mjs` :

1. **Le mode arme sans ⇧** — l'allumer, tracer un geste sinueux sans modificateur : 17 points.
2. **L'indicateur suit le modèle** — le bouton porte la classe `actif` et `aria-pressed="true"`. Un mode sans indicateur est ce que la règle UX interdit ; un indicateur **déduit de ses propres clics** mentirait dès la première touche (c'est écrit à `src/tools.ts:1900` pour le verrou d'épaisseur : « poussé par main.ts, jamais déduit ici »).
3. **Trois portes, un seul modèle** — la touche, le bouton et Échap mènent au même état : après chacun, `__encre` et le bouton disent la même chose. C'est la doctrine 4.9 du dépôt (un seul écrivain pour tous les points d'entrée).
4. **Échap sort du mode** — et **avant** d'annuler le trait en cours ? **Non** : Échap annule d'abord le trait (constat D4, la sortie la plus intérieure d'abord, comme la chaîne d'Échap de `src/main.ts:22924` le fait déjà pour l'ajustement, la région et le plein écran). Le banc mesure l'ordre : un Échap pendant un trait annule le trait **et garde le mode** ; un Échap hors trait quitte le mode.
5. **Le mode ne survit pas à un rechargement** — décision à écrire : c'est un mode de geste, pas une préférence. Un utilisateur qui retrouverait sa brosse en mode ligne au chargement suivant, sans se souvenir de l'avoir armé, aurait un état sans cause visible.
6. **Contre-preuve** — l'oracle de la classe `actif` doit refuser un bouton qui ne la porte pas.

- [ ] **Step 2 : le modèle et sa touche**

```ts
/**
 * MODE LIGNE (A8b) — la brosse trace des lignes droites tant qu'il est armé.
 *
 * ⚠️ IL NE SE PERSISTE PAS, et c'est une décision. C'est un mode de GESTE, pas
 * une préférence : retrouver sa brosse en mode ligne à la session suivante
 * serait un état sans cause visible. Le verrou d'épaisseur (`k`) fait le choix
 * inverse et c'est cohérent — lui décrit une propriété du DESSIN, celui-ci
 * décrit ce que la main est en train de faire.
 *
 * SEUL ÉCRIVAIN : `setModeLigne`. Le bouton, la touche et Échap passent tous
 * par lui, donc l'indicateur ne peut pas diverger du modèle (doctrine 4.9,
 * la même que `setEraserAllLayers` et `setSelMode`).
 */
let modeLigne = false

function setModeLigne(on: boolean): void {
  if (on === modeLigne) return
  modeLigne = on
  tools.setModeLigne(on)
  toast(on
    ? 'Mode ligne — chaque trait est une droite (même touche, ou Échap, pour sortir)'
    : 'Mode ligne quitté')
}
```

La touche : **`r`** (comme « règle »), vérifiée libre par `grep -n "e.key === 'r'\|key.toLowerCase() === 'r'" src/*.ts` — seul `R` **majuscule** est pris (`redresserCanevas`, `src/main.ts:22794`). L'ajouter à côté de `k` (~`:22784`), avec `!e.repeat` comme lui.

⚠️ **Vérifier de nouveau au moment d'écrire** : l'arbre bouge, et une lettre prise ailleurs se paie en double raccourci silencieux. Les prises connues à ce jour : `p b t h e v s` (outils), `d` (debug), `l` (calques), `c` (palette), `k` (verrou), `R` (redresser), `f` (plein écran), `q` (QuickMenu), `x` (permuter les couleurs), `?` (aide), `[` `]` (taille).

Dans le posé, `ligneArmee` lit les deux portes :

```ts
  ligneArmee = !liveIsErase && (modeLigne || e.shiftKey)
```

⚠️ **CETTE TRANCHE NE RETOUCHE PAS LA CONDITION DU DÉCLENCHEUR QUICKSHAPE** (ruling 1) : elle n'ajoute qu'une porte à `ligneArmee`, et le terme `!ligneArmee` y est déjà depuis la Task 11. La condition doit donc rester **exactement** celle que la Task 11 a laissée, `vifRuban === null` compris :

```ts
  if (qsActifLatch && !ligneArmee && drawing && vifRuban === null && !quickShaped && livePoints.length > 7 && quickShapeArme()) {
```

Le vérifier avant de committer (`grep -n "quickShapeArme()" src/main.ts`) : un terme perdu en chemin ferait cristalliser les chemins SVG posés par l'API, sans qu'un mot le dise.

Et dans la chaîne d'Échap (`src/main.ts:22924`), **après** l'annulation du trait en cours et avant la désélection :

```ts
    // LE MODE LIGNE ensuite, et jamais avant le trait : Échap défait toujours
    // le plus INTÉRIEUR d'abord (c'est l'ordre que cette chaîne tient depuis
    // l'ajustement, la région et le plein écran). Un Échap pendant un trait
    // annule le trait ET GARDE le mode ; hors trait, il quitte le mode.
    if (modeLigne) {
      setModeLigne(false)
      return
    }
```

- [ ] **Step 3 : le bouton et son reflet**

Dans `src/tools.ts`, sur le motif **exact** de `setThicknessLock` (`:1907`) — un reflet **poussé**, mémoïsé, avec `classList.toggle('actif')` et `aria-pressed`, et **jamais un `cssText`** (« c'était exactement le bug 9bis, où un fond écrit à la main battait la règle »).

Dans `index.html`, le bouton dans la barre latérale à côté du verrou d'épaisseur, avec un titre qui porte sa touche **et sa sortie** : `title="Mode ligne (R) — chaque trait est une droite. R ou Échap pour sortir"`.

Et deux lignes dans `#aide`, section « Brosse » :

```html
            <dt>R</dt>
            <dd>Mode ligne — chaque trait est une droite (R ou Échap pour sortir)</dd>
            <dt>⇧ tenu au posé</dt>
            <dd>Ce trait-là est une droite, sans armer le mode</dd>
```

- [ ] **Step 4 : rejouer, garde, commit**

```bash
npm run build
ENCRE_URL=http://localhost:5174 npm run banc:mode-ligne
ENCRE_URL=http://localhost:5174 npm run banc:brosses
ENCRE_URL=http://localhost:5174 npm run banc:gestes
ENCRE_URL=http://localhost:5174 npm run banc:echap
```

`banc:echap` et `banc:gestes` mesurent les sorties de geste et la chaîne d'Échap : ils doivent rester verts, et c'est le seul moyen de prouver que l'insertion dans la chaîne n'a rien décalé.

Auto-checklist — **état transitoire (n°49)** : `modeLigne` est un état d'application (il survit volontairement aux gestes) mais **pas** aux sessions ; le dire, et lister ses trois portes de sortie. Garde en bloquant, RAS exigé.

```bash
git add src/main.ts src/tools.ts index.html bancs/banc-mode-ligne.mjs
git commit -m "Brosse A8b — un mode ligne armé par R ou par le bouton, avec son indicateur et ses trois sorties : ⇧ suffisait pour un trait, pas pour vingt"
```

- [ ] **Step 5 : mesurer le gzip du tas entier et le publier**

```bash
npm run build 2>&1 | grep -E "dist/assets/.*\.js"
```

Comparer au chiffre relevé à la Task 1 Step 1. **Le budget est +8 ko.** S'il est dépassé, ne pas committer le dépassement en silence : le dire dans le message de commit avec le détail par tranche (`git log --format='%s' | grep gzip`), et proposer à Reda ce qu'on retire.

**Signaux pour le gate :** taper `R`, le bouton s'allume, tous les traits deviennent droits ; `R` ou Échap en sort. Ce que Reda doit trancher : `R` est-elle la bonne lettre, et le mode doit-il aussi tenir pour la gomme (exclue ici : une bande de gomme est invisible) ?

---

## Squelette commun des bancs des Tasks 7 à 10 — à écrire une fois, à instancier quatre fois

Les quatre bancs qui touchent le **disque** (secours, restauration, sélections nommées) partagent trois obligations que les autres n'ont pas, et les recopier quatre fois les ferait diverger. Ce squelette est **le code réel** ; chaque tâche remplit `relever()` et ses cas.

```js
/**
 * SQUELETTE DES BANCS DE PERSISTANCE (tas 2).
 *
 * ⚠️ AUCUN `?seed=` — ET C'EST LA PRÉMISSE, PAS UN DÉTAIL. La persistance est
 * COUPÉE en mode banc (`main.ts` : « mode banc (?seed=), la persistance est
 * coupée »). Un banc de disque joué sous `?seed=` mesurerait le vide et serait
 * vert à tort — la forme exacte du banc complaisant (leçon n°95).
 *
 * ⚠️ IL RANGE CE QU'IL A CRÉÉ (leçon n°102). Ces bancs écrivent dans le
 * navigateur du testeur : un document de test laissé derrière fixerait
 * silencieusement la prémisse du run suivant, et un secours laissé en réserve
 * ferait passer le premier cas du prochain banc.
 */
import { frame, geste, jouer, ouvrir } from './harnais.mjs'
import { choisirOutil } from './pilote.mjs'

/** Le préfixe des documents de test — reconnaissable, donc rangeable même si
 * un run précédent est mort en cours de route. */
const PREFIXE = 'BANC-TAS2-'

/**
 * LA PRÉMISSE COMMUNE : la persistance est VIVANTE dans cet onglet.
 *
 * Deux choses, et elles ne disent pas la même chose : la Galerie est
 * disponible (donc IndexedDB répond) et cet onglet DÉTIENT le verrou
 * d'écriture (`prendreVerrouEcriture`, `persist.ts`) — un onglet lecteur
 * écrirait dans le vide, et tous les cas suivants seraient verts sans rien
 * prouver. Les noms des deux sondes se relèvent par
 * `grep -n "ecriture:\|galerie:" src/main.ts` : employer CEUX QUI EXISTENT,
 * jamais en ajouter un second.
 */
async function prémisseDisque(j, page) {
  const etat = await page.evaluate(() => ({
    ecrit: window.__encre.ecriture?.() ?? null,
    galerie: window.__encre.galerie?.() ?? null,
  }))
  j.cas('prémisse · la persistance est vivante et cet onglet DÉTIENT l’écriture',
    'verrou tenu, Galerie disponible',
    `écriture ${JSON.stringify(etat.ecrit)} · galerie ${JSON.stringify(etat.galerie)}`,
    etat.ecrit !== null && etat.ecrit !== false)
  return etat
}

/** Supprime tous les documents de test laissés par ce banc ou par un run mort.
 * Appelée dans le `finally`, et AUSSI au départ : un run précédent interrompu
 * ne doit pas fixer la prémisse de celui-ci. */
async function rangerDocumentsDeTest(page) {
  await page.evaluate(async (prefixe) => {
    const g = window.__encre.galerieOps
    if (g === undefined) return
    for (const e of await g.lister()) {
      if (e.nom.startsWith(prefixe)) await g.supprimer(e.id)
    }
    await window.__encre.secoursOps?.oublier?.()
  }, PREFIXE)
}

await jouer('BANC — <le titre de la tranche>', async (j) => {
  const { page, cdp, fermer } = await ouvrir()  // SANS query : la persistance vit
  try {
    await rangerDocumentsDeTest(page)
    await prémisseDisque(j, page)
    await choisirOutil(page, 'stylo')

    // … les cas de la tranche, chacun avec son oracle CHIFFRÉ …

    /**
     * CONTRE-PREUVE COMMUNE — elle saborde l'INSTRUMENT (leçon n°104) : on
     * demande à l'oracle du disque de trouver une donnée qui vient d'être
     * effacée. Si elle passe, la lecture rend un objet fabriqué en mémoire au
     * lieu de lire la base — et tous les cas au-dessus ne prouvent rien.
     */
    await page.evaluate(() => window.__encre.secoursOps.oublier())
    const fantome = await page.evaluate(() => window.__encre.secoursOps.info())
    j.cas('contre-preuve · après « oublier », la lecture du disque DOIT rendre null',
      'l’oracle trouve encore une copie', JSON.stringify(fantome),
      fantome !== null, { contrePreuve: true })
  } finally {
    await rangerDocumentsDeTest(page)
    await fermer()
  }
})
```

⚠️ **`galerieOps` EXISTE DÉJÀ** (`src/main.ts:25472`, `galerieOps: galerieBanc`) — ne pas en publier une seconde. **`secoursOps` n'existe pas** et c'est **la Task 7 qui la produit** (ruling 8), sur le motif de `texteOps` (`src/texte.ts:2436`) et de `guidesOps` : elle passe par **les mêmes fonctions que les boutons**, jamais par un chemin parallèle — un banc ne doit jamais pouvoir prouver un chemin que l'utilisateur n'a pas. Avant d'écrire, relever ce que `galerieBanc` expose réellement (`grep -n "galerieBanc" src/*.ts`) et n'employer que ces méthodes ; si `lister`/`supprimer` y portent d'autres noms, employer **les leurs**.

### Une note sur les comptes de cas annoncés

Les attendus de ce plan citent des nombres (« 6 cas verts, 1 contre-preuve qui tombe, 1 non joué, code 3 »). Ce sont des **repères d'écriture**, pas des oracles : un implémenteur qui ajoute un cas utile fait varier le compte sans rien casser. Ce qui fait foi est **le bilan du banc** — zéro KO, zéro contre-preuve complaisante, zéro dette soldée non reclassée — et le **code de sortie** (0 tout vert et tout joué, 3 vert avec des non-joués, 1 rouge). Un écart de cas se compte entre deux runs de la **même** version du banc, jamais entre le joué de l'une et le total de l'autre (leçon n°128).

---

## Parqués — ce qui reste du tas 2, avec son motif et sa condition de réouverture

Le tas 2 de la spec compte seize entrées ; ce plan en traite dix. Voici les six autres, plus trois questions nées de l'écriture du plan. **Aucune n'est abandonnée** : chacune dit ce qui la bloque et ce qu'il faudrait pour la rouvrir.

| Item | Motif du parcage | Ce qu'il faut pour rouvrir |
|---|---|---|
| **A24** — règle de peuplement des dossiers de repères | **Arbitrage Q1 de Reda, ouvert** (`sortie-testeurs.md` § 4). Le diagnostic est établi (`docs/gate-manuel-constats.md:2102`), le correctif ne l'est pas : « un repère créé va-t-il dans le dossier ouvert, ou à la racine ? ». Coder l'un des deux avant sa réponse, c'est coder au hasard un comportement qu'il faudra défaire | **Sa réponse, en un mot.** Ensuite : une tranche S dans `src/reperes.ts` (`ajouterRepere`, `:393`, où `dossierId` est déjà un champ optionnel), avec son indicateur — le repère créé doit dire dans quel dossier il est allé |
| **A22** — PDF multi-pages (1 repère = 1 page) | **Dépend de A24**, donc de Q1. L'arbre de pages est déjà là (`src/pdf.ts:367`, « 1 catalogue, 2 pages, 3 page ») ; il manque la boucle sur les repères **d'un dossier** — et « d'un dossier » n'a pas de sens tant que la règle de peuplement n'est pas tranchée | Q1 tranché, puis A24 livré. La tranche elle-même est M et sans risque : aucun chemin chaud |
| **A10** — QuickShape accroché aux guides et à la symétrie | **Arbitrage de ressenti, pas un correctif** — la spec le dit (§ B.1). QuickShape s'exclut aujourd'hui explicitement de l'accrochage (`src/main.ts:17285`, condition `!quickShaped`), et le Ruler Snap est éteint par défaut. Décider à la place de Reda qu'une forme cristallisée doit s'accrocher, c'est décider de son geste | **Une phrase de lui au gate** : « une forme parfaite doit-elle en plus se coller aux guides ? ». La Task 1 a d'ailleurs rendu la question plus concrète — les crans de 15° font déjà une partie du travail |
| **A30** — créer une brosse nommée | **Constat n°14 toujours ouvert**, effort **L**, et il sort du régime « une tranche = un commit ». Le modèle par brosse est entièrement sérialisé (`src/tools.ts`, `PRESETS_N = 4`) : il ne manque que l'identité — mais « nommer, dupliquer, supprimer » touche le Studio, la persistance des réglages, la barre latérale et le QuickMenu | Un découpage propre en trois sous-tranches (identité et nom · duplication · suppression avec sa sortie), écrit **après** que Reda a dit s'il veut des brosses nommées ou des **sets** (écartés et argumentés en 4.9, `docs/vague4-tranches.md:36` — la question est la même et elle a déjà reçu un « non » qu'il faut confirmer ou lever) |
| **A9** — Edit Shape à nœuds | **Effort L, et sa valeur dépend de A6** — que ce plan vient de livrer. La spec le dit (§ C.2.14) : « sa valeur dépend de A6, qui règle peut-être déjà le besoin ». Le code le nomme comme reporté (`src/main.ts:16893` : « L'étirement non uniforme viendra avec le mode Edit Shape, qui est la part reportée de cette tranche ») | **Le gate des Tasks 1 et 2.** Si ⇧ et ⌥ suffisent à Reda, A9 perd les trois quarts de son intérêt. S'il lui manque encore de déplacer **un** sommet, alors c'est une vraie tranche L, à concevoir avec ses poignées, sa sortie et son undo |
| **A14** — glyphes pleins | **Chiffrée 14 à 22 h par son propre plan** (`docs/vague8-tranches.md:124`) : elle sort du régime « une tranche = un commit », et la spec le dit explicitement (§ C.2.16). Elle demande un triangulateur de polygone à trous **et un genre de géométrie nouveau** dans l'enregistrement et ses dix à douze sites | Un plan à elle. La Task 3 de ce plan ferme la partie qui coûtait le moins et rapportait le plus : **annoncer** le contour au lieu de le laisser surprendre |
| **⌥ à la CRISTALLISATION** (né de la Task 2) | Contraindre au carré/cercle **au moment où la forme mord**, et pas seulement pendant l'édition, demanderait de latcher `e.altKey` à chaque `pointermove` du tracé — le déclencheur vit dans le ticker, qui ne voit aucun clavier. C'est **une écriture scalaire de plus par `pointermove`**, sur le chemin chaud, pour un confort que l'édition couvre déjà (laisser mordre, puis tenir ⌥) | Une mesure : si Reda trouve au gate que « tenir ⌥ après coup » n'est pas naturel, la tranche est écrite en deux lignes — mais elle se paie au banc du chemin chaud, pas sur parole |
| **Rampe de pression du mode ligne** (née de la Task 11) | La ligne porte la pression du posé, **constante** — comme la ligne cristallisée de QuickShape depuis l'étape 4. Une rampe du départ vers l'arrivée serait plus vivante et demanderait un second échantillonneur de segment, donc un second producteur (leçon n°66) | Si Reda le demande : **un paramètre de plus à `linePoints`** dans `src/primitives.ts` (`press0`, `press1`), consommé par les deux appelants — jamais une fonction de plus |
| **Aimant doux par défaut** (née de la Task 1) | L'aimant sur la rotation d'une forme n'agit que sous `magnetisme`, qui est **éteint par défaut** (`src/main.ts:2706`). C'est le choix conservateur : cette tranche ne change rien que Reda n'ait allumé | Une phrase de lui : « la rotation d'une forme doit-elle coller aux 15° même magnétisme éteint ? » |

---

## Après le tas 2 — ce qui reste à Reda, et ce qui vient ensuite

**Le tas est livré, jamais validé.** Les gates sont différés par décision explicite : un seul gate ressenti couvrira le tas. Ce que chaque tâche demande de vérifier est écrit dans sa section « Signaux pour le gate » ; les voici rassemblés en un parcours de quinze minutes, à jouer dans un **onglet neuf sur `http://localhost:5173`** :

1. **Les formes** — tracer une ligne, la laisser mordre : une pastille la nomme et rappelle Échap. Tenir ⇧ : elle saute aux quinzièmes de tour en gardant sa longueur. Tracer un ovale, tenir ⌥ : il devient un cercle. Tracer un rectangle, tenir ⌥ : il devient un carré. Échap pendant un trait : tout disparaît, tracé compris.
2. **Les seuils** — Préférences, monter le maintien à 2 s, retracer : QuickShape ne mord plus par surprise. L'éteindre : le tracé de la main est gardé tel quel.
3. **Le texte** — panneau Texte, taper trois lettres : la note **commence** par l'annonce du contour. « Terminé » : le bandeau la redit.
4. **La gomme** — un détail fin à fort zoom, dézoomer, gommer : avec « Toutes » il meurt, avec « Cette échelle » il survit.
5. **La perte** — supprimer un document de test, rouvrir la Galerie : la copie de secours le nomme et se restaure dans un document neuf.
6. **Les calques et les zones** — clic droit sur un calque non actif, « Sélectionner le contenu ». Entourer une zone, l'enregistrer, recharger la page, la rappeler.
7. **La ligne** — `R`, puis tracer : tout est droit. `R` ou Échap pour sortir. ⇧ tenu au posé fait la même chose pour un seul trait.
8. **Et pendant tout ça** — le trait doit rester sous la pointe. C'est le seul critère qui compte (règle n°1).

**Les questions que seul Reda peut trancher**, à porter au gate et non à résoudre avant :

- **Q1 (déjà posée)** — un repère créé rejoint-il le dossier ouvert ou la racine ? Elle bloque A24 **et** A22.
- **⇧ porte deux sens, et c'est assumé** (ruling 9) : cran d'une forme **déjà cristallisée** (Task 1) et tracé droit **dès le posé** (Task 11). Les deux sont livrés parce que la spec en fait deux items distincts sans arbitrage. La question : **« maintenant que ⇧ trace droit dès le posé, à quoi sert le cran de ⇧ sur une forme cristallisée ? »** Si la réponse est « à rien », la Task 1 est une tranche à retirer.
- **Ce que la ligne n'a plus** — pression constante, couleur du posé, pas de Drawing Assist, pas d'accroche au trait voisin : laquelle faut-il lui rendre ?
- La fenêtre de la gomme par échelle : **trois octaves** est-elle la bonne largeur, et le réglage doit-il rester éteint par défaut ?
- La rotation d'une forme doit-elle coller aux 15° **même magnétisme éteint** ?
- `R` est-elle la bonne lettre pour le mode ligne, et le mode doit-il valoir aussi pour la gomme ?
- La ligne à pression constante suffit-elle, ou faut-il une rampe ?
- « Tenir ⌥ après que la forme a mordu » est-il naturel, ou faut-il pouvoir contraindre **avant** (au prix d'une écriture de plus par `pointermove`) ?
- A9 (Edit Shape) garde-t-il un intérêt maintenant que ⇧ et ⌥ existent ?
- A30 (brosse nommée) : des brosses **nommées**, ou des **sets** — la question de la 4.9, rouverte par le constat n°14 ?

**Ce qui vient ensuite**, selon le cap révisé du 2026-09-03 (`docs/superpowers/specs/2026-09-02-ia-api-mcp-cap.md`) : **le MCP** — l'utilisateur branche Encre Infinie dans son Claude Desktop ou son Claude Code, et c'est son abonnement qui travaille. L'agent intégré par clé API reste **parqué en fin de projet**. Le tas 3 (« relève de l'IA ») n'a de sens qu'après, sauf **A13** (`dessin.reconnaitre`, S) qui pourrait rejoindre le MCP : `quickShape(points)` est pur et sans effet de bord (`src/quickshape.ts:526`), et l'exposer laisserait un modèle **nettoyer** un tracé au lieu d'en produire un parfait — le seul item qui rende la main et la machine symétriques.

**Et une règle qui ne change pas :** aucun merge sur `main` sans le feu vert de Reda. Le travail vit sur `vague10-theme`, `main` reste à `799d752`.
