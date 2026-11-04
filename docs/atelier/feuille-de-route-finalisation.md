# Feuille de route de FINALISATION — vivante (Reda, 30/09)

> Mandat : `mandat-autonome.md`. Reda : « prends le lead, sois autonome, finalise-moi cette application — pas
> aujourd'hui, mais avance au maximum ; code sans fin sauf si tu estimes que l'app est terminée pour une vraie V1 ».
> Cette page est la liste EXHAUSTIVE de ce qui reste ; Claude la tient à jour (case cochée = committé avec garde
> RAS + banc rouge→vert + poussé ; commit cité). Ordre : ce que Reda RESSENT comme cassé, puis la sensation du
> trait, puis la parité Procreate par valeur pour un artiste. Sources : comparatif REFAIT le 30/09
> (`docs/comparatif-procreate.md` + `docs/comparatif-procreate-2026-09/`), étude UI/UX page par page
> (`docs/ui-procreate/`), registres de l'atelier (`constats.md`, `manques.md`, `ux.md`).

> **ÉTAT AU 04/11 : voir `docs/atelier/inventaire-v1.md`** (livré depuis le 02/10, ce qui manque à la V1 « testeurs »,
> ordre proposé). Les cases de P6 Calques, Couleurs, Bibliothèque, Studio et carré-pipette sont cochées ; le reste de
> cette feuille n'a pas été re-trié ligne à ligne (le tri des registres est l'étape 1 de l'inventaire).

## ⚑ DÉCISION DE REDA (02/10, ~06:30) — V1 PUIS V1.1, ET LE PÉRIMÈTRE DE CETTE SESSION

