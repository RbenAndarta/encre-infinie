BLOQUANT: oui

# Garde adverse — les CINQ PETITES LAMES, sur `d926bcf`

| lame | verdict | pourquoi |
|---|---|---|
| **1 · butée de zoom au ratio** | **BLOQUANT** | le toast annonce un chiffre FAUX sur tout document profond (mesuré) |
| **2 · verrou complet** | **PASSE** | rejoué, sabotage rejoué, pas de troisième porte de gomme |
| **3 · QuickShape 1 000 ms** | **BLOQUANT (prose seule)** | **un TROISIÈME site** encode encore 550 ms — et 5,5 px/s — dans `main.ts` |
| **4 · ⌘Z abandonne le chemin** | **BLOQUANT** | ⌘Z sur pile VIDE détruit le chemin sans rien annuler (mesuré) |
| **5 · lame droite DDA** | **PASSE** | correcte et mesurée ; le FILET est un chemin mort (n°58), parqué |

Worktree jetable `scratchpad/wt-lames`, serveur Vite **5219** (fermé en partant).

## Transversal — vérifié

**Build par préfixe : les cinq préfixes sont VERTS** (`tsc --noEmit` ET
`npm run build`, appliqués un par un depuis `d926bcf`) — 1 · 1+2 · 1+2+3 ·
1+2+3+4 · 1..5. Les cinq patchs s'appliquent dans l'ordre sans conflit.

**Tous les bancs rejoués, chiffre pour chiffre** :

| banc | annoncé | rejoué |
|---|---|---|
| `banc:clamp-zoom` | 12 OK · 2 CP | **identique** |
| `banc:verrou-gomme` | 10 OK · 2 CP | **identique** |
| `banc:verrou-gomme` **saboté** | 8 OK · **2 KO** | **identique** |
| `banc:quickshape` | 10 OK · 2 CP | **identique** |
| `banc:gestes-interrompus` | 23 OK · 3 CP | **identique** |
| `banc:lame-droite` | 6 OK · 2 CP, 8/64 = 12,5 % | **identique** |
| `banc:lame-droite` **saboté** | 5 OK · **1 KO** + 1 CP complaisante | **identique** (100 %) |
| `banc:cout-lasso` | 6 OK (57 ms ≤ 120 · 51,8 ms ≤ 100) | 6 OK — **55 ms · 49,6 ms** |
| `banc:cout-lame` | 11 OK (3,5 % · scan **5,8 ms**) | 11 OK — 3,5 % ✔ · scan **11,7 puis 12,1 ms** |

Les deux derniers écarts sont des temps, pas des invariants : les seuils
(≤ 120 / ≤ 100 / ≤ 22 ms) passent largement. Le **5,8 ms** de `cout-lame` n'est
pas reproductible ici — deux mesures à 11,7 et 12,1 ms.

**Chemin pointeur→pixel : RAS.** La butée s'évalue **par ÉVÉNEMENT de zoom**
(un `Math.min` et une comparaison dans `camera.zoomAt` ; `zoomAtDirect` y
délègue, donc molette ET pincement sont couverts), et l'ANNONCE **par frame**
(une lecture de booléen dans le ticker). `estVerrouille` = une lecture de champ
+ un `Map.get` (`layers.ts:824`), posé **avant** `strokeHitAt` : sur un trait
verrouillé il fait ÉCONOMISER le hit-test. Rien d'autre des cinq lames n'est
dans un `pointermove`.

---

## LAME 1 — BLOQUANT · le toast annonce un chiffre que le moteur ne fait pas

Mesuré sur ce build, document dont l'encre la plus profonde est à ×10^6 :

```
PROFOND au mur : tzoom 1.0e+15 · plafondZoom 1.0e+17
   toast affiché : « Zoom maximal atteint pour ce dessin (×10^17) »
```

