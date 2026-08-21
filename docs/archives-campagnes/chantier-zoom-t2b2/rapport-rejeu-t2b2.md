# REJEU DU JALON T2b-2 — la mesure qui n'avait jamais été faite

Agent `rejeu-t2b2`, 2026-08-21, 14:10 → 14:40. Aucune ligne de `src/` écrite,
aucun commit, dépôt principal vérifié propre à la sortie.

> **VERDICT EN UNE PHRASE — l'arbre rebasé est NEUTRE et SAIN.** Sa sortie de
> banc d'étage est **bit-identique à celle de l'arbre nu `8a74b0a`** (0 ligne de
> diff), il rend **327 champs comparés / 0 écart** contre le témoin gelé
> `78dfc74` dans les quatre régimes, il typecheck et builde, il dessine, et
> **aucun** de ses 22 rouges au banc du zoom profond ne lui appartient : 6 sont
> déjà rouges à HEAD, 16 s'expliquent par l'absence de la tranche T3 (qui est
> postérieure à sa base), preuve au symbole et au chiffre.

---

## 0. Ce que j'ai mesuré, et avec quoi

| grandeur | valeur |
|---|---|
| base historique du jalon | `8a74b0a` (worktree détaché `/tmp/wt-t2b2-rejeu`) |
| patch | `docs/archives-campagnes/t2b2.patch`, 476 lignes |
| sha256 du patch **vérifié AVANT application** | `2dfa0cff6cc64799f6eb8093bd4d1a5cfa8cc56d4c3d56727b93b5813bc11e18` ✅ conforme au `SHAS.txt` |
| application | `git apply -3` → « Applied patch to 'src/camera.ts' cleanly » / « …'src/main.ts' cleanly » |
| blob `src/camera.ts` **après** | `a24bf3464fc501d603acefd709e46baa8157caae` ✅ (attendu `a24bf346…`) |
| blob `src/main.ts` **après** | `37929b379b3c37fcc3eb9c67247661f47cd30ec5` ✅ (attendu `37929b37…`) |
| `node_modules` | `cp -Rc` (clone APFS), jamais de symlink |
| instruments | joués depuis le dépôt principal, à HEAD `90102b7` **propre** : `banc-etage.mjs` @ `dea0a6b`, `banc-zoom-profond.mjs` @ `a3a1ebd` (le réparé) |

Le jalon est donc **reconstitué au bit**. Aucune déviation, la mesure est
recevable.

### Construction — verdict

| étape | résultat |
|---|---|
| `npx tsc --noEmit` | **exit 0** |
| `npm run build` | **exit 0** (`dist/assets/index-Bsf33xHb.js` 919,14 kB, built in 2,26 s) |

---

## 1. La table des verdicts

Tous les blocs de mesure ont été pris **sous le jeton matériel**, un bloc à la
fois, avec libération par `trap` vérifiant le propriétaire. `idle` relevé avant
chaque banc (critère « déterministe » ≥ 35 %).

| banc | sha de l'instrument | verdict sur l'arbre du jalon | idle |
|---|---|---|---|
| `banc:etage` (1ʳᵉ passe, depuis le dépôt) | `dea0a6b` (36 cas) | 30 OK · **1 KO** · 2 CP | 49,7 % |
| `banc:etage` (2ᵉ passe, § 2 débloqué) | **`5d744cd`** (44 cas) | 43 OK · **1 KO** · 2 CP | 83,9 % |
| `banc:etage` **sur l'arbre NU** (contrôle) | **`5d744cd`** (44 cas) | 43 OK · **1 KO** · 2 CP | 83,5 % |
| `banc:zoom-profond` | `a3a1ebd` | 78 OK · **22 KO** · 8 CP | 66,9 % |
| contrôle de dessin (écrit ici) | — | 4 OK · 0 KO · 1 CP · **vert** | 60,4 % |
| `banc:visee` | HEAD | **10 OK · 0 KO** · 2 CP | 73,4 % |
| `banc:visee-calques` | HEAD | **7 OK · 0 KO** · 2 CP | 83,4 % |
| `banc:lame-droite` | HEAD | **6 OK · 0 KO** · 2 CP | 81,6 % |
| `banc:gomme-destructive` | HEAD | **33 OK · 0 KO** · 3 CP | 82,3 % |
| `banc:t3` | HEAD | **11 OK · 0 KO** · 3 CP | 83,8 % |

