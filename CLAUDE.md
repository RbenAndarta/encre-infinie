# Encre Infinie — clone web d'un canvas infini de dessin

Canvas infini pour dessiner à main levée avec zoom quasi illimité, inspiré des
comportements d'Endless Paper (réimplémentés, jamais copiés). Nom neutre
partout : **jamais « Endless Paper » dans le code ou l'UI**.

## RÈGLE N°1 — LA SENSATION D'ABORD

Le seul critère de succès : **dessiner doit être un plaisir immédiat**.
Trait sous la pointe en < 10 ms, zoom qui glisse, rien ne bloque jamais.
**Le juge de paix est le test manuel de Reda dans son navigateur** — jamais
une CI verte. On ne passe JAMAIS à l'étape suivante sans son feu vert ressenti.
Utiliser le skill `gate-etape` à chaque fin d'étape.

## Documents de référence (à la racine)

- `analyse-endlesspaper-app.md` — inventaire complet des fonctionnalités EP
  (brosses, gomme, calques, bookmarks, exports, thèmes…).
- `analyse-zoom-endlesspaper.md` — calibrage EXACT du zoom du viewer web EP.
  Chiffres clés : listener wheel natif `{passive:false, capture:true}` +
  `preventDefault` ; normalisation deltaMode + par périphérique ; facteur
  `1 − 0.0025 × delta` clampé [0,7 ; 1,3] par événement ; zoom vers le
  curseur ; lissage par interpolation exponentielle sur rAF (~90 ms).
- `ENDLESS_PAPER_RECHERCHE_COMPLETE_POUR_CLAUDE.md` — recherche complète de
  Reda. À retenir pour les étapes 2-3 : le viewer WebXP utilise une
  **hiérarchie de référentiels spatiaux** (nœuds `centerMost`, coordonnées
  locales petites par nœud, bascule parent/enfant quand le zoom local sort de
  sa plage stable) + tuiles raster à la demande ; pipeline d'encrage = ruban
  provisoire à faible latence → segmentation → LOD → index spatial →
  remplacement par la géométrie définitive → persistance en arrière-plan ;
  budget 120 Hz = 8,33 ms/frame ; « ne jamais retesseller le document entier
  à chaque frame ». ⚠️ Sa recommandation tldraw/Next.js est OBSOLÈTE :
  le brief final de Reda l'interdit explicitement.

## Architecture imposée (leçons d'une v1 qui a échoué sur la sensation)

- **Un seul canvas WebGL plein écran** (PixiJS v8), boucle rAF, 60 fps
  garantis / 120 opportunistes.
- **Zéro React/DOM dans le chemin pointeur→pixel.** Pointer events natifs sur
  le canvas. React (éventuel) uniquement pour la barre d'outils.
- **Données plates et mutables** pendant le dessin. Le trait en cours est
  rendu à CHAQUE frame depuis le buffer brut de points.
- **Terminer un trait = tesseller son outline (perfect-freehand) et
  l'AJOUTER à la scène.** Rien d'autre.
- **Culling spatial** (grille) dès l'étape 3 : on ne rend que le visible.

## Anti-patterns INTERDITS (ce qui a tué la v1)

- Canonicalisation / hash cryptographique du document dans la boucle de dessin.
- Reconstruction complète de la scène après un trait.
- React / framework UI entre le pointeur et le pixel.
- Des semaines d'infrastructure avant le premier trait agréable.
- Tests automatiques verts pendant que l'expérience réelle est cassée.

Avant tout commit touchant `src/` : suivre `docs/protocole-modif.md`
(OBLIGATOIRE — auto-checklist des 6 classes d'erreurs, puis agent
`hot-path-guard` EN BLOQUANT avant le commit avec le prompt-type du §4,
puis banc de mesure du §5). Avant tout chantier moteur/rendu, relire
`docs/lecons-erreurs.md` (registre vivant de toutes les erreurs du projet
— à METTRE À JOUR à chaque nouveau bug corrigé).

## Ordre de construction (une étape = test Reda = feu vert = suivante)

