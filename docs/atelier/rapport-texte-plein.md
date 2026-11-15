# Tranche « TEXTE EN LETTRES PLEINES » — rapport d'implémentation (15/11)

> **Mise à jour après l'arbitrage du lead (opacité, épaisseur)** — appliqué EN ENTIER, pas en repli (5) : le
> texte est PLEIN par défaut, et le CONTOUR devient un ATTRIBUT (bascule « Contour » du panneau, éteinte par
> défaut, persistée, schéma 2 ; un état v1 se relit plein). Allumée, la pose et l'aperçu reprennent l'ancien
> chemin au bit, et le curseur « Épaisseur du contour » n'apparaît qu'alors. Côté API : `contour: true` rend
> l'ancien comportement et honore `epaisseur` (unités de cadre) et `opacite` ; en plein, ces deux champs sont
> IGNORÉS avec un avertissement nommé dans `sortie.avertissements` (le refus de l'opacité de la 1re version a
> été retiré). Coût : +~230 lignes, dont ~110 de code rétabli. Les sections ci-dessous sont à jour, la § 14
> résume ce que l'arbitrage a ajouté.

Worktree `.claude/worktrees/texte-plein`, branche `texte-plein`, base 4b4c029. **Rien n'est committé.**
Le diff attend la garde adverse, puis le test de Reda.

## 1. Résumé du diff

À « Terminé », chaque glyphe est découpé en ÎLOTS (un contour extérieur avec ses trous) par un module pur
neuf. Chaque îlot devient un APLAT ordinaire (le genre du pot de peinture), et tout le bloc entre dans
l'historique en un seul `batch`. L'aperçu pendant la saisie remplit les mêmes îlots : ce qui est à l'écran
pendant la frappe est ce qui sera posé. Le vocabulaire visible ne parle plus de « contours ». Les deux
curseurs devenus sans objet (Opacité, Épaisseur du trait) sont retirés du panneau. `dessin.texte` pose plein
lui aussi et refuse une `opacite` < 1 en le disant.

