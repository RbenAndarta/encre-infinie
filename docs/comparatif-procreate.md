# Comparatif de parité Encre Infinie ↔ Procreate — refait le 30/09/2026

> Demande de Reda (30/09) : « recrée le comparatif Procreate s'il le faut ». L'ancien (juillet, avant les vagues
> 4 à 10) était largement PÉRIMÉ : il est archivé dans `docs/archives-campagnes/comparatif-procreate-2026-07.md`.
> Cet audit a été fait au CODE de HEAD 8fe0580 (preuves `fichier:ligne`), zone par zone, face au manuel officiel
> (`docs/procreate-handbook/`, 12 sections). Le détail — plusieurs centaines de lignes de tableau — est dans
> `docs/comparatif-procreate-2026-09/` :
>
> | Zone | Fichier |
> |---|---|
> | Interface, gestes, Galerie, Actions | `1-interface-galerie-actions.md` |
> | Brosses, Brush Studio, stabilisation, gomme, doigt | `2-brosses.md` (+ options d'architecture d'un moteur à tampons) |
> | Calques, sélections, transformations | `3-calques-selections-transform.md` |
> | Couleurs, remplissage, dégradés, ajustements | `4-couleurs-remplissage-ajustements.md` (+ options pour le remplissage) |
> | Guides, texte, images, canvas infini (repères) | `5-guides-texte-images-canvas-infini.md` |
>
> L'étude UI/UX PAGE PAR PAGE (captures Procreate contre captures Encre, specs de refonte) est dans
> `docs/ui-procreate/`. Ce qui reste à faire, dans l'ordre : `docs/atelier/feuille-de-route-finalisation.md`.

## 1. Où on en est, en une page

