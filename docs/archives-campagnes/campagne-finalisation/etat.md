# État de la campagne de finalisation — tenu à jour à chaque tour

Démarrage : 2026-09-01 (soir), branche `vague10-theme` à bf99a30, `main` intact à 799d752.
Goal actif : blocs 0 → 5 (voir docs/prompts-reprise.md § CAMPAGNE FINALISATION), borne 24 h / 300 tours.

## Bloc en cours
Bloc 0 — consolidation (republication du pupitre, commit) ; bloc 1 prêt à committer (4 gardes).

## Lignes jouées
73/73, 0 sans preuve (52 OK · 3 KO · 18 MAIN)

## KO ouverts / fermés
Ouverts : J9(B54), V9, D111, N28, N29a, N30, N32 (7) ; encre fine = corrigé (commit à venir). Fermés : D31 (réfuté), M1-M3 (Chrome réel OK).

## Derniers commits
bf99a30 (campagne sans intervention).

## Prochain pas
Republier le pupitre, committer bloc 0 puis bloc 1 ; bloc 2 = 7 KO par implémenteurs Opus (un écrivain main.ts).

## Journal
- 2026-09-01 22:50 — vérifications faites (context7, chrome-devtools, superpowers 6.3.0), dossier créé.
- 2026-09-01 23:05 — instrument prêt : champ `joue` greffé au pupitre (bandeau, filtre « à ta main », § rapport), runner bancs/parcours.mjs + verseur bancs/pupitre-joue.mjs, serveur des bancs sur 5174 (5173 = Reda, refusé par le runner). Workflow bloc 0 lancé (8 onglets + constats n°28/29, étage de rejeu des KO).
- 2026-09-01 23:20 — bloc 1 préparé en parallèle : banc `npm run banc:origines` écrit et joué sur l'arbre NU → ROUGE (8 origines → 2, ox −6e-7 → −1e9+6e-7 : la perte de Reda reproduite). Correctif préparé dans un worktree (bloc1-encre-fine, serveur 5175) pour ne pas recharger l'app sous les agents du bloc 0.
- 2026-09-02 00:00 — bloc 0 joué : 73/73 (workflow 13 agents, 4 rejeux), M1-M3 en Chrome réel (60 fps, rejeu 50 ms d'écart max), bloc0.md écrit. Bloc 1 : 4 passes de garde, banc origines + rafale verts.
