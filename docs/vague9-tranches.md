# Vague 9 — Adjustments

> Plan de tranches. Branche `vague9-adjustments`, chaînée sur `vague8-texte`.
> Dossier de gate : `docs/tests-vague9.md`. Régime marathon (décision Reda
> 2026-07-29) : aucun arrêt de tranche pour test manuel, gate global à la fin,
> **jamais de merge sur `main` sans le « c'est bon »**.
>
> Sources : `docs/prompts-reprise.md` § MARATHON rangée VAGUE 9 ;
> `docs/plan-vagues.md` § vague 9 ; `docs/comparatif-procreate.md` §1.11 (6
> rangées) + §2 rangée 9 ; `docs/procreate-handbook/adjustments.md` (12
> sections) ; `docs/lecons-erreurs.md` 40-42, 76, 85 ; le code réel
> (`layers.ts`, `chunkfield.ts`, `chunks.ts`, `blendmodes.ts`, `colordyn.ts`,
> `palette.ts`, `history.ts`, `tiles.ts`, `persist.ts`, `types.ts`).

## 0. Le fait vérifié qui ouvre la vague

**La porte existe et elle est verrouillée depuis le premier jour.**

```
index.html:1708 — <button id="btn-ajust" title="Ajustements — à venir (vague 9)" disabled>
```

Mesuré ce jour sur `src/` :

```
grep -rniE 'hsbAdjust|colorBalance|gradientMap|gaussian|halftone|glitch|liquify|chromatic|bloom|sharpen' src/
→ 0
grep -rniE '\bblur\b' src/
→ 35, dont 35 sont window.blur / perte de focus (stabilize.ts:121, brushstudio.ts:747, …)
```

**Il n'existe aucun code d'ajustement, d'aucune sorte, dans `src/`.** Les seules
maths de couleur présentes servent le sélecteur de la vague 5 et les Color
Dynamics de la vague 4 — et c'est précisément la bonne nouvelle du §1.

Mais — et c'est ce qui change tout le plan — **trois des quatre briques d'un
ajustement de couleur sont déjà écrites, en service, et éprouvées.** Voir §1.

## 1. La question structurante : réécriture vectorielle ou filtre de rendu

C'est LA décision de la vague, et elle n'est pas idéologique : les deux voies
existent réellement dans ce moteur, à des endroits différents, avec des coûts
différents et des murs différents.

### Le fait de modèle

Notre document n'est pas une image. C'est un tableau de traits, et **la couleur
est une propriété du TRAIT**, pas du pixel :

```
types.ts:48   color: string          // un hexa par trait
types.ts:38   alpha: number          // translucidité uniforme (surligneur)
chunks.ts:103 packColor(hex, alpha)  // → un uint32 ABGR prémultiplié
chunkfield.ts:309 …packColor(s.color, s.alpha)  // recopié sur CHAQUE sommet
```

Le chunké **packe la couleur par sommet**. Un trait de 200 sommets porte 200
copies du même uint32. Cette redondance, qui semblait un détail de packing,
est précisément ce qui rend une réécriture de couleur triviale au GPU : il n'y
a rien à re-tesseller, il y a une plage d'un tableau à remplir.

### Voie V — réécriture vectorielle des couleurs

**Elle est déjà branchée. Le code existe et tourne sur le chemin chaud.**

| Brique | Où | État |
|---|---|---|
| Recolorer un trait déjà cuit, sans re-tesseller | `chunkfield.ts:346 recolor(id, color, alpha)` → `chunks.ts:241 recolorSlot()` | **en service** : c'est la teinte de sélection (`main.ts:2339`, `:2771`, `:3072` — `recolor(s.id, s.color, s.alpha * 0.45)`) |
| Les maths TSV sur un hexa | `colordyn.ts:206 couleurDeTrait()` : rgb → hsv → décalage teinte/saturation/clarté/obscurité → rgb | **écrit, éprouvé, auto-testé** (`colorDynSelfTest`, vague 4 Color Dynamics) ; conversions dans `palette.ts:592/628` |
| Un undo bit-exact d'une réécriture en masse | `history.ts:28` op `transform` : tableaux `before`/`after`, undo = **re-swap**, jamais de transformation inverse rejouée | **le patron est là**, il suffit de le décliner |
| Persister le résultat | `persist.ts:140 markDirty(id)`, débounce 800 ms hors chemin chaud | en service |

