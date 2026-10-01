# A69 — un trait sous loupe ou glissé reprend sa PLACE dans le flux ordonné : EN ATTENTE DE GARDE (01/10, pause)

Implémenteur : impl-opacite-zoom (worktree `.claude/worktrees/agent-a72b5a52cf74a1079`, branche
`worktree-agent-a72b5a52cf74a1079`, diff non committé sur 580c735). **Aucune garde n'a relu ce patch.**

- `a69-flux-ordonne.patch` : `git diff --full-index HEAD` sur 580c735, sha256 `291e1bbf…6289`.
- `a69-flux-ordonne-sur-0d27d43.patch` : rebasé sur 0d27d43 (un seul hunk résolu : la ligne `aplatAuChamp`, devenue
  `s.forme === 'aplat'`, que le patch supprime de toute façon), sha256 `9ea36182…7320`. Sur cet arbre : tsc vert,
  banc R/C/G 36 OK.
- Empilement vérifié le 01/10 (fusion à trois voies, copie jetable) : depthMask → A69 → ColorDrop T4 s'appliquent sans
  conflit dans les deux ordres. D3′a ne s'applique plus sur HEAD (conflit dans main.ts, et dans chunkfield.ts après A69) :
  il faut de toute façon le reprendre pour la garde bloquante.

## Le diff
- **Placement.** Sous loupe ou glissé, le mesh d'un trait d'encre est rangé **dans le champ de son calque, à son
  `order`, dans l'ère de son `order`**. Un trait opaque va dans la bande opaque (`attacherOpaque`), un translucide va
  dans le flux ordonné (`attacherFlux`, nouveau).
- **Le flux reste ordonné.** Tant que ce mesh est là, le flux porte une COUPURE à son `order`. Les chunks qui
  l'enjambent sont FENDUS avant le rendu de la frame, par simple copie mémoire de leurs sommets (aucune tessellation).
  Le routage d'`add` et la recuisson respectent ces coupures.
- **Profondeur.** Tout mesh d'encre hors champ écrit sa profondeur (`ecritProfondeur`), sauf la bande de gomme et
  l'Alpha Lock. Cela règle aussi le surligneur glissé qui passait de 0,45 à 0,83 ; A68 en était un cas particulier.
- **Exclusions.** Rien ne change en `?legacy=1`, sous Alpha Lock, ni pour un glissement en champ lointain (`farMode`).
  Si l'on bascule en champ lointain pendant le geste, le mesh est re-rangé.

Fichiers touchés :

| Fichier | Changements |
|---|---|
| `src/chunkfield.ts` | `horsChamp`, `coupesHors`, `attacherFlux`, `oublierHors`, `fendreTout`/`fendre`, `fendreEnAttente`, appel en tête de `layout()` |
| `src/chunks.ts` | `recopier`, `televerser`, `clearSlots` |
| `src/main.ts` | `coupesHorsChamp`, `ecritProfondeur`, `rangerMesh` (porte, `reprendre` d'Arranger, bascule `farMode`), `relacherCoupe` dans `unmountStroke`, `fendreEnAttente()` dans le ticker |
| `bancs/banc-opacite-zoom.mjs` | sessions C et G, témoin réécrit |

## Mesures de l'implémenteur (Chrome headless)

**Rouge sur la base 580c735 :**
- Opaque ancien × surligneur récent : écart 121.
- Translucide × translucide : 49. Trois translucides : 48.
- Glissement, pointe tenue contre relâché : 122.
- `sonde-glisser` : 0,83.

**Vert avec le patch :**
- R, C, G sur les trois modes : 36 OK. Écarts ≤ 1/255.
- Trou de gomme conservé pendant le geste ; ⌘Z identique (écart 0).
- `sonde-glisser` : 0,446.
- Matrice M (non-régression A68) : 37 OK en direct et en composite, 19 en legacy.

**Sabotages :** la fente neutralisée fait tomber G (écart 44) ; les coupures ignorées font tomber « trois translucides »
(écart 23).

**Pire cas mesuré :** 160 translucides, une coupure sur deux. La fente prend 7,3 ms une seule fois, et le flux passe de
3 à 80 chunks.

**Non-régression verte :** gomme-fusion 40 (E1 `?seed=100000` au bit), aplat-rendu 48, transform-profond 210,
lasso-profond 134, gomme-destructive 77, loupe-vide 4, loupes-orphelines 16, ruban-vif A 5, gestes-interrompus 27,
alpha-lock-glisse 12, selection-sortie 14, tuiles-calques 75 (+ 4 rouges connus A32-c).

**Non joués :** `banc:harmonie` (cassé, constat A73), `perf()` sur 30 s de dessin, `banc:gestes` en `?seed=8000`.

## Points à faire juger par la garde
- **Boucle de fond (leçon n°33).** Le premier jet annulait la recuisson du flux à chaque coupure neuve, ce qui aurait
  affamé le LOD pendant une plongée (une loupe se recale à chaque pas de grille) : c'est retiré. `fendre` n'annule
  qu'une recuisson qui perd des traits de son snapshot. La convergence du LOD du flux pendant un zoom continu avec
  loupes actives est RAISONNÉE, pas mesurée.
- **Fragmentation.** Les chunks fendus le restent jusqu'à une recuisson. Au relâché, il y a un transitoire de désordre
  préexistant, que G ne mesure pas (il lit après 450 ms).
- **Couplage avec ColorDrop T4 (vu à l'empilement, à vérifier).** `decalerOrdres` fait monter de 2 tout `order` ≥ hi.
  Les coupures hors champ d'A69 sont rangées par `order` (`coupesHorsChamp`, `horsChamp`, `coupesHors`). Un trait sous
  loupe dont l'order monte pendant un remplissage garderait une coupure, un zIndex et une profondeur PÉRIMÉS. Le
  second des deux patchs commis devra re-ranger les meshes hors champ après l'ouverture de place.
- Changement non mesuré : un trait doux en régime d'arête est maintenant rangé au champ.
- Même défaut de classe, laissé hors du flux (préexistant) : Alpha Lock (sous loupe ou glissé), aperçus de découpe,
  glissement en champ lointain (double tracé tuile + mesh).

## Leçon proposée (à numéroter au commit)
« Rendre à un mesh sorti du champ sa PLACE dans l'ordre (bande opaque ou flux coupé, fendu avant le rendu), pas
seulement la profondeur ; ne jamais annuler un travail de fond sur une coupure qu'un recalage rend et reprend à chaque
pas. »

## Script de banc pour Reda (à la fin de V1)
1. **Plongée.** Dans `?seed=1`, tracer un long Stylo noir, puis un Surligneur bleu à 45 % qui le croise. Zoomer de ×1
   à ×10⁶ sur le croisement, puis revenir : le bleu doit toujours glacer le noir, jamais tomber sur du papier.
2. **Trois traits.** Surligneur orange, surligneur gris, puis Stylo bleu à 50 %, croisés au même point : les teintes
   du croisement ne doivent jamais changer pendant la plongée.
3. **Glissement.** Glisser au lasso deux surligneurs (dont un mordu par la gomme) sur un surligneur plus ancien et
   sous un Stylo 50 % plus récent. Pointe tenue, on doit voir la même opacité qu'au relâché. Essayer aussi ⌘Z, Échap
   et Suppr pendant le geste.
4. **Champ lointain.** Dans `?seed=8000`, à ×0,05, glisser un trait en dézoomant pendant le geste, puis rezoomer.
5. **`?legacy=1`.** Rien ne doit changer.