« Ok pour V1 puis V1.1 — on fait 1 et 7, puis le reste sur une prochaine session, tu reprendras le mandat autonome. »
- **V1 (testeurs)** = la proposition du 02/10 : bugs ressentis fermés (P0), trait irréprochable (P1), pot de peinture
  (P3, ColorDrop T4-T9), outil Dégradé (P3, G0-G9), calque-image (P4), pages d'interface principales (P6). **V1.1** =
  le reste de « tout Procreate sauf Animation/3D » (rendu des brosses P2 au-delà de D3′, P5, P6 bis, catalogue d'usine…).
  La frontière fine se relit avec Reda à la fin de la V1.
- **Cette session** = **bloc 1 (P0, bugs ressentis)** + **bloc 7 (P6, UI page par page)** ; les trois tranches déjà en
  vol au moment de la décision (A74c, ColorDrop T4, D3′a) sont terminées. **Prochaine session** : mandat autonome sur
  le reste de la V1, puis la V1.1.

## Définition de la V1 « produit final » — les critères qui disent « terminé »

La V1 est terminée quand TOUS ces critères sont vrais (chacun prouvé par un banc, une capture ou une œuvre) :

1. **Aucun bug ressenti ouvert** : P0 entièrement coché ; `constats.md` sans BLOQUANT ni MAJEUR ouvert.
2. **Le trait** : encre sous la pointe dès la 1re image, jamais d'encre fantôme, fins de trait et courbes sans
   saccade (bancs A28, ruban vif, A37, A38 verts) ; 60 i/s en dessinant sur le MacBook Air 8 Go avec 20 calques.
3. **La puissance de Procreate en vectoriel, TOUT sauf l'Animation et la 3D** : bibliothèque de brosses vivante
   (familles, créer, dupliquer, importer `.brush`), bord doux, opacité et flow à la pression selon la brosse, grain,
   doigt, Wet Mix, pot de peinture (geste Procreate), outil dégradé, calque-image pour calquer, presse-papiers, texte
   plein, masque de calque, Warp, Liquify, Clone — chaque fonction du relevé exhaustif des 113 pages faite (ou
   impossible sur le web, avec son équivalent écrit).
4. **L'interface de Procreate** : chaque page refaite selon `docs/ui-procreate/`, captures avant/après.
5. **La robustesse** : 30 minutes de peinture dense sans perte de contexte ; export `.encre` d'un gros document
   réussi hors pilotage ; aucune perte de données (bancs de sûreté verts).
6. **La preuve par l'œuvre** : au moins deux peintures réalistes faites dans l'app à vitesse de main, avec calques,
   transformations et une plongée en zoom profond (repères), et leurs timelapses.
7. **Le dossier pour Reda** : ce qui a changé, les arbitrages de goût appliqués par défaut, ses 10 minutes de
   ressenti. Le merge sur `main` et la mise en ligne restent SA décision.

## Périmètre (DÉCISION DE REDA, 30/09 01:10 : « ajoute tout, sauf l'Animation et la 3D »)

Reportés à une version supérieure : **Animation** et **Peinture 3D / Materials** — non codés en V1. TOUT le reste de
Procreate est dans la V1, adapté au web et au vectoriel (Wet Mix, grain Moving, doigt, CMYK/ICC, PWA, survol du
stylet, FacePaint, diffusion, outils à ancres…) ; ce qu'aucune API web ne permet (squeeze, Scribble, widgets) est
noté avec son meilleur équivalent. Détail : `docs/comparatif-procreate.md` § 4.

## P-1 — Connaître l'écart (30/09)

- [x] Comparatif Procreate refait au code, 5 zones (`docs/comparatif-procreate-2026-09/`), synthèse
      `docs/comparatif-procreate.md`, ancien archivé
- [x] Étude UI/UX page par page, captures Procreate contre captures Encre (`docs/ui-procreate/1…4`, outil
      `bancs/atelier/visite-ui.mjs`) → section P6
- [x] Relevé EXHAUSTIF des 113 pages du manuel en ligne (technique, usage, effet des réglages, visuel, images —
      `docs/procreate-handbook/referentiel/1…4`), croisé avec le code et les plans → `ecarts-v1.md`, versé ci-dessous

## P0 — Les bugs ressentis (séance 2, en cours)

- [x] A28 — un tap laisse une touche (e96610d : échantillon de plateau dans le profil brut, ruban vif ≡ HEAD, filets
      de la gomme / du lasso / de la lame, Ciseaux ; 4 jets refusés par la garde avant le RAS)
- [ ] A39 — la lame et le lasso tranchent le BULBE de départ des traits effilés (préexistant, même cause que A38) ;
      A46 — messages de la lame sur un tap d'un point (dette de message, résultat juste)
- [x] A30 — perte du contexte WebGL : CAUSE = une texture par couleur (limite IOSurface 16 384 de macOS) ; cure
      « une couleur n'est plus une texture » (32b94b2 : 0 perte en 240 s de peinture dense, 17 textures max)
- [x] A31 — charge : cuisson d'une tuile en UNE passe (297623f : couleur et grain par sommet, tri (calque, order), un
      seul lot réutilisé ; couverture ×1 d'une peinture dense 0,8 s au lieu de 10-37 s, pic des lots 1,06 Mo au lieu
      de 232) — suites : génération et rendu en deux appels (120 Hz), appel isolé à 729-789 ms sous charge à trancher
