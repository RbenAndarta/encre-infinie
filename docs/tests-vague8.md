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
