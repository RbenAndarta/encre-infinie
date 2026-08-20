# Marche 2 rebasée — le plan de coupe est l'ARÊTE DU LASSO (v2)

Branche `vague10-theme`, HEAD `fdb8dd7`. **Rien n'est committé.**
Serveur de banc : `http://localhost:5186` (5185 était pris par un serveur plus
ancien du MÊME arbre ; j'ai gardé le mien, toujours en vie pour re-mesure).
Patch figé : `scratchpad/arete-v2.patch` (777 l., blob `7586a270`).

Blobs des trois fichiers touchés :
- `src/transverse.ts` `907f75eb`
- `src/tessellate.ts` `b15b6f23`
- `bancs/banc-plans-coupe.mjs` `43a4804f`

---

## 1. RÉSUMÉ DU DIFF

| fichier | lignes exécutables | quoi |
|---|---|---|
| `src/transverse.ts` | ~55 ajoutées, 6 modifiées | l'arête du lasso VOYAGE avec la borne d'intervalle qui la porte, et devient le plan de coupe |
| `src/tessellate.ts` | **0** (vérifié mécaniquement : source privé de ses commentaires = IDENTIQUE à HEAD) | deux blocs de doc réalignés |
| `bancs/banc-plans-coupe.mjs` | cas 9 réécrit, cas 15 et 16 ajoutés | le banc protège enfin la tranche |

En trois lignes : chaque croisement de la section transverse mémorise l'ARÊTE du
lasso qui l'a produit (`segJs`) ; l'arête suit sa borne jusqu'au résultat de la
bissection (`bissRes.ja`/`jb`) ; `planFrontiere` en tire la normale, orientée dans
le sens du tracé, et elle remplace la tangente du parent comme plan de coupe des
frontières internes — la tangente restant le repli.

**Ce n'est PAS le patch parqué rebasé.** `indexerAretes`, `distSegSeg2`,
`areteLaPlusProche`, `PLAN_GRILLE_MAX`, `PLAN_COS_MIN` : aucun n'est repris.
L'arête n'est plus CHERCHÉE par proximité, elle est TRANSPORTÉE par identité —
c'est ce qui ferme les trois bloquants au lieu de les contourner, et c'est aussi
pourquoi il n'y a plus d'index spatial ni de coût à mesurer pour lui.

---

## 2. LES TROIS BLOQUANTS DU VERDICT DE LA GARDE n°3

### B3 — « même plan des deux côtés » : obtenu PAR CONSTRUCTION, et voici laquelle

La garde avait raison : sur une coupe oblique, le pris APPARAÎT et le reste
DISPARAÎT à des points `i` différents, donc toute mémoïsation PAR POINT ne
garantit rien (14/14 faux, jusqu'à 80° d'écart).

Ce qui tient l'invariant ici : les deux frontières sont faites par **LA MÊME
ARÊTE** — celle qui balaie la section d'un bord du trait à l'autre. Le pris naît
quand elle atteint un bord, le reste meurt quand elle atteint l'autre ; entre les
deux, c'est elle qui borne les deux intervalles. L'arête est transportée avec la
borne (`segJs` → `sectionSegmentAu` → `bissRes.ja/jb`), jamais re-cherchée.
L'égalité porte sur une IDENTITÉ D'ARÊTE, pas sur un point.

Ce qui reste propre à chaque côté est l'ORIENTATION du vecteur (retourné dans le
sens de la tangente locale). Ce n'est pas un défaut : chaque morceau garde ainsi
la matière de SON côté de la MÊME DROITE, et un côté ne peut pas se raboter
lui-même quel que soit le signe de l'autre. Le pavage n'a besoin que de la droite.

**Mesuré** — cas 16 neuf de `banc:plans-coupe`, sur un parent COURBE (le seul
régime qui sépare les deux constructions, cf. plus bas) :

| | entrée | sortie |
|---|---|---|
| ce diff | −7,0° vs −7,0° · sin **0,0000** | −7,0° vs −7,0° · sin **0,0000** |
| sabotage « planFrontiere désactivé » (= la tangente, l'état d'avant) | 42,0° vs 34,1° · sin **0,1379** | 57,9° vs 45,2° · sin **0,2195** |

### B2 — le coin au SOMMET du lasso : **élection PAR BORNE**, et la régression est fermée

Je choisis l'élection par BORNE : un ruban n'a le choix qu'entre les arêtes de
SES PROPRES bornes d'intervalle. Le reste, dont un seul côté touche le coin,
reçoit donc toujours la sienne — la configuration où la garde mesurait −50° au
lieu de +50° (100° d'erreur, deux fois pire que HEAD) ne peut plus se produire.
Quand un ruban a deux candidates (il possède le coin), il prend la plus
TRANSVERSE (`|cos|` maximal ; égalité départagée par la borne basse).

**Mesuré sur la géométrie de la garde** (trait horizontal r = 60, deux bords à
+50°/−50°, coin descendu de +90 à −90 **au pas de 5 px**) :

- de y = +90 à +65 (coin au-dessus de la largeur) : 3 rubans, `reste −50° | PRIS
  −50°→+50° | reste +50°` — chacun son arête, toujours ;
- de y = +60 à −55 (coin DANS la largeur, le cas nommé) : le reste devient **UN
  seul ruban continu SANS aucun plan** (le coin ne le coupe pas en deux, il
  l'amincit) et le pris garde `−50°→+50°`. **Aucun ruban ne reçoit une arête
  étrangère à aucune position.**
- MANQUE / SURPLUS (réunion des morceaux contre le parent) : **identiques au
  point près** entre arête et tangente à toutes les positions testées
  (153,5 / 153,25 / 146,75 / 112,75 / 83,75 / 38,5 / 8,5 px² · surplus 0 partout).

**CE QUI RESTE, nommé** : le régime « un ruban avec DEUX arêtes candidates » n'a
jamais décidé sur ce balayage. S'il décide un jour, l'erreur est bornée par
l'angle du coin, sur le seul morceau qui possède ce coin. C'est un défaut
POSSIBLE, pas un défaut observé — et je ne le fais pas passer pour l'un ou pour
l'autre.

### B1 — `PLAN_COS_MIN` : **retiré**, et l'absence de seuil est balayée sur deux axes

Le seuil n'est pas repris. L'élection par `|cos|` maximal fait déjà son travail :
sur le cas nominal qu'il servait à protéger (le lasso qui LONGE un trait épais),
chaque frontière offre une arête TRANSVERSE et une arête PARALLÈLE, et la
transverse gagne. **Mesuré, trois ordonnancements de sommets** (rectangle qui
longe par le haut, par le bas, sommets inversés) : plan élu **0,0°** dans les
trois — jamais 90° (le flanc).

Balayage **RAYON × ANGLE**, θ de 0 à 85° **au pas de 5°**, rayons **20 / 60 / 90**,
bande de 60 px, rastérisation **2 sous-pixels**, polarités séparées :

- **le plan élu vaut EXACTEMENT la normale de l'arête** à tous les θ où un plan
  existe (écart 0,0° sur les 3 × 18 cases) ;
- **MANQUE** (encre détruite) : arête ≤ tangente partout **sauf deux cases**, où
  l'arête est pire de **1,8 px² sur 21 119** (r = 20, θ = 5°) et de **0,3 px² sur
  68 704** (r = 60, θ = 25°) — 0,008 % et 0,0004 % du parent ;
- **SURPLUS** : 0,0 px² partout sauf trois cases à 0,5-1,0 px² (identiques dans
  les deux colonnes) ;
- **HORS DU LASSO** : arête ≤ tangente **partout**, gain jusqu'à −65 % (r = 90,
  θ = 10° : 1 015 vs 2 863 px²) ;
- **au-delà d'une trentaine de degrés les deux colonnes deviennent IDENTIQUES** :
  la fenêtre du plan ne s'ouvre plus, son orientation ne décide plus de rien. Un
  seuil y aurait protégé un régime où le plan est déjà inerte — c'est la raison la
  plus forte de ne pas en poser.

Il ne reste que le refus des dégénérescences (arête de longueur nulle, plan
exactement perpendiculaire au tracé), qui retombe sur la tangente, c'est-à-dire
sur le comportement d'avant la tranche.

---

## 3. AUTO-CHECKLIST §2

**1. Unités (n°50).** Tout ce que le diff ajoute vit dans UN seul repère : celui
de `baked`, en px de DESSIN. `segJs`/`ivJ`/`bissRes.ja` sont des INDICES de
sommet, pas des longueurs — aucune comparaison avec une grandeur métrique.
`planFrontiere` ne compare que des quantités sans dimension : `eL > 1e-9` (une
longueur en px de dessin contre un epsilon de dégénérescence, comme le
`slen > 1e-9` voisin) et `|cos|` contre `|cos|` (deux cosinus de vecteurs
UNITAIRES — `nx,ny` normés par `eL`, `stx,sty` normés par `slen` en amont). Le
vecteur rendu est unitaire, exactement comme `dirSeg` qu'il remplace, donc
`tessellate.ts` le renormalise pour rien mais ne change pas d'unité (leçon n°50 :
même unité ET même référentiel — ici le repère local du morceau dans les deux cas).

