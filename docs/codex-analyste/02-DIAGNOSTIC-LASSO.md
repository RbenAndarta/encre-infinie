# Pourquoi le lasso rate certains restes de traits gommés

Diagnostic du commit `e34fa739e73936e5e79a6bc58410cc221d997883`, 3 octobre 2026. Aucun correctif appliqué.

**Le symptôme a été reproduit sur une scène artificielle : une petite région contenant de l'encre encore visible reste sans sélection.** Ce n'est pas une interdiction générale de sélectionner les traits gommés. Une traversée complète de la gomme et un lasso plus large fonctionnent. La géométrie du document personnel de Reda n'a pas été examinée ; ce dossier identifie un mécanisme réel qui peut expliquer son cas.

## 1. Ce que la gomme laisse réellement dans le document

La gomme pixel montre un aperçu en masquant l'encre par la profondeur. Au relâché, `planifierGomme` essaie de convertir cet effacement en découpe réelle.

- **Traversée complète, admissible :** le parent est remplacé par des morceaux, la partie gommée est réellement retirée, aucune bande persistante n'est ajoutée. Voir `main.ts:23894` et `:23908`.
- **Morsure partielle, certains embouts, traits doux, contraintes de précision ou de budget :** la découpe est refusée, le parent reste entier et une bande de gomme distincte est ajoutée. Voir `main.ts:11725`, `:23882`, `:23953` et la table des motifs à partir de `:11030`.
- **Anciennes bandes enregistrées :** elles ne sont pas automatiquement transformées en morceaux au chargement. Ce comportement est explicitement expliqué à `main.ts:11243`.

Ainsi, une bordure noire qui reste après un coup de gomme n'est pas nécessairement un petit objet vectoriel indépendant. Elle peut être la partie visible d'un grand trait encore complet, couvert ailleurs par une bande invisible. Sa médiane reste à l'endroit du trait initial, parfois entièrement sous la gomme.

Le lasso inclut les bandes de gomme dans sa portée (`main.ts:13695`). Il les traite avec les traits de façon séparée ; il ne calcule pas les composantes de la surface finale après soustraction de toutes les gommes. Le code n'a aucun filtre qui interdise un objet parce qu'il a été partiellement gommé.

## 2. L'angle mort reproduit : entre deux sections

Le lasso décide d'abord si des **points bruts de médiane** sont dedans (`main.ts:13825`). Pour une sélection de largeur, il interroge des **sections aux sommets bakés** (`transverse.ts:398`). La surface entre deux sections n'est pas testée continûment.

Une petite région placée entre ces sections peut donc contenir une partie de la bande visible sans contenir un point de médiane ni rencontrer une section interrogée. Dans ce cas :

1. `anyIn` reste faux.
2. Les sections transverses sont vides.
3. `mordLaLargeur` ne trouve aucune morsure.
4. Le repli `if (!anyIn) continue` à `main.ts:14080` ignore le trait.

La première classification possède aussi un rejet sur les seuls points et leurs marges (`main.ts:13848`). Un long segment peut franchir une région alors que ses deux points d'échantillonnage restent loin : la correction doit couvrir ce premier filtre autant que le clip transverse.

La gomme possède déjà un garde pour cette famille de trous : `bandeInvisibleAT1` (`main.ts:11575`, `transverse.ts:631`). Il cherche les morsures entre sections avec une enveloppe de segment et des points virtuels. Le lasso ne l'appelle pas. Cette détection ne suffit cependant pas à produire une découpe précise et fidèle au rendu.

## 3. Reproduction exécutée

Application de production servie sur `http://127.0.0.1:4193`, Chrome sans fenêtre, profil séparé, viewport 1400 × 900, mode `?seed=1` qui désactive la persistance. Les traits passent par les vrais événements CDP avec capture du pointeur. Aucun onglet sur 5173 ou 4180 n'a été utilisé.

Scène :

