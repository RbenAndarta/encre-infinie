# Parité Procreate ↔ Encre Infinie — Interface & gestes, Galerie, Actions

Audité le 2026-09-30 sur `vague10-theme`, par lecture de code (lecture seule, aucune
exécution). Sources Procreate : `docs/procreate-handbook/interface-gestures.md`,
`gallery.md`, `actions.md` (lues en entier). Le comparatif de juillet
(`docs/comparatif-procreate.md` §1.1/§1.8) est daté : les vagues 7 et 10 (export,
galerie multi-document, thème, gestes configurables, hub Actions) ont eu lieu depuis
et changent radicalement le tableau, notamment sur Galerie/Actions qui étaient
presque entièrement `⬜` en juillet et sont aujourd'hui très largement couverts.

## Résumé

1. **Au niveau** : hub Actions à onglets (Partager/Préférences/Information/Aide), QuickMenu radial 6 secteurs personnalisable et persisté, gestes configurables (taps 2-5 doigts + scrub + détection de conflit), 4 modes d'apparence (dont « suivre le papier », au-delà de Procreate), gaucher/droitier, ARIA correcte sur le chrome (dialogs, tablist, live regions), taille de texte + nom de couleur annoncé, export PNG/JPEG/SVG/PDF + format natif `.encre` avec copie de secours automatique, galerie multi-document avec vignette/renommage/duplication/suppression à double confirmation.
2. **Le bouton Galerie `disabled` du vieux comparatif est un FAUX SIGNAL aujourd'hui** : c'est l'état HTML par défaut avant chargement JS (`index.html:4293`), et `installGalerie()` l'active au runtime (`galerie.ts:1411`) — la galerie est pleinement fonctionnelle.
3. **5 manques qui pèsent le plus pour un artiste** : (a) aucun import d'image comme VRAI calque — seulement une référence de décalquage hors document ; (b) galerie plate, sans dossiers/Stacks, sans sélection multiple ni actions en lot, sans mode « aperçu sans ouvrir » ; (c) aucun presse-papiers réel (`⌘V` dit « rien à coller », pas de Copy All, pas de Paste) ; (d) pas de Flip Horizontal/Vertical du canvas ENTIER (seulement sur une sélection) ; (e) pas d'interop PSD à l'export/import.
4. **Incohérences UI/UX** déjà consignées dans `docs/atelier/ux.md` (U1-U14, Échap incohérent, raccourcis actifs pendant la saisie de texte, barre de sélection qui recouvre le dessin) — non redupliquées ici, elles s'appliquent telles quelles à cette zone.

---

## 1. Interface & gestes (source : `interface-gestures.md`)

### 1.1 Structure, thème, sidebar

