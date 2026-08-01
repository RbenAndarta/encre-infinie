# Tests manuels différés — vague 8 (Texte & guides de dessin)

> Même régime que les vagues 4→7 (décision Reda 2026-07-29, marathon) :
> aucun arrêt de tranche pour test manuel. CHAQUE tranche committée ajoute
> ici sa section de tests ressentis. Le gate GLOBAL final couvre 4 → N ;
> rien ne merge sur `main` sans le « c'est bon » de Reda.
>
> Branche : `vague8-texte`, chaînée sur `vague7-exports`.

<!-- Chaque tranche ajoute : ## Tranche N — <nom> ; puis une liste numérotée
     de gestes à faire et de ce qui doit être ressenti/vu. -->

## Ce que cette vague change pour toi, en une phrase

Jusqu'ici, **rien ne t'aide à viser** : pas une ligne de repère, pas une
symétrie, pas une lettre. Après la vague 8, le canvas peut te rendre un
geste en 2, 4 ou 16 exemplaires pendant que tu le fais, te donner une
grille qui vit dans le monde (donc qui zoome avec lui), et accueillir du
texte.

## LE NEUTRE D'ABORD (à faire avant toute section)

Cette vague touche **le chemin d'ingestion du trait** (la symétrie et le
Drawing Assist s'insèrent entre ta main et le pixel). C'est la zone la plus
sensible du projet : la règle n°1 du CLAUDE.md, c'est la sensation. Le
neutre est donc **la** promesse de cette vague, pas une formalité.

1. **Tous les guides ÉTEINTS** (état par défaut au chargement), dessine
   2 minutes : trait, pression, départ lent, streamline, QuickShape, zoom,
   undo, calques. **RIEN** ne doit avoir changé depuis la vague 7. Si le
   trait « traîne » ou si la pression du premier trait diffère, on s'arrête.
2. Allume un guide, **éteins-le**, redessine : on doit revenir exactement
   au trait du point 1. Un guide éteint doit coûter zéro (pas une branche
   de plus dans la boucle, pas un objet de scène qui reste).
3. Recharge la page : les guides doivent revenir dans l'état où tu les as
   laissés, et **le document doit être intact** (leçon n°36).
4. **Point à cheval** (protocole gate-etape) : un trait qui traverse la
   frontière de deux cellules, avec un guide actif, ne doit montrer
   ni couture ni doublon.

## Les ARBITRAGES de la vague (dire oui / non / plus tard suffit)

<!-- Chaque tranche qui tranche en autonomie ajoute sa ligne ici, avec le
     numéro de la section qui la détaille. -->

Cinq décisions ont été prises en autonomie au cadrage (détail et chiffres :
`docs/vague8-tranches.md` §4). Elles sont **appliquées**, pas suspendues — tu
les juges à l'usage.

1. **La symétrie fabrique de VRAIS traits séparés** (décision A). Dessine un
   trait en symétrie verticale : tu obtiens **deux traits**, pas un objet lié.
   Conséquence directe à juger : **gommer un côté ne gomme PAS l'autre**, et le
   lasso peut n'attraper qu'une moitié. C'est la sémantique de Procreate, et
   c'est ce qui fait que toute la mécanique existante (gomme, découpe,
   transform, calques) marche sur les répliques sans exception. **À juger** :
   est-ce que tu attendais que les deux côtés restent solidaires ?
   ⚠️ Deuxième chose à sentir : en radial 8, **le lâcher fait 8× le travail de
   finalisation**. Le chiffre est mesuré au banc, mais c'est ton doigt qui juge.
2. **Les guides vivent dans le monde, pas sur l'écran** (décision B). Une grille
   posée à un endroit y **reste** : elle glisse et zoome avec le dessin, elle
   n'est pas collée à la fenêtre. **À juger** : c'est bien ce que tu veux ?
   (Procreate n'a pas le choix — son canevas est fixe. Nous, si.)
3. **La grille change de pas quand tu zoomes** (décision D). Un canvas infini
   n'a pas de « bonne » taille de grille : à un zoom, tes carreaux se touchent ;
   à un autre, il en reste un tous les trois écrans. La grille se comporte donc
   comme une **règle graduée** — les subdivisions apparaissent et disparaissent
   en fondu selon le zoom. **À juger** : est-ce que ça se sent naturel, ou est-ce
   que tu préfères un pas fixe que tu règles toi-même une fois pour toutes ?
4. **Le Drawing Assist projette DUR, et verrouille l'axe** (décision C). Ce
   n'est pas une attraction molle : le trait va sur la ligne. L'axe est choisi
   une fois, quand ton trait a dépassé ~8 px, puis il ne change plus jusqu'au
   lâcher — sinon un tracé qui hésite entre deux axes saute de l'un à l'autre.
   **À juger** : le verrou se sent-il comme une aide ou comme une contrainte ?
   ⚠️ C'est la seule chose de la vague qui **touche le chemin de ton trait**.
   Guides éteints, le neutre est prouvé bit-identique au banc — mais c'est ton
   ressenti qui tranche.
5. **Le texte arrive en CONTOUR d'abord, en PLEIN ensuite** (décision E). Le
   texte en contour est une vraie fonction de Procreate (attribut *Outline*), et
   chez nous il coûte presque rien : chaque contour de lettre devient un trait
   ordinaire, donc il zoome, se gomme, se sélectionne et s'exporte comme le
   reste. Le texte **plein** est une tranche à part, chiffrée. **À juger** :
   est-ce que le contour te suffit pour l'instant ?
   ⚠️ Contrainte de plateforme, dite d'avance : **aucun navigateur ne donne les
   contours d'une police système** (protection anti-fingerprinting). Seules les
   polices dont on a le fichier — celles qu'on embarque, plus celles que tu
   importes — sont disponibles en texte vectoriel. La liste sera donc courte, et
   ce n'est pas un oubli.

## Réserves dites franchement

<!-- Ce qui n'a PAS été fait, ou fait à moitié, avec le chiffre. -->

Trois réserves sont connues **avant** d'écrire la première ligne de code
(`docs/vague8-tranches.md` §5). Elles ne se découvriront pas au gate :

- **Les brosses texturées ne sont pas dans cette vague.** Grain *Moving*, Shape
  Source, Dual Brush : notre encre n'a **aucune coordonnée de texture** — elles
  valent zéro partout (`tessellate.ts:111`) et le shader du moteur n'a ni UV ni
  sampler (`chunks.ts:20-24`). Plus profond : une brosse Procreate est un
  **tampon répété**, notre trait est un **ruban continu**. C'est un second
  tessellateur, donc une vague à soi seule. **Seul le grain « Texturized »** est
  à notre portée (tranche 8.9) parce qu'il est fixe dans l'espace et se lit
  depuis la position, sans UV.
- **Le texte plein coûte 10 sites de code.** Dix endroits re-tessellisent un
  trait depuis ses points (liste exacte dans le plan) ; un texte rempli doit
  être reconnu par les dix, sinon il redevient faux au premier aller-retour de
  zoom — c'est très exactement la leçon n°66.
- **QuickShape est à 2 formes sur 6.** Aujourd'hui : ligne et ellipse
  (`quickshape.ts`). Procreate fait aussi arcs, poly-lignes, triangles et
  quadrilatères, plus un mode *Edit Shape* à nœuds. La tranche 8.6 le comble ;
  si le marathon la coupe, l'écart reste et il est chiffré.

---

<!-- SECTIONS DE TRANCHES — ajoutées au fil des commits -->

## Tranche 8.1 — Socle de guides + SYMÉTRIE V/H

**Ce qui est livré** : un bouton « Guides » dans la barre du haut (à côté des
Repères), un écran d'édition commun (mode, axe vertical / horizontal, couleur,
opacité, épaisseur, Réinitialiser), un **axe visible dans le monde** — il glisse
et zoome avec le dessin — et la **symétrie temps réel** : pendant que tu traces,
le miroir se dessine sous ta pointe ; au lâcher, tu as deux traits et **un seul
⌘Z** les retire tous les deux.

### Les gestes à jouer

1. **Le neutre, d'abord** (c'est la promesse de la vague). Ne touche à rien,
   dessine deux minutes : départ lent, pression, zoom, undo. Rien ne doit avoir
   changé depuis la vague 7. Au banc, les trois empreintes de référence sont
   revenues **au bit** (`?seed=1`, `?seed=8000`, `?seed=1&legacy=1`).
2. **Allume la symétrie** : bouton Guides → « Symétrie ». L'axe apparaît **au
   centre de ta vue** (pas au « centre du canevas » — il n'y en a pas) avec deux
   nœuds : **bleu** = déplacer, **vert** = tourner (⇧ = crans de 15°). Le bouton
   de la barre reste **allumé** tant qu'un guide est actif.
3. Trace à gauche de l'axe **en regardant la droite** : le miroir doit suivre ta
   pointe, pas apparaître au lâcher. C'est le point de ressenti n°1.
4. **⌘Z une fois** : les deux traits partent ensemble. **⇧⌘Z** : ils reviennent
   ensemble.
5. **Déplace l'axe** (nœud bleu) puis retrace : le miroir se fait autour du
   nouvel axe. **Tourne-le** (nœud vert) et trace en biais.
6. **Ferme l'écran d'édition** : l'axe reste visible, les nœuds disparaissent —
   et un posé à l'endroit exact du nœud **dessine** au lieu de saisir l'axe.
   C'est la garantie qui protège ton geste ; vérifie-la, elle est facile à voir.
7. **Trace À CHEVAL sur l'axe** : le trait et son miroir se croisent. Regarde la
   jonction au zoom de travail puis en zoomant fort (voir la réserve n°2).
8. **Gomme** (mode pixel) un côté : le trou se creuse **des deux côtés**, et un
   ⌘Z les rebouche tous les deux.
9. **Éteins** (« Aucun ») et redessine : retour exact au point 1.
10. **Recharge la page** : ton axe, sa couleur, son opacité et son épaisseur sont
    revenus. **Change de document** dans la Galerie : le nouveau n'hérite de rien
    ; reviens : ton axe est là.
11. **Exporte en PNG** avec l'axe allumé : **aucune trace de l'axe** dans
    l'image.

### Les arbitrages que j'ai pris seul

1. **La symétrie duplique aussi la GOMME.** Elle passe par le même chemin de
   finalisation que l'encre, et l'exclure aurait demandé une exception. À juger :
   veux-tu gommer en miroir par défaut ?
2. **Échap ferme l'éditeur, il n'éteint PAS le guide.** Un réflexe de fermeture
   de panneau ne doit pas faire perdre une symétrie qu'on vient de régler ;
   éteindre a son propre bouton, « Aucun », toujours visible en première place.
3. **Les nœuds n'existent que l'écran d'édition ouvert.** C'est ce qui rend
   impossible qu'un guide allumé vole un posé de pinceau — et ça se mesure
   (geste n°6). Le prix : pour déplacer l'axe, il faut rouvrir le panneau.
4. **L'axe naît au centre de la VUE**, pas au point (0, 0) : sur un canvas
   infini, zéro n'est pas un lieu (il se déplace à chaque rebasage d'origine).
5. **Les répliques ont des `order` CONSÉCUTIFS**, pas partagés. Elles ne sont pas
   deux morceaux d'un même trait (là, le partage est obligatoire — leçon n°61) :
   ce sont deux traits. Conséquence : là où un trait à cheval recouvre sa propre
   réplique, un **translucide s'assombrit** — comme dans Procreate.
6. **« Verticale » veut dire axe vertical**, donc miroir gauche/droite (le
   vocabulaire de Procreate). Le panneau l'écrit en toutes lettres parce que
   l'oreille comprend souvent l'inverse.

### Ce que le banc a mesuré (pour que tu saches quoi ne PAS re-chercher)

- **Neutre bit-identique**, guides éteints, 3 modes : `?seed=1` points
  `fd9235d8` / pixels `f752cbb1` / 7 231 px d'encre ; `?seed=8000` `add7494` /
  `4283bb5f` / 10 589 ; `?seed=1&legacy=1` `fd9235d8` / `3fe1a57a` / 7 230 —
  identiques aux valeurs mesurées AVANT le diff. Contre-preuve : la même sonde,
  géométrie décalée d'un pixel, rend `910f419b` / `954f4a2d` (elle sépare).
- **Miroir au pixel** (zones symétriques comparées après retournement) : 0 pixel
  s'écarte de plus d'**un échantillon MSAA** (écart max 64 = 255/4), en vertical
  comme en horizontal, à ×1, ×6 et ×40, et **après un aller-retour de zoom**
  (leçon n°66). Le résidu de bord — 146 px sur 22 800 en vertical, 72 en
  horizontal — est la grille d'échantillonnage du rasteriseur, qui n'est pas
  symétrique à l'intérieur d'un pixel.
- **Aperçu vif** : capture à MI-GESTE, la réplique est là, en miroir, et les deux
  meshes **partagent une seule géométrie** (une tessellation par frame, pas deux).
- **Les deux moteurs** (leçon n°27) : le même banc de miroir passe en chunké et
  en `?legacy=1`, au même chiffre (146 px de résidu de bord, 0 écart de forme).
- **Coût du lâcher** : médiane 0,2 ms sur document vide et **0,1 ms sur 100 000
  traits**, avec et sans symétrie — surcoût mesuré **0,0 ms** à N = 2. (Le mur
  n°5 du plan visait N = 8 : il reste à mesurer en 8.2.)
- **Rebasage d'origine flottante** : l'axe reste **à 0,000 px** de son ancre
  d'encre après un rebasage forcé. Contre-preuve (`shiftGuides` neutralisé dans
  le module servi par Vite) : l'axe part à **1,08 × 10¹² px**.
- **Point à cheval, symétrie active** : aucune couture (0 colonne vide) à ×1, ×6,
  ×40 ; pas de doublon (1 trait posé = 2 traits, jamais 3) ; aller-retour de zoom
  identique au pixel près.
- **Surligneur (brosse translucide)** : l'aperçu vif partage son filtre d'alpha
  entre l'original et sa réplique — mesuré, la densité d'encre est la même des
  deux côtés à **0,9 sur 255** près (110,5 contre 111,5 pendant le geste ;
  159,8 contre 160,7 après le lâcher).
- **Gomme en miroir** : 84 px d'encre de chaque côté avant, **0 et 0** après un
  seul coup de gomme à gauche ; un ⌘Z rebouche les deux (84 / 84).
- **Le résidu de bord, DISCRIMINÉ par son amplitude** (et non par son nombre).
  Antialiasing et erreur de géométrie ne se ressemblent pas : le premier donne
  des écarts faibles sur un liseré d’un pixel, le second des écarts SATURÉS sur
  des bandes continues. Mesuré sur le trait à cheval à ×1 / ×1,2 / ×1,7 / ×2 :
  écart **max 64 = 255/4 partout** (un échantillon MSAA), **zéro pixel saturé**,
  suites horizontales de 1 à 4 px, et **100 % des pixels fautifs bordent une
  arête**. C’est la signature de la composition, pas celle d’un décalage.
- **Une alerte levée puis CLASSÉE** : une première passe avait relevé 221 pixels
  saturés dans la bande centrale du banc de rebasage — signature parfaite d’une
  erreur de géométrie. C’était le banc : son trait d’ancrage était tracé AVANT
  d’allumer la symétrie, il n’avait donc légitimement pas de miroir, et la
  fenêtre le comptait comme une asymétrie. Ancre tracée sous symétrie : **0 pixel
  saturé, max 64, 8 px d’écart sur la bande** — et le miroir complet passe de
  « 221 écarts de forme » à **0**.
- **Par document** : aller-retour disque OK, bascule de document = réglages
  d'usine (jamais l'axe du précédent), retour = l'axe d'origine — et le PANNEAU
  suit (bouton éteint sur le document neuf, rallumé au retour, « Horizontale »
  re-cochée), ce qui n'était pas le cas avant le correctif d'une ligne écrit en
  mesurant.
- **Fichier `.encre`** : sans guide, manifeste **2 356 octets** — le même
  qu'avant la tranche, à la clef près (aucune clef `guides` écrite). Avec guide :
  2 468 octets.
- **Export PNG** : image **strictement identique** guide allumé ou éteint.

### Réserves dites franchement

1. **La symétrie ne connaît que V et H.** Quadrant, radial 8 et le mode
   *Rotational* sont la tranche 8.2 — l'émetteur les attend déjà (il consomme une
   LISTE de réflexions), mais ils ne sont pas livrés.
2. **Aucun raccourci clavier** n'est câblé pour les guides (le panneau et son
   bouton suffisent pour l'instant).
3. **Une réplique n'est PAS liée à son original** (c'est l'arbitrage n°1 de la
   vague, décision A) : si tu déplaces le trait de gauche au lasso, celui de
   droite ne bouge pas. C'est la sémantique de Procreate, et c'est ce qui fait
   que gomme, découpe, transform et calques marchent dessus sans exception —
   mais ça se voit à l'usage, et c'est à toi de dire si ça te va.
4. **Le nœud vert tourne l'axe, mais aucune lecture d'angle ne s'affiche**
   pendant la rotation (la 3E, elle, affiche l'angle en temps réel). Le panneau
   montre l'angle une fois le geste fini.

## Tranche 8.2 — Symétrie, modes complets

**Ce qui est livré** : les quatre modes du handbook — Verticale, Horizontale,
**Quadrant** (4 copies) et **Radial** (8 copies, quatre axes) — plus le toggle
**Rotationnel**. L'axe déplaçable et pivotable de la 8.1 vaut pour les quatre :
le nœud vert tourne **tout le faisceau**, donc la symétrie en biais marche
partout. Aucune ligne d'émetteur en plus : la 8.1 consommait déjà une LISTE, la
8.2 ne fait que l'allonger.

### Les gestes à jouer

1. **Quadrant** : trace un « L » dans un quadrant. Tu dois en voir quatre, et les
   deux d'en face doivent être **retournés** (c'est un miroir).
2. **Radial** : le même « L » donne huit copies en étoile. Regarde la jonction au
   centre : les huit se rejoignent sans trou ni bourrelet.
3. **Coche Rotationnel**, retrace : même nombre de copies, mais aucune n'est
   retournée — elles **tournent** toutes dans le même sens. C'est la différence
   qui se voit le mieux avec une lettre.
4. **Tourne le faisceau** (nœud vert) de ~30° en radial : les huit secteurs
   pivotent ensemble. ⇧ pour les crans de 15°.
5. **⌘Z une fois** après un coup en radial : les **huit** traits partent
   ensemble. ⇧⌘Z les rend.
6. **Le lâcher en radial** — c'est le point de ressenti de la tranche : au moment
   où tu lèves la pointe, le moteur finalise huit traits d'un coup. Mesuré à
   +0,2 ms sur 100 000 traits, mais **c'est ton doigt qui juge**.
7. **Rouvre un dessin fait en 8.1** (symétrie V ou H) : il doit s'ouvrir
   exactement comme tu l'avais laissé, sans rien dans la console.

### Les arbitrages que j'ai pris seul (suite de la 8.1)

7. **Rotationnel = le groupe CYCLIQUE de même ordre.** Le handbook décrit le
   toggle par « traits reflétés ET pivotés (retournement horizontal + vertical
   simultané) » — et un retournement H + V *est* un demi-tour. J'ai donc lu la
   phrase comme : le toggle remplace les réflexions par des rotations, à nombre
   de copies constant (2, 4, 8 des deux côtés). À juger sur un « L ».
8. **Conséquence assumée : en rotationnel, Verticale et Horizontale font la même
   chose** (le demi-tour), seule la ligne affichée diffère. Ce n'est pas un
   oubli — c'est ce que produit la lecture ci-dessus. Et comme deux boutons
   cliquables au même résultat sont une action morte non annoncée, **la note du
   panneau le DIT** sous la case Rotationnel. Pas de grisage : il ferait perdre
   le choix V/H au décochage.
9. **Les lignes du guide restent affichées en rotationnel.** Elles ne sont plus
   des miroirs, mais elles disent toujours où est le centre et où sont les
   secteurs. Procreate les garde aussi.
