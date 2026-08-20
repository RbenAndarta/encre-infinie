# Les paris non mesurés — rapport au fil de l'eau

Branche `vague10-theme`, HEAD `051cbb2`. **MESURE SEULE, aucune correction.**
Sondes au scratchpad uniquement. Rien dans `src/`, rien dans `bancs/`.

**Prémisse d'instrument** : les sondes tournent SANS `?seed=`, dans un contexte
Playwright neuf — IndexedDB y est VIERGE (0 trait, base « encre-infinie »
fraîche) et ACTIVE, et elle meurt avec le navigateur. Le document de Reda, qui
vit dans SON profil Chrome, n'est jamais touché. C'est ce qui rend les paris 1
et 2 jouables : `?seed=1` couperait la persistance qu'ils mesurent.

| pari | verdict |
|---|---|
| 1. Ce qui survit à un APERÇU ARMÉ | **VERT** (4 chemins sur 4) |
| 2. La rafale IndexedDB (514 traits) | **VERT** sur ce qui était demandé — **1 ROUGE** trouvé à côté |
| 3. L'undo d'un `split` à ~448 groupes | **VERT** (3 ms, intégrité parfaite) |
| 4. La réjection de paume | **ROUGE** — elle n'existe pas, et une paume brève DÉTRUIT deux traits |

---

## Pari 1 — ce qui survit à un aperçu armé : **VERT**

**La scène** : 4 traits horizontaux (123 flottants chacun), lasso rectangulaire
à cheval sur leur milieu → 4 découpes en attente, `previewSplit` levé sur les 4,
`pris: [37,63 %, 75,25 %]` par trait. Document intact : 4 traits, ids [0,1,2,3],
empreinte `cf11254e`.

**Note de vocabulaire** : il n'existe AUCUN raccourci ⌘S dans le code (grep
`metaKey` + `'s'` : rien). L'export `.encre` part du bouton `#exp-encre`, et
`__encre.encreExporter()` appelle la MÊME fonction `exporterEncre` — c'est donc
bien le chemin de l'utilisateur qui est mesuré.

### 1a — l'export `.encre` : le PARENT ENTIER, prouvé par ENSEMBLES

Fichier relu en Node par un décodeur indépendant (gunzip + `DataView`, écrit
depuis la description du conteneur en tête de `src/encre.ts`).

| | sans aperçu | aperçu ARMÉ |
|---|---|---|
| traits dans le fichier | 4 | **4** |
| octets | 1 171 | **1 171** |
| flottants par trait | 123 · 123 · 123 · 123 | **123 · 123 · 123 · 123** |
| `ox/oy/order/layerId` | −340/−140/0/0 … | **identiques** |

Comparaison par ENSEMBLES de clefs `n|ox|oy|order|layerId` (leçon n°103, pas par
cardinaux) : **0 manquant, 0 surnuméraire**. Le fichier contient les quatre
PARENTS ENTIERS, jamais un morceau. Et l'export **ne consomme pas** l'aperçu :
`enAttente` vaut encore 4 après.

### 1b — Galerie A→B→A, et rechargement

| chemin | aperçu après | empreinte A | ids |
|---|---|---|---|
| `nouveau()` puis `ouvrir(A)` (148 + 165 ms) | **abandonné** (0) | `cf11254e` → `cf11254e` | [0,1,2,3] → [0,1,2,3] |
| rechargement de page | **abandonné** (0) | `cf11254e` → `cf11254e` | [0,1,2,3] → [0,1,2,3] |

Zéro erreur de page. C'est le comportement juste : l'aperçu est une INTENTION,
pas un état de document — il ne survit pas à une navigation, et rien n'est perdu.
Le chemin est explicite dans le code : `changerBaseDocument` fait
`persist.flushNow()` AVANT `persist.close()`, puis `viderDocument()` qui appelle
`clearSelection()` → `cancelPendingSplits()`.

### 1c — rejeu vidéo avec l'aperçu armé

`rejouer(2 s)` : **4 traits, 70 images, 3 237 ms, `retardMs` 0, `palierMaxMs`
3,6, `frameMaxMs` 3,7, 20 287 octets de WebM**. Après le rejeu, le document est
INCHANGÉ (`cf11254e`, 4 traits) **et l'aperçu est toujours armé** (`enAttente` 4,
`previewSplit` sur les 4). Le rejeu reconstruit dans un champ SÉPARÉ
(`stack.rejeuDebut()` / `rejeuFin(memo)`) : le champ réel, d'où le parent est
sorti, n'est pas touché.

