# B4 — VIGNETTES RENDUES : ce qui est établi avant d'écrire une ligne

*Worktree `wt-arete-b4` sur `3e87781`. AUCUN code écrit — cette tranche est
ouverte, pas commencée. Ce qui suit est la reconnaissance faite au source.*

## 1. Le renderer existe DÉJÀ, mesuré, et il ne faut surtout pas en écrire un second

`src/brushstudio.ts` → `dessinerPad()` tessèle un trait d'essai avec le VRAI
`tessellateStroke` et le remplit dans un canvas 2D. C'est exactement le besoin
d'une vignette. Le reprendre plutôt que d'en écrire un jumeau est la leçon n°66,
et **son commentaire contient un piège déjà payé** :

> le remplissage par LOTS est le point de perf. Accumuler tout le trait dans UN
> chemin est **quadratique** — 7 000 triangles = 244 ms, 56 000 = 11,4 s. Par
> lots : 175 ms pour les mêmes 56 000, ×65. Et les lots **se chevauchent d'un
> triangle**, sinon un cheveu clair reste sur l'arête partagée.

Une vignette écrite naïvement (un `Path2D` par trait) retomberait dans le
quadratique et le cheveu clair. **La tranche doit donc EXTRAIRE ce remplissage
en une fonction partagée**, pas le recopier.

## 2. Les quatre contraintes du cadrage, et où chacune se joue

| contrainte | où |
|---|---|
| rendu UNE fois, en cache | cache par brosse, invalidé au réglage |
| la vignette suit le réglage de SA brosse | `tools.changed()` / `refreshControls` — le point où le modèle vient d'être écrit (depuis B3, **une seule porte** : `setFacet`) |
| le MÊME geste pour les 16 | une courbe en S à pression variable, constante de module — les différences visibles sont alors celles des BROSSES |
| sombre ET clair | la couleur du trait vient du thème, pas d'un littéral |

**Le point d'accroche est propre grâce à B3** : toutes les écritures passent par
`setFacet`, donc l'invalidation du cache a UN endroit et un seul. C'est la
tranche précédente qui rend celle-ci sûre.

## 3. Le budget à annoncer AVANT (exigence du cadrage)

Seize mini-traits tessellés au premier ouvert du popover. À mesurer sous verrou
avant de choisir entre *tout au premier ouvert* et *paresseux par brosse* — le
témoin node de la tranche T3 du zoom donne la méthode (compter les sommets d'un
trait court hors navigateur, sans Chrome).

## 4. Ce que le banc devra prouver

16 vignettes présentes · **16 empreintes DISTINCTES** (sinon on aura seize fois
le même trait) · la vignette d'une brosse change quand SON réglage change (et
celle des autres, non) · **NEUTRE : zéro pixel de différence sur le canvas** (le
popover est du DOM — le neutre au pixel de `banc-brosses` couvre déjà ce flanc,
avec sa prémisse « stockage vierge »).

---

# B4 — LE BUDGET, ANNONCÉ AVANT LA PREMIÈRE MESURE

*Écrit le 2026-08-19 à 21h1x, worktree `wt-arete-b4` sur `3e87781`, AVANT
d'avoir lancé le moindre chronomètre. Le cadrage l'exige, et il a raison : un
budget annoncé après coup n'est pas un budget, c'est une description.*

**Ce que j'annonce : la passe des SEIZE vignettes, au premier ouvert de la
bibliothèque, tient en moins de 50 ms — et elle tient dans UNE frame.**

Les deux moitiés comptent, et la seconde est celle que Reda voit :

- **≤ 50 ms** pour les seize tessellations + remplissages cumulés. C'est le
  chiffre du cadrage, repris tel quel ; je ne l'ai pas ajusté à ce que je
  pensais obtenir.
- **1 frame** : au premier `requestAnimationFrame` qui suit le tap sur le bouton
  de brosse, les seize tuiles portent de l'encre. C'est l'assertion de RENDU, et
  c'est elle qui gate — un nombre que le code se déclare à lui-même ne prouve
  rien tout seul (doctrine des bancs : le rendu prime sur le texte).

**Si le budget est dépassé**, le repli est écrit d'avance et il est déjà permis
par le cadrage : rendu PARESSEUX par brosse au premier affichage de chaque
tuile. Le mécanisme le porte sans réécriture (`vignettesSales` est un ensemble ;
il suffirait de n'en vider qu'une partie par frame).

**Ce que le budget ne couvre pas, et je le dis avant de mesurer** : le coût d'un
réglage TENU. Tirer le curseur de taille repeint UNE vignette par frame, jusqu'à
~120 fois par seconde. Ce n'est pas la même grandeur et je la mesurerai à part.

---

# B4 — LIVRÉ ET GELÉ (2026-08-19, 21h35)

