# Tranche « culling des morceaux à région » : un morceau ne disparaît plus quand on zoome dans sa largeur (rapport, 15/11)

Worktree `.claude/worktrees/coupe-v1`, branche `coupe-v1`. L'arbre porte 4-export (figé dans `4-export.patch`, sha1 7af4eb0) PLUS cette tranche. **Rien n'est committé.** Le diff de la tranche SEULE est `…/scratchpad/coupe/culling.patch` (3 hunks, `src/main.ts`), plus le banc neuf non suivi `bancs/banc-coupe-zoom.mjs`. Au report de 4-export, je rebase comme tu l'as décrit.

## 1. Le défaut et le diff
- **Défaut** (trouvé par `banc:coupe-export`, présent sur b0172ed) : `refreshVisible` monte les verrouillés et les morceaux à région par la même boucle (`for (let li = 0; li < 2; li++) … lockedStrokes : regionStrokes`). Elle cullait les deux avec `mr = s.brush.size / bz`, le rayon ÉCRAN constant d'un trait à épaisseur verrouillée. Un morceau à région a sa taille en px de DESSIN (n°50). Zoomé dans sa largeur, à plus de `size / zoom` de sa ligne centrale, il était DÉMONTÉ, et l'écran montrait le papier dans l'encre. Témoin : à ×50, ×500 et ×2 000, sonde de bord en couverture 0,000.
- **Correctif** (`main.ts`, la boucle de `refreshVisible`) :
  - pour `li === 1` (régions), `mr = s.brush.size / s.drawZoom`, la marge de la boîte du PARENT (`recomputeBounds` : centres ± `brush.size` px de dessin), en unités du nœud du trait, comme `bx0…by1` ;
  - les verrouillés gardent `size / zoom` (inchangé, au bit).
- **Pourquoi pas `wx0…wy1`** (la boîte de l'encre visible) : elle serait plus serrée, mais la dette 3c (conception § 15) dit qu'elle peut manquer un éclat de moins de r/4. Sous la règle « aucun KO », le montage garde le majorant SÛR. Au pire on monte un mesh dont la région cache tout (un coût), jamais un trou.
- **Contre-preuve** : `let sabotageMargeRegions` (déclaré en tête de module, à côté de `regionStrokes`, n°11) et `__encre.regionsMontageSabotage(on)`. C'est une entrée À PART : `regionsSabotage` n'est pas touché.

## 2. Tous les sites qui cullent ou démontent un morceau à région (lus au code)
- **`refreshVisible`, la boucle verrouillés/régions** : CORRIGÉE. Elle tourne APRÈS le `if (!farMode) … else …`, donc dans les DEUX branches, vue dense comprise.
- **Requête de l'index (branche non dense)** : un morceau à région en sort tout de suite (`if (aRegion(s)) return`, `main.ts:7863`). Il ne passe que par la boucle ci-dessus. Rien à corriger.
- **Purge de `mounted`** : par `epoch` seul, posé par la boucle. Même unité.
- **Balayage des orphelins** (`ancresLoupe`) : loupes seules. Un morceau à région n'a jamais de loupe. Sans objet.
- **`plafondMontage` / `processMountQueue`** : plafond global en NOMBRE de meshes, sans marge. Sans objet.
- **Vue dense / `farMode`** : les tuiles refusent le morceau (`tuileMode` → 3, `main.ts:4369`), son mesh est gardé et rangé devant (`rangerMesh`). Il est monté par la même boucle. Même unité.
- **Étage profond nd ≥ 1** : `bornesVue(nd, 32)` donne `bx0…` dans les unités du nœud ; `originX` et `points / drawZoom` sont dans ces unités. Mesuré : cas profond du banc.
- **Legacy** : même boucle (la tranche ne touche pas `useChunks`).

## 3. Auto-checklist (§ 2)
1. **Unités (n°50)** : `bx0…by1` sont en unités MONDE du nœud du trait (racine : `wx0…` de la vue ; nœud : `bornesVue`). `originX`, `minX / drawZoom` : idem. La marge neuve `brush.size / drawZoom` : `brush.size` est en px de dessin (la marge de `recomputeBounds`), divisé par `drawZoom` (px de dessin par unité monde du nœud), donc en unités monde du nœud. Les deux membres de chaque comparaison sont dans la même unité. L'ancienne `size / bz` (bz = zoom de vue) n'est juste que pour un rayon en px ÉCRAN : celui du verrouillé, qui la garde.
2. **État transitoire (n°49)** : aucun drapeau neuf sur un trait. `sabotageMargeRegions` (banc) n'est lu que par cette boucle, et `regionsMontageSabotage(false)` le remet à faux (le banc l'appelle dans un `finally`).
3. **TDZ (n°11)** : `sabotageMargeRegions` est déclaré en tête de module (ligne ~2235), avant tout appel possible de `refreshVisible`, et hors du couloir `tools.install → clearSelection`.
4. **Boucle de fond (n°33)** : la condition de mise en file (`!s.mesh && !s.queued`) est inchangée. Une marge PLUS GRANDE monte des morceaux de plus, qui ne se re-mettent pas en file une fois montés. Après convergence + 1 trait : stable.
5. **Fondu (n°47/41)** : un morceau remonté au zoom repasse par `mountStroke`, comme avant à l'entrée dans la vue. Ce n'est pas un chemin nouveau. Le banc mesure après 500 ms réelles.
6. **Vérité document vs rendu (n°48)** : le banc lit l'ÉCRAN (capture du canvas) contre le papier du DOCUMENT, et ses prémisses se lisent sur `strokes[]` (régions, nœuds).