Ce qui manque est **une op d'historique `recolor` et une passe par lots** — pas
un sous-système.

Propriétés : le zoom infini reste **parfait** (le trait est toujours vectoriel,
il se re-tessellise à toute échelle avec sa nouvelle couleur), l'undo est
**exact au bit** (une couleur est un hexa, pas un flottant : le re-swap ne peut
pas dériver, c'est même plus sûr que le `transform` de la 3E), les tuiles
recuisent la vraie couleur, l'export de la vague 7 sortira juste.

### Voie R — filtre GPU au compositing

**La couture est unique et elle est propre.** Dans `compose()` :

```
layers.ts:730  renderer.render({ container: sc.root, target: this.msaaRT!, clear: true, … })
               ↑ le calque, SEUL, atterrit dans un RT plein écran…
layers.ts:757-782  …puis il est blitté / fusionné dans l'accumulateur
```

Entre ces deux moments, le calque est un bitmap plein écran isolé. **Un filtre
s'insère là, en un seul endroit** : `msaaRT → fxRT` (passe de shader) → le blit
lit `fxRT` au lieu de `msaaRT`. Et le patron de la passe plein écran existe
déjà, écrit et bit-exact : `blendmodes.ts:207 BlendPass` (25 shaders W3C de la
3B.2, quad plein écran, ping-pong).

Propriétés : c'est Procreate à l'identique, tous les effets deviennent des
fragment shaders classiques, l'aperçu est temps réel gratuit. Mais l'image
produite est **raster à une échelle donnée** — voir les murs §3.

### Verdict

| | Couleur (HSB, Balance, Curves, Gradient Map, Invert) | Effets (flous, bruit, Bloom, Glitch, Halftone, aberration) |
|---|---|---|
| Voie retenue | **V — vectorielle** | **R — raster** |
| Pourquoi | le résultat est *une autre couleur d'encre*, donc exprimable dans le modèle ; zoom infini préservé ; undo exact ; briques déjà écrites | le résultat est *un voisinage de pixels* — un flou n'a aucune expression dans « une couleur par trait » |
| Mur | un seul, sémantique (§3, mur n°4) | trois, dont deux structurels (§3) |

**Ce n'est pas un compromis mou, c'est la lecture honnête du modèle.** Un
ajustement de teinte *est* une opération vectorielle chez nous ; un flou ne
l'est pas et ne le sera jamais. Les forcer dans le même pipeline coûterait la
propriété n°1 du projet (le zoom infini) pour rien.

> ⚠️ Conséquence assumée : **deux entrées voisines du même menu n'auront pas la
> même physique.** HSB reste net à ×10 000 ; Gaussian Blur, non. C'est le
> risque n°1 de la vague (§6) et il se traite par l'UI, pas par le moteur.

## 2. Les tranches

Ordre **strictement décroissant en valeur/effort**, chaque tranche livrable
seule. La vague 9 est la neuvième du marathon : elle sera probablement entamée
sans être finie. **T1→T4 forment un tout cohérent** — « les corrections
couleur » — qui est exactement la priorité imposée par le cap. Si le marathon
s'arrête à T4, la vague a livré sa promesse.

| # | Tranche | Contenu | Voie | Taille |
|---|---|---|---|---|
| **T1** | **La coquille non destructive + HSB** | menu baguette en 2 moitiés, barre de valeur « glisser = % », menu Preview/Apply/Reset/Cancel, indicateur d'état + sortie ; **HSB de bout en bout** (3 curseurs) ; op d'historique `recolor` ; passe de recoloration **par lots** | V | **L** — elle paie toute la plomberie |
| **T2** | **Color Balance + Invert** | 3 curseurs appariés R↔C / G↔M / B↔J, pondération Shadows / Midtones / Highlights par luminance du trait ; Invert de calque (`comparatif` §2 rangée 9) | V | S |
| **T3** | **Curves + histogramme** | graphe, jusqu'à 11 nœuds, canaux R/G/B + gamma ; **histogramme pondéré par l'aire d'encre** (§2.3) | V | M |
| **T4** | **Gradient Map + Recolor** | 8 presets (Mystic…Mocha), dégradé perso ≤ 12 points, mappage par luminance du trait | V | M |
| **T5** | **Le socle de filtre + Gaussian Blur** | couture `layers.ts:730`, `fxRT`, `fxEver` dans `syncMode()`, une passe séparable ; **les trois murs mesurés pour de vrai ici** | R | **L** — elle paie tout le raster |
| **T6** | **Motion Blur + Sharpen + Noise** | direction par glissé ; convolution ; bruit procédural (Clouds/Billows/Ridges, Scale/Octaves/Turbulence, Single/Multi/Additive) | R | M |
| **T7** | **Bloom + Chromatic Aberration + le disque** | seuil→flou→additif (Transition/Size/Burn) ; décalage R/B (Perspective avec point focal, Displace) ; **composant « disque manipulable » réutilisable** | R | M |
| **T8** | **Perspective Blur + Halftone + Glitch** | flou radial (Positional/Directional) sur le disque de T7 ; trame 3 modes ; 4 types de glitch | R | M |
| **T9** | **Mode Pencil (effet peint localement)** | masque RT peint à la brosse, modulant n'importe quel filtre de T5→T8 ; icône *sparkle* sur la brosse | R | **L** |
| — | **Liquify** | **chantier scopé, pas promis** — §5 | V (!) | 3-4 tranches |
| — | **Clone** | hors vague (échantillonnage raster source→destination : suppose un buffer raster persistant du calque, que nous n'avons pas) | — | — |

### 2.1 T1 — la tranche qui décide de tout

Elle livre un seul effet, mais elle écrit **les quatre pièces réutilisées par
T2→T4** et elle est la seule à toucher au cœur.

**(a) La coquille.** Menu en deux moitiés (couleur en haut, filtres en bas,
comme le handbook), barre de valeur en haut avec le % en direct, **glisser
horizontalement sur le canvas = régler** (le geste unifié Procreate — pas un
curseur DOM dans le chemin pointeur), menu d'actions au tap : Preview / Apply /
Reset / Annuler. Règle UX de Reda appliquée sans négociation : **on entre dans
un mode, donc il y a un bandeau qui le nomme, `Échap` qui en sort, et rien ne
s'engage en silence** (voir §4, arbitrage 3).

**(b) L'op d'historique `recolor`.** Jumelle de `transform` (`history.ts:28`) :

```ts
| { type: 'recolor'; ids: Uint32Array; before: Uint32Array; after: Uint32Array }
```

⚠️ **En couleurs PACKÉES (uint32), pas en chaînes hexa.** `StrokeRec.color` est
un `string` : un ajustement sur 100 000 traits mémoriserait 200 000 chaînes
(~8 Mo par pas d'annulation, et l'undo est illimité — dix ajustements = 80 Mo
sur un MacBook Air 8 Go, qui est le PLANCHER de conception). En `Uint32Array` :
**800 Ko** au lieu de 8 Mo, et le re-swap reste bit-exact.

**(c) La passe de recoloration PAR LOTS.** C'est le point technique de la
tranche, et il est chiffré au §3 (mur n°1) : `recolorSlot()` téléverse
**l'intégralité du tampon de couleurs du chunk à chaque appel**. Appelée trait
par trait, elle est inutilisable en masse. La passe doit remplir tous les slots
d'un chunk puis téléverser **une fois**.

**(d) La règle du neutre (leçon n°76), en tête.** Curseurs à 0 = **court-circuit
immédiat**, pas un passage par les maths TSV réglées à zéro. `colordyn.ts:207`
fait déjà exactement ça (`if (neutreActif) return primaire`) — le précédent est
dans la maison. Preuve exigée à la tranche : empreinte des couleurs AVANT/APRÈS
un aller-retour à 0 → identiques au bit.

### 2.2 T2 — pondération tonale sans pixels

Shadows / Midtones / Highlights se décident chez Procreate sur la luminance du
**pixel**. Chez nous, sur la luminance du **trait** (une couleur = une
luminance). C'est plus grossier — un trait sombre est traité comme un tout —
et c'est aussi ce que veut dire « une couleur par trait ». À nommer dans le
dossier de gate plutôt qu'à cacher.

### 2.3 T3 — l'histogramme est plus honnête chez nous

Un histogramme Procreate est un readback des pixels de l'écran. Chez nous il se
calcule **sans lire un seul pixel** : parcourir les traits du calque, pondérer
chaque couleur par son aire d'encre approximée (`wSize`, déjà en cache dans
`StrokeRec` pour l'index spatial), accumuler en 256 casiers × 3 canaux.

Deux avantages qui ne sont pas des consolations : c'est **O(traits) sans
lecture GPU synchrone** (les lectures GPU synchrones sont exactement ce qui
calait le pipeline aux vignettes — leçon n°54, mémo d'intérim), et l'histogramme
décrit **le document**, pas la vue courante : il ne change pas quand Reda
déplace la caméra. Sur un canvas infini, un histogramme qui dépend du cadrage
serait un non-sens.

### 2.4 T5 — la tranche où les murs deviennent des chiffres

Elle ne livre qu'un flou gaussien, et c'est voulu : **tout le coût est dans le
socle**, et le flou est l'effet qui expose le plus brutalement le mur du zoom
(mur n°3). Mieux vaut l'apprendre à la première tranche raster qu'à la
quatrième. Trois modifications, chacune avec un précédent :

1. `fxRT` (RenderTexture plein écran) + une passe shader sur le patron exact de
   `BlendPass` ;
2. `fxEver` ajouté au prédicat de `syncMode()` (`layers.ts:1187`) — **exactement
   comme `lockEver` et `eraseEver` y ont été ajoutés** en 3B ; c'est un
   précédent, pas une invention ;
3. la couture au blit, une branche unique en `layers.ts:730-757`.

## 3. Les murs, chiffrés

Trois sont lus dans le code aujourd'hui (chiffres dérivables, méthode donnée) ;
un est sémantique. **Aucun n'est une surprise à découvrir en tranche** — c'est
tout l'objet de ce cadrage.

### Mur n°1 — la recoloration en masse est un piège de tampon (voie V)

```
chunks.ts:130  constructor(vertexCapacity = 1 << 13, …)        → 8 192 sommets
chunks.ts:241  recolorSlot(slot, packed) {
chunks.ts:242    this.col.fill(packed, slot.vertexStart, …)
chunks.ts:243    this.colBuf.update(this.usedVerts * 4)          ← TOUT le tampon
```

Un chunk plein = 8 192 sommets × 4 octets = **32 Ko téléversés par appel**,
quelle que soit la taille du slot. La teinte de sélection s'en accommode (on
recolore une poignée de traits). **Un ajustement de calque, non** : 100 000
traits recolorés un par un ≈ **3,2 Go de téléversement GPU**, soit un gel de
plusieurs secondes.

Même piège, deux crans plus loin :

```
tiles.ts:193  invalidate(wx0,…) { for (const [key,t] of this.tiles) … ; this.abandonJob() }
```

`invalidate` parcourt **toutes** les tuiles et abandonne le job de cuisson à
chaque appel. Appelée par trait sur un ajustement de calque, c'est
O(traits × tuiles) **et** une cuisson qui ne finit jamais.

Et le troisième, plus discret : `persist.markDirty(id)` (`persist.ts:140`) sur
100 000 ids fait réécrire tout le document au flush de 800 ms.

**Conception imposée à T1** (les trois se règlent de la même façon) : la
recoloration est **une passe, pas une boucle d'appels unitaires** — remplir
tous les slots, **un** `colBuf.update` par chunk touché, **un** `invalidate`
sur la bbox d'UNION, un marquage de persistance groupé. À mesurer au banc
`?seed=100000` : cible < 100 ms pour l'engagement, et **0 frame > 8,33 ms**
pendant l'aperçu (l'aperçu ne doit pas toucher aux tuiles ni à la persistance
du tout).

### Mur n°2 — le champ lointain ne reçoit pas les filtres (voie R)

En vue dense, les chunks de tous les calques sont **cachés** et les tuiles
raster prennent le relais :

```
layers.ts:673  setFarHidden(hidden) { for (const sc of this.scenes) sc.chunks.layer.visible = !hidden }
layers.ts:740  const blend = this.farMode ? 'normal' : sc.rec.blend   // les blends sont DÉJÀ approximés
layers.ts:713  const clipOn = !this.farMode && …                      // l'écrêtage est DÉJÀ coupé
```

Un filtre posé sur `sc.root` en vue dense filtrerait **un calque vide** : les
tuiles ne passent pas par là. Concrètement, **Reda dézoome et son flou
disparaît**. C'est la forme exacte de la leçon n°31 (une tuile qui montre un
contenu mensonger), et c'est le défaut que son test trouvera en trente
secondes.

