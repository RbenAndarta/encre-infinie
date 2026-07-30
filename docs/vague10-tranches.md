# Vague 10 — Polish & préférences : plan de tranches

> **Régime marathon (décision Reda, 2026-07-29)** : la vague s'enchaîne en loop
> AUTONOME, comme les vagues 4 à 9. Pas d'arrêt pour test manuel entre les
> tranches — tous les tests ressentis de Reda sont regroupés dans le gate GLOBAL
> de fin de marathon (liste tenue dans `docs/tests-vague10.md`, à dérouler après
> `docs/tests-vague9.md`). Le filet technique par tranche reste ENTIER :
> `docs/protocole-modif.md` (auto-checklist §2), `hot-path-guard` BLOQUANT
> (relancer pour obtenir le verdict), banc mesuré A/B au stash, UN commit par
> tranche sur `vague10-polish` (branche chaînée sur `vague9-adjustments`).
> **Rien ne touche `main` avant le feu vert ressenti.**

Périmètre-source : `docs/prompts-reprise.md` § MARATHON rangée VAGUE 10 ;
`docs/plan-vagues.md` § vague 10 ; `docs/comparatif-procreate.md` §2 rangée 10 +
les 14 rangées `| 10 |` dispersées dans §1.1, §1.2, §1.6, §1.8 + §2bis ;
`docs/procreate-handbook/interface-gestures.md` (§1 Interface, §2 Gestures, §3
Accessibility) ; la règle UX de Reda ; et le code réel — `index.html` (toute la
feuille de style), `src/nav.ts`, `src/tools.ts`, `src/aide.ts`, `src/palette.ts`,
`src/predict.ts`, `src/pressure.ts`, `src/quickmenu.ts`. Ce fichier est l'état
d'avancement VIVANT de la vague : mettre à jour la colonne Statut à chaque
tranche committée.

**Particularité de cette vague, et elle commande l'ordre** : la vague 10 ne
livre presque aucune fonctionnalité neuve. Elle *héberge*. Neuf vagues ont posé
des réglages là où ils tombaient — 16 clés `localStorage`, une courbe globale
logée dans le Studio « en attendant les Préférences », un horizon de prédiction
qui se déclare lui-même global dans son propre commentaire. La vague 10 leur
construit une maison. **Donc l'architecture d'accueil d'abord, les
rapatriements ensuite** : l'inverse produirait un panneau dessiné autour du
premier locataire arrivé.

---

## 0. Ce qui EXISTE déjà (le point de départ réel, lu dans le code)

Chaque tranche part de là, pas d'une page blanche.

### 0.1 La porte est libre — et c'est la bonne

`index.html:1705` : `<button id="btn-actions" title="Actions — à venir" disabled>`
— icône clé à molette, déjà dessinée, déjà dans la barre haute. C'est **le seul
bouton désactivé de la barre que la vague 7 ne rallume pas** : son plan n'allume
que `btn-galerie` (`docs/vague7-tranches.md:85`), et `btn-ajust` revient à la
vague 9. Il est donc libre — et c'est exactement la porte que Procreate emprunte
pour ses préférences (handbook §1 : « Dark/Light Mode : Actions → Prefs → Light
Interface » ; « Position sidebar : Actions → Prefs → Right-hand interface »).

**Aucune UI nouvelle à inventer pour entrer.** La vague 10 rallume un bouton
existant.

### 0.2 Le thème est à moitié fait, et l'autre moitié est mesurable

