# L'outil Dégradé — spécification

> 30/09/2026 (soir). Demande de Reda (feuille de route `atelier/feuille-de-route-finalisation.md` § P3) : « outil
> DÉGRADÉ : linéaire, radial (et angulaire), arrêts de COULEUR et d'OPACITÉ, poignées éditables sur le canvas, dans le
> calque actif, dans une sélection, sous Alpha Lock (le dégradé ne se pose que sur l'encre existante), dans un masque de
> calque (fondus), en mode de fusion ; vectoriel = net à tout zoom, éditable après coup ; exporté en PDF/SVG comme un
> vrai dégradé ». Mandat : `atelier/mandat-autonome.md` (« la puissance de Procreate avec du vectoriel en zoom infini »).
>
> Lu : le code de `vague10-theme` à 6a5db2f (dernier changement de `src/` : 3d3fd37 — les numéros de ligne sont ceux-là,
> les noms de fonction font foi ensuite) ; `remplissage/spec.md` et `t0-verifications.md`, `calque-image/spec.md`,
> `moteur-brosses/spec.md` § 2.5-3.6 et 6-6 ter, `zoom-profond.md` § 1.3, 2.3-2.5, 6.5-6.6, `lecons-erreurs.md` (titres,
> 14, 35, 40-42, 47, 52, 66, 79-80, 95, 131-137, 150-182), `protocole-modif.md`, `procreate-handbook/adjustments.md`,
> `referentiel/4-…md` § Gradient Map, `referentiel/ecarts-v1.md` (AJ1, SE1), `comparatif-procreate-2026-09/4-…md` § 3,
> `ui-procreate/4-…md` § 1. Aucun banc, aucun navigateur ; deux micro-calculs en Node pur (§ 3.4, § 6.2).
>
> Statut : **PROPOSITION**, à arbitrer (§ 10) avant toute ligne de code. Ce document **prend la suite** de
> `remplissage/spec.md` § 6, écrit le matin même, AVANT D1 (942e41a : les coupures du flux, le mesh doux), A31
> (297623f : la tuile en une passe), A44 (9a5fefa : le stencil des tuiles) et A53 (f14b041 : la garde du tracé). Il en
> garde le principe — **un dégradé est la PEINTURE d'un aplat** — et l'amende sur dix points (§ 11). Il ne touche pas
> `src/`.

## 0. En bref

- **Procreate n'a PAS d'outil dégradé** (manuel relevé en entier, 113 pages ; audit de septembre,
  `comparatif-procreate-2026-09/4-…md:85`) : seulement la *Gradient Map* des Ajustements, l'aérographe et le calque
  écrêté. La présentation retenue est donc « comme si Procreate l'avait fait » : l'outil vit dans **Ajustements**, là
  où Procreate range ses outils de toile (Liquify, Clone), avec SA grammaire — bande de mode en haut, panneau en bas,
  croix d'actions au tap, nœuds bleus, pastilles carrées, *Gradient Library* partagée avec la Carte de dégradé (§ 1).
- **Modèle** : une PEINTURE de l'aplat du pot de peinture (`AplatRec.peinture`), pas un genre à part (§ 2.1). La
  géométrie du dégradé est un **repère affine** (et non deux points A, B) : toute transformation affine le transporte
  exactement, l'export l'écrit tel quel (`gradientTransform`, `/Matrix`).
- **Rendu** : **un mesh par dégradé**, comme le trait doux de D1 et l'image — pas de « chunks de peinture ». Le shader
  évalue t par pixel (linéaire, radial, angulaire), cherche les arrêts dans des **tableaux d'uniformes** (pas de LUT :
  un arrêt dur reste net à ×10²⁰, et aucune texture par valeur du document, leçon n°170), interpole en **droit puis
  prémultiplie** (la règle SVG/PDF), en sRGB (« Classique ») ou OKLab (« Perceptuel »), tramé à ±½ LSB, en `highp`.
- **Place dans l'empilement** : opaque → bande opaque, profondeur `depthFor(order)` ; translucide, sous Alpha Lock ou
  en fondu → FLUX, par la mécanique des coupures qui existe depuis D1 (`attacherDoux`, `couperFlux`). Tout dégradé
  coupe le flux, qu'il soit translucide ou non : aucun écrivain de plus à tenir (leçon n°180).
- **Zoom profond** : **évaluation ANCRÉE** (les arrêts sont passés RELATIFS à la valeur de t au point d'ancrage,
  calculée en f64 sur le CPU) — un arrêt dur posé à ×1 est placé à 3·10⁻⁴ px près à ×10⁹, contre 6·10⁴ px sans (§ 3.4).
- **Champ lointain et tuiles de calque** : UNE fonction `dessinerDegrade`, le même shader, sous l'état de stencil de
  A44 — pas d'échantillonnage par sommet (§ 3.6).
- **Portée** : sélection à frontière > aplat touché > encre du calque (blend `alpha-lock` existant : exact au pixel à
  tout zoom, teinte VIVANTE) > calque écrêté neuf > vue (quatre coins, nœud du regard). **Le masque de calque n'existe
  pas** : V1 propose le **Fondu** (le dégradé en « gomme douce », destination-out, dans le calque) ; l'entrée dans le
  vrai masque attend le chantier P5 (§ 4.4).
- **Mode de fusion** : par le CALQUE du dégradé (26 modes, exacts, exportés), comme Procreate — pas par objet (§ 4.5).
- **Geste** : un MODE (pas un membre de `ToolKind`) : la sélection survit à l'entrée (`main.ts:6922` ne se déclenche
  pas), glisser A→B, poignées, deux pistes d'arrêts, Terminé / Annuler, un pas d'annulation par séance (§ 5).
- **Export** : linéaire et radial natifs en SVG et PDF (répéter / miroir compris), angulaire EXACT en PDF (fonction de
  type 4, `atan`), approché en SVG par secteurs (annoncé au devis), opacité exportée de façon robuste aux lecteurs qui
  prémultiplient, OKLab rééchantillonné à ≤ 1/255, Alpha Lock et Fondu par masque (§ 6).
- **Tranches** : G0 peinture au document → G1a rendu opaque → G1b flux / Alpha Lock → G2 champ lointain → G3 ✋ le geste
  → G4 ✋ arrêts et bibliothèque → G5 ✋ ré-édition et objets → G6 export → G7 Fondu → G8 masque (après P5) → G9 façade
  (§ 8). Dépendance dure : ColorDrop T2 (le genre « aplat ») et la moitié géométrique de T3.

---

## 1. Ce que Procreate offre vraiment, et la présentation « comme si Procreate l'avait fait »

### 1.1 Le constat

| Ce qu'un artiste Procreate fait pour un dégradé | Où c'est dans Procreate | Chez nous aujourd'hui |
|---|---|---|
| Peindre un fondu à l'aérographe (bord doux) | Brosses → Airbrushing | D1 (942e41a), derrière « Expérimental » |
| Deux aplats puis Flou gaussien | Ajustements → Gaussian Blur | `manques.md` M1 (le contournement actuel) |
| Recolorer par la luminance | Ajustements → **Gradient Map** : 8 préréglages, 12 points max, tap = couleur, tap sur la bande = point, maintien = suppression (`referentiel/4-…md:1475-1512`) | fait, fidèle : `ajust.ts:710-716` (`PointDegrade`, `DEGRADE_MAX = 12`), `:732` (8 préréglages), `:821` (`construireLutDegrade`, RVB linéaire, maintien aux bouts) |
| Colorier une forme en dégradé | nouveau calque + **Masque d'écrêtage** + aérographe, ou Alpha Lock + aérographe | écrêtage et Alpha Lock existent (`layers.ts:35-68`, `LayerRec.clip`, `alphaLock`) |
| **Outil « dégradé » (glisser A→B)** | **n'existe pas** — `adjustments.md:59-62`, `comparatif-…/4-…md:85` (« Procreate n'a pas cet outil non plus ») | — |

