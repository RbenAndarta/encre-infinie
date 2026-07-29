# Comparatif de parité — Encre Infinie ↔ Procreate · Endless Paper · Illustrator

> **ÉTAT : audit de parité du 2026-07-28.** Trois audits parallèles ont
> confronté le CODE (`src/`, `index.html`, `main` à `231a083`) à trois
> références : le handbook Procreate (145 lignes auditées), Endless Paper
> 1.6.0 **+ l'app native 2.0.7** (74 lignes), Adobe Illustrator sur l'axe
> vectoriel (41 lignes). Tout « ✅ / 🔶 » est prouvé par une lecture de code,
> jamais par une doc. Le fichier garde son nom historique.
>
> Décision de cap (Reda, 2026-07-18) : mêmes interfaces, mêmes outils, mêmes
> réglages, même design — recréés avec NOS assets (jamais ceux de Savage).
> Sources : `docs/procreate-handbook/` (12 sections), `analyse-endlesspaper-app.md`,
> `analyse-zoom-endlesspaper.md`, les 3 analyses natives EP 2.0.7 (hors dépôt),
> helpx.adobe.com, `docs/plan-vagues.md`, `docs/recherche-procreate.md`.
>
> Statuts : ✅ fait · 🔶 partiel · ⬜ à faire · ✖ hors périmètre.
> Étiquettes de source : **[PC]** Procreate · **[EP]** Endless Paper ·
> **[AI]** Illustrator. Une ligne peut en porter plusieurs : les trois audits se
> recoupent souvent, et le recoupement est ici **fusionné en une seule rangée**.

**Déjà consigné ailleurs — pointé, jamais dupliqué ici :**
cutter livré, testé et **parqué** (branche `outil-cutter`, 6 commits non mergés,
`CLAUDE.md` § cap 2026-07-28) ; **dette du trio cutter + lasso + sélection**, ses
5 points chiffrés (`docs/plan-vagues.md` § vague 6) ; **2 arbitrages en attente de
Reda** (surligneur tranché : couture claire 1 264 px contre 155 ; teinte de
sélection quasi invisible sur opaque, 0,45 → 251/255) ; tests tactiles différés
(`docs/tests-tablette.md`) ; backlog V2 (dézoom profond multi-calques,
récupération forensique du trait perdu) ; leçons (`docs/lecons-erreurs.md`).

**Comptes des trois audits** (une même fonctionnalité peut être comptée dans
deux audits — les rangées ci-dessous, elles, sont dédoublonnées) :

| Audit | Lignes | oui | partiel | non | dont hors périmètre |
|---|---:|---:|---:|---:|---:|
| [PC] handbook Procreate | 145 | 28 | 31 | 86 | 9 |
| [EP] Endless Paper 1.6 + natif 2.0.7 | 74 | 23 | 12 | 39 | 3 (parité par absence) |
| [AI] Illustrator (axe vectoriel) | 41 | 4 | 7 | 21 | 6 (+3 arbitrages) |

**Trouvailles majeures des audits** (détaillées plus bas) : ① **aucun export,
d'aucun format**, alors que `CLAUDE.md` étape 6 annonce PNG + PDF vectoriel, et
un seul document sans sortie possible du navigateur ; ② l'inventaire EP du dépôt
décrit la **1.6.0** alors que l'app publiée est en **2.0.7** — 8 fonctionnalités
publiées absentes de tous nos plans ; ③ la **gomme par niveau de zoom**, seule
feature d'EP conçue *pour* le canvas infini, absente de toutes nos vagues ;
④ les **bookmarks** (0 ligne de code) dépendent d'une décision de précision à
prendre AVANT de coder ; ⑤ côté Illustrator, ce qui manque n'est pas le Knife
(= notre cutter) mais les **Ciseaux**, le **Join** et l'**Arrange**, tous trois
posés sur des fondations déjà payées.

---

## 1. Tableau de parité par zone

