BLOQUANT: non

# Garde — ZOOM PROFOND phase 1, T4 : seuils, hystérésis, `precisionEcran()`, HUD

Worktree `.../scratchpad/wt-t4z` = **`146b1a3`** + `p1t4.patch`. **Blobs vérifiés, les
trois** : patch `1da198ee` (790 l.) · `src/main.ts` `fc1ce350` · `src/debug.ts`
`4a07f800` · `bancs/banc-zoom-profond.mjs` `e4b8ace2` — identiques au §9 du rapport.
`git apply --reverse --check` **vert**. Témoin : `146b1a3` nu (port 5197), patché 5196.

**JETON DE MESURE.** `uptime` relevé avant chaque bloc : 1 min entre **2,07 et 4,12**,
5 min 3,0-3,7, 15 min 3,4-3,8. **Sous 6 partout.** Les mesures de temps sont donc
recevables — et j'en tire une conséquence désagréable, cf. §2.

**Reproduction intégrale** : `banc:zoom-profond` **51 OK · 0 KO · 5 CP** + auto-test T1
**5 OK · 1 CP**. `npm run build` **VERT**. Les quatre cas T4 rendent mot pour mot les
chaînes du rapport, y compris `23.842 px écran` désarmée et `— px écran (aucun trait vu)`.

**Rien ne bloque.** C'est une tranche qui s'est refusée deux fois par la mesure, et j'ai
refait les deux refus à la main : ils tiennent. Ce que je rends ci-dessous est **une
surestimation de titre** (§3) et cinq points parqués chiffrés.

---

## 1. Le retour d'`A_BAS` à la valeur T2 — NEUTRE, aucune miette

Les deux seuils sont désormais `nombreDUrl('loupeHaut', 8.4e5)` / `('loupeBas', 1.0e5)` :
**les défauts SONT les valeurs T2**, et je les ai relevées à l'exécution des deux côtés.

| | T4-zoom | `146b1a3` nu |
|---|---|---|
| seuils publiés | **840000 / 100000** | **840000 / 100000** |
| hystérésis | 8,4 | (non publiée) |
| `?seed=100000` empreinte image | **`86f81f85`** | **`86f81f85`** |
| `?seed=8000` | **`76a63554`** | **`76a63554`** |
| `?seed=100000&legacy=1` | **`17b220c9`** | **`17b220c9`** |

Empreinte FNV-1a de **toute** l'image exportée (1 280 × 800, alpha compris). Ce sont les
**mêmes trois empreintes** que celles que j'avais relevées contre `22b69d1` à la garde de
T2 : la chaîne `22b69d1` → loupe → T4-zoom est **pixel-stable** au zoom ordinaire.

Et le MÉCANISME, pas seulement l'image — même scène, même plongée, les deux serveurs :

| | T4-zoom | `146b1a3` nu |
|---|---|---|
| fond 10^6 | actifs 1 · retess 1 | actifs 1 · retess 1 |
| molette ×1,3, 20 A/R | Δretess **0** | Δretess **0** |
| saut ×10, 10 A/R | Δretess **20** | Δretess **20** |

**Identiques à l'unité.** La tentative ×84 n'a rien laissé derrière elle.

## 2. `poses`/`rendus` — le compteur voit ce que `retess` ne voyait pas

