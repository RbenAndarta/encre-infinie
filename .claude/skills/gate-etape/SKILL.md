---
name: gate-etape
description: Routine de fin d'étape du projet canvas infini — vérifications, serveur lancé, demande de test manuel à Reda, attente du feu vert ressenti avant de committer et de passer à l'étape suivante. Utiliser dès qu'une étape (1 à 6 du CLAUDE.md) semble terminée.
---

# Gate de fin d'étape

Le juge de paix de ce projet n'est pas la CI : c'est la main de Reda. Une
étape n'est terminée que quand il a dessiné/zoomé lui-même et dit « c'est bon ».

## Procédure

1. **Auto-vérification technique** (rapide, sans s'éterniser) :
   - `npm run build` passe (typecheck strict inclus).
   - Lancer l'agent `hot-path-guard` sur le diff de l'étape.
   - Ouvrir soi-même la page si les outils navigateur sont disponibles :
     vérifier qu'un trait apparaît, pas d'erreur console.
2. **Serveur prêt** : s'assurer que `npm run dev` tourne (en tâche de fond)
   et donner l'URL exacte à Reda (http://localhost:5173).
3. **Script de test ressenti** : donner à Reda 3 à 6 gestes concrets à faire,
   adaptés à l'étape (ex. étape 1 : « enchaîne 50 traits rapides », « gribouille
   vite en zigzag », « teste la Wacom avec pression, overlay debug touche d »).
   Lui rappeler ce qui doit se sentir : trait sous la pointe, zéro accroc.
4. **STOP — attendre le verdict.** Ne JAMAIS commencer l'étape suivante sans
   le feu vert explicite. Si Reda signale un accroc, corriger et re-tester :
   la boucle reste sur cette étape.
5. **Après feu vert** : committer (message français, tranche courte), mettre à
   jour la ligne « EN COURS » de l'ordre de construction dans CLAUDE.md, puis
   annoncer l'étape suivante.

## Protocole « 8 zooms » (obligatoire pour tout changement moteur/rendu)

Reproduire le geste de Reda en frames pilotées (`ticker.update`) : dessiner
→ zoomer ×8 → dessiner → … sur 8 niveaux (zoom cumulé ~×10^7), en alternant
TOUTES les brosses en place + gomme (+ lasso/QuickShape si concernés), puis
remontée complète jusqu'à la vue globale. Vérifier à chaque palier : bords
lisses (LOD), ordre d'empilement stable (rien ne « bouge »), cohérence des
couleurs entre modes de rendu, console propre. Adapter la liste d'outils
testés à chaque nouvel outil ajouté.

**Test du point à cheval (demande de Reda, obligatoire)** : un trait opaque
épais (le « contour »), puis un point SURLIGNEUR à cheval — moitié sur le
contour, moitié sur le papier nu. Suivre la frontière sur toute l'échelle
(×1 → ×4096 au moins) : les deux moitiés doivent garder des couleurs
IDENTIQUES au bit près à tous les paliers (teinte claire sur papier, teinte
assombrie sur le contour), frontière nette et immobile. Référence validée
2026-07-19 : 153,179,230 / 101,142,224 constants de ×1 à ×4096.

Pièges de mesure (leçon n°44) : `extract.pixels` n'est fiable qu'en mode
COMPOSITE (≥ 2 calques — en direct, le papier lit 0,0,0 transparent) ;
sonder des points MONDE prouvés encrés au repos ; `ticker.stop()` + horloge
factice pour toute mesure en frames pilotées ; en cas de doute, capture
d'écran réelle avant de conclure à un bug de rendu.

## Interdits

- Déclarer une étape finie sur la seule foi de tests automatiques.
- Empiler des features de l'étape N+1 « tant qu'on y est » pendant l'attente.
