# Tranche CONSOLIDATION (option A) — rapport

**Périmètre tenu** : `index.html` SEUL. `src/tools.ts` jamais ouvert en écriture.
Worktree `wt-design-a` détaché sur 942088f, `node_modules` SYMLINKÉ. Rien commité.
`tsc && vite build` VERT. Serveurs 5290/5291 fermés.

- Patch figé : `design-a-consolidation.patch`
  sha256 `19d2670dea1203914283652031fbe993eca78011d5eba8fecce221699c4d979b`
- Blob : `blob-index-consolidation.html`
  sha256 `a34e0b09ad49143723aacfd12cfecec0a2c76cd52a4ab797810dc9e0bad3a231`
- Diff : 267 insertions, 157 suppressions, **un seul fichier**.
  **Une seule ligne de DOM** ajoutée (le `<span class="sep">` de la zone droite) ;
  tout le reste vit dans le bloc `<style>`.
- Captures : `captures-design-a-verrou/` — **24 PNG en 2880 × 1800 + 2 JSON de sondes**,
  pris **SOUS LE JETON DE MESURE** (bloc de 41 s, idle 60,6 % → 58,0 %, journal horodaté
  dans `journal.txt`). Le premier jeu de captures, pris hors verrou, a été **détruit**.
- Bloc rejouable : `verrou-captures-design-a.sh` (prend le jeton, attend idle ≥ 35 %,
  chauffe le serveur par une vraie requête, libère avec un trap qui **vérifie le
  propriétaire**) + `bloc-captures-design-a.mjs` (UN headless, AVANT et APRÈS,
  sombre et clair, 6 vues × 2 modes × 2 variantes, sondes numériques comprises).

---

## 1. LE NEUTRE ABSOLU — le canvas n'a pas bougé

Vérifié au diff : **aucune ligne portant `--papier`, `--damier-*`, `--voile-canvas`,
`--texte-canvas`, `--poignee-*`, `COULEURS` ou `#f7f5f0` n'apparaît dans le patch.**
Le groupe CANVAS des jetons est intact, `src/palette.ts` et `src/theme.ts` intouchés.
Le diff ne touche que le chrome.

---

## 2. CE QUI EST FAIT, RÈGLE PAR RÈGLE

| # | Règle | État |
|---|---|---|
| 1 | 3 voiles réels — `--bord`/`--surface-survol` et `--surface`/`--piste` par `var()` | **fait**, les deux modes |
| 2 | Rayons → jetons | **fait** : 80 littéraux migrés, **zéro littéral restant** hors `50%` |
| 3 | 4 hauteurs de bouton (38/34/28/22) | **fait**, 1 déviation mesurée (§4) |
| 4 | 1 matériau de panneau (0,88 / 0,80) + Galerie sans flou | **fait** |
| 5 | `.ouvert` à largeur constante | **fait**, prouvé au pixel (§3) |
| 6 | Un seul `accent-color` | **fait** (2 sites) |
| 7 | Un ancrage : 52 px pour tout | **fait** — 6 sites + les 2 décalages 104→100. ⚠️ La première version n'en tenait que **5** : `#rejeu-bandeau` était resté à 56 ; la garde adverse l'a trouvé, c'est corrigé (§ 3 bis). |
| 8 | Grille 280 / 380 | **fait pour 8 popovers** (+ `#calques` à 380), 2 déviations (§4) |
| 9 | Pas de barre 14 + séparateur | **fait**, `.sep` mort ressuscité + un second posé à droite |
| 10 | Titres : 22 popover / 17 modale, graisse 600 | **fait**, + 2 panneaux qui n'avaient AUCUN titre stylé |
| 11 | z-index dédoublonné | **fait** (20/21/22 et 26/27) |
| 12 | Miroir clair | **fait**, aucune couleur définie d'un seul côté |

### Le détail qui compte

**Rayons.** L'échelle réelle passe de **douze valeurs littérales à quatre jetons** :
`--rayon` 14 (6 sites : bandeau de rejeu, menus contextuels, carte de galerie, secteur
et liste du QuickMenu), `--rayon-petit` 8 (55 sites), `--rayon-mini` 4 (14 sites),
`--rayon-pastille` (5 sites). Seuls les `50%` (cercles) subsistent, qui ne sont pas des
rayons. Le classement s'est fait **par la taille de l'élément**, jamais par sa valeur
d'avant.

