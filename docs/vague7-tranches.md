# Vague 7 — Galerie, format natif & exports

> Plan de tranches. Branche `vague7-exports`, chaînée sur `vague6-selections`.
> Dossier de gate : `docs/tests-vague7.md`. Régime marathon (décision Reda
> 2026-07-29) : aucun arrêt de tranche pour test manuel, gate global à la fin,
> **jamais de merge sur `main` sans le « c'est bon »**.
>
> Sources : `docs/prompts-reprise.md` § MARATHON rangée VAGUE 7 ;
> `docs/plan-vagues.md` § vague 7 ; `docs/comparatif-procreate.md` §1.8, §1.9,
> §2 rangée 7, §3.E/F ; `analyse-endlesspaper-app.md` ; le code réel
> (`persist.ts`, `types.ts`, `camera.ts`, `layers.ts`, `tiles.ts`).

## 0. Le fait vérifié qui ouvre la vague

**Il n'existe aucun code d'export, d'aucun format, nulle part dans `src/`.**

Mesuré ce jour sur les **22 398 lignes** de `src/` (30 fichiers) :

```
grep -rniE 'toBlob|toDataURL|createObjectURL|download|DataTransfer|showSaveFilePicker' src/
→ 0
```

Zéro `toBlob`, zéro `toDataURL`, zéro `createObjectURL`, zéro `download`, zéro
`DataTransfer`, zéro `showSaveFilePicker`. Les deux portes d'entrée de l'UI sont
littéralement désactivées dans le HTML :

- `index.html:1642` — `<button id="btn-galerie" title="Galerie — à venir (vague 7)" disabled>`
- `index.html:1644` — `<button id="btn-actions" title="Actions — à venir" disabled>`

Et `persist.ts:14-15` fixe `DB_NAME = 'encre-infinie'`, `DB_VERSION = 1`, avec
exactement **deux stores** : `strokes` (keyPath `id`) et `meta`. **Aucun
identifiant de document nulle part** — confirmation directe : la base est
strictement **mono-document**. Tout le travail de Reda vit dans un unique
document local, et **rien ne peut sortir du navigateur**.

C'est le manque n°1 des trois audits de parité, et `CLAUDE.md` étape 6 annonce
depuis le début « export PNG, PDF vectoriel » : cette vague paie cette dette.

## 1. Les deux découvertes de code qui changent le plan

Le cadrage a lu le moteur avant d'écrire le plan. Deux choses trouvées valent
plus qu'un chapitre de conception.

### (A) L'exporteur existe déjà en germe : les vignettes de calque

`layers.ts:974` utilise déjà `renderer.extract.canvas({ target, frame, resolution })`
pour fabriquer les vignettes, et `layers.ts:1109` fait la même chose pour les
vignettes de groupe. Ce chemin sait déjà : cadrer sur la **bbox d'ENCRE** et non
sur la vue nue (leçon n°43), refuser une capture non représentative plutôt que
d'en produire une fausse (leçon n°48), et plafonner la résolution pour la
mémoire (`Math.min(88/fw, 352/fh, 4)`).

**Un export PNG est une vignette à laquelle on retire le plafond de 88 px.** La
tranche 1 n'invente pas un pipeline : elle généralise celui-là.

### (B) L'export ne peut PAS se contenter d'un rendu parallèle

Tentation naturelle : re-tesseller les traits dans un conteneur temporaire et le
rendre hors écran. **C'est un piège.** La sémantique visuelle du document ne vit
pas dans les traits, elle vit dans `LayerStack.compose` (`layers.ts:700-790`) :
accumulateur ping-pong, 25 blend modes W3C bit-exacts, bandes de profondeur de
la gomme, Alpha Lock en blend `DST_ALPHA`, masques d'écrêtage, fond. Un second
chemin de rendu serait un second jeu de bugs, et il divergerait dès la première
tranche suivante.

**Donc : exporter = piloter la VRAIE caméra, laisser le VRAI composite faire son
travail, capturer, restaurer.** C'est la seule voie vers un export fidèle au
pixel, et elle a une conséquence qui est un mur nommé plus bas (§ Mur n°1 :
il faut *drainer* le travail différé avant de capturer, sinon on exporte le
transitoire de zone froide).

## 2. Les tranches

Ordre **strictement décroissant en valeur**, et chaque tranche est livrable
seule. C'est délibéré : la vague 7 arrive après les vagues 5 et 6 dans le
marathon, elle sera probablement entamée sans être finie. **La tranche 1 seule
referme déjà la trouvaille n°1 des audits.**