Trois issues, par coût croissant : **(a)** l'assumer et l'écrire — c'est déjà
la politique du champ lointain pour les blends et l'écrêtage, donc c'est
cohérent, mais un flou absent se voit infiniment plus qu'un `overlay`
approximé en `normal` ; **(b)** cuire le filtre dans les tuiles (elles sont
déjà cuites par calque, en ordre `(calque, id)`) — correct mais chaque
changement de valeur invalide toutes les tuiles du calque, donc **incompatible
avec l'aperçu temps réel** ; **(c)** interdire la vue dense tant qu'un
ajustement est en aperçu. **Retenu : (a) pendant l'aperçu + (b) à l'engagement**
— l'aperçu vit à l'échelle de travail où les chunks sont visibles, et une fois
`Appliquer` pressé le filtre est cuit dans les tuiles comme le reste. Coût à
mesurer à T5.

### Mur n°3 — un flou ne se re-tessellise pas (voie R, structurel)

C'est le mur franc, celui qu'il ne faut promettre à personne d'avoir résolu.

Procreate a une toile de dimensions finies : « 20 px de flou » y est une
grandeur absolue. Chez nous, `zoom` court sur ~10¹² et un rayon de flou doit
être exprimé dans une unité — et **les deux choix possibles sont mauvais
différemment** :

