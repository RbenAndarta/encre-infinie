# Diagnostic — le tracé lent au fond du zoom sur beaucoup de traits (15/10, arrêté pour redémarrage)

Constat d'origine (banc B59-bis, scène I) : un tracé de 60 points à ×1000, au-dessus de 2 500 traits qui se
croisent tous au centre de la vue, dure ~30 s en headless — sur la base comme sur le patch (31,2 s contre 31,8 s).
**Rien n'est corrigé.** Mesuré sur le build de 53ce3f5 (servi à part, headless). La machine était très chargée par
d'autres agents pendant les mesures (charge 14 à 80) : les chiffres absolus sont bruités, les RAPPORTS entre
mesures sont nets.

## 1. Ce qui est écarté

- **Pas le rendu logiciel de headless.** `UNMASKED_RENDERER_WEBGL` = « ANGLE (Apple, ANGLE Metal Renderer: Apple M2) » :
  le vrai GPU. Une scène légère tourne à 16,7 ms par frame (rAF à 60 Hz).
- **Pas le CPU.** Profil CPU (CDP `Profiler`, 19,8 s de geste, 2 500 traits en étoile, ×1000) : fil principal
  INACTIF 92 % (18,2 s) ; `getProgramParameter` 1,1 s ; le JS de Pixi quelques dizaines de ms. `__encre.perf()`
  (maxima par section) : chunks 3 à 14 ms, compose, tiles, refresh, mount ≈ 0. Pas de retessellation par frame,
  ni de quadtree, ni de tuiles qui coûtent.

## 2. Ce qui est établi : le REMPLISSAGE (recouvrement)

- **Linéaire en pixels.** 2 500 traits en étoile, ×1000, dpr 1 : 483 ms par frame en 1280×800, 250 ms en 960×600,
  117 ms en 640×400 (`res3.txt`).
- **Le MSAA multiplie par 1,7 à 2,3** (build sans `antialias`) : 283 ms au lieu de 483 (1280×800), 50 au lieu de 117
  (640×400).
- **Ni le `discard` ni le mélange n'expliquent le coût.** Sans `discard` dans le fragment shader des chunks : aucun gain
  (mesure bruitée). Opaque, sans mélange NI `discard` : −20 % seulement (333 au lieu de 416 ms, `res5.txt`). Le coût
  est par COUCHE dessinée ; le GPU n'élimine pas les couches cachées (early-Z / HSR).
  ⚠️ Non vérifié : que `mesh.state.blend = false` prenne effet dans le pipe mesh de Pixi.
- **La géométrie n'y est pour rien.** Par frame (compteurs WebGL posés par `addInitScript`) : 835 appels de dessin,
  13,7 M indices à 2 500 traits ; or 250 traits et 6,9 M indices tiennent 16,7 ms.
