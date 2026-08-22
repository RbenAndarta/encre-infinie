# PLAN ZOOM ∞ — TRANCHE « plan-t4 v2 » : LES DEUX VERDICTS EXÉCUTÉS, LES MESURES REJOUÉES, LE PATCH PRÊT AU COMMIT

Agent `plan-t4-v2`, 2026-08-22, 00:00 → 01:10. **Aucun commit** (HEAD `3e51f7d`,
branche `vague10-theme`, `git log 3e51f7d..HEAD -- src/ bancs/` VIDE au gel).
Le diff v2 est **APPLIQUÉ au working tree du dépôt principal** (l'état livré),
`npx tsc --noEmit` exit 0, `npm run build` exit 0. Serveur de Reda (5173)
jamais approché, vivant à l'entrée et à la sortie ; les miens (5330/5331/5332)
tués, ports vérifiés libres. Jeton pris 00:00 (idle 54,2 %), rendu 00:55 après
vérification du propriétaire ; **idle de clôture 82,4 %** (celui que la v1
n'avait pas consigné — C8).

## VERDICT EN CINQ LIGNES

1. **Les 3 corrections src et les 2 bloquants banc des verdicts sont FAITS et
   chacun a montré son rouge** : le garde de domaine porte sur le PRODUIT
   (sabotage → plafond `Infinity`, 1 KO chirurgical), le toast du mur de
   domaine ne formate plus `buteeEffective`, la prose RATIO_MAX/dossier de
   gate dit l'état T4, l'état « ⌛ ROUGE CONNU (B20) » existe dans le harnais
   (vu compter, vu CRIER « DETTE SOLDÉE » sous S-MAX, exit 0 au sain / 1 à la
   dette soldée).
2. **Le monde ordinaire est intact, aux mêmes bits que la v1** : loupe-vide,
   rotation, gestes, texte, visee bit-identiques nu↔patché ; etage,
   naissance-profonde (patché), clamp-zoom rendent LES MÊMES SHAS que la v1
   fichier par fichier ; la série « chemin réel » (dépôt à espaces, n°128)
   rend trois sorties BIT-IDENTIQUES à la série worktree.
3. **B2 est tranché par revert-une-chose, et il tranche CONTRE l'hypothèse du
   verdict** : le cas « instrument farMode stage/écran » reste OK SANS le
   correctif B14, et bascule KO→OK entre deux runs du MÊME arbre — c'est un
   cas INSTABLE (~0,35 px contre un seuil de 0,1 px), pas une confirmation de
   B14. Six points de données au § 6.a.
4. **Un écart vs l'attendu du brief, déclaré et expliqué** : mon arbre NU rend
   `banc:naissance-profonde` 31 OK · 0 KO (le 6ter passe) là où la v1 avait
   30/1 — le « rouge non expliqué » du 6ter est INTERMITTENT sur le même
   arbre, ce qui AFFAIBLIT l'attribution v1 « le patch répare » (famille de
   la dette B19). § 6.a.
5. **La sonde C3 a désormais une dent, et elle a mordu la v1** : la garde
   « décale la source de 7 px » lit 7,000000000 — avec la conversion de la v1
   (`/p.zoom` en trop, invisible sur un écart nul) elle aurait lu 6,7e-6.
   L'écart 2b↔tessellateur reste `0,0e+0` aux trois tailles, et il est
   désormais PROUVÉ mesuré.

---

## 1. CE QUI A CHANGÉ v1 → v2, POINT PAR POINT

| pièce | v2 |
|---|---|
| **patch gelé** | `<scratchpad>/plan-t4-v2/plan-t4-v2.patch` — sha256 `e761107de0efae469a18952d263fa10f188c3d8bcbf7e0c82172184a30726382` ; 12 fichiers (les 10 de la v1 + `bancs/harnais.mjs` + `docs/dossier-de-gate-global.md`) ; `git apply --check` sur 3e51f7d vierge : exit 0 ; le working tree livré régénère CE sha. **CHAÎNE DES GELS** (chaque regel sur demande du lead) : `ac8454ff8088…` = le bloc de MESURES (archivé : patch-v2-provisoire.patch) → `e1d4a918dbcc…` (regel 1 : B23/B24) → `50e4985126d8…` (regel 2 : B23 raffiné + amendement B19) → `e761107de0ef…` (regel 3, FINAL : grappe post-gardes — R2 adouci, B25, complément B18, ×1,35, cas C5 durci). Deltas mesures→regel 2 : docs seulement ; regel 2→3 : docs + un commentaire main.ts + le cas C5 du banc, RE-VALIDÉ par un run sain BIT-IDENTIQUE (manifeste, § REJEU POST-REGEL 3) |
| manifeste | `plan-t4-v2.SHAS.txt` — 5 empreintes, un sha par sortie, mutations de sabotage reproductibles |
| base | `3e51f7d` — équivalente à la base v1 (`git diff 66a8039..3e51f7d -- src/ bancs/` VIDE, vérifié) |

### Bloc 1 — verdict src, « À CORRIGER AVANT COMMIT »

1. **Prose RATIO_MAX (main.ts) + dossier de gate — FAIT.** Le paragraphe
   ⚠️ de `RATIO_MAX` (main.ts ~5018) dit désormais : la borne absolue est
   RETIRÉE, `butée = RATIO_MAX × maxDrawZoom` écrêtée au domaine, le 10^23
   est atteignable, `banc:clamp-zoom` l'assert (n°116 : la phrase est
   re-mesurée sur CE build — `nr-clamp-zoom-patche` 12 OK · 0 KO, sha = v1).
   `docs/dossier-de-gate-global.md` § 5.2 : les deux passages (769-778 : le
   `min(…, MAX_ZOOM)` ; 849-858 : « la borne EN DUR domine ») réécrits à
   l'état T4 en GARDANT la chronologie et sans changer le sens des questions
   posées à Reda (la butée ×10^11 reste le FAIT annoncé ; seule la
   composition avec la borne disparue est corrigée, datée « T4, 2026-08-21 »).
