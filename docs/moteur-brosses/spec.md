# Moteur de brosses — spécification d'architecture

> **Statut : SPEC, aucune ligne de `src/` ni d'`index.html` touchée.** Écrite le 30/09/2026 sur `vague10-theme`
> (HEAD `20a7ad9` ; `tessellate.ts`, `main.ts` et `brushstudio.ts` étaient modifiés par d'autres agents pendant la
> lecture : les numéros de ligne cités sont ceux de l'arbre du 30/09, à revérifier avant de coder).
> Demande de Reda (30/09) : « la puissance de Procreate avec du VECTORIEL en ZOOM INFINI » — bibliothèque vivante,
> bord doux et opacité à la pression selon la brosse, TOUS les réglages du Brush Studio présentés comme dans
> Procreate, un trait net et juste au-delà de ×10⁹. **Périmètre** (Reda, 30/09 01:10) : « ajoute tout, sauf
> l'Animation et la 3D » — Wet Mix, grain « Moving », pointes-image complètes et doigt sont des EXIGENCES V1 ; seuls
> Materials et le grain 3D sont hors périmètre.
> Lu : `docs/procreate-handbook/brushes.md` (en entier), `docs/comparatif-procreate-2026-09/2-brosses.md`,
> `docs/comparatif-procreate.md`, `docs/moteur-millions.md`, `docs/zoom-profond.md` (§0-2, §6), `docs/lecons-erreurs.md`
> (rendu, ordre, depth, translucides, unités), `CLAUDE.md`, et au code : `chunks.ts`, `chunkfield.ts`, `tiles.ts`,
> `grain.ts`, `tessellate.ts`, `tools.ts`, `types.ts`, `pressure.ts`, `vectoriel.ts`/`svg.ts`/`pdf.ts`, `layers.ts`.
> Les chiffres marqués « estimé » sont des ordres de grandeur à mesurer par le banc de la tranche D1 ; tout le reste
> est lu dans le code ou dans le manuel.

## 0. Ce que ce document tranche, en dix lignes

1. **Le mur n'est pas le manque d'attributs, c'est la GÉOMÉTRIE QUI SE RECOUVRE.** Un ruban (quads + un disque par
   sous-point) couvre chaque pixel plusieurs fois ; tant que l'alpha est uniforme, le depth « premier gagne » rend ça
   exact. Dès que l'alpha varie dans le trait, aucune règle de mélange ne sauve une géométrie qui se recouvre (§2.1).
2. Les voies A (ruban enrichi), B (tampons) et C (raster) ont chacune un défaut rédhibitoire sur ce point ou sur le
   zoom infini ; **je recommande une voie D : le trait comme CHAMP DE COUVERTURE ANALYTIQUE, évalué par cellules
   disjointes** — chaque pixel n'est évalué qu'une fois par trait, à partir de la ligne centrale (façon Slug/Vello).
3. D rend exacts : bord doux, pression/vitesse/inclinaison → opacité, effilage d'opacité, fall-off, flow, croisements
   sans stries, grain EN ALPHA (M3), grain « Moving », couleur le long du trait, plume biseautée, gomme douce.
4. Les tampons (B) deviennent un TYPE D'ÉLÉMENT des mêmes cellules (espacement, scatter, count, jitters, formes
   image). Tout ce qui LIT la peinture déjà posée (doigt, Wet Mix tirage/flou, modes Blending, bords brûlés, modes de
   fusion non natifs) passe par une voie hybride H : **lecteurs de fond** évalués en direct par une passe ordonnée,
   puis mis en cache au posé dans des **tuiles humides RÉGÉNÉRABLES** — recuites depuis les sources vectorielles à
   chaque palier de zoom, donc justes à tout zoom, au prix d'une « mise au point » transitoire (§2.6).
5. Zoom infini : exact pour tout ce qui est analytique ou procédural ; une pointe-image garde des BORDS nets (champ de
   distance multicanal extrait à l'import) mais son intérieur et un grain-image flouent au-delà de leur résolution —
   arbitrage de goût (§5).
6. Mémoire : ~80 o par sous-point contre ~540 o pour le ruban actuel (estimé) ; le coût se déplace vers le GPU
   (~10-30 opérations × K éléments par pixel) — risque n°1 sur l'Air, banc de charge dès la 1re tranche.
7. **Aucun trait existant ne change** : un trait sans `rendu` suit le chemin d'aujourd'hui au bit ; les 16 brosses
   restent au ruban tant qu'aucun réglage « riche » n'est tiré de son neutre (court-circuit, leçon n°76).
8. Une brosse devient une DONNÉE (`BrosseDef`, format maison versionné `.encrebrosse`) ; un trait porte un INSTANTANÉ
   de rendu (`RenduTrait`, interné dans le document) et ses entrées dynamiques BAKÉES par point (leçon n°56).
9. Première tranche : l'Aérographe (bord doux) en mesh individuel, ruban vif et posé par le MÊME shader, banc de
   croisement contre un oracle CPU, banc de charge sur l'Air.
10. L'import `.brush` est faisable sans dépendance (ZIP + `DecompressionStream`, bplist, NSKeyedArchiver), mais sa
    fidélité dépend de la table de clés à établir sur des fichiers réels (§3.4).

---

## 1. Exigences : chaque réglage du Brush Studio, et comment il se rend en vectoriel à zoom infini

Verdicts : **TEL QUEL** (même sémantique) · **ADAPTÉ** (même intention, mécanisme différent, divergence écrite) ·
**HORS** (hors périmètre, motif). « D » = modèle de couverture analytique (§3.2), « élément » = élément de cellule
(segment de ligne centrale ou tampon), « baké » = calculé à l'ingestion et rangé par point (canal `opa`, §3.3).
Existant = déjà livré au ruban (`2-brosses.md`).

### 1.1 Stroke Path et Stabilization (§5.1-5.2)

| Réglage | Verdict | Rendu vectoriel à zoom infini |
|---|---|---|
| Spacing | ADAPTÉ | sous un seuil (~12 % du diamètre, à calibrer) : modèle CONTINU, le profil transversal intègre l'empilement des tampons (§3.2) ; au-dessus : éléments TAMPONS espacés en longueur d'arc de la ligne centrale |
| Spacing Jitter | TEL QUEL | tampons : tirage par tampon depuis la graine du trait (persistée) |
| Jitter Lateral | ADAPTÉ | tampons : tel quel ; continu : bruit lisse de la ligne centrale, graine persistée, baké au posé |
| Jitter Linear | TEL QUEL | tampons seulement |
| Fall Off | TEL QUEL | opacité × f(u), u = longueur d'arc ; calculé au rendu depuis `RenduTrait` (dépend de la longueur totale, comme l'effilage) |
| StreamLine, Stabilization, Motion Filtering + Expression | existant | entrée, pas rendu (`stabilize.ts`) |
| StreamLine Pressure | TEL QUEL | lissage de la pression à l'ingestion (P0 de l'audit, A37) — prérequis de la pression → opacité |

### 1.2 Taper (§5.3)

| Réglage | Verdict | Rendu |
|---|---|---|
| Pressure Taper Size, Link Tip Sizes, Tip | existant | rampes de `buildProfile` (`tessellate.ts` ~1588) |
| Pressure Taper Opacity | TEL QUEL | rampe d'opacité sur les mêmes longueurs, au rendu ; au ruban vif la rampe de fin suit la pointe comme celle de taille aujourd'hui |
| Pressure Taper Pressure | ADAPTÉ | option « le fuseau suit la pression réelle du lever » (canal baké) |
| Touch Taper (jeu séparé doigt/souris) | TEL QUEL | second jeu de rampes choisi par `pointerType` au posé, figé dans `RenduTrait` |
| Tip Animation, Classic Taper | TEL QUEL | animation du fuseau dans l'aperçu du Studio (UI) ; « classique » = seconde courbe de rampe dans `RenduTrait` |

### 1.3 Shape (§5.4)