1. **Encre vivante** — dessin plein écran, perfect-freehand + pression,
   latence imperceptible, 50 traits rapides sans accroc. ✅ (feu vert Reda
   2026-07-17 ; tessellateur maison quads+disques, spline adaptative)
2. **Caméra infinie** — pan, zoom calibré EP vers le curseur, origine
   flottante + zoom composé (~10^12), Thickness Lock. ✅ (feu vert Reda
   2026-07-17 ; + palette 6 couleurs, LOD re-tessellation adaptative au zoom)
3. **Tenue en charge** — 100 000 traits, culling + tuiles/LOD, HUD fps.
   ✅ (feu vert Reda 2026-07-17 ; quadtree loose, meshes à la demande,
   tuiles raster du champ lointain, zIndex = ordre de création, Pixi 8.19)
4. **Outils** — LIVRÉ, à valider par Reda : 4 brosses EP + réglages type
   Procreate (taille/opacité/pression/StreamLine par brosse, taper), gomme
   au passage, lasso, undo-redo illimité (⌘Z + taps 2/3 doigts), sélecteur
   couleur HSB/hex + palettes perso (localStorage), pipette alt+clic,
   QuickShape (maintien = ligne/ellipse parfaite). Suite : vague 3 de
   `docs/recherche-procreate.md` (calques, fusion) — gomme pixel unifiée
   repoussée à la vague calques (exige compositing).
5. **Persistance locale** — LIVRÉ, à valider : IndexedDB versionné, autosave
   débouncé 800 ms hors chemin chaud, caméra restaurée, purge des effacés au
   chargement, désactivée en mode ?seed=.
6. **Reste du manuel EP** — bookmarks + dossiers, export PNG, PDF vectoriel,
   calques, thèmes.

**Décisions de cap (2026-07-17, avec Reda)** :
- Feuille de route re-planifiée : voir `docs/plan-vagues.md` (moteur chunké
  → calques → sensation/entrée pro → couleurs avancées → sélections/
  transform → gallery/format natif → texte/guides → adjustments → thème
  Procreate). Sources : `docs/procreate-handbook/` (12 sections analysées).
- Chantier moteur « millions de traits vectoriels vivants » (équiv. Fractile
  web) : conception dans `docs/moteur-millions.md`. Séquencement RÉVISÉ après
  conception (à confirmer par Reda) : le moteur chunké PRÉCÈDE la vague 3
  calques, mais conçu calque-aware (seam « un render target par calque »
  stubé dès les tranches A/B) — bâtir les calques sur l'engine actuel
  multiplierait un coût déjà limitant puis imposerait la réécriture. Point
  ressenti à trancher avec Reda : retrait de l'AlphaFilter → léger
  assombrissement du surligneur sur ses auto-recouvrements.

## Stack & contraintes

- Vite + TypeScript strict, PixiJS v8, perfect-freehand. Tout MIT/gratuit.
  PAS de Next.js, PAS de tldraw, PAS de SDK canvas propriétaire.
- Machine cible : MacBook Air 8 Go = PLANCHER de conception (tester ici,
  fluide ici = fluide partout). Budgets mémoire ADAPTATIFS (accord Reda
  2026-07-17) : quotas élargis automatiquement sur 16 Go et plus.
- Reda a une tablette Wacom : la pression/robustesse stylet se testent avec
  lui. Mode debug d'entrée : touche `d` (overlay pointerType, pression,
  events/s, points/s, fps).
- Tranches courtes committées ; messages de commit en français.

## Commandes