10. **Un seul angle pour tout le faisceau.** Le nœud vert tourne les quatre axes
    du radial ensemble ; on ne peut pas incliner un axe seul. C'est le modèle de
    Procreate (une rotation par guide).
11. **Le schéma persisté porte une VERSION** (`v: 2`). C'est ce qui permet à la
    garde de la leçon n°80 de rester utile : un document 8.1 auquel manque
    `rotational` est silencieux (le champ n'existait pas), un enregistrement qui
    se dit v:2 et à qui il manque est NOMMÉ.

### Ce que le banc a mesuré

- **Le compte, sur le document** : 2 / 2, 4 / 4, 8 / 8 dans les sept
  combinaisons mode × toggle, plus les deux cas en biais à 30°.
- **La preuve qui SÉPARE miroir et rotationnel** — un compte juste ne prouve pas
  un groupe juste. Profil angulaire de l'encre (360 secteurs d'un degré) autour
  du centre, comparé à lui-même tourné et à son propre reflet, sur un « L » (un
  glyphe symétrique ne prouverait rien) :

  | mode | ½ tour | ¼ tour | ⅛ tour | réflexion | témoin |
  |---|---|---|---|---|---|
  | Quadrant miroir | **0** | 1,72 | — | **0,005** | 1,33 |
  | Quadrant rotationnel | 0 | **0** | — | 1,72 | 2,00 |
  | Radial miroir | 0 | **0** | 0,45 | **0,072** | 1,45 |
  | Radial rotationnel | 0 | 0,002 | **0,11** | 0,45 | 1,45 |

  Lecture : en gras, l'invariance attendue du groupe ; à côté, la NON-invariance
  qui distingue l'autre groupe. Les zéros sont exacts quand la rotation est un
  multiple de 90° (elle envoie la grille de pixels sur elle-même) ; à 45° et sur
  les axes diagonaux le résidu est structurel — il reste 6 à 13 fois sous le
  témoin, et c'est cet écart qui fait la preuve, pas un seuil.
- **UN VRAI BUG TROUVÉ ICI, avant la garde** : ma première version composait les
  rotations du groupe miroir en `2π/n` au lieu de `2π/m` (m = nombre d'axes).
  Le quadrant tournait donc d'un quart de tour là où il fallait un demi : bon
  NOMBRE de copies, mauvaise PLACE. Invisible au compte, criant au profil
  (invariance par demi-tour à 0,86 au lieu de 0). Corrigé, re-mesuré à 0.
- **Symétrie en biais (30°)** : invariances tenues (½ tour 0,0006 en quadrant,
  ¼ tour 0,0003 en radial ; réflexion 0,04) et axes lus à 30,00°.
- **⌘Z unique en radial** : 1 → 9 traits → 1 → 9.
- **Le mur n°5 du plan, enfin mesuré à N = 8** : lâcher médian 0,2 ms sans
  symétrie contre **0,3 ms en radial sur document vide** et **0,4 ms sur 100 000
  traits** (surcoût +0,1 et +0,2 ms ; pire lâcher 1,0 ms). Coût par frame de
  l'aperçu vif : **0,1 ms, identique avec et sans** — les 7 répliques partagent
  la géométrie du ruban, donc une seule tessellation. Budget de 8,33 ms tenu.
- **Schéma additif** : un enregistrement 8.1 (sans `v`, sans `rotational`) se
  relit complet et **sans un mot en console** ; l'aller-retour 8.2 est exact,
  version comprise ; un enregistrement qui se dit v:2 sans `rotational` est
  NOMMÉ (la garde mord encore) ; le `.encre` n'écrit aucune clef sans guide, la
  porte complète avec, et la relit à l'import.
- **La conjugaison, vérifiée à CANEVAS TOURNÉ (15°)** — le seul contrôle
  empirique de ce chemin : à angle nul `R` est l'identité, et une transposition
  ou un signe inversé y resteraient invisibles. Canevas à 15°, symétrie V, axe
  donc OBLIQUE à l'écran (105°) : la matrice écran retombe sur cos/sin(2×105°) à
  1e-9 près, son déterminant vaut −1 (une réflexion conjuguée reste une
  réflexion), et le profil angulaire mesuré **PENDANT le geste** — c'est-à-dire
  l'aperçu vif, seul consommateur de cette matrice — est invariant par réflexion
  autour du bon axe (**0,038**) et pas autour des faux (**2,0** pour l'axe
  vertical comme pour un axe à +20°). L'encre définitive dit la même chose
  (0,037), et de retour à 0° la sonde colonne à colonne de la 8.1 repasse (0
  écart de forme, max 64).
- **Non-régression** : neutre bit-identique dans les 3 modes (`fd9235d8` /
  `f752cbb1` / 7 231 ; `add7494` / `4283bb5f` / 10 589 ; `fd9235d8` /
  `3fe1a57a` / 7 230) et le banc de miroir de la 8.1 rend **exactement** ses
  chiffres d'origine (146 px de résidu, écart max 64) — la matrice écran est
  passée à une conjugaison générale, et elle reste bit-identique à angle de
  canevas nul.

### Réserves dites franchement

1. **Le radial est fixé à 8 segments** (le chiffre du handbook). Le code n'a
   qu'une table à changer pour en accepter 6 ou 12, mais rien dans l'UI ne le
   propose et je n'ai rien mesuré à ces valeurs.
2. **Rien n'empêche de poser l'axe hors de l'écran** puis de dessiner : les
   répliques atterrissent alors loin de la vue. C'est cohérent (l'axe vit dans le
   monde) mais ça peut surprendre — à voir à l'usage avant d'inventer un garde.
3. **Le résidu de réflexion du radial (0,072)** est six fois meilleur que le cas
   rotationnel mais n'est pas nul : les copies produites par les axes DIAGONAUX
   sont rééchantillonnées par la grille de pixels, exactement comme la rotation
   de 45°. Sub-pixel, mais mesurable.

## Tranche 8.3 — Grille 2D, isométrique et points

**Ce qui est livré** : trois guides VISUELS de plus, tous branchés sur le socle
8.1 — **Grille** (deux familles de lignes), **Isométrique** (30°, 150° et la
verticale), **Points** (le quadrillage de carnet à points). Mêmes nœuds bleu et
vert, mêmes couleur / opacité / épaisseur, un réglage de **pas** en plus. Et la
seule vraie conception de la tranche : la **règle de décades**, qui fait qu'une
grille reste lisible du dézoom extrême au zoom profond.

**Rien ne cale les traits** : la grille est un guide pour l'œil. Le Drawing
Assist est la tranche 8.5.

### Les gestes à jouer

1. **Grille**, puis **zoome et dézoome à fond**, longtemps. La maille ne doit
   jamais devenir un mur de lignes ni disparaître : quand tu zoomes, une maille
   plus fine **apparaît en fondu** et prend le relais ; quand tu dézoomes, elle
   s'efface. C'est le point de ressenti de la tranche — dis-moi si la transition
   se voit ou si elle passe inaperçue. **Regarde en particulier l'instant du
   basculement** : les lignes fines changent d'intensité d'un coup (réserve n°1,
   chiffrée). Si ça se voit, il y a deux sorties et elles y sont écrites.
2. **Change le pas** (curseur) : tu changes la GRADUATION, pas la densité à
   l'écran. Un pas de 7 et un pas de 700 donnent la même lisibilité, à des
   graduations différentes.
3. **Isométrique** : trois familles à 30°, 150° et verticale. Tourne le faisceau
   au nœud vert et vérifie que les trois tournent ensemble.
4. **Points** : le carnet à points. Ils suivent la même règle de décades, sans
   subdivision (une décade de points de plus en ferait cent fois trop).
5. **Tourne le canevas** (deux doigts) avec une grille inclinée : les deux
   rotations se composent, la maille garde son espacement.
6. **Exporte en PNG** : aucune trace de la grille dans l'image.
7. **Rouvre un dessin fait en 8.1 ou 8.2** : il s'ouvre à l'identique, sans rien
   en console.

### Les arbitrages que j'ai pris seul (suite)

12. **Trois modes, un seul éditeur.** Grille, isométrique et points partagent le
    modèle, les nœuds, la persistance et le rendu du socle. Le seul réglage
    ajouté est le **pas**, commun aux trois.
13. **La bande lisible est [24, 240) px, pas [24, 160).** Le plan visait
    « ~24-160 px » ; avec des décades pures c'est **arithmétiquement
    impossible** — deux pas successifs sont dans un rapport 10, donc la plus
    petite bande garantie a un rapport 10. J'ai gardé les DÉCADES telles
    qu'écrites et ancré la bande sur le seuil bas du plan. C'est le **fondu** qui
    rattrape : au-delà de 120 px la subdivision monte, si bien que la densité
    PERÇUE reste entre 24 et 120 px. À la bascule, **l'ENSEMBLE des lignes est
    continu** — les fines deviennent les principales, au même endroit, sans
    qu'aucune n'apparaisse ni ne disparaisse. **Leur ALPHA, lui, saute** : voir
    la réserve n°4, c'est un point à juger à l'œil.
14. **L'isométrique est à 30° / 150° / verticale.** Le handbook hésite
    (« typiquement 0°/±30° ou 120° ») ; j'ai pris la convention du dessin
    technique — deux axes à ±30° de l'horizontale plus la verticale.
15. **Les points n'ont pas de subdivision.** Un point coûte plus qu'un segment,
    et une décade de plus multiplierait leur nombre par cent. Ils sautent
    directement d'une décade à l'autre.
16. **Le pas est une LONGUEUR, pas un lieu.** Il ne participe donc pas au
    rebasage d'origine flottante — seule l'ancre le fait, et elle le faisait
    déjà. Prouvé au banc plutôt que raisonné.

### Ce que le banc a mesuré

- **La borne est une IDENTITÉ, pas une observation** (démonstration de la garde,
  reportée ici parce qu'elle vaut mieux que mes onze paliers) : le `ceil` du
  calcul de `k` donne `pasEcran ∈ [24, 240)` **exactement**, quelles que soient
  la valeur du pas et celle du zoom ; la maille la plus fine jamais dessinée
  mesure **12 px** (le seuil du fondu) ; et une entrée dégénérée (pas nul, zoom
  nul ou non fini) ne produit **aucune ligne** au lieu d'une boucle infinie.
- **La règle de décades, sur onze paliers de ×0,001 à ×10⁹** : l'espacement
  écran ne quitte JAMAIS la bande — 100, 100, 100, 35, 100, 32, 120, 100, 100,
  100, 100 px — et le nombre de lignes dessinées reste entre **18 et 66** sur
  douze ordres de grandeur de zoom. La borne n'est pas un plafond : elle est une
  conséquence de la règle.
- **Le pixel confirme le modèle** : l'espacement RE-MESURÉ sur les pixels (pics
  d'encre d'une rangée extraite) vaut celui annoncé à chaque palier. Un modèle
  juste et un rendu à côté auraient donné la même première grandeur.
- **Coût plein écran**, pire configuration (isométrique, subdivision en plein
  fondu, **219 lignes**) : frame médiane **0,3 ms**, pire **0,7 ms** ; le tracé
  de l'overlay lui-même **0,1 ms** en médiane. Budget de 8,33 ms tenu 12 fois.
- **Grille tournée sous canevas tourné** : grille à 20°, canevas à 15°, les deux
  se composent, 28 lignes, espacement toujours dans la bande.
- **Rebasage** : l'écart entre l'ancre du guide et l'origine d'un trait est
  **invariant** (8 → 8), et la ligne de grille reste **à 1 px** de son encre.
  Contre-preuve (`shiftGuides` neutralisé) : l'écart part à 9 × 10¹¹ et la ligne
  s'éloigne de **51 px** de son encre.
- **Hors export** : image PNG identique, grille allumée ou éteinte.
- **Persistance additive** : un document 8.1 (sans `v`) ET un document 8.2
  (v:2, sans `pas`) s'ouvrent complets et **en silence** ; l'aller-retour 8.3
  est exact ; un enregistrement qui se dit de la version courante et à qui il
  manque un champ est toujours NOMMÉ.
- **Non-régression** : neutre bit-identique dans les 3 modes.

### Réserves dites franchement

