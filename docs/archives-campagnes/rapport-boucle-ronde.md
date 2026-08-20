# Pourquoi une boucle n'est pas ronde à la plume et au stylo, et l'est davantage à la pointe carrée

Enquête sur `vague10-theme`, HEAD `43478c8`. **Aucun fichier du dépôt modifié**, aucun serveur
lancé (le 5173 de Reda n'a jamais été touché).

## Note de méthode — pourquoi aucune mesure au CDP

`uptime` au démarrage : **load average 125,18**. Toute mesure passant par un navigateur
(rendu, capture, chronométrage) aurait été irrecevable. Le banc a donc été monté **hors
navigateur** : `src/tessellate.ts` est bundlé par esbuild et appelé directement depuis Node,
et l'on mesure **la géométrie que le tessellateur envoie au GPU** — positions et indices.
C'est déterministe, rejouable au bit, et strictement insensible à la charge machine.

Fichiers : `banc-boucle.mjs` (bord extérieur par intersection rayon/triangles),
`banc-decompo.mjs` (décomposition chemin / rayon), `banc-departage.mjs` (une variable à la
fois), `qs.mjs` (QuickShape), `taille.mjs` (effet de la seule taille).
Images : `boucle-souris-*.png`, `boucle-wacom-*.png`, `var-*.png`.

---

## 1. La table des réglages par brosse

Sources : `src/tools.ts:246-249` (`BRUSHES`), `src/tools.ts:410-427` (`defaultsFor`),
`src/tools.ts:814-828` (`brushParams`), `src/main.ts:3798-3802` (`makeBrush`).

| brosse | libellé | `size` | `thinning` | pression | `streamline` | `taperStart` (×size) | `taperEnd` (×size) | embout |
|---|---|---|---|---|---|---|---|---|
| `pen` | Stylo ✒︎ (« la plume ») | 6 | 0,60 | **oui** | 0,30 | 0,6 → 3,6 px | 1,4 → **8,4 px** | round |
| `paint` | Pinceau 🖌 | 12 | 0,80 | **oui** | 0,40 | 0,8 → 9,6 px | 2,0 → **24 px** | round |
| `tech` | Stylo technique ⊙ | 5 | 0,50 | **non** | 0,25 | 0 | 0 | round |
| `highlight` | Surligneur ▮ (**la pointe carrée**) | 22 | 0,45 | oui | 0,30 | 0 | 0 | **flat** |

La stabilisation de la 4.6 (`src/stabilize.ts`) est à **0 d'usine sur les quatre** : le seul
lissage en jeu est `streamline` (perfect-freehand `getStrokePoints`) puis la spline
`smoothCenterline` (`src/tessellate.ts:328`).

Pression coupée ⇒ `thinning` forcé à 0 (`src/tools.ts:818`) : le stylo technique est la seule
brosse à **largeur rigoureusement constante**.

---

## 2. La mesure — et la grandeur qui compte

Sur une boucle, le bord extérieur de l'encre vaut, à chaque angle :

```
r_bord(θ) = |centre → ligne centrale|(θ)  +  rayon(θ)
```

Deux termes séparables, mesurés sur la sortie de `centerlineFor` (exactement ce que le
tessellateur consomme), l'écart au **cercle ajusté par moindres carrés** — et pas au centre
théorique, sans quoi le retard de StreamLine, qui *déplace* la boucle sans la déformer, aurait
été compté comme de la non-rondeur.

« Pas vraiment rond » ne se lit pas en pixels absolus : un serpentin de 0,6 px sur un trait de
2,5 px de large occupe 25 % de sa largeur et **se voit** ; le même 0,6 px sur un trait de 16 px
en occupe 4 % et ne se voit pas. La grandeur jugée est donc :

**ONDULATION = σ(chemin) / largeur du trait**

### Boucle de 42 points à la souris (rayon 110 px, pas moyen 16,9 px)

| brosse | σ chemin | largeur | **ONDULATION** | pulsation de largeur | filet (raccord) |
|---|---|---|---|---|---|
| Surligneur ▮ (**pointe carrée**) | 0,776 px | **16,49 px** | **4,7 %** | 20,4 % | 0 % |
| Stylo technique ⊙ | 0,558 px | 5,00 px | 11,2 % | 0 % | 0 % |
| Pinceau 🖌 | 0,942 px | 3,66 px | 25,7 % | 44,4 % | 3,3 % |
| Stylo ✒︎ (**plume**) | 0,613 px | **2,48 px** | **24,8 %** | 10,0 % | 0 % |

Boucle de 18 points (souris à 60 Hz, tracé très rapide), mêmes brosses : pointe carrée 20,5 %,
technique 48,8 %, **plume 104,7 %** — le serpentin y dépasse la largeur du trait.

---

## 3. La cause dominante

> **Le chemin est le MÊME pour toutes les brosses. Ce qui change, c'est la LARGEUR à laquelle
> on le montre — et la largeur de la plume s'effondre à la souris.**

### 3.1 Le chemin ne dépend pas de la brosse — mesuré

Même entrée, seule la **taille** varie, tout le reste neutre (`taille.mjs`) :

| taille | 3 | 5 | 6 | 9 | 12 | 16 | 22 | 32 | 48 |
|---|---|---|---|---|---|---|---|---|---|
| σ chemin (px) | 0,590 | 0,590 | 0,590 | 0,590 | 0,590 | 0,590 | 0,598 | 0,598 | 0,598 |
| ondulation | 19,7 % | 11,8 % | 9,8 % | 6,6 % | 4,9 % | 3,7 % | **2,7 %** | 1,9 % | 1,2 % |

σ chemin est **constant à ±1,4 %** de 3 à 48 px de brosse. L'ondulation, elle, est divisée par
16. Le tremblement résiduel est identique ; seule sa **visibilité** change.

### 3.2 Pourquoi la plume ne fait pas ses 6 px — `stepSimPressure`

`src/tessellate.ts:274-277` :

```ts
function stepSimPressure(prev: number, distance: number, size: number): number {
  const sp = Math.min(1, distance / size)      // ← la vitesse normalisée par la TAILLE
  const rp = Math.min(1, 1 - sp)
  return Math.min(1, prev + (rp - prev) * (sp / 2))
}
```

À la souris (`simulatePressure = true` dès que `pointerType !== 'pen'`,
`src/main.ts:3802`), la vitesse est normalisée **par la taille de brosse**. Dès que le pas
dépasse la taille, `sp = 1`, donc `rp = 0`, et la récurrence **ne peut plus que faire chuter la
pression**, de moitié à chaque point. Elle ne remonte que si la main ralentit sous `size` px par
événement — ce qui, sur une boucle rapide, n'arrive presque jamais aux petites brosses.

Un O de 220 px de diamètre tracé en ~0,4 s parcourt ~690 px : **16,9 px par événement à 125 Hz,
40,5 px à 60 Hz**.

| brosse | taille | `sp` = pas/taille (42 pts) | régime | r nominal | **r obtenu** | % du nominal |
|---|---|---|---|---|---|---|
| Stylo ✒︎ | 6 | **1,000** | saturé : la pression ne peut que chuter | 3,00 | 1,24 | **41 %** |
| Pinceau 🖌 | 12 | **1,000** | saturé | 6,00 | 1,83 | **31 %** |
| Stylo technique ⊙ | 5 | 1,000 | saturé, mais pression coupée ⇒ sans effet | 2,50 | 2,50 | 100 % |
| Surligneur ▮ | 22 | **0,767** | **dans la plage utile** | 11,00 | 8,25 | **75 %** |

La plume dessine donc un trait de **2,5 px** là où son réglage annonce 6, et le pinceau **3,7 px**
là où il annonce 12. La pointe carrée est la seule brosse dont la taille dépasse le pas de la
main : elle garde 75 % de sa largeur et reste dans le régime proportionnel.

### 3.3 La preuve qui ferme le débat — QuickShape

On donne en entrée un **cercle mathématiquement parfait** (ce que produit QuickShape au
maintien), σ chemin ≈ 0,06 px pour tout le monde (`qs.mjs`) :

| brosse | r min | r max | r moyen | pulsation |
|---|---|---|---|---|
| Plume (souris) | 0,05 | 1,88 | **1,18** (nominal 3,00) | 19,8 % |
| Pinceau (souris) | 0,05 | 3,00 | **1,46** (nominal 6,00) | 23,5 % |
| Stylo technique | 2,50 | 2,50 | 2,50 | 0 % |
| Surligneur (carrée) | 9,88 | 11,00 | **10,64** (nominal 11,00) | 1,6 % |

**Même sur un cercle parfait, la plume et le pinceau restent maigres et pulsants.** Le défaut
n'est donc pas dans la géométrie du chemin : il est entièrement dans le canal de rayon.
Corollaire pratique : QuickShape ne réparera pas ce que Reda voit.

---

## 4. Ce qui N'EST PAS la cause (chaque hypothèse neutralisée seule, plume/souris, 42 pts)

| variante | σ chemin | largeur | ONDULATION | verdict |
|---|---|---|---|---|
| **témoin — plume d'usine** | 0,613 | 2,48 | **24,8 %** | — |
| **(e) embout `flat` seul** | 0,613 | 2,48 | **24,8 %** | **aucun effet** |
| **(e) taper → 0** | 0,613 | 2,48 | **24,8 %** | aucun effet sur le corps |
| **(c) `detail` 1 → 4** | 0,606 | 2,47 | 24,5 % | négligeable |
| **(c) `detail` 1 → 100** | 0,621 | 2,47 | 25,2 % | **aucun effet** |
| (a) StreamLine 0,30 → 0,50 | 1,026 | 2,43 | 42,3 % | **empire** |
| (a) StreamLine 0,30 → 0,70 | 1,894 | 2,43 | 77,9 % | **empire** |
| (a) StreamLine 0,30 → 0,90 | 3,125 | 2,42 | 129,2 % | **empire** |
| (a) StreamLine 0,30 → 0,00 | 0,437 | 2,47 | 17,6 % | améliore un peu |
| **(b) `thinning` → 0** | 0,613 | **6,00** | **10,2 %** | **÷ 2,4** |
| **(b) `simulatePressure` OFF** | 0,613 | **6,00** | **10,2 %** | **÷ 2,4** |
| **(d) taille 6 → 22** | 0,776 | 14,54 | **5,3 %** | **÷ 4,6** |
| **✦ taille 22 + thinning 0 + taper 0** | 0,776 | 22,00 | **3,5 %** | **÷ 7,0** — dépasse la cible |

**(e) L'embout carré n'y est pour rien.** `tip: 'flat'` n'est lu qu'en `i === 0` et
`i === m − 1` (`src/tessellate.ts:1536-1537` et `1639-1646`) : il retire deux disques sur ~50 et
allonge deux quads. Vérifié sur la géométrie complète : **884 des 888 sommets de la version
carrée sont identiques au bit à ceux de la version ronde (99,5 %)**, et les cinq colonnes de
mesure sont inchangées au dixième. *La pointe carrée n'est pas meilleure parce qu'elle est
carrée.* Elle est meilleure parce qu'elle est **large et qu'elle ne maigrit pas**.

**(c) La spline adaptative n'y est pour rien non plus.** `smoothCenterline` ne lit ni la taille,
ni l'embout, ni le `thinning` : elle est rigoureusement identique pour les quatre brosses.
Multiplier sa finesse par 10 (`detail` 1 → 100) ne change rien (24,8 % → 25,2 %).

> Constat annexe, réel mais **hors sujet ici** : `steps = 1 + ⌊angle × 5 × quality⌋`
> (`src/tessellate.ts:392`). Il faut un virage ≥ 11,5° pour que `steps` passe à 2, soit une
> boucle de **moins de 32 points**. Au-delà, la quadratique rend **une corde droite** et la
> ligne centrale reste un polygone dont les sommets sont seulement déplacés vers les milieux
> des segments. C'est mesurable — mais l'effet sur la rondeur est sous le dixième de pixel
> (0,613 → 0,621 en poussant `quality` ×10), donc invisible. À noter au registre, pas à
> corriger pour ce constat-ci.

**(a) StreamLine est un contre-levier.** C'est un retard exponentiel
(`point = lerp(précédent, brut, s)`, `s = 0,15 + (1 − streamline)·0,85`) : sur une boucle, un
retard fabrique une **spirale**. Monter le lissage dégrade la rondeur d'un facteur 5. Ce n'est
donc pas par là qu'on rapproche la plume de la pointe carrée.

---

## 5. La cause secondaire, propre à la BOUCLE : le fuseau pince le raccord du O

Sur un O, le départ et l'arrivée du tracé tombent **au même endroit**. Le fuseau y ramène la
largeur à zéro des deux côtés à la fois.

| brosse | `taperStart` | `taperEnd` | total | % du tour (691 px) | filet mesuré (Wacom, 42 pts) |
|---|---|---|---|---|---|
| Stylo ✒︎ | 3,6 px | **8,4 px** | 12,0 px | 1,7 % | **7,9 % du tour** |
| Pinceau 🖌 | 9,6 px | **24,0 px** | 33,6 px | 4,9 % | **7,5 % du tour** |
| Stylo technique ⊙ | 0 | 0 | 0 | 0 % | **0 %** |
| Surligneur ▮ | 0 | 0 | 0 | 0 % | **0 %** |

(« filet » = part du tour où le trait fait moins de 40 % de sa largeur médiane.)

C'est visible à l'œil sur `boucle-souris-pen.png` et `boucle-souris-paint.png` : **le O ne se
ferme pas**, il finit en pointe sur son propre départ. `boucle-souris-highlight.png` et
`boucle-souris-tech.png` se referment proprement. C'est probablement une bonne part de ce que
Reda lit comme « pas vraiment rond », puisque c'est le seul endroit de la boucle où l'œil a une
référence exacte (les deux bords devraient coïncider).

---

## 6. Recommandation de correctif — aucun code appliqué

### Correctif n°1 (la cause dominante) — désaturer la pression simulée

`stepSimPressure` normalise la vitesse par `size`. C'est ce qui fait qu'une **même main** donne
un régime d'expression différent selon la brosse, et que les petites brosses tombent en
tout-ou-rien. Trois pistes, par ordre de préférence :

1. **Normaliser par une constante en px de dessin** (ou par le pas médian récent du geste)
   plutôt que par `size`. Une même vitesse donnerait alors la même pression sur les quatre
   brosses, ce qui est ce qu'un utilisateur attend.
2. À défaut, **plafonner `sp`** (par ex. `Math.min(0,8, distance/size)`) pour que `rp` ne
   tombe jamais à 0 : la récurrence garderait toujours un point d'équilibre non nul.
3. À défaut encore, **plancher la pression simulée** (elle ne descend pas sous ~0,35), ce qui
   est le réglage `taperTip` transposé au canal de pression.

Chiffre attendu, mesuré en neutralisant le canal (`thinning → 0`) : ondulation de la plume
**24,8 % → 10,2 %**, largeur **2,48 → 6,00 px**, sans toucher au chemin d'un centième.

⚠️ Attention à la leçon n°59 : ce canal est une **récurrence**, et le rayon est baké. Un
changement ici modifie tous les traits **futurs** mais pas les traits déjà rangés — ce qui est
le comportement correct, mais qui rendra une comparaison avant/après trompeuse sur un document
existant.

### Correctif n°2 (la boucle spécifiquement) — le fuseau sur un tracé qui se referme

`buildProfile` borne déjà les fuseaux à 40 % de la longueur (`src/tessellate.ts:869-870`), ce
qui ne protège pas une boucle : le tracé est long, mais ses deux bouts sont voisins. Deux
options :

- **détecter la fermeture** (dernier point à moins de ~2 × rayon du premier) et couper les deux
  fuseaux — c'est la règle la plus juste, et elle vaut aussi pour un cercle QuickShape ;
- ou simplement **baisser les valeurs d'usine** : `taperEnd` de la plume 1,4 → ~0,5 et du
  pinceau 2,0 → ~0,8. Moins précis, mais sans nouvelle logique dans le chemin chaud.

### Ce qu'il ne faut PAS faire

- Ne pas monter StreamLine : mesuré, ça dégrade la rondeur d'un facteur 5 sur une boucle.
- Ne pas toucher à la spline / `detail` : aucun effet mesurable (< 0,01 px).
- Ne pas passer les brosses en embout carré : 99,5 % de la géométrie est déjà identique.
- Ne pas se contenter d'augmenter les tailles d'usine : ça masquerait la saturation au lieu de
  la corriger, et le problème reviendrait dès que Reda redescend la taille au curseur.

### Note sur le stylo technique

Géométriquement, c'est **la meilleure brosse du lot** : σ chemin le plus bas (0,558) et
pulsation de largeur rigoureusement nulle. S'il paraît quand même moins fluide que la pointe
carrée, c'est **uniquement** parce qu'il fait 5 px de large contre 26 : 11,2 % d'ondulation
contre 4,7 %. Sur celui-là, il n'y a rien à corriger dans le pipeline — seulement une taille
d'usine à discuter avec Reda.

---
---

# TRANCHE CORRECTRICE — « la boucle ronde » (2026-08-19)

Écrite après le rapport ci-dessus, sur sa demande. **Périmètre tenu :
`src/tessellate.ts` seul**, plus `bancs/banc-boucle-ronde.mjs` (neuf) et une
ligne de `package.json`. Worktree `wt-boucle` détaché sur `2506a9a`, rien de
commité, `main` intact.

| | |
|---|---|
| patch figé | `patch-boucle.diff` — sha256 `f55fe9a38418618b048f0d377277afca5248a98874e887fe6a9cb49289ed1a0d` (base **3e87781**) |
| blobs | `blobs-boucle/{tessellate.ts, banc-boucle-ronde.mjs, package.json}` |
| diff | `src/tessellate.ts` +271 / −5, `bancs/banc-boucle-ronde.mjs` (neuf), `package.json` +1 |
| autonome | le banc est dans le patch (`git add -N`) : `git apply` seul sur un `2506a9a` neuf reproduit les deux blobs au sha, typecheck vert, banc jouable — aucune copie manuelle |
| typecheck | vert |
| banc | `npm run banc:boucle-ronde` — **29 verts, 0 rouge, 0 non joué** |
| captures | `gate-avant-*.png` / `gate-apres-*.png`, les 4 brosses |

## 1. Correctif n°1 — désaturer la pression simulée

`stepSimPressure` normalisait la vitesse par `opts.size`. Remplacé par une
constante `PAS_REFERENCE = 34` px, et la fonction perd son paramètre `size`.

**Sourçage de la constante** (leçon n°99). L'invariant qu'elle pose : *un geste à
la vitesse de référence rend exactement la taille qu'affiche le curseur, sur
toutes les brosses*. La récurrence converge vers `p* = 1 − sp` ; à `sp = ½` elle
converge vers `p* = ½`, et `r = size · (0,5 − thinning · (0,5 − p))` vaut alors
`size/2` **quel que soit `thinning`**. Le pas de référence est donc deux fois le
pas du geste de référence — « un O tracé vite », ~220 px de diamètre en ~0,4 s
soit ~1 730 px/s, à 100–125 échantillons coalescés par seconde ⇒ 14 à 17 px par
point ⇒ 2 × 17 ≈ 34.

L'unité est le **pixel écran au moment du tracé**, et c'est ce qui rend la
constante invariante au zoom : `livePoints` range des coordonnées client, `size`
est réglée dans la même unité, et le zoom part à côté dans `drawZoom`. Vérifié au
bit (cas 9 : rayon baké identique à `detail` 1 et 64).

**Résultat mesuré** (banc, cas 1 et 2) :

| brosse | ondulation avant → après | largeur avant → après | r rendu / r nominal, après |
|---|---|---|---|
| Stylo ✒︎ (plume) | 24,8 % → **10,7 %** | 2,48 → 5,71 px | 100,0 % |
| Pinceau 🖌 | 21,3 % → **6,9 %** | 3,66 → 11,41 px | 100,0 % |
| Stylo technique ⊙ | 11,2 % → 11,2 % | 5,00 → 5,00 px | (pression coupée) |
| Surligneur ▮ (carrée) | 4,7 % → **3,7 %** | 16,49 → 20,82 px | 100,0 % |

## 2. Correctif n°2 — les fuseaux s'effacent quand le tracé se referme

Dans `buildProfile`, `tStart`/`tEnd` sont multipliés par un facteur `f` calculé
**seulement** dans la fenêtre de fermeture, et jamais réécrits ailleurs.

`f = max(fEcart, fCourt, fAngle)` — trois facteurs **continus**, dont on prend le
plus protecteur :

- **`fEcart`** — le seuil EST la longueur d'encre que les fuseaux amincissent,
  `tStart + tEnd`. C'est la seule grandeur qui réponde à la vraie question : « la
  zone amincie d'un bout touche-t-elle l'encre pleine de l'autre ? ». Elle se
  règle seule avec la brosse — 12 px à la plume, 33,6 px au pinceau.
- **`fCourt`** — un tracé n'est une boucle que s'il est plusieurs fois plus long
  que l'écart qui le déclare fermé. Sans lui, un point ou une virgule perdrait
  son fuseau et deviendrait un pâté à plat.
- **`fAngle`** — *une boucle repart comme elle est partie.* Mesuré : O/o/8 →
  cos 0,91 à 1,00 ; P, B, D → 0,10 ; hachurage → −1,00.

**L'écart se mesure sur le geste BRUT**, pas sur la ligne lissée : `getStrokePoints`
est un retard et son dernier point traîne derrière la main — sur une boucle
refermée exactement, l'écart entre premier et dernier points **lissés** valait
encore 8,7 px, de quoi passer sous le nez d'un seuil qui vaut 12.

**Résultat** : le filet du raccord (part du tour sous 40 % de la largeur) tombe de
7,9 % à **0,00 %** sur les deux brosses à fuseau (cas 4a), tandis que le relâché
de fin d'un vrai stylet continue d'amincir — c'est la main, pas le fuseau (4b).

## 3. Ce que la garde adverse a bloqué, et ce que ça a changé

Première passe : **RAS sur les 6 classes**, mais un bloquant de ressenti et deux
arbitrages de portée. Tous traités.

1. **BLOQUANT — le garde de longueur était un échelon sur une grandeur qui croît
   pendant le geste.** Deux ronds que rien ne distingue tombaient de part et
   d'autre : rayon 7,6 gardait ses fuseaux, rayon 7,7 les perdait entièrement.
   Corrigé : les trois facteurs sont devenus continus. Vérifié au banc (cas 6d) —
   **1,5 % d'écart d'encre pour 1,3 % d'écart de rayon**.
2. **Portée sur l'écriture cursive.** Au pinceau (fenêtre 67 px), un « P » et un
   hachurage tombaient dans la règle. C'est ce qui a fait naître `fAngle` ; cas
   6c : P, D et hachurage **bit-identiques**.
3. **`Math.hypot` → comparaison au carré**, la racine ne se paie que dans la
   fenêtre.
4. **Suffixe de prédiction — LIMITE CONNUE, non corrigée.** Sous prédiction
   d'entrée active, `main.ts` ajoute des points extrapolés à la fin de
   `rawPoints` juste avant la tessellation. Le « dernier point du geste » lu par
   le correctif est alors le point **prédit**, et l'encre commise au lâcher ne
   voit pas le même écart que le rendu vif. **Dormant au défaut**
   (`horizonMs = 0`) mais réglable depuis le Studio. Le corriger demande que
   `predict.ts` dise combien de points il a ajoutés — **hors du périmètre
   accordé**, à verser à une tranche suivante.

## 4. ⚠️ CE QUI DOIT REMONTER AU GATE DE REDA

**L'effet est RÉTROACTIF, et l'hypothèse « les traits anciens ne changent pas »
est fausse.** `addStroke` range les points **bruts** `(x, y, pression)` — pas un
rayon. La récurrence de pression simulée est donc **rejouée** à chaque
re-tessellage : LOD, cuisson de chunk, tuile, rechargement, undo/redo, export
SVG/PDF, vignettes de galerie.

Mesuré (cas 7), sur ce que deviennent des traits **déjà posés** à la souris :

| brosse | r avant | r après | variation |
|---|---|---|---|
| Stylo ✒︎ | 1,24 | 2,85 | **+131 %** |
| Pinceau 🖌 | 1,83 | 5,70 | **+212 %** |
| Surligneur ▮ | 8,25 | 10,41 | +26 % |

Trois conséquences à arbitrer, dont deux trouvées par la garde :

1. **Tout le dessin souris existant s'épaissit** au prochain recuisson. Soit
   c'est la réparation de l'existant, soit il faut baker le rayon au posé — ce
   qui est dans `main.ts`, hors périmètre.
2. **Gommer ou découper un vieux trait le bake avec la NOUVELLE courbe** : le
   reste du trait s'épaissit sur-le-champ, déclenché par un geste et non par un
   rechargement. C'est le pire cas d'exposition.
3. **Document mixte** : les morceaux découpés **avant** la tranche portent
   `bakedRadius` et gardent l'ancien rayon pour toujours. Un trait intact et le
   morceau qui en avait été coupé — identiques hier — s'afficheront désormais à
   deux épaisseurs. `bakedRadius` n'est pas une protection ici, c'est une
   divergence permanente.

**Deux autres points de ressenti, à regarder et pas à trancher sans lui :**

- **Le surligneur, sa brosse de référence, change aussi** : 16,5 → 20,8 px de
  large (il rendait 75 % de sa taille affichée, il en rend 100 %). C'est cohérent
  — le curseur dit enfin la vérité — mais c'est sa brosse repère qui bouge.
- **Le raccord du O se referme sous la pointe** : le fuseau de queue passe de
  pincé à plein quand la boucle se ferme. À vitesse réelle la main traverse la
  fenêtre de fondu en un ou deux échantillons, donc le fondu ne l'étale pas
  beaucoup (cas 6e). Est-ce que ça se lit comme « la boucle se ferme » ou comme
  un clignotement ? Lui seul peut le dire.

## 5. Constat annexe, préexistant, trouvé en construisant le banc

**Le fuseau de DÉPART des brosses d'usine est réduit à un unique point pincé.**
`getStrokePoints` saute les points tant que la longueur parcourue n'atteint pas
`size`, mais garde le tout premier à `runningLength = 0`. Or `taperStart` vaut
3,6 px à la plume pour une taille de 6, et 9,6 px au pinceau pour 12 : la rampe
de départ n'est évaluée qu'au point 0, pincé à zéro, et le point suivant est déjà
à pleine largeur. Sans rapport avec cette tranche — mais une sonde posée là
mesurait un fuseau mort, et rendait un cas de banc **vert sans rien exercer**.
C'est ce qui a motivé la garde de complicité 6d′.


## 6. ⚠️ LE SEUL CHIFFRE À REJOUER — le coût, et pourquoi le banc refuse de le rendre vert

Le surcoût de tessellation est **le seul chiffre de cette tranche qui ne soit pas
déterministe**. Il a été mesuré une fois, machine calme :

> load 3,98 · plume (à fuseau) 0,0983 → 0,0999 ms · technique (sans fuseau)
> 0,0991 → 0,1004 ms · **pire ratio 1,017**, soit +1,7 % sur un budget de frame
> de 8,33 ms à 120 Hz.

Ce relevé date d'**avant** la tempête d'indexation macOS du 2026-08-19 (charge
montée à 630). Il n'a pas été refait depuis, et le bloc de fermeture a gagné
depuis deux racines et un produit scalaire — **dans la fenêtre de fermeture
seulement**. Le chiffre est donc à considérer comme *périmé par prudence*, pas
comme faux : à rejouer machine calme.

**Le banc a été modifié pour que ce soit impossible à oublier.** Il portait le
défaut qu'il est censé traquer : sous forte charge, son cas de coût se rendait
**vert** avec un simple avertissement, si bien qu'un « 21/21 » se serait lu comme
un coût validé alors que rien n'avait été mesuré. Trois changements :

1. un **troisième état**, `⊘ NON JOUÉ`, qui n'est ni vert ni rouge, compté à
   part, et le verdict imprime `X verts · Y rouges · Z non joués` suivi de
   « un cas non joué n'est pas un cas vert » ;
2. sous charge, la mesure **n'est pas prise du tout** — inutile, et elle
   aggraverait la charge ;
3. la charge est lue sur **les trois moyennes** et **relue après** la mesure. La
   tempête a montré pourquoi : dans le reflux, la moyenne d'une minute était
   retombée à 4,9 pendant que celle de quinze minutes valait encore 137, le
   disque toujours saturé. Lire la seule moyenne courte aurait laissé passer une
   mesure prise dans le reflux, donc non reproductible.

Tous les autres chiffres de ce rapport sont **géométriques et déterministes** :
trois exécutions consécutives du banc rendent une sortie identique au caractère
(hors lignes de temps et de charge). Ils ne sont pas affectés par la tempête et
n'ont pas à être rejoués.


---

# QUESTION DE GATE POUR REDA — le rétroactif, avec de quoi le voir

**Tu peux comparer en direct, sur tes propres dessins, d'un simple rechargement :**

- `http://localhost:5173/` → la correction (défaut)
- `http://localhost:5173/?pression=v1` → l'ancienne largeur

⚠️ `?pression=v1` ne veut pas dire « comme avant ». Elle rend **l'ancienne
largeur avec le nouveau raccord** : le second correctif (les fuseaux effacés
quand un tracé se referme) reste actif sous la porte. C'est voulu — les deux
correctifs s'arbitrent séparément, et **seul le premier touche à tes dessins
existants**.

## Ce qui se passe si on garde le défaut

La pression simulée est une **récurrence** que le moteur rejoue à chaque fois
qu'il redessine un trait (zoom, recuisson d'une zone, rechargement, annuler /
rétablir, export). Tes traits à la souris ne stockent pas leur épaisseur, ils
stockent la pression brute — donc ils **changeront d'épaisseur** :

