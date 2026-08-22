# Verdict garde-v2-src (2026-08-22) — diff « plan-t4 v2 » NON committé

**RAS BLOQUANT — le diff peut se committer.** Les 3 corrections du verdict src
et les 2 bloquants du verdict banc sont FAITS et JUSTES au code ; le chemin
chaud est propre sur le delta v2−v1 ; l'empreinte working tree == patch gelé
au bit ; tsc exit 0 (rejoué par la garde). Six mineurs ci-dessous, aucun ne
touche une décision de code — deux demandent une ligne avant ARCHIVES.

Méthode : delta v2−v1 isolé par application du patch v1 archivé
(docs/archives-campagnes/chantier-zoom-t2b2/plan-t4-NON-COMMITTE.patch) sur un
3e51f7d vierge, puis diff contre le working tree. Le delta net : src/main.ts,
src/camera.ts, bancs/harnais.mjs, banc-naissance-profonde.mjs (en-tête seul),
banc-profondeur-sans-borne.mjs, les 2 docs. etage/exact/exporter.ts,
banc-clamp-zoom.mjs, package.json : BIT-IDENTIQUES à la v1 déjà gardée.

## A. Les 3 corrections src — vérifiées VRAIES au code

1. **Prose RATIO_MAX — FAITE.** main.ts:5040-5054 : MAX_ZOOM décrite RETIRÉE,
   `butée = RATIO_MAX × maxDrawZoom` écrêtée au domaine, 10^23 atteignable,
   banc:clamp-zoom assert (véridique : C1b l'a fait rougir sur l'arbre nu).
   docs/dossier-de-gate-global.md § 5.2 : les 2 passages réécrits en italique
   daté T4 ; le SENS des questions à Reda est intact (« ×10^11 est un FAIT »
   reste le fait annoncé — vrai post-T4 sur son document ; la chronique de
   l'errata est gardée, « relevé le 2026-08-21, soldé par T4 le même jour »).
2. **Garde de domaine sur le PRODUIT — FAIT.** main.ts:5155-5158 :
   `p = RATIO_MAX * maxDrawZoomDoc ; plafondZoom = isFinite(p) ? p : MAX_VALUE`
   — la finitude est testée sur le PRODUIT final ; unités homogènes (les deux
   membres sont des zooms de RACINE : recalculerPlafondZoom:5169 et
   addStroke:15467 composent tous deux par `drawZoomRacine`) ; NaN couvert par
   isFinite. **Aucun chemin ne pose plus Infinity** : les 2 seuls écrivains de
   plafondZoom sont l'init d'usine (camera.ts:945, écrasée à l'évaluation du
   module par `majPlafondZoom()` top-level, main.ts:5188 — jamais observable)
   et le garde lui-même ; les 2 écrivains de maxDrawZoomDoc rappellent
   majPlafondZoom. Le banc a montré le rouge chirurgical (S-produit, 1 KO).
3. **Toast du mur de domaine — FAIT.** camera.ts:754 : `buteeDomaine` monté au
   SEUL chemin de refus de domaine (basculer:739-755, unique au grep) ;
   démonté par CHAQUE zoomAt (:1018) ; lu par la seule annonce
   (main.ts:17449-17453). La grandeur formatée est LA bonne sur chaque
   chemin : mur du f64 → `camera.tzoom` (zoom TOTAL composé, getter :339 —
   fini au mur : _tz clampé ZOOM_PLAFOND_ETAGE = ZOOM_HAUT×(1−ε), soit un ulp
   sous MAX_VALUE à l'étage 31) ; plafond document → buteeEffective, SA
   grandeur. buteeEffective n'est plus jamais formatée pour le mur du f64.

## B. Les mineurs src 4-5-6 — vérifiés

4. **areteMarge — FAIT.** main.ts:1583-1590 : la sonde (marge/nx/ny) s'écrit
   sur les TROIS réponses non-null ; `null` (chaîne introuvable) → GEO_VIDE
   sans toucher la sonde — rien n'a été mesuré, distinction argumentée juste
   (n°51). UN seul écrivain au grep ; compteurs bit-inchangés (null
   n'incrémentait déjà pas areteVides en v1).
5. **ancreGrilleNoeud — FAIT.** Garde `node === 0` → ANCRE_NOEUD_RACINE
   (objet de module, déclaré AVANT sa lectrice, n°11). L'allocation par frame
   à la racine a réellement disparu ; UN seul appelant (main.ts:3488).
   L'affirmation « pNoeud jamais lu à la racine » est PROUVÉE : les 3
   lecteurs (3619, 3729, 3735) sont tous sous `vueExigeExact`, qui ne peut
   pas être vrai à camera.node === 0 — poserVue(0) est l'identité qui pose
   `vueExigeExact = false` (camera.ts:520), et `chaine(0, nd≠0)` est nulle
   (la racine n'a pas d'ancêtres) → poserVue false → trait sauté. L'effet de
   bord poserVue sauté n'a pas de lecteur (invariant « capturés en locales,
   chacun repose la sienne », main.ts:3528).
6. **Étendue d'arête — FAIT (documenter).** Le commentaire est sur la branche
   annoncée (la branche arête d'etendueEcran, main.ts:3260) ; l'unique
   appelant (3594) n'alimente que la sonde pireEtendue → « aucune décision ne
   lit cette branche » est vrai. retessVisible : 0,3 en log (×1,35) — la
   prose dit « ±30 % », paraphrase (mineur n°5 ci-dessous).

## C. Le harnais — le 4e état est SAIN

- `{dette:'Bxx'}` + verdict false → `rougeConnu++`, ligne ⌛, HORS `ko` ;
  `vert` non affecté → exit 0 quand seuls des rouges connus restent
  (harnais:201 `vert = ko===0 && cpRatee===0 && !sansCP && detteSoldee===0` ;
  :233 `exitCode = vert ? 0 : 1`). Vérifié en vrai : pb-sain exit 0.
- Cas marqué qui PASSE → `detteSoldee++`, ligne ‼ « DETTE SOLDÉE (Bxx) —
  reclasser ce cas » + ligne de pied dédiée, `vert = false` → **exit 1**.
  Vérifié en vrai sous S-MAX (les 2 B20 crient, exit 1).
- **Pas d'héritage d'état (n°102)** : l'option est lue PAR APPEL (`o = {}`
  défaut, chemin ordinaire pris dès `o.dette` falsy) ; les compteurs sont en
  fermeture de `journal()` (un par banc). Un cas non marqué ne peut pas
  hériter.
- Les 2 cas B20 du banc (577, 605) : titres réalignés n°109 (le titre DIT la
  propriété que l'assertion vérifie), cause mesurée à côté du symptôme,
  retour de `cas()` non utilisé en contrôle de flux.
- Option absente → sortie identique au caractère (pied + `''`, champs de
  retour additifs) — corroboré par les shas nr bit-identiques v1↔v2.

## D. Chemin chaud sur le delta v2−v1 — RAS

- Aucun handler pointer touché ; aucune allocation ajoutée, UNE retirée
  (racine) ; aucun DOM nouveau (le toast existait, seule la chaîne choisie
  change, branche latchée par buteeAnnoncee) ; aucune tessellation nouvelle.
- geoArete : 3 stores scalaires déplacés avant le test d'état (3 stores de
  plus dans le cas « vide », par évaluation d'arête en régime exact — hors
  pointermove, négligeable).
- majPlafondZoom : 1 mul + 1 isFinite par TRAIT CRÉÉ (pas par frame) ;
  l'écrêtage est idempotent et ne ré-arme rien (maxDrawZoomDoc est monotone
  croissant, le recalcul repose la même valeur → même plafond, pas de
  battement).
- buteeDomaine : 1 store booléen par zoomAt (wheel) + 1 par refus de bascule
  (≤ 1/frame). Cycle de vie complet : monté basculer / démonté zoomAt / lu
  annonce ; pas un état de geste (ne bloque rien, choisit un texte) ; aucune
  branche de montage/démontage/cuisson ne le lit. Le réarmement du latch
  (tzoom < buteeEffective/2) passe par un dézoom = zoomAt = drapeau retombé :
  cohérent, pas de libellé fantôme durable.
- Écouteurs wheel/touch : non touchés.

## E. Empreinte et construction

- `git diff HEAD` du working tree == `plan-t4-v2.patch` gelé **AU BIT**
  (sha256 `50e49851…` des deux côtés). `npx tsc --noEmit` exit 0 (rejoué).
- La chaîne des gels est prouvée saine : provisoire `ac8454ff…` (bloc de
  mesures) → `e1d4a918…` (+ B23/B24) → `50e49851…` (+ amendement B19) ; le
  delta ac8454ff→50e49851 est confiné à UNE hunk de
  docs/dettes-zoom-phase2.md (vérifié ligne à ligne : B23 + B24 + amendement
  B19, rien d'autre). → MINEUR 1 : le manifeste n'est pas regelé.

## F. Registre B23/B24 vs rapport-debug-insitu — EXACT

- **B23** : formule `~16·écran·2^52/(3·|coord|) ≈ 6e17 pour ~50 unités` = la
  formule de l'insitu § 2 au symbole près (recalculée : 16·1422·2^52/150 ≈
  6,8e17 ✓) ; 2⁻⁴⁷ ✓ ; t158/nd 0/drawZoom 1e-9/coord ~50 ✓ ; casse ×10^9,1
  (Reda) / ×10^9,13 (in-situ) ✓ ; fenêtre morte 10^9,1→10^14,5 ✓ ; encre
  revenue 10^14,95, sommets ~0,06 (insitu −0,059), scale = zoom local ✓ ;
  sondes 8e-6→6e-4 px, « 1/24 active » ✓. Rien d'inventé.
- **B24** : la citation `camera.ts:542` est exacte AU CARACTÈRE (vérifiée sur
  le fichier : `vueExigeExact = this._z > 2 ** (SEUIL_EXACT - ETAGE_E *
  ch.length)`) ; bascule à 2¹⁶ pile (Δ=1) ✓ ; log₂ zoomₐ = 60 > 48 ✓ ; la
  prose visée existe (main.ts:3599 « LE RÉGIME SE LIT SUR log₂ zoomₐ » — le
  « ~3577 » du registre est le début du bloc, approximation au tilde).
- **Amendement B19** : conforme au § 6.b du rapport (0 px|KO nu-v1 ↔
  4246 px|OK nu-v2, même src, course de repaint, famille n°41/54).

## MINEURS (aucun bloquant ; 1 et 2 avant ARCHIVES)

1. **Manifeste périmé d'un gel** : `plan-t4-v2.SHAS.txt` (et rapport § 11)
   annoncent le patch à `e1d4a918…` alors que le patch final (post-amendement
   B19) rend `50e49851…`. Une ligne à regénérer AVANT archives — sinon le
   prochain vérificateur voit un mismatch sur LE patch de la campagne
   (famille n°127).
2. **La « dette de sonde » n'a pas d'entrée propre au registre** (consigne
   insitu § 5 « nomme la dette de sonde ») : elle est décrite DANS le corps
   de B23 et au rapport § 9 1bis (« aire nulle + réponse non-vide devrait
   crier »), mais sans case à cocher dédiée (B25 ?). Si le lead veut la
   tracer comme les autres, 3 lignes de docs.
3. **Cas C5 : « 30/30 dans la bande » est une chaîne FIXE** — le dénombrement
   des 30 relevés n'est pas compté (si des appels `noterBande` disparaissaient,
   le cas resterait vert en annonçant 30/30). L'assertion de fond (aucun
   relevé hors bande) reste valide et S1 la fait rougir ; c'est le TEXTE qui
   prétend un compte non mesuré (famille « l'empreinte qui annonce ses
   cellules »). Durcissement : un compteur total, `${total−hors}/${total}`.
