# T2b-2 — LE PLAN D'INTERACTION : la table de reconnaissance

Base `559904d` + T2b-1 (`a5fd2a10`). **Aucun code écrit à ce stade** : la table
d'abord, parce que c'est elle que la garde lira ligne à ligne et parce qu'une
conversion de 82 sites faite de mémoire est une régression en attente.

## La question que chaque site doit trancher

> Un point d'ÉCRAN doit être interprété dans les unités **de quel nœud** ?

La réponse n'est pas « celui de la caméra » partout. Elle dépend de **l'objet
que le site interroge ou crée** — et c'est la règle des quatre catégories de
T1, appliquée à l'interaction :

| catégorie | à qui appartient le point | décision |
|---|---|---|
| **P — PIOCHE** (le site compare l'écran à des traits EXISTANTS) | au nœud du trait TESTÉ | boucler sur les nœuds actifs, convertir le point DANS chaque nœud, interroger l'index DE ce nœud |
| **N — NAISSANCE** (le site crée de l'encre) | au nœud de la CAMÉRA | `camera.node`, et les coordonnées locales de la caméra |
| **T — TRANSFORME** (le site déplace de l'encre existante) | au nœud des traits DÉPLACÉS | delta converti par le zoom DU nœud ; sélection multi-nœuds → refus nommé |
| **V — VUE** (le site parle du cadre, pas du contenu) | au nœud de la CAMÉRA | inchangé en pratique : la vue EST celle de la caméra |

## Les 31 sites `screenToWorld` / `screenVecToWorld`, classés

| site | fonction | cat. | décision |
|---|---|---|---|
| main:5733 | `accrocherAuVoisin` | **P** | point par nœud ; l'accroche ne peut viser qu'un trait de son propre nœud |
| main:5783 | `eraseAt` | **P** | idem — la gomme mord dans le nœud du trait mordu |
| main:6884-6887 | `selectionCandidates` (4 coins) | **P** | le rectangle est converti par nœud ; 4 appels → 1 par nœud |
| main:7134 | `selectByLasso` | **P** | le polygone est converti par nœud (le lasso est en px écran) |
| main:7720 | `selectAt` | **P** | la visée lit le rayon BAKÉ du trait, donc dans son nœud |
| main:7811 | `couperAuxCiseaux` | **P** | la lame coupe dans le nœud du trait coupé |
| main:8684 | `autoPoser` | **N** | pose d'encre → `camera.node` |
| main:10318 | `finirTapDeSelection` | **P** | un tap désigne un trait existant |
| main:11120 | `nudgeSelection` | **T** | delta / zoom DU nœud des traits déplacés |
| main:11934 | `startXform` | **T** | ancre de transformation, dans le nœud de la sélection |
| main:12045 | `updateXform` | **T** | idem |
| main:12089 | `updateXform` (point de départ) | **T** | idem |
| main:13599 | `estMarquee` | **P** | désigne un trait existant |
| main:13938 | `estMarquee` (delta de glissement) | **T** | déplacement d'une sélection |
| main:14477 | `endStroke` | **N** | **LE site du trait vif** — `camera.node` + pose locale |
| main:14767 | `handlePointerUp` (lasso) | **P** | polygone de sélection |
| main:15599 | `refuseCalqueVerrouille` (centre de vue) | **V** | centre de l'écran → nœud de la caméra |
| main:17512-17515 | `changerBaseDocument` (4 coins) | **V** | cadre de vue mémorisé |
| main:17944 | `poserMasque.mondeDe` | **V→P** | rappel exposé : doit dire son nœud à l'appelant |
| main:18178 | `poserMasque` (centre) | **V** | centre de vue |
| main:18189 | `poserMasque.versMonde` | **V→N** | pose de texte → `camera.node` |
| main:18219, 18315 | `poserMasque` (centre) | **V** | centre de vue |
| nav:688 | `installNavigation` (ancre de molette) | **V** | le zoom ancre sur la vue |
| nav:838 | `installNavigation` (ancre de pincement) | **V** | idem |

**Compte : P 12 · N 3 · T 5 · V 11.**

## Les 51 `camera.zoom` de `main.ts`, groupés par fonction

Même classement, à la fonction (le détail par ligne se fait à la conversion) :

- **P (pioche)** — `accrocherAuVoisin`, `eraseAt`, `selectAt`, `selectByLasso`,
  `couperAuxCiseaux`, `estMarquee`, `sensCrochet` ×3, `MORSURE_MIN_PX`,
  `performCut`, `beginPreviewSplit`, `polyToStrokeLocal`, `corrigerSnapBoite`
- **N (naissance)** — `endStroke` ×3, `autoPoser`, `tessOptionsFor`,
  `setStrokeGeometry`
- **T (transforme)** — `nudgeSelection`, `layoutStrokeXform`, `DRAG_EPS_PX`
- **V (vue)** — `refreshVisible` ×2, `poserMasque` ×4, `drawSelectionLasso` ×2,
  `ancreGrille`, `aChamp`, `aRendu`, `layoutPreviewOf`, `surface`,
  `retessPreview` ×3, `retessVisible`, `poserMeshDeTrait` ×2, `appliquerBase` ×2,
  `remplacerDocument`, `sourceVectorielle`, `exporterSvg`, `perf` ×4

## Ce que la table révèle, et qui change le plan

**La catégorie P est la plus grosse (12 sites + ~14 zooms), et c'est la seule
qui ait besoin d'une BOUCLE.** Les trois autres sont des substitutions locales
(`camera.zoom` → le zoom du nœud concerné). Autrement dit :

- **N, T, V se convertissent site par site**, sans changer aucune structure ;
- **P change de FORME** : « convertir le point puis interroger l'index » devient
  « pour chaque nœud actif : convertir le point DANS ce nœud, interroger SON
  index, garder le meilleur candidat ». Et « le meilleur » n'a de sens que si
  la comparaison finale se fait dans une grandeur COMMUNE — en px d'ÉCRAN, la
  seule que les nœuds partagent (n°50).

C'est ce dernier point qui est structurant, et il n'était pas dans le périmètre :
**toute pioche doit comparer ses candidats en px écran**, pas en unités de monde.
Aujourd'hui elles comparent des distances de monde parce qu'un seul repère
existe. C'est une sous-tranche à soi — et c'est exactement la classe d'erreur
n°50 qu'un « tant qu'on y est » ferait passer.

## Ce que je livre et ce que je ne livre pas

Livré : la reconnaissance complète, les 82 sites classés, et la découverte
ci-dessus. **Aucune ligne de code n'est écrite** — la conversion démarre par la
catégorie **V** (11 sites, sans changement de forme, donc neutre et vérifiable
au témoin), puis **N**, puis **T**, et **P en dernier** parce qu'elle porte le
changement de forme.

---

# Conversion — état au fil de l'eau

## V (11 sites) — **AUCUN CHANGEMENT, et c'est un résultat**

J'ai lu ce que **chaque** site V fait de ses coordonnées avant de toucher quoi
que ce soit. Les onze les emploient comme des grandeurs de **RACINE** face à
des objets de racine :

| site | ce qu'il en fait | verdict |
|---|---|---|
| `nav:688`, `nav:838` | ancre de rotation → `setAngleAround(…, awx, awy)`, qui **rejoint la racine** en tête (T2b-1) | cohérent, root |
| `refuseCalqueVerrouille` | centre de vue → `reactiverDernierGuide({x, y})` ; les guides vivent à la racine | cohérent, root |
| `changerBaseDocument` ×4 | 4 coins → `regionExport` en monde | cohérent, root |
| `poserMasque` ×3 (centres) | centre de vue rendu à l'appelant | cohérent, root |

**Conclusion : la catégorie V n'a rien à convertir.** La racine est le
référentiel commun correct pour tout ce qui parle du CADRE, et la composition
qui l'y amène est exacte (prouvée en T1). La conversion porte donc sur **71
sites, pas 82** — et le dire vaut mieux que brasser onze sites pour rien.

## N (3 sites) — câblée, épingle **déplacée en UN point**

Ajouté à la caméra : **`ecranVersNoeud(px, py, nd)`**, le pendant de
`screenToWorld` pour un nœud quelconque, sans allocation, écrivant dans `ptX/ptY`
— **et surtout pas** dans `vueX/vueY`, qui portent la pose : deux sens dans les
mêmes champs, c'est un piège à relecture (et `vueZoom` doit rester lisible après
l'appel, l'appelant en a besoin pour son `drawZoom`). Même expression que
`screenToWorld`, opérande pour opérande.

Puis **`ndNaissance()`** : une fonction, **un seul endroit**, qui décide où naît
l'encre. Elle rend `0` aujourd'hui — la naissance profonde reste fermée parce
qu'elle exige que la **pioche** sache chercher dans le bon nœud : un trait né
profond que la visée ne retrouve pas serait de l'encre qu'on ne peut plus ni
sélectionner, ni gommer, ni découper — **pire qu'une encre absente**.

Mais la machinerie est câblée : les trois naissances (trait vif, remplissage,
texte) demandent leur nœud à `ndNaissance()`, et le trait vif tire **sa pose ET
son échelle du même nœud** (`ecranVersNoeud` + `vueZoom`) — les dissocier
poserait une géométrie d'un repère à l'origine d'un autre.

**Le gain : lever l'épingle sera UNE ligne, dans une fonction qui porte son nom**,
au lieu de trois épingles à retrouver dans trois fonctions. C'est la différence
entre une décision qui se prend et trois oublis possibles.

## Le garde-fou 48 — réponse définitive

Confirmé en convertissant N : **il reste inatteignable, et le plan d'interaction
n'y change rien.** Une seconde descente exige `log₂ = 64` ; `MAX_ZOOM = 1e15
≈ 2^49,8` clampe avant, et c'est une **constante de module** que cette tranche
ne touche pas. Le relever est une **décision de conception** — la butée protège
du régime où l'image se casse — et elle vient après le clip de T3, dans une
tranche qui aura son propre banc au-delà de 10^308.

## Reste à faire

**T (5 sites)** → **5ᵉ sous-tranche (pioche en px écran)** → **P (12 sites)**,
puis la levée de l'épingle et le test « dessiner profond, recharger, l'encre est
là au bit » avec son jumeau hostile (table trafiquée : rien n'est jeté).

## T (5 sites) — converties

Ajouté `camera.vecteurVersNoeud(dxPx, dyPx, nd)` (un vecteur n'a pas d'origine :
seule l'échelle change) et **`ndCommun(traits)`**, qui rend le nœud partagé ou
**`-1`**.

`-1` est le cœur de la catégorie : **une sélection à cheval sur deux nœuds n'a
pas de delta unique.** Le même geste d'écran vaut deux déplacements de monde
différents, et aucun nombre ne satisfait les deux. Les cinq sites refusent alors
de bouger, plutôt que d'en envoyer la moitié 2³² fois trop loin — un déplacement
faux à cette échelle, l'undo ne le ramène pas plus près.

| site | conversion |
|---|---|
| `nudgeSelection` | delta au zoom du nœud poussé ; sélection mixte → rien ne bouge |
| `estMarquee` (glissement) | idem |
| `startXform` | ancre dans le nœud de la sélection (boîte, pivot et point saisi dans LE MÊME repère) |
| `updateXform` (point courant) | idem |
| `updateXform` (point du posé) | idem — c'est leur DIFFÉRENCE qui sert, deux repères en feraient une différence qui ne veut rien dire |

## Mesures après V+N+T

**Banc étage : 35 OK · 0 KO · 2 CP** (idle 83 %), neutre **327 comparaisons ·
0 écart** dans les quatre régimes.

⚠️ **Une première passe s'était interrompue au 12ᵉ cas** sur
`Target page, context or browser has been closed` — le neutre y était déjà vert.
**Rejouée, elle est intégralement verte et le plantage ne se reproduit pas.**
Je le note plutôt que de le taire : une mort de navigateur non reproductible
reste une mort de navigateur, et si elle revient, c'est ici qu'il faudra
regarder (elle est tombée juste après le cas d'hystérésis, qui fait 200 crans
de molette).

## Reste

**5ᵉ sous-tranche (pioche en px écran)** → **P (12 sites)** → levée de
l'épingle (`ndNaissance()`) → test « dessiner profond, recharger, l'encre est là
au bit » + jumeau hostile.

---

# JALON DE PAUSE — état exact au 2026-08-20

`t2b2.patch` · **476 lignes** · `sha256 2dfa0cff6cc64799f6eb8093bd4d1a5cfa8cc56d4c3d56727b93b5813bc11e18`
Base **`8a74b0a`** (rebasé **par `git apply --3way`**, plus jamais par copie de
blobs). 2 fichiers, `tsc --noEmit` exit 0. Blobs : `t2b2-blobs/`.
Check par symbole sur les trois commits sous moi (`84011b1`, `d3f1064`,
`8a74b0a`) : **aucun symbole absent** ; `zoomNoeud` bien présent (3).

## La table, à jour

| catégorie | sites | état |
|---|---|---|
| **V — vue** | 11 | ✅ **aucun changement nécessaire**, vérifié un par un (tous parlent du CADRE, la racine est leur référentiel correct) |
| **N — naissance** | 3 | ✅ câblés par `ndNaissance()`, **une seule porte** ; épingle à 0 |
| **T — transforme** | 5 | ✅ convertis ; `ndCommun → -1` = refus de bouger |
| **P — pioche** | 12 | 🟡 **6 faits** : `pileSousPointe` (donc `selectAt`, `couperAuxCiseaux`, `autoPoser`), `eraseAt` (ses deux branches), `accrocherAuVoisin` |
| | | ⬜ **6 restants** : `selectionCandidates`, `selectByLasso`, `finirTapDeSelection`, le lasso du `pointerup`, `estMarquee`, `poserMasque.mondeDe` |

## Mesuré / non mesuré — sans lissage

**Mesuré** (idle 82-85 %, sur la base `dea0a6b` avant rebasage) : banc étage
**36/0**, visee **10/0**, visee-calques **7/0**, t3 **11/0**, lame-droite
**6/0**, gomme-destructive **33/0**.

**NON mesuré** : l'arbre **rebasé sur `8a74b0a`**. Le rebasage s'est appliqué
proprement et typecheck, mais **aucun banc n'a tourné dessus** — la pause est
tombée avant. À rejouer à la reprise, avant toute suite.

**Non joué, et pas de mon fait** : `banc:brosses` tombe sur sa prémisse
(`ENCRE_TEMOIN absent`, il attend un serveur témoin d'un autre front).

## Ce qui reste, dans l'ordre

1. les 6 sites P restants (tous des variantes du lasso et du survol) ;
2. la **levée de `ndNaissance()`** — une ligne, et c'est elle qui ouvre le
   risque de perte ; elle ne se lève qu'avec P entier ;
3. le test « dessiner profond, recharger, l'encre est là AU BIT » + son jumeau
   hostile (table trafiquée : rien n'est jeté) ;
4. le gel COMPLET, et alors seulement la garde.

## Pourquoi la pause est sûre ICI

**`ndNaissance()` rend 0.** Aucun trait ne peut naître hors racine, donc aucun
ne peut être perdu, donc la contrainte absolue est intacte sans dépendre
d'aucune vigilance. C'est la propriété que j'ai construite exprès pour que
l'épingle tienne en un seul endroit — elle sert ici à autre chose que prévu :
elle rend l'arrêt sûr.
