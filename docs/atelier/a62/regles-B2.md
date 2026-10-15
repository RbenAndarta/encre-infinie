Règles pour B2 (marqueurs de stencil dans les racines de calque), issues du spike B0 (15/10)

Constats (Pixi 8.19, copie jetable $SP/a62/copie, scripts b0-test.mjs / b0-cout.mjs)
- Un `RenderContainer` s'exécute à SA place dans la liste d'instructions : `CustomRenderPipe.addRenderable` fait `batch.break()` puis l'ajoute. Ordre tenu au milieu des meshes non batchés (depthTest) ET des sprites batchés.
- `GlStencilSystem` ne pose son état qu'aux changements de cible, et seulement si le mode MÉMORISÉ diffère (il croit « désactivé » partout) ; il ne touche jamais `stencilMask`. Notre état GL direct survit donc à travers un filtre (BlurFilter) — par chance de cache, pas par contrat.
- Coût mesuré à 100 000 traits (composite, `stack.compose` entre deux `gl.finish`) : indiscernable du bruit (0,1-0,2 ms méd., 141 meshes, 1 marqueur par mesh en borne haute). Headless, pas le GPU de l'Air.
- Champ lointain (`farMode`) : les racines ne sont PAS rendues (tuiles) — aucun marqueur ne joue → B4 indispensable.

Règles
1. Aucun filtre ni masque Pixi dans une racine de calque (ils feraient reposer l'état mémorisé de Pixi par-dessus le nôtre).
2. Chaque racine se termine par un marqueur ÉTEINDRE (test coupé, `stencilMask(0xff)`).
3. Filet après CHAQUE `renderer.render` d'une racine, dans un `finally` : `gl.disable(STENCIL_TEST)`, `gl.stencilMask(0xff)`, `renderer.stencil.resetState()` — une passe qui lève ne doit pas laisser tout le reste gaté (patron `leverStencil` de tiles.ts, A44).
4. `stencilMask(0xff)` avant tout clear de cible : le `CLEAR.ALL` (clear: true) n'efface le stencil que sous masque plein.
5. Modes : ÉCRIRE = `stencilFunc(ALWAYS, ère, 0xff)`, `stencilOp(KEEP, KEEP, REPLACE)`, `stencilMask(0xff)` (l'encre marque son ère au seul passage profondeur+stencil : une encre gommée ne marque rien) ; TESTER = `stencilFunc(LEQUAL, plancher, 0xff)`, `stencilOp(KEEP, KEEP, KEEP)`, `stencilMask(0)` (passe si plancher ≤ étiquette) ; plancher 0 = toujours (verrouillé natif, bit-identique).
6. Un calque SANS ère de verrou n'allume jamais le stencil : aucun marqueur posé (bit-identique au chemin d'aujourd'hui).
7. Les marqueurs portent un zIndex qui les range entre les meshes visés (les conteneurs triés par zIndex) ; vérifier l'homogénéité des chunks verrouillés (`top.locked === locked`) pour qu'un marqueur TESTER/ÉCRIRE encadre des chunks entiers.
8. MSAA : le stencil est par échantillon (cible `antialias: true`, depth24-stencil8) — bords AA justes ; garder `stencil: true` déclaré sur toute cible qui rend une racine (composition, export, vignettes).
