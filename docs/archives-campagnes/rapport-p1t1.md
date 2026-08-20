# ZOOM PROFOND — phase 1, tranche T1 : l'ancre dans le tessellateur

Base `93418a7`, arbre principal (il était propre et à `93418a7` — un worktree de
plus n'aurait rien isolé de plus ; j'en ai créé un pour le TÉMOIN, cf. §4).
Patch figé : `scratchpad/p1t1.patch` (348 l., blob `0c798b84`).
Blobs : `src/tessellate.ts` `f92aab55` · `bancs/banc-zoom-profond.mjs` `021b6005`.
Serveurs : **5190** = arbre courant · **5192** = worktree `wt-head` sur `93418a7`.

## 1. LE DIFF — 10 lignes exécutables

| fichier | lignes exécutables | quoi |
|---|---|---|
| `src/tessellate.ts` | **10** | `BrushOptions.originShift`, sa lecture, son application aux deux branches de `buildProfile`, son interdiction dans `bakeRadius` |
| `bancs/banc-zoom-profond.mjs` | +229 | la section T1 (5 cas + 1 contre-preuve), sans navigateur, exécutable seule par `--ancre` |

```
+  originShift?: [number, number]
+  const shift = opts.originShift
+  const ax = shift === undefined ? 0 : shift[0]
+  const ay = shift === undefined ? 0 : shift[1]
-      rawX[i] = src[i * 3]!            +      rawX[i] = src[i * 3]! - ax
-      rawY[i] = src[i * 3 + 1]!        +      rawY[i] = src[i * 3 + 1]! - ay
-    rawX[i] = p.point[0]!              +    rawX[i] = p.point[0]! - ax
-    rawY[i] = p.point[1]!              +    rawY[i] = p.point[1]! - ay
-  buildProfile(…, { …opts, radiusScale: 1 }, false)
+  buildProfile(…, { …opts, radiusScale: 1, originShift: undefined }, false)
```

## 2. ⚠️ LE SITE N'EST PAS CELUI QUE LA TRANCHE ANNONÇAIT — et c'est mesuré

Le brief demandait le décalage « dans les DEUX constructeurs de géométrie
(`tessellate.ts:1140` et `:1201`) ». **Ces deux-là sont les mauvais endroits, et
le banc le démontre au lieu de l'affirmer.**

`rawX`/`rawY` **et** `subX`/`subY` sont DÉJÀ des `Float32Array` (`:202-209`).
Une coordonnée qui arrive au moment d'écrire un sommet a donc traversé DEUX
arrondis f32 à pleine magnitude : la soustraire là ne rend pas la précision
perdue, elle rend juste un petit nombre faux. **Contre-preuve jouée** — le
décalage appliqué aux **16 écritures de sommets** (les 8 sites `pos[v*2]` /
`pos[v*2+1]`, substitution qui ASSERTE avoir trouvé ses 16 lignes) :

```
sans décalage 128,0000 px · décalé À L'ÉCRITURE 128,0000 px · rapport 1,00
```

**Exactement la même erreur que sans rien faire.** Le seul endroit qui vaut est
`buildProfile`, avant le premier `Float32Array` de la chaîne.

