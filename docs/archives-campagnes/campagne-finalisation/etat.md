# État de la campagne de finalisation — tenu à jour à chaque tour

Démarrage : 2026-09-01 (soir), branche `vague10-theme` à bf99a30, `main` intact à 799d752.
Goal actif : blocs 0 → 5 (voir docs/prompts-reprise.md § CAMPAGNE FINALISATION), borne 24 h / 300 tours.

## Bloc en cours
Bloc 3 — deux barres de sélection (implémenteur Opus, worktree scratchpad/wt-bloc3, serveur 5176) ; en parallèle dette 11A-1 (persist.ts). Progression ≈ 68 %.

## Lignes jouées
73/73, 0 sans preuve (52 OK · 3 KO · 18 MAIN)

## KO ouverts / fermés
Aucun KO ouvert du pupitre (73/73, 0 KO au rejeu complet). Constats 28-32 + n°33 corrigés.

## Derniers commits
3c71461 (bloc 2 clos), 6da69d9 (N28), d664bf5 (N32), eb3507f (N30), f191b52 (N29+33), 1e59910 (B54), 0d558ba (V9), 2ffbcab (D111), cb929ec (bloc 1), 077cb97 (bloc 0). main intact 799d752.

## Prochain pas
Bloc 3 : garde ×2 → cherry-pick → commit ; 11A-1 : garde → commit ; puis A3 ; puis workflow corpus E/G/O/Q (bloc 4) sur l'arbre final ; bloc 5.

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