| Fichier | Ce qui change |
|---|---|
| `src/glyphe-plein.ts` (**neuf**, 217 l.) | `classerContours(contours, tolBord)` : arbre d'inclusion → îlots ; compteur `contreSens` ; `sommetsUtiles` |
| `src/texte.ts` | `traitsDuBloc` → `aplatsDuBloc` (origine propre à chaque îlot ; le souligné devient un rectangle) ; cache `glyphePlein` (fonte × tolérance) ; aperçu `dessinerTexte` en remplissage + `cut` des trous, et repli par triangles rognés hors de la garde du tracé ; `TexteHote.poser(aplats, drawZoom, couleur, nd)` ; toasts et note ; lecture de banc (`objets`, `anneaux`, `contreSens`, `overlay.ilots`) ; câblage DOM des deux curseurs retiré ; `poserTexteApi` ne règle plus l'épaisseur ni l'opacité ; en-tête et docs d'état mis à jour |
| `src/main.ts` | `poser` (plein) : `addAplat` + `enrolerTrait` + `tiles.invalidate` + `persist.markDirty` + `persist.preparerGenres` (le chemin du pot de peinture), îlot illisible nommé et sauté ; `poserTraits` (contour) : l'ancien poseur au bit ; refus partagés (`texteRefuse`) et engagement partagé (`texteEngage` : touch, push du batch, `opTexteApi`, usage couleur) |
| `src/api/commandes/dessin.ts`, `src/api/hote.ts`, `src/api/schema.ts` | champs `contour` (booléen) et `epaisseur` (unités de cadre) ; en plein, `opacite` et `epaisseur` ignorées et dites dans `sortie.avertissements` (champ présent seulement s'il y a quelque chose à dire) ; description MCP « LETTRES PLEINES … `contour: true` » |
| `index.html` | curseur Opacité retiré ; bascule « Contour » (Attributs) + rangée « Épaisseur du contour » cachée tant qu'elle est éteinte ; infobulle « Lettres pleines · … » ; title de Terminé |
| `bancs/banc-glyphe-plein.mjs` (**neuf**), `package.json` (`banc:glyphe-plein`) | banc pur de la règle (Node, sans navigateur) |
| `bancs/texte-plein-partie.mjs` (**neuf**), `bancs/banc-texte.mjs` | partie écran « lettres pleines » (A à F) ; le bloc n°18 réécrit pour des aplats ; vocabulaire ; CI-11 et CI-13 |
| `bancs/banc-api.mjs` | B3 compte les ANNEAUX (le nombre d'objets, 3 = 3, ne départageait plus rien, leçon n°85) ; libellés |

`npx tsc --noEmit` : **rc = 0**. `vite build` : vert.

## 2. L'aplat est-il le bon porteur ? Oui, à une réserve près (TRANCHÉE par le lead : voir § 14)

Tous les consommateurs tiennent, vérifié à l'écran (§ 6). La réserve, que j'ai signalée au lead par message
avant de coder la suite : **un aplat « uni » est OPAQUE par construction** (`addAplat` écrit `alpha: 1`,
spec du pot de peinture § 1.8 : l'opacité se règle au calque). L'opacité propre au texte (5-100 %) ne peut
donc pas être portée. Le défaut que j'ai appliqué, sans réponse du lead à ce stade :
- **Panneau** : les curseurs « Opacité » et « Épaisseur du trait » sont retirés. Sinon ce seraient deux boutons
  morts, ce que la règle de propreté interdit. C'est aussi la parité Procreate : texte plein, opacité au calque.
- **État persisté** : les champs `opacite` et `epaisseur` restent, relus sans avertissement mais plus lus par la
  pose. Un ancien document réglé à 50 % pose désormais à 100 %, et rien ne le dit (dette D4).
- **API** : `dessin.texte` avec `opacite` < 1 est REFUSÉ (`entree-invalide`, message qui renvoie à
  `calques.modifier`). L'opacité d'un `style` de preset est ignorée. Aucun appelant de `serveur/` ni des bancs
  n'envoyait d'opacité au texte (grep).
- Alternative écartée : poser un « dégradé » à deux arrêts identiques pour passer par le flux translucide. C'est
  un chemin cher et détourné.

## 3. La règle de remplissage, nommée et prouvée

**PAIR-IMPAIR SUR L'ARBRE D'INCLUSION, RÉUNION DES CONTOURS FRÈRES** (`src/glyphe-plein.ts`, en-tête) :
1. A est DANS B si chaque sommet de A est dans B, ou sur son bord à `tolBord` près (2 × la tolérance
   d'aplatissement, en unités de fonte), et qu'au moins un l'est franchement. Le parent est le plus petit
   contenant (en aire).
2. Profondeur paire = extérieur d'un îlot ; profondeur impaire = trou de son parent.
3. Deux contours dont aucun ne contient l'autre sont frères : leurs îlots sont posés l'un sur l'autre, ce qui
   donne leur RÉUNION.

Sur tout glyphe bien formé, cette règle donne le même remplissage que la règle « non nul » de TrueType, et cela
quelle que soit la convention d'orientation de la fonte. Le recouvrement de contours de même sens (polices
variables, composites) reste plein, là où le pair-impair brut le percerait.

**L'orientation est LUE mais pas décisive : c'est un écart à ta consigne « orientation ET inclusion », et je le
signale.** Sur une fonte bien formée, l'orientation ne dit rien que l'inclusion ne dise déjà. Sur une fonte
FAUSSE (contreforme tournée comme son extérieur), le « non nul » strict REMPLIRAIT le trou ; l'inclusion le
perce, et `contreSens` compte le défaut (exposé dans `texte().composition.contreSens`). Limite nommée : une
contreforme qui ne recouvre qu'EN PARTIE un contour de sens opposé est ajoutée et non soustraite. La
soustraire demanderait une opération booléenne de polygones ; aucune fonte embarquée n'est dans ce cas.

Preuve (`npm run banc:glyphe-plein`, Node, sur les vrais glyphes de DejaVu Sans) : l'oracle INDÉPENDANT est
le nombre d'enroulement « non nul » calculé sur les contours orientés, en 4 096 points de grille par glyphe.
- « o » 1 îlot/1 trou, « B » 1/2, « 8 » 1/2, « é » 2 îlots [1,0], « @ » 1/1, « i » [0,0], « : » [0,0],
  « ï » 3 îlots, « % » [1,0,1], « ® » [1,1] : **0 écart** chacun.
- « o » aux contours retournés (convention PostScript) : même classement, 0 écart.
- « o » FAUX (contreforme dans le même sens) : le trou reste PERCÉ, `contreSens = 1`. Le non nul strict aurait
  rempli le trou (enroulement 2 au centre).
- Contours qui se RECOUVRENT (deux carrés de même sens ; un carré troué dont le trou est à moitié recouvert par
  un troisième) : 4 îlots, 0 écart avec le non nul, le chevauchement reste encré.
- Contreforme qui touche sa lettre en un sommet : reste un trou.
- Contre-preuves : « trous ignorés » sur le B → **1 489 écarts, TOMBE** ; « pair-impair brut » sur les
  recouvrements → **821 écarts, TOMBE**.
- Résultat : **14 OK · 0 KO · 2 contre-preuves tombées**. Sur la base, le module n'existe pas : le banc est
  rouge par construction.

## 4. Auto-checklist des 6 classes (protocole § 2)

1. **Unités (n°50)** — Les contours sont en unités de fonte, y vers le HAUT. `s = taille/upem` vaut des px de
   dessin par unité de fonte. Les tolérances `tol = TOL_DESSIN/s` et `tolBord = 2·tol` sont en unités de fonte,
   la même unité que les contours comparés dans `classerContours`. Les anneaux sont en px de dessin relatifs au
   1er sommet de l'extérieur ; le signe de y est retourné une seule fois dans `aplatsDuBloc`. `ox/oy` sont dans
   le monde du nœud `nd` (`bx + x0/zoomBase`, px de dessin ÷ zoom de pose) et `drawZoom = zoomBase` (zoom local
   du nœud) : c'est le contrat d'`addAplat`, qui en dérive `wx0 = originX + minX/drawZoom`. L'aperçu passe par
   `px/py`, inchangés (nœud de la boîte → écran). Le rectangle du souligné est en px de dessin, centré sur
   `l.y + yU` comme l'ancien segment. Détenteur du rite d'origine (n°241) : aucun état neuf en coordonnées de
   nœud — le cache des glyphes est en unités de fonte, indépendant du monde.
2. **État transitoire (n°49)** — Aucun drapeau neuf sur un objet. L'état neuf est un MÉMO : `pleins` /
   `pleinsPolice` / `pleinsTol`, dont la clé est l'IDENTITÉ de la fonte et la tolérance. Un seul écrivain,
   `glyphePlein`, qui vide le cache au premier glyphe d'une autre fonte ou d'un autre corps. Une fonte importée
   qui remplace une clé existante est un objet neuf, donc le cache est vidé. Le contenu (contours en unités de
   fonte, îlots, triangles) ne dépend pas du document : il survit à `oublierTexte` sans mentir. Il est borné par
   les glyphes distincts tapés. Les drapeaux de l'aplat posé (`dragging`, `queued`, `previewSplit`, `loupe`) sont
   à faux à la naissance (`addAplat`) et pris en charge par le moteur comme ceux du pot de peinture. Sorties de
   la composition : inchangées (`fermerComposition` reste la seule sortie commune).
3. **TDZ (n°11)** — Rien n'est ajouté à `clearSelection` ni à un callback appelé PENDANT `tools.install`. Le
   callback `poser` de `installTexte` ne s'exécute qu'à la pose. Il lit `addAplat` (déclaration de fonction,
   hissée), `raisonAnneauxInvalides` (import), `opTexteApi` (déclaré l. ~39335, avant `installTexte`),
   `enrolerTrait`, `tiles`, `persist`, `history`, `stack`, `paletteApi` : tous initialisés bien avant toute pose.
   Les variables de module neuves de `texte.ts` (`pleins…`, `triEcran`, `triRogne`) ne sont lues que dans des
   fonctions appelées après l'évaluation du module.
4. **Boucle de fond (n°33/50)** — Un aplat n'a pas de LOD (sa triangulation est en cache par tampon, une fois,
   `aplat-rendu.ts`). Après convergence, un texte de plus donne un `addAplat` + un `tiles.invalidate` sur son
   emprise, comme une goutte de pot de peinture, et rien ne se ré-arme. L'aperçu se reconstruit seulement quand
   le mémo de `dessinerTexte` change, et le cache des glyphes ne demande aucune repeinte. Rejoué : ⇧⌘Z rend
   l'écran identique au pixel (0 pixel différent sur 60 000).
5. **Fondu et geste (n°47/41)** — Le texte posé passe par `enrolerTrait` : monté tout de suite, sans fondu de
   naissance, comme `poserAplat` et le pot de peinture. Undo/redo passe par les ops `add` d'un `batch` existant.
   Toute mesure du banc attend 420 ms RÉELLES après pose, ⌘Z ou ⇧⌘Z (`apresFondu`).
2 bis. **L'attribut `contour` (persisté, arbitrage)** — Écrivains : `setContourTexte` (bascule), `resetTexte`
   et `oublierTexte` (usine = faux), `chargerTexte` (disque, `.encre` ; absent d'un v1 → usine, sans
   avertissement : `DEPUIS.contour = 2`), `poserTexteApi` (le temps de l'appel, rendu au `finally` comme tout
   `etat`). Lecteurs : `poserLeBloc` (aplats OU traits — une seule liste calculée), `dessinerTexte` (le mémo lit
   `empreinteReglages`, dérivée de `VALIDE`, donc la bascule redessine l'aperçu sans rien ajouter), `majPanneau`
   (case + rangée d'épaisseur), `phrase` (« À poser · en contour » + « Contour : N px »), `objetsDuBloc`.
   `memeQueUsine` le couvre (structure) : un document qui allume puis éteint n'écrit rien de plus.
6. **Vérité document (n°48/43)** — « Rien à poser » se décide sur `aplatsDuBloc()`, la projection même de la
   pose. Le compte rendu par l'hôte est celui des ops poussées. Le banc compte les objets sur `strokes[]`
   (forme, nœud, anneaux, `deleted`) et lit l'encre sur la CAPTURE, jamais sur un chunk ou un mesh.

Interdits du chemin pointeur→pixel : aucun. `texteSaisir` consomme tout posé pendant la composition. La pose
reste un clic (Terminé, Échap, clic hors de la boîte) et ne touche aucun handler `pointermove`. Ni DOM, ni
`await`, ni clone par événement. **Coût de navigation PENDANT la saisie d'un long texte** : voir § 7, dette D1.

## 5. Build

`npx tsc --noEmit` → rc 0. `npx vite build` → vert, dans les deux arbres (base et diff), builds servis à part.

## 6. Bancs — commandes exactes et chiffres

Serveurs servis par moi seul : build du diff `…/texte-plein/dist-diff` en `http.server` sur **127.0.0.1:4200** ;
build de la base 4b4c029 (git archive dans `…/texte-plein/base`) sur **127.0.0.1:4201**. Le cwd des deux a été
vérifié par `lsof`. Les deux sont arrêtés à la fin, par leur port. Tous les bancs en headless, au premier plan.
Préfixe commun : `ENCRE_URL=http://127.0.0.1:<port>`.

| Banc | Base 4b4c029 (4201) | Diff (4200) |
|---|---|---|
| `node bancs/banc-glyphe-plein.mjs` | n'existe pas (module absent) | **14 OK · 0 KO · 2 CP tombées** |
| `node bancs/banc-texte.mjs`, banc d'avant (référence du lead) | 65 OK · 1 KO (A107 zigzag) | — |
| `node bancs/banc-texte.mjs`, banc ÉTENDU | **64 OK · 43 KO** · 13 CP (rouge attendu : encre absente des lettres, objets ≠ aplats, vocabulaire) — joué avant l'ajout de G | **118 OK · 1 KO** · 14 CP, 0 ratée — le KO est A107 (empreinte du zigzag à main levée, qui change à chaque run : 6688dab9 / 899f58e0 / 50f9bbb3 / 9330ab25) |
| `ENCRE_TEXTE_PARTIE=plein node bancs/banc-texte.mjs` | 12 OK · 35 KO puis exception (la base pose des traits) | **60 OK · 0 KO · 1 CP tombée** (dont la partie G, bascule Contour, et les deux cas API plein/contour) |
| `node bancs/banc-api.mjs` | 278 OK · 3 KO (P5 ×3 = A108) + bloc 2 23/1 (T9 « au plafond », 16,2 ms) ; rejouée sous charge 5-7 : 278/3 + 24/0 | final (charge 2,8) : **278 OK · 3 KO (A108) + 24 OK · 0 KO**. Deux runs SOUS CHARGE 7,5 (autres agents) ont rougi des cas CHRONOMÉTRIQUES de captures, joués AVANT tout texte : T7, T8 (×2), T10 perf.mesurer, et une CP de T8 complaisante (134/180 ms) — disparus au run calme |
| `node bancs/banc-guides-ecran.mjs` | (180/0 selon le lead) | **180 OK · 0 KO** |
| `node bancs/banc-prose.mjs` (lit le panneau Texte) | — | **1 218 OK · 0 KO · 188 CP** (rejoué après la bascule Contour) |
| `BANC_PARTIES=texte node bancs/banc-overlays-zoom.mjs` (texte ×10²⁰, étage 2) | — | **10 OK · 0 KO** (les aplats naissent au nœud 5, dans la boîte) |
| `node bancs/banc-echap-champs.mjs` | — | 9 OK · 0 KO |
| `node bancs/banc-texte-colonne.mjs` | — | 20 OK · 0 KO |
| `node bancs/banc-ui-p0b.mjs` | — | 49 OK · 0 KO |

Ce que la partie écran « lettres pleines » prouve, au pixel, sonde par sonde. Les sondes viennent de la FONTE,
calculées en Node par enroulement et composantes connexes, et sont projetées par la mise en page : le même
banc tourne sur la base, où il est ROUGE.
- **A ×1 (`?seed=1`)** : « o », « B », « 8 », « é », « @ ». Pendant la saisie ET une fois posés, l'intérieur est
  encré (28,28,30) et chaque trou est du papier (247,245,240), avec des sondes à ≥ 3 px de tout bord. Les objets
  sont des aplats (« o » 1 aplat à 2 anneaux, « é » 2 aplats). « oé@ B8 » est posé en UN pas. UN ⌘Z → 0 objet et
  0 pixel d'encre dans sa région (12 459 avant). ⇧⌘Z → **0 pixel différent**.
  **Contre-preuve « trous ignorés »** : le « o » reposé SANS sa contreforme (porte `poserAplat`) fait tomber le
  verdict du trou (trou lu 28,28,30) : TOMBE.
- **B `?legacy=1`** : « o », « B » pleins et percés.
- **C `?seed=8000`** : le « o » posé sur la vue dense est plein ; dézoomé ×1/16, il est encore là (17 pixels de
  sa couleur autour de son centre).
- **D au fond (×3·10¹², étage 1)**, atteint par un échelon au fond de ×10⁹ (le plafond suit l'encre la plus
  profonde) : l'aperçu ET la pose du « o » sont pleins et percés, et les aplats sont au nœud de la boîte.
- **E consommateurs** (sans `?seed`, persistance réelle) : `dessin.texte` pose des aplats. `opacite` 0,5 est
  refusée (`entree-invalide`). Le mot « oB » est plein et percé. Export PNG : le trou du « o » est du papier dans
  l'image exportée. SVG : 2 « evenodd » pour 2 aplats. PDF : 2 « f* » dans les flux décompressés. `.encre` :
  aller-retour, 2 aplats. Rechargement : 2 aplats relus, pleins et percés à l'écran. Lasso autour du « o » d'un
  mot TAPÉ : ne prend que lui. Glissé à la main de −150 px : arrive plein et percé, sa place d'avant redevient
  papier, le B n'a pas bougé. Déplacé (60, 40) par la façade : plein et percé. Tourné de 90° : surface encrée
  13 445 → 13 262 px (−1,4 %). Échelle ×1,5 : 30 557 px pour 30 251 attendus (2,27×), toujours percé.
  Recoloré (#1e8449) : lettres vertes, trous papier. Gomme PIXEL à travers le B : 134 px verts → 0 sur le
  passage, l'aplat reste. Gomme TRAIT à travers le B tapé : il part entier, ⌘Z le rend plein et percé.
- **G attribut Contour** (panneau, `?seed=1`) : la bascule est visible et ÉTEINTE, l'épaisseur CACHÉE ; un clic
  l'allume et l'épaisseur apparaît ; en contour, l'aperçu ne trace que les bords (intérieur du « o » = papier,
  sommet de l'extérieur = encre) et la pose rend 2 TRAITS (size 6, alpha 1) au même rendu ; un second clic
  l'éteint et l'épaisseur disparaît. Relecture `.encre` : un état ANCIEN `{ v: 1, taille: 80 }` → taille 80
  relue, contour FAUX, aucun avertissement sur `contour` ; un état `{ v: 2, contour: true, epaisseur: 5 }` →
  bascule cochée, rangée visible, épaisseur 5. API : plein + `opacite: 0.5` + `epaisseur: 3` → aplats et DEUX
  avertissements nommés (« epaisseur ignorée… », « opacite ignorée… ») ; `contour: true, epaisseur: 3,
  opacite: 0.5` → 2 traits, alpha 0,5, size 3,84 (3 unités du cadre « vue » = 3 × 1 280/1 000 px),
  `exactCenterline`, aucun avertissement.
- **F aperçu hors de la garde du tracé** (boîte ouverte à ×1, regardée ×5·10⁴ plus près pendant la saisie) : le
  repli par triangles rognés encre l'écran sur l'anneau, laisse le trou en papier, coordonnées ≤ 1 340 px et
  finies.

## 7. Mesures

**Précision f32 des anneaux (A98)**, avec une référence f64 recalculée depuis la fonte (sommet − 1er sommet) × s :

| Corps | Étendue locale E | Erreur mesurée | Borne E·2⁻²⁴ | Écran : lu au zoom de pose / ×10³ plus près / ×10⁶ plus près |
|---|---|---|---|---|
| 64 px, à ×1 ET posé dans l'étage 1 à ×3·10¹² | 37,6 px de dessin | **1,88·10⁻⁶ px** | 2,24·10⁻⁶ | 1,9·10⁻⁶ / 1,9·10⁻³ / **1,9 px** |
| 400 px, idem | 235,2 px de dessin | **7,54·10⁻⁶ px** | 1,40·10⁻⁵ | 7,5·10⁻⁶ / 7,5·10⁻³ / **7,5 px** |

Les chiffres sont identiques à ×1 et au fond, parce que l'origine propre à chaque îlot rend l'erreur relative
à la lettre, et non au bloc ni au monde. Le f32 ne se voit qu'en regardant ×10⁶ plus près que le zoom de pose.
Bien avant cela, l'aplatissement des courbes (`TOL_DESSIN` = 0,004 px de dessin, déjà en vigueur pour les
traits) montre ses facettes : 4 px à ×10³ plus près.

**Coût** (headless, mêmes conditions, base → diff) :
- Pose (`poser()` puis 1re frame) : 40 car. 5,9+13,6 → 3,5+13,3 ms ; 300 car. 16,1+8,6 → **8,9+3,6** ms ;
  1 000 car. 35,7+21,3 → **19,5+5,2** ms (moins d'objets : 914 au lieu de 1 293).
- `dessin.texte` au plafond (400 car.) : pas de file 16,2 ms (476 traits, KO sur la base) → **8,6-8,8 ms**
  (344 aplats, OK).
- **Aperçu pendant un PAN avec la boîte ouverte** (frame complète, `ticker.update`) : 40 car. ≈ égal ;
  300 car. médiane 3,7 → **~10 ms** ; 1 000 car. 13,4 → **~21 ms**. C'est la triangulation Pixi de chaque îlot
  à chaque reconstruction. Voir dette D1.

## 8. Captures

- Un mot posé à ×1 : `…/texte-plein/capture-x1-pose.png` (aperçu : `capture-x1-apercu.png`).
- Le même mot posé au fond, ×3·10¹², étage 1 : `…/texte-plein/capture-profond-pose.png` (aperçu :
  `capture-profond-apercu.png`).
- Captures du banc, diff : `…/texte-plein/captures-diff/` (dense, legacy, glissé, rotation, échelle, gomme
  pixel, mot façade, profond). Base, ROUGE : `…/texte-plein/captures-base/` (texte creux en contours).

(`…` = `/private/tmp/claude-501/-Users-redabenlaid-Bureau---MacBook-Air-de-Reda-Encre-infinie/2d7e4223-2943-4fba-8bbb-09992b62e570/scratchpad`)

## 9. Script de banc pour Reda (navigateur, ressenti)

1. Build figé du diff servi à part (jamais 5173/4180). Ouvrez Actions › Ajouter › « Ajouter du texte ». Le mot
   « Texte » apparaît PLEIN dans la boîte, avec son voile de sélection.
2. Tapez « Bébé @ 8 ! » : les lettres apparaissent pleines au fil de la frappe, et les trous des b, é, @, 8 se
   voient en papier. La note dit « À poser · lettres pleines ».
3. Terminé : le toast dit « Texte posé en lettres pleines — 9 signes (un seul ⌘Z le retire) ». Aucun saut
   visuel entre l'aperçu et le posé.
4. ⌘Z une fois : tout le bloc part. ⇧⌘Z : il revient identique.
5. Zoomez fort sur le « @ » (×10³) : bords nets, facettes à peine visibles. Rien ne disparaît.
6. Lasso autour d'une lettre, glissez-la, tournez-la, mettez-la à l'échelle : elle reste pleine, ses trous
   restent des trous. Changez sa couleur.
7. Gomme pixel sur une lettre : elle est mordue. Gomme « Trait » : la lettre part entière.
8. Export PNG, SVG et PDF : lettres pleines, trous percés dans les trois.
9. **À juger au ressenti** : ouvrez une boîte, collez un long paragraphe (~300 signes) et pannez ou zoomez
   PENDANT la saisie. Une saccade est possible (dette D1). Avec un mot ou une ligne, rien de mesurable.
10. Avec une boîte ouverte, dans Attributs : allumez « Contour ». Le curseur « Épaisseur du contour »
    apparaît, l'aperçu passe en contours. Terminé pose des traits, un seul ⌘Z les retire. Éteignez-le : le
    curseur disparaît, l'aperçu redevient plein. Rechargez : la bascule a gardé sa position.
11. Un vieux document dont le texte était réglé en opacité < 100 % : le nouveau texte se pose opaque, et il n'y
    a plus de curseur d'opacité. Acceptable ? (C1, arbitré par le lead)

## 10. Ce qui n'a PAS été joué

- Le **ressenti réel** dans un vrai Chrome visible et sur l'Air, en particulier la dette D1 : tout a été mesuré
  en headless.
- Un **glyphe à contours qui se recouvrent** tiré d'une VRAIE fonte : aucune fonte embarquée n'en porte. La
  règle n'est prouvée que sur des contours fabriqués, dans le banc pur. Une police variable importée n'a pas été
  essayée.
- Une **fonte importée fausse** (contreforme mal tournée) dans l'app : prouvé dans le banc pur seulement.
  `contreSens` n'est affiché nulle part pour l'utilisateur.
- `banc:aplat-document`, `banc:aplat-rendu`, `banc:aplat-export`, `banc:colordrop` : non rejoués. Aucune ligne de
  code des aplats ni du pot de peinture n'a changé, seul un producteur d'aplats s'ajoute.
- La rotation à 90° est prouvée par la conservation de la surface (±4 %), pas par la position de chaque sonde.
- Le souligné plein n'a pas de cas d'écran dédié (son rectangle est posé, aucun banc ne le lit au pixel).

## 11. Dettes nommées

- **D1 — Aperçu d'un LONG texte pendant la navigation** : pour 300 à 1 000 signes, chaque frame de pan ou de
  zoom avec une boîte ouverte coûte environ 7 ms de plus que l'aperçu en contours. Pixi retriangule chaque îlot
  à chaque reconstruction. Remède : géométrie du corps de texte construite une seule fois en coordonnées de
  dessin (une Graphics fille transformée par la caméra), ou raccourci « translation seule » du mémo. Les deux
  touchent la structure des surcouches que `banc:overlays-zoom` lit par nom. Hors de cette tranche.
- **D2 — Opacité par texte** : plus portable (aplat opaque). Si Reda la veut, le chantier est un aplat uni
  translucide (flux ordonné), pas un contournement.
- **D3 — Contreforme qui déborde en partie** d'un contour de sens opposé : elle est ajoutée au lieu d'être
  soustraite (cf. § 3).
- **D4 — `opacite` persisté mais sans écrivain dans le panneau** : la pose du panneau en contour se fait à
  alpha 1 (choix C8) ; seule la façade donne une opacité. Le champ reste pour la relecture. La feuille Style de
  l'étude UI 4 liste encore « Opacité » et un « ◌ Contour non désactivable » : à mettre à jour.
- **D6 — La bascule Contour ne se voit qu'avec une composition ouverte** (comme tous les réglages du panneau,
  `#tx-corps`) : on ne peut pas la régler AVANT de poser une boîte. Conforme au reste du panneau, mais c'est à
  savoir pour Reda.
- **D5 — Recouvrement de deux lettres serrées** (crénage négatif) : opaque de même couleur, donc invisible
  aujourd'hui. Il deviendrait visible si D2 arrivait.

## 12. Choix de goût faits (à consigner)

- **C1** — Curseurs Opacité et Épaisseur RETIRÉS du panneau ; texte opaque, opacité au calque (parité
  Procreate).
- **C2** — Toast de pose : « Texte posé en lettres pleines — N signe(s) (un seul ⌘Z le retire) ». Le compte est
  en SIGNES tapés, pas en aplats : un « i » fait deux aplats. Refus : « Rien à poser — … ».
- **C3** — Toast de création : « … · Terminé le pose (⌘Z le retire) » ; note : « À poser · lettres pleines » ;
  la ligne « Contour : N px » est retirée de la note ; infobulle « Lettres pleines · crénage entre deux
  lettres. »
- **C4** — L'aperçu est OPAQUE (alpha 1), comme le posé.
- **C5** — Le souligné est un rectangle plein à bouts droits, la forme de l'aperçu. Avant, c'était un trait à
  bouts ronds.
- **C6** — (remplacé par C9 après l'arbitrage.)
- **C7** — L'orientation des contours est lue pour COMPTER les défauts de fonte, pas pour décider (cf. § 3).
- **C8** — Bascule « Contour » placée dans la section **Attributs** (à côté de Souligné et Majuscules), là où
  Procreate range *Outline* — et non dans « Style », qui est ici la liste des graisses de la police (à
  déplacer d'une ligne si tu tiens à « Style »). Curseur : « Épaisseur du trait », ton libellé. En contour, le PANNEAU pose à opacité 1 (pas de curseur d'opacité) ; toast
  « Texte posé en contour — N signes (un seul ⌘Z le retire) », note « À poser · en contour ».
- **C9** — API : le refus de l'opacité de la 1re version est remplacé par l'avertissement nommé (arbitrage) ;
  `epaisseur` demandée hors bornes est ramenée ET dite (« epaisseur ramenée à … ») ; l'opacité d'un `style` de
  preset n'est lue qu'en contour, et ignorée SANS avertissement en plein (le preset n'est pas une demande
  d'opacité au texte).

## 13. Incident à signaler

Mon premier banc passait par deux `vite` dev (4200 et 4201) dont `node_modules` est un LIEN vers l'arbre
principal. Ils ont réoptimisé à 13:30 le cache partagé `node_modules/.vite/deps` de l'arbre principal (erreur
« Extension type environment already has a handler » : Pixi chargé deux fois). Je les ai arrêtés aussitôt et je
suis passé à des builds servis en statique. 5173 n'écoutait pas à ce moment. Les autres agents qui servent un
`vite` dev depuis un worktree lié peuvent avoir vu une réoptimisation forcée. Leçon proposée : un agent qui
sert un `vite` dev depuis un worktree dont `node_modules` est un lien doit lui donner un `cacheDir` à lui, ou
servir un build.

## 14. Ce que l'arbitrage du lead a ajouté (récapitulatif)

- `EtatTexte.contour` (persisté, `SCHEMA` 1 → 2, `DEPUIS.contour = 2`), `setContourTexte`, `texteOps.contour`.
- `traitsDuBloc` rétabli (contours du même cache que le plein, donc au bit de l'ancien), `TexteHote.poserTraits`
  (main.ts : l'ancien poseur, avec `bakedRadius` + `exactCenterline`), aperçu en contour rétabli
  (`texteStats.contours`), `poserLeBloc(alphaContour = 1)`.
- `poserTexteApi({ contour, epaisseurMonde, opacite })` → `avertissements: string[]` ; l'épaisseur absente
  suit le corps (le rapport d'usine 2/64, l'ancien correctif d'invariance au zoom).
- Captures de la bascule : `…/texte-plein/captures-diff/texte-plein-contour-apercu.png` et
  `texte-plein-contour-pose.png`.
- Non joué : la comparaison AU BIT d'un texte posé en contour sur le correctif contre la base (même mot, même
  réglages) — le code est le même (diff relu), mais aucun banc ne confronte les deux serveurs.

## 15. CONTOUR — état FIGÉ (empreinte `git diff | shasum` = a469c7d72a3a, 10 fichiers suivis + 3 neufs)

**Ce qui change** (en plus du plein) : bascule « Contour » (Attributs), éteinte par défaut, persistée
(`EtatTexte.contour`, schéma 2 ; un état v1 se relit plein, sans avertissement) ; allumée, l'aperçu et la pose
reprennent l'ancien chemin (traits, `bakedRadius` + `exactCenterline`) et la rangée « Épaisseur du trait »
apparaît ; éteinte, elle est cachée. API `dessin.texte` : `contour: true` honore `epaisseur` (unités de cadre)
et `opacite` ; en plein, les deux sont ignorées et nommées dans `sortie.avertissements` ; une épaisseur hors
bornes est ramenée et dite. Un texte déjà posé reste ce qu'il est (aucune migration).

**Chiffres sur l'état figé** (build statique sur 127.0.0.1:4200, cwd vérifié, arrêté ensuite) :

| Banc | Résultat |
|---|---|
| `node bancs/banc-glyphe-plein.mjs` | **16 OK · 0 KO · 2 CP** (+2 cas : anneaux concentriques, cf. § 16) |
| `ENCRE_URL=… node bancs/banc-texte.mjs` | **118 OK · 1 KO** (A107) · 14 CP, 0 ratée — partie plein comprise (A à G) |
| `ENCRE_URL=… node bancs/banc-api.mjs` | **278 OK · 3 KO** (A108) + **24 OK · 0 KO** — identique à la base (charge 3,8) |
| `ENCRE_URL=… node bancs/banc-guides-ecran.mjs` | **180 OK · 0 KO** |
| `ENCRE_URL=… node bancs/banc-prose.mjs` | **1 218 OK · 0 KO** · 188 CP |

Un premier passage de `banc:prose` sur l'avant-dernier état a ROUGI « omissions rejeu annoncées » (il exige le mot
« aplat » dans le panneau du rejeu, que ma 1re reformulation retirait) et a été interrompu (navigateur fermé,
code 144, cause extérieure non identifiée — charge des autres agents) ; libellé corrigé, tout rejoué sur l'état
figé ci-dessus.

**Non joué pour le Contour** : la comparaison AU BIT d'un texte posé en contour sur le correctif contre la base
(le code de pose est l'ancien, relu, mais aucun banc ne confronte les deux serveurs) ; le contour au fond du zoom
et en `?legacy=1` (chemin d'avant, inchangé) ; un `.encre` qui CONTIENT déjà des traits de texte en contour
(ils restent des traits : rien ne les touche, mais pas rejoué).

## 16. Retours de la garde (verdict provisoire, état de 14:50) — intégrés avant le gel

- **MAJEUR 1 — le texte plein manque au REJEU vidéo** : vrai (le rejeu ne remonte aucun aplat, `rejeuMonter`).
  **Dette D7** nommée : « rejeu : aplats et morceaux coupés », tranche à part, NON codée ici. Un aplat ne garde
  pas la trace de ce qui l'a posé (pas de fil « né du texte » sans champ persisté neuf) : le panneau du rejeu
  dit maintenant « ⚠ Aplats absents (remplissages, texte plein) : N » et l'avertissement « N aplats
  (remplissages ou lettres de texte plein) ne sont pas encore rejoués » (`src/rejeu.ts`). Le mot « aplat » reste,
  `banc:prose` l'exige.
- **MINEUR 1 — `classerContours` non borné** : corrigé. Les candidats sont essayés du plus PETIT au plus grand et
  le premier contenant ARRÊTE la recherche — c'est le plus petit contenant par définition (ordre par aire,
  égalités exclues par `contient`) ; un candidat qui ne contient pas (bord compris, `tolBord`) ne coupe rien.
  Banc pur : 200 anneaux concentriques → **0 désaccord** avec la règle NAÏVE (tous les contenants) ; 2 000
  anneaux de 32 sommets → 1 000 îlots à un trou, **15 ms**.
- **MINEUR 2 — aide périmée** : réécrite (`index.html`, section « Texte et espacement » : lettres pleines par
  défaut, l'attribut Contour et son épaisseur ; export : « Les remplissages et le texte plein y sortent en
  surfaces pleines, trous percés ; les images manquent au vectoriel » — la moitié « images » est la phrase
  d'avant, NON revérifiée).
- **MINEUR 3 — le clignement reconstruit l'aperçu** : à moitié. La double projection est retirée (chaque anneau
  projeté une fois, tampons `anneauxEcran` réutilisés). Le curseur dans un `Graphics` à part toucherait la
  structure des surcouches (`banc:overlays-zoom` les lit par nom, leçon n°239) : **extension de D1** — le coût
  n'est pas seulement en navigation mais AU REPOS, une reconstruction par demi-période (530 ms) : ~10 ms pour
  300 signes, ~21 ms pour 1 000 (mesures de la garde, cohérentes avec les miennes en pan), nul pour un mot ou
  une ligne.
