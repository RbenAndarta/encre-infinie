# A107 + A108 — diagnostic et fermeture (15/11, worktree `texte-plein` rebasé sur e3bc660)

Rien n'est committé. Diff figé : `git diff | shasum` = **988c70d3e96b**. Il se décompose en deux patchs
indépendants, à reporter séparément :

| Patch | Fichier | sha1 | Nature |
|---|---|---|---|
| `a107-bancs.patch` | `bancs/banc-texte.mjs` | 1f27fdcfd18bca7f25c03e317ccc6d7b8f2b2c27 | INSTRUMENT, sans garde |
| `a108-src.patch` | `src/main.ts` (+48 lignes) | 3034ebc8a6c9288e36593042ad7ea030a9ae5522 | PRODUIT, garde à relire |

(Les deux patchs sont dans le scratchpad : `…/texte-plein/a107-bancs.patch` et `…/texte-plein/a108-src.patch`.)

## A107 — c'est l'INSTRUMENT : il faut lire l'empreinte sur les points bruts, pas sur le geste

**Preuve.**
1. Cinq poses du zigzag à la main, page neuve à chaque fois. Les POINTS RANGÉS diffèrent d'une exécution à
   l'autre : le 2ᵉ point vaut 4,0698 puis 4,1076 px ; les sha1 des x,y changent à chaque exécution, ceux des
   pressions jamais ; l'empreinte change à chaque fois.
2. La source de la variation, isolée. Depuis A38 (**acc00a5**, 30/09, retrouvé par `git log -S
   "lisserPas(etatLissage"`), le trait de la main est lissé à la saisie par une constante de TEMPS sur
   `event.timeStamp` (`ingerer` → `lisserPas`). Le harnais horodate ses gestes à 240 Hz, et Chrome honore cet
   horodatage, mais il l'ARRONDIT à 100 µs avec un seuil variable. Mesuré sur 3 gestes : les écarts reçus valent
   4,1, 4,2 ou 4,3 ms au lieu de 4,1667, et leur ordre change d'un geste à l'autre. Le harnais documentait déjà
   ce résidu (« irréductible depuis un banc », `harnais.mjs`).
3. **Contre-épreuve décisive.** Les MÊMES 61 points posés BRUTS par `dessin.trait` (pas d'événements, donc pas
   de lissage à la saisie) donnent **`bebf0850` six fois sur six**, dans deux navigateurs. C'est l'empreinte
   historique, relevée avant le correctif n°18. Le lissage de la ligne centrale (`smoothCenterline`) est donc
   intact. Seule l'entrée du geste varie, et elle varie à cause d'un arrondi de Chrome qu'aucun banc ne peut
   annuler.

**Correction (banc seul).** `bancs/banc-texte.mjs` :
- **Cas 8.** Le zigzag À LA MAIN doit toujours être LISSÉ : écart ≥ 0,5 px entre la ligne centrale et les
  points rangés. Son empreinte est relevée dans le journal, plus vérifiée.
- **Cas 8 bis (neuf).** Le MÊME zigzag posé par ses points BRUTS (`dessin.trait`, cadre de 1 000 unités = 1
  unité par px) doit être lissé À L'IDENTIQUE : écart ≥ 0,5 px ET empreinte `bebf0850`. C'est l'assertion
  exacte d'avant, sur une entrée déterministe.
- **CP3 (neuve).** « L'empreinte rend `bebf0850` quoi qu'on lui donne » : la ligne rendue du zigzag brut, décalée
  de 7 px, doit changer d'empreinte. Elle TOMBE (49da15ff).
- **CP1 inchangée.** Elle teste l'hypothèse « lissage retiré partout » sur le zigzag à la main.
- Ce que le banc prouve n'est pas affaibli. L'égalité au bit reste exigée, sur une entrée qui peut la tenir.
  Seul le geste à la main perd une égalité qu'il ne pouvait plus tenir depuis A38.

**Cinq passages verts d'affilée** (`ENCRE_URL=… node bancs/banc-texte.mjs`, builds statiques) : **121 OK · 0 KO ·
15 CP, 0 ratée**, cinq fois. Les passages 1-2 tournent sur la base e3bc660, les passages 3-5 sur e3bc660 +
`a108-src.patch` ; un 6ᵉ passage sur la base donne aussi 121/0. Empreintes du geste relevées (variables, comme
attendu) : 5ec86d40, a5859c13, 8b0a2a62, 132203e1, 66e03e68. Empreinte du zigzag brut : `bebf0850` aux cinq.

## A108 — c'est le PRODUIT : une régression d'A38 dans QuickShape

**Preuve.** Le geste de P5 est rejoué hors banc (`diag-a108.mjs`, outil Pinceau, mêmes contours tremblés), à
plusieurs densités `k` (points par côté × k, même cadence de 240 Hz, donc un geste k fois plus lent).
**Bissection** sur le parent d'acc00a5 et sur acc00a5 lui-même (git archive + build statique) :

