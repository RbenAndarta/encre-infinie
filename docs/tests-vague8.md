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