**Le zoom s'arrête à 10^15 et l'annonce dit 10^17.** Le ticker
(`main.ts:14543`) formate `camera.plafondZoom` — le plafond de RATIO — alors que
la butée réellement appliquée est `min(plafondZoom, MAX_ZOOM)` (`camera.ts:250`).
C'est la lame elle-même qui a corrigé sa prose sur ce point (auto-correction
n°2) ; la correction est arrivée dans les commentaires et dans le banc, **pas
dans le seul endroit que Reda lise**.

Second effet, même racine, mesuré :

```
DOC ORDINAIRE (plafond 1e11) · redescente ×1,2 puis repoussée → aucun toast   ← latch OK
DOC PROFOND  (plafond 1e17) · redescente ×1,2 puis repoussée → toast À NOUVEAU ← latch DÉFAIT
```

Le ré-armement teste `camera.tzoom < camera.plafondZoom / 2` = `< 5e16`, ce qui
est vrai de TOUT `tzoom` sur un tel document : le latch anti-répétition ne joue
plus, alors qu'il joue exactement comme annoncé sur un document ordinaire.

**Correction (une grandeur, deux lecteurs)** : exposer la butée EFFECTIVE
(`min(plafondZoom, MAX_ZOOM)`) sur la caméra, et la lire pour le texte du toast
ET pour le ré-armement. Le reste de la lame n'a pas à bouger.

### Ce qui est VRAI, et que je confirme

- **Auto-correction n°2 — « `MAX_ZOOM` domine dès ×10^4 » : VRAIE.**
  `1e11 × m > 1e15 ⟺ m > 1e4`. Mesuré sur le document MIXTE que tu demandais
  (vieille encre ×1 + trait neuf à ×10^4) : `plafond 1.0e+15`, arrêt à `1.0e+15`
  — c'est-à-dire **exactement l'ancienne borne**. La lame est un no-op sur ce
  document, et la vieille encre ×1 s'y regarde au ratio 10^15 comme avant. Le
  choix du MAXIMUM est donc bien celui qui rouvre les parasites de l'encre
  ancienne — mais c'est ÉCRIT, en toutes lettres, au-dessus de `maxDrawZoomDoc`
  (« la butée promet “il reste quelque chose de propre à regarder”, pas “tout
  est propre” »). Compromis assumé et documenté : je ne le compte pas contre.
- **Auto-correction n°1 — les trois chemins d'écriture du plafond : VRAIE et
  complète.** `majPlafondZoom()` à l'évaluation du module (le correctif),
  `addStroke` (garde `drawZoom > maxDrawZoomDoc`), `appliquerBase` →
  `recalculerPlafondZoom()`. Le banc mesure `plafond 1.00e+11` sur un document
  `?seed=` — donc la branche qui manquait est bien couverte. Aucun quatrième
  chemin d'écriture du zoom ne contourne le clamp : `zoomAt` (molette),
  `zoomAtDirect` (pincement) qui y délègue, `fitTo` (patché). Les écritures
  directes de `tzoom` restantes (`fitMemo`, restauration de caméra, repère,
  rejeu, export) ne sont pas des gestes de zoom mais des RESTAURATIONS de poses
  déjà écrêtées.

**[PARQUÉ 1.a]** `fitTo` applique le plafond mais ne met PAS `buteeZoom` à jour :
un « Ajuster » qui tape le mur est muet, alors que la molette l'annonce.

---

## LAME 2 — PASSE

Banc rejoué (10 OK · 2 CP), sabotage rejoué (**8 OK · 2 KO**) : les deux moitiés
tombent séparément, la contre-preuve du déverrouillage tombe. Le banc n'est pas
complaisant.

**Troisième porte de gomme au trait : il n'y en a pas.** `eraseAt` est la SEULE
fonction de gomme au trait, appelée depuis deux sites (`main.ts:12084`
pointerdown, `main.ts:12492` pointermove) qui passent tous deux par les mêmes
deux boucles — donc par les deux `estVerrouille`. Ni le QuickMenu ni un geste
n'ont d'entrée parallèle.

