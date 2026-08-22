# Verdict garde-A-src (2026-08-22) — tranche A (bascule loupe→arête PAR TRAIT), NON committée

**RAS BLOQUANT — le diff peut se committer**, avec DEUX actes de registre à
faire au commit (dette B26 du risque n°2, amendement de B23 — détail en fin).
Les 7 points durs du lead sont vérifiés au code ; la passe des 6 classes et le
chemin chaud sont propres ; l'empreinte est prouvée au bit ; tsc exit 0
(rejoué). Chaque point ci-dessous cite le code lu, pas le rapport.

## 1. `vueSeuilExact` + `exigeExact` — unités et bords JUSTES

- **Algèbre** : la condition désirée `zoomₐ = _z·2^(E·Δ)/drawZoom > 2^S` se
  réécrit `_z > 2^(S−E·Δ) × drawZoom` — exactement `exigeExact`
  (camera.ts:589) avec `vueSeuilExact = 2^(S−E·Δ)` (poserVue:558). Les deux
  membres sont en px-écran/unité-du-nœud-CAMÉRA ; le `2^(E·Δ)` du seuil porte
  la conversion nœud-du-trait→nœud-caméra ; `drawZoom` (px de dessin/unité du
  nœud du TRAIT) est bien multiplié du côté seuil. Homogène (n°50).
- **L'égalité des nœuds au site d'appel** : garantie par l'ordre d'évaluation
  du statement unique (main.ts:3628) — `aChamp(s)` (:3599, pose la vue du
  nœud du trait) puis `ancreArete(s)` (pur `ancresLoupe.get(s)?.arete`,
  main.ts:2074 — AUCUN poserVue, rien n'écrase le seuil) puis `exigeExact`.
  `aRendu`/`etendueEcran` posent leurs vues AVANT `aChamp`, jamais entre.
- **Refus** : `vueSeuilExact = Infinity` (poserVue:534) → `_z·k > Infinity×dz`
  est false pour dz>0, et false aussi pour le NaN de `Infinity×0` — un nœud
  qu'on ne sait pas placer n'exige JAMAIS l'exact, dans tous les cas. Le
  filet est en plus du `return` de l'appelant sur poserVue false.
- **Chemin neutre** : `SEUIL_EXACT_LIN = 2^SEUIL_EXACT` (camera.ts:100),
  constante de module pré-élevée (import hoisté, pas de TDZ), écrite par
  l'identité (poserVue:531) — aucune exponentielle sur le chemin de tous les
  jours ; à Δ=0 par chaîne (`chaine(nd,nd) = []`, etage.ts:302 vérifié), le
  chemin composé rend la même valeur 2^48. Faux par construction pour tout
  drawZoom ≥ 2⁻¹⁶ dans la bande stable (_z < 2³² ≪ 2⁴⁸×dz) — recalculé, juste.
- **Débordements** : Δ ≥ 34 → seuil sous-normal (2^-1040) voire nul ×dz →
  « exact partout », juste à ces profondeurs. Aucun NaN constructible.

## 2. L'hystérésis ×4 — battement IMPOSSIBLE, cohérence des deux sens

- Bande : entrée à zoomₐ > 2^48 (seuil plein), sortie à zoomₐ < 2^46
  (`_z×EXACT_SORTIE` du côté gauche ⟺ seuil/4). Deux exposants ; facteur de
  lissage ≤ ~1,5/frame, cran de molette ×1,3 → ~5 crans NETS pour traverser.
  Déroulé n°33 au bord : +1 cran = 1 re-tess d'entrée ; −1 cran = RESTE en
  arête (2^48/1,3 > 2^46) → zéro re-tess ; oscillation ±1 cran = zéro
  re-tess de régime (les recalages de pas de grille restent ceux de toujours) ;
  sortie franche = 1 re-tess. La décision est PURE (exigeExact ne modifie
  rien) ; les bascules passent par recalesArete/candidatsLoupe.
- **Où « géométrie d'arête sous scale de loupe » est empêché** (la question
  du lead) : recalerLoupe:3001 — `a.arete === arete` FAIT PARTIE du
  court-circuit, donc tout changement de régime force le recalage MÊME à
  ancre égale ; l'écriture du drapeau (:3004) et la re-tessellation
  (`geoEcran`:3005 → geoArete si arete) et la pose (`poserMeshDeTrait`) sont
  dans le MÊME appel synchrone ; `layoutStroke` (1641-1655) et `geoEcran`
  (1509-1514) lisent le MÊME `a.arete`. Un mesh dont géométrie et échelle
  parlent de deux référentiels ne peut naître QUE par le risque n°2 (§ 4).

