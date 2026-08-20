# T2a — la plomberie des nœuds, neutre au bit

Base `78dfc74`. Worktree `wt-zoom-t0-t2`. Témoin relevé sur l'arbre NU `78dfc74`
(`src` propre, horodaté), mis à l'abri **hors worktree**.

## Ce que la tranche fait, en trois lignes

Tout site du moteur qui touche un **champ de chunks** ou un **index spatial**
dit désormais **de quel nœud il parle**. `s.nd` existe au modèle, les champs et
les index sont indexés par (calque, nœud), et `camera.vue(nd)` rend la caméra
dans les unités d'un nœud. **Aucun trait ne naît hors racine** : `nd` vaut 0
partout, et tout le câblage est donc exercé sur son chemin neutre.

## Fichiers

| fichier | ce qui change |
|---|---|
| `types.ts` | `StrokeRec.nd?: number` — absent ⇒ 0 (n°80) |
| `camera.ts` | `vue(nd)` : la caméra vue depuis un nœud |
| `chunkfield.ts` | `layout/maintain/pickRebake` prennent une `VueCamera` **structurelle** — et le fichier **n'importe plus `Camera` du tout** |
| `layers.ts` | champ par (calque, nœud) ; `fieldFor(layerId, nd = 0)` ; `champs(sc)` unique ; rejeu qui éteint/rallume les champs de nœud |
| `main.ts` | index par nœud (`indexFor`), mutations routées, **19 sites `fieldFor` routés sur 19**, lot de recoloration clé par (calque, nœud) |

## Les deux refus NOMMÉS

- **`index.shift` reste la racine seulement.** Le rebasage d'origine flottante
  translate le monde de la RACINE ; appliquer `(dx, dy)` aux coordonnées d'un
  autre nœud les déplacerait de 2³² fois le bon vecteur. Ce qui doit bouger pour
  un nœud, c'est son `(ox, oy)` dans la table — le « rebasage par nœud » que le
  refus de `camera.rebaseIfNeeded` nommait déjà en T1. **Boucler ici sur tous
  les index aurait l'air juste et serait faux.**
- **`index.clear` efface tout**, table des index comprise : un index de nœud
  survivant rangerait les traits d'un fichier importé dans le repère de
  l'ancien document.

## Le re-scoping annoncé (et non fait en silence)

`layoutStroke` et `refreshVisible` — deux des trois sites de rendu — **ne sont
pas convertis**, et c'est délibéré :

1. `layoutStroke` tourne **par trait monté et par frame**. Y appeler
   `camera.vue(nd)` serait une **allocation dans le chemin pointeur→pixel** —
   le 5ᵉ défaut de T1, tout juste corrigé. L'éviter demande un cache de vues
   par frame, dont l'invalidation ne se décide qu'en sachant quels nœuds sont
   actifs : machinerie T2b.
2. Ces deux sites sont **déjà justes** pour tout trait de racine, quel que soit
   l'étage de la caméra, parce que `worldToScreenX` compose jusqu'à la racine.
3. Les convertir maintenant, ce serait écrire soit cette allocation, soit une
   **branche que rien n'exercerait** (n°58).

## La doctrine des branches écrites d'avance

Les cinq parcours de champs, le rejeu, la table d'index : tout est écrit
**pendant que les maps sont vides**. C'est la classe n°49 prise à l'envers — on
liste les branches AVANT que l'état n'existe, parce qu'une branche ajoutée
quand l'état arrive est une branche qu'on oublie.

## Mesures

| banc | résultat | idle |
|---|---|---|
| **banc étage — LE NEUTRE contre témoin `78dfc74`** | **33 OK · 0 KO · 2 CP** — direct 99 · composite 99 · legacy 99 · farMode 30, **0 écart** | 51 % |
| t3 | 11 OK · 0 KO · 3 CP | 59 % |
| visee | 10 OK · 0 KO · 2 CP | 51 % |
| clamp-zoom | 12 OK · 0 KO · 2 CP | 67 % |
| zoom-profond | 48 OK · **3 KO** (sous charge 30) | 50 % |

Les 3 KO de zoom-profond sont en cours d'attribution par un **A/B nu contre
patché, même banc, un seul verrou, même fenêtre de charge**. Deux d'entre eux
sont le motif farMode déjà identifié (prémisse de régime qui ne s'engage pas,
sentinel `-1`) ; le troisième porte sur `precisionEcran`, l'instrument du
constat n°23.

## L'attribution des 3 KO — A/B décisif

Le **même banc**, sur l'arbre **NU `78dfc74`** puis sur l'arbre **PATCHÉ**, sous
**un seul verrou** et dans la même fenêtre :

| | nu 78dfc74 (idle 62 %) | patché T2a (idle 83 %) |
|---|---|---|
| `banc:zoom-profond` | **50 OK · 1 KO** | **50 OK · 1 KO** |
| le KO | `precisionEcran` — bord perdu à 10², sonde > 1 px à 10⁵, pessimisme −3 décades | **identique, aux mêmes chiffres** |

