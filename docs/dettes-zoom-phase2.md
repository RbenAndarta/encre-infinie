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

## B. DETTES-T4 (inatteignables tant que la naissance est épinglée à zéro —
## à solder dans la tranche de levée, marquées ⚠️ DETTE-T4 au code)

- [ ] **B1 — Le return de refus d'`endStroke`** (main.ts:15076) est APRÈS
  `drawing = false` et AVANT tout le nettoyage de fin de geste : emprunté à la
  levée, le ruban vif resterait affiché et `livePoints` contaminerait le trait
  suivant. À la levée : sauter au nettoyage, jamais sortir. (T1, garde.)
- [ ] **B2 — `startXform`** (main.ts:12507) : `xforming`/`xHandle`/`xStartBox`
  posés avant le refus — un geste armé sans matrice. (T1, garde.)
- [ ] **B3 — pointermove du drag** (main.ts:14529) : `moveLast*` non mis à
  jour sur refus — si la sélection redevenait homogène en cours de geste, le
  delta accumulé s'appliquerait d'un coup. (T1, garde.)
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

## C. DETTES DE MESURE (rien à coder — à jouer quand le régime existe)

- [ ] **C1 — Coût de `poserVue` par candidat en régime descendu** : caméra
  descendue + traits à la racine → une allocation de `chaine()` par candidat
  (≤ 20 000 par relâché, profondeur bornée à 1 par SEUIL_EXACT). Du même ordre
  que le `bakeRadius` déjà payé, et c'est un relâché, pas une frame — mais NON
  MESURÉ. (T2.)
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
