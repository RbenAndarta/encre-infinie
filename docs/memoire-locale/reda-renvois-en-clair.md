---
name: reda-renvois-en-clair
description: "Reda ne veut jamais un renvoi nu (« fais le geste C.11 », « voir § 2.8.5 ») dans un pupitre ou un dossier : écrire la consigne en clair, la référence entre parenthèses"
metadata:
  type: feedback
---

Dans tout texte que Reda lit pour agir (pupitre, dossier de gate, étapes), ne jamais écrire « Fais le
geste C.11 » ou « voir C.6 » seul. Écrire ce qu'il doit faire en langage courant, et mettre le numéro
entre parenthèses : « Tiens ⇧ avant de poser et trace (geste C.11) ».

Deuxième retour du même jour (« soit plus explicite je ne comprends rien soit plus détaillé ») : même
en clair, une consigne d'une ligne ne suffit pas. Chaque carte doit être AUTONOME : un paragraphe qui
explique les mots (cristalliser, popover, badge, pont, rebasage…) et le problème, des étapes complètes
avec l'endroit exact dans l'interface et le résultat attendu, les lignes à coller, et « si tu choisis X,
voici ce qui change » pour chaque option. Fait en 846caa0 sur les 42 arbitrages.

**Why:** il lit sur un onglet et ne veut pas naviguer vers un autre pour comprendre la consigne
(demande explicite du 06/09 sur l'onglet Trancher du pupitre).
**How to apply:** avant de publier un pupitre/dossier, grep `Fais (le geste|d'abord) [A-D]\.\d` et
`Geste [A-D]\.\d :` ; chaque occurrence se réécrit en clair. Voir [[encre-pupitre-gate-ia]].