⚠️ **Le dépôt a bougé sous mes runs, et une seule fois** : `5d744cd` à 14:21:43
(le banc d'étage porté de 36 à 44 cas), entre ma passe 1 (14:14) et ma passe 2
(14:22) — d'où les deux sha différents dans la table, et l'erratum du § 2.1.
Vérifié après coup : c'est le **seul** commit de ma fenêtre de mesure
(14:10 → 14:40) et il ne touche que `banc-etage.mjs`. Tous les autres
instruments joués (`zoom-profond` @ `a3a1ebd`, `visee` @ `2a51e99`,
`visee-calques` @ `116c19e`, `lame-droite` @ `93418a7`, `gomme-destructive` @
`8455a61`, `t3` @ `f9b7305`) sont **restés fixes** du début à la fin.

Les cinq derniers **ne m'étaient pas demandés** : je les ai ajoutés parce que ni
`etage` ni `zoom-profond` ne joue les sites **P (pioche)** et **T (transforme)**
que ce patch convertit — la conversion serait restée non couverte. Ce sont
exactement les cinq que `zoom-t0` avait mesurés sur sa base **pré-rebasage**, et
**ils rendent tous le même chiffre qu'alors** (10/0, 7/0, 6/0, 33/0, 11/0) : le
rebasage n'a rien perdu en route.

---

## 2. LA PROMESSE DU JALON : la neutralité — **TENUE, au bit**

C'est le résultat central, et il a failli ne pas être mesuré.

### 2.1 Le piège qu'il a fallu lever d'abord

La première passe du banc d'étage rend **`✗ prémisse · le TÉMOIN existe, et il
vient du build NU | ABSENT`**. Le témoin `bancs/ligne-de-base-etage.json` est
pourtant là, intact, relevé sur `78dfc74`. La cause est dans l'instrument :

```js
const FICHIER_BASE = new URL('./ligne-de-base-etage.json', import.meta.url).pathname
```

`.pathname` **percent-encode** — le dépôt vit dans `…/Bureau - MacBook Air de
Reda/endless paper`, donc le chemin rendu est
`…/Bureau%20-%20MacBook%20Air%20de%20Reda/endless%20paper/bancs/…` et
`existsSync` dit non. Ce n'est pas une hypothèse : `banc-zoom-profond.mjs` @
`a3a1ebd` emploie `fileURLToPath` **et dit pourquoi** à sa ligne 381 — « le
dépôt vit dans un chemin à ESPACES ». Le banc d'étage a la maladie que le banc
du zoom profond s'est déjà fait soigner.

**Sa conséquence est grave et silencieuse** : tout le § 2 est sous
`if (base !== null)`. Prémisse rouge ⇒ **cinq cas ne sont pas joués du tout** —
les quatre `NEUTRE · régime {direct, composite, legacy, farMode}` et
`et le RENDU en profondeur est INCHANGÉ` — et le banc rend « 30 OK · 1 KO », un
rapport qui *a l'air* de couvrir la promesse alors qu'il l'a sautée. C'est la
raison pour laquelle `zoom-t0` voyait sa neutralité (il jouait depuis un
worktree `/tmp`, sans espaces) et pour laquelle je ne la voyais pas.

> **ERRATUM — j'avais écrit « treize cas », c'est FAUX ; ce sont CINQ.**
> `fix-etage` l'a mesuré proprement (même fichier des deux côtés, worktree monté
> exprès dans un chemin à espaces `/tmp/wt fix-etage 4` : 38 OK · 1 KO contre
> 44 cas) et m'a corrigé. J'ai vérifié sa correction plutôt que de la croire, et
> **elle est juste** : mon 13 était l'écart entre ma passe 1 et ma passe 2, qui
> **n'ont pas joué le même banc**. Le commit `5d744cd` (« 44 cas au lieu de
> 36 ») est tombé à **14:21:43** ; ma passe 1 a joué à **14:14:23** (ancien banc,
> 36 cas) et ma passe 2 à **14:22:37**, cinquante-quatre secondes après le
> commit (nouveau banc, 44 cas). Je comparais 44 − 31. Sur chacune des deux
> versions prise séparément, l'écart imputable au bug est de **5** (36 → 31 et
> 44 → 39). Le signe qui aurait dû m'alerter est dans mes propres sorties : un
> cas y **change de nom** entre les deux passes (« un lot de nœuds ILLISIBLES ne
> lève pas, et ne fait pas perdre les bons » devient deux cas distincts) — un
> nom de cas ne change pas sur un fichier qui n'a pas bougé.
>
> **Ce que ça ne change pas** : mes deux runs du § 2.3 (arbre patché à 14:22:37,
> arbre nu à 14:24:48) sont **tous deux postérieurs** au commit, donc joués sur
> le **même** instrument `5d744cd` — le diff à 0 ligne compare bien deux runs
> comparables, et les 327 champs / 0 écart sont mesurés avec le banc **durci**.

Je l'ai contournée **sans toucher à l'instrument** : `/tmp/lien-encre` →
le dépôt, et `node --preserve-symlinks-main --preserve-symlinks`. Les octets du
banc et le témoin lu sont **ceux du dépôt**, au même inode ; seul le chemin par
lequel on y arrive change.

### 2.2 Le résultat

| régime | comparaisons | écarts |
|---|---|---|
| direct | 99 | **0** |
| composite | 99 | **0** |
| legacy | 99 | **0** |
| farMode | 30 | **0** |
| **total** | **327** | **0** |

327 est **exactement** le chiffre que `zoom-t0` annonçait sur sa base
pré-rebasage. Le rebasage n'a pas entamé la neutralité d'un bit.

### 2.3 Le contrôle qui rend le résultat attribuable

Le § 2 compare au témoin `78dfc74`, mais entre `78dfc74` et `8a74b0a` il y a
cinq commits : un écart aurait pu venir d'eux et non du patch. J'ai donc rejoué
le **même banc sur l'arbre NU** (patch retiré par `git checkout`, blobs revenus
à `815ce19c…` / `715be0ba…`), puis remis le patch (blobs re-vérifiés
`a24bf346…` / `37929b37…`).

```
diff etage-nu.txt etage-patche.txt  →  0 ligne
```

**Zéro ligne de différence** : mêmes verdicts, mêmes empreintes d'image, mêmes
hexadécimaux IEEE de caméra, mêmes compteurs. Le patch T2b-2 est invisible à cet
instrument — ce qui est précisément ce qu'il promet tant que `ndNaissance()`
rend 0.

---

## 3. Chaque rouge, classé — et la preuve qui le classe

### 3.1 Banc d'étage — le seul KO est PRÉEXISTANT à la base

```
✗ le BORD de l'encre reste franc et centré à travers les bascules — mesuré, pas saturé
  z1.7e+10 node 1 : 36421/72541 · z6.9e+10 node 1 : 36421/72541
  z1.0e+11 node 1 : 18064/72541 · dérive 0.253 (référence 0.502 à z1.0e+6)
```

**Classement : défaut de l'arbre de BASE, pas du jalon.** Preuve : le run sur
l'arbre nu rend ce cas rouge **avec les mêmes chiffres au chiffre près**
(36421/72541, 18064/72541, dérive 0,253) — c'est la ligne du diff à zéro. Le
remplissage tombe de moitié à 10^11, ce qui est le régime que la tranche T3
(absente ici) est allée chercher.

### 3.2 Banc du zoom profond — 22 rouges, 0 imputable au jalon

Référence de comparaison : `ligne-de-base-finale.txt`, le run du **même** banc
`a3a1ebd` sur `fb9c1a4` (HEAD-1), idle 94,9 % — **7 KO**. Les numéros de ligne
coïncident, le banc étant identique.

**a) Six rouges COMMUNS à HEAD et au jalon — préexistants, non imputables** :

| ligne | cas |
|---|---|
| 160 | `T4 · precisionEcran()` est une BORNE HAUTE (le rapport de `fix-zoom-profond` le nomme « préexistant, non touché ») |
| 163 | `coût · le zoom ORDINAIRE` — jalon [2,800 ; 3,600] ms, HEAD [2,700 ; 3,500] ms |
| 202 | `MUR · le bord revient à sa place jusqu'à 10^15` |
| 229 | `MUR · par le chemin COMPOSITE…` |
| 286 | `T3 · le bord revient à sa place…` |
| 290 | `T3 · le pan qui re-tessèle tient DANS le budget de frame` |

**b) Un rouge de HEAD qui est VERT au jalon** — ligne 203, `instrument · au-delà
de la butée d'un document plat, le STAGE et l'ÉCRAN divergent`. Son propre titre
l'annonce : « À RELIRE APRÈS T3 : s'il tombe, c'est que l'extract est redevenu
fidèle — PAS une régression ». Sur un arbre sans T3 il est vert. Cohérent, et ce
n'est **pas** une supériorité du jalon.

