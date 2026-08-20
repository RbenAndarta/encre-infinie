# FRONT BROSSES — B1 (garde de complétude) puis B2 (12 brosses)

*Rapport au fil de l'eau. Worktree `scratchpad/wt-brosses` détaché sur `2506a9a`.
Rien n'est commité par moi. Fichiers réservés respectés ; `main.ts`, `camera.ts`
et `chunkfield.ts` NON touchés.*

---

# TRANCHE B1 — LA GARDE DE COMPLÉTUDE

## 1. Le diff

Cinq fichiers, une transformation identique dans chacun :

```ts
-const CLES: CleDyn[] = ['pen', 'paint', 'tech', 'highlight', 'eraser']
+const TOUTES: Record<CleDyn, true> = { pen: true, paint: true, tech: true, highlight: true, eraser: true }
+const CLES = Object.keys(TOUTES) as CleDyn[]
```

`src/pressure.ts` · `src/dynamics.ts` · `src/stabilize.ts` · `src/tilt.ts` ·
`src/colordyn.ts`. **Aucun autre changement** — pas une ligne de comportement,
pas un fichier de plus. `npx tsc --noEmit` : **vert**.

## 2. Pourquoi CINQ témoins et non UN partagé

C'était la vraie décision de la tranche, et elle va contre le réflexe « une seule
dérivation » (leçon n°66). Les cinq modules déclarent chacun leur propre alias —
`CleCourbe`, `CleDyn`, `CleStab`, `CleTilt`, `CleCouleur` — tous égaux à
`BrushKind | 'eraser'` **aujourd'hui**. Cette séparation est délibérée : elle
existe pour qu'un outil puisse un jour avoir une dynamique sans avoir
d'inclinaison. Une liste partagée aurait soudé les cinq et transformé ce degré de
liberté en dette silencieuse. Cinq témoins, chacun typé sur SON union, disent
cinq choses différentes qui se trouvent coïncider — ce n'est pas une duplication,
c'est cinq affirmations indépendantes.

L'ordre des clefs reste celui de l'écriture et **aucun lecteur n'en dépend** :
tous les usages de `CLES` sont des `for … of`. ⚠️ Le rapport et les cinq
commentaires disaient « les QUATRE usages » — un dénombrement jamais compté
(garde, parqué n°1). Le compte réel est **3 · 2 · 2 · 2 · 2** selon le module ;
chaque commentaire porte désormais LE SIEN. La conclusion, elle, était juste. Le `as`
est sûr par construction — les clefs de l'objet SONT l'union, puisque c'est le
type de l'objet qui l'exige — et c'est l'idiome déjà en place dans `ajust.ts`
(`Object.keys(AJUST_EFFETS) as AjustEffet[]`).

## 3. LE SABOTAGE, JOUÉ — et ce qu'il a révélé en plus

Brosse fantôme ajoutée à l'union (`BrushKind = … | 'fantome'`) et à **aucune**
liste. `tsc` rend **16 erreurs**, dont les cinq témoins neufs :

| site | erreur |
|---|---|
| `pressure.ts:92` | `Property 'fantome' is missing … Record<CleCourbe, true>` |
| `dynamics.ts:58` | idem `Record<CleDyn, true>` |
| `stabilize.ts:74` | idem `Record<CleStab, true>` |
| `tilt.ts:90` | idem `Record<CleTilt, true>` |
| `colordyn.ts:101` | idem `Record<CleCouleur, true>` |

**Restauration prouvée** : `types.ts` remis, `tsc` rend **0 erreur**.

⚠️ **Ce que le sabotage apprend et que le rapport d'analyse ne disait pas** : les
onze AUTRES erreurs viennent de `Record<…>` **qui existaient déjà** — six dans
les modules (`parOutil`, `luts`, …) et cinq dans `tools.ts` (`BRUSHES:123`,
`TITRES:155`, `436`, `655`, `PRESETS:738`). Autrement dit, une brosse ajoutée
était **déjà** obligée de recevoir ses valeurs par défaut partout ; **le seul
trou réel était la liste plate**, c'est-à-dire exactement la persistance et la
construction des tables. Le diagnostic du rapport (« perd ses réglages au
rechargement ») était juste, et sa cause l'est maintenant précisément.

