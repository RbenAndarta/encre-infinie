# D3′a — tuiles de calque des traits doux : EN ATTENTE (garde BLOQUANTE, 01/10 ~14:30)

Patch : `d3a-tuiles-calque.patch` (sha256 ade0aca0…a694, `git diff --full-index b535093`, s'applique en `--3way` sur
580c735). Implémenteur : worktree `.claude/worktrees/agent-a76a6d3bd48773c87` (agent impl-d3). Plan de découpe dans le
patch : `docs/moteur-brosses/d3-decoupe.md` (D3′a → D3′d).

Ce que le patch fait : traits doux posés cuits dans des tuiles 512² au palier courant ; un quad par bande à la frame ;
50 grands doux : p95 ~21 ms → ~8 ms. Banc `banc:tuiles-doux` 32/0, 7 contre-preuves.

## Verdict de la garde (garde-d1) : BLOQUANT (1)
1. **Boucle de cuisson au repos (n°33)** — `tuiles.ts:1008-1031` (evincer) × `:596-637` (choisir, anneau 616-617) ×
   `:642-702` (commencer, sans plafond) : dès que vue + anneau demandent plus de MAX_TUILES (64), une tuile d'anneau
   cuite n'est jamais montrée → évincée aussitôt → redemandée → recuite… Mesuré : ×1 converge ; ×1,4 : 430 cuissons
   en 431 frames ; ×1,01 : ~55/s sans fin, 72 textures > 64. Chauffe permanente sur l'Air. MAX_TUILES n'est pas une
   borne (tuiles montrées jamais évincées, croît avec calques × 120). Corrections possibles : ne pas cuire l'anneau
   au-delà du plafond, ou marquer « évincée » jusqu'au prochain changement de grille ; évincer d'abord les INVALIDES ;
   vrai plafond (au plafond, plus de création : le sas reste exact). Bancs : (K) à ×1,4 et ×1,01, 2 calques.
2. **Condition** : le correctif `depthMask` de D1 (en chemin direct, un trait doux fait disparaître TOUTE l'encre
   opaque plus ancienne — confirmé sur 580c735) doit passer AVANT ou AVEC D3′a (sinon l'encre clignote à chaque
   bascule direct ↔ composite). Correctif en cours par impl-d3 : `…/scratchpad/d3/depthmask.patch`.

## Non bloquant (à nommer)
- Plancher du composite (+≈3 ms/frame) payé dès UNE tuile montrée : n'ouvrir les tuiles que si les évaluations des
  doux visibles dépassent l'équivalent du composite.
- Tolérance « ≤ 1/255 de moyenne » trop lâche seule (pires 40-88/255) : au palier exact ≤ 2/255 au max hors bande
  d'antialiasing ; entre paliers p99 et max imprimés + gate de Reda ; oracle de D1 gardé avec `?tuilesCalque=0`.
- Mémoire : 72 tuiles mesurées sur un calque, jusqu'à 120 par calque éligible + cible MSAA ~8,7 Mo.

## Pour reprendre
Relancer impl-d3 (ou un agent neuf avec ce patch) sur le point 1 + les compléments de banc, APRÈS le commit du
correctif depthMask ; puis contre-vérification par garde-d1. Questions de goût : `docs/atelier/dossier-reda.md` § D3′a.
