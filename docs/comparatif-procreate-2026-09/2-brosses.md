# Parité Procreate ↔ Encre Infinie — Brosses, Brush Studio, gomme, doigt

Audité le 2026-09-30 sur `vague10-theme` (HEAD `8fe0580`), par lecture de code (lecture seule, aucune
exécution). ⚠️ D'autres agents modifiaient `src/tessellate.ts` (2ᵉ jet A28), `src/main.ts` et `src/brushstudio.ts` pendant
l'audit : **toutes les lignes citées sont celles de HEAD** (`git show HEAD:src/…`), vérifiées une à une. Source Procreate : `docs/procreate-handbook/brushes.md` (lu en entier). Le
comparatif de juillet (`docs/comparatif-procreate.md` §1.3-1.4) est largement périmé : Brush Studio, courbe de
pression, stabilisation, effilage, dynamiques, inclinaison, grain, 12 brosses de plus, vignettes, mémoires et
persistance ont été livrés depuis. Manques de l'atelier : `docs/atelier/manques.md` (M1, M3, M4, M6).

Statuts : ✅ fait · 🔶 partiel · ⬜ absent mais faisable dans le moteur actuel · ✖ hors du modèle « ruban » (demande
une des voies de la section Architecture) ou hors périmètre. Priorité artiste : **P0** = un artiste Procreate le
cherche dans la première heure · **P1** = dans la première semaine · **P2** = usage spécialisé. Effort : **S** =
une tranche · **M** = 2 à 4 tranches · **L** = chantier.

## Résumé

