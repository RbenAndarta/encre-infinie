# Sous-tranche f64-a : un morceau coupé garde son bord au contour en zoom profond (rapport, 15/11)

Worktree `coupe-v1`, rebasé sur **e3bc660** (pointe `vague10-theme`). J'ai vérifié qu'il ne restait rien de non reporté : mes deux bancs étaient identiques au commit, et mes lignes de `main.ts` présentes. **Rien n'est committé.** Patch figé : `…/scratchpad/coupe/f64a.patch` (sha1 au § 7).

## 1. Le diff
Fichiers : `src/main.ts`, `src/coupe-exacte.ts`, `src/vectoriel.ts` (un `export`), `bancs/banc-coupe-zoom.mjs`, `bancs/banc-coupe-exacte.mjs`.
1. **La décision de loupe, extraite** (`refreshVisible`) : le bloc de la requête de l'index devient une fonction locale `deciderLoupe(s, zNd, areteAdmise)`, déplacée telle quelle (`git diff -w` : seule l'indentation change, plus le paramètre `areteAdmise`). L'index l'appelle avec `areteAdmise = true` (au bit). La boucle des morceaux à région l'appelle aussi (`false`, hors vue dense comme l'index).
   - **Jugée sur la boîte de l'encre VISIBLE** (`wx0…wy1`), pas sur la marge de montage : sinon le « dedans » descendu, invisible ici mais dans la marge de son parent, prenait une place de loupe. Mesuré : 12 places sur 24.
   - **Une loupe dont l'encre visible a quitté la vue est rendue** (jamais en plein glissement).
   - **`areteAdmise = false`** : un morceau n'entre pas en régime d'arête (au-delà de 2⁴⁸) tant qu'il n'a pas de contour d'arête (sous-tranche c). Il reste sur sa loupe.
2. **L'éventail du stencil sous loupe** (`coupe-exacte.ts`) : `regionAncree(region, ancrage)` translate chaque maillon de `originShift` EN f64 puis le DÉCOUPE par la fenêtre de la loupe, avec `regionRecalee` de 4-export (exportée, second client : n°66). Il l'écrit en f32 avec des nombres de la taille de la fenêtre.
   - Un « dedans » vide dans la fenêtre rend le morceau invisible (`renderable = false`).
   - Un « dehors » vide sort de la chaîne ; sans maillon restant, le mesh se dessine sans test.
   - `encadrerRegion(mesh, region, ancrage)` rend `false` quand rien n'est visible. `encadrerMorceau` lui passe `ancrageEcran(s)`, l'ancrage même de la géométrie. Hors loupe : `null`, la région du document telle quelle (au bit).
