# Images : importer une photo pour la calquer (P4) — spécification

> 30/09/2026. Demande de Reda, mot pour mot : « j'avais pensé à ajouter une feature qui permettrait d'importer des
> images et de pouvoir calquer dessus ». Thèse produit : « la puissance de Procreate avec du vectoriel en zoom infini ».
> Lu (arbre `vague10-theme` de 2148999 à 5082b01 : les numéros de ligne cités sont ceux de cette lecture, les noms de
> fonction font foi ensuite) : `atelier/feuille-de-route-finalisation.md` § P4, `comparatif-procreate.md` (ligne
> « Images »), `comparatif-procreate-2026-09/5-…md` § 4, `procreate-handbook/referentiel/1-…md` (Add : Insert a
> file / a photo / Take a photo / Private layer ; Reference Companion), `4-…md` (Transform, Interpolation),
> `ecarts-v1.md` (CA1, TR6, AP3-AP5, GA1-GA3), `remplissage/spec.md` (§ 3, l'aplat) et `t0-verifications.md`,
> `moteur-brosses/spec.md` § 3.3, 6 ter, `zoom-profond.md` § 1.3, 2.5, 6.1, 6.5, `lecons-erreurs.md`. Code lu :
> `reference.ts`, `layers.ts`, `chunkfield.ts`, `chunks.ts`, `tiles.ts`, `persist.ts`, `encre.ts`, `galerie.ts`,
> `exporter.ts`, `vectoriel.ts`, `pdf.ts`, `nav.ts`, `main.ts` (grep ciblé : fusion, ⌘V, nœuds, Distort, référence).
> Aucun banc joué. Statut : **PROPOSITION**, à arbitrer (§ 10) avant toute ligne de code. Ce document ne touche pas
> `src/`.
>
> **01/10 — T0 et T1 faits** (`src/images/`, `banc:images-magasin`, `banc:t0-images`) : les mesures, les deux arrêts
> (T0 non atteint mais non prouvé en headless ; T1 atteint dans le scénario « onglet de `main` ouvert ») et SEPT
> amendements à ce document sont dans `t0-verifications.md` (§ 0 et § 8) — à reporter ici à l'arbitrage.

## 0. En bref

- **Une image est un OBJET du document, pas un type de calque** : un enregistrement de `strokes[]` de genre
  `'image'` (union discriminée, le même mur que l'aplat du pot de peinture — une seule tranche mécanique pour les
  deux), qui porte une EMPREINTE (l'original est dans un magasin à part), une HOMOGRAPHIE 3×3 texel → nœud, un
  filtre et un nœud. L'**insertion** crée un **calque neuf** au-dessus de l'actif et y pose l'image, transformation
  ouverte : le geste de Procreate. Toutes les propriétés de calque (opacité, 25 modes, écrêtage, Alpha Lock,
  verrou, effets, groupes) s'appliquent donc sans une ligne, et on peut dessiner PAR-DESSUS la photo dans le même
  calque, la gommer au pixel, la transformer sans perte, la dupliquer, la fusionner.
- **Ordre** : une image OPAQUE (toute photo JPEG) se rend comme une encre opaque (bande opaque, profondeur =
  `order`) ; une image à transparence se rend dans le FLUX ordonné des translucides, qui apprend à COUPER ses
  chunks à l'`order` d'une image. La gomme pixel la mord gratuitement (profondeur).
- **Zoom infini** : une photo n'a pas de détail au-delà de ses texels, et on le montre honnêtement : lisse
  (bilinéaire, défaut de Procreate) ou pixels nets au choix, jamais de disparition. Tout est composé en **f64 sur le
  CPU** à chaque frame (4 sommets) et le fragment travaille dans un **repère de texels ré-ancré** au coin de texel le
  plus proche du centre de l'écran : un bord de texel tombe au pixel près à ×10¹² comme à ×1.
- **Mémoire (Air 8 Go)** : original conservé intact (JPEG de 3-5 Mo), mais affichage plafonné à **4 096 px de
  côté** en V1 ; NIVEAUX entiers (256 → 4 096) téléversés à la demande selon la taille à l'écran, sous un budget
  **160 Mo** GPU (320 Mo à 16 Go+), vignette 256 px toujours résidente (jamais de trou) ; décodage dans un Worker,
  téléversement par BANDES ≤ 2 ms/frame ; **plafond écrit de 128 images par document** (leçon n°170).
- **Persistance** : un magasin `images` dans la base du document, clé = SHA-256 de l'original (dé-duplication,
  purge au chargement), PARTAGÉ avec les formes et grains-image du moteur de brosses ; la base ne passe en
  version 2 qu'à la **première image** (un ancien build la REFUSE au lieu de la corrompre) ; `.encre` v2 = une
  région binaire de plus, écrite seulement s'il y a des images (sinon identique à l'octet).
- **Rendu** : de près dans le calque (le composite est EXIGÉ, comme la gomme) ; champ lointain : l'image est un
  élément de la cuisson ordonnée des tuiles ; tuiles de calque de D3′ : la même fonction `dessinerImage` — aucun
  troisième système. Export PNG par le vrai composite (niveaux préparés AVANT la capture synchrone), SVG `<image>`
  aux octets d'origine, PDF `/DCTDecode` sans ré-encodage.
- **Entrée** : Actions → Ajouter → Insérer un fichier / Insérer une photo / Prendre une photo, glisser-déposer
  (Finder, Photos, onglet), ⌘V d'une image système ; PNG, JPEG, WebP, AVIF, GIF, BMP, HEIC si le navigateur le
  décode ; orientation EXIF appliquée, profils convertis en sRGB.
- **Calquer** : opacité du calque (réglage n°1 de l'artiste), verrou du calque, « Désaturer » et « Atténuer »
  par image (matrice de couleur non destructive) ; la **fenêtre de référence flottante** de Procreate (mode Image,
  persistée) remplace l'image ancrée hors document de `reference.ts`, qui est retirée.
- **Plan** : T0 vérifications et micro-bancs → T1 magasin → T2 genre « image » → T3 rendu de près → T4 champ
  lointain → **T5 ✋ le geste** (première main de Reda) → T6 transformation → T7 export → T8 ✋ calquer + fenêtre
  flottante → T9 « Aplatir en image ». Le « 3-4 tranches » de la feuille de route est le noyau T1-T5 ; le reste
  est la parité Procreate complète.

---

## 1. Le comportement

### 1.1 Vocabulaire

| Mot | Sens |
|---|---|
| **image** | l'objet du document posé par une insertion (code : `ImageRec`, `forme: 'image'`) |
| **original** | le fichier importé, octets intacts, rangé une fois dans le magasin sous son **empreinte** (SHA-256) |
| **niveau** | une version décodée de l'original à un côté donné (256, 512, 1 024, 2 048, 4 096 px), avec ses mipmaps |
| **texel** | un pixel de l'image ; « un texel fait 40 px » = à ce zoom, un pixel de la photo couvre 40 px d'écran |
| **filtre** | « Lisse » (bilinéaire), « Net » (plus proche voisin, bords de texel antialiasés), « Bicubique » — l'Interpolation de Procreate, ici NON destructive (appliquée au rendu) |
| **calque photo** | rien de spécial : un calque ordinaire créé par l'insertion, nommé d'après le fichier |
| **fenêtre de référence** | la fenêtre flottante hors document (Reference Companion), § 7.2 |

⚠️ **Trois « référence » à ne jamais confondre**, code compris (même piège que `locked`/`thicknessLocked`) :
l'**image de référence** de `reference.ts` (hors document, retirée par T8), le **calque de référence** du pot de
peinture (`remplissage/spec.md` § 1.6), la **fenêtre de référence** (§ 7.2). Le mot « calque-image » de la feuille de
route ne désigne pas un TYPE de calque (§ 2) : dans l'interface on dit « photo » ou « image ».

### 1.2 Les entrées

| Entrée | Geste | Effet |
|---|---|---|
| **Insérer un fichier** | Actions → Ajouter (rangée, comme Procreate) | sélecteur de fichiers (`accept="image/*"`, plusieurs autorisés) |
| **Insérer une photo** | idem | même sélecteur ; sur iPad Safari il ouvre la photothèque |
| **Prendre une photo** (AP3) | idem, visible seulement si un appareil photo existe | `<input capture="environment">` sur tablette ; `getUserMedia` plus tard |
| **Déposer** | un ou plusieurs fichiers lâchés sur le canvas | une image par fichier, centrée sur le POINT DE DÉPÔT, en cascade de 24 px |
| **Coller** | ⌘V quand le presse-papiers système porte une image (capture d'écran, « Copier l'image ») | image au centre de la vue ; la priorité avec le presse-papiers INTERNE de P5 est au § 6.4 |
| (après P4) Galerie | Importer / déposer sur la grille (GA1) | nouveau document dont le premier calque porte l'image |

Chaque insertion, dans UN pas d'annulation : **calque neuf au-dessus de l'actif** (nom = nom du fichier sans
extension, tronqué à 40 caractères ; refus nommé si `MAX_LAYERS` = 64 est atteint : « 64 calques au plus —
insère la photo dans un calque existant » avec le bouton qui le fait), l'image posée dedans, ce calque devient
actif, l'image est SÉLECTIONNÉE et la transformation OUVERTE (barre de Transformation, poignées). Plusieurs
fichiers = plusieurs calques, un seul pas d'annulation, seule la dernière image est ouverte en transformation.
Variante « dans le calque actif » (sans créer de calque) : maintien ⌥ au dépôt ou au choix du menu — pour poser
une texture dans un calque où l'on peint déjà (§ 10, Q1).

### 1.3 Le placement

- **Nœud** : celui du regard (`ndNaissance()`, `main.ts:4019`) ; les coins viennent de l'écran par
  `camera.ecranVersNoeud`, donc des nombres petits à toute profondeur. Une photo posée à ×10⁹ vit dans le nœud de
  ×10⁹, avec la même densité de texels qu'une photo posée à ×1 dans le sien : **c'est la réponse de fond à
  « calquer en zoom profond »** — on pose la photo là où l'on travaille (§ 3.1).
- **Taille** : ajustée aux 2/3 de la vue en gardant ses proportions (ce que fait déjà `poseInitiale`,
  `main.ts:24924`). Procreate insère à la « taille native » sur un canvas BORNÉ ; sur un canvas infini, la taille
  native (1 texel = 1 px) d'une photo de 4 032 px déborde de 2,8 fois l'écran. La barre de transformation offre
  « Taille réelle » (1 texel = 1 px machine) et « Ajuster à l'écran » (Fit to Screen, avec et sans Magnétisme,
  comme Procreate). Divergence nommée : § 10, Q2.
