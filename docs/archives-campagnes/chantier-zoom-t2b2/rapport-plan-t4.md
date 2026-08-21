# PLAN ZOOM ∞ — TRANCHE T4 : LES ARÊTES EXACTES, ET LA PROFONDEUR PERD SA BORNE

Agent `plan-t4`, 2026-08-21, 21:15 → 22:45. **Aucun commit.** Dépôt principal
jamais modifié (vérifié propre à l'entrée et à la sortie : HEAD `66a8039`,
branche `vague10-theme`, `git status` vide). Serveur de Reda (5173) jamais
approché — les miens sont **5330** (patché) et **5331** (nu), tués. Jeton pris à
21:29 (load 2,65 · idle 78,1 %), rendu après vérification du propriétaire.

---

## VERDICT EN CINQ LIGNES

1. **La descente n'a plus de borne, et c'est mesuré : 10^40 atteint, étage 4, en
   dessinant à chacun des 20 paliers.** Le garde-fou `log₂ zoomₐ ≤ 48` est
   retiré ; `MAX_ZOOM = 1e15` aussi, parce qu'elle bornait la profondeur tout
   autant (§6.0). Sabotage S1 (garde-fou remis) : **6 cas rougissent**, l'étage
   se fige à 1 et l'encre fraîche disparaît dès le 13ᵉ palier.
2. **2b existe, il est exact, et il rend l'encre ancienne.** `evaluerArete` :
   200 pas d'UN pixel résolus **exactement** à Δ=3 (10^29) comme à Δ=10 (10^96),
   les trois réponses (plein / vide / arête) présentes, et hors navigateur son
   bord coïncide **AU BIT** avec celui que `tessellateStroke` émet sur un ruban
   droit (trois tailles de brosse, écart `0,0e+0`). Sabotage `arete-naive` :
   3 cas rougissent, la marge devient constante — le bord ne répond plus au pixel.
3. **LE CHIFFRE QUE JE REMONTE, ET C'EST L'ARBITRAGE : au seuil de bascule, 2b
   et le tessellateur décrivent le même bord à 2,289·10⁻⁷ px de dessin près — et
   cet écart × le ratio fait 2,289·10⁹ px d'écran.** Conséquence VISIBLE :
   l'encre ancienne cesse de montrer son bord et devient de l'**UNI**. C'est
   littéralement ce que le §6.7 annonce (« on voit de l'uni ou une arête
   exacte »), mais on ne peut plus NAVIGUER jusqu'au bord en plongeant. Dette
   **B21**, avec ses deux remèdes chiffrés.
4. **Le monde ordinaire est intact, et l'unique écart est ATTRIBUÉ.**
   `banc:loupe-vide`, `banc:encre-noeuds`, `banc:rotation`, `banc:gestes` :
   **bit-identiques**. `banc:etage` diffère sur UNE ligne (un compteur cumulatif
   de bascules, 4 → 2) — et le correctif seul reverté, la sortie redevient
   `0299c360…` **au bit**. La cause est le correctif d'export (dette B14), qui
   **répare au passage le rouge « non expliqué » de la tranche précédente** :
   `banc:naissance-profonde` passe de 30 OK · 1 KO à **31 OK · 0 KO**.
5. **Un second sujet est dans ce diff, assumé et déclaré** : la dette B14
   (`Camera.poseLocale`/`restaurerPose` + `exporter.ts`). Il a fallu la solder
   ici parce que **l'instrument du banc passe par l'export**, et qu'à 10^40 le
   saut de vue vaut ~10^30 px : le banc déplaçait ce qu'il mesurait. Deux
   nouvelles dettes NON corrigées sont versées au registre (**B20** le
   rechargement en profondeur, **B22** les calottes et la spline).

---

## 1. RÉSUMÉ DU DIFF

| | |
|---|---|
| **patch gelé** | `<scratchpad>/plan-t4.patch` — sha256 `dbc204871848de59d059660b8191797d293193631ac22adb8bf795a4576a5358` ; `git apply --check` **sans 3-way** sur un `66a8039` vierge : exit 0 |
| fichiers | `src/etage.ts` (+395) · `src/main.ts` (+432/−…) · `src/camera.ts` (+236) · `src/exact.ts` (+23) · `src/exporter.ts` (+19/−…) · `bancs/banc-profondeur-sans-borne.mjs` (**neuf**) · `bancs/banc-clamp-zoom.mjs` · `bancs/banc-naissance-profonde.mjs` · `docs/dettes-zoom-phase2.md` · `package.json` |
| total | 9 fichiers suivis + 1 neuf, **+1183 / −92** |
| base | `66a8039` — `git log 66a8039..HEAD -- src/ bancs/ docs/` est **VIDE** : personne n'a committé dessous |
| manifeste | `<scratchpad>/plan-t4.SHAS.txt` — **un sha par sortie**, plus les sha du src joué et du banc joué, plus le CWD |

**Ce que ça fait, en trois lignes.** La caméra descend jusqu'à ce que le DOMAINE
du f64 refuse la marche suivante, et rien d'autre ne l'arrête — ni le garde-fou
de précision, ni la borne arithmétique. Au-delà du seuil, l'encre ancienne n'est
plus tessellée mais ÉVALUÉE en arithmétique exacte (`evaluerArete`), qui rend
plein, vide, ou un demi-plan écrêté. Et un export ne sort plus la caméra de son
étage, sans quoi rien de tout ça ne serait mesurable.

### Le diff, site par site