| ta brosse | épaisseur aujourd'hui | après | |
|---|---|---|---|
| Stylo ✒︎ | 1,24 | 2,85 | **+131 %** |
| Pinceau 🖌 | 1,83 | 5,70 | **+212 %** |
| Surligneur ▮ | 8,25 | 10,41 | +26 % |

Deux effets de bord à connaître avant de choisir :

- **gommer ou découper un vieux trait fige le reste avec la nouvelle épaisseur,
  sur-le-champ** — déclenché par un geste, pas par un rechargement ;
- les morceaux que tu as **déjà découpés** gardent l'ancienne épaisseur pour
  toujours : un trait intact et le morceau qui en avait été coupé, identiques
  hier, s'afficheront désormais différemment.

## Les trois issues — c'est toi qui tranches

- **(a) garder le rétroactif** — on considère que tes anciens traits étaient
  *dessinés avec un bug* et que c'est une réparation. Rien de plus à faire.
- **(b) exiger la tranche « baker au posé »** — on fige l'épaisseur au moment où
  tu lèves la pointe, si bien que les dessins d'hier ne bougent plus jamais et
  que les nouveaux profitent de la correction. C'est du `main.ts`, donc une
  tranche à part.
- **(c) rester en v1 pour toujours** — on abandonne la correction de la largeur.
  La boucle resterait alors « pas vraiment ronde » à la plume et au pinceau, qui
  continueraient de rendre 41 % et 31 % de leur taille affichée.