| # | Tranche | Contenu | Pourquoi ici | Taille |
|---|---|---|---|---|
| **7.1** | **PNG / JPEG** | Export de la **vue courante** et du **dessin entier** (bbox d'encre) ; fond transparent ou fond du canvas ; budget de pixels explicite + **refus qui s'annonce** ; drain du différé ; caméra restaurée au bit | Gain visible immédiat, ferme le manque n°1, et **pose le pipeline** dont vivent 7.6, 7.7, 7.8 | M |
| **7.2** | **Format natif `.encre` — ÉCRITURE** | Manifeste JSON versionné + points en binaire, gzip natif ; convention d'origine flottante inscrite dans le fichier ; un bouton « Exporter le document » | Fait sortir l'œuvre du navigateur **et devient le filet de sécurité** de 7.3/7.4 (voir l'argument d'ordre §3) | M |
| **7.3** | **Format natif — LECTURE (import)** | Import qui passe par **les mêmes gardes que la migration** ; sémantique v1 = *remplace* le document courant après sauvegarde automatique d'une copie | Sans lecture, 7.2 n'est qu'une impasse. « Remplacer » évite tout remappage d'ids (leçons 36/38) | M |
| **7.4** | **Multi-document + Galerie** | Une base IndexedDB **par document**, le document actuel adopté tel quel ; index de galerie séparé (nom, date, vignette) ; grille, renommer, dupliquer, supprimer ; `btn-galerie` s'allume | La tranche la plus **risquée** de la vague (elle touche la persistance, qui a déjà coûté un trait à Reda). Elle passe **après** que 7.2/7.3 aient fourni le filet | **L** |
| **7.5** | **Bookmarks + dossiers** | **La décision d'ancrage d'abord** (§ Décision A), participation au rebase, bookmarks prédéfinis Origin/Session/Global View, dossiers, liens internes `#hash` | La feature la plus identitaire d'EP (412 bookmarks dans le canvas natif analysé) et la seule qui rende un canvas infini navigable | L |
| **7.6** | **SVG** | Contours bakés → `<path>` remplis ; honnête sur ce qui dégrade (gomme, blends) | Notre géométrie est déjà vectorielle : c'est le format le moins cher de la vague | S |
| **7.7** | **PDF vectoriel — périmètre A** | 1 page, un cadre, traits non gommés en chemins remplis, alpha constant, calques aplatis en ordre, blend Normal | Le chantier annoncé par `CLAUDE.md` étape 6. Périmètre A chiffré et tenable ; périmètre B nommé comme mur | L |
| **7.8** | **Cadre d'export choisi + Crop/Resize** | Rectangle d'export tiré à l'écran, presets et DPI (le « Custom Canvas » adapté au canvas infini), export de la **sélection** | Raffine 7.1/7.7 une fois qu'ils existent ; sans eux, ne sert à rien | M |
| **7.9** | **Import d'image = calque de RÉFÉRENCE** | Drag-drop d'une image affichée pour **décalquer**, hors composite et hors export | Périmètre volontairement réduit : le vrai calque-image est un sous-système, pas une tranche (§ Mur n°5) | M |

**Reportés avec leur raison chiffrée** (§ Murs) : PDF multi-pages (dépend de 7.5
*et* 7.7), Page Assist, présentations, interop PSD, révisions, vectorisation
d'image (VTracer), export vidéo à zoom automatique.

### État de livraison

| # | État | Où |
|---|---|---|
| **7.1** | **COMMITTÉE** (3ae6744) | `src/exporter.ts` (module), `src/main.ts` § drain de capture, `src/layers.ts` `capture`, `index.html` § `#actions` |
| **7.2** | **ÉCRITE, en attente de garde + gate** (2026-07-30) | `src/encre.ts` (conteneur + manifeste + gzip), `src/main.ts` § `documentPourEncre` / `exporterEncre`, `index.html` § Document |
| **7.3** | **ÉCRITE, en attente de garde + gate** (2026-07-30) | `src/main.ts` § `remplacerDocument` / `importerEncre`, `src/encre.ts` § `lireEncre`, `src/spatial.ts` `clear()`, `src/history.ts` `clear()` |
| **7.4** | **ÉCRITE, en attente de garde + gate** (2026-07-30) | `src/galerie.ts` (index + panneau + CRUD), `src/panneaux.ts` (registre des panneaux pleins), `src/persist.ts` (`init(base)`, `flushNow`, `close`, `lastWriteAt`), `src/main.ts` § `appliquerBase` / `viderDocument` / `changerBaseDocument`, `src/exporter.ts` § `vignette`, `src/layers.ts` (`FOND_USINE`, `nextId` de `restoreAll`), `index.html` § `#galerie` |

| **7.5** | **ÉCRITE, en attente de garde + gate** (2026-07-30) | `src/reperes.ts` (modèle + prédéfinis + liens + panneau), `src/main.ts` § boucle de rebasage / `installReperes` / `fitToInk(retourPossible)`, `src/persist.ts` (meta `bookmarks`), `src/encre.ts` (champ optionnel + note d'origine), `src/tools.ts` (POPOVERS), `index.html` § `#reperes` |

| **7.6** | **ÉCRITE, en attente de garde + gate** (2026-07-30) | `src/svg.ts` (générateur + devis + murs), `src/tessellate.ts` § `centerlineFor`, `src/main.ts` § `sourceSvg` / `inventaireSvg` / `exporterSvg` / `tessOptionsFor(echelle)`, `src/exporter.ts` § `SvgHooks`, `index.html` § format SVG |

| **7.7** | **ÉCRITE, en attente de garde + gate** (2026-07-30) | `src/pdf.ts` (écriture à la main), `src/vectoriel.ts` (extrait de `svg.ts` : contour, sens, devis, murs — partagé), `src/svg.ts` (réduit à sa syntaxe), `src/main.ts` § `sourceVectorielle` / `inventaireVectoriel` / `exporterPdf`, `src/exporter.ts` § `FormatVectoriel`, `index.html` |

| **7.8** | **ÉCRITE, en attente de garde + gate** (2026-07-30) | `src/region.ts` (sélecteur DOM), `src/exporter.ts` (cadres `region`/`selection`, `rectangleCadre`, `noteCadre`, DPI et formats d'impression), `src/main.ts` § `rectangleCadre` / `bboxSelection` / `noteCadre` / rebasage de la région, `index.html` |

| **7.9** | **ÉCRITE, en attente de garde + gate** (2026-07-30) | `src/reference.ts` (sprite monde + ajustement), `src/main.ts` § montage / layout / rebasage / `viderDocument` / surcouches, `index.html` |

Ce que 7.9 a livré — **la vague 7 est complète** :

- **Le périmètre du mur n°5 appliqué à la lettre** : une image à décalquer, hors
  composite (elle n'est enfant d'aucun `sc.root`), hors tuiles (elles cuisent
  `strokes[]`), hors export (elle rejoint les SURCOUCHES que la capture éteint
  déjà — le mécanisme de la 7.1, pas un second).
- **Les trois « hors » sont MESURÉS** : 0 pixel rouge sur 1 280 × 800 d'un PNG de
  la vue, aucun `<image>` en SVG, aucun `/XObject` en PDF.
- **Troisième application du rite de rebasage**, prouvée par l'ÉCART image↔encre :
  invariant à 10⁻⁴ avec le correctif, décalé de 1,5·10¹² sans.
- **Persistance : session seulement**, et c'est cohérent plutôt qu'économique —
  persister ferait entrer dans le document une chose dont le périmètre dit
  qu'elle n'en fait pas partie.
- **Divergence assumée avec Procreate** : notre référence vit dans le MONDE et
  non dans une fenêtre flottante, parce qu'un canvas infini n'a pas de « à côté ».
- **Nommé, non fait** : le calque-image complet (six sous-systèmes) et le pont
  raster→vectoriel de type VTracer.

Ce que 7.8 a livré :

- **Trois cadres pour un seul code** : « tout le dessin », « région » et
  « sélection » ne diffèrent que par le rectangle monde visé — deux cadres de
  plus n'ont pas demandé un second pilotage de caméra.
- **La région est en coordonnées MONDE et participe au REBASAGE** (quatre lignes,
  la leçon de la décision A appliquée à un nouveau détenteur).
- **Sélection : détourage en vectoriel, recadrage en raster**, ce dernier annoncé
  AVEC SON CHIFFRE avant le clic.
- **Impression** : A4 à 300 dpi = 3 508 px, mesuré ; la ligne nomme toute la
  chaîne du chiffre.
- **Reporté avec sa raison** : les tuiles recousues au-delà du plafond (mur n°2).
  Le coût n'est pas dans les N captures mais dans les COUTURES — deux tuiles
  antialiasées sur leurs bords laissent un cheveu clair à leur jonction (leçon
  n°72). Chantier à part entière ; le refus chiffré du plafond reste la réponse.

Ce que 7.7 a livré, et ce que le banc a prouvé :

- **PDF 1.4 écrit à la main**, sans dépendance : catalogue, arbre de pages,
  page, flux `FlateDecode` (`CompressionStream('deflate')` — le format zlib que
  `/FlateDecode` attend, jamais `'gzip'`), états graphiques, table `xref`.
- **Un seul producteur de contours** pour les deux formats (`vectoriel.ts`), et
  la non-régression est prouvée : le SVG ressort **octet pour octet identique**
  après extraction.
- **L'axe Y par un retournement unique** en tête de flux (`1 0 0 -1 0 H cm`) :
  tout ce qui suit s'écrit dans le repère du reste du programme. Prouvé par un
  témoin ASYMÉTRIQUE en L — l'ordre des Y s'inverse, une croix n'aurait rien dit.
- **Structure validée en Node** : 6 offsets `xref` sur 6, longueur de flux
  exacte, inflation zlib réussie. **Équivalence PDF ↔ SVG** : mêmes matrices,
  mêmes premiers points. **pdf.js ouvre le fichier** et lit `ca: 0.6` /
  `BM: multiply` (dépendance de banc, scratchpad, `--no-save`).
- **La tension du plan tranchée par la mesure** (arbitrage 31) : `/BM` coûte une
  entrée de dictionnaire, donc les 16 modes W3C PASSENT ; les 10 maison
  retombent en Normal avec leurs calques nommés, comme en SVG.
- **Deux défauts trouvés par la mesure** : le facteur de devis était choisi au
  jugé (88 contre 309 réels avant compression) — recalé sur trois documents, il
  tombe à 0,3 % et affiche désormais le TEMPS ; et les métadonnées perdaient les
  accents faute d'UTF-16BE, ce que pdf.js a montré.

Ce que 7.6 a livré, et ce que le banc a prouvé :

- **Le contour du SVG est CELUI de l'écran** : `centerlineFor` expose les deux
  mêmes passes que la tessellation GPU (spline + rayon par sub-point). Aucune
  re-simulation, donc ni la leçon n°59 ni la n°66 ne s'ouvrent.
- **L'union sans Clipper2** : un `<path>` par trait dont chaque disque et chaque
  quad est un sous-chemin, `fill-rule="nonzero"`, tous dans le même sens de
  parcours — réorientation par aire signée, vérifiée par un auto-test
  (`__encre.svgSens()`) plutôt que par un raisonnement sur le `sweep-flag`.
- **A/B visuel contre le PNG du même cadre** : 0 cellule sur 256 hors tolérance,
  écart moyen de couverture 0,23 %, et **écart de couleur 0** sur 12 points
  intérieurs à l'encre. La tolérance de 6 % par cellule est dérivée de la part
  de bord antialiasé, pas choisie.
- **Murs n°3 et n°4 annoncés AVANT le clic** et écrits en commentaire dans le
  fichier, avec contre-preuves : sans gomme pas d'avertissement de gomme, un
  calque `soft-light` passe en `mix-blend-mode` sans être nommé, un calque
  `vivid-light` est nommé et retombe en Normal.
- **Re-normalisation prouvée avec témoin** : origine monde à 899 999 860, plus
  grand nombre du fichier 2 000.
- **Deux défauts trouvés par la mesure de charge, corrigés** : le devis
  tessellisait tout le document (300 ms sur 100 000 traits, à chaque changement
  de réglage) — il compte désormais des points de la main, 2,2 ms ; et
  l'estimation sous-évaluait de 20 % — recalée sur un facteur mesuré aux deux
  bouts du domaine, elle tombe à 0,3 % d'erreur.

Ce que 7.5 a livré, et ce que le banc a prouvé :

- **Décision A appliquée telle qu'elle était tranchée** : ancrage ABSOLU (centre
  monde f64 + zoom + angle), participation OBLIGATOIRE au rebasage, prédéfinis
  CALCULÉS. La convention d'origine du `.encre` nomme désormais les repères
  (point 2 de la décision).
- **La ligne obligatoire est prouvée AU PIXEL, avec sa contre-preuve** : repère
  posé sur une croix d'encre, rebasage forcé à 1,5·10¹², retour au repère —
  **3 918 px d'encre** sous le réticule avec `shiftReperes`, **0 px** sans (le
  repère reste alors à (0, 0), visiblement non décalé). Le retour déclenche un
  SECOND rebasage, que le repère traverse aussi : la boucle est idempotente.
- **Zoom extrême** : repère à ×10⁹, retour depuis une pose séparante — zoom
  restitué au bit, erreur de recentrage **0,000 px écran** (la décision A
  promettait 2,2·10⁻⁴).
- **Un niveau de dossiers** (EP les imbrique) avec la règle d'adoption des
  groupes de calques ; supprimer un dossier **garde ses repères**.
- **Deux formes de lien** dont les durées de vie diffèrent : `#r=<id>` robuste au
  rebasage, `#v=x,y,z` brute et datée. Suivre un lien **n'écrase pas la pose
  enregistrée** du document jusqu'au premier geste de caméra — mesuré des deux
  côtés, avec un témoin qui sépare les cas.
- **Repères par DOCUMENT** : un canvas neuf n'en hérite aucun, le retour les
  rend au bit, 🏠 Session est reprise à chaque bascule.
- **Trois défauts trouvés, tous dans le BANC** : navigation « same-document » sur
  un simple changement de fragment (le hash n'était jamais relu), sonde qui
  comparait deux poses identiques par construction, collecteur aveugle aux
  `console.warn`. Détail au dossier.

Ce que 7.4 a livré, et les cinq arbitrages qu'elle a pris seule :

- **Livré** : une base par document (décision D-i), **document actuel adopté sans
  qu'un seul de ses enregistrements soit touché** ; index de galerie dans sa
  propre base `encre-galerie` (relecture défensive, chaque défaut nommé, un index
  mort ne bloque JAMAIS l'ouverture du document) ; panneau plein écran avec
  grille, ouvrir / créer / renommer / dupliquer / supprimer ; bascule ordonnée
  (vignette → copie `.encre` en mémoire → `flushNow` ATTENDU → `close` → `init` →
  teardown → chargement), l'échec d'ouverture rouvrant la base précédente sans
  avoir rien démonté ; vignettes = un export « Tout le dessin » réduit, donc
  cadrées sur l'encre et drainées.
- **La factorisation demandée est faite** : `src/panneaux.ts`, un registre de
  fermetures sans aucun import. Les deux panneaux pleins existants se nommaient
  l'un l'autre (cycle ESM assumé) ; à trois, c'était six appels croisés. Le
  registre supprime le cycle et rend le quatrième panneau gratuit.
- **Arbitrage 1 — la copie de sécurité d'une bascule reste EN MÉMOIRE**
  (divergence nommée avec la doctrine 7.3 : une bascule est une navigation
  interne, le document quitté n'est pas détruit).
- **Arbitrage 2 — supprimer le document OUVERT est refusé**, avec la sortie
  nommée. Enchaîner une bascule choisie par le programme et une destruction
  irréversible serait pire, et `deleteDatabase` bloque de toute façon sur une
  connexion ouverte.
- **Arbitrage 3 — Dupliquer copie la BASE**, enregistrement par enregistrement,
  et pas via un aller-retour `.encre` : celui-ci ne sait écrire que le document
  OUVERT, et il exclut la corbeille en réécrivant les ids — ce serait une
  ré-exportation normalisée, pas une copie prouvable identique.
- **Arbitrage 4 — la date « Modifié » vient de `Persistence.lastWriteAt`**, la
  seule grandeur du programme qui dise quand la base a vraiment changé ; son
  hypothèse est écrite sous la grille (leçon n°78).
- **Arbitrage 5 — un canvas neuf s'ouvre à l'origine, à ×1**, avec le fond
  d'usine et un calque : la caméra et le fond appartiennent au document.
- **Le piège de la tranche, nommé PUIS MESURÉ** : l'écriture est débouncée de
  800 ms, donc au moment de quitter un document les dernières millisecondes de
  dessin ne sont pas sur le disque. `flushNow()` les écrit et **attend le
  `complete` de la transaction** avant la fermeture — « ça finira » et « c'est
  fini » ne sont pas la même affirmation quand la suite est d'ouvrir une autre
  base. Prouvé en trois temps (leçon n°75) : `flushNow` neutralisé, un trait posé
  0,1 ms avant la bascule **disparaît** (2 traits → 1, empreinte différente) ;
  remis, il revient (2 → 2, empreinte identique). Le sabotage réécrit le module
  servi par Vite, jamais le dépôt.
- **Un correctif de la garde adverse, mesuré** : `init()` vide les cinq files
  débouncées APRÈS l'ouverture de la base. Le minuteur de 800 ms ne porte aucune
  identité de base — une marque déposée pendant l'attente `close()` → `init()`
  s'écrirait dans la base du NOUVEAU document. A/B sur fenêtre élargie (400 ms,
  appliquée aux deux branches) : sans le vidage, la pose sentinelle de l'ancien
  document atterrit dans le meta de la base neuve ; avec, celle-ci n'a aucun
  meta. Réserve écrite au dossier : à timing naturel la fenêtre dure moins d'une
  milliseconde et la fuite n'est pas atteignable par le banc, donc l'exposition
  réelle n'est pas chiffrée.
- **Banc joué** (chiffres complets : `docs/tests-vague7.md` § « Le banc, JOUÉ ») :
  neutre **bit-identique dans les trois modes** ; adoption **au bit** sur les
  ENREGISTREMENTS de la base (`be15f8b8` avant = après, mêmes clefs, mêmes metas)
  et non seulement sur le document en mémoire ; bascule 45-89 ms, duplication
  2,6 ms avec copie ≡ original ; suppression réelle (`indexedDB.databases()` ne
  liste plus la base) et refus nommé sur le document ouvert ; vignette reprise
  depuis une caméra à 480 000 unités avec **0 pixel d'encre à l'écran** et
  contenant quand même le dessin ; cinq cas d'index abîmé tous nommés, vignette
  `javascript:` rejetée ; 20 documents, panneau ouvert en 0,1 ms.

Ce que 7.2/7.3 ont livré, et les deux durcissements que le banc a imposés :

- **Livré** : conteneur `gzip( magie | uint32 longueur | manifeste JSON | points
  Float32 bruts )` décrit DANS le manifeste, convention d'origine flottante
  inscrite (décision B), corbeille exclue, ids réécrits 0..N−1 dans l'ordre de la
  pile (leçon n°36 fermée par construction), import qui REMPLACE après copie de
  sécurité automatique (décision C), cinq refus nommés, document courant intact
  sur chacun.
- **Durcissement 1 — l'absence d'un champ STRUCTUREL est fatale.** La règle de
  la leçon n°80 (« un champ douteux est nommé puis remplacé par son usine »)
  vaut pour les champs périphériques. `strokes` et `layers` n'ont pas d'usine
  qui ait un sens : la leur serait un document VIDE, et un import qui remplace
  aurait alors vidé le travail sur la foi d'un manifeste abîmé. Mesuré avant le
  durcissement : un manifeste privé de `strokes` passait avec un simple
  avertissement et ramenait le document à 0 trait.
- **Durcissement 2 — empreinte des points dans le manifeste.** Le CRC du gzip ne
  couvre que le TRANSPORT : un fichier abîmé puis recompressé est un gzip
  valide qui contient de la géométrie fausse. Mesuré avant : un octet retourné
  dans la région binaire passait, `ok: true`, zéro avertissement — le pire échec
  possible pour un filet, dont le seul travail est de rendre exactement ce qu'on
  lui a confié. Il est désormais refusé par une cause qui lui est propre
  (`corrompu`).
- **Divergence assumée** : le thème est écrit mais **pas appliqué** à l'import
  (c'est une préférence d'application — couleur courante et palette — pas une
  propriété du document ; le FOND du canvas, lui, est bien restauré).
- **Rien à re-normaliser à l'import**, contrairement à ce que la décision B
  laissait attendre : si les coordonnées du fichier sont trop grandes,
  `camera.rebaseIfNeeded` s'en charge à la frame suivante et décale traits,
  index, chunks et tuiles du même offset. L'invariant du moteur couvre déjà le
  cas ; le dupliquer aurait été une seconde vérité. C'est aussi ce qui rend
  l'aller-retour bit-identique dans le cas courant.

Ce que la 7.1 a réellement livré, et ce qu'elle a laissé :

- **Livré** : les deux cadres de la décision B (« Vue actuelle » / « Tout le
  dessin » sur la bbox d'encre du DOCUMENT, partagée avec `F` par une seule
  fonction, `bboxEncreVisible`), PNG et JPEG, fond du canvas ou transparent,
  plafond de pixels lu au runtime avec **refus chiffré** (mur n°2), **drain borné
  avec refus plutôt que dégradation** (mur n°1), caméra restaurée sur les six
  champs + angle + viewport + inertie (§6.4), surcouches d'UI et teinte de
  sélection ôtées de l'image.
- **Le point de conception qui a bougé par rapport au §1 B** : la capture est
  **entièrement synchrone** (aucun `await` entre la sauvegarde de la pose et sa
  restauration). C'est ce qui permet de tenir à la fois « on pilote la vraie
  caméra » (§1 B) et « la caméra de l'utilisateur ne bouge pas » : le navigateur
  ne peint pas au milieu d'une tâche, donc la pose d'export n'est jamais
  affichée. Le prix, assumé par le §6.1, est que l'interface fige — et donc
  qu'il n'y a **pas de barre de progression** en 7.1. Si l'attente se sent au
  gate, la sortie est de découper la capture en tranches de coulisse, ce qui
  rendra la caméra visible pendant l'export : c'est un arbitrage de RESSENTI,
  pas de technique.
- **Non livré, et rangé** : l'export par tuiles recousues au-delà du plafond
  reste en 7.8, comme le mur n°2 le prévoyait.

## 3. L'argument d'ordre (pourquoi 7.2/7.3 AVANT 7.4)

C'est le seul endroit du plan où l'ordre n'est pas qu'une question de valeur, et
il mérite d'être défendu explicitement.

La Galerie multi-document est la tranche qui **change le schéma de la base** —
exactement la zone où la leçon n°36 a déjà fait perdre un trait à Reda (des ids
renumérotés au chargement contre des clefs éparses en base, un trait neuf qui
écrase silencieusement un ancien). Le comparatif (§1.10, ligne 302) note d'ailleurs
que l'**écriture vérifiée multi-étapes** manque (`persist.ts:228-248` écrit
directement dans le store) et la range en « vague 7 — ou plus tôt ».

Or le format natif *est* le filet : une fois 7.2 livrée, « sauvegarder une copie
complète avant toute opération structurelle » est **un appel de fonction**. On ne
migre pas le schéma d'une base qui n'a aucun moyen d'en sortir une copie.

Donc : **7.2 (écrire) → 7.3 (relire, ce qui prouve que la copie est valide) →
7.4 (migrer, filet en main).** Une copie qu'on n'a jamais rechargée n'est pas une
sauvegarde, c'est une croyance — d'où 7.3 avant 7.4 et non après.

## 4. Les décisions de conception (à trancher DANS le plan)

### Décision A — l'ANCRAGE des bookmarks *(la décision de fond de la vague)*

L'audit §3.E dit : « un bookmark naïf `(x, y, zoom)` perdra sa précision à zoom
extrême », et demande de trancher avant de coder. **Le code dit autre chose, et
c'est une bonne nouvelle assortie d'un vrai danger que l'audit ne voyait pas.**

**La précision n'est pas le problème — chiffre à l'appui.** `camera.ts:15` fixe
`REBASE_THRESHOLD = 1e12` et `camera.ts:217-228` maintient l'invariant
`|centre| × zoom < 1e12`. Un f64 a une précision relative de `2⁻⁵² ≈ 2,2·10⁻¹⁶`.
L'erreur absolue sur le centre, **exprimée en pixels écran**, vaut donc
`|centre| × 2,2·10⁻¹⁶ × zoom < 1e12 × 2,2·10⁻¹⁶` = **2,2·10⁻⁴ px**. Un bookmark
absolu en f64 est fidèle à **deux dix-millièmes de pixel**, soit quatre ordres de
grandeur sous le pixel, *à tout zoom*. L'origine flottante a déjà résolu ce
problème pour les traits ; elle le résout pour les bookmarks par le même
invariant.

**Le vrai danger est ailleurs, et il est silencieux.** `main.ts:4563-4579` :
quand le rebasage se déclenche, **tout le système de coordonnées est réécrit d'un
coup** — origines de traits, bboxes, index spatial (`index.shift`), chunks
(`stack.shift`), tuiles vidées. Tout détenteur de coordonnées monde qui n'est pas
dans cette boucle pointe ensuite sur du vide, décalé de `dx, dy` — c'est-à-dire
énormément. Un bookmark est précisément un nouveau détenteur de coordonnées
monde. **Il doit rejoindre cette boucle.** C'est une ligne de code, elle est
obligatoire, et son oubli ne casse rien de visible avant le premier rebasage
spontané en cours de session.

Reste la seule question qui soit vraiment un choix, et elle est **sémantique, pas
numérique** : un bookmark s'ancre-t-il à un **lieu** ou à un **contenu** ? EP
ancre au contenu (nœud `centerMost`) : le bookmark suit le dessin s'il bouge.
Chez nous, la transformation de sélection (3E) réécrit les POINTS : un bookmark
absolu resterait sur le vide que le dessin a quitté.

> **Décision retenue pour la v1 : ancrage ABSOLU** (monde f64 + zoom), avec
> (1) participation obligatoire au rebasage, (2) l'origine flottante inscrite
> explicitement dans le format natif, (3) les bookmarks prédéfinis 🐣 Origin /
> 🏠 Session / 🌍 Global View calculés et non stockés.
>
> **Pourquoi** : exact à 2,2·10⁻⁴ px, total (marche sur le vide, ce qui est le
> cas d'usage majoritaire d'un canvas infini : « la zone où je réfléchis »), et
> gratuit. L'ancrage au contenu ne paie que lorsque le contenu bouge, et il
> ouvre trois questions sans réponse évidente (que devient le bookmark si son
> trait de référence est supprimé ? annulé ? découpé ?). **À reposer à Reda au
> gate** : c'est un ressenti, pas une mesure.

Corollaire gratuit relevé par le comparatif (§1.9, ligne 289) : les *Internal
Links* d'EP se font chez nous en `#hash` d'URL — un bookmark devient une adresse
partageable, ce qu'EP natif ne peut pas offrir.

### Décision B — un export PNG exporte QUOI ?

Procreate exporte « le document », borné par les dimensions du canvas. **Nous
n'avons pas de bord.** Trois cadres possibles, et le code dit lesquels sont
déjà gratuits :

- **la vue courante** — WYSIWYG, c'est l'intuition « capture d'écran ». Gratuit :
  c'est le cadre de l'extraction actuelle ;
- **le dessin entier (bbox d'encre)** — « exporte mon dessin ». **Quasi gratuit
  aussi** : c'est exactement le rectangle que calcule déjà « Ajuster à l'écran »
  (tranche 4.12a) et que consomme `camera.fitTo` (`camera.ts:148`), et les
  vignettes cadrent déjà sur la bbox d'ENCRE réelle (leçon n°45 — pas la bbox de
  cellule, sinon « le bleu disparaît au zoom ») ;
- **une région choisie** — demande une UI de rectangle : c'est la tranche 7.8.

> **Décision retenue : 7.1 livre les deux premiers**, nommés explicitement dans
> le panneau (« Vue actuelle » / « Tout le dessin »), parce que les deux sont
> déjà calculables et que le choix entre eux est le genre de chose qui se juge à
> l'usage. La région choisie attend 7.8. Le fond suit la rangée de fond de la
> 3B.2 : cochée → couleur du canvas, décochée → **transparent** (et non le
> damier, qui est une convention d'affichage, jamais un pixel exporté).

### Décision C — le format natif

`SavedStroke` (`persist.ts:17-47`) est déjà un format versionné et honnête :
`v: 1|2|3`, `order` optionnel avec défaut *documenté* (`?? id`), `layerId`,
`erase`, `alock`, `points: Float32Array`. **On ne réinvente pas un schéma : on
l'emballe.**

Le seul vrai obstacle technique est que **`Float32Array` ne survit pas à
`JSON.stringify`** (il devient un objet à clefs indexées, catastrophique en
taille). Chiffrage sur un document de 100 000 traits à ~50 points par trait
(triplets `x, y, pression`) :

| Variante | Taille | Verdict |
|---|---|---|
| Points binaires bruts | ~60 Mo | la référence |
| JSON à nombres décimaux | ~150-200 Mo de **texte** | **rejeté** |
| Manifeste JSON + points base64, gzip natif | ~45-60 Mo | **retenu** |

*(Estimations à confirmer au banc — l'ordre de grandeur est ce qui décide.)*

Le motif du rejet n'est pas la taille du fichier (gzippé, le JSON décimal s'en
sortirait passablement) : **c'est le pic de mémoire transitoire**. Un
`JSON.parse` sur une chaîne de 150 Mo, sur le MacBook Air 8 Go qui est notre
**plancher de conception**, est un mur avant d'être une lenteur.

> **Décision retenue : `.encre` = un manifeste JSON (document, caméra, calques,
> groupes, fond, bookmarks, convention d'origine flottante) + les points en
> base64 par trait, le tout compressé par `CompressionStream('gzip')`** — API
> navigateur native, aucune dépendance nouvelle, conforme à la contrainte « tout
> MIT/gratuit ». Le manifeste porte son propre `format: 'encre'` et son propre
> numéro de version, **distinct** du `v:` par trait qui reste tel quel.

### Décision D — multi-document : une base par document

Deux implémentations possibles pour sortir du mono-document :

- **(i) une base IndexedDB par document** (`encre-infinie-doc-<id>`) : la base
  actuelle est **adoptée telle quelle** comme document n°1. Zéro migration de
  données, zéro réécriture d'enregistrement, zéro changement de `keyPath`.
  Supprimer un document = `deleteDatabase`. Un petit index de galerie séparé
  porte noms, dates et vignettes ;
- **(ii) un store à clefs composites `[docId, id]`** : impose de réécrire chaque
  enregistrement existant **et** chaque chemin d'accès.

> **Décision retenue : (i).** La leçon n°36 dit ce que coûte une réécriture d'ids
> en masse ; (ii) est exactement cette opération, sur toutes les données de Reda,
> pour un bénéfice nul. (i) a un défaut connu et acceptable : `indexedDB.databases()`
> n'existe pas partout — d'où l'index de galerie séparé, qui fait de toute façon
> autorité pour les noms et les vignettes.

## 5. Murs documentés

Chaque mur est **nommé, chiffré, et rattaché à son code**. Aucun n'est une
excuse : ce sont des périmètres.

### Mur n°1 — capturer sans DRAINER exporte un mensonge

Conséquence directe de la découverte (B). Le rendu du document est **différé et
budgété par le temps** (tranche D) : au premier passage sur une zone jamais
visitée, la cuisson est étalée sur plusieurs frames, et *deux fondus distincts*
tournent en plus.

Les deux mécanismes, trouvés et lus :

- **fondu de naissance des chunks** — `chunks.ts:42` : `vRamp = (uNow - aBirth) * 6.667`,
  donc **150 ms** exactement. Bonne nouvelle : `uNow` est un uniforme piloté par
  `setChunkClock` (`chunks.ts:86`, appelé une fois par frame à `main.ts:4557`) →
  un exporteur peut **avancer l'horloge** pour forcer `vRamp ≥ 1` d'un seul appel.
- **fondu des tuiles** — `tiles.ts:49-50` : `FADE_IN_MS = 150`, `FADE_OUT_MS = 220`,
  mais l'alpha s'**accumule par frame** (`tiles.ts:334-335`, `t.alpha += dtMs/FADE_IN_MS`).
  Celui-là ne se saute pas par une horloge : il faut soit des frames réelles, soit
  forcer les alphas.

**Sans drain, un export de zone froide sort semi-transparent et à moitié cuit** —
et ce serait un bug parfaitement invisible en développement (on exporte toujours
ce qu'on vient de regarder) et systématique chez Reda (on exporte justement ce
qu'on ne regarde pas). Périmètre de 7.1 : une boucle de drain **bornée** (cuire
jusqu'à quiescence ou jusqu'à un plafond annoncé), les deux fondus forcés, puis
capture. C'est le point le plus délicat de la tranche 1 et il doit avoir son
**champ témoin** (une contre-preuve qui montre l'export non drainé).

### Mur n°2 — le plafond de pixels d'un canvas sans bord

« Tout le dessin » peut demander un raster arbitrairement grand : un dessin
étalé sur 10⁶ unités monde à 1 px/unité, c'est une image de 10⁶ px de côté.
Trois plafonds réels se cumulent :

- `MAX_TEXTURE_SIZE` du GPU (à **interroger au runtime**, pas à supposer —
  typiquement 16 384 sur Apple silicon) ;
- la RAM : une RGBA de 16 384² pèse **1 Gio**, sur une machine plancher de 8 Go ;
- l'encodage PNG, qui demande une copie de plus.

Périmètre de 7.1 : un **budget en mégapixels** explicite, un choix de résolution
affiché avec la taille de fichier estimée, et un **refus qui s'annonce** plutôt
qu'un onglet qui meurt (règle UX Reda : les refus s'annoncent). L'export par
**tuiles recousues** au-delà du plafond est un raffinement de 7.8, et le motif
existe déjà : `tiles.ts:425-448` rend déjà hors écran par tuiles.

### Mur n°3 — la famille Clipper2 : la gomme n'a d'équivalent dans AUCUN format

Notre gomme pixel est une **bande de profondeur** (`ERASE_Z`, vague 3B.1) : elle
n'enlève pas de géométrie, elle rejette au test de profondeur. C'est ce qui la
rend vectorielle et valable à tout zoom — et c'est ce qui la rend **inexportable**
en SVG comme en PDF, qui n'ont ni l'un ni l'autre de test de profondeur.

L'exporter fidèlement demande de la **géométrie booléenne réelle** : soustraire
le contour de la gomme du contour des traits qu'elle recouvre.

**C'est le même manque que trois autres chantiers du projet** — les booléens de
sélection (Add/Remove/Invert, vague 6), la sélection partielle (3F.1 revertée,
leçon n°56), et le cutter parqué. Tous nomment **Clipper2** comme candidat
(mémoire `encre-analyse-native-ep`). À la manière de la famille « alpha par
sommet » de la vague 4 (5 murs, une racine), **c'est une famille de 4 murs pour
une seule brique.** Si Clipper2 entre en vague 6, la gomme devient exportable en
7.6/7.7 presque gratuitement ; sinon, SVG et PDF sortent l'encre **non gommée**
et le disent.

### Mur n°4 — 10 de nos 26 blend modes n'existent dans aucun format d'échange

Liste réelle relevée dans `src/blendmodes.ts` : `normal, multiply, screen,
overlay, darken, lighten, color-dodge, color-burn, hard-light, soft-light,
difference, exclusion, hue, saturation, color, luminosity` — **les 16 du jeu
standard W3C, tous présents** — plus `add, subtract, divide, linear-burn,
linear-light, vivid-light, pin-light, hard-mix, darker-color, lighter-color`.

Ces **16 se transposent tels quels** : CSS/SVG `mix-blend-mode` et PDF `/BM`
partagent exactement ce jeu. Les **10 autres n'ont d'équivalent ni en SVG ni en
PDF** — c'est le même chiffre pour les deux formats, ce qui simplifie la règle.

Périmètre 7.6/7.7 : les 16 passent, les 10 autres sont **aplatis en Normal avec
un avertissement nommant les calques concernés** (jamais un aplatissement
silencieux). Le PNG, lui, est fidèle à 100 % — c'est justement l'argument qui met
le raster en tranche 1 et le vectoriel plus loin.

### Mur n°5 — un calque-image est un sous-système, pas une tranche

Le brief demande de nommer où vivent les pixels dans un moteur vectoriel. Réponse
franche : **nulle part.** `StrokeRec` (`types.ts:6-77`) est points + brosse +
couleur ; un `ChunkField` par calque ne connaît que des chunks vectoriels.

Accueillir un vrai calque-image touche **au moins six sous-systèmes** :
`Layers.compose` (qui rend un `sc.root` de champ de chunks), le schéma de
persistance (un type d'enregistrement + du binaire d'image), la cuisson de
**tuiles** (sans quoi l'image disparaît en champ lointain), les **vignettes**, l'**export**,
et la **transformation de sélection**. C'est 3 à 4 tranches, pas une.

> **Périmètre retenu pour 7.9 : un calque de RÉFÉRENCE** — une image affichée
> *pour décalquer*, hors composite, hors tuiles, hors export. Elle délivre la
> valeur réelle (dessiner par-dessus une photo) pour une fraction du coût, et
> elle ne ment sur rien puisqu'elle ne prétend pas faire partie du document. Le
> calque-image complet est nommé ici comme chantier. Le pont raster→vectoriel
> d'EP 2.0 (VTracer, audit §3.F) resterait la sortie élégante.

### Mur n°6 — l'origine flottante ne traverse pas les documents

`SavedStroke.ox/oy` sont **relatifs à l'origine flottante** du moment
(`persist.ts:37-38`, `types.ts:39-41`), et `main.ts:4563-4579` la déplace
spontanément en cours de session. À l'intérieur d'un document, tout est cohérent
parce que **tout est décalé du même offset au même instant**.

Un fichier `.encre` importé ailleurs n'a **aucune raison** de partager cette
origine. Périmètre 7.2/7.3 : la convention d'origine est **inscrite dans le
manifeste** et l'import **re-normalise** — et c'est exactement pourquoi
l'import v1 *remplace* le document plutôt que de fusionner (fusionner
imposerait, en plus, de remapper ids, `layerId` et `order` : leçons 36 et 38
réunies dans une seule opération).

### Mur n°7 — l'écriture n'est pas vérifiée (dette rapatriée, pas créée)

`persist.ts:228-248` écrit directement dans le store ; le comparatif (§1.10,
ligne 302) note l'absence d'**écriture vérifiée multi-étapes** et rappelle que
« la leçon n°36 a déjà coûté un trait à Reda ». Cette vague **augmente**
l'exposition (7.4 restructure la base). Traitement retenu : pas de mécanisme
neuf et lourd, mais **une copie `.encre` automatique avant toute opération
structurelle** (migration, import-remplacement, suppression de document) — c'est
gratuit dès 7.2, et c'est l'argument d'ordre du §3.

### Mur n°8 — `Compress ZIndexes` appartient à la vague 6, et 7.4 en dépend

Le comparatif (§1.10, ligne 303) chiffre la dette : plancher **~1,2 M d'unités
d'`order`**, sonde instrumentée (`plancherOrdre`, `main.ts:4004-4005`), routine
non écrite. Un document qui voyage (7.2/7.3) et se duplique (7.4) multiplie les
occasions d'épuiser le créneau. **Rien à faire en vague 7 sinon le noter** : si
la vague 6 ne livre pas la recompaction, 7.4 doit au minimum *afficher* le
plancher restant plutôt que de le laisser filer en silence.

## 6. Règle UX de Reda, appliquée à cette vague

« Tout doit s'ouvrir, se fermer et se naviguer simplement ; jamais d'état sans
indicateur ni sortie. » Une vague d'exports en crée trois occasions, toutes
piégeuses parce qu'un export **fige forcément la frame** le temps du drain et
de la capture :

1. **Un export en cours est un ÉTAT.** Il lui faut un indicateur (progression
   réelle, pas une roue décorative), une **sortie** (annuler, et l'annulation
   restaure la caméra), et l'interdiction d'être déclenché pendant un tracé.
2. **Les refus s'ANNONCENT** — le mur n°2 (« cette image ferait 21 000 px de
   large, au-delà du budget ; voici les tailles possibles »), le mur n°4
   (« 2 calques utilisent un mode que le PDF ne connaît pas : ils seront
   aplatis en Normal ») et le mur n°3 (« la gomme n'est pas représentable en
   SVG »). Jamais un aplatissement muet.
3. **Les chiffres affichés disent leurs hypothèses** : une taille estimée dit à
   quelle résolution et sur quel cadre, un DPI dit sur quelle largeur physique.
4. **La caméra revient exactement où elle était.** Le pilotage de caméra de 7.1
   doit sauver et restaurer les **six** champs (`x, y, zoom` *et* `tx, ty, tzoom`
   — `camera.ts:37-42`), pas seulement la position rendue : ne restaurer que
   `x/y/zoom` ferait repartir le lissage vers l'ancienne cible et la vue
   « glisserait » toute seule après l'export.

## 7. Discipline de tranche (inchangée)

`docs/protocole-modif.md` s'applique intégralement : auto-checklist des 6
classes, **`hot-path-guard` BLOQUANT** avant commit (relancé pour obtenir son
verdict — il finit muet sinon), banc réel, un commit par tranche en français.

Deux points propres à cette vague :

- **Le neutre est presque total.** La vague 7 est additive : elle ne touche ni
  au trait, ni à la caméra en usage normal, ni au moteur. Le A/B au stash doit
  donc être **bit-identique** partout, avec une exception nommée et une seule :
  7.4, qui touche la persistance. C'est une vague facile à prouver neutre, donc
  aucune excuse pour ne pas le faire.
- **Le chemin pointeur→pixel n'est pas concerné**, par construction : tout est
  déclenché par un geste d'UI, jamais par un pointeur sur le canvas. Le seul
  risque de contamination est qu'un export ajoute du travail à la boucle rAF
  permanente (un test « suis-je en train d'exporter ? » par frame). À surveiller
  à la garde : l'exporteur doit être **entièrement hors du ticker** quand il ne
  tourne pas.

Chaque tranche committée ajoute sa section à `docs/tests-vague7.md`, et tout
arbitrage pris en autonomie ajoute sa ligne à la liste d'arbitrages de ce
fichier.

## 8. Les trois risques de la vague

1. **7.4 peut faire perdre du travail à Reda.** C'est le risque majeur et il est
   historique, pas théorique : la leçon n°36 a déjà coûté un trait réel en
   touchant exactement cette zone. Mitigations retenues : base **par document**
   (aucune réécriture des données existantes, décision D), copie `.encre`
   automatique avant migration, et l'ordre 7.2 → 7.3 → 7.4 qui garantit que la
   copie a été **relue** avant qu'on en dépende.
2. **Le mur n°1 produit un bug invisible au développement.** Un export non
   drainé est correct chaque fois qu'on exporte ce qu'on vient de regarder — donc
   toujours, en test — et faux dès qu'on exporte une zone froide, donc souvent,
   chez Reda. À traiter par **contre-preuve** (montrer l'export raté avant de
   montrer l'export réussi), pas par une capture qui a l'air bonne.
3. **7.7 (PDF) est le seul vrai chantier, et il peut manger la vague.** Le
   périmètre A est tenable ; le périmètre B est bloqué par le mur n°3 et ne se
   débloque qu'avec Clipper2, dont la décision appartient à la **vague 6**. Si
   7.7 dépasse, la règle du marathon s'applique : **découper ou reporter avec le
   chiffre**, jamais bâcler. Ordre de grandeur pour l'arbitrage : un document de
   100 000 traits produit un PDF d'environ **40 à 60 Mo** une fois compressé —
   ce qui plaide pour un PDF « un cadre / une page », jamais « tout le dessin »
   par défaut.
