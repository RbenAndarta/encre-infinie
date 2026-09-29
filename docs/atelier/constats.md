# Atelier — registre des constats

> Une ligne par constat : n°, date, source, symptôme, cause (si connue), état. BLOQUANT = corrigé
> aussitôt (banc + garde + commit) ; les autres sont traités par lots. Les manques face à
> Procreate (ce que l'outil ne sait pas faire) vont dans `manques.md`.

| n° | date | source | constat | cause | état |
|---|---|---|---|---|---|
| A1 | 29/09 | Reda (test) | Gomme pixel sans effet en zoom profond (bilan : candidats 0, refus null) | `planifierGomme` interrogeait l'index RACINE avec des unités de nœud | correctif `indexFor(ndNe)` en garde (tâche 4) |
| A2 | 29/09 | enquête T4 | Encre d'un nœud ANCÊTRE (tracée moins zoomé, puis on plonge) : l'aperçu creuse, le relâché referme | la planification ne regarde que le nœud de naissance ; il faut `noeudsActifs()` comme le lasso | à faire (tranche 4b) — probable cas réel d'artiste |
| A3 | 29/09 | Reda (test) | Vignette du calque vide dès qu'il a de l'encre en zoom profond | `layers.ts:1856` : `if (sc.chunksParNoeud.size > 0) continue` — plus jamais rafraîchie | proposition à Reda : vignette = contenu au niveau de zoom courant |
| A4 | 29/09 | enquête T4 | Trait à épaisseur verrouillée né en profondeur : INVISIBLE (0 px vs 50 389 à la racine) | `tessOptionsFor` : `drawZoom` local / `camera.zoom` de racine (n°50), facteur écrasé à 1e-9 | à faire |
| A5 | 29/09 | enquête T4 | Gomme pixel sans effet sur un trait verrouillé, même à la racine (aperçu et bande) | mesh du trait verrouillé à profondeur `null` | à faire |
| A6 | 29/09 | enquête T4 | Morsure INTÉRIEURE à fort grossissement : l'aperçu creuse, le relâché referme | réserve connue n°161 | à faire |
| A7 | 29/09 | enquête T4 | Leçon n°52 : « le backbuffer n'a pas de depth » est faux ici (depth 24 bits mesuré) | — | note à ajouter à la leçon |
| A8 | 29/09 | enquête T4 | Éditer `src/` recharge par HMR toute page ouverte sur le serveur de dev (bancs, onglet de Reda) | Vite | **l'atelier peint sur un BUILD servi à part** (`vite build` + `vite preview`), rebâti après chaque correctif |
| A9 | 29/09 | garde T4 | Lignes d'alignement (snap) fausses sur une sélection profonde | `ouvrirSnapBoite` (main.ts:14160) interroge l'index RACINE avec des unités de nœud — même classe que A1 | à faire |
| A10 | 29/09 | garde T4 | Avant 4ec05a3+T4, la gomme pixel en profondeur pouvait découper un trait RACINE sans rapport (coordonnées de nœud petites ≈ encre racine près de l'origine) | index racine + unités de nœud | fermé par T4 ; à surveiller si un document montre des découpes « fantômes » |
| A11 | 29/09 | enquête T4b | Morsure PARTIELLE d'une encre ANCÊTRE (tracée moins zoomé) : refus « morsure partielle » → la bande naît dans le nœud de naissance et ne tient pas l'encre de la racine (288/288 revient) ; à la racine la même bande tient | le champ de `ndNe` est rendu APRÈS celui de la racine (ordre entre nœuds, T2b) | options : bandes sœurs par nœud (1 tranche) / ordre entre nœuds (architecture) / refus visible |
| A12 | 29/09 | enquête T4b | Encre d'un ancêtre en régime EXACT (« uni ») : revient au relâché (préexistant) | ancêtres exacts écartés de la planification | à faire |
| A13 | 29/09 | enquête T4b | À la RACINE aussi : l'embout de la gomme qui effleure le bord d'un trait épais → section partielle entre deux points, ruban T2 dégénéré, la découpe REBOUCHE (288/288, coupes 1) | trou de la règle unique (leçons 160/161) | à faire — remède dans l'esprit de la revue : dans le doute, la bande |
| A14 | 29/09 | enquête T4c | Sous SYMÉTRIE, les répliques d'un coup de gomme refusé n'ont pas de bandes sœurs de nœud (encre ancêtre des répliques) | non couvert par 4c | à faire |
| A15 | 29/09 | enquête T4c | Tolérance « section pleine » = 1 px de DESSIN, soit M px écran à fort grossissement | non couvert par la matrice | à mesurer |
| A16 | 29/09 | garde T4c (S1) | Une bande de gomme devenue LOUPE (zoom ×10³ loin de son 1ᵉʳ point) était rendue en mesh NOIR : écran entièrement noir (6400/6400 px) — préexistant, à la racine aussi | `poserMeshDeTrait` : `masque = s.dragging && s.erase`, faux pour une loupe | corrigé en 4c round 1 (`s.erase && (s.dragging \|\| s.loupe)`), à committer |
| A17 | 29/09 | enquête T4c | Pendant le REJEU vidéo, le conteneur `dragErase` est éteint : une bande en loupe ne masquerait plus | non mesuré | à mesurer |
| A18 | 29/09 | T4c r2 | Beaucoup plus de BANDES sur trait lâche (tracé rapide, Simplifier, QuickShape) et à fort grossissement ; au-delà de 64 px de pas écran même une traversée perpendiculaire garde la bande | l'erreur de découpe est bornée par le demi-segment (arrondi `smoothCenterline`) ; jeu de bissection pas/32 partagé avec le lasso | dette 2.11.1 — remède au TESSELLATEUR (points pleins de renfort), avant la vente |
| A19 | 29/09 | garde T4c r2 | Récupérer des découpes SANS perdre la borne : renfort S⁻ = S − (F − S) (72/102 frontières à pas 6-15 sous 2 px d'erreur réelle) + bissection à itérations adaptatives (≈ log2(pas écran/0,5)) pour la frontière pleine | sonde `scratchpad/sonde-forme4.ts` de la session du 29/09 | tranche future (réduit la dette de bandes A18) |
