BLOQUANT: oui

# Garde — ZOOM PROFOND phase 1, T2 : LA LOUPE

Worktree `.../scratchpad/wt-t2` = `22b69d1` + `p1t2.patch`. **Blobs vérifiés, les trois** :
patch `6af7d170` (1 278 l.) · `src/main.ts` `b517eb0b` · `src/types.ts` `1151ceea` ·
`bancs/banc-zoom-profond.mjs` `30d4e499`. Témoin : `wt-head` (22b69d1 nu, port 5197) —
relancé, il servait. Serveur du patch : **5196**. Scripts : `.../scratchpad/t2/`.

**JETON DE MESURE.** `uptime` relevé avant chaque bloc : 1 min entre **2,1 et 4,0**
(5 min 6,5→49, 15 min 27→70 — la machine sortait du pic). Toutes les mesures ci-dessous
sont **structurelles** (bits, positions, compteurs, géométrie) donc insensibles à la
charge. **Je n'ai PAS fait d'A/B de temps de frame** : l'historique de charge le rendrait
du bruit, et je le dis plutôt que de publier un chiffre que je ne défendrais pas.

**Reproduction intégrale de l'annonce, sur mon arbre** : `banc:zoom-profond`
**45 OK · 0 KO · 5 CP** + auto-test T1 **5 OK · 1 CP**. Table du régime direct :
`y−CY = −0,064` avec `σ = 0,000` à **tous** les paliers de 10^0 à 10^10, `pan40 = 40,00`,
`pan1 = 1,00`. `E_bord = 10^10` dans les **quatre** régimes, `E_pan1 = 10^12` en direct,
legacy 10^10 contre direct 10^10. **Rien à redire à un seul chiffre du §1.**

---

## LE BLOQUANT — deux phrases fausses dans le MÊME commentaire, celui qui « tue la boucle »

`src/main.ts`, doc de `ancreGrille` (`P = round(cam/g) × g`), les trois propriétés
annoncées comme celles « qui tuent la boucle » :

**(1) « le pas est DYADIQUE : … et la grille fine est un sous-ensemble de la
grossière »** — **c'est l'inverse.** Les points de la grille GROSSIÈRE (pas `2g`) sont
tous des points de la FINE (pas `g`) ; l'inclusion réciproque est fausse. Vérifié
numériquement : `grossière ⊂ fine = true`, `fine ⊂ grossière = false`.

La conséquence porte : l'argument « pas d'oscillation de `P` autour d'une frontière »
n'est symétrique que si l'inclusion l'est. Avec la vraie inclusion, franchir la
frontière **en zoomant** laisse `P` inchangé (le point grossier est déjà un point fin),
et la franchir **en dézoomant** peut déplacer `P` de `g/2`. La propriété existe, elle est
utile, mais elle est **asymétrique** — et le texte la décrit comme symétrique en
inversant le fait qui la fonde.

**(2) « `|P − cam| ≤ g` par construction, donc `A ≤ 2 × largeur de fenêtre` juste après
ré-ancrage — **six ordres de grandeur sous le seuil d'entrée** »** — la dérivation ne
donne pas six ordres :

| zoom | `g·zoom` (la borne écrite) | seuil `8,4e5` | ordres |
|---|---|---|---|
| 10^4 | 2 500 px écran | 8,4·10^5 | **2,53** |
| 10^6 | 1 953 px écran | 8,4·10^5 | **2,63** |
| 10^10 | 2 384 px écran | 8,4·10^5 | **2,55** |

Les « six ordres » sont vrais du `pireA` **MESURÉ** (0,7232 px écran au dernier palier du
banc → 6,07 ordres), pas de la borne écrite deux lignes plus haut. La phrase enchaîne une
borne lâche à une conclusion qui n'en découle pas.

**Ce que ça ne remet PAS en cause** : le mécanisme est sain et je l'ai mesuré. Sur une
plongée 10^1 → 10^11 puis retour, la loupe se pose **une fois** (à 3,2·10^3) et se rend
**une fois** (à 10^2) ; `retess` monte de **23 sur 36 changements de zoom**, soit ~1-2 par
palier — **jamais par frame**. Aucun battement, aucun livelock. C'est le texte qu'il faut
refaire, pas le code : deux phrases, zéro ligne exécutable.

---

## 1. La Map de module — RAS, les quatre sorties tiennent

`ancresLoupe` est une `Map` FORTE : une clé oubliée retiendrait le `StrokeRec` **et** son
ancre. Joué au navigateur, trait sous loupe active à 10^5 :

