BLOQUANT: non

> **CONFIRMATION FINALE SUR LE GEL** — patch `463e777c…`, blob `4da9a34e…`.
> Le bloquant est fermé, le fold est pris et **mieux fait que ce que j'avais
> demandé**, les quatre parqués sont pris. Je lève mon refus : **commit
> Consolidation.** Le détail de la revérification est en fin de fichier
> (§ CONFIRMATION), le corps ci-dessous est le compte rendu de la première passe,
> conservé comme trace.

---

# Garde adverse — tranche CONSOLIDATION (option A) — PREMIÈRE PASSE

Chaîne de preuve vérifiée d'abord : `design-a-consolidation.patch`
(sha256 `19d2670d…`) appliqué sur `942088f:index.html` reproduit
`blob-index-consolidation.html` (sha256 `a34e0b09…`) **au bit près**. Périmètre
réel : `index.html` seul, 267 insertions / 157 suppressions, **une** ligne de DOM
ajoutée (le second `<span class="sep">`), **zéro** ligne de `src/`.

Audit mené intégralement au diff. Le jeton de mesure est tenu par `garde-brosses`
depuis 19:26 ; je n'ai pas rejoué le bloc à l'écran (mandat n°6, conditionnel) —
aucun de mes constats n'en dépend.

---

## LE BLOQUANT — règle 7 à moitié appliquée, et sa prose dit le contraire

**`#rejeu-bandeau` reste à `top: 56px`** (`apres.html:1943`). C'est le seul
ancrage sous-barre qui n'a pas rejoint les 52 px, et rien ne le dit — ni au site,
ni au § 2, ni au § 3, ni parmi les déviations D1–D6.

Le rapport § 2 annonce pourtant règle 7 « **Un ancrage : 52 px pour tout** —
fait ». C'est faux, et le motif est exactement celui que le mandat me demandait de
chercher : la valeur est écrite à un endroit, un de ses lecteurs est resté ailleurs.

Trois éléments partagent la voie haute. Deux ont bougé, un non :

| élément | avant | après |
|---|---|---|
| `#sans-sauvegarde` | 56 | **52** |
| `#toast` | 56 | **52** |
| `#rejeu-bandeau` | 56 | **56** ← |

Trois conséquences, toutes vérifiables au fichier :

1. **Le bandeau de rejeu s'affiche 4 px plus bas que le toast**, au même endroit
   de l'écran. Ça ne se voit pas en superposition (ils sont rarement simultanés)
   mais en **séquence** : deux surfaces de la même voie qui ne s'alignent pas.

2. **Le dégagement n'est plus uniforme.** Le patch a suivi 56→52 en passant les
   deux règles de dégagement de 104 à 100 px — mais l'une des deux vise
   `#rejeu-bandeau`, qui n'a pas bougé. Son écart de dégagement tombe donc de
   48 px à **44**, quand celui de `#toast` reste à 48. Le pas de la voie, qui
   était régulier, ne l'est plus.

3. **Motif n°116 — la prose survit à ce qu'elle décrit.** Le commentaire de
   dégagement (`apres.html:1810-1812`), laissé intact, affirme encore : « Sans ces
   deux règles, trois éléments se superposent au pixel près à `top: 56px` ». Les
   trois ne sont plus à 56 : deux sont à 52. C'est le même défaut que le commit
   `2506a9a` que Reda vient de corriger.

Le § 3 croit avoir mesuré la voie : « `apres-sombre-toast-bandeau` montre la voie
haute qui tient : le bandeau d'alerte à 52, le toast repoussé à 100 ». Le
« bandeau » de cette capture est `#sans-sauvegarde`. **Le troisième occupant n'a
été ni déplacé, ni mesuré, ni nommé nulle part.**

**Correctif : une ligne** — `#rejeu-bandeau { top: 52px }` — plus le rafraîchisse-
ment du commentaire des lignes 1810-1812. Aucun risque : `z-index: 71`, aucune
surcharge JS (`src/rejeu.ts:676` ne touche pas la position), et le dégagement à
100 redevient cohérent avec celui du toast.

---

## CE QUE J'AI ESSAYÉ DE CASSER ET QUI TIENT

Je liste ce qui a résisté, parce que le reste de la tranche est solide et que le
bloquant ci-dessus ne doit pas en faire douter.

**Règle 2 — rayons.** Recompté indépendamment : 109 déclarations `border-radius`
avant, 109 après. **Zéro littéral survivant hors les six `50%`** (qui sont des
cercles, pas des rayons). La ventilation confirme le compte de l'auteur au site
près : +6 `--rayon`, +55 `--rayon-petit`, +14 `--rayon-mini`, +5
`--rayon-pastille` = **80 migrations**, exactement ce qu'il annonce. Les quatre
anciens `4px` sont reclassés sans changer un pixel sur trois d'entre eux.

