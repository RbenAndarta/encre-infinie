BLOQUANT: oui

# Verdict — garde adverse sur fb35589 « le plan de coupe voyage avec le morceau »

Relu sur `git show fb35589 -- src/` (identique au diff non committé que j'avais relu :
189/132/99 lignes). Aucun fichier de `src/` touché — deux sondes lecture seule
seulement, dans le scratchpad.

## Le verdict, avec ton cadrage « c'est la PLOMBERIE »

La question n'est pas de savoir si le plan CHOISI est le bon — tu l'as tranchée, et le
dossier dit honnêtement que l'arête du lasso viendra après. La question est : **la
plomberie transporte-t-elle son colis sans le perdre ni le corrompre ?**

Réponse mesurée : **non, sur deux chemins**, et ce sont des défauts de PLOMBERIE, pas
de choix de plan. Sur l'un des deux, le diff rend ACTIVE une erreur qui était INERTE
avant lui — c'est une régression, pas un gain incomplet.

    src/transverse.ts:597-598   le plan est RE-DEVINÉ au lieu d'être LU  → 70° d'erreur, persistée, active
    src/main.ts:3898-3912       le plan est EFFACÉ sur les deux morceaux extrêmes → l'arrondi revient en silence
    bancs/banc-coupe-biais.mjs:744   le cas 7 CERTIFIE l'effacement : corriger le n°2 fera rougir le banc

---

## 1. `src/transverse.ts:597-598` — le plan re-deviné (BLOQUANT, régression)

```ts
const dirTrait0 = capStartTrait ? undefined : tangenteBout(0, 1)
const dirTraitN = capEndTrait   ? undefined : tangenteBout(n - 2, n - 1)
```

Le commentaire juste au-dessus promet : « Un bout du trait qui était DÉJÀ une coupure
reçoit la tangente du parent à ce bout-là — c'est-à-dire **exactement le plan que le
parent portait**. » C'est faux, et de 70°.

**Mesuré** (sonde `sonde-recoupe-transverse.mjs`, `?seed=1`, surligneur 40 / opacité 1,
trait HORIZONTAL, deux bandes de pente 6) : un morceau transverse redécoupé EN TRAVERS.

| | dS | azimut | dE | azimut |
|---|---|---|---|---|
| parent (id 3) | `[1, 0]` | 0° (juste) | `[1, 0]` | 0° (juste) |
| enfant id 5 | `[0.3443, 0.9389]` | **69,9°** | `[0.5365, 0.8439]` | **57,6°** |
| enfant id 6 | `[1, 0]` | 0° | `[1, 0]` | 0° |

`tangenteBout(0,1)` lit le PREMIER SEGMENT du parent. Or sur un ruban transverse ce
segment est le segment de frontière **décalé latéralement** — c'est-à-dire précisément
le « −64° sur un trait horizontal » que ce commit existe pour éliminer. La plomberie
range le bon colis dans `s.brush`, puis le découpeur suivant ne l'ouvre pas et refabrique
le mauvais.

**Pourquoi c'est une RÉGRESSION et non un résidu.** Avant fb35589, le tessellateur
devinait le même azimut faux — mais avec la fenêtre `arc < r`, qui *ne s'ouvre jamais*
sur un ruban transverse (ton propre commit le démontre). Plan faux **inerte**.
Maintenant `cutSFourni = true`, la fenêtre `avance < r` s'ouvre, et le plan faux
**tranche pour de bon**. C'est la configuration exacte que le sabotage A de ton banc a
chiffrée à −14,5 % d'aire.

Correction (une ligne de plomberie, pas un changement de plan) : `rubansDepuisSections`
ne reçoit pas la brosse, mais son appelant `src/main.ts:5706-5711` la lit DÉJÀ pour
`capStartTrait`/`capEndTrait`. Lui passer `s.brush.cutStartDir`/`cutEndDir` et s'en
servir en priorité ; `tangenteBout` ne reste que le repli des morceaux longitudinaux,
où sa devinette est exacte.