- **Angle** : l'image arrive droite À L'ÉCRAN (compensée de l'angle du canevas), comme une feuille posée devant soi.

### 1.4 Ce que font les outils sur une image

| Outil / opération | Sur une image | Pourquoi |
|---|---|---|
| Pinceaux, texte, formes | dessinent PAR-DESSUS (l'encre plus récente est devant) | ordre de création ; c'est « peindre sur la photo » de Procreate |
| **Gomme pixel** | MORD l'image (trous) | profondeur : la bande plus récente rejette ce qui est plus ancien, image comprise |
| Gomme au trait (objet) | ne l'efface PAS ; toast une fois par session : « La gomme au trait n'efface pas les photos — gomme pixel, ou sélectionne la photo et supprime-la » | effacer une photo entière d'un coup de pinceau serait une surprise destructrice ; Procreate n'a pas de gomme d'objet |
| Gomme destructive (T7 de la découpe) | garde la BANDE (chemin « bande conservée »), comme sur un aplat | découper un raster demanderait des booléens (V2) |
| Pioche (tap) | sélectionne l'image si le texel touché n'est pas transparent (lecture d'UN pixel du calque, la pipette sait le faire) | une photo détourée ne doit pas voler les taps de ce qui est dessous |
| Lasso | prend l'image ENTIÈRE si son centre ou ≥ 50 % de son quadrilatère sont dedans ; découpe partielle = V2 (§ 9, après) | la découpe d'une image = un polygone de découpe, même arbitrage Clipper2 que les aplats |
| Déplacer, échelle, rotation, **Distort** | composés dans la MATRICE, jamais rééchantillonnés | pas de « photocopie de photocopie » (Pro Tip de Procreate, sans objet ici) |
| Warp, Liquify | V2 (maillage déformant l'image) | chantiers P5 |
| Ciseaux, cutter, lame | ignorent les images, refus nommé (n°124) | idem aplats |
| Recolorer | refus nommé ; « Désaturer / Atténuer » sont au menu de l'image (§ 7.1) | une photo n'a pas UNE couleur |
| Ajustements de couleur (Teinte/Sat./Lum., Balance, Courbes, Carte de dégradé…) | **décision du 08/11 (image-T8b), révisée le même jour** : appliqués EXACTEMENT aux images, **exact au bit, CUIT DANS LE NIVEAU** — les niveaux d'une photo ajustée sont cuits dans le Worker du décodeur, texel par texel sur l'alpha droit avant la prémultiplication, par les formules mêmes de l'encre (`ajust-pur.ts`, une seule écriture, n°66 ; Courbes et Carte de dégradé par une LUT), une fois par liste ; le shader de la photo n'ajuste rien (un programme unique, aucune ALU par fragment, et l'ajustement porte sur la couleur du texel, pas sur un mélange déjà filtré). La résidence et ses niveaux portent une CLEF (empreinte + identité de la liste) ; l'ancien niveau reste affiché jusqu'à l'arrivée du neuf (jamais de trou ni de fondu) ; l'export, les tuiles et les vignettes passent par ces niveaux. Oracle sur 512 couleurs : écart NUL, HSB compris. Une liste d'au plus 8 opérations par photo, au-delà refus nommé et « Pixelliser » (T9). **Le geste (image-T8b-2)** : le menu Ajustements (HSB, Balance, Inverser, Courbes, Carte de dégradé) agit sur les photos du calque comme sur son encre — aperçu de près pendant le réglage, cuit à niveau RÉDUIT (≤ 512 px, la dernière demande seulement, les intermédiaires annulés) ; « Appliquer » AJOUTE une opération à chaque photo (un pas d'annulation avec l'encre) et la pleine résolution vient à l'engagement ; Échap rend la liste d'ouverture ; en vue dense, l'aperçu reste invisible jusqu'à « Appliquer », comme l'encre ; une photo verrouillée est laissée et comptée, une photo à 8 opérations est laissée et nommée (« Pixelliser »). Remplace la matrice approchée, le refus des Courbes, puis l'ajustement par fragment (±2/255 en HSB) d'abord écrits ici | règle d'exactitude du 30/09 : jamais d'effet partiel muet |
| Effets raster de calque (flou, bruit…) | gratuits de près (la passe lit le calque entier) ; absents au champ lointain comme pour l'encre (mur n°2) | `passeFx`, `layers.ts` |
| Alpha Lock du calque | on peint sur la photo seulement là où elle est opaque | blend `alpha-lock` sur la cible du calque (de près) ; stencil en tuile (§ 4.3) |
| Écrêtage | une photo écrêtée sur une forme, ou un calque écrêté sur une photo : gratuits de près | `clipTex` = le calque de base rendu |
| Pipette | lit la photo (composite ou calque actif) | elle lit des pixels |
| Pot de peinture | § 8 | |
| Verrou de calque / d'objet | la photo ne se sélectionne plus, ne se déplace plus | champs communs |
| Dupliquer, copier vers un calque, grouper, arranger, vider, supprimer | tels quels (même empreinte, zéro octet de plus) | champs communs |
| Fusionner vers le bas | § 2.4 | |

### 1.5 Erreurs et retours

| Cas | Retour |
|---|---|
| Fichier non image, format non décodable (HEIC dans Chrome, PSD, PDF, SVG en V1) | toast : « « nom.heic » : ce navigateur ne sait pas lire ce format. Exporte-la en JPEG ou PNG » (PSD/PDF : « arrive plus tard ») ; rien n'est créé |
| Fichier > 100 Mo, ou > 200 Mpx annoncés par l'en-tête | refus chiffré, avant décodage |
| Plus grand que 4 096 px de côté | accepté ; toast une fois : « affichée à 4 096 px de côté ; l'original est gardé et exporté en PDF/SVG » |
| Quota de stockage insuffisant (`navigator.storage.estimate()`) | refus chiffré (« il faut 12 Mo, il en reste 3 ») ; rien n'est posé |
| Écriture du magasin refusée après la pose | l'image est RETIRÉE (hors historique) et c'est dit ; jamais un objet qui désigne un original absent (§ 5.3) |
| 128 images dans le document | refus nommé, avec le compte |
| 64 calques | § 1.2 |
| Geste en cours (tracé, transformation d'une autre sélection) | « Termine le geste avant d'insérer une photo » (motif de `chargerReference`) |
| Original absent à la relecture (base abîmée, `.encre` à empreinte fausse) | l'objet reste, rendu en damier gris « photo manquante — nom.jpg », NOMMÉ dans le bilan de relecture ; jamais jeté (leçon n°80) |
| Niveau pas encore prêt | le niveau inférieur s'affiche (flou) puis se précise ; aucun trou, aucun message |

### 1.6 Annuler

Insertion = un pas (calque + image, `batch`). Transformation = un pas à la validation (les réglages pendant la
transformation n'en créent pas). Filtre, désaturer, atténuer = un pas chacun. Supprimer = un pas `erase` ; l'original
reste dans le magasin tant qu'un objet, même effacé, le désigne pendant la session (l'annulation doit le retrouver).

---

## 2. Ce qu'est une image dans le document (question 1)

### 2.1 Les options

| | **A. Type de calque** (`LayerRec.image`, une image par calque) | **B. Objet dans un calque** (enregistrement de `strokes[]`) | **C = B + calque neuf à l'insertion** |
|---|---|---|---|
| Le geste de Procreate (insérer = nouveau calque) | oui | non (pose dans l'actif) | **oui** |
| Dessiner par-dessus dans le même calque | seulement si l'image est « le fond » du calque (ordre imposé) | oui, dans l'ordre réel | oui |
| Gomme pixel sur la photo | à construire (l'image hors du chemin de profondeur) | **gratuite** (profondeur = `order`) | gratuite |
| Sélection, lasso, pioche, transformation, Distort | un 2ᵉ chemin (« transformer le calque-image ») à côté de `startXform` | **ceux d'aujourd'hui** (la matrice est une géométrie de plus) | idem |
| Annuler, persistance, `.encre`, duplication, copie, groupe, verrou, arrangement | chaque opération de calque doit apprendre le champ (~15 sites de `layers.ts`, `persist.ts` `layers`, `encre.ts`, API `calques_*`) | **gratuits** par les champs communs (`id`, `order`, `layerId`, `nd`, historique) | idem |
| Plusieurs images dans un calque (fusion de deux calques photo, texture posée dans un calque peint) | impossible sans pixelliser | oui | oui |
| Fusion d'un calque dessiné sur un calque photo | « aplatir en image » obligatoire | **exacte et reste vectorielle** (les traits passent en tête, au-dessus de la photo) | idem |
| Coût propre | petit au rendu, gros partout ailleurs | une tranche mécanique — **partagée avec l'aplat** (le genre du pot de peinture), puis le rendu | B |
| Risque | un calque qui « ne se comporte pas comme les autres » partout | l'ordre des translucides (§ 2.3), les lecteurs de `.points` (R7) | B |

**Recommandation : C.** B contient A (une image seule dans son calque EST un « calque-image »), l'inverse est
faux. Le calque neuf à l'insertion donne le geste et le panneau de Procreate ; l'objet donne la gomme, la
transformation non destructive, l'annulation et la persistance par la machinerie qui existe. C'est aussi la leçon
de l'aplat (`remplissage/spec.md` § 3.7) : un tableau ou un type parallèle redouble index, historique et
persistance — les « deux constructeurs » de la leçon n°66 à l'échelle du document.

### 2.2 L'enregistrement

```ts
type StrokeRec = TraitRec | AplatRec | ImageRec     // union DISCRIMINÉE (remplissage § 3.1)
interface ImageRec extends ObjetCommun {           // id, order, layerId, nd, originX/Y, drawZoom, alpha = 1,
  forme: 'image'                                   // locked, groupId, selTint, bbox wx0…wy1, deleted, epoch…
  img: string                                      // empreinte SHA-256 (hex) de l'original dans le magasin
  w: number; h: number                             // taille de l'original ORIENTÉ (EXIF appliqué), en texels
  m: Float64Array                                  // 9 réels : homographie texel → unités du nœud, relative à originX/Y
  filtre: 'lisse' | 'net' | 'bicubique'
  couleur?: Float32Array                           // matrice 4×5 (désaturer, atténuer, ajustements) ; absente = identité
}
```

- La géométrie ne s'appelle pas `points` : le compilateur rougit chaque lecteur, qui doit dire ce qu'il fait d'une
  image (le plus souvent l'ignorer) — la garde au type des leçons n°79-80, appliquée pour la deuxième fois.
  **Séquencement** : si le genre « aplat » (ColorDrop T2) est déjà là, ce genre-ci n'est qu'un membre de plus et les
  `switch` exhaustifs (`never`) désignent les sites ; sinon, c'est T2 d'ici qui crée l'union. Une seule fois dans les
  deux cas.
- `m` est affine tant que `m[6] = m[7] = 0` ; Distort la rend projective. Elle est RELATIVE à l'origine : déplacer
  = décaler `originX/Y` (op `move` d'aujourd'hui), le rebasage d'origine flottante la traite comme un trait.
- `drawZoom` = l'échelle d'un px CSS dans le nœud au moment de la pose : il ne sert pas au rendu, il garde son sens
  pour le culling et l'index (`wSize`).
- `opaque` n'est PAS dans l'enregistrement : c'est une propriété de l'original (§ 5.1), lue dans l'index du magasin
  chargé en mémoire — une seule vérité.
- `alpha` reste 1 : l'opacité se règle au calque (Procreate ; doctrine « aplats opaques + opacité de calque ») —
  § 10, Q6.

### 2.3 Sa place dans la pile du calque

Un calque se rend dans UNE cible MSAA×4 + profondeur (`msaaRT`, `layers.ts` `ensureResources`) ; dans chaque champ
de nœud : bande de gomme (`ERASE_Z = −2³⁰`, `chunkfield.ts:84`), cellules opaques (ordre quelconque, la profondeur
tranche), flux translucide (`STREAM_Z = 2³⁰`, `:78`, plages d'`order` contiguës). L'image y entre ainsi :

1. **Image OPAQUE** (tout JPEG ; un PNG dont tous les alphas valent 255, mesuré au décodage) : une maille dans le
   conteneur du champ de SON nœud, `zIndex = order`, test ET écriture de profondeur à `Chunk.depthFor(order)`
   (`chunks.ts:392`). L'encre opaque plus récente la recouvre, la plus ancienne passe dessous, les translucides plus
   récents la GLACENT, une bande de gomme plus récente la troue — tout par la profondeur, exact quel que soit l'ordre
   de dessin (les bords sont des arêtes géométriques, résolues par échantillon MSAA).
2. **Image À TRANSPARENCE** : dans le flux, `zIndex = STREAM_Z + order − 0,5`, profondeur testée ET écrite sauf
   `discard` là où α = 0. Condition : **aucun chunk du flux du même champ ne chevauche son `order`**. D'où la
   COUPURE : l'ajout d'une image scelle la tête du flux (plus aucun trait n'y est routé), et la recuisson du flux
   (segmentation, cellule désordonnée) découpe ses plages aux `order` des images. Deux sites, UNE fonction
   (`coupuresDuFlux(champ)`), sinon la n°66 : le routage coupe, la recuisson recolle, l'ordre revient faux au premier
   zoom.
3. **Réserve connue, partagée avec les translucides** (`t0-verifications.md` § 1.3) : deux champs de nœuds d'un même
   calque se dessinent l'un après l'autre ; une encre translucide d'un champ dessiné APRÈS celui de l'image, et plus
   ANCIENNE qu'elle, est rejetée là où l'image a écrit sa profondeur au lieu d'être dessous. Mesurée en T3, jamais
   supposée ; pas de parade propre aux images.
4. **Le composite est EXIGÉ.** Le chemin DIRECT (un calque neutre) rend au backbuffer, sans profondeur fiable
   (leçon n°52). Un calque photo seul dans un document (on a supprimé l'autre) doit donc forcer le composite, par la
   STRUCTURE et non par un drapeau « Ever » (leçon n°79) : `syncMode` (`layers.ts` ~2455) lit un compteur d'images par
   calque, tenu aux trois points où l'appartenance change (création, suppression, restauration — le motif de
   `noteInk`). `sceneDrawable` voit l'image sans rien changer : elle est un enfant du conteneur du champ.

### 2.4 Fusion vers le bas, « Aplatir en image » (règle d'exactitude du 30/09, leçon n°174)

- **Deux calques neutres** (Normal, 100 %, visibles) : la fusion reste exacte avec des images. La fusion recrée les
  objets du dessus en tête d'`order` dans le calque du dessous (`onMergeDown`, `main.ts:21140`, boucle `addStroke`
  vers `:21363`) : une photo du dessus arrive au-dessus de l'encre du dessous, un dessin du dessus au-dessus d'une
  photo du dessous. **Fusionner un calque vectoriel dans un calque photo ne pixellise RIEN** — le dessin garde son
  zoom infini, ce que Procreate ne peut pas offrir. ⚠️ Cette boucle recopie les traits PAR ÉNUMÉRATION DE CHAMPS
  (`addStroke(s.points, s.originX, …)`) : une image doit passer par un copieur par genre (`cloner(rec, calque)`),
  même chose pour dupliquer et copier vers un calque — inventaire en T0.
- **Aspect non neutre** : le refus nommé d'aujourd'hui reste ; il gagne un bouton **« Aplatir en image »** : le
  composite des deux calques, TEL QU'AFFICHÉ, est rendu dans une nouvelle image (densité = celle de l'écran sur la
  boîte d'encre des deux calques, plafonnée à 4 096 px de côté ; si le plafond abaisse la densité, c'est dit), qui
  remplace leur contenu dans le calque du dessous, en un pas d'annulation. C'est exactement Procreate (qui est
  raster), et c'est dit : « le résultat est une image de 3 200 × 2 100 px : au-delà de ×1,4 elle sera floue. ⌘Z rend
  les deux calques ». Pixelliser un seul calque (« Rasterize » de Procreate) = le même code sur un calque (T9).

---

## 3. La résolution en zoom infini (question 2)

### 3.1 Ce qu'on voit

Photo de 4 000 × 3 000 texels posée aux 2/3 d'une vue de 1 440 × 900 à dpr 2 : 960 px CSS de large à ×1, soit
**2,08 texels par px machine**.

| Zoom | Un texel couvre | Ce qu'on voit (filtre Lisse / Net) |
|---|---|---|
| ×0,01 | 0,05 px | la photo tient en ~10 px : réduction par mipmaps (moyenne juste, sans scintillement au pan) |
| ×1 | 0,48 px machine | la photo nette (niveau 2 048 suffisant, § 3.4) |
| ×2 | ~1 px | pleine résolution (niveau 4 096) |
| ×10 | 4,8 px | douce / carrés de 5 px ; au-delà de ×2 aucun détail n'existe, il ne s'en invente pas |
| ×100 | 48 px | une mosaïque de grands aplats fondus / carrés |
| ×10⁴ | 4 800 px | 1 à 4 texels à l'écran : un dégradé très lent / 1 à 4 à-plats |
| ×10¹² | 4,8·10¹¹ px | l'écran est DANS un texel (probabilité qu'un bord de texel le traverse ≈ 3·10⁻⁹) : une couleur unie |
| photo posée à ×10⁹, vue depuis ×1 | — | un point de sa couleur MOYENNE (dernier mipmap), puis rien sous 0,05 px (culling) |

**Politique** : l'image reste ce qu'elle est à tout zoom — jamais de disparition, de fondu ou de « relève » qui
changerait ce qu'on calque (§ 10, Q4 pour l'option inverse). La vraie réponse au calque profond n'est pas de
grossir une photo à ×10⁶, c'est de **poser la photo à ×10⁶** (§ 1.3) : chaque nœud a sa propre densité de texels.

### 3.2 Le filtre

Défaut **Lisse** (bilinéaire), le défaut que la page *Interpolation* de Procreate annonce (sa page *Interface*
dit Nearest : le manuel se contredit, relevé `4-…md:1208`) — pour une photo à décalquer, des carrés de 5 px à ×10
gênent plus qu'un flou. **Net** = plus proche voisin AUX BORDS ANTIALIASÉS (poids lissé sur un px écran au passage
d'un texel, `fwidth`) : les carrés restent nets sans escalier ni scintillement quand le canevas tourne. **Bicubique**
au choix. Le sélecteur est celui de TR6 (`ecarts-v1.md`), dans la barre de transformation quand la sélection
contient une image, et il est non destructif : changer d'avis ne coûte rien.

### 3.3 L'exactitude au fond du zoom

Trois sites de quantification, la même loi `magnitude × 2⁻²⁴` que l'encre (`zoom-profond.md` § 1.3) :

- **Les sommets** : une photo vue à ×10¹² a des coins à 10¹⁵ px. Parade : aucun sommet n'est produit par le GPU à
  partir d'une grande grandeur. À chaque frame où la caméra bouge (le motif de `layoutReference`), le CPU compose
  en f64 `H = vue(nd) ∘ M` et émet le quadrilatère DÉCOUPÉ à la vue + 1 px (le clip de `zoom-profond.md` § 2.5 : une
  correction, pas une optimisation) — 4 à 8 sommets, < 1 µs.
- **Les coordonnées de texture** : en f32, u ∈ [0, 1] a un pas de 1,2·10⁻⁷, soit 4,9·10⁻⁴ texel sur 4 096 : dès qu'un
  texel dépasse ~2 000 px machine, les bords de texel sautent par paliers de plusieurs px ; et la précision
  sous-texel des filtres matériels (8 bits sur la plupart des GPU) décale un bord « Net » de texel/256.
- **Le remède, un repère de texels ANCRÉ** : le CPU choisit en f64 le coin de texel (entier) le plus proche du
  centre de l'écran et passe au fragment `H⁻¹` ré-exprimée par rapport à ce coin. Les coordonnées locales sont
  alors petites, un bord de texel est un zéro de ces coordonnées, placé à ~6·10⁻⁸ × 1 440 ≈ 10⁻⁴ px près.
- **Deux régimes, une bascule uniforme par image** (pas de divergence de branche) : RÉDUCTION et grossissement
  modéré (texel ≤ 64 px machine) = échantillonnage MATÉRIEL (mipmaps trilinéaires, une lecture) ; GROSSISSEMENT
  fort = `texelFetch` des 1, 4 ou 16 texels voisins (Net, Lisse, Bicubique) et poids calculés dans le repère ancré.
  Au-delà de 64 px par texel, l'écran porte au plus ~45 × 28 texels : toujours les mêmes en cache.
- **Nœuds** : image du nœud de la caméra ou d'un ancêtre avec `log₂ zoomₐ ≤ 48` → `camera.poserVue(nd)` et le
  calcul ci-dessus (erreur f64 ≤ 1/32 px, § 6.5 de `zoom-profond.md`). Ancêtre plus lointain (`> 48` bits) : l'écran
  est dans un texel (un texel y dépasse 7·10¹⁰ px) — V1 = un quad plein écran de la couleur échantillonnée au centre,
  position calculée en f64 arrondie ; un bord de texel qui traverserait l'écran (probabilité ≤ 10⁻⁷) serait décalé,
  c'est écrit ; l'arithmétique exacte de « 2b » (`zoom-profond.md` § 6.6) le corrigera si un banc le montre.
  Image d'un nœud DESCENDANT : minuscule, le dernier mipmap ou le culling existant (`minWorld`).

### 3.4 La politique de résolution : trois options chiffrées

Mémoire GPU (RGBA8 ; « +mips » = ×4/3) :

| Surface | Brut | +mips |
|---|---|---|
| 8 064 × 6 048 (48 Mpx) | 195 Mo | 260 Mo |
| 4 032 × 3 024 (12 Mpx, téléphone) | 48,8 Mo | 65 Mo |
| 4 096 × 3 072 | 50,3 Mo | 67 Mo |
| 2 048 × 1 536 | 12,6 Mo | 16,8 Mo |
| 1 024 × 768 | 3,1 Mo | 4,2 Mo |
| 256 × 192 (vignette) | 0,20 Mo | 0,26 Mo |

| | **R1. Texture unique réduite à 2 048** (l'actuelle `reference.ts:57`) | **R2′. Niveaux entiers à la demande, plafond 4 096, original gardé** (recommandé V1) | **R3. Pyramide de tuiles 512² en réserve commune** |
|---|---|---|---|
| Netteté à ×1 plein écran sur l'Air (1 920 px machine de photo) | déjà agrandie ×0,94 → juste ; floue dès ×1,1 | nette jusqu'à ×2,1 (texel = 1 px machine) | nette jusqu'à la résolution de l'original (×4 pour 48 Mpx) |
| GPU pour 10 photos 12 Mpx visibles à ×1 | 10 × 16,8 = 168 Mo, fixe | ~17 Mo par photo à ×1 (niveau 2 048), 67 Mo pour celle qu'on regarde de près ; plafond du budget | ~40 Mo par écran plein, quelle que soit la taille des images ; réserve fixe 96 Mo |
| Ressources GPU | une texture par image | vignette + ≤ 1 niveau par image visible, sous budget LRU | une réserve de N textures, indépendante du document |
| Travail | fait | décodage par niveau (Worker), bandes, LRU | découpe en tuiles avec gouttières (bilinéaire sans couture), résidence par tuile, relève par l'ancêtre, cache CPU des niveaux décodés |
| Risque | flou dès qu'on zoome : le cas d'usage même | une photo de 48 Mpx affichée à 4 096 | code de la taille d'une vague ; décodage partiel impossible par `createImageBitmap` sans décoder tout l'original |

**Recommandation : R2′ en V1, R3 plus tard si un document réel le réclame** (scans > 16 Mpx regardés de près,
import PDF/PSD de GA2/P5). Les chiffres qui décident : une photo de téléphone (12 Mpx) tient ENTIÈRE dans le niveau
4 096 ; ses 67 Mo ne sont téléversés que si on la regarde de près ; l'original non réduit reste dans le document et
sort tel quel en PDF et en SVG (§ 4.6). Le passage à R3 ne change ni l'enregistrement, ni le magasin, ni le format :
seulement le module de résidence.

Choix du niveau, par image et par frame (quelques multiplications) : le plus petit dont la densité ≥ la densité
écran machine au centre de la partie visible, borné au plafond ; une photo qui occupe 300 px ne demande que le 512.

### 3.5 Décoder, téléverser

- **Décodage** dans un Worker unique (`src/images/decodeur.worker.ts`) : `createImageBitmap(blob, { imageOrientation:
  'from-image', colorSpaceConversion: 'default', premultiplyAlpha: 'premultiply', resizeWidth, resizeHeight,
  resizeQuality: 'high' })`, un décodage à la fois (file ordonnée par priorité : niveau visible d'abord, préchargement
  du niveau suivant ensuite, abandon d'une demande périmée — leçon n°28). Estimé : 80-150 ms pour 12 Mpx sur l'Air
  (mesuré en T0). À l'import, le même passage calcule `opaque` (balayage alpha, sauf JPEG) et la vignette CPU
  (256 px, ~200 Ko : pioche fine, restauration après perte de contexte, pot de peinture plus tard).
- **Téléversement** : par BANDES de 256 lignes (`texSubImage2D`, 4 Mo sur 4 096 de large, estimé 1-2 ms) dans le
  ticker, **≤ 2 ms par frame, 1 bande au plus pendant un tracé** ; mipmaps générés sur GPU à la dernière bande.
  L'ancien niveau reste affiché jusqu'à la bascule atomique (leçon n°13). Pixi 8.19 ne sait peut-être pas téléverser
  une bande : T0 le lit au source (leçon n°8) ; sinon, GL brut sur la texture de Pixi, avec la discipline d'état de
  `tiles.ts` (`resetState` dans un `finally`, leçon n°175).
- **Jamais de canevas par image.** `reference.ts:198` crée un `<canvas>` pour réduire une image : une surface système
  par import. Toléré pour UNE référence, c'est la leçon n°170 en germe pour 128 images.

### 3.6 Le mur des ressources (leçon n°170)

Une ressource GPU par valeur du document exige un plafond écrit. Ici :
- **128 images par document** (256 à 16 Go+), refus nommé au-delà — c'est lui qui borne les vignettes résidentes
  (128 × 0,26 = 34 Mo GPU, 128 × 0,2 = 25 Mo CPU) ;
- **niveaux** : bornés par le budget (§ 3.8), donc ≤ ~10 textures de plus ;
- **ImageBitmap** vivants : 2 au plus (celui qu'on téléverse, celui qui arrive), fermés (`close()`) aussitôt copiés ;
- la SOURCE de téléversement qui ne consomme aucune surface système est tranchée en T0 par un micro-banc hors
  application (20 000 petites textures depuis un canevas, depuis un ImageBitmap fermé, depuis des octets ; perte de
  contexte observée et journal du système lu, méthode de la n°170). Défaut si le doute persiste : octets bruts
  (`getImageData` dans le Worker sur UN `OffscreenCanvas` réutilisé, transféré en `ArrayBuffer`).

### 3.7 Perte de contexte (A30)

`webglcontextrestored` (`main.ts:20539`) appelle déjà `stack.contexteRestaure()`. Le module d'images s'y branche :
vignettes re-téléversées depuis leur copie CPU dans la même tâche (25 Mo au pire, par bandes s'il le faut), niveaux
supérieurs redemandés à la file (les originaux sont sur le disque), programme du shader recréé — le P0 ouvert
« useProgram: program not valid » après restauration concerne AUSSI ce shader : T3 ne se committe pas sans le banc
`banc:contexte` étendu aux images (§ 9).

### 3.8 Budgets (adaptatifs, accord du 17/07)

| | Air 8 Go (plancher) | 16 Go et plus |
|---|---|---|
| Niveaux résidents (GPU) | 160 Mo (deux 4 096 de près + marge) | 320 Mo |
| Vignettes (GPU / CPU) | ≤ 34 / 25 Mo (128 images) | ≤ 68 / 50 Mo (256) |
| Décodage transitoire (Worker) | ≤ 110 Mo (un 12 Mpx décodé + sa réduction) | idem |
| Téléversement par frame | ≤ 2 ms (≤ 1 bande pendant un tracé) | idem |
| Passe d'image plein écran (GPU) | ≤ 1,5 ms, mesurée par relecture d'un pixel (les minuteries mentent, spike D0′) | — |

Budget dépassé : les images les moins récemment vues redescendent d'un niveau (plus floues), jamais de trou ; le
HUD `d` affiche « images : 3 résidentes, 142/160 Mo ».

---

## 4. Le rendu (question 3)

### 4.1 De près : une maille par image dans le champ de son nœud

- **Où** : `stack.fieldFor(layerId, nd)` — le conteneur de ce champ, triable, qui reçoit déjà les chunks. L'image y
  est une maille propre (son shader, sa texture), pas une entrée de chunk : le format de sommet des chunks et leur
  shader ne sont PAS touchés (aucun trait existant ne change, garde §3.6 de la spec du moteur de brosses). Champ
  masqué (nœud injoignable, `cacherTout`) : l'image avec. `setFarHidden` la cache avec les chunks : elle est alors
  dans les tuiles (§ 4.3).
- **Montage** : par l'index spatial comme un trait (bbox monde de son quadrilatère), démontée hors vue par la purge
  d'époque ; **pas de fondu** quand elle apparaît par un geste (import, annulation) ni quand elle bouge (leçon n°47) ;
  fondu de naissance par TRAMAGE seulement en zone froide, comme l'encre (leçon n°35 : jamais d'alpha sous profondeur).
- **Chaque frame où la caméra bouge** : `H` en f64, clip à la vue, sommets en px écran, `H⁻¹` ancrée (§ 3.3), niveau
  choisi (§ 3.4) ; objet créé après le layout posé À LA CRÉATION (leçon n°34).
- **Shader** (`src/images/shader.ts`) : `highp` partout (TBDR Apple, angle mort c de la spec des brosses), les deux
  régimes, le filtre, la matrice de couleur, la teinte de sélection (uniforme), le tramage de naissance, `discard` à
  α = 0 pour une image à transparence ; texture `nearest` + `texelFetch` au grossissement, `linear-mipmap-linear` à la
  réduction (piège Pixi f de la spec des brosses : un `TextureStyle` explicite, et le banc asserte un texel non nul).
- **Transformation en cours** : la matrice de la maille suit la pointe à chaque frame (comme `layoutStrokeXform`) ;
  la bascule de B13/B16 (poignées et cadre en profondeur, 5082b01) couvre le cadre.

### 4.2 Pourquoi pas la « loupe »

La loupe ré-ancre un MESH de trait dont les sommets viennent du tessellateur (`zoom-profond.md` § 2.3). Une image n'a
que quatre coins ; les recalculer en f64 à chaque frame coûte moins que de ré-ancrer — les trois sites S1-S3 n'existent
pas pour elle. Aucune dépendance à la loupe, donc aucune au transitoire de la loupe.

### 4.3 Champ lointain (`tiles.ts`)

Les tuiles cuisent le document À PLAT, dans l'ordre (calque, `order`), par lots de sommets à couleur par sommet
(A31), profondeur de rang pour les gommes (A32), stencil pour écrêtage et Alpha Lock (A44). L'image y devient un
élément du tri :
- dans `processBake`, un `ImageRec` rend d'abord le lot en cours (`renderLot`), puis dessine son quad texturé dans la
  cible de la tuile par la racine persistante (leçon n°171 : jamais de racine neuve), à la profondeur de son RANG
  (une gomme plus récente du même calque la mord, comme de près) et sous l'état de stencil de son calque (elle MARQUE
  le bit « base » et le bit « propre » là où α ≥ ½ : un calque écrêté sur une photo, un Alpha Lock sur une photo) ;
- **opacité** : α = `alphaOf(calque)` × texel, en mélange normal sur le contenu de la tuile — plus juste que le
  pré-mélange vers le papier des traits (leçon n°14 : même couleur perçue qu'en composite pour une photo seule dans son
  calque en Normal) ; modes de fusion approximés en Normal comme toute l'encre du champ lointain, jusqu'aux tuiles de
  calque (A44 2ᵉ moitié) ;
- **niveau** : celui dont la densité égale celle de la tuile ; s'il n'est pas résident, la meilleure disponible (la
  vignette l'est toujours) et la tuile est marquée « à recuire » à l'arrivée du niveau (invalidation par la bbox de
  l'image) — jamais une attente qui bloque la couverture (leçon n°13), jamais un job qui survit à son niveau (n°28) ;
- la tuile à profondeur et stencil (`cibleGomme`, `tiles.ts:430`) sert telle quelle.

### 4.4 Une fonction, trois cuiseurs (et pas un troisième système)

`dessinerImage(rec, cible, repère, niveau, étatDeStencil)` est l'UNIQUE écriture d'une image dans une texture hors
écran. Elle sert : (1) la tuile du champ lointain (§ 4.3) ; (2) la **tuile de calque** de D3′ (`moteur-brosses/spec.md`
§ 6 ter), qui cuit le composite ordonné d'un calque sous le masque de ses traits doux — une photo sous un coup
d'aérographe y est un élément du bake ordonné, au `detail` de la tuile ; (3) l'**estompe** de H (le doigt sur une
photo lit la cible du calque de près, et le bake la redessine par cette même fonction). La maille de près (§ 4.1) et
cette fonction partagent le shader et le calcul de `H` (module `src/images/geometrie.ts`) : deux constructeurs d'une
même image divergeraient au premier correctif (n°66). Le magasin d'images (§ 5.1) n'est pas un système de rendu : ce
sont les DONNÉES de l'image, comme les points sont celles d'un trait.

### 4.5 Vignettes, Galerie, rejeu

- **Vignettes de calque et de document** : extraites du rendu, donc gratuites ; une vignette prise pendant qu'un
  niveau monte montre la vignette 256 : juste, pas vide (leçon n°54 : l'image n'a pas de fondu de naissance à l'import,
  donc rien à attendre ; en zone froide, le refus « champ en mouvement » existant la couvre).
- **Rejeu (timelapse, P2)** : l'image apparaît en entier à son `order`. `rejeuDebut` éteint les meshes et les champs
  des autres nœuds ; l'image étant dans le champ, elle suit — à prouver au banc du rejeu.
- **Calque privé** (Procreate : absent des vignettes de Galerie et du timelapse, présent à l'export) : § 10, Q9.

### 4.6 Export

- **PNG / JPEG** : le vrai composite, rien à écrire… sauf le **drain**. L'export capture dans une seule tâche
  synchrone (`exporter.ts` en-tête : aucune attente entre la pose et la restauration) ; or un niveau d'image se décode
  en asynchrone. D'où une **préparation** AVANT la tâche synchrone : les images du cadre, au niveau que demande la
  densité d'EXPORT (pas celle de l'écran), sont décodées et téléversées (`await`), puis la capture a lieu ; une image
  pas prête dans le délai se solde par un REFUS chiffré, jamais par une photo floue qui ment (mur n°1 de l'export).
  La cible d'export a profondeur et stencil depuis B54 (leçon n°137) : le banc le reprouve avec une image.
- **SVG** : `<image href="data:image/jpeg;base64,…" transform="matrix(a b c d e f)">` aux octets d'ORIGINE (PNG et
  JPEG ; WebP/AVIF transcodés en PNG, lus par peu d'éditeurs vectoriels), dans le groupe de son calque (opacité, mode
  déjà portés par `CalqueVectoriel`). Distort projectif (inexprimable en affine) : l'image est rastérisée avec sa
  déformation à la densité du devis, et le **devis l'annonce**. Gomme pixel sur une photo : mur n°3 existant,
  avertissement inchangé.
- **PDF** : JPEG → `/DCTDecode` avec les octets d'ORIGINE (aucun ré-encodage, taille = celle du fichier) ; autres →
  RVB + `/SMask` alpha en `/FlateDecode` (`CompressionStream('deflate')`, déjà employé `pdf.ts:334-338`) ; `/DeviceRGB`.
- **Orientation EXIF à l'export** : un JPEG « orientation 6 » passé tel quel serait tourné par certains lecteurs et
  pas par d'autres. L'octet d'orientation de la copie exportée est mis à 1 (patch de l'en-tête EXIF, sans
  ré-encodage) et la rotation passe dans la matrice. Profils : l'app convertit en sRGB au décodage ; le PDF sort les
  octets d'origine en `/DeviceRGB` — un original Display P3 y paraîtra un peu plus terne qu'à l'écran : écrit au devis
  (`/ICCBased` = plus tard).
- **`.encre`** : § 5.5.

---

## 5. La persistance (question 4)

### 5.1 Le magasin d'images

Un store `images` dans la base du DOCUMENT (chaque document a sa base, `persist.ts`), clé = empreinte :

```ts
interface ImageStockee {
  img: string            // SHA-256 hex des octets d'origine (crypto.subtle, une fois à l'import, hors chemin chaud)
  type: string           // image/jpeg…
  octets: Blob           // l'original, intact
  w: number; h: number   // orienté
  orientation: number    // EXIF 1-8 (pour l'export, § 4.6)
  opaque: boolean
  nom: string            // nom de fichier d'origine (calque, toast, bilan)
  vignette: Blob         // PNG 256 px : relecture sans décodage de l'original
}
```

- **Dé-duplication** : le même fichier importé deux fois, une image dupliquée, copiée, fusionnée = un seul original.
  Le SHA-256 ne sert qu'à l'import et à la relecture d'un `.encre` : il n'entre JAMAIS dans la boucle de dessin
  (l'anti-pattern « hash cryptographique du document dans la boucle » du CLAUDE.md n'est pas concerné — à dire à la
  garde d'entrée).
- **Partagé** : les formes et grains-image du moteur de brosses (`moteur-brosses/spec.md` § 3.3 : « la table
  d'images ») vivent dans CE magasin, avec la même clé, la même purge et la même région `.encre`. Un seul magasin de
  pixels par document.
- **Index en mémoire** au chargement : `img → { w, h, opaque, orientation, nom }` (quelques centaines d'octets par
  image) ; les octets ne sont lus qu'au décodage (un `Blob` IndexedDB reste sur le disque tant qu'on ne le lit pas).

### 5.2 La version de la base, montée PARESSEUSEMENT

Créer un store exige d'ouvrir la base en version 2 (`DB_VERSION = 1`, `persist.ts:76`, stores créés `:250-251`).
Proposition : **une base ne passe en v2 qu'à sa PREMIÈRE image** (fermeture, réouverture en v2, `onupgradeneeded` crée
`images` ; le verrou d'écriture mono-onglet existant règle l'événement `versionchange` des autres onglets). Conséquences :
- un document sans image reste en v1, **identique à l'octet** (le corpus de bancs ne bouge pas) ;
- un build ANTÉRIEUR (dont `main` à 799d752) qui ouvre une base v2 reçoit `VersionError` : il REFUSE au lieu de lire
  des images comme des traits et de les réécrire (le R9 de l'aplat, fermé ici par construction) — ce refus doit être
  vérifié en T0 sur 799d752 et HEAD (qu'il n'écrive rien, et que le message ne soit pas « document vide ») ;
- les enregistrements d'image dans `strokes` portent `v: 4`, pour qu'un lecteur futur puisse distinguer sans deviner.
- **Filet** : avant la montée en v2, la copie de secours existante (`ecrireSecours`, qui ÉNUMÈRE les stores,
  `persist.ts:1778`) est prise — le geste est irréversible pour les anciens builds.

### 5.3 L'ordre des écritures

1. Import : l'original est écrit dans `images` dans SA transaction, AVANT que l'objet puisse partir au disque ; l'objet
   est affiché aussitôt (depuis la mémoire) mais son premier `flush` attend la confirmation (`magasin.ecrit(img)`,
   une promesse). Échec (quota, base refusée) : l'objet est retiré hors historique et c'est dit (§ 1.5). Jamais deux
   espaces (mémoire/disque) sans ré-alignement explicite (leçon n°36).
2. Quota : `navigator.storage.estimate()` avant d'écrire un original de plus de 10 Mo ; la demande de stockage
   persistant existe déjà (`demanderStockagePersistant`, `main.ts:24160`).
3. Objet persisté sans original (base abîmée) : « photo manquante », § 1.5.

### 5.4 Purge, Galerie, secours

- **Purge au chargement**, dans la transaction de chargement, comme celle des effacés (`persist.ts:747-760`) : un
  original qu'aucun objet NON effacé (ni forme de brosse) ne désigne est supprimé. Pendant la session, rien n'est
  purgé (l'annulation d'une suppression doit retrouver l'original ; l'historique ne survit pas au rechargement,
  leçon n°37).
- **Dupliquer un document (Galerie)** : `copierBase` (`galerie.ts:372-430`) copie `['strokes', 'meta']` PAR LISTE —
  une image y serait perdue en silence. Il doit énumérer `objectStoreNames` comme la copie de secours le fait déjà, et
  créer la base cible à la version de la source. C'est un site de T1, avec son banc.

### 5.5 `.encre` v2

Le conteneur (gzip ; magie, manifeste JSON, région binaire alignée sur 4, `encre.ts` en-tête) gagne une **région
images** après celle des points : les originaux bout à bout, alignés sur 4 ; le manifeste gagne `images: [{ img, type,
w, h, orientation, opaque, nom, off, n }]` et les objets `forme: 'image'`. Règles :
- `version: 2` **seulement si le document a des images** ; sans image, fichier identique à l'octet (la discipline de
  `guides` et `texte` dans le manifeste) ; un lecteur v1 refuse déjà une version plus récente (`encre.ts:503`) ;
- à la relecture, chaque original est RE-HACHÉ : empreinte fausse → « photo manquante » NOMMÉE dans le bilan, le reste
  du document relu (§ 10, Q12) ;
- écrit en FLUX (`new Blob([entête, manifeste, points, …originaux]).stream().pipeThrough(CompressionStream('gzip'))`) :
  les `Blob` d'origine ne passent jamais par le tas JS — l'export d'un gros document (A35) est déjà un point ouvert,
  les photos ne doivent pas l'aggraver. Coût : gzip sur du JPEG ne gagne rien et coûte du CPU hors chemin chaud ;
  accepté (un seul conteneur, une seule convention).
- Effacés exclus, comme les traits (`corbeille: 'exclue'`) : seuls les originaux désignés partent.

---

## 6. L'entrée (question 5)

### 6.1 Formats

| Format | V1 | Note |
|---|---|---|
| JPEG, PNG, WebP, AVIF, GIF (1re image), BMP | oui | décodés par le navigateur |
| HEIC | si le navigateur le décode (Safari), sinon refus nommé avec la sortie | pas de décodeur WASM : libheif est LGPL, contraire à « tout MIT » (§ 10, Q11) |
| SVG | non en V1 (V1.1 : rastérisé par UN `OffscreenCanvas` réutilisé, 4 096 max) | un SVG en TRAITS est un autre chantier (vectorisation, import) |
| PDF | non (GA2 : une page par image, pdf.js Apache 2.0 à valider) | |
| PSD | non (P5 : image composite du PSD, puis calques) | Procreate aplatit à l'insertion |

### 6.2 Orientation, profils, alpha

`imageOrientation: 'from-image'` explicite (le défaut a changé selon les versions : T0 le vérifie sur Chrome et Safari
avec un JPEG orientation 6) ; `w`/`h` enregistrés APRÈS orientation. `colorSpaceConversion: 'default'` : les photos
Display P3 d'iPhone sont converties en sRGB (le canevas est sRGB) ; perte de gamut nommée, CMJN/ICC restent P6 bis.
`premultiplyAlpha: 'premultiply'` : c'est ce que le mélange de la cible attend (sinon franges sombres aux bords d'un
PNG détouré).

### 6.3 Glisser-déposer

Le filet de `nav.ts:1070-1090` (qui empêche la page de partir) ignore aujourd'hui toute image. Il route désormais :
fichiers image → insertion au point de dépôt ; `.encre` → inchangé ; polices → le panneau de texte les prend avant lui
(`defaultPrevented`, déjà lu). Une image glissée depuis un ONGLET n'arrive pas toujours comme fichier : `text/uri-list`
ou `text/html` → `fetch` (CORS) ; refusé par le site → « ce site ne permet pas de copier l'image : enregistre-la puis
dépose le fichier ». Le comportement réel de Chrome et Safari est relevé en T0 (Finder, Photos, onglet), pas supposé.

### 6.4 Coller

Aujourd'hui ⌘V affiche « Rien à coller » (`main.ts:25979`). P4 écoute l'événement `paste` : `clipboardData.items` de type
`image/*` → insertion au centre de la vue. Articulation avec P5 (« presse-papiers réel ») : un seul presse-papiers,
comme sur iPadOS. La copie INTERNE de P5 écrira aussi le système (image PNG + données maison) ; au collage, des données
maison présentes → collage interne (vectoriel), sinon une image → insertion. Tant que P5 n'existe pas, le collage
interne d'une sélection garde sa priorité s'il y a une sélection copiée plus récente que l'ouverture du document.

---

## 7. Calquer (question 6)

### 7.1 Les réglages de l'artiste, en V1

- **Opacité du calque** : LE réglage du calque (Procreate) ; un curseur rapide dans la rangée du calque photo (P6
  calques : opacité dépliée dans la liste).
- **Verrouiller la photo** (verrou d'OBJET, `locked`, T15 — décision du 08/11, image-T8c : pas le verrou du calque,
  qui reste dessinable) : l'insertion le PROPOSE à la sortie de la transformation (« Verrouiller la photo ? » en
  pastille, un tap) — l'accident n° 1 du calque est de déplacer sa photo en dessinant.
- **Désaturer** et **Atténuer** (éclaircir vers le papier de 60 %, la « photo pâle » du calque de mise en place), au
  menu de l'image : une matrice de couleur par image, non destructive, un pas d'annulation, exportée telle quelle en
  PNG (et en SVG/PDF par un filtre `feColorMatrix` / une image pré-calculée — T7).
- **Filtre** Net / Lisse / Bicubique (§ 3.2).
- Pipette sur la photo pour prendre ses couleurs : existe.

### 7.2 La fenêtre de référence flottante (Reference Companion)

Procreate : Actions → Canvas → Référence, fenêtre flottante déplaçable et redimensionnable, zoom/pan et pipette
DEDANS, modes Canvas / Image / Face ; jamais exportée. V1 : **mode Image** (une photo du magasin, donc persistée avec le
document — AP5), pose de la fenêtre dans les métas, pipette dedans (lecture d'UN pixel de son canevas 2D : une seule
surface système, pour la fenêtre, jamais une par image). Le mode **Canvas** (le document entier en direct — la
mini-carte dont un canvas infini a le plus besoin) est AP4, P1 à part : même fenêtre, autre source. Mode Face : hors
périmètre (matériel).

### 7.3 Le sort de `reference.ts`

L'image ancrée au monde HORS document (`reference.ts`, vague 7 T9, et le correctif A22 `referenceSous`) couvrait
« décalquer » faute de mieux ; le calque photo le fait mieux (persisté, exporté si on veut, gommable, transformable,
opacité de calque), la fenêtre flottante couvre « regarder sans que ça fasse partie de l'œuvre ». Proposition : la
retirer en T8 (panneau, `referenceSous` dans `compose`, `banc:reference` remplacé), sans migration (elle ne survit
pas au rechargement). § 10, Q8.

---

## 8. Pot de peinture et pipette (question 7)

- **Pipette** : lit les pixels du composite ou du calque actif (`activeRoot`) : la photo en fait partie, rien à faire.
  Banc : la couleur d'un texel au centre à ×1 et à ×10⁴ (±1/255 en Lisse au centre du texel).
- **Pot de peinture** : le noyau (`src/remplissage/`, T1 fait) rastérise un masque depuis la GÉOMÉTRIE vectorielle du
  document dans un Worker. En V1 **les images ne font pas barrière** : on remplit sous l'encrage d'un calque de
  référence, la photo n'est qu'un fond (le flux d'encrage de Procreate). Le lot du Worker ignore les `ImageRec` (un
  site de la T4 du pot de peinture), et une graine posée sur une photo remplit la zone bordée par l'encre comme si la
  photo n'était pas là. **« Remplir d'après la photo »** (le flood de Procreate sur des pixels) est V2 : le Worker
  décoderait l'original à l'échelle du masque (`createImageBitmap` recadré) et comparerait au seuil par pixel — l'entrée
  du noyau est déjà un raster.
- **Aplat et image dans un même calque** : les deux ont un `order` ; la règle de créneau du pot de peinture (§ 3.2 de sa
  spec) ne connaît que les gommes et les encres qui bordent — une image n'en fait pas partie.

---

## 9. Le plan en tranches (question 8)

Chaque tranche : un commit, garde `hot-path-guard` BLOQUANTE (prompt-type de `protocole-modif.md` § 4), banc ROUGE sur
HEAD puis vert, contre-preuve par sabotage, et le ressenti de Reda aux tranches ✋. Oracles d'image : images
SYNTHÉTIQUES générées par le banc (damier 64 × 48 texels de couleurs connues, grille d'un texel, dégradé, disque PNG à
α 50 %, JPEG orientation 6 fabriqué) et un **rendu de référence CPU en f64** (pour chaque centre de pixel : `H⁻¹`,
filtre appliqué aux texels connus) — la forme, pas une quantité (n°133) ; papier du document comme référence, jamais
un coin d'écran (n°131). Bancs de coût sur l'Air M2, Chrome VISIBLE (fenêtre occluse = GPU faux).

- **T0 — Vérifications et micro-bancs hors app (S).** (1) source de téléversement sans surface système (§ 3.6) ;
  (2) `createImageBitmap` en Worker, Chrome et Safari : orientation, profil P3, redimensionnement, alpha prémultiplié,
  temps de décodage 12 et 48 Mpx, pic mémoire, HEIC/AVIF ; (3) Pixi 8.19 au source : téléversement partiel, mipmaps,
  `TextureStyle`, restauration d'une texture à source octets ; coût d'une bande de 256 lignes et de `generateMipmap`
  4 096² ; (4) profondeur en chemin direct (question partagée avec le pot de peinture) ; (5) `dataTransfer` au dépôt
  (Finder, Photos, onglets) et `paste` après une capture d'écran ; (6) un build 799d752 et HEAD face à une base v2 ;
  (7) inventaire des lecteurs de `strokes[]` et des COPIEURS par énumération de champs (fusion, dupliquer, copier vers
  un calque, API `objets_*`, rejeu, lot du pot de peinture). Sortie : `docs/calque-image/t0-verifications.md`, qui peut
  amender ce document. **Arrêt** : si toute source de téléversement consomme une surface système, R2′ passe à une
  réserve fixe de textures réutilisées (le cœur de R3) AVANT T3.
- **T1 — Le magasin (M)** : `src/images/magasin.ts`, le Worker, l'empreinte, la vignette CPU, le store en v2 paresseux,
  `copierBase` qui énumère, la purge, la région `.encre` ; aucun objet, aucun rendu. `banc:images-magasin` : `.encre`
  d'un document sans image identique à l'octet à HEAD (corpus) ; aller-retour avec images, empreintes égales ; lecteur v1
  simulé qui refuse ; empreinte faussée → « manquante » NOMMÉE et le reste relu ; JPEG orientation 6 → `w`/`h` permutés
  et texel (0, 0) attendu ; même fichier deux fois → un original ; PNG à alpha → `opaque = false`, JPEG → `true` ; base
  sans image lue en v1, v2 après la première ; duplication de Galerie → originaux copiés ; quota plein simulé → refus,
  aucune écriture partielle ; orphelin purgé au rechargement, désigné gardé. Rouge : module absent. **Arrêt** : une
  montée de version qui échoue ou bloque un autre onglet plus de 3 s → revoir § 5.2 avant T2.
- **T2 — Le genre « image » dans le document (M, mécanique)** : l'union (ou le membre de plus), chaque site décidé,
  persistance `v: 4`, opérations d'historique (`add`, `erase`, `move`, `transform` dont la `StrokeGeom` apprend
  `{ originX, originY, m }`, `arrange`), opérations de calque par copieur de genre, sélection entière, crochet de banc
  `__encre.poserImage`. Pas de rendu. `banc:image-document` : posée par le crochet, elle survit au rechargement AU BIT
  (`m` en f64), à l'annulation/rétablissement, au déplacement, à la transformation, à la duplication de calque (même
  empreinte), à la fusion neutre (recréée en tête du dessous), à « vider le calque », à la suppression puis la purge ; le
  corpus existant reste identique au bit sur les documents sans image (même discipline que l'aplat). Rouge : perdue au
  rechargement.
- **T3 — Le rendu de près (L)** : maille, shader aux deux régimes, bandes opaque / flux et `coupuresDuFlux`, composite
  exigé par compteur, résidence (niveaux, budget, LRU, bandes), perte de contexte. `banc:image-rendu` :
  - *fidélité* à ×1, ×10, ×10³, ×10⁶, ×10¹² (nœud ancêtre ≤ 48 bits), canevas tourné de 30°, Distort : écart à l'oracle
    ≤ 2/255 hors bande d'antialiasing de 1 px, bord d'image ≤ 0,5 px, **bord de texel ≤ 0,5 px à ×10⁶ et ×10¹²** ;
    contre-preuve : régime matériel forcé à ×10⁶ → bord de texel faux de ≥ 4 px ;
  - *ordre* : 24 paires d'`order` consécutifs (n°42) image / encre opaque / surligneur / gomme pixel, image opaque ET
    image à alpha, dans un calque ; annuler → blanc → rétablir identique au pixel après le fondu (n°41) ; un seul calque
    (chemin qui serait direct) ≡ deux calques ; deux nœuds d'un même calque mesurés (réserve § 2.3, chiffrée, pas
    « verte ») ; contre-preuve : sans coupure du flux, la paire surligneur-avant / image / surligneur-après tombe ;
  - *coût* : p95 d'image ≤ 8,33 ms au pan avec 3 calques photo plein écran parmi 20 calques ; passe d'image plein écran
    ≤ 1,5 ms GPU (relecture d'un pixel) ; histogramme du téléversement par frame, maximum ≤ 2 ms ; octets GPU des images
    ≤ 160 Mo avec 10 photos 12 Mpx importées ; aucune croissance des surfaces système (compteur de T0) ;
  - *contexte perdu* (`WEBGL_lose_context`) → restauré, pixels à ≤ 1/255, zéro erreur console.
  Rouge : rien n'est rendu. **Arrêt** : passe plein écran > 3 ms → régime matériel seul jusqu'à 64 px par texel et
  régime ancré en 1 lecture (Net) au-delà, puis nouveau banc ; ordre à deux nœuds pire que celui des translucides → le
  dire à Reda avant T5.
- **T4 — Le champ lointain (M)** : `dessinerImage` dans la cuisson ordonnée, profondeur de rang, stencil, alpha de
  calque, niveau → recuisson à son arrivée. `banc:image-lointain` (et `banc:tuiles-calques` étendu) : peinture dense
  (24 000 traits, cas A30/A31) + 3 photos ; dézoom ×1 → ×10⁻³ sans une frame à trou ni flash (planche-contact, n°32) ;
  bascule chunks ↔ tuiles ≤ 2/255 de moyenne sur la photo (n°14) ; gomme pixel sur la photo visible en tuile ; calque
  écrêté sur une photo et Alpha Lock sur une photo exacts en tuile (contre-preuve : stencil non marqué par l'image →
  KO) ; vignette de calque non vide juste après l'import. Rouge : la photo disparaît en vue dense.
- **T5 ✋ — Le geste d'insertion (M)** : Actions → Ajouter (3 entrées), dépôt (fichiers, onglet), ⌘V, calque neuf
  nommé, pose aux 2/3 dans le nœud du regard, transformation ouverte, refus du § 1.5. `banc:image-geste` (harnais de
  l'atelier, vrais fichiers par `setInputFiles`, `DataTransfer` et `paste` synthétiques, cadence de main) : UN pas
  d'annulation qui retire calque et image ; calque au-dessus de l'actif ; centre à ≤ 1 px du point de dépôt ;
  transformation ouverte ; trois fichiers → trois calques ; HEIC dans Chrome → refus nommé, rien de créé ; import à
  ×10⁹ → image dans le nœud du regard, densité de texels identique à celle d'un import à ×1. **Ressenti de Reda**
  (10 min) : importer une photo de son téléphone, la caler, baisser l'opacité, la décalquer sur un calque au-dessus,
  zoomer sur un œil, dézoomer loin, rouvrir le document.
- **T6 — Transformer (M)** : matrice non destructive (déplacer, échelle, rotation, Distort, retourner), Interpolation
  (TR6), Taille réelle / Ajuster à l'écran, pioche sensible à la transparence, lasso entier, verrou. `banc:image-transform` :
  50 transformations successives ≡ la transformation nette (≤ 1/255 : la photocopie de photocopie n'existe pas) ;
  Distort ≡ l'oracle d'homographie ; annulation au bit ; un tap sur un pixel transparent atteint l'encre dessous ; un
  calque verrouillé refuse avec son message.
- **T7 — Export (M)** : préparation asynchrone puis capture PNG, SVG `<image>`, PDF `/DCTDecode` et `/FlateDecode` +
  `/SMask`, orientation normalisée, devis. `banc:image-export` : PNG ≡ écran avec un témoin où la PROFONDEUR décide
  (gomme pixel plus récente sur la photo, encre opaque plus ancienne dessous — n°137) ; SVG rastérisé par Chrome ≡ PNG ;
  PDF rastérisé par `sips` (macOS) ≡ PNG, à la tolérance du banc d'export ; JPEG intégré égal à l'original octet pour
  octet (hors l'octet d'orientation) ; Distort → image rastérisée + avertissement au devis ; export d'une zone jamais
  visitée : niveau préparé, jamais une photo floue.
- **T8 ✋ — Calquer (M)** — découpé le 08/11 en **image-T8a** (Désaturer / Atténuer), **image-T8c** (pastille et
  opacité rapide), **image-T8b** (ajustements exacts), **image-T8d** (fenêtre de référence, retrait de
  `reference.ts`), puis **image-T9** ; décisions au § 10. Texte d'origine : opacité rapide, pastille « Verrouiller la photo ? », Désaturer / Atténuer, ajustements de
  couleur sur les images (§ 1.4), fenêtre de référence flottante (mode Image, persistée), retrait de `reference.ts`.
  Banc : Désaturer ≡ oracle de luminance (Rec. 709) ; réglages relus après rechargement avec les DEUX valeurs de chaque
  booléen (n°80) ; ajustement Courbes sur un calque photo → message nommé, photo intacte ; fenêtre : pipette dedans,
  pose relue. **Ressenti de Reda** : une séance de décalque réelle.
- **T9 — Aplatir en image (M)** : bouton du refus de fusion non neutre, « Pixelliser le calque ». Banc : avant/après
  ≤ 1/255 au zoom de l'opération (Multiplier à 50 % sur une photo) ; ⌘Z rend les deux calques au bit ; le message dit
  la résolution et le zoom au-delà duquel elle floute.
- **Après (V2)** : découpe partielle d'une image au lasso et recadrage (un polygone de découpe dans l'enregistrement —
  l'arbitrage Clipper2 unique des aplats, `remplissage/spec.md` Q11) ; Warp et Liquify sur image ; R3 (pyramide de
  tuiles) si un document le réclame ; « Remplir d'après la photo » ; SVG, PDF (GA2), PSD (P5), `.procreate` (GA3) en
  entrée ; Galerie « importer une image = nouveau document » (GA1) ; mode Canvas de la fenêtre (AP4) ; vectorisation
  d'une photo en traits (chantier séparé, plus gros).

Effort : T0 S, T1 M, T2 M, T3 L, T4 M, T5 M, T6 M, T7 M, T8 M, T9 M. Dépendances : T2 après le genre « aplat » si
possible (§ 2.2) ; T4 AVANT T5 (Reda dézoomera : une photo qui disparaît en vue dense serait le premier constat) ;
T4 n'attend pas D3′, et D3′ réutilise `dessinerImage`.

---

## 10. Risques et questions à trancher

### Risques

- **R1 — Mémoire sur l'Air 8 Go.** Les budgets du § 3.8 sont des estimations ; un document de peinture dense (A30/A31)
  plus trois photos est LE cas à mesurer en T3/T4 (pic tenu, pas seulement le temps — n°171).
- **R2 — Une ressource par image** (n°170) : plafond écrit (128), ImageBitmap fermés, source de téléversement tranchée
  en T0 ; `reference.ts:198` montre le motif à ne pas recopier.
- **R3 — Ordre des images à transparence** : la coupure du flux a deux écrivains (routage, recuisson) ; si l'un
  l'oublie, un surligneur passe sous une photo au premier changement de zoom (n°40, n°66). Une fonction, un banc
  d'aller-retour de zoom (n°66 : une preuve de géométrie ne vaut qu'après un aller-retour).
- **R4 — Précision profonde** : repère de texels ancré prouvé à ×10¹² ; au-delà de 48 bits de zoom composé, bord de
  texel approximatif écrit (probabilité ≤ 10⁻⁷ par écran).
- **R5 — Saccades** : décodage hors fil principal, bandes ≤ 2 ms, rien pendant les 8,33 ms d'un tracé au-delà d'une
  bande ; l'import est un geste d'interface, jamais sur le chemin pointeur → pixel.
- **R6 — Perte de contexte** : re-téléversement des vignettes, niveaux redemandés, programme recréé ; le P0 « program
  not valid » doit être clos ou prouvé étranger aux images avant T3.
- **R7 — Les lecteurs de `strokes[]`** (le R2 de l'aplat) et les COPIEURS par énumération de champs (`addStroke(s.points,
  …)` de la fusion) : la garde au type rend visible, elle ne rend pas juste — tranche T2 longue et mécanique.
- **R8 — Compatibilité** : base v2 et `.encre` v2 refusés par les builds antérieurs (voulu) ; à vérifier sur 799d752
  (T0) ; filet = copie de secours avant la montée.
- **R9 — Export synchrone contre décodage asynchrone** : préparation avant capture, refus chiffré sinon.
- **R10 — Couleurs** : sRGB à l'affichage, octets d'origine en `/DeviceRGB` dans le PDF (un P3 y ternit un peu) ; écrit
  au devis.
- **R11 — Taille des fichiers** : un `.encre` avec 20 photos pèse ~80 Mo ; écriture en flux obligatoire (A35 ouvert).
- **R12 — Champ lointain approximatif** : modes de fusion d'un calque photo en Normal dans les tuiles jusqu'aux tuiles de
  calque (A44 2ᵉ moitié, D3′) ; la photo seule dans son calque à opacité réduite, elle, est juste.

### Questions à trancher (Reda / lead) — réponse par défaut « comme Procreate »

- **Q1** — Insérer = calque neuf (Procreate, défaut) ; « dans le calque actif » au maintien de ⌥ : utile, ou superflu ?
- **Q2** — Taille à l'insertion : **ajustée aux 2/3 de la vue** (défaut proposé, divergence : Procreate pose à la taille
  native sur un canvas borné, qui n'existe pas ici), avec « Taille réelle » et « Ajuster à l'écran » à un tap ?
- **Q3** — Filtre par défaut : **Lisse** (bilinéaire, page Interpolation de Procreate), Net et Bicubique au choix ?
- **Q4** — Au fond du zoom, l'image **reste** (couleur de son texel) : défaut ; ou s'estompe au-delà de sa résolution
  pour laisser voir le trait fin ?
- **Q5** — La gomme au trait **ne supprime pas** une photo (défaut, message une fois) ?
- **Q6** — Opacité **par image** en plus de celle du calque ? Défaut non (Procreate : l'opacité est au calque).
- **Q7** — Plafond d'affichage **4 096 px** de côté en V1 (une photo de 48 Mpx s'affiche à 4 096, l'original reste et
  sort entier en PDF/SVG) ?
- **Q8** — **Retirer** l'image ancrée hors document de `reference.ts` au profit du calque photo et de la fenêtre
  flottante (défaut) ?
- **Q9** — Le **calque privé** de Procreate (absent des vignettes de Galerie et du timelapse, exporté s'il est visible) :
  en V1 ?
- **Q10** — « **Aplatir en image** » proposé par le refus de fusion non neutre, avec la résolution annoncée (défaut
  oui : Procreate fusionne toujours) ?
- **Q11** — HEIC dans Chrome : refus nommé (défaut) ; aucun décodeur sous licence non MIT.
- **Q12** — `.encre` dont une photo est corrompue : relire tout le reste et montrer « photo manquante » (défaut), ou
  refuser le fichier entier ?
- **Q13** — Déposer plusieurs photos : un calque par photo, en cascade (défaut) ?
- **Q14** — Pastille « Verrouiller la photo ? » à la validation de la première transformation : aide, ou bruit ?

### Décisions du lead (08/11) — défauts retenus pour T8 / T9

1. **Atténuer** : 60 % vers le PAPIER du document, relu au rendu (le papier change, la photo pâle suit).
2. **Désaturer / Atténuer réversibles** : deux entrées COCHABLES de la barre de la photo, non destructives, un pas
   d'annulation chacune ; persistées (absentes = neutre, base et `.encre` identiques à avant).
3. **Ajustements EXACTS** sur les photos, oracle sur 512 couleurs OBLIGATOIRE (n°66 : deux écritures d'une formule) ;
   Courbes et Carte de dégradé ACCEPTÉES (§ 1.4 mis à jour). **Révisé le 08/11 (garde T8b-1)** : CUITS dans les
   niveaux par le Worker du décodeur (`ajust-pur.ts`, la seule écriture des formules), plus dans le shader — exact au
   bit, écart nul à l'oracle, HSB compris (§ 1.4).
4. **Plafond de 8 opérations** empilées par photo, puis refus nommé et « Pixelliser ».
5. **Pastille « Verrouiller la photo ? »** (Q14) : une fois par photo, 4 s, à la PREMIÈRE sortie de la transformation
   ouverte par l'insertion (Échap, vide, outil — pas une annulation ni une suppression), en mémoire seulement ; un tap
   pose le verrou d'OBJET de la photo (T15), pas celui du calque : l'accident visé est de DÉPLACER la photo, son calque
   reste dessinable ; sortie « Tout déverrouiller » (image-T8c).
6. **Fenêtre de référence** comme Procreate (ouverte en haut à droite, ¼ de l'écran, pipette au maintien dedans,
   position et taille par document, jamais exportée).
7. **Retrait de `reference.ts`** sans migration (Q8).
8. **Aplatir** en ISOLEMENT : le dessus cuit dans le dessous, le calque garde le mode et l'opacité du DESSOUS ; le
   comportement (un Multiplier du dessus ne voit plus les calques sous les deux là où le dessous est transparent) est
   dit dans le message (Q10).
9. **Contenu sous le pixel** au zoom de l'aplatissement : avertir, sans refuser.
10. **« Pixelliser »** au menu de chaque calque.
L'aperçu en direct des ajustements (image-T8b) est mesuré ; « geler la tuile pendant le glissé » est pré-validé si la
mesure l'exige. Révisé le 08/11 : de près, l'aperçu pendant le glissé est une cuisson à niveau RÉDUIT (≤ 512 px, au
Worker, la dernière demande seulement), la pleine résolution vient à l'engagement (image-T8b-2).
Décisions du lead pour image-T8b-2 (08/11) : en vue dense, l'aperçu reste invisible jusqu'à « Appliquer », comme
l'encre ; chaque « Appliquer » AJOUTE une opération (pas de fusion de deux HSB : elle changerait l'arrondi) ; une
photo à 8 opérations est laissée et nommée, le reste du calque s'ajuste.

**Papier masqué** (image-T8a, garde) : « Atténuer » vise TOUJOURS la couleur du papier du document, même caché — un
export PNG à fond transparent montre donc la photo atténuée teintée du papier. Décision du lead (08/11), comme Procreate
n'a pas d'équivalent : la photo pâle est un réglage de la photo, pas une transparence.
