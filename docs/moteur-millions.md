# Moteur « millions de traits vectoriels vivants » — conception

> Document de conception (aucun code écrit ici — c'est le chantier moteur, pas
> son implémentation). Cible : l'équivalent web du moteur Fractile — des
> centaines de milliers à des millions de traits **vectoriels** à l'écran, 120
> fps opportunistes / 60 garantis, **sans tuiles raster visibles aux échelles
> de travail**, sur MacBook Air 8 Go.
>
> État de départ (validé Reda, 2026-07-17) : PixiJS 8.19 WebGL, un `MeshSimple`
> par trait visible (plafond `MAX_MOUNTED = 3500`), quadtree loose (`spatial.ts`),
> tuiles raster 512² pour le champ lointain (`tiles.ts`), LOD par
> re-tessellation (`retessVisible`), origine flottante + zoom composé ×10^12
> (`camera.ts`). 100 000 traits fluides.

---

## 0. Résumé exécutif

Le plafond des 3 500 meshes n'est pas un réglage à monter : c'est la
conséquence structurelle d'**un objet GPU + un transform CPU + (souvent) un
draw call par trait**, aggravé par l'`AlphaFilter` (une passe render-target par
trait translucide) et par le tri `zIndex` qui entrelace les couleurs et casse
le batching Pixi.

Le saut vers les millions passe par un changement de granularité : **fusionner
la géométrie de nombreux traits par nœud de quadtree en un seul chunk statique**
(un gros buffer de sommets + indices), **couleur et opacité portées par sommet**
(attribut, plus de texture unie ni de filtre), transformé par un seul uniforme
par chunk. Pan/zoom devient « mettre à jour N uniformes de chunk » au lieu de
« reposer 3 500 transforms ». Le tout reste faisable en **WebGL2 sous Pixi 8**
dès maintenant ; WebGPU est un gain réel mais secondaire, à traiter comme une
bascule de renderer puis, seulement si le CPU de tessellation devient le mur,
comme une tessellation en compute shader.

Séquencement recommandé : **le moteur précède les calques (vague 3)**, mais
conçu « calque-aware » — le chunk fournit naturellement la structure
render-target-par-calque dont la vague 3 a besoin.

---

## 1. Analyse des limites actuelles

### 1.1 Un mesh par trait : le coût réel

Chaque trait visible est un `MeshSimple` distinct (`main.ts:95`, `meshFromGeo`)
avec sa propre géométrie (`aPosition`, `aUV`, `indices`), sa texture unie 2×2
(`textureFor`) et son transform (`layoutStroke` : `position` + `scale` par frame).
Conséquences :

- **Draw calls / batching.** Pixi 8 sait batcher des meshes *petits et
  partageant leur texture*. Ici deux choses cassent le batch en continu :
  1. la **texture change avec la couleur** (une texture unie par couleur) ;
  2. `strokesLayer.sortableChildren = true` avec `zIndex = id` impose l'**ordre
     de création** au rendu, ce qui **entrelace les couleurs** — donc rebind de
     texture à répétition. Dans le pire cas on tend vers *un draw call par
     trait*. C'est le premier plafond.
- **Coût de montage CPU.** `mountStroke` appelle `tessellateStroke` (spline +
  disques + quads) sur le thread principal, plafonné à `MOUNT_BUDGET = 60`
  tessellations/frame. À `?seed=…` élevé, le remplissage du champ visible est
  étalé sur plusieurs frames ; toute la tessellation dispute les 8,33 ms.
- **`layoutMounted` par frame.** Chaque frame « sale » réécrit `position`/`scale`
  de **tous** les meshes montés (`main.ts:237`). C'est du JS O(mounted) à chaque
  mouvement de caméra — linéaire dans le nombre de traits à l'écran, exactement
  ce qu'on veut supprimer pour aller aux millions.