| Zone | Niveau | Ce qui est au niveau (ou au-delà) | Les manques qui pèsent pour un artiste |
|---|---|---|---|
| **Interface & gestes** | 🔶 bon | hub Actions à onglets, QuickMenu radial personnalisable, gestes configurables (2 à 5 doigts, conflits détectés), 4 apparences, gaucher/droitier, ARIA | **presse-papiers réel** (⌘V ne colle rien, ni Copier tout), **miroir du canvas entier**, présentation des pages (voir UI/UX) |
| **Galerie** | 🔶 | multi-documents, vignettes, renommer, dupliquer, supprimer (double confirmation), copie de secours | **dossiers / piles**, sélection multiple et actions en lot, aperçu sans ouvrir, **import/export PSD** |
| **Brosses — réglages d'entrée** | ✅ | Studio 3 zones (9 sections sur 14) + bloc d'essai vivant, courbe de pression par brosse ET globale, stabilisation complète (StreamLine, Stabilization, Motion Filtering + Expression), prédiction, effilage réglable, vitesse/inclinaison → taille, dynamique de couleur par trait, 4 mémoires, persistance | contour de pointe au survol, lissage de la PRESSION, saisie numérique, « Annuler » du Studio, bornes réglables |
| **Brosses — rendu** | ⬜ **le mur** | — | rien ne fait varier l'ALPHA dans un trait (ruban à une opacité + depth) : **pas de bord doux (M1), pas de pression → opacité (M6), pas de flow**, grain seulement « Texturized » et réservé à l'opaque (M3), **pas de tampons** (Stroke Path, Shape, Rendering, Wet Mix, Dual Brush), **pas de doigt (M4)** |
| **Bibliothèque de brosses** | ⬜ | 16 brosses d'usine avec vignette | **figée** (`BrushKind` = liste fermée) : pas de familles, pas de créer / dupliquer / renommer / supprimer, pas de récents ni de recherche, **aucun import/export** (ni `.brush`/`.brushset`, ni format maison) ; présentation jugée « ridicule » par Reda |
| **Calques** | ✅ presque | 26 modes de fusion, Alpha Lock, masque d'écrêtage, verrou, groupes, 64 calques | **masque de calque peignable** (niveaux de gris), **toucher le canvas pour choisir son calque**, calque de référence, actions EN LOT (tout sélectionner, fusionner, partager) |
| **Sélections & transformations** | ✅ presque | 5 modes, booléens, Feather, hachures animées, groupes, Arrange, Distort (homographie), magnétisme, nudge, zones nommées | **Warp (maillage)**, Liquify ; bug de zoom profond : l'accrochage interroge l'index RACINE (A9, `main.ts:14412`) |
| **Couleurs** | ✅ | 5 onglets (Disque, Classique, Harmonie 5 modes, Valeur, Palettes), 6 thèmes, palettes CRUD, pipette à loupe scindée | primaire/secondaire à vérifier au ressenti |
| **Remplissage** | ⬜ | `fillLayer` remplit un calque ENTIER | **ColorDrop / pot de peinture** (zone fermée, seuil, continuer à remplir) — aucun remplissage de zone dans tout le dépôt (M2) ; SwatchDrop |
| **Ajustements** | ✅ presque | 11 effets sur 13 en shaders non destructifs (HSB, balance, courbes, carte de dégradé fidèle, 3 flous, netteté, bruit, Bloom, aberration, trame, glitch) + « Peindre le masque » | **Liquify**, **Clone** ; bug A34 (le glissé règle un rayon monde en zoom profond) |
| **Guides** | ✅ au-delà | symétrie (dont radiale et rotation), grille, isométrique, points, perspective 1-3 points, assistance par calque | l'assistance ne s'accroche pas aux **points de fuite** |
| **Texte** | 🔶 | boîte redimensionnable, crénage par paire, ligne de base, polices importées | **texte PLEIN** (aujourd'hui en contours, M5), **re-édition** après « Terminé », vectorisation médiocre (constats #13/#18 du gate) |
| **Images** | ⬜ | « Référence » : image de repérage HORS document | **calque-image** (insérer une photo, la transformer, la calquer, persistée et exportée), **glisser-déposer**, fenêtre de référence flottante |
| **Canvas infini** | ✅ au-delà d'EP | repères f64 à tout zoom, liens internes, 3 repères calculés, nœuds profonds | dossiers imbriqués, tri, Présentations ; **vol entre repères** (P1, A36) |
| **Page Assist** | ⬜ | — | pages dans un document (P2 : faible priorité pour un canvas infini) |

## 2. Trois constats nouveaux, à verser au registre

- **Le grain peint la couleur du PAPIER avec un alpha plein** (`grain.ts:461`) : posé sur une encre déjà là, il fait
  apparaître le papier au lieu de l'encre du dessous.
- **A37 (fin de trait saccadée à la pression)** — première cause à vérifier : `e.pressure || 0.5` change une pression
  NULLE (le lever du stylet) en 0,5 (`main.ts:17925, 18611, 18616`) ; ensuite pression jamais lissée,
  `getStrokePoints` sans `last: true`, coins de quads perpendiculaires qui crantent quand le rayon chute vite.
- **A38 (saccades sur les arrondis)** — le début du trait est une CORDE droite de `size` px (perfect-freehand saute
  ces points) ; le lissage est par échantillon et non par temps, donc sensible à une cadence irrégulière.

## 3. La décision d'architecture qui commande la moitié du reste

Le rendu des brosses « à la Procreate » (bord doux, opacité variable, flow, grain partout, doigt, peinture humide)
bute sur un seul mur : le trait est un RUBAN vectoriel d'une seule opacité. Trois voies, compatibles zoom infini
(détail et coûts : `2-brosses.md` § Architecture) :

- **(A)** enrichir le ruban d'attributs par sommet (coordonnées u, v et alpha) — le moins cher, garde tout
  l'existant, ne donne ni tampons ni doigt ;
- **(B)** des TAMPONS instanciés sur le GPU, à forme procédurale (nette à tout zoom) et grain en texture — la vraie
  parité Procreate du rendu, à faire cohabiter avec les rubans, les chunks, les tuiles, la gomme et l'export ;
- **(C)** de petits patchs raster locaux pour le doigt et la peinture humide — complément de (A) ou (B).

→ À instruire par une spec et un arbitrage (P2 de la feuille de route), avant tout code.

## 4. Périmètre — DÉCISION DE REDA du 30/09 (01:10) : « ajoute tout, sauf l'Animation et la 3D »

Les exclusions de juillet sont LEVÉES, sauf deux, reportées à une version supérieure :

| Reporté (version supérieure) | |
|---|---|
| **Animation** (Animation Assist, onion skin, export GIF/MP4/APNG animé) | V2+ |
| **Peinture 3D, Materials** | V2+ |

Tout le reste ENTRE dans le périmètre de la V1 : Wet Mix, grain « Moving », pointes-image complètes, doigt, CMYK
et profils ICC, PWA (installable, hors-ligne), survol du stylet (hover — le Wacom le donne au web), FacePaint et fond
caméra, diffusion en direct, outils à ancres (Path Eraser, Join, Average, Reshape, formes composées) — chacun
ADAPTÉ au web et au vectoriel. Ce qu'aucune API web ne permet (pression latérale « squeeze » de l'Apple Pencil,
Scribble, widgets iPadOS) est noté « impossible sur le web » avec son meilleur équivalent (raccourci, geste, champ
de saisie). Compte, abonnement, paywall et galerie publique hébergée ne sont pas des fonctions de dessin : ce sont
des décisions PRODUIT, rangées en P7 pour Reda.