**2. État transitoire (n°49).** **Sans objet, et c'est vérifiable** : aucun
drapeau n'est ajouté à un trait ni à un calque. Les deux seuls états neufs sont
`bissRes.ja/jb` (tampon module, écrit et lu dans la MÊME expression, à trois
lignes d'écart, réinitialisé à −1 en tête de chaque `bissectionFrontiere`) et
`dirFrontiere` (variable locale, portée = une itération de boucle). Rien ne
traverse une frame, rien ne survit à `rubansDepuisSections`, donc ni
`refreshVisible`, ni `processMountQueue`, ni la purge de `mounted`, ni `compose`,
ni les tuiles, ni les vignettes n'ont à l'honorer, et aucune sortie de geste
(pointerup/cancel, Échap, Suppr, ⌘Z, changement d'outil, suppression) n'a à le
remettre à faux. `segJs` est un tampon d'appel comme `segTs`, consommé avant
l'appel suivant.

**3. TDZ (n°11).** **Sans objet** : `src/main.ts` n'est PAS touché (0 ligne au
diff), aucune variable n'est ajoutée à `clearSelection` ni à un callback de
`tools.install`, et rien de neuf n'est déclaré au niveau module de `main.ts`.
Les deux constantes de module ajoutées (`segJs`, `ivBissJ`, `ivBiss2J`) vivent
dans `transverse.ts`, avant tout usage, dans un module sans effet de bord à
l'import.

**4. Boucle de fond (n°33/50).** **Aucune recuisson ne peut se ré-armer.**
`planFrontiere` est appelé UNIQUEMENT depuis `rubansDepuisSections`, qui tourne au
RELÂCHÉ du lasso (`main.ts:5706` et `main.ts:17858` — inchangés) ; il ne fait
aucun `append`, aucun `remove`, ne touche ni `dirty`, ni la file de montage, ni
un chunk. Cycle « après convergence + 1 trait » : le trait de plus passe par le
tessellateur avec un `cutStartDir` d'une valeur différente — une DONNÉE de plus,
jamais un déclencheur. La seule sortie du diff est le contenu de deux champs
optionnels d'un objet rendu à l'appelant. Rien ne se ré-arme.

**5. Fondu et geste (n°47/41).** **Sans objet** : aucun chemin d'apparition n'est
touché, aucun fondu n'est démarré ni redémarré, rien qui se DÉPLACE ou revienne
d'un undo ne passe par du code neuf. Les mesures de ce rapport qui passent par le
navigateur (`reda-geo.mjs`, `banc:coupe-biais`) attendent des ms RÉELLES : elles
réutilisent `frame()` du harnais et les `setTimeout` de 800 ms de l'aller-retour
de zoom du banc, pas un compteur de frames.

**6. Vérité document vs rendu (n°48/43).** Les chiffres qui jugent la tranche sont
lus sur le DOCUMENT ou sur la GÉOMÉTRIE, jamais sur une structure de rendu : le
débord vient de l'image EXPORTÉE comparée par décalage d'index, avec la couleur
d'encre relevée sur `strokes[]` (jamais sur une constante de palette) ; les plans
sont lus sur `s.brush.cutStartDir` du document ; MANQUE/SURPLUS comparent des
rastérisations de la GÉOMÉTRIE produite par le code de production transpilé.
Sur le seuil atteignable : la borne du cas 9 est désormais **relative au témoin**
(le même ruban sans rabattement des quads), donc atteignable par construction —
elle ne demande pas un zéro que la représentation en rubans ne peut pas rendre.

---

## 4. `npm run build`

**VERT.** `tsc` sans erreur, `vite build` en 2,30 s, 770 modules.

---

## 5. LES BANCS — AVANT / APRÈS, sur MON build (leçon n°118 : chaque chiffre re-mesuré ici)

| banc | AVANT (`fdb8dd7`) | APRÈS |
|---|---|---|
| `banc:plans-coupe` | 15 OK · 0 KO · 2 CP | **17 OK · 0 KO · 2 CP** (cas 9 réécrit, 15 et 16 neufs) |
| `banc:t3` | 11 OK · 0 KO · 3 CP | **11 OK · 0 KO · 3 CP** |
| `banc:cout-lame` | 11 OK · 0 KO · 2 CP | **11 OK · 0 KO · 2 CP** |
| `banc:gomme-ordre` | 5 OK · 0 KO · 1 CP | **5 OK · 0 KO · 1 CP** |
| `banc:cout-lasso` | — | **6 OK · 0 KO · 2 CP** · tâche 91 ms (borne 120) · `selectByLasso` **75,8 ms** (borne 100) |
| `banc:coupe-biais` | 10 OK · **2 KO** | **11 OK · 1 KO** |

### `banc:coupe-biais`, cas par cas

- **cas 1 (la cible)** : **10,71 % → 4,50 %** de débord. Toujours ROUGE, borne de
  1 % **INTACTE** (jamais touchée).
- **cas 2 (le manque)** : 2,13 % → **2,04 %** — le morceau n'a pas maigri pour
  gagner ça.
- **cas 3 (chemin LONGITUDINAL)** : **0 px en trop · 0 px manquant**, exact au
  pixel, inchangé.
- **cas 4 (recuisson LOD)** : 4,5 % → 4,5 %, écart 0.
- **cas 5 (aller-retour `.encre`)** : empreinte `d0d0c23e → d0d0c23e`, débord
  identique.
- ⚠️ **cas 6 (rotation) — IL A BOUGÉ, et je le rapporte au lieu de l'absorber.**
  Il était ROUGE à **−2,30 pt** (arbitrage de Reda) ; il est maintenant **VERT à
  −1,34 pt** (2 459 → 2 426 px, témoin 0,00 %, borne 2 pt). Le morceau perd moins
  d'aire au quart de tour qu'avant. Je n'ai touché ni ce cas, ni sa borne, ni le
  chemin de rotation : le plan mieux orienté fait simplement face à ses embouts
  après rotation comme avant. **C'est un arbitrage de Reda qui redevient sans
  objet — à lui de dire s'il le veut ainsi.**
- **cas 7** : 2 plans hérités, conformes, désormais `[0,9864 ; −0,1644]`
  (l'arête) au lieu de `[1 ; 0]` (la tangente).
- **cas 8 / 8bis / 9 (Distort, undo/redo)** : verts, les plans tournent et
  reviennent.
- **cas 10 (morceau court au bout rond)** : manque 1,05 %, débord 16,1 → 16,05 %.
- **CP1** : tombe (bon).

### LA MESURE QUI JUGE LA TRANCHE — la géométrie de la capture de Reda

Instrument : `scratchpad/reda-geo.mjs`, méthode du cas 1 de `banc:coupe-biais`
(balayage **au pas de 1 px** de viewport, image exportée à ×1 caméra au repos,
décalage ENTIER, pixels PLEINS à 40/canal de l'encre relevée sur le DOCUMENT).
**Validé en rejouant D'ABORD la géométrie du banc** : il rend 10,71 % / 2,13 %,
c'est-à-dire le cas 1 et le cas 2 au centième.

Géométrie : pinceau 32 / opacité 1, pression en FUSEAU (0,15 → 1 → 0,15), trait
(300, 700) → (800, 250), lasso `[[460,415],[590,365],[640,495],[510,545]]`,
déplacement (260, 200), **translatée de −150 px en y** — le glissement d'origine
finit sous `#btn-sel-bool-add` et `obstacle()` le refuse ; une translation ne
change aucun angle.

| | AVANT | APRÈS |
|---|---|---|
| débord | **9,87 %** (821 px sur 8 321 enfermés) | **3,08 %** (256 px) |
| manque | 0,66 % (55 px) | **0,64 %** (53 px) |
| quartiers de débord ≥ 10 px | **431 px** @ (616,270) + **390 px** @ (495,368) | **187 px** @ (494,363) + **41 px** @ (615,278) |
| plans portés par le document | −42,0° (la tangente du parent) | **−21,0°** (la normale des arêtes DA/BC du quad) |

Les « deux quartiers pleins aux bouts » sont bien la forme du résidu, et ils
tombent de 821 à 256 px. **−69 % de débord.**

⚠️ **Ce n'est pas le 7,15 % annoncé par la boucle**, et je ne le fais pas semblant :
l'instrument de ce matin ne se trouve dans aucun scratchpad de la machine, et j'ai
dû reconstruire la brosse et le profil de pression. Mon AVANT et mon APRÈS sont
mesurés avec LE MÊME instrument, sur MON build, des deux côtés (leçon n°119 : un
chiffre porte son instrument et son pas). La comparaison qui vaut est
9,87 → 3,08 %, pas 7,15 → 3,08 %.

### Neutralité

- **Chemin LONGITUDINAL exact au pixel** : `banc:coupe-biais` cas 3, 0 / 0.
- **Trait ordinaire BIT-IDENTIQUE** : `src/tessellate.ts` privé de ses
  commentaires est **IDENTIQUE à HEAD** (vérifié mécaniquement, 0 ligne
  exécutable) ; `src/main.ts` n'est pas touché ; dans `transverse.ts`, la seule
  fonction atteignable hors coupe transverse est `segPolyCrossings`, dont la
  valeur de retour et le contenu de `segTs` ne bougent pas d'un ulp (elle ÉCRIT
  en plus dans un tableau privé). `complementIv` garde son `Math.max` mot pour
  mot, pour ne pas déplacer un `-0`.

---

## 6. LE BANC A ÉTÉ SABOTÉ AVANT DE SERVIR (leçon n°96) — 5 sabotages joués

Chacun est une mutation d'UNE ligne de `src/transverse.ts`, jouée sur cet arbre,
puis annulée (source saine restaurée depuis `scratchpad/transverse.SAIN.ts`).

| # | sabotage | ce qui tombe |
|---|---|---|
| **A** | `planFrontiere` rend toujours `undefined` (= la tangente, l'état d'avant) | **cas 15** (plans à 0,0°, pire écart 9,5°) et **cas 16** (sin 0,1379 / 0,2195). **Les 14 autres restent VERTS** — c'est la preuve que ces deux cas neufs sont la SEULE protection de la tranche, et la raison de les écrire |
| **B** | (= A) | — |
| **C** | l'orientation n'est pas retournée vers le sens du tracé | **cas 9** (100 % du témoin, 2 439,75 px² derrière son plan) et **cas 15** (170,5° au lieu de −9,5°, pire écart 180°). Le cas 16 SURVIT, et c'est juste : il mesure la DROITE, pas le sens |
| **D** | le COMPLÉMENT perd ses arêtes (le côté RESTE retombe sur la tangente) | **cas 15** (les deux bouts `reste` à 0,0°, les deux `pris` à −9,5°) et **cas 16** (sin 0,7543 / 0,7894) |
| **E** | `segJs` ne suit pas `segTs` dans l'insertion triée | **RIEN NE TOMBE — 17 OK.** Voir la réserve ci-dessous |

---

## 7. RISQUES & QUESTIONS OUVERTES — rien de lissé

1. **Le sabotage E n'est attrapé par aucun cas, et je n'ai pas su le rendre
   attrapable.** Pour l'exercer il faut qu'une même section soit croisée par deux
   arêtes NON PARALLÈLES arrivant dans le désordre des `t`, ET que ces deux-là
   bornent l'intervalle qui disparaît. Trois géométries construites exprès (bande
   étroite de 3 à 6 px, coin à pentes opposées, sommets inversés) n'y sont pas
   parvenues. La réserve est écrite EN TÊTE de `segJs` dans le code pour que le
   prochain lecteur ne croie pas la ligne couverte.
2. **J'ai RÉÉCRIT le cas 9 de `banc:plans-coupe`, et c'est le point le plus
   discutable du diff.** Il comptait l'encre derrière le plan QUE LE MORCEAU
   PORTE ; ce plan tourne maintenant avec la correction, donc la grandeur n'est
   plus comparable à elle-même. Ventilé sur la géométrie du banc :

   | plan porté | derrière SON plan | hors du LASSO |
   |---|---|---|
   | tangente (avant) | 47,5 px² | **197,0 px²** |
   | arête (après) | 126,75 px² | **163,0 px²** |

   Le nombre qui MONTE change de droite ; celui qui BAISSE ne change pas de
   référence. J'ai borné le second (hors du lasso, relatif au témoin sans
   rabattement des quads : 65,4 % contre 100 % au sabotage, borne 75 %) et je
   REPORTE le premier sans le borner. **Un banc qu'on réécrit pour qu'il passe au
   vert est exactement le banc complaisant de la leçon n°95 : je le signale plutôt
   que de l'enterrer, et c'est à la garde et à Reda de dire si la réécriture est
   honnête.** Ce qu'elle coûte : le cas ne protège plus que le rabattement des
   quads (il survit au sabotage A, à 70,4 %), ce qui était déjà vrai de sa version
   d'avant.
