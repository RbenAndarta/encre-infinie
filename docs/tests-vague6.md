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

## Ordre de passage conseillé

<!-- À rédiger en fin de vague, une fois les tranches committées. Modèle :
     docs/tests-vague4.md § DOSSIER DE GATE — le NEUTRE d'abord (dessiner deux
     minutes sans rien toucher, puis faire un lasso simple et déplacer : le
     geste de la 3E qu'il a validé doit être intact), puis les sections dans
     l'ordre du fichier, en gardant la ROTATION DU CANEVAS pour la fin (c'est
     elle qui touche le chemin chaud). -->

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
   projet refuse. Livré **éteint par défaut**.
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