## 2. `src/main.ts:3898-3912` — le plan effacé sur les bouts extrêmes (BLOQUANT)

Le calcul de `plans` retire `base.cutStartDir`/`cutEndDir` de **tous** les morceaux. Le
motif écrit est juste pour les bouts INTÉRIEURS et faux pour les deux extrêmes :
`clipBakedByPoly` (`src/main.ts:4809`) et `cutBakedByLine` (`src/main.ts:5095`) donnent
au **premier** morceau le `capStart` du parent et au **dernier** son `capEnd`. C'est la
MÊME coupure, donc le MÊME plan — et il est jeté.

**Mesuré**, sortie brute de ton propre banc (`npm run banc:coupe-biais`, joué ici) :
parent portant `dS = dE = [1,0]` → morceaux neufs 5 et 6, `capS: false, capE: false`,
**`dS: null, dE: null`**. Deux bouts encore tranchés, plus aucun plan pour les trancher
→ retour à la devinette du premier segment, donc à l'arrondi. En silence, rien ne
rougit.

Portée : la lame, les Ciseaux, tout second lasso longitudinal. Le commentaire du diff
qualifie lui-même ce chemin de « cas NOMINAL de ce moteur ».

Le message de commit l'annonce d'ailleurs comme un SUCCÈS mesuré (« un morceau redécoupé
n'hérite pas des plans de son parent ») : c'est la bonne règle pour les bouts intérieurs,
énoncée sans son exception.

Correction : garder `base.cutStartDir` quand le bout du morceau EST le bout du parent
(`piece.dirStart === undefined && piece.capStart === (base.capStart !== false)`), idem
à la fin.

## 3. `bancs/banc-coupe-biais.mjs:744` — le cas 7 verrouille le n°2

Titre : « un morceau redécoupé n'hérite pas des plans de coupe de son parent ».
Assertion : `heritages.length === 0`, soit *aucun* morceau neuf ne porte de plan.
L'assertion est strictement plus forte que le titre et elle **exige la perte**. Tant
qu'elle est là, corriger le n°2 fera passer le banc au ROUGE : le cas protège le bug
(leçon n°109).

Deux autres trous de prémisse, même fichier :

- **le cas 7 ne peut pas tomber pour la raison qu'il annonce** : `gRecoupe` ne vérifie
  ni que la PREMIÈRE coupe de cette passe-là était transverse, ni que le parent portait
  un plan. Si la coupe oblique ratait, `nes.length` vaudrait quand même 2, `dS/dE`
  seraient nuls → vert. Il manque un `garde(recoupee, true)` et une assertion « le
  parent porte dS ou dE ».
- **le cas 6 est le seul sans garde de prémisse** (`bancs/banc-coupe-biais.mjs:712`) :
  la passe `rot` n'est jamais passée à `garde()`. Si son lasso ne découpait pas, la
  rotation porterait sur le trait ENTIER, l'aire serait stable → vert.

Il manque aussi un cas à **parent COURBE** (cf. §5) et un à pente faible (1,5–2), les
deux régimes où la fenêtre et le plan perpendiculaire se comportent autrement.

---

# Ce que j'ai vérifié et qui TIENT

- **Neutralité de `snx`/`sny` (`src/transverse.ts:650-655`) : vraie.** `-(cy−pcy)/slen`
  vs `-((cy−pcy)/slen)` sont identiques **au bit**, zéros signés compris (division
  correctement arrondie et symétrique en signe, négation exacte). Seule divergence :
  pour `slen ≤ 1e-9`, `snx` vaut `-0` là où l'ancien code écrivait `+0` ; `fx + (±0)` ne
  diffère que si `fx` vaut exactement `-0`, inatteignable en pratique et sans effet au
  rendu. « Littéralement » mériterait la nuance, rien de plus.
- **Le hissage hors de `traiter` est sûr** : les deux seuls lecteurs sont sous
  `if (i > 0)` (`:730` et `:763`), et `bissectionFrontiere` n'écrit ni `cx/cy` (const)
  ni `pcx/pcy` (assignés en fin de tour). Vérifié, pas supposé.
- **Chemin pointeur→pixel : PROPRE.** `(clipStart || clipEnd) && n >= 2` est faux pour
  le trait en cours (`src/tessellate.ts:977-978`). Coût ajouté **par sub-point : zéro**
  (`clampS = cutSOn && (…)` court-circuite ; `needArc`/`needAvance` ferment le bloc de
  queue). Par frame : 2 stores booléens + 3 numériques par `tessellateStroke`. **Aucune
  allocation.** `applyTransformOp`/`xformDirection` tournent au relâché et aux boutons
  (`main.ts:9579, 10422, 10456`), jamais par frame — pendant le geste c'est
  `layoutStrokeXform`, matrice seule. `rubansDepuisSections` tourne au `pointerup`
  (`main.ts:12649` / `8422`).
- **Les DEUX constructeurs d'options portent les plans** : `tessOptionsFor`
  (`main.ts:1290`) et le callback du champ chunké (`main.ts:1044`) font `{...s.brush}`.
  Leçon n°66 respectée, et ton sabotage C le prouve pour de bon.
- **`snapshotGeom`/`setStrokeGeometry`** referment le trou d'undo, et le poser dans le
  SEUL constructeur de snapshots plutôt qu'aux huit appelants est le bon arbitrage.
  `s.brush` n'est jamais muté en place (grep : que des affectations d'objet entier),
  donc la capture par référence est sûre.
