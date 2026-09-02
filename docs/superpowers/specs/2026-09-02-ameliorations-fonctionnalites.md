# Améliorations fonctionnelles — inventaire trié par rapport au chantier IA/API/MCP

Date : 2026-09-02. Cap d'ensemble du chantier voisin :
`2026-09-02-ia-api-mcp-cap.md` · design du sous-projet 1 : `2026-09-02-api-interne-design.md`.

## A. Méthode et sources

1. Lecture des deux specs du chantier IA/API/MCP, du comparatif de parité
   (`docs/comparatif-procreate.md`), du registre du gate
   (`docs/gate-manuel-constats.md`), de la clôture de campagne
   (`docs/archives-campagnes/campagne-finalisation/{etat,sortie-testeurs}.md`),
   des en-têtes de `docs/dettes-zoom-phase2.md` et de `docs/plan-vagues.md`.
2. **Le comparatif date du 2026-07-28 et les vagues 5 → 10 ont été livrées
   depuis** : aucune de ses cases « ⬜ » n'est reprise sans une vérification au
   code. Chaque ligne du tableau B porte un `fichier:ligne` lu dans CET arbre
   (`vague10-theme` = dd04a01).
3. `src/main.ts` (24 503 lignes) n'a été lu qu'en grep + fenêtres ciblées ;
   `quickshape.ts` a été lu en entier.
4. Le § 4 du comparatif (hors périmètre V1) n'est pas remis en cause.
5. Aucune écriture dans `src/`, aucun commit.

---

## B. Tableau des améliorations candidates

Colonnes : id · fonctionnalité · état actuel **vérifié au code** · manque précis ·
tas · effort (S ≤ 2 h · M 2-6 h · L 6-16 h · XL > 16 h) · valeur utilisateur (1-3) ·
valeur pour l'IA qui dessinera par l'API (1-3) · risque chemin chaud · dépendances.

### B.1 Géométrie, primitives et QuickShape

