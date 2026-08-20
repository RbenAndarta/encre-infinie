BLOQUANT: oui

# Garde adverse — tranche « le plan de coupe est l'ARÊTE DU LASSO » (v2)

Worktree : `.../scratchpad/wt-garete` = `fdb8dd7` + `arete-v2.patch` (appliqué proprement,
3 fichiers), `node_modules` lié. Témoin **TANGENTE** = le MÊME arbre avec `planFrontiere`
saboté à `return undefined` — c'est-à-dire l'état de `fdb8dd7`, mesuré sur MON build,
des deux côtés, avec le MÊME instrument (rastérisation 4 sous-pixels de la géométrie de
production transpilée par esbuild ; scripts dans `.../scratchpad/garete/`).

Reproduction de l'annonce : `banc:plans-coupe` rend bien **17 OK · 0 KO · 2 CP**.

⚠️ **L'ARBRE DE TRAVAIL A BOUGÉ PENDANT L'AUDIT, et ce verdict ne le juge PAS.** Le dépôt
principal est passé à `091a423` et porte maintenant une version DIFFÉRENTE de la tranche
(`src/transverse.ts` +417 lignes contre +296 au patch figé, `bancs/banc-plans-coupe.mjs`
+304 contre +236, fichiers modifiés à 04:18 — après le gel de 03:40). J'ai audité le
**patch figé** comme demandé, sur `fdb8dd7`, dans MON worktree. Rien de ce qui suit ne
dit ce que fait la version de 04:18 ; il faut la re-geler et rejouer T11/T12 dessus.

Serveurs laissés en vie : **5196** = patch figé · **5197** = `fdb8dd7` nu (pour re-mesure
des deux côtés au même instrument).

---

## B3 — BLOQUANT. « Même plan des deux côtés » n'est PAS obtenu par construction,
## et l'écart est 30 fois PIRE que sous `fdb8dd7`

Géométrie : arc `Rc = 1500` sur 300 px — **11,5° d'arc au total, un trait ordinaire à
peine courbe** — rayon 20, bande de lasso à 63° (pente 2), 3 rubans exactement
(avant · pris · après), prémisse pleine.

|  | plan du `pris`.fin | plan du `reste-après`.début | écart |
|---|---|---|---|
| **ce diff (arête)** | **−22,13°** | **+6,18°** | **28,3°** |
| `fdb8dd7` (tangente) | +7,13° | +6,18° | **0,95°** |

Mécanisme, tracé à l'exécution (sonde posée en tête de `planFrontiere`, les quatre
appels de ce découpage) :

```
#0 ja=-1 jb=0
#1 ja=0  jb=-1
#2 ja=-1 jb=-1   <<< AUCUNE ARÊTE : repli sur la TANGENTE   (reste-après.début)
#3 ja=2  jb=-1                                              (pris.fin)
```

Les deux côtés de LA MÊME coupure : l'un élit l'arête 2, l'autre n'a aucune arête et
retombe sur la tangente. La construction « les deux frontières sont faites par LA MÊME
ARÊTE » ne tient pas : le côté qui retombe n'est pas apparié au côté qui élit.