### 1d — import `.encre` (remplacement) avec l'aperçu armé

`encreImporter` : `ok`, 4 traits, 1 calque, 0 avertissement, copie de sécurité
prise (`encre-sauvegarde-2026-08-19-0457.encre`), **9,2 ms**. L'aperçu est
proprement abandonné (`enAttente` 0), le document est identique (`cf11254e`).

### Ce que je n'ai PAS mesuré dans le pari 1

- Le cas **GOMME PIXEL à cheval** : elle entre dans `pendingSplits` **sans**
  lever `previewSplit` (`main.ts:8653-8657`). Le chemin d'export est pourtant le
  même (`documentPourEncre` ne filtre que `deleted`), donc le raisonnement porte
  — mais ce n'est pas une mesure, et je le dis.
- ⌘Z pendant un aperçu armé : hors de la liste du pari.

---

## Pari 2 — la rafale IndexedDB : **VERT** sur la question posée, **1 ROUGE** à côté

### 2a — la rafale de collage (⌘C), ce qui était demandé

Instrument : `IDBDatabase.prototype.transaction` et `IDBObjectStore.prototype.put`
enveloppés DANS LA PAGE par la sonde (`addEventListener`, jamais `oncomplete` —
`flushNow` écrit `tx.oncomplete`, et une sonde qui l'écraserait casserait le code
qu'elle observe), plus un enregistreur de `requestAnimationFrame`.

| grandeur | mesure |
|---|---|
| ⌘C sur 257 traits sélectionnés | **+257 traits neufs en 7 à 14 ms** |
| écriture avant t+400 ms | **aucune** (le débounce tient) |
| première écriture | **t+800 ms**, UNE transaction |
| `put` dans cette transaction | **259** (257 traits + camera + layers) |
| durée `t0 → complete` | **11,4 à 16,8 ms** |
| frames pendant la fenêtre | 184-187 · médiane **16,7 ms** · p95 **18,2 ms** · MAX **18,7 ms** |
| frames > 33 ms | **0** |
| intégrité après rechargement | empreinte identique, 771/771 traits, 3/3 calques |

**Le ticker n'est jamais bloqué.** Une écriture de 259 clefs coûte 12-17 ms
d'IndexedDB, hors du thread de rendu.

### 2b — le débounce est un RESET, pas un plafond (mesuré)

`markDirty` appelle `schedule()`, qui fait `clearTimeout` + `setTimeout(800)`
(`persist.ts:275-278`, `:402-408`). Conséquence mesurée :

| | mesure |
|---|---|
| tracé CONTINU de 600 traits | **19 992 ms** |
| écritures IndexedDB **pendant** | **0** |
| première écriture | **830 ms après le dernier trait** |
| cette transaction | **601 `put`, 24,1 ms** |
| frames sur 1 370 | médiane 16,7 · p95 17,0 · MAX **18,7 ms** · > 33 ms : **0** |
| intégrité après rechargement | `fd4fb103` → `fd4fb103`, 600/600 |

Vingt secondes de tracé sans une pause de 800 ms = **rien sur le disque**. La
fenêtre d'exposition n'a pas de plafond : elle dure aussi longtemps que la main
ne s'arrête pas. Ce n'est pas un bug — c'est ce qui tient l'écriture hors du
chemin chaud — mais c'est le chiffre que personne n'avait.

### 2c — ROUGE : une écriture avortée perd les traits EN SILENCE, définitivement

**Le code, d'abord.** `flush()` (`src/persist.ts:479-531`) émet ses `put` puis
fait `this.dirty.clear()` **synchronement, avant le commit**. Et le chemin
DÉBOUNCÉ n'installe **aucun** gestionnaire : `schedule()` appelle `this.flush()`
et ignore la transaction rendue. `flushNow()`, lui, pose un `tx.onerror` — qui
`console.warn` et résout, sans rien remarquer ni rien re-marquer.

**La mesure.** Un seul avortement forcé (`transaction.abort()` après les `put`,
soit ce que ferait un quota atteint ou une base abîmée) :

| étape | mémoire | disque |
|---|---|---|
| lot 1 — 40 traits | 40 | `complete:41` |
| lot 2 — 20 traits, **avortement** | 60 | **`ABORT:20`** |
| lot 3 — 5 traits | 65 | `complete:5` — les 20 ne sont **plus** dans `dirty` |
| **après rechargement** | 65 | **45** |

**20 traits perdus.** Et le silence est total : `#sans-sauvegarde` reste `hidden`,
`document.body.classList` sans `sans-sauvegarde`, **0 message de console, 0
`pageerror`**. Rien ne re-marquera jamais ces traits : la prochaine écriture ne
porte que les 5 suivants.

*Géométrie minimale* : une transaction d'autosave qui avorte, une seule fois.
*Déclencheur réel* : quota d'IndexedDB atteint, éviction de stockage par le
navigateur, base abîmée. Ce n'est PAS un défaut de l'usage nominal — c'est un
défaut du chemin d'échec, et c'est textuellement la forme de la leçon n°36.
Le bandeau `suspendreSauvegarde()` existe déjà : il n'est simplement jamais
appelé depuis ce chemin. **Non corrigé, conformément au mandat.**

---

## Pari 3 — l'undo d'un `split` à ~450 groupes : **VERT**

### La route pour y arriver (et ce qu'elle a révélé)

`PREVIEW_MAX = 64` (`main.ts:1773`) plafonne les découpes en attente — mais il
teste `previewSplits.size`, c'est-à-dire les HÔTES D'APERÇU. Or un trait de
GOMME entre dans `pendingSplits` **sans jamais ouvrir d'aperçu**
(`main.ts:8653-8657`). Mesuré, à scène rigoureusement égale, 100 traits verticaux
traversés par la même bande :

| outil | `decoupesEnAttente` | avertissement |
|---|---|---|
| pinceau | **64** (plafonné), 38 pris entiers | `[encre] découpe : 38 traits pris ENTIERS (plafond d'aperçus 64)` + toast |
| gomme | **102** (non plafonné) | **aucun** |

Le plafond ne borne donc pas `pendingSplits` pour la gomme. Sa raison d'être est
le coût PAR FRAME d'un hôte d'aperçu, que la gomme n'a pas — la dérogation se
défend. Mais elle est la seule route qui mène à l'entrée `split` massive du pari,
et elle n'est **écrite nulle part**.

### Les chiffres

Scène : 6 traits d'encre épais + **450 traits de gomme** verticaux, une bande de
lasso en travers → **452 découpes en attente**. ⌘G matérialise (`split`) puis
pousse `group` — deux entrées d'historique distinctes, donc le `split` est
mesurable SEUL.

| geste | durée | gap de frame MAX | frames > 33 ms |
|---|---|---|---|
| ⌘G (matérialise 452 + groupe) | **35 ms** | 18,7 ms | **0** |
| ⌘Z n°1 (le `group`) | 136 ms | 18,4 ms | 0 |
| **⌘Z n°2 — l'entrée `split` (452 groupes, 1 354 morceaux)** | **3 ms** | **18,3 ms** | **0** |
| ⌘⇧Z (redo) | 201 ms | 16,9 ms | 0 |

### L'intégrité, par ENSEMBLES d'ids (leçon n°103)

| | attendu | mesuré |
|---|---|---|
| parents revenus | 457 | **457 · 0 manquant** |
| morceaux encore vivants | 0 | **0** sur 1 354 |
| intrus (vivants qui n'étaient pas parents) | 0 | **0** |
| encre / gommes | 7 / 450 | **7 / 450** |
| découpes en attente après undo | 0 | **0** |
| redo : morceaux revenus | 1 354 | **1 354** · parents restants **0/452** |

Rien à signaler. L'undo d'un `split` massif est instantané et exact.

---

## Pari 4 — la réjection de paume : **ROUGE**

### Elle n'existe pas — vérifié au code

- `pointerType` n'apparaît dans le chemin de dessin de `main.ts` que pour
  CHOISIR LA BROSSE (`makeBrush(e.pointerType)`, `:11916-11925`) et pour l'overlay
  de debug. **Aucun filtre** : un contact `touch` entre dans le tracé exactement
  comme un stylet.
- `src/nav.ts` ne connaît le tactile que par le NOMBRE de contacts (`:624`, `:680`,
  `:756`, `:912`) — jamais par la taille, la forme ou la simultanéité.
- **Aucune préférence** dans `src/prefs.ts` / `src/gestes.ts` ne permet de couper
  le dessin au doigt (l'équivalent Procreate de « Disable touch actions »).
- Le commit `c044a14` le dit lui-même : « HÉRITÉ, non introduit ici : **aucune
  réjection de paume** dans l'ingestion. »

### Ce qui se passe vraiment — cinq variantes, contexte tactile RÉEL

Contexte Playwright `hasTouch: true`, contacts par `Input.dispatchTouchEvent`,
stylet par `Input.dispatchMouseEvent` (`pointerType: 'pen'`). Scène : 3 traits
stylet finis (ids 1-2-3), puis un 4ᵉ tracé EN COURS.

| variante | traits perdus | vue | lecture |
|---|---|---|---|
| **A · paume brève et immobile (< 350 ms)** | **[3] — le trait PRÉCÉDENT** + le tracé en cours | immobile | **le défaut** |
| B · paume posée > 350 ms, immobile | aucun (seul le tracé en cours meurt) | immobile | conforme |
| C · paume qui glisse | aucun (seul le tracé en cours meurt) | **pane** | conforme |
| D · tap 2 doigts SANS tracé en cours | [3] | immobile | **geste normal** (annuler) |
| E · UN SEUL contact pendant le tracé | **aucun — le trait est POSÉ** | immobile | l'intrus est refusé |

Et, hors tracé : **un doigt seul DESSINE** (mesuré : 1 → 2 traits).

### Le défaut, nommé

La variante A coûte **deux traits pour un seul contact de paume** : celui qu'on
est en train de tracer (abandon voulu) **et le précédent** (annulé sans qu'on
l'ait demandé).

La chaîne, et elle est courte :

1. le 2ᵉ contact déclenche `hooks.abandonGeste()` (`nav.ts:632`), qui appelle
   `abortGestures(true)` — le tracé en cours est jeté, **et `gestureActive()`
   devient faux** ;
2. au relâché, le tap à deux doigts est évalué sous la garde
   `!tapMoved && dt < seuilTapMs && !hooks.gestureActive()` (`nav.ts:829`) ;
3. **la garde `!gestureActive()` est justement celle qui devait empêcher ça** —
   et elle a été désarmée à l'étape 1, par le code qui tourne avant elle ;
4. le tap passe → `hooks.undo()` → le trait précédent disparaît.

C'est le motif exact de `c044a14` (« le drapeau vivait, et le filtre ne filtrait
plus rien »), pris par l'autre bout : ici c'est l'EXTINCTION du drapeau qui ouvre
la porte.

**Géométrie minimale pour le rejouer** : tracer un trait au stylet et le finir ·
commencer un second trait · poser deux contacts tactiles et les lever en moins de
350 ms sans les bouger → le second trait n'existe jamais ET le premier est annulé.

### Ce qui est HORS PÉRIMÈTRE

Le MacBook Air de Reda **n'a pas d'écran tactile**, et une Wacom classique
n'envoie pas de contacts `touch`. Rien de ce pari n'est reproductible sur son
matériel : il concerne un écran tactile (iPad, PC convertible). La sensibilité à
la pression, la latence stylet et le comportement réel d'une paume de chair
exigent la tablette de Reda et sortent de ce que je peux mesurer.

---

## Ce que je n'ai pas pu établir

- **La contre-preuve « quota réellement atteint »** du pari 2c : j'ai forcé
  l'avortement plutôt que de remplir IndexedDB. Le chemin de perte est identique
  (`abort` est `abort`), mais je n'ai pas prouvé qu'un quota atteint produit bien
  un `abort` plutôt qu'un `error` sur la requête — ce sont deux événements
  différents et le code n'en écoute aucun.
- **Le cas GOMME PIXEL à cheval dans le pari 1** : raisonné (l'export ne filtre
  que `deleted`), pas mesuré.
- **Une rafale de 514 traits neufs en UNE opération** : ⌘C n'y mène pas, parce
  que le lasso ne sélectionne que le calque actif — le collage précédent a créé
  un calque, donc le tour suivant re-sélectionne 257. J'ai mesuré 257 par
  collage, et **601 par tracé continu**, qui est la forme réelle du problème.
- **Deux artefacts de sonde que j'ai failli prendre pour des défauts**, et qui
  disent quelque chose du protocole : (1) un lasso en bande de 40 px ne
  sélectionnait RIEN parce que le test d'appartenance échantillonne les POINTS
  STOCKÉS du trait — mes traits d'essai n'en avaient que 4, aucun dans la bande ;
  (2) une première exécution du pari 3 a rendu n'importe quoi parce que le
  serveur partagé 5173 a rechargé la page en plein tracé (un autre agent édite
  `src/`). Les mesures définitives tournent contre un worktree jetable à
  `051cbb2`, port 5214, fermé depuis.
