# Dettes du chantier zoom phase 2 (T2b-2 → T4-T6) — registre versionné

> Créé le 2026-08-21 sur demande de la garde de T2b-2/T2 : « une dette doit
> atterrir dans un support VERSIONNÉ, pas un rapport de scratchpad » (le
> scratchpad meurt au redémarrage — leçon du commit 1f19740). Chaque entrée
> nomme son découvreur, son état, et la tranche qui doit la solder. À COCHER
> au fur et à mesure ; une dette soldée reste listée, barrée, avec son commit.

## A. BUG PRÉEXISTANT ACTIF (indépendant des nœuds — casse déjà)

- [ ] **A1 — Trois détenteurs de coordonnées monde absents du rite de
  rebasage.** La boucle de `rebaseIfNeeded` (main.ts:16767) décale dix
  détenteurs de monde ; il en manque : `selLassoWorld` (main.ts:2358),
  `chemin` du lasso par taps (main.ts:2026 — vit en monde précisément pour
  survivre à un pan ; un rebasage entre deux taps le décale sous lui),
  `fxMasque` (layers.ts:144 — `stack.shift` ne décale que les champs de
  chunks). Fenêtre réelle : un rebasage exige |centre|×zoom ≥ 1e12 PENDANT
  qu'un lasso par taps ou un masque est vivant — rare, pas nul. Découvert par
  garde-t2b2-t2 en contre-vérifiant les verdicts « V ». À solder par une
  tranche courte dédiée (ajouter les trois au rite), AVANT T4 de préférence.

- [x] ~~**A2 — `camera.table.vider()` laisse `camera.node` (et son mémo)
  pointer dans le vide.**~~ Les deux chargements de document (disque et `.encre`)
  vident puis rechargent la table sans toucher `camera.node`. Caméra descendue,
  elle resterait pointée sur un nœud disparu : `composer` sortirait sans rien
  composer et rendrait la pose LOCALE en la présentant comme une pose de racine
  — fausse d'un facteur 2^(32·profondeur), silencieusement. Élargissement
  (garde T3) : le mémo de profondeur est clé sur `node` et suppose « la
  profondeur d'un nœud ne change jamais » — faux dès que la table est
  RECHARGÉE sous les mêmes ids. (t2b2-t3, élargi par sa garde.)
  → **SOLDÉE par T5b** (devenue urgente : `node ≠ 0` persistant rend la
  fenêtre réelle) : `Camera.viderTable()` — `racine()` PENDANT que la table
  est encore vraie, vidage, puis invalidation du mémo (`_memoNode = -1`, la
  moitié ÉLARGIE : le mémo supposait la table immuable). Méthode unique pour
  les deux chargements (n°115 — une 3ᵉ copie aurait perdu une moitié).
  Sabotages S-b (pose locale sur nœud fantôme : le 2^32 rendu VISIBLE,
  1 KO exact) et S-c (mémo périmé « node 2 · étage 2 », 1 KO exact) ; cas
  A2-mémo du banc : même id de nœud, autre profondeur → l'étage se
  RECALCULE. (T5b.)

- [x] **A3 — SOLDÉE (2026-09-02, campagne de finalisation, bloc 4).** Le rite décale désormais
  `a.fx0/fy0/fx1/fy1` du même vecteur que `a.x/a.y` (racine seulement, sentinelle « pas posée »
  préservée). Banc neuf `npm run banc:a3` (encre posée à 10⁶ du monde, loupe montée, un cran de
  zoom qui fait franchir 10¹² : le rite se joue SANS quitter la loupe) : après le rite, chaque
  fenêtre de racine contient encore son ancre (1/1), `retessFenetre` 0 → 0, ancres bougées de
  −10⁶ (contre-preuve). Chiffre du montage de l'enquête (0 → 4) non rejoué : sur ce montage-ci la
  fenêtre était re-posée par la re-tessellation de LOD du cran de zoom, qui masquait le sens
  bénin ; le sens dangereux reste non observé, comme avant. Texte d'origine ci-dessous.
- [x] ~~**A3 — Le rite de rebasage décale les ancres de loupe mais PAS leur
  fenêtre de clip.** main.ts (rite, zone 17100) : `a.x`/`a.y` sont décalés,
  les quatre champs `a.fx0/fy0/fx1/fy1` (la fenêtre rangée, EN MONDE — leur
  doc-comment le dit) ne le sont pas. Après un rebasage, `fenetreCouvre`
  compare une vue en nouvelles coordonnées à une fenêtre en anciennes : soit
  re-tessellation pour rien, soit — l'autre sens — la garde AFFIRME couvrir
  une vue que le mesh ne porte plus et IL MANQUE DE L'ENCRE jusqu'au prochain
  ré-ancrage. PRÉEXISTANT (identique au bit dans 66a8039 et 90102b7, donc pas
  T2b-2). C'est LA forme du symptôme de Reda (fond visible dans l'encre dense
  au fond du zoom, où le rebasage est fréquent — à ×4,2e9 il suffit d'un
  centre à 238 unités de l'origine). Motif n°115 : deux moitiés d'une même
  donnée, une seule honorée par le rite. CONFIRMÉE PAR LA MESURE dans son sens
  BÉNIN : au montage « loin de l'origine », retessFenetre saute 0→4 exactement
  au palier du rebasage (camX 3,0e3→0) et reste à 4 — du travail forcé en
  trop ; le sens dangereux (couverture affirmée à tort → encre manquante) non
  observé en headless, non exclu. (enquete-parasites, A/B final : 5 montages
  × 2 arbres, 10 tables à 100 % — le symptôme de Reda NON reproduit en
  headless ; piste restante = rastériseur/GPU, famille n°23.)

- [ ] **A4 — Le rite de rebasage ne translate pas les ORIGINES des nœuds
  (`ox/oy` de la table) : le monde profond, invariant dans ses nœuds, ne
  SUIT pas la translation racine.** Découvert par la garde T5c en démolissant
  le commentaire du filtre `shiftReperes` (son B-1 : la boucle des traits du
  rite décalait TOUT — les recs profonds recevaient un vecteur RACINE en
  unités LOCALES, jusqu'à ~10^12 unités, PERSISTÉ ; les champs par nœud
  pareil ; l'index par nœud divergeait. **Corrigé par T5c** : le rite est
  désormais « racine seulement » PARTOUT — recs, chunks par nœud, index,
  repères, session profonds immobiles dans leurs nœuds). Le RÉSIDU, assumé :
  après un rebasage, le profond vu DEPUIS LA RACINE est décalé de dx (les
  `ox/oy` n'ont pas suivi) — sub-pixel dans les vues mixtes réelles,
  invisible depuis l'étage (le rendu local ne dépend pas d'`ox/oy`). À
  couvrir par la tranche « rebasage PAR NŒUD » (`node.ox += d`, mur n°4 du
  plan §6.10 de docs/zoom-profond.md). (T5c, garde src B-1.)

## B. DETTES-T4 (inatteignables tant que la naissance est épinglée à zéro —
## à solder dans la tranche de levée, marquées ⚠️ DETTE-T4 au code)

- [x] ~~**B1 — Le return de refus d'`endStroke`**~~ (main.ts:15076) est APRÈS
  `drawing = false` et AVANT tout le nettoyage de fin de geste : emprunté à la
  levée, le ruban vif resterait affiché et `livePoints` contaminerait le trait
  suivant. À la levée : sauter au nettoyage, jamais sortir. (T1, garde.)
  → **SOLDÉE par T2b-2/T4** : bloc étiqueté `finTrait` + `break finTrait`. Le
  refus reste INATTEIGNABLE (`ndNaissance()` rend `camera.node`, que `poserVue`
  recopie sans jamais refuser) — écrit juste quand même, précisément parce
  qu'aucun banc ne peut le rougir.
- [x] ~~**B2 — `startXform`**~~ (main.ts:12507) : `xforming`/`xHandle`/`xStartBox`
  posés avant le refus — un geste armé sans matrice. (T1, garde.)
  → **SOLDÉE par T2b-2/T4** : le refus se prend AVANT la première écriture
  d'état. Il est désormais ATTEIGNABLE (⌘A sur un document qui mêle racine et
  profondeur) et joué par `banc:naissance-profonde` § 8.
- [x] ~~**B3 — pointermove du drag**~~ (main.ts:14529) : `moveLast*` non mis à
  jour sur refus — si la sélection redevenait homogène en cours de geste, le
  delta accumulé s'appliquerait d'un coup. (T1, garde.)
  → **SOLDÉE par T2b-2/T4** : le refus consomme la position avant de sortir.
- [ ] **B4 — `selectionBBoxWorld` mélange DEUX sources** (main.ts:11769-11800)
  et `ndCommun` n'interroge que `selected` : (a) `selected` vide + pendings →
  nœud SUPPOSÉ 0 par la clause `nd === -1 ? 0` ; (b) `selected` et pendings de
  nœuds différents → boîte à deux unités sans que −1 ne sorte. (T2, garde —
  deux cas, pas un.)
- [ ] **B5 — `lassoCout.payants++` / `lameBilan.payants++` incrémentés AVANT
  le refus `null`** : compteurs de sonde — mais `payants/candidats` est LA
  grandeur qui a calibré les gardes de coût (96,8 % ; 100 %→4,3 %) : un payant
  compté sans travail fausserait le chiffre qui justifie le garde. (T2.)
- [ ] **B6 — `ndCommun` sur `.map` alloué au nudge** (main.ts:11686) : boucle
  sur `nudgeIds` en T4 (répétition clavier). (T1.)
  → **PAS soldée par T4, et c'est un arbitrage assumé** : les deux remèdes
  coûtent plus cher que la dette. Une seconde porte `ndCommunIds` ferait DEUX
  écritures d'une même règle (n°66, et c'est la règle qui décide où part
  l'encre) ; un tampon de module partagé ajouterait un état vivant entre deux
  appels (n°49) — tout ça pour une allocation par FRAPPE CLAVIER, hors du
  chemin pointeur→pixel, sur un chemin qui parcourt déjà la sélection entière
  juste après. À reprendre le jour où `ndCommun` sera de toute façon réécrit.
- [ ] **B7 — `?legacy=1` : `selectionCandidates` rend `mounted` SANS filtre de
  nœud** (main.ts:7396) : le jour où un trait d'un nœud hors chaîne y est
  monté, les quatre replis `null` deviennent atteignables ensemble, par ce
  chemin-là seulement. (T2, garde.)
- [ ] **B8 — `cacherTout` re-parcourt un champ injoignable ENTIER à chaque
  frame** (chunkfield.ts, appelé par le layout des nœuds injoignables) :
  Pixi court-circuite `set visible` inchangé (pas de propagation), mais 10⁵
  chunks abandonnés = 10⁵ comparaisons/frame pour rien. À la levée : sortie
  anticipée sur compteur local — JAMAIS `layer.visible` (propriété de
  `setFarHidden`). (T3, garde G2.)
- [ ] **B9 — Le budget de maintain compte des parts que les injoignables ne
  consomment pas** (layers.ts, `parts = 1 + chunksParNoeud.size` puis la
  boucle saute les injoignables) : la recuisson LOD ralentit d'autant, le
  transitoire de zone froide s'allonge. Compter les parts effectivement
  servies. (T3, garde G3.)
- [ ] **B10 — Deux replis différents pour le même refus de pose d'étage** :
  `remplacerDocument` garde l'ANGLE du fichier avant le refus (setAngle avant
  le if), le jumeau `appliquerBase` fait setAngle(0) — motif n°115.
  ~~Inatteignable aujourd'hui.~~ Harmoniser sur le jumeau. (T3, garde G4.)
  AMENDEMENT (T5b, garde src) : **ATTEIGNABLE depuis T5b** — la branche
  « nd valide-inconnu » des deux lecteurs rend le refus réel (base/fichier
  mixtes façon B28). L'asymétrie est en partie structurelle (l'angle n'est
  persisté qu'au `.encre` ; `SavedCamera` n'en a pas), sans danger mesuré —
  l'harmonisation reste due.
