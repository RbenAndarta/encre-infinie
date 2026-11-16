# A116-0b — l'étendue du dessin au fond du zoom : rejeu et touche F cadrent DANS le nœud du dessin

**Patch** : `…/texte-plein/a116-0b.patch` (sha1 dans le message FIGÉ) — par-dessus **83615e3 + A116-0** (`git apply --check` vérifié sur une extraction propre de 83615e3 + `a116-0.patch`). Fichiers : `src/main.ts` (+~150), `src/rejeu.ts` (+~35), `bancs/banc-etendue-noeuds.mjs` (neuf), `bancs/banc-rejeu-noeuds.mjs` (le cas (a) du nœud quitte le « rouge connu A116-0b » : il est vert), `package.json` (script `banc:etendue-noeuds`).

## 1. Résumé

- `etendueEncre(impose?)` : la boîte de l'encre visible **dans les unités d'un nœud** — par défaut l'ancêtre commun le plus profond des nœuds de l'encre visible (`ancetreCommunEncre`), chaque nœud composé jusqu'à lui (`affineVers`, la composition de `poserVue`, `o + b·2⁻ᴱ`). `bboxEncreVisible()` = `etendueEncre(0)` (la racine, que lisent encore l'export et la façade) — et elle n'unit plus des bornes de nœuds différents telles quelles (le défaut d'unités n°50 : ±400 pour 4·10⁻⁷).
- **Touche F et 🌍 Vue globale** : un dessin au fond (nœud ≠ 0) se cadre par `poseCadrage` dans son nœud et un **vol** (`lancerVol`) ; le « retour » de F (re-taper) se fait en poses LOCALES (`fitMemo.vol`). Dessin à la racine : le chemin d'avant, au bit.
- **Rejeu** : cadrage dans le nœud (`poseCadrage` + `normaliserPose` + `restaurerPose`) ; à la fin, la vue d'avant est rendue en pose LOCALE (`poseLocale`/`restaurerPose`, le patron de l'exporteur) — au fond loin de l'origine, les poses composées faisaient sauter la vue de ~12 px (mesuré, étage 2). À la racine : les setters d'avant, au bit.
- Contre-preuve : `__encre.etendueSabotage(true)` (l'étendue forcée à la racine).

## 2. Mesures (`banc:etendue-noeuds`, build statique, base = 83615e3 sur 4204, diff sur 4205)

Scènes : document vide ; croix (pinceau sombre + surligneur) tracée à l'étage 1, 2, 3, près de l'origine et LOIN (5 000 unités de racine) ; une scène MIXTE (racine + nœud 1) ; un témoin à la racine. Pour descendre à l'étage k il faut de l'encre à k−1 (butée, constat n°22) : une « marche » sur un calque à part, MASQUÉ.

| | base 83615e3 | palier 1 (racine seule, non figé) | **A116-0b (nœud)** |
|---|---|---|---|
| témoin racine, mixte | verts | verts | verts |
| étage 1 (près, loin) : F / export / rejeu | **KO / KO / KO** | OK / OK / OK | OK / OK / OK |
| étages 2-3 près : F / export / rejeu | KO / KO / KO | OK / KO / KO | **OK / rouge connu A116-0c / OK** |
| étages 2-3 loin : F / export / rejeu | KO / KO / KO | KO / KO / KO | **OK / rouge connu A116-0c / OK** |
| vue rendue après le rejeu | OK (caméra peu profonde) | OK | OK (< 0,1 px) — KO avant le correctif de restauration (12 px, étage 2 loin) |
| bilan | 22 OK · 18 KO | 30 OK · 10 KO | **36 OK · 0 KO · 6 CP qui tombent · 4 rouges connus (export, A116-0c)** |

**Où ça cassait (mesuré)** : rejeu et export cadraient à la RACINE sans frame de `camera.update` — depuis la racine, le moteur ne rend que les champs des nœuds enfants directs : vide dès l'étage 2, même près de l'origine. F casse à l'étage 2 loin de l'origine : le rectangle (~4·10⁻¹⁷ unité de racine) s'écrase sous l'ulp (~10⁻¹² à 5 000).

## 3. Non-régression

- `banc:rejeu-noeuds` : 18 OK · 0 KO · 2 CP ((a) du nœud désormais VERT).
- `banc:retour-noeud` : 26 OK · 0 KO · 3 CP. `banc:echap-champs` : 9 OK · 0 KO · 1 CP.
- `banc:export-zoom` : voir le message FIGÉ (joué en dernier).
- `npx tsc --noEmit` : rc 0.

## 4. Auto-checklist §2

1. **Unités (n°50)** — c'est l'objet du diff : chaque borne est composée jusqu'au nœud `R` avant d'être unie ; `poseCadrage` reçoit un rectangle en unités de `R` et rend un centre et un zoom LOCAUX, consommés par `lancerVol(R, …)` / `normaliserPose({ nd: R, … })` dans les mêmes unités. ⚠️ `poseCadrage` borne le zoom par `plafondZoom` (grandeur de RACINE) : pour `R ≠ 0` la borne est plus lâche que la vraie (le zoom local ≤ zoom total) — jamais plus serrée ; la butée réelle reste appliquée par la caméra (`borneLocale`) à l'arrivée. Nommé, pas corrigé.
2. **État transitoire** — `fitMemo.vol` : posé par `cadrerParVol`, lu par `fitToInk` ; remis à `null` par les CINQ sites existants qui remettent `fitMemo` à `null` (même variable), et par le retour lui-même. `sabotageEtendueRacine` : banc seul, levé par le banc. Rejeu : `pose.locale` posé au départ, consommé par `terminer` (toutes les sorties).
3. **TDZ** — `sabotageEtendueRacine` déclaré en tête de module (à côté de `fitMemo`), lu à l'exécution seulement.
4. **Boucle de fond** — sans objet (gestes ponctuels : F, Vue globale, lancement du rejeu ; aucun calcul par frame).
5. **Fondu** — sans objet.
6. **Vérité document vs rendu** — l'étendue se prend sur `strokes[]` (calques visibles), jamais sur un champ ; les mesures du banc sont lues sur ce qui sort (canvas après rendu, PNG d'export, image capturée du rejeu).