| Procreate (§) | Encre aujourd'hui | Ce qui manque | Priorité | Effort |
|---|---|---|---|---|
| 3 blocs peinture/sidebar/édition, canvas plein cadre (§1 Interface) | ✅ barre d'outils + `#sidebar` `index.html:4358-4436`, canvas plein écran | disposition en barre verticale unique plutôt que 3 coins ; sans conséquence ressentie | P2 | S |
| Sidebar Taille / Modify (pipette) / Opacité + Undo/Redo, maintien = rafale (§1) | ✅ `index.html:4390-4436` ; rafale réglable `prefs.ts:426` (`rafaleDelaiMs`, slider 0-1500 ms `index.html` pref-rafale) | — | — | — |
| Dark/Light Mode (§1, §8 Prefs) | ✅✅ 4 modes : auto/sombre/clair/**papier** (`theme.ts`, `index.html:4689-4693`) — le 4e va au-delà de Procreate | — | — | — |
| Right/Left-hand interface (§1, §8) | ✅ reformulé « main qui dessine » (`index.html:4707-4709`), même effet (panneaux passent de l'autre côté) | — | — | — |
| Hauteur de sidebar réglable par glissement (§1) | ⬜ aucun réglage de hauteur trouvé | glisser pour régler la hauteur du curseur de taille | P2 | S |
| Brush Cursor (aperçu de la forme de brosse au survol) (§1, §8) | ⬜ non trouvé dans `prefs.ts`/`index.html` hors des curseurs de RÉGLAGE (taille/opacité, qui sont autre chose) | curseur qui prend la forme réelle de la brosse ; à confirmer avec l'audit brosses | P2 | S-M |
| Full Screen, 4-finger tap chez eux (§1, §2) | 🔶 `⇧F` clavier fait le plein écran (`main.ts:25424-25431`), mais le tap 4 doigts par défaut est encore « Rétablir » (`gestes.ts` `GESTES_USINE.tap4`), bien que « plein écran » soit une action assignable | changer le défaut tap4→plein écran (breaking change à arbitrer avec Reda) | P2 | S |
| Project Canvas (second écran) (§1) | ✖ absent, assumé hors périmètre web | — | P2 | L |

### 1.2 Gestes tactiles & précision

| Procreate (§) | Encre aujourd'hui | Ce qui manque | Priorité | Effort |
|---|---|---|---|---|
| Tap 2/3/4/5 doigts configurables, icônes de conflit jaunes (§2 Gestures, §8 Prefs) | ✅✅ table `tapVers` compilée hors chemin chaud, détection de conflit adaptée à notre modèle (`gestes.ts:conflits`), panneau `index.html:4762-4784` — dépasse Procreate en clarté (conflit nommé, pas juste une icône) | — | — | — |
| Three-Finger Scrub = vider le calque (§2) | ✅ `gestes.ts:scrubActif`, case à cocher `index.html:4772` | — | — | — |
| Draw and Hold (QuickShape) + 2e doigt affine (§2, §4) | ✅ actif/inactif + 2 seuils réglables (`index.html:4818-4842`, `quickshape.ts`) ; le « 2e doigt affine » (repère Apple) n'a pas d'équivalent souris identifié | affinage au clavier/modificateur, à vérifier avec l'audit dessin | P2 | S |
| Slider Adjustment / mode précision, TRANSVERSE à tous les curseurs (§2) | ⬜ aucune occurrence trouvée (`grep` vide) — les curseurs Taille/Opacité n'ont pas d'incréments fins à l'éloignement | mode précision sur tous les curseurs | P1 | M |
| Gestes du panneau Calques (pinch merge, swipe secondaire, 2 doigts = opacité/Alpha Lock) (§2) | 🔶 non re-vérifié cette session (couvert par le vieux comparatif §1.1 comme partiel : équivalents souris/clic existent) — à confirmer par l'audit Calques | pinch-to-merge, swipes | P2 | M |
| Copy Paste Menu radial, swipe 3 doigts (§2, §6) | ⬜ pas de presse-papiers du tout : `⌘V` répond « Rien à coller » (`main.ts` ~25266-25280) | tout, cf. §1.4 ci-dessous | P1 | L |

### 1.3 Accessibilité

| Procreate (§) | Encre aujourd'hui | Ce qui manque | Priorité | Effort |
|---|---|---|---|---|
| Stabilization / Motion Filtering / Expression (§3) | 🔶 existe dans `stabilize.ts` — zone « brosses », non détaillée ici | — | — | — |
| Color Cards + noms de couleur (§3) | ✅ swatches nommés + nom approximatif en vue Cards (`palette.ts:87-190`) | — | — | — |
| Color Description Notifications (§3) | ✅ case « Annoncer le nom de la couleur » `index.html` pref-annonce, `prefs.ts:annonceCouleurActive` | — | — | — |
| Dynamic Type / Larger Text (§3) | ✅ slider 80-160 % `index.html:4749-4752`, `--echelle-texte` `index.html:262` | — | — | — |
| VoiceOver (§3) | 🔶 ARIA correcte sur le CHROME (48 occurrences `aria-*`, dialogs `aria-modal`, `role=tablist/tabpanel`, régions `aria-live` `index.html` 4497-5834) ; le CANVAS reste opaque à un lecteur d'écran et **le panneau le dit en toutes lettres** (`index.html` note Accessibilité) — assumé et documenté, pas un oubli silencieux | arbre d'accessibilité du dessin lui-même — hors de portée d'un canvas WebGL | — | — |
| Feedback Sounds (§3) | ⬜ aucun Web Audio trouvé | sons d'alerte optionnels | P2 | S |
| Tap Assistance (§3) | ✖ assumé hors périmètre (peu pertinent au pointeur) | — | — | — |
| Single Touch Gestures Companion (§2, §3) | ⬜ absent | fenêtre flottante 5 boutons pour souris seule | P2 | L |

### 1.4 Apple Pencil (§4)

Pression, tilt, courbe de pression, Scribble : zone « brosses/entrée », couverte par
un autre audit. Signalé pour mémoire seulement.

### 1.5 Raccourcis clavier (§5)

| Procreate (§) | Encre aujourd'hui | Ce qui manque | Priorité | Effort |
|---|---|---|---|---|
| `⌘Z` / `⇧⌘Z` | ✅ `main.ts:25225-25232`, verrouillé pendant un geste (comportement Procreate assumé) | — | — | — |
| `⌘X` / `⌘C` (couper/copier une sélection) | 🔶 adapté : vers un NOUVEAU CALQUE, pas de presse-papiers système (`main.ts:25258-25277`) ; divergence assumée et expliquée dans le code | — | — | — |
| `⌘V` (coller) | 🔶 assumé absent, message explicite plutôt que muet (`main.ts` commentaire « O30 ») | un vrai presse-papiers si Copy All/Paste sont un jour ajoutés | P1 | L |
| `⌘J` (Duplicate chez Procreate) | 🔶 chez nous `⌘J` = « recoller » une sélection déjà copiée (`joindreSelection`, `main.ts:25262-25272`) — sémantique DIFFÉRENTE de « dupliquer » | pas de raccourci « dupliquer le calque/la sélection » | P2 | S |
| `⌘D` / `⌘⌫` (désélectionner / vider le calque) | 🔶 `⇧⌘A` vide la sélection (`main.ts` ~25297-25300) ; `⌘D`/`⌘⌫` non retrouvés tels quels dans cette lecture | à revérifier précisément (peut exister ailleurs, non confirmé) | P2 | — |
| `B/E/S/V/L/C` (outils) | ✅ confirmé par les intitulés de boutons (`index.html:4369-4387` Brosses B, Gomme E, Calques L, Couleur C) et `tools.ts:2070` (`v` = transform) | — | — | — |
| `[`/`]` paliers 5 %, `⌘` 1 %, `⇧` 10 % | ✅✅ `main.ts:25141-25142,25178-25188`, gère aussi le clavier français (`code` en plus de `key`) ; **bonus** : `⌘[`/`⌘]` réordonnent le z-index d'une sélection (convention Illustrator), assumé et documenté | — | — | — |
| `X` (swap couleur active/précédente) | ⬜ non retrouvé dans cette lecture | à revérifier | P2 | S |
| `Espace` = QuickMenu | 🔶 chez nous `Espace` = PAN (pris depuis l'étape 2) ; QuickMenu est sur `q`, divergence assumée et documentée (`quickmenu.ts` en-tête) | — | — | — |
| Flèches = nudge 1 px, `⇧` ×10 | ✅ `main.ts:25225-25239` | — | — | — |
| `⌘U` (Teinte/Sat/Lum), `⌘B` (Color Balance) | ⬜ pas de raccourci clavier trouvé, accès seulement par clic sur `ajust-hsb`/`ajust-balance` | raccourcis clavier | P2 | S |
| `⌘G` / `⇧⌘G` (grouper/dégrouper) | ✅✅ bonus, absent du handbook Procreate mais présent chez nous (`main.ts` ~25286-25296) | — | — | — |

### 1.6 Copier/Coller (§6) et QuickMenu (§7)

| Procreate (§) | Encre aujourd'hui | Ce qui manque | Priorité | Effort |
|---|---|---|---|---|
| Cut / Copy / Copy All / Duplicate / Cut&Paste / Paste (§6) | 🔶 Cut/Copy adaptés vers un nouveau calque (pas de presse-papiers) ; **Copy All (aplatir en image) et Paste génériques absents** | presse-papiers réel, au moins pour partager un aperçu sans exporter de fichier | P1 | L |
| QuickMenu radial 6 boutons, tap ou maintien+glisser (§7) | ✅✅ `quickmenu.ts` (393 lignes) : 6 secteurs, réassignation par appui long, persisté `localStorage`, double sémantique tap/maintien fidèle au handbook | — | — | — |
| Profils multiples (§7) | ✖ écarté explicitement, une seule configuration suffit à ce stade (`quickmenu.ts` en-tête) | — | — | — |
| Déclencheur tactile (touch, squeeze Pencil, hover) (§7) | ⬜ seul déclencheur = la touche `q` ; un appui long 1 doigt a été écarté car indistinguable du début d'un trait (raison documentée, pas un oubli) | déclencheur tactile pour tablette | P2 | L (ambiguïté de fond, pas un simple oubli) |
| 59 actions du catalogue (§7) | 🔶 catalogue réduit aux fonctions qui existent réellement chez nous (~19 actions, `main.ts` ~25070-25109) | dépend de ce que les autres zones livrent | — | — |

### 1.7 Widgets (§8)

| Procreate (§) | Encre aujourd'hui | Ce qui manque | Priorité | Effort |
|---|---|---|---|---|
| Widget écran d'accueil → dernière œuvre (§8) | ⬜ aucun manifest/service worker trouvé (pas de PWA installable) | PWA + reprise du dernier document ouvert | P2 | M |

---

## 2. Galerie (source : `gallery.md`)

| Procreate (§) | Encre aujourd'hui | Ce qui manque | Priorité | Effort |
|---|---|---|---|---|
| Grille de projets, vignette + titre éditable, bouton `+` (§1 Create, §3 Organize) | ✅ `galerie.ts` fonction `carte()` ~589-717, `nouveauDoc()` ~990, renommage double-clic ~630-655 | — | — | — |
| Multi-document réel (une base par document) (transverse) | ✅✅ une base IndexedDB par document, adoption sans migration (`galerie.ts` en-tête, `DocEntree` ~64-83, `changerBase`) | — | — | — |
| Presets de canvas / Custom Canvas (dimensions, DPI, profil) (§1 Create) | ✖ non applicable structurellement — canvas infini, pas de « taille » à la création ; l'équivalent (cadre) existe à l'EXPORT (`exp-cadre` : vue/tout/région/sélection) | — | — | — |
| Preview plein écran sans ouvrir, feuilletage, pinch/hover to preview (§2 Preview) | ⬜ absent : cliquer une vignette OUVRE directement le document (`galerie.ts` ~618-621) | mode « regarder sans ouvrir » | P1 | M |
| Stacks / dossiers, drag-and-drop pour regrouper (§3 Organize) | ⬜ absent, grille plate (aucune occurrence dossier/stack dans `galerie.ts`) | dossiers ou groupes | P1 | L |
| Select mode + actions en lot (partager/dupliquer/supprimer plusieurs) (§3) | ⬜ absent : chaque carte a ses boutons propres, un document à la fois (`galerie.ts` ~671-716) | coches + barre d'actions en lot | P1 | M |
| Suppression définitive avec avertissement (§3) | ✅✅ confirmation en 2 clics, 4 s de délai (`galerie.ts` ~700-716) **+ copie de secours automatique restaurable** (`rendreSecours` ~763-860) — au-delà de Procreate | — | — | — |
| Rename inline (§3) | ✅ double-clic `galerie.ts:630-655` | — | — | — |
| Réarrangement drag-to-reorder de la grille (§3) | ⬜ absent | tri manuel | P2 | S-M |
| Tri (date/nom/type) (§3, implicite) | ⬜ aucun contrôle de tri trouvé | tri par date/nom | P2 | S |
| Import image (bouton + drag-and-drop) (§4 Import) | 🔶 seul le format natif `.encre` s'importe par bouton/glisser (`main.ts:23383-23403`, `nav.ts:1062-1078` filet global `.encre` uniquement) | import d'une image bitmap (PNG/JPEG) comme nouveau document ou calque | P1 | M |
| Import PDF multi-pages → calques (§4) | ⬜ absent | — | P2 | L |
| Export PNG/SVG + partage (§4, détail en §3 Actions/Share) | ✅ voir section Actions ci-dessous | — | — | — |
| Format natif propriétaire = pierre angulaire du stockage (§5 File Types) | ✅✅ `.encre` (`exp-encre`/`exp-import` `index.html:4631-4642`, `encre.ts`), autosave débouncé IndexedDB (`persist.ts`) | — | — | — |
| 12 formats d'import / export sauf HEIC, APNG, Layered PNG (§5) | 🔶 très en retrait : import = `.encre` + police `.ttf/.ttc` + image en RÉFÉRENCE seulement (pas un calque) ; export = PNG/JPEG/SVG/PDF/`.encre` — pas de PSD, GIF, TIFF, APNG, Layered PNG | PSD (interop pro) en priorité, le reste en confort | P1 (PSD) / P2 (reste) | L |

---

## 3. Actions (source : `actions.md`)

| Procreate (§) | Encre aujourd'hui | Ce qui manque | Priorité | Effort |
|---|---|---|---|---|
| Menu Actions en pop-over, 8 onglets (§1-2) | ✅ regroupement DIFFÉRENT mais fidèle à l'esprit : hub à 4 onglets Partager/Préférences/Information/Aide (`index.html:4682-4900`) | — | — | — |
| Add : Insert a file/photo → calque image (§3) | ⬜ absent comme calque réel — seulement en référence de décalquage HORS document (`reference.ts` en-tête : « hors calques, hors tuiles, hors export », assumé) | import d'image comme vrai calque | P1 | M-L |
| Add : Take a photo (caméra) (§3) | ⬜ absent, aucun `getUserMedia` trouvé | — | P2 | M |
| Add : calques privés (exclus des exports/time-lapse) (§3) | ⬜ absent | — | P2 | M |
| Add : texte vectoriel éditable + Rasterize (§3) | ✅ `texte.ts`, `index.html:5215-5300` (police, alignements, `tx-termine` = poser en traits ordinaires = rasterize) | — | — | — |
| Cut/Copy/Copy Canvas/Paste (§3) | 🔶 cf. §1.6 — Copy All et Paste génériques absents | — | P1 | L |
| Canvas : Crop & Resize (grille, aspect lock, DPI, snapping) (§4) | ✖ non applicable — canvas infini, pas de taille à recadrer ; l'équivalent est le cadre d'export | — | — | — |
| Canvas : Flip Horizontally/Vertically du canvas ENTIER (§4) | ⬜ confirmé absent — seuls existent le miroir de symétrie (guide) et le flip d'une SÉLECTION (vieux comparatif déjà noté, revérifié : rien de nouveau) | flip du document entier (fond, calques, traits) | P1 | M |
| Canvas : Animation Assist / Page Assist (§4) | ✖ hors périmètre assumé | — | — | — |
| Canvas : Drawing Guide (2D/iso/perspective/symétrie/QuickShape) (§4) | ✅ `guides.ts`, `index.html:5093-5150` — détail probable d'un autre audit (dessin) | — | — | — |
| Canvas : Reference companion (fenêtre Canvas/Image/Face) (§4) | 🔶 `reference.ts` : image ANCRÉE AU MONDE plutôt que fenêtre flottante (divergence assumée, justifiée par le canvas infini) ; pas d'onglet « Canvas » (reprise live) ni Face/FacePaint AR (✖ assumé, ARKit requis) | — | — | — |
| Canvas Information (dimensions, calques, profil, stats, titre, signature) (§4) | 🔶 onglet Information livré : traits/calques/étendue/dates + diagnostic copiable (`index.html:4860-4881`) ; sans profil colorimétrique, sans titre d'œuvre/auteur/signature, sans DPI physique (canvas infini = pas d'unité physique pertinente) | titre d'œuvre + signature d'auteur (utile au partage) | P2 | S |
| Share Image : `.procreate`/PSD/PDF/JPEG/PNG/TIFF (§5) | 🔶 nous avons `.encre`/PNG/JPEG/PDF/**SVG** (SVG est un bonus, Procreate ne l'a pas — géométrie déjà vectorielle, `svg.ts`) ; PSD et TIFF absents | PSD (interop pro) | P1 | L |
| Share Layers : PDF multi-page (1 calque/page), PNG en lot, GIF/PNG/MP4 animés (§5) | ⬜ absent : notre PDF est « une page, une vue » (`pdf.ts` en-tête « PÉRIMÈTRE A ») | export calque-par-calque | P2 | M-L |
| 3D (OBJ/USDZ, Lighting Studio, AR) (§6) | ✖ hors périmètre assumé, cohérent avec un projet 2D | — | — | — |
| Video : time-lapse auto, replay 30 fps, export (§7) | ✅✅ `rejeu.ts` (750 lignes) — RECONSTRUIT depuis l'historique des traits (coût nul pendant qu'on dessine, contrairement à un enregistrement live), export WebM (`rej-go` `index.html:4615`) ; divergence assumée et documentée (« pas un enregistrement du passé, une reconstruction ») | scrubbing pendant la lecture (non vérifié cette session) | P2 | — |
| Preferences (apparence, main, courbe de pression, gestes, Rapid Undo Delay) (§8) | ✅ très large, cf. §1.1/1.2 — au-delà de Procreate sur la présentation de la barre de sélection (2 modes) et l'apparence « papier » | Brush scaling en 3 modes nommés (nous n'avons que Thickness Lock), Selection Mask Visibility, Feedback Sounds | P2 | S-M chacun |
| Help : Help Center, Support, Community, i18n 19 langues (§9) | 🔶 onglet Aide livré (raccourcis + porte vers l'aide-mémoire, `index.html:4882-4900`) sans liens externes (cohérent, pas d'équipe support) ; **FR uniquement**, aucun mécanisme i18n trouvé (`<html lang="fr">`) | i18n si un public non francophone est visé | P2 | L |