- [x] A32 — gomme en vue lointaine qui perçait TOUS les calques du dessous (4108383 : profondeur sans couleur, en tête
      de la plage de son calque ; le calque masqué n'y était pour rien)
- [x] A44 (1re moitié) — écrêtage et Alpha Lock EXACTS dans les tuiles (9a5fefa : stencil de la cible à profondeur,
      époque des chaînes ; banc:tuiles-calques 16 KO → 0) ; suites d'A32 incluses (unorm16, rang dense)
- [ ] A44 (2e moitié) — opacité de calque et Multiplier sur de l'encre, effets absents des tuiles → tuiles de calque,
      avec D3′ ; latence : une tuile à P plages à stencil coûte ~3P appels de cuisson
- [ ] A47 — la tuile rebouche une coupe plus étroite que deux rayons ; A48 — meshes d'un calque écrêté posés sur les
      tuiles sans écrêtage ; A49 — trait à loupe qui saute pendant une poignée ; A50 — `retessPreview` en boucle au-delà
      de 32 étages
- [x] Suites A32 (R1-R4 : unorm16, rang dense, calques masqués) — dans 9a5fefa ; A45 (legacy : gomme pixel inerte de près mais appliquée par les tuiles) reste ouvert
- [x] Erreur après restauration du contexte (f61d2cc : synchros d'uniformes de Pixi purgées ; plus d'écran noir figé à
      une 2e perte ni d'encre invisible) — à rejouer au vrai GPU
- [x] A57 — une exception dans une frame ne fige plus l'écran (filet du ticker, pile de filtres refermée)
- [ ] A58 — bancs sourds à la console
- [x] A36 + P1 + P4 bis — vol entre repères à la Google Earth (8d1729e : trous 81,5 % → 3,2 %, précuisson, jamais de
      tuile sous un chunk) ; cadence (phase T) à mesurer en Chrome fenêtré sur l'Air
- [x] A59 + A56 — fin de plongée sans papier (vue de bascule précuite, fondu selon l'état réel de la pile) ; couverture des
      tuiles juste au dézoom direct, au démarrage et après un vidage (commit « A59 + A56 »)
      **RESSENTI DE REDA (01/10 soir, son 5173) : « les changements de repère sont parfaits »** — vol validé
- [ ] A55 — vues lentes de la signature ; A60 — export legacy d'un cadre dense ; A61 — banc persistance-profonde instable
- [x] A34 — flou / Lueur / flou de mouvement réglés en zoom profond (00e1ac6 : rayon écran, stocké en monde)
- [ ] A34b — bruit (échelle), trame (taille), glitch (bloc, zoom) : même classe, planchers en unités monde dans leurs
      passes ; + zone morte avant le premier cran d'une valeur rouverte ; `fxSignature` en flottants exacts (fusion
      refusée) ; foyerX/foyerY bornés à ±360 à la relecture ; angle du flou de mouvement sous rotation
- [x] A9 — accrochage (magnétisme) d'une sélection en zoom profond (2e947cd : lignes, seuil et guides dans les unités du
      nœud de la sélection ; banc:snap-profond HEAD 15 KO → 0)
- [x] B13 + B16 — transformations en zoom profond (commit « B13 + B16 » : cadre, poignées, rotation, échelle, découpe,
      Recentrer jusqu'à ×10²⁰ ; banc:transform-profond 47 KO → 0)
- [x] A52 + A42 — plus de plantage au zoom après un lasso, lasso actif à ×10²⁰ (commit « A52 + A42 » : garde du tracé,
      unités du nœud ; banc:lasso-profond 20 KO → 0)
- [x] A53 — tous les overlays d'outil bornés de ×1 à ×10³⁰⁸ (f14b041 : masque d'effet, grille de guides qui figeait la
      page — A54 —, cadre, texte) ; texte dans les unités du nœud (3d3fd37) ; guides et masque encore en unités de racine
      (bornés, mais placés à la racine en profondeur : dette)
- [x] A42 (dans A52) ; A43 — saut de zoom direct hors bande (avec A36) reste ouvert
- [x] A68 — un translucide ne noircit plus au zoom (signalé par Reda, régression du 19/08 ; commit « A68 ») ; reste A69
      (trait ancien sous loupe caché par un translucide récent ; translucide glissé qui fonce)
- [x] A40 — la gomme ne migre plus à la fusion (commit « A40 » : planchers et ères, Arranger qui recale ou refuse) ;
      restent A62 (Alpha Lock qui migre), A63 (frange), le filet d'ère bavard à deux planchers
- [ ] A35 — export `.encre` d'un gros document rejoué hors pilotage
- [ ] Grain : il peint la couleur du PAPIER à alpha plein (`grain.ts:461`) — sur une encre posée, il montre le
      papier au lieu de l'encre du dessous
- [x] **Bout gomme du stylet Wacom** (fd521eb) : retourner le stylet gomme, au trait comme au pixel, sans voler la
      navigation, le Texte, les Guides ni une sélection vivante (refus nommé) ; efface le masque d'ajustement ; une
      gomme « tous les calques » interrompue efface comme au relâché — à vérifier sur la vraie Wacom de Reda
- [x] A41 — l'aperçu de la gomme pixel « tous les calques » creuse toute la portée (commit « A41 ») ; restent A64-A66
- [x] **« Fusionner vers le bas »** ne change plus le dessin en silence (règle symétrique opacité / mode / visibilité,
      refus nommés, brouillons de l'IA qui « dessinent dans la cible » ; banc:fusion-bas HEAD 21 KO → 0) — 49d184a ; « Aplatir en image » (exact comme Procreate) viendra avec le calque-image (P4)
- [ ] Lot UX de la séance 1 : A21, A23-A27, A29, A33, U10-U14
- [x] **Reprise du 01-02/10** (chacun garde RAS + banc rouge → vert + poussé) : depthMask D1 (c717d75 — l'Aérographe ne
      fait plus disparaître l'encre opaque), A75 (67c8fb9 — plus d'avertissements Pixi « aUV »), A76 (a2620b4 — la 1re
      frame d'un trait grainé n'est plus blanche), A69 (de436de — un trait sous loupe ou glissé garde sa place parmi les
      translucides), A79 (5f4fdfd) + A81 (7a5c7d2 — plus de reconstruction du dessin à chaque frame au repos, sélection et
      gomme), **A74 (db1a129 — la symétrie fonctionne en zoom profond, constat de Reda)** ; en cours : A74c (finitions),
      ColorDrop T4, D3′a ; ouverts : A74b (perspective profonde), A77 (inventaire « outil en racine »), A78, A80

## P1 — La sensation du trait (Reda : « pas harmonieux », « des saccades »)

- [x] **A37** — fin de trait saccadée à la pression : cause = `e.pressure || 0.5` au lever (commit « A37 », `pressionDe`,
      banc:harmonie 56 KO → 0) ; à vérifier sur la Wacom de Reda (overlay `d`)
- [x] **A38** — saccades sur les arrondis (acc00a5, géométrie v2 des traits neufs : départ 435 → 18 crans, arrondis
      1 866 → 0, anciens traits au bit) ; dettes nommées A38-fermeture-vif, A38a-calage-240Hz, A38-fuseau-depart (choix
      au dossier de Reda), A38a-60Hz ; coût mémoire des chunks +19-27 % à confirmer par perf() sur l'Air
- [ ] Encre sous la pointe dès la 1re image (aujourd'hui ~4 images invisibles au début d'un trait effilé) sans
      jamais d'encre fantôme — refonte de l'échantillonnage (notre propre lissage, sans le saut de perfect-freehand)
- [ ] Lissage de la PRESSION, contour de pointe au survol (toutes brosses), saisie numérique des curseurs,
      « Annuler » du Studio, bornes de taille/opacité réglables, plume biseautée orientée (calligraphie)

## P2 — Le rendu des brosses à la Procreate (chantier majeur, architecture d'abord)

> Le mur : un trait est un RUBAN d'une seule opacité. Trois voies (`comparatif-procreate.md` § 3) : (A) attributs
> par sommet (u, v, alpha), (B) tampons instanciés procéduraux, (C) patchs raster pour le doigt / la peinture
> humide. Spec + arbitrage AVANT tout code ; aucun document existant ne doit changer d'aspect sans accord de Reda.

- [x] Spec et arbitrage d'architecture (`docs/moteur-brosses/spec.md` § 6, 6 bis, 6 ter) : voie D (couverture
      analytique par cellules disjointes, oracle exact), lecteurs de fond H ; spike GPU D0′ du 30/09 : exact
      (0,004/255) mais 38 ms/écran à profondeur 6 sur l'Air M2 → **D devient un CUISEUR** (vif par frame, posé en
      TUILES DE CALQUE à composite ordonné sous masque binaire). Ordre : D1 → D2 → D3′ → H1 → H2 → D4 → D5 → D6
