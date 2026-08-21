# T2b-2 / TRANCHE 4 — « LA LEVÉE DE LA NAISSANCE PROFONDE »

Agent `t2b2-t4`, 2026-08-21, 18:40 → 21:0x. **Aucun commit.** Dépôt principal
jamais modifié (vérifié propre à l'entrée et à la sortie : HEAD `3c524cd`,
branche `vague10-theme`, `git status` vide, plus aucun worktree). Serveur de
Reda (5173) jamais approché — les miens sont 5328 (patché) et 5329 (nu), tués.

> ## ⚠️ VERSION 2 — APRÈS LA GARDE **SRC**, QUI A RENDU **BLOQUANT ×3**
>
> Un seul motif, trois fois : **la triade rompue** à trois sites qui consommaient
> `ndNaissance()` en lisant ou en écrivant leur pose dans le repère de la RACINE.
> Le correctif tient en 3,5 lignes ; ce qu'il empêche, non.
>
> | # | site | ce qui se passait | correctif |
> |---|---|---|---|
> | **S-1** | `accrocherAuVoisin` | le point accroché était calculé DANS le nœud (`indexFor(ndAcc)`, `projeterSurTrait`) puis **projeté par la racine** — et cette valeur n'est pas affichée, `endStroke` l'ÉCRIT dans `livePoints`, donc dans la **géométrie enregistrée**. Ruler Snap + un second trait profond = un point à ~−5·10¹⁶ px, **corrompu sur le disque** | `noeudVersEcran(bx, by, ndAcc)` + le `null` qui existait déjà |
> | **S-2** | `fillLayer` | `p0x/p0y/scale` viennent de `viewWorldBounds` (racine) mais le `nd` passé était celui du REGARD : l'encre partait à 2³², **et** `drawZoomRacine(scale, nd)` gonflait `maxDrawZoomDoc` de 4·10⁹ — c'est-à-dire **désarmait la butée du constat n°22** pour la session, sur un simple « remplir le calque » | `0` : un remplissage dérivé de `viewWorldBounds` EST un décor de racine |
> | **S-3** | `installTexte` | même défaut : `texte.ts` vit entièrement en repère de racine (`bx/by` de `screenToWorld`, `zoomBase` = `cam.zoom`, treize projections par `worldToScreenX/Y`) | `0`, jusqu'à ce que la boîte de texte sache vivre dans un nœud |
>
> Les deux commentaires périmés cités par la garde (`main.ts` : « tant que
> `ndNaissance()` rend 0 ») sont mis **à l'état vrai**. `src/camera.ts` reste
> **INTOUCHÉ** — son commentaire périmé part au registre (B18) plutôt que de
> faire bouger un fichier dont le neutre se lit « il n'a pas changé ».
>
> **Le rouge de S-1 a désormais son cas** (le trou nommé par la garde : aucun
> banc ne jouait l'accroche profonde) — § 4ter du banc, avec son sabotage :
> `etendueEcran` passe de **200 px** à **5,0·10¹⁶ px**.
>
> Registre : **C1 re-portée** (le coût de `poserVue` est passé du relâché à LA
> FRAME, ≤ ~7 000 petits tableaux par frame au pire cas mixte, borné par
> `MAX_MOUNTED` et `SEUIL_EXACT` — non mesuré ; + le micro-gain du double appel
> d'`aChamp`), **B16** (l'aperçu de découpe posé par la racine : découper un
> trait profond le ferait disparaître — et l'équilibre `layoutStroke` /
> `layoutStrokeXform` / `layoutPreviewOf` est un accident, écrit comme tel),
> **B17** (l'orphelin du ⌘Z : un nœud matérialisé sans encre, quatre nombres
> inertes), **B18** (la prose de `camera.ts`).
>
> ## ⚠️ VERSION 2 — APRÈS LA GARDE DU BANC, QUI A RENDU **BLOQUANT ×6**
>
> Elle avait raison sur les six, et deux d'entre eux touchaient la valeur de
> preuve de toute la tranche. **Toutes les sorties du banc neuf ont été
> REJOUÉES** sur la version livrée — et rejouées une seconde fois après les
> correctifs de la garde src, d'où les chiffres de ce tableau, qui sont ceux du
> banc FINAL. Le `src` n'a pas bougé ENTRE la série de sabotages et le run sain
> final (`8cab177b…` de part et d'autre, et deux sorties saines au même sha).
>
> | # | ce que la garde a trouvé | ce que j'ai fait |
> |---|---|---|
> | **B1** | `np-sabS1.txt` avait été produit par une version ANTÉRIEURE du banc (le cas 5 y passait avec `nd [0,0]`, ce que l'assertion livrée rend impossible) — la n°127 **dans le manifeste censé la prévenir** | S1 **rejoué** sur le banc livré ; le § 6.c porte le bilan du banc FINAL (**18 OK · 13 KO**, contre 15/10 annoncés à la v1) ; le manifeste porte désormais **un sha de banc PAR sortie** |
> | **B2** | les cas 7 et 7bis (sélection et gomme profondes) n'avaient **jamais rougi** : S1 est le mauvais levier pour eux (naissance rabattue ⇒ la pioche trouve un trait de racine et travaille) | **sabotage S5 ajouté** — la PIOCHE parle de la racine (gomme + les 4 coins du lasso) : 7 rend `sélection 0`, 7bis `2 vivants`, **21 OK · 10 KO** sur le banc final |
> | **B3** | le cas 4bis était **VIDE au run sain** (`vus: 0`, la n°101/126) et le rapport citait le chiffre d'un AUTRE run (n°116) | l'instrument SALIT la caméra avant de lire (`precision()`), garde `vus ≥ 1` + bornes sur `pireEtendue` et `erreurPx` ; **effet mesuré : S2 fait maintenant rougir 3 cas au lieu de 2**, sur `erreurPx = 2,98·10⁹ px` |
> | **B4** | aucun pixel compté après le reload ni après l'aller-retour `.encre` — alors que le défaut que je venais de corriger est « document juste, écran vide » | trois cas neufs : **5quater** (après reload), **6ter** (après réimport), et **6** (prémisse : le décor rendu par le ⌘Z est celui qu'on croit) |
> | **B5** | ma phrase neuve dans `banc-etage.mjs` était **fausse** (n°118) : le § 11ter y recharge déjà sans `?seed=` | la moitié vraie gardée (la distance à l'origine), la fausse retirée et remplacée par le fait vérifié |
> | **B6** | le § BANC POUR REDA **ne montrerait rien** : dix écrans de pan valent 1,4·10⁴ unités, soit 0,28 px de quantification | § 9 point 2 **réécrit** : dézoom à ×10⁻³ **d'abord**, un écran de pan, retour à ×1, puis la plongée — chiffré (28 px à la butée) |
>
> Les réserves sont prises aussi : compteurs de non-joués **dérivés** (`CAS_TOTAL − joués`, et le dernier cas VÉRIFIE `CAS_TOTAL`), code de sortie 3 **dit** inatteignable ici, résolution bornée **des deux côtés** (n°107), saturation du cas 11 **écrite**, titre du 5ter resserré sur son assertion, branche morte `obsTout` retirée, ⌘Z **ré-asserté** avant les oracles de disque, la CP passe par `recharger()` du pilote, et **le banc est joué depuis le dépôt principal** — chemin à ESPACES, n°128 : joué, plus argumenté.

> ## VERDICT EN CINQ LIGNES
>
> 1. **L'épingle est levée et la promesse est TENUE, mesurée** : un trait tracé
>    à 5·10¹⁰ naît dans le nœud du regard, avec des coordonnées locales de
>    l'ordre de la dizaine, et sa **résolution représentable sous la pointe vaut
>    5,8·10⁻¹⁴ px d'écran contre 11,1 px pour le trait de racine du même
>    écran** — un rapport de 1,9·10¹⁴ mesuré dans le même run. Il se recharge, se
>    ré-exporte, se gomme, se sélectionne, s'accroche, disparaît proprement à la
>    remontée et revient au même nœud à la redescente. `banc:naissance-profonde`
>    (v2) : **31 OK · 0 KO · 1 contre-preuve jouée · 32/32 cas**, et **cinq
>    sabotages** qui le font rougir chacun là où il le promet.
> 2. **Le monde ordinaire est BIT-IDENTIQUE** : `banc:etage` (44/0, sha de sortie
>    `0299c360…`, le même que T3), `banc:rotation` (13/0), `banc:gestes` (23/0),
>    `banc:encre-noeuds` (15/0), `banc:loupe-vide` (4/0) rendent des sorties
>    **identiques au bit**. `banc:brosses` (7/0) et `banc:zoom-profond` (7 rouges
>    préexistants, même sha de titres) ne diffèrent que sur des lignes qui
>    bougent **aussi entre deux runs du même arbre** — mesuré, pas supposé.
> 3. **CINQ défauts que le brief ne nommait pas** — deux trouvés en mesurant,
>    trois par la garde src, tous rendus atteignables par la levée : (a) le
>    déclencheur de loupe (`aChamp`/`aRendu`) comparait une origine LOCALE à la
>    caméra de RACINE, posait une loupe vide sur tout trait profond et **le
>    faisait disparaître de l'écran pour de bon** ; (b) la butée du document
>    comparait un `drawZoom` local à un maximum de racine (8,6·10⁵ fois trop
>    bas) ; (c) l'ACCROCHE reprojetait par la racine un point qu'`endStroke`
>    ÉCRIT dans la géométrie — **une corruption qui part sur le disque** ; (d) le
>    remplissage et (e) le texte mariaient une géométrie de racine au nœud du
>    regard, ce qui **désarmait la butée** du constat n°22 pour la session.
>    Chacun a son sabotage et son rouge.
> 4. **Une ligne que j'avais écrite, et que mon propre sabotage a RÉFUTÉE** :
>    j'avais ajouté `dirty = true` à la bascule, sur le raisonnement « le layout
>    ne tourne que sous `dirty` ». C'est faux — `stack.layout(camera)` tourne à
>    CHAQUE frame (main.ts:17170). Retirée : `src/camera.ts` est identique à
>    HEAD.
> 5. **Ce que la levée casse et que je n'ai PAS corrigé, nommé au registre
>    versionné** : le CADRE et les POIGNÉES d'une sélection profonde sont
>    projetés depuis la racine, donc invisibles/injoignables (dette **B13**) —
>    déplacer marche, tourner et mettre à l'échelle non. C'est une tranche
>    courte, pas une ligne, et c'est **l'arbitrage que je remonte au lead**.

---

## 1. Résumé du diff

| | |
|---|---|
| **patch gelé (v3, celui à committer)** | `<scratchpad>/t2b2-t4-v3.patch` — sha256 `cce51c6de92a60e8de6bc7ee274dcc7cacd647c38f0002692166e075af6878b5` ; `git apply --check` **sans 3-way** sur un `3c524cd` vierge : exit 0 |
| fichiers | `src/main.ts` (+203/−54) · `bancs/banc-naissance-profonde.mjs` (**neuf**, 893 l.) · `bancs/banc-etage.mjs` (+10/−6, **commentaire pur — vérifié par filtre**) · `docs/dettes-zoom-phase2.md` (+102/−8) · `package.json` (+2/−1) |
| base | `3c524cd` — `git log 3c524cd..HEAD -- src/ bancs/` est **vide** : personne n'a committé sous moi |
| `src/camera.ts` | **INCHANGÉ** (sha `960762d4…` = HEAD) — et c'est une propriété du diff, pas un hasard : voir le § 7 (c) et la dette B18 |
| versions périmées | `t2b2-t4-v1-PERIME.patch` (relu par les deux gardes) · `t2b2-t4-v2-PERIME.patch` (relu par les deux deltas) |

**Ce que ça fait, en trois lignes.** `ndNaissance()` rend le nœud de la caméra :
l'encre naît dans le référentiel de la profondeur où on la trace, et son nœud
devient persistant. Trois refus jusque-là morts deviennent atteignables et
propres (le trait de fin d'`endStroke` saute au nettoyage au lieu de sortir,
`startXform` n'arme plus rien avant son refus, le glissement refusé consomme
quand même sa position). Et deux comparaisons qui mêlaient le repère local et
celui de la racine — le déclencheur de ré-ancrage et la butée de zoom du
document — parlent désormais du nœud de leur trait.

### Le diff, ligne par ligne (10 changements de comportement, 1 de doc, 2 bancs)

| # | site | ce qui change |
|---|---|---|
| 1 | `ndNaissance()` | `return 0` → `return camera.node` |
| **S-1** | `accrocherAuVoisin` | le point rendu se projette depuis `ndAcc` (`noeudVersEcran`), plus depuis la racine — **il part dans la géométrie enregistrée** |
| **S-2** | `fillLayer` | `0` au lieu de `ndNaissance()` : l'emprise vient de `viewWorldBounds`, donc de la racine |
| **S-3** | `installTexte` | `0` idem : la boîte de texte vit entièrement en repère de racine |
| 2 | `endStroke` | bloc étiqueté `finTrait:` ; le refus fait `break finTrait` au lieu de `return` (**dette B1**) |
| 3 | `startXform` | `xforming`/`xHandle`/`xStartBox` DESCENDUS sous le refus (**dette B2**) |
| 4 | `pointermove` du drag | le refus met `moveLastX/Y` à jour avant de sortir (**dette B3**) |
| 5 | `drawZoomRacine()` (neuf) + `addStroke` + `recalculerPlafondZoom` | la butée du document compare des `drawZoom` en unités de RACINE (**n°50**) |
| 6 | `aChamp` / `aRendu` | le déclencheur de loupe parle du nœud du trait (**le défaut qui faisait disparaître l'encre**) |
| 7 | semis `?seed=` | une phrase : pourquoi ce `0` littéral n'est PAS une naissance vive |
| 8 | deux commentaires de `main.ts` | « tant que `ndNaissance()` rend 0 » mis à l'état VRAI (n°116/118) |

---

## 2. L'INVENTAIRE DES SITES DE NAISSANCE — demandé par le brief, fait par grep

`addStroke` est la **porte unique** de création d'un `StrokeRec` (vérifié :
`strokes.push` n'apparaît qu'en son sein dans `main.ts` ; les deux autres
occurrences du dépôt sont le lecteur `.encre` et les auto-tests d'`order.ts`).
Ses **treize** sites d'appel, classés :

| classe | sites | `nd` passé | verdict |
|---|---|---|---|
| **naissance VIVE** | `endStroke` (15415), remplissage `fillLayer` (13929), texte (19285) | `ndNaissance()` | **les trois passent par la porte** — rien à convertir, T1 les avait déjà câblés |
| **héritage** | découpe (5427), fusion (9360), duplication de calque (13817, 16351), fusion de calques (16466), répliques de symétrie (15164), bandes sœurs de gomme (15224) | `s.nd ?? 0` / `rec.nd ?? 0` / `a.nd ?? 0` | corrects, et ils DOIVENT le rester : un morceau hérite du nœud de son parent, pas de celui du regard |
| **restauration** | disque (16095), `.encre` (18069) | `ndRestaure(...)` | corrects |
| **décor** | semis `?seed=` (15940) | `0` littéral | **le seul `0` littéral restant** — décor de racine posé avant tout zoom ; une phrase l'écrit au code |

**QuickShape n'est pas un site de naissance** : il réécrit `livePoints` (en px
écran) et laisse `endStroke` finaliser. Vérifié au grep (`linePoints` /
`ellipsePoints` n'apparaissent que dans le `pointermove`).

---

## 3. LA MATÉRIALISATION — vérifiée aux DEUX voies

La plomberie de T3 est réelle et je l'ai exercée, pas relue :

- `addStroke` → `camera.table.materialiser(nd)` puis
  `persist.markNoeuds(camera.table.entrees())` quand `nd !== 0` (main.ts:15098).
- **IndexedDB** : `Lot.noeuds` part dans la MÊME transaction que les traits et
  est repris avec eux sur un `abort`. Mesuré au § 5 du banc : après un
  rechargement complet de la page, la table porte `[{id:1,parent:0,ox:999960,
  oy:1000000}]` et le trait revient à `nd = 1`, `ndInconnus = 0`.
- **`.encre`** : mesuré au § 6 du banc, sur de l'encre **réellement née
  profonde** (là où `banc:encre-noeuds` doit fabriquer son fichier à la main) —
  export → import → 2 traits, `nd [null, 1]`, table de taille 2, 0 rabattu.
- La sonde `noeuds().entrees` prouve la matérialisation elle-même (§ 2bis) : le
  nœud n'est plus provisoire, donc il ENTRERA au fichier. Sous le sabotage S1
  elle rend `entrees []` — le cas rougit.

---

## 4. AUTO-CHECKLIST §2 — les six classes, sur CE diff

### 1. Unités (n°50) — la classe qui a mordu deux fois ici

| expression ajoutée/modifiée | membre gauche | membre droit | verdict |
|---|---|---|---|
| `ndNaissance()` → `camera.node` | un id de nœud | — | pas une comparaison ; c'est la SOURCE dont sortent les trois grandeurs du trait (pose par `ecranVersNoeud(fx, fy, ndNe)`, échelle par `camera.vueZoom` lue juste après, nœud par `ndNe`) — **la triade du même nœud, par construction** |
| `drawZoomRacine(dz, nd)` = `dz × 2^(E·étage)` | px de dessin / unité du nœud | facteur dyadique sans dimension | → px de dessin / unité de **racine**, l'unité de `maxDrawZoomDoc` et de `plafondZoom` (que `zoomAt` compare au zoom TOTAL, son doc-comment le dit) |
| `dzRacine > maxDrawZoomDoc` | racine | racine | **homogène — c'est le correctif** ; avant, un `drawZoom` local (≈ 11,6) était comparé au maximum d'un document de racine |
| `aChamp` : `(s.originX − camera.vueX) × camera.vueZoom` | unités du nœud de `s` | px écran / unité du même nœud (posé par `poserVue(s.nd)`) | → **px écran**, homogène. Avant : origine locale − caméra de racine, × zoom de racine |
| `aRendu` : idem avec `ancreX(s)` | ancre du rendu | idem | homogène **pour un trait de racine** ; la combinaison mixte (ancre de loupe en unités de racine sur un trait profond) est **inatteignable** depuis que le trait profond ne prend plus de loupe — dette **B15**, écrite au code et au registre |
| `moveLastX = e.clientX` (refus B3) | px écran | px écran | homogène (recopie de la ligne qui suit) |

**Le neutre pour l'encre de racine est prouvé par construction ET par mesure** :
`poserVue(0)` recopie la pose quand la caméra est à la racine, et compose par le
même parcours que les accesseurs sinon (démontré au jalon T1, § 2.1) — d'où les
cinq sorties de banc bit-identiques.

### 2. État transitoire (n°49)

**Aucun drapeau nouveau** — ni sur un trait, ni sur un calque, ni au module. Le
diff ne touche ni `refreshVisible` (ses deux branches), ni `processMountQueue`,
ni la purge de `mounted`, ni `compose`, ni les tuiles, ni les vignettes.

Ce qui change, ce sont **trois chemins de SORTIE**, et c'est le cœur de B1-B3 :

| sortie | avant | après | vérifié |
|---|---|---|---|
| `endStroke`, refus de nœud | `return` APRÈS `drawing = false`, AVANT `livePoints = []`, `liveMesh.visible = false`, `liveEraseMesh.visible = false`, `cacherRepliquesVives()`, `liveIsErase = false`, `eraseScope = null`, `liveDirty = false`, `cumulPressionActif = false`, `finQuickShape()` | `break finTrait` → **les dix mêmes lignes s'exécutent** | inatteignable (`poserVue(camera.node)` ne refuse jamais) — écrit juste quand même |
| `startXform`, refus | `xforming`/`xHandle`/`xStartBox` déjà posés | rien n'est armé | **atteignable**, joué : § 8 du banc (⌘A sur racine+profond), et le geste suivant réussit (§ 8quater) |
| `pointermove` du drag, refus | `moveLast*` périmés → delta cumulé au move suivant | position consommée | atteignable en théorie (la sélection redevient homogène en cours de geste) ; le posé, lui, ne peut plus ARMER un drag à cheval (`dansBoite` refuse déjà, T1) |

Les sorties de geste qui remettent tout à faux (`pointerup`, `pointercancel`,
Échap, Suppr, ⌘Z, changement d'outil, `abortGestures`, `window.blur`) sont
**inchangées** — le diff n'ajoute rien à éteindre.

### 3. TDZ (n°11)

**Aucune `const`/`let` ajoutée au niveau module**, aucune variable ajoutée à
`clearSelection` ni à un callback de `tools.install`. `drawZoomRacine` est une
**déclaration de fonction** (hoistée), déclarée au-dessus d'`addStroke` et des
chemins de chargement, comme `maxDrawZoomDoc` juste avant elle (dont le
commentaire cite déjà la n°11). `ndNaissance` lit désormais la liaison de module
`camera`, déclarée **ligne 829** — soit 2 178 lignes plus haut, et bien avant
`tools.install` ; ses appelants (`endStroke`, `fillLayer`, `installTexte`,
`accrocherAuVoisin`) ne s'exécutent que sur un geste. `ETAGE_E` est un `import`,
évalué avant le corps du module. **Le couloir `tools.install → clearSelection`
n'est pas traversé** (vérifié : ni `clearSelection` ni ce qu'elle appelle ne
touche aux fonctions modifiées).

### 4. Boucle de travail de fond (n°33/50)

**Déroulé « après convergence + un trait de plus »**, fait explicitement :

- La **bascule d'étage** ne peut être déclenchée que par la caméra
  (`basculer()` ne lit que le zoom local) et son hystérésis est de 11 crans.
  `ndNaissance()` la LIT, ne l'écrit jamais. Aucun ré-armement possible.
- La **matérialisation** est idempotente (`provisoires.delete`) et ne se
  déclenche qu'à la création d'un trait — jamais par frame.
- `drawZoomRacine` est appelée **une fois par trait créé** (et court-circuite à
  la racine) et une fois par trait au rechargement. Aucun effet de bord.
- Le correctif d'`aChamp` **va dans le sens de la n°33** : c'est lui qui
  supprime le cycle mesuré « loupe posée sur un trait profond → fenêtre vide →
  champ vidé ». Le compteur `reancrage().poses` passe de **2 à 0** sur le même
  scénario (sonde `t4c`), et `retess` reste à 0.
- **Mesure du non-ré-armement** : `banc:zoom-profond` assert « 0
  re-tessellation » et « ≤ 1 par frame de pan » — **même verdict des deux
  côtés**, sur trois runs.

### 5. Fondu et geste (n°47/41)

**Sans objet, argumenté.** Le diff ne contient ni `fade`, ni `epoch`, ni remise
à zéro d'apparition ; il ne change pas ce qui se DÉPLACE (`moveStrokes` reçoit
les mêmes deltas), et l'undo/redo n'est pas touché — le § 7ter du banc le
vérifie au document (⌘Z ramène le trait AVEC son nœud). Le banc attend des
**millisecondes réelles** partout (`setTimeout` + `frame()`), et l'attente du
débounce de persistance est de 1 500 ms pour un débounce de 800.

### 6. Vérité document vs état de rendu (n°48/43)

Le banc neuf pose **les deux questions séparément**, et c'est ce qui a permis de
trouver le défaut : le DOCUMENT disait `nd = 1` (juste) pendant que l'ÉCRAN ne
montrait rien. Il lit donc `__encre.strokes[]`, `noeuds()`, `galerieDoc()
.empreinte` pour l'existence, et l'EXPORT (pixels comptés) pour la visibilité —
jamais un compteur de meshes pour affirmer qu'on voit quelque chose.

**Seuils atteignables dans le domaine réel** : `≤ 0,1 px` de résolution (mesuré
5,8·10⁻¹⁴, treize ordres de marge), `A ≤ 8,4·10⁵ px` (mesuré 3,2·10²),
`≥ 200 px` d'encre (mesuré 4 246). Aucun n'est satisfait « de justesse ».

---

## 5. Construction

```
npx tsc --noEmit  → exit 0
npm run build     → exit 0   (built in 2,05 s)
```

---

## 6. Mesures — les deux mondes, ligne à ligne

Jeton pris à **18:58** (load 1 min 1,91 · idle 91,9 %), libéré par un trap
vérifiant le propriétaire. Deux worktrees, `node_modules` clonés APFS (`cp -Rc`),
deux serveurs Vite **5328** (patché) / **5329** (nu) chauffés par `curl` en
boucle (chauds au tour 1), **jamais 5173**. Bancs joués **séquentiellement** (un
seul Chrome headless vivant), **depuis le dépôt principal** — donc le même
instrument des deux côtés et depuis le chemin à ESPACES (n°128). Idle avant
chaque bloc : **95,4 % à 97,2 %** (seuil déterministe 35 %, seuil de TEMPS 70 % :
les deux tenus partout).

### 6.a MONDE ORDINAIRE — le tableau

| banc | PATCHÉ | NU | verdict |
|---|---|---|---|
| `banc:etage` | **44 OK · 0 KO · 2 CP** | **44 OK · 0 KO · 2 CP** | **BIT-IDENTIQUE** — sha `0299c360…` des deux côtés, **et c'est le même sha que T3 avait relevé** ; ses 4 cas NEUTRE comparent 327 champs au témoin `78dfc74` (direct/composite/legacy/farMode), 0 écart |
| `banc:rotation` | 13 OK · 0 KO · 2 CP | idem | **BIT-IDENTIQUE** (`8f00c5e1…`) |
| `banc:gestes` | 23 OK · 0 KO · 3 CP | idem | **BIT-IDENTIQUE** (`3b246cf2…`) |
| `banc:encre-noeuds` | 15 OK · 0 KO · 1 CP | idem | **BIT-IDENTIQUE** (`bca00c9a…`) |
| `banc:loupe-vide` | 4 OK · 0 KO · 1 CP | idem | **BIT-IDENTIQUE** (`7a5a052a…`) |
| `banc:brosses` | 7 OK · 0 KO · 2 CP | idem | mêmes bilans ; **2 compteurs bougent** (fusain 1783/1779, pinceauSouple 1175/1176) — et ils bougent **aussi entre deux runs du NU** (fusain 1779 → 1784, pinceauSec 1324 → 1323) : bruit stochastique des brosses à grain, pas un effet de la tranche |
| `banc:zoom-profond` | 6/0 · 55/2 · 12/3 · 3/0 · 12/2 · 5/0 | **identiques** | mêmes six bilans, **même sha des titres de rouges** (`24b154bd…`), 7 rouges préexistants |
| `banc:texte` (v2) | 12 OK · 0 KO · 2 CP | idem | **BIT-IDENTIQUE** — il traverse `installTexte`, le site S-3 |
| `banc:visee` (v2) | 10 OK · 0 KO · 2 CP | idem | **BIT-IDENTIQUE** — il traverse la pioche et l'accroche, les sites S-1 et B2 |

⚠️ **Les trois correctifs de la garde src changent `src/main.ts` : `banc:etage`,
`banc:texte` et `banc:visee` ont donc été REJOUÉS après eux**, en A/B, et
`banc:etage` rend toujours le sha `0299c360…` — celui de T3 et celui de ma v1.
Les quatre autres bancs du monde ordinaire n'ont pas été rejoués : leur
équivalence à la racine est démontrée (`noeudVersEcran(…, 0)` ≡
`worldToScreenX/Y` opérande pour opérande ; `0` ≡ `ndNaissance()` quand
`node === 0`), et `banc:etage` la re-mesure au bit sur 327 champs.

**Le contrôle qui tranche pour le zoom profond** : les lignes qui diffèrent
entre les deux ARBRES sont `{120, 146, 148, 162, 163, 164, 289, 290}` — et
celles qui diffèrent entre **deux runs du même arbre NU** sont **exactement le
même ensemble**. Ce sont des mesures de temps (majorants de frame, seaux de
phase) et un `pireA` au 5ᵉ chiffre. Aucun verdict ne bouge.

### 6.b MONDE PROFOND — le banc neuf, cas par cas (31 OK · 0 KO · 1 CP · 32/32 cas)

Décor : document VIDE (persistance vivante, base éphémère du contexte
Playwright), caméra portée à **10⁶ unités de l'origine du monde** — *obligatoire :
près de l'origine la racine est déjà exacte, et le banc ne mesurerait rien* —,
un trait de RACINE, puis plongée à **5·10¹⁰** (au-delà de la bascule 2³², sous la
butée 10¹¹ d'un document tracé à ×1), puis un trait PROFOND.

| § | ce qui est prouvé | mesure |
|---|---|---|
| 1 | la caméra a basculé | `node 1 · etage 1 · zoomLocal 11,64 · bascules 1` |
| 2 | le trait naît dans le nœud du regard | `nd du neuf 1 · nd de l'ancien undefined` |
| 2bis | le nœud est MATÉRIALISÉ | `entrees [{id:1,parent:0,ox:999960,oy:1000000}]` |
| **3** | **la résolution sous la pointe, dans le nœud** | **5,757·10⁻¹⁴ px** (origine locale −22,27) |
| **3bis** | **le contraste, même écran, même run** | **racine 11,10 px · profond 5,757·10⁻¹⁴ px · rapport 1,93·10¹⁴** |
| 3ter | `A` tient sous le seuil de la phase 1 | `A profond 3,23·10² px` (loupe false) vs `A racine 1,62·10¹³ px` |
| 4 | l'encre du geste est À L'ÉCRAN (pas seulement au document) | 4 246 px non-fond dans la bande |
| 4ter | **prémisse** : l'accroche est ARMÉE, par son bouton | `traits: true · seuil 10 px` |
| **4ter-bis** | **l'accroche MORD en profondeur, et sa géométrie reste FINIE** | **200,000 px** d'étendue écran — le bout RAMENÉ sur son voisin (195 px sans morsure, 5,0·10¹⁶ px si le repère est faux) |
| 4ter-ter | …et le décor revient à deux traits, accroche désarmée | `2 traits · nd [0,1] · accroche false` |
| 4bis | `precisionEcran()` **a regardé**, et ce qu'elle publie tient | `vus 1 · pireEtendue 618 px · erreurPx 3,7·10⁻⁵ · source « etendue »` (l'instrument est lu APRÈS avoir sali la caméra — sans quoi il rend `vus: 0` et son zéro se lit comme une bonne nouvelle) |
| 11 | **la butée du document suit l'encre profonde** | plafond `1,000·10¹⁵` (attendu `min(10¹¹ × 5·10¹⁰, MAX_ZOOM)`) |
| 10 | le garde-fou borne Δ à 1 | zoom poussé à 10¹⁵ → `etage 1`, `log2 49,83` |
| 9 | à la racine, l'encre profonde ne se voit plus | bande à **0 px** (contre 4 246 en profondeur) |
| 9bis | en redescendant, elle revient au MÊME nœud | `node 1` ré-adopté · 4 246 px · table 2 |
| 7 | le trait profond se SÉLECTIONNE | sélection 1 |
| 7bis | …et se GOMME (mode « stroke » affirmé) | 1 vivant, le profond est parti |
| 7ter | ⌘Z le ramène AVEC son nœud | `nd [null, 1]` |
| 8 | une sélection À CHEVAL existe (⌘A) | sélection 2, deux nœuds |
| 8bis | **le glissement à cheval ne déplace RIEN** | origines identiques **AU BIT** |
| 8ter | aucun résidu d'état | `enAttente 0 · nudge false · aucun trait créé` |
| 8quater | **le geste SUIVANT réussit** | `−2,226980·10¹ → −1,196188·10¹` |
| 6 | **prémisse** : le décor rendu par le ⌘Z est celui qu'on croit | `2 traits · nd [0,1] · 4 246 px` |
| 6bis | aller-retour `.encre` sur du VRAI | `ok · 2 traits · nd [null,1] · table 2 · 0 rabattu` |
| 6ter | **…et l'encre RÉIMPORTÉE se VOIT** | 4 246 px |
| 5 | **rechargement IndexedDB** | `2 traits · nd [0,1] · table 2 · 0 rabattu` |
| 5bis | la géométrie est celle qu'on avait posée | empreinte `189f9b13` → `189f9b13` |
| 5ter | la caméra rechargée se retrouve dans le MÊME nœud | `node 1`, zoom total à ± 1 % |
| 5quater | **…et l'encre rechargée se VOIT** | 4 246 px |
| CP | un document plat ne porte aucun nœud | **TOMBE (bon)** |
| — | le banc a joué tous ses cas | `29/29` (le compte des non-joués en dépend) |

**Reproductibilité mesurée** : le run sain joué APRÈS les quatre sabotages rend
une sortie **strictement identique** (`diff` vide) à celui d'avant — le src est
donc bien revenu au bit, et le banc ne dépend d'aucun état de session.

### 6.c LES SABOTAGES — je casse ma propre levée

**Tous rejoués sur le banc LIVRÉ** (`064ff696…`) et sur le src LIVRÉ — c'est la
correction B1 : une série avait été produite par une version antérieure de
l'instrument, et le manifeste ne portait qu'un seul sha de banc pour toutes ses
sorties. Le tableau ci-dessous est celui de la **v2 finale** (les bilans de la
série intermédiaire sont conservés dans `t2b2-t4/v2/`, déclarés périmés).

| sabotage | sha du src | résultat (banc `064ff696…`) |
|---|---|---|
| **S1** `ndNaissance() → 0` | `7d145f6f…` | **18 OK · 13 KO** |
| **S2** `aChamp` au repère de racine | `f033354a…` | **28 OK · 3 KO** |
| **S3** `dzRacine = drawZoom` | `65636dcb…` | **30 OK · 1 KO** (le § 11, seul) |
| **S5** la PIOCHE parle de la racine | `be180576…` | **21 OK · 10 KO** — dont **7** (`sélection 0`) et **7bis** (`2 vivants`) |
| **S6** l'ACCROCHE reprojette par la racine | `9e7624e2…` | **30 OK · 1 KO** — le § 4ter-bis passe de **200 px** à **5,0·10¹⁶ px** d'étendue écran |

**Et le rouge inexpliqué de la série intermédiaire a disparu** : sous S3, le
§ 6ter tombait à 0 px ; sur le banc livré il est vert et **seul le § 11 rougit**.
La cause était donc bien l'effet de séquence que je soupçonnais (le cas
d'accroche inséré depuis change ce qui précède l'import), et non un comportement
stable. Je le laisse écrit au § 8.9 : une sortie décrit une version (n°116).

Le détail de la série intermédiaire, pour mémoire :

| sabotage | sha du src | résultat |
|---|---|---|
| **S1** `ndNaissance() → 0` | `e9c9cced…` | **16 OK · 12 KO** — rougissent : 2, 2bis, 3, 3bis, 9bis, 7ter, 8, 8bis, 8quater, **6**, **6bis**, **5**. Les deux derniers ne rougissaient PAS avant les gardes de prémisse ajoutées (« au moins un `nd ≠ 0` », « le décor est celui qu'on croit ») : sans elles, « mêmes nœuds avant et après » est vrai d'un document tout plat. |
| **S2** `aChamp` revient au repère de racine | `465e6aed…` | **25 OK · 3 KO** — le § 4 tombe à **0 px d'encre à l'écran**, le § 9 perd sa prémisse, et le § 4bis **durci** attrape la cause en clair : `pireA 5,0·10¹⁶ · erreurPx 2,98·10⁹ px`. C'est le défaut réel, reproduit à la demande. |
| **S3** `dzRacine = drawZoom` | `277976ca…` | **26 OK · 2 KO** — le § 11 rend **1,164·10¹²** au lieu de 10¹⁵ (butée **860 000 fois trop basse**) ; et le § 6ter tombe à 0 px, ce que **je n'explique pas** (voir § 8.9). |
| **S5** la PIOCHE parle de la racine (6 sites : `eraseAt` ×2 branches, les 4 coins de `selectionCandidates`) | `3a37c014…` | **17 OK · 11 KO** — et c'est le levier que la garde réclamait : **7 rend `sélection 0`**, **7bis `2 vivants`** (la gomme ne trouve plus rien), puis la cascade emporte 7ter, 8, 8ter, 8quater, 6, 6bis, 6ter, 5, 5quater. |
| **S4** `dirty = true` retiré de `basculer()` | (camera.ts) | **le banc reste VERT et l'écran aussi** (capture à l'appui) → **ma ligne était inutile, je l'ai retirée**. |

`src` restauré au bit après chaque sabotage (`8e88e1e6…` vérifié), et le run sain
final le CONFIRME par sa sortie identique à celle d'avant la série.

---

## 7. LES DEUX DÉFAUTS TROUVÉS EN MESURANT — l'histoire, sans lissage

**(a) L'encre profonde disparaissait de l'écran.** Le premier run du banc a rendu
« 0 px d'encre » alors que la capture d'écran montrait le trait, net, à sa place.
Trois sondes plus tard : après un export, `f.layer.children` était **vide** et le
trait portait `loupe: true`, `poses: 2`. Cause : `aChamp(s)` calcule
`|s.originX − camera.x| × camera.zoom` — une origine LOCALE contre la caméra de
RACINE. Pour un trait profond, `A` valait ~10¹⁶ px : le déclencheur posait une
loupe, `poserLoupe` sortait le trait de son champ de chunks, et la fenêtre
tessellée (elle aussi en unités de racine) ne contenait rien. **Un trait juste au
document, invisible à l'écran, définitivement.** C'est exactement le motif du
bloquant de la garde T1 (un site converti à moitié), mais dans un DÉCLENCHEUR et
non dans un rendu — d'où son invisibilité aux relectures : `layoutStroke` avait
bien été converti, son voisin non.

**(b) La butée du document se refermait.** `plafondZoom = RATIO_MAX ×
maxDrawZoomDoc` est une grandeur de racine (`zoomAt` la compare au zoom TOTAL,
et son doc-comment le dit). Un trait né à 5·10¹⁰ porte un `drawZoom` LOCAL de
11,6 : la butée passait de 10¹⁵ à 1,16·10¹². Toujours au-dessus du zoom courant,
donc **jamais bloquant tout de suite** — c'est le genre de faux qui se découvre
trois tranches plus tard. Corrigé aux DEUX sites (`addStroke` et son jumeau
`recalculerPlafondZoom`, n°115).

**(c) Et une ligne de moi, réfutée par mon propre sabotage.** J'avais ajouté
`this.dirty = true` dans `basculer()` en raisonnant « le layout ne tourne que
sous `dirty`, donc un champ caché par une remontée ne sera jamais remontré ». Le
sabotage S4 l'a démentie : `stack.layout(camera)` tourne à **chaque frame**
(main.ts:17170, hors du bloc `dirty`). La ligne était du code non justifié dans
une zone minée — retirée. **`src/camera.ts` est identique à HEAD.**

---

## 8. Risques et questions ouvertes — sans lissage

1. **B13, ET C'EST L'ARBITRAGE QUE JE REMONTE.** Le cadre bleu et les huit
   poignées d'une sélection PROFONDE sont projetés par `camera.worldToScreenX/Y`
   (racine) sur une boîte en unités de nœud : ils partent à ~10¹⁴ px. Ce qui
   marche : la teinte de sélection, le déplacement, la gomme, Suppr, ⌘Z (tous
   mesurés). Ce qui ne marche pas : **voir le cadre, tourner, mettre à
   l'échelle**, et `recentrerSelection` enverrait la caméra à 2³² de sa place.
   Correctif = la triade de T1/T2 sur 5-6 sites, mais `ndCommun(selected)` est en
   O(|sélection|) et ces sites tournent PAR FRAME : il faut mémoriser le nœud de
   la sélection à sa formation. **Une tranche courte, pas une ligne** — et je ne
   l'ai pas prise (mono-sujet). Versée au registre.
2. **B14 — un export fait sauter la vue de ~3 px** en profondeur : `exporter.ts`
   restaure sa pose par les setters, qui appellent `racine()`, et la re-descente
   reconvertit vers le bas (§6.2-3). L'encre ne bouge pas, le rendu se rétablit
   seul (mesuré) ; c'est la VUE qui sursaute. Versée.
3. **B15 — la loupe de la phase 1 reste en unités de racine.** Cohérent
   aujourd'hui (un trait profond n'en prend plus), atteignable dès Δ ≥ 2. Versée.
4. **B6 non soldée, et c'est argumenté** (les deux remèdes coûtent plus que la
   dette : un jumeau de règle n°66, ou un tampon d'état partagé n°49, pour une
   allocation par frappe clavier). Le brief disait « si trivial » : ça ne l'est
   pas.