- **`AlphaFilter` = render-target par trait translucide.** `alphaFilterFor`
  (`main.ts:64`) applique un filtre à chaque mesh d'opacité < 1 : Pixi rend le
  mesh à plat dans une texture intermédiaire **puis** compose. Correct
  visuellement (pas d'assombrissement aux recouvrements internes), mais c'est
  **une passe framebuffer supplémentaire par trait surligneur**. Inutilisable à
  grande échelle : quelques centaines de surligneurs et le budget explose.

### 1.2 Mémoire GPU par trait

- Format de sommet actuel : `aPosition` (2×f32) **+ `aUV` (2×f32) jamais lu**
  (`scratchUv` n'est que des zéros, `tessellate.ts:78`). L'UV est du **gâchis
  net** : ~50 % de la bande passante et de la mémoire de sommet pour rien.
- **Explosion du nombre de sommets.** La tessellation pose un **disque à chaque
  point** de la ligne centrale (12 à 96 segments selon le LOD) + un quad par
  segment. Un trait court mais détaillé peut atteindre plusieurs centaines de
  sommets. C'est le vrai moteur de consommation mémoire, pas le nombre de traits.
- **Churn GC.** La re-tessellation LOD (`retessVisible`) fait
  `destroy()` + `new MeshSimple` : réallocation de buffers et pression GC à
  chaque dérive de zoom.

### 1.3 Ce que le batching Pixi ne peut pas sauver ici

Le batcher de Pixi est pensé pour des sprites/quads homogènes. Nos meshes ont
des géométries hétérogènes, des textures qui changent par couleur et un ordre de
rendu imposé qui entrelace tout. **On ne gagnera pas en réglant Pixi** : il faut
changer l'unité de rendu. C'est l'objet de la section 2.

---

## 2. Architecture cible : géométrie fusionnée par nœud de quadtree

### 2.1 Principe : le chunk statique

Unité de rendu = **le chunk**, pas le trait. Un chunk correspond à un **nœud de
quadtree** (ou à un niveau « chunk » choisi de l'arbre) et contient la géométrie
**concaténée** de tous les traits de ce nœud, dans un **seul** buffer de sommets
+ un seul buffer d'indices, à un **LOD unique** cohérent avec l'échelle du nœud.

Gains directs :

- **N draw calls → 1** par chunk (par couche).
- **Plus de rebind de texture** : la couleur devient un **attribut de sommet**.
- **Transform amorti** : un seul uniforme (translation + échelle, ou `mat3`) par
  chunk et par frame, au lieu d'un `position/scale` par trait. `layoutMounted`
  disparaît, remplacé par « mettre à jour l'uniforme des ~50–300 chunks visibles ».
- **Chunk statique** : tant que la caméra bouge sans changer le LOD du chunk, on
  **ne retouche pas ses buffers** — on ne fait que bouger son uniforme. C'est la
  bascule qui rend le pan/zoom indépendant du nombre de traits.

### 2.2 Shader custom + format de sommet

Un `Shader` Pixi 8 (programme GLSL, plus tard son jumeau WGSL — cf. §3) sur une
`Geometry` à attributs :

- `aPosition : vec2<f32>` — **coordonnées locales au nœud** (petites : essentiel
  pour la précision à ×10^12, exactement la raison d'être des coordonnées
  locales des tuiles et du quadtree actuels).
- `aColor : rgba8` (4 octets, normalisé) — **couleur ET opacité par sommet**.

Uniformes par chunk : `uTranslate` (vec2), `uScale` (f32 ou vec2), `uViewport`.
Blend : alpha prémultiplié.

**Format : 8 octets pos + 4 octets couleur = 12 octets/sommet**, contre 16 (pos
+ UV gâché) aujourd'hui. On supprime l'UV et on rétrécit la couleur : ~25 % de
mémoire de sommet en moins, et la couleur cesse d'être un rebind.

### 2.3 Le point délicat : l'opacité du surligneur

Porter l'alpha par sommet **supprime l'`AlphaFilter`** (plus de render-target par
trait). Contrepartie : un trait surligneur **qui se recoupe lui-même
s'assombrit** aux recouvrements (ce que l'`AlphaFilter` évitait en aplatissant
d'abord). Trois réponses, par ordre de préférence :

1. **Déplacer la sémantique d'opacité au niveau du calque (vague 3).** Un
   surligneur sur son calque, composé à l'opacité du calque, donne le rendu
   « aplati » correct. C'est l'argument fort pour co-concevoir moteur et calques
   (§6). L'assombrissement *intra-calque* d'un même trait sur lui-même reste, mais
   il est marginal et acceptable en champ moyen/lointain.
2. **Garder une passe à plat uniquement pour le surligneur de proximité** (les
   quelques traits récents/proches), via un mini render-target partagé — pas un
   filtre par trait.
3. **Accepter l'approximation** en champ moyen/lointain (déjà le cas des tuiles,
   qui pré-mélangent vers le papier, `tiles.ts:mixToPaper`).

À trancher par **test ressenti de Reda** sur le surligneur avant de figer.

### 2.4 Pools de buffers

- **Pool de buffers GPU à tailles étagées** (p. ex. 64 Ko / 256 Ko / 1 Mo). Un
  chunk emprunte un buffer dimensionné à sa géométrie ; à la ré-cuisson ou à
  l'éviction, il le rend au pool. Zéro `gl.bufferData` répété, zéro churn GC.
- Mises à jour par `bufferSubData` (append d'un trait, effacement) plutôt que
  réallocation.
- **Piège majeur (mémoire projet)** : *ne jamais muter le buffer d'un chunk qui
  est dessiné dans la frame courante*. Règle : **tous les commits
  (`bufferSubData`) se font en tête de frame, avant le rendu**, sur des buffers
  non encore soumis ; ou double-buffering du chunk en cours d'édition. Le chunk
  aggrave le piège « ne pas muter un mesh en scène » car un chunk est partagé par
  beaucoup de traits — la discipline de commit est non négociable.

### 2.5 Insertion / suppression incrémentale d'un trait

- **Insertion (fin de trait, `endStroke`).** Tesseller le nouveau trait, puis
  **append** de sa géométrie à la fin des buffers de son chunk via `bufferSubData`
  (si capacité restante ; sinon promotion vers un buffer plus grand du pool).
  Coût O(taille du trait), **pas de re-cuisson du chunk**. On enregistre par trait
  son `[offsetSommet, nbSommets, offsetIndex, nbIndex]` dans le chunk.
  → Le **trait en cours reste un mesh dynamique séparé** (comme aujourd'hui,
  `liveMesh`), committé dans son chunk seulement à `endStroke`. Le chemin
  pointeur→pixel n'est pas touché.
- **Suppression (gomme, lasso).** L'ordre `zIndex` interdit le swap-remove.
  Solution : **triangles dégénérés** — réécrire les indices du trait supprimé
  vers un même sommet (triangles d'aire nulle, rejetés par le GPU), un
  `bufferSubData` O(nbIndex). Trou laissé en place mais rendu correct et ordre
  préservé. **Compaction paresseuse** du chunk en arrière-plan quand le taux de
  trous dépasse un seuil (p. ex. 20 %). C'est le schéma « tombstone + compaction »
  classique.
- **Undo/redo** : `restoreStroke` re-append (ou ré-active les indices si non
  encore compactés) ; `removeStroke` dégénère. Compatible avec l'historique
  illimité actuel.

### 2.6 Interaction avec le LOD et l'ordre de création (zIndex)

- **LOD par chunk, pas par trait.** Chaque chunk est cuit à un détail
  correspondant à `taille_monde_du_nœud × zoom`. Quand le zoom dérive hors de la
  bande valide du chunk, on **re-cuit ce chunk** (arrière-plan, budgété) — bien
  moins souvent que la re-tessellation par trait actuelle, car un chunk amortit
  la re-cuisson sur des milliers de traits. Le niveau du nœud **donne** le palier
  LOD : nœud dont les traits font ~2 px → cuisson « un quad par trait » (comme les
  tuiles aujourd'hui) ; nœud plein écran → tessellation fine. **Cela unifie le
  chemin tuile et le chemin mesh en un continuum « chunk à un LOD »** : un chunk
  dont la taille apparente devient minuscule peut être cuit en **tuile raster**
  (on garde `tiles.ts` pour le champ très lointain ; chunks vectoriels aux
  échelles de travail).
- **Ordre de création.** Dans un chunk, on cuit les traits **par id croissant** :
  l'index buffer respecte l'empilement. Entre deux chunks **qui se recouvrent à
  l'écran**, l'ordre global exact entre leurs traits peut être approximé.
  Atténuation : le quadtree **loose** garde un trait dans le plus petit nœud qui
  le contient, donc deux traits qui se recouvrent spatialement vivent presque
  toujours dans le **même** chunk (ordre exact préservé). Le cas résiduel
  (recouvrement entre chunks voisins de même échelle) est rare et visuellement
  bénin. **C'est le compromis assumé qui rend le chunking possible** — l'ordre
  global parfait exigerait un tri global qui détruirait tout le gain. À vérifier
  visuellement sur semis denses recouvrants (validation).

### 2.7 Compatibilité avec les CALQUES (vague 3)

Le moteur doit **composer par calque**. Extension naturelle du chunk :

- **Chunks groupés par calque.** Chaque calque possède son propre ensemble de
  chunks + son **render target** (`RenderTexture`).
- **Rendu** : pour chaque calque, dessiner ses chunks visibles dans son target ;
  puis **composer les targets** dans l'ordre, avec **shaders de mode de fusion**
  (Normal, Multiply, Screen, Overlay, Add — cf. `recherche-procreate.md` §4) et
  l'opacité de calque.
- Seul le **calque actif** reçoit les insertions incrémentales ; les autres sont
  statiques (aucun coût hors composition).
- La sémantique d'opacité/fusion (dont le surligneur, §2.3) **vit à la
  composition**, ce qui résout proprement la question de l'`AlphaFilter`.

Conséquence de conception : **stubber dès maintenant le seam « un render target
par calque »** (un calque implicite unique = un target) pour que la vague 3 soit
purement additive.

---

## 3. WebGL2 (actuel) vs WebGPU

### 3.1 Où en est le rendu actuel

Pixi est initialisé `preference: 'webgl'` (`main.ts:31`) → **WebGL2** sur
navigateur moderne (repli WebGL1). Des capacités WebGL2 restent inexploitées :
VAO (gérés par Pixi), `drawElementsInstanced`, buffers plus grands. Le **chunk
n'a pas besoin de WebGPU** : la fusion de géométrie, la couleur par sommet et les
buffers statiques sont du WebGL2 pur et livrent l'essentiel du gain (effondrement
des draw calls, fin des rebinds, transform amorti).

### 3.2 Gains réels de WebGPU

- **Moins d'overhead CPU par draw call** (render bundles) — utile si beaucoup de
  chunks, mais on en aura peu (dizaines à quelques centaines).
- **Compute shaders → tessellation GPU.** Le vrai prix long terme : décharger la
  génération de ruban (façon perfect-freehand) du thread principal, qui est le
  goulet CPU actuel (`MOUNT_BUDGET`). Les points de traits vivent dans un storage
  buffer, tessellés à la demande côté GPU.
- **OffscreenCanvas + worker** mieux intégrés.

Pour notre cas, WebGPU n'est décisif **que** si le CPU de tessellation devient le
mur. Le chunk + LOD par chunk réduit déjà énormément la fréquence de
tessellation.

### 3.3 Support navigateurs 2026

- **WebGPU** : stable Chrome/Edge depuis 2023 ; **Safari 17.4+ (2024)** stable
  macOS/iOS ; Firefox déployé (Windows 2025, autres plateformes en cours). À
  mi-2026, largement disponible **sur la cible** (MacBook Air, Safari + Chrome,
  backend Metal — excellent fit). Restent des trous (vieux matériel, Firefox
  Linux) → **repli WebGL2 obligatoire**.

### 3.4 Chemin de migration progressif sous Pixi 8

Pixi 8 a un **renderer WebGPU** (`preference: 'webgpu'`) et une API scene-graph
agnostique. Le point de friction : les **shaders custom** diffèrent (GLSL vs
WGSL) ; `GpuProgram`/`Shader` de Pixi acceptent les deux, mais il faut **écrire
les deux variantes** du shader de chunk.

Séquence recommandée :

1. **Chunk en WebGL2** (Pixi `Geometry` + `Shader` GLSL), `preference: 'webgl'`.
   Livrer. À lui seul, cela porte à des **centaines de milliers** de traits
   vectoriels.
2. **Jumeau WGSL** du shader de chunk ; bascule `preference: 'webgpu'` **avec
   repli WebGL2** ; mesurer. Risque faible (Pixi abstrait le renderer).
3. **Seulement si** la tessellation CPU est prouvée bloquante : passe **compute
   WebGPU** de tessellation. Pixi n'expose pas proprement le compute → territoire
   **hors Pixi** (passe WebGPU custom écrivant dans des buffers que Pixi dessine,
   ou renderer entièrement custom). Effort maximal, **en dernier**, sur besoin
   mesuré.

**Recommandation : ne pas sortir de Pixi maintenant.** Chunks WebGL2 d'abord ;
WebGPU comme flip de renderer ; compute custom comme échappatoire prouvée.

---

## 4. Budgets chiffrés — MacBook Air 8 Go

Hypothèse : GPU intégré (Apple Silicon partage la RAM système ; ou Intel Iris).
Mémoire GPU partagée avec 8 Go → viser prudemment **< ~400 Mo** pour nos
buffers/textures, marge pour le navigateur.

### 4.1 Sommets par trait (cibles)

| Échelle | Détail | Sommets/trait |
|---|---|---|
| Travail (plein écran, fin) | tessellation complète | ~40–120 |
| Champ moyen (chunk LOD grossier) | disques réduits (~8 seg) + quads | ~8–20 |
| Champ lointain | 1 quad sur bbox | 4 |

Format chunk : **12 octets/sommet** (pos vec2 8 o + couleur rgba8 4 o).

### 4.2 Mémoire résidente

- 1 000 000 traits × 15 sommets moyens × 12 o ≈ **180 Mo** sommets + ~**120 Mo**
  indices ≈ **300 Mo** *si tout était résident* — mais on ne garde résident que
  **les chunks visibles + marge**.
- Budget de résidence cible : **~150 k–300 k traits** de géométrie vectorielle
  résidente (~50–90 Mo) + cache tuiles (64 × 512² × 4 o = **64 Mo**) + render
  targets de calques (2560×1600×4 o × dpr ≈ **~32 Mo/calque**, quelques calques).
  **Total GPU visé < ~400 Mo.**

### 4.3 Budget de frame (120 Hz = 8,33 ms ; plancher 60)

| Poste | Cible |
|---|---|
| Caméra + cull (requête quadtree) | < 0,7 ms |
| MàJ uniformes des ~50–300 chunks visibles | < 0,3 ms |
| Commit incrémental du trait en cours | < 0,5 ms |
| Re-cuisson arrière-plan (LOD/compaction), budgétée | ≤ 1,5 ms |
| GPU (dizaines de draw calls chunk + composition calques) | < 3–4 ms |
| Marge | ~1 ms |

### 4.4 Cibles agrégées

- **Draw calls** : de ~3 500 (aujourd'hui, un par mesh, pire avec filtres) à
  **~50–300** (chunks visibles × calques).
- **Traits vectoriels à l'écran** : de 3 500 à **200 k–1 M** selon le LOD.
- Le concept `MAX_MOUNTED` est remplacé par **un plafond de chunks résidents**
  (p. ex. 256), chacun contenant jusqu'à N traits.

---

## 5. Plan d'exécution en tranches testables

Chaque tranche se termine par un **test ressenti de Reda** (règle n°1) en plus
des benchs `?seed=`.

### Tranche A — Renderer par chunks, mono-couche (WebGL2)

- Remplacer le mesh-par-trait par un **chunk-par-nœud** : `Shader` Pixi GLSL,
  `aPosition` + `aColor(rgba)`, uniforme transform par chunk. Cuisson d'un chunk
  depuis ses traits à un LOD unique.
- Opacité → alpha par sommet (assombrissement surligneur toléré à ce stade).
- Supprimer `layoutMounted` (transform devient uniforme de chunk) et
  l'`AlphaFilter`.
- **Validation** : `?seed=500000` à l'échelle de travail → 60 fps garanti / 120
  opportuniste ; **draw calls < 300** (mesurés via l'inspecteur Pixi/Spector) ;
  pan sans à-coup de rebind ; parité visuelle vs actuel en zoom moyen. Feu vert
  ressenti Reda.

### Tranche B — Incrémental + LOD par chunk + fusion avec les tuiles

- Append à `endStroke` (`bufferSubData`), suppression par triangles dégénérés
  (gomme/lasso), compaction paresseuse en arrière-plan. Re-cuisson LOD par chunk
  sur dérive de zoom, budgétée. Unifier le champ lointain : chunk minuscule cuit
  en tuile raster (`tiles.ts` réutilisé).
- **Validation** : `?seed=1000000` → pan/zoom fluide ; **dessin en direct sans
  accroc pendant que des chunks (re)cuisent** ; gomme/lasso instantanés ; frame
  **p95 < 8,33 ms** à l'échelle de travail ; tracer un trait dans un canvas 1 M
  sans hoquet de re-cuisson complète. Feu vert Reda.

### Tranche C — Pools de buffers + budgets mémoire + robustesse

- Pool de buffers à tailles étagées, éviction LRU par chunk, **plafond mémoire
  GPU dur**. Rebase (origine flottante) traité en **décalant les uniformes de
  chunk** (coordonnées locales au nœud → rebase O(1), comme le quadtree
  aujourd'hui), **sans re-cuisson**. Vérifier l'absence de fuite (discipline
  `destroy`, **jamais `destroy(true)` sur ressource partagée du pool**).
- **Validation** : session longue, **mémoire GPU stable** (pas de fuite) ; rebase
  à ×10^12 sans écran blanc ; `?seed=1000000` tenu plusieurs minutes. Feu vert
  Reda.

### Tranche D — Continuum de LOD (ressenti zones froides)

Constat (analyse vidéo 2026-07-18, décision Reda) : les parasites résiduels
sur `?seed=500000` sont des **flashs transitoires < 1 s** au chargement d'une
zone froide. Trois mécanismes en cause : bascules **binaires** de couches
(chunks ↔ tuiles, une frame suffit pour faire apparaître/disparaître un plan
entier) ; bouche-trous de tuiles **arbitraires** (« toute tuile en cache qui
intersecte la vue », sélection instable → fantômes qui surgissent puis
disparaissent) ; **trou blanc** entre l'épuisement du fallback (borné à 2
niveaux) et la fin du remplissage des chunks.

Principe (§2.6) : toute région visible a TOUJOURS une représentation, du
plus grossier au plus fin, et chaque remplacement est hiérarchique et fondu :

- **Tuiles opaques (fond papier)** : la pyramide se recouvre proprement
  (descendant par-dessus ancêtre), plus de fantômes par transparence.
- **Relève strictement hiérarchique** : une tuile manquante est couverte par
  son **ancêtre cuit le plus proche** (borné à 2 niveaux : au-delà, la tuile
  agrandie — sous-échantillonnée + compensée en largeur — montre des traits
  qui n'existent pas à cette échelle = traits parasites, retour Reda en
  direct 2026-07-18) et/ou ses **descendants directs** (≤ 8 niveaux :
  contenu réel plus fin, jamais fantôme) — jamais une tuile quelconque de la
  vue. Zone froide au-delà de 2 niveaux : papier + émergence des chunks
  (comportement validé), pas de mensonge raster.
- **Fondus** (150 ms in / 220 ms out) au lieu des bascules binaires de
  visibilité ; hystérésis 400 ms sur le besoin de tuiles (l'oscillation de
  la file de montage ne fait plus pomper la couche).
- **Les chunks vectoriels dessinent PAR-DESSUS la base raster** : le
  remplissage d'une zone froide se lit comme une **mise au point** (net
  remplace flou), pas comme une apparition.
- La couverture (`coverageComplete`) ne compte une tuile que **fondue à
  100 %** → les chunks ne se cachent qu'après le fondu terminé.
- **Tuiles UNIQUEMENT en champ lointain (`farMode`)**. À l'échelle de
  travail, le modèle tuile (requête bbox + sous-échantillonnage + rubans à
  largeur constante) MENT : une tuile profonde peut perdre le trait couvrant
  et montrer des fragments de voisins → c'étaient LES « traits fantômes »
  historiques pendant le remplissage d'une zone froide (diagnostic par
  planche-contact, 2026-07-18). Le continuum à l'échelle de travail =
  papier + émergence des chunks.
- **Fondu d'apparition PAR TRAIT dans le shader de chunk** : attribut
  `aBirth` (f32/sommet, naissance en s) + uniforme partagé `uNow` (une
  écriture/frame sur le shader unique) → tout trait monté en différé émerge
  en ~150 ms. Coût CPU nul, aucune retouche de buffer. Le trait qui vient
  d'être dessiné et les recuissons LOD gardent `birth` (pas de re-flash).
- **Sous-échantillonnage compensé** : tuile dense 1 trait sur N → largeur
  ×√N (masse d'encre perçue constante d'un niveau à l'autre — fini la vue
  globale délavée). **Jobs de cuisson périmés abandonnés** dès que le
  niveau courant change (sinon un dézoom rapide sérialise des cuissons
  obsolètes et la couverture « n'arrive jamais »).

Validé par planche-contact (captures toutes les 5 frames pilotées) sur
`?seed=500000` ET `?seed=1000000` : zéro fantôme sur ×0,03 → ×2 651 ;
contours opaques lisses à tous les paliers (dessin + re-zoom ×8 par niveau).

Seconde passe (retour test manuel Reda — contours dégradés à la frontière
dense↔travail, encoches à fort zoom, saccades) :
- **Tuiles à résolution Retina** : niveau de pyramide décalé de log2(dpr)
  (un texel ≈ un pixel machine) — la base raster n'est plus floue/crénelée
  ×2 sur l'écran cible.
- **Cap de finesse de spline 8 → 20** : les encoches en dents de scie des
  courbes intérieures à ×100-200 (flèche de corde > 1 px écran) disparaissent.
- **TOUT le travail différé est budgété PAR LE TEMPS** : file de montage
  (2,5 ms, montage grossier si > 400 en attente — le LOD raffine ensuite),
  recuisson de chunk EN TRANCHES dans un chunk de coulisse (bascule atomique,
  l'ancien reste affiché — leçon n°13), collecte de cuisson de tuile
  incrémentale (curseur quadtree résumable — fini la pointe ~110 ms à 1M),
  rendu de tuile par LOT DE COULEUR (clear:false) au lieu d'un rendu
  monolithique de ~60 k quads, lots en typed arrays (fini les pointes GC des
  number[] géants). Zoom avant mesuré : 0 frame > 8,33 ms sur 90 frames.
- Instrumentation par phase exposée : `__encre.perf()` (max glissants
  refresh/chunks/mount/tiles, remis à zéro à la lecture).

Points connus restants :
- **Surligneur** : chapelet de disques visible à fort zoom (retrait de
  l'AlphaFilter, §2.3) — résolution à la composition par calque (vague 3).
- Bande de papier transitoire en vue globale quand un dessin invalide des
  tuiles (recuisson < 1 s, accélérée ×3).
- Pointe ~10-20 ms possible au premier `refreshVisible` après bascule de
  mode dense (requête bornée mais profonde) — à lisser si ressenti.
- Les mesures GPU (rendu de tuile) dans une fenêtre Chrome OCCLUSE ne sont
  pas représentatives (compositeur déprioritisé) — seule la fenêtre au
  premier plan de Reda fait foi.
- CORRIGÉ (passe finale) : `Chunk.destroy()` détruit désormais explicitement
  la geometry et ses 5 buffers GPU (par-chunk, jamais partagés — le shader
  partagé n'est pas touché) ; `mesh.destroy()` seul ne faisait que détacher,
  et la recuisson continue aurait accumulé de la VRAM entre GC Pixi.
- `aBirth`/`uNow` en secondes f32 → escalier de fondu visible seulement
  après plusieurs jours de session (cosmétique).

Troisième passe (retour Reda « zoom et dézoom parfaits, restent les
contours et de petits fantômes à froid ») :
- **LOD figé corrigé** (leçon n°33) : la recuisson fine débordait la
  capacité → le trait débordant repassait par add() → qui annulait la
  recuisson de sa propre cellule → boucle d'annulation silencieuse → détail
  grossier à jamais (chapeaux à facettes). Désormais add() ROUTE vers une
  autre entrée (jamais l'entrée en recuisson) ; capacité de coulisse doublée
  (bornée 1<<16 sommets) quand le détail monte.
- **Relève par ancêtre limitée au mode dense** : près de la frontière, les
  traits sub-pixel cuits en mini-carrés (plancher 0,9 px) agrandis ×2-4
  faisaient les « tout petits traits fantômes » du zoom à froid.

- **Validation finale** : protocole « 8 zooms » + planches-contact +
  chapeaux ronds convergés vérifiés à ×30/×271 ; **FEU VERT ressenti Reda
  le 2026-07-18** (« zoom et dézoom parfaits », puis « c'est ok pour moi »
  après les correctifs contours/fantômes).

### Tranche E (optionnelle) — Bascule WebGPU

- Jumeau WGSL du shader de chunk ; `preference: 'webgpu'` **avec repli WebGL2** ;
  mesurer. Tessellation compute **seulement** si la cuisson CPU est le mur prouvé.
- **Validation** : parité visuelle et perf **≥ WebGL2** sur MacBook Air
  Safari/Chrome ; repli WebGL2 fonctionnel.

### 5.1 Risques et pièges connus du projet

- **Muter un buffer en scène** (mémoire « pièges ») — aggravé par le chunk
  partagé. Règle : commits `bufferSubData` **en tête de frame**, avant rendu, sur
  buffers non soumis ; sinon double-buffering du chunk édité.
- **`destroy(true)` interdit** sur ressources partagées (buffers du pool). La
  couleur devenant un attribut, le piège « texture unie partagée » disparaît,
  mais le **buffer de pool partagé** le remplace — même discipline.
- **earcut toujours interdit** sur contours auto-intersectants : on **conserve**
  la tessellation quads + disques actuelle, seulement concaténée. Aucun
  triangulateur générique.
- **Retrait de l'`AlphaFilter`** change le rendu surligneur → **valider avec
  Reda** ; garder l'option passe-à-plat de proximité (§2.3) s'il refuse
  l'assombrissement.
- **Popping LOD** quand un chunk se re-cuit à un nouveau palier → hystérésis sur
  le seuil de dérive (déjà présent : `drift < 0.3`) et/ou fondu.
- **Ordre global approximé** entre chunks recouvrants → vérifier visuellement sur
  semis denses recouvrants.
- **Précision** : sommets de chunk en **coordonnées locales au nœud** (petits
  floats) — indispensable à ×10^12, comme les tuiles et le quadtree.

---

## 6. Séquencement par rapport à la vague 3 (calques)

**Recommandation : le moteur (Tranches A–B) précède les calques, mais est conçu
« calque-aware ».**

Justification :

1. **Les calques sont un multiplicateur de coût** (N calques × chunks +
   composition). Les bâtir **sur l'engine actuel** (mesh-par-trait +
   `AlphaFilter`) multiplierait par le nombre de calques un coût **déjà
   limitant** — on toucherait le mur plus vite, puis il faudrait **réécrire
   l'engine quand même**, en jetant la plomberie calque.
2. **Le chunk fournit gratuitement la structure dont les calques ont besoin**
   (chunks groupés par calque → render target → composition). Faire l'engine
   d'abord transforme la vague 3 en « instancier l'ensemble de chunks par calque
   + une passe de composition » plutôt qu'un chantier from-scratch.
3. **La sémantique opacité/fusion des calques est l'endroit propre pour résoudre
   la question du surligneur** (§2.3) : la simplification « alpha par sommet » de
   l'engine est **validée** par le design calque, pas contredite par lui.
4. À l'inverse, **faire les calques d'abord** gaspille de l'effort et **ne
   dérisque pas** l'objectif « millions de traits » (la vraie promesse Fractile).

Nuance importante : **ne pas construire tout l'engine dans le vide.** Tranches
A/B (chunks, incrémental, LOD) d'abord — c'est ce qui débloque les millions et
c'est **agnostique aux calques**. Puis, en attaquant la vague 3, **étendre les
chunks au multi-calque + ajouter la passe de composition** (petit delta), avec le
**seam render-target stubé** dès l'engine (un calque implicite = un target). Ainsi
la vague 3 est **additive**, pas une réécriture.

> En une phrase : **moteur maintenant, calques ensuite, seam calque stubé dès
> maintenant.**