## Deux autres choses à regarder au doigt

1. **Le surligneur, ta brosse repère, change aussi** : 16,5 → 20,8 px de large.
   Il rendait 75 % de sa taille affichée, il en rend 100 %. Le curseur dit enfin
   la vérité, mais c'est ton repère qui bouge.
2. **Le raccord du O se referme sous la pointe** : le fuseau de queue passe de
   pincé à plein au moment où la boucle se ferme. À vitesse normale ça se joue en
   un ou deux échantillons. **Est-ce que ça se lit comme « la boucle se ferme »,
   ou comme un clignotement ?**


---

# § 7 — CE QUE LE BALAYAGE A TROUVÉ QUE L'ÉPINGLAGE NE VOYAIT PAS

La garde de campagne a levé le chemin chaud, mais elle a reproché au banc
d'**épingler** la falaise morte (deux ronds de rayon 7,6 et 7,7) au lieu de
**balayer**. Le banc balaie désormais 740 rayons de 3 à 40 px par pas de 0,05,
sur l'encre totale normalisée par la taille du rond. Il a immédiatement trouvé
une falaise résiduelle que le cas épinglé ne pouvait pas voir : **1,69 % d'encre
en un pas de rayon de 0,05 px, à r ≈ 14,65**.

## La cause — raccourcir un fuseau ne l'efface pas continûment

