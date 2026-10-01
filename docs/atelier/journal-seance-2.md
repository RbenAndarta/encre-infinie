# Atelier — séance 2 — 29/09 (23:10 →)

> Ordre VALIDÉ par Reda (29/09, 23:00, `docs/plan-v1-testeurs.md` § Atelier) : (1) A28 tap invisible ;
> (2) build de l'atelier refait ; (3) charge A31/A32 + CAUSE de A30 ; (4) A36 + P1 vol à la Google Earth +
> précuisson + P4 bis ; (5) A34 ; (6) A35 rejoué hors pilotage ; (7) P2 rejeu animé.

## Point 0 — 23:10 → 23:30 : A28 lancé, et la CAUSE de A30 trouvée

- **A28** confié à l'implémenteur (arbre principal) : réparer l'ÉCHANTILLONNAGE (échantillon de plateau dont le
  poids s'annule quand les points naturels le couvrent, pression rendue à 2 points), neutre au bit sur les traits
  denses ; nouveau banc du RUBAN VIF frame par frame (11 brosses × 3 vitesses × 3 formes), dont la contre-preuve
  exigée est que le premier jet refusé le fasse rougir.
- **A30 — cause établie** (Reda : « pourquoi c'est arrivé ? est-ce la puissance de mon Mac ? ») :
  - *Journal unifié de macOS, séance 1* : à 21:18:37, « Google Chrome Helper (GPU) has created 8192 IOSurfaces out
    of a limit of 16384 », 12 288 à 21:18:41 (« possible leak? »), puis dès 21:18:45 « IOSurface creation failed
    … likely per client IOSurface limit of 16384 reached », toutes les 3-4 s.
  - *Reproduction fidèle* (build de HEAD servi à part, Chrome VISIBLE, document de 20:09 + renvoi des 21 065 traits
    de la passe peintre par l'API) : contexte perdu à la seconde où l'app a créé **16 288 textures WebGL** (aucune
    détruite) ; restauré, re-téléversé, re-perdu ~8 s plus tard — six fois : le cycle de la séance 1.
  - *Micro-test de plateforme, hors app* : 20 000 textures WebGL2 envoyées depuis des canvas 2×2 → perte après
    ~16 500 ; les mêmes depuis des octets bruts → aucune perte. Chrome/macOS adosse chaque texture issue d'un
    CANVAS à une IOSurface, limitée à 16 384 par processus.
  - *Dans l'app* : `textureFor(color)` crée un canvas 2×2 + une texture PAR COULEUR DISTINCTE, en cache à vie. La
    passe peintre = une couleur par trait (40 641 couleurs / 41 457 traits). Mêmes risques en usage ordinaire :
    dynamique de couleur (une couleur par trait) et couleur à la pression du ruban vif (une texture par frame).
  - **Réponse à Reda : ce n'est pas la puissance du Mac** — c'est une limite FIXE de macOS (la même sur un Mac
    Studio), et c'est l'app qui la franchissait. Cure : une couleur n'est plus une texture (teinte sur une texture
    blanche unique) → confiée à un second implémenteur, dans un worktree isolé, avec un banc « peinture dense » au
    vrai GPU (témoin HEAD rouge exigé).
  - Au passage : 47 000 puis 188 000 tampons GPU créés et jamais détruits par l'app (un `MeshSimple` par lot de
    couleur dans la cuisson des tuiles, repris seulement par le GC de Pixi après 60 s) → tranche de charge A31 ; et
    après une restauration, « useProgram: program not valid » + `TypeError … 'location'` → à instruire.
  - Fausse alerte éliminée d'abord : ma première « perte » à 1 s venait du canvas de TEST de Pixi
    (`isWebGLSupported` fait `loseContext()` sur le sien) — l'écouteur ne doit viser que le canvas de l'app.
- Outils (scratchpad de la session, hors dépôt) : `repro-a30.mjs` (compteurs WebGL, pertes, RSS du GPU,
  `ENVOI=1` rejoue la passe peintre), `micro-iosurface.mjs`.

## Point 1 — 30/09, 00:00 → 02:10 : Reda donne le lead (mandat autonome), la carte complète, trois tranches livrées

- **Mandat** (Reda, 00:15 → 01:10) : « déroule tout sans moi, jusqu'à plus de bug », « prends le lead, finalise-moi cette
  application », « la puissance de Procreate avec du vectoriel en zoom infini », « ajoute tout, sauf l'Animation et la
  3D » ; peinture réaliste à vitesse de main ; UI/UX au plus près de Procreate ; pot de peinture (geste Procreate), outil
  dégradé, brosses à importer et créer, bord doux et opacité à la pression. Écrit dans `mandat-autonome.md` ; `/goal`
  lancé sur la « Définition de la V1 » (7 critères) de `feuille-de-route-finalisation.md`.
- **Outillage** : push GitHub à chaque commit (hook post-commit, journal `.git/push-auto.log` — la sauvegarde s'était
  arrêtée le 02/08, 306 commits) ; compaction à 400 000 tokens + hook de reprise après compaction ; worktrees d'agents
  tirés de HEAD (`worktree.baseRef: head`) ; effort xhigh ; le pilote de l'atelier dessine à la CINÉMATIQUE D'UNE MAIN
  (profil en cloche, ralenti dans les courbes, stylet 240 Hz, 900-2 200 px/s).
- **La carte** : comparatif Procreate refait au code (5 zones), relevé EXHAUSTIF des 113 pages du manuel (~870 fonctions :
  technique, usage, effet des réglages, visuel), 4 études UI/UX page par page (captures Procreate contre Encre), 71 écarts
  hors plan (`ecarts-v1.md`), specs du moteur de brosses (voie D : couverture analytique par cellules disjointes ; voie H :
  lecteurs de fond ; arbitrage : spike GPU D0′ d'abord, pas de fenêtre d'ordre dans les shaders) et du pot de peinture +
  outil dégradé (frontière sous l'encre, objet « aplat » à peinture unie ou dégradée).
- **Livré, gardé, poussé** : A30 (32b94b2, la cause et la cure), interface P0 (5952c4c), A34 (00e1ac6).
- **En cours à 02:10** : A28 (3e jet option b, filet de gomme demandé par la garde : un tap fini ne doit pas être avalé en
  entier par la gomme ; « Simplifier » ne doit plus l'effacer), A31 (cuisson des tuiles en une passe), D0′ (spike GPU du
  trait doux), bout gomme de la Wacom (P0).

## Point 2 — 30/09, 02:10 → 05:20 : sept tranches gardées et poussées, et le moteur de brosses change de forme

- **Le spike du trait doux (D0′) est ROUGE sur le temps, vert sur l'exactitude** : 0,004/255 contre l'oracle, mais
  38 ms par écran à profondeur 6 sur l'Air M2 (seuil 8 ms), dominé par les lectures de texture. Arbitrage (§ 6 ter de
  `docs/moteur-brosses/spec.md`, 9cd89a6) : **D devient un CUISEUR** — le trait vif se rend par D à chaque frame, les
  traits doux posés se cuisent dans des TUILES DE CALQUE (composite ordonné sous masque binaire, append incrémental,
  résolution adaptative). Le zoom infini est gardé, le modèle aussi ; prix nommé pour le ressenti de Reda : une
  couture possible des rubans sous le masque entre deux paliers, une mise au point de 100-250 ms. Spike archivé sur
  la branche `spike-d0-couverture`.
- **Livré, gardé, poussé** :
  - A31 (297623f) — la cuisson d'une tuile en UNE passe : une peinture dense s'affiche en 0,8 s au dézoom (10 à 37 s
    avant, parfois jamais), pic des lots 1 Mo (232 Mo) ;
  - bout gomme du stylet Wacom (fd521eb) — retourner le stylet gomme, sans voler la navigation ni le texte ; au
    passage, une gomme « tous les calques » interrompue n'effaçait qu'un calque ;
  - A9 (2e947cd) — l'aimant d'une sélection en zoom profond ;
  - A32 (4108383) — une gomme en vue lointaine ne perce plus les calques du dessous (le « trou BOJA » de la séance 1) ;
  - A28 (e96610d) — un tap laisse une touche, et ni la gomme, ni le lasso, ni la lame, ni les Ciseaux ne l'avalent.
- **Méthode** : chaque tranche passe par une garde qui MESURE (transcriptions en Node, sondes au navigateur) ; elle a
  bloqué 9 fois cette nuit sur des défauts réels (Espace + bout gomme qui gommait, cas miroir de la fusion,
  visibilité, cible masquée d'un brouillon, filet trop large…). Le scratchpad est PARTAGÉ entre agents : une collision
  de builds à 03:32 → chaque agent a son sous-dossier et vérifie le hash du bundle servi.
- **Constats nouveaux** : A39 (bulbe de départ tranché), A40 (une bande de gomme migre à la fusion), A41 (aperçu de la
  gomme « tous les calques »), A42 (lasso inerte à ×10²⁰), A43 (saut de zoom hors bande), A44 (la tuile ment sur
  l'écrêtage, l'Alpha Lock, l'opacité, les effets), A46 (messages de la lame sur un tap d'un point).
- **En cours à 05:20** : fusion vers le bas (passe 4 chez la garde : règle symétrique opacité / mode / visibilité,
  refus nommés, brouillons de l'IA), B13+B16 (transformations en zoom profond), A44 (écrêtage et Alpha Lock en tuiles).

## Point 3 — 30/09, 05:20 → 07:25 : la fusion, l'écrêtage lointain, la fin de trait, et le pot de peinture commence

- **Livré, gardé, poussé** :
  - « Fusionner vers le bas » (49d184a) — le dessin ne change plus en silence : fusion seulement quand elle est EXACTE
    (règle symétrique opacité / mode / visibilité), sinon un refus qui nomme le calque et le geste ; les brouillons de
    l'IA « dessinent dans la cible » ; 4 passes de garde (cas miroir, visibilité, cible masquée d'un brouillon) ;
  - A44, 1re moitié (9a5fefa) — en vue lointaine, l'écrêtage et l'Alpha Lock sont exacts (stencil de la cible à
    profondeur, époque des chaînes d'écrêtage) ; restent l'opacité et la fusion sur de l'encre et les effets, qui
    rejoignent les tuiles de calque du moteur de brosses (D3′) ;
  - A37 (d69db62) — une fin de trait ne regonfle plus au lever : cause unique et mesurée, `e.pressure || 0.5` qui
    changeait la pression NULLE du lever en 0,5 (queue de poisson au Fusain, nœud papillon au Surligneur) ; les
    autres pistes mesurées sans effet ; un seul lecteur de pression dans toute l'app ; banc:harmonie à la
    cinématique d'une main, 56 KO → 0 ; les documents existants ne changent pas ;
  - pot de peinture T0 + T1 (8f8a997) — le noyau de détection des zones fermées (masque depuis le document,
    fermeture des trous, frontière sous le milieu de l'encre), pur et testé contre une encre analytique ; pas encore
    branché.
- **Constats nouveaux** : A47 (la tuile rebouche une coupe étroite), A48 (meshes écrêtés sur les tuiles), A49
  (trait à loupe qui saute pendant une poignée), A50 (boucle de recuisson au-delà de 32 étages), A51 (bouton de côté
  du stylet tenu en survol : le trait continue).
- **En cours à 07:25** : D1 (l'Aérographe, premier trait doux), A38a (départ du trait sans corde et lissage par le
  temps, réservé aux nouveaux traits), B13+B16 (transformations en zoom profond, blocage du toast « à cheval »
  corrigé), lot P0 d'interface (focus du texte, Entrée dans les menus, pincement au-dessus d'un panneau). Le Mac est
  très chargé (6 à 10) : quatre implémenteurs au plus en même temps.

## Point 4 — 30/09, 07:25 → 17:15 : le zoom profond ne plante plus, l'Aérographe, et la barre de sélection rend le geste

- **Livré, gardé, poussé** (chaque tranche : garde bloquante jusqu'à RAS, banc rouge sur la base → vert patché) :
  - B13 + B16 (b923503) — les TRANSFORMATIONS en zoom profond : cadre, poignées, rotation, échelle, bulle d'angle,
    « Recentrer » et découpe au lasso à ×10¹², ×10²⁰ et depuis un nœud ancêtre ; le toast « à cheval » ne bloque plus ;
  - spec du calque-image (8c4cf6e) — une image est un OBJET du document (genre « image », union partagée avec l'aplat
    du pot de peinture), dix tranches T0-T9 ;
  - lot P0 d'interface (6833c5b) — le texte tapé va à la boîte (A27), Entrée et Espace ouvrent les menus avec un anneau
    de focus visible, un pincement au-dessus d'un panneau ne zoome plus la page ;
  - A52 + A42 (7c6631d) — un lasso ne fait plus PLANTER la page au zoom (frontière pointillée rognée à la vue) et
    sélectionne à ×10²⁰ ; une GARDE DU TRACÉ commune naît (`src/trace.ts` : point traçable, rognage de segment et de
    polygone) ;
  - D1 (942e41a) — l'AÉROGRAPHE, premier trait DOUX : bord doux à dureté réglable, couverture analytique exacte
    (≤ 0,5/255 contre l'oracle), trait vif identique au trait posé au pixel ; derrière la préférence « Expérimental »
    tant que les tuiles de calque (D3′) ne sont pas là — 50 grands traits doux coûtent 21-25 ms au remplissage, rouge
    ASSUMÉ et nommé ;
  - U11 (3722387) — la barre de sélection ne vole plus le geste : une paume posée sur « Annuler » pendant un trait ne
    l'annule plus ; la barre se replie en pastille « S ▴ » quand elle couvrirait la sélection ;
  - A53 (a) (f14b041) — TOUS les overlays d'outil bornés de ×1 à ×10³⁰⁸ : le masque d'effet peint ne fait plus exploser
    la mémoire (+818 Mo avant), une grille de guides ne FIGE plus la page au-delà de ×10¹⁶ (A54), le cadre et le texte
    n'envoient plus 10³⁰⁸ px ni de NaN au rendu ; A53 (b) (3d3fd37) — le TEXTE vit dans les unités du nœud de la
    caméra : à ×10²⁰ la boîte naît sous la pointe et pose ses lettres là où elle les montrait.
- **Hors code** : l'écran blanc vu par Reda sur 5173 était le serveur de dev qui rechargeait son onglet à chaque
  édition d'un agent dans `.claude/worktrees/` — corrigé (650e4d5, le serveur ne surveille plus que le projet).
- **Constats nouveaux** : A52, A53, A54 (trois plantages de la même classe — un overlay tracé en pixels d'écran non
  bornés — tous fermés), A46 (lame et tap d'un point), A49 (trait à loupe pendant une poignée), A50 (recuisson au-delà
  de 32 étages).
- **Refusé en route** : A38a SEUL (départ sans corde) — ses débuts de trait étaient plus laids à ×6 ; exigé la
  géométrie v2 COMPLÈTE (lissage par le temps + rampe de départ bornée + raccords), en cours.
- **En cours à 17:15** : A38 géométrie v2 (reprise des défauts de garde : éclats, rampe à 240 Hz, Ruler Snap), A36 vol
  entre repères (sous-couche : multiplier qui noircissait et calques translucides doublés, corrigés en cours), barre du
  haut et HUD de vue (écriture DOM bornée, libellé des lots), spec de l'outil Dégradé. Trois à quatre agents au plus :
  la limite est la mémoire de l'Air (swap 2 Go sur 3), pas l'usage.

## Point 5 — 30/09 17:15 → 01/10 14:00 : vingt tranches, le pot de peinture et l'image entrent au document, et un bug de Reda

- **Livré, gardé, poussé** (garde bloquante jusqu'à RAS, souvent deux ou trois passes ; banc rouge → vert ; un commit
  par tranche) :
  - spec de l'outil DÉGRADÉ (d76aa5b) — une peinture de l'aplat, 11 tranches G0-G9, 15 questions de goût ;
  - barre du haut dans l'ordre de Procreate + HUD de vue + notification d'historique nommée (2db2692) ;
  - A38 géométrie v2 des traits neufs (acc00a5) — départ sans corde ni bulbe, arrondis sans crans ; le remède (a′)
    choisi par moi a été REFUSÉ par la garde (encre qui apparaissait au lever), leçon n°184 ;
  - garde-fou des bancs (ac62ae8) — harnais et pilote refusent 5173 et 4180 ;
  - A36 + P1 + P4 bis, le VOL entre repères à la Google Earth (8d1729e), puis A59 + A56, fin de plongée sans papier
    (75b4deb) ;
  - restauration WebGL (f61d2cc) — plus d'écran noir figé ; A57, le FILET du ticker (cda1f31) ;
  - ColorDrop T2, le genre « aplat » (d046684), et T3, son rendu (5e5a0d0) ;
  - D2, la pression règle l'opacité des traits doux (ff16cec) ;
  - L1, la bibliothèque de brosses vivante (5472663) ; L2a, partager ses brosses (d3ec6df) ; L2a-bis, fichier hostile
    et import tout-ou-rien (731579c) ;
  - A40, la gomme ne migre plus à la fusion — planchers et ères (632bc71) ;
  - calque-image T0 + T1, le magasin d'images (f10d882), puis T2, l'image dans le document (435d043) ;
  - A41, l'aperçu de la gomme « tous les calques » (b535093) ;
  - **A68, signalé par Reda sur l'aperçu** (580c735) — un marqueur translucide devenait NOIR au-delà de ×748 :
    régression du 19/08 (la loupe), mesh de loupe qui ne dédupliquait pas son encre ; corrigé, banc de plongée neuf.
- **Reda** : a demandé « aucune fenêtre Chrome au premier plan » (tous les bancs en headless, mémoire
  reda-chrome-jamais-premier-plan) ; a vu un aperçu du dernier commit sur 4190 (ouvert puis refermé à sa demande) ;
  testera en fin de V1. Coupures : deux limites d'usage (« reprends ») et une coupure réseau — aucun travail perdu.
- **Constats nouveaux** : A55-A71 (dont A60 export legacy d'une vue dense, A62 Alpha Lock qui migre à la fusion, A64
  trait verrouillé, A65 calque supprimé en plein geste, A67 importeur .encre hostile, A69 trait ancien sous loupe
  caché par un translucide récent, A70 partie linéaire d'une image loin de l'origine).
- **Leçons** : 183 à 195.
- **En cours à 14:00 (avant la pause demandée par Reda)** : D3′a, tuiles de calque des traits doux (en garde) ; le
  correctif d'un bug ancien de D1 (encre opaque qui disparaît sous un trait d'Aérographe en chemin direct) ; ColorDrop
  T4, le GESTE du pot de peinture (correction des remplissages imbriqués invisibles) ; A69.