5. **Le refus à cheval est SILENCIEUX**, et je n'ai pas mis de toast. `toast()`
   existe et sert déjà aux refus d'usage — mais les trois sites de refus sont un
   `pointerdown`, un `pointermove` et une frappe clavier : écrire dans le DOM
   depuis les deux premiers est un interdit du chemin pointeur→pixel, et parler
   depuis le seul troisième serait une asymétrie inexplicable. **Le refus est
   donc propre mais muet** — ce qui frotte contre la règle UX de Reda (« jamais
   d'état sans indicateur »). À trancher avec B13, qui touche les mêmes sites.
6. **Ce que ce banc ne couvre pas** : un seul trait profond, un seul calque, pas
   de `?legacy=1`, pas de canevas TOURNÉ en profondeur, pas de gomme PIXEL
   profonde, pas de découpe/ciseaux profonds, pas de Thickness Lock profond (les
   traits verrouillés sont filtrés par `lockedStrokes`, dont la boucle lit encore
   `camera.zoom` et les bbox de racine — **non vérifié, non corrigé, je le
   signale**).
7. **La profondeur reste bornée à Δ = 1** (garde-fou `log₂ zoomₐ ≤ 48`, vérifié
   au § 10). Entre 2⁴⁸ (2,8·10¹⁴) et MAX_ZOOM (10¹⁵), la caméra ne bascule plus
   et l'encre y naîtrait de nouveau à la RACINE, mal résolue. C'est le
   comportement de T1, inchangé — mais il devient visible maintenant qu'on peut
   y dessiner. À nommer au dossier de gate.
8. **Aucun de ces bancs n'atteint le ressenti.** Rien ici ne dit que dessiner à
   10¹⁰ est agréable, seulement que l'encre naît au bon endroit, s'y voit, y
   reste et y revient. Le gate est celui de Reda.
9. **UN ROUGE DE SABOTAGE QUE JE N'EXPLIQUE PAS.** Sous **S3** (la butée
   calculée sur un `drawZoom` local), le § 6ter — l'encre après réimport
   `.encre` — tombe à **0 px**, alors que le § 6 qui le précède est vert à
   4 246 px et que les cas de disque qui le suivent sont verts eux aussi. J'ai
   écrit une sonde dédiée (`<scratchpad>/sonde-t4d.mjs`) : sous le MÊME sabotage,
   un import isolé laisse le trait profond en place (`nd 1`, champ à 1 enfant
   visible, caméra au nœud 1). Le rouge vient donc de l'INTERACTION avec ce que
   le banc a fait avant (le § 10 pousse le zoom à la butée, qui vaut 1,16·10¹² au
   lieu de 10¹⁵ sous ce sabotage), et je n'ai pas isolé le mécanisme. **Il ne
   décrit pas le code livré** — le run sain rend 4 246 px, deux fois — mais je
   ne le présente pas comme compris.
   **Suite (banc final)** : ce rouge NE SE REPRODUIT PLUS — sous S3, seul le
   § 11 rougit. Mais la garde du banc a raison de ne pas clore : un cas a changé
   de verdict parce qu'un AUTRE s'est inséré avant lui, ce qui est une
   dépendance à l'ORDRE, et elle reste POSSIBLE (n°102/120). La sonde qui
   trancherait — rejouer le banc livré sous S3 en sautant le seul bloc
   d'accroche — est décrite ici et **NON JOUÉE**. L'entrée part au registre.
