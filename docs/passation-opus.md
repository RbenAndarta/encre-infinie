# Passation Fable 5 → Opus 4.8 / agents Codex — mode d'emploi du projet

> Écrit par Fable 5 le 2026-07-19, à la demande de Reda (économie de tokens :
> le raisonnement lourd a déjà été fait et consigné ; ce document permet à un
> modèle moins coûteux de continuer avec la MÊME méthode). À lire en ENTIER
> au début de chaque session avant d'écrire la moindre ligne de code.

## 0. Lecture obligatoire, dans cet ordre

1. `CLAUDE.md` — règle n°1 (la sensation d'abord), anti-patterns interdits,
   état du projet à jour.
2. `docs/lecons-erreurs.md` — 46 leçons, TOUTES gagnées dans la douleur.
   Chaque chantier moteur/rendu commence par une relecture.
3. `docs/plan-vagues.md` — la feuille de route complète (vagues 3 → 10).
4. Le doc de conception de la vague en cours (`docs/vague3-calques.md` pour
   les calques, `docs/moteur-millions.md` pour le moteur chunké).
5. La mémoire persistante (`MEMORY.md` du dossier memory) — préférences de
   Reda et décisions de cap.

## 0bis. AVANT TOUT DIFF : `docs/protocole-modif.md`

Créé après les 9 problèmes du gate 3C attrapés en aval. Il rend la
relecture adverse BLOQUANTE avant commit et donne l'auto-checklist des 6
classes d'erreurs qui ont réellement mordu (unités, état transitoire, TDZ,
boucle de fond, fondu/geste, vérité document). L'appliquer À CHAQUE diff
`src/` — c'est lui qui remplace « on corrige après la revue ».

## 1. La méthode (ce qui ne doit PAS changer avec le modèle)

- **Le juge de paix est le test manuel de Reda**, jamais une CI verte ni un
  état interne. À chaque fin d'étape : skill `gate-etape` (serveur lancé,
  liste de tests manuels, attente du feu vert RESSENTI avant de continuer).
- **Boucle ressenti** : Reda regarde en direct et décrit le mécanisme avec
  ses mots (« le bleu disparaît quand je zoome ») ; itérer jusqu'au feu vert
  explicite. Un signalement répété = autopsie d'état interne AVANT toute
  explication « c'est légitime » (leçon n°45).
- **Aucun rendu ne se valide par l'état** : blend modes, écrêtage, gomme,
  ordre → toujours par MESURE DE PIXELS (`__encre.pick`, leçon n°38).
- Avant tout commit touchant `src/` : agent `hot-path-guard` sur le diff.
- Tranches courtes committées, messages de commit en FRANÇAIS.
- Toute erreur nouvelle → une ligne dans `docs/lecons-erreurs.md`, à chaud.
- Cap V1 (décision Reda 2026-07-18) : parité Procreate — outils ET
  UI/UX/présentation. Sources : `docs/procreate-handbook/` (12 sections).
- **Outillage : tout est DANS le dépôt, rien à installer.** Les skills
  `gate-etape` et `perf-hot-path` (`.claude/skills/`) et l'agent
  `hot-path-guard` (`.claude/agents/`) sont committés : n'importe quel
  modèle (Opus, Codex piloté…) ouvrant une session dans ce dossier les a
  d'office. La mémoire persistante (`MEMORY.md` + fiches) est liée au
  DOSSIER projet, pas au modèle : elle se charge pareil pour tous.

## 2. Protocole de test navigateur (le banc reproductible)