**COROLLAIRE, et il est meilleur que ce qui était demandé** : `buildProfile` est
PARTAGÉ par les deux constructeurs (`tessellateStroke` et `centerlineFor`, qui
alimente l'export SVG). Il n'y a donc **pas deux sites à tenir synchronisés, il
y en a un** — la leçon n°66 est réglée par construction et non par discipline.
Le cas 3 du banc le vérifie quand même : l'export SVG porte le même décalage.

## 3. LE NEUTRE — court-circuit et bit-identité

**Court-circuit** : `opts.originShift` est lu **une fois par tessellation**, hors
de toute boucle ; absent, `ax = ay = 0` et `v − 0` est l'identité au bit pour
tout f64, **±0 compris**. Aucune branche jumelle, donc rien à faire diverger.
Aucune opération ajoutée par SOMMET : le décalage vit dans la boucle des points
BRUTS (des dizaines), jamais dans la boucle d'émission (des milliers).

**Le trait EN COURS, chiffré** (2 000 tessellations × 5 alternances, même
processus, trait de 200 points bruts → 3 345 sommets, chemin NON baké — celui du
trait vivant) :

| | médiane | plage |
|---|---|---|
| AVANT (`93418a7`) | **54,1 µs** | 52,8 – 55,5 |
| APRÈS | **53,0 µs** | 51,9 – 53,8 |

Les deux plages se recouvrent : **l'écart est sous le bruit de mesure**, et je
n'annonce donc PAS un gain — j'annonce qu'il n'y a pas de coût mesurable. Budget
d'une frame à 120 Hz : 8 333 µs.

**Bit-identité AU PIXEL, deux arbres, deux serveurs, même Chrome** — image
exportée comparée OCTET PAR OCTET (1200×800 RGBA) :

| document | traits | avant | après | |
|---|---|---|---|---|
| `?seed=100000` | 100 000 | `98023c80…` | `98023c80…` | **BIT-IDENTIQUE** |
| `?seed=8000` (dense) | 8 000 | `c0c05f60…` | `c0c05f60…` | **BIT-IDENTIQUE** |
| `?seed=100000&legacy=1` | 100 000 | `cd7714ea…` | `cd7714ea…` | **BIT-IDENTIQUE** |

Et au niveau du tessellateur, **7 régimes contre `git show HEAD:src/tessellate.ts`**
(positions ET indices, `Object.is` pour que ±0 compte) : ordinaire à pression
simulée · verrouillé (`radiusScale ≠ 1`) · translucide · embout plat · morceau à
plans de coupe fournis · ligne centrale exacte (texte) · `detail = 4096`. **0 bit
différent partout.**

## 4. LE BANC — `banc:zoom-profond`, section T1

Exécutable seule : `node bancs/banc-zoom-profond.mjs --ancre` (2 s, sans
navigateur). **5 OK · 0 KO · 1 contre-preuve.** Le banc complet (T1 + l'oracle
T0) : **5 OK** puis **40 OK · 0 KO · 5 contre-preuves** — l'oracle est inchangé,
ce qui est exactement ce qu'on attend d'une tranche SANS APPELANT.

1. **poser le décalage ≡ translater l'entrée, AU BIT** — 0 bit sur 2 610, 1 305
   sommets. L'assertion est EXACTE et pas tolérante parce que le décalage est
   `2²⁰`/`2¹⁹` et les points des entiers : tout est représentable, donc l'égalité
   est bit à bit (leçon n°119 — le chiffre porte les conditions qui le rendent
   rejouable).
2. **le neutre est bit-identique à HEAD** — les 7 régimes ci-dessus.
3. **`centerlineFor` porte le même décalage** — 77 points, 0 différent.
4. **le gain**, dans DEUX configurations, la seconde existant pour que la
   première ne soit pas la seule :
   - *exacte* (magnitude 8,39e6, quantum f32 0,500 px) : **128,00 → 0,00 px** ;
   - *réaliste* (magnitude 1,23e7, ancre sur une grille dyadique qui ne l'annule
     PAS, quantum 0,736 px) : **128,375 → 0,383 px, rapport 335**.
5. **`bakeRadius` ignore le décalage** — 40 points bakés, 0 différent. Ce qui
   part dans le DOCUMENT ne peut pas porter une décision de la frame.
6. **contre-preuve** — le décalage aux 16 écritures de sommets : rapport 1,00.

## 5. AUTO-CHECKLIST §2

**1. Unités (n°50).** `originShift` est en **px de DESSIN, repère du trait** —
la même unité et le même référentiel que `rawX`/`rawY` auxquels il est
soustrait, et que `s.points`. Le doc de la tranche donne la conversion depuis le
monde (`(P.x − s.originX) × s.drawZoom`) ; T1 ne la fait pas, elle reçoit le
résultat. Aucune comparaison neuve entre deux nombres : deux soustractions, dans
la même unité, membre à membre.

**2. État transitoire (n°49).** **Sans objet** : aucun drapeau n'est ajouté à un
trait ni à un calque. `originShift` est une option de RENDU (comme `netCut` et
`detail`), lue et jetée dans l'appel ; rien ne survit à `tessellateStroke`. Aucun
chemin de montage/démontage/cuisson n'a à l'honorer, et aucune sortie de geste
n'a à le remettre à faux. **Le seul risque de persistance est fermé au code** :
`bakeRadius` le force à `undefined`, comme il force déjà `radiusScale: 1`, et le
cas 5 le vérifie.

**3. TDZ (n°11).** **Sans objet** : `src/main.ts` n'est pas touché, aucune
variable n'est ajoutée à `clearSelection` ni à un callback de `tools.install`.
Les deux constantes ajoutées (`ax`, `ay`) sont locales à `buildProfile`.

**4. Boucle de fond (n°33/50).** **Sans objet** : aucune recuisson ne peut se
ré-armer — le diff n'appelle rien, ne marque rien `dirty`, ne touche ni la file
de montage ni un chunk. Il n'a d'ailleurs AUCUN appelant. Cycle « après
convergence + 1 trait » : le trait de plus est tessellé comme avant, au bit.

**5. Fondu et geste (n°47/41).** **Sans objet** : aucun chemin d'apparition,
aucun fondu, rien qui se déplace ou revienne d'un undo.

**6. Vérité document vs rendu (n°48/43).** La neutralité est prouvée sur le
DOCUMENT rendu (image exportée, comparée octet par octet) et sur la GÉOMÉTRIE de
production transpilée — jamais sur un cache. Et le sens de la règle : le
décalage est du RENDU, il ne doit jamais devenir du DOCUMENT ; c'est la raison
d'être du garde-fou de `bakeRadius`.

## 6. `npm run build` — **VERT**

## 7. LES AUTRES BANCS (tout ce qui traverse `tessellate.ts`)

`banc:plans-coupe` **19 OK · 0 KO** · `banc:t3` **11/0** · `banc:gomme-ordre`
**5/0** · `banc:cout-lame` **11/0** · `banc:coupe-biais` **11 OK / 1 KO** (le
cas 1 rouge à dessein, 4,50 %, inchangé) · `banc:zoom-profond` **40/0 + 5/0**.

## 8. RISQUES & QUESTIONS OUVERTES

1. **Le site retenu n'est pas celui du brief.** J'ai mis le décalage dans
   `buildProfile` et non « dans les deux constructeurs ». C'est un écart au
   cadrage, assumé, mesuré (§2) — mais c'est à la garde de dire si le doc
   `zoom-profond.md` §5 doit être corrigé en conséquence. **Je n'ai pas touché au
   document de conception.**
2. **La branche NON BAKÉE décale la SORTIE de `getStrokePoints`**, pas son
   entrée : perfect-freehand lisse donc encore sur les grandes coordonnées, en
   f64. Erreur `L × 2⁻⁵³`, sans commune mesure avec le f32 visé — mais ce n'est
   pas zéro, et si un jour la phase 2 pousse au-delà de f64, c'est là qu'il
   faudra revenir. Décaler l'entrée aurait forcé une copie du tableau de points
   par frame sur le chemin du trait EN COURS : refusé pour cette raison, pas par
   oubli.
3. **Aucun appelant** : T1 ne fait RIEN reculer, par construction. L'oracle T0
   est inchangé (40/0) et c'est la preuve attendue, pas un échec.
4. **Le gain du cas 4 est mesuré sur la magnitude du repère de DESSIN**, pas sur
   un zoom réel : S3 seul. S1 et S2 gardent leur magnitude tant que T2 n'a pas
   sorti le trait du champ (`docs/zoom-profond.md` §1.3, « ré-ancrer S1 seul ne
   gagne rien » — la réciproque vaut ici).
5. **Le worktree `wt-head` et son serveur 5192 sont laissés en vie** pour que la
   garde puisse rejouer la comparaison bit à bit sans les reconstruire. À
   supprimer après (`git worktree remove`).
