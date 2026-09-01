# Tests manuels différés — vague 7 (Galerie, format natif & exports)

> Même régime que les vagues 4→6 (décision Reda 2026-07-29, marathon) :
> aucun arrêt de tranche pour test manuel. CHAQUE tranche committée ajoute
> ici sa section de tests ressentis. Le gate GLOBAL final couvre 4 → N ;
> rien ne merge sur `main` sans le « c'est bon » de Reda.
>
> Branche : `vague7-exports`, chaînée sur `vague6-selections`.

<!-- Chaque tranche ajoute : ## Tranche N — <nom> ; puis une liste numérotée
     de gestes à faire et de ce qui doit être ressenti/vu. -->

## DOSSIER DE GATE (2026-07-31) — la vague est complète, à toi

**9 tranches sur 9 committées** sur `vague7-exports`, toutes passées par la
garde adverse avant commit, `main` intact. Le chemin pointeur→pixel n'a pas été
touché : la vague est additive par construction — elle ajoute des SORTIES, elle
ne change ni le trait, ni la caméra, ni le moteur. C'est ce qui rend le point 0
ci-dessous décisif : s'il cloche, rien d'autre ne compte.

### Ordre de passage conseillé

L'ordre du fichier n'est PAS l'ordre de test. Celui-ci minimise les
allers-retours : les exports d'abord, parce qu'ils se jugent sur **ton** canvas
déjà rempli ; la Galerie ensuite, parce qu'elle est la seule à changer d'état ;
les repères et la référence à la fin, parce qu'ils sont purement additifs et se
testent sur n'importe quel document.

| # | Section | Durée | Pourquoi ici | Arbitrages |
|---|---|---|---|---|
| **0** | **LE NEUTRE** (section suivante) | 5 min | Si le trait, le zoom, l'undo ou les calques ont bougé, **tout s'arrête là** | — |
| 1 | **7.1 — PNG / JPEG** | ~10 min | Le plus simple et le plus visuel : il donne l'œil pour juger tous les autres | 1, 2, 7-13 |
| 2 | **7.8 — Cadre choisi + impression** | ~10 min | Enchaîne sur le PNG : mêmes cadres, plus la région tirée à la main et le DPI | 36-40 |
| 3 | **7.6 — SVG** | ~10 min | Le premier vectoriel. Prévois d'ouvrir un fichier dans un navigateur, et dans Illustrator/Inkscape si tu les as | 6, 26-30 |
| 4 | **7.7 — PDF** | ~10 min | Juste après le SVG : mêmes limites annoncées, tu compares les deux d'un coup | 5, 31-35 |
| 5 | **7.2 / 7.3 — Format `.encre`** | ~10 min | Le filet. À faire AVANT la Galerie : c'est lui qui te protège si la suite tourne mal | 3 |
| 6 | **7.4 — Galerie** | **~20 min** | **La plus risquée** : elle touche la persistance. Le point 4 de sa section (le trait posé moins d'une seconde avant de changer de document) est le test le plus important de toute la vague | 14-18 |
| 7 | **7.5 — Repères** | ~10 min | Additif, et il se teste bien une fois qu'il y a plusieurs documents | 4, 19-25 |
| 8 | **7.9 — Référence** | ~10 min | Additif, indépendant de tout le reste. En dernier parce qu'il n'influence rien | 41-44 |

Compte **~1 h 30** pour tout dérouler. Chaque section est autonome : tu peux
étaler sur plusieurs sessions, à condition de garder le point 0 en tête de
chaque reprise.

### Les trois choses à regarder même si tu manques de temps

1. **Le neutre**, puis **rouvrir ton vrai canvas** : il doit s'ouvrir inchangé,
   sans écran de choix qui s'interpose, sans trait perdu (7.4, point 1).
2. **Le trait posé juste avant de changer de document** (7.4, point 4) : c'est
   la leçon n°36, la plus chère du projet, et c'est le seul endroit de la vague
   où un défaut coûterait du travail.
3. **Un export PNG de ton dessin** (7.1) : si l'image ne ressemble pas à ton
   écran, tout le reste de la vague repose sur du sable.

### Les arbitrages, en un mot

**44 choix** ont été faits en autonomie et attendent ton avis — ils sont listés
juste en dessous, numérotés, et chacun renvoie à la section qui le détaille.
**Dire « oui », « non » ou « plus tard » suffit** : aucun ne bloque le reste, et
aucun n'est irréversible. Les plus susceptibles de te faire réagir : **14** (la
copie de sécurité reste en mémoire au lieu d'être téléchargée), **19** (🐣
Origine = ton premier trait et non le point zéro), **28** (le SVG est lisse à
l'échelle du cadre exporté), **32** (l'opacité de calque densifie les
recouvrements en PDF), **38** (« Crop » n'existe pas comme opération
destructive) et **41** (la référence vit dans le canvas, pas dans une fenêtre
flottante).

## Ce que cette vague change pour toi, en une phrase

Aujourd'hui **rien ne sort du navigateur** : zéro export, aucun format, ton
travail vit dans un unique document IndexedDB local. Après la vague 7, une
image sort, un fichier s'échange, et il y a plus d'un document.

## LE NEUTRE D'ABORD (à faire avant toute section)

Cette vague est presque entièrement **additive** : elle ajoute des sorties,
elle ne touche ni au trait, ni à la caméra, ni au moteur. Le neutre est donc
la promesse principale.

1. Sans rien exporter, dessine 2 minutes. Trait, pression, zoom, undo,
   calques : **RIEN** ne doit avoir bougé depuis la vague 6.
2. Recharge la page. Ton document est là, la caméra est là.
   ⚠️ Point sensible : la vague 7 **touche à la persistance** (multi-document,
   schéma de la base). Si un document se perd au rechargement, tout s'arrête
   là — c'est la leçon n°36, la plus chère du projet.
3. Ouvre un canvas déjà rempli AVANT la vague 7 (ton vrai travail, pas un
   `?seed=`). Il doit s'ouvrir **inchangé**, sans écran de choix qui
   s'interpose, sans trait perdu, sans calque renommé.

## Les ARBITRAGES de la vague (dire oui / non / plus tard suffit)

<!-- Chaque tranche qui tranche en autonomie ajoute sa ligne ici, avec le
     numéro de la section qui la détaille. -->

Six décisions ont été prises en autonomie au cadrage (détail et chiffres :
`docs/vague7-tranches.md` §4). Elles sont **appliquées**, pas suspendues — tu
les juges à l'usage.

1. **Un export PNG exporte QUOI ?** (décision B) Le canvas est infini, il n'a
   pas de bord : « le document » au sens Procreate n'existe pas chez nous.
   Retenu : la tranche 1 livre **deux** cadres nommés, « Vue actuelle » et
   « Tout le dessin » (la bbox de ton encre, le même rectangle que `F`). La
   région choisie à la main arrive en 7.8. **À juger** : les deux te suffisent,
   ou l'un des deux est de trop ?
2. **Le fond.** Retenu : la rangée de fond de la 3B.2 décide — cochée → la
   couleur du canvas, décochée → **transparent**. Le damier n'est jamais
   exporté (c'est un affichage, pas un pixel).
3. **Le format natif** (décision C) : un fichier **`.encre`** = manifeste JSON
   + points binaires, compressé. Pas un JSON lisible : sur un document de
   100 000 traits, la variante lisible fait 150-200 Mo de texte et son
   `JSON.parse` est un mur mémoire sur ton MacBook Air 8 Go. **À juger** :
   l'import **remplace** le document courant (une copie de sécurité est prise
   automatiquement avant) — est-ce la bonne sémantique, ou tu attends « ouvrir
   à côté » ?
4. **Bookmarks : l'ancrage** (décision A) — la décision de fond de la vague
   (audit §3.E). Le cadrage a trouvé que **la précision n'est pas le problème** :
   un bookmark absolu est fidèle à 0,0002 px à tout zoom, garanti par l'origine
   flottante. Retenu : ancrage **absolu**. La vraie question est sémantique et
   c'est la tienne : **un bookmark doit-il rester sur le LIEU, ou suivre le
   DESSIN si tu le déplaces ?** (EP suit le dessin. Nous, non — pour l'instant.)
5. **PDF vectoriel : ce qu'on livre vraiment.** Périmètre A (une page, un cadre,
   pas de gomme, blend Normal) chiffré dans le plan. Ce qui ne rentre pas est
   nommé avant d'être codé, pas après.
6. **Ce que les formats vectoriels ne savent pas dire** : ta **gomme** n'a
   d'équivalent ni en SVG ni en PDF (elle est une bande de profondeur, ces
   formats n'en ont pas), et **10 de nos 26 blend modes** n'existent dans aucun
   des deux. Retenu : on exporte quand même, mais **en te le disant, calques
   nommés**. **À juger** : l'avertissement est-il clair, ou faut-il refuser ?

Sept arbitrages de plus, pris en autonomie à la **tranche 7.1** (détail :
section « Tranche 7.1 » plus bas) :

7. **Où vit l'export** : sous le bouton **Actions** (la clé) de la barre du haut,
   comme Procreate met Partager dans Actions. « Galerie » reste éteint jusqu'à
   la 7.4.
8. **Un canevas TOURNÉ** : « Vue actuelle » exporte l'image penchée, telle que tu
   la vois ; « Tout le dessin » exporte **droit** (l'angle tourne la vue, pas le
   document). **À juger** : est-ce ce que tu attends ?
9. **Les tailles proposées** : ×1 à ×4 pour la vue (×1 = les pixels réels de ta
   dalle, densité comprise) ; 1 024 / 2 048 / 4 096 px de plus grand côté, plus
   « Natif » (1 px par unité de dessin), pour tout le dessin.
10. **Le plafond** : 12 mégapixels, plus le maximum du GPU lu au démarrage.
    Chiffre estimé, pas mesuré — **c'est le plus susceptible d'être à changer**
    (cf. Réserves).
11. **Un export pas prêt REFUSE** au lieu de sortir une image incomplète : si la
    cuisson différée n'a pas fini dans son budget, aucun fichier n'est produit et
    le message dit combien de traits manquaient.
