# Vague 3 — Calques & compositing : conception et tranches

> Suite directe de `docs/moteur-millions.md` §2.7/§6 : le moteur chunké est
> validé (tranches A-D, feu vert Reda 2026-07-18), la vague 3 doit être
> **additive** — « instancier l'ensemble de chunks par calque + une passe de
> composition », pas une réécriture. Périmètre complet de la vague :
> `docs/plan-vagues.md` §Vague 3.

## 1. Architecture retenue (tranche A)

### 1.1 Un ChunkField par calque

Chaque calque possède :

- son **ChunkField** (chunks à depth buffer par trait — l'empilement interne
  du calque est inchangé, ids globaux croissants) ;
- son conteneur de **meshes individuels** (traits verrouillés Thickness Lock
  + moteur legacy `?legacy=1`), `zIndex = id` ;
- un **root** = [chunks, meshes, (liveMesh si actif)].

Le trait en cours (liveMesh) vit dans le root du calque **actif** : le
chemin pointeur→pixel est inchangé (mêmes objets, même upload), il est
simplement composé avec son calque — c'est ce qui donne la sémantique
« glaze » du surligneur au niveau du calque (§2.3 du doc moteur).

### 1.2 Composition : RT MSAA partagé + accumulateur

Piège vérifié dans le source Pixi 8.19 : une `RenderTexture` nue est
enveloppée dans un `RenderTarget` **sans depth buffer**
(`defaultOptions.depth = false`) — le depth test des chunks serait
silencieusement faux. Et un RT MSAA×4 + depth **par calque** coûterait
~180 Mo/calque à 2880×1800 : intenable sur 8 Go.

D'où le schéma à **mémoire constante quel que soit le nombre de calques** :

1. **UN** `RenderTarget` partagé plein écran : `colorTextures: 1,
   antialias: true (MSAA×4), depth: true, stencil: true` — le calque y est
   rendu comme il l'était dans le backbuffer (même AA, même depth).
2. **UN** accumulateur (`RenderTexture` simple) : effacé au **papier
   opaque**, puis chaque calque visible y est blitté (sprite du RT résolu)
   avec `alpha = opacité du calque` et `blendMode` natif GL.
3. La scène n'affiche qu'**un sprite** (l'accumulateur), sous les overlays
   (sélection, lasso, gomme) et au-dessus des tuiles.

Coût mémoire composite (2880×1800×dpr2) : ~83 Mo MSAA couleur + ~83 Mo MSAA
depth + ~21 Mo résolution + ~21 Mo accumulateur ≈ **~210 Mo, indépendant du
nombre de calques**. Alloué paresseusement : **zéro octet tant qu'il n'y a
qu'un calque**.

Bonus structurel : l'accumulateur EST le backdrop — les blend modes
« advanced » (Overlay, Darken/Lighten, HSL) de la tranche B pourront le
sampler dans un shader (ping-pong A/B) sans changer d'architecture.

### 1.3 Chemin direct mono-calque (zéro régression)

`1 calque && opacité 1 && blend normal` → le root est monté tel quel sur la
scène : pipeline **strictement identique** à l'actuel (bancs `?seed=500000`
/ `1000000` inchangés, aucune allocation). La composition ne s'active qu'à
partir de 2 calques (ou opacité < 1 / blend ≠ normal).

### 1.4 Blend modes (tranche A : natifs GL)

Normal, **Multiply**, **Screen**, **Add** — purs états de blend GL du core
Pixi (vérifié : `blendMap.multiply/screen/add`), gratuits. Overlay,
Darken/Lighten puis HSL : tranche B (`pixi.js/advanced-blend-modes` ou
shader maison sur l'accumulateur).

### 1.5 Outils scoping (comportement Procreate)

Gomme, lasso (sélection/déplacement/suppression) et dessin n'agissent que
sur le **calque actif**. L'historique (⌘Z illimité) couvre : traits (comme
avant) + ajout/suppression/réordonnancement de calque, opacité, blend. La
LIFO de l'historique garantit qu'un calque est toujours restauré avant les
traits qui en dépendent.

### 1.6 Persistance (sans bump de version DB)

- Trait : `layerId` ajouté (enregistrements `v:2` ; les `v:1` chargés →
  calque du bas).
- Calques : un enregistrement `meta['layers']` (liste ordonnée
  {id, nom, visible, opacité, blend}), écrit débouncé comme le reste.

### 1.7 Approximations CONNUES (à montrer à Reda)

