# Debug IN-SITU du bug de Reda — « le fond apparaît dans l'encre noire » : MÉCANISME TROUVÉ

> Lead (Fable), 2026-08-22, sur AUTORISATION EXPLICITE de Reda (« tu peux utiliser
> mon travail pour bosser dessus, zoomer et dézoomer pour debug directement depuis
> ce canvas »). Instrument : Claude in Chrome, onglet NEUF sur localhost:5173
> (le serveur de Reda sert le document — IndexedDB partagée — sans toucher à SON
> onglet). Lecture seule sur le document : zoom/dézoom uniquement, AUCUN trait,
> AUCUN réglage modifié ; pose caméra initiale relevée puis RESTAURÉE à la fin
> (x 53,28 · y −70,67 · zoom 1e26 — au nœud d'appui près : 3 au lieu de 2,
> le mécanisme B20 connu, même pose composée qu'un rechargement).
> ⚠️ Le code servi était le working tree PATCHÉ plan-t4 (impl-v2 y travaille) :
> la ligne « build 66a8039 » du HUD est figée au démarrage du serveur (define
> Vite), elle ne suit pas le HMR. Les compteurs arete* de reancrage() le
> prouvent. Les captures de Reda, elles, datent d'AVANT le patch (vraie 66a8039).

## 0. Verdict en cinq lignes

1. **REPRODUIT sur le document réel, au palier de Reda** : l'encre disparaît à
   ×10^9,13 en montant à la molette (lui : ×10^9,1), et le fond (papier beige de
   son thème) fait surface plein écran.
2. **Le mécanisme, lu dans le buffer GPU** : le trait visible (id 158, racine,
   **drawZoom 1e-9** — tracé en plein dézoom, coordonnées ~50 unités après
   rebasage) a sa géométrie de loupe **quantifiée sur la grille 2^-47** (l'ulp
   f64 de coordonnées d'ordre 50 — lu tel quel : 7,105427357601002e-15 = 2^-47,
   puis 2×, 4×, 8× aux paliers voisins), puis **écrasée à zéro** (quad 4 sommets
   nuls, aire nulle). Mesh monté, visible, layouté — et vide.
3. **Toutes les sondes restent vertes pendant la casse** (pire écart 8e-6→6e-4
   px, « loupe 1/24 active », « 1/355 visibles ») : elles mesurent l'ANCRE,
   jamais l'aire de la géométrie émise.
4. **Ni rebasage (produit ~9,6e10 < 1e12 à la casse), ni bascule d'étage (7→7
   chez Reda), ni plafond de 24 loupes (1 seule active), ni rastériseur (la
   géométrie est nulle côté CPU)** : quatre pistes de l'enquête headless
   réfutées d'un coup. La non-repro headless s'explique : aucun des 5 montages
   n'avait de trait à drawZoom < 1.
5. Sur le build patché, **l'arête 2b borne le dégât par le haut** : fenêtre
   morte ~10^9,1 → ~10^14,5 (5,4 décades), puis le régime exact reprend (zoom
   local > 2^16) et rend l'uni exact — l'encre REVIENT (mesuré à 10^14,95).
   Sur 66a8039 (build des captures de Reda) : pas d'arêtes → **fond éternel**
   au-delà de ~10^9,1. Ses cinq captures (10^9,1 · 10^14,4 · 10^14,5 · 10^26)
   s'expliquent toutes.

## 1. La trajectoire mesurée (molette réelle : WheelEvent deltaY ±120 sur le
## canvas + pompe ticker.update() cadencée — l'onglet piloté est occlus, son rAF
## est gelé, fps 0 sans pompe : technique « frames pilotées » de la boîte à outils)

Descente 10^26 → 10^8,26 puis montée 10^8,26 → 10^14,95 (la trajectoire de
Reda), curseur au centre (711, 420), camx stable 53,3 tout du long.

| log10 zoom | étage · local | régime | mesh 158 (aPosition) | écran | sondes |
|---|---|---|---|---|---|
| 26,0 → 15,9 | 2 puis 1 | arête (pleines++) | 4 sommets (quad plein) | ENCRE | 6,0e-4 (étendue) |
| 13,9 (descente) | 1 · 1,8e4 | **loupe reprend** | — | encre | 3,9e-5 (loupe) |
| 11,9 · 9,9 (descente) | 1 · 1,8e2 / 1,8e0 | loupe | **4 sommets TOUS NULS** | **FOND** | 3,0e-5 / 2,7e-5 (loupe) |
| 8,26 → 8,84 (bas) | 0 · 1,4e8-6,9e8 | loupe re-tessellée | 8 valeurs non nulles, **multiples de 2^-47** (5,7e-14 ; 2,8e-14 ; 1,4e-14) | ENCRE | 6,0e-4→1,2e-3 |
| **9,13 (montée)** | 0 · 1,4e9 | loupe | **nonZero 4/8, s0 = [0 ; 7,1e-15 = 2^-47]** | **FOND** (= la casse de Reda ×10^9,1) | 5,7e-4 (étendue) — verte |
| 9,42 · 9,71 · 11,3 · 12,8 · 14,4 (montée) | 0 puis 1 (bascule à 9,63) | loupe | nonZero 4 puis 0 | FOND | 3,5e-5→8,1e-6 (loupe) — de plus en plus flatteuses |
| **14,95 (montée)** | 1 · 2,1e5 > 2^16 | **arête reprend** (pleines 86→90) | 8 non nuls, s0 ≈ −0,059, scale = zoom local | **ENCRE revient** | 6,0e-4 (étendue) |