12. **Pas de barre de progression, et l'interface fige** le temps de la capture.
    C'est le prix de « la caméra ne bouge jamais à l'écran ». **À juger** : si
    l'attente se sent, on découpera l'export en tranches avec une vraie
    progression (ce qui rendra la caméra visible pendant l'export).
13. **Le nom de fichier** : `encre-2026-07-30.png`, date locale. Pas d'heure, pas
    de nom de document (il n'y en a pas encore — c'est la 7.4).

Cinq arbitrages de plus, pris en autonomie à la **tranche 7.4** (détail :
section « Tranche 7.4 » plus bas) :

14. **La copie de sécurité d'une bascule reste EN MÉMOIRE**, elle ne se télécharge
    pas — divergence assumée avec la doctrine 7.3. Changer de document est une
    navigation interne (le document quitté reste dans sa base, à un clic) ;
    déverser un fichier dans tes Téléchargements à chaque changement serait du
    bruit. **À juger** : préfères-tu un fichier à chaque bascule ?
15. **Supprimer le document OUVERT est REFUSÉ**, avec un message qui dit quoi
    faire (« ouvre-en un autre d'abord »). L'alternative — basculer tout seul
    puis supprimer — enchaîne deux opérations structurelles dont la seconde est
    irréversible, et oblige le programme à choisir vers quel document aller.
16. **Dupliquer copie la BASE, enregistrement par enregistrement**, et non via un
    aller-retour `.encre`. Le `.encre` ne sait écrire que le document ouvert, et
    il exclut la corbeille + réécrit les ids : ce serait une ré-exportation, pas
    une copie. La copie brute, elle, se prouve identique.
17. **La date « Modifié » vient de la dernière écriture disque VUE PAR LA
    GALERIE** — elle se rafraîchit à l'ouverture du panneau et à chaque
    changement de document. Un document que tu quittes en fermant l'onglet garde
    donc la date de son dernier passage par la Galerie. L'hypothèse est écrite
    sous la grille (leçon n°78).
18. **Un canvas neuf s'ouvre à l'origine, à ×1**, et pas là où tu avais laissé le
    précédent : la caméra fait partie du document. **À juger.**

Sept arbitrages de plus, pris en autonomie à la **tranche 7.5** (détail :
section « Tranche 7.5 » plus bas) :

19. **🐣 Origine = ton PREMIER TRAIT, pas le point (0, 0).** Divergence assumée
    avec la lettre d'EP (« tout premier emplacement »), exigée par notre moteur :
    le point zéro n'est pas un lieu, c'est l'origine du référentiel courant, et
    elle se déplace à chaque rebasage. « Là où le dessin a commencé » est un
    lieu ; « zéro » n'en est pas un. **À juger.**
20. **Un repère garde aussi l'INCLINAISON du canevas** (T22/T24), pas seulement
    le centre et le zoom — un repère restitue une vue, et une vue penchée l'est.
    Conséquence ressentie : la position GLISSE, l'angle se pose D'UN COUP (la
    caméra n'a pas de cible d'angle interpolée). **À juger.**
21. **Deux formes de lien**, et leur différence est leur durée de vie :
    `#r=<id>` désigne un repère (robuste — il survit à un rebasage) ; `#v=x,y,z`
    est une vue brute (pratique, mais ses coordonnées vieillissent si le
    référentiel bouge, au-delà de 1e12). « Copier le lien » sur une rangée
    produit la première ; le bouton du bas produit la seconde.
22. **Suivre un lien n'écrase PAS la pose enregistrée de ton document** tant que
    tu n'as pas bougé la caméra toi-même : ouvrir une adresse partagée ne doit
    pas détruire l'endroit où tu avais laissé ce canvas.
23. **Dossiers à UN niveau** (EP les imbrique). Un dossier supprimé **garde ses
    repères** : ils remontent à la racine. Un dossier vide disparaît tout seul.
24. **🌍 Vue globale cadre à CHAQUE clic**, alors que la touche `F` bascule
    (second appui = retour à la vue d'avant). Une rangée de liste qui te
    renverrait d'où tu viens au second clic serait un piège.
25. **Pas de vignette par repère** — trois lignes de plus dans une liste, mais
    une capture d'écran pilotée PAR REPÈRE (drain + rendu + restauration de
    caméra). Reporté, pas oublié.

Cinq arbitrages de plus, pris en autonomie à la **tranche 7.6** (détail :
section « Tranche 7.6 » plus bas) :

26. **Le SVG partage le panneau Partager** : c'est un troisième FORMAT à côté de
    PNG et JPEG, pas un second panneau. Mêmes cadres, même case de fond, même
    ligne qui annonce le refus avant le clic. Taille et qualité disparaissent —
    ce sont des notions de pixels.
27. **L'union des primitives est déléguée au rasterizer** (`fill-rule: nonzero`)
    au lieu d'être calculée. Notre ruban est l'union d'un disque par point et
    d'un quad par segment ; la calculer demanderait Clipper2, que le projet n'a
    pas (mur n°3). Un lecteur SVG conforme rend donc exactement la même forme.
28. **Le SVG est lisse À L'ÉCHELLE DU CADRE EXPORTÉ.** La finesse de la spline
    suit le cadre, comme à l'écran. Zoomer très fort DANS le fichier révélera
    donc la finesse choisie à l'export (les ronds, eux, sont de vrais arcs et
    restent parfaits). Pour un vecteur destiné à être agrandi : exporte « Vue
    actuelle » en étant déjà zoomé. **À juger.**
29. **Budget de 48 Mo, refus chiffré au-delà** — mesuré : 100 000 traits
    demandent ≈ 179 Mo, refusés en le disant et en proposant les deux sorties
    (cadre « Vue actuelle », ou PNG).
30. **Un bandeau AVANT la génération, pas de barre de progression.** La
    génération est synchrone (322 ms pour 15 Mo, ~1 s au plafond) : on affiche
    « Génération du SVG… », on laisse le navigateur peindre, puis on génère.
    Découper en tranches serait un générateur repris frame par frame pour un
    travail sous la seconde et hors du chemin de dessin. **À juger** : si
    l'attente se sent, c'est là qu'on découpera.

Cinq arbitrages de plus, pris en autonomie à la **tranche 7.7** (détail :
section « Tranche 7.7 » plus bas) :

31. **Les 16 modes de fusion W3C PASSENT en PDF** (`/BM` d'état graphique), au
    lieu du « tout Normal » que la rangée 7.7 envisageait. Le plan hésitait
    entre ses deux passages ; mesuré, `/BM` coûte **une entrée de dictionnaire**
    et un groupe de transparence sur la page, et pdf.js les relit correctement.
    Les 10 modes maison retombent en Normal, calques nommés — exactement la même
    règle qu'en SVG, ce qui évite d'avoir à expliquer deux comportements.
32. **L'opacité de CALQUE est aplatie trait par trait** en PDF (périmètre A) :
    là où deux traits d'un même calque à 60 % se recouvrent, le PDF sera plus
    dense que l'écran. Un groupe de transparence par calque le corrigerait ;
    c'est du périmètre B. **Annoncé, calques nommés.** Le SVG, lui, n'a pas ce
    défaut (il a un `opacity` de groupe).
33. **Une page = un cadre, 1 unité de dessin = 1 point (72 dpi).** Au-delà de
    14 400 pt (la limite du format), le dessin est mis à l'échelle et la ligne
    de lecture annonce le dpi obtenu.
34. **Budget de 24 Mo, réglé sur le TEMPS et pas sur la taille.** Mesuré :
    100 000 points de tracé = 10,2 Mo en 2,3 s. 24 Mo valent donc ~5 s
    d'attente. La ligne de lecture affiche **les deux** chiffres. Le plan
    tablait sur 40-60 Mo pour 100 000 traits ; c'est en réalité 127 Mo et une
    demi-minute — l'estimation du cadrage était optimiste d'un facteur deux.
35. **Métadonnées en UTF-16BE.** Les propriétés du document (producteur, titre,
    limites) portent les accents. La première version les remplaçait par `?` —
    pdf.js affichait « p?rim?tre », ce qui est un défaut dans une application
    entièrement en français.

Cinq arbitrages de plus, pris en autonomie à la **tranche 7.8** (détail :
section « Tranche 7.8 » plus bas) :

36. **Le cadre « Région » vaut pour LES QUATRE formats**, pas seulement pour
    l'image : c'est un cadre, pas un réglage de PNG. Et « tout le dessin »,
    « région » et « sélection » partagent le même code — ils ne diffèrent que
    par le rectangle visé.
37. **La région est retenue EN COORDONNÉES MONDE et participe au rebasage.**
    Le brief laissait le choix avec « cadre jetable à chaque session » ; garder
    le cadre coûte quatre lignes dans la boucle de rebasage et évite qu'il
    désigne un autre endroit du dessin après un rebasage spontané. Tu peux donc
    choisir une région, puis exporter le PNG **et** le SVG du même cadre.
38. **« Crop / Resize » n'existe pas comme opération destructive.** Chez
    Procreate, choisir un format redimensionne le document ; ici le document
    reste infini et tu choisis un **cadre de sortie**. On peut en changer
    d'avis sans rien perdre. **À juger** : est-ce que ça te manque d'avoir un
    « vrai » recadrage ?
39. **Le cadre par défaut couvre les deux tiers de l'écran.** Poser DEDANS
    déplace le cadre, poser DEHORS en tire un neuf. Partir d'un rectangle vide
    aurait obligé à tirer avant de voir quoi que ce soit.
40. **« Sélection » détoure en vectoriel, RECADRE en raster** — et le raster le
    dit avec son chiffre (« un trait non sélectionné passe dedans et y sera »).
    Le PNG passe par le vrai composite, qui rend la scène entière : masquer
    proprement demanderait de retirer les traits de leur champ de chunks le
    temps de la capture, c'est-à-dire de rejouer le mécanisme du glissement de
    sélection (leçon n°47) sur un chemin d'export. Nommé, compté, pas fait.

Quatre arbitrages de plus, pris en autonomie à la **tranche 7.9** (détail :
section « Tranche 7.9 » plus bas) :

41. **La référence vit DANS LE MONDE, pas dans une fenêtre flottante** —
    divergence assumée avec Procreate, dont la Reference est un viseur posé à
    côté. Le choix vient de notre géométrie : sur un canvas INFINI, « à côté »
    n'existe pas (pas de bord contre lequel poser une fenêtre), et l'échelle
    d'une image flottante n'aurait aucun rapport avec celle du trait. Une image
    ancrée au monde est la seule qui garde son alignement quand tu zoomes sur un
    détail pour le décalquer. **À juger** : est-ce que la fenêtre flottante de
    Procreate te manque pour REGARDER une image (par opposition à décalquer) ?
42. **La référence ne survit pas à la fermeture** — session seulement. La
    persister voudrait dire mettre plusieurs mégaoctets de pixels dans la base
    du document, que la duplication de la Galerie recopie et que le `.encre`
    devrait porter : on ferait entrer dans le document une chose dont tout le
    périmètre dit qu'elle n'en fait pas partie. C'est écrit dans le panneau.
43. **Sous l'encre par défaut**, avec une case « Au-dessus de l'encre ». On
    décalque en dessous ; le dessus sert à caler un trait sur un détail.
44. **Plafond de 2 048 px de côté, image RÉDUITE à l'import** (et non refusée) :
    une photo de téléphone dépasse toujours ce plafond, et refuser toutes tes
    photos pour une raison de mémoire vidéo serait un refus qui ne sert
    personne. 2 048² pèse 16 Mo de VRAM ; une photo de 50 Mpx en pèserait 200,
    sur une machine plancher de 8 Go.

## Réserves dites franchement

<!-- Ce qui n'a PAS été fait, ou fait à moitié, avec le chiffre. -->

**Tranche 7.1 (PNG / JPEG)** :

- *(2026-09-02, B54 : le tampon de profondeur de l'export porte le coût à ~108 o/px, soit ≈ 1,3 Go transitoires à 12 Mpx — plafond gardé, à rejuger sur ta machine.)*
- **Le plafond de 12 Mpx est une ESTIMATION d'allocation, pas une mesure de pic
  réel.** Le détail du comptage (≈ 84 octets par pixel d'image au pire, ≈ 1,0 Go
  transitoire à 12 Mpx) est écrit dans `src/exporter.ts`. Je n'ai aucun moyen
  d'instrumenter la RAM du navigateur : **c'est un chiffre à rejuger sur ta
  machine**. Conséquence concrète : sur un écran Retina, « Vue actuelle ×2 »
  dépassera probablement le plafond et sera **refusé** — le refus dit alors de
  redescendre à ×1. Si ×2 doit passer, c'est ce chiffre-là qu'on monte.
- **L'export fige la frame** le temps du drain et de la capture (c'est le prix de
  la promesse « la caméra ne bouge jamais à l'écran » : tout se joue dans une
  seule tâche, donc rien n'est peint entre-temps). Il n'y a **pas de barre de
  progression** en 7.1, pour cette raison exacte. Durées à mesurer au banc.
- **Pas d'export par TUILES recousues** : au-delà du plafond, on refuse. Le plan
  range le recousage en 7.8 (`docs/vague7-tranches.md` § mur n°2).
- **Le LOD des chunks déjà cuits n'est raffiné qu'au mieux** (500 ms de
  recuisson max dans le drain). Sans effet sur les deux cas courants (la vue
  actuelle ne bouge pas la caméra ; tout le dessin DÉZOOME, donc les entrées
  existantes sont déjà trop fines) ; le cas qui pourrait en souffrir est un
  export « tout le dessin » plus ZOOMÉ que la vue de travail.
- **En vue dense (champ lointain), l'image vient des TUILES** : blend modes et
  écrêtage y sont approximés en Normal et le fond est cuit dans l'encre (donc un
  PNG transparent y garde du papier). Ce n'est pas silencieux — un message le dit
  après l'export. C'est une limite du moteur, pas de l'export.
- **Les fondus de tuiles sont forcés à leur cible** par la capture : juste après
  un export en vue dense, une tuile qui était en train d'apparaître apparaît d'un
  coup au lieu de fondre. Une fois, sans conséquence sur l'état.
- **`?legacy=1`** : le repli par meshes individuels plafonne à 4 200 meshes
  montés. Mesuré : ce plafond ne mord sur aucune configuration du banc (à
  100 000 traits, « tout le dessin » passe en champ lointain avant de
  l'atteindre, et l'export sort en 272 ms). Le refus existe donc, il n'est pas
  atteignable dans le domaine testé.
- **UN PNG TRANSPARENT D'UN CALQUE EN « MULTIPLY » SORT NOIR.** Mesuré, et c'est
  **fidèle au moteur** : un multiply a besoin d'un fond pour multiplier, et sans
  fond il multiplie par zéro. Preuve que ce n'est pas un défaut de l'export :
  masque le fond du canvas (rangée Background, l'œil) et **l'écran montre
  exactement le même noir** — 0 écart sur 24 canaux entre l'image et l'écran,
  dans les deux réglages de fond. Fidèle, mais surprenant à l'usage :
  **à juger au gate** — faut-il l'avertir quand tu décoches le fond alors qu'un
  calque utilise un mode qui a besoin d'un backdrop ?
- **Le refus de drain n'est plus atteignable** au banc depuis le correctif du
  champ lointain : le pire cas mesuré (100 000 traits, « tout le dessin » à
  3 400 px, la plus grande taille que le plafond de pixels laisse passer) draine
  en 272 ms contre un plafond de 1 500 ms. La garde existe et son message est
  juste, mais son taux de fuite est inconnu faute de pouvoir la déclencher
  (leçon n°58 : une garde jamais atteinte n'est pas une protection prouvée).
- **Résidu relevé par la garde sur la boucle de tuiles de l'export** : si la
  grille de tuiles RENONCE (leçon n°30 — au-delà de 64 tuiles elle le signale
  au lieu de prétendre couvrir), la boucle de drain tourne à vide jusqu'à son
  échéance : **1,5 s de CPU bornées** avant un refus qui, lui, est juste. Le
  jour où `tiles.update` gagnera une sortie « je renonce », la lire économiserait
  cette attente. Aucune conséquence sur l'image, seulement sur le temps.

**Tranche 7.2 / 7.3 (format natif `.encre`)** :

- **Le thème n'est PAS appliqué à l'import** — seulement écrit dans le fichier,
  pour information. Un thème change la couleur d'encre COURANTE et la palette
  par défaut, c'est-à-dire l'état de ton outil et non le dessin : hériter du
  thème de quelqu'un d'autre te changerait la couleur sous la main. Le FOND du
  canvas, lui, appartient au document et il est bien restauré. **À juger.**
- **Pas de fusion, pas d'« ouvrir à côté »** : l'import REMPLACE (décision C).
  C'est ce qui évite tout remappage d'ids, de `layerId` et d'`order` — les
  leçons n°36 et n°38 réunies dans une seule opération sur tes données.
- **La corbeille n'est pas exportée** : un trait effacé ne survit pas au
  fichier. L'undo ne survit déjà pas à un rechargement (leçon n°37), donc
  l'emporter ne rendrait rien de récupérable.
- **La copie de sécurité se TÉLÉCHARGE** avant chaque remplacement. Deux
  fichiers arrivent donc dans le dossier de téléchargements quand tu importes.
  C'est voulu — un filet qu'il faut réclamer n'en est pas un — mais **à juger** :
  si c'est pénible, l'autre forme serait de la garder en mémoire et d'offrir un
  bouton « rendez-la-moi ».
- **Un fichier corrompu mais recompressé est refusé** grâce à une empreinte des
  points inscrite dans le manifeste. Sans elle, il passait en silence (mesuré) —
  le pire échec possible pour un filet, qui doit rendre exactement ce qu'on lui
  a confié.

**Tranche 7.4 (multi-document + Galerie)** :

- **Un document non ouvert n'a pas de copie `.encre` avant sa suppression.**
  Écrire un `.encre` demande de charger le document dans le moteur ; on ne le
  fait pas pour le supprimer. Les deux garde-fous sont donc la confirmation en
  deux temps et le refus de supprimer le document ouvert. Si tu veux une copie :
  ouvre-le, exporte, reviens, supprime.
- **La date « Modifié » d'un document quitté sans passer par la Galerie reste
  celle de son dernier passage** (cf. arbitrage 17). L'alternative — écrire
  l'index à chaque enregistrement — coûterait une transaction de plus toutes les
  800 ms pendant que tu dessines.
- **Pas de vignette = pas d'aperçu, jamais « vide ».** La vignette est un export
  « Tout le dessin » réduit : elle peut refuser (document sans encre, cuisson
  non terminée dans son budget de 700 ms). Dans ce cas la dernière bonne est
  gardée, et une carte sans image ne dit RIEN du contenu (leçons n°43/48).
- **Deux onglets sur le même document ne sont pas gérés.** Supprimer un document
  qu'un autre onglet tient ouvert échoue avec un message qui le dit
  (`deleteDatabase` bloque). Rien n'est corrompu, mais rien n'est fait non plus.
- **La Galerie est éteinte en mode banc (`?seed=`)** et quand la persistance est
  indisponible — le bouton reste gris et son infobulle dit laquelle des deux
  raisons s'applique.
- **Une entrée de catalogue en double** (deux lignes sur la même base — un cas
  de corruption, jamais produit par l'application) reste marquée « abîmée » pour
  la session même après avoir retiré sa jumelle : l'analyse défensive ne tourne
  qu'au chargement. Un rechargement suffit à nettoyer l'affichage.
- **Files débouncées vidées par `init()` — trou de fenêtre d'attente fermé par la
  garde.** Le minuteur de 800 ms ne porte aucune identité de base : entre la
  fermeture de l'ancienne et l'ouverture de la nouvelle, une marque du ticker
  (la pose caméra) aurait été écrite 800 ms plus tard dans la base du NOUVEAU
  document. `init()` vide donc les cinq files APRÈS l'ouverture. Mesuré en A/B
  (voir « Le banc, JOUÉ ») ; **la fenêtre naturelle est trop courte pour être
  atteinte par le banc** (moins d'une milliseconde : sans le correctif, la fuite
  ne se produit pas non plus), la preuve a donc été faite sur une fenêtre
  élargie de 400 ms appliquée aux deux branches. **L'exposition réelle à timing
  naturel n'est donc pas chiffrée** — le correctif est juste indépendamment du
  minutage (ouvrir une base, c'est déclarer que rien en mémoire ne la concerne
  encore), mais on ignore combien de fois il aurait mordu.
**Tranche 7.5 (repères + dossiers)** :

- **Pas de vignette par repère** (arbitrage 25) : la liste est textuelle. Une
  vignette par repère demanderait une capture pilotée PAR REPÈRE — caméra
  déplacée, cuisson drainée, caméra restaurée — là où la Galerie en fait une par
  changement de document.
- **L'angle se pose d'un coup** quand on va à un repère penché, pendant que la
  position glisse : `Camera.setAngle` n'a pas de cible interpolée (choix de la
  T22). Visible seulement si tu utilises la rotation du canevas.
- **Un lien `#v=` vieillit** si le référentiel flottant bouge (au-delà de 10¹²,
  donc rare). `#r=` ne vieillit pas — le repère, lui, participe au rebasage.
  La limite est écrite dans le code, à l'endroit qui produit les liens.
- **Le tri est manuel** (glisser) ou par date de pose implicite : les repères
  neufs arrivent en tête. EP propose en plus « par titre » et « par type » —
  non livré.
- **Pas d'undo sur les repères.** Supprimer un repère est confirmé en deux
  temps, mais ⌘Z ne le ramène pas : l'historique porte le DESSIN, et y mêler du
  mobilier de navigation mélangerait deux piles qui n'ont pas le même sens.
  À rouvrir si la suppression accidentelle se produit à l'usage.
- **Relevé de garde (observation, pas un défaut)** : les deux sites de
  `markCamera` n'honorent pas la même règle vis-à-vis du drapeau de lien.
  Le ticker ne persiste la caméra qu'après consommation du drapeau ; la
  bascule de Galerie (`changerBaseDocument`) appelle `markCamera`
  directement — basculer JUSTE après avoir suivi un lien enregistre donc la
  pose du lien dans le document qu'on quitte, au lieu de la pose d'avant le
  lien. Défendable (la bascule est explicite, ce qui est à l'écran est la
  pose du lien), mais si le comportement surprend au gate, c'est ici.
- **Un dossier vide disparaît** dès qu'on ferme et rouvre le panneau (sauf
  celui qu'on vient de créer, protégé le temps d'y glisser quelque chose).

**Tranche 7.6 (SVG)** :

- **La gomme n'est pas exportée** (mur n°3) : l'encre sort ENTIÈRE. C'est
  annoncé avant l'export, écrit en commentaire DANS le fichier, et répété en
  console. La sortie propre demande Clipper2 — la même brique que les booléens
  de sélection, la découpe partielle et le cutter (une famille de quatre murs
  pour une seule brique).
- **10 de nos 26 modes de fusion** n'existent pas en SVG : ils retombent en
  Normal, avec les calques NOMMÉS. Les 16 du jeu W3C passent tels quels.
- **Alpha Lock et écrêtage ne sont pas représentés** : ce sont des restrictions
  de peinture, et en SVG l'encre s'étale partout où sa géométrie va. Annoncés
  eux aussi.
- **Un bout de trait DÉCOUPÉ ressort arrondi** : le tranchage net (T20) est une
  opération de rendu appliquée après la ligne centrale. Annoncé, compté.
- **Pas de `<defs>`, pas de réutilisation de formes** : chaque trait est un
  `<path>` complet. C'est ce qui rend le fichier gros ; un dictionnaire de
  formes ne servirait que si des traits se répétaient, ce qui n'arrive pas en
  dessin à main levée.
- **Le fichier est gros par nature** : ≈ 150 octets par point de la main
  (mesuré). Un document de 8 000 traits fait 15 Mo. C'est le prix d'un contour
  fidèle au disque-par-point ; le budget refuse au-delà de 48 Mo.

**Tranche 7.7 (PDF)** :

- **Périmètre A, et il est borné** : une page, un cadre, les traits non gommés
  en chemins remplis, un alpha constant par trait, les calques aplatis dans
  l'ordre. Le périmètre B — la gomme en géométrie booléenne — attend Clipper2.
- **La gomme n'est pas exportée**, comme en SVG et pour la même raison. Annoncé
  avant l'export, et écrit dans les métadonnées du fichier.
- **L'opacité de calque densifie les recouvrements internes** (arbitrage 32).
- **Un seul cadre, une seule page** : pas de PDF multi-pages (il dépend de 7.5
  ET de 7.7, cf. les reports du plan), pas de choix de format de page, pas de
  marges. « Tout le dessin » sur un canvas très étalé donne une page très
  allongée — c'est fidèle, mais ce n'est pas une page A4.
- **La génération est synchrone**, avec un bandeau avant : 2,3 s pour 100 000
  points de tracé. Au plafond du budget, ~5 s. **À juger.**
- **Pas de texte, pas de polices, pas d'images** : le document n'en contient
  pas. Le jour où un calque-image arrivera (mur n°5), le PDF devra apprendre
  les objets image.
- **`pdfjs-dist` est une dépendance de BANC**, installée dans le scratchpad avec
  `--no-save`. Le dépôt garde ses deux seules dépendances.
- **Relevés de garde (observations, pas des défauts)** : (a) en cas de refus
  pour geste en cours, l'ordre des messages se lit bizarrement — « Génération
  du PDF… » part AVANT le report de deux frames, puis le refus « Terminez le
  geste avant d'exporter » arrive par-dessus. Honnête mais inversé ; à
  reprendre si ça surprend au gate. (b) La preuve d'octet-identité du SVG
  après factorisation (5 891 octets) vaut pour les formes PRÉSENTES dans le
  document témoin — un trait à un seul sous-point, un rayon nul ou un bout
  coupé n'est pas couvert par ce chiffre.

**Tranche 7.8 (cadre choisi, DPI, sélection)** :

- **Export de sélection en PNG/JPEG = un RECADRAGE** (arbitrage 40). Le nombre
  de traits intrus est compté et affiché avant le clic.
- **Sous canevas TOURNÉ, la région exportée est l'AABB du rectangle tiré** :
  un rectangle d'écran penché devient, en monde, un quadrilatère dont on prend
  la boîte englobante — l'image contiendra donc un peu plus que ce que le voile
  montrait. Cadrer une région penchée demanderait de faire tourner la page de
  sortie, ce qui est une autre décision.
- **Pas d'export par TUILES RECOUSUES au-delà du plafond** (mur n°2, rangé en
  7.8 par le plan). REPORTÉ avec sa raison : le recousage demande N captures
  avec N poses de caméra et N drains, puis une composition — mais le vrai
  risque n'est pas là, il est dans les **coutures** : chaque tuile est
  antialiasée sur ses bords, donc deux tuiles voisines laissent un cheveu clair
  à leur jonction si elles ne se chevauchent pas (c'est exactement la leçon
  n°72, rencontrée sur les lots de `Path2D`). Le faire proprement demande un
  chevauchement et une reprise de couverture, soit un chantier à part entière —
  au-delà de ce que cette tranche pouvait porter honnêtement. Le refus chiffré
  du plafond reste donc la réponse.
- **La barre du sélecteur est en bas au centre**, fixe : sur un cadre très bas
  elle peut recouvrir la poignée sud. Contournement : déplacer le cadre.
- **Un bloquant trouvé par la relecture adverse, corrigé et prouvé** : la région
  choisie ne s'effaçait PAS en changeant de document. Un rectangle monde du
  document quitté n'a aucun sens dans le suivant — leurs origines flottantes
  sont indépendantes, donc il ne désigne même pas « le même endroit ». Le
  panneau continuait d'offrir le cadre « Région » sur un rectangle que personne
  n'avait tracé là, et l'export en sortait une image sans un mot. Mesuré en A/B :
  ligne retirée, la région `{−560, −320, −120, 20}` **survit** à la bascule et
  l'export produit un fichier ; ligne en place, la région est oubliée et
  l'export **refuse en le disant**. C'est la leçon n°51 (un mémo qui survit à son
  sujet affirme un état faux), et `fitMemo` était déjà remis à zéro deux lignes
  plus haut pour la même raison. Le siège retenu est `viderDocument()` et non un
  appel de plus dans la bascule : c'est le seul point qui couvre À LA FOIS le
  changement de document et l'import `.encre`.
- **Les écouteurs du sélecteur sont posés PAR GESTE**, pas à demeure — le motif
  de `rowdrag.ts`, celui que le dépôt a choisi en vague 5 en retirant l'autre.
  Un `pointermove` permanent sur `window` tirerait à chaque mouvement de la
  pointe pendant qu'on dessine, pour ne rien faire. **Compté** par le protocole
  DevTools (`DOMDebugger.getEventListeners`, qui rend les écouteurs réellement
  attachés et non ce que le code prétend poser) : **0 `pointermove` sur `window`
  au repos**, 0 quand le mode est simplement ouvert, **+4 pendant un
  glissement** (48 → 52 écouteurs au total), et retour à 48 après le relâché,
  après un Échap **en plein glissement**, et après un Valider **avec un doigt
  encore posé** — les deux cas qui ont rendu nécessaire la fermeture portée par
  le geste lui-même.

**Tranche 7.9 (image de référence)** :

- **Le calque-image COMPLET n'est pas fait, et c'est le mur n°5** : il toucherait
  six sous-systèmes (composition, persistance, tuiles, vignettes, export,
  transformation de sélection), soit trois à quatre tranches. Ce qui est livré
  est une image à décalquer, qui ne prétend pas faire partie du document.
- **Elle n'entre dans aucun export ni dans aucune vignette** — c'est mesuré, pas
  promis. Conséquence à connaître : tu ne peux pas « aplatir » ta référence dans
  une image de sortie. Si tu veux la voir dans un export, il faudra le vrai
  calque-image.
- **Pas de rotation de la référence** : déplacement et échelle seulement. Elle
  suit en revanche la rotation du CANEVAS, comme le dessin.
- **Une seule référence à la fois.** Une seconde importation remplace la
  première.
- **Le pont raster→vectoriel** (vectoriser une photo importée, ce que fait EP 2.0
  avec VTracer, audit §3.F) reste nommé comme la sortie élégante du mur n°5 —
  non fait.

- Quatre points **vérifiés en relecture adverse** et qui méritent d'être connus
  au gate : dupliquer un document dont la base a disparu **refuse en le
  nommant** au lieu de créer une copie vide (ouvrir une base absente la
  CRÉERAIT — l'accident est détecté puis effacé) ; la suppression a quatre
  issues distinctes sous un verrou (succès, refus de la base, autre onglet qui
  la tient, absence de réponse en 3 s) ; une vignette relue n'est acceptée que
  si elle commence par `data:image/` ; **Échap est consommé pendant un
  changement de document** — il ne va pas désélectionner derrière le panneau.

---

<!-- SECTIONS DE TRANCHES — ajoutées au fil des commits -->

## Tranche 7.1 — Export PNG / JPEG

**Ce que ça ajoute.** Le bouton **Actions** de la barre du haut (la clé, à côté
de « Galerie ») s'allume enfin et ouvre **Partager**. Quatre réglages : le
**cadre** (Vue actuelle / Tout le dessin), le **format** (PNG / JPEG), la
**taille**, et le **fond** (coché = la couleur du canvas, décoché = transparent).
Une ligne de lecture dit toujours les pixels exacts, la mémoire, et **d'où
viennent ces chiffres**.

**La promesse principale, à vérifier en premier : ta caméra ne bouge JAMAIS.**
Même en exportant tout le dessin — donc en cadrant une vue complètement
différente — tu ne dois voir aucun mouvement, aucun clignotement, aucune vue
intermédiaire. Si tu vois la vue sauter puis revenir, c'est un bug et il est
grave (c'est toute la conception de la tranche qui repose là-dessus).

1. **Le neutre d'abord.** Sans ouvrir Partager, dessine deux minutes. Trait,
   pression, zoom, undo, calques : rien ne doit avoir changé.
2. **Vue actuelle, PNG, fond coché, ×1.** Ouvre Partager, Exporter. Un fichier
   `encre-<date>.png` se télécharge. Ouvre-le : **il doit être exactement ce que
   l'écran montrait** — même cadrage, même couleurs, même fond. Regarde surtout
   qu'il n'y a **ni cadre de sélection, ni pointillés de lasso, ni curseur de
   gomme** dedans.
3. **La caméra, au geste.** Refais l'export en regardant l'écran pendant le clic.
   Rien ne doit bouger. Puis vérifie que le zoom continue de « glisser »
   normalement à la molette juste après — si la vue dérive toute seule après un
   export, c'est la restauration du lissage qui est en cause.
4. **Fond décoché (PNG transparent).** Exporte, ouvre le fichier dans un
   visionneur qui montre la transparence. Le papier doit avoir disparu, l'encre
   rester. **Le damier ne doit jamais apparaître dans l'image** (ni celui du mode
   « fond masqué », ni un autre).
5. **Tout le dessin.** Dézoome pour voir des traits, puis **zoome fort sur un
   coin** de ton dessin, de façon qu'une grande partie soit hors écran. Exporte
   « Tout le dessin » en 2 048 px. L'image doit contenir **tout** ton dessin, y
   compris ce que tu ne voyais pas — et **commencer et finir sur le trait**, sans
   marge blanche autour.
6. **Le refus qui s'annonce.** Cadre « Tout le dessin », taille « Natif ». Si ton
   dessin est grand, la ligne de lecture doit **virer à l'orange** et dire les
   pixels demandés, le maximum, et la taille qui passerait. Clique Exporter quand
   même : un message doit répéter le refus et **aucun fichier ne doit se
   télécharger**. Même chose avec « Vue actuelle ×4 ».
7. **Une zone froide.** Va dessiner très loin (pan long), reviens, puis dézoome
   pour tout voir, et exporte « Tout le dessin » immédiatement, sans attendre.
   L'image ne doit pas avoir de traits pâles, à moitié apparus, ou manquants —
   soit elle est complète, soit l'export **refuse en disant combien de traits
   n'étaient pas prêts**. Ce qu'on ne veut à aucun prix, c'est une image
   incomplète qui a l'air bonne.
8. **JPEG.** Passe en JPEG : la case Fond doit se **cocher toute seule et se
   griser** (le JPEG ne sait pas faire de transparence), et un curseur Qualité
   doit apparaître. Exporte à 92 % puis à 50 % : le second doit être visiblement
   plus petit et plus sale.
9. **Pendant un geste.** Commence un trait, garde la pointe posée, et fais
   ouvrir/cliquer Partager de l'autre main. L'export doit **refuser** en disant
   de terminer le geste — et surtout, **ton trait ne doit pas être coupé**.
10. **Avec une sélection vivante.** Sélectionne des traits au lasso (ils
    deviennent bleus) et exporte. L'image doit montrer **les vraies couleurs**,
    pas la teinte bleue de sélection ; et après l'export, la sélection doit être
    **toujours là, toujours bleue**.
11. **Sur un canvas à plusieurs calques**, avec un mode de fusion et un calque
    écrêté : l'export doit être identique à l'écran, sans exception.

## Tranches 7.2 / 7.3 — Le format natif `.encre` (écrire, puis relire)

**Ce que ça ajoute.** Deux boutons de plus dans **Actions ▸ Partager**, sous une
séparation : **« Exporter le document (.encre) »** et **« Importer un .encre… »**.
Le `.encre` est le format complet — tout ce qu'une image ne peut pas porter :
calques, groupes, verrous, ordre d'empilement, fond, caméra. Tu peux aussi
**déposer** un fichier sur le panneau (jamais sur le canvas : le canvas est à
l'encre).

**Pourquoi maintenant, avant la Galerie.** Parce que c'est le filet. La Galerie
(7.4) va changer le schéma de la base — exactement la zone où la leçon n°36 t'a
déjà coûté un trait. On ne migre pas une base dont on ne sait pas sortir une
copie, et une copie jamais rechargée est une croyance : d'où écrire, puis
relire, puis migrer.

1. **Le neutre d'abord.** Sans rien exporter ni importer, dessine deux minutes.
   Rien ne doit avoir changé.
2. **Exporter.** Actions ▸ Partager ▸ « Exporter le document (.encre) ». Un
   fichier `encre-<date>-<heure>.encre` se télécharge. Un message dit le nombre
   de traits et la taille.
3. **L'aller-retour, sur TON canvas.** Fais un document que tu reconnaîtras :
   plusieurs calques, un mode de fusion, un groupe replié, un calque masqué, un
   trait verrouillé, une couleur de fond. Exporte. Puis **importe le fichier que
   tu viens d'écrire**. Tout doit revenir : mêmes traits, même empilement, mêmes
   noms de calques, même groupe replié, même fond, même position de caméra.
   Regarde en particulier **l'ordre des traits qui se recouvrent** — c'est ce
   que le format doit préserver et qu'une image ne dit pas.
4. **La copie de sécurité.** À l'import, un **second** fichier se télécharge :
   `encre-sauvegarde-<date>.encre`. C'est ton document d'avant. Vérifie qu'il
   est là, et **ré-importe-le** : tu dois retrouver exactement ce que tu avais
   avant l'import précédent.
5. **Un fichier qui n'en est pas un.** Renomme n'importe quelle image en
   `.encre` et importe-la. Elle doit être **refusée avec un message qui dit
   pourquoi**, et **ton document ne doit pas avoir bougé d'un pixel**. C'est le
   point le plus important de la tranche : un refus ne doit jamais coûter le
   document courant.
6. **Recharge la page après un import.** Le document importé doit être là — il
   a bien remplacé le contenu de la base, pas seulement l'affichage.
7. **Pendant un geste.** Pointe posée, essaie d'importer ou d'exporter : les
   deux doivent refuser en te disant de terminer le geste, et **ton trait ne
   doit pas être coupé**.
8. **Sur un gros document.** Ouvre un canvas bien rempli, exporte, ré-importe.
   Mesuré au banc sur 8 004 traits : fichier de **1,36 Mo**, écriture **59 ms**,
   import **93 ms**. Si ça se sent chez toi, dis-le.

## Tranche 7.4 — Multi-document + Galerie

**Ce que ça ajoute.** Le bouton **Galerie** de la barre du haut, éteint depuis le
premier jour du projet, s'allume. Il ouvre un panneau plein écran : une grille de
cartes, une par document, avec son aperçu, son nom et sa date. On y **ouvre**,
**crée**, **renomme** (double-clic sur le nom), **duplique** et **supprime** des
documents. Jusqu'ici tout ton travail vivait dans UN seul document local.

**Ce qui a été fait à ton document existant : RIEN.** Il est adopté tel quel
comme document n°1 de la Galerie — la Galerie enregistre le NOM de sa base dans
son propre index, et n'y touche pas. Aucun enregistrement n'est réécrit, aucun id
renuméroté. C'est la mitigation n°1 de la leçon n°36 : la variante « tout mettre
dans une seule base avec un identifiant de document » aurait imposé de réécrire
toutes tes données, c'est-à-dire de rejouer exprès l'opération qui t'a coûté un
trait.

**Le point le plus sensible de la vague, et ce qu'il faut regarder.**
L'enregistrement est différé de 800 ms. Quand on change de document, les
dernières millisecondes de dessin ne sont donc PAS encore sur le disque. La
bascule les écrit et ATTEND la confirmation du disque avant de fermer la base.
C'est l'étape 4 ci-dessous : c'est elle qui, si elle est fausse, fait perdre du
travail.

1. **Le neutre d'abord.** Ouvre ton canvas habituel SANS toucher à la Galerie.
   Tout doit être là, inchangé, à la même position de caméra, avec les mêmes
   calques et le même fond. Dessine deux minutes : rien ne doit avoir changé
   depuis la 7.3. Recharge. Toujours rien.
2. **La Galerie s'ouvre.** Clique « Galerie ». Une seule carte : ton document,
   marqué **ouvert**, avec un aperçu de ton dessin (cadré sur ton ENCRE, pas sur
   ta vue — dézoome très loin d'abord et vérifie que l'aperçu montre quand même
   le dessin). Ferme-la de quatre façons : la croix, Échap, un clic dehors, un
   second clic sur « Galerie ».
3. **Renommer.** Double-clic sur le nom, tape autre chose, ⏎. Ferme la Galerie,
   recharge la page, rouvre : le nom est toujours là.
4. **⚠️ LA BASCULE ET SES 800 MS — le test qui compte.** Crée un canvas neuf
   (« ＋ Nouveau canvas »). Dessine deux ou trois traits dedans. Rouvre la
   Galerie et, **moins d'une seconde après ton dernier trait**, clique « Ouvrir »
   sur ton document d'origine. Puis reviens sur le canvas neuf : **tes derniers
   traits doivent être là**. Refais-le plusieurs fois, en variant le délai
   (immédiatement après le trait, après 2 s). Si un trait manque une seule fois,
   arrête tout et dis-le : c'est la leçon n°36 qui revient.
5. **L'aller-retour A → B → A.** Ton document d'origine, avec plusieurs calques,
   un groupe, un fond coloré. Va sur un autre document, reviens. Tout doit
   revenir : traits, empilement, noms, groupe replié, fond, position de caméra.
   Regarde particulièrement les **recouvrements de traits** — c'est ce qu'un
   compteur ne verrait pas.
6. **Un canvas neuf est VRAIMENT neuf.** Il s'ouvre vide, à l'origine, à ×1, avec
   un seul calque nommé « Calque 1 » et le fond d'usine — pas les calques ni le
   fond du document précédent, pas sa caméra.
7. **Dupliquer.** Duplique un document, ouvre la copie, dessine dedans. Reviens
   à l'original : **il ne doit pas avoir bougé**. Les deux sont indépendants.
8. **Supprimer.** Essaie de supprimer le document OUVERT : refusé, avec un
   message qui dit d'en ouvrir un autre d'abord. Sur un autre document : premier
   clic → le bouton dit « Confirmer » ; attends 4 s → il se désarme tout seul ;
   re-clique deux fois → il disparaît. Recharge la page : il n'est pas revenu.
9. **Pendant un geste.** Pointe posée sur le canvas, essaie d'ouvrir la Galerie
   et de changer de document : refusé, en te disant de terminer le geste — et
   **ton trait ne doit pas être coupé** (leçon n°70).
10. **La vignette dit la vérité.** Ouvre la Galerie sur un document dont le
    dessin est loin de ta vue actuelle : l'aperçu doit montrer le dessin, pas du
    papier blanc. Sur un document VIDE : « pas d'aperçu » — et surtout pas une
    carte blanche qui laisserait croire que le document a été effacé.
11. **Avec beaucoup de documents.** Crée-en une dizaine. L'ouverture du panneau
    doit rester immédiate.

### Le banc, JOUÉ — les chiffres

Playwright headless, `node banc-v7t4-*.mjs` (scratchpad de session). Tous les
bancs de Galerie tournent **sans `?seed=`** (le mode banc coupe la persistance) ;
le neutre, lui, tourne avec.

**Neutre, les trois modes — bit-identique aux références de la vague :**

| mode | points / pixels / encre | attendu |
|---|---|---|
| `?seed=1` | `fd9235d8` / `f752cbb1` / 7 231 | identique |
| `?seed=8000` | `add7494` / `4283bb5f` / 10 589 | identique |
| `?seed=1&legacy=1` | `fd9235d8` / `3fe1a57a` / 7 230 | identique |

Zéro erreur de page, zéro erreur console dans les trois. La raison STRUCTURELLE
est mesurée à part : en `?seed=`, **aucune base n'est créée du tout**
(`indexedDB.databases()` rend `[]`), l'index est mort, le bouton Galerie est
éteint et son infobulle dit « mode banc (?seed=), la persistance est coupée ».

**Adoption au bit.** Un document réel fabriqué par les chemins de l'UI (4 traits,
2 calques via le bouton `＋`, fond masqué par l'œil), autosave écrite, puis la
base d'index supprimée pour retrouver exactement l'état d'avant la tranche, puis
rechargement :

- enregistrements de `encre-infinie` **identiques au bit** avant/après :
  `be15f8b8` = `be15f8b8`, mêmes 4 clefs `[0,1,2,3]`, 300 flottants, mêmes metas
  `[background, camera, layers]` ;
- document en mémoire identique : empreinte `ad5aaf5c` avant, après, **et après
  un second rechargement** ;
- l'index référence bien `encre-infinie`, et **l'adoption ne se rejoue pas** (même
  id d'entrée au rechargement suivant). Zéro alerte, zéro erreur.

**⚠️ LE PIÈGE DES 800 MS — prouvé en trois temps (leçon n°75).** Un trait posé
puis une bascule **0,1 ms plus tard** (donc très en deçà du débounce, le minuteur
ne peut pas avoir écrit tout seul) :

| | traits avant la bascule | traits au retour | empreinte |
|---|---|---|---|
| **contre-preuve** (`flushNow` neutralisé) | 2 | **1** | différente |
| **avec le correctif** | 2 | 2 | identique |

La contre-preuve est un **sabotage de banc**, jamais du dépôt : le module servi
par Vite est réécrit à la volée (`page.route`), donc la garde adverse lit le vrai
diff et le témoin meurt avec le navigateur (temps 3 de la n°75 : rien à retirer
du code). Sans elle, « le trait revient » n'aurait qualifié que du silence.

**Bascule et CRUD, chiffrés** (domaine : documents de 2 à 4 traits — la borne
haute reste à mesurer sur ton canvas, leçon n°62) :

- nouveau canvas + bascule **89 ms** ; bascule A→B **75 ms** ; retour **45 ms** ;
- **dupliquer 2,6 ms**, copie **≡ original au bit** (`e53e98b8` des deux côtés,
  bases distinctes) ; dessiner dans la copie la change et **l'original reste
  intact** ;
- **renommer** persiste à travers un rechargement ;
- **supprimer le document ouvert : refusé** (3 entrées avant, 3 après, le courant
  toujours là) ; supprimer un autre : 3 → 2 entrées **et sa base n'est plus listée
  par `indexedDB.databases()`** ; rien ne revient au rechargement suivant ;
- un canvas neuf est bien **vide, un calque, fond d'usine, base différente**.

**La vignette montre le CONTENU (leçon n°43), et la sonde est qualifiée.** Caméra
emmenée à 480 000 / −320 000 unités au zoom ×0,02 — **0 pixel d'encre à l'écran**.
La vignette stockée est d'abord EFFACÉE (sinon « identique » ne séparerait pas
« refaite » de « on relit l'ancienne » — leçon n°85), puis reprise depuis cette
pose : elle revient à 256 × 199 px avec **4 892 pixels d'encre**, exactement la
même image que celle prise devant le dessin. Et la caméra n'a pas bougé d'un
bit après la capture (`x/y/zoom` et `tx/ty/tzoom` inchangés).

**Index défensif : cinq cas abîmés, la Galerie reste utilisable.** Le document
courant s'ouvre normalement (3 traits, bonne base) et chaque défaut est NOMMÉ :
identifiant numérique → « 1 entrée(s) sans identifiant lisible — ignorées » ;
entrée sans base → « aucune base associée — ce document ne peut pas être
ouvert » ; entrée sans nom → « Sans nom » ; **vignette hostile
(`javascript:alert(1)`) rejetée** — aucun `src` de la grille ne commence par
autre chose que `data:image/` ; deux entrées sur la même base → alerte nommée et
suppression qui ne retire que la ligne. Panneau ouvert : 5 cartes, 2 marquées
abîmées, les deux alertes lisibles sous la grille.

**Charge.** 20 documents créés en 66-78 ms ; **ouverture du panneau : 0,1-0,2 ms**
pour 20 cartes.

**La FENÊTRE D'ATTENTE de la bascule (le micro-delta relevé par la garde).** Le
minuteur de 800 ms ne porte aucune identité de base : une marque déposée entre
la fermeture de l'ancienne base et l'ouverture de la nouvelle s'écrirait dans la
mauvaise. Le banc force une pose SENTINELLE impossible à confondre
(987 654 / −456 789 ; un canvas neuf s'ouvre à 0/0 ×1) tant que l'ancienne base
est ouverte, puis ne touche plus à rien, et lit le meta `camera` de la base
NEUVE après 1,6 s :

| | ticks dans la fenêtre | meta de la base neuve |
|---|---|---|
| **sans le vidage** | 85 | `camera {x: 987654, y: −456789}` ← **la pose de l'ANCIEN** |
| **avec le vidage** | 86 | `[]` — aucun meta |

**Deux réserves d'honnêteté sur cette preuve.** (1) À TIMING NATUREL la fenêtre
dure moins d'une milliseconde : une boucle qui tick chaque milliseconde n'y place
aucune marque et **la fuite ne se produit pas même sans le correctif** (3 tours,
sentinelle absente des deux côtés). L'A/B ci-dessus a donc été fait sur une
fenêtre ÉLARGIE de 400 ms, appliquée **aux deux branches** pour que la seule
différence reste le vidage. Le correctif est prouvé efficace ; son taux de
morsure réel, lui, n'est pas chiffré. (2) La première version de ce banc était
FAUSSE et disait « pas de fuite » des deux côtés : elle reposait la sentinelle à
chaque tour, y compris après la bascule — la caméra y était alors vraiment, donc
l'écriture était légitime, et la sonde ne séparait pas les deux cas (leçons
n°85/86). Corrigée en ne posant la sentinelle que tant que l'ancienne base est
ouverte.

**Ce que le banc a corrigé chez lui, pas dans le code** (leçon n°86, un banc faux
se lit comme un résultat) : la première version de l'adoption fabriquait son
décor par `layers.addLayer()` / `setBackground()`, qui **ne marquent rien en
persistance** — seuls `layerOps.onAdd` et `commitBackgroundColor` le font. Le
document revenait donc à 1 calque et au fond d'usine, et le banc accusait la
tranche d'un défaut qui était le sien. Corrigé en passant par le vrai bouton
`＋` et le vrai œil du fond. Deuxième correction : le store `docs` a un
`keyPath: 'id'`, donc une entrée **sans** id ou **non-objet** est physiquement
impossible à écrire (le navigateur jette `DataError`) — les deux branches
correspondantes du code restent défensives mais **inatteignables par ce store**,
et c'est dit ici plutôt que présenté comme couvert.

## Tranche 7.5 — Repères spatiaux + dossiers

**Ce que ça ajoute.** Un bouton **Repères** dans la barre du haut, à côté de la
Galerie (les deux répondent à « où suis-je ? » — l'une entre les documents,
l'autre dans le document). Il ouvre un **popover**, pas un panneau plein : on
navigue en regardant le canvas bouger derrière. « ＋ Poser un repère »
enregistre la vue courante ; un clic sur une rangée y retourne ; double-clic sur
le nom pour renommer ; glisser pour réordonner ; ⌖ **recentre** un repère sur ta
vue actuelle sans le recréer ; ⧉ copie son **lien**. Trois repères **calculés**
en haut de la liste : 🐣 Origine, 🏠 Session, 🌍 Vue globale.

**Ce qui rend cette tranche dangereuse, et qui est invisible.** Quand tu
t'éloignes très loin, le moteur **réécrit tout son système de coordonnées d'un
coup** (origine flottante, au-delà de 10¹²). Un repère est une coordonnée monde
de plus : s'il ne participe pas à cette réécriture, il pointe ensuite sur du
vide — et **rien ne le montre avant le premier rebasage spontané**, c'est-à-dire
peut-être une heure après la pose. C'est le point mesuré en premier ci-dessous.

1. **Le neutre d'abord.** Sans ouvrir le panneau, dessine deux minutes : rien ne
   doit avoir changé. Le bouton Repères ne doit rien coûter tant qu'il est fermé.
2. **Poser, retrouver.** Pose trois repères à trois endroits et trois zooms très
   différents. Va ailleurs. Reviens sur chacun : la vue doit retomber **exactement**
   où tu l'avais laissée, y compris le zoom.
3. **Le zoom profond.** Zoome très fort sur un détail (×1 000 et plus), pose un
   repère, dézoome à l'autre bout du canvas, reviens : tu dois retrouver le même
   détail au même endroit de l'écran, pas « à peu près ».
4. **Les trois du haut.** 🐣 Origine t'emmène à ton premier trait ; 🏠 Session à
   la vue par laquelle tu as ouvert le document aujourd'hui ; 🌍 Vue globale
   cadre tout le dessin. Aucun des trois ne se supprime ni ne se renomme — ils
   sont calculés, pas enregistrés.
5. **Renommer, ranger.** Double-clic sur un nom. Crée un dossier, glisse deux
   repères dedans (une rangée posée **entre deux membres** du dossier le
   rejoint), replie-le, déplie-le. Supprime le dossier : **tes repères doivent
   survivre** et revenir à la racine.
6. **Supprimer.** Le ✕ demande confirmation (second clic), et se désarme tout
   seul au bout de quatre secondes.
7. **Les liens.** ⧉ sur une rangée copie une adresse ; colle-la dans un nouvel
   onglet : le canvas doit s'ouvrir **directement sur ce repère**. Le bouton du
   bas fait la même chose pour la vue courante sans poser de repère. Vérifie
   ensuite le point qui compte : **revenir sur ce document normalement doit te
   rendre TA position**, pas celle du lien — tant que tu n'as pas bougé la vue
   après l'avoir suivi.
8. **Recharge.** Tes repères, tes dossiers et leurs noms doivent être là.
9. **Deux documents.** Pose des repères dans un canvas, ouvre-en un autre depuis
   la Galerie : il ne doit **en montrer aucun**. Reviens : les tiens sont là.
10. **Pendant un geste.** Pointe posée, essaie de poser un repère : refusé en te
    disant de terminer le geste, et **ton trait ne doit pas être coupé**.

### Le banc, JOUÉ — les chiffres

Playwright headless, `node banc-v7t5-*.mjs`. Bancs de repères **sans `?seed=`** ;
le neutre avec.

**Neutre, les trois modes — bit-identique aux références :** `fd9235d8` /
`f752cbb1` / 7 231 · `add7494` / `4283bb5f` / 10 589 · `fd9235d8` / `3fe1a57a` /
7 230. Zéro erreur de page, zéro erreur console.

**⚠️ LE REBASAGE — la preuve centrale, au PIXEL et en trois temps (n°75).** Une
croix d'encre, un repère posé dessus à ×4, un rebasage forcé au-delà du seuil
(centre porté à 1,5·10¹²), puis retour au repère et mesure de l'encre sous le
réticule :

| | repère après rebasage | encre sous le réticule au retour |
|---|---|---|
| **contre-preuve** (`shiftReperes` neutralisé) | reste à (0, 0) — **pas décalé** | **0 px** — il pointe sur du vide |
| **avec le correctif** | (−1,5·10¹² ; −7,5·10¹¹) | **3 918 px**, profil identique au bit (alpha moyen 249,1 des deux côtés) |

La contre-preuve est un sabotage de banc (réécriture du module servi par Vite),
jamais du dépôt. Détail savoureux : le retour déclenche un **second** rebasage
(le repère est à 1,5·10¹² × zoom 4), et le repère y survit aussi — la boucle est
donc prouvée idempotente, pas seulement correcte une fois.

**Zoom extrême.** Repère posé à **×10⁹**, départ vers une pose séparante
(+5 000 / −3 000 à ×0,5), retour : zoom restitué **exactement** (1e9 au bit) et
erreur de recentrage **0,000 px écran** — la décision A promettait 2,2·10⁻⁴ px,
on est en dessous du mesurable.

**Format `.encre`.** Aller-retour avec 4 repères et 1 dossier : repères, dossiers
et compteur d'identifiants **identiques**, zéro avertissement. Un document dont
on RETIRE la clef `bookmarks` de la base se rouvre **avec la même empreinte de
document** et zéro repère — un fichier ou une base d'avant la 7.5 ne remarque
rien.

**Liens `#hash`.** `#r=<id>` place la caméra à la pose exacte du repère, et
**instantanément** (on arrive en place, on ne glisse pas depuis une pose que
personne n'a vue). `#v=250,−125,2` place la vue brute au bit. Les deux formes
cassées sont **nommées puis ignorées**, caméra laissée sur la pose du document :
`lien ignoré — forme inconnue (attendu #r=<id> ou #v=<x>,<y>,<zoom>) (#v=abc,,42)`
et `lien ignoré — aucun repère n'a l'identifiant 99999 dans ce document`.
**La pose du document n'est pas écrasée** : enregistrée à (777, 333, ×3), elle
vaut toujours (777, 333, ×3) après avoir suivi un lien vers (0, 0, ×10⁹) — et
elle redevient normale dès le premier geste de caméra (mesurée à
12 345 / 6 789 / ×1,25 ensuite). Témoin vérifié : les deux poses DIFFÈRENT, sans
quoi le test aurait été vrai des deux côtés.

**Dossiers.** Créés, habités par la règle d'adoption, repliés. Dossier supprimé
par son ✕ en deux temps : **4 repères avant, 4 après, 0 orphelin**.

**Deux documents.** Trois repères à zooms distincts dans A, canvas neuf → **0
repère hérité**, un repère propre à B, retour sur A → **les trois, identiques au
bit**, aucune fuite de B, compteur d'identifiants conservé, et 🏠 Session bien
REPRISE à chaque bascule.

**Trois erreurs trouvées — toutes dans le BANC** (leçon n°86 : un banc faux se
lit comme un résultat). (1) `page.goto` vers une URL qui ne diffère que par le
**fragment** est une navigation « same-document » : la page n'est pas
ré-exécutée et le hash n'est jamais lu — le banc a rapporté « `#v` ne marche
pas » alors qu'il marchait (vérifié à part, puis corrigé par un `reload`
explicite). (2) La sonde « le lien n'écrase pas la base » comparait deux poses
qui étaient **identiques par construction** : elle ne séparait rien tant que la
pose du document n'a pas été rendue distincte (leçon n°85). (3) Le collecteur de
`lib.mjs` ne garde que les `console.error` : les refus NOMMÉS passent par
`console.warn` et lui étaient invisibles — sans un second collecteur, « le lien
cassé est nommé » aurait été rapporté comme un échec de la tranche.

### La question qui revient à toi, telle quelle

**Un repère doit-il rester sur le LIEU, ou suivre le DESSIN si tu le déplaces ?**
EP ancre au contenu (le repère suit le dessin). Nous avons retenu l'ancrage
ABSOLU pour la v1 : exact à 2,2·10⁻⁴ px, total (il marche sur le vide, ce qui est
le cas d'usage majoritaire d'un canvas infini — « la zone où je réfléchis »), et
gratuit. L'ancrage au contenu ne paie que lorsque le contenu bouge, et il ouvre
trois questions sans réponse évidente : que devient le repère si son trait de
référence est supprimé ? annulé ? découpé ? **C'est un ressenti, pas une
mesure** : si tu déplaces une sélection et que tu t'attends à ce que ton repère
la suive, dis-le et on rouvre la décision A.

## Tranche 7.6 — Export SVG

**Ce que ça ajoute.** Un troisième format dans **Actions ▸ Partager** : à côté
de PNG et JPEG, **SVG (vectoriel)**. Mêmes cadres (« Vue actuelle » / « Tout le
dessin »), même case de fond. Les réglages de pixels (taille, qualité)
disparaissent quand tu choisis SVG — un vecteur n'a pas de résolution.

**Pourquoi c'est presque gratuit chez nous.** Le moteur ne rasterise pas un
trait, il l'assemble : une ligne centrale lissée et un rayon par point. Le SVG
n'est donc pas une conversion, c'est une autre façon d'écrire la même chose —
et le contour du fichier vient EXACTEMENT des mêmes passes que celui de l'écran,
pas d'une seconde interprétation de ton geste.

1. **Le neutre d'abord.** Sans rien exporter, dessine deux minutes : rien ne doit
   avoir changé.
2. **Un export simple.** Trois ou quatre traits, Actions ▸ Partager ▸ SVG ▸
   Exporter. Ouvre le fichier dans un navigateur : **la même image**. Ouvre-le
   dans Illustrator ou Inkscape : des chemins remplis, un groupe par calque,
   et tu peux les sélectionner un par un.
3. **Compare avec le PNG.** Exporte le MÊME cadre en PNG, ouvre les deux côte à
   côte : les formes et les couleurs doivent coïncider. C'est ce que le banc
   mesure, mais ton œil verra ce qu'une sonde ne voit pas.
4. **Les avertissements avant le clic.** Fais un document avec une gomme, un
   calque en mode « Vivid Light » et un calque écrêté. Choisis SVG : la ligne du
   panneau doit te dire, AVANT que tu cliques, ce qui ne passera pas — et
   **nommer les calques concernés**. Exporte quand même : le fichier contient les
   mêmes avertissements en commentaire, en clair, en tête.
5. **La gomme.** C'est la limite la plus visible : ton encre sortira **non
   gommée**. Regarde si c'est acceptable ou si ça disqualifie le format pour toi.
6. **Un gros document.** Sur un canvas bien rempli, choisis « Tout le dessin » :
   la ligne annonce une taille estimée. Si elle dépasse 48 Mo, l'export est
   **refusé** en te proposant les deux sorties (cadre « Vue actuelle », ou PNG).
   Sinon, un bandeau « Génération du SVG… » s'affiche, puis le fichier arrive —
   dis-moi si l'attente se sent.
7. **Le zoom dans le fichier.** Ouvre un SVG exporté et zoome très fort dedans :
   les ronds restent parfaits (ce sont de vrais arcs), mais les courbes ont la
   finesse du cadre que tu as exporté. Pour un vecteur destiné à l'agrandissement,
   exporte « Vue actuelle » en étant déjà zoomé.

### Le banc, JOUÉ — les chiffres

**Neutre, trois modes — bit-identique :** `fd9235d8`/`f752cbb1`/7 231 ·
`add7494`/`4283bb5f`/10 589 · `fd9235d8`/`3fe1a57a`/7 230. Zéro erreur.

**Bien formé.** `DOMParser` : zéro `parsererror`, racine `svg`, namespace
correct, `fill-rule="nonzero"` sur **tous** les chemins, aucun `NaN` ni
`Infinity`.

**A/B VISUEL contre le PNG du même cadre** (512 px, grille 16 × 16, 8 × 8 sondes
par cellule) : **0 cellule sur 256 hors tolérance**, écart moyen de couverture
**0,23 %**, écart max **3,1 %**. La tolérance de 6 % par cellule est justifiée
par la géométrie : sur une cellule de 32 px traversée par un trait, le bord
antialiasé pèse ~2 × 32 px sur 1 024, soit 6 % — c'est la part où deux
rasterizers ont le droit de différer, et rien d'autre. **Couleurs : 12 points
INTÉRIEURS à l'encre, écart maximum 0 sur les trois canaux** (`[28,28,30]` des
deux côtés).

**Sens de parcours, mesuré et non raisonné** : aire signée du disque +6,2831,
du quad +4 — même signe, donc l'union `nonzero` ne se creuse pas. Un
auto-test (`__encre.svgSens()`) le vérifie dans le code plutôt que dans un
commentaire.

**Murs n°3 et n°4, avec leurs contre-preuves.** Sans gomme : **aucun**
avertissement de gomme. Avec un coup de gomme : « Un coup de gomme ne peut pas
être représenté… ». Calque « Néon » en `vivid-light` : nommé dans
l'avertissement, absent des attributs du fichier, mais **cité dans le
commentaire d'en-tête**. Calque « Doux » en `soft-light` : **pas** d'avertissement
et `style="mix-blend-mode:soft-light"` bien écrit sur son `<g>`.

**Re-normalisation à pose lointaine.** Caméra à (9·10⁸ ; −4·10⁸), un trait posé
là : son origine monde vaut **899 999 860**, et **le plus grand nombre présent
n'importe où dans le fichier est 2 000** (les dimensions de l'écran). Le
placement passe par `translate(500 350)`, le chemin reste en px de dessin.

**Coût, aux deux bouts du domaine** (leçon n°58) :

| document | devis | génération | fichier | estimation / réel |
|---|---|---|---|---|
| 8 000 traits, tout le dessin | **0,2 ms** | 324 ms | 15,1 Mo | **0,997** |
| 100 000 traits, tout le dessin | **2,2 ms** | — | refusé (≈ 179 Mo) | — |
| 100 000 traits, vue actuelle | 2,2 ms | 27 ms | 0,7 Mo | — |

**Deux défauts trouvés par cette mesure, et corrigés.** (1) Le devis passait par
la tessellation complète du document : **300 ms sur 100 000 traits, à chaque
changement de réglage du panneau**. Il compte désormais des points de la main,
sans tessélliser — 2,2 ms, soit 140 fois moins. (2) L'estimation, basée sur les
points de contour, **sous-évaluait de 20 %** ; recalée sur les points d'entrée à
150 octets/point (mesuré à 149,9 et 150,4 sur deux documents d'un ordre de
grandeur d'écart), elle tombe à **0,3 % d'erreur**.

**Trois erreurs trouvées dans le BANC** avant d'accuser le code (leçon n°86) :
le premier essai tournait sous `?seed=1`, dont le semis étale la bbox d'encre si
loin que les traits mesurés n'occupaient plus que 0,4 % de l'image — la sonde de
couverture ne voyait que du papier ; la sonde de couleur cherchait une CELLULE
remplie à 90 %, que des traits de 28 px ne produisent jamais, et sortait une
liste vide lue comme un échec ; et le test de re-normalisation s'exécutait à une
pose lointaine **sans encre**, donc sur un fichier à zéro chemin, où « les
coordonnées sont petites » est vrai de rien.

## Tranche 7.7 — PDF vectoriel (périmètre A)

**Ce que ça ajoute.** Un quatrième format dans **Actions ▸ Partager** : **PDF
(vectoriel, 1 page)**. Mêmes cadres, même case de fond, même ligne qui annonce
le devis et les refus avant le clic. Le fichier est écrit **à la main**, sans
aucune dépendance nouvelle — comme le `.encre` de la 7.2.

**Périmètre A, et il est borné volontairement** : une page, un cadre, les traits
non gommés en chemins remplis, un alpha constant par trait, les calques aplatis
dans l'ordre. La gomme rendue par géométrie booléenne (périmètre B) attend la
même brique que trois autres chantiers du projet.

1. **Le neutre d'abord.** Sans rien exporter, dessine deux minutes : rien ne doit
   avoir changé.
2. **Un export simple.** Trois ou quatre traits, format PDF, Exporter. Ouvre le
   fichier dans Aperçu, dans Chrome, dans Acrobat si tu l'as : **la même image**,
   dans le bon sens, et tu peux zoomer sans que ça pixellise.
3. **Le sens.** C'est le piège classique du PDF (son origine est en bas à
   gauche, la nôtre en haut). Dessine une forme franchement **asymétrique** —
   un L, une flèche — et vérifie qu'elle n'est pas retournée.
4. **Compare au SVG.** Exporte le même cadre dans les deux formats : les deux
   doivent montrer exactement la même chose. C'est ce que le banc mesure sur les
   coordonnées ; ton œil verra le reste.
5. **Les avertissements avant le clic.** Un document avec une gomme, un calque
   en « Vivid Light », un calque à 60 % d'opacité : la ligne du panneau doit te
   dire, AVANT que tu cliques, ce qui ne passera pas — et nommer les calques.
   Ouvre ensuite les **propriétés du document** dans ton lecteur PDF : les mêmes
   limites y sont écrites, accents compris.
6. **Les modes de fusion.** Un calque en Multiply doit se composer comme à
   l'écran dans le lecteur. Un mode maison (Vivid Light, Hard Mix…) sera **plat**
   — annoncé.
7. **L'opacité de calque.** Mets un calque à 50 % et fais-y deux traits qui se
   CROISENT : dans le PDF, le croisement sera plus dense qu'à l'écran (l'opacité
   est appliquée trait par trait). Dis-moi si ça se voit assez pour gêner.
8. **Un gros document.** « Tout le dessin » sur un canvas bien rempli : la ligne
   annonce une taille ET **un temps de génération**. Au-delà de 24 Mo, refus
   chiffré. Sinon un bandeau « Génération du PDF… » puis le fichier — dis-moi si
   l'attente se sent.

### Le banc, JOUÉ — les chiffres

**Neutre, trois modes — bit-identique :** `fd9235d8`/`f752cbb1`/7 231 ·
`add7494`/`4283bb5f`/10 589 · `fd9235d8`/`3fe1a57a`/7 230.

**Non-régression du SVG après la factorisation.** La 7.7 a extrait dans
`vectoriel.ts` tout ce que les deux formats partagent (contour, sens de
parcours, devis, avertissements). Le SVG d'un même document ressort **octet pour
octet identique** — 5 891 octets avant comme après, mêmes chemins, même A/B
visuel (0 cellule sur 256 hors tolérance).

**Structure PDF, relue EN NODE sans rien emprunter au module qui l'écrit** :
en-tête `%PDF-1.4`, `%%EOF` final, **zéro erreur de structure**, **6 offsets de
table `xref` sur 6 tombant exactement sur leur objet**, longueur de flux
annoncée = longueur réelle (2 081 = 2 081), **inflation zlib réussie** (7 183
octets en clair), `/Size` cohérent, groupe de transparence présent.

**Équivalence PDF ↔ SVG du même cadre** : même nombre de traits, **mêmes
matrices de placement** (translations et échelles égales), et **mêmes premiers
points de contour** (`[-0.1, 0]` des deux côtés, écart < 10⁻⁶). Les deux
fichiers viennent de la même géométrie, et ça se vérifie plutôt que de se
promettre.

**L'axe Y, prouvé par un témoin ASYMÉTRIQUE** (une forme en L, barre horizontale
en bas) : retournement `[1, 0, 0, −1, 0, 312]` présent, les Y du document
`[6, 306]` deviennent `[306, 6]` dans la page — **l'ordre s'inverse**, et tout
reste dans la page. Une croix symétrique aurait laissé passer un flip.

**L'approximation du cercle** (le PDF n'a pas d'opérateur d'arc) : quatre
Béziers, écart maximal au rayon **0,027 %** — mesuré, pas supposé.

**Un vrai lecteur PDF l'ouvre.** pdf.js 6.2.108 (dépendance de banc) : 1 page,
viewport correct, opérateurs attendus (`constructPath`, `transform`,
`setFillRGBColor`, `setGState`), et sur le fichier qui porte des limites il lit
`ca: 0.6` et `BM: multiply` — l'alpha et le mode de fusion sont donc bien reçus
par un moteur indépendant. **Ce que ça prouve : la syntaxe et la sémantique
déclarée. Ce que ça ne prouve pas : les pixels.** La fidélité visuelle passe par
la chaîne PDF ≡ SVG ≡ PNG, chaque maillon mesuré séparément.

**Murs n°3 et n°4, avec contre-preuves** : sans gomme, aucun avertissement de
gomme ; avec, le message. « Néon » en `vivid-light` est nommé et absent du
fichier ; « Doux » en `multiply` n'est pas nommé et son `/BM /Multiply` est bien
écrit. L'opacité de groupe est annoncée séparément.

**Coût, aux trois bouts du domaine** :

| document | devis | génération | fichier | estimation / réel |
|---|---|---|---|---|
| 1 000 traits | 0,2 ms | 299 ms | 1,22 Mo | **1,003** |
| 8 000 traits | 0,7 ms | 2 448 ms | 9,74 Mo | **1,001** |
| 100 000 traits | 3,9 ms | — | refusé (≈ 122 Mo) | — |

Le flux brut vaut 309 octets par point et se comprime d'un facteur **3,03**,
stable sur les trois documents.

**Deux défauts trouvés par la mesure, corrigés.** (1) Mon facteur de devis était
**88 octets par point, choisi au jugé** en comparant la syntaxe PDF à la syntaxe
SVG : le flux brut en vaut 309 et le fichier 102. Le devis était donc faux de
3,5× avant compression, et juste sur le fichier par accident. Recalé sur trois
mesures (101,7 / 101,9 / 101,8 à 1 000, 8 000 et 100 000 traits), il tombe à
0,3 % d'erreur — et j'ai ajouté le **temps** de génération, qui est le coût que
la main sent. (2) Les métadonnées sortaient en **`p?rim?tre`** : les chaînes PDF
non-ASCII demandent de l'UTF-16BE avec marque d'ordre, ce que la première
version ne faisait pas. pdf.js l'a montré noir sur blanc.

**Deux erreurs trouvées dans le BANC** : la regex qui valide une entrée de table
`xref` oubliait que les 20 octets réglementaires **incluent le saut de ligne**,
et déclarait donc les sept entrées malformées ; et une propriété lue sur le
mauvais objet (`structure.retournement` au lieu de `equivalence.retournement`)
faisait mourir le banc avant qu'il écrive son JSON — code de sortie vérifié,
c'est ce qui l'a rattrapé (leçon n°86).

## Tranche 7.8 — Cadre d'export choisi + impression

**Ce que ça ajoute.** Deux cadres de plus dans **Actions ▸ Partager** —
**Région choisie** et **Sélection** — pour les quatre formats, plus un bouton
« ⬚ Choisir une région… » qui ouvre un mode de cadrage : un voile assombrit ce
qui sortira de l'image, un rectangle à huit poignées bleues (celles de la boîte
de transform) se règle à la main, Valider le retient. Et une ligne
**Impression (dpi)** : A4, A3, Letter, carrés 10 et 20 cm, dont les pixels se
calculent au DPI que tu choisis.

**Ce que « Crop / Resize » veut dire ici.** Chez Procreate, choisir un format
redimensionne le document. Chez nous **le document reste infini** : choisir un
format, c'est choisir un cadre de SORTIE. Rien n'est détruit, on peut en changer
d'avis, et le même dessin peut sortir en A4 puis en carré sans rien perdre.

1. **Le neutre d'abord.** Sans ouvrir Partager, dessine deux minutes : rien ne
   doit avoir changé.
2. **Tirer un cadre.** Actions ▸ Partager ▸ « Choisir une région… ». Un cadre
   par défaut apparaît au centre : **pose dedans pour le déplacer**, **dehors
   pour en tirer un neuf**, attrape une poignée pour l'ajuster. La barre du bas
   dit sa taille en pixels d'écran. Valider.
3. **Le cadre est bien celui que tu as vu.** Exporte en PNG : l'image doit
   commencer et finir exactement où le rectangle était — même si tu as pané ou
   zoomé entre le choix et l'export (le cadre est retenu **dans le dessin**, pas
   dans la fenêtre).