1. **Le socle des réglages d'ENTRÉE est au niveau, parfois au-delà** : Brush Studio à 3 zones (9 sections sur 14) avec bloc d'essai vivant, courbe de pression 4 nœuds par brosse + courbe globale 6 poignées, stabilisation complète (StreamLine, Stabilization, Motion Filtering + Expression, coût en latence affiché), prédiction, effilage réglable (longueurs, pointe, lien), vitesse → taille, inclinaison → taille, dynamique de couleur par trait, 16 brosses à vignette rendue, 4 mémoires par brosse, réinitialisation, réglages persistés.
2. **Tout ce qui fait varier l'ALPHA à l'intérieur d'un trait est absent, et c'est UN seul mur** (ruban à opacité unique, auto-recouvrement rejeté par le depth) : bord doux (M1), pression/vitesse/inclinaison → opacité (M6), opacité d'effilage, flow, fall-off, gomme partielle, jitter de couleur par tampon. Le code le nomme déjà (six instances, `colordyn.ts:17-22`).
3. **Grain** : « Texturized » seulement, fixé au monde, réservé à l'encre opaque (M3) — et il peint la couleur du PAPIER avec un alpha plein (`grain.ts:461`) : sur une encre déjà posée il montre le papier, pas l'encre du dessous. Divergence avec Procreate jamais consignée jusqu'ici.
4. **Le modèle à tampons n'existe pas** : Stroke Path, Shape (forme importée, rotation, scatter, count, roundness), Rendering (flow, glaze/blending, bords humides, mode de fusion par trait), Wet Mix, Dual Brush.
5. **Doigt/estompe (M4)** : bouton grisé « à venir » (`index.html:4372`) ; impossible sans médium pixel.
6. **Bibliothèque figée** : 16 brosses d'une union TypeScript fermée (`types.ts:17-33`), ni sets, ni créer/dupliquer/renommer/supprimer, ni récents/épinglés/recherche ; zéro import/export (ni `.brush`/`.brushset`/`.abr`, ni format maison).
7. **Gains peu coûteux (S)** : contour de pointe au survol pour les brosses (seule la gomme en a un), lissage de la pression, saisie numérique des curseurs, « Annuler » du Studio, brosse active persistée, bornes réglables, Color Pressure H/S/B, jitter taille/opacité PAR TRAIT, plume biseautée orientée (calligraphie).
8. **A37 (fin de trait saccadée à la pression)** : quatre causes plausibles au code ; à vérifier en premier, `e.pressure || 0.5` promeut une pression NULLE à 0,5 (`main.ts:17925`, `:18611`, `:18616`), puis pression jamais lissée, fin de trait sans `last: true`, quads à coins perpendiculaires qui crénèlent quand le rayon chute vite.
9. **A38 (saccades sur les arrondis)** : départ en corde droite de `size` px (perfect-freehand saute les points), lissages EMA par ÉCHANTILLON et non par temps, largeur qui ondule — hypothèses, banc de courbure à écrire.
10. **Architecture** : trois voies pour des brosses « à la Procreate » compatibles zoom infini (ruban enrichi d'attributs, tampons instanciés procéduraux, patchs raster locaux), exposées en fin de fichier sans trancher.

---

## 1. Peindre, estomper, gommer (§2)

| Procreate (§) | Encre aujourd'hui | Ce qui manque | Priorité | Effort |
|---|---|---|---|---|
| Paint : n'importe quelle brosse, taille/opacité dans la sidebar (§2) | ✅ 16 brosses `tools.ts:182-199`, sidebar et popover sur le même modèle | — | — | — |
| Paint, Smudge et Erase partagent la bibliothèque (§2) | 🔶 la gomme a UNE brosse à elle (`defaultsEraser` `tools.ts:329-344`, `brushParams('eraser')` `tools.ts:1266-1293`) | gommer « au fusain » : choisir la forme de gomme dans la bibliothèque | P1 | S (géométrie) |
| Smudge — traînée à forte opacité, fondu doux à faible (§2) — **M4** | ✖ `index.html:4372` `disabled` « Doigt (mélange) — à venir » | lire et déplacer les pixels sous la pointe | P0 | L (voie C) |
| Erase à opacité réduite = gommage partiel (§2) | ✖ refus écrit `brushstudio.ts:1627` (l'effacement est un test de profondeur binaire) ; opacité active pour les seules brosses `tools.ts:2364` | gomme douce | P0 | L (voie A ou C) |
| Brush Size Memory : 4 repères taille/opacité par brosse (§2) | ✅ et au-delà : l'emplacement retient TOUT le modèle de la brosse `tools.ts:380-396`, `:1927-1944` | le geste « glisser près du repère » sur le curseur (ici quatre boutons) | P2 | S |
| Pression/inclinaison → noirceur, épaisseur, opacité, dispersion, couleur (§2) | 🔶 épaisseur ✅, couleur par trait ✅ ; opacité et dispersion ✖ | voir §5.10 | — | — |

## 2. Bibliothèque (§3)

| Procreate (§) | Encre aujourd'hui | Ce qui manque | Priorité | Effort |
|---|---|---|---|---|
| Bibliothèques → sets → brosses, vue à 3 panneaux (§3) | ⬜ table plate `BRUSHES` `tools.ts:182-199`, grille 4 × 4 `tools.ts:1738-1785` | sets nommés, bibliothèques | P1 | M |
| Créer une brosse / un set (§3) | ⬜ `BrushKind` est une union FERMÉE (`types.ts:17-33`) qui indexe neuf sites (`Record<…, true>` : cinq modules de réglage + quatre dans `tools.ts`, `pressure.ts:76-82`) | identifiant ouvert + registre ; « Créer » ouvre le Studio sur une copie | P0 | M |
| Dupliquer / renommer / supprimer / icône de set / glisser-déposer (§3) | ⬜ la seule « duplication » est la mémoire à 4 emplacements, et le code le dit `tools.ts:388-393` | les cinq opérations | P0 (dupliquer) · P1 | M |
| Récents (8) + Épingler (§3) | ⬜ | set Récents automatique, épingle | P1 | S |
| Recherche de brosses (§3) | ⬜ | champ de recherche par nom | P2 | S |
| Réglages retenus par brosse (§3 Pro tips) | ✅ persistés en localStorage `tools.ts:350-377` (B3) | la brosse ACTIVE retombe sur le Stylo au rechargement, choix écrit `tools.ts:362-365` | P1 | S |
| Vignette de brosse (§3, §5.13) | ✅ mini-trait rendu par la brosse avec SA courbe `tools.ts:433-546` | le grain n'y est pas visible (canvas 2D, `tools.ts:479-490`) | P2 | M |
| Reset Brush (§3) | ✅ retour usine `tools.ts:1946-1956`, `:2851` | — | — | — |
| Fichiers dans Files / iCloud (§3) | ✖ application web locale | couvert par un import/export (§7) | — | — |

## 3. Brush Studio — la coquille (§4)

| Procreate (§) | Encre aujourd'hui | Ce qui manque | Priorité | Effort |
|---|---|---|---|---|
| 3 zones : attributs / réglages / Drawing Pad (§4) | ✅ `index.html:5814-5829`, garni par `brushstudio.ts` | — | — | — |
| 14 attributs (§4) | 🔶 9 sections : Propriétés, Apple Pencil, Stabilisation, Effilage, Grain, Dynamique, Dynamique de couleur, Forme, Gomme (`brushstudio.ts:1128-1635`) | Stroke Path, Rendering, Wet Mix, Materials, Preview, About | — | — |
| Entrée par un 2ᵉ tap sur la brosse active (§4) | ✅ `tools.ts:1776-1781`, et le bouton Modify de la sidebar | — | — | — |
| Done / Cancel (§4) | 🔶 édition EN DIRECT sans second état (`brushstudio.ts:13-19`) : fermer = garder, pas d'annulation de la séance | « Annuler » = restaurer l'instantané pris à l'ouverture (le rappel d'emplacement sait déjà tout réécrire, `tools.ts:2674-2700`) | P1 | S |
| Saisie numérique sur chaque curseur + panneau avancé (§4) | ⬜ `input type=range` seuls `brushstudio.ts:416` | valeur éditable au tap | P1 | S |
| Attacher pression / inclinaison / barrel roll à n'importe quel curseur (§4) | ⬜ chaque cible est câblée à part (pression → taille, inclinaison → taille) | la matrice source × cible | P2 | M (cibles d'opacité : mur alpha) |
| Drawing Pad : tracer, effacer (§4) | ✅ essais rejoués à chaque réglage, travail borné `brushstudio.ts:194-225`, bouton Effacer `index.html:5825` | effacement au scrub 3 doigts | P2 | S |
| Drawing Pad : reset, taille et 8 couleurs de prévisu (§4) | 🔶 reset dans le popover et non dans le pad ; couleur = couleur courante (gris pour la gomme) | taille et couleur de prévisu | P2 | S |
| Le pad montre le rendu réel (§4) | 🔶 canvas 2D : ni grain, ni composition du moteur | rendre le pad par le pipeline WebGL | P2 | M |