## 5. Script de banc pour Reda (navigateur réel, non joué par moi)

1. Document neuf. Zoomer ×5·10⁹ (le HUD d'étage change), tracer un petit trait ; zoomer encore ×5·10⁹ (étage 2), tracer une croix pinceau + surligneur. Masquer le calque du petit trait si on veut « seulement au fond ».
2. Dézoomer très loin (la croix disparaît), taper **F** : vol vers la croix, cadrée. Re-taper F : retour à la vue d'où l'on venait.
3. Actions → vidéo : la croix apparaît trait par trait ; à la fin, la vue est exactement celle d'avant.
4. Export « tout le dessin » à l'étage 2 : **encore vide** (A116-0c, tranche suivante).

## 6. Risques et questions ouvertes

- `ancetreCommunEncre` sur un document de 100 000 traits : un passage O(N) avec un `includes` sur le chemin (≤ profondeur) — geste ponctuel, non mesuré ici (le balayage d'avant : 2,4 ms à `?seed=100000`).
- Un dessin dont l'encre est dans des nœuds COUSINS très proches (ancêtre commun bien plus haut) : le cadrage est calculé dans l'ancêtre puis `normaliserPose` le redescend — non exercé par le banc.
- Le correctif de restauration de la vue du rejeu est un second défaut trouvé au banc (préexistant, invisible tant que le rejeu ne cadrait pas au fond) : il est DANS ce diff parce que sans lui le nouveau cadrage fait sauter la vue au retour ; à séparer si tu préfères.
- L'export « tout » au fond reste vide (A116-0c), et l'export SVG/PDF « tout » au fond n'est pas audité (A116-0d).
