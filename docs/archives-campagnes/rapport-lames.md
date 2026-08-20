# Les cinq petites lames de la rampe

Worktree jetable sur `d926bcf`. **Les cinq patchs s'appliquent dans l'ordre sur
`d926bcf`, `npx tsc --noEmit` et `npm run build` VERTS après chacun** (vérifié
dans un worktree neuf, patch par patch).

| lame | patch | banc | corrigé | sabotage = le code d'avant |
|---|---|---|---|---|
| 1 · butée de zoom (ratio) | `lame-1.patch` (521 l.) | `banc:clamp-zoom` **NEUF** | 12 OK · 2 CP | — (le banc EST la mesure) |
| 2 · verrou complet | `lame-2.patch` (426 l.) | `banc:verrou-gomme` **NEUF** | 10 OK · 2 CP | 8 OK · **2 KO** |
| 3 · QuickShape 1 000 ms | `lame-3.patch` (186 l.) | `banc:quickshape` | 10 OK · 2 CP | — |
| 4 · ⌘Z referme le chemin | `lame-4.patch` (107 l.) | `banc:gestes-interrompus` | 23 OK · 3 CP | cas 16/17 épinglés |
| 5 · lame droite ⌥ | `lame-5.patch` (328 l.) | `banc:lame-droite` **NEUF** | 6 OK · 2 CP | 5 OK · **1 KO** + 1 CP complaisante |

Non-régression des deux bancs de la grille PARTAGÉE : `banc:cout-lasso`
**6 OK** (57 ms ≤ 120, 51,8 ms ≤ 100) et `banc:cout-lame` **11 OK** (3,5 % de
discrimination, scan 5,8 ms).

---

## LAME 1 — la butée porte sur le RATIO

`camera.plafondZoom` (défaut `Infinity` = comportement d'avant) + `buteeZoom`.
`main.ts` l'écrit : `RATIO_MAX × maxDrawZoomDoc`, avec `RATIO_MAX = 1e11`.

**Le MAXIMUM des `drawZoom`, pas le minimum** : le plafond autorise le zoom tant
qu'il existe DE L'ENCRE que ce zoom rend proprement. Le minimum bornerait le
document par son encre la plus ancienne et interdirait de plonger dans ce qu'on
vient de tracer.

**Ce que le banc m'a fait corriger, deux fois** :
1. le plafond restait `Infinity` toute la session — `appliquerBase` ne tourne pas
   en mode `?seed=`, et le garde d'`addStroke` est faux pour un document tracé
   à ×1. Un état par défaut n'est pas un état posé : il faut l'ÉCRIRE ;
2. **ma prose annonçait « un document à 10^12 se zoome à 10^23 » — c'est FAUX**.
   `MAX_ZOOM = 1e15` reste une borne absolue et DOMINE dès que l'encre dépasse
   ×10^4. La butée réelle est `min(RATIO_MAX × maxDrawZoom, MAX_ZOOM)`, le banc
   l'assert explicitement, et le commentaire le dit avant tout le reste.

Concrètement : sur un document ordinaire la butée passe de 10^15 à **10^11**.
Sur un document déjà profond, `MAX_ZOOM` borne comme avant. Le jour où la phase 2
fera de `MAX_ZOOM` la bande stable d'un étage, la sémantique de ratio jouera
d'elle-même.

**L'annonce** : un toast « Zoom maximal atteint pour ce dessin (×10^11) », une
fois par arrivée au mur, ré-armé après une redescente d'un facteur 2.

## LAME 2 — le verrou dans les DEUX branches

`estVerrouille` écarté dans les deux portées d'`eraseAt` (calque actif et tous
les calques). Banc à deux moitiés : le verrouillé survit, le libre meurt — et la
contre-preuve décisive DÉVERROUILLE puis repasse la MÊME gomme, prouvant que la
survie est le verrou et non une visée ratée.

**Le commentaire de `pileSousPointe` devient vrai tel quel — vérifié aux trois
sites.** Il annonce « le MÊME hit-test que la gomme au trait, jamais une seconde
vérité de visée » : c'était vrai du HIT-TEST et faux de la PORTÉE (le clic et
l'Automatic écartaient déjà les verrouillés, la gomme non). Les trois portent
maintenant la même règle.

**Ce qui reste ouvert, et c'est dit dans le code** : la gomme PIXEL ne passe pas
par `eraseAt` — elle pose un trait `erase` qui écrit une profondeur, et rien
dans ce mécanisme ne sait lire un `objLock` (leçon n°52). Le verrou de CALQUE la
couvre par l'autre bout (`refuseCalqueVerrouille`). C'est `objLock` + gomme pixel
qui reste, et ce serait un autre chantier.

