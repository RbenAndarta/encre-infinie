---
name: reda-push-chaque-commit
description: "Reda (29/09) : pousser sur GitHub à CHAQUE commit — la sauvegarde manuelle s'était arrêtée le 02/08 (306 commits seulement sur le Mac) ; hook post-commit installé, journal .git/push-auto.log"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 44e66c8c-2d68-4ab7-97f9-6e426db873dd
  modified: 2026-09-29T21:53:03.888Z
---

Reda, 29/09 23:50 : « pourquoi cela s'est arrêté ? si je perds mon travail je n'ai pas de repo GitHub qui suit,
pousse sur git à chaque commit ». La poussée du 02/08 ([[encre-github-sauvegarde]]) était une opération
manuelle unique ; aucune session ne l'avait refaite → `vague10-theme` avait 306 commits d'avance (deux mois).

**Why:** le Mac est le seul exemplaire du travail entre deux poussées ; Reda veut une sauvegarde qui SUIT.

**How to apply:**
- Hook `.git/hooks/post-commit` (non versionné) : `git push -q -u origin <branche>` en arrière-plan après chaque
  commit, jamais `--force`, ignore HEAD détachée et branches `worktree-*`. Journal : `.git/push-auto.log`
  (lignes OK / ÉCHEC).
- Après chaque commit important (et en fin de séance), lire la dernière ligne de `.git/push-auto.log` ; un
  ÉCHEC se signale à Reda et se corrige (jamais en forçant sans son accord).
- Avant une poussée, vérifier qu'aucun fichier tiers ne part (`.atelier/` est ignoré ; l'IPA d'Endless Paper
  avait été purgée de l'historique en août).
- Si le hook a disparu (clone neuf), le réinstaller.