3. **Deux portes de la boucle des verrouillés/régions :**
   - remise en file selon `loupeATesseller` (la règle de l'index : une loupe vide n'a pas de mesh, `!s.mesh` la reprendrait à chaque passe, n°33 ; hors loupe c'est `!!s.mesh`, au bit) ;
   - le balayage des LOUPES ORPHELINES est déplacé APRÈS la boucle des régions, qui pose leur `epoch`. Avant, il aurait pris la loupe vide d'un morceau visible pour « hors écran » (rendue puis reprise, n°33). Pour les autres traits, il lit les mêmes `epoch` qu'avant.
4. **Contre-preuve** : `sabotageRegions.sansRecalageLoupe` et `__encre.regionsLoupeSabotage(on)`, une entrée À PART : `regionsSabotage` n'est pas touché. Sondes : `recalesLoupe`, `videsLoupe` (`__encre.regions()`).

**Réponse à mon inconnue du plan** : toutes les poses de mesh d'un morceau (`mountStroke`, `retessVisible`, `recalerLoupe`) passent par `poserMeshDeTrait`, donc par `rangerMesh`, donc par `encadrerMorceau`. L'éventail est reconstruit à chaque pose ; il n'y a rien à ajouter côté LOD.

## 2. Auto-checklist (§ 2)
1. **Unités (n°50)** : `originShift` (dx, dy) est en px de DESSIN, repère du trait (`ancrageEcran`). Le contour (`RegionTrait.poly`) est dans la même unité et le même repère. La fenêtre (`fx…`) est en px de dessin, repère du trait NON décalé, ramenée au repère décalé en lui retirant (dx, dy) avant le découpage. Les sommets du mesh étant `points − (dx, dy)`, l'éventail recalé tombe dans le repère du mesh. La boîte visible `wx0…` et `bx0…` sont en unités monde du nœud du trait. Le `bz` passé à `deciderLoupe` est le zoom de la vue au nœud du trait, comme le `zNd` de l'index.
2. **État transitoire (n°49)** : aucun drapeau neuf sur les traits. `s.loupe` existe déjà, et ses écrivains sont `poserLoupe`, `recalerLoupe`, `retirerLoupe` et `retirerLoupes` (sorties de geste, ⌘Z, calque, Galerie). Pour un morceau, les sorties sont :
   - visible-box hors vue → rendu ;
   - `A` sous le seuil → `rendusLoupe` ;
   - hors de la marge de montage → purge de `mounted` (`retirerLoupe`) ;
   - sans mesh hors vue → balayage des orphelins (désormais après sa boucle).
   Le `renderable = false` d'un morceau « vide » est reposé à chaque pose (`encadrerMorceau`).
3. **TDZ (n°11)** : `deciderLoupe` est une `const` locale de `refreshVisible`, déclarée avant ses deux appels. `sabotageRegions` est un import. Rien n'est ajouté au couloir `tools.install → clearSelection`.
4. **Boucle de fond (n°33)** : les deux portes ci-dessus FERMENT deux boucles que la loupe des morceaux aurait ouvertes. Recalage : par pas de grille dyadique (le mécanisme existant). Après convergence + 1 trait : stable (mesuré : retour à ×1 au pixel après chaque série, compteurs de loupes stables au plafond).
5. **Fondu (n°47)** : une loupe rendue repasse par `retirerLoupe(s, true)` (sans fondu, comme pour tout trait). Le banc mesure après 500 à 900 ms réelles.
6. **Document vs rendu (n°48)** : le banc lit l'ÉCRAN, contre le papier du document, et le point de bord sur le CONTOUR DU DOCUMENT (`region.poly`), pas sur le lasso du banc.

**Effet de bord nommé** : les morceaux visibles comptent désormais dans `precisionEcran()` (pire `A`, `vus`), comme tout trait visible. C'est une sonde, pas un rendu.

## 3. Typecheck
`npx tsc --noEmit` → rc=0 (après la dernière modification).

## 4. Bancs (headless, BUILDS statiques : témoin e3bc660 sur 4195, f64-a sur 4196)
**`banc:coupe-exacte`** : f64-a **22 OK · 0 KO · 2 CP · 1 rouge connu** (cas 5, tuiles + gomme). Témoin : 21 OK · 1 KO.
- **Le cas 7 passe au vert et sort de la dette** (option `dette` retirée). Au `pick`, il lit encre sous le bord / transparent au-dessus ; à l'écran, écart au papier 219 / 0.
- **Critère corrigé** : l'ancien critère comparait le `pick` au papier RVB, alors que `pick` rend un pixel PRÉ-papier transparent là où rien n'est peint (n°57 b). Il ne pouvait pas passer, même juste. « Papier » = alpha < 40 OU RVB du papier, et l'ÉCRAN doit dire la même chose aux deux points.
- Témoin : `pick` lit encre AU-DESSUS du bord (28,28,30,255) → KO.

**`banc:coupe-zoom`** (étendu) : f64-a **137 OK · 0 KO · 6 CP tombées**. Témoin : 125 OK · **12 KO**, et 2 contre-preuves « ratées » parce que le témoin n'a pas l'entrée de sabotage.
- **POSITION du bord de coupe**, lue sur le contour du document, vue ancrée sur lui, ×10⁴ à ×10⁸, 20 px écran de part et d'autre :
  - deux bords (gauche à ~30 px de dessin de l'origine, DROIT à ~210 px), deux morceaux, racine et étage profond (nd = 1) ;
  - f64-a : 40 mesures justes (encre 1,000 du côté du morceau, papier 0,000 de l'autre), loupe posée dès ×10⁵ ;
  - témoin : bord droit FAUX dès ×10⁷, les deux bords à ×10⁸ (encre des deux côtés, ou d'aucun).
- **Retour à ×1** : 0 px d'écart (8 séries de position + celles d'avant).
- **Contre-preuve** `regionsLoupeSabotage(true)` (éventail non recalé) : la position à ×10⁶ TOMBE sur les deux bords (encre côté papier 1,000).
- **Sondes de largeur au-delà du seuil** (×20 000, A jusqu'à 7,6·10⁵) : désormais JUGÉES (elles étaient en information), justes.

**Non-régression sur f64-a** : coupe-disque **35 / 0** · lasso-annule **11 / 0** · lasso-epaisseur **14 / 0** · coupe-export **42 / 0** · loupes des traits ordinaires : **`banc:loupes-orphelines` 16 / 0 / 4 CP** et **`banc:loupe-vide` 4 / 0 / 1 CP** (choisis parce que ce diff déplace le balayage des orphelins et la remise en file des loupes vides) · coupe-conso : § 5.

## 5. Le plafond des loupes (LOUPE_MAX = 24), mesuré
Script `…/scratchpad/coupe/plafond-loupes.mjs` : N Pinceaux 32 superposés, un lasso en biais, le dedans descendu, puis ×10⁵ à ×10⁸ ancré sur le bord DROIT. Lecture de `reancrage()` et de TOUTE la vue contre le demi-plan attendu. Le plancher de l'instrument (calibré avec N = 1, sans plafond) est de 24 100 px « encre côté papier » et 826 « papier côté encre » : c'est l'interface, sans défaut.

| | loupes | dehors visibles sans loupe | dedans avec loupe | encre côté papier au-dessus du plancher : ×10⁵ / ×10⁶ / ×10⁷ / ×10⁸ |
|---|---|---|---|---|
| N = 1 | 2 | 0 | 1 | 0 / 0 / 0 / 0 |
| N = 30, avant la porte « encre visible » | 24 (plafond) | 18 | **12** | 0 / +3 400 / 0 / **+84 459** |
| N = 30, f64-a final | 24 (plafond) | **6** (= 30 − 24) | **0** | 0 / +3 400 / 0 / **+84 459** |

**Ce qui se passe** :
- Au-delà de 24, les morceaux visibles restants n'ont pas de loupe. C'est la règle existante (« l'ancien rendu reste, dégradé mais présent », `refreshVisible`). Non ancrés, ils se déplacent D'UN BLOC (encre et éventail partagent la même erreur f32), et peignent de l'encre du mauvais côté de la coupe : quelques milliers de px à ×10⁶, ~84 000 à ×10⁸.
- C'est la même limite que pour un trait ordinaire (disloqué au-delà du plafond), en pire : ici elle se lit comme de l'encre fantôme.
- **Ce n'est pas corrigé dans ce diff.** Il n'est pas aggravé non plus : il a été RÉDUIT de 18 à 6 morceaux fautifs.
- Signalé ci-dessous comme défaut pour la file « aucun KO ».

## 6. Défaut signalé (hors sujet, pour la file)
**Plafond des loupes avec des morceaux à région.**
- **Scénario** : 30 traits superposés coupés par un même lasso, vue à ×10⁸ sur le bord de coupe. 6 morceaux sans loupe peignent ~84 000 px d'encre côté papier (au-dessus du plancher de l'instrument).
- **Pistes, à mesurer** :
  - un budget de loupes propre aux morceaux, comme `ARETE_MAX` pour les arêtes ;
  - ou bien relever `LOUPE_MAX` quand des morceaux sont en vue ;
  - ou bien, au plafond, ne pas dessiner NON ANCRÉ un morceau dont `A` dépasse le seuil. Il faudrait alors qu'un autre morceau (le jumeau du même parent) porte son encre. Ce n'est pas le cas en général : à éviter.
- **Priorité** : à côté de l'ordre actuel (index d'abord, morceaux ensuite), un trait ordinaire visible passe AVANT un morceau quand le plafond est atteint (mêmes listes, l'index est parcouru en premier).

## 7. Patch figé et chiffres finals
**FIGÉ** : `…/scratchpad/coupe/f64a.patch` (`git diff` sur **31ef684**, rebasé depuis e3bc660 par `git apply -3`, sans conflit), **sha1 e5aa013b01215763ed9fed320aee2cdfbed1cfcf**, 5 fichiers (+361 / −120). Build final `index-a1coZvfJ.js` (31ef684 + f64-a), servi en statique sur 4196. tsc rc=0.
Bancs rejoués sur CE build, un à la fois :
- coupe-zoom **137 OK · 0 KO · 6 CP** ;
- coupe-exacte **22 · 0 · 2 CP, 1 rouge connu** (cas 5 ; le cas 7 est vert) ;
- loupes-orphelines **16 · 0 · 4 CP** ;
- loupe-vide **4 · 0 · 1 CP** ;
- coupe-conso **75 · 0 · 3 CP** ;
- lasso-annule **11 · 0 · 1 CP** ;
- lasso-epaisseur **14 · 0 · 1 CP**.

Hors liste, et pas rejoués sur ce build : coupe-disque 35/0 et coupe-export 42/0, joués sur le build e3bc660 + f64-a sans la garde `!s.dragging`. Depuis, seuls cette garde et le rebase sur A107/A108 (bancs, QuickShape) ont changé.

## 8. Restes
- **Régime d'arête** (`zoomₐ` > 2⁴⁸) : un morceau y reste sur sa loupe (approchée). Sous-tranche c.
- **La coupe sous loupe** (le contour f64, la plainte de Reda) : sous-tranche b, non commencée. `refusRegion` refuse toujours « zoom profond ».
- **Pas de vrai Chrome** : headless seulement.

## 9. Garde f64-a : dégelé, corrigé, regelé (15/11, soir)

**REGELÉ** : `…/scratchpad/coupe/f64a.patch`, **sha1 22097f1104b231a5aaf0148bd6d2aa965a16a20f** (`git diff HEAD` sur **31ef684**, 5 fichiers, +653 / −129 bancs compris). L'ancien figé est gardé sous `f64a-avant-garde.patch` (sha1 e5aa013b…), et le delta brut entre les deux est dans `delta-garde.diff`. Build `build-f64a2` (`index-DM3fTFwH.js`) servi sur **4197** ; témoin f64-a d'avant garde `build-f64a` (`index-a1coZvfJ.js`) sur 4196. tsc rc=0. Rien n'est committé.

### 9.1 Le delta, point par point
- **MAJEUR, le glissement sous loupe** (`main.ts`). Le remède a deux moitiés, et le banc montre que chacune est nécessaire :
  1. `moveStrokes` : pour un morceau à région sous loupe (et hors arête, que les morceaux n'ont jamais), on TRANSLATE `ancre.x/y` et la fenêtre `fx0…fy1` de (dx, dy), dans les unités du nœud comme `originX`, au lieu de `retirerLoupe`. `originShift` et la fenêtre en px de dessin ne changent pas, donc géométrie et éventail restent valides.
  2. `refreshVisible`, boucle des morceaux : la décision de loupe est GELÉE pour un morceau sélectionné pendant `movingSel || xforming`. Sans ce gel, l'ancre translatée sort de la grille et se recale à chaque `pointermove` (9 retessellations sur 10 pas, mesuré).
  Pour éviter la TDZ (n°11), j'utilise `movingSel || xforming` et non `gestureActive()`, qui lit `drawing`, `erasing` et `lassoActive`, déclarés plus bas.
- **Second défaut, trouvé en corrigeant** : `layoutStrokeXform` plaçait le mesh d'après `originX/Y`, alors que sous loupe les sommets sont relatifs à l'ANCRE. Il place maintenant d'après `ancreX/ancreY`, ce qui revient au même au bit hors loupe.
  Pas de banc pour ce point, parce que le chemin est inatteignable aujourd'hui. Une loupe s'arme quand A = |origine − vue| × zoom > 8,4e5, et la boîte de sélection d'un morceau contient l'origine de son parent (dette 3c). Ses poignées sont donc toujours à ≥ A px de la vue : on ne peut pas commencer un geste de poignée sur un morceau sous loupe. La correction est défensive, et je la signale comme telle.
- **Mineur 1, la sortie de loupe** : j'ai MESURÉ la consigne telle qu'écrite (sortie jugée sur la marge de montage), et **elle rouvre le défaut des places**. Mesure `plafond-pan.mjs`, N = 30 : vue ×10⁶ sur le bord droit d'un « dedans », puis pan à zoom constant jusqu'au bord droit du « dehors » :

  | build | dedans avec loupe | dehors à l'écran sans loupe |
  |---|---|---|
  | sortie sur la marge | **24 sur 24** | **30 sur 30** |
  | témoin f64-a (sortie sur la vue) | 0 | 6 (le plafond connu, tranche a) |

  Les « dedans » quittés restent dans la marge (rayon de 48 px de dessin autour de la ligne) et gardent toutes les places.
  **Retenu à la place** : une HYSTÉRÉSIS. L'entrée se juge sur la boîte visible contre la vue. La sortie se juge sur la même boîte contre la vue élargie d'un écran de chaque côté (`2·bx0 − bx1 …`, mêmes unités du nœud que `wx0…`). Avec elle, `plafond-pan` redonne exactement les chiffres du témoin (dedans 0, dehors sans loupe 6), et l'oscillation au bord est stable.
- **Mineur 2** : `refusRegion` dit maintenant « zoom profond (la coupe exacte n'y est pas encore prise en charge) », et son commentaire renvoie à f64-b.
- **Mineur 3** : cas « vide » et cas « oscillation », avec contre-preuves (voir 9.2).
- **Sabotages** (`sabotageRegions`, hors production, lus par `__encre.regionsLoupeSabotage({…})` ; `regionsSabotage` n'est pas touché) : `retirerAuGlisse`, `sansGelGeste`, `sortieSurVisible`, `videCommeNul`.

### 9.2 Nouveaux cas de `banc:coupe-zoom` (section racine)

| cas | attendu | mesuré |
|---|---|---|
| GLISSER (×10⁵, vue ancrée sur le bord gauche du dehors, pointe à 20 px dans le morceau, 10 pas de 6 px) | 0 pose, 0 rendu, 0 retessellation, 0 frame sans encre (teinte de sélection lue sous la pointe) | **0 / 0 / 0 / 0** |
| … au relâché | Δbord du DOCUMENT et écran | Δbord = **60,00 px**, teinte d'un côté, papier de l'autre |
| … validé (⏎) puis désélectionné | ≤ 1 pose et ≤ 2 retessellations ; encre ≥ 0,9 / papier ≤ 0,1 à ±20 px | **0 pose, 1 retessellation** ; encre 1, papier 0 |
| FLÈCHES (⇧→ × 6) | 0 pose, 0 rendu, ≤ 1 retessellation par flèche, encre à chaque pas ; Δbord 60 | **0 / 0 / 6** ; 0 frame sans encre ; Δbord 60 ; validé : encre 1, papier 0 |
| CP : code d'avant la garde (`retirerAuGlisse` + `sansGelGeste`) | doit tomber | **9 poses + 9 rendus** → tombe |
| CP : ancre non translatée seule | doit tomber | **1 rendu** → tombe |
| CP : gel retiré seul | doit tomber | **9 retessellations** → tombe |
| VIDE (dedans ×10⁵ à 10 px hors de sa région, sur la ligne du parent) | loupe posée, `renderable = false`, `videsLoupe` +1, papier à l'écran | **loupe, rendu false, +1, couverture 0,000** |
| CP `videCommeNul` | doit tomber | **couverture 1,000** → tombe |
| OSCILLATION (vue centrée sur le bord gauche de la boîte visible du dedans, 10 allers-retours de 0,6 écran ; la boîte sort 5 fois de la vue, vérifié) | pendant : ≤ 1 pose, 0 rendu ; 30 frames immobiles : 0 / 0 / 0 | **0 / 0 ; 0 / 0 / 0** |
| … trois écrans plus loin | loupe rendue (elle ne garde pas de place) | **loupe false, 1 rendu** |
| CP `sortieSurVisible` (pas de bande) | doit tomber | **5 poses + 5 rendus** → tombe |

### 9.3 Bancs sur le build regelé (4197), un à la fois, headless

| banc | OK | KO | CP |
|---|---|---|---|
| coupe-zoom | **149** | 0 | 11, aucune ratée |
| coupe-exacte | 22 | 0 | 2, plus 1 rouge connu (cas 5, tuiles + gomme, tranche « morceaux dans les tuiles ») |
| loupes-orphelines | 16 | 0 | 4 |
| loupe-vide | 4 | 0 | 1 |
| coupe-conso | 75 | 0 | 3 |
| lasso-annule | 11 | 0 | 1 |
| lasso-epaisseur | 14 | 0 | 1 |
| coupe-disque | 35 | 0 | 2 |
| coupe-export | 42 | 0 | 4 (sorties dans le scratchpad, `ENCRE_SORTIES`) |

Journaux : `…/scratchpad/coupe/f64a2-<banc>.log`.

### 9.4 Auto-checklist (§ 2) du delta
1. **Unités (n°50)**.
   - `anc.x/fx0…` et `dx` sont toutes les deux en unités du NŒUD du trait, comme `originX`, que `moveStrokes` translate du même `dx`.
   - La bande d'hystérésis (`2·bx0 − bx1`) et `wx0…` sont aussi en unités du nœud : `bx0…` vient de `bornesVue(nd)` ou de la racine.
   - `layoutStrokeXform` : `xformPoint` sur l'ancre, dans les unités de la boîte, celles du nœud.
2. **État transitoire (n°49)**.
   - Le gel lit `movingSel || xforming`. Ces drapeaux existent déjà, et `clearSelection`, la fin de geste, Échap et le changement d'outil les remettent à faux. Je n'ajoute aucun drapeau.
   - Sorties vérifiées : relâché, puis la passe suivante recale une fois (mesuré : 1 retessellation). Pendant le gel, l'ancre reste exacte (translation), seulement hors grille.
   - Branches qui montent ou rendent : boucle verrouillés/régions (gelée), purge de `mounted` (inchangée ; un morceau glissé reste dans la marge), balayage des orphelins (après la boucle, inchangé), `rendusLoupe` (hystérésis).
   - Suppr ou ⌘Z pendant le geste : `retirerLoupe` au même endroit qu'avant (suppression).
3. **TDZ (n°11)**.
   - `selected` (l. 5444), `movingSel` (5697) et `xforming` (6364) sont déclarés en tête de module.
   - La boucle ne s'exécute que sur `regionStrokes` non vide. Il ne peut se remplir qu'après l'évaluation du module : chargement IndexedDB, import ou coupe.
   - J'ai écarté `gestureActive()` exprès : elle lit `erasing` (15404) et `lassoActive` (16945), et sa doc dit « lue seulement depuis des écouteurs ».
4. **Boucle de fond (n°33)** : après convergence, l'oscillation immobile donne 0 pose, 0 rendu et 0 retessellation sur 30 frames. Après un glissement, une retessellation, puis plus rien. Les flèches font une retessellation par flèche (une action, pas une frame). L'hystérésis ne réarme rien : la bande est fixe pendant une passe.
5. **Fondu (n°47)** : rien ne passe par un chemin à fondu. La translation garde le mesh, et la loupe rendue par l'hystérésis remonte sans fondu (`retirerLoupe(s, true)`, inchangé).
6. **Vérité document (n°48)** : la position se prouve par le contour du DOCUMENT (`region.poly`, `originX`) puis au pixel. « Vide » se prouve par `renderable` plus le papier à l'écran, avec sa contre-preuve.

### 9.5 Risques et questions ouvertes
- **Flèches** : une retessellation par appui, donc une par répétition si on tient ⇧→ (environ 30 par seconde). Ce n'est pas par frame, mais on pourrait geler aussi pendant `nudgeActive`. Je ne l'ai pas fait, pour garder le diff étroit : à trancher.
- **Mineur 1** : l'hystérésis s'écarte de la lettre de la consigne (marge de montage) pour la raison mesurée en 9.1. Un éclat hors de la boîte visible (dette 3c) perd sa loupe au-delà d'un écran, et il est alors hors de vue de toute façon, à un écran près.
- **`layoutStrokeXform`** : la correction n'a pas de banc (chemin inatteignable, voir 9.1).
- **Pas de vrai Chrome** : tout a été joué en headless.

## 10. Flèches gelées, rebase sur 83615e3, regel (15/11, nuit)

**REGELÉ** : `…/scratchpad/coupe/f64a.patch`, **sha1 1fd85404943036c88a04b3a15e2ff794b57ddd1b**, `git diff HEAD` sur **83615e3** (A117), 5 fichiers (+677 / −131). Le rebase s'est appliqué proprement (`git apply -3`, aucun conflit) : A117 ne touche que les surcouches du texte, loin de mes zones. Le précédent figé est gardé sous `f64a-22097f1.patch`. Delta lignes contre 22097f1 : `delta-22097f1.diff` (58 lignes). Build `index-DqypY7Ga.js` sur **4197**, le seul serveur encore ouvert (4195 et 4196 arrêtés par leur port). tsc rc=0. Rien n'est committé.

### 10.1 Le delta contre 22097f1
- **Gel pendant la salve de flèches** (décision du lead) : la condition de gel de `refreshVisible` devient `movingSel || xforming || nudgeActive`. `nudgeActive` est déclaré l. 6104, en tête de module (n°11).
- **La passe de fin de geste, défaut trouvé en mesurant** : `endSelectionDrag` sortait sans `camera.dirty` quand aucun trait ne passait `dragging`, ce qui est le cas d'une sélection faite seulement de morceaux.
  - Conséquence : après un glissement ou une salve, l'ancre translatée attendait le prochain mouvement de caméra pour se recaler. La mesure sur le build sans ce correctif donne 0 retessellation à la fin de la salve (`f64a3-coupe-zoom-temoin-finpasse.log`, cas 105).
  - Correctif : si un morceau sous loupe est sélectionné, on pose `camera.dirty`, donc une passe.
  - TDZ : la boucle porte sur `selected` (l. 5444), vide à `tools.install` ; `aRegion` est une déclaration de fonction qui ne lit que le trait.
  - Effet de bord : un Échap ou un changement d'outil avec un morceau sous loupe sélectionné coûte une passe de `refreshVisible`, une fois.
- **Banc** :
  - FLÈCHES pendant la salve : 0 pose, 0 rendu, 0 retessellation, 0 frame sans encre.
  - FIN de la salve : exactement 1 retessellation.
  - Glissement : 1 retessellation au relâché, aucune de plus à la validation.
  - Nouvelle contre-preuve FLÈCHES `sansGelGeste` : 6 retessellations, elle tombe.
  - Les exigences « fin de geste » sont maintenant strictes (=== 1), ce qui fait rougir l'absence de passe.

### 10.2 Bancs sur le build rebasé (4197), un à la fois, headless

| banc | OK | KO | CP |
|---|---|---|---|
| coupe-zoom | **150** | 0 | 12, aucune ratée |
| coupe-exacte | 22 | 0 | 2, plus le rouge connu (cas 5) |
| loupes-orphelines | 16 | 0 | 4 |
| lasso-annule | 11 | 0 | 1 |
| lasso-epaisseur | 14 | 0 | 1 (rejoué : ce delta touche la fin du geste de sélection) |
| coupe-conso | 75 | 0 | 3 (même raison) |

Non rejoués sur ce build, parce que le rebase ne touche pas leurs zones : loupe-vide (4/0), coupe-disque (35/0), coupe-export (42/0), tous verts sur 22097f1. Mais `endSelectionDrag` touche toute fin de geste de sélection : si la garde veut ces trois bancs, c'est environ 10 minutes.

## 11. Rebase sur 4563d8c (A116-0), 15/11
**FIGÉ** sur **4563d8c** : `f64a.patch`, **sha1 1fd85404943036c88a04b3a15e2ff794b57ddd1b**. C'est le même octet pour octet que le § 10 : A116-0 ne touche que `layers.ts`, deux bancs et `package.json`, et aucun de mes fichiers. Le rebase s'est appliqué proprement (`git apply -3`), tsc rc=0. Build `index-C3W2H5Hy.js` sur 4197.

| banc | OK | KO | CP |
|---|---|---|---|
| coupe-zoom | 150 | 0 | 12, aucune ratée |
| coupe-exacte | 22 | 0 | 2, plus le rouge connu (cas 5) |
| loupes-orphelines | 16 | 0 | 4 |
| lasso-annule | 11 | 0 | 1 |

Journaux : `f64a4-*.log`.
