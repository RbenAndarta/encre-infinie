---
name: encre-sous-agents-bancs-premier-plan
description: Les sous-agents (implementeur-canvas…) PERDENT les notifications de fin de leurs commandes en arrière-plan et s'endorment des heures (29/09 : 2 h puis 4 h perdues) — leur imposer les bancs AU PREMIER PLAN avec timeout 600000
metadata:
  type: feedback
---

Constaté deux fois le 28-29/09 : un `implementeur-canvas` lance un banc en `run_in_background`, se met en veille
« j'attends la notification de fin », et la notification n'arrive jamais → 2 h puis 4 h perdues, Reda : « bon on en
est où ? ».

**Why:** la règle « commandes > 30 s en arrière-plan » (Reda, 04/09) sert à ne pas bloquer SON terminal ; un
sous-agent tourne déjà en fond, donc un banc au premier plan chez lui ne bloque personne — et la notification perdue
ne peut plus le figer.

**How to apply:** dans chaque brief d'implémenteur/garde : « lance tes bancs AU PREMIER PLAN avec `timeout: 600000` ;
si tu dois quand même utiliser l'arrière-plan, relis toi-même le fichier de sortie, n'attends jamais une notification ».
Côté orchestrateur : si un agent est « idle en attente » depuis > 15 min, vérifier `pgrep -fl "node bancs"` et le
relancer. L'orchestrateur, lui, garde l'arrière-plan pour SES commandes longues (règle de Reda).
Voir [[reda-attentes-en-arriere-plan]].