**Règle 12 — le miroir clair, le point que je pensais le plus fragile.** J'ai
extrait les 66 jetons du bloc sombre et les 40 du bloc clair et je les ai
comparés un par un. Les trois jetons modifiés en sombre (`--charbon`, `--piste`,
`--surface-survol`) ont **tous les trois** leur contrepartie dans le bloc clair.
**Aucune couleur n'est définie d'un seul côté** — la classe de bug que le mandat
visait n'est pas présente.

Le retrait de `--panneau` du bloc clair m'a arrêté, puis s'est révélé correct :
`:root` et `html[data-apparence='clair']` désignent le **même élément** (`html`),
donc `--panneau: var(--charbon)` déclaré en `:root` se résout avec le `--charbon`
clair. Les dix jetons colorés jamais redéfinis en clair sont tous préexistants
(accent + groupe CANVAS), aucun n'est introduit par ce patch.

**Règle 11 — z-index.** Trois groupes de doublons subsistent après le patch (40,
50, 60) et j'ai d'abord cru tenir un « écart annoncé fermé qui ne l'est pas ».
Vérification faite dans la fiche : **l'écart n° 21 ne vise nommément que les
`z-index: 26` (×2) et `20` (×3)**, tous deux dédoublonnés. « Fermé » est exact ;
les doublons 40/50/60 sont préexistants et hors fiche. Constat neuf, parqué.

**Règle 5 — largeur constante.** Le `width: 34px` de `.ouvert` est bien supprimé,
pas neutralisé.

**Neutre absolu (mandat n°5).** Aucune ligne **modifiée** du patch ne porte
`--papier`, `--damier-*`, `--voile-canvas`, `--texte-canvas`, `--poignee-*`,
`COULEURS` ni `#f7f5f0`. Les jetons du groupe CANVAS sont intacts, `src/` n'est
pas touché, le DOM gagne une ligne et n'en perd aucune.

**Les 24 écarts — recompte indépendant.** J'arrive au **même partage que
l'auteur** : 15 fermés, 2 partiels (n° 17, n° 23), 7 non traités. Vérifiés un par
un au grep : n° 13 (plus aucun `font-weight: 640`), n° 11 (plus qu'un seul
`accent-color`, le `initial` de la sidebar étant la neutralisation délibérée du
curseur signature), n° 2 (les cinq blancs tiennent sur trois sources), n° 14 (les
trois `.drop-gap` convergent à `2px dashed` + `--rayon-petit`), n° 24 (`#reperes`
et `#calques` alignés à 52). **Aucun écart annoncé fermé ne reste ouvert** —
motif n°116 absent sur ce point précis.

**Règles 3, 8, 9, 10.** Tenues, et leurs déviations D1/D2/D3/D4 sont bien
documentées **au site** dans le patch, pas seulement au rapport.

---

## [PARQUÉ] — 4 points réels, non bloquants

**[PARQUÉ 1] — le § 4 D5 affirme une chose fausse sur son propre diff.**
« **Chaque choix est commenté au site dans le patch.** » Il ne l'est pas : les
tuiles de 42 (`#brosses .grille button:1136`, `#selecteur-couleur .cc-card
button:1623`), `.cf-barre` à 26 (`:1267`) et `.cc-coche` à 15 (`:1455`) n'ont
**aucun** commentaire de consolidation à leur site. Trois des cinq familles
d'exclusion de la règle 3 ne sont documentées qu'au rapport — qui ne survivra pas
à la tranche. Seule la déviation des pastilles est réellement écrite au fichier.

**[PARQUÉ 2] — deux nuanciers de même hauteur, deux rayons.**
`#guides input[type='color']` (46 × 22) passe de **4 à 8 px** de rayon, pendant
que `#studio .cd-pastille` (hauteur 22, même nature de nuancier) **descend** à
4 px. Le classement « par la taille de l'élément » revendiqué au rapport donne ici
deux réponses opposées pour la même taille, et c'est le seul des quatre anciens
`4px` qui change de valeur — silencieusement.

**[PARQUÉ 3] — la géométrie des poignées bouge, sur l'œuvre.**
`#refajust-cadre` et `#region-cadre` (poignées 10 × 10) passent de `2px` à
`--rayon-mini` (**4px**), et `#ajust-barre .aj-poignée` (12 × 12) de `3px` à 4.
Les *jetons* du groupe CANVAS sont intacts, donc le neutre est tenu au sens strict
du mandat — mais ce sont des surfaces posées **sur le dessin**, dont le rayon
double sur un carré de 10 px. Ce n'est mentionné nulle part.

