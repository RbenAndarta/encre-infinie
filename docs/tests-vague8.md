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
