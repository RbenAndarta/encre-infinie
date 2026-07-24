# Moteur-ordre — découpler l'ordre d'empilement de l'`id`

> Chantier ouvert 2026-07-22 (reco Opus 4.8, feu vert Reda « je suis ta reco »).
> Pierre angulaire pour REFAIRE la découpe partielle proprement (revert de 3F.1,
> leçon 56) et débloquer une sélection « diverse » (multi-morceaux, booléens,
> plus tard plages de points). Branche `moteur-ordre` (depuis `main` 3E + gomme
> 4.1). NON mergé sur `main` tant que le résultat VISIBLE (sélection) n'est pas
> validé par Reda.

## Le problème

`id` est TRIPLEMENT couplé : numéro de création = **zIndex/profondeur**
(`depthFor`, portée gomme) = **index de `strokes[]`** (identité). Donc découper
un trait (créer des morceaux à ids neufs, en haut) casse l'empilement, la gomme
(dé-gommage, leçon 56) et l'ordre des recouvrements. On ne peut pas insérer un
id « entre » deux existants (c'est un index de tableau).

## La solution : un champ `order` flottant, séparé de `id`

- `id` = **IDENTITÉ** pure : index `strokes[]`, clefs persistance / index spatial
  / slots de chunk / byStroke / history. Immuable, unique.
- `order` = **ORDRE D'EMPILEMENT** : pilote profondeur, zIndex, portée de gomme,
  contiguïté de recuisson, tri de tuile. Flottant. `order = id` à la création ;
  à la DÉCOUPE, les morceaux héritent `order = parent.order + ε·i` → ils se
  glissent dans le créneau du parent (empilement + gomme préservés).

## Confirmation empirique (analyse native EP 2.0.7, 2026-07-24)

Une analyse du bundle Endless Paper 2.0.7 (par Codex, dossier SÉPARÉ hors dépôt
`~/Bureau - MacBook Air de Reda/endless paper ` — **avec espace final**) a été
menée **sans rien déchiffrer** : ressources non chiffrées du bundle, table
d'imports `__LINKEDIT`, `default.metallib`, NIB/storyboards, syslog de l'iPad,
viewer WebXP public. FairPlay chiffre `0x4000`→`0xC6C000` ; ce n'a pas été
touché, et ça n'a rien coûté au résultat.

**Leur panneau de diagnostic contient `Compress ZIndexes` et `Fix Broken
ZIndexes`.** Ces deux boutons prouvent la conception ci-dessous :

- « Compress » n'aurait rien à compresser si le z-index dérivait de l'ordre de
  création (déjà dense) → leur ordre est **creux, avec des trous** ;
- « Fix Broken » n'aurait aucun sens sur un ordre calculé → c'est un **état de
  document autoritaire, découplé de l'identité** ;
- c'est une **maintenance différée** dans des réglages, pas un coût par
  insertion → insérer entre deux objets est gratuit, la recompaction est rare.

Conséquences pour le Temps 2 : garder `order` **creux** (pas dense), ne JAMAIS
recompacter au chargement (ce serait muter le document — récidive de la leçon
36, qui autorise la compaction des `id` mais pas des `order`), et prévoir une
recompaction **explicite et différée** plutôt qu'une renumérotation à chaud.

Autres points utiles : ordre à deux étages chez eux (4 calques FIXES `1 Bottom`
→ `4 Top` + z-index fin par objet — on est déjà au-delà côté calques) ; picking
GPU hors écran (`computeDoesPickVertex/Fragment`) ; persistance par **journal
d'événements** (`Record Events`, `lastSavedLogOffset`, révisions) ; tuiles
confirmées à l'exécution (`tile count: 10414`, 297 avec contenu, tuile GPU max
512 pt) + `Move Origin`/`Prune Tiles` = même forme que notre moteur chunké.

**Clipper2** (booléens/offsets de polygones, open source) est dans leurs
dépendances, avec libtess2, Cu2qu, VTracer, xxHash. C'est la brique qui manque
au point 5 ci-dessous (clip robuste de la polyligne) et à la « sélection
diverse » (lasso booléen Add/Remove/Invert). À évaluer en portage WASM/JS.
⚠️ Clipper2 fait la GÉOMÉTRIE seule : il ne règle ni la pression (point 3) ni
l'ordre (point 4) — les trois pièces ensemble font la découpe correcte.