## 3. `ancreGrilleNoeud` à la racine — la preuve v2 re-déroulée

- La prémisse v2 (« personne ne lit pNoeud à la racine ») reposait sur
  vueExigeExact structurellement faux à la racine. La tranche A la fait
  TOMBER : au chemin neutre, `exigeExact` est vrai dès `_z > 2^48×drawZoom`
  (drawZoom 1e-9 → dès ×2,8e5) — des arêtes de RACINE existent désormais, et
  les 3 lecteurs de pNoeud (3628-ss, 3738, 3744) les servent. Le retour de
  la grille RÉELLE (`return ancreGrille()`, main.ts:2982) est donc NÉCESSAIRE
  — l'objet figé {0,0} aurait posé l'ancre à l'origine absolue, fenêtre de
  clip hors de l'encre, mesh vide : le bug recréé par son correctif (le
  commentaire du code le dit).
- Personne d'autre ne supposait {0,0} : ANCRE_NOEUD_RACINE n'avait qu'un
  site ; grep `vueExigeExact|ANCRE_NOEUD_RACINE` sur src/ + bancs/ : VIDE.
- `ancreGrille()` est pure vis-à-vis de la vue (getters composés, pas de
  poserVue — l'effet sauté reste sans lecteur, comme en v2) et rend le même
  couple que pGrille dans la même passe (mêmes entrées, caméra immuable
  entre :3489 et :3490) → pas de recalage en boucle. Coût : UNE allocation
  {x,y} par PASSE à la racine (le prix de pGrille) — la micro-optimisation
  v2 est rendue, la justesse la remplace. Bon arbitrage.

## 4. Risque n°2 (coïncidence d'ancre à travers une bascule d'étage) — MON AVIS : DETTE B26, pas un correctif pré-commit

L'analyse du rapport est EXACTE au code : la condition (main.ts:3630) compare
`anc.x/y` à `pNoeud` en VALEURS, sans le nœud du repère ; arête→arête à
travers une bascule avec égalité exacte des deux ancres → géométrie de
l'ancien repère layoutée au zoom local du nouveau (facteur 2^32), jusqu'au
prochain pas de grille. Pourquoi DETTE et pas bloquant :
1. PRÉEXISTANT (toute arête traversant une bascule y était exposée avant la
   tranche) — la tranche étend le domaine (racine comprise), elle ne crée
   pas le mécanisme.
2. La fenêtre exige l'égalité EXACTE de deux f64 arrondis à des grilles de
   pas différents dans deux repères affines différents — mesure quasi nulle
   hors du voisinage de 0,0 ; jamais observée.
3. Auto-guérison : le pas g = 2^ceil(log₂ fenêtre) change dès ~1 cran de
   zoom → pNoeud bouge → recalage forcé. L'exposition durable exige un arrêt
   pile après la bascule coïncidente.
4. Le remède (champ `nd` dans l'entrée d'ancre + comparaison + 2 écrivains)
   est simple mais NON MESURABLE aujourd'hui (aucun banc ne sait construire
   la coïncidence — même famille que le § 7.4 du rapport) : du code sans
   rouge dans une tranche mono-sujet mesurée au bit, contre la doctrine.
MAIS l'entrée de registre DOIT naître au commit (le rapport la nomme, le
registre versionné ne l'a pas — impl-A n'a pas touché aux docs) : **B26**,
avec le mécanisme, la fenêtre, et le remède « mémoriser le nd du repère de
l'ancre et recaler sur changement ».

## 5. Map.get, coûts par frame (point 5) — BORNÉ, ZÉRO ALLOCATION