- **rayon en pixels ÉCRAN** (le plus simple) : le flou est stable à l'écran,
  donc il *rétrécit par rapport au dessin* quand on zoome. À ×10, un contour
  flou devient net. L'effet n'appartient pas au document, il appartient à la
  vitre.
- **rayon en unités MONDE** (retenu) : le flou est stable par rapport au
  dessin, ce qui est la sémantique attendue. Mais son rayon en pixels écran
  vaut `r_monde × zoom` : à ×40, un flou de 20 unités demande **800 px de
  rayon**, soit un noyau séparable de 1 601 taps — impayable en une passe.

**Retenu : rayon en unités monde, avec pyramide.** Au-delà d'un rayon écran de
~32 px, le flou se calcule sur une réduction de puissance de 2 puis se ré-étale
(technique standard, coût constant). Conséquence honnête à écrire dans le
dossier de gate : **en zoomant fort dans une zone floutée, on finit par voir la
résolution à laquelle le flou a été calculé.** C'est vrai de tout flou, dans
tout logiciel ; ce qui est propre à nous, c'est qu'on peut zoomer assez pour
l'atteindre. À mesurer à T5 : le zoom auquel le grain apparaît, et le coût par
frame à ×1, ×10, ×40.

### Mur n°4 — la sémantique diverge sur les translucides (voie V)

