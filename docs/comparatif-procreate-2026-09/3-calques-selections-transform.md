# Audit de parité Procreate — Calques, Sélections, Transformations (2026-09-30)

> Sources : `docs/procreate-handbook/{layers,selections,transform}.md` (lus en entier),
> `docs/comparatif-procreate.md` §1.5/§1.7 (juillet, **largement périmé** — la vague 6
> entière a été construite depuis), `docs/atelier/constats.md`. Vérifié au code, lecture
> seule, sur `vague10-theme`.

## Résumé (10 lignes)

Le niveau atteint est **bien plus haut que ce que `comparatif-procreate.md` §1.5/§1.7
documente** : la vague 6 (T1→T19) a livré presque tout ce que juillet listait « ⬜ » —
5 modes de sélection, booléens Ajouter/Retirer/Intersecter, Feather, hachures animées,
Select Layer Contents, ⌘A scopé au calque actif, clic-sélection + Select Behind,
Arrange, groupes de TRAITS, Recoller, verrou d'objet, Simplifier, Select>Same, zones
nommées, Distort (homographie), Snapping/Magnétisme, nudge clavier. Calques : 26 blend
modes, Alpha Lock, Clipping Mask, verrou de calque (nommage démêlé de l'épaisseur),
groupes, jusqu'à 64 calques. **5 manques majeurs qui restent** : (1) pas de vrai **Layer
Mask** peignable en niveaux de gris (seuls Clipping + Alpha Lock existent) ; (2) pas de
**Layer Select** (toucher le canvas pour choisir SON calque, sens inverse de « Select
Contents ») ; (3) pas de **Reference layer + ColorDrop** (aucun flood-fill n'existe
dans tout le dépôt) ; (4) **Warp mesh** totalement absent ; (5) menu **Layers en lot**
(Select All/Deselect All/Merge/Share) absent. **Risque de zoom profond confirmé au
code** : les lignes d'accrochage (Snapping/Magnétisme) d'une sélection en profondeur
interrogent l'index RACINE au lieu de l'index du nœud courant (`main.ts:14412`,
même classe de bug que l'A1 déjà corrigé côté gomme) — accrochage faux ou muet dès
qu'on sélectionne loin de la racine. À l'inverse, le lasso et les zones nommées sont
déjà pensés pour la profondeur (nœuds actifs, refus explicite si l'origine a changé).

Fichier : `docs/comparatif-procreate-2026-09/3-calques-selections-transform.md`

---

## 1. Calques

> Panneau, vignettes, +, œil, lettre de blend, actif en bleu : ✅ `layerpanel.ts`
> (rangées 1-963). 26 modes de fusion `blendmodes.ts:20-46` (tous les groupes du
> manuel : Assombrir, Éclaircir, Contraste, Différence, Couleur). `MAX_LAYERS = 64`
> (`layers.ts:285`).

| Procreate (§) | Encre aujourd'hui | Ce qui manque précisément | Priorité | Effort |
|---|---|---|---|---|
| Interface, panneau, blend popover (§2, §6) | ✅ `layerpanel.ts` complet, popover par groupes `index.html:621-682`, 26 modes `blendmodes.ts:20-46` | — | — | — |
| New Layer, fond couleur/transparent (§3) | ✅ `layerOps.onAdd` `main.ts:20480` ; rangée fond `layerpanel.ts:838-848` | — | — | — |
| **New Private Layer** (hors exports/time-lapse) (§3) | ⬜ aucune occurrence de « privé » sur `LayerRec` (`layers.ts:35-200`) | flag `private?: boolean` + respect à l'export | P2 | S |
| Primary + Secondary, opérations en lot (§4) | ✅ `onDeleteMany`/`onMoveGroup` `layerpanel.ts:57-60` | — | — | — |
| **Layer Select** — toucher le canvas pour choisir SON calque (§4) | ⬜ non trouvé (seul le sens inverse existe, voir ligne suivante) | hit-test canvas → calque propriétaire du trait touché → activation | P1 | M |
| **Select Layer Contents** (§5, §6 Advanced) | ✅ **livré** — `onSelectContents` `layerpanel.ts:29-33`, active le calque désigné puis sélectionne son contenu (`main.ts:12870-12885`, comparé au ⌘A `dansCalqueActif`) | — | — | — |
| Rename / Copy / Fill / Clear (§5) | ✅ Rename `layerpanel.ts:478-501` (dblclick), Fill `onFill` (2 sémantiques `main.ts:2596-2635`), Clear `onClear` | Copy → presse-papier (autres canvas/apps) | P2 | S |
| **Alpha Lock** (§5, §7) | ✅ `layers.ts:44`, `onAlphaLock` `layerpanel.ts:37`, `main.ts:3559` | — | — | — |
| **Layer Mask** (masque niveaux de gris, peignable, non destructif) (§5, §7) | ⬜ absent — seuls Clipping Mask et un **masque d'EFFETS** (`masqueDe`, `layers.ts:1102-1160`, alimente uniquement les Ajustements/FX, jamais l'encre propre du calque) existent | sous-système distinct « masque de calque » qui restreint le CONTENU peint, pas seulement les effets | P1 | L |
| **Clipping Mask** (§5, §7) | ✅ `clip?: boolean` `layers.ts:65-69`, chaîne écrêtée `layers.ts:1673-1711` | — | — | — |
| Drawing Assist par calque (§5) | ✅ `assisted?: boolean` `layers.ts:45-52` | — | — | — |
| **Invert** (couleurs du calque) (§5) | ⬜ non trouvé | shader de recoloration | P2 | S |
| **Reference layer + ColorDrop borné** (§5) | ⬜ aucun flood-fill dans tout `src/` (grep `ColorDrop`/`floodFill` négatif) | remplissage de région + notion de calque de référence | P1 | L |
| **Verrou de calque** (Lock, §7) | ✅ **livré (T15)** — `locked?: boolean` `layers.ts:53-64`, `onLayerLock` `layerpanel.ts:41`. ⚠️ Juillet signalait une collision de nom avec le verrou d'épaisseur du trait : **résolue** — l'ancien `StrokeRec.locked` est devenu `thicknessLocked` (`types.ts:148-156`), et `locked` désigne maintenant le verrou d'OBJET (sélection, T15, `types.ts:180-189`) | — | — | — |
| Merge Down / Combine Down (§5) | ✅ `onMergeDown` `layerpanel.ts:26`, Combine `layerpanel.ts:348` | Pincer 2 doigts pour fusionner (geste tactile) reste absent | P2 | S |
| Groupes de calques (dossiers) (§4) | ✅ `onGroupCreate/Dissolve/Rename/Collapse` `layerpanel.ts:61-69` | — | — | — |
| **Menu Layers en lot** : Select All / Deselect All / Merge / Share (§2) | ⬜ non trouvé dans `layerpanel.ts` ni `index.html` | les 4 commandes de lot (au-delà du Grouper/Supprimer déjà en lot) | P2 | S/M |
| **Share Layers** (PNG en lot, PDF multipage par calque) (§8) | 🔶 le moteur d'export EXISTE désormais (`exporter.ts` PNG/JPEG vague 7.1, `pdf.ts` PDF vectoriel vague 7.7, `svg.ts`) — **mais** je n'ai pas vérifié s'il expose un export PAR CALQUE (hors de mon périmètre de lecture ciblée ; à confirmer avec l'auditeur Actions/Galerie/Export) | export en lot spécifiquement « un fichier par calque » | P2 | M |
| Ordre fin par z-index découplé de l'id (§ EP) | ✅ `order` `types.ts:16-31`, `order.ts` | — | — | — |

---

## 2. Sélections

> Le lasso freehand existait déjà en juillet ; **toute la vague 6 (T1-T19) a depuis
> livré les 4 autres piliers** du manuel Procreate (modes, booléens, Feather, hachures
> animées, Select>Same, Arrange, groupes de traits, verrou d'objet). C'est la section
> qui a le plus bougé depuis le dernier comparatif.

| Procreate (§) | Encre aujourd'hui | Ce qui manque précisément | Priorité | Effort |
|---|---|---|---|---|
| 4 modes (§2) + **Polygonal** (§4) | ✅ **5 modes** `SEL_MODES` `tools.ts:110-116` : Lasso, Polygonal, Rectangle, Ellipse, Automatic — boutons `index.html:5389-5406` | — | — | — |
| Freehand « lever/reposer » sans casser le chemin (§4) | ✅ livré — tooltip « repose la pointe sur le dernier nœud pour continuer » `index.html:5389-5391`, logique `main.ts:13419-13420`, `:17642`, `:19668` (même polygone qu'un tracé continu) | — | — | — |
| Fermeture par tap sur le point de départ (§4) | 🔶 fermeture existe (repose la pointe) — je n'ai pas confirmé le cercle gris de repère visuel dédié | signalétique du point de départ | P2 | S |
| **Automatic** — baguette + seuil (§3) | 🔶 **divergent par construction** — `index.html:5401-5406` : « pose la pointe sur un trait (il devient la référence), glisse pour régler le seuil de distance de couleur. Sélectionne des TRAITS, pas des régions. » Le moteur est vectoriel : pas de flood-fill raster par similarité de pixels | une vraie région par pixel supposerait une rastérisation temporaire (déjà noté « Difficile » en juillet) — divergence assumée, pas un bug | P2 | L |
| **Add / Remove / Intersect** (booléens) (§2) | ✅ `btn-sel-bool-add/remove/inter` `index.html:5412-5429`, armés AVANT le geste (⇧/⌥ en raccourci) | — | — | — |
| **Invert** (sélection) (§2) | ✅ `btn-sel-inverser` `index.html:5458-5463` (« les traits à cheval rendent leur complémentaire ») | — | — | — |
| **Feather** (§2) | ✅ slider 0→24 px `index.html:4453-4454` | — | — | — |
| **Copy & Paste → nouveau calque** (§2) | ✅ Copier/Couper → calque `index.html:5451-5456`, ⌘C/⌘X | Paste in Front/Back (divergence Illustrator assumée) | — | — |
| **Color Fill** (toggle) (§2) | ✅ `sel-rgl-fill` `index.html:4446-4448` | — | — | — |
| **Save & Load** + **Reload Previous** (§6) | 🔶 « Zones nommées » `selections.ts` — enregistre le POLYGONE (pas les ids), **conçu pour le zoom profond** : porte son origine flottante et **refuse explicitement** une zone dont l'origine a changé depuis (`selections.ts:19-38`, leçon n°64) | pas de raccourci dédié « Reload Previous » en un tap-hold — passe par le menu Zones | P2 | S |
| **Select Layer Contents** (§6) | ✅ voir tableau Calques — même fonction, deux portes d'entrée | — | — | — |
| **Selection Mask Visibility** (slider) (§7) | ✅ « Visibilité » `sel-rgl-mix` 20-80 % `index.html:4449-4450` | — | — | — |
| Retour visuel : pointillés (édition) → **hachures animées** (validé) (§2) | ✅ « fourmis » (marching ants) T9 — phase animée `main.ts:2594-2616`, `:13441-13484`, `:16712-16725`, toggle `sel-rgl-ants` `index.html:4458` | — | — | — |
| **Clic = ce trait sélectionné** [dette juillet] | ✅ **livré** — `strokeHitAt`/`pileClic`, tolérance 8 px écran `main.ts:2456-2477` ; la branche `outil-cutter` où c'était parqué en juillet est désormais intégrée sur `main` | — | — | — |
| **Select Behind** (⌘clic cyclique) [dette juillet] | ✅ **livré (T3)** — pile sous le curseur mémorisée en coordonnées MONDE, cycle qui saute les traits supprimés `main.ts:2456-2477` | — | — | — |
| **Booléens de sélection** [dette juillet] | ✅ livré (voir ligne Add/Remove/Intersect) | — | — | — |
| **Sélection par attribut** (Select > Same) [AI] | ✅ **livré (T6)** — Même couleur (seuil 2 %, `main.ts:13619-13633`), Même brosse (signature géométrique), Même calque — `index.html:5638-5655` | — | — | — |
| ⌘A / ⇧⌘A scopés au calque actif [AI] | ✅ **livré** — `toutSelectionner` `main.ts:12856-12868` filtre par `dansCalqueActif` | Deselect All dédié (Échap fait office) | — | — |
| **Arrange** (Premier plan/Avancer/Reculer/Arrière-plan) [AI] | ✅ **livré (T13)** — `index.html:5586-5595`, ⌘]/⌘[ | recompaction des `order` non automatique (dette connue, hors de ce périmètre) | — | — |
| **Grouper des TRAITS** [AI ⌘G] | ✅ **livré (T14)** — `index.html:5600-5606`, ≠ groupes de calques | — | — | — |
| **Join / Recoller** [AI ⌘J] | ✅ **livré (T11)** — n'apparaît qu'avec deux morceaux JOIGNABLES (même coupure, bouts adjacents) `index.html:5607-5614` | — | — | — |
| **Verrou d'objet** [EP] | ✅ **livré (T15)** — Verrouiller vide la sélection, « Tout déverrouiller » compté `index.html:5615-5623` | — | — | — |
| **Simplify** [AI] | ✅ **livré (T16b)** — popover Tolérance 0→1 px `index.html:4469-4476`, `:5629-5631` | — | — | — |
| **Smooth tool** / **Width Tool** [AI] | ⬜ toujours absents (arbitrages A2/A ouverts, hors périmètre vague 6) | — | P2 | L |
| Picking GPU hors écran [EP natif] | ⬜ toujours CPU (bbox + point-dans-polygone) | — | P2 | L |
| **Snapping des lignes de sélection en ZOOM PROFOND** | ✖ **bug confirmé au code** — `ouvrirSnapBoite` (`main.ts:14412`) interroge `index.queryStart(...)`, l'index **RACINE** (`main.ts:1112`), au lieu de `indexFor(nd)` (l'index par nœud, `main.ts:1145`, déjà correct pour l'insertion/suppression des traits pendant un déplacement). C'est la MÊME classe de bug que le constat A9 de l'atelier (29/09, non corrigé à ce jour) et la même famille que A1 (déjà corrigé côté gomme). Conséquence : les guides bleus/jaunes d'accrochage d'une sélection **loin de la racine** manquent les voisins ou proposent de mauvais candidats | porter `ouvrirSnapBoite` sur `indexFor(camera.nd)`, comme la gomme (A1) et le lasso (`noeudsActifs()`) | **P0** | S |
| Lasso en zoom profond (candidats multi-nœuds) | ✅ correct — projection des candidats par nœud (commentaire `main.ts:10553-10562`), réserve de PRÉCISION documentée mais non observée en défaut (perte de chiffres significatifs à zoom composé très grand, même famille que `mondeParPixel`) | à surveiller, pas un bug mesuré | — | — |

---

## 3. Transformations

> Vague 6 (T17-T19) a livré Uniform/Freeform, Distort (homographie), Snapping et
> Magnétisme — la section la plus proche de la parité complète, comme le pronostiquait
> le manuel (« candidat direct » car le moteur est déjà vectoriel/affine).

| Procreate (§) | Encre aujourd'hui | Ce qui manque précisément | Priorité | Effort |
|---|---|---|---|---|
| Boîte à nœuds (bleu=échelle, vert=rotation, jaune=rotation boîte) (§2) | 🔶 nœuds bleus + vert confirmés (`hitTestHandle` `main.ts:15707`, `XformHandle`) ; **nœud jaune de rotation de boîte** signalé « backlog 3E » par juillet — non revérifié précisément à ce niveau de détail | à confirmer/compléter si toujours absent | P2 | S/M |
| **Freeform** / **Uniform** (§3, §4) | ✅ `btn-xform-uniform`/`freeform` `index.html:5484-5489`, ⇧ bascule temporaire dans les deux sens | — | — | — |
| **Distort** (perspective 4 coins) (§5) | ✅ **livré (T18)** — homographie `homography.ts` (4 points → 4 points), `appliquerDistort` `main.ts:16152` ; limite **documentée** : « la LARGEUR du trait ne suit pas la perspective » (aperçu = déforme le CADRE pendant le geste, l'encre suit au lâcher, tooltip `index.html:5495-5500`) et une dérive mesurée de l'affine tangente jusqu'à 308 px sur un trait qui remplit la boîte (`main.ts:16109-16115`) | fidélité de la largeur du trait sous perspective forte | P2 | M |
| **Shear** (cisaillement) (§5) | ✅ même geste que Distort (nœuds latéraux), confirmé `main.ts:15777` « c'est le même geste » | — | — | — |
| **Warp mesh** + Advanced Mesh + front/middle/back (§6) | ⬜ **absent** — aucun fichier ni fonction dédiés (grep négatif sur `warp`/`Warp` en dehors de mots-clés sans rapport) | tout : maillage déformable, ordre par nœud | P2 | L |
| Rotation, lecture d'angle temps réel + **saisie numérique** (§2) | ✅ `sel-angle` est un vrai champ de saisie (pas qu'une lecture) `index.html:5545-5552`, ⏎ applique | — | — | — |
| **Saisie numérique de dimensions** (px aux nœuds) (§2) | ⬜ non trouvé — seul l'angle se saisit au clavier, pas de largeur/hauteur en px sur les nœuds coin/côté | champ numérique aux poignées Freeform/Uniform | P2 | S |
| **Snapping** (lignes bleues/jaunes) (§7) | ✅ **livré (T19)** — `btn-sel-magnet` `index.html:5509-5511`, `ouvrirSnapBoite`/`corrigerAxe` `main.ts:14394-14459` (jaune = axes canvas + centre vue, bleu = bords/centres des autres traits du calque actif) | ⚠️ **cassé en zoom profond** — voir la ligne « Snapping … ZOOM PROFOND » du tableau Sélections (même bug, même fonction) | **P0** (partagé avec Sélections) | S |
| **Distance / Velocity sliders** (§7) | ⬜ non retrouvés en tant que réglages distincts — le magnétisme semble tout-ou-rien (`btn-sel-magnet`) plutôt que gradué | 2 sliders (tolérance px, seuil de vitesse) | P2 | S |
| **Magnetics** (verrou d'axe, incréments 15°) (§7) | ✅ rotation collée aux multiples de 15° confirmée par le tooltip (`index.html:5509`) ; ⌥ suspend | — | — | — |
| **Flip H/V** (§2) | ✅ `btn-sel-fliph`/`flipv` `index.html:5513-5514` | — | — | — |
| **Rotate 45°** (§2) | ✅ `btn-sel-rot45` `index.html:5553-5555` | — | — | — |
| **Fit to Screen** (§2) | ⬜ non trouvé — `Ajuster à l'écran` (touche F) existe mais c'est un ZOOM DE CAMÉRA sur le document entier (`main.ts:7340-7394`), pas un redimensionnement du CONTENU transformé dans le cadre. Fonctions différentes | Fit to Screen propre au Transform | P2 | S |
| **Nudge** (flèches, incrément lié au zoom) (§2) [dette juillet] | ✅ **livré (4.2)** — salve de flèches, `nudgeSelection` `main.ts:2926-2955`, `:14719` | — | — | — |
| Commit / Undo-redo 2-3 doigts (§2) | ✅ Valider ⏎ / Annuler Échap `index.html:5568-5574` | geste tactile 2/3 doigts spécifique non revérifié (probablement porté par le raccourci ⌘Z générique) | — | — |
| **Interpolation** NN/Bilinéaire/Bicubique (§8) | ✖ sans objet — moteur 100 % vectoriel, confirmé (aucune trace, cohérent avec juillet) | pertinent seulement pour de futurs calques image importés | — | — |

---

## Constats de l'atelier directement rattachés à cette zone

- **A9** (29/09, non corrigé) : lignes d'alignement fausses en sélection profonde —
  **confirmé et localisé précisément** ci-dessus (`main.ts:14412`, index racine au lieu
  de `indexFor(nd)`).
- **A3** (29/09) : vignette de calque vide en zoom profond — le code actuel
  (`layers.ts:1856-1858`, commentaire « Cadrage CONTENU (retour Reda) ») correspond
  déjà à la correction que Reda avait proposée (garder la dernière vignette au lieu de
  la vider) ; semble résolu mais aucun commit dédié « A3 » retrouvé pour le confirmer
  formellement — à vérifier au ressenti.
- **A34** (Ajustements réglés en unités MONDE au lieu d'unités ÉCRAN, dissous en zoom
  profond) : hors du périmètre strict Calques/Sélections/Transform (c'est un réglage de
  FX/Ajustements, `ajust.ts`), signalé ici pour mémoire seulement — probablement du
  ressort d'un autre auditeur.
