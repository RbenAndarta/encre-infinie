# A89b — l'ordre de rendu ENTRE champs de nœud (conception, 06/11)


> **DETTE NOMMÉE (garde, passe 2)** : `LayerScene.chunksParNoeud` n'est jamais
> élagué — un champ de nœud créé (par une arête, une loupe, un trait) vit, vide ou
> non, jusqu'à la destruction de son calque, et reste dans le `groupe` de son hôte
> (chaque coupure le marque à fendre, à vide). Préexistant à A89b, non corrigé ici.

## 1. Qui range quoi où aujourd'hui (c95eeff)

La scène d'un calque (`LayerScene.root`, ère 0) dessine ses enfants dans cet ordre :
`[bandes déplacées] [champ racine] [champs de nœud…] [meshes] [ères > 0…] [ruban vif]`.
Chaque champ (`ChunkField`) a SON conteneur `layer`, trié par zIndex en trois bandes :
gommes (`ERASE_Z + order`, négatif), opaque (`order`), flux translucide
(`STREAM_Z + order`). Dans un champ, l'invariant tient (leçons n°40-42) : l'opaque
d'abord, le depth tranche opaque↔translucide, l'ordre de dessin tranche
translucide↔translucide.

Ce qui vit dans un champ de nœud : ses chunks (opaque, flux, bandes), et les meshes
« hors champ » qu'on y range À LEUR PLACE (`rangerMesh`, `rangerImage`, doux) — loupe,
glissement, verrou d'épaisseur (A5), aplat sous loupe, image. Depuis A89, l'ARÊTE
d'un ancêtre (régime exact) se range au champ du nœud de la CAMÉRA (où la gomme pose
sa bande), les autres porteurs de l'ancêtre au champ de l'ancêtre.

## 2. Pourquoi l'ordre casse entre champs