| id | Fonctionnalité | État actuel vérifié | Ce qui manque | Tas | Eff. | Util. | IA | Chaud | Dép. |
|---|---|---|---|---|---|---|---|---|---|
| **A1** | Module de primitives partagé | **Trois producteurs de géométrie coexistent déjà** : `linePoints` / `ellipsePoints` / `arcPoints` exportés (`src/quickshape.ts:63`, `:71`, `:159`), `polyPoints` **non exporté** (`src/quickshape.ts:142`), `marqueePoly` qui refait rectangle + ellipse en px écran (`src/main.ts:8054`). La spec API en annonce un **quatrième** (« `bezier` et `rectangle` sont échantillonnés par la façade », `2026-09-02-api-interne-design.md` § dessin.primitive) | Un `src/primitives.ts` feuille, seul producteur, consommé par QuickShape, par la marquee et par `dessin.primitive` | 1 | M | 1 | 3 | non | — |
| **A2** | Rectangle comme primitive de **dessin** | Le rectangle n'existe que côté **sélection** (`marqueePoly`, `src/main.ts:8054`, avec `carre` et `centre`). Côté dessin, QuickShape ne rend un `quad` que si l'utilisateur a tracé 4 coins nets (`src/quickshape.ts:272`) | Générateur `rectPoints(x,y,w,h,r?)` + coins arrondis | 1 | S | 2 | 3 | non | A1 |
| **A3** | Bézier échantillonné | Aucun échantillonneur générique. Seul `police.ts` aplatit des quadratiques de glyphe, en interne, sous une tolérance en px de dessin (`src/texte.ts:785` `TOL_DESSIN`, `:805`) | `bezierPoints` quadratique + cubique, tolérance en px de dessin comme le texte | 1 | M | 1 | 3 | non | A1 |
| **A4** | Polygone régulier à N côtés + étoile | La classification s'arrête à 3-4 sommets fermés (`src/quickshape.ts:272`) ; au-delà elle retombe en polyligne ouverte ≤ 8 sommets (`:372`) ou rend `null` | `polygonePoints(cx,cy,r,n,rot)` + `etoilePoints` ; côté QuickShape, régulariser un fermé à 5-8 sommets | 1 | M | 2 | 3 | non | A1 |
| **A5** | Générateurs en unités **monde / repère** | `marqueePoly` travaille en px écran ; `quickshape.ts` reçoit `livePoints` en px écran. La spec API exige des coordonnées locales à un repère (`api-interne-design` § 3.3) | Les générateurs de A1 doivent être sans unité (un plan cartésien), la conversion restant chez l'appelant | 1 | S | 1 | 3 | non | A1 |
| **A6** | Contrainte **carré / cercle** au QuickShape | ⇧ pendant l'édition d'une forme cristallisée **fait tourner**, il ne contraint pas (`src/main.ts:16765` pour poly/arc, `:16791` pour l'ellipse). Le motif inverse existe pour la marquee (`marqueePoly(..., carre, centre)`) | Un modificateur qui force `rx = ry` (ellipse) et l'isotropie du quad ; choisir ⌥ ou ⇧+⌥ pour ne pas voler la rotation | 2 | S | 3 | 1 | non | A1 |
| **A7** | **Crans 15°** sur la ligne QuickShape | La branche `line` de l'édition ne lit **aucun** modificateur (`src/main.ts:16744`) : une ligne cristallisée ne peut pas être mise à l'horizontale. L'aimant de rotation existe déjà avec son hystérésis (`CRAN_15` `src/main.ts:2720`, entrée 1,5° / sortie 3° `:2721-2722`) | Réutiliser `CRAN_15` et son hystérésis sur l'angle de la ligne et sur `st.rot` des autres formes | 2 | S | 3 | 1 | non | — |
| **A8** | Mode **ligne / règle persistant** | QuickShape ne se déclenche qu'en **fin** de geste, par maintien (`src/main.ts:19369`), après `QS_MAINTIEN_MS = 1000` (`:15783`). ⇧ au **posé** ne fait rien : aucun `shiftKey` dans le `pointerdown` de dessin (grep exhaustif sur `src/main.ts`) | Un mode « ligne droite » armé au clavier ou au bouton, où le trait est une ligne dès le posé | 2 | M | 3 | 1 | **oui** (léger : une lecture de booléen par point) | A1 |
| **A9** | **Edit Shape** à nœuds | Nommément reportée **dans le code** : « L'étirement non uniforme viendra avec le mode Edit Shape, qui est la part reportée de cette tranche » (`src/main.ts:16759`). Aujourd'hui une forme s'édite par similitude autour de son centroïde (`:16762-16790`) | Poignées par sommet, sortie explicite, undo | 2 | L | 3 | 1 | non | A1, A6 |
| **A10** | QuickShape accroché aux guides et à la symétrie | Guides livrés (`src/guides.ts:72` `GuideMode`, `:81` `SymetrieKind`), Ruler Snap livré et **éteint par défaut** (`src/main.ts:2665-2666`) — mais QuickShape **s'exclut explicitement** de l'accrochage (`src/main.ts:17150`, condition `!quickShaped`) | Décider si une forme cristallisée s'accroche ; c'est un arbitrage de ressenti, pas un correctif | 2 | M | 2 | 1 | non | A7 |
| **A11** | Indicateur utilisateur de cristallisation | La seule lecture est une **sonde de debug** : `__encre.quickShapeVu()` (`src/main.ts:24314`) et la ligne `quickshape … VERROUILLÉ` de l'overlay `d` (`src/debug.ts:277`). Rien côté utilisateur | Un signe discret au moment où la forme mord + la touche qui la refuse. Règle UX de Reda : jamais d'état sans indicateur | 2 | S | 2 | 1 | non | — |
| **A12** | Seuils QuickShape réglables | `QS_MAINTIEN_MS = 1000` a une source (décision de Reda, 2026-08-19) ; `QS_IMMOBILE_PX = 3` est **explicitement non sourcé** dans son propre commentaire (`src/main.ts:15783-15784`) | Deux curseurs dans les préférences, et un « désactiver QuickShape » | 2 | S | 2 | 1 | non | — |
| **A13** | Reconnaissance QuickShape appelable par l'API | `quickShape(points)` est pur et sans effet de bord (`src/quickshape.ts:193`), mais n'est appelé que depuis le ticker | Une commande `dessin.reconnaitre` qui rend la forme détectée sans la poser — l'IA peut alors nettoyer un tracé | 3 | S | 1 | 3 | non | A1 |

### B.2 Texte

| id | Fonctionnalité | État actuel vérifié | Ce qui manque | Tas | Eff. | Util. | IA | Chaud | Dép. |
|---|---|---|---|---|---|---|---|---|---|
| **A14** | Glyphes **pleins** | Le texte est posé en **contours** redessinés à la brosse (`src/texte.ts:27` : « les glyphes PLEINS sont la 8.8 ») ; tranche 8.8 reportée avec son chiffre, 14-22 h (`docs/vague8-tranches.md:124`) | Triangulateur de polygone à trous + un **genre de géométrie nouveau** dans l'enregistrement et ses 10-12 sites | 2 | XL | 3 | 2 | non | — |
| **A15** | Annonce du refus **avant** la pose | Constat n°13 de Reda ; le registre le tranche déjà : « le défaut réel est que **rien ne le prévient avant** » (`docs/gate-manuel-constats.md:52-56`). Le bandeau ne le dit qu'après | Une phrase dans le panneau texte : « posé en contour, pas en plein » | 2 | S | 3 | 1 | non | — |
| **A16** | Texte le long d'un chemin | Aucun code : la mise en page est en lignes horizontales (`src/texte.ts:1192`, hauteur de ligne) | Repère curviligne sur une polyligne + réorientation par glyphe | 3 | L | 1 | 2 | non | A3 |

### B.3 Calques

| id | Fonctionnalité | État actuel vérifié | Ce qui manque | Tas | Eff. | Util. | IA | Chaud | Dép. |
|---|---|---|---|---|---|---|---|---|---|
| **A17** | Layer Mask peignable | `clip` (masque d'écrêtage, `src/layers.ts:69`) et `fxMasque` (masque **des effets**, `:144`) existent ; **aucun** masque de calque en niveaux de gris | Sous-système « encre de masque » + son rendu, son undo, sa persistance | 3 | L | 2 | 1 | non | — |
| **A18** | Select Layer Contents | Écarté nommément en vague 6 : « à verser en fin de bloc B si le temps le permet » (`docs/vague6-tranches.md:143-146`) | Sélectionner tous les traits d'un calque en un geste | 2 | M | 2 | 2 | non | — |

### B.4 Sélection, gomme, remplissage

| id | Fonctionnalité | État actuel vérifié | Ce qui manque | Tas | Eff. | Util. | IA | Chaud | Dép. |
|---|---|---|---|---|---|---|---|---|---|
| **A19** | Sélections **nommées**, sauvegardées, rechargeables | Écarté nommément en vague 6 (`docs/vague6-tranches.md:143`) ; aucun code (grep `selectionSauvee` / `chargerSelection` vide) | Stocker les polygones de masque, les nommer, les recharger. **C'est la brique qui laisse l'IA désigner « la zone du toit »** | 2 | M | 2 | 3 | non | — |
| **A20** | Gomme par **niveau de zoom** [EP] | **Absente** : aucune occurrence dans `src/` (grep `Saturne` / `bactérie` / `filtre d'échelle` vide). La portée existe **par calque** (`eraseScope`, `src/main.ts:7188`, `porteeGomme` `:7222`), pas par échelle | La seule fonction d'EP conçue *pour* le canvas infini : gommer en vue globale détruit du micro-détail invisible. Arbitrage D du comparatif § 3, toujours ouvert | 2 | M | 3 | 1 | **oui** (un filtre de plus au balayage de la gomme) | — |
| **A21** | Remplissage de **région** (pot de peinture) | **Absent** : grep `floodFill` / `ColorDrop` / `remplirRegion` vide ; `fillLayer` remplit un **calque entier** | Détection de contour fermé + invalidation quand un trait bouge. **Bloqué par un arbitrage de Reda encore ouvert** (Q7 du pupitre, `sortie-testeurs.md` § 4) | 3 | XL | 3 | 3 | non | arbitrage Q7 |

### B.5 Repères et navigation

| id | Fonctionnalité | État actuel vérifié | Ce qui manque | Tas | Eff. | Util. | IA | Chaud | Dép. |
|---|---|---|---|---|---|---|---|---|---|
| **A22** | PDF **multi-pages** (1 repère = 1 page) | Le PDF écrit **une** page (`src/pdf.ts:367` : « 1 catalogue, 2 pages, 3 page ») ; reporté avec sa raison (`docs/vague7-tranches.md:92`) | L'arbre de pages est déjà là ; il manque la boucle sur les repères d'un dossier | 2 | M | 2 | 1 | non | A24 |
| **A23** | Présentations (repères d'un dossier = diapos) | Aucun code (grep `diaporama` / `slide` vide) ; reporté (`docs/vague7-tranches.md:93`) | Cadre 16:9, ordre, timer, annotation en direct | 3 | L | 1 | 1 | non | A22 |
| **A24** | Dossiers de repères : **règle de peuplement** | Constat n°26 diagnostiqué (`docs/gate-manuel-constats.md:2074`, `:2102`) ; question laissée à Reda (Q1 du pupitre, `sortie-testeurs.md` § 4) | Trancher : un repère créé va-t-il dans le dossier ouvert, ou à la racine ? Puis coder l'un des deux | 2 | S | 3 | 2 | non | arbitrage Q1 |

### B.6 Couleurs

| id | Fonctionnalité | État actuel vérifié | Ce qui manque | Tas | Eff. | Util. | IA | Chaud | Dép. |
|---|---|---|---|---|---|---|---|---|---|
| **A25** | Nom de couleur exposé à l'API | `nomApproximatif(hex)` **existe déjà** (`src/palette.ts:540`) et n'est consommé que par l'annonce d'accessibilité | L'exposer dans `document.traits` et accepter un nom en entrée de `dessin.trait` : l'IA raisonne en mots, pas en hexadécimal | 1 | S | 1 | 3 | non | — |
| **A26** | Display P3 | sRGB implicite ; écarté en vague 10 avec sa raison (« c'est une vague **couleur**, pas une vague polish », `docs/vague10-tranches.md:683-685`) | Chaîne colorimétrique de bout en bout | 3 | L | 1 | 1 | **oui** | — |

### B.7 Exports, persistance, images

| id | Fonctionnalité | État actuel vérifié | Ce qui manque | Tas | Eff. | Util. | IA | Chaud | Dép. |
|---|---|---|---|---|---|---|---|---|---|
| **A27** | Écriture **vérifiée** multi-étapes | L'autosave écrit **directement** dans le store (`src/persist.ts:909`, transaction `readwrite`). Mur n°7 de la vague 7 **non soldé** ; mitigation retenue = copie `.encre` avant opération structurelle (`docs/vague7-tranches.md:596-604`) | N'écraser une sauvegarde valide qu'après succès de la nouvelle. La leçon n°36 a déjà coûté un trait à Reda | 2 | M | 3 | 2 | non | — |
| **A28** | Image comme **vrai calque** | `src/reference.ts` livre une image **hors composite, hors tuiles, hors export**, et le dit (`src/reference.ts:13-28`) ; mur n°5 de la vague 7 | Six sous-systèmes à toucher (composition, persistance, cuisson, vignettes, export, transform) | 3 | XL | 2 | 2 | non | — |
| **A29** | Vectorisation d'image | Aucun code (grep `vectoris` / `VTracer` vide dans `src/`) ; reporté (`docs/vague7-tranches.md:93`) | Le pont raster → vectoriel. **La porte par laquelle une image de référence devient des traits que l'IA peut retoucher** | 3 | XL | 2 | 3 | non | A28 |

### B.8 Brosses et divers

| id | Fonctionnalité | État actuel vérifié | Ce qui manque | Tas | Eff. | Util. | IA | Chaud | Dép. |
|---|---|---|---|---|---|---|---|---|---|
| **A30** | Créer une brosse **nommée** | 16 brosses **fixes** (`src/types.ts:17-32`) + 4 emplacements de mémoire par brosse (`src/tools.ts:393` `PRESETS_N = 4`) ; les **sets ont été écartés et argumentés** en 4.9 (`docs/vague4-tranches.md:36`). Constat n°14 de Reda toujours au registre (`docs/gate-manuel-constats.md:47`) | Nommer, dupliquer, supprimer une brosse. Le modèle par brosse est déjà entièrement sérialisé — il ne manque que l'identité | 2 | L | 3 | 2 | non | — |
| **A31** | Import / export de brosse | Aucun format de fichier de brosse | Un `.encre-brosse` maison, glisser-déposer | 3 | M | 2 | 1 | non | A30 |
| **A32** | i18n | UI en français en dur ; écarté en vague 10 avec son chiffre (~400 chaînes, `docs/vague10-tranches.md:681-682`) | Infrastructure + une seconde langue | 3 | L | 1 | 1 | non | — |

---

## C. Les trois tas

### Tas 1 — « géométrie partagée » (5 items + 1)

Ce qui doit être **un seul générateur**, appelé aussi bien par la main que par
`dessin.primitive`. Justification transverse : **la leçon n°66 du projet** — deux
producteurs de la même chose divergent au premier correctif appliqué à un seul.
Le dépôt en compte déjà **trois** pour les mêmes formes, et la spec API en
prévoit un quatrième.

1. **A1 — module `src/primitives.ts`.** Sans lui, la tranche T2 de l'API écrit un
   quatrième producteur d'ellipse et le projet en a déjà trois.
2. **A5 — générateurs sans unité.** Un générateur qui parle en px écran ne peut
   pas servir un repère profond, qui est tout l'intérêt du référentiel local.
3. **A2 — rectangle.** La forme la plus demandée par Reda (« créer des carrés »),
   et la seule que le classifieur n'atteint que par accident.
4. **A4 — polygone régulier et étoile.** Même coût que le rectangle une fois A1
   posé, et ce sont les formes qu'une IA nomme spontanément.
5. **A3 — bézier.** La seule primitive que ni la main ni la marquee ne savent
   produire ; indispensable dès que l'IA décrit une courbe.
6. **A25 — nom de couleur.** Hors géométrie, mais même motif : la fonction existe
   (`palette.ts:540`) et un second nommage divergerait.

### Tas 2 — « UX des outils » (14 items)

Petites tranches indépendantes, à faire **avant** l'agent intégré : elles
n'attendent rien du réseau et elles rendent l'app meilleure même si le chantier
IA s'arrête.

1. **A7 — crans 15° sur la ligne.** Le plus rentable du lot : l'aimant et son
   hystérésis existent déjà, la branche `line` n'a qu'à les lire.
2. **A6 — contrainte carré / cercle.** La demande explicite de Reda, et le motif
   est déjà écrit pour la marquee.
3. **A15 — annonce du refus texte.** Un constat de gate qui se solde en une
   phrase d'interface.
4. **A11 — indicateur de cristallisation.** Règle UX de Reda : QuickShape est
   aujourd'hui un état sans indicateur ni sortie visible.
5. **A24 — règle de peuplement des dossiers de repères.** Arbitrage Q1 déjà posé
   à Reda ; le code suit en une tranche.
6. **A12 — seuils QuickShape réglables.** Une constante non sourcée est un défaut
   qui attend (leçon n°99, écrite dans ce fichier même).
7. **A20 — gomme par niveau de zoom.** La seule fonction d'Endless Paper conçue
   pour le canvas infini, absente de toutes nos vagues.
8. **A27 — écriture vérifiée.** Le seul item du tas dont l'absence peut faire
   perdre du travail.
9. **A18 — Select Layer Contents.** Écarté faute de temps, pas de raison.
10. **A19 — sélections nommées.** Utile seul, indispensable au tas 3.
11. **A8 — mode ligne persistant.** Vraie parité EP, mais touche le chemin chaud :
    à écrire en court-circuit (leçon n°76).
12. **A10 — QuickShape et les guides.** Arbitrage de ressenti, à préparer, à
    laisser trancher.
13. **A30 — brosse nommée.** Constat n°14 toujours ouvert, gros effort.
14. **A9 — Edit Shape.** Le plus cher du tas ; sa valeur dépend de A6, qui règle
    peut-être déjà le besoin.
15. **A22 — PDF multi-pages.** Dépend de A24.
16. **A14 — glyphes pleins.** Chiffrée à 14-22 h par son propre plan : elle sort
    du régime « une tranche = un commit » et doit se re-découper avant d'entrer.

### Tas 3 — « relève de l'IA » (9 items)

N'a de sens qu'avec le sous-projet 2 (agent intégré), ou reste bloqué par un
arbitrage de Reda.

1. **A13 — reconnaissance QuickShape par l'API.** L'IA nettoie un tracé au lieu
   d'en produire un parfait : c'est le seul item qui rend la main et la machine
   symétriques.
2. **A21 — remplissage de région.** La demande la plus naturelle qu'une IA
   formule (« colorie l'intérieur ») et la seule que rien ne sait faire.
   **Bloquée par l'arbitrage Q7**, déjà posé à Reda.
3. **A29 — vectorisation d'image.** La porte qui transforme une image jointe en
   traits modifiables ; le cap la garde explicitement fermée pour l'instant.
4. **A28 — image comme vrai calque.** Prérequis de A29.
5. **A16 — texte le long d'un chemin.** Typographie que l'IA sait décrire.
6. **A17 — Layer Mask peignable.** Couvert à ~90 % par Clipping + Alpha Lock.
7. **A31 — import / export de brosse.** Sens plein le jour où l'IA propose un
   réglage.
8. **A26 — Display P3.** Une vague couleur, pas une tranche.
9. **A32 — i18n.** Sans rapport avec le dessin, à faire au moment de la sortie
   publique.

---

## D. Constats du gate encore ouverts qui touchent ces fonctionnalités

| N° | Titre | Où il en est |
|---|---|---|
| **13** | « Le texte se déforme après validation — il se vectorise de manière très sale » | **Pas un bug** : le texte est posé en contours (8.7), les glyphes pleins sont la 8.8 reportée. Le défaut réel est que **rien ne le prévient avant** (`gate-manuel-constats.md:52-56`) → A15, puis A14 |
| **14** | « Impossible de créer une brosse » | **Ouvert.** 16 brosses fixes + 4 emplacements par brosse livrés depuis ; les sets ont été écartés et argumentés en 4.9. Créer une brosse **nommée** n'existe toujours pas → A30 |
| **26** | Un dossier de repères neuf paraît impossible à peupler | **Diagnostic établi** (`gate-manuel-constats.md:2102`), correctif suspendu à l'arbitrage **Q1** du pupitre → A24 |
| **31** | Le modal de sélection est mal présenté | **Codé** au bloc 3 de la campagne (deux barres), **en attente du ressenti de Reda** (`sortie-testeurs.md` § 3 c). Aucun item de ce document ne doit rouvrir ces barres avant son verdict |
| **33** | Trait sous Alpha Lock à opacité < 1 invisible pendant le tracé | Corrigé le 2026-09-02 ; **la voie de fond reste une tranche à part** (rendre le ruban vif dans le compositeur du calque). Contrainte à connaître avant de toucher au ruban vif — donc avant A8 |
| **Q7** | « Veux-tu pouvoir remplir la zone délimitée par tes traits ? » | **Arbitrage ouvert**, posé au pupitre. Bloque A21, et son « non » raye aussi Live Paint, Shape Builder et ColorDrop |
| **T2 / T6 / Q1-Q6** | Arbitrages de gestes et de repères | Ouverts, listés dans `sortie-testeurs.md` § 4. Seul Q1 touche ce document (A24) |
| **O09 / Q06 / Q17** | Trois cas du corpus laissés KO à dessein | Parqués et motivés (`gate-manuel-constats.md:2331`). Aucun n'est touché ici |

Côté `docs/dettes-zoom-phase2.md`, les sections encore ouvertes (A — bug
préexistant du rite de rebasage, B — dettes T4, B' — dettes de la levée, C —
dettes de mesure) sont **toutes des dettes de moteur**, aucune n'est une
fonctionnalité. Une seule les touche de loin : A20, si la gomme gagne un filtre
d'échelle, devra lire le zoom du nœud et non le zoom de caméra (motif de B42).

---

## E. Ce que j'écarte, et pourquoi

- **Tout le § 4 du comparatif** (Smudge, Wet Mix, Animation, PSD, widgets, CMYK,
  FacePaint) : hors périmètre V1, assumé, non rediscuté.
- **Rotation de canevas, Arrange, Join, Ciseaux, booléens, Feather, Automatic,
  Simplify, magnétisme, Ruler Snap, Compress ZIndexes, gomme multi-calques** :
  le comparatif les liste ⬜, **ils sont livrés** (vague 6, 24 tranches). Les
  reproposer serait recoder du code existant.
- **Roue chromatique, Harmony, History, Primary/Secondary, thèmes de canvas,
  exports PNG/JPEG/SVG/PDF, format `.encre`, galerie multi-document, repères et
  liens `#hash`, guides, symétrie, perspective, adjustments, time-lapse,
  QuickMenu, plein écran, préférences** : idem, livrés en vagues 5, 7, 8, 9, 10.
- **Budget GPU réglable** : exposer un budget adaptatif, c'est offrir de casser
  la sensation. Seulement si Reda le demande nommément.
- **Réécriture de `main.ts`** : le cap impose des déplacements bit-identiques,
  jamais une refonte ; aucun item ne l'exige.

---

## F. Découpage proposé pour les tas 1 et 2 — une tranche = un commit

Ordre : le tas 1 d'abord et en entier, **avant** la tranche T2 de l'API, sinon
`dessin.primitive` naît avec son propre générateur et la divergence est acquise.

| # | Tranche | Contenu | Banc à écrire |
|---|---|---|---|
| **P1** | Extraction pure de `src/primitives.ts` | Déplacer `linePoints`, `ellipsePoints`, `arcPoints`, `polyPoints` (exporté) hors de `quickshape.ts`, sans changer une opération flottante | `banc:primitives` — empreinte du semis et d'un tracé témoin **bit-identiques** avant / après ; contre-preuve au stash |
| **P2** | `rectPoints` + `polygonePoints` + `etoilePoints` | Les trois générateurs neufs, sans unité, avec leur densité d'échantillonnage alignée sur `linePoints` (16 par segment) | `banc:primitives` cas 2 — aire et périmètre attendus à 1e-9 ; un carré de côté 100 rend 4 segments et 65 points |
| **P3** | `bezierPoints` quadratique et cubique | Aplatissement à tolérance en px de dessin, doctrine `TOL_DESSIN` du texte | `banc:primitives` cas 3 — flèche maximale mesurée ≤ tolérance sur 200 courbes tirées au hasard |
| **P4** | `marqueePoly` consomme les primitives | La marquee de sélection cesse d'avoir sa propre ellipse ; `carre` / `centre` deviennent des paramètres du générateur | `banc:selection-marquee` — les 4 modes rendent **les mêmes ids** qu'avant, sur 3 documents ; contre-preuve au stash |
| **P5** | QuickShape consomme les primitives | `quickShape` ne construit plus ses points, il appelle les générateurs | `banc:quickshape` — les 6 formes détectées rendent une empreinte **inchangée au bit** sur le tracé témoin |
| **P6** | Crans 15° sur la ligne et sur `rot` | `CRAN_15` et son hystérésis lus par la branche `line` (`main.ts:16744`) et par les branches de rotation | `banc:quickshape-crans` — l'angle colle à 2,9° et décolle à 5,1° (échantillon 0,1°), crans vus 0/15/30/45 ; sans modificateur, empreinte identique |
| **P7** | Contrainte carré / cercle | Modificateur d'isotropie pendant l'édition, distinct de la rotation | `banc:quickshape-contrainte` — `rx = ry` au bit sous modificateur ; libre sans ; les deux sorties du geste testées |
| **P8** | Indicateur de cristallisation + refus | Un signe visible quand la forme mord, et la touche qui la refuse (leçon n°64 : un refus muet est indiscernable d'un bug) | `banc:quickshape-indicateur` — l'indicateur apparaît puis disparaît ; la touche de refus rend le tracé de la main, empreinte égale au tracé sans QuickShape |
| **P9** | Seuils QuickShape en préférences | `QS_MAINTIEN_MS` et `QS_IMMOBILE_PX` réglables, plus un « désactiver », persistés défensivement | `banc:prefs-quickshape` — relecture défensive aux 5 cas (absent, hors bornes, mauvais type, valeur d'une version future, stockage indisponible) |
| **P10** | Annonce du refus texte | Une phrase dans le panneau texte, avant la pose | `banc:texte-annonce` — le message est présent avant le premier caractère et absent quand la 8.8 sera là (garde par drapeau) |
| **P11** | Règle de peuplement des dossiers de repères | Une fois Q1 tranché : le repère créé rejoint le dossier ouvert (ou la racine), avec son indicateur | `banc:reperes-dossiers` — création dans 3 contextes, aller-retour disque exact, undo |
| **P12** | Écriture vérifiée de l'autosave | Écrire la nouvelle sauvegarde avant d'invalider l'ancienne, et le prouver sur une interruption | `banc:persist-verifiee` — interruption injectée au milieu de la transaction : le document précédent est **encore lisible**. Contre-preuve : sans le correctif, il ne l'est pas |
| **P13** | Select Layer Contents | Un geste qui sélectionne tous les traits du calque actif, respectant verrou et visibilité | `banc:select-contents` — ids attendus sur 3 documents ; calque verrouillé épargné et **nommé** |
| **P14** | Sélections nommées | Enregistrer / recharger un masque de sélection, persisté, avec sa liste et sa sortie | `banc:selections-nommees` — aller-retour disque exact, rechargement après reload, relecture défensive aux 5 cas |
| **P15** | Gomme par niveau de zoom | Un filtre d'échelle sur la portée de la gomme, **éteint par défaut et en court-circuit** (leçon n°76), avec son indicateur au curseur | `banc:gomme-echelle` — éteint : empreinte **bit-identique** au stash ; allumé : l'encre de l'échelle voisine est épargnée, comptée en pixels ; coût par `pointermove` mesuré |

Régime inchangé pour chacune : `docs/protocole-modif.md`, auto-checklist des
6 classes, garde `hot-path-guard` **bloquante** avant le commit, banc chiffré,
un commit par tranche, jamais de merge sur `main` sans le feu vert de Reda.