3. **Le cas 6 de `banc:coupe-biais` est passé de rouge (−2,30 pt) à vert
   (−1,34 pt).** Le brief demandait qu'il reste rouge au même chiffre. Il a bougé
   dans le bon sens, sans que je touche ni le cas, ni sa borne, ni le chemin de
   rotation. **Information, pas absorption** — l'arbitrage de Reda derrière ce
   rouge redevient sans objet, et c'est à lui.
4. **Deux cases du balayage où l'arête détruit un CHEVEU de plus que la
   tangente** : 1,8 px² (r = 20, θ = 5°) et 0,3 px² (r = 60, θ = 25°), soit
   0,008 % et 0,0004 % du parent. C'est de l'ordre du bruit de rastérisation à
   2 sous-pixels, mais je ne l'affirme pas — je n'ai pas rejoué le balayage à un
   pas plus fin pour le prouver. **Non vérifié : que ces deux cases soient du bruit
   et non un régime.**
5. **Le régime « deux arêtes candidates » n'a jamais décidé** sur le balayage du
   coin. Le départage `|cos|` maximal + borne basse n'est donc PAS exercé par une
   mesure — il est écrit, typé, mais non prouvé sur une géométrie réelle.
6. **`banc:cout-lasso` a été mesuré pendant que la machine porte d'autres
   agents** : 91 ms (borne 120) et 75,8 ms (borne 100). Les deux passent, mais la
   marge de la tâche n'est pas énorme. **À re-mesurer au repos.** Structurellement
   le diff n'ajoute au coût qu'une écriture d'entier par croisement et deux tours
   de boucle par frontière — il n'y a plus d'index spatial du tout, contrairement
   à la version parquée qui coûtait +0,038 à +0,11 ms/trait.
7. **Aucune mesure au navigateur du banc VISUEL/ressenti.** Je ne pilote pas
   Chrome à la main : tout ce qui est ci-dessus vient de bancs Playwright et de
   sondes de géométrie. **Je n'affirme pas que le banc visuel est passé.** Le
   script à jouer est au §8.
8. **Le second bug que j'ai vu et que je NE corrige PAS dans ce diff** : sur la
   géométrie de Reda, un des morceaux reçoit son plan par le REPLI (la tangente du
   parent) parce que la bissection n'a trouvé sa frontière dans aucune de ses
   évaluations — le chemin `bissRes.fa = a / fb = b`, documenté comme « pas du
   code mort ». Ce repli est ANTÉRIEUR à ce diff et il est conservateur (il rend
   ce que HEAD rendait), mais il veut dire qu'un morceau sur cinq, sur une
   géométrie réelle, n'a pas de frontière bissectée. **Signalé, pas corrigé.**

---

## 8. SCRIPT DE BANC POUR REDA (ce que je ne peux pas jouer)

Serveur : `npm run dev` puis l'URL habituelle. **Ne pas utiliser `?seed=`** pour
le ressenti : c'est son canvas qu'il juge (mais alors : annuler ses traits d'essai
après, leçon n°24).

1. **LE GESTE DU CONSTAT.** Pinceau, taille ~32, opacité 1. Tracer un trait
   diagonal ÉPAIS en appuyant progressivement (fuseau), du bas-gauche vers le
   haut-droite. Prendre l'outil Sélection → mode Lasso. Entourer une portion du
   trait avec un lasso **PEU INCLINÉ par rapport au trait** (un quadrilatère franc
   qui le traverse en biais, pas perpendiculairement). Relâcher, puis GLISSER le
   morceau de 300 px à côté.
   **À REGARDER, au pixel** : les deux BOUTS du morceau déplacé. Ils doivent être
   coupés PARALLÈLEMENT aux deux bords du lasso, pas perpendiculairement au trait.
   Le résidu attendu n'est pas nul : il reste ~3 % de débord (contre ~10 % avant),
   sous la forme de deux petits quartiers aux bouts, du côté du bord oblique.
2. **LES DEUX MOITIÉS SE RECOLLENT.** Même geste, mais NE PAS déplacer : Échap.
   Puis zoomer à fond sur chaque coupure.
   **À REGARDER** : aucune ligne de papier entre le morceau pris et le reste. Les
   deux bords doivent être la MÊME droite. C'est l'invariant de la garde n°3 ; si
   un jour de papier apparaît, c'est CE diff qu'il faut regarder.
3. **LE LASSO QUI LONGE (non-régression).** Trait épais horizontal ; lasso qui
   longe le trait pour n'en prendre qu'une demi-largeur dans le SENS DE LA
   LONGUEUR ; déplacer.
   **À REGARDER** : les bouts du demi-ruban restent DROITS et perpendiculaires,
   pas rasés en biais sur toute leur longueur. C'est le régime que l'ancien seuil
   `PLAN_COS_MIN` prétendait protéger et que j'ai retiré.
4. **LE COIN DANS LA LARGEUR.** Trait TRÈS épais (taille max) ; lasso en pointe
   (un V franc) dont la POINTE tombe au milieu de la largeur du trait ; relâcher,
   déplacer.
   **À REGARDER** : le reste ne doit pas être mordu — il doit juste s'amincir
   autour de l'encoche. Le morceau pris est un coin ; son bout peut être coupé
   selon un seul des deux bords, c'est assumé.
5. **LE LASSO PERPENDICULAIRE (neutralité).** Même trait, lasso franchement
   perpendiculaire. Rien ne doit avoir changé par rapport à avant : coupe droite,
   nette, aucun arrondi.
6. **APRÈS COUP.** Zoom profond ×50 sur une coupure après avoir relâché
   (recuisson LOD), puis ⌘Z / ⌘⇧Z, puis export/import `.encre` s'il veut : la
   coupe doit rester identique. Les trois sont verts au banc, mais c'est son œil
   qui tranche.
7. **DENSE + LEGACY.** `?seed=8000` dézoomé : le lasso doit rester instantané au
   relâché (mesuré 76-91 ms sur une machine chargée). Puis `?legacy=1` : la coupe
   transverse ne doit rien y casser.

---
---

# PARTIE II — le BLOQUANT B3 de la garde : l'appariement PAR COUPURE

Patch re-figé : `scratchpad/arete-v2.patch` (988 l., blob `2472dc0b`), **restreint à
mes trois fichiers**. Blobs : `src/transverse.ts` `2fd69cc2` ·
`src/tessellate.ts` `b15b6f23` (inchangé) · `bancs/banc-plans-coupe.mjs` `e9a06eb2`.

⚠️ **L'ARBRE EST PARTAGÉ** : `package.json` (ajout de `banc:zoom-profond`) et
`bancs/banc-zoom-profond.mjs` viennent d'un AUTRE agent. Ils ne sont PAS dans mon
patch — je l'ai généré fichier par fichier après l'avoir constaté.

Serveur de banc : `http://localhost:5190` (celui de 5186 est mort en cours de
route, `ERR_CONNECTION_REFUSED` sur `banc:t3` ; relancé, tous les bancs rejoués).

## 1. LE DÉFAUT, REPRODUIT AVANT D'ÊTRE CORRIGÉ