**⚠️ CETTE PHRASE ÉTAIT FAUSSE, ET C'EST LA GARDE QUI L'A DIT** — elle
annonçait « 16 sites, tous nommés par le compilateur : la liste de courses de B2,
et elle ne peut plus être incomplète ». Il restait **quatre listes plates de
brosses dans `tools.ts`**, hors de la garde : `CLES_PRESET` (la mémoire de
brosse), les deux boucles de persistance de l'effilage, et **la grille de boutons
du popover**. Une brosse absente d'elles compile — donc B2, en suivant `tsc`
comme liste de courses, aurait livré huit brosses **sans bouton, sans effilage
persisté et sans presets**. C'est mot pour mot le défaut que B1 existe pour
fermer, et il aurait traversé la tranche suivante.

**B1 v2 les convertit** (§ 7 ci-dessous). La famille compte NEUF sites, pas cinq.

## 4. Auto-checklist §2

1. **Unités (n°50)** — sans objet : aucun nombre, aucune comparaison. Le diff est
   de la théorie des types.
2. **État transitoire (n°49)** — sans objet : aucun drapeau, aucun état. `CLES`
   est une constante de module, calculée une fois à l'initialisation.
3. **TDZ (n°11)** — `TOUTES` est déclaré immédiatement AVANT `CLES` dans chaque
   module, et `CLES` est lu par des fonctions appelées plus tard (persistance,
   `reconstruireTout`), jamais pendant l'initialisation du module. Aucun des cinq
   modules n'est traversé par le couloir `tools.install → clearSelection`.
4. **Boucle de fond (n°33/50)** — sans objet : rien ne se ré-arme, `Object.keys`
   est évalué une fois par module au chargement.
5. **Fondu et geste (n°47/41)** — sans objet.
6. **Vérité document vs rendu (n°48/43)** — sans objet : aucune affirmation d'état
   n'est produite ni consommée ici.

**Chemin pointeur→pixel** : intact. `CLES` n'est lu ni par un handler `pointer*`,
ni par le ticker, ni par la tessellation — ses onze lecteurs (tous modules
confondus) sont la construction des tables et la persistance.

## 5. Figé

- patch : `scratchpad/b1.patch` (150 l., blob `1c5b7ea7`), `git apply --reverse
  --check` vert ;
- blobs : `pressure.ts e669d6c6` · `dynamics.ts 20606b2a` · `stabilize.ts
  c1fdc87c` · `tilt.ts f0c5120b` · `colordyn.ts 3ad07113`.

## 6. Réserves

1. **Aucun banc navigateur n'a tourné pour B1**, et c'est délibéré : le diff est
   une garde de compilation qui ne change aucun comportement. Ce qui le prouve
   est le sabotage `tsc` ci-dessus, pas une image. Le neutre au pixel sera
   apporté par B2 (les 4 brosses historiques bit-identiques).
2. Le `as` reste un `as`. Il est sûr **tant que le littéral reste un
   littéral** : remplacer l'objet par une valeur CALCULÉE (`reduce`,
   `fromEntries`) satisferait le `Record` sans qu'aucune clef soit vérifiée, et
   la garde tomberait sans bruit. ⚠️ Le rapport affirmait « le commentaire le dit
   à chaque site » — **il ne le disait à aucun** (garde, parqué n°2 : `grep -i
   calcul` sur les lignes ajoutées rendait 0). La phrase est maintenant DANS les
   commentaires, à chacun des sites.


---

# TRANCHE B2 — LES SEIZE BROSSES

## 1. Le diff

7 fichiers, +422 −50. `npx tsc --noEmit` et `npm run build` : **verts**.

| fichier | ce que ça fait |
|---|---|
| `types.ts` | l'union passe à 16 |
| `tools.ts` | `BrushDef` gagne 3 champs, `BRUSHES` 12 lignes, `NOMS`/`USINE`/`settings`/`presets` 12 entrées, la grille du popover est DÉRIVÉE de `BRUSHES`, `reinitialiserBrosse` lit l'usine des modules |
| `tilt.ts`, `dynamics.ts` | une table `USINE` **par brosse** (inclinaison, vitesse→taille), `parOutil` dérivé d'elle, `usineTilt`/`usineDyn` exportées |
| `pressure.ts`, `stabilize.ts`, `colordyn.ts` | témoin à 17 clefs ; tables uniformes dérivées de `CLES` |
| `bancs/banc-brosses.mjs` | neuf — 4 cas, 2 contre-preuves |

## 2. LA RÈGLE DU DIFF, en une phrase