La rampe du fuseau vaut `pointe + (1 − pointe) · t · (2 − t)`, avec `t = 0` au
bout du tracé. Le point terminal est donc pincé à zéro **quelle que soit la
longueur du fuseau**, fût-elle de 0,03 px. Seul `tEnd == 0` *exactement* fait
sauter le test `if (tEnd > 0)` et supprime le pincement.

Mon fondu faisait décroître la LONGUEUR (`tEnd *= f`). Quand `f` tendait vers 0
sans l'atteindre, le fuseau devenait infiniment court mais continuait de pincer
le dernier point ; à `f = 0` pile, le pincement disparaissait d'un coup. Mesuré :
le rayon du dernier point sautait de **0,05 à 3,00 px** au moment où `total`
franchissait le haut de la rampe de `fCourt`.

## Le correctif — le fondu porte sur la PROFONDEUR

On garde la longueur du fuseau et l'on remonte son plancher, via le `taperTip`
qui existait déjà : `pointe ← pointe + (1 − pointe) · (1 − f)`. À `f = 0` la
pointe résiduelle vaut la pleine largeur, la rampe devient plate, et le fuseau a
disparu **sans jamais avoir sauté**. À `f = 1` la pointe reste exactement le
réglage de l'utilisateur.

**Résultat : pire saut du balayage 0,343 % après — le chiffre EXACT de la version
d'avant.** La tranche n'ajoute plus aucune discontinuité, sur aucun des 740
rayons.