`9 OK · 0 KO · 2 contre-preuves, 0 ratée` — `bancs/banc-vignettes.mjs`, joué sous
le jeton, témoin branché. **Les deux neutres tombent au bit** : le pad du Studio
`2026017131 == 2026017131` (3 691 px d'encre des deux côtés) et le canvas de
dessin `1519254299 == 1519254299` (160 000 px lus).

## 1. Ce qui est livré, en une phrase par pièce

| pièce | ce qu'elle fait |
|---|---|
| `brushstudio.ts` → **`peindreGeometrie`** exportée | le remplissage par lots chevauchants, EXTRAIT tel quel de `dessinerPad`, avec son commentaire mesuré (quadratique 244 ms / 11,4 s ; par lots ×65 ; le cheveu clair de l'arête partagée) et sa portée exacte |
| `tools.ts` → grille du popover | le libellé de deux lettres est REMPLACÉ par une toile qui couvre la tuile ; le nom passe en `title` **et** `aria-label` |
| `tools.ts` → `brushParams(pour = this.tool)` | un paramètre par défaut, pour que les seize se lisent par LE MÊME constructeur que le moteur |
| `tools.ts` → `refreshVignettes` / `dessinerVignettes` | cache par SIGNATURE, rAF à un coup, court-circuit popover fermé |
| `tools.ts` → `coutVignettes()` | la durée de la dernière passe, pour que le budget soit lisible |
| `bancs/banc-vignettes.mjs` | 9 cas + 2 contre-preuves |

**La colonne `label` de `BRUSHES` a disparu**, ses seize valeurs avec. B2 avait
écrit sa condamnation dans son propre commentaire (« la vraie réponse est la
vignette RENDUE — un emoji ou deux lettres, c'est le même aveu ») ; la laisser
aurait fait une donnée morte que personne ne lit. Le commentaire de la table dit
ce qui s'est passé.

## 2. LA DÉCISION DE LA TRANCHE — l'invalidation par SIGNATURE

Le cadrage disait : « l'invalidation a UN point d'accroche : `setFacet` ». Je l'ai
suivi sur le fond — un seul endroit, au moment de l'écriture, jamais par frame —
et je l'ai posé **un cran plus haut, sur `refreshControls`**, avec une comparaison
de signature plutôt qu'un marquage. Le pourquoi, parce que c'est un écart et
qu'il doit se défendre :

`setFacet` est la porte des CURSEURS. Ce ne sont pas les seules écritures de
brosse : `setTaper`, `setGrain`, `setTip`, `togglePressure`, `reinitialiserBrosse`
et le rappel d'un emplacement écrivent aussi, chacun par son setter, et tous
finissent par le même couple `refreshControls()` + `changed()`. S'accrocher à
`setFacet` seul aurait donné une vignette qui ne suit pas l'embout, ni les
fuseaux, ni la pression coupée — c'est-à-dire **exactement la faute de la 4.7**
(« le curseur Pointe bougeait sans rien changer au trait »), rejouée sur la
tuile.

Et je ne me suis pas contenté de câbler les six setters : je ne demande à
personne de se signaler. `refreshVignettes` **compare ce qui est peint à ce qui
devrait l'être**, en passant par le MÊME `brushParams` que le moteur. Un réglage
ajouté demain au profil entre dans la signature sans qu'on y pense — c'est la
garantie que le sous-objet `geo` a été créé pour donner côté moteur (leçon n°66),
réutilisée côté aperçu.

**Le prix, mesuré** (§ 4) : 0,029 ms par événement `input`, popover ouvert
seulement.

## 3. CE QUE LA VIGNETTE MONTRE, ET CE QU'ELLE NE MONTRE PAS

Montre : le profil GÉOMÉTRIQUE servi au moteur (taille, réponse à la pression,
lissage, fuseaux, pointe, embout) composé à l'OPACITÉ de la brosse.

Ne montre pas, et c'est écrit dans le code plutôt que sous-entendu : la chaîne
des réglages d'ENTRÉE — courbe de pression (4.4), dynamique de vitesse (4.5),
stabilisation (4.6), inclinaison (4.13). Ces quatre modules n'exposent leur
réglage que pour l'outil ACTIF ; les rejouer pour une brosse inactive demande de
leur ajouter une lecture par clef, dans quatre fichiers qui ne sont pas les
miens. Et deux d'entre eux ne diraient rien ici de toute façon : le geste de
démonstration a une vitesse constante par construction et une inclinaison nulle.

## 4. LES CHIFFRES

### 4.1 Budget annoncé ≤ 50 ms — tenu, avec ×2 de marge au pire

Dix mesures, sur quatre blocs, toutes sous le jeton :

| | ms déclarées pour 16 tuiles |
|---|---|
| min | **6,90** |
| médiane | ~16,5 |
| **max** | **24,40** (bloc 2, load 8,6 au démarrage) |

Et l'assertion qui gate n'est pas celle-là : **16/16 tuiles portent de l'encre à
la PREMIÈRE frame après le tap**, à chaque exécution. Le guetteur s'inscrit
derrière le rAF de la passe (microtâche du `MutationObserver`), donc si la passe
ne tenait pas dans la frame, l'encre manquerait.

**Le rendu PARESSEUX n'est donc pas nécessaire** et n'a pas été écrit — mais le
mécanisme le porte sans réécriture (`vignettesSales` est un ensemble ; il
suffirait de n'en vider qu'une partie par frame).

### 4.2 Le geste TENU — la grandeur que j'avais annoncée à part

Curseur de taille tiré, 200 crans, moyenne par `input` :

| | ms / événement |
|---|---|
| bibliothèque **fermée** (témoin) | 0,0965 |
| bibliothèque **ouverte** | 0,1255 |
| **prix des seize signatures** | **0,029** |

Et la passe de peinture d'**une** tuile, 30 mesures : **0,94 ms en moyenne, 1,3 ms
au pire**. À 120 crans/s, tout compris : **≈ 128 ms/s, soit 12,8 % d'un cœur**
pendant qu'un curseur est TENU, et zéro le reste du temps. Le chemin
pointeur→pixel ne le traverse jamais — la bibliothèque est fermée quand on
dessine.

### 4.3 Les deux sabotages — chacun fait rougir SON cas, et lui seul

| sabotage | ce qui rougit | ce que le banc affiche |
|---|---|---|
| `refreshVignettes()` retiré de `refreshControls` | **le cas 4 seul** (8 OK · 1 KO) | « tuiles changées : aucune · fusain 752440843→752440843 » |
| l'encre rendue à `'#000000'` en dur | **le cas 5 seul** (8 OK · 1 KO) | « inactives 0 → 0 · active Fusain 0 → 0 » |

Blob de `src/tools.ts` restauré à l'identique après chacun (`bb08a5f6`, relevé
avant et après).

## 5. TROIS DÉFAUTS TROUVÉS EN COURS DE ROUTE — deux d'instrument, un de produit

C'est la partie qui compte le plus, parce que deux d'entre eux sont la MÊME faute
que les trois tranches précédentes.

### 5.1 (instrument) `element.click()` n'ouvre pas la bibliothèque

Le premier jet ouvrait le popover par `document.getElementById('btn-brosse').click()`
en page. Les boutons du projet écoutent **`pointerdown`** (`press`), pas `click` :
le popover restait fermé, les seize toiles restaient vides, et le banc a rendu
`0/16 encrées · 1 empreinte distincte sur 16`. **C'est la quatrième fois de la
campagne des brosses que l'instrument ne joue pas le geste de Reda.** Tous les
gestes du banc passent maintenant par `page.click`.

⚠️ Et ce défaut était DÉJÀ dans `banc-brosses`, sans conséquence : son cas 1
appelle `el.click()` puis lit `querySelectorAll` — ce qui marche sur un popover
fermé, puisqu'un élément caché est parfaitement interrogeable. Il énumère donc
bien seize boutons sans jamais avoir ouvert la bibliothèque. Sans dommage
aujourd'hui ; à savoir si un jour ce cas veut regarder autre chose qu'une liste.

### 5.2 (instrument) le banc SUPPOSAIT quel outil était actif

Le neutre du pad tapait deux fois le Stylo — « le premier tap sélectionne, le
second ouvre l'éditeur ». Vrai, sauf que **le Stylo est l'outil d'usine** : sur
une page neuve il est déjà actif, donc le PREMIER tap ouvrait le Studio, ce qui
referme la bibliothèque (`closePopovers`), et le second attendait trente secondes
un bouton devenu invisible. On tape une fois, **on regarde**, on recommence si
besoin (`ouvrirStudioSurStylo`).

### 5.3 (produit) un canvas est un élément REMPLACÉ — les seize toiles faisaient 300 × 150

Posée en absolu avec `inset: 0` mais sans largeur, une toile **ne s'étire pas**
comme une div : elle prend sa taille INTRINSÈQUE, 300 × 150. Mesuré : seize
toiles de 300 × 150 débordant de tuiles de 65 × 42, chacune recouvrant ses
voisines — **pendant que les trois cas précédents rendaient VERT**, parce qu'ils
ne regardaient que l'encre et les empreintes.

C'est pour ça qu'il y a désormais un **cas 2 bis** qui compare les deux
rectangles. Corrigé par `width:100%;height:100%` en plus de `inset:0`.

## 6. CE QUE LE BANC N'A PAS PU DIRE — et que la planche-contact a dit

Après le correctif de 5.3, tout était vert : seize toiles encrées, seize
empreintes distinctes, seize rectangles justes. **Et cinq tuiles sur seize
étaient des taches.**

Cause : la tuile fait 42 px de haut, le Surligneur d'usine 22 px de LARGE. Quand
la demi-amplitude du S (8 px) est plus petite que la demi-largeur du trait
(11 px), les deux lobes de la courbe se recouvrent et fusionnent. Surligneur,
Fusain, Marqueur, Pinceau souple, Pinceau sec : cinq masses indistinguables —
c'est-à-dire exactement l'aveu que la vignette existe pour faire disparaître.

**Aucune assertion de ce banc ne pouvait le voir.** C'est l'image qui l'a dit.

Correctif : la demi-amplitude passe de 0,19 à **0,10 de la hauteur**. Le remède
écarté est nommé dans le code pour qu'on ne le reprenne pas — mettre les TAILLES
à l'échelle aurait fait mentir la vignette sur la seule chose qu'elle promet
(SES réglages réels) et aurait fait mentir aussi son suivi du curseur. **On
aplatit le geste, qui n'appartient à personne ; on ne touche pas à la brosse.**

Planches au scratchpad : `b4-grille-sombre.png`, `b4-grille-clair.png`,
`b4-grille-sombre-fusain.png`.

## 7. AUTO-CHECKLIST (docs/protocole-modif.md § 2)

1. **Unités (n°50)** — le geste est en px CSS de la tuile, les tailles de brosse
   en px de dessin, comme partout. La taille CSS de la toile est RE-DÉRIVÉE de sa
   taille en pixels d'appareil (`w = pw / dpr`), pas l'inverse : c'est la leçon du
   `mesurerPad` du Studio, reprise mot pour mot, sinon chaque `drawImage`
   rééchantillonne d'un demi-pixel.
2. **État transitoire (n°49)** — trois états neufs, tous bornés et tous remis :
   `vignettesSales` (vidé en fin de passe), `vignetteRaf` (remis à 0 dans son
   propre rappel), `vignetteBoite` (chaîne, réécrite). Aucun ne survit à une
   fermeture d'une façon qui compte.
3. **TDZ (n°11)** — `GESTE_VIGNETTE`, `gesteVignette`, `toileVignette` sont des
   constantes et déclarations de module, lues seulement depuis une méthode
   d'instance appelée après `install`.
4. **Boucle de fond (n°33/50)** — aucune. Le rAF est **à un coup** et n'est armé
   que si une signature a bougé ; `dessinerVignettes` sort à sa première ligne
   popover fermé, et ne se ré-arme jamais lui-même.
5. **Fondu et geste (n°47/41)** — sans objet : rien ne naît sur le canvas, rien ne
   se déplace.
6. **Vérité document vs rendu (n°48/43)** — c'est l'axe du banc : chaque cas lit
   les PIXELS de la toile, jamais l'existence de l'élément. Le premier jet a
   d'ailleurs été pris en flagrant délit par cette règle (§ 5.1).

**Chemin pointeur→pixel** : intact, et mesuré — neutre du canvas bit-identique
(`1519254299`). La seule addition sur un chemin partagé est
`brushParams(pour = this.tool)`, un paramètre par défaut ; `makeBrush` l'appelle
sans argument, au caractère près comme avant.

## 8. FIGÉ

- **`scratchpad/b4.patch`** — 665 l., blob **`f6ad546b`**, sur la base
  **`3e87781`** ; vérifié : appliqué sur un arbre témoin propre, il rend les deux
  blobs exacts ci-dessous, puis l'arbre a été restauré ;
- **`scratchpad/banc-vignettes.mjs`** — 600 l., blob **`5265283a`**, fichier NEUF
  à poser dans `bancs/` ;
- blobs des sources après application : `src/tools.ts` **`a1395708`** ·
  `src/brushstudio.ts` **`3995b7db`** ;
- `npx tsc --noEmit` : **0** · `npm run build` : vert.
- **Aucun autre fichier touché** : ni `index.html` (la toile s'habille par style
  en ligne, exprès), ni `main.ts`, ni `harnais.mjs`, ni un module moteur.

## 9. RÉSERVES — ce que je n'ai PAS prouvé

1. **Le ressenti.** Les planches sont en 1280 × 800, headless, `dpr = 1`. Sur le
   MacBook de Reda (`dpr = 2`) les toiles feront 131 × 84 px d'appareil et seront
   plus fines. Rien ne me dit que les cinq brosses larges lui plairont — elles
   sont LISIBLES, ce qui n'est pas la même chose que belles.
2. **La gomme n'a pas de vignette**, et c'est cohérent : elle n'est pas dans la
   grille (`CLES_BROSSE` l'exclut depuis B1 v2), elle a son bouton propre. Mais
   personne ne l'écrit nulle part.
3. **Le coût à `dpr = 2` n'est pas mesuré.** Les toiles quadruplent en pixels ;
   le remplissage est dominé par la construction du CHEMIN (nombre de triangles,
   invariant) et non par la rastérisation, donc je m'attends à un budget très
   voisin — mais **c'est une déduction, pas une mesure**.
4. **La signature repose sur `JSON.stringify(geo)`.** Elle suit donc l'ordre
   d'insertion des champs du littéral de `brushParams`. C'est stable
   aujourd'hui ; si quelqu'un rendait `geo` par un chemin qui réordonne les clefs,
   la signature changerait sans que rien ne change à l'écran — un repeint de trop,
   jamais un repeint de moins. Le sens de la faute est le bon, mais il est écrit
   ici et pas dans le code.
5. **Deux tuiles se ressemblent beaucoup** — Fusain et Pinceau sec rendent deux
   lentilles de tailles voisines. Elles sont distinctes au bit et à l'œil, mais
   c'est la paire la plus proche des seize. À l'arbitrage de Reda s'il la trouve
   ambiguë.

---

# B4 v2 — LE MICRO-ITEM DE LA GARDE, PLIÉ (22h15)

`12 OK · 0 KO · 3 contre-preuves, 0 ratée`. Trois cas neufs, une contre-preuve
neuve, un troisième sabotage. **Nouveau gel** — les blobs du § 8 sont périmés,
ceux du § 14 font foi.

## 10. LA NOTIFICATION DOUBLE — retirée des SEPT appelants

Fait EN PREMIER dans le patch, comme demandé. Les sept sites, tous dans
`tools.ts` :

| site | avant | après |
|---|---|---|
| curseur taille sidebar | `setFacet(…)` + `onChange()` | `setFacet(…)` |
| curseur opacité sidebar | idem | idem |
| curseur taille popover | idem | idem |
| curseur opacité popover | idem | idem |
| curseur lissage popover | idem | idem |
| `sizeStep` (⌘`[`/⌘`]`) | `setFacet(…)` + `this.changed()` | `setFacet(…)` |
| `opacityStep` (⇧⌘`[`/⇧⌘`]`) | idem | idem |

Il reste **un** `onChange()` dans le fichier, celui de `select()` — et il doit
rester : un changement d'OUTIL ne passe par aucune porte de réglage.
`this.changed()` n'est plus appelé que depuis huit setters, un par famille de
réglage (`setFacet`, `setTaper`, `setGrain`, `setTip`, `togglePressure`,
`setEraserMode`, `setEraserAllLayers`, `setSelMode`).

**AUCUNE NOTIFICATION N'EST PERDUE, et c'est la vérification qui manquerait
sinon.** `setFacet` a deux sorties anticipées (opacité hors brosse ; taille ou
lissage sur un outil sans réglages) — sur ces chemins il n'aurait PAS notifié, et
l'appelant, lui, notifiait quand même. J'ai vérifié les sept, un par un :

- `sideOpacity` et `opacitySlider` sont déjà gardés par `if (this.isBrush())` ;
- `streamlineSlider` sort lui-même sur `tool !== 'eraser' && !isBrush()` ;
- `sizeStep` sort sur `estOutilSelection`, `opacityStep` sur `!isBrush()` ;
- `sideSize` et `sizeSlider` ne sont pas gardés, mais `refreshControls` **grise**
  le curseur de taille sur un outil de sélection (`disabled = true`) — il n'émet
  alors aucun `input`.

Sur tout chemin réellement atteignable, `setFacet` notifie. Le retrait est donc
neutre au comportement, et il divise le travail par deux.

L'invariant de la l. 1313 porte désormais son second temps, avec le chiffre de la
garde (400 passages au lieu de 200 sur un glissement de 200 px, dont 200
`clearSelection` de trop) et la raison de l'exception de `select()`.

## 11. LE CAS 8 — et pourquoi il ne pouvait PAS être un compteur

Le lead demandait « un compteur posé sur `onChange` le temps du cas ». **Ce
compteur n'existe pas, et c'est démontrable au source** : le rappel est une
flèche créée en ligne dans `main.ts:3759` ; sa seule référence stockée est
`tools.changed`. Les sept gestionnaires, eux, fermaient sur le PARAMÈTRE
d'`install`, pas sur le champ. Remplacer `tools.changed` ne les intercepte donc
pas : le compteur aurait rendu **1 avant comme après le correctif**. Il aurait
été vert des deux côtés — un instrument qui ne distingue pas les deux états
qu'il prétend séparer.

Et il n'y a aucun effet à observer non plus : la garde l'a établi, les trois
actions du rappel sont idempotentes.

**Alors on mesure par l'ABSENCE, avec un témoin complice.** On neutralise
`tools.changed` (le remplaçant compte et ne rappelle PAS la flèche), et on
regarde si les effets du rappel se produisent quand même. S'ils se produisent,
c'est qu'un second notifiant existe — et c'est le seul moyen de le voir.

Le témoin est l'**anneau de gomme** : `main.ts` fait `updateEraserCursor(-100,
-100)` à chaque notification, ce qui EFFACE l'anneau que le dernier mouvement de
souris a laissé sous le curseur. Il vit sur la scène Pixi, donc il se lit dans
une **capture** — le rendu, pas un drapeau.

| exécution | porte appelée | anneau |
|---|---|---|
| **sain** | 1 fois | **192 → 192 px** — il survit ✓ |
| **sabotage** (`onChange()` du curseur sidebar remis) | 1 fois | **192 → 0 px** — effacé ✗ KO |
| contre-preuve (porte rebranchée) | — | **320 → 0 px** — TOMBE (bon) |

La contre-preuve est ce qui donne son poids à la ligne du haut : dans la MÊME
session, le même anneau, le même geste, l'anneau disparaît dès qu'une vraie
notification passe. Ce n'est donc pas un témoin insensible.

Blob de `src/tools.ts` restauré à l'identique après le sabotage (`016f65ac`,
relevé avant et après).

### 11.1 ⚠️ MA PROPRE CONTRE-PREUVE ÉTAIT COMPLAISANTE, et c'est le sabotage qui l'a dit

Premier jet : la contre-preuve réutilisait l'anneau du cas 8. Joué **sous
sabotage**, le cas 8 avait déjà effacé l'anneau ; la contre-preuve trouvait 0,
comparait 0 à 0, et **PASSAIT** — le harnais l'a marquée « BANC COMPLAISANT,
1 ratée ». Une contre-preuve sans garde de prémisse ment dans la seule exécution
où elle compte.

Corrigée : elle **repose son propre anneau** (mouvement de souris), vérifie qu'il
est là (> 50 px), et le DIT si ce n'est pas le cas au lieu de conclure. Rejouée
sous sabotage : `0 ratée`.

## 12. LES DEUX CAS DE L'ANGLE ANNONCÉ PAR LA GARDE

### 12.1 « distinctes au PIXEL EXPORTÉ, pas au DOM » → cas 3 bis

Les empreintes du cas 3 viennent de `getImageData`, c'est-à-dire de la MÉMOIRE
des toiles. Le cas 3 bis découpe les seize dans une **capture de la page**, au
rectangle de chaque tuile : elles ont donc traversé la composition — position,
empilement, opacité, feuille de style. **16 empreintes d'écran distinctes sur
16.**

C'est exactement la lecture qui aurait attrapé, seule, le défaut des toiles de
300 × 150 : en mémoire c'étaient seize dessins parfaits et distincts ; à l'écran
chacune recouvrait ses voisines. (La capture est renvoyée DANS la page pour y
être décodée par un `<img>` et un canvas hors écran — aucune dépendance de
décodage PNG côté node.)

### 12.2 « celle d'une brosse correspond à SON trait » → cas 3 ter

Le seul cas qui empêche seize jolis dessins SANS RAPPORT avec les brosses qu'ils
annoncent. On rejoue **le même geste, dans la même géométrie (65,5 × 42 px)**, sur
le VRAI canvas, brosse par brosse, et on compare l'ordre d'encre.

**ρ de Spearman = 0,994** (seuil 0,85), aucun trait muet.

```
vignettes : traceur < bille < monoligne < crayon < tech < pen  < plume < feutre
            < calligraphie < crayonGras < paint < pinceauSouple < pinceauSec
            < marqueur < fusain < highlight
toile     : traceur < bille < monoligne < crayon < tech < plume < pen  < feutre
            < crayonGras < calligraphie < paint < pinceauSouple < pinceauSec
            < marqueur < fusain < highlight
```

Deux inversions, toutes deux entre voisins immédiats (`pen`↔`plume`,
`crayonGras`↔`calligraphie`) ; les seize autres positions coïncident.

⚠️ **POURQUOI UN ORDRE ET NON UNE ÉGALITÉ**, dit avant le chiffre : le canvas
applique à l'ingestion la chaîne d'entrée que la vignette ne rejoue pas (courbe
de pression, dynamique de vitesse, stabilisation, inclinaison), et douze des
seize brosses ont une dynamique ou une inclinaison d'usine non nulle. Les
surfaces ne PEUVENT pas être égales. L'ordre, lui, doit tenir — et c'est
d'ailleurs par la dynamique de vitesse que s'explique le plus probablement
`pen`↔`plume` : la plume a la seule dynamique NÉGATIVE de la table (−0,20), elle
s'affine quand la main accélère.

## 13. AUTO-CHECKLIST — ce que le micro-item change

Rien aux six classes du § 7, à une ligne près : **classe 2 (état transitoire)** —
le retrait ne crée aucun état, il en RETIRE un implicite (« combien de fois la
notification est-elle partie ? » n'a plus qu'une réponse). **Chemin
pointeur→pixel** : les deux neutres sont rejoués et toujours au bit
(`2026017131`, `1519254299`).

## 14. GEL v2 — ⚠️ les blobs du § 8 sont PÉRIMÉS

- **`scratchpad/b4.patch`** — 738 l., blob **`45cd808e`**, base **`3e87781`** ;
  vérifié : appliqué sur un arbre témoin propre, il rend les deux blobs
  ci-dessous, puis l'arbre a été restauré à zéro modification ;
- **`scratchpad/banc-vignettes.mjs`** — 897 l., blob **`c69c79ab`**, fichier NEUF
  à poser dans `bancs/` ;
- blobs après application : `src/tools.ts` **`016f65ac`** ·
  `src/brushstudio.ts` **`3995b7db`** (inchangé depuis le gel v1) ;
- `npx tsc --noEmit` : **0** · `npm run build` : vert ;
- toujours **aucun autre fichier touché**.

## 15. RÉSERVES v2 — ce que je n'ai toujours PAS prouvé

Les cinq du § 9 tiennent. Deux de plus, nées du micro-item :

6. **Le gain du retrait n'est pas mesuré en temps.** Je démontre qu'il n'y a plus
   qu'une notification (cas 8 + sabotage) ; je n'ai pas chronométré les 200
   `clearSelection` économisés sur un glissement de 200 px. Le chiffre de la
   garde est un COMPTE, pas une durée, et je ne l'ai pas converti.
7. **Le cas 8 n'éprouve qu'UNE des sept portes** — le curseur de taille de la
   sidebar, sur la gomme. Les six autres sont tenues par la lecture et par le
   fait que le retrait est le même à l'identique dans les sept. Éprouver les sept
   demanderait sept fois le même montage (anneau, neutralisation, capture) pour
   la même mécanique ; je l'ai jugé disproportionné, mais c'est un choix, pas une
   preuve.

---

# B4 v3 — LES DEUX BORNES NOMMÉES, ET UN CORRECTIF REFUSÉ (22h40)

`12 OK · 0 KO · 3 contre-preuves, 0 ratée`. **Nouveau gel** — les blobs des § 8
et § 14 sont périmés, ceux du § 19 font foi. Le diff depuis v2 est **uniquement
du commentaire** : le runtime est bit-identique.

## 16. LE PLI (1) N'A PAS ÉTÉ FAIT, et c'est un refus argumenté

Demandé : « la vignette mappe la pression par `shapePressure` comme le pad du
Studio — le vrai correctif d'une ligne ». Le constat qui le motive est JUSTE : ma
justification (« vitesse constante, inclinaison nulle ») couvrait la dynamique et
l'inclinaison, **pas** la courbe, et la courbe DIRAIT quelque chose ici — la
pression du geste va de 0,35 à 1 puis retombe à 0,35.

**Mais la ligne d'une ligne ferait mentir quinze tuiles sur seize.**

`shapePressure(p)` ne prend pas de clef : il lit `lutActive` (`pressure.ts:281`),
une table de MODULE que **seul `setPressureTool` écrit**, au changement d'outil
(`pressure.ts:302`, appelé depuis `Tools.select`). Aucune lecture par clef n'est
exportée — `lireCourbe(portee)` et `estIdentitePortee(portee)` retombent eux
aussi sur `cleActive`. L'appeler dans `peindreVignette` passerait donc les SEIZE
vignettes par la courbe de la brosse **ACTIVE** : la tuile du Fusain dessinée
avec la courbe du Stylo.

**Et le banc proposé pour le vérifier ne pouvait pas le voir.** Sur installation
neuve toutes les courbes sont l'identité, donc `lutActive === null` et
`shapePressure` est l'identité STRICTE : les empreintes ne bougent pas, le tally
reste 12/0·3, vert. Ce vert prouve « la ligne ne fait rien quand la courbe ne
fait rien » — il ne dit RIEN du seul cas où la ligne agit, c'est-à-dire dès que
quelqu'un édite une courbe dans le Studio. C'est la forme exacte d'un banc
complaisant, et j'en ai déjà écrit un aujourd'hui (§ 11.1).

**Ce qu'il faudrait** : trois lignes dans `pressure.ts`, une lecture par clef
(`shapePressureDe(cle, p)`), sur le modèle d'`amplitude(cle)` que `dynamics.ts`
expose déjà (`dynamics.ts:328`). `pressure.ts` n'est pas dans mes fichiers :
l'arbitrage est remonté au lead.

**La troisième voie que j'ai regardée et écartée** : emprunter l'état —
`setPressureTool(kind)` autour de chaque tuile, restauration en `finally`. Elle
marche et ne touche aucun autre fichier, mais elle fait de la passe de vignettes
un SECOND écrivain d'un état de module dont le commentaire dit « appelé par
`Tools.select`, le seul endroit qui écrit `tools.tool` ». Installer ça en douce,
le jour même où la tranche voisine retire une double écriture pour la même
raison, aurait été incohérent.

## 17. LES DEUX BORNES DE « SES RÉGLAGES RÉELS » — nommées, et de natures différentes

Le commentaire les distingue désormais, parce que l'une se comble et l'autre pas.

**BORNE 1 — la courbe de pression : un manque comblable.** Raison ci-dessus,
correctif de trois lignes écrit noir sur blanc dans le code, pour que le prochain
lecteur n'ait pas à le redécouvrir.

**BORNE 2 — le grain : un mur.** `tessellate.ts` le dit lui-même sur le champ
`grain` : « le tessellateur ne le lit PAS : la géométrie d'un trait grainé est
exactement celle d'un trait lisse » — il est consommé par le SHADER, dans le
chunk. Une vignette est un canvas 2D : elle reçoit la même géométrie avec ou sans
grain. **Deux fusains, l'un grainé à 1 et l'autre à 0, rendent la MÊME vignette.**
Le champ voyage bien dans la signature (donc un changement de grain REPEINT la
tuile — vérifié par la garde) sans rien pouvoir changer à ses pixels. Le montrer
demanderait de rendre la tuile en WebGL par le vrai pipeline : une autre tranche.

⚠️ **Rectification d'un chiffre du brief** : **HUIT** brosses sur seize portent un
grain d'usine, pas sept. Comptées au source et listées dans le commentaire :
crayon 0,55 · crayonGras 0,8 · fusain 1 · bille 0,2 · marqueur 0,15 · feutre 0,1
· pinceauSouple 0,1 · pinceauSec 0,85. Les huit ont `defOpacity: 1`, donc aucune
n'est annulée par le refus translucide de `brushParams`.

## 18. LA REMARQUE STRUCTURELLE DE LA GARDE — reprise, parce qu'elle corrige mon § 12.2

**La correspondance tuile↔trait est épinglée par la STRUCTURE, pas par la
statistique.** Ce qui garantit qu'une tuile montre SA brosse, c'est que
`peindreVignette` appelle `this.brushParams(kind)` — le même constructeur que le
moteur, avec la clef de la tuile. Le ρ de 0,994 est un CONTRÔLE de cette
structure, pas sa preuve : **un échange entre deux voisins ne le ferait
pratiquement pas bouger**. Mes deux inversions observées (`pen`↔`plume`,
`crayonGras`↔`calligraphie`) en sont l'illustration — ρ ne les distingue pas
d'une erreur de câblage entre deux brosses adjacentes.

Le cas 3 ter garde donc sa valeur (il attraperait un câblage grossièrement faux,
et il attraperait des vignettes muettes) mais il ne remplace pas la lecture du
site d'appel. C'est une correction de ma formulation du § 12.2, pas un
affaiblissement du cas.

## 19. GEL v3 — ⚠️ les blobs des § 8 et § 14 sont PÉRIMÉS

- **`scratchpad/b4.patch`** — 769 l., blob **`e1bf1ccc`**, base **`3e87781`** ;
  chaîne re-vérifiée : appliqué sur un arbre témoin propre il rend les deux blobs
  ci-dessous, puis l'arbre a été rendu à 0 modification ;
- **`scratchpad/banc-vignettes.mjs`** — 897 l., blob **`c69c79ab`** (inchangé
  depuis v2) ;
- blobs après application : `src/tools.ts` **`f2852c64`** ·
  `src/brushstudio.ts` **`3995b7db`** (inchangé depuis v1) ;
- `npx tsc --noEmit` : **0** · `npm run build` : vert ; aucun autre fichier touché.

**Preuve de neutralité du pli v3** : les lignes de cas du rejeu sont
**identiques une à une** à celles du gel v2 — toutes les empreintes, tous les
comptes d'encre, les deux neutres (`2026017131`, `1519254299`), le ρ (0,994),
l'anneau (192 → 192). Le SEUL écart de tout le rapport est le budget déclaré
(4,70 ms au run v2, 16,20 ms au run v3), qui est de la charge machine et non du
comportement. C'est ce qu'on attend d'un diff qui ne contient que du commentaire.

Budget consolidé sur douze mesures : **4,70 ms min · 24,40 ms max**, pour 50
annoncés.

---

# B4 v4 — OPTION (A) : LA COURBE PAR CLEF (23h30)

`13 OK · 0 KO · 3 contre-preuves, 0 ratée`. **Gel v4** — les blobs des § 8, 14 et
19 sont périmés ; ceux du § 25 font foi. `pressure.ts` entre dans la liste.

## 20. LES TROIS LIGNES DE `pressure.ts`

`shapePressureDe(cle, p)` — la même transformation que `shapePressure`, pour une
brosse quelconque. Écrite sur le modèle exact d'`amplitude(cle)` de
`dynamics.ts` : deux modules voisins qui décrivent un réglage par brosse doivent
se lire pareil.

**Le corps est PARTAGÉ, pas dupliqué** : `appliquer(lut, p)` porte
l'interpolation, `shapePressure` et `shapePressureDe` ne sont que le choix de la
table. Une seconde copie de cette interpolation aurait dérivé le jour où l'une
des deux change, et rien ne l'aurait dit (leçon n°66). Le NEUTRE reste un
court-circuit à la première ligne pour les deux appelants, et le chemin chaud
passe toujours par `shapePressure`, qui lit la table déjà pointée — aucune
indexation par chaîne ajoutée au dessin.

Côté vignette, `peindreVignette` mappe la pression du geste par la clef de LA
TUILE, en COPIANT les points : `GESTE_VIGNETTE` est le geste commun aux seize,
l'écraser ferait porter à la deuxième tuile la courbe de la première.

## 21. LE TROU QUE MON PROPRE CAS A TROUVÉ — et qui n'était pas dans le mapping

Premier rejeu avec le mapping posé : **KO**. Le carré d'édition changeait, aucune
tuile ne bougeait.

Cause, et elle m'appartient : **`signatureVignette` est complète pour tout ce qui
passe par `brushParams` — c'est sa force et c'est sa BORNE.** La courbe de
pression ne passe pas par là : elle vit dans `pressure.ts`, par brosse. Le
mapping était bien posé ; c'est l'INVALIDATION qui ne savait pas. Sans elle, une
courbe éditée n'aurait jamais repeint une tuile.

Correctif : un abonnement DÉDIÉ à `onCourbeChange`, qui marque les seize sales.
Un second abonnement et non `suivreModeles`, qui porte aussi `onPopoverChange` —
y marquer les seize aurait tout repeint à chaque ouverture, c'est-à-dire supprimé
le cache. Il sur-invalide (il ignore quelle brosse a été éditée : le signal ne
porte pas de clef) et ça ne coûte rien : l'éditeur vit dans le STUDIO, qui ferme
la bibliothèque, donc la passe est court-circuitée pendant tout le glissement et
les quinze tuiles non concernées se repeignent à l'identique à la réouverture.

**La borne de la signature est maintenant écrite dans son propre commentaire** :
ce qui échappe à `brushParams` doit avoir son abonnement, comme la courbe et
comme le thème.

## 22. LE CAS 9, ET LES DEUX FOIS OÙ SON INSTRUMENT A MENTI

Le cas : on ouvre le Studio sur une brosse, section « Apple Pencil », on TIRE une
poignée dans le carré de la courbe, on referme, on rouvre la bibliothèque. SA
tuile doit changer, les quinze autres non.

**Mensonge n°1 — la prémisse regardait un dessin.** Elle prenait l'empreinte de
pixels du CARRÉ d'édition. Elle changeait bien… parce qu'un posé AJOUTE une
poignée, et qu'une poignée dessinée suffit à changer l'image. Le glissement, lui,
ne partait pas — les `mouseMoved` de CDP enchaînés sans respiration se perdent —
le nœud restait SUR la diagonale, la courbe restait numériquement l'identité, et
le cas accusait la vignette de ne pas suivre une courbe qui n'avait pas bougé.
**Un dessin peut changer sans que le modèle change.**

Diagnostic par sonde séparée (`b4-diag-courbe.mjs`), et c'est elle qui a tranché :
avec des respirations de 25 ms entre les mouvements, le stockage rend
`{"fusain":[[0,0],[0.5045,0.8184],[1,1]]}` — la poignée a bougé. Sans, elle
restait à `0.5, 0.5`.

**La prémisse est désormais le verdict du MODÈLE** : le bouton « Réinitialiser »
de la bibliothèque, grisé tant que la brosse est d'usine (`estUsine` inclut
`estIdentitePortee`, donc la courbe). Un bouton grisé qui s'allume ne ment pas.
C'est le même oracle que la garde de B2 avait trouvé « sous les yeux » pour le
cas du reset.

**Mensonge n°2 — le cas dépendait de l'état laissé par un autre.** Écrit sur le
Fusain, il ne pouvait plus rien mesurer : le cas 4 l'avait déjà porté à 52 px,
donc « Réinitialiser » était déjà allumé et la prémisse ne séparait plus rien.
Déplacé sur la **Plume d'encrage**, qu'aucun cas précédent ne touche. Trouvé en
relisant l'ordre des cas, pas au rouge — un cas qui dépend de l'état d'un autre
doit le dire, et celui-ci le dit maintenant dans son commentaire.

## 23. LES DEUX SABOTAGES DU CAS 9 — décisifs tous les deux

| sabotage | ce que le cas affiche |
|---|---|
| **S4 — la ligne NAÏVE** (`shapePressure`, l'outil actif) | **ONZE** tuiles changées au lieu d'une : Stylo, Pinceau, Surligneur, Crayon sec, Crayon gras, Stylo bille, Plume d'encrage, Plume calligraphique, Feutre, Pinceau souple, Pinceau sec — **KO** |
| **S5 — l'invalidation `onCourbeChange` retirée** | « tuiles changées : **aucune** », plume `1617145163 → 1617145163` — **KO** |

**S4 EST LA DÉMONSTRATION DE CE QUE LE REFUS ÉVITAIT** : la courbe de la Plume
appliquée à onze autres brosses. Et ses cinq exceptions s'expliquent toutes, ce
qui est la meilleure preuve que la mesure est juste — quatre sont les brosses
SANS pression d'usine (Stylo technique, Trait monoligne, Traceur technique,
Marqueur : `defPressure: false`, donc `thinning` à 0, donc la pression n'a aucun
effet), et la cinquième est le Fusain, que le cas 4 a porté à 52 px dans une
tuile de 42 — son trait sature la tuile, une modulation de pression n'en change
plus la silhouette.

Blob de `src/tools.ts` restauré à l'identique après chacun (`5caa9b98`).

## 24. CE QUE LE PLI CHANGE AUX BORNES

**Borne 1 est COMBLÉE** : le commentaire dit maintenant que la courbe EST
appliquée, par la clef de la tuile, et garde en ⚠️ ce qu'il ne faut pas écrire à
la place (`shapePressure`) avec la raison — pour que personne ne « simplifie »
dans six mois.

**Borne 2 tient** : le grain reste invisible sur une toile 2D, et le chiffre
rectifié est **8 brosses sur 16**.

**Les trois voisines restent hors champ, et c'est justifié** : la dynamique de
vitesse, la stabilisation et l'inclinaison ne diraient rien sur ce geste (vitesse
constante par construction, inclinaison nulle). C'est le raisonnement que le pli
a validé en creux : la courbe méritait d'être appliquée parce qu'elle DIT quelque
chose, les trois autres non.

## 25. GEL v4 — ⚠️ les blobs des § 8, 14 et 19 sont PÉRIMÉS

- **`scratchpad/b4.patch`** — 869 l., blob **`c5029181`**, base **`3e87781`** ;
  chaîne re-vérifiée sur un arbre témoin propre, puis l'arbre rendu à 0
  modification ;
- **`scratchpad/banc-vignettes.mjs`** — 1032 l., blob **`16eb9774`**, fichier NEUF
  à poser dans `bancs/` ;
- blobs après application — **TROIS fichiers désormais** :
  `src/tools.ts` **`5caa9b98`** · `src/brushstudio.ts` **`3995b7db`** (inchangé
  depuis v1) · `src/pressure.ts` **`eb3dbd60`** (NOUVEAU dans la liste) ;
- `npx tsc --noEmit` : **0** · `npm run build` : vert ;
- aucun autre fichier touché : ni `index.html`, ni `main.ts`, ni `harnais.mjs`,
  ni un module moteur.

## 26. RÉSERVES v4

Les sept des § 9 et § 15 tiennent, moins la n°6 de la borne 1 (comblée). Deux de
plus :

8. **Le coût du mapping n'est pas re-chronométré.** Il ajoute seize copies de
   vingt-deux points par passe de peinture — donc au premier ouvert et à chaque
   repeint, jamais dans `refreshVignettes`. Je l'attends sous le bruit des
   mesures précédentes (4,70 à 24,40 ms), mais **je ne l'ai pas remesuré** : la
   dernière campagne de budget date du gel v1.
9. **Le cas 9 n'éprouve qu'une brosse et qu'une portée.** Il tire la courbe « de
   cette brosse » sur la Plume. La portée GLOBALE (`portee: 'globale'`, six
   poignées, appliquée avant celle de la brosse) est cuite dans la même LUT par
   `construire`, donc elle est couverte par construction — mais elle n'est pas
   JOUÉE, et je ne l'affirme que par lecture.

---

# 27. LES TROIS VÉRIFICATIONS PRÉ-ANNONCÉES PAR LA GARDE — faites, avant son tour

Le lead a relayé les trois points que la garde contrôlera. Je les rends mesurés
plutôt que de les laisser à sa charge.

## 27.1 Neutralité à l'identité — au bit, et bien au-delà des seize valeurs d'encre

La garde annonce comparer les seize valeurs d'encre du gel v2 sur stockage
vierge. Elles sont **identiques une à une** :

```
v2 : pen 451 · paint 903 · tech 346 · highlight 1887 · crayon 319 · crayonGras 812
     · fusain 1856 · bille 190 · plume 463 · calligraphie 807 · monoligne 212
     · traceur 147 · marqueur 1294 · feutre 686 · pinceauSouple 1086 · pinceauSec 1253
v4 : … la même ligne, caractère pour caractère
```

Et j'ai poussé le contrôle plus loin que demandé : **sur les QUINZE cas communs
aux deux gels, ZÉRO mesure a changé** — toutes les empreintes de tuiles, les
seize empreintes d'écran, les deux neutres (`2026017131`, `1519254299`), ρ
(0,994), l'anneau (192 → 192). La seule ligne neuve du rapport est le cas 9. Les
deux seuls chiffres qui bougent sont les deux durées (`passe déclarée`,
`mur mutation→frame`), qui sont de la charge machine.

C'est ce qu'on attend d'une fonction qui est l'identité STRICTE quand la table
est nulle — et c'est vérifié, pas déduit.

## 27.2 Zéro écriture d'état dans les fonctions neuves

Le corps entier des deux ajouts, commentaires retirés :

```ts
export function shapePressureDe(cle: CleCourbe, p: number): number {
  return appliquer(luts[cle], p)
}
function appliquer(lut: Float64Array | null, p: number): number {
  if (lut === null) return p
  const t = !(p > 0) ? 0 : p >= 1 ? LUT_N - 1 : p * (LUT_N - 1)
  const i = t | 0
  const a = lut[i]!
  return a + (lut[i + 1]! - a) * (t - i)
}
```

Deux fonctions PURES : une lecture indexée, une interpolation, aucune
affectation. `grep` de toute écriture d'état de module ajoutée par le diff de
`pressure.ts` (`lutActive =`, `cleActive =`, `luts[…] =`, `sale =`, `parOutil`,
`globale =`) : **aucune ligne**. C'était le point qui m'avait fait écarter la
voie « emprunter l'état » ; il ne serait pas cohérent de le réintroduire par la
porte de derrière.

## 27.3 Le sabotage annoncé — déjà joué, et le cas DÉSIGNE les autres

La garde annonce rendre la fonction à `shapePressure` sans clef et exiger que le
cas rougisse **en désignant les quinze autres**. C'est le sabotage n°4 du § 23, et
il est déjà au dossier : le cas rougit et sa ligne « mesuré » **énumère nommément
les onze tuiles qui ont bougé** (Stylo, Pinceau, Surligneur, Crayon sec, Crayon
gras, Stylo bille, Plume d'encrage, Plume calligraphique, Feutre, Pinceau souple,
Pinceau sec).

⚠️ **Onze, et pas quinze — la différence est explicable et je la donne d'avance
plutôt que de la laisser passer pour une faiblesse du cas.** Cinq tuiles ne
peuvent pas bouger sous ce sabotage, pour deux raisons distinctes :

- **quatre** sont les brosses SANS pression d'usine — Stylo technique, Trait
  monoligne, Traceur technique, Marqueur (`defPressure: false`, donc `thinning`
  à 0 dans `brushParams`) : leur canal de largeur est mort, une pression modulée
  ne peut rien y changer ;
- **la cinquième** est le Fusain, que le cas 4 a porté à 52 px dans une tuile de
  42 : son trait sature la tuile, une modulation de pression n'en change plus la
  silhouette.

Le cas assert `bougesCourbe.length === 1`, donc onze suffisent amplement à le
faire tomber ; et les cinq exceptions, loin d'affaiblir la mesure, montrent
qu'elle suit la mécanique réelle du produit.