L'invariant n'est vrai QUE dans un conteneur. Entre deux champs, l'ordre est celui
des conteneurs (racine d'abord). Un translucide PLUS RÉCENT d'un champ dessiné tôt
grave sa profondeur ; l'opaque PLUS ANCIEN d'un champ dessiné ensuite est rejeté sous
lui : le surligneur paraît sur le papier. Porteurs mesurés :

- arête ancienne (champ caméra) sous loupe f64 récente de l'ancêtre (X bis, L) ;
- sous un verrou d'épaisseur translucide récent de l'ancêtre (V) ;
- SANS loupe : l'encre d'un nœud sous un translucide récent de la racine resté en
  chunk (N) — le mécanisme du plafond `ARETE_MAX` (au-delà, l'ancêtre reste au chunk
  de son champ), et le cas de tous les jours « j'ai dessiné en profondeur, je
  ressors, je surligne ».
- L'aplat n'est PAS porteur : `addAplat` pose `alpha = 1`, et l'opaque contre l'opaque
  se tranche au depth quel que soit l'ordre de dessin (cas A, non-régression).

Symétrique pour la gomme : une bande d'un nœud, dessinée après le champ racine, ne
tenait pas l'encre plus ancienne de la racine — d'où les bandes SŒURS, et d'où A89.

## 3. Options

| | remède | coût/frame | sites | risque |
|---|---|---|---|---|
| **R1** | Généraliser A89 : tout mesh hors champ d'un ANCÊTRE se range au champ de la caméra | 0 | `rangerMesh`, `rangerImage`, 3 sites doux, + un re-rangement à chaque bascule de nœud (~280 meshes) | **régresse** : un mesh hors champ de l'ancêtre passe APRÈS les chunks de son propre champ (loupe opaque ancienne sous un chunk translucide récent de la racine = A69 rouvert) ; N non traité |
| **R2** | Trois conteneurs par champ (gommes / opaque / flux), entrelacés dans la scène : toutes les gommes, puis tout l'opaque, puis tous les flux | 0 | `ChunkField.conteneur` ×3 genres × ères, marqueurs de stencil ×3, visibilité, rejeu, placeur d'ères | correct pour opaque↔translucide ; flux encore groupés par champ ; ~250 lignes en zone minée |
| **R3** (retenu) | **Hébergement** : un champ de nœud range tout ce qu'il pose dans les conteneurs du champ RACINE de son calque. Un seul conteneur trié par zIndex = la règle d'un champ unique | 0 (même nombre d'objets, triés ensemble) | `ChunkField` (paramètre `hote`, `conteneur`, `aDuContenu`, `armerVerrous`), `fieldFor`, `LayerScene.racine`, une sonde | ~80 lignes ; neutre au bit sans nœud (`?seed=100000`) |

**Choix : R3.** Il donne R2 « gratuitement » (les trois bandes de zIndex sont déjà
là), et mieux : les flux de deux nœuds s'interclassent par zIndex au lieu de
rester groupés par champ. Le champ ne décide plus que du REPÈRE (layout, LOD,
recuisson par vue de nœud) ; l'empilement n'a plus qu'un écrivain, l'`order` (n°66).

## 4. Ce que R3 change, au-delà du défaut (décisions prises seul)

1. **La bande d'un nœud tient l'encre plus ancienne de ses ANCÊTRES à l'écran**
   (toutes les bandes du calque sont dessinées avant toute encre). Avant, seule la
   bande sœur le pouvait. Dans le sens de « jamais moins effacé que l'aperçu » (l'aperçu
   vif efface déjà tout l'ancien du calque) : les refus « précision insuffisante » (P)
   et « régime exact » (X) ne laissent plus revenir l'encre de l'ancêtre tant que le
   champ du nœud est rendu. Les bandes sœurs deviennent redondantes quand le nœud est
   joignable — gardées (elles servent quand il ne l'est pas, et au document).
2. **Le rejeu** : l'hôte est le champ racine NÉ avec la scène (`racine`), pas
   `chunks` que le rejeu troque — un champ de nœud né pendant un rejeu n'est pas
   hébergé dans un champ détruit à la fin.
3. **`aDuContenu` d'un champ hébergé** (vignettes, `sceneDrawable`) : ses traits cuits
   + les meshes qu'il a rangés encore en scène.

4. **Les coupures hors champ sont celles du GROUPE de rendu** (garde, bloquant) :
   un mesh hors champ (ou doux) rangé par un champ de nœud est trié au milieu des
   chunks du flux de l'hôte et des nœuds frères. Un champ hébergé PARTAGE donc
   `horsChamp`/`coupesHors` de son hôte (mêmes objets : un seul écrivain), et
   chaque coupure posée ou rendue (`attacherFlux`, `oublierHors`) marque à fendre
   ou à recoller CHAQUE champ du groupe ; `coupeRecue` (doux arrangé) de même.
   Les coupures des doux (`coupesFlux`) étaient déjà globales.

## 5. Limites nommées

- **Chunk ↔ chunk du flux entre nœuds** : les meshes hors champ et les doux
  coupent tout le groupe (§ 4.4), mais deux CHUNKS du flux de deux nœuds dont les
  plages d'`order` s'entrelacent ne se fendent pas l'un l'autre : entre ces
  translucides-là, l'ordre est celui des zIndex de chunk (leur plus grand
  `order`). Avant : groupés par champ (faux aussi, autrement).
- `aDuContenu` hébergé : un mesh re-rangé d'un champ de nœud vers un autre champ du
  même calque reste compté chez le premier (son parent est le même conteneur) —
  conservateur : la vignette garde sa dernière bonne.
- `attacherTuile` reste sur `layer` (seul le champ racine prend des tuiles).
- `?legacy=1` : aucun champ, rien ne change.

## 6. Bancs (mesurés le 06/11, headless, témoin = c95eeff servi à part)

- `banc:ordre-champs` (neuf) — métrique de COULEUR à trois pôles (glacis prédit,
  surligneur sur papier, encre seule), surligneur ORANGE sur encre noire, prédits
  depuis le document : témoin **6 OK · 3 KO** (L, V, N au pôle « papier »,
  245,208,160) ; patch **10 OK · 0 KO** (L, V : 124,88,43 = glacis à 1 près ; N :
  127,91,45) ; R et A verts des deux côtés ; RJ (rejeu, scène identique avant/après)
  vert ; contre-preuves `stack.sabotageSansHote` : L et N retombent au pôle
  « papier » (2/2 tombent).
- `banc:gomme-regle` : témoin 53/0 + X bis ROUGE CONNU (148) ; patch **54/0**, X vert
  (manque 0, excès 0), **X bis vert (28)**, reclassé hors dette ; 2 non-joués
  identiques (M = 10⁴ × pleine, impossibles par construction).
- Neutralité sans nœud : captures `?seed=1` et `?seed=8000` à trois poses, SHA-1
  identiques témoin/patch (et témoin/témoin).
- Voisins sur le patch : voir le rapport (tous 0 KO ; les contre-preuves « témoin
  sans le correctif » de `verrou-profond`, `gomme-verrou-epaisseur` et
  `image-rendu` exigent un témoin d'AVANT A4/A5/T3a — c95eeff les contient, elles
  « passent » par construction, pas par complaisance du patch).