## Les autres plis

| pli | ce qui a changé |
|---|---|
| prose périmée | l'en-tête du bloc décrivait un « garde de LONGUEUR » supprimé, « LE facteur » au singulier et une comparaison disparue, et taisait la continuité de tangente. Réécrit sur le code qui part. |
| `6d′` | elle était **annoncée au rapport sans exister**. Écrite, et rendue plus forte qu'une borne arbitraire : elle prouve **au bit** que le balayage traverse les deux régimes — fuseau intact à r = 3, effacé à r = 40. |
| métriques mortes | `mesureSauts` rendait cinq grandeurs dont quatre n'étaient jamais relues. Fonction supprimée ; tout ce que les sondes rendent est imprimé ou asséré. |
| `6c` vide pour le « D » | ses bouts sont à 120 px, hors d'une fenêtre de 67 : il n'entrait jamais dans le bloc et était vert quoi qu'il arrive. La table imprime maintenant, par forme, l'écart et le verdict « porteuse / hors sujet », et le cas assère qu'il reste **au moins deux porteuses**. |
| `6e` | mesurait un saut relatif d'encre qui explosait au démarrage (2 807 %, identique avant et après) : faux vert. Remplacé par le rayon du dernier point en % du nominal, hors des 20 premiers points, borné à 25 points de pourcentage. |
| `n >= 3` | à `n === 2` les deux tangentes sont le même segment, donc `cos === 1` par construction et `fAngle` ne dit plus rien. `fCourt` couvrait le cas, mais par deux détails internes de perfect-freehand que rien n'oblige à rester vrais. |
| cas 8 | recopiait un tiers du modèle à la main, dans le cas même qui expose la constante à Reda. La colonne « fuseau restant » est maintenant **interpolée entre deux témoins mesurés** (encre avec fuseau plein / sans fuseau) : aucune constante du modèle n'y est répétée. |