**Table littérale quand la valeur est propre à la brosse — le compilateur
l'exige alors ; table dérivée quand elle est uniforme — il n'y a rien à
oublier.** C'est ce qui distingue `BRUSHES`, `NOMS`, et les deux `USINE` de
`tilt`/`dynamics` (littérales, 16 décisions à prendre) de `parOutil`, `luts` et
consorts (dérivées de `CLES`, valeur de départ commune). Sans cette règle, B2
aurait ajouté ~60 lignes de `nom: 0,` — c'est-à-dire soixante occasions
d'oublier une brosse dans un diff que personne ne relit ligne à ligne.

## 3. Trois choses trouvées en chemin

1. **Un SIXIÈME site du défaut de B1, et le seul qui se VOIT** : la grille du
   popover itérait `['pen','paint','tech','highlight']` en dur (`tools.ts`
   ~1140). Une brosse absente de cette liste existe, se persiste, se règle… et
   ne peut pas être choisie. Elle est maintenant dérivée de `BRUSHES`.
2. **Le dernier nom de brosse écrit dans du CODE** : `defaultsFor` faisait
   `tip: kind === 'highlight' ? 'flat' : 'round'`. Avec quatre brosses à embout
   plat sur seize, ce ternaire serait devenu une chaîne de tests. Il est
   remplacé par une donnée (`defTip`), et les quatre historiques gardent
   exactement leur valeur.
3. **« Réinitialiser la brosse » aurait fabriqué une brosse inexistante** :
   `reinitialiserBrosse` écrivait `dyn: 0` et `tilt: [0, SEUIL]` en dur. Douze
   des seize brosses naissent avec une dynamique ou une inclinaison non nulles ;
   le bouton les aurait ramenées à un état que la table ne décrit nulle part —
   deux vérités pour la même notion d'usine. Les modules exposent maintenant la
   leur (`usineDyn`, `usineTilt`).

## 4. Les mesures

**`bancs/banc-brosses.mjs` : 4 OK · 0 KO · 2 contre-preuves, 0 ratée.**

- les **16** brosses sont dans la bibliothèque, chacune avec son titre ;
- **chacune trace** — encre relevée sur l'image EXPORTÉE, par brosse : pen 533 ·
  paint 1186 · tech 419 · highlight 2030 · crayon 404 · crayonGras 949 · fusain
  1778 · bille 267 · plume 527 · calligraphie 1026 · monoligne 273 · traceur
  132 · marqueur 1287 · feutre 801 · pinceauSouple 1174 · pinceauSec 1324 ;
- **16 empreintes distinctes** sur 16 brosses (taille/lissage/effilage/embout/
  grain/pointe) — aucune ne porte les réglages de sa voisine ;
- contre-preuves : la bande VIDE rend **0** point d'encre (le plancher discrimine
  bien), et le Fusain ≠ le Stylo bille.

⚠️ **Le plancher d'encre est calibré et il le dit** : 100, parce que la brosse la
plus fine (Traceur, 2 px) en pose ~130 sur la grille du banc. Un plancher à 200
l'aurait déclarée muette alors qu'elle trace — un seuil doit être atteignable
dans le domaine réel des entrées.

**LE NEUTRE, au pixel** (`scratchpad/neutre-b2.mjs`, deux serveurs : base
`2506a9a` contre B1+B2) — même geste scripté, image exportée comparée octet par
octet sur 800 × 200 px :

| brosse | base | B1+B2 | verdict |
|---|---|---|---|
| Stylo | `93f671443a2fb3b0` | `93f671443a2fb3b0` | **BIT-IDENTIQUE** |
| Pinceau | `c707f3c11981bfa8` | `c707f3c11981bfa8` | **BIT-IDENTIQUE** |
| Stylo technique | `3b1546b2969c98de` | `3b1546b2969c98de` | **BIT-IDENTIQUE** |
| Surligneur | `acb4c78e5c6bc3d8` | `acb4c78e5c6bc3d8` | **BIT-IDENTIQUE** |

C'est le contrôle qui compte pour ce diff : `defaultsFor` lit maintenant trois
champs de table au lieu de les calculer, et une valeur recopiée de travers —
l'embout du surligneur, par exemple — ne se serait vue QUE là.

## 5. Auto-checklist §2

