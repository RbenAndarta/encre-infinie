# DÉCOUPE T5 — LES JUMEAUX (rapport au fil de l'eau)

Base : worktree `scratchpad/wt-t5` sur `93418a7` + `t4.patch` appliqué.
Livrables gelés : `t5.patch` (T5 SEUL, s'applique APRÈS `t4.patch`),
`t5-avec-t4.patch` (T4+T5 d'un coup sur `93418a7`), blobs `t5-main.ts`,
`t5-banc-plan-lame.mjs`, `t5-package.json`, sortie de bancs `t5-bancs.txt`.

Vérifié : `git apply --check t4.patch` puis `--check t5.patch` sur un worktree
NEUF de `93418a7` — les deux passent, et l'arbre obtenu est identique fichier
par fichier à celui où les bancs ont tourné. `t5.patch` SEUL ne s'applique pas
(le contexte de `package.json` contient la ligne de banc de T4) : l'ordre est
imposé, comme demandé.

## 0. LE REPÈRE `main.ts:10651` — IL A GLISSÉ

À `f25fd72` (quand l'entrée de file a été écrite) la ligne 10651 était le bloc
**Simplifier**. Aujourd'hui (`93418a7` + T4) la ligne 10651 est la géométrie
ÉCRAN des poignées de transformation (`ecran(...)`, poignées de rotation) —
rien à voir avec la découpe. Le repère est mort ; c'est son SUJET qu'il fallait
retrouver.

Sujet retrouvé et TRANCHÉ, sans une ligne de code :
`simplifierSelection` (`main.ts:11469`) reconstruit la brosse par
`bakedBrush(s.brush)`, et `bakedBrush` vaut `{ ...opts, bakedRadius: true }`
(`src/tessellate.ts:478-480`). C'est un spread : `cutStartDir`/`cutEndDir`
traversent Simplifier PAR CONSTRUCTION. Il n'y avait rien à verser.

## 1. L'ÉNUMÉRATION PAR LA STRUCTURE (leçon n°94)

Grep des producteurs et porteurs de plan (`dirStart|dirEnd` dans `src/*.ts`),
pas de mémoire. CINQ producteurs de morceaux, plus un consommateur commun :

| # | producteur | fichier:ligne | porte un plan ? | T5 |
|---|---|---|---|---|
| 1 | `clipBakedByPoly` (lasso, `ClipRun`) | `main.ts:5087` (5138-5166) | oui — hérite `brush.cutStartDir`/`cutEndDir`, plans internes posés par `rubansDepuisSections` | inchangé (T3) |
| 2 | `cutBakedByLine` (la LAME) | `main.ts:5586` (5601-5649) | héritait SEULEMENT les bouts du parent ; ses coupures internes étaient NUES | **c'est la tranche** |
| 3 | `couperAuxCiseaux` (tap) | `main.ts:6657` (6785-6791) | hérite les deux bouts ; le bout NEUF reste nu | inchangé, argumenté ci-dessous |
| 4 | `intervallesVersRuns` (booléens) | `main.ts:7799` (7839-7840) | hérite les deux bouts | inchangé, argumenté ci-dessous |
| 5 | sonde de banc `__encre.decouperEnK` | `main.ts:18844-18845` | hérite les deux bouts (alignée sur la production, commentaire à l'appui) | inchangé |
| — | consommateur unique | `main.ts:4175-4200` | pose OU RETIRE explicitement les deux plans sur la brosse du morceau | inchangé |

Les deux jumeaux nommés par le brief sont donc les n°2 et n°4 ; les Ciseaux
(n°3) sont le troisième. Les trois ont été traités, un seul a bougé.

## 2. LE DIFF (`src/main.ts`, +76 −2 ; 3 hunks)

1. **`segLineIs`** — un buffer parallèle privé qui note, pour chaque
   intersection trouvée, QUELLE ARÊTE de la lame l'a produite. Il double
   `segJs` sans le partager : `segJs` est délibérément non exporté dans
   `transverse.ts`, et chaque jumeau garde son propre buffer (leçon n°94 —
   un buffer partagé entre deux découpeurs se réutilise à contretemps).
2. **`planDeLame(line, i, stx, sty)`** — la normale de l'arête `i` de la lame,
   orientée le long de la tangente du trait. Convention de signe COPIÉE sur
   `planFrontiere` de `transverse.ts` (produit scalaire avec la tangente,
   négation si négatif) — pas réinventée.
3. **`cutBakedByLine`** passe **LE MÊME vecteur aux DEUX côtés** de chaque
   coupure : `dirEnd` du morceau qui finit, `dirStart` de celui qui commence.
   C'est l'invariant « les deux faces d'une même coupure sont coplanaires »,
   celui-là même que le constat n°21 avait cassé au lasso.

RIEN n'a été réécrit de `transverse.ts` : `planFrontiere` et `apparier` sont
lus, pas dupliqués — `planDeLame` est le raccord de la lame droite, qui n'a
pas de ruban et donc pas de frontière à apparier.

## 3. LES DEUX NON-CHANGEMENTS, ET LEUR MESURE

**Les Ciseaux (n°3)** : un tap n'a pas de direction. Il n'existe aucun vecteur
à poser — poser la tangente du trait ferait un bout PLAT là où le modèle veut
un bout rond, ce qui est le constat n°21 à l'envers. Le code le dit, et le
banc le MESURE : cas « les Ciseaux ne portent AUCUN plan sur le bout neuf — et
c'est juste », 0 morceau avec plan sur 3.

**Les booléens (n°4)** — et la décision de la garde de T2 :
> « les booléens : MATÉRIALISER AVANT »

**Elle ne s'applique plus : ce n'est PAS ce qui a été livré.** Le code livré
prend l'autre option — `reprendreEntier` (`main.ts:8064-8075`) remet à
`{ plein: true, runs: null }` tout état de sélection dont les runs sont
transverses, AVANT le booléen. Un booléen ne voit donc JAMAIS de run
transverse : il n'y a aucun plan interne à propager, parce qu'il n'y a aucun
morceau. Le commentaire du code (8055-8062) porte l'arbitrage : le point de
matérialisation juste serait le POSÉ du geste, où l'opération n'est pas encore
connue — « ce sera une tranche à part entière, pas un effet de bord de
celle-ci ».

Je respecte la décision de la garde en la CONSTATANT périmée plutôt qu'en la
ré-appliquant : matérialiser ici, après coup, écrirait une coupe dans le
document là où le code livré choisit de reprendre le parent entier. Le banc
mesure l'état réel : cas « un booléen sur un aperçu transverse REPREND LE
PARENT ENTIER » — transverses 1 → 0, document 2 → 2 traits, aucune découpe.
**C'est une divergence doc/code à arbitrer par toi**, pas par moi.

## 4. LE BANC — `bancs/banc-plan-lame.mjs` (`npm run banc:plan-lame`)

**13 OK · 0 KO · 2 contre-preuves TOMBÉES.**

Trait OPAQUE (pinceau), pas le surligneur : la lame saute les traits
translucides (`lameBilan.translucides`, mur n°4) — un banc au surligneur rend
six cas rouges pour un correctif qui marche. Prémisses jouées avant chaque
titre (n°109) : taille obtenue, verrou éteint, AUCUN plan avant la coupe,
la lame a bien tranché (2 → 3 traits).

Chiffres bruts :
- lame à 45° : plan `[0.7071051627469473, -0.7071083996224434]`, produit
  scalaire avec la direction de lame `[0.7071067811865475, 0.7071067811865475]`
  = **0.00000** (la face est alignée sur la lame) ;
- **le MÊME vecteur des deux côtés**, composante par composante (appariement
  par coupure, pas par cardinal — n°103) ;
- lame à 90° : plan `[1, 0]`, produit **0.00000** ;
- les deux angles rendent des plans **différents** : écart 0.7654 (seuil 0,3).
  Polarité séparée (n°117) : un cas dit « ça suit la lame », un autre dit
  « et ça CHANGE quand la lame change » — un plan constant passerait le premier.

**SABOTAGE JOUÉ** (le code d'avant T5, port 5173) : **8 OK · 5 KO · 2
contre-preuves COMPLAISANTES**. Les cinq cas neufs crient, et les deux
contre-preuves annoncent elles-mêmes qu'elles ne discriminent plus. Aucun cas
de prémisse ne bouge — le sabotage frappe exactement la zone visée.

## 5. NON-RÉGRESSION

`npm run build` ✓ built in 3.02s (typecheck vert).

| banc | attendu | obtenu |
|---|---|---|
| `banc:cout-lame` | 11/0 | **11 OK · 0 KO · 2 CP** |
| `banc:lame-droite` | 6/0 | **6 OK · 0 KO · 2 CP** |
| `banc:t3` | vert | **11 OK · 0 KO · 3 CP** |
| `banc:garde-transverse` (base T4) | vert | **11 OK · 0 KO · 3 CP** |
| `banc:cout-lasso` | vert | **6 OK · 0 KO · 2 CP** |

## 6. AUTO-CHECKLIST §2

1. **Unités (n°50)** — `planDeLame` travaille en coordonnées de `line`, qui est
   la lame DÉJÀ en repère local du trait baké, exactement comme les points que
   `segLineCrossings` compare. `stx/sty` est la tangente du trait dans ce même
   repère. Le vecteur rendu est NORMALISÉ (`/eL`) : sans unité, donc invariant
   au zoom — c'est ce que `cutStartDir` attend (mêmes unités que celles que
   `rubansDepuisSections` y met déjà).
2. **État transitoire (n°49)** — `segLineIs` est un buffer de travail, pas un
   drapeau : rempli et relu dans le MÊME appel synchrone de `cutBakedByLine`,
   indexé par le compteur d'intersections de cet appel. Aucune branche de
   montage/démontage ne le lit, aucune sortie de geste n'a à le remettre à
   faux. Aucun drapeau neuf dans ce diff.
3. **TDZ (n°11)** — sans objet : rien d'ajouté à `clearSelection` ni à un
   callback de `tools.install`. `planDeLame` est une `function` de module
   (hoistée), déclarée au-dessus de son unique appelant.
4. **Boucle de fond (n°33/50)** — sans objet : le diff n'écrit ni ne lit de
   file de cuisson. Il ajoute deux champs à une brosse au moment où un morceau
   est créé ; le cycle « après convergence + 1 trait » est celui d'avant, à un
   `cutStartDir` près, et ce champ ne participe à aucun test de ré-armement.
5. **Fondu et geste (n°47/41)** — sans objet : rien qui apparaisse, se déplace
   ou revienne d'un undo ne change de chemin. Les morceaux naissaient déjà par
   `splitStroke` ; ils naissent au même endroit, avec deux champs de plus.
6. **Vérité document vs rendu (n°48/43)** — le banc lit `__encre.strokes` et
   `brush.cutStartDir`/`cutEndDir` (le DOCUMENT), jamais un mesh ni un chunk ;
   « la lame a tranché » se prouve par le compte de traits du document
   (2 → 3), pas par des pixels. Le seuil 0,02 sur le produit scalaire est
   atteignable : la mesure rend 0.00000, à ~1,6e-6 de l'exact.

## 7. RISQUES ET QUESTIONS OUVERTES

- **La divergence doc/code sur les booléens** (§3) est le point à arbitrer :
  `docs/decoupe-transverse.md` enregistre « MATÉRIALISER AVANT », le code livré
  fait « reprendre ENTIER ». Je n'ai pas touché à la doc (hors périmètre).
- **Le banc mesure le MODÈLE, pas le PIXEL.** Il prouve que le bon vecteur est
  écrit dans `brush`, et que le consommateur (`main.ts:4175-4200`) le
  transmet ; il ne prouve pas au pixel que le bout rendu est plat. Le rendu du
  plan est le mécanisme de T3, déjà mesuré par `banc:plans-coupe` — mais sur
  des rubans, pas sur la lame droite. **Non établi : un banc-pixel de la lame
  droite en biais.** Il tombe naturellement dans une tranche « rendu », pas
  ici.
- **Non couvert : recouper un morceau DÉJÀ tranché à la lame.** Le
  consommateur retire explicitement les plans hérités quand les bouts changent
  (commentaire 4175-4183), donc c'est traité par construction, mais je n'ai
  pas de cas de banc qui le joue.
- `t5.patch` ne s'applique pas seul (contexte `package.json`) — l'ordre
  T4 puis T5 est obligatoire, ou bien appliquer `t5-avec-t4.patch`.
- T4 est en garde : si ses blocages font bouger `decoupeTransverseUtile` ou
  `segLineCrossings`, `t5.patch` peut demander un rebase — ses hunks
  s'appuient sur le voisinage de ces deux fonctions.

## 8. ADDENDUM — LE HEAD A AVANCÉ PENDANT LA TRANCHE

`vague10-theme` est passé de `93418a7` à **`22b69d1`** (« Zoom phase 1, T1 —
l'ancre vit dans buildProfile ») pendant que je travaillais. Vérifié sur un
worktree neuf de `22b69d1` : **`t4.patch` puis `t5.patch` s'appliquent tous les
deux** — la séquence tient sur le HEAD du jour, aucun rebase à faire.

Le dépôt principal porte `M src/main.ts` et `M src/types.ts` non commités : ce
n'est PAS moi (je n'ai écrit que dans le worktree et le scratchpad), c'est le
travail en cours d'un autre agent. Serveur 5225 arrêté, worktree `wt-t5`
retiré.

---
---

# SUITE — LA CONDITION DE FAISABILITÉ, ET UN PARTAGE PLUTÔT QU'UNE COPIE

La garde a raison, sa mesure est juste, et sa correction est la bonne. Itération
dans `wt-t4b` (sur `93418a7` + `t4.patch` v2). `t5.patch` re-figé (727 l.),
`t5-avec-t4.patch` re-figé (1 318 l.), `tsc` vert sur la séquence, et **la
séquence s'applique aussi sur le HEAD du jour `22b69d1`**.

## 1. LE CORRECTIF — et pourquoi il touche `transverse.ts`

Tu spécifiais : soumettre `plan` à `faisable` avec `r = cr` et
`pas = hypot(bx−ax, by−ay)`, repli `undefined` des deux côtés. C'est fait —
**mais pas en recopiant la formule dans `main.ts`.**

`faisable` était une closure DANS `rubansDepuisSections`. La recopier aurait
refait, à la ligne, le défaut que la garde vient de punir : deux jumeaux qui
divergent le jour où `RECOUVREMENT_MARGE` bouge (n°66/94). J'ai donc **extrait
la condition** :

- `src/transverse.ts` : `export function planFaisable(px, py, stx, sty, rayon, pas)`
  — la formule, sa constante, et le doc qui dit ce qu'elle refuse et pourquoi
  elle a DEUX clients (dont le second l'a appris en détruisant de l'encre) ;
- la closure `faisable` **délègue** : même arithmétique, même ordre, donc même
  décision au bit. `rubansDepuisSections` ne change pas de comportement.
- `src/main.ts` : `planDeLame` prend deux paramètres de plus (`rayon`, `pas`),
  teste `planFaisable` **avant l'orientation** (le prédicat est en valeurs
  absolues, retourner la normale ne peut pas changer son verdict) et rend
  `undefined` sinon — donc **aux deux côtés**, l'invariant de T5 étant déjà « le
  même vecteur des deux côtés » et `undefined` en faisant partie.

⚠️ **Cela ajoute `src/transverse.ts` au périmètre de T5** (+49 −7, dont 33 de
commentaire). C'est un fichier que tes briefs précédents me demandaient
d'éviter ; celui de T5 disait « ils sont dans `transverse.ts`, branche-les », et
c'est ce que je fais au sens propre. **Si tu préfères la copie locale malgré la
leçon, c'est 4 lignes dans `main.ts` et je retire le fichier du diff.**

**Unités (n°50), vérifié** : le prédicat est INVARIANT à la norme de la tangente
(cos et sin sont tous deux proportionnels à `|st|`, des deux côtés de
l'inégalité), donc `planDeLame` peut passer `bx−ax, by−ay` non normalisé sans
changer la décision — c'est écrit dans le doc de `planFaisable`. `rayon` et
`pas` sont deux longueurs du même repère (le trait baké).

**La phrase de `planDeLame` est réécrite.** Elle disait « `planFrontiere` réduit
à son cas simple » ; elle dit maintenant que **deux** choses viennent de
`transverse.ts` — la convention de signe ET le contrat de faisabilité — et que
la première version n'avait que la première, avec les chiffres de ta mesure
(427 px à θ=75°/r=16, 0 au témoin) et le nom du mode d'erreur.

## 2. LA MESURE — ton instrument, rejoué sur le correctif

J'ai **adopté** `t5/a3-encre.mjs` plutôt que d'écrire un second instrument : il
a rendu le bloquant, en réécrire un aurait fabriqué une seconde vérité.

| taille | θ=0° | 15° | 30° | 45° | 60° | 75° |
|---|---|---|---|---|---|---|
| **32 (r=16)** | 0 | **10** | 0 *(refusé)* | 0 *(refusé)* | 0 *(refusé)* | 0 *(refusé)* |
| 20 | 0 | 0 | **9** | 0 *(refusé)* | 0 *(refusé)* | 0 *(refusé)* |
| 10 | 0 | 0 | **3** | **8** | 0 *(refusé)* | 0 *(refusé)* |
| *ta mesure, sans la condition (r=16)* | *0* | *10* | *42* | *158* | *371* | *427* |

**Pire cas : 10 px** (t32/θ=15°), contre 427. Et le 10 est exactement la case
**à la frontière de la loi** : à r = 16 et `pas ≈ 8,3`, la loi accepte
jusqu'à θ = 15,0° — c'est un frôlement (n°107), pas un résidu diffus. Les neuf
cellules refusées rendent **exactement 0**, c'est-à-dire le témoin.

## 3. LE BANC — 17 OK · 0 KO · 3 CP, et DEUX sabotages joués

Trois cas neufs, en polarités séparées (n°117) :
1. **là où la condition REFUSE, la lame ne détruit RIEN — exactement zéro**
   (9 cellules, seuil EXACT, pas une marge : c'est le comportement du témoin) ;
2. **là où elle ACCEPTE, la destruction reste sous 12 px** (pire mesuré 10) ;
3. **la destruction ne CROÎT plus avec l'angle** — θ ≥ 60° à zéro, et le pire cas
   à un angle PLUS PETIT. C'était la signature du défaut (0 → 427 croissant).

| sabotage | ce que ça rend |
|---|---|
| **S2 · la condition RETIRÉE** (= T5 v1) | **14 OK · 3 KO · 1 CP complaisante** — la table repart à `t32/θ75°:427`, `θ60°:371`, `θ45°:158`, **ta table reproduite case pour case** |
| **S1 · `planDeLame` neutralisé** (= avant T5) | **12 OK · 5 KO · 2 CP complaisantes** — les cinq cas de plan tombent, comme avant |

⚠️ **UN CHANGEMENT DE SCÈNE QUE LE CORRECTIF IMPOSE, et c'est une nouvelle à
faire remonter.** Les cas « le plan suit la lame » se jouaient sur un trait
**épais** avec une lame à 45°. **Cette combinaison est désormais REFUSÉE** — et
c'est le correctif. Ils se jouent donc sur un trait **fin (taille 10)**, où la
loi accepte encore 45°.

**Autrement dit : sur un trait épais, la face de coupe ne suit la lame que
jusqu'à ~15° de la perpendiculaire.** Au-delà, elle retombe droite. C'est
exactement l'arbitrage déjà rendu côté lasso (« ta brosse est trop épaisse pour
l'angle de ton lasso, il manque un facteur 2,2 ») — **la lame vient de le
rejoindre, et Reda doit l'apprendre du dossier plutôt que de son œil.**

## 4. LES PARQUÉS DE LA GARDE

| # | traitement |
|---|---|
| 1 · `planDeLame` ne refuse pas le produit scalaire NUL | **fermé par le correctif** : `planFaisable` rend faux quand `cos = 0` (l'inégalité `2·r·sin ≤ 0` ne peut être vraie que si `sin = 0` aussi, donc jamais pour une normale unitaire). Le comportement est maintenant celui de `planFrontiere`, sans le tester à part. |
| 2 · « la taille demandée est obtenue » pour `32 (demandé 40)` | **corrigé** : la prémisse asserte la valeur EXACTE (`=== TAILLE_FINE`), plus de `>= 20`. Le plafond du curseur (32) est nommé dans une constante commentée. |
| 3 · `banc:garde-transverse` absent des patchs → MODULE_NOT_FOUND | **déjà fermé au moment où tu le lisais** : ta lecture portait sur le `t4.patch` v1. Le `t4.patch` refait le contient (`grep '^diff --git'` : les trois fichiers). Vérifié en re-jouant `banc:garde-transverse` **11 OK** sur un arbre reconstruit depuis les deux patchs. |
| 4 · la destruction est PAR COUPURE (une rature la multiplie) | **reste vrai, et le correctif en change la portée** : la borne par coupure passe de 427 à 10 px, donc une rature à 10 croisements passe de ~4 270 à ~100 px. Non mesuré tel quel — je le dis plutôt que de l'extrapoler en le présentant comme mesuré. |
| 5 · le banc mesurait le MODÈLE, pas le PIXEL | **fermé** : il mesure les deux, avec ton instrument, et les nomme séparément. |
| 6 · `reprendreEntier`, divergence doc/code | **arbitrée par le lead dans mon sens** (« repris entier » est l'option vivante). Rien à faire au code ; c'est `docs/decoupe-transverse.md` qui est périmé, et je ne le touche pas. |

## 5. NON-RÉGRESSION

`npm run build` ✓ · `tsc` vert sur T4 seul, sur T5 seul appliqué derrière, et sur
la séquence reconstruite depuis les patchs.

| banc | résultat |
|---|---|
| `banc:plan-lame` (refait) | **17 OK · 0 KO · 3 CP** |
| `banc:lame-droite` | 6 OK · 0 KO · 2 CP |
| `banc:t3` | 11 OK · 0 KO · 3 CP |
| `banc:garde-transverse` (T4v2) | 11 OK · 0 KO · 3 CP |
| `banc:cout-lasso` | 6 OK · 0 KO · 2 CP |
| `banc:plans-coupe` | 19 OK · 0 KO · 2 CP |
| `banc:cout-lame` | **11 OK · 0 KO · 2 CP** — ⚠️ voir ci-dessous |

⚠️ **HONNÊTETÉ DE MESURE, et c'est le piège que ta garde avait déjà nommé** : une
première passe de `cout-lame` a rendu **10 OK · 1 KO**. J'éditais `src/main.ts`
(un commentaire) pendant qu'elle tournait — HMR en pleine mesure. Relancée à
froid sur un serveur neuf, source figée : **11 OK · 0 KO**. Je montre les deux
passes plutôt que la bonne seule.

## 6. AUTO-CHECKLIST §2 — pour ce diff

1. **Unités (n°50)** — la seule comparaison ajoutée est
   `2·rayon·sin ≤ marge·pas·cos`, deux LONGUEURS du repère du trait baké de part
   et d'autre. `rayon` = `cr`, le rayon interpolé au croisement, dans ce repère.
   `pas` = `hypot(bx−ax, by−ay)`, dans ce même repère. Le prédicat est invariant
   à la norme de `(stx, sty)` — démontré, et écrit dans son doc.
2. **État transitoire (n°49)** — sans objet : aucun drapeau ajouté. `planDeLame`
   est une fonction pure de ses six arguments ; `planFaisable` est une fonction
   pure de ses six arguments. Aucun état ne survit à l'appel.
3. **TDZ (n°11)** — sans objet : rien dans `clearSelection` ni dans un callback
   de `tools.install`. `planFaisable` est une `export function` de module,
   hoistée, importée en tête de `main.ts`.
4. **Boucle de fond (n°33/50)** — sans objet, et le diff va dans le sens du
   moins : il REFUSE des plans, il n'en crée aucun. Aucune écriture de file de
   cuisson, aucun `append`/`remove` déclenché. Le nombre de morceaux produits
   par une lame est inchangé (seul leur `brush` change).
5. **Fondu et geste (n°47/41)** — sans objet : les morceaux naissent au même
   endroit, par le même chemin, avec deux champs de brosse qui valent parfois
   `undefined` au lieu d'un vecteur.
6. **Vérité document vs rendu (n°48/43)** — les DEUX, nommés séparément : le plan
   se prouve sur le DOCUMENT (`brush.cutStartDir`), la destruction se prouve au
   PIXEL (image exportée, couleur relevée sur le document et jamais une constante
   de thème). Le seuil « ≤ 12 px » est atteignable : la mesure rend 0 sur neuf
   cellules et 10 au pire.

## 7. RISQUES & QUESTIONS OUVERTES

- **`src/transverse.ts` entre dans le périmètre de T5** (§1). C'est le partage
  contre la copie ; dis-moi si tu préfères l'inverse.
- **La face de coupe ne suit la lame que sous ~15° sur un trait épais** (§3).
  C'est le correctif, pas un défaut — mais c'est une LIMITE que Reda découvrira
  sinon à l'œil. Je peux la verser au § 5.1 du dossier de gate (à côté de
  l'arbitrage jumeau du lasso) dès que tu me dis d'y toucher.
- **Le 10 px résiduel est un FRÔLEMENT de la loi** (θ = 15,0° pour une frontière
  à 15,0°). Il est déterministe, mais il tient à un `pas` de tracé de 8,3 px : un
  trait échantillonné autrement déplacerait la frontière, donc la cellule qui
  frôle. Le banc IMPRIME sa pire cellule à chaque exécution plutôt que de la
  figer (n°116).
- **Non mesuré** : la rature à N croisements (parqué n°4). J'extrapole 427→10 par
  coupure, je ne le prouve pas.
- **Non mesuré** : l'effet en vue dense (`?seed=8000`). Refuser des plans ne crée
  pas de morceaux, donc le risque est faible, mais il n'est pas mesuré.

## 8. ADDENDUM — LES MESURES REFAITES HORS DU PIC DE CHARGE

Le lead a signalé une charge machine à **158** pendant ma passe, et instauré un
jeton de mesure. `uptime` au moment du contrôle : **2,63 sur 1 min · 13,58 sur
5 min · 42,67 sur 15 min** — mes chiffres étaient bien tombés dans le pic. Je
les ai donc **refaits en une passe**, jeton en main, charge redescendue.

**Tout est IDENTIQUE, cellule pour cellule** :

| | passe sous charge | passe hors pic |
|---|---|---|
| table θ × r, cellules refusées | 9 à **0 px** | 9 à **0 px** |
| table θ × r, cellules élues | 0·0·3·8 / 0·0·9 / 0·0·**10** | 0·0·3·8 / 0·0·9 / 0·0·**10** |
| pire cellule | **10 px** à t32/θ15° | **10 px** à t32/θ15° |
| `banc:plan-lame` | 17 OK · 0 KO · 3 CP | **17 OK · 0 KO · 3 CP** |
| `banc:cout-lame` | 11 OK (à froid) / 10 OK · 1 KO (avec HMR) | **11 OK · 0 KO** |
| `banc:cout-lasso` | 6 OK | **6 OK** |

**Ce que ça établit, et c'était la vraie question** : la table θ × r compte des
PIXELS d'une géométrie déterministe, pas des millisecondes — **elle ne dépend
pas de la charge**. Deux corroborations indépendantes le disent : les deux
passes sont identiques au pixel, et le sabotage S2 avait reproduit la table de
la garde (427 · 371 · 158 · 42 · 10) **case pour case**, alors qu'elle avait été
mesurée sur une autre machine-état, un autre worktree et un autre jour. Seuls
les deux bancs de COÛT (`cout-lame`, `cout-lasso`) étaient réellement exposés, et
ils sont refaits.

Serveur éteint à la dernière mesure ; plus aucun Vite ni Chrome à moi.

---
---

# § FINAL — LES DEUX NON-MESURÉS, MESURÉS

Jeton de mesure en main, charge contrôlée **avant chaque passe** (relevé en tête
de chaque sortie ; 1 min entre **3,4 et 7,3**, jamais au-dessus). Trois builds,
une sonde unique (`bancs/sonde-final.mjs`) — ce qui change entre eux est le
résultat, pas l'instrument :

| build | ce que c'est |
|---|---|
| **LIVRÉ** | `93418a7` + `t4.patch` (v2) + `t5.patch` (v2) |
| **TÉMOIN** | le même, `planDeLame` neutralisé = l'état d'AVANT T5 |
| **T4 v1** | `93418a7` + `t4-v1-refute.patch` — le critère d'arc ARMÉ, sans T5 |

## A · LA RATURE — mon extrapolation était FAUSSE DANS LES DEUX SENS

J'avais écrit, au parqué n°4 : « la borne par coupure passe de 427 à 10 px, donc
une rature à 10 croisements passe de ~4 270 à ~100 px », en disant que
c'était extrapolé. **Les deux moitiés de cette phrase sont démenties.**

Zigzag vertical traversant un trait horizontal opaque (taille 32, 28 064 px
d'encre), amplitude ±120 px, `N` croisements sur 340 px — donc **l'angle θ de
chaque arête décroît quand N monte**, et c'est lui qui commande, pas le nombre.

| N | θ | morceaux | encre DÉTRUITE | % du trait | par coupure | témoin |
|---|---|---|---|---|---|---|
| 2 | 35,3° | 3 | **0** | 0,000 % | 0,0 px | 0 |
| **3** | **25,3°** | 4 | **88** | **0,314 %** | **29,3 px** | **0** |
| 4 | 19,5° | 5 | 56 | 0,200 % | 14,0 px | 0 |
| 5 | 15,8° | 6 | 42 | 0,150 % | 8,4 px | 0 |
| 6 | 13,3° | 7 | 34 | 0,121 % | 5,7 px | 0 |
| 7 | 11,4° | 8 | 22 | 0,078 % | 3,1 px | 0 |
| 8 | 10,0° | 9 | 4 | 0,014 % | 0,5 px | 0 |
| 10 | 8,1° | 11 | **0** | 0,000 % | 0,0 px | 0 |
| 12 | 6,7° | 13 | **0** | 0,000 % | 0,0 px | 0 |
| 16 | 5,1° | 0 ⚠️ | 0 | 0,000 % | 0,0 px | 0 |

**Ce que ça dit, et c'est mieux que ce que je craignais :**

1. **La rature ne MULTIPLIE rien.** La destruction ne croît pas avec le nombre de
   croisements — elle **décroît**, parce que serrer un zigzag redresse ses
   arêtes. À 10 croisements et au-delà : **0 px**, exactement le témoin.
2. **Il existe une BANDE**, entre ~8° et ~30° : sous 8° le plan se confond avec
   la tangente et ne mord rien ; au-delà de ~30° la condition le refuse. Le pire
   est donc **au plus grand angle encore accepté** — c'est un frôlement de la
   loi, comme la cellule à 10 px de la table θ × r, et c'est cohérent.
3. **⚠️ MA BORNE « 10 px PAR COUPURE » ÉTAIT TROP OPTIMISTE.** Sur une rature
   elle vaut **29,3 px par coupure** au pire. Je corrige mon propre chiffre du
   §4 : ce n'est pas « 427 → 10 », c'est **« 427 → 29,3 » par coupure** ; le
   gain reste d'un facteur 14,6, pas 43.
4. **Le témoin rend 0 sur les dix géométries** : la destruction est **entièrement
   créée par cette tranche**, et elle plafonne à **0,314 %** de l'encre du trait.

**VERDICT selon ta règle écrite d'avance** (« ~100 px sur un gros trait, ~0,3 %
= réserve chiffrée ; si ça explose = bloquant ») : **88 px, 0,314 % → RÉSERVE
CHIFFRÉE.** Pas de bloquant. Mais la réserve doit être écrite avec le bon
mécanisme : *le pire cas d'une rature n'est pas la rature dense, c'est la rature
LÂCHE — trois ou quatre allers-retours francs sur un trait épais.*

⚠️ **Une observation NON ATTRIBUABLE, dite quand même** : à N = 16 la lame ne
tranche RIEN (`morceaux 0`) — **sur les deux builds, témoin compris**. Ce n'est
donc pas un effet de la tranche ; c'est une propriété de la lame à cette
géométrie (arêtes de 21 px), que je n'ai pas cherché à élucider parce qu'elle
est hors sujet. Elle mérite peut-être une tranche à elle.

## B · LA VUE DENSE — aucun déluge, et l'A/B est un NO-OP

`?seed=8000`, dézoom à ×0,25 (8 000 traits vivants), un lasso large de
680 × 300 px puis une lame en travers de toute la vue. **Trois builds, mesures
identiques ligne pour ligne :**

| | TÉMOIN | T4 v1 (critère ARMÉ) | LIVRÉ (T4v2+T5v2) |
|---|---|---|---|
| lasso — candidats | 104 | 104 | 104 |
| lasso — à cheval | 15 | 15 | 15 |
| lasso — payants | 23 | 23 | 23 |
| lasso — **transverses** | **23** | **23** | **23** |
| lasso — découpes en attente | **15** | **15** | **15** |
| lasso — `coutLasso.ms` | 6,1 | 11,2 | **11,4** *(bornes 100 / 120)* |
| lame — traits tranchés | 10 | 10 | 10 |
| lame — **morceaux** | **20** | **20** | **20** |
| lame — vivants | 8 000 → 8 010 | 8 000 → 8 010 | **8 000 → 8 010** |
| lame — `scanMs` | 0,8 | 2,1 | **1,2** |

**(a) Le retrait du critère T4 ne laisse passer AUCUN morceau de plus** : 20
morceaux et +10 traits vivants dans les trois builds, à l'unité près.

⚠️ **ET VOICI LA LIMITE DE CETTE MESURE, que je ne masque pas** : l'identité
prouve un **no-op**, pas une innocuité sous contrainte. Sur cette scène, le
critère d'arc **n'a refusé aucune des 23 coupes transverses** dans le build qui
le portait — donc le retirer ne pouvait rien changer. C'est cohérent avec la
mesure qui a condamné le critère (il ne décide que sur la géométrie de la fente),
mais **ça ne prouve pas qu'il n'existe pas de scène dense où il aurait refusé**.
Ce que je peux affirmer : sur une vue dense ordinaire, le retrait est invisible.

**(b) Les bornes de coût tiennent, largement.** `coutLasso.ms` **11,4 ms** contre
des bornes de 100 et 120 ms — un facteur 9. Le scan de la lame à **1,2 ms**. Les
bancs standards ne jouent pas ce régime ; il est mesuré ici, et il n'inquiète pas.

*(Les millisecondes « relâché → stable » de la sonde — 1 098 ms lasso, 731 ms
lame — ne sont PAS une mesure de coût : elles contiennent mes attentes de frames
et le temps mural de l'instrumentation. Les seules grandeurs de coût sont
`coutLasso.ms` et `scanMs`, qui viennent du moteur.)*

## Ce qui reste non mesuré, après ça

- **La bande de destruction n'est pas balayée finement.** Je connais son pire
  (29,3 px/coupure à 25,3°) sur UNE amplitude de zigzag et UNE taille. Une autre
  amplitude déplacerait l'angle du pire cas ; je n'ai pas balayé les deux axes.
- **Le régime dense n'exerce pas le critère T4** (ci-dessus). Une scène qui le
  ferait refuser reste à construire, et c'est la même question ouverte que celle
  du § 8 de mon rapport T4 (« ce garde peut être aussi mort que `f9b7305` »).
- `morceaux 0` à N = 16, sur les deux builds — constaté, non élucidé, hors sujet.