## La remarque structurelle de la garde, chiffrée

Les deux tangentes ne sont pas mesurées sur la même base. Celle d'ARRIVÉE porte
sur un échantillon (`pts[n−1] − pts[n−2]`), mais celle de DÉPART porte sur une
corde d'environ `size` px, parce que `getStrokePoints` saute les points tant que
la longueur parcourue n'atteint pas `size`. Sur un rond de rayon `R`, l'angle
sous-tendu par cette corde vaut `size / R`, donc :

> **cos ≈ cos(size / R)**

— soit 0,98 à R = 15 px, 0,999 à R = 110 px, mais **0,86 à R = 6 px**. Les
« cos 0,91 à 1,00 » du dossier dépendent donc de la TAILLE du geste : plus la
boucle est serrée, plus le cosinus baisse, et plus `fAngle` protège. C'est
conservateur dans le bon sens — un tout petit rond garde davantage son fuseau —
mais c'est un biais, pas une propriété voulue, et il est consigné ici plutôt que
découvert plus tard.

## Et une leçon d'instrument, hors code

**Ma veille de charge a menti.** Elle a annoncé « MACHINE CALME » en imprimant
sur la même ligne `load 215,85 110,53 100,10`. Cause : `LC_ALL=C` ne s'appliquait
qu'à la commande qui LIT la charge, pas à l'`awk` qui la COMPARE — resté en
locale française, il traitait « 410.58 » comme une chaîne et concluait
« 4 » < « 6 ». La condition a été refaite, et **vérifiée dans les trois sens
avant d'être armée** (cas calme, cas chargé, cas limite 5,99/5,99/6,01).

