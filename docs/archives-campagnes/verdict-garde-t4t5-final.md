BLOQUANT: non

# Re-garde finale — T4v2 et T5v2 (`t5-avec-t4.patch` sur `22b69d1`)

| tranche | verdict |
|---|---|
| **T4v2 — le critère d'arc RETIRÉ** | **PASSE** (1 parqué chiffré) |
| **T5v2 — la condition de faisabilité PARTAGÉE** | **PASSE** (1 parqué chiffré) |

Worktree jetable `scratchpad/wt-f`, serveur Vite **5223** (fermé en partant).
**Jeton de mesure** : `uptime` relevé avant chaque mesure ; la charge 1 min est
restée entre **2,78 et 4,38** sur toutes les mesures retenues, et j'ai attendu
deux fois qu'elle redescende (une fois sous 6, une fois sous 4 avant les bancs
de coût). Les pics à 7,1 et 7,9 n'ont porté aucune mesure conservée.

## Transversal — vérifié

**Préfixes sains, les deux.** `t4.patch` seul : `tsc --noEmit` VERT + `npm run
build` VERT. Puis `t5.patch` par-dessus : VERT + VERT. Et le résultat séquentiel
est **identique octet pour octet** au patch combiné figé, sur les cinq fichiers
(`main.ts`, `transverse.ts`, `package.json`, les deux bancs) — donc
`t5-avec-t4.patch` n'est pas une troisième vérité.

**Bancs de coût aux bornes, charge tenue.** `cout-lasso` : 60,5 ms ≤ 100 et
67 ms ≤ 120. `cout-lame` : scan 10,6 ms ≤ 22, et surtout **non-régression AU
CHIFFRE sur les quatre gestes** (traits/morceaux/lamelles identiques) — T5 change
le PLAN, pas la géométrie de coupe. `banc:t3` 11 OK, cas 8 et 9 intacts.

---

## T4v2 — PASSE

### L'équivalence du refactor, vérifiée deux fois

