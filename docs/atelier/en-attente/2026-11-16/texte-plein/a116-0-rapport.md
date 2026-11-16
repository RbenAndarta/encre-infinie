# A116-0 : le rejeu et les champs de NŒUD

**Patch figé** : `…/texte-plein/a116-0.patch`, sha1 `28b3802579860adbd9a055b0994b6d57fd04fbc8`.

- Base : 31ef684. Les fichiers touchés ne le sont pas par A117 : le patch s'applique sur 31ef684 comme sur 31ef684 + A117 regel.
- Fichiers :
  - `src/layers.ts` (+32 −17) ;
  - `bancs/banc-rejeu-noeuds.mjs` (neuf) ;
  - `bancs/banc-ordre-champs.mjs` (commentaire et libellé du cas RJ) ;
  - `package.json` (script `banc:rejeu-noeuds`).

## 1. Résumé du diff

- `rejeuDebut` troque désormais AUSSI la map `chunksParNoeud` de chaque scène contre une map neuve. Les champs de nœud du rejeu y naissent à la demande (`fieldFor`), hébergés par le champ de rejeu.
- `rejeuFin` détruit d'abord ces champs, puis rend la map de travail, mémorisée dans `RejeuMemo.noeuds`. Toutes les sorties du rejeu (fin, Annuler, Échap, refus, exception) passent par `terminer` → `rejeuFin`.
- `fieldFor` héberge par `sc.chunks`, le champ racine EN PLACE, au lieu de `sc.racine`.
  - Hors rejeu, les deux sont le même objet (`racine: chunks` à la naissance de la scène) : rien ne change au bit.
  - Le champ `racine` de `LayerScene`, qui n'existait que pour contourner le troc partiel, est retiré.
- Contre-preuve : `stack.sabotageRejeuNoeudsVivants`, le troc du seul champ racine.

## 2. Le défaut, mesuré avant/après (banc neuf `banc:rejeu-noeuds`)

**Scène de mesure.**
- Document vide (`query: ''`, profil éphémère, aucun semis). Au nœud 1 (×5·10⁹), un pinceau opaque, puis un surligneur 45 % qui le croise.
- Témoin de l'instrument : la même scène à la racine.