- **`bakedBrush` propage par `...`** → « Simplifier… » conserve les plans, et ta
  vérification à la main est juste : il ne tourne rien, la direction reste vraie.
- **`joindreSelection`** ne retourne aucun morceau (`a`→`b` dans le sens du tracé) : les
  deux lignes sont justes. **`BROSSE_HORS_SIGNATURE`** était nécessaire et il y est.
- **`applyTransformOp`, branche `dragging`** : la ligne ajoutée est indispensable et
  bien placée AVANT les points.
- **Aperçu et matérialisation** appliquent la MÊME règle de pose/retrait : ils ne
  divergeront pas, y compris sur le défaut n°2.
- **`.encre`** transporte bien la brosse entière (JSON → tableaux préservés), et
  IndexedDB aussi (structuredClone).

---

# 5. La fenêtre `avance < r` — ton argument tient, avec une réserve nommée

`h ≤ avance` par inégalité triangulaire ⇒ `avance < r` **implique** `h < r`. La fenêtre
est donc un SOUS-ensemble du besoin : elle ne peut pas manger d'encre par elle-même (le
vrai test reste `cutS = clampS && hS < r`, `src/tessellate.ts:1201`). « Elle peut laisser
de l'encre sur un rebroussement, jamais en manger » est exact.

**Sondé** (`sonde-fenetre.mjs` — ligne centrale relue par `E.centerline` → `tessOptionsFor`
→ `camera.zoom`, aux paliers ×1/×3/×9/×27) : sur le cas du banc, **avance absolue =
avance signée**, `dernierClampe === dernierSigne` partout, `avanceTotale` invariante
(67,187 et 219,141 px). Aucun rebroussement, donc aucune fermeture prématurée ; fenêtre
stable au zoom (arc couvert 28,2 / 27,4 / 28,3 / 29,1 px — gigue de l'index discret,
sub-visible). **Ton relevé « subdiviser aggrave » ne vient donc pas de la fenêtre.**

Ce qui reste ouvert et que rien n'exerce : le parent **COURBE**. La normale du parent y
tourne, la composante tangentielle du ruban peut s'inverser, `|Δ·n|` sur-accumule et la
fenêtre se ferme avant `h = r` → croissant qui survit. Symétrique : à pente FAIBLE, la
normale du plan est presque orthogonale à la direction du ruban, `avance` rampe, la
fenêtre reste ouverte sur toute une excursion latérale. Le banc n'a qu'un trait
rectiligne horizontal.