Chez Procreate, une courbe s'applique au **pixel composé**. Chez nous, à chaque
**encre** avant composition. Sur de l'opaque : rigoureusement identique. Sur
deux surligneurs croisés : **différent**, parce que `f(a) ⊕ f(b) ≠ f(a ⊕ b)`
pour les formules de fusion — et ce sont exactement les traits qui ont produit
la trilogie des bugs 40-42.

C'est **le seul endroit** où la voie V change le résultat, et c'est mesurable.
Preuve exigée à T1 : croix de deux surligneurs, HSB à +30° de teinte, planche
de comparaison V contre R sur la même croix, **écart chiffré en px**. Si
l'écart est imperceptible, la question est close ; s'il saute aux yeux,
l'arbitrage remonte à Reda avec l'image (§4, arbitrage 2).

## 4. Les arbitrages pris en autonomie

Régime marathon : ils sont **appliqués**, pas suspendus. Reda les juge à
l'usage au gate global.

1. **Couleur = vectoriel, effets = raster** (§1). C'est l'arbitrage-mère. Pris
   parce que le contraire coûterait le zoom infini sur les quatre outils où
   il est gratuit de le garder.
2. **La divergence sur les translucides (mur n°4) est acceptée par défaut**, et
   chiffrée à T1 plutôt que débattue à vide. Si l'écart mesuré est visible,
   c'est une question pour Reda, pas une décision d'agent.
