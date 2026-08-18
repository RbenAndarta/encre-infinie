# Tests manuels différés — vague 6 (sélections & transform pro)

> **Régime marathon (décision Reda 2026-07-29)** : aucun arrêt de tranche pour
> test manuel. CHAQUE tranche committée ajoute ici sa section de tests ressentis,
> au fil de l'eau. Le gate est **GLOBAL et cumulatif** : on déroule
> `docs/tests-vague4.md`, puis `docs/tests-vague5.md`, puis ce fichier, dans une
> seule session de `gate-etape` avec Reda. Rien ne part sur `main` sans son
> « c'est bon ».
>
> **Particularité de cette vague** : elle rouvre du code que Reda a DÉJÀ testé et
> validé (le lasso de la 3E, la découpe du moteur-ordre, le cutter de la branche
> `outil-cutter`). Le neutre n'y est donc pas seulement « rien n'a bougé » : c'est
> « ce que tu avais validé se comporte encore exactement pareil ». Chaque section
> commence par ce rappel-là.
>
> Rappel matériel : tout ce qui exige un écran tactile (pincement à deux doigts
> pour la rotation du canevas, gestes de sélection multi-touch) est **hors banc**
> et rejoint `docs/tests-tablette.md`, comme le scrub à trois doigts de la 4.15.
> Le stylet Wacom sert pour tout ce qui touche la pression des morceaux découpés.

<!-- Chaque tranche ajoute : ## Tranche N — <nom> ; puis une liste numérotée de
     gestes à faire et de ce qui doit être ressenti ou vu. Convention de la
     vague 4, conservée : le point 1 de chaque section est TOUJOURS « le neutre »
     (ce qui ne doit PAS avoir bougé), les divergences assumées sont encadrées en
     citation, et chaque question ouverte se termine par ce qu'on fera de la
     réponse. -->

## Tranche 1 — Teinte de sélection VISIBLE

1. **LE NEUTRE, d'abord.** Dessine deux minutes comme d'habitude, sans rien
   sélectionner : couleurs, épaisseurs, zoom, dézoom profond, gomme. Rien ne doit
   avoir changé — *prouvé au banc, empreintes de points ET de pixels identiques
   aux références de la vague 5 dans les trois modes* (`?seed=1` fd9235d8 /
   f752cbb1 / 7231 encre ; `?seed=8000` add7494 / 4283bb5f / 10589 ;
   `?seed=1&legacy=1` fd9235d8 / 3fe1a57a / 7230).
2. **Le geste de la 3E, intact.** Un lasso simple autour de deux traits, un
   déplacement, un relâché. Puis un lasso À CHEVAL d'un trait, un déplacement
   (c'est là que la découpe devient réelle), puis ⌘Z. *Au banc : mêmes traits,
   mêmes morceaux (4 → 6), mêmes octets de points, mêmes `order`, mêmes pixels
   une fois la sélection relâchée — bit-identique avant/après le diff.*
3. **CE QUE LA TRANCHE CHANGE.** Sélectionne au lasso, l'un après l'autre : un
   trait NOIR, un trait BLANC, un trait de couleur SATURÉE, un SURLIGNEUR. À
   chaque fois la question est la même : **est-ce que tu vois, sans hésiter, que
   c'est sélectionné ?** L'encre passe au bleu (d'autant plus clair qu'elle était
   sombre, d'autant plus foncé qu'elle était claire).
4. **Le même test sur fond sombre** (panneau de calques → rangée du fond, ou un
   thème sombre). La teinte doit tenir aussi bien.
5. **Après un aller-retour de zoom.** Sélectionne, zoome à fond, reviens, attends
   deux secondes. La teinte doit être TOUJOURS là. *C'est le défaut le plus
   traître qu'on a trouvé en gatant : avant ce diff, elle s'effaçait toute seule
   à la première recuisson de LOD — écart ramené à 0/255 sur les quatre encres.*
6. **Échap.** L'encre doit redevenir exactement ce qu'elle était. *Au banc :
   écart 0,0/255 sur les quatre encres, dans les trois modes.*
7. **Les DEUX intensités.** Dans la console : `__encre.teinte('discret')` puis
   `__encre.teinte('franc')` — la sélection vivante change sous tes yeux, tu n'as
   pas besoin de la refaire. (Au chargement : `?teinte=discret`.) **Laquelle ?**
   C'est l'arbitrage n°2 ci-dessus, et ton mot fixe le défaut.
8. **Vue de très loin.** Dézoome jusqu'à ce que tout devienne du champ lointain,
   puis fais un grand lasso. L'encre n'y change PAS de couleur — seule la
   frontière en pointillés bleus dit où est la sélection. *Choix argumenté, pas
   un oubli : voir la divergence ci-dessous.*

> **Divergence assumée — pas de teinte au CHAMP LOINTAIN.** Les tuiles du champ
> lointain sont un raster cuit ; les teinter obligerait à recuire toute la
> couverture pour un état qui ne dure que le temps d'un geste, et à la recuire
> encore à la désélection. Or à cette échelle un trait fait moins d'un pixel :
> la teinte ne dirait rien que la frontière ne dise déjà. Mesuré à `?seed=100000`
> dézoomé (`farMode` vrai, 0 mesh monté, 14 254 traits sélectionnés) : la
> frontière apparaît bien (+70 px bleus dans une boîte de 60×60 posée sur le
> bord), l'encre est inchangée. **À confirmer par Reda** : si ça le gêne, la
> réponse n'est pas de teinter les tuiles mais d'épaissir la frontière au loin.

> **Divergence assumée — un SURLIGNEUR se teinte moins.** Une encre translucide
> dépose α fois moins de pigment, donc α fois moins de teinte : c'est la physique
> du support, pas un réglage. Mesuré à α = 0,35 : écart 53/255 en composite,
> 146/255 en direct — au-dessus du seuil, mais moins franc que sur de l'opaque
> (125 à 159). En `?legacy=1` il descend à 18,5/255, sous le seuil.

## Tranche 2 — Assainir le chemin partagé lasso + lame

1. **LE NEUTRE.** Identique au point 1 de la tranche 1, et re-vérifié APRÈS ce
   second diff : les trois empreintes n'ont pas bougé d'un bit.
2. **La frontière suit toujours le dessin.** Fais un lasso, puis panne et zoome
   sans lâcher la sélection : les pointillés doivent rester COLLÉS au dessin, à
   la bonne taille de tiret, sans traîner d'une frame. Puis redimensionne la
   fenêtre du navigateur, toujours en sélection : ils doivent se replacer.
   *C'est le point de risque du diff — la frontière n'est plus reconstruite à
   chaque frame mais seulement quand le repère écran change.*
3. **La frontière disparaît quand elle doit.** Échap, changement d'outil, ⌘Z,
   Suppr, et un second lasso par-dessus le premier : à chaque fois l'ancienne
   frontière s'en va, elle ne se superpose jamais à la nouvelle.
4. **Le tracé vif du lasso.** Pendant que tu tires le lasso, c'est le trait PLEIN
   qui suit la pointe ; au relâché il devient pointillé. Pas de clignotement, pas
   de trait fantôme laissé en route.
5. **Découper reste net.** Un lasso à cheval d'un gros trait courbe, puis
   déplacer. La coupe doit tomber exactement où le lasso passait. *Au banc, la
   découpe est bit-identique avant/après le diff (mêmes morceaux, mêmes octets).*

> **Ce que la tranche a mesuré et NE corrige pas — la fuite du garde
> anti-redécoupe est OUVERTE** (leçon n°62, mur n°12). On la croyait fermée
> structurellement par la découpe différée du 2026-07-27 ; elle ne l'est pas.
> Remesurée à `?seed=100000`, caméra épinglée, avec un lasso de 300 sommets
> rejoué trois fois à l'identique, chaque passe étant matérialisée par un vrai
> déplacement : **39 morceaux à la passe 1 (légitime), puis 20, puis 11** —
> identiques avant et après ce diff, donc pré-existants. La découpe différée a
> supprimé l'accumulation du lasso SEUL (un lasso qui ne mute rien ne peut rien
> accumuler), pas celle du lasso SUIVI D'UN GESTE, qui est le cas réel.
> *Mécanisme* : un bout de coupure ne retombe pas exactement sur le bord en
> flottant ; dès qu'il dérive au-delà de `t > 1e-7`, `segPolyCrossings` voit un
> vrai croisement, le garde `runs.length < 2` ne se lève pas, et on rabote une
> lamelle. *Ce qu'on en fait* : ça ne se corrige pas en élargissant l'epsilon
> (on déplacerait le seuil sans le supprimer) mais en changeant la GRANDEUR du
> garde — refuser une découpe dont les tronçons extérieurs totalisent moins d'un
> rayon de brosse de longueur d'arc, seuil exprimé dans l'unité de l'encre et
> non dans celle du flottant. C'est une tranche à part entière, avec son propre
> banc (« ce garde refuse-t-il jamais une coupe fine légitime ? »).

## Tranche 2bis — Le garde anti-redécoupe, en unité d'ENCRE

1. **LE NEUTRE.** Comme aux tranches 1 et 2, re-vérifié après ce diff : les trois
   empreintes n'ont pas bougé d'un bit, et le geste 3E non plus (mêmes traits,
   mêmes morceaux, mêmes pixels au repos).
2. **Découper reste possible, et facile.** Lasso à cheval d'un trait, déplacer :
   la coupe a lieu. Refais-le avec un trait FIN, puis avec une GROSSE brosse sur
   une courbe SERRÉE (le geste où le ruban revient sur lui-même). *Les trois cas
   passent au banc, avec leurs marges : ×19,1 pour un petit bout réel, ×44,9
   pour une coupe à ras du bord, et **×1,02** pour la grosse brosse sur courbe
   serrée — c'est la marge la plus fine de tout le banc, note-la.*
3. **Couper un cheveu.** Essaie de couper un tout petit bout, le plus petit que
   ta main sache viser, sur un trait ÉPAIS. À un moment, ça ne coupera plus :
   c'est voulu. En dessous d'un rayon de brosse, le disque posé au point de
   coupure recouvre déjà entièrement ce qui partirait — la coupe ne changerait
   pas un pixel. **Est-ce que cette limite tombe là où ta main l'attend ?** Si
   elle refuse une coupe que tu voulais vraiment, dis-le : le seuil est un
   rayon, il peut devenir une demi.

> **Divergence assumée — le refus est SILENCIEUX, et c'est sain.** La leçon n°64
> exige qu'un geste STRUCTUREL signale son succès. Ici c'est l'inverse : le
> garde n'annule pas une intention de l'utilisateur, il évite une écriture de
> document qui n'aurait **aucune traduction à l'écran**. Un toast dirait « je
> viens de ne pas faire quelque chose que tu n'aurais pas vu » — du bruit sur un
> non-événement. Et le trait n'est pas perdu pour autant : il rejoint la
> sélection ENTIER, ce que la teinte de la tranche 1 montre clairement. Ce qui
> remplace le message, c'est une fenêtre d'inspection, `__encre.decoupeGarde()`,
> qui rend les 16 dernières décisions avec leur marge — parce qu'un garde qu'on
> ne peut pas interroger est un garde dont on ignore le taux de fuite.

> **RÉSERVE FRANCHE — la fuite est RÉDUITE, pas fermée, et le reste n'est pas ce
> qu'on croyait.** Le garde d'arc fait exactement ce pour quoi il est écrit : au
> banc, la majorité des décisions de la passe 2 sont des refus à **arc = 0**
> (les lamelles sous-pixel), et le compte tombe de **20 → 9** puis **11 → 6**.
> Mais il ne va pas à 0, et l'autopsie dit pourquoi : les re-découpes qui
> restent ont des arcs extérieurs de **52 à 179 px de dessin**, contre un seuil
> de 2,5 — ce ne sont pas des lamelles. Deux faits mesurés cadrent le résidu :
> (a) les parents re-coupés sont bien des morceaux nés à la passe précédente
> (9 puis 5, identifiés par id) ; (b) la passe 2 est **bit-identique au pixel**
> avant et après (`529754f1` → `529754f1`, 85 259 px d'encre) — elle crée 9
> traits et ne change **pas un pixel**. C'est donc du CHURN de document pur.
> *Ce que ça change à l'analyse* : découper ne RETIRE jamais rien (le tronçon
> extérieur devient un morceau, les deux se touchent), donc « invisible » ne
> prouve rien sur la longueur d'arc, et la bonne question n'est pas « ce qui
> part est-il visible ? » mais « cette frontière SÉPARE-t-elle quelque chose que
> la découpe précédente n'avait pas déjà séparé ? ». C'est une question
> d'IDENTITÉ, pas de géométrie. Le garde d'arc reste utile — il tue une classe
> réelle et il est gratuit — mais la fermeture demandera de marquer les
> frontières déjà coupées, pas de mieux régler un seuil.

## Tranche 3 — Un CLIC prend le trait visé (+ Select Behind)

1. **LE NEUTRE.** Comme aux tranches précédentes, re-vérifié après ce diff : les
   trois empreintes n'ont pas bougé d'un bit (`?seed=1` fd9235d8 / f752cbb1 /
   7231 encre ; `?seed=8000` add7494 / 4283bb5f / 10589 ; `?seed=1&legacy=1`
   fd9235d8 / 3fe1a57a / 7230), et **le geste de la 3E non plus** (départ
   4 traits fffc5136 / 2143ffe5, lasso à cheval + déplacement → 6 traits
   a855940e / 69084177, pixels au repos 60cad563 puis c479ac76, ⌘Z ×2 → retour
   exact à fffc5136 / 2143ffe5).
2. **Le clic prend le trait visé.** Outil sélection (`s`), clique franchement
   sur un trait : il devient bleu (teinte de la T1) et sa boîte de transform
   apparaît. Vise un trait FIN sans être au pixel près, puis un GROS trait sur
   son bord : les deux doivent s'attraper. *Au banc : sur trois traits qui se
   croisent au même point, le clic prend celui du DESSUS (`order` le plus haut),
   teinte posée ; avant ce diff, le même clic ne sélectionnait rien du tout —
   c'est la contre-preuve, mesurée des deux côtés du stash.*
3. **⌘clic descend dans la pile (Select Behind).** Au même endroit, ⌘clique
   plusieurs fois : à chaque fois c'est le trait juste dessous qui se prend, et
   un toast dit où tu en es (« Trait 2/3 sous le curseur »). Au bout, ça
   reboucle sur le dessus. **Un clic simple ailleurs repart du dessus.** *Au
   banc : ids 3 → 2 → 1 → 3 → 2, avec les toasts 2/3, 3/3, 1/3, 2/3.*
   **Est-ce que la boucle te paraît naturelle, ou attendrais-tu qu'elle
   s'arrête en bas ?**
4. **Clic dans le vide.** La sélection se vide et un toast le dit (« Rien ici —
   sélection vidée »). C'est le geste Procreate de désélection.
5. **La boîte répond tout de suite.** Après un clic-sélection, tire une poignée
   d'échelle, tourne, déplace, ⌘Z. *Au banc : seule la géométrie du trait
   sélectionné change, les deux autres restent bit-identiques, et ⌘Z rend
   l'empreinte exacte d'avant.*
6. **CE QUI NE DOIT PAS AVOIR CHANGÉ : dessiner reste dessiner.** Reprends une
   brosse et trace PAR-DESSUS un trait existant : rien ne doit se sélectionner,
   le trait se pose normalement. Idem à la gomme au trait : elle efface, elle ne
   sélectionne pas. *Mesuré identique avant/après le diff — aucun hit-test n'a
   été ajouté sur leur chemin.*
7. **Un trait d'un AUTRE calque.** Clique un trait bien visible qui n'est pas
   sur le calque actif : rien n'est pris, mais le refus se NOMME et donne sa
   sortie (« sélectionnez son calque pour le prendre »). Rends son calque actif,
   re-clique : il se prend.
8. **Le seuil clic / tracé.** Un « clic » de la main n'est jamais immobile.
   *Mesuré : jusqu'à 4,4 px de chemin parcouru c'est un CLIC (le trait du dessus
   est pris) ; à 8,8 px c'est un tracé de lasso (qui, sur un si petit contour,
   ne prend rien). Le seuil est `DRAG_EPS_PX` = 6 px écran, le même que le
   déplacement, les poignées et la gomme au trait.* **Si des clics t'échappent
   encore (stylet qui tremble), c'est ce chiffre qu'on monte.**

> **Divergence assumée — un clic SIMPLE ne dit PAS qu'il y a une pile.** Le
> toast « n/N » n'apparaît qu'au ⌘clic, celui qui demande à descendre. Sur un
> dessin dense, presque tous les clics tomberaient sinon sur plusieurs traits et
> chaque clic parlerait — du bruit sur un geste dont le résultat n'a rien de
> surprenant (le dessus est pris, et la teinte montre lequel). Le raccourci
> reste découvrable par l'aide (touche `?`). *Ce qu'on en fait :* si Reda dit
> que la pile doit s'annoncer d'elle-même, une ligne de plus dans `selectAt`.

> **Divergence assumée — la visée utilise la demi-épaisseur NOMINALE de la
> brosse**, pas le rayon baké point par point. Le hit-test est `strokeHitAt`, le
> MÊME que la gomme au trait : distance à la polyligne enregistrée + tolérance
> de 8 px écran. L'écart avec le rayon réel ne joue que dans les fuseaux
> d'extrémité, et il joue du côté indulgent (on attrape un peu plus que l'encre
> visible). Le rayon exact par point coûterait un `bakeRadius` — reconstruction
> de profil et allocation — PAR CANDIDAT, au relâché de chaque geste.

> **À savoir pour la suite (T7) : ⌘ est pris.** Le Select Behind occupe ⌘clic.
> Les booléens de sélection (Add / Remove / Intersect, tranche 7) devront donc
> se répartir les modificateurs restants, ou ⌘ devra être arbitré entre les
> deux usages. C'est une décision à prendre en tranche 7, pas un défaut d'ici.

## Tranche 4 — Modes Rectangle et Ellipse (marquee)

1. **LE NEUTRE.** Re-vérifié après ce diff : les trois empreintes et le geste de
   la 3E sont inchangés, aux mêmes valeurs qu'au point 1 de la tranche 3.
2. **Les trois onglets.** Prends l'outil sélection : la barre du bas apparaît
   AVANT toute sélection, avec Lasso / Rectangle / Ellipse. Celui qui est actif
   est en bleu plein. Les actions (Copier, Retourner, Supprimer…) n'apparaissent
   qu'une fois quelque chose de sélectionné. *Mesuré au rendu : fond de l'onglet
   actif `rgb(47,110,224)`, au repos `rgb(42,42,46)`.*