| Réglage | Verdict | Rendu |
|---|---|---|
| Shape Source (bibliothèque) | ADAPTÉ | formes PROCÉDURALES (rond, ellipse, carré arrondi, étoile…) évaluées en SDF : nettes à tout zoom |
| Shape Source (image importée), Shape Editor | ADAPTÉ | à l'import, l'image devient un CHAMP DE DISTANCE MULTICANAL (bords nets à tout grossissement) + une texture de niveaux de gris basse résolution (intérieur, qui floute en plongée, §5 Q2) ; continu : profil P(v, θ) intégré (LUT 2D) ; tampons : atlas mipmappé ; éditeur : importer, coller, inverser, recadrer |
| Input Style Azimuth | TEL QUEL | orientation de la pointe = azimut du stylet (Pointer Events `azimuthAngle`/`tiltX/Y`), baké par point |
| Input Style Azimuth + barrel roll | ADAPTÉ | `twist` quand le matériel l'expose (Wacom Art Pen) ; sinon inerte, dit dans le Studio |
| Rotation (relative au trait, −100 à +100 %) | TEL QUEL | angle pointe/tangente → ellipse orientée : largeur = fonction d'appui de l'ellipse dans la normale (plume biseautée, P1 de l'audit) |
| Scatter, Count, Count Jitter, Randomized | TEL QUEL | éléments tampons (angle, nombre, graine) |
| Flip X / Flip Y | TEL QUEL | transformation de la forme source |
| Roundness Graph, Pressure/Tilt Roundness | TEL QUEL | aplatissement de l'ellipse, baké par point si piloté |
| Roundness Jitter | ADAPTÉ | tampons : tel quel ; continu : bruit lisse le long de u |
| Shape Filtering | TEL QUEL | trois échantillonnages de la forme-image : au plus proche (« aucun », crénelé voulu), bilinéaire (« classique »), trilinéaire + champ de distance (« amélioré ») ; les formes procédurales ont leur antialiasing analytique |

### 1.4 Grain (§5.5)

| Réglage | Verdict | Rendu |
|---|---|---|
| Behavior « Texturized » | TEL QUEL (corrigé) | coordonnées MONDE comme aujourd'hui, mais module la COUVERTURE (révèle le dessous) au lieu de tirer la couleur vers le papier (`chunks.ts` ~127 : `mix(uGrainPapier, …)`) ; valable à toute opacité (M3) |
| Behavior « Moving », Movement | TEL QUEL | coordonnées du TRAIT (u × mouvement, v × r) : mouvement 0 = grain traîné en stries, 100 % = rouleau |
| Scale, Zoom (Cropped / Follow Size), Rotation | TEL QUEL | échelle en px de DESSIN (suit `drawZoom` comme la taille), ou proportionnelle au rayon ; rotation dans le repère du trait |
| Depth, Depth Minimum, Depth Jitter | TEL QUEL | intensité (existant) ; plancher ; bruit le long de u |
| Offset Jitter | TEL QUEL | décalage tiré de la graine du trait |
| Blend Mode du grain, Brightness, Contrast | TEL QUEL | fonction de transfert du grain dans le shader (LUT), avant la multiplication de la couverture |
| Grain Source (bibliothèque, import), Grain Editor + Auto Repeat | ADAPTÉ | procédural (le bruit actuel, `grain.ts`) + textures raccordables ; outil de raccord (miroir, fondu de bord) en tranche tardive ; image = résolution finie |
| Grain Filtering | TEL QUEL | mêmes trois échantillonnages que la forme |
| 3D Grain Behavior | HORS | peinture 3D (seule exclusion du grain) |

### 1.5 Rendering (§5.6) et Wet Mix (§5.7)

| Réglage | Verdict | Rendu |
|---|---|---|
| Light / Uniformed / Intense / Heavy Glaze | ADAPTÉ | règle d'accumulation DANS le trait : max à l'intérieur d'un passage, accumulation réglable entre passages, plafond d'opacité (§3.2) ; 3 variantes nommées, calibrées à l'œil contre Procreate |
| Uniform / Intense Blending | ADAPTÉ (voie H) | lecteur de fond : le dépôt se mélange à la couleur de la toile relue sous le trait (§2.6) ; « intense » = flux complet et tirage fort |
| Flow | TEL QUEL | amplitude du profil + taux d'accumulation entre passages |
| Wet Edges | TEL QUEL | profil transversal à liseré plus dense (LUT) |
| Burnt Edges (+ mode) | TEL QUEL (voie H) | lecteur de fond SANS intégrale de chemin : sur la frange, le mode choisi (Color Burn par défaut) appliqué contre le fond relu au même pixel — le lecteur le moins cher |
| Blend Mode du trait | TEL QUEL | Normal, Produit, Écran, Addition : fonction de mélange FIXE, sans surcoût ; les 22 autres (Incrustation, Lumière tamisée, Teinte…) : lecteur de fond au pixel (voie H), mêmes formules que les modes de calque (`blendmodes.ts`) |
| Luminance Blending | TEL QUEL (voie H) | lecteur de fond au pixel : on fond la luminance, la teinte du fond est gardée |
| Alpha Threshold | TEL QUEL | seuil sur M avec antialiasing d'1 px (bords nets d'une brosse texturée) |
| Classic Normal Combine | TEL QUEL | variante du mode de combinaison du Dual Brush (§1.7) |
| Dilution | TEL QUEL (D) | part d'eau : plafond d'opacité du dépôt et désaturation vers la toile (avec H) |
| Charge | TEL QUEL (D) | réservoir qui s'épuise avec u (décroissance du dépôt), rechargé à chaque posé |
| Attack | TEL QUEL (D + H) | part du dépôt qui REMPLACE la peinture tirée (1 = couvrant, 0 = la toile domine) ; réglages avancés : attaque × azimut/inclinaison, canal baké |
| Pull | ADAPTÉ (voie H) | la brosse transporte la couleur de la toile relue EN AMONT sur son chemin (noyau exponentiel en u, longueur ∝ Pull) ; divergence : le trait ne relit pas ce qu'il vient lui-même d'estomper |
| Grade | TEL QUEL (D + H) | contraste du grain appliqué au dépôt humide |
| Blur, Blur Jitter | TEL QUEL (voie H) | la toile relue est prise à un niveau de mip ∝ Blur (flou isotrope sous la pointe) ; jitter = bruit le long de u |
| Wetness Jitter | TEL QUEL | tirage par trait de la dilution, depuis la graine persistée |

### 1.6 Color Dynamics, Dynamics, Apple Pencil, Properties, Materials (§5.8-5.12)