4. **Prose n°116 résiduelle PRÉEXISTANTE** (à 3e51f7d, pas des fautes du
   patch) : camera.ts:139 (« zoomAt (plafondZoom, MAX_ZOOM) » — déclarée au
   rapport § 9.4) ET camera.ts:941-943 (« un document sans encre ne bute que
   sur MAX_ZOOM » — NON déclarée ; doublement périmée : MAX_ZOOM n'existe
   plus et le plafond vaut 1e11 dès l'init). Sites frères de l'imprécision
   B24, pour la tranche du remède : main.ts:1734 et :21029 (mêmes « log₂
   zoomₐ » à réécrire avec B24, en plus des 2 que le registre cite).
5. **« ±30 % »** (commentaire etendueEcran + rapport § 1.6) : le déclencheur
   réel est 0,3 en log, soit ×1,35 — arrondi de prose, aucune décision.
6. **Observation (pas un défaut)** : l'unique scénario où le mur du f64 est
   approchable par le GESTE (plafond écrêté MAX_VALUE, encre d'étage ~30)
   fait sortir le toast « Zoom maximal atteint pour ce dessin (×~10^308) »
   plutôt que celui du domaine : borneLocale(MAX_VALUE) < ZOOM_HAUT à
   l'étage 31, le clamp de zoomAt arrête la cible AVANT le refus de basculer
   → buteeDomaine ne monte pas. La VALEUR affichée reste vraie (c'est bien là
   qu'on bute) — l'esprit du correctif n°3 est tenu ; seul le libellé « pour
   ce dessin » serait discutable. Le refus de domaine (et son toast) reste
   exerçable par pose directe (restauration, rejeu, bancs). À garder pour la
   tranche du banc > 10^308 (T5-T6).