1. **LE POP D'ALPHA AU FRANCHISSEMENT DE DÉCADE — corrigé ici, parce que je
   l'avais d'abord écrit faux.** J'ai affirmé que la transition était « continue
   par construction ». C'est vrai de l'ENSEMBLE des lignes ; c'est FAUX de leur
   alpha. Mesuré à la frontière (zoom 2,3999 → 2,4000) : les lignes fines
   passent de **0,600 à 1,000 en une frame**, soit neuf lignes sur dix qui
   changent d'intensité d'un coup. La raison est arithmétique : la bascule tombe
   là où le fondu est à son MAXIMUM, et le fin est peint à 0,6 × l'opacité — il
   ne peut pas rejoindre le 1,0 du principal.
   **À juger au gate** : ce pop se voit-il en zoomant lentement ? Si oui, deux
   sorties, et il faut choisir : (a) **déplacer la bascule** au bas du fondu
   (le pop change d'endroit, il ne disparaît pas) ; (b) **faire fondre le
   principal aussi** — un vrai fondu croisé, qui est une décision de CONCEPTION
   (la grille n'aurait plus jamais de lignes à pleine opacité pendant la
   transition). Rien n'a été changé cette nuit : c'est un survol de guide, ça se
   juge à l'œil et pas au banc.
2. **Deux faux diagnostics, de moi, corrigés en cours de route** — je les écris
   parce qu'ils disent où mes bancs peuvent mentir. (a) La première sonde de
   grille se posait sur la rangée `y = 400`, qui **est** une ligne horizontale du
   guide : elle lisait « tout encré », ne trouvait aucun pic, et j'en ai conclu
   que la grille lavait l'écran. Le rendu était juste depuis le début. (b) La
   première sonde de rebasage utilisait un pas de 100 alors que le décalage
   valait 0,9 × 10¹² — un multiple EXACT du pas : la grille sabotée retombait sur
   les mêmes lignes et la sonde disait « stable » dans les deux bras.
3. **Pas de snap** : c'est la 8.5, et c'est voulu (le plan sépare le guide et
   l'assist pour que le gate reste décidable).
4. **Le nombre de lignes n'a pas de plafond dur.** Il est borné par la règle, pas
   par un garde — un plafond jamais atteint serait un chemin non exercé. Si un
   jour un réglage extrême le faisait exploser, ça se verrait au coût, pas à un
   refus silencieux.

## Tranche 8.4 — Perspective 1, 2 et 3 points

**Ce qui est livré** : le mode **Perspective**. Tu **touches le canevas** pour
poser un point de fuite (trois au maximum), tu touches un nœud pour le déplacer,
et le bouton du panneau retire celui qui est sélectionné. Depuis chaque point,
un faisceau de fuyantes ; entre les points, la **ligne d'horizon**, peinte plus
franche pour qu'elle se distingue du faisceau.

**Nouveauté de grammaire** : c'est le premier endroit du projet où *taper pose
quelque chose*. Le panneau le dit en toutes lettres, et l'état vide est nommé.
Comme les nœuds des autres guides, ça n'existe que l'écran d'édition OUVERT :
un guide de perspective simplement allumé ne peut pas voler un posé de pinceau.

### Les gestes à jouer

1. **Ouvre l'éditeur, touche l'écran** : un point de fuite apparaît, les fuyantes
   avec. Touche ailleurs : un deuxième, et **l'horizon** se tend entre les deux.
   Un troisième : c'est le point vertical, il vit hors de l'horizon.
2. **Pose un point près du bord, puis regarde loin de lui** : les fuyantes
   doivent rester lisibles sans jamais s'entasser. Zoome et dézoome : un faisceau
   radial ne change pas avec le zoom, la densité doit donc rester **identique**.
3. **Glisse un nœud** : tout le faisceau suit. **Retire** un point : il disparaît
   avec ses rayons.
4. **Un quatrième tap** : refusé, et le refus se **dit** (trois au maximum).
5. **Ferme l'éditeur** : les nœuds disparaissent, les fuyantes restent, et un
   posé sur l'ancien nœud **dessine** au lieu de déplacer le point.
6. **Tourne le canevas** : le faisceau suit la rotation.
7. **Exporte** : aucune fuyante dans l'image.

### Les arbitrages que j'ai pris seul (suite)

17. **Densité angulaire BINAIRE, pas décimale.** Subdiviser un éventail, c'est
    glisser un rayon entre deux : le facteur naturel est 2. Et il y a mieux que
    « naturel » — comme le rapport de la bande lisible (2) est ÉGAL au rapport de
    subdivision (2), le fondu du niveau fin atteint 1 pile au moment où il devient
    le niveau principal : **le franchissement est continu en alpha comme en
    ensemble**. C'est précisément ce que la règle de décades de la grille ne peut
    pas offrir (réserve n°1 de la 8.3) — et ça indique la sortie si son pop te
    gêne : passer la grille en ×2.
    ⚠️ **Cette phrase a été FAUSSE pendant une passe, et la garde l'a démontrée
    par une identité** : mon seuil de fondu exigeait un espacement supérieur à
    48 px alors que le calcul le place toujours dans (24 ; 48]. Le niveau fin ne
    pouvait donc JAMAIS s'allumer — 2 000 000 d'échantillons à alpha 0 — et au
    franchissement les rayons doublaient d'un coup à pleine opacité, très
    exactement le pop que j'affirmais ne pas avoir. Seuil corrigé à 12 (la
    moitié, comme la grille) ; la continuité est maintenant MESURÉE.
18. **Le point à l'infini est une BRANCHE, pas un accident.** Au-delà d'une
    distance où l'éventail ne se distingue plus d'un peigne, les rayons
    deviennent des parallèles par le même code que les familles de la grille.
    Le calcul général resterait exact bien au-delà — c'est la sémantique qu'on
    rend visible, et le banc l'exerce (sinon ce serait un chemin mort).
19. **L'horizon se DÉDUIT, il ne se règle pas.** Un point : l'horizontale qui le
    porte. Deux ou trois : la droite qui joint les deux premiers. Procreate laisse
    glisser la ligne d'horizon elle-même ; je ne l'ai pas fait — un horizon qui
    contredirait ses points de fuite serait une figure fausse.
20. **Retirer un point se fait au bouton, en un clic**, sur le point sélectionné
    (pas de confirmation en deux temps : reposer un point coûte un tap).
21. **La sélection n'est pas persistée.** C'est une intention d'édition, pas une
    propriété du dessin : rouvrir un document avec un point présélectionné serait
    un état sans cause.

### Ce que le banc a mesuré

- **LA CONVERGENCE, prouvée sur les PIXELS** — la grandeur qui sépare une
  perspective d'un éventail quelconque. On relève les rayons sur deux lignes de
  balayage éloignées, et pour chacun on prédit sa position sur la seconde **en
  passant par le point de fuite**. Sur quatre positions de point (à gauche, à
  droite, en bas, en diagonale, toutes HORS écran) : **27/27, 15/15, 37/37 et
  7/7 convergent, zéro raté**, écart maximal **0,28 à 0,39 px**.
- **L'HORIZON** : à un point, le pic mesuré à sa position porte une masse d'encre
  de **3 444 contre 210** pour un rayon ordinaire (il porte l'horizon ET le rayon
  d'angle nul). À deux points, il est trouvé sur **deux colonnes** aux positions
  prédites (319,8 pour 320 attendu ; 389,2 pour 390) — donc à la bonne pente.
- **Le point à l'infini** : la branche est **prise** (régime lu : `parallele`) et
  les 29 rayons ont un écart angulaire de **0,0000°**.
- **Densité bornée** : **29 rayons à tous les zooms** de ×0,001 à ×10⁹ — un
  faisceau radial est invariant par zoom, et le code le reflète au lieu de le
  subir.
- **Édition** : le tap pose sans jamais créer de trait (0 trait sur les trois
  poses) ; le glissement suit au pixel (580, 260 demandés, 580, 260 obtenus) ; la
  suppression vide le faisceau (0 point, 0 ligne).
- **Canevas tourné 15°** : 24 rayons convergent, zéro raté, écart max 0,5 px.
- **Rebasage** : l'écart entre le point de fuite et l'encre est **invariant**
  (−892, −292 avant et après). Contre-preuve (`shiftGuides` neutralisé) : il part
  à **9 × 10¹¹** et le point s'en va à 1,08 × 10¹² px de l'écran.
- **LE FRANCHISSEMENT DE k, au pixel** (le défaut ci-dessus une fois corrigé) :
  de part et d'autre du seuil (distances 732 et 735 px), la colonne d'écran rend
  **les 21 mêmes pics**, décalés d'au plus 1,07 px, avec un rapport de masse
  d'encre de 1,20 au pire. Le nombre de rayons émis passe de 84 à 82 — il ne
  double plus. TÉMOIN : deux distances éloignées donnent 11,34 px et 5,87× sur la
  même sonde, qui sait donc voir une différence quand il y en a une.
- **Un seuil de VISIBILITÉ** : un niveau dont l'alpha PEINT tombe sous 1/255
  n'est plus tracé. Sans lui, juste après le franchissement, le niveau fin
  repartait à alpha 0,0017 et DOUBLAIT le nombre de rayons (84 → 164) pour une
  image identique. Le résidu du seuil est nommé plutôt qu'enjolivé : il coupe au
  plus **un niveau sur 255** (0,39 %), pas « l'invisible » — l'invisibilité
  stricte commencerait à 0,5/255, et y descendre paierait deux fois plus de
  rayons pour au mieux un niveau de gris.
- **La re-mesure de la garde, plus forte que la mienne** : au palier k = 3 → 4 en
  tour complet, **384 rayons de part et d'autre** et un alpha peint de
  **0,55000 identique** — pas seulement continu, ÉGAL. La réapparition du niveau
  fin se fait par 384 rayons entrant chacun à **1,000 niveau 8 bits pile**. Et
  comme le seuil porte sur l'alpha PEINT, un guide à faible opacité voit son
  niveau fin réapparaître plus tard : c'est le comportement juste, et il est dit.
- **Coût, et le lot de `stroke()`** — mesuré sur le cas NOMINAL du geste, un
  point de fuite DANS le viewport (celui que le tap produit) :

  | cas | rayons | avant le lot | après le lot |
  |---|---|---|---|
  | 1 point au centre | 25 | 0,1 / 0,1 ms | 0,0 / 0,1 ms |
  | 1 point près d'un coin | 193 | 0,1 / 0,3 ms | 0,0 / 0,2 ms |
  | 3 points dedans | 481 | **0,4 / 0,6 ms** | **0,1 / 0,2 ms** |
  | 3 points mêlés | 386 | 0,3 / 0,4 ms | 0,1 / 0,2 ms |

  (médiane / pire, redessins forcés). Le rendu est identique dans les quatre cas
  — même nombre de pixels encrés sur une rangée témoin — donc le lot ne remplit
  AUCUN secteur, malgré des rayons concourants.
- **Persistance additive** : les documents 8.1 (sans `v`), 8.2 (v:2) et 8.3 (v:3)
  s'ouvrent tous complets et **en silence** ; l'aller-retour 8.4 est exact ; la
  garde nomme toujours un champ manquant dans un enregistrement qui se dit de la
  version courante.
- **Non-régression** : neutre bit-identique dans les 3 modes.

### Réserves dites franchement

1. **QUATRE sondes fausses avant la bonne, toutes de moi.** La quatrième est la
   plus instructive : après le correctif du fondu, une position sur quatre
   montrait « 9 rayons qui ne convergent pas ». Ce n'était pas la géométrie —
   mon détecteur de pics coupait à alpha 20, et le niveau fin y était peint à
   **22/255**. Il le captait donc de façon instable d'une rangée à l'autre, et
   chaque capture manquée se lisait comme un écart d'exactement un pas (≈ 12 px).
   Seuil de détection remonté à 60, au-dessus du niveau fin : **37 rayons sur 37
   convergent, zéro raté**, écart max 0,39 px. Une sonde dont le seuil tombe sur
   la grandeur qu'elle mesure ne mesure rien.
2. **Trois autres sondes fausses avant la bonne.** (a) J'ai d'abord lu
   les rayons sur des **rangées horizontales** alors qu'un point de fuite latéral
   produit des fuyantes quasi horizontales : la sonde les prenait en biais et n'en
   voyait que 2 sur 40. Corrigé en choisissant l'axe de balayage
   **perpendiculaire** au faisceau. (b) J'ai mesuré la convergence avec **trois**
   points posés : les trois faisceaux se mêlent, aucun rayon n'est attribuable, et
   les « 47 ratés » étaient les rayons des autres points. Corrigé en mesurant un
   point à la fois. (c) J'ai cherché l'horizon comme « le pic le plus large » au
   milieu de l'écran, là où les rayons fusionnent en taches de 17 px : le plus
   large était un paquet de rayons. Corrigé en le mesurant là où il est seul de
   son espèce.
3. **L'horizon ne se déplace pas indépendamment** (arbitrage n°19) : si tu veux
   le bouger, tu bouges les points de fuite.
4. **Pas de snap** : c'est la 8.5.
5. **Aucun test au STYLET réel**, comme tout le reste de la vague : le tap de
   pose est joué en événements synthétiques. Et rien n'a été essayé au TACTILE :
   poser un point de fuite du doigt pendant qu'un autre doigt navigue est un cas
   que je n'ai pas exercé.
6. **Coordonnées non finies** : un point de fuite dont la projection écran
   partirait à l'infini (coordonnées monde absurdes) tombe dans la branche du
   point à l'infini et n'y trace qu'une seule ligne. C'est inoffensif et borné,
   mais ce n'est pas un cas que le relecteur devine — il est écrit ici.

## Tranche 8.5 — Drawing Assist

**Ce qui est livré** : les tracés d'un calque peuvent se **caler sur le guide**.
Les huit premiers pixels du geste choisissent la direction, la suite y reste —
la « règle invisible » du handbook. L'assistance est **par calque** (pastille
**A** sur la rangée, interrupteur dans le panneau guides), et allumer
l'assistance **réactive le dernier guide utilisé** si tu l'avais éteint.

⚠️ **C'est la seule tranche de la vague qui touche le chemin de ton trait.**
Guides éteints, le neutre est prouvé bit-identique — mais c'est ta main qui juge.

### Les gestes à jouer

1. **Le neutre, encore et d'abord.** Sans assistance, dessine deux minutes :
   départ lent, pression, virages, QuickShape. Rien ne doit avoir bougé. Au banc,
   les trois empreintes sont revenues au bit, et le témoin (géométrie décalée
   d'un pixel) les fait bouger — la sonde n'est pas aveugle.
2. **Grille + assistance** : trace en biais. Le trait doit **partir libre** puis
   se coller à l'horizontale ou à la verticale. Sens-tu le moment où il se cale ?
   Est-ce que 8 px est le bon endroit pour ça ?
3. **Tourne en plein trait** : commence horizontal, puis vire à 60°. Le trait doit
   **rester droit** — c'est le verrou. Est-ce une aide ou une prison ?
4. **Perspective + assistance** : trace vers le point de fuite, puis n'importe
   comment. Le trait suit la fuyante qui passe par ton point de départ.
5. **Deux calques** : l'un assisté, l'autre non. Le même geste doit donner un
   trait calé sur l'un, libre sur l'autre. La pastille **A** dit lequel est
   lequel, et un clic dessus la retire.
6. **Gomme sous assistance** : elle se cale aussi (c'est une brosse ici).
7. **⌘Z** sur un trait assisté : un seul coup.

### Les arbitrages que j'ai pris seul (suite)

22. **L'assistance ne s'applique PAS à la symétrie.** Le handbook range deux
    choses sous le même mot : « projeter sur la géométrie du guide
    (grille/iso/perspective) **ou** générer les répliques (symétrie) ». La
    symétrie n'est donc pas snappée — elle réplique, ce que la 8.1 fait déjà.
    **Divergence assumée qui reste** : chez Procreate, la réplication elle-même
    est conditionnée au calque assisté (un calque non assisté échappe à la
    symétrie). Chez nous elle s'applique partout depuis la 8.1. Le rendre
    conditionnel changerait la sémantique de deux tranches déjà livrées ; je ne
    l'ai pas fait cette nuit. **À juger** : veux-tu qu'un calque puisse échapper
    à la symétrie ?
23. **La règle est posée par le POSÉ, pas par la ligne de guide la plus proche.**
    On dessine là où on a commencé, dans la direction du guide. Snapper aussi sur
    la ligne la plus proche téléporterait le premier pixel du trait.
24. **Projection DURE, pas attraction molle** (décision C du plan). Le handbook
    dit ailleurs que le guidage est « optionnel, non contraignant » — les deux
    lectures existent, le plan a tranché pour la règle invisible. Si tu préfères
    une aimantation qu'on peut forcer, c'est une décision de gate.
25. **La gomme est contrainte elle aussi.** Elle passe par la même ingestion, et
    une règle qui vaudrait pour l'encre mais pas pour la gomme serait une
    surprise de plus à retenir.
26. **Allumer l'assistance sans guide réactive le dernier utilisé** (le raccourci
    du handbook). Si le document n'en a jamais eu, l'assistance **refuse en le
    disant** — un drapeau qui s'allume sans rien changer est indiscernable d'un
    bug (leçon n°64).

### Ce que le banc a mesuré

- **Le neutre, en trois modes** : `fd9235d8` / `f752cbb1` / 7 231 ; `add7494` /
  `4283bb5f` / 10 589 ; `fd9235d8` / `3fe1a57a` / 7 230 — identiques à toutes les
  tranches précédentes. CONTRE-PREUVE : le témoin rend `910f419b` / `954f4a2d`.
- **La contrainte se mesure sur les POINTS STOCKÉS, pas sur les pixels** : un
  post-traitement du trait fini donnerait la même image et une autre vérité.
  Geste à 30° sous grille : le trait stocké est à **0,00°** (la famille
  horizontale) et le résidu perpendiculaire de ses 39 points d'après le verrou
  vaut **0,000 px**.
- **LE VERROU, prouvé par ses deux populations** : les **6 points d'avant 8 px**
  s'écartent de la droite finale de **3,46 px au maximum** — c'est-à-dire libres,
  et très exactement les 8 × sin(30°) = 4 px que la géométrie prédit — tandis que
  les 39 suivants sont à 0,000. Un banc qui n'aurait mesuré que la seconde
  population ne distinguerait pas « verrou après 8 px » de « snap dès le premier
  point ».
- **Le verrou TIENT** : un trait qui part horizontal puis vire à 60° reste à
  **0,00°**, résidu 0,000 sur ses 41 points.
- **Perspective** : le trait stocké pointe à **−0,67°**, exactement l'angle de la
  fuyante qui passe par le posé (−0,67° calculé depuis le point de fuite).
- **Par calque** : le même geste donne **0,00°** sur le calque assisté et
  **29,97°** sur le calque libre — deux résultats, une seule main.
- **LES QUATRE QUADRANTS, dont celui qui a révélé un vrai bug.** Mon premier banc
  tirait à +30°, +60° et −0,67° : trois gestes de la moitié où `atan2` rend un
  angle POSITIF. La garde y a trouvé une faute que je ne pouvais donc pas voir —
  en JS le reste garde le signe du dividende, et mon écart angulaire devenait
  NÉGATIF pour un geste vers la GAUCHE EN MONTANT, ce qui le faisait gagner
  d'office. **Un trait quasi horizontal se calait alors sur la VERTICALE.**
  Correctif d'une ligne (valeur absolue AVANT le modulo), puis un banc dédié aux
  quatre quadrants : **13 cas sur 13** choisissent la bonne famille (vérifiée par
  une réimplémentation indépendante du choix, en Node) et sortent droits.
  CONTRE-PREUVE : avec l'ancienne ligne, ce même banc rend **5 cas faux sur 13**,
  dont le geste à −174,29° qui part à la verticale.
- **COÛT PAR ÉVÉNEMENT** (rafale de 240 `pointermove`, cinq répétitions,
  médiane) : **4,17 µs par événement assistance ÉTEINTE, 5,00 µs ALLUMÉE**, soit
  **0,83 µs de surcoût** — de l'ordre de la microseconde, comme le budget le
  demandait. (Une première série avait rendu 4,58 des deux côtés : le surcoût est
  au bord de la résolution du chronomètre, deux séries l'encadrent entre 0 et
  0,9 µs.)
- **Gomme sous assistance** : contrainte, résidu 0,000. **⌘Z** : un seul coup
  retire le trait assisté.

### Réserves dites franchement

1. **QUICKSHAPE ÉTEINT L'ASSISTANCE EN PLEIN GESTE, ET NE LE DIT PAS.** Mesuré,
   et c'est la divergence la plus concrète de la tranche : le même geste rend un
   trait à **0,00°** (contraint) sans QuickShape, et à **47,98°** si on laisse la
   pointe s'immobiliser puis qu'on tire ailleurs — la forme cristallisée suit la
   pointe, plus le guide. Il n'y a NI corruption NI incohérence (le trait sort
   droit, 0,000 px de résidu, la passation entre les deux mécanismes est nette) ;
   c'est la RÈGLE qui disparaît en silence. Procreate, lui, garde la règle
   pendant l'édition de la forme. Pas corrigé cette nuit : c'est un arbitrage de
   comportement, pas un défaut mécanique. **À juger** : veux-tu que la forme
   parfaite reste calée sur le guide ?
2. **La prédiction, elle, compose par CONSTRUCTION** : elle est nourrie du point
   déjà snappé (la place que le plan lui donne), donc son extrapolation reste sur
   la droite — prolonger des points alignés donne un point aligné.
3. **Le seuil de 8 px est en pixels ÉCRAN**, donc il ne dépend pas du zoom : au
   zoom ×40, 8 px d'écran font 0,2 px de monde. C'est cohérent (le geste est une
   grandeur d'écran) mais ça veut dire qu'au zoom profond la zone libre est
   minuscule en unités de dessin.
4. **L'assistance ne se voit pas AVANT de dessiner.** Rien ne montre la droite
   qui sera choisie tant que le geste n'a pas commencé — Procreate non plus, mais
   c'est un candidat d'amélioration si le verrou surprend.
5. **Aucun test au stylet réel ni au tactile.**
6. **Un résidu ANTÉRIEUR à cette tranche, relevé par la garde en la vérifiant**
   (`nav.ts:583`) : un second pointeur combiné à Espace, à la molette ou à la
   touche R pendant un trait passe par `panDirect`, hors du gel de caméra. Ce
   n'est pas la 8.5 qui l'introduit et c'est plus large qu'elle — l'assistance
   suppose la caméra gelée pendant le geste, et elle l'est par tous les chemins
   ordinaires (prouvé par la garde). Consigné ici pour ne pas être redécouvert.

## Tranche 8.6 — QuickShape : quatre formes de plus (parité partielle)

**Ce qui est livré** : QuickShape passait 2 formes sur 6 ; il en fait **6 sur 6**.
Aux lignes et aux ellipses s'ajoutent le **triangle**, le **quadrilatère**, la
**poly-ligne** et l'**arc**. Après cristallisation, toutes s'ajustent au
glissement (agrandir/rétrécir) et tournent sous ⇧, comme l'ellipse le faisait.

**Ce qui n'est PAS livré, et pourquoi** : la contrainte au second doigt (et ses
crans de 15°, qui sont le même geste dans le handbook) et le mode **Edit Shape**
à nœuds. Les raisons sont au bas de cette section, avec ce qu'elles coûtent.

### Les gestes à jouer

1. **Trace un triangle** d'un seul trait, referme-le, et garde la pointe posée :
   il doit devenir parfait. Pareil pour un **rectangle**, un **zigzag** (deux
   segments = poly-ligne) et un **arc de cercle**.
2. **Le rectangle est le cas intéressant** : avant cette tranche, il se
   cristallisait en **ovale** (mesuré : un rectangle passe le test d'ellipse à
   0,17 pour un seuil de 0,18). Vérifie qu'il donne bien un quadrilatère.
3. **Ligne et ellipse doivent être exactement comme avant.** Au banc, l'empreinte
   de leurs points stockés est identique au bit des deux côtés du diff.
4. **Un gribouillis ne doit RIEN cristalliser** — maintiens la pointe après un
   griffonnage : le trait doit rester tel quel.
5. **Après cristallisation, glisse** : la forme grandit et rétrécit. **⇧ +
   glisse** : elle tourne. Relâche : le trait est posé.

### Les arbitrages que j'ai pris seul (suite)

27. **UNE détection pour trois formes.** Triangle, quadrilatère et poly-ligne
    sortent du même calcul — le tracé est simplifié (Douglas-Peucker), puis classé
    par son nombre de coins et sa fermeture. Trois détecteurs séparés auraient
    été trois seuils à tenir d'accord pour une seule question.
28. **Le test de polygone fermé passe AVANT celui de l'ellipse**, et c'est un
    correctif : le rectangle-pris-pour-un-ovale est un défaut **pré-existant**.
    Le corriger en durcissant le seuil de l'ellipse aurait risqué de refuser de
    vraies ellipses ; le corriger par l'ORDRE ne coûte rien, parce que les deux
    tests ne se disputent que les formes à 3 ou 4 coins nets (une ellipse à la
    main rend ~8 sommets à cette tolérance).
29. **Les nouvelles formes s'éditent par une SIMILITUDE** (échelle + rotation
    autour du centroïde), pas par des poignées propres. Un triangle et un arc
    n'ont pas d'axes à étirer ; l'étirement non uniforme appartient au mode Edit
    Shape, qui est la part reportée.
30. **Aucun genre de géométrie nouveau ne descend dans le moteur** : une forme
    cristallisée est un trait de points ordinaires, comme la ligne et l'ellipse
    depuis la vague 4. Rien à ajouter aux dix sites qui re-tessellisent.

**La leçon du défaut pré-existant** (formulation de la garde, à verser au
registre) : *un classifieur à UNE SEULE classe n'en est pas un — le test
d'ellipse absorbait tout ce qui se referme, son seuil n'avait jamais été éprouvé
contre la classe qui n'existait pas encore ; le correctif juste n'est pas un
seuil, c'est une alternative.*

### Ce que le banc a mesuré

- **Les six formes, chacune sur son geste** : ligne → `line`, ellipse →
  `ellipse`, triangle → `poly:triangle`, rectangle → `poly:quad`, zigzag →
  `poly:polyline`, arc → `arc`. C'est le DÉTECTEUR qui le dit (lecture d'état),
  pas le banc qui reconnaît une forme après coup.
- **CONTRE-PREUVE** : un gribouillis ne cristallise rien (`null`), et son trait
  sort avec une empreinte **identique** à celle d'avant le diff.
- **NON-RÉGRESSION AU BIT** : empreintes des points stockés, A/B au `git stash` —
  ligne `aaa832df` avant et après, ellipse `a2c371d9` avant et après, gribouillis
  `ceb3d27e` avant et après. Les quatre nouvelles formes changent, évidemment :
  c'est ce qu'on a ajouté.
- **Le quadrilatère AVANT le diff rendait l'empreinte de l'ellipse** — la preuve
  chiffrée que le défaut décrit au geste n°2 existait bien.
- **NUANCE de formulation, à ne pas lire de travers** : « ligne et ellipse
  inchangées » est vrai du **CODE** (mêmes tests, mêmes seuils, mêmes premières
  places), pas du **COMPORTEMENT** dans tous les cas. Une forme fermée à 4 ou 5
  coins nets qui atteignait le test d'ellipse ne l'atteint plus — c'est
  exactement l'OBJET du correctif, et c'est pour ça que le rectangle change de
  résultat. Les deux affirmations ne doivent pas se prendre l'une pour l'autre.
