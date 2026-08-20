BLOQUANT: oui

Passe TERMINÉE (pas partielle). Lignes vérifiées contre `fb35589` (pas contre l'arbre de travail).
Aucun fichier de `src/` touché.

## Le bloquant

**src/main.ts:10358-10375 — `appliquerDistort` laisse les plans de coupe PÉRIMÉS.**
La fonction réécrit les points par homographie et n'écrit aucun `brush` dans son
`StrokeGeom` (`after.push({ points, originX, originY, drawZoom })`, ligne 10375) :
`setStrokeGeometry` ne touche donc pas à la brosse et `cutStartDir`/`cutEndDir`
restent dans un repère qui n'existe plus. C'est exactement la catégorie « état
périmé qui rouvre le défaut en silence », dans la fonction JUMELLE de
`applyXformToStroke` — que le même diff corrige à main.ts:9798-9811 en déclarant
le cas interdit (main.ts:9782-9797). Et ce n'est pas un simple retour à l'arrondi :
le sabotage A du banc chiffre un plan désorienté à **−14,5 % d'aire, il MORD**.
Persisté, sans pas d'historique qui le décrive.

Correction : appliquer la partie linéaire locale de `H` au point de coupure (le
jacobien que `facteurLocal` calcule déjà) ; ou, si c'est hors périmètre, RETIRER
les deux plans dans le `after` — un embout redevenu rond est un défaut connu, un
plan faux est une amputation.

## Le second, à traiter avant commit (hors catégorie, mais MESURÉ)

**src/tessellate.ts:1150-1151 — la fenêtre `avance < r` mange de l'encre valide.**
`|Δ·n| ≤ |Δ|` donne `avance ≤ arc` TOUJOURS : la nouvelle fenêtre est un
SUR-ensemble de l'ancienne, donc elle rouvre la classe d'échec des 443 px (le
morceau revient près d'un plan INFINI loin de la coupure). L'argument du
commentaire (`h ≤ avance`, tessellate.ts:1109-1112) borne `h` par le HAUT : il
prouve « fenêtre ouverte ⇒ le disque touche vraiment le plan », pas « fenêtre
fermée quand l'encre est légitime », qui est la propriété dont dépendaient les
443 px. Sur un ruban qui REBROUSSE, en revanche, elle ne peut pas être pire
qu'avant — tout le risque est du côté du sur-rabattement.

Mesuré sur le vrai tessellateur (scratchpad/garde-fenetre4.mjs) : morceau r = 20,
coupé au début, plan `[1,0]` IDENTIQUE à la devinette (seule la fenêtre diffère),
qui tourne à 90° 5 px après sa coupure puis descend 200 px parallèlement au plan
→ `avance` plafonne à 5 et la fenêtre NE SE FERME JAMAIS :

    coude sec à 5 px   | aire 9025 px² | PERDU 210 px² (2,3 %) | par bande y : -25:16  200:194
    coude + ondulation | aire 9022 px² | PERDU 279 px² (3,1 %) | …            200:245

Les 194 px² sont l'embout ROND de l'AUTRE bout du morceau, tranché à plat par le
plan de départ (`h = 5 < r = 20` jusqu'au dernier sub-point). Réserve honnête :
sondé en appelant `tessellateStroke` directement, pas via le lasso dans le
navigateur.
Correction suggérée : un LOQUET monotone plutôt qu'une grandeur cumulée —
rabattre tant que le morceau n'a pas franchi le plan, fermer DÉFINITIVEMENT au
premier sub-point où `h >= r`. Ça ouvre là où `arc` n'ouvrait jamais (le cas
transverse) et ça ferme là où `avance` ne ferme plus.

## Les quatre autres — non bloquants, à dater

- **src/main.ts:3898-3912** — les quatre autres découpeurs perdent le plan du bout
  qu'ils CONSERVENT. `plans` force `cutStartDir: undefined` sur TOUS les morceaux
  dès que le parent en portait un ; la justification (« ses bouts ne sont plus les
  siens ») n'est vraie que des bouts NEUFS. Ciseaux (main.ts:6137-6147), booléens
  (main.ts:7180), `clipBakedByPoly`, gomme : recouper un morceau tranché rouvre le
  croissant. Le cas 7 du banc INSCRIT cette perte comme le comportement correct
  (bancs/banc-coupe-biais.mjs:734-748) — la corriger demandera de réécrire
  l'assertion.
- **src/transverse.ts:597-598** — même trou à la source : `rubansDepuisSections`
  ne reçoit que `capStartTrait`/`capEndTrait` (bool), donc quand le parent porte
  déjà `brush.cutStartDir`, le plan de son bout extérieur est RECALCULÉ par
  `tangenteBout(0, 1)` — le premier segment BRUT, précisément celui qui ment de
  64°. Site d'appel : main.ts:5706-5712.
- **bancs/banc-coupe-biais.mjs:593-719 (cas 6)** — la passe `rot` est la SEULE sans
  garde de prémisse (`garde(rot, true)` n'est appelé nulle part ; le cas de
  prémisse ligne 613 dit « cinq passes » et en garde quatre, sur sept exécutées),
  et une aire d'encre est INVARIANTE par « la rotation n'a pas eu lieu » : si
  `#sel-angle`+⏎ est avalé, `aireAvant === aireApres` et le cas passe VERT
  (leçon n°109). Correction : garder la passe ET asserter le quart de tour
  (bbox ~100 × 40 → ~40 × 100).
- **bancs/banc-coupe-biais.mjs:761-773 (CP1)** — le commentaire annonce « le même
  geste, mesuré contre un lasso DÉCALÉ » ; le code lance une `passe()` entière avec
  le polygone décalé, donc le geste bouge AVEC sa référence. Sur un trait
  horizontal uniforme c'est une translation du montage complet → débord identique
  → assertion VRAIE → « PASSE — BANC COMPLAISANT ». Ce qui arrivera en fait est
  pire : `SAISIE` reste (520, 400) alors que la bande décalée couvre x ∈ [550, 610]
  à y = 400 (`bande(6)` : dx = 16,67, bord gauche à y = 400 = 520, +30 = 550) — la
  saisie tombe 30 px HORS du morceau, `garde` rend « PRÉMISSE FAUSSE — le morceau
  n'a pas bougé », et la contre-preuve est comptée « TOMBE (bon) » pour une raison
  qui ne dit rien de l'instrument. Correction : garder le geste et RECLASSER les
  mêmes pixels arrivés contre un polygone décalé (`window.__biais`).
- Détail lié : `SAISIE = (520, 400)` est EXACTEMENT sur le bord gauche de la bande
  vraie à y = 400. Toutes les passes saisissent leur morceau à un pixel de le rater.

## Ce qui est PROPRE (vérifié, pas supposé)

- **Chemin pointeur→pixel : RAS.** Pour le trait en cours, `clipStart`/`clipEnd`
  exigent `capStart === false` (tessellate.ts:994-995) : le bloc
  `(clipStart || clipEnd) && n >= 2` n'est pas entré, `needArc`/`needAvance` sont
  faux, et par sub-point le diff n'ajoute que l'opérande DROIT d'un `&&` qui ne
  s'évalue jamais (tessellate.ts:1150-1151). Coût par tessellation : DEUX écritures
  de booléen (tessellate.ts:1016-1017), ZÉRO allocation. Tous les `[number, number]`
  neufs sont par GESTE : `selectByLasso` au relâché (main.ts:12649) ou par tap
  (main.ts:8422), `applyTransformOp` au lâcher (main.ts:9579/10422/10456) — la
  rotation en cours passe par `layoutStrokeXform`, qui ne retessellise pas.
- **`snx = -sty`** est bit-identique à `-(cy − pcy)/slen` (négation IEEE exacte,
  `−(a/b) ≡ (−a)/b`), SAUF pour `slen <= 1e-9` où le neuf rend `-0` et l'ancien
  `+0` — sans conséquence observable (`x + (-0) === x + (+0)` sauf `x === -0`),
  mais « pas d'un ulp » est faux à la lettre sur cette branche.
- **src/transverse.ts:650-655** : le hissage fait payer un `Math.hypot`, deux
  divisions ET une allocation `[number, number]` à CHAQUE point du parent, là où
  l'hypot n'était payé qu'aux points de frontière. Hors chemin chaud, mais dans le
  coût que `lassoCout` mesure — `dirSeg` peut n'être construit que dans les deux
  branches qui le consomment.
- **`BROSSE_HORS_SIGNATURE` (main.ts:8267-8276) : bon geste, rien de masqué.** Deux
  consommateurs seulement — `paireAJoindre` (main.ts:6720) et « Même brosse »
  (main.ts:8348/8358) —, les deux exigent que les deux moitiés d'une coupure
  comparent ÉGAL, et rien de géométrique ne dépend de la signature. Aucune brosse
  existante ne porte ces clefs : aucune signature de document ne change.
- Autres chemins de la leçon n°49, CONFORMES : `setStrokeGeometry` honore
  `geom.brush` (main.ts:9841) ; la recuisson LOD étale `...s.brush` (main.ts:1044)
  comme `tessOptionsFor` (main.ts:1290) ; la simplification passe par `bakedBrush`
  (tessellate.ts:477) et Douglas-Peucker garde ses extrémités, donc l'ancre du plan
  ne bouge pas ; `.encre` transmet la brosse entière (encre.ts:488) et une direction
  corrompue retombe sur la devinette (`hypot` → NaN, `> 1e-9` faux) ;
  `joindreSelection` est sûr parce que `colle` n'apparie que FIN de `a` ↔ DÉBUT de
  `b` (aucun chemin ne retourne un tracé, donc pas de swap+négation à écrire) ;
  aucune brosse n'est mutée en place (aucun `.brush.x =` dans `src/`), donc le
  partage de référence de `snapshotGeom` (main.ts:9399) est sain.
- `npx tsc --noEmit` passe.

## Ce que tes chiffres ne couvrent pas

22,71 → 15,04 % mesure le cas 1 (lasso oblique, morceau FRAIS, jamais transformé) ;
« 0 en trop / 0 manquant » confirme la neutralité longitudinale. Aucune des deux
passes ne traverse le distort, la recoupe, ni un morceau dont le parent tourne
dans le rayon de la brosse après la coupure.