La garde a raison, et je l'ai rejoué avec ma propre sonde (trace posée en tête de
`planFrontiere` par substitution de source ; `src/` non touché). Sur son arc
`Rc = 1500` sur 300 px (11,5° d'arc), rayon 20, bande à 63°, les quatre appels :

```
OUVRE i=17 dedans [-1.000,-0.840] → ja=-1 jb=0     élection · pris.début
FERME i=20 dehors [ 0.820, 1.000] → ja=0  jb=-1    élection · reste-avant.fin
OUVRE i=24 dehors [-1.000,-0.997] → ja=-1 jb=-1 <<< AUCUNE ARÊTE · reste-après.début
FERME i=27 dedans [ 0.519, 1.000] → ja=2  jb=-1    élection · pris.fin
```

Le troisième appel tombe sur le REPLI de la bissection (`bissRes.fa = a`,
`fb = b`, aucune arête) : T1 pose sa section à la normale CENTRÉE, la bissection à
celle DU SEGMENT, et en virage les deux ne trouvent pas le même intervalle. Un
côté monte à l'arête, l'autre reste à la tangente. **Mon §7.8 (partie I) décrivait
ce repli comme « conservateur » : c'était vrai CÔTÉ PAR CÔTÉ et faux pour la
COUPURE.** La garde a mis le doigt exactement là.

## 2. LE CORRECTIF — `apparier`, dans `rubansDepuisSections`

Une coupure est UN événement. Chaque frontière interne s'enregistre et cherche la
dernière frontière NON APPARIÉE du côté OPPOSÉ ; quand les deux se trouvent, **le
plan trouvé va au côté qui n'a rien trouvé**, ré-orienté sur la tangente locale du
receveur (les deux portent la même DROITE, chacun garde la matière de SON côté).

**Qui gagne, et pourquoi, écrit dans le code** : l'appariement ne remplit qu'un
TROU. Deux côtés qui trouvent des arêtes DIFFÉRENTES les gardent chacune — c'est
le cas du COIN, où forcer l'une des deux rendrait à un morceau une arête qui n'est
pas la sienne, c'est-à-dire la régression à 100° de la revue n°3. **L'arête
trouvée est une information ; l'absence d'arête n'en est pas une.**

Pourquoi « la dernière du côté opposé » est exact et non heuristique : une coupure
est faite par une arête qui BALAIE la section — elle y entre (le morceau qui
apparaît naît) et elle en sort (le morceau d'en face meurt) ; les deux événements
encadrent le balayage, l'apparition d'abord, et rien du côté opposé ne s'intercale.
Une SCISSION ou une FUSION (même `inside` des deux côtés) n'est pas une coupure
entre deux mondes : elle ne s'apparie avec rien. Une frontière d'ouverture cesse
d'être appariable dès que son ruban se ferme (`oublier`), donc la liste ne peut pas
grandir au-delà du nombre de rubans vivants.

## 3. LA MESURE — 349 configurations, TROIS colonnes, MÊME instrument

Balayage `Rc × longueur × s0 × pente × rayon` (Rc ∈ {200, 300, 600, 1500, 4000} ·
longueur ∈ {200, 300, 400} · s0 = longueur × {0,35 ; 0,5 ; 0,65} · pente ∈
{1, 2, 4, 6} · rayon ∈ {20, 40, 60}), écart mesuré en SINUS entre les deux plans
d'une même coupure, `SIN_MAX = 0,01`.

| colonne | violations | pire écart |
|---|---|---|
| **APPARIÉ** (ce diff) | **0 / 349** | **0,00°** |
| PAR CÔTÉ (le même build, appariement neutralisé) | 24 | **28,31°** (`Rc1500/L300/s0150/p2/r20`) |
| TANGENTE (`planFrontiere` neutralisé = `fdb8dd7`) | 273 | 26,16° |

Les deux chiffres de la garde sont reproduits au centième : **28,31°** pour
l'élection par côté et **0,95°** pour la tangente sur SA configuration.

⚠️ **ET J'AI DÛ CORRIGER MON PROPRE INSTRUMENT, pas le code.** Ma première passe
donnait « APPARIÉ : 1 violation à 45,00° » sur `Rc200/L400/s0140/p1/r60`. Tracé :
la bande (60 px) y est plus ÉTROITE que le trait n'est large (120 px), donc le
dehors est en DEUX morceaux LATÉRAUX qui COEXISTENT tout du long — les étiquettes
« avant / après » mentaient et je comparais les plans de DEUX COUPURES
DIFFÉRENTES. La garde de prémisse ajoutée (les deux restes ne se chevauchent pas
le long du tracé, par index du point baké le plus proche) écarte 68 configurations
sur 417 et le faux positif avec. **Cette garde est aussi dans le cas 16 du banc**,
sinon le cas rougirait un jour sur du code correct.

## 4. LE BANC — cas 16 réécrit sur TROIS géométries

`banc:plans-coupe` : **17 OK · 0 KO · 2 CP**.

```
16 · les deux côtés d’une coupure portent la MÊME droite, sur TROIS géométries
   A · arc large, bande à 45°            : entrée −7,0° vs −7,0° · sortie −7,0° vs −7,0°   (sin 0,0000)
   B · arc de la revue (Rc 1500), 63°    : entrée −20,9° vs −20,9° · sortie −20,9° vs −20,9° (sin 0,0000)
   C · le même, bande TRAPÈZE (63°/81°)  : entrée −20,9° vs −20,9° · sortie −3,8° vs −3,8°   (sin 0,0000)
```

Chacune défend un défaut différent, et c'est mesuré par sabotage :
- **A** sépare l'ARÊTE de la TANGENTE ; elle ne voit RIEN du défaut d'appariement.
- **B** est la géométrie de la revue : elle seule sépare l'APPARIEMENT de
  l'élection par côté.
- **C** a ses deux arêtes coupantes de pentes DIFFÉRENTES (les deux coupures n'ont
  donc pas le même plan) : elle existe pour distinguer un appariement du BON côté
  d'un appariement de n'importe qui.

## 5. SABOTAGES — quatre neufs, joués sur cet arbre

| # | sabotage | ce qui tombe |
|---|---|---|
| **F** | `apparier` neutralisé (`poser` ne pose rien) | **cas 16, géométrie B** : `sortie −20,9° vs 7,5°`, **sin 0,4742 = 28,3°** — le chiffre exact de la garde |
| **G** | le partenaire est du MÊME côté au lieu de l'opposé | **rien ne tombe** — voir la réserve |
| **H** | l'appariement ÉCRASE un plan déjà trouvé | **rien ne tombe** — voir la réserve |
| **I** | l'orientation n'est pas refaite à l'adoption | **rien ne tombe** — voir la réserve |
| **J** | `oublier()` retiré (une frontière d'ouverture reste appariable après fermeture) | **rien ne tombe** — voir la réserve |

Les sabotages A/C/D/E de la partie I ont été rejoués : inchangés.

## 6. NEUTRALITÉ — rien d'autre n'a bougé

- `src/tessellate.ts` privé de ses commentaires : **IDENTIQUE à HEAD** (revérifié).
- `banc:coupe-biais` : cas 1 **4,50 %**, cas 2 2,04 %, cas 3 **0/0 au pixel**,
  cas 6 −1,34 %, cas 10 1,05 % — **tous identiques à la partie I**.
- `banc:t3` 11/0 · `banc:cout-lame` 11/0 · `banc:gomme-ordre` 5/0.
- `banc:cout-lasso` : tâche **71 ms** (borne 120), `selectByLasso` **62,5 ms**
  (borne 100) — plus BAS qu'en partie I (91 / 75,8), machine moins chargée ; le
  coût ajouté par l'appariement (un petit objet et un balayage de quelques entrées
  par frontière) est sous le bruit de cette mesure.
- Géométrie de la CAPTURE DE REDA, même instrument, même pas : **3,08 %** de
  débord, 0,64 % de manque — **inchangé**. Mais le morceau `id 2`, dont le plan de
  début était le REPLI (la tangente du parent, `[0,7433 ; −0,6690]`), porte
  maintenant **`[0,9333 ; −0,3590]`** : l'appariement lui a donné l'arête que son
  côté d'en face avait trouvée. C'est exactement le trou du §7.8 de la partie I,
  et il est bouché.
- Balayage θ × rayon (partie I §B1) rejoué : **identique case pour case** — il
  tourne sur un trait DROIT, où les deux côtés s'accordaient déjà.

## 7. LES DEUX PHRASES — réécrites, et elles citent la grandeur du banc

- doc de `RubanTransverse.dirStart` : n'affirme plus « l'invariant est tenu par
  identité d'arête ». Elle ÉNUMÈRE les **trois** constructions successives et
  pourquoi chacune a été mesurée fausse (dont la mienne, avec ses 28,3° contre
  0,95°), puis dit ce qui le tient — `apparier` — et **nomme la grandeur que le
  banc verrouille** : l'écart en SINUS entre les deux plans d'une même coupure,
  `banc:plans-coupe` cas 16.
- doc de `planFrontiere` : dit désormais l'inverse de ce qu'elle disait —
  **« cette fonction ne tient PAS, à elle seule, l'invariant »**, elle élit PAR
  CÔTÉ, et c'est `apparier` qui ferme le trou.

## 8. RÉSERVES DE LA PARTIE II — quatre lignes défensives NON EXERCÉES

Je les nomme au lieu de les faire passer pour couvertes (leçon n°96 : un cas qui
survit à un sabotage ne protège pas de ce sabotage).

1. **G — « le partenaire est du côté OPPOSÉ »** n'est attrapé par aucun cas, et je
   sais POURQUOI, c'est mesuré : sur toutes les géométries que j'ai su construire,
   l'ADOPTION ne se produit que sur une bande PARALLÉLOGRAMME — dès que les deux
   arêtes coupantes cessent d'être parallèles (trapèze à 2,05 · 2,2 · 2,5 · 3 · 4 ·
   6, et à rayon 40), la bissection du côté qui manquait REUSSIT et il n'y a plus
   rien à adopter. Or sur un parallélogramme les deux arêtes ont la MÊME normale :
   un appariement du mauvais côté rend la même valeur. Le sabotage est donc
   invisible **par la géométrie**, pas par négligence du banc.
2. **H — « n'écrase jamais un plan déjà trouvé »** : pour l'exercer il faudrait une
   coupure dont les deux côtés élisent des arêtes DIFFÉRENTES — mais un cas qui
   asserte l'égalité des deux plans ne peut pas, par construction, contenir une
   telle géométrie. Cette ligne est ce qui protège le COIN (bloquant B2) ; elle
   se relit, elle ne se mesure pas ici.
3. **I — l'orientation refaite à l'adoption** : le cas 16 mesure un SINUS, donc il
   est aveugle au SENS par construction. Un sens inversé ne coûte rien tant que la
   tangente ne tourne pas de plus de 90° entre les deux frontières d'une coupure —
   régime hors du domaine testé (la prémisse « une entrée, une sortie » y tombe).
   Ré-orienter est strictement plus sûr que ne pas le faire, et c'est le seul
   argument que j'ai.
4. **J — `oublier()`** : rien ne tombe sans lui. Il borne la liste et empêche une
   frontière d'ouverture périmée d'être adoptée par une coupure ultérieure ; je
   n'ai pas su construire la géométrie qui l'exige.

Et la réserve de la partie I qui **tombe** : le §7.8 (« un morceau sur cinq n'a pas
de frontière bissectée ») n'est plus un risque pour le PLAN — le morceau concerné
reçoit désormais celui de son côté d'en face, vérifié sur la géométrie de Reda. Le
repli de la bissection lui-même (T1 à la normale centrée vs bissection à celle du
segment) reste ouvert et **n'est pas corrigé dans ce diff** : c'est un second
sujet, et il est signalé, pas absorbé.

## 9. SCRIPT DE BANC POUR REDA — un point à ajouter

Aux 7 étapes de la partie I, ajouter :

8. **LE TRAIT À PEINE COURBE.** Un long trait presque droit (une très légère
   courbe du poignet, pas un arc franc), épais ; lasso oblique qui le traverse ;
   relâcher SANS déplacer, puis zoomer à fond sur les DEUX coupures.
   **À REGARDER** : aucun jour de papier entre le morceau pris et le reste, aux
   deux bouts. C'est le régime exact où la revue a trouvé 28° d'écart entre les
   deux plans d'une même coupure — invisible à ×1, visible au zoom profond.

---
---

# PARTIE III — B3bis : l'encre DÉTRUITE, et la FORME du lasso

Patch re-figé : `scratchpad/arete-v2.patch` (1 444 l., blob `314004e9`).
Blobs : `src/transverse.ts` `260de303` · `src/tessellate.ts` `9d507fc2` ·
`bancs/banc-plans-coupe.mjs` `0d288505`. Serveur de banc : `http://localhost:5190`.

⚠️ **`src/tessellate.ts` N'EST PLUS À ZÉRO LIGNE EXÉCUTABLE.** Il en porte UNE :
`const PLAN_LAISSE = 1.4` devient `export const`. `transverse.ts` en DÉRIVE son
seuil (`1/√(1 + PLAN_LAISSE²)`) au lieu d'en recopier la valeur — un jumeau
numérique de cette constante divergerait au premier réglage (leçon n°94). Aucun
comportement ne change : ajouter `export` à une constante n'a pas d'effet à
l'exécution, et le reste du fichier est toujours identique à HEAD hors
commentaires (vérifié mécaniquement, le diff exécutable se réduit à cette ligne).

## 1. CE QUE LA REVUE A TROUVÉ, ET CE QUE J'AI REPRIS

J'ai repris SON instrument (`garete/sweep.mjs`, `lib2.mjs`, `t12-strict.mjs`,
`t9-lasso-doux.mjs`, `t6-falaise.mjs`), joué contre MON arbre — pas le mien. Ses
trois constats se reproduisent sur le patch figé, et son diagnostic est juste :
mon appariement de la partie II ne couvrait PAS le régime du lasso à main levée.