## 4. Réglages du Brush Studio (§5)

### Stroke Path (§5.1) et Stabilization (§5.2)

| Procreate (§) | Encre aujourd'hui | Ce qui manque | Priorité | Effort |
|---|---|---|---|---|
| Spacing (§5.1) | ✖ le ruban est continu : équivalent « Spacing 0 » permanent | pointillés, tampons espacés | P2 | L (voie B) |
| Spacing Jitter, Jitter Lateral, Jitter Linear (§5.1) | ⬜ aucun `jitter`/`spacing` de trait dans `src/` (grep) | Lateral imitable en bruitant la ligne centrale (graine persistée) ; le reste ✖ | P2 | M |
| Fall Off (§5.1) | ✖ opacité unique par trait | fondu le long du trait | P1 | L (mur alpha) |
| StreamLine Amount (§5.2) | ✅ `streamline` consommé par perfect-freehand `tessellate.ts:1353`, curseur « Lissage » `brushstudio.ts:1282` | — | — | — |
| StreamLine Pressure (§5.2) | ⬜ aucune moyenne de pression : le rayon de chaque point sort de la pression brute `tessellate.ts:1594-1602` | lisser la pression (réglable par brosse) — cf. A37 | P0 | S |
| Stabilization Amount (§5.2) | ✅ moyenne glissante proportionnelle à la vitesse `stabilize.ts`, `brushstudio.ts:1285` | — | — | — |
| Motion Filtering Amount + Expression (§5.2) | ✅ `brushstudio.ts:1283-1284` (bornes `stabilize.ts:104`) | — | — | — |
| (au-delà) coût en latence chiffré, prédiction d'entrée | ✅ `brushstudio.ts:1294-1363`, `predict.ts:123` | — | — | — |

