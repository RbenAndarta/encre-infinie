# ColorDrop T4 — le GESTE du pot de peinture : EN ATTENTE DE CONTRE-VÉRIFICATION (01/10, pause)

Patch complet : `colordrop-t4-geste.patch` (sha256 5c477928…f44b, `git diff --full-index 580c735` ; s'applique sur
833ca06, tsc vert, banc:colordrop 44/0 sur cette base). Delta depuis le patch relu par la garde :
`colordrop-t4-delta-garde.patch` (sha256 b16a2743…de77). Implémenteurs : impl-colordrop-t4 (contexte plein) puis
impl-colordrop-t4b (worktree `.claude/worktrees/agent-a56d744667898106b`). Garde : garde-colordrop (a le contexte).

## Ce que fait le geste
Appuyer sur la pastille `#btn-couleur`, glisser dans une zone fermée, relâcher : un aplat sous le contour (un pas
d'undo « Remplissage ») ; tap = palette ; goutte sur une ligne → recolore ; sur un aplat → recolore ou sous-zone ;
fuite → toast ; calcul dans un Worker ; 0 px de papier au bord à ×1, ×100, ×10⁴.

## 1re garde : BLOQUANT (corrigé dans le delta, à contre-vérifier)
Remplissages IMBRIQUÉS invisibles dès le 3ᵉ niveau (créneau d'ordre coupé en deux à chaque fois, sous la résolution
D24). Correction : pose à ≥ 0,6 unité (4 quanta) de `lo`/`hi`, et quand le créneau est trop étroit, OUVERTURE de la
place (tout `order` ≥ hi monte de 2, dans le même pas d'historique `batch[creneau, add]`), réécriture EN PLACE des
profondeurs cuites (`ChunkField.decalerOrdres` — écart volontaire au brief : pas de recuisson, sinon −49 % d'encre au
contour, mesuré). Refus annoncés : plancher A40 ≥ seuil, rejeu, ORDER_MAX. Plus : bandes à plancher écartées du lot,
`earcut ^3.0.2` déclaré, époque du document (`jetonDocument`) dans la signature, délai de 30 s du Worker.
Banc : patch reçu 14/15 KO ; corrigé 47 OK · 0 KO, 3 contre-preuves ; 10 niveaux imbriqués visibles, ⌘Z/⇧⌘Z ×19 au pixel.

## Points à faire juger par la garde
- `decalerOrdres` dans chunkfield.ts (zone minée) : boucle ? annulation conditionnelle de la recuisson.
- Coût de l'ouverture : 80-100 ms à froid sur 100 000 objets (JIT), puis 2-3 ms ; réécriture disque des décalés.
- Second bug préexistant signalé : `compresserOrdres` (main.ts ~1392), branche `gagne <= 0` qui remet `nextOrder` à
  l'ancienne valeur sans reconstruire → collision d'order au trait suivant (seulement `?compact=1` ou > 600 000).
- Dette T5 : un aplat entre le plancher p et l'order de la bande peut être mordu (règle `v ∉ [p ; ob[`).

## Questions de goût (dossier) : déjà versées (§ ColorDrop T4) + « Zone trop imbriquée… gommes venues d'une fusion »
(refus après une fusion gommée) acceptable ?


## Après A69 (commit du 02/10) — À FAIRE avant la contre-garde
- Dans `appliquerCreneau`, remplacer la branche `if (s.dragging || …) { s.mesh.zIndex = s.order; continue }` par `{ replacerApresOrdre(s); continue }` (la porte d'A69 : profondeur + place + zIndex + ère, bande de gomme glissée et trait doux compris). Garder l'appel à `refaireCoupesFlux` : la coupure du flux d'un DOUX reste à l'appelant.
- Point à vérifier par la garde de T4 (garde A69 v3, N-a) : `decalerOrdres` s'exécute après les `attacherFlux` ; les `relachees` d'A69 restent dans les anciennes coordonnées et `recoller` peut manquer des fragments — coût seulement (des chunks en plus), rien de visible.