4. **Le même cadre dans deux formats.** Exporte la même région en PNG puis en
   SVG : les deux doivent montrer la même chose.
5. **Échap.** Rouvre le mode et appuie sur Échap : le voile disparaît, le cadre
   n'est pas retenu, et tu retrouves tes outils. Pareil avec « Annuler ».
6. **L'impression.** Choisis « Région », puis dans Taille le groupe
   **Impression** : « A4 (29,7 cm) → 3 508 px ». Change le DPI à 600 : le
   libellé devient 7 016 px. La ligne du bas dit toute la chaîne du chiffre —
   « 300 dpi sur 29,7 cm = 3 508 px ».
7. **La sélection.** Sélectionne deux traits au lasso, puis cadre
   « Sélection ». En **SVG ou PDF**, le fichier ne contient que ces deux traits.
   En **PNG**, le panneau te prévient : c'est un recadrage, et il te dit combien
   de traits non sélectionnés passent dans le rectangle. Vérifie que le compte
   est juste.

### Le banc, JOUÉ — les chiffres

**Neutre, trois modes — bit-identique :** `fd9235d8`/`f752cbb1`/7 231 ·
`add7494`/`4283bb5f`/10 589 · `fd9235d8`/`3fe1a57a`/7 230. Zéro erreur.