**Le trou nommé (gomme pixel + `objLock`) est bien DIT dans le code**, pas
seulement au rapport : `main.ts:4683-4688`, au-dessus d'`eraseAt`.

**Le commentaire de `pileSousPointe` « vrai tel quel » : vérifié aux trois
sites** — `eraseAt` (deux branches), le viseur du clic (`main.ts:7956`),
l'Automatic (`main.ts:7282`). J'ai aussi vérifié la dimension que la phrase
n'annonce pas, la VISIBILITÉ : mesuré, la gomme au trait refuse elle aussi
l'encre d'un calque masqué (calque à `alpha 0`, trait intact après le passage).
La phrase tient.

**[PARQUÉ 2.a]** — **« Vider le calque » emporte un trait VERROUILLÉ** (mesuré :
`vivants [0,1] · verrouillés [1]` → `vivants []`). Atteignable par le panneau de
calques ET par le scrub à trois doigts. C'est ANTÉRIEUR à cette lame, c'est
annulable par ⌘Z, et c'est une commande de CALQUE et non de trait — mais c'est
le même motif (n°105) et le commentaire de la lame n'énumère que la gomme pixel
comme reste ouvert.

---

## LAME 3 — BLOQUANT (prose seule ; le comportement est juste)

**Le troisième site existe, et il est au déclencheur lui-même.**
`src/main.ts:14710`, dans le ticker, deux lignes au-dessus de l'appel :

> « QuickShape : la pointe est PRÉSENTE et immobile depuis **> 550 ms** → forme
> parfaite. […] et celui d'une main qui avance à moins de **5,5 px/s** »

**Deux chiffres faux sur la même ligne** : le seuil est 1 000 ms, et la lame
calcule elle-même la nouvelle vitesse critique à **3,00 px/s**. Quatrième site :
`src/main.ts:11791`, « bien avant les **550 ms** du maintien » (l'affirmation
reste vraie a fortiori, le chiffre non). La lame revendique explicitement
l'exhaustivité (« DEUX bancs encodaient 550, pas un », leçon n°116) : elle a
re-mesuré les deux bancs et laissé trois lignes de `main.ts`.

### Ce qui est juste, et que j'ai recalculé

- marges conservées : 750/550 = 1,3636 → **1 360** ms ; 900/550 = 1,6363 →
  **1 640** ms. Les deux bancs passent (10 OK et 23 OK).
- vitesses critiques : 3/0,550 = **5,45 px/s** ; 3/1,000 = **3,00 px/s**. Exact.
- **2a/2b mesurés des deux côtés de la frontière** : 4 px/s (1 px / 250 ms →
  3 px en 750 ms < 1 000) ⇒ `verrou = false` ; 2 px/s (0,2 px / 100 ms → 3 px en
  1 500 ms > 1 000) ⇒ `verrou = true`. L'arithmétique et la mesure concordent.
