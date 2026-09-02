# État de la campagne de finalisation — tenu à jour à chaque tour

Démarrage : 2026-09-01 (soir), branche `vague10-theme` à bf99a30, `main` intact à 799d752.
Goal actif : blocs 0 → 5 (voir docs/prompts-reprise.md § CAMPAGNE FINALISATION), borne 24 h / 300 tours.

## Bloc en cours
CAMPAGNE CLOSE (2026-09-02 ~08:25) : blocs 0 → 5 livrés et committés. Le prochain pas est celui de Reda (gate manuel : filtre « Ce qui reste à ta main » du pupitre, sortie-testeurs.md § 3-4).

## Lignes jouées
Pupitre 73/73, 0 sans preuve (OK 55 · KO 0 · MAIN 18), rejoué en entier sur l'arbre final, M1-M3 et E28 en Chrome réel. Corpus 138/138 : 130 OK · 3 parqués · 5 MAIN.

## KO ouverts / fermés
Aucun KO ouvert. Corpus : 12 KO corrigés (E17, E21-23, E42, O13, O28, O30, G20, G30 + G30bis, Q16, Q24), 1 réfuté (E30), 3 parqués motivés (docs/gate-manuel-constats.md). Arbitrages A1-A6 dans bloc4.md.

## Derniers commits
(post-campagne) dd04a01 + 49e0670 : loupes orphelines au saut de repère (bug DALIA ONE), leçon n°138.
vague10-theme : 686eb59 (bloc 5), 42a8b48 (bloc 4 clos), 652b142, bf805f0, a5ad386, 0737cc0, d91f755, cfc0493, 7fb975b, 3c71461 … 077cb97 (20 commits de campagne). main intact 799d752. git status propre, aucun worktree.

## Prochain pas
À Reda : jouer les 14 MAIN du pupitre + le ressenti des correctifs (scripts « pour Reda » de chaque bloc), trancher les arbitrages listés dans sortie-testeurs.md § 3 d, puis décider tag / merge / déploiement. Rien n'est fait sans son feu vert.

## Journal
- 2026-09-01 22:50 — vérifications faites (context7, chrome-devtools, superpowers 6.3.0), dossier créé.
- 2026-09-01 23:05 — instrument prêt : champ `joue` greffé au pupitre (bandeau, filtre « à ta main », § rapport), runner bancs/parcours.mjs + verseur bancs/pupitre-joue.mjs, serveur des bancs sur 5174 (5173 = Reda, refusé par le runner). Workflow bloc 0 lancé (8 onglets + constats n°28/29, étage de rejeu des KO).
- 2026-09-01 23:20 — bloc 1 préparé en parallèle : banc `npm run banc:origines` écrit et joué sur l'arbre NU → ROUGE (8 origines → 2, ox −6e-7 → −1e9+6e-7 : la perte de Reda reproduite). Correctif préparé dans un worktree (bloc1-encre-fine, serveur 5175) pour ne pas recharger l'app sous les agents du bloc 0.
- 2026-09-02 00:00 — bloc 0 joué : 73/73 (workflow 13 agents, 4 rejeux), M1-M3 en Chrome réel (60 fps, rejeu 50 ms d'écart max), bloc0.md écrit. Bloc 1 : 4 passes de garde, banc origines + rafale verts.
- 2026-09-02 00:11 — blocs 0 et 1 COMMITTÉS (077cb97, cb929ec) ; pupitre republié en place (artifact b04e3d0a) ; worktree bloc 1 retiré ; bloc 2 lancé (3 implémenteurs Opus en parallèle sur fichiers disjoints).
- 2026-09-02 01:00 — bloc 2 : D111, V9, B54 committés après deux gardes chacun (réserves appliquées : prédicat partagé src/champs.ts, Échap du panneau Texte, depthMask forcé, plafond gardé à 12 Mpx = question pour Reda). banc:echap neuf. N29a lancé.
- 2026-09-02 02:45 — N30 committé (eb3507f) après deux gardes ; N32 lancé. Question ouverte (2e garde N30) : pointe posée dans la boîte sans mouvement, ⏎ est refusé avec toast mais Échap désélectionne en silence — à rendre cohérent (désarmer, garder la sélection) dans la tranche N28.
- 2026-09-02 04:16 — N32 committé (d664bf5) ; N28 livré (jaune sous la boîte, cadre orienté englobant, marqueur « Cadre », Échap posé désarme) + mémo de coût après garde ; parcours N29 réparé (dette d'instrument créée par N32) ; brouillon sortie-testeurs.md écrit.
- 2026-09-02 04:35 — bloc 2 CLOS (3c71461) : rejeu complet 73/73, 0 KO, pupitre republié ; bloc 3 lancé en worktree ; 11A-1 lancé.
- 2026-09-02 05:56 — 11A-1 (7fb975b) et A3 (cfc0493) soldées avec chiffres ; bloc 3 committé en worktree (bb29cde) après deux gardes ; workflow corpus lancé (wf_e8bfedbc-909).
- 2026-09-02 08:10 — bloc 4 : correcteur main.ts (5 KO) committé 0737cc0 après deux gardes (5 réserves appliquées) ; cherry-picks nav a5ad386 et rowdrag bf805f0 ; G30bis trouvé par la garde et committé 652b142 ; rejeu final E/G/O/Q = 130 OK · 3 parqués · 5 MAIN (E28 en Chrome réel OK, G32 et Q24 = dettes d'instrument reroutées) ; bloc 5 rédigé.
- 2026-09-02 08:25 — bloc 4 clos (42a8b48) et bloc 5 livré (686eb59) ; pupitre 73/73 rejoué sur l'arbre final et republié ; campagne CLOSE, main intact.
- 2026-09-02 11:45 — post-campagne : bug « repères / fond DALIA ONE » corrigé (49e0670, dd04a01), docs de reprise mises à jour avant le /clear de Reda.