### Taper (§5.3) et Shape (§5.4)

| Procreate (§) | Encre aujourd'hui | Ce qui manque | Priorité | Effort |
|---|---|---|---|---|
| Pressure Taper Size + Link Tip Sizes (§5.3) | ✅ longueurs en multiples de la taille `tools.ts:306-311`, `brushstudio.ts:1370-1377` | — | — | — |
| Tip (§5.3) | ✅ épaisseur résiduelle `tessellate.ts:1384`, `:1609-1618` | — | — | — |
| Pressure Taper Opacity (§5.3) | ✖ refus écrit `brushstudio.ts:1382` | fondu d'alpha aux bouts | P1 | L (mur alpha) |
| Pressure Taper Pressure (§5.3) | 🔶 le fuseau est géométrique (par longueur) et la pression s'y MULTIPLIE `tessellate.ts:1599-1618` | option « le fuseau suit la pression réelle du lever » | P2 | S |
| Touch Taper distinct (§5.3) | ⬜ un seul jeu d'effilage quel que soit le pointeur `tools.ts:1301-1312` | réglages propres au doigt/souris | P2 | S |
| Tip Animation, Classic Taper (§5.3) | ✖ sans objet | — | — | — |
| Shape Source + Shape Editor (§5.4) | ⬜ deux embouts : rond / rectangulaire `tools.ts:301-303`, `brushstudio.ts:1591-1609` | forme importée (image) | P1 | L (voie B) |
| Input Style « Azimuth » (§5.4) | ⬜ l'angle est lu, pas sa direction ; refus écrit `brushstudio.ts:1215` | **plume biseautée** : largeur = f(direction du trait − angle de plume), faisable dans `buildProfile` sans tampons — la « Plume calligraphique » n'a aujourd'hui qu'un effilage | P1 | M |
| Rotation, Scatter, Count, Count Jitter, Randomized, Flip X/Y (§5.4) | ✖ aucun tampon | — | P2 | L (voie B) |
| Roundness Graph, Pressure/Tilt Roundness, Roundness Jitter (§5.4) | ✖ | — | P2 | L (voie B) |
| Shape Filtering (§5.4) | ✖ sans objet (antialiasing du rendu) | — | — | — |

### Grain (§5.5)

| Procreate (§) | Encre aujourd'hui | Ce qui manque | Priorité | Effort |
|---|---|---|---|---|
| Grain Behavior « Texturized » (§5.5) | ✅ fixé au MONDE (il grandit au zoom ; celui de Procreate reste à l'échelle de l'écran — question de gate écrite `grain.ts:25-35`) ; 8 brosses sur 16 en portent d'usine `tools.ts:187-198` | — | — | — |
| Grain à toute opacité — **M3** | ⬜ réservé à l'encre opaque `tools.ts:1328`, `:2395` ; dit dans le Studio seulement `brushstudio.ts:1433`, rien au moment de peindre | grain en ALPHA (qui révèle le dessous) | P0 | M-L (mur alpha, `grain.ts:429-433`) |
| Mélange du grain / Blend Mode (§5.5) | 🔶 `mix(papier, encre, f)` à alpha plein `grain.ts:461` : sur une encre posée, le grain montre la couleur du PAPIER | modes de mélange du grain ; grain en alpha | P1 | M-L |
| Moving, Movement, Rotation, Zoom « Follow Size » (§5.5) | ✖ le ruban n'a aucune coordonnée de texture `grain.ts:9-18` | grain traîné dans l'espace du trait | P1 | L (voie A) |
| Scale (§5.5) | 🔶 UNE taille pour tout le document, 8-512 px monde `grain.ts:97-100`, `brushstudio.ts:1421` | taille par brosse ; option « à l'échelle de l'écran » | P2 | S |
| Depth (§5.5) | ✅ « Intensité » 0-100 % `tools.ts:312-316`, `brushstudio.ts:1418` | — | — | — |
| Depth Minimum/Jitter, Offset Jitter, Brightness/Contrast (§5.5) | ⬜ | réglages du motif | P2 | S-M |
| Grain Source, Source Library, Grain Editor + Auto Repeat (§5.5) | ⬜ une texture procédurale unique (bruit 4 octaves, raccord par construction) `grain.ts:37-47` | bibliothèque (papier, toile, fusain…), import d'image rendue raccordable | P1 | M |
| 3D Grain Behavior (§5.5) | ✖ hors périmètre | — | — | — |