- [x] D1 — l'Aérographe, premier trait DOUX (commit « D1 ») : couverture analytique exacte (≤ 0,5/255 contre l'oracle dans
      Pixi, jusqu'à ×10⁶), vif ≡ posé au pixel, dureté réglable, symétrie ; derrière la préférence « Expérimental » tant que
      D3′ n'est pas là (remplissage de 50 grands doux : 21-25 ms au p95, rouge ASSUMÉ)
- [x] D2 — pression / vitesse → OPACITÉ, fondus, atténuation (ff16cec ; inclinaison et flow restent à faire avec D3′)
- [ ] D3′ (tuiles de calque : absorbe le
      sas, fait tomber le rouge du remplissage, porte A44 2e moitié) → H1/H2 (doigt, Wet Mix) → D4-D6
- [ ] Grain à toute opacité (M3), grain « mobile » ; Shape (source, rotation, scatter, count, roundness)
- [ ] Rendering : flow, glaze, bords humides, mode de fusion par trait ; Dual Brush
- [ ] Doigt / estompe (M4) ; peinture humide (Wet Mix : dilution, charge, attaque, tirage, grade, flou) ; grain
      « Moving » ; pointes-image complètes
- [x] L1 — bibliothèque vivante, le MODÈLE (commit « L1 ») : brosses perso (dupliquer, renommer, supprimer en deux temps),
      familles, Récentes (8), base à part `encre-brosses`, aucun trait ne relit sa brosse ; reste en P6 : deux colonnes,
      épingler, recherche, réordonner, vignettes rendues ; L2 : import `.brush`, `.encrebrosse`
