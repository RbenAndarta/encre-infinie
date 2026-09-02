# Corpus de bancs — inventaire exhaustif des cas à jouer au navigateur

> Cible : un harnais qui pilote un vrai Chrome et rejoue **plusieurs centaines**
> de cas avant que Reda n'ouvre l'app. Ce document est l'INVENTAIRE, pas le code.
> Il prolonge `docs/parcours-gate.md` (138 entrées, jugement HUMAIN) : ici, tout
> ce qu'une machine peut trancher **sans avis**.
>
> Périmètre : branche `vague10-theme`, vagues 4 → 10 livrées, gate manuel de Reda
> en cours (`docs/gate-manuel-constats.md`, 20 constats dont 3 du 2026-08-18).

## Le total

**568 cas**, dont **198 gestes maladroits** (34,9 % — ratés, interrompus,
absurdes ou hostiles) et **402 en priorité haute**. C'est **4,1 ×** le parcours
manuel de 138 entrées, et le parcours reste à jouer par Reda : les deux ne
mesurent pas la même chose.

| famille | cas | dont 🤕 | haute | moyenne | basse |
|---|---:|---:|---:|---:|---:|
| A. Dessin & pression | 44 | 22 | 34 | 10 | 0 |
| B. Caméra, zoom, pan, rotation | 36 | 13 | 25 | 11 | 0 |
| C. Brosses & Brush Studio | 40 | 8 | 25 | 11 | 4 |
| D. Gomme | 28 | 6 | 21 | 5 | 2 |
| E. Sélections & lasso | 42 | 14 | 36 | 6 | 0 |
| F. Découpe, cutter, booléens | 34 | 3 | 31 | 3 | 0 |
| G. Calques | 36 | 10 | 29 | 7 | 0 |
| H. Couleurs, palettes, pipette | 34 | 9 | 18 | 11 | 5 |
| I. Texte | 30 | 13 | 17 | 12 | 1 |
| J. Guides, symétrie, QuickShape, grain | 34 | 10 | 25 | 9 | 0 |
| K. Ajustements & effets | 30 | 8 | 14 | 15 | 1 |
| L. Exports | 32 | 14 | 24 | 7 | 1 |
| M. Galerie, persistance, rejeu | 28 | 9 | 23 | 5 | 0 |
| N. Thème, préférences, habillage | 32 | 7 | 26 | 5 | 1 |
| O. Gestes multi-doigts & entrée | 30 | 18 | 24 | 6 | 0 |
| P. **Constats du 2026-08-18** | 28 | 6 | 28 | 0 | 0 |
| Q. Maladresse transverse | 30 | 28 | 27 | 3 | 0 |
| **TOTAL** | **568** | **198** | **402** | **126** | **14** |

La famille **F** ne compte que 3 cas marqués 🤕 : sa maladresse est ailleurs —
ce sont les cas eux-mêmes qui sont des pièges (courbure, translucide, morceau
déjà coupé, banc saboté), pas les gestes.

## Force de preuve — ce que chaque cas prouve vraiment

Classement fait en relisant les 568 cellules « oracle », une par une. La
frontière est explicite, pour qu'on puisse la contester :

| force | définition | cas | part |
|---|---|---:|---:|
| **O — oracle indépendant** | une vérité recalculée HORS du moteur (formule EP, contour de fonte, géométrie ou bruit rejoués en JS, primitive exacte hors production), ou une contre-preuve chiffrée (sabotage / stash qui DOIT faire rougir), ou une empreinte bit-identique en A/B | **157** | 27,6 % |
| **S — assertion structurelle exacte** | une grandeur discrète du document ou de l'état, PRÉDITE exactement avant la mesure : « le trait garde ses 20 points », « `strokes.length` +1 », « `angle === 0` littéral », « 7 traits exactement », « ≤ 0,5 px ». Pas de tiers indépendant, mais strictement falsifiable | **262** | 46,1 % |
| **R — mesure de rendu sans tiers** | pixels, couleurs, `getComputedStyle`, ou comparaison de deux chemins de rendu entre eux. C'est exactement ce que la leçon n°95 a pris en défaut (quatre bancs ont validé un aperçu faux de 40 %) | **60** | 10,6 % |
| **T — attestation ou robustesse** | « aucun crash », « comportement annoncé et stable », ATTESTER un constat ou un mur connu, méta-cas de discipline du harnais | **89** | 15,7 % |

**419 cas (73,8 %) sont en O ou S** — ils tranchent. **149 (26,2 %) sont en R ou
T** : les R doivent recevoir un oracle tiers avant d'être crus (leçon n°87 : sans
lui, « lequel des deux ment » est indécidable), et les T ne prouvent rien de plus
que ce qu'ils annoncent — la moitié d'entre eux sont d'ailleurs des attestations
VOULUES (murs nommés, états sans sortie du parcours de gate, méta-cas du harnais),
pas des trous.

## Instruments à écrire avant de jouer le corpus

**26 cas sur 568** sont bloqués par un instrument qui n'existe pas. Ce sont
quatre tranches de travail, pas vingt-six :

| instrument | ce qu'il rend | cas bloqués | prio |
|---|---|---|---|
| **Oracle de contour de fonte** (hors production) | les points de référence d'un glyphe de la police chargée, pour comparer aux points POSÉS | I02, I03, I04, I07, I22, P01, P02, P03, P04, P06, P23 — **11** | **haute** (constat n°18) |
| **`__encre.entree()`** | télémétrie du pointeur : points/s, intervalles, pressions BRUTES, `pointerType`, dedans/dehors du cadre | A07, A17, A19, O17, O18, P11, P12, P13, P14, P15, P17, P20, P21 — **13** | **haute** (constat n°19) |
| **Lecture du porteur de geste** | quel `pointerId` détient le geste courant, et lequel des cinq drapeaux l'a armé (leçon n°70) | A09 — **1** | haute |
| **`dynamics(saboter)`** | l'argument de sabotage manque à `dynamics()`, qui existe sans lui | C06 — **1** | moyenne |

Deux instruments EXISTENT mais sont suspects et se re-qualifient avant usage :
**`__encre.split`**, qui portait elle-même la supposition fautive de la leçon
n°94 (elle aurait certifié le mauvais comportement) ; et le **profil de bord
colonne par colonne** (C13, F05, F10, F13), qui n'est pas une sonde mais un
instrument de banc à écrire une fois et à partager.

## Doctrine de banc — les huit règles qui rendent un cas recevable

Elles sont tirées du registre `docs/lecons-erreurs.md`, et un cas qui les viole
est réputé **non prouvant**, même vert.

1. **Contre-preuve d'abord** (L75, L85, L96) — avant de croire une assertion, la
   voir passer au ROUGE : correctif retiré, mutation du code, sabotage exposé
   (`__encre.*Sabotage`, `prefs(1)`, `gestes(1)`, `apparence(1)`…). Une
   assertion vraie des deux côtés de l'A/B ne prouve rien.
2. **Oracle indépendant plutôt que pixels** (L87, L95, L96) — comparer à une
   vérité RECALCULÉE (contour de fonte, bruit rejoué en JS, primitive exacte
   hors production, formule EP), jamais deux chemins de rendu entre eux : quand
   deux chemins divergent, « lequel ment » est indécidable sans tiers.
3. **Épingler la caméra** (L57) puis **attendre de vraies millisecondes** (L46) —
   `tx=x, ty=y, tzoom=zoom` après chaque geste, `ticker.stop()` + horloge
   factice pour les transitoires, `await setTimeout` (≥ 300 ms) pour le fondu de
   naissance qui court sur `performance.now`.
4. **Deux bouts du domaine, cinq axes** (L58, L62, L63, L69) — document épars ET
   dense (`?seed=1` / `100000` / `500000`), geste de 20 sommets ET de 300, brosse
   OPAQUE ET translucide, mode de composition direct ET composite (1 calque sans
   gomme / N calques), et **courbure relative à l'épaisseur** (brosse plus épaisse
   que le rayon de courbure).
5. **Deux zooms au moins, et un aller-retour** (L61, L66) — le zoom de travail
   ET celui où l'artefact est géométriquement observable (rayon apparent ≥ 10 px).
   Toute preuve de géométrie se rejoue APRÈS un aller-retour de zoom (recuisson
   LOD), sinon elle ne prouve que le montage.
6. **Moyenne de ZONE, pas pixel isolé** (L67) ; et le papier extrait vaut
   `(0,0,0,0)`, pas la couleur du thème.
7. **Les deux sens d'une bascule, AU RENDU, le fermé d'abord** (L83, L89, L92) —
   on prouve qu'une chose s'affiche, presque jamais qu'elle s'efface : le chemin
   d'EXTINCTION est l'angle mort.
8. **Le banc s'affirme avant de mesurer** (L67, L86) — outil actif, nombre de
   traits vivants, mode de composition, pose de départ qui rend les trois issues
   discernables (« pas tourné » ≠ « rendu 0 » ≠ « rendu pareil »), code de sortie
   du script lu, stderr jamais vers `/dev/null`.

## Convention de lecture

- **🤕** = geste raté, interrompu, absurde ou hostile. Cible : **≥ 1/3 du corpus**.
- **(L##)** = leçon de `docs/lecons-erreurs.md` couverte par le cas (table de
  couverture en fin de document).
