# ColorDrop T4 — ÉTAT AU 02/10 (~09:30) : PASSE 2 FAITE, GARDE PASSE 2 = 0 BLOQUANT MAIS 4 À CORRIGER → RANGÉ (pause de Reda)

**Patch à reprendre** : `colordrop-t4-passe2-sur-3336d34.patch` (diff complet contre 3336d34, tsc vert ; contient la retouche
de rebasage de l'orchestrateur : `apercuHote`/`goutteGfx` insérés sous `groupeSurcouches` — `getChildIndex(guidesOverlay())`
levait depuis A81). Banc de fumée sur 3336d34 + patch : colordrop sessions ZABCDMR 57 OK · 0 KO ; stage-repos 135/0 (les 2
contre-preuves « témoin » passent parce que le témoin contient déjà A81 — attendu). L'implémenteur (passe 2) : banc:colordrop
119 OK · 0 KO · 7 CP ; 100k sans `?seed` : écriture en 139 tranches (pire 4,7 ms), réponse 6,8 ms, atomicité prouvée.

## Verdict de la garde passe 2 (à traiter à la reprise, AVANT tout commit)
1. **PRIORITAIRE — famine de l'écriture** (persist.ts ~1653-1665, ~980-996) : tout toucher d'un objet en attente REND le vol
   entier (gomme, glisser, recolorer, flèches, MCP, autre remplissage, ⌘Z/⇧⌘Z) → sous activité soutenue RIEN n'arrive au
   disque, traits neufs compris ; rouvre la classe fermée par `ATTENTE_MAX_MS`. Correctif : ne plus rendre le vol — l'objet
   touché est remis en QUEUE du même vol, les metas partent à la DERNIÈRE tranche (instantané cohérent à la dernière
   tranche) ; interruption gardée pour pagehide/close/init/compact. Variante minimale : après un vol rendu (ou une marque
   plus vieille qu'`ATTENTE_MAX_MS`), le vol suivant ne se rend plus.
2. **Doublons jamais fusionnés** (persist.ts ~2133-2143, ~2165, ~2181-2186, ~987) : remplissage + ⌘Z + ⇧⌘Z < 800 ms →
   `lots=[A,A,A]` = 3N put, boule de neige à chaque vol rendu ; `enAttente[id]` passe à 0 à la 1re occurrence → `toucheVol`
   ne voit plus l'objet (découpe coupée sur deux transactions). Correctif : dédoublonner à la constitution du vol (marqueur
   Uint8Array).
3. **`flushNow` résout sur une interruption** (persist.ts ~1961-1980) : une marque qui rend le vol pendant `changerBaseDocument`
   (main.ts ~29955) → `onabort` résout → base fermée, `init` vide la file → remplissage et 800 dernières ms PERDUS en
   silence. Correctif : `flushNow` sans tranches, ou relance si la fin vient d'une interruption.
4. **Export pendant `attente` capture la goutte** (main.ts ~28946 ; `surcouchesVisibles` ~28705 ignore `goutteGfx`/`apercuHote`) :
   `gesteActif: () => gestureActive() || colorDrop !== null` pour l'export et/ou les ajouter à `surcouchesVisibles`.
Notes : goutte/aperçu enfants directs du stage → reconstruction du groupe du stage à chaque changement d'état de la goutte
(leçon 200 ; correctif : un Container `isRenderGroup` pour les deux) ; coût O(N) de l'ouverture (8,33 ms vers 120k, à écrire
au dossier) et la frame SUIVANTE (`flushDepths` de tous les chunks touchés) à mesurer ; sortie muette main.ts ~22204
(`m.anneaux === null`, leçon 64) ; lot recommencé pendant `attente` qui prend la caméra courante ; course réponse/trait
commencé pendant `attente` ; tranche qui ne revérifie pas `enabled` ; `compact()` ne rend pas le vol ; exception en
tranche 1 qui perd la file.

## Historique (ce que fait le geste, 1re garde)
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
