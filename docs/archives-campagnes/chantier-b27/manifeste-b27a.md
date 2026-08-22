# MANIFESTE T-B27a — la loupe vit dans le nœud de son trait (2026-08-22)

## Empreintes 2-3
BANC banc-loupe-noeud.mjs 72fcaf209494d9bb (identique dépôt/nu/patché — v1 6af37516 = l'itération avant recalibrage, ses runs consignés)
NU (d03a91b + banc) : main 6ce3b502 · PATCHÉ (= dépôt) : main 802aa3be9bb5f4ee
SABOTAGE (ancre racine restaurée) : main 08abf5ad — perl « if (true) return ancreGrille() » dans ancreGrilleTrait ; restauré 802aa3be VÉRIFIÉ (par patch)

## Empreinte 4 — IDLE : CPU usage: 3.89% user, 2.63% sys, 93.47% idle 
## Empreinte 5 — CWD : worktrees (base d03a91b) ; run-depot-espaces : CWD dépôt (chemin à ESPACES) ; empreintes : node scratchpad

## Empreinte 1 — SORTIES + codes (capturés en variable, E4)
run-patche-1.log exit=1 (l'itération de calibrage : le banc v1 attendait l'arête et un seuil de santé faux pour un quad droit — recalibré au MESURÉ, consigné sans lissage)
run-patche-2.log / run-patche-final.log / run-depot-espaces.log : exit=0 ×3 — 5 OK · 0 KO · 1 CP · 1 ROUGE CONNU (B21, l'uni au-delà de zoomₐ 10^10,5 : la loi n°23 de l'étendue, quad non-redécoupé — classé dette, PAS un vert menti)
run-nu.log exit=1 (14 morts, premier au cran 6 = zoomₐ 10^3,5 : LE chiffre de la campagne, textuel ; loupe sans mesh)
run-sabotage.log exit=1 (2 KO : continuité + quad vivant — l'ancien monde vu rouge)
NON-RÉGRESSION : banc-mur-f64 8 OK (le rouge de référence RESTE vert — l'exigence du mandat) · persistance-profonde 118 OK · profondeur 25 OK · naissance 31 OK
NEUTRES : ?seed=100000 IDENTIQUE AU BIT nu/patché (globale c9a44717, l'empreinte historique) ET ?seed=100000&legacy=1 IDENTIQUE AU BIT (globale 7823c5f4) — la question legacy du mandat : le chemin nd 0 est inchangé à l'octet, le legacy au bit
LA TRAVERSÉE MESURÉE (run-patche-2) : champ (crans 0-5) → loupe (6-19, px ~20 000 STABLES, quads 4-6/4 vivants) → px 0 à 10^10,5 (B21) → butée à 10^11 ; l'ARÊTE est protégée par la BUTÉE (zoomₐ max 10^11 < seuil 10^14,4) : AUCUNE fenêtre sans régime — la réponse à la question 4 du mandat

c60927ee1365c75ef0f61e3ecd92a96e0fe48e808bf4109c04880c3285c74c2f  run-patche-1.log
e6b47c8fa690fead3dbcc7848db0330a61409633db3f4300fc79a1f1d94a141e  run-patche-2.log
e6b47c8fa690fead3dbcc7848db0330a61409633db3f4300fc79a1f1d94a141e  run-patche-final.log
e6b47c8fa690fead3dbcc7848db0330a61409633db3f4300fc79a1f1d94a141e  run-depot-espaces.log
aa099a4641516a8dd5c26f520530c62085026cd36a018e0c77017c3cd833c927  run-nu.log
aa099a4641516a8dd5c26f520530c62085026cd36a018e0c77017c3cd833c927  run-sabotage.log
8524e5d422c6f2e73eca11905bf3f4f8c70aef59400f9cbc430427b73c64bed9  run-banc-mur-f64.log
288353ad51ca6f33c6cf52cb78ac656fbce528aa38e49131d1acd13008ff41ff  run-banc-persistance-profonde.log
896a0302d0cc11a9bbfda9b83d3c599b43e04272e26a2c1258b2706f3c817c5f  run-banc-profondeur-sans-borne.log
d6cc7e50312bc5664df32b47f152f66e40e52ae1b2466d01e8ac2a49fc77c9f7  run-banc-naissance-profonde.log
44b2a2bf32074269e276485559a406f1bb8231951c7f7bcd1e4218ff5f69dbf4  empreinte-nu.json
44b2a2bf32074269e276485559a406f1bb8231951c7f7bcd1e4218ff5f69dbf4  empreinte-patche.json
5d6843e6767eef1ba03dea05cc3b42d932c33e87816e7da03be2c503825e6774  empreinte-legacy-nu.json
5d6843e6767eef1ba03dea05cc3b42d932c33e87816e7da03be2c503825e6774  empreinte-legacy-patche.json

# ══════════════ ADDENDUM N-1 — LA COURSE DU NŒUD INJOIGNABLE ══════════════
# (finition de T-B27a, 2026-08-22 ; le point non-bloquant de la garde src)

## Ce que l'addendum ajoute
Le point N-1 de la garde — `optionsEcran` lit `camera.vueZoom` APRÈS un
`poserVue` dont le refus n'était pas testé — n'était PAS soupçonné mais
DÉMONTRÉ : il a désormais son témoin dans `banc:loupe-noeud` (second montage,
`?seed=8000`), rouge-avant/vert-après MESURÉS, prémisses vertes des deux côtés.

## Empreinte 2 — BANC
banc-loupe-noeud.mjs 7e65eebc09e06766 (v2 = v1 72fcaf20 + le montage N-1 ;
identique sur toute la série ci-dessous, joué depuis le dépôt)

## Empreinte 3 — SRC JOUÉS
NU d03a91b : main 6ce3b5027e13f4b3 · AVANT-N-1 (= le PATCHÉ du manifeste
ci-dessus) : main 802aa3be9bb5f4ee · FINAL (= dépôt) : main 33ade283ca5dccfa
Les deux arbres ne diffèrent QUE par le repli de `optionsEcran` et la phrase
de coût recomptée — diff des deux src consigné, aucune autre ligne.

## Empreinte 4 — IDLE : CPU usage: 5.51% user, 3.55% sys, 90.92% idle
## Empreinte 5 — CWD : TOUS les runs joués depuis le dépôt (chemin à ESPACES) ;
## serveurs : 5371 avant-N-1 · 5372 final · 5373 nu — 5173 (Reda) JAMAIS touché

## Empreinte 1 — SORTIES + codes (capturés en variable, n°130)
run-loupe-final.log exit=0 — **9 OK · 0 KO · 1 CP · 1 ROUGE CONNU (B21)**
  (5 OK du manifeste ci-dessus + 4 cas N-1 ; le rouge B21 INCHANGÉ, px 0 à
   zoomₐ 10^10,5, butée 10^11 — il ne doit ni verdir ni disparaître)
run-loupe-nu-v2banc.log exit=1 — **5 OK · 4 KO · 1 CP · 1 rouge connu** sur le
  NU (6ce3b502). Les 14 crans morts et le premier à zoomₐ 10^3,5 reproduits
  TEXTUELLEMENT. ⚠️ L'ÉCART AVEC LE « 3 OK · 2 KO » DU MANIFESTE CI-DESSUS SE
  COMPTE ENTRE DEUX VERSIONS DU BANC (n°128) : v1 → v2 ajoute 4 cas, dont 2
  passent sur le nu (prémisse B N-1, erreurs de page N-1) et 2 tombent
  (prémisse A N-1, cas N-1). ⚠️ ET SUR LE NU, LE CAS N-1 TOMBE POUR LA
  MAUVAISE RAISON — sa prémisse A tombe d'abord (`sommets 0` : la loupe
  profonde y est vide par construction, c'est le défaut que T-B27a corrige).
  **Le rouge du TÉMOIN N-1 ne se lit donc PAS sur le nu, il se lit sur
  l'arbre AVANT-N-1**, seul A/B qui isole ce correctif.
run-loupe-avant.log exit=1 — **8 OK · 1 KO** : LE ROUGE DU TÉMOIN, le cas N-1
  seul. Prémisses VERTES des deux côtés (loupe posée · 4 sommets · joignable,
  puis injoignable · loupe survivante) : c'est le repli qui sépare, pas le
  montage. Mesuré : `sommets 4 → 200`, `retess 0 → 1` — le trait ENTIER
  re-tessellé, fenêtre calculée au zoom résiduel de la RACINE.
NON-RÉGRESSION sur le FINAL : les quatre sorties sont **bit-identiques** à
  celles du manifeste ci-dessus (mêmes sha : mur-f64 8524e5d4 8 OK ·
  persistance 288353ad 118 OK · profondeur 896a0302 25 OK · naissance
  d6cc7e50 31 OK). Le rouge de référence du mur f64 reste vert.
NEUTRES : `?seed=100000` et `?seed=100000&legacy=1` REPRODUITS au sha du
  manifeste ci-dessus (44b2a2bf / 5d6843e6) — nu vs final IDENTIQUES AU BIT.
  E4 vérifiée : la sortie ne porte AUCUNE grandeur datée (traits, empreinte
  doc 51aeb380, pose caméra, 40 cellules, globale c9a44717 / legacy 7823c5f4).

## Ce que la mesure a APPRIS (au-delà du verdict)
- LA DENSITÉ EST LOAD-BEARING, et c'est mesuré : en `?seed=1`, la purge de
  `refreshVisible` rend la loupe dans la frame de la bascule (`actifs` 1 → 0)
  et la course NE MORD PAS. En dense, la branche tuiles épingle tout
  `mounted` (`s.epoch = epoch`, sans garde de nœud) et le trait survit.
  Un cas N-1 écrit sur `?seed=1` aurait été vert par vacuité.
- LE PIVOT AUSSI : un pivot excentré pose une loupe VIDE (`mesh false`,
  `vides 1`) — cas vert par vacuité là encore. Le pivot est DANS l'encre.
- DEUX PORTES, pas une : la file de montage (celle qu'avait nommée la garde)
  ET `retessVisible`, qui tourne à CHAQUE frame hors `camera.dirty` et sans
  garde de joignabilité. C'est la seconde qui a mordu dans le témoin. Un
  repli posé dans `mountStroke` n'aurait couvert que la première.
- PAS DE BOUCLE DE FOND (classe n°33), mesuré sur POSE LONGUE de 6,5 s après
  la bascule : `retess 0 · retessFenetre 0 · vides 0 · poses 1 · rendus 0`,
  tous STABLES. Le repli coûte UNE tessellation avortée, pas une par frame
  (le mesh démonté fait sauter le trait par `if (!s.mesh) continue`).
- OBSERVATION POUR T-B27b (rendue au lead, PAS versée au registre ici) : sur
  les DEUX arbres, à +6,5 s, `actifs 1 · rendus 0` — une loupe dont le nœud
  est injoignable reste posée INDÉFINIMENT et tient un slot du plafond de 24.

# ═════ PASSE v6 — une ligne de PROSE (renvoi à la dette B42) ═════
# src/main.ts **2191552252cb5580** (v5 : 483bfdd7c8d81e4f) · typecheck vert ·
# AUCUN banc rejoué, et prouvé comme en v4 : commentaires retirés, 10 348
# lignes de code de part et d'autre, IDENTIQUES AU CARACTÈRE.
# La doc de `loupeVides` nomme désormais une QUATRIÈME explication d'un compte
# qui s'emballe — non pas une cause mais un AMPLIFICATEUR : la dette **B42**
# (`retessVisible` dérive son déclencheur de `camera.zoom` COMPOSÉ, qui peut
# valoir `Infinity` au fond du zoom → dérive infinie pour TOUT `mounted`, à
# chaque frame ; préexistant, non mesuré, à traiter avec T6). Sans ce renvoi,
# le prochain lecteur d'un compteur qui monte chercherait dans les trois causes
# décrites, dont aucune ne serait en jeu.
# NUMÉROTATION DES DETTES DE CETTE TRANCHE (versées par le lead) : B43 témoin du
# RETOUR · B44 sondes qui écrivent leur sujet · B45 oracle pixel global. B42 est
# la réserve de la garde src ci-dessus. Aucun fichier du dépôt écrit par cette
# tranche ne portait d'ancien numéro : rien à renuméroter.

# ═════ PASSE v5 — les 4 filets de la garde banc ═════
# BANC **822ef719a33cc54e** · src/main.ts 483bfdd7c8d81e4f (INCHANGÉ depuis v4 :
# aucune ligne de src touchée, donc mur-f64/persistance rejoués par surcroît et
# non par nécessité) · mesures.sh **fe3f380395dd8fce** · IDLE 97,19 % → 96,76 %
#
# LES TROIS SORTIES DE `loupe-noeud` SONT **BIT-IDENTIQUES** À CELLES DE LA v3
# (FINAL db2b3464 · AVANT d11ce87c · NU 88590e08), de même que mur-f64
# (8524e5d4) et persistance (288353ad), et les DEUX neutres (diff exit=0). La
# comparaison cas par cas est donc acquise à l'OCTET, pas cas par cas : aucun
# verdict, aucune ligne mesurée n'a bougé — les deux filets ne mordent que sur
# prémisse tombée, et elle tient partout.
#
# ⚠️ **UN FILET QUI NE MORD JAMAIS N'EST PAS PROUVÉ** — les deux ont donc été
# SABOTÉS (banc jetable au scratchpad, `banc-sabote.mjs` c9b5642f, le banc du
# dépôt intact) : `premisseJoignable` forcée à faux, tout le reste identique.
# Résultat `run-sabotage-premisse.log` exit=1, **7 OK · 3 KO** :
#  - le CAS VEDETTE du pixel passe de OK à **KO** en affichant toujours
#    « 0 mort · 20 crans · px ~26908 » — c'est-à-dire EXACTEMENT le vert
#    crédible que le filet existe pour empêcher ;
#  - les deux `NaN` sont remplacés par « INDÉFINIE (prémisse de joignabilité
#    tombée) » dans l'attendu de B21 et le mesuré du cas fenêtre ;
#  - le cas « fenêtre sans régime » tombe aussi (butée indéfinie), cohérent.
#
# Les 4 points : (1) `mesures.sh` s'ARRÊTE désormais sur échec de `git apply` et
# de `devet` (`|| exit 3`) — un `devet` raté rendrait AVANT identique à FINAL et
# l'A/B « 10 OK · 0 KO » des deux côtés ; j'y ai ajouté une GARDE DE PRÉMISSE
# qui refuse de mesurer si les deux src ont le même sha ; (2) le cas vedette est
# gardé par `premisseJoignable` ; (3) la butée s'affiche en toutes lettres quand
# elle n'existe pas ; (4) les deux répertoires morts sont nettoyés — et leur
# CAUSE aussi : le script retirait les worktrees pendant que les serveurs vite
# tournaient encore (le trap ne les tue qu'à la sortie), si bien que `.vite` se
# réécrivait juste après. Les serveurs sont maintenant arrêtés AVANT le retrait.
# Le script prend aussi un PRÉFIXE de série (`mesures.sh v5`) : les preuves
# d'une passe n'écrasent plus celles d'une autre.
#
# CLOS PAR LE LEAD (noté ici pour l'archive) : le registre porte le chiffre
# corrigé aux entrées B25 et B27 avec la contradiction datée, et le rapport
# archivé a reçu un ERRATUM adjoint plutôt qu'une réécriture (n°126).
# APPORTÉ PAR LA GARDE BANC, à garder : le seuil d'arête est **Δ-INDÉPENDANT**
# (les Δ s'annulent entre `vueSeuilExact` et `zoomₐ`, d'où `zoomₐ > 2^S` et la
# dérivation `SEUIL_EXACT × log10(2) = 14,45`) ; et **`banc:mur-f64` ATTEINT le
# régime arête** (paliers zoomₐ 4,8e16 et 5e18 contre un seuil de 2,81e14, soit
# 171× et 17 764× au-dessus) — sa bit-identité n'est donc pas une coïncidence de
# couverture : elle PROUVE que le court-circuit arête est un no-op là où il
# pouvait se voir. C'est la meilleure preuve de la passe.

# ═════ PASSE v4 — PROSE PURE (4 points du delta garde src) ═════
# src/main.ts **483bfdd7c8d81e4f** (v3 : e782ff8cc6af85e3) · typecheck vert
# (BUILD_EXIT=0 capturé en variable) · AUCUN banc rejoué, et c'est PROUVÉ, pas
# affirmé : src v3 reconstruit depuis d03a91b + diff-v3.patch (sha retrouvé
# e782ff8c), puis comparaison des DEUX fichiers COMMENTAIRES RETIRÉS —
# **10 348 lignes de code de part et d'autre, identiques AU CARACTÈRE**. Les
# sorties de bancs de la v3 restent donc valides telles quelles.
# ⚠️ Le premier comparateur écrit pour cette preuve était FAUX et l'a dit :
# il opposait `git diff HEAD` COMPLET (785 lignes, tous fichiers) au diff de
# `src/main.ts` SEUL (43) — deux périmètres différents, la n°128 dans mon
# propre instrument. Consigné plutôt que corrigé en silence.
# Les 4 points : (1) la doc du type d'ancre disait « en MONDE » alors que les
# SIX champs sont aux unités du nœud DU TRAIT — et le régime arête les sépare
# (x/y au nœud caméra, fx0…fy1 PLUS ÉCRITS depuis le court-circuit) ;
# (2) la consigne « ne doit plus en citer qu'un » se lisait à l'envers ET les
# phrases amont n'avaient pas été amendées — elles le sont ; (3) la TROISIÈME
# cause du compteur (l'ARÊTE : `geoArete → GEO_VIDE`, avec DOUBLE COMPTE avec
# `areteVides` sur le chemin `etat === 'vide'`, lu par banc-profondeur) est
# nommée, PAS gatée — aucune décision ne lit ce compteur ; (4) « quatre sites »
# sous-comptait : les porteurs du court-circuit `nd === 0` sont SIX.

# ═════ PASSE DE FINITION (v3) — les points des DEUX gardes ═════
# Un seul diff : 1 bloquant de prose + 3 points garde src + 4 points garde banc.

## Empreinte 2 — BANC : banc-loupe-noeud.mjs **3eea3cf2b20f0f45** (v3)
## Empreinte 3 — SRC : nu 6ce3b5027e13f4b3 · AVANT-N-1 669a8e5f0ee8e560 ·
##   FINAL **e782ff8cc6af85e3** (= dépôt, vérifié par le script). L'arbre
##   AVANT-N-1 est désormais « v3 MOINS le seul repli » : l'A/B isole CE
##   correctif, la finition étant présente des deux côtés.
## Empreinte 4 — IDLE : 91,57 % au début, 89,96 % à la fin
## Empreinte 5 — CWD : le DÉPÔT (chemin à ESPACES) pour tous les bancs
## ⚠️ INSTRUMENT ARCHIVÉ : `$SP/b27a-n1/mesures.sh` — le bloc de mesure RÉEL
##   (jeton + trap vérifiant le propriétaire, worktrees reconstruits depuis
##   d03a91b, serveurs chauffés par curl, `local code=$?` capturé AVANT toute
##   chaîne composée, sha pris APRÈS fermeture). Journal : journal-mesures.log.
##   Il manquait à la passe précédente : la garde n'avait pas pu auditer la
##   conformité n°130 faute de script.

## Empreinte 1 — SORTIES (codes capturés en variable)
run-v3-loupe-final.log exit=0 — **10 OK · 0 KO · 1 CP · 1 ROUGE CONNU (B21)**
run-v3-loupe-avant.log exit=1 — **9 OK · 1 KO** : le témoin N-1, SEUL rouge,
  `sommets 200 · retess 0 → 1`
run-v3-loupe-nu.log   exit=1 — **6 OK · 4 KO · 1 rouge connu**
run-v3-mur-f64.log 8 OK et run-v3-persistance.log 118 OK : sorties
  **BIT-IDENTIQUES** aux précédentes (8524e5d4 · 288353ad) malgré DEUX
  changements de src (court-circuit arête, second site de `loupeVides`).
NEUTRES : `diff` exit=0 sur les deux — `?seed=100000` 44b2a2bf et
  `&legacy=1` 5d6843e6, les sha historiques, nu contre final.

## COMPARAISON CAS PAR CAS v2 → v3 (n°128 : jamais un total à un total)
- **+1 cas** partout : « prémisse · le nœud reste JOIGNABLE » (OK sur les 3
  arbres) — d'où 9→10, 8→9, 5→6 OK. Aucun verdict existant n'a changé.
- **B21, verdict inchangé, MESURÉ corrigé** : son filtre portait sur TOUS les
  crans et absorbait les morts de B27a ; sur le nu il annonçait « premier mort
  à 10^3,5 » sous l'étiquette `ROUGE CONNU (B21)` — une alarme attribuée à la
  MAUVAISE dette. Restreint à la bande annoncée, il dit maintenant 10^10,5.
- **« aucune fenêtre sans régime » : tautologie retirée.** `regime` étant une
  fonction TOTALE, le cas ne pouvait pas tomber sur ce que son titre promettait,
  et son « ~10^14,4 » n'était mesuré nulle part (n°109 + n°116). Il compare
  désormais DEUX nombres publiés : butée MESURÉE 10^11,0 contre seuil d'arête
  10^14,4 **dérivé de `SEUIL_EXACT`** que la sonde publie — il suit la constante
  si elle bouge, et tombe si la butée franchit le seuil sans relais d'arête.
- **N-1 : `retess` passe de la ligne de mesure au VERDICT** (n°114 — asserter la
  grandeur qui SÉPARE) : 0→0 ici contre 0→1 sans le repli.
- **`log10za` ne rend plus la sentinelle `-1`** mais `null`, et la traversée
  s'ARRÊTE sur un refus : ce `-1` passait le filtre de domaine, entrait dans
  `zaMax` et dans le test de butée, c'est-à-dire qu'un instrument aveugle
  rendait « zoomₐ 10^-1,0 » au lieu de crier (n°126).
- **En-tête corrigé (LE BLOQUANT)** : « distincts > 6 » contre une assertion
  qui a toujours testé « > 2 ». Chiffres du même chantier : dégénéré 2/4, sain
  4/4-5/4-6/4. Le « ≤ ~6 » de B25 vient de l'inventaire SATURÉ où tout était
  mort ; appliqué ici, il évincerait les loupes que la tranche vient de réparer.

## Empreinte 1 (suite) — sha des sorties, pris APRÈS fermeture (n°130)
d11ce87c552f7294af381b2ddd7004c7717a55104cd1f833da11ac2456e33641  run-v3-loupe-avant.log
4b2ba08d4b1d3b1c009c253dfca9c22228e8118c70093dde68b353e28cf7e1be  run-sabotage-premisse.log (v5)
db2b346486bc0f492187cda3a7758c92bc0559e49a5b18988ae2d73cb1ccaf18  run-v3-loupe-final.log
88590e086d38686917dd6e4632827ce4af58f1a52792288d505d594078cd64b1  run-v3-loupe-nu.log
8524e5d422c6f2e73eca11905bf3f4f8c70aef59400f9cbc430427b73c64bed9  run-v3-mur-f64.log
288353ad51ca6f33c6cf52cb78ac656fbce528aa38e49131d1acd13008ff41ff  run-v3-persistance.log
44b2a2bf32074269e276485559a406f1bb8231951c7f7bcd1e4218ff5f69dbf4  v3-empreinte-nu.json
44b2a2bf32074269e276485559a406f1bb8231951c7f7bcd1e4218ff5f69dbf4  v3-empreinte-final.json
5d6843e6767eef1ba03dea05cc3b42d932c33e87816e7da03be2c503825e6774  v3-empreinte-legacy-nu.json
5d6843e6767eef1ba03dea05cc3b42d932c33e87816e7da03be2c503825e6774  v3-empreinte-legacy-final.json

## Empreinte 1 (v2, la passe précédente) — sha des sorties
481ec4837be746ff9e154ac612e4a7d33148ea40cb3dc25287531259d45cbd81  run-loupe-final.log
c6047444ada027c13bfef8907065bd2b5abf6fcb7a96d206b3604755767762a0  run-loupe-nu-v2banc.log
84e7ba0bb4bee10fe720ece3aafe80f36b0e472e4c8373f649b6a3c7396fb586  run-loupe-avant.log
8524e5d422c6f2e73eca11905bf3f4f8c70aef59400f9cbc430427b73c64bed9  run-mur-f64-final.log
288353ad51ca6f33c6cf52cb78ac656fbce528aa38e49131d1acd13008ff41ff  run-persistance-profonde-final.log
896a0302d0cc11a9bbfda9b83d3c599b43e04272e26a2c1258b2706f3c817c5f  run-profondeur-sans-borne-final.log
d6cc7e50312bc5664df32b47f152f66e40e52ae1b2466d01e8ac2a49fc77c9f7  run-naissance-profonde-final.log
445a3b54380d4419dea28420c801d1d72280b2c3ba090ce5ea1b786c5e62bb71  sonde-final-boucle.log
cdb347ac9d3a1f7cde666e4359e6eec0248d9fc3fab5a71f8c49480f17f8bbe2  sonde-avant-boucle.log
07a7bcc1961893feb58e9f5928335baaf4f918c9cb0a5172589afed722feb7fd  sonde-avant-seed1.log
dbed3d4bdccc33d9f8e7ee8c76ceb1900a83a76b2773b6c487231dde8b4f041f  sonde-avant3.log