- [ ] **Bibliothèque vivante** : familles (sets), créer / dupliquer / renommer / supprimer / réordonner, récents,
      épinglés, recherche, vignettes de trait RENDUES (fin de `BrushKind` liste fermée)
- [x] L2a — partager ses brosses (commit « L2a ») : export/import `.encrebrosse(s)`, glisser-déposer, façade par nom ;
      L2a-bis FAIT (import en une transaction, verrou de geste, chaînes du fichier bornées) ; reste A67 (importeur `.encre`)
- [ ] **Import / export de brosses** : format maison + lecture des `.brush` / `.brushset` Procreate (forme,
      grain, réglages principaux), créer une brosse depuis une image, glisser-déposer
- [ ] ~20 brosses d'usine de qualité (croquis, encrage, peinture, aérographe, textures, artistique)

## P3 — Remplissage et couleur

- [x] ColorDrop T0 + T1 — le noyau de détection (commit « Pot de peinture (ColorDrop) T0 + T1 ») ; suite : T2 (genre « aplat » dans le document), T3 (rendu), T4 (le geste), T5-T9
- [x] ColorDrop T3 — le RENDU de l'aplat (commit « ColorDrop T3 » : triangulation en cache, chunks, loupe f64, tuiles, PNG,
      vignettes, vol ; coût nul sans aplat) ; dette T4 : +1 ms par pas de collecte de tuile dès qu'un aplat existe →
      collecte plate + aplats de la tuile depuis une liste par nœud au-delà du plafond ; triangulation au Worker
- [x] ColorDrop T2 — le genre « aplat » dans le document (commit « ColorDrop T2 » : union TraitRec | AplatRec, UNE montée de
      version pour aplats + images + dégradés, refus « version plus récente », montée bloquée bornée et dite) ; AVANT T4 :
      borner copierBase et la source du secours, message de borne sans cause affirmée + « la base répond de nouveau »,
      état persistant quand les aplats ne sont pas écrits (refus non bloqué), l'outil appelle `preparerGenres()`
- [ ] **Pot de peinture / ColorDrop** (M2) : glisser la pastille dans une zone fermée, seuil réglable,
      « continuer à remplir », calque courant ou référence, en zoom profond (options : flood raster + vectorisation,
      booléens de chemins, hybride — `4-couleurs-…md` § Remplissage) ; SwatchDrop
- [x] Spec du Dégradé (`docs/degrade/spec.md`, 30/09) : une PEINTURE de l'aplat (pas un genre), repère affine, un mesh
      par dégradé à arrêts en uniformes, évaluation ancrée en zoom profond ; tranches G0-G9 APRÈS ColorDrop T2 ;
      15 questions de goût au dossier de Reda (emplacement, interpolation sRGB/OKLab, Alpha Lock vivant…)
