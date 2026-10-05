---
name: reda-regle-ux-simple
description: "Règle UX de Reda — toute fonctionnalité doit s'ouvrir, se fermer et se traverser SIMPLEMENT ; jamais d'état sans indicateur ni porte de sortie"
metadata: 
  node_type: memory
  type: feedback
  originSessionId: 1b681d45-04a9-4c09-a120-fbdacceb28f1
---

Règle posée par Reda (2026-07-18, après le piège du Solo sans indicateur
et le popover de fusion sans sortie) : « à chaque fois que tu ajoutes une
fonctionnalité il faut la penser simple pour qu'un utilisateur puisse
fermer, ouvrir, naviguer simplement ».

**Why:** deux fois dans la même session, une fonctionnalité correcte au
moteur a été vécue comme un bug parce qu'un ÉTAT (Solo actif) n'avait
aucun indicateur visible ni sortie évidente, et qu'un popover n'avait
pas de chemin de fermeture naturel.

**How to apply:** pour chaque nouvel élément d'UI, vérifier AVANT de
livrer : (1) tout état modal/persistant a un indicateur visible et un
clic de sortie ; (2) tout popover/menu se ferme par re-clic sur son
déclencheur, Échap, et clic ailleurs ; (3) toute action qui rendrait le
travail invisible (dessiner sur calque masqué…) est soit auto-corrigée
soit refusée avec un toast explicite — jamais silencieuse. Tester ces
trois points dans le script de validation de chaque tranche.

Lié : [[reda-boucle-ressenti]], [[encre-cap-v1-procreate]].