| geste | loupes | ids | traits vivants |
|---|---|---|---|
| plongée | 1 | `[1]` | 2 |
| **⌘Z (annule l'ajout)** | **0** | `[]` | 1 |
| ⌘⇧Z (rétablit) | 1 | `[1]` | 2 |
| **rechargement du document** | **0** | `[]` | 1 |
| **Suppr pendant que la loupe existe** | **0** | `[]` | 0 |

Aucune ancre ne survit à son trait. La case « suppression » de la liste n°49 est confirmée
au geste, et le ⌘Z d'un `add` passe bien par `removeStroke`.

### LES VIGNETTES — la case ⚠️ ouverte du §7 : je l'ai prise, et elle ne coûte rien au pixel

Le mécanisme est réel : `updateThumbs` cadre sur `sc.chunks.contentBounds()`, et
`poserLoupe` sort le trait du champ. Mesuré, même scène, A/B contre `?reancrage=0` :

| étape | `contentBounds` (unités monde) — ce diff | témoin |
|---|---|---|
| ×1 | **6,64e2 × 1,84e2** | 6,64e2 × 1,84e2 |
| au fond 10^5 | **null** | 6,64e2 × 1,84e2 |
| + un trait neuf au fond | **2,04e-3 × 1,14e-3** | 6,64e2 × 1,84e2 |
| retour ×1 | **6,64e2 × 1,84e2** | 6,64e2 × 1,84e2 |

Le cadrage se trompe donc d'un facteur **3·10^5** pendant la plongée, et **guérit seul**
au retour. Avec capture forcée, `updateThumbs` ne capture RIEN au fond (branche `!box`,
`isEmpty` faux → la dernière bonne vignette est gardée : c'est la leçon n°43, déjà écrite
là).

**Mais au PIXEL, sur le panneau réel, sans rien forcer (ni `lastThumbAt`, ni
`interimPose`), les deux colonnes sont IDENTIQUES à chaque étape** :

| étape | ce diff | témoin `?reancrage=0` |
|---|---|---|
| ×1 | 1 018 / 5 280 px (19,3 %) | **1 018 / 5 280 (19,3 %)** |
| au fond 10^5 | 5 280 / 5 280 (100 %) | **5 280 / 5 280 (100 %)** |
| + trait neuf au fond | 5 280 / 5 280 (100 %) | **5 280 / 5 280 (100 %)** |
| retour ×1 | 1 018 / 5 280 (19,3 %) | **1 018 / 5 280 (19,3 %)** |

La saturation à 100 % en plongée est **antérieure à la tranche** (le témoin la fait
aussi). **T2 ne change pas un pixel de ce que Reda voit dans le panneau.** La case ⚠️ du
rapport est donc fermée par la mesure, et ce qui reste est interne. **[PARQUÉ]**

## 2. Le déclencheur — coût nul au zoom ordinaire, aucun battement

- **Zoom ordinaire** : le cas dédié rend **0,0167 ms/frame** sur 180 frames (borne 0,5),
  et la sonde rend `retess = 0`, `actifs = 0` après le balayage ×1 → ×10. La loupe ne se
  pose pas dans la plage ordinaire, mesuré et pas déduit.
- **Battement** : seuils relevés à l'exécution — **haut 840 000 px écran, bas 100 000**.
  Balayage par demi-décades 10^1 → 10^11 puis retour : `actifs` fait **0→1 une fois**
  (à 3,16·10^3) et **1→0 une fois** (à 10^2). `retess` : +2 par décade en descente, +1 en
  remontée, **23 au total**. Aucun régime de battement d'ici T4.
- **Boucle de fond n°33** : `pireA` mesuré entre **0,57 et 1,34 px écran** sur 40 pas de
  pan à 10^6, **sans tendance** et avec `retess` inchangé — l'ancre ne vieillit pas et le
  pan ne re-tessèle pas.

## 3. Les trois pièges — rejoués, conformes au chiffre

| piège | annoncé | mesuré chez moi |
|---|---|---|
| **A · grain** | 0 / 10 000 | **0/10 000 points différents** (grain 1, loupes 1 contre 0) |
| **B · gomme pixel** | 0 px sous la gomme | **hors gomme 120 px · sous la gomme 0 px**, loupes 2 après plongée |
| **C · plafond** | 24 + le dit | **31 traits en faisceau · 24 loupes · `plafondAtteint` true** |

## 4. La grille dyadique — voir le bloquant ; le comportement, lui, est sain
Mon instrument de bord n'a pas su lire la frontière (trait saturant la vue, puis caméra
recalée à chaque frame : je le dis plutôt que de publier une colonne de zéros comme une
mesure). Ce qui répond à la question est l'oracle de l'auteur, reproduit ici : `y−CY`
**constant à −0,064 px avec σ = 0,000 sur onze paliers** — si l'ancre sautait sans se
compenser, c'est exactement là que ça se verrait. **Aucun saut.**