### Rendering (§5.6) et Wet Mix (§5.7)

| Procreate (§) | Encre aujourd'hui | Ce qui manque | Priorité | Effort |
|---|---|---|---|---|
| 6 modes Glaze / Blending (§5.6) | 🔶 un seul comportement, proche du « Light Glaze » : opacité uniforme par trait, pas d'accumulation sur soi, accumulation entre traits (leçons 40-42) | Heavy Glaze, Blending | P2 | L |
| Flow ≠ Opacity (§5.6) | ✖ | dépôt partiel qui s'accumule | P1 | L (mur alpha) |
| Wet Edges, Burnt Edges + mode (§5.6) | ✖ | — | P2 | L |
| Blend Mode du trait entier (§5.6) | ⬜ modes de fusion par CALQUE seulement `blendmodes.ts:3-9` ; 0 occurrence dans `tools.ts` | multiply, screen… par brosse | P1 | M-L (tout mode non natif relit le backdrop) |
| Luminance Blending, Alpha Threshold, Classic Normal Combine (§5.6) | ⬜ | — | P2 | M |
| Dilution, Charge, Attack, Pull, Grade, Blur, Blur Jitter, Wetness Jitter (§5.7) | ✖ aucun médium pixel | peinture humide ; seule « Charge » est imitable sur le ruban (largeur qui décroît avec la longueur) | P1 (peintres) | L (voie C) |

### Color Dynamics (§5.8) et Dynamics (§5.9)

| Procreate (§) | Encre aujourd'hui | Ce qui manque | Priorité | Effort |
|---|---|---|---|---|
| Stroke Color Jitter H/S/L/D/Secondaire (§5.8) | ✅ les cinq, quantifiés sur 32 niveaux, bande d'aperçu `colordyn.ts:134`, `brushstudio.ts:1479-1545` | — | — | — |
| Color Pressure → Secondaire (§5.8) | 🔶 sur la MOYENNE de pression du geste `brushstudio.ts:1543` | variation DANS le trait | P2 | L (couleur par sommet) |
| Color Pressure → Hue / Saturation / Brightness (§5.8) | ⬜ « une ligne chacun » d'après `colordyn.ts:10-16` | les trois canaux | P2 | S |
| Stamp Color Jitter (§5.8) | ✖ refus écrit `brushstudio.ts:1544` | couleur par sommet | P2 | L |
| Color Tilt / Color Barrel Roll (§5.8) | ⬜ / ✖ | inclinaison moyenne → couleur | P2 | S |
| Speed → Size, −100 % à +100 % (§5.9) | ✅ bipolaire, vitesse ÉCRAN lissée `dynamics.ts:92`, `brushstudio.ts:1450-1461` | — | — | — |
| Speed → Opacity (§5.9) | ✖ refus écrit `brushstudio.ts:1462` | — | P1 | L (mur alpha) |
| Speed → Spacing (§5.9) | ✖ pas de tampons | — | — | — |
| Jitter Size / Opacity (§5.9) | ⬜ | PAR TRAIT faisable aujourd'hui (tirage au posé, figé comme la couleur) ; par tampon ✖ | P2 | S |

### Apple Pencil / stylet (§5.10) et Properties (§5.11)