**c) Seize rouges NOUVEAUX — tous « absence de T3, attendu »** : lignes 153,
201, 235, 265, 285, 287, 288, 292, 294, 295, 300, 301, 311, 312, 313, 314.

La preuve est directe et triple.

**Preuve 1 — le symbole du clip est absent de l'arbre** (`grep -rc` dans
`/tmp/wt-t2b2-rejeu/src/` contre le dépôt à HEAD) :

| symbole | HEAD | arbre du jalon |
|---|---|---|
| `clipFenetreActif` | 4 | **0** |
| `LOUPE_FENETRE_M` | 5 | **0** |
| `fenetreArmee` | 1 | **0** |
| `orphelinsLoupe` | 3 | **0** |
| `forcesLoupe` | 3 | **0** |
| `quadACheval` / `disqueACheval` (`tessellate.ts`) | 4 / 2 | **0 / 0** |

C'est ce qui fait tomber littéralement les deux prémisses (lignes 235, 265 :
« fenetreArmee **undefined** · M **undefined** ») et le témoin du clip
(ligne 295 : « `vides` ABSENT (undefined) »).

**Preuve 2 — la sonde du produit ne publie pas les champs de T3.** Le cas « sonde
· `__encre.reancrage()` existe » est **vert des deux côtés** mais son objet
diffère : à HEAD il porte `retessFenetre`, `vides`, `fenetreM:16`,
`fenetreArmee:true` ; au jalon **ces quatre champs n'existent pas**. D'où les
`NaN` des lignes 292 et 312.