Les éditeurs vectoriels, eux, l'ont tous, avec le même vocabulaire : poignées sur la toile (début, fin, parfois une
troisième pour l'ellipse), arrêts sur une barre, deux pistes chez Photoshop (opacité au-dessus, couleur en dessous).
Espace d'interpolation : Photoshop propose depuis 2021 *Perceptual* (OKLab, désormais son **défaut**), *Linear* et
*Classic* ([Adobe](https://helpx.adobe.com/photoshop/using/gradient-interpolation.html)) ; CSS interpole en sRGB
prémultiplié pour les couleurs à l'ancienne et en OKLab prémultiplié sinon (CSS Images 4) ; SVG et PDF interpolent
dans l'espace du document (sRGB). Procreate ne documente pas l'espace de sa Gradient Map ; la nôtre est en RVB linéaire
(`ajust.ts:815-820`).

### 1.2 La grammaire reprise (d'après `ui-procreate/4-…md` § 1)

- **Où vivent les outils de toile de Procreate** : dans le menu Ajustements, quatrième groupe (Liquify, Clone —
  `ui-procreate/4-…md` § 1.1). Le Dégradé y prend place : il ne dépose pas d'encre au pinceau, il ouvre un MODE avec
  une signalétique sur la toile et une sortie, exactement comme eux. La barre haute reste aux dix boutons de Procreate
  (feuille de route P6).
- **Bande de mode** C1 (36 px sous la barre haute) : glyphe, nom, valeur, caret ▾ qui ouvre un segmenté C2.
- **Panneau bas** C3 : les réglages ; **Terminé** en pastille pleine, **Annuler** en texte seul.
- **Tap sur la toile** (sans glisser) → la croix d'actions : Terminé (haut) · Défaire (gauche) · Aperçu maintenu
  (centre) · Annuler (droite) · Réinitialiser (bas).
- **Nœuds** : bleus pour position/échelle (Transform) — ici A et B ; **pastilles carrées à liseré blanc** pour les
  couleurs (l'éditeur de la Gradient Map, `ui-procreate/4-…md` § 1.3) ; le sélecteur de couleur s'ouvre AU-DESSUS de la
  pastille.
- **Bibliothèque de dégradés** (*Gradient Library*) : titre + « + », cartes nom + barre, carte active en relief — la
  MÊME que celle de la Carte de dégradé, qui gagne au passage l'enregistrement de dégradés perso (écart AJ1).
- **Zéro prose** dans l'interface.

---

## 2. Le modèle (question 1)

### 2.1 Genre à part, ou peinture d'aplat ? — **Peinture d'aplat**

| | A. Genre `forme: 'degrade'` (zone + paramètres) | **B. `AplatRec.peinture: 'unie' \| dégradé`** |
|---|---|---|
| Lecteurs de `.points` à trancher (`t0-verifications.md` § 3 : 50 fonctions, 73 lignes) | une 2ᵉ branche par site, ou un « a des anneaux » partagé qui est déjà B | **zéro de plus** : le dégradé EST un aplat pour la pioche, le lasso, la gomme, la transformation, la copie, la persistance des anneaux |
| Membres de l'union `StrokeRec` (chaque `switch` exhaustif) | 4 (trait, aplat, image, dégradé) | **3** |
| ColorDrop puis « en dégradé » ; « Modifier le dégradé » ↔ uni | remplacer l'objet (id neuf ; l'`order` à re-garantir) | **même objet**, op `peinture` avant/après |
| Persistance | anneaux + paramètres, un genre de plus à relire | **un champ JSON** (`peinture`) dans les métadonnées de l'aplat |
| Export | un 2ᵉ chemin de zone | le chemin `evenodd` de l'aplat (T8) + un `fill` dégradé |
| Sites propres au dégradé | tous ceux de B + la zone | **≈ 25**, énumérés au § 2.6 et au § 3.2 |
| Risque | deux objets de zone qui divergent au premier correctif (n°66) | un aplat qui se rend par deux chemins (chunk si uni, mesh si dégradé) : UN prédicat, § 3.2 |

**Décision : B.** Le genre à part redoublerait l'aplat — les « deux constructeurs » de la leçon n°66 à l'échelle du
document, que `remplissage/spec.md` § 3.7 et `calque-image/spec.md` § 2.1 écartent déjà pour la même raison.

### 2.2 La peinture

```ts
// src/degrade/peinture.ts — module PUR (ni DOM, ni Pixi), testable en Node
type Peinture = { genre: 'unie' } | PeintureDegrade          // absente = { genre: 'unie' }

interface PeintureDegrade {
  genre: 'degrade'
  forme: 'lineaire' | 'radial' | 'angulaire'
  /** ESPACE DU DÉGRADÉ → px de DESSIN de l'aplat (relatifs à originX/Y), affine, f64 :
   *  [a, b, c, d, e, f] : x = a·u + c·v + e ; y = b·u + d·v + f.
   *  A = (e, f) = image de (0, 0) ; B = image de (1, 0) ; la 3ᵉ colonne (c, d) = image de (0, 1) − A.
   *  Linéaire : t = u. Radial : t = √(u² + v²). Angulaire : t = atan2(v, u) / 2π ramené à [0, 1). */
  repere: [number, number, number, number, number, number]
  couleurs: { t: number; hex: string }[]   // 2 à 12, t ∈ [0, 1] triés ; deux t égaux = ARRÊT DUR
  opacites: { t: number; a: number }[]     // 1 à 12 ; un seul arrêt à 1 = piste neutre
  etendue: 'prolonger' | 'repeter' | 'miroir'
  espace: 'srgb' | 'oklab'                  // « Classique » | « Perceptuel »
  role: 'peindre' | 'fondu'                 // fondu = destination-out, § 4.4
}
```

- **Pourquoi un repère et pas A, B** (amendement 3) : sous une échelle non uniforme (Transformer → Libre), un radial
  devient une ELLIPSE et les iso-lignes d'un linéaire cessent d'être perpendiculaires à A→B ; deux points ne peuvent
  pas le dire, une affine si. L'interface ne montre que A et B tant que le repère est une similitude ; après une
  transformation non uniforme elle montre l'ellipse (ou les iso-lignes obliques) telle qu'elle est, et glisser B
  applique à la 3ᵉ colonne la même similitude autour de A (le biais est gardé, jamais jeté en silence).
- **Deux pistes** (couleur, opacité), interpolées SÉPARÉMENT et en valeurs DROITES, puis prémultipliées : c'est la
  règle de SVG (`stop-color` / `stop-opacity`) et de PDF (fonction de couleur + masque d'opacité) — l'export montre la
  même image (§ 6). Le piège « rouge → transparent qui passe par le noir » n'existe pas : la couleur d'un arrêt
  d'opacité 0 est celle de la piste couleur.
- **Maintien aux bouts** (hors de [t₀, tₙ]) comme `construireLutDegrade` (`ajust.ts:821`) ; `prolonger` = ce maintien.
- **Invariants** : `rec.color` = premier arrêt de couleur (repli des chemins qui ne savent qu'une couleur : History,
  vignette de liste) ; `rec.alpha` = 1 (l'opacité globale est portée par les arrêts — le curseur « Opacité » du
  panneau les ÉCRIT, il n'est pas une seconde vérité) ; **translucide** ⇔ un arrêt d'opacité < 1 ou `role = 'fondu'`
  ou `rec.alphaLocked`.
- **Une seule fonction t → rgba côté CPU** (`evaluer(p, t)`, f64) : elle sert l'aperçu de la barre, la bibliothèque,
  les deux exports, les vignettes de préréglage et l'ORACLE des bancs. Le shader en est la seconde écriture
  (inévitable : GLSL) ; les deux sont LIÉES par un banc au pixel, comme la couverture de D1 est liée à son oracle f64
  (« ≤ 0,5/255 contre l'oracle dans Pixi »). La leçon n°66 est tenue par la preuve, pas par le partage de code.
- **Normalisation** (le jumeau de `normaliserDegrade`, `ajust.ts:781`) : t borné et fini, tri stable (deux t égaux
  gardent leur ordre = arrêt dur), 12 au plus par piste (plafond NOMMÉ au toast), hex relu, `repere` inversible
  (déterminant ≥ 10⁻¹² × norme², sinon refus nommé).

### 2.3 Persistance, versions

- IndexedDB : `SavedStroke` (`persist.ts:77`) et `.encre` (`EncreStrokeMeta`, `encre.ts:94`) gagnent `peinture?`
  sur les enregistrements d'aplat — un objet JSON (le `repere` en f64 y fait l'aller-retour au bit). Absent = uni.
- **Compatibilité** : le champ `v` d'un trait n'est JAMAIS relu (aucune lecture de `.v` dans `main.ts`/`persist.ts`) ;
  la protection contre un build antérieur vient de la version de la BASE (`DB_VERSION = 1`, `persist.ts:75` ; un build
  plus ancien reçoit `VersionError` → « écrit par une version plus récente », `persist.ts:1602-1603`) et du conteneur
  (`ENCRE_VERSION`, refus `encre.ts:503-505`). Le dégradé n'ajoute PAS de montée de version : il voyage dans celle que
  le genre aplat (ColorDrop T2) et l'image (calque-image § 5.2, montée paresseuse) décident — **une seule montée pour
  les genres non-traits**, à coordonner entre les deux specs.
- **Exigence posée à ColorDrop T2** (une ligne, pour que G0 ne coûte pas une seconde montée) : le lecteur d'aplat
  refuse un `peinture.genre` INCONNU comme « document d'une version plus récente » (ouverture refusée, rien écrit) ;
  une peinture CONNUE mais invalide (arrêts illisibles, repère singulier) est NOMMÉE au bilan de relecture et l'aplat
  reste, uni à la couleur `rec.color` (leçon n°80 : on n'expulse pas le dessinateur).
- **Règle de versionnement (garde G0, 07/11)** : une peinture d'une version PLUS RÉCENTE (valeur énumérée inconnue —
  forme, étendue, espace, rôle —, plus d'arrêts que le plafond, ou une CLEF de plus sur le dégradé ou sur un arrêt)
  est PRÉSERVÉE (écriture coupée, bandeau « Version incompatible »), refusée « version » à l'import `.encre` ; seule
  la CASSE (mauvais type, non-fini, couleur illisible, repère singulier) est gardée unie et nommée — et remplacée par
  l'uni à la prochaine écriture de l'aplat. Pour que cette règle tienne, **on n'élargit JAMAIS le domaine d'un champ
  existant** (un `hex` à 8 chiffres, un repère à 9 réels, un `t` hors de [0, 1]) : une version future AJOUTE une clef
  ou un genre. Un domaine élargi serait lu comme casse (perdu) ou borné en silence (`t`) par les builds d'avant.
- La séance d'édition (§ 5) travaille sur une COPIE : `rec.peinture` ne change qu'à Terminé ; la persistance n'est
  marquée qu'à ce moment. Une séance non terminée n'est pas persistée (comme une transformation en cours).

### 2.4 Historique

- Création : un pas `add` (dans un `batch` avec `layer-add` et `layer-blend` / `layer-clip` si le dégradé part sur un
  calque neuf, § 4) — l'union `HistoryOp` est `history.ts:38-149`.
- Ré-édition : nouvelle op `{ type: 'peinture'; id; avant: Peinture; apres: Peinture; couleurAvant; couleurApres }`,
  témoin au type (leçon n°79) ; uni ↔ dégradé compris. **Amendement G0 (07/11)** : l'op porte aussi les deux COULEURS
  (`rec.color`) — une peinture unie n'en a pas à elle, et annuler un uni → dégradé doit rendre la couleur d'avant (celle
  d'un dégradé est son premier arrêt). Un seul écrivain, `appliquerPeinture` (`main.ts`), pour la pose et l'annulation. Son application change le CHEMIN de rendu (chunk ↔ mesh) : sortie du champ puis pose, ou
  l'inverse, sans fondu (leçon n°47).
- Une séance = UN pas, quel que soit le nombre de retouches ; ⌘Z pendant la séance défait la dernière retouche (pile
  locale, 64 au plus), et pile vide → Annuler. Dans un lot de la façade (`history.ts:200-266`), le pas rejoint le lot.
- Ajustements de couleur sur un calque qui porte des dégradés : `batch { recolor (traits), peinture (dégradés) }` —
  l'op `recolor` (`history.ts:74`, poussée `main.ts:26430`) ne sait que des couleurs empaquetées.

### 2.5 Plafonds écrits (leçons n°170-171)

1 024 dégradés par document (2 048 à 16 Go et plus, budgets adaptatifs du 17/07), refus nommé au-delà ; 256 meshes de
dégradé montés à la fois (512), les suivants attendent la file de montage ; 32 passes de dégradé par tuile (§ 3.6).

### 2.6 Ce que font les autres opérations sur un aplat dégradé

| Opération | Effet | Site |
|---|---|---|
| Pioche, lasso, verrou, groupe, arranger, dupliquer, copier vers un calque, fusion vers le bas | ceux de l'aplat (T2) ; le copieur par genre copie la peinture | `strokeHitAt` `main.ts:10017`, `selectByLasso` `:11714`, `onMergeDown` `:22611` |
| Déplacer, transformer (affine) | anneaux ET `repere` par la MÊME affine — exact, ellipse comprise | `applyXformToStroke` `main.ts:17088`, `setStrokeGeometry` `:17202` (`StrokeGeom` apprend la peinture) |
| Distort (homographie) | anneaux par l'homographie ; `repere` = la jacobienne au centroïde de la zone — **divergence nommée** (SVG/PDF n'ont pas de dégradé projectif) | `appliquerDistort` `main.ts:17805` |
| Pendant un geste de transformation | le mesh suit la matrice, les uniformes sont dans son repère local : rien à recalculer | `layoutStrokeXform` `main.ts:16984` |
| Gomme pixel | par la profondeur, gratuite (bande plus récente = trou ; plus ancienne = sans effet) | `ERASE_Z`, `chunkfield.ts:84` |
| Gomme au trait / destructive | efface l'objet / garde la bande (aplat § 3.4) | — |
| Ciseaux, lame | refus nommé (n°124) | `couperAuxCiseaux` `main.ts:12570` (`estDoux` y épargne déjà un genre) |
| Recolorer une sélection | dégradés ÉPARGNÉS, dit : « 2 dégradés gardés — Modifier le dégradé pour les changer » (jamais d'effet partiel muet) | — |
| ColorDrop, graine sur un aplat dégradé | repeint en uni (op `peinture`) — après ColorDrop T4 | — |
| Ajustements de couleur (TSL, balance, courbes, carte de dégradé, inverser) | appliqués AUX ARRÊTS (fonctions ponctuelles) : exacts aux arrêts, écart entre arrêts mesuré au banc G5 | aperçu écrit en mémoire, `ajust.ts:47-58` |
| Effets raster de calque, écrêtage, opacité et mode de calque | gratuits : propriétés du calque | `layers.ts` |
| Pipette | lit les pixels : gratuite | `setPipette` `main.ts:5070` |
| Sélection (teinte) | uniforme de teinte, comme le mesh doux | `poserCouverture` `main.ts:1722-1727` |
| Rejeu (timelapse) | apparaît entier à son `order` | `rejeuMonter` `main.ts:24788` (`estDoux` y est déjà traité à part) |
| Vignettes, export PNG | par le rendu, gratuits | — |
| API / MCP | `document_trait` expose `peinture` ; création par la façade en G9 | `api/commandes/document.ts` |

---

## 3. Le rendu (question 2)

### 3.1 Un mesh par dégradé — pas de « chunks de peinture » (amendement 1)

`remplissage/spec.md` § 6.5 proposait un second type de chunk (position, profondeur, u, v, rangée de LUT). Trois faits
le rendent inutile :

1. **Le compte.** Un chunk regroupe des centaines de traits parce qu'il y en a 10⁵ ; un document portera des dizaines
   de dégradés, chacun grand. Un draw call par dégradé visible est le régime du trait doux (D1) et de l'image
   (`calque-image/spec.md` § 4.1).
2. **Le précédent committé.** D1 range un mesh individuel À SA PLACE dans le flux (`ChunkField.attacherDoux`,
   `chunkfield.ts:518-529`, zIndex `STREAM_Z + order + ½/ORDER_UNIT`) et coupe les chunks du flux à son `order`
   (`coupesFlux`, `chunkfield.ts:92-186`) — la « retouche du moteur de l'ordre » qui faisait de l'ancienne G1b une
   tranche risquée EXISTE, gardée et mesurée (leçon n°180).
3. **Le format du chunk ne bouge pas** : 28 octets par sommet comptés au plus juste (`chunks.ts:236-241`, un seul
   octet libre dans `aGrain.y`) ; y loger (u, v, rangée) coûterait à tout le document. Le shader des traits ne change
   pas d'une instruction, le chemin pointeur→pixel non plus.

`MaillageDegrade` (`src/degrade/maillage.ts`) suit le contrat Pixi 8.19 déjà lu pour D1 (`couverture/maillage.ts:26-60`) :
un `Shader` par mesh, programme partagé construit en UN site, couleur jamais en texture, `uResolution` pour la taille
d'un pixel de la cible (juste à l'écran, dans un render target de calque, une extraction et un export).

### 3.2 Où il se range

| Cas | Conteneur, zIndex | Profondeur | Blend |
|---|---|---|---|
| **Opaque** (opacités toutes à 1, `peindre`, non verrouillé) | champ `(calque, nœud)`, bande opaque, zIndex = `order` | test + écriture à `Chunk.depthFor(order)` (`chunks.ts:392`) | normal prémultiplié |
| **Translucide** | même champ, FLUX : `attacherFlux` (la règle des images à transparence, *écart du 07/11 ci-dessous*), zIndex `STREAM_Z + order + ½/ORDER_UNIT` | test ; écriture comme les chunks du flux | normal prémultiplié |
| **Sous Alpha Lock** | flux | test, SANS écriture (`applyLockedState`, `chunkfield.ts:370-376`) | `'alpha-lock'` = (DST_ALPHA, 1 − SRC_ALPHA), enregistré `main.ts:540-561` |
| **Fondu** (§ 4.4) | flux | test, sans écriture | destination-out (ZERO, ONE_MINUS_SRC_ALPHA) |
| `?legacy=1` | conteneur des meshes, zIndex = `order` | comme le mesh doux (`poserCouverture`, `main.ts:1735-1738`) | idem |

- **ÉCART (G1b-1, 07/11, décision du lead) — la coupure façon IMAGES, pas `couperFlux` à la naissance.** Le
  translucide se range par `attacherFlux` + `coupesHorsChamp` (`rangerDegrade`, `main.ts`), comme une image à
  transparence : la coupure vit tant que le mesh est monté ET QUAND IL SORT DE LA VUE — tenue hors vue comme celle
  d'une image (garde T3a B2 ; garde G1b-1 : une seule règle par mécanisme, n°66 — la rendre à chaque sortie coûtait
  une fente au retour et une recuisson de recollement par passage, mesuré +15 en 30 s de pan au bord). Seule la purge
  de `mounted` la garde (`coupureTenueHorsVue`) ; toute autre sortie la rend par `unmountStroke` → `relacherCoupe`
  (mort, ⌘Z, changement de peinture, Arranger, reconstruction, document vidé), et elle SUIT l'`order` d'elle-même
  (`replacerApresOrdre` → `attacherFlux` la déplace : Arranger, créneau, compaction par remontage) — aucun des trois
  écrivains ci-dessous n'a de branche à ajouter, et un dégradé OPAQUE ne coupe rien (bande opaque, profondeur). Les
  chunks qui l'enjambent sont fendus avant le rendu de la frame (`fendreEnAttente`). Le rendu UNI d'un translucide
  (repli hors régime, geste non uniforme, teinte de sélection) garde l'opacité de son premier arrêt de couleur
  (`uOpaUni`) : l'encre dessous reste visible. Limite nommée : un aplat revenu avec une géométrie vide laisse sa
  coupure orpheline jusqu'à sa sortie commune (un chunk de plus, rien de visible).
  **Sous Alpha Lock (G1b-2)** : la même place (flux, coupure tenue), au blend `alpha-lock`, profondeur testée et
  jamais écrite (`rangerDegrade`, le contrat d'`applyLockedState` et de `rangerImage`) — il ne se dépose que sur
  l'encre plus ancienne du calque, la plus récente passe dessus. Le composite est déjà exigé par qui crée l'encre
  verrouillée (`notifyLockedContent`). CHEMIN DE PRODUCTION : le pot de peinture refuse une zone sous Alpha Lock ; un
  aplat devient verrouillé par la fusion vers le bas d'un calque écrêté (`bakeClip`), la relecture ou l'import
  (`banc:degrade-alpha-lock`).
  Le paragraphe suivant (la conception d'origine) reste pour mémoire.
- *(Conception d'origine, remplacée par l'écart ci-dessus.)* **Tout dégradé coupe le flux**, opaque ou non : `couperFlux(order)` à la naissance. Une coupure qui ne sert pas ne
  coûte qu'un chunk de plus (`chunkfield.ts:136-140`), et c'est ce qui dispense d'un QUATRIÈME écrivain (l'édition qui
  rend un dégradé translucide). Les trois écrivains de l'`order` qui reconstruisent les coupures lisent aujourd'hui
  `estDoux` : naissance (`main.ts:20682`, `brush.couverture !== undefined` — un aplat n'a pas de brosse, le site doit
  lire le prédicat), Arranger (`appliquerOrdres`, `main.ts:14662`), compaction (`compresserOrdres`, `main.ts:1093`).
- **« Mesh par nature »** : les sites qui décident « champ ou mesh » lisent `estDoux` (`main.ts:1245`) — montage
  (`poserMeshDeTrait` `:1557`, `mountStroke` `:3602`, `:3663`), visibilité et file (`refreshVisible` `:4621`, `processMountQueue`
  `:4950`), découpe au glisser (`splitStroke` `:8697`), aperçu (`restorePreviewParent` `:15570`), glisser de sélection
  (`beginSelectionDrag` `:16094`), réécriture de géométrie (`setStrokeGeometry` `:17202`), LOD (`retessVisible`
  `:21809`), rejeu (`rejeuMonter` `:24791`). Un prédicat `horsChamp(s) = estDoux(s) || estDegrade(s)` pour ces
  sites ; `estDoux` reste pour ce qui est propre à la couverture (constructeurs, et les découpeurs qui l'épargnent :
  gomme `planifierGomme` `:9836`, lasso `selectByLasso` `:11978`, lame `performCut` `:12993` — l'aplat y a déjà sa
  décision, `remplissage/spec.md` § 3.4). Le compilateur ne voit pas un prédicat oublié : la liste ci-dessus est la liste de la garde.
- **Le composite est EXIGÉ** (leçon n°52 : le chemin direct n'a ni profondeur fiable ni cible où fondre ou verrouiller) :
  `syncMode` (`layers.ts:2455`) le dérive d'un COMPTEUR d'objets hors-chunk par calque, tenu aux points où
  l'appartenance change — le mécanisme que `calque-image/spec.md` § 2.3.4 demande pour les images : une seule
  structure pour les deux, jamais un drapeau `Ever` de plus (leçon n°79). Sous Alpha Lock, `notifyLockedContent`
  (`layers.ts:963`) comme `fillLayer` (`main.ts:18818`).
- **Fondu de naissance** : jamais pour ce qui naît d'un geste, revient d'un undo ou change de chemin (leçon n°47) ;
  en zone froide seulement, par TRAMAGE (leçon n°35) — la matrice de Bayer des chunks (`chunks.ts:96-104`).
- **Séance d'édition d'un dégradé existant** : discipline `dragging` — il quitte champ et tuiles (invalidées sur sa
  bbox) le temps de la séance, vit sur son mesh de séance, revient sans fondu.

### 3.3 Le shader

Sommets : les triangles de la ZONE de l'aplat (triangulation en cache par `id`, T3), en px de dessin relatifs à
l'ancre du mesh (origine, ou ancre de loupe). Fragment, en `highp` partout (TBDR d'Apple : en `mediump` le GPU passe en
f16 et la rampe fait des bandes — angle mort c de `moteur-brosses/spec.md` § 6) :

```glsl
// d = position locale − uAncre (petite) ; J = partie linéaire de repere⁻¹ (uniforme mat2)
vec2 q = uJ * (vLocal - uAncre);                       // coordonnées de dégradé RELATIVES à l'ancre
float dt = uForme == LIN ? q.x
         : uForme == RAD ? deltaRayon(uP0, q)          // § 3.4 : (2 r₀ n·q + q·q) / (|p₀+q| + r₀)
         :                 deltaAngle(uP0, q);         // § 3.4 : atan(n⊥·q, r₀ + n·q) / 2π
// étendue : prolonger (maintien) · répéter · miroir — sur t = uT0 + dt, sauf en régime ANCRÉ où les arrêts
// et les bords de période sont déjà passés relatifs (uTc[i] = tᵢ − t_ancre), § 3.4
vec3 c = piste(uCoul, uTc, uNc, dt);                   // 12 itérations déroulées, arrêt dur antialiasé par fwidth(dt)
float a = piste(uOpa, uTa, uNa, dt);
if (uEspace == OKLAB) c = oklabVersSrgb(c);            // arrêts convertis en OKLab sur le CPU ; écrêtage au gamut
c += (bayer4(gl_FragCoord.xy) - 0.5) / 255.0;          // tramage ±½ LSB contre les bandes 8 bits
finalColor = vec4(c * a, a) * uTeinte;                 // droit, PUIS prémultiplié ; uTeinte = sélection
```

- **Arrêts en tableaux d'uniformes** (`array<vec4<f32>, 12>`, pris en charge par Pixi 8.19 :
  `node_modules/pixi.js/lib/rendering/renderers/shared/shader/types.d.ts:12`, setters de tableaux
  `gl/shader/utils/generateUniformsSync.mjs:46`) : ~100 flottants par dégradé. **Pas de LUT** (amendement 2) : un
  atlas de 1 024 texels étale un arrêt dur sur |AB|/1 024 — 1 px à ×1 pour |AB| = 1 000 px, 1 000 px à ×1 000 : un
  « vectoriel net à tout zoom » qui floute ses arrêts n'en est pas un ; et une rangée de texture par dégradé est une
  ressource GPU indexée par le document (leçon n°170). Repli si les tableaux d'uniformes déçoivent au banc de coût :
  une texture de données RGBA32F de 32 × 1 par dégradé, `nearest`, sans mipmaps (le piège f de D1), sous le plafond
  du § 2.5.
- **Arrêt dur** : un saut de couleur antialiasé sur 1 px par `fwidth(dt)` — le bord « Net » des images
  (`calque-image/spec.md` § 3.2) ; jamais un escalier, jamais un flou qui grandit avec le zoom.
- **Angulaire** : t = angle depuis la direction A→B, dans le sens des aiguilles d'une montre À L'ÉCRAN (le sens de CSS
  `conic-gradient`, § 10 Q12) ; la couture 0/1 est une discontinuité comme un arrêt dur, antialiasée pareil.
- **Espace** : `srgb` = interpolation des composantes sRGB (la Carte de dégradé, SVG, PDF) ; `oklab` = arrêts convertis
  sur le CPU, interpolation en OKLab, retour en sRGB par pixel (deux mat3, trois cubes, trois `pow`), écrêtage au gamut
  (un bleu → jaune en OKLab sort du gamut sRGB sur 19 % de sa longueur — micro-calcul Node).
- Coût estimé : 120 (linéaire, sRGB) à 210 (angulaire, OKLab) opérations par pixel, **aucune lecture de texture** (le
  poste qui dominait le spike D0′) ; mesuré en G1a par relecture d'un pixel (les minuteries GPU mentent, § 6 ter).

### 3.4 Le zoom profond : l'évaluation ANCRÉE

**Le problème, chiffré** (micro-calcul Node) : t est un f32 ; son pas vaut 2⁻²⁴ ≈ 6·10⁻⁸ près de 0,5. Un dégradé posé
à ×1 avec |AB| = 1 000 px mesure 10¹² px à ×10⁹ : un arrêt dur y est placé à ±6·10⁴ px (6·10⁻² px à ×10³, 60 px à ×10⁶,
6·10¹⁵ px à ×10²⁰). Les parties LISSES ne souffrent pas (la rampe y est localement plate : le rendu presque uni EST la
vérité) ; ce sont les **discontinuités** qui mentent — arrêts durs, bords de période de `repeter`, couture de
l'angulaire.

**La réponse** — le « repère de texels ancré » des images (`calque-image/spec.md` § 3.3) appliqué à la rampe :

1. Le CPU choisit l'ANCRE : le point de la zone le plus proche du centre de l'écran, dans le repère local du mesh
   (celui de la loupe si l'aplat est ré-ancré — `zoom-profond.md` § 2.3), et y calcule **en f64** : t à l'ancre
   (linéaire), ou p₀ = (u, v) à l'ancre, r₀ = |p₀| et n = p₀/r₀ (radial, angulaire).
2. Il passe au shader les arrêts et les bords de période **relatifs** : `uTc[i] = tᵢ − t_ancre`, calculés en f64 puis
   arrondis — petits quand ils sont à l'écran, donc précis.
3. Le shader ne calcule que des **accroissements** depuis l'ancre, sous des formes sans annulation :
   radial `Δr = (2 r₀ (n·q) + q·q) / (|p₀ + q| + r₀)`, angulaire `Δθ = atan(n⊥·q, r₀ + n·q)`. Erreur : ~2⁻²⁴ × la
   FENÊTRE (2 880 px) ≈ **3·10⁻⁴ px, à tout zoom**.
4. **Deux régimes, une bascule uniforme par dégradé** (pas de divergence de branche) : DIRECT tant que |AB| à l'écran
   ≤ 2²⁰ px et que la fenêtre ne couvre pas plus de deux périodes (erreur ≤ 1/16 px) ; ANCRÉ au-delà. En dézoom
   extrême, `repeter` dont la période tombe sous le pixel : couleur MOYENNE de la période (même raisonnement que la
   masse perçue, leçon n°29).
5. **Nœud ancêtre à plus de 48 bits** (`zoom-profond.md` § 6.5) : l'ancre se calcule en expansions exactes
   (`src/exact.ts`, le calcul de « 2b ») puis s'arrondit — l'erreur est relative à la DIFFÉRENCE, jamais à la
   magnitude. Le centre d'un angulaire posé à ×1 reste un tour complet net à ×10³⁰ : c'est le test signature du § 8.
6. **Quand** : recalculé à chaque frame où la caméra bouge, pour chaque dégradé monté (~1 µs chacun, 64 octets
   d'uniformes) — le motif de `layoutReference` des images ; rien sur `pointermove`.

La géométrie de la ZONE, elle, suit l'aplat : triangulation en cache, loupe + clip au rectangle de la vue
(`zoom-profond.md` § 2.5, une correction et non une optimisation), et « plein / vide / arête » au-delà de 48 bits
(`geoArete`, `main.ts:1990`). Le dégradé n'ajoute rien à ce chemin ; il en lit l'ancre.

### 3.5 Pas de dépendance au trait

`tessellate.ts`, `chunks.ts` et le shader des chunks ne sont pas touchés ; le banc de chaque tranche rejoue le corpus
et exige des documents SANS dégradé identiques au pixel (leçon n°76, `moteur-brosses/spec.md` § 3.6).

### 3.6 Le champ lointain : `dessinerDegrade`, une fonction pour tous les cuiseurs

La tuile cuit le document à plat, trié (calque, `order`) (`sortIdsByLayerThenOrder`, `tiles.ts:747`), dans UN lot à
couleur par sommet (A31, `tiles.ts:66-84`), gommes en profondeur de rang (A32), écrêtage et Alpha Lock au stencil
(A44, `poserStencil` `tiles.ts:1079-1110`). Un aplat dégradé y devient un ÉLÉMENT HORS LOT, comme l'image de
`calque-image/spec.md` § 4.3 :

- à son rang du tri : `renderLot` (`tiles.ts:1040`) vide le lot en cours, puis `dessinerDegrade(rec, cible, vue,
  régime)` dessine ses triangles avec LE shader du § 3.3, uniformes ancrés sur la VUE DE LA TUILE, à la profondeur de
  son rang, sous l'état de stencil de son lot, par la racine persistante (leçon n°171), `resetState` dans un `finally`
  (leçon n°175) ;
- **opacité** : alpha réel × `alphaOf(calque)`, en mélange normal sur le contenu de la tuile — plus juste que le
  pré-mélange vers le papier des rubans (`mixToBg`, `tiles.ts:322`), qui PEINDRAIT DU PAPIER sur le dessin sous un
  dégradé qui s'efface vers la transparence ; modes de calque approchés en Normal comme toute l'encre du champ
  lointain jusqu'aux tuiles de calque (A44 2ᵉ moitié) ;
- **petits** : un dégradé dont l'empreinte dans la tuile fait moins de 16 px s'écrit DANS le lot, triangles à la
  couleur moyenne prémultipliée de sa zone (masse perçue, leçon n°14) ; **plafond** : 32 passes de dégradé par tuile,
  les suivants en couleur moyenne, compteur au HUD `d` — jamais une passe par valeur sans plafond (leçon n°171) ;
- **Fondu** dans une tuile : une tuile compose TOUS les calques ; un destination-out y percerait les calques du
  dessous (le trou « BOJA » de A32). V1 : le fondu est IGNORÉ dans les tuiles et c'est une dette nommée, fermée par les
  tuiles de calque de D3′ (la tuile y contient le calque seul).

**FAIT (G2a, 08/11)** — `TileField.cuireDegrade` → `dessinerDegrade` (`degrade/maillage.ts`) : le poste UNIQUE des
écritures (un mesh rechargé, programme de la CUISSON — le même fragment plus opacité et seuil, un programme à part
pour que le `discard` ne coupe pas l'early-z de près), profondeur du rang, stencil du lot (passe de marquage d'un
translucide), opacité du calque en mélange normal ; petits (< 16 px de tuile) et surplus du plafond (32 passes par
tuile) DANS le lot à la couleur moyenne prémultipliée (`moyennePeinture`, grille 8 × 8, 16 × 16 pour l'angulaire et
le périodique ; centres de triangles pondérés au-delà de 4 096 sommets), comptés ; passes par frame dans le budget
PARTAGÉ des images (2). Et la VUE DENSE garde montés les dégradés au mesh qu'elle voit (`degradesDuDoc`) : avant
que les tuiles ne couvrent (cuisson, niveau neuf au dézoom), les chunks se montraient sans eux — un trou
(`banc:degrade-lointain`, bascule et dézoom). Fondu : toujours uni dans la tuile (G7). Dégradé de nœud (nd ≠ 0) :
absent des tuiles, comme l'encre des nœuds.

**Jusqu'à G2 (garde de G1b-2, majeur hérité de G1a-1)** : la TUILE DE CALQUE (D3′a) qui touche un dégradé rendu par
son mesh se REFUSE (`contenuTuile` → 3, comme l'image) et le sas garde le mesh — elle le cuisait uni au premier arrêt,
par-dessus lui (`banc:degrade-tuiles-calque`, opaque, translucide, verrouillé, peinture posée après la cuisson). Coût
nommé : près d'un dégradé, un trait doux reste sur son mesh (le sas de D1) au lieu de sa tuile.

**Trois cuiseurs, une fonction** : la tuile du champ lointain, la **tuile de calque** de D3′ (`moteur-brosses/spec.md`
§ 6 ter : composite ordonné du calque jusqu'à `k_max` — un dégradé plus ancien qu'un trait doux y est cuit par cette
fonction, un plus récent se dessine en direct par-dessus), l'**export PNG** (qui rend la scène, donc le mesh). Le
mécanisme « élément hors lot » est le même que celui des images : celle des deux tranches qui arrive la première
l'écrit, l'autre le réutilise.

---

## 4. La portée (question 3)

### 4.1 Les cibles, et laquelle s'applique

Annoncée dans la bande C1 (« Dans la sélection ▾ »), changeable d'un tap dans le segmenté C2 ; une cible
indisponible y est GRISÉE avec sa raison (leçon n°177). Par défaut, la première qui s'applique :

| # | Cible | Zone de l'aplat | Nœud | Notes |
|---|---|---|---|---|
| 1 | **Sélection à frontière** (lasso, polygonal, rectangle, ellipse) | la frontière `selLassoWorld` (`main.ts:3404`) | `selLassoNd` (`:3407`) — le nœud de la caméra au geste (A42) | le Feather n'est pas une appartenance (`main.ts:2838-2849`) : bord net |
| 2 | **Aplat sous l'appui** (calque actif, le plus haut) | celle de l'aplat : sa peinture devient le dégradé | celui de l'aplat | « colorier une forme en dégradé » après ColorDrop |
| 3 | **Sur l'encre du calque** | la vue (cible 5), `rec.alphaLocked = true` | du regard | forcée si le calque est sous Alpha Lock (« capturé au tracé », `types.ts:156-158`) ; § 4.2 |
| 4 | **Calque écrêté (nouveau)** | la vue, sur un calque NEUF au-dessus de l'actif, `clip: true` | du regard | le geste Procreate (masque d'écrêtage) : le dessin reste intact dans son calque |
| 5 | **La vue** | les QUATRE coins de l'écran + 32 px de marge, par `camera.ecranVersNoeud` (`camera.ts:699`) : un rectangle tourné exact | du regard (`ndNaissance`, `main.ts:4279`) | PAS la « décoration de racine » de `fillLayer` (`main.ts:18880-18895`) — R-D4 de l'ancienne spec, fermé |

Refus nommés : sélection d'OBJETS sans frontière (tap, Automatique) → « Entourez la zone, ou choisissez Sur l'encre »
(§ 10 Q8) ; calque verrouillé ou masqué → les messages de la brosse ; nœud injoignable (`poserVue` faux) → poignées
cachées, contrôles grisés avec leur raison, geste en cours annulé par la porte d'Échap (leçon n°177).

### 4.2 Alpha Lock : le mécanisme exact

L'aplat couvre la zone ; son mesh se mélange en `'alpha-lock'` (DST_ALPHA, 1 − SRC_ALPHA — `main.ts:552-557`) dans
la cible du calque, donc ne dépose que là où le calque a DÉJÀ de l'alpha. Rendu couleur prémultiplié : sortie =
αd·αs·Cs + (1 − αs)·Cd, alpha inchangé. C'est l'encre elle-même qui découpe, **à sa propre résolution, exacte à tout
zoom**, sans une ligne de géométrie (l'option Clipper2 du § 6.4 de l'ancienne spec reste écartée).

- **La teinte est VIVANTE** (divergence avec Procreate, qui la cuit dans les pixels) : une encre plus ANCIENNE du
  calque, même posée après coup sous l'aplat (Arranger), est teintée ; une encre plus RÉCENTE ne l'est pas (profondeur :
  l'opaque plus récent a écrit plus près, le dégradé verrouillé est rejeté là) ; une encre gommée cesse de l'être.
- **Champ lointain** : régime « verrouillé » du stencil de A44 — le même que les traits sous Alpha Lock.
- **Zone** : la vue (§ 4.1). « Étendre à toute l'encre du calque » (une pastille) prend la bbox de l'encre du calque
  ramenée au nœud du regard, si toute cette encre y est joignable et tient dans 2²⁰ fois la vue (coordonnées locales
  f32) ; sinon refus nommé.

### 4.3 Dans une sélection

Le Dégradé est un MODE (§ 5), pas un outil : entrer dans le mode ne réécrit pas `tools.tool`, donc
`if (!estOutilSelection(tools.tool)) clearSelection()` (`main.ts:6922`) ne s'exécute pas et la sélection SURVIT —
sans attendre le chantier SE1 (« la sélection comme masque », `ecarts-v1.md`, feuille de route P5). La frontière reste
affichée (fourmis) pendant le mode. Sélection + Alpha Lock se combinent : zone = frontière, mélange verrouillé.

### 4.4 Le masque de calque : il n'existe pas — ce que ça implique

Seul existe le masque des EFFETS (`LayerRec.fxMasque`, `layers.ts:128-146` : des traits binaires rastérisés sur une
ardoise à l'échelle de la vue, qui disent où les effets s'appliquent). Le masque de calque en niveaux de gris est un
chantier P5 non commencé. Deux réponses, complémentaires :

- **V1 — le Fondu (`role: 'fondu'`)** : le dégradé est posé en destination-out (ZERO, ONE_MINUS_SRC_ALPHA) dans le
  flux du calque, avec sa rampe d'opacité. Il efface en douceur l'encre PLUS ANCIENNE du calque (l'opaque plus récent
  est protégé par la profondeur, le translucide plus récent est dessiné après lui) : c'est une **gomme en dégradé**,
  non destructive, éditable, exportable (masque de groupe, § 6), exacte à tout zoom. Ce n'est PAS la sémantique d'un
  masque (un masque s'applique aussi à ce qu'on peindra ensuite) : le nom le dit (« Fondu »). Composite exigé (§ 3.2) ;
  absent des tuiles jusqu'à D3′ (§ 3.6).
- **Après P5 — le vrai masque** : la proposition de `remplissage/spec.md` § 6.9 (un masque = un calque-masque attaché,
  fait d'objets dont la luminance multiplie l'alpha du calque) y fait entrer le dégradé sans code neuf : la cible
  « Dans le masque » s'allume quand le masque est actif, les couleurs y sont ramenées à leur luminance, la bande le
  dit. G8.

### 4.5 Le mode de fusion : par le calque (amendement 5)

Dans Procreate, le mode de fusion est une propriété de CALQUE ; le geste d'artiste est « un calque de dégradé en
Produit / Incrustation / Addition au-dessus de la peinture ». Un mode PAR OBJET, lui, ne mélangerait qu'avec l'encre
de son propre calque (la cible du calque est transparente ailleurs) : un dégradé « Produit » sur un calque vide
n'assombrirait RIEN — la surprise garantie.

Donc : **« Fusion ▾ » du panneau liste les 26 modes** (`blendmodes.ts:20-46`). Choisir un mode autre que Normal pose le
dégradé sur un **calque neuf** juste au-dessus de l'actif, dans ce mode, nommé « Dégradé — Produit » ; si le dégradé
est déjà SEUL dans un calque créé par l'outil, le menu change le mode de ce calque (op `layer-blend`). Exact dans les
26 modes (les passes de calque existantes), exporté par `CalqueVectoriel.blend` (`vectoriel.ts:48-53`), approché en
Normal dans les tuiles comme tout calque jusqu'à D3′. Le mode par objet (Normal, Écran, Addition natifs, Produit en
deux passes — formules de `remplissage/spec.md` § 6.6) reste une option V2 (§ 10 Q5).

---

## 5. Le geste et l'interface (question 4)

### 5.1 Les entrées

- **Ajustements → Dégradé** (`#ajust-degrade`, quatrième groupe du menu, avec les futurs Liquéfier / Cloner ; la Carte
  de dégradé reste dans le groupe Couleur, `index.html:5082`) ;
- touche **G** (libre : seul ⌘G est pris, groupe de traits, `main.ts:27561`) ; action du **QuickMenu** (catalogue fourni
  par `main.ts`, `quickmenu.ts:40-57`) ;
- barre de sélection : « Remplir ▾ Couleur · Dégradé » (le *Color Fill* de la barre de Procreate) ;
- menu du calque : « Remplir le calque ▸ Couleur · Dégradé » (zone = la vue, nœud du regard) ;
- barre de sélection d'un aplat dégradé : « Modifier le dégradé » ;
- (après ColorDrop T4, § 10 Q1) un onglet « Dégradés » du panneau Couleurs : la pastille porte un dégradé, et le
  ColorDrop le verse dans la zone fermée, poignées ouvertes.

### 5.2 La maquette (1 320 × 840, grammaire C1-C3 de `ui-procreate/4-…md` § 1.2)

```
┌ barre haute 44 (10 boutons de Procreate, inchangée) ────────────────────────────────────────────┐
├ C1 36 : ◐ Dégradé   Linéaire   Dans la sélection ▾ ───────────────────────────────────────────────┤
│         ┌ C2 (caret) : Sélection │ Aplat │ Sur l'encre │ Calque écrêté │ Vue ┐   (indisponible = grisé + raison)
│                                                                                                   │
│                ●A ──────□────────■────────────□──────── ●B        ← nœuds bleus Ø 22            │
│                   (opacité : carrés gris au-dessus)  (couleur : carrés pleins, liseré blanc, dessous)
│   ‹ chevron au bord quand une poignée est hors champ (tap = recadrer)                             │
│ ┌ C3 ─────────────────────────────────────────────────────────────────────────────────────────┐   │
│ │ [Linéaire|Radial|Angulaire]  [Prolonger|Répéter|Miroir]  ⇄ Inverser   Fusion ▾   Classique ▾ │   │
│ │ opacité ▫──────▫──────────▫                                                                  │   │
│ │ ███████████████████████████████████████████  640 × 28     Bibliothèque ▸   Opacité ── 100 % │   │
│ │ couleur ■──────■──────────■                                          Annuler   (Terminé)     │   │
│ └──────────────────────────────────────────────────────────────────────────────── bottom 16 ───┘   │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘
```

Radial : cercle de rayon |AB| (ellipse si le repère n'est plus une similitude) ; angulaire : cercle + rayon de départ
A→B. Poignées et arrêts à taille ÉCRAN constante.

### 5.3 Le geste pas à pas

| Étape | La main | L'app |
|---|---|---|
| 1 | Entrée (§ 5.1) | Mode ouvert : C1 + C3, curseur croix ; la sélection reste ; aucune séance |
| 2 | Appui + glisser sur la toile | Séance : A = l'appui, B suit la pointe (appliqué au rAF, pas par `pointermove`), aperçu VIVANT dans la cible, en tête du calque ; ⇧ contraint l'angle par pas de 15° |
| 3 | Relâché | Poignées, ligne A→B, arrêts ; la séance reste ouverte |
| 4 | Glisser A ou B | Le repère suit ; seuls des uniformes changent (aucune retriangulation) |
| 5 | Tap sur la ligne (au-dessus / en dessous) | Nouvel arrêt d'opacité / de couleur à cet endroit (couleur interpolée) ; au 13ᵉ, toast du plafond |
| 6 | Glisser un arrêt | Il suit le long de la ligne ; relâché à plus de 40 px de la ligne → retiré (le geste de notre Carte de dégradé, `ajust.ts:3468`) ; maintien 500 ms → retiré aussi (le geste de Procreate) |
| 7 | Tap sur un arrêt de couleur | Sélecteur compact AU-DESSUS de la pastille (`pickFor`, `palette.ts:830`, ciblé par IDENTITÉ et non par index — `selecteurCible` / `rappelCouleur`, `ajust.ts:3644-3681`) ; ⌥ + clic sur la toile = pipette pour CET arrêt |
| 8 | Glisser sur la toile hors des poignées | RETRACE A→B du dégradé de la séance (§ 10 Q4) |
| 9 | Tap sur la toile (< 8 px, hors poignées) | La croix d'actions (Terminé · Défaire · Aperçu maintenu · Annuler · Réinitialiser) |
| 10 | Terminé (pastille, ⏎, croix, re-choisir « Dégradé ») | L'aplat entre au document : UN pas ; le mode reste ouvert, prêt pour un autre dégradé |
| 11 | Annuler (texte, Échap, croix) | La séance disparaît, rien au document ni à l'historique ; Échap sans séance = sortie du mode |
| 12 | Choisir un outil, ouvrir un autre mode | Terminé implicite (Procreate valide une transformation au changement d'outil), puis sortie |
| — | Second doigt, molette, pincement | Navigation : la vue bouge, poignées et aperçu restent collés à la toile |
| — | ⌘Z pendant la séance | Défait la dernière retouche (pile locale) ; vide → Annuler |

Défaut des arrêts : primaire → secondaire, opaques (`palette.ts:857-860`, `:975-984`) — § 10 Q3.

### 5.4 Arrêts et bibliothèque

- Deux pistes, 12 arrêts au plus chacune, sur la ligne de la toile ET sur la barre C3 (la précision : 640 px) — la
  piste d'OPACITÉ repliée par défaut derrière « Opacité » (Q9, tranchée) ; la
  barre reprend `majBande`/`saisirBande` (`ajust.ts:3590`, `:3687`) étendus d'une piste d'opacité, PAS une copie.
- « Inverser » : t → 1 − t sur les deux pistes. « Opacité » : multiplie tous les arrêts d'opacité.
- **Bibliothèque de dégradés** partagée avec la Carte de dégradé : les 8 préréglages (`ajust.ts:732`), plus les
  dégradés perso (enregistrer, renommer, dupliquer, supprimer, réordonner, « Restaurer les défauts » — écart AJ1),
  persistés hors document (le motif des palettes perso). Conversion `pos` 0-255 ↔ t ; la Carte de dégradé ignore la
  piste d'opacité et le DIT. Un dégradé posé porte un INSTANTANÉ (comme un trait porte `RenduTrait`, jamais une
  référence vivante) : éditer la bibliothèque ne change aucun objet posé.

### 5.5 Ré-éditer

Sélectionner un aplat (tap, lasso) → « Modifier le dégradé » (ou « En dégradé » sur un aplat uni) : la séance
s'ouvre sur lui, étapes 3-12 ; UN pas `peinture` à Terminé. Un dégradé sur un calque verrouillé : refus nommé.

### 5.6 Zoom profond, pan, pincement

- A, B et les arrêts vivent dans les unités du NŒUD de l'aplat (nœud de la cible au premier appui) ; projetés à
  chaque frame par `camera.noeudVersEcran` (`camera.ts:760`) ; un glisser de poignée repasse par
  `camera.ecranVersNoeud(px, py, nd)` (`camera.ts:699`) — le motif du texte depuis 3d3fd37 et des transformations
  depuis B13/B16 (leçon n°177). À ×10²⁰, A naît sous la pointe.
- Tous les tracés de l'overlay passent par `src/trace.ts` : points traçables (`:38`), ligne rognée Liang-Barsky
  (`rognerSegment`, `:68`), cercle plus grand que la vue → arc visible, rien qui croisse avec le zoom (leçons n°179,
  n°182) ; le banc de classe `banc-overlays-zoom.mjs` (3d3fd37) apprend l'overlay du dégradé.
- Poignée hors champ : chevron au bord de l'écran dans sa direction ; tap = cadrer A et B.
- Un pincement ne termine rien ; une molette qui rend le nœud injoignable pendant un glisser de poignée annule CE
  glisser par la porte d'Échap (leçon n°177).

### 5.7 Le chemin chaud

`degradeSaisir(e, camera)` s'appelle en tête du `pointerdown` du canvas avec `ajustSaisir`, `texteSaisir`,
`guidesSaisir` (`main.ts:19263-19290`) et sort sur une comparaison de booléen quand le mode est fermé : le dessin d'un
trait ne paie rien. En séance : `pointermove` ne fait que noter la dernière position ; le rAF écrit les uniformes (une
écriture) et redessine l'overlay (≤ 60 instructions) ; la zone est triangulée UNE fois à l'ouverture de la séance ;
rien ne se tessellise, rien ne s'alloue par événement.

### 5.8 Règle UX de Reda

Le mode a son indicateur (C1 + C3 + poignées) et trois sorties (Terminé, Annuler, changer d'outil) ; la séance a le
sien (poignées) et deux sorties ; la cible est TOUJOURS écrite ; un état indisponible est grisé avec sa raison ; aucun
paragraphe dans l'interface.

---

## 6. L'export (question 5)

### 6.1 Formes et formats

| | SVG | PDF |
|---|---|---|
| Zone | chemin `evenodd` de l'aplat (ColorDrop T8), même matrice que les traits (`vectoriel.ts:35-46`) | idem, opérateur `W*` (clip) puis `sh` |
| Repère | `gradientUnits="userSpaceOnUse"` + `gradientTransform="matrix(a b c d e f)"` = `repere` | `/Matrix` du motif = `repere` |
| Linéaire | `<linearGradient>` ; `spreadMethod` pad / repeat / reflect | shading type 2 ; répéter/miroir = fonction de raccord (type 3) sur k périodes du cadre (k ≤ 256 ; au-delà la période est sous le pixel : couleur moyenne) |
| Radial | `<radialGradient>` (ellipse par la matrice) | shading type 3 |
| Angulaire | pas de dégradé conique en SVG (et le `meshgradient` de SVG 2 n'est lu par aucun navigateur) : **256 secteurs**, chacun un linéaire, recouvrement d'un demi-degré contre les coutures d'antialiasing ; **annoncé au devis** | shading type 1 + fonction PostScript de type 4 (`atan` y figure) : **exact** |
| Opacité | `stop-opacity` | masque doux (`/SMask`, groupe en luminosité portant la piste d'opacité) |
| OKLab | arrêts sRGB **rééchantillonnés** jusqu'à ≤ 1/255 (micro-calcul : 4 à 26 sous-arrêts par segment selon la paire ; noir → blanc 7) | idem |
| Alpha Lock | `<mask>` = l'encre PLUS ANCIENNE du calque (alpha) | `/SMask /Alpha` d'un groupe portant cette encre |
| Fondu | le contenu plus ancien du calque dans un groupe masqué par 1 − rampe | groupe de transparence + `/SMask` |
| Mode de fusion | celui du calque (`mix-blend-mode`, `svg.ts:132-138`) | `/BM` du calque (`pdf.ts:55-71`) |

### 6.2 Deux pièges d'interprétation

- **Prémultiplié ou droit** : entre deux arrêts où couleur ET opacité changent, un lecteur qui interpole en
  prémultiplié (CSS le fait) s'écarte de la valeur droite de |ΔC·ΔA|/4 — jusqu'à 64/255. L'export SUBDIVISE ces
  segments : 8 sous-arrêts ramènent l'écart à ≤ 1/255 quel que soit le lecteur (micro-calcul Node : 64 → 16 → 4 → 1
  pour k = 1, 2, 4, 8). Le fichier dit alors la même chose partout.
- **Arrêts = UNION** des positions des deux pistes (plus les sous-arrêts) : entre deux positions consécutives, couleur
  et opacité sont toutes deux linéaires — la représentation est exacte.

### 6.3 Le reste

- **PNG, vignettes** : par le rendu (le même shader), gratuits ; la cible d'export a profondeur et stencil (leçon
  n°137) ; le tramage suit `gl_FragCoord`, donc reproductible.
- **Devis** (`InventaireVectoriel`, `vectoriel.ts:61-77`) : compte les dégradés, les angulaires approchés en SVG, les
  fondus, les dégradés sous Alpha Lock ; `inventaireVectoriel` (`main.ts:26732`) et `sourceVectorielle`
  (`main.ts:26647`) apprennent le genre. Les traits sous Alpha Lock sortent aujourd'hui NON découpés avec un
  avertissement (`vectoriel.ts:217-219`) ; le masque d'encre écrit pour les dégradés pourra le fermer pour eux aussi
  (hors périmètre, noté).
- **PDF** : écrit à la main (`pdf.ts`), les ressources ne connaissent que `/ExtGState` (`pdf.ts:379-381`) : G6 y ajoute
  `/Shading`, `/Pattern` et les groupes de masque ; `CompressionStream('deflate')` sert déjà (`pdf.ts:333-338`).
- **Import** : `.encre` aller-retour au bit (G0). Import de dégradés `.grd` (Photoshop) ou `.ggr` (GIMP) dans la
  bibliothèque, et import SVG : V2.

---

## 7. Budgets (question 6) — Air M2 8 Go plancher, adaptatifs à 16 Go+

| Grandeur | Budget | Mesure |
|---|---|---|
| GPU, un dégradé plein écran (2 880 × 1 800) | ≤ 1,5 ms (estimé 0,3-1 ms : ~150 op/px, aucune texture) | relecture d'un pixel (D0′) ; **arrêt** > 3 ms → LUT par dégradé pour les parties lisses, arrêts durs analytiques |
| Frame au pan, 4 dégradés plein écran superposés parmi 20 calques | p95 ≤ 8,33 ms | `banc:degrade-rendu` |
| Frame en glissant une poignée, document dense (24 000 traits) | p95 ≤ 8,33 ms ; CPU de séance ≤ 0,5 ms | `banc:degrade-geste` |
| Uniformes ancrés | ~1 µs et 64 octets par dégradé monté et par frame de caméra | idem |
| Mémoire, par dégradé | ~0,5 Ko de peinture + zone (8 o/sommet, + indices) ; mesh GPU = la zone (4 sommets pour la vue ; ~100 Ko pour une zone ColorDrop de 5 000 sommets) | — |
| Plafonds | 1 024 dégradés / document (2 048) ; 256 meshes montés (512) ; 32 passes / tuile | refus et compteurs nommés, HUD `d` |
| Tuile | +1 passe (~0,2 ms CPU) par grand dégradé, dans le budget de cuisson existant | `banc:degrade-lointain`, pic tenu (leçon n°171) |
| Fichiers | SVG : ~60 octets par arrêt, 256 secteurs × ~200 o pour un angulaire ; PDF : quelques Ko par dégradé | devis |

---

## 8. Les tranches (question 7)

Chaque tranche : un commit, `protocole-modif.md` à la lettre (auto-checklist des six classes, garde `hot-path-guard`
BLOQUANTE, banc ROUGE sur HEAD puis vert, contre-preuve par sabotage), ressenti de Reda aux tranches ✋. Oracles d'image :
le PAPIER du document pour référence (leçon n°131), la FORME et non une quantité (n°133), l'export ET l'écran quand
l'ordre décide (n°137), moyenne par blocs 4 × 4 contre le tramage.

| Tranche | Contenu | Effort | Banc (ce qu'il mesure · contre-preuve · rouge sur HEAD) |
|---|---|---|---|
| **G0** — la peinture au document | `peinture.ts` (types, normalisation, `evaluer` sRGB/OKLab, algèbre du repère), champs persistés, relecture défensive, op `peinture`, crochet `__encre.poserDegrade` ; rendu en uni `rec.color` en attendant G1 | S-M | `banc:degrade-document` : `evaluer` contre une référence f64 ÉCRITE À PART dans le banc (10 000 t, ≤ 10⁻⁹) ; aller-retour IndexedDB et `.encre` au bit (repère f64) ; undo/redo uni ↔ dégradé ; peinture corrompue → nommée, aplat gardé ; genre inconnu → refus « version plus récente » ; corpus sans dégradé identique à l'octet · sabotage « interpoler en prémultiplié » → rouge · rouge : module absent |
| **G1a** — rendu de près, opaque | `MaillageDegrade`, shader (3 formes, 3 étendues, 2 espaces, tramage, arrêts durs), évaluation ANCRÉE, bande opaque, `horsChamp` sur les sites du § 3.2, compteur de composite, loupe + clip de l'aplat, teinte de sélection | M | `banc:degrade-rendu` : PNG contre l'oracle f64 à ×1, ×10³, ×10⁹, ×10²⁰ et à 10⁶ dans un étage, canevas tourné de 30° (bloc ≤ 0,5/255, pixel ≤ 2/255) ; **arrêt dur à ≤ 0,5 px à ×10⁹ et ×10²⁰** ; centre d'un angulaire posé à ×1 vu depuis un nœud à > 48 bits : tour complet ; 24 paires d'`order` consécutifs dégradé/encre opaque, gomme plus récente qui troue, plus ancienne sans effet ; un calque (chemin qui serait direct) ≡ deux ; traits du corpus identiques au pixel ; coût plein écran (relecture d'un pixel) · sabotage « ancrage coupé » → arrêt dur décalé ≥ 10³ px · rouge : rien n'est rendu |
| ↳ *découpe (07/11, validée)* | **G1a-1** : mesh + shader, bande opaque, `horsChamp` (prédicat `degradeAuMesh`), composite exigé, sélection, loupe en RÉGIME DIRECT (sommets ancrés, C + J·ancre en f64) ; au-delà de \|AB\| écran > 2²⁰ px, repli UNI au premier arrêt, compté (`degradeRendu().horsRegime`). **G1a-2** : l'évaluation ANCRÉE (§ 3.4 — t relatif au centre de l'écran, arrêts et bords de période dépliés sur la vue, 16 places, débordement → uni nommé), ×10⁹ → ×10²⁰, étage ; le centre d'un angulaire depuis > 48 bits attend la géométrie exacte de l'aplat (dette T9 du pot de peinture) | | G1a-1 : `banc:degrade-rendu` (oracle ×1, ×10³, 30°, legacy ; arrêt dur ≤ 0,5 px ; repli hors régime ; 24 paires ; gomme ; undo sans fondu ; sélection ; 1 calque ≡ 2 ; corpus) · sabotage « laissé au champ » |
| **G1b** — flux, Alpha Lock | translucide dans le flux (`attacherDoux` généralisé), `couperFlux` pour tout dégradé aux TROIS écrivains, blend `alpha-lock`, `notifyLockedContent` | S-M | `banc:degrade-translucide` : dégradé translucide entre surligneurs, 24 paires consécutives (leçon n°42) ; Arranger d'un dégradé sous trois surligneurs (leçon n°180) ; undo → blanc → redo identique (n°41) ; Alpha Lock : 0 pixel hors de l'encre, encre plus ancienne teintée, plus récente non · sabotage « pas de coupure » → un surligneur plus ancien passe dessus · rouge : un translucide mal ordonné |
| **G2** — champ lointain | `dessinerDegrade` hors lot (mécanisme partagé avec calque-image T4), stencil A44, profondeur de rang, alpha de calque, petits en couleur moyenne, 32 passes / tuile | M | `banc:degrade-lointain` (+ `banc:tuiles-calques` étendu) : peinture dense (24 000 traits) + 50 dégradés, dézoom ×1 → ×10⁻³ en planche-contact sans trou ni flash (n°32) ; bascule mesh ↔ tuile ≤ 2/255 de moyenne sur le dégradé (n°14) ; dégradé sous Alpha Lock exact en tuile ; passes par tuile ≤ plafond ; pic mémoire tenu · sabotage « stencil non posé » → le dégradé déborde de l'encre · rouge : le dégradé disparaît au dézoom |
| ↳ *G3a (08/11)* | le MODE et la SÉANCE, cible « La vue » : `degrade/geste.ts` (machine fermé/ouvert/séance, poignées en unités du nœud, ⇧ 15°, overlay par `trace.ts`), l'hôte de `main.ts` (zone = la vue + 32 px, aperçu RECHARGÉ dans les meshes du calque actif, Terminé = UN pas `add`), bande C1 minimale, G / menu Outils / QuickMenu derrière Expérimental, R7 (ouvrir le dégradé applique l'ajustement ; ouvrir un ajustement termine le dégradé ; refus nommé sous un bloc de texte) | | `banc:degrade-geste` : drapeau ; A et B à ±0,5 px à ×1, ×10⁹, ×10²⁰ (zone ±1 px) ; aperçu vivant ; un pas ; Échap ; ⇧ ; poignées ; molette pendant le glisser ; sorties (⌘Z, outil, ajustement, labo coupé) ; pincement (séance annulée, poignée rendue) ; calque actif supprimé en séance ; Alpha Lock du calque ; `degradeSaisir` fermé ≤ 50 ns ; overlay borné · contre-preuves « A collée à l'écran » (molette) et « unités de racine » (MESURÉ : la caméra garde A et B à 10⁻³ px en racine, elle tombe par le nœud seulement) |
| ↳ *G3b (08/11)* | les CIBLES (§ 4.1) : bande C1 (la cible écrite) et segmenté C2 (Sélection · Aplat · Sur l'encre · Calque écrêté · Vue, indisponible = grisée + raison), résolution automatique (sélection à frontière → aplat UNI du calque actif sous l'appui → vue, ou l'encre forcée sous Alpha Lock), un tap en séance recible (A et B gardés à l'écran) ; zone FIXE triangulée une fois (sélection, aplat), aperçu repeint par uniformes seuls ; Aplat = un pas `peinture` sur l'aplat visé ; Sur l'encre = aplat verrouillé, aperçu `alpha-lock` sous composite exigé le temps de la séance (`exigerCompositeDegrade`) ; Calque écrêté = un lot [calque neuf, écrêtage, aplat] ; refus nommés (verrouillé, masqué, sélection d'objets sans frontière, aucun aplat, frontière qui se croise, nœud injoignable) ; la sélection survit au mode. Un aplat DÉJÀ dégradé n'est pas repris en automatique (sinon une vue couverte d'un dégradé interdirait le second) : « Aplat » choisi le reprend | | `banc:degrade-cibles` : bande ; Sélection (aperçu dans la frontière, zone ±1 px, nœud) à ×1 et ×10²⁰ loin de l'origine ; la sélection survit ; Aplat (aucun objet neuf, A/B ±0,5 px, un pas) ; aplat dégradé non repris ; Sur l'encre ; Alpha Lock forcé ; Calque écrêté (un pas) ; aperçu verrouillé et composite rendu à l'Échap ; recibler en séance ; Vue ; refus « verrouillé » · contre-preuve « toute cible écrit la vue » |
| ↳ *G3c-1 (08/11)* | le PANNEAU C3 minimal (en bas) : Forme (Linéaire · Radial · Angulaire), Étendue (Prolonger · Répéter · Miroir), ⇄ Inverser (t → 1 − t : l'échange des deux couleurs) ; un tap en séance repeint l'aperçu ; choix tenus pour la SESSION, écrits par le panneau et la bande C1 ; l'overlay du radial et de l'angulaire trace le CERCLE de rayon \|AB\| sous la garde du tracé (entier si petit, l'arc visible seul si grand, rogné sinon). Découpe : G3c-2 croix au tap + pile locale ; G3c-3 chevrons + banc dense | | `banc:degrade-panneau` : panneau visible/caché ; 5 combinaisons forme × étendue lues au document, aperçu ET posé à la couleur de l'oracle (`tAuPoint` + `evaluer` sur la peinture posée, 3 points hors des t entiers) ; Inverser ; cercle du radial ; grand cercle borné à ×10⁴ ; choix gardés après Terminé · contre-preuve « l'aperçu ignore le panneau » |
| ↳ *G3c-2 (08/11)* | la CROIX au tap (< 8 px hors des poignées : Terminé · Défaire · Aperçu maintenu · Réinitialiser · Annuler ; fermée par ses boutons, Échap, tout posé, toute transition du mode) — le posé hors des poignées reste INDÉCIS jusqu'à 8 px, la retrace (Q4) décidée à la frame ; la PILE LOCALE de séance (glisser, retrace, réglages du panneau, Réinitialiser) : ⌘Z, deux doigts et « Défaire » rendent la dernière retouche, pile vide = Annuler ; elle n'écrit JAMAIS dans l'historique du document (seul Terminé y pousse un pas) ; vidée à la fin de séance et au changement de cible | | `banc:degrade-pile` : tap → croix au tap, séance immobile ; glisser → retrace ; ⌘Z × 4 défait retrace, forme, B, puis annule ; historique et objets inchangés ; Défaire, Réinitialiser (puis Défaire), Aperçu maintenu, Annuler, Terminé (UN pas) ; changer d'outil ferme la croix · contre-preuve « la pile écrit dans l'historique » |
| ↳ *G3c-3 (08/11)* | les CHEVRONS hors champ (spec § 5.6) : une poignée hors de la vue se signale au bord (rentré de 28 px), sur la demi-droite du centre de la vue vers elle — borné par construction à tout zoom ; un tap dessus CADRE A et B par un VOL (A36) dans le nœud de la séance, \|AB\| à la moitié du petit côté, la séance continue ; le GLISSER sur planche dense : l'aperçu ne marque plus la vue « sale » à chaque frame (le bloc `refreshVisible` + enregistrement de pose ne tourne plus pendant qu'on tire une poignée) ; les textes du dégradé au VOUVOIEMENT, comme le reste de l'interface | | `banc:degrade-chevrons` : aucun chevron vue pleine ; B poussé hors champ → chevron au bord, direction ±2° ; tap → vol, A et B dans la vue, séance au bit ; ×10⁶ (B à ~10⁸ px) → chevron borné, tap ramène · contre-preuve « chevron sur la poignée ». `banc:degrade-dense` (`?seed=8000`, frames pilotées + `readPixels`) : coût propre du glisser (p95 glisser − repos) ≤ 2 ms ; aucune frame « sale » · contre-preuve « l'aperçu salit la vue » ; p95 TOTAL ≤ 8,33 ms NON JOUÉ en headless (rendu logiciel) — à jouer en Chrome réel |
| **G3 ✋** — le geste | mode, entrées, `degradeSaisir`, séance (copie, discipline `dragging`), A→B vivant, ⇧, cibles et bande C1/C2, panneau C3 minimal (formes, étendue, inverser, Terminé/Annuler), croix au tap, overlay borné, nœud de l'aplat, chevrons | M-L | `banc:degrade-geste` (harnais de l'atelier, cadence de main) : A et B à ±0,5 px de la pointe à ×1, ×10⁹, ×10²⁰ ; Échap → rien au document ni à l'historique ; Terminé → UN pas ; la sélection survit à l'entrée et à la sortie ; second doigt : la vue bouge, pas les poignées ; overlays bornés ×1 → ×10³⁰⁸ (`banc-overlays-zoom.mjs`) ; p95 ≤ 8,33 ms en glissant une poignée sur le document dense · sabotage « poignée en unités de racine » → A décollé de la pointe à ×10²⁰ · rouge : aucun mode |
| **G4 ✋** — arrêts, bibliothèque | deux pistes sur la ligne et la barre, ajout / glisser / retrait (les deux gestes), sélecteur ciblé par identité, pipette d'arrêt, Opacité, Classique/Perceptuel, bibliothèque partagée + perso | M | `banc:degrade-arrets` : plafond de 12 nommé ; arrêt retiré ; opacité 0 au milieu → le papier exactement où l'oracle le dit ; préréglage choisi sous un sélecteur ouvert → aucune mauvaise pastille recolorée ; bibliothèque écrite ET relue, les deux valeurs de chaque booléen (n°80) ; bancs de la Carte de dégradé verts · rouge : pas de piste d'opacité |
| **G5 ✋** — ré-édition, objets | « Modifier le dégradé », uni ↔ dégradé, transport par transformer / Distort, recolorer épargne, ajustements aux arrêts (`batch`), ColorDrop sur un aplat dégradé (si T4 est là) | M | `banc:degrade-objet` : un pas par séance ; rotation 30° et échelle ×2 en X → repère et ellipse = oracle, poignées à 0,1 px ; 50 transformations ≡ la transformation nette (≤ 1/255) ; Distort → jacobienne + message ; TSL sur un calque à dégradés → arrêts transformés, un pas · rouge : pas de ré-édition |
| **G6** — export | § 6 : SVG, PDF, devis, masques d'Alpha Lock et de Fondu | M-L | `banc:degrade-export` : SVG rastérisé par Chrome ≡ PNG, PDF rastérisé par `sips` ≡ PNG, à la tolérance du banc d'export existant, pour chaque forme × étendue × pistes × espace ; angulaire PDF exact, SVG sous l'écart annoncé ; lecteur prémultipliant simulé ≤ 1/255 · sabotage « sans subdivision » → 64/255 ; « sans masque d'Alpha Lock » → rectangle qui déborde · rouge : pas de dégradé dans le fichier |
| **G7** — Fondu | `role: 'fondu'`, destination-out, composite exigé, export (G6), dette des tuiles nommée | S-M | `banc:degrade-fondu` : alpha du calque = 1 − rampe analytique sur l'encre plus ancienne, encre plus récente intacte, calques du dessous intacts de près · rouge : pas de fondu |
| **G8** — dans le masque de calque | la cible « Dans le masque » | S | après P5 : un fondu linéaire dans le masque = rampe d'alpha du calque conforme à l'analytique |
| **G9** — façade / MCP | `dessin_degrade`, `objets_modifier` sur la peinture | S | aller-retour par l'API, schéma validé |

**Dépendances.**

```
ColorDrop T2 (genre aplat, union, persistance) ──► G0
ColorDrop T3, moitié géométrie (triangulation en cache, loupe + clip de l'aplat) ──► G1a ──► G1b ──► G7
                                         calque-image T4 ⇄ G2 (« élément hors lot » : le premier arrivé l'écrit)
G1b + G2 ──► G3 ✋ (Reda dézoomera : un dégradé qui disparaît au loin serait le premier constat)
G3 ──► G4 ✋ ──► G5 ✋ (ColorDrop T4 pour la graine sur un aplat dégradé)
G1a + ColorDrop T8 (zone evenodd exportée) ──► G6        P5 (masque de calque) ──► G8        G3 ──► G9
D3′ (tuiles de calque) ferme la dette du Fondu au loin et approche les modes de calque ; il RÉUTILISE dessinerDegrade.
```

Si ColorDrop T2 tarde, G0 ne peut pas partir seul (le dégradé EST un aplat) ; la moitié géométrique de T3 peut, elle,
être avancée par G1a et reprise par T3 — une seule triangulation, un seul clip (leçon n°66).

---

## 9. Risques

- **R1 — Dépendance au genre aplat** (T2/T3) : le chantier le plus large du pot de peinture (les 50 fonctions) passe
  avant. Parade : G1a peut porter la géométrie de zone si T3 est en retard.
- **R2 — L'ancrage** : trois formes × trois étendues × deux régimes × nœud ancêtre ; un seul oubli se voit comme un arrêt
  dur qui saute au zoom. Parade : l'oracle f64 et le sabotage « ancrage coupé » dans G1a, la bascule de régime testée
  des deux côtés.
- **R3 — Alpha Lock vivant** ≠ Procreate (teinte cuite) : à montrer à Reda (§ 10 Q10) ; comportement stable et
  explicable, mais nouveau.
- **R4 — Lecteurs SVG** : subdivision contre le prémultiplié, secteurs de l'angulaire (coutures possibles dans
  certains lecteurs malgré le recouvrement) — le banc G6 dit Chrome ; Illustrator et Inkscape restent à regarder à l'œil.
- **R5 — Tuiles** : passes par dégradé (plafonnées), Fondu ignoré au loin et modes de calque en Normal jusqu'à D3′ —
  des mensonges NOMMÉS, comptés au HUD.
- **R6 — Réserve des deux champs** (`t0-verifications.md` § 1.3) : une encre translucide d'un champ de nœud dessiné
  APRÈS celui du dégradé et plus ancienne que lui est rejetée là où un dégradé OPAQUE a écrit sa profondeur. Mesurée en
  G1a, jamais supposée ; partagée avec les aplats et les images.
- **R7 — Les modes qui tiennent le posé** (ajustements, texte, guides, dégradé) : ordre de priorité dans
  `main.ts:19263-19290`, et un seul mode ouvert à la fois (l'ouverture de l'un ferme les autres, Terminé implicite).
- **R11 — Géométrie d'aplat en f32 (dette COMMUNE à tous les aplats, ColorDrop compris ; constat A98)** : `anneaux`
  est un Float32Array relatif à l'origine de l'aplat ; un sommet à d unités de l'origine porte d·2⁻²⁴ unité d'erreur,
  soit **E·Z·2⁻²⁴ px** au bord lointain d'une zone d'étendue E revue à ×Z (mesuré : sélection de ~1 000 px tracée à
  ×1, dégradé posé à ×10⁶ → 24 px au bord opposé). Arbitrage G3b (lead, 08/11) : le repère de la zone est À
  L'APPUI — exact là où l'on regarde quand on pose (sommets visibles ±1 px, `banc:degrade-cibles` S6) ; un repère
  « neutre » (centre, échelle réduite) ne gagne RIEN (le f32 est relatif : 16 px uniformes, et 14 px là où l'on
  regarde). Remède : une géométrie f64, ou des morceaux à origines locales — un chantier des aplats, pas du dégradé.
- **R8 — Coût GPU** sous ANGLE-Metal : estimé, pas mesuré ; arrêt écrit au § 7.
- **R9 — Versions** : la montée unique des genres non-traits doit être coordonnée entre ColorDrop T2, calque-image T1
  et G0 ; sinon trois montées successives et trois fenêtres d'incompatibilité.
- **R10 — Les ajustements aux arrêts** approchent une fonction non linéaire entre deux arrêts : écart mesuré en G5 ; si
  > 4/255 pour un ajustement, le dire au toast (jamais d'effet partiel muet).

---

## 10. Questions de goût pour Reda (jamais tranchées seul ; défaut proposé entre crochets)

**TRANCHÉES (lead, 08/11, mandat « lead total » de Reda ; consignées au commit de G3a)** :
- **Q16 (nouvelle) — le drapeau** : G3 et G4 restent derrière **Expérimental** (`labo=1` ou Préférences) jusqu'à G5 —
  sans lui, aucune entrée (menu, G, QuickMenu atténué) ; banc de garde « sans labo, aucune entrée, G inerte »
  (`banc:degrade-geste`, cas D). C'est ce qui tient « G3 n'atteint pas 4180 avant G5 » sans branche parallèle.
- **Q3** : couleur COURANTE → couleur PRÉCÉDENTE (celle que l'appui long sur la pastille reprendrait, T11b ; la
  secondaire si l'historique est vide), opaques — l'analogue de la pastille coupée en deux de Procreate.
- **Q9** : piste d'opacité REPLIÉE derrière « Opacité » (la Gradient Map de Procreate n'en a pas) — § 5.4 corrigé.
- **Q13** : pas de ⌥ en V1.
- **Alpha Lock du calque (garde de G3a)** : comme Procreate, un dégradé posé sur un calque en Alpha Lock naît
  VERROUILLÉ (`alphaLocked` = le verrou du calque, capturé à TERMINÉ — un trait le capture au posé, à noter pour la ré-édition de G5) ; l'aperçu se mélange de même.
- **Q1, Q2, Q4 à Q8, Q10 à Q12, Q14, Q15** : les défauts entre crochets ci-dessous.

- **Q1 — Où vit l'outil** : [Ajustements → Dégradé, avec G et le QuickMenu, là où Procreate range Liquify et Clone] ;
  ou un 11ᵉ bouton de la barre haute (contre la parité P6) ; ou, en plus après ColorDrop T4, un onglet « Dégradés » du
  panneau Couleurs dont la pastille se verse par ColorDrop.
- **Q2 — Interpolation par défaut** : [Classique (sRGB) : celle de notre Carte de dégradé, de SVG et de PDF, exporte
  sans rééchantillonnage] ; ou Perceptuel (OKLab) : le défaut de Photoshop depuis 2021, milieux plus justes (bleu →
  jaune passe par un bleu-vert (108, 171, 199) au lieu d'un gris (128, 128, 128)). Réglable par dégradé dans tous les cas.
- **Q3 — Arrêts par défaut** : [primaire → secondaire, opaques] ; ou primaire → transparent (un glacis en un geste).
- **Q4 — Glisser hors des poignées pendant une séance** : [retrace le dégradé en cours] ; ou valide et en commence un
  autre.
- **Q5 — Fusion** : [par un calque de dégradé, 26 modes exacts] ; ou par objet, quatre modes natifs.
- **Q6 — Sans sélection** : [zone = la vue du moment, agrandissable] ; ou un aplat « illimité » qui couvre tout le plan
  (plus proche de « tout le calque », mais un objet sans emprise pour l'index, le cadrage « tout voir » et l'export).
- **Q7 — Retirer un arrêt** : [les deux gestes : relâcher loin de la ligne (notre Carte) et maintien (Procreate)] ; ou
  un seul, et lequel.
- **Q8 — Sélection d'objets sans frontière** : [refus « Entourez la zone »] ; ou l'enveloppe des objets.
- **Q9 — Piste d'opacité** : [visible d'emblée au-dessus de la barre, comme Photoshop] ; ou repliée derrière
  « Opacité » pour une barre à la Procreate.
- **Q10 — Alpha Lock vivant** (teinte qui suit l'encre plus ancienne) : d'accord, ou faut-il le figer ?
- **Q11 — Le Fondu** (gomme en dégradé) dès V1, ou attendre le vrai masque de calque ?
- **Q12 — Angulaire** : [départ sur A→B, sens horaire à l'écran] ; ou anti-horaire.
- **Q13 — Raccourcis** : [G ; ⇧ = 15° ; ⏎ Terminé ; Échap Annuler] ; faut-il ⌥ pour un radial tracé depuis le centre
  ou un linéaire symétrique ?
- **Q14 — Tramage** : [toujours actif, invisible à ±½ LSB] ; ou une préférence (Procreate l'offre à l'export).
- **Q15 — Un dégradé sur la vue d'un calque déjà dessiné** : [dans le calque, au-dessus de l'encre, avec une pastille
  « Mettre derrière l'encre » (= Arranger tout en arrière)] ; ou un calque neuf automatique.

---

## 11. Ce que ce document amende dans `remplissage/spec.md` § 6

1. § 6.5 « chunks de peinture » → **un mesh par dégradé** (D1, images) ; l'ancienne G1b devient S-M (les coupures
   existent).
2. § 6.5 « LUT, atlas 1 024 × N » → **arrêts en uniformes** + oracle f64 : arrêts durs nets à tout zoom, aucune
   texture par valeur (n°170).
3. § 6.2 `ax, ay, bx, by` → **repère affine** (transformations exactes, `gradientTransform`, `/Matrix`).
4. § 6.5 « (u, v) par sommet, recalculés en f64 aux sommets clippés » → **évaluation ancrée** chiffrée (§ 3.4).
5. § 6.6 fusion par objet → **fusion par le calque** ; l'objet en V2.
6. § 6.3 / 6.10 G2 « nouveau membre de `ToolKind` » → **un mode** dans Ajustements : la sélection survit, aucun site
   de `ToolKind` (`tools.ts:238`) à toucher.
7. § 6.5 tuiles « couleurs par sommet échantillonnées » → **`dessinerDegrade`**, le même shader (le pré-mélange vers
   le papier y peindrait du papier sur le dessin).
8. § 6.9 « attendre le masque » → **Fondu** en V1, le masque en G8.
9. § 6.4 cibles → + **calque écrêté neuf** ; Alpha Lock possible par objet ; zone « vue » = quatre coins dans le nœud
   du regard (R-D4 fermé).
10. § 6.10 tranches → G0-G9 du § 8 (tuiles AVANT le premier geste de Reda ; export et Fondu séparés).

Sources web : [Adobe — Gradient interpolation in Photoshop](https://helpx.adobe.com/photoshop/using/gradient-interpolation.html) ;
[MDN — CSS Color Module Level 4, interpolation des dégradés](https://developer.mozilla.org/en-US/blog/css-color-module-level-4/).