- [ ] **Outil DÉGRADÉ** (Reda, 30/09) : linéaire, radial (et angulaire), arrêts de COULEUR et d'OPACITÉ, poignées
      éditables sur le canvas, dans le calque actif, dans une sélection, sous Alpha Lock (le dégradé ne se pose que
      sur l'encre existante), dans un masque de calque (fondus), en mode de fusion ; vectoriel = net à tout zoom,
      éditable après coup ; exporté en PDF/SVG comme un vrai dégradé
- [ ] Calque de RÉFÉRENCE (pour remplir sous un encrage d'un autre calque)
- [ ] Liquify, Clone (Ajustements) — à cadrer
- [ ] Couleurs : vérifier primaire/secondaire, historique, import de palettes (`.swatches`, image)

## P4 — Images : importer pour calquer

- [x] Spec du calque-image (`docs/calque-image/spec.md`, 30/09) : une image = un OBJET de `strokes[]` (genre « image »,
      union partagée avec l'aplat du pot de peinture), insérée dans un calque neuf ; visible à tout zoom (ancre f64,
      repère de texels au centre de l'écran) ; affichage plafonné à 4 096 px (original intact), 160 Mo GPU sur l'Air ;
      décodage en Worker, jamais de canvas par image (leçon n°170) ; `.encre` v2 seulement avec des images ; 10 tranches
      T0-T9 ; défaut trouvé : `copierBase` (`galerie.ts:372`) copie une liste de magasins écrite à la main
- [x] Calque-image T0 + T1 — vérifications (`docs/calque-image/t0-verifications.md`) et MAGASIN d'images (commit « calque-image
      T0 + T1 ») ; à jouer par Reda en fenêtre : `ENCRE_HEADED=1 npm run banc:t0-images` phase B, glisser-déposer, ⇧⌘4 + ⌘V
- [x] Calque-image T2 — le genre « image » dans le document (commit « calque-image T2 ») ; restent A70 (partie linéaire
      analytique), A71, et T3 (le rendu)
- [ ] **Calque-image** : insérer une photo comme vrai calque (persisté, composé, cuit en tuiles, exporté),
      transformable, opacité, verrouillable, mode de fusion — « le mur n°5 » nommé par le code, 3-4 tranches
- [ ] Glisser-déposer d'images (et de `.encre`, de polices déjà faits) ; fenêtre de référence flottante
- [ ] Calquer une photo en zoom profond (résolution de l'image vs zoom : politique à définir)

## P5 — Calques, sélections, transformations, texte, guides (éprouvés en artiste, à ×1 ET en profondeur)

- [ ] **Masque de calque** peignable (niveaux de gris) ; toucher le canvas pour choisir son calque (Layer Select) ;
      actions EN LOT (tout sélectionner, fusionner, partager)
- [ ] **La sélection comme MASQUE** : peindre, gommer, remplir, flouter DANS une sélection (aujourd'hui changer
      d'outil vide la sélection, `tools.ts:2064`) — écarts-v1 n°1 (P0, L)
- [ ] Transformer SANS sélection = tout le calque actif (aujourd'hui `V` ouvre une barre vide) — écarts-v1 n°2
- [ ] Sélectionner et transformer sur PLUSIEURS calques (principal + secondaires, groupe entier) — n°6
- [ ] QuickShape « Modifier la forme » (Edit Shape) — n°9
- [ ] Warp (maillage) ; Liquify si retenu en P3
- [ ] **Presse-papiers réel** (copier / coller / Copier tout, entre documents et depuis le système) ; miroir du
      canvas entier
- [ ] **Texte PLEIN** (M5), re-édition après « Terminé », vectorisation propre (constats #13/#18)
- [ ] Assistance aux points de fuite (perspective)
- [ ] Repères : dossiers imbriqués, tri, Présentations ; renommer sans voyager (A33)
- [ ] Galerie : dossiers / piles, sélection multiple, aperçu sans ouvrir ; import/export PSD

## P6 — UI/UX au plus près de Procreate (page par page)

> Études rendues le 30/09 (`docs/ui-procreate/1…4`, captures Procreate contre captures Encre, maquettes chiffrées à
> 1× pour 1320×840, tranches ordonnées). Arbitrages : par défaut le COMPORTEMENT DE PROCREATE (thèse de Reda),
> chacun listé pour ses 10 minutes de ressenti (`docs/ui-procreate/*` § arbitrages). Captures AVANT/APRÈS par
> `bancs/atelier/visite-ui.mjs` à chaque tranche.

- [x] **Correctifs P0 visibles** (5952c4c) : menu Ajustements en rangées, infobulles justes (7 + 5 apostrophes), Doigt
      mort masqué, toast sous la carte d'ajustement
- [x] Lot P0 d'interface, suite (commit « Lot P0 d'interface ») : A27 focus du texte, A26 consigne, Entrée/Espace dans les
      menus + anneau de focus, pincement au-dessus d'un panneau, ⏎ valide et quitte / Échap renonce (banc:ui-p0b 26 KO → 0)
- [x] U11 — la barre de sélection ne vole plus le geste (commit « U11 » : anti-vol, repli en pastille à place calculée ; banc:u11 25 KO → 0)
- [x] **Indicateur de zoom et de rotation** (commit « P6 barre du haut » : HUD de vue bridé, zoom composé en exposant ; aucun hors debug, sur un canvas qui descend à ×10¹²) ; toast
      d'annulation / rétablissement
- [x] **Bibliothèque de brosses** en deux colonnes (familles nommées | cartes nom + trait rendu), réglages rapides
      rendus à la barre latérale (repères de mémoire sur la piste, aperçu de pointe), gomme sans piège
      → FAIT (étude 1, tranches P0) : TL 93ee48b, TL2 62a987c, TS db73c99, Gomme 7799f7a ; restent repères de mémoire sur la piste et saisie numérique (inventaire-v1 § 5)
- [x] **Brush Studio** plein écran, sections à icônes, SANS prose (≈ 8 000 caractères d'explications d'ingénieur à
      retirer), réglage = libellé + capsule de valeur + curseur fin, saisie numérique, Annuler / Terminé
      → FAIT : UI-2 d1126a8 (plein écran, Annuler/Terminé), T1b-2b 9a2336c (sans prose) ; reste la saisie numérique par capsule
- [x] **Calques** : rangées ~56 px, vignettes 68×44, sous-libellé d'état au lieu des pastilles, menu d'options ancré
      au tap sur le calque actif, fusion/opacité dépliées dans la liste, gestes de liste (balayer, pincer, lot)
      → FAIT (étude 2, T1-T11) : 2f213bb, 57e67ed, 77c838e, 7950a46, 5236fa5, 8364553, d0b6405, d6ad7da, 1a4104c
- [x] **Couleurs** : panneau ~360 px, disque Ø ~296 à anneau épais, onglets en pied (icône + libellé), historique et
      palette en grilles jointives, Palettes en cartes, Valeur en cartes HSB/RVB/hexa ; **pipette** en anneau évidé
      → FAIT (étude 2) : cb5d688, 320f086, ea8a49f, 6b1fff6, 140862a, 1a4104c, 5f606ef (Companion réduit), 510f93f (pipette au maintien)
- [x] **Barre du haut** (commit « P6 barre du haut », banc:ui-barre 25 KO → 0) : 10 boutons dans l'ordre de Procreate (Galerie · Actions · Ajustements · Sélection ·
      Transformation | Brosse · Doigt · Gomme · Calques · Couleur), le reste (repères, guides, texte, ciseaux,
      cutter) rangé à sa place
- [x] Carré de la barre latérale = pipette (comme Procreate) — PAS fait par la tranche barre du haut
      → FAIT : TL2 62a987c
- [ ] **Actions** : 6 onglets à icônes (Ajouter, Canvas, Partager, Vidéo, Préférences, Aide), pages en RANGÉES
      (une action / un interrupteur / une valeur par ligne, aucun paragraphe), Infos du canvas en écran plein,
      Préférences avec sous-pages, « Pression et lissage » global, écran « Contrôles gestuels »
- [ ] **Galerie** en écran plein : vignettes sans cadre, actions au balayage, sélection multiple, piles, aperçu plein
      écran
- [ ] **Ajustements** : bande de valeur en haut, panneau de commandes en bas, croix d'actions au tap (Appliquer,
      Défaire, Aperçu, Annuler, Réinitialiser), 3 curseurs côte à côte, libellés tous en français
- [ ] **Sélection et Transformation** : barres à deux étages (modes en contrôle segmenté, puis icônes libellées),
      cadre pointillé animé, nœud de rotation carré, un seul vert ; vocabulaire aligné (Feather, remplissage)
- [ ] **Guides** : écran d'édition modal (teinte, Annuler/Terminé, 4 modes, Dessin assisté)
- [ ] **Texte** : boîte créée tout de suite, barre compagnon, feuille de style en bas (4 colonnes)
- [ ] **QuickMenu** : secteurs en pilules larges, liste d'actions élargie
- [ ] Système visuel commun (composants C1-C7 de l'étude 4, jetons du thème sombre, couleurs mesurées de Procreate :
      valider #EBA243, actif #3076F2, fonds #1E1E1E / #212121), trois niveaux de texte (22 / 14 / 11), glyphes au
      trait, aucun emoji

## P6 bis — Le reste de Procreate, adapté au web (décision du 30/09)

- [ ] CMYK et profils ICC (création de canvas, export) ; PWA installable et hors-ligne ; survol du stylet (aperçu de
      pointe) ; FacePaint et fond caméra ; diffusion en direct ; outils à ancres (Path Eraser, Join, Average,
      Reshape, formes composées) ; équivalents web de squeeze / Scribble / widgets
- [ ] **Écarts du relevé exhaustif** (`docs/procreate-handbook/referentiel/ecarts-v1.md` : 71 écarts, 4 P0 · 11 P1 ·
      56 P2), dont en P1 : catalogue de brosses d'usine au niveau de Procreate (~200 brosses en 18 familles, grains et
      formes — le contenu, la spec donnant les mécanismes) ; option « le doigt ne peint pas » ; taille/opacité au
      survol du stylet (équivalent web : touche + glisser) ; fenêtre de référence en mode Canvas (mini-carte vivante
      du canvas infini, avec pipette) ; contrôle précis sur TOUS les curseurs ; boutons latéraux du stylet
      assignables ; image de référence persistée avec le document et pivotable ; importer une image dans la Galerie =
      nouveau document ; polices du système (Local Font Access API) ; + les 5 fonctions qu'une spec repoussait
      « après la V1 » (Remplir la sélection, Recolor, ColorDrop au survol, découpe d'un aplat, Wet Mix complet) ;
      + les 56 P2 ; + les 16 équivalents web des fonctions impossibles

## P7 — Vers les testeurs (plan V1, avec Reda)

- [ ] Décisions PRODUIT de Reda : compte, abonnement / paywall, galerie publique hébergée (pas des fonctions de
      dessin)

- [ ] Étape 2 du plan : fluidité avec beaucoup de calques (composite en cache)
- [ ] Étape 3 : gel V1 (option Expérimental, sondes fermées hors dev, budget de taille)
- [ ] Étape 4 : gate réduit, merge `main` et mise en ligne protégée — **UNIQUEMENT avec le feu vert de Reda**

## Méthode (rappel)

Chaque chantier : audit → spec courte → tranches → implémenteur + garde bloquante + banc rouge→vert → commit
poussé → éprouvé EN ARTISTE dans l'atelier (cinématique de main, références web libres de droits, zoom profond)
→ journal. Un bug trouvé en peignant passe devant le reste s'il bloque la peinture. Une question de goût ou un
changement d'aspect des documents existants → noté pour les 10 minutes de ressenti de Reda, jamais tranché seul.