| Build | k = 1 (le geste du banc : hexagone en 0,3 s) | k = 2 | k = 3 | k = 4 | k = 8 |
|---|---|---|---|---|---|
| acc00a5~1 (avant A38) | hexa `poly:polygone`, étoile `poly:etoile`, penta `poly:polygone` | hexa et penta `ellipse` | tout reconnu | étoile `null` | tout reconnu |
| acc00a5 (A38) | hexa `ellipse`, étoile `null`, penta `ellipse` | — | — | tout reconnu | tout reconnu |
| e3bc660 (base) | idem acc00a5 | hexa et penta `ellipse` | — | tout reconnu | tout reconnu |
| e3bc660 + `a108-src.patch` | **identique à acc00a5~1** | hexa et penta `ellipse` | tout reconnu | étoile `null` | tout reconnu |

**Cause.** A38 a fait du point RANGÉ la ligne LISSÉE, qui accuse un retard proportionnel à la vitesse. QuickShape
analysait `livePoints` : un polygone tracé vite y arrive avec ses coins déjà arrondis par le lissage, et il sort
en ellipse. L'intention de forme est dans la MAIN, pas dans ce retard. Le Ruler Snap du relâché lisait déjà la
main (`etatLissage.bx/by`) pour la même raison.

**Correction** (`src/main.ts`, +48 lignes). La main du trait en cours, c'est-à-dire le point APRÈS la
stabilisation et l'assist mais AVANT le lissage à constante de temps, est notée à plat dans un `Float64Array`
préalloué (`x, y, largeur`), en lockstep avec `livePoints`. L'écriture se fait dans `ingerer`, seulement quand
`tauTrait > 0`. `mainN` est remis à zéro au posé ; le Ruler Snap du posé recale le 1er point comme il recale la
ligne. Le déclencheur de QuickShape analyse `pointsDeLaMain() ?? livePoints` : la main si elle est en lockstep,
sinon le chemin d'avant. Le trait non reconnu est rangé comme avant, sans aucun changement.

**Chiffres sur e3bc660 + `a108-src.patch`** :
- `banc:api` : **281 OK · 0 KO** · 100 CP + 24/0. P5 est entièrement vert (hexagone 97 pts, étoile 161, pentagone
  81 ; le carré, le losange `quad`, le cercle en `ellipse`, le rectangle et le triangle sont inchangés).
  1 NON JOUÉ, préexistant : la taille du bundle, à mesurer hors navigateur. Sur la base : 278/3.
- `banc:quickshape` 12/0 · `banc:qs-cercle` 32/0 · `banc:primitives` 54/0 · `banc:accrochage-reglages` 16/0 (base
  16/0) · `banc:qs-modificateurs` 69/0 avec 2 NON JOUÉS, préexistants et identiques sur la base (voir plus bas) ·
  `banc:texte` 121/0 (passages 3 à 5).
- `npx tsc --noEmit` : rc 0.

### Auto-checklist des 6 classes (A108)

1. **Unités.** `mainBuf` reçoit `px, py` : la position écran après stabilisation et assist, le référentiel même
   de `livePoints` (px écran au zoom de dessin). La largeur est le 3ᵉ canal du point rangé. Le point accroché
   `a[]` est écrit dans les deux tampons, dans la même unité.
