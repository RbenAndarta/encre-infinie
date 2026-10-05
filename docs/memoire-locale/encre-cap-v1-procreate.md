---
name: encre-cap-v1-procreate
description: Cap V1 fixé par Reda (2026-07-18) — parité Procreate outils + UI/UX + présentation ; dézoom profond multi-calques mis de côté pour V2
metadata: 
  node_type: memory
  type: project
  originSessionId: 1b681d45-04a9-4c09-a120-fbdacceb28f1
---

Cap V1 fixé par Reda le 2026-07-18 (après validation vague 3 tranche A) :
« je veux vraiment qu'on implémente les mêmes outils que Procreate avec
la même gestion UI/UX, les mêmes présentations, fonctionnalités ».

**Conséquence** : l'habillage/les interactions Procreate n'attendent plus
la vague 10 — chaque tranche livre l'outil AVEC sa présentation Procreate
(panneau calques à vignettes + badges de mode, sidebar Taille/Opacité +
Undo/Redo, disposition et gestes). Sources : docs/procreate-handbook/
(12 sections) + docs/recherche-procreate.md + docs/plan-vagues.md.

**Backlog V2 explicitement accepté par Reda** : ressenti du dézoom
profond multi-calques (coût composite, non perçu sur planche peu dense) ;
récupération du trait perdu (sauvegarde LevelDB au scratchpad session
2026-07-18).

Lié : [[encre-vague3-tranche-a]], [[reda-boucle-ressenti]].

**Réaffirmé le 05/10/2026** (bloc 7, UI page par page) : « je veux vraiment que ça ressemble à Procreate ».

**Règle.** Procreate par défaut, en APPARENCE comme en COMPORTEMENT. On ne s'écarte que si c'est impossible sur le web, ou sur décision explicite de Reda.

**Pourquoi.** Il veut d'abord une UI qui lui donne envie de continuer : l'UI passe AVANT le chantier de la coupe exacte.

**Ce que ça implique concrètement :**
- zéro prose dans les panneaux ;
- des panneaux compacts sous leur icône, qui tiennent dans l'écran ;
- des onglets à icônes ;
- des contrôles homogènes (interrupteur, capsule de valeur) ;
- tout en français, sans jargon.

**Comment l'appliquer.** L'audit sur ses 27 captures du 03/10 est dans `docs/ui-procreate/5-audit-captures-reda-05-10.md` (écarts T1-T5, ordre des tranches). Les références Procreate sont dans `docs/procreate-handbook/photos/` (509 captures).
