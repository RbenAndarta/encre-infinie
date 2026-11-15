# Tranche « 4-export » : export SVG/PDF des morceaux de coupe exacte (rapport, 15/11)

Worktree `.claude/worktrees/coupe-v1`, branche `coupe-v1`, base b0172ed. **Rien n'est committé.**
Garde passe 1 : 0 bloquant, 0 majeur, 6 mineurs. Trois sont corrigés (§ 8), trois sont nommés en dettes (§ 6). Le diff attend la relecture des corrections.

## 1. Résumé du diff

Fichiers, après la passe de garde : `src/vectoriel.ts` (+161/−2), `src/svg.ts` (+43/−4), `src/pdf.ts` (+16), `src/main.ts` (+50/−31), `package.json` (+1), et un banc neuf, `bancs/banc-coupe-export.mjs`.

1. **`vectoriel.ts`**
   - `TraitVectoriel.region?` est la liste des maillons, dans le repère de `x`/`y`.
   - `recalerPresDuCadre` translate la région de `(x0, y0)` comme la ligne. Au régime 2 (fenêtre), il la DÉCOUPE par la fenêtre (`regionRecalee`, Sutherland-Hodgman, la règle des aplats).
   - `emettreRegion` est le producteur unique, pour SVG et PDF (n°66). Par maillon, il émet le contour. Pour un maillon « dehors », il ajoute un rectangle qui contient l'encre (la fenêtre, ou la boîte des sous-points ± 2·r_max + 1), émis dans le sens inverse du contour (aire signée mesurée). Puis `maillon()` ferme l'écrêtage. Les maillons s'intersectent.
   - Le devis compte `sommetsRegions` (la syntaxe d'un aplat, `octetsParSommet`).
   - Contre-preuves : `sabotageRegionExport.ignoree` (région ignorée) et `.sansFenetre` (région non découpée par la fenêtre).
2. **`svg.ts` / `pdf.ts`**
   - SVG : un `<g transform>` extérieur, un `<clipPath>` pair-impair par maillon, puis des `<g clip-path>` imbriqués sans transform propre : le contour se lit en px de dessin.
   - PDF : après la matrice, `… W* n` par maillon, rendu par le `Q` du bloc.
   - Un trait sans région sort au bit comme avant.
3. **`main.ts`**
   - `traitVectoriel` passe `maillons(s.region)`.
   - `sommetsEcretage(region, poids)` est la seule mesure de l'écrêtage pour le devis : le contour au poids de ses décimales, plus un forfait par maillon (dedans 9 sommets, dehors 14, jamais pondéré sous 1), plus 1 par trait. `inventaireVectoriel` et `majorantDevis` la lisent.
   - Le refus global `refusExportRegions` (et son compteur `refusExports`) est retiré.
   - Deux entrées de banc : `__encre.regionExportSabotage({ sansRegion, sansFenetre })` et `__encre.vectorielInventaire(cadre, format)`, posées à côté de `coupeExportSabotage`. **`regionsSabotage` n'est plus touché**, il est identique à la base, pour ne pas croiser ton diff `annuleAuChamp`.
   - Aucun site du chemin pointeur→pixel n'est touché.

## 2. Auto-checklist du protocole (§ 2)

1. **Unités (n°50)**
   - `RegionTrait.poly` est en px de DESSIN relatifs à `originX/originY` (`types.ts:412`). C'est le repère des points du document, donc celui de `centerlineFor` (même tableau en entrée, aucune transformation) et des `x/y` de `TraitVectoriel`.
   - Une seule matrice place les deux : `translate(tx,ty) rotate(deg) scale(k)`, avec `k = poseVec.echelle / drawZoom`. A94 : la pose est lue dans le nœud du trait par `poserVectoriel`. La région hérite donc de la pose de nœud sans calcul, ce que confirme le cas ×10¹² (nd = 1) au vert.
   - Recalage : poly et ligne sont translatés du MÊME `(x0, y0)` (px de dessin). La fenêtre vient de `fenetreDuCadre(tx', ty', deg, k)` sur la translation RECALÉE, donc dans le repère recalé (px de dessin), le même que le poly décalé.
   - Rectangle « dehors » : `x ± (2·r_max + 1)`, avec r en px de dessin comme x (sortie de `centerlineFor`).
   - Décimales : le contour est écrit à `decimalesPour(t.k)`, celles de la ligne. Le devis pondère les sommets du CONTOUR par `poidsDecimales(format, echelleS / drawZoom)`, le même `k` que les points du trait. Le FORFAIT par maillon (en-têtes, octets fixes) n'est pas pondéré sous 1, puisqu'un en-tête ne raccourcit pas avec les décimales.
   - `majorantDevis` : l'écrêtage est compté en sommets × `octetsSommet`, l'unité de son majorant (deux nombres de la taille de la fenêtre, aux décimales de `k`).
   - Rien n'est en px écran ni en coordonnées de racine.
2. **État transitoire (n°49)** : aucun drapeau de trait ni de calque ajouté. Les seuls états neufs sont `sabotageRegionExport.ignoree` et `.sansFenetre` (banc). `regionExportSabotage({})` les remet à faux, et le banc l'appelle dans un `finally`. Ils ne sont lus qu'à l'écriture d'un fichier et par le devis. Ni montage, ni cuisson, ni tuile, ni vignette ne les lisent.
3. **TDZ (n°11)** : sans objet. Rien n'est ajouté à `clearSelection` ni aux callbacks de `tools.install`. `sabotageRegionExport` est un import, initialisé avant le module. `devisGeneration` n'est lu que dans un handler `__encre` appelé à l'exécution.
4. **Boucle de fond (n°33/50)** : le seul travail de fond touché est le devis en tranches (`trancheDevis` → `octetsALaFenetre` → `traitVectoriel`). Il compte maintenant aussi l'écrêtage (une copie de la chaîne, et un découpage au régime 2). Il ne ré-arme rien : sa clé de mémo (points, brosse, pose) ne dépend pas de la région, et une région ne change jamais sans que ses points changent (`transformer` réécrit les deux, `main.ts:24492-24511`). `devisGeneration++` n'est fait qu'au sabotage. Cycle « après convergence + 1 trait » : identique à avant.
5. **Fondu et geste (n°47/41)** : sans objet. L'export lit le document et ne monte rien.
6. **Vérité document vs rendu (n°48/43)** : la région est lue sur le DOCUMENT (`s.region`), jamais sur un mesh ou un stencil. Le banc juge le FICHIER rastérisé contre le PNG de l'app, et ses prémisses se lisent sur `strokes[]`. La référence papier est celle du DOCUMENT (n°131), corrigée en cours de banc (voir § 5).

Interdits du chemin pointeur→pixel : aucun. L'export ne part que d'un clic ou du devis du panneau, et le devis est budgeté et suspendu sous geste. Les allocations neuves (`maillons()`, `regionRecalee`) n'ont lieu qu'à l'export et au devis.

## 3. Typecheck

`npx tsc --noEmit` → **rc=0**, joué après chaque modification de `src/`, le dernier sur le diff corrigé de la passe 2. Le build Vite du diff (`vite build` vers le scratchpad) est vert aussi.

## 4. Bancs : commandes exactes et chiffres

Builds de production servis depuis MON worktree :
- base b0172ed : `npx vite build --outDir …/scratchpad/coupe/build-base`, servi par `python3 -m http.server 4194 --directory …/build-base` ;
- diff : même chose vers `…/build-patch`, servi sur **4195**.

Le bundle servi a été vérifié par son nom (`index-*.js` présent dans le bon dossier). Logs : `…/scratchpad/coupe/*.log`.

### Le banc de la tranche : `banc:coupe-export` (neuf)
`ENCRE_SORTIES=… ENCRE_URL=http://127.0.0.1:419x/ node bancs/banc-coupe-export.mjs`

Chiffres de la PASSE 2 (après la garde). Base 4194 = b0172ed ; diff 4195 = le diff corrigé, `index-Ce3Q-u_M.js`.

| | base (4194) | diff (4195) |
|---|---|---|
| Total | **14 OK · 28 KO** · 4 CP (1 « passe » : sans objet sur la base, voir plus bas) | **42 OK · 0 KO** · 4 CP tombées, 0 ratée |
| (F) ×1 déplacé, lasso en biais sur 2 traits (PDF·Quartz / SVG·Quartz / SVG·Chrome) | excès 3,80 % ×3 | 0 trou · 0 excès ×3 |
| (F) ×1 déplacé, **canevas tourné de 30°** (prémisse : `rotate(30` dans le SVG) | prémisse OK ; excès 3,77 % ×3 | 0 / 0 ×3 |
| (M) le devis SVG majore l'écrêtage écrit (octets lus dans le fichier) | KO (pas d'inventaire, pas d'écrêtage) | ×1 déplacé : écrit 2 200, devis 2 952 (×1,34) · recoupé : 7 267 / 9 492 (×1,31) · copié : 12 269 / 16 092 (×1,31) |
| (F) ×1 remis | excès 3,79 % ×3 | 0 / 0 ×3 (couture info : 54 px Quartz, 0 Chrome) |
| (F) ×1 recoupé (chaîne de 2) | excès 4,78 % ×3 | 0 / 0 ×3 (couture 54 px Quartz) |
| (F) ×1 copié (⌘C, chaînes 2-3, 2 calques) | excès 6,66 % ×3 | 0 / 0 ×3 (couture 82 px Quartz) |
| (F) ×10³ sur un bord de coupe, régime « fenêtre » (prémisse : max \|coord\| = 0,706 px de dessin) | prémisse KO ; excès 100 % ×3 | 0 / 0 ×3 |
| **CP** ×10³ sans découpe par la fenêtre, sur la prémisse | — | **tombe** : max \|coord\| = 339,9 |
| CP ×10³ sans découpe, sur les PIXELS (information, sans verdict) | — | 0 / 0 : les lecteurs tiennent encore un contour de ~3,4·10⁵ unités de page à ×10³. La contre-preuve ne PEUT PAS tomber à ce zoom ; le cas reste une « prémisse active » |
| (F) ×35, coupe EN PLACE (API), le « dedans » découpé par la fenêtre est VIDE et ne s'écrit pas (prémisse : 1 seul clipPath). Exerce le `return false` d'`emettreRegion` | prémisse KO (0 clipPath) ; pixels OK : morceaux en place, le parent entier deux fois RESSEMBLE au parent | 0 / 0 ×3 |
| **CP** ×35 sans découpe : le « dedans » écrit son clipPath | — | **tombe** : 2 clipPaths |
| (F) ×10¹² profond, nd = 1 (A94) | excès 3,80 % ×3 | 0 / 0 ×3 |
| (B) le bouton du panneau, SVG puis PDF | KO ×2 (« ne s'exportent pas encore ») | OK ×2 |
| (D) le devis se calcule sans refus | OK | OK |
| **CP** `regionExportSabotage({ sansRegion: true })` (×1 déplacé) | tombe | **tombe** : excès 3,80 % |

Sur la base, la CP « ×10³ sans découpe » « passe ». C'est attendu : la base n'écrit aucun `clipPath`, et une contre-preuve n'a de sens que sur le diff.

Une première version de l'écriture SVG (rectangle « dehors » sans orientation) passait en Chrome mais **tombait sous Quartz** : 1,16 % d'excès, parce que CoreSVG ignore `clip-rule="evenodd"`. C'est corrigé par le rectangle émis à contre-sens du contour. Ce passage sert de contre-preuve historique de l'orientation.

### Bancs d'export existants : avant et après, identiques au chiffre près
| Banc | base | diff passe 1 | diff passe 2 (après garde) |
|---|---|---|---|
| `banc:export-profond` (A94) | 17 OK · 0 KO · 8 CP | 17 · 0 · 8 | non rejoué |
| `banc:pdf-union` | 126 · 0 · 11 CP | 126 · 0 · 11 | **126 · 0 · 11** |
| `banc:export-zoom` (B59) | 139 · 0 · 16 CP | 139 · 0 · 16 | **139 · 0 · 16** |
| `banc:aplat-export` | 15 · 0 · 4 CP | 15 · 0 · 4 | non rejoué |
| `banc:image-export-vectoriel` | 16 · 0 · 5 CP | 16 · 0 · 5 | non rejoué |
| `banc:image-export-pdf` | 22 · 0 · 8 CP | 22 · 0 · 8 | non rejoué |
| `banc:export-bouton` (.encre, A35) | vivant après 30 s | vivant après 30 s | non rejoué |

### Famille coupe sur le diff (le diff ne touche pas la coupe)
- `banc:coupe-exacte` : 21 OK · 0 KO · 2 CP · 2 rouges CONNUS. C'est le même chiffre que la base.
- `banc:coupe-disque` : 35 · 0. Base : 35 · 0 au 2e passage ; le 1er passage à 34/1 était instable, voir l'état des lieux.

## 5. Ce qui n'a PAS été joué, et pourquoi
- **`banc:a39-moteur` sur le diff** : non rejoué (plus de 10 min ; le diff ne touche pas la coupe). Base allumée : 303 / 33, voir l'état des lieux. Allumé ET éteint sur le diff reste à jouer si la garde le demande (n°238).
- **`banc:pdf-union-node`, `banc:export-teinte`** (PNG), **`banc:plans-coupe`** : non joués, ils ne passent pas par les morceaux à région.
- **Lasso AUTO-CROISÉ** : pas de cas. Chrome et le PDF honorent le pair-impair. **Quartz-SVG ne l'honore pas**, et une boucle de remplissage 2 y resterait pleine (dette ci-dessous).
- **Export depuis BIEN plus profond que la coupe** (coupé à ×1, exporté à ×10⁶) : pas d'oracle, l'ÉCRAN lui-même y est faux (`banc:coupe-exacte` cas 7, dette f64). Le découpage par la fenêtre n'y a donc pas de contre-preuve qui tombe à ×10³ : il est prouvé ACTIF (prémisse lue dans le fichier) et JUSTE à ×10³, mais son UTILITÉ en précision n'est pas prouvée.
- **Lecteurs tiers** (Illustrator, Inkscape, Acrobat) : non joués. Seuls Quartz (PDF et SVG) et Chrome (SVG) le sont.
- **Banc visuel en vrai Chrome** : non joué (headless seulement). Je n'affirme rien du ressenti.
- **Instrument** : la mesure reprise de `banc:export-profond` lisait le papier dans le coin haut-gauche de chaque image. Au cas ×10³ ce coin est DANS l'encre, et sur un fichier faux tout est encre : les libellés trous/excès s'inversaient (le verdict rouge restait juste). Je l'ai corrigé dans MON banc (papier du document, n°131). **`banc:export-profond` a le même défaut latent** : je ne l'ai pas touché (hors sujet, second bug signalé).

## 6. Dettes nommées
1. **Couture pâle à la jointure de deux morceaux recollés**, dans les fichiers lus par Quartz : 54 à 82 px d'encre rendus entre 50 et 90 % de la noirceur de l'app (sous le seuil d'un trou), 0 en Chrome. C'est la limite connue de deux bords anticrénelés séparément (Codex, conception § 12.5). L'app, elle, compose les deux dans la même cible MSAA, sans couture.
2. **Quartz-SVG ignore `clip-rule="evenodd"` (règle non nulle).** Description corrigée par la garde (mineur 4).
   - Un contour SIMPLE est juste, par l'orientation du rectangle.
   - La boucle de remplissage 2 d'un maillon DEHORS est COHÉRENTE : −1+2 = 1, et l'écran la garde aussi.
   - Le vrai défaut est le **lasso en 8 sur un maillon DEHORS** : le lobe de sens contraire vaut −1−1 = −2 et se peint, si bien que l'encre déplacée reste aussi en place, en fantôme sur tout le lobe.
   - Second défaut : un **maillon DEDANS à boucle de dépassement** laisse un éclat.
   - Chrome et le PDF sont justes. Piste à mesurer : un `<mask>` porté par un chemin `fill-rule="evenodd"`. Non joué.
3. **Le régime B59 est jugé sur l'étendue du TRAIT** (`etendueEcrite`), pas sur celle du contour. Un contour très grand autour d'un petit trait, exporté très zoomé, pourrait écrire des sommets à plus de 10⁷ unités de page (erreur f32 du lecteur) tout en restant au régime 0. C'est un cas extrême, non mesuré.
4. **Pas de partage des `<clipPath>`** entre les morceaux d'un même contour (dedans/dehors, copies) : chaque morceau répète son contour. Le devis le compte (`sommetsRegions`), donc le budget refuse au lieu de mentir. Un dédoublonnage par contour et par recalage réduirait le fichier.
5. ~~(D) du banc non discriminant~~ : **fermé en passe 2**. Le cas (M) lit `sommetsRegions` (`__encre.vectorielInventaire`) contre les octets d'écrêtage relus dans le fichier : majoré ×1,31 à ×1,34. Le PDF n'est PAS vérifié : son flux est compressé en entier, et ses octets d'écrêtage ne s'isolent pas.
6. **Coût d'un trait non borné dans le devis de fond** (garde, mineur 3). Un lasso NON décimé (des milliers de sommets) × 8 maillons, c'est ~10 000 sommets formatés deux fois (SVG et PDF) par trait compté exactement. Piste : décimer le contour à la naissance de la région, au relâché (une fois, hors geste).
7. **Ids `r0…` partagés** entre deux SVG collés dans une même page HTML (garde, mineur 6 ; même classe que les filtres `c0`). Piste : un préfixe par fichier.
8. **Le contour d'un lasso n'est pas décimé** : c'est la même cause que 6, côté fichier (taille).
9. **DÉFAUT PRÉEXISTANT TROUVÉ PAR LE BANC, hors de ce diff, présent sur la base b0172ed : un morceau à région DISPARAÎT de l'écran quand on zoome sur sa largeur.**
   - Cause, lue au code : le montage des verrouillés ET des morceaux à région (`refreshVisible`, la boucle `for (let li = 0; li < 2; li++) … lockedStrokes : regionStrokes`) culle avec `mr = s.brush.size / bz`. C'est la marge d'un verrouillé, dont la taille est en px ÉCRAN. Un morceau à région a sa taille en px de DESSIN, et sa marge monde devrait être ~`size / drawZoom` (n°50).
   - Mesure : Pinceau 32, coupe en place par l'API. À ×2 et ×10 les morceaux sont montés. À ×50, sur le bord haut du trait, 12 px de dessin au-dessus de sa ligne, ils sont démontés (`mesh: false`, boîtes `wx0…` qui recoupent pourtant la vue) : l'écran est tout papier là où il y a de l'encre.
   - C'est faux en silence, au zoom, la grandeur que Reda exerce à chaque séance.
   - Correctif probable (non codé) : pour `li === 1`, la marge `brush.size / drawZoom` (fois `radiusScale`), ou la boîte visible `wx0…wy1` du morceau.
   - Le banc `coupe-export` évite ce défaut, il ne le couvre pas : son cas ×35 est centré sur la ligne. Le script de diagnostic est `…/scratchpad/coupe/debug50.mjs`.
10. Le commentaire « L'INDICATEUR AVANT LE GEL » (`main.ts`, au-dessus de `exporterVectorielDepuisPanneau`) décrit `genererVectoriel` et était déjà mal placé avant le diff. Non touché.

## 7. Script de banc pour Reda (navigateur, à jouer sur le build du diff, origine à part)
1. Ouvrir `?seed=1&coupe=exacte`. Tracer au Pinceau 32 un trait horizontal, puis au Pinceau 20 un trait oblique en dessous.
2. Sélection > Lasso : un parallélogramme EN BIAIS qui coupe les deux traits, puis ⇧↓ ×4 (40 px). Échap.
3. Exporter > Vue actuelle > **SVG**, puis **PDF**. Plus de toast « ne s'exportent pas ». Ouvrir les deux fichiers (Aperçu, et le SVG dans Chrome) côte à côte avec l'écran : chaque moitié doit avoir ses bords en biais nets, aucune moitié « fantôme » du trait entier à l'ancienne place.
4. Relasser le morceau descendu seul et le remonter (⇧↑ ×4), puis réexporter. Le trait doit paraître entier. À regarder : une fine ligne plus claire le long de la coupe en zoomant dans Aperçu (dette 1) ; dire si elle gêne.
5. Lasso en biais sur le trait oblique et son morceau (recoupe), ⇧→, exporter. Puis ⌘C, relasser la copie et la déplacer, exporter : la copie doit être coupée comme l'original.
6. Zoomer ×1 000 sur un bord de coupe et exporter : le bord en biais doit traverser la page au même endroit qu'à l'écran.
7. Descendre dans un étage profond (×10¹²), refaire 1-3 et exporter (A94).

## 8. Passe de garde n°1 (0 bloquant, 0 majeur, 6 mineurs) : ce qui a été fait
- **Mineur 1 (corrigé)** : le devis SVG sous-comptait l'écrêtage (6 sommets par maillon). Désormais :
  - `sommetsEcretage` compte un forfait de 9 sommets par maillon dedans, 14 par maillon dehors, et 1 par trait. Le forfait n'est jamais pondéré sous 1 ; le contour est pondéré par ses décimales.
  - `octetsTraitSvg` numérote avec un compteur représentatif `{ n: 1e5 }` (ids à 6 chiffres) ; `ligneTrait` exige désormais son compteur.
  - Preuve au banc (M) : le devis majore l'écrêtage écrit d'un facteur 1,31 à 1,34.
- **Mineur 2 (corrigé)** : `majorantDevis` ajoute `sommetsEcretage(region, 1) × octetsSommet`. Le contour y est compté non découpé. Ce n'est PAS un majorant prouvé si la découpe par la fenêtre AJOUTE des sommets (Sutherland-Hodgman peut en ajouter quelques-uns par traversée du bord). C'est l'hypothèse des aplats, et elle n'est pas mesurée.
- **Mineur 5 (corrigé)** :
  - cas « canevas tourné de 30° » ;
  - contre-preuve « sans découpe par la fenêtre » au ×10³ : elle tombe sur la prémisse, PAS sur les pixels (dit, sans forcer) ;
  - cas ×35 qui exerce enfin le `return false` d'`emettreRegion` (dedans vide), avec sa contre-preuve, qui tombe.
- **Mineurs 3, 4, 6 (nommés)** : dettes 6, 2 (réécrite) et 7 du § 6.
- **Conflit évité** : `regionsSabotage` est rendu à l'état de la base. Mes contre-preuves passent par `__encre.regionExportSabotage`, à côté de `coupeExportSabotage`. Je n'ai touché ni `restorePreviewParent` ni rien du lasso.
