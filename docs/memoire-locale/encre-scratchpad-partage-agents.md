---
name: encre-scratchpad-partage-agents
description: "Le scratchpad de session est PARTAGÉ entre sous-agents frères — noms génériques écrasés et `pkill -f` qui tue le Vite d'un frère (incident T4/A81, 02/10) ; imposer un préfixe par agent et le kill par PID dans chaque brief"
metadata:
  node_type: memory
  type: feedback
  originSessionId: d39e9e2b-449b-4a64-9244-7408aca485a7
  modified: 2026-10-02T03:08:51.313Z
---

Le 02/10 (~04:20), l'implémenteur de ColorDrop T4 et celui d'A81 ont tous deux écrit `scratchpad/vite-patch.config.mjs`,
`scratchpad/vite-temoin.config.mjs` et `scratchpad/temoin/` ; T4 a lancé des `pkill -f` sur ces noms et a pu tuer le
Vite d'A81. Ses bancs avec témoin ont dû être rejoués.

**Why:** les sous-agents d'une même session reçoivent le MÊME scratchpad ; rien ne les isole hors des worktrees.

**How to apply:** dans CHAQUE brief d'implémenteur, écrire : « tout ce que tu crées dans le scratchpad va sous
`scratchpad/<nom-de-tranche>/` ; ne tue un processus que par PID, jamais `pkill -f` ». Mes propres configs Vite de
banc sont déjà préfixées (`vite-<tranche>-patch.config.mjs`). Voir aussi [[encre-jamais-pkill-mcp]].
