# Enquête — « les parasites à 10^12,9 sont-ils réparés ? »

> Agent `enquete-parasites`, 2026-08-21, 22:30 → 23:20. **Lecture seule** : aucune
> ligne de `src/` touchée, aucun commit, dépôt principal intact (worktree jetable
> `wt-enquete-parasites` créé depuis `66a8039` puis retiré ; serveur sur 5332,
> jamais 5173 ; jeton pris et rendu à chaque bloc, verrou d'autrui jamais cassé).
> Mesures : Chrome headless 1200×800, `?seed=1`, instrument = **export**
> (`__encre.exporter` + `exportPixel`, le chemin du bouton), idle 68-92 %.

---

## 0. La réponse en cinq lignes

1. **Oui, réparés** — et ils l'étaient DÉJÀ dans le build que Reda fait tourner.
   `90102b7` (21/08 13:49) est POSTÉRIEUR à `e0fec4b` (T3, clip au visible,
   20/08 02:39) : sa page contient toute la phase 1 (loupe + grille + clip).
2. Au cœur d'un gribouillis sur deux calques, l'encre couvre **100,00 %** de la
   vue à 10^11, 10^12, **7,1e12**, 10^13, 10^14, 10^15. Le constat n°22 mesurait
   63,6 % à 10^11,4 et **0 %** dès 10^11,8.
3. Le BORD d'un trait ancien (800 px de dessin) reste **droit et complet à tous
   les paliers jusqu'à 10^15** : 200/200 colonnes vivantes, MAD 0,000, σ 0,000.
4. **La molette ne peut pas mener Reda à 7,1e12** sur un document tracé à ×1 :
   elle bute à 1,000e11 (mesuré). Il y est arrivé par un REPÈRE (qui contourne la
   butée) ou parce que son document contient de l'encre tracée à drawZoom ≥ 71.
5. **La piste qui reste pour son document réel n'est pas la précision des
   arêtes : c'est le PLAFOND DE 24 LOUPES.** Avec 41 traits visibles au même
   point, `plafondAtteint` passe à vrai dès 10^6 et l'erreur d'écran publiée par
   le moteur monte à **2,5·10⁸ px à 7,1e12** (contre 5,7·10⁻⁴ px à 6 traits).

---

## 1. Volet 1 — la chaîne de rendu, au code de HEAD

Pour un trait ancien (`nd = 0`, `drawZoom ≈ 1`) à camZoom 7,1e12 :

- `refreshVisible` (main.ts:3135) parcourt `noeudsActifs()`, **racine comprise**
  même quand la caméra est descendue d'un étage (à 7,1e12 elle l'est : `E = 32`
  ⇒ bascule à 2³² = 4,3e9, zoom local ≈ 1 653).
- `aChamp` (main.ts:2842) = `max|origine − camera.vue| × vueZoom` avec
  `poserVue(0)` : la pose est recomposée en unités de RACINE, donc `A ≫ A_HAUT
  = 8,4e5` ⇒ le trait sort du champ et **prend sa loupe**.
- `poserLoupe` tessèle avec `originShift = P` (point de grille dyadique, ≤ 1
  écran de la caméra) et `fenetre` = 16 écrans ; couronnes et quads sont clippés
  **en f64** avant qu'aucune coordonnée n'entre dans un `Float32Array`.
- `layoutStroke` pose le mesh à `worldToScreen(P)` avec `scale = zoom/drawZoom`.

Les trois sites de quantification du dossier (§1.3) après T3 :

| site | magnitude | erreur écran à 7,1e12 |
|---|---|---|
| S1 translation | A ≤ ~2 écrans | ~1,4·10⁻⁴ px |
| S2 sommets f32 | bornée par la fenêtre (16 × 1200 / R) | ~1,1·10⁻³ px, **indépendante du zoom** |
| f64 intermédiaire du tessellateur | ordre de L (longueur du trait, px de dessin) | prédiction : `L × 2⁻⁵³ × R` |

**La prédiction du volet 1 a été RÉFUTÉE par la mesure** (§3) : sur un bord droit
recentré, la dispersion reste nulle jusqu'à 10^15. L'erreur f64 sur des grandeurs
d'ordre L est COMMUNE aux sommets voisins (même rayon, même normale) : elle
déplace en bloc, et un déplacement en bloc n'est pas un parasite.