## 2. Le mécanisme et sa formule

La chaîne loupe (clip à la fenêtre de 16 écrans + tessellation de la portion
visible) calcule en f64 dans les unités du nœud du trait. Pour le t158 :
coordonnées d'ordre C ≈ 50 unités, ulp(C) = C·2^-52 ≈ 2^-47 ≈ 7,1e-15. La
fenêtre visible fait 16·1422/zoomₐ unités, avec zoomₐ = zoom_total/drawZoom.
Quand la fenêtre passe sous ~2-3 ulps, les soustractions quantifient les
sommets sur la grille d'ulp (observé : multiples exacts de 2^-47) puis les
confondent (quad dégénéré, aire nulle).

**Mur : zoomₐ_casse ≈ 16·largeurÉcran·2^52/(3·C) ≈ 6e17** pour C=50.
Pour le t158 (drawZoom 1e-9) : zoom_total_casse ≈ 6e17×1e-9 ≈ **10^8,8-9,1** —
la casse mesurée (10^9,13 chez moi, 10^9,1 chez Reda) colle à l'ordre près.
Un trait ordinaire (drawZoom 1) casse à ~10^17,8 — hors d'atteinte sous la
butée : c'est pourquoi personne ne l'avait jamais vu. **Le facteur qui expose
le bug est le drawZoom minuscule** : l'encre tracée en plein dézoom (Reda a un
repère « ADAM BASE ×1,6e-9 » — il dessine à ces échelles).

## 3. Ce que ça réfute / requalifie (pour le registre)

- **Piste LOUPE_MAX=24 saturé** (enquête §5) : réfutée pour CE symptôme — 1
  seule loupe active, 1/355 visibles pendant toute la casse.
- **H1 rebasage / A3 sens dangereux** : réfutée comme mécanisme — casse à
  produitRebase 9,6e10 < seuil 1e12, sans saut de camera.x. A3 reste une dette
  réelle (le sens bénin est mesuré), mais ce n'est pas le bug de Reda.
- **H2 zoom local < 1** : non nécessaire — la casse arrive à l'étage 0, zoom
  local 1,4e9, en montée pure depuis la racine.
- **H3 rastériseur (n°23)** : réfuté — la géométrie est nulle CÔTÉ CPU (lue
  dans aPosition) ; le GPU n'a rien à jeter.
- La transition de SES captures #4→#5 (étage 1, zoom local ×0,12→0,26, 7→7
  bascules) : l'état « étage 1, local < 1 » venait de sa téléportation repère
  (hystérésis) et n'est PAS causal.

## 4. Dettes nouvelles (transmises à impl-v2 pour le registre versionné)

- **B23** — la loupe n'a aucune garde de fidélité PAR TRAIT ; à zoomₐ au-delà
  du mur f64, géométrie quantifiée puis nulle, encre remplacée par le fond,
  toutes sondes vertes. PRÉEXISTANT (66a8039 : fond éternel ; patché : fenêtre
  morte 10^9,1→10^14,5 pour drawZoom 1e-9).
- **B24** — le pré-filtre vueExigeExact (zoom LOCAL de la vue > 2^(48−32Δ))
  rate les traits à drawZoom ≪ 1 : leur zoomₐ franchit 2^48 bien avant que la
  vue paraisse profonde → la loupe garde la main au-delà de sa fidélité. La
  bascule loupe→2b doit être PAR TRAIT sur zoomₐ. Ce remède REJOINT l'arbitrage
  B21 (remède (a) = seuil sur le ratio) : même racine, une seule décision de
  conception à présenter à Reda.
- Sonde : precision/pire écart aveugle à la géométrie morte (aire nulle +
  réponse non-vide devrait crier) — dette de mesure.
- À vérifier par impl-v2 (motif n°116) : le rapport v1 affirme « le régime se
  lit sur log₂ zoomₐ, jamais sur A » (site 13) ; mesuré : la bascule suit le
  zoom LOCAL de la vue (2^16 pile), indépendamment du zoomₐ du trait.

## 5. Suites en cours

- **enq-repro** (recadré par message) : reproduire le mécanisme en headless
  (trait à drawZoom 1e-9, coordonnées ~50, montée 10^8,5→10^9,5), valider la
  formule par une table 3×3 (drawZoom × |coord|), livrer un cas de banc
  rejouable + le script console de confirmation pour Reda.
- **impl-v2** (informé par message) : consigne B23/B24 au registre dans son
  patch, vérifie la prose du site 13, nomme la dette de sonde. Périmètre de
  code INCHANGÉ — la correction B23/B24 sera une tranche dédiée après
  l'arbitrage de Reda (elle fusionne avec B21).
- Les 5 captures de Reda : /Users/redabenlaid/.claude/image-cache/85ff67f9-271c-4be2-940d-969cabe05d70/4-8.png
  (cache de session — à re-demander si perdues ; leur contenu est transcrit ici).