- **(C##)** = constat de Reda (`docs/gate-manuel-constats.md`).
- Sonde « aucune — à créer » = il faut ouvrir une fenêtre `__encre.*` avant de
  pouvoir jouer le cas. Ces cas sont listés, pas cachés.
- Toutes les positions de geste sont en **px écran** dans une fenêtre canonique
  **1440 × 900, dpr 2**, sauf mention. Le harnais recadre à cette taille au boot.

---

# A. Dessin & pression — le trait vif

Le chemin pointeur→pixel. C'est la famille où un faux vert coûte le plus cher :
tout le reste s'appuie dessus.

| # | cas | geste précis | oracle ou contre-preuve | sonde `__encre` | prio |
|---|---|---|---|---|---|
| A01 | Un trait simple laisse un trait | `pointerdown` (400,400), 60 `pointermove` sur un arc de 300 px à pas de TEMPS constant 8 ms, `pointerup` | `strokes.length` +1 ; ligne centrale bakée à ≤ 0,5 px de la trajectoire d'entrée ; contre-preuve : le même geste avec l'outil Lasso actif crée 0 trait (L67c) | `strokes`, `bake` | haute |
| A02 | Départ lent (le régime que la main produit vraiment) | même arc, mais les 10 premiers points à 0,3 px/ms puis accélération jusqu'à 3 px/ms | aucun point sauté : nombre de points bakés = nombre d'échantillons ingérés ; ligne centrale sans glissement > 1 px au premier point (L59 : 9,8 px mesurés avant correctif) | `bake`, `tessGeo` | haute |
| A03 | Pas d'échantillonnage constant en TEMPS, pas en distance | rejouer A01 à pas de distance constant puis à pas de temps constant, comparer | tout mécanisme dépendant de la vitesse (dynamique, taper, pression simulée) doit DIFFÉRER entre les deux ; s'il est identique, le banc n'exerce rien (L77) | `dynamics`, `pression` | haute |
| A04 | Trait d'un seul point 🤕 | `pointerdown` puis `pointerup` au même pixel, sans aucun `pointermove` | un trait existe, sa bbox est un disque de rayon ≈ taille/2, aire d'encre > 0 ; contre-preuve : aire nulle = régression | `strokes`, `pick` | haute |
| A05 | Trait de deux points confondus 🤕 | down, un move de 0,0 px, up | pas de NaN dans la géométrie (`positions.every(Number.isFinite)`), pas de triangle d'aire négative | `tessGeo` | haute |
| A06 | Geste interrompu par `pointercancel` 🤕 | down, 20 moves, `pointercancel` (pas de up) | le trait est FINALISÉ ou proprement abandonné, mais aucun drapeau ne reste armé : un `pointermove` innocent ensuite ne doit ni panner ni prolonger (preuve par le DÉGÂT, L71) | `state().nudge`, `pose` | haute |
| A07 | Sortie de fenêtre en plein tracé 🤕 (C19) | down au centre, moves jusqu'à x = −50 (hors cadre), 15 moves dehors, up dehors | histogramme des pressions DEDANS vs DEHORS ; contre-preuve : un geste entièrement dedans montre les deux distributions identiques (C19) | aucune — à créer (`__encre.entree()` : points/s, pressions brutes) | **haute** |
| A08 | Tap d'interface pendant un trait 🤕 | down au canvas, 10 moves, puis `pointerdown`+`pointerup` d'un SECOND pointeur sur le bouton Calques, puis 10 moves, up | le trait garde ses 20 points : un tap étranger ne le tronque plus (L70 — 17 points retombés à 2 avant correctif) | `strokes[n].points.length` | haute |
| A09 | Second doigt posé sur le canvas pendant le trait 🤕 | down (id 1), 10 moves, `pointerdown` (id 2) ailleurs, 10 moves (id 1), up (id 1), up (id 2) | le porteur du geste reste l'id 1 ; le trait a ses 20 points ; le doigt 2 ne vole pas le geste (L70) | `strokes`, aucune pour le porteur — à créer | haute |
| A10 | Relâché hors canvas (capture perdue) 🤕 | down, moves, `pointerup` dispatché sur `window` avec un `pointerId` ÉTRANGER | le trait N'est PAS finalisé par un pointeur étranger ; un `pointerup` du bon id le finalise (L70, L71) | `state()` | haute |
| A11 | `window.blur` en plein tracé 🤕 | down, 10 moves, `window.dispatchEvent(new Event('blur'))` | tous les latchs retombent, geste clos sans perte de points ; un move ensuite ne dessine plus (L71) | `state()`, `pose` | haute |
| A12 | Onglet caché en plein tracé 🤕 | down, moves, `visibilitychange` → hidden, 10 moves, visible, up | aucun blocage ; le rAF suspendu ne doit pas figer le document — le banc pilote `ticker.update()` (L21) | `perf`, `strokes` | moyenne |
| A13 | Rechargement de page en plein geste 🤕 | down, 20 moves, `location.reload()` sans up | après reboot, soit le trait est absent, soit il est COMPLET — jamais un trait tronqué à 2 points ni un enregistrement orphelin en base (L36) | `strokes` après reload, `state()` | haute |
| A14 | 50 traits rapides d'affilée | 50 gestes de 40 points enchaînés sans pause | fps ≥ 55 mesuré sur la fenêtre, aucun `orderFallbacks` ; `nextOrder` = 50 | `perf`, `state().orderFallbacks`, `state().nextOrder` | haute |
| A15 | 500 traits (tenue) | `?seed=100000` puis 500 gestes | pas de croissance du temps de frame > 20 % entre le trait 1 et le trait 500 ; aucun mesh orphelin (L49b) | `perf`, `state().mounted` | moyenne |
| A16 | Pression stylet réelle (Wacom) | `pointerType:'pen'`, rampe de pression 0,05 → 1,0 → 0,05 sur 80 points | le rayon baké suit la courbe de pression à ≤ 2 % ; contre-preuve : `defPressure:false` (Technique) donne un rayon CONSTANT | `bake`, `pression` | haute |
| A17 | Pression exactement 0 sur un stylet 🤕 (C19) | `pointerType:'pen'`, `pressure:0` sur 20 points au milieu du geste | 0 ne doit PAS être remplacé par 0,5 : distinguer « pas de pression disponible » de « pression nulle » se lit sur `pointerType`, pas sur la valeur (C19, `main.ts:11204`) | aucune — à créer | **haute** |
| A18 | Souris sans pression → pression simulée | `pointerType:'mouse'` sur A02 | `simulatePressure` actif, rayon dérivé de la VITESSE ; contre-preuve : le même geste en `pen` à pression constante donne un rayon plat | `pression`, `bake` | haute |
| A19 | Pression du PREMIER trait de session (bug connu Wacom, L18) | reload, premier geste `pen` avec rampe de pression | la distribution de pression du 1er trait est identique à celle du 3e trait ; l'écart chiffré est le défaut | aucune — à créer | moyenne |
| A20 | Réponse de pression imperceptible = inexistante (L18) | tracer à pression 0,2 puis 0,9, même brosse | l'écart de rayon doit dépasser 25 % — une réponse sous ce seuil est un défaut de conception, pas un réglage | `bake` | moyenne |
| A21 | Disque à CHAQUE point (étanchéité) (L4) | trait épais (48 px) à angle vif 150°, mesuré à zoom ×1 puis ×40 | aucune colonne d'écran à hauteur d'encre nulle à l'intérieur du ruban ; contre-preuve : mutation « disque si angle > 14° » doit ouvrir une entaille | `tessGeo`, `pick` en moyenne de zone | haute |
| A22 | Pas de facettes au tracé rapide (L2) | 12 points espacés de 40 px décrivant un cercle | l'écart max au cercle exact recalculé en JS ≤ 1 px monde (oracle indépendant) | `bake` | haute |
| A23 | Zigzag voulu reste un zigzag (L3) | 8 allers-retours de 30 px à 170° | les sommets du zigzag survivent : angle mesuré sur la ligne centrale bakée ≥ 140° ; contre-preuve : arrondi non borné les ramène à ~90° | `bake` | haute |
| A24 | Pas de dents au zoom (LOD) (L5) | trait épais, zoom ×1 → ×200 → ×1 | écart polygone/cercle ≤ 0,5 % du rayon apparent à ×200 ; et l'aller-retour rend la même géométrie (L66) | `tessGeo` avant/après | haute |
| A25 | Un trait ne se retesselle pas tout seul en pire | poser un trait, zoom ×1000, dézoom ×1, comparer `tessGeo` | `tessDetail` ne doit jamais REMONTER en grossier sur un trait déjà fin (L50 : paramètre `detail` ignoré sur le chemin d'entrée de tête) | `tessGeo`, `state()` | haute |
| A26 | Auto-recouvrement opaque invisible (L1) | boucle serrée qui se recroise 6 fois, brosse opaque | zéro pixel plus sombre à l'intersection ; earcut interdit — contre-preuve : une tessellation par polygone rendrait un pavé | `pick` en zone | haute |
| A27 | Auto-recouvrement d'un SURLIGNEUR ne s'auto-assombrit pas | même boucle, brosse `high` (translucide) | l'alpha moyen dans la boucle = l'alpha d'un segment simple, ±3 % ; profondeur partagée par trait (L61) | `pick` zone, `tessGeo` | haute |
| A28 | Croisement de deux translucides consécutifs en id | 24 croix successives, ids consécutifs, brosse `high` | les 24 croix DOIVENT toutes s'assombrir ; une collision de quantification D24 ne se voit que statistiquement (L42) | `pick` zone × 24 | haute |
| A29 | Le trait vif est rendu à chaque frame depuis le buffer brut | pendant un geste long, capturer 5 frames pilotées | le ruban provisoire suit la pointe à ≤ 1 frame ; aucune reconstruction de scène entre deux frames (`perf.chunks` plat) | `perf` | haute |
| A30 | Aucun travail lourd dans le chemin chaud | 200 `pointermove` en rafale | `perf.autres` par frame < 1 ms ; aucun hash / clonage / relayout — garde `hot-path-guard` en complément | `perf` | haute |
| A31 | Changement d'outil sans relâcher le pointeur 🤕 | down, 10 moves, `keydown E` (gomme), 10 moves, up | le geste en cours reste un TRAIT jusqu'au up ; l'outil bascule au lâcher, pas au milieu | `state()`, `strokes` | haute |
| A32 | ⌘Z au milieu d'un geste 🤕 | down, 10 moves, `⌘Z`, 10 moves, up | l'annulation est REFUSÉE avec le message « Terminez le trait pour annuler » ; le trait garde ses 20 points | `history`, `strokes` | haute |
| A33 | Double-clic très rapide sur le canvas 🤕 | deux couples down/up séparés de 40 ms au même point | deux traits-points distincts, ou un seul — mais le compte doit être STABLE sur 10 répétitions (pas de course) | `strokes.length` | moyenne |
| A34 | Trait pendant qu'un popover est ouvert 🤕 | ouvrir Couleur (`C`), puis down/moves/up sur le canvas sous le popover | soit le popover se ferme et le trait part, soit le clic est avalé — jamais les deux à moitié (un trait de 2 points) | `strokes`, état du popover | moyenne |
| A35 | Fenêtre redimensionnée en plein tracé 🤕 | down, 10 moves, `resize` 1440×900 → 900×700, 10 moves, up | la pointe reste alignée au pixel après resize dans les DEUX modes de composition (L39 : texture `dynamic:false`) | `pose`, `pick` | haute |
| A36 | Zoom navigateur 75 % (le Mac de Reda) 🤕 | `deviceScaleFactor` 0,75, tracer, mesurer | pas d'écrêtage du canvas ; garde d'égalité sur largeur ET hauteur (L85) | `pose().ecran` | haute |
| A37 | Trait à zoom ×10⁷ | zoom composé jusqu'à ×1e7, puis trait de 300 px écran | le trait existe en monde aux bonnes coordonnées ; pas de perte de précision f32 visible (segments droits) | `bake`, `pose` | haute |
| A38 | Trait à zoom ×1e-6 (dézoom extrême) | dézoom, trait de 300 px écran | trait sub-pixel rendu par 1 quad, jamais jeté (L13) ; contre-preuve : écran blanc = régression | `state().farMode`, `pick` | haute |
| A39 | Le trait vif sous Thickness Lock | activer `k`, tracer à ×1, zoomer ×2, ×10 | épaisseur ÉCRAN constante à ≤ 3 % ; le facteur s'applique au RAYON en fin de calcul, jamais à `size` (L60 : dérive ±205 %) | `bake`, `tessGeo` | haute |
| A40 | Trait sur un calque verrouillé 🤕 | verrouiller le calque actif, tracer | aucun trait créé, et un message le DIT (refus annoncé, règle UX) | `state().calques`, `strokes.length` | haute |
| A41 | Trait sur un calque masqué 🤕 | masquer le calque actif, tracer | comportement UNIQUE et annoncé ; contre-preuve : un trait invisible créé en silence est un défaut | `state().calques` | moyenne |
| A42 | Trait pendant un rejeu vidéo 🤕 | lancer `rejouer(3)`, tracer pendant | toutes les entrées sont gelées sauf Échap ; 0 trait créé | `rejeuProgres`, `strokes.length` | moyenne |
| A43 | 10 000 points dans UN trait (gribouillis) 🤕 | un seul geste de 10 000 moves | pas de plafond qui tronque le geste EN COURS (L74 : on ne rogne pas un trait sous la main) ; plateau de temps de frame mesuré | `perf`, `strokes` | moyenne |
| A44 | Pointeur avec `buttons:0` (relâché fantôme) 🤕 | `pointermove` avec `buttons:0` sans down préalable, 30 fois | aucun trait, aucun pan, aucun latch armé | `strokes.length`, `pose` | moyenne |

---

# B. Caméra, zoom, pan, rotation

Calibrage EP mesuré au bit dans `docs/analyse-zoom-endlesspaper.md` — l'oracle
est la FORMULE, pas une capture.

| # | cas | geste précis | oracle ou contre-preuve | sonde `__encre` | prio |
|---|---|---|---|---|---|
| B01 | Facteur de zoom par événement | `wheel` `deltaY:-100`, `deltaMode:0`, `ctrlKey:false` | facteur = 1,25 EXACTEMENT (oracle : `1 − 0,0025·Δ` clampé) ; `+100` → 0,75 | `pose().tzoom` avant/après | haute |
| B02 | Trois crans composés | trois `wheel` −100 consécutifs sans frame entre | ×1,953125 exactement (valeur de vérification de la source) | `pose` | haute |
| B03 | `deltaMode LINE` | `wheel` `deltaY:-3`, `deltaMode:1` | ×1,25 (classé « cran », `Math.sign` écrase) | `pose` | moyenne |
| B04 | Trackpad `ctrl+wheel` fin | `wheel` `deltaY:-5.2`, `ctrlKey:true` | ×1,008125 ; puis `−40.5` → ×1,063281 | `pose` | haute |
| B05 | Clamp de delta ±120 (divergence assumée) | `wheel` `deltaY:-200.5`, trackpad | ×1,1875 chez nous, ×1,313281 par la formule EP — le banc ATTESTE la divergence, il ne la corrige pas (L82) | `pose` | moyenne |
| B06 | Détection cran vs trackpad, le cas ambigu 🤕 | `wheel` `deltaY:+120`, entier, `deltaX:0`, sans ctrl | mesuré : classé « cran » donc ZOOME (×0,75) au lieu de panner ; le même geste avec `deltaX:+4` panne. C'est une question de gate, à ATTESTER chiffrée, pas à corriger (L82) | `pose` | haute |
| B07 | Lissage exponentiel τ = 90 ms | un zoom, puis 11 frames pilotées | rapport de deux frames consécutives = 0,83064 (oracle théorique `exp(-dt/τ)`) ; `ticker.stop()` obligatoire (L44a) | `pose` (x,zoom vs tx,tzoom) | haute |
| B08 | Zoom ancré au curseur | `wheel` à (1000,300), zoom ×4 | le point MONDE sous (1000,300) est invariant à ≤ 0,5 px ; calcul direct, pas via événement synthétique fractionnaire (L22) | `pose`, conversion écran↔monde | haute |
| B09 | Molette hors canvas | `wheel` sur `#sidebar` | zoom INCHANGÉ et `defaultPrevented === false` (divergence assumée avec EP, à attester) | `pose` | moyenne |
| B10 | Pan à la barre d'espace | `Space` tenu + drag 400 px | translation monde = 400/zoom ; relâcher `Space` pendant le drag 🤕 doit clore le pan proprement (L71 `spaceHeld`) | `pose` | haute |
| B11 | `Space` relâché dans un AUTRE onglet 🤕 | `keydown Space`, `window.blur`, clic sur le canvas | le clic DESSINE, il ne panne pas (L71 : latch de session) | `strokes.length`, `pose` | haute |
| B12 | Inertie du pan | drag rapide 600 px en 100 ms, up | décroissance exponentielle τ = 320 ms mesurée sur 10 frames pilotées ; contre-preuve : `stopGlide` doit arrêter net | `pose().gvx/gvy` | moyenne |
| B13 | Inertie interrompue par un posé 🤕 | pan lancé, poser la pointe pendant la glisse | la glisse s'arrête AU POSÉ, le trait ne subit pas la dérive de vue | `pose().gvx`, `bake` | haute |
| B14 | Zoom composé ~10^12 + origine flottante | zoom ×1e12 par 200 événements | `rebaseIfNeeded` déclenché, aucun saut de position monde > 1e-6 relatif ; `__encre.rebaser(1.5)` en contre-preuve | `rebaser`, `pose` | haute |
| B15 | Zoom ×10⁷ puis dessin puis dézoom 🤕 | zoom ×1e7, tracer, dézoom ×1 | le trait est là, à la bonne position, à la bonne taille apparente ; aucun trait fantôme (L31) | `bake`, `pick` | haute |
| B16 | Dézoom extrême sur document dense | `?seed=500000`, dézoom jusqu'à tout voir | pas d'écran blanc ; couverture de tuiles déclarée COMPLÈTE seulement si elle l'est (L30) | `state().farMode`, `tiles` | haute |
| B17 | Zoom traversant plusieurs niveaux d'un coup 🤕 | 30 `wheel` en 200 ms | tout job de cuisson périmé est ABANDONNÉ (`job.level ≠ L` → drop) — le niveau courant ne doit pas être affamé (L28) | `perf.tiles`, `state()` | haute |
| B18 | Masse d'encre conservée entre niveaux | dézoom par paliers sur `?seed=100000` | l'encre perçue (couverture moyenne) ne chute pas de plus de 10 % d'un palier à l'autre (L29 : largeur ×√N) | `pick` en zone | moyenne |
| B19 | Très grande fenêtre 🤕 | `resize` à 3000×1800, dézoom | la garde de grille dépassée doit SIGNALER une couverture incomplète, jamais prétendre couvrir (L30) | `state()`, `pick` | moyenne |
| B20 | `f` = ajuster à l'écran | poser 5 traits épars, `f` | la bbox document tient dans la vue avec marge 5 % ; re-taper `f` rend la pose PRÉCÉDENTE au bit (les 6 champs) | `pose`, `cadreMonde` | haute |
| B21 | `f` sur document vide 🤕 | canvas nu, `f` | refus annoncé, pose inchangée ; les trois issues discernables (L86c) | `pose` | moyenne |
| B22 | `f` avec un seul calque visible sur trois | masquer 2 calques, `f` | cadrage sur les calques VISIBLES seuls | `pose`, `state().calques` | moyenne |
| B23 | Rotation du canevas `R` + glisser | `R` tenu, drag 200 px | angle = angle attendu du geste ; `viewWorldBounds` cohérent (aire du rect monde) | `rotation`, `setAngle` | haute |
| B24 | `R` relâché avant le lâcher du pointeur 🤕 | `R` tenu, drag, `keyup R`, drag encore, up | la rotation s'arrête au `keyup` ; aucun latch (L71) | `rotation` | haute |
| B25 | `⇧R` redresse — les DEUX sens | tourner à 37°, `⇧R`, re-tourner, cliquer la pastille | `angle === 0` LITTÉRAL (pas un tour accumulé) ; pastille visible ↔ invisible mesurée au style calculé (L83, L92) | `rotation().pastilleVisible` | haute |
| B26 | Dessin sur canevas tourné | angle 30°, tracer un segment horizontal écran | en monde, le segment fait 30° ; pointe↔pixel aligné à ≤ 1 px | `bake`, `pick` | haute |
| B27 | Culling sur canevas tourné | angle 45°, `?seed=100000`, panner | aucun chunk visible manquant : bbox d'encre réelle, jamais rectangle de cellule (L45) | `state().mounted` | haute |
| B28 | Le trait qui déborde de sa cellule à fort zoom | trait de 2000 px monde, zoom ×60 au MILIEU du trait | le trait reste visible : culling par emprise d'encre, pas par origine de rangement (L45 — « le bleu du fond disparaît ») | `pick`, `state()` | haute |
| B29 | Vol vers un repère (continu, C17) | poser un repère à 1e6 px, `reperesOps.aller` | trajectoire Van Wijk : le trajet tient à l'écran (dézoom intermédiaire mesuré) ; angle INTERPOLÉ si le repère est penché | `reperesOps`, `pose` par frame | moyenne |
| B30 | Zone froide révélée par le vol 🤕 | vol vers une zone jamais visitée | le transitoire de cuisson est MESURÉ (% d'écran en papier par frame) et attesté, pas nié | `pick`, `perf` | moyenne |
| B31 | Pinch à deux doigts (zoom + pan) | deux `pointerdown`, écartement 200→400 px | ancrage au milieu des deux contacts, ≤ 1 px de dérive | `pose` | moyenne |
| B32 | Pinch dont un doigt se lève 🤕 | pinch, `pointerup` d'un seul doigt, continuer à bouger l'autre | bascule propre pinch→pan, sans saut de vue > 5 px | `pose` | haute |
| B33 | Trois doigts pendant un pinch 🤕 | pinch en cours, poser un 3e doigt | pas de saut de vue ; le scrub 3 doigts ne s'arme PAS depuis un pinch en cours (L84) | `scrub`, `pose` | haute |
| B34 | Zoom pendant un tracé 🤕 | down, 10 moves, `wheel` ×4, 10 moves, up | le trait reste continu en MONDE (pas de discontinuité > 2 px monde à la jonction) | `bake` | haute |
| B35 | Resize de fenêtre au repos, alignement | `resize`, puis tracer, dans les 2 modes de composition | pointe↔pixel aligné ; texture de render target `dynamic:true` (L39) | `pick`, `pose` | haute |
| B36 | Pose de caméra restaurée après export | `exporter({cadre:'tout'})` | les SIX champs de `pose()` identiques avant/après — restaurer x/y/zoom seuls ferait glisser la vue | `pose`, `exporter` | haute |

---

# C. Brosses & Brush Studio

15 sections de réglages, une mémoire de 4 emplacements, un bloc d'essai. Règle
qui gouverne la famille : **un réglage neutre est un COURT-CIRCUIT** (L76).

| # | cas | geste précis | oracle ou contre-preuve | sonde `__encre` | prio |
|---|---|---|---|---|---|
| C01 | Les 4 brosses existent et diffèrent | tracer le MÊME geste avec `pen`, `paint`, `tech`, `high` | 4 empreintes de rayon distinctes ; contre-preuve : deux brosses identiques = câblage manquant | `presets`, `bake` | haute |
| C02 | Neutre bit-identique — pression | courbe de pression à l'identité, tracer, comparer au tracé sans réglage | empreinte de POINTS et de PIXELS bit-identiques ; le neutre est court-circuité en tête, pas calculé (L76 : 99 999/100 001 valeurs ne rendaient pas x) | `pression(0)`, `bake` | haute |
| C03 | Contre-preuve du neutre | `__encre.pression(1)` (sabotage) | l'auto-test DOIT passer au rouge, chiffré (L75 temps 1) | `pression(1)` | haute |
| C04 | Courbe de pression à 4 nœuds | poser une courbe convexe extrême, tracer la rampe A16 | rayon = f(pression) recalculé en JS depuis les nœuds, écart ≤ 5e-5 | `pression`, `bake` | haute |
| C05 | Dynamique vitesse → taille | tracer à 0,5 px/ms puis 5 px/ms, même pression | rapport de rayons = rapport prédit par le réglage ; banc à pas de TEMPS constant obligatoire (L77) | `dynamics` | haute |
| C06 | Dynamique neutre | réglage à 0 | bit-identique au sans-dynamique ; sabotage → rouge | `dynamics()`, `dynamics(1)` si exposé, sinon à créer | haute |
| C07 | Stabilisation — le résidu de tremblement | tracé tremblé d'amplitude 4 px à pas de temps constant | résidu ≤ 0,1 px ; contre-preuve : référence prise sur le chemin BRUT donne 7,32 px (L77) | `stabilisation` | haute |
| C08 | Retard affiché du panneau Stabilisation | lire le chiffre affiché | il s'affiche d'abord en ÉCHANTILLONS, et la conversion en ms NOMME ses hypothèses à l'écran ; un seul point de code (L78) | `stabilisation`, texte DOM | moyenne |
| C09 | Prédiction d'entrée | tracé rapide, prédiction ON puis OFF | la prédiction extrapole la SORTIE de la chaîne (positions filtrées), jamais du brut (L77) ; le suffixe prédit est TRONQUÉ au `pointerup`, aucun point fabriqué ne part au document | `prediction` | haute |
| C10 | Prédiction : `ensureGeometry` qui jette 🤕 | forcer l'échec d'allocation (`Float32Array` géant) | le `try/finally` tronque le suffixe : 41 points, pas 45 (L75 : la contre-preuve chiffrée) | `prediction(1)` | haute |
| C11 | Tilt — la lecture matérielle | `pointerType:'pen'`, `tiltX/tiltY` fournis puis ABSENTS | « aucune donnée » ne s'affiche JAMAIS « 0 » ; maximum de session retenu (L81) | `tilt`, overlay `d` | haute |
| C12 | Tilt neutre à trois barrières | réglage tilt à 0, tracé avec tilt fourni | bit-identique ; les trois barrières emboîtées mesurées (L76) | `tilt(1)` | haute |
| C13 | Effilage (taper) des extrémités | tracer 400 px, taper max | profil de rayon colonne par colonne : fuseaux aux deux bouts, plateau au milieu ; mesure LOCALE, jamais l'aire totale (L59) | `bake`, profil par colonne | haute |
| C14 | `taperTip` présent dans TOUS les constructeurs | bouger le curseur `taperTip` | le trait CHANGE ; contre-preuve : avant L79, le curseur bougeait et le trait non — dériver de la structure, jamais réénumérer | `presets`, `bake` | haute |
| C15 | Forme d'embout rond ↔ rectangulaire | basculer, tracer | silhouette d'extrémité recalculée en JS (demi-disque vs rectangle), écart ≤ 1 px | `tessGeo` | moyenne |
| C16 | Mémoire de brosse — aller-retour disque | régler 5 curseurs, sauver dans l'emplacement 2, RECHARGER la page, relire | les 5 valeurs reviennent ; contre-preuve : un champ écrit et jamais relu (L80, le tilt) — un balayage NOMME le champ manquant | `presets`, `localStorage` | haute |
| C17 | Un frère de famille ajouté au type | ajouter un champ témoin à `Required<T>` | `tsc` DOIT signaler tous les sites qui ne l'étalent pas, et aucun de ceux qui l'étalent ; retrait bit-identique (L79, L80) | build | haute |
| C18 | Booléen persisté testé dans ses DEUX valeurs 🤕 | sauver `true`, recharger, sauver `false`, recharger | les deux valeurs survivent ; une valeur par défaut relue par accident ne prouve rien (L80) | `presets` | haute |
| C19 | Bloc d'essai du Studio — coût borné | 20 gribouillis de 500 points dans le bloc d'essai | PLATEAU mesuré (17,8 / 17,3 / 17,8 ms) : la borne plafonne les POINTS cumulés, pas le nombre d'objets (L74) | `perf` | moyenne |
| C20 | Bloc d'essai — pas de cheveu clair entre lots | rendu de 56 000 triangles | lots de 500 avec CHEVAUCHEMENT d'un triangle ; contre-preuve : sans chevauchement, une ligne claire apparaît (L72) | `pick` en zone | moyenne |
| C21 | Bloc d'essai translucide | brosse `high` dans le bloc d'essai | toile OPAQUE reportée ensuite au bon alpha ; sinon les lots se recomposent et le ruban s'auto-assombrit (L72) | `pick` en zone | moyenne |
| C22 | Studio : ouvrir par le bouton Réglages | clic sur le bouton réglages de la sidebar | le panneau est VISIBLE (état d'arrivée mesuré au rendu), pas seulement « aucune erreur » (L90 : ouverture puis auto-fermeture dans le même tour) | `getComputedStyle('#studio')` | **haute** |
| C23 | Studio : les 3 sorties | même bouton, Échap, clic dehors, la croix | les 4 sorties ferment ; l'état FERMÉ prouvé d'abord (L89) | DOM | haute |
| C24 | Studio ouvert pendant un tracé 🤕 | down sur canvas, 10 moves, ouvrir le Studio, 10 moves, up | le trait n'est pas tronqué (L70) ; l'ouverture est refusée ou différée, jamais à moitié | `strokes` | haute |
| C25 | Le Studio n'a aucune annulation (C16) | bouger 5 curseurs, chercher Cancel | ATTESTER l'absence : pas de Cancel/Done, seulement une croix — manquement à « jamais d'état sans sortie » | DOM | haute |
| C26 | Créer une brosse (C14) | chercher le chemin de création | ATTESTER : aucune création dans `src/` — le cas échoue par conception, c'est le résultat | grep + DOM | haute |
| C27 | Réinitialiser une brosse | popover Brosses → Brosse → Réinitialiser | tous les champs reviennent aux valeurs d'usine ; `estUsine` parcourt la STRUCTURE (L79) | `presets` | moyenne |
| C28 | Valeur hors bornes tapée dans un champ 🤕 | taper `999999` puis `-40` puis `abc` dans la taille | clamp aux bornes, aucun NaN dans la géométrie, message de refus | `presets`, `tessGeo` | haute |
| C29 | Curseur glissé jusqu'aux deux extrêmes 🤕 | pouce jusqu'en butée haute puis basse sans relâcher | la pastille suit sans décalage ; passer d'un curseur à l'autre sans relâcher 🤕 : la 2e pastille s'allume | DOM, `presets` | moyenne |
| C30 | Curseurs grisés sous lasso / gomme | activer Lasso puis Gomme | taille+opacité grisés sous lasso, opacité seule sous gomme — état PROUVÉ au rendu (couleur calculée), pas par la classe (L83) | `getComputedStyle` | haute |
| C31 | `[` / `]` et leurs 3 paliers | `]` ×10, `⌘]` ×10, `⇧]` ×10, `⇧⌘]` ×10 | taille +5 %, +1 %, +10 %, opacité +5 % — valeurs recalculées, pas lues sur l'affichage | `presets` | moyenne |
| C32 | Double-clic rapide sur un bouton d'outil 🤕 | deux clics à 60 ms sur Brosses | pas de double bascule (ouvert→fermé→ouvert) qui laisse l'état incohérent avec la pastille | DOM | moyenne |
| C33 | Brosse changée en plein geste 🤕 | down, 10 moves, `keydown H`, 10 moves, up | un seul trait, une seule brosse (celle du posé) | `strokes` | haute |
| C34 | Surligneur et pression (divergence EP) | tracer `high` avec rampe de pression | ATTESTER : chez nous `defPressure:true`, chez EP le surligneur IGNORE la pression — divergence chiffrée, question de gate | `presets`, `bake` | basse |
| C35 | Embout plat forcé du surligneur | tracer `high` | ATTESTER `flat` forcé ; le rond existe dans le moteur — 1 bouton manquant | `presets`, `tessGeo` | basse |
| C36 | Studio ouvert + rejeu vidéo 🤕 | ouvrir le Studio, lancer un rejeu | les entrées sont gelées sauf Échap ; le Studio ne mange pas les touches du rejeu | `rejeuProgres` | basse |
| C37 | Aperçu de brosse et trait réel | comparer l'aperçu du bloc d'essai au trait posé sur le canvas | même profil de rayon ± 5 % ; contre-preuve : un aperçu dessiné depuis une AUTRE source diverge (famille du C18 texte) | `bake`, `tessGeo` | moyenne |
| C38 | Gomme : modes Pixel / Trait, indicateur | basculer Pixel↔Trait | les DEUX boutons rendent des couleurs DIFFÉRENTES (L83 : `cssText` en ligne battait la feuille) ; bascule mesurée dans les deux sens | `getComputedStyle` | haute |
| C39 | Réglages de brosse non persistés | régler taille/opacité, recharger | ATTESTER : taille, opacité, lissage NE persistent pas (documenté) ; si un jour ils persistent, ce cas le signale | `presets` après reload | basse |
| C40 | Passage brosse → gomme → brosse | `B`, tracer, `E`, effacer, `B`, tracer | la brosse retrouve ses réglages exacts (empreinte de structure) | `presets` | moyenne |

---

# D. Gomme

La gomme pixel **masque** (écriture de profondeur), elle n'efface pas — c'est le
mur nommé n°2 du gate manuel. Tout cas de cette famille exige une **garde de
prémisse** : ne rien conclure si l'effacement n'a rien mordu (L95).

| # | cas | geste précis | oracle ou contre-preuve | sonde `__encre` | prio |
|---|---|---|---|---|---|
| D01 | Gomme pixel sur document à UN SEUL calque | 1 calque, 1 trait, gomme pixel en travers | l'encre disparaît — mode le plus PAUVRE (chemin direct sans depth buffer) : c'est exactement là que la gomme n'a JAMAIS marché en silence (L52) | `porteeGomme`, `pick` en zone | **haute** |
| D02 | Contre-preuve de D01 | même geste, gomme passant à 60 px du trait | garde de prémisse : si rien n'est mordu, le cas est INCONCLUANT, pas vert (L57c, L95) | `pick`, `porteeGomme` | haute |
| D03 | Gomme en composite (≥ 2 calques) | 2 calques, trait sur le bas, gomme sur le haut | comparer des pixels lus dans le MÊME mode de composition seulement (L57b : le chemin direct rend pré-papier, alpha < 255) | `state().composite`, `pick` | haute |
| D04 | Un clic de gomme = UN trait | `pointerdown`+`pointerup` sur un empilement de 5 traits, sans move | un seul trait touché (le dessus) ; contre-preuve : le micro-tremblement du clic ne doit pas tout emporter (L19) | `strokes`, `history` | haute |
| D05 | Seuil de vrai déplacement | clic avec 3 moves de 0,4 px | toujours UN seul trait | `strokes` | haute |
| D06 | Gomme sur zone vide 🤕 | passer la gomme sur du papier | aucun pas d'undo créé, aucun trait de gomme persisté inutile ; message ou silence, mais comportement STABLE sur 10 répétitions | `history`, `strokes.length` | moyenne |
| D07 | Gomme interrompue par sortie de fenêtre 🤕 | down, moves, sortir du cadre, up dehors | le pas d'undo est complet : la gomme ne perd pas un hit (L70 : porteur de geste) | `history`, `pick` | **haute** |
| D08 | Gomme + `pointercancel` 🤕 | down, moves, cancel | l'état `erasing` retombe à faux au point de sortie du trait, pas seulement en fin de geste (L49) | `state()` | haute |
| D09 | Portée : calque actif seul | 3 calques avec encre, portée « actif », gomme en travers | seul le calque actif est mordu ; `porteeGomme()` explique POURQUOI chaque calque est dedans ou dehors (L64) | `porteeGomme` | haute |
| D10 | Portée : tous les calques | même geste, portée « tous » | les 3 calques mordus ; contre-preuve : le calque VERROUILLÉ est épargné, l'INVISIBLE aussi | `porteeGomme` | haute |
| D11 | Portée épargne le verrouillé | verrouiller le calque 2, gomme « tous » | `mord:false` sur le calque 2, et l'encre y est intacte — l'absence de pixels seule serait aussi bien celle d'un bug (L64) | `porteeGomme` | haute |
| D12 | Le trait effacé ne réapparaît PAS sous le lasso (C1) | gomme sur un trait, puis lasso qui passe dessus | le spectre est mort : le trait effacé n'est pas sélectionnable ; testé dans les QUATRE modes (lasso, polygone, rectangle, ellipse) | `state().selection`, `pick` | **haute** |
| D13 | Le spectre sur encre TRANSLUCIDE (mur nommé n°1) | même geste, brosse `high` | ATTESTER l'échec : la RenderTexture du filtre alpha n'a pas de depth buffer, le test réussit toujours (GL ES 3.0 §4.1.5) — cas rouge ASSUMÉ, il documente le mur | `pick` en zone, `teinte` | **haute** |
| D14 | Encre masquée reste masquée pendant le drag | gommer partiellement un trait, le sélectionner, le déplacer | le trou SUIT pendant TOUT le geste (surligneur compris) ; contre-preuve : sans le correctif `8ce0ab1`, l'encre revient pleine pendant le drag | `pick` par frame, `encreCopie` | **haute** |
| D15 | Le prix du translucide pendant le drag | déplacer un surligneur gommé | ATTESTER : les croisements FONCENT pendant le geste et redeviennent plats au lâcher — comportement accepté par Reda, mesuré | `pick` en zone | moyenne |
| D16 | Une gomme voyage avec l'encre qu'elle sculpte | sélection multi-calques contenant encre + gomme, déplacer | les bandes de gomme partent AVEC, ordre relatif des ids préservé (L53) ; contre-preuve : sans, l'encre arrive rebouchée et les trous restent orphelins | `encreCopie`, `pick` | haute |
| D17 | Copie vers un autre calque emporte les gommes | ⌘C puis coller sur le calque 3 | mêmes trous à l'arrivée (L53 corollaire) | `pick` en zone | haute |
| D18 | Fusion de calques et gomme | 2 calques dont un gommé, fusionner | le résultat garde les trous ; la fusion ramène à un calque donc au chemin DIRECT — c'est le cas qui avait masqué L52 | `state().composite`, `pick` | haute |
| D19 | Gomme mode Trait | mode Trait, clic sur un trait | le trait entier disparaît du document (`deleted`), pas un masquage | `strokes`, `history` | haute |
| D20 | Gomme mode Trait sur un groupe | clic sur un trait groupé | comportement annoncé et stable ; pas de suppression silencieuse d'un frère | `strokes` | moyenne |
| D21 | ⌘Z après une gomme pixel | gommer, ⌘Z | l'encre revient EXACTEMENT (empreinte pixel bit-identique après attente du fondu, L46) | `history`, `pick` | haute |
| D22 | ⌘Z après une rafale de gommes 🤕 | 30 clics de gomme, ⌘Z ×30 | 30 pas d'undo, pas 1 ni 60 ; état final bit-identique au départ | `history` | haute |
| D23 | Gomme à zoom ×1 vs ×40 | même geste aux deux zooms | le trou a la même taille MONDE ; une sonde à un seul zoom ne prouve rien sur un moteur à LOD (L61) | `pick`, `bake` | haute |
| D24 | Gomme puis aller-retour de zoom | gommer, zoom ×100, retour ×1 | le trou survit à la recuisson LOD (L66) | `pick` | haute |
| D25 | Gomme en `?legacy=1` 🤕 | gomme pixel sur le moteur legacy | ATTESTER : inerte par construction ; la garde de prémisse doit ÉCARTER ce cas au lieu de le déclarer rouge (L95) | `porteeGomme`, `pick` | moyenne |
| D26 | Gomme pendant un pan 🤕 | `Space` tenu, gomme active, drag | le pan gagne, aucun effacement — ou l'inverse, mais UN comportement, annoncé | `pose`, `pick` | moyenne |
| D27 | Curseur de gomme (contour) | déplacer le pointeur sans cliquer, gomme active | le contour suit à ≤ 1 px et disparaît au changement d'outil (état sans sortie interdit) | DOM | basse |
| D28 | Gomme à opacité (grisée) | vérifier que le curseur d'opacité est inactif sous gomme | grisé PROUVÉ au rendu (L83) | `getComputedStyle` | basse |

---

# E. Sélections & lasso

Cinq constats de Reda ouverts ici (C4 à C8). Le lasso est aussi la moitié du
chantier « booléens sur contours » (mur nommé n°2).

| # | cas | geste précis | oracle ou contre-preuve | sonde `__encre` | prio |
|---|---|---|---|---|---|
| E01 | Le lasso suit le tracé dessiné (C4) | lasso en forme de haricot concave, 120 sommets, autour de 3 traits sur 6 | oracle indépendant : `pointInPoly` recalculé en JS sur le centroïde de chaque trait — la sélection doit ÉGALER l'ensemble prédit | `state().selection`, `polyRule` | **haute** |
| E02 | Contre-preuve de E01 | saboter la règle d'appartenance (`polyRule(1)`) | l'auto-test passe au rouge, chiffré | `polyRule` | haute |
| E03 | Règle pair-impair vs non-nulle | lasso en 8 qui se recroise | comportement conforme à la règle DÉCLARÉE ; le croisement doit être tranché, pas laissé au hasard flottant (L62) | `polyRule`, `bool` | haute |
| E04 | Lasso qui se referme sur lui-même 🤕 | tracer un lasso dont la fin recroise le début 4 fois | pas d'explosion de croisements ; plafond de croisements ≥ besoin réel — un plafond à 64 sur-sélectionnait de 71 % (L96b) | `polyRule`, `state().selection` | **haute** |
| E05 | Lasso qui ne touche rien 🤕 | lasso de 200 px dans une zone vide | 0 trait sélectionné, la barre de sélection n'apparaît PAS, aucun pas d'undo | `state().selection`, DOM | haute |
| E06 | Lasso d'un seul point 🤕 | down/up sans move, outil lasso | interprété comme un CLIC (prendre le trait visé), pas comme un polygone dégénéré | `state().cheminOuvert`, `state().selection` | haute |
| E07 | Lasso de 2 sommets 🤕 | down, un move, up | aucun crash, aucune sélection fantôme | `polyRule` | moyenne |
| E08 | Lasso de 300 sommets sur `?seed=100000` | lasso long et dense, caméra ÉPINGLÉE | mesurer aux DEUX bouts du domaine : un garde validé à `?seed=1` avec 20 sommets a un taux de fuite inconnu (L62) | `state()`, `decoupeEnAttente` | **haute** |
| E09 | Rectangle strict (C5) | mode Rectangle, drag diagonal 400×250 | oracle : les 4 côtés du chemin sont exactement axés (tolérance 0,5 px) ; Reda voit « traits droits !!? » — attester l'écart | `state().cheminOuvert`, `polyRule` | **haute** |
| E10 | Ellipse stricte (C5) | mode Ellipse, drag 400×250 | oracle : écart max à l'ellipse recalculée en JS ≤ 1 px monde | `state().cheminOuvert` | **haute** |
| E11 | Rectangle à drag nul 🤕 | mode Rectangle, down/up au même point | pas de rectangle de 0×0 sélectionnant tout | `state().selection` | haute |
| E12 | Polygone : reprendre un lasso levé | mode Polygonal, 5 taps, lever, 3 taps de plus, `⏎` | le chemin est UN seul polygone de 8 sommets ; `cheminOuvert` le dit en direct (L64 : « pourquoi ce tap n'a-t-il pas fait ce que j'attendais ? ») | `state().cheminOuvert` | haute |
| E13 | Polygone abandonné par Échap 🤕 | 5 taps, `Échap` | chemin vidé, aucun état résiduel, `cheminOuvert === null` | `state().cheminOuvert` | haute |
| E14 | Polygone laissé ouvert puis changement d'outil 🤕 | 5 taps, `keydown B` | le chemin est abandonné proprement — pas d'état sans sortie | `state().cheminOuvert` | haute |
| E15 | Automatic — seuil de distance de couleur (C6) | mode Automatic, clic sur un trait bleu, seuil 20 puis 60 | oracle : `distCouleur` recalculé en JS ; le nombre de traits pris doit croître MONOTONEMENT avec le seuil | `auto`, `distCouleur` | haute |
| E16 | Contre-preuve du seuil | `distCouleur(1)` | rouge chiffré | `distCouleur` | haute |
| E17 | Automatic est incompréhensible (C6) | clic Automatic sans réglage visible | ATTESTER : aucun indicateur du seuil actif à l'écran = état sans indicateur (règle UX) | DOM | haute |
| E18 | Même couleur / même brosse / même calque | poser 3 couleurs × 2 brosses × 2 calques, tester les 3 attributs | oracle : ensembles recalculés depuis `strokes` en JS | `state().selection`, `strokes` | moyenne |
| E19 | ⌘A puis ⇧⌘A | ⌘A, mesurer, ⇧⌘A | ⌘A prend tous les traits VIVANTS et visibles ; ⇧⌘A vide ; les deux sens (L92) | `state().selection` | haute |
| E20 | ⌘A avec un calque masqué 🤕 | masquer le calque 2, ⌘A | les traits masqués sont-ils pris ? Comportement UNIQUE et annoncé, stable sur 10 essais | `state().selection`, `state().calques` | haute |
| E21 | Booléen Ajouter (⇧-lasso) | sélection de 3, ⇧-lasso sur 2 autres | union exacte ; c'est le geste qui n'était dans AUCUN banc et portait le bug C3bis (L94) | `bool`, `state().selection` | **haute** |
| E22 | Booléen Retirer (⌥-lasso) | sélection de 5, ⌥-lasso sur 2 | différence exacte ; les caps des morceaux ne doivent PAS être réinventés (L94) | `bool`, `split` | **haute** |
| E23 | Booléen Intersecter | deux lassos qui se chevauchent | intersection recalculée en JS | `bool` | haute |
| E24 | Booléen Inverser | sélection de 3 sur 10, Inverser | 7 exactement, et re-Inverser rend les 3 (aller-retour) | `bool` | haute |
| E25 | Booléen sur sélection vide 🤕 | aucune sélection, ⇧-lasso | équivaut à un lasso simple, pas un crash | `bool` | moyenne |
| E26 | Clic = prendre le trait visé | clic sur un empilement de 4 | le trait du DESSUS ; ⌘clic prend celui de dessous, puis le suivant (cyclage annoncé) | `state().selection` | haute |
| E27 | Clic sur du papier 🤕 | clic dans le vide avec une sélection vivante | la sélection se vide, la barre disparaît | `state().selection`, DOM | haute |
| E28 | Teinte de sélection visible sur encre OPAQUE | sélectionner un trait opaque, mesurer | moyenne de ZONE, jamais au pixel (L67a : fonction de transfert raide, 0,45 → 251/255) ; ATTESTER le défaut pré-existant | `teinte`, `teinteSel` | haute |
| E29 | Contre-preuve de la teinte | `teinteSel(1)` | rouge chiffré | `teinteSel` | haute |
| E30 | Fourmis / liseré de sélection | activer les hachures | la zone de mesure EXCLUT le liseré — l'inclure fabrique un faux positif dans les 3 modes (L95) | `signaletique`, `frontiereReset` | haute |
| E31 | Sélection puis undo au milieu d'un drag 🤕 | sélectionner, commencer à déplacer, ⌘Z sans lâcher | le geste est clos ou l'annulation refusée — jamais un mesh orphelin visible à jamais (L49b) | `state().mounted`, `pick` | **haute** |
| E32 | Suppr pendant un drag de sélection 🤕 | drag en cours, `Suppr` | pas de géométrie d'un trait `deleted` réinsérée dans le chunk en fin de geste (L49c : fantôme cuit) | `strokes`, `pick` | **haute** |
| E33 | Échap pendant un drag 🤕 | drag en cours, Échap | tous les meshes de drag démontés, sur TOUS les chemins de sortie (L49, L95) | `state().mounted` | haute |
| E34 | Sélection déplacée en vue DENSE | `?seed=100000`, sélectionner, déplacer | l'epoch des traits déplacés reste rafraîchi : pas de purge en plein geste, pas de tuile périmée qui montre l'ancienne position (L49a) | `state()`, `pick` | **haute** |
| E35 | Encre visible pendant TOUT le déplacement | sélectionner, déplacer sur 8 étapes | l'encre est visible aux 8 étapes ; contre-preuve : le fondu de naissance qui redémarre chaque frame rendait alpha ≈ 0 (L47) | `pick` par étape | haute |
| E36 | Sélection déplacée puis re-sélectionnée (C3) | déplacer un morceau, le re-sélectionner, le re-déplacer | les extrémités ne se déforment pas — corrigé `ae2d476`, non-régression | `bake`, `tessGeo` | haute |
| E37 | Nudge aux flèches | sélection, 20 × `→`, puis `⇧→` | déplacement = 20×1 puis 1×10 unités monde ; la salve retombe à faux ≤ 500 ms après la dernière touche AVANT toute mesure pixel | `state().nudge`, `bake` | haute |
| E38 | Nudge interrompu par un clic 🤕 | salve de flèches en cours, clic ailleurs | le pas d'undo est clos, pas amendé après coup | `history`, `state().nudge` | moyenne |
| E39 | Recentrer la vue sur la sélection | sélectionner, Recentrer | pose de départ CHOISIE pour rendre les trois issues discernables ; `pin()` du harnais NE DOIT PAS être appelé avant la mesure (L86a) | `pose`, `cadreMonde('selection')` | **haute** |
| E40 | Verrou d'objet | verrouiller la sélection, tenter de la déplacer | refus annoncé ; « Tout déverrouiller » rend l'état initial (les deux sens) | `state()`, DOM | moyenne |
| E41 | Grouper / dégrouper | ⌘G sur 4 traits, déplacer, ⇧⌘G | le groupe bouge d'un bloc ; après dégroupage, les 4 traits gardent leur `order` | `state()`, `ordreEmpreinte` | moyenne |
| E42 | Simplifier le tracé — le modal ne se referme pas (C8) | sélection, Simplifier, Appliquer | ATTESTER : le modal reste ouvert après Appliquer = défaut ; et le bilan `simplify()` doit chiffrer −n % de points et la déviation max | `simplify`, DOM | haute |

---

# F. Découpe — ciseaux, cutter, lasso partiel, booléens sur contours

La famille la plus accidentée du projet (L56, L59, L61, L62, L65, L66, L68, L69,
L94, L96). Axes de banc obligatoires : brosse opaque ET translucide, trait droit
ET **plus épais que son rayon de courbure**, morceau NEUF et morceau DÉJÀ COUPÉ.

| # | cas | geste précis | oracle ou contre-preuve | sonde `__encre` | prio |
|---|---|---|---|---|---|
| F01 | Une coupe réussie est ANNONCÉE | ciseaux, clic sur un trait | éclair de 600 ms en couleurs ALTERNÉES ; contre-preuve : sans signal, succès et échec sont indiscernables — c'est un bug quel que soit l'état du code (L64) | `lame`, DOM | **haute** |
| F02 | Une coupe crée 2 traits, image identique | 1 trait, 1 coup de ciseaux | `strokes.length` +1, empreinte pixel identique au pixel près (1 580 px avant/après) | `split`, `pick` | haute |
| F03 | Un clic de gomme sur une moitié n'efface que celle-là | après F02, gomme mode Trait sur la moitié gauche | seule la gauche disparaît — la preuve STRUCTURELLE que la coupe a eu lieu | `strokes` | haute |
| F04 | Le rayon est BAKÉ, pas re-simulé | découper un zigzag tracé à la SOURIS (pression simulée) | oracle : rayon par point du morceau = rayon par point du parent aux mêmes abscisses, ≤ 1 % ; contre-preuve : re-simulation → gros pâtés (L56a) | `bake`, `tessGeo` | **haute** |
| F05 | Écart LOCAL de largeur, pas l'aire globale | mesurer F04 | métrique = largeur par colonne d'écran ; l'aire totale ne bougeait que de ×1,01 là où l'écart local valait ×25 (L59) | profil par colonne + `bake` | **haute** |
| F06 | Départ lent dans le banc de découpe | tracer avec départ lent puis découper | `perfect-freehand` SAUTE les premiers points tant que la longueur < `size` : sans départ lent, le banc valide un régime que la main ne produit jamais (L59b, glissement de 9,8 px) | `bake` | **haute** |
| F07 | Les morceaux PARTAGENT l'`order` du parent | découper un surligneur en 4 | oracle : `order` identique aux 4 morceaux ; contre-preuve : `order` distincts → +55 % d'alpha à chaque jonction, visible seulement au zoom de TRAVAIL ×6 (L61) | `ordreEmpreinte`, `state().nextOrder` | **haute** |
| F08 | Mesurer la jonction au bon zoom | F07 mesuré à ×1 puis à ×6 puis ×40 | à ×1 : « zéro pixel plus sombre » — faux négatif. Une sonde à UN seul zoom ne prouve rien (L61) | `pick` en zone × 3 zooms | **haute** |
| F09 | Un morceau coupé n'est pas dé-gommé | gommer un trait, le couper, observer | la gomme d'`order` inférieur mord toujours les morceaux (L56b) | `pick`, `ordreEmpreinte` | haute |
| F10 | Embout PLAT à la coupure (C2) | couper, mesurer le profil de bord colonne par colonne | 0 px avant x=399, pleine hauteur à x=400 ; contre-preuve : retirer le disque du dernier point laisse une rampe de 386 à 400 (L65) | profil par colonne, `tessGeo` | **haute** |
| F11 | Le bout coupé survit à un aller-retour de zoom | couper, zoom ×100, retour, re-mesurer | le drapeau de tranchage est posé dans TOUS les constructeurs d'options — la recuisson LOD ne doit pas rendre l'arrondi (L66) | `tessGeo` avant/après | **haute** |
| F12 | Couper un morceau DÉJÀ coupé (C2, L94) | couper, puis recouper une moitié | le nouveau morceau garde son bout plat d'origine : `capStart` lu sur `s.brush`, jamais présumé `true` — 3 découpeurs sur 4 le présumaient | `split`, `tessGeo` | **haute** |
| F13 | Compte des morceaux PLATS des deux côtés | A/B au stash sur F12 | assertion = COMPTE de bouts plats, pas « au moins un bout plat » (vrai des deux côtés, L94) | `tessGeo`, `bake` | **haute** |
| F14 | Booléens : les caps traversent l'aller-retour | ⇧-lasso sur un morceau déjà coupé | `runsVersIntervalles` ne doit pas perdre les caps puis les réinventer ; la brosse du morceau est PERSISTÉE, le mensonge s'écrit au document (L94) | `bool`, `split` | **haute** |
| F15 | Clip par demi-plan, pas projection | couper une COURBE dont la brosse est plus épaisse que le rayon de courbure | oracle : sommet glissé LE LONG du cercle jusqu'à l'intersection cercle∩plan ; contre-preuve : projeter ouvre un croissant clair de 41 px (L69) | `transverseOracle`, `pick` | **haute** |
| F16 | Le tranchage net sur du TRANSLUCIDE | même coupe sur un surligneur | ATTESTER la couture claire (1 264 px, creux 250→184) ; le tranchage est réservé à l'opaque (`netCut`), le translucide garde la géométrie d'avant (L68) — parité vérifiée au chiffre | `pick` par colonne | **haute** |
| F17 | Le cutter (lame) sur trait opaque | lame en travers de 5 traits | seuls les traits opaques du calque actif sont tranchés ; `lame()` chiffre le bilan | `lame` | haute |
| F18 | Cutter en ligne droite (⌥) | ⌥ + drag | la lame est exactement droite (2 points), écart ≤ 0,2 px | `lame` | moyenne |
| F19 | Cutter qui ne touche rien 🤕 | lame dans le vide | bilan à 0, aucun pas d'undo, message ou éclair « rien coupé » | `lame`, `history` | haute |
| F20 | Rejouer le MÊME lasso ne redécoupe plus | lasso de 300 sommets, caméra épinglée, rejouer 3 fois | oracle : 0 morceau créé aux passes 2 et 3 ; ATTESTER la fuite si elle persiste (62 puis 36 morceaux mesurés en pair-impair, L62) | `state().decoupesEnAttente`, `strokes.length` | **haute** |
| F21 | La sélection partielle ne MUTE rien | lasso à cheval sur 3 traits, sans lâcher | `strokes.length` INCHANGÉ tant que `decoupesEnAttente > 0` — un geste non destructif ne peut pas accumuler (L62) | `state().decoupesEnAttente` | **haute** |
| F22 | Matérialisation au lâcher | lâcher le lasso de F21 | `decoupesEnAttente` retombe à 0, morceaux créés une seule fois | `decoupeEnAttente`, `composeClips` | haute |
| F23 | Garde d'arc — il MORD encore | 12 coupes rapprochées autour d'une coupe antérieure, 4 presets réels | oracle : le garde change 1,00 % des positions sur Stylo, 2,99 % sur Pinceau, 0 % sur Technique et Surligneur ; A/B au stash identique au trait près (11 tranchés, 22 morceaux, 14 vivants) | `decoupeGarde` | haute |
| F24 | Une garde jamais atteinte n'est pas une protection | balayer le domaine de `decoupeGarde` | tout seuil inatteignable est SIGNALÉ (L82, L58) | `decoupeGarde` | moyenne |
| F25 | Recoller ⌘J deux morceaux contigus | couper puis ⌘J | exige les deux embouts exactement `false` ; l'aller-retour couper→recoller redevient NEUTRE (empreinte bit-identique) | `bake`, `tessGeo` | haute |
| F26 | ⌘J sur deux morceaux non contigus 🤕 | sélectionner 2 morceaux éloignés, ⌘J | refus ANNONCÉ, aucune géométrie inventée | `history`, DOM | haute |
| F27 | ⌘J sur un seul trait 🤕 | 1 trait sélectionné, ⌘J | refus annoncé | DOM | moyenne |
| F28 | L'oracle de découpe existe et est exact | `transverseOracle(baked, poly)` sur 6 cas | l'oracle est une implémentation exacte-mais-chère HORS production : c'est lui qui tranche là où les pixels ont déjà validé un aperçu faux de 40 % (L96) | `transverseOracle` | **haute** |
| F29 | Le banc de découpe se SABOTE avant de servir | 4 mutations : tangente unilatérale, rayon figé, tampon, règle d'appartenance | les 4 doivent le faire échouer ; un banc qui survit à un sabotage ne protège pas de ce sabotage (L96a) | `transverse`, `transverse2` | **haute** |
| F30 | Chaque MOITIÉ mesurée, pas l'union | découpe partielle, mesurer pris ET reste | oracle : rayon du premier point du morceau pris, position exacte où le reste s'arrête — une métrique d'union est aveugle à une paire de défauts symétriques (L96c) | `transverse2`, `bake` | **haute** |
| F31 | Exemption plus fine que le pas de grille | relire les tolérances du banc | tout proxy d'exemption doit être STRICTEMENT plus fin que le pas de grille (12 px > 10 px = défaut invisible, L96d) | — (revue du harnais) | haute |
| F32 | Aperçu de découpe et gomme pixel (L95) | gommer un trait, armer un aperçu de découpe dessus | l'aperçu subit le depth de son calque : le trou reste ; contre-preuve : sortir l'ENCRE du champ lui retire le trou | `pick` en zone | **haute** |
| F33 | L'aperçu n'est pas NOIR | aperçu sur brosse standard et sur surligneur | oracle de COULEUR : (91,162,208) attendu, pas (55,92,122) ni (0,0,0) — une sonde qui compte « de l'encre » ne voit pas une encre de mauvaise couleur (L95) | `pick` RVB en zone | **haute** |
| F34 | Profondeur du mesh sur cible SANS depth buffer | mono-calque SANS gomme, aperçu de découpe sur un trait ancien | le trait en aperçu ne passe pas DEVANT les récents : le compteur `depthMeshes` force le composite (L63 — mesuré 28,28,30 → 46,146,69) | `state().composite`, `pick` | **haute** |

---

# G. Calques

| # | cas | geste précis | oracle ou contre-preuve | sonde `__encre` | prio |
|---|---|---|---|---|---|
| G01 | Le panneau Calques est FERMÉ au chargement | reload, lire l'état | `display` calculé = none ; c'est l'état FERMÉ qui doit être prouvé d'abord — mesurer l'ouvert seul, c'est mesurer l'état que le bug rend permanent (L89) | `getComputedStyle('#calques')` | **haute** |
| G02 | Les trois portes d'ouverture | bouton, touche `L`, pastille | les trois ouvrent ET ferment ; jamais de `display` sur l'id NU d'un élément piloté par une classe (L89) | `getComputedStyle` | **haute** |
| G03 | Ajouter un calque | bouton + | +1 rangée, calque actif = le nouveau, `orderIndex` cohérent | `state().calques`, `layerHooks` | haute |
| G04 | Supprimer le dernier calque 🤕 | supprimer jusqu'à 0 | refus annoncé sur le dernier, ou création automatique d'un vide — comportement UNIQUE | `state().calques` | haute |
| G05 | Renommer avec une chaîne vide 🤕 | renommer en `""` puis en 300 caractères | nom par défaut restauré / tronqué, pas de rangée sans étiquette | `state().calques` | moyenne |
| G06 | Vignette d'un calque plein n'est pas blanche | tracer, attendre, lire la vignette | la vacuité se prouve sur le DOCUMENT (compteur d'encre par calque), jamais sur une structure de rendu (L48) | `layerHooks`, `state().calques` | **haute** |
| G07 | Vignette avec contenu HORS VUE | tracer, zoomer très loin ailleurs | la dernière bonne vignette est CONSERVÉE ; contre-preuve : capture cadrée sur la vue rend blanc (L43) | vignette DOM | **haute** |
| G08 | Seuil de capture atteignable | traits plus longs que l'écran (ratio mesuré 0,644) et sortant par la droite (0,58) | accepté dès ≥ 35 % du contenu ou ≥ 25 % de l'écran ; un seuil inatteignable est un refus déguisé (L48b) | vignette DOM | **haute** |
| G09 | Vignette d'un calque COLLÉ | coller 3 calques, lire les 3 vignettes tout de suite | la capture REFUSE un champ encore en mouvement (< 300 ms depuis `lastAddAt`) et réessaie — le calque reste sale (L54) | vignettes DOM, attente réelle | **haute** |
| G10 | Basculement de l'œil invalide le mémo | caméra garée, `setVisible` puis `toggleSolo` | la vignette CHANGE : tout écrivain de `root.visible` invalide le mémo d'invariance (L51a) | `layerHooks`, vignette | **haute** |
| G11 | `root.visible` et `blendMode` ont des sorts opposés | mesurer les deux sur la même racine | l'extraction respecte `visible` (350 px → 0 → 350) et IGNORE le `blendMode` — chacune se mesure, aucune ne s'infère de l'autre (L51b, L38) | `pick`, `layerHooks` | haute |
| G12 | Modes de fusion FONT quelque chose | Normal → Multiply → Screen → Add → Overlay | oracle : composition recalculée en JS depuis deux aplats connus ; jamais de propriété de rendu sur la RACINE d'une passe (L38) | `pick` en zone, `layerHooks` | **haute** |
| G13 | Opacité de calque | 100 % → 50 % → 0 % → 100 % | alpha moyen de zone linéaire ; aller-retour bit-identique | `pick`, `state().calques` | haute |
| G14 | Alpha Lock | verrouiller l'alpha, tracer par-dessus et à côté | encre déposée SEULEMENT sur l'encre sous-jacente ; sonder au milieu géométrique du trait est FAUX là (L44b) | `pick` en zone d'encre prouvée | **haute** |
| G15 | Solo — avec sortie | activer Solo, chercher l'indicateur et la sortie | jamais d'état sans indicateur ni sortie (règle UX de Reda) ; les deux sens au rendu | DOM, `state().calques` | haute |
| G16 | Fusionner deux calques | 2 calques, fusionner | encre conservée au pixel (moyenne de zone) ; gommes conservées (D18) ; `order` relatifs préservés | `ordreEmpreinte`, `pick` | haute |
| G17 | Fusion qui ramène à UN calque | fusionner jusqu'à 1 | bascule composite → direct détectée ; toute fonction dépendant du depth buffer force son mode (L52, L63) | `state().composite` | **haute** |
| G18 | Réordonner par glisser-déposer | glisser la rangée 3 en position 1 | `dropTargetIndex` inchangé par le fantôme de drag ; l'empilement rendu suit | `layerHooks`, `ordreEmpreinte` | haute |
| G19 | Deux glissers de rangées SIMULTANÉS 🤕 | deux `pointerdown` sur deux rangées, glisser les deux | `clearGaps()` retire TOUS les `.drop-gap` avant chaque mesure — sinon le drop est mal ciblé (L55) | `layerHooks`, DOM | **haute** |
| G20 | Glisser une rangée hors du panneau 🤕 | drag jusqu'en dehors, lâcher | aucun réordre, fantôme retiré, aucune rangée fantôme | DOM, `state().calques` | haute |
| G21 | Clic droit sur une rangée | ouvrir `#calque-menu` | s'ouvre ET se ferme (Échap, clic dehors) | DOM | moyenne |
| G22 | Calque masqué pendant une sélection 🤕 | sélectionner 5 traits, masquer leur calque | la sélection reste cohérente : soit elle se vide, soit elle survit — annoncé, stable | `state().selection`, `state().calques` | **haute** |
| G23 | Calque verrouillé pendant un drag 🤕 | drag en cours, verrouiller le calque | le geste se termine proprement, aucun mesh orphelin | `state().mounted` | haute |
| G24 | Vider le calque (scrub 3 doigts) | geste de scrub franc | le calque se vide, un pas d'undo existe, ⌘Z rend tout | `scrub`, `history` | haute |
| G25 | Cercle à trois doigts NE VIDE PAS 🤕 | tracer un cercle à 3 contacts | contre-preuve n°1 du détecteur : un cercle projeté sur un axe est une sinusoïde ; la garde porte sur la dérive PERPENDICULAIRE (0,35 × amplitude), pas sur un seuil plus sévère (L84) | `scrub` | **haute** |
| G26 | Six autres régimes inertes 🤕 | hachures, deux doigts, tap, pincement, faible amplitude, lent | les 6 doivent être INERTES ; un faux positif destructeur se teste par ses contre-preuves d'abord (L84) | `scrub` | **haute** |
| G27 | Un demi-tour fautif DÉSARME le geste | scrub avec un demi-tour à 45° | le geste est désarmé, pas exécuté | `scrub` | haute |
| G28 | Ciblage du fond de canvas | sélectionner « Fond de canvas » dans le panneau | changer la couleur affecte le fond, pas un calque | `pick`, `themes` | moyenne |
| G29 | 20 calques 🤕 | créer 20 calques, tracer sur chacun | temps de frame stable ; composite ne s'effondre pas | `perf`, `state().calques` | moyenne |
| G30 | Copier un calque avec ses effets | dupliquer un calque portant un flou | les effets suivent ; `fxDoc()` identique | `fx`, `fxDoc` | moyenne |
| G31 | Pastille « ≈ » d'effets | poser un flou, lire la pastille | présente ↔ absente mesurée au rendu, dans les deux sens (L83) | `fx`, `getComputedStyle` | moyenne |
| G32 | Traits déplacés entre calques gardent leur ordre | sélection multi-calques, copier vers un autre | `ordreEmpreinte` prédictible ; l'ordre de création fait foi (L12, L56b) | `ordreEmpreinte` | haute |
| G33 | Compress ZIndexes en simulation | `compressOrders(true)` | ne mute RIEN : `strokes.length` et `ordreEmpreinte` inchangés | `compressOrders`, `ordreEmpreinte` | haute |
| G34 | Compress ZIndexes appliqué | `compressOrders(false)` | l'empreinte d'EMPILEMENT est STRICTEMENT identique (comparer les `order` eux-mêmes ne prouverait rien, ils changent tous) | `ordreEmpreinte` | **haute** |
| G35 | Compress pendant un geste 🤕 | drag en cours, `compressOrders(false)` | REFUS explicite ; reconstruire le champ sous un glissement laisserait le geste sur des meshes démontés | `compressOrders` | haute |
| G36 | Plancher de profondeur | pousser `nextOrder` vers 1,2 M | `plancherOrdre` mesuré en ABSOLU, pas par écart avec `strokes.length` (deux unités, l'écart s'inverse dès la découpe) | `state().plancherOrdre` | moyenne |

---

# H. Couleurs, palettes, pipette

| # | cas | geste précis | oracle ou contre-preuve | sonde `__encre` | prio |
|---|---|---|---|---|---|
| H01 | Aller-retour de conversion couleur | 1 000 tirages TSL → RVB → hex → TSL | `colorRoundTrip()` : écart nul en 8 bits ; contre-preuve = `colorRoundTrip` saboté | `colorRoundTrip` | haute |
| H02 | Le carré saturation/luminosité | glisser du coin blanc au coin noir | oracle : couleur recalculée en JS depuis la position normalisée, écart ≤ 1/255 | `colorRoundTrip`, DOM | haute |
| H03 | Le latch du carré 🤕 | `pointerdown` dans le carré, lâcher HORS du carré, puis bouger la souris | la couleur ne change PLUS : `svDrag` a une sortie sur `window` filtrée par porteur (L71 — mesuré `#8fa1b3` → `#030e19` avant correctif) | `pick` de la pastille, DOM | **haute** |
| H04 | Disque : anneau de teinte + disque sat/lum | glisser l'anneau sur 360° | teinte monotone, pas de saut à 0/360 | DOM, `colorRoundTrip` | moyenne |
| H05 | Double-clic dans le disque = valeurs pures | double-clic | snapping à une valeur PURE nommée, annoncé | DOM | basse |
| H06 | Réticule scindé | primaire ≠ secondaire | les deux moitiés du réticule montrent les deux couleurs, prouvé au rendu | `pick` | basse |
| H07 | Les 5 modes d'Harmonie | parcourir les 5 | oracle : angles de teinte recalculés (complémentaire 180°, triade 120°…), écart ≤ 0,5° | DOM | moyenne |
| H08 | Onglet Valeur — hex tapé à la main | taper `#3f7fd0`, `3f7fd0`, `#zzz` 🤕, `#fff` | les valides sont acceptées, l'invalide REFUSÉE avec message, aucune couleur noire silencieuse | DOM, `colorRoundTrip` | haute |
| H09 | Valeur hors bornes dans TSL 🤕 | taper `H=400`, `S=-20` | clamp annoncé | DOM | moyenne |
| H10 | `X` permute primaire/secondaire | `X` deux fois | aller-retour bit-identique | DOM | moyenne |
| H11 | Touches `1`…`6` | frapper les 6 | 6 couleurs distinctes appliquées ; contre-preuve : deux touches identiques = câblage manquant | `presets`, `pick` | moyenne |
| H12 | History des 10 dernières couleurs | poser 15 couleurs | exactement 10, ordre LRU, « Vider » les enlève et l'état vide est ANNONCÉ | DOM | moyenne |
| H13 | Palettes nommées — création et persistance | créer « Test », y ajouter 4 pastilles, RECHARGER | les 4 reviennent ; contre-preuve : un champ écrit et jamais relu (L80) | `palettesMigration`, localStorage | haute |
| H14 | Migration d'une palette d'ancien format 🤕 | injecter un `localStorage` de format v1 | `palettesMigration()` vert ; `palettesMigration(1)` rouge chiffré | `palettesMigration` | haute |
| H15 | `localStorage` corrompu 🤕 | injecter `{"palettes": "<<<"}` puis un objet tronqué | l'app démarre, valeurs d'usine appliquées, un `console.warn` NOMME la clé fautive — on n'expulse pas le dessinateur (L80) | `palettesMigration`, console | **haute** |
| H16 | `localStorage` plein / indisponible 🤕 | remplir le quota, tenter de sauver | refus annoncé, pas de perte silencieuse | console, DOM | moyenne |
| H17 | Retirer une pastille 🤕 | retirer la dernière pastille d'une palette | palette vide annoncée, pas une palette fantôme | DOM | basse |
| H18 | Onglet Palettes — état sans sortie | créer une palette, chercher comment la supprimer | ATTESTER le `❌ AUCUNE SORTIE TROUVÉE` du parcours de gate | DOM | haute |
| H19 | Vue Compact / Cards | basculer | les deux sens au rendu ; noms de couleur affichés si l'option est ON | `getComputedStyle` | basse |
| H20 | Les 6 thèmes de canvas | parcourir Whiteboard → Blueprint | `themes()` vert, `themes(1)` rouge ; le papier extrait vaut (0,0,0,0), pas la couleur du thème (L67b) | `themes`, `pick` | haute |
| H21 | Thème changé avec de l'encre posée | poser 10 traits, changer de thème | l'encre garde sa couleur ; le contraste change, pas le document | `pick`, `encreCopie` | moyenne |
| H22 | Color Companion détaché | détacher le panneau couleur | il se ferme (les deux sens) ; il n'occupe pas le couloir d'un autre élément fixe (L93) | DOM | moyenne |
| H23 | Dynamique de couleur — jitter par trait | jitter H=30, tracer 20 traits | oracle : distribution de teinte recalculée depuis la graine ; `colorDyn(saboter, tirages)` en contre-preuve | `colorDyn` | haute |
| H24 | Dynamique de couleur neutre | jitter à 0 | bit-identique au sans-dynamique (L76) | `colorDyn(0)` | haute |
| H25 | Pipette ⌥+clic — la couleur prise | ⌥+clic au centre d'un trait bleu prouvé au repos | oracle : couleur = celle enregistrée dans `strokes[id]`, pas celle lue à l'écran (blend, tramage) | `pipette`, `encreCopie` | haute |
| H26 | Pipette auto-désarmée après prise | ⌥+clic, relâcher ⌥ | la loupe s'éteint MÊME si la pointe ne bouge plus (validé par Reda) | `pipette` | haute |
| H27 | Pipette armée qui survit au changement d'outil (C10) | armer la pipette, `keydown B` | ATTESTER le défaut : elle reste armée = état sans sortie | `pipette` | **haute** |
| H28 | Pipette lente et mal zoomée (C11) | armer, survoler un trait fin | mesurer le DÉLAI d'affichage (ms entre le move et la mise à jour de l'hexa) et le facteur de loupe — chiffrer le constat, pas le juger | `pipette`, timing | **haute** |
| H29 | Pipette dans le bouton brosse (C9) | chercher l'entrée | ATTESTER : elle est dans Brosse, arbitrée « à déplacer vers Couleur » | DOM | moyenne |
| H30 | Cercle bicolore de visée | survoler | deux moitiés distinctes (visée / active) prouvées au rendu | `pick`, `pipetteSabotage` | moyenne |
| H31 | Pipette sur du papier 🤕 | ⌥+clic dans le vide | prend la couleur du PAPIER du thème, annoncée — pas du noir silencieux | `pipette` | haute |
| H32 | Pipette pendant un tracé 🤕 | down, moves, `⌥`+clic, moves, up | le trait n'est pas tronqué (L70) ; la pipette est refusée ou différée | `strokes` | haute |
| H33 | Contre-preuve pipette | `pipetteSabotage(true)` | les cas H25/H30 passent au rouge | `pipetteSabotage`, `pipetteReset` | haute |
| H34 | Nom de couleur annoncé | activer l'option, changer de couleur | le texte annoncé correspond au hex (table recalculée), `aria-live` présent | DOM | basse |

---

# I. Texte

Famille en haute priorité : elle porte le constat **n°18 du 2026-08-18**.

| # | cas | geste précis | oracle ou contre-preuve | sonde `__encre` | prio |
|---|---|---|---|---|---|
| I01 | Poser du texte crée des traits | `texteOps.ouvrir(400,400)`, `taper("ONELOVE")`, `poser()` | +N traits, `texteEnCours()` retombe à faux | `texte`, `texteOps`, `strokes` | haute |
| I02 | **Le posé s'arrondit (C18)** | `taper("ONELOVE")` en 120 px, poser, comparer | **oracle : les points POSÉS contre le CONTOUR DE LA FONTE** — écart > tolérance = démontré, sans juger une capture. Le lissage spline `smoothCenterline` arrondit ce qui doit rester vif | `texteOps.poser`, `bake`, oracle fonte à créer | **haute** |
| I03 | Contre-preuve de I02 | poser un texte tout en COURBES (« oooo ») puis tout en angles (« ZXVW ») | l'écart doit être quasi nul sur les courbes et net sur les angles : une sonde qui mesure l'écart moyen global serait aveugle (L73) | oracle fonte | **haute** |
| I04 | Ce n'est PAS l'aplatissement des courbes | mesurer l'écart à `TOL_DESSIN = 0,004 px` | oracle : la tolérance d'aplatissement est 30× sous l'écart observé — écarter cette piste par la MESURE, pas par la lecture du code | `texte`, oracle fonte | **haute** |
| I05 | Le posé survit au zoom | poser, zoom ×100, mesurer les angles | la ligne centrale est figée à la pose : un drapeau « géométrie exacte » ne doit pas casser au LOD (L66) | `tessGeo` avant/après | **haute** |
| I06 | **Largeur du bloc posé (C20)** | poser « ONELOVE », comparer la bbox du bloc à l'union des bbox des traits | oracle : écart chiffré ; ~150 px d'écran vides à droite du dernier E sur la capture de Reda | `cadreNote('selection')`, `strokes` | **haute** |
| I07 | Aperçu vs posé | capturer l'aperçu (dessiné depuis la fonte) et le posé | les deux doivent coïncider ; l'écart EST le défaut C18 — deux chemins, un seul oracle tiers (L87) | `texteEnCours`, oracle fonte | **haute** |
| I08 | Le refus est ANNONCÉ (C13) | poser du texte | ATTESTER : « Texte posé — 13 traits » ; le défaut réel est que rien ne PRÉVIENT avant que les glyphes pleins n'existent pas | DOM | haute |
| I09 | Texte vide posé 🤕 | ouvrir, ne rien taper, `poser()` | 0 trait, pas de pas d'undo, mode refermé | `texte`, `strokes.length`, `history` | haute |
| I10 | Texte d'un seul espace 🤕 | taper `" "`, poser | 0 trait d'encre, bloc non créé ou créé vide et ANNONCÉ | `texte` | moyenne |
| I11 | 5 000 caractères 🤕 | `taper` d'un lorem de 5 000 signes | pas de gel > 500 ms ; borne sur les POINTS cumulés, pas sur le nombre de glyphes (L74) | `perf`, `texte` | moyenne |
| I12 | Caractères non latins / emoji 🤕 | taper `"日本語 🎨 ﷽"` | pas de crash ; glyphes manquants remplacés visiblement, pas silencieusement | `texte`, `texteOps` | moyenne |
| I13 | Caret hors bornes 🤕 | `texteOps.caret(-5)` puis `caret(99999)` | clampé aux bornes, aucun index négatif | `texteOps.caret`, `texte` | moyenne |
| I14 | Retour arrière sur texte vide 🤕 | `touche('Backspace')` ×5 sur un bloc vide | inerte, pas de sous-flow | `texteOps.touche` | moyenne |
| I15 | Un posé en mode texte ne pose PAS de trait | ouvrir le texte, `pointerdown`/`up` sur le canvas | étanchéité : `strokes.length` inchangé (`texteEnCours()` est la comparaison qui le prouve) | `texteEnCours`, `strokes` | haute |
| I16 | Annuler l'édition | ouvrir, taper, `Annuler` | rien n'est posé, mode refermé, aucun résidu de composition | `texte`, `texteEnCours` | haute |
| I17 | Échap pendant l'édition 🤕 | taper, Échap | même résultat que Annuler ; la sortie universelle passe par le texte | `texteEnCours` | haute |
| I18 | Rechargement en pleine édition 🤕 | taper, `location.reload()` | soit rien, soit un bloc complet — jamais un demi-bloc en base | `texte` après reload | haute |
| I19 | Bloc redimensionné à largeur 0 🤕 | `texteOps.boite(x, y, 0)` | clamp à une largeur minimale, pas de division par zéro | `texte`, `texteOps.boite` | moyenne |
| I20 | Crénage extrême 🤕 | crénage à −200 puis +200 | les glyphes se chevauchent ou s'espacent, sans NaN ni ordre inversé | `texte` | basse |
| I21 | Alignement gauche / centre / droite | les trois, bbox mesurée | oracle : positions recalculées depuis les avances de la fonte | `texte`, `cadreNote` | moyenne |
| I22 | Import de police `.ttf` | importer une police valide | elle apparaît et rend des glyphes différents ; contre-preuve : le même texte dans deux polices doit différer | `police`/`texte`, oracle fonte | haute |
| I23 | Import d'un fichier CORROMPU 🤕 | importer un `.ttf` tronqué à 200 octets, puis un `.png` renommé `.ttf` | refus ANNONCÉ, app vivante, aucune police fantôme dans la liste | `texteOps`, DOM | **haute** |
| I24 | Import d'un `.ttc` multi-fontes | importer une collection | soit toutes les faces listées, soit un choix annoncé — pas une face au hasard | `texte` | moyenne |
| I25 | Police importée — état sans sortie | importer, chercher comment la retirer | ATTESTER le `❌ AUCUNE SORTIE TROUVÉE` du parcours de gate | DOM | haute |
| I26 | Texte posé puis découpé | poser, couper un glyphe aux ciseaux | les morceaux gardent la géométrie exacte (pas de re-lissage) — croisement des familles F et I | `split`, `bake` | moyenne |
| I27 | Texte posé puis gommé | gommer la moitié d'un glyphe | trou net, survit au zoom | `pick` | moyenne |
| I28 | Texte sur calque verrouillé 🤕 | verrouiller, poser | refus annoncé, 0 trait | `state().calques`, `strokes` | moyenne |
| I29 | Deux blocs de texte ouverts 🤕 | ouvrir, puis rouvrir ailleurs sans poser | un seul bloc vivant ; le premier est posé ou abandonné, annoncé | `texteEnCours`, `texte` | haute |
| I30 | Texte à zoom ×1000 | ouvrir un bloc à ×1000, taper | taille de glyphe cohérente en monde, caret visible, pas de débordement du bloc | `texte`, `pose` | moyenne |

---

# J. Guides, symétrie, QuickShape, Drawing Assist, grain

| # | cas | geste précis | oracle ou contre-preuve | sonde `__encre` | prio |
|---|---|---|---|---|---|
| J01 | Guide « Aucun » ÉTEINT l'axe à l'écran | activer Symétrie, tracer, puis `guidesOps.mode('aucun')` | l'axe disparaît AU RENDU ; contre-preuve : la branche d'extinction était du code MORT depuis la 8.1 — un drapeau de cache ne peut pas servir de témoin de présence (L92) | `guides`, `pick` sur la ligne d'axe | **haute** |
| J02 | Les cinq modes ont chacun leur banc d'EXTINCTION | Grille, Iso, Points, Perspective, Symétrie → « Aucun » | les 5 extinctions mesurées au rendu ; c'est le chemin d'extinction qui est l'angle mort (L92) | `guides`, `pick` | **haute** |
| J03 | Cohérence des champs de sonde | après J01, lire `guidesStats.lignes` et `pfRegime` | un groupe écrit ENSEMBLE se lit ENSEMBLE : « lignes: 0 » avec « pfRegime: faisceau » est une sonde qui se contredit (L92 corollaire) | `guides` | haute |
| J04 | Symétrie verticale — la réplique | axe vertical, tracer à gauche | oracle : réplique = miroir exact recalculé en JS ; largeur de la réplique = largeur de la source AU PIXEL | `guidesRepliques`, `guidesMatrices`, `bake` | haute |
| J05 | **Symétrie + dézoom (L91)** | tracer avec symétrie, dézoomer sur 6 paliers, A/B guide allumé/éteint | oracle : lire la LOI de variation de l'écart avant sa valeur — un écart CONSTANT (1 600 px) accuse un objet à taille écran (l'axe à 2 px), un écart PROPORTIONNEL accuse l'échelle | `pick` par palier, `guides` | **haute** |
| J06 | Le transitoire de zone froide est INDÉPENDANT du guide | J05, guide ON puis OFF | identique dans les deux cas (jusqu'à 7,5 % de l'écran) — la mesure écarte l'hypothèse | `pick`, `state()` | haute |
| J07 | Que devient l'axe à ×0,001 | dézoom extrême, guide ON | ATTESTER : l'axe à taille écran devient l'objet dominant (part du poids visuel 5,8 % → 4 211 %) ; l'arbitrage garder/estomper/plafonner appartient à Reda | `pick`, `pose` | haute |
| J08 | Quadrant, Radial, Rotationnel | les trois, tracer un trait oblique | oracle : matrices recalculées en JS, comparées à `guidesMatrices()` | `guidesMatrices`, `guidesRepliques` | haute |
| J09 | Symétrie impossible à désactiver (C92) | activer, cliquer « Aucun », observer l'écran ET le bouton | modèle, indicateur ET écran doivent s'éteindre ; ici seul l'écran mentait — aucune sonde de TEXTE ne pouvait le voir (L92) | `pick`, `guides`, DOM | **haute** |
| J10 | Grille — pas réglable | `guidesOps.pas(20)` puis `pas(400)` | espacement mesuré = valeur demandée × zoom | `guides`, `pick` | moyenne |
| J11 | Pas de grille à 0 ou négatif 🤕 | `pas(0)`, `pas(-30)` | clamp annoncé, pas de boucle infinie de tracé | `guides` | haute |
| J12 | Perspective — poser 3 points de fuite | `guidesOps.pfPoser` ×3 | 3 faisceaux, `pfRegime` cohérent ; le 4e est REFUSÉ (`PF_MAX`) et renvoie −1 | `guides`, `guidesOps` | moyenne |
| J13 | Point de fuite à 1e9 px 🤕 | `pfPoser(1e9, 1e9)` | pas de NaN, faisceau quasi parallèle, rendu stable | `guides` | moyenne |
| J14 | Retirer le point de fuite sélectionné | `pfRetirer` avec sélection −1 🤕 | inerte, pas de suppression du dernier par défaut | `guidesOps` | moyenne |
| J15 | Réinitialiser un guide | modifier couleur/opacité/épaisseur, Réinitialiser | valeurs d'usine, les DEUX sens | `guides` | moyenne |
| J16 | Opacité de guide à 0 🤕 | `opacite(0)` | le guide est invisible MAIS l'indicateur dit qu'il est actif — sinon c'est un état sans indicateur | `guides`, `pick` | haute |
| J17 | Drawing Assist (pastille A) | activer, tracer un trait libre | le trait est contraint au guide ; la pastille dit l'état, les deux sens au rendu (L83) | `guides`, `bake` | haute |
| J18 | Assist actif sans guide 🤕 | Assist ON, guide « Aucun » | inerte et ANNONCÉ, pas silencieux | `guides`, DOM | haute |
| J19 | QuickShape — ligne | tracer une ligne, MAINTENIR à la fin 800 ms | la ligne devient parfaite : oracle = droite des moindres carrés sur les points d'entrée, écart ≤ 1 px | `quickShapeVu`, `bake` | haute |
| J20 | QuickShape — ellipse depuis un geste RÉALISTE | tracer un cercle en partant du BORD, pas du centre (L23) | détection réussie ; si elle échoue, vérifier d'abord les données de test | `quickShapeVu` | haute |
| J21 | QuickShape — les six formes | ligne, arc, cercle/ellipse, rectangle, triangle, polygone | 6 détections distinctes, oracle géométrique par forme | `quickShapeVu` | moyenne |
| J22 | QuickShape relâché trop tôt 🤕 | maintien de 200 ms | le trait reste LIBRE ; seuil annoncé | `quickShapeVu`, `bake` | haute |
| J23 | QuickShape — état sans sortie | après conversion, chercher comment revenir au trait libre | ATTESTER le `❌ AUCUNE SORTIE TROUVÉE` du parcours | DOM | haute |
| J24 | QuickShape sur un geste d'un seul point 🤕 | down, maintien 1 s, up | pas de forme dégénérée, pas de NaN | `quickShapeVu` | moyenne |
| J25 | Grain « Texturized » — alignement vif/monté | tracer avec grain, capturer le vif puis le monté | oracle : bruit RECALCULÉ EN JS depuis les coordonnées monde ; corrélation attendue ≈ −1 pour les DEUX chemins (L87) | `grain`, `pick` plein cadre | **haute** |
| J26 | Extract à cadre translaté ment | rejouer J25 avec un cadre (470,280) | ATTESTER : décalage (42,40) ≡ (−22,−24) modulo 64 — les mesures d'un champ ancré au monde se font PLEIN CADRE origine (0,0) (L87) | `pick`, `exporter` | **haute** |
| J27 | Taille de grain | `grainOps.taille(v)` sur 3 valeurs | période du motif mesurée par autocorrélation, = valeur demandée | `grain`, `grainOps` | moyenne |
| J28 | Grain à 0 = neutre | `taille(0)` ou grain OFF | bit-identique au sans-grain (L76) | `grain`, `pick` | haute |
| J29 | Grain dans un export | poser du grain, exporter en PNG | le grain de l'export est ancré au MONDE, identique à l'écran — un shader qui reconstruit le monde depuis le repère de la PASSE rend le rendu dépendant de la passe (L87) | `exporter`, `exportPixel` | **haute** |
| J30 | Grain dans une vignette de calque | grain + vignette | même exigence que J29 | vignette, `grain` | moyenne |
| J31 | Guide actif pendant une sélection 🤕 | symétrie ON, lasso | le lasso ne sélectionne pas les répliques VIVES (elles ne sont pas des traits) | `guidesRepliques`, `state().selection` | haute |
| J32 | Guide actif pendant une gomme 🤕 | symétrie ON, gomme | la gomme est-elle répliquée ? Comportement annoncé et stable | `porteeGomme`, `pick` | haute |
| J33 | Guide + Thickness Lock | symétrie ON, `k`, zoomer | la réplique et la source gardent la MÊME largeur écran (L91 : la piste « Thickness Lock oublié sur les répliques » était fausse, la mesure le prouve) | `bake`, `pick` | haute |
| J34 | Guide changé en plein tracé 🤕 | down, moves, `guidesOps.sym('horizontale')`, moves, up | un seul trait cohérent ; la bascule s'applique au trait SUIVANT | `bake`, `guidesRepliques` | haute |

---

# K. Ajustements & effets

| # | cas | geste précis | oracle ou contre-preuve | sonde `__encre` | prio |
|---|---|---|---|---|---|
| K01 | Neutre d'un ajustement | `ajustOuvrir('hsb')`, tous curseurs à 0, `ajustAppliquer()` | `ajustEmpreinte()` bit-identique à avant ; `ajustNeutre()` vert, `ajustNeutre(1)` ROUGE (L75, L76) | `ajustNeutre`, `ajustEmpreinte` | **haute** |
| K02 | Teinte / saturation / luminosité | `ajustRegler({h:30})` | oracle : conversion RVB→TSL→RVB recalculée en JS sur un aplat connu, écart ≤ 1/255 | `ajustEmpreinte`, `pick` | haute |
| K03 | Inverser deux fois = identité | Inverser, appliquer, Inverser, appliquer | empreinte bit-identique au départ | `ajustEmpreinte` | haute |
| K04 | Balance des couleurs | régler ombres/tons moyens/hautes lumières | oracle : la courbe de pondération recalculée en JS | `ajustCourbe`, `pick` | moyenne |
| K05 | Courbes — nœuds hors bornes 🤕 | `ajustCourbe('rgb', [{x:-1,y:2}])` | clamp, pas de NaN, pas de LUT corrompue | `ajustCourbe`, `ajustEmpreinte` | haute |
| K06 | Courbe d'identité = court-circuit | courbe à 2 nœuds (0,0)-(1,1) | bit-identique ; une identité qui traverse une LUT de 256 entrées interpolée ne rend PAS x en f32 (L76) | `ajustNeutre`, `ajustEmpreinte` | **haute** |
| K07 | Carte de dégradé | `ajustDegrade` à 2 puis 8 points | oracle : interpolation recalculée en JS | `ajustDegrade`, `pick` | moyenne |
| K08 | Dégradé à 1 seul point 🤕 | `ajustDegrade([{pos:0.5,hex:'#f00'}])` | aplat uniforme ou refus annoncé, pas de division par zéro | `ajustDegrade` | moyenne |
| K09 | Flou gaussien — rayon 0 | rayon 0 | bit-identique (court-circuit) | `fx`, `ajustNeutre` | haute |
| K10 | Flou gaussien — rayon extrême 🤕 | rayon max sur `?seed=100000` | pas de gel > 2 s ; coût borné et mesuré | `perf`, `fx` | moyenne |
| K11 | Flou de mouvement, netteté, bruit | les trois à réglage moyen | oracle par effet (noyau recalculé pour le flou directionnel, variance attendue pour le bruit) | `fx`, `pick` en zone | moyenne |
| K12 | Lueur, aberration chromatique | les deux ; disque manipulable de l'aberration | écart de canaux R/B mesuré = décalage demandé | `fx`, `pick` par canal | moyenne |
| K13 | Flou de perspective, trame, glitch | les trois | chacun a un oracle propre ou est déclaré SANS oracle honnête (à écrire, pas à inventer) | `fx` | basse |
| K14 | Masque d'effets — peindre | mode Pencil, peindre 3 traits de masque | `fxMasque()` rend les traits ; l'effet ne s'applique QUE sous le masque (moyenne de zone dedans vs dehors) | `fxMasque`, `fxMasquePoser` | haute |
| K15 | Masque inversé | `ajustMasqueInverser()` | les deux zones échangent leur état, les DEUX sens (L92) | `fxMasque`, `pick` | haute |
| K16 | Masque vide 🤕 | inverser un masque vide | tout ou rien, annoncé, stable | `fxMasque` | moyenne |
| K17 | Masque — état sans sortie | activer le mode masque, chercher la sortie | ATTESTER le `❌ AUCUNE SORTIE TROUVÉE` du parcours (v9, 9.9) | DOM | haute |
| K18 | Annuler un ajustement | régler, `ajustAnnuler()` | empreinte bit-identique à avant l'ouverture | `ajustEmpreinte` | haute |
| K19 | Échap pendant un sous-mode | ouvrir un sous-mode, Échap | sortie universelle par étages : sous-mode → ajustement → région → référence → panneau → plein écran → popover → sélection | `ajustSousMode`, `state()` | haute |
| K20 | Ajustement pendant un tracé 🤕 | down, moves, `ajustOuvrir`, moves, up | trait non tronqué (L70) | `strokes` | haute |
| K21 | Ajustement sur calque masqué 🤕 | masquer, ajuster | refus annoncé ou effet invisible mais ANNONCÉ | `fxDoc`, DOM | moyenne |
| K22 | Ajustement puis undo | appliquer, ⌘Z | empreinte bit-identique ; un seul pas d'undo | `history`, `ajustEmpreinte` | haute |
| K23 | Presets d'ajustement | `ajustPreset(nom)` sur les 3 premiers de `ajustPresets()` | chaque preset donne une empreinte DISTINCTE ; deux presets identiques = câblage manquant | `ajustPreset`, `ajustEmpreinte` | moyenne |
| K24 | Preset inexistant 🤕 | `ajustPreset('nawak')` | refus, aucun réglage appliqué | `ajustPreset` | moyenne |
| K25 | Plage d'application | `ajustPlage` sur les valeurs exposées | l'ensemble des traits touchés est recalculé en JS | `ajustPlage`, `ajustEmpreinte` | moyenne |
| K26 | Onglets de la coquille | `ajustOnglet` sur chaque valeur | chacun change la vue au RENDU, pas seulement la classe (L83) | `ajustOnglet`, `getComputedStyle` | moyenne |
| K27 | Deux ajustements empilés | flou puis teinte | ordre respecté et stable ; `fxDoc()` liste les deux | `fxDoc` | moyenne |
| K28 | Ajustement + export | appliquer un flou, exporter | l'export porte l'effet ; le rendu de l'export ne dépend pas de la passe (L87) | `exporter`, `exportPixel` | haute |
| K29 | Ajustement à zoom ×1 et ×40 | même effet, deux zooms | l'effet est ancré au monde ou à l'écran — dit lequel, et le prouve ; à ×0,001 aussi (L91) | `pick`, `pose` | moyenne |
| K30 | 11 effets enchaînés 🤕 | appliquer les 11 à la suite | pas de fuite mémoire de render targets, temps de frame stable | `perf`, `fx` | moyenne |

---

# L. Exports — PNG, JPEG, SVG, PDF, `.encre`, région

| # | cas | geste précis | oracle ou contre-preuve | sonde `__encre` | prio |
|---|---|---|---|---|---|
| L01 | Export PNG de la vue | `exporter({cadre:'vue', format:'png'})` | taille = celle annoncée par `exportTaille()` ; pixels d'encre présents aux positions RE-DÉRIVÉES du monde (jamais des px écran mémorisés, L46) | `exporter`, `exportPixel`, `exportTaille` | haute |
| L02 | Export ne bouge PAS la caméra | `pose()` avant/après un export | les SIX champs identiques ; restaurer x/y/zoom seuls ferait glisser la vue | `pose`, `exporter` | **haute** |
| L03 | Contre-preuve d'export | `exportSabotage(true)` | les cas L01/L04 passent au rouge, chiffré | `exportSabotage` | haute |
| L04 | Export `cadre:'tout'` | document épars puis `?seed=100000` | le cadre = bbox document ; les deux bouts du domaine (L58) | `exportPlan`, `cadreMonde('tout')` | haute |
| L05 | Export d'une SÉLECTION VIDE 🤕 | aucune sélection, `exporter({cadre:'selection'})` | refus ANNONCÉ, aucun fichier de 0 octet, aucune image entièrement papier livrée en silence | `exporter`, `cadreNote('selection')` | **haute** |
| L06 | Export d'une région non définie 🤕 | `exporter({cadre:'region'})` sans région ouverte | refus annoncé | `region`, `cadreMonde('region')` | haute |
| L07 | Région de 0×0 🤕 | `regionOuvrir()`, drag nul, exporter | refus ou clamp à 1 px, annoncé | `region`, `exportPlan` | haute |
| L08 | Région gigantesque 🤕 | région de 1e7 × 1e7 px monde à 300 dpi | refus annoncé AVANT allocation (la machine plancher est 8 Go) ; jamais un onglet qui meurt | `exportPlan`, `exportTaille` | **haute** |
| L09 | Presets d'impression A4 / A3 / Letter | les trois à 300 dpi | dimensions en pixels recalculées en JS (mm → pouces → px), écart 0 | `exportPlan`, `exportTaille` | moyenne |
| L10 | dpi hors bornes 🤕 | 0 dpi, −72 dpi, 100 000 dpi | clamp annoncé | `exportPlan` | haute |
| L11 | Export avec fond / sans fond | `fond:true` puis `false` | sans fond, le papier est transparent (0,0,0,0) ; avec fond, la couleur du thème (L67b) | `exportPixel` | haute |
| L12 | JPEG et sa qualité | `format:'jpeg'`, qualité 0,5 et 0,95 | taille d'octets croissante, pas de canal alpha | `exporter`, `exportTaille` | basse |
| L13 | Export d'un document VIDE 🤕 | canvas nu, exporter `tout` | refus annoncé ou image de papier ANNONCÉE comme vide | `exportPlan` | haute |
| L14 | SVG — le plan avant le fichier | `svgPlan('tout')` | nombre de chemins = nombre de traits vivants ; contre-preuve : `svgSens()` vert / saboté rouge | `svgPlan`, `svgSens` | haute |
| L15 | SVG — sens de parcours des contours | `svgSens()` | le sens d'enroulement conditionne les trous ; auto-test avec sabotage | `svgSens` | haute |
| L16 | SVG — le texte | `svgTexte('tout')` | le SVG est bien formé (parse XML), pas d'entité non échappée sur un nom de calque contenant `&<>"` 🤕 | `svgTexte` | haute |
| L17 | SVG d'un surligneur | export d'un translucide | l'opacité est portée par élément, la couleur perçue est la même qu'à l'écran (L14) | `svgTexte`, oracle de composition | moyenne |
| L18 | PDF — le plan | `pdfPlan('tout')` | même exigence que L14 | `pdfPlan` | haute |
| L19 | PDF — le cercle de référence | `pdfCercle(100)` | oracle : un cercle vectoriel de rayon 100 doit rendre une aire de π·100² ± 1 % dans le PDF | `pdfCercle` | haute |
| L20 | PDF — octets valides | `pdfOctets()` | en-tête `%PDF-`, `%%EOF` final, taille > 0 | `pdfOctets` | haute |
| L21 | PDF d'un document dense 🤕 | `?seed=100000`, PDF | temps borné et mesuré, ou refus annoncé — jamais un gel silencieux | `pdfPlan`, `perf` | moyenne |
| L22 | `.encre` — aller-retour complet | `encreExporter()`, `encreImporter(b64)` | oracle : `ordreEmpreinte()` et `encreCopie()` identiques avant/après ; c'est l'aller-retour, pas la lecture du fichier, qui prouve | `encreExporter`, `encreImporter`, `ordreEmpreinte` | **haute** |
| L23 | `.encre` corrompu 🤕 | importer une base64 tronquée, puis un JSON valide de mauvais schéma, puis 10 Mo de zéros | refus ANNONCÉ à chaque fois ; le document courant INTACT (c'est l'opération qui REMPLACE le document) | `encreImporter`, `ordreEmpreinte` | **haute** |
| L24 | `.encre` d'une version future 🤕 | injecter `version: 999` | refus annoncé, pas d'import partiel | `encreImporter` | haute |
| L25 | `.encre` — les gommes survivent | document avec gommes, aller-retour | les trous sont là après import (L53) | `pick`, `encreImporter` | haute |
| L26 | `.encre` — les `order` fractionnaires survivent | découper puis exporter/importer | `ordreEmpreinte` identique ; les morceaux gardent l'`order` du parent (L61) | `ordreEmpreinte` | **haute** |
| L27 | Image de référence — charger | `referenceCharger(file)` PNG valide | l'image apparaît, `reference()` la décrit | `reference`, `referenceCharger` | moyenne |
| L28 | Image de référence corrompue 🤕 | charger un fichier `.png` de 3 octets | refus annoncé, pas d'image fantôme | `referenceCharger`, `reference` | haute |
| L29 | Référence — opacité et oubli | `referenceOpacite(0)` puis `referenceOublier()` | les deux sens au rendu ; l'oubli laisse un état PROPRE | `reference`, `pick` | moyenne |
| L30 | Référence — poser un rectangle hors bornes 🤕 | `referencePoser({x0:1e9,...})` | clamp ou refus, pas de NaN de matrice | `referencePoser`, `reference` | moyenne |
| L31 | Export pendant un tracé 🤕 | down, moves, `exporter()`, moves, up | trait non tronqué ; l'export capture un état COHÉRENT (pas un demi-trait) | `strokes`, `exporter` | haute |
| L32 | Export pendant un rejeu 🤕 | rejeu en cours, exporter | refus ou file d'attente, jamais deux captures concurrentes sur la même cible | `rejeuProgres`, `exporter` | moyenne |

---

# M. Galerie, persistance, rejeu

| # | cas | geste précis | oracle ou contre-preuve | sonde `__encre` | prio |
|---|---|---|---|---|---|
| M01 | Autosave débouncé hors chemin chaud | tracer 30 traits en rafale | zéro écriture IndexedDB PENDANT les gestes ; une écriture ≥ 800 ms après le dernier | `ajust().disque` (`persist.traitsEcrits`), `perf` | haute |
| M02 | Rechargement rend le document | tracer 20 traits, recharger | `ordreEmpreinte()` identique ; la caméra restaurée (les 6 champs) | `ordreEmpreinte`, `pose` | haute |
| M03 | **Aucun trait écrasé à la renumérotation** | document avec ids ÉPARS (après purges), recharger, tracer 1 trait | oracle : compter les enregistrements en base avant/après — la compaction au chargement doit réaligner clés et ids (L36, UN TRAIT DE REDA PERDU) | `ajust().disque`, IndexedDB direct | **haute** |
| M04 | Contre-preuve de M03 | désactiver la compaction | le trait suivant écrase une clé occupée — la sonde DOIT le voir | IndexedDB direct | **haute** |
| M05 | Purge des effacés au chargement | supprimer 10 traits, recharger | ils ne reviennent pas ; les vivants sont intacts | `strokes`, `ordreEmpreinte` | haute |
| M06 | `?seed=` désactive la persistance | `?seed=1000`, tracer, recharger sans seed | le document réel n'a pas été pollué (L24) | `ordreEmpreinte` | **haute** |
| M07 | Undo NE survit PAS à la session | tracer, recharger, ⌘Z | ATTESTER : l'historique ne survit pas ; un plan « je testerai puis j'annulerai » est invalide si un rechargement intervient (L37) | `history` | haute |
| M08 | Deux onglets sur le même document 🤕 | ouvrir 2 onglets, tracer dans les deux | pas d'écrasement silencieux ; un verrou ou une fusion annoncée | `ordreEmpreinte` dans les 2 | **haute** |
| M09 | IndexedDB indisponible 🤕 | bloquer `indexedDB.open` | l'app DÉMARRE et dessine, avec un bandeau qui dit que rien n'est enregistré | DOM, `ajust().disque` | **haute** |
| M10 | Bandeau « enregistrement suspendu » visible où il compte | déclencher M09, puis passer en PLEIN ÉCRAN, puis ouvrir la Galerie | le bandeau reste LISIBLE : liste blanche du plein écran rejointe, couloir vertical partagé arbitré, ordre du DOM tranché (L93) | `getComputedStyle`, DOM | **haute** |
| M11 | Quota IndexedDB dépassé 🤕 | remplir le quota | refus annoncé, document en mémoire intact | DOM | moyenne |
| M12 | Galerie — ouvrir un document | `galerieOps.ouvrir(id)` | le document change, `galerieDoc()` le dit, la caméra suit | `galerie`, `galerieDoc` | haute |
| M13 | Galerie — nouveau canvas | `galerieOps.nouveau()` | document vide, `strokes.length === 0`, l'ancien est ENREGISTRÉ avant | `galerie`, `ordreEmpreinte` | haute |
| M14 | Galerie — dupliquer | `galerieOps.dupliquer(id)` | copie indépendante : modifier la copie ne touche pas l'original (empreintes divergentes) | `galerieDoc`, `ordreEmpreinte` | haute |
| M15 | Galerie — SUPPRIMER (seule action irréversible) | `galerieOps.supprimer(id)` | double confirmation exigée ; contre-preuve : un seul clic ne doit RIEN supprimer | `galerie`, DOM | **haute** |
| M16 | Supprimer le document COURANT 🤕 | supprimer celui qui est ouvert | bascule annoncée vers un autre document ou un vide, jamais un état orphelin | `galerie`, `galerieDoc` | haute |
| M17 | Renommer en chaîne vide 🤕 | `galerieOps.renommer(id, '')` | nom par défaut, pas de carte sans titre | `galerie` | moyenne |
| M18 | Galerie ouverte pendant un tracé 🤕 | down, moves, ouvrir la Galerie, moves, up | trait non tronqué ; la Galerie est un panneau plein, mutuellement exclusif | `strokes`, DOM | haute |
| M19 | Galerie — les 3 panneaux pleins s'excluent | ouvrir Aide, puis Studio, puis Galerie | un seul à la fois ; le registre `panneaux.ts` a un contrat POSITIONNEL — chaque appelant fait place AVANT de s'ouvrir (L90) | `getComputedStyle` ×3 | **haute** |
| M20 | Le bouton ouvre vraiment (L90) | cliquer chaque entrée de panneau plein | état d'ARRIVÉE mesuré (classe posée ET panneau visible), jamais « absence d'erreur » — une auto-annulation par effet de bord ne lève rien | `getComputedStyle` | **haute** |
| M21 | Rejeu vidéo — progression | `rejouer(3)` | `rejeuProgres()` monotone de 0 à 1 ; `rejeuBilan()` cohérent en fin | `rejouer`, `rejeuProgres`, `rejeuBilan` | moyenne |
| M22 | Rejeu — contre-preuve | `rejeuSabotage(true)` | l'encodeur échoue et le refus est ANNONCÉ, pas silencieux | `rejeuSabotage` | haute |
| M23 | Rejeu interrompu 🤕 | `rejouer(10)` puis `rejeuAnnuler()` à mi-course | voile et bandeau retirés, entrées rendues, aucun état résiduel (les deux sens) | `rejeuProgres`, DOM | haute |
| M24 | Rejeu — Échap est la SEULE touche vivante | pendant un rejeu, frapper `B`, `L`, `⌘Z`, `Échap` | les trois premières inertes, Échap sort | `rejeuProgres`, `state()` | haute |
| M25 | Rejeu — rejeu anachronique 🤕 | rejouer un document modifié pendant le rejeu | le rejeu joue l'état d'origine ou refuse — jamais un mélange | `rejeuBilan`, `ordreEmpreinte` | haute |
| M26 | Rejeu — fluidité en vue dense | `?seed=100000`, rejeu 3 s | temps de frame mesuré ; risque « machine de Reda » nommé au dossier de gate | `perf`, `rejeuBilan` | moyenne |
| M27 | Repères — poser, retrouver | `reperesOps.ajouter('A')`, panner loin, `aller(id)` | la pose retrouvée est identique aux 6 champs | `reperes`, `reperesOps`, `pose` | haute |
| M28 | Repère supprimé puis `aller` 🤕 | supprimer, appeler `aller(id)` | renvoie `false`, aucune caméra déplacée | `reperesOps` | moyenne |

---

# N. Thème, préférences, habillage, panneaux

| # | cas | geste précis | oracle ou contre-preuve | sonde `__encre` | prio |
|---|---|---|---|---|---|
| N01 | Préférences — lecture défensive | `prefs()` puis `prefs(1)` | vert / ROUGE chiffré : 8 échecs sur 15 avec balayage et plancher désarmés (L75) — et le compte est cité AVEC son domaine | `prefs`, `prefsValeurs` | **haute** |
| N02 | Apparence — Auto / Sombre / Clair / Papier | les quatre | `apparence()` vert, `apparence(1)` rouge : les deux cas où le système et le papier DIVERGENT doivent passer au rouge (L85) | `apparence`, `apparenceEtat` | **haute** |
| N03 | Apparence — attribut vs rendu | changer d'apparence | la couleur CALCULÉE change, pas seulement `dataset.apparence` (L83) | `apparenceEtat`, `getComputedStyle` | haute |
| N04 | Apparence suit le système | basculer `prefers-color-scheme` | en « Auto » seulement ; en « Papier », la valeur du papier NE suit PAS (c'est le cas que L85 exige de séparer) | `apparence`, `apparenceEtat` | haute |
| N05 | Jetons de thème complets | parcourir les 4 apparences × 3 panneaux | aucun texte à contraste < 4,5:1 (oracle : ratio recalculé depuis les couleurs computées) | `getComputedStyle` | moyenne |
| N06 | Mode gaucher — ce qui bouge | basculer Droitier/Gaucher | `#sidebar` et `#debug` passent à droite ; `#brosses`, `#calques`, `#palette` à gauche ; les zones de `#topbar` s'échangent ; les 9 éléments CENTRÉS ne bougent pas | `getBoundingClientRect` ×15 | haute |
| N07 | Gaucher — l'ordre INTERNE ne change pas | comparer l'ordre des boutons dans chaque zone | identique dans les deux modes | DOM | moyenne |
| N08 | Gaucher pendant un drag 🤕 | drag de sélection en cours, basculer gaucher | le geste survit ou se clôt proprement ; aucun décalage pointe↔pixel après relayout | `pose`, `pick` | haute |
| N09 | Taille du texte d'interface | 3 valeurs | les panneaux ne DÉBORDENT pas : la section Gestes des Préférences est atteignable à la plus grande taille (C12) | `scrollHeight` vs `clientHeight` | **haute** |
| N10 | Panneau Préférences coupé (C12) | ouvrir Préférences, dérouler jusqu'à Gestes | ATTESTER : la section déborde et n'est pas atteignable | `scrollHeight`, DOM | **haute** |
| N11 | Rafale d'annulation réglable | régler à 0 ms puis 1500 ms, maintenir Annuler | cadence mesurée = valeur réglée ; à 0 ms, la première répétition retombe à 75 ms, DANS la durée d'un tap — c'est un cas de la contre-preuve `prefs(1)` | `prefs`, `history` | haute |
| N12 | Rafale — le lâcher arrête NET | maintenir, lâcher | rien ne continue de disparaître après le lâcher | `history` | haute |
| N13 | Rafale — sortir du bouton sans lâcher 🤕 | maintenir, glisser hors du rectangle | la rafale s'arrête net | `history` | haute |
| N14 | Rafale sur pile épuisée 🤕 | 5 traits, maintenir Annuler 5 s | s'arrête d'elle-même, bouton grisé PROUVÉ au rendu | `history`, `getComputedStyle` | haute |
| N15 | Annuler 200 fois 🤕 | 200 traits, ⌘Z ×200, puis ⌘Z ×50 de plus | historique illimité honoré ; les 50 en trop sont inertes ; document = état initial au bit | `history`, `ordreEmpreinte` | **haute** |
| N16 | Redo après une NOUVELLE action 🤕 | ⌘Z ×5, tracer un trait, ⇧⌘Z | la branche de redo est coupée et le refus est ANNONCÉ (pas de redo fantôme) | `history` | **haute** |
| N17 | ⌘Z pendant une salve de nudge 🤕 | flèches ×10, ⌘Z immédiat | la salve est close avant ; un seul pas annulé, pas 10 | `state().nudge`, `history` | haute |
| N18 | Valeurs d'usine | modifier 8 préférences, « Valeurs d'usine » | les 8 reviennent ; `prefsValeurs()` = table d'usine recalculée, pas relue de l'écran | `prefsValeurs` | haute |
| N19 | Plein écran `⇧F` — les deux sens | `⇧F`, puis le bouton `•••`, puis Échap | l'UI disparaît ET revient ; le bandeau de sortie est visible | `getComputedStyle`, DOM | haute |
| N20 | `⇧F` absent de l'aide-mémoire | ouvrir `?`, chercher `⇧F` et `q` | ATTESTER : ni l'un ni l'autre n'y figurent — le plein écran n'a aucune trace écrite là où la T9 l'a désigné | texte DOM | haute |
| N21 | Un nouvel élément fixe dans les MODES | pour chaque bandeau/pastille : plein écran, modal de rejeu, panneau plein, gaucher, thème clair | 3 questions mécaniques : quelle liste blanche rejoindre, qui occupe le couloir, qui gagne à z-index égal (L93) | `getComputedStyle`, `getBoundingClientRect` | **haute** |
| N22 | Toast — un seul lisible | déclencher 3 messages en 300 ms 🤕 | ils se remplacent ou s'empilent lisiblement, jamais superposés au pixel (L93) | `getBoundingClientRect` | haute |
| N23 | Popovers — un seul à la fois | ouvrir les 10 popovers ancrés à la suite | un seul ouvert (sauf détaché) ; chaque bouton porte sa pastille pleine | `getComputedStyle` ×10 | haute |
| N24 | Pastille d'ouverture vs glyphe teinté | ouvrir un popover, sélectionner un outil | deux signes DIFFÉRENTS, mesurés au rendu (L83) | `getComputedStyle` | moyenne |
| N25 | Échap — l'escalier complet | empiler sous-mode + ajustement + région + référence + panneau + plein écran + popover + sélection, puis 8 × Échap | chaque Échap enlève exactement UN étage, dans l'ordre écrit | `state()`, `ajustSousMode`, `region`, DOM | **haute** |
| N26 | Clic dehors ferme | pour chaque popover, clic sur le canvas | il se ferme ET le clic ne dessine pas (ou dessine, mais toujours pareil) | DOM, `strokes.length` | haute |
| N27 | Raccourcis neutralisés dans un champ | focus dans le champ hex, taper `bde` | aucun outil ne change (B, D, E sont des raccourcis) | `presets`, DOM | **haute** |
| N28 | QuickMenu `q` — ouvre et ferme | `q`, `q` | les deux sens ; 6 secteurs présents | DOM | moyenne |
| N29 | QuickMenu — réassigner un secteur | réassigner, chercher comment revenir | ATTESTER le `❌ AUCUNE SORTIE TROUVÉE` du parcours | DOM | haute |
| N30 | Overlay `d` | `d`, lire | pointerType, pression, events/s, points/s, fps ; « aucun tilt remonté » ≠ « 0° » (L81) | `tilt`, DOM | haute |
| N31 | Onglet Information | ouvrir | version, compte de traits, mémoire — chiffres qui NOMMENT leurs hypothèses (L78) | DOM, `state()` | basse |
| N32 | Bouton désactivé explique pourquoi | Galerie désactivée, Doigt désactivé | leur `title` dit pourquoi ; un refus s'annonce (règle UX) | DOM | moyenne |

---

# O. Gestes multi-doigts, entrée, périphériques

| # | cas | geste précis | oracle ou contre-preuve | sonde `__encre` | prio |
|---|---|---|---|---|---|
| O01 | Table des taps | `gestes()` puis `gestes(1)` | vert / ROUGE : avec la QUEUE de la table à zéro, les deux cas de queue passent au rouge — les taps de 6 doigts et plus se perdraient en silence (L75) | `gestes`, `gestesTable` | **haute** |
| O02 | Tap 2 doigts = annuler | deux `pointerdown`/`up` en < 350 ms | un pas d'undo, un seul | `history`, `gestes` | haute |
| O03 | Tap 3 doigts = rétablir | idem à 3 | un pas de redo | `history` | haute |
| O04 | Taps 4 et 5 doigts | les deux, actions par défaut | actions distinctes ; la table chaude `gestesTable()` les décrit | `gestesTable` | moyenne |
| O05 | Tap 6 doigts 🤕 | six contacts brefs | pas de perte silencieuse : c'est le cas que le sabotage `gestes(1)` doit rendre rouge | `gestesTable` | haute |
| O06 | Tap trop long 🤕 | 2 doigts maintenus 800 ms | ce n'est PAS un tap : `Durée max d'un tap` réglable, la valeur réglée fait foi | `prefs`, `history` | haute |
| O07 | Durée de tap à 0 ms 🤕 | régler à 0 | aucun tap ne passe, et c'est annoncé — pas un geste mort en silence | `prefs`, `gestes` | haute |
| O08 | Réinitialiser les gestes | réassigner 3 taps, Réinitialiser | table d'usine, les deux sens | `gestesTable`, `prefs` | moyenne |
| O09 | Deux doigts PENDANT le stylet 🤕 | `pen` en train de tracer, deux `touch` posés | le geste appartient à SON pointeur : le trait continue, aucun tap déclenché (L70, L71) | `strokes`, `history` | **haute** |
| O10 | Stylet posé pendant un pinch 🤕 | pinch en cours, poser le stylet | le pinch garde la main ou le stylet le vole — annoncé, stable sur 10 essais | `pose`, `strokes` | haute |
| O11 | Doigt levé hors de la fenêtre 🤕 | 2 doigts, lever l'un hors du cadre | pas de latch : un `pointermove` innocent ne panne pas (L71) | `pose` | **haute** |
| O12 | `setPointerCapture` qui échoue 🤕 | événements synthétiques sans capture | la sortie de secours vit sur `window` et se FILTRE par porteur (L71) | `pose`, `strokes` | **haute** |
| O13 | `window.blur` avec deux doigts posés 🤕 | 2 contacts actifs, blur | tout s'éteint SANS filtre (personne à filtrer) | `pose`, `state()` | haute |
| O14 | Stylet hors proximité en plein trait 🤕 | `pen`, moves, `pointerout` sans up | le trait se clôt proprement, pas de latch | `strokes`, `state()` | haute |
| O15 | `pointerType` mixte dans un même geste 🤕 | down en `pen`, moves en `touch` | le geste garde son type d'origine ; pas de bascule de pression au milieu | `strokes` | moyenne |
| O16 | 1 doigt dessine, 2+ naviguent | 1 contact puis 2 | bascule nette, pas de trait parasite au 2e contact | `strokes`, `pose` | haute |
| O17 | Échantillons coalescés | tracé rapide DEDANS | `getCoalescedEvents` livre > 1 point par frame ; contre-preuve : hors fenêtre, on retombe à 1 (C19) | aucune — à créer | **haute** |
| O18 | Points/s dedans vs dehors (C19) | geste traversant le bord | histogramme des intervalles : la chute de fréquence est CHIFFRÉE | aucune — à créer | **haute** |
| O19 | Scrub 3 doigts franc | va-et-vient net à 3 contacts | le calque se vide, `scrub()` explique la décision | `scrub` | haute |
| O20 | Scrub — les 7 contre-preuves 🤕 | hachures, 2 doigts, tap, pincement, cercle, faible amplitude, lent | les 7 INERTES ; un faux positif destructeur se prouve par ses contre-preuves d'abord (L84) | `scrub` | **haute** |
| O21 | Scrub — la grandeur JETÉE | cercle à 3 doigts, lire la dérive perpendiculaire | ratio = 1,0 pour un cercle : la garde porte sur la dérive perpendiculaire (≤ 0,35 × amplitude), pas sur un seuil plus dur de la grandeur projetée (L84) | `scrub` | **haute** |
| O22 | Pincement du panneau Calques 🤕 | pinch sur deux rangées | comportement annoncé (pinch-to-merge n'existe pas encore) — pas de fusion accidentelle | `state().calques` | haute |
| O23 | Clavier physique + tactile simultanés 🤕 | `Space` tenu + 2 doigts | un seul mode de navigation gagne, stable | `pose` | moyenne |
| O24 | Molette pendant un tracé 🤕 | down, moves, wheel ×5, moves, up | trait continu en monde (croise B34) | `bake` | haute |
| O25 | Trackpad : défilement à deux doigts | `wheel` sans ctrl, `deltaX` non nul | PAN, pas zoom | `pose` | haute |
| O26 | Souris à crans vs trackpad | les deux profils | attesté chiffré (croise B06) | `pose` | haute |
| O27 | Clic droit sur le canvas 🤕 | `contextmenu` sur le canvas | menu natif supprimé ou assumé — comportement UNIQUE | DOM | moyenne |
| O28 | Glisser-déposer d'un fichier sur le canvas 🤕 | déposer un `.png`, puis un `.exe` | image de référence ou refus annoncé ; jamais une navigation qui QUITTE la page et perd le document | DOM, `reference` | **haute** |
| O29 | Copier-coller système 🤕 | ⌘V avec du texte système dans le presse-papier | pas de crash, comportement annoncé | `history` | moyenne |
| O30 | Coller sans avoir copié 🤕 | ⌘V sans ⌘C préalable | inerte et annoncé, aucun pas d'undo | `history`, `strokes.length` | haute |

---

# P. Les trois constats du 2026-08-18 — famille dédiée, priorité haute

Chaque piste écrite dans `docs/gate-manuel-constats.md` est une **hypothèse à
prouver**, jamais un diagnostic acquis (L95). Les hypothèses cadrent le banc,
elles ne bornent pas ses conclusions (L91).

## P.1 — Constat n°18 : le texte posé s'arrondit

| # | cas | geste précis | oracle ou contre-preuve | sonde `__encre` | prio |
|---|---|---|---|---|---|
| P01 | Reproduire le constat | `texteOps.ouvrir(400,400)`, `taper("ONELOVE")`, taille 120, `poser()` (9 traits attendus) | oracle : pour chaque sommet du contour de la fonte, distance au point posé le plus proche ; écart max > tolérance = constat DÉMONTRÉ sans juger de capture | `texteOps`, oracle fonte à créer | **haute** |
| P02 | Séparer angles et courbes | poser « ZXVWN » puis « OOSCG » | l'écart doit être NET sur les angles et quasi nul sur les courbes ; une sonde d'écart moyen global serait aveugle au défaut (L73) | oracle fonte | **haute** |
| P03 | Écarter l'aplatissement des courbes | mesurer l'écart contre `TOL_DESSIN = 0,004 px` | l'écart observé doit être ≥ 30× la tolérance pour écarter cette piste par la MESURE | `texte`, oracle fonte | **haute** |
| P04 | Prouver que `smoothCenterline` est le coupable | comparer les points ENTRÉS dans le `StrokeRec` aux points BAKÉS | si les points entrés collent au contour et les points bakés non, le lissage est nommé — un tiers indépendant sépare ce que la comparaison des deux chemins confond (L87) | `bake`, `tessGeo`, oracle fonte | **haute** |
| P05 | Contre-preuve par sabotage | forcer `streamline = 0` sur les traits de texte | l'écart doit CHUTER ; s'il ne bouge pas, la piste est fausse et le banc l'a dit | `bake` | **haute** |
| P06 | L'aperçu, lui, est net | mesurer l'aperçu (dessiné depuis la fonte) contre le même oracle | écart ≈ 0 ; c'est l'asymétrie aperçu/posé qui EST le constat | `texteEnCours`, oracle fonte | **haute** |
| P07 | Le correctif ne doit pas casser le LOD | après correctif : poser, zoom ×1 → ×100 → ×1 | géométrie identique à l'aller-retour (L66) ; la ligne centrale est figée à la pose | `tessGeo` avant/après | **haute** |
| P08 | Le drapeau « géométrie exacte » est posé PARTOUT | grep `tessellateStroke(` et vérifier chaque constructeur d'options | le drapeau du montage ET celui de la recuisson LOD — la liste s'établit par grep, pas de mémoire (L66) | build + `tessGeo` | **haute** |
| P09 | Neutralité sur les traits à main levée | après correctif : tracer 20 traits normaux, empreinte | bit-identique au stash : un drapeau par trait ne doit rien changer aux autres (L76) | `bake`, `encreCopie` | **haute** |
| P10 | Texte posé puis découpé, avec le drapeau | poser, couper aux ciseaux | les morceaux HÉRITENT du drapeau, sinon la recoupe rend l'arrondi (croise F12) | `split`, `tessGeo` | haute |

## P.2 — Constat n°19 : le trait qui sort du cadre

| # | cas | geste précis | oracle ou contre-preuve | sonde `__encre` | prio |
|---|---|---|---|---|---|
| P11 | Le geste qui traverse le bord | `pen`, down au centre, moves jusqu'à x = −80, 20 moves dehors, retour dedans, up | deux mesures séparées : distribution de PRESSION et fréquence de POINTS, DEDANS vs DEHORS | aucune — à créer (`__encre.entree()`) | **haute** |
| P12 | Contre-preuve du protocole | même geste entièrement DEDANS | les deux distributions doivent être IDENTIQUES ; sans ce temps-là, on mesure du silence (L75) | idem | **haute** |
| P13 | Piste 1 — `ev.pressure \|\| 0.5` | injecter `pressure: 0` sur un `pointerType:'pen'` | oracle : la pression enregistrée vaut 0,5 EXACTEMENT — la pression n'est pas perdue, elle est REMPLACÉE par une constante (`main.ts:11204`, `:11209`) | `bake`, sonde à créer | **haute** |
| P14 | Distinguer « pas de pression » de « pression nulle » | comparer `mouse` (pas de pression) et `pen` (pression nulle) | la règle doit regarder `pointerType`, pas la VALEUR : `0 \|\| 0.5` est légitime pour la souris et un écrasement silencieux pour le stylet | sonde à créer | **haute** |
| P15 | Piste 2 — les escaliers | compter les points/s dedans et dehors | oracle : hors fenêtre, `getCoalescedEvents()` ne rend plus les échantillons haute fréquence — on retombe à 1 point/frame, d'où de longs segments droits | sonde à créer | **haute** |
| P16 | Le lissage n'invente pas | mesurer la longueur des segments dehors | le lissage spline ne peut pas fabriquer ce qui n'a pas été échantillonné : la longueur de segment est l'oracle, pas l'apparence | `bake` | **haute** |
| P17 | Traverser les QUATRE bords 🤕 | sortir par le haut, le bas, la gauche, la droite | même diagnostic aux 4 bords ; une asymétrie serait un troisième défaut | sonde à créer | haute |
| P18 | Sortir par le coin 🤕 | trajectoire diagonale vers (−50, −50) | pas de NaN, pas de saut de ligne centrale | `bake` | haute |
| P19 | Sortir puis revenir plusieurs fois 🤕 | 4 allers-retours par-dessus le bord | le trait reste UN seul trait ; pas de découpe accidentelle | `strokes.length`, `bake` | haute |
| P20 | Sortir sous la barre d'outils 🤕 | trajectoire qui passe SOUS `#topbar` (dans le cadre mais hors canvas utile) | comportement identique à « dedans » — la barre n'est pas un bord | sonde à créer, `bake` | haute |
| P21 | Sortir en tablette (Wacom) vs souris | rejouer P11 en `pen` et en `mouse` | les deux régimes chiffrés séparément ; le défaut de pression ne concerne que `pen` | sonde à créer | haute |

## P.3 — Constat n°20 : « la zone de dessin est très large, non ? »

| # | cas | geste précis | oracle ou contre-preuve | sonde `__encre` | prio |
|---|---|---|---|---|---|
| P22 | Lecture 1 — la boîte du bloc de texte | poser « ONELOVE », mesurer la bbox du bloc et l'union des bbox des 9 traits | oracle : écart chiffré en px monde ET en px écran ; un écart tranche la lecture sans arbitrage | `cadreNote('selection')`, `strokes` | **haute** |
| P23 | L'avance du dernier glyphe | comparer l'écart à l'avance du dernier caractère lue dans la fonte | si écart ≈ avance, la cause est nommée ; sinon, la largeur du bloc est calculée sur autre chose que l'encre | oracle fonte | **haute** |
| P24 | Écart pour un texte se terminant par un espace 🤕 | poser « ONE » puis « ONE   » | l'écart doit croître exactement de la largeur des espaces | `cadreNote` | haute |
| P25 | Écart pour un seul caractère | poser « I » puis « W » | l'écart varie-t-il avec le glyphe ? Sa loi de variation nomme le coupable (L91) | `cadreNote` | haute |
| P26 | Lecture 2 — la surface de dessin sous la barre | mesurer le rectangle du canvas utile contre `#topbar` et `#sidebar` | oracle : rect du canvas + rects des barres, recouvrement chiffré | `getBoundingClientRect`, `pose().ecran` | **haute** |
| P27 | Zone morte sous la barre 🤕 | poser la pointe juste sous `#topbar`, tracer | le trait part-il ? Si non, la zone morte est chiffrée en px | `strokes`, `bake` | haute |
| P28 | La lecture se tranche en le MONTRANT | produire les deux mesures côte à côte | le banc livre les deux chiffres ; le choix de lecture appartient à Reda, pas au correctif (L91) | les deux ci-dessus | haute |

---

# Q. Maladresse transverse — ce qui casse une app de dessin

Cas qui ne visent aucune fonctionnalité en particulier : ils visent l'app.

| # | cas | geste précis | oracle ou contre-preuve | sonde `__encre` | prio |
|---|---|---|---|---|---|
| Q01 | Rechargement en plein geste, 6 gestes différents 🤕 | reload pendant : un trait, une gomme, un lasso, un drag, un nudge, une édition de texte | après reboot : document cohérent, aucun état de geste persisté, aucun enregistrement orphelin | `ordreEmpreinte`, `state()` | **haute** |
| Q02 | Perte de focus onglet dans les mêmes 6 gestes 🤕 | `visibilitychange` hidden puis visible | les latchs retombent, le rAF suspendu n'a rien corrompu (L21) | `state()`, `pose` | **haute** |
| Q03 | Redimensionnement pendant les mêmes 6 gestes 🤕 | `resize` en plein geste | alignement pointe↔pixel après coup, dans les DEUX modes de composition (L39) | `pose`, `pick` | **haute** |
| Q04 | Deux gestes concurrents sur des surfaces différentes 🤕 | drag de calque + tracé au canvas simultanés | chacun son porteur ; les artefacts partagés (`.drop-gap`) nettoyés avant toute mesure (L55) | `layerHooks`, `strokes` | **haute** |
| Q05 | Popover ouvert pendant un drag 🤕 | drag de sélection, ouvrir Couleur au clavier (`C`) | le drag survit ou se clôt ; jamais un mesh de drag orphelin (L49b) | `state().mounted` | **haute** |
| Q06 | Popover fermé par Échap pendant un drag 🤕 | drag + popover + Échap | Échap enlève UN étage : le popover, pas le drag (N25) | `state()`, DOM | haute |
| Q07 | Changement d'outil sans relâcher, sur les 8 outils 🤕 | pour chaque outil : geste en cours + raccourci d'un autre outil | le geste courant garde son outil, la bascule attend le lâcher | `strokes`, `state()` | **haute** |
| Q08 | Double-clic rapide sur chacun des 13 boutons de la barre 🤕 | 2 clics à 60 ms | aucun état incohérent entre la classe, la pastille et le rendu (L83, L90) | `getComputedStyle` ×13 | **haute** |
| Q09 | Marteler Échap 20 fois 🤕 | 20 × Échap à vide | inerte, aucune fermeture de document, aucun état perdu | `state()`, `ordreEmpreinte` | haute |
| Q10 | Marteler ⌘Z / ⇧⌘Z en alternance 🤕 | 100 alternances rapides | état final = état initial au bit ; aucune divergence de la pile | `history`, `ordreEmpreinte` | **haute** |
| Q11 | Toutes les touches de A à Z frappées à vide 🤕 | 26 `keydown` sur un canvas nu | aucune action destructive non annoncée ; l'inventaire des effets est le résultat | `state()`, `ordreEmpreinte` | haute |
| Q12 | Toutes les touches avec une sélection vivante 🤕 | idem, sélection de 5 traits | idem ; les raccourcis destructifs (`⌫`) sont les seuls à mordre | `state().selection`, `strokes` | haute |
| Q13 | Valeur hors bornes dans CHAQUE champ numérique 🤕 | pour chaque `input[type=number]` : `-1`, `0`, `1e12`, `NaN`, `abc`, vide | clamp ou refus ANNONCÉ ; aucun NaN ne descend dans la géométrie | `tessGeo`, `bake`, DOM | **haute** |
| Q14 | Coller / importer un fichier corrompu partout 🤕 | `.encre` tronqué, `.ttf` invalide, image de 3 octets, JSON de mauvais schéma | 4 refus annoncés, document intact les 4 fois | `encreImporter`, `referenceCharger`, `texteOps` | **haute** |
| Q15 | Mémoire contrainte (machine plancher) 🤕 | limiter le heap, `?seed=500000` | dégradation ANNONCÉE (budget adaptatif) ; jamais un onglet tué en silence (L75 : `new Float32Array` qui jette) | `perf`, `state()` | **haute** |
| Q16 | Fenêtre occluse pendant une mesure 🤕 | masquer la fenêtre, mesurer | le harnais DOIT refuser de conclure : les mesures GPU ne sont pas fiables fenêtre occluse | `perf` | haute |
| Q17 | Frames pilotées sans `ticker.stop()` 🤕 | jouer un cas transitoire sans arrêter le rAF | méta-cas : le harnais doit détecter et REFUSER cette configuration (L44a) | harnais | **haute** |
| Q18 | Mesure prise sans épingler la caméra 🤕 | mesurer après un geste sans `tx=x, ty=y, tzoom=zoom` | méta-cas : le point monde sort de l'écran, `pick` renvoie `[0,0,0,0]` et on croit à de l'encre disparue (L57a) | `pose`, `pick` | **haute** |
| Q19 | Mesure prise avant la fin du fondu 🤕 | sonder < 300 ms après un collage/undo/montage | méta-cas : le fondu court sur `performance.now`, les ticks factices ne l'avancent PAS (L46) | `pick` | **haute** |
| Q20 | `pin()` appelé dans une mesure d'EFFET 🤕 | rejouer E39 avec `pin()` avant la lecture | méta-cas : l'aide posée pour L57 détruit la grandeur que la commande vient d'écrire (L86a) | harnais | **haute** |
| Q21 | Banc qui réécrit le même fichier 🤕 | faire échouer un script et relire son JSON | méta-cas : le code de sortie DOIT être lu, sinon l'exécution précédente se relit comme la nouvelle (L86b) | harnais | **haute** |
| Q22 | Grep de contrôle qui matche de la PROSE 🤕 | chercher un motif interdit cité dans un commentaire | méta-cas : tout grep qui matche s'ouvre AU SITE avant conclusion (L88) | harnais | moyenne |
| Q23 | Bandeau d'automatisation Chrome 🤕 | mesurer avec puis sans le bandeau | méta-cas : `innerHeight` change de ~56 px, les sondes en px écran tirent à 28 px du trait — se re-dériver du MONDE à chaque évaluation (L46) | `pose`, `pick` | **haute** |
| Q24 | Coordonnées fractionnaires QUANTIFIÉES par Chrome 🤕 | envoyer un `clientX` fractionnaire | méta-cas : Chrome QUANTIFIE en float32 (Δ ≈ 5e-6 px), il n’arrondit PAS à l’entier (prémisse d’origine fausse, L22 corrigée le 02/09) ; les invariants d’ancrage se testent en calcul direct | harnais | haute |
| Q25 | Geste de test irréaliste 🤕 | QuickShape depuis le CENTRE du cercle | méta-cas : si la détection échoue, vérifier d'abord les données de test (L23) | `quickShapeVu` | moyenne |
| Q26 | Traits de test laissés sur le canvas réel 🤕 | jouer un banc sans `?seed=` | méta-cas : le harnais REFUSE de muter le document persistant sans `?seed=`, ou snapshote IndexedDB avant (L24, L37) | harnais, `ajust().disque` | **haute** |
| Q27 | Enchaîner 200 opérations aléatoires (fuzz) 🤕 | tirage aléatoire graine fixe : outils, gestes, panneaux, undo, zoom | aucune exception non capturée, `orderFallbacks === 0`, document rechargeable | console, `state()`, `ordreEmpreinte` | **haute** |
| Q28 | Le même fuzz rejoué deux fois | même graine | résultat DÉTERMINISTE : deux empreintes identiques ; sinon une course existe | `ordreEmpreinte` | **haute** |
| Q29 | Session longue 🤕 | 30 min de fuzz continu | pas de croissance monotone de la mémoire ni du temps de frame | `perf` | moyenne |
| Q30 | Aucune erreur console sur tout le corpus | agrégation | zéro `error`, et chaque `warn` est INTENTIONNEL et nommé (L80 : le warn qui nomme un champ manquant) | console | **haute** |

---

# Couverture des 96 leçons

Chaque leçon de `docs/lecons-erreurs.md` est un bug qui a déjà eu lieu : elle a
donc au moins un cas de non-régression. Deux leçons n'en ont pas (dites ici).

| leçon | sujet en trois mots | cas |
|---|---|---|
| 1 | earcut interdit | A26 |
| 2 | facettes au tracé rapide | A22 |
| 3 | zigzags arrondis | A23 |
| 4 | entailles / disque à chaque point | A21 |
| 5 | dents au zoom, LOD obligatoire | A24 |
| 6 | `destroy(true)` sur ressource partagée | Q27, Q30 |
| 7 | pas de pool de meshes | E33, Q27 |
| 8 | shader custom, lire le source de Pixi | J25, F33 |
| 9 | ce qui se remplit en différé se layoute chaque frame | B17, A15 |
| 10 | build cassé (top-level await) | **hors corpus navigateur** — `npm run build` |
| 11 | TDZ dans `tools.install()` | Q30, M02 (boot sans erreur) |
| 12 | l'ordre de création fait foi | G32, F07 |
| 13 | écran blanc au dézoom | A38, B16 |
| 14 | même couleur perçue dans tous les modes | L17, B18 |
| 15 | AA sur les filtres | D13, F16 |
| 16 | ordre intra-chunk | G32 |
| 17 | parité LOD avant bascule de moteur | A24 |
| 18 | pression réglable et perceptible | A19, A20 |
| 19 | un clic de gomme = un trait | D04, D05 |
| 20 | libellé + infobulle + nom d'outil | N32, E17 |
| 21 | rAF suspendu, piloter le ticker | A12, Q02, Q17 |
| 22 | Chrome arrondit `clientX` | Q24, B08 |
| 23 | gestes de test réalistes | J20, Q25 |
| 24 | annuler ses traits de test | Q26, M06 |
| 25 | simple et correct d'abord | C19 |
| 26 | séquencement par dépendances | **hors corpus** — leçon de méthode de planification |
| 27 | toute règle testée dans chaque mode | D01, D03, F34 |
| 28 | travail différé périmé = abandonné | B17 |
| 29 | sous-échantillonnage à masse conservée | B18 |
| 30 | un chemin qui renonce le signale | B19 |
| 31 | approximation jamais affichée à l'échelle où elle ment | B15 |
| 32 | planche-contact des transitoires | A29, Q19 |
| 33 | router les conflits, ne pas annuler | A25 |
| 34 | objet créé après layout, positionné à la création | B17 |
| 35 | fondu par tramage, jamais alpha sous depth | E35 |
| 36 | **un trait perdu** — compaction des ids | M03, M04 |
| 37 | l'undo ne survit pas à la session | M07, Q26 |
| 38 | `blendMode` de la racine ignoré | G12, G11 |
| 39 | texture `dynamic:true` au resize | A35, B35, Q03 |
| 40 | ordre de dessin converge vers l'ordre de création | A28, F07 |
| 41 | translucide = flux ordonné | A27, F08 |
| 42 | quantum du depth D24 | A28 |
| 43 | vignette du contenu, pas de la vue | G07 |
| 44 | `ticker.stop()`, sonder de l'encre prouvée | B07, G14, Q17 |
| 45 | culler par emprise d'encre | B28, B27 |
| 46 | sondes re-dérivées du monde, fondu réel | Q19, Q23 |
| 47 | le fondu est pour ce qui apparaît | E35 |
| 48 | la vacuité se prouve sur le document | G06, G08 |
| 49 | état transitoire honoré sur chaque branche | E31, E32, E33, E34 |
| 50 | paramètre de qualité honoré sur tous les chemins | A25 |
| 51 | mémo d'invariance et écrivains du sujet | G10, G11 |
| 52 | gomme dans le mode le plus PAUVRE | D01, G17 |
| 53 | la gomme voyage avec l'encre | D16, D17, L25 |
| 54 | pas de capture pendant le fondu | G09 |
| 55 | artefacts partagés de gestes concurrents | G19, Q04 |
| 56 | découpe : rayon baké + order hérité | F04, F09 |
| 57 | épingler la caméra, même mode de composition | Q18, D02, D03 |
| 58 | mesurer aux deux bouts du domaine | E08, F24 |
| 59 | figer la grandeur FINALE, départ lent | A02, F05, F06 |
| 60 | énumérer tous les rôles d'un paramètre | A39 |
| 61 | une sonde à un seul zoom ne prouve rien | F08, D23 |
| 62 | une garantie se mesure aux deux bouts | F20, E08 |
| 63 | la capacité ne vaut que si la cible la porte | F34 |
| 64 | « comment sais-tu que ça n'a pas marché ? » | F01, D11 |
| 65 | retirer une primitive ne borne pas une union | F10 |
| 66 | preuve valide après aller-retour de zoom | F11, D24, P07, P08 |
| 67 | moyenne de ZONE, affirmer l'état d'entrée | E28, E30 |
| 68 | restreindre un gain à son domaine prouvé | F16 |
| 69 | clipper ≠ projeter ; axe de courbure | F15 |
| 70 | un geste appartient à SON pointeur | A08, A09, D07, O09 |
| 71 | la sortie de secours vit sur `window` | B11, H03, O11, O12 |
| 72 | chemin Canvas2D par lots chevauchants | C20, C21 |
| 73 | une sonde est aveugle à ce qu'elle exclut | P02, I03 |
| 74 | plafonner la grandeur qui pilote le coût | A43, I11 |
| 75 | contre-preuve d'abord | C03, C10, N01 |
| 76 | un neutre est un court-circuit | C02, K01, K06 |
| 77 | un filtre ne se réfère que par sa sortie | C07, C09, A03 |
| 78 | un chiffre affiché nomme ses hypothèses | C08 |
| 79 | dériver de la structure, jamais réénumérer | C14, C17 |
| 80 | écrit ET relu, les deux valeurs d'un booléen | C16, C18, H13 |
| 81 | lecture matérielle exposée dès la livraison | C11, N30 |
| 82 | une source décrit l'effet, pas la sélection | B05, B06, F24 |
| 83 | l'état d'un indicateur se prouve au rendu | C38, C30, N03 |
| 84 | la garde porte sur la grandeur JETÉE | G25, G26, O20, O21 |
| 85 | une sonde doit SÉPARER les deux cas | N02, A36 |
| 86 | trois défauts de banc empilés | E39, Q20, Q21 |
| 87 | un extract à cadre translaté ment | J25, J26, J29 |
| 88 | ne pas recopier un motif fautif en prose | Q22 |
| 89 | jamais de `display` sur l'id nu | G01, G02 |
| 90 | registre à contrat d'ORDRE | C22, M19, M20 |
| 91 | écart constant = objet à taille écran | J05, J07 |
| 92 | un cache n'est pas un témoin de présence | J01, J02, J09 |
| 93 | un élément d'UI se prouve dans les MODES | M10, N21, N22 |
| 94 | `capStart` présumé vrai — les jumeaux | F12, F13, F14 |
| 95 | l'encre sortie du champ perd son trou | F32, F33, D13 |
| 96 | saboter le banc avant de s'en servir | F28, F29, F30, F31 |

---

# Constats de Reda — couverture

| constat | sujet | cas |
|---|---|---|
| C1 | le spectre (trait gommé ressuscité par le lasso) | D12, D13 |
| C2 | trait sectionné arrondi | F10, F11, F12 |
| C3 | extrémités déformées à la re-sélection | E36 |
| C3bis | booléens qui rendent l'embout rond | E21, E22, F14 |
| C4 | le lasso ne suit pas le tracé | E01, E02 |
| C5 | rectangle et ellipse non stricts | E09, E10 |
| C6 | sélection automatique incompréhensible | E15, E17 |
| C7 | barre d'outils en usine à gaz | N06, N23 (attestation de structure) |
| C8 | modal Simplifier qui ne se referme pas | E42 |
| C9 | pipette dans le mauvais panneau | H29 |
| C10 | pipette armée après changement d'outil | H27 |
| C11 | pipette lente et mal zoomée | H28 |
| C12 | panneau Préférences coupé | N09, N10 |
| C13 | texte qui se déforme, refus non annoncé | I08, P01 |
| C14 | impossible de créer une brosse | C26 |
| C15 | Studio dans la mauvaise entrée | C22 |
| C16 | Studio sans annulation | C25 |
| C17 | vol vers un repère peu lisible | B29, B30 |
| **C18** | texte posé qui s'arrondit | P01 → P10 |
| **C19** | trait hors cadre : escaliers et pression | P11 → P21 |
| **C20** | zone de dessin trop large | P22 → P28 |

---

# Trous assumés

Ce que ce corpus **ne peut pas** trancher, et pourquoi. Un trou nommé vaut mieux
qu'un vert fabriqué.

### 1. La sensation — le jugement de Reda, et de lui seul

La règle n°1 du projet dit que le seul critère de succès est que **dessiner soit
un plaisir immédiat**. Aucun cas ci-dessus ne le mesure. Un harnais peut chiffrer
la latence en millisecondes ; il ne peut pas dire si le trait « colle sous la
pointe », si le zoom « glisse », si la cadence d'une rafale d'annulation est
nerveuse ou molle, si l'inertie du pan à τ = 320 ms est agréable. Ces grandeurs
n'ont pas d'oracle : elles ont un juge. Le corpus sert à ce que Reda n'use pas
son attention sur des bugs mécaniques — pas à le remplacer.

### 2. Le matériel qu'on ne peut pas simuler

La **Wacom** de Reda : la pression réelle sous la main, le tilt (que Chrome/macOS
peut ne pas remonter du tout), la proximité, la fréquence d'échantillonnage du
pilote. Les cas A16 à A20, C11 et P11 à P21 exercent des événements SYNTHÉTIQUES ;
ils prouvent le câblage, pas le ressenti au stylet. C'est pourquoi la lecture
matérielle est exposée dès la livraison (L81) : elle rend le gate décidable quand
Reda dit « le tilt ne marche pas ».

### 3. Ce que Chrome fausse par construction

- Coordonnées **arrondies à l'entier** sur les événements synthétiques (L22) :
  les invariants d'ancrage se testent en calcul direct, pas au geste.
- Le **bandeau d'automatisation** change `innerHeight` de ~56 px entre deux
  évaluations (L46) : toute sonde se re-dérive du monde.
- Fenêtre **occluse** = mesures GPU non fiables (Q16).
- `getCoalescedEvents` et `getPredictedEvents` dépendent du pilote et de la
  fenêtre : leur comportement HORS cadre (C19) est justement ce qu'on mesure, et
  le harnais ne peut pas le forcer.

### 4. Les oracles qui manquent encore

Trois familles n'ont pas d'oracle honnête aujourd'hui, et il faut l'écrire avant
de jouer les cas :

- **le contour de fonte** (P01 à P07, I02, P23) : il faut lire les glyphes de la
  police chargée et en tirer des points de référence, hors production ;
- **l'entrée pointeur** (`__encre.entree()` : points/s, pressions brutes,
  `pointerType`, intervalles) pour toute la famille P.2 ;
- **les effets décoratifs** (K13 : trame, glitch, flou de perspective) — leur
  vérité est esthétique ; on peut prouver la stabilité et le déterminisme, pas la
  justesse.

### 5. Les murs nommés, non franchis

Deux cas sont ROUGES par conception et le resteront tant que le chantier n'est
pas fait : **D13** (le spectre sur encre translucide — la RenderTexture du filtre
alpha n'a pas de depth buffer) et **F16** (la couture claire du tranchage sur du
translucide). Les jouer sert à ce qu'ils ne dérivent pas en silence, pas à les
voir passer au vert.

### 6. Ce qui ne peut pas être joué sans risque

Le corpus tourne **exclusivement** avec `?seed=`, et le harnais refuse de muter
le document persistant de Reda (Q26, L24, L36, L37). Les cas de persistance
(M01 à M11) exigent une base IndexedDB dédiée et un snapshot préalable. La seule
suppression irréversible de l'app (Galerie, M15) se joue sur un document jetable.

### 7. Le tiers manquant

Un banc ne peut pas trancher entre deux implémentations de la même règle sans
oracle tiers (L87). Là où le corpus compare deux chemins entre eux (aperçu vs
posé, vif vs monté, direct vs composite), il ne peut désigner le fautif qu'avec
une vérité indépendante. Quand elle manque, le cas rend **deux chiffres** et la
lecture appartient à Reda (P28).

---

## LIMITE STRUCTURELLE DU HARNAIS — mesurée le 2026-08-18, pas supposée

> Caractérisation faite avec un écouteur jetable, sur un geste CDP de 18
> événements traversant le bord gauche de la fenêtre. **Ce sont des mesures.**

```
down  x= 400 pt=pen pressure=0.699999988 nCoalesced=0
move  x= 380 pt=pen pressure=0.100000001 nCoalesced=1 pCo=[0.100000001]
move  x= -20 pt=pen pressure=0.050000000 nCoalesced=1 pCo=[0.050000000]  ← HORS CADRE
move  x= 300 pt=pen pressure=0           nCoalesced=1 pCo=[0]            ← pression EXACTEMENT 0
— pointermove vus sur WINDOW : 16 | dont hors cadre : 6 | erreurs page : 0
```

### Les trois faits

1. **`getCoalescedEvents()` rend EXACTEMENT 1 par `Input.dispatchMouseEvent`**,
   dedans comme dehors, sans exception. **Le harnais ne coalesce JAMAIS.** Il n'a
   donc aucun coalescing à effondrer — et c'est précisément l'effondrement hors
   cadre que certains cas prétendent mesurer.
2. **La fréquence des échantillons est celle du SCRIPT**, pas d'un numériseur.
   Un cas qui mesure « points/s dedans contre dehors » mesure alors le harnais.
   Idem pour la PRESSION : c'est le banc qui la choisit des deux côtés, donc les
   deux distributions sont identiques **par construction** — le cas serait vert
   à vide.
3. **Les événements ARRIVENT bien hors cadre** (6 moves à `x < 0` reçus via la
   capture de pointeur), et **`force: 0` sur un `pen` arrive en `e.pressure === 0`
   exact** — donc la substitution `|| 0.5` EST exerçable au banc.

### Ce que ça change pour les 13 cas de `__encre.entree()`

| verdict | cas |
|---|---|
| **jouables et CONCLUANTS** — ils interrogent le CODE (`\|\| 0.5`, la branche `pointerType`, le test DOM), pas le pilote | A17, P13, P14, P20 |
| **partiels** — la moitié « code » se joue, la moitié « pilote » non | P12 (c'est la contre-preuve, son vide est utile), P17, P21 |
| **MATÉRIEL RÉEL OBLIGATOIRE** | **A07, A19, O17, O18, P11, P15** |

### La conséquence de cap, à dire à Reda

**Le premier consommateur de `entree()` n'est pas le banc, c'est une session
réelle de Reda à la Wacom** — il dessine, on lit la télémétrie. La sonde reste
nécessaire aux 4 cas concluants, mais son gros gain est HORS banc.

Et la règle générale que ça pose pour toute la campagne : **un cas dont la
grandeur mesurée est produite par le pilote lui-même ne prouve rien.** Il faut
l'écrire comme tel dans le corpus, pas le compter vert. C'est la forme la plus
insidieuse de la leçon n°95 — non pas une sonde complice, mais un PILOTE
complice.