**`--rayon-mini` = la déviation annoncée** (4 jetons au lieu de 3) : un nuancier de 18 px
à rayon 8 est une pastille, une poignée de cadre de 10 × 10 aussi. Trois valeurs de
l'ancienne feuille (`1px` sur `.insertion`, `2px` sur `.aj-rail`) sont parties en
`--rayon-pastille` : à 2 px et 4 px de haut, le rayon est écrêté à la moitié — **zéro
pixel de changement**, et l'intention (« c'est une pilule ») devient lisible.

**Matériau.** `--charbon` 0,94 → **0,88** et `--panneau` devient `var(--charbon)`.
En clair : 0,88 → **0,80** (et non 0,88 : un panneau clair est déjà proche du blanc de
l'écran, à 0,88 il cesse de décoller de l'œuvre). C'est **le changement le plus visible de
la tranche** : les barres laissent passer un peu plus l'œuvre qu'avant, les panneaux un peu
moins. Voir § 5, c'est le point d'arbitrage n° 1.

**Titres.** Les trois blocs `.pop-titre` identiques (5 panneaux nommés) deviennent **une
règle de classe**. Effet de bord non prévu et bienvenu : **Ajustements et Repères portent
un `.pop-titre` dans le DOM sans qu'aucune règle ne les couvre** — ils sortaient à 13 px
au lieu de 22. Ils sont réparés par construction.

---

## 3. VÉRIFICATION — sous le jeton de mesure, l'image ET la sonde

Tout ce qui suit vient d'**un seul bloc de 41 s tenu sous le verrou** (idle 60,6 % au
départ, 58,0 % à l'arrivée — bien au-dessus des 35 % exigés pour un banc déterministe),
avec UN serveur et UN headless. Le bloc joue **les deux variantes et les deux
apparences**, et sort les images ET les sondes du même passage : aucun chiffre de ce
rapport ne vient d'une fenêtre différente de celle de ses captures.