Ce qui a sauvé la mesure, c'est que la veille **imprimait la valeur qu'elle avait
lue**. Un témoin qui n'annonce que son verdict ne peut pas être pris en flagrant
délit.


---

# § 8 — LE COÛT, JOUÉ À FROID — et pourquoi le premier chiffre ne valait rien

Machine froide (load ~2 à 4, verrou matériel en main, un seul front en vie).

## Le fait qui a obligé à refaire l'instrument

Deux exécutions du MÊME code, à **quinze secondes d'écart**, ont rendu
« **> +3 %, rouge** » puis « **+0,5 %, vert** ». La première suivait un
`vite build` ; la seconde partait à froid. À un surcoût attendu de l'ordre du
bruit, **l'ordre des mesures pesait plus lourd que le sujet** : chronométrer
AVANT en entier puis APRÈS en entier attribue au code toute dérive de la machine
survenue entre les deux (thermique, cache, une tâche qui démarre).

## L'instrument corrigé

Le cas de coût alterne désormais A/B **à chaque ronde** (5 rondes) et retient la
**médiane** des rapports, jamais un tir unique. Une ronde polluée devient un
point aberrant écarté au lieu d'un verdict. Il imprime aussi la **dispersion**
des cinq rapports, pour qu'on voie le bruit au lieu de le deviner.

## Le résultat — six passes, trois exécutions

| passe | plume (à fuseau) | technique (sans fuseau) | pire médiane |
|---|---|---|---|
| 1 | +1,8 % | 0,0 % | 1,018 |
| 2 | +0,4 % | +1,3 % | 1,013 |
| 3 | **−0,9 %** | −0,2 % | 0,998 |
| 4 | **−0,4 %** | −0,0 % | 1,000 |
| 5 | −0,1 % | +0,2 % | 1,002 |
| 6 | **−0,0 %** | +0,3 % | 1,003 |