**[PARQUÉ 4] — deux comptages de prose flottants**, tous deux dans le sens de la
modestie ou de l'inoffensif : le § 2 annonce la grille « fait pour **7** popovers »
quand j'en compte **8** à 280 px (+ `#calques` à 380) ; et le § 6 écrit « trois
matériaux → **un** » quand `--charbon-plein` demeure pour la Galerie — ce que le
mandat autorise pourtant explicitement (« + galerie sans backdrop-filter »), donc
c'est la formule qui est trop large, pas le travail.

---

## VERDICT

Une seule chose me fait refuser, et elle se corrige en une ligne : **la règle 7
n'est pas tenue** (`#rejeu-bandeau` à 56), la déviation est **silencieuse**, le
rapport affirme le contraire (« 52 px pour tout — fait »), et le commentaire
laissé en place raconte désormais un état qui n'existe plus. C'est la définition
même de la règle à moitié appliquée que le mandat m'a demandé de chercher.

Le reste de la tranche résiste à l'attaque : le miroir clair est complet, le
neutre est tenu, les 80 migrations de rayon sont exactes, le compte des 24 écarts
est honnête, et les déviations qui comptent sont écrites au site.

Après correction du bloquant (+ idéalement [PARQUÉ 1], qui est du même genre : de
la documentation qui vit au mauvais endroit), la tranche est bonne pour le gate
ressenti de Reda.

---

# ARBITRAGE AJOUTÉ — `#actions` à 1302 px sans défilement

**Décision : À PRENDRE dans cette tranche.** Trois faits l'imposent, un quatrième
en fixe la forme.

**1. Ce n'est pas une invention de design, c'est un oubli dans une série.** Onze
surfaces du fichier bornent déjà leur hauteur, dont **deux popovers frères de
`#actions`** qui portent exactement la ligne demandée, posée individuellement :
`#texte` (`max-height: 76vh; overflow: auto`) et `#reperes` (`70vh; auto`).
S'y ajoutent `#aide`, `#galerie`, `#qm-choix`, `#blend-pop` et `#calques`.
**`#actions` est le seul panneau plein de l'application sans borne.** Le prendre,
c'est aligner un membre manquant d'une série ; le parquer, c'est laisser la série
incomplète dans la tranche qui s'appelle « consolidation ».

**2. Le risque de dégât est nul, et je l'ai vérifié au lieu de le supposer.** Le
danger réel d'un `overflow` sur un popover, c'est le **caret** — la flèche vit à
`top: -7px`, hors de la boîte, et un `overflow` la décapite. C'est d'ailleurs
pourquoi `#calques` porte son `max-height` sur la boîte mais délègue son
`overflow` à `#calques .rangées` : l'architecture est volontaire. Or le caret
**n'existe que sur `#calques`** (`#calques::before`, et son commentaire le dit :
« posé ici sur le seul panneau Calques… avant d'être généralisé à onze »).
J'ai en outre balayé les **12 règles `#actions`** : aucune `position: absolute`,
aucune marge négative, aucun `::before`. **Rien ne sort de la boîte** — le fold
est sûr.

**3. La règle UX de Reda est la seule règle absolue du projet.** « Jamais d'état
sans indicateur ni sortie. » Un panneau de 1302 px dans une fenêtre de 900 dont le
bas est **injoignable** est un état sans sortie — pas un inconfort, une impasse.
Et le gate qui vient est un gate **manuel** : Reda va ouvrir les panneaux un par
un. Il ouvrira Partager, verra un panneau qui sort de l'écran, et l'imputera à la
tranche d'habillage — précisément parce que c'est elle qui vient de toucher à la
boîte des panneaux (largeur 280, ancrage 52, hauteur des onglets 29 → 28). Le
parquer garantit qu'il le trouvera à la main dans la tranche censée l'avoir vu.

**4. Mais ce n'est PAS « une ligne », et la question du lead touchait juste.**
Réponse nette : **l'ascenseur stylé n'est pas sur `.popover`**. Les quatre sites
qui stylent un ascenseur (`scrollbar-width: thin` + `scrollbar-color`) sont
`#selecteur-couleur .pal-rangées`, `.cc-compact`, `#calques .rangées` et
`#blend-pop .modes`. **`#texte` et `#reperes` défilent avec l'ascenseur par
défaut** — deux précédents déjà acceptés. Un `overflow` nu sur `#actions` serait
donc cohérent avec eux, mais laisserait un cinquième éparpillement debout.