**Le rectangle, tiré AU POINTEUR** (`PointerEvent` synthétiques, posé-glissé-
relâché comme la main) : posé dehors à (100, 100), tiré à (500, 400), puis la
poignée sud-est saisie et emmenée à (560, 520). Résultat **{x: 100, y: 100,
w: 460, h: 420}** — le coin nord-ouest n'a pas bougé d'un pixel, le sud-est est
exactement où on l'a lâché.

**Le cadre exporté EST celui affiché**, au centième d'unité : le rectangle monde
retenu vaut `{−540, −300, −80, 120}`, et la conversion indépendante du même
rectangle écran donne `{−540, −300, −80, 120}`.

**PNG et SVG de la MÊME région concordent** : 215 sondes d'encre contre 221 sur
5 840, **écart 0,1 %**, et le `viewBox` du SVG (`0 0 460 420`) est bien le cadre
choisi.

**DPI** : A4 à 300 dpi → **3 508 px** exactement ; à 600 dpi → **7 016 px** ; la
ligne de lecture dit « Impression : 300 dpi sur 29,7 cm = 3 508 px ».

**Sélection** : 2 traits sélectionnés sur 6 → le SVG contient **exactement 2
chemins** et le devis annonce 2 traits. Sans sélection, le cadre est `null` et
l'export **refuse en le disant**. Le mur du raster est compté : avec une
verticale qui traverse la sélection sans en faire partie, la note dit « un trait
non sélectionné passe dedans et y sera ».