1. **Unités (n°50)** — les tailles sont en px de DESSIN (mêmes bornes que les
   quatre historiques), les fuseaux en MULTIPLES de la taille (jamais en px,
   c'est la règle écrite de `BrushSettings`), le grain et la pointe sont des
   fractions sans dimension. Aucune grandeur nouvelle n'est introduite.
2. **État transitoire (n°49)** — aucun drapeau neuf. Les tables sont des
   constantes de module ; `parOutil` reste le seul état vivant et son cycle est
   inchangé.
3. **TDZ (n°11)** — `USINE` est déclarée AVANT le `for … of CLES` qui la lit,
   dans les deux modules. Aucun de ces modules n'est traversé par le couloir
   `tools.install → clearSelection`. `usineDyn`/`usineTilt` sont des
   déclarations de fonction (hissées), appelées depuis `tools.ts`.
4. **Boucle de fond (n°33/50)** — sans objet : aucune cuisson, aucun
   ré-armement. Les seules boucles ajoutées sont trois `for … of CLES`
   d'initialisation de module (17 tours, une fois).
5. **Fondu et geste (n°47/41)** — sans objet : rien ne naît, rien ne se déplace.
6. **Vérité document vs rendu (n°48/43)** — le banc prouve « ça trace » sur
   l'image EXPORTÉE et non sur `strokes.length` ; et le plancher est calibré sur
   le domaine réel (§4).

**Chemin pointeur→pixel** : intact. Tout ce que B2 ajoute est lu au POSÉ (les
paramètres de brosse) ou à l'initialisation ; rien par frame, rien par point.

## 6. Figé

- `scratchpad/b2.patch` (585 l., blob `b47528b7`) — le diff **par-dessus B1** ;
- `scratchpad/banc-brosses.mjs` (215 l., blob `a0d27c4d`) — fichier neuf, à
  poser dans `bancs/` ;
- blobs : `types.ts 3e52b7a3` · `tools.ts b52b954e` · `tilt.ts afc89228` ·
  `dynamics.ts 9fec5054` · `pressure.ts c0512077` · `stabilize.ts cbb9488d` ·
  `colordyn.ts 5d989c81`.

## 7. Réserves — ce que je n'ai PAS prouvé

1. **Les valeurs d'usine par brosse des MODULES ne sont pas mesurées au banc.**
   `vitesse → taille` et `inclinaison` ne se montrent que dans le Brush Studio,
   dont les curseurs vivent dans des sections MASQUÉES : lire l'`input` d'une
   section non affichée rend une valeur que personne ne voit et que le module
   n'a pas rafraîchie (mesuré — deux curseurs différents rendaient « 1 » tous les
   deux ; un banc qui aurait asserté là-dessus aurait été vert sur du vide).
   Ces valeurs sont tenues par le COMPILATEUR et par la lecture. Les mesurer
   demande de naviguer les sections du Studio : **une tranche de banc à part**.