Colonnes : ce qui est attendu · l'état réel avec sa preuve · le manque précis ·
la vague cible (conforme à `docs/plan-vagues.md` — aucune vague n'est inventée).

### 1.1 Interface, gestes & entrée

| Attendu | État + preuve | Manque précis | Vague |
|---|---|---|---|
| 3 blocs (peinture ↗, sidebar, édition ↖), artwork plein cadre [PC] | ✅ `index.html:766-802`, `index.html:803-820` | — | — |
| Thème charbon + accent bleu [PC] | ✅ `index.html:12-24` (`--charbon`, `--accent:#2f6ee0`) | — | — |
| Sidebar : Taille / Modify (pipette) / Opacité [PC] | ✅ `index.html:805-807` ; `tools.ts:205-224` | **mode précision** (éloigner le doigt = incréments fins) — trait TRANSVERSE du handbook, sur tous les curseurs — et saisie numérique | 4 |
| Undo/Redo, maintien = rafale [PC][EP] | ✅ `tools.ts:227-250` (350 ms puis 90 ms) ; `history.ts:15` illimité (> 250 de Procreate) | Rapid Undo Delay réglable (350 ms en dur `tools.ts:242`) | 10 |
| Tap 2 doigts = undo / 3 doigts = redo [PC][EP] | ✅ `nav.ts:145-158` (< 350 ms, hors geste) | EP spécifie « double-tap », nous « tap bref » — divergence à re-confirmer avec Reda | 4 |
| Scrub 3 doigts = vider le calque [PC] | ⬜ `nav.ts` ne mesure que `tapMax` | détection de va-et-vient | 4 |
| Tap 4 doigts = plein écran sans UI [PC] | ⬜ | — | 10 |
| Swipe = masquer/révéler la barre, drawer étendu [EP] | ⬜ | — | 10 |
| QuickMenu radial 6 boutons + profils (59 actions) [PC] | ⬜ | tout | 4 |
| Menu Copy/Paste flottant (swipe 3 doigts bas, 6 actions) [PC] | ⬜ | Cut / Copy / Copy All / Duplicate / Cut&Paste / Paste | 6 |
| Raccourcis d'outils B/E/S/V/L/C [PC] | 🔶 `tools.ts:51-59` (p/b/t/h/e/v/s) ; `main.ts:3963-3964` (l, c) | `X` (swap couleur), `Espace` (QuickMenu), flèches = **nudge** [AI aussi] | 4 |
| `[` / `]` : taille ±5 %, ⌘ ±1 %, ⇧ ±10 % [PC] | ⬜ aucun handler `main.ts:3931-3981` | les 3 paliers | 4 |
| ⌘V / ⌘A / ⌘J / ⌘D / ⌘⌫ [PC][AI] | 🔶 ⌘C et ⌘X seulement, et seulement si une sélection existe `main.ts:3944-3956` ; Échap = désélectionner `main.ts:3977` | Paste, Select All, Duplicate, Deselect, Clear layer | 6 |
| Gestes du panneau Calques (pinch merge, swipes, 2 doigts = opacité / Alpha Lock / select contents) [PC] | 🔶 ⌘clic = secondaire `layerpanel.ts:794-810` ; opacité au curseur `:209` ; Alpha Lock au menu `:322` | pinch-to-merge, tous les swipes, tap-hold 2 doigts | 4 / 6 |
| Gesture Controls reconfigurables + détection de conflits [PC] | ⬜ | écran de configuration | 10 |
| Accessibilité (Color Cards, noms de couleurs, Dynamic Type, VoiceOver/ARIA, Feedback Sounds, Tap Assistance, Single Touch Companion) [PC] | ⬜ aucun attribut `aria-` dans `index.html` | tout | 10 |
| Pression du stylet [PC][EP] | ✅ `main.ts:2841`, `:2945-2949` ; `simulatePressure` hors stylet seulement `tools.ts:717` | — | — |
| Échantillons coalescés haute fréquence [EP] | ✅ `getCoalescedEvents` `main.ts:2942` | — | — |
| **Prédiction d'entrée** (échantillons prédits puis correction de fin de trait) [EP] | ⬜ aucun `getPredictedEvents` dans `src/` | ruban provisoire non prolongé : latence PERÇUE supérieure à EP sur mouvement rapide | 4 |
| Tilt / azimut du stylet [PC][EP] | ⬜ zéro `tiltX`/`tiltY`/`altitudeAngle` dans `src/` | lecture + mapping (Wacom de Reda) | 4 |
| Hover stylet → aperçu du trait [PC][EP] | ⬜ aucun handler hover sur le canvas | — | 4 |
| Toggle « dessiner au doigt » [EP] | ⬜ 1 doigt dessine toujours, 2+ = navigation (`nav.ts:167`) | option pour réserver le dessin au stylet (tablette) | 4 |
| Écran de diagnostic stylet (pression maximale) [EP] | 🔶 overlay debug touche `d` (`debug.ts:30`, `:84-88`) | capture prolongée, relevé de pression max, panneau utilisateur | 4 |
| Apple Pencil Pro : Squeeze + Barrel Roll [PC] | 🔶 matériel Apple — équivalent Wacom : rotation « twist » des pointer events | en option, avec le tilt | 4+ |
| Mode clair, sidebar gauche/droite, hauteur réglable, **mode gaucher** [PC][EP] | ⬜ `#sidebar { left: 8px }` en dur `index.html:120` ; pas de `prefers-color-scheme` | tout | 10 |
| Taille de barre d'outils, Touch Hotspots [EP] | ⬜ | — | 10 |
| i18n (Procreate : 19 langues) + panneau d'aide [PC] | ⬜ UI en FR en dur | FR d'abord, EN ensuite | 10 |
| Widget écran d'accueil / PWA [PC] | ✖ hors périmètre | — | — |

### 1.2 Caméra & canvas infini — [EP] la zone de référence

| Attendu | État + preuve | Manque précis | Vague |
|---|---|---|---|
| Canvas infini pan/zoom, échelle quasi illimitée | ✅ zoom composé f64 borné `1e-9…1e15` `camera.ts:13-14` + origine flottante `camera.ts:110-121` | — | — |
| Listener molette `{passive:false, capture:true}` + `preventDefault` | ✅ `nav.ts:38-66` | — | — |
| Normalisation `deltaMode` + correction par périphérique | ✅ `nav.ts:48-56` (LINE ×16, PAGE = viewH ; crans → ±100, trackpad ×0,625) | — | — |
| Facteur `1 − 0,0025·Δ` clampé [0,7 ; 1,3] | ✅ **MESURÉ bit pour bit** (audit 4.16) : cran −100 → ×1,25 ; +100 → ×0,75 ; LINE −3 → ×1,25 ; trackpad ctrl −5,2 → ×1,008125 ; −40,5 → ×1,063281 ; **3 crans → ×1,953125**, exactement la valeur de vérification de `analyse-zoom-endlesspaper.md` | — | — |
| Zoom vers le curseur + lissage exponentiel ~90 ms | ✅ **τ MESURÉ à 90,0 ms** (audit 4.16, par rapports de frames consécutives sur 11 pas : 0,83064 mesuré contre 0,83064 théorique) ; `preventDefault` sur les 3 crans, `document.documentElement` jamais mis à l'échelle | — | — |
| Pinch ancré au milieu des deux contacts | ✅ `nav.ts:133-141` | — | — |
| **Clamp du delta à ±120 par événement** — NOTRE ajout, absent d'EP | 🔶 **DIVERGENCE MESURÉE** (audit 4.16) : pincement trackpad rapide Δ=−200,5 → **×1,1875 chez nous contre ×1,313281 par la formule EP** ; Δ=+300,5 → **×0,8125 contre ×0,530469**. Justification d'origine (« pour lisser les souris à crans », `analyse-zoom-endlesspaper.md`) **ne s'applique pas au chemin où il agit** : sur le chemin à crans le delta est de toute façon écrasé par `Math.sign(dy)·100`, donc le clamp n'y fait RIEN ; il ne mord que sur le trackpad, où il n'était pas visé | le retirer rendrait le pincement rapide nettement plus vif (et surtout plus brutal au dézoom : ×0,53 contre ×0,81) — **c'est le zoom validé par Reda à l'étape 2**, donc question de GATE, pas correctif | **gate** |
| Clamp du FACTEUR [0,7 ; 1,3] | 🔶 **INATTEIGNABLE, mesuré** : le clamp de delta ci-dessus borne déjà le facteur à [0,8125 ; 1,1875] sur le chemin trackpad, et le chemin à crans ne produit que 0,75 ou 1,25 — les deux bornes sont donc mortes. Garde conservée telle quelle (elle redeviendrait vivante si le clamp de delta tombait) | — | — |
| Détection « souris à crans » vs trackpad | 🔶 la source **ne donne pas** la règle de détection d'EP (seulement l'effet : crans → ±100, trackpad → ×0,625). La nôtre : `deltaMode LINE`, ou `\|Δy\|≥100 && entier && Δx=0`. **Mesuré** : un défilement vertical trackpad rapide, ENTIER et à `Δx` exactement 0 (Δy=+120) est classé « cran » et **ZOOME au lieu de PANNER** (×0,75) ; le même geste avec `Δx=+4` panne correctement | régler la règle changerait quel geste zoome sur le trackpad, périphérique principal de Reda → **gate** | **gate** |
| Troisième profil de périphérique EP (≈ 100/90) | 🔶 EP a **trois** corrections (crans ±100, trackpad ×0,625, « autre profil » ≈ ×1,111) ; nous en avons deux. La règle qui SÉLECTIONNE ce troisième profil n'est pas dans la source — l'implémenter serait deviner | divergence assumée, faute de source | — |
| `deltaMode LINE` → pixels | 🔶 EP convertit par « la taille de ligne calculée » ; nous par **×16 fixe** (décision écrite dans `analyse-zoom-endlesspaper.md` § Décisions). Sans effet sur le zoom : LINE est de toute façon classé « cran », donc le delta est écrasé par `Math.sign` — **mesuré** : LINE −3 → ×1,25, identique à un cran de souris | divergence assumée, sans conséquence mesurable | — |
| **Inertie / momentum du pan** | ✅ **tranche 4.11** — glisse amortie exponentielle, τ=320 ms, vitesse EMA en px ÉCRAN/ms (`camera.ts` `startGlide`/`stopGlide`, intégration en tête d'`update` ; dérivée dans `nav.ts`). La source EP dit « momentum décrémenté image par image » sans le CHIFFRER : τ est donc une constante de ressenti à juger, pas un calibrage à égaler | — (τ = question de gate, cf. tests § tranche 11) | — |
| Rotation du canvas (pinch-twist) [PC] | ⬜ `nav.ts:118-138` = pan + échelle ; `camera.ts` sans angle — **EP ne la supporte pas non plus** | moteur (angle de caméra) + geste | 4 |
| Quick Pinch to Fit Screen [PC] | 🔶 **tranche 4.12a** — la FONCTION est là (`F`, action QuickMenu « ⤢ Ajuster ») : cadrage sur la bbox du DOCUMENT, calques visibles seuls, marge 5 %, et **re-taper rend la pose précédente au bit** (la « bascule » du handbook). Le GESTE de pincement rapide, lui, n'existe pas | le déclencheur tactile — le handbook autorise explicitement « sur desktop = molette + touches », et le juge n'a pas d'écran tactile | tablette |
| Thickness Lock (épaisseur indépendante du zoom) | ✅ moteur via `radiusScale` ; **affordance livrée en 4.12a** : bouton cadenas dans la sidebar, état actif mesuré AU RENDU, `aria-pressed`, setter unique partagé par la touche `k`, le bouton et le QuickMenu | reste ouvert : **doit-il survivre au rechargement ?** (aujourd'hui non — question posée à Reda, tests § tranche 12a) | **gate** |
| Brush scaling : Dynamic / Relative canvas / Relative screen [PC] | 🔶 le Thickness Lock ≈ un des trois modes | les 3 modes nommés + réglage utilisateur | 4 |
| Molette confisquée hors canvas [EP] | 🔶 garde `if (e.target !== surface) return`. **Mesuré (audit 4.16)** : molette sur la sidebar → zoom INCHANGÉ et `defaultPrevented` FAUX, donc défilement natif — EP, lui, confisque tout. Divergence **assumée** (retour Reda « simplifier le scroll dans la partie ») | à re-confirmer par Reda, ce n'est pas un bug | **gate** |
| Hiérarchie de repères spatiaux locaux (`centerMost`, profondeur 299) [EP] | 🔶 une seule origine flottante globale + rebase au seuil `1e12` `camera.ts:110-121` | plafond réel s'il faut du zoom vraiment illimité **et** des bookmarks ancrés — cf. §3 | hors vagues |
| Tuiles raster du champ lointain, LOD, quadtree | ✅ tuiles 512² Retina `tiles.ts:10` ; `chunkfield.ts`, `spatial.ts` | — | — |
| `Prune Tiles` / `Move Origin` (diagnostics natifs) | ✅ équivalents **automatiques** : LRU jamais appliquée au visible `tiles.ts:349` ; `rebaseIfNeeded` `camera.ts:110-121` | — | — |
| Budget GPU réglable [EP] | 🔶 budgets adaptatifs automatiques, non exposés | réglage utilisateur | 10 |

### 1.3 Brosses & Brush Studio

| Attendu | État + preuve | Manque précis | Vague |
|---|---|---|---|
| Les 4 brosses EP (Pen / Paint / Technical / Highlighter) [EP] | ✅ `tools.ts:31-34` ; Technical Pen = 13 tailles discrètes sans pression (`min 1 max 25 step 2`, `defPressure:false`) | — | — |
| Paint / Erase partageant une bibliothèque [PC] | 🔶 4 brosses + gomme, popover commun `tools.ts:187-198` ; Smudge absent (`index.html:791` `disabled`) | Smudge = chantier pixel | 4 / option |
| **Divergence mesurée** : Highlighter **ignore** la pression chez EP [EP] | ⬜ `tools.ts:34` : `defPressure:true, thinning:0.45` | 1 booléen — **quick win** | 4 |
| **Divergence mesurée** : Highlighter embouts droits **ou** arrondis [EP] | 🔶 embout `flat` **forcé** `tools.ts:169` ; l'arrondi existe déjà `tessellate.ts:31-32` | 1 bouton de bascule, le moteur sait déjà faire — **quick win** | 4 |
| Pen à 2 crans nommés (normal / titre) [EP] | 🔶 curseur continu `min 2 max 12 step 0,5` `tools.ts:31` | choix produit à assumer (notre curseur est un sur-ensemble) | 4 |
| Réglages par brosse : taille / opacité / pression / StreamLine / taper [PC][EP] | ✅ `tools.ts:93-102` (+ `eraserSettings` séparés) | **rien n'est persisté entre sessions** — aucune écriture localStorage/IDB des réglages | 4 |
| Mémoire de 4 presets taille/opacité par brosse [PC][EP] | ⬜ 1 seul jeu par brosse | repères sur le curseur | 4 |
| **Brush Studio** : 3 zones (attributs / curseurs / Drawing Pad live) [PC] | ⬜ un popover à 3 curseurs `tools.ts:280-288` | l'éditeur complet | 4 |
| Stroke Path : Spacing, Spacing Jitter, Jitter Lateral/Linear, Fall Off [PC] | ⬜ aucune occurrence `spacing`/`jitter` dans `src/` | les 5 réglages | 4 |
| Stabilization : StreamLine Amount [PC][AI = Fidelity du Pencil] | ✅ curseur « Lissage » `tools.ts:285-288`, câblé `main.ts:716` | — | — |
| StreamLine Pressure · Stabilization Amount · Motion Filtering Amount/Expression · Tip Attachment [PC] | ⬜ | 5 réglages | 4 |
| Taper : Size, Opacity, Pressure, Tip, Link Tip Sizes, Touch Taper, Classic [PC] | 🔶 taper FIXE par brosse `tools.ts:31-34` ; gomme forcée à 0 `tools.ts:40` | tous les curseurs, réglables | 4 |
| **Pressure Graph** (courbe 4 nœuds) + Pressure → Size/Opacity/Flow/Bleed [PC] | 🔶 pression → épaisseur seule, on/off, coefficient constant `tools.ts:341-356` | la courbe éditable, opacité, flow, bleed | 4 |
| Courbe de pression GLOBALE (préférence, 6 poignées) [PC] | ⬜ | courbe globale | 4 |
| Tilt Graph + Tilt → Opacity / Gradation / Bleed / Size [PC] | ⬜ | tout (dépend du tilt, §1.1) | 4 |
| Dynamics : Speed → Size/Opacity/Spacing, Jitter [PC] | ⬜ la vitesse n'alimente que la pression simulée | tout | 4 |
| **Color Dynamics** (jitter H/S/L par tampon ou par trait, Color Pressure/Tilt) [PC] | ⬜ | tout — dépend de Primary/Secondary (§1.6) | 4 |
| Properties : bornes Max/Min de taille ET d'opacité, Orient to Screen, Use Stamp Preview [PC] | 🔶 min/max de TAILLE en dur par brosse `tools.ts:31-34` | bornes réglables, bornes d'opacité, Orient to Screen | 4 |
| Cursor Outline (None / Contrast / Active) + hover [PC] | ⬜ le seul curseur dessiné est celui de la GOMME `main.ts:636` | contour de pointe pour les brosses | 4 |
| Preview de brosse (vignette de trait rendue à pression variable) [PC] | ⬜ la bibliothèque affiche un **emoji** `tools.ts:257` | vignette rendue | 4 |
| About this Brush / Reset Brush (métadonnées + point de restauration) [PC] | ⬜ | — | 4 |
| Bibliothèque : bibliothèques → sets → brosses, Recent (8) / Pinned, recherche, renommer/dupliquer/supprimer, icône de set [PC] | ⬜ 4 brosses en dur `tools.ts:30-35`, aucune notion de set | tout le chantier bibliothèque | 4 |
| Import / export (.brush / .brushset / .brushlibrary ; lecture .abr à l'étude) [PC] | ⬜ | format maison + drag-drop | 4 |
| Saisie numérique sur chaque curseur + panneau avancé [PC] | ⬜ `input[type=range]` seuls | — | 4 |
| Rendering par trait : 6 modes de glaze/blending, Flow ≠ Opacity, Wet Edges, Burnt Edges, blend par trait, Alpha Threshold, Luminance [PC] | ⬜ l'opacité de trait est un alpha simple `tools.ts:160-170` | Flow, blend par trait, alpha threshold | 4 / 8+ |
| Shape : source, Input Style, rotation, Scatter, Count, Flip, Roundness [PC] | 🔶 embout `round`/`flat` seulement `tools.ts:169` | tout le reste | 8+ |
| Grain (Texturized d'abord, puis source/Depth/Auto Repeat) [PC] | ⬜ | grain « Texturized » | 8+ |
| **Dual Brush** + Combine Mode [PC] | ⬜ | tout | 8+ |
| Wet Mix, grain « Moving », Materials 3D [PC] | ✖ hors périmètre assumé | — | — |

### 1.4 Gomme

| Attendu | État + preuve | Manque précis | Vague |
|---|---|---|---|
| Gomme = vraie brosse réglable, sensible à la pression [PC][EP] | ✅ `tools.ts:40`, `:99-109`, `:144-153` | pas de choix de FORME de pointe (une seule ronde) | 4 |
| Opacité de gomme (gommage partiel) [PC] | ⬜ curseur explicitement désactivé `tools.ts:418` (commentaire « vague 4.4 ») | soft eraser | 4 |
| Modes Pixel / Trait | ✅ `tools.ts:109`, boutons `tools.ts:317-335` — **au-delà d'EP** (vectoriel, valable à tout zoom) | — | — |
| **Effacement par calque choisi** ou « toutes les couches visibles » [EP] | 🔶 scopée au calque ACTIF seul `main.ts:45` | mode « toutes les couches visibles » + choix d'un autre calque | 6 |
| **Effacement par NIVEAU DE ZOOM** (Saturne / Humain / Bactérie / tous) [EP] | ⬜ aucune occurrence dans `src/` | la seule feature d'EP conçue *pour* le canvas infini : sans filtre d'échelle, gommer en vue globale détruit du micro-détail invisible. **Absente de toutes nos vagues** | **4 ou 6 — à trancher** (§3) |
| Gomme vectorielle qui remodèle et **referme** le tracé [AI] | ✖ divergence assumée (bande de profondeur qui masque, actée en 3B.1) | — | — |

### 1.5 Calques — manques résiduels

> Livré et validé : 26 blend modes (`blendmodes.ts:20-46`), Alpha Lock, Clipping,
> Solo, Fill Layer, Vider, Dupliquer, Fusionner vers le bas, Combiner vers le bas,
> Supprimer (`layerpanel.ts:312-340`), groupes (`layers.ts:57`, `:342-450`),
> Primary+Secondary (`layerpanel.ts:794-810`), fond de canvas, vignettes,
> drag de rangée avec fantôme. **Jusqu'à 64 calques `layers.ts:70` contre 4 chez EP.**

| Attendu | État + preuve | Manque précis | Vague |
|---|---|---|---|
| Panneau : vignettes live, +, visibilité, lettre de blend, actif bleu [PC][EP] | ✅ `layerpanel.ts` | — | — |
| Popover blend : les 4 groupes complets (~25 modes) + curseur d'opacité [PC] | ✅ **26 modes** `blendmodes.ts:20-46`, natifs `:48`, shader W3C `:51-72` ; popover par groupes `index.html:621-682` | — | — |
| Alpha Lock [PC] | ✅ `layerpanel.ts:322` ; `layers.ts:40` ; `main.ts:3559` | — | — |
| Vraie gomme pixel au sein du calque [PC] | ✅ `tools.ts:109`, boutons `:317-335` | — | — |
| Dupliquer / Fusionner vers le bas / Combiner vers le bas [PC] | ✅ `layerpanel.ts:313`, `:314`, `:317-321` | **pincer pour fusionner** (geste) reste ⬜ | 4 |
| Solo (press-hold) / Fill Layer / Vider [PC] | ✅ Solo `layerpanel.ts:330` ; Fill `:327` → `main.ts:2606` `fillLayer()` (2 sémantiques `main.ts:2596-2635`) ; Vider `:331` | sémantique « Fill sans Alpha Lock = la vue courante » à faire juger par Reda | — |
| Clipping Mask [PC] | ✅ (3C) `layers.ts:42` | — | — |
| Primary + Secondary (⌘clic), opérations en lot [PC] | ✅ (3C) `layerpanel.ts:794-810` | — | — |
| Groupes de calques (dossiers repliables) + collage multi-calques → groupe [PC] | ✅ **validé 3D, feu vert 2026-07-21** `layers.ts:57`, `:342-450`, menu `layerpanel.ts:361-367` | — | — |
| Fond de canvas / fond transparent [PC][EP] | ✅ (3B.2) rangée dédiée `layerpanel.ts:838-848` | — | — |
| Ordre fin par z-index d'objet + calque grossier [EP] | ✅ `order` découplé de l'`id` `types.ts:16-31`, `order.ts` — **confirmé empiriquement par l'app native** | — | — |
| **Verrou de calque** (cadenas d'édition, ≠ Alpha Lock) [PC][AI] | ⬜ `layers.ts:32-51` n'a **aucun** `locked` | flag + UI + garde. ⚠️ **Piège de vocabulaire** : `StrokeRec.locked` (`types.ts:43`) est le verrou d'ÉPAISSEUR, `alphaLock` est autre chose → nommer le nouveau champ autrement (leçon n°11 bis) | **6** (était rangé en 3D, close sans lui) |
| Layer Mask (niveaux de gris, peignable) [PC] | ⬜ seul le Clipping Mask existe | sous-système « encre de masque » — usage couvert à ~90 % par Clipping + Alpha Lock, désormais tous deux livrés | 6 |
| Select Layer Contents (sélectionner l'alpha) [PC] | ⬜ | — | 6 |
| Layer Select (toucher le canvas pour choisir le calque) [PC] | ⬜ | hit-test → calque ; corollaire du clic-sélection (§1.6) | 6 |
| Menu Layers en lot : Select All / Deselect All / Merge / Share [PC] | 🔶 Grouper `layerpanel.ts:166`, Supprimer en lot `:332-339` | Select All, Deselect All, Merge en lot, Share | 6 |
| Invert (couleurs du calque) [PC] | ⬜ | shader de recoloration | 9 |
| Reference layer + ColorDrop borné [PC] | ⬜ | avec le remplissage | 5 |
| Calque privé (hors exports / time-lapse) [PC] | ⬜ | flag + respect à l'export | 7 |
| Share Layers (PNG en lot, PDF multi-pages) [PC] | ⬜ | tout | 7 |

### 1.6 Couleurs

| Attendu | État + preuve | Manque précis | Vague |
|---|---|---|---|
| Classic : carré S/B + curseur de teinte + hex [PC] | 🔶 `palette.ts:139-158` (canvas S/V, `hueInput`, `hexInput`) | les 3 curseurs HSB distincts | 5 |
| Panneau à 5 onglets (Disc / Classic / Harmony / Value / Palettes) [PC] | ⬜ un seul sélecteur, sans onglets `palette.ts:132-158` | l'architecture à onglets | 5 |
| **Roue chromatique 119 couleurs** — mode PAR DÉFAUT d'EP [EP] / Disc Procreate (anneau Hue + disque S/B, zoom au pincement, snapping double-tap) [PC] | ⬜ aucun composant roue dans `palette.ts` | le mode par défaut d'EP est absent | **5** |
| Harmony : 5 modes géométriques [PC] | ⬜ | tout (pur calcul, faible coût) | 5 |
| Value : HSB 0-360/0-100, RGB 0-255, hex synchronisé [PC] | 🔶 hex seul `palette.ts:229-236` | sliders HSB et RGB numériques | 5 |
| Carrés de comparaison **actuel / précédent** [EP] | ⬜ | — | 5 |
| 6 pastilles rapides + touches 1-6 [EP] | ✅ `palette.ts:8-15` | — | — |
| Palettes & swatches : vues Compact/Cards, noms de couleur, CRUD, réordonner, dupliquer, palettes MULTIPLES [PC][EP] | 🔶 6 pastilles fixes + ≤ 12 perso en localStorage `palette.ts:17`, `:238-248` | palettes multiples, vues, noms, réordonner, dupliquer, palette active, **4 palettes par défaut (une par brosse)** chez EP, restauration des défauts | 5 |
| Primary / Secondary + swap `X` + appui long | ⬜ une seule couleur courante `palette.ts:64` | 2e couleur — **prérequis des Color Dynamics** (§1.3) | 5 |
| History 10 couleurs + Clear [PC] | ⬜ | — | 5 |
| Pipette [PC][EP] | 🔶 alt+clic `main.ts:2708`, bouton Modify `index.html:806` | loupe à cercle scindé, touch-hold, bascule calque/composite | 5 |
| ColorDrop (glisser = remplir) + Threshold + Continue Filling [PC] | ⬜ | remplissage de région — cf. arbitrage B (§3) | 5 |
| SwatchDrop (glisser une swatch sur le canvas) [PC] | ⬜ | — | 5 |
| Recolor + Flood slider [PC] | ⬜ | — | 5 |
| Panneau couleur flottant / détachable [PC][EP] | ⬜ popover ancré `index.html #palette` | — | 5 |
| Palette depuis photo / fichier / caméra ; import-export .swatches / .ASE / .ACO [PC] | ⬜ | — | 5 |
| **6 thèmes de canvas nommés** (Whiteboard / Carbon / Chill / Warm / Chalkboard / Blueprint) — change le fond ET la palette par défaut, jamais les traits [EP] | 🔶 fond à couleur libre + damier `layers.ts:120`, `:551`, persisté `persist.ts:55` | ~6 entrées de table + un lien vers `COULEURS`. **Meilleur rapport parité/effort de l'audit EP** | **5** |
| Profils colorimétriques (Display P3) [PC] | ⬜ sRGB implicite | P3 en option ; CMYK/ICC ✖ | 10 |

### 1.7 Sélections, découpe & Transform

> Rappel : la **dette du trio cutter + lasso + sélection** et les **2 arbitrages
> en attente** sont consignés dans `docs/plan-vagues.md` § vague 6 — non répétés ici.

| Attendu | État + preuve | Manque précis | Vague |
|---|---|---|---|
| Lasso freehand + déplacement + suppression [PC][EP][AI] | ✅ `main.ts:1100-1107`, `selectByLasso` `main.ts:1366` (+ gomme transportée, écrêtage préservé — leçons 53-54) | — | — |
| Sélection PARTIELLE : découpe des traits à cheval [AI = Lasso Q] | ✅ **et c'est notre point fort** — découpe DIFFÉRÉE `main.ts:1502`, aperçu sans muter `main.ts:1440-1465` ; règle **non nulle** `pointInPoly` `main.ts:1130` | — | — |
| Copy & Paste → nouveau calque « De la sélection », Clear [PC] | ✅ `index.html:828-833`, `:839` ; ⌘C/⌘X `main.ts:3944-3956` ; ⌫ `main.ts:3973-3976` | Paste in Front / in Back [AI] = divergence Procreate assumée | — |
| Transform : 8 nœuds bleus + nœud vert de rotation, Uniform/Freeform, Flip H/V, Réinitialiser, crans 15° [PC][AI] | ✅ **validé 3E, feu vert 2026-07-22** `main.ts:2157-2178`, `:2295-2330`, flip `:2371`, reset `:2389`, crans `:2297`, signalétique `:2469-2477` | **nœud JAUNE** (rotation de boîte) — backlog 3E ; pas de sélecteur de mode explicite | 6 |
| **Clic = ce trait sélectionné** [AI Selection tool V] | ⬜ sur `main` (`hitTestHandle` `main.ts:2173` ne teste que les poignées d'une sélection déjà faite) — **le code EXISTE, testé par Reda, sur `outil-cutter:src/main.ts:1980`** | le sortir de la branche parquée : **prérequis de gestes de tout le reste de la vague 6** | **6** |
| **Select Behind** (⌘clic cyclique dans la pile) [AI] | ⬜ | à livrer **AVEC** le clic-sélection, jamais après : sur canvas dense, un clic qui ne descend pas se trompe une fois sur deux | 6 |
| 4 modes : Automatic (baguette + seuil), Freehand, Rectangle, Ellipse — + Polygonal par taps [PC][AI marquee] | 🔶 Freehand seul `tools.ts:11`, `index.html:780` | les 3 autres modes + le polygonal | 6 |
| Freehand : lever/reposer sans casser le chemin, fermeture par tap [PC] | ⬜ un lasso = un geste continu | reprise du tracé, point de fermeture | 6 |
| **Booléens de sélection Add / Remove / Intersect / Invert** [PC][AI Pathfinder transposé] | ⬜ `selectByLasso` commence par `clearSelection()` `main.ts:1367` : chaque geste repart de zéro | 3-4 boutons. ⚠️ **Aucune bibliothèque nécessaire** : ce sont des opérations d'ENSEMBLE sur `selected` + le clip de polyligne déjà écrit — **ne pas payer un portage Clipper2 pour ça** (cf. §3, arbitrage B) | 6 |
| **Sélection par attribut** (« tous les traits de cette couleur / cette brosse ») [AI Magic Wand / Select > Same] | ⬜ | un balayage de `strokes[]` — très rentable pour recolorer | 6 |
| ⌘A / ⇧⌘A scopés au calque actif [AI] | 🔶 désélection = Échap `main.ts:3977` | Select All | 6 |
| Feather [PC] | ⬜ | — | 6 |
| Save & Load + Reload Previous (tap-hold) [PC][AI] | ⬜ | stockage des chemins de masque | 6 |
| Color Fill de la sélection (toggle) [PC] | ⬜ | — | 6 |
| Hachures animées + Selection Mask Visibility (slider) [PC] | 🔶 frontière en pointillés PERSISTANTE `main.ts:2403-2412` | hachures sur le NON sélectionné, distinction visuelle avant/après validation, slider de translucidité — **et le fond du défaut de teinte déjà consigné** | 6 |
| Verrouiller / recentrer une sélection [EP] | 🔶 `locked` existe sur le trait (`types.ts:47`, mais = verrou d'ÉPAISSEUR) sans commande d'UI | 2 boutons dans la barre `index.html:828-839` | 6 |
| **Ciseaux : un clic = une coupure** [AI Scissors] | ⬜ `splitStroke` (`main.ts:815`) n'est appelé que par la découpe au lasso | un seul point de coupure = le cas dégénéré de la primitive existante. **Le meilleur rapport valeur/coût des trois audits** ; Illustrator sépare « trancher en travers » (Knife) de « scinder ICI » (Scissors), nous n'avons que le premier | **6** |
| Knife : coupe le long d'un tracé libre [AI] | 🔶 = **notre cutter**, livré et **parqué** (branche `outil-cutter`) | démerge en vague 6 avec sa dette chiffrée (`plan-vagues.md` § vague 6) | 6 |
| Knife + Alt = coupe en **ligne droite** [AI] | ⬜ le cutter ne lit aucun modificateur | quelques lignes (la polyligne devient 2 points) ; rachète beaucoup d'imprécision du geste à main levée | 6 |
| **Join : recoller deux morceaux** [AI ⌘J] | ⬜ `splitStroke` et `allocateSplitOrders` existent, **aucune primitive de fusion** | aujourd'hui une découpe ne se défait que par ⌘Z : un outil qui coupe sans outil qui recolle est une asymétrie que l'utilisateur paie | 6 |
| **Arrange** : Premier plan / Avancer / Reculer / Arrière-plan [AI] | ⬜ aucune commande d'empilement ; barre = Copier/Couper/Flip/Reset/Supprimer `index.html:827-840` | **la fondation est déjà payée** (`order` flottant découplé de l'`id`, `types.ts:16`, `order.ts`) et jamais exposée. Attention : un « Avancer » répété consomme des créneaux → dépend de la recompaction (§1.10) | 6 |
| **Grouper des TRAITS** (≠ groupes de CALQUES livrés en 3D) [AI ⌘G] | ⬜ | — | 6 |
| Isolation mode (ne travailler que sur ceci) [AI] | 🔶 Solo de CALQUE livré (3B.1) | rien au niveau objet | 6 |
| Distort (perspective 4 coins) + Shear [PC][AI] | ⬜ | homographie | 6 |
| Warp mesh + Advanced Mesh + front/middle/back par nœud [PC] | ⬜ | tout | 6 / 7+ |
| Rotate 45° · Fit to Screen [PC] | ⬜ | 2 boutons de barre | 6 |
| Snapping : lignes bleues (calques) / jaunes (canvas), sliders Distance et Velocity, verrou d'axe [PC] | ⬜ (les crans 15° existent, rattachés à Maj et non à *Magnetics*) | tout le sous-système | 6 |
| Saisie numérique de transformation (dimensions px, angle) [PC][AI] | 🔶 **lecture** d'angle temps réel `index.html #xform-angle`, `main.ts:383` | la saisie | 6 |
| Nudge au clavier (flèches, incrément lié au zoom, Maj = ×10) [PC][AI] | ⬜ | — | 4 |
| **Simplify** (décimer les points d'un trait, Douglas-Peucker) [AI] | ⬜ en tant qu'outil ; `smoothCenterline` (`tessellate.ts:172`) est une décimation interne au LOD, invisible et non persistante | utile pour la perf **et après une découpe** | 6 |
| **Smooth tool** (lisser un trait tremblé APRÈS coup) [AI] | ⬜ `streamline` est consommé à la pose `tools.ts:65` ; une fois `bakeRadius` appliqué, plus rien ne le rejoue `tessellate.ts:548` | cf. arbitrage C (§3) | 4 si retenu |
| **Width Tool** (éditer la largeur point par point, profils réutilisables) [AI] | ⬜ en tant qu'outil ; **structure présente** : `bakeRadius()` `tessellate.ts:346` produit déjà `(x, y, RAYON)` par point | cf. arbitrage A2 (§3) | 4 ou 6 |
| Picking GPU par passe hors écran [EP natif] | ⬜ hit-test CPU (bbox + point-dans-polygone `main.ts:1124`) | choix d'archi divergent ; devient limitant si la sélection doit être exacte au pixel sur 1 M de traits | 6 (à évaluer) |
| Interpolation NN / Bilinéaire / Bicubique [PC] | ✖ sans objet en vectoriel | à revoir avec l'import d'images | 7 |
| Live Paint / Shape Builder / Pathfinder de GÉOMÉTRIE, tracés fermés, Divide Objects Below, Offset Path [AI] | ⬜ | pas de faces remplies dans notre modèle — cf. arbitrage B (§3) | hors vagues |
| Direct Selection / ancres / poignées [AI] | ⬜ `points: Float32Array` de triplets, ni ancres ni poignées | cf. arbitrage A (§3) | hors vagues |

### 1.8 Actions, Galerie, format natif & exports

| Attendu | État + preuve | Manque précis | Vague |
|---|---|---|---|
| Menu Actions (hub à onglets) [PC] | ⬜ bouton présent mais **`disabled`** `index.html:774` | le hub entier | 7 / 10 |
| **Galerie / multi-document** (grille, Stacks, sélection en lot, preview, renommer, tris) [PC][EP] | ⬜ bouton **`disabled`** `index.html:772` ; un seul store `strokes` sans identifiant de document `persist.ts:63-67` | tout le travail de Reda vit dans **UN seul document** | **7** |
| Revisions (canvas liés par un ancêtre, révision active étoilée) [EP] | ⬜ | — | 7 |
| Custom Canvas (presets, dimensions, unités, DPI, profil, fond) [PC][EP] | ⬜ | adapté au canvas infini = cadre d'export | 7 |
| Insert file / photo / caméra + drag-drop ; manipulation (move/pinch/rotate), snapping 45°, menu image, Transparency Aware Picking [PC][EP] | ⬜ aucun `drop`/`DataTransfer` dans `src/` | l'import d'images en calque et sa manipulation | 7 |
| **Import PDF multi-pages → calques, et annotation** [PC][EP 2.0] | ⬜ | — | 7 |
| **Exports PNG / JPEG / PDF vectoriel / SVG** + crop, ratios, DPI, fond transparent, validation RAM [PC][EP] | ⬜ **aucun code d'export dans `src/`** (0 `toBlob`/`download`) | `CLAUDE.md` étape 6 annonce PNG **et** PDF vectoriel : rien n'existe. Notre géométrie est déjà vectorielle → le PDF est faisable | **7 — priorité n°1 des audits** |
| **Format natif / archive** (export + import d'un fichier) [PC][EP `.epa`] | 🔶 IndexedDB versionné `v:3` avec `order` et `layerId` `persist.ts:15-31`, caméra + calques + groupes + fond en meta `:110-113` | **aucun fichier exportable/importable** : la persistance est locale, ce n'est pas un format d'échange → aujourd'hui **rien ne sort du navigateur** | **7** |
| Interop PSD [PC] | ⬜ | à l'ÉTUDE : l'export rasterise nos calques, l'import crée des calques image | 7+ |
| Partage de calques (PNG en lot, PDF pages) [PC] | ⬜ | — | 7 |
| Crop & Resize, Flip Canvas H/V [PC] | ⬜ le flip n'existe que pour la SÉLECTION `main.ts:2371` | — | 7 |
| Reference companion (fenêtre flottante Canvas/Image + pipette) [PC] | ⬜ | ✖ pour l'onglet caméra/FacePaint | 7 |
| Time-lapse (enregistrement, replay, export) [PC] | ⬜ | replay WebM depuis l'historique | 10 |
| Canvas Information / onglet Information (dimensions, compteurs, « ink samples », équivalence m²/A4, version, copie diagnostic) [PC][EP] | 🔶 overlay DEBUG touche `d` + `__encre.state()` / `perf()` `main.ts:3984-4030` | outils de **développeur**, pas de panneau utilisateur | 10 |
| Préférences (Dark/Light, main G/D, brush scaling, Brush Cursor, sidebar, Rapid Undo Delay, Selection Mask Visibility, Gesture Controls) [PC] | ⬜ | l'écran de préférences | 10 |
| Aide (raccourcis, lien manuel, à-propos) [PC] | ⬜ | — | 10 |

### 1.9 Bookmarks, présentations & navigation spatiale — [EP] zéro ligne de code

| Attendu | État + preuve | Manque précis | Vague |
|---|---|---|---|
| **Bookmarks** (viewport exact : position + zoom) | ⬜ 0 occurrence de `bookmark`/`signet` dans `src/` et `index.html` | rien, pas même l'amorce — mais la caméra est déjà persistée (`persist.ts:110`), le socle existe | **7** (séquencement à arbitrer, §3) |
| Création rapide (bouton + / long-press) | ⬜ | — | 7 |
| Dossiers imbriquables, tris manuel/titre/date/type | ⬜ | — | 7 |
| Bookmarks prédéfinis 🐣 Origin / 🏠 Session / 🌍 Global View, verrouillés, distinction `virtual` vs persisté | ⬜ | spec **gratuite** offerte par l'analyse dynamique native | 7 |
| Long-press : Rename / Copy Title / Delete / Move / Recenter / Copy Internal Link / Export as PDF | ⬜ | — | 7 |
| Internal Links (rouvrir le canvas à un bookmark) | ⬜ | équivalent web trivial et supérieur : `#hash` d'URL | 7 |
| **Ancrage à un repère local** (`centerMost` + `visibleBounds`) | ⬜ | notre caméra est en monde f64 + origine flottante : un bookmark naïf `(x, y, zoom)` **perdra sa précision** à zoom extrême. Contrainte de conception à intégrer **avant** d'écrire la feature | 7 (§3) |
| Présentations (slides = bookmarks d'un dossier), cadre 16:9, annotations privées hors cadre, timer, clicker, annotation en direct | ⬜ | dépend entièrement des bookmarks | 7+ |
| Page Assist (page = calque, fond verrouillé, Next/Prev, Page Options) [PC] | 🔶 fond de CANVAS global (rangée `layerpanel.ts:838-848`) mais ce n'est pas une page verrouillée | la notion de page ; les groupes de calques existent déjà | 7 |
| Export PDF multi-pages (1 bookmark = 1 page) [PC][EP] | ⬜ | dépend des bookmarks + du moteur PDF | 7 |

### 1.10 Moteur, données & robustesse

| Attendu | État + preuve | Manque précis | Vague |
|---|---|---|---|
| Rendu vectoriel net à tout zoom, millions de traits [EP Fractile] | ✅ WebGL/PixiJS, monde f64, chunks + LOD, bancs 500k/1M | 120 fps opportuniste ; EP natif mesuré à 60 fps sur l'iPad testé → notre cible est honnête | — |
| Sauvegarde automatique | ✅ **dépasse EP** : débounce 800 ms hors chemin chaud `persist.ts:215` (EP : « toutes les quelques minutes ») | — | — |
| Format versionné + migration ascendante | ✅ `v: 1 \| 2 \| 3` avec défauts explicites `persist.ts:18`, `:21-31` | — | — |
| **Écriture vérifiée multi-étapes** (ne remplacer une sauvegarde valide qu'APRÈS succès de la nouvelle) [EP] | ⬜ écriture directe dans le store `persist.ts:228-248` | une écriture interrompue peut corrompre l'unique document ; **la leçon n°36 a déjà coûté un trait à Reda**. Filet manquant | **7 — ou plus tôt** |
| **`Compress ZIndexes`** (recompaction des ordres) [EP natif][AI corollaire d'Arrange] | ⬜ prévue, non écrite : « les `order` ne se recompactent JAMAIS tout seuls » `main.ts:147-151` ; seuil instrumenté (`plancherOrdre` `main.ts:4004-4005`) | plancher ~1,2 M d'unités d'`order` : dette latente. La sonde existe, pas la routine — **prérequis d'un Arrange répété et de la découpe** | **6** |
| `Fix Broken ZIndexes` / réparation d'invariants au chargement [EP natif] | ⬜ au-delà de la compaction d'ids `main.ts:3004` | — | 7 |
| Journal d'événements persistant (`Record Events`, `lastSavedLogOffset`) [EP natif] | 🔶 historique undo/redo **en mémoire seule** `history.ts:15` | l'undo ne survit pas à un rechargement — EP non plus (parité de fait), mais le journal est ce qui rend l'autosave incrémental | 7 |
| Booléens de chemins (Clipper2) [EP natif][AI] | ⬜ clip de polyligne maison | **déjà consigné** (`plan-vagues.md` § vague 6, Clipper2 candidat) — voir arbitrage B : ne le payer que pour les RÉGIONS | 6 |
| **Outil de remplissage / pot de peinture** (région délimitée par des traits) [EP 2.0][AI Live Paint] | ⬜ `fillLayer` `main.ts:2606` remplit un CALQUE entier, pas une région | détection de contour fermé — cf. arbitrage B (§3) | hors vagues |
| **Ruler Snap** (les traits s'accrochent aux traits existants, toggle dans les réglages) [EP] | ⬜ aucun snapping aux extrémités | l'index spatial (`spatial.ts`) rend la requête de voisinage triviale : il ne manque que l'accrochage. **REPORTÉ DE LA VAGUE 4 À LA VAGUE 6 (tranche 15, 2026-07-29)** — deux raisons de fond, à confirmer par Reda : (a) c'est le MÊME sous-système que la rangée « Snapping / Magnetics » du §1.7, déjà rangée en vague 6 (« tout le sous-système ») ; les livrer à deux vagues d'écart, ce serait deux mécanismes d'accrochage concurrents, donc deux vérités ; (b) accrocher le PREMIER point au posé DÉPLACE l'encre sous la pointe — la seule chose que la règle n°1 du projet refuse — ce qui en fait un arbitrage de ressenti, pas une tranche de balayage. Contrairement au scrub, Reda PEUT le juger (c'est un geste stylet) | **6** |
| Règle / mode ligne droite (tap = mode, maintien = temporaire) [EP] | 🔶 QuickShape : maintien en **fin** de geste → ligne/ellipse parfaite `main.ts:2684`, `quickshape.ts` | pas de **mode** persistant, pas de modificateur maintenu en **début** de geste | 4 |
| QuickShape étendu [PC] | 🔶 ligne + ellipse, ajustement taille/aspect/rotation pendant le maintien `main.ts:2914-2937` | arcs, polylignes, triangles, quadrilatères ; contrainte 2e doigt ; crans 15° ; **mode Edit Shape à nœuds** | 4 / 8 |
| 100 % local, aucune analytique | ✅ **dépasse EP** : IndexedDB seul, aucun appel réseau (EP contacte `user.endlesspaper.app` au lancement) | — | — |

### 1.11 Texte, guides & Adjustments

| Attendu | État + preuve | Manque précis | Vague |
|---|---|---|---|
| Texte vectoriel éditable + Edit Style (Font/Style/Design/Attributes) + 6 curseurs Design + import de polices + Rasterize [PC] | ⬜ aucun code texte dans `src/` — **EP ne supporte pas non plus la saisie de texte** (dépassement assumé) | tout ; Kerning-par-paire et Baseline exigent un rendu glyphe par glyphe | 8 |
| Guides : **Symétrie** V / H / Quadrant / Radial (8 segments) + Rotational distinct [PC] | ⬜ | **meilleur rapport valeur/effort de la vague** : répliques vectorielles temps réel | 8 |
| Grille 2D, isométrique, Perspective 1-3 points, Drawing Assist par calque + badge | ⬜ | avec l'éditeur de guide commun (couleur/opacité/épaisseur/Reset) | 8 |
| Adaptive Bullets (grille bullet-journal réglable, rendue au GPU donc à l'échelle du zoom) [EP] | ⬜ | — | 8 |
| Adjustments : menu complet (4 outils couleur + 11 filtres) [PC] | ⬜ bouton présent mais **`disabled`** `index.html:777` | tout | 9 |
| HSB · Color Balance · Curves + histogramme · Gradient Map · Recolor [PC] | ⬜ | prioritaires (shaders simples, non destructifs) | 9 |
| Blur (Gaussian/Motion/Perspective), Sharpen, Noise, Bloom, Glitch, Halftone, Chromatic Aberration [PC] | ⬜ | — | 9 |
| Deux modes d'application : Layer entier **ou** Pencil (peindre l'effet localement) [PC] | ⬜ | différenciant | 9 |
| Preview / Apply / Reset / Cancel + « glisser = valeur % » [PC] | ⬜ | workflow non destructif | 9 |
| Liquify (6 modes + Reconstruct) · Clone [PC] | ⬜ | displacement map / échantillonnage raster | 9+ |

---

## 2. Les vagues, dans l'ordre

| Vague | Contenu | Sortie pour Reda |
|---|---|---|
| **3B — Calques Procreate** ✅ | gomme pixel, Alpha Lock, dupliquer/merge/Solo/Fill/Clear, 26 blends, fond de canvas | validée 2026-07-19 |
| **3C — Calques avancés** ✅ | Clipping Mask, Primary/Secondary + lots, Cut/Copy→calque, Fill Layer | validée 2026-07-20 |
| **3D — Groupes** ✅ | dossiers repliables (œil, drag, renommage), collage multi-calques → groupe, Combine Down | validée 2026-07-21 (le Layer Lock n'a PAS été fait → reventilé en vague 6) |
| **3E — Transform de sélection** ✅ | poignées échelle/rotation, Flip H/V, crans 15°, Réinitialiser | validée 2026-07-22 |
| **4 — Sensation & entrée pro** | Brush Studio (3 zones + Drawing Pad), Pressure Graph + courbe globale, tilt/azimut, prédiction d'entrée, Dynamics + Color Dynamics, Stabilization/Motion Filtering, taper réglable, bibliothèque de brosses (sets, 4 presets, persistance), gomme (opacité, forme), inertie du pan, rotation canvas + fit, indicateur Thickness Lock, QuickMenu radial, raccourcis complets + nudge, scrub-clear, Ruler Snap, divergences EP mesurées | la qualité de trait Procreate (tes flèches roses) + la sensation EP |
| **5 — Couleurs avancées** | Disc/roue 119, Harmony, Value, History + Primary/Secondary + X, ColorDrop + Reference layer, panneau détachable, Cards/noms, palettes multiples, **6 thèmes de canvas EP** | le système couleur complet |
| **6 — Sélections & Transform pro** | clic-sélection + Select Behind, 4 modes + booléens de SÉLECTION, Feather, hachures, Ciseaux, cutter démergé + coupe droite, **Join**, **Arrange**, verrou de calque, sélection par attribut, Simplify, Distort, snapping, Layer Mask, `Compress ZIndexes`, gomme multi-calques — **et la dette du trio** (`plan-vagues.md` § vague 6) | manipulation pro |
| **7 — Galerie, format natif & exports** | **exports PNG/JPEG/PDF vectoriel/SVG**, format natif export/import, écriture vérifiée, Galerie multi-document + révisions, import images + PDF, **bookmarks + dossiers**, Page Assist, crop/resize | des œuvres qui entrent et sortent du navigateur |
| **8 — Texte & guides** | Symétrie d'abord, grilles/perspective/Drawing Assist, Adaptive Bullets, texte vectoriel + polices ; premiers grains de brosse, Shape, Dual Brush | outils de construction |
| **9 — Adjustments** | corrections couleur (HSB/Balance/Curves/Gradient Map) puis effets (Blur/Bloom/Halftone/Glitch), Invert de calque, mode Pencil, Liquify ensuite | post-traitement |
| **10 — Polish & préférences** | mode clair, mode gaucher, sidebar configurable, Gesture Controls + conflits, plein écran 4 doigts, accessibilité, time-lapse, Canvas Information, i18n, aide, Rapid Undo Delay | la finition Procreate |

## 2bis. Items fins déjà consignés (croisement handbook officiel, 2026-07-20)

| Item officiel | Décision | Vague |
|---|---|---|
| Actions > Help (Help Center, communauté, migration de brosses) | ⬜ adapté : panneau « Aide » (raccourcis, lien manuel, à-propos) | 10 |
| Advanced Settings (orientation mémorisée, fit options, simplified undos, permissions) | ⬜ versés aux préférences | 10 |
| Bibliothèque : format `.brushlibrary`, Brush Search globale, icône/emoji de set | ⬜ versés au chantier bibliothèque | 4 |
| Reference companion : FacePaint / vidéo / fond caméra | ✖ hors périmètre (webcam AR) — l'onglet Image reste | 7 |
| Gallery : renommer un Stack, rotation 2 doigts de l'aperçu | ⬜ versés à la vague Gallery | 7 |

---

## 3. Hors vagues — à arbitrer avec Reda

Rien ci-dessous n'est planifié : ce sont des décisions de produit ou de
séquencement. **Aucune nouvelle vague n'est créée** — chaque item indique la
vague qui l'accueillerait si Reda le retient.

**A. Édition d'un trait posé — la question qui commande le reste** [AI].
Aujourd'hui un trait n'est plus modifiable que par découpe, transform ou gomme.
Trois positions cohérentes :
- **A1 — on n'édite jamais** (position actuelle, par défaut) : cohérent avec
  « dessin à main levée », coût nul.
- **A2 — on édite la LARGEUR, pas la forme** (recommandation de l'audit) :
  poignées de Width Tool sur le ruban, en s'appuyant sur `bakeRadius()`
  (`tessellate.ts:346`) qui porte déjà un rayon par point. Seul chemin qui donne
  un vrai pouvoir d'édition sans seconde représentation de tracé. → vague 4 ou 6.
- **A3 — vraies ancres bézier** : seconde représentation, conversion
  polyligne↔bézier, undo, persistance, LOD. Chantier de la taille de
  moteur-ordre, pas une tranche. À n'ouvrir que si Reda le demande nommément.

**B. Remplissage de RÉGION — à ouvrir ou à rayer, pas à laisser flotter**
[EP 2.0 bucket][AI Live Paint / Shape Builder]. « Colorier entre mes traits »
sans jamais rien fermer à la main. **C'est le seul besoin qui exige vraiment
Clipper2** — les booléens de SÉLECTION (§1.7) n'en ont aucun besoin, et
confondre les deux ferait payer un portage WASM pour rien. Question à poser
telle quelle : *veux-tu pouvoir remplir la zone délimitée par tes traits ?* Si
oui = chantier à part entière (détection de régions + invalidation quand un trait
bouge) ; si non, on raye Live Paint, Shape Builder, Pathfinder-géométrie, tracés
fermés et ColorDrop du radar pour de bon.

**C. Lisser / simplifier APRÈS coup** [AI Smooth tool]. Notre lissage n'existe
qu'à la pose. Un « lisser ce trait » d'après-coup change l'apparence d'un trait
déjà validé par l'œil → ça se gate au ressenti, pas au banc. Question : est-ce un
manque ressenti, ou redessiner est-il plus rapide que corriger ? Si c'est un
manque → vague 4 (avec la sensation), pas 6.

**D. Gomme par NIVEAU DE ZOOM** [EP] (§1.4). La seule feature d'EP conçue *pour*
le canvas infini, absente de toutes nos vagues. Sans filtre d'échelle, gommer en
vue globale détruit du micro-détail invisible à l'écran. → vague **4** (sensation
de la gomme) ou **6** (avec la refonte gomme/sélection) — à trancher.

**E. Séquencement des BOOKMARKS** [EP] (§1.9). Rangés en vague 7, mais c'est la
fonctionnalité la plus identitaire d'EP (412 bookmarks dans le seul canvas natif
analysé) et la seule qui rende un canvas infini navigable. Surtout : leur
ancrage doit être décidé **avant** de coder (un bookmark naïf `(x, y, zoom)`
perd sa précision à zoom extrême). Les tirer plus tôt, ou accepter la dette ?

**F. Périmètre des nouveautés EP 2.0.7** — publiées, absentes de tous nos plans.
Chacune est rattachable à une vague existante si retenue :
- **Vectorisation d'image** (VTracer : couleurs, détail, fermeture, inflation,
  simplification) — le pont raster→vectoriel d'EP 2.0. → vague 7.
- **Export vidéo à zoom automatique** (caméra animée entre bookmarks) — ce n'est
  PAS le time-lapse de la vague 10. → vague 7+, dépend des bookmarks.
- **Vidéo et liens Web comme objets du canvas** (« liens attachés au contenu »).
  → vague 7+.
- **Publication Web Experience (WebXP)** : pyramide de tuiles AVIF + index de
  navigation. Ironie utile — **nous sommes déjà web** et nos tuiles (`tiles.ts`)
  sont exactement la brique dont EP a besoin pour publier. À noter comme atout,
  hors périmètre V1 tant qu'il n'y a pas d'hébergement.
- **Galerie publique / Exhibit / Live Broadcast** : exigent un service hébergé.
  ✖ hors périmètre V1.

**G. Hiérarchie de repères spatiaux locaux** [EP] (§1.2). Notre origine flottante
unique tient jusqu'à ~10^12 ; EP atteint la profondeur 299 dans son arbre.
Suffisant aujourd'hui, plafond réel s'il faut du zoom vraiment illimité **et**
des bookmarks ancrés (lié à E). À surveiller, pas à coder maintenant.

**H. Rappel — les 2 arbitrages DÉJÀ en attente** (`plan-vagues.md` § vague 6),
à trancher dans la même conversation car ils touchent le même trio : le
**surligneur tranché** (couture claire, 1 264 px contre 155) et la **teinte de
sélection quasi invisible sur encre opaque** (0,45 → 251/255). ⚠️ Le second est
un **prérequis du clic-sélection** (§1.7) : un clic dont on ne VOIT pas le
résultat reproduit exactement le défaut du cutter muet (leçon n°64).

---

## 4. Hors périmètre V1 (documenté, assumé)

Smudge/estompe (chantier pixel — option après la vague 4 si le ressenti le
réclame), Wet Mix, grain « Moving », Materials/peinture 3D, Animation (Assist,
onion skin), Scribble/hover/squeeze Apple Pencil (matériel), widgets iPadOS,
PWA, CMYK/ICC, FacePaint et fond caméra, Path Eraser et Join tool d'Illustrator
(usage de dessin technique), Average et Reshape (supposent des ancres),
compound shapes non destructives. Côté EP : compte, abonnement et paywall
(choix produit : gratuit et local), Live Broadcast, galerie publique hébergée.

## 5. Déjà au-delà des trois références

- **Canvas infini** : zoom ×10^12, origine flottante, moteur « millions de
  traits » (bancs 500k/1M), tuiles + LOD + quadtree.
- **Contre Procreate** : undo illimité (`history.ts:15`) vs 250 états ;
  Thickness Lock ; QuickShape éditable au maintien ; découpe DIFFÉRÉE
  (sélection qui ne mute pas le document) ; `order` découplé de l'`id`.
- **Contre Endless Paper** : 64 calques créables vs 4 fixes, **plus** blend
  modes, groupes, écrêtage et Alpha Lock (tous absents d'EP) ; gomme pixel
  **vectorielle** valable à tout zoom ; lasso + transformation ; sélecteur
  HSB/hex ; raccourcis clavier (EP n'a pas de clavier) ; autosave à 800 ms
  contre « quelques minutes » ; 100 % local, sans compte ni appel réseau.
- **Contre Illustrator** : la **largeur par point** (`bakeRadius`) est
  structurellement un profil de largeur déjà cuit ; la règle **non nulle** du
  `pointInPoly` est plus robuste au geste à main levée que le pair-impair ;
  `Prune Tiles` et `Move Origin` sont automatiques chez nous.