| # | site | ce qui change |
|---|---|---|
| 1 | `exact.ts` · `produitExact` | la porte par laquelle 2b entre : `twoProduct` exprimé en expansion normalisée |
| 2 | `etage.ts` · `ZOOM_PLAFOND_ETAGE` | le plus grand zoom local qui ne déclenche pas de descente — la butée d'un étage dont on ne peut plus sortir |
| 3 | `etage.ts` · `evaluerArete` + `TraitAncien` + `Arete` | **2b** : trois réponses, un polygone en unités du nœud de la caméra, un sabotage `naif` |
| 4 | `etage.ts` · `etageSelfTest` | 3 cas 2b (deux balayages de 200 pas d'un pixel, les trois réponses) + le sabotage `arete-naive` |
| **5** | `camera.ts` · `basculer` | **le garde-fou `log₂ zoomₐ ≤ SEUIL_EXACT` RETIRÉ**, remplacé par le refus du DOMAINE (`2^(E·(d+1))` non fini), qui se compte (`descentesRefusees`) et écrête le zoom local au lieu de le laisser courir |
| **6** | `camera.ts` · `MAX_ZOOM` | **RETIRÉE** — elle bornait la profondeur (§6.0). Son commentaire reste, à sa place, et dit ce qui a pris le relais |
| 7 | `camera.ts` · `borneLocale` + `zoomAt` + `fitTo` + `buteeEffective` | la BORNE descend dans les unités du nœud (division par une puissance de deux, EXACTE) au lieu que le zoom monte à la racine (produit qui déborde) |
| 8 | `camera.ts` · `poserVue` | deux scalaires de plus, sans allocation : `vueDelta` et `vueExigeExact` — la question du régime, **sans logarithme** |
| **9** | `camera.ts` · `poseLocale`/`restaurerPose` + `exporter.ts` | **dette B14** : un export sauvegarde et repose la pose LOCALE, pas la pose composée |
| 10 | `main.ts` · `geoEcran` (porte) + `geoArete` + `GEO_VIDE` | **UNE** porte pour les quatre sites qui tessellaient une loupe ; 2b y entre par une seule branche |
| 11 | `main.ts` · `ancresLoupe.arete` + `ancreArete` + `ancreGrilleNoeud` | le drapeau de régime, sa grille d'ancre dans le repère de la caméra, et la question posée une fois |
| 12 | `main.ts` · `layoutStroke`, `aRendu`, `etendueEcran`, `fenetreCouvre` | les **quatre lecteurs** de l'entrée d'ancre, chacun avec sa branche |
| 13 | `main.ts` · `refreshVisible` | le régime se lit sur `log₂ zoomₐ`, **jamais sur `A`** ; deux listes à part (`candidatsArete`, `recalesArete`) |
| 14 | `main.ts` · `poserMeshDeTrait` | `s = null` pour une arête (pas de grain : ses sommets ne sont pas en px de dessin) ; la PROFONDEUR reste posée |
| 15 | `main.ts` · `drawZoomRacine` | un `Infinity` composé ne remonte plus `maxDrawZoomDoc` — il DÉSARMERAIT la butée au lieu de la resserrer |
| 16 | `main.ts` · `__encre.reancrage()` + `__encre.etage()`/`exact()` | les trois réponses publiées SÉPARÉMENT, la marge, la normale, le seuil, les refus ; et les auto-tests rejoués EN PAGE (§6.10 T0) |

---

## 2. L'INVENTAIRE DU POINT b — TOUS LES SITES QUI SUPPOSAIENT Δ ≤ 1

`grep` sur `SEUIL_EXACT`, `MAX_ZOOM`, `facteurRacine`, `2 ** (ETAGE_E *`,
`camera.zoom`, plus la lecture des trois consommateurs de nœud (`refreshVisible`,
`layers.layout`, `noeudsActifs`).

| site | supposait quoi | verdict |
|---|---|---|
| `camera.basculer` — le garde-fou | **bornait Δ à 1** | **TRAITÉ** : retiré ; remplacé par le refus de DOMAINE |
| `camera.ts` — `MAX_ZOOM = 1e15` comparé au zoom TOTAL | **bornait Δ à 1 tout autant** (1e15 = 2⁵⁰, un second étage exige 2⁶⁴) : retirer le garde-fou seul n'aurait **rien** changé | **TRAITÉ** : retirée. C'est le changement de sémantique de la tranche, et il était **annoncé** par la lame elle-même (« le jour où la phase 2 fera de `MAX_ZOOM` la bande stable d'un étage… la sémantique de ratio jouera d'elle-même ») |
| `camera.zoomAt` — `total = nz × facteurRacine` | le produit tient | **TRAITÉ** : `borneLocale` descend la borne au lieu de monter le zoom. Division par une puissance de deux ⇒ **exacte**, et mot pour mot l'expression d'avant |
| `camera.fitTo` — `min(plafondZoom, MAX_ZOOM)` | idem | **TRAITÉ** (et `fitTo` appelle `racine()` d'abord : à la racine c'est l'identité) |
| `camera.get zoom/tzoom` — `_z × facteurRacine` | fini | **TIENT jusqu'à l'étage 31** (2⁹⁹² × 2³² = 2¹⁰²⁴ = le bord du domaine), et le refus de descente l'y garde. **DETTE nommée** : au-delà, il faudrait la forme log/étage — T5/T6 du plan |
| `main.drawZoomRacine` | `2^(E·étage)` fini | **TRAITÉ** : non fini ⇒ rend `0` (« ce trait n'ouvre rien »), au lieu d'un `Infinity` qui désarmerait la butée |
| `main.aChamp`/`aRendu` — `A` dérivé de `vueZoom` | `vueZoom` fini | **TRAITÉ par contournement** : le régime se décide sur `vueExigeExact` AVANT de lire `A`, précisément parce qu'`A` peut valoir `Infinity` (et `Infinity − Infinity` un `NaN` qu'aucune comparaison n'attrape) |
| `main.refreshVisible` — la boucle sur `noeudsActifs()` | une poignée de nœuds | **TIENT à Δ quelconque** : la chaîne fait Δ+1 nœuds (11 à Δ=10), chacun une requête d'index dont les bornes se réduisent à un POINT quand `vueZoom` est grand. Coût borné, non fonction du document. **Non mesuré** — dette C1 étendue |
| `layers.layout` — `sc.chunks.layout(camera)` pour la racine | `camera.zoom` a un sens pour l'encre de racine | **NE TIENT PLUS à Δ ≥ 2**, et c'est SANS CONSÉQUENCE MESURÉE : les chunks de racine sont écrêtés par leur bbox écran (`chunkfield.layout`), et les traits qui croisent la vue sont justement ceux que 2b a sortis du champ. **Reste un mur nommé** : un trait de racine visible que `refreshVisible` ne visite PAS (branche dense/`farMode`) ne passe pas par 2b |
| `retessVisible` — `camera.zoom / s.tessAtZoom` | ratio fini | **TIENT** tant que `camera.zoom` est fini (étage ≤ 31). `Infinity/Infinity = NaN` ferait re-tesseller à chaque frame — c'est l'une des raisons du refus de descente, écrite au code |
| `SavedCamera` — pose composée | Δ ≤ 1 avec UNE descente ⇒ le nœud est ré-adopté | **NE TIENT PLUS** — **dette B20**, mesurée : à 10^40, après rechargement, l'encre est au nœud 4 et la caméra au nœud 6, `poserVue(4) === false` |
| `ancresLoupe` — ancre en unités de racine (dette B15) | un trait profond ne prend pas de loupe | **À MOITIÉ TRAITÉ** : une ARÊTE prend une ancre du nœud de la caméra ; une loupe ordinaire garde la racine, ce qui est cohérent (`optionsEcran` convertit par `s.drawZoom`) |
| B13/B16 — cadre de sélection, aperçu de découpe, `layoutStrokeXform` | projettent par la racine | **INCHANGÉS, ET LA TRANCHE LES REND PLUS DANGEREUX** — voir § 6 |

**Confrontation à la liste du plan (§ « Les murs de la phase 2 »)** : le nœud
provisoire (1) est inchangé ; `refreshVisible`/`farMode` (2) est le mur que je
retrouve à l'identique ; la gomme pixel inter-étages (3) est intacte ; le
rebasage (4) n'est pas touché ; l'export (5) — le plan disait « un export lancé
en profondeur doit REFUSER plutôt que produire un cadre faux », et T4 fait mieux
sur un point voisin (il ne DÉPLACE plus la vue) sans traiter le cadre lui-même.

---

## 3. LA FRONTIÈRE RETENUE AU POINT c — ET POURQUOI

**Ce que je retiens : T4 retire toute CONSTANTE de profondeur ; ce qui reste est
le DOMAINE du f64 des grandeurs composées jusqu'à la racine (étage 32 ≈ 10^308),
il est NOMMÉ, il se COMPTE, et il REFUSE au lieu de rendre `Infinity`.**

C'est la découpe du plan, pas la mienne :
- §6.10 donne **T5** la téléportation, en écrivant que `__encre.teleporter` est
  « **la seule façon d'atteindre un palier au-delà de 10^308**, puisqu'on ne peut
  pas y scroller » ;
- §6.9 titre « **Le banc au-delà de 10^308** » et le confie à ce même dispositif ;
- §6.10 donne **T6** le « banc complet 10^400 et 10^1000 ».

Concrètement, dans ce diff : les grandeurs qui franchiraient 10^308 par leur
forme log/étage sont **`log₂ zoomₐ`** (déjà une addition d'exposants, T1),
**`vueExigeExact`** (une comparaison d'exposants, sans logarithme) et **la borne
de zoom** (`borneLocale`, une soustraction d'exposants en repli). Celles qui
restent en f64 nu sont les accesseurs composés (`camera.x/y/zoom`), la butée du
document (`maxDrawZoomDoc`) et la dérive de LOD — **les trois de la même
famille**, celle des grandeurs de RACINE, et elles se convertiront ensemble.

Le refus s'écrit sur le domaine et jamais sur un nombre d'étages :
`!Number.isFinite(2 ** (ETAGE_E * (d + 1)))`. Aucun `10^N` n'est écrit nulle part
dans ce diff (vérifié au grep).

---

## 4. AUTO-CHECKLIST §2 — LES SIX CLASSES, SUR CE DIFF

### 1. Unités (n°50) — la classe qui gouverne toute la tranche

| expression ajoutée | membre gauche | membre droit | verdict |
|---|---|---|---|
| `vueExigeExact = _z > 2 ** (SEUIL_EXACT − E·Δ)` | zoom LOCAL (px écran / unité du nœud caméra) | un seuil ramené dans la MÊME unité par soustraction d'exposants | **homogène** ; et à Δ=0 la réponse est `false` par construction (`_z < 2³² < 2⁴⁸`), écrit en clair |
| `borneLocale(total) = total / 2^(E·d)` | px écran / unité de RACINE | facteur dyadique sans dimension | → px écran / unité du **nœud**, l'unité de `nz`. À la racine : **l'identité, rendue telle quelle** |
| `evaluerArete` · `cx = n.ox + cx·2⁻ᴱ` | unités du nœud caméra → unités de l'ancêtre | — | composition VERS LE HAUT, celle qui rétrécit ; jamais vers le bas (§6.2-3) |
| `evaluerArete` · `ptR = max(bake_r·ech, rMin)·inv` | px de DESSIN | `1/drawZoom` | → unités du **nœud du trait**, comme `originX` auquel il s'ajoute |
| `dist = versDouble(…, E·Δ)·n` | différence en unités de l'ancêtre **relue à l'échelle du nœud caméra** | normale unitaire | → **unités du nœud caméra**, la même que `demi` et `rayonFen` |
| `areteMarge = r.marge × zl` | unités du nœud caméra | px écran / unité du nœud caméra | → **px écran**, et c'est ce que la sonde annonce |
| `geo.etendue = e × zl` (arête) | unités du nœud caméra | idem | → **px écran** — et `etendueEcran` porte la branche qui ne le re-multiplie PAS par `zoomNoeud/drawZoom` |
| `layoutStroke` (arête) · `scale = zv` | sommets en unités du nœud caméra | px écran / unité du nœud caméra | **homogène** — et c'est pourquoi ce n'est PAS `zv/drawZoom` : le repère du trait est justement celui qu'on ne sait plus atteindre |
| `ancreGrilleNoeud` · `g = 2^⌈log₂(viewW/vueZoom)⌉` | px écran / (px écran / unité du nœud) | — | → unités du **nœud caméra**, celles de `a.x`/`a.y` sous le drapeau `arete` |

**Le piège de cette tranche, et il a mordu** : `ancresLoupe` porte désormais deux
champs dont l'unité DÉPEND du drapeau `arete` (`x/y` : nœud du trait ou nœud de
la caméra ; `etendue` : px de dessin ou px d'écran). La liste des **quatre**
lecteurs est écrite AU CODE, sur le champ lui-même, et chacun porte sa branche.

### 2. État transitoire (n°49) — le drapeau `arete`

**Il ne vit que sur l'entrée de `ancresLoupe`, jamais sur `StrokeRec`** — même
raison que l'ancre elle-même (une poignée de traits contre cent mille).

**Qui le MONTE** : `poserLoupe(s, x, y, arete = true)`, appelée depuis
`candidatsArete` — l'unique chemin. **Qui le CHANGE** : `recalerLoupe(…, arete)`,
qui l'écrit à CHAQUE recalage et dont la condition de court-circuit porte
`a.arete === arete` — un trait qui SORT du régime exact reprend donc une ancre de
racine et une géométrie de tessellateur dans la même frame. **Qui le DÉMONTE** :
`retirerLoupe` supprime l'entrée entière (`ancresLoupe.delete`) — il n'y a pas de
drapeau à remettre à faux, il y a une entrée à retirer.

Les branches qui doivent l'honorer, une par une :

| branche | traitée ? |
|---|---|
| `refreshVisible`, branche NORMALE | **oui** — le régime se lit avant `A`, et le retour au régime ordinaire passe par `ancreArete(s)` en tête du test de recalage |
| `refreshVisible`, branche DENSE (`farMode`) | **non atteinte, et c'est un mur nommé** : la boucle par trait ne tourne pas, donc aucune arête n'est posée ni rendue. Les arêtes DÉJÀ posées gardent leur mesh (la boucle de démontage les rend par `retirerLoupe`, chemin inchangé) |
| `processMountQueue` | **oui, sans changement** — il appelle `mountStroke`, qui passe par la porte |
| purge de `mounted` | **oui, sans changement** — `retirerLoupe(s, false)` retire l'entrée |
| `mountStroke` | **oui** — la porte, avec le court-circuit `s.loupe` |
| `recalerLoupe` / `retessVisible` | **oui** — les deux passent par `geoEcran` |
| `poserMeshDeTrait` | **oui** — `s = null` pour une arête (grain), profondeur inchangée |
| `compose` / `sceneDrawable` | **inchangés** : une arête est un mesh individuel de calque, exactement comme une loupe |
| tuiles, vignettes, export, rejeu | **inchangés** — aucun ne lit `ancresLoupe` |

**Les sorties** (pointerup/cancel, Échap, Suppr, ⌘Z, changement d'outil,
suppression du trait, suppression/fusion de calque, rechargement, bascule
Galerie) passent **toutes** par `retirerLoupe`/`retirerLoupes`, inchangées : le
diff n'ajoute aucun état à éteindre, il ajoute un champ à une entrée qui a déjà
son cycle de vie.

**Les compteurs de module** (`areteEvals`, `areteVides`, `aretePleines`,
`areteBords`, `areteMarge`, `areteNx/Ny`) sont des SONDES cumulées, jamais lues
par une décision — même statut que `loupeRetess`.

### 3. TDZ (n°11) — le couloir des trois récidives

**Aucune variable ajoutée à `clearSelection` ni à un callback de
`tools.install`.** Les déclarations de module ajoutées sont aux lignes
**1520** (`GEO_VIDE`), **1916** (`areteExacte`) et **1930-1940** (les six
compteurs) ; `tools.install(…)` s'exécute ligne **4735**. Marge : 2 800 lignes.
`geoEcran`/`geoArete`/`ancreArete`/`ancreGrilleNoeud` sont des **déclarations de
fonction** (hoistées). Le seul chemin qui relie `clearSelection` à ce diff est
`retirerLoupes()` → `retirerLoupe` → `mountStroke` → `geoEcran`, et il court-
circuite sur `s.loupe` (remis à faux par `retirerLoupe` **avant** l'appel).

### 4. Boucle de travail de fond (n°33) — déroulé « convergence + 1 zoom »

- *convergence* : arête posée sur `P₀` (grille dyadique du nœud caméra), mesh
  posé, aucun travail par frame ;
- *+1 cran de molette* : `g` ne change pas (dyadique, ×1,3 < ×2), `P` ne change
  pas, la dérive LOD vaut 0,26 < 0,3 → **rien** ;
- *doublement de `g`* : `P` bouge d'un pas → **une** re-tessellation
  (`recalesArete`), jamais deux (le nouveau `P` est point fixe de sa grille) ;
- *la fenêtre de couverture* : `fenetreCouvre` rend `true` pour une arête — pas
  « au cas où », mais parce que la couverture est acquise par la grille d'ancre
  exactement comme pour la loupe, et que comparer un carré du nœud à des bornes
  de racine serait un mélange d'unités qui forcerait une re-tessellation par
  frame ;
- *réponse « vide »* : le trait n'a pas de mesh → `daterLoupeVide` le DATE →
  `loupeATesseller` empêche la file de le reprendre. **Mesuré** : `areteVides`
  monte à 26 sur 20 paliers (soit ~1,3 par palier), pas par frame ;
- *effet de bord d'un append* : un trait tracé pendant qu'une arête vit entre au
  champ par `add()` ; il ne touche ni `P`, ni le compteur, ni le régime.

**Ce qui pourrait ré-armer et que j'ai vérifié en le retirant du chemin** : à
Δ ≥ 32, `camera.zoom` vaudrait `Infinity`, donc `retessVisible` comparerait
`Infinity/Infinity = NaN` à 0,3 — `NaN < 0,3` est FAUX, donc **re-tessellation à
chaque frame**. C'est écrit au code comme l'une des raisons du refus de descente.

### 5. Fondu et geste (n°47/41)

**Sans objet, argumenté.** Le diff ne contient ni `fade`, ni `epoch`, ni remise à
zéro d'apparition. `poserLoupe` appelle toujours `mountStroke(s, false)` ; le
paramètre `arete` s'ajoute **après** `py`, il ne déplace pas `fade`. Un trait qui
passe de la loupe à 2b **change de chemin de rendu, il ne naît pas** — même
clause que la descente/remontée du §2.6, inchangée. Le banc attend des **ms
RÉELLES** partout (`setTimeout` + `frame`), et l'attente du débounce de
persistance est de 1 500 ms pour un débounce de 800.

### 6. Vérité document vs rendu (n°48/43)

Le banc pose les deux questions séparément : le DOCUMENT par `strokes[]`,
`noeuds()`, `etageCam()` ; l'ÉCRAN par des pixels comptés à l'export. **C'est ce
qui a fait sortir le défaut** : au deuxième run, le document disait « 21 traits,
étage 4, 40 décades » pendant que l'écran ne montrait rien — dette B20.

Les trois réponses de 2b sont publiées **séparément** et jamais agrégées : « tout
est vide » (juste, la fenêtre est hors de l'encre) et « rien n'a été évalué » (le
mécanisme est mort) sont les deux zéros que la n°43 nomme, et ils s'écrivent
différemment. `etendueEcran` porte sa branche pour ne pas publier 10^17 px sur
une géométrie qui en couvre 9 600 — la même leçon, retournée vers le pessimisme.

**Seuils atteignables dans le domaine réel** : accord des deux rendus < 10⁻⁵
unité de dessin (mesuré **2,3·10⁻⁷**, quarante fois de marge) ; encre fraîche
≥ 60 px (mesuré **1 051**) ; bord détecté ≥ 198/200 colonnes (mesuré **200/200**
aux sept paliers) ; σ ≤ 0,5 px (mesuré **0,00**).

**Un piège d'instrument, trouvé et corrigé** : `chasserBord` lit le fond au pixel
(2, 2). Quand 2b répond « plein », l'écran est UNIFORMÉMENT encré — le coin EST
de l'encre, et l'instrument comptait alors zéro pixel d'encre partout. C'est ce
qui a fait lire « écran vide » pendant douze paliers, et c'est pourquoi le décor
du temps 2 plonge dans le VIDE de la boîte englobante.

---

## 5. CONSTRUCTION

```
npx tsc --noEmit  → exit 0
npm run build     → exit 0   (built in 2,31 s)
```

---

## 6. MESURES

Deux worktrees, `node_modules` clonés APFS (`cp -Rc`), deux serveurs Vite
**5330** (patché) / **5331** (nu) chauffés par `curl` en boucle (chauds au tour
1), **jamais 5173**. Bancs joués **séquentiellement** (un seul Chrome headless
vivant), **depuis `/tmp/wt-plan-t4`**. Manifeste : `plan-t4.SHAS.txt`.

### 6.a Le monde ordinaire — A/B patché contre nu

| banc | patché | nu | verdict |
|---|---|---|---|
| `banc:loupe-vide` | 4 OK · 0 KO | idem | **BIT-IDENTIQUE** `7a5a052a…` |
| `banc:encre-noeuds` | 15 OK · 0 KO | idem | **BIT-IDENTIQUE** `bca00c9a…` |
| `banc:rotation` | 13 OK · 0 KO | idem | **BIT-IDENTIQUE** `8f00c5e1…` |
| `banc:gestes` | 23 OK · 0 KO | idem | **BIT-IDENTIQUE** `3b246cf2…` |
| `banc:zoom-profond` | 5 OK · 0 KO | idem | mêmes verdicts ; diffère sur les **champs neufs de la sonde** et sur des mesures de temps qui bougent aussi entre deux runs du même arbre |
| `banc:etage` | **44 OK · 0 KO** | **44 OK · 0 KO** | **diffère sur UNE ligne** — voir ci-dessous |
| `banc:naissance-profonde` | **31 OK · 0 KO** | 30 OK · **1 KO** | **le patch RÉPARE** le rouge non expliqué de la tranche précédente |
| `banc:clamp-zoom` | 12 OK · 0 KO (banc mis à jour) | 12 OK · 0 KO | sémantique changée, **annoncée** — voir 6.c |

### 6.b `banc:etage` — l'écart, isolé par sabotage

Le diff porte sur **deux lignes**, toutes deux le compteur CUMULATIF `bascules` :
`4` dans l'arbre nu, `2` dans le patché. Tous les verdicts sont identiques, et
les **quatre cas NEUTRE** (direct / composite / legacy / farMode, **327 champs**
comparés au témoin gelé `78dfc74`, image au pixel et caméra au bit) rendent
**0 écart des deux côtés**.

**Attribution PROUVÉE, pas déduite.** J'ai reverté les changements un par un :

| ce que je reverte | sha de sortie | conclusion |
|---|---|---|
| `MAX_ZOOM` remis dans `zoomAt` | `ae2c588d…` | **ce n'est pas ça** |
| le correctif d'export (B14) seul | **`0299c3605db4`** | **c'est ça — et c'est le sha attendu, au bit** |

**Le mécanisme** : `banc:etage` prend des empreintes d'image par export à des
zooms profonds. Avant le correctif, chaque export renvoyait la caméra à la racine
puis la laissait redescendre — **deux bascules parasites**. Le correctif les
supprime. C'est une **amélioration**, pas une dérive, et le banc lui-même
documente ce compteur comme relatif et dépendant de l'ordre des cas (« un cas qui
exigerait `bascules === 0` ne mesurerait plus le domaine ordinaire, il mesurerait
l'ordre des cas du banc »).

### 6.c Les deux bancs dont la sémantique change, et pourquoi c'est légitime

- **`banc:clamp-zoom`**, 3 cas. Ils assertaient `min(RATIO_MAX × maxDrawZoom,
  MAX_ZOOM)`. La lame elle-même écrivait, en 2026-08-19 : « *le jour où la
  phase 2 fera de `MAX_ZOOM` la bande stable d'un étage au lieu d'un plafond de
  profondeur (§6.0), la sémantique de ratio jouera d'elle-même, sans qu'une ligne
  d'ici ne bouge* ». Les cas disent maintenant : la butée EST le plafond de ratio
  (`1e17` mesuré, contre `1e15` avant) ; c'est bien le ratio qui mord ; et sans
  plafond de document, **c'est la BANDE STABLE de l'étage qui borne** (mesuré :
  `tzoom 1,0e16 · zoomLocal 2,33e6 · etage 1`).
- **`banc:naissance-profonde`**, 2 cas. Le § 11 saturait sur `MAX_ZOOM` (attendu
  `1e15`) et mesure maintenant le produit complet `1e11 × 5e10 = 5e21` — il y
  **gagne** en discrimination. Le § 10 gravait « le garde-fou borne la profondeur
  à UN étage » : c'est exactement ce que T4 supprime. Il assert maintenant que
  10^15 tient en un étage **par la STRUCTURE** (`E = 32` : un second exige 2⁶⁴),
  plus par une constante — et que le zoom local est dans sa bande.

### 6.d Le banc neuf — `banc:profondeur` (19 OK · 2 KO · 1 contre-preuve)

Reproductibilité : le run sain joué **après** les deux sabotages est
**strictement identique** (diff vide) à celui d'avant.

| § | ce qui est prouvé | mesure |
|---|---|---|
| 0 | l'arithmétique exacte tient **DANS CE BUILD** | `etage.ts` 13 OK · 0 KO · `exact.ts` 3 OK · 0 KO · 3 cas 2b |
| 0 | les TROIS réponses existent | `3,7e-2 au-dessus → vide · au-dessous → plein · sur le bord → arete (4 sommets)` |
| 0 | **contre-preuve** : sans les expansions, le bord répondrait au pixel | **TOMBE (bon)** — `10 OK · 3 KO` sous `arete-naive` |
| 1 | une bande d'encre à ×1, bord droit et recentré | `200/200 colonnes · σ 0,00 · y 400,00` |
| 1 | **la loupe tient jusqu'au seuil** | 7 paliers, `200/200` colonnes, σ 0,00 à chacun |
| 1 | **2b prend la main au seuil** | `à 10^14 : 0 arête · à 10^16 : 1 arête, 1 évaluation` |
| **1** | **les deux rendus décrivent le même bord** | **2,289·10⁻⁷ unité de dessin** (< 10⁻⁵) |
| **1** | **…et ×  le ratio, ça fait des milliards de pixels** | **2,289·10⁹ px d'écran** |
| 2 | le point de plongée est dans le VIDE de la boîte | `0 px` |
| **2** | **LA DESCENTE N'A PLUS DE BORNE** | **40 décades · étage 4 · 20 paliers** (mi-parcours 20 décades, étage 2) |
| **2** | **on DESSINE à chaque palier** | **20/20**, 1 051 px d'encre fraîche à chacun |
| 2 | l'encre ancienne passe par 2b et répond « vide » | `1 arête vivante · 26 réponses « vide »` |
| 2 | le seul mur restant est le domaine du f64 | `descentesRefusees 0` |
| 3 | **le disque** : après rechargement, toujours à 10^40 | `40,0 décades · étage 4 · 21 traits` |
| **3** | **le LIEU ne revient pas (B20)** | **ROUGE** : `0 px · trait au nœud 4 · caméra au nœud 6 · joignable false` |
| 3 | le fichier `.encre` garde traits et nœuds | `{ok:true, av:21, ap:21, noeuds:5, rabattus:0}` |
| **3** | **…et l'encre réimportée non plus (même cause)** | **ROUGE** : `0 px` |
| 4 | la remontée change d'étage | `4 → 3 (40,0 → 34,0 décades)` |
| 4 | …et la redescente RÉ-ADOPTE le nœud | `étage 4 · table 7 → 7` |

**Les deux rouges sont la dette B20, mesurée avec sa CAUSE** — pas un symptôme.
Je les laisse rouges plutôt que de les tourner en « comportement attendu » :
verrouiller un défaut dans un banc, c'est le rendre invisible.

### 6.e Les sabotages du src

| sabotage | résultat | ce que ça attribue |
|---|---|---|
| **S1** — le garde-fou `log₂ zoomₐ ≤ SEUIL_EXACT` REMIS | **15 OK · 6 KO** : étage figé à **1** à 40 décades, encre fraîche perdue dès le 13ᵉ palier (`… 1050 0 1890 3500 0 0 0 0 0`), rechargement à l'étage 0, remontée sans effet | **la levée du garde-fou est bien ce qui ouvre la descente** |
| **S2** — `vueExigeExact` forcée à `false` | **15 OK · 6 KO** : `0 arête · 0 évaluation` au seuil, l'accord des deux rendus tombe à `0,0e+0` (rien n'est mesuré), l'encre ancienne ne passe plus par 2b | **c'est bien 2b qui rend l'encre ancienne** |
| **S3** — `arete-naive` (les expansions en f64 nu) | **3 KO** en page : 1 marge distincte au lieu de 200, et les trois réponses se réduisent à une | **c'est bien l'arithmétique exacte qui résout le pixel** |

`src` restauré **au bit** après chaque sabotage (`22f543a8e74e…` vérifié).

### 6.f La sonde hors navigateur — `sonde-modele.mjs`

Elle compare le bord que `evaluerArete` place au sommet le plus haut que
`tessellateStroke` ÉMET, sur un ruban droit à pression constante, pour trois
tailles de brosse :

```
size=18 · bord tessellé y=-12,599999428 · réponse 2b « arete » · écart 0,0000e+0
size=60 · bord tessellé y=-42,000000000 · réponse 2b « arete » · écart 0,0000e+0
size= 6 · bord tessellé y= -4,199999809 · réponse 2b « arete » · écart 0,0000e+0
```

**Écart nul, au bit, trois fois.** C'est ce qui distingue « 2b est faux » de
« les deux modèles divergent sur un tracé RÉEL » — et c'est ce qui rend B21
attribuable au modèle et non à l'arithmétique.

---

## 7. CE QUE LES MESURES M'ONT APPRIS, SANS LISSAGE

**(a) J'ai écrit un modèle faux, et la mesure l'a dit.** La première version de
`evaluerArete` plaçait le bord sur la **tangente commune** aux deux disques — le
bord géométrique d'un ruban idéal. Le tessellateur, lui, pose un **quad** à
décalage perpendiculaire. Les deux droites diffèrent de `r·(Δr/L)²/2`. Corrigé,
avec la règle qui en sort écrite au code : **2b ne modélise pas un ruban, il
modélise CE QUE LE TESSELLATEUR ÉMET** — toute divergence de modèle est
multipliée par `zoomₐ`.

**(b) Mon instrument déplaçait ce qu'il mesurait.** Le banc lit l'écran par
export ; l'export renvoyait la caméra à la racine et la laissait redescendre. À
10^40 cela déplace la vue de ~10^30 px. C'est la dette B14, et c'est la raison —
la seule — pour laquelle un second sujet est dans ce diff.

**(c) Mon instrument mentait aussi par son fond.** `chasserBord` lit le fond au
pixel (2, 2). Quand 2b répond « plein », l'écran est uniformément encré : le coin
EST de l'encre, et l'instrument comptait alors zéro encre. Douze paliers ont été
lus « écran vide » alors que l'écran était **plein**.

**(d) Le signe d'un pan.** `panDirect` bouge la CAMÉRA ; mon recentrage éloignait
le bord au lieu de l'amener (mesuré : 505 → 610 pour une cible à 400).

**(e) Et une bascule prend des frames.** Lu trop tôt, le banc a mesuré
« 40 décades · étage 2 » — c'est-à-dire un zoom local à 5·10²⁰, hors de sa bande,
et un trait tracé là-dessus aurait porté un `drawZoom` gonflé de 2³². Le banc
fabriquait la profondeur qu'il croyait mesurer.

---

## 8. RISQUES ET QUESTIONS OUVERTES

1. **B21 — L'ARBITRAGE QUE JE REMONTE.** Au seuil, l'encre ancienne cesse de
   montrer son bord et devient de l'UNI, parce que 2,3·10⁻⁷ px de dessin
   multipliés par 2,8·10¹⁴ font 10⁹ px. Le §6.7 l'annonçait (« on voit de l'uni
   ou une arête exacte ») ; ce qui n'était pas annoncé, c'est qu'on **ne peut
   plus naviguer jusqu'au bord en plongeant**. Deux remèdes, aucun gratuit :
   (a) faire porter la bascule sur le **RATIO** (~2²²) au lieu de `log₂ zoomₐ`,
   là où l'écart × ratio reste sous le pixel — mais 2b remplacerait alors la
   loupe dans un régime que Reda a validé ; (b) faire reproduire à 2b la
   géométrie ÉMISE, calottes comprises (B22). **Je n'ai pris ni l'un ni
   l'autre** : c'est une décision de conception, pas une ligne.
2. **B22 — les calottes.** 2b modélise des cercles ; le tessellateur émet des
   96-gones, qui s'en écartent de `r × 5,4·10⁻⁴` — **trois ordres au-dessus** de
   l'écart mesuré en B21. Plonger sur un BOUT de trait exposerait donc un saut
   mille fois plus grand. **Non mesuré.** De même, la ligne centrale que 2b lit
   est celle du profil, quand le tessellateur dessine la SPLINE qui la subdivise.
3. **B20 — le rechargement en profondeur.** L'étage revient, le lieu non.
   Corriger demande de persister la pose LOCALE, ce qui change le SENS de trois
   champs du format : une tranche à part.
4. **B13/B16 deviennent plus dangereux, et je le signale.** Le cadre de sélection
   et l'aperçu de découpe projettent par la racine. Tant que Δ ≤ 1 leur erreur
   valait ~10¹⁴ px ; à Δ = 4 elle vaut ~10⁴⁰ px. Rien de nouveau
   qualitativement — mais l'équilibre « la poignée ne mord jamais, donc
   `layoutStrokeXform` n'est jamais atteint » repose sur un défaut, et il tient
   toujours par accident.
5. **`?legacy=1` n'est pas couvert.** `poserLoupe` ne retire du champ que sous
   `useChunks` ; en legacy le trait vit déjà sur un mesh individuel, et la
   branche d'arête de `layoutStroke` s'y applique telle quelle — **non joué**.
6. **La branche DENSE (`farMode`) ne pose aucune arête**, donc de l'encre
   ancienne visible dans une vue dense profonde reste rendue par le champ, avec
   des transforms hors domaine. **Non mesuré**, mur nommé.
7. **Le coût n'est pas mesuré.** `geoArete` fait un `bakeRadius` + un balayage
   O(points) + une poignée d'expansions par ré-ancrage — le même ordre que le
   `tessellateStroke` qu'il remplace, mais je n'ai pas de chiffre. `poserVue`
   gagne deux écritures de scalaire par appel (dette C1 étendue).
8. **La gomme pixel sur une arête** : le mesh écrit bien `Chunk.depthFor(order)`
   (le mur n°4 est respecté par construction, la ligne est inchangée), mais
   **aucun cas ne l'exerce à cette profondeur**.
9. **Aucun de ces bancs n'atteint le ressenti.** Rien ici ne dit que dessiner à
   10^40 est agréable — seulement que l'encre y naît, s'y voit, y reste, et que
   l'ancienne s'y rend exactement. Le gate est celui de Reda.

---

## 9. BANC POUR REDA — les gestes qui font SENTIR la tranche

Dans Chrome sur `npm run dev`, arbre = `66a8039` + `plan-t4.patch`.
**La prédiction : on peut descendre indéfiniment en dessinant, et rien d'autre ne
doit changer.**

1. **Le contrôle d'abord — `?seed=100000`** : trois traits, zoom, dézoom, pan.
   L'image doit être celle d'avant le patch, au pixel.
2. **LA DESCENTE, et l'ordre compte.** Document neuf.
   1. **Dézoomer** jusqu'à ×10⁻³ environ (HUD par la touche `d`), **panner d'un
      écran**, revenir à ×1 : on est à ~10⁶ unités de l'origine, là où la racine
      commence à être grossière.
   2. Tracer un trait bien visible **ici**.
   3. **Plonger dessus jusqu'à la butée** (le toast l'annonce), puis **tracer un
      second trait à côté**.
   4. **Recommencer 2c** : plonger jusqu'à la nouvelle butée, tracer. Cinq ou six
      fois. **C'est le geste de la tranche** : chaque trait rouvre le zoom, et
      l'échelle affichée doit franchir 10^15, 10^20, 10^30 sans jamais buter
      autrement que sur « il n'y a plus d'encre assez fine ici ».
   Ce qu'il faut regarder : **le trait qu'on vient de tracer est net à chaque
   palier**, et le HUD monte sans plafond.
3. **⚠️ LE POINT QUI VA SURPRENDRE, et je préfère qu'il soit vu que subi** :
   quand on plonge dans un trait ANCIEN (tracé plusieurs paliers plus haut),
   arrivé vers ×10¹⁵ **son bord disparaît et l'écran devient uniformément
   encré** — ou uniformément vide si l'on est du mauvais côté. Ce n'est pas une
   panne : c'est 2b qui répond « la fenêtre est entièrement dans l'encre », et à
   cette échelle c'est vrai (la fenêtre couvre 10⁻¹² pixel du trait). Mais on ne
   peut plus « suivre le bord » en plongeant. **C'est la dette B21, et c'est la
   question que je remonte** : faut-il que la bascule arrive plus tôt, quitte à
   ce que 2b remplace la loupe dans un régime déjà validé ?
4. **Recharger la page (⌘R) à grande profondeur** : l'échelle revient, **le lieu
   non** — l'écran est vide et il faut re-naviguer. C'est la dette B20, connue,
   non corrigée.
5. **Exporter en PNG à grande profondeur** : la vue ne doit **plus** sauter après
   l'export (c'était le cas avant ce patch — dette B14 soldée).
6. **Remonter à la racine puis replonger** au même endroit : l'encre profonde
   disparaît (elle est 2³² fois sous le pixel) et revient. Un aller-retour ne
   doit rien perdre.
7. **`?legacy=1`** sur le point 2 : c'est le trou de couverture n°5 ci-dessus, et
   c'est exactement ce que la main peut dire et pas la machine.

---

## 10. GEL ET NETTOYAGE

| pièce | chemin |
|---|---|
| **PATCH À COMMITTER** | `<scratchpad>/plan-t4.patch` — sha256 `dbc2048718…` — 10 fichiers, +1183/−92 ; `git apply --check` sans 3-way sur un `66a8039` vierge : exit 0 |
| **MANIFESTE, un sha par sortie** | `<scratchpad>/plan-t4.SHAS.txt` |
| sorties (25 fichiers) | `<scratchpad>/plan-t4/*.txt` — sain, sabotages S1/S2, A/B de huit bancs, journaux de diagnostic |
| banc neuf gelé | `<scratchpad>/plan-t4/banc-profondeur-sans-borne.mjs.gele` |
| src final | `<scratchpad>/plan-t4/etage.ts.final`, `camera.ts.final` |
| sonde hors navigateur | `<scratchpad>/plan-t4/sonde-modele.mjs` (à rejouer avec deux bundles esbuild) |

Serveurs 5330/5331 **arrêtés** (ports libres, vérifié) ; **5173 intact**. Jeton
rendu après vérification du propriétaire. Worktrees `wt-plan-t4-nu` et
`wt-verif-t4` **retirés** ; `/tmp/wt-plan-t4` **volontairement laissé en place**
pour les deux gardes. `/private/tmp/wt-enquete-parasites` (à quelqu'un d'autre)
**jamais touché**. Aucun `git worktree prune` n'a été lancé. Dépôt principal :
`git status` vide, HEAD `66a8039`, branche `vague10-theme`.

---

## 11. LEÇON PROPOSÉE POUR `docs/lecons-erreurs.md` (n°129) — au lead d'arbitrer

> **Une arithmétique exacte ne sert à rien si elle est exacte sur un AUTRE modèle
> que celui qui dessine.** (2026-08-21, plan-T4.) `evaluerArete` résout le pixel
> à 10^96 et retrouve le bord du tessellateur **au bit** sur un ruban de
> laboratoire — et pourtant, dans l'app, l'encre ancienne devenait uniformément
> pleine dès que 2b prenait la main. Cause : les deux décrivaient la silhouette
> par deux modèles différents (tangente commune contre quad perpendiculaire, puis
> cercle contre 96-gone), et un écart de **2,3·10⁻⁷ px de dessin** multiplié par
> le ratio fait **2,3·10⁹ px d'écran**. *Ce qu'il faut retenir* : au zoom
> profond, la question n'est jamais « mon calcul est-il exact ? » mais « exact
> **par rapport à quoi** ? » — et la seule réponse utile est « par rapport à la
> géométrie RÉELLEMENT ÉMISE ». Corollaire de méthode : le chiffre qui a tranché
> n'est venu ni d'une relecture ni d'un banc visuel, mais d'une sonde **hors
> navigateur** qui a comparé les deux producteurs de géométrie **sur les mêmes
> entrées** — trois lignes, un écart de `0,0e+0`, et le suspect changeait de camp.
