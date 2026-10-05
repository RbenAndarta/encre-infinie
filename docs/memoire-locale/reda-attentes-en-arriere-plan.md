---
name: reda-attentes-en-arriere-plan
description: "Reda ne veut plus faire ctrl+B — toute attente ou commande longue se lance en arrière-plan d'office (run_in_background), et on n'attend jamais un agent par une boucle"
metadata: 
  node_type: memory
  type: feedback
  originSessionId: 79083ce3-36a9-4dbc-9001-a65a32f3e7ea
  modified: 2026-09-04T18:37:58.891Z
---

Toute commande Bash qui peut dépasser ~30 s (banc, build, boucle d'attente sur un
fichier, serveur) se lance avec `run_in_background: true` — jamais au premier plan.
Et on n'attend JAMAIS un sous-agent par une boucle `sleep` : sa fin réveille la
session toute seule ; la boucle est redondante et bloque Reda.

**Why:** le 04/09/2026, pendant le run autonome du tas 2, Reda a dû mettre en fond
à la main (ctrl+B) une dizaine de boucles d'attente lancées au premier plan, puis a
demandé : « comment faire en sorte que ça tourne toujours en arrière-plan sans que je
le fasse ? »

**How to apply:** avant chaque Bash, se demander « peut-il durer plus de 30 s ? » →
si oui, `run_in_background: true` et reprendre à la notification. Pour un agent
dispatché, ne rien lancer : attendre la notification de fin, faire autre chose
d'indépendant entre-temps. Voir aussi [[encre-chantier-ia-api-mcp]].