Trois mécanismes DISTINCTS, que j'ai dû séparer pour les traiter :

1. **un côté sans arête** (partie II) — fermé par l'appariement ;
2. **les deux côtés élisent des arêtes DIFFÉRENTES.** C'est le cas NOMINAL d'un
   lasso à main levée : son bord est une polyligne de quelques pixels par segment,
   les deux frontières d'une coupure tombent à des `t` différents donc sur deux
   segments voisins, et leurs normales diffèrent de toute l'ondulation du poignet.
   **L'appariement de la partie II ne le voyait pas** : il ne remplissait qu'un
   trou. Fermé ici — une coupure, un plan, TOUJOURS ;
3. **l'ordre des événements n'est pas celui que je supposais.** Sur ces mêmes
   lassos, le reste d'AVAL s'ouvre avant que le pris ne se ferme, et le reste
   d'AMONT se ferme APRÈS lui. Ma règle « le plus récent du côté opposé »
   appariait alors deux OUVERTURES entre elles (deux coupures différentes), et
   mon `oublier()` retirait une frontière encore appariable. Les deux corrigés.

## 2. LE CORRECTIF — trois règles, chacune apprise par une mesure

- **UNE COUPURE, UN PLAN, sans exception.** `apparier` ne remplit plus un trou :
  il POSE la même droite des deux côtés, y compris quand les deux avaient déjà
  élu. Le repli lui-même est partagé (les deux tangentes d'un parent COURBE ne
  sont pas la même — c'est ce que `banc:plans-coupe` cas 16 attrape).
- **Le partenaire est du côté OPPOSÉ *et de sens OPPOSÉ*** (une apparition avec
  une disparition). Leur ORDRE n'est pas garanti et le supposer a coûté deux
  corrections mesurées.
- **`fusionner` : bissectrice quand les deux arêtes SONT D'ACCORD, la plus
  TRANSVERSE sinon.** Le seuil d'accord est `cos 45°` : deux normales à moins
  d'un quart de tour sont deux lectures du même bord ; au-delà, c'est un COIN du
  lasso, et leur moyenne ne suit ni l'un ni l'autre.
- **`PLAN_COS_MIN` REMIS**, dérivé de `PLAN_LAISSE`, appliqué **à la coupure** et
  pas au côté.

### Ce que chaque règle vaut, mesuré, et pas supposé

| variante | encre détruite (160 lassos, vs tangente) | débord gagné | Reda |
|---|---|---|---|
| **ce diff** | **+3 477 px²** · 104 pires / 2 meilleurs | **8,0 %** | **3,08 %** |
| bissectrice INCONDITIONNELLE (sans la garde de coin) | +3 957 | 9,8 % | **6,26 %** ✗ |
| aucune fusion (le premier servi gagne) | **+11 533** | 4,2 % | — |
| patch figé (partie I+II, élection par côté) | +4 467 | 4,3 % | 3,08 % |

La garde de coin coûte 1,8 point de gain sur les lassos à main levée et **rend la
capture de Reda** — 6,26 % → 3,08 %. C'est le régime qui juge la tranche.

## 3. LES MESURES DE LA REVUE, REJOUÉES SUR MON ARBRE

| | patch figé (son constat) | ce diff |
|---|---|---|
| **T12** · désappariement, 41 lassos garde stricte | 33,29° moyen · 69,3° pire · **41/41** | **0,00° · 0,0° · 0/41** |
| **T9** · encre détruite, 160 lassos | +4 467 px² · 128 pires · **0 meilleur** | **+3 477 px²** · 104 pires · 2 meilleurs |
| **T9** · débord gagné | 4,3 % | **8,0 %** |
| **T6** · B1, bord qui longe la largeur | **900,1 contre 9,2 px² (98×)** | **1,0× à toutes les cases** |

## 4. CE QUI RESTE, ET JE NE LE MAQUILLE PAS

**L'encre détruite reste SUPÉRIEURE à celle de la tangente** : +3 477 px² sur 160
lassos, 104 cas pires, 2 meilleurs. Le lead demandait un cas de banc qui borne ce
terme « ≤ tangente à bruit de rastérisation près » ; **je ne l'ai pas écrit, parce
qu'il serait ROUGE**, et un banc écrit pour passer est le banc complaisant de la
leçon n°95. Le cas 17 l'IMPRIME sans le borner, avec son témoin.

**Sa cause est identifiée et mesurée, et ce n'est ni le désappariement ni le
seuil** : c'est le **RECOUVREMENT D'UN PAS** aux frontières
(`rubansDepuisSections`, « recouvrir généreusement »), calibré pour une coupe
PERPENDICULAIRE. Un plan OBLIQUE mord plus loin le long de l'axe et le morceau
voisin ne l'atteint plus ; il reste un coin qui n'appartient à personne, sur le
BORD du trait, à la coupure. Preuve directe : en élargissant le recouvrement d'un
pas de grille entier, la destruction tombe de **3 942 à 1 195 px²** — mais le
débord explose (gain 9,9 % → **−10,6 %**, pire que la tangente). Le bon
recouvrement est PROPORTIONNEL à l'obliquité ; c'est une sous-tranche à part
(elle touche la géométrie des rubans, pas le plan), et le lead a écrit « ne touche
qu'à ce que B3 exige ». **Signalé, chiffré, non corrigé.**

## 5. LES BANCS

`banc:plans-coupe` : **19 OK · 0 KO · 2 CP** (17 → 19 : deux cas neufs, deux cas
étendus).

- **cas 15** étendu : il porte maintenant **la capture de Reda** — trait diagonal
  à fuseau, quadrilatère **ÉCHANTILLONNÉ à 10 points par côté** comme le geste
  réel. C'est l'échantillonnage qui met le croisement près d'un SOMMET.
- **cas 16** : trois géométries (arc large 45° · l'arc de la revue Rc 1500 · le
  même en TRAPÈZE).
- **cas 17 NEUF** : le générateur de lassos à main levée **de la revue**, graine
  et paramètres inclus. Assertion = l'écart entre les deux côtés d'une coupure
  (0,0000 sur 41 lassos concluants) ; REPORTÉ sans borne = l'encre détruite
  (1 644 px² contre 1 371 au témoin tangente, sur 20 lassos).
- **cas 18 NEUF** : la géométrie B1 de la revue (bord qui longe la largeur). Sans
  lui, retirer `PLAN_COS_MIN` ne faisait tomber AUCUN banc.

Autres bancs : `t3` 11/0 · `gomme-ordre` 5/0 · `cout-lame` 11/0 ·
`coupe-biais` 11 OK / 1 KO (cas 1 **4,50 %**, cas 2 2,04 %, cas 3 **0/0 au pixel**,
cas 6 −1,34 pt, cas 10 1,05 %) · `cout-lasso` 6/0 (**91 ms** / **72,1 ms**,
bornes 120/100) · capture de Reda **3,08 %** de débord.

## 6. SABOTAGES — six joués sur cette version

| # | sabotage | ce qui tombe |
|---|---|---|
| **A** | `planFrontiere` neutralisé (= `fdb8dd7`) | cas **15** et **16** |
| **F** | appariement neutralisé | cas **16**, **17** et **18** |
| **L** | partenaire de MÊME sens autorisé | cas **17** |
| **M** | repli de coupure NON partagé | cas **16** |
| **N** | `PLAN_COS_MIN` retiré | cas **18** |
| **K** | aucune fusion (le premier servi gagne) | **rien** — réserve |
| **O** | bissectrice INCONDITIONNELLE | **rien** — réserve |

## 7. RÉSERVES DE LA PARTIE III

1. **K et O ne sont attrapés par aucun cas de `banc:plans-coupe`.** Ce sont les
   deux règles de QUALITÉ de `fusionner` ; l'invariant que les cas 16 et 17
   asservissent (les deux côtés portent la même droite) est vrai dans les trois
   variantes. Ce qui les sépare est mesurable ailleurs, et je donne le levier :
   **K** fait passer le terme REPORTÉ du cas 17 de 1 644 à **3 329 px²** (il est
   imprimé à chaque exécution) ; **O** fait passer la capture de Reda de 3,08 % à
   **6,26 %** à `scratchpad/reda-geo.mjs`, au navigateur. Aucune géométrie PURE
   que j'ai su construire ne reproduit le piège de O — il naît de la ligne
   centrale LISSÉE du vrai tracé, que le banc de géométrie n'a pas.
2. **La destruction résiduelle** (§4) — non corrigée, cause identifiée, chiffrée
   des deux côtés.
3. Réserves de la partie I toujours ouvertes : sabotage **E** (désynchro
   `segJs`/`segTs`) non couvert ; le repli de la bissection (T1 normale CENTRÉE vs
   bissection normale DU SEGMENT) touche **15,3 %** des frontières sur les lassos
   à main levée — antérieur au diff, et c'est lui la cause première de B3.
4. **Fréquence du repli, écrite dans le code** comme demandé : sur 877 frontières,
   `planFrontiere` ne trouve AUCUNE arête dans **15,3 %** des cas, et le test de
   transversalité en refuse **7,9 %** de plus.
5. **B1 est CLOS, pas parqué** : le seuil remis rend 1,0× à toutes les cases du
   balayage de la revue, et le cas 18 le garde.

## 8. SCRIPT DE BANC POUR REDA — deux points de plus

9. **LE LASSO À MAIN LEVÉE, pas un rectangle.** Entourer une portion d'un trait
   ÉPAIS d'un vrai geste rond et un peu tremblé (pas une bande droite), relâcher,
   déplacer, puis zoomer à fond sur les deux coupures. **À REGARDER** : pas de
   petites ENCOCHES en dents de scie sur le bord du trait, aux coupures. C'est le
   défaut que la revue a chiffré ; il est réduit, pas annulé.
10. **LE COIN DU LASSO SUR LE TRAIT.** Faire passer un SOMMET franc du lasso
    juste à côté du trait, de sorte que la coupure tombe près de l'angle.
    **À REGARDER** : le bout coupé suit UN des deux bords du lasso — jamais une
    direction intermédiaire qui n'est celle d'aucun des deux.

---
---

# PARTIE IV — B3ter : l'hypothèse RÉFUTÉE, la loi trouvée, le domaine borné

Patch re-figé : `arete-v2.patch` (1 532 l., blob `47648c1d`). Blobs :
`src/transverse.ts` `a60764d9` · `src/tessellate.ts` `9d507fc2` ·
`bancs/banc-plans-coupe.mjs` `59f497ed`.

## 1. L'HYPOTHÈSE DU LEAD : MESURÉE, PUIS RÉFUTÉE

> « les cas pires sont ceux où l'arête élue est presque PARALLÈLE au ruban local »

**Faux, et la mesure est double.**

**(a) Le balayage de la borne, dans les termes demandés** — angle maximal
arête↔tangente, **DEUX familles de 160 lassos**, instrument de la garde
(4 sous-px), témoin `fdb8dd7` :

| borne | graine 7 : ΔMANQUE / pires / pire cas / gain | graine 31 | bande oblique |
|---|---|---|---|
| aucune | +3 482 · 105 · **152,8** · 8,0 % | +2 766 · 96 · 146,6 · 6,7 % | +2,6 · 17,2 % |
| 75° | +3 482 · 105 · **152,8** · 8,0 % | +2 766 · 96 · 146,6 · 6,7 % | +2,6 · 17,2 % |
| 55° | +3 477 · 104 · **152,8** · 8,0 % | +2 750 · 92 · 146,6 · 6,6 % | +2,6 · 17,2 % |
| 35° | +3 331 · 95 · **152,8** · 8,2 % | +2 620 · 86 · 146,6 · 6,6 % | +2,6 · 17,2 % |
| 25° | +3 048 · 83 · **152,8** · 6,4 % | +2 319 · 75 · 146,6 · 5,9 % | +2,6 · 17,2 % |
| 15° | +1 710 · 57 · **152,8** · 2,3 % | +836 · 38 · 70,7 · 2,0 % | +2,6 · 17,2 % |

**LA BANDE EST VIDE**, et je le dis avec les deux colonnes comme demandé : le
critère (b) — le gain de la bande oblique nette — survit à TOUTES les bornes
(17,2 % partout, la coupe franche est à 9,5° de la tangente) ; le critère (a) n'est
atteint à AUCUNE. Et le signe qui tranche : **le pire lasso rend 152,8 px² à
toutes les bornes, y compris 15°.**

**(b) Les pires cas, disséqués** — angle de CHAQUE plan à la tangente du trait,
et l'effet d'une borne à 15° sur le même lasso :

| seed | Δ sans borne | Δ borne 15° | angles des plans |
|---|---|---|---|
| 115 | +152,8 | **+152,8** | 0° 17° 57° 17° 15° 15° |
| 97 | +143,4 | **+143,4** | 14° 14° 12° 12° |
| 89 | +131,3 | +87,6 | 11° 11° 5° 5° 0° 34° |
| 9 | +144,9 | 0,0 | 19° 19° 26° 26° |

Les deux pires portent des plans à **12-17°** — des coupes franches, pas des
rasantes — et une borne à 15° ne leur retire RIEN. L'arête qui « glisse » n'est
pas la cause.

## 2. CE QUI EST LA CAUSE — une loi, vérifiée par PRÉDICTION

Le recouvrement des morceaux aux frontières vaut **UN PAS de tracé** (~8,3 px,
`rubansDepuisSections`, « recouvrir généreusement »). Un plan oblique à θ exige
**`2·r·tan θ`** de recouvrement AXIAL pour que le voisin atteigne encore ce qu'il
a retiré. **Le rapport de ces deux longueurs décide de tout, et le RAYON est le
seul terme libre.** Prédiction posée avant la mesure, puis vérifiée sur les MÊMES
160 lassos, seul `r` changeant :

| r | recouvrement exigé à 12° | Δ MANQUE | pire lasso | pires | débord gagné |
|---|---|---|---|---|---|
| 60 | 25,5 px | **+3 482** | 152,8 | 105/160 | 8,0 % |
| 30 | 12,8 px | +627 | 74,6 | 56/160 | 25,2 % |
| **20** | **8,5 px ≈ le pas** | **+34** | 13,8 | 34/160 | **37,3 %** |
| 16 | 6,8 px | +79 | 15,6 | 27/160 | **41,7 %** |

## 3. LE DOMAINE — et c'est la conclusion qui compte pour Reda

- **Les quatre BROSSES plafonnent à r = 24** en rayon de dessin (Stylo 6,
  Technique 12,5, Pinceau 16, Surligneur 24 — `src/tools.ts:124-127`). Dans TOUT
  ce domaine la destruction est au bruit (**+34 px² sur 160 lassos à r = 20**) et
  le débord tombe de **37 à 42 %**. La tranche y est un gain net sur les deux
  polarités.
- **Le régime coûteux n'est atteint que par le REMPLISSAGE** (`src/main.ts:11309`,
  un ruban rectangulaire dont le rayon monte à 300 px de dessin). Là, la
  destruction est réelle et croît avec le rayon. **Non corrigé, chiffré, reporté.**