Chemin pointeur→pixel : non touché. `refreshVisible` tourne au changement de vue ; le diff remplace une division par une autre et ajoute une comparaison.

## 4. Typecheck
`npx tsc --noEmit` → **rc=0** sur l'arbre (4-export + tranche).

## 5. Bancs (headless, BUILDS servis en statique)
- témoin = build 4-export (`index-Ce3Q-u_M.js`) sur **4195** ;
- diff = build 4-export + tranche (`index-CZRuvIwB.js`) sur **4196**.

### `banc:coupe-zoom` (neuf) : `ENCRE_URL=http://127.0.0.1:419x/ node bancs/banc-coupe-zoom.mjs`
- **Geste réel** : Pinceau 32, lasso en biais près du départ, ⇧↓ ×4 (dedans descendu de 40 px), Échap.
- **Sondes**, mesurées à l'écran à ×1, dans CHAQUE morceau : BORD de l'épaisseur (2 px dedans), CŒUR, LIGNE DE COUPE (3 px dans le morceau), et PAPIER au-dessus du bord (la garde de l'instrument).
- **Zooms** : ×2, ×10, ×50, ×500, ×2 000 ancrés sur la sonde, puis ×20 000 en information. Retour à ×1 comparé à l'écran d'avant.
- **Étage profond** : nd = 1, zoom de référence LU (10¹¹), zooms ×50 et ×500.

| | témoin (4195) | **diff (4196)** |
|---|---|---|
| Total | 79 OK · **10 KO** · 4 CP | **89 OK · 0 KO** · 4 CP tombées, 0 ratée |
| BORD, dehors et dedans, racine, ×50 / ×500 / ×2 000 | **KO** : couverture 0,000 (papier dans l'encre) | 1,000 |
| BORD, dehors et dedans, profond, ×50 / ×500 | **KO** : 0,000 | 1,000 |
| CŒUR et COUPE, tous zooms jugés | OK (la ligne reste dans la marge d'un verrouillé) | OK |
| PAPIER au-dessus du bord, tous zooms | OK (0,000) | OK |
| Retour à ×1 (24 séries) | 0 px | **0 px** |
| CP ancienne marge, BORD ×50 et ×500 (racine) | tombe | **tombe** (0,000) |

**Au-delà du seuil de la loupe** (×20 000, A = 3,2·10⁵ à 7,6·10⁵ > 10⁵), information sans verdict : sur le diff, les 8 sondes sont justes au pixel de la sonde (encre 1,000, papier 0,000). Ce n'est PAS une preuve de bord juste : la sonde est loin des bords à ce zoom, et le cas 7 de `banc:coupe-exacte` (bord décalé à ×10⁶) reste rouge connu. C'est la tranche suivante (contour ancré en f64), non traitée ici.

**Instrument, deux corrections en cours de route** (le code n'y est pour rien) :
1. Le cas profond comparait le retour à 10¹² alors que la caméra s'était arrêtée à 10¹¹ (un seul `zoomAtDirect` vers 10¹²). Le banc lit maintenant le zoom réel de la référence.
2. La première passe a donné 178 232 px d'écart à chaque retour, entièrement dû à cette base fausse. Après correction : 0 px.

### Non-régression sur le diff
- `banc:coupe-exacte` : 21 OK · 0 KO · 2 CP · 2 rouges CONNUS (cas 5 tuiles+gomme, cas 7 f64), le même chiffre qu'avant.
- `banc:coupe-conso` (legacy compris) : **75 OK · 0 KO · 3 CP**, le même chiffre qu'à la base (75/0/3).

## 6. Ce qui n'est pas joué
- Les verrouillés (`li === 0`) : expression inchangée au bit, pas de banc rejoué (`banc:verrou-profond`, `banc:a4`…).
- Le vrai Chrome (fondu au ressenti) : headless seulement.
- Pas de script npm `banc:coupe-zoom` : `package.json` est un fichier de 4-export, figé. À ajouter au rebase.

## 7. Restes
- **La boîte VISIBLE du morceau (dette 3c, complétude exacte)** reste une dette pour ses AUTRES lecteurs (index, sélection, export hors cadre). Le montage ne s'y fie plus. Elle entre dans la file « aucun KO ».
- **Au-delà du seuil de la loupe** : tranche suivante (contour en f64).
- **Coût** : la marge du parent monte des morceaux dont la région cache toute la partie visible. Non mesuré sur l'Air, à verser à la mesure de coût GPU prévue avant l'allumage.

## 8. Passe de garde n°1 (0 bloquant, 0 majeur) : mineur 1 intégré
- **Marge des régions** : `1,5 × max(size, 0,35) / drawZoom`, au lieu de `size / drawZoom`.
  - Le rayon du corps vaut `size · (0,5 − thinning · (0,5 − p))`, planché à 0,35 (`rayonCorps`, tessellate.ts:1569). Il vaut au plus `max(size, 0,35)` pour |thinning| ≤ 1 et p ∈ [0, 1].
  - `radiusScale` vaut 1 hors verrou d'épaisseur (`tessOptionsFor`), et le verrou d'épaisseur est refusé à la coupe exacte.
  - Un rayon baké ou un ruban de découpe (`(b−a)/2 · r`) ne dépasse pas le rayon d'origine.
  - Le coin du cap carré est à √2·r ≈ 1,414·r : **1,5 le couvre**. C'est écrit dans le commentaire.
  - **Hypothèse nommée** : |thinning| ≤ 1. Un `.encre` hostile qui la viole sort du majorant (classe A67, importeur hostile).
- **Sonde du coin d'un cap plat : non ajoutée, et voici pourquoi** (mesure, `explore-cap.mjs`).
  - Il existe des embouts plats d'usine atteignables par le geste : le Pinceau sec (opaque, pression, amincissement 0,7) et le Marqueur (opaque, sans pression). Le Surligneur, lui, est translucide et refusé à la coupe.
  - Tracés à 45°, pression 1 (Pinceau sec 44 et 16, Marqueur 50) : **0 pixel d'encre hors de « points ± size »** à ×1. L'effilage final du Pinceau sec ramène le rayon de bout à 4 px ; le Marqueur, sans pression, a un rayon de size/2, d'où un coin à 0,71·size.
  - Une sonde de coin de cap ne discriminerait donc pas, sans réglages du Studio (effilage final 0 + pression + amincissement ≥ 0,42). Je ne l'ai pas forcée. Le cas reste couvert par le raisonnement du commentaire.
- **Chiffres** (build `index-CAxmbsiG.js` sur 4196) : `banc:coupe-zoom` **89 OK · 0 KO · 4 CP tombées** ; `banc:coupe-exacte` **21 OK · 0 KO · 2 CP · 2 rouges connus** (inchangé).
- **`culling.patch`** régénéré : 3 hunks, sha1 **69594ac74faaddf425ede13bc304dcc2f9fe8375**. Banc `bancs/banc-coupe-zoom.mjs` : sha1 84e9ddf6b4256bbc4a1477c59595b2f3f33deaa0. Prouvé : base b0172ed + `4-export.patch` + `culling.patch` = l'arbre, au bit, sur les 5 fichiers touchés.

## 9. Chiffrages demandés (pas codés)
**A. La boîte « points ± size » de `recomputeBounds` (et de la naissance dans `addStroke`), donc de tout l'index.**
- **Lecteurs :**
  - candidats du lasso (`selectionCandidates`), hit-test et pioche (`pileSousPointe`) ;
  - « tout voir » et cadre « Tout le dessin » (`bboxEncreVisible`), export hors cadre ;
  - étendue des `tiles.invalidate` ;
  - ET la requête de l'index de `refreshVisible`, qui monte TOUS les traits du champ : un trait ordinaire dont le coin de cap déborde serait non monté si la vue ne voit que ce coin. C'est la même classe que cette tranche ;
  - la boîte de sélection (poignées), le snap T19 (bords des voisins) ;
  - les capsules de `boiteVisible` (3c), de rayon `brush.size`.
- **Où poser le majorant juste :** aux deux seuls écrivains (`addStroke`, `recomputeBounds`), `1,5 × max(size, minRadius)`. Il faut alors SÉPARER deux boîtes :
  - une « boîte d'encre » majorante pour l'index, le culling, les tuiles, le cadre d'export et les candidats ;
  - la boîte affichée (poignées, snap), qui garde sa marge actuelle. Sinon les poignées s'écartent de 50 % de l'encre et le snap se décale.
  Plus les capsules de 3c au même rayon.
- **Portée réelle aujourd'hui :** mesuré, 0 pixel hors boîte avec les brosses plates d'usine tracées par le geste. Le débord n'apparaît qu'avec des réglages du Studio (embout plat + effilage final 0 + pression + amincissement ≥ 0,42), ou un rayon baké hors norme.

**B. `regionStrokes` jamais élaguée.**
- Chaque coupe efface son parent (gardé dans la liste, `deleted`) et pousse deux morceaux : 5 000 recoupes font ~10 000 entrées, dont ~5 000 vivantes.
- Micro-mesure de la boucle dans Node (même V8, cet Air, objets monomorphes) : **34 µs par passe à 5 000 recoupes**, 136 µs à 20 000, 2,7 µs à 500. Dans l'app (objets `StrokeRec` lourds et polymorphes), j'estime ×3 à ×5 : **~0,1 à 0,2 ms par passe de `refreshVisible`**, soit à chaque frame où la vue bouge. Linéaire et sans borne ; la moitié morte est du pur gaspillage. Non mesuré dans l'app.
- **Où élaguer sans casser ⌘Z :** compacter EN PLACE dans la boucle même (un index d'écriture qui saute les `deleted` ; rien de ce qu'elle appelle ne touche la liste, n°138 respectée), et RE-POUSSER à la résurrection.
  - Le seul chemin qui ranime un trait est la restauration d'historique (`main.ts` ~14929 : « un morceau à RÉGION ranimé (⌘Z) repasse par sa boîte »). C'est là qu'il faut le re-pousser, avec une garde d'appartenance (un drapeau ou un `Set`) pour ne jamais le pousser deux fois.
  - Les autres lecteurs (`some(!deleted)` des fusions, la sonde `vivants`, `length = 0` au vidage) restent justes.