3. **Aucun ajustement ne s'engage en silence.** Sortir du mode sans `Appliquer`
   = **annuler**, et le bandeau le dit avant. Procreate, lui, engage au second
   tap sur l'icône. On s'en écarte volontairement : la règle UX de Reda
   (« jamais d'état sans indicateur ni sortie ») prime sur la parité de geste,
   et un engagement silencieux sur 100 000 traits est irréparable au ressenti
   même s'il est annulable au clavier.
4. **L'ajustement porte sur le CALQUE ACTIF seul**, et l'échec le nomme.
   Précédent direct : le cutter (leçon n°69) — la portée muette avait produit
   « le cutter ne marche pas » alors qu'il coupait.
5. **L'aperçu ne touche ni les tuiles ni la persistance.** Il ne vit que dans
   les tampons de couleur des chunks (voie V) ou dans `fxRT` (voie R). Un
   aperçu qui salit le document est un aperçu qui a déjà engagé.
6. **Clone est hors vague** (pas « plus tard » : hors périmètre de la vague).
   Il suppose un buffer raster persistant du calque, que l'architecture n'a
   pas et ne doit pas acquérir pour ça.

## 5. Liquify — le chantier, scopé (et la bonne surprise)

**Liquify est VECTORIEL chez nous. Ce n'est pas une pirouette : c'est une
conséquence directe d'une décision déjà prise et déjà payée.**

Le handbook et le comparatif le rangent en « displacement map / échantillonnage
raster » (`comparatif` §1.11, rangée Liquify, vague 9+). Cette lecture était
juste **avant le Temps 2 du chantier moteur-ordre**. Depuis, deux faits ont
changé :

- **le rayon est baké par point** (`bakeRadius`, drapeau `bakedRadius`,
  sous-tranche 3) : déplacer les points d'un trait ne re-simule plus sa
  pression. C'est précisément le bug qui avait tué la 3F.1 (leçon n°56 : des
  gros pâtés) et il est **déjà corrigé** ;
- **le patron « réécrire les points, undo par re-swap » est éprouvé** : c'est
  l'op `transform` de la 3E, bit-exacte, validée par Reda.