Garé AU SEUIL (zoom 10^3, là où l'aller-retour le traverse), 10 sauts ×10, mesuré chez moi
via `?loupeBas=` :

| bande | Δ`retess` | Δ`poses` | Δ`rendus` | travail réel |
|---|---|---|---|---|
| **×8,4 (gardée)** | 19 | 1 | 0 | **1** |
| ×84 (la proposition REFUSÉE) | 19 | 1 | 0 | **1** |
| **×1 (bande nulle)** | **0** | **10** | **10** | **20** |

Deux choses, et la seconde est le cœur de la tranche :
- **×8,4 et ×84 rendent EXACTEMENT le même travail** — le refus de la proposition est
  confirmé par une mesure indépendante de la sienne ;
- à bande nulle, **`retess` lit ZÉRO** pendant que le mécanisme prend et rend **20 fois**.
  L'ancien compteur aurait certifié le calme. La leçon n°33 au second degré est vérifiée
  au chiffre, et le banc dit la même chose sur sa géométrie (`nulle ×1 : 30 (prises 15,
  rendus 15)`).

**Coût par frame ordinaire — je ne peux PAS l'attribuer, et je le dis.** Deux exécutions
du MÊME build rendent **0,0194** puis **0,0233 ms/frame** (borne 0,5) ; l'écart entre deux
passes identiques (+20 %) dépasse celui que je chercherais à imputer (T2 mesurait 0,0167).
Ce qui est structurel et vérifiable par lecture : **un `aChamp`/`aRendu` de plus par trait
visible et par frame**, et **`aChamp` calculé DEUX FOIS** quand le mécanisme est armé (une
fois pour `aRen`, une fois pour le déclencheur trois lignes plus bas). [PARQUÉ]

## 3. `precisionEcran()` — LE POINT À CORRIGER : le titre dit plus que le cas ne mesure

Le cas s'intitule « **BORNE HAUTE — jamais optimiste** ». Sa propre sortie porte
**`armee false`** : il est mesuré **avec `?reancrage=0`**, c'est-à-dire du côté où la
loupe est ÉTEINTE. Dans ce régime tout est vrai — je l'ai rejoué, la sonde monte
2,4e-4 → 2,4e+4 px sur onze décades pendant que le bord tient, et l'ordre « la sonde crie
avant que le pixel ne cède » n'est jamais violé.

**ARMÉE, la borne publie EXACTEMENT `0,00e+0 px` de 10^5 à 10^11** — sept décades,
mesuré :

```
   zoom   | loupes | pireA      | borne publiée
   10^ 4  |   1    | 3.40e+6    | 2.03e-1 px
   10^ 5  |   1    | 0.00e+0    | 0.00e+0 px
    …     |   1    | 0.00e+0    | 0.00e+0 px
   10^11  |   1    | 0.00e+0    | 0.00e+0 px
```

Zéro n'est pas une borne haute d'une quantification non nulle : le terme que la formule
`pireA × 2⁻²⁴` omet est **l'étendue de l'encre dans la fenêtre**, soit au plus
`640 × 2⁻²⁴ = 3,8·10⁻⁵ px`. Quand la caméra tombe sur son point de grille (`pireA = 0` —
le cas NOMINAL de la plongée centrée, que j'avais déjà relevé à la garde de T2), ce terme
omis EST toute la borne.

**Pourquoi ce n'est pas bloquant, et je l'ai cherché** : la propriété que le cas ASSERTE
(l'ordre sonde-avant-pixel) n'est falsifiée nulle part où je peux aller — armée, le bord
tient jusqu'à la butée produit 10^11 pendant que la borne dit 0, donc le pixel ne cède
jamais « avant ». L'écart absolu est de **3,8·10⁻⁵ px, 26 000 fois sous le pixel**, et la
sonde n'est branchée sur RIEN. C'est un **titre à resserrer**, pas un défaut de calcul.

**La phrase que je propose** : « BORNE HAUTE du terme d'ANCRE — jamais optimiste sur
`|ancre − caméra|`, et aveugle à l'étendue de l'encre dans la fenêtre (plancher omis :
`demi-fenêtre × 2⁻²⁴`, soit 3,8·10⁻⁵ px, atteint dès que `pireA = 0`) ». Un terme de plus
la rendrait vraie au sens fort : `(pireA + viewW/2) × 2⁻²⁴`.

À noter au crédit de l'auteur : le doc-comment d'`aChamp` **dit déjà** « `A` est ici une
SOUS-ESTIMATION ». Le code est plus prudent que le titre du banc.

## 4. Le HUD — RAS, coût nul par construction

- `DebugOverlay.frame()` **sort à sa première ligne** si l'overlay est fermé
  (`if (!this.visible) return`), puis une seconde fois sous 200 ms. Aucune des chaînes de
  `formatLoupe` n'existe en usage normal. ✓
- Le ticker ne rappelle **jamais** `precisionEcran()` (qui alloue) : il passe
  `loupeErreurPx: loupePireA * 2 ** -24`, une multiplication sur une variable de module. ✓
- Les trois lectures sont exactes sur ce build :
  `1/24 active · pire écart 0 px écran (champ)` ·
  `DÉSARMÉE (?reancrage=0) · pire écart 23.842 px écran (champ)` ·
  `0/24 active · pire écart — px écran (aucun trait vu)`. ✓

## 5. Les deux instruments corrigés — les deux corrections sont justes

- **`panDirect`** : `camera.ts:207` fait `panBy(dxPx, dyPx)` — des **px ÉCRAN**, confirmé
  au source. L'ancien `panDirect(1 / zoom, 0)` valait 10⁻⁵ px au fond d'une plongée :
  le cas mesurait bien **l'absence de livelock d'une caméra immobile**. Corrigé en
  `panDirect(1, 0)`, le cas reste vert et prouve enfin ce qu'il annonce.
- **`recentrerParLeMonde`** : lit `s.wx0/wy0` (la bbox du DOCUMENT) et applique un `panY`.
  Il **POSITIONNE** ; la grandeur sous test reste lue par `mesurer`, l'instrument de
  pixel. Séparation vérifiée au source, conforme au doc-comment.

## 6. La prose — une réserve du rapport N'EST PAS au code

`grep` sur `debug.ts` et `main.ts` : **rien** ne documente la bizarrerie du §8.2 du
rapport (« la ligne dit `(champ)` quand le pire vaut exactement 0 »). Elle est réelle
(`pireSource` n'est mis à jour que sous `aRen > pireA`, donc jamais quand `pireA` reste à
0), **elle est atteignable** (je l'ai produite : `pireA = 0` sur sept décades) et **le
banc l'IMPRIME à chaque exécution** : `1/24 active · pire écart 0 px écran (champ)` —
« champ » alors qu'une loupe est active. Une réserve qui ne vit que dans le rapport meurt
avec lui. [PARQUÉ] — une ligne à côté de `const d = …` dans `formatLoupe`.

Tout le reste de la prose est exact, re-mesuré ici : les deux seuils, l'hystérésis 8,4
(= 840000/100000), les trois régimes de bande, les trois lectures de HUD, `retess = 0` au
zoom ordinaire, `pessimisme 3 décades`, `bord perdu à 10^8 / sonde > 1 px à 10^5`.

---

## [PARQUÉ] — une ligne, avec chiffre
1. Titre du cas « jamais optimiste » : mesuré `armee false` seulement ; armée, la borne
   publie **0,00 px sur sept décades** contre un plancher omis de **3,8·10⁻⁵ px**.
2. `(champ)` affiché quand une loupe est active et `pireA = 0` — réservé au rapport, pas
   au code ; le banc l'imprime à chaque passe.
3. `aChamp` calculé **deux fois** par trait visible et par frame quand le mécanisme est
   armé (`aRen` puis le déclencheur).
4. Coût de la boucle **non attribuable** : 0,0194 et 0,0233 ms/frame sur deux passes du
   même build, borne 0,5.
5. `recentrerParLeMonde` recentre sur `v[v.length - 1]` — le DERNIER trait, pas le trait
   de référence nommé ; exact dans le flux actuel du banc, fragile si un trait s'ajoute.
6. Réserves de l'auteur confirmées telles quelles : `precisionEcran()` branché sur rien
   (§8.3), troisième porte de query (§8.4), HUD non jugé au ressenti (§8.5), et la mesure
   manquante d'`A_HAUT` (où le bord d'un trait COURT cède réellement).

## CE QUE JE RECOMMANDE AVANT LE COMMIT
Rien qui l'arrête. Deux lignes de commentaire si tu veux les prendre au vol — le titre du
cas `precisionEcran` (§3) et la bizarrerie du `(champ)` (§6) —, sinon elles se rattrapent
dans la tranche qui branchera la sonde. **T4-zoom est committable en l'état**, et la
séquence T4-zoom puis T6 sur le même fichier n'a rien à craindre de ce diff : il est
neutre au pixel et au compteur contre `146b1a3`.