## 5. Neutralité — RAS, vérifiée avec MON instrument
Empreinte FNV-1a de **toute** l'image exportée (1 280 × 800, `exportPixel`, canal alpha
compris), même document, deux serveurs :

| document | T2 (5196) | `22b69d1` nu (5197) | |
|---|---|---|---|
| `?seed=100000` | `86f81f85` | `86f81f85` | **identique** |
| `?seed=8000` | `76a63554` | `76a63554` | **identique** |
| `?seed=100000&legacy=1` | `17b220c9` | `17b220c9` | **identique** |

(Mes empreintes diffèrent de celles du rapport parce que ma fonction de hachage n'est pas
la sienne — c'est l'ÉGALITÉ des deux colonnes qui compte, et elle est là.)
`reancrage().actifs = 0` aux trois.

Bancs qui traversent `main.ts` : `plans-coupe` **19/0** · `t3` **11/0** ·
`gomme-ordre` **5/0** · `cout-lame` **11/0** · `cout-lasso` **6/0** ·
**`gestes` 23/0** · **`paume` 16/0** (les deux que le rapport ne listait pas).
`npm run build` **VERT**.

## 6. La prose — deux fausses (le bloquant), tout le reste vrai
Re-mesuré sur ce build : les quatre `E_bord`, les deux `E_pan1`, le `−0,064` sur onze
paliers, `pan40`/`pan1`, les trois pièges, `retess = 0` au zoom ordinaire, les deux
seuils (8,4e5 / 1,0e5) et le plafond (24) — **tous exacts**. Le rapport ne surestime rien
et signale ses propres réserves avant qu'on les trouve ; le §9.3 (butée produit 10^11)
explique honnêtement pourquoi `E_bord` sature à 10^10.

---

## [PARQUÉ] — une ligne, avec chiffre
1. Vignettes : `contentBounds` faux d'un facteur **3·10^5** pendant la plongée (null, puis
   2,04e-3 × 1,14e-3), **guérit au retour**, **0 pixel de différence** pour l'utilisateur.
2. `LOUPE_A_HAUT` cite « le rapport 8,4 … 0,05 px d'erreur à l'entrée, 0,006 à la
   sortie » : 8,4e5 × 2⁻²⁴ = **0,050 px** et 1,0e5 × 2⁻²⁴ = **0,0060 px** — exact.
3. **Collision de nom** : `loupe` désigne DEUX choses sans rapport dans `main.ts` — la
   pipette (`loupeEl`, `loupeArmee`, `loupeX/Y`, ~30 identifiants préexistants) et le
   ré-ancrage de T2 (`poserLoupe`, `retirerLoupes`, `ancresLoupe`). `retirerLoupes()` et
   `loupeReset()` sont à une lettre d'être confondus.
4. Sortie HORS ÉCRAN toujours non testée (réserve n°2 de l'auteur) : je n'y suis pas
   arrivé non plus — le pan est borné au fond de la plongée, comme il l'écrit.
5. `pireA` vaut **0** dans ma plongée centrée (la caméra reste sur son point de grille),
   contre 1,0·10² dans la sienne : deux géométries, deux chiffres, aucune contradiction.
6. Pas d'A/B de temps de frame : charge 5 min entre 6,5 et 49 pendant la fenêtre de
   mesure. La borne du banc (0,0167 ms sur 180 frames) reste la meilleure preuve de coût.

## POUR LEVER LE BLOCAGE
Deux phrases de `ancreGrille`, zéro ligne exécutable :
- **(1)** « la grille **grossière** est un sous-ensemble de la **fine** » — et dire que la
  propriété est donc **asymétrique** : franchir la frontière en zoomant ne déplace pas
  `P`, la franchir en dézoomant peut le déplacer de `g/2` ;
- **(2)** remplacer « donc six ordres sous le seuil » par ce que la borne donne
  (**2,5 ordres**, `g·zoom ≈ 2 000 à 2 500 px écran` contre un seuil de 8,4·10^5), et citer
  séparément le `pireA` **mesuré** (0,72 px écran, soit 6,07 ordres) — les deux sont vrais,
  ils ne se déduisent pas l'un de l'autre.

Une fois ces deux phrases justes, je n'ai rien d'autre contre ce patch : c'est la tranche
la mieux mesurée que j'aie gardée de la campagne.