## Le fold que je demande à l'auteur (via le lead — je n'écris rien moi-même)

Deux gestes, dans l'esprit exact de la tranche :

```css
/* dans #actions, après width: 280px */
max-height: calc(100vh - 64px);
overflow-y: auto;

/* dans .popover, une fois pour toutes */
scrollbar-width: thin;
scrollbar-color: var(--surface-haute) transparent;
```

La borne `calc(100vh - 64px)` n'est pas choisie au hasard : c'est **exactement
celle que la tranche vient d'écrire pour `#calques`** (52 d'ancrage + 12 de marge
basse). Elle réutilise la valeur au lieu d'en inventer une dixième — ce qui est
la définition du travail en cours. Et porter les deux lignes d'ascenseur sur
`.popover` style d'un coup `#texte`, `#reperes` et `#actions`, referme un
cinquième éparpillement, et **sert** la consolidation au lieu de la diluer.

## Trois conditions

- **Rejouer les 4 captures `*-actions`** (sombre + clair, avant + après) sous
  verrou : le fold change la hauteur du panneau, donc il périme précisément ces
  images-là. Le script est rejouable tel quel, le coût est de 4 PNG sur 24.
- **Vérifier le padding-bas à la capture.** `.popover` a `padding: 10px` ; le
  `padding-bottom` d'un conteneur scrollable est un piège WebKit classique. Si le
  dernier bouton colle au bord, c'est un `padding-bottom` à reposter sur le
  contenu, pas un échec du fold.
- **Ne PAS emporter le second constat du § 8** (`#actions .hub-onglets` déborde de
  7 px, l'onglet « Aide » rogné). Celui-là est un défaut de **contenu** — quatre
  onglets qui ne tiennent pas dans 280 px — et non de boîte. Il se corrige en
  touchant au texte ou aux métriques d'onglet, ce qui est un geste d'une autre
  nature. **Réserve nommée n° 2**, à verser au front qui rouvrira le hub.

---

# CONFIRMATION — revérification sur le gel

Tout ce qui suit est refait sur l'instantané gelé, sans reprendre un chiffre de
l'auteur. Aucun écran : les onze contrôles se tranchent au fichier, et le jeton de
mesure n'a pas eu à être pris.

## 1. Le gel lui-même — la chaîne tient, et je l'ai reconstruite

| pièce | annoncé | mesuré |
|---|---|---|
| patch | `463e777c…` | `463e777c102ccecd4f021d7a8fcc6ede335851f5885f3afb8c9bf119aa3fbf9a` ✓ |
| blob | `4da9a34e…` | `4da9a34ea30a2217f130b97ab518ec7c5aec545ff3bc7ce1d4cf4073334d3cf5` ✓ |
| diff | 343 / 159 | 343 insertions, 159 suppressions, **un seul fichier** ✓ |

`git show 942088f:index.html` + le patch → **`4da9a34e`, au bit**. Et le
déplacement de HEAD ne mord pas : `git diff 942088f be986ff -- index.html` est
**vide**, `index.html` est intact depuis la base du patch. La chaîne tient.

## 2. Mon bloquant — fermé, et fermé au bon endroit

`#rejeu-bandeau` porte `top: 52px`. Les **trois** occupants de la voie haute y
sont désormais (`#sans-sauvegarde`, `#toast`, `#rejeu-bandeau`), et les deux
dégagements valent 100 — donc **48 px pour les deux descendants**, le pas
redevenu régulier que je réclamais.

Le commentaire des lignes 1863-1866, que je signalais comme devenu faux, est
réécrit et dit maintenant vrai : « les trois occupants de la voie […] se
superposent au pixel près à `top: 52px` (CONSOLIDATION : 56 auparavant, pour les
trois) ». La sonde nomme les trois éléments, ce qu'elle ne faisait pas.

**Une précision, qui n'est pas un défaut de la tranche.** La sonde `apres` relève
en **sombre** `#toast = 44` et son dégagement à `92`, quand le **clair** relève
52 et 100. J'ai vérifié plutôt que de conclure : le CSS donne `#toast { top: 52px }`,
identique aux deux modes, et l'élément porte `translateY(-8px)` au repos, annulé
par `.visible`. **44 = 52 − 8** : la passe sombre a mesuré le toast **non
affiché**, la passe claire l'a saisi affiché. L'ancrage est bon des deux côtés ;
c'est la sonde qui n'est pas déterministe sur cet élément-là, pas le fichier.
À corriger dans le bloc de preuve (forcer `.visible` avant de lire), pas dans la
tranche. **Sans effet sur le verdict.**

## 3. Le fold — pris, et son second défaut est une vraie trouvaille

L'auteur a trouvé par sa sonde ce que ma lecture n'avait pas vu, et il a raison :
ma borne `calc(100vh - 64px)` laissait dépasser 10 px. **J'ai vérifié sa
justification au lieu de la croire** — c'est le point où un correctif peut
silencieusement empirer les choses.

Le raisonnement tient : il n'existe **aucun reset `box-sizing` global** dans le
fichier (six `box-sizing` seulement, tous explicites et locaux). `.popover` est
donc bien en **content-box**, la borne s'applique au contenu, et le rembourrage
(2 × 10) plus le liseré (2 × 1) s'ajoutent par-dessus. `− 22px` est **exact**, et
ce n'est pas un dixième chiffre : c'est la borne partagée `64` moins ce que la
boîte ajoute. Son refus de passer en `border-box` est juste aussi — à
`width: 280px` en border-box, `#actions` serait le seul de la grille à mesurer
280 de boîte quand ses huit voisins en mesurent 302.

Mesures de sa sonde, cohérentes **dans les deux modes** : boîte 836, contenu
1303, `defile = true`, `overflowY = auto`, **`horsEcran = −12`** (le panneau tient
dans la fenêtre) et **`respirationBasse = 11`** — le piège WebKit du
`padding-bottom` que j'avais posé en condition est **levé et chiffré**.

`.popover` porte les deux lignes d'ascenseur (`scrollbar-width: thin`,
`scrollbar-color`), donc `#texte`, `#reperes` et `#actions` sont stylés d'un coup
et le cinquième éparpillement est refermé. Mes trois conditions sont tenues : les
captures `*-actions` et `*-voie-haute` existent en avant/après × sombre/clair
(8 PNG), et le débordement de 7 px du `hub-onglets` est resté dehors — la sonde
le relève nommément comme constat, **réserve n° 2 assumée**.