`max(l)·sc > t ⟺ ∃ l·sc > t`. **Démontrée** : la multiplication par un `sc > 0`
est monotone en IEEE-754 (l'arrondi au plus proche préserve l'ordre), donc le max
commute avec elle. **Et mesurée** : 1 000 000 de tirages différentiels (listes de
1 à 5 largeurs, avec `0`, `NaN`, `±Infinity`, dénormaux `5e-324`, `1e308`, et des
`sc` de `0` à `1e308` dont `NaN` et `Infinity`) — **0 divergence**. Les deux cas
que le tirage aléatoire ne produit jamais sont éprouvés à part : **liste VIDE**
(`false = false`, comme le `prisMax = 0` d'avant) et **`sc` négatif** (`false =
false` — c'est la seule hypothèse qui casserait la monotonie, et elle est hors
domaine : `sc = camera.zoom / drawZoom`).

### Le sabotage rend EXACTEMENT 3 KO, et ce sont les trois qui portent la thèse

Critère d'arc de la v1 ré-armé dans `decoupeTransverseUtile` : **8 OK · 3 KO**,
et les trois sont
1. « la fente de 11 px COUPE et retire de l'encre » — `attente 0 · retirée −64 px` ;
2. « LE PALIER : de 11 à 26 px, l'image d'arrivée est LA MÊME » — les empreintes
   divergent (`5518fb7b` contre `b8d92e2c`) ;
3. « AUCUNE de ses décisions n'est un refus » — `5/6 visibles`.

Le banc encode donc bien la mesure qui a condamné le critère, et il rougit
exactement là où elle porte.

### Le message, et mon bloquant n°2 de la passe précédente : FERMÉ

Mesuré sur trois familles :
- **lasso qui rate tout** : `toast null · sélection 0 · anneau 0` — silence complet ;
- **fente de 10 px** (sous `mordLaLargeur`) : `toast null · sélection 0` — plus
  aucune affirmation de prise sur une sélection vide ;
- **`banc:t3` cas 9** (morsure au seul point d'embout) : refuse, `sélection 0`, muet.

La phrase « 1 trait pris entier » ne peut plus être dite sur une sélection vide :
son unique compteur ne vit plus que sur le chemin longitudinal, celui qui appelle
`tintSelected(s)`. Le commentaire de `rabattusInvisibles` grave la raison, avec
le chiffre de la mesure qui l'a trouvée.

### L'anneau enregistre bien chaque décision réelle

`décisions 2` sur chaque fente qui coupe (le pris et le reste), `6/6 visible:true`
sur le balayage, `0` quand `mordLaLargeur` refuse en amont, et `2` sur le **virage
serré (V à 90°)** — ce qui ferme au passage le parqué n°4 de ma passe précédente,
que je n'avais pas mesuré. Coût : un `gardeTraceTransverse` par ruban (un
`toFixed(3)`, anneau borné à 32) au relâché du lasso, jamais par frame ; `cout-lasso`
ne bouge pas.

### [PARQUÉ 4.a] — la phrase qui RESTE n'est pas plus exerçable que celle qui part

L'argument qui a supprimé le message transverse est écrit noir sur blanc : « une
phrase qu'on ne sait pas déclencher est une phrase qu'on ne sait pas tester : elle
part avec le mécanisme (leçon n°58) ». **Il s'applique aussi à celle qu'on garde.**
Je n'ai pas réussi à faire parler `rabattusInvisibles` : ~20 lassos sur trois
familles — queue laissée dehors balayée de 0,5 à 40 px (8 valeurs), lassos en U
laissant un trou de 4 à 24 px entre deux coupures (5 valeurs), lasso qui rate —
et `decoupeGarde()` rend `refuse: false` sur **toutes** ses décisions. Le message
n'est donc, sur mes mesures, jamais atteint. Ce n'est pas un défaut (une phrase
muette ne détruit rien) et le code dit déjà l'équivalent du garde transverse
(« il n'a pas été vu refuser — écrit plutôt que tu ») ; il manque la même
honnêteté sur le garde longitudinal et sur sa phrase.

---

## T5v2 — PASSE

### La délégation est bit-identique — c'est le point central, et il tient

**Démontré** : `planFaisable(p[0], p[1], f.stx, f.sty, f.rayon, f.pas)` se réduit,
après substitution, au corps mot pour mot de l'ancienne closure — même arbre
d'expression, même ordre des opérandes, même associativité (`(2·rayon)·sin` et
`(MARGE·pas)·cos`). JS n'a pas de précision étendue : à expression identique,
résultat identique par la sémantique du langage, pas par chance.

**Et mesuré** : 3 000 000 de tirages différentiels de l'ancienne closure contre
`planFaisable`, avec ±0, `NaN`, ±`Infinity`, dénormaux, `1e±308` et des échelles
de 1e−20 à 1e20 — **0 divergence**.

Le prédicat est bien invariant à la norme de la tangente, et `planDeLame` en
profite correctement : il passe `(bx−ax, by−ay)` ET `pas = hypot(bx−ax, by−ay)`,
donc `cos = pas·cos θ` et `sin = pas·sin θ`, et l'inégalité se réduit à
`2r·sin θ ≤ M·pas·cos θ` — **la même loi que celle du lasso**, pas une cousine.

### Ma table, rejouée avec MON instrument

`t5/a3-encre.mjs`, sur le build corrigé :

```
   θ° | taille | plan élu | encre AVANT | MANQUE | SURPLUS
    0 |     32 |     0.0° |       28064 |      0 |       0
   15 |     32 |   -15.0° |       28064 |     10 |       0
   30 |     32 |        — |       28064 |      0 |       0
   45 |     32 |        — |       28064 |      0 |       0
   60 |     32 |        — |       28064 |      0 |       0
   70 |     32 |        — |       28064 |      0 |       0
   75 |     32 |        — |       28064 |      0 |       0
   80 |     32 |        — |       28064 |      0 |       0
```

**Pire 10 px**, contre 427. Zéro SURPLUS partout. Le banc porte la même table
(9 cellules refusées à exactement 0, pire élu 10 px à t32/θ15°), et ses trois
cellules élues intermédiaires reproduisent les miennes au chiffre : t10/θ30°:3,
t10/θ45°:8, t20/θ30°:9.

### Les deux sabotages, rejoués

- **S2 · condition RETIRÉE** : ma table d'origine revient **case pour case** —
  `0 · 10 · 42 · 158 · 371 · 421 · 427 · 427`. Banc : **14 OK · 3 KO · 1 CP
  complaisante**, exactement l'annonce.
- **S1 · `planDeLame` neutralisé** : **12 OK · 5 KO · 2 CP complaisantes**,
  exactement l'annonce ; les cinq cas de plan tombent ensemble.

### La borne PAR COUPURE : MESURÉE (le parqué n°4 du rapport)

Rature en zigzag sur le trait épais, croisements comptés, même instrument :

| rature à 10 croisements | sans la condition | **avec la condition** |
|---|---|---|
| θ = 75° (rasant) | **3 396 px** | **49 px** |
| θ = 15° (pire angle ÉLU) | 156 px | **156 px** (identique — cet angle est accepté des deux côtés) |

Le rapport annonçait « ~4 270 → ~100 px, non mesuré ». La mesure dit **3 396 → 49**
à l'angle rasant : l'ordre de grandeur est le bon et le gain est meilleur
qu'annoncé (facteur 69). Mais le vrai pire cas d'une rature RÉELLE n'est pas à
l'angle rasant, il est à **θ = 15°, et il vaut 156 px** — pas ~100. C'est ce
chiffre-là qu'il faut inscrire, parce que c'est celui qu'un geste passe.

### [PARQUÉ 5.a] — « exactement 0 » vaut pour UNE lame droite, pas pour une rature

Le banc affirme, et mesure justement, que les cellules refusées rendent
**exactement 0**. Sur une RATURE au même angle refusé (θ=75°), le résidu est 0 à
1 et à 5 croisements, puis **49 px à 10 croisements — reproductible au pixel sur
deux exécutions**. Ce n'est pas une régression (c'était 3 396 sans la condition)
et ça reste deux ordres de grandeur sous le défaut, mais la phrase « exactement
zéro » ne se transporte pas des lames droites aux ratures, et le rapport ne le
dit pas. La piste, si quelqu'un la suit : c'est le régime où le tampon
`segLineIs` emprunte son insertion triée — que le code signale lui-même comme le
chemin le moins exercé.

---

## Prose (n°116/118)

Tous les chiffres des deux § SUITE ont été re-mesurés sur CE build et sont
**exacts** : le palier 11→26 px à 230 px et son empreinte `b8d92e2c`, le 60 px à
921, le 90 px à 1 821, la table θ×r au complet, les deux sabotages (14/3/1 et
12/5/2), le 11 OK et le 17 OK, les bornes de coût. **Aucun chiffre de tête
retrouvé.** Les deux endroits où le rapport annonce sans mesurer le disent
(« non mesuré tel quel »), et l'un des deux est désormais mesuré ci-dessus.