- **Tuiles (champ lointain uniquement)** : cuites À PLAT dans l'ordre
  (calque, order), calques masqués sautés. Depuis A44 (2e moitié, 09/11) :
  opacité trait × calque en ALPHA prémultiplié (plus un pré-mélange vers le
  papier, qui effaçait l'encre des calques du dessous), Produit / Écran /
  Ajout cuits par l'état de blend GL de la plage du calque, et toute tuile
  qui porte un translucide cuite à profondeur (le ruban ne se mélange pas
  deux fois à ses joints). Limites nommées : deux traits du MÊME calque
  translucide qui se croisent s'y mélangent deux fois (de près le calque est
  aplati avant son opacité) — et PLUS FORT sous Produit, Écran ou Ajout : deux
  traits du même calque Produit qui se croisent s'y assombrissent deux fois
  (Écran / Ajout : s'éclaircissent deux fois), même opaques, alors que de près
  le calque aplati ne se fusionne qu'une fois avec le dessous ; Superposition et les modes non séparables
  approximés en Normal ; images et dégradés en Normal ; effets absents.
  Cohérent avec la leçon n°31 ; à re-juger à l'œil.
- **Legacy `?legacy=1`** : ordre et visibilité des calques respectés,
  opacité par calque composée pareil (le blit fonctionne aussi pour les
  meshes) — parité complète, sauf perfs d'origine.
- **Rebase (origine flottante)** : corrigé au passage — les ChunkFields
  décalent maintenant leurs entrées (`wx/wy/ox/oy`), les sommets restant
  valides (ils sont relatifs à l'origine du chunk). Avant la vague 3, un
  rebase à ×10^12 laissait les chunks à l'ancienne origine.

## 2. Tranches

### Tranche A — Fondation ✅ (feu vert Reda 2026-07-18)

Modèle + panneau (DOM, hors chemin chaud) : créer/supprimer/renommer/
réordonner, visibilité, **opacité par calque**, blend Normal/Multiply/
Screen/Add, calque actif, undo des opérations de calque, persistance,
tuiles calque-aware. Validation : dessin 2-3 calques fluide, surligneur
composé à l'opacité du calque (fin du chapelet de disques à fort zoom en
travaillant sur calque dédié), bancs 500k/1M inchangés, reload fidèle.
**Feu vert ressenti Reda.**

### Tranche B — Compositing avancé

**3B.1 LIVRÉE (2026-07-18, à valider par Reda)** : vraie **gomme pixel**
(traits « (0,0,0,0) qui écrivent leur profondeur », bande dédiée dessinée
AVANT l'opaque — l'ancien est rejeté/effacé, le plus récent repasse
par-dessus ; aperçu live = mesh transparent depth-write en tête de root ;
mode Pixel/Trait dans le popover gomme ; legacy = trait seul) ;
**dupliquer** / **fusionner vers le bas** (recopie ordonnée, visuel
préservé, undo exact) / **vider le calque** / **Solo** (maintien 450 ms
sur la case de visibilité) ; menu d'options de calque (clic droit).
Ordre de rendu par calque : gomme (ERASE_Z) → cellules opaques → flux
translucide (STREAM_Z).

Reste (3B.2) : Overlay, Darken/Lighten (+ groupes complets puis HSL) via
shader sur l'accumulateur ; **Alpha Lock** (blend DST_ALPHA custom, flux
ordonné) ; fond de canvas / Fill Layer.

### Tranche C — Sélections inter-calques

**3C LIVRÉE (2026-07-19, testée au pixel, à valider par Reda)** :
- **Clipping Mask** : drapeau `clip` positionnel (rangée du bas jamais
  écrêtée ; base = premier calque non-écrêté dessous ; chaîne = calques
  `clip` consécutifs). Rendu : le calque écrêté passe TOUJOURS par la passe
  shader (les 4 modes natifs y ont des index 22-25), source × alpha de
  `clipTex` (copie du calque de base, RT paresseuse). Le shader applique la
  formule W3C complète (backdrop d'alpha quelconque, prémultiplié) —
  bit-exact avec l'ancien quand le backdrop est opaque. Solo = calque brut ;
  champ lointain = approximé normal NON-écrêté (comme les blend modes).
  UI : rangée indentée + flèche ↓, menu clic droit (désactivé rangée du bas).
- **Primary/Secondary** : ⌘clic = sélection secondaire (bleu sombre), chip
  « Sélection : N — annuler », glisser = déplacement groupé (op
  `layer-reorder`), « Supprimer la sélection (N) » en UN pas d'undo (`batch`).
- **Cut/Copy → nouveau calque** : barre de sélection flottante + ⌘C/⌘X →
  calque « De la sélection » au-dessus de l'actif (op `layer-paste`).
- **Fill Layer** : trait-rectangle 2 points embout `flat` (un quad, net à
  tout zoom) — Alpha Lock actif : emprise d'encre, tracé alphaLocked
  (recolore l'encre) ; sinon : la VUE courante (adaptation canvas infini).

Approximations connues à faire juger : fusion vers le bas d'un calque
écrêté = le masque n'est PAS cuit (vectoriel assumé) ; écrêtage non
appliqué dans le champ lointain. Groupes de calques : SEULEMENT si le
besoin se confirme avec Reda.

## 3. Garde-fous (leçons)

- Leçon n°8 : contrats Pixi vérifiés dans le source (depth par défaut,
  MSAA resolve, blendMap, RenderTarget géré).
- Leçon n°27 : chaque règle testée dans chaque mode (direct, composite,
  legacy, tuiles).
- Leçon n°15 : jamais de passe intermédiaire sans AA → RT partagé MSAA×4.
- Méta-piège n°6 : ressources GPU du composite = pool partagé jamais
  détruit en cours de session ; suppression de calque = destroy explicite
  des chunks du calque (geometry + buffers).
- Leçons n°9/34 : rien n'entre en scène sans transform posé à la création.