**Preuve 3 — le chiffre de la géométrie, dans mon propre run.** Au plafond de
loupes, le jalon tient **35 232 triangles (1 468 par loupe)** là où HEAD en tient
**192 (8 par loupe)**. Le banc écrit lui-même sur la ligne suivante : « ⇒
décision T3 : le clip ramènerait ces 35 232 triangles à ceux de la fenêtre ».
Et 35 232 est **le chiffre nommé dans l'en-tête du banc** comme l'état
d'aveuglement d'avant T3.

C'est cette géométrie non clippée qui explique le seul rouge nouveau qui n'était
pas évidemment T3, **ligne 153** : `erreur de sonde 2,73e+3 px` au jalon contre
`5,72e-4 px` à HEAD. La sonde `precisionEcran()` publie le **max** de deux
termes, et sa source est `etendue` : sans clip, l'étendue écran explose, donc la
sonde crie. Les trois autres colonnes du même cas sont **bonnes** au jalon
(`y−CY −0,108 px`, `200/200 col`, `0 loupe au zoom ordinaire`) et **identiques**
à HEAD : ce n'est pas un défaut de rendu, c'est une sonde qui dit vrai sur une
géométrie que T3 n'a pas encore bornée.

Enfin **ligne 201** (`MUR · l'encre EXISTE… structure perdue après 10^10`) est le
**constat n°23 lui-même** : la section s'appelle « ligne de base de T3 » et a été
écrite pour rougir avant T3 et verdir après. Elle rougit. C'est le bon
comportement d'un arbre sans T3.

**Une réserve d'honnêteté sur la ligne 163** : c'est une mesure de **TEMPS**, et
mon idle au lancement était **66,9 %**, sous les 70 % qu'exige le protocole pour
ce type de mesure. Je ne la présente donc pas comme concluante *en temps* — je
la classe seulement « préexistante », ce que la comparaison de verdict permet
(3,600 contre 3,500 ms, même verdict, même cause structurelle déjà documentée :
plafond de référence 0,5 ms contre budget réel 8,33 ms).

### 3.3 Le contrôle de dessin

Écrit ici (`rejeu-t2b2/controle-dessin.mjs`), avec sa contre-preuve :

