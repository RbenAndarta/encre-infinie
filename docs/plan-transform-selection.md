# Chantier « transformation de sélection » — plan d'exécution

Demande Reda (2026-07-20) : après une sélection au lasso, transformer à la
Procreate — rotation, échelle, retournement… (aujourd'hui : déplacement
seul). Vague « sélections/transform » de `docs/plan-vagues.md` tirée vers
l'avant. À ouvrir APRÈS le feu vert du gate 3C.

## Phase 0 — avant toute ligne de code (obligatoire)

- Relire `docs/lecons-erreurs.md` EN ENTIER (54 leçons) + les pièges méta.
- Relire `docs/procreate-handbook/` §Selections et §Transform (référence
  UI/UX : c'est le cap V1 — parité outils ET habillage).
- `docs/protocole-modif.md` : auto-checklist, garde bloquante, bancs.

## Périmètre V1 (parité Procreate utile, sans sur-construire)

- **Translation** : existe déjà (drag de la sélection).
- **Échelle** : 8 poignées sur la bbox de sélection (coins = uniforme par
  défaut, Maj = libre — ou l'inverse, calquer le handbook), depuis le coin
  opposé ; pincement à deux doigts plus tard (vague entrée pro).
- **Rotation** : poignée dédiée au-dessus de la bbox (convention
  Procreate), Maj = crans 15°.
- **Retourner H / V** : boutons dans la barre de sélection.
- **Réinitialiser** : annule les transformations du geste en cours.
- REPOUSSÉ (V2) : Distorsion (coins indépendants) et Déformation (warp
  maillé) — exigent une déformation par sommet incompatible avec la
  re-tessellation simple des points ; à concevoir à part.

## Architecture (dans l'ordre d'implémentation)

1. **État du geste d'un bloc en tête de module** (leçon n°11, 3 récidives :
   jamais d'état de geste éclaté). Étendre l'état actuel du déplacement en
   un état de TRANSFORMATION : matrice 2×3 courante (tx, ty, scale x/y,
   rotation, flips), pivot, poignée active.
2. **Pendant le geste : transform des meshes individuels** (mécanique de la
   leçon n°47, déjà en place pour la translation) : les traits sélectionnés
   sortent du champ (`beginSelectionDrag`), leur mesh suit la MATRICE
   complète (position + rotation + scale du mesh Pixi — pas de
   re-tessellation par frame, INTERDIT). Les bandes de gomme suivent sans
   mesh (leçon n°53) : trous éclipsés pendant le geste, transitoire déjà
   assumé et validé par Reda.
3. **À la levée : réécrire les POINTS** — appliquer la matrice aux
   Float32Array (points locaux + originX/Y), PUIS re-tesseller et re-rentrer
   au champ (`endSelectionDrag`). Décisions d'exactitude :
   - **Épaisseur** : une échelle uniforme s multiplie l'épaisseur → diviser
     `drawZoom` par s (le trait re-tesselle plus épais naturellement, LOD
     intact). Échelle NON uniforme : l'épaisseur suit √(sx·sy)
     (approximation honnête ; Procreate raster n'a pas ce dilemme).
     Traits `locked` (verrou épaisseur) : taille écran constante, ne pas
     toucher leur brush.size.
   - **Undo BIT-EXACT, pas d'inverse flottante** : l'op d'historique garde
     les ANCIENS buffers de points + originX/Y + drawZoom (les
     Float32Array sont partagés/immuables dans ce moteur — la
     transformation crée des buffers NEUFS, l'op référence les anciens).
     Undo = re-swap des buffers + re-tessellation. Jamais de « matrice
     inverse » rejouée : dérive flottante à chaque cycle undo/redo.
   - Nouvelle op : `{ type: 'transform', ids, before: {points, ox, oy,
     drawZoom}[], after: idem }` — redo = re-swap avant/après.
4. **Tuiles** : invalidation départ + arrivée en UNE passe au lâcher
   (patron du move, `selectionBBoxWorld` avant/après). RIEN pendant le
   geste (le pointermove ne touche jamais les tuiles).
5. **Persistance** : `markDirty` des traits transformés au lâcher
   (points changés = réécriture), `schedulePending` une fois.
6. **UI barre de sélection** : boutons Retourner H/V + Réinitialiser à
   côté de Copier/Couper/Supprimer ; poignées dessinées dans `selGfx`
   (même Graphics que le cadre bleu) ; hit-test des poignées AVANT le test
   « intérieur de la bbox = drag » dans le pointerdown lasso.

## Pièges connus à ne pas re-payer (issus du registre)

- Leçon n°47 : jamais de retrait/réinsertion au champ par pointermove —
  le fondu de naissance repartirait à chaque frame.
- Leçon n°53 : les bandes de gomme font partie de la sélection — la
  matrice s'applique à leurs points comme aux autres, ordre d'ids intact.
- Leçon n°54 : après re-tessellation au lâcher, le champ vient de recevoir
  des traits → la vignette attend le calme (déjà géré par `lastAddAt`).
- Leçon n°41 : toute mesure au banc attend la fin des fondus (tick(30)).
- Leçon n°46 : sondes re-dérivées du monde à chaque évaluation.
- QuickShape : le chemin de dessin ne doit voir AUCUN nouveau code — la
  transformation vit entièrement dans la branche lasso des handlers.
- Sélection multi-calques : la transformation s'applique au GROUPE
  (Primary + Secondary) — déjà le périmètre du lasso, rien à étendre.

## Gate de fin de chantier

Bancs : `?seed=100000` intact (aucune régression dessin/zoom), protocole
« 8 zooms », test du point à cheval, puis suite dédiée : rotation 45° d'une
sélection avec gomme (trous tournés AVEC l'encre), échelle ×4 puis undo
(bit-exact : re-sonder les pixels d'origine), flip H sur 2 calques,
transformation puis ⌘Z×3/⌘⇧Z×3 (aller-retour stable). Test manuel Reda
(gate-etape) : ressenti des poignées, rotation à main levée, crans Maj,
undo. Feu vert explicite avant de committer la clôture.