- **Seuls comptent les traits qui RECOUVRENT la vue.** 2 500 traits ALÉATOIRES à ×1000 : 16,7 ms ; les mêmes en
  ÉTOILE (tous couvrent l'écran) : 333 à 483 ms.

Matrice N × zoom, dpr 1, 1280×800, au repos (médiane des frames), mesurée en début de session :

| N (étoile) | ×1 | ×10 | ×100 | ×1000 | ×10⁶ |
|---|---|---|---|---|---|
| 100 | 16,7 | — | — | 16,7 | — |
| 500 | 16,7 | 16,7 | 50 | 67 | — |
| 1 000 | — | — | — | 117 | — |
| 2 500 | 33 | 67 | 383 | 333 | 350 |

## 3. La part par frame

- GPU : ~0,17 ms par trait qui couvre tout l'écran en dpr 1 ; ~0,45 à 0,53 ms en Retina (dpr 2 = 4× les pixels).
- CPU : ≤ ~11 ms au pire (chunks), et inactif la plupart du temps.
- Un `pointermove` coûte une frame : la pointe suit avec 1 à 2 frames de retard (350 à 700 ms à 2 500 traits).

## 4. Le seuil (frame de 16,7 ms tenue jusqu'à…)

| Écran | Traits couvrant toute la vue | Frame |
|---|---|---|
| dpr 1 (1280×800) | ~250 | 16,7 ms |
| dpr 1 | 500 / 1 000 | 67 / 183 ms |
| **Retina (dpr 2, l'Air de Reda)** | **~50** | 16,7 ms |
| Retina | 100 / 250 / 500 | 33-50 / 117 / 250 ms |

Pas besoin d'un zoom profond : 2 500 traits qui se chevauchent à ×1 en Retina font déjà 33 ms ; 250 traits en Retina :
×10 = 16,7 ms, ×1000 = 117 ms (`res4.txt`). Une peinture dense vue de près sur l'Air peut donc casser la règle n°1 —
**non vérifié sur une vraie peinture de Reda**.

## 5. Hypothèse

Le coût est le RECOUVREMENT : le champ de chunks redessine, à CHAQUE frame, chaque trait visible en entier, et
chacun qui couvre l'écran coûte un plein écran de fragments, fois le MSAA. Pendant un tracé, la caméra est immobile
et la scène sous la pointe ne change pas — ce travail est refait pour rien.

## 6. Remèdes proposés (non faits), avec leur coût

- **(A) Recommandé — cache de scène au repos de caméra** : tant que la caméra et le champ de chunks ne changent pas,
  rendre la scène UNE fois dans une texture ; chaque frame de tracé = un blit + le ruban vif (~1 ms, indépendant de la
  densité). Une à deux tranches, en zone minée (`layers.ts` compose : direct / composite / legacy / farMode, textures
  `dynamic`, n°39) ; invalider aux fondus (150 ms), aux recuissons LOD, aux changements de calque, d'opacité, de grain ;
  texture Retina ~4 Mpx ≈ 16 Mo. Ne règle PAS le mouvement (pan/zoom en zone dense).
- (B) Occultation au fond du zoom : ne pas dessiner sous le trait opaque le plus haut qui couvre toute la vue (l'idée
  de la fenêtre pleine de B59-bis, côté écran). Bon marché, étroit (vue DANS l'encre seulement).
- (C) MSAA adaptatif (backlog V2) : ×1,7 à 2,3, au prix de bords crénelés. Une rustine.
- (D) Tuiles raster du champ PROCHE, pour le mouvement en zone dense : le gros chantier, seulement si (A) ne suffit pas.

## 7. Prochaine mesure à faire

1. Rejouer la matrice machine CALME (charge < 5), puis en Chrome RÉEL fenêtré sur l'Air (avec l'accord de Reda : la
   fenêtre doit passer au premier plan), sur une vraie peinture dense de l'atelier, zoom ×1 → ×1000.
2. Vérifier que `state.blend = false` prend effet (lecture de l'état GL réel pendant un draw de chunk) avant de
   conclure sur l'élimination des couches cachées.
3. Si (A) est retenu, prototyper le cache sur le seul mode direct et mesurer la frame de tracé à 2 500 traits.

## Fichiers (`docs/atelier/diag-trace-lent/`)

- `diag.mjs` : le banc de mesure. Il pose N traits par l'API (`dessin.trait`), en étoile ou au hasard, zoome sur le
  centre de l'étoile, mesure les frames au repos et pendant un geste, `perf()`, les compteurs WebGL, et le profil
  CPU si `PROFIL=1`. Variables : `ENCRE_URL`, `CAS='[[N, exposant du zoom, "etoile"|"aleatoire"]]'`, `LW`, `LH`,
  `LDPR`, `NPTS`.
  ⚠️ Ses `import` pointent vers `bancs/harnais.mjs` et `bancs/pilote.mjs` par un chemin absolu vers ce worktree ;
  `NODE_PATH` doit mener aux `node_modules` du projet.
- `fmt.py` : la mise en forme des lignes JSON.
- `matrice*.sh` : les campagnes. Leurs chemins de scratchpad sont à refaire.
- `res1.txt`, `res3.txt`, `res4.txt`, `res5.txt` : les résultats bruts.
- `builds-de-diagnostic.txt` : les trois modifications des builds de diagnostic : sans `discard`, sans MSAA, opaque.
  Ces builds ne vivaient que dans le scratchpad.