C'est un arbitrage pour Reda, pas un forçage : découper en travers un GRAND
APLAT au lasso à main levée laisse des encoches sur son bord ; découper un TRAIT
de brosse, non.

## 4. LE BANC — cas 17 réécrit, les DEUX polarités, les DEUX régimes

```
17 · sur des lassos À MAIN LEVÉE, la coupe s’accorde et ne détruit rien (domaine des BROSSES)
   r 20 (brosses)     : 131 lassos · pire sinus 0,0000 · détruit 789 vs 785 px² · débord 2 716 vs 5 420 px²
   r 60 (remplissage) : 41 lassos · pire sinus 0,0000 · REPORTÉ : détruit 1 632 vs 1 371 · débord 50 097 vs 63 765
```

Asserté : l'accord des deux côtés **aux DEUX rayons** (c'est un invariant, il ne
dépend pas du régime) · l'encre détruite ≤ tangente + 40 px² **au domaine des
brosses** · le débord ≤ celui de la tangente. Reporté sans borne : les deux
grandeurs d'encre au régime du remplissage.

⚠️ **J'AI DÛ CORRIGER L'INSTRUMENT DE LA REVUE, et il faut le dire** : son
appariement « coupure k = (rubans[k].dirEnd, rubans[k+1].dirStart) » ne vérifiait
pas que les deux rubans soient de côtés OPPOSÉS. À r = 60 la topologie ne se
présentait pas ; à r = 20 si — deux rubans DEHORS voisins (une scission latérale)
étaient lus comme les deux faces d'une coupure, et l'instrument annonçait 24,8°
d'écart entre deux bouts qui n'ont rien à s'accorder. La condition est ajoutée au
cas 17, commentée, avec le chiffre.