| Procreate (§) | Encre aujourd'hui | Ce qui manque | Priorité | Effort |
|---|---|---|---|---|
| Pressure Graph 4 nœuds + courbe globale 6 poignées (§5.10) | ✅ `pressure.ts:70`, éditeur `brushstudio.ts:1163-1191`, série globale → brosse `pressure.ts:14-18` | — | — | — |
| Pressure → Size (§5.10) | ✅ bouton par brosse `tools.ts:1303` | l'amplitude (`thinning`) est une constante de table `tools.ts:183-198`, pas un curseur | P1 | S |
| Pressure → Opacity / Flow (§5.10) — **M6** | ✖ « ruban à opacité unique » | glacis qui se charge sous l'appui | P0 | L (voie A) |
| Pressure → Bleed (§5.10) | ✖ | — | P2 | L |
| Tilt Graph + Tilt → Size (§5.10) | ✅ amplitude + seuil 0-85° `tilt.ts:127-128`, `brushstudio.ts:1193-1213`, lecture du matériel | un graphe (ici deux curseurs) | P2 | S |
| Tilt → Opacity / Gradation / Bleed (§5.10) | ✖ refus écrits `tilt.ts:13-22`, `brushstudio.ts:1215` | — | P1 | L |
| Barrel Roll (§5.10) | ✖ le `twist` du Wacom n'est pas lu (0 occurrence) | rotation de pointe | P2 | M (+ voie B) |
| Cursor Outline None / Contrast / Active (§5.10) | ⬜ seule la GOMME a un curseur `main.ts:5364` | contour de pointe à la taille réelle au survol, pour toutes les brosses | P0 | S |
| Hover, Hover Fill, Estimated Pressure (§5.10) | ⬜ aucun aperçu au survol du stylet | — | P2 | S-M |
| (au-delà) pression simulée par la vitesse à la souris | ✅ `tessellate.ts:467-512` | — | — | — |
| Maximum / Minimum Size (§5.11) | 🔶 bornes EN DUR par brosse `tools.ts:183-198` | réglables | P2 | S |
| Maximum / Minimum Opacity (§5.11) | 🔶 5-100 % pour toutes `tools.ts:218` | réglables par brosse | P2 | S |
| Stamp Preview, Orient to Screen, Preview Size, Smudge Pull (§5.11) | ✖ sans tampons ni doigt | — | P2 | — |

### Materials (§5.12), Preview (§5.13), About (§5.14)

| Procreate (§) | Encre aujourd'hui | Ce qui manque | Priorité | Effort |
|---|---|---|---|---|
| Metallic / Roughness (§5.12) | ✖ peinture 3D hors périmètre | — | — | — |
| Preview : trait à pression croissante puis décroissante (§5.13) | ✅ vignettes (0,35 → 1 → 0,35, courbe de la brosse) `tools.ts:492-546` | — | — | — |
| Preview : Pressure Minimum/Scale, Tilt Angle, taille (§5.13) | ⬜ | — | P2 | S |
| About : titre, auteur, photo, date, signature (§5.14) | ⬜ le nom est le `title` en dur `tools.ts:136` | métadonnées (utiles au partage) | P2 | S |
| Create New Reset Point (§5.14) | ⬜ la réinitialisation ne connaît que l'usine `tools.ts:2851` | point de retour personnel | P2 | S |

## 5. Dual Brush (§6), Import & Share (§7), gomme

| Procreate (§) | Encre aujourd'hui | Ce qui manque | Priorité | Effort |
|---|---|---|---|---|
| Combiner deux brosses, Combine Mode, Uncombine (§6) | ✖ | deux géométries d'un même tracé seraient faisables sur le ruban ; la combinaison forme × grain demande la voie B | P2 | L |
| Import `.brush` / `.brushset` / `.brushlibrary` (§7) | ⬜ aucun format (grep) | lecteur de l'archive Procreate (réglages + images forme/grain — structure exacte à confirmer sur un fichier réel) ; sans tampons, seuls taille, pression, effilage et lissage se traduiraient | P1 | L |
| Import `.abr` Photoshop (§7) | ⬜ | — | P2 | L |
| Export / partage d'une brosse, glisser-déposer (§7) | ⬜ | format maison (les neuf modèles de réglage sont déjà sérialisés en localStorage) | P1 | S-M |
| (au-delà) gomme pixel vectorielle, nette à tout zoom | ✅ `tools.ts:1822-1848` | — | — | — |
| (au-delà) gomme « trait entier », portée calque actif / tous, portée d'échelle (A20) | ✅ `tools.ts:1850-1908` | — | — | — |
| Forme, effilage, courbe, stabilisation de la gomme | ✅ mêmes sections que les brosses `brushstudio.ts:1626` | — | — | — |