3. **Le mode SURVIT au rechargement.** Choisis Ellipse, recharge la page :
   toujours Ellipse. *Cinq cas au banc, dont deux de défense : une valeur
   inconnue (un mode d'une version future) et un déchet retombent tous deux sur
   le Lasso, en le disant dans la console.*
4. **Rectangle, et ⇧ = carré parfait.** Tire un rectangle : le contour bleu suit
   la pointe. Recommence en tenant ⇧ : c'est un carré, quelle que soit la
   direction du glissement. *Mesuré à l'écran sur le MÊME glissement de
   350 × 200 px : sans ⇧ le liseré fait 351 × 201, avec ⇧ il fait 351 × 351.*
5. **Ellipse, et ⌥ = depuis le centre.** Tire une ellipse, puis presse ⌥ **en
   cours de glissement** : la forme s'étale de part et d'autre du point de
   départ. ⇧ et ⌥ se composent (cercle centré). *Mesuré : même glissement de
   (400,400) à (500,470) → sans ⌥ un liseré de 101 × 71 posé sur le coin, avec ⌥
   un liseré de 201 × 141 centré sur (400,400).*
6. **Un marquee sélectionne comme le lasso équivalent.** Encadre deux traits au
   Rectangle, note ce qui est pris ; refais le MÊME contour à la main au Lasso :
   même résultat. *Au banc, à la lettre : ids {1, 2} et une découpe en attente
   dans les deux cas. C'est la garantie que rien n'a été réécrit — un marquee
   n'est qu'un polygone de plus dans le chemin de sélection existant.*
7. **L'ellipse exclut bien les coins.** Un trait posé dans le coin d'un carré de
   sélection est pris par le Rectangle et PAS par l'Ellipse de même cadre.
8. **La découpe différée marche au marquee.** Encadre un trait À CHEVAL du bord
   du rectangle : rien ne bouge dans le document au relâché (l'aperçu montre la
   coupe) ; c'est le déplacement qui la rend réelle, et ⌘Z la défait. *Mesuré :
   1 découpe en attente, document intact (5 traits), puis 6 traits après le
   glissement, puis 5 après ⌘Z. Le garde d'arc de la 2bis est bien dans le
   chemin (marges ×24 à ×41).*
9. **Le clic reste un clic dans les trois modes.** En Rectangle comme en
   Ellipse, un simple clic prend le trait visé (tranche 3) — le marquee ne
   commence qu'au-delà du seuil de 6 px.
10. **Sur ton canvas chargé.** Fais quelques marquees sur une zone dense : ça
    doit rester aussi immédiat qu'un lasso. *Mesuré à `?seed=100000` : 0,021 ms
    par mouvement pour un marquee contre 0,012 pour un lasso (le polygone se
    refait à chaque mouvement au lieu de s'allonger), et au relâché 1,4 à 3,9 ms
    selon l'ordre de passage — le rectangle et le lasso équivalent y prennent
    EXACTEMENT la même chose, 37 traits et 32 découpes en attente. Un clic de
    sélection sur ce même document coûte 0,1 ms de médiane, 0,9 ms au pire.*

> **Divergence assumée — ⌥ ne peut pas être tenu AU POSÉ.** `⌥ + clic` est la
> PIPETTE depuis l'étape 4, et ce geste-là est validé de longue date : un posé
> avec ⌥ prélève une couleur et ne commence aucun marquee. « Depuis le centre »
> s'obtient donc en pressant ⌥ **après** avoir commencé à tirer — ce qui marche,
> se retire en cours de route, et se voit en direct. *Ce qu'on en fait :* si ça
> gêne la main de Reda, l'arbitrage est entre déplacer la pipette sur un autre
> modificateur et laisser le marquee sans ancre centrale au posé.

> **Défaut PRÉ-EXISTANT constaté au passage — Échap n'annule pas un tracé EN
> COURS.** Presser Échap pendant qu'on tire un lasso (ou un marquee) vide bien
> la sélection précédente, mais le geste continue et le relâché sélectionne
> quand même. *A/B au stash, sur le même geste : 1 trait sélectionné après le
> relâché AVANT comme APRÈS ce diff* — c'est donc le comportement du lasso
> depuis la 3E, pas une régression d'ici. Le marquee le rend seulement plus
> visible (son contour, lui, disparaît puis revient au mouvement suivant). Sa
> place est la **tranche 5**, qui doit de toute façon donner une sortie
> explicite à un chemin de sélection en cours.

> **Divergence assumée — une « ellipse » est un polygone.** Le moteur de
> sélection ne connaît qu'une frontière polygonale (c'est ce qui donne
> gratuitement la règle non nulle, la découpe différée et le garde d'arc). Le
> contour est donc échantillonné en 24 à 128 côtés, choisis pour que l'écart
> entre la corde et l'arc reste sous **0,5 px écran** — sous le pixel
> d'affichage, donc sous le rayon de la plus fine brosse. Le plafond de 128
> côtés tient cette borne jusqu'à un rayon de 1 660 px, plus que la diagonale de
> la fenêtre : il ne mord jamais dans un geste réel.

## Tranche 5 — Lever/reposer un lasso, et le mode Polygonal

1. **LE NEUTRE.** Re-vérifié après ce diff : les trois empreintes n'ont pas
   bougé (`?seed=1` fd9235d8 / f752cbb1 / 7231 ; `?seed=8000` add7494 /
   4283bb5f / 10589 ; `?seed=1&legacy=1` fd9235d8 / 3fe1a57a / 7230), et le
   geste de la 3E non plus (4 traits fffc5136 / 2143ffe5 → 6 traits a855940e /
   69084177 → pixels 60cad563 puis c479ac76 → ⌘Z ×2 retour exact).
2. **CE QUI NE DOIT PAS AVOIR CHANGÉ : le clic de la T3.** En mode Lasso, un tap
   sur un trait le prend, un tap dans le vide désélectionne en le disant. Rien
   de la tranche 5 ne s'y invite. *C'est la mesure qui a imposé le mode
   Polygonal explicite : dans une première version, le chemin ouvert « engagé »
   capturait les taps et le clic-sélection mourait après chaque clic dans le
   vide. Le banc de la T3 l'a vu.*
3. **Lever et reposer.** Trace un grand lasso, **lève la pointe en cours de
   route**, repose-la **sur le petit rond bleu plein** (le dernier nœud) et
   continue. Le tour se termine comme s'il n'avait jamais été interrompu.
   *Au banc : le contour tracé en DEUX fois sélectionne exactement les mêmes
   traits que le même contour tracé d'un seul geste.* **La tolérance du nœud
   (15 px) tombe-t-elle où ta main la cherche ?**
4. **Reposer AILLEURS repart de zéro.** Le chemin précédent est remplacé, il ne
   se prolonge pas par un saut. *Mesuré : un second tracé à l'autre bout ne
   sélectionne que ce qu'il entoure, jamais l'union des deux.*
5. **Le mode POLYGONAL.** Choisis-le dans la barre. Tape quatre coins : à partir
   du troisième la sélection apparaît, et le quadrilatère prend les mêmes traits
   qu'un lasso tracé sur le même contour. En Polygonal, **un tap pose toujours
   un sommet**, même sur de l'encre — c'est ce que le mode veut dire.
6. **Fermer.** Deux façons, toutes deux à essayer : taper le **premier nœud**
   (l'anneau se REMPLIT quand tu es assez près — l'anneau plein veut dire « ce
   tap ferme ») ou presser **⏎**. Un message confirme, avec le nombre de traits.
7. **Annuler.** **Échap** referme le chemin en attente ET annule un tracé en
   cours. *Ce second point ferme un défaut pré-existant : jusqu'ici Échap
   pendant qu'on tirait un lasso ne l'arrêtait pas, et le relâché sélectionnait
   quand même (mesuré en A/B : 1 trait sélectionné avant, 0 après).*
8. **Rien ne traîne, rien ne coûte.** Laisse un chemin ouvert et regarde le
   canvas au repos : les deux nœuds restent, et c'est tout. *Mesuré : sur
   60 frames caméra immobile, le chemin se redessine **zéro** fois ; dès que la
   caméra bouge, 2 tracés par frame (contre-preuve). Un chemin ouvert ne mute
   jamais le document : aucune découpe, aucun pas d'undo.*
9. **La découpe différée traverse tout ça.** Reprends un lasso qui passe à
   cheval d'un trait, puis déplace : la coupe a lieu à ce moment-là, et ⌘Z la
   défait. *Mesuré : 2 découpes en attente au relâché, document intact
   (5 traits), 8 traits après le déplacement, 5 après ⌘Z.*

> **Divergence assumée — le Polygonal est un ONGLET, pas un régime deviné.**
> Procreate range le polygonal dans son Freehand : chez lui un tap ne peut rien
> désigner d'autre, puisqu'il n'a pas de sélection d'objet. Nous en avons une
> depuis la T3, gatée, et les deux lectures d'un tap s'excluent. Le mécanisme,
> lui, reste UN SEUL : même chemin, même fermeture, même indicateur, même
> `appliquerChemin` — seul l'arbitrage du tap change, et il se lit dans la
> barre. *Ce qu'on en fait :* si Reda préfère un tap qui pose un sommet sans
> changer d'onglet, il faudra choisir lequel des deux gestes perd le tap.

> **Divergence assumée — en Polygonal, la boîte de transform ne répond pas.**
> Tant qu'un chemin est ouvert dans ce mode, toute la surface appartient au
> chemin (sans quoi un sommet posé sur la boîte serait avalé par le
> déplacement). On ferme (⏎) ou on revient au Lasso pour manipuler. C'est la
> séparation de Procreate, où sélectionner et transformer sont deux outils.

> **LA SEULE FENÊTRE OÙ UN CLIC QUI VIDAIT NE VIDE PLUS.** Depuis la T5, un
> chemin reste ouvert après chaque tracé, et le posé ne vide donc plus la
> sélection : c'est le RELÂCHÉ qui décide. Le résultat est le même qu'avant —
> différé d'un événement, ce qu'aucun œil ne peut voir — **sauf à un endroit** :
> un clic à moins de 15 px du **nœud de DÉPART** d'un chemin ouvert le FERME et
> **garde** la sélection, au lieu de la vider. Ce n'est pas un effet de bord,
> c'est la sémantique du tap de fermeture, et le toast l'annonce (« Sélection
> fermée — N traits »). Partout ailleurs, y compris à 16 px de ce nœud, le clic
> vide comme il l'a toujours fait. *À vérifier à la main :* clique juste à côté
> du rond de départ après un lasso — la sélection doit tomber ; clique DANS le
> rond (il se remplit quand tu y es) — elle doit rester.

> **Ce que la tranche NE fait pas : le chemin ouvert ne survit pas à une
> désélection.** Échap, un changement d'outil, un ⌘Z, une opération de calque le
> referment — il vit par la même porte que la sélection (`clearSelection`), ce
> qui est ce qui garantit qu'il n'y a pas d'état orphelin. Un chemin qu'on
> voudrait garder à travers un undo demanderait une seconde vie et une seconde
> sortie : ce n'est pas gratuit et ce n'est pas demandé.

## Tranche 6 — Automatic (seuil de couleur) et sélection par ATTRIBUT

1. **LE NEUTRE.** Re-vérifié après ce diff, et **bit-identique** aux trois
   empreintes de la T5 dans les trois modes (`?seed=1`, `?seed=8000`,
   `?seed=1&legacy=1`), geste de la 3E compris. Les bancs T3, T4, T5 et Échap
   ont été rejoués : **identiques au bit**, à UN champ près — le cas d'essai que
   la T4 appelait « mode inconnu (futur) » utilisait justement la valeur `auto`,
   qui est désormais un mode CONNU. Il ne retombe donc plus sur le lasso et
   n'avertit plus. Le vrai déchet (`{"x":1}`) retombe toujours sur le lasso en le
   NOMMANT, et l'absence de clef aussi.
2. **L'onglet.** Un cinquième onglet **Automatic** dans la barre du bas. Il
   s'allume comme les autres (mesuré au RENDU : `rgb(47,110,224)` actif contre
   `rgb(42,42,46)` au repos — leçon n°83, jamais par la présence de la classe).
3. **Le geste.** Pose la pointe **sur un trait** : il devient la référence, et
   tout ce qui lui ressemble se teinte aussitôt. **Garde la pointe posée et
   glisse à l'horizontale** : le seuil monte vers la droite, descend vers la
   gauche, et une bulle dit en direct « Seuil 40 % — 9 traits ». Relâche : la
   sélection reste. **Est-ce que 4 px par point de % te donne la finesse que tu
   veux ?** (course complète 0→100 % en 400 px, un tiers d'écran).
4. **Le seuil se souvient.** Il SURVIT au geste — c'est un réglage, pas un état
   de geste. On règle une fois, puis on désigne plusieurs références de suite.
5. **Poser dans le vide.** Rien ne se règle, et ça se dit : « Rien ici — pose la
   pointe sur un trait pour en faire la référence ». *Mesuré : 0 sélectionné,
   toast présent.*
6. **Les trois boutons d'ATTRIBUT** apparaissent avec une sélection vivante :
   **Même couleur**, **Même brosse**, **Même calque**. Ils prennent la sélection
   courante pour référence et rendent tout ce qui lui ressemble sur cet axe.
   *Mesuré sur un document préparé (3 couleurs × 2 brosses × 2 calques + une
   gomme) : depuis le trait 1, « même couleur » rend exactement `[1,2,7,8]`
   (les quatre noirs, à travers les deux brosses ET les deux calques), « même
   brosse » exactement `[1,3,5,7,9,11,13]` (les sept pinceaux), « même calque »
   exactement `[0..6, 13]` **plus la bande de gomme** — 9 traits, et le message
   le dit : « dont 1 bande de gomme ».*

> **Ce que « même brosse » veut dire, et pourquoi ça se mesure.** Le profil
> géométrique (taille, pression, streamline, embout, fuseaux) **et l'opacité** —
> l'infobulle le nomme. La signature est DÉRIVÉE de la structure de la brosse et
> non réénumérée (leçon n°79), avec une seule liste tenue à la main : les six
> champs qui n'appartiennent PAS à la brosse (`detail`, `radiusScale`,
> `minRadius`, `capStart`, `capEnd`, `bakedRadius` — réglés par le LOD, le
> verrou d'épaisseur et la découpe). *Les deux contre-preuves, mesurées :* deux
> traits de même brosse à taille poussée de 4 crans NE se rejoignent pas (le
> trait de taille 18 reste dehors) ; **deux MORCEAUX d'un même trait découpé SE
> rejoignent** — ce que seule l'exclusion de `capStart`/`bakedRadius` permet.

> **Divergence assumée — nous sélectionnons des TRAITS, pas des régions de
> pixels.** L'« Automatic » de Procreate part d'un point et se propage par
> CONTIGUÏTÉ dans le raster. Nous n'avons pas de raster : le seuil porte sur la
> **distance de couleur** au trait de référence, et la propagation n'existe pas
> — deux traits de même couleur aux deux bouts du canvas sont pris ensemble,
> deux traits de couleurs différentes qui se touchent ne le sont pas.
> *Ce qu'on en fait :* si Reda attend une contiguïté, il faudra un second
> critère (distance spatiale) et un second réglage — ce n'est pas gratuit.

> **Divergence assumée — la portée de l'Automatic et des attributs, ce sont les
> CALQUES VISIBLES**, pas le groupe de sélection du lasso (Primary + Secondary).
> « Même couleur » est une question posée au DOCUMENT — c'est le sens de
> « Select > Same » d'Illustrator. Conséquence à connaître : une sélection par
> couleur peut porter sur des calques qu'un lasso n'aurait pas pris.
> *Ce qu'on en fait :* si ça le surprend à l'usage, on la ramène au groupe de
> sélection, ce qui est une ligne.

> **Divergence assumée — les GOMMES ne suivent que « Même calque ».** C'est la
> leçon n°53 lue dans les deux sens : une bande de gomme appartient au CONTENU
> d'un calque (elle sculpte l'encre, il faut la transporter avec), mais elle n'a
> ni couleur ni brosse visibles — sa `color` est le résidu de la couleur
> courante au moment du tracé. Conséquence à connaître : **déplacer une
> sélection « même couleur » laisse les gommes en place.**

> **Divergence assumée — en Automatic, l'INTÉRIEUR de la boîte de transform ne
> déplace pas, il redésigne.** Une sélection par couleur couvre couramment tout
> l'écran, sa boîte avec : sans cette exception, choisir une nouvelle référence
> serait devenu impossible sans passer par Échap. Les poignées, elles, répondent
> toujours (échelle, rotation), et les flèches déplacent.

**La métrique, en chiffres.** Distance euclidienne RGB pondérée **2/4/3**, en %
de la distance maximale. Pas HSV : la teinte BOUCLE et n'a aucun sens à
saturation nulle, donc un seuil de 15 % n'y voudrait pas dire la même chose sur
du rouge vif et sur du gris. Pas les poids de luminance Rec. 709 déjà présents
dans le fichier : ils écrasent le bleu (0,0722), un balayage de bleu complet s'y
lirait **26,9 %** au lieu de 57,7 %, et « même couleur » avalerait le noir avec
un bleu dès 30 %. *Prouvé dans le code (`__encre.distCouleur()`) :* domaine
fermé au bit (noir↔blanc = **100,000**, `d(x,x) = 0`, aucun couple hors [0,100]
sur 3 000 tirages), la paire de pastilles la plus proche de la palette est à
**23,51 %** (donc le seuil fin de « Même couleur », **2 %**, ne peut en
confondre aucune), et le rangement par seaux est une ÉGALITÉ et non une
approximation — `ceil(d) ≤ seuil ⟺ d ≤ seuil` sur les 101 seuils entiers,
**0 échec sur 3 000 cas**. *Contre-preuve (`__encre.distCouleur(1)`, rangement
par `round`) :* **1 511 échecs sur 3 000**. UNE seule implémentation sert
l'Automatic et « Même couleur » (`distanceRgb`, grep-able).

**Ce que ça coûte, aux deux bouts du domaine.** Deux grandeurs distinctes, et
c'est la première qui manquait au dossier : le POSÉ balaie **tout le document**
(O(traits)), le RÉGLAGE ne paie que ce qui bascule.

- **LE POSÉ**, à `?seed=100000` sur un calque : **15,6 ms à la toute première
  passe**, puis **11,4 puis 8,4 ms** aux suivantes. *Hypothèses du chiffre,
  sans lesquelles il n'est pas reproductible (leçon n°78) :* il couvre le
  balayage complet de `strokes[]`, une distance de couleur par trait, le
  rangement en 101 seaux ET la teinte des 20 178 traits pris au seuil par
  défaut de 15 % ; l'écart entre la première passe et les suivantes est le
  **mémo `rgbDe`** qui se remplit (au plus 32 768 entrées, borne de la
  quantification 5 bits/canal de la vague 5). Point de comparaison mesuré sur
  le même document : la version naïve par **TRI comparatif** coûte **18 ms rien
  qu'à trier**, avant toute teinte — c'est ce que le rangement par seaux achète.
- **LE RÉGLAGE au glissement** : médiane **0 ms** sur 60 crans, **pire cran
  5,1 ms** (celui qui fait entrer 20 000 traits d'un coup), **19,5 ms cumulés**
  sur les 60. *Limite à connaître :* le pire cas théorique d'un cran est « tout
  le document bascule d'un coup », soit ~25 ms extrapolés — une frame perdue sur
  un cran d'un glissement délibéré, jamais un régime continu.
- **« Même couleur »** sur le même document : **10,5 ms** (un balayage, un
  bouton).

## Tranche 7 — Booléens de sélection (Ajouter / Retirer / Intersecter / Inverser)

1. **LE NEUTRE.** Les neuf bancs de la vague ont été rejoués après ce diff :
   **tous identiques au bit** à leur relevé de la T6 (neutre ×3, geste 3E, T3,
   T4, T5, Échap, T6).
2. **Les trois toggles** sont dans la barre, **avec les modes** et non avec les
   actions : on les arme AVANT le geste, comme on choisit son mode. Ils
   s'allument (mesuré au rendu : `rgb(47,110,224)` armé contre `rgb(42,42,46)`
   au repos), **se désarment tout seuls après le geste** (mesuré) et **Échap les
   désarme** en le disant (« Composition désarmée »).
3. **Ajouter.** Fais une sélection, arme **Ajouter**, fais-en une seconde :
   l'union. *Mesuré : `[1,2,3]` puis `[4,5]` → `[1,2,3,4,5]`.*
4. **Retirer.** Arme **Retirer** et vise quelque chose qui est DANS la
   sélection. *Mesuré : `[1,2,3]` moins un marquee sur le trait du milieu →
   `[1,3]`.*
5. **Intersecter.** *Mesuré : `[1,2,3]` ∩ une bande qui couvre 2 et 4 → `[2,3]`.*
6. **Inverser** (bouton d'ACTION, pas un mode — il n'a qu'un opérande). Portée =
   le **calque actif**. *Mesuré : un trait pris à moitié → les 6 autres traits du
   calque EN ENTIER, plus **le complémentaire** de la moitié prise.*
7. **⌘A / ⇧⌘A.** Tout sélectionner sur le calque ACTIF (choix Procreate), et
   désélectionner. *Mesuré : ⌘A sur le calque du bas rend ses 7 traits et pas le
   trait du calque du haut ; ⌘A sur le calque du haut rend son seul trait.*
   *Aucune collision : les huit gestionnaires de touches du projet ont été
   grepés, les sept autres sortent sur `metaKey`. Dans un champ de saisie
   (renommage de calque, hexadécimal), ⌘A reste « tout sélectionner le texte ».*

**LE CAS DUR, et c'est pour lui que la tranche existe.** *Retirer une région
d'un trait qui est DÉJÀ à cheval.* On ne compose pas des ensembles, on compose
des **CLIPS** : les tronçons sont ramenés à des **intervalles de longueur d'arc**
sur la polyligne bakée, et l'union / l'intersection / la différence s'y font
exactement. **Aucune bibliothèque** — le plan interdit de payer un portage
Clipper2, qui ne se justifierait que pour des RÉGIONS.

*Mesuré au banc, sur un trait réel de 578,76 px d'arc :* un premier marquee en
prend `[0 ; 51,83] %` ; **Retirer** son premier quart laisse `[25,92 ; 51,83] %`
en 3 tronçons ; **Suppr** matérialise et le document garde exactement les deux
morceaux attendus, la région retirée valant **150,0 px de dessin**. *Contre-preuve
chiffrée :* la composition d'ENSEMBLES naïve aurait retiré **0 px** — le trait
sort de la sélection entier, donc Suppr n'en enlève rien. Un seul ⌘Z rend le
document intact (7 traits avant, 7 après). *Et dans le code
(`__encre.composeClips()`), sur les mêmes deux moitiés qui se chevauchent
(0-60 % et 40-100 %) :* union = plein, intersection = `40-60`, différence =
`0-40`, et **plein moins un clip = `0-40`** — là où la version naïve répond
« rien du tout » deux fois sur trois. `__encre.decoupeEnAttente()` rend les
tronçons en % du tracé : c'est la seule grandeur qui SÉPARE « la moitié gauche »
de « son complémentaire » (un compte de sélection donne le même chiffre dans les
deux cas — leçon n°85).

> **Divergence assumée — ⇧ = Ajouter et ⌥ = Retirer se lisent au RELÂCHÉ.** ⌘
> est pris par Select Behind (T3) et **⌥ au POSÉ est la pipette** depuis
> l'étape 4 : la première branche du `pointerdown` termine le geste avant que
> l'outil de sélection ne le voie. On lit donc l'état des modificateurs au
> moment où la sélection s'APPLIQUE. *Contre-preuve mesurée, sur du vide pour
> que les deux cas rendent des choses différentes :* ⌥ tenu au posé → « Rien à
> prélever ici » et la sélection est INTACTE ; le même tap sans ⌥ → « Rien ici —
> sélection vidée » et la sélection tombe.

> **Divergence assumée — en Rectangle et Ellipse, ⇧ et ⌥ ne composent PAS.**
> Ils y sont déjà pris par la T4 (carré parfait, depuis le centre), mesurés au
> pixel et validés. Composer y aurait forcé un choix : perdre la forme, ou
> perdre le booléen. Les deux modes gardent leurs modificateurs, et les
> booléens y passent par leurs boutons. *Mesuré : un second marquee relâché
> avec ⇧ REMPLACE la sélection, il ne l'ajoute pas.*

> **Un booléen ARMÉ désarme la boîte de transform, et c'est nécessaire.**
> Retirer, c'est viser quelque chose qui est DANS la sélection — donc dans sa
> boîte, dont l'intérieur DÉPLACE. *Mesuré avant le correctif : un tap armé
> « Retirer » sur un trait sélectionné ne retirait rien du tout, en silence.*
> La condition se lit au POSÉ, ce qui n'est possible que parce que l'armement
> est un état VISIBLE — un modificateur ne pourrait pas arbitrer ce routage.
> *Contre-preuve mesurée :* le même tap sans rien d'armé laisse la sélection
> inchangée (la boîte l'a pris pour un déplacement).

> **Écart avec le cadrage, assumé et à trancher — « Intersecter » est un TOGGLE,
> pas une action immédiate.** Le cadrage le rangeait avec « Inverser ». Une
> intersection a besoin de DEUX opérandes : la sélection courante et celle du
> geste suivant. Un « intersecter » immédiat n'aurait rien à intersecter.
> « Inverser », lui, n'en a qu'un (la portée moins la sélection) et reste une
> action immédiate. *Ce qu'on en fait :* si Reda veut quatre boutons de même
> nature, il faut un second opérande explicite (« intersecter avec la dernière
> sélection »), ce qui demande un historique de sélection qui n'existe pas.

> **Divergence assumée — « Inverser » et ⌘A portent sur le CALQUE ACTIF.** Une
> sélection au lasso, elle, peut porter sur plusieurs calques (le groupe
> Primary + Secondary de la 3E). L'inverser la ramène donc au seul calque actif :
> ce qui est en dehors de la portée sort de la sélection, parce que l'opération
> n'a rien à en dire.

> **Au plafond d'aperçus, un booléen laisse le trait DEHORS — l'inverse du
> lasso.** Le lasso, lui, prend entier au-delà de 64 traits à cheval. La raison
> est dans l'opération : une composition peut RETIRER, et « pris entier » y
> serait exactement le contraire de ce qu'on vient de demander (on supprimerait
> ce qu'on venait d'exclure). Sous-sélectionner est le sens SÛR de l'échec, et
> il est annoncé avec son compte.

**Ce que ça coûte.** À `?seed=100000` sur un calque : **⌘A = 25 à 31 ms**
(il teinte 100 000 traits), **⇧⌘A = 9,7 ms**, une composition « Retirer » entre
deux marquees qui se chevauchent = **15,1 ms** au relâché (38 traits à cheval
bakés), et **Inverser = 86,4 ms** — le plus cher. Le coût est LINÉAIRE en
nombre de traits : les mêmes gestes à `?seed=8000` donnent **1,7-2,8 ms**,
**7,2 ms** et **3,8 ms**, tous sous le budget de 8,33 ms. Ce sont des actions
DÉLIBÉRÉES (touche, bouton) et non un régime continu, mais **le chiffre de
86 ms est posé ici pour arbitrage** plutôt que caché.

> **L'hypothèse du 86 ms, sans laquelle il n'est pas reproductible** (relevée
> par la garde). Il se décompose en deux parts qui n'obéissent PAS à la même
> loi. La part INVARIANTE est la table de composition : un tableau de 100 000
> références, une `Map` de 100 000 entrées, un `Set` d'union et autant d'appels
> au chemin rapide de `composerEtats` — elle ne dépend que du nombre de traits
> du calque, et c'est elle qui pèse ~60 des 86 ms. La part VARIABLE est la
> teinte : `repaintStroke` n'écrit que si le trait est **cuit dans un chunk ou
> monté sur un mesh** au moment de la mesure (`recolor` sort sur un
> `byStroke.get` vide sinon), donc elle dépend de la pose caméra, du LOD et de
> la couverture des tuiles à cet instant — pas du document. Rejouer la mesure
> avec une autre caméra donnera un autre chiffre, et ce ne sera pas une
> régression. La conséquence pratique : si l'optimisation est demandée, c'est la
> part invariante (la table) qu'il faut viser, pas la teinte.

## Tranche 8 — Feather, Visibilité de la sélection, Color Fill

1. **LE NEUTRE.** Les dix bancs de la vague rejoués après ce diff : **tous
   identiques au bit**. Celui du geste 3E compte double ici — il capture les
   PIXELS après un lasso, donc il prouve que la frontière rend exactement comme
   avant tant que le Feather vaut 0 et les fourmis sont éteintes (court-circuit,
   leçon n°76).
2. **Où ça se règle.** Un bouton **⚙** au bout de la rangée des modes ouvre
   « Signalétique de la sélection ». Quatre réglages, aucun n'est un réglage de
   BROSSE : ils disent comment une sélection *se montre*, jamais ce qu'elle
   contient. Échap referme le popover comme les trois autres. *Mesuré :
   `none` → `block` → `none`.*
3. **Remplissage** (Color Fill de Procreate). Allumé (défaut) : la sélection se
   voit par sa teinte, celle de la T1. Éteint : les traits gardent leur couleur
   et seule la frontière dit ce qui est pris — utile exactement là où la teinte
   gêne, c'est-à-dire pour **juger une couleur pendant qu'elle est
   sélectionnée**. *Mesuré au pixel : bleu moyen de la zone 151,4 → 60,4 en
   éteignant, et rallumer rend l'empreinte EXACTE d'avant (`32996d77`).*
4. **Visibilité.** Le curseur de translucidité de Procreate, redirigé sur ce que
   nous avons (voir la divergence ci-dessous). Il remplace les deux valeurs
   `discret`/`franc` de la T1, qui en deviennent les deux crans nommés.
   *Mesuré, bleu moyen de la zone : 20 % → 88,4 ; 40 % → 116,5 ; 65 % → 151,4 ;
   80 % → 172,6. Strictement monotone, et borné aux deux bouts (10 % demandé
   rend 20 %, 95 % rend 80 %, chaque fois avec l'empreinte de sa borne).*
   **Est-ce que 65 % est le bon défaut sous tes yeux ?**
5. **Feather.** Il adoucit le BORD AFFICHÉ de la frontière — un halo dégradé de
   0 à 24 px. *Mesuré : l'encre de la zone passe de 20 613 px à 61 656 px entre
   0 et 24 px de halo (il se voit), et le retour à 0 rend l'empreinte EXACTE
   (`32996d77`).* **Est-ce que le halo t'aide à voir la frontière, ou est-ce
   qu'il salit le dessin ?**

> **LA divergence de la tranche, chiffrée AVANT d'écrire une ligne — le Feather
> ne touche PAS l'appartenance.** En vectoriel il n'existe aucun masque raster à
> flouter : un trait est pris ou il ne l'est pas, et aucun réglage ne rend cette
> appartenance graduelle. Procreate adoucit le bord d'une RÉGION ; nous n'avons
> pas de région, nous avons une frontière. *Mesuré : à 0 px comme à 24 px de
> Feather, la sélection contient exactement les mêmes traits — `[1,2,3,4]` des
> deux côtés.* Un Feather de 30 px ne fait donc entrer personne et ne fait
> sortir personne. *Ce qu'on en fait :* si Reda attend qu'un bord adouci
> sélectionne « un peu » les traits du bord, il faut une appartenance
> PONDÉRÉE — c'est-à-dire une opacité par trait au moment du déplacement et de
> la copie, un chantier qui touche `splitStroke` et l'historique, pas un
> réglage.

> **Divergence assumée — pas de VOILE sur le non-sélectionné, et les deux
> façons de le faire sont chiffrées.** Procreate assombrit la zone hors
> sélection ; c'est le sens propre de « Selection Mask Visibility ». Les deux
> implémentations possibles ont été écartées **sur mesure**, pas par principe :
> **(a) voiler en teintant les traits non sélectionnés** coûte, à chaque POSÉ de
> sélection, une repeinte de tout le reste du document — l'opération existe
> déjà et elle est mesurée : ⌘A teinte 100 000 traits en **25 à 31 ms**, et la
> désélection en **9,7 ms**. Ce serait ce prix-là à chaque geste, dans les deux
> sens ; **(b) percer un trou à la forme de la sélection** dans un rectangle
> plein-écran exige de TRIANGULER le polygone du lasso (`Graphics.cut()` de
> Pixi), et un lasso à main levée s'auto-intersecte très souvent — c'est
> exactement le cas qui a produit les « triangles fantômes et le pavé noir » de
> la **leçon n°1**, celle qui interdit earcut sur un contour à main levée. Le
> curseur porte donc sur la TEINTE de ce qui EST sélectionné : même besoin
> (faire ressortir la sélection), grandeur inverse, coût nul.

> **Divergence assumée — éteindre le Remplissage peut rendre une sélection
> invisible, et ça se dit.** Un clic, un Automatic ou une sélection par attribut
> ne produisent AUCUNE frontière : sans teinte, il ne reste rien à l'écran.
> Le basculement l'annonce, et seulement quand c'est vrai à cet instant.
> *Mesuré : sur une sélection au clic, « Remplissage éteint : cette sélection
> n'a pas de frontière, elle ne se voit plus » ; sur un marquee, aucun message.*

**Ce que ça coûte.** Le halo est trois passes concentriques sur le contour PLEIN
(jamais sur les tirets, qui coûtent `longueur / 10` points là où le contour en
coûte `n`). *Mesuré sur une frontière de **600 sommets**, en régime PAN — celui
où le mémo ne peut rien : **0,2 ms par reconstruction à 0 px de Feather, 0,2 ms
à 24 px**.* Le réglage entre dans la clef du mémo de la frontière, donc bouger
le curseur la reconstruit une fois et pas une de plus.

**Le seul régime CONTINU de la tranche : le curseur de Visibilité sur une
sélection dense.** Les autres réglages sont des actions discrètes ; celui-là se
glisse, et chaque cran repeint TOUTE la sélection. Le pire cas réel est donc
⌘A sur `?seed=100000` — 100 000 traits sélectionnés d'un coup. *Mesuré, dix
crans de 5 % de 20 % à 70 % :* **9,2 ms de médiane par cran, 11,9 ms au pire,
92,5 ms pour le balayage complet**. C'est **une frame perdue par cran** sur ce
cas-là. *Les deux contre-preuves qui bornent le chiffre :* le MÊME balayage
**sans sélection** coûte **0,1 ms au total** (le coût vient bien de la repeinte
et pas du document), et sur une sélection de taille réaliste — un marquee de
**27 traits** — le balayage entier coûte **0,2 ms**, soit 0,02 ms par cran,
**460 fois moins**.

> **Hypothèse du chiffre, sans laquelle il n'est pas reproductible.** Le coût
> est borné par les traits **CUITS**, pas par le document : `repaintStroke`
> appelle `field.recolor`, qui sort immédiatement sur un `byStroke.get` vide —
> un trait qui n'est dans aucun chunk ne coûte qu'une lecture de `Map`. La pose
> caméra, le LOD et la couverture des tuiles décident donc du résultat
> (relevé ici à la vue d'ouverture de `?seed=100000`, `farMode` faux, zéro mesh
> individuel). Rejouer avec une autre caméra donnera un autre nombre, et ce ne
> sera pas une régression — même mise en garde que pour les 86 ms d'Inverser.

**Verdict : TENABLE, à revoir si Reda le sent.** Le régime dégradé demande de
tout sélectionner sur un document de 100 000 traits PUIS d'aller glisser un
curseur dans un popover — et il n'est jamais en concurrence avec le tracé (une
sélection vivante implique l'outil de sélection). *Ce qu'on ferait si ça se
sent :* n'appliquer la repeinte qu'au relâché du curseur (`change` au lieu
d'`input`), ce qui coûte l'aperçu en direct — c'est-à-dire précisément ce qui
permet de choisir la valeur. L'autre piste, plus chère à écrire, est de ne
repeindre que les traits VISIBLES et de laisser la recuisson faire le reste.

**La persistance, aux sept cas.** Les quatre réglages font l'aller-retour disque
et **chaque champ est validé SEUL** : un champ invalide est NOMMÉ et retombe sur
sa valeur d'usine **sans emporter les autres** (leçon n°80). *Mesuré :
aller-retour complet ✓ ; champ inconnu d'une version future ignoré, les quatre
autres intacts ✓ ; `feather: 999` → 0 + avertissement nommé, `mix` et `fill`
PRÉSERVÉS ✓ ; `mix: "beaucoup"` → 0,65 + avertissement, `feather: 4` préservé ✓ ;
`ants: 1` (un nombre, pas un booléen) → faux + avertissement ✓ ; déchet non-JSON
→ tout en usine + avertissement ✓ ; clef absente → usine, silence ✓.* Et dans
les sept cas, les CONTRÔLES affichent ce que le modèle a retenu — vérifié au
rendu (`checked`, `value` et le libellé), jamais sur la présence d'un attribut.

## Tranche 9 — Hachures animées et signalétique complète

1. **LE NEUTRE.** Fourmis éteintes = phase constante à 0 = clef de mémo
   inchangée = **rendu bit-identique** à celui d'avant la tranche (les dix bancs
   le prouvent). Ce n'est pas « une animation réglée à zéro », c'est un
   court-circuit (leçon n°76).
2. **Les fourmis.** Popover ⚙ → *Hachures animées*. Les tirets de la frontière
   se mettent à courir le long du contour, à 12 px/s (un cycle de motif toutes
   les 0,83 s). **Livrées ÉTEINTES par défaut — c'est un arbitrage, pas un
   oubli** (n° 11 ci-dessous) : le projet a pour dogme « rien par frame », et
   c'est à toi de dire si le mouvement vaut son coût.
3. **Avant / après validation.** Tant qu'un chemin est OUVERT (polygonal en
   cours, lasso repris), la frontière s'affiche en style **provisoire** : motif
   plus serré (3 px de tiret au lieu de 6), trait plus fin (1 px au lieu de 1,5)
   et plus léger (65 % d'opacité). Dès qu'on ferme (⏎ ou tap sur le premier
   nœud), elle passe au style validé. *Mesuré : les deux empreintes de la zone
   DIFFÈRENT, et les traits sélectionnés sont les MÊMES des deux côtés
   (`[1,2,3,4]`) — c'est le style qui change, pas la sélection.*
4. **Lisibilité au zoom.** La frontière est tracée en px ÉCRAN (ses sommets sont
   projetés un à un, `lassoGfx` ne subit aucun transform de caméra) : son
   épaisseur et la longueur de ses tirets ne changent pas avec le zoom. Vérifié
   dans le code, pas seulement à l'œil.

> **Pourquoi une animation est acceptable ici, alors que « rien par frame » est
> le dogme.** Trois raisons, dans cet ordre. **(1) Elle ne peut jamais
> concurrencer le chemin pointeur→pixel** : une sélection vivante IMPLIQUE
> l'outil de sélection (`tools.install` appelle `clearSelection` dès qu'on en
> sort), donc aucun trait n'est en cours de tracé pendant que les fourmis
> marchent — le budget de 8,33 ms n'est pas partagé. **(2) La phase est
> quantifiée au demi-pixel et entre dans la clef du mémo**, donc elle ne le fait
> pas thrasher. **(3) Elle s'éteint vraiment.**

**Ce que ça coûte, et la contre-preuve.** *Mesuré, sélection vivante et caméra
IMMOBILE, sur 60 frames :* fourmis **éteintes = 0 reconstruction** de la
géométrie (le mémo tient entièrement) ; fourmis **allumées = 27 reconstructions
en 1 069 ms**, soit 25/s — exactement la quantification annoncée (24/s), donc
une reconstruction toutes les ~2,5 frames à 60 Hz et pas une par frame. Coût par
reconstruction : **0,1 ms** (frontière de 4 sommets), **0,2 ms** sur une
frontière de 600 sommets, soit **~0,08 ms par frame amortis** au pire.
*Et la preuve que ça BOUGE, en deux grandeurs :* l'empreinte de la zone diffère
entre éteint et allumé, pendant que la quantité d'encre reste la même à 6 px
près (20 613 contre 20 607) — les tirets se DÉPLACENT, ils ne s'ajoutent pas.
*Sans la première mesure (0 reconstruction à l'arrêt), la seconde ne prouverait
rien : c'est le temps 1 de la leçon n°75.*

## Tranche 10 — Les CISEAUX : un clic = une coupure

1. **Prendre l'outil.** Barre haute, l'icône ✂ à droite de la flèche de
   déplacement. **Il n'a volontairement pas de lettre** : Illustrator met les
   ciseaux sur `C`, qui ouvre chez nous les couleurs, et `X` permute déjà
   primaire et secondaire. C'est l'arbitrage n° 15 ci-dessous.
2. **Couper.** Un clic sur un trait le coupe EN DEUX à l'endroit visé — au point
   le plus proche de sa ligne centrale, pas au sommet enregistré le plus proche
   (sur un tracé rapide, la lame tomberait parfois à dix pixels de la visée).
3. **Le succès se VOIT** (leçon n°64 : une coupe réussie est invisible par
   construction). Les deux morceaux entrent dans la sélection : la teinte de la
   T1 montre ce qui vient d'être produit, la boîte de transform apparaît dessus,
   et un toast dit « Trait coupé en 2 morceaux ». Le signal est PERSISTANT, pas
   un éclair de 600 ms qu'on peut manquer.
4. **Le refus PARLE.** Couper à moins d'un rayon de brosse d'un bout → « Trop
   près du bout pour couper », et **rien n'est muté**. C'est le garde d'arc de la
   2bis, dans la même grandeur (l'encre) et avec le même seuil (le disque posé
   au point de coupure recouvre déjà un rayon vers l'extérieur). Ici le refus
   parle, contrairement au garde silencieux du lasso — parce qu'un clic de
   ciseaux a demandé quelque chose de PRÉCIS, là où un lasso qui rabote une
   lamelle n'a rien demandé.
5. **Rater ne détruit rien.** Un clic dans le vide → « Rien à couper ici — visez
   un trait », et la sélection précédente SURVIT (mesuré : 2 traits avant,
   2 après). C'est la seule divergence avec le clic de la T3, qui lui DÉSIGNE :
   sous les ciseaux, la sélection est un résultat, pas une intention.
6. **Recouper un morceau.** Le bout déjà coupé le RESTE (`capStart`/`capEnd`
   suivis un par un) — mesuré : après deux coupes, les embouts lus sur les
   quatre morceaux valent `[vrai,faux] [faux,faux] [faux,vrai]`. *Le chemin du
   LASSO, lui, remet `capStart` à vrai sur son premier tronçon sans regarder le
   parent : défaut PRÉ-EXISTANT relevé, mesuré (`[vrai,faux]` sur un morceau
   déjà coupé) et laissé hors de ce diff.*
7. **⌘Z / ⇧⌘Z.** Un pas d'undo par coupure ; le trait d'origine revient entier
   (41 points), le redo rend les deux morceaux (23 + 15).

**Ce que ça change au pixel, et d'où vient le résidu.** Empreinte de la zone
avant/après la coupe, sélection ÉTEINTE (sinon on mesurerait le signal de succès
et pas la géométrie) :

| brosse | ciseaux | `__encre.split` (primitive PRÉ-EXISTANTE) |
|---|---|---|
| **stylo (opaque)** | **14 px** sur 55 200 | **14 px** — identique |
| **surligneur (translucide)** | 147 px | 462 px |

Les deux chiffres sont donc HÉRITÉS, pas introduits : sur l'opaque le résidu est
rigoureusement celui de la primitive (leçon n°69, cas extrême — trait plus épais
que le rayon de courbure de son propre arc), et sur le translucide la couture est
celle de la leçon n°62, **3,1× plus petite** par les ciseaux que par la primitive.
Identique après un aller-retour de zoom (leçon n°66). En `?legacy=1` et sur
`?seed=8000` : mêmes 14 px, ordre partagé, zéro erreur console.

**L'ordre est PARTAGÉ** (leçon n°61) : parent `order = 1` → morceaux `1` et `1`,
dans les trois modes. C'est ce partage qui empêche les deux moitiés de se
blender deux fois à leur jonction.

**Contre-preuve (leçon n°75, temps 1) :** le même banc, diff remisé, rend
`{ ok: false, raison: 'bouton absent : btn-ciseaux' }` et s'arrête — l'outil
n'existe pas, donc la sonde voit bien le défaut avant de voir la correction.

> **Ce que le déménagement de `ToolKind` a réellement fermé** (relevé par la
> garde). Descendre le vocabulaire d'outils dans `types.ts` n'est PAS un
> renommage : c'est un **renommage + un élargissement qui ferme un trou LATENT**.
> Cinq sites écrivaient `kind === 'lasso' ? null : kind` pour dire « cet outil
> n'a pas de brosse ». Sans le prédicat partagé, sélectionner les Ciseaux aurait
> posé **`cleActive = 'scissors'` — une clé de brosse qui n'existe pas** — dans
> `pressure.ts`, `dynamics.ts` et `stabilize.ts` : courbe de pression, dynamique
> de vitesse et stabilisation seraient allées lire une table absente. Le
> compilateur l'a dit tout de suite (trois erreurs, une par module), et c'est
> exactement ce que la garde au TYPE doit produire — mais le trou était bien là,
> et il aurait mordu le premier outil ajouté sans lui.

## Tranche 11 — RECOLLER deux morceaux (⌘J)

1. **Le geste.** Sélectionner deux morceaux d'une même coupure (le plus simple :
   couper aux ciseaux, ils sont déjà sélectionnés tous les deux) puis **⌘J**, ou
   le bouton **Recoller** de la barre de sélection.
2. **L'indicateur DIT quand ça marche.** Le bouton « Recoller » n'apparaît que
   si la sélection est joignable — mesuré au RENDU (`getComputedStyle`, pas la
   présence d'une classe, leçon n°83) : invisible sans sélection, **visible**
   après une coupure, invisible de nouveau une fois recollé.
3. **L'aller-retour, en trois grandeurs distinctes** — parce qu'elles peuvent
   mentir séparément, et qu'il faut dire lesquelles sont exactes :
   - **l'ORDRE : exact.** Parent `1` → morceaux `1` et `1` → recollé `1`. Le
     trait recollé retrouve la place exacte du parent dans la pile, donc une
     gomme plus récente continue de le mordre ;
   - **les POINTS : à 7,63 × 10⁻⁶ px de dessin près**, et zéro sur le rayon.
     Ce n'est PAS bit-exact, et c'est structurel : `splitStroke` range chaque
     morceau relativement à son propre premier point en f32, et
     `(p − p₀) + p₀` n'est pas l'identité en flottant. L'écart mesuré est
     **13 000 fois sous la tolérance d'adjacence** (0,1 px) ;
   - **les PIXELS : 5 sur 55 200** pour un aller-retour complet (couper +
     recoller) au stylo. Sur surligneur : 433, la couture translucide de la
     leçon n°62 encore.
4. **⌘Z est bit-exact, lui.** Annuler le recollage rend les deux morceaux avec
   un écart maximal de **0** sur tous leurs points : rien n'est détruit, l'op
   `join` re-swappe (`deleted` bascule), jamais d'opération inverse rejouée —
   la doctrine de la 3E.
5. **Les embouts se recomposent.** Recoller les deux moitiés d'un trait entier
   rend un trait à deux VRAIES extrémités (`[vrai, vrai]` mesuré) ; recoller
   deux morceaux d'un tracé coupé en trois garde les bouts coupés.
6. **Le refus est ANNONCÉ.** Deux traits étrangers → « Géométries incompatibles
   — seuls deux morceaux d'une même coupure se recollent », et **rien n'est
   muté** (4 traits avant, 4 après). Le bouton n'était de toute façon pas là.

**Ce qui est délibérément HORS de la tranche.** Recoller deux traits étrangers
n'est pas « la même chose en plus large » : leurs rayons bakés ne se raccordent
pas (saut de largeur à la jonction), leurs brosses peuvent différer sur tous
les canaux, et il faudrait inventer une géométrie de raccord que personne n'a
dessinée. Le cas facile est livré seul, et l'écart est écrit.

## Tranche 12 — `Compress ZIndexes` (recompaction des ordres)

C'est le mur n° 7, payé : *les `order` ne se recompactent jamais tout seuls.*
Rien ne se voit à l'écran — c'est une routine de maintenance, et le test consiste
à vérifier qu'elle ne CHANGE rien de visible tout en rendant de la réserve.

1. **Le trou se fabrique tout seul, et il se mesure.** Dessiner 200 traits, en
   effacer 100, recharger : la purge libère les créneaux des effacés (leur ordre
   disparaît avec eux) alors que les ids, eux, sont compactés (leçon n°36). Les
   ordres restants sont **[0, 2, 4, … 198] pour un compteur à 199** — 99 créneaux
   perdus pour 100 traits vivants. C'est la dette, mesurée sur le vrai chemin.
2. **La recompaction, au CHARGEMENT.** Recharger avec **`?compact=1`** :
   `[0, 1, 2, … 99]`, compteur à 100, **99 unités rendues en 0,10 ms**. La console
   le dit, chiffres et durée à l'appui.
3. **Elle SURVIT.** Recharger une troisième fois, SANS le paramètre : les ordres
   sont toujours compacts. C'est la seule preuve que le disque a été réécrit
   (schéma v:3) — sans elle, la compaction serait à refaire à chaque ouverture
   et le plancher annoncé serait un mensonge.
4. **L'empilement ne bouge pas d'un cran.** La preuve ne peut pas porter sur les
   `order` (ils changent tous, c'est le but) : elle porte sur
   `__encre.ordreEmpreinte()`, les ids rangés comme la cuisson à plat du champ
   lointain les range. **Strictement identique** avant et après, aux deux
   échelles (100 traits, puis 100 001 positions à `?seed=100000`).
5. **L'écran est identique AU BIT** après une reconstruction complète du champ :
   **0 pixel différent sur 350 000** à `?seed=100000`, `orderFallbacks` à 0.
6. **En session, ça ne se déclenche jamais tout seul**, et la sonde REFUSE sous
   une sélection vivante ou un geste : « geste ou sélection en cours —
   recompacter reconstruirait le champ sous eux » (mesuré avec une sélection de
   1 trait, donc le garde MORD, il n'est pas décoratif).

**Le seuil, et ce qu'il coûte.** Déclenchement automatique au chargement à
**50 % du plancher de profondeur** (600 000 unités sur 1,2 M) — la moitié, et pas
90 %, parce qu'entre deux chargements il peut se passer une session entière de
dessin. Ce que le chargement paie À CHAQUE FOIS, c'est la DÉCISION (« y a-t-il
quelque chose à gagner ? ») : **13,3 ms sur 100 002 traits**, une fois, hors
chemin chaud. La réécriture proprement dite ne se mesure qu'après une purge —
0,10 ms sur le document de 100 traits du banc de chargement.

> **Domaine de la mesure, à ne pas généraliser.** Sur un document semé les ordres
> valent `0..n−1` et **une découpe n'en libère aucun** — les morceaux PARTAGENT
> le créneau du parent (leçon n°61) et le parent reste dans `strokes[]`. Aucun
> geste de session ne rend donc les ordres épars : seule la purge d'un
> rechargement le fait. C'est exactement pour ça que le chargement est le bon
> moment, et c'est aussi pourquoi le chiffre à 100 000 est celui de la décision
> et non celui de la réécriture (fabriquer l'état à la main aurait violé
> l'invariant `nextOrder > max(order)`, donc mesuré un cas que le produit ne
> peut pas produire).

## Tranche 13 — ARRANGE : Premier plan / Avancer / Reculer / Arrière-plan

1. **Le geste.** Sélectionner, puis les quatre boutons de la barre (⤒ ↑ ↓ ⤓) ou
   **⌘] / ⌘[** (un rang) et **⇧⌘] / ⇧⌘[** (les extrêmes), la convention
   d'Illustrator. Portée : le **calque actif** — ce qui est sélectionné ailleurs
   reste en place, et le dit.
2. **Ce n'est pas une collision de raccourci, c'est une case vide.** Sous une
   sélection vivante, ⌘] et ⌘[ ne faisaient RIEN — pas même un toast : une
   sélection implique un outil de sélection, et sous cet outil les paliers de
   taille et d'opacité rendent `null`. Sans sélection, les quatre combinaisons
   de paliers sont inchangées au bit.
3. **Le cas qui n'avait pas de définition évidente**, et qui est le seul à
   mériter d'être joué : « Avancer » sur un ensemble **NON CONTIGU**. Pile de 5,
   prendre le 2ᵉ et le 4ᵉ → *mesuré* `[0,1,2,3,4,5]` devient **`[0,2,1,4,3,5]`**.
   Chacun est monté d'UN rang, leur ordre relatif est préservé, et les deux
   traits pris **ne se doublent pas entre eux** (sinon on aurait `[0,2,4,1,3,5]`).
4. **Les morceaux d'une découpe bougent ENSEMBLE.** Ils partagent leur `order`
   (leçon n°61) et les séparer doublerait le blend à leur jonction : ils forment
   une UNITÉ, et l'unité entière monte dès qu'un seul de ses membres est pris.
   *Mesuré : `…,4,4` devient `…,5,5` — toujours partagé après la montée.*
5. **⌘Z.** *Mesuré : la pile revient à `[0,1,2,3,4,5]` et l'écran à **0 pixel de
   différence** sur 25 600.*

**La réserve d'`order` n'est PAS entamée** — c'est la décision de conception de
la tranche. Arrange REDISTRIBUE les valeurs déjà occupées au lieu d'en créer :
« Avancer » cent fois ne consomme aucun créneau, le mur n°7 n'est pas rouvert,
et `compressOrders` n'a pas à être appelée ici — ce qui tombe bien, puisqu'elle
refuse sous une sélection vivante, l'état même dans lequel Arrange travaille.

> **Pourquoi la preuve au pixel n'est pas celle d'« Avancer ».** Au croisement
> des cinq traits, le pixel montre le trait du DESSUS ; or « Avancer » sur le 2ᵉ
> et le 4ᵉ ne touche pas au sommet. La première mesure rendait donc **0 px des
> deux côtés** en ayant pourtant correctement réordonné : une sonde aveugle par
> construction (leçon n°73). La preuve se prend sur « Premier plan » appliqué au
> trait du FOND : **1 182 px changés sur 25 600**, et le croisement passe à
> `rgba(28,28,30)` — la couleur exacte du trait remonté.

## Tranche 14 — GROUPER DES TRAITS (⌘G / ⇧⌘G)

À ne pas confondre avec les groupes de CALQUES de la 3D, qui portent le même mot
pour une autre chose. Un groupe de traits fait UNE chose : **viser un membre les
prend tous**.

1. **Grouper.** Sélectionner au moins deux traits, ⌘G ou le bouton *Grouper*.
2. **L'indicateur, c'est le bouton *Dégrouper*** — un groupe n'a aucun signe
   propre à l'écran, donc c'est lui qui dit qu'il y en a un. *Mesuré au RENDU
   (leçon n°83) : invisible avant, **visible** après ⌘G, invisible après ⇧⌘G.*
3. **Cliquer UN membre prend le groupe.** *Mesuré : 2 sélectionnés d'un seul
   clic, avec le toast « Groupe — 2 traits pris (⇧⌘G pour dégrouper) ».* Prendre
   plus que ce qu'on a visé se DIT, sinon c'est une surprise sans indicateur.
4. **Un trait groupé pris à cheval est ramené ENTIER** : sa découpe en attente
   est abandonnée. Divergence à connaître — **sur un trait groupé, le lasso ne
   découpe pas**. C'est la conséquence directe de ce qu'un groupe veut dire.
5. **Couper et recoller respectent le groupe** : les morceaux d'une coupure en
   héritent, le trait recollé le garde.
6. **⌘Z** restaure l'appartenance (mesuré, dans les deux sens).
7. **Le disque.** *Mesuré en aller-retour réel : `[0,0,null,null]` avant,
   `[0,0,null,null]` après rechargement, zéro avertissement.* Et la
   rétrocompatibilité est **jouée, pas racontée** : un document écrit par le
   build PRÉCÉDENT (aucune clef `groupId`) se recharge avec ses 4 traits, sans
   groupe et sans un mot.

**Trois choses écartées, et pourquoi.** L'**imbrication** : un seul niveau —
regrouper une sélection qui contient déjà un groupe remplace son appartenance
(et le dit). Un arbre exigerait de MONTRER où l'on est et comment remonter,
c'est-à-dire un état de navigation avec son indicateur et sa sortie, pour une
demande qui n'existe pas. L'**isolation d'objet** (double-clic pour entrer) :
elle n'a de sens qu'avec l'imbrication et ajoute un mode dont on ne sort que par
un geste à deviner — nommée ici comme suite possible, pas livrée à moitié.
L'extension par la sélection par **attribut** et par l'**Automatic** : ils
balaient déjà le document entier, et l'Automatic tient une comptabilité par
seaux qu'un ajout hors seau fausserait.

## Tranche 15 — VERROUS (calque, objet) et RECENTRER

**La collision de vocabulaire d'abord, comme le plan l'exigeait.** `locked`
désignait le verrou d'**ÉPAISSEUR** ; Procreate et EP appellent « lock » tout
autre chose. Le renommage a été fait **SEUL et en premier** : `thicknessLocked`,
`tsc` vert avec AUCUN champ nommé `locked` dans le type — **19 sites listés par
le compilateur, tous migrés**. Le verrou d'objet n'a été ajouté qu'APRÈS. En un
seul pas, un site oublié aurait compilé en lisant le mauvais champ, et le
compilateur n'aurait rien eu à dire. La clef DISQUE, elle, reste `locked` : la
renommer ferait rouvrir tous les documents existants sans leur verrou.

1. **Verrou de CALQUE.** Clic droit sur une rangée → *Verrouiller*, ou le
   cadenas 🔒 qui apparaît sur la rangée (et qui EST sa propre sortie).
2. **Il refuse, et il le DIT.** *Contre-preuve mesurée d'abord : calque
   déverrouillé, la brosse ajoute un trait, la gomme aussi, le clic sélectionne.
   Verrouillé, les trois rendent **0** et le même message nommé « … est
   verrouillé — le cadenas de sa rangée le libère ».* Le refus vit en UN point
   du `pointerdown`, donc les quatre gestes de canvas d'un coup.
3. **Ce qui reste permis, et c'est voulu** : renommer, réordonner, l'opacité, le
   blend, l'œil. Verrouiller protège le CONTENU, pas la place du calque dans la
   pile — c'est la ligne de Procreate, et la seule qui laisse le verrou
   utilisable. Vider, remplir, fusionner et supprimer sont refusés, chacun avec
   son message.
4. **Verrou d'OBJET** (*Verrouiller* dans la barre de sélection). Le trait sort
   du viseur : *contre-preuve mesurée — le MÊME clic au MÊME endroit ne prend
   plus rien*. La sélection est vidée dans la foulée (garder sélectionné ce
   qu'on vient de rendre insélectionnable serait un état qui se contredit).
5. **Sa SORTIE est un bouton COMPTÉ**, « Tout déverrouiller (2) », et il vit avec
   les MODES : il doit exister SANS sélection, puisqu'un trait verrouillé ne s'en
   fait plus une. *Mesuré : libellé exact, puis « 2 traits déverrouillés » et le
   bouton disparaît.* Le verrou survit au rechargement (mesuré).
6. **Recentrer** : la caméra cadre la boîte de la sélection, par le MÊME chemin
   que la touche `F` et avec la même marge. *Mesuré deux fois, dans deux
   protocoles : à l'isolé, bbox `[−246, −106, −34, 6]`, cibles `(0, 0, ×1)` →
   `(−140, −50, ×5,66)` ; dans le banc composite, caméra posée exprès à
   `(999, 777, ×2)` → `(−140, −50, ×4,92)`, **écart au centre de la boîte = 0**.*

7. **Échap pendant un déplacement ARMÉ ne rend pas la caméra muette** —
   vérification demandée par la garde, qui avait relevé que le bloc d'Échap
   n'écrit nulle part `movingSel = false`. C'est vrai à la lettre, et la
   conclusion ne suit pas : le bloc se termine par `clearSelection()`, dont la
   DEUXIÈME ligne est `cancelSelectionMove()` — le chemin complet, celui-là
   même qu'il aurait fallu appeler. *Mesuré par le DÉGÂT et non en lisant la
   variable (leçon n°71) : la caméra converge de **298,85 px** vers sa cible au
   repos, de **0** pointe posée dans la boîte (le garde du ticker est bien armé,
   donc la sonde VOIT le défaut — temps 1 de la leçon n°75), et de nouveau
   **298,85** après Échap. Et le document est INTACT : l'empreinte d'avant le
   posé est identique à celle d'après Échap, alors qu'elle avait bougé pendant
   le glissement.* Aucune ligne ajoutée : un second site d'écriture pour un
   invariant qui n'en a qu'un serait la divergence à venir, pas une ceinture.

> **« Recentrer » a d'abord donné DEUX mesures contradictoires. Autopsie faite
> avant commit : le code n'y était pour rien, et les DEUX lectures étaient
> fausses pour deux raisons différentes.**
>
> **(1) Le `pin()` du harnais.** L'aide qui déclenche un bouton finit par
> `B.pin()`, qui recopie la pose COURANTE dans les CIBLES de la caméra —
> c'est-à-dire exactement la grandeur qu'on venait de demander à la commande
> d'écrire. Reproduit à l'isolé : cibles justes après la commande, remises à la
> pose de départ par un seul `pin()`. L'épinglage de la leçon n°57, qui existe
> pour protéger les sondes d'une caméra qui converge, DÉTRUIT ici la mesure.
>
> **(2) Un banc mort qu'on croyait vivant.** Le correctif de (1) a introduit des
> BACKTICKS dans un commentaire situé À L'INTÉRIEUR d'un template literal : le
> littéral se refermait là, `SyntaxError`, le script mourait avant d'écrire son
> JSON — et comme il réutilisait la même étiquette de fichier à chaque essai, je
> relisais le résultat de l'exécution PRÉCÉDENTE en croyant lire la nouvelle.
> « Le correctif ne change rien » ne mesurait donc rien du tout.
>
> **(3) Et la pose de départ ne SÉPARAIT pas les cas** (leçon n°85) : partir de
> `(0, 0, ×1)` rend « la commande n'a pas tourné », « elle a tourné et rendu 0 »
> et « elle a tourné et rendu la même chose » rigoureusement indiscernables. En
> posant la caméra à `(999, 777, ×2)` avant la commande, un seul essai tranche.
>
> **Résultat, banc composite réparé** : `(999, 777, ×2)` → **`(−140, −50, ×4,92)`,
> écart au centre de la boîte = 0**. La commande fait la même chose dans les deux
> protocoles ; il n'y a jamais eu qu'un banc. *Méthode à retenir : un banc qui
> réécrit toujours le même fichier doit faire vérifier son CODE DE SORTIE, sinon
> un échec se lit comme un résultat.*

## Tranche 16 — GOMME MULTI-CALQUES et SIMPLIFIER

> **Statut de preuve.** Tout ce qui suit est MESURÉ : bancs Playwright headless
> (`banc-v6t16a.mjs`, `banc-v6t16b-nav.mjs`, `banc-v6t16b-bouts.mjs`,
> `banc-v6t16b-queue.mjs`, `banc-v6t17-nav.mjs`) plus deux bancs Node de calcul
> pur pour la géométrie (`banc-v6t16b-entry.ts`, `banc-v6t17-entry.ts`). Le
> NEUTRE des trois modes est bit-identique à ses références de vague
> (`?seed=1` `fd9235d8`/`f752cbb1`/7231, dense `add7494`/`4283bb5f`/10589,
> legacy `fd9235d8`/`3fe1a57a`/7230), zéro `pageerror`, zéro erreur console.

### (a) La gomme peut mordre TOUS les calques

L'asymétrie que la rangée ferme : la sélection est multi-calques depuis la 3E,
la gomme ne l'était pas — alors qu'une bande de gomme est une composante du
dessin et non un objet à part (leçon n°53).

Le réglage vit dans le popover de brosses, rangée **Portée** (jumelle de la
rangée Mode), et il est **OFF par défaut** : « Calque actif ».

**Document de banc** : trois calques, un trait par calque à trois hauteurs, un
coup de gomme vertical en travers. L'ACTIF est celui du MILIEU, pour que
« l'actif seul » et « les trois » se lisent d'un regard. La preuve PRIMAIRE est
le DOCUMENT — quels calques ont reçu une bande — parce que c'est la seule qui
vaille pour un calque MASQUÉ, dont les pixels ne diraient rien (leçon n°48).

| cas | bandes créées (document) | encre bas / milieu / haut | ⌘Z |
|---|---|---|---|
| **OFF** (défaut) | calque 1 (l'actif) | 312 / **228** / 312 | empreinte **identique** |
| **ON** | calques 1, 0, 2 | **228 / 228 / 228** | **un seul pas**, empreinte identique |
| ON + haut **verrouillé** | calques 1, 0 | 228 / 228 / **312** | identique |
| ON + haut **masqué** | calques 1, 0 | 228 / 228 / (caché) | identique |

1. **NEUTRE — A/B AU STASH, mesuré.** Le cas OFF a été rejoué sur l'arbre remis
   à `HEAD` puis sur l'arbre avec le diff : **strictement identique**, sondes,
   empreintes de zone (`59fcd40a` → `8fc11f2` → `59fcd40a`), bandes créées et
   nombre de traits vivants. Les deux exécutions se distinguent par leur seule
   étiquette (`portee` lue « actif (défaut) » sans la commande, « actif » avec).
2. **⌘Z rebouche les trois d'un coup** : `bandesRestantes = 0` après un seul
   coup, et l'empreinte de zone revient à l'octet près dans les quatre cas.
3. **Mode TRAIT, l'empilement inter-calques.** Trois traits SUPERPOSÉS sur trois
   calques, un clic : OFF retire celui du calque **actif** ; ON retire celui du
   calque du **DESSUS**. Et la preuve sépare bien les deux règles concevables —
   dans un document où le plus grand `id` est sur le calque du BAS, c'est quand
   même le trait du calque du dessus (`id` plus petit) qui part.
4. **Persistance défensive, 5 cas mesurés** : `tous` → vrai ; `actif` → faux ;
   `DISTORT_2027` (valeur d'une version future) → faux **et nommé** en console ;
   `{"portee":1}` (déchet) → faux **et nommé** ; absence → faux.
5. **L'indicateur** : un **second anneau** entoure le curseur dès que la portée
   est « Tous les calques » — l'état pendant le geste, le bouton du popover étant
   fermé la plupart du temps. Une gomme qui détruit sur des calques qu'on ne
   visait pas sans que rien ne le montre serait le pire état muet possible.
6. **À la main de Reda** : le Solo (il passe par `effVisible`, donc il ramène la
   portée à un calque), et le ressenti de la double bague.

**Divergence à arbitrer (n° A).** Pendant le geste, l'**aperçu** de la gomme
pixel ne montre le trou que sur le calque **actif** ; les autres apparaissent au
lâcher. Ce n'est pas un oubli : l'effacement est un test de profondeur joué dans
la passe de rendu d'UN calque (bande ERASE_Z, 3B.1), donc un aperçu fidèle
demanderait N tessellations par frame — c'est-à-dire de payer sur le chemin
pointeur→pixel ce qu'on livre au lâcher. À juger à la main.

**Ce qui n'est PAS mesuré** : le coût par point du chemin OFF (annoncé identique
par construction, jamais chronométré) et l'aller-retour DISQUE des bandes sœurs.
Le neutre, lui, est mesuré en dense (`?seed=8000`) et en `?legacy=1`.

### (b) SIMPLIFIER un tracé sélectionné

Bouton **Simplifier…** dans la barre de sélection → popover avec un curseur de
tolérance, une lecture (« −47,9 % de points · déviation max 0,25 px ») et
*Appliquer*.

**Le mur de la rangée est payé par construction, pas par un réglage.** Un tracé
porte son rayon **baké par point** (leçon n°59) : simplifier rééchantillonne une
LARGEUR autant qu'une polyligne. La réponse tient en une contrainte —
Douglas-Peucker ne sait que **supprimer** des sommets, jamais en fabriquer, donc
chaque survivant garde le rayon exact qu'il portait. Aucune interpolation de
largeur, aucun rebakage, pas un appel à perfect-freehand.

**Ce que le banc Node a mesuré** (3 tracés × 6 tolérances ; chaque tracé a un
**départ lent** — leçon n°59 — et un pas de **temps** constant — leçon n°77 ; le
troisième est plus **épais que son rayon de courbure**, r/R = 0,89 — leçon n°69) :

| tolérance | lent tremblé (r = 4 px) | rapide lisse (r = 4 px) | grosse brosse en courbe (r = 40 px) |
|---|---|---|---|
| **0** (bakage seul) | −0 % · **0 px différent** / 6 198 | −0 % · **0** / 35 239 | −0 % · **0** / 31 858 |
| **0,25 px** | −34,7 % · 613 px effleurés, **0 franc** | −50,0 % · 5 381 effleurés, **0 franc** | −47,9 % · 634 effleurés, **13 francs** |
| 0,50 px | −56,2 % · 2 francs | −56,8 % · **194 francs** | −68,5 % · 71 francs |
| 1,00 px | −81,5 % · 69 francs | −78,0 % · **6 009 francs** | −73,1 % · 140 francs |
| 2,00 px | −96,6 % · 848 | −78,0 % · 6 009 | −86,1 % · 890 |
| 4,00 px | −97,5 % · 1 863 | −88,9 % · 16 367 | −86,1 % · 890 |

« franc » = pixel dont la couverture bouge d'au moins **un demi-pixel d'encre**
(4×4 sous-échantillons) ; « effleuré » = le contour antialiasé, invisible. Deux
grandeurs et pas une, parce qu'une seule serait aveugle à l'autre (leçon n°73).

**Trois conséquences, et elles sont dans le code :**

1. **La ligne `tol = 0` est la CONTRE-PREUVE** (temps 1 de la leçon n°75) : le
   passage en régime baké, à lui seul, est **bit-identique au pixel** sur les
   trois tracés. La sonde voit donc bien quelque chose dès 0,25 px, et le
   changement de régime ne déplace rien par lui-même.
2. **Le curseur est BORNÉ à 1,0 px** — la zone mesurée, pas un arrondi. Au-delà,
   l'écart de silhouette passe de 2,7 px à 4 puis 6, c'est-à-dire au-dessus du
   rayon de la brosse fine du banc.
3. **Le défaut est 0,25 px**, le seul cran prouvé invisible (0 / 0 / 13 francs
   sur 31 858), pour 35 à 50 % de points en moins.

**Mesuré au NAVIGATEUR**, sur un tracé tremblé à départ lent (201 points bruts,
209 dans le document) sélectionné au clic :

| | tolérance 0,25 px | tolérance 1,0 px |
|---|---|---|
| lecture affichée à l'ouverture | « −21,9 % de points · déviation max 0,25 px » | « −64,7 % … 0,96 px » |
| points du document | 209 → **165** | 209 → **79** |
| encre **hors sélection** (la teinte retirée des deux côtés) | 4 564 → 4 537, soit **−27 px (0,6 %)** | 4 564 → 4 514, **−50 px (1,1 %)** |
| **aller-retour de zoom ×4** (leçon n°66) | empreinte **STABLE** (`2d49b21d`) | **STABLE** (`5c12a8a1`) |
| ⌘Z | **bit-exact** (points ET pixels) | **bit-exact** |
| ⇧⌘Z | rétablit 165 points | rétablit 79 points |

L'aperçu chiffré **ne mute rien** (empreinte de points identique avant/après
l'appel à `__encre.simplify`).

**⚠️ CE QUE LE TOTAL CACHE — à mettre sous les yeux de Reda.** Le chiffre global
(0,6 %) est rassurant ; le coût est CONCENTRÉ À LA POINTE, là où le fuseau
rétrécit vite. Dans une boîte FIXE de 68×68 posée sur la queue du tracé :

- **0,25 px → 152 → 126 px d'encre (−17 %)** ;
- **0,50 px et 1,0 px → 152 → 49 (−68 %)**.

C'est la leçon n°59 à la lettre : un défaut LOCAL ne se mesure pas par un total
global. Deux choses ont été séparées pour arriver là :

- le **point stocké** de fin recule de **3,255 px monde**, et *exactement autant
  à 0,25 qu'à 1,0* — ce n'est donc pas Douglas-Peucker (qui garde toujours le
  dernier point) mais le **bakage** : le dernier point baké est le dernier point
  de la ligne CENTRALE lissée, pas le point d'entrée brut ;
- ce recul-là **ne coûte aucun pixel**. Contre-preuve : les **Ciseaux**, qui
  bakent aussi sans simplifier, laissent la même queue à **152 → 152, écart 0**.
  Ce qui retire de l'encre à la pointe, c'est bien la simplification.

**À la main de Reda** : c'est un arbitrage de RESSENTI, pas un bug — la pointe
d'un tracé simplifié est un peu plus courte. 0,25 px est livré par défaut ; s'il
trouve la pointe trop mangée, la borne du curseur descend.

**La lecture SUIT sa sélection.** Le banc avait relevé un indicateur qui ment :
panneau ouvert, la sélection disparaît, et le bilan reste affiché comme s'il
décrivait encore quelque chose. Fermé par un appel à `syncSimplify` depuis
`syncSelectionBar`, la porte par où passe tout changement de sélection.

Deux choses valent d'être notées. **Le chemin qui atteint le défaut n'est pas
Échap** : Échap ferme AUSSI le popover (sortie partagée de `POPOVERS`), donc la
lecture périmée y devient invisible avant d'avoir menti — un banc qui passe par
Échap ne mesure pas ce qu'il croit. C'est le **clic dans le vide** qui vide la
sélection en laissant le panneau sous les yeux. Et la lecture ne se recalcule que
**panneau ouvert** : sans cette garde, un ⌘A sur un gros document paierait un
`bakeRadius` de toute la sélection pour un panneau que personne ne regarde.

Mesuré, avec sa contre-preuve (leçon n°75, temps 1 — la ligne retirée, le banc
rejoué, le fichier restauré) :

| | sans la ligne | avec |
|---|---|---|
| panneau ouvert + sélection | « −90,9 % de points · déviation max 0,00 px » | idem (la sonde voit bien les deux textes) |
| **clic dans le vide** (sélection = 0, panneau **ouvert**) | **« −90,9 % … »** — le mensonge | **« Sélectionnez des traits. »** |
| re-sélection | lecture chiffrée | lecture chiffrée |
| **⌫** (sélection = 0) | « −90,9 % … » | **« Sélectionnez des traits. »** |

Le NEUTRE des trois modes a été **re-mesuré après ce correctif** — cette ligne
tourne à chaque changement de sélection : `fd9235d8`/`f752cbb1`/7231,
`add7494`/`4283bb5f`/10589, `fd9235d8`/`3fe1a57a`/7230, tous identiques.

**Ce qui n'est PAS mesuré** : le coût de l'aperçu sur une grande sélection
(plafonné à 20 000 points examinés, la lecture dit alors sur combien de traits
elle a porté), et Simplify sur un morceau de découpe **avec quelque chose à
retirer** — mesuré, un morceau de Ciseaux rend « Rien à retirer à cette
tolérance » (34 points bakés déjà espacés de ~20 px), donc « les bouts ne bougent
pas » y est vrai mais **trivialement**, et cette ligne-là ne prouve rien.

## Tranche 17 — TRANSFORM : modes explicites, nœud JAUNE, angle numérique

### La table des quatre cas (le seul vrai piège de la rangée)

La 3E faisait « coin = uniforme, ⇧ = libre ». Le sélecteur l'inverse
proprement : ⇧ bascule **temporairement** vers l'autre mode, dans les deux sens.

| mode | ⇧ | poignée de COIN |
|---|---|---|
| **Uniforme** (défaut) | non | **uniforme** ← le geste 3E |
| **Uniforme** | oui | libre ← le geste 3E |
| Libre | non | libre |
| Libre | oui | uniforme |

Les poignées d'**arête** ne sont concernées dans aucun mode (un seul axe). Le
mode par défaut est `uniform`, donc **le neutre de la rangée est le geste que
Reda a validé le 2026-07-22** — un ou-exclusif d'une ligne, pas deux branches.
« Distort » arrive en T18 : le sélecteur est une DONNÉE (`XFORM_MODES`), l'onglet
est volontairement **absent** plutôt que grisé.

### Le nœud JAUNE

Au-dessus du nœud vert, à la place de Procreate. Il tourne **le cadre**, pas le
contenu — pour cadrer ensuite une échelle **oblique** : une fois la boîte
inclinée, tirer la poignée « est » étire le long de l'axe **de la boîte** et non
de l'écran. Il ne mute **rien** : ni points, ni découpe en attente, ni pas
d'historique (la boîte n'est pas dans le document, c'est un instrument de visée).
⇧ y donne les crans de 15°, convention 3E. L'angle vit le temps de la **session
de sélection** et retombe à 0 avec elle.

La signalétique décidée par Reda en 3E n'est pas touchée : **bleu = échelle,
vert = rotation**, et le jaune **s'ajoute**.

**Ce que le banc Node a prouvé** — la seule étape vérifiable hors navigateur, et
c'est la plus risquée. Une échelle non uniforme sous une boîte inclinée produit
un **cisaillement**, que le couple rotation+échelle d'un mesh ne sait pas porter :
le mesh passe donc par une matrice, et `Container.setFromMatrix` ne la stocke pas,
il la **décompose** (Pixi choisit entre rotation et skew sur un seuil de 1e-5). Si
la décomposition perdait le cisaillement, le contenu **sauterait** entre l'aperçu
et le lâcher, qui passe par une autre algèbre. Mesuré sur 8 cas dont 3 empruntent
réellement la voie `skew` : **écart de recomposition ≤ 3,1e-14**, et surtout
**écart matrice ↔ réécriture des points ≤ 2,0e-12 px**. Contre-preuve armée (un
coefficient faussé de 0,01) : la sonde dénonce **10 px** sur les 8 cas, donc elle
voit ce qu'elle prétend voir.

**Le neutre est un court-circuit, pas une décomposition.** À φ = 0 **ou** à
sx = sy, la conjugaison disparaît et le code reprend littéralement les trois
lignes de la 3E. Décomposer systématiquement aurait fait bouger le geste validé
au dernier bit, pour rien : `Matrix.decompose` retrouve l'échelle par
`√(a² + b²)`, ce qui n'est pas la valeur qu'on lui a donnée.

### L'angle numérique

Le champ de la barre montre l'angle de **boîte** au repos et l'angle du **geste**
pendant une rotation — une seule lecture, jamais deux chiffres concurrents.
Taper un nombre + **⏎** tourne la sélection de cet angle **exactement**. Le bouton
**↻ 45°** passe par le même chemin, pas un second.

**Mesuré au NAVIGATEUR.** Trait de 400×100 (ratio 4), poignée de coin SE tirée
en diagonale **asymétrique** (+120 px en x, +20 en y) : une diagonale pure aurait
conservé le ratio dans les DEUX régimes et n'aurait donc rien séparé (leçon n°85).

| mode | ⇧ | ratio 4 → | verdict |
|---|---|---|---|
| Uniforme | non | **4,0000** | uniforme (= la 3E) |
| Uniforme | oui | 4,5394 | libre (= la 3E) |
| Libre | non | 4,5394 | libre |
| Libre | oui | **4,0000** | uniforme |

Les quatre onglets rendent `actif` **au rendu** (classe calculée, leçon n°83).

- **Nœud jaune** : le champ d'angle passe de **0 à 65°**, l'empreinte des POINTS
  est **intacte** et la forme reste 400×100. Le cadre tourne, l'encre ne bouge
  pas — c'est la promesse de la rangée, mesurée.
- **Poignée d'arête sous boîte à 65°** : tirer « est » de +100 px écran rend
  400×100 → **409,7 × 120,7**. Une échelle dans l'axe de l'ÉCRAN aurait allongé
  la largeur sans toucher la hauteur ; ici la hauteur prend +20,7 % pour +2,4 %
  de largeur, ce qui n'est compatible qu'avec un étirement dans l'axe de la
  BOÎTE. *Limite de la sonde, écrite : elle mesure une bbox axe-alignée, donc
  elle réfute l'axe écran mais ne mesure pas l'angle d'étirement lui-même.*
- **Saisie « 45 » + ⏎** : toast « Sélection tournée de 45° », ratio 4 → **0,60**
  — la valeur exacte pour un segment incliné de 14° porté à 59° (`412·cos 59 /
  412·sin 59`), pas une approximation.
- **Saisie invalide** : « abc » rend « *« abc » n'est pas un angle — attendu un
  nombre de degrés (ex. 45)* », **aucun effet** sur la forme, et le champ revient
  à la vérité (« 0 »).
- **↻ 45° × 8** : la forme revient **exactement** (400×100, ratio 4), et le
  retour n'est **PAS** bit-exact — conforme à la réserve écrite : huit ops, huit
  arrondis f32, pivot re-dérivé à chaque fois. **⌘Z × 8 EST bit-exact**, et
  c'est la grandeur que la doctrine 3E couvre.

Zéro `pageerror`, zéro erreur console sur l'ensemble.

**Ce qui n'est PAS mesuré** : le ressenti du cadre incliné après une échelle
oblique (la bbox est recalculée, donc le cadre devient plus grand que le
contenu — voulu, mais à confirmer à l'œil), et les crans de 15° du nœud jaune.

## Tranche 18 — DISTORT (perspective 4 coins) + Shear

Un troisième onglet dans le sélecteur de la T17. Les **4 coins deviennent
indépendants** (homographie) ; les **arêtes cisaillent** — et Shear n'est pas un
second mécanisme, c'est le même geste : une arête déplace ses DEUX coins, donc le
quad reste un parallélogramme et l'homographie reste **affine au bit** (`g = h = 0`
exactement, prouvé au banc — sinon un cisaillement fabriquerait une perspective
numérique).

### Ce que l'aperçu fait, et pourquoi il ne fait pas plus

**Pendant le geste, c'est le CADRE qui se déforme ; l'encre suit au LÂCHER.**
C'est une décision mesurée, pas une facilité. Une homographie ne se pose pas sur
un mesh : Pixi ne connaît que des transformations affines, et déformer par sommet
exigerait de muter le buffer d'un mesh MONTÉ (leçon n°7 l'interdit) ou de le
remplacer à chaque frame. L'affine **tangente** a été chiffrée :

| déformation | étalement de largeur | écart d'aperçu, trait ⅓ de la boîte | trait qui REMPLIT la boîte |
|---|---|---|---|
| Shear (parallélogramme) | ×1 | **0 px** | **0 px** |
| perspective douce | ×1,71 | 3,98 px | **40,9 px** |
| coin libre | ×1,93 | 6,63 px | **70,6 px** |
| perspective forte | ×31,6 | 8,57 px | **308,6 px** |

Un aperçu qui ment de 300 px est pire que pas d'aperçu. **Divergence assumée avec
Procreate**, qui déforme du raster en direct — à soumettre à Reda.

### ⚠️ Le MUR n°8, payé les yeux ouverts

Le troisième canal de chaque point (rayon baké, ou pression) **n'est pas touché** :
la largeur suit l'échelle GLOBALE (via `drawZoom`), pas l'échelle LOCALE. Sous
une perspective, une extrémité peut donc être trop épaisse par rapport à l'autre,
dans le rapport de la colonne « étalement » ci-dessus — **jusqu'à ×31,6**.

L'alternative est nommée et **non retenue** : multiplier chaque rayon par
`facteurLocal(H, p)`. Elle exige que le troisième canal SOIT un rayon, donc de
**baker d'abord** — ce qui déplace le dernier point de 3,255 px monde et change
le nombre de points (mesuré en T16b). On échangerait une infidélité de largeur
contre une mutation de géométrie sur un geste qui n'en demandait pas. **Arbitrage
de Reda.**

**Warp mesh reste HORS VAGUE**, comme le plan le dit.

### Mesuré au navigateur

Trait diagonal à la brosse fine (taille 2, donc un encart de boîte de **2 px
monde** — la boîte de sélection inclut la marge de rayon, un point du tracé n'est
donc jamais exactement sur un coin ; c'est la tolérance, et elle est nommée).

- **Les 4 coins sont indépendants.** Coin SE tiré de (140, −90) px monde :
  l'encre près du coin OPPOSÉ bouge de **1,24 px** (l'encart), celle du coin tiré
  de **164,9 px** pour un delta de 166,4 — **écart au delta 1,54 px**.
- **Shear par l'arête haute**, delta 120 px monde : le bout du HAUT bouge de
  **118,82**, celui du BAS de **1,18**. Un cisaillement, pas une translation.
- **Pendant le geste** : l'empreinte du cadre CHANGE, l'empreinte des POINTS est
  **inchangée** — l'aperçu annoncé, mesuré.
- **⌘Z bit-exact** (re-swap ; une homographie n'a pas d'inverse à rejouer, et
  c'est ce qui rend le re-swap indispensable ici plutôt que confortable).
- Le module d'homographie est prouvé **hors navigateur** : coins exacts à **0**,
  affine préservée au bit, `facteurLocal` vérifié contre des différences finies
  (écart relatif ≤ 1,1e-6). Contre-preuve armée (un coin faussé de 3 px) : la
  sonde rend 3 sur les cinq cas.
- **Neutre re-mesuré** dans les trois modes après la tranche, identique aux
  références ; **le banc T17 rejoué en entier** (les 4 cas, le nœud jaune, la
  saisie, ↻45 ×8) rend exactement les mêmes chiffres.

### La garde de CONVEXITÉ (delta relevé par la garde du chemin chaud)

Un quad cible croisé, ou dont un coin est tiré à l'intérieur, place la **ligne de
fuite** de l'homographie EN TRAVERS du quad source : `w` y passe par zéro et
l'image des points part très loin. Ces coordonnées-là n'en resteraient pas là —
elles entrent dans `setStrokeGeometry`, donc dans les bornes monde, donc dans
l'index spatial.

Refus **au LÂCHER** (l'aperçu reste libre pendant le glissement, cohérent avec
« le cadre se déforme, l'encre attend »), annoncé, et rien n'est touché.

Contre-preuve chiffrée, boîte source de 447 px de diagonale :

| quad cible | refusé ? | min\|w\| | pire déplacement |
|---|---|---|---|
| perspective forte (convexe) | non — **passe** | 80 000 | 219 px (×0,5 diag.) |
| coin SE tiré DEDANS | **oui** | 2 220 | 4 550 px (**×10,2**) |
| nœud papillon | **oui** | **0** | 2 265 px (×5,1) |
| coin nw traversant la diagonale | **oui** | **0** | 8 410 px (**×18,8**) |

Au navigateur : coin SE tiré de (−330, −175) → toast « **Déformation impossible :
les coins se croisent** », empreinte des points **identique au bit**, **bornes du
document inchangées** (`[−242, −102, 759,5, 3229,6]`), sélection préservée ; puis
le même geste en convexe **passe** (l'empreinte change), donc la garde ne rend
pas l'outil muet.

*Deux cas de banc rejetés avant d'obtenir ces chiffres (leçon n°85) : `[300,200]`
tombe EXACTEMENT sur la diagonale ne-sw (triangle dégénéré, convexe au sens
faible) et un quad « croisé » qui n'était que le même rectangle parcouru en sens
inverse. Aucun des deux ne testait ce que son nom disait.*

*Limite du banc, écrite : le toast persiste 2,4 s, donc le cas convexe affiche
encore le message du refus précédent — c'est l'empreinte des points, et elle
seule, qui prouve qu'il est passé.*

> **Résidu consigné (mesure de la garde, pas à corriger)** : une destination
> totalement ou partiellement COLINÉAIRE passe la garde (produits vectoriels
> tous nuls) et EFFONDRE la sélection en silence — mais c'est un effondrement,
> pas une explosion : borné à **1,4 unité** (la branche `den === 0` rend
> l'identité, la composée contracte), la bbox RÉTRÉCIT donc l'index spatial ne
> souffre pas, et ⌘Z rattrape. Pratiquement inatteignable à la souris (la
> colinéarité exacte ne survit pas au flottant : à ±0,5 px on tombe d'un côté
> — passe à 1,41e2 — ou de l'autre — refusé à 3,13e4). Un seuil d'aire minimale
> aurait coûté une seconde grandeur pour un cas fantôme.

### Sélection MULTIPLE et sélection À CHEVAL

Le chemin `materializeSelection` → homographie, que ni le banc T18 ni la 3E
n'avaient exercé ensemble.

- **Multiple (2 traits)** : le lasso en prend **2**, un coin tiré les déforme
  tous les deux (bouts déplacés de **12,05** et **147,28** px monde — peu près du
  coin fixe, beaucoup près du coin tiré, ce qui est la signature d'une
  déformation et non d'une translation), et **⌘Z rend l'écran** à l'empreinte
  exacte d'avant.
- **À cheval (découpe différée)** : lasso sur la moitié gauche → **1 découpe en
  attente**, 2 traits vivants. Après le Distort : **3 traits** (le parent
  supprimé, 2 morceaux nés), **0 en attente**, 1 sélectionné. La moitié DEDANS
  change (`ce32a8ea` → `cb09f5ae`) ; **la moitié DEHORS est bit-identique aux
  trois instants** — `3ef1c756`, **278 px d'encre avant, pendant et après**.
- **UN SEUL ⌘Z** défait la découpe ET la déformation : 3 traits → **2**, 0 en
  attente. L'op de découpe et l'op de transform sont bien fusionnées.

*Le banc a d'abord échoué ici, et la GARDE avait raison : sur un trait
HORIZONTAL la boîte ne fait que 4 px de haut, les poignées `ne`, `e` et `se`
tiennent dans le même rayon d'accroche de 12 px, et `hitTestHandle` teste les
COINS avant les arêtes — le banc visait donc `ne` en croyant viser `se`, ce qui
produisait un quad réellement croisé. Trait passé en DIAGONALE : les poignées se
séparent, et le cas passe.*

*Note de protocole : la preuve du « un seul pas » se prend sur le DOCUMENT
(3 → 2) et sur l'écran NU. Comparer des pixels de part et d'autre d'un undo ne
marche pas tel quel ici — l'aperçu de découpe est TEINTÉ et l'undo vide la
sélection, donc les deux côtés ne portent pas la même signalétique (1 818 px
d'encre teintée contre 440 nus). Deux grandeurs dans un même écart, leçon n°73.*

### Distort SOUS une boîte inclinée — le non-mesuré de la T18, mesuré en T19

La T17 avait prouvé le nœud jaune seul, la T18 Distort à angle 0 ; leur
COMPOSITION restait une déduction de lecture de code. Elle est mesurée
(banc `banc-v6t19-m0.mjs`) : nœud jaune à **30,07°**, encre IMMOBILE pendant la
rotation de boîte, puis coin SE tiré de (130, −80) px écran.

Le banc rejoue l'homographie **hors navigateur** depuis le même quad (bbox ×
angle de boîte, reconstruits des coordonnées dispatchées) et compare point par
point : **écart maximal 2,1e-5 px monde** sur les 25 points, c'est-à-dire le
quantum du `Float32Array` à cette magnitude — l'encre atterrit exactement là où
le quad incliné le dit. **Contre-preuve armée** : la même prédiction refaite avec
un quad NON incliné tombe à **81,9 px** (moyenne 48,3), donc la mesure sépare
bien les deux cas. ⌘Z **bit-exact**. Rien à corriger.

## Tranche 19 — ACCROCHAGE : magnétisme de la boîte, aimant 15°, Ruler Snap

1. **LE NEUTRE, d'abord — et il est double ici.** Les deux interrupteurs sont
   livrés **ÉTEINTS**, et éteint est un court-circuit : dessine deux minutes,
   fais un lasso simple et déplace, tourne avec le nœud vert. *Prouvé au banc :
   empreintes de points ET de pixels identiques aux références dans les trois
   modes (`?seed=1` fd9235d8 / f752cbb1 / 7231 encre ; `?seed=8000` add7494 /
   4283bb5f / 10589 ; `?seed=1&legacy=1` fd9235d8 / 3fe1a57a / 7230), et le geste
   de la 3E rendu **strictement identique** à la référence de la T9 (mêmes
   octets, mêmes `order`, mêmes pixels au repos). Côté Ruler Snap, la sonde dit
   la même chose autrement : éteint, **zéro requête d'index** et le premier point
   d'un tracé tombe à **0,000000 px** de l'endroit où la pointe s'est posée.*
2. **Le magnétisme de la BOÎTE.** Bouton « Magnétisme » dans la barre de
   sélection (il n'apparaît qu'avec une sélection, comme les autres actions).
   Allume-le, puis glisse une sélection vers un autre trait : quand un bord ou un
   centre s'aligne, une **ligne BLEUE** s'allume et la boîte **saute** dessus.
   Vers les axes du canvas ou le centre de la vue, la ligne est **JAUNE** (le
   jaune du nœud de boîte, pas un second jaune). *Mesuré dans les trois modes :
   la boîte lâchée s'aligne à **0 exactement** sur la ligne qui a mordu ; le
   guide vaut **200 px bleus** pendant, **0 avant et 0 après le lâcher** — c'est
   un événement, pas un état. Sur l'axe du canvas, le bord atterrit à **0,000**
   et le guide rend 200 px jaunes. Contre-preuve : magnétisme éteint, la même
   trajectoire finit **3 px à côté** et aucune requête d'index n'a lieu.*
3. **⌥ maintenu pendant le glissement suspend l'accrochage.** Commence à
   glisser, puis tiens ⌥ : la boîte redevient libre et la ligne s'éteint.
   *Mesuré : 3 px d'écart, guide nul.* Relâche ⌥, elle se ré-aimante.
   > **Divergence à connaître** : ⌥ ne peut pas être tenu AU POSÉ — alt+clic est
   > la pipette depuis l'étape 4, et le glissement ne s'ouvrirait pas du tout
   > (mesuré : 0 px de déplacement). Il se tient à partir du premier mouvement,
   > comme le ⌥ du marquee de la T4.
4. **L'aimant de rotation à 15°.** Magnétisme allumé, tourne LENTEMENT avec le
   nœud vert (contenu) ou le nœud jaune (boîte) autour de 15° : l'angle **colle**,
   puis **s'échappe** si tu insistes. *Mesuré au demi-degré : libre jusqu'à 13,5°,
   collé à **15** de 14° à 17,5°, libre de nouveau à 18°. Éteint, la lecture suit
   la main sans marche (10, 11, 12, 13, 14, 15, 16…). ⇧ garde ses CRANS de la 3E
   et prime sur l'aimant : 7° → 0, 22° → 15, 37° → 30.*
5. **L'accroche des traits (Ruler Snap).** Bouton **aimant** dans la barre des
   réglages de trait, à côté du verrou d'épaisseur. Allumé, pose la pointe à
   quelques pixels d'un trait existant du calque actif : le tracé **démarre
   dessus**. Pareil au relâché. *Mesuré : le premier point se déplace de **5 px**
   (seuil : 10 px écran) et finit à **0,0000 px** de la ligne centrale du voisin ;
   idem pour le dernier point.*
   > **C'est le mur n°9, et c'est LA question de la rangée** : accrocher le
   > premier point DÉPLACE l'encre sous ta pointe. C'est la seule chose que la
   > règle n°1 du projet refuse. Livré éteint ; ton ressenti tranche.
   >
   > **Conséquence visible à sentir en même temps** (dérivée par la garde du
   > chemin chaud) : la correction est appliquée APRÈS l'ingestion, ce qui est
   > voulu — la chaîne de filtres (stabilisation, vitesse, prédiction) doit
   > continuer de voir la position que la MAIN a produite, la nourrir de la
   > position accrochée lui ferait mesurer une vitesse et une direction qui
   > n'ont jamais existé (leçon n°77). Mais l'état du prédicteur et du
   > stabilisateur diverge alors de `livePoints[0]` de la valeur du saut : un
   > petit **DÉCROCHEMENT entre le point 0 et le point 1** est possible, borné
   > par le rayon d'accroche (**10 px écran**). C'est inhérent au fait de
   > n'aimanter que les BOUTS d'un tracé, pas un réglage à doser.
6. **La borne du Ruler Snap, en clair.** L'accrochage ne coûte **rien pendant le
   tracé** : il n'interroge l'index qu'au posé et au relâché. *Mesuré sur un
   tracé de 200 mouvements : **2 requêtes**. Contre-preuve armée
   (`__encre.accrochageSabotage(true)`, qui force une requête par mouvement) :
   **202** — la sonde voit bien la différence.*
7. **Ce que l'accroche ne touche pas, et pourquoi.** La **gomme** (sa bande est
   invisible : l'accrocher déplacerait un effacement sans que rien ne le montre),
   le **QuickShape** (une forme parfaite tirée vers un voisin cesse d'être
   parfaite), et les **autres calques** — la portée est le calque ACTIF seul,
   comme le posé de la gomme.
8. **Les deux réglages survivent au rechargement.** *Mesuré : écrits sur le
   disque, relus, boutons rallumés. Relecture défensive aux **5 cas** (les deux
   vrais, les deux faux, un magnétisme trafiqué, une accroche « version future »,
   les deux absents) : tout ce qui n'est pas `0`/`1` retombe **éteint** en le
   NOMMANT — « magnétisme inconnu au stockage : « oui » — éteint ».*

### Le coût, chiffré

Le snap de boîte s'ajoute à un `pointermove` qui existe déjà. Ce qui se mesure,
c'est donc le SURCOÛT par frame de glissement, à 100 000 traits, le même geste
éteint puis allumé :

| Régime | éteint | allumé | surcoût |
|---|---|---|---|
| Vue d'ensemble (362 candidats) | 0,0102 ms/mvt | 0,0088 ms/mvt | **−0,0013 ms** |
| Zoom ×20 (5 candidats) | 0,0065 ms/mvt | 0,0080 ms/mvt | **+0,0015 ms** |

Le surcoût n'est pas isolable au-dessus du bruit de l'instrument (il change de
signe d'un régime à l'autre) : il est **sous 1,5 µs**, contre 8 330 µs de budget
de frame. C'est par construction : la requête d'index a lieu **une fois par
glissement**, pas par frame (0,7 ms à l'ouverture à 100 000 traits, dont 0,6 ms
de balayage sur 362 candidats), et chaque frame ne compare ensuite que les 3
positions de la boîte aux **48 lignes** retenues par axe (`SNAP_LIGNES_MAX`) plus
les 2 jaunes.

> **Ce que la borne coûte en fidélité, et c'est écrit** : les candidats sont
> figés à l'OUVERTURE du glissement (la caméra est gelée pendant un geste et les
> autres traits ne bougent pas, donc ils ne peuvent pas changer), et le balayage
> d'index s'arrête à **4 096 items visités** (`SNAP_SCAN_MAX`). Sur un document
> très dense, un trait alignable peut donc ne pas être proposé. C'est un choix :
> un guide manquant se remarque à peine, une frame perdue se sent.
>
> **`SNAP_SCAN_MAX` ne borne QUE ça** — la requête de candidats du snap de
> BOÎTE. Le Ruler Snap est un autre chemin et il n'en hérite pas :
> `projeterSurTrait` parcourt toute la polyligne du trait candidat, sans borne,
> et son coût est donc proportionnel à la LONGUEUR du tracé voisin. C'est sans
> conséquence, et pour une raison précise : elle a exactement la forme de
> `strokeHitAt` (le viseur du clic et de la gomme, en place depuis toujours) et
> elle ne tourne que **deux fois par trait**, sur un événement discret — jamais
> par frame ni par point. Le dossier le dit pour que personne ne prête à ce
> chemin-ci la borne de l'autre.

> **Remarque de vue dense** : à `?seed=8000`, le glissement s'est accroché à un
> voisin (v = −254,14) plutôt qu'à la cible du banc, et son bord droit à un autre
> (86,42) plutôt qu'à l'axe du canvas. C'est le comportement voulu — l'aimant
> prend le minimum global — mais ça veut dire qu'**en document dense, il y a
> presque toujours une ligne à portée**. Si ça devient collant à l'usage, le
> réglage est un seul nombre (`SNAP_BOITE_PX`, 6 px écran).

## Tranche 20 — LE CUTTER : une ligne tranche ce qu'elle croise

**Bancs Playwright JOUÉS** (`banc-v6t20-{pixel,geste,portee,sens,sommet,fenetre,cout}.mjs`),
`npm run build` vert, zéro erreur console sur toutes les passes.

1. **Prendre l'outil.** Barre haute, l'icône de lame à droite des ciseaux. **Pas
   de lettre non plus**, et pour une raison de plus que les ciseaux : la branche
   `outil-cutter` l'avait mis sur `x`, pris depuis la vague 5 (permuter
   primaire/secondaire), et `k` est le verrou d'épaisseur — les deux écouteurs
   vivent sur `window` sans arrêter la propagation, donc choisir la lame au
   clavier basculerait AUSSI un mode de dessin persistant.
2. **Trancher.** Tracer une polyligne en travers d'un trait OPAQUE du calque
   actif. Le tracé suit la pointe en **rouge pointillé** (le geste détruit, il ne
   désigne pas — il ne doit pas se confondre avec le bleu de la sélection). Au
   relâché, tout trait croisé est coupé, en **un seul pas d'undo** pour le geste
   entier.
3. **Le succès se VOIT, et il RESTE** (décision Reda du 2026-07-28 : l'éclair de
   600 ms est mort). Les morceaux entrent dans la sélection — teinte de la T1,
   boîte de transform, barre de sélection — plus un toast « N traits tranchés —
   M morceaux ». Aucun état nouveau, donc aucune sortie nouvelle : Échap, ⌘Z,
   changement d'outil, clic ailleurs et le coup de lame suivant défont tout par
   les portes déjà en place.
4. **La portée se NOMME.** Un trait d'un AUTRE calque n'est pas coupé, et la
   lame le dit : « Rien de tranché — un trait traversé est sur un autre calque :
   la lame ne coupe que le calque actif ». Contre-preuve à jouer : le même geste
   avec ce calque devenu actif doit couper.
5. **Le translucide est REFUSÉ, et épargné** (mur n°4). Un surligneur croisé par
   la lame reste ENTIER et le toast dit « Les traits translucides ne se
   tranchent pas net — arbitrage en attente ». Le mot sort aussi quand la coupe
   a réussi PAR AILLEURS, sinon un geste qui traverse un surligneur et un trait
   opaque ne couperait que le second et la lame paraîtrait capricieuse.
6. **Le garde d'arc mord** (2bis). Une lame qui passe à moins d'un rayon de
   brosse d'un bout ne détacherait qu'une lamelle intégralement recouverte par le
   disque de coupure : la coupe de CE trait est refusée en entier, et le toast le
   dit. `__encre.decoupeGarde()` voit ces décisions comme celles du lasso et des
   ciseaux — même primitive, même anneau.
7. **⌥ = LIGNE DROITE** (T21c). ⌥ tenu PENDANT le tracé rabat la polyligne sur
   ses deux bouts : ancre du posé → pointe. ⌥ ne peut pas être tenu AU POSÉ
   (alt+clic est la pipette) — divergence assumée, la même que le marquee de la
   T4 et le snap de la T19. Relâcher ⌥ garde le segment droit obtenu et reprend
   à main levée à partir de là.
8. **Un clic ne coupe pas.** Sous `DRAG_EPS_PX` (6 px de longueur parcourue), la
   lame ne fait rien et ne dit rien : l'utilisateur voit bien qu'il n'a pas tracé
   de ligne. C'est quand la LIGNE existe et ne coupe rien que la lame parle.
9. **Un geste interrompu ne tranche pas.** Échap en plein tracé, changement
   d'onglet, `pointercancel` : le tracé est ABANDONNÉ. C'est la divergence
   assumée avec `endStroke`, qui finalise l'encre déjà posée — poser de l'encre
   est additif, trancher ne l'est pas.
10. **Rater ne détruit rien.** Comme les ciseaux (T10) : un coup de lame qui ne
    coupe rien laisse la sélection précédente en place. C'est ce que la structure
    en DEUX PASSES de `performCut` achète — la passe 1 décide sans muter, et
    `clearSelection` ne tombe qu'une fois qu'on sait qu'il y a quelque chose à
    couper.

### La lecture chiffrée : `__encre.lame()`

Une coupe réussie est invisible ET une coupe ratée aussi (leçon n°64) : sans
lecture, « la lame n'a pas marché » resterait indécidable entre la portée, le
garde d'arc, le translucide et un vrai bug. `__encre.lame()` rend le bilan du
DERNIER coup — `{ sommets, traits, morceaux, translucides, verrouilles,
lamelles, autresCalques }`. **Tout à zéro = la lame n'a pas tourné du tout**,
ce qui est encore une réponse (leçon n°86, règle 3 : la pose de départ doit
rendre les issues discernables). C'est ce que le banc interroge, jamais un toast.

### Le NEUTRE, et la contre-preuve qui qualifie l'instrument

Les trois modes rendent les **empreintes de référence, au bit** : `?seed=1`
points `fd9235d8` / pixels `f752cbb1` / 7 231 px d'encre ; dense `?seed=8000`
`add7494` / `4283bb5f` / 10 589 ; `?legacy=1` `fd9235d8` / `3fe1a57a` / 7 230.
Zéro erreur console, zéro `pageerror`, `orderFallbacks = 0` partout. Le neutre
est protégé par CONSTRUCTION — sans bout coupé, `netCut` n'a rien à évaluer —
mais c'est exactement le genre d'évidence qu'il faut voir dire « conforme ».

**Temps 1 de la leçon n°75, aux deux bouts.** (a) Témoin de géométrie : le même
banc avec les tracés décalés d'UN pixel rend `910f419b` / `954f4a2d` / 7 218 —
les deux empreintes bougent, la sonde regarde donc le bon endroit. (b) Diff
remisé : le banc de la lame s'arrête sur `{ ok: false, raison: "bouton absent :
btn-cutter" }`. Sans ces deux temps-là, tout ce qui suit ne qualifierait que du
silence.

### La coupe au PIXEL

Trois poses et non deux, parce qu'**un aller-retour de zoom déplace des pixels
TOUT SEUL** par recuisson LOD, sur un trait qu'on n'a pas coupé. Le premier jet
de ce banc a mesuré 26 px et les a attribués à la coupe ; c'était la recuisson.
On relève donc A (après le tracé), **B (après un aller-retour SANS coupe — le
témoin)**, C (après la coupe, contre B), D (après un second aller-retour).

| cas | r/R | témoin de recuisson | **coupe en place (C vs B)** | après second zoom |
|---|---|---|---|---|
| stylo, trait DROIT | — | 26 px | **0 px sur 49 400, 0 colonne sur 380** | 25 px = exactement ce que ⌘Z rend aussi |
| pinceau, arc R = 90 | 0,178 | 605 px | 6 px, 3 colonnes | dans le témoin |
| pinceau, arc R = 18 | **0,889** | 212 px | 1 px, 1 colonne | dans le témoin |
| pinceau, arc R = 18 **à ×5** (r = 80 px écran, R = 90 — la géométrie EXACTE du mur n°5) | **0,889** | 513 px | **23 px sur 90 000, 19 colonnes** | dans le témoin |
| surligneur, arc R = 48 | 0,5 | 3 274 px | **0 px — ÉPARGNÉ** (mur n°4) | 0 |

La colonne « après second zoom » se lit avec sa contre-mesure : sur le cas
droit, la coupe rend 25 px et **⌘Z en rend 25 aussi** — or après ⌘Z il n'y a plus
de coupe du tout. Ces 25 px sont donc la recuisson, pas la lame. La preuve de la
leçon n°66 tient : elle se reprend après aller-retour, et ce qu'elle montre est
le bruit de l'instrument.

### Le résidu du cas extrême, et dans quel SENS il va

À la géométrie exacte du mur n°5, l'A/B au stash sur le **même geste par les
CISEAUX** (qui existent des deux côtés du stash et passent par la même
primitive — la lame, elle, n'existe pas avant le diff et ne peut donc pas
répondre) :

| | bout ARRONDI (avant) | bout TRANCHÉ (après) |
|---|---|---|
| pixels différents | **5** sur 90 000 | **23** sur 90 000 |
| colonnes | 5 sur 300 | 19 sur 300 |
| écart max | 64 | 191 |

**Et le sens de l'écart, qui change le diagnostic** : sur ces 23 px, **17 GAGNENT
de l'alpha** (1 529 au total) contre **6 qui en perdent** (382). La pire baisse
vaut **64 des deux côtés** — le tranchage n'approfondit donc aucune perte — et la
plus longue bande CONTIGUË de perte fait **2 colonnes** (contre 1 avant). Ce
n'est pas un liseré qui se rouvre : un liseré, c'est de l'encre qui devient du
papier sur une bande continue, et ici l'effet dominant est l'inverse — l'arête
droite couvre un peu PLUS que le fondu du demi-disque. La coupe est plus nette
et légèrement plus présente, ce qui est exactement ce que Reda a demandé.

**Le prix, dit en clair, et c'est un arbitrage :** trancher net rend la coupure
EN PLACE 4,6 × plus visible qu'un bout arrondi sur le cas extrême (23 px contre
5). Sur un trait droit ou peu courbé, elle reste **strictement invisible**
(0 px). Le mur n°5 n'est donc pas fermé, mais il a changé de nature : le résidu
n'est plus une perte d'encre, c'est un gain de couverture.

### Le geste, mesuré

| ce qu'on vérifie | mesuré |
|---|---|
| **Deux traits tranchés d'un coup, UN pas d'undo** | 3 → 5 vivants, toast « 2 traits tranchés — 4 morceaux » ; **⌘Z rend 3 traits ENTIERS en une fois** (25 + 25 points), ⇧⌘Z rend les 4 morceaux (15+9+15+9) |
| **`order` PARTAGÉ** (leçon n°61) | `[0, 1, 1, 2, 2]` — chaque parent transmet le sien à ses deux morceaux |
| **Embouts de coupure** | `[true,false] [false,true]` par paire, jamais un bout inventé |
| **Teinte DURABLE** | 4 morceaux teintés, `sel = 4`, relevés après 500 ms RÉELLES et 8 ticks ; Échap → `sel = 0` |
| **Un clic ne coupe pas** | 3 → 3 vivants, toast vide, et `__encre.lame()` **tout à zéro** — la lame n'a pas tourné, ce qui est une réponse distincte de « elle a tourné et refusé » |
| **Échap en plein tracé** | 7 → 7 vivants, rien de tranché, `lame()` inchangé du geste précédent |
| **Verrou (T15)** | « Rien de tranché — 2 traits verrouillés sur le trajet de la lame », `verrouilles = 2`, document intact |
| **Portée + CONTRE-PREUVE** | calque B actif : B coupé, A intact, `autresCalques = 2`. Calque A actif, même geste : **2 traits tranchés — 4 morceaux** sur A. Sans cette seconde moitié, « A n'a pas été coupé » ne distinguerait pas la portée d'une lame qui rate |
| **Translucide refusé ET épargné** | toast « Les traits translucides ne se tranchent pas net — arbitrage en attente », `traits = 0`, `translucides = 1`, empreinte du surligneur à **0 px de différence**, aucune op poussée dans l'historique |
| **⌥ = ligne droite (T21c)** | même geste de 15 points arqués : **`sommets = 2` avec ⌥, `sommets = 85` sans** — et les deux COUPENT (1 trait → 2 morceaux), donc la corde tranche bien là où la main ne passait pas |
| **Dense et legacy** | `?seed=8000` (8 000 traits) et `?legacy=1` : mêmes résultats ligne par ligne, zéro erreur console |

### Le garde d'arc : ce que le banc a dû apprendre

Deux scénarios écrits pour le déclencher ne l'ont PAS déclenché, et c'était le
banc qui avait tort. Viser le tout début d'un tracé ne peut pas faire mordre le
garde : **à une VRAIE extrémité le fuseau fait tomber le rayon à ~0,43 px**, donc
le seuil aussi — c'est écrit noir sur blanc dans `decoupeUtile` (« un seuil qui
s'annule est un seuil qui n'existe pas ») et `morceauxUtiles` applique la même
règle. L'anneau l'a montré : `{ arc: 0,507, rayon: 0,431, refuse: false }`, marge
1,18. Le garde a bien tourné, il a juste eu raison d'accepter.

Il refuse pour de bon là où le rayon est PLEIN : sur la diagonale plein écran
d'un document dense, `lamelles = 1` — une coupe refusée sur les sept croisées,
sans un pixel changé.

### La fenêtre de l'epsilon, chiffrée (et ce que le banc a cru trouver)

Le banc a rencontré un cas où la lame ne coupe pas : une visée **exactement** sur
un sommet d'un morceau déjà coupé. Diagnostiqué, puis mesuré par bissection
plutôt que raisonné :

- fenêtre d'abandon : **± 2,6038 × 10⁻⁶ px écran** (dernier échec 2,6038064e-6,
  premier succès 2,6038086e-6) sur un segment de 26,04 px — soit **exactement
  1e-7 × la longueur du segment**, l'epsilon de `segLineCrossings` au chiffre près ;
- pourquoi le banc la touche et pas la main : sur un tracé **BAKÉ** (tout morceau
  issu d'une coupe), les sommets du DOCUMENT sont aussi ceux de la GÉOMÉTRIE,
  donc une visée re-dérivée d'un sommet tombe dessus au bit. Sur un trait neuf,
  `bakeRadius` re-dérive la ligne centrale : **17 visées de sommet sur 17 ont
  coupé** ;
- **hérité, pas introduit** : `segPolyCrossings` (le lasso, depuis toujours) a la
  même règle et la même exposition. Le commentaire de code a été corrigé pour
  porter le chiffre au lieu de l'affirmation « inatteignable à la main ».

### Le coût, chiffré

Sur `?seed=8000`, tout au RELÂCHÉ et jamais par frame :

- **coup de lame qui réussit : 7,8 ms** (2 traits → 4 morceaux) ;
- **diagonale plein écran qui coupe 6 traits : 1,3 ms** ;
- **pire cas du chemin de MESSAGE** — calque neuf et vide actif, diagonale plein
  écran sur 8 000 traits, donc tous les candidats « d'un autre calque » :
  **1,2 ms**, `autresCalques = 25`, plafond `LAME_EXAM_MAX` (300) jamais atteint,
  message correct et document intact (8 000 → 8 000) ;
- **par `pointermove` : 0,0097 ms** — deux nombres empilés et un `Graphics`
  retracé, rien d'autre sur le chemin pointeur→pixel.

### Non-régression des voisins

- **Geste 3E** (lasso + glisser + relâcher, puis lasso à cheval + découpe
  différée + ⌘Z ×2) : rejoué, `apresUndo` rend l'empreinte de points ET d'ordres
  du départ (`fffc5136` / `2143ffe5`), 0 erreur console.
- **T3 clic + Select Behind** : clic prend le dessus, ⌘clic cycle 3→2→1→3→2 avec
  son toast « n/N », clic dans le vide vide avec son mot, poignée SE change la
  seule géométrie visée et ⌘Z la rend **bit-exacte**.
- **T10 ciseaux** — c'est le voisin que ce diff DÉPLACE, puisque `netCut`
  s'applique à tous les bouts coupés opaques et pas seulement à ceux de la lame.
  A/B au stash sur leur propre banc : **opaque 14 px → 16 px** sur 55 200 (le
  prix du bout net, +2 px) ; **translucide 147 px → 147 px, identique au bit**
  (`ecartMax` 63 des deux côtés) — la parité du translucide est donc prouvée au
  chiffre, comme la leçon n°68 l'exige.

### Ce que la lame N'A PAS repris de la branche `outil-cutter`

Trois divergences volontaires, toutes dans le sens du moins de code :

- **la frontière de coupe persistante** (la ligne pointillée ancrée au monde qui
  restait après la coupe). Elle exigeait un drapeau `selBoundaryOpen` et une
  polyligne OUVERTE dans `selLassoWorld`, que tout le reste de la vague 6 traite
  comme un polygone FERMÉ (`dessinerFrontiere` referme, `dessinerHalo` du feather
  aussi, les booléens de la T7 y voient une région). Le signal est donc la TEINTE
  seule — exactement la doctrine que les ciseaux ont fixée en T10 ;
- **le signal au REDO** (`showSplit` branché sur l'historique). Rétablir une
  découpe reste muet, comme il l'est déjà pour le lasso et les ciseaux : c'est un
  défaut PRÉ-EXISTANT et commun aux trois, pas une régression de la lame. À
  traiter d'un bloc, pour les trois chemins, hors de ce diff ;
- **le raccourci `x`** : pris depuis la vague 5.

## Tranche 21 — La dette du cutter : ce qui est payé, ce qui ne l'est pas

### (c) ⌥ = coupe en LIGNE DROITE — **LIVRÉ**

Le gain facile, et il rachète beaucoup d'imprécision : une lame à main levée sur
un réseau de traits parallèles tremble, une droite non. Lu PENDANT le geste
(T4/T19), jamais au posé. Cf. le point 7 de la T20 ci-dessus.

### (b) Encre TRANSLUCIDE — **REFUSÉE, et ce n'est pas à l'auteur de trancher**

`netCut` reste réservé à l'opaque, et la lame va plus loin que la T20 ne
l'exigeait : elle **n'entame même pas** un trait translucide, et elle le dit.
Livrer une coupe molle sous un outil qui promet une coupe nette aurait été deux
qualités sous un même geste. L'arbitrage n° 1 de ce dossier (« surligneur
tranché ») est celui qui débloque : si Reda dit « net », `netCut` s'étend et la
couture de 1 264 px devient un défaut assumé et écrit.

### (a) Le résidu de 4 px du liseré — **ESTIMÉ, NON ENTREPRIS**

La rangée l'autorise explicitement (« coût réel à estimer avant de s'y
engager »). Voici l'estimation, et pourquoi elle conclut non.

**Ce que « clipper les quads par appartenance » demande vraiment.** La leçon n°69
a établi que le bon critère n'est pas une fenêtre mais la PRIMITIVE : un disque
déborde du plan à cause de la coupe, un quad non — s'il déborde, c'est par
COURBURE, et cette encre-là appartient au morceau. C'est justement pourquoi les
quads ne sont jamais rabattus, et c'est ce qui a fermé le liseré de Reda. Le
(NOTE 2026-08-19 : invariant INVERSÉ depuis — les quads sont désormais
rabattus au voisinage d'une coupure, sa prémisse θ=0 étant morte avec le
plan de coupe transporté ; le liseré est re-mesuré BIT-IDENTIQUE sur le
translucide, voir tessellate.ts et gate-manuel-constats § MARCHE 3.) Le
résidu de 4 px est le cas où **l'encre débordante appartient aux DEUX morceaux à
la fois** : le ruban revient sur lui-même par-dessus le plan. Décider quoi en
faire suppose de savoir ce que le morceau VOISIN fournit au même pixel — une
information que `tessellateStroke` n'a pas et ne peut pas avoir : il tessellise
UN tracé, sur le chemin pointeur→pixel, depuis des tampons de module.

**Les deux seules façons de la lui donner, et leur coût :**

1. **Une vraie opération booléenne sur les deux rubans** (un clipper de polygones
   — Clipper2 était nommé dans l'analyse de l'app native comme « la réponse à la
   3F.1 »). C'est un changement d'architecture de tessellation, pas une tranche ;
2. **Passer la ligne centrale du morceau voisin** à `tessellateStroke` pour qu'il
   décide par quad. Ça crée un COUPLAGE entre deux traits dans le tessellateur du
   chemin chaud, et avec lui un problème d'invalidation neuf : déplacer un
   morceau périme la géométrie de l'autre. C'est-à-dire rouvrir la leçon n°47 (la
   géométrie ne se refait pas pendant un geste) et le chemin de recuisson LOD.

**Et il y a un obstacle de PREUVE indépendant du coût** : le résultat ne se juge
qu'au cas extrême (r/R = 0,89), à ×6 et ×40, avec un aller-retour de zoom
(leçon n°66). Trois versions et deux régressions à 443 px ont déjà été payées sur
ce même terrain. On n'écrit pas ça sans pouvoir le mesurer.

**Conclusion : le mur n°5 reste debout, et la mesure l'a RÉÉCRIT.** Ce n'est plus
« 4 px de liseré » : à la géométrie exacte du mur (r = 80, R = 90, r/R = 0,889),
la coupe nette rend **23 px** contre **5 px** pour un bout arrondi — mais 17 de
ces 23 GAGNENT de l'alpha contre 6 qui en perdent, la pire baisse est identique
des deux côtés (64), et la plus longue bande contiguë de perte fait 2 colonnes.
Le résidu n'est donc pas une perte d'encre à colmater, c'est un gain de
couverture à assumer. À rouvrir seulement si Reda le VOIT à l'usage ; auquel cas
c'est un chantier à part, pas une ligne de T21.

## Tranche 22 — ROTATION DU CANEVAS : le modèle (aucun geste livré)

La tranche pose l'angle dans le moteur et le route partout, **sans donner à
personne le moyen de tourner quoi que ce soit** : aucun `pointer*`, aucune
touche, aucun bouton. L'angle ne s'écrit que par `__encre.setAngle(rad)`, une
fenêtre de banc au même titre que `__encre.teinte()`. Le geste, ses crans et sa
pastille de retour à 0° sont la T24.

### Le modèle, et ce qu'il ferme

`monde → écran = translation(centre) ∘ rotation(angle) ∘ échelle(zoom) ∘
translation(−caméra)`, et `screenToWorld` en est l'inverse exact. L'angle tourne
la **projection**, pas le monde — trois conséquences qui évitent trois débats :

- **le rebasage d'origine flottante ne le voit pas.** Il translate monde et
  caméra du même `d`, et une rotation commute avec une translation commune :
  `rebaseIfNeeded` n'a pas gagné une ligne ;
- **les grandeurs monde ne bougent pas d'un bit** (bboxes, index spatial, bornes
  de chunk) : c'est l'ÉCRAN qui devient un quadrilatère penché EN MONDE, ce qui
  est tout le sujet de la T23 ;
- **une longueur reste une longueur** : `px écran / zoom` est toujours un rayon
  monde. Seuls les VECTEURS (pan, glissement, flèches) traversent R⁻¹.

### La preuve de la tranche : bit-identique à angle 0, dans les trois modes

| mode | points | pixels | encre | verdict |
|---|---|---|---|---|
| `?seed=1` | `fd9235d8` | `f752cbb1` | 7 231 | = référence |
| `?seed=8000` | `add7494` | `4283bb5f` | 10 589 | = référence |
| `?seed=1&legacy=1` | `fd9235d8` | `3fe1a57a` | 7 230 | = référence |

Et le **geste 3E** est STRICTEMENT ÉGAL à la référence de branche sur ses 7
mesures (document au départ, après glisse, avant/après matérialisation, après
⌘Z, et les deux empreintes de pixels au repos), comme le **banc de clic de la
T3** (17 mesures, 0 écart). Zéro `pageerror`, zéro erreur console partout.

Le court-circuit de la leçon n°76 a été traité **par la mesure et pas par la
foi** : 16 formes de projection × 400 000 tirages couvrant le zoom de 1e−9 à
1e15, **0 écart** à angle 0, avec la contre-preuve armée à 1e−9 rad où les 16
bougent (écarts relatifs jusqu'à 4,4e−3). Le seul résidu est le SIGNE d'un zéro
sur un tirage entièrement en −0, que le domaine réel ne produit pas (`a − a`
rend +0 pour tout `a` fini). **Là où ces octets sont STOCKÉS** — la dérotation
des points à la finalisation d'un trait, seul endroit dont l'empreinte lit les
octets — le code court-circuite explicitement sur `angle === 0` plutôt que de
s'appuyer sur cet argument. Deux autres court-circuits explicites, pour le coût
et non pour les bits : la boucle de culling de `ChunkField.layout` et
`viewWorldBounds`.

### Les trois preuves à angle ≠ 0

L'inverse d'abord, sans quoi le reste ne veut rien dire : `worldToScreen ∘
screenToWorld` sur une grille d'écran, à 0° / 15° / 45° / 90° / −137° → **erreur
maximale 1,137e−13 px** (exactement 0 à 0° et 90°).

1. **l'écran tourne** — pixels `f752cbb1`/7 231 → `e20f7824`/5 670 à 45°, et
   **retour à `f752cbb1`/7 231 au bit** quand on revient à 0 ;
2. **le monde ne bouge pas** — empreinte des points `fd9235d8` et empreinte des
   origines `6694d455` **identiques** à 0°, à 45° et au retour : tourner ne
   réécrit rien ;
3. **dessiner sous rotation pose l'encre au bon point MONDE** — trait tracé à
   45° : l'origine stockée est **exactement** `screenToWorld(A)`, le dernier
   point stocké est à **0** de `screenToWorld(B)`. Canevas remis droit, deux
   sondes à t = 0,2 et t = 0,8 du tracé : alpha **0 avant le geste → 255 sous la
   pointe à 45° → 255 au point MONDE une fois droit**, et **0 à l'ancienne
   position ÉCRAN**, pour des déplacements de 108,6 et 123,2 px.
   Les trois lignes tiennent **à l'identique dans les trois modes** (chunks,
   dense, legacy).

Sur document PROPRE, la preuve qui ne dépend d'aucun point de sonde : écran
vierge avant le tracé (0 px encré), empreinte d'encre à 45° = (420, 300)–(848,
533) — le chemin du pointeur —, et à 0° = (414, 347)–(880, 485), **dans** la
projection écran de la bbox monde du trait, (407,7 ; 337,4)–(900,6 ; 490,9).

### Ce que le banc a dû apprendre (et qui vaut pour la T24)

Deux versions de la sonde de la preuve (3) ne séparaient rien, chacune pour une
raison différente — la leçon n°85 deux fois de suite :

- **au MILIEU du geste**, le déplacement dû à la rotation vaut `2·sin(θ/2)·r`
  où `r` est la distance AU CENTRE de la vue : mesuré **15,3 px**, moins que la
  largeur du ruban. De l'encre des deux côtés, donc aucune information ;
- **aux DEUX BOUTS**, la brosse s'effile : alpha 128 et 0 alors que tout était
  juste. Une sonde posée là dit « pas d'encre » quel que soit le résultat.

D'où t = 0,2 et t = 0,8, et le relevé d'alpha **avant** le tracé qui qualifie la
contre-preuve.

### Ce que la T22 NE fait PAS, et que la T24 hérite

Écrit ici plutôt que découvert là-bas. Aucun de ces points n'est visible
aujourd'hui, puisque rien ne peut tourner le canevas hors du banc.

1. **Le GESTE de la boîte de transform sous rotation.** Ses poignées sont
   dessinées au bon endroit et son hit-test répond juste (les deux passent par
   la projection). Mais `updateXform` dérive l'échelle et l'angle de deltas
   ÉCRAN et les applique dans les axes du MONDE : tirer une poignée sur un
   canevas penché n'ira pas où l'œil l'attend. Corriger ça, c'est changer une
   géométrie validée en 3E — ça n'avait rien à faire dans un diff de routage.
2. **L'angle n'est pas persisté** : un rechargement revient droit. C'est la
   T24 qui décide (avec sa pastille de retour à 0°) si un canevas de travers
   doit survivre à une session.
3. **`setAngle` ne normalise pas modulo 2π**, délibérément : `Math.cos(2π)` ne
   rend pas 1 au bit. « Revenir à 0 » doit donc être un `setAngle(0)` LITTÉRAL
   et jamais un tour complet accumulé — c'est une obligation que la T24 porte,
   et sans elle la propriété « angle 0 = bit-identique » se perd en silence.
4. **Les guides d'accrochage ont changé de forme** (même droite, segment plus
   long : ils suivent maintenant l'axe du MONDE au lieu de l'axe de l'écran).
   Neutralité à angle 0 prouvée par la MESURE et pas par l'argument — le banc de
   la T19 rejoué rend les 8 mesures identiques, au `scanMs` près (0 → 0,2 ms,
   du bruit d'horloge) : guide à 200 px de bleu pendant, 0 avant comme après,
   écart d'alignement 0.
5. **L'aperçu vif et le trait finalisé ne sont pas tessellés dans le même
   repère** sous rotation : l'aperçu en px ÉCRAN, le trait finalisé en monde
   puis tourné au rendu. À angle 0 c'est le même calcul ; à angle ≠ 0 il peut
   rester un écart de rastérisation sous-pixel au moment du lâcher. **Non
   mesuré** — à regarder quand le geste existera et qu'on pourra le voir.
6. **QuickShape** synthétise ses formes en px écran, donc un cercle parfait
   reste parfait mais une « ligne parfaite » l'est par rapport à l'ÉCRAN, pas au
   document. C'est probablement le bon choix ; il n'a pas été arbitré.
7. **`fitMemo` (`main.ts:537`) est le seul mémo de pose caméra SANS l'angle** —
   relevé par la garde du chemin chaud. Il retient `{fx, fy, fz}` (la pose de
   départ) et `{tx, ty, tz}` (celle d'arrivée), et sa branche de RETOUR ne
   restaure que ces trois-là : `F` → tourner → `F` rendrait la pose de départ
   **sans son angle**, c'est-à-dire un retour partiel. Le test d'identité de
   `fitToInk` ignore l'angle pour la même raison, donc une rotation ne périme
   même pas le mémo. **Inatteignable aujourd'hui** : aucun appelant de
   production n'écrit l'angle. C'est la T24 qui choisit, et les deux voies
   existent déjà dans le fichier — stocker l'angle dans `fitMemo` (le mémo
   décrit alors la pose ENTIÈRE), ou le faire annuler par `setAngle`, ce qui est
   déjà ce que fait `recentrerSelection` (`fitMemo = null` : « une autre
   commande a bougé la caméra, le sens sûr de l'échec est de recadrer à neuf »).
   La seconde voie tient la doctrine du fichier ; la première rendrait `F` plus
   fidèle. Les deux sont défendables, aucune n'est due ici.

## Tranche 23 — ROTATION : le culling, et ce que la mesure a trouvé

La rangée demandait de mesurer AVANT de choisir entre l'AABB élargie assumée et
une requête par quad. La mesure a répondu autre chose que la question posée : le
surcoût n'est pas le problème, **la décision de densité l'est**.

### Le mur n°6, confirmé au chiffre

À 100 000 traits, zoom 0,4, fenêtre 1280×800 — comptes indépendants du matériel :

| angle | surface requêtée | items par l'AABB | items réellement à l'écran (quad) |
|---|---|---|---|
| 0° | ×1,000 | 2 443 | 2 443 |
| 15° | ×1,516 | 3 604 | 2 505 |
| 30° | — | 4 472 | 2 515 |
| 45° | **×2,029** | **4 806** | 2 576 |
| 60° | — | 4 516 | 2 526 |
| 90° | ×1,000 | 2 486 | 2 486 |

Le facteur théorique de surface vaut 1 / 1,5562 / 2,1125 : la mesure le suit. Et
le compte par QUAD est **invariant par rotation** (2 443 → 2 576, ±5 % dus à la
densité non uniforme du seed) — ce qu'il faut attendre, puisque tourner une
fenêtre ne change pas son aire.

### Le défaut que ça cachait : `farMode` bascule pour un canevas penché

`MAX_MOUNTED` vaut 3 500 et la densité se décidait sur le compte de l'AABB. Au
MÊME zoom, canevas droit : 2 443 items, chemin chunké. Canevas à 15° : 3 604,
seuil franchi, **bascule en champ lointain** — c'est-à-dire des TUILES, un rendu
approximatif que la leçon n°31 réserve explicitement au champ lointain, affiché
à l'échelle de travail. Mesuré `farMode` **vrai de 15° à 60°**, faux à 0° et 90°.

Ce n'est donc pas un arbitrage de coût : c'est un rendu qui ment parce que la
fenêtre est de travers. La requête par quad n'était pas optionnelle.

### Le remède : deux axes de séparation de plus

L'AABB reste la porte d'entrée de l'index (c'est elle qui descend l'arbre) ; le
quad la raffine, comme filtre — deux axes de séparation supplémentaires, ceux du
viewport, les deux axes du monde étant déjà tranchés par le test de bbox.
Appliqué **au nœud** (la boîte « loose » borne tous ses items, donc la rejeter
est sûr, et c'est là que ça rapporte : ce qu'on retire, ce sont les sous-arbres
des COINS) **et à l'item**. `camera.viewQuad()` rend `null` à angle 0 : le
parcours est alors celui d'avant, à un `!== null` par nœud près.

Portée délibérément étroite : `refreshVisible` seul. Les candidats d'accrochage
(T19) restent sur l'AABB — plus de candidats y est sans conséquence, ils sont
déjà plafonnés — et la couverture de tuiles aussi, mesurée à **8 → 16 tuiles**
demandées, très loin de la garde des 120.

| angle | `farMode` AVANT | `farMode` APRÈS |
|---|---|---|
| 0° | faux | faux |
| 15° / 30° / 45° / 60° | **vrai** | faux |
| 90° | faux | faux |

### Le coût, chiffré — et la limite de l'instrument

Pan CONTINU piloté, 40 pas de chauffe jetés puis 120 pas mesurés, une PAGE NEUVE
par angle (sinon le premier angle paie tout le démarrage à froid), décrochages
déclarés à part plutôt que noyés dans un centile :

| angle | `refresh` méd / p95 / p99 | `chunks` méd / p99 | chunks visibles | décrochages |
|---|---|---|---|---|
| 0° | 0,3 / 0,7 / 0,8 ms | 2,5 / 2,9 ms | 175 | 0 |
| 15° | 1,0 / 3,0 / 6,6 ms | 2,6 / 3,0 ms | 180 | 0 |
| 45° | 1,0 / 2,0 / 2,7 ms | 2,5 / 3,2 ms | 183 | 0 |

Lecture : **le surcoût de la rotation vaut +0,7 ms de médiane, et il est
entièrement dans `refresh`** (la requête d'index sur une AABB ×2 plus large,
quad compris). La phase `chunks` ne bouge pas — ses 2,5 ms sont le budget de
RECUISSON (`maintain`, plafonné à 2,5 ms) saturé par le pan sur 100 000 traits,
identique à 0° avant comme après le diff. Et le nombre de chunks visibles ne
grandit que de **×1,05** : le culling écran par chunk fait déjà son travail sur
les entrées que l'AABB laisse passer.

**Ce que ce banc ne peut PAS dire, et ne dira pas** : il tourne sur SwiftShader,
un rasterizer LOGICIEL. Le temps de frame n'y transpose pas sur la machine de
Reda, donc **on n'affirme rien sur les 8,33 ms à partir du mur d'horloge**. Ce
qui transpose, c'est le CPU — et c'est le seul terme que ce diff change.

### Ce que le banc a dû apprendre (leçon n°86, en direct)

La première passe a rendu des comptes nets et des temps inexploitables, par
trois défauts de banc empilés : le pas à 0° tournait en premier et payait le
démarrage à froid (d'où un `refresh` médian PLUS GRAND à 0° qu'à 45°, ce qui
aurait fait conclure l'inverse) ; un pas à 45° a rendu **19 737 ms**, un
décrochage du processus déguisé en frame ; et `farMode` basculait entre les
angles, si bien que les trois lignes ne mesuraient même pas le même moteur. Le
protocole corrigé est celui décrit ci-dessus.

## Tranche 24 — ROTATION : le geste, et sa sortie

La proposition 12b livrée telle quelle. Le modèle était prouvé (T22), le coût
tranché (T23) ; il restait la main.

### Le geste

**`R` + glisser**, miroir d'`Espace` + glisser jusque dans sa structure : un
latch de touche, un porteur de pointeur, une capture, les mêmes quatre filets de
sortie (relâché, annulation, relâché hors canvas, `blur`). `R` est le QUATRIÈME
exemplaire du latch d'Espace, et son `blur` est là pour la raison que le
commentaire d'Espace écrit déjà — une touche tenue au moment où l'onglet part ne
rend jamais son `keyup`, et le clic suivant tournerait le canevas au lieu de
dessiner. Espace PRIME quand les deux sont tenus : une combinaison ambiguë doit
rendre le comportement ancien.

**Le centre de rotation est le curseur au posé**, ce qui n'est pas gratuit : le
modèle de la T22 tourne autour du CENTRE DE VUE. Tourner autour d'un point
arbitraire, c'est cette rotation plus la translation qui remet l'ancre en place,
et l'algèbre est celle de `zoomAt` avec une autre inconnue :

```
écran(w) = C + R(a)·z·(w − c)   et on exige   écran(W) = P
⇒ c = W − R(−a)·(P − C)/z
```

`R(−a)·d/z` étant exactement `screenVecToWorld(d)`, `Camera.setAngleAround` fait
deux lignes. La position se **résout** à chaque mouvement au lieu de
s'accumuler : un geste de 400 pas repose la même équation 400 fois depuis
l'ancre d'origine, il ne dérive pas.

Deux détails que le geste a exigés, et qu'on ne voit qu'en l'écrivant :

- **le bras a besoin d'une longueur.** Au posé, le curseur EST l'ancre :
  `atan2(0, 0)` ne veut rien dire, et à 2 px un tremblement d'un pixel fait
  sauter l'angle de 30°. On attend donc 12 px, puis on prend LA direction du
  bras comme origine — le canevas ne bouge pas d'un degré tant que la main n'a
  pas dit dans quel sens elle part. Même famille que `DRAG_EPS_PX` ;
- **`atan2` saute de 2π** en traversant ±π. Une différence prise sur l'angle
  absolu du bras ferait basculer le canevas d'un tour entier au passage, et la
  pastille annoncerait −350° pour un dixième de tour. On accumule donc des
  deltas ramenés dans (−π, π].

### Crans, snap, et l'héritage n°3 qui mord ici

**⇧ = crans de 15°** (convention 3E), et ⇧ PRIME sur le snap 90° : demander des
crans, c'est demander un angle choisi, pas le plus proche quart de tour.

**Snap automatique aux multiples de 90°**, entrée à ±3°, sortie à ±5° — le seul
accrochage ALLUMÉ par défaut du projet, parce qu'un canevas « presque droit »
est une gêne permanente là qu'un trait presque aligné ne l'est pas.

Le snap accroche à un **représentant CANONIQUE** (`0`, `±π/2`, `π`) et non à
`k · π/2`, et c'est directement l'héritage n°3 de la T22 qui se paie ici : pour
`k = 4`, `k · π/2` vaut 2π, dont le cosinus ne fait PAS 1 au bit. Un canevas
accroché « droit » après un tour complet n'aurait donc pas été bit-identique à
un canevas jamais tourné. L'écart visuel du repli vaut 2,4e−16 rad.

### La sortie : pastille et ⇧R

Une **pastille** en bas à droite (le seul coin libre), visible exactement quand
l'angle n'est pas nul, qui dit l'angle et que le clic remet à zéro ; **`⇧R`** est
son jumeau clavier, même chemin, même message. Le test de visibilité porte sur
l'angle EXACT et non sur les degrés arrondis : à 0,2° la pastille doit rester,
sinon un canevas très légèrement de travers serait sans indicateur ET sans
sortie — le cas le plus insidieux, celui où l'on ne comprend pas ce qui cloche.

Les deux appellent un **`setAngle(0)` LITTÉRAL**, jamais un cumul qui y revient.

### Mesuré

| ce qui est demandé | mesuré |
|---|---|
| l'angle suit le geste | arc de 100° → **100,0000°** |
| le point monde sous le curseur du posé reste immobile | **écart écran maximal 0 px** sur les 25 pas |
| la touche seule ne fait rien | angle **0** |
| un bras de 6 px ne fait rien | angle **0** |
| ⇧ = crans de 15° | valeurs vues : **0, 15, 30, 45, 60, 75** — toutes multiples de 15 |
| snap 90° : entrée à ±3° | colle à **2,9°** de 90 (échantillon 0,1°) |
| snap 90° : sortie à ±5° | décolle à **5,1°** — hystérésis prouvée dans les deux sens |
| pastille visible ssi angle ≠ 0 | droit : **invisible, texte vide** ; à 37° : **visible, « 37° ⟲ »** |
| clic = retour à 0 | **invisible, angle 0**, et empreinte de pixels **`f752cbb1` / 7 231 = la référence** |
| ⇧R idem | `Object.is(angle, 0)` **vrai**, empreinte **`f752cbb1` = la référence** |
| dessiner APRÈS une rotation par le GESTE | à 60° : alpha **0 → 128** au point visé, origine stockée à **0** de `screenToWorld` |

**Non-régression** : les trois modes neutres restent aux références
(`fd9235d8`/`f752cbb1`/7 231 ; `add7494`/`4283bb5f`/10 589 ;
`fd9235d8`/`3fe1a57a`/7 230), le geste 3E est STRICTEMENT ÉGAL sur ses 7
mesures, le banc de clic T3 rend 0 écart sur 17. Zéro `pageerror`, zéro erreur
console partout.

### Le budget

Rotation CONTINUE à 100 000 traits, comparée à un PAN continu sur le même
document et à la même pose — sans point de comparaison, « 3 ms » ne dit rien.
Protocole de la T23 (page neuve, 40 pas de chauffe jetés, 120 mesurés,
décrochages déclarés) :

| geste | `refresh` méd / p95 / p99 | `chunks` méd / p99 | mur méd / p95 / p99 | décrochages |
|---|---|---|---|---|
| pan | 0,3 / 1,1 / 1,4 ms | 2,5 / 4,1 ms | 3,7 / 7,1 / 9,9 ms | 0 |
| rotation | 0,9 / 1,8 / 2,2 ms | 2,5 / 3,5 ms | 4,1 / 9,8 / 10,9 ms | 0 |

**Tourner coûte ce que coûte un pan, plus 0,6 ms de CPU médian** — l'AABB
élargie de la T23, et rien d'autre : la phase `chunks` ne bouge pas. `farMode`
reste faux dans les deux, ce qui est la requête par quad de la T23 qui tient.
**Le mur d'horloge est MAJORÉ par SwiftShader** et ne transpose pas sur la
machine de Reda : on ne conclut donc rien sur les 8,33 ms depuis cette colonne.

### Les 7 héritages de la T22, honorés ou consignés

1. **Le geste de la boîte de transform** — l'héritage était **SURÉVALUÉ, et la
   relecture l'a corrigé** : `updateXform` ne dérive pas de deltas écran, il
   convertit d'abord la pointe par `screenToWorld` et travaille ENTIÈREMENT en
   monde. Sous rotation il est donc juste par construction. Ce qui restait
   vraiment, c'est un décalage d'un terme : les deux nœuds de rotation (vert et
   jaune) sont posés le long de la normale du bord haut en px ÉCRAN alors que
   cette normale est une direction du MONDE — ils glissaient le long du cadre
   dès que le canevas penchait. **Corrigé en une ligne** (`selBoxAngle +
   camera.angle`), bit-identique à angle 0 par construction.
2. **L'angle n'est pas persisté** — inchangé, et c'est maintenant un choix : la
   pastille rend l'état visible et réversible en un clic, donc le retrouver au
   rechargement n'apporte rien qu'une surprise. À rouvrir si Reda le demande.
3. **Retour à 0 littéral** — payé deux fois : par `redresserCanevas` et par les
   représentants canoniques du snap (cf. ci-dessus). C'est l'héritage qui a le
   plus servi.
4. **Guides d'accrochage** — déjà prouvés neutres en T22 (banc T19 rejoué).
5. **Aperçu vif vs trait finalisé** sous rotation — **toujours NON mesuré**. Le
   geste existe maintenant, donc la mesure est possible ; elle n'a pas été
   faite, et c'est la réserve la plus honnête de cette tranche.
6. **QuickShape en px écran** — non arbitré, inchangé.
7. **`fitMemo`** — **tranché : la voie de la DOCTRINE.** Une rotation abandonne
   le mémo, exactement comme `recentrerSelection` (« le sens SÛR de l'échec est
   de refaire un cadrage neuf »). Stocker l'angle rendrait `F` plus fidèle, mais
   ferait de `fitMemo` une seconde vérité sur la pose, à tenir d'accord avec la
   caméra à chaque nouvelle grandeur ; et le mémo dit « on n'a pas bougé depuis
   le cadrage », ce qui après une rotation est faux. Mesuré : mémo **vrai** après
   `F`, **faux** après rotation, et le second `F` **ne revient pas** à la pose de
   départ mais **recadre** (même centre que le premier fit, zoom légèrement
   différent — correct : à 30°, `fitTo` fait tenir l'étendue du rectangle
   PENCHÉ, ce qui confirme au passage la correction de `fitTo` en T22).

### Écartés, et pourquoi

- **alt + molette** : `alt` + clic est la pipette, et une molette modifiée est un
  geste caché — rien à l'écran ne l'annonce.
- **un bouton seul** : la rotation est un contrôle CONTINU ; un bouton ne peut
  rendre que des crans, c'est-à-dire une autre fonctionnalité.
- **Le pinch-twist est CÂBLÉ mais NON MESURÉ** : un `atan2` de plus dans la
  branche à deux doigts, avec une zone morte de 8° avant tout effet — sans elle,
  un pan à deux doigts ferait dériver l'angle à chaque geste, deux doigts humains
  ne restant jamais parallèles. **Injouable sur la machine du juge** : macOS
  envoie des `wheel` pour un trackpad, jamais des `pointer` tactiles, donc cette
  branche ne s'exécute que sur un vrai écran tactile. Versé à
  `docs/tests-tablette.md` comme le scrub de la 4.15.

### Ce que le banc a dû apprendre (leçon n°86, troisième fois)

Deux défauts de banc, tous deux déjà écrits dans la leçon, tous deux reproduits :

- **la preuve de sortie mesurait une zone VIDE.** Les gestes précédents avaient
  déplacé la caméra (une rotation autour d'une ancre TRANSLATE aussi) ; la sonde
  de pixels d'après le clic rendait « 0 pixel d'encre » que le code soit juste ou
  faux. Corrigé par une pose de référence mémorisée et restaurée ;
- **une SyntaxError par backticks dans un commentaire à l'intérieur d'un template
  literal** — le défaut n°2 de la leçon, mot pour mot. Il n'a coûté qu'un aller
  et retour parce que le code de sortie était regardé ; la première tentative,
  elle, avait envoyé stderr vers `/dev/null` et se lisait comme un fichier
  manquant.

Un troisième, côté produit celui-là : la pastille **gardait son texte** en
disparaissant. Invisible, elle ne trompait personne à l'écran — mais un élément
caché qui affiche encore « 37° » est une valeur périmée que le prochain lecteur
prendra pour la vérité courante. Le texte s'efface maintenant avec elle.

## Ordre de passage conseillé

**Compte une heure et demie** — c'est la vague la plus longue, et 24 tranches y
touchent des gestes que tu connais par cœur. L'ordre n'est pas décoratif : la
première étape décide si les suivantes valent la peine, et la dernière est la
seule qui puisse mettre le budget de frame en défaut.

### 0. LE NEUTRE, avant tout le reste

Ouvre ton canvas habituel et **dessine deux minutes sans rien toucher de neuf** :
un trait, un zoom profond, ⌘Z, un changement de calque. Puis fais **un lasso
simple et déplace-le** — le geste de la 3E que tu as validé le 2026-07-22.

Rien de cette vague ne doit se manifester tant que tu n'as rien ouvert, et ce
geste-là doit être exactement celui d'avant. **Si quelque chose a bougé ici,
arrête-toi et dis-le** : les sections suivantes n'auraient plus de sens.

*Prouvé au banc, à titre indicatif seulement* : les trois modes (`?seed=1`,
`?seed=8000`, `?legacy=1`) rendent des documents et des pixels
**bit-identiques** aux références de la vague 5, et le geste 3E est strictement
égal sur ses sept mesures — vérifié à chaque tranche, la dernière comprise. Mais
un banc ne dessine pas : c'est ta main le juge.

### 1. La TEINTE de sélection, tout de suite (tranche 1)

Elle passe en second parce que **tout le reste en dépend pour être jugeable** :
tant qu'une sélection rendait 251/255 sur de l'opaque, une sélection réussie et
une sélection ratée étaient le même écran. Sélectionne sur du noir, sur du blanc,
sur une couleur claire, et dis si tu la vois. Deux intensités t'attendent
(`discret` / `franc`) : l'arbitrage n° 11 te demande laquelle.

### 2 à 21. Les sections, dans l'ordre du fichier

Elles suivent l'ordre des tranches, et chacune commence par ce qui **ne doit PAS**
avoir bougé. Les blocs se tiennent : le bloc A conditionne le jugement, le B
crée les ensembles, le C coupe et empile, le D transforme, le E est le cutter.

### 22 à 24. La ROTATION DU CANEVAS, en DERNIER

C'est le seul chantier de la vague qui touche le **chemin pointeur→pixel**, et
c'est pour ça qu'il ferme la liste : tout ce qui précède doit avoir été jugé sur
un canevas droit avant qu'on le fasse pencher.

Le protocole, dans cet ordre :

1. **Vérifie d'abord que rien n'a changé** : tant que tu n'as pas touché à `R`,
   le canevas est droit et tout doit être exactement comme aux sections
   précédentes. La pastille en bas à droite doit être **invisible**.
2. **`R` + glisser**, en partant d'un coin du dessin et pas du centre : le détail
   sous ton curseur doit rester **sous ton curseur** pendant toute la rotation.
   C'est la seule chose que je ne peux pas juger à ta place — le banc mesure
   0 px d'écart, mais « ça tourne autour du bon point » est un ressenti.
3. **Le snap aux quarts de tour** : approche 90° doucement. Il colle à ~3° et ne
   lâche qu'à ~5°. Est-ce que ça aide, ou est-ce que ça t'empêche de tenir un
   angle voisin de 90° ? C'est le seul accrochage ALLUMÉ par défaut du projet.
4. **⇧ pendant la rotation** = crans de 15°.
5. **La SORTIE** : la pastille dit l'angle, un clic redresse, `⇧R` fait pareil.
   Vérifie qu'elle apparaît dès que ça penche, même très peu.
6. **Dessine sur un canevas tourné**, puis redresse : l'encre doit être là où ta
   main est passée. Et surtout — **est-ce que dessiner de travers est
   agréable ?** C'est la question de la règle n°1, et elle n'a pas de banc.
7. **Le budget** : tourne en continu sur ton canvas le plus chargé. Mesuré à
   +0,6 ms de CPU par frame contre un pan, mais mon banc tourne sur un rasterizer
   LOGICIEL — **le mur d'horloge de ta machine est le seul verdict**.

### Ce qui ne peut PAS se juger au clavier et à la souris

Le **pinch-twist** (tourner à deux doigts) est câblé mais ne s'exécute que sur un
vrai écran tactile — macOS envoie des `wheel` pour un trackpad. Il attend dans
`docs/tests-tablette.md` §7, avec le scrub de la 4.15.

## Arbitrages qui attendent Reda dans cette vague

<!-- Repris de docs/plan-vagues.md § vague 6 et complétés au fil des tranches.
     Chacun est une question à lui poser au gate, avec ce qu'on fera de sa
     réponse. -->

1. **Surligneur tranché** (leçon n°68) — trancher net une encre translucide y
   ouvre une couture claire (**1 264 px** contre 155 pour l'arrondi). Faut-il un
   bout net qui se voit, ou un bout arrondi qui ment un peu sur la coupe ?
   *Ce qu'on en fait :* si « net », `netCut` s'étend au translucide et la couture
   devient un défaut assumé et écrit ; si « arrondi », la règle actuelle
   (net = opaque seulement) est gravée et cesse d'être une réserve.
2. **Teinte de sélection** (leçon n°67) — 0,45 d'alpha sur de l'encre opaque
   rend 251/255 : invisible. Corrigée en tranche 1 ; la question qui reste est
   le DOSAGE ressenti. Deux intensités livrées et commutables SANS refaire la
   sélection : `__encre.teinte('discret')` / `__encre.teinte('franc')`, ou
   `?teinte=discret` au chargement. Défaut = **franc** (la tranche existe parce
   qu'une sélection invisible est indistinguable d'une sélection ratée : c'est
   le plus lisible des deux qui doit passer devant ses yeux en premier).
   *Ce qu'on en fait :* son mot fixe la valeur par défaut, définitivement.
   Reste ouvert derrière : hachures animées (tranche 9) — même sous-système.

3. **Ruler Snap : accrocher le premier point DÉPLACE l'encre sous la pointe**
   (tranche 19, reporté de la vague 4). C'est la seule chose que la règle n°1 du
   projet refuse. Livré **éteint par défaut** ; mesuré, le premier point saute de
   **5 px** pour se poser exactement sur la ligne centrale du voisin, et le
   déplacement est plafonné par le seuil (**10 px écran**, `ACCROCHE_TRAIT_PX`).
   *Ce qu'on en fait :* s'il le sent bien, il devient un réglage recommandé ;
   sinon il reste éteint et l'accrochage ne vaut que pour la transformation.
4. **Feather en vectoriel** (tranche 8) — il n'y a pas de masque à flouter :
   l'adoucissement porte sur le RENDU du bord, pas sur l'appartenance. C'est une
   divergence Procreate, pas un manque.
   *Ce qu'on en fait :* son mot dit si l'effet obtenu tient lieu de Feather ou
   si la rangée reste « non livrée ».
5. **Distort sans fidélité de largeur** (tranche 18) — une homographie n'a pas de
   facteur d'échelle unique, et le rayon est baké par point.
   *Ce qu'on en fait :* si la déformation de largeur le gêne, on paie un rayon
   par point recalculé ; sinon la divergence est écrite et close.
6. **Simplify** (tranche 16) — simplifier un tracé, c'est rééchantillonner une
   LARGEUR autant qu'une polyligne (leçon n°59).
   *Ce qu'on en fait :* si le résultat épaissit ou pince, la tranche rétrécit à
   « simplifier sans toucher au rayon ».

7. **La finesse du réglage de seuil de l'Automatic** (tranche 6) — 4 px écran
   par point de %, soit la course complète 0→100 en 400 px. Le seuil par défaut
   est **15 %**.
   *Ce qu'on en fait :* deux nombres à un seul endroit du code
   (`AUTO_PX_PAR_PCT`, `autoSeuil`) — son ressenti les fixe.
8. **« Automatic » ne se propage pas par contiguïté** (tranche 6) — chez nous il
   sélectionne des TRAITS par distance de couleur, pas une région de pixels.
   *Ce qu'on en fait :* s'il attend une propagation spatiale, il faut un second
   critère et un second réglage — à chiffrer avant de promettre.
9. **« Intersecter » est un toggle armable, pas une action immédiate**
   (tranche 7, écart assumé avec le cadrage) — une intersection a besoin de deux
   opérandes.
   *Ce qu'on en fait :* s'il veut quatre boutons de même nature, il faut un
   historique de sélection (« intersecter avec la précédente »), qui n'existe pas.
10. **Inverser coûte 86 ms sur 100 000 traits** (tranche 7) — action délibérée,
    coût linéaire (7,2 ms à 8 000 traits), mais c'est le plus gros gel de la
    vague.
    *Ce qu'on en fait :* s'il le sent, la table de composition se réduit à un
    balayage sans Map — mesuré comme ~60 des 86 ms.

11. **Les hachures animées sont livrées ÉTEINTES** (tranche 9) — mesurées à
    0,08 ms par frame amortis au pire, et elles ne peuvent jamais concurrencer
    le tracé (une sélection vivante implique l'outil de sélection). Le dogme du
    projet reste « rien par frame », donc c'est ton ressenti qui tranche.
    *Ce qu'on en fait :* si tu les veux, `selAnts` passe à `true` par défaut —
    une constante. Vitesse réglable au même endroit (`ANTS_PX_PAR_S`, 12 px/s).
12. **Le défaut de Visibilité, 65 %** (tranche 8) — l'ancien `franc` de la T1,
    devenu le cran par défaut d'un curseur continu (20 → 80 %).
    *Ce qu'on en fait :* l'arbitrage n° 2 de cette liste est désormais un
    nombre à choisir plutôt qu'un choix entre deux ; ta valeur devient le défaut.
    **À sentir en même temps :** glisser ce curseur après un ⌘A sur 100 000
    traits coûte 9,2 ms par cran (une frame), contre 0,02 ms sur une sélection
    ordinaire de 27 traits. *Si le pire cas te gêne :* on repeint au relâché du
    curseur au lieu du glissement, au prix de l'aperçu en direct.
13. **Le Feather n'élargit pas la sélection** (tranche 8) — il adoucit le bord
    AFFICHÉ, mesuré : mêmes traits pris à 0 px et à 24 px.
    *Ce qu'on en fait :* si tu attends qu'un bord adouci prenne « un peu » les
    traits du bord, il faut une appartenance PONDÉRÉE (opacité par trait au
    déplacement et à la copie) — un chantier, pas un réglage.
14. **Pas de voile sur le non-sélectionné** (tranche 8) — les deux façons de le
    faire sont chiffrées et écartées : 25 à 31 ms par geste pour la première,
    triangulation d'un contour auto-intersectant (leçon n°1) pour la seconde.
    *Ce qu'on en fait :* si le manque se sent, la piste restante est un voile
    au niveau de la COMPOSITION des calques, à chiffrer en vague 7.

15. **Les Ciseaux n'ont pas de lettre** (tranche 10) — Illustrator les met sur
    `C`, qui ouvre chez nous les couleurs ; `X` permute déjà primaire et
    secondaire. Plutôt qu'inventer une troisième lettre au hasard, l'outil n'a
    que son bouton.
    *Ce qu'on en fait :* si tu en veux une, tu la choisis et c'est une ligne
    (`KEYS` dans `tools.ts`) ; les candidates libres sont `g`, `i`, `n`, `u`,
    `w`, `y` — `r` est réservé à la rotation du canevas (tranche 24).
16. **Le refus des ciseaux se rétrécit avec le FUSEAU** (tranche 10) — le seuil
    est le rayon du disque AU POINT DE COUPURE. Sur un surligneur (rayon 11)
    couper à 1 px du bout est refusé ; sur un stylo effilé le rayon y vaut
    **0,74**, donc la même coupure PASSE et produit un moignon de 1 px. Mesuré
    des deux côtés.
    *Pourquoi c'est acceptable, et ce n'est pas « par cohérence » :* **les deux
    gardes ne refusent pas la même chose.** Celui de la 2bis refuse du travail
    que PERSONNE n'a demandé — le lasso rabote une lamelle en passant, donc le
    résidu est un DÉFAUT, et un défaut se tait quand on l'écarte. Les Ciseaux,
    eux, exécutent une visée EXPLICITE : le moignon de 1 px est un morceau
    DEMANDÉ, à l'endroit exact où l'utilisateur a cliqué. C'est la même raison
    qui fait que la 2bis est silencieuse et que les Ciseaux PARLENT.
    *Ce qu'on en fait :* si ces moignons te gênent quand même, il faut un
    plancher exprimé en px ÉCRAN (« moins de 2 px à l'écran = refus »),
    c'est-à-dire une SECONDE grandeur à côté de celle de l'encre — précisément
    ce que la 2bis avait évité. À trancher, pas à régler en douce.
17. **Une coupe sélectionne ses deux morceaux** (tranche 10) — c'est le signal de
    succès exigé par la leçon n°64, et il est persistant. Conséquence : la boîte
    de transform apparaît sur le résultat, et ses POIGNÉES captent le clic
    suivant si tu vises pile sur le bord de la boîte.
    *Ce qu'on en fait :* si le cadre te gêne entre deux coupes, l'alternative est
    de ne teinter que 600 ms — c'est-à-dire de revenir à l'éclair que le cutter
    avait, et que la T3 avait justement remplacé.

18. **Arrange prend ⌘] / ⌘[ quand une sélection vit** (tranche 13) — ces deux
    touches étaient MORTES dans cet état (les paliers de taille et d'opacité
    rendent `null` sous un outil de sélection), donc rien n'est perdu. Mais si
    tu attends que les paliers marchent pendant qu'une sélection traîne, c'est
    l'inverse qu'il faut : *ce qu'on en fait —* on déplace Arrange sur ⌥↑/⌥↓,
    libres, au prix de la convention Illustrator.
19. **Un groupe de traits n'a AUCUN signe à l'écran** (tranche 14) — seul le
    bouton « Dégrouper » dit qu'il y en a un, et seulement quand la sélection en
    touche un. *Ce qu'on en fait :* si le manque se sent, la piste est un liseré
    de groupe autour de la bbox pendant la sélection (coût : une géométrie de
    plus par frame de sélection vivante, à chiffrer) — pas un état permanent à
    l'écran, qui salirait le dessin.
20. **Un trait GROUPÉ ne se découpe plus au lasso** (tranche 14) : le groupe est
    pris entier, sa découpe en attente est abandonnée. *Ce qu'on en fait :* si
    tu veux pouvoir couper à travers un groupe, il faut décider ce que devient
    l'appartenance des morceaux exclus — c'est-à-dire rouvrir la question de
    l'imbrication par la petite porte.
21. **Verrouiller un calque n'empêche PAS de le déplacer dans la pile, ni de
    changer son opacité, son blend ou son œil** (tranche 15) — c'est la ligne de
    Procreate : le verrou protège le CONTENU. *Ce qu'on en fait :* si tu attends
    qu'un calque verrouillé soit aussi figé dans la pile, c'est une ligne de plus
    dans `onMoveTo` — mais un calque qu'on ne peut plus ranger devient vite
    pénible.
22. **La gomme au passage mord toujours un trait verrouillé** (tranche 15) —
    elle sculpte l'encre d'un calque, elle ne modifie pas un objet (leçon n°53) ;
    et le calque, lui, a son propre verrou pour ça. *Ce qu'on en fait :* si tu
    veux qu'un trait verrouillé résiste à la gomme, il faut l'exclure de la bande
    de profondeur — c'est un changement de RENDU, pas une règle de désignation.

18. **Le magnétisme de boîte est livré ÉTEINT** (tranche 19) — Procreate, lui,
    a son « Snapping » allumé par défaut. On a choisi l'inverse pour une raison
    et une seule : le geste que tu as validé en 3E est le neutre du projet, et
    l'allumer par défaut le changerait sans que tu l'aies demandé.
    *Ce qu'on en fait :* si tu le veux allumé d'entrée, c'est la valeur initiale
    de `magnetisme` — une constante ; le réglage reste persisté dans les deux cas.
19. **Le seuil d'accrochage de la boîte, 6 px écran** (tranche 19,
    `SNAP_BOITE_PX`) — le même nombre que `DRAG_EPS_PX`, choisi pour ça. En
    document DENSE il y a presque toujours une ligne à portée (mesuré à
    `?seed=8000` : l'aimant a préféré deux voisins à la cible du banc et à l'axe
    du canvas).
    *Ce qu'on en fait :* si ça te paraît collant, on baisse ce nombre ; si les
    guides se déclenchent trop rarement au zoom profond, on le monte.
20. **Les guides d'alignement s'allument à l'événement, pas en permanence**
    (tranche 19) — la ligne n'existe que tant que ça mord, et Procreate fait
    pareil. Elle traverse tout l'écran (bleue) ou marque l'axe du canvas (jaune).
    *Ce qu'on en fait :* s'il te faut un repère qui PERSISTE (une grille, une
    règle posée), c'est un autre chantier — pas un réglage de celui-ci.

<!-- Les tranches suivantes ajoutent leurs propres arbitrages ici. -->

## Réserve de méthode ouverte par le cadrage (2026-07-29)

**La découpe différée est DÉJÀ livrée et gatée** (feu vert Reda 2026-07-27,
`ce34c22`, mergée sur `main`) — le cadrage l'avait inscrite comme tranche à
écrire, à tort. Ce qui reste ouvert n'est pas le code mais **la mesure de son
bénéfice de bord** : elle est censée avoir fermé structurellement la fuite du
garde anti-redécoupe (leçon n°62 — à 100 000 traits, caméra épinglée, rejouer le
même lasso créait 62 puis 36 morceaux), et **personne ne l'a remesuré depuis**.
La tranche 2 s'en charge ; tant que le compte n'est pas 0, c'est une hypothèse et
non un acquis.

**RÉPONSE (tranche 2, 2026-07-30) : le compte n'est PAS 0, la fuite est
OUVERTE.** 39 morceaux à la première passe (légitime), puis **20, puis 11** —
mesuré avant ET après le diff de la tranche, donc pré-existant et non introduit.
L'hypothèse est donc réfutée : la découpe différée n'a fermé que la moitié du
problème (le lasso seul, qui ne mute plus rien), pas celle qui compte (le lasso
suivi du geste qui matérialise). Mécanisme et remède proposé : § tranche 2,
encadré final. **Ce n'est plus une réserve de méthode, c'est une tranche à
écrire** — à insérer dans le bloc C, avant les Ciseaux (10) qui appelleront la
même primitive.