10. **Ce que la nouvelle série de sabotages n'a PAS couvert** : le § 5quater et
    le § 6ter restent verts sous S1 (l'encre née à la racine se voit aussi), donc
    la VISIBILITÉ après disque ne discrimine pas la profondeur — elle ferme
    l'autre moitié de la n°48 (« un `nd` juste sur une encre que personne ne
    voit »), et c'est S2/S5 qui la font rougir.

---

## 9. Banc pour Reda — les gestes qui font SENTIR la levée

Dans Chrome sur `npm run dev`, arbre = `3c524cd` + `t2b2-t4.patch`.
**La prédiction : dessiner très profond doit devenir NET, et rien d'autre ne doit
changer.**

1. **Le contrôle d'abord — `?seed=100000`** : dessiner trois traits, zoomer,
   dézoomer, panner. L'image doit être celle d'avant le patch, au pixel.
2. **LE GESTE DE LA TRANCHE — et l'ordre des quatre mouvements COMPTE.**
   Ma première version disait « panner une dizaine d'écrans » : **ça n'aurait
   rien montré**, et c'est chiffré — dix écrans à ×1 valent 1,3·10⁴ unités de
   monde, soit une quantification de **0,28 px** à la butée. Invisible. Il faut
   atteindre ~10⁶ unités, et à ×1 c'est 780 écrans de pan. D'où le dézoom :

   1. Document **neuf**. **Dézoomer fort**, jusqu'à ce que le HUD (touche `d`)
      affiche environ **×10⁻³** — une vingtaine de crans de molette.
   2. **Panner d'un écran entier** vers la droite. À cette échelle, un écran vaut
      1,3·10⁶ unités : on est arrivé.
   3. **Revenir à ×1** et tracer **ici** un trait bien visible. C'est lui qui
      ouvre la butée du document à 10¹¹ (elle vaut `10¹¹ × le plus grand
      drawZoom`, donc tracer d'abord au dézoom la refermerait).
   4. **Plonger dessus** jusqu'à la butée, puis tracer un second trait **à côté**
      du premier.

   Ce qu'il faut regarder, à la butée : **le premier trait est quantifié par pas
   de ~28 px** — bords en escalier, points qui sautent par paquets, c'est le
   constat n°22 — pendant que **le second, né profond, est net**. Les deux sont
   à l'écran en même temps : c'est la comparaison, pas la mémoire, qui juge.
3. **Recharger la page** (⌘R) : le trait profond doit revenir **exactement là**,
   à la même profondeur, sans un clic de navigation.
4. **Remonter à la racine puis replonger au même endroit** : il disparaît (son
   encre est 2³² fois sous le pixel) et revient. Un aller-retour ne doit rien
   perdre.
5. **Le gommer, le sélectionner au lasso, le déplacer, ⌘Z** — tout doit répondre
   comme sur un trait ordinaire.
6. **⚠️ LE POINT QUI VA CLOCHER, et je préfère qu'il soit vu que subi** :
   sélectionner un trait profond **ne montre pas le cadre bleu ni les
   poignées** — la teinte de sélection est là, le déplacement marche, mais
   tourner ou redimensionner est injoignable (dette B13). Sur un trait de racine,
   rien ne change.
7. **Exporter en PNG** pendant qu'on est en profondeur : l'image doit contenir
   l'encre profonde ; la vue peut sauter de deux ou trois pixels après l'export
   (dette B14).
8. **`?legacy=1`** sur les points 2 et 3 : le moteur par mesh individuel n'a pas
   de champ par nœud — **c'est le trou de couverture n°6 ci-dessus, et c'est
   exactement ce que la main de Reda peut dire et pas la machine.**

---

## 10. Gel et nettoyage

| pièce | chemin |
|---|---|
| **PATCH À COMMITTER (v3)** | `<scratchpad>/t2b2-t4-v3.patch` — sha256 `cce51c6de92a60e8de6bc7ee274dcc7cacd647c38f0002692166e075af6878b5` — 5 fichiers, +1210/−69 ; `git apply --check` **sans 3-way** sur un `3c524cd` vierge : exit 0 |
| **manifeste v3, UN SHA DE BANC PAR SORTIE** | `<scratchpad>/t2b2-t4-v3.SHAS.txt` (la règle née du bloquant B1) |
| sorties finales (2) | `<scratchpad>/t2b2-t4/v4/*.txt` — le sain et le S6 du banc v3 |
| sorties de la série complète des sabotages | `<scratchpad>/t2b2-t4/v3/*.txt` (banc `064ff696…`, 13 fichiers) |
| patchs **PÉRIMÉS** | `t2b2-t4-v1-PERIME.patch` (relu par les deux gardes) · `t2b2-t4-v2-PERIME.patch` (relu par les deux deltas) |
| sorties des séries intermédiaires, **périmées et déclarées** | `<scratchpad>/t2b2-t4/*.txt` (banc v1) et `<scratchpad>/t2b2-t4/v2/*.txt` (banc v2) + leurs manifestes `t2b2-t4.SHAS.txt`, `t2b2-t4-BANC.SHAS.txt` |
| src final et sain | `<scratchpad>/t2b2-t4/main.ts.final`, `main.ts.sain` |
| banc neuf gelé | `<scratchpad>/t2b2-t4/banc-naissance-profonde.mjs.gele` |
| sondes jetables du diagnostic | `<scratchpad>/sonde-t4{,b,c}.mjs` + `t4-profond.png`, `t4b-apres-export.png`, `t4c-ecran.png` (les captures qui ont montré l'encre puis sa disparition) |

Serveurs 5328/5329 arrêtés (ports libres, vérifié) ; **5173 intact**. Jeton
libéré (propriétaire vérifié avant le `rm`). Dépôt principal : `git status`
vide, HEAD `3c524cd`, branche `vague10-theme`.

⚠️ **Le worktree `/tmp/wt-t2b2-t4` est VOLONTAIREMENT laissé en place** : il
porte la v2 et attend le second verdict de garde pour être gelé en un seul
patch. `/tmp/wt-t2b2-t4-nu` a été retiré après le A/B du monde ordinaire.
Aucun `git worktree prune` n'a jamais été lancé.

---

## 11. Leçon proposée pour `docs/lecons-erreurs.md` (n°129) — au lead d'arbitrer

> **Une conversion de repère oubliée dans un DÉCLENCHEUR ne se voit pas comme une
> erreur de position : elle fait DISPARAÎTRE l'encre — et le rendu direct la
> montrait encore.** (2026-08-21, T2b-2/T4.) `layoutStroke` avait été converti
> par nœud ; son voisin `aChamp`, qui décide s'il faut ré-ancrer, ne l'avait pas
> été. Pour un trait profond il rendait 10¹⁶ px au lieu de 3·10², posait une
> loupe dont la fenêtre — calculée dans un troisième repère — ne contenait rien,
> et sortait le trait de son champ de chunks. **Symptôme mesuré : le document
> disait `nd = 1`, l'écran montrait le trait, et un export l'effaçait pour de
> bon.** *Ce qu'il faut retenir* : quand on convertit une famille de sites par
> repère, la liste ne s'arrête pas à ceux qui CALCULENT une position — elle
> inclut ceux qui la COMPARENT à un seuil, parce qu'un seuil franchi à tort
> déclenche un mécanisme qui, lui, détruit. Et le corollaire de méthode : c'est
> en demandant la même chose au DOCUMENT et à l'ÉCRAN (n°48 dans les deux sens)
> que le défaut est sorti — aucune relecture ne l'avait vu en trois tranches.
