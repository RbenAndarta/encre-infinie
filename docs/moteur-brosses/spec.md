# Moteur de brosses — spécification d'architecture

> **Statut : SPEC, aucune ligne de `src/` ni d'`index.html` touchée.** Écrite le 30/09/2026 sur `vague10-theme`
> (HEAD `20a7ad9` ; `tessellate.ts`, `main.ts` et `brushstudio.ts` étaient modifiés par d'autres agents pendant la
> lecture : les numéros de ligne cités sont ceux de l'arbre du 30/09, à revérifier avant de coder).
> Demande de Reda (30/09) : « la puissance de Procreate avec du VECTORIEL en ZOOM INFINI » — bibliothèque vivante,
> bord doux et opacité à la pression selon la brosse, TOUS les réglages du Brush Studio présentés comme dans
> Procreate, un trait net et juste au-delà de ×10⁹.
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
4. Les tampons (B) deviennent un TYPE D'ÉLÉMENT des mêmes cellules (espacement, scatter, count, jitters, formes image) ;
   le doigt et la peinture humide restent à trancher entre un passage d'estompe vectoriel (E) et des patchs raster (C).
5. Zoom infini : exact pour tout ce qui est analytique ou procédural ; une forme ou un grain en IMAGE floute au-delà
   de sa résolution — arbitrage de goût (§5).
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
| Tip Animation, Classic Taper | HORS | UI d'aperçu / compatibilité propre à Procreate |

### 1.3 Shape (§5.4)

| Réglage | Verdict | Rendu |
|---|---|---|
| Shape Source (bibliothèque) | ADAPTÉ | formes PROCÉDURALES (rond, ellipse, carré arrondi, étoile…) évaluées en SDF : nettes à tout zoom |
| Shape Source (image importée), Shape Editor | ADAPTÉ | continu : profil transversal P(v, θ) intégré depuis l'image (LUT 2D) ; tampons : atlas d'images mipmappé — **floute en plongée au-delà de sa résolution** (§5 Q2) |
| Input Style Azimuth | TEL QUEL | orientation de la pointe = azimut du stylet (Pointer Events `azimuthAngle`/`tiltX/Y`), baké par point |
| Input Style Azimuth + barrel roll | ADAPTÉ | `twist` quand le matériel l'expose (Wacom Art Pen) ; sinon inerte, dit dans le Studio |
| Rotation (relative au trait, −100 à +100 %) | TEL QUEL | angle pointe/tangente → ellipse orientée : largeur = fonction d'appui de l'ellipse dans la normale (plume biseautée, P1 de l'audit) |
| Scatter, Count, Count Jitter, Randomized | TEL QUEL | éléments tampons (angle, nombre, graine) |
| Flip X / Flip Y | TEL QUEL | transformation de la forme source |
| Roundness Graph, Pressure/Tilt Roundness | TEL QUEL | aplatissement de l'ellipse, baké par point si piloté |
| Roundness Jitter | ADAPTÉ | tampons : tel quel ; continu : bruit lisse le long de u |
| Shape Filtering | HORS | sans objet : antialiasing analytique (1 px écran) + MSAA existant ; images en trilinéaire |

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
| Grain Filtering | HORS | mipmaps trilinéaires, sans réglage |
| 3D Grain Behavior | HORS | peinture 3D |

### 1.5 Rendering (§5.6) et Wet Mix (§5.7)

| Réglage | Verdict | Rendu |
|---|---|---|
| Light / Uniformed / Intense / Heavy Glaze | ADAPTÉ | règle d'accumulation DANS le trait : max à l'intérieur d'un passage, accumulation réglable entre passages, plafond d'opacité (§3.2) ; 3 variantes nommées, calibrées à l'œil contre Procreate |
| Uniform / Intense Blending | HORS (voie E/C) | mélangent la couleur de la toile : lecture du fond |
| Flow | TEL QUEL | amplitude du profil + taux d'accumulation entre passages |
| Wet Edges | TEL QUEL | profil transversal à liseré plus dense (LUT) |
| Burnt Edges (+ mode) | HORS | assombrissement des chevauchements avec la toile : lecture du fond |
| Blend Mode du trait | ADAPTÉ | modes à fonction de mélange FIXE : Normal, Produit (Multiply), Écran (Screen), Addition (Linear Dodge) ; Éclaircir/Obscurcir approchés ; les autres (Overlay…) demandent le fond → par calque seulement |
| Luminance Blending | HORS | lecture du fond |
| Alpha Threshold | TEL QUEL | seuil sur M avec antialiasing d'1 px (bords nets d'une brosse texturée) |
| Classic Normal Combine | HORS | compatibilité Procreate 5.3 |
| Dilution, Charge, Attack | ADAPTÉ | dynamiques d'opacité : Dilution = plafond, Charge = décroissance en u (comme Fall Off), Attack = amplitude |
| Pull, Grade, Blur, Blur Jitter, Wetness Jitter | HORS (voie E/C) | déplacer ou flouter le pigment déjà posé |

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
| Stamp Preview, Smudge Pull | TEL QUEL / voie E | aperçu ; force du doigt |
| Materials (Metallic, Roughness) | HORS | peinture 3D (décision de Reda : « tout sauf l'Animation et la 3D ») |

### 1.7 Outils, Dual Brush, bibliothèque, import (§2, §3, §6, §7)

| Exigence | Verdict | Rendu / mécanisme |
|---|---|---|
| Gomme avec n'importe quelle brosse | TEL QUEL | empreinte de la brosse choisie ; dure = bande de profondeur (existant) ; douce = ligne suivante |
| Gomme à opacité réduite / douce | TEL QUEL | trait analytique en mélange « destination-out » dans le flux ordonné : le depth protège l'encre PLUS RÉCENTE, l'ordre de dessin n'atteint que la plus ancienne (§3.5) |
| Doigt / estompe (M4) | ADAPTÉ (E ou C) | §2.6, question Q5 |
| Dual Brush, Combine Mode, Uncombine | ADAPTÉ | deux jeux d'éléments évalués dans le même fragment, combinés par un mode (multiplier, écran…) — tranche tardive |
| Bibliothèque → familles → brosses, créer, dupliquer, renommer, supprimer, réordonner, récents (8), épingler, recherche | TEL QUEL | registre de `BrosseDef` en IndexedDB (§3.3) ; fin de l'union fermée `BrushKind` (`types.ts:17-33`) |
| Brush Size Memory (4 repères) | existant | déjà au-delà (tout le modèle) |
| Reset Brush, point de retour, About (auteur, date, signature) | TEL QUEL | métadonnées de `BrosseDef` |
| Import `.brush` / `.brushset` / `.brushlibrary` | ADAPTÉ | §3.4 ; images Procreate intégrées (`bundledShapePath`) non disponibles → forme procédurale la plus proche + avertissement |
| Import `.abr` | HORS (V2) | format Photoshop, tranche séparée |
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
donc inenvisageable comme mode général ; annulation par instantanés de tuiles ; deux natures d'encre dans un document.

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

### 2.6 Voie E — l'estompe comme passe ordonnée (pour le doigt seulement)

Un trait de doigt est un chemin vectoriel ; au rendu du calque, quand l'ordre de dessin atteint son `order`, le
contenu déjà rendu du calque est relu sur l'empreinte du doigt et remplacé par un flou DIRECTIONNEL le long du geste
(la couleur « tirée » en amont), masqué par la couverture D du doigt. Tout est réévalué à la résolution de l'écran
depuis des sources vectorielles : une estompe reste nette en plongée. Murs : une passe (copie + flou) par trait de
doigt visible et par frame, ce qui interdit les centaines de coups de doigt sans cache de calque au repos ; relire la
cible MSAA impose une résolution intermédiaire ; et c'est inédit — aucune application de référence ne l'a validé.

### 2.7 Matrice de synthèse

| Critère | A ruban enrichi | B tampons | C raster | **D cellules** | E estompe |
|---|---|---|---|---|---|
| Bord doux | oui (perles aux jointures) | oui | oui | **exact** | — |
| Opacité variable sans stries | non hors isolation | non au plafond d'opacité | oui | **exact** | — |
| Flow / glacis | approché | natif | natif | **modélisé** (§3.2) | — |
| Grain en alpha / « Moving » | oui / oui | oui / oui | oui / oui | **oui / oui** | — |
| Formes image, scatter, count | non | **natif** | natif | par élément tampon | — |
| Doigt, Wet Mix | non | non | **oui** | non | doigt : oui |
| Net à tout zoom | oui | SDF oui, image non | **non** | oui (image : non) | oui |
| Mémoire, 100 000 traits, Air 8 Go | ≈ ruban + 20 % | cuisson lourde | **impossible en général** | **≈ ruban ÷ 6** | — |
| GPU par frame | faible | très fort (sur-dessin) | faible | moyen-fort | fort par coup de doigt |
| Chunks / tuiles | oui / oui | cuisson + recuisson | patchs à part | nouveau type / approché puis exact | passe de calque |
| Gomme bandes / douce | oui / non | à refaire / oui | oui / oui | **oui / oui** | — |
| Sélection, découpe | oui | à refaire | raster | **inchangées** (modèle du document) | — |
| Export PDF / SVG | maillage / non | lourd | image | PDF exact lourd, SVG approché | image |
| Ruban vif < 10 ms | oui | oui | oui | **oui, même shader** | — |

---

## 3. Recommandation

**D pour tout le rendu des brosses nouvelles, les tampons de B comme type d'élément de D, le ruban actuel gelé pour
tout l'existant, et un banc d'essai E contre C pour le doigt.** Une seule sémantique de couverture, un seul shader pour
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
  humide: { dilution: number; charge: number; attaque: number }   // le reste réservé (voie E/C)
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
| **Export PNG** | même pipeline | la cible mesurée est celle de l'export (leçon n°137) |
| **Export PDF** | v1 : traits doux en image à la résolution demandée, AVERTIS ; v2 : masque doux (groupe de transparence en luminosité, triangles ombrés en niveaux de gris, mode Lighten = max) | « mur n°5 » du devis vectoriel |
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

### Phase I — le trait doux (la valeur n°1 pour un peintre)

| # | Tranche | Banc rouge → vert | Critère de ressenti |
|---|---|---|---|
| D0 | **Banc d'abord** : oracle CPU de M(x) (f64, même formule), rendu de référence d'un zigzag doux qui se recroise (le motif de la capture `13`), et banc de charge vide | l'oracle existe, le moteur n'a pas de trait doux : rouge par construction | — |
| D1 | **Aérographe** (17e brosse, `moteur: 'couverture'`, dureté réglable) : module de cellules + shader, trait vif ET posé en MESH INDIVIDUEL (chemin de la loupe/du glisser), plafond de traits doux montés nommé | écart à l'oracle ≤ 2/255 hors bande d'antialiasing ; identité vif → posé 0 px ; `banc-ruban-vif` : 1re image, latence ≤ Stylo ; corpus existant identique au pixel ; charge : 2 000 traits doux à l'écran, p95 < 16,7 ms sur l'Air | un ciel et une brume à l'aérographe, un gribouillis qui se croise sans strie ni perle |
| D2 | **Pression → opacité**, effilage d'opacité, fall-off, vitesse → opacité : canal `opa` baké, découpe et transform qui le tranchent | trait coupé au lasso puis recollé : 0 px de différence (leçon n°56) ; aller-retour `.encre` et IndexedDB au pixel | un glacis qui se charge sous l'appui, une fin de trait qui s'évanouit |
| D3 | **Chunks** : type de chunk analytique dans le flux ordonné, recuisson, culling par bbox d'encre, tramage de naissance, teinte de sélection | `?seed=` mixte 100 000 traits dont 20 000 doux : p95 pan/zoom < 16,7 ms ; protocole annuler → blanc → rétablir identique au pixel à chaque étape (leçon n°41) ; ordre sur 24 paires d'`order` consécutifs (leçon n°42) | une page dense peinte à vitesse de main sans accroc |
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

R1 forme orientée et plume biseautée (ellipse, azimut, profils P(v, θ) de formes image) · R2 tampons (espacement,
scatter, count, jitters, couleur par tampon) · R3 Rendering (glacis nommés, bords humides, seuil alpha, modes de
fusion natifs par trait) · R4 couleur par échantillon (Color Pressure/Tilt) · R5 export PDF à masque doux, SVG
approché · R6 **doigt : banc d'essai E contre C**, critère d'arrêt écrit (E abandonné si > 4 ms pour 50 coups de doigt
à l'écran) · R7 Dual Brush · R8 Wet Mix partiel (charge, dilution, attaque ; le reste suit R6). Chaque ligne aura sa
fiche (banc, ressenti) quand la phase I aura mesuré le coût réel.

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
6. **Périmètre** : la phase IV est un chantier ; elle ne démarre qu'après le ressenti de la phase I.

### Questions à trancher (goût et compromis)

- **Q1 — Un trait doux qui se recroise** : fonce-t-il au croisement (glacis de Procreate avec flow < 100 %) ou reste-t-il
  uniforme (« Wash ») ? Défaut proposé : comme Procreate, réglé par le flow de chaque brosse.
- **Q2 — L'échelle du grain et des formes image en plongée** : figée au dessin (grandit et floute au zoom, fidèle au
  vectoriel), à l'échelle de l'écran (Procreate : même finesse partout mais le grain « glisse » sur le dessin), ou un
  grain PROCÉDURAL qui ajoute des octaves en plongée (papier infini, inédit) ?
- **Q3 — Les 8 brosses grainées d'usine** (Crayon sec, Fusain…) : leurs NOUVEAUX traits passent-ils au grain en alpha
  (juste, légèrement différent) ou restent-ils à l'identique ? Les traits déjà posés ne changent dans aucun cas.
- **Q4 — Export SVG des traits doux** : flou approché (vectoriel, pas exact) ou image intégrée (exacte, pas vectorielle) ?
  PDF : image d'abord, masque doux exact ensuite — d'accord ?
- **Q5 — Le doigt** : estompe vectorielle (E : nette en plongée, coûteuse, inédite) ou patchs raster (C : classique,
  floue en plongée) ? Proposé : banc d'essai E avec critère d'arrêt, C en repli.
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