C'est le §7.8 du rapport (« un morceau sur cinq n'a pas de frontière bissectée »)
qui revient par la porte de derrière. Le rapport le déclare « conservateur, il rend ce
que HEAD rendait » — vrai CÔTÉ PAR CÔTÉ, faux pour la COUPURE : sous HEAD les deux
côtés retombaient sur la même grandeur continue (0,95° d'écart) ; ici l'un monte à
l'arête et l'autre reste à la tangente, donc l'écart passe à 28,3°. **La régression est
créée par ce diff.**

Balayage : `Rc × longueur × s0 × pente × r`, garde stricte « exactement 3 rubans » —
**338 configurations concluantes, 20 violent `SIN_MAX = 0,01`**. La famille
`Rc = 1500 / pente 2 / r 20` (8 cases) est celle où l'arête est PIRE que la tangente
(28,3° contre 1,0°). Les familles `Rc = 200` (71,3°) et `Rc = 300 / pente 6 / r 60`
(7,1° contre 7,9°) sont à égalité ou meilleures — elles ne sont pas le sujet.

### Deux phrases FAUSSES dans le code (leçon n°116/118), toutes deux load-bearing
- `src/transverse.ts`, doc de `RubanTransverse.dirStart` : « L'INVARIANT … **EST TENU** —
  mais PAS par la construction qui a été écrite ici deux fois ». Mesuré faux.
- `src/transverse.ts`, doc de `planFrontiere` : « **EST OBTENU PAR CONSTRUCTION** … Le pris
  naît quand elle atteint un bord, le reste meurt quand elle atteint l'autre ; entre les
  deux, c'est elle qui borne les deux intervalles ». Mesuré faux (`#2 ja=-1 jb=-1`).

C'est le troisième commentaire d'affilée à cet endroit qui affirme cet invariant ; les
deux précédents avaient été démolis par une revue. Celui-ci l'est aussi.

---

### Le balayage qui tranche : 41 lassos À MAIN LEVÉE, garde stricte (3 rubans, 2 coupures)

Trait r = 60 incliné de 3°, lassos fermés de 48 à 88 sommets (ondulation 2-10 % —
un lasso doux, pas une étoile). Écart d'angle entre `dirEnd[k]` et `dirStart[k+1]`,
rubans triés le long du trait — l'appariement du cas 16 du banc, aucun voisinage inventé.

|  | écart moyen entre les deux côtés d'une coupure | pire |
|---|---|---|
| **ce diff (arête)** | **33,3°** | **69,3°** |
| `fdb8dd7` (tangente) | **0,00°** | **0,0°** |

**41 / 41** — l'arête désapparie plus que la tangente dans TOUS les cas concluants.
Sans la garde stricte (155 lassos, tous les découpages) : 43,8° de moyenne, pire 87,1°,
**155 / 155**.

---

## B3bis — BLOQUANT. Le désappariement DÉTRUIT DE L'ENCRE, et systématiquement

Le désappariement n'est pas cosmétique : quand les deux côtés d'une coupure se rabotent
selon deux droites différentes, le coin entre les deux droites n'appartient à AUCUN
morceau. Rendu (`garete/manque-arete.png`, rouge = pixels du parent que la réunion des
morceaux ne couvre plus) : des ENCOCHES sur la silhouette du trait, aux coupures.

Balayage 160 lassos à main levée (lasso DOUX), même instrument des deux côtés :

| | ENCRE DÉTRUITE (px²), total sur le balayage | cas pires | cas meilleurs |
|---|---|---|---|
| arête vs tangente | **+4 467** | **128** | **0** |

- pire cas : **133,3 px² contre 18,8 px²** (×7,1) — seed 113, 3 rubans, plans arête
  `r[—/−6,7] P[5,5/1,1] r[−14,4/—]` contre `3,0` partout sous la tangente ;
- second balayage (lasso plus ondulé) : **+3 595 px², 100 pires, 0 meilleur**, pire
  408,4 contre 134,9 px² (×3,0).

**Zéro cas meilleur sur 288 lassos.** Ce n'est pas du bruit de rastérisation, c'est un
sens.

Ce que le gain vaut sur le MÊME balayage : le débord hors du lasso passe de 448 325 à
428 954 px², soit **4,3 % de mieux** — pas les −69 % du rapport, qui sont mesurés sur UNE
bande à 81°, pas sur un lasso à main levée.

### Une troisième phrase FAUSSE dans le code
`src/transverse.ts`, doc de `planFrontiere` : « à aucun angle l'arête ne détruit plus
d'encre que la tangente **au-delà du bruit de rastérisation**, et le débord hors du lasso
lui est inférieur ou égal **partout** ». Les deux moitiés sont fausses hors de la bande
du balayage de l'auteur : 128 cas sur 160 détruisent plus (jusqu'à ×7), et 44 cas sur 160
débordent plus. C'est la justification ÉCRITE du retrait de `PLAN_COS_MIN` — la leçon
n°113 (« un plateau observé sur un axe n'est pas un plateau ») est invoquée dans la phrase
même qui la viole : le balayage RAYON × ANGLE ne fait varier qu'UNE bande droite à quatre
sommets, jamais la FORME du lasso.

---

## B2 — l'élection PAR BORNE tient. Pas de bloquant.

Balayage du coin rejoué (trait r = 60, lasso en V, pointe descendue de +2r à −2r au pas
de r/3, demi-angle 20° / 50° / 70°) : **aucun ruban ne reçoit une arête étrangère**, et
la régression des 100° de la v1 ne se reproduit à aucune position. Le pire écart de
MANQUE contre la tangente sur tout le balayage est **+4,5 px²** (α = 20°, pointe à
y = −60). Le régime « deux arêtes candidates » n'a effectivement jamais décidé.

Un détail non signalé par le rapport, sans conséquence mesurée : à α = 50° et 70° le plan
élu n'est PAS l'arête (±37° / ±43° au lieu de ±50° / ±70°) — c'est le repli. La colonne
arête y est identique à la colonne tangente au px² près. Même mécanisme qu'au B3 :
`planFrontiere` rend `undefined` bien plus souvent que le commentaire ne le laisse croire.

---

## B1 — le seuil retiré : un défaut RÉEL mais étroit. [PARQUÉ]

L'axe manquant du balayage RAYON × ANGLE : la **FORME** du lasso. Le balayage de l'auteur
ne fait varier qu'UNE bande à quatre sommets ; il ne contient aucune arête qui LONGE le
trait DANS sa largeur en étant la SEULE borne de l'intervalle.

Géométrie qui l'expose (trait horizontal r = 60, lasso x ∈ [200, 400], bord bas partant de
y = −50, DANS la largeur, et montant de `a` degrés) :