Dispersion intra-exécution des cinq rondes : de **−7,7 % à +3,7 %**.

**Conclusion honnête : le surcoût est SOUS le plancher de bruit de la machine.**
La moitié des passes le rendent négatif, ce qui est le signe qu'on mesure le
plancher et non le code. Le majorant tenu sur les six passes est **+1,8 %**, sur
un budget de frame de 8,33 ms à 120 Hz — et il est cohérent avec ce qu'avait
prédit la garde adverse : la version d'avant payait un `Math.hypot` à chaque
`buildProfile`, celle-ci ne paie ses trois racines que dans la fenêtre de
fermeture.

Le chiffre « +1,7 % » annoncé au § 6 avant la tempête est donc **retiré** : il
venait d'un tir unique, du même instrument que celui qui a produit le faux rouge.

## Le reste du bloc froid

- **`npm run build` complet** (tsc + vite) : vert, **2,99 s**. Jamais joué sur
  cette tranche jusqu'ici.
- **Le patch appliqué SEUL** sur un `2506a9a` neuf (`node_modules` par clone
  APFS, plus aucun symlink) : reproduit les deux blobs **au condensat exact** et
  le banc y rend **26 verts · 0 rouge · 0 non joué**.


---

# § 9 — REBASE SUR `3e87781`, ET CE QUE LES SEIZE BROSSES ONT RÉVÉLÉ

La tranche était bâtie sur `2506a9a`. Depuis, trois commits « Brosses » (B1, B2,
B3) et un « Consolidation » ont atterri. Rebase :

- `src/tessellate.ts` **intact en amont** — mon blob s'applique tel quel ;
- `package.json` en conflit (B2 y a ajouté `banc:brosses`) — hunk refait, une
  ligne ;
- `git apply --check` contre `3e87781` : **PASSE**.

## Ce que la prémisse P1 a confirmé, et ce qu'elle ne couvrait pas

P1 relit la table `BRUSHES` de `tools.ts` : elle est restée **verte**, et à
raison — B2 n'a pas touché aux quatre brosses d'origine, il en a **ajouté
douze**. Mais P1 ne regardait que les quatre qu'elle connaissait. Deux nouveautés
tombaient hors de sa portée, et toutes deux touchent directement le correctif
n°2 :

1. **six brosses naissent avec `defTaperTip ≠ 0`** (crayon sec 25 %, crayon gras
   35 %, fusain 40 %, bille 15 %, feutre 20 %, pinceau sec 15 %) — or mon fondu
   **compose** avec ce réglage ;
2. **des fuseaux bien plus longs**, donc des fenêtres de fermeture bien plus
   larges : la plume calligraphique ouvre **86 px** contre 24 px à la plume
   d'usine.

D'où un **cas 11** qui ne code aucune brosse en dur : il **parse** la table
`BRUSHES` à la source. Une brosse ajoutée demain y entre toute seule.

## Et il a immédiatement trouvé une régression de portée

Sur la plume calligraphique, un « P » se faisait rogner **22,6 %** de son fuseau
(`f = 0,774`). C'est exactement la crainte que la garde adverse avait formulée, et
la cause est exactement celle qu'elle avait diagnostiquée structurellement :

> les deux tangentes n'étaient pas comparables. Celle d'arrivée portait sur un
> échantillon, mais `getStrokePoints` saute les points tant que la longueur
> parcourue n'atteint pas `size` — celle de départ portait donc sur une corde
> d'environ `size` px. Le cosinus dépendait de la TAILLE DE BROSSE et du
> lissage, pas seulement de la forme.

Mesuré : sur ce « P », `cos` valait **0,087 sur le geste brut mais 0,290 sur la
ligne lissée** (taille 12, StreamLine 0,65), soit assez pour entrer dans la rampe.

**Correctif : les tangentes se lisent sur le geste BRUT, à un échantillon de
chaque côté** — la même correction que pour l'écart, pour la même raison,
découverte deux fois. La séparation devient franche et ne dépend plus d'aucun
réglage :

| | lettres à fût (P, B, D) | hachurage | boucles (r = 8 à 110) |
|---|---|---|---|
| `cos` brut, k = 1 | 0,087 à 0,098 | −1,000 | **0,746 à 0,966** |

La rampe existante [0,2 ; 0,6] passe au milieu, avec de la marge des deux côtés,
et la dépendance `cos ≈ cos(size/R)` que signalait la garde **disparaît**.

Résultat : **les seize brosses laissent l'écriture cursive intacte AU BIT**, la
calligraphique comprise (cas 11b), et la composition avec `taperTip` tient au bit
dans les deux sens — réglage de l'utilisateur rendu intact sur un trait ouvert,
fuseau effacé sur une boucle (cas 11c).

## Coût rejoué sous jeton sur le code final

Médianes de 5 rondes entrelacées, deux passes : **−0,8 % / +1,0 %** puis
**+0,1 % / +0,2 %** ; pire médiane **1,010**. Conforme aux six passes du § 8 :
le surcoût reste sous le plancher de bruit.

## Un manquement de protocole, signalé

Entre 21:13 et 21:15, j'ai enchaîné des lancements de banc **sans reprendre le
jeton**, alors que le front « b4 » le détenait depuis 21:13:09. Les 29 cas
géométriques sont déterministes et ne sont pas affectés ; en revanche le chiffre
de coût de ces runs a été **jeté**, et la mesure de b4 a pu être perturbée. Le
coût a été rejoué proprement, jeton en main, après sa libération.
