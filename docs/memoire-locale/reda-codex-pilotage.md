---
name: reda-codex-pilotage
description: "Piloter la session Codex de Reda depuis Claude — `codex queue` dans sa session vivante, réponses lues dans le rollout ; Claude lead suprême, Codex utilisé jusqu'à sa limite (04-05/10)"
metadata:
  node_type: memory
  type: reference
  originSessionId: aa7b96ca-5cae-4319-af6f-fb22034c46fe
  modified: 2026-10-04T23:01:57.786Z
---

**Comment piloter Codex.** Reda fait tourner Codex (TUI, GPT) dans un terminal, branché sur le démon `codex app-server`.
- **Envoyer un message.** `codex queue --thread <UUID> --message "$(cat fichier.md)"` le dépose dans SA session vivante. Le message apparaît dans son terminal et lance un tour aussitôt, ou en file si un tour est déjà en cours.
- **Pas d'images.** `codex queue` refuse `-i` : il faut copier les captures dans un dossier et donner leurs chemins, Codex les ouvre lui-même.
- **Trouver la session.** Les sessions sont dans `~/.codex/sessions/AAAA/MM/JJ/rollout-*.jsonl`. La session de la revue du 03/10 est `01a1017b-c195-78e2-bf9a-c6c092f16ddb`.
- **Lire les réponses.** Le rollout donne `event_msg/task_complete` (avec `last_agent_message`), les erreurs, et le taux d'usage dans `token_count.rate_limits.primary.used_percent` (fenêtre de 5 h). Les scripts de suivi `attendre.sh` et `suivre.py` sont dans le scratchpad de la session du 04/10 : en arrière-plan, ils journalisent toutes les 2 minutes et s'arrêtent sur fin de tour, erreur ou limite.
- **Ses droits.** Codex tourne en `danger-full-access`, sans approbation. Chaque message doit donc dire : pas de commit, src/ seulement si on l'autorise, Chrome sans fenêtre et profil séparé, 2 sous-agents au plus.

**La règle de Reda (04/10).** « On utilise Codex jusqu'à sa limite » ; « tu as le lead, tu es son lead suprême ». Les rôles :
- Codex fait le gros : repro, diagnostic, premier jet ;
- Claude cadre la conception, relit, fait passer la garde bloquante, committe et donne le geste à Reda.

**Pourquoi.** Son premier jet de correctif (A84) a été refusé 3 fois par la garde ([[encre-lecons-avant-chantier]]). Ne jamais committer un jet de Codex sans la garde.

**À appliquer.** Suivre son diff et son usage en continu : il a atteint sa limite le 04/10 à 23:10, en plein milieu des bancs. Garder un instantané du diff. Ne jamais lui envoyer un message pendant qu'il est à la limite : le tour échouerait aussitôt. La passation de la tranche 2 est dans `encre-sauvegarde-2026-08-02/codex analyste/11-BIS-CORRECTIF-LIVRE-ET-TRANCHE-2.md` (le `11-CORRECTIF-LASSO.md` est le compte rendu de SA version 1, remplacée).