2. **Le garde de domaine sur le PRODUIT (main.ts, `majPlafondZoom`) — FAIT,
   et son vert a montré son rouge.**
   `const p = RATIO_MAX * maxDrawZoomDoc ; camera.plafondZoom =
   Number.isFinite(p) ? p : Number.MAX_VALUE` + doc-comment (le pourquoi :
   `borneLocale` transparente = butée n°22 désarmée en silence). MESURÉ : le
   cas neuf « LE GARDE DE DOMAINE PORTE SUR LE PRODUIT » (banc:profondeur,
   § ci-dessous) rend au sain `facteur 4,19e+298 (fini) · produit Infinity ·
   plafond fini | OK` — et sous le sabotage S-produit (garde réécrit sur le
   facteur, mutation sha'ée) `plafond Infinity | KO`, **1 KO chirurgical, le
   seul du run**.
3. **Le toast du mur de domaine (camera.ts + main.ts) — FAIT.** Nouveau champ
   `camera.buteeDomaine` (levé par le refus de domaine dans `basculer`,
   recalculé à faux par `zoomAt` — le cycle de vie EXACT de `buteeZoom`) ;
   l'annonce de main.ts choisit : mur de domaine → « Limite de précision du
   moteur atteinte (×[camera.tzoom formaté]) » — la grandeur RÉELLEMENT
   butée — ; plafond du document → le toast d'avant, inchangé au caractère.
   `buteeEffective` n'est plus jamais formatée pour le mur du f64 (la
   récidive du 19/08 est fermée).

### Bloc 2 — verdict banc, les deux bloquants

- **B1 — le 4e état, dans `journal()` du harnais — FAIT, et VU FONCTIONNER
  dans les deux sens.** `cas(..., { dette: 'B20' })` → ligne
  `⌛ … | ROUGE CONNU (B20)`, compté à part (`rougeConnu`, HORS `ko`),
  `vert` inchangé par lui → **exit 0 quand seuls des rouges connus restent**
  (pb-sain-1 : `23 OK · 0 KO · 1 CP · 2 rouge(s) CONNU(S)` → exit 0,
  capturé) ; et quand le cas PASSE : ligne `‼ … | DETTE SOLDÉE (B20) —
  reclasser ce cas` + ligne de pied + `vert = false` → **exit 1** — VU
  RÉELLEMENT sous S-MAX (la descente bornée à 10^15 remet Δ=1, le
  rechargement retombe sur la bonne chaîne, l'encre revient à 1051 px, les
  deux cas B20 crient). Les autres bancs : l'option absente rend le harnais
  identique au caractère (prouvé : sorties nr bit-identiques aux shas v1).
  **Titres n°109 réalignés** : « B20 · LE LIEU REVIENT AVEC LA PROFONDEUR —
  l'encre du dernier palier se revoit après rechargement » (le titre dit ce
  que l'ASSERTION vérifie, l'état ⌛ dit le monde ; soldée, le titre restera
  vrai et le harnais forcera la reclassification).
- **B2 — l'attribution, tranchée par revert-une-chose — § 6.a.** Plus jamais
  « aucun changement » : six bilans concaténés, le PRINCIPAL cité, le cas
  basculant identifié et mesuré sur 6 runs.

### C1-C9 et les 4 mineurs src

- **C1 (les 2 rouges du retrait de MAX_ZOOM) — FAIT.**
  (a) `pb-SMAX.txt` : banc:profondeur sur l'arbre patché avec
  `Math.min(this.plafondZoom, 1e15)` remis dans `zoomAt` (mutation sha'ée,
  restaurée au bit) → **3 KO** (« LA DESCENTE N'A PLUS DE BORNE » : 15
  décades au lieu de 40, étage 1 ; « LE DISQUE » : 15 décades ; « LA
  REMONTÉE » : étage 1 → 1) + les 2 dettes B20 SOLDÉES qui crient → exit 1.
  (b) `c1b-clamp-patche-vs-nu.txt` : le banc-clamp-zoom PATCHÉ joué contre
  l'arbre NU → **3 KO** (`tzoom 1,000e+15 · plafond de ratio 1,00e+17` —
  l'arbre d'avant bute sur la constante que le banc n'attend plus), exit
  réel 1 (run 2, bit-identique au run 1).