## LAME 3 — QuickShape à 1 000 ms, sourcé

`QS_MAINTIEN_MS` 550 → 1 000, avec la source en commentaire (décision Reda du
2026-08-19, ressenti Procreate ~1 s). `QS_IMMOBILE_PX` reste non sourcée et le
dit toujours.

**DEUX bancs encodaient 550, pas un** (leçon n°116) : `banc:quickshape`
(`MAINTIEN_MS` 750) et `banc:gestes-interrompus` (`MAINTIEN_MS` 900, dont les
cas 18/19 sont tombés sur leur PRÉMISSE). Les deux marges sont conservées à
l'identique, exprimées sur le nouveau chiffre (×1,36 et ×1,64).

**Effet non prévu, mesuré : la lame RÉTRÉCIT D1 sans le fermer.** `lastInputT`
se ré-arme tous les `QS_IMMOBILE_PX` = 3 px, donc une dérive échappe à
QuickShape tant que 3 px prennent moins que le seuil :

    vitesse critique = 3 px / QS_MAINTIEN_MS →  5,45 px/s à 550 ms,  3,00 px/s à 1 000 ms

Le cas 2 de `banc:quickshape`, qui épinglait D1 à 4 px/s, est devenu 2a (« ne
cristallise PLUS ») et 2b (« sous 3 px/s, cristallise ENCORE »). Sa propre prose
avait prévu qu'il serait réécrit ; il l'a été, des deux côtés de la nouvelle
frontière.

## LAME 4 — ⌘Z abandonne le chemin ouvert

`abandonnerCheminOuvert()`, appelée par les DEUX portes qui dépilent
(`shellHooks.onUndo`/`onRedo` — barre, QuickMenu, taps 2 et 3 doigts — et le ⌘Z
du clavier), APRÈS les verrous de geste : un dépilage refusé n'abandonne rien.

**Ce n'est pas `fermerChemin`** : celui-là est le GESTE de fermeture et il toaste
« Sélection fermée — N traits », ce qui sur un ⌘Z serait un mensonge. On
abandonne, on ne ferme pas.

Les cas 16 et 17 passent d'ÉPINGLÉS à assertés : `chemin: null` au lieu de
`chemin: 49`.

## LAME 5 — la lame droite ⌥ : supercover DDA

`grilleAretes` suit chaque arête cellule par cellule (Amanatides & Woo) au lieu
de marquer sa BBOX PLEINE. Le résultat est un sous-ensemble strict de la bbox :
le sens d'erreur est le même, il y en a beaucoup moins. **Filet** : si la marche
n'atteint pas sa cellule d'arrivée dans son budget, on retombe sur la bbox
pleine — perdre un croisement rendrait la lame silencieusement partielle, en
marquer trop ne coûte que du temps.

**Mesuré, sur une lame droite DIAGONALE traversant une grille de 64 traits :**

| | payants / candidats |
|---|---|
| avant (bbox pleine) | **64/64 = 100 %** |
| après (DDA) | **8/64 = 12,5 %** |

⚠️ **Ma première géométrie de banc était fausse** : une lame droite HORIZONTALE
a une bbox de hauteur nulle, le pré-filtre fait déjà tout le travail, et le banc
mesurait 100 % sur un correctif qui marchait. C'est la bbox d'une lame OBLIQUE
qui est grande — c'est là que le défaut vit, et c'est là que le banc le prend.

`banc:cout-lame` ne pouvait pas le voir : ses lames sont TRACÉES (201 sommets),
donc à arêtes courtes. Le défaut n'existe qu'à deux sommets.

---

## Trois détails de protocole que les bancs m'ont appris

1. **`tools.ts` câble ses boutons sur `pointerdown`, pas sur `click`** : un
   `el.click()` de banc ne déclenche rien, et le banc mesure alors l'état qu'il
   n'a pas posé (la portée de gomme restait « actif »).
2. **Re-taper l'outil ACTIF ouvre son popover** (geste Procreate), et le popover
   COUVRE le canvas — un `choisirOutil` de trop et le geste suivant ne va plus au
   dessin.
3. **`⌥ + posé` est la PIPETTE** : une lame droite se fait en tenant ⌥ pendant le
   GLISSEMENT, pas au posé. Tenu au posé, la lame ne commence jamais.
