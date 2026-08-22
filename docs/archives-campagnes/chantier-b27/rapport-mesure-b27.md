# B27 — RAPPORT DE MESURE (phase mesure seule, 2026-08-22)

Base : d03a91b. AUCUNE modification de src/ du dépôt. Instruments : bancs
jetables au scratchpad (mesure-b27.mjs v2/v3, diag-px, diag2) ; un worktree
d'A/B (`wt-t5a-patche`, mutation UNIQUE consignée `LOUPE_MAX 24→999`,
sha main.ts 4be6a706 vs nu 6ce3b502). Jeton pris/rendu, ports 5371/5372,
5173 intact.

## 1. REPRODUCTION — le HUD de Reda reproduit, la variable de contrôle validée

- Montage-saturation (v2, pivot dans l'encre — le régime de Reda qui garde
  son dessin en vue) : **24/24 loupes PLAFOND permanent dès ~10^50-60** — le
  HUD du gate, reproduit. La branche POSANTE (un trait par palier ×10^2
  jusqu'à 10^60, étage 6) est SAINE : chaque trait frais est tessellé à son
  échelle (la variable de contrôle du gate confirmée).
- Montage propre (v3, plongée dans le vide + descente SANS poser dans le
  dernier trait T*, pivot au SUIVI DE BORD) : le bord de T* s'épaissit
  normalement (px 468 → 15 242) jusqu'à zoomₐ 10^3,0.

## 2. LA CAUSE — DEUX ÉTAGES, tous deux prouvés par la mesure

### 2a. La saturation premier-arrivé (le défaut nommé par B27) — RÉELLE
Inventaire des 24 slots au moment critique (nu, v2) : les slots sont tenus
par les **24 PREMIERS traits posés** (ids 1-24, étages 0-4), avec des
distances au regard **A de 4,5e25 à 4,5e71 px** (des trillions d'écrans), et
TOUS leurs meshes sont DÉGÉNÉRÉS (« distincts 2/4 » — quads f32 écrasés,
famille B25 : réponse non-vide, aire nulle). Le trait courant T* : A =
4,5e8 ≫ seuil 8,4e5 (il RÉCLAME sa loupe), refusé par `break` au plafond —
l'ordre d'attribution est l'ordre de la requête quadtree/du montage, AUCUNE
préférence au regard. L'hypothèse du registre est prouvée à la lettre.

### 2b. LA DÉCOUVERTE : la loupe d'un trait PROFOND est FAUSSE par
### construction — c'est la dette B15, mesurée vivante, et elle DOMINE
Au montage propre (v3), AVEC un slot libre (loupes 0→1, jamais de plafond) :
à l'instant EXACT où T* (nd 6) obtient sa loupe (zoomₐ 10^3,5, A 1,4e6),
**px passe de 15 242 à 0** — le trait rendu par le champ disparaît, remplacé
par une loupe à géométrie VIDE (mesh absent, 0 sommet). Mécanisme : l'ancre
de loupe est posée en unités de RACINE (`ancreGrille` — « la seule
combinaison encore mixte du moteur », doc d'`aRendu`) sur une géométrie
LOCALE d'un nœud d'étage 6 : la fenêtre de clip ne contient jamais le trait.
La prémisse du doc (« inatteignable : le trait profond ne prend plus de
loupe, son A local est celui de l'écran ») est FAUSSE dans ce régime : un
zoomₐ élevé DANS le nœud, sans bascule, fait exploser le A local (mesuré
1,4e6 à zoomₐ 10^3,5 avec l'origine à ~450 px de dessin du pivot).

## 3. LA CONTRE-ÉPREUVE DU MANDAT (question 2) — le verdict A/B

« Libère des slots → le parasite disparaît-il ? » **NON** :
- v3 sur l'arbre 999 : IDENTIQUE au nu, casse au même cran (10^63,5),
  même mécanisme — le plafond n'était pas en cause dans ce montage.
- v2 (saturation) sur 999 : le plafond levé, **28 loupes** posées au lieu de
  24 — et px 0 : toutes les loupes profondes sont vides/fausses. Lever le
  plafond ne répare RIEN.
Le plafond (2a) est un défaut réel mais il MASQUAIT le pire : sur le nu, le
trait privé de loupe reste au CHAMP → parasites f32 VISIBLES (le symptôme de
Reda) ; avec un slot, la loupe vide → DISPARITION TOTALE. **L'éviction seule
serait contre-productive.**

## 4. POLITIQUES (question 3) — simulées, et leur prérequis

- (a) distance-au-regard (évincer le plus grand A) : sur l'inventaire réel,
  évincerait id1 (A 4,5e71) → id5 — les bons candidats, l'ordre est sain.
- (b) vides-d'abord : au moment critique, 0 loupe à 0 sommet dans ce montage
  (toutes ont 4 sommets dégénérés) — « vide » doit se définir par la
  DÉGÉNÉRESCENCE (distincts ≤ ~6), pas par l'absence de sommets (la piste
  B25 « compte de sommets dégénérés » est LA bonne définition).
- COÛT : 797 retess cumulés sur ~52 paliers/crans ≈ 15/cran en régime de
  zoom continu ; une éviction ajoute ~1-2 retess par vol de slot — absorbable
  (< 15 % du rythme existant).
- **PRÉREQUIS ABSOLU (mesuré au § 3) : réparer d'abord la loupe profonde**,
  sinon chaque slot libéré convertit un parasite en disparition.

## 5. BORNES (question 4)

- La loupe RÉPARÉE (ancre dans le nœud du trait) retrouve le domaine de la
  racine : la loi du mur f64 s'applique par nœud (1,7e20/coord de dessin,
  registre B23) — pour des coordonnées locales de geste (~10^2-10^3 px), la
  fidélité tient jusqu'à zoomₐ ~10^17-18, très au-delà du seuil d'arête
  2^48/drawZoom local. La bande sans protection zoomₐ ∈ [~10^3 (pose de la
  loupe), 2^48] SE FERME entièrement avec (réparation + éviction) — aucune
  fenêtre résiduelle identifiée au-dessus des lois déjà chiffrées.
- Observation annexe consignée (hors mandat, non creusée) : un trait FRAIS
  posé alors que l'écran est DANS l'uni d'un trait ancien est invisible
  (diag2, px 0 dès 10^6, sans plafond ni loupe — famille possible B21/uni).
  À ne pas confondre avec 2a/2b.

## 6. DÉCOUPE CORRECTIVE PROPOSÉE (ordre OBLIGATOIRE, mesuré)

1. **T-B27a — la loupe vit dans le nœud de SON trait** (la moitié restante
   de B15) : `ancreGrille`/fenêtre de clip dans les unités du nd du trait
   (le mécanisme arête/`ancreGrilleNoeud` de T4 étendu au régime loupe).
   TÉMOIN rouge→vert : le montage v3 exact (suivi de bord, descente sans
   poser) — rouge aujourd'hui au cran zoomₐ 10^3,5 (px 15 242→0), vert =
   le bord reste vivant au-delà. Sabotage : l'ancre racine restaurée.
2. **T-B27b — éviction priorisée** : au refus du plafond, évincer d'abord
   les loupes DÉGÉNÉRÉES (distincts ≤ seuil — la sonde B25 par la même
   occasion), puis le plus grand A ; poser la loupe du demandeur. TÉMOIN :
   le montage v2 (saturation) — aujourd'hui 24/24 premier-arrivé et T* privé
   (A 4,5e8), vert = T* loupé, l'inventaire montre l'éviction des A
   astronomiques. Sabotage : le `break` restauré.
3. Puis re-jouer le protocole A/B de Reda complet (les deux branches) — le
   banc en héritera comme cas permanent.

## Manifeste (E4)
- Empreintes : nu main.ts 6ce3b502 (= dépôt d03a91b) · instrument-999
  4be6a706 (mutation unique consignée) · scripts au scratchpad (shas ci-bas).
- Runs : run-nu-v2.log (saturation, inventaire 24 slots) · run-nu-v3.log
  (la découverte 2b) · run-999-v3.log (A/B : identique) · run-999-v2b.log
  (28 loupes, px 0) · diag-px/diag2 (le débogage d'instrument, consigné —
  l'export N'ÉTAIT PAS aveugle : l'écran réel était vide, screenshot à
  l'appui). Codes de sortie capturés en variable. Idle : CPU usage: 1.15% user, 1.72% sys, 97.11% idle 
- Réserve d'instrument : la signature « parasites à bords nets » de Reda
  n'est pas reproduite pixel-pour-pixel en headless (mon signal est la
  disparition/le compte de pixels + l'état structurel) — famille n°23
  (headless ≠ GPU réel), assumée : les grandeurs STRUCTURELLES (plafond,
  inventaire, A, sommets dégénérés) portent la preuve.
180f3e55a021d457730efdb650d4653b3adfcb2d973971d8b46b2baf22d53d50  /private/tmp/claude-501/-Users-redabenlaid-Bureau---MacBook-Air-de-Reda-endless-paper/9c3745fa-1aec-4058-a007-e2830154341a/scratchpad/b27-mesure/diag-px.mjs
7f014d00366036d47ff43bea946864b2c84c387b1c6aaed0c85f4e40d6e69f68  /private/tmp/claude-501/-Users-redabenlaid-Bureau---MacBook-Air-de-Reda-endless-paper/9c3745fa-1aec-4058-a007-e2830154341a/scratchpad/b27-mesure/diag2.mjs
978e96d4578065ce2818980b16307c1586c3acb70452f7f16dbbd80a18ddef8f  /private/tmp/claude-501/-Users-redabenlaid-Bureau---MacBook-Air-de-Reda-endless-paper/9c3745fa-1aec-4058-a007-e2830154341a/scratchpad/b27-mesure/mesure-b27-v2b.mjs
afe8e664ab3fca81701e55982718c8ef4d71a43836724e6002fc7ff982832766  /private/tmp/claude-501/-Users-redabenlaid-Bureau---MacBook-Air-de-Reda-endless-paper/9c3745fa-1aec-4058-a007-e2830154341a/scratchpad/b27-mesure/mesure-b27.mjs
b4348fb69a132d54d5c0b9c9a5a753d0d38088f46f500c0158d3f1cbf244decf  /private/tmp/claude-501/-Users-redabenlaid-Bureau---MacBook-Air-de-Reda-endless-paper/9c3745fa-1aec-4058-a007-e2830154341a/scratchpad/b27-mesure/run-999-v2b.log
1d3745ba087d2fb3b9e1a2e304ad2b218b90839288b4a58ee14f67b570432190  /private/tmp/claude-501/-Users-redabenlaid-Bureau---MacBook-Air-de-Reda-endless-paper/9c3745fa-1aec-4058-a007-e2830154341a/scratchpad/b27-mesure/run-999-v3.log
76800ba68cdd294052a3d89041e67c3488da1589942f6105cae4571d40e5bdb8  /private/tmp/claude-501/-Users-redabenlaid-Bureau---MacBook-Air-de-Reda-endless-paper/9c3745fa-1aec-4058-a007-e2830154341a/scratchpad/b27-mesure/run-nu-v2.log
45f549256441b70fa0c2ce689b03d763b4c538ec80c6dd18644dc00c0c2c21b9  /private/tmp/claude-501/-Users-redabenlaid-Bureau---MacBook-Air-de-Reda-endless-paper/9c3745fa-1aec-4058-a007-e2830154341a/scratchpad/b27-mesure/run-nu-v3.log
722cc461ea617847ef020ceecc0386d44c67492710e69f41d3a096869a07bdea  /private/tmp/claude-501/-Users-redabenlaid-Bureau---MacBook-Air-de-Reda-endless-paper/9c3745fa-1aec-4058-a007-e2830154341a/scratchpad/b27-mesure/run-nu.log
108f493e4a27d7fa01170e6480f0f07aabc0ab82d8b26621a2f330b0e7753301  /private/tmp/claude-501/-Users-redabenlaid-Bureau---MacBook-Air-de-Reda-endless-paper/9c3745fa-1aec-4058-a007-e2830154341a/scratchpad/b27-mesure/vite-999.log
7b35512d7538058109df7781aa523a28f2bb3b5595e9ca59056b96e24be46e7f  /private/tmp/claude-501/-Users-redabenlaid-Bureau---MacBook-Air-de-Reda-endless-paper/9c3745fa-1aec-4058-a007-e2830154341a/scratchpad/b27-mesure/vite-nu.log

---

## ERRATUM (adjoint le 2026-08-22 par la garde adverse de banc de T-B27a)

> Une archive ne se réécrit pas : on lui adjoint l'erratum qui corrige sa
> lecture (leçon n°126).

**Le seuil de dégénérescence annoncé aux § « distincts ≤ ~6 » (lignes 65 et
96) est FAUX. Le bon critère est « distincts ≤ 2 ».**

Ce que les mesures disent, y compris celles de ce rapport :
- l'inventaire des 24 slots saturés du § 2a lit **2/4** sur tous les meshes
  dégénérés (ligne 26 — le chiffre est juste dans ce rapport) ;
- `banc:loupe-noeud`, livré avec la tranche corrective T-B27a, mesure sur
  l'arbre RÉPARÉ **quatorze crans SAINS portant ~20 000 px d'encre, à 4/4,
  5/4 et 6/4**.

**Conséquence si l'on avait suivi le « ≤ ~6 »** : l'éviction de T-B27b aurait
évincé EN PRIORITÉ exactement les loupes profondes que T-B27a venait de
réparer — le remède aurait annulé sa moitié précédente.

Origine du chiffre : recalibrage du banc pendant la mise au point (le seuil
de santé v1 était faux pour un quad droit) ; le code a été recalibré à `> 2`,
la prose est restée à « > 6 » — motif n°109/116. Le registre
(`docs/dettes-zoom-phase2.md`, entrées B25 et B27) porte désormais le chiffre
corrigé et cette contradiction, datée.