# 6. Une grandeur que le commit ne rapporte pas

Le message annonce « débord 22,71 % → 15,04 % ». Le banc mesure aussi, et ne le dit pas :
**manque = 2,13 % (51 px)** sur la passe oblique, contre **0 px** sur le chemin
longitudinal. Comme la fenêtre ne s'ouvrait pas avant le correctif, ces 51 px d'encre
*que le lasso enfermait* sont vraisemblablement neufs : l'échange réel est ~184 px de
débord retirés contre ~51 px d'amputation. Ça ne remet pas en cause le gain, mais
`MANQUE_MAX = 4` n'a été validé par AUCUN sabotage (contrairement à `ROT_MAX`) et il
absorbe l'effet en silence. À mesurer en A/B plutôt qu'à supposer, et à border autrement.

# 7. Relevés mineurs, non bloquants

- **`src/tessellate.ts:1055` — pas de garde de finitude.** Le commentaire de
  `BrushOptions.cutStartDir` promet « ni la norme ni la finitude ne sont supposées ».
  `cutStartDir: [1e308, 1e308]` (fichier `.encre` importé) donne `hypot = Infinity`,
  `> 1e-9` vrai ⇒ `cutSnx = cutSny = 0` : plan à normale NULLE, `avanceS` figé à 0,
  `clampS` vrai sur TOUT le morceau. `Number.isFinite(fL)` suffirait. `[NaN, …]` et
  `[0,0]` retombent bien, eux, sur la devinette. (`src/encre.ts:488` passe la brosse
  sans validation — à raison, cf. son propre commentaire : la garde va ici.)
- **`src/transverse.ts:655` — `dirSeg` alloué PAR POINT** alors qu'il n'est lu qu'aux
  frontières (une poignée par trait) : n tableaux de 2 par trait coupé, au moment précis
  où la main relâche le lasso. Le déplacer dans les deux branches qui le consomment le
  rend O(rubans) au lieu de O(points). Hors chemin par frame, mais dans un geste que
  Reda sent.
- **`src/main.ts:9809` — échelle non uniforme.** `applyXformToStroke` transporte le plan
  comme une TANGENTE (`L·t`) alors que le tessellateur s'en sert comme d'une NORMALE de
  plan (qui se transporte en `L⁻ᵀ·t`). Défendable — la ligne centrale, elle, se
  transporte bien par `L` — mais le commentaire l'affirme « correct » sans le démontrer,
  et rien ne l'exerce (le banc ne joue que le quart de tour, où `L⁻ᵀ = L`). Réserve, pas
  défaut.
- **`src/main.ts:9809` — `sx = 0` ⇒ `xformDirection` rend `null` ⇒ plan perdu pour de
  bon.** Aplatir puis ré-étirer une sélection rouvre l'arrondi, sans pas d'historique qui
  le décrive. Le commentaire l'assume ; ça reste une perte silencieuse de géométrie.
- **`src/main.ts:16138` — export vectoriel.** `TraitVectoriel {x, y, r}` ne porte ni
  `capStart`, ni `netCut`, ni les plans : un PDF/SVG d'un morceau coupé a des bouts
  RONDS. **Pré-existant**, pas causé par ce commit — mais la promesse « le plan voyage
  avec le morceau » s'arrête à cette porte-là et rien ne le dit.

---

# Ce que je ferais, à ta place

Les n°1 et n°2 sont de la plomberie, pas du choix de plan : ~5 lignes chacun, et ils ne
dépendent pas de la marche « arête du lasso ». Le n°3 (cas 7 du banc) doit tomber avec le
n°2, sinon le banc bloquera la correction. Les trois tiennent dans une tranche de suite
immédiate, avant l'arête du lasso — sans quoi la marche suivante posera un MEILLEUR plan
dans une plomberie qui continue de le perdre à la recoupe.

Sondes lecture seule (aucun fichier du dépôt touché) :
- `…/scratchpad/sonde-fenetre.mjs`
- `…/scratchpad/sonde-recoupe-transverse.mjs`