`banc:plans-coupe` : **19 OK · 0 KO · 2 CP**.

## 5. SABOTAGES — sept, sur cette version

| # | sabotage | ce qui tombe |
|---|---|---|
| **A** | `planFrontiere` neutralisé (= `fdb8dd7`) | cas **15**, **16** |
| **F** | appariement neutralisé | cas **16**, **17**, **18** |
| **K** | aucune fusion (le premier servi gagne) | cas **17** |
| **L** | partenaire de MÊME sens autorisé | cas **17** |
| **M** | repli de coupure NON partagé | cas **16** |
| **N** | `PLAN_COS_MIN` retiré | cas **18** |
| **O** | bissectrice INCONDITIONNELLE | **rien** — réserve, cf. §7 |

## 6. LES BANCS, FINAUX

`plans-coupe` **19/0** · `t3` **11/0** · `gomme-ordre` **5/0** · `cout-lame`
**11/0** · `cout-lasso` **6/0** (81 ms / 71,1 ms, bornes 120/100) ·
`coupe-biais` **11 OK / 1 KO** (cas 1 **4,50 %**, cas 3 **0/0 au pixel**, cas 6
−1,34 pt) · capture de Reda **3,08 %** de débord, 0,64 % de manque.

## 7. RÉSERVES DE LA PARTIE IV

1. **Sabotage O non attrapé** par `banc:plans-coupe` : la bissectrice
   inconditionnelle passe tous les cas. Elle est attrapée par
   `scratchpad/reda-geo.mjs` au navigateur (**3,08 % → 6,26 %**), parce que le
   piège naît de la ligne centrale LISSÉE d'un vrai tracé, qu'aucune géométrie
   pure que j'ai construite ne reproduit.
2. **La destruction au régime REMPLISSAGE n'est pas corrigée.** Cause établie,
   loi vérifiée, correctif nommé (recouvrement ∝ `r·tan θ`, dans la géométrie des
   rubans) — autre tranche.
3. **`PLAN_COS_MIN` reste**, mais sa portée est maintenant écrite au vrai : il
   ferme la classe des 900 px² de B1, et **rien d'autre**. Le commentaire porte le
   balayage à deux familles et la réfutation.
4. Réserves antérieures inchangées : sabotage **E** (`segJs`/`segTs`) non couvert ;
   le repli de la bissection touche 15,3 % des frontières.

## 8. SCRIPT DE BANC POUR REDA — un point de plus

11. **LE GRAND APLAT.** Poser un REMPLISSAGE large (pas un trait de brosse), et
    le couper en deux au lasso à main levée, bien tremblé. **À REGARDER** : le
    bord de la coupe. C'est le seul régime où la tranche laisse des encoches, et
    c'est celui que je n'ai pas corrigé — si elles te gênent, c'est le
    recouvrement des morceaux qu'il faudra élargir, et c'est une autre tranche.

---
---

# PARTIE V — la CONDITION DE FAISABILITÉ, et l'arbitrage que je ne tranche pas

Patch figé : `arete-v2.patch` (1 498 l., blob `cebdd73d`). Blobs :
`src/transverse.ts` `7cef4aa8` · `src/tessellate.ts` `b15b6f23` ·
`bancs/banc-plans-coupe.mjs` `d5f55889`.

**`src/tessellate.ts` est REVENU à ZÉRO ligne exécutable** (vérifié
mécaniquement) : l'`export const PLAN_LAISSE` de la partie III n'a plus lieu
d'être — la condition a remplacé le seuil qui en dérivait.

## 1. LE CORRECTIF — la loi devenue condition

```
2 · r · sin θ  ≤  pas · cos θ            (soit  2·r·tan θ ≤ recouvrement)
```

posée **par coupure** dans `apparier` (`faisable`), avec les deux longueurs LUES
sur la géométrie : `r` = rayon du parent à cette frontière, `pas` = longueur du
segment de tracé qui la porte — pas une constante, et un tracé dense resserre
donc la condition tout seul. Au-delà : repli sur la tangente PARTAGÉE.

**`PLAN_COS_MIN` a été RETIRÉ** : la condition le subsume. À θ → 90° elle ne peut
pas être satisfaite, donc elle ferme aussi la classe du bord qui LONGE la largeur
(cas 18 toujours vert, sabotage joué). Une grandeur géométrique à la place de deux
constantes posées.

## 2. CE QUE ÇA DONNE — mesuré, aux deux rayons et sur la capture

| | capture de Reda | t9 r = 20 : ΔMANQUE / débord | t9 r = 60 : ΔMANQUE / débord | `coupe-biais` cas 1 |
|---|---|---|---|---|
| tangente (`fdb8dd7`) | 9,87 % | 0 / — | 0 / — | 10,71 % |
| **sans condition** (partie IV) | **3,08 %** | +34 / **+37,3 %** | **+3 482** / +8,0 % | **4,50 %** |
| **A — la condition (ce diff)** | **9,87 %** | **−3** / +8,2 % | **+1** / −0,0 % | **4,50 %** |
| B — condition + recouvrement élargi d'un pas | 10,71 % | **−656** / +15,3 % | **−526** / **−8,6 %** | — |

**Le point n°2 du lead est atteint** : encre détruite ≤ tangente + bruit **aux
deux régimes**, plus de « reporté » (−3 px² à r = 20, +1 px² à r = 60, sur 160
lassos). Le cas 17 l'asserte aux deux rayons, et le sabotage « condition retirée »
le fait tomber.

## 3. ⚠️ CE QUE ÇA COÛTE — ET JE NE LE TRANCHE PAS (point n°5)

**LA COUPE FRANCHE DE LA CAPTURE DE REDA NE PASSE PAS LA CONDITION.** Le calcul du
lead était juste et le verdict tombe du mauvais côté ; mesuré, aux deux
croisements, et le banc l'imprime maintenant à chaque exécution (cas 15) :

```
2 · 15,1 · tan 21° = 11,6 px   contre un pas de 8,3
2 · 14,7 · tan 21° = 11,3 px   contre un pas de 8,3
```

Il manque un facteur **1,4**. Conséquence : sur SA géométrie, les quatre plans
retombent sur la tangente et le débord **revient à 9,87 %**, c'est-à-dire la
valeur de `fdb8dd7`. **Sur sa capture, la tranche ne fait plus rien.**

Ce qui survit : la bande oblique NETTE du banc (θ = 9,5°, r = 20 → 6,7 px exigés
contre 8,3) passe, et `coupe-biais` cas 1 reste à **4,50 %** contre 10,71 % pour
la tangente. Le gain existe donc, mais sur des traits plus FINS ou des coupes plus
FRANCHES que celle de sa capture.

**J'ai mesuré la variante B que le lead nommait** (recouvrement élargi d'un pas
quand la condition l'exige, l'arête alors gardée) : elle supprime la destruction
partout — mieux que la tangente aux deux rayons — mais elle **coûte le débord** :
sur la capture de Reda **10,71 %**, PIRE que de ne rien faire, et au régime
remplissage le débord passe à −8,6 % (plus mauvais que la tangente). Un pas entier
est trop grossier ; le recouvrement juste serait `2·r·tan θ` exactement, ce qui
demande d'insérer un point de ruban à une abscisse arbitraire en arrière — pas une
variante d'une ligne.

**LES TROIS OPTIONS, à trancher par vous, pas par moi :**
1. **A, tel que livré** — rien n'est détruit nulle part, le gain existe sur les
   coupes franches et les traits fins, et **la capture de Reda ne gagne rien** ;
2. **sans condition** (partie IV) — la capture de Reda gagne (3,08 %), le domaine
   des brosses gagne 37 %, et le REMPLISSAGE détruit (+3 482 px² sur 160 lassos) ;
3. **B ou un recouvrement exact** — plus de destruction du tout, mais un vrai
   travail sur la géométrie des rubans, et un débord à re-mesurer.

## 4. LES BANCS

`banc:plans-coupe` **19 OK · 0 KO · 2 CP** · `t3` 11/0 · `gomme-ordre` 5/0 ·
`cout-lame` 11/0 · `cout-lasso` 6/0 (**78 ms** / **71,2 ms**, bornes 120/100) ·
`coupe-biais` 11 OK / 1 KO (cas 1 **4,50 %**, cas 2 2,04 %, cas 3 **0/0 au
pixel**, cas 6 −1,34 pt, cas 10 1,05 %).

- **cas 15** n'asserte plus la capture de Reda : il l'IMPRIME avec la marge de la
  condition (les deux `11,6 px contre 8,3`). Asserter une valeur que la condition
  refuse aurait figé l'arbitrage dans un banc.
- **cas 17** asserte les DEUX régimes de rayon, sans report.
- **cas 18** tient sans `PLAN_COS_MIN` : la condition le subsume.

## 5. SABOTAGES — sept

| # | sabotage | ce qui tombe |
|---|---|---|
| **P** | CONDITION DE FAISABILITÉ retirée | cas **17** et **18** |
| **F** | appariement neutralisé | cas **16**, **17**, **18** |
| **A** | `planFrontiere` neutralisé (= `fdb8dd7`) | cas **15**, **16** |
| **M** | repli de coupure NON partagé | cas **16** |
| **K** | aucune fusion (le premier servi gagne) | cas **17** |
| **Q** | condition sur un RAYON constant (20) au lieu du rayon lu | **rien** — voir §6 |
| **R** | condition sur un PAS constant (8,3) au lieu du pas lu | **rien** — voir §6 |