`index.html:13-23` définit **8 jetons** (`--charbon`, `--charbon-plein`,
`--surface`, `--surface-haute`, `--texte`, `--texte-doux`, `--accent`, `--bord`,
plus `--rayon` qui n'est pas une couleur). Ils sont consommés **168 fois** dans
`index.html`. Le squelette d'un système de thème existe donc déjà.

Mais il reste, **mesuré** :

| Où | Hex en dur | `rgba()` en dur | `var(--)` |
|---|---:|---:|---:|
| `index.html` | 36 (dont `#fff` × 23) | 40 | 168 |
| `src/brushstudio.ts` | 5 | 6 | 0 |
| `src/palette.ts` | 84 → **dont ~9 de chrome** | 9 | 0 |
| `src/tools.ts` | 1 | 1 | 4 |
| `src/main.ts` | 6 | 0 | 0 |
| `src/layers.ts`, `colordyn.ts`, `seed.ts`, `tiles.ts` | 13 | 0 | 0 |

⚠️ **Les 84 hexadécimaux de `palette.ts` ne sont pas de la dette** : ce sont les
6 pastilles `COULEURS` (`palette.ts:22-27`), les 6 thèmes de canvas
(`palette.ts:420-457`) et les fixtures d'auto-test (`palette.ts:257-375`). C'est
de l'**encre** et des **données**, jamais du chrome. Confondre les deux serait
repeindre le dessin de Reda en changeant de thème.

### 0.2bis Il y a TROIS familles de couleurs, pas deux — et c'est le cœur de la vague

Le découpage encre/chrome est insuffisant. La lecture du code en fait apparaître
une troisième, et elle n'obéit ni à l'une ni à l'autre :

| Famille | Exemples | Suit quoi ? |
|---|---|---|
| **1. Encre & données** | `COULEURS`, les 6 thèmes, les fixtures d'auto-test | **rien** — on n'y touche jamais |
| **2. Chrome** | barre haute, sidebar, popovers, Studio, panneau calques | le **thème d'INTERFACE** (mode clair, 10.3) |
| **3. Outillage dessiné SUR le canvas** | curseur de gomme, tracé du lasso, boîte et nœuds de transform | le **thème de CANVAS** — car c'est posé sur le PAPIER, pas sur le chrome |

La famille 3, relevée site par site (`main.ts`, couleurs GPU en `0xRRGGBB`) :

| Site | Couleur | Rôle |
|---|---|---|
| `main.ts:1123` | `0x666666` | cercle du curseur de gomme |
| `main.ts:3403`, `:3427`, `:4016` | `0x2662d9` | tracé du lasso, cadre de sélection |
| `main.ts:3435` | `0x2662d9` + `0xffffff` | **nœuds bleus d'échelle** |
| `main.ts:3437` | `XROT_GREEN` + `0xffffff` | **nœud vert de rotation** |

**Deux conséquences, toutes deux importantes.**

1. **Le bleu et le vert de la transform ne sont PAS thémables.** C'est une
   décision explicite de Reda (« Procreate fidèle », 3E) : nœuds bleus =
   échelle, vert = rotation. Ils restent. Ce qui doit s'adapter, c'est leur
   **liseré blanc** `0xffffff` et le **gris** `0x666666` du curseur de gomme.
2. **Ce n'est pas le mode clair qui les concerne, c'est le thème de CANVAS —
   qui existe depuis la vague 5.** Un curseur de gomme gris `0x666666` posé sur
   le papier Chalkboard (`#24352c`) est déjà presque invisible **aujourd'hui**,
   avant toute tranche de la vague 10. **Défaut PRÉ-EXISTANT à vérifier au banc
   dès 10.2**, et à faire juger par Reda : il est antérieur à cette vague, il ne
   doit pas lui être imputé — mais c'est ici qu'on le rencontre.

**La distinction entre ces trois familles est la seule chose que la tranche 10.2
doit trancher juste.** Se tromper de famille, c'est soit repeindre le dessin de
Reda, soit fabriquer un outil invisible.

`body { background: #f7f5f0 }` (`index.html:30`, **et un second à `:1564`**) est
le cas limite qui prouve le piège : c'est la couleur du PAPIER, écrite deux fois
dans la feuille de style du CHROME.

### 0.3 Six thèmes de canvas existent déjà — et trois sont CLAIRS

Livrés en 5.T8, persistés sous `encre-theme-v1` (`palette.ts:47`) :

| Thème | Fond | Clair ? |
|---|---|---|
| Whiteboard (défaut) | `#f7f5f0` | ✅ |
| Carbon | `#16161a` | — |
| Chill | `#eaf1f6` | ✅ |
| Warm | `#f7efe2` | ✅ |
| Chalkboard | `#24352c` | — |
| Blueprint | `#10335c` | — |

**Le fait qui commande la tranche T3** : le chrome est charbon *quel que soit le
papier*. Un canvas Whiteboard vit aujourd'hui sous une barre noire. La fonction
`luminance()` qui saurait le détecter existe déjà (`palette.ts:489`).

### 0.4 Les ancrages d'interface, tous relevés

**À gauche** : `#sidebar { left: 8px }` (`index.html:123`), `#hint { left: 56px }`
(`:1266`), `#debug { left: 8px }` (`:1681`).
**À droite** : `#brosses { right: 176px }` (`:226`), `#calques { right: 60px }`
(`:240`), `#palette { right: 10px }` (`:236`), `#aide-fermer { right: 10px }`
(`:1307`).
**Centrés, donc indifférents au miroir** : `#toast`, `#selection-bar`, `#aide`,
`#studio`, `#quickmenu`, `#loupe-hexa`, `#xform-angle`.
**Et le cas que le seul `#sidebar` ne montre pas** : `#topbar` est
`left:0; right:0` avec **deux `.zone`** — édition à gauche (Galerie, Actions,
Ajustements, Sélection, Transform), peinture à droite (Brosse, Doigt, Gomme,
Calques, Couleur). Un mode gaucher digne de ce nom **inverse aussi ces deux
zones** : c'est la moitié du travail.

### 0.5 Les gestes réels — l'inventaire est la matière de Gesture Controls

Rien n'est à deviner : tout est lu dans `nav.ts`, `tools.ts` et `main.ts`.

**Souris / trackpad** (`nav.ts`)

| Geste | Code | Effet actuel |
|---|---|---|
| molette / pincement trackpad | `nav.ts:38-66`, `:86` | zoom (ctrl/meta ou profil « cran ») sinon pan |
| clic molette, ou Espace + glisser | `nav.ts:432` | pan |
| ⌥ + clic | `main.ts` pipette | prélever la couleur |

**Tactile** (`nav.ts`)

| Geste | Code | Effet actuel |
|---|---|---|
| 1 doigt | `:629-630` | dessiner |
| 2 doigts glisser | `:456-458` | pan + pincement 1:1, ancré au milieu |
| **tap bref 2 doigts** (< 350 ms) | `:554-566` | **annuler** |
| **tap bref 3 doigts** | `:566-568` | **rétablir** |
| **scrub 3 doigts** (va-et-vient) | `:465`, `:523-530` | **vider le calque** (4.15) |

**Clavier** (`main.ts`, `tools.ts`)

`p b t h e v s` outils (`tools.ts:51-59`) · `l` calques, `c` couleur
(`main.ts:5516-5517`) · `d` debug (`:5514`) · `k` verrou d'épaisseur (`:5522`) ·
`f` ajuster (`:5537`) · `q` QuickMenu (`:5555`) · `?` aide (`:5560`) · `[` `]`
taille (`:5425-5426`) · flèches nudge (`:5469-5477`) · `⌫`/`Suppr` (`:5568`) ·
Échap (`:5572`) · `X` permuter les couleurs (5.T5) · `1`-`6` pastilles.

**Les deux constantes en dur que Procreate expose et pas nous** :
`RAFALE_DELAI_MS = 350` et `RAFALE_PERIODE_MS = 75` (`tools.ts:454-455`) — le
« Rapid Undo Delay » du handbook §2, littéralement.

### 0.6 Le panneau d'aide existe, et il donne la doctrine de coquille

`src/aide.ts` (76 lignes) + `#aide` écrit en dur dans `index.html:1279`. Quatre
sorties, toutes exigées par la règle UX de Reda : la touche `?` (la même ouvre
et ferme), Échap, un clic dehors, sa croix (`aide.ts:6-11`). Et une **exclusion
mutuelle des panneaux pleins** déjà écrite et déjà débuggée (`aide.ts:38-46` :
`closeStudio()` puis `closeQuick()`, avec le commentaire qui raconte le trou
qu'elle a fermé).

**Le panneau Préférences se coule dans cette coquille, il n'en invente pas une
seconde.** Un quatrième panneau plein qui ignorerait l'exclusion laisserait les
autres vivants derrière lui, sans indicateur — exactement le bug déjà corrigé.

### 0.7 Les 16 clés de préférences, dispersées

| Clé | Fichier | Portée |
|---|---|---|
| `encre-pression-v1` | `pressure.ts:74` | par brosse **+ la courbe GLOBALE (4.4)** |
| `encre-prediction-v1` | `predict.ts:401` | **globale** (horizon d'avance, 4.14) |
| `encre-stabilisation-v1` | `stabilize.ts:59` | par brosse |
| `encre-tilt-v1` | `tilt.ts:75` | par brosse |
| `encre-dynamics-v1` | `dynamics.ts:43` | par brosse |
| `encre-colordyn-v1` | `colordyn.ts:86` | par brosse |
| `encre-effilage-v1` | `tools.ts:198` | par brosse |
| `encre-presets-v1` | `tools.ts:217` | par brosse |
| `encre-quickmenu-v1` | `quickmenu.ts:71` | **globale** (6 assignations) |
| `encre-theme-v1` | `palette.ts:47` | thème de **canvas** |
| `encre-palette-v1` / `encre-palettes-v2` | `palette.ts:36,39` | données couleur |
| `encre-couleur-history-v1` | `palette.ts:54` | données couleur |
| `encre-couleur-secondary-v1` | `palette.ts:57` | données couleur |
| `encre-couleur-ui-v1` | `palette.ts:51` | UI du panneau couleur |
| `encre-couleur-fenetre-v1` | `palette.ts:42` | position de la fenêtre détachée |
| `encre-infinie` (IndexedDB) | `persist.ts:14` | le document |

Deux réglages se déclarent eux-mêmes orphelins, dans leur propre code :
- `predict.ts:404-407` — « GLOBAL et non par brosse […] ce n'est pas une
  propriété de brosse mais un réglage d'ENTRÉE, **comme la courbe de pression
  globale de la 4.4**. Une main ne change pas de latence en changeant de stylo. »
- `brushstudio.ts:1128` — l'onglet « Toutes » porte l'astuce « Courbe globale,
  appliquée avant celle de la brosse (**Procreate : Préférences**, 6 poignées) ».

Et `docs/tests-vague4.md:40` l'a écrit noir sur blanc au moment de le faire :
« Courbe globale logée au Studio **en attendant les Préférences** (T4) ».

### 0.8 L'accessibilité, mesurée

**1 seul `aria-pressed`** dans `index.html` (le verrou d'épaisseur, 4.12a) et
**2 dans `src/`**. Zéro `aria-label`, zéro `role`, zéro `alt`, zéro
`aria-live`. En face : **27 attributs `title=`** — utiles à la souris, muets
pour un lecteur d'écran et pour le clavier.

Bonne nouvelle mesurée : **toutes les icônes de la barre sont des SVG
`stroke="currentColor"`** — elles suivront un changement de thème gratuitement.

---

## 1. Les tranches, dans l'ordre

| # | Tranche | Contenu en une phrase | Taille | Statut |
|---|---|---|---|---|
| **10.1** | **Le hub Actions + `src/prefs.ts`** | Rallumer `btn-actions`, un modèle de préférences unique et défensif, une coquille à onglets qui respecte l'exclusion mutuelle — et **un seul locataire pilote** : le Rapid Undo Delay | M | à faire |
| **10.2** | **Jetons de thème** | Solder la dette des couleurs de CHROME en dur (~46 sites CSS + ~12 sites canvas-2D), zéro pixel de différence | M | à faire |
| **10.3** | **Mode clair** | Auto / Sombre / Clair (+ « suivre le canvas »), monté sur les jetons de 10.2 | M | à faire |
| **10.4** | **Gaucher & sidebar configurable** | Miroir des 7 ancrages **et des deux zones de la barre haute**, hauteur/taille de sidebar | M | à faire |
| **10.5** | **Gesture Controls** | Table déclarative des 14 gestes réels, toggles, réassignation, **détection de conflits**, délais réglables | **L** | à faire |
| **10.6** | **Rapatriement des réglages orphelins** | Les deux vrais orphelins montent (courbe globale 4.4, horizon de prédiction 4.14) ; la règle de tri s'écrit une fois ; **zéro migration de données** | M | à faire |
| **10.7** | **Accessibilité** | ARIA sur le chrome, `aria-live` sur `toast()`, Color Cards achevées, Dynamic Type | M | à faire |
| **10.8** | **Aide, onboarding, Canvas Information, plein écran** | Étendre `aide.ts` aux gestes, premier lancement, panneau d'information utilisateur, masquer l'UI | M | à faire |
| **10.9a** | **i18n — l'infrastructure** | Catalogue + `t()` + les **98 chaînes d'`index.html`**, auto-test de complétude | M | à faire |
| **10.9b** | **i18n — `src/` et une seconde langue** | ~250 chaînes de plus + EN | **XL** | **à décider avec Reda** |

### Pourquoi cet ordre

1. **10.1 avant tout** : neuf vagues ont fabriqué des réglages sans maison. Le
   panneau doit exister avant qu'on décide quoi y mettre, sinon il est dessiné
   autour du premier locataire arrivé. Il embarque **un** locataire — le plus
   petit possible — pour prouver la plomberie de bout en bout : modèle →
   panneau → consommateur → persistance → défaut.
2. **10.2 avant 10.3** : un mode clair posé sur 46 couleurs en dur n'est clair
   qu'à moitié, et le défaut apparaît exactement là où on ne l'a pas cherché.
   C'est la famille récidiviste « portée CSS » du bilan de garde de la vague 5.
   Séparer le refactor (prouvable au pixel) du changement de comportement
   (jugeable à l'œil) rend les deux vérifiables.
3. **10.4 après 10.3** : le miroir gaucher touche les mêmes sélecteurs. Les
   faire ensemble donnerait un diff où plus rien ne se prouve isolément.
4. **10.5 en cinquième et pas en premier** : c'est la seule tranche de la vague
   qui entre dans le chemin pointeur→pixel. Elle mérite un arbre propre et une
   garde qui n'a rien d'autre à regarder.
5. **10.6 après 10.5** : le QuickMenu et les délais de tap sont des gestes ; ils
   trouvent leur onglet en 10.5. Ce qui reste à rapatrier en 10.6 est alors
   exactement l'entrée (courbe, prédiction) — un périmètre net.
6. **10.9 en dernier** : extraire les chaînes avant que 10.1→10.8 aient fini
   d'en écrire, c'est extraire deux fois.

---

## 2. Le détail, tranche par tranche

### 10.1 — Le hub Actions et le modèle unique de préférences

**Contenu.**
- `src/prefs.ts` : **un** modèle, **une** clé (`encre-prefs-v1`), lecture
  défensive champ par champ avec défaut NOMMÉ, marque de saleté, écriture aux
  points de REPOS (doctrine de la vague 4, §3 du prompt de marathon). La
  structure est gardée par `Required<Prefs>` + balayage nommé — la garde des
  « frères » d'une structure persistée (leçon versée à l'étape 0 du marathon).
- Le panneau : hub à onglets (**Interface · Gestes · Entrée · Accessibilité ·
  Aide**), coulé dans la coquille d'`aide.ts` — quatre sorties, exclusion
  mutuelle avec `#studio`, `#aide`, `#quickmenu`, booléen de module pour que le
  posé d'un trait ne coûte qu'une comparaison (`aide.ts:17-19`, `:58-63`).
- **Locataire pilote : le Rapid Undo Delay.** `RAFALE_DELAI_MS = 350` et
  `RAFALE_PERIODE_MS = 75` (`tools.ts:454-455`) deviennent deux valeurs lues au
  posé du bouton. Le handbook §2 le nomme explicitement (« Rapid Undo Delay =
  slider du délai avant rafale d'undo ») et `comparatif §1.1` le range en
  vague 10 avec sa preuve.

**Ce qui NE bouge PAS, délibérément.** Aucune des 16 clés existantes n'est
migrée, renommée ni fusionnée dans cette tranche. Le hub les adoptera en 10.6,
par leur API, sans toucher aux données. **Inventer un modèle et migrer 16 clés
dans le même diff, c'est rejouer la leçon n°36** — celle qui a coûté un trait à
Reda.

**Neutre.** Panneau fermé = un booléen. Rapid Undo Delay aux défauts 350/75 = la
rafale d'aujourd'hui, bit pour bit.

**Murs.** Aucun. C'est la tranche la moins chère de la vague, et c'est voulu.

---

### 10.2 — Jetons de thème : solder la dette des couleurs en dur

**Contenu.** Porter les couleurs de **chrome** sur des jetons nommés, et
compléter la palette de jetons là où elle ment par omission :

| Jeton à ajouter | Aujourd'hui | Sites |
|---|---|---|
| `--sur-accent` | `#fff` en dur sur fond bleu | ~23 occurrences de `#fff` à trier |
| `--danger` | `#c0392b` | 1 |
| `--avertissement` | `#f0b429` | 1 |
| `--voile`, `--ombre` | 40 `rgba()` en dur | 40 à trier |
| `--papier` | `body { background: #f7f5f0 }` (`index.html:30` **et `:1564`**) | 2, et il appartient au CANVAS |

**Preuve exigée : A/B AU PIXEL.** Capture des 6 zones (barre haute, sidebar,
popover brosses, panneau calques, sélecteur couleur, Studio) avant et après,
**diff = 0**. C'est un refactor : si un pixel bouge, la tranche a échoué. Le
banc de la vague 5 sait déjà faire ça.

**Le mur, et c'est lui le vrai coût du mode clair.** Les couleurs écrites en
JavaScript pour un `<canvas>` 2D **ne sont pas du CSS** : `var(--)` n'y résout
pas. Sites relevés :

- `palette.ts:1534` `addColorStop(1, '#000')` · `:1543` `strokeStyle = val > 0.5
  ? '#000' : '#fff'` · `:1600`, `:1606` réticules · `:1678` `clair ? '#000' :
  '#fff'` · `:1751` — **6 sites**, le disque et la roue.
- `brushstudio.ts` — la grille et les poignées du graphe de pression, **~5
  sites** (5 hex + 6 rgba au total dans le fichier).

**≈ 11 sites** qui exigent une lecture de `getComputedStyle` au montage **et une
invalidation au changement de thème**. Sans l'invalidation, changer de thème
laisse un réticule noir sur fond sombre — l'exact défaut que 10.3 est censée
corriger. À câbler ici, pas en 10.3.

**Le mur jumeau : les couleurs GPU de l'outillage** (famille 3, §0.2bis) —
**6 sites** dans `main.ts`, en `0xRRGGBB`, hors de portée du CSS *et* du
`getComputedStyle` (ce sont des entiers passés à Pixi). Leur invalidation ne
suit pas le thème d'interface mais le **thème de canvas**, et deux d'entre elles
(bleu d'échelle, vert de rotation) sont **gelées par décision de Reda**.

**Décision à écrire dans le diff.** L'encre n'est pas du chrome, et l'outillage
n'est ni l'un ni l'autre. Les 84 hexadécimaux de `palette.ts` qui sont des
`COULEURS`, des thèmes de canvas ou des fixtures d'auto-test **ne sont pas
touchés** — et le commit le dit, sinon la prochaine relecture les prendra pour
de la dette oubliée.

---

### 10.3 — Mode clair

**Contenu.** Un réglage à trois états explicites — **Auto** (`prefers-color-scheme`)
· **Sombre** · **Clair** — plus un quatrième proposé ci-dessous.

**Le défaut est Sombre, pas Auto**, et c'est un choix argumenté : Sombre est
l'état validé par Reda depuis l'étape 1. Si le défaut était Auto, un
`prefers-color-scheme: light` sur son Mac ferait basculer toute son interface au
premier chargement après la mise à jour — un changement qu'il n'a pas demandé,
posé par une tranche censée être neutre. **Auto est un choix, pas un défaut.**

**La question à trancher, et elle est bonne : thème de CANVAS ≠ thème
d'INTERFACE.** Les 6 thèmes EP de 5.T8 changent le papier et la palette par
défaut (§0.3) ; trois sont clairs. Procreate les sépare aussi (Light Interface
est une préférence, pas une conséquence du canvas). **Proposition : les garder
séparés, et offrir un quatrième état « Suivre le canvas »** qui lit
`luminance(theme.fond)` — la fonction existe (`palette.ts:489`). Un état, un
indicateur, une sortie : la règle UX de Reda est respectée dans les quatre cas.

**Murs nommés.**
- Le **damier de transparence** (`layers.ts:1233`) est dessiné au GPU en
  couleurs fixes. En mode clair il faut le re-teinter ou l'assumer. Chiffrer
  avant de promettre.
- L'**accent** `#2f6ee0` tient le contraste sur charbon ; sur blanc pur il faut
  le foncer. Donc `--accent` devient **un jeton par thème**, pas un jeton
  global. Vérification WCAG AA à faire au banc, pas à l'œil.
- Les **SVG `currentColor`** suivent gratuitement — mesuré, à ne pas re-payer.

---

### 10.4 — Gaucher et sidebar configurable

**Contenu.** Un attribut `data-main="gauche|droite"` sur `<html>` ; les 7
ancrages de §0.4 passent par deux jetons `--bord-primaire` / `--bord-secondaire`
au lieu de `left:` / `right:` en dur ; **les deux `.zone` de `#topbar`
s'inversent** (`order` flex, pas de réécriture de HTML). Plus : hauteur et
position verticale de la sidebar (handbook §1 : « hauteur réglable par
glissement ») et taille de barre d'outils (rangée EP, `comparatif §1.1`).

**Le piège à écrire.** `#couleur-fenetre` (panneau couleur détachable, 5.T7)
persiste des coordonnées ABSOLUES : `encre-couleur-fenetre-v1` =
`{ detache, x: fenX, y: fenY }` (`palette.ts:42`). Passer en gaucher **ne doit
pas téléporter une fenêtre que l'utilisateur a posée à la main**.
**Décision : le miroir déplace les ancrages par DÉFAUT, jamais une position
choisie.** Sans cette règle écrite, on invente un déplacement que personne n'a
demandé — et l'utilisateur croit avoir perdu son panneau.

**Le second piège, du même genre.** Les 6 secteurs du QuickMenu sont persistés
**par index** (`encre-quickmenu-v1`, `{ v:1, actions }`, `quickmenu.ts:71`).
Miroiter les secteurs changerait ce que fait un geste appris par la main.
**Décision : on ne miroite PAS le QuickMenu.** Il s'ouvre au curseur, il est déjà
symétrique par construction. À écrire, sinon c'est un bug silencieux.

---

### 10.5 — Gesture Controls

**Contenu.** Une table déclarative (`src/gestures.ts`) des **14 gestes réels**
relevés en §0.5, un onglet qui la rend, un toggle par entrée, la réassignation,
et la **détection de conflits** — handbook §2 : « icônes d'avertissement jaunes
en cas de conflit ; impossible de dupliquer une assignation entre fonctions ».
Y migrent aussi les deux délais aujourd'hui en dur : le seuil de tap (350 ms,
`nav.ts`) et le Rapid Undo Delay (arrivé en 10.1, il rejoint son onglet naturel).

**Le mur, et il est structurel.** Les gestes tactiles vivent dans le chemin
pointeur→pixel : `nav.ts:449-570` s'exécute à chaque `pointermove`, jusqu'à
~240 fois par seconde en phase à trois doigts (le commentaire `nav.ts:283` le
dit et compte déjà ses allocations). **Une table indirectée ne doit ajouter ni
allocation ni recherche par frame.**

Contrainte de conception, à respecter dans le diff : la table est **résolue au
montage** en quelques entiers de module (`gesteUndo = 2`, `gesteRedo = 3`,
`gesteClear = SCRUB`…), relus en O(1) dans le gestionnaire. Changer une
assignation re-résout la table **une fois**, hors geste. C'est exactement la
doctrine d'`order.ts` : contrat de point fixe, résolution hors chemin chaud.
La garde `hot-path-guard` doit voir ça, pas une `Map.get()` par événement.

**Le second mur, et il touche la règle UX.** Procreate autorise plusieurs
raccourcis par fonction et propose des gestes que notre code ne sait pas
produire : 4 doigts, swipe 3 doigts vers le bas, hover Apple Pencil, Single
Touch Companion. **La table ne liste que les gestes que le code sait produire.**
Les autres apparaissent en rangées GRISÉES qui disent *pourquoi* (« demande un
écran tactile », « arrive en 10.8 », « matériel Apple »). Un panneau de
configuration qui promet un geste inexistant, c'est la leçon n°64 transposée :
l'utilisateur essaie, rien ne se passe, et il ne peut pas savoir si c'est cassé
ou absent.

**Divergence à consigner.** Le juge n'a pas d'écran tactile — les gestes à 2, 3
et 4 doigts ne se gatent pas chez lui (même situation que le Quick Pinch to Fit
en 4.12a). L'onglet doit donc être pleinement utilisable **au clavier et à la
souris**, et les rangées tactiles s'annoncer comme non vérifiables ici.
`docs/tests-tablette.md` reçoit la liste.

---

### 10.6 — Rapatriement des réglages orphelins

**La règle de tri, écrite une fois pour toutes** : monte aux Préférences ce qui
est **global ET indépendant du document ET indépendant de la brosse**. Reste où
il est ce qui appartient à une brosse, à une palette, ou au document.

Appliquée à l'inventaire de §0.7, elle donne un résultat court :

| Réglage | Verdict |
|---|---|
| **Courbe de pression GLOBALE** (4.4, `pressure.ts`, onglet « Toutes » `brushstudio.ts:1128`) | **monte** |
| **Horizon de prédiction** (4.14, `predict.ts:401`, `PRED_DEF` `:123`) | **monte** |
| **Verrou d'épaisseur** — doit-il survivre au rechargement ? (`comparatif §1.2`, question ouverte) | **monte** (à confirmer par Reda) |
| QuickMenu (6 assignations) | rejoint l'onglet **Gestes** en 10.5 |
| Thème de canvas | reste au canvas (10.3 le dit) |
| Stabilisation, tilt, dynamique, color dynamics, effilage, presets | **restent** — ce sont des propriétés de brosse |
| Palettes, historique, secondaire, UI couleur, fenêtre détachée | **restent** — données et UI de couleur |

**Deux réglages montent réellement.** Ce n'est pas un échec de la vague : c'est
la preuve que les vagues 4 et 5 ont bien rangé. Le dire franchement vaut mieux
que gonfler la tranche.

**Deux arbitrages hérités se ferment ici.**
- `docs/tests-vague4.md:364-366` : « la courbe globale […] devra-t-elle
  déménager quand les Préférences existeront ? » **Réponse proposée : oui, elle
  déménage** ; l'onglet « Toutes » du Studio garde un raccourci qui *ouvre* les
  Préférences, jamais un second champ d'écriture. Un seul chemin de commit —
  doctrine 5.T1.
- Le verrou d'épaisseur devient persistant (question ouverte depuis 4.12a).

**Ce qui rend la tranche petite : zéro migration.** Aucune clé n'est renommée ni
fusionnée. Le hub **appelle l'API** des modules existants —
`horizonPrediction()` / `setHorizonPrediction()` (`predict.ts:417`, `:436`) et
son symétrique dans `pressure.ts` — qui gardent leur propre persistance et leur
propre lecture défensive. **Zéro migration de données = zéro risque n°36.**
`onPredictionChange()` (`predict.ts:432`) existe déjà pour tenir deux vues
synchronisées : le mécanisme est là, il suffit de l'abonner.

---

### 10.7 — Accessibilité

**Contenu.**
- **ARIA sur le chrome** : `role` + `aria-label` sur les 10 boutons de la barre
  haute (5 par `.zone`) et les 4 boutons + 2 curseurs de la sidebar — leurs
  27 attributs `title=` fournissent déjà le texte,
  c'est une copie, pas une rédaction ; `aria-pressed` sur toutes les bascules
  (outil actif, œil de calque, Alpha Lock, Solo, verrou d'épaisseur — un seul
  existe aujourd'hui) ; `role="dialog"` + `aria-modal` sur les panneaux pleins.
- **`aria-live="polite"` sur les toasts** : `toast()` est appelé **41 fois** et
  c'est **un seul point de branchement**. Le meilleur rapport parité/effort de
  la tranche.
- **Color Cards** : le pont est **déjà posé** par 5.T6 — vue Cards, gros carrés,
  nom approximatif de couleur (`docs/vague5-tranches.md:66` ; `palette.ts:519`
  le dit explicitement : « Color Cards de la vague 10 »). Il reste la taille de
  swatch accessible et l'annonce du nom au changement (« Color Description
  Notifications », handbook §3).
- **Dynamic Type** : un jeton `--echelle-texte` et des tailles en `rem`.
  Mesurer d'abord combien de `font-size` sont en `px` en dur — le chiffre
  décide si c'est une tranche ou une ligne.

**Nommés, NON faits, avec leur raison** : Feedback Sounds (handbook [DIRECT]
mais faible priorité), Tap Assistance ([DIFFICILE], peu pertinent au pointeur),
Single Touch Companion ([ADAPTÉ], mais c'est une fenêtre flottante entière).

**Le mur honnête.** Un canvas WebGL est **opaque** au lecteur d'écran. Il n'y a
pas d'arbre d'accessibilité du dessin, et il n'y en aura pas dans cette vague.
L'accessibilité livrée ici porte sur le CHROME. Le dire ; ne pas le promettre.

---

### 10.8 — Aide, onboarding, Canvas Information, plein écran

**Contenu.**
- **Étendre `aide.ts`** : le panneau liste les raccourcis, **pas les gestes**.
  La table de 10.5 devient sa source — une seule vérité, deux vues.
- **Premier lancement** : aucun onboarding aujourd'hui. Le minimum honnête est
  un bandeau qui nomme `?`, se ferme, et ne revient pas.
- **À-propos** : `src/version.d.ts` existe, la version n'est affichée nulle part.
- **Canvas Information** (`comparatif §1.8`) : `__encre.state()` et `perf()`
  (`main.ts:5636` et `:5832`) sont des outils de **développeur**. L'onglet utilisateur
  affiche nombre de traits, de calques, étendue du document, équivalence de
  surface, version. **Un chiffre affiché dit ses hypothèses** (leçon de la
  vague 4) : « 12 400 traits » sans dire s'il compte les effacés est un piège.
- **Plein écran** : tap 4 doigts (`comparatif §1.1`) **et** un raccourci clavier,
  puisque le juge n'a pas d'écran tactile. Plus le swipe EP « masquer/révéler la
  barre ». Règle UX : masquer toute l'UI **est** un état — il lui faut un
  indicateur (le coin haut-gauche, comme Procreate) et une sortie évidente.

---

### 10.9 — i18n

**Le mur, chiffré honnêtement.**

| Où | Quoi | Compte |
|---|---|---:|
| `index.html` | textes visibles entre balises | **71** |
| `index.html` | attributs `title=` | **27** |
| `src/*.ts` | `.textContent = <littéral>` | **53** |
| `src/*.ts` | `.title = <littéral>` | **40** |
| `src/*.ts` | `toast(<littéral>` | **41** |
| `src/*.ts` | appels `bouton(host, libellé, astuce, …)` (2 chaînes chacun) | **9 → 18** |
| | **Sous-total prouvé en position DOM** | **250** |
| `src/*.ts` | littéraux de prose distincts hors lignes de commentaire (borne HAUTE — inclut diagnostics `__encre.*` et libellés d'auto-test, qui n'ont pas à être traduits) | **324** |

**Fourchette honnête : ~250 chaînes certaines, ~420 en borne haute.**
Infrastructure existante : **aucune**. Pas de catalogue, pas de `t()`,
`lang="fr"` en dur (`index.html:2`).

⚠️ **Le premier comptage naïf donnait 632** — parce qu'un `grep` de littéraux
entre apostrophes attrape les apostrophes des commentaires français (« l'ordre
ne survit que comme préférence si l'exclusion… »). Corrigé en excluant les
lignes de commentaire. Le noter : quiconque re-chiffrera ce mur tombera dans le
même trou.

**Et ce que le comptage ne dit pas encore** : les pluriels
(`${members.length} calques`, `layerpanel.ts:475`), les nombres et unités
(« 42 % », « 350 ms », les virgules décimales françaises), les guillemets « »
présents partout, et les **raccourcis clavier dont les lettres sont des
mnémoniques françaises** (`c` = couleur, `t` = technical…) qui ne survivent pas
à la traduction.

**La proposition, et c'est une décision à prendre, pas un plan à exécuter.**

- **10.9a — l'infrastructure et sa preuve (faisable en une tranche)** : catalogue
  `src/i18n/fr.ts`, fonction `t(clé)`, extraction du **seul `index.html`** — 98
  chaînes, mécanique, vérifiable au diff — `lang` dynamique, et un **auto-test
  qui échoue si une clé manque OU si une clé n'est jamais utilisée**. Preuve :
  A/B au pixel, zéro différence.
- **10.9b — les ~250 chaînes de `src/` et une seconde langue** : **XL**, à
  décider avec Reda. Argument pour le reporter : **sans seconde langue réelle,
  l'extraction est un coût sans bénéfice mesurable.** Le vrai test d'une i18n,
  c'est de basculer et de regarder ce qui casse — et on sait déjà que ça
  cassera : la barre d'onglets du sélecteur de couleur **débordait déjà en
  français** (défaut mesuré et corrigé en 5.T6 : 251 px pour 180 utiles). En
  anglais ou en allemand, tous les libellés changent de longueur.

**Recommandation : 10.9a dans la vague, 10.9b sur décision explicite de Reda.**

---

## 3. Les murs, chiffrés

| Mur | Chiffre | Où | Traitement |
|---|---|---|---|
| **Couleurs de chrome en dur** | 36 hex + 40 `rgba()` dans `index.html`, ~26 hex + 16 `rgba()` dans `src/` | 10.2 | refactor prouvé au pixel |
| **Couleurs de canvas-2D non thémables** | **≈ 11 sites** (`palette.ts` ×6, `brushstudio.ts` ×5) | 10.2 | `getComputedStyle` au montage **+ invalidation au changement de thème** |
| **Couleurs GPU de l'outillage** (famille 3) | **6 sites** `0xRRGGBB` dans `main.ts` (`:1123`, `:3403`, `:3427`, `:3435`, `:3437`, `:4016`) | 10.2 | suivent le thème de **CANVAS**, pas d'interface ; bleu/vert de transform **gelés** (décision Reda 3E) |
| **Curseur de gomme presque invisible sur papier sombre** | `0x666666` sur Chalkboard `#24352c` — **défaut PRÉ-EXISTANT**, antérieur à la vague | 10.2 | à mesurer au banc et à faire juger ; ne pas l'imputer à cette vague |
| **Damier de transparence au GPU** | 1 site (`layers.ts:1233`), couleurs fixes | 10.3 | re-teinter ou assumer — chiffrer avant de promettre |
| **Contraste de l'accent en mode clair** | `#2f6ee0` sur blanc | 10.3 | `--accent` par thème, vérification WCAG AA au banc |
| **Ancrages d'interface** | 7 `left:`/`right:` + 2 `.zone` de `#topbar` | 10.4 | jetons `--bord-primaire/secondaire` |
| **Positions persistées par l'utilisateur** | `encre-couleur-fenetre-v1` (x, y absolus) | 10.4 | le miroir ne touche PAS un choix de l'utilisateur |
| **Assignations QuickMenu par index** | 6 secteurs, `encre-quickmenu-v1` | 10.4 | ne PAS miroiter — décision écrite |
| **Gestes dans le chemin chaud** | `nav.ts:449-570`, ~240 évts/s à 3 doigts | 10.5 | table résolue au montage, O(1) par événement, zéro allocation |
| **Gestes que le code ne sait pas produire** | 4 doigts, swipe 3 doigts bas, hover, Single Touch | 10.5 | rangées grisées qui disent pourquoi |
| **Gestes non gatables chez le juge** | tous les 2/3/4 doigts | 10.5 | `docs/tests-tablette.md` |
| **ARIA** | 3 `aria-pressed` en tout et pour tout ; 0 `aria-label`/`role`/`live` | 10.7 | copie des 27 `title=` + 1 point de branchement sur `toast()` |
| **Canvas WebGL opaque au lecteur d'écran** | — | 10.7 | assumé et écrit |
| **i18n** | **250 chaînes prouvées, ~420 en borne haute**, 0 infrastructure | 10.9 | 10.9a livrable, 10.9b à décider |
| **Le périmètre BOUGE** | les vagues 8 et 9 écriront encore des chaînes et des couleurs | 10.2, 10.9 | **re-mesurer au début de la vague**, ne pas partir de ces chiffres |

---

## 4. Hors périmètre de cette vague, avec la raison

- **Time-lapse WebM** (`plan-vagues.md` § vague 10, `comparatif §1.8`) : ce n'est
  pas du polish, c'est un **enregistreur** — capture par frame, encodage, et un
  replay depuis l'historique que `history.ts:15` (mémoire seule, ne survit pas
  au rechargement) ne sait pas fournir. Chantier, pas tranche. À rouvrir avec le
  journal d'événements persistant rangé en vague 7 (`comparatif §1.10`).
- **Display P3** (`comparatif §1.6`, rangé en 10) : demande une chaîne
  colorimétrique de bout en bout (contexte WebGL, textures, sélecteur, export).
  5.T4 a déjà écrit « sRGB implicite, Display P3 reste rangé en vague 10 » —
  mais c'est une vague **couleur**, pas une vague polish. À reventiler.
- **Budget GPU réglable** [EP] (`comparatif §1.2`) : les budgets sont adaptatifs
  et automatiques. Les exposer, c'est offrir à l'utilisateur de casser la
  sensation. À faire seulement si Reda le demande.
- **Project Canvas / second écran** : handbook [DIFFICILE], hors périmètre web.
- **10.9b** : voir ci-dessus.

---

## 5. Les trois risques

**1. La tranche 10.2 est un refactor de masse sur la famille d'erreurs qui a
déjà récidivé.** Le bilan de garde de la vague 5 nomme « portée CSS » comme
l'une de ses deux familles récidivistes. 10.2 touche ~46 sites CSS **plus** ~12
sites canvas-2D où `var(--)` ne résout pas. *Parade* : la preuve n'est pas
« ça a l'air pareil » mais un diff d'image à zéro pixel sur 6 zones, et
l'invalidation des couleurs canvas-2D est câblée **dans 10.2**, pas déléguée à
10.3 où personne ne la chercherait.

**2. La tranche 10.5 est la seule de la vague à entrer dans le chemin
pointeur→pixel.** Rendre configurable ce qui était en dur, c'est exactement
« ajouter une indirection dans la boucle » — l'anti-pattern n°1 du CLAUDE.md.
*Parade* : contrat de résolution au montage (entiers de module, O(1), zéro
allocation), écrit dans le plan avant le code, et une garde qui a cette tranche
pour elle seule.

**3. Le périmètre de la vague 10 GROSSIT pendant qu'on l'attend.** Ces chiffres
sont mesurés sur `vague6-selections`. Les vagues 7, 8 et 9 vont écrire des
panneaux, donc des chaînes et des couleurs — l'export, le texte, les
ajustements. Les murs de 10.2 et 10.9 seront **plus grands** le jour venu.
*Parade* : re-mesurer au démarrage de la vague avec les mêmes commandes (elles
sont dans `docs/tests-vague10.md` § 0), comparer aux chiffres d'ici, et
re-trancher 10.9a/10.9b sur les chiffres du jour — jamais sur ceux-ci.

## Retour de Reda en cours de marathon (2026-07-30, pendant la vague 6)

> **Exigence de cap confirmée par Reda, à traiter comme un CRITÈRE DE GATE de la
> vague 10** : « je voulais que ça ressemble quasiment à l'interface de
> Procreate — là pour l'instant c'est pas le cas ». Deux points nommés :
> 1. **Le panneau couleur** : la structure est Procreate (5 onglets, Disque par
>    défaut) mais le RENDU visuel ne ressemble pas encore — métriques,
>    espacements, styles de panneau à aligner sur les captures du handbook
>    (référence locale hors dépôt), comparaison côte à côte au gate.
> 2. **Les icônes SVG « quasi à l'identique »** : les fichiers de
>    Procreate (Savage) et les SF Symbols (Apple) sont PROTÉGÉS (la licence SF
>    ne couvre que les apps des plateformes Apple — pas une web app). La voie :
>    SVG ORIGINAUX reprenant métaphores/proportions/épaisseur de trait, en
>    partant d'un jeu MIT au style proche (Lucide / Phosphor / Tabler) ajusté.
>    Les métaphores ne sont pas protégeables, le dessin exact l'est.