Le bloc est **déterministe par construction** : le fond d'encre vient de `?seed=3000`
(générateur semé de l'app, aucune dépendance au temps), la caméra d'un nombre FIXE de
crans de molette suivi d'une attente fixe. AVANT et APRÈS voient donc **le même dessin
sous la même caméra**.

**Règle 5, verdict binaire, les deux modes.** La sonde compare la position gauche des
15 boutons de barre sans puis avec `.ouvert` :

| | sombre | clair |
|---|---|---|
| AVANT | `immobile = false` | `immobile = false` |
| APRÈS | **`immobile = true`** | **`immobile = true`** |

**Règle 9, mesurée, les deux modes.** AVANT : un seul `.sep`, `0 × 0`, `rgba(0,0,0,0)` —
l'élément mort. APRÈS : **deux** `.sep` à x = 251 et x = 1319, `1 × 20 px`, et la couleur
suit le thème — `rgba(0,0,0,0.15)` en sombre, `rgba(0,0,0,0.09)` en clair. Les deux
abscisses tombent exactement dans les deux intervalles de 14 px voulus.

**Règles 7-8, mesurées.** Boîte et ancrage des onze panneaux, avant → après :
`#brosses` 238@50 → **302@52**, `#actions` 302@50 → 302@52, `#ajust` 310@50 → **302@52**,
`#texte` 310@50 → **302@52**, `#guides` 294@50 → **302@52**, `#reperes` 322@50 →
**302@52**, `#sel-reglages` 282 → **302**, `#sel-simplify` 290 → **302**, `#calques`
380@56 → 380@**52**. Les deux déviations sont visibles telles quelles : `#palette` reste
à 222 et `#couleur-fenetre` à 244.

**Règle 12, mesurée.** Sur 15 jetons relevés dans les deux thèmes, l'ensemble des valeurs
modifiées est **exactement le même des deux côtés** (`--charbon`, `--panneau`,
`--rayon-mini`, plus `--surface-survol` et `--piste` en clair, là où le sombre les avait
déjà à la bonne valeur). Et les trois dérivations tiennent **dans les deux modes** :
`--charbon == --panneau`, `--bord == --surface-survol`, `--surface == --piste` — vrai
partout.

**Non-régression, par la même sonde jouée sur les deux variantes.** Débordements et
retours à la ligne relevés dans les onze panneaux : **5 constats AVANT, 5 APRÈS, dans les
deux modes**. Le diff des deux ensembles ne contient **aucun NOUVEAU** — seulement deux
`DISPARU/NOUVEAU` appariés qui sont les mêmes lignes devenues **plus courtes** :
`#palette .cc-pied` 77 → 75 et `#palette .cc-onglets` 61 → 57. Les trois autres
(`#actions .hub-onglets` +7 px, `#guides .gd-modes`, `#calques .vignette` +2 px) sont
**identiques au caractère près**. La tranche n'introduit donc aucune casse et en allège
deux.

**Ce que l'image ajoute, et que la sonde ne dit pas.** La piste du curseur de sidebar
passe de 10 % à 6 % de noir en clair (conséquence de `--piste: var(--surface)`) :
`apres-clair-*` montre qu'elle **reste lisible** comme une rainure grise sous le pouce
blanc — pas de déviation nécessaire. Les six pastilles de couleur tiennent **sur une
seule rangée** en sombre comme en clair, la correction de D2 est donc bonne des deux
côtés. Et `apres-*-toast-bandeau` montre la voie haute encombrée :
`#sans-sauvegarde` à 52, le toast repoussé à 100, sans chevauchement.
⚠️ **Cette phrase disait « le bandeau » sans dire lequel** — c'était
`#sans-sauvegarde`. Le TROISIÈME occupant de la voie, `#rejeu-bandeau`, n'était
alors ni nommé, ni déplacé, ni mesuré. Le § 3 bis répare les trois.

---

## 3 bis. LE BLOQUANT DE LA GARDE, ET CE QU'IL A ENTRAÎNÉ

La garde adverse a rendu **BLOQUANT** sur un défaut réel, et sur exactement le motif
qu'elle chassait : **une règle appliquée à deux lecteurs sur trois.**

**Le bloquant — `#rejeu-bandeau` était resté à `top: 56px`.** Trois surfaces partagent
la voie haute ; la règle 7 en avait déplacé deux. Le § 2 annonçait pourtant « 52 px pour
tout — fait ». Trois conséquences, toutes vérifiées : le bandeau de rejeu s'affichait
4 px plus bas que le toast au même endroit (invisible en superposition, visible en
SÉQUENCE) ; son dégagement tombait à 44 px quand celui du toast restait à 48 ; et le
commentaire de dégagement affirmait encore « trois éléments à `top: 56px` » alors que
deux étaient à 52 — de la prose qui survit à ce qu'elle décrit.

Ma sonde ne l'avait pas vu **parce qu'elle ne mesurait pas cette voie** : elle vérifiait
les popovers, pas les trois occupants du couloir haut. C'est le trou d'instrument qui
compte ici, pas seulement la ligne manquante — une sonde qui ne regarde pas un endroit
ne dira jamais qu'il est faux. La voie haute est **désormais sondée nommément**, et la
vue `voie-haute` a été ajoutée au bloc de captures.

**Corrigé, et mesuré sous verrou, dans les deux modes** :

| occupant | avant | après |
|---|---|---|
| `#sans-sauvegarde` | 56 | **52** |
| `#toast` | 56 | **52** |
| `#rejeu-bandeau` | 56 | **52** |

Dégagement sous `body.sans-sauvegarde` : **100 px pour les deux descendants** (104 avant,
et 104/96 dans l'état intermédiaire fautif). Le commentaire des lignes 1810-1812 nomme
maintenant les trois occupants et la bonne valeur.

*(Lecture de la sonde : en sombre, `#toast` est relevé à 44 et non 52 — c'est sa
translation d'entrée `translateY(-8px)` tant qu'il n'a pas la classe `.visible`, pas un
désaccord d'ancrage. En clair, où la classe était posée, il est relevé à 52.)*

---

### Le FOLD de `#actions` — l'arbitrage pris dans la tranche

Le panneau Partager mesurait **1306 px de boîte dans une fenêtre de 900** : son bas était
injoignable, c'est-à-dire **un état sans sortie**, ce que la règle UX de Reda interdit.
Ce n'était pas un geste de design à inventer mais **un membre manquant d'une série** :
onze surfaces bornent déjà leur hauteur, dont ses deux frères `#texte` (76vh) et
`#reperes` (70vh).

Deux gestes, et la borne est **réutilisée, pas inventée** — `64 = 52 d'ancrage + 12 de
marge basse`, exactement ce que cette tranche vient d'écrire pour `#calques` :

```css
#actions  { max-height: calc(100vh - 64px - 22px); overflow-y: auto; }
.popover  { scrollbar-width: thin; scrollbar-color: var(--surface-haute) transparent; }
```

**Le `- 22px` est né d'une mesure, pas d'un goût.** À `calc(100vh - 64px)` seul, la sonde
a relevé un **dépassement résiduel de 10 px** : `.popover` est en `content-box`, donc la
borne s'applique au CONTENU et le rembourrage (2 × 10) plus le liseré (2 × 1) s'ajoutent
par-dessus. `#calques` achète le même résultat avec `box-sizing: border-box` — impossible
à imiter ici sans faire de `#actions` le seul panneau de la grille à mesurer 280 de boîte
quand ses huit voisins en mesurent 302. On garde donc la borne partagée et on lui
retranche ce que la boîte ajoute.

**Résultat mesuré, identique en sombre et en clair** : boîte **1306 → 836**, contenu 1303,
`defile = true`, **dépassement de l'écran 456 → −12** (soit 12 px de marge sous le
panneau, la valeur voulue). Et la condition de la garde sur le **piège WebKit** est
levée : à défilement maximal, le dernier enfant s'arrête à **11 px** du bord bas — le
`padding-bottom` est honoré, aucun rembourrage à reposter sur le contenu.

Les deux lignes d'ascenseur sont portées sur `.popover` et non sur `#actions` : elles
habillent du même coup `#texte` et `#reperes`, qui défilaient avec l'ascenseur par défaut.
**Cinquième éparpillement refermé.**

### Les quatre points parqués par la garde

- **[1] Les exclusions de l'échelle des hauteurs ne vivaient qu'au rapport.** Juste, et
  c'est le même défaut que le bloquant : de la documentation au mauvais endroit. Les
  quatre familles (`#brosses .grille button` et `.cc-card button` à 42, `.cf-barre` à 26,
  `.cc-coche` à 15) sont **désormais commentées à leur site**.
- **[2] Deux nuanciers de 22 px, deux rayons opposés.** Juste : `#guides
  input[type='color']` montait à 8 pendant que `#studio .cd-pastille`, même nature et
  même hauteur, descendait à 4. **Corrigé** — le premier rejoint `--rayon-mini`.
- **[3] Le rayon des poignées posées SUR LE DESSIN double** (10 × 10 à 2 → 4 px). Le
  neutre reste tenu au sens strict (aucun jeton CANVAS touché), mais la garde a raison
  que ce n'était dit nulle part. **C'est maintenant écrit au site**, et versé au § 5 comme
  point à trancher à l'œil : si ça amollit un marqueur de précision, trois sites
  reviennent à 2 px sans toucher à l'échelle.
- **[4] Deux comptages de prose flottants.** Justes tous les deux, **corrigés** : la
  grille vaut pour **8** popovers et non 7 ; et « trois matériaux → un » était trop large,
  ce sont les deux matériaux TRANSLUCIDES qui fusionnent, `--charbon-plein` demeurant pour
  la Galerie comme le mandat le prévoit.

**Non emporté, sur consigne de la garde** : `#actions .hub-onglets` déborde de 7 px
(onglet « Aide » rogné). C'est un défaut de **contenu** — quatre onglets qui ne tiennent
pas dans 280 px — et non de boîte. **Réserve n° 2**, au front qui rouvrira le hub.

---

## 4. LES DÉVIATIONS, ET POURQUOI

**D1 — `#palette` reste à 200 px, `#couleur-fenetre` à 222 (règle 8).**
Le sélecteur de couleur est dimensionné par `VUE_W = 200` et `ROUE_D = VUE_W` dans
`src/palette.ts` (`sv.style.width`, `disque.style.width`) — **hors périmètre**. La
capture `avant-sombre-02` le montre : la roue occupe toute la largeur du panneau. À 280,
il resterait 60 px de vide à droite d'un disque non redimensionnable. **Fermer
complètement l'écart n° 23 demande de toucher `palette.ts`** — à verser à un autre front.

**D2 — `.pastilles button` reste à 26 px (règle 3). Régression trouvée à l'écran, puis
corrigée.** Passées à 28, les six pastilles de couleur **passaient à la ligne** : elles
demandent 6 × 28 + 5 × 8 = **208 px de contenu** pour un panneau qui n'en offre que 200
(conséquence directe de D1). Constaté dans `apres-sombre-02` avant correction, corrigé,
revérifié. Au passage, une pastille de couleur est un **nuancier**, pas un bouton de
l'échelle — elle rejoint `.cc-carre`, `.cc-hist` et `.cc-swatch`, exclus pour la même
raison : leur taille dit une surface d'encre, pas une cible de doigt.

**D3 — quatre jetons de rayon au lieu de trois** (`--rayon-mini: 4px`). Déviation
prévue par le mandat, motivée ci-dessus.

**D4 — `#blend-pop` (200), `#qm-choix` (220) et `#calque-menu`/`#groupe-menu` gardent
leur largeur.** Ce ne sont pas des popovers ancrés sous la barre mais des **menus
contextuels** posés au curseur par le code ; les élargir à 280 les rendrait plus larges
que ce qu'ils listent. Leur rayon, lui, rejoint bien l'échelle.

**D5 — hauteurs exclues de l'échelle des quatre.** `.cc-coche` (15, badge rond indicateur),
`.cc-carre`/`.cc-hist`/`.cc-swatch`/`.pastilles button` (nuanciers), les tuiles de 42
(`#brosses .grille button`, `.cc-card button`), `.cf-barre` (26, barre de titre et non
bouton), et tous les boutons définis par leur seul rembourrage — les convertir en
hauteurs fixes est une refonte, pas une consolidation. **Chaque choix est commenté au
site dans le patch.**

**D6 — la graisse 640 → 600, nuance visuelle.** Sur SF (macOS, police variable) l'écart
est d'un quarantième de graisse, invisible en pratique. Ailleurs, 640 tombait sur 700 —
c'est-à-dire **un cran plus gras que voulu**. 600 est la seule valeur qui rende la même
chose partout.

---

## 5. CE QUE REDA DOIT TRANCHER À L'ŒIL (4 points, par ordre d'importance)

1. **Le matériau unique à 0,88.** La T9 avait mesuré 0,94 pour les barres (« à cette
   opacité l'œuvre ne passe plus, et c'est juste ») et 0,80 pour les panneaux. L'option A
   les fond en un seul. Conséquence visible : **la barre haute laisse maintenant
   transparaître la teinte de l'œuvre** (visible dans le zoom de la barre, où le papier
   remonte en chaud à travers le `saturate(180%)`). C'est le seul endroit où la
   consolidation contredit une mesure documentée. Un repli d'un chiffre suffit si ça ne
   plaît pas : `--charbon` est écrit à un seul endroit.

2. **Le curseur d'un panneau redevient BLEU.** `--voile-fort` → `--accent` sur
   `.sel-rgl` et `#studio .reglage`. Le commentaire de la T9 défendait le gris pour que
   « l'accent reste le signe d'un état, pas d'un niveau » — l'argument tient, mais il
   n'était appliqué qu'à la moitié des curseurs (les deux autres étaient déjà bleus), et
   une règle à moitié tenue n'est pas une règle. **Si Reda préfère le gris, c'est un seul
   jeton à basculer pour les quatre.**

3. **La pastille d'un panneau ouvert devient un stade, pas un rond.** Conséquence de la
   règle 5 : le bouton garde ses 40 px et le rayon 999 en fait une pilule horizontale
   (40 × 34) au lieu d'un cercle (34 × 34). C'est le prix du non-décalage.

4. **Les poignées posées SUR LE DESSIN s'arrondissent** (parqué n° 3 de la garde). Les
   poignées de cadre de `#region-cadre` et `#refajust-cadre` (10 × 10) passent d'un rayon
   de 2 à 4 px, celle du rail d'ajustement (12 × 12) de 3 à 4. Les jetons du groupe CANVAS
   sont intacts — le neutre est tenu au sens strict — mais ce sont les seules surfaces
   touchées par la migration des rayons qui vivent **sur l'œuvre** et non sur le chrome,
   et un marqueur de précision qui s'adoucit, ça se juge à la main. Trois sites reviennent
   à 2 px sans toucher à l'échelle si le geste y perd.

---

## 6. COMPTE FINAL SUR LES 24 ÉCARTS DE LA FICHE § 6

**FERMÉS — 15** : n° 2 (les cinq blancs deviennent trois par dérivation), 5 (le 6 px
dominant), 6 (sidebar 9 px → `--rayon-petit`), 7 (les deux matériaux TRANSLUCIDES fondus en un ;
`--charbon-plein` demeure pour la Galerie, ce que le mandat prévoit
explicitement), 8 (flou mort de la Galerie), 9 (le décalage de la barre), 10 (neuf hauteurs → quatre), 11 (les deux
`accent-color`), 12 (trois traitements de titre → deux), 13 (la graisse 640), 14 (les
trois espaces de dépôt), 18 (le `.sep` mort), 19 (les deux pas de barre), 21 (les
z-index en doublon), 24 (les deux ancrages sous la barre).

**PARTIELLEMENT FERMÉS — 2** : n° 23 (largeurs : 7 popovers sur 9 alignés, `#palette` et
`#couleur-fenetre` bloqués par `VUE_W` — cf. D1) ; n° 17 (rembourrages : ceux des
popovers sont homogènes par `.popover`, ceux des menus et modales restent distincts).

**NON TRAITÉS — 7, et chacun pour une raison** :
- n° 1 (les 9 alias de voile) — les supprimer est un renommage de ~90 sites d'appel,
  c'est-à-dire une autre tranche ; les 3 rôles sont déjà la source unique.
- n° 3 (`--voile-canvas` = `--ombre-55`) et n° 4 (`--poignee-bord` = `--sur-accent`) —
  **doublons assumés à deux destins**, dont un appartient au groupe CANVAS : les fusionner
  serait une erreur, pas une consolidation.
- n° 15 (deux `.drag-ghost`) et n° 22 (deux damiers) — hors des 12 règles de l'option A.
- n° 16 (`.solo-chip` / `.sel-chip` opposées) — les couleurs opposées **disent deux états
  différents** dans le même en-tête ; c'est peut-être voulu, ça se tranche à l'œil.
- n° 20 (`--alerte` change de teinte entre thèmes) — c'est une décision de lisibilité déjà
  argumentée dans le fichier, pas une incohérence à corriger d'office.

---

## 7. RÉSERVE — la grille de largeurs attend que `palette.ts` s'ouvre

**Réserve n° 1 (la seule que la tranche laisse ouverte de son propre fait).**
`#palette` (200 px) et `#couleur-fenetre` (222 px) sont les **deux seuls popovers hors de
la grille 280 / 380**, et ils y resteront tant que le sélecteur de couleur sera
dimensionné en dur côté TypeScript :

```
src/palette.ts:563   const VUE_W = 200
src/palette.ts:570   const ROUE_D = VUE_W
src/palette.ts:1539  sv.style.width = `${VUE_W}px`
src/palette.ts:1729  disque.style.width = `${ROUE_D}px`
```

Le panneau ne fait pas 200 px parce qu'un designer l'a voulu : il fait 200 px parce que la
roue et le carré de picking font 200 px, posés en `style.width` sur chaque canvas. Les
élargir à 260 (280 − 20 de rembourrage) est **un changement de trois constantes**, pas une
refonte — mais il touche les surfaces de picking, donc le rapport 1:1 entre le bitmap et
sa boîte CSS, donc `contexteSurface` et la densité d'écran. Ça se fait avec le front qui
tient `palette.ts`, pas depuis une tranche d'habillage.

**Ce que ça coûte tant que ce n'est pas fait** : deux largeurs de panneau au lieu d'une
(200 et 222 pour le MÊME contenu — le dock et la fenêtre détachée du sélecteur ne
s'accordent déjà pas entre eux), et la contrainte se propage : c'est elle qui a forcé la
déviation D2 (les pastilles de couleur bloquées à 26 px, cf. § 4). **Le jour où
`palette.ts` s'ouvre, les trois se règlent ensemble** : `VUE_W = 260`, `#palette` et
`#couleur-fenetre` à 280, `.pastilles button` à 28 comme les autres boutons d'en-tête —
et l'écart n° 23 se ferme complètement.

---

## 8. RÉSERVE N° 2 — le hub Actions déborde par son CONTENU

**`#actions .hub-onglets` déborde sa boîte de 7 px** (l'onglet « Aide » est rogné à
droite). Mesuré identique AVANT et APRÈS, à largeur de panneau inchangée (280 dans les
deux cas) : ce n'est ni la grille de largeurs ni le fold qui le causent, c'est **le
contenu** — quatre libellés d'onglet qui ne tiennent pas dans 280 px. Le corriger demande
de toucher au texte ou aux métriques d'onglet, ce qui est un geste d'une autre nature que
l'habillage. **Réserve nommée, au front qui rouvrira le hub.** Visible dans
`avant-*-actions` comme dans `apres-*-actions`.

*(Le second constat de cette section — `#actions` haut de 1302 px au bas injoignable — a
été PRIS dans la tranche sur arbitrage de la garde : voir le fold au § 3 bis.)*