- **CE QUE COÛTE LA DÉTECTION** (module servi par Vite, paquets de 50 appels
  chronométrés — `performance.now` est grossi à 0,1 ms dans la page) : un tracé
  fermé qui échoue partout, 141 points, **0,040 ms** médiane ; un arc de 500
  points, **0,044 ms**. La simplification ne tourne plus qu'UNE fois par appel —
  contre-preuve en remettant le double appel dans le module servi (jamais dans le
  dépôt) : **0,070 ms**, soit 43 % de plus, et le chemin ouvert ne bouge pas
  (1,68 contre 1,65 ms), donc la mesure regarde bien le bon endroit.
- **LE PIRE CAS, écrit plutôt que découvert** : Douglas-Peucker est quadratique
  quand ses coupes sont déséquilibrées ET que presque tous les sommets sont
  gardés. Construit : un zigzag de **500 points** d'amplitude 30 px dans une
  boîte de 100 px (tolérance au plancher, 6) → **1,68 ms** médiane, 1,80 ms au
  pire ; la garde en a construit un plus méchant encore (escalier 500 points,
  **2,506 ms**). Ce coût est payé **UNE fois par trait**, pendant un maintien où
  rien ne bouge : il ne peut pas produire de saccade, seulement retarder de 2 ms
  l'instant où la forme se fige.
- **Neutre** : bit-identique dans les 3 modes.

### Réserves dites franchement

1. **LE SECOND DOIGT N'EST PAS LIVRÉ** (contrainte cercle/carré/équilatéral et
   crans de 15° — c'est **un seul geste** dans le handbook : « second doigt
   pendant le glissement »). La raison n'est pas le temps : ce geste entre en
   collision frontale avec la grammaire à deux doigts déjà livrée — pincement =
   zoom, tap deux doigts = annuler (`nav.ts`). Poser un second doigt pendant une
   cristallisation devient un TROISIÈME sens, et l'arbitrer touche le fichier le
   plus sensible du projet pour le ressenti. Ça se conçoit avec toi, pas en
   autonomie à 3 h du matin.
2. **LE MODE EDIT SHAPE N'EST PAS LIVRÉ** (nœuds déplaçables, barre
   « Modifier la forme », Terminé/Échap). C'est un mode d'édition complet — barre,
   test de saisie sur les nœuds, cycle de vie du geste, sémantique d'undo — de
   l'ordre d'une tranche à lui seul. La forme cristallisée reste donc ajustable
   au glissement (échelle, rotation) mais pas sommet par sommet.
3. **La divergence QuickShape + assistance reste** telle que la 8.5 l'a mesurée
   (0,00° contraint, 47,98° après cristallisation) : je n'y ai pas touché, la
   question de gate posée en 8.5 vaut toujours.
4. **Les seuils sont réglés sur des gestes SYNTHÉTIQUES** avec un tremblement
   simulé de ±2,2 px. Une main réelle tremble autrement ; si un triangle refuse
   de se cristalliser ou si un cercle devient un quadrilatère, c'est la tolérance
   de simplification (4,5 % de la diagonale) qu'il faudra bouger, et le chiffre
   est là.

## Tranche 8.7 — Texte : l'outil, la boîte, le style, les polices

**Ce qui est livré** : un bouton **Texte** dans la barre du haut. Il ouvre une
**boîte de saisie** au centre de ta vue, tu tapes au clavier, et chaque lettre
apparaît **en contour**. « Terminé » (ou `Échap`, ou un clic hors de la boîte)
pose le bloc : chaque contour de glyphe devient un **trait ordinaire** du
dessin — il zoome, se gomme, se sélectionne, se déplace, s'exporte, et **un
seul ⌘Z** retire le bloc entier.

Avec : le panneau **Edit Style** aux quatre sections du handbook (Police,
Style, Design, Attributs), les **six curseurs Design** (Taille, Crénage de
paire, Approche, Interligne, Ligne de base, Opacité) plus un septième qui nous
est propre (**épaisseur du contour**), les **quatre alignements**, **souligné**,
**majuscules**, **cinq fontes embarquées** et l'**import** de tes propres
fichiers de police par glisser-déposer.

### Les gestes à jouer

1. **Le neutre, d'abord.** Ne touche à rien, dessine deux minutes. Rien ne doit
   avoir changé depuis la 8.6 — au banc les trois empreintes sont revenues au
   bit.
2. **Bouton Texte** : une boîte bleue apparaît au centre de la vue, avec un
   curseur qui clignote. **Tape.** Les lettres se dessinent en contour, dans ta
   couleur active.
3. **Glisse les nœuds bleus latéraux** : la boîte change de largeur et le texte
   **se recoule** (retour à la ligne). Glisse **dans** la boîte : elle se
   déplace. Un **clic sans glisser** dans la boîte place le curseur.
4. **Les six curseurs.** Le **Crénage** est le seul qui demande un geste
   préalable : place le curseur **entre deux lettres**, sinon il est grisé et le
   panneau le dit.
5. **Terminé.** Le texte devient de l'encre. **⌘Z une fois** : tout le bloc
   part. **⇧⌘Z** : il revient.
6. **Zoome ×100 dessus** : les contours restent **nets** (c'est du vectoriel,
   pas une image). Dézoome, rezoome : rien ne bouge.
7. **Gomme** un bout de lettre, **lasso**-le, **déplace**-le aux flèches,
   **exporte** en SVG ou en PDF : tout marche, parce que ce sont des traits
   comme les autres.
8. **Importe une police** : glisse un `.ttf` ou un `.ttc` **sur le panneau**
   Texte (pas sur le canvas). Les polices du Mac sont dans
   `/System/Library/Fonts/` et `/System/Library/Fonts/Supplemental/`.
   ⚠️ Un `.otf` PostScript sera **refusé, en le disant** (voir la réserve n°1).
9. **Recharge la page** : ta police, ton corps, ton alignement sont revenus.
   **Change de document** : le nouveau part des réglages d'usine ; reviens, les
   tiens sont là.
10. **Exporte en PNG pendant que tu tapes** : ni cadre, ni nœuds, ni curseur,
    ni aperçu dans l'image.

### Les arbitrages que j'ai pris seul (suite)

31. **UN BLOC POSÉ EST FIGÉ.** C'est la divergence de fond avec Procreate, et
    elle découle directement de la décision E : pendant la saisie tout est
    vivant (police, taille, alignement, largeur de boîte), mais au « Terminé »
    le bloc devient N traits ordinaires et **on ne re-tape plus dedans**. Pour
    corriger une faute : ⌘Z, et on recommence. Garder le bloc ré-éditable
    demanderait un enregistrement de TEXTE dans le document — donc un genre de
    géométrie nouveau, sa persistance, sa vignette, son undo et les dix sites du
    mur n°2. C'est la 8.8, et l'anticiper ici en ferait une demi-8.8.
    **À juger** : est-ce que « ⌘Z et je retape » te suffit ?
32. **Aucun décodeur CFF, aucun WOFF.** On lit les contours TrueType (`glyf`).
    Une fonte OpenType/PostScript (`.otf` en `OTTO`) ou compressée (WOFF/WOFF2)
    est **refusée en le disant**. Ce sont deux seconds parseurs (charstrings
    Type 2 ; Brotli), pas un réglage. Les `.ttc` du Mac, eux, marchent — et
    elles portent plusieurs faces d'un coup (Helvetica en donne 6).
33. **Les polices importées vivent pour la SESSION.** Elles ne sont pas
    stockées : recharge la page et la liste revient aux cinq embarquées. Si un
    document réclame une police absente, il le **DIT** et retombe sur la
    première embarquée. Les stocker demanderait un magasin de binaires dans
    IndexedDB — faisable, non fait cette nuit.
34. **Échap POSE, il n'annule pas.** C'est le tableau §6 du plan de vague
    (« Échap valide et sort ; un clic hors de la boîte aussi »). « Annuler » est
    un bouton distinct, toujours visible à côté de « Terminé ». Un bloc **vide**
    ne pose rien et sort quand même — poser zéro trait pousserait un pas d'undo
    qui ne défait rien.
35. **⌘Z est REFUSÉ pendant la saisie, en le disant** (« Termine ou annule le
    texte avant d'annuler »). Dépiler l'historique pendant qu'un bloc est en
    cours défairait un trait d'AVANT, sous un texte pas encore posé :
    l'utilisateur croirait annuler sa frappe. Il n'y a **pas d'undo de frappe** —
    ce serait un second historique.
36. **La taille du texte est en px de DESSIN, figés à l'ouverture de la boîte.**
    Comme une brosse : 64 px, c'est 64 px à l'écran au zoom où tu ouvres la
    boîte. Zoomer pendant la saisie **rapproche** le texte, il ne le grossit pas
    — exactement comme l'encre déjà posée.
37. **Le souligné est un trait plein, pas un rectangle en contour.** Un
    rectangle dessiné en contour donnerait deux lignes parallèles, ce que
    personne n'appelle un souligné.
38. **Le contour est OBLIGATOIRE dans cette tranche** (c'est la décision E). Le
    panneau l'écrit sous les Attributs, avec ce qui manque : l'orientation
    verticale (moteur CJK) et les glyphes alternatifs OpenType.
39. **Un septième curseur, hors handbook : l'ÉPAISSEUR du contour.** Chez
    Procreate le texte est plein et *Outline* est un booléen ; chez nous tout est
    contour, donc son épaisseur décide de l'allure. L'omettre aurait laissé un
    seul rendu possible.
40. **Les fontes embarquées sont RÉDUITES à ~230 caractères latins** par un
    script de chantier (DejaVu, licence libre) : 2,8 Mo → **176 Ko**, et les
    glyphes sont prouvés **identiques à l'original** (217 caractères × 5 faces,
    zéro écart, avec contre-preuve). Accents, ligatures latines, € et guillemets
    typographiques sont là ; le grec, le cyrillique et le CJK ne le sont pas.
    Pour eux : importe une police complète, le même code la lit.
41. **Aucun crénage AUTOMATIQUE.** Ni la table `kern` héritée ni GPOS ne sont
    lus : l'espacement vient des avances de la fonte plus tes réglages. Sur du
    latin ça se voit surtout sur les paires « AV », « To », « Ya » — et c'est
    exactement à ça que sert le curseur **Crénage**.
42. **UN BUDGET DE TRAVAIL, pas seulement une profondeur** (correctif de la
    garde). Un fichier de fonte est une entrée HOSTILE : 256 composants au
    maximum par glyphe, 300 000 entrées de table de caractères. Au-delà, le
    décodage s'arrête et **le dit**. Les vrais glyphes composites — les
    diacritiques vietnamiens, les plus empilés qui existent — font 3 à 4
    composants sur 2 à 3 niveaux : deux ordres de grandeur sous le plafond. Tu
    ne peux pas rencontrer ces bornes avec une police réelle.
43. **Un caractère absent de la police se DIT** (question de la garde). Les
    fontes embarquées ne portent que le latin ; taper du cyrillique ou du
    japonais dedans ne dessinait rien, en silence. Le panneau et le message de
    posé nomment maintenant le nombre de caractères manquants et la sortie
    (« importe une police complète »).

### Ce que le banc a mesuré

- **Neutre bit-identique**, trois modes : `?seed=1` points `fd9235d8` / pixels
  `f752cbb1` / 7 231 px ; `?seed=8000` `add7494` / `4283bb5f` / 10 589 ;
  `?seed=1&legacy=1` `fd9235d8` / `3fe1a57a` / 7 230 — **identiques** aux
  références des tranches 8.1 à 8.6. CONTRE-PREUVE : le témoin (géométrie
  décalée d'un pixel) rend `910f419b` / `954f4a2d` / 7 218.
- **Les cinq fontes embarquées sont DÉCODÉES**, pas seulement présentes :
  `upem` 2 048, 3 contours au « B », zéro refus — et **`FontFace` les accepte
  toutes les cinq** (`loaded`), donc l'aperçu du handbook (chaque nom écrit dans
  sa police) fonctionne.
- **L'ordre de la liste est DÉTERMINISTE — corrigé ici.** Les cinq requêtes
  partaient ensemble et s'inscrivaient à la COMPLÉTION : la police par défaut
  tombait tantôt sur « DejaVu Sans », tantôt sur « DejaVu Sans Bold » selon la
  latence. Trouvé au banc (une empreinte de mise en page qui changeait sans
  raison), corrigé, re-mesuré : Regular / Bold / Oblique / Serif / Mono, dans
  cet ordre, à chaque ouverture.
- **Import** : `DejaVuSerif-Bold.ttf` complet (356 Ko, 6 000 glyphes) → 1 face ;
  `Arial.ttf` du Mac (773 Ko) → 1 face ; **`Helvetica.ttc` (2,4 Mo) → 6 faces**
  (Regular, Bold, Oblique, Bold Oblique, Light, Light Oblique). Un `.otf` CFF
  est refusé avec sa phrase. Et l'import **SE VOIT** : le même mot rendu en
  DejaVu mesure 622,7 px de dessin, en Arial **544,3** — deux empreintes
  distinctes (une sonde qui aurait rendu la même valeur n'aurait rien prouvé).
- **La langue du nom de fonte — corrigée ici aussi.** La première version
  prenait le premier enregistrement `name` de plateforme 3 venu : `Helvetica.ttc`
  s'annonçait « Negreta obliqua », « Fina ». L'anglais passe devant, les six
  faces se nomment correctement.
- **Poser** : « Encre 2026 » (10 caractères, 10 glyphes) → **12 traits**,
  1 567 points. Le document en compte 12 de plus ; **⌘Z une fois** les retire
  tous (13 → 1), **⇧⌘Z** les rend (1 → 13), et les pixels sont **identiques**
  avant et après l'aller-retour (6 952 px d'encre, alpha moyen 190,7 des deux
  côtés).
- **LE ZOOM, prouvé par DEUX grandeurs** (une seule serait aveugle à ce qu'elle
  exclut, leçon n°73) : la largeur du trait à l'écran suit exactement le zoom —
  **4 px à ×1, 19 à ×6, 80 à ×40, 201 à ×100** pour un contour de 2 px de
  dessin — et la **rampe de bord reste NULLE à tous les paliers**.
  TÉMOIN indispensable : la même rangée de ×1 agrandie ×100 **par le pixel**
  (interpolation bilinéaire) donne une rampe de **57 px**. La sonde sait donc
  voir un flou ; elle n'en trouve aucun.
- **Aller-retour de zoom** (leçon n°66) : empreinte des points `1826df12` avant
  ×100 et `1826df12` après retour — la recuisson LOD ne déplace rien.
- **La gomme mord** : coup de gomme en travers du tiers gauche du bloc, **286
  pixels sombres en moins** ; l'undo en **rend 437** et n'en perd **aucun**.
  (A/B pris DANS LE MÊME MODE de composition : la gomme force le composite, et
  comparer à cheval mesurerait le mode, pas l'effet — leçon n°57b. La grandeur
  est la LUMINANCE, pas l'alpha : en composite le papier est opaque et « alpha
  > 8 » comptait les 57 222 px du cadre.)
- **Lasso et flèches** : le lasso attrape les **12 traits** du bloc ; dix
  `ArrowRight` le déplacent de **10 px monde exactement** (10 / zoom prédit), et
  l'undo le remet à sa place au millième.
- **Export** : le SVG contient **13 `<path>`** pour 13 traits vivants — le
  compte exact, sans une ligne d'export nouvelle. Le PDF sort à 365 Ko par le
  même `sourceVectorielle`.
- **HORS EXPORT, avec témoin** : pendant la saisie, l'overlay peint bel et bien
  (9 contours dessinés) et la capture PNG rend l'empreinte `52e27c9` — **la même
  qu'avant d'ouvrir la boîte**. Une fois le bloc POSÉ, elle passe à `22f657ca` :
  la sonde sait voir une différence quand il y en a une.
- **LE REPLI, mesuré** : la même phrase de 65 caractères dans une boîte de
  1 200 / 800 / 600 / 400 / 260 / 160 / 90 px de dessin donne **2 / 2 / 3 / 4 /
  7 / 11 / 20 lignes**, la hauteur suivant (93 → 931 px).
- **Les quatre alignements SÉPARENT** (une première sonde comptait les contours,
  qui ne bougent pas — leçon n°85) : abscisses de ligne `[0, 0, 0]` à gauche,
  `[18,0 ; 9,8 ; 246,3]` au centre, `[36,1 ; 19,7 ; 492,5]` à droite (le double
  exact du centre), et en **justifié** les lignes non finales font **600,0 px**
  pile — la largeur de la boîte — pendant que la dernière du paragraphe reste à
  107,5.
  ⚠️ **Ces chiffres ont été RE-MESURÉS après le correctif d'ordre des fontes**,
  et ils ont bougé (11,9 → 18,0…). La première série avait été prise pendant que
  la police par défaut était encore tirée au sort par la latence réseau : elle
  décrivait donc, sans le dire, une mise en page en *Bold*. Le rapport de double
  entre « droite » et « centre », lui, tenait dans les deux séries — c'est
  l'invariant, pas la valeur absolue.
- **Crénage de paire** : −150 ‰ à 80 px de corps raccourcit la ligne de
  **−12,000 px** exactement. Il est **refusé au bord** du bloc (rien n'est
  stocké), et sa clef **SUIT le texte** : insérer une lettre au début la déplace
  de 1 → 2, l'effacer la ramène à 1.
- **Souligné** : +1 trait par ligne (77 → 80 contours pour 3 lignes).
  **Majuscules** : 77 → 64 contours (les capitales ont moins de contre-poinçons).
- **COÛTS.** Poser un mot de 10 glyphes (12 traits) : **médiane 1,1 ms, pire
  6,6 ms** sur document épars — et **médiane 1,0 ms, pire 3,2 ms sur 100 060
  traits**. La saisie d'un caractère : sous 0,1 ms. La **re-coulée** pendant un
  redimensionnement (65 caractères) : **médiane 0,2 ms, pire 0,4 ms** ; le tracé
  complet de l'overlay, mémo invalidé à chaque frame, **0,2 ms en médiane et
  1,6 ms au pire**. Budget de 8,33 ms tenu.
- **POINT À CHEVAL** (protocole gate-etape) : un souligné de **3 842 px de
  dessin**, traversant **7,5 cellules** du champ chunké, examiné colonne par
  colonne sur 1 016 colonnes → **0 colonne vide**. Ni couture, ni doublon.
- **REBASAGE d'origine flottante**, avec contre-preuve : l'écart entre la boîte
  et son ancre d'encre est **invariant** (−330 ; −232 avant et après, dérive
  **0,000**), et le bloc posé ensuite tombe à **1,8 px** du bord gauche de la
  boîte telle qu'elle était dessinée.
  Sur le **piège « pas 137 »** — la méthode du banc de la 8.3, où un pas de
  grille commensurable avec le décalage d'origine rendait le sabotage invisible
  (la grille sabotée retombait sur les mêmes lignes) : il ne s'applique pas ici,
  et c'est vérifiable plutôt que promis. Le texte n'a aucune grandeur PÉRIODIQUE
  qui puisse diviser l'origine — corps et interligne sont des longueurs, qu'une
  translation ne touche pas — et le bras saboté rend 9 × 10¹¹, c'est-à-dire le
  décalage entier, pas un résidu. L'angle mort d'une mesure RELATIVE, lui, est
  couvert par deux legs absolus : la position écran de la boîte et l'endroit où
  l'encre retombe. La dérive à l'écran (−74 ; −26,4 px) est
  **exactement** celle que le changement de zoom prédit. CONTRE-PREUVE
  (`shiftTexte` neutralisé dans le module servi par Vite) : la dérive part à
  **9 × 10¹¹** et la boîte s'en va à 1,08 × 10¹² px.