Serveur : `npm run dev` (http://localhost:5173). Deux voies :
- **Claude in Chrome** (préférée par Reda) : onglet dédié sur
  `http://localhost:5173/?seed=1` — le mode `?seed=` DÉSACTIVE la
  persistance : aucun trait de test ne touche le canvas réel de Reda
  (leçons n°24/36/37 — un trait a déjà été PERDU).
- Playwright (contexte isolé) : venv dans le scratchpad de session.

Règles de mesure (leçons n°21/22/41/44/46) :

```js
// 1) JAMAIS de rAF (onglet caché = rAF suspendu) : ticker stoppé + piloté
E.app.ticker.stop(); let clock = performance.now()
const tick = (n=1) => { for (let i=0;i<n;i++){ clock += 16.7; E.app.ticker.update(clock) } }
// 2) sonde = __encre.pick(x, y) → rgba du COMPOSITE à l'écran
// 3) attendre le FONDU de naissance avant de mesurer : tick(30) (~500 ms)
//    — les traits restaurés par undo ou montés en différé apparaissent
//    en tramage Bayer : une sonde trop tôt lit du papier (leçon n°41)
// 4) dessiner : PointerEvent synthétiques sur E.app.canvas
//    (pointerdown → pointermove×N → pointerup, pressure 0.5)
// 5) UI panneau : dispatchEvent('pointerdown'/'pointerup') sur les boutons,
//    MouseEvent('contextmenu') sur une rangée pour le menu d'options
// 6) SONDES : re-dériver les coordonnées écran depuis le MONDE à chaque
//    évaluation — innerHeight peut changer ENTRE deux appels (bandeau
//    d'automatisation Chrome) et décaler toutes les sondes (leçon n°46)
```

Suite de non-régression 3C (rejouable telle quelle) : T1 écrêtage
(hors base→papier, sur base→couleur, undo×2), T2 fill vue, T3 fill sous
Alpha Lock (recolore l'encre, papier intact), T4 copier→calque, T5
couper→calque (visuel intact, original parti), T6 ⌘clic + suppression
groupée (1 seul undo), T7 multiply/overlay mesurés au pixel près +
`?legacy=1` + `?seed=500` (composite=false, zéro erreur console).

## 3. État à la passation (2026-07-19, tranche 3C codée et testée)

Livré dans cette tranche (commit « Vague 3C ») :
- **Clipping Mask** : `LayerRec.clip` (persisté via meta layers, positionnel
  — rangée du bas jamais écrêtée, base = premier non-écrêté dessous).
  Rendu : le calque écrêté passe TOUJOURS par la passe shader
  (`SHADER_MODE` : les 4 modes natifs ont des index 22-25), qui multiplie
  la source par l'alpha de `clipTex` (copie du calque de base, RT paresseuse
  ~21 Mo). Le shader applique désormais la formule W3C COMPLÈTE (backdrop
  d'alpha quelconque, résultat prémultiplié) — bit-exact avec l'ancien code
  quand le backdrop est opaque, juste aussi sur fond masqué. Chaîne :
  calques `clip` consécutifs → même base. Solo = calque BRUT (sans masque).
  Champ lointain (tuiles) : écrêtage approximé en normal NON-écrêté, comme
  les blend modes (à montrer à Reda).
- **Primary/Secondary** : ⌘clic sur une rangée = sélection secondaire
  (Set dans layerpanel, état de vue). Chip « Sélection : N — annuler »,
  glisser une rangée du groupe = déplacement GROUPÉ (op `layer-reorder`
  avant/après), clic droit → « Supprimer la sélection (N) » (op `batch`,
  UN pas d'undo). Clic simple = Primary + sortie de sélection.
- **Cut/Copy → nouveau calque** : barre `#selection-bar` (visible quand le
  lasso a une sélection) + ⌘C/⌘X. Calque « De la sélection » au-dessus de
  l'actif, devient actif (op `layer-paste`, cutIds vide = copie).
- **Fill Layer** (menu du calque) : un TRAIT-rectangle 2 points à embout
  `flat` (= un quad exact, net à tout zoom, LOD-proof). Alpha Lock actif →
  couvre l'emprise d'encre, tracé alphaLocked = recolore l'encre ; sinon →
  remplit la VUE courante (adaptation canvas infini, à faire valider).
- Correctif au passage : TDZ `selBarShown` (récidive leçon n°11) ;
  `__encre.pick(x,y)` ajouté pour les mesures.

Fichiers touchés : `src/blendmodes.ts` (shader + SHADER_MODE + clip),
`src/layers.ts` (clip/reorder/compose), `src/history.ts` (4 ops),
`src/layerpanel.ts` (secondary + menu), `src/main.ts` (fill, paste, barre,
hooks), `index.html` (CSS + barre + hint).

## 4bis-RÉSOLU. Gate 3C, 1re passe d'autopsie (2026-07-19)

Les 4 signalements ont été mesurés un par un dans Chrome (`?seed=1`,
persistance coupée). Résultat :

- **#2 sélection « vide » au déplacement → VRAI BUG, CORRIGÉ** (leçon
  n°47). Preuve : `champ après move = false / après tick = true`, pixel =
  papier aux 8 étapes du drag. Cause : `moveStrokes` retire le trait du
  chunk à chaque pointermove, la file différée le remonte avec un fondu de
  naissance qui redémarre. Correctif : `StrokeRec.dragging` +
  `beginSelectionDrag` / `endSelectionDrag` (mesh individuel suivi par
  transform pendant le geste, réinsertion unique SANS fondu au lâcher).
  Re-mesuré : encre visible 8/8 étapes, aucun clignotement au lâcher,
  legacy 6/6.
- **#1 vignette blanche à tort → VRAI BUG, CORRIGÉ** (leçon n°48). Pas
  reproduit en séquence propre, mais la cause de classe est certaine :
  `contentBounds() === null` était pris pour la preuve d'un calque vide.
  Correctif : compteur d'encre par calque (`LayerStack.noteInk`, O(1),
  alimenté par addStroke/removeStroke/restoreStroke) — la vacuité se prouve
  sur le DOCUMENT ; sans preuve, on garde la dernière bonne vignette.
  Vérifié : « Vider le calque » donne toujours une vignette blanche (état
  vrai), l'undo la remplit.
- **#3 écrêtage qui « efface la forme » → COMPORTEMENT CORRECT, mesuré.**
  La forme de Reda était au SURLIGNEUR (α 0,45) sombre : sur la barre
  noire, `0,45×28 + 0,55×28 = 28` — identique à la barre, invisible par
  construction. Sa seule part visible était le débord sur le papier, que
  l'écrêtage retire précisément. Mesures : sans clip papier=149/148/146,
  avec clip papier=247/245/240, sur barre 28/28/30 inchangé. Avec un trait
  OPAQUE : sur l'encre de base 224/74/63 conservé, hors base papier. ✅
- **#4 « contenu du calque du haut sous celui du bas » → même explication
  que #3** (translucide sombre invisible sur du noir) **+ la vignette
  blanche de #1**. Aucune inversion d'ordre mesurée : multiply et overlay
  restent exacts au pixel, l'ordre bas→haut de `compose()` est respecté.

**2e passe — la garde du chemin chaud a trouvé 5 trous dans le correctif
du drag ; tous corrigés et re-mesurés** (leçon n°49) : (a) vue dense, les
traits déplacés perdaient leur epoch → invisibles en plein geste (le bug
d'origine déplacé vers le champ lointain) — mesuré APRÈS correctif : 6/6
étapes visibles à 8 000 traits en mode tuiles ; (b) trait déjà en file de
montage → mesh orphelin permanent (garde `s.dragging` dans
processMountQueue) ; (c) Suppr la pointe posée → géométrie d'un trait
supprimé réinsérée dans le chunk (`removeStroke` remet `dragging` à faux) —
mesuré : 0 trait supprimé dans les chunks, aucun fantôme ; (d) `indexOf`
par trait au lâcher = O(sélection × montés) → purge en une passe ;
(e) tessellation pleine par trait → détail 1 au-delà de 64 traits.
Deux points pré-existants corrigés au passage : deux tableaux alloués par
pointermove (ids figés au départ du geste) et un clearTimeout/setTimeout de
persistance PAR TRAIT et PAR FRAME (`markDirtyQuiet` + un seul
`schedulePending()`).

**LIMITE CONNUE, chiffrée (à soumettre à Reda)** : le déplacement d'une
TRÈS grosse sélection coûte O(sélection) aux deux extrémités du geste —
mesuré sur 1 527 traits : **52 ms au poser, 39 ms au lâcher, 2,3 ms par
déplacement** (le par-frame est donc dans le budget ; ce sont les deux
extrémités qui accrochent). Cause : un objet GPU par trait. Si Reda le
sent, la suite est un **mesh proxy fusionné** pour le geste (une seule
géométrie translatée) — chantier à part, pas à empiler pendant le gate.

**3e passe (audit Fable + décisions Reda, 2026-07-19 soir)** :
- **RÉGRESSION tessDetail RETIRÉE** (chunkfield.ts, leçon n°50 mise à jour) :
  l'« abaissement » comparait des détails d'unités différentes (trait vs
  chunk, écart ×1,414) → recuisson en boucle par trait sur ~28 % des zooms.
  Le vrai correctif du LOD menteur = drapeau `coarse` scoré par pickRebake —
  BACKLOG, chantier à froid, jamais d'arithmétique inter-unités.
- **Vignette d'intérim** : extrait accepté (zoom profond, écran couvert)
  SANS marquer le calque propre (delete+re-add = fin de rotation, pas de
  famine) ; un cadrage complet le remplace et nettoie. Mesuré.
- **Décision Reda : Échap/Suppr/interruption pendant un déplacement =
  sélection REMISE À SA PLACE** (cancelSelectionMove — moveStrokes inverse
  avant la mort du geste ; Suppr remet en place PUIS supprime, l'undo
  restaure à la vraie position). Mesuré : Échap→origine, ⌘Z après drag→
  origine, Suppr-pendant-drag+⌘Z→origine.
- Commentaire menteur de moveStrokes corrigé (la garde `deleted` protège
  AUSSI le replay d'historique — contre-exemple de la garde).
- **Écrêtage « qui efface la forme » : CLOS PROVISOIREMENT** (Reda ne sait
  plus si c'était le surligneur ; comportement mesuré correct) — rouvrir
  seulement s'il le revoit avec une brosse opaque.
- Diagnostic Codex validé (vignettes jamais persistées + 4 cas incapables) :
  BACKLOG « vignettes indépendantes de la caméra + persistance
  meta['thumb:<layerId>'] », avec vérif préalable du cas calque masqué/Solo
  envoyé à l'extraction.

**4e passe — application de `docs/protocole-modif.md` au commit bd7b292
(2026-07-19, Opus 4.8)**. Ce commit avait été poussé sans garde (le
protocole venait d'être écrit) : dette soldée par les bancs du §5, tous
verts. Résultats mesurés, à rejouer tels quels en cas de doute :
- **Vignettes, les 4 cas** : contenu débordant → CONTENU ; 3× ⌘Z → CONTENU
  (le cas exact que Reda incriminait) ; caméra très loin → dernière bonne
  vignette GARDÉE (jamais blanchie) ; zoom profond → extrait d'intérim
  (72 px) avec calque qui RESTE sale, puis remplacé par le cadrage complet
  (600 px) et nettoyé au retour en vue globale.
- **Geste, dense** (`?seed=8000` dézoomé, farMode) : 1269 traits
  sélectionnés, drag visible 8/8, Échap restaure les 8000 positions au
  flottant près, 0 trait laissé `dragging`.
- **Geste, legacy** (`?legacy=1`) : drag 8/8, Échap restaure, drag normal
  lâché conservé ET annulable par ⌘Z.
- **Chunks/recuisson** au zoom log2 FRACTIONNAIRE (1,3 — la bande des
  ~28 % où l'ancienne ligne `tessDetail` bouclait) : `perf.chunks` retombe
  de 2,70 à 0,10 ms et reste plat ; « un trait de plus » ne relance rien.
  C'est la preuve par la mesure que la régression n°50 est bien éteinte.
- **Chaîne d'affichage des vignettes** (maillon jamais testé avant) : le
  canvas RÉELLEMENT affiché dans la rangée du panneau est lu au pixel —
  après dessin puis 4 déplacements successifs dans la même zone (le geste
  décrit par Reda), il contient toujours l'encre (~1460 px opaques). Le
  signalement « les traits déplacés disparaissent de la vignette » NE SE
  REPRODUIT PAS sur ce build ; sa capture datait d'avant bd7b292.

**Verdict de la garde sur bd7b292 : aucune violation du chemin chaud**, les
5 mécanismes corrects (TDZ couvert par la garde `if (!movingSel) return` —
elle protège aussi l'accès à `persist` ; ordre cancel→endDrag correct dans
les 3 modes ; double annulation no-op ; pas de famine des vignettes ;
retrait de tessDetail mécaniquement identique au pré-régression). Elle a
signalé 3 durcissements, appliqués et mesurés :
- **Mémo d'intérim** (`interimPose`) : un calque bloqué en intérim payait
  un `contentBounds` + une **lecture GPU synchrone toutes les 400 ms, à
  vie** — hors chemin pointeur mais pile dans la fenêtre INTER-TRAIT d'un
  croquis en zoom profond. Mesuré après : **0 extraction** caméra garée,
  et un trait dessiné sous la même pose rafraîchit quand même.
- `return` d'`updateThumbs` documenté comme **porteur de correction** (le
  Set est muté pendant son itération ; sans lui, boucle infinie en une
  frame si on traite plusieurs vignettes par appel).
- `cancelSelectionMove` passe `false` à `moveStrokes` (pas de recuisson de
  tuiles inutile) ; `moveLastX/Y`/`moveTotalX/Y` hissés en tête de module
  avec `movingSel`/`moveIds` — l'éclatement de cet état est ce qui
  fabriquait le piège de la leçon n°11.

**Puis la garde a trouvé un trou DANS ce durcissement (leçon n°51)** :
`setVisible`/`toggleSolo` écrivent `sc.root.visible`, la cible même de
l'extraction, sans appeler `touch` → caméra garée, la vignette traversait
le basculement de l'œil. Et un bug pré-existant du même nid : `updateThumbs`
n'excluait pas les calques masqués, or l'extraction Pixi **respecte**
`root.visible = false` (mesuré : 350 px → 0 → 350) — vignette blanche pour
un calque qui a du contenu. Corrigé : `touch` dans `setVisible`, toute la
pile dans `toggleSolo`, et `if (!this.effVisible(sc.rec)) continue` en tête
de boucle. Bancs : calque masqué → vignette GARDÉE ; œil basculé à pose
identique → mémo oublié et recapture ; Solo → les deux vignettes tiennent.

**Audit complet des écrivains de `sc.root` (garde, 3e tour — à ne pas
refaire)** : `syncMode` détache/rattache les racines mais l'extraction rend
`sc.root` comme sa PROPRE racine dans les deux modes, donc sans effet — et
c'est pour ça que `setOpacity`/`setBlend`/`setAlphaLock`/`setClip` ont
RAISON de ne pas toucher (appliqués au composite, jamais sur root, comme
Procreate) ; meshes live invisibles hors tracé et `allow` bloque pendant le
tracé ; `mountStroke`/`unmountStroke` couverts par les touch de leurs
appelants (le démontage par frame ne concerne que les traits verrouillés,
absents de `contentBounds`) ; rebase d'origine flottante → `camera.x/y`
changent, le mémo se périme seul (direction conservatrice) ;
**`setFarHidden` protégé PAR CONSTRUCTION** — `this.farMode = hidden` est
posé atomiquement avec le masquage des couches, et `updateThumbs` refuse
tout sur `farMode`, donc aucun touch par frame n'est nécessaire.
Dernier point corrigé : `deleteLayer` touche toute la pile quand on
supprime le calque EN SOLO (la réaffichage général écrivait `root.visible`
partout) — la propriété devient directe au lieu d'émergente. Mesuré.

**TRANCHÉ PAR REDA (2026-07-19) : NON — un basculement de visibilité (œil,
Solo) ne doit PAS être annulable par ⌘Z.** C'est déjà le comportement (aucun
appelant de `setVisible`/`toggleSolo` depuis l'historique), et il s'aligne
sur Procreate. Ne pas « corriger » ce manque d'op d'historique : c'est un
choix, pas un oubli.

**À faire confirmer par Reda** : que #3/#4 correspondent bien à un dab au
surligneur (et non à une forme opaque). Si sa forme était OPAQUE et a
disparu, le diagnostic tombe et il faut rouvrir avec sa scène exacte.
Piste UX si le comportement est jugé déroutant : indicateur de contenu
écrêté hors masque, ou aperçu du masque.

## 4ter. GATE 3C — signalements d'origine (archive)

Quatre signalements, AUCUN feu vert. Protocole : leçon n°45 — autopsie
d'état interne (`__encre.state()`, `strokes[].layerId`, `fieldFor(id).has`,
ordre `layers()` vs panneau, extract de clipTex) AVANT toute explication.
Reproduire de préférence la SÉQUENCE COMPLÈTE de Reda dans une même session
`?seed=1` (traits multi-calques → lasso → Couper/Copier → calque →
suppressions groupées → undo batch → nouvelle scène) : les bugs 3/4
découlent peut-être d'un état corrompu par les NOUVELLES ops (layer-paste,
batch, reorder), pas du rendu.

1. **Vignette de calque vide alors que le calque a du contenu** (capture
   « Rien ?? » : Calque 3 actif, vignette blanche, contenu vert à l'écran ;
   idem Calque 2 plus tard). Piste forte : `updateThumbs` →
   `chunks.contentBounds()` — les traits pas ENCORE montés en chunks
   (montage différé, contenu hors vue) donnent `null` → la branche
   « calque vide → vignette vierge » AFFIRME un faux état et consomme le
   dirty. Fix pressenti : ne déclarer « vide » que si AUCUN stroke
   non-deleted n'a ce layerId (vérité = tableau strokes), sinon garder la
   dernière vignette (extension de la leçon n°43).
2. **Déplacer une sélection au lasso : l'encre ne suit pas pendant le drag**
   (« la sélection est vide » — cadre bleu qui bouge, contenu invisible).
   Cause pressentie : en moteur chunks, `moveStrokes` retire l'entrée du
   field à chaque pointermove ; le remontage passe par la file différée +
   fondu de naissance → invisible pendant TOUT le drag, réapparition après
   le lâcher. Fix pressenti : pendant `movingSel`, matérialiser les traits
   sélectionnés en meshes individuels temporaires (chemin legacy existant,
   `layoutStroke` suit le drag) et ne réinsérer dans le field qu'au lâcher.
3. **Écrêtage : la forme du calque du haut disparaît ENTIÈREMENT** quand on
   active le masque — y compris la partie qui chevauche l'encre de la base
   (captures losange gris / barre noire). NON reproduit par le banc T1
   (même geste, ça passe) → autopsier la scène réelle : maskValid,
   `chainAbove`, extract de clipTex (l'alpha de la base y est-il ?), et
   surtout si le contenu du calque écrêté est bien DANS son chunkfield
   (voir bug 4 — si les chunks du losange sont ailleurs/perdus, tout
   s'explique).
4. **« Problème d'affichage des calques », récurrent selon Reda** : sur la
   même scène, désécrêté, le losange du calque du HAUT apparaît DERRIÈRE
   la barre du calque du BAS (seul le débord dépasse), et sa vignette est
   vide. Le contenu semble ne plus être rendu dans/avec son calque.
   Suspects : appartenance des chunks après les nouvelles ops (paste /
   suppression groupée / undo batch / reorder), ou ordre de compose vs
   scenes. C'est LE bug à élucider en premier — il explique sans doute 1
   et 3.

Rappel : ne PAS re-valider au banc seulement — chaque fix se rejoue sur la
séquence de Reda, puis re-gate avec lui.

## 4. Ce qui reste à faire (dans l'ordre)

### 0. RÉSOLU 2026-07-21 — GATE VAGUE 3 FERMÉ (commits 4ac7d29 (A) + 48b03c2 (B))

**(A) et (B) livrés, testés au banc + hot-path-guard RAS + feu vert manuel
Reda « c'est bon ».** (A) = vignette de groupe REPLIÉ composite
(`updateGroupThumbs` dans layers.ts, `drawGroupThumb` dans layerpanel.ts).
(B) = glisser-déposer avec fantôme visible + espace de dépôt (helper
`beginRowDrag`, `dropTargetIndex` inchangé, leçon n°55 sur le multi-touch).
CLAUDE.md à jour (gate vague 3 fermé). **PROCHAINE PRIORITÉ : tranche 3E —
transformation de sélection (`docs/plan-transform-selection.md`).** Le détail
historique des 2 correctifs est conservé ci-dessous pour référence.

### 0ter. TRANCHE 3E — VALIDÉE (feu vert Reda « le test est ok » 2026-07-22, commit 14297b1)

Transformation de sélection livrée d'un trait + testée au banc (échelle ×2
pivot fixe, rotation centre fixe, flip H/V, réinitialiser, undo/redo
BIT-EXACT, non-régression ?seed=100000 60 fps) + hot-path-guard RAS (2 passes)
+ feu vert manuel Reda. Décision UX (après avoir montré le modèle Procreate du
handbook) : **Procreate fidèle** — nœuds BLEUS = échelle, nœud VERT = rotation
au-dessus, **lecture d'angle temps réel**. Reda avait demandé « rotation aux
coins » puis, voyant que c'est Figma/Illustrator (pas Procreate), a choisi la
fidélité Procreate.

**BACKLOG UX transform (accord Reda 2026-07-22, à reprendre si ressenti manquant)** :
- **Nœud JAUNE (rotation de la boîte)** : n'a de sens qu'avec une SESSION de
  transform PERSISTANTE (notre modèle valide chaque geste au lâcher). Refonte,
  pas un ajout.
- **Geste 2 doigts (twist)** : conflit avec le pinch-zoom calibré (`nav.ts`) —
  demande un arbitrage « transform actif → 2 doigts tournent ».

**PRESSION AU PREMIER TRAIT — DIAGNOSTIQUÉ 2026-07-22 (systematic-debugging,
NON un bug de notre code — Option A retenue par Reda : backlog + on avance)** :
les ~4 premiers traits au stylet après un `cmd+R` n'ont pas de pression, le
5ᵉ marche ; le réglage « Toucher de la pointe » du PILOTE Wacom influe. →
**chauffe du pilote Wacom + Chrome** (le navigateur reçoit la pression via
l'OS ; la chaîne met quelques traits à la délivrer après un reload). PREUVE que
ce n'est PAS notre code : au banc, traits synthétiques 1 et 2 **bit-identiques**
(params/géométrie déterministes) ; `onChange`/`refreshControls` des curseurs ne
touchent RIEN au dessin (donc « toucher la taille répare » = coïncidence /
interaction stylet qui aide la chauffe) ; `setPointerCapture` + `touch-action:
none` déjà en place. Seul point de code confirmé : premier point forcé à `0,5`
(`e.pressure || 0.5` main.ts) = le « rond noir » de l'aperçu, masqué par le
taper sur le trait final — cosmétique. **MITIGATION B DISPO SI DEMANDÉE**
(hot-path, à faire tester) : un trait stylet SANS aucune pression (chauffe)
bascule en pression simulée par la vitesse → trait dynamique au lieu de plat
0,5 ; compromis : le 1er trait d'un stylet déjà chaud pourrait partir en simulé.
Contournements : 2-3 traits d'échauffement après un reload, pilote à jour.
**PARTIEL (Reda 2026-07-22) : « Toucher de la pointe » Wacom sur FERME améliore
(≈ 2 traits sur 3 OK au lieu de ~1 sur 5) mais ne FIABILISE PAS à 100 %** — la
chauffe reste stochastique côté pilote. Reda note aussi que la VITESSE de
départ du trait / le premier contact tablette influe (cohérent avec un réveil
pilote au contact). Si Reda veut du 100 %, seule la mitigation B (bascule
vitesse par-point quand la pression stylet = 0) peut aider — hot-path, à
concevoir soigneusement (leçon 18). **DÉCISION Reda 2026-07-22 : DÉFÉRÉ — il
retestera avec une AUTRE tablette pour isoler si c'est spécifique à sa Wacom
avant tout code.** Non bloquant, séparé de la 3E (validée), pré-existant.

**BACKLOG 3E à reprendre en fin (demande Reda de tout consigner)** :
- Observations garde tolérées (NON bloquantes) : petites allocations de tuples
  par `xformPoint`/`layoutStrokeXform` PENDANT le geste (jamais en dessin) ;
  `Record` de `handlePositions` par frame quand une sélection est au repos
  (overlay UI lasso). À optimiser si un profil le justifie.
- **SÉLECTION PARTIELLE (grosse demande Reda 2026-07-21)** : sélectionner la
  MOITIÉ d'un tracé / d'une forme (aujourd'hui : lasso = trait ENTIER ou rien).
  Faisable MAIS = nouvelle tranche : découpe VECTORIELLE des traits candidats
  au bord du lasso (clip de la polyligne centrale contre le polygone → sous-
  traits pour la partie intérieure, pression interpolée aux coupures, gomme
  clippée aussi leçon 53). Vector-pur, zoom-proof. JAMAIS de masque raster
  (contredit le zoom infini). Procreate le fait en raster (pixels) — nous en
  découpe vectorielle (bord net à tout zoom). À chiffrer comme tranche 3F.

### 0-archive. Le gate VAGUE 3 (test Reda 2026-07-20, tranche 3D groupes)

Reda a testé la tranche 3D (groupes/dossiers, commit 5339582). VERDICT :
groupes OK (fonctionnent avec gomme ET masque d'écrêtage), points 2/3/7
du script confirmés (œil du groupe, clic-entête = sélection + drag de
bloc, gomme qui suit la sélection). **DEUX correctifs restent avant le
feu vert vague 3 :**

**(A) BUG — vignette d'un groupe REPLIÉ = seulement le calque du haut,
doit être le COMPOSITE de tous les membres** (captures de Reda : replié =
« one » bleu seul ; déplié = les 3 calques noir/bleu/rouge). Cause :
`layerpanel.ts makeGroupRow`, branche `g.collapsed` fait
`rowCanvases.set(top, cv)` → l'entête reçoit la vignette du seul membre
le plus haut, via le pipeline de vignette normal.
Correctif visé (sans raster, cohérent avec la vignette simple qui extrait
`sc.root` brut, opacité/blend par calque ignorés — acceptable) :
  - `layers.ts` : nouvelle passe budgétée `updateGroupThumbs(onGroupThumb,
    allow, camera)` appelée au repos depuis la boucle (comme `updateThumbs`).
    Pour chaque groupe REPLIÉ « sale » : bbox monde UNION des membres
    visibles (`contentBounds()` de chaque `sc.chunks`), projetée à l'écran
    (même math que la vignette simple), extraire CHAQUE `sc.root` de membre
    avec le MÊME frame + MÊME résolution, composer bas→haut (drawImage) sur
    un canvas → `onGroupThumb(gid, canvas)`.
  - Marquer sale : `touch(layerId)` ajoute le groupe du calque à un
    `groupThumbDirty:Set<number>` ; idem `setGroupCollapsed`/`setGroupVisible`/
    changements d'appartenance (`assignGroup`/`setLayerGroup`/`dissolveGroup`).
  - Gardes (leçons 43/54) : différer (rester sale) si un membre a
    `field.lastAddAt < 300 ms` ou si l'union est essentiellement hors écran
    (mêmes seuils que la vignette simple). Ne composer QUE les groupes
    `collapsed` (déplié = les membres affichent leurs propres vignettes).
  - `layerpanel.ts` : `groupCanvases:Map` + `groupThumbCache:Map` +
    `drawGroupThumb(gid, source)` exposé ; `makeGroupRow` collapsed enregistre
    le canvas d'entête sous `gid` (retirer le hack `rowCanvases.set(top, cv)`).
  - `main.ts` : appeler `stack.updateGroupThumbs((gid,cv)=>panel.drawGroupThumb(gid,cv), allow, camera)` après `updateThumbs`.

**(B) UX — glisser-déposer d'un calque : le rendre VISIBLE + ouvrir un
ESPACE à la destination** (demande Reda point 6). Actuel : `.glisse` =
`opacity: 0.45` (calque déplacé quasi invisible), drop via
`dropTargetIndex(clientY)` (rangée réelle la plus proche — logique
ÉPROUVÉE, Reda confirme que le reorder marche : NE PAS y toucher).
Correctif visé (panel DOM, hors chemin chaud) : helper `beginRowDrag`
partagé par `makeRow` + `makeGroupRow` :
  - un « fantôme » (clone de la/des rangée(s), `position:fixed`,
    `pointer-events:none`, pleinement visible) SUIT `clientY` ;
  - un placeholder « espace » (div pointillés, hauteur de rangée) inséré
    dans `.rangées` à la position de drop, recalculé à chaque pointermove,
    placé du même côté que la rangée `dropTargetIndex` selon clientY vs son
    midpoint (cohérent avec le drop) ;
  - rangée(s) source masquée(s)/dimmée(s) pendant le geste ;
  - pointerup : retirer fantôme+placeholder, drop via `dropTargetIndex`
    INCHANGÉ ; pointercancel : cleanup sans drop ; nettoyage strict
    (pointerId filtré, retrait des écouteurs window — comme l'existant).
  - Groupe : le fantôme = clone de l'entête (badge N) ; le bloc entier suit.
  - CSS `index.html` : remplacer `.glisse{opacity:.45}` par un style
    « soulevé » + styler `.drop-gap` et `.drag-ghost`.

**Clarifications à redonner à Reda (pas des bugs)** :
  - Point 4 : clic DROIT sur l'ENTÊTE de groupe = Renommer/Dissoudre/
    Supprimer ; « Combiner vers le bas » (menu d'un calque) = le grouper
    avec celui du dessous sans fusionner.
  - Point 5 : « Grouper » groupe déjà des calques VIVANTS (rien dupliqué)
    = la convention Procreate/Illustrator ; le copier→groupe (⌘C) est une
    COPIE distincte. Les deux coexistent. (Proposer de rendre le
    copier→groupe optionnel — calques libres — s'il préfère.)
  - Point 8 : c'était un test de non-régression (vignette de collage vide,
    leçon n°54) — rien à faire, validé de fait par son test de collage.

Une fois (A) et (B) faits + garde `hot-path-guard` + re-test Reda → feu
vert VAGUE 3, mettre à jour CLAUDE.md (vague 3 A→3D validée), PUIS ouvrir
la **tranche 3E** (transformation de sélection, plan-transform-selection.md).

### Questions de convention — À VALIDER AVEC DES BETA-TESTEURS (fin de projet)

Décisions volontairement REPORTÉES par Reda (2026-07-20) : ne pas trancher
seul, recueillir le retour d'utilisateurs réels quand le produit est mûr.

- **Copier→groupe vs calques libres** (point 5 du gate 3D). Aujourd'hui,
  ⌘C d'une sélection multi-calques crée un GROUPE « De la sélection » (les
  copies emballées dans un dossier). Reda n'est pas sûr que ce soit LA
  convention attendue (Procreate/Illustrator : le collage crée plutôt des
  calques libres, le groupe étant une action séparée « Grouper »). Rappel
  utile : « Grouper » groupe déjà des calques vivants sans rien dupliquer.
  → Garder tel quel POUR L'INSTANT ; question à poser aux beta-testeurs :
  « le copier-coller doit-il produire un groupe, ou des calques libres ? »
  Changement trivial (retirer le bloc `assignGroup` de `copySelectionToNewLayer`).

### Historique du gate (archive)

1. **Gate 3C** : 2e passe du 2026-07-20. VERDICT REDA sur le script de
   6 tests : 1-4 ✅ (gomme mono-calque instantanée ; trous conservés à la
   fusion ; débords écrêtés cuits sans réapparition ; fusion écrêtée
   acceptée dans ses cas réels). Tests 5-6 = 2 retours, CORRIGÉS
   (commit e24ffcd, garde RAS) :
   a) BUG (leçon n°53) : déplacer une sélection multi-calques laissait les
   bandes de gomme sur place (« la gomme disparaît, ⌘Z la ramène ») — le
   lasso transporte désormais les traits erase (sans teinte ni mesh de
   drag ; copie et suppression les transportent aussi) ;
   b) DÉCISION REDA : la copie d'un calque écrêté ne doit PAS être refusée
   — refus levé, drapeau clip reproduit sur la copie (chaîne identique si
   la base est copiée aussi, sinon écrêtage positionnel sur la nouvelle
   base). Le masque d'écrêtage SURVIT au déplacement groupé (confirmé).
   3e passe (2026-07-20) : Reda a validé champ lointain écrêté et Fill vue
   courante (« c'est ok ») et confirmé la sémantique voulue du collage :
   TOUT se retrouve à l'identique (écrêtage, gomme, opacité, blend) — un
   collage de calques entiers ≡ dupliquer avec leurs modifs. Son test a
   trouvé la leçon n°54 (vignette d'un calque collé restée vide jusqu'au
   basculement d'œil — course capture/montage différé/fondu de naissance),
   CORRIGÉE commit f3fea4f, vérifiée au banc (3 paires copie/source
   pixel-identiques). À RE-TESTER par Reda : n°5 (déplacement
   multi-calques avec gomme — transitoire assumé : les trous s'éclipsent
   PENDANT le geste, reviennent au lâcher ; le cadre bleu peut dépasser
   l'encre si une bande de gomme déborde), n°6 (copie avec calque écrêté,
   avec et sans sa base) et la vignette du collage (plus jamais vide).
   Itérer JUSQU'AU feu vert, puis mettre à jour CLAUDE.md (statut 3C
   validée) comme les tranches précédentes.
1bis. **DEMANDE REDA (2026-07-20) — transformation de la sélection.**
   Plan d'exécution COMPLET : `docs/plan-transform-selection.md` (périmètre
   V1, architecture en 6 points, pièges du registre, gate de clôture) — à
   suivre tel quel, après le feu vert 3C.
1ter. **DÉCISION REDA (2026-07-20) — GROUPES de calques, pas d'aplatissement.**
   L'aplatissement du collage multi-calques (proposé puis écarté) est
   REMPLACÉ par sa contre-proposition, meilleure : des GROUPES (dossiers
   Procreate). Coller une sélection multi-calques → UN groupe « De la
   sélection » contenant les copies ; zéro cuisson, zéro perte (écrêtage,
   gomme, blends, opacités intacts, vectoriel intégral), repliable dans le
   panneau, déplaçable/masquable/transformable d'un bloc, dépliable pour
   retoucher. Le besoin « groupes » (remis à « si besoin confirmé » en
   vague 3) est CONFIRMÉ → chantier à part entière, à ouvrir APRÈS le feu
   vert 3C et AVANT la transformation (le transform d'un groupe en
   découle). TRANCHE 3D LIVRÉE (2026-07-20, bancs scriptés passés au
   pixel, à valider par Reda) : LayerGroup (Map + groupId sur LayerRec,
   invariant « membres consécutifs » maintenu par adoption au drop +
   réparation dans onMoveGroup — jamais par normalisation cachée) ;
   effVisible tient compte de l'œil du groupe (pass-through sinon) ;
   panneau : entête (flèche pli, vignette du membre haut quand replié,
   nom · N, œil, drag de bloc, menu Renommer/Dissoudre/Supprimer),
   bouton Grouper sur la sélection multiple, Combiner vers le bas ;
   clic entête = Primary sur le membre haut + Secondary sur le reste
   (lasso/drag/suppression en héritent sans mécanique neuve) ; collage
   multi-calques → groupe « De la sélection » (1 seul undo, batch) ;
   ops group-create / group-dissolve / layer-group ; persistance meta
   'groups' (rétro-compatible, groupes vides non persistés) ; ciblage
   de drop par rangée réelle (dataset.stack — l'ancien delta × hauteur
   mentait dès qu'une entête s'intercalait). Hors V1 : opacité/blend de
   groupe (pass-through), groupes imbriqués (refusés avec toast).
   ⚠️ Limite documentée au passage (indépendante des groupes) : dans
   « Fusionner vers le bas », une bande de gomme migrée perce AUSSI
   l'encre plus ancienne du calque d'accueil (la gomme n'est scopable
   qu'en id, pas en calque d'origine) — à dire à Reda si son test le
   croise ; les groupes évitent justement d'avoir à fusionner.
2. **Reste vague 3** (docs/vague3-calques.md §2) : « groupes de calques »
   seulement SI le besoin se confirme avec Reda (sinon les marquer
   explicitement remis à plus tard).
3. Vague suivante selon `docs/plan-vagues.md` (sensation/entrée pro), avec
   relecture des leçons AVANT d'ouvrir le chantier.
4. Backlog V2 déjà acté (ne pas rouvrir sans Reda) : ressenti du dézoom
   profond multi-calques ; récupération forensique du trait perdu ;
   Fill de la SÉLECTION (polygone) — attention leçon n°1, earcut interdit.

## 5. Pièges spécifiques à ne pas re-payer

- Le `blendMode` de la RACINE d'une passe `renderer.render` est ignoré →
  toujours envelopper (leçon n°38). Les textures de RT redimensionnables →
  `dynamic: true` (n°39). Translucide = flux ordonné par id, pas de fondu
  alpha sous depth test (n°35/40/41/42). Culling par bbox d'ENCRE (n°45).
- L'ordre d'initialisation de `main.ts` : tout ce que `tools.install` ou
  `clearSelection` touchent doit être déclaré AVANT (n°11 — deux fois déjà).
- Ne JAMAIS proposer de « cuire » quoi que ce soit en raster définitif :
  le zoom infini vectoriel est le produit.