| Réglage | Verdict | Rendu |
|---|---|---|
| Stroke Color Jitter (5 canaux) | existant | tirage par trait (`colordyn.ts`) |
| Stamp Color Jitter | ADAPTÉ | tampons : par tampon ; continu : bruit le long de u → couleur PAR ÉCHANTILLON (canal baké) |
| Color Pressure / Tilt (H, S, B, secondaire) | TEL QUEL | couleur par échantillon bakée depuis la pression/inclinaison du point (aujourd'hui : moyenne du geste) |
| Color Barrel Roll | ADAPTÉ | `twist` si exposé |
| Speed → Size | existant | `dynamics.ts` |
| Speed → Opacity | TEL QUEL | canal `opa` baké |
| Speed → Spacing | TEL QUEL | tampons seulement |
| Jitter Size / Opacity | TEL QUEL | tampons : par tampon ; continu : bruit lisse en u (ou par trait, déjà faisable) |
| Pressure Graph, Pressure → Size | existant | courbe appliquée à l'entrée (`pressure.ts:33-37`) |
| Pressure → Opacity / Flow (M6) | TEL QUEL | canal `opa` baké ; flow = amplitude du profil |
| Pressure → Bleed | TEL QUEL | dureté LOCALE par échantillon (le bord s'adoucit sous l'appui) |
| Tilt → Size | existant | `tilt.ts` |
| Tilt → Opacity / Gradation / Bleed | TEL QUEL | canaux bakés (opacité, dureté) |
| Barrel Roll → Size / Opacity / Bleed | ADAPTÉ | `twist` si exposé |
| Cursor Outline, Hover, Hover Fill | TEL QUEL (UI) | contour de pointe à la taille réelle ; aperçu au survol du stylet (Wacom : `pointerType pen` sans pression) |
| Max/Min Size, Max/Min Opacity, Preview Size, Orient to Screen | TEL QUEL | bornes de `BrosseDef` ; orientation de la forme relative au canvas ou à l'écran (le canvas tourne) |
| Stamp Preview, Smudge Pull | TEL QUEL / voie H | aperçu ; longueur du noyau de tirage quand la brosse sert au doigt |
| Materials (Metallic, Roughness) | HORS | peinture 3D (Reda : « tout sauf l'Animation et la 3D ») |

### 1.7 Outils, Dual Brush, bibliothèque, import (§2, §3, §6, §7)

| Exigence | Verdict | Rendu / mécanisme |
|---|---|---|
| Gomme avec n'importe quelle brosse | TEL QUEL | empreinte de la brosse choisie ; dure = bande de profondeur (existant) ; douce = ligne suivante |
| Gomme à opacité réduite / douce | TEL QUEL | trait analytique en mélange « destination-out » dans le flux ordonné : le depth protège l'encre PLUS RÉCENTE, l'ordre de dessin n'atteint que la plus ancienne (§3.5) |
| Doigt / estompe (M4), avec n'importe quelle brosse | ADAPTÉ (voie H) | lecteur de fond à couverture D : la couleur tirée en amont le long du geste remplace la toile sous l'empreinte ; en direct, passe ordonnée ; posé, tuiles humides régénérables (§2.6) ; question Q5 |
| Dual Brush, Combine Mode, Uncombine | ADAPTÉ | deux jeux d'éléments évalués dans le même fragment, combinés par un mode (multiplier, écran…) — tranche tardive |
| Bibliothèque → familles → brosses, créer, dupliquer, renommer, supprimer, réordonner, récents (8), épingler, recherche | TEL QUEL | registre de `BrosseDef` en IndexedDB (§3.3) ; fin de l'union fermée `BrushKind` (`types.ts:17-33`) |
| Brush Size Memory (4 repères) | existant | déjà au-delà (tout le modèle) |
| Reset Brush, point de retour, About (auteur, date, signature) | TEL QUEL | métadonnées de `BrosseDef` |
| Import `.brush` / `.brushset` / `.brushlibrary` | ADAPTÉ | §3.4 ; images Procreate intégrées (`bundledShapePath`) non disponibles → forme procédurale la plus proche + avertissement |
| Import `.abr` | ADAPTÉ | format Photoshop documenté en partie : pointes échantillonnées (images) et dynamiques de base ; tranche après `.brush` |
| Export / partage de brosse, glisser-déposer | TEL QUEL | `.encrebrosse` (§3.3) |

---

## 2. Les voies, évaluées à fond

### 2.1 Le problème qui décide : composer UN trait dont l'alpha varie

Soit M(x) la couverture d'un trait au pixel x (0 à 1). La bonne image est `fond × (1 − M) + couleur × M`, avec M
calculé UNE fois pour tout le trait. Or le ruban actuel couvre chaque pixel plusieurs fois : un disque par sous-point
(leçon n°4) plus un quad par segment, et le trait se recroise dans tout gribouillis. Cinq façons de résoudre :

| Règle | Ce qu'elle rend au pixel | Erreur, alpha variable |
|---|---|---|
| (i) **premier gagne** — une profondeur par trait, test LESS (aujourd'hui, `Chunk.depthFor`, `chunks.ts` ~392) | la couverture du premier morceau dessiné | exacte si l'alpha est uniforme (d'où l'absence d'auto-assombrissement aujourd'hui) ; croisement d'un cœur tardif à 0,6 sur la frange d'un passage antérieur à 0,3 → 0,3 rendu : **trou de −50 %** ; côté intérieur des jointures : quelques % → stries périodiques sur un dégradé |
| (ii) **accumulation** — sans depth, mélange « over » | 1 − (1 − c₁)(1 − c₂) | surcroît c₁(1 − c₂), jusqu'à **+0,25** aux jointures : perles (le chapelet du surligneur, `moteur-millions.md` §5) |
| (iii) **profondeur codée par la couverture** | le plus couvrant passe, mais se mélange PAR-DESSUS le précédent | double mélange quand le plus faible arrive d'abord : **coutures jusqu'à +0,25** aux jointures |
| (iv) **isolation** — le trait seul dans une cible, MAX, puis composé une fois | M exact | exacte ; c'est le « Wash » de Krita (tampons en ALPHA_DARKEN = max, fusion unique) et ce que fait déjà notre ruban vif translucide (`AlphaFilter`, `main.ts` ~17880) ; **une passe de rendu par trait** : possible pour le trait en cours, impossible pour 100 000 |
| (v) **géométrie disjointe** — chaque pixel couvert une seule fois par trait | M exact, sous n'importe quel mélange | exacte ET regroupable en chunks : c'est la seule |

Conclusion : les attributs (u, v, alpha) de la voie A sont la bonne SÉMANTIQUE, mais posés sur une géométrie qui se
recouvre ils ne peuvent pas être justes hors isolation. D garde la sémantique et change la géométrie.

### 2.2 Voie A — ruban enrichi (u, v, alpha par sommet)

On garde `tessellate.ts`, on écrit par sommet la longueur d'arc, le travers et l'alpha ; le fragment calcule bord
doux, grain, opacité. Forces : la plus proche de l'existant, zoom infini intact (tout reste analytique), export
possible en maillage de dégradés. Mur : §2.1 — en chunks elle retombe sur (i) ou (ii), donc trous ou perles ; exacte
seulement en (iv) (le vif, ou quelques traits). S'y ajoutent : +8 à 12 o par sommet sur ~540 o par sous-point, un
disque dont le « v radial » ne se raccorde pas à celui du quad (le bord doux dessine la jointure), et les quads à coins
perpendiculaires qui crantent quand le rayon varie vite (A37, point 4) deviennent visibles en dégradé.

### 2.3 Voie B — tampons instanciés procéduraux

Le trait se déroule en instances (position, rayon, angle, opacité, graine) espacées ; le fragment évalue une forme
SDF ou image × grain × flow. Forces : parité de rendu la plus littérale, import `.brush` fidèle, scatter/count/jitters
natifs. Murs : (1) les tampons d'un trait se recouvrent PAR CONSTRUCTION (espacement 5 % ≈ 20 tampons par diamètre) :
l'accumulation directe est juste à opacité 100 % (« Build-up ») mais le plafond d'opacité exige l'isolation (iv) ;
(2) sur-dessin massif (un trait de 30 px sur 1 000 px ≈ 600 000 px remplis, `2-brosses.md`) : impossible à rejouer par
frame à 100 000 traits, donc cuisson obligatoire, recuisson par palier de zoom, zone froide agrandie ; (3) gomme,
lasso, découpe, export à refaire sur des tampons ; (4) une forme image floute en plongée.

### 2.4 Voie C — patchs raster locaux

Un trait « pixel » s'imprime dans une image ancrée dans un repère local, à la résolution du geste. Forces : TOUT
Procreate devient possible, y compris doigt et Wet Mix. Murs : pas de zoom infini pour ces traits (flous comme une
photo au-delà de la marge) ; mémoire — un trait de 30 × 1 000 px à dpr 2 et marge 2 pèse ~1 Mo en RGBA8 (estimé),
donc inenvisageable comme mode général ; annulation par instantanés de tuiles ; deux natures d'encre dans un document. C'est le
REPLI de la voie H (§2.6), pas une voie générale.

### 2.5 Voie D — couverture analytique par cellules disjointes (RECOMMANDÉE)

Le trait est rangé comme aujourd'hui (points, `order`, calque, nœud) ; au rendu, sa ligne centrale lissée devient une
liste d'ÉLÉMENTS (segments à rayon variable, ou tampons) dans une texture de données, et son empreinte est pavée de
CELLULES carrées DISJOINTES (4 sommets chacune), chacune portant la liste des éléments dont la couronne l'atteint.
Le fragment parcourt la liste de SA cellule et calcule M(x) exactement (§3.2). Chaque pixel est évalué une fois par
trait : bord doux, opacité variable, croisements, grain en alpha, mélange « destination-out » deviennent exacts.
C'est l'idée de Slug (courbes évaluées au pixel, listes par bandes) et de la rastérisation fine de Vello (listes de
segments par tuile), appliquée à un trait à rayon variable plutôt qu'à un contour rempli.

- **Zoom infini** : tout est en coordonnées LOCALES au chunk (comme aujourd'hui) ; la couverture ne dépend pas d'un
  nombre de segments de disque, seule la subdivision de la spline garde un LOD (le même `detail` qu'aujourd'hui) ;
  la loupe (`originShift`) et 2b s'appliquent aux éléments comme aux sommets (§3.5).
- **Mémoire** (estimé) : ~32 o par élément + ~50 o de cellules et listes ≈ **80 o par sous-point**, contre ≈ 540 o au
  ruban (disque de 12 segments ≈ 13 sommets × 22 o d'attributs + 144 o d'indices, plus le quad). Plus léger que
  l'existant à contenu égal.
- **GPU** (estimé) : par pixel couvert, K éléments × ~25 opérations. Écran 1320 × 840 à dpr 2, complexité de
  profondeur 3, K = 6 → ~4 GFLOP par frame, ~10 % d'un GPU M1 à 60 i/s, 25-60 % d'un Intel Iris selon le modèle.
  C'est le risque n°1 (§5), mesuré dès D1.
- **Chunks** : un second type de chunk (« analytique ») dans le FLUX ORDONNÉ des translucides (`chunkfield.ts` ~70) :
  même contiguïté d'`order`, même recuisson, même culling par bbox d'encre (leçon n°45), même tramage de naissance
  (leçon n°35). Un changement de type ouvre un nouveau chunk.
- **Coût** : un nouveau shader, un constructeur de cellules (O(sous-points)), un type de chunk, un chemin de tuile ;
  les outils qui lisent le DOCUMENT (lasso, découpe, gomme destructive, export) ne changent pas de modèle.

### 2.6 Voie H — les LECTEURS DE FOND : passe ordonnée en direct, tuiles humides régénérables au posé

Doigt, Wet Mix (tirage, flou), modes Blending, bords brûlés, fusion de luminance et modes de fusion non natifs ont un
point commun : leur couleur dépend de la peinture DÉJÀ posée sous eux, dans leur calque, à leur rang d'`order`. Aucune
couverture ne suffit. H garde le trait VECTORIEL (chemin, couverture D, paramètres) et calcule son effet sur la toile
relue — c'est l'hybride de C (un résultat raster) et d'une estompe ordonnée (des sources vectorielles).

- **Le modèle.** Au pixel x, d'abscisse u et de travers v dans le trait :
  `tiré(x) = Σₖ wₖ · fond_mip(ℓ)(chemin(u − Δₖ) + v·n)` — la toile relue EN AMONT le long du geste, au même travers, sur
  un noyau exponentiel de longueur L (Pull, Smudge Pull), à un niveau de mip ℓ ∝ flou ET ∝ pas entre prises
  (préfiltrage : jamais d'escalier quand le noyau s'étire en plongée). Le dépôt (couleur × charge × dilution) se mêle à
  `tiré` selon Attack ; le résultat remplace la toile avec l'opacité W = couverture D du trait. Doigt = dépôt nul ;
  Blending = noyau court ; bords brûlés, luminance et modes non natifs = noyau de longueur nulle (le fond au pixel).
- **En direct.** Le trait vif est le plus récent de son calque : son fond est le calque lui-même, que le compositeur
  rend déjà seul dans son RT MSAA (`layers.ts` ~1684 ; un lecteur force le composite, leçon n°52). Une passe par frame :
  résolution MSAA, copie de la région (empreinte + L), mips si le noyau est long, puis le trait vif lit cette copie.
  Estimé : 0,3 à 1 ms GPU pour une région de 500 × 500 px et 16 prises.
- **Posé : les tuiles humides.** Rejouer chaque lecteur à chaque frame exigerait de rendre le calque par tranches
  d'`order`, une fois par lecteur visible (×50 pour 50 coups de doigt) : impossible. Le RÉSULTAT est donc mis en cache
  dans des tuiles qui reprennent la pyramide, le LRU, les fondus et la relève hiérarchique de `tiles.ts`. Une tuile
  humide contient, SOUS le masque des lecteurs, le calque rendu jusqu'au dernier lecteur qu'elle touche ; les traits
  plus récents se dessinent par-dessus en vectoriel, et hors du masque rien ne change. Ce n'est PAS la tuile menteuse
  de la leçon n°31 : la cuisson emploie les vrais shaders (ruban et couverture), sans sous-échantillonnage ni largeur
  constante. Elle demande une FENÊTRE d'`order` (uniforme + `discard`) dans les deux shaders, fenêtre infinie par
  défaut : un court-circuit, prouvé au pixel par le corpus.
- **Zoom infini par RECUISSON.** Les sources restent vectorielles : à chaque palier (×2) la tuile se recuit depuis
  elles, donc un doigt passé sur un bord net redevient juste à ×10⁹ (le fond est re-rendu net, puis ré-estompé).
  Pendant la recuisson l'ancêtre agrandi reste affiché puis fond vers le net — la « mise au point » de la tranche D,
  validée par Reda pour le champ lointain.
- **Invalidation.** Modifier un trait plus ancien sous un lecteur (annuler, lasso, recolorer, gommer) recuit les
  tuiles de ce lecteur et de ceux qui le recouvrent (cascade par `order`, index spatial des lecteurs par calque).
  L'estompe devient NON DESTRUCTIVE : déplacer ce qui est dessous le ré-estompe au nouvel endroit (divergence avec
  Procreate, question Q5).
- **Coût (estimé).** Mémoire : 64 tuiles 512² ≈ 64 Mo, élargies sur 16 Go (budgets adaptatifs, accord du 17/07).
  Recuisson d'une tuile : S + 1 rendus fenêtrés des chunks qui la touchent (S = lecteurs dans la tuile) et S copies ;
  budgétée à 3 ms par frame, soit ~0,5 à 1,5 s de mise au point après un saut de palier dans une zone très estompée.
  Au repos : un sprite par tuile.
- **Repli C, critère d'arrêt écrit.** Si la passe vive dépasse 4 ms sur l'Air, ou si Reda refuse la mise au point,
  les tuiles humides sont FIGÉES à la résolution du geste (+ marge) : classique, léger, flou en plongée.

### 2.7 Matrice de synthèse

| Critère | A ruban enrichi | B tampons | C raster | **D cellules** | **H lecteurs de fond** |
|---|---|---|---|---|---|
| Bord doux | oui (perles aux jointures) | oui | oui | **exact** | par D |
| Opacité variable sans stries | non hors isolation | non au plafond d'opacité | oui | **exact** | par D |
| Flow / glacis | approché | natif | natif | **modélisé** (§3.2) | par D |
| Grain en alpha / « Moving » | oui / oui | oui / oui | oui / oui | **oui / oui** | Grade |
| Formes image, scatter, count | non | **natif** | natif | par élément tampon | par D |
| Doigt, Wet Mix, Blending | non | non | **oui** | non (dépôt seul) | **oui** |
| Net à tout zoom | oui | SDF oui, image non | **non** | oui (bords d'image : oui) | oui, après recuisson |
| Mémoire, 100 000 traits, Air 8 Go | ≈ ruban + 20 % | cuisson lourde | **impossible en général** | **≈ ruban ÷ 6** | tuiles bornées (~64 Mo) |
| GPU par frame | faible | très fort (sur-dessin) | faible | moyen-fort | 1 passe au vif ; recuisson budgétée |
| Chunks / tuiles | oui / oui | cuisson + recuisson | patchs à part | nouveau type / approché puis exact | fenêtre d'`order` / tuiles humides |
| Gomme bandes / douce | oui / non | à refaire / oui | oui / oui | **oui / oui** | invalide et recuit |
| Sélection, découpe | oui | à refaire | raster | **inchangées** (modèle du document) | inchangées + invalidation |
| Export PDF / SVG | maillage / non | lourd | image | PDF exact lourd, SVG approché | image (PNG exact) |
| Ruban vif < 10 ms | oui | oui | oui | **oui, même shader** | oui (+0,3 à 1 ms) |

---

## 3. Recommandation

**D pour tout le rendu des brosses nouvelles, les tampons de B comme type d'élément de D, le ruban actuel gelé pour
tout l'existant, et la voie H pour tout ce qui lit la toile (doigt, Wet Mix, Blending, bords brûlés, modes non
natifs), C restant son repli écrit.** Une seule sémantique de couverture, un seul shader pour
le trait vif, le trait posé, les tuiles et l'export PNG — la leçon n°66 (deux constructeurs divergent) appliquée à
tout le moteur de brosses.

### 3.1 Vue d'ensemble

```
pointeur ─► ingestion (courbe, lissage de pression, vitesse, inclinaison) ─► points (x, y, p) + canaux bakés (opa, …)
                                                                                │
      BrosseDef (bibliothèque) ── au posé ──► RenduTrait (instantané interné) ──┤
                                                                                ▼
      ligne centrale lissée (buildProfile + smoothCenterline, INCHANGÉS) ─► éléments ─► cellules disjointes + listes
                                                                                │
        ┌─────────────── ruban vif (1 trait, reconstruit sur sa queue) ─────────┤
        ├─────────────── chunk analytique dans le flux ordonné (par order) ─────┤──► shader de couverture (UN seul)
        ├─────────────── loupe / 2b (zoom profond) ─────────────────────────────┤
        └─────────────── tuile de champ lointain ───────────────────────────────┘
                                                                                │ si RenduTrait.lecteur
      voie H : fond relu (calque rendu seul, fenêtre d'order) ─► prises en amont ─► vif : passe ordonnée
                                                                                   posé : tuiles humides recuites
```

### 3.2 Le modèle de couverture (la sémantique, écrite une fois)

Pour un élément SEGMENT j (P₀, P₁, rayons r₀, r₁, opacités o₀, o₁, abscisses u₀, u₁) : distance signée à l'enveloppe
de la « capsule inégale » (tangente commune aux deux disques — ce qui corrige au passage les crans d'A37 point 4),
paramètre t* du point le plus proche, ρⱼ = distance normalisée (0 sur l'axe, 1 au bord), puis
`aⱼ = o(t*) · P(ρⱼ, θ)` où P est le PROFIL TRANSVERSAL de la brosse (LUT : dureté, forme intégrée le long du trait,
flow, bords humides ; θ = angle pointe/tangente pour une forme orientée).

- **Passages.** Les éléments d'une liste sont rangés par u ; un saut d'abscisse supérieur à ~2 rayons ouvre un nouveau
  passage. Dans un passage, `m_k = max aⱼ` (pas de perles aux jointures) ; entre passages,
  `M = mix(max_k m_k, 1 − Π_k (1 − m_k), accumulation)`, où `accumulation` vient du mode de glacis et du flow
  (Light Glaze : un croisement fonce avec flow < 100 %, comme la capture `brush-studio-settings/13`).
- **Plafond et finitions.** `M = min(M, opacité du trait)`, puis seuil alpha éventuel, grain `M × mix(1, g, profondeur)`,
  plans de coupe `netCut` (demi-plan analytique antialiasé au lieu d'un clip de géométrie), antialiasing d'un pixel
  écran (`uPixel` = taille monde d'un pixel, uniforme de frame).
- **Élément TAMPON** (centre, rayon, angle, flow, graine, forme) : `aⱼ = flowⱼ · Forme(Rⱼ⁻¹(x − cⱼ)/rⱼ) · grain` ;
  accumulation `1 − Π(1 − aⱼ)` dans le trait, puis le même plafond : c'est l'isolation (iv) calculée au pixel, donc
  le plafond d'opacité de Procreate sans passe par trait. Budget K par cellule (cible ≤ 32) : au-delà, la cellule se
  subdivise ; sous le seuil d'espacement, la brosse passe au modèle continu dont le profil intègre l'empilement.
- **Sortie** : couleur prémultipliée × M, mélange du mode de la brosse, test de profondeur `depthFor(order)` SANS
  écriture, `discard` si M = 0. Le calque compose ensuite à son opacité comme aujourd'hui.
- **Couture entre cellules** : les listes sont construites avec la marge de la couronne + l'antialiasing, et le point
  d'évaluation est ramené dans la cellule (`clamp`) ; deux cellules voisines évaluent alors le même M à moins d'un
  demi-pixel près, et le MSAA ne voit jamais deux fragments du même trait sur le même échantillon.

### 3.3 Les données

**Une brosse = `BrosseDef`, format maison versionné** (fichier `.encrebrosse` = ZIP écrit à la main comme `.encre` :
`brosse.json` + `forme.png` + `grain.png` + `vignette.png` ; `.encrebrosses` = une famille).

```ts
interface BrosseDef {
  format: 'encre-brosse'; version: 1           // lecture défensive champ par champ, absent = défaut (leçon n°80)
  id: string; nom: string; famille: string      // id OUVERT : fin de l'union fermée BrushKind
  moteur: 'ruban' | 'couverture'                // 'ruban' = le chemin d'aujourd'hui, au bit
  meta: { auteur?: string; creee: string; signature?: string; origine?: OrigineImport; pointDeRetour?: unknown }
  // Un bloc par section du Studio, dans l'ordre de Procreate (présentation : cf. docs/ui-procreate/) :
  trace: { espacement: number; jitterEspacement: number; jitterLateral: number; jitterLineaire: number; attenuation: number }
  stabilisation: { streamline: number; streamlinePression: number; stabilisation: number; filtrage: number; expression: number }
  effilage: { stylet: Effilage; tactile: Effilage }          // taille, opacité, pointe, longueurs, lien
  forme: { source: SourceForme; durete: number; rotation: number; scatter: number; count: number; countJitter: number;
           aleatoire: boolean; flipX: boolean; flipY: boolean; rondeur: number; rondeurPression: number;
           rondeurInclinaison: number; jitterRondeur: number; entree: 'toucher' | 'azimut' | 'azimutRotation' }
  grain: { source: SourceGrain; comportement: 'texture' | 'mobile'; mouvement: number; echelle: number;
           zoom: 'fixe' | 'suitTaille'; rotation: number; profondeur: number; profondeurMin: number;
           jitterProfondeur: number; jitterDecalage: boolean; fusion: ModeGrain; luminosite: number; contraste: number }
  rendu: { glacis: 'leger' | 'uniforme' | 'intense' | 'lourd'; flux: number; bordsHumides: number; fusion: ModeTrait;
           seuilAlpha: number }
  humide: { dilution: number; charge: number; attaque: number; tirage: number; grade: number; flou: number;
           jitterFlou: number; jitterHumidite: number }                // tirage et flou : voie H
  brulure: { bords: number; mode: ModeTrait; luminance: boolean }    // voie H (lecteur au pixel)
  couleur: { tampon: Jitter5; trait: Jitter5; pression: Canaux4; inclinaison: Canaux4 }
  dynamique: { vitesse: { taille: number; opacite: number; espacement: number }; jitter: { taille: number; opacite: number } }
  stylet: { courbe: NoeudCourbe[]; pression: Cibles; inclinaison: Cibles & { seuil: number }; rotation: Cibles }
  proprietes: { tailleMin: number; tailleMax: number; opaciteMin: number; opaciteMax: number; orienteEcran: boolean }
  courant: { taille: number; opacite: number; memoires: unknown[] }  // l'état de la barre latérale
}   // Effilage, SourceForme, SourceGrain, Jitter5, Canaux4, Cibles, ModeGrain, ModeTrait : types auxiliaires, tranche L1
```

- **Les 16 brosses d'usine deviennent 16 `BrosseDef` `moteur: 'ruban'`** dont la conversion redonne EXACTEMENT les
  `BrushOptions` d'aujourd'hui (banc d'égalité profonde sur les 16, tranche L1). Leurs réglages actuels (neuf modèles
  en localStorage, `tools.ts` ~350) sont migrés à la lecture, jamais détruits.
- **Règle de bascule** : une brosse `ruban` dont on tire un réglage riche de son neutre (dureté < 100 %, pression →
  opacité, effilage d'opacité, grain en alpha…) passe en `couverture` pour les traits À VENIR. Le Studio le dit.
- **Un trait porte un instantané, jamais une référence vivante** : `StrokeRec.rendu?: number` indexe une table
  `rendus: RenduTrait[]` du document (la part de `BrosseDef` qui sert au RENDU : profil, forme, grain, glacis, flow,
  fusion, effilages d'opacité, fall-off, seuil). Interné au posé par identité d'objet (le Studio fige un nouvel objet à
  chaque édition) : O(1), aucun hachage dans la boucle de dessin. Éditer une brosse ne change donc aucun trait posé.
- **Les entrées dynamiques sont BAKÉES par point**, dans des tableaux PARALLÈLES à `points` (jamais un changement de
  pas de `points`, que lisent découpe, transverse, export, hit-test) : `opa?: Float32Array` (pression, vitesse,
  inclinaison, jitter → opacité, après leur courbe), puis `durete?`, `angle?`, `teinte?` quand leurs tranches arrivent.
  Une découpe TRANCHE ces tableaux avec `points` (leçon n°56 : un morceau ne re-simule jamais ; leçon n°152 : un champ
  persisté se vérifie à la relecture — longueur égale au nombre de points, sinon ignoré et NOMMÉ).
- **Persistance** : champs optionnels, absent = trait d'aujourd'hui (même discipline que `nd`, `zoom-profond.md` §6.7) ;
  `SavedStroke` (`persist.ts:77`) et `EncreStrokeMeta` gagnent `rendu?`, `opa?`… ; la table `rendus` et les images
  (formes, grains) vivent dans le document IndexedDB et dans le manifeste `.encre`, purgées au chargement quand plus
  aucun trait ne les référence (comme la purge des effacés). Pas de bump de version.
- **Bibliothèque** : magasin IndexedDB `brosses` (hors document) + `familles: { id, nom, icone, ordre, brosses[] }`,
  récents (8), épinglées.
- **Lecteurs de fond** : `RenduTrait.lecteur` (doigt, tirage/flou humide, Blending, bords brûlés, luminance, mode non
  natif) range le trait dans un index spatial des lecteurs PAR CALQUE, qui sert à l'invalidation des tuiles humides.
  Le document ne stocke que le vecteur : les tuiles humides sont un cache régénérable, jamais persisté ni exporté tel
  quel. Les pointes-image stockent leur champ de distance multicanal et leur texture de gris dans la table d'images.

### 3.4 L'import Procreate

`.brush` = ZIP (`Brush.archive` + `Shape.png`/`Grain.png`/`QuickLook/Thumbnail.png` quand la brosse a ses images) ;
`Brush.archive` = plist binaire NSKeyedArchiver dont la racine `SilicaBrush` porte les réglages (`paintSize`,
`plotSpacing`, `shapeScatter`, `dynamicsPressureSize`, `textureScale`, `name`… ; une image intégrée est NOMMÉE par
`bundledShapePath`/`bundledGrainPath`). `.brushset` = ZIP de dossiers de brosses + un plist de set. Trois lecteurs
sans dépendance : ZIP (répertoire central + `DecompressionStream('deflate-raw')`), bplist00 (~200 lignes), résolution
des `UID` de `$objects` (~100 lignes). La table clé Procreate → `BrosseDef` s'établit sur un CORPUS de fichiers réels
(tranche I1 : vider toutes les clés d'une vingtaine de brosses), jamais sur des noms devinés ; chaque clé non traduite
est listée dans `meta.origine.clesIgnorees` et montrée à l'import (« ce qui n'a pas pu être repris »). Les images
intégrées de Procreate ne sont pas redistribuables : forme procédurale la plus proche + avertissement.

### 3.5 Le pipeline par mode

| Mode | Ce qui se passe | Invariants |
|---|---|---|
| **Ruban vif** | à chaque frame : `buildProfile` (inchangé) → éléments de la QUEUE modifiée seulement → cellules de la queue → téléversement partiel → mesh du trait vif, MÊME shader que le posé ; plus d'`AlphaFilter` (le plafond d'opacité est dans M) | 1re image encrée, latence inchangée, aucun pixel déjà encré ne s'éclaircit hors de la fenêtre d'effilage de fin |
| **Posé** | `endStroke` transfère éléments et cellules DÉJÀ calculés dans le chunk analytique de tête du flux ordonné (append, pas de re-calcul) | identité vif → posé au pixel ; zIndex = bande du flux + `order` ; contiguïté (leçons n°40-41) |
| **Recuisson LOD** | la subdivision de la spline suit `detail` comme aujourd'hui ; recuisson par cellule, en coulisse, bascule atomique (leçon n°13) | paramètre de qualité honoré sur tous les chemins (leçon n°50) |
| **Loupe / zoom profond** | le trait ré-ancré sort du champ (comme `dragging`), ses éléments sont réémis avec `originShift` ; en 2b, « plein / vide / arête » devient « valeur constante / modèle linéaire local de M » calculé en expansions exactes | jamais de fondu de naissance sur un changement de chemin (leçon n°47) |
| **Tuiles** | v1 : ruban simplifié à MASSE PERÇUE conservée (largeur × ∫profil, couleur mélangée au papier par l'opacité moyenne, `tiles.ts` ~537) ; v2 : le shader de couverture cuit dans la tuile | même couleur perçue d'un mode à l'autre (leçon n°14) |
| **Gomme** | bande dure : inchangée, elle rejette par profondeur les traits doux plus anciens ; gomme douce : élément « destination-out » dans le flux, depth en test (protège le plus récent) ; exige le composite (leçon n°52) ; ne se découpe pas au relâché, elle reste une bande | l'ordre relatif gomme/encre est transporté par toute opération (leçon n°53) |
| **Sélection, découpe, transform** | opèrent sur le DOCUMENT (points + canaux bakés) ; hit-test sur l'empreinte M > 0,1 ; coupe = plan analytique | un morceau garde `order`, `rendu`, canaux (leçon n°56) |
| **Lecteurs de fond (voie H)** | vif : passe ordonnée sur le calque rendu seul, copie de région, prises en amont ; posé : la tuile humide reçoit le résultat de la dernière frame vive, puis se recuit à chaque palier et à chaque invalidation | même shader vif / cuisson ; fenêtre d'`order` : aucun lecteur ne voit un trait plus récent que lui ; jamais de tuile cuite autrement qu'avec les vrais shaders (leçon n°31) |
| **Export PNG** | même pipeline ; les tuiles humides sont recuites à la résolution d'export | la cible mesurée est celle de l'export (leçon n°137) |
| **Export PDF** | lecteurs de fond : toujours en image (région estompée à la résolution demandée), AVERTIS ; traits doux : v1 en image, v2 : masque doux (groupe de transparence en luminosité, triangles ombrés en niveaux de gris, mode Lighten = max) | « mur n°5 » du devis vectoriel |
| **Export SVG** | dégradé d'alpha inexprimable en chemin : approximation par flou (`feGaussianBlur`) du cœur à l'opacité moyenne, ou image intégrée — à trancher (Q4) | l'avertissement dit lequel |
| **Vignettes, bloc d'essai du Studio** | rendus par le pipeline WebGL (cible hors écran puis image), pas en canvas 2D : sinon la vignette ment sur une brosse douce | vignette = sonde (leçon n°54) |
| **Undo** | inchangé (ajout/retrait de traits) ; la table `rendus` n'est jamais purgée tant qu'un trait de l'historique la référence | — |

### 3.6 Cohabitation : aucun trait existant ne change

- Un trait sans `rendu` passe par `Chunk` et `tessellateStroke` exactement comme aujourd'hui : aucun octet de ce chemin
  n'est modifié par les tranches D (garde : `git diff` de `tessellate.ts`/`chunks.ts` limité à des ajouts d'export).
- Banc de non-régression à chaque tranche : le corpus de documents de référence (bancs `?seed=` et `.encre` du corpus)
  rendu avant/après, **identique au pixel** ; toute différence est un rouge, même « invisible » (leçon n°76).
- Les 16 brosses d'usine restent au ruban pour les nouveaux traits tant que leur réglage est au neutre ; les nouvelles
  brosses d'usine (~20, feuille de route P2) naissent en `couverture`.
- Seul effet visible sur l'existant, à faire valider : la fin de l'`AlphaFilter` du ruban vif ne concerne que les
  brosses `couverture` ; le surligneur actuel garde le sien.

---

## 4. Le plan en tranches (un commit, une garde bloquante, un banc rouge → vert, un ressenti)

Chaque tranche suit `docs/protocole-modif.md` (auto-checklist, `hot-path-guard` bloquant, banc). « Rouge » = le banc
échoue sur HEAD avant la tranche ; le ressenti se juge au Wacom de Reda sur l'Air (atelier : Claude peint d'abord).

### Phase I — le trait doux et le doigt (la valeur n°1 pour un peintre)

| # | Tranche | Banc rouge → vert | Critère de ressenti |
|---|---|---|---|
| D0 | **Banc d'abord** : oracle CPU de M(x) (f64, même formule), rendu de référence d'un zigzag doux qui se recroise (le motif de la capture `13`), et banc de charge vide | l'oracle existe, le moteur n'a pas de trait doux : rouge par construction | — |
| D1 | **Aérographe** (17e brosse, `moteur: 'couverture'`, dureté réglable) : module de cellules + shader, trait vif ET posé en MESH INDIVIDUEL (chemin de la loupe/du glisser), plafond de traits doux montés nommé | écart à l'oracle ≤ 2/255 hors bande d'antialiasing ; identité vif → posé 0 px ; `banc-ruban-vif` : 1re image, latence ≤ Stylo ; corpus existant identique au pixel ; charge : 2 000 traits doux à l'écran, p95 < 16,7 ms sur l'Air | un ciel et une brume à l'aérographe, un gribouillis qui se croise sans strie ni perle |
| D2 | **Pression → opacité**, effilage d'opacité, fall-off, vitesse → opacité : canal `opa` baké, découpe et transform qui le tranchent | trait coupé au lasso puis recollé : 0 px de différence (leçon n°56) ; aller-retour `.encre` et IndexedDB au pixel | un glacis qui se charge sous l'appui, une fin de trait qui s'évanouit |
| H1 | **Doigt en direct** : lecteur de fond vif (passe ordonnée, copie de région, prises en amont, mips), toute brosse sert au doigt ; posé en tuile FIGÉE provisoire (le repli C) | le fond relu = le calque SANS le trait vif ni les calques au-dessus ; passe vive ≤ 4 ms sur l'Air (critère d'arrêt de H) ; latence du trait inchangée ; corpus identique au pixel | fondre la brume sur les arêtes des immeubles (M4) |
| D3 | **Chunks** : type de chunk analytique dans le flux ordonné, recuisson, culling par bbox d'encre, tramage de naissance, teinte de sélection | `?seed=` mixte 100 000 traits dont 20 000 doux : p95 pan/zoom < 16,7 ms ; protocole annuler → blanc → rétablir identique au pixel à chaque étape (leçon n°41) ; ordre sur 24 paires d'`order` consécutifs (leçon n°42) | une page dense peinte à vitesse de main sans accroc |
| H2 | **Tuiles humides régénérables** : fenêtre d'`order` dans les deux shaders (court-circuit par défaut), cuisson ordonnée, recuisson par palier, invalidation en cascade | tuile cuite = frame vive du même geste, au pixel ; un trait ancien déplacé sous l'estompe → la tuile suit ; plongée de 40 paliers dans une estompe : mise au point < 1,5 s, aucun trait plus récent pris dedans | plonger dans une zone estompée : elle redevient nette et juste |
| D4 | **Tuiles et zoom profond** : masse perçue en tuile, loupe, modèle linéaire de 2b | bascule chunks ↔ tuiles sans saut de teinte (planche-contact, leçon n°32) ; `banc:zoom-profond` sur traits doux | plongée ×10⁹ dans un halo : bord toujours doux, jamais de marche |
| D5 | **Grain en alpha (M3) et grain mobile** pour les brosses `couverture` ; 3 brosses d'usine texturées | grain posé sur une encre : le dessous se voit (plus le papier) ; grain identique vif / posé / exporté | fusain et pinceau sec à 40 % d'opacité |
| D6 | **Gomme douce** et gomme avec n'importe quelle brosse | gomme douce sur un trait ancien et un trait plus récent : seul l'ancien est entamé ; chemin direct mono-calque (leçon n°52) | estomper un bord à la gomme aérographe |

### Phase II — la bibliothèque vivante

| # | Tranche | Banc | Ressenti |
|---|---|---|---|
| L1 | Registre de `BrosseDef` (ids ouverts), 16 brosses d'usine en données, migration des réglages localStorage ; les treize sites typés de `BrushKind` lisent le registre | égalité profonde des `BrushOptions` des 16 avant/après ; relecture d'un profil de réglages ancien | rien ne bouge, c'est le but |
| L2 | Familles, créer / dupliquer / renommer / supprimer / réordonner, récents, épinglées, recherche (présentation : agents UI, `docs/ui-procreate/`) | dupliquer puis éditer la copie : l'original et ses traits intacts | ranger ses brosses comme dans Procreate |
| L3 | Export / import `.encrebrosse` et `.encrebrosses`, glisser-déposer | aller-retour octet pour octet des champs ; fichier d'une version future : champs inconnus conservés | partager une brosse entre deux documents |

### Phase III — l'import Procreate

| # | Tranche | Banc | Ressenti |
|---|---|---|---|
| I1 | Lecteurs ZIP, bplist, NSKeyedArchiver ; vidage des clés d'un corpus de `.brush` réels | les 20 fichiers du corpus lus sans erreur, clés listées | — |
| I2 | Table de correspondance → `BrosseDef`, images forme/grain, rapport des clés non reprises | pour chaque brosse du corpus : le rapport nomme tout ce qui n'est pas traduit (jamais de silence) | une brosse achetée par Reda, reconnaissable au premier trait |

### Phase IV — le reste du Studio

R1 forme orientée et plume biseautée (ellipse, azimut, profils P(v, θ)) · R2 **pointes-image complètes** (import,
éditeur, champ de distance multicanal pour des bords nets en plongée, filtrages) · R3 tampons (espacement, scatter,
count, jitters, couleur par tampon) · R4 Rendering (glacis nommés, bords humides, seuil alpha, modes de fusion natifs
par trait) · R5 couleur par échantillon (Color Pressure/Tilt) · R6 **Wet Mix complet** sur D + H (dilution, charge,
attaque, grade en D ; tirage, flou, jitters en H) et modes Blending · R7 bords brûlés, fusion de luminance et 22
modes de fusion non natifs par trait (lecteurs au pixel, sur H) · R8 export PDF à masque doux, SVG approché ·
R9 Dual Brush · R10 import `.abr`. Chaque ligne aura sa fiche (banc, ressenti) quand la phase I aura mesuré le coût
réel ; rien de ce bloc n'est optionnel (périmètre du 30/09), seul son ordre l'est.

---

## 5. Risques majeurs et questions au propriétaire

### Risques

1. **Coût GPU sur l'Air 8 Go.** La couverture analytique échange de la mémoire contre du calcul par pixel ; une
   peinture dense de grands traits doux peut dépasser le budget sur un Air Intel. Parades : LOD (sous ~2 px de large,
   le trait passe en tuile ou en élément unique), taille de cellule adaptative, K plafonné, cache de calque au repos
   (le « composite à chaque frame » est déjà un bloquant de la revue du 28/09). **Critère d'arrêt** : si D1 dépasse
   16,7 ms au p95 pour 2 000 traits doux sur l'Air de Reda, on se replie sur A en isolation pour le vif + tuiles
   « exactes » cuites par palier de zoom, et on le dit.
2. **Deux pipelines dans la zone la plus minée du dépôt** (flux ordonné, recuisson, contiguïté d'`order`, tramage,
   leçons n°33, 40-42, 45, 47, 49). Chaque tranche de la phase I refait le protocole annuler → blanc → rétablir et la
   planche-contact ; la garde relit spécifiquement « un état transitoire honoré dans CHAQUE branche » (leçon n°49).
3. **Pixi v8 bas niveau** : textures de données flottantes, `texelFetch`, téléversement PARTIEL d'une texture (le
   ruban vif en a besoin à chaque frame), contrat des ressources de shader (un seul site de construction, leçon n°8,
   `chunks.ts` ~137). À lire au source avant D1 ; si le téléversement partiel manque, un petit sous-système GL comme
   celui du compositeur.
4. **La promesse « vectoriel » à l'export** : un dégradé d'alpha n'a pas d'équivalent SVG simple, et le PDF exact est
   lourd. Sans décision, l'export d'une peinture douce sera une image — ce qui est dit, jamais caché.
5. **Import `.brush`** : clés non documentées, images Procreate non redistribuables, tampons approchés par le modèle
   continu sous le seuil d'espacement ; l'attente « ma brosse Procreate à l'identique » ne sera tenue qu'en partie.
6. **Tuiles humides (voie H)** : recuisson de S + 1 rendus par tuile dans une zone très estompée, transitoire de mise
   au point en plongée, invalidation en cascade ; et la leçon n°31 guette (une tuile qui ment). Parades : cuire avec les
   vrais shaders seulement, comparer au pixel la tuile cuite et la frame vive du même geste, abandonner tout job de
   cuisson périmé (leçon n°28). Repli C écrit.
7. **Périmètre** : la phase IV est un chantier ; elle ne démarre qu'après le ressenti de la phase I, mais elle est
   entièrement dans la V1.

### Questions à trancher (goût et compromis)

- **Q1 — Un trait doux qui se recroise** : fonce-t-il au croisement (glacis de Procreate avec flow < 100 %) ou reste-t-il
  uniforme (« Wash ») ? Défaut proposé : comme Procreate, réglé par le flow de chaque brosse.
- **Q2 — L'échelle du grain et de l'intérieur des pointes-image en plongée** (leurs BORDS restent nets) : figée au dessin (grandit et floute au zoom, fidèle au
  vectoriel), à l'échelle de l'écran (Procreate : même finesse partout mais le grain « glisse » sur le dessin), ou un
  grain PROCÉDURAL qui ajoute des octaves en plongée (papier infini, inédit) ?
- **Q3 — Les 8 brosses grainées d'usine** (Crayon sec, Fusain…) : leurs NOUVEAUX traits passent-ils au grain en alpha
  (juste, légèrement différent) ou restent-ils à l'identique ? Les traits déjà posés ne changent dans aucun cas.
- **Q4 — Export SVG des traits doux** : flou approché (vectoriel, pas exact) ou image intégrée (exacte, pas vectorielle) ?
  PDF : image d'abord, masque doux exact ensuite — d'accord ?
- **Q5 — Le doigt, destructif ou non ?** En H, une estompe SUIT ce qui est dessous : annuler ou déplacer un trait
  ancien la recalcule ailleurs, et elle reste juste en plongée (après ~1 s de mise au point dans une zone très
  estompée). Procreate, lui, FIGE ce que le doigt a touché. Proposé : H non destructif ; une commande « figer
  l'estompe » (repli C) pour qui veut le comportement de Procreate. La mise au point est-elle acceptable ?
- **Q6 — Effilage d'opacité en direct** : la fin du trait s'éclaircit sous la pointe pendant le geste (comme l'effilage
  de taille aujourd'hui) — ou seulement au lever ?
- **Q7 — Quelles brosses Procreate possèdes-tu ?** Le corpus d'I1 doit être le tien (plus une dizaine gratuites).
- **Q8 — La machine plancher** : Air M1/M2 ou Intel ? Le budget GPU de D1 en dépend d'un facteur 2 à 5.

---

## Annexe — sources externes consultées

- Krita, *Opacity and Flow* et modes Wash / Build-up (tampons dans un « stroke device » en ALPHA_DARKEN, fusion unique
  à l'opacité) : https://docs.krita.org/en/reference_manual/brushes/brush_settings/opacity_and_flow.html,
  https://krita-artists.org/t/understanding-wash-build-up-flow-opacity-brush-settings/21570
- Lecteur `.brush` (structure du ZIP, `Brush.archive` NSKeyedArchiver, `SilicaBrush`, `bundledShapePath`) :
  https://github.com/dymokomi/luce-procreate ; prototype d'import Krita :
  https://krita-artists.org/t/procreate-brush-import-plugin-prototype/104894
- Slug (courbes évaluées au pixel, listes par bandes) : https://github.com/EricLengyel/Slug,
  https://terathon.com/blog/decade-slug.html ; Vello (listes de segments par tuile, rastérisation fine analytique) :
  https://dev.to/kolkov/porting-vellos-gpu-tile-rasterizer-to-pure-go-7i8
- Concepts (traits vectoriels rendus « vector-hybrid ») : https://concepts.app/en/manual/brushes-and-tools

---

## 6. DÉCISION D'ARBITRAGE (30/09, 01:30) — la voie D est retenue, premier pas réordonné

Contre-avis de l'agent d'arbitrage (lecture de la spec, du code et du source de Pixi 8.19), décision de l'orchestrateur :

- **Voie D retenue** (couverture analytique par cellules disjointes, tampons de B comme type d'élément de D, ruban gelé
  pour l'existant). Ce n'est pas l'option ambitieuse mais la **seule exacte et chunkable** : la pré-passe de profondeur
  encodant la couverture, le « ruban disjoint » (bissectrices) et l'hybride « vif seul » ont été essayés et cassent
  (isolation déguisée ; stries ou coutures dans les virages serrés, le geste le plus fréquent ; ruban vif qui change
  au relâché). Le « 80 % plus tôt » = D1 + D2.
- **Premier pas = D0′ : oracle CPU f64 + SPIKE du shader HORS MOTEUR** (page WebGL2 autonome, sans Pixi, avec LE GLSL
  de production et LE module TS de construction des cellules que le moteur importera), 2 000 traits doux synthétiques
  (100-2 000 px, r 5-60 px, dureté 0-50 %), un draw call par 256 traits, 2 880 × 1 800 (Air à dpr 2), profondeur ≥ 3.
  **Critères d'arrêt** : écart à l'oracle ≤ 2/255 hors bande d'antialiasing ; **p95 GPU < 8 ms sur l'Air M2** (la
  moitié du budget, le reste va au composite, aux chunks, à l'UI) ; K p95 ≤ 16 à ×1 et ≤ 48 à ×100. Au-delà de 12 ms
  après décimation → repli écrit (A en isolation pour le vif + tuiles exactes par palier, en disant que le zoom infini
  est abandonné pour les traits doux).
- **Le critère « 2 000 traits doux » quitte D1 pour D3** (en mesh individuel il mesurerait les draw calls, pas le
  shader) ; D1 reçoit un critère de REMPLISSAGE (50 gros traits couvrant l'écran, profondeur 5, dpr 2) + latence.

### Les angles morts et leurs parades (à respecter dans toutes les tranches)
a. K n'est PAS borné par la taille de cellule (K ≈ 2r/pas, ∝ √(r·detail) au zoom) : le levier est la DÉCIMATION des
   éléments (tolérance de corde 1 px écran + tolérances sur r et o) ; réserve : élément « arc quadratique ». Banc :
   histogramme de K par cellule à ×1, ×10, ×100, ×1000.
b. Le ruban vif peut reconstruire toutes ses cellules à chaque frame (~1 ms) ; la « queue seule » est une optimisation.
   Invariant de `banc-ruban-vif` : aucun pixel déjà encré ne s'éclaircit hors de la fenêtre de queue.
c. GPU Apple (TBDR) : fragment en **`highp` partout** (en `mediump`, Apple passe en f16 et le bord doux fait des
   bandes) ; `discard` seulement pour le tramage de naissance.
d. Évaluer M au centre EXACT du pixel, SANS le `clamp` de §3.2 (la marge de couronne + 1 px rend la liste complète) :
   le clamp ferait une encoche par cellule sur un bord dur.
e. Les cellules peuvent garder `depthMask` à vrai (disjointes dans un trait) : même état GPU que le flux actuel.
f. **Piège Pixi** : `TextureStyle` par défaut en `linear` → texture flottante INCOMPLÈTE sans
   `OES_texture_float_linear` → texels NOIRS sans erreur. Donc `nearest`, sans mipmaps, et D0′ asserte un texel non
   nul. Le téléversement partiel manquant est sans conséquence mesurable avant D3.
g. Zoom profond : f32 local au chunk comme les sommets ; soustraire dans le repère local AVANT toute distance.
h. Mémoire réelle ≈ 100-140 o par élément (toujours ~4× sous le ruban) ; un chunk de 256 traits ≈ 2-3 Mo de texture,
   à compter dans le budget < 400 Mo.
i. Fragmentation du flux (alterner ruban translucide et trait doux = un chunk par trait) : à trancher en D3 sur un cas
   alterné MESURÉ (format de sommet en union, ou migration des rubans translucides vers D, gated par Reda).
j. Tuiles v1 à masse perçue = un pont ; D4 vise la v2 (le shader dans la tuile), sinon saut à la bascule.
k. Ordre : D0′ → D1 (remplissage + latence) → D2 → D3 (charge 2 000 traits, types de chunk) → D4 → D5 → D6.

### Réponses par défaut aux questions (parité Procreate ; Reda tranche au ressenti)
- **Q1** : un trait doux FONCE au croisement (Light Glaze), piloté par le flow/glacis de chaque brosse ; Uniform Glaze
  = max. Le surligneur existant reste au ruban.
- **Q2** : grain et formes image FIGÉS AU DESSIN (déjà le comportement, et celui de Procreate) ; l'octave procédurale
  « papier infini » = option tardive pour les grains procéduraux.
- **Q3** : les NOUVEAUX traits des 8 brosses grainées passent au grain en alpha (parité Procreate) — comparaison côte à
  côte au ressenti en D5 ; les traits posés ne bougent pas.
- **Q4** : SVG = image intégrée + avertissement ; PDF = image d'abord, masque doux exact ensuite.
- **Q5** : doigt = voie E en spike limité dans le temps (mesurer aussi la fragmentation du flux : 50 coups de doigt
  entre 2 000 traits), C en repli au-delà de 4 ms.
- **Q6** : effilage d'opacité EN DIRECT, comme l'effilage de taille ; rien n'éclaircit hors de la fenêtre de queue.
- **Q7** : les brosses `.brush` de Reda (demandé) + une dizaine de brosses gratuites.
- **Q8** : MacBook Air **M2**, 8 Go, GPU 8 cœurs (mesuré) — ne pas relâcher le plancher de 8 ms pour autant.

Ce qui renverserait le verdict : spike > 12 ms p95 après décimation ; identité vif → posé intenable sous la garde ;
deux « looks » de bord visibles côte à côte (AA analytique de D contre MSAA du ruban).

### 6 bis. ARBITRAGE AMENDÉ — la voie H (lecteurs de fond : doigt, tirage/flou humides, Blending, modes non natifs)

- **H retenue** comme architecture (estompe ordonnée + cache régénérable, C en repli), avec trois corrections :
  1. **PAS de fenêtre d'`order` dans les shaders** (ni ruban, ni couverture) : elle toucherait le chemin de 100 % des
     traits et casserait la garde §3.6. L'ordre existe déjà dans les DONNÉES et la PROFONDEUR :
     - *au bake* : un `ChunkField` temporaire par intervalle entre lecteurs, nourri depuis le DOCUMENT (ids qui touchent
       la bbox des lecteurs, triés par `order`, VRAI tessellateur au `detail` de la tuile), rendu dans le RT de tuile
       (MSAA + depth), lecteur appliqué entre deux intervalles ; scissor sur la bbox, budget CPU 3 ms/frame ; une gomme
       à bande entre deux lecteurs se rend en dst-out + profondeur au bake ;
     - *à l'affichage* : la tuile humide = quad à DEUX passes (dst-out par le masque, puis addition tuile × masque) dans
       la bande du flux à `zIndex = STREAM_Z + k_max − 0,25`, depthTest + depthMask à `depthFor(k_max)` : l'opaque plus
       récent est protégé par sa profondeur, une gomme plus récente rejette la tuile comme l'encre ;
     - *une règle* : un lecteur force une COUPURE de chunk dans le flux (sinon halo à la frange, leçon n°68).
  2. **H1 inclut la cuisson ordonnée UNIQUE au relâché ET au chargement** (sinon l'estompe ne survit pas au
     rechargement) ; H2 ajoute la recuisson par palier de zoom et l'invalidation en cascade.
  3. **Ordre : D0′ → D1 → D2 → D3 → H1 → H2 → D4 → D5 → D6** (la tuile humide se conçoit sur le vrai type de chunk ;
     la passe vive de H1 peut être prototypée en parallèle dans `layers.ts`).
- Vif (H1), vérifié au code : calque actif déjà rendu seul dans `msaaRT` → deux passes (calque sans le vif → copie de
  région + mips → vif lisant la copie), « remplacer avec le poids W » = deux tirages (dst-out puis addition) ; commencer
  par le NOYAU TANGENT, le chemin exact seulement si Reda voit la différence ; compteur `readerEver` ; l'EXPORT doit
  fournir un depth (leçon n°137).
- Risques propres à H, par gravité : (1) la « mise au point » dans le champ de travail à chaque palier ET au pan (LRU)
  — le vrai gate, cf. A36 ; (2) les 22 modes non natifs par trait = lecteurs PERMANENTS : en R7, mesurer une passe
  `BlendPass` par SUITE de traits de même mode plutôt que des tuiles ; (3) le champ lointain perd l'estompe si les
  tuiles lointaines ne sont pas nourries (à décider en H2) ; (4) persistance (cf. correction 2) ; (5) identité vif →
  tuile ≤ 2/255 de moyenne à la première recuisson ; (6) convergence prouvée du bake budgété (leçons 33, 28) ;
  (7) retouche SOUS une estompe = recuisson visible, à dire.
- Q5 amendée : H non destructive par défaut, commande « figer » = repli C ; H1 → H2 donne l'A/B naturel pour Reda.
- Ce qui renverserait : passe vive > 4 ms sur l'Air M2 ; mise au point refusée par Reda ; bake > 5 s sur le modèle de
  l'atelier (alors fenêtre uniforme sur les chunks d'affichage, gatée comme plomberie).

### 6 ter. DÉCISION APRÈS LE SPIKE D0′ (30/09, 03:10) — D devient un CUISEUR

**Le spike D0′** (worktree du 30/09, branche `spike-d0-couverture` : `src/couverture/modele.ts`, `oracle.ts`, `shader.ts`,
`bancs/spike-couverture/`, `bancs/banc-spike-couverture.mjs`) :
- *Exactitude VERTE* : 0,004/255 au pire hors bande ; les contre-preuves rougissent (shader faussé de 3 % → 6,36/255,
  filtres par défaut → texel nul, sans décimation → K p95 54).
- *Temps ROUGE* : **38,3 ms au p95** à ×1 (2 000 traits doux, profondeur moyenne 5,95, 2 880 × 1 800, Air M2), soit
  395 M évaluations à 0,09 ns. Le poste dominant est la LECTURE DE TEXTURE (~44 ms en p50) : c'est une propriété du
  GPU sous ANGLE-Metal, pas un défaut du shader.
- *Plongée au point dense* : ×100 → 386-480 ms. K p95 : 10 à ×1 (OK), 60 à ×100 (KO).
- *Deux instruments mentent* : `gl.finish()` ne bloque pas, et `EXT_disjoint_timer_query_webgl2` rend ×26-54. La
  mesure se fait par relecture d'un pixel.
- *Un défaut de la règle des passages (§ 3.2)* : encoche sombre à bord net au creux des virages serrés (ΔM ≤ 0,185).

**Contre-avis de l'agent d'arbitrage, retenu.** Le shader de D est exact, mais il coûte 36 ms par écran à profondeur 6.
C'est un coût de CUISSON, pas de frame : le critère « p95 < 8 ms » gardait le contrat du ruban (tout recomposé à
chaque frame), que seul un fragment trivial supporte.

**Décision :**
- Le trait VIF se rend par D à chaque frame : UBO (16 Ko = 512 éléments, lectures ×3 plus rapides), basse résolution
  quand il est très doux (il est seul, donc sans problème d'ordre), plafond de 30 M évaluations par frame.
- Les traits doux POSÉS se cuisent par D dans des **TUILES DE CALQUE** :
  - la tuile contient le COMPOSITE du calque jusqu'à `k_max` (le dernier trait doux qui la touche), rubans compris,
    sous le masque BINAIRE des cellules des traits doux ;
  - cuisson ordonnée depuis le document (`sortIdsByOrder`, vrai tessellateur au `detail` de la tuile, `ChunkField`
    temporaire, RT MSAA×4 partagé), sans profondeur dans la tuile (ordre par tri, gommes en dst-out) ;
  - append INCRÉMENTAL au relâché, recuisson au palier ×2 et à l'invalidation ;
  - résolution de cuisson ADAPTATIVE, réglée sur la rampe de bord la plus étroite ;
  - LRU adaptatif en pool commun avec le champ lointain ;
  - affichage : un quad sans blend, `discard` hors masque, `depthTest` + `depthMask` à `depthFor(k_max)`,
    `zIndex = STREAM_Z + k_max − 0,25`. Le masque binaire ne fait pas de halo, donc **la coupure de chunk du 6 bis est
    supprimée**.
- Le mesh D individuel (D1) reste le SAS entre le relâché et l'absorption dans les tuiles, borné en évaluations et
  sans fondu (leçons n°13, 47). Un trait doux sélectionné sort de ses tuiles et vit en mesh teinté (`moveStrokes`).
- **R écarté** : même tuilage, mais un modèle plus pauvre (union des capsules seulement, pas de Light Glaze, pas de
  tampons, crans A37) et deux « looks ».
- **L absorbé** : la résolution libre d'une tuile EST la cadence réduite, sans casser l'ordre du flux.
- Le plancher de 8 ms s'applique au chemin PAR FRAME : chunks ruban, sprites de tuiles, vif, sas. La cuisson a ses
  propres critères : débit par tuile, convergence prouvée (leçon n°33), identité à palier exact.

**Prix nommé** : sous le masque, les RUBANS sont raster entre deux paliers. Ils sont sous-échantillonnés, jamais
agrandis, ce qui peut laisser une couture très légère aux bords de cellules. Pendant la mise au point après un palier
(100-250 ms), l'intérieur du masque est flou et l'extérieur net. Cette couture se mesure colonne par colonne à trois
zooms, et c'est un GATE RESSENTI de Reda. Réserve si Reda la voit : recuisson au zoom exact au repos, limitée aux tuiles
qui contiennent un ruban sous masque.

**Nouvel ordre : D1 → D2 → D3′ (tuiles de calque) → H1 → H2 → D4 → D5 → D6.** La tuile humide de H EST la tuile de
calque de D3′, avec les lecteurs comme coupures d'intervalle à la cuisson.

**Amendements à D1** :
- l'encoche des virages se corrige EN D1 avec l'oracle : aucune décision discrète sur Δu, un poids continu de « même
  passage » ; invariant de banc |∇M| ≤ le gradient du profil ; contre-preuve = le zigzag ×8 ;
- le vif passe par UBO (à mesurer) et en basse résolution quand il est très doux ;
- un critère « oracle ≤ 2/255 DANS Pixi » ;
- le vif plein écran ≤ 6 ms GPU.

**Critères de D3′** (banc rouge par construction sur D1), sur la scène du spike :
- p95 par frame < 8 ms au repos ET au pan ;
- écran net après un palier en < 250 ms à ×1, et < 1 s au point dense à ×100 ;
- bascule mesh → tuile ≤ 1/255 de moyenne, sans trou ni flash ;
- annuler → blanc → rétablir identique au pixel (leçon n°41) ;
- 24 paires d'`order` consécutifs mêlant doux, marqueur translucide et opaque, toutes justes (leçon n°42) ;
- couture ruban sous masque mesurée à ×1, ×1,4 et ×6.

**Critère d'arrêt de T** : Reda refuse la mise au point ou la couture. On passe alors à la recuisson au zoom exact au
repos ; si elle ne suffit pas, on baisse la QUALITÉ (K, paliers), jamais le modèle.