**La sortie d'état** : après Échap, `region().ouvert` est faux, la classe
`ouvert` a disparu du voile, et rien ne reste à l'écran.

**Trois erreurs trouvées dans le BANC** (leçon n°86) : il posait son premier
point à l'INTÉRIEUR du cadre par défaut et mesurait donc un déplacement en
croyant mesurer un tirage ; il comparait une boîte de BORDURE
(`getBoundingClientRect`) à une boîte de CONTENU (le style), deux unités
différentes de part et d'autre d'une égalité ; et il exigeait une note d'intrus
sur un document où aucun trait non sélectionné ne traversait la sélection — la
note vide était le comportement JUSTE, il manquait l'intrus.

## Tranche 7.9 — Image de référence

**Ce que ça ajoute.** Dans **Actions ▸ Partager**, une section **Référence** :
importe une image (PNG, JPEG, WebP) et elle se pose **dans le canvas**, sous ton
encre, pour que tu dessines par-dessus. Un curseur d'opacité, une case « au-dessus
de l'encre », un bouton « Ajuster » qui donne un cadre à poignées pour la
déplacer et la redimensionner, un bouton pour la retirer.

**Ce qu'elle N'EST PAS, et c'est le cœur du périmètre.** Ce n'est pas un
calque-image : elle ne fait pas partie du document. Elle n'entre dans **aucun**
export (PNG, JPEG, SVG, PDF), dans **aucune** vignette de Galerie, et elle **ne
survit pas à la fermeture**. Un vrai calque-image toucherait six sous-systèmes
du moteur — c'est trois à quatre tranches, nommées et pas faites.

