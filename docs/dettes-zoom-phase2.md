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

- [ ] **A2 — `camera.table.vider()` laisse `camera.node` (et son mémo)
  pointer dans le vide.** Les deux chargements de document (disque et `.encre`)
  vident puis rechargent la table sans toucher `camera.node`. Caméra descendue,
  elle resterait pointée sur un nœud disparu : `composer` sortirait sans rien
  composer et rendrait la pose LOCALE en la présentant comme une pose de racine
  — fausse d'un facteur 2^(32·profondeur), silencieusement. Élargissement
  (garde T3) : le mémo de profondeur est clé sur `node` et suppose « la
  profondeur d'un nœud ne change jamais » — faux dès que la table est
  RECHARGÉE sous les mêmes ids. Sans conséquence aujourd'hui (tous les
  chemins de chargement finissent par les setters → `racine()` → node = 0),
  et T3 a ALLONGÉ la fenêtre côté `.encre` (vider() remonté avant la boucle
  des traits — vérifié : rien n'y lit une pose composée). À solder : remise
  explicite de `node` + mémo dans `vider()`, ou `camera.racine()` en tête des
  deux chargements. (t2b2-t3, élargi par sa garde.)

- [ ] **A3 — Le rite de rebasage décale les ancres de loupe mais PAS leur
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
  Inatteignable aujourd'hui. Harmoniser sur le jumeau. (T3, garde G4.)
- [ ] **B11 — `recentrer` réécrit un repère depuis une pose de RACINE sans
  toucher `r.nd`** (reperes.ts:405) : un repère profond recentré deviendrait
  une pose de racine étiquetée d'un étage — exactement ce que `poseDuRepere`
  empêche. À solder avec « poser un repère DANS son étage » (delete r.nd, ou
  r.nd = p.nd). (T3, garde G5 — dette D4bis.)
- [ ] **B12 — Un champ dont le nœud devient injoignable PENDANT une recuisson
  garde son job ouvert** (chunks fresh alloués) jusqu'au retour du nœud.
  Borné, non fatal, inatteignable aujourd'hui. (T3, garde G9.)

## B'. DETTES OUVERTES PAR LA LEVÉE (T2b-2/T4) — atteignables MAINTENANT

- [ ] **B13 — LES INSTRUMENTS DE SÉLECTION PROJETTENT EN RACINE, et c'est
  VISIBLE.** `drawSelectionBox` (main.ts:13611) et `handlePositions`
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
- [ ] **B14 — Un export SORT la caméra de son étage.** `exporter.ts` restaure sa
  pose par les six SETTERS, qui appellent `racine()` : la caméra remonte, puis la
  bascule d'après la fait redescendre — et la pose locale reconvertie a perdu de
  la précision (mesuré : ~3 px d'écart à 5·10¹⁰, l'ulp de l'origine du nœud
  ramenée à l'écran, §6.2-3 « on ne convertit jamais vers le bas »). Le rendu
  s'en remet (`stack.layout` tourne à chaque frame, mesuré), l'encre ne bouge
  pas — mais la VUE saute d'un pixel ou trois après un export. À solder en
  sauvegardant/restaurant `node` + la pose LOCALE, pas la pose composée.
- [ ] **B15 — La loupe de la phase 1 vit en unités de RACINE.** `ancreGrille`,
  `optionsEcran` et l'ancre rangée dans `ancresLoupe` sont dérivées de
  `camera.x`/`camera.zoom`. C'est cohérent aujourd'hui parce qu'un trait
  PROFOND ne prend plus de loupe (son `A` local est celui de l'écran, cf. le
  correctif d'`aChamp`) et qu'un trait de RACINE en prend une dans son propre
  repère. La combinaison mixte — un trait profond assez loin de la caméra dans
  SON nœud pour dépasser `A_HAUT` — deviendra atteignable dès que la profondeur
  dépassera Δ = 1 (T4 du plan). À solder avec 2b.
- [ ] **B16 — L'APERÇU DE DÉCOUPE est posé par la RACINE : découper un trait
  profond le ferait DISPARAÎTRE.** `layoutPreviewOf` (main.ts) écrit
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

## F. DIVERS HORS CHANTIER (hérités de la session d'audit)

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
