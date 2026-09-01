# État de la campagne de finalisation — tenu à jour à chaque tour

Démarrage : 2026-09-01 (soir), branche `vague10-theme` à bf99a30, `main` intact à 799d752.
Goal actif : blocs 0 → 5 (voir docs/prompts-reprise.md § CAMPAGNE FINALISATION), borne 24 h / 300 tours.

## Bloc en cours
Bloc 2 — 3/7 KO committés (D111 2ffbcab, V9 0d558ba, B54/J9 1e59910) ; N29a en cours (Opus) ; restent N30, N32, N28 (main.ts, un écrivain à la fois). Progression globale ≈ 45 %.

## Lignes jouées
73/73, 0 sans preuve (52 OK · 3 KO · 18 MAIN)

## KO ouverts / fermés
Ouverts : N29a (en cours), N30, N32, N28. Fermés : D111, V9, J9/B54, encre fine, D31 (réfuté), M1-M3.

## Derniers commits
908ab98 (leçons), 1e59910 (B54), 0d558ba (V9), 2ffbcab (D111), cb929ec (bloc 1), 077cb97 (bloc 0). main intact 799d752.

## Prochain pas
N29a → garde ×2 → commit ; puis N30+N32 (touches/popovers) puis N28 (nœud jaune) ; puis bloc 3 (n°31 deux barres) ; reverser les JSON dans le pupitre et republier à la fin du bloc 2.

## Journal
- 2026-09-01 22:50 — vérifications faites (context7, chrome-devtools, superpowers 6.3.0), dossier créé.
- 2026-09-01 23:05 — instrument prêt : champ `joue` greffé au pupitre (bandeau, filtre « à ta main », § rapport), runner bancs/parcours.mjs + verseur bancs/pupitre-joue.mjs, serveur des bancs sur 5174 (5173 = Reda, refusé par le runner). Workflow bloc 0 lancé (8 onglets + constats n°28/29, étage de rejeu des KO).
- 2026-09-01 23:20 — bloc 1 préparé en parallèle : banc `npm run banc:origines` écrit et joué sur l'arbre NU → ROUGE (8 origines → 2, ox −6e-7 → −1e9+6e-7 : la perte de Reda reproduite). Correctif préparé dans un worktree (bloc1-encre-fine, serveur 5175) pour ne pas recharger l'app sous les agents du bloc 0.
- 2026-09-02 00:00 — bloc 0 joué : 73/73 (workflow 13 agents, 4 rejeux), M1-M3 en Chrome réel (60 fps, rejeu 50 ms d'écart max), bloc0.md écrit. Bloc 1 : 4 passes de garde, banc origines + rafale verts.
- 2026-09-02 00:11 — blocs 0 et 1 COMMITTÉS (077cb97, cb929ec) ; pupitre republié en place (artifact b04e3d0a) ; worktree bloc 1 retiré ; bloc 2 lancé (3 implémenteurs Opus en parallèle sur fichiers disjoints).
- 2026-09-02 01:00 — bloc 2 : D111, V9, B54 committés après deux gardes chacun (réserves appliquées : prédicat partagé src/champs.ts, Échap du panneau Texte, depthMask forcé, plafond gardé à 12 Mpx = question pour Reda). banc:echap neuf. N29a lancé.
