# Parcours de gate — Encre Infinie

Document de test consolidé pour le **gate manuel global** (vagues 4 → 10).
Il fusionne les sept dossiers de gate (`docs/tests-vague4.md` … `tests-vague10.md`,
10 610 lignes) en **138 entrées**, une par feature, chacune répondant aux quatre
mêmes questions : **où c'est**, comment **l'activer**, comment **le DÉSACTIVER**,
et **quoi juger**.

La colonne DÉSACTIVER existe parce qu'elle manquait : les tests du 2026-08-01/02
se sont contaminés l'un l'autre faute de savoir revenir à un canvas nu. Elle a été
**vérifiée dans `src/`**, pas déduite des dossiers — l'habillage a bougé sous les
features à chaque vague, et la passe design de la 10 a redessiné le tout.

## Comment s'en servir

1. **Lis « Revenir à un canvas nu » avant de commencer**, et refais-le entre deux
   familles d'outils. C'est la section la plus utile du document.
2. **Suis l'ordre de test** ci-dessous, pas l'ordre des vagues. Les vagues sont
   notre ordre de CONSTRUCTION ; le parcours va du dessin nu vers les features
   composées, ce qui garde chaque défaut décidable.
3. Chaque entrée porte un champ **QUESTIONS** : ce sont les arbitrages en attente
   de ton avis. Tu peux répondre en une ligne, en citant la référence.
4. Le champ **PIÈGE** signale ce qui risque de te faire crier au bug alors que
   c'est un comportement voulu, mesuré, ou une réserve déjà écrite.

## Ce que ce document ne couvre pas

- **La vague 3 (calques, groupes, blend modes, gomme pixel)** : elle a eu ton feu
  vert le 2026-07-21, elle n'a pas de section ici. Seules les rangées que les
  vagues suivantes lui ont ajoutées apparaissent (ciblage du fond de canvas,
  verrou de calque, portée de la gomme, pastille « ≈ » des effets).
- **Les features NON LIVRÉES** : chaque section les regroupe en fin, sous
  `Non livré dans cette vague`, avec la raison chiffrée. Elles ne sont pas à
  tester — elles sont à connaître pour ne pas les chercher.

## Les sept états SANS SORTIE (règle UX : « jamais d'état sans indicateur ni sortie »)

Sept entrées portent un `❌ AUCUNE SORTIE TROUVÉE`. Ce sont, en l'état du code,
des états qu'on peut allumer et pas éteindre — ou des réglages sans retour à
l'usine. À arbitrer :

| Où | Entrée |
|---|---|
| v4 | Inertie du pan (le lâcher qui glisse) — 4.11 |
| v4 | QuickMenu → réassigner un secteur — 4.10 |
| v5 | Onglet Palettes — palettes nommées — 5.6 |
| v8 | QuickShape — six formes — 8.6 |
| v8 | Import de police (.ttf / .ttc) — 8.7 |
| v9 | Masque d'effets — « Peindre / Gomme / Inverser » — 9.9 |
| v10 | La passe design — 10.9 |

Et **une seule** entrée porte un `⚠️ NON VÉRIFIÉ DANS LE CODE` (v10, la passe
design) : partout ailleurs, le chemin d'UI écrit ici a été retrouvé dans `src/`.

---

## L'ORDRE DE TEST

Douze étapes, du dessin nu vers les features composées. Chaque ligne renvoie au
titre exact d'une entrée : cherche-le dans le document (`⌘F`).

### Étape 1 — Le trait nu *(rien d'autre d'activé)*

Le seul critère qui compte est celui de la règle n°1 : **dessiner doit être un
plaisir immédiat**. Tout le reste attend.

- Overlay de diagnostic (`d`) — c'est ton témoin, garde-le allumé
- Curseurs Taille / Opacité de la barre latérale
- Paliers de taille et d'opacité au clavier (`[` / `]`)
- Raccourcis d'outils (B / P / T / H / E / S / V)
- Studio → Propriétés (Taille / Opacité)
- Studio → Apple Pencil → Pression → épaisseur *(sors la Wacom)*
- Studio → Apple Pencil → Courbe de pression
- Studio → Apple Pencil → Inclinaison (tilt)
- Studio → Dynamique (vitesse → taille)
- Studio → Stabilisation (Lissage / Filtre / Expression / Stabilisation)
- Studio → Stabilisation → Prédiction
- Studio → Effilage (fuseaux d'extrémité)
- Studio → Forme (embout rond / rectangulaire)
- Brush Studio — ouvrir, fermer, bloc d'essai
- Popover Brosses → Mémoire (4 emplacements par brosse)
- Popover Brosses → Brosse → Réinitialiser

### Étape 2 — Naviguer

- Zoom molette / pincement — calibrage Endless Paper
- Inertie du pan (le lâcher qui glisse)
- Ajuster à l'écran (`F`)
- Verrou d'épaisseur (bouton cadenas, `k`)

### Étape 3 — Effacer, annuler, refaire

- Studio → Gomme (mode Pixel / Trait)
- Annuler / Rétablir en rafale
- Rafale d'annulation (Rapid Undo Delay)
- Scrub à trois doigts (vider le calque) · Frotter à 3 doigts vide le calque

### Étape 4 — La couleur

- Panneau Couleurs — la coquille à onglets
- Onglet Classique · Onglet Disque · Double-clic dans le disque
- Onglet Harmonie — 5 modes
- Onglet Valeur — TSL / RVB / hexadécimal
- Couleur primaire / secondaire — touche X · Réticule scindé du Disque
- History — les 10 dernières couleurs + Vider
- Onglet Palettes · Vue Compact / Cards · « + palette »
- Pipette · Pipette à loupe
- Dynamique de couleur — Brush Studio
- Color Companion — panneau couleur détaché
- Thèmes de canvas — les 6 vignettes
- Ciblage du fond de canvas depuis les Calques

### Étape 5 — Sélectionner

- Clic = prendre le trait visé · ⌘clic = celui de dessous
- Modes de sélection : Lasso · Rectangle · Ellipse
- Mode Polygonal, et reprendre un lasso levé
- Mode Automatic (seuil de distance de couleur)
- Sélection par attribut : Même couleur · Même brosse · Même calque
- Booléens : Ajouter · Retirer · Intersecter · Inverser · ⌘A / ⇧⌘A
- Teinte, Remplissage, Visibilité, Feather, Hachures (popover ⚙)
- Recentrer la vue sur la sélection

### Étape 6 — Transformer, découper, ranger

- Boîte de transform : modes Uniforme / Libre
- Nœud jaune (rotation de boîte), angle numérique, ↻ 45°
- Distort (perspective 4 coins) + Shear
- Magnétisme de la boîte (guides bleus / jaunes + aimant 15°)
- Nudge d'une sélection aux flèches
- Ciseaux : un clic = une coupure · Recoller deux morceaux (⌘J)
- Cutter (la lame) — *la dette chiffrée est écrite, cf. plan-vagues § vague 6*
- Arrange : Premier plan · Avancer · Reculer · Arrière-plan
- Grouper des traits (⌘G / ⇧⌘G)
- Verrou de CALQUE · Verrou d'OBJET
- Simplifier un tracé
- Portée de la gomme : calque actif / tous les calques
- Compress ZIndexes (recompaction des ordres)

### Étape 7 — Se repérer dans l'infini

- Rotation du canevas (R + glisser, pastille, ⇧R)
- Accrocher les traits (Ruler Snap)
- Repères — poser, retrouver, ranger, partager
- Image de référence

### Étape 8 — Les guides et l'assistance ⚠️

**Commence par « Guides de dessin — le bouton, et "Aucun" ».** C'est là que tes
tests du 2026-08-02 se sont bloqués, et c'est là que se trouve le retour à zéro
de toute la famille.

- Guides de dessin — le bouton, et « Aucun » (le retour à zéro) ← **d'abord**
- L'éditeur commun d'un guide — nœuds, couleur, opacité, épaisseur, Réinitialiser
- Grille · Isométrique · Points
- Perspective
- Symétrie — Verticale et Horizontale
- Symétrie — Quadrant, Radial, Rotationnel
- Drawing Assist (pastille « A »)
- QuickShape — six formes

> **Signalement du 2026-08-02, autopsié le même jour** — « symétrie + dézoom,
> l'encre se modifie et ne respecte pas les tailles » : les trois pistes ouvertes
> sont **innocentées au chiffre**, et une **quatrième cause** a été mesurée. Le
> verdict complet est en fin de `docs/tests-vague8.md`. Ce qu'il te demande de
> trancher est résumé dans l'entrée « Symétrie — Verticale et Horizontale ».

### Étape 9 — Le texte et le grain

- Texte
- Import de police (.ttf / .ttc)
- Grain « Texturized »

### Étape 10 — Les réglages d'image

- Menu Ajustements — la coquille du mode ← **d'abord**
- Teinte, saturation, luminosité · Inverser · Balance des couleurs
- Courbes · Carte de dégradé
- Flou gaussien · Flou de mouvement · Netteté · Bruit
- Lueur (Bloom) · Aberration chromatique
- Flou de perspective · Trame (Halftone) · Glitch
- La pastille « ≈ » du panneau de calques
- Masque d'effets — « Peindre / Gomme / Inverser » (mode Pencil)

### Étape 11 — Sortir le travail ⚠️ *(actions destructives)*

Deux entrées de cette étape peuvent **détruire ton document**. Elles sont
signalées. Fais-les en dernier, ou sur `?seed=8000`.

- Exporter — PNG / JPEG · SVG · PDF
- Choisir une région… · Impression (dpi) · Cadre « Sélection »
- Exporter le document (.encre)
- Importer un .encre… — ⚠️ **REMPLACE TON DOCUMENT**
- Galerie — multi-document — ⚠️ **CONTIENT LA SEULE SUPPRESSION IRRÉVERSIBLE**
- Rejeu vidéo (.webm)

### Étape 12 — L'habillage et les préférences

La passe design est **le critère de gate de la vague 10** : c'est elle qui décide
si l'application « a l'air » de ce qu'on voulait.

- La passe design — 10.9 ← **le jugement d'ensemble**
- Les jetons de thème
- Le hub Actions — la clé à molette à onglets
- Apparence — Auto / Sombre / Clair / Papier
- Main — Droitier / Gaucher
- Taille du texte de l'interface · Annoncer le nom de la couleur
- Gestes — les quatre taps (2, 3, 4, 5 doigts) · Durée max d'un tap · Réinitialiser les gestes
- Valeurs d'usine
- Masquer l'interface (plein écran) · Onglet Information · Onglet Aide
- QuickMenu radial (`q`) · QuickMenu → réassigner un secteur
- Aide-mémoire des raccourcis (`?`)

---

## La carte de l'interface

État du code au 2026-08-02, branche `vague10-theme`. La passe design (T9) a redessiné cet
habillage : c'est donc cette carte-ci qui est à jour, pas les captures des vagues précédentes.

#### 1. La barre haute — `#topbar`, en haut, pleine largeur

Trois blocs : **zone gauche** (édition), **bouton central**, **zone droite** (peinture).
En mode gaucher les **deux zones s'échangent** ; l'ordre des boutons À L'INTÉRIEUR de chaque
zone ne change pas.

**Zone gauche, de gauche à droite (8 boutons) :**

| Bouton | Icône | Ce qu'il ouvre / fait |
|---|---|---|
| `Galerie` | texte « Galerie » | Panneau plein des documents. **Désactivé** tant que `galerie.ts` ne l'a pas rallumé ; son `title` dit alors pourquoi |
| Repères | signet | Popover `#reperes` — enregistrer/retrouver des vues, dossiers, lien copiable |
| Guides de dessin | axe pointillé + 2 flèches | Popover `#guides` — **Aucun · Symétrie · Grille · Isométrique · Points · Perspective**, + réglages (couleur, opacité, épaisseur, `Réinitialiser`) |
| Texte | glyphe « T » | Popover `#texte` — polices, styles, taille, crénage, alignement, `Terminé` / `Annuler` |
| *(séparateur)* | | |
| Actions | trombone | **Popover `#actions` = LE HUB de la vague 10**, 4 onglets : **Partager · Préférences · Information · Aide** |
| Ajustements | curseur + étincelles | Popover `#ajust` — 5 corrections vectorielles + 11 effets |
| Sélection | lasso pointillé | Outil lasso (`S` ou `V`) |
| Déplacer | flèche | Transform de la sélection (`V`) |
| Ciseaux | ciseaux | Coupe un trait en deux au clic (pas de lettre) |
| Cutter | lame | Tranche les traits opaques du calque actif (pas de lettre ; ⌥ = ligne droite) |

**Bouton central (hors des deux zones, centré sur la barre) :**

| Bouton | Icône | Effet |
|---|---|---|
| `#btn-masquer` | trois points « ••• » | **Masquer l'interface** (plein écran de la T7). Même bouton pour revenir |

**Zone droite, de gauche à droite (5 boutons) :**

| Bouton | Icône | Ce qu'il ouvre |
|---|---|---|
| Brosses (`B`) | pinceau | Popover `#brosses` |
| Doigt | doigt | **Désactivé** — « à venir » |
| Gomme (`E`) | gomme | Outil gomme |
| Calques (`L`) | deux rectangles | Popover `#calques` (colonne 380 px, Fond de canvas épinglé en bas, caret vers le bouton) |
| Couleur (`C`) | pastille de couleur pleine | Popover `#palette` — 5 vues : **Disque · Classique · Harmonie · Valeur · Palettes**. Les **6 thèmes de canvas** (Whiteboard, Carbon, Chill, Warm, Chalkboard, Blueprint) vivent dans la vue **Palettes** |

#### 2. La barre latérale — `#sidebar`, verticale, à gauche (à droite en gaucher)

De haut en bas : étiquette **`T`** · curseur **Taille de brosse** · bouton **Réglages de la
brosse** (ouvre le **Studio de brosse**) · curseur **Opacité** · étiquette **`O`** · bouton
**Verrou d'épaisseur** (cadenas, touche `k`) · bouton **Accrocher les traits** (aimant) ·
groupe **↶ Annuler / ↷ Rétablir** (maintien = rafale).
Une pastille `#sidebar-valeur` affiche la valeur pendant qu'on glisse un curseur.

#### 3. Popovers ancrés (10, un seul à la fois sauf détaché)

`brosses` · `palette` · `calques` · `actions` · `reperes` · `guides` · `texte` · `ajust` ·
`sel-reglages` · `sel-simplify`.
Le bouton qui a ouvert un popover porte une **pastille ronde pleine** (T9) ; un OUTIL
sélectionné, lui, se contente d'un **glyphe teinté** — deux états, deux signes.

#### 4. Panneaux pleins (3, mutuellement exclusifs — registre `src/panneaux.ts`)

| Panneau | Ouverture | Sorties |
|---|---|---|
| **Aide-mémoire des raccourcis** `#aide` | touche `?`, ou hub → Aide → `Tous les raccourcis` | `?`, Échap, clic dehors, la croix |
| **Studio de brosse** `#studio` | bouton Réglages de la sidebar | même bouton, Échap, clic dehors, la croix |
| **Galerie** `#galerie` | bouton Galerie de la barre haute | Échap, la croix |

La Galerie porte en barre haute « **＋ Nouveau canvas** » et une croix ; chaque carte de
document porte **Ouvrir · Dupliquer · Supprimer** (suppression à double clic de confirmation).

#### 5. Barres et surfaces contextuelles

`#selection-bar` (apparaît dès qu'une sélection vit : modes de sélection, Copier/Couper,
Transform, Retourner, Arrange, Grouper, Verrouiller, angle) · `#ajust-barre` (pendant un
ajustement) · `#region` (choix de région d'export) · `#refajust` (ajustement d'une image de
référence) · `#quickmenu` (menu radial, touche `q`, 6 secteurs) · `#calque-menu` (clic droit
sur une rangée de calque) · `#blend-pop`.

#### 6. Surfaces transitoires et indicateurs

`#toast` (bandeau de message, centré bas, `aria-live="polite"`) · `#debug` (overlay de
diagnostic, touche `d`) · `#loupe` + hexa (pipette ⌥+clic) · `#xform-angle` (lecture d'angle) ·
`#pastille-rot` (canevas tourné → cliquer pour redresser) · `#sortie-plein-ecran` (bandeau de
coin en plein écran) · `#rejeu-voile` + `#rejeu-bandeau` (pendant un rejeu vidéo).

⚠️ **Le bandeau de raccourcis en bas d'écran n'existe plus** : la T9 l'a retiré (`#hint` n'est
plus dans `index.html`). Son contenu vit désormais dans l'onglet **Aide** du hub et derrière `?`.

#### 7. Les raccourcis clavier globaux, tels que le code les écoute

Relevés dans les 8 écouteurs `keydown` du projet (`main.ts`, `tools.ts`, `nav.ts`,
`palette.ts`, `layerpanel.ts`, `texte.ts`…). Tous sont neutralisés quand le focus est dans un
champ de saisie, et **tous sont gelés pendant un rejeu vidéo sauf Échap**.

| Touche | Effet | Source |
|---|---|---|
| `P` · `B` · `T` · `H` · `E` | Stylo · Pinceau · Stylo technique · Surligneur · Gomme | `tools.ts` `KEYS` |
| `S` · `V` | Sélection au lasso | `tools.ts` `KEYS` |
| `⌥ + clic` | Pipette | `main.ts` |
| `[` · `]` | Taille −5 % / +5 % (⌘ : 1 % · ⇧ : 10 % · ⇧⌘ : opacité 5 %) | `main.ts` |
| `k` | Verrou d'épaisseur | `main.ts` |
| `L` | Panneau Calques | `main.ts` |
| `C` | Panneau Couleur | `main.ts` |
| `1` … `6` | Couleurs de la palette | `palette.ts` |
| `X` | Permuter primaire / secondaire | `palette.ts` |
| `q` | QuickMenu radial (la même touche ouvre et ferme) | `main.ts` |
| `?` | Aide-mémoire (ouvre et ferme) | `main.ts` |
| `d` | Overlay de diagnostic | `main.ts` |
| `f` | Ajuster à l'écran (re-taper = vue précédente) | `main.ts` |
| **`⇧F`** | **Plein écran — masquer l'interface** | `main.ts:15495` |
| `R` tenu + glisser | Tourner le canevas | `nav.ts` (`code === 'KeyR'`) |
| `⇧R` | Redresser le canevas | `main.ts` |
| `Espace` tenu + glisser | Déplacer la vue | `nav.ts` (`code === 'Space'`) |
| `ctrl + molette` | Zoom | `nav.ts` |
| `⌘Z` · `⇧⌘Z` | Annuler / Rétablir | `main.ts` |
| `⌘C` · `⌘X` · `⌘J` · `⌘A` · `⌘G` · `⇧⌘G` | Copier / Couper / Recoller / Tout / Grouper / Dégrouper | `main.ts` |
| `⌘[` `⌘]` `⇧⌘[` `⇧⌘]` (sélection vivante) | Arrange : reculer / avancer / arrière-plan / premier plan | `main.ts` |
| `← ↑ → ↓` (`⇧` : ×10) | Déplacer la sélection | `main.ts` |
| `⌫` / `Suppr` | Supprimer la sélection | `main.ts` |
| `⏎` | Fermer le chemin de sélection | `main.ts` |
| **`Échap`** | **La sortie universelle** : sous-mode d'ajustement → ajustement → région → référence → panneau plein → **plein écran** → popover → sélection | `main.ts:15538` et suivantes |

⚠️ **`⇧F` et `q` ne figurent PAS dans l'aide-mémoire `?`** (relu ligne à ligne,
`index.html:4851-4983`). Le plein écran de la T7 n'a donc aucune trace écrite dans l'endroit
que la T9 a désigné comme la maison des raccourcis.

#### 8. Ce que le mode gaucher déplace

Ancrés à gauche par défaut : `#sidebar`, `#debug`. Ancrés à droite : `#brosses`, `#calques`,
`#palette`, `#aide-fermer`. Les deux `.zone` de `#topbar` s'échangent. Restent **centrés donc
indifférents** : `#toast`, `#selection-bar`, `#aide`, `#studio`, `#quickmenu`, `#loupe-hexa`,
`#xform-angle`, `#galerie`, `#btn-masquer`.

---

---

## Revenir à un canvas nu

**Réponse courte à « existe-t-il un chemin global de remise à zéro ? » : NON.** Vérifié dans le
code : aucun `localStorage.clear()`, aucun `removeItem` global, aucun paramètre d'URL de reset
(les seuls paramètres lus sont `?seed=`, `?legacy=1`, `?compact`, `?teinte=`). Le bouton
**« Valeurs d'usine »** des Préférences est ce qui s'en approche le plus, mais il ne touche que
**10 champs sur les 28 clefs** du projet.

Voici donc la séquence manuelle, dans l'ordre. Elle prend une vingtaine de secondes.

**Étape 0 — le coup de balai qui ne coûte rien.**
Tape **Échap** deux ou trois fois de suite. Une pression désempile **un** cran : sous-mode
d'ajustement → ajustement → choix de région → ajustement de référence → panneau plein →
**plein écran** → popover ouvert → sélection. Tant qu'Échap « fait quelque chose », il restait
un état ouvert.

**Étape 1 — les guides.** *(C'est celui-là qui t'a piégé.)*
Barre haute → **Guides de dessin** (icône axe pointillé) → bouton « **Aucun** », premier de la
rangée. Le bouton de la barre haute **s'éteint** quand plus aucun guide n'est actif — c'est ton
témoin : tant qu'il est allumé, un guide vit encore. Referme le popover (Échap).
⚠️ Le bouton « Réinitialiser » du bas de ce panneau remet couleur, opacité, épaisseur et axe —
**mais pas le MODE** : il ne remplace pas « Aucun ».

**Étape 2 — la sélection.** Échap la vide. La barre de sélection disparaît : c'est le témoin.

**Étape 3 — l'outil.** Tape **`P`** (stylo) — c'est l'outil sélectionné au démarrage.
Vérifie que ni **Ciseaux** ni **Cutter** ne sont allumés dans la barre haute.

**Étape 4 — les deux bascules de la sidebar.**
- **Verrou d'épaisseur** (cadenas) : doit être **éteint**. Touche `k`, ou le bouton. ⚠️ Il **ne
  se persiste pas** — un rechargement l'éteint aussi.
- **Accrocher les traits** (aimant) : doit être **éteint** (c'est son défaut). Persisté sous
  `encre-accroche-traits-v1`, donc il **survit** au rechargement : à vérifier à l'œil.

**Étape 5 — les calques.** Ouvre **Calques** (`L`) et vérifie : **un seul calque**, aucun
**Solo** (indicateur `S` sur la rangée — cliquer dessus le désactive), aucun **Alpha Lock**
(indicateur `α`, même geste), aucun **écrêtage**, opacité à 100 %, blend **Normal**, tous les
yeux ouverts. Le **Fond de canvas** est la rangée épinglée en bas.

**Étape 6 — les préférences de la vague 10.** Actions → **Préférences** → bouton
« **Valeurs d'usine** » tout en bas. Il remet en une fois : rafale 350 ms, apparence
**Sombre**, main **Droitier**, les quatre taps + le frottement + le seuil, texte **100 %**,
annonce de couleur **OFF**.

**Étape 7 — ce que « Valeurs d'usine » ne remet PAS**, et qu'il faut faire à la main si le test
le demande :
- **le thème de canvas** (le papier) : Couleur (`C`) → vue **Palettes** → re-taper la vignette
  du thème voulu, ou vérifier la ligne « Thème : … » sous les vignettes. Clef
  `encre-theme-v1` — **rien à voir** avec l'apparence de l'interface ;
- **les réglages de brosse** (taille, opacité, pression, stabilisation, effilage, dynamiques,
  inclinaison) : ils vivent **par brosse** dans le Studio, sous leurs propres clefs ;
- **la portée de la gomme**, le **mode de sélection**, le **magnétisme**, les **réglages de
  signalétique**, la **tolérance de simplification**, le **mode de transform**, les
  **palettes** et l'**historique de couleurs**, les **secteurs du QuickMenu**, la **position de
  la fenêtre couleur détachée** : 27 clefs `encre-*`, toutes indépendantes.

**Étape 8 — l'option nucléaire, si un test l'exige.**
Console du navigateur → `localStorage.clear()` puis recharge. **Ça n'efface PAS ton dessin** :
le document vit dans **IndexedDB**, base `encre-infinie`. En revanche ça efface **les 28 clefs
de préférence d'un coup** — palettes perso comprises. À ne faire que si tu as accepté de perdre
tes palettes.
**Pour repartir d'un document vierge sans rien perdre de tes réglages** : ouvre la **Galerie**
(barre haute, premier bouton) et tape « **＋ Nouveau canvas** » — c'est le seul chemin propre.

**Le raccourci du testeur** : `?seed=1` ou `?seed=8000` ouvre un **document de banc** avec la
persistance **désactivée** — rien de ce que tu fais dedans n'écrase ton vrai canvas. C'est la
façon la moins risquée d'essayer un geste destructeur (frottement 3 doigts, vider un calque,
rejeu vidéo).

---

# LES ENTRÉES, VAGUE PAR VAGUE

Chaque section reprend l'ordre de sa vague (du plus nu vers le plus composé).
L'ordre de TEST, lui, est celui du préambule — il traverse ces sections.

---

## VAGUE 4 — sensation & entrée pro

> Chemins d'UI vérifiés dans `src/` et `index.html` sur la branche `vague10-theme`
> (état du 2026-08-02), pas dans les docs de tranche. Les libellés cités sont les
> chaînes exactes du code. Les vagues 5→10 ont déplacé ou complété plusieurs
> contrôles de cette vague : c'est signalé au fil des entrées.
>
> **Deux repères à connaître avant de commencer**, parce qu'ils changent où se
> trouvent les choses :
> - La barre latérale est à GAUCHE par défaut. Actions → Préférences → **Main qui
>   dessine → Gaucher** la bascule à droite (avec tous les popovers).
> - Le bandeau d'astuces du bas de l'écran **n'existe plus** (passe design T9) :
>   la liste des raccourcis est la touche `?`, ou Actions → onglet **Aide** →
>   « Tous les raccourcis ».

---

### Curseurs Taille / Opacité de la barre latérale — 4.1

- **OÙ** : barre latérale (bord gauche de l'écran). De haut en bas : étiquette
  `T`, curseur de **taille**, bouton **réglages** (deux glissières), curseur
  d'**opacité**, étiquette `O`. Aucun libellé texte — l'infobulle dit « Taille de
  brosse — glisser » et « Opacité de la brosse — glisser ». Clavier : `[` / `]`
  (voir l'entrée « Paliers »).
- **ACTIVER** : glisser le pouce d'un curseur. Une pastille de valeur apparaît à
  côté du pouce et annonce « 6 px » ou « 45 % ».
- **DÉSACTIVER** : rien à désactiver — c'est une valeur, pas un mode. La pastille
  disparaît d'elle-même au lâcher. Pour revenir aux valeurs d'usine de la brosse :
  Brosses → **Brosse → Réinitialiser** (voir cette entrée).
- **PERSISTE ?** : **NON.** Taille, opacité et lissage ne sont écrits dans aucune
  clé `localStorage` (vérifié : `tools.ts` ne persiste que l'effilage, les
  emplacements de mémoire, la portée de gomme et le mode de sélection). Un
  rechargement les rend aux valeurs d'usine de chaque brosse.
- **QUOI JUGER** : la pastille suit-elle le pouce sans décalage visible **aux deux
  extrêmes** de la course (tout en bas, tout en haut) ? Enchaîner directement du
  curseur du haut vers celui du bas sans relâcher entre les deux : la seconde
  pastille doit s'allumer normalement.
- **QUESTIONS** : arbitrage n°15 (partiel) — la barre a grandi depuis la 4.12a
  (bouton cadenas) puis la vague 6 (bouton aimant) : les curseurs et
  Annuler/Rétablir se sont écartés du centre. Ta main s'y perd-elle ?
- **PIÈGE** : sous le **lasso** (et les autres outils de sélection), les deux
  curseurs sont volontairement **grisés** — aucune brosse à régler. Sous la
  **gomme**, seul celui d'opacité est grisé. Ce n'est pas une panne.

---

### Annuler / Rétablir en rafale — 4.1

- **OÙ** : bas de la barre latérale, les deux flèches courbes. Clavier : `⌘Z` /
  `⇧⌘Z`. Tactile : tap 2 doigts / tap 3 doigts.
- **ACTIVER** : **maintenir** le bouton. Un coup part au posé, puis la rafale
  s'enchaîne après le délai d'amorçage, à ~13 coups/seconde.
- **DÉSACTIVER** : lâcher le bouton, ou glisser le doigt hors de son rectangle
  sans lâcher — la rafale s'arrête net dans les deux cas. Elle s'arrête aussi
  d'elle-même quand la pile est épuisée (le bouton se grise).
- **PERSISTE ?** : la rafale n'est pas un état. Son **délai d'amorçage**, lui, est
  devenu un réglage persistant en vague 10 : Actions → Préférences → **Rafale
  d'annulation** (0 à 1500 ms, usine 350 ms), clé `encre-prefs-v1`. Si la rafale
  te paraît partir trop tôt ou trop tard, c'est là.
- **QUOI JUGER** : la cadence — trop lente, trop nerveuse ? Et le lâcher :
  **rien** ne doit continuer de disparaître après que le doigt est parti.
- **QUESTIONS** : —
- **PIÈGE** : pendant un trait, un coup d'Annuler est **refusé** avec le message
  « Terminez le trait pour annuler » et la rafale s'arrête. C'est voulu.

---

### Aide-mémoire des raccourcis (`?`) — 4.2

- **OÙ** : touche `?`, de n'importe où. Deuxième porte : barre haute → **Actions**
  (icône trombone) → onglet **Aide** → bouton « Tous les raccourcis ».
- **ACTIVER** : taper `?`.
- **DÉSACTIVER** : `?` de nouveau, **Échap**, la **croix** en haut à droite, ou un
  **clic n'importe où dehors** (ce clic-là ne dépose pas de trait — c'est câblé
  en phase de capture).
- **PERSISTE ?** : non, aucun état stocké.
- **QUOI JUGER** : la liste est-elle lisible sur l'écran du MacBook Air ? La croix
  se voit-elle ? Manque-t-il un raccourci que tu utilises ?
- **QUESTIONS** : le bandeau du bas a **disparu** en vague 10 (passe design) — il
  était l'indicateur qui nommait la touche `?`. Reste-t-il assez découvrable via
  Actions → Aide ?
- **PIÈGE** : la liste est **incomplète, vérifié dans le code** — la touche `q`
  (QuickMenu, 4.10) n'y figure pas, non plus que `⌘A`, `⌘G`, `⇧F` ni `X`. Le
  dossier de gate annonçait « le tableau fait foi » : il ne fait plus foi. À
  signaler si ça t'a manqué pendant les tests.

---

### Paliers de taille et d'opacité au clavier (`[` / `]`) — 4.2

- **OÙ** : pas d'UI — quatre combinaisons sur les crochets. Sur clavier français,
  ce sont physiquement les touches **`^`** et **`$`** (le code reconnaît la
  POSITION, pas le caractère, donc les quatre marchent).
- **ACTIVER** : `[` / `]` = ±5 % de la course · `⇧[` / `⇧]` = ±10 % · `⌘[` / `⌘]`
  = ±1 % · `⇧⌘[` / `⇧⌘]` = opacité ±5 %. Le message en haut annonce la nouvelle
  valeur et le curseur de la barre latérale suit.
- **DÉSACTIVER** : rien à désactiver. Le sens inverse est l'autre crochet.
- **PERSISTE ?** : non (mêmes valeurs que les curseurs — voir l'entrée
  précédente).
- **QUOI JUGER** : la cadence des paliers — trop fin, trop gros ? Le trait EN
  COURS ne change pas d'épaisseur (il a figé ses réglages au posé), le suivant
  oui.
- **QUESTIONS** : arbitrage n°2 — `⇧` pour le palier 10 % de taille et `⇧⌘` pour
  l'opacité : c'est la convention du handbook, à confirmer.
- **PIÈGE** : **conflit ajouté en vague 6.** Dès qu'une **sélection est vivante**,
  `⌘[` / `⌘]` ne font plus le palier 1 % : ils **réordonnent** les traits
  sélectionnés (convention Illustrator), et `⇧⌘[` / `⇧⌘]` les envoient aux
  extrêmes. Sans sélection, les quatre paliers sont intacts. Autre limite connue :
  sur les brosses à crans larges (Technique), les trois paliers de taille donnent
  parfois le même saut.

---

### Nudge d'une sélection aux flèches — 4.2

- **OÙ** : touches `←` `↑` `→` `↓` avec une sélection au lasso vivante. `⇧` +
  flèche = 10 px.
- **ACTIVER** : sélectionner au lasso, puis taper une flèche. Le pas vaut 1 pixel
  **d'écran** (donc un très petit pas dans le dessin à fort zoom).
- **DÉSACTIVER** : le nudge n'est pas un mode. Sans sélection, les flèches ne font
  **rien** (et la page ne défile pas). Pour sortir : Échap désélectionne.
- **PERSISTE ?** : non — c'est une modification du document, annulable par ⌘Z.
- **QUOI JUGER** : l'encre reste-t-elle **visible pendant tout le trajet** (aucun
  clignotement) ? Une salve rapide = **un seul ⌘Z** ; une pause d'une seconde
  entre deux flèches = deux pas. Le pas paraît-il juste au zoom ×4-×8 ?
- **QUESTIONS** : —
- **PIÈGE** : flèche **maintenue** sur une grosse sélection (plusieurs dizaines de
  traits) : l'auto-répétition tire ~30 fois par seconde, c'est le seul chemin de
  la tranche dont le coût dépend du nombre de traits sélectionnés. Dire si ça
  patine ou si le déplacement décroche du rythme des touches.

---

### Raccourcis d'outils (B / P / T / H / E / S / V) — 4.2

- **OÙ** : `p` Stylo, `b` Pinceau, `t` Stylo technique, `h` Surligneur, `e`
  Gomme, `s` et `v` Lasso. Les mêmes outils sont dans la barre haute (bloc de
  droite pour Brosses/Gomme/Calques/Couleur, bloc de gauche pour la sélection).
- **ACTIVER** : taper la lettre.
- **DÉSACTIVER** : un outil n'a pas d'« éteint » — on en choisit un autre. Retour
  au dessin depuis n'importe quel outil de sélection : `b` (ou le bouton
  Brosses).
- **PERSISTE ?** : non (l'outil courant repart sur le Stylo au chargement). Le
  **mode de sélection**, lui, persiste (`encre-selmode-v1`, vague 6).
- **QUOI JUGER** : est-ce que le refus pendant un geste te paraît juste ?
- **QUESTIONS** : arbitrage n°3 — pendant un trait, ces touches sont **refusées**
  avec le message « Terminez le geste pour changer d'outil », alors que les
  BOUTONS de la barre haute, eux, basculent toujours. Divergence assumée, à
  trancher.
- **PIÈGE** : les Ciseaux et le Cutter (vague 6) n'ont **pas** de lettre — `c`
  ouvre les couleurs, `k` est le verrou d'épaisseur. Ils ne s'atteignent que par
  la barre haute.

---

### Overlay de diagnostic (`d`) — antérieur, mais c'est le témoin de 4.13 / 4.14

- **OÙ** : touche `d`. Le bloc s'affiche en haut à gauche du canvas (à droite en
  mode gaucher).
- **ACTIVER** : taper `d`.
- **DÉSACTIVER** : **`d` de nouveau.** C'est la seule sortie — pas de croix, pas
  d'Échap.
- **PERSISTE ?** : non.
- **QUOI JUGER** : rien en soi. C'est l'instrument des deux tranches d'entrée : la
  ligne **`inclinaison`** répond à « ma Wacom remonte-t-elle un angle ? » (elle
  affiche « — (aucun tilt remonté) » si non), et la ligne **`prédiction`** dit
  l'avance du moment en pixels (« — » quand elle est éteinte ou la pointe à
  l'arrêt).
- **QUESTIONS** : —
- **PIÈGE** : l'overlay se rafraîchit toutes les 200 ms ; une valeur figée n'est
  pas un gel de l'app.

---

### Verrou d'épaisseur (bouton cadenas, `k`) — 4.12a

- **OÙ** : barre latérale, **bouton cadenas** entre le curseur d'opacité et le
  bouton aimant. Clavier `k`. Troisième entrée : QuickMenu (`q`) → action
  « ⇔ Épaisseur ».
- **ACTIVER** : taper `k`, ou cliquer le cadenas. Il **s'allume en bleu**
  (`aria-pressed="true"`).
- **DÉSACTIVER** : la même touche `k`, le même bouton, ou la même action du
  QuickMenu — les trois passent par un setter unique, l'indicateur suit toujours.
- **PERSISTE ?** : **NON.** `thicknessLock` est une variable de module remise à
  `false` à chaque chargement, aucune écriture `localStorage`. C'est
  intentionnel — c'est précisément la question n°15 ci-dessous.
- **QUOI JUGER** : allume par une entrée, éteins par une autre : l'indicateur
  suit-il à chaque fois ? Un trait posé verrouillé garde-t-il son épaisseur à
  l'écran quel que soit le zoom ?
- **QUESTIONS** : arbitrage n°15 — le verrou doit-il **survivre au
  rechargement** ? Aujourd'hui non ; Procreate traite l'équivalent comme une
  préférence persistante. Rien n'a été persisté tant que tu n'as pas tranché.
- **PIÈGE** : le bouton **aimant** juste en dessous (« Accrocher les traits »,
  vague 6) lui ressemble et se trouve à un cadenas de distance. Ce n'est pas le
  même réglage : celui-là aimante le premier et le dernier point d'un tracé au
  trait voisin, et il est **éteint par défaut**. Si tes traits se mettent à sauter
  vers un voisin, c'est lui, pas le verrou.

---

### Ajuster à l'écran (`F`) — 4.12a

- **OÙ** : touche `F` (minuscule ou majuscule sans `⇧`). Seconde entrée :
  QuickMenu (`q`) → action « ⤢ Ajuster » — même fonction, pas un second chemin.
- **ACTIVER** : taper `F`. Tout le dessin visible entre dans l'écran, centré, avec
  5 % de marge, en glissant (~90 ms) et non d'un coup sec.
- **DÉSACTIVER** : **re-taper `F` ramène exactement à la vue précédente.** Le
  retour ne vaut que tant que tu n'as touché à rien : dès que tu bouges la vue
  (molette, deux doigts, espace+glisser, une glisse d'inertie), le `F` suivant
  **recadre** au lieu de revenir.
- **PERSISTE ?** : non — le mémo de retour vit en mémoire et se périme de
  lui-même.
- **QUOI JUGER** : le cadrage prend-il bien tout ce que tu vois ? Un calque à
  l'œil fermé ne doit pas tirer la vue vers une zone vide, et les coups de gomme
  ne comptent pas (ils ne portent pas d'encre).
- **QUESTIONS** : arbitrage n°15 — sur un **dessin minuscule**, `F` zoome jusqu'à
  le remplir (mesuré ×60). C'est la définition littérale d'« ajuster au contenu »
  et c'est réversible d'un second `F` : faut-il quand même plafonner
  l'agrandissement ?
- **PIÈGE** : refusé pendant un trait ou un glissement de sélection, avec le
  message « Terminez le geste pour cadrer ». Rien de visible (tous les calques
  masqués) → la vue ne bouge pas et un bandeau dit « Rien à cadrer — aucune encre
  visible ». Et **`⇧F` n'est pas la même chose** : c'est le plein écran (vague 7).

---

### Inertie du pan (le lâcher qui glisse) — 4.11

- **OÙ** : aucun contrôle — c'est un comportement de la caméra. Se produit sur
  clic-molette + glisser, `Espace` + glisser, et le pan à deux doigts sur surface
  tactile.
- **ACTIVER** : lancer la vue et relâcher en mouvement. Elle continue et
  s'amortit (τ = 320 ms : un lancer d'1 px/ms parcourt ~310 px en 1,12 s).
- **DÉSACTIVER** : ❌ **AUCUNE SORTIE TROUVÉE** — il n'y a pas d'interrupteur.
  Pour l'arrêter au coup par coup : **toute entrée reprend la main
  immédiatement** (poser le stylet, la molette, `Espace`, un clic n'importe où
  dans l'interface). Un lâcher **lent** ou **posé** ne lance rien du tout, ce qui
  est la façon de ne jamais la déclencher. Si tu la veux morte, c'est une
  constante à mettre à zéro dans le code, pas un réglage.
- **PERSISTE ?** : sans objet (pas de réglage).
- **QUOI JUGER** : trop mou, trop vif, ou juste ? C'est le point de ressenti n°1
  de la tranche. Vérifier aussi qu'un lâcher lent ne dérive pas d'un seul pixel.
- **QUESTIONS** : arbitrage n°14 — τ = 320 ms, un seul nombre à changer. Et : le
  pan **trackpad** (deux doigts qui défilent, sans clic) n'a **pas** d'inertie de
  notre fait, macOS ajoute déjà son propre momentum — c'est ton geste le plus
  fréquent, donc c'est toi qui dis si le résultat est bon.
- **PIÈGE** : après un à-coup système (grosse frame, changement d'onglet, capture
  d'écran), une glisse en cours peut sembler **repartir** au lieu de s'être
  poursuivie pendant le blocage — choix conservateur (jamais de saut, quitte à
  étirer). Autre détail assumé : faire défiler un **panneau** à la molette pendant
  une glisse l'arrête aussi.

---

### Pipette — 4.1 / 4.3

- **OÙ** : barre haute → **Brosses** → en bas du popover, bouton **« ⊙ pipette »**
  (à côté de « ✑ pression »). Chemin direct sans armement : **`⌥` + clic** sur le
  canvas. Troisième entrée : QuickMenu → « ⊙ Pipette ».
- **ACTIVER** : cliquer « ⊙ pipette ». Un message dit « Pipette armée — cliquez
  sur le canvas (Échap pour annuler) ». Trois indicateurs : le bouton s'allume, le
  bouton **réglages** de la barre latérale porte un **cerclage** (bleu Studio
  fermé, blanc Studio ouvert), et le curseur du canvas change.
- **DÉSACTIVER** : **Échap**, ou re-cliquer « ⊙ pipette », ou prélever une couleur
  (le prélèvement désarme). Note : `Échap` ferme d'abord le Studio s'il est
  ouvert — il faut alors un **second** Échap pour désarmer la pipette.
- **PERSISTE ?** : non.
- **QUOI JUGER** : le déménagement gêne-t-il (elle occupait le bouton du milieu de
  la barre latérale avant la 4.3) ? Les indicateurs se voient-ils dans les deux
  cas (Studio ouvert / fermé) ?
- **QUESTIONS** : arbitrage n°1 — pipette déménagée dans le popover + curseur
  dédié : valider ou non.
- **PIÈGE** : Studio ouvert et pipette armée, le **premier** clic sur le canvas
  **ferme le Studio et ne prélève pas** (c'est le filet du clic dehors) ; le
  second prélève. Et un défaut pré-existant mesuré : le **curseur de pipette** sur
  le canvas a été réparé en 4.3bis, mais si tu le vois disparaître au premier
  mouvement de souris, c'est une récidive — les deux autres indicateurs
  survivent de toute façon.

---

### Brush Studio — ouvrir, fermer, bloc d'essai — 4.3

- **OÙ** : barre latérale → **bouton du MILIEU** (deux glissières, infobulle
  « Réglages de la brosse — ouvrir / fermer »). Seconde entrée : barre haute →
  **Brosses** → **re-taper la brosse DÉJÀ active**. Troisième : QuickMenu →
  « ✎ Studio ». Pas de raccourci clavier.
- **ACTIVER** : taper le bouton du milieu. Le panneau s'ouvre en plein écran
  (880 × 520), le bouton reste allumé, et les popovers ouverts se referment.
- **DÉSACTIVER** : quatre sorties — **second tap** sur le bouton du milieu, la
  **croix** en haut à droite, **Échap**, ou un **clic dehors** (qui ne dépose pas
  de trait).
- **PERSISTE ?** : ni l'ouverture ni la section active ne sont persistées. Les
  traits d'essai du bloc sont perdus à la fermeture et au changement d'outil.
- **QUOI JUGER** : **le bloc d'essai dit-il la vérité sur le trait ?** Tracer un
  départ lent puis accéléré dans le bloc, puis le même geste sur le canvas à
  zoom 1 : même épaisseur, même réponse à la pression, mêmes bouts effilés. Si
  l'essai ment, tout le Studio ment. À juger aussi : les trois colonnes
  tiennent-elles sur l'écran du MacBook Air, et le bloc est-il assez grand pour un
  vrai geste ?
- **QUESTIONS** : arbitrage n°4 — le popover Brosses garde ses propres
  curseurs Taille/Opacité/Lissage : deux endroits pour régler la même chose.
  Faut-il que le popover perde ses curseurs au profit du seul Studio ?
- **PIÈGE** : quatre divergences **assumées** du bloc d'essai, à ne PAS prendre
  pour des bugs — (a) le lissé des bords diffère (antialiasing navigateur contre
  MSAA), (b) deux traits d'essai qui se croisent s'empilent à plat, sans la
  profondeur du moteur (un surligneur s'assombrira autrement que sur le canvas),
  (c) le bloc est toujours à l'échelle 1 (il ne dit rien du LOD ni du verrou
  d'épaisseur), (d) la gomme y montre sa **forme** en gris, elle ne simule pas
  l'effacement. Le bloc **se vide** quand on change d'outil : c'est voulu. Un
  bouton **« Effacer »** existe dans sa barre. Autre piège : le Studio, l'aide
  (`?`) et la Galerie s'excluent mutuellement — ouvrir l'un ferme l'autre (un
  bug de la vague 7 qui refermait le Studio dans le geste qui l'ouvrait a été
  corrigé récemment ; si tu le revois, c'est une régression).

---

### Studio → Propriétés (Taille / Opacité) — 4.3

- **OÙ** : Studio → première section de la colonne de gauche, **« Propriétés »**.
- **ACTIVER** : glisser « Taille » ou « Opacité ». Les traits **déjà tracés dans
  le bloc d'essai** changent d'épaisseur sous les yeux ; le canvas, lui, n'est
  jamais retouché.
- **DÉSACTIVER** : c'est une valeur, pas un mode. Retour à l'usine : Brosses →
  « Brosse → Réinitialiser ».
- **PERSISTE ?** : **NON** (mêmes champs que les curseurs de la barre latérale).
- **QUOI JUGER** : **une seule vérité** — régler la taille dans le Studio, le
  fermer : le curseur de la barre latérale est déjà à la bonne valeur. Et
  l'inverse : bouger le curseur de la barre (ou marteler `]`) pendant que le
  Studio est ouvert, son curseur suit. Rien ne doit jamais afficher deux valeurs
  différentes.
- **QUESTIONS** : —
- **PIÈGE** : les bornes changent d'une brosse à l'autre (Stylo 2-12 px,
  Surligneur 10-48 px) — la ligne « Bornes de taille » les annonce. Sous le lasso,
  tout est grisé et affiche « — ».

---

### Studio → Apple Pencil → Pression → épaisseur — 4.4

- **OÙ** : Studio → section **« Apple Pencil »** → première rangée, bouton
  **« Pression → épaisseur »**. Jumeau exact : barre haute → Brosses → bouton
  **« ✑ pression »** en bas du popover.
- **ACTIVER / DÉSACTIVER** : c'est une **bascule** — le même bouton dans les deux
  sens, allumé = actif. Deux endroits, un seul état.
- **PERSISTE ?** : **NON.** Le champ `pressure` n'est écrit dans aucune clé
  `localStorage`. Il repart actif (sauf sur le Stylo technique, qui n'en a
  jamais) à chaque chargement. Il est en revanche **capturé par les emplacements
  de mémoire** (4.9).
- **QUOI JUGER** : pression coupée, la largeur devient constante et la courbe de
  pression ne fait plus rien. L'interface le fait-elle assez comprendre ?
- **QUESTIONS** : —
- **PIÈGE** : ce bouton n'est vivant qu'au **stylet**. À la souris et au doigt la
  pression est simulée par la vitesse, donc l'éteindre ou l'allumer peut ne rien
  changer de perceptible.

---

### Studio → Apple Pencil → Courbe de pression — 4.4

- **OÙ** : Studio → **Apple Pencil** → bloc **« Courbe de pression »** : rangée
  **Portée** avec deux boutons **« Cette brosse »** / **« Toutes »**, le carré du
  graphe, puis un pied avec le compteur de poignées et le bouton
  **« Réinitialiser »**.
- **ACTIVER** : choisir la portée, puis tirer une poignée dans le carré (cliquer
  ailleurs en ajoute une). L'effet est immédiat sur le prochain trait.
- **DÉSACTIVER** : bouton **« Réinitialiser »** — il rend la diagonale et le
  compteur annonce « neutre — 2/4 poignées ». **Il est grisé quand la courbe est
  déjà neutre**, ce qui est aussi l'indicateur « cette portée ne fait rien ».
  Attention : il ne réinitialise que la **portée affichée** — il faut le faire
  une fois sur « Cette brosse » et une fois sur « Toutes ».
- **PERSISTE ?** : **OUI** — `localStorage`, clé `encre-pression-v1`. Elle survit
  au rechargement, y compris en mode banc `?seed=`. Ce n'est pas une donnée du
  document : ⌘Z ne la défait pas, et les traits déjà posés ne bougent jamais.
- **QUOI JUGER** : c'est **la tranche du ressenti Wacom**. Une courbe tirée
  au-dessus de la diagonale = « main légère » (moins appuyer pour un trait plein) ;
  en dessous = « pointe dure ». Ta pression naturelle tombe-t-elle au milieu de la
  course ? Et le direct : tracer dans le bloc d'essai puis tirer la poignée sans
  retracer — l'encre doit se re-former sous la poignée sans saccade.
- **QUESTIONS** : arbitrage n°5 — chez Procreate la courbe globale est dans les
  Préférences (6 poignées) et celle de brosse dans le Studio (4 poignées). Ici les
  deux sont dans le Studio. **Doit-elle déménager maintenant que les Préférences
  existent** (Actions → Préférences, livrées en vague 10) ? Et la composition
  « globale d'abord, brosse ensuite » est notre choix, à confirmer.
- **PIÈGE** : **elle ne mord qu'au STYLET.** À la souris, une courbe dure ne change
  rien du tout — ce n'est pas une panne. Une poignée traînée **hors du carré**
  passe au rouge et disparaît au lâcher (c'est la suppression) ; les deux poignées
  des coins ne partent jamais.

---

### Studio → Apple Pencil → Inclinaison (tilt) — 4.13

- **OÙ** : Studio → **Apple Pencil** → bas de la section, titre **« Inclinaison »**
  : curseur **« Inclinaison → taille »** (0-100 %), curseur **« Seuil »** (0-85°,
  usine 45°), et la ligne de lecture **« Angle max vu cette session »**.
- **ACTIVER** : monter « Inclinaison → taille ». À 100 %, un stylet à plat (90°)
  triple la largeur.
- **DÉSACTIVER** : remettre **« Inclinaison → taille » à 0** — le curseur Seuil se
  grise alors tout seul, ce qui est l'indicateur que rien n'est actif. Second
  chemin : Brosses → « Brosse → Réinitialiser » remet aussi le tilt à zéro.
- **PERSISTE ?** : **OUI** — clé `encre-tilt-v1`, par brosse.
- **QUOI JUGER** : **d'abord, la question qui commande tout** : ton stylet
  remonte-t-il un angle ? Trace un trait dans le bloc d'essai et lis « Angle max
  vu cette session » — si elle dit « aucune inclinaison remontée », la tranche est
  inerte chez toi et ce n'est pas un bug. (La touche `d` donne la même
  information en direct pendant que tu dessines sur le canvas.) Ensuite : le seuil
  de 45° est-il au bon endroit pour ta main ? Un stylet tenu normalement (20-40°)
  ne doit **rien** changer.
- **QUESTIONS** : arbitrage n°17 — ta Wacom remonte-t-elle un angle ? le plafond
  ×3 et le seuil 45° sont-ils justes ? Et si l'angle affiché te paraît faux (une
  inclinaison franche qui lit 15°, ou qui saute), c'est la conversion à revoir —
  invérifiable sans ton matériel.
- **PIÈGE** : ça ne bouge que la **largeur**. Si tu attendais l'ombrage au crayon
  incliné (grain qui s'étale), c'est exactement ce qui manque, et c'est un
  chantier. L'azimut (la direction du penchement) n'est pas livré.

---

### Studio → Dynamique (vitesse → taille) — 4.5

- **OÙ** : Studio → section **« Dynamique »** → **un seul curseur**, « Vitesse →
  taille », de −100 % à +100 %, neutre au milieu. Une ligne « Effet » dit en clair
  ce que le réglage produit.
- **ACTIVER** : pousser le curseur d'un côté. À **droite**, les gestes RAPIDES
  s'affinent ; à **gauche**, ce sont les LENTS. Le signe ne dit pas « plus fin /
  plus épais », il dit **quel bout de la plage de vitesse s'affine**.
- **DÉSACTIVER** : ramener le curseur **au milieu (0 %)** — la ligne « Effet »
  annonce alors « aucun (trait uniforme) ». C'est l'indicateur de neutralité.
  Second chemin : « Brosse → Réinitialiser ».
- **PERSISTE ?** : **OUI** — clé `encre-dynamics-v1`, par brosse.
- **QUOI JUGER** : **est-ce que ça arrive au bon MOMENT ?** Si le trait s'affine
  trop tôt (dès qu'on bouge un peu) ou trop tard (seulement sur un geste
  violent), c'est la vitesse de référence qu'il faut corriger — dis lequel des
  deux. Vérifier aussi le tremblement : tracer très lentement en tremblant, le
  trait ne doit pas se mettre à palpiter.
- **QUESTIONS** : arbitrage n°6 — à réglage ÉGAL, l'effet est **trois fois plus
  marqué sur le Pinceau que sur la Gomme** (chaque brosse parcourt sa propre
  plage de largeur). Est-ce que ça se ressent comme incohérent d'une brosse à
  l'autre ? Si oui, il faut normaliser l'amplitude par brosse — c'est un choix de
  produit, pas un bug.
- **PIÈGE** : contrairement à la courbe de pression, **celle-ci agit AUSSI à la
  souris et au doigt** — dès qu'elle n'est plus au neutre, elle **remplace** la
  simulation de pression par la vitesse qui existait déjà. Si le trait souris te
  semble MOINS bon qu'avant **à réglage neutre**, c'est un bug, dis-le.

---

### Studio → Stabilisation (Lissage / Filtre / Expression / Stabilisation) — 4.6

- **OÙ** : Studio → section **« Stabilisation »** → quatre curseurs dans cet
  ordre : **Lissage** (StreamLine, existait avant), **Filtre de mouvement**,
  **Expression**, **Stabilisation**. Puis deux lignes de lecture : « Filtre :
  écart en travers » et « Stabilisation : retard ».
- **ACTIVER** : monter le curseur voulu. Le **Filtre** écrête les tremblements
  perpendiculaires sans moyenner (0 px de retard mesuré) ; la **Stabilisation**
  est une moyenne glissante qui **retarde franchement** (jusqu'à ~79 px à fond).
- **DÉSACTIVER** : ramener chaque curseur **à 0** — c'est la valeur d'usine des
  trois nouveaux, et les lignes de lecture affichent alors « aucun ». Le
  **Lissage**, lui, a une valeur d'usine **non nulle par brosse** (Stylo 30 %,
  Pinceau 40 %) : le remettre à 0 n'est PAS le neutre historique. Pour retrouver
  l'usine exacte : Brosses → « Brosse → Réinitialiser ».
- **PERSISTE ?** : Filtre / Expression / Stabilisation → **OUI**, clé
  `encre-stabilisation-v1`, par brosse. Le **Lissage → NON** (même champ que les
  curseurs de la barre, non persisté).
- **QUOI JUGER** : le point central est le **Filtre** — à 25 %, tracer une ligne
  lente en tremblant : le tremblement doit disparaître et **la pointe rester
  collée au stylet**. La moindre traîne est un défaut, pas un compromis. À 100 %,
  écrire un mot en cursive petit : les boucles doivent survivre.
- **QUESTIONS** : arbitrage n°7 — **la Stabilisation-moyenne mérite-t-elle
  d'exister ?** Elle retarde jusqu'à 79 px et **casse le QuickShape** (un cercle
  tracé puis maintenu ne se cristallise plus à 100 %, mesuré : 41 points au lieu
  de 65 — le filtre, lui, est inoffensif). Si elle ne te sert à rien, on la
  retire.
- **PIÈGE** : trois choses à ne pas prendre pour des bugs — (a) le **Filtre**
  arrondit les angles voulus de **8 px** (son rayon d'écrêtage), visible sur une
  équerre tracée d'un coup ; (b) **Expression** est grisé tant que le Filtre est à
  zéro ; (c) « filtre à fond + expression à fond » retarde autant que « pas de
  filtre du tout » (la stabilisation dimensionne sa fenêtre sur la vitesse APRÈS
  Expression). Et un **défaut pré-existant que cette section met au jour** : le
  **Lissage** retarde la pointe de ~2,7 px au réglage du Stylo, ~14 px au maximum
  — voir « Non livré », point 6bis.

---

### Studio → Stabilisation → Prédiction — 4.14

- **OÙ** : Studio → **Stabilisation** → **tout en bas**, après un titre
  « Prédiction » : curseur **« Prédiction »**, 0 à 20 ms par pas de 2, et la
  lecture « Avance à 2,5 px/ms ».
- **ACTIVER** : monter le curseur. La lecture annonce l'avance en pixels
  (12 ms → « ~30 px devant la pointe »).
- **DÉSACTIVER** : ramener à **0** — la valeur affichée devient « éteinte » et le
  trait redevient **bit-identique** à ce qu'il était avant la tranche. **C'est la
  valeur d'usine** : si tu n'y touches pas, la fonction n'existe pas.
- **PERSISTE ?** : **OUI** — clé `encre-prediction-v1`. **Réglage GLOBAL**, pas par
  brosse (c'est ta latence, pas une propriété de stylo), et il s'applique **aussi
  aux pages de banc `?seed=`**. Si tu le laisses allumé, il l'est partout.
- **QUOI JUGER** : **l'A/B est LE test.** À 0, tracer vite en zigzag et en
  spirale ; puis à 12 ms, refaire exactement les mêmes gestes, plusieurs
  aller-retours (le premier essai ment toujours). **La pointe colle-t-elle
  mieux ?** Si tu ne vois aucune différence, dis-le : ta chaîne écran+stylet est
  déjà assez rapide et la fonction ne mérite pas d'être allumée.
- **QUESTIONS** : arbitrage n°18 — faut-il l'allumer **d'usine**, et à combien ?
  Et : la **rétractation de fin de trait** (jusqu'à ~30 px au lâcher en pleine
  vitesse, quand le provisoire prédit est remplacé par le vrai) gêne-t-elle ?
  C'est la question qui décide du défaut.
- **PIÈGE** : la rétractation en fin de geste **se voit** et c'est annoncé, pas un
  bug. Sur un trait **très long** (10-20 s sans lever), la rétractation demande
  3 frames au lieu d'une (1,0 ms/frame à 3 000 points, 2,0 ms à 6 000) : si tu
  sens un micro-accroc au moment où tu t'arrêtes, c'est là. La touche `d` est le
  **seul** témoin visible — une prédiction est invisible en tant que telle.

---

### Studio → Effilage (fuseaux d'extrémité) — 4.7

- **OÙ** : Studio → section **« Effilage »** → curseurs **« Fuseau de début »**,
  **« Fuseau de fin »**, bouton **« Lier »** (« Les deux ensemble »), curseur
  **« Pointe »**, puis la lecture « Longueurs obtenues » en px.
- **ACTIVER** : monter une longueur. Les valeurs sont en **multiples de la taille
  de brosse** (0 à ×3), pas en pixels.
- **DÉSACTIVER** : **il n'y a pas d'état neutre à 0.** Les valeurs d'usine sont
  les constantes historiques de chaque brosse, qui ne sont pas nulles — mettre
  les deux longueurs à 0 donne un trait franc des deux bouts (un feutre), ce
  **n'est pas** le trait d'avant la tranche. Pour revenir à l'usine exacte :
  Brosses → **« Brosse → Réinitialiser »**. « Lier » se dé-clique par un second
  clic.
- **PERSISTE ?** : **OUI** — clé `encre-effilage-v1` (elle porte aussi la
  **forme d'embout** de la 4.8), par brosse, avec relecture défensive.
- **QUOI JUGER** : **le test qui compte** — poser un trait bien visible, puis,
  sans l'effacer, pousser les fuseaux à fond : le trait ne doit **pas broncher**.
  Puis zoomer fort et revenir (ça force le moteur à tout recalculer) : toujours
  pas un pixel de différence. Si tu vois un trait ancien changer d'épaisseur,
  c'est grave, dis-le tout de suite.
- **QUESTIONS** : arbitrage n°9 — la plage 0 → ×3 est-elle la bonne (si tout se
  joue dans le premier tiers du curseur, c'est le maximum qu'il faut baisser) ? Le
  réglage **« Pointe »** sert-il vraiment, ou « fuseau long + pointe épaisse »
  revient-il à « pas de fuseau » ? Et veux-tu un **Touch Taper** (fuseaux
  différents au doigt/souris) — non livré, jugé prématuré.
- **PIÈGE** : sur un **trait court**, le moteur borne les fuseaux à 40 % de la
  longueur du tracé pour ne jamais l'avaler — un point posé rapidement reste
  visible, ce n'est pas le réglage qui échoue. La **gomme** a aussi ses fuseaux
  (0 par défaut).

---

### Studio → Forme (embout rond / rectangulaire) — 4.8

- **OÙ** : Studio → section **« Forme »** → rangée **« Embout »**, deux boutons
  **« Rond »** et **« Rectangulaire »**.
- **ACTIVER** : cliquer « Rectangulaire ». Les extrémités et les virages
  deviennent francs, coupés droit.
- **DÉSACTIVER** : cliquer **« Rond »**. Le bouton actif est visible par sa
  teinte (règle de feuille, pas de fond en ligne). Attention au **défaut d'usine
  par brosse** : le Surligneur est rectangulaire **depuis toujours**, les trois
  autres et la gomme sont rondes — « Rond » n'est donc pas le neutre universel.
  Retour à l'usine de la brosse : Brosses → « Brosse → Réinitialiser ».
- **PERSISTE ?** : **OUI** — voyage dans la même clé que l'effilage
  (`encre-effilage-v1`, 5e valeur), par brosse, gomme comprise.
- **QUOI JUGER** : sur la **gomme** en rectangulaire, effacer en travers d'un
  aplat : les bords de la trace doivent être coupés droit. C'était le seul manque
  de parité que la source nommait et qui était livrable — le moteur savait le
  faire, ce n'était simplement pas choisissable.
- **QUESTIONS** : arbitrage n°10 — la forme d'embout sur les brosses **non
  surligneur** (Stylo, Pinceau, Technique) : est-ce que ça donne des brosses
  utilisables, ou est-ce que ça n'a de sens que pour le surligneur ?
- **PIÈGE** : —

---

### Studio → Gomme (mode Pixel / Trait) — 4.1, re-logé en 4.3

- **OÙ** : deux endroits, un seul état. (a) Studio → section **« Gomme »**
  (visible **uniquement** quand la gomme est l'outil actif) → rangée **« Mode »**,
  boutons **« Pixel »** / **« Trait »**. (b) barre haute → **Brosses** → rangée
  **« Gomme »** du popover, mêmes deux boutons.
- **ACTIVER** : passer à la gomme (`e` ou bouton Gomme), puis choisir le mode.
  **Pixel** efface au passage comme un pinceau ; **Trait** retire le trait entier
  touché.
- **DÉSACTIVER** : ce n'est pas une bascule on/off — c'est un choix entre deux
  modes. L'usine est **Pixel**. Sortir de la gomme : `b` ou le bouton Brosses.
- **PERSISTE ?** : **NON.** Le mode repart sur « Pixel » à chaque chargement
  (aucune écriture `localStorage` pour `eraserMode`). En revanche la **portée**
  de la gomme (« Calque actif » / « Tous les calques », rangée juste en dessous,
  vague 6) **persiste**, clé `encre-gomme-portee-v1` — si la gomme mord soudain
  sur d'autres calques, c'est ce réglage-là, gardé d'une session précédente.
- **QUOI JUGER** : le bouton actif se voit-il vraiment (c'était le défaut 9bis :
  les deux boutons rendaient la même couleur) ? Et le point de fond : les réglages
  4.4-4.7 sur une gomme (courbe de pression, dynamique, filtre, fuseaux) ont-ils
  du **sens**, ou encombrent-ils ?
- **QUESTIONS** : arbitrage n°10 (seconde moitié) — parité ou encombrement pour
  les réglages de brosse sur la gomme ? Arbitrage n°11 — l'**opacité de gomme**
  (gommage partiel) est **impossible en l'état** et son curseur est grisé avec
  l'explication en clair dans la section : c'est le quatrième mur de la même
  famille (voir « Non livré »).
- **PIÈGE** : la section « Gomme » du Studio **disparaît** de la colonne quand tu
  changes d'outil, et le Studio retombe alors sur la première section. Ce n'est
  pas une perte de réglage.

---

### Popover Brosses → Mémoire (4 emplacements par brosse) — 4.9

> ⚠️ **Ce popover ne s'appelle « Bibliothèque » nulle part dans l'interface** —
> le mot était une commodité de rédaction et il envoyait chercher un panneau qui
> n'existe pas (`tools.ts:1275`). Corrigé le 2026-08-02. Une vraie bibliothèque
> de brosses, elle, est un **chantier ouvert** : cf. `docs/gate-manuel-constats.md`
> § C.

- **OÙ** : barre haute → **Brosses** → dans le popover, rangée **« Mémoire »**
  avec quatre boutons.
- **ACTIVER** : régler la brosse comme tu l'aimes, puis taper un emplacement
  marqué **`+`** : il devient bleu et affiche **`−`**. Le bleu veut dire « ce que
  tu as sous la main est exactement ce qui est rangé là ». Un emplacement plein
  mais différent de l'état courant affiche son **numéro** : le taper **rappelle**.
- **DÉSACTIVER** : taper un emplacement **BLEU** le **vide** (il repasse à `+`).
  Tes réglages vivants, eux, ne bougent pas — c'est ce qui rend le geste sans
  risque : retaper le même bouton le réenregistre à l'identique. ⚠️ **il n'y a
  pas de ⌘Z sur cette suppression.**
- **PERSISTE ?** : **OUI** — clé `encre-presets-v1`, par brosse, relecture
  défensive (bornes du modèle + retour sur la grille des curseurs).
- **QUOI JUGER** : rappeler un emplacement doit rendre **chaque** réglage — les
  douze, courbe de pression et tilt compris. Vérifie-les un par un dans le Studio.
  Et : un trait **déjà posé** ne doit pas broncher quand tu rappelles un
  emplacement très différent, ni tout de suite, ni après un zoom avant/arrière.
- **QUESTIONS** : arbitrage n°12 — « retaper = oublier » sans ⌘Z te surprend-il ?
  Le bouton Reset est-il au bon endroit (dans ce popover) ? **Faut-il pouvoir
  nommer les emplacements** (la source ne nomme pas ses repères ; l'infobulle
  décrit le contenu à la place) ?
- **PIÈGE** : sous le **lasso**, les quatre boutons sont grisés (pas de brosse), et
  l'infobulle le dit. Chaque brosse a ses propres quatre emplacements, gomme
  comprise : le Pinceau ne voit pas ceux du Stylo. L'indicateur bleu est **dérivé
  par comparaison**, pas par un drapeau — si tu tires une poignée de courbe dans
  le Studio, l'emplacement se dé-bleuit tout seul, c'est normal.

---

### Popover Brosses → Brosse → Réinitialiser — 4.9

- **OÙ** : barre haute → **Brosses** → rangée **« Brosse »**, bouton
  **« Réinitialiser »**, juste sous la rangée Mémoire.
- **ACTIVER** : le cliquer. Il rend à la brosse courante ses réglages d'usine —
  taille, opacité, lissage, pression, courbe de pression, dynamique,
  stabilisation ×3, effilage ×3 + lien, forme, tilt.
- **DÉSACTIVER** : sans objet, c'est une action ponctuelle. Elle est annulable par
  ⌘Z pour ce qui touche au document — mais les réglages de la **main** (courbe,
  dynamique, stabilisation, tilt) ne sont pas dans l'historique : pour les
  retrouver, il faut les avoir rangés dans un emplacement de Mémoire **avant**.
- **PERSISTE ?** : la remise à l'usine réécrit les clés persistées concernées.
- **QUOI JUGER** : c'est **la sortie universelle de toute cette vague** — le
  bouton qui te ramène au neutre quand un test en a contaminé un autre. Vérifie
  qu'il rend bien TOUT (pas seulement taille/opacité).
- **QUESTIONS** : —
- **PIÈGE** : il est **grisé** quand la brosse est déjà d'usine — c'est aussi un
  indicateur (« cette brosse n'a rien de modifié »). Il ne porte que la brosse
  **courante** : il faut le faire une fois par brosse, gomme comprise. Et il ne
  touche **pas** à la courbe de pression **globale** (portée « Toutes ») : celle-là
  se remet par son propre bouton Réinitialiser dans le Studio.

---

### QuickMenu radial (`q`) — 4.10

- **OÙ** : touche **`q`**. Le menu s'ouvre au **centre de l'écran**, position
  fixe, six secteurs. Défauts : ＋ Calque, ⧉ Dupliquer, ⤓ Fusionner, ⌫ Vider,
  ⊘ Désélectionner, ↶ Annuler.
- **ACTIVER** : deux gestes distincts. **Tap bref** sur `q` : le menu **reste**
  ouvert, tu choisis au clic. **Maintien** (> 250 ms) + glisser la pointe sur un
  secteur + relâcher `q` : l'action part au relâché — c'est le geste de mémoire
  musculaire.
- **DÉSACTIVER** : cinq sorties — **`q`** de nouveau, **Échap**, un **clic
  dehors** (qui ne dépose pas de trait), le **choix d'une action**, et un
  changement d'onglet (`blur`).
- **PERSISTE ?** : le menu non, mais **l'assignation des six secteurs OUI** — clé
  `encre-quickmenu-v1`, relecture défensive (une action inconnue devient
  « Aucune action », nommée).
- **QUOI JUGER** : le mode maintien+glisser tombe-t-il sous la main, ou faut-il
  changer le seuil de 250 ms ? Un `q` bref ne doit **jamais** valider tout seul ce
  que la souris survole.
- **QUESTIONS** : arbitrage n°13 — seuil 250 ms ? position **fixe au centre**
  (chez Procreate le menu s'ouvre sous le doigt, mais notre déclencheur est une
  touche) ? **faut-il aussi un bouton dans la barre haute** pour l'atteindre à la
  souris sans clavier ? Et : **les six défauts sont-ils les bons** ? Tout est
  réassignable, mets-y ce que ta main réclame.
- **PIÈGE** : pendant un trait, `q` est **refusé** avec le message « Terminez le
  geste pour ouvrir le menu ». Dans un champ de saisie (renommage de calque), il
  n'ouvre rien. Les secteurs **indisponibles** (Fusionner sur le calque du fond,
  Désélectionner sans sélection, Annuler sans historique) sont **atténués** et ne
  font rien — mais ils restent réassignables, c'est voulu. Enfin : la touche `q`
  **n'est pas listée dans l'aide-mémoire `?`** (vérifié).

---

### QuickMenu → réassigner un secteur — 4.10

- **OÙ** : `q` → **appui long (~450 ms)** sur un secteur → la liste des
  **19 actions** disponibles s'affiche.
- **ACTIVER** : maintenir un secteur, puis choisir une action dans la liste.
- **DÉSACTIVER** : refaire un appui long et remettre l'action voulue, ou choisir
  **« — » (Aucune action)**. ❌ **Aucun bouton « rétablir les six défauts »
  n'existe** : si tu veux le jeu d'origine, il faut réassigner les six à la main
  (＋ Calque, ⧉ Dupliquer, ⤓ Fusionner, ⌫ Vider, ⊘ Désélectionner, ↶ Annuler), ou
  vider la clé `encre-quickmenu-v1` du navigateur.
- **PERSISTE ?** : **OUI** — `encre-quickmenu-v1`, ça survit au rechargement.
- **QUOI JUGER** : l'appui long ne doit **pas** déclencher, en plus, l'action du
  secteur. Le catalogue de 19 couvre-t-il ce que ta main réclame ?
- **QUESTIONS** : —
- **PIÈGE** : les 19 actions appellent toutes leur chemin existant (aucun second
  chemin) — dont « ⇔ Épaisseur » et « ⤢ Ajuster », qui sont exactement `k` et `F`.
  Assigner deux fois la même action à deux secteurs est possible et n'est pas
  signalé.

---

### Scrub à trois doigts (vider le calque) — 4.15

- **OÙ** : geste **multi-touch** : trois doigts posés sur le canvas, va-et-vient
  latéral (3 demi-tours × 40 px dans la même seconde).
- **ACTIVER** : le geste lui-même. Il vide le **calque actif** en un seul pas
  d'undo, et un message le dit dans les deux cas (« vidé » / « déjà vide »).
- **DÉSACTIVER** : ✅ **une vraie sortie existe désormais** (vague 10) : Actions →
  **Préférences** → section Gestes → case **« Frottement à 3 doigts »**, à
  décocher. Bouton « Remettre à l'origine » à côté. Le geste lui-même est
  annulable par ⌘Z.
- **PERSISTE ?** : le réglage **oui** (clé `encre-prefs-v1`). Les quatre taps
  (2/3/4/5 doigts) y sont aussi devenus réassignables, avec un seuil de durée.
- **QUOI JUGER** : ⚠️ **injouable sur ton Mac** — un trackpad n'envoie pas
  d'événements tactiles au canvas. Ce que tu peux vérifier : la **non-régression**
  (⌘Z / ⇧⌘Z et les boutons de la barre latérale intacts, pan/zoom inchangé), et le
  **chemin de vidage** lui-même par QuickMenu (`q` → « ⌫ Vider ») ou clic droit
  sur une rangée du panneau Calques → « Vider le calque » — le scrub n'appelle
  rien d'autre.
- **QUESTIONS** : arbitrage n°20 — **accepter sur la foi du banc, ou réserver
  jusqu'au test tablette ?** C'est la seule tranche de la vague que tu ne peux pas
  juger. Si tu veux la refuser tant qu'elle n'est pas passée sous une vraie main,
  c'est légitime.
- **PIÈGE** : effet de bord **déclaré et mesuré** — les positions des doigts sont
  désormais tenues à jour à trois doigts, donc le passage 3→2 doigts ne saute plus
  (204 px → 4 px). C'est une amélioration du pan tactile, pas un effet du scrub.

---

### Zoom molette / pincement — calibrage Endless Paper — 4.16

- **OÙ** : molette et pincement trackpad sur le canvas. Aucun réglage d'UI —
  **cette tranche n'a changé aucune ligne de code**, c'est une vérification.
- **ACTIVER** : molette, `ctrl` + molette, ou pincement à deux doigts.
- **DÉSACTIVER** : sans objet.
- **PERSISTE ?** : sans objet (la caméra, elle, est restaurée d'une session à
  l'autre par IndexedDB depuis l'étape 5).
- **QUOI JUGER** : **le point qui compte — le zoom n'a pas changé.** Ça doit être
  exactement ce que tu connais depuis l'étape 2. Si quoi que ce soit te paraît
  différent, c'est une régression et il faut le savoir tout de suite. Mesuré :
  un cran = ×1,25 / ×0,75, trois crans = ×1,953125 (la valeur de vérification de
  la source), lissage à 90,0 ms.
- **QUESTIONS** : arbitrage n°21 — **le pincement trackpad RAPIDE.** Nous bornons
  le delta à ±120, ce qu'EP ne fait pas : sur un pincement très rapide notre zoom
  est plus sage (×1,19 contre ×1,31, et ×0,81 au dézoom contre ×0,53). **Pince
  aussi vite que tu peux** : mou, ou juste ? Correctif d'une ligne si tu veux la
  brutalité d'EP. Deuxième point : un **défilement vertical très rapide et
  parfaitement vertical** peut être pris pour un cran de souris et **zoomer au
  lieu de panner** (mesuré en laboratoire) — as-tu déjà eu ce zoom surprise ?
  Troisième : la molette **au-dessus des panneaux** les fait défiler normalement
  chez nous, là où EP la confisque partout — c'était ta demande, toujours
  d'accord ?
- **PIÈGE** : la vague 6 a ajouté la **rotation** du canevas (`R` + glisser,
  pincement à deux doigts tourné). Si la vue te paraît de travers pendant un test
  de zoom, c'est elle : `⇧R` redresse, ou la pastille d'angle en haut à droite.

---

### Non livré dans cette vague

- **12b — rotation du canvas** : **versée en vague 6** (chantier moteur : la
  caméra n'a aucun angle, 7 sites de layout posent en translation+échelle pure,
  le culling passerait d'un rectangle aligné à l'AABB d'un quad tourné, jusqu'à
  ×2 de surface requêtée à 45°). Elle **a bien été livrée depuis** — `R` +
  glisser, `⇧R` pour redresser, pastille d'angle. Arbitrage n°16 : valider le
  report *a posteriori*.
- **Ruler Snap** : **versé en vague 6**, même sous-système que le
  Snapping/Magnetics. Livré depuis sous le nom **« Accrocher les traits »**
  (bouton aimant de la barre latérale, éteint par défaut). Arbitrage n°20, seconde
  moitié.
- **6bis — StreamLine `last: true`** : **non corrigé, à arbitrer.** Vérifié dans le
  code : `last: true` n'apparaît nulle part. La pointe est retardée de ~2,7 px au
  réglage du Stylo (30 %) et ~14 px au maximum (75 %), à 2 px/ms — **depuis
  l'étape 1**. Corriger change la géométrie de **tous** les traits, donc c'est une
  tranche à part. Arbitrage n°8.
- **14bis — le `pointerup` n'est jamais ingéré** : **non corrigé, à arbitrer.**
  Vérifié dans le code (`main.ts:11288`, `void e`) : la position du relâché est
  écartée, le trait s'arrête au dernier `pointermove`. Petit trou au lâcher,
  antérieur à la prédiction. Corriger déplacerait la **fin** de tous les traits.
  Arbitrage n°19.
- **4bis — ResizeObserver du pad** : **sans objet, mesuré** (le pad est immunisé :
  6 configurations, écart 0,0). Aucun diff — un correctif sans sujet aurait été
  le « tant qu'on y est » que le protocole interdit.
- **Le mur « alpha par sommet + compositing ordonné »** — **cinq fonctionnalités
  refusées pour une seule et même raison**, chacune expliquée en clair dans son
  panneau : vitesse → **opacité** (4.5), **opacité d'effilage** (4.7), **opacité de
  gomme / gommage partiel** (4.8, dérivé : 7 passes de rendu au lieu d'une sur un
  cas de 6 coups de gomme entrelacés), inclinaison → **opacité** (4.13), et
  l'AlphaFilter global. Notre trait est un ruban à opacité unique composé en une
  passe. **Arbitrage n°11 : un seul chantier les lèverait toutes les cinq —
  vaut-il la peine ?**
- **Inclinaison → Gradation et Bavure** (4.13) : hors de portée et nommés — la
  gradation est du **grain** qui s'étale (nous n'avions pas de grain à l'époque ;
  un grain « Texturized » est arrivé en vague 8, mais ce n'est pas celui-là), la
  bavure demande un **moteur humide** que nous n'avons pas.
- **Azimut du stylet** (4.13) : écarté et argumenté — notre embout
  « rectangulaire » coupe les extrémités, ce n'est pas un biseau orientable. Il
  faudrait une pointe elliptique, c'est-à-dire le chapitre *Shape* du handbook,
  plus 2 canaux par point.
- **Touch Taper** (4.7) : fuseaux différents au doigt/souris — non fait, jugé
  prématuré (notre fuseau s'applique déjà pareil quel que soit le pointeur).
  Arbitrage n°9.
- **Sets de brosses, duplication, import/export `.brush`, Recent/Pinned,
  recherche** (4.9) : écartés et argumentés — nous avons **4 moteurs fixes** plus
  la gomme, pas une collection ouverte de fichiers. Les sets ne deviennent utiles
  qu'avec la duplication, qui suppose des brosses-données et non des moteurs
  codés. L'import/export est rangé en vague 7 (format d'échange).
- **Profils multiples du QuickMenu** (4.10) : écartés, même raisonnement que les
  sets — ils servent qui a déjà plusieurs configurations, et nous en avons une.
- **Tap à 4 doigts comme second déclencheur du QuickMenu** (4.10) : techniquement
  à portée mais **injouable sur ta machine** (un tap de trackpad n'est pas un
  événement tactile sur le canvas) ; consigné dans `docs/tests-tablette.md`.
  Vérifié : le tap à 4 doigts est devenu **configurable** en vague 10 (Actions →
  Préférences → Gestes), mais son catalogue d'actions ne contient **pas**
  « ouvrir le QuickMenu » — donc toujours non livré.

---

### Réserves à garder en tête pendant tout le parcours

- Tous les fps de la vague ont été mesurés **sous SwiftShader** (rasterisation
  logicielle) : le 60/120 réel, c'est ta machine qui le dira.
- Le **tactile** (scrub, tap 4 doigts, pincements fins) est hors banc.
- Ordre de passage conseillé par le dossier de gate : **le neutre d'abord** —
  sans rien régler de neuf, dessiner 2 minutes. Le trait d'hier, le zoom de
  l'étape 2, l'undo, les calques : rien ne doit avoir bougé. C'est la promesse
  bit-identique de toute la vague.

---

## VAGUE 5 — couleurs avancées

> **Comment lire cette section.** Tout ce qui suit vit dans UN seul panneau (le
> panneau Couleurs) sauf trois entrées : la Dynamique de couleur (Brush Studio),
> la Pipette à loupe (canvas) et le ciblage du fond de canvas (panneau Calques).
> Le panneau Couleurs a **cinq onglets** — Disque · Classique · Harmonie ·
> Valeur · Palettes — et **une seule barre de retour** : `Échap`, qui referme
> tout, y compris la fenêtre détachée.
>
> **Note de référencement des questions.** Le § *Arbitrages* de
> `docs/tests-vague5.md` (lignes 824-840) est resté un **gabarit en
> commentaire** : les arbitrages n'y sont ni numérotés ni recopiés. Les
> questions ci-dessous citent donc leur source telle qu'elle apparaît dans le
> dossier (« divergence assumée (2) de la T6 », « question de gate de la T5 »),
> pas un numéro global.
>
> **Ce que les vagues 6-10 ont changé à la vague 5** (deux points, vus dans le
> code) : (a) le **thème de canvas** pilote désormais aussi l'apparence de
> l'interface quand le réglage d'apparence est sur « suivre le canvas »
> (`palette.ts:900` → `theme.ts:167`, vague 10 T3) ; (b) chaque changement de
> couleur active peut **annoncer son nom** en bandeau si l'option
> d'accessibilité est cochée (`palette.ts:2175`, vague 10 T6 — **éteinte par
> défaut**).

---

### Panneau Couleurs — la coquille à onglets — 5.1

- **OÙ** : barre du haut → bouton pastille de couleur (`btn-couleur`, infobulle
  « Couleur (C) »). Raccourci clavier : **`C`**. Troisième chemin : maintenir
  **`q`** (QuickMenu) → secteur **« ◍ Couleurs »**. Le panneau contient, de haut
  en bas : en-tête (carrés primaire/secondaire + carré « précédente » + champ
  hexadécimal + bouton `⇱`), la vue de l'onglet actif, l'History, le pied de
  palette, puis la barre des 5 onglets.
- **ACTIVER** : presser `C` (ou cliquer la pastille de la barre). Le sélecteur
  s'ouvre **directement déplié** — il n'y a plus de gros pastillon à cliquer
  pour le déplier.
- **DÉSACTIVER** : re-presser `C`, re-cliquer le bouton de la barre, ou `Échap`.
  Ouvrir un autre panneau (Calques par `L`) le referme aussi — **sauf s'il est
  détaché**, voir l'entrée « Color Companion ».
- **PERSISTE ?** : l'ouverture, **non** (le panneau est fermé au chargement).
  L'**onglet actif**, **oui** — `localStorage` `encre-couleur-ui-v1`
  (`palette.ts:1518`), avec le mode d'harmonie et le choix Compact/Cards. Un
  onglet inconnu retombe sur Disque.
- **QUOI JUGER** : un seul geste ouvre la maison entière — est-ce que c'est plus
  rapide qu'avant, ou est-ce que le grand panneau gêne quand tu voulais juste
  taper une pastille ? La barre d'onglets tient sur **deux rangées** : est-ce
  qu'elle encombre ?
- **QUESTIONS** :
  1. *(T1, divergence (1))* Le sélecteur est TOUJOURS déplié et la vue compacte
     « juste les 6 pastilles » a disparu — la veux-tu de retour ? (c'est une
     ligne)
  2. *(T1, divergence (2) ; redite en T4)* Le champ hexadécimal reste dans
     l'en-tête COMMUN, visible sur les cinq onglets ; chez Procreate il ne vit
     que dans l'onglet Valeur. Tu gardes ou tu l'enterres ?
  3. *(T1, divergence (3))* Une couleur choisie ailleurs (pastille, touche 1-6,
     pipette) est maintenant ADOPTÉE par le modèle du sélecteur — le réticule
     saute dessus. C'était deux vérités avant. OK ?
  4. *(T6, défaut pré-existant corrigé)* La barre d'onglets s'enroule sur deux
     rangées ; sans ça le 5ᵉ onglet sortait de l'écran (mesuré : 251 px pour 180
     utiles). Deux rangées, ça passe ?
- **PIÈGE** : le panneau ne se dessine **jamais** tant qu'il est fermé — si une
  couleur change au clavier panneau fermé, les réticules ne bougent qu'à
  l'ouverture. Ce n'est pas un retard, c'est la règle. Deuxième piège : les
  touches **1-6** ne font rien tant que le curseur est dans un champ de saisie
  (hexa, renommage) — c'est volontaire.

---

### Onglet Classique — carré saturation/luminosité + 3 curseurs — 5.1

- **OÙ** : panneau Couleurs → onglet **« Classique »** (2ᵉ de la barre du bas).
  Contient le carré sat/lum de toujours, puis trois curseurs à piste dégradée :
  **Teinte** (0-360°), **Saturation** (0-100 %), **Luminosité** (0-100 %).
- **ACTIVER** : ouvrir le panneau, cliquer l'onglet « Classique ».
- **DÉSACTIVER** : cliquer un autre onglet, ou fermer le panneau (`C` / `Échap`).
  Ce n'est pas un mode : rien ne reste armé quand on en sort.
- **PERSISTE ?** : **oui**, l'onglet choisi est mémorisé
  (`encre-couleur-ui-v1`) — rouvrir le panneau revient sur Classique. La couleur
  elle-même n'est **pas** persistée (voir « Piège » de l'entrée Thèmes).
- **QUOI JUGER** : le carré doit suivre le doigt exactement comme avant, sans
  saut ni accroc. Les trois pistes se **recolorent** quand les deux autres
  bougent (la piste montre le résultat) : est-ce lisible, ou est-ce que ça
  s'agite trop ?
- **QUESTIONS** : —
- **PIÈGE** : les gestes qui ont déjà cassé une fois sont à rejouer ici —
  relâcher HORS du panneau, quitter l'onglet Chrome en plein glissement. Après
  chacun, bouger la souris **sans rien presser** au-dessus du carré : si la
  couleur continue de changer, c'est un vrai bug (porteur de pointeur resté
  armé). Même test sur un curseur.

---

### Onglet Disque — anneau de teinte + disque sat/lum — 5.2

- **OÙ** : panneau Couleurs → onglet **« Disque »** (1er de la barre, et le
  **défaut**). Anneau extérieur = teinte ; disque intérieur = saturation
  (gauche→droite) et luminosité (bas→haut).
- **ACTIVER** : ouvrir le panneau — c'est ce qui s'affiche si tu n'as jamais
  changé d'onglet.
- **DÉSACTIVER** : cliquer un autre onglet, ou fermer le panneau. Aucun état
  armé.
- **PERSISTE ?** : **oui** (l'onglet actif, `encre-couleur-ui-v1`).
- **QUOI JUGER** : partir de l'anneau et glisser vers le centre — **seule la
  teinte doit bouger** ; la saturation et la luminosité restent où elles
  étaient. Puis le contraire : partir du disque et sortir vers l'anneau, la
  teinte ne doit pas sauter. La zone appartient à l'endroit où le geste a
  commencé.
- **QUESTIONS** :
  1. *(T2, divergence assumée d'orientation)* Chez nous la teinte 0 (rouge) est
     **en haut** et tourne dans le **sens horaire** — choisi pour que le
     complémentaire tombe en bas. Procreate ne documente pas la sienne. Ça te
     va ?
  2. *(T2, mur n°8 du plan)* La roue Endless Paper à **119 couleurs
     DISCRÈTES** n'a pas été faite : notre disque continu la contient, mais offrir
     les deux ferait deux vérités. La veux-tu quand même (c'est une grille de
     snapping, quelques lignes) ?
- **PIÈGE** : les **quatre coins** du carré sat/lum tombent hors du cercle et ne
  sont donc **pas atteignables** au doigt ici. Quand la couleur courante est un
  de ces coins (blanc pur venu d'une pastille), le réticule se pose au bord **en
  pointillés** pour dire qu'il ne montre pas la valeur exacte — ce n'est pas un
  bug d'affichage. Le double-clic (entrée suivante) est la sortie prévue.

---

### Double-clic dans le disque = valeurs pures (snapping) — 5.2

- **OÙ** : panneau Couleurs → onglet Disque → **double-clic DANS le disque
  intérieur** (pas sur l'anneau).
- **ACTIVER** : double-cliquer. Saturation et luminosité tombent sur la grille
  du quart (0 / 25 / 50 / 75 / 100 %) et un **bandeau NOMME** ce qui a été
  atteint : « Blanc pur », « Noir pur », « Gris moyen », « Teinte pure », ou
  « Saturation 75 % · Luminosité 50 % ».
- **DÉSACTIVER** : sans objet — c'est une action ponctuelle, pas un mode. Pour
  revenir à la couleur d'avant : le carré **« précédente »** de l'en-tête la
  montre, ou reprends-la dans l'History. **⌘Z n'annule pas un changement de
  couleur** (la couleur n'est pas le document).
- **PERSISTE ?** : sans objet (l'action ne laisse aucun réglage).
- **QUOI JUGER** : est-ce que le double-clic **prend** de façon fiable à la
  Wacom ? Le bandeau est la preuve : pas de bandeau = pas de snap.
- **QUESTIONS** : *(T2, relevé par la garde)* le déclencheur est un
  **double-clic**, dont la synthèse est moins fiable au stylet qu'à la souris. Si
  tu le rates souvent, veux-tu un second déclencheur (appui long, ou bouton) ?
- **PIÈGE** : le double-clic sur l'**anneau** ne snappe rien, **exprès**. Si tu
  double-cliques sur l'anneau et qu'il ne se passe rien, ce n'est pas une panne.

---

### Onglet Harmonie — 5 modes — 5.3

- **OÙ** : panneau Couleurs → onglet **« Harmonie »** (3ᵉ). Une roue, un curseur
  de **Luminosité** dessous, puis une rangée de cinq boutons : **Compl.** ·
  **Divisé** · **Analog.** · **Triade** · **Tétra.**, et une ligne d'aide.
- **ACTIVER** : cliquer l'onglet, puis cliquer le mode voulu. Taper un réticule
  **secondaire** en fait la couleur active. **⌥clic** sur un réticule secondaire
  l'envoie à la couleur **secondaire** (un bandeau le confirme) sans toucher au
  primaire.
- **DÉSACTIVER** : changer d'onglet ou fermer le panneau. **Il n'existe pas de
  mode « aucune harmonie »** : la roue affiche toujours un schéma, le plus sobre
  étant *Compl.* (un seul réticule secondaire). Ce n'est pas un état qui déborde
  ailleurs — les réticules ne vivent que dans cet onglet.
- **PERSISTE ?** : **oui**, le mode est mémorisé (`encre-couleur-ui-v1`) :
  choisir Triade, recharger la page, l'onglet Harmonie rouvre sur Triade.
- **QUOI JUGER** : le nombre de réticules et leur écartement doivent changer
  visiblement d'un mode à l'autre. Le curseur du dessous assombrit **toute** la
  roue.
- **QUESTIONS** :
  1. *(T3, point 2)* Cette roue n'est **pas** celle du Disque — ici la teinte
     tourne et la **saturation** s'éloigne du centre, la luminosité est au
     curseur. Une ligne sous la roue le dit. **Est-ce que la phrase suffit, ou
     est-ce que les deux onglets se ressemblent encore trop ?**
  2. *(T3, relevé par la garde)* La zone de capture d'un réticule secondaire
     fait **22 px** de diamètre effectif (la cible recommandée est plutôt 44).
     Dur à attraper ? L'élargir est un chiffre — mais en mode Analogue deux
     réticules ne sont qu'à 30° l'un de l'autre et se voleraient les taps.
- **PIÈGE** : se marche dessus avec **le ciblage du fond de canvas** — sous
  ciblage, un ⌥clic sur un réticule secondaire change **quand même** la couleur
  secondaire alors que les carrés de l'en-tête sont gelés : seul le bandeau
  transitoire le dit (voir la question de gate de la T5). Second piège : en
  cours de **glissement**, croiser un secondaire ne fait rien — le tap n'est
  testé qu'au **posé**.

---

### Onglet Valeur — TSL / RVB / hexadécimal — 5.4

- **OÙ** : panneau Couleurs → onglet **« Valeur »** (4ᵉ). Deux blocs : « TSL —
  sRGB » (T 0-360 avec une décimale, S 0-100, L 0-100) et « RVB 0-255 », chaque
  ligne = un curseur à piste dégradée + un champ numérique. Un **second champ
  hexadécimal** en bas.
- **ACTIVER** : cliquer l'onglet. Glisser un curseur, ou taper dans un champ et
  faire **Entrée** (ou sortir du champ).
- **DÉSACTIVER** : changer d'onglet ou fermer le panneau. Aucun état armé.
- **PERSISTE ?** : **oui** (l'onglet actif). Les valeurs, non — elles ne sont
  que la couleur courante, qui n'est pas persistée.
- **QUOI JUGER** : taper un code, changer d'onglet, revenir : le code doit être
  le même **caractère pour caractère**. Écrire dans l'hexa de l'en-tête doit
  changer celui de la vue Valeur immédiatement, et l'inverse.
- **QUESTIONS** : *(T4, divergence — déjà actée en T1)* deux champs hexadécimaux
  coexistent (en-tête + vue Valeur), là où Procreate n'en a qu'un. Tu gardes les
  deux ?
- **PIÈGE** : **les refus s'annoncent maintenant**. Taper « 999 » dans Rouge ou
  « bleu » dans l'hexa : un bandeau nomme **la saisie fautive** et la valeur
  d'avant revient. Avant cette tranche, une saisie hexa invalide ne faisait
  **rien** en silence — si tu te souviens de ce comportement, c'est lui le bug,
  pas le bandeau. Les nombres affichés sont des **arrondis** d'un modèle en
  flottant (les infobulles le disent) : un « 210° » relu n'est pas la vérité du
  modèle au dernier chiffre.

---

### Couleur primaire / secondaire — touche X — 5.5

- **OÙ** : panneau Couleurs → **en-tête**, les deux rectangles accolés à gauche :
  primaire (gauche), secondaire (droite). Raccourci clavier : **`X`**.
- **ACTIVER** : cliquer le carré **secondaire** = permuter. **`X`** = permuter.
  **⌥clic** sur le carré **primaire** = permuter aussi. Pour choisir la
  secondaire sans permuter : ⌥clic sur un réticule secondaire de l'onglet
  Harmonie.
- **DÉSACTIVER** : sans objet — la paire existe toujours ; permuter est son
  propre inverse (re-presser `X` remet tout en place).
- **PERSISTE ?** : **oui** pour la secondaire — `localStorage`
  `encre-couleur-secondary-v1` (`palette.ts:1251`). La **primaire**, non : au
  rechargement elle revient à `#1c1c1e` (voir « Piège » de l'entrée Thèmes).
- **QUOI JUGER** : la permutation doit être instantanée et sans clignotement,
  même en plein glissement dans une roue (le geste est soldé avant l'échange).
- **QUESTIONS** : *(T5, divergence assumée)* le carré « **actuelle** » de la T1 a
  **disparu** : la primaire EST la couleur en cours d'édition, deux carrés
  montraient la même valeur. Il ne reste que « précédente » (le petit carré à
  droite du groupe). OK ?
- **PIÈGE** : **`X` nu** permute, **`⌘X`** coupe une sélection au lasso — à
  vérifier que les deux ne se marchent pas dessus. `X` est ignoré quand le
  curseur est dans un champ de saisie. Second piège : **sous ciblage du fond de
  canvas**, les carrés de l'en-tête sont **gelés** (ils parlent de la brosse) —
  ils ne réagissent plus, et c'est voulu ; ils reprennent vie à la fermeture du
  panneau.

---

### History — les 10 dernières couleurs + Vider — 5.5

- **OÙ** : panneau Couleurs → sous la vue, la ligne « **History** » avec le
  bouton « **Vider** » à droite, puis dix créneaux.
- **ACTIVER** : rien à activer. Une couleur entre dans l'History au premier
  **USAGE ENGAGÉ** : un **trait terminé**, un **fond de canvas posé**, un
  **« Remplir le calque »** appliqué. Cliquer un créneau reprend sa couleur.
- **DÉSACTIVER** : **« Vider »** — le bandeau annonce combien de couleurs sont
  parties (« History vidée (7 couleurs) »). Vider une History déjà vide dit
  « History déjà vide ». Il n'y a **pas** d'option pour éteindre la capture.
- **PERSISTE ?** : **oui** — `localStorage` `encre-couleur-history-v1`
  (`palette.ts:1259`), plafond 10, entrée illisible ignorée sans casser la
  liste. **Vider est donc définitif au rechargement** (pas d'undo).
- **QUOI JUGER** : traîner un réticule pendant dix secondes ne doit **rien**
  mettre dans l'History. Poser un trait : sa couleur arrive en tête. Reprendre
  une couleur déjà là : elle remonte sans se dupliquer.
- **QUESTIONS** : *(T5, divergence assumée sur l'instant de capture)* le handbook
  Procreate ne dit pas QUAND une couleur entre dans l'History ; nous capturons à
  l'**usage engagé**, jamais au geste de choix. Chiffré : un seul glissement de
  réticule émet **25 valeurs distinctes** — capturer au geste remplirait **10
  créneaux sur 10** du même bleu. Tu confirmes ce choix ?
- **PIÈGE** : avec la **Dynamique de couleur** armée (5.9), la couleur qui entre
  dans l'History est celle **réellement posée par le trait**, pas celle de la
  palette — c'est voulu, mais ça surprend. Second piège : une couleur déjà en
  tête ne provoque **aucune écriture** — deux cents hachures de la même couleur
  = zéro écriture ; si tu t'attendais à voir « quelque chose bouger », il n'y a
  rien à voir.

---

### Réticule scindé du Disque — 5.5

- **OÙ** : panneau Couleurs → onglet Disque → le réticule du **disque
  intérieur** (pas celui de l'anneau).
- **ACTIVER** : rien à faire — il apparaît **dès que l'History n'est pas vide**.
  Moitié haute = la dernière couleur de l'History, moitié basse = la couleur en
  construction.
- **DÉSACTIVER** : **« Vider »** l'History le fait disparaître (le réticule
  redevient un simple cercle). C'est la seule sortie.
- **PERSISTE ?** : indirectement **oui** — il suit l'History, qui est persistée.
- **QUOI JUGER** : est-ce que la comparaison sert vraiment sous la pointe, ou
  est-ce que le cercle bicolore brouille la lecture du réticule ?
- **QUESTIONS** : —
- **PIÈGE** : **il n'existe pas tant que l'History est vide** — sur un
  `localStorage` neuf, un réticule simple n'est pas un bug. Le réticule grossit
  aussi (6 px → 8 px) quand il devient scindé.

---

### Onglet Palettes — palettes nommées — 5.6

- **OÙ** : panneau Couleurs → onglet **« Palettes »** (5ᵉ), ou **cliquer la
  ligne du pied** (« ✓ *nom de la palette* ») qui est présente sur les cinq
  onglets. La vue contient, de haut en bas : les 6 vignettes de thème, la ligne
  du thème courant, une ligne d'aide, les boutons Compact/Cards, la **liste des
  palettes**, « **+ Nouvelle palette** », puis les couleurs de la palette active.
- **ACTIVER** : cliquer une rangée = **activer** cette palette (coche dans un
  rond bleu). **Double-clic sur son nom** = renommer (Entrée valide, Échap
  restaure). **⧉** = dupliquer. **✕** = supprimer, qui devient un bouton rouge
  « **Confirmer** ». **Glisser une rangée** = réordonner (fantôme qui suit le
  curseur + espace pointillé à la destination — le geste des calques).
- **DÉSACTIVER** :
  - une palette activée par erreur : **cliquer une autre rangée**. La palette
    « **Défaut** » est toujours là comme repli.
  - un « Confirmer » armé par erreur : **ne rien faire 4 secondes** (il redevient
    ✕ tout seul), ou faire n'importe quelle autre action de palette.
  - une palette supprimée : **❌ AUCUNE SORTIE TROUVÉE** — la suppression n'a
    **pas d'undo** et le fichier est réécrit immédiatement. Les palettes sont
    des préférences, pas le document. La seule prévention est la confirmation en
    deux temps.
  - la palette « Défaut » ne se supprime ni ne se renomme (bouton désactivé,
    l'infobulle dit pourquoi) ; **sa sortie est la duplication** — la copie est
    modifiable.
- **PERSISTE ?** : **oui** — `localStorage` `encre-palettes-v2` (palettes, ordre,
  palette active). L'ancienne clé `encre-palette-v1` est **lue et jamais
  effacée** : tes anciennes pastilles perso remontent dans une palette nommée
  « **Perso** », dans le même ordre.
- **QUOI JUGER** : est-ce que le pied qui ne montre plus que la palette ACTIVE
  te va, ou est-ce que tu veux revoir les 6 fixes en permanence ? Et la
  confirmation à 4 s : assez de temps pour lire le bandeau et viser ?
- **QUESTIONS** :
  1. *(T6, divergence assumée (1))* Le pied ne montre plus que la palette
     **active** (modèle Procreate) au lieu des 6 fixes + les perso. Les 6 fixes
     restent à un tap dans l'onglet Palettes et sur les touches 1-6. Tu gardes ?
  2. *(T6, divergence assumée (2))* « + palette » sur la palette Défaut n'est pas
     **refusé** mais **aiguillé** : la couleur part dans une palette neuve « Ma
     palette » qui devient active. Tu préfères un refus sec ?
  3. *(T6, divergence assumée (3))* Supprimer la palette **active** ne refuse
     pas : la voisine devient active et le bandeau la nomme. OK ?
  4. *(T6, question de gate relevée par la garde ; **mise à jour par la T8**)*
     Les touches **1-6** adressent la palette **Défaut** — qui est désormais
     fournie par le THÈME (sur Carbon, `1` donne son blanc) — et **non** la
     palette active. Deux lectures défendables : « 1-6 = les six couleurs du
     thème, toujours les mêmes » contre « 1-6 = les six premières de ce que je
     regarde ». Laquelle veux-tu ? *(si tu veux l'active, c'est une ligne, avec
     repli sur la couleur du thème quand la palette en compte moins de six)*
  5. *(T6, à juger à la main)* La confirmation de suppression se désarme seule au
     bout de **4 s** — trop court ?
  6. *(T6, défaut pré-existant nommé)* Jusqu'ici la **13ᵉ** pastille perso jetait
     la plus ancienne **sans le dire** (plafond de 12, `customColors.shift()`).
     Le plafond a disparu, mais ce qui a déjà été jeté ne revient pas. C'est dit,
     pas réparable.
- **PIÈGE** : *(réserve ouverte, non corrigée)* cliquer la rangée de la palette
  **déjà active** ne désarme **pas** un « Confirmer » armé sur une **autre**
  rangée — celui-ci reste affiché jusqu'à son minuteur de 4 s. Rien ne part sans
  un second clic sur ce bouton-là : c'est une confirmation qui traîne, pas une
  suppression qui fuit. Second piège : si un bandeau d'**alerte** apparaît en
  haut de l'onglet (« le fichier de palettes était illisible… »), c'est la
  migration défensive — l'original **n'a pas été touché**, et l'alerte
  disparaît d'elle-même à la première modification qui le remplace.

---

### Vue Compact / Cards + noms de couleur — 5.6

- **OÙ** : panneau Couleurs → onglet Palettes → les deux boutons **Compact** /
  **Cards** au-dessus de la liste.
- **ACTIVER** : **Compact** = rangées de 10 pastilles (le défaut). **Cards** =
  rangées de 3 gros carrés avec le **nom** de la couleur. **Double-clic sur un
  nom** (en Cards) le remplace par le tien.
- **DÉSACTIVER** : re-cliquer **Compact**. Pour rendre un nom au calcul
  automatique : double-cliquer le nom et **le vider** (Entrée) — il redevient
  italique.
- **PERSISTE ?** : **oui** pour le choix Compact/Cards (`encre-couleur-ui-v1`) et
  **oui** pour les noms donnés (`encre-palettes-v2`, champ `nom` de chaque
  swatch).
- **QUOI JUGER** : le nom est en **italique** quand il est CALCULÉ (« Bleu »,
  « Gris clair », « Rouge sombre » — table de secteurs, approximative et elle le
  dit) et en **romain** quand c'est toi qui l'as donné. **Est-ce que les noms
  calculés tombent juste ?**
- **QUESTIONS** : —
- **PIÈGE** : sur la palette **Défaut** (fixe), les pastilles ne se retirent pas
  et les noms ne se changent pas — l'infobulle ne propose alors pas « clic droit
  : retirer ». Ce n'est pas une panne du clic droit.

---

### « + palette » et retrait d'une pastille — 5.6

- **OÙ** : panneau Couleurs → **pied**, bouton « **+ palette** » à droite du nom
  de la palette active.
- **ACTIVER** : cliquer « + palette » range la **couleur courante** dans la
  palette active, et le dit (« #xxxxxx ajoutée à « X » (7 couleurs) »).
- **DÉSACTIVER** : **clic droit** sur une pastille de la palette active la
  retire (bandeau « … retirée de « X » »). **Pas d'undo** — mais la couleur se
  remet par un « + palette ».
- **PERSISTE ?** : **oui** (`encre-palettes-v2`, écrit à chaque modification).
- **QUOI JUGER** : ajouter treize couleurs et plus — **elles restent toutes**
  (le plafond de 12 a disparu).
- **QUESTIONS** : voir les questions 2 et 6 de l'entrée « Onglet Palettes »
  (aiguillage sur la palette Défaut, plafond pré-existant).
- **PIÈGE** : une couleur **déjà présente** est refusée **à voix haute**
  (« #xxxxxx est déjà dans « X » ») — si rien ne se passe visuellement dans la
  grille, lis le bandeau avant de conclure au bug.

---

### Thèmes de canvas — les 6 vignettes — 5.8

- **OÙ** : panneau Couleurs → onglet **Palettes** → **en haut**, six vignettes :
  **Whiteboard · Carbon · Chill · Warm · Chalkboard · Blueprint**. Chacune montre
  son fond et trois de ses couleurs. La ligne juste dessous nomme le thème
  courant et son état.
- **ACTIVER** : cliquer une vignette. Trois choses bougent, et le bandeau les
  **nomme** : le **fond** du canvas, les **six couleurs par défaut** (donc les
  touches 1-6), et la **couleur courante** (l'encre du thème).
- **DÉSACTIVER** : il n'y a **pas de bouton « aucun thème »**. Deux retours
  possibles :
  - cliquer **Whiteboard** — c'est l'état d'origine du projet (papier `#f7f5f0`,
    encre `#1c1c1e`, les six couleurs historiques). C'est la sortie normale.
  - changer le fond **à la main** (Calques → « Fond de canvas ») : la vignette se
    désélectionne et la ligne dit « **modifié à la main** ». Re-taper la vignette
    rétablit le fond.
  - l'état « **libre** (aucun choisi) » du tout premier démarrage n'est **pas
    ré-atteignable** une fois qu'un thème a été choisi ; Whiteboard en est
    l'équivalent exact côté couleurs.
- **PERSISTE ?** : **oui, doublement, et par deux chemins différents** — le
  **choix du thème** en `localStorage` (`encre-theme-v1`), le **fond réel** dans
  le document (IndexedDB, meta `background`). Rechargement : le thème se rouvre
  intact, **0 recuisson au démarrage**.
- **QUOI JUGER** : les six jeux de couleurs, à l'œil (voir question 1). Et le
  **clignotement** : sur un document chargé, changer de thème recuit tout le
  champ lointain — une frame quasi vide puis un remplissage progressif.
- **QUESTIONS** :
  1. *(T8, divergence assumée (1))* La source EP donne les six **noms** et la
     règle, mais **aucune valeur hexadécimale** : les six jeux sont les
     **nôtres** (Carbon `#16161a`, Chill `#eaf1f6`, Warm `#f7efe2`, Chalkboard
     `#24352c`, Blueprint `#10335c`). À juger à l'œil — ça ne se prouve pas.
  2. *(T8, divergence assumée (2))* Choisir un thème change aussi la **couleur
     courante** (EP ne parle que du fond et des palettes) — sinon un thème sombre
     laissé avec l'encre noire rendrait le premier trait invisible. OK ?
  3. *(T8, divergence assumée (3))* « **Custom** » n'est pas un bouton : l'état
     libre existe déjà sous le nom « modifié à la main ». Tu veux un septième
     bouton quand même ?
  4. *(T8, coût moteur chiffré)* Mesuré sur `?seed=8000` en vue dézoomée :
     **1 recuisson, 18 frames ≈ 300 ms à 60 fps**, avec une frame quasi vide au
     début. **A/B décisif : le même fond changé à la main coûte exactement
     pareil** — c'est le coût pré-existant de la 3B.2, pas celui des thèmes.
     **Acceptable sur un document chargé, ou faut-il une transition ?**
- **PIÈGE** : **la couleur de brosse n'est PAS persistée**. Au rechargement, elle
  revient à `#1c1c1e` (`palette.ts:3037`, `setColor(COULEURS[0])`) — y compris
  sur un thème **sombre** dont l'encre est claire. Concrètement : recharge sur
  Carbon et ton premier trait sera presque noir sur charbon, alors que
  *choisir* Carbon t'avait donné l'encre claire. Ce n'est pas un bug de la
  tranche 8, c'est que la couleur courante n'a jamais été persistée — mais c'est
  exactement le cas où l'échec est indiscernable d'un succès.
  Second piège : **en mode `?seed=`**, la persistance du document est
  désactivée, donc le fond n'est **pas** restauré et le thème mémorisé s'affiche
  comme « modifié à la main ». Sur ton vrai canvas, il se rouvre intact.
  Troisième piège : **se marche dessus avec le réglage d'apparence de la vague
  10** — si ton apparence est réglée sur « suivre le canvas », choisir un thème
  sombre bascule aussi **toute l'interface** en sombre.

---

### Ciblage du fond de canvas depuis les Calques — 3B.2, exercé en 5.1 / 5.5 / 5.8

- **OÙ** : barre du haut → **Calques** (raccourci **`L`**) → rangée « **Fond de
  canvas** », **épinglée en bas du panneau** (déplacée là en vague 10). Cliquer
  la rangée ouvre le panneau Couleurs avec un **bandeau bleu** « Couleur du fond
  de canvas ».
- **ACTIVER** : cliquer la rangée « Fond de canvas ». Le glissement dans
  n'importe quelle vue change le fond **en direct** (aperçu gratuit) ; le
  relâcher l'**engage** (et recuit le champ lointain).
- **DÉSACTIVER** : **fermer le panneau Couleurs** (`C`, le bouton de la barre,
  ou `Échap`). C'est la fermeture qui retire le ciblage — il n'y a pas d'autre
  bouton. Le bandeau bleu disparaît et la main revient à la brosse.
- **PERSISTE ?** : **oui** — le fond est une donnée du **document** (IndexedDB,
  meta `background`), pas une préférence. La case à cocher de la rangée
  (afficher/masquer le fond → damier de transparence) est persistée avec lui.
- **QUOI JUGER** : le bandeau bleu doit être visible **tout du long** ; à la
  fermeture, la couleur suivante doit repartir dans la **brosse** et pas dans le
  fond.
- **QUESTIONS** : *(T5, question de gate relevée par la garde)* sous ciblage du
  fond, un **⌥clic sur un réticule secondaire de l'Harmonie change quand même la
  couleur SECONDAIRE**, alors que les carrés de l'en-tête sont gelés — seul le
  bandeau transitoire le dit. **Est-ce que ça surprend à l'usage, ou est-ce bien
  ce qu'on veut** (construire sa paire pendant qu'on choisit un fond) ? Rien
  n'a été corrigé en attendant ta réponse.
- **PIÈGE** : pendant le ciblage, la paire primaire/secondaire et le carré
  « précédente » sont **GELÉS** — ils ne réagissent plus, par décision écrite
  (ils parlent de la brosse). Ils reprennent vie à la fermeture. Second piège :
  changer le fond à la main **désélectionne la vignette de thème** (« modifié à
  la main ») — c'est la conséquence voulue, pas une perte du thème.

---

### Color Companion — panneau couleur détaché — 5.7

- **OÙ** : panneau Couleurs → **en-tête, bouton `⇱` en haut à droite**. Une fois
  détaché : fenêtre flottante avec une **barre grise** portant « Couleurs » et
  un **✕**.
- **ACTIVER** : cliquer `⇱`. Le dock disparaît, la fenêtre apparaît. **Glisser la
  barre grise** la déplace.
- **DÉSACTIVER** : le **✕** de sa barre grise la **rattache** au dock (bandeau
  « Panneau couleur rattaché à la barre »). `Échap` la **ferme** (mais ne la
  rattache pas — au prochain `C` elle réapparaît flottante). `C` / le bouton de
  la barre / « ◍ Couleurs » la **masquent puis la révèlent là où elle était** —
  jamais un second panneau.
- **PERSISTE ?** : **oui** — `localStorage` `encre-couleur-fenetre-v1` : détachée
  ou non, **et sa position**. La position est **recadrée dans l'écran au
  chargement** et la clé est réparée (une position mémorisée hors écran serait un
  état sans sortie).
- **QUOI JUGER** : dessiner avec la fenêtre ouverte à côté — le trait doit être
  exactement comme d'habitude. Et les gestes qui ont déjà cassé ailleurs :
  relâcher hors de l'écran, quitter l'onglet du navigateur en plein glissement,
  poser un second doigt. Après chacun, bouger la souris **sans rien presser** :
  la fenêtre ne doit **plus** bouger.
- **QUESTIONS** :
  1. *(T7, divergence assumée (1))* Ce n'est **pas** un troisième panneau : c'est
     le **même** sous-arbre qui change de parent. Conséquence assumée : **le dock
     et la fenêtre ne peuvent pas être visibles en même temps**. OK ?
  2. *(T7, divergence assumée (2))* L'exclusivité des popovers a maintenant une
     **exception** : un panneau détaché n'est plus refermé par l'ouverture d'un
     autre (Calques par exemple). **Deux panneaux ouverts en même temps, ce
     n'était jamais arrivé dans ce projet.** OK ?
- **PIÈGE** : se marche dessus avec **tous les autres panneaux** — une fois
  détachée, la fenêtre couleur **survit** à l'ouverture des Calques, ce qui est
  nouveau. Si tu cherches pourquoi un panneau « ne se ferme plus », c'est ça.
  Sortie universelle : `Échap`.

---

### Dynamique de couleur — Brush Studio — 5.9

- **OÙ** : sidebar de gauche → bouton **« Réglages de la brosse — ouvrir /
  fermer »** (`btn-modify`, juste sous le curseur de taille), **ou** re-cliquer
  la brosse **déjà active** dans le popover de brosses (barre du haut → bouton
  **Brosses**, re-taper). Puis, dans la liste de sections à gauche
  du Studio : « **Dynamique de couleur** ». **Aucun raccourci clavier** ne
  l'ouvre. Six curseurs, une bande d'aperçu, deux lignes de lecture (« Effet »,
  « Pression du dernier essai »).
- **ACTIVER** : monter un des six curseurs — **Teinte**, **Saturation**,
  **Clarté**, **Obscurité**, **Secondaire**, **Pression → secondaire**. Réglage
  **par brosse**.
- **DÉSACTIVER** : **remettre les six curseurs à 0**. C'est la seule sortie —
  il n'y a **pas de bouton « réinitialiser la section »**. Le repère : la ligne
  « **Effet** » affiche « **aucun (tous les traits prennent la couleur
  primaire)** » quand tu es revenu au neutre ; c'est ta preuve, pas un
  souvenir. Sortie de secours : basculer sur une **autre brosse**, restée
  neutre.
- **PERSISTE ?** : **oui** — `localStorage` `encre-colordyn-v1`, par brosse. Les
  six canaux entrent aussi dans les **4 emplacements de mémoire** de la brosse
  (le `+` du popover) et survivent au rechargement. **Un réglage oublié te
  suivra donc dans toutes tes sessions suivantes.**
- **QUOI JUGER** : Teinte à 20 %, tracer six traits — chacun a sa propre teinte
  autour de la couleur choisie, et **les traits déjà posés ne bougent pas**.
  Secondaire à 100 % avec une secondaire bien différente (`X` pour voir
  laquelle) : chaque trait se place au hasard entre les deux encres. ⌘Z / ⌘⇧Z ne
  doivent **jamais** retirer au sort : annuler puis rétablir rend exactement la
  même couleur.
- **QUESTIONS** :
  1. *(T9, divergence assumée (1))* Le jitter est **par TRAIT**, jamais **par
     tampon** (la couleur qui varie LE LONG du trait). Le second exigerait une
     couleur par sommet — 6ᵉ instance d'une même famille, un chantier, pas un
     curseur. Tu confirmes qu'on s'en passe ?
  2. *(T9, divergence assumée (2), question ouverte explicite)* **Color Pressure
     n'a qu'une cible sur quatre** : Secondaire. Le handbook attache aussi la
     pression à Teinte, Saturation et Luminosité — **une ligne chacune**. **En
     veux-tu d'autres ?**
  3. *(T9, divergence assumée (3))* La pression qui compte est la **MOYENNE du
     geste** (un trait porte UNE couleur). Conséquence voulue : **le ruban se
     recolore pendant que tu tires**, et c'est la dernière couleur affichée qui
     est enregistrée. Ce comportement te va ?
  4. *(T9, divergence assumée (4))* Dès qu'un canal est armé, la couleur est
     ramenée sur une **grille de 32 niveaux par canal** (±1,6 % au plus) — le
     prix de la borne mémoire (sans elle : 53 à 100 Mo sur 100 000 traits
     jitterés). Au neutre, rien n'est quantifié. OK ?
- **PIÈGE** : **« Pression → secondaire » ne peut RIEN faire à la souris ni au
  trackpad** — `e.pressure` y vaut 0,5 partout, donc tous les traits sortent de
  la même couleur, et c'est **indiscernable d'un réglage à zéro**. La ligne
  « Pression du dernier essai » du panneau le dit en toutes lettres après un
  trait dans le bloc d'essai : **lis-la avant de juger**. Ce point-là se juge à
  la Wacom.
  Second piège : le **bloc d'essai du Studio ne montre PAS le jitter** — il
  garde la couleur de la palette, délibérément (il rejoue ses gestes en boucle).
  C'est la **bande d'aperçu** (dix pastilles sous les curseurs) qui montre ce que
  le réglage produira.
  Troisième piège : sur la **gomme**, les six curseurs sont **grisés** (« — »
  dans la colonne de valeur) — la gomme n'a pas de couleur. Ce n'est pas une
  panne.
  Quatrième piège : si tes deux encres sont **identiques** et que les seuls
  canaux armés sont « Secondaire » et/ou « Pression → secondaire », la ligne
  « Effet » annonce « **aucun effet VISIBLE** » — c'est ça qu'il faut lire, pas
  supposer une panne.

---

### Pipette à loupe — 5.10

- **OÙ** : sur le **canvas** directement. Deux armements : le bouton « **⊙
  pipette** » du popover de brosse (barre du haut → bouton **Brosses** (`B`),
  **re-taper** quand la brosse est déjà l'outil actif pour ouvrir sa
  bibliothèque → le bouton est au **pied du popover**), ou **tenir `⌥`**.
  Indicateurs : le bouton passe en actif, le bouton
  « Réglages de la brosse » de la sidebar porte une marque, et le **curseur du
  canvas** change.
- **ACTIVER** : tenir `⌥` (ou cliquer « ⊙ pipette »), **puis bouger la pointe sur
  le canvas** — la loupe apparaît alors : un cercle scindé, **couleur visée en
  haut, couleur courante en bas**, et l'hexadécimal juste dessous. **`Maj`
  bascule la portée** : sans, on prélève le **composite** (ce que l'œil voit,
  fond compris) ; avec, le **calque ACTIF seul**. Le clic prélève.
- **DÉSACTIVER** : **cinq sorties**, toutes câblées — le **clic** qui prélève,
  **`Échap`**, un **re-clic** sur le bouton « ⊙ pipette », le **relâché d'`⌥`**,
  et **`⌥`+Tab** vers une autre application. Dans tous les cas la loupe
  disparaît.
- **PERSISTE ?** : **non** — ni l'armement ni la portée ne survivent au
  rechargement. Le **calibrage** de coût, lui, survit à un désarmement **dans la
  session** (il ne se refait pas à chaque `⌥`), mais pas au rechargement.
- **QUOI JUGER** : le clic doit prélever **exactement** le pixel visé, et la
  couleur qui arrive dans la palette doit être celle que la loupe montrait.
  Essaie sur un **surligneur translucide posé sur un trait noir** : les deux
  portées (`Maj` ou non) donnent deux couleurs différentes — c'est le but.
- **QUESTIONS** :
  1. *(T10, divergence assumée (1))* La bascule de portée est **`Maj`**, pas un
     second doigt (tu n'as pas de dalle tactile). OK ?
  2. *(T10, divergence assumée (2))* **La loupe ne GROSSIT pas** : le cercle
     montre **la couleur**, pas les pixels alentour — agrandir demanderait de
     lire un carré de N×N pixels à chaque frame au lieu d'un seul. C'est le
     réticule scindé qui répond à « est-ce que cette couleur-là change quelque
     chose ? ». Suffisant ?
  3. *(T10, divergence assumée (3))* Le **clic lit une fois de plus** que la
     loupe (la loupe montre la frame précédente) — sur un dégradé, se contenter
     de la dernière poserait une couleur voisine. OK ?
  4. *(T10, chiffre à relever chez toi)* **Le coût du prélèvement n'a pas pu être
     mesuré sur un vrai GPU.** Sur le document dense (`?seed=8000`), arme la
     pipette, balaye, puis relève `__encre.pipette()` → `ms.mediane`, `ms.pire`,
     `regime`, `lectures`. **C'est la seule case du dossier que le banc ne peut
     pas remplir.**
- **PIÈGE** : **mes chiffres majorent franchement les tiens** (mesurés sous
  rasterisation logicielle : 12,6 à 13,5 ms de médiane, 68 à 243 ms pour la
  première lecture). Sur ton GPU la loupe restera peut-être en **« direct »** tout
  le temps là où mon banc la voyait se replier en **« au repos »** (relecture
  après 90 ms d'immobilité, texte « au repos » sous le cercle) : **c'est le bon
  comportement, pas une différence à signaler**.
  Second piège : « **au repos** » peut apparaître **en cours de session** après
  deux lectures lentes consécutives — c'est prévu, et le régime ne remonte
  jamais vers « direct ».
  Troisième piège : viser une zone **vide** en portée « calque actif » donne
  « **rien ici** » et la moitié haute devient transparente ; cliquer là ne pose
  **pas** de couleur (un toast le dit). Ce n'est pas une panne — c'est le refus
  de prélever le noir du tampon.
  Quatrième piège : `⌥` pressé **en plein trait** n'arme **rien** — aucune loupe,
  aucune lecture. Volontaire (c'était le vrai risque de la tranche).
  Cinquième piège : *(réserve écrite)* la portée « calque actif » rend l'encre du
  calque **telle qu'elle est peinte**, pas telle qu'elle est composée — elle ne
  passe ni par l'opacité de calque, ni par le blend mode, ni par l'écrêtage. À
  juger à l'œil.

---

### Non livré dans cette vague

- **ColorDrop / SwatchDrop — remplissage de RÉGION** (« glisser une couleur pour
  remplir la zone entre mes traits »). Mur nommé : c'est le **seul** besoin du
  projet qui exigerait vraiment Clipper2, plus la détection de régions fermées
  dans un document où **rien n'est fermé**. **Question à trancher telle quelle :
  *veux-tu pouvoir remplir la zone délimitée par tes traits ?*** — c'est
  l'**arbitrage B** du comparatif §3, et il commande à lui seul ColorDrop,
  SwatchDrop, Reference layer, Live Paint, Shape Builder, Pathfinder-géométrie et
  les tracés fermés.
- **Reference layer** — n'existe que pour fournir ses frontières au ColorDrop.
  Sans remplissage de région, ce serait une case à cocher sans effet observable.
  Suit l'arbitrage B.
- **Recolor + Flood slider** — sa forme Procreate est un flood **pixel** par
  proximité de teinte ; notre équivalent vectoriel (sélection par attribut « tous
  les traits de cette couleur » + recoloration) est **rangé en vague 6**. Le
  livrer ici aurait créé un second chemin de sélection à deux vagues d'écart.
- **Jitter de couleur par TAMPON** (*Stamp Color Jitter* — la couleur qui varie
  LE LONG du trait). Chiffré : 6ᵉ instance de la famille « attribut par sommet +
  compositing ordonné » (vitesse→opacité, opacité d'effilage, gomme partielle,
  tilt→opacité, AlphaFilter) ; rouvrirait les coutures des leçons 40-42. **Un
  seul chantier lèverait les six.**
- **Color Pressure sur Teinte / Saturation / Luminosité** — 3 des 4 cibles du
  handbook. **Pas un mur : une ligne chacune**, arbitrage de budget (question 2
  de l'entrée 5.9).
- **Palette depuis photo / fichier / caméra, et import-export
  `.swatches` / `.ASE` / `.ACO`** — ce serait le premier code de lecture de
  fichier de l'application ; rangé en **vague 7** avec les entrées-sorties.
  *Vérifié dans le code : toujours absent aujourd'hui (`src/exporter.ts` sort des
  images, pas des palettes).*
- **Profils colorimétriques (Display P3, CMYK, ICC)** — la vague 5 est en
  **sRGB implicite** et l'écrit dans ses infobulles ; le reste est rangé en
  vague 10.
- **Gestes tactiles de la section couleur** — zoom au pincement du disque,
  pipette touch-hold à deux doigts pour basculer calque/composite, appui long sur
  l'Active Color. **Injugeables sans écran tactile** → `docs/tests-tablette.md`.
- **Roue Endless Paper à 119 couleurs DISCRÈTES** — ce n'est pas un modèle de
  couleur mais une cible de doigt pour le plein soleil ; notre disque continu la
  contient. **Arbitrage, pas tranche** (question 2 de l'entrée « Onglet
  Disque ») : si tu la veux, c'est une grille de snapping posée sur le disque.
- **Accessibilité complète des couleurs** (Color Cards, VoiceOver/ARIA, Dynamic
  Type) — la vague 5 en livre le pont utile (les **noms de couleur** de la vue
  Cards) ; le reste est en vague 10, qui a effectivement ajouté l'**annonce du
  nom de la couleur active** (option éteinte par défaut).
- **Roue d'Harmonie cuite une seule fois à luminosité 1** — optimisation
  identifiée et **non faite** : aujourd'hui seul le curseur de luminosité
  déclenche une recuisson (**734 opérations, mesurées**). À sortir du placard le
  jour où le glissement de luminosité gênera à la main, pas avant.

---

## VAGUE 6 — sélections & transform pro

> **À lire avant de commencer — la géographie de cette vague.** Tout vit dans
> **la barre du BAS** (`#selection-bar`), qui a deux moitiés aux règles
> différentes, vérifiées dans `src/main.ts:2870-2890` :
>
> - la moitié **MODES** (onglets de mode, booléens, ⚙, « Tout déverrouiller »)
>   n'apparaît que sous l'outil **Lasso** (`tools.tool === 'lasso'`) — pas sous
>   les Ciseaux, pas sous le Cutter ;
> - la moitié **ACTIONS** (transform, Arrange, Grouper, Verrouiller, Simplifier,
>   Magnétisme, attributs…) n'apparaît qu'avec une **sélection vivante**.
>
> Conséquence à garder en tête tout du long : **un réglage rangé dans la moitié
> ACTIONS n'est atteignable que si quelque chose est sélectionné**, et un réglage
> rangé dans la moitié MODES n'est atteignable que sous le lasso. C'est la cause
> principale du « je ne retrouve pas comment désactiver ».
>
> **La sortie universelle est `Échap`** (`src/main.ts:15538-15654`). Un seul
> appui : annule un tracé de lasso ou de lame en cours, désarme un booléen,
> annule la découpe en attente, ferme la boîte de transform, vide la sélection,
> ferme le popover ouvert. Il ne redresse PAS le canevas tourné (voir la dernière
> entrée) et ne remet PAS le mode de sélection sur Lasso.

---

### Clic = prendre le trait visé · ⌘clic = celui de dessous — 6.3

- **OÙ** : barre du haut → bouton lasso (`#btn-selection`, infobulle « Sélection — lasso (S) ») ou touche **`S`** / **`V`**. Puis un simple clic sur un trait du canvas. `⌘ + clic` répété descend dans la pile.
- **ACTIVER** : prends l'outil de sélection (`S`), clique sur un trait. Il se teinte en bleu. Re-clique avec `⌘` au même endroit pour prendre celui d'en dessous (un toast dit « Trait n/N sous le curseur »).
- **DÉSACTIVER** : `Échap` (désélectionne), ou clic dans le vide, ou change d'outil vers une brosse / la gomme (`B`, `P`, `T`, `H`, `E`) — la sélection est vidée dès qu'on quitte la famille sélection. Attention : passer aux **Ciseaux** ou au **Cutter** NE vide PAS la sélection (`estOutilSelection`, `src/types.ts:50`).
- **PERSISTE ?** Non. Ni la sélection ni l'outil courant ne survivent à un rechargement — l'app redémarre toujours sur le **Stylo** (`src/tools.ts:1360`).
- **QUOI JUGER** : est-ce que le trait qui se teinte est bien celui que tu visais ? Est-ce que ⌘clic descend dans la pile de façon prévisible, ou est-ce que tu perds le fil de « où j'en suis » ? Le toast « n/N » suffit-il à te repérer ?
- **QUESTIONS** : —
- **PIÈGE** : le trait pris est celui du DESSUS par `order`, pas par date de création. Un trait **verrouillé** (voir plus bas) sort du viseur en silence — le même clic ne prend plus rien. Un trait dont le CALQUE est verrouillé aussi, mais celui-là annonce son refus. Sur un autre calque : toast « Ce trait est sur un autre calque ».

---

### Teinte, Remplissage, Visibilité, Feather, Hachures (popover ⚙) — 6.1 / 6.8 / 6.9

- **OÙ** : outil **Lasso** actif → barre du bas → bouton **⚙** (à droite des onglets de mode, infobulle « Réglages de signalétique : remplissage, visibilité, Feather ») → popover « Signalétique de la sélection » : case **Remplissage**, curseur **Visibilité** (20–80 %, défaut 65 %), curseur **Feather** (0–24 px, défaut 0), case **Hachures animées** (défaut décochée).
- **ACTIVER** : `S` pour le lasso, clique **⚙**, règle. Les changements s'appliquent sans refaire la sélection.
- **DÉSACTIVER** : re-clique **⚙** ou `Échap` pour fermer le popover. Pour revenir au neutre de chaque réglage : Remplissage coché, Visibilité 65, Feather 0, Hachures décochée. **Il n'y a PAS de bouton « réinitialiser »** — c'est à la main, curseur par curseur.
- **PERSISTE ?** **OUI**, les quatre, dans `localStorage` (`encre-selreglages-v1`, `src/main.ts:7012`). Un Feather laissé à 12 px ou des hachures laissées allumées **reviennent au rechargement suivant**. C'est le réglage de la vague le plus susceptible de contaminer un test ultérieur.
- **QUOI JUGER** : sélectionne sur du noir, sur du blanc, sur une couleur claire — **est-ce que tu vois quelle encre est prise ?** Puis : à quelle valeur de Visibilité la sélection est-elle lisible sans que le dessin devienne du bleu ? Les hachures animées t'aident-elles ou te distraient-elles ?
- **QUESTIONS** :
  - *arbitrage n°2 / n°12* — quelle valeur de **Visibilité** doit être le défaut ? Le curseur est continu de 20 à 80 % ; 65 % est l'ancien préréglage « franc », 40 % l'ancien « discret ». Ta valeur devient le défaut définitif.
  - *arbitrage n°4* — le **Feather** adoucit le bord AFFICHÉ de la frontière ; en vectoriel il n'y a pas de masque à flouter. Est-ce que l'effet obtenu tient lieu de Feather, ou considères-tu la rangée comme non livrée ?
  - *arbitrage n°13* — le Feather **n'élargit pas** la sélection (mêmes traits pris à 0 px et à 24 px). Attends-tu qu'un bord adouci prenne « un peu » les traits du bord ?
  - *arbitrage n°11* — les **hachures animées** sont livrées ÉTEINTES (0,08 ms/frame amortis au pire). Les veux-tu allumées par défaut ?
  - *arbitrage n°14* — il n'y a **pas de voile sur le non-sélectionné** (les deux façons de le faire ont été chiffrées et écartées : 25-31 ms/geste, ou triangulation d'un contour auto-intersectant). Le manque se sent-il ?
- **PIÈGE** : **le ⚙ disparaît sous les Ciseaux et sous le Cutter** (il vit dans la moitié MODES). Si tu veux changer la teinte pendant que tu testes la lame, repasse d'abord au lasso. Autre point : glisser le curseur **Visibilité** après un ⌘A sur 100 000 traits coûte ~9,2 ms par cran (une frame) — c'est le cas mesuré le plus lourd du réglage.

---

### Modes de sélection : Lasso · Rectangle · Ellipse — 6.4

- **OÙ** : outil **Lasso** actif (`S`) → barre du bas, rangée d'onglets à gauche : **Lasso · Polygonal · Rectangle · Ellipse · Automatic**. L'onglet actif est en surbrillance.
- **ACTIVER** : clique l'onglet **Rectangle** ou **Ellipse**, puis tire sur le canvas. `⇧` = carré / cercle parfait, `⌥` = tracer depuis le centre.
- **DÉSACTIVER** : re-clique l'onglet **Lasso** pour revenir au tracé à main levée. **Il n'y a pas d'autre sortie** : `Échap` vide la sélection mais **ne remet pas le mode sur Lasso**.
- **PERSISTE ?** **OUI** (`encre-selmode-v1`, `src/tools.ts:102`). Si tu quittes en mode Ellipse, tu **rouvres en mode Ellipse** — et comme rien à l'écran ne crie « ellipse » avant que tu ne traces, c'est le piège n°1 de contamination entre tes tests.
- **QUOI JUGER** : le rectangle et l'ellipse se posent-ils là où ta main les attend ? `⇧` et `⌥` répondent-ils au bon moment ? Est-ce que l'onglet actif se voit assez pour que tu saches dans quel mode tu es avant de tracer ?
- **QUESTIONS** : *(divergence écrite, à confirmer)* — `⌥` **ne peut pas être tenu au posé** : alt+clic est la pipette depuis l'étape 4. Il faut donc poser d'abord, presser `⌥` ensuite. Est-ce vivable, ou faut-il déplacer la pipette ?
- **PIÈGE** : en Rectangle / Ellipse, `⇧` et `⌥` sont **déjà pris** par la forme — les booléens (Ajouter / Retirer) y sont donc **neutres au clavier** et passent obligatoirement par leurs boutons. Voir l'entrée Booléens.

---

### Mode Polygonal, et reprendre un lasso levé — 6.5

- **OÙ** : outil **Lasso** → onglet **Polygonal** (un tap = un sommet). La reprise d'un lasso levé, elle, marche dans le mode **Lasso** sans rien activer : repose la pointe sur le **dernier nœud** dessiné.
- **ACTIVER** : onglet **Polygonal**, puis tape des points. Les nœuds s'affichent. Ferme en **tapant le premier nœud** (l'anneau se remplit quand tu es assez près) ou avec **`⏎`**.
- **DÉSACTIVER** : **`Échap`** — il annule le chemin ouvert ET un tracé en cours. Pour quitter le mode lui-même : re-clique l'onglet **Lasso**.
- **PERSISTE ?** Le **mode** oui (même clé `encre-selmode-v1`). Le chemin en cours, non — il ne survit pas au rechargement.
- **QUOI JUGER** : un chemin ouvert se voit-il assez (les deux nœuds dessinés) pour que tu saches que l'app t'attend ? Fermer par tap sur le premier nœud est-il assez facile à viser, ou passes-tu tout le temps par `⏎` ?
- **QUESTIONS** : —
- **PIÈGE** : un chemin polygonal **ouvert** est un état modal silencieux si tu regardes ailleurs — un clic ailleurs sur le canvas y ajoute un sommet au lieu de sélectionner. Sous moins de trois sommets, la fermeture répond « Chemin abandonné : il faut au moins trois sommets ». Et le mode Polygonal désactive le clic-sélection simple de la 6.3 (un tap y pose un sommet).

---

### Mode Automatic (seuil de distance de couleur) — 6.6

- **OÙ** : outil **Lasso** → onglet **Automatic**. Infobulle : « pose la pointe sur un trait (il devient la référence), glisse horizontalement pour régler le seuil ».
- **ACTIVER** : onglet **Automatic**, pose la pointe **sur un trait** (il devient la référence), puis **glisse horizontalement** — la bulle affiche « Seuil 40 % — 9 traits ». Relâche pour valider.
- **DÉSACTIVER** : re-clique l'onglet **Lasso**. `Échap` vide la sélection et coupe le geste en cours, mais laisse le mode.
- **PERSISTE ?** Le **mode** oui. Le **seuil** (défaut 15 %) : **NON**, il repart à 15 % à chaque rechargement (aucune clé `localStorage` — vérifié, `autoSeuil` `src/main.ts:1233`).
- **QUOI JUGER** : 4 px d'écran par point de pourcentage, soit 400 px pour la course complète — est-ce que le réglage tombe juste sous ta main, ou faut-il un geste trop long / trop nerveux ?
- **QUESTIONS** :
  - *arbitrage n°7* — la **finesse du seuil** (4 px/%) et le **défaut à 15 %** : deux nombres, ton ressenti les fixe.
  - *arbitrage n°8* — chez nous « Automatic » sélectionne des **TRAITS par distance de couleur**, pas une région de pixels contiguë. Attends-tu une propagation spatiale ?
- **PIÈGE** : poser dans le vide ne désigne rien. Le geste ne mute jamais le document (découpe différée) : ce que tu vois pendant le glissement est un aperçu.

---

### Sélection par attribut : Même couleur · Même brosse · Même calque — 6.6

- **OÙ** : **une sélection vivante** → barre du bas, moitié droite → **Même couleur** · **Même brosse** · **Même calque**.
- **ACTIVER** : sélectionne au moins un trait (clic suffit), puis clique le bouton. La sélection courante sert de RÉFÉRENCE et s'étend à tout ce qui lui ressemble sur cet axe.
- **DÉSACTIVER** : `Échap`. Ce sont des actions immédiates, pas des modes — il n'y a rien à éteindre. `⌘Z` ne les défait pas (elles ne mutent pas le document).
- **PERSISTE ?** Non — rien à persister.
- **QUOI JUGER** : « même couleur » ramène-t-il ce que ton œil appelle la même couleur (tolérance 2 %, RGB pondéré 2/4/3) ? « Même brosse » ramène-t-il ce que tu appelles la même brosse — sachant qu'une taille poussée fait DEUX signatures différentes, mais que deux morceaux d'un même trait découpé n'en font qu'une ?
- **QUESTIONS** : —
- **PIÈGE** : ces trois boutons balaient tout le document ; « Même calque » prend **gommes comprises**. Ils sont dans la moitié ACTIONS, donc invisibles tant que rien n'est sélectionné — ce qui est logique (ils ont besoin d'une référence) mais surprend si tu les cherches à froid.

---

### Booléens : Ajouter · Retirer · Intersecter · Inverser · ⌘A / ⇧⌘A — 6.7

- **OÙ** : outil **Lasso** → barre du bas, moitié MODES, après le séparateur : **Ajouter** · **Retirer** · **Intersecter** (trois boutons ARMABLES). **Inverser** est ailleurs — dans la moitié ACTIONS, tout à droite. Raccourcis : `⇧` (ajouter) et `⌥` (retirer) lus **au relâché** ; `⌘A` = tout sélectionner sur le calque actif ; `⇧⌘A` = vider.
- **ACTIVER** : clique **Ajouter** (ou Retirer / Intersecter). Le bouton s'allume, un toast dit « … armé — le prochain geste de sélection compose (Échap désarme) ». Fais ton geste.
- **DÉSACTIVER** : **`Échap`** (toast « Composition désarmée »), ou re-clique le bouton armé (c'est une bascule), ou fais ton geste — **l'armement retombe tout seul après le geste**.
- **PERSISTE ?** Non. L'armement meurt avec la session et même avec le geste.
- **QUOI JUGER** : est-ce qu'un booléen armé se voit assez pour que tu ne sois pas surpris par le geste suivant ? Est-ce que « Retirer » sur un trait à cheval retire bien un morceau de dessin, et pas seulement un trait entier ?
- **QUESTIONS** :
  - *arbitrage n°9* — **Intersecter est un toggle armable, pas une action immédiate** (une intersection a besoin de deux opérandes). Veux-tu quatre boutons de même nature ? Ça demanderait un historique de sélection, qui n'existe pas.
  - *arbitrage n°10* — **Inverser coûte 86 ms sur 100 000 traits** (7,2 ms à 8 000). C'est le plus gros gel de la vague. Est-ce que tu le sens ?
- **PIÈGE** : **un booléen armé DÉSARME la boîte de transform** — c'est voulu (sans ça, viser dans la sélection pour « retirer » revenait à viser dans sa boîte, dont l'intérieur déplace, et ça ne retirait rien en silence). Donc : tant qu'un booléen est armé, tu ne peux pas déplacer ta sélection. Et en **Rectangle / Ellipse**, `⇧`/`⌥` font la forme, pas le booléen : il faut les boutons.

---

### Ciseaux : un clic = une coupure — 6.10

- **OÙ** : barre du haut, à droite du lasso → bouton **✂** (`#btn-ciseaux`, infobulle « un clic sur un trait le coupe en deux à cet endroit »). **Aucun raccourci clavier** — c'est un choix, voir la question.
- **ACTIVER** : clique le bouton ✂, puis clique **sur un trait**. Il est coupé en deux à cet endroit, et les deux morceaux sont sélectionnés (teintés).
- **DÉSACTIVER** : reprends un autre outil — lasso (`S`), brosse (`B`/`P`/`T`/`H`), gomme (`E`), ou le bouton correspondant dans la barre haute. **`Échap` ne quitte PAS l'outil** : il vide seulement la sélection. Pour annuler une coupe : `⌘Z`.
- **PERSISTE ?** L'outil, non (retour au Stylo au rechargement). La coupe, **oui** — c'est une mutation du document, écrite en IndexedDB.
- **QUOI JUGER** : la coupure tombe-t-elle exactement où tu as cliqué ? Le trait reste-t-il visuellement intact (la coupe doit être invisible sur de l'encre opaque) ? Est-ce que la sélection des deux morceaux te sert, ou te gêne ?
- **QUESTIONS** :
  - *arbitrage n°15* — les Ciseaux **n'ont pas de lettre** (`C` ouvre les couleurs, `X` permute primaire/secondaire). En veux-tu une ? Libres : `g`, `i`, `n`, `u`, `w`, `y` (`r` est pris par la rotation du canevas).
  - *arbitrage n°16* — le refus de couper trop près du bout **se rétrécit avec le fuseau** : sur un surligneur (rayon 11) couper à 1 px du bout est refusé, sur un stylo effilé (rayon 0,74) la même coupure passe et produit un moignon de 1 px. Ces moignons te gênent-ils ?
  - *arbitrage n°17* — **une coupe sélectionne ses deux morceaux**, de façon persistante. Conséquence : la boîte de transform apparaît sur le résultat et ses poignées captent le clic suivant si tu vises pile son bord. Le cadre te gêne-t-il entre deux coupes ?
- **PIÈGE** : sous les Ciseaux, **la moitié MODES de la barre disparaît** (onglets, booléens, ⚙, « Tout déverrouiller »). La sélection, elle, survit au passage lasso ↔ ciseaux ↔ cutter. L'intérieur de la boîte de transform **ne déplace pas** sous cet outil — sinon on ne pourrait plus recouper son propre résultat.

---

### Recoller deux morceaux (⌘J) — 6.11

- **OÙ** : barre du bas, moitié ACTIONS → bouton **Recoller**. Raccourci **`⌘J`**. Le bouton **n'apparaît que quand la sélection est joignable**.
- **ACTIVER** : sélectionne les deux morceaux d'une même coupure (une coupe aux Ciseaux les laisse déjà sélectionnés tous les deux), puis `⌘J` ou le bouton.
- **DÉSACTIVER** : action immédiate — rien à éteindre. `⌘Z` défait le recollage (bit-exact).
- **PERSISTE ?** Le recollage est une mutation du document → **oui**, persisté.
- **QUOI JUGER** : le bouton apparaît-il exactement quand tu t'attends à pouvoir recoller ? Le trait recollé est-il visuellement identique à ce qu'il était avant la coupe ?
- **QUESTIONS** : —
- **PIÈGE** : recoller deux traits **étrangers** (pas issus de la même coupure) est refusé, avec un message. Le bouton absent est donc l'indicateur : s'il ne s'affiche pas, c'est que ces deux morceaux-là ne se recollent pas.

---

### Cutter (la lame) — 6.20 / 6.21

- **OÙ** : barre du haut, à droite des Ciseaux → bouton **lame** (`#btn-cutter`, infobulle « tracer une ligne tranche les traits opaques du calque actif (⌥ : ligne droite) »). **Aucun raccourci clavier**.
- **ACTIVER** : clique le bouton lame, puis **trace une ligne** en travers des traits à trancher. Tenir **`⌥` pendant le tracé** rabat la polyligne en ligne droite ; relâcher `⌥` reprend à main levée.
- **DÉSACTIVER** : **`Échap` pendant le tracé** annule la coupe (rien n'est tranché). Pour quitter l'outil : reprends le lasso (`S`), une brosse ou la gomme. `⌘Z` défait une coupe faite.
- **PERSISTE ?** L'outil non. Les coupes, oui (document).
- **QUOI JUGER** : la coupe est-elle invisible sur de l'encre opaque (elle doit l'être : 0 px mesuré) ? Les morceaux teintés te disent-ils clairement ce qui vient d'être coupé ? Le refus quand rien n'est trouvé est-il compréhensible ?
- **QUESTIONS** :
  - *arbitrage n°1* — **le surligneur (encre translucide) n'est PAS tranché** : la lame refuse et le dit (« Les traits translucides ne se tranchent pas net — arbitrage en attente »). Trancher net y ouvre une couture claire de **1 264 px** contre 155 pour un bout arrondi. Veux-tu un bout **net qui se voit**, ou un bout **arrondi qui ment un peu sur la coupe** ? C'est l'arbitrage qui débloque toute la rangée.
  - *(mur n°5, réécrit par la mesure)* — au cas extrême (brosse plus épaisse que le rayon de courbure du tracé), la coupe nette rend 23 px différents contre 5 pour un bout arrondi — mais 17 de ces 23 **gagnent** de l'alpha. Ce n'est pas un liseré qui se rouvre, c'est un gain de couverture. À rouvrir seulement si tu le VOIS à l'usage.
- **PIÈGE** : la portée est le **calque ACTIF seul** — si rien ne se passe, c'est peut-être que la cible est sur un autre calque (le message le nomme). Un calque verrouillé, invisible ou à opacité 0 refuse et le dit. Comme pour les Ciseaux, la moitié MODES de la barre disparaît sous la lame. `⌥` ne peut pas être tenu **au posé** (c'est la pipette) : trace d'abord, presse `⌥` ensuite.

---

### Arrange : Premier plan · Avancer · Reculer · Arrière-plan — 6.13

- **OÙ** : sélection vivante → barre du bas, moitié ACTIONS → **⤒ · ↑ · ↓ · ⤓**. Raccourcis : **`⇧⌘]`** (premier plan), **`⌘]`** (avancer), **`⌘[`** (reculer), **`⇧⌘[`** (arrière-plan). Sur clavier français, les crochets sont les touches **`^`** et **`$`** (reconnues par position).
- **ACTIVER** : sélectionne, clique un des quatre boutons (ou le raccourci).
- **DÉSACTIVER** : action immédiate, rien à éteindre. `⌘Z` défait chaque cran.
- **PERSISTE ?** **OUI** — l'empilement est une donnée du document (`order`, schéma v:3).
- **QUOI JUGER** : « Avancer » sur plusieurs traits non contigus — l'ordre relatif entre eux est-il préservé comme tu l'attends ? Les quatre boutons visibles ensemble te disent-ils où sont les bornes ?
- **QUESTIONS** : *arbitrage n°18* — **Arrange prend `⌘]` / `⌘[` quand une sélection vit**. Ces touches étaient MORTES dans cet état (les paliers de taille et d'opacité rendent `null` sous un outil de sélection), donc rien n'est perdu. Mais si tu attends que les paliers de brosse marchent pendant qu'une sélection traîne, il faut déplacer Arrange sur `⌥↑`/`⌥↓`.
- **PIÈGE** : la portée est le **calque actif**. Les morceaux coplanaires (issus d'une même découpe) bougent **ensemble** et gardent leur ordre partagé — c'est voulu, pas un bug.

---

### Grouper des traits (⌘G / ⇧⌘G) — 6.14

- **OÙ** : sélection vivante → barre du bas, moitié ACTIONS → **Grouper** et **Dégrouper**. Raccourcis **`⌘G`** / **`⇧⌘G`**. ⚠️ Ce sont des groupes de **TRAITS**, pas de calques (les groupes de calques sont dans le panneau Calques, vague 3D).
- **ACTIVER** : sélectionne plusieurs traits, `⌘G`. Ensuite, viser **un** membre les prend **tous** (toast « Groupe — n traits pris »).
- **DÉSACTIVER** : sélectionne un membre (ça prend tout le groupe), puis **`⇧⌘G`** ou le bouton **Dégrouper**. Le bouton **Dégrouper n'apparaît que si la sélection contient un groupe** — c'est LUI l'indicateur.
- **PERSISTE ?** **OUI** — `groupId` est écrit dans le document (sans changement de version de schéma).
- **QUOI JUGER** : est-ce vivable qu'un groupe n'ait **aucun signe à l'écran** tant qu'on ne le sélectionne pas ? Le toast « n traits pris » suffit-il à ne pas être surpris ?
- **QUESTIONS** :
  - *arbitrage n°19* — **un groupe de traits n'a AUCUN signe à l'écran** ; seul « Dégrouper » dit qu'il y en a un. Si le manque se sent, la piste est un liseré de groupe autour de la bbox pendant la sélection (coût à chiffrer).
  - *arbitrage n°20* — **un trait GROUPÉ ne se découpe plus au lasso** : le groupe est pris entier, sa découpe en attente est abandonnée. Veux-tu pouvoir couper à travers un groupe ?
- **PIÈGE** : la sélection par **attribut** et le mode **Automatic** ignorent les groupes (ils balaient déjà le document) — un membre pris par « Même couleur » ne ramène pas ses frères. L'**imbrication** de groupes et l'**isolation d'objet** ne sont pas livrées (voir la fin de section).

---

### Verrou de CALQUE — 6.15

- **OÙ** : panneau **Calques** (`L`, ou bouton calques de la barre haute) → **clic droit sur la rangée du calque** → entrée **« Verrouiller »**. Une fois verrouillé, un **cadenas 🔒** apparaît sur la rangée.
- **ACTIVER** : clic droit sur la rangée → « Verrouiller ».
- **DÉSACTIVER** : **clique le cadenas 🔒 de la rangée** (il EST sa propre sortie), ou clic droit → « Verrouiller ✓ (déverrouiller) ».
- **PERSISTE ?** **OUI** — écrit dans les métadonnées du document (`SavedLayer.locked`).
- **QUOI JUGER** : quand tu essaies de dessiner, gommer ou sélectionner sur un calque verrouillé, le refus est-il **annoncé** assez clairement pour que tu ne le prennes pas pour un bug de rendu ? Le cadenas se voit-il ?
- **QUESTIONS** : *arbitrage n°21* — **verrouiller un calque n'empêche PAS de le déplacer dans la pile, ni de changer son opacité, son blend ou son œil** (c'est la ligne de Procreate : le verrou protège le CONTENU). Attends-tu qu'un calque verrouillé soit aussi figé dans la pile ?
- **PIÈGE** : le refus est posé en **un seul point** du `pointerdown` — donc les quatre gestes de canvas d'un coup. Si un calque paraît « mort », c'est la première chose à vérifier. À ne pas confondre avec le **verrou d'objet** ci-dessous, ni avec le **verrou d'épaisseur** (`k`, sidebar), qui n'a rien à voir malgré le nom.

---

### Verrou d'OBJET (Verrouiller la sélection / Tout déverrouiller) — 6.15

- **OÙ** : verrouiller → sélection vivante → barre du bas, moitié ACTIONS → **Verrouiller**. Déverrouiller → outil **Lasso** actif → barre du bas, moitié MODES → **« Tout déverrouiller (n) »**, qui n'apparaît que s'il y a au moins un trait verrouillé.
- **ACTIVER** : sélectionne, clique **Verrouiller**. La sélection est vidée aussitôt (garder sélectionné ce qu'on vient de rendre insélectionnable serait contradictoire). Toast : « n traits verrouillés — « Tout déverrouiller » les libère ».
- **DÉSACTIVER** : **« Tout déverrouiller (n) »**, sous le lasso. C'est **global et compté** — il n'y a pas de déverrouillage sélectif, et c'est structurel : un trait verrouillé ne se sélectionne plus, donc rien ne permet de le désigner. `⌘Z` défait aussi le verrouillage.
- **PERSISTE ?** **OUI** — `locked` est écrit sur le trait dans le document.
- **QUOI JUGER** : le compte dans le libellé (« Tout déverrouiller (2) ») te dit-il assez qu'il y a quelque chose de verrouillé quelque part ? Un trait verrouillé qui refuse le clic en silence est-il déroutant ?
- **QUESTIONS** : *arbitrage n°22* — **la gomme au passage mord toujours un trait verrouillé** (elle sculpte l'encre d'un calque, elle ne modifie pas un objet ; et le calque a son propre verrou pour ça). Veux-tu qu'un trait verrouillé résiste à la gomme ?
- **PIÈGE** : **le bouton de sortie vit dans la moitié MODES** — il faut donc être sous l'outil **Lasso** pour le voir. Sous les Ciseaux ou le Cutter, un trait verrouillé est injoignable et sa sortie est invisible. C'est le seul état de la vague dont l'indicateur et la sortie sont dans un autre outil que celui où on peut le créer.

---

### Recentrer la vue sur la sélection — 6.15

- **OÙ** : sélection vivante → barre du bas, moitié ACTIONS → **Recentrer**.
- **ACTIVER** : sélectionne, clique **Recentrer**. La caméra cadre la sélection.
- **DÉSACTIVER** : c'est un déplacement de caméra, pas un état — rien à éteindre. `F` recadre sur tout le dessin.
- **PERSISTE ?** La caméra (x, y, zoom) est sauvegardée dans le document — donc la **pose** obtenue survit au rechargement, mais ce n'est pas un « réglage » actif.
- **QUOI JUGER** : la marge de cadrage est-elle bonne, ou te retrouves-tu trop près / trop loin ?
- **QUESTIONS** : —
- **PIÈGE** : Recentrer **abandonne le mémo de `F`** — après un Recentrer, re-taper `F` refait un cadrage neuf au lieu de te rendre la vue précédente. Même comportement qu'après une rotation du canevas.

---

### Simplifier un tracé — 6.16b

- **OÙ** : sélection vivante → barre du bas, moitié ACTIONS → **Simplifier…** → popover « Simplifier le tracé » : curseur **Tolérance** (0 à 1,0 px, défaut **0,25 px**), une ligne de lecture, un bouton **Appliquer**.
- **ACTIVER** : sélectionne des traits, clique **Simplifier…**, règle la tolérance, clique **Appliquer**.
- **DÉSACTIVER** : re-clique **Simplifier…** ou `Échap` pour fermer le popover. Pour défaire l'effet : **`⌘Z`** (bit-exact). ⚠️ **Il n'y a pas d'aperçu** — la sortie EST `⌘Z`.
- **PERSISTE ?** La **tolérance** oui (`encre-simplify-v1`). Le résultat appliqué est une mutation du document → persisté aussi.
- **QUOI JUGER** : à 0,25 px, est-ce que le tracé est visuellement inchangé ? À 0,5 px, où commences-tu à voir la différence ? Et surtout : **est-ce que la POINTE s'épaissit ou se pince** ?
- **QUESTIONS** : *arbitrage n°6* — simplifier, c'est rééchantillonner une **LARGEUR** autant qu'une polyligne. **Réserve chiffrée** : le coût est concentré à la pointe — sur une boîte fixe de 68×68 en queue de trait, l'encre passe de **152 px à 126** à 0,25 et de **152 à 49** à 0,5, là où les Ciseaux (qui bakent sans simplifier) rendent 152 → 152. Si le résultat épaissit ou pince, la tranche rétrécit à « simplifier sans toucher au rayon ».
- **PIÈGE** : la ligne de lecture du popover décrit la sélection COURANTE ; changer de sélection la remet à jour. Pas d'aperçu = il faut appliquer pour juger, puis `⌘Z`.

---

### Portée de la gomme : calque actif / tous les calques — 6.16a

- **OÙ** : outil **Gomme** (`E`) → **re-clique le bouton gomme de la barre haute** pour ouvrir le popover de brosse → rangée **« Portée »** (juste sous la rangée « Gomme » Pixel/Trait) → **Calque actif** (défaut) · **Tous les calques**.
- **ACTIVER** : `E`, re-clique le bouton gomme, clique **Tous les calques**. Un **second anneau** apparaît au curseur — c'est l'indicateur.
- **DÉSACTIVER** : même chemin, clique **Calque actif**. Le second anneau disparaît.
- **PERSISTE ?** **OUI** (`encre-gomme-portee-v1`, `src/tools.ts:104`). Une gomme laissée en « Tous les calques » **revient ainsi au rechargement** — et une gomme qui mord des calques que tu ne visais pas ressemble beaucoup à un bug.
- **QUOI JUGER** : le second anneau au curseur suffit-il à te rappeler dans quelle portée tu es ? Effacer sur tous les calques rend-il **un seul `⌘Z`** comme tu l'attends ?
- **QUESTIONS** : —
- **PIÈGE** : en portée « tous », les calques **masqués** et **verrouillés** sont épargnés — en silence. En mode **Trait** + portée « tous », c'est le trait du calque du DESSUS qui part, pas celui du plus grand id. La rangée « Portée » n'apparaît que quand la gomme est l'outil actif.

---

### Boîte de transform : modes Uniforme / Libre — 6.17

- **OÙ** : sélection vivante → la boîte apparaît toute seule (8 poignées **bleues** = échelle, une poignée **verte** au-dessus = rotation). Barre du bas, moitié ACTIONS → onglets **Uniforme** · **Libre** · **Distort**.
- **ACTIVER** : sélectionne, tire une poignée. **Uniforme** (défaut) = les coins gardent les proportions, `⇧` pendant le glissement libère les deux axes. **Libre** = l'inverse, `⇧` garde les proportions.
- **DÉSACTIVER** : `Échap` ferme la boîte et vide la sélection. **Réinitialiser** (bouton) annule les transformations sans perdre la sélection. `⌘Z` défait (bit-exact). Pour revenir au mode neutre : onglet **Uniforme**.
- **PERSISTE ?** **OUI**, le mode d'onglet (`encre-xformmode-v1`). Si tu laisses **Libre** ou **Distort**, tu **rouvres dedans** — et la boîte se comportera autrement que le geste 3E que tu connais.
- **QUOI JUGER** : **Uniforme est le geste de la 3E que tu as validé le 2026-07-22** — il doit être exactement celui d'avant. Si quelque chose a bougé ici, c'est le signal d'alarme de toute la vague.
- **QUESTIONS** : —
- **PIÈGE** : **un booléen armé désarme la boîte** (voir Booléens). Sous les Ciseaux et le Cutter, l'intérieur de la boîte ne déplace pas (exception voulue). Les onglets de mode sont dans la moitié ACTIONS : sans sélection, tu ne peux pas revoir ni changer le mode — donc **tu ne peux pas vérifier dans quel mode tu es avant d'avoir sélectionné quelque chose**.

---

### Nœud jaune (rotation de boîte), angle numérique, ↻ 45° — 6.17

- **OÙ** : boîte de transform → **nœud JAUNE**, 52 px au-dessus du haut de la boîte (au-dessus du nœud vert, qui est à 28 px). Barre du bas, moitié ACTIONS → champ **angle** (« ° ») et bouton **↻ 45°**.
- **ACTIVER** : tire le **nœud jaune** pour incliner le CADRE sans bouger l'encre — ensuite l'échelle s'applique dans les axes de la boîte. Ou tape un nombre dans le champ **angle** + **`⏎`** pour tourner la sélection de cet angle. Ou clique **↻ 45°**.
- **DÉSACTIVER** : `Échap` **pendant le geste du nœud jaune** rend l'angle de départ. `Échap` **dans le champ angle** quitte le champ sans valider. Vider la sélection (`Échap`) **remet l'angle de boîte à 0**. Une rotation appliquée se défait par `⌘Z`.
- **PERSISTE ?** Non — l'angle de boîte est un état de session, remis à 0 par `clearSelection`. La géométrie tournée, elle, est persistée.
- **QUOI JUGER** : le nœud jaune est-il distinguable du vert à l'œil (52 px vs 28 px au-dessus) ? Le champ angle donne-t-il la bonne lecture au repos (angle de boîte) et pendant un geste (angle du geste) ?
- **QUESTIONS** : *(réserve confirmée par la mesure)* — **« 8 × 45° = retour au bit » est FAUX** : la forme revient exactement, les octets non (huit ops, huit arrondis f32). En revanche `⌘Z` × 8 EST bit-exact. Est-ce que ça se voit à l'œil ?
- **PIÈGE** : le nœud jaune **ne mute rien** — il ne fait que réorienter le cadre. Si tu attends qu'il tourne le dessin, c'est le nœud **VERT** qu'il te faut. Une saisie non numérique dans le champ angle est refusée avec un message, et le champ est remis à la vérité.

---

### Distort (perspective 4 coins) + Shear — 6.18

- **OÙ** : sélection vivante → barre du bas, moitié ACTIONS → onglet **Distort**.
- **ACTIVER** : onglet **Distort**, puis tire un **coin** (perspective, les 4 coins deviennent indépendants) ou une **arête** (cisaillement).
- **DÉSACTIVER** : onglet **Uniforme** pour revenir au neutre. `Échap` ferme la boîte. `⌘Z` défait (bit-exact).
- **PERSISTE ?** **OUI**, l'onglet (même clé `encre-xformmode-v1`) — laisser Distort actif change le comportement de la boîte à la prochaine session.
- **QUOI JUGER** : **pendant le geste, seul le CADRE se déforme — l'encre suit au lâcher.** C'est une décision mesurée (l'aperçu affine dérive de 40,9 à 308,6 px pour un trait qui remplit la boîte). Est-ce que ce décalage entre ce que tu tires et ce que tu obtiens est acceptable ?
- **QUESTIONS** : *arbitrage n°5* — **Distort n'a pas de fidélité de LARGEUR** : le rayon n'est pas corrigé, donc la largeur du trait suit l'échelle globale et pas la locale. Étalement mesuré : **×1,71** (déformation douce), **×1,93** (coin libre), **×31,6** (forte). Si ça te gêne, on paie un rayon par point recalculé — ce qui exige de baker, et déplace le dernier point de 3,255 px.
- **PIÈGE** : le Warp mesh (déformation par grille) est explicitement hors vague. Distort ne fait pas d'aperçu d'encre — s'il ne se passe « rien » pendant que tu tires, c'est normal, regarde le cadre.

---

### Magnétisme de la boîte (guides bleus / jaunes + aimant 15°) — 6.19

- **OÙ** : **sélection vivante** → barre du bas, moitié ACTIONS → bouton **Magnétisme**. **ÉTEINT par défaut.**
- **ACTIVER** : sélectionne quelque chose, clique **Magnétisme**. Pendant un glissement de boîte, des guides apparaissent : **bleus** = alignement aux traits voisins du calque actif, **jaunes** = axes du canvas / centre de vue. La rotation colle aux multiples de 15°.
- **DÉSACTIVER** : re-clique **Magnétisme** (bascule). Suspension ponctuelle : tenir **`⌥` pendant le glissement** (pas au posé — c'est la pipette).
- **PERSISTE ?** **OUI** (`encre-magnetisme-v1`). ⚠️ Et comme le bouton n'existe que **sous une sélection vivante**, si tu l'as laissé allumé, il faut **re-sélectionner quelque chose** pour pouvoir l'éteindre.
- **QUOI JUGER** : le seuil de 6 px t'aide-t-il ou te colle-t-il ? Les guides qui n'apparaissent **que tant que ça mord** (un événement, pas un état) suffisent-ils à comprendre pourquoi la boîte a sauté ? L'aimant 15° (colle de 14° à 17,5°, libère à 13,5° et 18°) est-il bien dosé ?
- **QUESTIONS** :
  - *arbitrage n°18 (T19)* — **le magnétisme est livré ÉTEINT**, alors que Procreate a son « Snapping » allumé par défaut. Choix fait pour que le geste 3E reste le neutre du projet. Le veux-tu allumé d'entrée ?
  - *arbitrage n°19 (T19)* — **le seuil d'accrochage, 6 px écran**. En document dense il y a presque toujours une ligne à portée (mesuré à `?seed=8000` : l'aimant a préféré deux voisins à la cible). Trop collant ? Pas assez ?
  - *arbitrage n°20 (T19)* — **les guides s'allument à l'événement, pas en permanence**. S'il te faut un repère qui PERSISTE (grille, règle posée), c'est un autre chantier.
- **PIÈGE** : à ne pas confondre avec « Accrocher les traits » ci-dessous — **deux interrupteurs distincts, deux gestes sans rapport**, rangés à deux endroits différents. `⇧` (crans de 15° en rotation) **prime** sur l'aimant.

---

### Accrocher les traits (Ruler Snap) — 6.19

- **OÙ** : **sidebar de gauche** → bouton **aimant** (`#btn-accroche`, à côté du cadenas de verrou d'épaisseur), infobulle « le premier et le dernier point d'un tracé s'aimantent au trait voisin du calque actif (éteint par défaut) ». **ÉTEINT par défaut.**
- **ACTIVER** : clique le bouton aimant de la sidebar. Il s'allume (`aria-pressed`). Trace ensuite près d'un trait existant.
- **DÉSACTIVER** : re-clique le même bouton. **Il est toujours visible dans la sidebar** — c'est le seul réglage de la vague dont la sortie n'a besoin d'aucun préalable.
- **PERSISTE ?** **OUI** (`encre-accroche-traits-v1`). Laissé allumé, il revient allumé — et un trait qui saute sous la pointe est exactement le genre de chose qu'on prend pour un bug.
- **QUOI JUGER** : **c'est LA question de la règle n°1 du projet.** Accrocher le premier point **DÉPLACE l'encre sous ta pointe** — mesuré, le point saute de **5 px** (plafonné à 10 px écran) pour se poser exactement sur la ligne centrale du voisin. Est-ce que ça t'aide, ou est-ce que ça trahit ta main ?
- **QUESTIONS** : *arbitrage n°3* — **le Ruler Snap déplace l'encre sous la pointe.** Livré éteint pour cette raison. S'il te plaît à l'usage, il devient un réglage recommandé ; sinon il reste éteint et l'accrochage ne vaut que pour la transformation.
- **PIÈGE** : la gomme, le QuickShape et les autres calques sont **exclus** de l'accrochage (voulu). Ne concerne que le **premier** et le **dernier** point d'un tracé, pas les points intermédiaires. Ne pas confondre avec le **Magnétisme** de la boîte.

---

### Rotation du canevas (R + glisser, pastille, ⇧R) — 6.22 / 6.23 / 6.24

- **OÙ** : aucun bouton d'activation. **`R` maintenu + glisser** à la souris (miroir exact d'`Espace` + glisser pour le pan). La sortie est une **pastille en bas à droite** (`#pastille-rot`), visible **seulement** quand l'angle n'est pas nul, qui affiche « 37° ⟲ ».
- **ACTIVER** : maintiens **`R`**, glisse. Le centre de rotation est **le curseur au posé**. **`⇧` pendant le geste** = crans de 15°. Le snap automatique colle aux multiples de 90° (entrée ±3°, sortie ±5°) — **c'est le seul accrochage ALLUMÉ par défaut du projet**.
- **DÉSACTIVER** : **clique la pastille** en bas à droite, ou **`⇧R`**. Les deux passent par un `setAngle(0)` littéral (retour bit-exact au canevas droit). `Échap` **ne redresse PAS** le canevas.
- **PERSISTE ?** **NON.** L'angle n'est pas sauvegardé (`SavedCamera` = x, y, zoom seulement, `src/persist.ts:76`). Un rechargement rend le canevas droit — c'est le seul état de la vague dont le rechargement est une sortie.
- **QUOI JUGER**, dans cet ordre :
  1. tant que tu n'as pas touché `R`, **la pastille doit être invisible** et tout doit être comme aux sections précédentes ;
  2. `R` + glisser en partant d'un **coin** du dessin : le détail sous ton curseur doit **rester sous ton curseur** (le banc mesure 0 px d'écart, mais « ça tourne autour du bon point » est un ressenti) ;
  3. le snap 90° : approche doucement — est-ce que ça aide, ou est-ce que ça t'empêche de tenir un angle voisin de 90° ?
  4. **dessine sur un canevas tourné**, puis redresse : l'encre doit être là où ta main est passée — et surtout, **est-ce que dessiner de travers est agréable ?**
  5. tourne en continu sur ton canvas le plus chargé : mesuré à **+0,6 ms de CPU par frame** contre un pan, mais le banc tourne sur un rasterizer LOGICIEL — **le mur d'horloge de ta machine est le seul verdict**.
- **QUESTIONS** : —
- **PIÈGE** : une rotation **abandonne le mémo de `F`** (comme Recentrer) : après avoir tourné, re-taper `F` refait un cadrage neuf au lieu de rendre la vue précédente. La touche `R` n'arme la rotation **que sans modificateur** — donc `⇧R` redresse au lieu de tourner, sans conflit. Le **pinch-twist** (tourner à deux doigts) est câblé mais **injouable à la souris/trackpad** (macOS envoie des `wheel`) : il attend dans `docs/tests-tablette.md` §7. Enfin : la pastille se teste sur l'angle EXACT — à 0,2° elle reste affichée, ce qui est voulu.

---

### Compress ZIndexes (recompaction des ordres) — 6.12

- **OÙ** : **aucun contrôle d'interface.** La routine tourne **au chargement du document**, et seulement là (le seul instant où rien n'est monté ni cuit), quand plus de 50 % des créneaux d'`order` sont perdus. Sonde de banc : `?compact=1` dans l'URL pour forcer, `__encre.compressOrders()` en console.
- **ACTIVER** : rien à faire — c'est automatique.
- **DÉSACTIVER** : rien à désactiver.
- **PERSISTE ?** **OUI** — le disque (schéma v:3) est réécrit avec les ordres compactés, donc l'effet survit au rechargement suivant.
- **QUOI JUGER** : rien de visible **doit** changer. Si tu vois un trait passer devant ou derrière un autre après un rechargement, c'est un vrai bug à signaler (prouvé au banc à 0 pixel de différence sur 350 000, 100 001 positions).
- **QUESTIONS** : —
- **PIÈGE** : c'est la seule rangée de la vague sans aucune affordance. Elle est là pour éviter qu'« Avancer » d'Arrange n'épuise une réserve dont personne ne s'occupe — les deux vont ensemble.

---

### Non livré dans cette vague

- **Découpe du surligneur / encre translucide au Cutter** — refusée et annoncée par un toast. Trancher net y ouvre une couture claire de **1 264 px contre 155** pour un bout arrondi ; trois variantes écrites et mesurées, aucune ne referme (projeter : 1 265 ; omettre les disques traversants : 2 701 ; projeter + triangles d'aire nulle : 1 264). Attend l'**arbitrage n°1**.
- **Résidu du liseré au cas extrême (r/R = 0,89)** — estimé en tranche 21, **non entrepris**. Le mur reste debout : l'encre débordante appartient aux DEUX morceaux à la fois, donc le fermer suppose une information que `tessellateStroke` n'a pas (il tessellise UN tracé, sur le chemin chaud). Les deux seules voies sont un booléen de polygones (Clipper2 = changement d'architecture) ou un couplage inter-traits dans le tessellateur.
- **Voile sur le non-sélectionné (Selection Mask Visibility à la Procreate)** — écarté, chiffré : teinter tout le reste coûterait **25 à 31 ms par geste**, et percer un trou exige de trianguler un contour auto-intersectant (leçon n°1). Le curseur « Visibilité » livré porte sur la teinte de ce qui EST sélectionné, grandeur inverse et coût nul.
- **Imbrication de groupes de traits** et **isolation d'objet** — écartées et argumentées en tranche 14.
- **Recoller deux traits étrangers** (pas issus de la même coupure) — écarté : géométries et rayons bakés incompatibles.
- **Warp mesh** (déformation par grille) — explicitement hors vague, tranche 18.
- **Sélections sauvegardées** (Save & Load, Reload Previous par tap-hold) et **Select Layer Contents** — rangées du comparatif §1.7 jamais tranchées ; elles devaient être versées « en fin de bloc B si le temps le permet ». Le bouton **« Même calque »** couvre en partie le second.
- **Pinch-twist** (rotation à deux doigts) — **câblé** (zone morte 8°, ancre au centroïde) mais **non mesuré et injouable** sur une machine sans écran tactile. Reporté à `docs/tests-tablette.md` §7.
- **Fermeture de la fuite du garde anti-redécoupe** — abaissée mais **pas fermée** (39 → 20 → 11 morceaux avant la 2bis ; 9 puis 6 après). Le résidu ne déplace **pas un pixel** (passe 2 bit-identique sur 85 259 px) : c'est du churn de document pur. La fermeture est une question d'IDENTITÉ de frontière, pas de seuil — piste écrite (marquer les frontières déjà coupées via `capStart`/`capEnd`).
- **`?legacy=1` laisse les gommes entières** — backlog assumé depuis le 2026-07-25 (repli de banc).

---

## VAGUE 7 — galerie, format natif & exports

> Sources : `docs/tests-vague7.md` (dossier de gate, 44 arbitrages),
> `docs/vague7-tranches.md` (plan), et **`src/` vérifié un par un** — l'UI a
> bougé depuis (le popover Actions est devenu un hub à 4 onglets en vague 10).
> Tout chemin ci-dessous a été retrouvé dans le code, sauf mention `⚠️`.

**Les deux choses à savoir avant de commencer cette vague.**

1. **Il n'existe AUCUN raccourci clavier** pour Galerie, Repères ou Actions —
   ces trois-là s'ouvrent au clic sur leur bouton de la barre du haut, et à rien
   d'autre (`src/tools.ts` § `KEYS` ne contient que les outils ; les trois
   boutons ne sont câblés que sur `pointerdown`).
2. **Deux grammaires de fermeture cohabitent, et elles ne sont pas les mêmes.**
   - Les **popovers** (Actions, Repères) : second clic sur leur bouton, ou
     **Échap**. **Un clic dehors ne les ferme PAS** (aucun écouteur de clic
     extérieur dans `tools.ts`) — c'est le piège de sortie n°1 de cette vague.
   - La **Galerie** (panneau plein) : la croix, **Échap**, **un clic dehors**,
     ou un second clic sur « Galerie » (`src/galerie.ts:944-957`).

---

### Exporter — PNG / JPEG — 7.1

- **OÙ** : barre du haut → bouton **clé à molette** (`Actions — partager (export PNG / JPEG)`, à droite du séparateur, entre « Texte » et « Ajustements ») → le popover s'ouvre **toujours** sur l'onglet **Partager** (les 4 onglets sont : Partager · Préférences · Information · Aide). Réglages, dans l'ordre : **Cadre** (Vue actuelle / Tout le dessin / Région choisie / Sélection) → bouton `⬚ Choisir une région…` → **Format** (PNG / JPEG / SVG (vectoriel) / PDF (vectoriel, 1 page)) → **Taille** → **Impression (dpi)** → **Fond du canvas** (case) → **Qualité** (JPEG seulement) → ligne de lecture → bouton **Exporter**. Pas de raccourci clavier.
- **ACTIVER** : clique la clé à molette. Choisis Cadre = « Vue actuelle », Format = PNG, Taille = ×1, Fond coché. Clique **Exporter**.
- **DÉSACTIVER** : rien à désactiver — un export ne laisse aucun état derrière lui. Pour refermer le panneau : **second clic sur la clé** ou **Échap**. Un clic sur le canvas ne le ferme pas. Le fichier atterrit dans ton dossier **Téléchargements**, nommé `encre-AAAA-MM-JJ.png` (ou `.jpg`) — date locale, **sans heure ni nom de document**, donc deux exports le même jour se suffixent par le navigateur (`(1)`, `(2)`…). Rien n'est écrit dans ton document.
- **PERSISTE ?** **Non.** Aucun réglage du panneau n'est écrit (aucun `localStorage` dans `src/exporter.ts`, rien dans `src/prefs.ts`). Un rechargement remet les valeurs du balisage : Cadre = Vue actuelle, Format = PNG, Fond **coché**, Qualité **92 %**, DPI **300**.
- **QUOI JUGER** : ouvre le PNG. Il doit être **exactement ce que l'écran montrait** — même cadrage, mêmes couleurs, même fond — et **sans aucune surcouche** (ni cadre de sélection, ni pointillés de lasso, ni curseur de gomme). Deuxième chose, plus importante : **regarde l'écran pendant le clic**. La caméra ne doit ni bouger, ni clignoter, ni montrer une vue intermédiaire — même en exportant « Tout le dessin », c'est-à-dire un cadrage complètement différent. Ensuite, vérifie que la molette « glisse » toujours normalement (si la vue dérive seule après l'export, c'est la restauration du lissage).
- **QUESTIONS** :
  - **Arbitrage 1** — deux cadres nommés (« Vue actuelle » / « Tout le dessin ») : les deux te servent, ou l'un des deux est de trop ?
  - **Arbitrage 8** — sur un **canevas tourné**, « Vue actuelle » exporte l'image penchée telle que tu la vois, « Tout le dessin » exporte **droit**. Est-ce ce que tu attends ?
  - **Arbitrage 9** — les tailles proposées (×1 à ×4 pour la vue ; 1 024 / 2 048 / 4 096 px + « Natif » pour tout le dessin) sont-elles les bonnes ?
  - **Arbitrage 10** — le plafond est **12 mégapixels** (+ le max du GPU lu au démarrage). C'est une **estimation, pas une mesure** : sur ton écran Retina, « Vue actuelle ×2 » sera probablement **refusé**. Si ×2 doit passer, c'est ce chiffre qu'on monte — dis-le.
  - **Arbitrage 12** — **pas de barre de progression, l'interface fige** pendant la capture. C'est le prix de « la caméra ne bouge jamais ». Si l'attente se sent, on découpe (et la caméra deviendra visible pendant l'export).
  - **Arbitrage 13** — nom de fichier `encre-2026-08-02.png`, sans heure ni nom de document. Suffisant ?
  - **Arbitrage 2** — le fond suit la case : cochée = couleur du canvas, décochée = **transparent**. Le damier n'est jamais exporté. OK ?
  - **Réserve ouverte** — un PNG **transparent** d'un calque en **Multiply sort NOIR**. C'est **fidèle au moteur** (un multiply sans fond multiplie par zéro ; 0 écart mesuré entre l'image et l'écran quand tu masques le fond). **Faut-il t'avertir** quand tu décoches le fond alors qu'un calque a besoin d'un backdrop ?
- **PIÈGE** :
  - **JPEG force le fond** : passer en JPEG **coche et grise** la case Fond toute seule et fait apparaître le curseur Qualité. Ce n'est pas un bug, c'est le format qui n'a pas d'alpha.
  - **Un export pendant un geste REFUSE** (« Terminez le geste avant d'exporter ») — et ton trait ne doit pas être coupé. Si tu vois un trait coupé, c'est un vrai bug.
  - **En vue dense (champ lointain), l'image vient des TUILES** : blend modes et écrêtage y sont approximés en Normal, et le **fond est cuit dans l'encre** — donc un PNG « transparent » y garde du papier. Un message le dit après l'export. C'est une limite du moteur, pas de l'export.
  - **Juste après un export en vue dense**, une tuile qui était en train d'apparaître **apparaît d'un coup** au lieu de fondre. Une fois, sans conséquence.
  - **Le refus est chiffré et il ne produit AUCUN fichier.** Si la ligne de lecture vire à l'orange, cliquer Exporter répète le refus — c'est normal, pas un bouton mort.
  - **Un export non prêt refuse plutôt que de sortir une image incomplète** (« combien de traits manquaient »). Ce qu'on ne veut à aucun prix, c'est une image à moitié cuite qui a l'air bonne : teste-le en allant dessiner très loin, revenant, dézoomant, puis exportant **immédiatement**.
  - **`?legacy=1`** plafonne à 4 200 meshes montés ; le refus existe mais n'est pas atteignable dans le domaine testé.

### Exporter — SVG (vectoriel) — 7.6

- **OÙ** : clé à molette → onglet **Partager** → **Format** → `SVG (vectoriel)`. Mêmes cadres, même case **Fond du canvas**. Les lignes **Taille** et **Qualité** **disparaissent** (un vecteur n'a pas de résolution). La ligne de lecture porte le devis **et** les avertissements, précédés de `⚠`.
- **ACTIVER** : Format = SVG → vérifie la ligne de lecture → **Exporter**.
- **DÉSACTIVER** : remets **Format = PNG** pour retrouver Taille et Qualité. Le panneau se referme par la clé ou Échap. Fichier : `encre-AAAA-MM-JJ.svg` dans Téléchargements. Rien n'est touché dans ton document.
- **PERSISTE ?** **Non** — le format revient à PNG au rechargement.
- **QUOI JUGER** : ouvre le fichier dans un navigateur → **la même image**. Ouvre-le dans Illustrator ou Inkscape → des **chemins remplis, un groupe par calque**, sélectionnables un par un. Puis exporte le **même cadre en PNG** et compare côte à côte : formes et couleurs doivent coïncider. Enfin zoome très fort **dans** le SVG : les ronds restent parfaits (ce sont de vrais arcs), les courbes ont la finesse du cadre exporté.
- **QUESTIONS** :
  - **Arbitrage 6** — ta **gomme** n'existe dans aucun format vectoriel : le SVG sort l'encre **ENTIÈRE, non gommée**. C'est annoncé avant le clic, écrit en commentaire dans le fichier et répété en console. **L'avertissement suffit, ou il faut refuser l'export ?**
  - **Arbitrage 26** — le SVG partage le panneau Partager au lieu d'avoir le sien. OK ?
  - **Arbitrage 28** — le SVG est lisse **à l'échelle du cadre exporté** : pour un vecteur destiné à être agrandi, il faut exporter « Vue actuelle » **en étant déjà zoomé**. À juger.
  - **Arbitrage 29** — budget **48 Mo**, refus chiffré au-delà (100 000 traits ≈ 179 Mo, refusés en proposant deux sorties : cadre « Vue actuelle », ou PNG).
  - **Arbitrage 30** — un **bandeau « Génération du SVG… »**, pas de barre de progression (322 ms pour 15 Mo, ~1 s au plafond). Si l'attente se sent, dis-le.
  - **Arbitrage 27** — l'union des primitives est déléguée au lecteur SVG (`fill-rule: nonzero`). Un lecteur conforme rend la même forme ; un lecteur exotique pourrait différer.
- **PIÈGE** :
  - **10 de nos 26 modes de fusion** n'existent pas en SVG : ils **retombent en Normal**, calques **nommés** dans l'avertissement. Les 16 du jeu W3C passent tels quels.
  - **Alpha Lock et écrêtage ne sont pas représentés** (ce sont des restrictions de peinture ; en SVG l'encre s'étale partout où sa géométrie va). Annoncés.
  - **Un bout de trait DÉCOUPÉ ressort arrondi** (le tranchage net est une opération de rendu, appliquée après la ligne centrale). Annoncé.
  - **Le fichier est gros par nature** : ≈ 150 octets par point de la main ; 8 000 traits = 15 Mo. Pas de `<defs>`, pas de réutilisation de formes.

### Exporter — PDF (vectoriel, 1 page) — 7.7

- **OÙ** : clé à molette → **Partager** → **Format** → `PDF (vectoriel, 1 page)`. Mêmes cadres, même case Fond, même ligne de lecture. Le fichier est écrit **à la main**, sans dépendance.
- **ACTIVER** : Format = PDF → lis la ligne (taille **et** temps de génération) → **Exporter**.
- **DÉSACTIVER** : remets Format = PNG. Fichier : `encre-AAAA-MM-JJ.pdf` dans Téléchargements. Aucun effet sur le document.
- **PERSISTE ?** **Non.**
- **QUOI JUGER** : ouvre-le dans Aperçu, Chrome, Acrobat : la **même image**, **dans le bon sens**, et zoomable sans pixelliser. Le piège classique du PDF est l'axe Y : dessine une forme franchement **asymétrique** (un L, une flèche) et vérifie qu'elle n'est pas retournée — une croix ne dirait rien. Ouvre ensuite les **propriétés du document** dans ton lecteur : les mêmes limites y sont écrites, **accents compris**.
- **QUESTIONS** :
  - **Arbitrage 31** — les **16 modes W3C passent** en PDF (`/BM`), les 10 maison retombent en Normal avec leurs calques nommés — même règle qu'en SVG. OK ?
  - **Arbitrage 32** — **l'opacité de CALQUE est aplatie trait par trait** : deux traits d'un même calque à 60 % qui se croisent seront **plus denses** dans le PDF qu'à l'écran. Mets un calque à 50 %, croise deux traits, regarde : **est-ce que ça se voit assez pour gêner ?** (le SVG, lui, n'a pas ce défaut).
  - **Arbitrage 33** — une page = un cadre, 1 unité de dessin = 1 point (72 dpi) ; au-delà de 14 400 pt le dessin est mis à l'échelle et le dpi obtenu est annoncé.
  - **Arbitrage 34** — budget **24 Mo**, réglé sur le **temps** (≈ 5 s d'attente au plafond ; 8 000 traits = 2,4 s). La génération est **synchrone** avec un bandeau avant. **À juger : l'attente se sent-elle ?**
  - **Arbitrage 35** — métadonnées en UTF-16BE (les accents passent). Vérifiable dans les propriétés du document.
  - **Arbitrage 5 / 6** — périmètre A assumé : la gomme n'est **pas** exportée (même mur qu'en SVG), et c'est écrit dans les métadonnées du fichier.
- **PIÈGE** :
  - **Un seul cadre, une seule page** : pas de multi-pages, pas de choix de format de page, pas de marges. « Tout le dessin » sur un canvas très étalé donne **une page très allongée** — fidèle, mais ce n'est pas un A4.
  - **Ordre de messages inversé en cas de refus** (relevé de garde, honnête mais bizarre à lire) : « Génération du PDF… » part **avant** le refus « Terminez le geste avant d'exporter », qui arrive par-dessus. Si ça surprend, c'est ici.
  - **Pas de texte, pas de polices, pas d'images** dans le PDF — le document n'en contient pas (l'image de référence en est exclue par construction, cf. 7.9).

### Choisir une région… (cadre « Région choisie ») — 7.8

- **OÙ** : clé à molette → **Partager** → bouton **`⬚ Choisir une région…`** (juste sous la liste Cadre). Il ouvre un mode plein écran : un **voile** assombrit ce qui sortira de l'image, un **rectangle à huit poignées bleues** (celles de la boîte de transform), et une **barre en bas au centre** qui affiche `N × M px écran` avec **Valider** et **Annuler**.
- **ACTIVER** : clique `⬚ Choisir une région…`. Un cadre par défaut apparaît au centre (deux tiers de l'écran) : **pose DEDANS pour le déplacer**, **DEHORS pour en tirer un neuf**, attrape une poignée pour l'ajuster. Clique **Valider**. La liste **Cadre** bascule alors utilement sur `Région choisie`.
- **DÉSACTIVER** : trois sorties du **mode** — **Échap**, le bouton **Annuler**, ou **Valider** (qui retient le cadre). Pour **ne plus exporter la région** : remets **Cadre = « Vue actuelle »** dans la liste. ⚠️ **Il n'existe aucun bouton « oublier la région »** : le rectangle reste en mémoire pour la session (`regionExport`, `src/main.ts:864`) et n'est effacé que par un **changement de document** ou un **import `.encre`** (`viderDocument()`, `src/main.ts:13426`). Rouvrir le mode repart du dernier rectangle, pas d'un cadre neuf.
- **PERSISTE ?** **Non** — session seulement, en mémoire. Un rechargement de page la perd, et le cadre `Région choisie` refuse alors en le disant (« Aucune région choisie — clique « Choisir une région » pour tirer un rectangle »).
- **QUOI JUGER** : exporte en PNG et vérifie que l'image **commence et finit exactement où le rectangle était** — **même si tu as pané ou zoomé entre le choix et l'export** (le cadre est retenu dans le dessin, pas dans la fenêtre). Puis exporte la **même région en SVG** : les deux doivent montrer la même chose.
- **QUESTIONS** :
  - **Arbitrage 36** — le cadre « Région » vaut pour **les quatre formats**, pas seulement l'image. OK ?
  - **Arbitrage 37** — la région est retenue **en coordonnées monde** et participe au rebasage (elle ne dérive donc pas). OK ?
  - **Arbitrage 38** — **« Crop / Resize » n'existe PAS comme opération destructive** : chez Procreate choisir un format redimensionne le document ; ici le document reste infini et tu choisis un **cadre de sortie**. **Est-ce qu'un « vrai » recadrage te manque ?**
  - **Arbitrage 39** — le cadre par défaut couvre les deux tiers de l'écran, et poser dedans le déplace / dehors en tire un neuf. Est-ce le bon geste ?
- **PIÈGE** :
  - **Sous canevas TOURNÉ, la région exportée est l'AABB du rectangle tiré** : un rectangle d'écran penché devient en monde un quadrilatère dont on prend la boîte englobante — **l'image contiendra un peu plus que ce que le voile montrait**. Ce n'est pas un bug de cadrage.
  - **La barre du sélecteur est fixe, en bas au centre** : sur un cadre très bas elle peut **recouvrir la poignée sud**. Contournement : déplace le cadre.
  - **Un rectangle sous 12 px de côté est refusé** au Valider (« Région trop petite »).
  - **Le mode refuse de s'ouvrir pendant un geste** (« Termine le geste avant de choisir une région »).
  - Conflit d'écran avec **la boîte de transform de sélection** et **le cadre d'ajustement de la référence** : les trois utilisent les mêmes poignées bleues. Deux ne peuvent pas être ouverts ensemble (Échap ferme la région **avant** l'ajustement de référence, `src/main.ts:15572-15581`), mais visuellement ils se ressemblent — sache lequel est ouvert.

### Impression (dpi) — presets A4 / A3 / Letter / carrés — 7.8

- **OÙ** : clé à molette → **Partager** → champ **`Impression (dpi)`** (nombre, 36 à 1200, défaut **300**) ; les presets vivent dans la liste **Taille**, sous un sous-groupe intitulé `Impression (300 dpi)` : `A4 (29,7 cm) → 3 508 px`, A3, Letter, `Carré 20 cm`, `Carré 10 cm`.
- **ACTIVER** : choisis un cadre **autre que « Vue actuelle »** (le sous-groupe n'apparaît que là — une vue est un multiplicateur de dalle, pas une dimension physique), puis prends un preset dans **Taille**. Change le DPI : les **libellés de la liste se recalculent** (600 dpi → 7 016 px).
- **DÉSACTIVER** : reprends une taille en pixels dans la liste Taille (1 024 / 2 048 / 4 096 / Natif). Le champ DPI n'a aucun effet tant qu'aucun preset n'est sélectionné.
- **PERSISTE ?** **Non** — DPI revient à 300 au rechargement.
- **QUOI JUGER** : la **ligne de lecture doit dire toute la chaîne du chiffre** — « Impression : 300 dpi sur 29,7 cm = 3 508 px de plus grand côté ». Un nombre de pixels sans son dpi ni sa dimension physique ne peut être ni confirmé ni contredit : c'est ça qu'on juge ici.
- **QUESTIONS** : — (rattaché à l'arbitrage 36, cadre partagé).
- **PIÈGE** : les presets **disparaissent** si tu repasses sur « Vue actuelle » — ce n'est pas une perte de réglage, c'est que l'unité change. Et un preset en haute résolution peut **franchir le plafond de 12 Mpx** : la ligne vire alors à l'orange et l'export refuse.

### Cadre « Sélection » — 7.8

- **OÙ** : outil **lasso** (bouton `Sélection — lasso (S)` de la barre, ou touche **S** / **V**) → sélectionne des traits → clé à molette → **Partager** → **Cadre** = `Sélection`.
- **ACTIVER** : fais une sélection au lasso (les traits deviennent bleus), puis choisis Cadre = Sélection et le format voulu.
- **DÉSACTIVER** : remets **Cadre = « Vue actuelle »**. La sélection elle-même se vide par **Échap** sur le canvas (ou un clic à vide). Sans sélection, le cadre `Sélection` **refuse en le disant** (« Aucune sélection — sélectionne des traits au lasso »).
- **PERSISTE ?** **Non** — ni la sélection ni le choix de cadre ne survivent au rechargement.
- **QUOI JUGER** : en **SVG ou PDF**, le fichier ne doit contenir **que les traits sélectionnés**. En **PNG/JPEG**, le panneau doit te prévenir **avant le clic** que c'est un **recadrage** et te dire **combien de traits non sélectionnés** passent dans le rectangle — **vérifie que le compte est juste**. Vérifie aussi qu'après un export ordinaire la sélection est **toujours là, toujours bleue**, et que l'image ne montre **pas** la teinte bleue de sélection.
- **QUESTIONS** :
  - **Arbitrage 40** — « Sélection » **détoure en vectoriel** mais **recadre en raster**, et le raster le dit avec son chiffre. Masquer proprement en PNG demanderait de rejouer le mécanisme du glissement de sélection sur un chemin d'export : **nommé, compté, pas fait**. Acceptable ?
- **PIÈGE** :
  - **Deux comportements sous un même nom de cadre** : le même réglage « Sélection » détoure en SVG/PDF et **recadre** en PNG/JPEG. Si tu juges le PNG sans lire la note, ça ressemble à un bug de détourage.
  - La note d'intrus **n'apparaît pas** quand aucun trait étranger ne traverse la bbox de la sélection — l'absence de message est le comportement juste, pas un oubli.

### Exporter le document (.encre) — 7.2

- **OÙ** : clé à molette → **Partager** → faire défiler sous le bloc « Rejeu vidéo » → titre **Document** → bouton **« Exporter le document (.encre) »**.
- **ACTIVER** : clique le bouton. Un fichier `encre-AAAA-MM-JJ-HHMM.encre` se télécharge, et un bandeau dit le **nombre de traits** et la **taille**.
- **DÉSACTIVER** : rien à désactiver — c'est une écriture pure, **ton document n'est pas touché**. Le fichier vit dans Téléchargements ; le supprimer n'a aucune conséquence sur ton travail.
- **PERSISTE ?** Sans objet (aucun état). Le **contenu** du fichier, lui, porte tout ce que la base porte : traits, calques, groupes, verrous, ordre d'empilement, fond, caméra, **repères** et guides.
- **QUOI JUGER** : fabrique un document que tu reconnaîtras — plusieurs calques, un mode de fusion, un **groupe replié**, un calque masqué, un trait verrouillé, une couleur de fond — puis exporte. Le vrai jugement se fait au **retour** (entrée suivante). Sur un gros canvas, mesure ton ressenti d'attente : le banc donne 8 004 traits → **1,36 Mo, 59 ms**.
- **QUESTIONS** :
  - **Arbitrage 3** — le `.encre` est un **manifeste JSON + points binaires compressés**, pas un JSON lisible (la variante lisible ferait 150-200 Mo de texte sur 100 000 traits, et son `JSON.parse` est un mur mémoire sur un 8 Go). OK ?
- **PIÈGE** :
  - **La corbeille n'est pas exportée** : un trait effacé ne survit pas au fichier (l'undo ne survit déjà pas à un rechargement).
  - **Le thème est écrit mais pas relu** à l'import (voir entrée suivante).
  - **Un export pendant un geste REFUSE** — et ton trait ne doit pas être coupé.

### Importer un .encre… — 7.3 — ⚠️ REMPLACE TON DOCUMENT

- **OÙ** : clé à molette → **Partager** → titre **Document** → bouton **« Importer un .encre… »** (ouvre le sélecteur de fichiers, filtre `.encre`). **Deuxième chemin** : **déposer** le fichier **sur le panneau Partager** — jamais sur le canvas (le canvas est à l'encre ; le panneau prend une bordure de dépôt).
- **ACTIVER** : clique « Importer un .encre… », choisis un fichier. **L'import REMPLACE le document courant.**
- **DÉSACTIVER / REVENIR EN ARRIÈRE** : **il n'y a pas d'annulation** — ⌘Z ne ramène pas le document d'avant (`history.clear()` est appelé au remplacement, `src/main.ts:13402`). **Le retour se fait par la copie de sécurité** : avant chaque remplacement, un **second fichier `encre-sauvegarde-AAAA-MM-JJ-HHMM.encre` se télécharge automatiquement**. Pour revenir : **ré-importe ce fichier-là**. Vérifié dans le code (`telechargerOctets(octets, copie)`, `src/main.ts:13642`).
- **PERSISTE ?** **Oui, et c'est le point** : l'import **écrit dans la base**, pas seulement dans l'affichage. Recharge la page après un import — le document importé doit être là.
- **QUOI JUGER** : ré-importe le fichier que tu viens d'écrire. **Tout doit revenir** : mêmes traits, même empilement, mêmes noms de calques, même groupe replié, même fond, même position de caméra. Regarde en particulier **l'ordre des traits qui se recouvrent** — c'est ce qu'un format doit préserver et qu'une image ne dit pas. Puis ré-importe la **copie de sécurité** et vérifie que tu retrouves exactement l'état d'avant.
- **QUESTIONS** :
  - **Arbitrage 3 (2ᵉ moitié)** — **l'import REMPLACE** (avec copie automatique) au lieu d'« ouvrir à côté » ou de fusionner. Fusionner imposerait de remapper ids, `layerId` et `order` — les leçons n°36 et n°38 dans une seule opération sur tes données. **Est-ce la bonne sémantique pour toi ?**
  - **Réserve** — **la copie de sécurité se TÉLÉCHARGE** : **deux fichiers** arrivent dans Téléchargements quand tu importes. C'est voulu (un filet qu'il faut réclamer n'en est pas un). **Si c'est pénible, l'autre forme serait de la garder en mémoire avec un bouton « rendez-la-moi ».**
  - **Réserve** — **le thème n'est PAS appliqué** à l'import (seulement écrit dans le fichier) : un thème change la **couleur d'encre courante et la palette**, c'est-à-dire l'état de ton outil, pas le dessin. Le **fond du canvas**, lui, est bien restauré. À juger.
- **PIÈGE** :
  - **C'est l'action la plus destructive de la vague, avec la suppression de document.** Elle est irréversible par ⌘Z ; le seul retour est le fichier de sauvegarde.
  - **Un refus ne doit JAMAIS coûter le document courant** : renomme une image en `.encre` et importe-la — elle doit être **refusée avec un message qui dit pourquoi**, et **ton document ne doit pas avoir bougé d'un pixel**. C'est le test le plus important de la tranche.
  - **Un fichier corrompu puis recompressé est refusé** grâce à une empreinte des points inscrite dans le manifeste (sans elle il passait en silence — mesuré).
  - **L'import efface aussi la région d'export, l'image de référence, les guides et le texte en cours** (même siège `viderDocument`). Normal : ce sont des coordonnées du document qu'on quitte.
  - **La taille du motif de grain n'est PAS portée par le format** (réserve écrite dans le code) : importer remet le grain à l'usine.

### Repères — poser, retrouver, ranger, partager — 7.5

- **OÙ** : barre du haut, à gauche → bouton **marque-page** (`Repères — enregistrer et retrouver des vues (dossiers, liens)`, entre « Galerie » et « Guides de dessin »). Il ouvre un **popover** (pas un panneau plein : on navigue en regardant le canvas bouger derrière). Contenu : `＋ Poser un repère` · `🗂 Dossier` · la liste · `⧉ Copier le lien de la vue` · une note. En tête de liste, **trois repères calculés** : **🐣 Origine**, **🏠 Session**, **🌍 Vue globale**. Sur chaque rangée : **clic** = y aller, **double-clic sur le nom** = renommer, **glisser** = réordonner, **⌖** = recentrer sur la vue courante, **⧉** = copier son lien, **✕** = supprimer. Pas de raccourci clavier.
- **ACTIVER** : clique le marque-page, cadre ta vue, clique `＋ Poser un repère`.
- **DÉSACTIVER** : le popover se ferme par **second clic sur le bouton** ou **Échap** (pas par un clic dehors). Le bouton **reste allumé** tant que le popover est ouvert. Pour retirer un repère : **✕ → second clic pour confirmer** (le bouton se **désarme tout seul au bout de 4 s**). Les **trois du haut ne se suppriment ni ne se renomment** — ils sont calculés, jamais enregistrés.
- **PERSISTE ?** **Oui, par document** : IndexedDB, meta `bookmarks` (`src/persist.ts:118, 241, 510`). Repères, dossiers et noms survivent au rechargement ; un autre document **n'en hérite aucun** ; 🏠 Session est **reprise à chaque ouverture** (jamais persistée).
- **QUOI JUGER** : pose trois repères à trois endroits et **trois zooms très différents**, va ailleurs, reviens sur chacun : la vue doit retomber **exactement** où tu l'avais laissée, zoom compris. Puis le cas dur : **zoome très fort** sur un détail (×1 000 et plus), pose un repère, dézoome à l'autre bout, reviens — tu dois retrouver **le même détail au même endroit de l'écran**, pas « à peu près ». Enfin colle un lien `⧉` dans un nouvel onglet : le canvas doit s'ouvrir **directement sur ce repère**.
- **QUESTIONS** :
  - **Arbitrage 4 / la question de fond de la vague** — **un repère doit-il rester sur le LIEU, ou suivre le DESSIN si tu le déplaces ?** EP suit le contenu ; nous avons retenu l'ancrage **absolu** (exact à 0,0002 px à tout zoom, et il marche sur le vide — le cas d'usage majoritaire d'un canvas infini). **Si tu déplaces une sélection et que tu t'attends à ce que ton repère la suive, dis-le et on rouvre la décision.**
  - **Arbitrage 19** — **🐣 Origine = ton PREMIER TRAIT, pas le point (0, 0)** (le zéro n'est pas un lieu : c'est l'origine du référentiel courant, qui se déplace à chaque rebasage). **À juger.**
  - **Arbitrage 20** — un repère garde aussi **l'inclinaison** du canevas. Conséquence ressentie : la position **glisse**, l'angle **se pose d'un coup**. À juger si tu utilises la rotation.
  - **Arbitrage 21** — deux formes de lien : `#r=<id>` (robuste, survit au rebasage — c'est ce que produit `⧉` sur une rangée) et `#v=x,y,z` (vue brute, produite par le bouton du bas, et qui **vieillit** si le référentiel bouge au-delà de 10¹²).
  - **Arbitrage 22** — **suivre un lien n'écrase PAS la pose enregistrée** de ton document tant que tu n'as pas bougé la caméra toi-même. **Vérifie-le** : suis un lien, puis rouvre ce document normalement — tu dois retrouver **TA** position.
  - **Arbitrage 23** — dossiers à **un seul niveau** (EP les imbrique) ; un dossier supprimé **garde ses repères** (ils remontent à la racine) ; un dossier vide disparaît tout seul.
  - **Arbitrage 24** — **🌍 Vue globale cadre à CHAQUE clic**, alors que la touche `F` **bascule** (second appui = retour à la vue d'avant). Volontaire.
  - **Arbitrage 25** — **pas de vignette par repère** (la liste est textuelle) : ça demanderait une capture pilotée par repère. Reporté, pas oublié.
- **PIÈGE** :
  - **Pas d'undo sur les repères** : ⌘Z ne ramène pas un repère supprimé (l'historique porte le **dessin**). La confirmation en deux temps est le seul garde-fou.
  - **Un dossier vide disparaît** dès qu'on ferme et rouvre le panneau (sauf celui qu'on vient de créer, protégé le temps d'y glisser quelque chose) — ça peut ressembler à une perte.
  - **Relevé de garde** : **basculer de document JUSTE après avoir suivi un lien** enregistre la pose du **lien** dans le document qu'on quitte, au lieu de la pose d'avant. Défendable, mais si ça surprend, c'est ici.
  - **Le tri est manuel** (glisser) ou par pose implicite (les neufs arrivent en tête) — pas de tri par titre ni par type.
  - **Poser un repère pendant un geste REFUSE** — et ton trait ne doit pas être coupé.

### Image de référence — 7.9

- **OÙ** : clé à molette → **Partager** → tout en bas, titre **Référence** → bouton **`▣ Importer une image…`** (PNG, JPEG, WebP). Une fois l'image chargée, un bloc apparaît : le **nom du fichier**, un curseur **Opacité** (0-100, défaut **50 %**), une case **« Au-dessus de l'encre »**, un bouton **`⤢ Ajuster la référence`**, un bouton **`✕ Retirer`**.
- **ACTIVER** : `▣ Importer une image…` → choisis une photo. Elle se pose **au centre de ta vue, dans le canvas, sous ton encre**, à 50 % d'opacité.
- **DÉSACTIVER** : **`✕ Retirer`** (message « Référence retirée »). Sortir du **mode Ajuster** : **Échap**, ou **un second clic** sur `⤢ Ajuster la référence`. Retour à zéro garanti aussi par : **recharger la page**, **changer de document**, ou **importer un `.encre`** — dans les trois cas la référence **disparaît** (`oublierReference()` dans `viderDocument`).
- **PERSISTE ?** **NON — session seulement** (arbitrage 42, écrit dans le panneau). La persister mettrait plusieurs mégaoctets de pixels dans la base du document, que la duplication de Galerie recopierait et que le `.encre` devrait porter.
- **QUOI JUGER** : zoome, panne — elle doit **suivre le dessin comme si elle en faisait partie**. Dessine par-dessus : le trait doit atterrir **normalement**, l'image **n'intercepte rien**. En mode Ajuster, un clic **à côté** de l'image doit continuer d'atteindre le canvas (le mode ne confisque pas l'écran). Enfin le point de périmètre : **exporte la vue en PNG, puis en SVG, puis en PDF — l'image ne doit être dans AUCUN** ; ouvre la Galerie — **la vignette ne doit pas la montrer non plus**.
- **QUESTIONS** :
  - **Arbitrage 41** — **la référence vit DANS LE MONDE, pas dans une fenêtre flottante** (divergence assumée avec Procreate : sur un canvas infini, « à côté » n'existe pas, et l'échelle d'une image flottante n'aurait aucun rapport avec celle du trait). **La fenêtre flottante de Procreate te manque-t-elle pour REGARDER une image, par opposition à décalquer ?**
  - **Arbitrage 42** — elle **ne survit pas à la fermeture**. Si l'absence te surprend à l'usage, c'est le signe qu'il te faut le vrai calque-image.
  - **Arbitrage 43** — **sous l'encre par défaut**, avec une case « Au-dessus de l'encre » (on décalque en dessous ; le dessus sert à caler un trait sur un détail). OK ?
  - **Arbitrage 44** — plafond **2 048 px de côté**, image **RÉDUITE à l'import** et non refusée (une photo de téléphone dépasse toujours ce plafond). Un message dit les dimensions obtenues. **Teste avec une grosse photo.**
- **PIÈGE** :
  - **Elle n'entre dans aucun export** — c'est mesuré, pas promis (0 pixel rouge sur 1 280 × 800, aucun `<image>` en SVG, aucun `/XObject` en PDF). Conséquence : **tu ne peux pas « aplatir » ta référence dans une image de sortie**.
  - **Pas de rotation** de la référence : déplacement et échelle seulement. Elle suit en revanche la rotation du **canevas**, comme le dessin.
  - **Une seule référence à la fois** : une seconde importation **remplace** la première, sans confirmation.
  - **À 0 % d'opacité elle disparaît sans être retirée** — état invisible : c'est le curseur, pas un bug. Le bloc de contrôles reste visible et le prouve.
  - Le **cadre d'ajustement** partage les poignées bleues du mode Région et de la boîte de transform : ne les confonds pas.

### Galerie — multi-document — 7.4 — ⚠️ CONTIENT LA SEULE SUPPRESSION IRRÉVERSIBLE

- **OÙ** : barre du haut, **tout à gauche**, bouton texte **« Galerie »**. Il ouvre un **panneau plein écran** : barre du haut `Galerie — N documents` + **`＋ Nouveau canvas`** + **`×`** ; une grille de cartes (aperçu, nom, `modifié <date>`, et pour le document courant `ouvert · N traits`) ; sur chaque carte trois boutons **Ouvrir** / **Dupliquer** / **Supprimer** ; sous la grille une note qui dit l'hypothèse de la date. **Double-clic sur le nom** = renommer. Pas de raccourci clavier.
- **ACTIVER** : clique « Galerie ».
- **DÉSACTIVER** : **quatre sorties** — la croix `×`, **Échap**, **un clic dehors**, ou **un second clic sur « Galerie »**. Rien n'est modifié en ouvrant le panneau. Pour **revenir à ton document de travail** : clique **Ouvrir** sur sa carte (celle marquée « ouvert » a son bouton grisé, libellé « Ouvert »). **Il n'y a pas d'écran de choix au démarrage** : l'application rouvre toujours le dernier document, la Galerie ne s'interpose jamais.
- **PERSISTE ?** **Oui, doublement.** Chaque document a **sa propre base IndexedDB** ; l'index de galerie (nom, date, vignette) vit dans une base séparée `encre-galerie`. Le nom donné survit au rechargement. **Ton document existant est adopté tel quel comme document n°1 — aucun enregistrement réécrit, aucun id renuméroté** (mesuré bit-identique).
- **QUOI JUGER** — **c'est la section la plus importante de la vague, prévois ~20 min** :
  1. **Le neutre d'abord** : ouvre ton canvas habituel **sans toucher à la Galerie**. Tout doit être là, inchangé, même caméra, mêmes calques, même fond. Recharge. Toujours rien.
  2. **⚠️ LE TEST QUI COMPTE — les 800 ms.** Crée un canvas neuf, dessine deux ou trois traits, rouvre la Galerie et, **moins d'une seconde après ton dernier trait**, clique « Ouvrir » sur ton document d'origine. Reviens sur le canvas neuf : **tes derniers traits doivent être là**. Refais-le plusieurs fois en variant le délai. **Si un trait manque une seule fois, arrête tout et dis-le** — c'est la leçon n°36, la plus chère du projet.
  3. **L'aller-retour A → B → A** : tout doit revenir, en regardant particulièrement les **recouvrements de traits** (ce qu'un compteur ne verrait pas).
  4. **La vignette dit la vérité** : ouvre la Galerie sur un document dont le dessin est **loin de ta vue actuelle** — l'aperçu doit montrer **le dessin**, pas du papier blanc. Sur un document vide : « pas d'aperçu », **et surtout pas une carte blanche** qui laisserait croire que le document a été effacé.
- **QUESTIONS** :
  - **Arbitrage 14** — **la copie de sécurité d'une bascule reste EN MÉMOIRE**, elle ne se télécharge pas (divergence assumée avec la doctrine 7.3 : changer de document est une navigation interne, le document quitté reste dans sa base à un clic). Elle n'est atteignable que par la console (`__encre.encreCopie()`). **Préfères-tu un fichier à chaque bascule ?**
  - **Arbitrage 15** — **supprimer le document OUVERT est REFUSÉ**, avec un message qui dit quoi faire (« ouvre-en un autre d'abord »). OK ?
  - **Arbitrage 16** — **Dupliquer copie la BASE**, enregistrement par enregistrement, et non via un aller-retour `.encre` (qui exclurait la corbeille et réécrirait les ids : ce serait une ré-exportation, pas une copie).
  - **Arbitrage 17** — la date **« Modifié »** vient de la dernière écriture disque **vue par la Galerie** ; elle se rafraîchit à l'ouverture du panneau et à chaque changement de document. **Un document quitté en fermant l'onglet garde donc la date de son dernier passage par la Galerie.** L'hypothèse est écrite sous la grille.
  - **Arbitrage 18** — **un canvas neuf s'ouvre à l'origine, à ×1**, avec le fond d'usine et un calque « Calque 1 » — pas là où tu avais laissé le précédent (la caméra fait partie du document). **À juger.**
- **PIÈGE** :
  - **La suppression est DÉFINITIVE et sans undo.** Premier clic → le bouton dit **« Confirmer »** ; il **se désarme tout seul après 4 s** ; second clic → la base est détruite (`deleteDatabase`). Elle ne revient pas au rechargement.
  - **Un document NON ouvert n'a pas de copie `.encre` avant sa suppression** (écrire un `.encre` demande de charger le document dans le moteur). Si tu veux une copie : **ouvre-le, exporte, reviens, supprime**.
  - **Deux onglets sur le même document ne sont pas gérés** : supprimer un document qu'un autre onglet tient ouvert **échoue** avec un message qui le dit. Rien n'est corrompu, mais rien n'est fait non plus.
  - **La Galerie est ÉTEINTE en mode banc (`?seed=`)** et quand la persistance est indisponible — le bouton reste gris et **son infobulle dit laquelle des deux raisons** s'applique. Ce n'est pas un bouton mort.
  - **Changer de document efface la région d'export, l'image de référence, les guides et le texte en cours** — c'est voulu (leurs coordonnées monde ne désignent rien dans l'autre document), mais ça surprend si tu venais de choisir une région.
  - **Échap est consommé pendant un changement de document** : il ne va pas désélectionner derrière le panneau.
  - **Ouvrir la Galerie pendant un geste REFUSE** — et ton trait ne doit pas être coupé.
  - **Une vignette peut manquer** sans que le document soit vide : elle refuse si la cuisson n'a pas fini dans son budget de 700 ms. Dans ce cas la **dernière bonne est gardée**, et une carte **sans image ne dit RIEN** du contenu.
  - **Réserve non chiffrée** : une fuite d'écriture dans la fenêtre entre fermeture et ouverture de base a été **corrigée**, mais son taux de morsure réel n'est pas mesurable (la fenêtre naturelle dure moins d'une milliseconde). Rien à tester ici, c'est dit pour être honnête.

---

### Non livré dans cette vague

- **Export par TUILES RECOUSUES au-delà du plafond de pixels** (mur n°2) — reporté avec sa raison : le coût n'est pas dans les N captures mais dans les **coutures** (deux tuiles antialiasées laissent un cheveu clair à leur jonction, leçon n°72). Chantier à part entière ; le refus chiffré reste la réponse.
- **La gomme en SVG et en PDF** (mur n°3) — notre gomme est une bande de profondeur ; ni SVG ni PDF n'ont de test de profondeur. Exportable seulement avec de la **géométrie booléenne réelle** (Clipper2), la **même brique** que les booléens de sélection, la découpe partielle et le cutter : une famille de 4 murs pour une seule brique. L'encre sort **entière**, et le fichier le dit.
- **Les 10 modes de fusion maison en SVG/PDF** (mur n°4) — `add, subtract, divide, linear-burn, linear-light, vivid-light, pin-light, hard-mix, darker-color, lighter-color` n'ont d'équivalent dans aucun des deux formats : aplatis en Normal, **calques nommés**. Les 16 W3C passent.
- **PDF multi-pages** — dépend de 7.5 **et** de 7.7 ; périmètre B.
- **Le vrai CALQUE-IMAGE** (mur n°5) — toucherait **six sous-systèmes** (composition, persistance, tuiles, vignettes, export, transformation de sélection) : **3 à 4 tranches**, pas une. Ce qui est livré (7.9) est une image à décalquer qui ne prétend pas faire partie du document.
- **Le pont raster→vectoriel type VTracer** (vectoriser une photo importée) — nommé comme la sortie élégante du mur n°5, non fait.
- **Vignette par repère** (arbitrage 25) — demanderait une capture pilotée par repère (caméra déplacée, cuisson drainée, caméra restaurée).
- **Tri des repères par titre / par type** (EP les propose) — seul le tri manuel et la date de pose existent.
- **Undo sur les repères** — l'historique porte le dessin ; mêler du mobilier de navigation à la pile d'annulation mélangerait deux sens.
- **Crop / Resize destructif** (arbitrage 38) — le document reste infini ; on choisit un **cadre de sortie**, on ne redimensionne rien.
- **Page Assist, présentations, interop PSD, révisions** — reportés au cadrage.
- **Export vidéo à zoom automatique** — reporté en vague 7. ⚠️ Un bouton **« Rejeu vidéo » / « Rejouer et enregistrer (.webm) »** existe désormais dans le **même panneau Partager**, mais il vient d'une **autre vague** : il n'est pas couvert par cette section.
- **Écriture vérifiée multi-étapes de la base** (mur n°7) — remplacée par la copie `.encre` automatique avant chaque opération structurelle.
- **`Compress ZIndexes` / recompaction du créneau d'`order`** (mur n°8) — appartient à la vague 6 ; noté ici parce qu'un document qui voyage et se duplique multiplie les occasions d'épuiser le créneau.

---

## VAGUE 8 — texte & guides

Tous les chemins ci-dessous ont été relus dans `src/` et `index.html` à l'état de
la branche `vague10-theme` (donc après les vagues 9-10 et la passe design T9),
pas dans les docs de tranche.

**Deux faits qui valent pour toute la section, à lire avant de commencer :**

- **Aucune feature de cette vague n'a de raccourci clavier.** La table `KEYS`
  (`src/tools.ts:181`) ne contient que `p b t h e v s`. Guides, Texte, Studio de
  brosse : tout passe par un bouton. Seule exception, `Échap`, qui **ferme les
  panneaux** (`main.ts:15646`, `togglePopover(null, false)`) sans jamais éteindre
  un guide.
- **Les réglages de guide, de texte et la taille du grain sont enregistrés PAR
  DOCUMENT** (IndexedDB, metas `guides` / `texte` / `grain`), et la clef est
  **effacée** quand le réglage revient à l'usine (correctif `5060099`). Un guide
  éteint reste donc éteint au rechargement. C'est vérifié dans le code :
  `guidesEnregistrement()` rend `undefined` si `mode === 'aucun'`
  (`src/guides.ts:352`), et `markGuides(undefined)` **supprime** la clef
  (`src/persist.ts:352` + `514`).

---

### Guides de dessin — le bouton, et « Aucun » (le retour à zéro) — 8.1

- **OÙ** : barre du haut, **zone gauche**, 4ᵉ bouton — `Galerie`, `Repères`,
  **`Guides`** (icône : axe pointillé entre deux triangles), `Texte`. Un clic
  ouvre le popover **« Guides de dessin »**, dont la **première rangée** est
  `Aucun · Symétrie · Grille · Isométrique · Points · Perspective`. Pas de
  raccourci clavier.
- **ACTIVER** : clique `Guides`, puis un des cinq modes. Le bouton de la barre
  s'allume (`.actif`) **tant qu'un guide est actif** — pas quand le panneau est
  ouvert. Un panneau ouvert se voit à la **pastille pleine** sur le bouton
  (`.ouvert`), c'est un second signe, distinct.
- **DÉSACTIVER** : `Guides` → **`Aucun`**. C'est la seule sortie, et elle est
  toujours en première place de la rangée. Le bouton de la barre s'éteint, les
  lignes disparaissent, les blocs de réglages du panneau se replient.
  **`Échap` ne l'éteint pas** — il ne fait que fermer le panneau (arbitrage n°2,
  vérifié : `main.ts:15646`).
  🔧 **CORRIGÉ LE 2026-08-02, à re-tester en priorité** (ton signalement) :
  jusqu'à ce jour, « Aucun » éteignait le modèle et le bouton **mais laissait
  l'axe peint à l'écran** jusqu'au rechargement de la page — d'où « impossible
  de désactiver la symétrie ». La branche d'effacement était du **code mort**
  depuis la 8.1 : elle n'avait jamais tourné une seule fois. Leçon n°92.
  ⚠️ La phrase « les lignes disparaissent » ci-dessus a été écrite en lisant le
  code, avant la mesure — et elle était fausse. Elle est vraie depuis le
  correctif ; c'est ton œil qui le confirme.
- **PERSISTE ?** : **OUI, par document.** Mode, type de symétrie, rotationnel,
  angle, position de l'axe, couleur, opacité, épaisseur, pas, points de fuite :
  tout part dans la meta `guides`. Après `Aucun`, la clef est **effacée** et le
  guide ne revient pas. Changer de document dans la Galerie : le nouveau part
  sans guide, retour au premier : ton guide est là. (En mode `?seed=`, la
  persistance est désactivée : rien ne survit.)
- **QUOI JUGER** : est-ce que tu retrouves le chemin d'extinction sans le
  chercher ? Est-ce que le bouton allumé/éteint de la barre te dit, d'un coup
  d'œil et sans ouvrir le panneau, si un guide agit sur ton canvas ?
- **QUESTIONS** : **question J** — les guides vivent **dans le monde** : une
  grille posée à un endroit y reste, elle glisse et zoome avec le dessin au lieu
  d'être collée à la fenêtre. Procreate n'a pas le choix (canevas fixe), nous si.
  C'est bien ce que tu veux ?
- **PIÈGE** : le bouton de la barre est allumé par **l'état du guide**, le
  popover par **l'état du panneau** — deux signes différents sur le même bouton
  (teinte du glyphe contre pastille pleine). Si tu lis « allumé = panneau
  ouvert », tu croiras qu'un guide traîne alors qu'il n'y en a pas, ou l'inverse.

---

### L'éditeur commun d'un guide — nœuds, couleur, opacité, épaisseur, Réinitialiser — 8.1

- **OÙ** : `Guides` → un mode actif → le bloc du bas du panneau apparaît :
  `Couleur` (nuancier), `Opacité` (5→100), `Épaisseur` (0,5→6), et le bouton
  **`↺ Réinitialiser le guide`**. Sur le canevas, **panneau ouvert seulement** :
  un **nœud BLEU** (déplacer le guide) et un **nœud VERT** (tourner tout le
  faisceau, `⇧` = crans de 15°).
- **ACTIVER** : ouvre `Guides`, choisis un mode, glisse le nœud bleu pour poser
  le guide où tu veux, le vert pour l'incliner. Les trois curseurs agissent en
  direct.
- **DÉSACTIVER** : `↺ Réinitialiser le guide` rend couleur, opacité, épaisseur et
  **inclinaison** d'usine et **recentre l'axe sur la vue** — mais **il ne change
  pas le mode** (c'est écrit dans son infobulle). Pour éteindre, c'est `Aucun`.
  Fermer le panneau (`Échap`, re-clic sur `Guides`, ouverture d'un autre panneau)
  fait disparaître les **nœuds** — c'est voulu, pas une perte.
- **PERSISTE ?** : **OUI, par document** (même meta `guides`). Après
  `Réinitialiser`, ce sont les valeurs d'usine qui sont enregistrées — la clef
  n'est effacée qu'à `Aucun`.
- **QUOI JUGER** : le guide se voit-il assez sans écraser le dessin (opacité
  d'usine 55 %, épaisseur 1,5) ? Les nœuds sont-ils attrapables du premier coup ?
  Le fait de devoir **rouvrir le panneau** pour bouger l'axe est-il un prix
  acceptable, ou une gêne ?
- **QUESTIONS** : —
- **PIÈGE** : **les nœuds n'existent que le panneau OUVERT** (arbitrage n°3,
  vérifié `guides.ts:1503` : la saisie de nœud sort immédiatement si le panneau
  est fermé). C'est ce qui empêche un guide allumé de voler un posé de pinceau —
  mais si tu cherches à déplacer l'axe panneau fermé, tu dessineras. Et le nœud
  vert tourne **sans afficher l'angle** pendant le geste (la boîte de transform
  de la 3E, elle, l'affiche) : l'angle n'apparaît qu'une fois le geste fini, dans
  la note du bas du panneau.

---

### Grille — 8.3

- **OÙ** : `Guides` → **`Grille`**. Ouvre en dessous le bloc **`Pas (px monde)`**
  (curseur 1→1000, usine 100) et sa note explicative.
- **ACTIVER** : `Guides` → `Grille`. Deux familles de lignes apparaissent dans le
  monde, centrées sur la vue.
- **DÉSACTIVER** : `Guides` → **`Aucun`**.
- **PERSISTE ?** : **OUI, par document** — mode et pas partent dans la meta
  `guides`. Éteindre par `Aucun` efface la clef ; le pas réglé revient si tu
  rallumes la grille dans la même session, mais pas après un `Aucun` + rechargement.
- **QUOI JUGER** : **zoome et dézoome longtemps.** La maille ne doit jamais
  devenir un mur de lignes ni disparaître : une maille plus fine apparaît en
  fondu et prend le relais. Regarde **l'instant du basculement**. Et vérifie que
  le curseur `Pas` change la **graduation**, pas la densité à l'écran (un pas de
  7 et un pas de 700 doivent être aussi lisibles l'un que l'autre).
- **QUESTIONS** :
  - **question C** — au franchissement de décade (mesuré à zoom 2,3999 → 2,4000),
    les lignes fines passent de **0,600 à 1,000 d'alpha en une frame**, soit neuf
    lignes sur dix qui changent d'intensité d'un coup. **Est-ce que ce pop se voit
    quand tu zoomes lentement ?** Si oui, trois sorties écrites : (a) déplacer la
    bascule au bas du fondu, (b) faire fondre le principal aussi (fondu croisé —
    la grille n'aurait plus jamais de lignes à pleine opacité pendant la
    transition), (c) passer la grille en densité ×2 comme la perspective, dont le
    franchissement est continu.
  - **question K** — veux-tu que la grille **change de pas au zoom** (règle
    graduée, ce qui est livré) ou un **pas fixe** que tu règles une fois pour
    toutes ?
- **PIÈGE** : **la grille ne cale AUCUN trait.** C'est un guide pour l'œil ;
  caler les traits dessus est le **Drawing Assist**, qui est un interrupteur
  séparé et **par calque**. Si tu attends que ton trait colle à la grille sans
  avoir coché l'assistance, tu conclueras à un bug.

---

### Isométrique — 8.3

- **OÙ** : `Guides` → **`Isométrique`**. Même bloc `Pas (px monde)` que la
  grille, mêmes nœuds bleu/vert, mêmes couleur/opacité/épaisseur.
- **ACTIVER** : `Guides` → `Isométrique`. Trois familles de lignes : **30°, 150°
  et la verticale**.
- **DÉSACTIVER** : `Guides` → **`Aucun`**.
- **PERSISTE ?** : **OUI, par document** (même meta `guides` que la grille).
- **QUOI JUGER** : tourne le faisceau au nœud vert — les trois familles doivent
  tourner **ensemble**. Et la convention retenue (30/150/verticale) est-elle
  celle que tu attends d'un iso, ou attendais-tu 0/±30 ?
- **QUESTIONS** : — (les questions **C** et **K** de la grille valent pour lui :
  il subit la même règle de décades sur ses trois familles).
- **PIÈGE** : mêmes que la grille — guide **visuel seul**, le calage est le
  Drawing Assist.

---

### Points — 8.3

- **OÙ** : `Guides` → **`Points`**. Même bloc `Pas (px monde)`.
- **ACTIVER** : `Guides` → `Points`. Le quadrillage de carnet à points, posé aux
  intersections de la grille.
- **DÉSACTIVER** : `Guides` → **`Aucun`**.
- **PERSISTE ?** : **OUI, par document** (même meta `guides`).
- **QUOI JUGER** : la densité de points reste-t-elle confortable sur toute
  l'amplitude de zoom ? Les points sautent **directement d'une décade à l'autre**,
  sans subdivision intermédiaire (une décade de plus les multiplierait par cent) —
  la transition se sent-elle plus brutale que sur la grille, ou moins ?
- **QUESTIONS** : — (voir **C** et **K** sur la grille).
- **PIÈGE** : guide **visuel seul**, comme la grille et l'iso.

---

### Perspective — 8.4

- **OÙ** : `Guides` → **`Perspective`**. Le panneau ouvre un bloc dédié :
  une ligne de compte (`Aucun point de fuite — touche le canevas pour en poser
  un.` / `N points de fuite · n°K sélectionné`), le bouton
  **`✕ Retirer le point sélectionné`**, et la note qui explique la grammaire.
- **ACTIVER** : `Guides` → `Perspective`, puis **touche le canevas** pour poser
  un point de fuite (3 au maximum). Un 2ᵉ point tend l'**horizon** entre les
  deux ; un 3ᵉ est le point vertical, hors de l'horizon. Touche un **nœud** pour
  le déplacer. Un 4ᵉ tap est refusé, et le refus se dit.
- **DÉSACTIVER** :
  - le guide entier : `Guides` → **`Aucun`** ;
  - un point seul : sélectionne son nœud (tap dessus), puis
    **`✕ Retirer le point sélectionné`** — en un clic, pas de confirmation. Sans
    sélection, le bouton refuse en le disant (`Aucun point de fuite sélectionné —
    touche-en un d'abord`).
- **PERSISTE ?** : **OUI, par document** — les points de fuite partent dans la
  meta `guides` (et ils sont rebasés avec l'origine flottante, comme l'axe). En
  revanche **la SÉLECTION d'un point n'est pas persistée** (arbitrage n°21 :
  c'est une intention d'édition, pas une propriété du dessin) : au rechargement
  tes points sont là, mais aucun n'est sélectionné.
- **QUOI JUGER** : pose un point près du bord et regarde loin de lui — les
  fuyantes doivent rester lisibles sans jamais s'entasser. Zoome/dézoome : un
  faisceau radial ne change pas avec le zoom, la densité doit rester
  **identique**. Tourne le canevas : le faisceau suit.
- **QUESTIONS** : —
- **PIÈGE** : **taper POSE quelque chose** — c'est le seul endroit du projet où
  un tap sur le canevas crée un objet. Ça n'existe que **le panneau OUVERT** :
  panneau fermé, un posé au même endroit **dessine**. Autre chose : l'**horizon
  se déduit** des points de fuite et ne se déplace pas tout seul (arbitrage
  n°19) ; pour le bouger, tu bouges les points.

---

### Symétrie — Verticale et Horizontale — 8.1

- **OÙ** : `Guides` → **`Symétrie`**. Apparaissent alors la rangée des types
  (`Verticale · Horizontale · Quadrant · Radial`) et le bloc `Rotationnel`.
  L'axe naît **au centre de ta vue** (pas au point (0,0) : sur un canvas infini,
  zéro n'est pas un lieu).
- **ACTIVER** : `Guides` → `Symétrie` → `Verticale` (miroir gauche/droite) ou
  `Horizontale` (miroir haut/bas). Ferme le panneau et dessine : le miroir suit
  ta pointe **pendant** le geste, il n'apparaît pas au lâcher.
- **DÉSACTIVER** : `Guides` → **`Aucun`**. Les traits déjà posés en miroir
  restent — ce sont de vrais traits du document, ils ne disparaissent pas avec le
  guide.
- **PERSISTE ?** : **OUI, par document** (mode, type, angle, position de l'axe).
  C'est exactement le réglage qui a motivé le correctif `5060099` : avant lui,
  éteindre la symétrie laissait la clef `symetrie` sur le disque et **le guide
  revenait au rechargement**. Corrigé et re-mesuré : après `Aucun`, la clef
  disparaît et le guide reste éteint.
- **QUOI JUGER** : le miroir **sous la pointe** pendant le geste (point de
  ressenti n°1). Trace **à cheval sur l'axe** et regarde la jonction, au zoom de
  travail puis en zoomant fort. `⌘Z` une fois doit retirer **les deux** traits ;
  `⇧⌘Z` les rendre ensemble. Gomme un côté : le trou se creuse **des deux côtés**.
- **QUESTIONS** :
  - **question H** — la symétrie fabrique de **vrais traits séparés**, pas un
    objet lié : gommer un côté ne gomme pas l'autre après coup, le lasso peut
    n'attraper qu'une moitié, déplacer le trait de gauche ne bouge pas celui de
    droite. **Attendais-tu qu'ils restent solidaires ?**
  - **question I** — la symétrie duplique aussi la **gomme** (même chemin de
    finalisation que l'encre). **Veux-tu gommer en miroir par défaut ?**
  - **question G** — chez Procreate, un calque **non assisté échappe à la
    symétrie** ; chez nous elle s'applique partout. **Veux-tu qu'un calque
    puisse y échapper ?**
- **PIÈGE** :
  - ⚠️ **Ton signalement du 2026-08-02 — AUTOPSIÉ, et il attend ton arbitrage**
    (verdict complet en fin de `docs/tests-vague8.md`). « Symétrie + dézoom,
    l'encre se modifie et ne respecte pas les tailles » : mesuré au pixel sur six
    paliers de dézoom, **l'encre est exacte** — source et réplique font la même
    largeur au pixel près aux six paliers (48/48 → 2/2), et exactement la même
    qu'un trait tracé à la main sans symétrie. Le transitoire de zone froide
    existe (jusqu'à 7,5 % de l'écran change entre la fin du dézoom et le repos)
    mais il est **identique avec et sans symétrie**.
    **Ce qui change, c'est l'AXE** : il est dessiné à taille ÉCRAN constante
    (2 px), donc quand le dessin passe de 48 px à 2 px, la ligne bleue passe de
    5,8 % du poids visuel à **4 211 %**. Au dézoom profond, le trait et le guide
    font tous les deux 2 px : le repère devient l'objet dominant.
    **À trancher** : (1) ne rien changer (parité Procreate — un guide est de
    l'UI) ; (2) estomper le guide sous un seuil de zoom ; (3) plafonner son
    épaisseur pour qu'il ne pèse jamais plus que l'encre.
    **Et confirme-moi que c'est bien ça que tu as vu** — si c'est l'ENCRE
    elle-même qui changeait d'épaisseur, le banc est passé à côté et il me faut
    ton contexte (brosse translucide ? plusieurs calques ? trait à cheval ?).
  - Les répliques ont des `order` **consécutifs**, pas partagés : là où un trait
    à cheval recouvre sa propre réplique, un **translucide s'assombrit** (comme
    dans Procreate).
  - Rien n'empêche de poser l'axe **hors de l'écran** puis de dessiner — les
    répliques atterrissent alors loin de la vue. C'est cohérent (l'axe vit dans
    le monde) mais ça surprend.
  - « Verticale » = **axe** vertical, donc miroir **gauche/droite**. L'oreille
    comprend souvent l'inverse ; le panneau l'écrit en toutes lettres.

---

### Symétrie — Quadrant, Radial, Rotationnel — 8.2

- **OÙ** : `Guides` → `Symétrie` → rangée des types : **`Quadrant`** (4 copies)
  et **`Radial`** (8 copies, quatre axes) ; en dessous, la case
  **`Rotationnel`** avec sa note.
- **ACTIVER** : choisis `Quadrant` ou `Radial` ; coche `Rotationnel` pour que les
  copies soient **tournées** au lieu d'être **retournées**. Le nœud vert tourne
  **tout le faisceau** d'un coup (`⇧` = crans de 15°).
- **DÉSACTIVER** :
  - le mode rotationnel : **décoche** `Rotationnel` (retour au miroir) ;
  - revenir à 2 copies : re-clique `Verticale` ou `Horizontale` ;
  - tout éteindre : `Guides` → **`Aucun`**.
- **PERSISTE ?** : **OUI, par document** — le type et le drapeau `rotational`
  partent dans la meta `guides` (schéma `v:2`).
- **QUOI JUGER** : trace un **« L »** (pas une forme symétrique, elle ne
  prouverait rien). En quadrant, les deux d'en face doivent être **retournés** ;
  en rotationnel, aucune ne doit l'être — elles tournent toutes dans le même
  sens. Regarde la **jonction au centre** en radial : les huit doivent se
  rejoindre sans trou ni bourrelet. Et surtout : **le lâcher en radial**, où le
  moteur finalise huit traits d'un coup (mesuré à +0,2 ms sur 100 000 traits,
  mais c'est ton doigt qui juge).
- **QUESTIONS** : **question L** — le `Rotationnel` a été lu comme « les
  réflexions sont remplacées par des rotations, à nombre de copies constant ».
  **Cette lecture du handbook est à juger sur un « L ».**
- **PIÈGE** : **en rotationnel, `Verticale` et `Horizontale` font exactement la
  même chose** (le demi-tour) — seule la ligne affichée change. Ce n'est pas un
  bug, c'est la conséquence de la lecture ci-dessus, et la note du panneau le dit
  plutôt que de griser les boutons. Autre point : le **radial est fixé à 8
  segments**, rien dans l'UI ne propose 6 ou 12.

---

### Drawing Assist (pastille « A ») — 8.5

- **OÙ** : **deux fenêtres sur le même état**, jamais deux états —
  1. `Guides` → un guide **contraignant actif** (Grille, Isométrique, Points, ou
     Perspective **avec au moins un point de fuite**) → case
     **`Assistance (calque actif)`** ;
  2. panneau **`Calques`** (bouton `Calques (L)`, barre du haut à droite) →
     pastille **`A`** sur la rangée du calque, qui **n'existe que quand
     l'assistance est active** dessus.
- **ACTIVER** : allume d'abord une **Grille / Isométrique / Points /
  Perspective**, puis coche `Assistance (calque actif)`. Les tracés de **ce
  calque** se calent sur le guide : les 8 premiers pixels **écran** choisissent
  la direction, la suite y reste jusqu'au lâcher.
- **DÉSACTIVER** : **clique la pastille `A`** de la rangée du calque (panneau
  `Calques`) — elle est sa propre sortie. Ou décoche
  `Assistance (calque actif)` **tant qu'un guide contraignant est actif**.
- **PERSISTE ?** : **OUI, par document** — `assisted` est un champ du calque et
  part avec la meta `layers`. Un calque assisté le reste au rechargement, **et
  le guide aussi** : les deux reviennent ensemble et l'assistance redevient
  effective sans que tu aies rien fait.
- **QUOI JUGER** : trace en biais sous grille — le trait doit **partir libre**
  puis se coller à l'horizontale ou à la verticale. **Sens-tu le moment où il se
  cale ?** Puis vire à 60° en plein trait : il doit **rester droit**. Deux
  calques, l'un assisté l'autre non : le même geste doit donner un trait calé sur
  l'un, libre sur l'autre.
- **QUESTIONS** :
  - **question D** — le **verrou** (axe choisi à 8 px, plus rien ne le change) se
    sent-il comme une **aide** ou comme une **prison** ? Et **8 px est-il le bon
    endroit** ?
  - **question E** — veux-tu une **aimantation qu'on peut forcer** plutôt que la
    projection dure qui est livrée ?
  - **question F** — **QuickShape éteint l'assistance en plein geste et ne le dit
    pas** : même geste, **0,00°** contraint sans QuickShape, **47,98°** si tu
    laisses la pointe s'immobiliser puis tires ailleurs. Procreate garde la règle
    pendant l'édition de la forme. **Veux-tu qu'une forme cristallisée reste
    calée sur le guide ?**
  - **question G** (rappel, arbitrage n°22) — l'assistance ne s'applique **pas**
    à la symétrie ; chez Procreate la réplication elle-même est conditionnée au
    calque assisté. Veux-tu la même chose ?
- **PIÈGE** :
  - **La pastille `A` survit à l'extinction du guide.** Passer le guide à
    `Aucun` ne retire pas le drapeau du calque : la pastille reste, la case
    `Assistance` **disparaît du panneau Guides** (elle n'est affichée que si un
    guide contraignant est actif, vérifié `guides.ts:1844`), et la seule sortie
    restante est **la pastille `A` dans le panneau Calques**. Rallume un guide
    plus tard : l'assistance **reprend en silence**.
  - **On ne peut pas armer l'assistance sans guide** depuis l'UI : la case
    n'existe pas dans cet état. Si tu l'atteins autrement, l'assistance
    **refuse en le disant** (`Aucun guide à suivre — allume une grille, une
    isométrie ou une perspective`).
  - **La gomme est contrainte elle aussi** (même ingestion). C'est voulu, mais
    ça surprend au premier coup de gomme.
  - **Le seuil de 8 px est en pixels ÉCRAN** : au zoom ×40, la zone libre du
    départ fait 0,2 px de **monde**.
  - **Rien ne montre la droite qui sera choisie avant que le geste ne commence.**
  - Résidu **antérieur** à cette tranche, mesuré et non corrigé
    (`nav.ts:583`) : un second pointeur combiné à `Espace`, à la molette ou à la
    touche `R` pendant un trait passe hors du gel de caméra — l'assistance
    suppose la caméra gelée pendant le geste.

---

### QuickShape — six formes — 8.6

- **OÙ** : **aucun bouton, aucun panneau, aucun réglage.** C'est un comportement
  du geste de dessin : maintiens la pointe **immobile plus de 550 ms** en fin de
  tracé (`main.ts:12669`) et le tracé est remplacé par la forme parfaite.
- **ACTIVER** : trace une forme d'un seul trait, puis **garde la pointe posée
  sans bouger**. Six formes sont reconnues : **ligne**, **ellipse**,
  **triangle**, **quadrilatère**, **poly-ligne**, **arc**. Après cristallisation
  et **tant que la pointe reste posée** : **glisse** pour agrandir/rétrécir,
  **`⇧` + glisse** pour tourner. Relâche : le trait est posé.
- **DÉSACTIVER** : **❌ AUCUNE SORTIE TROUVÉE.** Il n'existe ni interrupteur, ni
  préférence, ni clef de stockage (grep `quickshape` dans `src/prefs.ts`,
  `src/tools.ts` et `index.html` : zéro résultat). Le seul moyen de ne pas
  cristalliser est de **lever la pointe sans marquer d'arrêt** en fin de geste.
  Si une cristallisation te surprend en plein test, `⌘Z` retire le trait.
- **PERSISTE ?** : **rien à persister** — c'est un comportement, pas un réglage.
  Il est donc **toujours actif**, à chaque rechargement, sur tous les documents.
- **QUOI JUGER** : le **rectangle** est le cas intéressant — avant cette tranche
  il se cristallisait en **ovale**, vérifie qu'il donne bien un quadrilatère. Un
  **gribouillis** ne doit **rien** cristalliser, même en maintenant. Ligne et
  ellipse doivent être **exactement comme avant**. Et le délai de 550 ms : est-il
  trop court (cristallisations non voulues) ou trop long ?
- **QUESTIONS** : **question F** (voir aussi Drawing Assist) — une forme
  cristallisée **quitte la règle du guide en silence**. Veux-tu qu'elle y reste
  calée ?
- **PIÈGE** :
  - **Collision frontale avec le Drawing Assist** : la cristallisation
    **désarme** l'assistance en plein geste, sans un mot. Teste les deux
    d'affilée, c'est pour ça que le dossier de gate les met côte à côte.
  - **Le second doigt n'est pas livré** (contrainte cercle/carré/équilatéral et
    crans de 15° pendant la cristallisation) : il entre en collision avec la
    grammaire à deux doigts déjà en place (pincement = zoom, tap deux doigts =
    annuler). Ne cherche pas le geste, il n'existe pas.
  - **Le mode Edit Shape n'est pas livré** : la forme s'ajuste par
    **similitude** (échelle + rotation), jamais sommet par sommet.
  - Les seuils ont été réglés sur des gestes **synthétiques** (tremblement simulé
    ±2,2 px). Si un triangle refuse de se cristalliser ou si un cercle devient un
    quadrilatère avec ta main, c'est la tolérance de simplification (4,5 % de la
    diagonale) qu'il faut bouger.

---

### Texte — 8.7

- **OÙ** : barre du haut, **zone gauche**, juste après `Guides` — bouton
  **`Texte`** (icône : un « T » sérif). Ouvre le popover **« Texte »**, qui
  contient soit le bloc d'accueil (`+ Ajouter du texte`), soit — dès qu'une
  saisie vit — les **quatre sections du handbook** : `Police`, `Style`,
  `Design` (7 curseurs : `Taille`, `Crénage (paire)`, `Approche`, `Interligne`,
  `Ligne de base`, `Opacité`, `Épaisseur du trait`), `Attributs`
  (4 alignements `⯇ ≡ ⯈ ☰`, `Souligné`, `Majuscules`), puis
  `↺ Réinitialiser le style` et la paire **`Terminé` / `Annuler`**.
  Pas de raccourci clavier pour ouvrir.
- **ACTIVER** : clique **`Texte`** (ou `+ Ajouter du texte`) : une **boîte
  bleue** apparaît au centre de la vue avec un curseur qui clignote. **Tape.**
  Les lettres se dessinent **en contour**, dans ta couleur active. Glisse les
  **nœuds bleus latéraux** pour changer la largeur (le texte se recoule), glisse
  **dans** la boîte pour la déplacer, **clique sans glisser** dedans pour placer
  le curseur.
- **DÉSACTIVER** — trois sorties, et elles ne font pas la même chose :
  - **`Terminé`**, **`Échap`**, un **clic hors de la boîte**, ou **re-cliquer le
    bouton `Texte`** : **POSENT** le bloc (il devient N traits ordinaires). Un
    seul `⌘Z` les retire tous.
  - **`Annuler`** : ferme **sans rien poser**.
  - Un bloc **vide** sort sans pousser de pas d'undo.
- **PERSISTE ?** : **OUI pour les RÉGLAGES, par document** (meta `texte` :
  police choisie, corps, alignement, attributs…). `↺ Réinitialiser le style`
  ramène l'usine et **efface la clef**. **NON pour la saisie en cours** (une
  boîte ouverte ne survit pas à un rechargement) et **NON pour les polices
  importées** (arbitrage n°33 : elles vivent pour la **session**). Un document
  qui réclame une police absente **le dit** et retombe sur la première embarquée.
- **QUOI JUGER** : le texte en **contour** te suffit-il, ou les lettres creuses
  te gênent-elles ? Zoome ×100 dessus : les contours doivent rester **nets**.
  Puis traite le texte comme de l'encre — gomme un bout de lettre, lasso-le,
  déplace-le aux flèches, exporte en SVG/PDF : tout doit marcher, parce que ce
  sont des traits comme les autres.
- **QUESTIONS** :
  - **question A** (la plus lourde de la vague) — **le texte en CONTOUR te
    suffit-il pour la V1, ou les glyphes PLEINS passent-ils devant la vague 9 ?**
    Coût du plein : **14 à 22 h**, dominées par la dispersion sur 12 sites de
    re-tessellation, pas par l'algorithmique. Lecture proposée : si la V1 doit
    **annoter** un dessin, les pleins passent devant ; si elle doit **lettrer**,
    le contour suffit.
  - **question M** — un bloc posé est **FIGÉ** : on ne re-tape plus dedans,
    corriger = `⌘Z` et on recommence. **« ⌘Z et je retape » te suffit-il**, ou
    veux-tu un bloc ré-éditable (c'est la 8.8) ?
  - **question N** — aujourd'hui, **fermer le panneau ne ferme pas la saisie** :
    ouvre les Calques pendant que tu tapes, le panneau Texte se ferme mais la
    boîte reste vivante et le clavier écrit toujours dedans (deux indicateurs
    restent : la boîte, et le bouton `Texte` allumé). Idem si tu changes d'outil
    **au bouton**. **Faut-il que ça pose le bloc ?**
- **PIÈGE** :
  - **`Échap` POSE, il n'annule pas.** C'est l'inverse du réflexe. « Annuler »
    est un bouton distinct, toujours visible.
  - **`⌘Z` est REFUSÉ pendant la saisie**, et le refus se dit (`Termine ou
    annule le texte (Terminé / Échap) avant d'annuler`) — sinon il défairait un
    trait d'**avant**, sous un bloc pas encore posé. **Il n'y a pas d'undo de
    frappe.**
  - **Le `Crénage` est grisé** tant que le curseur n'est pas **entre deux
    lettres** — c'est le seul curseur qui demande un geste préalable, et le
    panneau le dit.
  - **La taille du texte est en px de DESSIN**, figés à l'ouverture de la boîte :
    zoomer pendant la saisie **rapproche** le texte, il ne le grossit pas.
  - **Pas de sélection de texte à la souris**, pas de surlignage, **`⌘V` n'est
    pas câblé**. Le curseur se place, les flèches le déplacent,
    Backspace/Suppr effacent.
  - **Bloc plafonné à 1 000 caractères**, refus dit.
  - **Aucun crénage automatique** : « AV », « To », « Ya » seront un peu larges —
    c'est à ça que sert le curseur `Crénage`.
  - Un **texte en cours de saisie bloque l'ouverture d'un Ajustement**, qui te le
    dira (`Termine ton bloc de texte (Terminé ou Échap) avant d'ouvrir un
    ajustement`).

---

### Import de police (.ttf / .ttc) — 8.7

- **OÙ** : `Texte` → une saisie ouverte → section **`Police`** → bouton
  **`⤓ Importer une police (.ttf, .ttc)`**. Le **glisser-déposer** marche aussi,
  mais **sur le PANNEAU Texte**, jamais sur le canvas (le canvas est à l'encre).
- **ACTIVER** : clique le bouton (ouvre le sélecteur de fichiers) ou lâche un
  `.ttf`/`.ttc` sur le panneau. Les polices du Mac sont dans
  `/System/Library/Fonts/` et `/System/Library/Fonts/Supplemental/` ; un `.ttc`
  Helvetica donne 6 faces. Cinq fontes sont **embarquées** d'origine.
- **DÉSACTIVER** : **❌ AUCUNE SORTIE TROUVÉE** — il n'y a pas de bouton pour
  retirer une police importée de la liste. En pratique : **recharge la page**,
  les polices importées ne survivent pas à la session.
- **PERSISTE ?** : **NON.** Les fichiers de police ne sont pas enregistrés
  (arbitrage n°33) ; seule la **référence** à la police choisie part dans la meta
  `texte`, et un document qui la réclame après rechargement **le dit** puis
  retombe sur la première embarquée.
- **QUOI JUGER** : est-ce que la part de ta bibliothèque qui passe est
  suffisante ? Est-ce que le refus est assez clair quand un fichier est rejeté ?
- **QUESTIONS** : —
- **PIÈGE** :
  - **Aucun décodeur CFF, aucun WOFF** : un `.otf` **PostScript** ou un
    `.woff`/`.woff2` est **refusé en le disant**. Beaucoup de polices
    « designer » de `~/Library/Fonts` sont des `.otf` PostScript : elles seront
    refusées. Ce n'est pas un bug, c'est deux seconds parseurs non écrits.
  - **Les polices SYSTÈME ne sont pas accessibles au navigateur** (protection
    anti-fingerprinting) : la liste est courte par construction, pas par oubli.
    Seuls les fichiers qu'on possède sont vectorisables.
  - Les fontes embarquées sont **réduites à ~230 caractères latins** (DejaVu,
    2,8 Mo → 176 Ko) : ni grec, ni cyrillique, ni CJK — pour eux, il faut
    importer une police complète. Un caractère absent **se dit** (nombre de
    manquants + la sortie) au lieu de ne rien dessiner en silence.
  - Une fonte **piégée** est **bornée, pas refusée** : un glyphe qui épuise son
    budget rend un contour incomplet et le dit, la police reste dans la liste
    avec son avertissement.

---

### Grain « Texturized » — 8.9

- **OÙ** : **barre latérale gauche** (la barre de réglages de brosse) → bouton
  **`Réglages de la brosse — ouvrir / fermer`** (`btn-modify`, icône à deux
  curseurs) → **Studio de brosse** (panneau plein écran) → section **`Grain`**
  dans la liste de gauche. Deux curseurs : **`Intensité`** (par **brosse**) et
  **`Taille du motif`** (8→512 px monde, par **document**, usine **64**).
  Autre entrée : maintiens **`q`** → secteur **`✎ Studio`**.
- **ACTIVER** : ouvre le Studio, section `Grain`, monte l'**`Intensité`** de la
  brosse courante (0 partout à l'usine), puis trace un gros aplat.
- **DÉSACTIVER** :
  - le grain d'une brosse : remets **`Intensité` à 0** (c'est l'usine, et le
    neutre est **structurel** : à 0 le shader ne prélève rien du tout) ;
  - la taille du motif : remets **`Taille du motif` à 64** (la clef `grain` du
    document est alors **effacée**) ;
  - fermer le Studio : bouton de fermeture du panneau, `Échap`, ou re-clic sur
    `Réglages de la brosse`.
- **PERSISTE ?** : **partagé, et la moitié surprend.**
  - **`Taille du motif` : OUI, par document** (meta `grain`, effacée si = 64).
  - **`Intensité` : NON après un rechargement de page.** Elle est gardée **par
    brosse pendant la session** (mémoire de brosse 4.9), et elle ne part sur le
    disque que si tu l'enregistres dans un **emplacement de brosse**
    (`localStorage`, `encre-presets-v1`). Vérifié : `setGrain` arme bien le
    drapeau d'écriture, mais le paquet réellement écrit
    (`saveTaper`, `src/tools.ts:1717`) ne contient que l'effilage — pas le grain,
    et aucune autre clef de stockage ne le porte. **Le dossier de gate annonce
    l'inverse au geste n°8 ; c'est le dossier qui se trompe, pas ta mémoire.**
- **QUOI JUGER** :
  - **Pane** : le grain doit rester **collé au dessin**, il ne doit pas glisser
    dessous. C'est le point de ressenti de la tranche.
  - **Zoome** : le motif **grandit avec l'encre** — divergence assumée avec
    Procreate, et c'est la question B.
  - Regarde le trait **pendant** que tu le traces **et au lâcher** : il porte
    déjà sa matière, et **rien** ne doit bouger au lâcher (ni la densité, ni la
    place des grains).
- **QUESTIONS** :
  - **question B** — veux-tu un grain qui appartient au **DESSIN** (le nôtre : il
    grandit au zoom, mais il est stable quand tu panes) ou à l'**ÉCRAN**
    (Procreate : finesse constante, mais le motif nage quand tu navigues) ? Les
    deux sont défendables.
  - **question O** — le grain ne s'applique qu'à l'encre **opaque**. **Veux-tu du
    grain sur le surligneur un jour ?** Si oui, c'est un troisième modèle de
    composition à concevoir, pas une ligne.
  - **question P** — la **taille du motif n'entre pas dans le format `.encre`** :
    exporter un dessin grainé à 200 px puis le réimporter le ramène à **64**
    (l'intensité, elle, voyage avec les traits). **Faut-il l'ajouter au format ?**
    (5 sites + validation, lacune nommée dans le code à l'endroit exact.)
  - **question Q** — les **répliques de symétrie** échantillonnent le grain à la
    position monde de la **SOURCE** : les huit copies portent **le même motif**.
    Comportement identique à la première passe, donc pas une régression — mais
    peut-être un défaut à part entière.
- **PIÈGE** :
  - **Sur un surligneur (ou toute brosse à opacité < 100 %), le curseur
    `Intensité` est GRISÉ**, et le panneau dit pourquoi (`Le grain ne s'applique
    qu'à l'encre OPAQUE — remonte l'opacité de la brosse à 100 %`). Ce n'est pas
    un contrôle cassé.
  - **La gomme n'est jamais grainée** — sa géométrie sculpte la profondeur, un
    grain y ferait des trous dans le trou. Le curseur ne l'atteint pas.
  - **Pendant le glissement du curseur `Taille du motif`, le champ lointain garde
    l'ancienne taille** jusqu'au relâché (compromis assumé contre un
    clignotement) : ce que tu vois au loin ne suit qu'à la fin du geste.
  - **Une frame d'usine possible** : tant qu'aucun chunk n'existe, les réglages
    de frame du grain ne s'écrivent nulle part — un chunk créé en cours de frame
    rend sa **première** frame aux valeurs d'usine si le document en a d'autres.
    Une frame, encre grainée seulement. Signalé, non corrigé.
  - Limite **conceptuelle** assumée : un **rebasage de l'origine flottante**
    (|centre| × zoom ≥ 1e12) redistribue le champ de grain sous l'encre — vrai de
    toute matière procédurale ancrée au monde.

---

### Non livré dans cette vague

- **Texte — glyphes PLEINS (tranche 8.8)** — **REPORTÉE avec son chiffre :
  14 à 22 h**, dominées non par le triangulateur (4-6 h, corpus de validation
  déjà au dépôt : 1 150 polygones réels) mais par le **genre de géométrie
  nouveau** à faire accepter par **12 sites** de re-tessellation (5-8 h, risque
  élevé). *Rasterize* est exclu même alors : cuire en pixels contredit le zoom
  infini. **Rien à tester — c'est la question A qu'il faut trancher.**
- **QuickShape — contrainte au SECOND DOIGT** (cercle / carré / équilatéral +
  crans de 15°) — non livrée : elle entre en **collision frontale** avec la
  grammaire à deux doigts déjà en place (pincement = zoom, tap deux doigts =
  annuler). Ça se conçoit avec toi, pas en autonomie.
- **QuickShape — mode *Edit Shape* à nœuds** — non livré : mode d'édition complet
  (barre, test de saisie sur les nœuds, cycle de vie du geste, sémantique
  d'undo), **de l'ordre d'une tranche à lui seul**.
- **Grains *Moving*, Shape Source, Dual Brush, Stamp Color Jitter** — hors
  portée par **architecture** : ils présupposent tous un **tampon répété le long
  d'un chemin**, là où notre trait est un **ruban continu**. C'est un **second
  tessellateur** — une vague, pas une tranche.
- **Texte — orientation verticale (CJK), glyphes alternatifs OpenType, Apple
  Pencil Scribble** — hors périmètre : moteur de mise en page CJK, UI de table
  OpenType, API iPadOS sans équivalent web.
- **Radial à 6 ou 12 segments** — le code n'a qu'une table à changer, mais rien
  dans l'UI ne le propose et rien n'a été mesuré à ces valeurs.

---

### Réserve qui vaut pour TOUTE la vague

**Aucun test au stylet réel ni au tactile** : tout a été joué en événements
synthétiques. Poser un point de fuite du doigt pendant qu'un autre doigt navigue,
dessiner à la **Wacom** sous assistance, cristalliser une forme au stylet : trois
cas que **seul ton matériel exercera**.

---

## VAGUE 9 — adjustments

> Deux familles d'outils dans le même menu, et elles ne se désactivent pas
> pareil. **Corrections** (les 5 du haut) : la couleur des traits est réécrite —
> une fois « Appliquer » pressé, c'est **destructif**, la seule sortie est ⌘Z.
> **Effets** (les 9 du bas) : une passe de rendu vivante posée sur le calque —
> **non destructif**, retirable à tout moment par la pastille « ≈ » de la rangée
> ou en rouvrant l'effet.
>
> Toutes les entrées passent par la même coquille (entrée 1). Lis-la d'abord :
> c'est elle qui porte les sorties communes.

---

### Menu Ajustements — la coquille du mode — 9.1

- **OÙ** : barre d'outils du **haut**, bouton **baguette** (entre « Actions » et
  le lasso) — `#btn-ajust`, infobulle « Ajustements — teinte, saturation,
  luminosité du calque actif ». ⚠️ Cette infobulle date de la tranche 9.1 : le
  menu porte aujourd'hui **14 entrées**, pas les trois curseurs qu'elle nomme.
  Le clic ouvre le popover **« Ajustements »**, en deux moitiés séparées par un
  trait : **Corrections** (5 entrées) puis **Effets** (9 entrées), chacune
  précédée d'un paragraphe qui dit ce qu'elle est.
  **Aucun raccourci clavier** (vérifié : la table `KEYS` de `src/tools.ts` ne
  contient aucune lettre pour les ajustements, et aucun autre appelant de
  `ouvrirAjust` n'existe hors de la barre et des portes de banc).
- **ACTIVER** : clique la baguette → clique une entrée. Le popover se ferme et
  une **barre de mode** s'ouvre sous la barre d'outils : nom de l'effet, portée
  (« Calque "X" — N traits », plus « — tout le calque (effet de rendu) » sur les
  effets raster), les onglets et canaux de l'effet, un rail de valeur, la lecture
  en direct, et quatre boutons : **Aperçu** (à MAINTENIR : il remontre l'avant),
  **Réinitialiser**, **Appliquer**, **Annuler**.
- **DÉSACTIVER** : `Échap` **ou** le bouton **Annuler** → sortie sans rien
  écrire, toast « Ajustement annulé — les couleurs sont revenues ». **Appliquer**
  engage. Le bouton baguette reste **allumé** tant que le mode vit ; le
  re-cliquer ne rouvre pas le menu, il affiche « Ajustement en cours —
  Appliquer, Annuler ou Échap ». Pour refermer le **menu** sans entrer dans
  aucun effet : re-clique la baguette (bascule de popover).
- **PERSISTE ?** : le mode et le menu, non. Ce que « Appliquer » écrit, oui —
  voir chaque entrée.
- **QUOI JUGER** : est-ce qu'on sait toujours où on est et comment sortir ? La
  barre nomme-t-elle le bon calque et le bon nombre de traits ? Le fait de
  devoir confirmer (« Appliquer ») au lieu d'engager au second tap comme
  Procreate : gênant, ou rassurant ?
- **QUESTIONS** : — (les arbitrages de coquille — « rien ne s'engage en
  silence », « portée = calque actif seul » — sont les n°3 et 4 de la liste de
  vague, pas des lettres A→P).
- **PIÈGE** : pendant qu'un ajustement est ouvert, **⌘Z est gelé** et le refuse
  en le disant ; un posé sur le canvas **règle et ne dessine pas** ; le scrub à
  trois doigts (vider le calque) refuse. À l'ouverture, trois refus **nommés** :
  calque verrouillé, calque masqué, calque sans encre — plus deux refus
  d'ouverture (geste en cours, bloc de texte en saisie). Ouvrir la **Galerie** ou
  importer un **`.encre`** pendant un ajustement **ferme le mode** et rend les
  couleurs de base. Changer de calque actif pendant qu'on règle **ne déplace pas**
  l'ajustement (la portée est figée à l'ouverture).

---

### Teinte, saturation, luminosité — 9.1

- **OÙ** : baguette → moitié **Corrections** → « Teinte, saturation, luminosité ».
  Trois boutons de canal dans la barre : **Teinte** (−180…+180°), **Saturation**
  (−100…+100 %), **Luminosité** (−100…+100 %).
- **ACTIVER** : choisis un canal, puis **glisse horizontalement sur le canvas**
  (la largeur de la fenêtre balaie toute la plage du canal). La lecture affiche
  la valeur arrondie à l'unité. **Appliquer**.
- **DÉSACTIVER** : *avant* Appliquer → **Réinitialiser** (les trois canaux à 0,
  le dessin revient) ou **Échap / Annuler**. *Après* Appliquer → **⌘Z**, et c'est
  la seule sortie exacte : les couleurs sont écrites dans les traits. Rouvrir
  l'effet et poser le réglage inverse repartirait des couleurs déjà écrites, ce
  n'est pas un retour en arrière.
- **PERSISTE ?** : **oui**. Les couleurs engagées sont celles des traits, écrites
  sur le disque (IndexedDB, autosave débouncé) et dans l'export `.encre`.
  L'**aperçu**, lui, n'écrit rien (compteur d'écritures immobile pendant qu'on
  promène un curseur, mesuré).
- **QUOI JUGER** : la teinte tourne-t-elle **sous la pointe** sans à-coup ?
  Saturation à fond à gauche → le dessin doit devenir **gris**, pas blanc.
  Luminosité à fond à droite → il doit s'éclaircir vers le blanc, **y compris les
  encres les plus vives**.
- **QUESTIONS** : —
- **PIÈGE** : sur un **gris pur**, la teinte ne fait rien (il n'y a pas de teinte
  à tourner) et la saturation non plus (par décision : monter la saturation d'un
  gris parfait inventerait du rouge). Les **traits verrouillés** du calque sont
  épargnés, et la barre les compte avant que tu appliques. Si tu **dézoomes
  pendant l'aperçu**, le champ lointain (les tuiles) garde les **anciennes**
  couleurs — voulu, réparé à la sortie. Les **vignettes** du panneau ne suivent
  pas l'aperçu. Un **export lancé pendant un aperçu** sortirait les couleurs de
  l'aperçu.

---

### Inverser — 9.2

- **OÙ** : baguette → **Corrections** → « Inverser ».
- **ACTIVER** : ouvre-le — c'est tout. L'aperçu est **déjà inversé** à
  l'ouverture ; il n'y a **ni rail, ni Réinitialiser** dans la barre (l'effet n'a
  pas de réglage). **Appliquer** engage.
- **DÉSACTIVER** : *avant* → **Échap / Annuler**. *Après* → **⌘Z**. Deuxième
  voie : **ré-appliquer Inverser** rend les couleurs de départ (involution
  exacte, mesurée à travers tout le pipeline).
- **PERSISTE ?** : **oui**, même chemin que l'entrée précédente (couleurs de
  traits).
- **QUOI JUGER** : l'ouverture qui montre déjà le résultat, sans rien à régler —
  est-ce lisible, ou est-ce qu'on a l'impression que quelque chose s'est engagé
  tout seul ?
- **QUESTIONS** : —
- **PIÈGE** : **Inverser ignore l'opacité** — un surligneur inversé reste aussi
  transparent qu'avant. Un posé sur le canvas ne fait **rien** (il est avalé pour
  ne pas dessiner par-dessus l'aperçu) : ce n'est pas un bug, c'est qu'il n'y a
  aucun canal à glisser.

---

### Balance des couleurs — 9.2

- **OÙ** : baguette → **Corrections** → « Balance des couleurs ». La barre ouvre
  **deux rangées** : trois onglets de plage tonale (**Ombres** / **Tons moyens** /
  **Hautes lumières**) et, dessous, trois canaux d'axe (**Rouge ↔ Cyan**,
  **Vert ↔ Magenta**, **Bleu ↔ Jaune**, −100…+100 %). Neuf valeurs vivent en même
  temps, trois sous la main à la fois.
- **ACTIVER** : choisis la plage, puis l'axe, puis **glisse horizontalement sur
  le canvas**. Change de plage, règle autre chose : les deux réglages coexistent.
  **Appliquer**.
- **DÉSACTIVER** : *avant* → **Réinitialiser** (remet **les neuf** valeurs à
  zéro, pas seulement les trois visibles) ou **Échap / Annuler**. *Après* →
  **⌘Z**.
- **PERSISTE ?** : **oui** (couleurs de traits).
- **QUOI JUGER** : sur un dessin qui a du sombre et du clair, +100 en « Ombres »
  ne doit toucher que les encres sombres ; le même +100 sur les **trois** plages
  doit pousser **toutes** les encres. La partition doit se sentir sans trou.
- **QUESTIONS** : —
- **PIÈGE** : la pondération tonale se décide sur la **luminance du TRAIT**, pas
  du pixel : un trait sombre est traité **comme un tout**, y compris là où il
  croise du clair. Sur un dégradé de traits proches, la transition se fait donc
  **par paliers de trait**. Changer d'onglet **pendant** un glissement arrête le
  geste net à sa valeur (voulu). Homonymie interne : « h » = teinte côté canal
  HSB et hautes lumières côté plage — sans conséquence aujourd'hui.

---

### Courbes — 9.3

- **OÙ** : baguette → **Corrections** → « Courbes ». La barre affiche un
  **graphe** (canvas, dans la barre elle-même, pas dans une fenêtre flottante),
  l'**histogramme du calque en fond**, et quatre onglets : **Gamma**, **Rouge**,
  **Vert**, **Bleu**. Jusqu'à **11 nœuds** par courbe.
- **ACTIVER** : tape la courbe pour **ajouter** un nœud (il se pose **sur** la
  courbe, il ne la déforme pas), glisse un nœud pour le **déplacer**. Les quatre
  courbes vivent en même temps ; le gamma s'applique **avant** les courbes de
  canal. **Appliquer**.
- **DÉSACTIVER** : *avant* → **Réinitialiser** (redresse les **quatre** courbes)
  ou **Échap / Annuler**. *Après* → **⌘Z**. Pour retirer **un seul nœud** :
  prends-le et **relâche-le hors du graphe** (les deux nœuds d'extrémité
  résistent, ils tiennent le domaine).
- **PERSISTE ?** : **oui** (couleurs de traits). Les courbes elles-mêmes ne sont
  pas mémorisées : rouvrir Courbes repart de quatre droites.
- **QUOI JUGER** : une courbe en S sur Gamma doit monter le contraste **sous la
  pointe**. Le geste « traîner dehors pour supprimer » (au lieu du menu
  « Delete » du handbook) : naturel, ou déroutant ?
- **QUESTIONS** : —
- **PIÈGE** : **l'histogramme ne bouge pas** pendant que tu règles — il montre
  l'**avant**, et il est recalculé seulement à chaque ouverture. Il **ne bouge pas
  non plus quand tu déplaces la caméra** : il décrit le **document**, pas la vue
  (sur un canvas infini, un histogramme dépendant du cadrage ne veut rien dire).
  Le douzième nœud est **refusé en le disant**. Un posé sur le canvas en mode
  Courbes ne fait rien (il n'y a pas de canal à glisser). L'histogramme pondère
  par la **longueur** du trait (`wSize`), pas par son aire exacte ; il n'a pas de
  courbe de luminance, seulement R/V/B superposés.

---

### Carte de dégradé — 9.4

- **OÙ** : baguette → **Corrections** → « Carte de dégradé ». La barre affiche
  **huit boutons de préréglage** (Mystic, Breeze, Instant, Venice, Blaze, Neon,
  Noir, Mocha) et une **bande de dégradé éditable** avec ses pastilles.
- **ACTIVER** : ouvre-le — l'aperçu est **immédiat** sur le premier préréglage
  (Mystic). Clique un préréglage pour en changer ; **tape la bande** pour ajouter
  un point (12 maximum) ; **glisse une pastille** pour la déplacer ; **tape une
  pastille sans la déplacer** pour ouvrir le **sélecteur de couleur** sur ce
  point précis (bandeau qui le nomme). **Appliquer**.
- **DÉSACTIVER** : *avant* → **Réinitialiser** = retour au **premier
  préréglage** (l'effet n'a pas de neutre : il n'existe aucun dégradé qui ne
  change rien), ou **Échap / Annuler**. *Après* → **⌘Z**. Pour retirer un
  **point** : relâche-le **hors de la bande** (descendre sous deux points est
  refusé).
- **PERSISTE ?** : **oui** (couleurs de traits). Le dégradé perso n'est pas
  mémorisé d'une ouverture à l'autre.
- **QUOI JUGER** : les huit rampes — **leurs couleurs sont les nôtres**, seuls
  les noms viennent du handbook : dis lesquelles sonnent faux. Et l'effet
  lui-même, qui **aplatit** la couleur (deux encres de clarté voisine mais de
  teintes opposées deviennent presque la même) : c'est la définition de l'outil,
  mais c'est brutal sur un dessin très coloré.
- **QUESTIONS** : —
- **PIÈGE** : le sélecteur de couleur s'ouvre **par-dessus** le mode. **Échap
  ferme les deux ensemble** (l'ajustement s'annule et le sélecteur se referme
  avec lui). Si tu **changes de préréglage pendant que le sélecteur est ouvert**,
  la couleur que tu choisis ensuite ne doit recolorer **aucune** pastille — le
  point désigné n'existe plus. Le nom du préréglage s'éteint (« Dégradé perso »)
  dès que tu touches un point.

---

### Flou gaussien — 9.5

Première entrée de la moitié **Effets**. À partir d'ici, rien n'est cuit :
l'effet est un attribut **vivant** du calque, comme son opacité.

- **OÙ** : baguette → moitié **Effets** → « Flou gaussien ». Un seul canal,
  **Flou** (0…60 **unités de dessin**).
- **ACTIVER** : **glisse horizontalement sur le canvas**. **Appliquer**.
- **DÉSACTIVER** — trois voies, toutes valables :
  1. *avant* Appliquer → **Échap / Annuler** ;
  2. *juste après* → **⌘Z** (le flou part avec son rayon, ⇧⌘Z le remet) ;
  3. *plus tard* → **rouvre « Flou gaussien »** (le curseur repart de **sa**
     valeur, pas de zéro) → **Réinitialiser** (rayon 0) → **Appliquer** : c'est
     ça qui **retire** l'effet. Ou, plus court : **clique la pastille « ≈ »** sur
     la rangée du calque (entrée suivante).
- **PERSISTE ?** : **oui**. L'effet part avec le calque : rechargement de page
  (meta calques d'IndexedDB) et export/import `.encre` le transportent, avec son
  rayon.
- **QUOI JUGER** : le calque doit se dissoudre **sous la pointe**. En zoomant, le
  flou doit **grandir avec le dessin** (rayon en unités de dessin), jamais rester
  collé à l'écran. Et les deux limites annoncées : à quel zoom vois-tu le
  **grain** du calcul ? Est-ce assez loin pour ne jamais l'atteindre en
  travaillant ?
- **QUESTIONS** : **question L** — dessiner sur un calque flouté fait naître le
  trait **flou** (l'effet porte tout le calque, y compris ce qui arrive après) :
  attendu, ou surprenant ?
- **PIÈGE** : **le flou disparaît en vue dense.** Quand la vue bascule sur les
  tuiles du champ lointain (il faut plus de ~3 500 traits à l'écran), les effets
  ne sont plus là — c'est le piège nommé à l'avance, pas un bug. Conséquences :
  l'**export d'une vue dense est REFUSÉ** en nommant le calque, plutôt que de
  sortir une image fausse. Deux calques aux **effets différents refusent de
  fusionner** (le refus nomme les deux). **Dupliquer** un calque **perd** son
  effet (question H). Le flou coûte une passe **à chaque frame**, même écran
  immobile. Au bord de l'écran, le flou étale le pixel du bord au lieu d'aller
  chercher l'encre hors champ.

---

### La pastille « ≈ » du panneau de calques — 9.5 / 9.6

C'est **la sortie** des effets raster, et le seul endroit hors du menu qui dit
qu'un calque n'a plus la même physique que ses voisins.

- **OÙ** : panneau **Calques** → rangée du calque → petite pastille **« ≈ »**
  (ou **« ≈2 »**, **« ≈3 »**… quand plusieurs effets sont posés), dans la même
  famille que les pastilles S / α / 🔒. Son infobulle nomme les effets et leurs
  valeurs.
- **ACTIVER** : elle apparaît toute seule dès qu'un effet raster est engagé sur
  le calque, et disparaît toute seule quand le dernier part.
- **DÉSACTIVER** : **la cliquer retire TOUS les effets du calque en UN SEUL pas
  d'annulation** (toast « Effets retirés (…) — ⌘Z les remet »). ⌘Z les remet
  tous ensemble.
- **PERSISTE ?** : elle reflète un état persisté (les effets du calque), donc
  elle est là au rechargement.
- **QUOI JUGER** : est-ce que cette pastille suffit à savoir, d'un coup d'œil sur
  le panneau, quels calques portent des effets ? Le fait qu'un clic les retire
  **tous** (et non le dernier) : lisible ?
- **QUESTIONS** :
  - **question G** — la **vignette** du panneau montre le calque **avant** ses
    effets : la pastille dit « flou » et l'image à côté ne le montre pas. À
    corriger, ou à assumer ?
  - **question H** — **dupliquer un calque perd presque tous ses attributs**
    (défaut pré-existant, que la vague rend visible) : seuls le nom et le groupe
    sont copiés ; opacité, fusion, Alpha Lock, écrêtage, verrou, visibilité — et
    maintenant les effets et le masque — repartent aux valeurs d'usine. Correctif
    structurel : à programmer ?
  - **question I** — **l'ordre des passes est figé par le moteur** (flous →
    netteté → lueur → aberration → bruit → trame), jamais l'ordre où tu les as
    posées : on ne peut pas demander « bruite PUIS floute ». Un ordre libre serait
    une vague à lui seul.
- **PIÈGE** : **elle ne retire PAS le masque d'effets.** Vérifié dans le code :
  le clic n'écrit que la carte des passes. Un masque peint reste donc sur le
  calque **sans plus aucun indicateur** une fois les effets retirés — et il
  modulera le prochain effet que tu poseras sur ce calque. Voir l'entrée
  « Masque d'effets ». Sur un calque verrouillé, le clic refuse.

---

### Flou de mouvement — 9.6

- **OÙ** : baguette → **Effets** → « Flou de mouvement ». Deux canaux :
  **Course** (unités de dessin) et **Direction** (−180…+180°).
- **ACTIVER** : **glisse en diagonale sur le canvas** — le geste donne la
  **direction** ET la **course** en même temps (la longueur du glissé donne la
  course, son angle la direction). **Appliquer**.
- **DÉSACTIVER** : Échap / Annuler avant ; ⌘Z après ; ou rouvrir →
  Réinitialiser → Appliquer ; ou la pastille « ≈ ».
- **PERSISTE ?** : **oui** (attribut de calque, meta + `.encre`).
- **QUOI JUGER** : la trainée part-elle vraiment dans la direction du geste ? En
  **tournant le canevas** (deux doigts), elle doit rester sur le **même axe du
  DESSIN**, pas de l'écran.
- **QUESTIONS** : —
- **PIÈGE** : chaque glissé **repart de zéro** — un glissé directionnel désigne
  un vecteur, il ne s'ajoute pas au précédent. Sous ~6 px de glissé, l'angle
  n'est pas écrit (bruit de main). Mêmes limites que le flou gaussien (absent en
  vue dense, export refusé, fusion refusée).

---

### Netteté — 9.6

- **OÙ** : baguette → **Effets** → « Netteté ». Un canal, **Netteté**.
- **ACTIVER** : glisse horizontalement sur le canvas. **Appliquer**.
- **DÉSACTIVER** : Échap / Annuler avant ; ⌘Z après ; ou rouvrir →
  Réinitialiser → Appliquer ; ou la pastille « ≈ ».
- **PERSISTE ?** : **oui**.
- **QUOI JUGER** : renforce-t-elle les transitions clair/sombre sans halo
  désagréable ? Et surtout : contrairement à tous les autres effets, elle
  **n'appartient pas au dessin mais à la vitre** — zoomer ne la fait pas grandir.
- **QUESTIONS** : **question K** — la netteté est le **seul** effet de la vague
  dont le rayon est en **pixels d'écran**, et à l'export il devient des **texels
  du fichier** : la même valeur ne rend donc pas la même image selon la taille
  d'export. Un avertissement est affiché au panneau d'export. Acceptable ?
- **PIÈGE** : l'avertissement d'export teste la **présence** d'une netteté, pas
  sa force ; il ne se déclenche pas à tort aujourd'hui, mais c'est une garantie
  d'écriture, pas de lecture.

---

### Bruit — 9.6

- **OÙ** : baguette → **Effets** → « Bruit ». Trois onglets de type — **Clouds**,
  **Billows**, **Ridges** — et six canaux : **Intensité**, **Scale** (unités de
  dessin), **Octaves**, **Turbulence**, **Multi** (0/1), **Additive** (0/1).
- **ACTIVER** : choisis le type, puis le canal, puis glisse horizontalement sur
  le canvas. **Appliquer**.
- **DÉSACTIVER** : Échap / Annuler avant ; ⌘Z après ; ou rouvrir →
  Réinitialiser → Appliquer ; ou la pastille « ≈ ».
- **PERSISTE ?** : **oui**.
- **QUOI JUGER** : les trois types doivent **vraiment** changer l'image (pas
  trois variantes indiscernables). Le grain doit grandir au zoom, comme le grain
  de brosse.
- **QUESTIONS** :
  - **question C** — le handbook nomme un **quatrième** type de bruit ; trois
    sont livrés. Le quatrième, plus tard, ou jamais ?
  - **question M** — **Single/Multi** et **Additive** sont des **curseurs 0/1**
    au lieu de boutons : ça marche, mais ce n'est pas la grammaire Procreate.
    Vaut-il un habillage propre ?
- **PIÈGE** : le bruit est ancré au **dessin**, donc il grossit au zoom
  (Procreate fait l'inverse — c'est la **question J**, posée à l'entrée
  « Trame »). Il est calculé **après** la lueur dans l'ordre moteur : c'est voulu
  (sinon chaque grain clair allumerait son propre halo et l'image
  scintillerait).

---

### Lueur (Bloom) — 9.7

- **OÙ** : baguette → **Effets** → « Lueur (Bloom) ». Quatre canaux : **Burn**
  (intensité), **Seuil** (quels tons rayonnent), **Size** (étalement, unités de
  dessin), **Transition** (dureté du bord de sélection des tons).
- **ACTIVER** : sur un dessin qui a des zones claires, choisis un canal et glisse
  horizontalement. **Appliquer**.
- **DÉSACTIVER** : Échap / Annuler avant ; ⌘Z après ; ou rouvrir →
  Réinitialiser → Appliquer ; ou la pastille « ≈ ».
- **PERSISTE ?** : **oui**.
- **QUOI JUGER** : en zoomant, la lueur doit **grandir avec le dessin** (elle en
  émane). « Burn » monte l'intensité — **il n'assombrit rien**, malgré son nom
  (c'est la définition du handbook, suivie à la lettre).
- **QUESTIONS** :
  - **question D** — la source est **ambiguë** entre un « seuil » et une
    « Transition » qui disent presque la même chose en sens inverse. Retenu ici :
    **un seul seuil**, dont le curseur principal règle la position et Transition
    la dureté du bord. Deux curseurs pour la même idée en feraient un de trop —
    tu confirmes ce choix ?
  - **question E** — **la lueur est bornée à l'ENCRE** : elle ne rayonne pas dans
    le vide autour du trait, le halo s'arrête au bord de la matière. Corriger
    exigerait de laisser l'effet écrire de l'alpha là où il n'y en a pas, donc
    d'agrandir la silhouette du calque — ce que les calques écrêtés du dessus
    verraient. À ouvrir, ou à assumer ?
- **PIÈGE** : mêmes limites de champ lointain / export / fusion que les autres
  effets. La lueur est calculée **avant** le bruit et **après** la netteté :
  l'ordre n'est pas réglable (question I).

---

### Aberration chromatique — 9.7 (et le disque manipulable)

- **OÙ** : baguette → **Effets** → « Aberration chromatique ». Canaux :
  **Amount**, **Transition**, **Fall off**, **Displace** (0/1), **Direction**,
  plus **Foyer X / Foyer Y** — ces deux derniers se posent **au doigt sur le
  canvas** via un **disque blanc** qui apparaît à l'ouverture, au centre.
- **ACTIVER** : **glisse le disque** pour poser le point focal (il **prend** la
  position du doigt, il ne s'y ajoute pas). Un posé à **plus de 28 px** du
  disque règle le canal choisi ; plus près, il déplace le disque — c'est la
  **distance** qui tranche, il n'y a aucun mode à armer. **Appliquer**.
- **DÉSACTIVER** : Échap / Annuler avant (**le disque disparaît avec le mode**) ;
  ⌘Z après ; ou rouvrir → Réinitialiser → Appliquer ; ou la pastille « ≈ ».
- **PERSISTE ?** : **oui**, foyer compris : rouvrir l'effet remet le disque **là
  où tu l'avais laissé**.
- **QUOI JUGER** : en **pan et zoom**, le disque doit rester **sur le dessin**,
  pas sur l'écran — c'est ce qui fait qu'un point focal veut dire quelque chose.
  Et l'arbitrage par la distance : régler l'intensité juste à côté du disque sans
  le déplacer, est-ce que ça se fait sans y penser ?
- **QUESTIONS** :
  - **question O** — le foyer est **borné à ±100 000 unités** et l'écrêtage est
    **muet** : poser un point focal très loin du dessin le ramène en silence à la
    borne. Une porte de curseurs réutilisée pour une position. À rouvrir ?
  - **question M** (partagée avec Bruit) — **Displace** est un curseur 0/1 au
    lieu d'un bouton de régime.
- **PIÈGE** : les canaux **Direction** (régime Displace seul) et **Transition /
  Fall off** (régime Perspective seul) ne font rien dans l'autre régime — ils
  restent affichés. En sous-mode **Peindre** du masque, le disque reste **dessiné**
  mais n'est plus **saisissable** (voir l'entrée « Masque d'effets »).

---

### Flou de perspective — 9.8

- **OÙ** : baguette → **Effets** → « Flou de perspective ». Canaux : **Amount**,
  **Directional** (0/1), **Direction**, plus **Foyer X / Foyer Y** via le même
  **disque** que l'aberration.
- **ACTIVER** : glisse le disque pour poser l'origine du rayonnement, puis monte
  **Amount** : la trainée part du disque et s'allonge en s'en éloignant. Bascule
  **Directional** pour qu'elle suive un axe unique au lieu de rayonner.
  **Appliquer**.
- **DÉSACTIVER** : Échap / Annuler avant ; ⌘Z après ; ou rouvrir →
  Réinitialiser → Appliquer ; ou la pastille « ≈ ».
- **PERSISTE ?** : **oui**, foyer compris.
- **QUOI JUGER** : la trainée rayonne-t-elle depuis le point que tu as posé ? Le
  passage Positional → Directional se voit-il franchement ?
- **QUESTIONS** : **question N** — cet effet **n'a pas de pyramide** (son noyau
  n'est pas séparable) : sur une trainée très longue, on voit des **copies
  fantômes** au lieu d'un continuum. Acceptable en l'état ?
- **PIÈGE** : même disque, mêmes règles que l'aberration (rayon de prise 28 px,
  foyer borné et muet — question O). Il est rangé **avec les flous** dans l'ordre
  moteur, donc toujours avant la lueur et le bruit.

---

### Trame (Halftone) — 9.8

- **OÙ** : baguette → **Effets** → « Trame (Halftone) ». Trois onglets :
  **Full Color**, **Screen Print**, **Newspaper**. Un canal : **Taille** (pas de
  la trame, en unités de dessin).
- **ACTIVER** : choisis le mode, glisse horizontalement pour le pas.
  **Appliquer**.
- **DÉSACTIVER** : Échap / Annuler avant ; ⌘Z après ; ou rouvrir →
  Réinitialiser → Appliquer ; ou la pastille « ≈ ».
- **PERSISTE ?** : **oui**.
- **QUOI JUGER** : les trois modes doivent vraiment différer — **Full Color**
  garde les couleurs du fond, **Screen Print** laisse passer le blanc entre les
  points (l'encre cède), **Newspaper** est en niveaux de gris.
- **QUESTIONS** :
  - **question J** — **la trame grossit quand tu zoomes** (comme quand on approche
    le nez d'une affiche imprimée). Procreate fait l'inverse. Le choix : ancrée au
    dessin, la trame ne nage pas au pan et **sort identique à toutes les tailles
    d'export** ; ancrée à l'écran, un export ×4 donnerait des points quatre fois
    plus fins, c'est-à-dire une autre image. Cohérence interne contre parité —
    laquelle veux-tu ? (Vaut aussi pour le **Bruit** et le **Glitch**.)
  - **question F** — **écrêter (clipping) un calque sur une base tramée en Screen
    Print** : le masque suit la **silhouette rendue**, points de trame compris.
    Cohérent (« ce que tu vois est ce qui masque »), mais ça surprend. À garder ?
- **PIÈGE** : la trame est posée **en dernier** dans l'ordre moteur, après le
  bruit (une trame imprime l'image finie) — donc elle ne se bruite pas, et
  l'ordre n'est pas réglable (question I).

---

### Glitch — 9.8

- **OÙ** : baguette → **Effets** → « Glitch ». Quatre onglets : **Artifact**,
  **Wave**, **Signal**, **Diverge**. Canaux : **Amount**, **Block Size**,
  **Frequency** (mode Wave), **Zoom** (échelle du motif, commune aux quatre).
- **ACTIVER** : choisis le type, choisis un canal, glisse horizontalement.
  **Appliquer**.
- **DÉSACTIVER** : Échap / Annuler avant ; ⌘Z après ; ou rouvrir →
  Réinitialiser → Appliquer ; ou la pastille « ≈ ».
- **PERSISTE ?** : **oui**.
- **QUOI JUGER** : les quatre types doivent produire quatre images franchement
  différentes (Artifact = blocs et lignes éparses, Wave = ondulation
  horizontale, Signal = lignes connectées, Diverge = artifact + séparation R/V/B).
- **QUESTIONS** : —
- **PIÈGE** : **Frequency** ne fait rien hors du mode **Wave**, et reste affiché.
  Le motif est ancré au dessin, donc il grossit au zoom (question J).

---

### Masque d'effets — « Peindre / Gomme / Inverser » (mode Pencil) — 9.9

Le seul endroit de la vague où ta main entre dans le rendu : peindre **où**
l'effet s'applique.

- **OÙ** : la rangée de quatre boutons **dans la barre du mode** — **Régler**
  (défaut), **Peindre** (icône sparkle), **Gomme**, **Inverser** — suivie d'une
  ligne d'état (« Aucun masque — l'effet porte sur tout le calque » ou « Masque :
  N traits… »). **Cette rangée n'existe que sur les effets de rendu** : ouvre un
  effet de couleur, elle n'est pas là.
- **ACTIVER** : ouvre un effet de rendu (ex. un flou ~15), clique **Peindre**, et
  **peins sur le canvas** : la zone peinte reçoit l'effet, le reste redevient net.
  **Gomme** retire de la couverture. **Inverser** bascule la couverture (l'effet
  porte **hors** de la zone peinte) — c'est une bascule, re-cliquer revient.
  Rayon de pinceau : **26 px écran × pression** (pas de curseur de taille).
- **DÉSACTIVER** :
  - le **sous-mode** : `Échap` **une fois** → retour à **Régler**, le mode reste
    ouvert et la peinture est gardée ; ou clique **Régler**.
  - le **masque non engagé** : `Échap` **une deuxième fois** (ou **Annuler**) →
    le mode s'annule et **le masque d'ouverture revient** : ce que tu as peint
    pendant la session disparaît.
  - le **masque engagé** : **⌘Z** juste après « Appliquer » retire l'effet **et**
    le masque **ensemble**, en un seul pas.
  - **retirer un masque déjà engagé plus tard, sans toucher à l'effet** :
    **❌ AUCUNE SORTIE TROUVÉE** — il n'existe aucun bouton « retirer le masque ».
    Il faut le **gommer entièrement** à la main (sous-mode Gomme), ou l'inverser.
    La pastille « ≈ » du panneau ne l'efface pas (vérifié dans le code : elle
    n'écrit que la carte des passes). La seule porte de retrait franc est une
    porte de banc (`__encre.fxMasquePoser(null)`), pas un contrôle d'interface.
- **PERSISTE ?** : **oui** — le masque part avec le calque (meta calques
  d'IndexedDB **et** export/import `.encre`), avec son drapeau « inversé ».
- **QUOI JUGER** : **la netteté doit revenir sous ta pointe PENDANT le trait**,
  pas au relâché. Appuie fort puis léger dans le même trait : la bande doit
  grossir et maigrir visiblement. Peins, applique, **fais tourner le canevas** :
  la zone masquée doit tourner avec le dessin.
- **QUESTIONS** :
  - **question A** — **le masque vit par CALQUE, pas par passe** : une seule
    ardoise pour tous les effets du calque, un seul geste, une phrase explicable
    — mais **flouter une zone et bruiter l'autre demande deux calques**. Bon
    compromis, ou veux-tu un masque par effet ?
  - **question B** — **la voie V (les corrections couleur) n'a pas de masque** :
    on ne peut pas peindre « la teinte seulement ici ». Le faire exigerait de
    **découper** les traits (chantier reverté une fois) ; par trait entier, ça
    donnerait un bord dur sous une brosse douce. Tu confirmes le refus ?
  - **question P** — **pas de curseur de taille de pinceau** (26 px écran ×
    pression). Suffisant, ou veux-tu pouvoir viser plus fin ?
- **PIÈGE** : **la gomme sur un masque vide est refusée** en le disant (sans
  masque, l'effet porte partout : la gomme éteindrait l'effet **partout** au lieu
  d'en retirer une zone) ; **inverser un masque vide** est refusé de même. En
  sous-mode Peindre ou Gomme, **le disque des effets à foyer n'est plus
  saisissable** (il reste dessiné) : le pinceau peint où qu'il tombe. Le sous-mode
  repart toujours à **Régler** à chaque ouverture. Et surtout : **un masque n'a
  aucun indicateur dans le panneau de calques** — hors de la barre du mode, rien
  ne dit qu'un calque en porte un ; s'il reste après un retrait d'effets, il
  modulera silencieusement le prochain effet posé sur ce calque.

---

### Non livré dans cette vague

- **Liquify** — chantier **scopé mais non ouvert** : 4 tranches estimées (L1
  champ de déplacement + Push + subdivision, L2 Twirl/Pinch/Expand/Edge, L3
  curseurs + Reconstruct, L4 performance), « dont la première est un pari ». Il
  serait **vectoriel** chez nous (le rayon baké par point rend le déplacement de
  points sans re-simulation possible).
- **Crystals** (mode de Liquify) — hors chantier : disperser en éclats nets
  suppose de **fragmenter** la matière, pas de la déplacer ; non vectorialisable.
- **Clone** — **hors périmètre** de la vague (pas « plus tard ») : il suppose un
  **buffer raster persistant** du calque, que l'architecture n'a pas et ne doit
  pas acquérir pour ça.
- **Recolor** — non livré : le handbook le mentionne dans l'aperçu de sa section
  **sans le développer**, donc il n'y a pas de parité à viser et l'inventer serait
  arbitraire. À rouvrir sur demande, avec sa sémantique à définir.
- **Le 4e type de bruit** du handbook — 3 livrés sur 4 (voir **question C**).
- **Un ajustement multi-calques ou de groupe** — la portée est le calque actif
  seul ; composer puis décomposer un groupe est un chantier de compositing.
- **Les calques de réglage persistants** (pile d'effets couleur éditable après
  coup, façon Photoshop) — Procreate ne les a pas non plus : « Appliquer »
  engage. Alignement volontaire.

---

## VAGUE 10 — polish, préférences & thème

> Sources : `docs/tests-vague10.md` (dossier de gate, 17 questions), `docs/vague10-tranches.md`
> (9 tranches), et **le code de `src/` + `index.html` sur `vague10-theme`**, qui fait foi pour
> tout chemin d'UI. Chaque libellé, `title=`, id et raccourci ci-dessous a été relu dans le code.
> Un chemin non retrouvé est marqué `⚠️ NON VÉRIFIÉ DANS LE CODE`.

---

### Les jetons de thème — 10.2

- **OÙ** : nulle part. Cette tranche n'a **aucun contrôle** : c'est un refactor qui porte
  105 littéraux de couleur de la feuille de style sur 46 variables nommées.
- **ACTIVER** : rien à faire. Ouvre l'application et regarde-la, immobile.
- **DÉSACTIVER** : sans objet — rien n'a été ajouté qui puisse être éteint.
- **PERSISTE ?** : sans objet (aucun réglage).
- **QUOI JUGER** : la barre haute, la sidebar, le popover Brosses, le panneau Calques, le
  sélecteur de couleur, le Studio, le panneau Partager, le panneau Ajustements. **Une seule
  teinte qui a bougé = la tranche a échoué.** Un seul littéral de couleur subsiste
  délibérément dans la feuille : le fond de la pastille de couleur, qui est de l'**encre**
  recopiée de la palette, pas du chrome.
- **QUESTIONS** : **n°7** — le troisième bleu du projet a été unifié (`0x2662d9` → `#0a84ff`
  côté GPU, 16 sites) ; le **vert de rotation et le jaune d'accrochage restent GELÉS**, ta
  décision de la 3E. D'accord ? *(la question est rattachée à T9, mais elle se voit sur les
  tracés de sélection, pas dans le chrome)*
- **PIÈGE** : la T9 a détruit **1 737 lignes de feuille de style** en cours de route (build
  resté vert — rien ne valide du CSS), reconstruites et re-prouvées identiques. Si tu vois une
  zone visuellement « nue » ou décalée, c'est là qu'il faut regarder en premier.

---

### Le hub Actions — la clé à molette à onglets — 10.1

- **OÙ** : barre haute → **zone gauche** → bouton **Actions** (icône trombone,
  `title="Actions — partager (export PNG / JPEG)"`). Le popover porte 4 onglets :
  **Partager · Préférences · Information · Aide**. Aucun raccourci clavier.
- **ACTIVER** : tape la clé à molette. Le hub s'ouvre **toujours sur Partager**. Tape un
  onglet pour changer de vue.
- **DÉSACTIVER** : re-tape la clé à molette, **ou** Échap, **ou** ouvre n'importe quel autre
  popover, **ou** clique ailleurs. Le hub n'a pas inventé de quatrième sortie : il hérite des
  trois du popover `#actions`.
- **PERSISTE ?** : **non, et c'est délibéré.** L'onglet actif n'est pas persisté : `hubVue('partager')`
  est appelé **avant** chaque bascule (`exporter.ts:978`), donc la clé à molette rouvre sur
  Partager même après un passage par les Préférences.
- **QUOI JUGER** : que l'export ne coûte pas un geste de plus qu'avant. Ouvre les Préférences,
  referme, rouvre : tu dois retomber sur Partager, à chaque fois.
- **QUESTIONS** : **gate n°1 du plan de tranches** — l'export devient un onglet du hub
  (aujourd'hui : clé à molette → panneau Partager ; demain : clé à molette → onglet Partager).
  D'accord ?
- **PIÈGE** : les onglets s'activent au `pointerdown` et **pas au clavier** — aucun bouton de
  l'application ne s'active au clavier (aucun n'écoute `click` ni `keydown`). Les `role`/
  `aria-selected` posés décrivent l'état, ils ne rendent pas le clavier opérant.

---

### Rafale d'annulation (Rapid Undo Delay) — 10.1

- **OÙ** : Actions → onglet **Préférences** → section **Entrée** → curseur
  « Rafale d'annulation ». Plage 0 → 1 500 ms, pas de 50.
- **ACTIVER** : glisse le curseur, puis **maintiens** ↶ ou ↷ dans la sidebar (ou ⌘Z maintenu).
- **DÉSACTIVER** : ramène le curseur à **350 ms** (la valeur d'usine = le comportement d'avant
  la vague, au bit), ou tape **Valeurs d'usine** en bas de l'onglet.
- **PERSISTE ?** : **oui** — clef `encre-prefs-v1`, champ `rafaleDelaiMs`. Écrite au relâché
  du curseur (`change`) et à la fermeture de la page (`pagehide`).
- **QUOI JUGER** : aux trois régimes — défaut (350 ms), minimum (0), maximum (1 500 ms) — le
  maintien doit enchaîner à ~13 coups/s, et **un appui BREF doit toujours valoir un seul pas**.
  Le libellé annonce la grandeur vraie quand elle diffère du réglage : sous le plancher il dit
  « immédiate (1er enchaînement à 200 ms) ».
- **QUESTIONS** : —
- **PIÈGE** : la période de la rafale (75 ms) n'est **pas** réglable, volontairement (Procreate
  ne l'expose pas non plus). Sous 150 ms de réglage, le chiffre affiché ne sera pas celui que
  tu as posé — c'est le plancher de première répétition qui parle, pas un bug.

---

### Apparence — Auto / Sombre / Clair / Papier — 10.3

- **OÙ** : Actions → onglet **Préférences** → première section, **Apparence** — quatre boutons
  radio : `Auto` · `Sombre` · `Clair` · `Papier`. Sous eux, une **ligne de lecture** qui dit ce
  que le choix a résolu (seulement sur Auto et Papier). Aucun raccourci clavier.
- **ACTIVER** : tape `Clair`. Toute l'interface bascule immédiatement, sans rechargement.
- **DÉSACTIVER** : tape `Sombre` — c'est la valeur d'usine et l'état validé depuis l'étape 1.
- **PERSISTE ?** : **oui** — `encre-prefs-v1`, champs `apparence` (ton choix) et
  `apparenceResolue` (un cache anti-flash relu par le script en tête d'`index.html`, avant le
  premier rendu). **Ne pas confondre avec `encre-theme-v1`**, qui est le thème de **canvas**
  (le papier) de la vague 5.
- **QUOI JUGER** : (1) la bascule elle-même — l'interface entière change, **le papier ne bouge
  pas d'un ton** ; (2) les surfaces dessinées en canvas-2D suivent aussi : le **graphe de
  pression** du Studio, le **disque** et la **roue** du sélecteur, les **courbes** et
  l'**histogramme** des Ajustements, le **damier** de transparence des vignettes de calque ;
  (3) **recharge la page en mode clair : aucun flash sombre** ; (4) choisis `Papier` puis
  change de thème de canvas (Couleur → Palettes) — l'interface doit suivre la clarté du papier.
- **QUESTIONS** :
  - **n°14** — le défaut reste **Sombre**, pas Auto : avec Auto par défaut, un Mac réglé en
    clair basculerait toute ton interface au premier chargement après la mise à jour. Tu
    préfères qu'il suive ton système d'emblée ?
  - **n°15** — thème de **canvas** et thème d'**interface** restent **séparés**, avec le
    quatrième état `Papier` si tu les veux liés. Ou veux-tu qu'un canvas Whiteboard impose
    l'interface claire, sans état intermédiaire ?
  - **n°8** — toute la **colonne claire** est une hypothèse non mesurable (Procreate n'a pas de
    mode clair, il n'y avait rien à copier), y compris `--curseur` blanc en clair, **sur lequel
    j'ai un doute de contraste visible sur ma capture**. À juger à l'œil.
- **PIÈGE** : **défaut PRÉ-EXISTANT à ne pas imputer à cette vague** — le cercle du curseur de
  gomme est un gris fixe (`0x666666`) et il est **déjà presque invisible sur le papier
  Chalkboard** (`#24352c`), depuis la vague 5. Test : choisis Chalkboard, prends la gomme,
  promène-la. Tu la vois, ou tu gommes à l'aveugle ? Le bleu des nœuds d'échelle et le vert de
  rotation de la boîte de transform sont **gelés** et ne suivront jamais l'apparence
  (ta décision de la 3E).

---

### Main — Droitier / Gaucher — 10.4

- **OÙ** : Actions → onglet **Préférences** → section **Main** — deux boutons radio :
  `Droitier` · `Gaucher`. Aucun raccourci clavier.
- **ACTIVER** : tape `Gaucher`. La bascule est vivante (une écriture d'attribut sur `<html>` ;
  tout le miroir vit dans la feuille de style).
- **DÉSACTIVER** : tape `Droitier` — la valeur d'usine.
- **PERSISTE ?** : **oui** — `encre-prefs-v1`, champ `main`. Relu par le script anti-flash en
  tête d'`index.html`, donc la sidebar naît déjà du bon côté.
- **QUOI JUGER** : la sidebar passe de l'autre côté **et les deux zones de la barre haute
  s'échangent** (sans quoi le gaucher ne serait qu'un déplacement de sidebar). Vérifie que
  **l'ordre des boutons À L'INTÉRIEUR de chaque zone ne change pas** — on miroite des blocs, on
  ne renverse pas une lecture. Ouvre trois ou quatre popovers : chacun doit s'ouvrir **sous son
  bouton**, du bon côté.
- **QUESTIONS** : **n°16** — le **QuickMenu n'est pas miroité** : ses six secteurs sont
  mémorisés par position (`encre-quickmenu-v1`), les inverser changerait ce que fait un geste
  que ta main a appris. C'est bien ce que tu attends en gaucher ?
- **PIÈGE** : la **fenêtre couleur détachée** garde ses coordonnées absolues
  (`encre-couleur-fenetre-v1`) — le miroir déplace les ancrages **par défaut**, jamais une
  position que tu as posée à la main. Et **la croix du panneau d'aide reste fixe** : un panneau
  centré n'a pas de main. Ce sont des décisions, pas des oublis.

---

### Taille du texte de l'interface — 10.6

- **OÙ** : Actions → onglet **Préférences** → section **Accessibilité** → curseur
  « Taille du texte », 80 % → 160 %, pas de 10 %.
- **ACTIVER** : glisse le curseur. Toute l'interface grandit en direct (113 tailles passées en
  `rem`, multipliées par un unique jeton `--echelle-texte` sur la racine).
- **DÉSACTIVER** : ramène à **100 %**, ou tape **Valeurs d'usine**.
- **PERSISTE ?** : **oui** — `encre-prefs-v1`, champ `echelleTexte`. Relu par le script
  anti-flash, donc l'interface naît déjà à la bonne taille.
- **QUOI JUGER** : à 160 %, est-ce que quelque chose **déborde de l'écran** ou se chevauche ?
  La borne haute a été fixée à 1,6 parce qu'au-delà la barre d'onglets du sélecteur débordait
  déjà. Redescends à 100 % : tout doit revenir exactement où c'était.
- **QUESTIONS** : —
- **PIÈGE** : le réglage porte sur **le chrome uniquement**. Rien dans le canvas ne change de
  taille (c'est du WebGL, hors de portée du CSS).

---

### Annoncer le nom de la couleur — 10.6

- **OÙ** : Actions → onglet **Préférences** → section **Accessibilité** → case à cocher
  « Annoncer le nom de la couleur ». **Décochée par défaut.**
- **ACTIVER** : coche la case, puis change de couleur (une pastille de palette, la touche
  `1`…`6`, la pipette).
- **DÉSACTIVER** : décoche la case. C'est l'état d'usine.
- **PERSISTE ?** : **oui** — `encre-prefs-v1`, champ `annonceCouleur` (`'actif'` / `'inactif'`).
- **QUOI JUGER** : le message (« Bleu violet ») arrive-t-il au bon moment, et est-il **trop
  bavard** ? Il part à chaque changement de couleur active, pipette comprise.
- **QUESTIONS** : cadrage T6 n°10 — l'annonce par défaut : **OFF** (retenu) ou ON ? Un toast à
  chaque pastille peut être bavard.
- **PIÈGE** : le nom est **approximatif** par construction (une table de 12 secteurs de teinte) :
  deux teintes voisines portent le même nom, et c'est voulu. Ce n'est pas une identité.

---

### Gestes — les quatre taps (2, 3, 4, 5 doigts) — 10.5

- **OÙ** : Actions → onglet **Préférences** → section **Gestes** → quatre listes déroulantes
  « Tap 2 doigts », « Tap 3 doigts », « Tap 4 doigts », « Tap 5 doigts ». Chacune propose :
  **Aucune · Annuler · Rétablir · Vider le calque · Plein écran**.
- **ACTIVER** : choisis une action dans une liste. Elle prend effet **immédiatement**, sans
  rechargement (la table chaude est recompilée à l'écriture de la préférence).
- **DÉSACTIVER** : remets la liste sur son défaut, ou tape **Réinitialiser les gestes** juste
  en dessous. Pour éteindre un tap sans le remapper : choisis **Aucune**.
- **PERSISTE ?** : **oui** — `encre-prefs-v1`, champs `gesteTap2` … `gesteTap5`.
- **QUOI JUGER** : d'abord **sans rien régler** — tap 2 doigts = annuler ; taps 3, 4 et 5 =
  rétablir. Ce sont les défauts d'usine et ils reproduisent l'ancien code à la lettre. Puis
  remappe le tap 4 doigts sur `Annuler` et vérifie au geste : le changement doit être franc et
  immédiat. **Aucun geste ne doit être devenu moins franc ni déclencher plus tard qu'avant.**
- **QUESTIONS** :
  - cadrage T5 n°7 — **le tap 4 doigts** : plein écran (le handbook) ou rétablir (le
    comportement actuel, retenu par défaut) ? Et le tap 5 doigts, qui rétablit aussi ?
  - cadrage T5 n°8 — **quels gestes sont actifs par défaut** : exactement ceux d'aujourd'hui
    (retenu), pour que la mise à jour ne change rien à ta main ?
- **PIÈGE** : **tu n'as pas d'écran tactile** — ces gestes ne se gatent que sur ton trackpad ou
  ta tablette, et **aucun n'a été testé au tactile réel** (toute la vague est jouée en
  événements synthétiques). Un tap à **6 doigts et plus** suit le réglage du tap 5 (la queue de
  la table reproduit le `else` d'avant la tranche) mais n'est **pas** exposé dans le panneau.

---

### Frotter à 3 doigts vide le calque — 10.5

- **OÙ** : Actions → onglet **Préférences** → section **Gestes** → case à cocher
  « Frotter à 3 doigts vide le calque ». **Cochée par défaut.**
- **ACTIVER** : elle l'est déjà. Frotte trois doigts sur le trackpad.
- **DÉSACTIVER** : décoche la case. C'est la seule sortie, et elle éteint le geste
  entièrement.
- **PERSISTE ?** : **oui** — `encre-prefs-v1`, champ `gesteScrub`.
- **QUOI JUGER** : le geste est **destructeur** (il vide le calque actif). Est-il assez dur à
  déclencher par accident ? Si tu l'as déjà déclenché sans le vouloir, c'est ici qu'on l'éteint.
- **QUESTIONS** : —
- **PIÈGE** : c'est le **seul conflit fabricable** de la vague — assigne « Vider le calque » au
  **tap 3 doigts** en gardant le frottement actif, et un avertissement apparaît sous les listes
  (les mêmes trois doigts feraient la même chose destructrice, qu'ils bougent ou non). Il
  **avertit sans interdire** : la saisie reste permise.

---

### Durée max d'un tap — 10.5

- **OÙ** : Actions → onglet **Préférences** → section **Gestes** → curseur
  « Durée max d'un tap », 120 → 800 ms, pas de 10.
- **ACTIVER** : glisse le curseur.
- **DÉSACTIVER** : ramène à **350 ms** (usine), ou tape **Réinitialiser les gestes**.
- **PERSISTE ?** : **oui** — `encre-prefs-v1`, champ `gesteSeuilMs`.
- **QUOI JUGER** : au-dessous de ~200 ms, tes taps doivent commencer à ne plus être détectés ;
  au-dessus de ~600 ms, un doigt posé un peu longtemps doit se mettre à compter comme un tap.
  La bonne valeur est celle où **tes** taps passent et **tes** poses ne passent pas.
- **QUESTIONS** : cadrage T5 n°9 — ce seuil devait-il être **exposé** (retenu) ou rester un
  réglage d'usine invisible ?
- **PIÈGE** : ce seuil sépare le tap du **pincement à deux doigts**. Le monter très haut peut
  rendre le début d'un pan/zoom ambigu.

---

### Réinitialiser les gestes — 10.5

- **OÙ** : Actions → onglet **Préférences** → section **Gestes** → bouton
  « **Réinitialiser les gestes** » (sous l'avertissement de conflit).
- **ACTIVER** : tape le bouton. Il remet **les quatre taps, le frottement et la durée** à leurs
  valeurs d'origine, en une fois.
- **DÉSACTIVER** : sans objet — c'est une action, pas un état.
- **PERSISTE ?** : **oui** — il écrit `encre-prefs-v1` immédiatement.
- **QUOI JUGER** : après le clic, re-teste les défauts (tap 2 = annuler, 3/4/5 = rétablir,
  frottement = vider). Ils doivent tous être revenus, et l'avertissement de conflit s'il y en
  avait un doit avoir disparu.
- **QUESTIONS** : —
- **PIÈGE** : il ne touche **que** les six réglages de gestes. Il ne remet ni l'apparence, ni la
  main, ni la taille du texte, ni la rafale — pour ça, c'est « Valeurs d'usine » (ci-dessous).

---

### Valeurs d'usine — 10.1 / 10.6

- **OÙ** : Actions → onglet **Préférences** → **tout en bas**, bouton « **Valeurs d'usine** »
  (`title="Remet tous les réglages de cet onglet à leur valeur d'origine"`).
- **ACTIVER** : tape le bouton.
- **DÉSACTIVER** : sans objet.
- **PERSISTE ?** : **oui** — il réécrit `encre-prefs-v1` en entier avec les valeurs d'usine :
  rafale 350 ms, apparence Sombre, main Droitier, les six gestes, échelle 100 %, annonce OFF.
- **QUOI JUGER** : après le clic, **tout l'onglet** doit être revenu à son état d'origine, et
  l'interface avec (apparence sombre, sidebar à gauche, texte à 100 %). C'est le bouton le plus
  proche d'une remise à zéro globale que la vague 10 offre.
- **QUESTIONS** : —
- **PIÈGE** : ⚠️ **il ne touche RIEN d'autre que les 10 champs de `encre-prefs-v1`.** Les 27
  autres clefs de préférence du projet (thème de canvas, palettes, presets de brosse, pression,
  stabilisation, magnétisme, portée de gomme, mode de sélection…) sont **intactes**, par
  décision explicite (migrer 27 clefs dans le même diff aurait rejoué la leçon n°36). Voir
  « Revenir à un canvas nu » en fin de section.

---

### Onglet Information — 10.7

- **OÙ** : Actions → onglet **Information**. Trois blocs — **Ce document** · **Contenu** ·
  **Étendue de l'encre** — plus un bouton « **Copier le diagnostic** » et un bloc **À propos**
  (version du build). Aucun raccourci clavier.
- **ACTIVER** : tape l'onglet. **Tout est calculé à l'ouverture de l'onglet**, jamais par frame
  et jamais à l'ouverture du hub. Refermer et rouvrir recalcule.
- **DÉSACTIVER** : change d'onglet, ou referme le hub. Rien ne reste actif derrière.
- **PERSISTE ?** : sans objet — c'est une lecture, pas un réglage. (Le nom et la date du
  document viennent de la Galerie, `encre-galerie` ; la version vient du build.)
- **QUOI JUGER** : les chiffres **disent-ils leurs hypothèses** ? Tu dois lire les traits
  **vivants et effacés séparément**, avec « annulables, jamais exportés » écrit à côté ;
  l'étendue en unités monde **avec** son équivalence en pages A4 **et** le facteur déclaré
  (une unité = un pixel de dessin au zoom 1 ; A4 à 96 ppp = 794 × 1123) ; **et le temps qu'a
  coûté le calcul**. Puis tape « Copier le diagnostic » et colle quelque part.
- **QUESTIONS** : cadrage T7 n°11 — le compteur de traits compte-t-il les effacés ? **Retenu :
  deux chiffres, deux libellés.** Ça te convient, ou tu veux un seul nombre ?
- **PIÈGE** : si la Galerie n'est pas disponible dans ce navigateur, le bloc « Ce document »
  dit « Document local, sans nom » — ce n'est **pas** une panne. Sur un document de 100 000
  traits, le calcul de l'étendue balaie 100 000 bbox : quelques millisecondes, payées une fois
  à l'ouverture de l'onglet, et le panneau affiche ce coût.

---

### Masquer l'interface (plein écran) — 10.7 + 10.9

- **OÙ** : **quatre entrées** — (1) le bouton « **•••** » au **centre de la barre haute**
  (`#btn-masquer`, `title="Masquer l'interface — le canvas seul (même bouton pour revenir, ou
  Échap)"`) ; (2) le raccourci **`⇧F`** ; (3) un **tap à N doigts** si tu lui as assigné
  « Plein écran » dans Préférences → Gestes ; (4) rien d'autre.
- **ACTIVER** : tape le « ••• », ou `⇧F`. Tout le chrome disparaît ; **le canvas continue de
  dessiner** — c'est ça, la fonctionnalité.
- **DÉSACTIVER** : **trois sorties** — le bandeau de coin « ⤢ Plein écran — Échap pour sortir »
  (c'est un **bouton**, cliquable), la touche **Échap**, ou **`⇧F`** à nouveau. Le « ••• » lui
  aussi revient dès qu'on ressort.
- **PERSISTE ?** : **NON, délibérément.** Le mode vit dans un attribut du document, jamais dans
  les préférences : rouvrir l'application sur une interface entièrement masquée, sans se
  souvenir de l'avoir demandée, ressemble à une application cassée.
- **QUOI JUGER** : **dessine dedans.** Est-ce que tu retrouves la sensation nue de l'étape 1 ?
  Le bandeau de coin est-il assez discret pour ne pas gêner, et assez visible pour qu'on sache
  en sortir ?
- **QUESTIONS** : cadrage T7 n°12 — le plein écran doit-il masquer **aussi** le HUD de
  diagnostic, ou seulement les trois blocs d'interface ?
- **PIÈGE** : ⚠️ **`⇧F` n'est écrit nulle part dans l'aide-mémoire `?`** — vérifié ligne à
  ligne. Et **`⇧F` est très proche de `f`** (ajuster à l'écran) : une majuscule de trop et tu
  masques l'interface au lieu de cadrer le dessin. Le tap à 4 doigts **fait rétablir** par
  défaut, pas plein écran — il faut le lui assigner explicitement.

---

### Onglet Aide — 10.9

- **OÙ** : Actions → onglet **Aide**. Trois blocs courts (**Se déplacer**, **Annuler**) plus un
  bouton « **Tous les raccourcis** » qui ouvre l'aide-mémoire plein écran. La touche **`?`**
  ouvre le même aide-mémoire directement, sans passer par le hub.
- **ACTIVER** : tape l'onglet Aide, puis « Tous les raccourcis ».
- **DÉSACTIVER** : l'aide-mémoire a **quatre sorties** — la touche `?` (la même ouvre et
  ferme), Échap, un clic dehors, sa croix. Le hub, lui, se referme au passage quand on ouvre
  l'aide-mémoire (deux panneaux pleins l'un sur l'autre = un état sans sortie lisible).
- **PERSISTE ?** : sans objet.
- **QUOI JUGER** : **c'est un retrait d'information à confirmer.** Le bandeau de raccourcis en
  bas d'écran a été **supprimé** par la T9. Avant, deux lignes te rappelaient les raccourcis en
  permanence ; maintenant il faut savoir taper `?` ou passer par le hub. **Est-ce que ça te
  manque à l'usage ?**
- **QUESTIONS** : **n°9** — le bandeau de raccourcis en bas d'écran est **RETIRÉ** (le livrable
  design le classe « ce qui casse le plus l'illusion d'app native »). Son information a une
  adresse (cet onglet + `?`). À confirmer à l'usage — c'est un retrait d'information.
- **PIÈGE** : l'onglet Aide **ne recopie pas** la liste des raccourcis (deux listes de la même
  chose divergent à la première touche ajoutée). Et l'aide-mémoire complet, lui, **omet `⇧F`
  et `q`** — deux raccourcis livrés qui n'ont aucune trace écrite dans l'application.

---

### Rejeu vidéo (.webm) — 10.8

- **OÙ** : Actions → onglet **Partager** → **bas du panneau**, sous le bloc d'export d'image :
  titre « **Rejeu vidéo** », liste « Durée visée » (**5 · 10 · 30 · 60 s**, défaut 30), une
  ligne de lecture, puis le bouton « **Rejouer et enregistrer (.webm)** ».
  ⚠️ Ce n'est **pas** un onglet : le rejeu vit sous Partager parce que c'est un export.
- **ACTIVER** : choisis une durée, **lis la ligne de lecture** (elle annonce le nombre de
  traits, la résolution, le poids plafond, et **tout refus AVANT le clic**), puis tape
  « Rejouer et enregistrer ».
- **DÉSACTIVER / ARRÊTER** : **deux sorties** — le bouton du bandeau de progression, ou la
  touche **Échap**. Dans les deux cas : la vue revient exactement où elle était, **aucun
  fichier n'est écrit**, et le document est rendu au bit.
- **PERSISTE ?** : **non** — la durée choisie n'est pas persistée (le `select` retombe sur 30 s
  à chaque chargement). Le rejeu ne modifie rien : ni le document, ni la caméra, ni un réglage.
- **QUOI JUGER** — **c'est le risque n°1 de la vague, et seule ta machine peut le trancher** :
  1. **Un document d'une dizaine de traits, durée 5 s.** L'écran cadre tout le dessin, les
     traits réapparaissent **dans l'ordre où tu les as faits**, un bandeau donne le pourcentage.
     Essaie de dessiner pendant : **rien ne doit se poser**. Le `.webm` se télécharge et s'ouvre.
  2. **30 s, puis Échap à mi-course** : la vue revient, aucun fichier.
  3. **`?seed=8000`, dézoome jusqu'à voir tout le dessin, rejoue 30 s.** **C'est là que tu juges
     la fluidité.** Mesuré chez moi en rendu **logiciel** : 19 images pour 5 s à 8 000 traits,
     l'écart entre deux images atteignant 798 ms — dont **786 sont le rendu de la scène**, pas
     la reconstruction. Sur ton GPU ce devrait être tout autre chose, **mais je ne peux pas le
     mesurer et je ne l'affirme pas.**
  4. **`?legacy=1`** : le rejeu doit **refuser en le nommant** (« il n'a pas de champ de chunks
     à reconstruire »).
- **QUESTIONS** :
  - **n°1** — la **fluidité en vue dense**. Si c'est aussi lent chez toi, la sortie n'est pas
    dans le module : ce serait de rendre les **tuiles** utilisables au rejeu (cuisson par
    palier), un chantier de champ lointain.
  - **n°3** — le rejeu montre l'**état FINAL, pas le passé** : un trait déplacé apparaît déjà à
    sa place finale, un recoloré de sa couleur finale, un supprimé **jamais**. C'est une
    *reconstruction de la construction*, et le panneau le dit. Acceptable, ou faut-il renoncer
    au rejeu ? (Le seul autre chemin — enregistrer « à partir de maintenant » — coûte le chemin
    pointeur→pixel.)
  - **n°4** — la vidéo sort **à la taille de la fenêtre**, pas en 1080p comme Procreate.
    Imposer 1080p demanderait un aperçu déformé. J'ai choisi le WYSIWYG. D'accord ?
  - **n°12** — le **damier de transparence entre dans la vidéo** quand le fond du canvas est
    masqué, là où l'export PNG l'interdit.
  - **n°13** — les traits à **épaisseur verrouillée n'apparaissent pas** dans le rejeu (ils ne
    vivent pas dans le champ de chunks). Leur nombre est **compté et annoncé avant le clic**.
- **PIÈGE** : quatre refus légitimes, tous annoncés dans la ligne de lecture avant le clic —
  moteur de repli (`?legacy=1`), geste en cours, document vide, **plus de 200 000 traits
  vivants** (le rejeu tient un **second** champ de chunks, la mémoire GPU double : c'est une
  **estimation d'allocation**, pas une mesure de pic). Et un cinquième : **Safari et Firefox
  n'encodent pas le WebM** — le panneau le nomme et rappelle que l'export PNG, lui, marche
  partout. Enfin, la durée est une durée **VISÉE** : si la reconstruction ne tient pas son
  budget, le rejeu s'allonge et le bilan le chiffre — **aucun trait n'est jamais sauté**.

---

### La passe design — 10.9 (le critère de gate de la vague)

- **OÙ** : partout. C'est la seule tranche qui change délibérément ce que tu vois. Cahier des
  charges : `docs/passe-design-t9-spec.txt`, rendu : `docs/passe-design-t9.html`.
- **ACTIVER** : rien à faire — elle est appliquée.
- **DÉSACTIVER** : **❌ AUCUNE SORTIE.** Aucun réglage ne rend l'habillage d'avant. Pour
  comparer, il faut relancer l'application depuis une autre branche (`vague9-adjustments`).
- **PERSISTE ?** : sans objet — c'est du code, pas un réglage.
- **QUOI JUGER** — le regard d'ensemble d'abord (« **est-ce que ça ressemble enfin à
  l'interface de Procreate ?** », ton exigence de cap), les détails ensuite :
  1. **Les deux signes** : prends la gomme — son **glyphe se teinte**, le fond ne bouge pas ;
     ouvre les Calques — le bouton prend une **pastille ronde pleine**. Deux états, deux signes,
     là où il n'y en avait qu'un.
  2. **Les curseurs de la sidebar** : la piste n'est plus remplie de bleu, le pouce est une
     **pilule claire**.
  3. **La colonne Calques** : 380 px, la liste défile, le **Fond de canvas reste épinglé en
     bas**, et un **caret** pointe le bouton qui l'a ouverte. Fais glisser une rangée, ouvre le
     menu d'options au clic droit — **rien de ce que tu faisais n'a changé**.
  4. **Le « ••• »** au centre de la barre masque l'interface.
  5. **Bascule en clair et refais le tour.**
- **QUESTIONS** :
  - **n°16 (plan) / n°2 (dossier)** — **les icônes** : le livrable en propose **44** (Phosphor
    ajusté ou dessinées, jamais copiées d'Apple ni de Savage). Elles ne sont **PAS posées** :
    tu es en train d'écrire ta liste de reprises, et poser les 44 pour en remplacer la moitié
    serait du double travail. **Passe dédiée dès que ta liste arrive.**
  - **n°5** — les **trois déplacements de structure NON faits** : **A** ramener la zone gauche
    de 10 boutons à 5 (Texte et Découper dans la barre de sélection, Signet dans le hub,
    Pipette dans la sidebar) · **D** Sélection et Transform en barre flottante basse ·
    **E** Ajustements en menu à groupes. Le livrable les recommande et chiffre chacun ; ils
    touchent **ce que tu peux faire**, pas seulement ce que tu vois.
  - **n°6** — la **réduction des voiles** est appliquée : neuf échelons pour trois rôles réels
    (0,08 / 0,12 / 0,22). Le seul mouvement visible est `0,18 → 0,12` sur 76 cellules, aux
    bordures de pastilles du sélecteur.
  - **n°10** — les **étiquettes « T » et « O » de la sidebar sont GARDÉES**, là où le livrable
    les supprime (« la position suffit »). Je ne retire pas une information sans que tu l'aies
    vue partir. Tu les gardes ?
  - **n°11** — le **pouce en pilule ne concerne que les curseurs VERTICAUX**. Les horizontaux
    gardent leur remplissage, mais **il n'est plus bleu**. Leur pilule exigerait de refaire la
    piste en composant des `div` : changement de mécanisme, pas d'habillage.
  - **n°8** — les **hypothèses non mesurables**, appliquées et listées : toute la colonne
    claire, les états de **survol** (Procreate est tactile, il n'en a aucun), les quatre
    familles d'état, les ombres.
- **PIÈGE** : ⚠️ **le coût compositeur du flou** — la T9 double le rayon du flou d'arrière-plan
  (14/16 → **30 px**) et lui ajoute une saturation, **sur douze surfaces**. Notre ticker n'est
  pas touché (mesuré à 8 000 traits : **0,1 ms médian par frame de tracé, panneau ouvert comme
  fermé**), mais ce coût-là est payé par le **compositeur du navigateur**, que le harnais de
  banc **ne sait pas mesurer**. **C'est le risque n°2 de la vague, et il se juge sur ta
  machine** : ouvre un panneau et dessine dessous.

---

### Non livré dans cette vague

| Ce qui manque | La raison, chiffrée quand elle l'est |
|---|---|
| **i18n / seconde langue** | **~400 chaînes**, infrastructure **inexistante** (`lang="fr"` en dur, aucun catalogue, aucun `t()`), et absente du périmètre officiel de la vague. Le cadrage annonçait « l'infrastructure seule » ; le plan l'a retirée. **Question n°17 : tu veux l'anglais, ou le français suffit à la V1 ?** |
| **Les 44 icônes du livrable design** | Dessinées et spécifiées, **non posées** — passe dédiée dès que ta liste de reprises arrive (question n°2) |
| **Les 3 déplacements de structure A / D / E** | Recommandés et chiffrés par le livrable, non faits : ils touchent ce que tu peux faire, pas ce que tu vois (question n°5) |
| **Display P3** | Demande une chaîne colorimétrique de bout en bout (contexte WebGL, textures, sélecteur, export). C'est un sujet de vague **couleur**, pas de vague polish. **À reventiler.** |
| **Budget GPU réglable** | Non fait **volontairement** : les budgets sont adaptatifs et automatiques ; les exposer, c'est t'offrir de casser la sensation. Sur demande explicite seulement |
| **Feedback Sounds · Tap Assistance · Single Touch Companion** | Nommés au handbook §3. Faible valeur au pointeur ; le Companion est une fenêtre flottante entière (une tranche à lui seul) et tu n'as pas d'écran tactile pour le gater |
| **L'accessibilité du DESSIN** | Un canvas WebGL est **opaque** à un lecteur d'écran : il n'y a pas d'arbre d'accessibilité du dessin, et cette vague n'en fabrique pas. Ce qui est livré porte sur le **chrome**. Trous nommés qui restent : les secteurs du QuickMenu n'ont pas de nom accessible ; les poignées de transformation et le curseur de gomme sont dessinés **dans le canvas** |
| **Le déménagement de la courbe de pression globale** vers les Préférences | Annoncé à l'arbitrage n°6 du cadrage, **non fait** : le modèle `Prefs` compte 10 champs et n'en contient aucune trace. La courbe reste dans le Studio, onglet « Toutes » |
| **La persistance du verrou d'épaisseur** | Annoncée à l'arbitrage n°7 du cadrage, **non faite** : aucune clef ne le porte (vérifié sur les 28 clefs `encre-*`). Il ne survit toujours pas au rechargement |
| **L'horizon de prédiction remonté aux Préférences** | Annoncé à l'arbitrage n°8, **non fait** — il reste sur sa clef `encre-prediction-v1` |
| **Les gestes non produisibles présentés en rangées grisées** | Le cadrage (arbitrage n°5) promettait des **rangées grisées avec leur raison** ; le panneau livre à la place **un paragraphe de note** en bas de la section Gestes qui les nomme (double-tap et pression du Apple Pencil, survol du stylet, compagnon à un doigt) et dit pourquoi. Même information, autre forme |
| **Menu Copier/Coller flottant (balayage 3 doigts vers le bas)** | Rangé en **vague 6** par le comparatif, pas ici |
| **QuickMenu à profils multiples** | Hors périmètre officiel de la vague 10 (le QuickMenu lui-même est livré en 4.10) |
| **Project Canvas / second écran · hover, squeeze, barrel roll Apple Pencil** | Matériel Apple, pas d'équivalent web fiable |
| **Un onboarding / tutoriel guidé** | Le panneau `?` existe ; un parcours guidé est un chantier de produit, pas du polish |

**Deux réserves techniques à connaître avant de tester**, pour ne pas les prendre pour des bugs :
un **résidu d'annulation à ±255** subsiste dans la famille des tranches 14/27 (hérité, non
introduit par cette vague) ; et **l'ordre du flux translucide dans le film** du rejeu peut
diverger de l'ordre rendu à l'écran sur un document dont les traits ont été découpés — jamais
dans l'état rendu ensuite (les empreintes après rejeu sont identiques).

---


---