- [x] ~~**B11 — `recentrer` réécrit un repère depuis une pose de RACINE sans
  toucher `r.nd`**~~ (reperes.ts:405) : un repère profond recentré deviendrait
  une pose de racine étiquetée d'un étage — exactement ce que `poseDuRepere`
  empêche. (T3, garde G5 — dette D4bis.)
  → **SOLDÉE par T5c** : `ajouterRepere`/`recentrer` passent par
  `poseAncrable()` (pose locale + nd ; matérialisation du nœud vierge — un
  repère est une raison légitime de faire entrer un étage au fichier) et
  `recentrer` suit l'étage dans les DEUX sens (racine→profond,
  profond→racine). Sabotage S-δ (recentrer sans nd = l'ancien monde) :
  1 KO exact. (T5c.)
- [ ] **B12 — Un champ dont le nœud devient injoignable PENDANT une recuisson
  garde son job ouvert** (chunks fresh alloués) jusqu'au retour du nœud.
  Borné, non fatal, inatteignable aujourd'hui. (T3, garde G9.)

## B'. DETTES OUVERTES PAR LA LEVÉE (T2b-2/T4) — atteignables MAINTENANT

- [x] ~~**B13 — LES INSTRUMENTS DE SÉLECTION PROJETTENT EN RACINE, et c'est
  VISIBLE.**~~ `drawSelectionBox` (main.ts:13611) et `handlePositions`
  (main.ts:12544) prennent une boîte rendue par `selectionBBoxWorld` — donc en
  unités du nœud des traits sélectionnés — et la projettent par
  `camera.worldToScreenX/Y`, c'est-à-dire depuis la RACINE. Sélectionner un
  trait profond montre donc sa TEINTE (qui, elle, est juste) mais son CADRE et
  ses POIGNÉES partent à ~10¹⁴ px : pas de cadre visible, et le hit-test des
  poignées ne mord jamais — donc **pas de rotation ni d'échelle sur une
  sélection profonde**. Le déplacement, lui, fonctionne (`dansBoite` et le
  glissement sont convertis, mesurés au § 7 et § 8quater du banc). Même famille :
  `showXformAngle` (bulle d'angle), `recentrerSelection` (`fitTo` sur des
  bornes locales enverrait la caméra à 2³² de sa place), `ouvrirSnapBoite` et
  les guides d'accrochage. Correctif : la même triade que T1/T2
  (`camera.noeudVersEcran(x, y, ndCommun(selected))` + refus propre), mais
  `ndCommun(selected)` est en O(|sélection|) et ces sites tournent PAR FRAME —
  d'où une tranche courte dédiée (mémoriser le nœud de la sélection à sa
  formation) plutôt qu'une ligne. **Découvert en mesurant la levée ; hors de son
  périmètre, et pas corrigé par elle.**
  → **SOLDÉE par la tranche « B13 + B16 » (P0, 30/09), avec B16** (mêmes sites,
  même triade). `ouvrirSnapBoite` et les guides l'étaient déjà par A9 (2e947cd).
  Le nœud mémorisé est celui de la BOÎTE (`noeudBoite()`), calculé dans la MÊME
  boucle que les bornes de `selectionBBoxWorld` et armé par la même époque
  (`selGeomEpoch`, qui compte déjà chaque écrivain d'appartenance et de
  géométrie ; le `nd` d'un trait ne change jamais) : O(1) par frame, aucun état
  de plus à remettre à zéro. Cadre, poignées et bulle se projettent par
  `poserVueBoite()` + `boiteEcranX/Y` (l'expression de `worldToScreenX/Y` sur la
  pose du nœud) ; `startXform`, `updateXform` et le posé dans la boîte lisent le
  même nœud ; « Recentrer » cadre DANS le nœud par `allerEtage` (glisse dans
  l'étage de la caméra, saut net vers un autre — la porte des repères T5c), la
  racine gardant `fitTo` au bit.
  AMENDEMENT au texte ci-dessus : « le déplacement, lui, fonctionne » n'était vrai
  que si `selected` était NON VIDE. Un lasso qui ne fait que COUPER un trait
  profond laisse `selected` vide (la découpe vit dans `pendingInsideBox`) :
  `ndCommun(∅)` rendait la racine, le posé tombait hors de la boîte — le morceau
  découpé ne se SAISISSAIT pas (mesuré sur HEAD, ×10¹² et décor à cheval), et le
  jour où la poignée aurait mordu, `startXform` aurait mesuré un pointeur de
  racine contre des bornes de nœud. D'où le nœud de la BOÎTE et pas celui de
  `selected`.
  DÉCISION « à cheval » (sélection sur DEUX nœuds, ⌘A sur un document profond),
  telle que la garde de la tranche l'a tranchée : pas de boîte — ses bornes
  mêleraient deux unités, et aucun geste d'écran n'y a de matrice unique (le
  glissement la refusait déjà, B3) — donc ni cadre ni poignées. L'état est DIT À
  LA FORMATION (le toast de ⌘A et les causes du lasso portent « à cheval sur deux
  profondeurs : ni cadre ni poignées », dans LEUR toast — le slot est unique) et
  TENU tant qu'il dure : les contrôles qui transforment d'après la boîte
  (Retourner H/V, ↻ 45°, la saisie d'angle, Recentrer) sont GRISÉS, leur raison
  en `title` (`syncChevalBoite`, appelée par `syncSelectionBar` ET à chaque
  frame par `drawSelectionBox` : `removeStroke` ne resynchronise la barre que
  quand la sélection se vide, et un ⌘Z qui retire l'unique trait de l'autre nœud
  laissait sinon la barre grisée sous une boîte redevenue réelle). Un contrôle
  grisé N'AGIT PAS : Chrome délivre bel et bien `pointerdown` à un bouton
  désactivé (mesuré, sabotage S9 : sans la garde du câblage, « Retourner H »
  retourne une sélection à cheval autour d'un centre qui mêle deux unités). Le
  premier jet disait l'état par un toast au POSÉ : refusé par la garde — il
  partait sur TOUT posé, y compris le tap qui rendait un cadre. Le grisé ferme
  aussi le résidu « Color Fill éteint + ⌘A à cheval = rien de visible » (la
  rangée commune, angle et ↻ 45°, est visible sous S comme sous V). Pas de
  conversion vers le nœud commun : elle exigerait une matrice par nœud, et
  convertir un pivot de racine vers un nœud profond est la conversion « vers le
  bas » que le §6.2-3 a mesurée non tenable.
  ET LA MOLETTE PENDANT UNE POIGNÉE (garde) : `isDrawing` n'inclut pas
  `xforming`, donc la molette zoome sous une poignée tenue ; quelques crans
  vers l'arrière (onze juste après une descente, davantage plus haut dans
  l'étage) font remonter la caméra au-dessus du nœud de la sélection, et le premier jet laissait le mesh FIGÉ à l'écran, la bulle
  périmée, puis COMMETTAIT la rotation au relâché. Le ticker abandonne
  désormais le geste dès que `poserVueBoite` refuse sous `xforming`
  (`abandonnerXformHorsVue` : la porte de l'Échap — `cancelXform`,
  `endSelectionDrag`, découpe matérialisée scellée — et un toast si quelque
  chose avait bougé).
  Banc `banc:transform-profond` (paliers ×1, ×10⁶, ×10¹², ×10²⁰, décors à cheval,
  ancêtre — sélection dans l'étage 1, caméra dans l'étage 2 — et ancêtre racine ;
  bases 49d184a et 2148999, chiffres identiques) : HEAD **129 OK · 47 KO** (×1
  et ×10⁶ verts), premier jet rebasé **184 OK · 8 KO** (le toast au posé, le
  grisé absent, la molette),
  correctif **192 OK · 0 KO · 14 contre-preuves · 2 non joués** (la découpe au
  lasso à ×10²⁰ et dans l'étage 2 : constat A42, lasso inerte), idem en
  `?legacy=1`. Dix sabotages : les six des sites (S1-S6, mesurés sur la base
  8e82d59 avec le premier jet) ne font tomber que les oracles de leur site, aux
  paliers profonds seulement ; S7 (grisé non tenu par frame) → 1 KO, le ⌘Z qui
  retire X ; S8 (pas d'abandon) → 3 KO, la molette ; S9 (garde du bouton
  désactivé retirée) → 1 KO, le contrôle grisé qui agit ; S10 (bulle non cachée
  sur refus de `showXformAngle`) → 0 KO, ATTENDU : ce refus est inatteignable
  (`updateXform` sort avant, sur le même nœud), c'est l'abandon du ticker qui
  cache la bulle. A/B à la racine sur `?seed=8000` (×0,5 ; ×0,02 avec 2 412
  traits sélectionnés, 64 découpes en attente, 2 478 meshes en vol) : poignées,
  bulle, meshes pendant la rotation, géométrie au lâcher, ⌘Z, pose après
  « Recentrer », hôtes d'aperçu et images IDENTIQUES AU BIT (seule l'image
  d'après « Recentrer » varie — témoin contre témoin aussi : cuisson asynchrone,
  pas le correctif). Coût : 0 appel à `table.chaine()` par frame dans le cas
  courant (sélection dans le nœud de la caméra), 1 par frame quand elle vit dans
  un nœud ANCÊTRE.
- [x] ~~**B14 — Un export SORT la caméra de son étage.**~~ `exporter.ts` restaure sa
  pose par les six SETTERS, qui appellent `racine()` : la caméra remonte, puis la
  bascule d'après la fait redescendre — et la pose locale reconvertie a perdu de
  la précision (mesuré : ~3 px d'écart à 5·10¹⁰, l'ulp de l'origine du nœud
  ramenée à l'écran, §6.2-3 « on ne convertit jamais vers le bas »). Le rendu
  s'en remet (`stack.layout` tourne à chaque frame, mesuré), l'encre ne bouge
  pas — mais la VUE saute d'un pixel ou trois après un export. À solder en
  sauvegardant/restaurant `node` + la pose LOCALE, pas la pose composée.
  → **SOLDÉE par T4** (`Camera.poseLocale`/`restaurerPose`, consommées par
  `exporter.ts`). Il a fallu la solder DANS cette tranche parce que son
  instrument passe par l'export : à 10^40 le saut ne vaut plus trois pixels mais
  `ulp(racine) × zoom` = ~10^30 px, et le banc déplaçait ce qu'il mesurait.
  **Deux effets mesurés en A/B** : (a) `banc:naissance-profonde` passe de
  30 OK · 1 KO à **31 OK · 0 KO** — le rouge « 6ter, l'encre réimportée ne se
  voit pas » que la tranche de la levée déclarait NON EXPLIQUÉ (son § 8.9) avait
  cette cause ; (b) `banc:etage` cesse d'être bit-identique au témoin, sur la
  SEULE ligne du compteur cumulatif de bascules (4 → 2 : l'export ne provoque
  plus deux bascules parasites). Attribution PROUVÉE : ce correctif seul reverté,
  la sortie redevient `0299c360…` au bit.
- [x] ~~**B15 — La loupe de la phase 1 vit en unités de RACINE.**~~ `ancreGrille`,
  `optionsEcran` et l'ancre rangée dans `ancresLoupe` sont dérivées de
  `camera.x`/`camera.zoom`. C'est cohérent aujourd'hui parce qu'un trait
  PROFOND ne prend plus de loupe (son `A` local est celui de l'écran, cf. le
  correctif d'`aChamp`) et qu'un trait de RACINE en prend une dans son propre
  repère. La combinaison mixte — un trait profond assez loin de la caméra dans
  SON nœud pour dépasser `A_HAUT` — deviendra atteignable dès que la profondeur
  dépassera Δ = 1 (T4 du plan). À solder avec 2b.
  → **À MOITIÉ soldée par T4, et l'autre moitié est un CHOIX, pas un oubli.** Un
  trait dont `log₂ zoomₐ` dépasse `SEUIL_EXACT` prend une ancre en unités du
  NŒUD DE LA CAMÉRA (`ancreGrilleNoeud`), et c'est la seule qui ait un sens : son
  repère à lui n'est plus atteignable. Un trait de RACINE regardé sous le seuil
  garde une ancre de racine — cohérent, puisque `optionsEcran` convertit
  l'ancre en px de DESSIN par `s.drawZoom`. Les deux repères coexistent, séparés
  par le drapeau `arete` de l'entrée d'ancre, et ses quatre lecteurs portent
  chacun leur branche (liste au code, `ancresLoupe`).
  AMENDEMENT (mesure B27, 2026-08-22) : **la moitié restante est MESURÉE
  VIVANTE et DOMINANTE** — voir B27-2b (loupe d'un trait profond VIDE par
  construction, px 15 242→0 au montage propre ; la prémisse « le A local
  d'un profond reste petit » est fausse, 1,4e6 mesuré). Cœur de T-B27a.
  → **SOLDÉE ENTIÈREMENT par T-B27a** (l'arête l'était par T4) : LA LOUPE
  VIT DANS LE NŒUD DE SON TRAIT — `ancreGrilleTrait(s)` (nd 0 →
  `ancreGrille()` au bit), `optionsEcran` au zoom de la vue AU NŒUD,
  `fenetreCouvre` branche nœud (majorant demi-diagonale, repli si
  injoignable), ancres profondes exclues du rite. Deux régimes, deux
  repères : loupe = nœud du TRAIT (atteignable par définition sous
  2^SEUIL_EXACT), arête = nœud de la CAMÉRA (le repère du trait n'y est
  plus atteignable), séparés par le drapeau `arete`. Témoin
  `banc:loupe-noeud` : le cran de mort de la campagne (zoomₐ 10^3,5,
  px 15 242→0) devient px ~20 000 stables sur 7 DÉCADES ; la bande B27
  sans protection SE FERME (butée 10^11 < relais d'arête — aucune fenêtre
  sans régime sur le domaine navigable). (T-B27a.)
- [x] ~~**B16 — L'APERÇU DE DÉCOUPE est posé par la RACINE : découper un trait
  profond le ferait DISPARAÎTRE.**~~ `layoutPreviewOf` (main.ts) écrit
  `host.position.set(camera.worldToScreenX(s.originX, s.originY), …)` et
  `host.scale.set(camera.zoom / s.drawZoom)` — deux grandeurs de RACINE sur une
  origine et un `drawZoom` qui sont, pour un trait profond, ceux de son nœud. Or
  le parent est retiré du champ (`previewSplit`) et REMPLACÉ par cet aperçu : un
  lasso qui coupe un trait profond le remplacerait par des morceaux posés à
  ~10¹⁴ px de l'écran, c'est-à-dire par RIEN. **Distinct de B13** — là c'est le
  cadre de sélection qui est faux, ici c'est l'ENCRE elle-même.
  ⚠️ Et l'équilibre actuel est un ACCIDENT, à écrire tel quel — CORRIGÉ par la
  garde delta : **seul `layoutStroke` a été converti** (poserVue(s.nd ?? 0)) ;
  `layoutStrokeXform` (le chemin de la POIGNÉE, pas du glissement — activeXform
  n'est posé que par startXform) N'EST PAS converti et se range ICI, avec
  `layoutPreviewOf` : il projette toujours par la racine (worldToScreenX +
  camera.zoom / s.drawZoom). Ce qui le rend inoffensif n'est pas une
  conversion, c'est B13 : le cadre partant à ~10¹⁴ px, la poignée ne mord
  jamais sur une sélection profonde, donc startXform n'est jamais atteint —
  un TROISIÈME équilibre par accident, daté : le jour où B13 sera soldée, la
  poignée mordra et layoutStrokeXform s'exécutera faux pendant qu'un registre
  non corrigé l'aurait dit couvert. Les trois se ressemblent assez pour qu'on
  croie l'un couvert par l'autre. À solder avec B13 : mêmes sites, même triade.
  (T2b-2/T4, garde src — reformulé par sa passe delta.)
  → **SOLDÉE avec B13, dans la même tranche, les DEUX sites** : `layoutPreviewOf`
  et `layoutStrokeXform` posent par `poserVue(s.nd ?? 0)` et l'expression de
  `worldToScreenX/Y` sur la vue du nœud, échelle `vueZoom / drawZoom` — le
  modèle de `layoutStroke`, au bit à la racine. Nœud injoignable : le mesh de
  la poignée reste où il est (comme `layoutStroke`) ; l'APERÇU se CACHE
  (`host.visible`), la règle que `ChunkField.cacherTout` applique déjà au champ
  du même nœud — une découpe en attente survit à un dézoom qui ferait remonter
  la caméra au-dessus du nœud, et un hôte figé à sa dernière place d'écran
  serait de l'encre qui flotte. Mesuré par `banc:transform-profond` : l'aperçu
  d'une découpe au lasso est vu à sa place (dehors ET dedans, pixels) à ×10¹² et
  à cheval (HEAD : papier aux deux sondes — l'encre DISPARAISSAIT) ; pendant une
  rotation par la poignée l'encre suit la matrice (pixels, HEAD : papier) ; le
  morceau glissé et le morceau resté sont visibles chacun à sa place, ⌘Z rend le
  trait entier au bit et au pixel, ⇧⌘Z les morceaux au pixel et, dans le nœud
  (×10¹², à cheval), au bit. Seul le décor « ancêtre racine » (morceaux de
  racine, caméra dans l'étage 1) rend après ⇧⌘Z une empreinte différente à
  géométrie égale au millième de px — sur HEAD comme sur le correctif : un glissé
  accumule ses deltas un par un, son rétablissement les rejoue d'un seul, autre
  arrondi dès que les deltas ne sont plus exacts (préexistant, hors tranche). Les
  sabotages S3 (aperçu par la racine) et S4 (mesh de poignée par la racine) font
  tomber chacun son oracle, et lui seul.
- [ ] **B56 — Les AUTRES lecteurs de `selectionBBoxWorld` ignorent son nœud.**
  (a) `flipSelection` et `rotationExacte` (↔, ↕, ↻ 45°, saisie d'angle) prennent
  le centre de la bbox pour PIVOT : sur une sélection À CHEVAL (⌘A sur un
  document profond), ce centre mêle deux unités et `applyTransformOp` l'applique
  à chaque trait dans les siennes — une partie de la sélection tourne autour
  d'un point sans rapport avec elle (⌘Z la ramène). Même décision que B13 à
  prendre : refus annoncé. → **(a) FERMÉE par la garde de B13** : les quatre
  entrées (↔, ↕, ↻ 45°, saisie d'angle) sont GRISÉES sur une sélection à cheval
  et le câblage refuse un bouton grisé (S9) ; les deux fonctions, elles, ne
  refusent pas — un appelant futur hors de la barre devra le faire. (b)
  `tiles.invalidate(b…)` — fin de glissé
  (`handlePointerUp`), `endNudge`, `copySelectionToNewLayer`, la branche
  `dragging` d'`applyTransformOp` — reçoit des bornes de NŒUD pour une sélection
  profonde, alors que le champ lointain vit en unités de racine : la zone
  invalidée n'a rien à voir avec celle qui a changé. **Lu au code, NON MESURÉ**
  (tranche B13 + B16, hors de son périmètre : ces sites ne projettent rien à
  l'écran).
- [ ] **B57 — « Ajuster à l'écran » (`F`, 🌍 Vue globale) cadre en RACINE des
  bornes de tous les nœuds.** `bboxEncreVisible` prend `wx0…wy1` de chaque trait
  sans son `nd`, puis `fitTo` les lit comme des coordonnées de racine : un
  document dont l'encre vit (aussi) en profondeur cadre un rectangle qui mêle
  les unités — la même classe que le `recentrerSelection` de B13, sur le
  document entier ; l'export « tout le dessin » lit le MÊME rectangle (7.1).
  **Lu au code, NON MESURÉ** (tranche B13 + B16).
- [ ] **B17 — Un ⌘Z sur le premier trait d'un nœud laisse un nœud MATÉRIALISÉ
  orphelin.** `addStroke` matérialise (le nœud quitte les « provisoires » et
  entre dans `entrees()`), et l'annulation ne le dé-matérialise pas. Le fichier
  porte alors un nœud sans encre : **quatre nombres, inertes** — `charger` les
  relit sans broncher, aucun trait ne s'y rattache, aucun rendu ne le visite.
  Fuite BORNÉE (un nœud par cellule de grille dyadique visitée) et sans
  conséquence connue ; écrite parce qu'un « ça ne fait rien » non écrit se
  redécouvre comme un bug. Dé-matérialiser exigerait de compter les traits
  vivants par nœud, soit un état de plus (n°49) pour quatre nombres.
  (T2b-2/T4, garde src.)
- [ ] **B18 — PROSE À CORRIGER, pas de code** : `src/camera.ts` (`basculer`) dit
  encore « En T1 tous les traits sont à la racine, donc `zoomₐ` est le zoom
  TOTAL ». Ce n'est plus vrai depuis la levée. Le garde-fou, lui, reste JUSTE
  (il borne le zoom de la CAMÉRA, donc Δ ≤ 1, donc le `zoomₐ` d'un trait profond
  reste borné) — c'est sa justification qui est périmée. **Volontairement PAS
  corrigé dans T2b-2/T4** : `camera.ts` doit y rester identique à HEAD, pour que
  le neutre de la tranche se lise « ce fichier n'a pas bougé ». À prendre dans
  une passe de prose. (T2b-2/T4, garde src.)
  COMPLÉMENT (v2, 2026-08-22, garde src) — quatre sites de prose n°116
  RÉSIDUELS, tous PRÉEXISTANTS au patch v2, pour la même passe :
  `camera.ts:139` (« zoomAt (`plafondZoom`, `MAX_ZOOM`) » — la constante
  n'existe plus depuis T4) ; `camera.ts:941-943` (« un document sans encre ne
  bute que sur `MAX_ZOOM` » — doublement périmée : la constante est retirée
  ET le plafond vaut `RATIO_MAX × 1` dès l'évaluation du module) ; et les
  deux frères de l'imprécision B24, à réécrire AVEC son remède :
  `main.ts:1734` (le doc du drapeau `arete` : « vrai quand
  `log₂ zoomₐ > SEUIL_EXACT` ») et `main.ts:21029` (la sonde `seuilExact` :
  « le seuil de bascule loupe → 2b, en bits de `log₂ zoomₐ` »). NB : le
  garde-fou que le corps ci-dessus dit « juste » est RETIRÉ depuis T4 —
  l'entrée elle-même date d'avant la levée de la borne.

- [ ] **B19 — Une dépendance à l'ORDRE des cas reste POSSIBLE dans
  banc-naissance-profonde.** Pendant la mise au point de la v2, le cas 6ter est
  tombé à 0 px sous le sabotage S3 UNIQUEMENT quand le bloc d'accroche le
  précédait (un cas a changé de verdict parce qu'un autre s'est inséré avant
  lui — motif n°102/120) ; sur le banc livré le rouge ne se reproduit plus, et
  le run sain rejoué après les cinq sabotages est bit-identique (ff028dc9…),
  mais l'absence de trace au sain ne prouve pas l'absence de dépendance. La
  sonde qui trancherait est décrite au § 8.9 du rapport de tranche et NON
  JOUÉE : rejouer le banc livré sous S3 en sautant le seul bloc d'accroche —
  si 6ter retombe à 0, la dépendance est nommée ; sinon réfutée. (T2b-2/T4,
  garde banc, passe delta.)
  AMENDEMENT (v2, 2026-08-22) : l'intermittence est confirmée AU SAIN — le
  cas 6ter (encre réimportée à l'écran) a rendu 0 px | KO sur l'arbre nu de
  la v1 et 4246 px | OK sur l'arbre nu de la v2, même src (3e51f7d ≡ 66a8039
  sur src/), même banc : intermittent, indépendant de l'ordre des cas ET du
  patch ; mécanisme le plus plausible (NON instrumenté) : course de repaint
  après réimport. La ligne v1 « le patch répare le rouge non expliqué » est
  retirée (rapport v2 § 6.b) — la rétractation tient sur l'intermittence
  seule, pas sur le mécanisme. La sonde du § 8.9 reste non jouée ; s'y
  ajoute : asserter/attendre le repaint après réimport avant de mesurer
  (famille n°41/54 — jamais de mesure pendant une émergence).
  3ᵉ OCCURRENCE (tranche A, 2026-08-22) : 6ter rend 0 px | KO au run 1 de
  l'arbre PATCHÉ de la série A/B, puis le run 2 du même arbre rend
  `d6cc7e50…` AU BIT — le sha de l'arbre nu ET de la sortie de référence
  v1/v2 du plan-t4. L'intermittence frappe donc les deux côtés d'un A/B à
  src constant ; l'attribution d'un écart de ce banc passe par un rejeu,
  jamais par le seul run 1. (tranche A, rapport § 7.6.)
  4ᵉ OCCURRENCE (T5a, 2026-08-22) : même signature (0 px | KO au run 1 de
  la non-régression sur l'arbre final, REJEU → 31 OK, sortie `d6cc7e50…` au
  bit) — attribution par rejeu, conforme à la doctrine de l'entrée. (T5a.)

- [x] ~~**B20 — UN RECHARGEMENT EN PROFONDEUR RETROUVE L'ÉTAGE MAIS PAS LE LIEU.**~~
  `SavedCamera` n'enregistre que la pose COMPOSÉE (son propre commentaire le
  dit : « le champ `nd` existe pour le jour où l'on rouvrira un document DANS
  son étage »). Au rechargement la caméra repart de la racine et redescend
  depuis sa position FINALE : elle adopte une chaîne de nœuds différente de
  celle où l'encre est née, et l'encre profonde devient INJOIGNABLE.
  **Mesuré par `banc:profondeur` à 10^40** : après un rechargement, `étage 4` et
  `40 décades` (juste), mais le dernier trait est au nœud 4 quand la caméra est
  au nœud 6, `poserVue(4) === false`, et l'écran ne montre rien. Même chose après
  un aller-retour `.encre`. Inatteignable tant que Δ ≤ 1 avec une seule descente
  (le nœud unique est ré-adopté — c'est ce que `banc:naissance-profonde` § 5ter
  vérifie et qui passe toujours) ; T4 le rend atteignable. À solder en
  persistant la pose LOCALE + `nd` (le champ existe déjà), ce qui est un
  changement de SENS des trois champs `x/y/zoom` du format : une tranche à part.
  (T4, banc.)
  **AMENDEMENT (gate mur-f64, 2026-08-22) : le même mécanisme se déclenche EN
  SESSION par le CLIC D'UN REPÈRE** — `allerA` passe par les setters →
  `racine()` → redescente en chaîne SŒURS : constaté par Reda au gate (~10^35,
  « la couleur change, je perds le dessin », traits invisibles de ~10^17,6 à
  ~10^53+, repères « bug 3 » ×8,4e46 et « Bug 4 » ×8,56e34 posés dans son
  document — tous deux à x≈−8,52/y≈−27,32 EN RACINE : les poses composées
  sans `Pose.nd` sont de toute façon illisibles au-delà du f64). Cœur de T5.
  → **SOLDÉE CÔTÉ RECHARGEMENT par T5b** : `SavedCamera` porte la pose
  LOCALE + `nd` (omis à la racine — documents plats au bit) via
  `poseCameraEnregistrable()`, fonction UNIQUE des trois écrivains ; les
  DEUX lecteurs (IndexedDB, `.encre`) restaurent par `restaurerPose` DANS
  l'étage quand `nd` est connu de la table, gardent le monde d'avant quand
  il est absent, replient à l'ORIGINE annoncée quand il est valide-inconnu
  (jamais une pose locale en racine — le 2^32 d'A2). Les 2 rouges canoniques
  de `banc-profondeur-sans-borne` (10^40 : « 0 px · trait nd 4 · caméra
  nd 6 · joignable false · table 7 ») passés VERTS SANS réécriture
  (« 1051 px · caméra 4 = trait 4 · table 5 ») puis reclassés. Bases
  profondes d'AVANT T5b : comportement d'avant au premier rechargement puis
  auto-guérison au premier autosave. CAS DU NŒUD PROVISOIRE (bloquant B-a de
  la garde, fermé en DEUX moitiés — la première seule, prescrite par la
  garde, ROUVRAIT B20 sur « plonger-dessiner-fermer » et c'est le témoin §6
  du banc qui l'a attrapée) : (1) une caméra sur un nœud PROVISOIRE (étage
  sans encre) enregistre la pose COMPOSÉE du monde d'avant — un nd que ni
  `markNoeuds` ni `compact` n'écrivent ne part jamais en `SavedCamera` ;
  (2) le trait qui MATÉRIALISE le nœud de la caméra re-marque la pose
  (locale + nd, désormais persistable) — garde `nd === camera.node` qui
  exclut les chargements ; sabotage S-d. (T5b.)
  → **FERMÉE ENTIÈREMENT par T5c (l'amendement clic-de-repère)** : `allerA`
  à trois branches — nd CONNU → `Camera.allerEtage` (GLISSEMENT intra-étage
  par l'interpolation existante, SAUT NET inter-étage : arbitrage de style
  « le repère penché redresse net », à montrer au dossier de gate) ; nd
  valide-INCONNU → ne bouge pas + toast « étage inconnu de ce document » ;
  ABSENT (legacy) → le chemin d'avant à l'octet, ANNONCÉ « position
  approximative » au-delà de la mantisse (borne dérivée `|x|·zoom ≥ 2^52`,
  aucun 10^N ; même formule aux trois sites : allerA, poseLien, badge).
  Les repères NEUFS posent locale+nd et MATÉRIALISENT leur étage
  (`poseAncrable`) ; `noterSession` passe à locale+nd ; le RITE DE REBASAGE
  devient « racine seulement » PARTOUT (bloquant B-1 de la garde src : la
  boucle des traits décalait AUSSI le profond d'un vecteur racine en unités
  locales ET LE PERSISTAIT — corruption mesurée au témoin §7e « DÉCALÉS
  ox −1,5e12 · 0 px » sur l'arbre d'avant ; recs, chunks par nœud, index,
  repères et session profonds désormais tous INVARIANTS dans leurs nœuds ;
  résidu ox/oy → A4) ; badges de liste é⟨n⟩ / é? / ≈ (la liste prévient
  AVANT le clic) ; `__encre.teleporter(nd,x,y,zoom)` défensive (prérequis
  du banc T6 >10^308) ; borne de la mantisse à SOURCE UNIQUE
  (`poseComposeeApproximative`, etage.ts). PROUVÉ SUR LA FIXTURE RÉELLE (sauvegarde de Reda) :
  le clic « bug 3 » ×8,4e46 est annoncé, n'écrit RIEN (les provisoires du
  voyage jamais persistés — relecture brute à travers le débounce), la
  sortie F ramène node 0 document intact, les 704 traits / 315 nd
  survivent au voyage+flush+reload, l'encre racine au pixel sur rendu
  frais. Le lien `#v=` reste composé avec annonce (les repères, eux, sont
  exacts). (T5c.)

- [ ] **B21 — LE SAUT AU SEUIL : 2b et le tessellateur décrivent le même bord à
  2,3·10⁻⁷ px de dessin près, et cet écart × le ratio fait 2,3·10⁹ px.**
  Mesuré par `banc:profondeur` temps 1 : la caméra posée sur le bord TESSELLÉ,
  au palier où 2b prend la main (10^16), la marge que 2b publie vaut
  −2,289·10⁹ px d'écran, soit **2,289·10⁻⁷ unité de dessin**. Conséquence
  VISIBLE : au franchissement du seuil, l'encre ancienne cesse de montrer son
  bord et devient de l'UNI — ce que le §6.7 annonçait (« on voit de l'uni ou une
  arête exacte »), mais on ne peut plus NAVIGUER jusqu'au bord en plongeant.
  Ce n'est pas un défaut de 2b : hors navigateur, sur un ruban droit à pression
  constante, `evaluerArete` retrouve le bord émis par `tessellateStroke` **au bit**
  (sonde `sonde-modele.mjs`, écart 0,0e+0 pour trois tailles de brosse). L'écart
  vient de ce que les deux modèles divergent sur un tracé RÉEL. Deux remèdes,
  aucun gratuit : (a) descendre le seuil de bascule sur le RATIO (~2²²), là où
  l'écart × ratio reste sous le pixel — mais 2b remplacerait alors la loupe dans
  un régime validé par Reda ; (b) faire reproduire à 2b la géométrie ÉMISE, ce
  qui suppose de modéliser aussi les calottes (voir B22). **Arbitrage à
  remonter.** (T4, mesuré.)

- [ ] **B22 — 2b modélise des CERCLES et des SEGMENTS là où le tessellateur émet
  des 96-gones et une spline subdivisée.** Une calotte polygonale s'écarte du
  cercle de `r × (1 − cos(π/96))` = `r × 5,4·10⁻⁴` unité de dessin — trois ordres
  de grandeur AU-DESSUS de l'écart mesuré en B21. Plonger sur un BOUT de trait
  (et non sur son flanc) exposerait donc un saut mille fois plus grand. De même,
  la ligne centrale que 2b lit est celle de `bakeRadius` (les points du profil),
  quand le tessellateur dessine la SPLINE qui les subdivise : sur un tracé
  courbe, l'écart est celui de la corde à l'arc. Aucun des deux n'est mesuré à ce
  jour. À traiter avec B21, et pas avant qu'il soit tranché. (T4.)

- [x] ~~**B23 — LA CHAÎNE LOUPE N'A AUCUNE GARDE DE FIDÉLITÉ PAR TRAIT : au-delà,
  les sommets s'écrasent à zéro et l'encre est remplacée par le FOND — c'est LE
  bug de Reda.**~~ Le clip fenêtre + la tessellation de la portion visible
  calculent en f64 dans les unités du nœud du TRAIT ; quand
  `zoomₐ = zoom/drawZoom` dépasse le mur f64, les sommets du mesh se
  quantifient sur la grille de l'ulp (2⁻⁴⁷ lu tel quel dans `aPosition` sur le
  doc réel) puis s'écrasent TOUS à zéro : quad d'aire nulle, mesh
  MONTÉ-VISIBLE-VIDE, l'encre remplacée par le fond — pendant que TOUTES les
  sondes restent vertes (voir **B25** : elles mesurent l'ancre, jamais
  l'aire). C'EST le bug des 5 captures de Reda : casse à ×10^9,1 sur son
  trait id 158 (nd 0, drawZoom 1e-9, coordonnées ~50 unités), reproduit
  in-situ à ×10^9,13. PRÉEXISTANT à la levée ; le patch T4 bornait le dégât
  PAR LE HAUT (fenêtre morte ~10^9,1 → 10^14,5 mesurée in-situ) ; sur 66a8039
  le fond est ÉTERNEL. Même racine que B21 (a) / B24.
  **LOI (9 cellules, enq-repro + garde) : `zoomₐ_casse ≈ 1,7e20/coord ± 25 %`**
  (`coord` = px de dessin des points au voisinage regardé ; 3,4e18 à coord 50 —
  la formule provisoire ci-dessus, ≈ 6e17, sous-estimait d'un facteur ~5,7,
  le k ∈ [0,5 ; 3] de l'enquête § 7.4).
  → **FERMÉE par la tranche A** : bascule loupe→arête PAR TRAIT sur SON
  `zoomₐ` au seuil `2^48` (`Camera.exigeExact`, hystérésis de sortie ×4) —
  marge ×12 000 à coord 50, ≥ 3 décades pour coord ≤ ~500, ~2,5 décades à
  coord 2 000 (le geste écran + pan), effondrement déclaré vers 6e5 px de
  dessin (hors domaine d'un geste). Banc-témoin `bancs/banc-mur-f64.mjs`
  (rouge 6 OK · 2 KO sur l'arbre nu → vert 8 OK · 0 KO, sabotage bit-identique
  au nu) ; monde ordinaire bit-identique (écarts attribués au bit). (tranche A)

- [x] ~~**B24 — LE PRÉ-FILTRE `vueExigeExact` DÉCIDE DU RÉGIME EXACT SUR LE ZOOM
  DE LA VUE AU NŒUD, PAS SUR LE `zoomₐ` DU TRAIT : il RATE les traits à
  `drawZoom ≪ 1`.**~~ `camera.ts:542` (d'alors) :
  `vueExigeExact = _z > 2^(SEUIL_EXACT − E·Δ)`, soit « le zoom de la vue
  exprimé dans les unités du NŒUD du trait dépasse 2⁴⁸ » — c'est le `zoomₐ`
  d'un trait dont `drawZoom = 1`, le facteur `drawZoom` est IGNORÉ. Un trait à
  `drawZoom = 1e-9` (30 décades binaires) voit son `zoomₐ` réel franchir 2⁴⁸
  bien avant que la vue ne paraisse profonde : la loupe garde la main au-delà
  de sa fidélité, et B23 s'ouvre. Mesuré in-situ : la bascule arête↔loupe a
  lieu à zoom local de vue 2¹⁶ pile (= 2^(48−32), Δ = 1), indépendamment du
  `zoomₐ` du trait — à la casse du t158, `log₂ zoomₐ = 60 > 48` et la loupe
  servait encore. La prose (rapport plan-t4 §1 site 13 et le commentaire de
  `refreshVisible`) disait la grandeur SOUHAITÉE, pas celle testée (n°116).
  → **FERMÉE par la tranche A** (avec B23, même racine) : `vueExigeExact`
  devient le seuil scalaire `vueSeuilExact` et la décision `Camera.exigeExact
  (drawZoom, enArete)` teste `_z > 2^(S−E·Δ) × drawZoom` — le `zoomₐ` DU
  TRAIT, hystérésis de sortie ×4 ; la prose des trois sites est réécrite AVEC
  le remède (doc du drapeau `arete`, bloc de `refreshVisible`, sonde
  `seuilExact`). Le remède (a) de l'arbitrage B21 est DE FAIT réalisé pour
  l'encre à `drawZoom ≪ 1` (l'uni exact remplace le FOND) ; B21/B22 — l'uni
  au bord au franchissement — restent à l'arbitrage de Reda. (tranche A)

- [ ] **B25 — Les sondes de la loupe (precision, pire écart, HUD) mesurent
  l'ANCRE, jamais l'AIRE de la géométrie émise** : une aire nulle avec réponse
  non-vide devrait crier (famille n°43/126). Découvert pendant B23 (les
  sondes vertes sur mesh vide). À armer avec le banc du bas de la fenêtre
  morte (enquête en cours). (Debug in-situ lead 2026-08-22 ; entrée v2 sur
  demande de la garde src.)
  PRÉCISION (tranche A, garde banc) : un SEUIL d'aire ne peut pas armer cette
  sonde — l'aire d'une loupe SAINE au palier sain vaut 1,6e-25 (minuscule et
  vivante), un seuil serait un refus déguisé (n°48). Piste sans seuil : le
  COMPTE de sommets dégénérés (le banc lit déjà « 8 sommets » sain contre
  « 4 » cassé) — « réponse loupe non-vide avec quad dégénéré » est discret.
  Le banc `banc:mur-f64` documente le trou de l'extérieur en attendant.
  ⚠️ **DÉFINITION CORRIGÉE DEUX FOIS — LA LEÇON EST DANS LA RÉCIDIVE : un
  seuil qui qualifie une FORME doit NOMMER la forme qu'il qualifie.**
  Le critère ne vaut QUE pour un **QUAD DE LOUPE** : « sommets distincts
  ≤ 2 ». Il est FAUX pour une ARÊTE EXACTE, dont la forme SAINE est
  précisément 4 sommets / **2 distincts** (« un demi-plan », dit le code) —
  l'appliquer aux arêtes classerait 24 arêtes parfaitement vivantes comme
  mortes (mesuré en T-B27b). Historique des deux erreurs, daté : (1) le
  « ≤ ~6 » d'abord versé ici aurait évincé les loupes saines que T-B27a
  venait de réparer (corrigé par la garde banc de T-B27a) ; (2) le « ≤ 2 »
  qui l'a remplacé est juste pour un quad et faux pour une arête (trouvé
  par la MESURE de T-B27b, avant tout dégât). Tout critère de
  dégénérescence doit donc porter sa garde de forme (`!ancreArete(s)` ou
  équivalent).
  DÉFINITION TROUVÉE (mesure B27, **CHIFFRE CORRIGÉ par la garde banc de
  T-B27a**) : **« sommets distincts ≤ 2 »**, et surtout PAS « ≤ ~6 » comme
  cette entrée l'a d'abord écrit. Les deux mesures qui tranchent, dans le
  même commit : l'inventaire des 24 slots saturés lisait **2/4** sur tous
  les dégénérés ; et `banc:loupe-noeud` mesure, sur l'arbre RÉPARÉ, quatorze
  crans SAINS portant ~20 000 px d'encre à **4/4, 5/4 et 6/4**. Un seuil à 6
  évincerait donc en priorité exactement les loupes profondes que T-B27a
  vient de réparer. L'éviction T-B27b implémente le critère à ≤ 2 : la sonde
  B25 naît là. (Mesure b27 ; correction : garde banc T-B27a, son unique
  bloquant — motif n°109/116, le code recalibré et la prose restée en
  arrière.)

- [ ] **B26 — Coïncidence d'ancre à travers une bascule d'étage.** L'entrée
  d'ancre d'une ARÊTE est comparée en VALEURS sans le nd du repère
  (main.ts:3630, la condition de recalage) : deux grilles rendant la même
  valeur (surtout 0,0) laisseraient une arête d'un repère layoutée dans
  l'autre — un mesh faux d'un facteur 2^32 jusqu'au prochain pas de grille.
  PRÉEXISTANT (la tranche A étend le domaine — les arêtes de racine —, elle
  ne crée pas le mécanisme) ; fenêtre = égalité exacte de deux f64 de repères
  différents (quasi nulle hors 0,0) ; auto-guérison au premier pas de grille
  (~1 cran de zoom). Remède connu (mémoriser le nd de l'ancre et recaler sur
  changement) NON MESURABLE aujourd'hui — du code sans rouge : attendre le
  banc qui sait construire la coïncidence. (Tranche A, garde src.)

- [ ] **B27 — LE PLAFOND DE 24 LOUPES N'A NI PRIORITÉ AU REGARD NI ÉVICTION :
  saturé en profondeur multi-étages, le trait SOUS le curseur ne peut plus se
  ré-ancrer.** Constaté au gate mur-f64 (2026-08-22) par le protocole A/B de
  Reda — même montage, deux branches : zoomer EN POSANT un trait à chaque
  profondeur = sain jusqu'à 10^71,6 (chaque trait frais est tessellé à son
  échelle) ; zoomer SANS poser dans un trait existant (posé ~10^60) =
  parasites f32 à bords nets (famille n°22) intermittents à 10^67,4, francs à
  10^68,3 — soit ~10^7-8 de sur-zoom, le mur SANS re-ancrage. Ses HUD :
  **24/24 loupes actives EN PERMANENCE** au-delà de ~10^58, pire écart publié
  10^46-10^55 px sans symptôme visible (la métrique n'est pas le déclencheur ;
  loupes d'étages hauts jamais évincées — l'ordre des candidats est celui de
  la quadtree, sans préférence pour le centre du regard : la piste de
  l'enquête du 21/08 trouve son vrai cas). Dans la bande zoomₐ ∈ [~10^5,
  2^48], ni loupe disponible ni arête : AUCUNE protection. Remède pressenti :
  slots priorisés par distance au regard + éviction des hors-vue — à MESURER
  avant de coder. Tranche courte dédiée, après ou avec T5. (Gate Reda.)
  **AMENDEMENT (mesure B27, 2026-08-22) — CAUSE À DEUX ÉTAGES, prouvée par
  A/B ; l'hypothèse ci-dessus renversée à moitié** : (2a) la saturation
  premier-arrivé est RÉELLE (les 24 slots = les 24 PREMIERS traits, ids
  1-24 étages 0-4, distances au regard 4,5e25→4,5e71 px, TOUS les meshes
  dégénérés « distincts 2/4 » ; le demandeur refusé par le `break` du
  plafond) MAIS (2b) **le défaut DOMINANT est ailleurs : la loupe d'un
  trait PROFOND est FAUSSE PAR CONSTRUCTION** — ancre en unités de RACINE
  (`ancreGrille`) sur géométrie LOCALE d'étage → la fenêtre de clip ne
  contient jamais le trait → au montage propre (slot LIBRE), à l'instant
  où le trait obtient sa loupe (zoomₐ 10^3,5), px passe de 15 242 à 0 :
  LOUPE VIDE. C'est la moitié restante de B15, mesurée vivante (sa
  prémisse « le A local d'un profond reste petit » est FAUSSE : A local
  1,4e6 mesuré sans bascule). CONTRE-ÉPREUVE du mandat : libérer des
  slots ne répare RIEN (28 loupes posées → px 0, toutes les profondes
  vides) — et le plafond MASQUAIT le pire (sans loupe le trait reste au
  champ : parasites VISIBLES ; avec loupe vide : DISPARITION) :
  **l'éviction seule convertirait chaque parasite en écran vide**. ORDRE
  CORRECTIF OBLIGATOIRE (mesuré) : **T-B27a** (la loupe vit dans le nœud
  de SON trait — `ancreGrilleNoeud` étendu du régime arête au régime
  loupe ; témoin : le montage propre, rouge au cran 10^3,5) PUIS
  **T-B27b** (éviction au refus : dégénérées d'abord — le critère
  « distincts ≤ 2 » donne à B25 sa définition, voir son entrée : le « ≤ ~6 »
  d'abord écrit ici est FAUX et aurait évincé les loupes saines —, puis le
  plus grand A (et AVANT tout cela, « nœud injoignable » — voir B41) ;
  témoin : le montage-saturation ; + le protocole A/B de Reda en cas
  permanent). BORNES : loupe réparée fidèle jusqu'à zoomₐ ~10^17-18 PAR
  NŒUD (la loi 1,7e20/coord s'applique par nœud, coordonnées de geste
  ~10^2-3) — la bande sans protection SE FERME entièrement ; coût
  éviction ~1-2 retess/cran (< 15 % du régime de 15). Rapport de mesure
  au scratchpad, à ARCHIVER au commit T-B27a. (Mesure b27, impl.)

- [x] ~~**B28 — LA PERSISTANCE RABAT LES TRAITS PROFONDS À LA RACINE (données
  en danger).**~~ L'onglet d'instrument rechargé après la session de gate a lu
  **704 traits TOUS à nd 0** (drawZoom 1e-9→1e15) alors que Reda venait de
  dessiner aux étages 6-7 : les traits aux nœuds inconnus sont RABATTUS par
  le lecteur (le compteur `rabattus` existe), leurs coordonnées locales
  réinterprétées en racine — le dessin profond écrasé dans un carré
  microscopique. HYPOTHÈSE (non prouvée — motif n°101 respecté) : autosaves
  de DEUX onglets entrelacés (la table de nœuds d'un onglet périmé écrite
  par-dessus celle qui portait les nœuds 1-7 → traits orphelins au
  chargement). La caméra rechargée était aussi illégale (étage 0, zoom
  total 10^68). RÈGLE IMMÉDIATE (mémoire) : un seul onglet sur le document.
  (Inventaire d'instrument post-gate, lead.)
  → **FERMÉE par T5a** : (a) la table des nœuds s'écrit en FUSION par id
  (jamais de recul — nœuds immuables), relue puis écrite dans la MÊME
  transaction que les traits ; (b) un nd valide-inconnu de la BASE n'est
  plus rabattu : PRÉSERVÉ sur disque hors rendu, écriture ENTIÈREMENT
  suspendue et annoncée (bandeau ; sortie = réimport d'un `.encre` sain —
  `remplacerDocument` est le SEUL chemin qui rallume, et il lève la
  préservation EN TÊTE pour que les quatre surfaces meta du fichier ne
  soient pas avalées — bloquant B1 de la garde) ; (c) verrou d'écriture
  mono-onglet (Web Locks, meurt avec l'onglet ; 2ᵉ onglet = lecture seule
  annoncée, dessin refusé, sortie = Recharger ; jamais de promotion
  lecteur→écrivain en session) ; (d) `?ro=1` = lecture seule volontaire pour
  l'onglet d'instrument (ne prend PAS le verrou). Le rabattement RESTE le
  contrat de l'import `.encre` (le fichier subsiste chez l'utilisateur —
  montrer au mauvais étage > cacher ; `banc-encre-noeuds` l'asserte).
  `charger` tolère désormais les TROUS d'ids (refus conservés : parent
  inconnu, id occupé) — l'ancien refus par densité jetait des entrées
  complètes sur toute table à trou. Banc `banc:persistance-profonde`
  (67 OK final, 3 runs au bit dont chemin à espaces ; 17 rouges-témoins sur
  le nu ; 6 sabotages) ; neutre `?seed=100000` au bit. (T5a.)
  AUTOPSIE DE LA FIXTURE (T5c) : la sauvegarde archivée de Reda porte la
  CICATRICE du B28 originel — une entrée de table ORPHELINE
  `{id:12, parent:11}` (chaîne amputée par l'écrasement de table), refusée
  proprement par `charger` et référencée par AUCUN trait vivant (315/315
  chargent, 0 préservé) ; et la caméra du fichier est bien le zoom composé
  illégal ~1,9e68 du constat (textuel). Les deux mesurées au banc §7a.

- [ ] **B29 — Préservation sous un bandeau déjà fatal : l'annonce est avalée.**
  `suspendreSauvegarde` est idempotente entre fatals (le premier motif gagne) :
  un onglet `?ro=1` (ou IndexedDB morte) qui charge une base à préservés garde
  le bandeau ro — le compte des préservés ne s'affiche qu'à la sonde
  `ecriture()`. Bénin (le ro est un instrument). À solder si l'annonce doit un
  jour composer deux causes. (T5a, impl.)

- [ ] **B30 — La Galerie ne s'installe qu'au boot si `enabled`** : après une
  levée de préservation par réimport, pas de Galerie jusqu'au prochain
  rechargement (l'écriture, elle, repart entièrement). À solder si gênant :
  installation paresseuse à la levée. (T5a, impl.)

- [ ] **B31 — `TableNoeuds.taille` est devenue une BORNE (trous comptés)** :
  les sondes qui la publient annoncent un chiffre ≥ au compte réel sur table
  lacunaire (compte exact = `entrees().length + 1`). Prose/sonde seulement.
  (T5a, impl.)

- [ ] **B32 — Le § 11ter de `banc-etage` laisse la base du contexte en état
  préservé** après son cas ; les cas suivants passent par `?seed=` (aucun n'en
  dépend — vérifié vert), mais un futur cas SANS seed ajouté APRÈS hériterait
  d'une base cassée (famille n°102/120). Fermeture propre = nettoyage de base
  en fin de §. (T5a, impl.)

- [ ] **B33 — Le guard files-vides de `flush()` ne liste pas `noeudsDirty` :
  la table SEULE ne part jamais.** Préexistant (T3). Aujourd'hui inoffensif :
  en session vive `markNoeuds` accompagne toujours un trait sale, et les deux
  chemins « noeudsDirty seul » (les chargements) sont désarmés par T5a. MAIS
  c'est l'accident qui a MASQUÉ le défaut B2 de la garde (la file restée armée
  = bombe différée qui serait partie collée à la prochaine écriture légitime) —
  un guard « corrigé » sans les désarmements aurait ouvert la fuite. À solder
  en ajoutant `noeudsDirty` au guard AVEC son témoin (markNoeuds isolé → la
  table doit partir). (T5a v2, constat d'écart de l'impl.)

- [ ] **B34 — Le scénario complet « lecteur qui re-bascule » n'a pas de
  témoin.** Un onglet devenu lecteur (bascule vers base verrouillée) qui
  re-bascule vers une base au verrou LIBRE ne doit ni prendre le verrou ni
  redevenir écrivain (corrigé au code : `!lectureSeule &&` aux deux prises de
  `changerBaseDocument` — sans quoi il DÉTENAIT un verrou qu'il n'utiliserait
  jamais, déni d'écriture pour les autres onglets). La mesure qui le
  fermerait : deux documents en Galerie au banc — l'onglet 2 tient le verrou
  de B ; l'onglet 1 bascule A→B (devient lecteur) puis B→A ; asserter
  `ecriture().verrou === false` et `enabled === false`. La sonde existe et
  attend ce banc. (T5a v2, garde src N1.)

- [ ] **B35 — La fenêtre « markNoeuds pendant l'await d'init de bascule » n'a
  pas de témoin** (correction structurelle 1 ligne : `noeudsDirty` ajouté au
  bloc de vidage d'`init`, même classe que B28 — sans elle, un lot armé
  pendant l'await fusionnait la table de l'ANCIEN document dans le NOUVEAU).
  L'exercer exige d'instrumenter l'await (injection entre `close()` et la
  résolution d'`init`) ; le témoin viendrait avec le banc de bascule de
  Galerie de B34. (T5a v2, garde src N2.)

- [ ] **B36 — Le bouton « Exporter » du bandeau de préservation exporte la
  SESSION, donc SANS les préservés** (ils n'ont pas d'enregistrement en
  mémoire) : un utilisateur qui réimporte CET export les détruit en croyant
  suivre le bandeau (le message dit bien « un fichier `.encre` sain » =
  antérieur, mais le piège de manipulation existe). À montrer au gate
  ressenti ; remèdes candidats : masquer/renommer Exporter pendant la
  préservation, ou lui faire embarquer les enregistrements bruts préservés.
  (T5a, garde src O1.)

- [ ] **B39 — Le badge « é? » et le toast « étage inconnu de ce document »
  n'ont aucun témoin de banc** (affichage pur ; la MÉCANIQUE — refus +
  caméra immobile — est couverte par la sonde `teleporter`, et le toast
  legacy « position approximative » est asserté + falsifié par S-γ). À
  couvrir un jour au titre de la règle UX (un état annoncé se prouve).
  (T5c, garde banc, obs. d.)

- [ ] **B49 — LE BUDGET DES LOUPES N'EST PAS ÉTANCHE : une arête devient
  loupe par BASCULE, sans passer par la garde de plafond.** Les deux gardes
  (`nLoupes >= LOUPE_MAX`, `nAretes >= ARETE_MAX`) ne protègent que la POSE ;
  le chemin de bascule ne teste RIEN — un trait déjà sous ancre qui sort du
  régime exact part en `recalesLoupe` → `recalerLoupe(…, arete = false)` et
  change de population sans contrôle (symétriquement `recalesArete` alimente
  les arêtes sans test contre `ARETE_MAX`). Scénario mesurable : document
  profond dense (25 à 55 arêtes simultanées mesurées), un dézoom sort ces
  traits du régime exact pendant que leur `A` reste au-dessus de
  `LOUPE_A_BAS` — le cas NORMAL au fond du zoom — et les 55 entrées basculent
  d'un coup : `nLoupes` = 55 contre un plafond de 24, et **le HUD réaffiche
  « 55/24 loupes »**, c'est-à-dire le message exact que T-B27b répare.
  PRÉEXISTANT mais BORNÉ AVANT la tranche (la Map entière tenait sous 24,
  donc au plus 24 bascules) ; la séparation des budgets porte ce maximum à
  280. Non-bloquant : le rendu ne se dégrade jamais (plus de loupes = plus de
  précision), l'état est transitoire et auto-résorbant (au dézoom, `A` passe
  sous `LOUPE_A_BAS` et les entrées partent en `rendusLoupe`). **Mais il
  PÉRIME DEUX AFFIRMATIONS CHIFFRÉES** que les gardes ont fait écrire : le doc
  de `LOUPE_MAX` promet « PLAFOND DUR … au-delà, on n'en ré-ancre AUCUNE de
  plus » (vrai pour la pose, faux pour la bascule) et la borne de coût
  d'`ancreGrilleTrait` « `LOUPE_MAX` (24) × 3 appels » (jusqu'à ~280 × 3 par
  le même mécanisme) — les deux proses sont corrigées avec T-B27b, le CODE
  reste à traiter. LA MESURE QUI TRANCHERAIT : partir du montage-saturation à
  55 arêtes, dézoomer d'un cran au-delà du seuil de sortie, relever
  `reancrage().actifs − aretes` et la ligne du HUD à cette frame. Remède
  candidat : un test de plafond dans la boucle `recalesLoupe`. (T-B27b, garde
  src, delta.)

- [x] ~~**B50 — Les compteurs publiés du HUD SURÉVALUENT systématiquement d'une
  frame.**~~ → **FERMÉE par T-B27b** (`6bd1aa3`) : les comptes sont
  **RECOMPTÉS après la purge** (`mounted = still` à `:4269`, recompte à
  `:4296-4299`) et non simplement déplacés — déplacer les affectations aurait
  republié les mêmes valeurs d'avant-purge, périmées. Le run a révélé la vraie
  nature du défaut : **le correctif ne déplace AUCUN sha de sortie**, donc sur
  ce montage la purge ne libérait pas d'ancre au moment de la lecture — le cas
  HUD était **vert par chance, pas par construction**. C'est le type de rouge
  intermittent (famille B19) qu'on ne peut tuer qu'avant de l'avoir vu. Reste
  écrit comme contrat : le vieillissement TEMPOREL à caméra immobile. `loupeNbLoupes`/`loupeNbAretes` sont publiés en fin de
  `refreshVisible`, mais la purge de `mounted` — qui appelle
  `retirerLoupe(s, false)` et retire donc des entrées des deux populations —
  tourne APRÈS, dans la même passe. Toute passe où des loupes sortent de
  l'écran publie donc un compte trop grand, et il reste affiché jusqu'à la
  passe suivante — indéfiniment si la caméra s'immobilise juste après (le cas
  courant : on relâche la molette au moment où l'encre sort du champ). La
  prose de péremption présente le vieillissement comme TEMPOREL ; s'y ajoute
  ce biais systématique, dans le sens qui GONFLE. Corollaire : le
  court-circuit `if (ancresLoupe.size === 0) return` de `retirerLoupes()`
  saute la remise à zéro précisément quand les compteurs sont le plus
  périmés (Map déjà vidée par la purge, compteurs encore à 6/22). Correction
  sans coût : publier APRÈS la purge, ou décrémenter dans la branche de
  purge. (T-B27b, garde src, delta.)

- [ ] **B48 — QUATRE BANCS ÉTIQUETTENT « loupes » un compte qui inclut les
  ARÊTES.** `reancrage().actifs` (= `ancresLoupe.size`) a TOUJOURS compté les
  deux populations ; l'étiquette est donc imprécise partout, mais elle n'est
  TROMPEUSE que là où des arêtes coexistent — mesuré pour `banc-mur-f64`
  seul (ses paliers sont 171× et 17 764× au-dessus du seuil d'arête : ce
  qu'il appelait « 1 loupe(s) » est une ARÊTE). Corrigé LÀ (voir ci-dessous),
  laissé ailleurs : `banc-loupe-vide` (2 lignes « loupe(s) »),
  `banc-zoom-profond` (~12 lignes) ; `banc-loupe-noeud` est déjà neutre (il
  dit « actifs ») ; `banc-naissance-profonde` et `banc-profondeur-sans-borne`
  lisent `reancrage()` sans toucher `actifs`. Les corriger en bloc
  déplacerait plusieurs références de bancs pour une raison cosmétique, hors
  sujet de T-B27b (protocole §1) : tranche courte à part, coût = re-référencer
  2 bancs. Listés ici pour qu'on ne redécouvre pas le troisième dans six mois.
  (T-B27b, garde src + grep exhaustif de l'impl.)
  ✅ **`banc:mur-f64` GARDE SA RÉFÉRENCE `8524e5d4` — état FINAL, vérifié sur
  le disque** (fichier `55989804ffb871fb` : la clef garde son nom `loupes`, la
  ligne dit « 1 loupe(s) », la réserve vit en COMMENTAIRE). C'est le remède
  générique de cette famille : **on explique, on ne renomme pas** un
  banc-témoin dont le sha sert de référence à toutes les tranches.
  **MESURÉ DES DEUX CÔTÉS d'un aller-retour d'arbitrage** (trois décisions
  contraires du lead, assumées) : avec renommage `loupes`→`ancres` la sortie
  devient `e19561a244c13184` ; avec la réserve en commentaire SEULE elle reste
  `8524e5d422c6f2e7` — 8 OK · 0 KO dans les deux cas. **Un commentaire ne
  déplace donc PAS la référence d'un banc-témoin**, et c'est ce qui permet de
  corriger la compréhension sans casser la comparabilité des archives.
  À APPLIQUER AUX QUATRE AUTRES le jour où on les prendra.

- [ ] **B46 — L'ÉVICTION DE LOUPES EST CONÇUE, MESURÉE INUTILE AUJOURD'HUI,
  ET RETIRÉE plutôt que livrée sans rouge.** T-B27b l'avait écrite avant que
  la mesure ne montre que les slots étaient tenus par des ARÊTES saines ; le
  remède retenu (budgets séparés) supprime le conflit, et **aucun montage
  connu ne sature 24 LOUPES ordinaires** — c'était donc du code sans rouge
  (doctrine de B26). LE MÉCANISME, à re-poser tel quel le jour où un rouge
  existe : une fonction UNIQUE (n°66/115) qui, au refus du plafond, choisit
  une cible parmi les titulaires **en excluant les arêtes** (budget propre),
  selon QUATRE RANGS dans cet ordre — (1) **nœud injoignable** : elle ne peut
  rien afficher, et c'est le SEUL rang qui puisse l'attraper puisque `aRendu`
  rend **0** sur refus de `poserVue`, si bien qu'au rang distance une loupe
  injoignable se présente comme parfaitement placée (le zéro ambigu de la
  n°43 retourné en argument d'ordre) ; (2) **`A` NON FINI** : toutes les
  comparaisons avec `NaN` étant fausses, un tel titulaire disparaît des DEUX
  côtés du tri en silence (mesuré : la première version refusait 68 fois de
  suite) ; (3) **ÉCRASÉE**, critère `distincts ≤ 2` **avec sa garde de forme**
  (`ancreArete(s) → false`) sans laquelle il élirait les arêtes saines EN
  PREMIER, leur forme normale étant 4 sommets / 2 distincts ; (4) **la plus
  loin du regard** (`aRendu` maximal). Plus un GARDE ANTI-BATTEMENT sur les
  rangs 3 et 4 (n'évincer que si `aRendu(titulaire) > A du demandeur`, les
  deux en px écran) sans lequel des titulaires équivalents s'évincent EN
  ROND, une par frame, masqués par le budget de temps (n°33) ; le rang 1 n'en
  a pas besoin (un nœud injoignable n'est pas visité par `refreshVisible`).
  Plus un budget d'essais par passe. Choisir AVANT de retirer (ne pas muter
  `ancresLoupe` pendant son propre parcours). CONDITION DE RÉOUVERTURE : un
  montage à **≥ 24 traits simultanément visibles, chacun à `A > seuilHaut` et
  `zoomₐ < 2^48`** — non construit à ce jour. (T-B27b, retiré sur décision du
  lead.)

- [ ] **B47 — La politique d'éviction (B46) compare des `A` ABSOLUS ; la
  grandeur juste est le GAIN.** Si un conflit loupe-contre-loupe apparaît,
  `aRendu` seul ne suffit pas : c'est `aChamp − aRendu` par titulaire — ce que
  chacun PERD à céder — qui tranche. Mesuré à l'appui : au montage-saturation,
  une arête privée de son slot retombe à `A` 4,5e65 (dislocation totale) quand
  le demandeur qui la remplacerait était à 4,5e7 ; comparer les `A` absolus
  aurait donc sacrifié le rendu le plus précieux. **Non calibrée.** (T-B27b.)

- [ ] **B43 — Le banc de la loupe n'a pas de témoin du RETOUR — la propriété
  la plus visible pour Reda si elle régressait.** Le montage N-1 s'arrête à
  « nœud injoignable, rien n'est posé » ; la moitié qui compte pour la main —
  le trait REDEVIENT net quand la caméra revient dans sa branche — n'est
  assertée nulle part. La garde banc l'a MESURÉE vraie hors banc (au retour :
  `mesh true · sommets 4 · retess 0 → 1`, la re-tessellation venant de
  `forcesLoupe` sur la fenêtre dégénérée) : la propriété tient, c'est la
  COUVERTURE qui manque. Une régression du chemin de réparation
  (`fenetreCouvre` cessant de rendre faux sur `fx0 > fx1`, ou `forcesLoupe`
  cessant d'être atteint) laisserait le banc VERT sur un trait devenu
  invisible pour de bon. LA MESURE QUI LA FERMERAIT : prolonger le montage
  N-1 d'un troisième temps — re-zoomer vers la branche du trait, asserter
  `joignable true`, `sommets > 0`, `retess` incrémenté d'exactement 1 ; son
  rouge s'obtient en neutralisant le repli de fenêtre. (T-B27a, finition N-1,
  garde banc.)

- [ ] **B44 — Les sondes de banc appellent `camera.poserVue()`, qui ÉCRIT la
  variable sous test.** `etatSuivi` et les sondes jetables du chantier
  interrogent joignabilité et zoomₐ par `poserVue(s.nd)` — un appel qui écrit
  `vueX/vueY/vueZoom`, c'est-à-dire exactement les scalaires dont le
  correctif N-1 discute la fraîcheur. Inoffensif ICI (la sonde tourne hors
  frame et `poserVue` recalcule toujours), mais c'est une sonde qui MODIFIE
  son sujet : le jour où un chemin lira ces scalaires sans les reposer, elle
  deviendra complice au lieu d'être témoin. LA MESURE QUI LA FERMERAIT : un
  accesseur de lecture seule (`camera.vue(nd)` alloue mais convient à un
  banc) + un cas prouvant qu'il rend la même chose que `poserVue` sur les
  mêmes entrées. (T-B27a, finition N-1, garde banc.)

- [ ] **B45 — L'oracle pixel du banc de la loupe est GLOBAL alors que le
  montage porte DEUX traits au même endroit.** `pixels()` compte l'encre
  d'une bande d'écran sans distinguer le trait suivi de son voisin, tous deux
  tracés au même point à deux zooms différents : un cran « vivant » pourrait
  l'être grâce au mauvais trait. La garde banc a MESURÉ l'attribution et elle
  est SAINE (masquer le mesh du trait suivi fait chuter px de 20 386 à 0,
  chute 100 %) — mais le banc ne l'asserte pas, donc rien ne le garderait si
  le montage changeait. LA MESURE QUI LA FERMERAIT : un cas d'attribution
  intégré (masquer le mesh du trait suivi à un cran loupé, asserter une chute
  ≥ 95 %, démasquer) — la contre-preuve qui manque au montage principal.
  (T-B27a, finition N-1, garde banc.)

- [ ] **B42 — `retessVisible` calcule sa dérive sur `camera.zoom`, le zoom
  COMPOSÉ de racine, qui peut valoir `Infinity` au fond du zoom.**
  `Math.log(Infinity / x)` rendrait une dérive infinie, donc une
  re-tessellation de TOUT `mounted` à CHAQUE frame — un effondrement de
  fluidité silencieux, exactement dans le régime que le chantier ouvre.
  PRÉEXISTANT (non introduit par T-B27a), **NON MESURÉ** — réserve levée par
  la garde src de T-B27a, hors périmètre de son diff. À mesurer avec T6 (le
  banc 10^400 y descendra de toute façon) ; remède pressenti : la dérive se
  lit sur le zoom LOCAL au nœud, comme tout le reste depuis T-B27a.
  (T-B27a, garde src, point 3.)

- [ ] **B41 — Une loupe dont le nœud est INJOIGNABLE reste posée
  indéfiniment et TIENT UN SLOT du plafond de 24.** Mesuré des deux côtés du
  correctif N-1 (pose longue de 6,5 s après une bascule hors branche :
  `actifs 1 · rendus 0`, stables). Mécanisme : en farMode, la branche tuiles
  de `refreshVisible` épingle tout `mounted` (`for (const s of mounted)
  s.epoch = epoch`, ~main.ts:3923) SANS garde de joignabilité — le trait
  échappe donc à la purge, seul chemin par lequel `retirerLoupe` est appelé
  pour une loupe hors champ. Conséquence : un slot est tenu par un trait
  qu'AUCUN chemin de rendu ne peut afficher — **ça AGGRAVE B27-2a**. Sans
  danger pour le rendu depuis N-1 (le repli empêche toute géométrie hors
  repère). **DONNÉE D'ENTRÉE POUR T-B27b** : le critère d'éviction doit
  considérer « nœud injoignable » AVANT « dégénérée » puis « plus grand A »,
  puisqu'une telle loupe ne peut rien afficher par construction. LA MESURE
  QUI LA FERMERAIT : le montage N-1 de `banc:loupe-noeud` prolongé, assertant
  `actifs` retombé à 0 et `rendus` à 1 après N frames à nœud injoignable.
  (T-B27a, finition N-1.)

- [ ] **B40 — Un trait FRAIS posé quand l'écran est DANS l'uni d'un trait
  ancien est INVISIBLE** (px 0 dès 10^6 de zoomₐ, sans plafond de loupes ni
  loupe en cause — famille possible B21/l'uni de l'arête exacte qui
  recouvre ?). Observation ANNEXE de la mesure B27, non creusée,
  préexistant probable. À investiguer avant ou avec l'arbitrage B21 (si
  l'uni recouvre l'encre fraîche, le cas C2 du gate s'aggrave : on ne peut
  pas DESSINER dans l'uni — contraire à la philosophie « la richesse vient
  de dessiner à chaque profondeur »). (Mesure b27, impl.)
  ⚠️ **ERRATUM DATÉ (T-B27b, 2026-08-22) — LE CHIFFRE DE CETTE ENTRÉE EST UN
  ARTEFACT D'INSTRUMENT, MESURÉ ; LA SUBSTANCE RESTE OUVERTE ET NON MESURÉE.**
  (On ne réécrit pas une entrée, on lui adjoint ce qui corrige sa lecture,
  n°126.) A/B des deux références sur le MÊME écran, dans l'uni à 10^6 :
  référence **PAPIER → 5 000 px** (l'écran est PLEIN d'encre) · référence
  **COIN D'ÉCRAN → 0**. Le « px 0 dès 10^6 » ne prouve donc RIEN : au fond du
  zoom l'écran EST l'encre, et un comparateur qui prend son fond à l'écran
  compare l'encre à l'encre. Même mécanisme que la fausse alerte « px 0 à
  10^60 » de T-B27b, élucidée le même jour.
  **CE QUI RESTE À TRANCHER** — le trait frais est-il RENDU ? Trois oracles
  construits, TROIS MORTS, aucune conclusion : (1) `px` à référence d'écran =
  le mirage ci-dessus ; (2) DELTA de pixels avant/après le tracé **ne SÉPARE
  PAS** « non rendu » de « rendu de la même couleur » — l'encre est OPAQUE
  (`alpha 1`, `#1c1c1e`) et quatre traits superposés rendent `28,28,30`
  CONSTANT à zoom 1, là où tout est manifestement affiché : cet oracle
  rendrait « invisible » sur un moteur parfait ; (3) RECOLORATION par
  `field.recolor` + `touch` = **AVEUGLE**, sa garde de non-vacuité mesurant
  0 pixel changé à zoom 1 (c'est elle, et elle seule, qui a évité une
  troisième conclusion fausse). INDICE non surinterprété : le trait frais est
  `dansChamp true` (cuit dans le champ de chunks de son nœud) — compatible
  avec « rendu et indiscernable », incompatible avec « perdu ».
  **LA MESURE QUI LA FERMERAIT** : tracer le trait frais dans une COULEUR
  DIFFÉRENTE de l'uni — le seul oracle que ni l'opacité ni la référence de
  fond ne peuvent tromper. Elle exige d'atteindre `paletteApi.setColor`, non
  exposé dans `__encre` : clic réel sur `#pastille-couleur` par CDP, ou
  paramètre d'URL de test. Petit chantier d'INSTRUMENT, à ouvrir à part.
  ✅ **ENQUÊTE COULEUR FAITE (2026-08-22) — LA SUBSTANCE EST CONFIRMÉE :
  B40 EST RÉELLE.** L'A/B qui tranche, rejoué à l'identique — même zoom
  (10^6), même geste, même couleur, même épaisseur écran (6,0 px), la SEULE
  variable étant « la caméra est-elle dans l'uni » :
  **A · DANS L'UNI** (prémisse vérifiée : encre 20 000 · papier 0) → **0 px**
  de la teinte posée ; **B · SUR LE PAPIER** (prémisse vérifiée : encre 0 ·
  papier 20 000) → **104 px** — exactement le compte d'un trait de 6 px sur
  cette grille, le même qu'à zoom 1 (103). **Sur le papier le trait est rendu
  normalement ; dans l'uni il ne l'est pas.** Le trait n'est PAS perdu du
  document : `dansChamp true` dans les deux cas — il est CUIT, il n'est pas
  AFFICHÉ. Ce n'est donc ni le zoom, ni une perte de document, ni la taille,
  ni l'opacité de la teinte. Oracle : clic de confiance CDP sur `#btn-couleur`
  → onglet « Palettes » → swatch, comptage des pixels DE LA TEINTE (jamais
  « non-fond ») ; **aucune API exposée pour le banc**. Garde de non-vacuité
  passée EN PREMIER à zoom 1 (104 px vus là où la réponse est connue) — et
  elle a servi aussitôt : « 0 swatch vue » au premier essai, le panneau
  s'ouvrant sur l'onglet « Disque ».
  **MÉCANISME NON IDENTIFIÉ, et non spéculé.** Pistes non mesurées, dans
  l'ordre à creuser : le trait ancien prend une LOUPE à ce zoom (son `A` est
  énorme) et quitte le champ — le rendu du champ pourrait s'en trouver
  affecté ; le depth buffer (le noir est opaque et couvre tout l'écran) ; le
  culling du chunk du trait frais (famille n°45, « culler par l'emprise, pas
  par le rangement »).
  ⚠️ **PORTÉE PRODUIT** : le commentaire de `COULEURS[5]` dit « blanc papier
  (**utile pour dessiner dans l'encre**) » — la fonctionnalité est
  explicitement PRÉVUE, et elle est cassée. Formulation pour le dossier de
  gate : *dessiner par-dessus un trait quand on est zoomé DANS ce trait ne
  marche pas encore — le trait est enregistré, il ne s'affiche pas.*
  🔄 **VERDICT RENVERSÉ LE MÊME JOUR — ET C'EST REDA QUI AVAIT RAISON.**
  Mis devant la conclusion « on ne peut pas dessiner dans l'uni », il a
  répondu « **j'arrive à dessiner dans l'encre** — regarde mon canvas ».
  Vérification en lecture seule sur SON document (mode `?ro=1`, premier usage
  réel) : **734 traits dont 50 EN PROFONDEUR** sur une chaîne de quatre nœuds
  (nd 31 · 32 · 33 · 40 → 5 · 5 · 16 · 24 traits), cinq couleurs, jusqu'à
  10^45 — et **ses repères portent son propre verdict** : « 10^28.6 **ok** »,
  « 10^37.3 **ok** ».
  **LE TEST DISCRIMINANT (3 montages, tous « écran entièrement dans l'uni »,
  prémisse vérifiée à chaque fois, régime de l'ancien NOMMÉ)** :
  | montage | pivot du zoom | régime de l'ancien | trait frais |
  |---|---|---|---|
  | M1 | l'EXTRÉMITÉ du trait | **LOUPE** (A 4,5e8 ≫ seuil 8,4e5) | **0 px — INVISIBLE** |
  | M2 | l'ORIGINE du trait | CHAMP (A 2,4e2 ≪ seuil) | **103 px — VISIBLE** |
  | M3 | « à la Reda » | CHAMP (A 2,4e5 < seuil) | **103 px — VISIBLE** |
  M1 et M2 ont le MÊME uni, le MÊME `zoomₐ` (10^6), le MÊME `drawZoom`, la
  MÊME épaisseur écran : **la seule variable est le POINT DE PIVOT du zoom**,
  qui décide de `A = |origine − caméra| × zoom`, donc du régime. Viser
  l'extrémité éloigne la caméra de l'ancre et déclenche la loupe ; viser
  l'origine garde le trait au champ. Rejeu bit-identique.
  ➡️ **TITRE CORRIGÉ DE CETTE DETTE : « Un trait du CHAMP est INVISIBLE quand
  un trait ancien passé sur MESH DE LOUPE couvre l'écran. »** Le défaut ne
  suit PAS l'uni, il suit le **RÉGIME DE RENDU** — famille n°27, et le code
  nomme lui-même le piège (« l'`order` est cuit dans TROIS structures : le
  `zIndex` d'un mesh individuel, la profondeur par sommet d'un slot de chunk,
  l'ordre d'empilement d'une tuile — en oublier une laisserait un mode
  empiler autrement que les deux autres »). **Reda ne le rencontre jamais**
  parce qu'il pose ses traits à la profondeur où il les regarde (son nd 33 :
  `drawZoom` 5,3e8 regardé à 2,47e8, `zoomₐ ≈ 0,47` — aucun besoin de loupe) :
  c'est la branche (a) de son propre protocole du gate. **La philosophie du
  projet n'est pas cassée.** Cause NON identifiée ; pistes réduites à deux :
  le `zIndex` du mesh de loupe contre la profondeur par sommet du chunk, et
  le culling. Banc : `banc:uni-sous-loupe` (M1 rouge connu, **M2 = LA
  FRONTIÈRE** avec égalité des `zoomₐ` assertée, M3 le geste de Reda).
  🔴🔴🔴 **RECTIFICATIF FINAL (2026-08-22, fin de journée) — B40 N'EXISTE
  PAS COMME DÉFAUT DE DESSIN. LE TRAIT FRAIS EST AFFICHÉ À L'ÉCRAN. C'EST
  L'ORACLE QUI NE LE VOYAIT PAS.** Le même montage M1, compté deux fois :
  par `E.exporter()` (l'oracle de tout le chantier, un rendu vers TEXTURE)
  et par une **capture d'écran réelle**, au même critère de teinte :
  garde à zoom 1 → `export 104 px · écran 109 px` (les deux comptent) ;
  **M1 → `export 0 px · ÉCRAN 109 px`**. Mécanisme isolé par l'A/B de deux
  traits superposés, celui du dessous forcé au plus proche : `export
  104 → 104` (Δ 0, **l'export IGNORE la profondeur**) contre `écran
  109 → 0` (Δ −109, **l'écran l'APPLIQUE**). **Le rendu vers texture de
  `exporter()` n'a pas de tampon de profondeur** (ou ne l'utilise pas) : il
  dessine dans l'ordre d'insertion. Deux runs bit-identiques.
  ➡️ **CONSÉQUENCE, à dire dans cet ordre : IL N'Y A AUCUN BUG DE DESSIN, ET
  REDA AVAIT RAISON SUR TOUTE LA LIGNE** — pas « à moitié », pas « dans son
  régime à lui ». On peut dessiner dans l'uni au fond du zoom, y compris
  quand un trait ancien est passé sous loupe. La philosophie du projet n'a
  jamais été entamée.
  ➡️ **LE VRAI DÉFAUT EST AILLEURS ET NON TRIVIAL : L'EXPORT PNG PERD LES
  TRAITS DU CHAMP QUAND UN MESH INDIVIDUEL LES RECOUVRE** — c'est la
  fonctionnalité « Exporter » de Reda (vague 7) : **ce qu'il exporte peut ne
  pas être ce qu'il voit**. Voir B54.
  ➡️ **MA QUESTION 1 AVAIT UNE RÉPONSE, ET ELLE NE PORTAIT PAS SUR LE
  MOTEUR** : les deux structures partagent bien leur passe (même
  `renderGroup`, aucun filtre, aucun cache) et **le depth les départage
  correctement à l'écran**. Le raisonnement `depthFor(1)` contre
  `depthFor(2)` était juste — il était cherché dans la mauvaise cible.
  ⚠️ **DEUX COMMITS REPOSENT SUR LA MESURE FAUSSE** (`2d69ab5` Temps 1 et
  `12d560c` Temps 2) : corrigés par commit RECTIFICATIF, jamais par revert.
  Ce qui reste vrai de `12d560c` — « le trait est RECOUVERT et la profondeur
  ne le protège pas » — ne vaut **que dans l'export**.

  🔴🔴 **RECTIFICATIF INTERMÉDIAIRE (celui de l'après-midi) — LE BLOC QUI
  SUIT EST FAUX, CONSERVÉ BARRÉ PLUTÔT QU'EFFACÉ (n°126).** Mesuré le même jour par l'oracle du
  Temps 1, qui vise le trait frais **par son `id`** dans `byStroke` :
  **facteur 1,000, PAS 60**. Sous la loupe, dans l'exact montage M1 où le
  pixel compte 0 : `ép. locale 6.291 × échelle monde 0.9537 = 6.0000 px
  écran` pour une brosse de 6 px, `géométrie SOURCE reconstituée
  6.000 draw-px`, identique à M2, M3 et au cas connu de zoom 1. Garde de
  non-vacuité passée AVANT (200 sommets lus, facteur 1,0000 à zoom 1).
  **D'OÙ VENAIT LE 60** : la sonde d'enquête listait **les douze premiers
  sommets non nuls du buffer** — c'est-à-dire **le DISQUE DE NAISSANCE du
  trait**, là où la pression part de zéro et où une épaisseur de 0,05 est la
  BONNE valeur. L'auteur a pris le début d'un trait pour le trait. Le détail
  qui semblait confirmer la visée (x écran ≈ 400,05) était juste : c'était
  bien le bon TRAIT, c'était le mauvais ENDROIT du trait.
  **CE QUE LE TEMPS 1 ÉTABLIT POSITIVEMENT** : le trait frais est cuit au
  champ, dans un chunk de **niveau 20 correct**, **à la bonne place**, **à la
  bonne taille — et invisible**. Trois familles de causes ÉLIMINÉES par la
  mesure : (a) le ROUTAGE — et le code l'interdisait déjà, `add` n'accepte le
  chunk de tête que si `top.level === level`, un trait n'entre jamais dans un
  chunk d'un autre niveau ; (b) l'ÉCHELLE du chunk — `entry.scale` s'annule
  (voir l'algèbre ci-dessous) ; (c) la TESSELLATION — la géométrie source
  vaut exactement 6,000 draw-px.
  ➡️ **CE QUI RESTE EST EN AVAL**, et **B51 remonte en tête : ce n'est
  probablement pas un défaut À CÔTÉ de B40, c'est B40** (le conteneur porte
  le CHUNK à l'index 1 et le MESH DE LOUPE à l'index 2 avec
  `sortableChildren = false`, donc le `zIndex` du mesh n'est jamais consulté
  et la loupe, opaque et couvrant tout l'écran, est dessinée APRÈS).
  ⚠️ **RÉSERVE, et elle interdit de conclure** : la profondeur DEVRAIT
  trancher en faveur du trait frais (le chunk écrit `depthFor(2)` = plus
  proche, la loupe teste `depthFor(1)` = plus loin, `depthTest` actif). Si
  l'ordre de dessin suffisait, la profondeur aurait dû sauver le trait.
  **Il manque donc un maillon** — peut-être deux passes qui ne partagent pas
  leur tampon de profondeur. NON AFFIRMÉ : l'affirmer serait refaire
  exactement l'erreur du jour.
  **LE BANC N'EST PAS RENOMMÉ** : `banc:echelle-du-chunk` nommerait un
  mécanisme qui n'existe pas — la n°109 en pire, un nom de fichier qui
  promet une cause fausse. Il garde `banc:uni-sous-loupe`, qui désigne le
  DÉCLENCHEUR : c'est exactement l'état de nos connaissances.

  ~~❌ CAUSE (FAUSSE — voir le rectificatif ci-dessus), conservée pour
  l'historique :~~ **CAUSE TROUVÉE, NOMMÉE ET CHIFFRÉE (2026-08-22, même
  jour) — ET CE N'EST AUCUNE DES DEUX PISTES PRESSENTIES.** Le trait frais **EST dessiné,
  au bon endroit** : il est cuit dans le chunk **à une échelle 60× trop
  petite**, donc il mesure **0,1 px** de large à l'écran au lieu de 6 px.
  Sous-pixel ⇒ invisible, pour une raison sans rapport avec l'uni, la
  profondeur ou le culling. Mesuré en lisant le buffer du chunk (M1) :
  sommets `x ≈ 1576,14 · y ∈ [−0,05243 ; +0,05243]`, repère du chunk
  `position (−1103,125 ; 300,000) · scale 0,95367431640625` → épaisseur DANS
  LE CHUNK 0,104858 unité → à l'écran **0,1000 px** contre **6,0 px**
  réels, **facteur 60,0×** ; position écran x ≈ 400, y ≈ 300, donc bien
  dans la vue. L'échelle de cellule qu'il faudrait est `2^-20 ≈ 9,54e-7` ;
  celle qui a servi vaut **≈ 5,72e-5**. **Le chunk qui l'accueille porte le
  repère calibré pour le trait ANCIEN** ; le trait frais, né à
  `drawZoom 1e6`, y entre sans que le repère soit renégocié.
  **ÉCARTÉ EN CHEMIN, chaque maillon MESURÉ** : (a) l'ordre de dessin — le
  conteneur a `sortableChildren = false`, le chunk est à l'index 1 et le
  mesh de loupe à l'index 2, donc la loupe est dessinée APRÈS et son
  `zIndex` n'est jamais consulté → défaut réel mais **pas la cause** (voir
  B51) ; (b) la profondeur — le chunk écrit `aDepth = depthFor(2)` avec
  `depthMask true`, la loupe teste sans écrire et pose `depthFor(1)`, donc
  PLUS LOIN : le depth trancherait en faveur du trait frais même dessiné
  avant ; (c) le culling — trait dans le chunk, chunk `visible`, bonne
  position écran.
  **POURQUOI M2/M3 SONT VERTS ET POURQUOI REDA N'EN SOUFFRE PAS** : en M1
  l'ancien a quitté le champ pour une loupe, **son chunk reste avec son
  repère**, et le frais y est routé ; en M2/M3 l'ancien est resté au champ
  (3 chunks) et le frais atterrit dans un repère à son échelle. Chez Reda,
  chaque trait naît à la profondeur où il regarde, donc le repère du chunk
  lui convient toujours.
  ⚠️⚠️ **RÉSERVE MAJEURE, POSÉE PAR L'AUTEUR DE LA CAUSE LUI-MÊME LE JOUR
  MÊME — LA MOITIÉ « ÉCHELLE DU CHUNK » DE CE DIAGNOSTIC EST RÉFUTÉE PAR
  L'ALGÈBRE.** Le repère du chunk intervient DEUX FOIS, en sens inverse : à
  l'écriture `ChunkField.convert` range les sommets avec
  `k = entry.scale / s.drawZoom` (chunkfield.ts:199) ; au rendu le mesh est
  posé à `mesh.scale = camZoom / entry.scale` (aux TROIS sites qui le
  posent : 264, 552, 894), et `layer` est ajouté à la racine sans échelle
  propre. Donc
  `épaisseur_écran = épaisseur_draw × (entry.scale / drawZoom) ×
  (camZoom / entry.scale) = épaisseur_draw × camZoom / drawZoom` :
  **`entry.scale` S'ANNULE**. L'échelle du chunk d'accueil ne peut PAS
  produire un facteur sur l'épaisseur rendue — elle n'agit que sur la
  PRÉCISION f32 des coordonnées locales. Et la mesure le confirme dans
  l'autre sens : le `mesh.scale` relevé, `0,95367431640625`, vaut
  EXACTEMENT `1e6 / 2^20` — un chunk de niveau 20 sous une caméra à 10^6 :
  **le niveau est JUSTE, pas faux** ; l'« échelle observée ≈ 5,72e−5 » ne
  tient pas devant ce chiffre.
  **CE QUI RESTE VRAI ET NON CONTESTÉ** : les sommets du trait frais sont
  encodés sur une étendue transverse de 0,1048 unité locale → **0,1000 px
  écran contre 6,0 px attendus, facteur 60** ; et c'est bien le trait FRAIS
  qui a été mesuré (sommet à x ≈ 400,05 = −1103,125 + 1576,14 × 0,953674 ;
  l'ancien, zoomé ×10^6 vers le pivot 850, n'a plus aucun sommet près de
  x = 400).
  **LES DEUX CANDIDATS QUI RESTENT, à départager par ventilation** :
  (1) **la géométrie source est déjà trop fine** — le trait aurait été
  tessellé à 0,1 draw-px au lieu de 6, donc le défaut serait EN AMONT de
  `add` ; (2) **`drawZoom` et `camZoom` ne sont pas dans le même
  référentiel** — le champ d'un nœud reçoit une vue en zoom LOCAL, et si le
  `drawZoom` cuit dans le trait est en zoom COMPOSÉ (ou l'inverse), le
  ratio est faux exactement du facteur du nœud : **la classe n°50 à la
  lettre**. Dans les DEUX cas, **le remède n'est PAS le routage de
  `ChunkField.add`**, et ouvrir un chunk par échelle ne corrigerait rien —
  ça ne ferait que changer un terme qui s'annule.
  ➡️ L'oracle du Temps 1 (`banc:echelle-du-chunk`) **ventile le facteur en
  ses composantes** (épaisseur locale, `entry.scale`, `s.drawZoom`, `camZoom`
  du champ, `camera.zoom`, `vueZoom`, `nd`) au lieu de rendre un seul
  nombre — n°105 : un compteur qui peut avoir deux causes les sépare
  lui-même. **Le fichier que la tranche corrective devra ouvrir n'est pas
  décidé** : si c'est le candidat (2), la zone minée n'est pas
  `chunkfield.ts` mais le couloir des étages.
  **CE QUE CET ÉPISODE ENSEIGNE, et il est le troisième du même jour** :
  une cause n'est une cause que lorsqu'elle est ISOLÉE — ici l'auteur a
  démoli sa propre conclusion par l'algèbre avant qu'elle ne coûte une
  tranche dans la zone la plus minée du dépôt.

- [ ] **B51 — ⚠️ RECTIFIÉE : LE DÉFAUT N'EST PAS UN `zIndex` IGNORÉ, C'EST
  QU'AUCUNE COMPARAISON N'A LIEU — et l'architecture repose sur une
  hypothèse implicite JAMAIS MESURÉE.** ⇒ **C'EST LA CAUSE DE B40**, mesurée
  au Temps 2 (2026-08-22).
  **LE MÉCANISME, en une phrase** : le mesh de loupe est dessiné APRÈS le
  champ, il est OPAQUE, il couvre tout l'écran — et le tampon de profondeur
  ne les départage pas. **Le trait frais est simplement RECOUVERT.**
  **CINQ MANCHES, chacune sur son montage, chacune avec sa garde « la manip
  a-t-elle mordu ? » ET une restauration VÉRIFIÉE par re-mesure du témoin** :
  témoin `0 → 0` ; masquer le MESH de loupe `0 → 104` (c'est la loupe qui
  cache) ; passer le CONTENEUR DU CHAMP en dernier `0 → 103` (**l'ordre de
  dessin décide**) ; masquer le conteneur des meshes `0 → 104` (rien d'autre
  ne cache) ; **forcer la profondeur du trait frais à 0,0001 — tout
  devant — `0 → 0` : LA PROFONDEUR NE JOUE AUCUN RÔLE**. Balayage complet
  de la profondeur écrite par le chunk (13 valeurs, de 0,0001 à 0,999999,
  chaque écriture relue pour confirmer qu'elle a tenu) : **0 px partout**.
  **CE QUE J'AVAIS ÉCRIT EST FAUX** : le chunk et le mesh de loupe **ne sont
  pas frères** — chacun est à deux niveaux d'un ancêtre commun à quatre
  enfants, via son propre conteneur. Leurs `zIndex` (2 et 1) n'ont jamais eu
  à être comparés : **ils ne le sont pas parce qu'ils ne peuvent pas
  l'être**. L'A/B qui devait forcer leur ordre a REFUSÉ DE MORDRE, et son
  refus fut l'information la plus utile de la passe. Structure mesurée de
  l'ancêtre (`sortableChildren` faux) : `[0] gomme en déplacement (inactive)
  · [1] LE CHAMP · [2] LES MESHES · [3] liveMesh (inactif)` — exactement ce
  que `src/layers.ts:326` documente. **CET ORDRE EST VOULU**, et il est SAIN
  dans le cas ordinaire (un mesh monté ne peint que son trait, le champ
  reste visible autour). Il ne devient destructeur que lorsqu'un mesh
  **couvre tout l'écran d'encre opaque** — ce que fait précisément une loupe
  au fond du zoom.
  ➡️ **L'HYPOTHÈSE IMPLICITE DE L'ARCHITECTURE — « la profondeur départage
  le champ et les meshes » — EST FAUSSE, ET PERSONNE NE L'AVAIT MESURÉE.**
  C'est la n°12 dans sa version INTER-STRUCTURES : l'ordre de création doit
  valoir dans tout chemin de rendu, et ici deux structures empilent selon
  leur position dans un tableau. `depthTest: true` est DÉCLARÉ sur les deux
  (chunk `mask: true`, loupe `mask: false`) et l'effet mesuré est NUL : le
  déclaré et l'effectif divergent.
  ⚠️ **CE QUI N'EST PAS SU, et qu'il faut établir AVANT tout remède** :
  POURQUOI la profondeur ne mord-elle pas entre ces deux structures ?
  (attachement séparé ? passe distincte ? pipe Pixi qui ignore l'état ?)
  **Les deux familles de correctifs sont INCOMPATIBLES** : soit on RÉPARE la
  profondeur (et l'ordre des conteneurs peut rester), soit on FAIT ENTRER la
  loupe dans l'ordre du champ (et la profondeur reste sans rôle). Le choix
  dépend de la réponse. (Temps 2 de B40.)

- [ ] ~~**B51 (formulation d'origine, FAUSSE) — le `zIndex` d'un mesh
  individuel serait ignoré face aux chunks parce que leur conteneur n'est
  pas trié.**~~ Conservée barrée (n°126) : elle supposait deux FRÈRES, ce
  qu'ils ne sont pas. Voir la rectification ci-dessus. Mesuré pendant la recherche
  de la cause de B40 : `sortableChildren = false` sur le conteneur, et dans
  son tableau le CHUNK est à l'index 1 quand le MESH DE LOUPE est à
  l'index 2 — la loupe est donc dessinée APRÈS alors que son `zIndex` (1)
  est PLUS PETIT que celui du chunk (2). L'ordre d'insertion l'emporte sur
  l'ordre déclaré. **Ne cause PAS B40** (le depth tranche correctement dans
  ce cas précis), mais c'est exactement le piège que le code s'annonce à
  lui-même : « l'`order` est cuit dans TROIS structures — le `zIndex` d'un
  mesh individuel, la profondeur par sommet d'un slot de chunk, l'ordre
  d'empilement d'une tuile — en oublier une laisserait un mode empiler
  autrement que les deux autres, la leçon n°27 dans sa forme la plus
  coûteuse ». Famille n°12/n°27/n°40. Deux sujets, deux tranches : à ne PAS
  mélanger avec le remède de B40. (Recherche de cause B40.)

  ⚠️ **CE QUI A ARRÊTÉ LE FAUX ROUGE : LE JUGE DE PAIX, PAS UN INSTRUMENT.**
  Un rouge permanent annonçant « on ne peut pas dessiner dans l'uni » aurait
  fait chercher une cause inexistante ET usé la confiance dans les rouges
  marqués — celle qui fait tenir `banc:mur-f64` et B21. Le montage de la
  première version de ce banc est le **sixième** oracle menteur de la
  journée ; il avait été conçu pour reproduire la dette TELLE QU'ÉCRITE, pas
  pour reproduire le geste réel de Reda.
  **DEUX FAUSSES PISTES ARRÊTÉES PENDANT L'ENQUÊTE, à ne pas refaire** :
  (1) « le trait apparaît-il au DÉZOOM ? » est un test INVALIDE — né à
  `drawZoom 10^6`, son épaisseur écran tombe à 6·10⁻⁴ px : sous-pixel, donc
  invisible pour une raison légitime (arrêté en CALCULANT l'épaisseur, pas en
  regardant le chiffre) ; (2) un cas B qui écrivait `camera.y` à la main ne
  déplaçait pas la caméra — sa propre garde de prémisse affichée l'a dit
  (`papier 0`), refait avec `teleporter`. **Bilan d'instrument de cette
  question : CINQ oracles sur six ont menti, aucun démasqué par relecture.**

- [ ] **B38 — Le retour d'un voyage extrême laisse le rendu en ZONE FROIDE
  plusieurs secondes.** Mesuré au banc T5c : > 4,5 s à 0 px sur 704 traits
  après la sortie F d'un voyage à ×8,4e46 (un rebasage déclenché pendant le
  voyage recalcule le cadre — légitime) ; le DOCUMENT est intact (node 0,
  704 traits assertés) et le pixel revient au rendu frais post-reload.
  Transitoire de rendu PRÉEXISTANT (la « zone froide » connue du moteur,
  tranche D/continuum de LOD), PAS une perte — consigné pour qu'un « écran
  vide au retour » ne soit jamais re-diagnostiqué comme perte de données.
  À couvrir par le continuum de LOD/la tranche des transitoires, pas par
  T5. (T5c, impl — mise au point (c) de l'oracle de sortie.)

- [x] ~~**B37 — Le titre du témoin B1 de `banc-persistance-profonde` promet
  « les QUATRE metas suivent le FICHIER », l'assertion n'en mesure que DEUX**~~
  (guides, repères — texte et grain non assertés ; motif n°109/116 léger).
  → **SOLDÉE DANS LE COMMIT MÊME QUI L'A CRÉÉE (995ad6c)** : la retouche v3b
  (choix (a), reformulation — « guides et repères, témoins des quatre marks
  du même interrupteur », commentaire au cas expliquant pourquoi deux
  surfaces suffisent) est arrivée pendant la passe delta finale et le commit
  l'a ramassée ; runs rejoués (banc de8ef351, 67 OK ×3 dont chemin à
  espaces, mêmes 17 ⌛ sur nu). L'entrée reste pour l'historique du
  croisement. (T5a v3b.)

## C. DETTES DE MESURE (rien à coder — à jouer quand le régime existe)

- [ ] **C1 — Coût de `poserVue`, ET IL A CHANGÉ D'ÉCHELLE DE TEMPS AVEC LA
  LEVÉE.** Écrit en T2 pour la PIOCHE (« une allocation de `chaine()` par
  candidat, ≤ 20 000 par relâché ; c'est un relâché, pas une frame »), il est
  passé **du relâché à LA FRAME** : `aChamp`/`aRendu` appellent désormais
  `poserVue(s.nd ?? 0)` **par trait visité par `refreshVisible`**, soit jusqu'à
  deux appels par trait et par frame. Le cas courant ne coûte rien (le trait est
  au nœud de la caméra ⇒ trois recopies, aucune allocation) ; le pire cas est
  une vue MIXTE — de l'encre de racine regardée depuis un nœud —, où chaque
  trait de racine paie un `table.chaine()`. Borné par `MAX_MOUNTED` (3 500
  traits) et par `SEUIL_EXACT` (profondeur ≤ 1, donc des chaînes à un élément) :
  **≤ ~7 000 petits tableaux par frame au pire**, jamais fonction du document.
  **NON MESURÉ.** Micro-gain noté par la garde et non pris (mono-sujet) : dans
  `refreshVisible`, `aChamp(s)` est appelé DEUX FOIS pour le même trait et le
  même nœud (le relevé de `pireA`, puis le déclencheur) — une locale les
  fusionnerait. (T2, re-portée par T2b-2/T4.)
- [ ] **C2 — Aucun banc ne glisse une GROSSE sélection** (le pire cas de
  `ndCommun` par move, ~8650 traits) ni ne pose le doigt dans une boîte sous
  canevas TOURNÉ. (T1/T2.)
- [ ] **C3 — Deux rouges de coût honnêtes au banc du zoom** (3,5 et 1,2 ms de
  majorant pour un plafond de 0,5 sur les cas pan/zoom) — dette de mesure
  phase 2, documentée au commit a3a1ebd.
- [ ] **C4 — farMode : le battement d'origine n'a jamais été reproduit** — la
  garde de l'instrument est lisible et non-blanchissante, c'est tout ce qui
  est prouvé (a3a1ebd, réserve écrite au banc). Piste non vérifiée :
  extract.pixels force un rendu synchrone.

## D. PIÈGES LATENTS DE LA PERSISTANCE — SOLDÉS par T2b-2/T3 (voir le commit ; D4 : le transport seulement, l'écriture reste B11)

- [x] **D1 — `.encre` écriture-seule pour les nœuds** : le lecteur ne relit ni
  `nd` par trait (encre.ts:493), ni `noeuds` au manifeste, ni `camera.nd`
  (l'écrivain ne l'écrit pas non plus). (Audit, constat A-1.)
- [x] **D2 — Ordre d'import inversé** (main.ts:17595) : la table des nœuds
  chargée APRÈS les traits, et `ndInconnus = 0` écrasé par-dessus. Le jumeau
  IndexedDB fait le bon ordre. (Audit, constat A-4.)
- [x] **D3 — Le moteur chunké sert les champs de nœud avec la caméra RACINE**
  (layers.ts:1402-1405). Piège armé pour toute encre profonde. (Audit, A-2.)
- [x] **D4 — « UNE écriture pour SIX surfaces » incomplet** : `Pose.nd` non
  validé, `SavedCamera.nd` ni écrit ni lu, `meta.noeuds` sur un autre
  validateur. (Audit, A-5.)
- [x] **D5 — Jumeaux du verdict « clip vide »** : un seul des trois sites
  remet `a.etendue` à 0 (main.ts:2699). (Audit, mineur.)

## E. RÈGLES DE MÉTHODE NÉES DU CHANTIER (à respecter, rien à coder)

- **E1 — On ne touche PAS au src d'un worktree servi par un serveur de dev
  pendant un bloc de mesure** (le HMR recharge la page sous le banc — incident
  T2, déclaré et rejoué).
- **E2 — Manifeste à CINQ empreintes** pour toute série de bancs : sortie,
  banc, src joué, idle, CWD (leçon 127).
- **E3 — Traçabilité de l'incident T2, sans lissage** : le bloc 2 est tracé
  (sha avant/après égaux), le bloc 1 NE L'EST PAS (aucun sha de src au
  journal ; six des sept bancs patchés y ont été joués ; risque résiduel
  faible — cinq rendent du bit-identique au nu — mais non nul).
- **E5 — `git stash` EST PARTAGÉ PAR TOUT LE DÉPÔT, worktrees compris — ne
  jamais s'en servir pour permuter deux versions d'un fichier.** Constaté le
  2026-08-22 par l'agent du drag : ayant empilé un stash dans SON worktree
  jetable, il a vu passer dans la pile ceux d'AUTRES agents (`dea0a6b` T2b-1
  et `d3f1064` la boucle ronde, tous deux intacts après vérification). **Un
  `git stash pop` mal placé dépilerait le travail de quelqu'un d'autre**, et
  rien ne le signalerait. Permuter deux versions se fait par COPIE DE FICHIER,
  jamais par la pile de stash. À ranger à côté de « jamais `git worktree
  prune` » : deux commandes dont la portée dépasse le worktree où on les tape.
  (Agent drag, 2026-08-22.)

- **E4 — Une « bit-identité inter-runs » qui contient une grandeur DATÉE est
  un TIRAGE, pas une propriété.** L'export `.encre` du banc porte une date ;
  gzip rend ±4 caractères de base64 selon la seconde — quatre runs v2/v3 de
  T5a étaient tombés PAR CHANCE sur la même longueur, et la ligne « runs
  bit-identiques » du manifeste vantait ce tirage (aucune assertion ne
  portait le chiffre ; erratum adjoint au manifeste sitôt vu, n°126). La
  propriété robuste à exiger et à annoncer : VERDICTS identiques + diff
  limité aux grandeurs datées — ou dater l'instrument de façon déterministe.
  Cousine des n°119 (un chiffre sans son pas) et n°127 (les 5 empreintes).
  (T5a v3b, erratum de l'impl.)

## F. DIVERS HORS CHANTIER (hérités de la session d'audit)

- [x] **B59-bis — SOLDÉE (2026-10-15, tranche `b59bis-devis`).** Le modèle par segments (l'option A d'origine) ne
  tenait pas, MESURÉ dans l'app (16 traits, 4 brosses, ×100 à ×10⁶) : devis/fichier de ×0,08 à ×7,7. Deux causes qu'un
  poids par point ne voit pas : (1) quand la fenêtre tombe DANS l'encre, chaque disque et chaque quad qui la couvre
  s'y découpait en le MÊME rectangle — des dizaines par trait, au gré des sous-points de la spline (jusqu'à 80 par point
  de la main à `detail` ≥ 400) ; (2) le BORD COURBE visible, échantillonné à 0,01 px de page (ce qui rend Chrome
  juste, B59-ter), coûte √(R / tolérance) sommets — 175 pour un bout rond à ×10⁴. Remède en deux pièces :
  (a) LA FENÊTRE PLEINE (`emettreContour`) — une passe muette cherche une primitive FINALE (après les plans de coupe de
  B58) qui couvre la fenêtre ; si elle existe, le trait n'écrit que ce rectangle (exact : un trait est UN chemin en règle
  non nulle, aux primitives de même sens, d'UNE couleur et d'UN alpha dans le fichier — ni opacité par segment ni
  pression en alpha, les traits doux sortent nets et les aplats ne passent pas par là ; 0 désaccord sur 540 000
  échantillons, coupes et translucide compris, primitives 2 293 → 297 ; contre-preuve `pleine-avant-coupe`, la
  couverture jugée avant la coupe : la vue à ×10⁶ sur le bout tranché par la gomme s'encre en entier, scène J) ; (b) LE DEVIS EXACT des
  seuls traits que le fichier écrira à la fenêtre : `inventaireVectoriel` lit le prédicat de l'écriture
  (`regimeOrigine`, PARTAGÉ avec `recalerPresDuCadre`, sur la même étendue `etendueEcrite` et le même repère
  `repereVectoriel`), puis compte leurs octets par le constructeur et l'écrivain du fichier (`traitVectoriel`,
  `octetsTraitSvg`, `octetsTraitPdf` — le PDF AVANT compression, un majorant), MÉMORISÉS par trait
  (`octetsALaFenetre`). Les autres traits : leurs points, comme avant, au bit. PREUVES (`banc:export-zoom`, patch
  108/0, base 53ce3f5 104/4) : I, 2 500 traits de 100 points qui croisent tous la vue à ×1000 — la base REFUSE
  (« Ce SVG ferait environ 59,7 Mo », « Ce PDF … 44,0 Mo »), le patch accepte, fichiers de 400 Ko (SVG, 160 o par
  trait) et 2,5 Ko (PDF) ; contre-preuves « devis d'avant » (refus) et `fenetre-pleine` (408 o par trait) ; F′ SVG :
  devis = fichier moins son en-tête (×0,94, ≤ ×2 tenu), F′ PDF ×2,57 (le flux brut contre le flux comprimé : un
  majorant, l'écart de la compression n'est pas modélisé ; ×84 avant). LE TEMPS (règle n°1) : compter exactement 2 500
  traits fenêtrés coûte ~250 ms — le devis a donc un BUDGET : 2 ms de comptes exacts, puis le MAJORANT sûr
  (`majorantFenetre`, sans tesseller : segments qui touchent la fenêtre × sous-points de spline × sommets d'un disque
  à cheval) jusqu'à 3 ms, puis l'infini ; le panneau dit « ≈ au plus … (estimation large) » ou « ⏳ Calcul du
  devis… », et le compte exact se POURSUIT en tâches de 2,5 ms (`trancheDevis`, abandonnées si la pose ou le document
  changent) jusqu'à rafraîchir le panneau. Garde de B59-bis (bloquante, règle n°1) : une tâche CÈDE au geste
  (`gestureActive()`, reprise 100 ms plus tard) et se SUSPEND quand personne n'attend son résultat (panneau fermé, aucun
  export en attente) ; une panne libère l'attente (`try`), et l'export qui attendait passe alors par le compte EXACT de l'écrivain — une exception déterministe remonte UNE fois, sans boucle (`devisEchec`) ; le devis du panneau, lui, ne lève jamais (un trait qui fait lever son compte passe en attente) ; un second clic pendant le calcul ne lance pas un second
  export (`exportEnAttente`) ; un crochet de banc qui change ce que le fichier écrit incrémente `devisGeneration`. Un refus ne se fonde jamais sur le majorant : l'export ATTEND le compte
  (`attendreDevis`) ; le fichier, lui, compte toujours exactement. Mesuré (scène I) : ~100 tâches, la plus longue
  2,7 ms ; sous un tracé de 60 déplacements, 0 tâche au travail sur 327 (la garde, 0,1 ms au plus ; sans elle, 96
  tâches au travail) ; une panne forcée laisse partir l'export suivant ; un double clic écrit un seul fichier ; DEUX SEUILS, la propriété réelle (arbitrage du 15/10) : la PREMIÈRE tâche de la session paie la compilation du code (JIT, ~8-10 ms) — un accroc d'environ une frame, une fois, à l'ouverture d'un panneau, jamais sous un tracé —, ≤ 32 ms (mesuré 14 à 29 ms sous une charge de 13 à 30) ; toute tâche SUIVANTE, pose neuve comprise, ≤ 16 ms (mesuré 5 à 11 ms) ; le
  devis final exact, 1 à 5 ms. Le majorant reste au-dessus de l'exact sur les 32 visées du corpus — de très loin
  (jusqu'à ×10⁶) : il ne sert qu'à ne jamais geler ni refuser à tort. Bit (Node, base contre patch) : 0 différence sur 2 592 cas à
  k = 0,37, 1 et 10 ; à k = 1000, 257 des 864 fichiers changent — la fenêtre pleine. RESTE : B59-quater. Texte
  d'origine conservé ci-dessous.
- [ ] **B59-quater — LE DEVIS D'UN TRAIT ENTIER SOUS-ESTIME LES TRAITS COURBES DÈS k ≈ 100 (2026-10-15, tranche `b59bis-devis`, préexistant) — PRIORITAIRE (un devis SOUS le fichier peut laisser passer un export trop gros pour l'Air 8 Go).**
  Mesuré sur la BASE 53ce3f5 : un trait courbe vu à ×100, devis 7 Ko pour un fichier de 14,6 Ko (×0,48). La spline
  passe de 1 à `min(80, 10 · √k)` sous-points par point de la main dans les virages (`smoothCenterline`, qualité
  `min(20, √detail)`, `detail = k`), et le devis ne pondère que les décimales (`poidsDecimales`). `banc:export-zoom`
  F ne le voit pas : ses traits sont droits. Le défaut inverse de B59-bis : un gros document courbe exporté entre ×100
  et le seuil de la fenêtre peut dépasser le budget sans que le devis le dise. Remède pressenti : pondérer par le
  nombre de sous-points que la spline fera (les angles bruts, O(points), sans tesseller), mesuré au semis comme
  `POIDS_DECIMALES`.
- [x] ~~**B59-bis — LE DEVIS SURESTIME L'EXPORT D'UN TRAIT RECALÉ, ET UN FAUX « BUDGET DÉPASSÉ » BLOQUE L'EXPORT (2026-10-15, tranche `b59-origines`).**~~
  Depuis B59, un trait dont l'ancre est à plus de 16 cadres du centre n'écrit que ce qui touche la fenêtre du cadre ;
  `inventaireVectoriel` (`main.ts`) compte encore TOUS ses points. Mesuré (`banc:export-zoom` F′, étoile de 24
  diamètres ancrés à 250 px, ×1000) : devis 164 Ko pour un PDF de 1,2 Ko (×84), 222 Ko pour un SVG de 5 Ko (×29). Ce
  n'est pas qu'un chiffre affiché : un devis au-dessus du budget (48 Mo SVG, 24 Mo PDF) est un REFUS — le panneau
  affiche « ⚠ Budget dépassé », et `exporter` (`main.ts`, `planSvg`/`planPdf`) comme `exporterSvg` rendent la main
  sans rien écrire. Un fichier qui tiendrait est donc refusé dès que 150 000 (PDF) à 220 000 (SVG) points de traits recalés
  croisent la vue (×1000 sur une zone que traversent de longs traits). Remède pressenti (option A) : pour un trait
  recalé, compter les segments bruts qui touchent la fenêtre, au même prédicat que `recalerPresDuCadre` (partagé,
  pas recopié) ; il resterait au-dessus du fichier faute de coût fixe par trait au modèle (×2 à ×6 estimé).
  `banc:export-zoom` F′ CHIFFRE la surestimation et n'exige aujourd'hui que « jamais sous le fichier ».
- [ ] **B59-ter — CHROME PEINT FAUX UN ARC SVG DE RAYON LOCAL MOYEN SOUS UN GRAND `scale` (2026-10-15, tranche `b59-origines`).**
  Mesuré disque seul, `translate(640 400) scale(k)`, rayon local `r` (attendu : la géométrie en double) : r = 15,84
  et 20,5 sortent avec de l'encre EN TROP dès k = 100 (+400 à +700 px), ~1 % à k = 600, 1,3 % à k = 1000, la page
  NOIRE à k = 10⁵ ; r = 7,3, 12, 50,3, 158,4 et 1 584 restent justes à toutes ces échelles, et le même disque écrit
  en coordonnées de page (`scale(1)`, r = 15 840) aussi. Ce n'est donc pas la taille des nombres (B59) mais un
  défaut de Skia sur l'arc sous une échelle forte, selon le rayon local. B59 le ferme dès que le trait est recalé
  (le disque à cheval devient un polygone) ; RESTE ouvert pour un trait COURT dont toute l'étendue écrite tient sous
  16 cadres — une pastille de rayon 16 vue entre ×100 et ×1 280 n'est ni recalée ni fenêtrée, et sort en arc.
  Remède pressenti : écrire en polygone inscrit (0,01 unité de sortie, comme B58) tout disque dont `k · r` dépasse
  un cadre, quand la sortie connaît `polygone` — bit gardé à k = 1 pour tout rayon sous 1 280 px. Scripts de
  mesure : scratchpad de la tranche (`py/disque.mjs`, `py/bisect.mjs` : dans le vrai fichier noir de C1, UN seul
  disque, r = 15,84, noircit la page).
- [x] **B59 — SOLDÉE (2026-10-15, tranche `b59-origines`).** Le défaut était plus large que la dette ne le disait : à
  ×10⁶, aux deux positions du trait ajoutées au banc (il n'en essayait qu'une), Quartz, poppler et pdf.js peignaient
  FAUX eux aussi (bord déplacé de ~27 px, 10 à 18 % d'encre en trop), Chrome rendait la page entière noire.
  Remède en deux pièces, dans `vectoriel.ts` : (1) `recalerPresDuCadre` — l'origine locale d'un trait passe au point
  qui tombe au CENTRE du cadre (translation pure, plans de coupe de B58 décalés du même vecteur), seulement quand
  elle en est à plus de 16 cadres OU que le trait s'écrit à plus de 16 cadres d'elle (`k · (|x| + r)`, second
  critère demandé par la garde : une ancre dans la page n'empêche pas un disque de 10⁶ px de rayon) ; (2) la FENÊTRE qu'il pose (le cadre élargi de 5 % + 2 px, en repère local) :
  `emettreContour` y DÉCOUPE les disques et les quads qui la chevauchent (secteur du disque vu de la fenêtre,
  échantillonné à 0,01 unité de sortie, puis demi-plans) et SAUTE ceux qui en sortent. Le recalage seul ne
  suffisait pas : un disque de 1,2·10⁷ unités de rayon, même centré, noircissait encore une page dans Chrome.
  PREUVES : `banc:export-zoom` B et C à trois positions chacun, VERTS dans les 4 lecteurs (0,00 % de trous et
  d'excès), Chrome redevenu un lecteur comme les autres ; contre-preuves `sans-recalage` (le fichier d'avant :
  jusqu'à 4,16 % d'excès, pages noires à ×10⁶) et `sans-fenetre` (le recalage seul : 0,5 % d'excès, pages
  noires) tombent toutes les deux ; base 91968b8 : 9 KO sur ces cas. pdf.js (lu une fois, hors banc, pdfjs-dist
  4 installé au scratchpad) : 9/9 justes au patch, C2 et C3 faux à la base. Le second critère : `banc:export-zoom`
  H (en Node, l'ancre SUR le flanc, ×10⁴ à ×10⁶, trois positions, oracle = la géométrie en double) 36/36 lectures
  justes ; contre-preuve `ancre-seule` : 7/36 fausses, toutes Chrome (13 à 17 % d'excès à ×10⁴, page noire à
  ×10⁵) — un arc SVG de rayon local 15,84 sous `scale(k)` suffit, disque seul (voir B59-ter). AU BIT sous les deux
  seuils, le cas courant à k = 1 : 0 différence SVG, flux PDF et fichier PDF sur 2 592 cas (Node, base contre
  patch, k = 0,37, 1 et 10, trois ancres) ; à k = 1000, les 864 cas sont recalés (étendue > 16 cadres), octets
  changés, géométrie gardée. Hors du bit, l'écart du recalage, en double : 2·10⁻¹¹ px à k = 1,
  1,2·10⁻⁷ px à ×10⁶, 2,5·10⁻⁴ px à ×10⁹ ; et avec rotation, 0 désaccord sur 276 000 échantillons de page entre
  « avec » et « sans fenêtre ». Leçon n°216. RESTE : le devis, dette B59-bis ci-dessus ; l'arc de Chrome, B59-ter. Texte d'origine conservé
  ci-dessous.
- [x] ~~**B59 — LE SVG AU FOND DU ZOOM NE SE PEINT PAS FIDÈLEMENT DANS CHROME (2026-10-15, tranche `export-decimales`).**~~
  Un export « Vue actuelle » zoomé d'un trait dessiné à ×1 écrit `translate(-339219.94 16224.16) scale(1000)` à
  ×1000 (`-339860016.88 … scale(1000000)` à ×10⁶) pour des coordonnées LOCALES de quelques unités. Quartz (sips) et
  les deux lecteurs PDF le peignent juste ; Chrome (Skia, qui compose en float32) le rend de façon DÉTERMINISTE pour
  un fichier donné mais dépendante des nombres exacts : selon la position du trait, juste, 4 % d'encre en trop, ou
  la page entière noire (mesuré, trois rendus par fichier). Juste à ×10. Remède pressenti : REBASER l'origine locale
  de chaque trait près du cadre (`tx`, `ty` et les coordonnées décalées d'un même point), pour que les nombres écrits
  restent de la taille de la page. `banc:export-zoom` déclare ces cas NON JOUÉS (ni verts, ni rouges connus : une
  dette qui va et vient se dirait « soldée » à tort).

- [x] **B58 — SOLDÉE (2026-10-15, tranche `b58-coupe-export`, option A).** Cause, mesurée le 14/10 : l'écran
  TRANCHE les bouts des morceaux opaques découpés par un plan (`netCut`, passe 3 de `tessellateStroke`) ; l'export,
  qui ne voyait que la ligne centrale (`centerlineFor` → `emettreContour`), posait un disque ENTIER au bout de chaque
  morceau — l'encoche reculait d'un rayon de chaque côté et se REFERMAIT dès que le rayon du trait atteignait celui de
  la gomme (encoche de 31 px, rayon 19,7 : 100 % d'encre, PDF ET SVG, Quartz, poppler et Chrome). Remède : les
  décisions du tranchage vivent UNE fois dans `tessellate.ts` (`planDeCoupe`, `epsCoupe`, `fenetreFournie`,
  `laisseQuad`, `disqueDeBoutSaute`), appelées par `tessellateStroke` ET rendues par `centerlineFor` (`coupe`, même
  condition que l'écran : `netCut` et `capStart`/`capEnd === false`) ; `emettreContour` intersecte avec le demi-plan,
  DANS la fenêtre d'arc de l'écran, les disques et les quads qui le traversent — polygone convexe ∩ droite, sens de
  parcours gardé, primitive `polygone` en PDF et en SVG (disque inscrit à 0,01 unité de sortie). Le devis ne dit plus
  « bouts ARRONDIS » : c'était devenu faux. PREUVES : tessellation à l'écran IDENTIQUE AU BIT (empreinte SHA-256 des
  sommets, indices et étendue, base 8dcf52a contre patch) sur 2 916 cas — 1 992 synthétiques dont 1 494 morceaux
  coupés, 846 tranchés net, plans devinés / fournis / dégénérés / NaN, embout plat, fermé, baké, fenêtre, ancre,
  `vif` — et 924 issus de 308 traits RELEVÉS dans l'app (semis, gomme pixel, lame) ; 4 sabotages d'un helper
  détectés (eps, laisse des quads, fenêtre fournie, disque sauté). `banc:pdf-union` : encoche blanche dans les 4
  lecteurs (0 px d'encre sur 480 + 520 px de papier) à ×1 et ×10⁶, jonction de lame à 0 px d'écart, crochet qui
  repasse derrière son plan sans trou ; contre-preuves `sans-plan` (encoche refermée, 100 %) et `plan-infini`
  (l'option B : 14,2 % de trous sur le crochet). `banc:pdf-union-node` : un morceau TRANSLUCIDE coupé (que ni la
  lame ni la gomme ne fabriquent — mur n°4 — mais qu'un document ancien peut porter) sort au bit comme le trait
  entier (360/360), aucun bout opaque n'est encré là où l'écran montre du papier (0/338 témoins). `banc-gomme-
  bibliotheque` (M) PDF : encoche 221 → 0 px d'encre, les deux cas reclassés en invariants. RESTE, relevé et non
  traité : la DENT du raccord d'embout (quads tangents, A38b) que l'écran laisse derrière un plan FOURNI très oblique
  quand le dernier quad sort de sa laisse — l'export n'a pas de raccords (1 témoin sur 432, plan à 73°, sous-points
  à 60 px pour r = 17) ; le masque du pot de peinture (`remplissage/masque.ts`) garde ses bouts ronds (il ne reçoit
  pas `coupe`). Texte d'origine conservé ci-dessous.
- [x] ~~**B58 — LA GOMME PIXEL N'EFFACE PAS PROPREMENT AU PDF/SVG (2026-10-14, tranche « Gomme comme Procreate »).**~~
  Une gomme RONDE qui découpe (la bande disparaît, le trait est coupé en deux morceaux) donne au PDF une encoche
  qui CHANGE (≥ 30 % des pixels, la découpe arrive bien) mais qui reste ENCRÉE (rendu Quartz/sips) là où l'export
  PNG la montre blanche : les bouts des morceaux remplissent l'entaille. Préexistant sur la base, pour toute gomme
  ronde. Une bande GARDÉE (refus nommé : budget, épaisseur verrouillée, embout plat du Studio) sort non gommée par
  construction (`src/vectoriel.ts` 232-237, l'export l'annonce « Encre NON GOMMÉE »). Cas ⌛ de
  `banc-gomme-bibliotheque` (M) PDF ; enquête liée : constat « PDF en lentilles » (chantier `pdf-lentilles`,
  orientation des sous-chemins sous la règle non nulle) — même famille à confirmer.

- [x] **B54 — SOLDÉE (2026-09-02, campagne de finalisation bloc 2).** Remède (A) par
  reprise du chemin d'extraction : `Exporteur.capturerCanvas` (src/exporter.ts) alloue la
  RenderTexture de sortie et pose `depth = true` sur son RenderTarget avant le premier bind —
  API publique (`renderer.renderTarget.getRenderTarget()` + `RenderTarget.depth`), ni interne
  muté ni fork. Mesuré : cas B54 de `banc-uni-sous-loupe` passé de `export 0 px · ÉCRAN 109 px`
  à `export 103 px · ÉCRAN 109 px` (rapport 1,06) SANS réécrire le cas (le harnais a crié
  DETTE SOLDÉE, cas reclassé en invariant, rapport ∈ [0,5 ; 2]) ; J9 du pupitre = OK ;
  banc-export-teinte 7/7, banc-etage 44/44 (neutre bit-identique), banc-mur-f64 8/8,
  banc-vignettes 11/11 ; empreintes SHA-256 d'export identiques au bit avant/après sur
  ?seed=200 (vue z1, tout 1024) et ?seed=8000 (vue z1). PRIX : +16 o/px transitoires
  (depth24-stencil8 MSAA×4) → comptabilité 84 → ~108 o/px, ~1,3 Go au plafond de 12 Mpx ;
  `PLAFOND_PIXELS` GARDÉ à 12 Mpx (décision : 10 Mpx aurait refusé le preset 4096 en 3:2),
  à rejuger avec Reda sur sa machine. RESTE OUVERT, hors périmètre :
  src/layers.ts:1917 et :2054 (vignettes de calque) extraient sans profondeur — même classe.
  Texte d'origine conservé ci-dessous pour l'histoire.
- [x] ~~**B54 — L'EXPORT PNG N'APPLIQUE PAS LA PROFONDEUR~~ : il perd les traits
  du CHAMP quand un mesh individuel les recouvre. CE QUE REDA EXPORTE PEUT NE
  PAS ÊTRE CE QU'IL VOIT.** Mesuré (2026-08-22, fin du chantier B40) : même
  montage, `export 0 px · ÉCRAN 109 px` ; et l'A/B de deux traits superposés,
  celui du dessous forcé au plus proche, donne `export 104 → 104` (Δ 0,
  **la profondeur est IGNORÉE** : dessin dans l'ordre d'insertion) contre
  `écran 109 → 0` (Δ −109, **appliquée**). Le rendu vers texture de
  `exporter()` n'a pas de tampon de profondeur, ou ne l'utilise pas. **Ce
  n'est pas cosmétique** : c'est la fonctionnalité « Exporter » (vague 7), et
  toute image sortie d'une zone où un trait est passé sous loupe peut
  différer de l'écran. (Temps 3 de B40.)
  ✅ **CAUSE RACINE, LUE AU CODE DE PIXI (et non mesurée — dit comme tel)** :
  `RenderTarget` a un drapeau `depth` dont **le défaut est `false`**
  (`RenderTarget.mjs:135`) ; l'adaptateur WebGL n'attache un renderbuffer de
  profondeur **que si** `renderTarget.stencil || renderTarget.depth`
  (`GlRenderTargetAdaptor.mjs:130` et `:220`) ; et `generateTexture`, dont
  dépend tout `extract`, crée sa cible par `RenderTexture.create({width,
  height, resolution, antialias})` — **sans jamais passer `depth: true`**.
  **La cible d'extraction n'a donc AUCUN tampon de profondeur** : le
  `depthTest: true` déclaré sur les meshes ne peut rien faire, faute de
  buffer contre lequel tester. Cela explique EXACTEMENT le Δ 0 mesuré sur les
  treize valeurs de profondeur balayées. **Confirmation directe qui reste à
  faire** : lire `renderTarget.depth` sur la cible d'extraction pendant un
  export.
  **LES TROIS FAMILLES DE REMÈDES, CHIFFRÉES** :
  **(A) attacher un tampon de profondeur à la cible d'export** — répare la
  cause (l'export empile comme l'écran, PNG « vue » et « tout », vignettes si
  elles partagent le chemin). **Coût mémoire, et c'est le point dur** : un
  renderbuffer `depth24-stencil8` de la taille de l'image — ~4 Mo à
  1280×800, mais **~67 Mo sur un « tout le dessin » en 4096×4096, ×4 à la
  résolution ×2, sur le MacBook Air 8 Go qui est le PLANCHER de conception**.
  Transitoire, mais il s'ajoute au pic déjà surveillé. **Risque** : c'est un
  changement d'image pour TOUS les exports là où les deux ordres divergent —
  les références de bancs qui valident des pixels d'export peuvent bouger
  (`banc-export-teinte`, `banc-etage` et son neutre bit-identique dans quatre
  modes, `banc-mur-f64` et son sha `8524e5d4`) : **à mesurer AVANT, pas à
  découvrir après**. Second risque : le buffer doit être effacé entre passes.
  Question à lever d'abord : l'écriture de profondeur du chunk
  (`depthMask: true`) part-elle vers cette cible une fois le buffer présent ?
  **(B) forcer l'ordre d'insertion dans cette passe — ÉCARTÉE PAR LA MESURE,
  pas par une préférence** : le chunk et le mesh de loupe **ne sont pas
  frères** (chacun à deux niveaux d'un ancêtre commun, le champ à l'index 1
  et les meshes à l'index 2) — **aucun tri à l'intérieur d'un conteneur ne
  les entrelacera**. Il faudrait aplatir les deux conteneurs : une refonte de
  la hiérarchie de rendu, pas un tri. Et elle ne réparerait pas les cas où
  l'ordre VOULU n'est pas l'ordre de création (la gomme, bande `ERASE_Z`
  dessinée avant ; les translucides, bande `STREAM_Z` au-dessus de l'opaque).
  **(C) composer une scène d'export où aucun mesh individuel n'existe** —
  la voie que le PDF suggère (il est indemne PARCE QU'il part du document).
  Coût : une passe de rendu dédiée, aucun tampon de profondeur. **Point à
  vérifier AVANT de l'envisager, et c'est une mesure de dix minutes** : un
  trait passé sous loupe est **RETIRÉ du champ** — masquer les meshes ne
  suffirait donc pas, on perdrait le trait ANCIEN. L'A/B 1 a mesuré que
  masquer la loupe fait apparaître le trait FRAIS ; **ce que devient l'ANCIEN
  n'a pas été mesuré**, et c'est ce qui décide de la viabilité de (C).
  ═══ **LES DEUX RELEVÉS QUI CLÔTURENT L'ENQUÊTE (2026-08-22, fin)** ═══
  **1. CAUSE RACINE CONFIRMÉE AU NIVEAU GL — mesurée, plus lue.**
  `drawElements` intercepté sur le contexte WebGL2, cible + attachement +
  état effectif relevés à chaque draw :
  `FRAME D'ÉCRAN, 4 draws → CANEVAS · canevas par défaut · test=true` ;
  **`EXPORT, 4 draws → FBO · AUCUN attachement · test=true`** (×2) puis
  CANEVAS (×2). **Le FBO d'export n'a AUCUN attachement de profondeur, et le
  test y est pourtant ACTIVÉ : il n'a rien contre quoi tester.** Mesure
  indépendante de Pixi et de la lecture de son code. **Bonne nouvelle pour
  (A) : le reste de l'état GPU est déjà correct** (`depthTest` et `depthMask`
  bien posés sur les draws d'export) — il ne manque QUE le tampon.
  **2. (C) EST MORTE, par la mesure.** `DOCUMENT : sous loupe true · DANS LE
  CHAMP false · a un mesh true` ; conteneur des meshes masqué → **l'encre de
  l'ANCIEN passe de 15 884 px à 0** (Δ −15 884) pendant que le trait frais
  reste à 109 ; restauration revenue à 15 884. **Un trait passé sous loupe
  n'existe QUE dans son mesh individuel.** Une scène d'export sans meshes ne
  perdrait pas un détail : **elle perdrait la totalité de l'encre visible**.
  ⚠️ **(A) EST PLUS COÛTEUSE QU'ANNONCÉE — le drapeau n'est PAS atteignable
  par l'API publique** : `RenderTargetSystem` construit sa cible par
  `new RenderTarget({ colorTextures: [renderSurface] })` **sans jamais
  propager d'option `depth`**, quelles que soient les options passées à la
  `RenderTexture`. Deux voies réelles : (a) **muter l'interne** (poser
  `renderTarget.depth = true` avant le premier bind — l'adaptateur teste ce
  drapeau au bind) : marcherait probablement, au prix d'une **dépendance à un
  interne de Pixi, fragile à chaque mise à jour** ; (b) **reprendre le chemin
  d'extraction** dans `src/exporter.ts` (allouer la cible nous-mêmes, rendre
  dedans, extraire ensuite) : plus de code, pas d'interne.
  ➡️ **ÉTAT DE L'ARBITRAGE : (B) écartée par mesure, (C) morte par mesure,
  (A) seule à traiter la cause.** Son point dur n'est plus seulement la
  mémoire (~67 Mo sur un « tout le dessin » 4096², sur le plancher 8 Go) :
  c'est qu'elle passe par un interne de Pixi ou par une reprise du chemin
  d'extraction.
  🛑 **TRANCHE CORRECTIVE NON OUVERTE, ET C'EST UNE DÉCISION** : Reda dispose
  du **contournement PDF mesuré**, la cause est close et l'arbitrage mûr —
  ouvrir une passe de RENDU en fin de journée, sans gate ressenti, dans un
  chemin que personne n'a touché de la journée, serait exactement le « tant
  qu'on y est » que le protocole §1 interdit. **PREMIER PAS DE LA SESSION
  DÉDIÉE** : la troisième mesure, jouer les bancs d'export avec `depth: true`
  forcé, pour séparer AVANT le commit « l'image devient JUSTE » de « on a
  cassé quelque chose » (`banc-export-teinte`, `banc-etage` et son neutre
  bit-identique dans quatre modes, `banc-mur-f64` et son sha `8524e5d4`).
  ⚠️ **NOTE PRATIQUE POUR CE PREMIER PAS, qui épargnera une heure** : poser
  `depth: true` **n'est pas possible par l'API publique** (voir ci-dessus).
  Pour la MESURE — et pour elle seule — le plus court est de muter
  `renderTarget.depth` avant le premier bind, dans un banc JETABLE. C'est
  acceptable pour mesurer, **jamais pour du code livré** : le correctif devra
  choisir entre la dépendance à l'interne et la reprise du chemin
  d'extraction. Sonde déjà écrite et réutilisable : celle qui intercepte
  `drawElements` et sait dire si un draw a un attachement de profondeur
  (scratchpad `b56/`).
  ⚠️ **CE N'EST PAS UN ARTEFACT DE BANC, C'EST LA PORTE DE L'UTILISATEUR** :
  `__encre.exporter()` — la fonction que l'oracle appelle — **est celle du
  bouton « Exporter »**, et elle se termine par `stack.compose(cam)` puis
  `r.extract.canvas({ target: stage, … })` (`src/exporter.ts:586`). Nuance de
  méthode maintenue par l'auteur, et elle compte vu la journée : *le fait que
  ce soit la même fonction est LU au code, pas mesuré ; ce qui est MESURÉ,
  c'est que cette fonction rend une image où la profondeur n'agit pas, sur un
  montage où l'écran l'applique*. La formulation juste n'est donc pas « mon
  oracle était mauvais » mais **« l'oracle mesurait l'export, l'export a un
  vrai défaut, et je l'ai attribué au dessin »**.
  ✅ **LES TROIS VÉRIFICATIONS SONT FAITES** (chacune avec son témoin de
  divergence — deux traits superposés dont la profondeur décide, les deux
  comptes publiés côte à côte) :
  1. **EXPORT « TOUT LE DESSIN » : MÊME ANGLE MORT, portée produit
     MAXIMALE.** `export tout 242 → 242` (Δ 0, ignore la profondeur) contre
     `écran 109 → 0` (Δ −109). Le cadrage que Reda utilise pour sortir une
     image de son travail a exactement le même défaut que `cadre: 'vue'`.
  2. **PDF VECTORIEL : INDEMNE — MESURÉ, pas déduit.** Sur le montage de
     B54, document à UN seul trait rouge : `PNG export vue 0 px` · `ÉCRAN
     109 px` · **`PDF : 1 occurrence de rouge`**. **Le trait que le PNG perd
     est dans le PDF** : il ne connaît ni loupe ni mesh, il écrit des traits
     vectoriels dans l'ordre de création. ➡️ **CONTOURNEMENT UTILISABLE DÈS
     AUJOURD'HUI : si la zone contient une loupe (zoom profond), exporter en
     PDF plutôt qu'en PNG.**
     ✅ **LE POURQUOI, MESURÉ ET NON DÉDUIT** — le même `cadre:'tout'`
     produit dans DEUX régimes de rendu opposés sur le même document :
     `ÉTAT 1 loupe active (1 trait sous loupe, PNG vue 0 px — le défaut est
     là) → PDF 3640 octets · rouge ×1` ; `ÉTAT 2 aucune loupe (0 trait sous
     loupe) → PDF 3640 octets · rouge ×1` ; garde de prémisse : **les deux
     régimes diffèrent vraiment (1 contre 0)** ; **contenu décompressé
     IDENTIQUE**. **Le PDF ne change pas d'un octet quand le régime de rendu
     bascule : il ne regarde pas la SCÈNE, il part du DOCUMENT.**
     ⇒ **DEUX CONSÉQUENCES POUR LE REMÈDE** : tout correctif de B54 qui
     toucherait le chemin VECTORIEL serait au mauvais endroit ; et ce chemin
     est **la preuve qu'une sortie fidèle est possible SANS tampon de
     profondeur du tout**.
     ⚠️ Réserve d'honnêteté déclarée : le PNG de l'état 2 rend `0 px` lui
     aussi mais **pour une autre raison** (après six dézooms le trait est
     sous-pixel) ; la sonde ne sépare pas ces deux causes — **seule
     l'égalité des contenus PDF porte la conclusion**.
  3. **VIGNETTES DE GALERIE : MESURÉ PAR LE DOM (le chemin de
     l'utilisateur, sans API ajoutée) — ET LA MESURE EST INCONCLUANTE, ce
     qui est dit comme tel.** Faisabilité, qui est déjà un résultat :
     `?seed=` INTERDIT la mesure et le produit le dit lui-même (bouton
     `disabled`, « Galerie indisponible — mode banc (?seed=) », `docs 0`) ;
     sans seed, `docs 1` et une image `data:` dans le panneau. Garde de
     non-vacuité passée sur un document PETIT (vignette 396 px de rouge,
     256×6). Montage B54 : `PNG 0 px · ÉCRAN 109 px · VIGNETTE 0 px`.
     **Ce zéro ne prouve RIEN** : deux explications concurrentes rendent le
     même résultat et le montage ne les sépare pas — (a) un recouvrement
     parfaitement LÉGITIME (le trait d'encre du montage occupe la même
     place du monde que le rouge de la garde, et il est plus récent : zéro
     rouge est alors la bonne réponse) ; (b) un effet d'ÉCHELLE structurel
     (la vignette cadre TOUT le document dans 256 px, et le trait frais,
     tracé à un zoom 10^6 fois plus fin, y est sous-pixel **quoi qu'il
     arrive**, même avec une profondeur parfaite — le piège exact qui avait
     produit un faux zéro sur le cadre « tout le dessin » une heure plus
     tôt ; la garde, posée sur un document PETIT, ne pouvait pas l'attraper
     sur un document PROFOND).
     ➡️ **CONSÉQUENCE DE FOND, qui vaut mieux que la mesure elle-même : une
     VIGNETTE NE PEUT PAS RENDRE COMPTE D'UN DESSIN PROFOND**, parce que
     l'échelle du cadrage domine tout le reste. La question « la vignette
     perd-elle le trait à cause de l'angle mort ? » n'est probablement pas
     DÉCIDABLE au zoom profond.
     **LE MONTAGE QUI TRANCHERAIT** (non fait, et c'est un arbitrage) : deux
     traits au MÊME zoom, superposés, profondeur du dessous forcée, vignette
     régénérée. Point dur : la régénération se déclenche au repos caméra ou
     à l'autosave, qu'une écriture directe dans le buffer ne provoque pas —
     il faudrait un moyen de la forcer, **donc une API produit ajoutée pour
     un banc. REFUSÉ** : le gain est incertain (voir la conséquence de fond)
     et Reda dispose déjà du contournement PDF. **Reste en dette.**
  ⚠️ **CINQ DÉFAUTS D'INSTRUMENT SUR CES TROIS MESURES, tous corrigés avant
  livraison, aucun visible dans la sortie, QUATRE auraient produit un FAUX
  DÉFAUT** : (a) `pdfOctets` rend `{octets, b64}` et non un `Uint8Array` —
  enveloppé dans `new Uint8Array(o)` il donnait un tableau vide, et la sonde
  annonçait « pdfOctets indisponible » : **un refus d'instrument qui se
  lisait comme une fonctionnalité absente** ; (b) échantillonnage à 1 pixel
  sur 5 sur le cadre « tout » — un trait de 6 px écran n'y fait qu'un ou
  deux pixels, le balayage le manquait ; (c) montage à 2e5 de l'encre
  existante : le cadre « tout » cadrait 200 000 unités dans 1024 px, les
  traits devenaient sous-pixels et passaient sous le seuil de teinte (c'est
  **la garde de non-vacuité** qui l'a dit) ; (d) **la garde elle-même était
  mal conçue** — elle comptait l'encre du trait du DESSOUS pour prouver que
  l'image contenait le montage, or il est *caché* par celui du dessus : `0`
  y est la BONNE valeur, la garde juste est « le ROUGE est là » ; (e) la
  première mesure PDF rendait la POSITION de la première occurrence de rouge
  sur un document qui en contenait deux — corrigée en COMPTANT les
  occurrences et en les rapportant au nombre de traits rouges du document.
  **(e) est la leçon 135 rejouée sur un autre matériau : une position n'est
  pas une identité.**

- [ ] **B55 — ⚠️ L'AMPLEUR EST À MESURER : LA DOCTRINE DE VALIDATION DU
  PROJET REPOSE SUR L'EXPORT (n°121), QUI N'APPLIQUE PAS LA PROFONDEUR.**
  La leçon n°121 impose *« toute mesure de pixels du DOCUMENT passe par
  l'export, jamais par l'écran »* — parce que l'écran superpose curseurs, HUD
  et sélections. Cette règle a fondé des dizaines de mesures. **Si l'export
  n'applique pas la profondeur (B54), alors tout banc qui a validé un ORDRE
  ou un RECOUVREMENT par `exporter()` a mesuré une cible qui empile autrement
  que l'écran de Reda.** Candidats nommés par le dépôt lui-même : la trilogie
  des bugs translucides (leçons 40, 41, 42), le protocole undo→blanc→redo,
  les croisements de traits, `banc-gomme-ordre`, `banc-visee-calques`, et
  tout ce qui a validé un ordre de dessin. **À MESURER AVANT TOUT REMÈDE de
  B54** : combien de bancs mesurent un ordre/recouvrement par export, et
  l'écart écran/export existe-t-il pour eux ?
  ✅ **PREMIÈRE MESURE FAITE, ET ELLE BORNE LARGEMENT LE PROBLÈME** : SEIZE
  bancs appellent `exportPixel`/`exporter` comme oracle (`zoom-profond` 4,
  `loupe-noeud` 4, `profondeur-sans-borne` 4, `coupe-biais` 5,
  `export-teinte` 3, `etage` 3, `brosses`, `persistance-profonde`,
  `naissance-profonde`, `rotation-selection`, `vignettes` 2 chacun,
  `budget-aretes`, `mur-f64`, `plan-lame`, `gomme-destructive`,
  `uni-sous-loupe` 1 chacun) — **MAIS « seize bancs sont faux » serait FAUX,
  et ce chiffre ne doit pas circuler seul**. L'artefact ne peut mordre que là
  où la profondeur devait départager **deux structures qui se recouvrent** :
  un mesh individuel (loupe, arête, trait monté à la demande) par-dessus du
  contenu de chunk. Dans le cas ORDINAIRE, tout le visible est dans le champ,
  où **l'ordre d'insertion EST l'ordre de création (invariant n°40)** — un
  rendu sans profondeur y donne exactement le même résultat. **C'est
  précisément pour cela que l'artefact a survécu si longtemps sans être
  vu.** Les bancs exposés sont donc ceux qui MÊLENT les deux régimes (la
  famille zoom profond au premier chef) ; les bancs à zoom ordinaire ne
  peuvent pas le rencontrer. **La doctrine de validation du projet n'est donc
  pas ruinée — elle a un angle mort nommé.** (Temps 3 de B40.)
  ✅ **MESURE D'AMPLEUR FAITE (deux rejeux bit-identiques) — DEUX RÉPONSES,
  ET ELLES NE VONT PAS DANS LE MÊME SENS.**
  ⚠️ **D'ABORD, LE DÉPÔT CROYAIT AVOIR DEUX PORTES : C'EST LA MÊME.**
  `banc-export-teinte` l'écrit noir sur blanc — « l'IMAGE, par `exportPixel` ;
  l'ÉCRAN, par `pick` » — or `exporter` fait
  `r.extract.canvas({ target: hote.stage })` et `pick` fait
  `app.renderer.extract.pixels({ target: app.stage })` : **aucune des deux
  n'est l'écran**. **Le dépôt n'avait AUCUN oracle d'écran** avant celui écrit
  pour ce chantier.
  Les trois instruments côte à côte :
  | montage | export | pick | ÉCRAN |
  |---|---|---|---|
  | contrôle — deux traits opaques superposés, tout au champ | 104 | 109 | 109 |
  | profondeur contrariée — le dessous forcé au plus proche | 104 | 109 | **0** |
  | Δ | **0** | **0** | **−109** |
  | champ + mesh de loupe (le montage B54) | 0 | 0 | **109** |
  **BONNE NOUVELLE — LE PÉRIMÈTRE EST ÉTROIT** : sur un empilement ordinaire,
  les trois portes COÏNCIDENT. La n°121 tient partout où l'ordre d'insertion
  suit l'ordre de création, c'est-à-dire partout où l'invariant n°40 est
  respecté — ce que la recuisson garantit. **La trilogie 40/41/42 n'est PAS
  invalidée dans ses résultats : ce qu'elle a mesuré était juste.**
  **MAUVAISE NOUVELLE — LE FILET N'EXISTE PAS** : `pick` ne bouge pas plus
  que l'export quand la profondeur devrait décider (Δ 0 des deux côtés). Donc
  **aucun banc du dépôt ne peut détecter une violation de l'ordre que la
  profondeur RATTRAPE** — or c'est exactement la fenêtre que la n°40 décrit
  (plages d'ids entrelacées entre chunks, AVANT recuisson, où le depth est le
  seul filet). Pendant cette fenêtre, l'export montre autre chose que l'écran
  et rien ne le verrait.
  ➡️ **Formulé net : les validations passées restent VALIDES ; c'est la
  capacité à détecter une RÉGRESSION FUTURE qui manque.** L'oracle d'écran
  écrit pour ce chantier (`banc-uni-sous-loupe`, avec sa garde de
  non-vacuité posée là où les deux cibles DOIVENT coïncider — zoom 1, rien
  qui recouvre : export 104 · écran 109 · rapport 1,05) est le premier du
  dépôt : **à réutiliser partout où un banc valide un ORDRE.**

- [ ] **B53 — UNE PRÉMISSE FAUSSE DOIT DIRE CE QU'ELLE EMPORTE.** Un banc
  peut sauter des cas sans que rien ne le dise : `banc-etage` a rendu **39
  cas dans un run et 44 dans l'autre LE MÊME JOUR**
  (`run-espaces-AVANT.txt` : 38 OK · 1 KO ; `run-espaces-APRES.txt` :
  44 OK · 0 KO), cinq cas comparatifs au témoin sautés EN SILENCE par un
  chemin à espaces (n°128). Sa prémisse rougissait bien, mais **ce rouge
  s'est normalisé en « 38 OK · 1 KO » pendant des semaines** : personne ne
  savait qu'il coûtait cinq cas. **Aucun compteur de non-joués n'attrape
  ça** — pas même l'API `nonJoue` livrée avec B54, qui est DÉCLARATIVE : le
  banc ne savait pas qu'il sautait quelque chose. Ce qui manque n'est pas
  « combien de non-joués » mais « **cette prémisse fausse a coûté 5 cas** »,
  c'est-à-dire un TOTAL ATTENDU connu AVANT le run. C'est un changement de
  contrat pour les auteurs de bancs (déclarer son catalogue), pas une ligne
  de harnais : **à prendre comme sujet principal, jamais en queue d'une
  autre passe**. C'est elle, et non le compteur, qui fermerait la n°124.
  (Mesure des non-joués, 2026-08-22.)

- [ ] **B52 — AUCUN BANC DU DÉPÔT N'EXERCE LE ROUTAGE DE `ChunkField.add`
  COMME SUJET.** Constat fait en cherchant le filet contre lequel mesurer une
  tranche de routage (B40, Temps 1) : sur les 39 bancs, le mot « chunk »
  n'apparaît hors de `banc-uni-sous-loupe` que sous forme de RÉCUSATION —
  « aucun compte de meshes, aucun chunk (leçon n°48) » dans
  `banc-gomme-ordre`, `banc-visee-calques`, `banc-gestes-interrompus`. **La
  doctrine est juste** : un banc doit prouver le DOCUMENT, pas une structure
  de rendu. Elle laisse cependant sans filet précisément la structure qu'une
  tranche de routage couperait.
  ⚠️ **PIÈGE DE NOM À NE PAS REFAIRE** : `banc:t3` n'est PAS un banc de
  chunks malgré son nom — c'est la coupe transverse du lasso (tranche T3 du
  chantier découpe). Il reste vert quoi qu'on fasse au routage : le citer
  comme garde-fou donnerait un vert qui ne prouve rien.
  COUVERTURE INDIRECTE EXISTANTE, par sensibilité décroissante :
  `banc:zoom-profond` (seul à lire l'ancrage réel dans le champ de chunks) ;
  `banc:etage` (neutre bit-identique dans les quatre modes — un chunk de plus
  déplace l'image) ; `banc:naissance-profonde`, `banc:profondeur`,
  `banc:persistance-profonde` (toute l'encre hors racine passe par `add`) ;
  `banc:loupe-noeud`, `banc:budget-aretes`, `banc:mur-f64` (leurs compteurs
  dépendent de ce qui est entré au champ) ; `banc:lame-morceaux` (attend la
  traîne de cuisson). Ils tomberaient peut-être — **sans dire pourquoi**.
  CE QU'IL FAUDRAIT MESURER, le jour où on le fera : (a) les plages d'ids par
  chunk restent CONTIGUËS et ordonnées (invariant n°40, celui qu'un remède de
  routage menace le plus directement) ; (b) le COMPTE de chunks du montage,
  relevé comme grandeur de référence AVANT (si un remède ouvre un chunk par
  échelle, c'est ce chiffre qui dira le coût) ; (c) la stabilité après
  convergence + un trait de plus (invariant n°33, le livelock masqué par le
  budget de temps).
  ⚠️ **NON FAIT VOLONTAIREMENT, ET LA RAISON COMPTE** : ces trois grandeurs
  ont été demandées puis RETIRÉES du Temps 1 de B40 parce que la tranche
  qu'elles devaient protéger a été ANNULÉE (la cause n'était pas le routage).
  Écrire un filet pour un remède qui n'aura pas lieu, c'est le « tant qu'on y
  est » du protocole §1. **DÉCLENCHEUR : la première tranche qui touche à
  `add` ou au choix du chunk d'accueil.** (B40 Temps 1, lecture des 39
  en-têtes. Rangée ici, au § hors chantier, parce qu'elle porte sur le corpus
  de bancs et non sur le zoom profond.)

- [ ] **F1 — Compteur `onChange`** pour rendre observables les 3 portes
  d'opacité (rapport fix-bancs-brosses § 6.1).
- [ ] **F2 — brushstudio.ts:543 cite un banc `banc-3d` qui n'a jamais
  existé** ; le chevauchement d'un triangle entre lots n'est gardé par aucun
  cas. Décision de couverture à prendre.
- [ ] **F3 — La pression s'écrit au `pagehide` depuis le popover** (un crash
  la perdrait) ; ses cousins écrivent immédiatement. (fix-brosses-src.)
- [ ] **F4 — `setGrain` borne sans quantifier** sur la grille de pas — les
  deux vérités pour un réglage. (fix-brosses-src.)
- [ ] **F5 — `banc-gestes-interrompus.mjs:340`** sélectionne par préfixe de
  `title` — unique aujourd'hui, fragile. (fix-bancs-brosses.)
- [ ] **F6 — Ligne `mountStroke`** : invariant + témoin `vides`, toujours SANS
  couverture de banc (dette nommée depuis T3-clip).