```
⊘ contre-preuve · l'instrument de pixel sait dire NON | {"n":0} | TOMBE (bon)
· trois traits arrivent AU DOCUMENT                   | 0 → 3          | OK
· …et elle est VISIBLE au zoom ordinaire              | {"n":294}      | OK
· l'encre est encore là à 10^6                        | {"n":60000}    | OK
· et le DOCUMENT n'a rien perdu au passage            | 3              | OK
```

**Ma première version de ce contrôle était fausse et je le dis** : elle lisait
`state().strokes` (qui n'existe pas — `undefined`) et ancrait le zoom ×10⁶ au
centre de l'écran, **entre deux traits** distants de 40 px, soit 4·10⁷ px une
fois grossis. Elle rendait « 3 KO » qui n'accusaient que moi. Corrigée
(`__encre.strokes.filter(z => !z.deleted).length`, ancre posée **sur** le trait),
elle est verte. Un rouge se classe avant d'être cru — y compris quand c'est le
mien.

---

## 4. La reprise du chantier — le patch se rebase-t-il sur HEAD ?

**Oui, et proprement.** Vérifié sur un worktree jetable `/tmp/wt-t2b2-rejeu-head`
détaché sur `90102b7`, **sans jamais toucher au dépôt principal** :

| vérification | résultat |
|---|---|
| `git apply --check -3` | **exit 0** |
| `git apply --check` (simple, sans 3-way) | **exit 0** — aucun hunk ne dérive |
| application réelle | « Applied cleanly » ×2 |
| `npx tsc --noEmit` sur HEAD+patch | **exit 0** |

**Et surtout, le check qui compte — celui du revert silencieux** (l'incident qui
a coûté le commit T2b-1). Trois commits ont touché `src/camera.ts`/`src/main.ts`
sous la base du patch : `e0fec4b` (T3), `e72686d` (chemin chaud), `fb9c1a4`
(prose). Deux mesures :

1. **Par symbole** — après application sur HEAD, `clipFenetreActif` 4,
   `LOUPE_FENETRE_M` 5, `fenetreArmee` 1, `orphelinsLoupe` 3, `forcesLoupe` 3,
   `vides` 16, `retessFenetre` 4 : **tous inchangés**, aucun à zéro.
2. **Par diff des diffs** — l'effet du patch sur HEAD compte **42 suppressions
   et 235 ajouts**, et ces lignes sont **identiques une à une** à celles de son
   effet sur `8a74b0a` (`diff` des lignes `-` : identiques ; des lignes `+` :
   identiques). Le patch ne mord donc sur rien de ce que T3, le chemin chaud ou
   la prose ont posé.

**Recommandation** : reprendre T2b-2 **rebasé sur HEAD**, pas depuis `8a74b0a`.
Le rebasage est sans risque mesuré, et repartir de la vieille base rejouerait la
mécanique exacte du revert silencieux. Après rebasage : re-geler un nouveau
patch avec son `SHAS.txt` (le `2dfa0cff…` actuel ne vaudra plus), et refaire le
check par symbole **sur la liste complète** des trois commits, pas seulement sur
les sept symboles que j'ai choisis.

---

## 5. Risques et questions ouvertes — sans lissage

1. **Le défaut `.pathname` est SOLDÉ — plus une réserve, une dette payée.**
   Signalé à `fix-etage`, qui l'a reproduit de bout en bout (worktree monté dans
   un chemin à espaces, ce qui **prouve** le bug au lieu de l'éviter comme mon
   lien symbolique), et le lead l'a committé : **`9bd8b00`**, `fileURLToPath` au
   lieu de `.pathname`. Vérifié par `fix-etage` sur le fichier tel que committé,
   depuis un chemin à espaces : **44 OK · 0 KO · 2 CP, vert**, les cinq cas
   revenus, les quatre `NEUTRE` à 99/99/99/30 champs et 0 écart. Le banc se
   rejoue désormais depuis le dépôt principal sans contournement.