- **ÉTANCHÉITÉ, dans les deux sens, avec témoin.** Hors du mode : un tracé pose
  bien un trait et « e » / « p » changent bien d'outil. En mode texte : un
  glissement **dans** la boîte la déplace de 90 px et ne pose **aucun** trait ;
  taper « p e s v d » écrit `pesvd` et l'outil **reste** « pen » ; ⌘Z est refusé
  avec sa phrase et l'historique ne bouge pas ; un posé **hors** de la boîte
  pose le bloc (13 traits) et n'ajoute **aucun** trait libre. À la sortie, le
  clavier est **rendu** (« e » reprend la gomme).
- **L'INDICATEUR se prouve au RENDU** (leçon n°83) : le bouton passe de
  `rgba(0,0,0,0)` à `rgb(47,110,224)` et revient — bascule mesurée dans les deux
  sens.
- **PAR DOCUMENT** : aller-retour disque **exact** sur deux jeux complets, les
  **deux** valeurs de chaque booléen exercées ; retour à l'usine → la clef est
  **EFFACÉE** du disque ; la garde de la leçon n°80 **NOMME** les 8 puis 9 champs
  manquants d'un enregistrement partiel et les 3 champs illisibles
  (`taille: "grand"`, `alignement: "diagonal"`, `souligne: "oui"`) sans jeter
  l'enregistrement. Bascule de document : A (corps 120, souligné) → document
  neuf (usine 64, sans) → retour A (120, souligné), **et le panneau suit**
  (`tx-taille` affiche « 120 », la case est cochée).
- **`.encre`** : sans réglage de texte, **aucune clef `texte`** dans le
  manifeste (747 octets) ; avec, la clef complète, version comprise (833). La
  grandeur qui prouve quelque chose est la CLEF, pas l'octet : le fichier est
  gzippé et son manifeste porte une date d'export, si bien que la taille bouge
  d'un octet d'une exécution à l'autre.
- **UN VRAI BUG TROUVÉ ICI, par le banc** : les réglages n'atteignaient le
  disque **que lorsqu'autre chose était sale par hasard**. Le garde de sortie
  anticipée de `flush()` énumère ses files, et la nouvelle n'y était pas — le
  pire des symptômes, intermittent. Corrigé ; l'aller-retour disque ci-dessus
  est la mesure d'après.
- **LES FONTES PIÉGÉES — les deux BLOQUANTS de la garde, refermés et mesurés
  aux trois bras.** Trois fichiers fabriqués pour ça, tous « bien formés » au
  sens du format, passés par la porte de l'utilisateur (l'import) :

  | pièce | import | dessin | ce qui est DIT |
  |---|---|---|---|
  | bombe de composites, K = 24 (584 o) | 0,4 ms | **0,4 ms** | « 1 glyphe trop complexe (budget de 256 composants dépassé) — contour incomplet » |
  | bombe de composites, K = 100 (1 192 o) | 0,1 ms | **0,2 ms** | idem |
  | collection à offset menteur (20 o) | 0,2 ms | — | « aucune face lisible — face 1 : Offset is outside the bounds of the DataView ; face 2 : … » |
  | cmap de 262 millions d'itérations (32 Ko) | 9,7 ms | 0,0 ms | « table de caractères démesurée — lecture arrêtée à 300 000 entrées » |

  Et l'application est VIVANTE derrière : on repose ensuite un vrai bloc de
  texte (8 traits, 3,1 ms).

  **CONTRE-PREUVES, module SERVI saboté (jamais le dépôt), trois bras** :
  (a) plafond de composants retiré → la bombe K = 24 met **1 866 ms** au lieu de
  0,4 (×4 700) **et ne dit rien** ; K = 100 n'est pas joué dans ce bras, ce
  serait 3,5 heures — l'exécuter serait une faute de banc, pas une preuve ;
  (b) `repertoire` ressorti du `try` intérieur → le refus survit mais **perd son
  détail par face** et devient générique ; (c) les DEUX `try` retirés → le
  `RangeError` **s'échappe** (`faces: -1`, aucun toast). C'est le troisième bras
  qui prouve le second bloquant : le second correctif masquait le premier, et
  sans lui la mesure (b) aurait laissé croire que le `try` intérieur ne servait
  à rien.
- **LE CORRECTIF A EU SON PROPRE DÉFAUT, trouvé par le banc.** Première version :
  la bombe était bien bornée (0,4 ms) mais **muette** — `alerte()` était lue
  avant que le glyphe ne soit décodé, et le décodage est PARESSEUX. C'est
  exactement le défaut qu'on prétendait fermer. Corrigé par un préchauffage
  explicite avant lecture (`prechauffer`), re-mesuré : le message sort.
- **LES CARACTÈRES ABSENTS SE DISENT, avec témoin** : « Bonjour » → 12 traits,
  **aucun** message (le témoin : sans lui, un message permanent passerait pour
  une garde qui marche) ; « Привет » → 0 trait et « 6 caractères absents de
  cette police — importe une police complète » ; « Salut Привет » → 6 traits
  POSÉS *et* le message ; « こんにちは » → 0 trait, 5 caractères nommés.
- **UNE SEULE PORTE DE SORTIE DE L'ÉTAT, gardée au COMPILATEUR** (la miette que
  `guides.ts` a payée deux fois avec son tableau `pf`, versée en passation par
  l'implémenteur précédent). Les trois lectures — enregistrement disque,
  `.encre`, banc — passent par `etatTexte()` ; et un champ non primitif ajouté
  au modèle **ne compile plus**, parce que la platitude est ce qui fait de
  `{ ...etat }` une copie complète. CONTRE-PREUVE jouée : un champ témoin
  `temoinTableau: number[]` ajouté au type fait sortir **quatre** erreurs `tsc`
  d'un coup — l'usine, la table de validation, la table `DEPUIS` et la garde de
  platitude. Témoin retiré, `tsc` vert.

### Réserves dites franchement

1. **Pas de CFF, pas de WOFF** (arbitrage n°32). Beaucoup de polices
   « designer » du dossier `~/Library/Fonts` de Reda sont des `.otf`
   PostScript : elles seront refusées. Le refus est explicite et nomme la
   raison, mais c'est une part réelle de sa bibliothèque.
2. **Un bloc posé est figé** (arbitrage n°31). C'est la réserve principale de la
   tranche, et elle est structurelle : la ré-édition est la 8.8.
3. **Les polices importées ne survivent pas à un rechargement** (arbitrage
   n°33).
4. **Aucun crénage automatique** (arbitrage n°41) : « AV » sera un peu large.
4bis. **Une fonte piégée est BORNÉE, pas refusée à l'import.** Un glyphe qui
   épuise son budget rend un contour incomplet et le dit ; la fonte reste dans
   la liste. Refuser le fichier entier demanderait de décoder ses 6 000 glyphes
   au chargement — ce serait payer sur toutes les polices honnêtes le prix d'une
   malhonnête. Le compromis est assumé et il est visible : le panneau porte
   l'avertissement tant que la police est active.
5. **Pas de sélection de texte à la souris** (pas de surlignage, donc pas de
   « styler une partie du bloc », pas de copier-coller de texte). Le curseur se
   place, les flèches le déplacent, Backspace/Suppr effacent — c'est tout. ⌘V
   n'est pas câblé : `navigator.clipboard.readText()` est asynchrone et soumis à
   permission, ça se conçoit plutôt que ça ne se glisse.
6. **Le bloc est plafonné à 1 000 caractères**, parce que chaque caractère
   devient un à trois traits du document. Au-delà, le refus est dit.
7. **Fermer le panneau ne ferme pas la saisie.** Si tu ouvres les Calques
   pendant que tu tapes, le panneau Texte se ferme (exclusivité des popovers)
   mais le bloc reste vivant : la boîte est toujours à l'écran et le bouton
   reste allumé — ce sont les deux indicateurs — mais le clavier continue
   d'écrire dedans. Idem si tu **changes d'outil au bouton** : la saisie survit
   (au clavier elle ne peut pas, puisqu'elle capte les lettres).
   **À juger** : faut-il que fermer le panneau, ou changer d'outil, pose le bloc ?
8. **Les surrogates UTF-16** (émoji, écritures hors du plan de base) comptent
   pour deux caractères au curseur. Sans conséquence sur les fontes latines
   embarquées, qui n'en portent aucun.
9. **Aucun test au stylet ni au tactile**, comme tout le reste de la vague : la
   saisie est jouée en événements clavier synthétiques, délivrés à
   `document.body` — c'est-à-dire par le chemin d'une vraie touche. (Dispatché
   sur `window` lui-même, l'événement est AT_TARGET et l'ordre d'inscription
   l'emporte sur la phase de capture : `tools.ts` gagnerait. C'est une propriété
   du DOM qu'aucun clavier ne produit, mesurée et écrite ici pour que personne
   ne l'attribue au code.)
10. **Un défaut PRÉ-EXISTANT relevé au passage, PAS corrigé** (diff mono-sujet) :
    les cinq autres files de persistance (`camera`, `layers`, `groups`,
    `background`, `bookmarks`, `guides`) testent leur VALEUR pour décider
    d'écrire. Marquer l'une d'elles à `undefined` — « ce document n'a plus rien à
    dire ici » — ne fait donc rien et laisse l'ancienne clef sur le disque.
    **MESURÉ, pas déduit** (le périmètre d'un défaut se mesure, leçon n°63) :
    allumer la symétrie puis recharger → `symetrie` ; l'éteindre (« Aucun »),
    attendre l'écriture, recharger → **`symetrie` de nouveau**. Le même
    protocole sur le texte passe (corps 200 → « Réinitialiser » → **64**), ce qui
    qualifie la sonde : elle sait voir les deux issues.
    **CORRIGÉ DEPUIS, dans un diff SÉPARÉ** (`src/persist.ts` seul) : la file
    des guides a reçu la même paire valeur + drapeau de saleté que le texte, si
    bien qu'un `undefined` veut dire « efface la clef ». Mesuré — allumer, la
    clef s'écrit ; recharger, le guide revient ; éteindre, **la clef disparaît**
    et le guide reste éteint. Contre-preuve : l'ancienne ligne rétablie dans le
    module servi, la clef survit et la symétrie revient. Les quatre autres files
    n'avaient PAS ce défaut (elles reçoivent toujours un enregistrement réel) et
    n'ont pas été touchées ; `markBookmarks` a seulement vu son paramètre passer
    de `unknown` à `object`, pour qu'un `undefined` futur soit une erreur de
    compilation au lieu d'une écriture perdue.

## Tranche 8.8 — Texte : glyphes PLEINS — **REPORTÉE, avec son chiffre**

**Décision d'orchestration, prise après la livraison de la 8.7.** Le plan de
vague avait isolé cette tranche exprès pour ça : « c'est là qu'est le coût réel,
isolé exprès pour pouvoir être **reporté avec son chiffre** plutôt que bâclé »
(`docs/vague8-tranches.md` §2). Il reste les vagues 9 et 10 entières.

### Ce que la 8.7 livre DÉJÀ, et qu'il ne faudra pas refaire

C'est la moitié qui coûtait le plus en incertitude, et elle est faite : les
contours de glyphes sortent de VRAIS fichiers de fontes (parseur maison, borné
et durci contre les fichiers hostiles), la mise en page complète (repli,
alignements, approche, interligne, ligne de base, crénage de paire, majuscules,
souligné), l'outil, la boîte, le panneau, la persistance, le rebasage, et
l'héritage gratuit du zoom, du LOD, des chunks, des tuiles, de la gomme, de la
sélection et des exports.

**Il ne manque qu'une chose : REMPLIR.**

### Ce qui manque, visuellement, et à qui ça se voit

Les lettres sont **creuses** : on voit le contour de chaque forme, contre-poinçons
compris (le « o » a deux cercles, le « e » son œil dessiné). C'est l'attribut
*Outline* de Procreate — une vraie fonction, très utilisée en lettering — mais
c'est **l'inverse du défaut** attendu d'un outil de texte. Sur un titre épais,
c'est un style ; sur un petit corps, ça se lit comme une police « light » un peu
étrange. **La question de gate n'est donc pas rhétorique.**

### Le chiffre, tel que je le vois depuis la 8.7

| Chantier | Coût | Risque | Pourquoi |
|---|---|---|---|
| **Triangulateur** (earcut écrit à la main : pontage des trous + oreilles) | **4-6 h** | **Moyen** | L'algorithme est connu, et le corpus de validation est déjà dans le dépôt : **1 150 polygones réels** (230 caractères × 5 faces embarquées), avec un critère mesurable — chaque glyphe triangule, et l'aire des triangles égale l'aire du lacet à 1e-6 près. ⚠️ **La leçon n°1 n'est PAS un veto ici** : elle interdit earcut sur un **contour de trait**, qui s'auto-intersecte. Un contour de glyphe est une courbe fermée simple avec trous, par construction du format. Ne pas lire l'une pour l'autre. |
| **Un GENRE de géométrie nouveau dans l'enregistrement** | **5-8 h** | **ÉLEVÉ** | C'est le vrai coût, et il n'est pas algorithmique. Aujourd'hui `points` est une suite de triplets *(x, y, rayon)* et **tout** dérive un ruban d'une ligne centrale. Un polygone n'est pas une ligne centrale. Il faut un discriminant sur l'enregistrement et **les 12 sites** de `tessellateStroke(` (recomptés ce jour : 12 hors du tessellateur, dont 10 depuis les points d'un enregistrement). Le piège est nommé : `tessOptionsFor` et le callback de recuisson LOD sont **deux constructeurs** (leçon n°66) — en oublier un donne un texte plein au montage et creux après le premier aller-retour de zoom. |
| **Persistance** (schéma, `.encre`, empreinte du banc neutre) | **2-3 h** | Moyen | Le motif de table versionnée est établi et vient de servir deux fois. Mais `pointsFnv`, sur lequel le neutre bit-identique s'appuie, hache des triplets. |
| **Export SVG / PDF** | **2-3 h** | Moyen | Bonne nouvelle voulue par la 7.6 : `vectoriel.ts` a **UN seul** producteur de contours. Il doit apprendre à émettre le polygone au lieu de le dériver du ruban. |
| **Découpe au lasso sur un remplissage** | **1-2 h** | Faible | La gomme (bande de profondeur) et la transform 3E (matrice) marchent déjà sur n'importe quelle géométrie. La **découpe**, elle, raisonne en polyligne : elle doit REFUSER en le disant, pas corrompre. |
| **Rasterize** (le verbe de Procreate) | — | — | **Hors périmètre même en 8.8** : cuire en pixels contredit le zoom infini vectoriel, qui est la promesse du moteur. À traiter comme une fonction d'export, jamais comme un état de calque. |

**Total : 14 à 22 heures, soit deux à trois sessions.** Et le coût est dominé non
par le triangulateur mais par le **nombre d'endroits qui doivent se mettre
d'accord** sur un genre de géométrie nouveau — c'est-à-dire par la classe
d'erreur que la leçon n°66 décrit.

### Les arbitrages que j'ai pris seul (suite)

44. **Je REPORTE la 8.8 plutôt que de la commencer**, et je préfère le dire avec
    ce tableau qu'en livrer la moitié. Une 8.8 bâclée, c'est très précisément le
    symptôme de la leçon n°66 sur du texte : plein au montage, creux au premier
    zoom, et un aller-retour de diagnostic pour Reda. La 8.7 est cohérente
    **seule** — c'est ce que le découpage du plan cherchait.

### La question de gate, pour Reda

> **Le texte en CONTOUR te suffit-il pour la V1, ou les glyphes PLEINS passent-ils
> devant la vague 9 ?**

Trois éléments pour trancher, sans que je choisisse à ta place :

1. le contour est une **vraie fonction** de Procreate (attribut *Outline*), pas
   un pis-aller — mais c'en est une **variante**, pas le défaut ;
2. le plein coûte **14-22 h**, dont l'essentiel en risque de dispersion (12
   sites), pas en algorithmique ;
3. tant que le plein n'existe pas, écrire du petit texte lisible **n'est pas
   possible** ; écrire un titre travaillé, si.

Ma lecture, en une phrase : si la V1 doit savoir **annoter** un dessin, les
pleins passent devant ; si elle doit savoir **lettrer**, le contour suffit.

## Tranche 8.9 — Grain « Texturized » — **LIVRÉ SUR L'ENCRE OPAQUE, réserves LEVÉES**

Le grain module la COULEUR de l'encre vers le papier, dans les quatre chemins de
rendu, avec une amplitude prouvée identique du ruban vif à l'encre montée, et il
se règle dans le Brush Studio (section **Grain** : intensité par brosse, taille
du motif par document, les deux persistées). La réserve visuelle de la première
passe (« les grains ne tombent pas aux mêmes endroits d'un chemin à l'autre »)
est **LEVÉE PAR AUTOPSIE : le moteur était exact, c'était la sonde** — et
l'autopsie a débusqué un VRAI défaut ailleurs (l'export), corrigé par un
changement de conception. Tout est au registre des réserves, chiffré.

**Ce qui est livré** : une intensité de grain **par brosse** (0 partout par
défaut), une texture de bruit **procédurale** (rien à télécharger, rien à
licencier, la formule est dans `src/grain.ts`), et un prélèvement en **espace
MONDE** — c'est ce qui colle le grain au dessin au lieu de le faire nager sous
le trait quand on pane. Depuis la seconde passe, la position monde d'un sommet
n'est plus reconstruite en repassant par l'écran : chaque chunk **porte son
affine locale → monde** (`uGrainMonde`, une constante posée à sa naissance et
rafraîchie au seul site qui déplace un chunk né, le rebasage) — le grain est
donc le même à l'écran, dans une vignette, dans une extraction et dans un
fichier exporté, par construction et non par accord de deux calculs.

Et depuis la TROISIÈME passe (verdict de la garde adverse : 6 violations dont
2 bloquantes, toutes fermées), **le mélange est en shader sur les QUATRE
chemins** — chunk, ruban vif, mesh individuel, tuile — chacun portant son
affine locale → monde en uniforme, la taille du motif et le papier vivant dans
UN groupe d'uniformes de frame partagé. La machinerie de « textures peintes »
par couleur (canvas 256², cache LRU) qui servait les chemins MeshSimple
n'existe plus : la garde a mesuré qu'elle coûtait 1,2-3,5 ms par défaut de
cache SUR LE pointerdown ET DANS le ticker, et que la dynamique de couleur
(32 niveaux) saturait un cache de 32 par construction. Désormais, changer la
couleur d'une encre grainée = écrire 4 nombres dans un uniforme ; le bruit se
préchauffe au boot en tranches de 4 ms (temps mort), et le pic de 16,8 ms que
la garde avait mesuré à la finalisation du premier trait est mort (re-mesuré :
max 1,1 ms sur 30 traits grainés, médiane 0,1 ms).

### Les gestes à jouer

1. **Le neutre, d'abord.** Aucune brosse n'a de grain à l'usine : dessine, rien
   ne doit avoir changé. Au banc, les trois empreintes sont revenues **au bit**
   alors que le shader du moteur a été modifié — c'est la promesse de la
   tranche.
2. **Monte le grain** d'une brosse (Brush Studio → section **Grain** →
   Intensité), trace un gros aplat : l'encre se creuse d'une matière
   irrégulière. Le curseur « Taille du motif », lui, vaut pour tout le
   document.
3. **Pane** : le grain reste **collé au dessin**, il ne glisse pas dessous.
   C'est le point de ressenti de la tranche.
4. **Zoome** : le motif grandit **avec** l'encre. C'est une divergence assumée
   avec Procreate — voir l'arbitrage n°45, c'est une vraie question de gate.
5. **Deux brosses**, l'une grainée, l'autre lisse, dans le même dessin : chacune
   garde sa matière.
6. **Regarde le trait PENDANT que tu le traces, et au lâcher** : il porte déjà
   sa matière, et RIEN ne doit bouger au lâcher — ni la densité, ni la place
   des grains. Mesuré : le vif et le monté corrèlent tous deux à −0,9999 avec
   le même oracle monde (voir la réserve n°1, levée).
7. **Prends un surligneur** : le curseur d'intensité est GRISÉ et le panneau dit
   pourquoi. C'est voulu (arbitrage n°3 des réserves).