2. **État transitoire.**
   - Écrivains : `ingerer` (ses trois sites d'appel sont tous dans un geste) et le Ruler Snap du posé.
   - Remise à zéro : le posé seul (`mainN = 0`, avant le 1er `ingerer`).
   - Lecteur unique : le déclencheur de QuickShape, une fois par geste (verrou `quickShaped`). Il vérifie le
     lockstep (`mainN === livePoints.length`), sinon il rend `null` et le chemin d'avant s'applique.
   - Mode ligne (`livePoints` remplacé) : écarté par `!ligneArmee`, et le lockstep le rattraperait.
   - Échap ou annulation : `livePoints = []`, donc pas de déclenchement.
   - Ruban de l'API : écarté par `vifRuban === null`.
   - Aucune sortie n'a à le nettoyer : le prochain posé repart à zéro.
3. **TDZ.** Les déclarations sont près d'`etatLissage`, après `tools.install`, et ne sont lues que par les
   handlers de pointeur et le ticker, jamais à l'évaluation du module (le raisonnement écrit pour `tauTrait`).
   `noterMain` est hissée, mais n'est appelée que depuis `ingerer`.
4. **Boucle de fond.** Aucune.
5. **Fondu et geste.** Sans objet.
6. **Vérité document.** Seule l'entrée d'analyse de QuickShape change. Un trait non reconnu est rangé au bit.

**Chemin pointeur→pixel.** Par échantillon : une comparaison, plus trois écritures dans un tampon préalloué
(seulement si `tauTrait > 0`). Le tampon double au-delà de 1 024 points, donc au plus 4 réallocations pour un
trait de 10 000 points. Aucune allocation par événement. `pointsDeLaMain` alloue une seule fois par geste, au
déclenchement de QuickShape.

**Ce qui change au ressenti.** Pour un trait v2 lissé (StreamLine > 0), QuickShape reconnaît la forme que la main
a tracée, comme avant A38 (même tableau aux k mesurés). Revers à juger au gate : la détection de LIGNE lit
désormais la main, plus tremblée que la ligne lissée, comme avant A38. `banc:quickshape` (cas de ligne compris)
reste vert.

### Script de banc pour Reda (navigateur)

Pinceau ou Stylo (StreamLine d'usine). Tracez VITE un hexagone, en environ une demi-seconde, puis tenez la
pointe immobile 1 s. Sur la base il sort en ellipse ; avec le patch il sort en hexagone régulier. Pareil pour une
étoile à 5 branches et un pentagone. Une ligne tracée vite puis tenue doit toujours se redresser en ligne.

## Retouches de la garde (A108, 18:55) — `a108-src.patch` régénéré sur f446992 (A107 committé)

`git diff | shasum` = **5b3642c2fbd2** ; sha1 du patch = **5b3642c2fbd2ec4c36d46a32cfa45a2213549781**
(`src/main.ts`, +69 −1). Le worktree est rebasé sur f446992, où `a107-bancs.patch` est déjà, au bit.

1. **Préallocation** : `mainBuf` est alloué pour 16 384 points (3 × 16 384 Float64 = 393 Ko, une fois par
   session). Aucune réallocation ne tombe donc en plein `pointermove` pour un trait ordinaire. Au-delà (plus de
   16 384 échantillons, soit environ 68 s de tracé continu à 240 Hz), le tampon double : 786 Ko alloués et 393 Ko
   copiés la première fois. Le commentaire donne ces chiffres.
2. **Invariant du lockstep** écrit au-dessus de `livePoints` : « tout écrivain passe par `ingerer` ou invalide la
   main ». `mainN = -1` est posé aux **11** sites qui remplacent `livePoints` sans passer par `ingerer` :
   - l'annulation (`cancelStroke`) ;
   - le mode ligne ;
   - les cinq branches d'édition de forme (ligne, rotation, triangle, polygone, ellipse) ;
   - la fin d'un geste de gomme interrompu ;
   - la finalisation (`endStroke`) ;
   - le ruban de l'API ;
   - la cristallisation elle-même.
   `noterMain` ne réécrit pas une main invalidée : elle le reste jusqu'au prochain posé, et le lockstep ne peut
   jamais être retrouvé par hasard.

Chiffres après retouche (build statique 4203, arrêté depuis) : `banc:api` **281 OK · 0 KO** + 24/0 (1 NON JOUÉ,
préexistant : le bundle) · `banc:quickshape` 12/0 · `banc:qs-cercle` 32/0 · `banc:qs-modificateurs` 69/0 (2 NON
JOUÉS, préexistants) · `banc:primitives` 54/0 · `banc:texte` 121 OK · 0 KO · 15 CP · tsc rc 0.

**Pour Reda (phrase de la garde).** À la cristallisation, la forme part de la MAIN. Aux coins, à vitesse vive, elle
peut dépasser de quelques px le ruban lissé qu'on voyait pendant le tracé. C'était le comportement d'avant A38.

## Hors sujet, signalé (règle « aucun KO » : à mettre dans la file)

- **QuickShape dépend de la DENSITÉ et du motif de tremblé (préexistant, AVANT A38 aussi).** Avec le tremblé
  périodique du banc (±1 px, motif `(i·7) % 3`), un hexagone ou un pentagone à 24 points par côté sort en ellipse,
  et une étoile à 36 points par côté sort `null`. C'est identique sur le parent d'A38 et sur le correctif ; à 12,
  36 et 96 points par côté, tout est reconnu. Je ne sais pas si une vraie main tombe dedans : le tremblé du banc
  est régulier, celui d'une main ne l'est pas. Scénario : `diag-a108.mjs` avec `KS=2` ou `KS=4`.
- **`banc:qs-modificateurs` : 2 cas NON JOUÉS** (code de sortie 3, sur la base comme sur le correctif) :
  l'hystérésis de l'aimant de rotation (3° contre 1,5°) et les angles exacts du carré. Ils exigent de publier en
  lecture seule `qsRotCran` et `shapeState.rect` dans `__encre`.
- **`banc:api` : 1 cas NON JOUÉ** (code 3) : la taille du bundle principal (+30 ko gzip au plus), à mesurer hors
  navigateur.

## Fichiers de diagnostic (scratchpad, hors dépôt)

`…/texte-plein/a107/diag/` : `.diag-a107.mjs` (5 gestes, sha1 des points), `.diag-a107b.mjs` (`timeStamp` reçus),
`.diag-a107c.mjs` (le zigzag par `dessin.trait`), `.diag-a108.mjs` (densités k). Journaux :
`…/texte-plein/a107/texte-*.log`, `…/texte-plein/a108/*.log`.
(`…` = `/private/tmp/claude-501/-Users-redabenlaid-Bureau---MacBook-Air-de-Reda-Encre-infinie/2d7e4223-2943-4fba-8bbb-09992b62e570/scratchpad`.)