2. **Ma réserve « 43 OK ne coïncide pas avec le 35/36 de `zoom-t0` » est
   RÉSOLUE, et sa cause est la même que celle de l'erratum ci-dessus** : je ne
   jouais pas le fichier que je croyais. Ma passe 2 est tombée 54 secondes après
   le commit `5d744cd` qui portait le banc de 36 à 44 cas. Il n'y a plus rien
   d'inexpliqué ici — et la leçon, pour moi, est que **le sha de l'instrument se
   relève à CHAQUE run, pas une fois par mission** : mon bloc 1 le loguait, mes
   blocs 2 à 5 ne le loguaient plus, et c'est exactement là que je me suis
   trompé. Le brief me le demandait ; je ne l'ai appliqué qu'au premier bloc.

   **Le remède est déjà écrit, et il est mécanique** : `docs/lecons-erreurs.md`
   n°127, le manifeste à **cinq empreintes par run** — la sortie, le banc, le
   src joué, l'idle CPU et le **CWD**. Il s'écrit par run et non par mission,
   donc un banc qui change sous l'agent se lit dans la colonne « banc » sans
   qu'il faille remarquer qu'un nom de cas a bougé. Implémentation reprenable :
   `campagne-v2.sh` au scratchpad (`fix-etage`). La cinquième colonne, le CWD,
   est précisément celle qui manquait de l'autre côté : les six runs de
   `fix-etage` partaient d'un chemin **sans** espaces, donc son manifeste ne
   pouvait pas voir le défaut que mon chemin **à** espaces a révélé — deux
   angles morts complémentaires, chacun attrapé par l'autre.

3. **La neutralité est prouvée là où ce jalon promet d'être neutre, pas
   partout.** Le banc d'étage mesure le zoom ordinaire et la bascule ; les cinq
   bancs que j'ai ajoutés couvrent la pioche, la lame et la gomme. **Aucun banc
   joué ne couvre les cinq sites T (transforme)** — `nudgeSelection`,
   `estMarquee` (glissement), `startXform`, `updateXform` ×2 — ni le refus
   `ndCommun → −1` sur sélection à cheval. `banc:rotation` et
   `banc:gestes-interrompus` existent et les toucheraient : **non joués**, faute
   de périmètre. C'est le trou de couverture le plus net de ce rejeu.

4. **La ligne 163 (coût du zoom ordinaire) n'est pas concluante en temps** chez
   moi (idle 66,9 % < 70 %). Classée « préexistante » par identité de verdict
   avec HEAD, pas par mesure propre.

5. **Aucun de ces bancs n'atteint le ressenti.** Le rendu au fond du zoom, le
   fondu, la latence sous la pointe : ils exigent le navigateur de Reda. Rien de
   ce rapport ne dit que le jalon est agréable — seulement qu'il est neutre et
   qu'il ne casse rien de mesurable.

6. **Ce que je n'ai pas mesuré, et qui reste la vraie inconnue de T2b-2** : la
   naissance profonde. `ndNaissance()` rend 0 dans ce jalon, donc rien ne peut
   naître hors racine, donc la neutralité que je prouve est en partie une
   propriété de l'épingle, pas du plan d'interaction. **Le jour où l'épingle se
   lève, aucun de ces bancs ne suffira** : il faudra le test « dessiner profond,
   recharger, l'encre est là AU BIT » avec son jumeau hostile, tel que
   `zoom-t0` l'a écrit dans son reste-à-faire.

---

## 6. Où sont les pièces

Tout dans `<scratchpad>/rejeu-t2b2/` :
`journal.txt` · `journal2.txt` · `journal3.txt` · `journal4.txt` · `journal5.txt`
(traces horodatées, jeton et idle) ; `banc-etage.txt` (1ʳᵉ passe) ·
`etage-patche.txt` · `etage-nu.txt` · `diff-nu-patche.txt` (0 ligne) ·
`banc-zoom-profond.txt` · `banc-visee.txt` · `banc-visee-calques.txt` ·
`banc-lame-droite.txt` · `banc-gomme-destructive.txt` · `banc-t3.txt` ·
`controle-dessin.txt` + `controle-dessin.mjs` ;
`captures-arbre-jalon/` (les 8 PNG `c23-t3-*` que le banc du zoom profond a
écrits dans `bancs/sorties/` — **déplacés hors du dépôt** : leurs noms disent
« AVEC/SANS T3 » alors qu'elles viennent toutes d'un arbre **sans** T3, et un
autre agent les aurait lues de travers).

Nettoyage : serveurs tués (5320, 5321), worktrees `/tmp/wt-t2b2-rejeu` et
`/tmp/wt-t2b2-rejeu-head` retirés, lien `/tmp/lien-encre` retiré, jeton libéré,
`/tmp/wt-fix-etage-3` **jamais touché**, dépôt principal `git status` vide.