- **Pas de contradiction avec `docs/gate-manuel-constats.md:483`** (« ne PAS se
  contenter d'allonger les 550 ms ») : cet avertissement visait le défaut de
  PRÉSENCE (n°19), déjà fermé par `quickShapeArme()`. Cette lame est une
  décision de ressenti, pas un substitut à ce correctif.

---

## LAME 4 — BLOQUANT · ⌘Z sur une pile VIDE détruit le chemin sans rien annuler

Mesuré, document fraîchement chargé, outil sélection, un lasso laissé ouvert :

```
chemin ouvert          : {"chemin":49,"undo":false,"redo":false}
après ⌘Z (pile VIDE)   : {"chemin":null,"undo":false,"redo":false}
```

`History.undo()` sort en silence sur une pile vide (`history.ts:262`,
`const op = this.done.pop(); if (!op) return`). `abandonnerCheminOuvert()` étant
appelé AVANT, les 49 sommets meurent alors que **rien n'a été annulé** — et
`undo` était déjà `false` en sortant du lasso, donc c'est le PREMIER ⌘Z de
réflexe qui coûte le chemin, pas un cas tordu. Le ⇧⌘Z sur une pile de redo vide
a le même effet.

La lame promet le contraire, dans sa propre doc : « Elle est appelée APRÈS les
verrous de geste : **un dépilage REFUSÉ ne doit rien abandonner.** » Un `pop`
qui ne rend rien est le dépilage le plus refusé qui soit.

**Correction (une ligne par porte)** : n'abandonner que si le dépilage va
réellement avoir lieu —
`if (e.shiftKey ? history.canRedo() : history.canUndo()) abandonnerCheminOuvert()`,
et le symétrique dans `shellHooks.onUndo`/`onRedo`.

### Le reste de la lame est sain

Les deux portes sont bien APRÈS `ajustGele()` et `gestureActive()`
(`main.ts:3146` et `main.ts:17439`, après leurs deux gardes). Les autres sorties du n°49 sont
cohérentes : Échap et changement d'outil rendent déjà `chemin: null` (cas 14/15,
verts). Un REDO qui suit l'abandon ne ressuscite pas le chemin — normal, le
chemin n'est pas une op d'historique — et ne laisse aucun état incohérent
(mesuré : `sel 0`, `enAttente 0`). Ce n'est bien pas `fermerChemin` : le toast
« Sélection fermée — N traits » ne part pas.

---

## LAME 5 — PASSE, avec un [PARQUÉ] qui a un chiffre

Le DDA est correct et la mesure du rapport est exacte : **8/64 = 12,5 %** contre
100 % à la bbox pleine. Le banc prend bien l'**OBLIQUE** (la géométrie
auto-corrigée n°3 est la bonne : la diagonale, pas l'horizontale, dont la bbox
est plate et que le pré-filtre traite déjà). Les deux bancs de la grille
PARTAGÉE sont verts et ne bougent pas (`cout-lasso` 6 OK, `cout-lame` 11 OK).

**[PARQUÉ 5.a] LE FILET EST UN CHEMIN MORT (leçon n°58) — mesuré.** J'ai
instrumenté `marquerBbox()` et joué douze géométries : lasso rond de 60 sommets,
les deux diagonales extrêmes de la fenêtre, une verticale pure, une horizontale
pure, un polygone à sommets DUPLIQUÉS (arête de longueur nulle), une rature de
400 sommets, cinq lames droites dont une dégénérée d'1 px, et une rature de
260 sommets à la lame :

```
728 arêtes marchées · filet emprunté 0 fois
```

Et il est **inatteignable par construction**, pas seulement non rencontré : aux
DEUX sites d'appel la grille est construite sur la bbox du polygone LUI-MÊME
(`main.ts:5836` et `main.ts:6759`), donc la marche ne peut pas en sortir ; elle
est monotone sur les deux axes ; et le budget `nx + ny + 4` dépasse la longueur
maximale d'un chemin, `nx + ny − 2`.

**Le filet est juste quand on le force** — je l'ai exercé en mettant le budget à
zéro : la coupe rend le MÊME document (8 traits tranchés, 73 vivants), seule la
discrimination retombe à 100 %. C'est donc un repli correct, mais muet et jamais
emprunté. **Correction suggérée** : soit un `console.warn` (un filet qui se
déclenche sans le dire est un défaut qui attend), soit un cas de banc qui
l'atteint par une géométrie injectée (coordonnée `NaN`/`Infinity`), soit
l'assumer comme assertion et l'écrire.

---

## Récapitulatif des [PARQUÉ]

1. **1.a** — `fitTo` écrête sans lever `buteeZoom` : « Ajuster » tape le mur en silence.
2. **2.a** — « Vider le calque » (panneau + scrub 3 doigts) emporte un trait verrouillé (mesuré, annulable, antérieur).
3. **5.a** — le filet du DDA : 0 emprunt sur 728 arêtes, inatteignable par construction, muet s'il se déclenchait.
4. Rapport — `banc:cout-lame` « scan 5,8 ms » non reproductible (11,7 et 12,1 ms ici) ; seuil ≤ 22 ms largement tenu.