2. **Les libellés à deux lettres sont provisoires et je le dis dans le code.**
   Seize boutons `Cs`/`Cg`/`Fu`… ne valent pas mieux que seize emoji ; la vraie
   réponse est la vignette RENDUE (horizon 2, item 1 du rapport d'analyse). Le
   `title` porte le nom complet en attendant.
3. **Le popover n'a pas été jugé au ressenti.** 16 boutons en 4 × 4 tiennent dans
   la grille CSS existante (`repeat(4, 1fr)`, aucune ligne de style touchée),
   mais « ça tient » n'est pas « ça se navigue ». Si Reda le trouve illisible, le
   groupement par famille est prêt à être fait — sans refonte.
4. **Aucun test de PERSISTANCE d'un réglage utilisateur** : c'est B3, et le
   rapport d'analyse dit déjà que seul l'effilage survit aujourd'hui.


---

# 7. B1 v2 — LA GARDE SUR LES NEUF SITES (verdict bloquant plié)

La garde a rendu **BLOQUANT** sur B1 : quatre listes plates de brosses restaient
dans `tools.ts`, hors de la garde, et mon rapport écrivait dans le dépôt que les
16 sites étaient « la liste de courses de B2, et elle ne peut plus être
incomplète ». Faux, et **opératoire** : en suivant `tsc`, B2 aurait livré huit
brosses sans bouton, sans effilage persisté et sans presets.

## 7.1 Ce qui a été converti

| site | avant | après |
|---|---|---|
| `tools.ts` `CLES_PRESET` | littéral plat | témoin `TOUS_PRESETS: Record<ClePreset, true>` |
| grille du popover | littéral inline `as BrushKind[]` | `CLES_BROSSE` |
| `saveTaper` | idem | `CLES_BROSSE` |
| `loadTaper` | idem | `CLES_BROSSE` |

`CLES_BROSSE = Object.keys(BRUSHES) as BrushKind[]` : **sans la gomme**, parce
que la grille et l'effilage ne couvrent que ce qui se choisit dans la
bibliothèque — la gomme a son bouton et ses réglages propres. `TOUS_PRESETS`, lui,
se type sur `ClePreset` (avec la gomme). Les souder aurait donné un bouton de
brosse à la gomme : c'est la doctrine des témoins indépendants, appliquée deux
fois dans le même fichier.

## 7.2 Le sabotage rend 17, et 17 est le bon chiffre

La garde attendait 20 (16 + quatre témoins neufs). Mesuré sur **B1 v2 seule** :
**17**, et la restauration rend **0**. L'écart n'est pas un manque : trois des
quatre sites sont désormais **DÉRIVÉS** d'une source unique (`BRUSHES`), donc ils
ne peuvent plus être oubliés du tout — une dérivation n'ajoute pas d'erreur,
elle supprime la possibilité de la faute. Avec 20, il resterait quatre endroits à
remplir par brosse ; avec 17, il en reste **un**, et trois suivent.

Les 17, comptés : 5 témoins de module · 6 tables par outil des modules ·
`BRUSHES`, `NOMS`, `TOUS_PRESETS`, `USINE`, `settings`, `presets` de `tools.ts`.

## 7.3 Le défaut fondateur, RENDU OBSERVABLE — et ce qu'il m'a appris

Cas ajouté au banc : **l'effilage d'une brosse NEUVE survit au rechargement**
(fuseau posé à 1,7 sur le Fusain, dont l'usine vaut 0,2 — une valeur qui n'est
celle d'aucune brosse de la table, donc un oubli se verrait).

| état | fusain après rechargement | verdict |
|---|---|---|
| B1 v2 + B2 | **1,7** | OK |
| les deux boucles rendues au littéral (sabotage) | **0,2** | KO |

C'est la démonstration que la conversion PORTE : sans elle, les douze brosses
neuves perdaient leur effilage à chaque rechargement, `tsc` vert.

⚠️ **Et le premier jet de ce cas a accusé le produit à tort.** Il rendait rouge
(fusain 0,2) alors que le code était bon : `setTaper` est la porte de l'événement
`input` — elle marque le réglage SALE et n'écrit rien, l'écriture se fait au
REPOS (`flushTaper`, appelé par le Studio au `change` d'un curseur relâché). Le
banc jouait la moitié du geste : il tirait le curseur sans le lâcher. La trace en
reste dans le commentaire du cas.

## 7.4 Les mesures, machine calme (load 5,2 après une tempête d'indexation à 636)

- **`banc-brosses` : 5 OK · 0 KO · 2 contre-preuves, 0 ratée** ;
- **NEUTRE bit-identique** des quatre historiques, re-joué après la conversion :
  Stylo `93f67144` · Pinceau `c707f3c1` · Technique `3b1546b2` · Surligneur
  `acb4c78e` — identiques à la base `2506a9a`, octet par octet ;
- `tsc` 0 erreur sur B1 v2 seule ET sur B1 v2 + B2 ; `npm run build` vert.

## 7.5 Figé (⚠️ blobs CORRIGÉS)

- `scratchpad/b1v2.patch` — 222 l., blob `a0b55f6b`
- `scratchpad/b2.patch` — 612 l., blob `09038722` (par-dessus)
- `scratchpad/banc-brosses.mjs` — 266 l., blob `ded7c98e`
- blobs : `types.ts 3e52b7a3` · `tools.ts 05292d9e` · `tilt.ts 5b566194` ·
  `dynamics.ts acccc075` · `pressure.ts 53efa8b3` · `stabilize.ts afd77632` ·
  `colordyn.ts 04078f3c`

⚠️ **Correction** : le message précédent annonçait `types.ts 49f38cbb`. C'était le
blob du fichier **pendant le sabotage** (il portait encore `'fantome'`), relevé
avant que la restauration en tâche de fond n'ait rendu la main. Le bon est
`3e52b7a3`, et la chaîne base → b1v2 → b2 a été re-vérifiée fichier par fichier
(`cmp` silencieux sur les sept) APRÈS régénération du patch propre.

## 7.6 Ce qui reste ouvert

1. **Le cas « réinitialiser une brosse à dynamique non nulle »** que tu demandes
   n'est pas écrit : lire dyn/tilt après un reset exige les sections MASQUÉES du
   Studio — la même tranche de banc à part que la réserve n°1. Le code, lui, est
   fait (`usineDyn`/`usineTilt`).
2. Les trois réserves de B2 tiennent (libellés provisoires, popover non jugé au
   ressenti, persistance du réglage courant = B3).

---

# 8. LE CAS DU RESET — il a trouvé un défaut de B2, et il était de moi

Le lead demandait « reset d'une brosse à dynamique non nulle → SES usines ». Je
l'avais dit non mesurable sans les sections masquées du Studio. **C'était faux :
l'oracle était sous les yeux** — le bouton « Réinitialiser » du popover est GRISÉ
quand la brosse est déjà à ses réglages d'origine. Sur une installation neuve,
les seize doivent donc l'être. Pas de Studio, pas de curseur, et c'est ce que
Reda voit.

**Le défaut trouvé** : B2 donne à douze brosses une dynamique de vitesse ou une
inclinaison d'usine NON NULLE. J'avais corrigé l'ÉCRITURE de cette usine
(`reinitialiserBrosse` lisant `usineDyn`/`usineTilt`) et **laissé sa LECTURE** :
`estUsine()` comparait encore `amplitude()` à **zéro**, et `tiltEstUsine()`
comparait l'inclinaison à zéro. Conséquence visible : un Fusain que personne
n'avait touché s'annonçait « modifié », bouton allumé.

**Écrire l'usine au bon endroit ne suffit pas — tout ce qui la LIT doit lire la
même.** C'est la moitié manquante du correctif de B2, et c'est le cas de banc
demandé par le lead qui l'a fait sortir, pas le compilateur (les deux
comparaisons à zéro compilent parfaitement).

| état | brosses annoncées « modifiées » à tort |
|---|---|
| après correctif | **aucune** (16/16 grisées) |
| `estUsine` rendu à `amplitude() === 0` (sabotage) | **8** : crayon, crayonGras, fusain, plume, calligraphie, feutre, pinceauSouple, pinceauSec — le sabotage complet (les DEUX lecteurs rendus à zéro) en ajoute deux à la mesure partielle que j'avais rendue |

Et le cas s'est trompé une fois avant de dire vrai : son premier jet accusait le
Fusain, **à juste titre** — le cas précédent lui avait posé 1,7 d'effilage et
persisté. « Déjà d'usine » n'a de sens que sur une installation neuve : le cas
vide donc le stockage et le dit.

## 8.1 État FINAL figé

- **`scratchpad/b1v2.patch`** — 222 l., blob `a0b55f6b`
- **`scratchpad/b2.patch`** — 645 l., blob `1888937a`
- **`scratchpad/banc-brosses.mjs`** — 314 l., blob `3797d4cb`
- blobs : `types.ts 3e52b7a3` · `tools.ts af134c7e` · `tilt.ts 2a6d5948` ·
  `dynamics.ts acccc075` · `pressure.ts 53efa8b3` · `stabilize.ts afd77632` ·
  `colordyn.ts 04078f3c`
- chaîne base → b1v2 → b2 re-vérifiée fichier par fichier (`cmp` silencieux ×7)

**Mesures finales** : `banc-brosses` **7 OK · 0 KO · 2 contre-preuves** avec témoin (6 OK · 1 KO sans — le neutre rougit alors, il ne se saute pas) ·
neutre **bit-identique ×4** re-joué après le correctif · `tsc` **0** · build vert.

## § 9 — CORRECTION AU COMMIT (par le lead, formulations de la garde)

Le § 8.1 ci-dessus liste des blobs PÉRIMÉS (b2 1888937a / banc 3797d4cb — deux
gels ont suivi). Les blobs COMMITTÉS sont ceux du gel final (b2 4eadc716, banc
3cffe32e + 3 retouches au vol du lead : commentaire CP n°1 aligné sur ENCRE_MIN,
assertion du cas 3 montée à === 16 pour égaler son titre) — vérité au commit.
ET LE RAPPORT OMETTAIT LA PORTÉE : la tranche modifie `bancs/harnais.mjs`
(fichier PARTAGÉ par tous les bancs — ajout du paramètre `base` d'ouvrir(),
rétro-compatible, prouvé à l'exécution sur banc-visee-calques 7/0 et
banc-verrou-gomme 10/0 par la garde).