- `npm run dev` — serveur local (http://localhost:5173)
- `npm run build` — typecheck (tsc) + build

## État moteur (2026-07-18, décisions Reda)

- **Moteur chunké = DÉFAUT** (depth buffer, LOD, tuiles). Repli de secours :
  `?legacy=1` = ancien moteur par mesh individuel (validé à 100k).
- Artefact restant CONNU : transitoire de « zone froide » (première cuisson
  d'une zone jamais visitée) — sera traité par la **tranche D** (continuum
  de LOD, docs/moteur-millions.md). Validé chaud par Reda (test croix
  violette : émergence naturelle, position exacte).
- PROCHAIN CHANTIER : **vague 3 — calques** (docs/plan-vagues.md) sur la
  fondation chunkée : FBO par calque, panneau calques, opacité/calque,
  blend modes (Normal→Multiply→Screen→Add→Overlay), Alpha Lock, gomme pixel.
- Analyse de vidéos de Reda : `.mov` sur le Bureau → ffmpeg extrait des
  frames vers le scratchpad → Read. Dire « vidéo sur le Bureau » suffit.

**TRANCHE D VALIDÉE (feu vert final Reda « on est bon », 2026-07-18 ;
commits 1a0152e + 4e7d51a — le second éradique les fantômes de
superposition : tramage Bayer, montage dessus-d'abord, chunk placé à la
naissance, leçons 34-35)** :
continuum de LOD implémenté (docs/moteur-millions.md §5 tranche D) :
tuiles opaques + relève hiérarchique (ancêtres ≤ 2, descendants ≤ 8) +
fondus 150/220 ms + tuiles réservées au champ lointain + fondu d'apparition
par trait dans le shader de chunk (`aBirth`/`uNow`) + √stride (densité
constante) + abandon des cuissons périmées. **Cause racine des « traits
fantômes » identifiée et corrigée (leçon n°31)** : tuiles cuites au niveau
courant à l'échelle de travail = contenu mensonger. Validé par
planches-contact à 500k ET 1M (zéro fantôme ×0,03 → ×2 651 ; contours
opaques lisses ; gomme OK). Seconde passe après test manuel Reda : tuiles
résolution Retina, cap spline 8→20 (encoches), TOUT le travail différé
budgété par le temps (montage, recuisson en tranches de coulisse, collecte
et rendu de tuile incrémentaux) — zoom avant mesuré 0 frame > 8,33 ms.
`__encre.perf()` = instrumentation par phase. Troisième passe (retour
Reda « zoom/dézoom parfaits ») : LOD figé corrigé (leçon n°33 — la
recuisson s'auto-annulait en boucle via add(), désormais routage), relève
par ancêtre limitée au mode dense (fin des mini-fantômes de transition).
Restent (docs/moteur-millions.md) : surligneur à fort zoom (→ vague 3
calques), bande papier transitoire après dessin en vue globale. Question
fusion des traits (Procreate, réponse recherchée en session) : fusion
visuelle OK en opaque, sémantique « glaze » du translucide = vague 3
calques ; fusion raster réelle explicitement repoussée (incompatible zoom
infini vectoriel).

**VAGUE 3 TRANCHE A — VALIDÉE (feu vert Reda « tout est bon » 2026-07-18 ;
commits 795c22d + 2027723 + 8b3b376)** — son test manuel a débusqué 3 vrais
bugs (leçons 36, 38, 39 : collision d'ids persistance, blendMode de racine
ignoré, textures non-dynamic après resize) :
calques (docs/vague3-calques.md) : un ChunkField par calque, composition
RT MSAA+depth partagé → accumulateur papier (mémoire constante quel que
soit le nombre de calques, ~210 Mo alloués seulement à partir de 2
calques), chemin direct mono-calque strictement inchangé (bancs ?seed
intacts). Panneau DOM (créer/supprimer/renommer/réordonner, œil, opacité,
blend Normal/Multiply/Screen/Add natifs GL), gomme/lasso/dessin scopés au
calque actif, undo des opérations de calque, persistance (meta layers +
layerId v:2), tuiles cuites à plat en ordre (calque, id). Rebase des
chunks corrigé au passage (ChunkField.shift). ⚠️ Leçon n°36 : bug LATENT
de persistance corrigé (renumérotation des ids au chargement vs clefs
éparses de la base → un nouveau trait écrasait un ancien) — compaction au
chargement ; un trait du canvas de test de Reda a été perdu en le
découvrant (sauvegarde LevelDB dans le scratchpad si récupération voulue).
**Décision de cap V1 (Reda, 2026-07-18)** : « implémenter les mêmes
outils que Procreate avec la même gestion UI/UX, les mêmes présentations,
fonctionnalités ». La parité Procreate (outils ET habillage/interactions)
devient le fil conducteur des tranches suivantes — l'habillage n'attend
plus la vague 10. Sources : docs/procreate-handbook/ +
docs/recherche-procreate.md.

BACKLOG V2 (mis de côté avec l'accord de Reda) : ressenti du dézoom
profond multi-calques (coût composite — non perçu sur planche peu dense,
pistes : passe allégée quand rien ne change, MSAA adaptatif) ;
récupération forensique du trait perdu (sauvegarde LevelDB au scratchpad
de la session du 2026-07-18).

**VAGUE 3B.1 VALIDÉE (« tous les tests sont ok » — Reda, 2026-07-18 ;
commits 3079e1a → e06e99a)** : vraie GOMME PIXEL vectorielle (bande de
profondeur ERASE_Z dessinée avant l'opaque — ordre de rendu par calque :
gomme → cellules opaques → flux translucide STREAM_Z ; aperçu live =
mesh transparent depth-write en tête de root ; mode Pixel/Trait ;
legacy = trait seul) ; Dupliquer / Fusionner vers le bas (visuel
préservé) / Vider / Solo (maintien, alt+clic, ou menu) ; menu d'options
de calque au clic droit ; vignettes = instantanés du point de vue
rafraîchis au repos caméra et après montage. Leçons 40-42 = trilogie des
bugs translucides (ordre intra-cellule, flux inter-cellules,
quantification D24 — pas de profondeur 8e-7). La coquille Procreate
(3 blocs, sidebar, icônes SVG originales) est en place ; les visuels du
handbook restent en référence locale hors dépôt (.gitignore).

**VAGUE 3B.2 VALIDÉE (feu vert final Reda « tout est ok », 2026-07-19)** :
25 blend modes (shader W3C sur accumulateur ping-pong, bit-exact) ;
Alpha Lock (blend DST_ALPHA custom + re-registration contextChange,
aperçu live masqué) ; indicateurs S/α sur la rangée quand actifs (clic
= désactiver) ; fond de canvas (rangée Procreate en bas du panneau :
couleur via sélecteur ciblé pickFor + bandeau, œil → damier de
transparence [composite forcé], tuiles recuites vers le fond
[mixToBg], meta 'background' persistée). En chemin, 2 bugs moteur de
fond débusqués par Reda : leçon n°43 (vignettes = point de vue →
cadrage CONTENU par bbox d'entrées) et n°45 (culling par rectangle de
cellule → culling par bbox d'ENCRE réelle — « le bleu disparaît au
zoom ») + protocole « point à cheval » ajouté au gate-etape.
Fill Layer (remplir un calque de la couleur) repoussé à la 3C.

**TRANCHE 3C — GATE OUVERT, 1re passe d'autopsie faite (2026-07-19,
docs/passation-opus.md §4bis) : 2 VRAIS BUGS CORRIGÉS** — sélection
invisible pendant le déplacement (leçon n°47 : le fondu de naissance
redémarrait à chaque pointermove → mesh individuel suivi par transform
pendant le geste) et vignette blanche à tort (leçon n°48 : la vacuité se
prouve sur le document, compteur d'encre O(1), pas sur le champ de
chunks). Les 2 autres signalements (écrêtage « qui efface la forme »,
calque « rendu dessous ») sont MESURÉS CORRECTS : la forme était au
surligneur translucide sombre, invisible sur du noir par construction —
à reconfirmer avec Reda. Contenu de la tranche : Clipping Mask (chaîne positionnelle, passe
shader unifiée × alpha du calque de base, shader W3C alpha-correct),
Primary/Secondary (⌘clic, chip, drag groupé, suppression en lot = 1 undo),
Cut/Copy → nouveau calque « De la sélection » (barre de sélection + ⌘C/⌘X),
Fill Layer (trait-rectangle plat : Alpha Lock = recolore l'encre, sinon =
vue courante). Nouvelles ops d'historique : layer-clip, layer-reorder,
layer-paste, batch. Leçon n°46 (sondes multi-appels re-dérivées du monde)
+ récidive n°11 corrigée. À faire juger par Reda : champ lointain écrêté
approximé en normal ; fusion d'un calque écrêté sans cuisson du masque ;
sémantique du Fill sans Alpha Lock. Groupes de calques : si besoin confirmé.

**TRANCHE 3D — GROUPES/DOSSIERS de calques VALIDÉE + GATE VAGUE 3 FERMÉ
(feu vert final Reda « c'est bon » 2026-07-21, commits 4ac7d29 + 48b03c2)** :
groupes de calques (zéro cuisson, membres consécutifs, œil de groupe
pass-through, replier/déplier, glisser le bloc, gomme + écrêtage OK). Le test
de Reda du 2026-07-20 a laissé 2 correctifs, tous deux livrés et testés :
**(A)** vignette d'un groupe REPLIÉ = COMPOSITE de tous les membres visibles
(passe `updateGroupThumbs` jumelle budgétée de `updateThumbs`, union des bbox
d'encre, extraction de chaque `sc.root` au même frame, empilement bas→haut ;
gardes leçons 43/48/54, mémo d'intérim par groupe) ; **(B)** glisser-déposer
de rangée = FANTÔME visible qui suit le curseur + ESPACE pointillé à la
destination (helper partagé `beginRowDrag`, `dropTargetIndex` INCHANGÉ —
`clearGaps()` avant chaque mesure, leçon n°55 : parité même en multi-touch).
PROCHAIN CHANTIER : **tranche 3E — transformation de sélection**
(`docs/plan-transform-selection.md`).

**TRANCHE 3E — TRANSFORMATION DE SÉLECTION VALIDÉE (feu vert Reda « le test
est ok » 2026-07-22, commit 14297b1)** : après un lasso, boîte de transform à
la Procreate — échelle (8 poignées, coins uniforme/Maj libre, arêtes 1 axe),
rotation (poignée dédiée, Maj crans 15°, lecture d'angle temps réel), flip H/V,
réinitialiser. Pendant le geste, les traits suivent une MATRICE sur leur mesh
(zéro re-tessellation/frame, leçon 47) ; au lâcher, réécriture des POINTS
(échelle uniforme → drawZoom/s, non uniforme → drawZoom/√(sx·sy)). Undo/redo
BIT-EXACT (op `transform`, re-swap de Float32Array, jamais de matrice inverse).
Signalétique Procreate : nœuds BLEUS = échelle, VERT = rotation (décision Reda
« Procreate fidèle »). Gomme incluse (leçon 53), multi-calques. Correctif TDZ
leçon n°11 au passage. BACKLOG (accord Reda) : nœud jaune (rotation de boîte
→ session persistante), geste 2 doigts (arbitrage pinch-zoom), **sélection
PARTIELLE vectorielle = tranche 3F** (découper les traits au bord du lasso,
zéro raster). BUG à investiguer (hors 3E) : pression au premier trait (cf.
passation §0ter).

**TRANCHE 3F.1 (sélection PARTIELLE) TENTÉE puis REVERTÉE DE MAIN (2026-07-22,
décision Reda).** Le lasso découpait la moitié d'un tracé (clip vectoriel de la
polyligne). Mergée un temps, puis Reda a débusqué sur son canvas DEUX bugs de
fond (leçon n°56) : **(a)** découper un tracé à pression SIMULÉE le DÉFORME en
gros pâtés (chaque court morceau re-simule la pression depuis la vitesse) ;
**(b)** dé-gommage + réordre (les morceaux prennent des ids neufs, id = zIndex =
profondeur). `main` remise à l'état 3E propre (sélection = trait ENTIER, validée).
Le code 3F.1 est gardé sur la branche `tranche-3f` (tag `tranche-3f-ok`). À
REFAIRE proprement plus tard (pression bakée par point + ordre découplé de l'id
+ courts morceaux) — **avec la refonte de la gomme**, pas avant.

**CAP ACTUEL (Reda 2026-07-22).** La gomme n'étant pas prête et la sélection
partielle (3F.1) buggée à la racine, Reda a suivi ma reco : **gomme 4.1 →
chantier MOTEUR-ORDRE (découpler l'ordre de l'id) → découpe partielle REFAITE
dessus → sélection diverse**, puis reprendre les brosses (Vague 4).
- **Gomme 4.1 = vraie brosse** : FAIT (banc vert, à gater), sur la branche de
  travail `moteur-ordre`.
- **MOTEUR-ORDRE** (`docs/moteur-ordre.md`) : champ `order` séparé de l'`id`
  (id = identité `strokes[]`/persistance ; order = empilement/profondeur/gomme).
  **Temps 1 FAIT** (plomberie bit-identique, order=id routé partout, garde RAS,
  banc OK). **Temps 2 EN COURS** : sous-tranche 1 FAITE (2026-07-25) — les 2
  tris couplés sont séparés (`src/order.ts` : contrat point-fixe d'`order`,
  tri par base pour les tuiles, repli compté, auto-test `__encre.orderSort()`
  qui prouve ≡ ancienne clé composite) ; leçons 57-58, garde en 2 passes.
  Sous-tranche 2 FAITE : `order` persisté (schéma v:3, champ optionnel,
  défaut = id ENREGISTRÉ) + compteur de document `nextOrder` — au chargement
  les ids se compactent (leçon 36) mais PAS les ordres, donc un trait neuf
  doit se poser DESSUS et non au milieu de la pile.
  Sous-tranche 3 FAITE : **RAYON baké par point** (`bakeRadius`, drapeau
  `bakedRadius` → le chemin baké ne rappelle plus perfect-freehand). Le plan
  disait « pression » : insuffisant, écrit puis rejeté — la largeur dépend
  aussi des fuseaux et du streamline (**leçon n°59** : figer la grandeur
  FINALE, et tout banc de tracé doit contenir un DÉPART LENT).
  Sous-tranche 4 FAITE : **`order` HÉRITÉ** par les morceaux
  (`allocateSplitOrders` + primitive `splitStroke` + op d'historique `split`)
  — dé-gommage réglé, prouvé au pixel AVEC contre-preuve.
  Sous-tranche 5 FAITE : **découpe au lasso** (clip de la polyligne BAKÉE,
  ordre PARTAGÉ par les morceaux — **leçon n°61** : des ordres distincts les
  séparent en profondeur et doublent le blend aux jonctions ; embouts de
  coupure ; garde anti-redécoupe ; relâché 3,5 s → 10,4 ms sur 100 000
  traits). Découpe prouvée INVISIBLE sur brosse OPAQUE (0 colonne sur 445) —
  **PAS sur un translucide**, voir le défaut pré-existant ci-dessous.
  **TEMPS 2 COMPLET, TESTÉ OK par Reda le 2026-07-25 et MERGÉ sur `main`.**
- **CHANTIER SÉLECTION (branche `selection-diverse`, ouverte 2026-07-25)** —
  les 3 questions laissées ouvertes par le Temps 2 ont été tranchées par Reda :
  - **(b) lasso auto-intersectant : FAIT et VALIDÉ** (« c'est bon », 2026-07-26,
    commits d439352 + dbe5c57). `pointInPoly` passe de PAIR-IMPAIR à la règle
    NON NULLE (nombre de tours) : une main qui referme en dépassant son point
    de départ entourait une zone comptée DEUX fois, donc déclarée « dehors » —
    depuis la découpe, ça TRANCHAIT les traits à des frontières fantômes.
    Non-régression prouvée DANS le code (`__encre.polyRule()`) : sur polygone
    SIMPLE les deux règles sont identiques, et l'intérieur ne peut que
    GRANDIR (pair-impair dedans ⇒ non-nulle dedans), donc aucun morceau
    perdu. Mesuré : 5 morceaux/2 sélectionnés → 3/1 ; 0 pixel différent sur
    50 400 au zoom ×6 cadré sur la coupure (leçon n°61) ; 15,8 ms au relâché
    sur 100 000 traits, ~7 % plus rapide.
  - **(a) la sélection MUTE le document → tranché : DÉCOUPE DIFFÉRÉE**
    (point 7 de docs/moteur-ordre.md). Un geste de sélection ne doit plus
    rien muter ; la découpe n'a lieu qu'au premier geste qui l'exige
    (déplacer, transformer, couper, copier, supprimer) — sémantique
    Procreate. **PROCHAIN CHANTIER.**
  - **(c) `?legacy=1` laisse les gommes entières → backlog assumé** (repli
    de banc, décision Reda 2026-07-25).
- **DEUX DÉFAUTS PRÉ-EXISTANTS MESURÉS en gatant (leçon n°62)**, tous deux
  A/B-prouvés antérieurs au diff, à traiter plus tard :
  - **découper un SURLIGNEUR est VISIBLE** (983 px différents à ×6, 1 342 à
    ×40, plus une couture sombre par la primitive seule) — la preuve « 0
    colonne sur 445 » avait été faite sur une brosse opaque puis généralisée ;
  - **le garde anti-redécoupe FUIT sur document dense** : à 100 000 traits,
    caméra épinglée, rejouer le même lasso créait 62 puis 36 morceaux
    (16/14/12 avec la nouvelle règle). Défaut de PRÉCISION AU BORD ; la
    découpe différée le ferme structurellement.
- `main` = **Temps 2 complet mergé** + règle non nulle + découpe différée, tous
  après feu vert. 3F.1 revertée (leçon 56), code sur `tranche-3f`. Deux
  deep-research faites (Apple Pencil ; sélection partielle+gomme).

**CAP ACTUEL (Reda 2026-07-29) — MARATHON VAGUES 5→10 EN LOOP, jusqu'à 23:59.**
La **VAGUE 4 est COMPLÈTE** (16/16 tranches, ~160 commits sur
`vague4-sensation`, vérif finale gate-etape 4/4 verte, dossier + 21
arbitrages dans docs/tests-vague4.md § DOSSIER DE GATE). Son gate ressenti
est **DIFFÉRÉ** — décision explicite de Reda (« je ferai les tests après
tout ça ») : UN gate global couvrira les vagues 4→N à la fin du marathon.
Régime inchangé : aucun arrêt pour test manuel ; garde bloquante + banc
réel + un commit par tranche ; une branche par vague chaînée sur la
précédente ; **JAMAIS de merge sur main sans son feu vert**. Ordre :
5 couleurs → 6 sélections/transform pro (rotation + cutter refait dedans)
→ 7 exports/galerie → 8 → 9 → 10. Mode d'emploi + prompt de reprise
post-/clear : `docs/prompts-reprise.md`.

**CAP PRÉCÉDENT (Reda 2026-07-28) — LE CUTTER EST PARQUÉ À LA FIN DU PROJET.**
Son test du 2026-07-28 : « tous les tests sont ok sauf un petit bug » (le liseré,
corrigé le jour même), puis « on reviendra sur le cutter en fin de projet ».
- **Branche `outil-cutter` : 6 commits, NON MERGÉE, et elle le reste.** `main` ne
  bouge pas. Contenu : coupe NETTE sur l'encre opaque (clip du disque le long du
  cercle ∩ plan), lecture PERSISTANTE par la signalétique de la sélection
  (l'éclair de 600 ms est mort), portée = calque ACTIF seul avec un échec qui la
  nomme. Leçons **65 à 69**.
- **La dette du trio CUTTER + LASSO + SÉLECTION est écrite dans
  `docs/plan-vagues.md` § vague 6** — avec les cinq points chiffrés et les deux
  arbitrages qui attendent Reda (surligneur tranché : couture claire de 1 264 px
  contre 155 ; teinte de sélection quasi invisible sur opaque, 0,45 → 251/255).
  Résidu du liseré : 4 px sur le cas extrême (brosse plus épaisse que le rayon de
  courbure du tracé).
- **PROCHAIN CHANTIER : l'audit de PARITÉ** (étape 3 de `docs/prompts-reprise.md`,
  à déléguer à des sous-agents en parallèle : handbook Procreate + Endless Paper +
  **Illustrator** pour le vectoriel), qui MET À JOUR `docs/comparatif-procreate.md`.
  Puis les vagues dans l'ordre validé : **4** (sensation & entrée pro) → **5**
  (couleurs avancées) → **6** (sélections & transform pro, où le cutter se refait).
- REPRISE après un `/clear` : `docs/prompts-reprise.md`.

**PASSATION** : `docs/passation-opus.md` — mode d'emploi complet du projet
(méthode, protocole de test, état, suite) pour continuer sur Opus 4.8 ou
via agents Codex pilotés, à la demande de Reda (économie de tokens Fable).