## 4. Les quatre parqués — tous pris

- **[P1]** Les quatre sites d'exclusion de hauteur (`#brosses .grille button`,
  `.cc-card button`, `.cf-barre`, `.cc-coche`) portent chacun leur justification
  **au fichier**. La documentation ne vit plus dans un rapport jetable.
- **[P2]** `#guides input[type='color']` prend `--rayon-mini`, **et non**
  `--rayon-petit` : les deux nuanciers de hauteur 22 répondent enfin pareil, avec
  le commentaire qui nomme `#studio .cd-pastille`. Corrigé dans le sens que
  j'argumentais.
- **[P3]** Les poignées sont documentées par un commentaire qui dit exactement ce
  que je reprochais au silence : c'est le seul endroit où la migration touche une
  surface **posée sur le dessin**, les trois sites sont nommés, et le chemin de
  retour à 2 px est écrit.
- **[P4]** Les deux comptes sont redressés — « **8** popovers » et non 7, et
  « les deux matériaux **TRANSLUCIDES** fondus en un », `--charbon-plein`
  demeurant pour la Galerie.

## 5. Non-régressions — rien n'a été cassé en réparant

Rejouées telles quelles sur le gel : **zéro** littéral `border-radius` hors les
six `50%` ; **zéro** `font-weight: 640` ; **un** seul `accent-color`
(+ le `initial` délibéré de la sidebar) ; z-index 20/21/22 et 26/27 tenus, les
doublons 40/50/60 toujours hors fiche et parqués.

**Miroir clair, revérifié jeton par jeton sur les ajouts** : les cinq jetons
touchés en sombre ont tous leur contrepartie, et la recherche de couleurs neuves
définies d'un seul côté rend **AUCUNE**. La classe de bug visée par le mandat
reste absente.

**Neutre absolu** : le patch ne touche toujours qu'`index.html`, **aucune** ligne
modifiée ne porte un jeton du groupe CANVAS, et le DOM gagne toujours **une seule
ligne** (le `<span class="sep">`), zéro retirée.

## 6. Verdict

**Je lève mon refus.** Le défaut que j'avais trouvé est corrigé à la racine et
non contourné, la correction est sondée nommément, le fold est pris avec un
second défaut que l'auteur a trouvé lui-même et dont j'ai vérifié la
justification, et les quatre parqués sont fermés au fichier plutôt qu'au rapport.

**Commit Consolidation.** Restent, explicitement et par choix : la réserve n° 1
(`VUE_W` dans `palette.ts`, hors périmètre), la réserve n° 2 (`hub-onglets`
+7 px, défaut de contenu), les doublons de z-index 40/50/60 (préexistants, hors
fiche) et la sonde du toast à rendre déterministe. Aucun des quatre n'appartient
à cette tranche.
