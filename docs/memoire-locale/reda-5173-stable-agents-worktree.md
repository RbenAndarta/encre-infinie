---
name: reda-5173-stable-agents-worktree
description: "Reda teste sur 5173 (code en direct) — un agent ou Codex qui modifie l'arbre principal lui casse l'interface ; agents en worktree séparé, build figé du committé servi sur 4180 pour ses tests (05/10)"
metadata:
  node_type: memory
  type: feedback
  originSessionId: aa7b96ca-5cae-4319-af6f-fb22034c46fe
  modified: 2026-10-05T15:08:18.855Z
---

**La règle.** Les agents et Codex ne modifient JAMAIS l'arbre principal pendant que Reda peut regarder 5173. Ils travaillent dans un **worktree séparé**, sur une branche de travail, et on ramène le diff au commit. Pour faire juger une tranche à Reda, on sert un **build figé du code committé**. La recette :
- `git worktree add --detach <scratchpad>/wt-reda <sha>` ;
- un lien symbolique vers `node_modules` ;
- `vite build --outDir <scratchpad>/build-reda` ;
- `nohup python3 -m http.server 4180 --directory …` ;
- on donne à Reda http://localhost:4180.

Le 05/10, ce build était au commit ac27d17.

**Pourquoi.** Le 05/10, Reda : « je ne peux voir l'interface car codex bosse dessus… je ne vois aucun changement ». Vite HMR sur 5173 servait le chantier en cours de Codex (T2, panneaux). Son interface disparaissait, puis revenait sans les nouveautés.

**Comment l'appliquer :**
- Prévenir Reda que 4180 est une AUTRE origine : son IndexedDB est vide, donc une toile vierge. Son document reste sur 5173.
- Dire OÙ se voit chaque changement. Exemple : UI-2 ne se voit qu'en ouvrant le Studio, en touchant la brosse active.
- Rebâtir 4180 après chaque commit qu'il doit juger.

Lié : [[reda-codex-pilotage]], [[reda-canevas-instrument-debug]].