8. **Recharge la page** : la taille du motif réglée revient (elle est au
   document), et l'intensité revient avec chaque brosse (mémoire de brosse).
9. **Exporte en PNG un dessin grainé** : le fichier doit porter exactement la
   matière de l'écran. C'était FAUX avant la seconde passe (réserve n°1) — dis
   ce que tu en vois sur une vraie impression si tu en fais une.

### Les arbitrages que j'ai pris seul (suite)

45. **Le grain a une taille MONDE, donc il grandit au zoom.** C'est la
    conséquence directe du prélèvement en espace monde, qui est lui-même ce qui
    rend le grain stable au pan. Procreate fait l'inverse : son grain garde la
    même finesse à l'écran quel que soit le zoom, mais il ne désigne alors plus
    le même endroit du dessin — le motif nage quand on navigue. **Les deux sont
    défendables, et je ne peux pas choisir à ta place** : veux-tu un grain qui
    appartient au DESSIN (le nôtre) ou à l'ÉCRAN (Procreate) ?
46. **La texture est PROCÉDURALE, pas un fichier.** Bruit de valeur sur réseau
    périodique, quatre octaves (périodes 4, 8, 16, 32 cellules sur 256 px,
    amplitudes 8/15, 4/15, 2/15, 1/15). Deux raisons : aucune licence à
    documenter, et surtout l'absence de couture devient une **identité** — la
    périodicité du réseau referme chaque octave sur la largeur exacte de la
    texture — au lieu d'une propriété qu'on espère d'un PNG.
47. **L'intensité est par BROSSE, la taille du motif par DOCUMENT.** Un grain
    est censé être celui du PAPIER (c'est le sens de *Texturized* dans le
    handbook) : deux brosses grainées à deux échelles différentes sur le même
    dessin donneraient deux matières qui ne se ressemblent pas.
48. **La gomme n'est jamais grainée.** Sa géométrie ne sert qu'à sculpter la
    profondeur ; un grain y ferait des trous dans le trou.

### Ce que le banc a mesuré

- **NEUTRE BIT-IDENTIQUE, trois modes, ALORS QUE LE SHADER DU MOTEUR A CHANGÉ** :
  `fd9235d8` / `f752cbb1` / 7 231 ; `add7494` / `4283bb5f` / 10 589 ;
  `fd9235d8` / `3fe1a57a` / 7 230. Identiques à toutes les tranches de la vague.
  Et le neutre est **structurel, pas réglé** : à intensité nulle le fragment ne
  prélève RIEN (`if (vGrain > 0.0)`), il n'exécute pas un `texture()` multiplié
  par zéro — leçon n°76 portée au GPU.
- **LA COUTURE EST UNE IDENTITÉ, pas une observation** : l'écart entre chaque
  bord de la texture et ce que la continuation périodique y prédit vaut
  **exactement 0,000000** sur les deux axes, mesuré sur les 256 texels de
  chaque bord. Pris sur le GÉNÉRATEUR : un banc de pixels y aurait ajouté le
  filtrage bilinéaire et l'échelle, deux façons de manquer un vrai défaut.
- **LE GRAIN SE VOIT, et la sonde SÉPARE** — mesuré sous le modèle QUI EST
  LIVRÉ (couleur vers le papier, alpha plein) : sur un aplat de 20 000 px,
  l'encre sans grain a une luminance de 28,23 et un écart-type de **0,00**
  (parfaitement plate) ; à intensité 0,5, luminance **81,11** et écart-type
  **17,19**. L'amplitude va donc bien vers le papier, et dans la proportion
  attendue.
- **L'AMPLITUDE EST LA MÊME DANS LES DEUX CHEMINS** : sur 42 000 pixels, le
  ruban VIF rend une luminance moyenne de 89,24 (écart-type 18,70) et l'encre
  MONTÉE 89,83 (18,62) — **rapport d'amplitude 1,004**. Témoin sans grain :
  écart-type **0,00** des deux côtés, images identiques (corrélation 1).
- **TROIS SONDES DE CETTE TRANCHE SONT MORTES DE LA MÊME CAUSE**, et c'est la
  leçon à en tirer : elles mesuraient l'ALPHA. Le modèle ayant changé pour
  moduler la COULEUR, l'alpha vaut 255 partout et ces sondes rendaient 0 —
  c'est-à-dire « aucun grain » sur un grain parfaitement présent. Une sonde doit
  suivre le MÉCANISME, pas l'habitude (leçon n°85).
- **LA STABILITÉ AU ZOOM EST PROUVÉE SOUS LE MODÈLE LIVRÉ, avec une sonde qui a
  du signal cette fois** : un ORACLE — le bruit de `grain.ts` recalculé en JS
  depuis les coordonnées monde, échantillonnage bilinéaire compris — corrélé
  aux pixels d'encre d'une capture plein cadre. À ×4 : **−0,9999 sur 154 306
  échantillons** (puis −1,0000 sur 51 268 au banc Playwright rejouable) ; au
  retour ×1 : −0,9974 puis −0,9999 ; zoom atteint 3,9999 → 1,0 exactement. Le
  signe est NÉGATIF par construction (bruit haut = encre pleine = luminance
  basse) — une corrélation positive aurait dénoncé un modèle inversé.