- **C2 (l'uni de B21 à l'image) — FAIT.** Cas neuf « B21 · LA CONSÉQUENCE
  VISIBLE : au seuil, le bord ancien a disparu de l'écran (UNI) » : mesuré
  **0/200 colonnes vivantes · σ −1** au palier du seuil (contre 200/200 aux
  7 paliers sous le seuil) — l'encre ancienne est de l'uni, à l'IMAGE (par
  export, n°121). Le cas DOCUMENTE (il est vert sur l'état livré) ; aucun
  remède (a)/(b) n'est pris — l'arbitrage appartient à Reda, le commentaire
  du cas le dit. Contre-preuve involontaire : sous S2 (2b désarmé) ce cas
  ROUGIT (la loupe re-sert un bord ≥ 198 colonnes) — c'est bien 2b qui crée
  l'uni.
- **C3 (la sonde armée) — FAIT, avec une prise.** Bundles esbuild sha'és au
  manifeste (n°127) ; garde de non-vacuité « décale la source de 7 px » :
  l'oracle lit **7,000000000** trois fois (exit 0). **La garde a attrapé la
  conversion de la v1** : `marge / p.zoom / 2^64` divisait par le zoom en
  trop — invisible sur l'écart nul publié (0/x = 0), la garde décalée aurait
  lu 6,7e-6 → AVEUGLE. Conversion corrigée : `marge / 2^(E·Δ)` (la marge est
  en unités du nœud caméra — etage.ts, bloc (4)). Le résultat de fond de la
  v1 TIENT : écart 2b↔tessellateur `0,0e+0` aux trois tailles — mais il est
  désormais prouvé MESURÉ, pas seulement nul.
- **C4 (prémisse du décor du temps 2) — FAIT.** Cas neuf « prémisse · le
  décor du temps 2 est NEUF » : `0 trait vivant` asserté sur le DOCUMENT
  (`strokes[]`, n°48) après le `recharger` ; s'il rougit, `abandonner()`
  (tout le temps 2 mesurerait un décor sale). Mesuré vert — et la prémisse
  était réellement fragile : la persistance est VIVANTE, seul le débounce
  d'autosave (800 ms, jamais expiré pendant les mesures du temps 1) rend le
  document vide.
- **C5 (stabiliser ne peut plus échouer en silence) — FAIT, puis DURCI au
  regel 3.** `noterBande` relève le zoom local aux **30 stabilisations**
  (8 + 20 + remontée + redescente, la bande de `stabiliser` mot pour mot) ;
  cas unique « prémisse · stabiliser() a convergé PARTOUT » : `30/30 dans la
  bande` au sain — et il ROUGIT sous S1 (le garde-fou remis fige le zoom
  local hors bande : le cas attrape exactement le régime « le banc fabrique
  sa profondeur »). **Durcissement (mineur 3 de la garde src, choix
  « compter » — la préférence du lead)** : le « 30/30 » de la première
  version était une chaîne FIXE (n°109 : si des appels `noterBande`
  disparaissaient, le cas restait vert en annonçant 30/30). Le banc COMPTE
  désormais les relevés (`bandeReleves`) et le verdict exige
  `bandeReleves === 30 && horsBande.length === 0` ; au sain la mesure rend le
  MÊME texte au caractère (« 30/30 dans la bande ») — le run sain rejoué
  après le durcissement est **BIT-IDENTIQUE** à `pb-sain-1` (voir la note de
  regel 3 au manifeste). Les sorties de sabotage archivées portent l'ancien
  banc (sous défaillance, la mesure afficherait désormais AUSSI le compte —
  différence d'affichage seulement, les verdicts de sabotage sont
  inchangés).
- **C6 (la prose qui dit encore « borne à Δ=1 ») — FAIT.** L'oracle n°10 de
  l'EN-TÊTE de `banc-naissance-profonde.mjs` (ligne 48 — c'est là que vit la
  phrase, le brief disait « banc-profondeur » : divergence de nom déclarée,
  l'unique occurrence au grep est celle-ci) réécrit : « LA STRUCTURE, PLUS UN
  GARDE-FOU (T4) … le garde-fou est RETIRÉ … `banc:profondeur` descend à
  10^40 » — l'en-tête raconte désormais la même chose que le cas 10 réécrit
  du corps. Le volet main.ts:5020-5029 = le même correctif que le src n°1.
- **C7 (les chiffres recomptés, sur MES artefacts) — FAIT.**
  · le diff `banc:etage` nu↔patché porte sur **3 lignes** (lignes 9, 10, 45
  de la sortie — toutes le compteur cumulatif `bascules` 4→2 / 4→5 vs 2→3),
  pas 2 ;
  · les sorties de MA campagne : **38 fichiers** (24 nr + 6 pb + 2 c1b +
  2 b2 + 3 cr + 1 sonde), la passe pb-1 archivée en plus ;
  · les compteurs de 2b : `areteEvals/Vides/Pleines/Bords` sont CUMULATIFS,
  `areteMarge/Nx/Ny` sont des **DERNIÈRES VALEURS** (la formulation v1
  « sondes cumulées » pour les sept était fausse pour trois d'entre eux — et
  le doc-comment src le disait déjà juste : « la dernière distance signée »).
- **C8 (le chemin réel + l'idle de clôture) — FAIT.** `banc:etage`,
  `banc:profondeur`, `banc:clamp-zoom` joués depuis
  `/Users/redabenlaid/Bureau - MacBook Air de Reda/endless paper` (espaces),
  serveur 5332 sur le dépôt : les trois sorties **BIT-IDENTIQUES** à la
  série worktree (`ae2c588d…`, `f554b691…`, `cadbb403…`) — écart néant,
  comme exigé. Les A/B : CWD appariés (les deux worktrees /tmp). Idle de
  clôture consigné : 82,4 %.
- **C9 (l'épinglage du sabotage + l'ordre) — FAIT.** La contre-preuve
  `arete-naive` asserte désormais LES CAS 2b nommément : au sain elle rend
  « 3/3 cas 2b rouges sous sabotage … TOMBE (bon) » — un sabotage qui
  casserait un voisin sans toucher le bord rendrait « PASSE — BANC
  COMPLAISANT ». Et « les TROIS réponses existent » se trouve par CONTENU
  (`includes('les TROIS réponses')`), plus par le rang [2] (n°120).
- **Mineurs src.** (4) `geoArete` écrit `areteMarge/Nx/Ny` sur les TROIS
  réponses, « vide » comprise (le `null` — chaîne introuvable — ne touche
  pas la sonde : rien n'a été mesuré) ; comptages inchangés au bit. (5)
  `ancreGrilleNoeud` : garde `node === 0` → objet de module partagé
  `ANCRE_NOEUD_RACINE` (déclaré AVANT sa lectrice — n°11), zéro allocation
  par frame à la racine ; `pNoeud` n'est lu que sous `vueExigeExact`
  (vérifié aux 3 lecteurs), jamais vrai à la racine ; l'effet de bord de
  `poserVue` sauté n'est une dépendance de personne (chaque lecteur en aval
  repose la sienne — capturé en locales, le commentaire de `refreshVisible`
  l'exige déjà). (6) l'étendue d'arête : choix « documenter » (le moins
  invasif) — le commentaire de la branche arête d'`etendueEcran` dit la
  limite exacte : figée au dernier ré-ancrage, dérive bornée par le
  déclencheur de LOD (`retessVisible`, dérive 0,3 en log soit ×1,35) qui
  re-tessèle et réactualise ;
  `loupePireEtendue` peut sous-lire une arête d'au plus ce facteur ; sonde
  seulement. (7) la prose du mur farMode : durcie CI-DESSOUS, § 8.

---

## 2. AUTO-CHECKLIST §2 — LES SIX CLASSES, SUR LE DELTA v2 − v1

1. **Unités (n°50).** `Number.isFinite(p)` / `Number.MAX_VALUE` : écrêtage de
   DOMAINE sur une grandeur unique (px écran par unité de racine), pas une
   comparaison inter-référentiels. Le toast du domaine formate
   `camera.tzoom` : zoom TOTAL — la grandeur effectivement arrêtée au mur (le
   plafond d'étage garde le produit fini par construction, un ulp sous
   MAX_VALUE à l'étage 31). `areteMarge = r.marge × zl` : même produit
   qu'avant, déplacé AVANT le test d'état (nœud × px-écran/nœud = px écran).
   Banc : `dzRacineLabo = 1 × 2^(32·31)` — la composition structurelle
   (E = 32, étage 31 par construction de la chaîne fabriquée), confrontée à
   `RATIO_MAX ×` par les opérations MÊMES du src ; `noterBande` compare le
   zoom local à SA bande, l'expression de `stabiliser` mot pour mot. Sonde :
   `marge / 2^(E·Δ)` — unités du nœud caméra → racine, et la garde à 7 px
   PROUVE l'homogénéité (7 commandé, 7,000000000 lu).
2. **État transitoire (n°49).** UN drapeau ajouté : `camera.buteeDomaine`.
   Monté par le refus de domaine (`basculer`) ; redescendu par CHAQUE
   `zoomAt` (l'état est recalculé au geste suivant — le cycle de vie exact de
   `buteeZoom`, écrit dans son doc-comment) ; lu par la seule annonce. Ce
   n'est pas un état de geste (rien à remettre à faux sur pointerup/Échap/⌘Z :
   il ne bloque rien, il choisit un texte) et aucune branche de
   montage/cuisson ne le voit. `ANCRE_NOEUD_RACINE` : constante partagée,
   jamais mutée (les 3 lecteurs recopient x/y), pas un état. `horsBande`
   (banc) : tableau de collecte local au run.
3. **TDZ (n°11).** Rien d'ajouté à `clearSelection` ni aux callbacks de
   `tools.install`. `ANCRE_NOEUD_RACINE` volontairement déclaré AVANT la
   fonction hoistée qui le lit (l'idiome `GEO_VIDE`). `buteeDomaine` : champ
   de classe, initialisé à la construction. Preuve navigateur : 0 pageerror
   sur les 38 sorties.
4. **Boucle de fond (n°33/50).** Aucun chemin de cuisson/recuisson/append
   touché. La garde `node === 0` RETIRE une allocation par frame sans
   déplacer aucune décision. `majPlafondZoom` : une écriture de scalaire par
   trait créé, l'écrêtage ne ré-arme rien. Déroulé « convergence + 1 trait » :
   inchangé (mesure : `pb-sain` bit-reproduit deux fois, `cr-profondeur`
   bit-identique après TOUTE la campagne).
5. **Fondu et geste (n°47/41).** Sans objet, argumenté : aucun fade, epoch ni
   chemin d'apparition touchés ; le banc garde ses attentes en ms réelles
   (dodo/setTimeout inchangés).
6. **Vérité document vs rendu (n°48/43).** C4 s'asserte sur `strokes[]`
   (document) ; C2 mesure l'uni PAR EXPORT (n°121) ; le cas du garde de
   domaine lit `etageCam().plafond` = `buteeEffective` — la grandeur de
   DÉCISION elle-même — et sa prémisse de débordement est calculée, pas
   recopiée ; les rouges connus B20 gardent la mesure du SYMPTÔME (px à
   l'écran) à côté de la CAUSE (nd 4 · caméra 6 · joignable false · table 7).

---

## 3. CONSTRUCTION

```
npx tsc --noEmit  → exit 0   (avant ET après les corrections, re-vérifié au gel)
npm run build     → exit 0   (built in 2,41 s)
node --check      → OK sur les 3 .mjs modifiés
```

---

## 4. MESURES — LE MONDE ORDINAIRE (A/B patché-v2 contre NU, worktrees frais 3e51f7d)

| banc | patché-v2 | nu | verdict |
|---|---|---|---|
| `banc:loupe-vide` | 4 OK · 0 KO | idem | **BIT-IDENTIQUE** (`7a5a052a…` = sha v1) |
| `banc:encre-noeuds` | 15 OK · 0 KO | idem | mêmes verdicts ; 1 ligne diffère : `48280` vs `48276` car. — la LONGUEUR du base64 gzippé, qui porte la date du run (l'A/B nu de ce jour == sha v1 nu au bit ; en v1 les deux runs étaient tombés sur la même longueur) |
| `banc:rotation`(-selection) | 13 OK · 0 KO | idem | **BIT-IDENTIQUE** (`8f00c5e1…` = v1) |
| `banc:gestes`(-interrompus) | 23 OK · 0 KO | idem | **BIT-IDENTIQUE** (`3b246cf2…` = v1) |
| `banc:zoom-profond` | principal **54 OK · 3 KO** (run 1) / **55 OK · 2 KO** (run 2) | principal **55 OK · 2 KO** | 2 KO STABLES partout (coût C3 du registre : 3,4-3,8 ms vs 0,5 ; T4-precision `armee false`) ; le 3e = le cas INSTABLE, § 6.a |
| `banc:etage` | 44 OK · 0 KO (`ae2c588d…` = v1) | 44 OK · 0 KO (`0299c360…` = v1) | **diff de 3 lignes, toutes le compteur `bascules`** — attribution v1 (B14, prouvée par revert au bit) transportée AU BIT : mêmes fichiers exactement |
| `banc:naissance-profonde` | **31 OK · 0 KO** (`d6cc7e50…` = v1) | **31 OK · 0 KO** (≠ v1 30/1) | **ÉCART DÉCLARÉ** : le 6ter est intermittent — § 6.a |
| `banc:clamp-zoom` | 12 OK · 0 KO (`cadbb403…` = v1) | 12 OK · 0 KO (`0956e615…` = v1) | sémantique changée, annoncée (v1 § 6.c) — et C1b fait rougir le banc patché sur l'arbre nu |

## 5. MESURES — banc:profondeur v2 ET SES CINQ ROUGES

**Le sain** (`pb-sain-1`) : **23 OK · 0 KO · 1 contre-preuve (TOMBE) · 2
ROUGES CONNUS (B20) → exit 0** — 26 cas joués sur 26. Les lignes ⌛ portent la
cause à côté du symptôme (`0 px · nœud du trait 4 · caméra 6 · joignable
false · table 7`). Rejoué après TOUS les sabotages : `pb-sain-2`
**BIT-IDENTIQUE** ; et le run « chemin réel » (`cr-banc-profondeur`), joué
après le revert B2, rend ENCORE le même sha — la reproductibilité couvre la
campagne entière. Les 6 sorties pb sont identiques au sha entre les DEUX
passes complètes de la série (§ 7, l'artefact d'exit).

| sabotage (mutation sha'ée, restaurée au bit) | résultat | ce que ça prouve |
|---|---|---|
| **S1** — garde-fou `log₂ zoomₐ ≤ SEUIL_EXACT` REMIS | **5 KO, exit 1** : étage figé à 1 à 40 décades, 14/20 paliers d'encre fraîche, disque à l'étage 0, remontée morte, **et la prémisse C5 rougit** (zoom local hors bande) | la levée du garde-fou est ce qui ouvre la descente — et C5 attrape le régime « profondeur fabriquée » |
| **S2** — `vueExigeExact` forcée false | **5 KO, exit 1** : 0 arête au seuil, accord 0,0e+0 (rien mesuré), « vide » muet, **et le cas B21 rougit** (la loupe re-sert un bord ≥ 198 colonnes) | c'est 2b qui rend l'encre ancienne — et l'uni de B21 vient de LUI |
| **S3** — `arete-naive` (la CP INTERNE, jouée à chaque run) | « 3/3 cas 2b rouges sous sabotage … TOMBE (bon) » | l'arithmétique exacte résout le pixel, épinglée aux cas 2b nommément (C9) |
| **S-MAX** (C1a) — `min(plafondZoom, 1e15)` remis dans zoomAt | **3 KO + 2 DETTES SOLDÉES → exit 1** : descente arrêtée à 15 décades, étage 1 — et les cas B20 PASSENT (Δ=1 : le rechargement retombe juste), le harnais CRIE « reclasser » | le retrait de MAX_ZOOM a SON rouge (C1a) — et le mécanisme « dette soldée » a été VU fonctionner en vrai |
| **S-produit** — le garde de majPlafondZoom réécrit sur le facteur | **1 KO CHIRURGICAL, exit 1** : `plafond Infinity` sur le document d'étage 31 fabriqué (`.encre` de laboratoire : 31 nœuds chaînés + le dernier trait mué, drawZoom 1) | le garde du PRODUIT a son rouge — la butée du n°22 reste armée à l'étage 31 (plafond `MAX_VALUE`, fini, au sain) |

## 6. LES DEUX ANALYSES QUI CHANGENT DES CONCLUSIONS DE LA v1

### 6.a — B2 : le cas « instrument farMode stage/écran » N'EST PAS une confirmation de B14 — il est INSTABLE

Le bilan PRINCIPAL de `banc:zoom-profond` (2e des six concaténés — celui qui
prouve ; le dernier, « M SOURCÉE », est sans contre-preuve et le harnais
l'estampille lui-même « ne prouve rien », n°95 ; c'est LUI que la v1 citait) :

| run | arbre | principal | cas « instrument farMode stage/écran » |
|---|---|---|---|
| v1, 21/08 | nu | 54 OK · 3 KO | **KO** (divergent à 10^8 : stage 399,65 / écran 400,00) |
| v1, 21/08 | patché | 55 OK · 2 KO | OK |
| v2, 22/08 | nu | **55 OK · 2 KO** | **OK** (12 paliers, écart max 0,0592 px) |
| v2, 22/08 | patché run 1 | 54 OK · 3 KO | **KO** (divergent à 10^3 ET 10^10 : ~0,35 px) |
| v2, 22/08 | patché **SANS B14** (revert-une-chose : `git checkout 3e51f7d -- src/exporter.ts`, seul appelant de `poseLocale`/`restaurerPose` — vérifié) | **55 OK · 2 KO** | **OK** |
| v2, 22/08 | patché run 2 (intact) | **55 OK · 2 KO** | **OK** |

Trois faits : (1) **le revert de B14 seul ne fait PAS rebasculer le cas** —
l'hypothèse « 3e confirmation du correctif d'export » du verdict banc est
réfutée par la mesure qu'il a lui-même commandée ; (2) **le cas bascule
entre deux runs du MÊME arbre** (patché run 1 KO → run 2 OK, rien n'a
changé — sha du src vérifié) ; (3) la mécanique : sous farMode, le bord lu à
l'ÉCRAN tombe parfois sur un arrondi (400,00 contre stage 399,65 — ~0,35 px)
selon la frame de capture, contre une tolérance de 0,1 px. C'est un cas
PRÉEXISTANT au patch (il a frappé le nu v1), au bord de sa tolérance, à
reclasser un jour par son propriétaire (hors de mon périmètre — je n'ai pas
touché `banc-zoom-profond.mjs`, il n'est pas dans les verdicts).

Les 2 KO STABLES du principal (les six runs) : le coût (pire frame 3,4-3,8 ms
pour un plafond de 0,5 — la dette de mesure C3 du registre, « rouges de coût
honnêtes ») et « T4 · precisionEcran borne haute » (`armee false`) — mêmes
verdicts nu et patché, aucun changement.

### 6.b — naissance-profonde : le « rouge non expliqué » du 6ter est INTERMITTENT (l'attribution v1 « le patch répare » ne tient plus)

Attendu du brief : « naissance-profonde 31/0 patché vs 30/1 nu ». Mesuré :
**31/0 des DEUX côtés** — sur mon arbre NU, le cas 6ter (« l'encre RÉIMPORTÉE
est de nouveau À L'ÉCRAN ») rend `4246 px | OK` là où la v1 lisait
`0 px | KO`. Le même arbre src (3e51f7d ≡ 66a8039 sur src/, vérifié), le même
banc : le rouge est INTERMITTENT — c'est ce qui est MESURÉ ; le mécanisme le
plus plausible (NON instrumenté — R2 de la garde banc) est une course de
repaint après réimport (l'écran pas encore repeint au moment de la mesure),
de la famille que la dette **B19** nomme déjà au registre (« l'absence de
trace au sain ne prouve pas l'absence de dépendance »). Conséquence : la
ligne v1 « le patch RÉPARE le rouge non expliqué » (verdict en cinq lignes,
point 4) doit se lire « le rouge v1 du 6ter était un intermittent qui n'est
PAS reproduit ; rien ne prouve que le patch y soit pour quelque chose » — la
rétractation tient sur l'intermittence seule, pas sur le mécanisme. B19 a
été amendé au registre (autorité donnée par le lead, texte adouci de même).

### 6.c — Vérification n°116 demandée par le lead : le site 13 de la v1 dit la grandeur SOUHAITÉE, pas celle testée

Le rapport v1 §1 site 13 affirme « `refreshVisible` : le régime se lit sur
`log₂ zoomₐ`, jamais sur `A` ». **La ligne réelle** : `src/camera.ts:542`
(`poserVue`) —

    this.vueExigeExact = this._z > 2 ** (SEUIL_EXACT - ETAGE_E * ch.length)

consommée par `src/main.ts:3615` (`if (camera.vueExigeExact)`). **Ce qu'elle
teste vraiment** : `log₂ _z + E·Δ > SEUIL_EXACT`, c'est-à-dire « le zoom de
la vue exprimé dans les unités du NŒUD DU TRAIT dépasse 2⁴⁸ » — le `zoomₐ`
d'un trait dont `drawZoom = 1`. Le `zoomₐ` réel du trait (la grandeur de
fidélité) vaut cette quantité **divisée par `drawZoom`**, facteur que le test
ignore. Les deux coïncident si `drawZoom = 1` (tout le décor du banc — d'où
des mesures justes ET une prose fausse) ; elles divergent de
`|log₂ drawZoom|` sinon. Les mesures in-situ du lead le confirment au
chiffre : bascule arête↔loupe à zoom local de vue 2¹⁶ pile (= 2^(48−32),
Δ = 1) pendant que le `log₂ zoomₐ` du trait cassé valait 60. La phrase juste
est : **« le régime se lit sur le zoom de la vue au nœud du trait — jamais
sur `A`, et pas non plus sur le `zoomₐ` du trait »** ; la seconde moitié est
la dette **B24** (registre), et le commentaire de `refreshVisible`
(main.ts ~3577, dans le périmètre gelé du patch v1) porte la même imprécision
— à réécrire AVEC le remède, pas ici (hors verdicts).

## 7. UNE ERREUR D'INSTRUMENT DE MA SESSION, DÉCLARÉE : `$(date)` A ÉCRASÉ `$?`

La première passe de `serie-pb.sh` consignait
`journalise "[$(date +%H:%M:%S)] $1 exit=$? …"` : en zsh, la substitution
`$(date)` s'exécute AVANT l'expansion de `$?` dans la même chaîne — le code
consigné était celui de `date` (toujours 0). **Tous les « exit=0 » de cette
passe étaient l'artefact** ; les sorties, elles, étaient valides (bilans
internes justes). Corrigé (capture `local code=$?` AVANT toute
substitution), **série pb entièrement rejouée** : les 6 sorties de la passe 2
sont IDENTIQUES AU SHA à celles de la passe 1 (double preuve de
reproductibilité), et les exits vrais sont consignés (sain 0, sabotages 1).
RÉCIDIVE dans `serie-apres.sh` (écrit avant la découverte) : ses « exit= »
sont faux de la même façon ; les bilans internes font foi, et le seul exit
NORMATIF de cette série (C1b : il doit être non-zéro) a été rejoué avec
capture propre : **exit réel 1, sortie bit-identique**. Proposition de leçon
au § 10.

## 8. LA PROSE DU MUR farMode, DURCIE (mineur src n°7 — remplace le § 8.6 de la v1)

Le rapport v1 disait la branche dense trop douce (« les arêtes DÉJÀ posées
gardent leur mesh »). L'énoncé JUSTE : **sous `farMode`, la boucle par trait
de `refreshVisible` ne tourne pas — aucune arête n'est posée NI RECALÉE. Une
arête déjà posée garde son mesh ET son ancre dans le repère du nœud où elle
a été posée ; si la caméra BASCULE d'étage pendant que la vue est dense,
`layoutStroke` pose ce mesh avec le zoom local du NOUVEAU nœud sur une ancre
de l'ANCIEN : les deux repères diffèrent d'un facteur 2^32, et l'erreur est
appliquée À CHAQUE FRAME tant que la vue reste dense** — pas « un rendu un
peu vieux », un mesh projeté 2^32 fois à côté. Le chemin de démontage
(`retirerLoupe`) reste le seul qui l'éteint. Mur nommé, non mesuré (une vue
dense À une frontière de bascule avec des arêtes vivantes n'est pas encore
constructible au banc), même famille que le risque 6 de la v1.

## 9. RISQUES ET QUESTIONS OUVERTES (delta sur ceux de la v1, sans lissage)

1. **B21/B22 restent l'arbitrage de Reda** — rien n'est « corrigé » : C2 met
   l'uni à l'image (0/200 colonnes) pour que l'arbitrage parte d'une mesure.
   Les chiffres raffinés de la garde src (flanc r×2,88e-8 · calotte
   r×5,35e-4 · (a) seul déplace le défaut vers les bouts) sont au verdict
   archivé et au prompt de reprise. **Et B23/B24 (debug in-situ du lead,
   2026-08-22, ajoutés au registre par ce regel) ont la même racine que le
   remède (a)** : la bascule loupe→2b par TRAIT sur son `zoomₐ`. Mon cas C2
   documente le **HAUT de la fenêtre morte** (l'arête qui reprend et rend
   l'uni, ~10^14,5+) ; le **BAS** — la casse loupe dès ~10^9,1 sur un trait à
   `drawZoom = 1e-9` (sommets écrasés à zéro, fond visible, LE bug des 5
   captures de Reda) — n'est couvert par AUCUN de mes cas : son banc arrive
   par l'agent d'enquête.
1bis. **Dette de MESURE (à nommer, pas à coder ici)** : les sondes de la
   loupe (`reancrage().precision`, pire écart, HUD « loupe active ») mesurent
   l'ANCRE, jamais l'AIRE de la géométrie émise — pendant toute la casse B23
   elles publiaient 8e-6→6e-4 px et « 1/24 active » sur un quad d'aire NULLE.
   Une géométrie rendue d'aire nulle avec une réponse non-vide devrait CRIER
   (la famille n°43/126 : l'instrument mort qui certifie). À armer avec le
   banc du bas de la fenêtre morte.
2. **Le cas farMode stage/écran** (§ 6.a) : instable, préexistant, hors de
   mes verdicts — à reclasser par une tranche qui possède
   `banc-zoom-profond.mjs` (candidat : tolérance ou médiane multi-frames).
3. **Le 6ter de naissance-profonde** (§ 6.b) : intermittent — matière B19.
4. **`camera.ts:139`** : la taxonomie d'en-tête cite encore « (`plafondZoom`,
   `MAX_ZOOM`) » comme si la constante vivait — prose n°116 résiduelle, HORS
   liste des verdicts (mono-sujet : signalée, pas corrigée). Les 3 autres
   sites résiduels nommés par la garde src (camera.ts:941-943, main.ts:1734,
   main.ts:21029) sont consignés au COMPLÉMENT de B18 au registre (regel 3).
4bis. **Au mur du f64 atteint PAR LE GESTE, c'est le toast de butée écrêtée
   qui sort** (observation de la garde src, mineur 6) : avec le plafond
   écrêté à MAX_VALUE, `borneLocale(MAX_VALUE)` arrête la cible de `zoomAt`
   juste SOUS le seuil de descente à l'étage 31 — `buteeDomaine` ne monte que
   par pose DIRECTE (restauration, rejeu, bancs). La VALEUR affichée reste
   vraie (c'est bien là qu'on bute — l'esprit du correctif n°3 est tenu) ;
   le libellé « pour ce dessin » y est discutable. À exercer dans la tranche
   du banc > 10^308 (T5-T6).
5. **La ligne encre-noeuds à longueur datée** : deux runs à des heures
   différentes peuvent différer de quelques caractères de base64 — un banc
   « bit-identique » qui ne l'est qu'à heure égale. Si on veut le bit strict,
   il faudra dater le manifeste de façon stable sous banc (hors périmètre).
6. **Les exits de `serie-apres.sh`** (§ 7) : consignés faux dans son journal,
   corrigés là où ils sont normatifs — le journal de cette série reste
   archivé tel quel, avec cette note pour le lire.
7. Inchangés de la v1 : `?legacy=1` non couvert, la branche dense ne pose pas
   d'arête (§ 8), le coût de `geoArete` non chiffré (C1 étendue), la gomme
   pixel sur une arête jamais exercée, B13/B16 plus dangereux, et **rien ici
   n'atteint le ressenti** — le gate est celui de Reda.

## 10. LEÇONS PROPOSÉES — au lead d'arbitrer

- **n°129 (proposée par la v1, reconduite telle quelle)** : « une
  arithmétique exacte ne sert à rien si elle est exacte sur un AUTRE modèle
  que celui qui dessine » — le § 11 du rapport v1. La v2 y ajoute une
  confirmation : la sonde C3, armée de sa garde, a attrapé une CONVERSION
  fausse du même instrument (le `/p.zoom` en trop) que l'écart nul masquait.
- **Candidate n°130 (nouvelle, de cette session)** : « Un journal de mesure
  qui consigne `exit=$?` APRÈS une substitution `$(…)` dans la même chaîne
  consigne le code de la substitution, pas celui du banc — toujours 0,
  toujours dans le sens flatteur (famille n°101). » Cause : en zsh/bash les
  substitutions d'une chaîne s'exécutent de gauche à droite, `$(date)` écrase
  `$?` avant sa lecture. Règle : capturer le code dans une variable
  IMMÉDIATEMENT (`code=$?`), avant toute autre commande ou substitution — et
  un code de sortie NORMATIF (celui qu'une règle exige) se vérifie sur une
  capture directe, jamais dans une chaîne composée. Récidive dans la même
  session : le second script, écrit avant la découverte, portait le même
  défaut — corriger le motif partout où il existe, pas seulement où il a
  mordu.

## 11. GEL ET NETTOYAGE

| pièce | chemin (tout sous `<scratchpad-session>/plan-t4-v2/`) |
|---|---|
| **PATCH À COMMITTER** | `plan-t4-v2.patch` — sha256 `e761107de0efae469a18952d263fa10f188c3d8bcbf7e0c82172184a30726382` (regel 3 FINAL — chaîne : `ac8454ff8088…` [mesures] → `e1d4a918dbcc…` [B23/B24] → `50e4985126d8…` [B19] → celui-ci [grappe post-gardes, dont le cas C5 durci re-validé par un sain bit-identique]) ; 12 fichiers ; apply --check vert sur 3e51f7d vierge ; == le working tree livré ; tsc exit 0 |
| **MANIFESTE 5 empreintes** | `plan-t4-v2.SHAS.txt` |
| sorties (38) | `nr-*.txt` (24) · `pb-*.txt` (6, passe 2 ; passe 1 archivée `pb-passe1/`) · `c1b-*.txt` (2) · `b2*.txt` (2) · `cr-*.txt` (3) · `sonde-sortie.txt` |
| banc + harnais gelés | `banc-profondeur-sans-borne.mjs.gele` · `harnais.mjs.gele` |
| src finaux | `main/camera/etage/exact/exporter.ts.final` (+ `.sain` = les mêmes, la campagne a restauré au bit) |
| sonde + bundles | `sonde-modele.mjs` · `tess-bundle.mjs` / `etage-bundle.mjs` (sha'és) · `entree-*.ts` · `sonde-shas.txt` |
| journaux | `nr-batch.log` · `pb-batch.log` (+ `pb-passe1/pb-batch.log.passe1`) · `apres-batch.log` (exits faux, note § 7) |

Serveurs 5330/5331/5332 arrêtés (ports vérifiés LIBRES) ; **5173 de Reda
intact et vivant**. Jeton rendu (propriétaire vérifié). Worktrees `wt-v2-*`
retirés ; `/private/tmp/wt-plan-t4` (hérité v1) jamais touché ; aucun
`git worktree prune`. Dépôt principal : HEAD `3e51f7d`, branche
`vague10-theme`, le diff v2 EN PLACE dans le working tree (12 fichiers, tsc
vert) — l'état attendu pour la garde puis le commit du lead.