## Temps 1 — plomberie BIT-IDENTIQUE ✅ (commit de368f0)

Champ `order` (= id) routé partout où l'ordre se calcule : `depthFor(order)`,
`zTarget = bande + order`, contiguïté (`firstOrder`/`lastOrder`, routage tête,
`maxOrder`), portée gomme (ERASE_Z + `depthFor(order)`), zIndex des meshes
(`meshFromGeo(…, order)`), tri de montage + 3 tris de calque. Identité gardée
sur `id`. Comme `order === id`, rendu **bit-identique** — vérifié au banc
(opaque récent-dessus, translucide stable après ajout = leçon 40, gomme,
?seed=100000 dense + perf) ; hot-path-guard RAS.

**2 sites d'ordre laissés sur `id` en Temps 1** (bit-identiques, `id`=`order`),
car l'`id` y sert À LA FOIS de clé de tri ET de lookup (`strokes[id]`) :
`chunkfield.ts` tri de recuisson (`ids.sort`) et `tiles.ts` cuisson de tuile
(clé composite `layerOrder·2³² + id`). Commentés « TEMPS 2 ».

## Temps 2 — la découpe refaite (VISIBLE, à gater par Reda)

1. **Séparer tri-ordre / lookup-id** aux 2 sites couplés (chunkfield recuisson +
   tiles) : trier par `order` en gardant `id` pour le lookup. Fractionnaire →
   PAS de clé composite entière ; utiliser une **permutation d'indices** (trier
   un tableau d'index par `order`) OU un **`order` en point-fixe entier**.
2. **Profondeur des morceaux (garde)** : `depthFor` = `1 − (order+1)·8e-7` ≈ 6,7
   quanta D24 entre deux `order` ENTIERS. Deux `order` séparés de ε donnent
   Δprofondeur `ε·8e-7`, qui ne franchit un quantum que si **ε ≳ 0,15**. Les
   morceaux d'UN trait sont disjoints (sûrs) ; le risque est entre traits
   DIFFÉRENTS qui se chevauchent après plusieurs re-découpes. → **borner
   ε ≳ 0,15**, OU **renormaliser les `order` en entiers par recuisson** (déjà
   anticipé dans le commentaire de `depthFor`), OU pas plus grand / D32F.
3. **Pression BAKÉE par point** (LE fix de la déformation, leçon 56) : un tracé à
   pression SIMULÉE (souris/trackpad) n'a pas de largeur stockée — elle vient de
   la vitesse à la tessellation. À la découpe : rejouer la simulation vitesse
   sur les points de l'original (même accumulateur que `tessellate.ts`), stocker
   la pression EFFECTIVE par point dans les morceaux, `simulatePressure = false`
   dessus → largeur préservée, plus de pâtés. (Un tracé stylet réel garde sa
   pression stockée — déjà correct.)
4. **Persistance** : le schéma `v:2` sérialise `id` mais PAS `order` ; le
   chargement re-dérive `order = id`. Temps 2 : **persister `order`** (champ
   optionnel, défaut = id pour les vieux traits) et l'honorer au chargement,
   sinon l'empilement des traits découpés est perdu entre sessions.
5. **Découpe** (reprend l'algo de `tranche-3f`, tag `tranche-3f-ok`) : clip de la
   polyligne contre le lasso, bords francs (taper coupé aux coupures), op
   d'historique `split` bit-exacte — MAIS morceaux avec `order` hérité (pas id
   neuf) + pression bakée. → dé-gommage réglé (morceaux gardent `order` <
   gomme), plus de déformation.

## Ensuite (au-delà de Temps 2)

Sélection « diverse » sur cette base : multi-morceaux, **lasso booléen**
(Add/Remove/Invert), puis sélection de plages de points / remodelage. Chaque
cran = une petite tranche gatée. (Édition d'ancres bézier « comme Illustrator »
= autre représentation de tracé, décision à part.)