**Quatre chemins où le n°22 pur peut revenir**, lus au code :
`s.thicknessLocked` exclut du déclencheur (main.ts:3280) ; `LOUPE_MAX = 24`
(main.ts:1722) ; tout le bloc est sous `if (!farMode)` ; une loupe dont la
fenêtre est vide est légitimement invisible.

**La butée, au code** : `plafondZoom = RATIO_MAX(1e11) × maxDrawZoomDoc`
(main.ts:4784). `zoomAt` l'applique au zoom TOTAL (camera.ts:829-833) ; les
setters `zoom`/`tzoom` ne l'appliquent PAS (camera.ts:322-337), et `allerA` d'un
repère passe par eux (main.ts:19714-19741).

---

## 2. Volet 2 — la structure : le protocole du constat n°22

Instrument final : **différence avec le même document VIDE**, à la même caméra
(le protocole d'attribution du constat n°23). Deux instruments antérieurs ont été
jetés en cours de route, et c'est écrit ici parce que ça compte :

- viser `wy0` (bbox monde, marge de rayon comprise) place la fenêtre à 4 unités
  monde du contour, soit 4·10^12 px écran au palier : 0/200 colonnes, `vus = 0` ;
- classer les couleurs en absolu est faux en **thème sombre** : le papier rendu a
  la couleur de l'encre par défaut (#1c1c1e) pendant que
  `stack.background.color` annonce #f7f5f0. Le témoin l'a dit : à dix largeurs
  d'écran de toute encre, l'instrument rendait encore « 100 % d'encre ».

Document : 7 traits, **2 calques, composite `true`**, tracés à drawZoom 1.
Plongée par téléportation au centre du gribouillis.

| palier | pixels différant du document vide | loupes | vus | precisionEcran |
|---|---|---|---|---|
| ×1 | **9,73 %** (témoin : l'instrument discrimine) | 0 | 6 | 3,8e-5 px |
| ×10^3 | 100,00 % | 0 | 6 | 3,8e-2 px |
| ×10^6 → ×10^12 | **100,00 %** | 6 | 6 | 5,7e-4 px |
| **×7,1e12** | **100,00 %** | 6 | 6 | 5,7e-4 px |
| ×10^13 → ×10^15 | **100,00 %** | 6 | 6 | 5,7e-4 px |

À comparer au CONSTAT N°22 : 100 % jusqu'à 10^11,2 · **63,6 % à 10^11,4** ·
**0 % de 10^11,8 à 10^15**.

---

## 3. Volet 2 — le bord : l'instrument fidèle

Trait droit horizontal, 800 px de dessin, pression 0,9, posé après un pan de
(777, 333) px pour l'éloigner de l'ancre de sa cellule. Le bord supérieur est
CHASSÉ (mesure → recentrage → palier suivant), lecture par export.

| palier | encre | colonnes vivantes | y du bord | MAD | σ brut |
|---|---|---|---|---|---|
| ×10^0 | 13,3 % | 200/200 | 399,936 | 0,000 | 0,000 |
| ×10^1 → ×10^10 | 50 % | 200/200 | 399,936 | 0,000 | 0,000 |
| ×10^11 | 49,8 % | 200/200 | 400,311 | 0,000 | 0,000 |
| ×10^12 | 50 % | 200/200 | 399,936 | 0,000 | 0,000 |
| **×7,1e12** | **50 %** | **200/200** | **399,936** | **0,000** | **0,000** |
| ×10^13 | 50 % | 200/200 | 399,936 | 0,000 | 0,000 |
| ×10^14 | 50 % | 200/200 | 399,500 | 0,000 | 0,000 |
| ×10^15 | 50 % | 200/200 | 399,936 | 0,000 | 0,000 |

Un second trait, COURT (100 px de dessin), perd son bord à partir de ×10^10 —
**mais c'est l'instrument, pas le moteur** : son bord ONDULE réellement (σ ≈ 1,9
px d'écran, constant à travers les paliers, donc géométrique et non numérique),
et l'ondulation finit par sortir de la fenêtre de chasse. Vérifié à part : au
même endroit, l'encre est toujours là. Ce rouge-là n'est PAS un défaut du moteur.

---

## 4. Le contraste demandé : le NEUF au même palier

Né sur place à 7,1e12 / 10^13 / 10^14 (la levée, `66a8039`) :

| palier | nœud du trait | drawZoom local | colonnes | σ |
|---|---|---|---|---|
| ×7,1e12 | **nd 1** (caméra nd 1, étage 1) | 1,653e3 | 200/200 | 0,000 |
| ×10^13 | nd 1 | 2,328e3 | 200/200 | 0,000 |
| ×10^14 | nd 1 | 2,328e4 | 200/200 | 0,000 |

La levée fait bien naître dans le nœud du regard, et le neuf est net. **Mais le
contraste attendu — « le neuf net pendant que l'ancien est dégradé » — n'a pas
lieu : l'ancien est net aussi.**

---

## 5. La découverte : le plafond de 24 loupes

Même protocole, document de **41 traits** en étoile passant tous par le centre
(+ 1 trait sur un second calque) — c'est-à-dire une vue où beaucoup de traits
sont candidats en même temps, comme sur un gribouillis dense.

| palier | couverture | loupes | vus | `precisionEcran().erreurPx` |
|---|---|---|---|---|
| ×1 | 19,76 % | 0 | 41 | 3,5e-5 px |
| ×10^3 | 100 % | 0 | 41 | 3,5e-2 px |
| ×10^6 | 100 % | **24 PLAFOND** | 41 | **35 px** |
| ×10^9 | 100 % | 24 PLAFOND | 41 | 3,5e4 px |
| ×10^11 | 100 % | 24 PLAFOND | 41 | 3,5e6 px |
| **×7,1e12** | 100 % | **24 PLAFOND** | 41 | **2,5e8 px** |
| ×10^15 | 100 % | 24 PLAFOND | 41 | 3,5e10 px |

**17 traits sur 41 ne sont pas ré-ancrés du tout**, et la sonde de précision du
moteur — celle qui est écrite pour ça — annonce une erreur de 2,5·10⁸ px à la
profondeur exacte du repère de Reda. Le commentaire qui dimensionne `LOUPE_MAX`
(main.ts:1717) dit son hypothèse : « à ratio ≥ 10^5 les traits qui recouvrent le
point se comptent sur une main, mesuré : 30 traits dans la vue à 10^0 sur
`?seed=8000`, 0 dès 10^1 hors zone d'encre ». **41 traits qui se croisent
suffisent à la faire tomber** — et un gribouillis dense EST un faisceau de traits
qui se croisent.

Ce que je n'ai PAS prouvé : que ces 17 traits produisent visuellement les bandes
de Reda. Ma métrique de couverture SATURE (les 24 sous loupe couvrent le cœur),
et isoler visuellement un trait privé de loupe demande un instrument que je n'ai
pas construit. C'est la mesure suivante à faire, et elle est courte.

---

## 6. Ce que ça veut dire pour plan-t4

- La tranche des **arêtes exactes** vise le bord au-delà de 10^13. Sur mes
  mesures, le bord d'un trait isolé tient déjà à 10^15 avec MAD 0,000 : le gain
  attendu n'est pas là où le verdict T3 le plaçait (« bord tenu à 10^13 »), ou
  bien il ne se voit pas sur cet oracle.
- Le levier qui manque pour le document RÉEL de Reda est **`LOUPE_MAX` et/ou
  l'ordre de priorité des candidats** (aujourd'hui l'ordre de la requête
  quadtree, sans préférence pour ce qui est sous les yeux).
- Un second défaut, indépendant et facile à corriger : **un repère franchit la
  butée** (`allerA` écrit les setters, qui n'appliquent aucun plafond), et le
  premier cran de molette qui suit ramène brutalement à la butée.

---

## 7. Les sondes, pour rejouer

Au scratchpad : `sonde-parasites.mjs` (tables cœur/bord/neuf),
`sonde-parasites2.mjs` (chasse au bord, deux longueurs), `sonde-parasites3.mjs`
(attribution sur un trait), `sonde-parasites6.mjs` (**la bonne** : différence
avec le document vide), `sonde-parasites7.mjs` (plafond, 41 traits) ; blocs
`bloc*-enquete-parasites.sh` (jeton, charge, serveur 5332, trap de libération) ;
sorties `mesure-parasites*.txt` et captures `sorties-enquete/`.

---

# ADDENDUM — L'A/B DE LA FRONTIÈRE DE BASCULE (2^32), demandé après le constat neuf

> Constat neuf de Reda : deux repères dans SON document, « encre noir normal » à
> ×4,735e8 (sain) et « bug 2 » à ×4,2108e9 — juste sous 2³² = 4 294 967 296, la
> frontière où la caméra descend d'un étage. Symptôme : en zoomant dans de
> l'encre noire PLEINE, le fond du canevas apparaît.
> Hypothèse à trancher : RÉGRESSION de la phase 2 (T2b-2) à cette frontière.

## Verdict : PAS DE RÉGRESSION. Et le symptôme n'est pas reproduit.

**Cinq montages × deux arbres (66a8039 et 90102b7) = dix tables. Toutes rendent
100,00 % d'encre à tous les paliers.** Instrument : différence pixel avec le
MÊME document vide sur la MÊME trajectoire (le classement absolu est inutilisable
en thème sombre — le papier rendu a la couleur de l'encre). Zoom par
`zoomAtDirect` (les setters appellent `racine()` et annuleraient la bascule).
Les deux arbres joués l'un après l'autre sous le même jeton, même fenêtre de
charge, un seul serveur et un seul Chrome à la fois.

| montage | ce qu'il ajoute | résultat (les deux arbres) |
|---|---|---|
| A · près | pâté plein, caméra à l'origine | 100 % de 1e8 à 1e11 |
| B · loin | pâté à 3 600 unités de l'origine ⇒ **rebasage réel** | 100 % |
| C · dense | 60 traits croisés ⇒ **plafond de 24 saturé** | 100 % |
| D · multi-échelles | drawZoom 1 · 71 · 1e4 superposés | 100 % |
| E · téléportation | arrivée d'un coup sur ses 2 repères, mesure frame par frame | 100 % dès la 1ʳᵉ frame |

Paliers joués : 1e8 · 4,735e8 · 1e9 · 2e9 · 3e9 · 4,20e9 · 4,25e9 · 4,29e9 ·
**2³²** · 4,35e9 · 5e9 · 1e10 · 3e10 · 1e11. La bascule est bien OBSERVÉE :
`nd` passe 0→1 à ×4,295e9 et le compteur monte 1…6 en montant à 1e11.

## Ce que l'A/B a montré d'autre

1. **T2b-2 a AMÉLIORÉ la précision publiée, de huit ordres.** À la bascule,
   `precisionEcran().erreurPx` vaut 5,8·10⁻⁴ px sur HEAD contre 9,8·10⁴ px sur
   90102b7 ; à 1e11, 1,9·10⁻³ px contre 2,3·10⁶ px (le témoin croît
   proportionnellement au zoom — terme d'étendue non borné).
2. **La dette A3 est CONFIRMÉE par la mesure** : au cas B, `retessFenetre` saute
   de 0 à **4** exactement au palier où le rebasage se produit (camX 3,00e3 → 0,
   produit 3,0e11 → 0), et reste à 4 ensuite ; il vaut 0 dans tous les autres
   cas. La garde de couverture force donc bien des re-tessellations après un
   rebasage, faute d'avoir vu sa fenêtre décalée. Dans ce sens-là c'est bénin
   (du travail en trop) ; le sens dangereux (la garde affirme couvrir) n'a pas
   été observé.
3. **Le plafond de 24 mord dès qu'il y a du monde** : 25 traits vus suffisent
   (cas E), et l'erreur publiée monte à 2,6·10⁸ px à 7,1e12 — sans que la
   couverture bouge, parce que les 24 sous loupe couvrent le cœur.

## Ce qui n'est PAS couvert, et qui est la suite

- **Je mesure en Chrome HEADLESS ; Reda voit son symptôme sur son GPU.** Si la
  cause est le rastériseur (triangles immenses, guard-band du pilote), le
  headless peut y être insensible. C'est la limite la plus sérieuse de tout ce
  rapport.
- Son document est **chargé depuis IndexedDB** ; les miens sont tracés dans la
  session. Le chargement recrée les chunks et recalcule la butée.
- Non joués : calques à opacité/fusion/masque, traits de gomme, `?legacy=1`,
  traits à épaisseur verrouillée.
- Pour aller plus loin il faut **son document** (export `.encre`) ou une mesure
  dans SON navigateur. Sans ça, je ne peux qu'écarter des hypothèses.
