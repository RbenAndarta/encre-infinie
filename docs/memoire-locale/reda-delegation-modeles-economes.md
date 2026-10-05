---
name: reda-delegation-modeles-economes
description: "Demande de Reda (01/09 soir, en pleine campagne) — Fable orchestre, mais les agents et sous-agents tournent sur des modèles moins chers (Opus, Sonnet) ; progression en pourcentage à chaque point d'étape"
metadata: 
  node_type: memory
  type: feedback
  originSessionId: 33230601-538c-4e77-8107-bb38475e2230
  modified: 2026-09-01T21:40:23.982Z
---

Le 2026-09-01 (vers 23:30, pendant la campagne de finalisation), Reda a envoyé
en cours de tour : « je veux que tu exprimes une progression en pourcentage, je
veux aussi que tu adaptes le goal pour que Fable redistribue à des agents et
sous-agents qui consomment moins de tokens que Fable 5.1 ».

**Why :** la réserve de tokens est variable ([[reda-economie-tokens-passation]])
et une campagne à 8-16 agents Fable en parallèle la brûle vite ; la décision
antérieure « Fable partout » ([[encre-campagne-finalisation]]) est renversée
pour les agents, pas pour l'orchestration.

**How to apply :**
- Fable = orchestrateur, arbitrages durs (encre fine, aperçu n°29, B54), gardes
  finales. Tout le reste : `model: 'opus'` pour les agents qui codent ou jugent
  (implementeur-canvas, rejeu de KO, garde hot-path-guard), `model: 'sonnet'`
  pour les tâches mécaniques (jouer un parcours déjà écrit, verser des JSON,
  extraire une fiche, lister).
- Dans un Workflow : passer `model` par agent ; dans Agent : `model: 'opus'`
  ou `'sonnet'`.
- Chaque bloc ÉTAT porte une ligne « progression ≈ N % » (pondération égale
  des six blocs, chaque bloc estimé sur ses conditions /goal).
