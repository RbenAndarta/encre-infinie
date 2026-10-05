---
name: reda-agents-2-3-max
description: "Reda (30/09 14:15) — 3 à 4 agents en parallèle : le frein n'est pas la limite d'usage mais le MacBook Air 8 Go (6 agents = charge 30, pics 270, bancs 3-5× plus lents et chronos bruités) ; compaction à 900 000 tokens"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 44e66c8c-2d68-4ab7-97f9-6e426db873dd
  modified: 2026-09-30T12:15:57.608Z
---

**3 à 4 agents en parallèle** (Reda, 30/09 14:15 : « ok passe à 3-4 agents et continue »). Historique du même jour :
2-3 accepté à 12:05, puis 5-6 + compaction 900 000 à 12:10, puis 3-4 à 14:15 après constat.

**Why:** avec 6 implémenteurs qui lancent chacun leurs Chrome de banc, l'Air 8 Go sature (charge ~30, pics 270-500
dus à `secd`, 18 Chrome simultanés) : bancs 3-5× plus lents, chronos inexploitables, rejeux — aucun commit en 3 h.
La limite d'usage de l'API se gère à part (Reda change de compte, je reprends chaque agent par SendMessage).
`autoCompactWindow` reste à 900 000.

**How to apply:** ne lancer une nouvelle tranche que si moins de 4 agents tournent (gardes comprises si elles jouent
des bancs) ; ne jamais couper un agent en plein travail pour respecter le plafond ; noter la charge (`uptime`) dans les
mesures de temps. Voir [[reda-mandat-autonome-30-09]], [[reda-economie-tokens-passation]].
