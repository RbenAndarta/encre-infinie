---
name: reda-chrome-jamais-premier-plan
description: "Reda (30/09 20:30) — aucune fenêtre Chrome de banc ne doit passer au premier plan : headless obligatoire pour tous les agents, il travaille à côté pendant le run"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 44e66c8c-2d68-4ab7-97f9-6e426db873dd
  modified: 2026-09-30T18:28:50.534Z
---

**Aucun Chrome visible lancé par un agent** (Reda, 30/09 ~20:30 : « laisse la fenêtre chrome abaissée et continue de
bosser dessus, la réafficher m'empêche de travailler à côté »). Headless OBLIGATOIRE pour tous les bancs, sondes et
gardes : jamais `ENCRE_HEADED=1`, jamais `headless: false` dans un script d'agent.

**Why:** sur macOS, chaque Chrome lancé par Playwright en mode fenêtré s'active et vole le focus ; avec 4 agents qui
lancent des bancs, Reda ne peut plus rien faire sur son Mac.

**How to apply:** l'écrire dans CHAQUE brief d'implémenteur et de garde ; une mesure de cadence GPU qui exige un
Chrome fenêtré (headless = rendu logiciel, rAF 30 Hz) n'est PAS lancée d'office : la noter comme « à jouer » et la
proposer à Reda à un moment où il ne travaille pas. Remplace l'ancienne consigne « poste VISIBLE » de
[[reda-atelier-attentes-peintre]] : le poste de l'atelier ne s'affiche que si Reda le demande. Ne jamais toucher à
son propre Chrome (`--no-startup-window`). Voir [[reda-agents-2-3-max]].