| Cas | A117 regel (4203) | A116-0 (4205) |
|---|---|---|
| Racine (témoin), (a) à (d) | verts | verts |
| Nœud 1 (a′) : les traits du nœud vivent, pendant la queue, dans un champ de nœud DU REJEU (neuf, dans la scène, allumé) | **KO** (`neuf: false`, c'est le champ vivant) | **OK** |
| Nœud 1 (c) : champ VIVANT du nœud, créneaux et indices cuits avant/après le rejeu | **KO** (4 470 → 9 276 indices : cuit deux fois) | **OK** (4 470 → 4 470) |
| Nœud 1 (b) : toile avant/après | OK | OK |
| Nœud 1 (d) : ⌘Z après le rejeu | OK | OK |
| Nœud 1 (a) : encre DANS la vidéo (`gl.readPixels` après rendu, pendant la queue) | 0 px | 0 px, **ROUGE CONNU A116-0b** |
| CP sabotage (a′) et (c) | — | tombent toutes les deux |

Bilans :
- base : **13 OK · 2 KO** · 2 CP · 1 rouge connu ;
- correctif : **15 OK · 0 KO · 2 CP, 0 ratée · 1 rouge connu** (code 0).

Le doublon est invisible à l'œil, à order égal : le test de profondeur LESS rejette le second fragment. Sa conséquence est de la mémoire GPU perdue à chaque rejeu, et une géométrie orpheline jusqu'à la recuisson du chunk.

## 3. Le SECOND défaut, NON corrigé ici (proposé : A116-0b)

`bboxEncreVisible` (main.ts:13739) unit les `wx0…wy1` de tous les traits.

- Pour un trait de nœud ≠ 0, ces bornes sont en unités de SON nœud : ±400 mesuré, pour 4·10⁻⁷ en unités de racine.
- Le rejeu cadre donc à côté, et (a) reste vide.
- Preuve : étendue ramenée à la main en racine pendant la queue (`n.ox + x·2⁻³²`, puis `fitTo`). Les deux traits apparaissent, en place : `…/texte-plein/a116/diag/queue.png`.
- Mêmes lecteurs, même défaut probable, non mesuré : la touche F et l'export « tout le dessin ». Signalé au lead.

## 4. Auto-checklist §2

1. **Unités** : aucune comparaison ni affectation numérique ajoutée. Le défaut d'unités trouvé est l'objet d'A116-0b, pas de ce diff.
2. **État transitoire** :
   - Le nouvel état est la map troquée, entre `rejeuDebut` et `rejeuFin`. Toutes les sorties passent par `Rejeu.terminer` → `rejeuFin`.
   - Pendant le rejeu, rien d'autre ne crée de champ : le voile bloque les pointeurs, le clavier est coupé sauf Échap, le pot et l'image refusent.
   - Les boucles qui lisent `chunksParNoeud` pendant le rejeu (`layout`, `compose`, `setFarHidden`) voient la map du rejeu : c'est voulu.
   - Effet de bord bénéfique : `setFarHidden(false)`, appelé au lancement, ne rallume plus les champs de nœud VIVANTS. Il le faisait avant : `allume: true` mesuré sous sabotage.
   - Les boucles de fond (maintien, recuisson, vignettes) sont suspendues pendant le rejeu, comme avant.
3. **TDZ** : sans objet (`layers.ts`, hors du couloir `tools.install`).
4. **Boucle de fond** : sans objet. Le champ de rejeu n'est jamais recuit (boucle suspendue), et il est détruit à la fin.
5. **Fondu** : inchangé. Le rejeu monte sans fondu (`field.add(…, false)`).
6. **Vérité document contre rendu** : (a) est lu sur l'image capturée ; (a′) et (c) sur la structure de rendu, en COMPLÉMENT. (c) mesure une fuite de rendu, ce qui est son objet.

## 5. Bancs (build statique servi par moi ; charge 3 à 4, pic à 9 quand l'autre agent tournait)

- `banc:rejeu-noeuds` : ci-dessus.
- `banc:ordre-champs` : **12 OK · 0 KO · 4 CP, 0 ratée**. RJ vert : la scène de N revient à ±2 après un rejeu.
- `banc:gomme-fusion`, avec témoin = A117 regel : **40 OK · 0 KO · 2 CP**. A6b (rejeu, ères) vert ; E1 `?seed=100000` identique AU BIT au build d'avant (0 px changé aux trois poses).
- `npx tsc --noEmit` : rc 0.

## 6. Script de banc pour Reda (navigateur réel, non joué par moi)

1. Document neuf, sans `?seed`. Zoomer d'environ ×5·10⁹ (jusqu'à voir le nœud changer dans le HUD d'étage).
2. Tracer un trait de pinceau noir, puis un trait de surligneur qui le croise.
3. Lancer le rejeu (Actions → vidéo). Tant qu'A116-0b n'est pas fait, la vidéo reste VIDE : c'est le rouge connu.
4. Après le rejeu, gommer ou ⌘Z les deux traits : rien ne doit rester à l'écran.

## 7. Risques et questions ouvertes

- Sous le sabotage, un champ de nœud VIVANT créé pendant le rejeu serait hébergé par le champ de rejeu (`sc.chunks`), et non plus par `racine` (retiré). Le sabotage n'est donc « comme avant » que pour les nœuds déjà ouverts, ce qui est le cas du banc.
- A116-0b reste à trancher : un diff séparé (ma proposition) ou fondu dans celui-ci.


---

## Regel du 15/11 ~22:15 — sur 83615e3, banc complété (demande du lead)

**Cas ajoutés au banc** :
- (e) rejeu ANNULÉ en cours (6 s pour 2 traits, annulé à 4 s, entre le 1er et le 2e) : le champ de nœud du rejeu était né (neuf ≠ vivant) ; après l'annulation il est DÉTRUIT (0 entrée, hors scène), la map de travail est rendue (le champ vivant au même objet), indices 4 470 = avant, toile à 0 près.
- (f) deux rejeux d'affilée : indices du champ vivant 4 470 → 4 470 → 4 470.

**Base 83615e3 (build de `git archive 83615e3`, 4204)** : 13 OK · **4 KO** — (a′), (c), (e) (pas de champ de rejeu), (f) **4 470 → 17 034 → 21 840 indices** : la fuite grossit à chaque rejeu.
**A116-0 (4205)** : **17 OK · 0 KO · 2 CP qui tombent · 1 rouge connu (A116-0b)**, code 0.
**ordre-champs** : 12 OK · 0 KO · 4 CP. **gomme-fusion** (témoin = 83615e3) : 40 OK · 0 KO, A6b vert, E1 au bit (0 px aux trois poses).

**Calque créé/supprimé pendant le rejeu — LECTURE, puis MESURE** :
- par l'INTERFACE, impossible : le voile `#rejeu-voile` (fixed, inset 0, z-70) avale pointerdown/move/up, molette et touches tactiles ; au-dessus de lui seuls `#rejeu-bandeau` (Annuler), `#sans-sauvegarde` (Exporter/Recharger), `#pilotage` (Couper), `#filet` (Recharger/×) — aucun ne touche aux calques ; le clavier est coupé sauf Échap (main.ts, `rejeu.actif()` en tête du gestionnaire de touches) ; le pot et l'insertion de photo refusent ;
- par l'API interne (`window.encre`, donc le pont IA / MCP), **POSSIBLE — trou PRÉEXISTANT, hors de ce diff** : la file de l'API draine dans son propre ticker (`UTILITY`), que le rejeu ne suspend pas, et sa seule garde est `gestureActive()`. Mesuré (`…/a116/diag/diag-api-rejeu.mjs`, `?seed=50`) : pendant le rejeu, `calques.creer` → **ok** (2 calques après) ; `dessin.primitive` sur le calque 0 → **ok**, le trait entre dans le champ de REJEU et meurt avec lui : après le rejeu il est au document (`deleted: false`) mais **absent du champ vivant** (`has` faux) — un trait de l'IA perdu à l'écran. Sur un calque né pendant le rejeu, il survit (scène hors du mémo). `calques.supprimer` d'un calque du mémo n'a pas été joué (risque : `rejeuFin` sur une scène détruite). Remède proposé, à trancher : la file de l'API traite le rejeu comme un geste en cours (elle attend), ou refuse avec un message nommé.