Donc **Liquify = le transform de la 3E avec un champ non affine à la place
d'une matrice.** Push, Twirl, Pinch, Expand, Edge sont cinq champs de
déplacement analytiques appliqués aux points sous la brosse ; Reconstruct est
une interpolation vers la géométrie `before` déjà mémorisée par l'op. Et le
résultat reste **vectoriel, net à tout zoom** — ce qu'aucun Liquify raster ne
peut offrir.

Deux difficultés réelles, à ne pas minimiser :

1. **La résolution des points.** Un trait droit de 4 points traversé par une
   brosse Push se déforme comme un segment : il faut **subdiviser avant de
   déplacer**, donc décider un pas de subdivision (en unités monde, lié au
   rayon de la brosse) et accepter que le trait grossisse en nombre de points.
   Sur 100 000 traits, c'est un budget mémoire à chiffrer avant de promettre.
2. **Crystals n'est pas vectoriel.** « Disperser en éclats nets » suppose de
   fragmenter la matière, pas de la déplacer. Il sort du chantier.

**Découpage proposé, à n'ouvrir que si le terrain le permet** : L1 champ de
déplacement + Push seul + subdivision (la tranche qui prouve ou tue l'idée) ;
L2 Twirl/Pinch/Expand/Edge (quatre champs, même socle) ; L3 curseurs
Size/Pressure/Distortion/Momentum + Reconstruct ; L4 performance sur document
dense. **Rien de tout cela n'est promis dans cette vague** : le cap dit
« Liquify = chantier à scoper, pas à forcer », et le scope honnête est
« 4 tranches, dont la première est un pari ».

## 6. Les trois risques

1. **La fracture de physique dans un même menu.** HSB reste net à ×10 000 ;
   Gaussian Blur, deux lignes plus bas dans le même menu, se dissout. Aucun
   utilisateur ne lit un plan de vague : il lit un menu. Traitement : les deux
   moitiés du menu (que Procreate a déjà) doivent **dire** ce qu'elles sont —
   « corrections (vectoriel, net à tout zoom) » / « effets (rendus à
   l'échelle) » — et un effet raster doit poser un indicateur persistant sur la
   rangée du calque, comme les indicateurs S/α de la 3B.2.
2. **Le flou qui disparaît au dézoom** (mur n°2). C'est le défaut le plus
   probable du gate, il a la forme exacte de la leçon n°31, et il ne se voit
   sur aucun banc qui reste à l'échelle de travail. Traitement : le protocole
   de test de T5 **impose** un aller-retour ×0,03 → ×2 651 sur une zone
   floutée, en planche-contact, comme la tranche D.
3. **T1 touche les trois sous-systèmes les plus lourds d'un coup** — tampons de
   couleur des chunks, tuiles, persistance — sur 100 000 traits, et chacun
   porte un piège O(n×m) **déjà visible dans le code** (§3, mur n°1). Si le
   traitement par lots n'est pas conçu dès la première ligne, T1 est un gel de
   plusieurs secondes, découvert tard, sur la tranche la plus structurante de
   la vague. Traitement : le banc `?seed=100000` fait partie de la définition
   de fini de T1, pas de sa relecture.

## 7. Ce qui n'est PAS dans cette vague

- **Clone** — hors périmètre (arbitrage 5).
- **Liquify** — chantier scopé §5, ouvert seulement si le terrain le permet.
- **Crystals** (mode de Liquify) — non vectorialisable, hors chantier.
- **Les grains de brosse / Shape / Dual Brush** — vague 8.
- **Un ajustement multi-calques ou de groupe** — la portée est le calque actif
  (arbitrage 4). Un ajustement de groupe supposerait de composer le groupe
  puis de le décomposer : c'est un chantier de compositing, pas une option.
- **Les ajustements NON destructifs persistants** (une pile d'effets vivante,
  rejouée à chaque frame, éditable après coup — les « calques de réglage » de
  Photoshop). Procreate ne les a pas non plus : `Appliquer` engage. On s'aligne.