Deux conclusions, chacune mesurée :

1. **les 2 KO farMode ont disparu à froid** — encore le motif de la prémisse de
   régime qui ne s'engage pas sous charge (sentinel `-1`). Ils étaient
   irrecevables, pas rouges ;
2. **le KO `precisionEcran` est ANTÉRIEUR à la tranche** — même cas, mêmes
   chiffres des deux côtés. C'est l'instrument du constat n°23, et il est
   précisément l'objet du commit `9a77d30` d'enq-zoom23 (« la sonde apprend le
   terme qui la rendait aveugle : l'ÉTENDUE »), arrivé depuis.

**T2a n'introduit aucun rouge.**

## Gel

`t2a.patch` · 927 l. · `sha256 429369f72fd44237d18a422f210f79c2c5e289ae3b7c40facb0ff3236898f00a`
Blobs : `t2a-blobs/` (7 fichiers). `tsc --noEmit` exit 0.
**S'applique tel quel sur `9a77d30`** (le HEAD du moment) — aucun rebase.

---

# T2b — le rendu par nœud et les six surfaces de persistance

Base **`559904d`** (T2a committée). `t2b.patch` · 1 083 l. ·
`sha256 7cf662c77bdc34fa18ff1ed53c0086999517f8bc3996143205290bcff47342f6` ·
blobs `t2b-blobs/` (11 fichiers) · `tsc --noEmit` exit 0.

## Ce que la tranche fait

- **`poserVue(nd)` / `bornesVue(nd, marginPx)` — sans allocation.** Le périmètre
  prévoyait un **cache de vues par frame** : je ne l'ai pas écrit. Un cache
  exige une invalidation, donc un état à remettre à zéro par douze écrivains de
  pose et à chaque frame (classe n°49) pour économiser quelques flops.
  `poserVue` recalcule et **ne peut donc pas être périmée**. Le cas courant —
  dessiner là où l'on regarde — ne fait aucun parcours : trois recopies.
- **`layoutStroke`** projette par la vue du nœud du trait, avec la MÊME
  expression que `worldToScreenX` opérande pour opérande.
- **`refreshVisible`** boucle sur les **nœuds actifs** (chaîne caméra → racine) :
  bornes par nœud, seuil de taille par nœud (`BASE_MIN_PX / zoom DU NŒUD`),
  densité `farMode` sommée, quad raffiné pour le nœud de la caméra et `null`
  ailleurs — **plus de candidats, jamais moins**.
- **Le démontage n'est pas un mécanisme** : un nœud qu'aucune requête ne visite
  laisse ses traits avec une `epoch` périmée, et la passe existante les enlève.
- **`nd` OBLIGATOIRE à la création**, sans défaut : `0` clouerait à la racine un
  trait tracé profond, `camera.node` donnerait le nœud du REGARD à un morceau
  dérivé. Le typecheck a énuméré les 13 sites.
- **Les six surfaces de persistance**, avec relecture défensive, et la table des
  nœuds écrite **dans la même transaction que les traits**.

## Le bug que le banc a trouvé

Le cas de relecture défensive a rendu :

```
TypeError: Cannot read properties of null (reading 'id')
```

`charger` faisait `e as Partial<Noeud>` puis testait `typeof n.id` — ce qui
**lève sur une entrée `null`**, au milieu du chargement du document. Autrement
dit : **un document qui ne s'ouvre plus**. Et `null as Partial<Noeud>` passe le
typecheck sans broncher. Corrigé par un garde `e === null || typeof e !== 'object'`
en tête.

C'est l'argument pour lequel la relecture défensive méritait un auto-test plutôt
qu'un commentaire : la phrase « relecture défensive » était fausse, et seule une
entrée volontairement mauvaise pouvait le dire.

## Mesures (idle 82-84 %)

| banc | résultat |
|---|---|
| **banc étage** | **35 OK · 0 KO · 2 CP** |
| ├ NEUTRE contre témoin `78dfc74` | **327 comparaisons · 0 écart** |
| └ relecture défensive | 10 refus, 2 acceptées, aucune exception |
| zoom-profond | 50 OK · 1 KO (`precisionEcran`, **antérieur** — attribué par A/B) |
| t3 · visee · clamp-zoom | 11/0 · 10/0 · 12/0 |

## Ce qui n'a PAS d'objet ici, et pourquoi

- **« dessiner profond, recharger, l'encre est là au bit »** : les naissances
  vives sont épinglées à la racine faute du plan d'interaction (32 sites
  `screenToWorld`, ~50 `camera.zoom`). Écrire ce test maintenant serait un banc
  qui se félicite d'un état qu'il a lui-même rendu trivial.
- **le garde-fou 48** : une seconde descente exige `log₂ = 64`, et
  `MAX_ZOOM = 1e15` clampe avant. Il deviendra exerçable quand le plafond
  montera.
- **P1 et le rebasage PAR NŒUD** : ouverts, nommés dans le code au bon endroit,
  inatteignables tant que rien ne naît en profondeur.