1. **Le neutre d'abord.** Sans importer d'image, dessine deux minutes : rien ne
   doit avoir changé.
2. **Importer.** Une photo. Elle apparaît au centre de ta vue, à demi
   transparente, **sous** ton encre. Zoome, panne : elle suit le dessin comme si
   elle en faisait partie.
3. **Décalquer.** Dessine par-dessus : le trait doit atterrir **normalement**,
   l'image n'intercepte rien.
4. **Ajuster.** « Ajuster la référence » : un cadre pointillé à poignées bleues
   apparaît. Déplace-la, redimensionne-la par un coin. Un clic **à côté** de
   l'image doit continuer d'atteindre le canvas — le mode ne confisque pas
   l'écran. Échap ou un second clic sur le bouton sortent.
5. **L'opacité.** Le curseur, de 0 à 100 %. À 0 elle disparaît sans être retirée.
6. **⚠️ Elle n'est PAS dans tes exports.** Exporte la vue en PNG : l'image ne
   doit **pas** y être. Pareil en SVG et en PDF. Ouvre la Galerie : la vignette
   de ton document ne doit pas la montrer non plus. C'est voulu — si ça te
   surprend à l'usage, c'est le signe qu'il te faut le vrai calque-image.
7. **Elle ne survit pas.** Recharge la page : la référence a disparu, ton dessin
   est intact. Change de document depuis la Galerie : idem.