## 6. RÉSERVES DE LA PARTIE V

1. **Q et R ne sont pas attrapés.** Les deux régimes du cas 17 ont justement
   r = 20 et r = 60 avec un pas de 8,3 : figer le rayon à 20 rend +25 px² au
   régime r = 60 (1 396 contre 1 371), sous la marge de 40 px² du cas. La lecture
   sur la géométrie est donc JUSTE mais pas GARDÉE. Un cas à rayon variable (un
   fuseau) ou à pas variable la garderait ; je ne l'ai pas écrit.
2. **Sabotage O** (bissectrice inconditionnelle) toujours non attrapé par le banc
   — il l'est par `reda-geo.mjs` au navigateur.
3. **Sabotage E** (`segJs`/`segTs`) toujours non couvert.
4. Le repli de la bissection touche 15,3 % des frontières — antérieur au diff.
5. **La marge de 40 px² du cas 17** est mon choix, pas une mesure : elle est
   au-dessus du bruit observé (|Δ| ≤ 3 px² sur 20 lassos rastérisés) et bien en
   dessous du défaut (+1 632 px² sans condition à r = 60). Elle ne sépare pas deux
   régimes voisins, mais elle absorbe le sabotage Q.

## 7. SCRIPT DE BANC POUR REDA — ce qui change

Le point 11 (le grand aplat) n'a plus lieu d'être : la condition l'a fermé. En
revanche, **le point 1 devient l'arbitrage** :

1bis. **LE GESTE DE TA CAPTURE, tel quel.** Trait diagonal épais au pinceau,
lasso quadrilatère peu incliné, déplacement. **À REGARDER** : les deux bouts.
Avec ce diff ils sortent PERPENDICULAIRES au trait — comme avant la tranche —
parce que ta brosse est trop épaisse pour l'angle de ton lasso (il manque un
facteur 1,4). Si tu refais le MÊME geste avec une brosse plus fine, ou un lasso
plus franchement en travers, ils suivent le lasso. **C'est cet écart-là qu'il faut
arbitrer** : accepter que la coupe oblique ne s'applique qu'aux traits fins, ou
payer l'élargissement du recouvrement.

---
---

# PARTIE VI — le balayage de `f` : LA BANDE EST VIDE. Clôture.

Patch figé : `arete-v2.patch` (1 568 l., blob `ca436d55`). Blobs :
`src/transverse.ts` `ee6b579a` · `src/tessellate.ts` `b15b6f23` (0 ligne
exécutable, revérifié) · `bancs/banc-plans-coupe.mjs` `0bc8465b`.

## 1. LE BALAYAGE DEMANDÉ

`f` de 1,0 à 2,2 **par pas de 0,1** · instrument de la revue (4 sous-pixels,
témoin `planFrontiere` neutralisé) · 160 lassos à main levée (graine 7) aux deux
rayons · et la capture, mesurée **AU NAVIGATEUR sur le vrai tracé**.

| f | Δ détruit r=20 | Δ détruit r=60 | capture de Reda (navigateur) | `coupe-biais` cas 1 |
|---|---|---|---|---|
| 1,0 | −3 | 1 | refusée (9,87 %) | 4,50 % |
| 1,4 | 2 | 3 | refusée | — |
| 1,5 | −2 | 0 | refusée | — |
| 1,7 | 0 | −1 | refusée (9,87 %) | 4,50 % |
| 1,9 | −6 | 22 | **partielle — 5,42 %** | — |
| 2,0 | 8 | **67** | — | — |
| 2,2 | 10 | **158** | **acceptée — 3,08 %** | — |

**BORD HAUT : 1,9** (au-delà, l'encre détruite au régime épais sort du bruit).
**BORD BAS : 2,2** (le facteur qu'exige la coupe franche du vrai tracé).
**2,2 > 1,9 — LA BANDE EST VIDE.** Votre prédiction [1,4 ; 2,0] était juste sur le
bord haut à 0,1 près ; elle est fausse sur le bord bas, et c'est la mesure qui a
raison.

## 2. ⚠️ CE QUI A FAILLI ME FAIRE POSER 1,7 — et c'est la leçon de la partie

En géométrie PURE, ma reconstruction de la capture passe **dès f = 1,5**
(`2·15,1·tan 21° = 11,6 px` contre `1,5 × 8,3 = 12,5`). J'avais donc trouvé une
bande `[1,5 ; 1,9]`, posé le milieu **1,7**, écrit le balayage dans le
commentaire, remis le cas 15 à ASSERTER la capture, et vérifié que le sabotage
« f hors bande » faisait tomber le cas 17. Tout était cohérent — **et faux.**

Rejouée AU NAVIGATEUR, la même géométrie reste refusée à 1,7 et n'est acceptée
qu'à **2,2**. Un tracé de perfect-freehand n'a ni le pas ni le profil de rayon de
sa doublure synthétique, et c'est le VRAI qui décide. **La bande n'a été trouvée
vide qu'en refaisant la mesure dans le produit.**

Conséquences prises : `f = 1` (aucune marge), le balayage ENTIER au commentaire
comme preuve que la marge n'existe pas, et **le cas 15 n'asserte PAS la capture
reconstruite** — il l'imprime, en disant pourquoi il ne l'asserte pas. Un banc qui
aurait asserté « ses plans valent l'arête » aurait fait dire au banc ce que le
produit ne fait pas.

## 3. LA DÉCISION, SELON VOTRE RÈGLE ÉCRITE D'AVANCE

Bande vide → **option A telle quelle**. `RECOUVREMENT_MARGE = 1`, la condition
nue. Le « recouvrement exact » reste la tranche nommée d'après — et le balayage
lui donne sa cible : il faudrait accorder ~2,2 pas à la coupure franche d'un trait
épais SANS en accorder autant au régime du remplissage, ce qu'un facteur global ne
peut pas faire (c'est justement pourquoi la bande est vide).

**CE QUI EST COMMITTABLE, ET CE QUE ÇA VAUT :**
- rien n'est détruit nulle part — Δ ≤ ±3 px² contre la tangente **aux deux
  rayons**, sur 160 lassos à main levée ;
- le gain existe et il est mesuré : `coupe-biais` cas 1 **10,71 % → 4,50 %**,
  débord des lassos à main levée −8 % à r = 20 ;
- **la coupe franche de la capture de Reda ne gagne rien** : elle sort
  perpendiculaire, comme avant la tranche. C'est le prix, il est chiffré, et il
  faudra le lui dire.

## 4. LES BANCS, FINAUX

`banc:plans-coupe` **19 OK · 0 KO · 2 CP** · `t3` 11/0 · `gomme-ordre` 5/0 ·
`cout-lame` 11/0 · `cout-lasso` 6/0 (**74 ms** / **67,5 ms**, bornes 120/100) ·
`coupe-biais` 11 OK / 1 KO (cas 1 **4,50 %**, cas 2 2,04 %, cas 3 **0/0 au
pixel**, cas 6 −1,34 pt) · `npm run build` **VERT** · `src/tessellate.ts` **0
ligne exécutable**.

## 5. SABOTAGES — neuf, sur la version finale

| # | sabotage | ce qui tombe |
|---|---|---|
| **P** | condition de faisabilité retirée | cas **17**, **18** |
| **S** / **S2** | `f` hors bande par le haut (2,2 / 2,0) | cas **17** |
| **Q** | rayon CONSTANT au lieu du rayon lu | cas **17** |
| **F** | appariement neutralisé | cas **16**, **17**, **18** |
| **A** | `planFrontiere` neutralisé (= `fdb8dd7`) | cas **15**, **16** |
| **M** | repli de coupure NON partagé | cas **16** |
| **R** | le PAS remplacé par une constante | **rien — ET C'EST VOULU** : le facteur multiplie le pas lu, il ne le remplace pas (votre garde-fou, vérifié) |
| **K** | aucune fusion (le premier servi gagne) | **rien à f = 1** — voir §6 |

## 6. RÉSERVES FINALES

1. **K n'est plus attrapé à `f = 1`.** Il l'était à 1,7 (le cas 17 rendait alors
   3 329 px² au lieu de 1 644). À `f = 1` la condition refuse assez d'arêtes pour
   que la règle de fusion cesse de peser sur les métriques du banc. La règle reste
   juste — c'est elle qui rend la capture à 3,08 % quand la condition la laisse
   passer — mais elle n'est plus gardée.
2. **Sabotage O** (bissectrice inconditionnelle) : non attrapé par le banc, attrapé
   par `reda-geo.mjs` au navigateur.
3. **Sabotage E** (`segJs`/`segTs`) : toujours non couvert.
4. Le repli de la bissection touche 15,3 % des frontières — antérieur au diff.
5. **La marge de 40 px² du cas 17** reste mon choix : au-dessus du bruit observé
   (|Δ| ≤ 3 px²) et bien en dessous des défauts qu'elle attrape (67 à 158 px²).

## 7. POUR REDA — la phrase à lui dire

> Ton geste exact — trait épais au pinceau, lasso peu incliné — ressort
> PERPENDICULAIRE, comme avant. Ce n'est pas un oubli : la coupe oblique n'est
> gratuite que si la largeur du trait tient dans le recouvrement des deux
> morceaux, et sur ce geste-là il manque un facteur 2,2 — au-delà, la coupe
> commence à DÉTRUIRE de l'encre ailleurs. Refais le même geste avec une brosse
> plus fine, ou un lasso plus franchement en travers : les bouts suivent le lasso.
> Si tu veux ton geste tel quel, il faut élargir le recouvrement des morceaux, et
> c'est un chantier à part.