1. Pinceau `pen`, taille 100, opacité 1 ; tracer `(420,420) → (1000,420)`, 80 subdivisions, pression 0,9.
2. Gomme pixel, taille 90 ; tracer `(430,400) → (980,400)`.
3. Laisser le geste se terminer ; une bordure reste visible vers y = 437–446.
4. Tracer les lassos rectangulaires ci-dessous en mode Lasso.

Le bilan réel de gomme indique `materialisee:false` et `refus:'morsure partielle (la découpe n’est exacte que sur une traversée pleine)'`. Le parent et la bande sont donc toujours deux objets distincts.

| Lasso, en pixels d'écran | Résultat réel |
|---|---|
| Large : `[450,437,960,450]` | Une découpe différée ; largeur prise 9,24 px |
| Petit, entre sections : `[701,438,704,445]` | Aucune sélection et aucune découpe différée |
| Voisin élargi : `[698,438,711,445]` | Une découpe différée ; largeur prise 7 px |
| Bande de largeur 0,8 px : `[450,440,960,440.8]` | Aucune sélection et aucune découpe différée |

Les trois premiers cas distinguent bien un défaut de détection d'une panne générale de l'outil. La forme est identique et le voisin élargi récupère le reste. Deux candidats sont examinés : le trait et la bande de gomme. Aucun `pageerror` n'a été enregistré.

Captures : [petit lasso sans sélection](preuves/reste-entre-sections.png), [voisin élargi avec aperçu](preuves/reste-avec-section.png), [reste large sélectionnable](preuves/reste-large.png). Résultats complets : `preuves/repro-complementaire.json`.

**Attention aux sondes.** `selectionIds()` et `state().selection` peuvent rester vides/à zéro lorsqu'une découpe n'est encore qu'un aperçu. Dans les cas qui fonctionnent, `decoupeEnAttente()` est non vide et la boîte de sélection apparaît. Dans le cas raté, les deux sont vides. Conclure à partir du seul compte d'identifiants donnerait un diagnostic faux.

Un autre test a traversé entièrement un trait avec la gomme : `materialisee:true`, une coupe réelle, aucun masque ajouté, puis un morceau sélectionné (`id=2`). Le gommage ne rend donc pas systématiquement le lasso inopérant.

## 4. Un second refus, distinct : les fragments très fins

`MORSURE_MIN_PX = 1` (`main.ts:12836`). Pour déclencher la coupe transverse, la largeur prise **et** la largeur laissée doivent dépasser strictement un pixel d'écran (`:12871`). Une portion de 0,8 px peut être visible par anticrénelage, mais être refusée par cette règle.

C'est une politique explicite de limitation des petites découpes. Elle ne suffit pas à expliquer le rectangle de 3 × 7 px raté entre les sections ; les deux causes sont distinctes. Au zoom courant, même un long résidu très fin peut se heurter à ce seuil. Il est exprimé en pixels CSS d'écran, pas directement en texels physiques Retina.

## 5. Ce qu'il faudrait corriger

L'objectif est de sélectionner l'encre que l'artiste voit dans la région, en tenant compte des effacements, avec une représentation fidèle aux traits et à leurs masques.

Ordre recommandé :

1. Détecter les intersections avec les segments et la surface continue, même si aucune section existante n'est dedans.
2. Produire la découpe sans changer la spline ou la largeur du trait ; éviter une simple insertion de points dans la courbe brute.
3. Préserver les trous de gomme au déplacement et l'ordre d'empilement ; une correction de la prise seule ne suffit pas.
4. Traiter explicitement le refus au seuil d'un pixel, avec une sémantique et une indication compatibles avec la sélection des résidus.
5. Tester les anciens documents masqués et les nouveaux morceaux découpés, les embouts, les bords obliques, le zoom, Retina, l'annulation et le rechargement.

Pour contourner le cas reproduit, un lasso légèrement plus large ou une vue plus zoomée peut rencontrer une section et dépasser le seuil. Cela change la région sélectionnée ; ce n'est pas une correction générale du calcul.

Le phénomène de quantification par l'échantillonnage est déjà décrit dans les commentaires de `main.ts:12931` et suivants. Les mesures de cette revue ajoutent un cas silencieusement vide et son contrôle positif au diagnostic.