8. **Une grosse photo.** Importe une image de plus de 2 048 px de côté : elle est
   **réduite**, et un message le dit avec les dimensions obtenues.

### Le banc, JOUÉ — les chiffres

**Neutre, trois modes — bit-identique :** `fd9235d8`/`f752cbb1`/7 231 ·
`add7494`/`4283bb5f`/10 589 · `fd9235d8`/`3fe1a57a`/7 230. Zéro erreur.

Le protocole utilise une image **rouge pur** : sa couleur devient une signature
qu'on peut chercher partout ailleurs.

**Visible à l'écran** (le témoin, sans lequel les « absente de » ne valent rien) :
au centre de l'image, le pixel du composite vaut `(255, 0, 0, 255)` à opacité
pleine.

**Les trois « hors », mesurés** :

- **PNG** : export du cadre « Vue actuelle », qui couvre l'image (l'exporter en
  « tout le dessin » l'aurait mise hors cadre, et « pas de rouge » aurait été
  vrai pour la mauvaise raison — leçon n°85). Sur 1 280 × 800 px balayés au pas
  de 3, **0 pixel rouge**.
- **SVG** : aucune occurrence de `ff0000`, aucun `<image>`, aucun `data:image`.
- **PDF** : aucun `/Subtype /Image`, aucun `/XObject`.
- **Vignette de Galerie** : elle passe par le même chemin de capture, donc par
  la même extinction des surcouches.