| a° | plan élu | MANQUE arête | MANQUE tangente |
|---|---|---|---|
| 0,5 | −89,5° | **900,1 px²** | 9,2 px² |
| 2 | −88,0° | **592,3 px²** | 8,9 px² |
| 10 | −80,0° | **556,9 px²** | 47,4 px² |

Le plan élu est à ~90° de la tangente : le plan de coupe devient PARALLÈLE au trait et
rase le ruban sur toute sa longueur. `PLAN_COS_MIN` refusait exactement cette arête.

**Pourquoi je le PARQUE et ne le bloque pas** : il faut que les deux bouts du lasso soient
à moins de **0,15°** de la perpendiculaire au trait (falaise mesurée : à e = 0,2° l'arête
transverse reprend la main et l'écart retombe à 0). Le marquee rectangulaire du produit
(`main.ts:4554`, `[ax,ay, bx,ay, bx,by, ax,by]`) satisfait la moitié de la condition, mais
son bord long est alors EXACTEMENT parallèle au trait, donc `|cos| = 0` exactement, donc
non élu — vérifié : rect axé + ellipse sur trait incliné de 0° à 2°, **aucune destruction**
(MANQUE arête ≤ tangente dans les 28 cases).

---

## Cas 6 (`banc:coupe-biais`) — le vert est HONNÊTE. Pas de bloquant.

Sabotage joué sur cet arbre (`planFrontiere` → `return undefined`, le reste intact) :

| | cas 1 | cas 6 | total |
|---|---|---|---|
| `fdb8dd7` nu (port 5197) | 10,71 % KO | **−2,30 pt** KO | 10 OK · 2 KO |
| ce diff | 4,50 % KO | **−1,34 pt** OK | 11 OK · 1 KO |
| ce diff + sabotage A | **10,71 %** KO | **−2,30 pt** KO | 10 OK · 2 KO |

Le sabotage rend le chiffre d'avant **au centième**. Le cas 6 suit bien `planFrontiere`,
il n'est pas devenu complaisant. L'explication de l'auteur tient, et son signalement au
§7.3 est correct : c'est un arbitrage de Reda qui redevient sans objet, à lui de trancher.

---

## Chemin pointeur→pixel — RAS.

- `banc:cout-lasso`, mesuré des DEUX côtés sur MON build, machine identiquement chargée :
  **`selectByLasso` 70,2 ms (patch) contre 70,7 ms (`fdb8dd7`)** ; plus longue tâche
  **80 ms contre 81 ms**. Bornes 100 / 120. Le diff n'ajoute pas de coût mesurable —
  cohérent avec l'absence d'index spatial (la v1 parquée coûtait +0,038 à +0,11 ms/trait).
- Allocations : `planFrontiere` alloue UN tuple `[nx, ny]` par FRONTIÈRE (par coupure),
  jamais par point ; `segJs`, `ivBissJ`, `ivBiss2J` sont des tampons module réutilisés ;
  `complementIv` reçoit `null, null` depuis la boucle par point. Rien par événement pointer.
- `planFrontiere` n'est atteignable que depuis `rubansDepuisSections`, au RELÂCHÉ.
- **Neutralité du trait ordinaire** : `src/tessellate.ts` privé de ses commentaires est
  **IDENTIQUE à `fdb8dd7`** (vérifié mécaniquement ici), `src/main.ts` n'est pas touché.
  `segPolyCrossings` est bien appelé aussi par le chemin LONGITUDINAL (`main.ts:4795`) :
  il y écrit `segJs` en plus, personne ne l'y lit, et les indices 0..n−1 sont toujours
  réécrits par l'appel qui les consomme — pas de tampon périmé.
- **Chemin longitudinal** : `banc:coupe-biais` cas 3 = 0 px en trop · 0 px manquant.
- `banc:t3` 11 OK · `banc:cout-lame` 11 OK · `banc:gomme-ordre` 5 OK · `npm run build` VERT.
  Toute la table du §5 du rapport se reproduit.

---

## La prose (leçons n°116/118)

**Une phrase FAUSSE de plus, et elle contredit le rapport du diff lui-même** —
`bancs/banc-plans-coupe.mjs`, doc du cas 15 :

> ⚠️ CE CAS EST **LE SEUL** QUI TOMBE SI `planFrontiere` REDEVIENT LA TANGENTE.

Sabotage A joué : **15 OK · 2 KO — le cas 15 ET le cas 16 tombent.** Le §6 du rapport de
l'auteur dit d'ailleurs exactement cela (« ce qui tombe : cas 15 et cas 16 »). Le
commentaire du code dit le contraire de son propre rapport. La seconde moitié de la
phrase (« les cas 1 à 14 restent tous VERTS ») est vraie, vérifiée.

**Ce qui est VRAI, re-mesuré ici, phrase par phrase** :
- cas 9, table `tangente 47,5 / 197,0` et `arête 126,75 / 163,0` px² : **exact** (sabotage
  A rend 197,0 et 47,5 ; l'arbre sain rend 163,0 et 126,75).
- cas 9, « il survit au sabotage A, à 70,4 % » : **exact au dixième**.
- cas 9, borne 75 % entre 65 % et 100 % : l'état mesuré est **65,4 %** ; les 100 % du
  sabotage `QUAD_LAISSE = 0` sont vrais par construction (le témoin EST `TQ`).
- cas 16, « Rc = 80 sur 500 px … un TOUR COMPLET » : 358°, **exact**. « Rc = 300 sur
  400 px (76° d'arc) » : 76,4°, **exact**. « treize fois la tolérance » : 7,9°/0,573°
  = 13,8×, **exact** — mais la phrase dit « ~7,6° » là où le sabotage mesure 7,9° à
  l'entrée et **12,7° à la sortie**. Écart sans conséquence sur la conclusion. [PARQUÉ]
- `segJs`, « le sabotage a été joué … et `banc:plans-coupe` reste vert » : **exact**,
  rejoué ici, **17 OK · 0 KO**. La réserve est honnêtement écrite là où il faut.
- rapport §5, `banc:coupe-biais` AVANT = 10 OK · 2 KO : **exact**, mesuré sur `fdb8dd7` nu.

---

## [PARQUÉ] — une ligne, avec chiffre

1. B1 : arête LONGEANT la largeur, bouts du lasso à moins de 0,15° de la perpendiculaire —
   **900 px² détruits contre 9** ; non atteignable par le marquee du produit.
2. Le repli `bissRes.fa = a / fb = b` (§7.8 du rapport) touche **1 frontière sur 4** sur la
   géométrie `Rc = 1500` (trace : `#2 ja=-1 jb=-1` sur 4 appels) — antérieur au diff, mais
   c'est lui qui casse B3 depuis que l'autre côté élit une arête.
3. Sabotage E (désynchro `segJs`/`segTs` dans l'insertion triée) : **17 OK, rien ne tombe**.
   Rejoué ici, confirmé non couvert.
4. Cas 16, « ~7,6° » là où la mesure rend 7,9° / 12,7°.
5. `banc-coupe-biais.mjs` cas 6 cite « HEAD 1a979f4 » — un commit qui n'est PAS la base de
   cette tranche (`fdb8dd7`). Antérieur au diff, mais la phrase vieillit mal.
6. À α = 50° / 70° du balayage du coin, le plan élu est le REPLI, pas l'arête — la colonne
   arête y est identique à la tangente au px² près.

---

## CE QUE JE DEMANDE POUR LEVER LE BLOCAGE

Le mécanisme est identifié et local : **une coupure dont UN SEUL côté trouve une arête doit
retomber sur la tangente DES DEUX CÔTÉS**, sinon l'invariant que `netCut` exige n'existe
pas. Deux voies, au choix de l'auteur :
- apparier les deux frontières d'une même coupure et n'élire l'arête que si les DEUX bornes
  la portent (le côté qui n'a rien impose la tangente à l'autre) ;
- ou refermer d'abord le repli du §7.8 pour que `ja/jb` soit renseigné des deux côtés.

Et **un cas de banc qui balaie la FORME du lasso**, pas seulement l'angle d'une bande :
le cas 16 seul, sur UNE géométrie, laisse passer 41/41 des lassos à main levée testés ici.