- **L'ANCRAGE PAR CHUNK, prouvé par son témoin** : sous l'ancienne
  reconstruction (écran → monde par l'uniforme de frame), une extraction à
  cadre non aligné rendait −0,62 au meilleur décalage ; sous l'ancrage,
  **−0,9999 au décalage zéro, même cadre** — l'artefact de passe est mort par
  construction. Et l'ancre d'un chunk vivant, lue dans son uniforme, est
  **exactement** `screenToWorld(groupTransform(0,0))` (écart relatif 0,0e+0).
- **L'EXPORT réel rend le grain du monde** : `exporter({cadre:'tout'})` — le
  chemin du bouton — puis l'image relue au pixel : **−0,89 sur 33 475 px
  d'encre** contre l'oracle, à taille 4096 (à 1024, le motif de 64 px monde
  tombe à ~28 px d'image : sa plus fine octave passe SOUS le pixel et aucun
  oracle analytique ne peut suivre un grain aliasé — le résidu est le
  demi-pixel du recalage d'image, pas le repère). Avant l'ancrage, ce chemin
  était FAUX : l'export pilote la caméra hors ticker, et l'uniforme de frame
  gardait le repère de la dernière frame affichée — mauvaise échelle ET
  mauvaise position, jamais mesurées parce que jamais exportées grainées.
- **Le COMPOSITE est exact aussi** : deux calques, trait grainé sur chacun,
  pipeline FBO complet — −0,998 à −0,9999 selon la bande, sur ~10 000 px.
- **La dérive de fond est ÉTEINTE** (protocole des diffs chunks) : 91 traits
  grainés + aller-retour ×4 (qui force la recuisson `openFresh`), convergence,
  puis 600 ticks de repos SANS entrée — le poste « chunks » de
  `__encre.perf()` retombe à 0,1 ms et le compte de cuissons ne bouge plus.
  Et l'ancrage par chunk RETIRE du travail par frame : un `uniformMatrix3fv`
  inconditionnel par chunk en moins (le setter mat3 de Pixi n'a pas de
  cache), au plus un `uniform3f` en plus (le setter vec3 compare d'abord).
- **Deux fuites au passage du shader par chunk — une fermée, une documentée** :
  chaque `BindGroup` pose des écouteurs `change` sur la texture de grain et
  son style (ressources PARTAGÉES) — sans le `shader.destroy()` ajouté à
  `Chunk.destroy()`, chaque chunk recuit en laissait deux de plus, à vie
  (fermée). Reste `programData.uniformDirtyGroups` côté Pixi : quelques
  dizaines d'octets par chunk CRÉÉ dans la session, jamais nettoyés par Pixi
  — quelques Mo après une très longue session de zoom continu (documentée,
  hors tranche : un diff, un sujet).
- **Pré-existant signalé, pas corrigé** (mot pour mot le cas d'avant le diff) :
  tant qu'aucun chunk n'existe, les réglages de frame (taille du motif,
  papier) ne s'écrivent nulle part — un chunk créé en cours de frame rend sa
  PREMIÈRE frame aux valeurs d'usine si le document en a d'autres. Une frame,
  encre grainée seulement.
- **Les DEUX chemins jamais mesurés le sont désormais, contre le même
  oracle** : le mesh INDIVIDUEL (`?legacy=1`, bande médiane d'un trait) rend
  **−1,0000 sur 6 335 px**. La TUILE, elle, a demandé de débusquer la sonde :
  en `?legacy=1` le champ lointain garde les traits récents MONTÉS PAR-DESSUS
  les tuiles (l'ancien moteur ne les cache pas), et la première mesure
  « tuile » (−0,9974) mesurait en réalité CES meshes — démasqué par un test à
  2 ticks (les pixels suivaient l'uniforme plus vite qu'aucune cuisson ne le
  permet). En mode CHUNKÉ, où `setFarHidden` cache tout et ne laisse QUE les
  tuiles (`?seed=8000`, bloc grainé dessiné à ×0,25, `farMode` + couverture
  complète à ×0,06) : **−0,66 sur 7 139 px** à la taille de cuisson (témoin
  128 : −0,10), et **−0,92 sur 7 100 px** après recuisson à 128 (témoin 64 :
  −0,11) — le raster de tuile porte bien le grain du monde, à travers son
  double rééchantillonnage.
- **La taille du motif est VIVANTE, sans recuisson** : 64 → 128 au curseur,
  deux ticks, et l'encre corrèle à **−0,9999 avec l'oracle 128** (témoin 64 :
  +0,03). Le `tiles.clear()` par cran de curseur a été SUPPRIMÉ — un drag ne
  déclenche plus de tempête de recuisson, la taille est un uniforme de frame.
- **Le coût de la finalisation, re-mesuré après préchauffage** : 30 traits
  grainés d'affilée, pointerup chronométré à chaque fois — **max 1,1 ms,
  médiane 0,1 ms**, et le bruit est déjà construit avant le premier trait
  (`construite: true` au boot). La contre-preuve du pic est la mesure de la
  garde elle-même : 16,8 ms de génération dans le constructeur du premier
  chunk avant le correctif.
- **Coût par frame**, grain actif, redessins forcés : **médiane 0,0 ms, pire
  0,2 ms**. Le prélèvement est un accès texture par fragment, payé seulement par
  les fragments dont l'intensité est non nulle.
- **Mémoire** : +2 octets par sommet (`unorm8x2`), sur ~28 — **+7 %** du champ
  chunké. C'est le prix d'une intensité PAR TRAIT dans un chunk qui en mêle des
  centaines ; une intensité par chunk aurait grainé les voisins.
- **La persistance de brosse est ADDITIVE** : un enregistrement d'avant la
  tranche n'a pas de champ `grain`, et son absence est légitime — on retombe sur
  zéro, qui est l'usine, sans jeter la mémoire de brosse (leçon n°80).

### Réserves dites franchement

1. **LEVÉE — « LE MOTIF NE S'ALIGNE PAS ENTRE LE VIF ET LE MONTÉ » : le moteur
   était EXACT, c'était la sonde** (leçon n°87). L'autopsie, en trois temps :
   - **L'oracle a séparé ce que la comparaison confondait.** Le bruit de
     `grain.ts` recalculé en JS depuis le monde, corrélé à chaque capture : le
     VIF collait à l'oracle (**−0,9999**) pendant que le monté décrochait
     (−0,62 au meilleur décalage) — or les deux étaient exacts À L'ÉCRAN, et
     un seul était déformé par l'instrument.
   - **Le shader de débogage a donné le chiffre qui accuse.** `fract(vMonde)`
     rendu en couleur : le « désaccord » est un décalage CONSTANT de
     **(+4,02, +4,02) px = −(380, 444) mod 64** — l'origine du CADRE
     d'extraction de la sonde. `extract.pixels` à cadre (fx,fy) re-rend la
     cible avec une racine translatée, et la reconstruction écran → monde du
     shader la répercutait. Le **−0,14 « sans pic ±6 px »** de la première
     passe s'explique au px près : son cadre (470,280) fabriquait un fantôme
     de (42,40) ≡ (−22,−24) — hors de sa fenêtre de recherche.
   - **Cadre aligné sur le motif (384,448) : −0,9999.** Vif et monté sont
     identiques à l'écran ; le « fourmillement au lâcher » écrit dans la
     première passe était une INTERPRÉTATION de la mesure, pas une
     observation.

   **Et l'autopsie a payé deux fois** : si la reconstruction dépendait du
   repère de la passe, alors toute passe pilotée mentait aussi — l'EXPORT
   (caméra pilotée hors ticker : échelle et position fausses) et les vignettes
   (cadre de contenu). D'où le changement de conception livré dans cette
   passe : **l'ancre par chunk** (`uGrainMonde`, affine locale → monde,
   constante de naissance, rafraîchie au seul site qui déplace un chunk né —
   le rebasage). Programme GL et groupe d'uniformes de frame partagés, trois
   flottants par chunk ; le neutre est resté bit-identique dans les trois
   modes. Reste une limite CONCEPTUELLE assumée, hors tranche : un REBASAGE de
   l'origine flottante (|centre|·zoom ≥ 1e12) redistribue le champ de grain
   sous l'encre (le monde entier change de coordonnées, le motif est
   périodique en monde) — vrai de toute matière procédurale ancrée au monde,
   quel que soit le repère choisi.

2. **L'HISTOIRE DU MODÈLE D'ALPHA, gardée parce qu'elle explique le diff.** Moduler l'ALPHA d'un ruban qui se RECOUVRE lui-même ne peut pas
   donner un grain stable : le ruban est une union de quads et de disques (un
   disque à chaque sub-point, c'est ce qui le rend étanche à tout zoom), et
   chaque fragment recompose vers l'opaque — `α = 1 − (1 − a)^n`, où `n` est le
   nombre de recouvrements locaux. Le grain visible dépend donc de la
   GÉOMÉTRIE, pas de la texture.

   **Mesuré, et sans appel** — moyenne d'alpha sur un aplat, contre ce que la
   formule prédit :

   | intensité | attendu | mesuré | min | max |
   |---|---|---|---|---|
   | 0 | 255,0 | 255,0 | 255 | 255 |
   | 0,25 | 223,1 | **254,7** | 242 | 255 |
   | 0,5 | 191,3 | **252,6** | 201 | 255 |
   | 1 | 127,5 | **230,5** | 42 | 255 |

   Le `min` de 42 à intensité 1 prouve que la modulation est bien APPLIQUÉE par
   fragment ; la moyenne de 230 prouve qu'elle est ensuite LAVÉE par le
   recouvrement. Et c'est aussi pourquoi les deux chemins ne s'accordent pas :
   corrélation vif ↔ monté de **0,03** sur 42 000 pixels, avec des amplitudes
   voisines (2,85 et 3,23) mais des motifs sans rapport — leurs structures de
   recouvrement diffèrent (le ruban vif blende sans test de profondeur, le
   chunk avec). Témoin propre : sans grain, les deux images ont un écart-type
   de **0,00**.

   **CORRIGÉ dans cette tranche** : l'encre opaque module désormais sa COULEUR
   vers le papier, alpha plein — tous les fragments d'un même point monde
   écrivent la même valeur, et le recouvrement devient sans effet. Mesuré
   après : l'amplitude rejoint la prédiction et les deux chemins l'ont à
   1,004 près.

3. **LE GRAIN NE S'APPLIQUE QU'À L'ENCRE OPAQUE** (arbitrage de la vague). Sur
   une brosse translucide — le surligneur — l'intensité est **ignorée**, parce
   que ramener la couleur vers le papier y ÉCLAIRCIRAIT au lieu d'amincir : un
   contresens visuel. Le refus est posé en UN point (`brushParams`), donc aucun
   chemin ne peut y échapper. **QUESTION DE GATE** : veux-tu du grain sur le
   surligneur un jour ? Si oui, c'est un chantier de composition à part entière
   (un troisième modèle, à concevoir), pas une ligne.
4. **Ce qui n'est PAS dans cette vague, et n'y rentrera pas par cette porte** :
   les grains *Moving*, Shape Source, Dual Brush et le Stamp Color Jitter de
   Procreate. Ils présupposent tous un **tampon répété le long d'un chemin**, là
   où notre trait est un ruban continu — c'est le mur n°1 du plan, et c'est un
   second tessellateur, donc une vague, pas une tranche.
5. **LEVÉE — la TAILLE du motif est persistée** : meta `grain` du document,
   clef ADDITIVE (un enregistrement d'avant la tranche n'en a pas et retombe
   sur 64 px, l'usine), EFFACÉE quand la valeur revient à l'usine (le motif
   d'extinction des guides et du texte — commit 5060099). L'INTENSITÉ, elle,
   se persiste avec la brosse depuis la première passe. `?seed=` coupe tout,
   comme toujours. **Mesuré au banc** (profil jetable, vraie IndexedDB) :
   128 → clef = 128 sur disque → relue 128 au rechargement ; retour 64 →
   clef ABSENTE (pas « 64 stocké ») → relue 64 ; meta trafiquée à 99999 →
   **clampée à 512 au chargement** (la validation mord, le document reste
   intact) ; sous `?seed=`, un réglage à 256 ne touche pas un octet de la
   clef. La bascule Galerie et le boot passent par LE MÊME chargeur
   (`chargerGrainTaille`, jumeau de `chargerGuides` : il valide, il
   applique, il n'écrit jamais — la boucle d'écriture est fermée par
   construction, pas par un drapeau).

   **Deux réserves de la persistance, dites franchement** :
   - **le format `.encre` ne porte PAS la taille du motif** (son manifeste
     s'arrête à `texte`) : exporter un dessin grainé à 200 px puis le
     réimporter le ramène à 64 — l'intensité par trait, elle, voyage avec
     les traits. La lacune est NOMMÉE dans le code à l'endroit exact où le
     format la comblera (5 sites + validation = un autre diff). QUESTION DE
     GATE : la taille du motif doit-elle entrer au format `.encre` ?
   - `markGrain` s'arme même quand le curseur revient à sa valeur de départ
     (la porte enregistre une INTENTION, pas un delta) — une écriture
     débouncée de plus, sans conséquence, dite quand même.
6. **FERMÉE (re-garde) — les tuiles recuisent au REPOS du curseur.** La
   seconde garde a montré qu'en champ lointain (chunks cachés) le curseur de
   taille ne faisait plus RIEN à l'écran (leçon n°14). Correctif : pendant le
   glissement les tuiles restent GELÉES (aucun clignotement — un clear par
   cran aurait fait flasher le champ lointain en papier), et la recuisson part
   au REPOS du curseur, branchée sur `reposReglages` du Studio dont elle
   hérite les quatre sorties (fin de glissement, bouton, fermeture, `blur`).
   Mémo par VALEUR (`grainTailleDesTuiles`), pas par drapeau (leçon n°49) : un
   repos sans changement ne coûte qu'une comparaison. **Mesuré (chunké,
   `farMode` + couverture complète)** : pendant le réglage 64→128, capture
   IDENTIQUE à l'avant (−0,6587 vs oracle-64, au chiffre près) ; après le
   repos, −0,92 vs oracle-128 (témoin 64 : −0,11) ; un second repos sans
   changement rend une capture BIT-IDENTIQUE. Le compromis assumé et écrit :
   pendant le glissement, le champ lointain garde l'ancienne taille jusqu'au
   relâché. Note de la garde, versée ici : `__encre.grainOps` n'expose que la
   moitié VIVANTE (`taille`) — le REPOS n'a pas de porte de banc, et ma mesure
   l'a atteint par `window.blur` (l'une de ses quatre sorties réelles). Un
   `grainOps.repos()` rendrait les deux régimes prouvables par la même porte ;
   à ajouter à la première tranche qui re-touche ce fichier.
7. **Les répliques de symétrie échantillonnent le grain à la position monde de
   la SOURCE**, pas à la leur — comportement STRICTEMENT identique à la
   première passe (les UV vivaient déjà dans la géométrie partagée), donc pas
   une régression, mais peut-être un défaut à part entière : les huit copies
   d'un trait grainé portent le même motif. À arbitrer au gate.
8. Au démarrage d'un glisser de sélection, un shader de grain est alloué PAR
   trait grainé sélectionné (~1 µs pièce) — l'ancien code allouait au même
   endroit un canvas + une texture de 256 Ko par trait ; ce n'est plus une
   classe de coût, c'est dit pour l'honnêteté.

---

## DOSSIER DE GATE — vague 8 (2026-08-01) — la vague est complète, à toi

**Huit tranches livrées sur neuf**, tip `2a59aee` sur `vague8-texte`, `main`
intact. La neuvième — **la 8.8, les glyphes PLEINS — est REPORTÉE avec son
chiffre** (14 à 22 h, dominées par la dispersion sur 12 sites de
re-tessellation, pas par l'algorithmique) : c'est la décision d'orchestration
n°44, et sa question de gate est la plus lourde de la vague.

Ce que la vague livre, en une ligne : des guides qui vivent **dans le monde**
(symétrie V/H/Quadrant/Radial + rotationnel, grille/isométrique/points,
perspective 1-3 points), le **Drawing Assist par calque**, **QuickShape à 6
formes sur 6**, le **texte en contour** (parseur TrueType maison, cinq fontes
embarquées, import de tes fichiers) et le **grain « Texturized »**.

Régime inchangé : marathon, aucun arrêt de tranche pour test manuel, filet
technique entier (garde adverse bloquante, banc réel, un commit par tranche).
**Le gate global couvre désormais les vagues 4 → 8** ; rien ne merge sur `main`
sans ton « c'est bon ».

Et une chose la distingue des vagues 5 à 7 : celles-ci étaient **additives par
construction**. Pas celle-ci. Le Drawing Assist s'insère entre ta main et le
pixel, la symétrie duplique dans le chemin de finalisation, et le grain a
**modifié le shader du moteur**. C'est ce qui fait du point 0 ci-dessous non pas
une formalité mais **la** promesse de la vague : à chaque tranche livrée, les
trois empreintes de référence sont revenues **au bit** — `?seed=1` `fd9235d8` /
`f752cbb1` / 7 231 px ; `?seed=8000` `add7494` / `4283bb5f` / 10 589 ;
`?seed=1&legacy=1` `fd9235d8` / `3fe1a57a` / 7 230 — avec contre-preuve à chaque
fois (témoin décalé d'un pixel : `910f419b` / `954f4a2d`). Le banc dit que rien
n'a bougé ; c'est ta main qui tranche.

### Ordre de passage conseillé

L'ordre du fichier n'est PAS l'ordre de test. Celui-ci va du **passif au
prescriptif** : d'abord ce qui ne fait que se montrer (les guides), ensuite ce
qui prend la main sur ton trait (l'assistance, QuickShape), enfin ce qui ajoute
de la matière (le texte, le grain). Chaque bloc renvoie aux **gestes déjà
numérotés** dans sa section — ce tableau orchestre, il ne récrit pas.

| # | Section | Gestes | Pourquoi ici | Arbitrages |
|---|---|---|---|---|
| **0** | **LE NEUTRE** (en tête de fichier) | ses **4** points | Guides éteints, le trait doit être celui de la vague 7. Le shader du moteur a changé : si le trait « traîne » ou si la pression du premier trait diffère, **tout s'arrête là** | — |
| 1 | **8.1 — Socle + symétrie V/H** | 11 gestes | Le socle de tout le reste (nœuds, éditeur, persistance, rebasage). Le geste **6** — un posé à l'endroit exact du nœud, éditeur fermé, **dessine** — est la garantie qui protège ton geste dans les quatre tranches de guides | 1-6 |
| 2 | **8.2 — Symétrie complète** | 7 gestes | Enchaîne directement : même axe, mêmes nœuds, quatre modes de plus. Le point de ressenti est le geste **6**, le lâcher en radial (8 traits finalisés d'un coup) | 7-11 |
| 3 | **8.3 — Grilles** | 7 gestes | Premier guide purement visuel. Le geste **1** porte **la** question à l'œil de la vague : le pop d'alpha au franchissement de décade (réserve n°1, chiffrée, deux sorties écrites) | 12-16 |
| 4 | **8.4 — Perspective** | 7 gestes | Même famille que la grille, une grammaire de plus (taper POSE quelque chose). Le geste **5** re-vérifie la garantie du posé, sur un guide qui, lui, s'édite au canevas | 17-21 |
| 5 | **8.5 — Drawing Assist** | 7 gestes | **La bascule de la vague** : à partir d'ici, un guide agit sur ton trait. À faire quand les quatre guides te sont familiers, sinon tu ne sauras pas ce qui te surprend | 22-26 |
| 6 | **8.6 — QuickShape** | 5 gestes | Juste après, parce que la 8.5 a mesuré leur **collision** (une forme cristallisée quitte la règle en silence, réserve n°1 de la 8.5) : tu juges les deux d'affilée | 27-30 |
| 7 | **8.7 — Texte** | 10 gestes | Bloc autonome, le plus long. Prévois un `.ttf` ou un `.ttc` du Mac pour le geste **8** (`/System/Library/Fonts/`) — et sache d'avance qu'un `.otf` PostScript sera refusé, en le disant | 31-43 |
| 8 | **8.9 — Grain** | 9 gestes | En dernier parce qu'il se juge sur du dessin déjà fait. Gestes **3** et **4** = les deux points de ressenti (le grain collé au dessin en panant, le motif qui grandit au zoom — arbitrage 45, vraie question de gate) | 45-48 |
| — | **8.8 — Glyphes pleins** | aucun (reportée) | Rien à tester : à **décider**. Sa question de gate est à la fin de sa section | 44 |

Les durées ne sont pas données : elles seraient une estimation d'orchestration,
pas une mesure. Chaque bloc est autonome et peut s'étaler sur plusieurs
sessions — à condition de refaire **le point 0** à chaque reprise.

### Les trois choses à regarder même si tu manques de temps

1. **Le neutre**, guides éteints (les 4 points). C'est la seule vague depuis la 4
   qui a touché le chemin d'ingestion ET le shader du moteur. Le banc dit
   bit-identique dans les trois modes ; ton doigt est le juge de paix.
2. **Le verrou du Drawing Assist** (8.5, gestes 2 et 3) : le trait part libre sur
   8 px d'écran, puis il ne quitte plus son axe jusqu'au lâcher. Aide ou prison ?
   C'est la seule chose de la vague qui décide **à ta place** pendant le geste.
3. **Le grain en panant et en zoomant** (8.9, gestes 3 et 4) : il est collé au
   dessin — c'est voulu — donc il **grossit** quand tu zoomes, à l'inverse de
   Procreate. Les deux sont défendables et je ne peux pas choisir pour toi.

### Les 48 arbitrages, vérifiés un par un

**Compte : 48**, série continue **1 → 48**, sans trou ni doublon (vérifiée
numéro par numéro dans les neuf sections). Répartition : 8.1 → 6, 8.2 → 5,
8.3 → 5, 8.4 → 5, 8.5 → 5, 8.6 → 4, 8.7 → 13, 8.8 → 1, 8.9 → 4 ; somme = 48.

⚠️ **Un défaut de numérotation, dit plutôt que maquillé.** Les **cinq décisions
de cadrage** (section « Les ARBITRAGES de la vague », en tête de fichier) portent
elles aussi les numéros **1 à 5**, et entrent donc en collision avec les
numéros 1 à 5 de la 8.1. La vague 7 n'avait pas ce défaut (série unique 1→44) ;
ici la 8.1 a redémarré à 1. **Convention pour lever l'ambiguïté** : les décisions
de cadrage se citent par leur **LETTRE** (A, B, C, D, E — c'est ainsi que le plan
`docs/vague8-tranches.md` §4 les nomme), les arbitrages de tranche par leur
**numéro**. Rien d'autre n'est ambigu.

**Les cinq décisions de cadrage** (détail : en tête de ce fichier) — **A** la
symétrie fabrique de vrais traits séparés ; **B** les guides vivent dans le
monde, pas sur l'écran ; **C** le Drawing Assist projette dur et verrouille
l'axe ; **D** la grille change de pas quand tu zoomes ; **E** le texte arrive en
contour d'abord, en plein ensuite.

**Tranche 8.1 — socle + symétrie V/H**

1. La symétrie duplique aussi la **gomme** (même chemin de finalisation que l'encre ; l'exclure aurait demandé une exception).
2. **Échap ferme l'éditeur, il n'éteint pas le guide** — éteindre a son propre bouton, « Aucun ».
3. **Les nœuds n'existent que l'écran d'édition ouvert** : c'est ce qui interdit à un guide allumé de voler un posé de pinceau. Prix : rouvrir le panneau pour déplacer l'axe.
4. **L'axe naît au centre de la VUE**, pas au point (0, 0) — sur un canvas infini, zéro n'est pas un lieu.
5. **Les répliques ont des `order` CONSÉCUTIFS**, pas partagés : ce sont deux traits, donc un translucide **s'assombrit** là où il recouvre sa réplique (comme dans Procreate).
6. **« Verticale » = axe vertical**, donc miroir gauche/droite (vocabulaire Procreate), écrit en toutes lettres dans le panneau.

**Tranche 8.2 — symétrie, modes complets**

7. **Rotationnel = le groupe CYCLIQUE de même ordre** (lecture du handbook : les réflexions sont remplacées par des rotations, à nombre de copies constant).
8. **Conséquence assumée : en rotationnel, Verticale et Horizontale font la même chose** — la note du panneau le DIT plutôt que de griser (le grisage ferait perdre le choix V/H au décochage).
9. **Les lignes du guide restent affichées en rotationnel** : elles ne sont plus des miroirs mais elles disent le centre et les secteurs.
10. **Un seul angle pour tout le faisceau** — on ne peut pas incliner un axe seul (modèle Procreate).
11. **Le schéma persisté porte une VERSION** (`v: 2`), pour que la garde de la leçon n°80 distingue un champ jamais existé d'un champ manquant.

**Tranche 8.3 — grilles**

12. **Trois modes, un seul éditeur** (grille, isométrique, points partagent modèle, nœuds, persistance, rendu) ; seul réglage ajouté : le **pas**, commun aux trois.
13. **La bande lisible est [24, 240) px, pas [24, 160)** : avec des décades pures, la borne du plan est **arithmétiquement impossible**. Décades gardées, bande ancrée sur le seuil bas ; le fondu ramène la densité **perçue** entre 24 et 120 px.
14. **L'isométrique est à 30° / 150° / verticale** (convention du dessin technique ; le handbook hésite).
15. **Les points n'ont pas de subdivision** — une décade de plus les multiplierait par cent.
16. **Le pas est une LONGUEUR, pas un lieu** : il ne participe donc pas au rebasage d'origine flottante (prouvé au banc plutôt que raisonné).

**Tranche 8.4 — perspective**

17. **Densité angulaire BINAIRE (×2), pas décimale** — et comme le rapport de la bande égale le rapport de subdivision, le franchissement y est **continu en alpha comme en ensemble** : c'est exactement ce que les décades de la grille ne peuvent pas offrir, donc la sortie si le pop de la 8.3 te gêne.
18. **Le point à l'infini est une BRANCHE, pas un accident** : au-delà d'une distance, les rayons deviennent des parallèles, et le banc l'exerce.
19. **L'horizon se DÉDUIT des points de fuite, il ne se règle pas** (Procreate le laisse glisser ; un horizon qui contredirait ses points serait une figure fausse).
20. **Retirer un point se fait au bouton, en un clic**, sur le point sélectionné — pas de confirmation en deux temps.
21. **La sélection d'un point n'est pas persistée** : c'est une intention d'édition, pas une propriété du dessin.

**Tranche 8.5 — Drawing Assist**

22. **L'assistance ne s'applique PAS à la symétrie** (le handbook range deux choses sous le même mot). **Divergence restante** : chez Procreate la réplication elle-même est conditionnée au calque assisté ; chez nous elle s'applique partout depuis la 8.1.
23. **La règle est posée par le POSÉ**, pas par la ligne de guide la plus proche — snapper sur la plus proche téléporterait le premier pixel du trait.
24. **Projection DURE, pas attraction molle** (décision C ; le handbook autorise ailleurs l'autre lecture).
25. **La gomme est contrainte elle aussi** — même ingestion, et une règle valable pour l'encre mais pas pour la gomme serait une surprise de plus à retenir.
26. **Allumer l'assistance sans guide réactive le dernier utilisé** ; si le document n'en a jamais eu, l'assistance **refuse en le disant** (leçon n°64).

**Tranche 8.6 — QuickShape**

27. **UNE détection pour trois formes** : triangle, quadrilatère et poly-ligne sortent du même calcul (Douglas-Peucker, puis classement par nombre de coins et fermeture).
28. **Le test de polygone fermé passe AVANT celui de l'ellipse** — correctif d'un défaut **pré-existant** (le rectangle se cristallisait en ovale) par l'ORDRE et non par un seuil durci, qui aurait risqué de refuser de vraies ellipses.
29. **Les nouvelles formes s'éditent par une SIMILITUDE** (échelle + rotation autour du centroïde) ; l'étirement non uniforme appartient au mode Edit Shape, qui est la part reportée.
30. **Aucun genre de géométrie nouveau ne descend dans le moteur** : une forme cristallisée est un trait de points ordinaires.

**Tranche 8.7 — texte en contour**

31. **UN BLOC POSÉ EST FIGÉ** : au « Terminé », le texte devient N traits ordinaires et on ne re-tape plus dedans. Corriger = ⌘Z, et on recommence. C'est la divergence de fond avec Procreate, et c'est la 8.8.
32. **Aucun décodeur CFF, aucun WOFF** : un `.otf` PostScript ou un WOFF/WOFF2 est **refusé en le disant** (deux seconds parseurs, pas un réglage). Les `.ttc` du Mac marchent — Helvetica donne 6 faces.
33. **Les polices importées vivent pour la SESSION** ; un document qui réclame une police absente le **DIT** et retombe sur la première embarquée.
34. **Échap POSE, il n'annule pas** ; « Annuler » est un bouton distinct, toujours visible. Un bloc vide sort sans pousser un pas d'undo qui ne défait rien.
35. **⌘Z est REFUSÉ pendant la saisie, en le disant** — sinon il défairait un trait d'AVANT sous un texte pas encore posé. Il n'y a **pas d'undo de frappe**.
36. **La taille du texte est en px de DESSIN**, figés à l'ouverture de la boîte : zoomer pendant la saisie **rapproche** le texte, il ne le grossit pas — comme l'encre déjà posée.
37. **Le souligné est un trait plein**, pas un rectangle en contour (qui donnerait deux lignes parallèles).
38. **Le contour est OBLIGATOIRE dans cette tranche** (décision E), et le panneau écrit ce qui manque avec.
39. **Un septième curseur, hors handbook : l'ÉPAISSEUR du contour** — chez Procreate *Outline* est un booléen sur du plein ; chez nous tout est contour, donc son épaisseur décide de l'allure.
40. **Les fontes embarquées sont RÉDUITES à ~230 caractères latins** (DejaVu, 2,8 Mo → **176 Ko**), glyphes prouvés identiques à l'original (217 caractères × 5 faces, zéro écart, avec contre-preuve). Ni grec, ni cyrillique, ni CJK : pour eux, importer une police complète.
41. **Aucun crénage AUTOMATIQUE** (ni `kern` ni GPOS) : ça se voit sur « AV », « To », « Ya » — et c'est à ça que sert le curseur Crénage.
42. **UN BUDGET DE TRAVAIL, pas seulement une profondeur** (correctif de la garde) : 256 composants par glyphe, 300 000 entrées de table de caractères ; au-delà, le décodage s'arrête et **le dit**. Deux ordres de grandeur au-dessus des vrais glyphes composites.
43. **Un caractère absent de la police se DIT** (nombre de manquants + la sortie), au lieu de ne rien dessiner en silence.

**Tranche 8.8 — glyphes pleins (reportée)**

44. **Je REPORTE la 8.8 plutôt que de la commencer**, avec son tableau de coût (**14-22 h**) : une demi-8.8 serait très exactement la leçon n°66 sur du texte — plein au montage, creux au premier aller-retour de zoom.

**Tranche 8.9 — grain « Texturized »**

45. **Le grain a une taille MONDE, donc il grandit au zoom** — conséquence directe du prélèvement en espace monde, qui est lui-même ce qui le rend stable au pan. Procreate fait l'inverse (finesse constante à l'écran, motif qui nage quand on navigue).
46. **La texture est PROCÉDURALE, pas un fichier** (bruit de valeur, quatre octaves) : aucune licence à documenter, et l'absence de couture devient une **identité** au lieu d'une propriété espérée d'un PNG.
47. **L'intensité est par BROSSE, la taille du motif par DOCUMENT** : un grain est celui du PAPIER, deux échelles sur un même dessin donneraient deux matières étrangères.
48. **La gomme n'est jamais grainée** — sa géométrie sculpte la profondeur ; un grain y ferait des trous dans le trou.

### Les questions de gate, rassemblées

Dire « oui », « non » ou « plus tard » suffit : aucune ne bloque le reste. Les
deux premières sont d'un autre poids que les autres — elles engagent une
direction, pas un réglage.

| # | La question | Siège |
|---|---|---|
| **A** | **Le texte en CONTOUR te suffit-il pour la V1, ou les glyphes PLEINS passent-ils devant la vague 9 ?** Ma lecture : si la V1 doit **annoter** un dessin, les pleins passent devant ; si elle doit **lettrer**, le contour suffit. Coût du plein : 14-22 h | 8.8, § « La question de gate, pour Reda » |
| **B** | **Veux-tu un grain qui appartient au DESSIN (le nôtre, il grandit au zoom) ou à l'ÉCRAN (Procreate, il nage quand on navigue) ?** Les deux sont défendables | 8.9, arbitrage n°45 |
| C | Le **pop d'alpha** de la grille au franchissement de décade (0,600 → 1,000 en une frame, neuf lignes sur dix) **se voit-il** en zoomant lentement ? Deux sorties écrites : déplacer la bascule, ou fondre le principal aussi (une décision de conception) — plus une troisième, passer la grille en ×2 comme la perspective | 8.3, réserve n°1 ; arbitrage n°17 |
| D | Le **verrou** du Drawing Assist (axe choisi à 8 px, plus rien ne le change) se sent-il comme une aide ou comme une contrainte ? Et 8 px est-il le bon endroit ? | Cadrage C ; 8.5, gestes 2-3 |
| E | Veux-tu une **aimantation qu'on peut forcer** plutôt que la projection dure ? | 8.5, arbitrage n°24 |
| F | Veux-tu qu'une forme **QuickShape cristallisée reste calée sur le guide** ? Aujourd'hui elle quitte la règle **en silence** (0,00° contraint → 47,98° après cristallisation) | 8.5, réserve n°1 ; 8.6, réserve n°3 |
| G | Veux-tu qu'un **calque puisse échapper à la symétrie** (c'est le modèle Procreate ; chez nous elle s'applique partout depuis la 8.1) ? | 8.5, arbitrage n°22 |
| H | La symétrie fabrique de **vrais traits séparés** : gommer un côté ne gomme pas l'autre, le lasso peut n'attraper qu'une moitié. Attendais-tu qu'ils restent solidaires ? | Cadrage A ; 8.1, réserve n°3 |
| I | Veux-tu **gommer en miroir** par défaut ? | 8.1, arbitrage n°1 |
| J | Les guides **vivent dans le monde** (ils glissent et zooment avec le dessin) : c'est bien ce que tu veux ? | Cadrage B |
| K | La grille **change de pas au zoom** (règle graduée) ou tu préfères un **pas fixe** réglé une fois pour toutes ? | Cadrage D |
| L | Le **rotationnel** : ma lecture du handbook (rotations au lieu de réflexions, nombre de copies constant) est à juger sur un « L » | 8.2, arbitrages n°7-8 |
| M | Texte : « **⌘Z et je retape** » te suffit-il, ou veux-tu un bloc ré-éditable (c'est la 8.8) ? | 8.7, arbitrage n°31 |
| N | Texte : **fermer le panneau, ou changer d'outil, doit-il poser le bloc** ? Aujourd'hui la saisie survit (deux indicateurs restent : la boîte et le bouton allumé) | 8.7, réserve n°7 |
| O | Veux-tu du **grain sur le surligneur** un jour ? Si oui, c'est un troisième modèle de composition à concevoir, pas une ligne | 8.9, réserve n°3 |
| P | La **taille du motif de grain doit-elle entrer au format `.encre`** ? Aujourd'hui le manifeste s'arrête à `texte` : exporter un dessin grainé à 200 px puis le réimporter le ramène à 64 (l'intensité, elle, voyage avec les traits). Lacune nommée dans le code à l'endroit exact où le format la comblera : 5 sites + validation | 8.9, réserve n°5 |
| Q | Les **répliques de symétrie échantillonnent le grain à la position monde de la SOURCE** : les huit copies portent le même motif. Comportement identique à la première passe (donc pas une régression), mais peut-être un défaut à part entière | 8.9, réserve n°7 |

### Les réserves ouvertes, une ligne chacune

- **8.1** — aucun **raccourci clavier** pour les guides ; le nœud vert tourne l'axe **sans lecture d'angle** pendant le geste (la 3E, elle, l'affiche) ; une réplique n'est pas liée à son original (réserve n°3 = question **H**).
- **8.2** — le **radial est fixé à 8 segments** (une table à changer, rien dans l'UI, rien de mesuré à 6 ou 12) ; rien n'empêche de poser l'axe **hors de l'écran** puis de dessiner (les répliques atterrissent loin de la vue) ; le résidu de réflexion du radial (**0,072**) n'est pas nul — les axes diagonaux sont rééchantillonnés par la grille de pixels, sub-pixel mais mesurable.
- **8.3** — le **pop d'alpha** (question **C**) ; **pas de snap** (c'est la 8.5, et c'est voulu : le plan sépare le guide et l'assist pour que le gate reste décidable) ; le nombre de lignes n'a **pas de plafond dur** (borné par la règle, pas par un garde — un plafond jamais atteint serait un chemin non exercé).
- **8.4** — l'**horizon ne se déplace pas indépendamment** (n°19) ; un point de fuite aux **coordonnées non finies** tombe dans la branche du point à l'infini et n'y trace qu'une ligne (inoffensif et borné, mais indevinable).
- **8.5** — **QuickShape éteint l'assistance en plein geste et ne le dit pas** (question **F**) ; le **seuil de 8 px est en pixels ÉCRAN**, donc au zoom ×40 la zone libre fait 0,2 px de monde ; **l'assistance ne se voit pas AVANT de dessiner** (Procreate non plus, mais candidat d'amélioration si le verrou surprend).
- **8.6** — le **second doigt n'est pas livré** (contrainte cercle/carré/équilatéral + crans de 15°, **un seul geste** dans le handbook) : il entre en collision frontale avec la grammaire à deux doigts déjà livrée (pincement = zoom, tap deux doigts = annuler), ça se conçoit avec toi ; le **mode Edit Shape n'est pas livré** (nœuds déplaçables — une tranche à lui seul) ; les seuils sont réglés sur des gestes **synthétiques** (tremblement simulé ±2,2 px), et le chiffre à bouger si ta main tremble autrement est la tolérance de simplification (4,5 % de la diagonale).
- **8.7** — **pas de CFF, pas de WOFF** (une part réelle de ta bibliothèque `~/Library/Fonts` sera refusée, en le disant) ; **bloc figé** (question **M**) ; **polices importées non persistées** ; **pas de crénage automatique** ; une **fonte piégée est BORNÉE, pas refusée à l'import** (refuser le fichier entier ferait payer ses 6 000 glyphes à toutes les polices honnêtes) ; **pas de sélection de texte à la souris** ni de ⌘V ; **bloc plafonné à 1 000 caractères**, refus dit ; **fermer le panneau ne ferme pas la saisie** (question **N**) ; les **surrogates UTF-16** comptent pour deux caractères au curseur.
- **8.9** — le **grain ne s'applique qu'à l'encre opaque** (question **O**) ; le **`.encre` ne porte pas la taille du motif** (question **P**) ; les **répliques de symétrie** échantillonnent au monde de la source (question **Q**) ; `markGrain` s'arme même quand le curseur revient à sa valeur de départ (une écriture débouncée de plus, sans conséquence) ; **pendant le glissement du curseur de taille, le champ lointain garde l'ancienne taille** jusqu'au relâché (compromis assumé contre un clignotement) ; `__encre.grainOps` n'expose que la moitié **vivante** — le REPOS n'a pas de porte de banc, à ajouter à la première tranche qui re-touche ce fichier.
- **Toute la vague** — **aucun test au stylet réel ni au tactile** : tout est joué en événements synthétiques. Poser un point de fuite du doigt pendant qu'un autre doigt navigue, dessiner à la Wacom sous assistance, cristalliser au stylet : trois cas que seul ton matériel exercera.
- **Ce qui n'entrera pas par cette porte** — grains *Moving*, Shape Source, Dual Brush, Stamp Color Jitter : tous présupposent un **tampon répété le long d'un chemin** là où notre trait est un ruban continu. C'est un second tessellateur, donc une vague, pas une tranche (mur n°1 du plan).

### Les défauts PRÉ-EXISTANTS mesurés en gatant

Quatre, tous antérieurs au diff de leur tranche, tous mesurés plutôt que déduits :

1. **Le rectangle cristallisait en OVALE** (le test d'ellipse absorbait tout ce qui se referme). **CORRIGÉ en 8.6** par l'ordre des tests ; la preuve chiffrée est que le quadrilatère rendait, avant le diff, l'empreinte de l'ellipse. Leçon versée : *un classifieur à une seule classe n'en est pas un* — le correctif juste n'est pas un seuil, c'est une alternative. (§ 8.6, arbitrage n°28)
2. **Une clef de persistance ne pouvait pas s'EFFACER** : les files testaient leur VALEUR pour décider d'écrire, si bien qu'éteindre la symétrie laissait `symetrie` sur le disque et la ramenait au rechargement. **Mesuré, pas déduit** (allumer → recharger → éteindre → recharger → toujours là), avec sonde qualifiée (le même protocole sur le texte passait). **CORRIGÉ dans un diff SÉPARÉ**, `src/persist.ts` seul, commit `5060099` ; les quatre autres files n'avaient pas ce défaut et n'ont pas été touchées. (§ 8.7, réserve n°10)
3. **Un second pointeur combiné à Espace, à la molette ou à la touche `R` pendant un trait passe par `panDirect`, hors du gel de caméra** (`nav.ts:583`). Relevé par la garde en vérifiant la 8.5, plus large qu'elle, **non corrigé** — consigné pour ne pas être redécouvert. L'assistance suppose la caméra gelée pendant le geste, et elle l'est par tous les chemins ordinaires (prouvé par la garde). (§ 8.5, réserve n°6)
4. **Tant qu'aucun chunk n'existe, les réglages de frame du grain ne s'écrivent nulle part** : un chunk créé en cours de frame rend sa PREMIÈRE frame aux valeurs d'usine si le document en a d'autres. Une frame, encre grainée seulement. **Signalé, pas corrigé** (mot pour mot le cas d'avant le diff). (§ 8.9, banc)

Et une **fuite documentée hors tranche** : `programData.uniformDirtyGroups` côté
Pixi, quelques dizaines d'octets par chunk **créé** dans la session, jamais
nettoyés — quelques Mo après une très longue session de zoom continu. La fuite
jumelle, elle, est **fermée** (`shader.destroy()` dans `Chunk.destroy()` : sans
lui, chaque chunk recuit laissait deux écouteurs de plus, à vie).

## SIGNALEMENT DU GATE MANUEL (2026-08-02, Reda — capture) — AUTOPSIÉ

**Symétrie active + dézoom : « l'encre se modifie et ne respecte pas les
tailles ».** Constaté sur un canvas réel (guide Symétrie verticale, miroir,
plusieurs traits épais), au dézoom l'encre semble changer d'aspect/d'épaisseur.
Trois pistes avaient été ouvertes : (a) LOD/re-tessellation au zoom qui traite
différemment les copies assistées ; (b) Thickness Lock compté sur le trait
source mais pas sur ses copies ; (c) transitoire de recuisson des tuiles
(défaut connu de « zone froide »).

### Le banc (2026-08-02) — un A/B qui doit innocenter ou accuser

Harnais Playwright sur le serveur de dev, Chromium hors écran, profil éphémère
(la base de Reda n'est jamais touchée). Brosse de **40 px**, tracés par de vrais
`PointerEvent` avec **départ lent** (leçon n°59). Mesure au **pixel** sur le
rendu — pas une sonde de texte : sur une ligne de balayage horizontale, la
largeur de chaque plage d'encre.

- **VOLET A** — symétrie `v` armée, **un** trait tracé à 200 px à gauche de
  l'axe, sa réplique émise à droite.
- **VOLET B** — contre-preuve : symétrie ÉTEINTE, **deux** traits tracés à la
  main aux **mêmes** positions écran.
- Six paliers de dézoom communs : ×1 → ×0,5 → ×0,25 → ×0,125 → ×0,0625 → ×0,03125.

### (a) et (b) — INNOCENTÉES, au chiffre

Largeurs mesurées, source et réplique, aux six paliers :

| zoom | attendu | **A — symétrie** | **B — à la main** |
|---|---|---|---|
| ×1 | 40 | **48 / 48** | 48 / 48 |
| ×0,5 | 20 | **24 / 24** | 24 / 24 |
| ×0,25 | 10 | **12 / 12** | 12 / 12 |
| ×0,125 | 5 | **6 / 6** | 6 / 6 |
| ×0,0625 | 2,5 | **3 / 3** | 3 / 3 |
| ×0,03125 | 1,25 | **2 / 2** | 2 / 2 |

**Écart source/réplique : 0 pixel aux six paliers**, et la colonne A est
identique à la colonne B. Le rapport suit exactement le zoom (le surplus
constant sur l'attendu est l'antialiasing, il vaut pareil des deux côtés).
Sondes : les deux traits portent `size: 40`, `drawZoom: 1`, `thicknessLocked:
false` — la réplique hérite explicitement de `rec.thicknessLocked` et de
`rec.drawZoom` dans `emettreRepliques` (`main.ts`). **La piste (b) n'a pas de
siège dans le code, et la piste (a) est démentie par la mesure.**

### (c) — RÉELLE, mais INDÉPENDANTE de la symétrie

Le banc A/B ne l'atteignait pas (2 traits : `farMode` reste faux, aucune tuile
cuite). Rejoué sur un document **dense** (semis 20 000 + 4 traits épais), en
comparant l'image **2 frames après le dézoom** à l'image **au repos**, pixel à
pixel :

| zoom | `farMode` | pixels qui bougent, **symétrie ON** | **symétrie OFF** |
|---|---|---|---|
| ×0,25 | non | 68 748 (6,71 %) | 68 537 (6,69 %) |
| ×0,0625 | oui | 51 173 (5,00 %) | 76 976 (7,52 %) |
| ×0,015625 | oui | 40 637 (3,97 %) | 40 712 (3,98 %) |
| ×0,001 | oui | 323 (0,03 %) | 323 (0,03 %) |

Le transitoire est **gros** — jusqu'à 7,5 % de l'écran change entre l'instant où
le dézoom s'arrête et l'instant où l'image se pose — et il est **le même avec et
sans symétrie** (0,3 % d'écart au premier palier ; là où l'écart est large,
×0,0625, c'est la symétrie qui en a le MOINS). C'est le défaut de zone froide
déjà consigné (tranche D), pas un défaut de la vague 8.

### (d) — LA CAUSE PROBABLE, qui n'était dans aucune des trois pistes

L'A/B a fait apparaître une grandeur qu'aucune hypothèse ne prévoyait :
**l'écart d'encre entre le volet A et le volet B vaut 1 600 px, CONSTANT aux six
paliers.** Un écart qui ne dépend pas du zoom n'est pas un défaut d'échelle :
c'est un objet à **taille écran**. Ici, l'axe du guide — 2 px de large mesurés
(réglage 1,5), sur 800 px de haut.

Sa part du poids visuel, elle, explose :

| zoom | encre du dessin | axe du guide | l'axe pèse |
|---|---|---|---|
| ×1 | 27 586 px | 1 600 px | **5,8 %** |
| ×0,25 | 1 746 px | 1 600 px | **92 %** |
| ×0,0625 | 116 px | 1 600 px | **1 379 %** |
| ×0,03125 | 38 px | 1 600 px | **4 211 %** |

Au palier le plus profond, **le trait de 40 px et l'axe du guide font tous les
deux 2 px de large**. Le dessin rétrécit, le guide non. Sur la planche-contact,
au troisième palier, l'œuvre est un point et la ligne bleue barre tout l'écran.

C'est très probablement ce que Reda a vu : l'image « se modifie » au dézoom et
« ne respecte pas les tailles » — non parce que l'encre change, mais parce que
le repère qui l'accompagne cesse d'être un repère et devient l'objet dominant.

**Ce n'est pas mécaniquement un bug** : un guide est de l'UI, pas de l'encre, et
Procreate le dessine aussi à taille écran constante. Mais Procreate a un canvas
BORNÉ ; nous avons un zoom quasi illimité, donc un régime que la parité ne
couvre pas. **C'est un arbitrage pour Reda**, pas un correctif à décider seul :

1. **ne rien changer** (parité Procreate stricte, le guide est de l'UI) ;
2. **estomper le guide** sous un seuil de zoom — il ne sert plus à rien quand le
   dessin fait 2 px ;
3. **plafonner sa part** : que son épaisseur écran suive l'encre en dessous d'un
   seuil, de sorte qu'il ne puisse jamais peser plus qu'elle.

### Ce que le banc n'a PAS pu atteindre — à confirmer avec Reda

- Le **trait à cheval sur l'axe** (source et réplique superposées) rend un RVB
  **identique au bit aux trois paliers testés** — donc l'échelle y est exacte —
  mais la colonne de l'axe est **couverte par l'overlay** : ce banc ne peut rien
  dire de l'assombrissement d'un translucide sur sa propre réplique. Le dossier
  l'annonce comme voulu (§ 8.1) ; ça reste non mesuré.
- **Aucun stylet réel, aucun tactile** — tout est en événements synthétiques.
- **Un seul calque, une seule brosse.**

**La question qui referme le signalement** : Reda, ce que tu as vu, c'est bien la
ligne bleue du guide qui reste épaisse pendant que le dessin rétrécit ? Si oui,
c'est l'arbitrage (d) ci-dessus. Si tu as vu l'ENCRE elle-même changer
d'épaisseur, alors le banc est passé à côté et il me faut le contexte manquant
(brosse, translucide ou opaque, plusieurs calques, trait à cheval).

Bancs : `banc/symetrie-dezoom.mjs`, `banc/symetrie-angles-morts.mjs`,
planches `planche-a-cheval.png`, `planche-dense-sym.png` (scratchpad de session).

## SECOND SIGNALEMENT DU GATE MANUEL (2026-08-02, Reda — capture) — CORRIGÉ

**« Impossible de désactiver l'option symétrie, même si je choisis une autre
fonctionnalité. »** Capture : bouton Guides allumé, axe vertical tracé, panneau
Calques ouvert par-dessus, dessin symétrique terminé.

### Le banc — clics RÉELS, trois faits indépendants par étape

Aucun appel à `guidesOps` : rien que `page.click` sur les vrais boutons (un banc
qui bascule un drapeau à la main prouverait un chemin que Reda n'a pas). À
chaque étape on lit **trois faits qui peuvent diverger** :

1. le **MODÈLE** — `guides().etat.mode` ;
2. le **RENDU** — les pixels bleus de l'axe sur une ligne de balayage ;
3. l'**INDICATEUR** — la classe `actif` du bouton de la barre haute.

⚠️ Première sonde JETÉE : elle balayait la ligne MÉDIANE, que le popover ouvert
traverse — elle comptait les boutons d'accent du panneau comme de l'axe (12 px
au lieu de 2). Le balayage est descendu sous le popover, et l'écart entre les
deux mesures est resté au rapport comme témoin du piège.

### Le défaut — le modèle et l'indicateur disaient vrai, seul l'écran mentait

| étape | modèle | bouton | **axe au rendu** |
|---|---|---|---|
| au départ | `aucun` | éteint | 0 px |
| symétrie armée | `symetrie` | allumé | 2 px |
| **après « Aucun »** | `aucun` ✅ | éteint ✅ | **2 px** ❌ |
| après « Aucun », Calques ouvert | `aucun` ✅ | éteint ✅ | **2 px** ❌ |
| après changement d'outil | — | — | 2 px ❌ |
| après rechargement de page | `aucun` | éteint | 0 px |

L'axe restait peint **jusqu'au rechargement**. Aucun autre geste ne l'enlevait.
Mesuré aussi : basculer d'un mode à l'autre (symétrie → grille) était DÉJÀ
correct (26 px avant comme après le correctif) — c'est bien « Aucun », et lui
seul, qui était cassé.

### La cause racine — et elle est pire que « cassé »

La branche d'extinction de `dessinerGuides` gardait son `gfx.clear()` derrière
`memo !== null`. Or `setModeGuide` fait `memo = null` — pour invalider le cache
— **avant** d'appeler `repeindre()` : la frame suivante trouvait `mode ===
'aucun'` ET `memo === null`, et sortait sans rien effacer.

**La branche était en fait du CODE MORT.** `memo` n'est assigné qu'en fin de
reconstruction, donc jamais quand le mode vaut `'aucun'` ; et les trois seuls
écrivains du mode (`setModeGuide`, `chargerGuides`, `oublierGuides`) le
nullifient tous. La condition était inatteignable : l'effacement n'a **jamais
tourné une seule fois depuis la 8.1**.

Fond du problème : `memo` portait deux rôles — « le tracé précédent est encore
valable » et « il y a quelque chose à l'écran ». Correctif : un drapeau par fait
(`gfxPorteUnTrace`), écrit aux trois seuls sites qui touchent au contenu de
`gfx`. Leçon n°92.

### La garde adverse — une violation réelle, six points RAS

Elle a relevé que la branche remettait `guidesStats.lignes = 0` **sans**
`pfRegime`, alors que les deux champs sont écrits ensemble, lus ensemble, et que
le contrat écrit du champ dit « Vide hors perspective » : après extinction d'un
guide de perspective, la sonde aurait affirmé sur la même frame `lignes: 0` et
`pfRegime: 'faisceau'`. Avant le diff les deux étaient périmées **ensemble** —
faux mais cohérent ; n'en rafraîchir qu'une fabriquait une sonde qui se
contredit. Vérifiée dans le code, appliquée. Ses six autres points : recensement
des 14 sites qui touchent `gfx` (aucun peintre sans drapeau, et par
construction — les helpers de peinture n'ont pas d'appelant hors
`dessinerGuides`), huit chemins de sortie du mode couverts, TDZ impossible
(aucun cycle d'import, aucune instruction de module avant la déclaration),
convergence en une frame sans ré-armement possible, chemin pointeur→pixel
intact, aucune comparaison numérique nouvelle, aucune régression sur les cinq
modes allumés ni sur les nœuds d'édition.

### Ce qui reste à confirmer par Reda

Le correctif est prouvé au pixel mais **n'a pas encore son feu vert ressenti** :
allumer la symétrie, dessiner, cliquer `Guides → Aucun`, et vérifier que la
ligne bleue disparaît **sans recharger la page**. Puis le refaire avec la
grille, l'isométrique, les points et la perspective — les cinq modes passent par
la même branche.
