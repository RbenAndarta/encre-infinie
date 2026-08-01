# Vague 10 — Thème Procreate & polish : plan de tranches

> **RÉÉCRITURE MESURÉE DU 2026-08-01**, sur `vague10-theme` (chaînée sur
> `vague9-adjustments`, tip `fc275f9`). Ce fichier existait depuis `cc9eb27`
> (« Cadrages d'avance : plans des vagues 8, 9 et 10 ») ; ses chiffres et ses
> numéros de ligne avaient été relevés sur `vague6-selections`, et son propre §5
> prévenait : « re-mesurer au démarrage de la vague, jamais partir de ces
> chiffres ». C'est fait. Les vagues 7, 8 et 9 ont livré entre-temps 14 modules
> et ~11 000 lignes ; **trois faits porteurs de l'ancienne version sont
> désormais FAUX** et sont corrigés au §0.0. Ce qui restait juste est conservé,
> y compris ses arbitrages (les trois familles de couleurs, la séparation
> refactor/comportement, le QuickMenu non miroité).
>
> **Régime marathon** (décision Reda 2026-07-29) : loop autonome, aucun arrêt de
> tranche pour test manuel, gate GLOBAL en fin de marathon. Le filet technique
> par tranche reste ENTIER : `docs/protocole-modif.md` (auto-checklist §2),
> `hot-path-guard` BLOQUANT avant chaque commit, banc mesuré A/B au stash, UN
> commit par tranche. **Rien ne touche `main` sans le feu vert ressenti.**
>
> Dossier de gate : `docs/tests-vague10.md`.
>
> Périmètre-source : `docs/plan-vagues.md` § Vague 10 (l.115 — le périmètre
> OFFICIEL) + son § Hors périmètre ; `docs/procreate-handbook/interface-gestures.md`
> (les 8 sous-sections) ; `docs/procreate-handbook/actions.md` (§4 Canvas
> Information, §7 Video, §8 Preferences) ; `docs/comparatif-procreate.md` (les
> rangées `| 10 |` de §1.1, §1.2, §1.6, §1.8 + §2bis) ; la règle UX de Reda ; et
> le code réel, relu ce jour.

---

## 0. L'inventaire d'écart, mesuré ce jour

### 0.0 Les trois faits que l'ancienne version tenait pour acquis et qui sont faux

| Ce que disait la version d'avance | Ce que dit le code aujourd'hui |
|---|---|
| « **La porte est libre** : `btn-actions` est le seul bouton désactivé que la vague 7 ne rallume pas » (§0.1) | **La porte est PRISE.** `index.html:2729` — `<button id="btn-actions" title="Actions — partager (export PNG / JPEG)">`, câblé par `exporter.ts:959` sur le popover `#actions` intitulé « Partager » (`index.html:2872`). La vague 7 a pris l'adresse Procreate de l'export, et elle a eu raison de le faire |
| « **Color Cards** : il reste la vue Cards à écrire » (§10.7) | **Livrées en 5.T6.** `palette.ts:898` (`vuePalettes: 'compact' \| 'cards'`), `palette.ts:2493` (le bouton de vue), `palette.ts:537` `nomApproximatif()` — une table de 12 secteurs de teinte, dont le commentaire annonce déjà « le pont d'accessibilité vers les Color Cards de la vague 10 ». Il reste **l'annonce** du nom au changement, pas les cartes |
| « **Time-lapse : hors périmètre de cette vague** » (§4) | **`docs/plan-vagues.md:115` le met DANS le périmètre**, nommément. L'argument de l'ancienne version (« l'historique ne survit pas au rechargement ») est JUSTE et reste vrai — mais il condamne une seule voie d'implémentation, pas la fonctionnalité. Voir §3, mur n°1 : **notre document est lui-même une chronologie**, ce qu'un document Procreate n'est pas |

### 0.1 Le thème : le squelette existe, la dette a grossi

`index.html:12-24` définit **9 jetons** (`--charbon`, `--charbon-plein`,
`--surface`, `--surface-haute`, `--texte`, `--texte-doux`, `--accent`, `--bord`,
`--rayon`), consommés **278 fois** (168 à la vague 6 : +65 % en trois vagues).

Restent en dur, mesuré ce jour :

| Où | Hex | `rgba()`/`rgb()` | Nature |
|---|---:|---:|---|
| `index.html` (feuille de style) | **65** (dont `#fff` × 37) | **49** | chrome — la dette de 10.2 |
| `src/brushstudio.ts` (graphe de pression, canvas-2D) | 7 sites | | chrome dessiné hors CSS |
| `src/palette.ts` (disque, roue, réticules, canvas-2D) | 6 sites | | chrome dessiné hors CSS |
| `src/ajust.ts` (courbes + histogramme, canvas-2D) | **6 sites** | | **dette NEUVE, vague 9** |
| `src/layers.ts:2098-2100` (damier de transparence, canvas-2D) | 2 sites | | chrome dessiné hors CSS |
| `src/main.ts` (outillage GPU, `0xRRGGBB`) | ~10 sites sur 27 | | ni chrome ni encre — voir §0.2 |
| `src/palette.ts` (`COULEURS`, 6 thèmes, fixtures d'auto-test) | ~84 | 9 | **encre et données — on n'y touche JAMAIS** |
| `src/ajust.ts` (8 presets de Gradient Map) | ~36 | | **données — idem** |

### 0.2 Trois familles de couleurs, pas deux — et c'est le cœur de la vague

Ce découpage vient de la version d'avance ; il est reconduit tel quel parce que
la relecture du code le confirme, et il commande la tranche 10.2.

| Famille | Exemples | Suit quoi ? |
|---|---|---|
| **1. Encre & données** | `COULEURS` (`palette.ts:22-27`), les 6 thèmes de canvas (`palette.ts:416`), les presets de Gradient Map (`ajust.ts:731`), les fixtures d'auto-test | **rien** — on n'y touche jamais. Y toucher, c'est repeindre le dessin de Reda |
| **2. Chrome** | barre haute, sidebar, popovers, Studio, panneau calques, panneau d'ajustements, Galerie, panneau Partager | le **thème d'INTERFACE** (10.3) |
| **3. Outillage dessiné SUR le canvas** | curseur de gomme, tracé du lasso, boîte et nœuds de transform, ligne de lame, guides | le **thème de CANVAS** — c'est posé sur le PAPIER, pas sur le chrome |

Famille 3, relevée site par site (couleurs GPU, hors de portée du CSS *et* de
`getComputedStyle` — ce sont des entiers passés à Pixi) :

| Site | Couleur | Rôle |
|---|---|---|
| `main.ts:2709`, `:2717` | `0x666666` | cercle du curseur de gomme |
| `main.ts:9460`, `:9528`, `:9553`, `:9556`, `:9559`, `:9592`, `:9617`, `:9625` | `0x2662d9` | tracé du lasso, chemin ouvert, cadre de sélection, guides d'accrochage |
| `main.ts:9637` | `0x2662d9` + `0xffffff` | **nœuds bleus d'échelle** |
| `main.ts:9639` | `XROT_GREEN` (`0x34c759`) + `0xffffff` | **nœud vert de rotation** |
| `main.ts:9640` | `XBOX_YELLOW` (`0xffcc00`) + `0xffffff` | nœud jaune de rotation de boîte |
| `main.ts:10587` | `0xd92662` | ligne de la lame |
| `guides.ts` ×6, `texte.ts` ×3 | | axes de symétrie, boîte de texte |

Deux conséquences, toutes deux structurantes :

1. **Le bleu, le vert et le jaune de la transform ne sont PAS thémables.** C'est
   une décision explicite de Reda (« Procreate fidèle », 3E). Ce qui doit
   s'adapter, c'est leur **liseré blanc** `0xffffff` et le **gris** `0x666666`
   du curseur de gomme.
2. **Ce n'est pas le mode clair qui les concerne, c'est le thème de CANVAS —
   livré à la vague 5.** Un curseur de gomme `0x666666` posé sur le papier
   Chalkboard (`#24352c`) est déjà presque invisible **aujourd'hui**, avant
   toute ligne de la vague 10. **Défaut PRÉ-EXISTANT**, à mesurer au banc en
   10.2 et à faire juger — pas à imputer à cette vague (leçon n°62 : un
   `git stash` du diff sépare le pré-existant de la régression).

Le cas limite qui prouve le piège : **`#f7f5f0` — la couleur du PAPIER — est
écrite TROIS fois dans la feuille de style du CHROME** : `index.html:30`
(`body`), `:1181` (le fond du damier de la rangée de calque) et `:1753`
(`#studio-pad`, le bloc d'essai du Brush Studio). Trois sites, une seule vérité,
et elle appartient au document (meta `background`), pas au CSS.

### 0.3 Le piège de vocabulaire : `encre-theme-v1` est DÉJÀ pris

`palette.ts:47` — `const LS_THEME = 'encre-theme-v1'` est le **thème de
CANVAS** de la 5.T8 : six thèmes EP (Whiteboard `#f7f5f0`, Carbon `#16161a`,
Chill `#eaf1f6`, Warm `#f7efe2`, Chalkboard `#24352c`, Blueprint `#10335c`),
dont **trois sont clairs**. Le fond réel reste persisté avec le DOCUMENT (meta
`background`) ; cette clé ne dit que quel thème a été choisi.

⚠️ **Le thème d'INTERFACE de la vague 10 ne doit ni réutiliser ce nom, ni cette
clé, ni ce vocabulaire dans l'UI.** C'est exactement le piège que le comparatif
signale pour `StrokeRec.locked` (§1.5, « leçon n°11 bis ») : deux choses
différentes sous le même mot, et la revue suivante confond les deux. Nom
proposé : **« apparence »** (`encre-apparence-v1`, onglet « Interface »,
libellés « Sombre / Clair »).

Fait qui commande 10.3 : **le chrome est charbon quel que soit le papier.** Un
canvas Whiteboard vit aujourd'hui sous une barre noire. La fonction
`luminance()` qui saurait le détecter existe déjà (`palette.ts:463`).

### 0.4 Les ancrages d'interface (mode gaucher)

**À gauche** : `#sidebar { left: 8px }` (`index.html:121`), `#hint`, `#debug`.
**À droite** : `#brosses`, `#calques`, `#palette`, `#aide-fermer`.
**Centrés, donc indifférents au miroir** : `#toast`, `#selection-bar`, `#aide`,
`#studio`, `#quickmenu`, `#loupe-hexa`, `#xform-angle`, `#galerie`.
**Et le cas que le seul `#sidebar` ne montre pas** : `#topbar` est
`left:0; right:0` avec **deux `.zone`** — édition à gauche, peinture à droite,
**10 boutons** au total. Un mode gaucher digne de ce nom **inverse aussi ces
deux zones** : c'est la moitié du travail, et c'est la définition même du
« 3 blocs » du handbook §1.

### 0.5 Les gestes réels — l'inventaire EST la matière de la tranche 10.5

Rien à deviner ; tout est lu dans `nav.ts`, `tools.ts`, `main.ts`.

| Geste | Site | Effet actuel |
|---|---|---|
| molette / pincement trackpad | `nav.ts:38-110` | zoom (profil « cran » ou ctrl) sinon pan |
| clic molette · Espace + glisser | `nav.ts:129-154` | pan |
| `R` tenu + glisser | `nav.ts:129` | rotation du canevas (T24) |
| ⌥ + clic | `main.ts` | pipette |
| 1 doigt | `nav.ts:620` | dessiner |
| 2 doigts glisser | `nav.ts:626` | pan + pincement 1:1 + torsion (rotation) |
| **tap bref 2 doigts** (< 350 ms) | `nav.ts:806-807` | **annuler** |
| **tap bref ≥ 3 doigts** | `nav.ts:808` | **rétablir** |
| **scrub 3 doigts** | `nav.ts:636`, `:475` | **vider le calque** (4.15) |
| clavier | `main.ts:15055` (un seul `keydown`) | `p b t h e v s` outils · `l c d k f q ? [ ] X` · flèches nudge · `1`-`6` |

⚠️ **Trouvaille : un tap à QUATRE doigts fait un RÉTABLIR aujourd'hui.**
`nav.ts:806-808` lit `if (tapMax === 2) undo() else redo()` — la branche `else`
attrape 3, 4 et 5 doigts. Le « tap 4 doigts = plein écran » du handbook §2 n'est
donc pas un ajout dans du vide : c'est un **arbitrage sur une dispatch
existante, dans le chemin chaud**. À traiter en 10.5, pas ailleurs.

Les deux constantes en dur que Procreate expose et pas nous :
`RAFALE_DELAI_MS = 350` (`tools.ts:555`) et sa période — le « Rapid Undo Delay »
du handbook §8, littéralement, et la seule rangée `| 10 |` du comparatif §1.1
qui soit chiffrable en une ligne.

### 0.6 Les coquilles d'accueil existent déjà, toutes les deux

- **Le registre de panneaux pleins** (`src/panneaux.ts`, vague 7.4) :
  `enregistrerPanneauPlein(fermer)` / `fermerPanneauxPleins()`, sans aucun
  import, donc sans cycle. Trois panneaux inscrits (aide, Studio, Galerie).
  **Un panneau de préférences s'y inscrit, il n'invente pas une seconde
  exclusion.**
- **Le popover à onglets** : `togglePopover()` (`tools.ts:536`) sert déjà
  `#actions`, `#ajust`, `#reperes`, `#guides`, `#palette`, `#sel-reglages`,
  `#sel-simplify`. Sept clients, un seul mécanisme.
- **Le panneau d'aide** (`src/aide.ts`, 77 lignes) donne la doctrine des quatre
  sorties exigée par la règle UX de Reda : la touche `?` (la même ouvre et
  ferme), Échap, un clic dehors, sa croix.

### 0.7 Les 27 clés de préférences, dispersées (16 à la vague 6)

`encre-pression-v1` · `encre-prediction-v1` · `encre-stabilisation-v1` ·
`encre-tilt-v1` · `encre-dynamics-v1` · `encre-colordyn-v1` ·
`encre-effilage-v1` · `encre-presets-v1` · `encre-quickmenu-v1` ·
`encre-theme-v1` · `encre-palette-v1` · `encre-palettes-v2` ·
`encre-couleur-history-v1` · `encre-couleur-secondary-v1` ·
`encre-couleur-ui-v1` · `encre-couleur-fenetre-v1` · `encre-accroche-traits-v1` ·
`encre-magnetisme-v1` · `encre-gomme-portee-v1` · `encre-selmode-v1` ·
`encre-selreglages-v1` · `encre-simplify-v1` · `encre-xformmode-v1` ·
`encre-galerie` · `encre-sauvegarde` · `encre-avant-bascule` ·
`encre-infinie` (IndexedDB, le document).

Deux réglages se déclarent eux-mêmes orphelins, dans leur propre code :
`predict.ts` (« GLOBAL et non par brosse […] un réglage d'ENTRÉE, comme la
courbe de pression globale de la 4.4 ») et `brushstudio.ts` (l'onglet « Toutes »
porte l'astuce « **Procreate : Préférences**, 6 poignées »). Et
`docs/tests-vague4.md:40` l'écrivait déjà : « courbe globale logée au Studio **en
attendant les Préférences** ».

### 0.8 L'accessibilité, mesurée

**5 attributs `aria-` dans `index.html`** (4 × `aria-pressed`, 1 × `aria-label`)
et **3 dans `src/`**. **Zéro `role`**, **zéro `aria-live`**, zéro `alt`.
En face : **122 attributs `title=`** — utiles à la souris, muets pour un lecteur
d'écran et pour le clavier. **92 `font-size` en `px`, zéro en `rem`.**
**178 appels à `toast()`**, tous par **un seul point de branchement**
(`main.ts:3229`).

Bonne nouvelle mesurée et à ne pas re-payer : **toutes les icônes de la barre
sont des SVG `stroke="currentColor"`** — elles suivront un changement de thème
gratuitement.

### 0.9 Le time-lapse : ce qui existe, et ce qui n'existe pas

| Brique | État |
|---|---|
| `MediaRecorder`, `captureStream`, `webm`, `VideoEncoder` | **0 occurrence** dans `src/` et `index.html` |
| Moteur de capture de frame hors écran | ✅ **écrit et éprouvé** (vague 7) : `exporter.ts` pose la caméra sur un cadre arbitraire, `drainer(budgetMs)` cuit tout le différé, `stack.compose(cam)`, `extract.canvas({target, frame, resolution})`, puis restaure TOUT (`finally`, `exporter.ts:588`) |
| Chronologie du document | ✅ `StrokeRec.id` = index de `strokes[]` = **ordre de création**, persisté ; `order` découplé mais initialisé à `id` |
| Horodatage des traits | ⬜ **aucun** — `types.ts:59` (`StrokeRec`) ne porte pas de date |
| Historique rejouable | 🔶 `history.ts` = 28 types d'op, **en MÉMOIRE seule**, vidé à chaque rechargement, et **ne contient rien de ce qui a été chargé depuis IndexedDB** |
| Journal d'événements persistant (le `Record Events` d'EP) | ⬜ rangé en vague 7 par le comparatif §1.10, non écrit |

---

## 1. Les tranches

Neuf tranches et non sept, et la raison est écrite : **T7 (Canvas Information)
et T9 (passe design) ne se replient sur rien.** T9 est le CRITÈRE DE GATE de la
vague — la replier dans une autre, c'est la faire juger en même temps que le
diff qui l'a produite.

| # | Tranche | Livrables concrets | Effort | Dépend de |
|---|---|---|---|---|
| **T1** | **Le hub Actions à onglets + `src/prefs.ts`** | `#actions` devient un popover à onglets — **deux onglets livrés en T1 : Partager · Préférences** (« Information » est créé en **T7**, avec son contenu : un onglet qui n'affiche rien est un état sans contenu) ; `src/prefs.ts` = UN modèle, UNE clé `encre-prefs-v1`, lecture défensive champ par champ + garde `Required<Prefs>` (leçon n°80) ; **un seul locataire pilote : le Rapid Undo Delay** (350 ms lu au lieu d'être en dur) — plus le **plancher de première répétition** que ce locataire a fait apparaître (§2, T1) | **M** | — |
| **T2** | **Jetons de thème** | ~114 littéraux de chrome de `index.html` portés sur des jetons nommés (`--sur-accent`, `--danger`, `--avertissement`, `--voile`, `--ombre`, `--papier`) ; les **21 sites canvas-2D** lus par `getComputedStyle` au montage **+ invalidation** ; zéro pixel de différence | **M** | T1 (pour l'invalidation au changement) |
| **T3** | **Mode clair** | Apparence à 4 états — **Auto · Sombre · Clair · Suivre le canvas** ; `--accent` devient un jeton PAR thème ; damier de transparence re-teinté ou assumé chiffré ; contraste WCAG AA vérifié au banc, pas à l'œil | **M** | T2 |
| **T4** | **Mode gaucher + réglages d'interface** | `data-main="gauche\|droite"` sur `<html>` ; les 7 ancrages passent par `--bord-primaire`/`--bord-secondaire` ; **les deux `.zone` de `#topbar` s'inversent** (`order` flex, aucune réécriture de HTML) ; hauteur et position verticale de la sidebar ; taille de barre d'outils | **M** | T2 |
| **T5** | **Gestes configurables + détection de conflits** | `src/gestes.ts` : table déclarative des 10 gestes réels, **résolue au montage en entiers de module** ; onglet « Gestes » avec toggle, réassignation, **avertissement de conflit** (handbook §2 : icônes jaunes, pas de doublon d'assignation) ; le seuil de tap (350 ms) et le Rapid Undo Delay le rejoignent ; **arbitrage du tap 4 doigts** (§0.5) ; rangées GRISÉES qui disent *pourquoi* pour les gestes que le code ne sait pas produire | **L** | T1 |
| **T6** | **Accessibilité** | `role` + `aria-label` sur les 10 boutons de barre et les 6 contrôles de sidebar (copie des `title=`, pas une rédaction) ; `aria-pressed` sur TOUTES les bascules ; `role="dialog"`+`aria-modal` sur les panneaux pleins ; **`aria-live="polite"` sur `toast()` — 178 appels, 1 point de branchement** ; **annonce du nom de la couleur active au changement** (`nomApproximatif()` existe) ; Dynamic Type (`--echelle-texte`, 92 `font-size` en `rem`) | **M** | T2 (jetons), T1 (onglet) |
| **T7** | **Canvas Information + plein écran + à-propos** | Onglet « Information » : traits (vivants / effacés, l'hypothèse DITE), calques, groupes, **étendue de l'encre en unités monde + équivalence m² / A4**, nom et dates du document (`galerie.ts:61` `DocEntree` les porte déjà), version (`version.d.ts`), bouton « copier le diagnostic » ; **plein écran** = masquer tout le chrome, avec indicateur de coin et sortie (Échap + raccourci), assignable en T5 | **M** | T1, T5 (l'assignation) |
| **T8** | **Rejeu vidéo WebM** | Onglet « Vidéo » ; **rejeu depuis le DOCUMENT** (§3, mur n°1), pas depuis l'historique ; construction incrémentale d'un champ de chunks vide → capture toutes les *M* traits → `captureStream().requestFrame()` → `MediaRecorder` → `.webm` ; cadrage, durée cible, résolution ; **aperçu avant export** ; refus chiffré si le document est trop lourd | **L** | T1, et le moteur de capture de `exporter.ts` |
| **T9** | **Passe design Procreate — LE CRITÈRE DE GATE** | Métriques, espacements, rayons, ombres et typographie alignés sur les captures du handbook (référence locale hors dépôt), **panneau couleur d'abord** (nommé par Reda) ; passe d'icônes SVG **originales** (métaphores et proportions Procreate, dessin à nous) ; comparaison côte à côte livrée dans `docs/tests-vague10.md` | **M-L** | T2, T3, T4 |

### Pourquoi cet ordre

1. **T1 d'abord** : neuf vagues ont posé des réglages là où ils tombaient (27
   clés). Le panneau doit exister avant qu'on décide quoi y mettre, sinon il est
   dessiné autour du premier locataire arrivé. Il embarque **un** locataire, le
   plus petit possible, pour prouver la plomberie de bout en bout — modèle →
   panneau → consommateur → persistance → défaut.
2. **T2 avant T3** : un mode clair posé sur 114 couleurs en dur n'est clair qu'à
   moitié, et le défaut apparaît exactement là où on ne l'a pas cherché.
   Séparer le **refactor** (prouvable au pixel, diff = 0) du **changement de
   comportement** (jugeable à l'œil) rend les deux vérifiables. C'est la famille
   récidiviste « portée CSS » du bilan de garde de la vague 5.
3. **T4 après T3** : le miroir gaucher touche les mêmes sélecteurs. Les faire
   ensemble donnerait un diff où plus rien ne se prouve isolément.
4. **T5 en cinquième et pas en premier** : c'est la seule tranche de la vague
   qui entre dans le chemin pointeur→pixel. Elle mérite un arbre propre et une
   garde qui n'a rien d'autre à regarder.
5. **T8 tard mais pas dernière** : elle ne dépend d'aucune autre sauf du hub, et
   c'est la plus grosse. La mettre après T7 lui laisse un arbre stabilisé ; la
   mettre avant T9 permet à la passe design de couvrir aussi son onglet.
6. **T9 en dernier, obligatoirement** : elle inventorie ce que les huit
   précédentes ont laissé. La faire tôt, c'est la refaire.

---

## 2. Le détail, tranche par tranche

### T1 — Le hub Actions à onglets et le modèle unique de préférences

**La correction structurante.** La version d'avance comptait sur un bouton libre ;
il ne l'est plus. Mais **Procreate n'a qu'une clé à molette**, et son menu
Actions EST un hub à onglets : Add · Canvas · Share · Video · Prefs · Help
(`actions.md` §2). Notre `#actions` porte aujourd'hui **un** de ces onglets
(Share) sans le dire. La tranche ne prend donc pas une porte, elle **finit
celle qui existe** — et c'est plus fidèle que ce qui était prévu.

Onglets livrés en T1 : **Partager** (l'existant, déplacé sous un onglet, zéro
changement de comportement) · **Préférences**. « Information » arrive en T7,
« Vidéo » en T8, « Aide » pointera sur `aide.ts`.

> **Correction portée à l'écriture de la tranche (2026-08-01).** Ce paragraphe
> annonçait TROIS onglets, le troisième étant « Information » en coquille vide.
> Il en a DEUX. Un onglet qui n'affiche rien est un état sans contenu : il
> promet une vue et n'en rend aucune, ce qui est la leçon n°64 en petit (un
> contrôle dont on ne peut pas savoir s'il est vide ou cassé). La T7 écrira
> l'onglet avec ce qu'il montre. Le reste du paragraphe est livré tel quel.
>
> **Second écart, sur le locataire pilote.** Le Rapid Undo Delay n'a pas pu être
> un simple déménagement de constante : le rendre réglable a révélé un défaut
> du mécanisme (`setInterval` livre sa première répétition une période APRÈS
> l'amorçage, donc à réglage bas elle tombait dans la durée d'un tap et un appui
> bref annulait DEUX fois). La T1 livre donc aussi un **plancher de première
> répétition** (200 ms, `prefs.ts`), neutre au réglage d'usine — `350 + 75 = 425`
> est déjà au-dessus. C'est le genre de chose qu'une tranche pilote est là pour
> trouver : le plus petit locataire possible a quand même trouvé un bug.

**`src/prefs.ts`** : UN modèle, UNE clé `encre-prefs-v1`, lecture défensive
champ par champ avec défaut NOMMÉ, marque de saleté, écriture aux points de
REPOS. La structure est gardée aux DEUX étages de la leçon n°80 : au TYPE
(`Required<Prefs>` — un frère ajouté au type sans être listé NE COMPILE PAS) et
à l'EXÉCUTION (un balayage qui **nomme** le champ manquant et applique la valeur
d'usine sans jeter l'enregistrement).

**Locataire pilote : le Rapid Undo Delay** (`tools.ts:555`).

**Ce qui NE bouge PAS, délibérément.** Aucune des 27 clés existantes n'est
migrée, renommée ni fusionnée. **Inventer un modèle et migrer 27 clés dans le
même diff, c'est rejouer la leçon n°36** — celle qui a coûté un trait à Reda.
Le hub adoptera les orphelins plus tard, **par leur API**, sans toucher aux
données.

**Neutre.** Panneau fermé = un booléen. Rapid Undo Delay au défaut 350 = la
rafale d'aujourd'hui, bit pour bit.

---

### T2 — Jetons de thème : solder la dette des couleurs de chrome

**Preuve exigée : A/B AU PIXEL, diff = 0.** Capture des 8 zones (barre haute,
sidebar, popover brosses, panneau calques, sélecteur couleur, Studio, panneau
Partager, panneau Ajustements) avant et après. C'est un refactor : si un pixel
bouge, la tranche a échoué.

**Le mur, et c'est lui le vrai coût du mode clair.** Les couleurs écrites en
JavaScript pour un `<canvas>` 2D **ne sont pas du CSS** : `var(--)` n'y résout
pas. **21 sites** relevés (§0.1), dont 6 tout neufs en `ajust.ts`. Ils exigent
une lecture de `getComputedStyle` au montage **et une invalidation au changement
de thème**. Sans l'invalidation, changer de thème laisse un réticule noir sur
fond sombre — l'exact défaut que T3 est censée corriger. ~~**À câbler ici, pas
en T3**, où personne ne le chercherait.~~

> **REPORT DÉCIDÉ À L'ÉCRITURE DE LA T2 (2026-08-01) — la phrase barrée
> ci-dessus ne vaut plus.** Les 21 sites n'ont PAS été traités en T2, et le
> report est délibéré : ce mécanisme n'existe que pour réagir à un changement de
> thème qui n'existe pas avant la T3. Écrit en T2, il serait **inexerçable** —
> aucun banc ne pourrait le faire mordre, aucune contre-preuve ne pourrait le
> voir échouer. C'est la définition d'un chemin de repli jamais exercé, donc
> d'un bug en attente (leçons n°58 et n°82), et le protocole interdit de livrer
> une garde qu'on n'a pas vue dire « défaut ».
>
> **Ce que la T2 a livré à la place : la certitude que le report est traçable.**
> Les 21 sites sont inscrits comme **prérequis BLOQUANT** dans les murs de la
> T3 ci-dessous — c'est-à-dire dans la liste que la T3 lira, et non seulement
> ici, dans la section d'une tranche déjà close. La crainte que la phrase barrée
> exprimait était juste ; elle se traite par l'endroit où l'exigence est écrite,
> pas par du code prématuré.

**Décision à écrire dans le commit.** Les ~84 hexadécimaux de `palette.ts` et
les ~36 d'`ajust.ts` qui sont des `COULEURS`, des thèmes de canvas, des presets
de Gradient Map ou des fixtures d'auto-test **ne sont pas touchés** — sinon la
prochaine relecture les prendra pour de la dette oubliée.

---

### T3 — Mode clair

Quatre états explicites : **Auto** (`prefers-color-scheme` — 0 occurrence
aujourd'hui) · **Sombre** · **Clair** · **Suivre le canvas**
(`luminance(theme.fond)`, `palette.ts:463`).

**Le défaut est Sombre, pas Auto**, et c'est argumenté : Sombre est l'état
validé par Reda depuis l'étape 1. Si le défaut était Auto, un
`prefers-color-scheme: light` sur son Mac ferait basculer toute son interface au
premier chargement après la mise à jour — un changement qu'il n'a pas demandé,
posé par une tranche censée être neutre. **Auto est un choix, pas un défaut.**

**⛔ PRÉREQUIS BLOQUANT, hérité de la T2 : les 21 sites canvas-2D.** La T2 a
porté les 105 littéraux de `index.html` sur 46 jetons, mais `var(--)` ne résout
PAS dans un contexte `<canvas>` 2D. **Vingt et un sites dessinent donc encore du
chrome en couleurs figées** — `brushstudio.ts` 7 (grille et poignées du graphe
de pression), `palette.ts` 6 (disque, roue, réticules), `ajust.ts` 6 (courbes,
histogramme, nœuds), `layers.ts` 2 (damier de la vignette). Ils exigent une
lecture de `getComputedStyle` **au montage** ET une **invalidation au changement
de thème**.

Ce n'est pas une option de la T3, c'est sa condition d'existence : sans cette
plomberie, basculer en clair laisse un réticule noir sur fond sombre et un
graphe de pression illisible — la bascule livrerait le défaut qu'elle prétend
corriger. **La T3 ne peut pas être déclarée finie tant que les 21 sites ne
suivent pas le thème**, et sa contre-preuve est immédiate une fois la bascule
écrite : basculer, capturer le graphe et la roue, les couleurs doivent avoir
changé. C'est précisément parce que cette contre-preuve n'existait pas en T2 que
le câblage y a été refusé (voir l'encadré de report en §T2).

Les autres murs : le **damier de transparence** (`layers.ts:2098-2100` — l'un
des 21, et le seul dont une moitié soit déjà tokenisée côté CSS) est en couleurs
fixes, le re-teinter ou l'assumer, chiffré avant de promettre ; l'**accent**
`#2f6ee0` tient le contraste sur charbon, pas sur blanc pur — donc `--accent`
devient **un jeton par thème** ; les SVG `currentColor` suivent gratuitement ;
et les **trois bleus du projet**, relevés en T2 (`#2f6ee0` chrome, `0x2662d9`
outillage GPU sur 12 sites, `#0a84ff` nœud tenu des courbes), restent tels quels
— leurs valeurs sont une question de design pour la T9, pas de bascule.

---

### T4 — Mode gaucher et réglages d'interface

**Deux pièges à écrire dans le diff, tous deux hérités de la version d'avance et
tous deux confirmés par la relecture :**

1. **`encre-couleur-fenetre-v1`** (`palette.ts:42`) persiste des coordonnées
   ABSOLUES de la fenêtre couleur détachable. Passer en gaucher **ne doit pas
   téléporter une fenêtre que l'utilisateur a posée à la main**. *Décision : le
   miroir déplace les ancrages par DÉFAUT, jamais une position choisie.*
2. **`encre-quickmenu-v1`** persiste les 6 secteurs **par index**. Miroiter les
   secteurs changerait ce que fait un geste appris par la main. *Décision : on ne
   miroite PAS le QuickMenu* — il s'ouvre au curseur, il est déjà symétrique par
   construction. À écrire, sinon c'est un bug silencieux.

---

### T5 — Gestes configurables et détection de conflits

**Le mur, et il est structurel.** Les gestes tactiles vivent dans le chemin
pointeur→pixel : le bloc `nav.ts:583-810` s'exécute à chaque `pointermove`,
jusqu'à ~240 fois par seconde en phase à trois doigts. **Une table indirectée ne
doit ajouter ni allocation ni recherche par événement.**

Contrainte de conception, à respecter dans le diff : la table est **résolue au
montage** en quelques entiers de module (`gesteUndo = 2`, `gesteRedo = 3`,
`gestePleinEcran = 4`…), relus en O(1) dans le gestionnaire. Changer une
assignation re-résout la table **une fois**, hors geste. C'est la doctrine
d'`order.ts` : contrat de point fixe, résolution hors chemin chaud. La garde
`hot-path-guard` doit voir ça, pas une `Map.get()` par événement.

**Le second mur, et il touche la règle UX.** Procreate propose des gestes que
notre code ne sait pas produire : swipe 3 doigts vers le bas (menu Copy/Paste),
hover Apple Pencil, Single Touch Companion, pinch-to-merge du panneau calques.
**La table ne liste que les gestes que le code sait produire** ; les autres
apparaissent en rangées GRISÉES qui disent *pourquoi* (« demande un écran
tactile », « matériel Apple », « hors périmètre »). Un panneau de configuration
qui promet un geste inexistant, c'est **la leçon n°64 transposée** : l'utilisateur
essaie, rien ne se passe, et il ne peut pas savoir si c'est cassé ou absent.

**Divergence à consigner.** Le juge n'a pas d'écran tactile — les gestes à 2, 3
et 4 doigts ne se gatent pas chez lui (même situation que le Quick Pinch to Fit
de la 4.12a). L'onglet doit donc être pleinement utilisable **au clavier et à la
souris**, et les rangées tactiles s'annoncer comme non vérifiables ici.
`docs/tests-tablette.md` reçoit la liste.

---

### T6 — Accessibilité

**Le mur honnête, à écrire et à ne pas maquiller.** Un canvas WebGL est
**opaque** au lecteur d'écran. Il n'y a pas d'arbre d'accessibilité du dessin, et
il n'y en aura pas dans cette vague. **L'accessibilité livrée ici porte sur le
CHROME.** Le dire ; ne pas le promettre.

Le meilleur rapport parité/effort de la vague est ici : `aria-live="polite"` sur
`toast()` = **178 messages rendus audibles par un seul point de branchement**.

**Color Cards : déjà livrées** (§0.0). Ce qui reste est l'**annonce** — les
« Color Description Notifications » du handbook §3, c'est-à-dire
`toast(nomApproximatif(hex))` au changement de couleur active, sous réglage.

Nommés, NON faits, avec leur raison : **Feedback Sounds** (handbook [DIRECT],
faible priorité), **Tap Assistance** ([DIFFICILE], peu pertinent au pointeur),
**Single Touch Companion** ([ADAPTÉ], mais c'est une fenêtre flottante entière).

---

### T7 — Canvas Information, plein écran, à-propos

**Ce que « Dimensions » veut dire sur un canvas INFINI.** Le handbook
(`actions.md` §4) affiche largeur/hauteur en pixels et en unités physiques via
le DPI. Nous n'avons ni bord ni DPI. La transposition honnête est celle
qu'Endless Paper a choisie (comparatif §1.8, rangée « onglet Information ») :
**l'étendue de l'ENCRE** (bbox du document en unités monde, prouvée sur
`strokes[]` et jamais sur le champ de chunks — leçon n°48) plus une
**équivalence de surface** en m² et en feuilles A4. Le reste de la section
Statistics se transpose directement : Total strokes, Layers used, dates.

**Un chiffre affiché DIT ses hypothèses** (leçon n°78) : « 12 400 traits » sans
dire s'il compte les effacés est un piège. Deux nombres, deux libellés.

`__encre.state()` et `perf()` restent des outils de **développeur** — l'onglet
utilisateur n'est pas leur vitrine.

**Plein écran** : masquer tout le chrome **est un état**, donc il lui faut un
indicateur (le coin haut-gauche, comme Procreate) et une sortie évidente
(Échap + un raccourci, puisque le juge n'a pas d'écran tactile). Le tap 4
doigts s'y branche via la table de T5.

---

### T8 — Rejeu vidéo WebM

Voir §3, mur n°1 pour la démonstration. Résumé de la conception :

**On ne rejoue PAS l'historique — on rejoue le DOCUMENT.** `strokes[]` est
ordonné par création (`id`) et persisté ; c'est une chronologie complète, y
compris des sessions précédentes. On construit un champ de chunks VIDE et on y
ajoute les traits par tranches de *M*, en capturant une frame à chaque palier.
Coût total de tessellation = **O(N), soit exactement le coût d'un chargement de
document**, et non O(N²).

**Zéro impact sur le chemin pointeur→pixel** : rien n'est enregistré pendant que
Reda dessine. Le rejeu est un chantier hors frame, lancé à la demande depuis
l'onglet Vidéo, budgété comme l'export de la vague 7.

Encodage : `HTMLCanvasElement.captureStream()` + `track.requestFrame()` +
`MediaRecorder` → `.webm`. **Aucune dépendance nouvelle.**

**Les divergences avec Procreate, à écrire dans l'UI et pas seulement ici** :
un trait déplacé ou transformé plus tard apparaît **déjà à sa place finale** ;
un trait recoloré apparaît **déjà de sa couleur finale** ; un trait supprimé
n'apparaît **jamais** ; les réglages de calque (visibilité, blend, opacité,
flou) sont **à leur état final**. Ce n'est pas un enregistrement du passé, c'est
**une reconstruction de la construction** — et le libellé de l'onglet doit le
dire.

---

### T9 — Passe design Procreate (le critère de gate)

> **Exigence de cap de Reda (2026-07-30, pendant la vague 6), à traiter comme le
> CRITÈRE DE GATE de cette vague** : « je voulais que ça ressemble quasiment à
> l'interface de Procreate — là pour l'instant c'est pas le cas ».

Deux points qu'il a nommés lui-même :

1. **Le panneau couleur** : la structure est Procreate (5 onglets, Disque par
   défaut) mais le RENDU visuel ne l'est pas encore — métriques, espacements,
   styles de panneau à aligner sur les captures du handbook (référence locale
   hors dépôt), **comparaison côte à côte livrée au gate**.
2. **Les icônes** : les fichiers de Procreate (Savage) et les SF Symbols (Apple)
   sont PROTÉGÉS — la licence SF ne couvre que les apps des plateformes Apple,
   pas une web app. **La voie : des SVG ORIGINAUX** reprenant métaphores,
   proportions et épaisseur de trait, en partant d'un jeu MIT au style proche
   (Lucide / Phosphor / Tabler) ajusté. Les métaphores ne sont pas protégeables,
   le dessin exact l'est. **Règle absolue du projet : jamais une icône copiée.**

---

## 3. Les murs, chiffrés

### Mur n°1 — le time-lapse : l'historique ne peut PAS le fournir, le document si

C'est le mur de la vague, et il mérite d'être déroulé, parce que
`docs/plan-vagues.md:115` écrit « time-lapse WebM (**replay depuis
l'historique**) » — et cette phrase, prise au mot, décrit une chose
**impossible**.

**Pourquoi l'historique ne peut pas.** Trois faits, tous lus dans le code :

1. `history.ts` vit **en mémoire seule** et est vide à chaque chargement de
   page. Un document rouvert n'a aucun historique — donc aucun rejeu.
2. Même en session, la pile ne contient que des **deltas relatifs à l'état
   courant** (`{type:'add', id}` ne porte pas la géométrie ; `undo` est un
   re-swap, pas une opération inverse). Rejouer « en avant depuis rien »
   supposerait un état de départ VIDE, qui n'est vrai qu'au tout premier trait
   d'un document neuf.
3. Aucune op ne porte d'horodatage, et `StrokeRec` non plus (`types.ts:59`).
   **Il n'existe nulle part, dans ce projet, la moindre trace du TEMPS qu'un
   dessin a pris.**

Conclusion : « replay depuis l'historique » livrerait un rejeu **de la session
en cours uniquement**, **vide au rechargement**. C'est ce que l'ancienne version
de ce document a lu, et elle en a conclu — à juste titre sur ce point — que la
fonctionnalité n'était pas tenable telle qu'écrite.

**Pourquoi le document, lui, peut.** `StrokeRec.id` **est** l'ordre de création,
et il est persisté depuis toujours. Notre document n'est pas une image : c'est
une liste ordonnée de gestes. Procreate doit filmer parce qu'un raster n'a pas
de mémoire de sa construction ; **nous n'avons pas ce problème, nous avons
l'inverse**. Un rejeu « depuis l'origine » d'un canvas dessiné sur dix sessions
est possible chez nous et ne l'est pas chez eux.

**Ce que le document ne porte pas, et qu'il faut dire** :

| Ce que Procreate filme | Ce que notre rejeu montre |
|---|---|
| le trait au moment où il est déplacé | le trait **déjà à sa place finale** |
| la couleur avant l'ajustement | la couleur **finale** |
| un trait dessiné puis supprimé | **rien** (il n'est plus dans le document) |
| le blend/l'opacité d'un calque au fil du temps | **l'état final** |
| le temps réel (pauses, hésitations) | **une cadence constante** en traits/frame |

**Estimation honnête** : la construction incrémentale coûte O(N) — le coût d'un
chargement de document, déjà mesuré aux bancs `?seed=100000`. La capture coûte
une passe de composition + un `requestFrame` par image. Pour 100 000 traits et
900 images (30 s à 30 fps), c'est ~111 traits/image : **le coût dominant est la
tessellation, pas la capture**, et il est payé une seule fois. L'inconnue réelle
est l'encodeur : `MediaRecorder` est cadencé par le temps réel, et forcer 900
images d'affilée demandera soit une cadence pilotée, soit WebCodecs. **À
mesurer dans la tranche ; ne rien promettre avant.**

**Issue de repli, si la mesure condamne l'encodage** : livrer d'abord le
**rejeu à l'écran** (aperçu, scrubbing, boucle — le « Time-lapse Replay » du
handbook §7, qui est une fonctionnalité à part entière) et l'export vidéo
ensuite. Un rejeu qu'on regarde est déjà la moitié de la valeur, et il ne dépend
d'aucun encodeur.

**Second repli, explicitement REFUSÉ ici, avec sa raison** : enregistrer « à
partir de maintenant » avec `canvas.captureStream()` pendant que Reda dessine.
C'est le chemin le plus court, et c'est le seul qui **entre dans le chemin
pointeur→pixel** — l'encodage tourne pendant le geste, sur la machine plancher
8 Go, pour un budget de 8,33 ms/frame. Il filmerait en plus tous les
déplacements de caméra (sur un canvas infini, une vidéo qui tangue) et les
surcouches d'outil dessinées DANS le canvas. **La règle n°1 du projet tranche
seule.**

### Mur n°2 — les couleurs qui ne sont pas du CSS

**21 sites canvas-2D** (`brushstudio.ts` ×7, `palette.ts` ×6, `ajust.ts` ×6,
`layers.ts` ×2) où `var(--)` ne résout pas, et **~10 sites GPU** en
`0xRRGGBB` dans `main.ts` hors de portée du CSS *et* de `getComputedStyle`.
Traitement : lecture au montage + **invalidation** câblée en T2 ; les couleurs
GPU suivent le thème de **CANVAS**, pas d'interface, et le bleu/vert/jaune de la
transform sont **gelés** (décision Reda, 3E).

### Mur n°3 — un défaut PRÉ-EXISTANT qu'on va rencontrer et qu'il ne faut pas s'imputer

Curseur de gomme `0x666666` sur papier Chalkboard `#24352c` : quasi invisible
**aujourd'hui**, avant toute ligne de cette vague. À mesurer au banc en T2, à
prouver pré-existant par `git stash` du diff (leçon n°62), et à faire juger.

### Mur n°4 — les gestes sont dans le chemin chaud

`nav.ts:583-810`, jusqu'à ~240 événements/s à trois doigts. Rendre configurable
ce qui était en dur, c'est littéralement « ajouter une indirection dans la
boucle » — l'anti-pattern n°1 du `CLAUDE.md`. Parade écrite avant le code :
résolution au montage, entiers de module, O(1) par événement, zéro allocation.

### Mur n°5 — le tap 4 doigts n'est pas un ajout dans du vide

Il fait un **rétablir** aujourd'hui (`nav.ts:806-808`). Lui donner le plein
écran change une dispatch existante, dans le chemin chaud, sur un geste que le
juge ne peut pas tester. À arbitrer explicitement, pas à glisser.

### Mur n°6 — l'i18n ne tient pas dans cette vague en plus du reste

Chiffré ce jour : **122 `title=`** dans `index.html`, **34 `.textContent =`** et
**36 `.title =`** littéraux dans `src/`, **178 `toast(`**, plus les textes entre
balises. Ordre de grandeur : **~400 chaînes**, infrastructure **inexistante**
(`lang="fr"` en dur, aucun catalogue, aucun `t()`). Et ce que le comptage ne dit
pas : les pluriels, les unités françaises, et les **raccourcis dont les lettres
sont des mnémoniques françaises** (`c` = couleur, `t` = technical) qui ne
survivent pas à la traduction.

**L'i18n n'est PAS dans `docs/plan-vagues.md` § Vague 10** — elle vient des
rangées par ligne du comparatif. Le périmètre officiel contient le time-lapse,
qui est le plus gros morceau de la vague. **Les deux ne tiennent pas.**
*Recommandation : i18n hors vague, avec ses chiffres, décision à Reda.*

---

## 4. Les questions de gate — ce que seul Reda peut trancher

| # | Tranche | Question |
|---|---|---|
| 1 | T1 | **L'export devient un onglet du hub Actions.** C'est la structure Procreate, et ça change une habitude à un clic (aujourd'hui : clé à molette → panneau Partager ; demain : clé à molette → onglet Partager). D'accord ? |
| 2 | T3 | **Le thème par défaut reste Sombre** (ma reco, argumentée en T3) et pas Auto. Confirmé ? |
| 3 | T3 | **Thème d'interface et thème de canvas restent SÉPARÉS**, avec un état « Suivre le canvas » optionnel. Ou veux-tu qu'un canvas Whiteboard impose l'interface claire ? |
| 4 | T3 | La **valeur de l'accent en mode clair** : `#2f6ee0` ne passe pas le contraste sur blanc. Je propose une variante foncée par thème — à valider à l'œil, pas seulement au ratio WCAG |
| 5 | T4 | **Le mode gaucher inverse-t-il AUSSI les deux zones de la barre haute** (édition ↔ peinture) ? Ma reco : oui, sinon ce n'est qu'un déplacement de sidebar |
| 6 | T4 | Le côté **par défaut** reste la gauche (le défaut Procreate) ? |
| 7 | T5 | **Le tap 4 doigts** : plein écran (handbook) ou rétablir (comportement actuel) ? Et le tap à 5 doigts, qui fait rétablir aussi aujourd'hui ? |
| 8 | T5 | **Quels gestes sont ACTIFS par défaut** ? Ma reco : exactement ceux d'aujourd'hui, pour que la mise à jour ne change rien à ta main |
| 9 | T5 | Le **seuil de tap (350 ms)** doit-il être exposé, ou reste-t-il un réglage d'usine ? |
| 10 | T6 | **L'annonce du nom de couleur** au changement (« Bleu violet ») : par défaut ON ou OFF ? Un toast à chaque pastille peut être bavard |
| 11 | T7 | **Le compteur de traits** compte-t-il les effacés ? Ma reco : deux chiffres, deux libellés |
| 12 | T7 | **Le plein écran** doit-il masquer aussi le bandeau d'astuces et le HUD, ou seulement les trois blocs ? |
| 13 | T8 | **Le cadrage du rejeu** : fixe sur l'étendue du dessin (façon Procreate) ou caméra qui suit le trait en cours ? |
| 14 | T8 | **Les divergences assumées** (trait déplacé montré à sa place finale, trait supprimé jamais montré) sont-elles acceptables, ou faut-il renoncer et n'enregistrer que « à partir de maintenant » — sachant que ce second choix coûte le chemin chaud ? |
| 15 | T8 | **Durée et résolution par défaut** : 30 s / 1080p comme Procreate ? |
| 16 | T9 | Toute la tranche. C'est **ton** jugement : côte à côte avec les captures du handbook, panneau par panneau |
| 17 | — | **L'i18n reste-t-elle hors vague** (mur n°6) ? |

---

## 5. Ce qui ne sera PAS fait — le périmètre est un contrat

**Repris de `docs/plan-vagues.md` § Hors périmètre** (documenté, non visé) :
Wet Mix (fluides), grain « Moving », pointes-image raster complètes,
Materials / 3D painting, Animation, Scribble, widgets iPadOS, CMYK / ICC.

**Ajouté par la lecture de cette vague, avec la raison :**

- **i18n / seconde langue** — mur n°6 : ~400 chaînes, zéro infrastructure, et
  absente du périmètre officiel. Question de gate n°17.
- **Display P3** (comparatif §1.6, rangé en « 10 ») — demande une chaîne
  colorimétrique de bout en bout (contexte WebGL, textures, sélecteur, export).
  C'est une vague **couleur**, pas une vague polish. **À reventiler.**
- **Budget GPU réglable** (comparatif §1.2) — les budgets sont adaptatifs et
  automatiques. Les exposer, c'est offrir à l'utilisateur de casser la
  sensation. Seulement si Reda le demande nommément.
- **Project Canvas / second écran** — handbook [DIFFICILE], hors périmètre web.
- **Single Touch Gestures Companion** — c'est une fenêtre flottante entière avec
  ses cinq modes ; une tranche à elle seule, et le juge n'a pas d'écran tactile
  pour la gater.
- **Feedback Sounds**, **Tap Assistance** — nommés au handbook §3, faible valeur
  au pointeur.
- **Hover / squeeze / barrel roll Apple Pencil** — matériel Apple, pas
  d'équivalent web fiable.
- **Menu Copy/Paste flottant à 6 actions** (swipe 3 doigts bas) — le comparatif
  §1.1 le range en **vague 6**, pas ici.
- **QuickMenu profils multiples** (le QuickMenu lui-même est livré en 4.10) —
  hors périmètre officiel de la 10.
- **L'accessibilité du DESSIN** — un canvas WebGL est opaque au lecteur
  d'écran. Ce qui est livré en T6 porte sur le chrome, et le dossier de gate le
  dira en ces termes.
- **Un onboarding / tutoriel** — le panneau `?` existe et sera étendu ; un
  parcours guidé est un chantier de produit, pas du polish.

---

## 6. Contraintes transversales — elles valent pour les neuf tranches

1. **Zéro impact sur le chemin pointeur→pixel.** Le thème, les préférences,
   l'accessibilité et l'information sont du CSS et du DOM, hors frame. Le rejeu
   vidéo est un chantier **hors frame, budgété**, jamais un enregistreur qui
   tourne pendant le geste. **T5 est la seule tranche qui touche le chemin
   chaud** ; sa contrainte de résolution au montage est écrite avant le code.
2. **Chaque tranche est committable seule, avec le protocole ENTIER** :
   auto-checklist §2 remplie, `hot-path-guard` bloquant (relancé pour obtenir son
   verdict — il se met en veille sans le rendre), banc réel mesuré, un commit.
3. **Les sondes d'UI émettent des `PointerEvent`, JAMAIS `.click()`**
   (doctrine leçon n°70) : nos boutons sont câblés sur `pointerdown` avec
   `stopPropagation`, un `.click()` prouverait un chemin que l'utilisateur
   n'emprunte pas.
4. **Trio neutre A/B au bit à chaque tranche** : empreintes de `?seed=1`,
   `?seed=8000` et `?legacy=1` identiques aux références, **panneau fermé**.
   Et le temps 1 de la leçon n°75 : la sonde doit avoir été vue **dire
   « défaut »** avant de valoir comme preuve.
5. **Règle UX de Reda, sans négociation** : tout état a un indicateur ET une
   sortie. Elle mord ici plus qu'ailleurs — plein écran, mode gaucher, thème
   clair, rejeu en cours sont tous des états globaux.
6. **Un chiffre affiché nomme ses hypothèses** (leçon n°78). T7 en est faite
   presque entièrement.
7. **Jamais une icône copiée d'Apple ou de Savage.** SVG originaux, métaphores
   partagées, dessin à nous (T9).
8. **Ne jamais inventer ce que la source ne dit pas** (leçon n°82). Quand le
   handbook décrit un effet sans donner la règle, on livre le correctif chiffré
   **et on le pose comme question de gate** — on ne durcit pas en silence pour
   « se rapprocher ».
