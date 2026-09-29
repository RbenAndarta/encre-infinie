# Audit de parité — Guides, Texte, Page Assist, Images, canvas infini (repères/nav/zoom)

> Lecture seule, 2026-09-30. Sources : `docs/procreate-handbook/drawing-guides.md`,
> `text.md`, `page-assist.md`, `actions.md` (§ Add/Canvas), `interface-gestures.md`
> (§ Apple Pencil/Reference) ; `analyse-endlesspaper-app.md` §1.7/§1.9/§1.10 ;
> `docs/comparatif-procreate.md` §1.9/§1.11 (daté 2026-07-28, **périmé sur cette
> zone** — vagues 7 et 8 ont depuis livré guides, texte et repères) ;
> `docs/atelier/manques.md` (M5). Code lu : `src/guides.ts` (2113 l.),
> `src/texte.ts` (2728 l.), `src/reference.ts` (451 l.), `src/reperes.ts`
> (1062 l.), `src/nav.ts`, `src/galerie.ts`, `src/main.ts` (grep ciblé),
> `docs/plan-vagues.md`, `docs/tests-vague7.md`, `docs/gate-manuel-constats.md`.

## Résumé (10 lignes)

1. **Guides de dessin = quasi complets et souvent supérieurs à Procreate/EP** :
   symétrie V/H/Quadrant/Radial + Rotational, grille 2D, isométrique, points
   (Adaptive Bullets d'EP), perspective 1-3 points avec horizon, Drawing Assist
   par calque (snapping) — tout livré en vague 8, absent de l'ancien comparatif.
2. **Le Drawing Assist ne couvre que grille/iso/symétrie** ; le snapping vers un
   point de fuite (perspective) n'est pas câblé — le guide se voit, ne cale rien.
3. **Texte vectoriel très avancé** : boîte redimensionnable, 6 curseurs Design
   (dont crénage PAR PAIRE et ligne de base, jugés « difficiles » par l'ancien
   audit et faits), alignement/souligné/majuscules, import de polices — mais
   **texte toujours en CONTOUR, jamais plein** (M5, demande artiste directe) et
   **figé en traits dès le « Terminé »**, sans re-édition possible (divergence
   assumée vs le calque texte rééditable de Procreate).
4. **Bug connu non corrigé** : la vectorisation du texte posé est « plus que
   médiocre » (constat testeur #18/#13, `gate-manuel-constats.md`).
5. **Page Assist (page=calque, carnet multi-pages) n'existe pas.** La Galerie
   multi-document (vague 7) livre des documents séparés, pas des pages d'un
   même document — ce n'est pas un substitut.
6. **Importer une photo et la calquer, au niveau Procreate : NON atteint.**
   Aujourd'hui `reference.ts` pose une image de repérage HORS document (jamais
   dans les calques, jamais exportée, jamais persistée au-delà de la session,
   pas de drag-drop, pas de rotation indépendante). Pour la parité Procreate
   (image = vrai calque manipulable, dupliquable, exportable, persisté), il
   manque : import comme `StrokeRec`/calque-image dans `layers.ts`, sa
   composition dans `LayerStack`, sa persistance IndexedDB/`.encre`, sa cuisson
   dans les tuiles du champ lointain, et son passage à l'export SVG/PDF/PNG —
   chantier nommé et chiffré « 3-4 tranches » par `reference.ts` lui-même
   (mur n°5, vague 7 T9), jamais ouvert.
7. **Aucun drag-drop d'image** : seuls `.encre` (canvas) et fichiers de police
   (panneau texte) ont un gestionnaire `drop` ; une photo lâchée sur le canvas
   ne fait rien (le filet anti-navigateur l'ignore silencieusement côté image).
8. **Repères/bookmarks (§ identitaire du canvas infini) : dépassent Endless
   Paper.** Ancrage f64 prouvé à 2,2·10⁻⁴ px près à tout zoom, 3 prédéfinis
   calculés (Origine/Session/Vue globale), liens internes `#r=id` robustes au
   rebasage, adressage par nœud profond (zoom composé) — chantier livré en
   entier depuis l'ancien audit qui le donnait à « 0 ligne de code ».
9. Manques mineurs sur les repères : dossiers **non imbriquables** (EP :
   multi-niveaux), pas de tri auto (manuel/titre/date), **Presentations**
   (diaporama de repères, timer, clicker) absentes.
10. Navigation/zoom/caméra hors ce périmètre : déjà auditée et validée en détail
    par l'audit du 2026-07-28 (§1.2), inchangée depuis — non répétée ici.

---

## 1. Guides de dessin

| Procreate/EP (§) | État Encre (preuve) | Manque précis | P | Effort |
|---|---|---|---|---|
| Écran d'édition commun : couleur/opacité/épaisseur/taille + 4(+1) modes + Reset [PC §2] | ✅ `guides.ts:164-193` (USINE+bornes), bouton `gd-reset` `guides.ts:1982`, `index.html:5196` | — | — | — |
| Grille 2D (position/rotation/pas) [PC §3] | ✅ mode `'grille'`, `familleLignes` `guides.ts:775-821`, règle de décades anti-aplat `guides.ts:684-746` | — | — | — |
| Isométrique (3 familles) [PC §4] | ✅ `FAMILLES_ISO` 30°/150°/90° `guides.ts:758` | divergence documentée vs formulation « 0°/±30° » du handbook, assumée | — | — |
| Perspective 1-3 points + horizon [PC §5] | ✅ `faisceau()`/`horizon()` `guides.ts:948-1064`, fondu binaire, point à l'infini traité en parallèles | — | — | — |
| Symétrie V/H/Quadrant/Radial + Rotational [PC §6] | ✅✅ `isometriesMonde` `guides.ts:582-621`, matrices exactes, groupes diédral/cyclique prouvés au banc | dépasse Procreate (réflexions composées sans dérive f64) | — | — |
| Adaptive Bullets (points aux intersections) [EP] | ✅ mode `'points'`, `grillePoints` `guides.ts:832-865` — bonus, absent du handbook Procreate | — | — | — |
| Drawing Assist = snapping par calque, badge « Assisted » [PC §7] | 🔶 `assistPoint`/`assistDebut` `guides.ts:354-459`, câblé `main.ts:6377-6485`, `17918-17924` — couvre grille/iso/symétrie (`famillesDuMode`) | **perspective non couverte** : aucun calcul de « vers quel point de fuite » ; le guide perspective se voit mais ne cale aucun trait | P2 | M |
| QuickShape (déclenchement maintien, 2ᵉ doigt=contrainte, rotation 15°, Edit Shape) [PC §8] | ✅ déjà livré avant cette vague (`quickshape.ts`, 748 l.) — non re-audité en détail ici (hors du lot confié) | à revérifier point par point si besoin | — | — |
| Mémorisation des réglages par canevas [PC] | ✅ persistance via `guidesEnregistrement`/`chargerGuides` `guides.ts:369-426`, versionné (SCHEMA=4) | — | — | — |

## 2. Texte

| Procreate (§) | État Encre (preuve) | Manque précis | P | Effort |
|---|---|---|---|---|
| Texte vectoriel, bounding box + nœuds, retour à la ligne auto [PC §2] | ✅ `composer()` `texte.ts:640-779`, boîte `bx/by/bl`, poignées `gauche/droite/boite` | — | — | — |
| Vector Text éditable jusqu'à Rasterize (police/style/espacement re-modifiables après coup) [PC §2] | ⬜ **divergence de fond assumée** (« décision E », `texte.ts:30-44`) : au « Terminé » le bloc devient N `StrokeRec` FIGÉS, plus aucune ré-édition — seul ⌘Z retire le bloc entier | pas de calque-texte persistant réouvrable ; c'est un chantier de la taille de 8.7 elle-même (8.8, jamais ouvert) | P1 | L |
| Panneau Edit Style : Font/Style/Design(6 curseurs)/Attributes [PC §3] | 🔶 Design **complet** (taille/crénage/approche/interligne/baseline/opacité, `texte.ts:85-137`) ; Font = 5 fontes DejaVu embarquées + import ; pas de section « Style » séparée (gras/italique = fichiers de police distincts, pas un vrai toggle de graisse) | onglets Style/graisse dynamique | P2 | S |
| Kerning PAR PAIRE [PC] — jugé « difficile, rendu glyphe par glyphe » par l'ancien audit | ✅ **fait** : `Map<number,number>` de crénages par index de caret `texte.ts:169`, `662` | — | — | — |
| Alignement G/C/D/Justifié, souligné, majuscules [PC] | ✅ `alignement`/`souligne`/`majuscules` `texte.ts:78-123`, majuscule UTF-16-safe `texte.ts:626-629` | — | — | — |
| **Outline (contour) vs texte PLEIN** [PC : Outline = 1 attribut parmi d'autres] | 🔶 **tout le texte est en contour, TOUJOURS** — aucun mode plein (`texte.ts:14-28` : « earcut interdit sur un contour de trait ») | **manque ressenti direct (M5, `docs/atelier/manques.md`)** : lettrage d'enseigne demande du plein ; nécessite un triangulateur de glyphe (mur explicitement reporté à la 8.8) | **P0** (demande artiste nommée) | L |
| Orientation verticale/horizontale [PC] | ⬜ aucun champ `orientation` dans `EtatTexte` (`texte.ts:85-111`) | layout vertical | P2 | M |
| Import de polices (FontFace + drag-drop TTF/OTF) [PC §4] | ✅ `importerPolice` `texte.ts:365-412`, drop sur panneau `texte.ts:2524-2536` | — | — | — |
| Qualité du rendu texte posé | 🔶 **bug connu non corrigé** : « la vectorisation du texte posé est plus que médiocre / se déforme » — constats testeur #13 et #18 (`docs/gate-manuel-constats.md:46`, `:311`) | corriger avant de vendre le texte comme fini | P0 | ? (diagnostic à faire) |
| Vignette de calque 'A' + nom=contenu [PC] | ✖ sans objet — le texte n'est jamais un calque séparé (traits ordinaires dès la pose) | cohérent avec la décision E | — | — |

## 3. Page Assist

| Procreate (§) | État Encre (preuve) | Manque précis | P | Effort |
|---|---|---|---|---|
| Mode multi-pages (page = calque), timeline de vignettes, Next/Prev, Page Options (Duplicate/Delete) | ⬜ **rien** — zéro occurrence « page assist » / « multi-page » dans `src/` ; seul `docs/plan-vagues.md:97` le planifie (vague 7, non fait) | tout le sous-système | P2 | L |
| Background page verrouillée, commune | ⬜ idem. Existe un « fond de calque » par document (`layerpanel.ts` selon l'ancien audit §1.5) mais ce n'est pas une PAGE verrouillée | — | P2 | M |
| Export PDF multi-pages (1 page = 1 page PDF) | ⬜ dépend de Page Assist ET de l'export PDF (état de l'export non ré-audité ici) | — | P2 | L |
| **Ce qui EXISTE à la place** : Galerie multi-document (vague 7 T4) | ✅ `galerie.ts` — plusieurs documents séparés, chacun sa base IndexedDB, vignettes, bascule sûre (flush avant fermeture) | ce n'est PAS un substitut à Page Assist : les « pages » d'EP/Procreate partagent bookmarks/présentations, nos documents sont étanches | — | — |

## 4. Images (insérer une photo, référence à décalquer, drag-drop)

**Ce qu'il faudrait pour « importer une image et la calquer » au niveau Procreate**,
question posée par Reda : aujourd'hui `reference.ts` donne déjà l'usage *visuel*
(poser une photo, la voir, dessiner par-dessus, ajuster position/taille/opacité) —
c'est la partie la moins chère. Ce qui manque pour la parité réelle, listé par le
code lui-même (`reference.ts:1-55`, « mur n°5 ») : faire de l'image un **calque**
au sens plein — persistée en base (IndexedDB + `.encre`), composée par
`LayerStack` (donc opacity/blend/clipping comme tout calque), cuite dans les tuiles
du champ lointain pour rester visible au dézoom, et incluse dans les exports
PNG/SVG/PDF. C'est un chantier à part entière (3-4 tranches), pas une extension
de `reference.ts`.

| Procreate/EP (§) | État Encre (preuve) | Manque précis | P | Effort |
|---|---|---|---|---|
| Insert a photo/file (PNG/JPEG) → calque manipulable [PC actions.md §3] | ⬜ **pas de calque-image** — seule `reference.ts` existe (hors calques par construction, `reference.ts:19-31`) | tout le sous-système calque-image (persistance, composition, tuiles, export) | **P0** (demande explicite de Reda) | L |
| Image de référence flottante pour décalquer [PC « Reference companion »/EP §1.7] | ✅ **fait, et mieux qu'EP** : ancrée au MONDE (zoom/pan avec le dessin, pas une fenêtre flottante à côté) `reference.ts:33-55`, import, opacité `setOpaciteReference`, dessus/dessous `setDessusReference`, mode ajustement à poignées `ouvrirAjustement` `:289-320` | pas de mode « Canvas » (reprise live du canevas courant, seulement « Image ») ; **pas persistée** (session seulement, assumé `:46-54`) ; **jamais exportée** | P1 (persistance), P2 (mode Canvas) | M |
| Manipulation : déplacer/redimensionner/**pivoter**, verrouiller après inactivité [EP §1.7] | 🔶 déplacer+redimensionner ✅ (`reference.ts:392-420`, 4 poignées + centre) ; **rotation indépendante absente** — seule `sprite.rotation = hote.angle()` suit la caméra, pas un geste propre à l'image ; pas de verrouillage auto | rotation à 2 doigts + snapping 45° (EP) | P2 | S |
| Menu image : Duplicate/Bring to Front/Send to Back/Replace/Remove/Lock [EP] | ⬜ seul « Retirer » existe (`reference.ts:368-372`) ; pas de calque donc pas d'empilement | dépend du calque-image | P2 | — |
| Drag-and-drop d'une image depuis Photos/Files/Safari [EP §1.7] | ⬜ **aucun** — `reference.ts` n'a AUCUN gestionnaire `dragover`/`drop`, seul un `<input type=file>` (`reference.ts:359-367`). Les 3 seuls points de `drop` du projet sont `.encre` (`nav.ts:1059-1074`), `.encre` sur le panneau Galerie (`main.ts:23391-23402`), et polices (`texte.ts:2524-2536`) | câbler un `drop` sur `reference.ts` a minima | P1 | S |
| Transparency Aware Picking [EP] | ✖ sans objet (pas de calque-image) | — | — | — |
| Vectorisation d'image (VTracer, photo→traits) [EP 2.0] | ⬜ non fait, nommé « sortie élégante du mur n°5 » (`docs/tests-vague7.md:570-571`, `docs/moteur-ordre.md:59` — dépendances libtess2/Cu2qu/VTracer non installées) | chantier séparé, plus gros que le calque-image simple | P2 | L |
| Redimensionnement à l'import (plafond VRAM 2048px, avec message) [notre ajout] | ✅ `reference.ts:57-61`, `186-204` — dépasse la simple « validation RAM » d'EP (on réduit au lieu de refuser) | — | — | — |

## 5. Spécifique canvas infini — repères/bookmarks, navigation, zoom profond

| EP (§) | État Encre (preuve) | Manque précis | P | Effort |
|---|---|---|---|---|
| Bookmarks = viewport exact (position+zoom+angle), navigation instantanée [EP §1.9] | ✅✅ `reperes.ts:56-81` — porte aussi l'ANGLE (EP ne le documente pas), ancrage f64 prouvé à 2,2·10⁻⁴ px à TOUT zoom (`:14-20`) | — | — | — |
| Création rapide (bouton +) | ✅ `ajouterRepere` `reperes.ts:393-423` | pas de « long-press = repère anonyme rapide » distinct (EP) | P2 | S |
| Dossiers imbriquables multi-niveaux [EP] | 🔶 dossiers ✅ (`DossierRepere` `reperes.ts:83-87`) mais **UN SEUL niveau**, jamais de récursion (`reperes.ts:70-71`, choix assumé) | imbrication multi-niveaux si demandée | P2 | M |
| Bookmarks prédéfinis Origin/Session/Global View verrouillés [EP] | ✅✅ **mieux qu'EP** : CALCULÉS à la volée (`predefinis()` `reperes.ts:341-380`), jamais stockés donc jamais périmés ; Origine = premier trait réel (divergence assumée vs « point 0 », justifiée `:44-49`) | — | — | — |
| Long-press : Rename/Delete/Move/Recenter/Copy Link/Export PDF [EP] | 🔶 Renommer ✅, Supprimer ✅ (armé 2 temps), Déplacer (drag) ✅, Recentrer ✅, Copier le lien ✅ (`reperes.ts:718-719`) — **Export PDF absent** (dépend de l'export PDF, hors scope) | Export as PDF par repère/dossier | P2 | M |
| Internal Links (rouvrir à un bookmark, appareil seulement) [EP] | ✅✅ **dépasse EP** : vrai lien d'URL `#r=<id>` (robuste au rebasage) et `#v=x,y,zoom,angle` (vue brute), partageable entre appareils (`reperes.ts:538-601`) | — | — | — |
| Tri manuel/titre/date/type [EP] | ⬜ seul l'ordre par glisser existe (`deplacer` `reperes.ts:521-534`) — aucune fonction de tri trouvée | tri par date/titre | P2 | S |
| Adressage à un repère PROFOND (zoom composé extrême) [au-delà d'EP, profondeur 299] | ✅✅ **dépasse EP** : champ `nd` (nœud), badge d'étage, lien composé approximatif annoncé si hors précision f64 (`reperes.ts:73-81`, `690-713`) — adresse un repère à n'importe quelle profondeur en une poignée d'octets | — | — | — |
| Presentations (diaporama de repères, aspect ratio, timer, clicker, annoter pendant) [EP §1.10] | ⬜ **rien** — 0 occurrence dans `src/` ni dans la doc de vagues | tout le sous-système, dépend des bookmarks (déjà prêts) | P2 | L |
| Navigation/zoom (calibrage EP, inertie, Thickness Lock, hiérarchie de nœuds) | ✅ déjà audité en détail le 2026-07-28 (§1.2 de `docs/comparatif-procreate.md`), inchangé depuis — non répété | — | — | — |

---

*Fichier écrit par un audit lecture-seule ; aucun fichier `src/` n'a été modifié.*