**Le rebasage, avec sa contre-preuve.** On mesure l'ÉCART entre l'image et
l'encre, pas leurs coordonnées — celles-ci changent toutes, c'est le but d'un
rebasage ; ce qui doit rester constant, c'est leur position relative :

| | écart image ↔ encre avant | après un rebasage de 1,5·10¹² |
|---|---|---|
| **contre-preuve** (`shiftReference` neutralisé) | `{17,60 ; −153,44}` | **`{1,5·10¹² ; 7,5·10¹¹}`** |
| **avec le correctif** | `{17,60 ; −153,44}` | `{17,60010 ; −153,43994}` |

L'écart résiduel de 10⁻⁴ est l'arrondi f32 de l'origine du trait, pas un
glissement de l'image. C'est la **troisième** application du motif de la
décision A (repères, cadre d'export, image) — c'en est devenu un rite, et il
s'est prouvé de la même façon les trois fois.

**Bascule de document** : référence chargée avant, **absente après**, rectangle
monde à `null`. Même siège que le cadre d'export (`viderDocument`), qui couvre
la bascule et l'import `.encre`.

**Dessiner par-dessus** : un trait tracé en plein milieu de l'image passe (0 → 1
trait). L'image n'intercepte aucun pointeur — elle est dans la scène WebGL, pas
dans le DOM.

**Opacité**, trois niveaux discernables au même pixel : 100 % → `(0, 0, 255,
255)`, 25 % → `(0, 0, 63, 63)`, 0 % → `(0, 0, 0, 0)`.

**Sortie d'état** : le bouton ouvre et referme (second appui), **et Échap ferme
aussi** — vérifié depuis un mode rouvert, cadre retiré du DOM dans les deux cas.

**Deux erreurs trouvées dans le BANC** : le seuil de « rouge visible » supposait
l'opacité pleine alors que la référence s'ouvre à 50 % — le pixel valait
`(127, 0, 0, 127)`, du rouge que le seuil manquait ; et le test de sortie lisait
l'état DEUX FOIS après un seul clic, concluant que la sortie ne marchait pas
alors qu'elle n'avait jamais été demandée.