---

## 6. Les deux retours de Reda — lecture du code (hypothèses, RIEN mesuré)

**A37 — « la pointe fait des formes saccadées en fin de tracé avec la pression ».** Quatre causes plausibles,
dans l'ordre où les vérifier :

1. **Pression nulle promue à 0,5.** Les trois entrées du trait écrivent `e.pressure || 0.5` (`main.ts:17925`,
   `:18611`, `:18616`). Si un échantillon coalescé arrive à pression 0 au décollage, il devient un point à
   MI-pression : le rayon, qui descendait, remonte d'un coup au dernier point. Non établi — à relever sur un vrai
   geste de Reda (pressions des cinq derniers échantillons, overlay `d`). Si c'est ça, le remède est S : garder 0
   au stylet (ou jeter l'échantillon), réserver le repli 0,5 aux pointeurs sans pression.
2. **Pression jamais lissée.** Chaque point prend le rayon de SA pression brute (`tessellate.ts:1594-1602`) ; un
   stylet qui décolle chute en 2 à 4 échantillons, d'où des paliers. Procreate a « StreamLine Pressure » (§5.2).
3. **Fin de trait en retard.** `getStrokePoints` est appelé sans `last: true` (`tessellate.ts:1353`) ;
   perfect-freehand 1.2.3 ne pose le point final EXACT que sous `last`, sinon il l'interpole. Quand la main
   ralentit au lever, les derniers points interpolés se tassent : plusieurs sous-points à quelques dixièmes de px
   portant des rayons différents.
4. **Quads à coins perpendiculaires.** Un quad relie `P1 ± r1·n̂` à `P2 ± r2·n̂` (`tessellate.ts:2586-2593`), pas la
   tangente commune aux deux disques. Quand `|r1 − r2|` approche la longueur du segment, le disque de `P1` déborde
   du quad et la silhouette fait un cran concave à chaque sous-point (« perles »). Remède M : coins sur la tangente
   extérieure commune, ou rééchantillonner l'arc quand le rayon varie vite (déjà nommé dans la feuille de route).

Aggravant : le fuseau de fin se MULTIPLIE à la pression (`tessellate.ts:1599-1618`), il suit le bruit sans l'effacer.

**A38 — « saccades sur les arrondis ».** Trois causes plausibles et une improbable :

1. **Départ en corde droite.** perfect-freehand saute les points tant que la longueur parcourue reste sous `size`
   (son « TODO: Backfill », confirmé dans `node_modules/perfect-freehand/dist/esm/index.mjs`) : sur un rond
   commencé au pinceau souple ou au fusain (14 à 60 px), les premiers `size` px sont un segment droit.
2. **Lissages par ÉCHANTILLON, pas par temps.** StreamLine (`s = 0,15 + (1 − streamline)·0,85` par point) et la
   stabilisation dépendent du nombre d'échantillons : à cadence irrégulière (paquets coalescés inégaux), le retard
   varie d'un point à l'autre, donc la courbure.
3. **Largeur qui ondule** : pression brute au stylet, pression SIMULÉE par la vitesse à la souris
   (`tessellate.ts:507-512`), et la vitesse varie dans une courbe ; avec le point 4 d'A37, chaque variation se voit.
4. **Facettes (improbable à zoom 1).** Un sommet n'est subdivisé que selon son angle (`tessellate.ts:759`) ; à
   17 px entre échantillons et 9° de virage, la flèche reste vers 0,3 px. À ne regarder que si le défaut paraît
   sous loupe.

Banc à écrire avant tout correctif : gestes de stylet RÉELS enregistrés (pressions qui chutent au lever), cercles,
spirales et lettres à vitesse de main ; mesures : monotonie du rayon sur les 10 derniers px, crans concaves de
la silhouette, écart à un cercle ajusté.

---

## Architecture — ce que le ruban permet, ce qu'il empêche

**Le modèle.** Un trait = des points `(x, y, largeur déjà ingérée)` → ligne centrale lissée → quads + disques,
couleur par sommet, UNE opacité par trait. L'auto-recouvrement d'un trait est rejeté par le test de profondeur
(un trait = une profondeur), la gomme pixel est une bande de profondeur, le champ lointain est cuit en tuiles
raster, et tout trait se re-tessellise à la demande quand le zoom change (LOD, `originShift`, clip à la fenêtre).

**Il permet** la netteté à TOUT zoom (la géométrie est recalculée, jamais agrandie — ce que Procreate n'a pas),
l'épaisseur pilotée (pression, vitesse, inclinaison, effilage), une couleur par trait, un grain fixé au monde,
l'export SVG/PDF vectoriel, une gomme vectorielle valable à toute échelle, 100 000 traits par lots.

**Il empêche** quatre familles : (1) toute variation d'ALPHA dans un trait — bord doux (M1), pression/vitesse/
inclinaison → opacité (M6), opacité d'effilage, flow, fall-off, grain en alpha (M3), gomme partielle ; (2) tout
ce qui est « par tampon » — spacing, scatter, count, rotation, forme importée, Dual Brush ; (3) tout ce qui LIT
les pixels déjà peints — doigt (M4), Wet Mix, Burnt Edges ; (4) le grain traîné (aucune coordonnée de texture).

**A. Ruban enrichi.** Garder la tessellation ; ajouter par sommet `u` (longueur d'arc), `v` (travers −1..1, radial
dans les disques) et un alpha/flow. Le fragment calcule le bord doux sur `|v|` (dureté), le grain dans l'espace du
trait ou du monde, l'alpha de pression ; les recouvrements d'un même trait se résolvent en MAX de couverture dans
une cible isolée, puis le trait est composé à son opacité. Lève les familles 1 et 4. Zoom infini intact (tout
reste analytique). Coûts et risques : attributs écrits dans le chemin chaud ; nouveau format de sommet pour
chunks et tuiles ; le depth ne juge plus l'auto-recouvrement des traits doux (le MAX exige d'isoler le trait :
une cible par trait ou des lots triés) ; coutures entre cellules à rouvrir sur des bords doux (leçons 40-42) ;
un bord en dégradé ne s'exprime pas en chemin SVG simple.

**B. Tampons instanciés procéduraux.** Le trait reste des points + une description de brosse ; au rendu il se
déroule en instances (position, rayon, angle, opacité, graine) espacées selon Spacing ; le fragment évalue une
forme SDF (nette à tout zoom) ou une texture de forme mipmappée, × grain × flow ; accumulation par trait, puis
composition. Lève les familles 1, 2 et 4, et rend fidèle l'import de `.brush`. Zoom infini : oui pour les formes
SDF et le bruit procédural ; une forme ou un grain en IMAGE a une résolution finie et floute en plongée. Coûts et
risques : sur-dessin massif (espacement 5 % ≈ 20 tampons par diamètre ; un trait de 30 px sur 1 000 px ≈ 600 000
px remplis), donc impossible à rejouer par frame à 100 000 traits : cuisson obligatoire dans chunks et tuiles,
recuisson par palier de zoom (le transitoire de « zone froide » grossit) ; gomme, hit-test, lasso, découpe à
refaire sur des tampons ; deux moteurs à maintenir, les rubans existants devant s'afficher au bit.

**C. Patchs raster locaux (hybride).** Un trait « pixel » (tampons, doigt, Wet Mix) s'imprime dans une image
ancrée dans un repère local, à la résolution du geste (zoom de dessin × dpr × marge), rangée comme un objet du
document ; le doigt lit et écrit ces pixels et rastérise à la volée l'encre vectorielle qu'il touche. Lève les
familles 1 à 4, jusqu'au Wet Mix. Zoom infini : NON pour ces traits — au-delà de la marge ils floutent comme une
photo (pyramide de mip au dézoom). Coûts et risques : mémoire sur un Air 8 Go, blobs en IndexedDB, annulation par
instantanés de tuiles, deux natures d'encre dans un même document (nette ou floue en plongée) à rendre lisibles
pour l'artiste, et le doigt passé sur de l'encre vectorielle la convertit sans retour.

Les trois voies ne s'excluent pas mutuellement ; ce qui reste à instruire (spec + arbitrage de Reda, feuille de
route P2) est le périmètre de chacune, pas un vainqueur.