`ancreArete(s)` n'est évalué que si `s.loupe` (court-circuit &&) → ≤ 24
appels/frame ; c'est un Map.get pur ; le second get (:3630) porte le total à
≤ 2 gets par loupe. `exigeExact` ajoute 1 mul + 1 cmp par trait visible sous
la branche reancrageActif (à la place d'une lecture de booléen). `poserVue` :
même nombre d'écritures qu'avant (l'exponentielle d'entier existait déjà dans
la comparaison retirée). Aucun handler pointer touché, aucun DOM, aucune
persistance, aucune tessellation nouvelle hors changement de régime.

## 6. La marge et sa source (point 6) — LA PROSE DIT EXACTEMENT ÇA

Le doc-comment d'`exigeExact` cite la loi de l'enquête (`zoomₐ_casse ≈
1,7e20/coord ± 25 %`, 9 cellules, banc-mur-f64, registre B23) et ses chiffres
recalculent juste : 1,7e20/50/2,8e14 = ×12 143 (« ×12 000 ») ;
/2000 = ×304 (« ×300 ») ; effondrement à 1,7e20/2,8e14 = 6,07e5 (« ~6e5 »).
L'erratum du brief (« ≥3 ordres pour coord ≤ 2e5 » → en réalité coord ≤ ~500)
est déclaré au rapport § 2 et le code ne reprend PAS le chiffre faux.
⚠️ En retour, l'entrée B23 du REGISTRE porte encore la formule provisoire
(« ≈ 6e17 pour coord ~50 ») : la loi mesurée donne 3,4e18 (facteur ~5,7 — le
k ∈ [0,5;3] de l'enquête §7.4). → amendement de B23 au commit (voir fin).

## 7. Empreinte (point 7) — PROUVÉE AU BIT

- `tranche-a.patch` rend le sha annoncé `9e979a3c…` ; appliqué sur un 485e31c
  VIERGE au scratchpad, il reproduit les 4 fichiers du working tree
  IDENTIQUES au bit (diff -q muet sur camera.ts, main.ts, banc-mur-f64.mjs,
  package.json). Les shas des src == manifeste (f92ffa79/0c4200c4/df55815d).
- `npx tsc --noEmit` exit 0 (rejoué par la garde).
- Sondage des sorties : `AVANT-nu.v2` == `SABOTAGE` au bit (2c36d88f…) et
  `APRES-patche.v2` == `APRES-restaure` au bit (8524e5d4…) — les deux
  preuves clefs de la table 5.1 vérifiées sur les fichiers réels.

## 8. Passe des 6 classes — RAS (contre-lecture)

1. Unités : § 1 ; la branche arête de layoutStroke pose ancre/échelle/
   sommets du même nœud (1630-1655). 2. État transitoire : aucun drapeau
   nouveau ; `anc.arete` meurt avec l'entrée (retirerLoupe/retirerLoupes :
   ⌘Z, calque, rechargement, Galerie, rejeu). 3. TDZ : constantes de module
   camera.ts, import hoisté ; rien dans le couloir clearSelection.
4. Boucle de fond : décision pure ; arête vide → daterLoupeVide
   (recalerLoupe:3023) — pas de remise en file par frame. 5. Fondu :
   mountStroke(s, false)/poserMeshDeTrait, jamais le fondu de naissance.
6. Vérité document : s.drawZoom (document) ; anc.arete lu pour la seule
   hystérésis — le rôle où l'état de rendu est la référence légitime.

## À FAIRE AU COMMIT (registre — 2 actes, hors du diff par choix d'impl-A)

- **B26** (risque n°2) : consigner la dette, § 4 ci-dessus.
- **B23** : amender la formule provisoire avec la loi mesurée
  (`zoomₐ_casse ≈ 1,7e20/coord ± 25 %`, 9 cellules) — le code la cite déjà,
  le registre non. Au passage : la 3ᵉ occurrence de B19 (rapport § 7.6).

## MINEURS (aucun bloquant)

1. Le commentaire du témoin drawZoom 1 du banc (« son mur à ~3,4e19 »)
   suppose coord ~5 ; avec l'ancre re-ancrée près de la vue, coord est
   plutôt 10²-10³ (mur 1,7e17-1,7e18) — la marge réelle est de ~2,3-3,3
   décades, pas 4,5. Le cas reste robuste (vert sur nu, patché ET saboté —
   sa fonction d'A/B est prouvée au bit) ; chiffre de prose à ajuster si on
   retouche le banc.
2. `?legacy=1` : la bascule par trait s'y applique par le même chemin (non
   gaté sur useChunks) mais AUCUN banc legacy ne l'a mesurée — déclaré au
   rapport § 6 ; à couvrir si une tranche legacy revit.
3. Pas d'idle par-run pour les 6 runs mur-f64 (relevé au bloc, 82,8-96 %) —
   déclaré § 7.7, verdicts déterministes, acceptable.
4. Risque n°1 du rapport (le point de sortie descend de 2^16 à 2^14 local à
   Δ=1 pour drawZoom ≈ 1) : voulu (hystérésis), bancs bit-identiques, mais
   c'est un point de RESSENTI — à garder dans le script de gate de Reda
   (§ 8.3 du rapport, il y est déjà).
