# Prompt de reprise — MARATHON vagues 5 → 10 (2026-07-29 → …)

> # ⚑ 2026-11-16 (~01:10) — « AUCUN KO », suite : pointe vague10-theme = af14fec ; 4180 = 2088cca
>
> **Prompt de reprise** : « Reprends depuis le bandeau ⚑ du 16/11 01:10 en tête de `docs/prompts-reprise.md` — deux patchs en vol (b1 coupe sous loupe, A116-0b cadrage de l'encre), puis la file. »
>
> **Livré depuis le bandeau de 18:00** (gardés, bancs verts au report, poussés) : A107 (f446992) ; A108 polygones à main levée (31ef684) ; A117 aperçu d'un long texte (83615e3) ; A116-0 rejeu, champs de nœud (4563d8c, + bancs af14fec) ; **f64-a** morceaux coupés en zoom profond (2088cca) ; constats A118, A119, A120 (0060834).
>
> **EN VOL (worktrees, rien de committé — les patchs sont dans le scratchpad de la session du 15/11, VOLATIL : `/private/tmp/claude-501/-Users-redabenlaid-Bureau---MacBook-Air-de-Reda-Encre-infinie/2d7e4223-2943-4fba-8bbb-09992b62e570/scratchpad/`)** :
> - `coupe-v1` (agent `impl-coupe`) → **b1**, la coupe exacte SOUS LOUPE (plainte de Reda : petit lasso / petit rectangle zoomé ×10^3,4 dans un trait large). Passé en garde (ni bloquant ni majeur, 6 mineurs) ; l'agent corrige les mineurs 1-4 et 6 et regèle (`coupe/b1.patch`, delta `coupe/delta-b1-8fad727.diff`, rapport `coupe/b1-rapport.md`). À FAIRE : faire relire le DELTA par la garde → reporter → bancs (coupe-profonde, coupe-zoom, coupe-exacte, loupe-vide, loupes-orphelines, coupe-disque, coupe-export, lasso-annule, lasso-epaisseur) → commit → rebâtir 4180 et le dire à Reda (il rejoue sa scène). Limite provisoire à dire : coupe exacte jusqu'à ~×10⁴ à 500 px de l'origine ; au-delà rien de pris + toast, jusqu'à b2.
>   Suite de `impl-coupe`, dans l'ordre : **(a)** plafond LOUPE_MAX (budget de temps, un mécanisme pour traits et morceaux, entrée de banc déterministe) + les 3 mineurs de garde de f64-a + le mineur 5 de b1 (A118) → **b2** contour f64, `.encre` v5 → **f64-c** → « morceaux dans les tuiles » (cas 5 rouge connu de `banc:coupe-exacte` ; octet de stencil des tuiles à trancher) → contre-preuve de `banc:coupe-cout` (A115).
> - `texte-plein` (agent `impl-texte-plein`) → **A116-0b** (A120) : étendue de l'encre rendue dans l'ancêtre commun le plus profond ; rejeu + touche F + Vue globale cadrent un dessin fait au fond (étages 1-3). Banc complet `banc-etendue-noeuds.mjs` en cours ; à figer (`texte-plein/a116-0b.patch`), puis garde → report → commit.
>   Suite de `impl-texte-plein`, dans l'ordre : **A119** (export PNG mono-calque : translucide double-prémultiplié ; cause lue : `getPixels` de Pixi ne déprémultiplie pas ; fermer la classe par un utilitaire d'extraction, CHAQUE site mesuré d'abord : PNG, JPEG, vignettes, pipette, photo en vectoriel, capture du rejeu ; ne pas changer la sémantique de `pick`) → export PNG « tout » au fond → audit + correctif SVG/PDF au fond → API mutante pendant un rejeu = REFUS nommé + `try/finally` de `rejeuFin` → A116a aplats unis (texte plein lettre après lettre) → A116b morceaux et dégradés → traits doux / verrou d'épaisseur / images → `banc:overlays-zoom` cas (d) non déterministe et `banc:stage-repos` au témoin = HEAD.
> - Garde : agent `garde-coupe-export` (hot-path-guard, lecture seule ; verdicts longs en deux messages). Si les agents ne répondent plus après un /clear : relancer un `implementeur-canvas` par worktree (les worktrees portent l'état) et une garde neuve.
>
> **SAUVEGARDE (16/11)** : l'état exact des deux worktrees (diff sur leur base + fichiers neufs) et les patchs, rapports, plans et scripts des tranches en vol sont COMMITTÉS dans `docs/atelier/en-attente/2026-11-16/` (`worktrees/`, `coupe/`, `texte-plein/`, `lasso/` dont `fuzz-lasso.mjs`) ; copie large du scratchpad (textes, sans builds) dans `~/encre-sauvegardes/session-15-11/`. Si le scratchpad a disparu : `git apply docs/atelier/en-attente/2026-11-16/worktrees/<worktree>-sur-<base>.patch` sur la base nommée.
>
> **Reste de la file « aucun KO » après ces deux fils** : A110 (plafond de 64 traits à cheval, booléens par chaînes de régions, traits refusés : Surligneur, doux…) ; pot de peinture (barrière = parent), lame face à un morceau, copie verrouillée ; restes de l'export des morceaux ; boîte de l'index et élagage de `regionStrokes` ; mesure GPU sur l'Air ; **ALLUMAGE du lasso exact par défaut** (`?coupe=classique` en secours, a39 allumé ET éteint) ; lame exacte ; A99 a2-2 ; A111, A114, A115, A106, A100-A104 ; verser `lasso/fuzz-lasso.mjs` (scratchpad) en banc ; passage de chaque outil en vrai Chrome ; dossier de gate.
>
> **Ports** : lead 4191-4192, impl-coupe 4193-4199, impl-texte-plein 4200-4205 ; 4180 = build de Reda (`reda/build` du scratchpad, rsync d'un build de la pointe).

> # ⚑ 2026-11-15 (~18:00) — « AUCUN KO » (règle de Reda) : pointe vague10-theme = e3bc660 ; 4180 = e3bc660
>
> **Prompt de reprise** : « Reprends depuis le bandeau ⚑ du 15/11 18:00 en tête de `docs/prompts-reprise.md` — V1 révisée, aucun KO toléré : la file de correction. »
>
> **Règle de Reda (15/11, 15:25) : « je ne veux aucun KO ».** Plus rien n'est « consigné en dette acceptable » pour la V1 : chaque constat ouvert et chaque KO de banc entre dans la file de correction avant le gate (mémoire `reda-aucun-ko`). S'ajoute aux décisions du même jour (bandeau de 15:15 ci-dessous) : lasso exact par défaut, lame parfaite, A99 a2-2, texte plein.
>
> **Livré depuis 15:15** (tous gardés, bancs verts au report, poussés) : A109 encre fantôme après un lasso annulé (042a303) ; A112 petit lasso dans l'épaisseur d'un trait (493a376, hors loupe) ; export SVG/PDF des morceaux coupés (f18d4c6) ; A113 morceau coupé qui disparaissait au zoom (2301387) ; texte en lettres pleines + bascule « Contour » (e3bc660). Bancs neufs : `lasso-annule`, `lasso-epaisseur`, `coupe-export`, `coupe-zoom`, `glyphe-plein`. Leçons n°245 et 246. Pièces : `docs/atelier/lasso-parfait/` (état des lieux, rapports, plan f64), `docs/atelier/rapport-texte-plein.md`.
>
> **EN VOL (worktrees, rien de committé)** :
> - `coupe-v1` (agent `impl-coupe`) → sous-tranche **f64-a** du zoom profond des morceaux (plan : `docs/atelier/lasso-parfait/plan-zoom-profond-f64.md`) : loupe pour les morceaux à région, éventail du stencil dans le repère ancré ; cas 7 de `banc:coupe-exacte` au vert. Puis f64-b (coupe exacte ACCEPTÉE sous loupe — la seconde cause d'A112), f64-c (régime arête).
> - `texte-plein` (agent `impl-texte-plein`) → A107 + A108 (diagnostic puis fermeture), puis A117 (aperçu d'un long texte), puis A116 (rejeu des aplats et des morceaux, à cadrer avec le lead avant de coder).
> - garde : agent `garde-coupe-export` (hot-path-guard), réutilisé pour chaque tranche.
>
> **LA FILE « AUCUN KO »** (ordre) : f64-a → f64-b → plafond de 64 traits à cheval + morceau sous plafond jugé sur son encre visible (A110 a) → booléens Ajouter / Retirer / Intersecter / Inverser par chaînes de régions (A110 b) → traits refusés par la coupe exacte : Surligneur, doux, Alpha Lock, épaisseur verrouillée (A110 c — vrai chantier, à chiffrer) → pot de peinture (barrière = le morceau, pas le parent) → rejeu (A116) → lame face à un morceau, copie verrouillée vers un calque à morceaux → restes de l'export (lasso en 8 lu par Quartz-SVG, couture pâle, devis d'un lasso non décimé, ids de clipPath) → boîte « points ± size » de tout l'index et élagage de `regionStrokes` → mesure du coût GPU sur l'Air → ALLUMAGE du lasso exact par défaut (`?coupe=classique` en secours, a39 allumé ET éteint) → lame exacte → A99 a2-2. Bancs à fermer : A106 (overlays-zoom cas d), A107, A108, A111 (lasso-profond 127/2), A114 (selection-marquee 24/3), A115 (cout-lasso et coupe-cout à la limite sous charge), A100-A104, qs-modif, primitives ; A55/A77 en vrai Chrome.
>
> **Outil de recette du lasso** : série de lassos aléatoires enchaînés, oracle au pixel — scratchpad de session `lasso/fuzz-lasso.mjs` (volatil : à verser en banc avec la tranche du plafond). Sur 042a303 : plus d'encre noire dans un lasso ; les KO restants portent tous le toast « N traits pris entiers » (plafond de 64).
>
> **Pièges de la journée** : un `pkill -f "bancs/banc-"` tue aussi les bancs des agents (tuer par PID ou par port) ; un agent en worktree ne sert jamais un `vite` dev (cache `.vite` partagé par le lien `node_modules`) ; les bancs de TEMPS ne se jugent que base et diff alternés, machine calme ; les ports 4193-4199 sont ceux d'`impl-coupe`, 4200-4205 ceux d'`impl-texte-plein`, le lead prend 4191-4192.

> # ⚑ 2026-11-15 (~15:15) — V1 RÉVISÉE PAR REDA (lasso et lame « parfaits », A99, texte plein) : pointe vague10-theme = 042a303 ; 4180 = 042a303
>
> **Prompt de reprise** : « Reprends depuis le bandeau ⚑ du 15/11 15:15 en tête de `docs/prompts-reprise.md` — V1 révisée : lasso exact à allumer par défaut. »
>
> **Décisions de Reda (15/11 après-midi, après avoir vu les images)** — quatre choses REVIENNENT dans la V1 : (1) « la coupe au lasso doit être parfaite » → la coupe exacte (`?coupe=exacte`) devient le DÉFAUT ; il l'a testée sur 4180 à la Wacom : « c'est parfait » ; (2) la LAME « parfaite » aussi (après l'allumage du lasso) ; (3) le fond qui disparaît en vue dense d'un étage profond (A99 a2-2) : « on corrige » ; (4) le texte posé en LETTRES PLEINES. Le reste du parcage tient (dégradé G4+, ColorDrop T9, image T8d/T9, A97c). Session en Fable 5.2, effort high. Pièces : `docs/atelier/lasso-parfait/`.
>
> **Livré** : A109 (042a303) — encre fantôme après un lasso annulé sur un morceau coupé, signalée par Reda ; banc `banc:lasso-annule`, leçon n°245.
>
> **EN VOL (worktrees, rien de committé)** :
> - `coupe-v1` (agent `impl-coupe`) → tranche « 4-export » : les morceaux coupés s'exportent en SVG (`clipPath` pair-impair) et PDF (`W* n`). Garde PASSÉE (0 bloquant, 0 majeur) ; l'agent corrige 3 mineurs (devis SVG qui sous-compte, `majorantDevis`, couverture du banc) puis je reporte. ⚠️ jointure à la main dans `__encre.regionsSabotage` (mon `annuleAuChamp` + son `exportSansRegion`). État des lieux et rapport : scratchpad de session `coupe/` (volatil — recopier ce qui compte au report).
> - `texte-plein` (agent `impl-texte-plein`) → texte posé en aplats (module `src/glyphe-plein.ts`, règle « pair-impair sur l'arbre d'inclusion »), aperçu plein, curseurs Opacité et Épaisseur retirés ; il finit la bascule « Contour » (attribut, éteinte par défaut — arbitrage du lead) et intègre le verdict provisoire de la garde, puis écrit « FIGÉ » ; la garde relit l'état figé. Dette à nommer : le texte plein DISPARAÎT du rejeu vidéo (le rejeu saute les aplats).
>
> **Suite du lasso jusqu'à l'allumage par défaut** (ordre) : report de 4-export → plafond de 64 traits à cheval relevé pour les attentes par région, et un morceau sous plafond jugé sur son encre VISIBLE (A110 a) → booléens Ajouter / Retirer / Intersecter / Inverser par chaînes de régions (A110 b) → repli classique DIT pour les traits refusés (translucide, doux, Alpha Lock, épaisseur verrouillée ; le Surligneur exact est un vrai chantier : à trancher avec Reda) → zoom profond après une coupe (contour en f64, cas 7 de `banc:coupe-exacte`) → pot de peinture (barrière = le morceau, pas le parent) → tranche « rejeu : morceaux coupés et aplats » → mesure du coût GPU sur l'Air → allumage (`?coupe=classique` en secours, a39 allumé ET éteint) → lame. Puis A99 a2-2 (agent à lancer dès qu'une place se libère ; 2 agents au plus).
>
> **Outil de recette du lasso** : série de lassos aléatoires enchaînés avec oracle au pixel (« aucune encre noire dans le lasso, aucune teinte dehors ») — script dans le scratchpad de session `lasso/fuzz-lasso.mjs` ; à verser en banc avec la tranche du plafond.
>
> **KO ouverts** : A106 (overlays-zoom cas d), A107 (banc:texte zigzag), A108 (banc:api P5), A110 (lasso exact : plafond 64, booléens, replis muets), A111 (banc:lasso-profond 127/2, identique à la base), A100-A104 ; A55/A77 à mesurer en vrai Chrome. Toujours dû avant le gate : passage de chaque outil en vrai Chrome, console propre, dossier des 10 minutes.

> # ⚑ 2026-11-15 (~08:15) — FOCUS V1, régime économe : pointe vague10-theme = 83f7dad ; 4180 = 83f7dad ; dossier renommé « Encre infinie »
>
> **Prompt de reprise** : « Reprends depuis le bandeau ⚑ du 15/11 en tête de `docs/prompts-reprise.md` — focus V1, régime économe. »
>
> **Depuis le bandeau du 09/11 05:00** : barre Sélection à deux étages (ac60850), barre Transformation à deux étages + Accrochage (42a793b), Galerie plein écran (29321f3), A103 et A105 clos, A106 ouvert (banc) ; dossier du projet renommé `Encre infinie` (10c51ee, efd1877 : chemins en dur corrigés ; le dossier voisin de l'analyse native EP a été SUPPRIMÉ par Reda, ee9db05) ; **Texte — création immédiate (3fb282b)** : boîte au centre, mot « Texte » présélectionné, état « vierge » qui ne pose jamais rien, A25 clos, touche morte AZERTY ; **écran « Guides de dessin » (83f7dad)** : mode d'édition, Annuler rend l'état d'entrée, rien n'agit sur ce que l'écran cache. Chacune : garde en 2 passes, bancs dans le message de commit.
>
> **AUCUN agent en vol.** Les worktrees `v1-texte` et `v1-guides` sont retirés (diffs intégrés). Les 8 anciens worktrees d'agents sont toujours là.
>
> **Décisions du lead (15/11)** : `T` reste le Stylo technique (pas de lettre pour le Texte) ; boîte vierge déplaçable au clic (plainte C.3) ; « Modifier le guide » allume un guide éteint (comme Procreate) ; le menu Options reste translucide (style commun) ; collage et dépôt refusés sous l'écran Guides.
>
> **Reste V1** : A55/A77 à mesurer en vrai Chrome ; passage de CHAQUE outil en vrai Chrome (critère de propreté, `docs/atelier/inventaire-v1.md` § 6 bis), console propre, aucun bouton mort — dont, pour ces deux tranches : le « ê » réellement composé dans la boîte de texte, la boîte vierge déplacée en zoom profond et sous rotation, l'écran Guides en vue dense / legacy / iPad (Safari ≥ 15.4 pour `:has`) ; dossier de gate des 10 minutes de Reda (arbitrages, limite A39, A70, mineurs). Dettes d'interface nommées : barre compagnon et feuille Style du Texte, ⌘V/⌘A dans la boîte, suppression d'un point de fuite au-dessus du nœud. Constats de banc ouverts : A106, A107 (zigzag de banc:texte), A108 (P5 de banc:api), qs-modif, primitives.
>
> **Ressenti de Reda attendu** sur 4180 (build figé, autre origine = toile vide) : les deux barres, la Galerie, le Texte, l'écran Guides. Le build vit dans un scratchpad de session : à rebâtir après un redémarrage (`git archive HEAD` → `vite build` → `python3 -m http.server 4180`).

> # ⚑ 2026-11-09 (~05:00) — FOCUS V1, régime économe : pointe vague10-theme = 325c871 ; 4180 = 325c871
>
> **Prompt de reprise** : « Reprends depuis le bandeau ⚑ du 09/11 05:00 en tête de `docs/prompts-reprise.md` — focus V1, régime économe. »
>
> **Majeurs V1 traités depuis 00:15** : tri des constats (354bea1) ; A94/A87 (4813125) ; A39 décidé, pas d'allumage de la coupe exacte en V1, limite nommée (793541c) ; A50 clos, non reproductible (9881c56) ; A3 (ddad433) ; interface au vouvoiement (2684c86) ; A24 QuickShape petit cercle (63b2da2) ; A70 rétrogradé en mineur nommé (e6226b7) ; A44 2e moitié, opacité et fusion de calque justes en vue dense (1a46c31) ; A67 .encre hostile (325c871).
>
> **EN VOL (2 agents, worktrees)** :
> - `colordrop` → barre Sélection à deux étages, décisions (a) Couper et Supprimer à l'étage 2, (b) ♡ = alias de « Zone… », (c) actions cachées sans sélection, (d) le commun sur une 3e rangée. Patch rendu sur 325c871 (`scratchpad/colordrop/barre-selection-2-etages-sur-325c871.patch` de la session 218b7e12), EN GARDE chez garde-colordrop.
> - `t4` → barre Transformation à deux étages + popover Accrochage, décisions 1-6 (angle à l'étage 1, Recentrer gardé, 4 actions photo à l'étage 2, Libre | Uniforme | Distorsion avec Uniforme par défaut, pas de Warp, crans 15° = Magnétisme, guides = Accrochage, Distance remplace SNAP_BOITE_PX) + migration LS_MAGNET ; base 325c871.
>
> **Reste V1** : Galerie plein écran, Texte (création immédiate), écran Guides ; A55/A77 à mesurer en vrai Chrome ; passage de chaque outil en vrai Chrome (critère de propreté, `docs/atelier/inventaire-v1.md` § 6 bis), console propre ; dossier de gate des 10 minutes de Reda (arbitrages, limite A39, A70, mineurs). Constats de banc non ouverts : qs-modif (contre-preuve complaisante), primitives (empreinte non déterministe), petit-ecran (timeout « carte d'Ajustement » sous charge).

> # ⚑ 2026-11-09 (~00:15) — FOCUS V1, ON ARRÊTE LES FRAIS (décision de Reda) : pointe vague10-theme = 147746f ; 4180 = 147746f
>
> **Prompt de reprise** : « Reprends depuis le bandeau ⚑ du 09/11 en tête de `docs/prompts-reprise.md` — focus V1, régime économe. »
>
> **Décision de Reda (08/11 soir)** : « on focus sur V1, dégradé pour plus tard, je sais même pas si le produit va se vendre donc on arrête les frais ». Phase B gelée ; parqués : Dégradé G4+ (patchs dans `docs/atelier/en-attente/parque-v2/`), coupe exacte 3b+, A99 a2-2/a2b/a3/a2-img, A97c, ColorDrop T9, image-T8d (patch T8d-1 parqué) et T9. Régime : 2 agents au plus, bancs essentiels. Voir `docs/atelier/plan-produit-fini.md` § ⚑.
>
> **Intégré le 08/11 (soir)** : image-T8b-2 (33dcb26), banc etage ligne de base (97d0bf3), A99 a1 (3c518ea), G3a rite (9a902a1), G3c-3 (e9a0f3c), A100 boucle de rétroaction GL (b31159a), coupe exacte 3c (565b1ab), A99 a2-1 (147746f) ; constats A101-A104.
>
> **AUCUN agent en vol.** Prochain pas : la liste V1 proposée à Reda (tri des constats, interface au plus juste, passage vrai Chrome, dossier de gate) — attendre son accord avant de relancer.

> # 🎯 2026-11-08 (~17:30, mis à jour 18:15) — GOAL « PRODUIT FINI » (suite) : pointe vague10-theme = 4972bcb (src = bfd3736) ; 4180 = bfd3736
>
> **⏸️ 18:10 : les QUATRE agents ont atteint la limite HEBDOMADAIRE du compte (reprise le 14/11 à 8 h).** Leurs travaux en vol sont MIS À L'ABRI dans `docs/atelier/en-attente/2026-11-08/` (README = état exact + ordre de reprise). Les agents de la session peuvent être relancés par message (ils gardent leur contexte) ; sinon, nouveaux implémenteurs à partir du README.
>
> **Prompt de reprise** : « Reprends depuis le bandeau 🎯 du 08/11 17:30 en tête de `docs/prompts-reprise.md` et le README de `docs/atelier/en-attente/2026-11-08/` — le goal produit fini continue. »
>
> **Intégré depuis 03:30** : A97a plomberie voisins (948c4bc) ; constat A98 f32 des aplats (5af7459) ; Dégradé G3a le geste (651c8be) + correctif surcouches (d6b079b), G3b les cibles (2efa92c), G3c-1 le panneau (fa789e1), G3c-2 croix + pile de séance (ad92f90) ; A97b voisins visibles, écartés cachés (1cb98e3) ; coupe exacte 3a + 3a-bis (497fa1d) ; image-T8b-1 ajustements CUITS dans le niveau (9e0c95c, bfd3736) ; constats A99 (étage profond dense = écran vide) 8e936d0, A100 (vue proche vide après téléport, machine lente) 6e286c7 ; leçons 237-242.
>
> **EN VOL (worktrees, rien de committé sauf indiqué)** :
> - `a89b` → correctif G3a « le rite d'origine translate la séance » (DÉFAUT MAJEUR hérité, trouvé par la garde G3c-3 : séance à la racine non translatée → aplat posé à 10¹² unités) rebasé sur 6e286c7 avec la pile ; puis G3c-3 v2 (chevrons + vol de cadrage, aperçu sans camera.dirty, vouvoiement ; mineurs : pas de chevron pendant une saisie, toast si le vol est refusé) ; puis G4…G9 (G3/G4 derrière labo=1 jusqu'à G5).
> - `t4` → image-T8b-2 v2 (garde : MAJEUR l'aperçu mutait `s.ajustements` persisté → WeakMap d'aperçu ; export engagé ; clesApercu soldé ; verrou aligné) ; puis traque A100 (reproducteur CPU ×6) ; puis T8d, T9 image.
> - `a39` → coupe exacte 3c (boîte = encre visible ; plafond par appel, budget par relâché ≤ +20 %) sur copie de 6463f31, à rebaser sur 497fa1d ; batterie complète a39-moteur exacte cas par cas.
> - `colordrop` → A99 a1 (tuiles du champ lointain PAR NŒUD, plomberie inerte, invalidate(nd,…) obligatoire) ; puis a2 = (ii) restreint (ancêtres couvrants cuits, traversants au-dessus, limite « bord de lavis ancien dessus »), a2b = traversants découpés f64 + arête exacte, a3 = vol/capture/export ; A97c (pioches, ColorDrop voisins, texte/guides m3, durcir R3 : arc partiel vu 1 fois/25) ; WIP T9a.
>
> **Décisions du lead (08/11)** : A97 voisins écartés CACHÉS (déterministe) ; A99 remède (a) sans palliatif, R1 en deux temps ; A97-dense reste dette ; Terminé hors de portée / calque verrouillé GARDE la séance ; pas de chevron « retour » vers un nœud injoignable ; rite = translation, pas refus.
>
> **Dettes nommées** : A98 f32 des aplats ; A99, A100 (majeurs) ; recuissons translucide (banc Q) ; tuiles-doux p95 ; ouverture de place 100 000 objets ; peigne de la coupe exacte ; vignette dense ; p95 du glisser dense du dégradé NON JOUÉ en vrai Chrome ; coût GPU réel.
>
> **Ensuite** : interface, constats ouverts, vrai Chrome (coût GPU, premières cuissons), WebKit/iPad, dossier de gate. Merge sur main et mise en ligne : décision de Reda.

> # 🎯 2026-11-08 (~03:30) — GOAL « PRODUIT FINI » (suite) : 15 tranches intégrées depuis le 07/11 18:30 — pointe vague10-theme = 78f5fe5 ; 4180 = 209cb95 (= 78f5fe5 côté src)
>
> **Prompt de reprise** : « Reprends depuis le bandeau 🎯 du 08/11 03:30 en tête de `docs/prompts-reprise.md` — le goal produit fini continue. »
>
> **Intégré (07/11 soir → 08/11)** : ColorDrop T6c réglage sur aplat (2143842) ; Dégradé G1a-2 zoom profond (3966045) ; banc ColorDrop min des pires (0b4c40d) ; coupe exacte 2-bis juge borné + règle 236 (7eaea1a) ; Dégradé G1b-1 translucide (61500c3) + G1b-2 Alpha Lock + tuiles de calque refusées (02bdff9) + banc Q (2e89439) ; calque-image T7b-2 PDF des photos (a380813), A96 orientation lue d'une seule façon (f0737dd), banc image-lointain (68d6f89), image-T8a Désaturer/Atténuer (b5040ad), image-T8c pastille « Verrouiller la photo ? » (25da4cd) ; ColorDrop T7 calque de référence (6b80046) + banc P déclaré (c3d282e) ; Dégradé G2a champ lointain + compilation en fond (8accb85) ; ColorDrop T8a aplats en SVG/PDF (209cb95) ; plan : dette ouverture (78f5fe5).
>
> **EN VOL (rien de committé sauf indiqué)** :
> - `t4` → image-T8b-1 REFAITE : ajustements CUITS dans le niveau par le Worker (fonctions JS, exact au bit ; plus de GLSL d'ajustement — décision du lead après la garde : pression de registres sur toutes les photos + coût par fragment pendant un tracé + filtrage). Puis T8b-2 (geste, aperçu réduit ≤ 512 px), T8d (fenêtre de référence, retrait reference.ts), T9 (Aplatir/Pixelliser). Décisions § 10 spec image.
> - `a89b` → Dégradé G3a (le geste, derrière Expérimental) : garde = 2 défauts (pincement au doigt crée une séance ; aperçu détruit à la suppression du calque) + mineurs (relâché perdu, R7 complet, Alpha Lock du calque comme Procreate, allocations) → en correction. Puis G3b, G3c, G4…G9 (G3/G4 derrière labo=1 jusqu'à G5).
> - `a39` → coupe exacte 3a (A95, tri du lasso par segments) : garde = 1 BLOQUANT (corde brute ≠ polyligne cuite → trait pris entier) → test sur la ligne CUITE + filet parSegment. Puis 3c (boîte = encre visible, majorant `size`), 3b, 3d, 3e.
> - `colordrop` → ColorDrop T9 (T9b banc profondeur/étages d'abord, puis T9a masque étendu 4× en seconde passe).
>
> **Dettes nommées (08/11)** : première cuisson de dégradé ~30-65 ms une fois par cache froid (à mesurer sur l'Air) ; recuissons translucide vs opaque (banc Q, non tranché) ; tuiles-doux p95 9-10 ms sous charge sur patch ET témoin ; ouverture de place sur 100 000 objets (plan) ; peigne de la coupe exacte 360 ms ; vignette dense intermittente ; le chargeur doit préserver les clefs inconnues (tous genres) ; A94 vérifié au rendu (traits ET aplats de nœud profond faux en SVG).
>
> **Leçon du lead (08/11)** : `git add src bancs docs` oublie les fichiers de la RACINE (index.html) — un commit a démarré sans ses boutons. Toujours `git add -u` + les fichiers neufs nommés.
>
> **Ensuite** : interface (barres à deux étages, Galerie, Texte, Guides, Ajustements…), constats ouverts, vrai Chrome (coût GPU, composite, premières cuissons), WebKit/iPad, dossier de gate. Merge sur main et mise en ligne : décision de Reda.

> # 🎯 2026-11-07 (~18:30) — GOAL « PRODUIT FINI » (suite) : pointe vague10-theme = ffe0bfc ; 4180 = ffe0bfc
>
> **Prompt de reprise** : « Reprends depuis le bandeau 🎯 du 07/11 18:30 en tête de `docs/prompts-reprise.md` — le goal produit fini continue. »
>
> **Intégré depuis 13:00** : ColorDrop T6b SwatchDrop (9f363da), Dégradé G0 peinture au document (b71b1de), banc aplat-document 49/0 (bc124be), calque-image T7b-1 SVG des photos (a853cff), Dégradé G1a-1 rendu de près (ffe0bfc). Leçon 236 (juge par échantillons → le doute part vers le chemin exact), constats A94, A95.
>
> **EN VOL (worktrees, rien de committé ; chaque agent a son rapport en cours)** :
> - `colordrop` (worktree colordrop, sur 9f363da) → T6c (réglage sur un aplat) : garde passe 3 = RAS + 4 mineurs (aplat ≤ 5 px coupé : compter aussi tous les libres ≤ max(16, 0,2·libres) ; bitmap de la BOÎTE + tampons de module + Uint16 ; facteur = max(hypot)·c.echelle ; cas « bord pas à l'encre »), PUIS commit par le lead sans nouvelle passe, rebase sur la pointe. Derrière, en copies scratchpad/colordrop : dette mesure Worker session A (min des pires sur 5 dépôts, sabotage reponseLourdeMs) puis T7 calque de référence (décisions : 2ᵉ goutte recolore, refus sur ligne de la référence → dossier de goût, fusion vers le bas garde la référence).
> - `a89b` (branche `degrade`, sur ffe0bfc) → Dégradé G1a-2 zoom profond : garde = RAS + mineurs appliqués en copie (scratchpad/a89b/g1a2c, g1a-2-final.patch) ; DEMANDÉ en plus : mémoire de régime par StrokeRec (pas par peinture, partagée) + point (4) layoutStrokeXform ; puis report dans a89b, passe COURTE de garde, commit.
> - `t4` (sur a853cff) → T7b-2 export PDF des photos (conception validée scratchpad/t4/t7b2-conception.md) ; ensuite dette prémisse image-lointain.
> - `a39` (sur bc4feaa, à rebaser) → coupe exacte 2-bis : RÈGLE leçon 236 (doute → attente par région ; pris entier seulement prouvé par la boîte ; sans recoupe : ne pas prendre, le dire), budgets séparés contours d'abord, plafond GLOBAL 300 000 par relâché, bout plat cap carré, pixel (634,216) de a39-moteur en 5 passes alternées.
>
> **Gardes** : hot-path-guard par agent (garde-t4, garde-a39, garde-a89b ; colordrop = agent garde dédié). Script lead `scratchpad/lead/rejeu.sh`.
>
> **Ensuite** : T8-T9 image, ColorDrop T8-T9, coupe exacte 3-6, Dégradé G1b→G9 (G3 pas sur 4180 avant G5 ; coût du composite NON MESURÉ en vrai Chrome), interface, constats (A94, A95…), vrai Chrome, dossier de gate. Dettes : coût GPU réel, WebKit/iPad.

> # 🎯 2026-11-07 (~13:00) — GOAL « PRODUIT FINI » (suite) : 6 tranches de plus — pointe vague10-theme = 5aca450 ; 4180 = 5aca450. Compte changé à 10:00 (les agents avaient atteint la limite hebdo de l'ancien compte, relancés)
>
> **Prompt de reprise** : « Reprends depuis le bandeau 🎯 du 07/11 13:00 en tête de `docs/prompts-reprise.md` — le goal produit fini continue. »
>
> **Intégré (07/11)** : coupe exacte tranche 2 persistance/recoupe (fcbb7ac), P1 encre sous la pointe dès la 1re image (bc4feaa), bancs BR1 + V déterministes (793b48f, StreamLine 0 au banc), ColorDrop T6a « Continuer à remplir » (7cacf7d, garde 2 passes : doigt fantôme + second doigt), calque-image T7a export PNG des photos (5aca450, garde 5 passes : cache de tuiles borné sans frame, repeinture comme le ticker).
>
> **EN VOL (worktrees, rien de committé)** :
> - `colordrop` → T6b SwatchDrop : garde = 1 MAJEUR (tap de pastille pendant un calcul abandonnait le remplissage) + mineurs tranchés (lot au début du dépôt seulement, relâché sur le panneau estompé = annulé, couleurContinuer = couleur du dernier dépôt) + dette banc A (redépôt sous charge). Puis T6c (réglage au maintien sur un aplat ; sur une LIGNE option (a) + toast « Ligne : recoloration, sans seuil », (b) en dette), patch prêt au scratchpad colordrop/t6c.
> - `a39` → coupe exacte 2-bis : garde = 3 BLOQUANTS de coût en zoom profond (interpolation et arêtes à découper à la boîte du lasso + plafond nommé ; grille sur cellules TRAVERSÉES) + M1 centerlineFor, M2 bouts plats, M3 double marge de boiteDeRegion, M4.
> - `a89b` (branche `degrade`) → Dégradé G0 : garde = 1 BLOQUANT (valeur inconnue DANS un dégradé = version future → préserver + écriture coupée, pas « gardé uni ») + 2 mineurs (compteur à l'import, Object.freeze). G1a découpé en G1a-1 (de près, opaque, repli uni nommé > 2²⁰ px) / G1a-2 (zoom profond). Condition : G1 hors 4180 avant G5. Questions § 10 : défauts entre crochets.
> - `t4` → T7b-1 (SVG des photos) — conception `scratchpad/t4/t7b-conception.md`, décisions § 9 (profonds exclus nommés, CMJN refusé, grand PNG sous-échantillonné, defs+use, manquante omise).
>
> **Dettes nouvelles** : A94 (traits profonds faux dans l'export vectoriel) ; prémisse d'image-lointain (forcer la cuisson de la case photo) ; banc-aplat-document 3 oracles périmés (bandeau résumé) ; accroc possible au début d'un pincement armé (ColorDrop) ; ColorDrop (b) recoloration étendue aux traits connexes.
>
> **Ensuite** : T7b-2 (PDF), T8-T9 image, ColorDrop T7-T9, coupe exacte 3-6, Dégradé G1→G9, interface (barres à deux étages, Galerie, Texte, Guides, Ajustements…), constats, vrai Chrome, dossier de gate.

> # 🎯 2026-11-07 (~03:30) — GOAL « PRODUIT FINI » (suite) : 13 tranches intégrées depuis le 06/11 — pointe vague10-theme = da1ba31 ; 4180 = da1ba31. AGENTS EN PAUSE (limite d'usage, reprise ~05:30)
>
> **Prompt de reprise** : « Reprends depuis le bandeau 🎯 du 07/11 en tête de `docs/prompts-reprise.md` — le goal produit fini continue. »
>
> **Intégré (06-07/11)** : T3b, T4 (5c1ef12), T5 (cd0407e), T6 (e10bd01), A91 (6a755b0), A92 (50bdca0), A89b (3206932), A90 (4da83ae), garde tuiles (21d0127), A93 (da1ba31), ColorDrop T4 (7ea3e98, persistance close en 9 passes, leçon 235), coupe exacte 1a + 1b (ca9d9bd, 7135d43, sous `?coupe=exacte`). Plan : `docs/atelier/plan-produit-fini.md`.
>
> **EN VOL (worktrees, rien de committé)** :
> - `t4` → T7a export PNG des photos : Échap fait ; RESTENT les 2 majeurs de la garde (seconde capture AU REPOS seulement ; tuile de capture sur zoom×resolution en vue dense) + mineurs (pose figée, `perimeesVues`).
> - `colordrop` → ColorDrop T5 (seuil/fermeture au maintien) : RESTENT 3 corrections de garde (`reglageEnVol` en `commencerLotColorDrop`, valeurs rendues si la caméra bouge, `prefs.ts` muet pour un champ absent).
> - `a39` → coupe exacte tranche 2 (persistance/recoupe) : corrections faites, garde passe 2 DEMANDÉE ; à l'intégration, rebaser sur la pointe (doublon `regionStrokes.length = 0` avec A93, conflit attendu sur `banc-image-transform.mjs` A92), rejouer coupe-disque/a39-moteur/lasso-retour/coupe-exacte.
> - `a89b` → P1 « encre sous la pointe dès la 1re image » : banc `banc-premiere-image.mjs` écrit, pas de rapport encore.
>
> **Règles d'intégration** : une tranche rebasée rejoue ses juges ET ceux des voisines sur la version rebasée ; JAMAIS de banc servi depuis l'arbre principal ; lire TOUTE la sortie d'un rebase (conflits) ; script lead `scratchpad/lead/rejeu.sh <worktree> <port> <log> <scripts…>` (ports 4285-4289).
>
> **Ensuite** : T7b (SVG/PDF photos), ColorDrop T6-T9, coupe exacte 3-6, T8-T9 image, interface (barres à deux étages, Galerie, Texte, Guides, Ajustements…), Dégradé, dossier de gate. Dettes : coût GPU réel (Chrome visible), WebKit/iPad, réponse P ColorDrop à 100 000 objets, bancs instables fusion-bas BR1 et ordre-champs V.

> # 🎯 2026-11-06 (~05:00) — GOAL « PRODUIT FINI » EN COURS (Reda, /goal) : T3b, T4, A91, A89b, A39 mesuré, COUPE EXACTE 1a — pointe vague10-theme = ca9d9bd ; 4180 = ca9d9bd
>
> **Prompt de reprise** : « Reprends depuis le bandeau 🎯 du 06/11 en tête de `docs/prompts-reprise.md` — le goal produit fini continue. »
>
> **Le fil** : `docs/atelier/plan-produit-fini.md` (phases A V1 propre → B tout Procreate sauf Animation/3D → C remise à Reda ; régime, règle d'intégration, arbitrages). Reda a donné le lead total : on ne s'arrête pas, seuls le merge `main` et la mise en ligne restent à lui.
>
> **FAIT depuis le bandeau ✅ T3b** :
> - **T4 = 5c1ef12** : la photo tient dans le champ lointain (cuite en tuile à sa place d'ordre, recuisson douce, ≤ 2 passes d'image/frame). `banc:image-lointain` 42 → 43/0. Leçon 234 (Pixi détruit le BindGroup d'une source liée détruite).
> - **A89b = 3206932** : champs de nœud HÉBERGÉS par le champ racine (un tri par order, coupures partagées). `banc:ordre-champs` 12/0, gomme-regle X bis 148 → 28.
> - **A91 = 6a755b0** : vignette d'un calque photo (cadre = chunks ∪ images).
> - **A39 mesuré dans le moteur = 0710083** : défaut réel (lame ET lasso, deux causes) ; juge `banc:a39-moteur` ; cure = coupe exacte.
> - **Coupe exacte 1a = ca9d9bd** (sous `?coupe=exacte`, ÉTEINTE par défaut) : morceau = recette du parent + région, rendu stencil ; 0/0 sur 36 cas par la porte de banc ; drapeau éteint identique à HEAD. Option (B) : pas de région dans un calque à plancher de verrou/écrêtage.
> - Constats : **A90 CONFIRMÉ (MAJEUR)** — encre invisible après un aller-retour de zoom loin de l'origine ; A91 corrigé.
>
> **EN COURS (agents, worktrees)** : `a39` → coupe exacte 1b (gestes) ; `a89b` → A90 ; `colordrop` → ColorDrop T4 (portage + garde passe 3 : 2 bloquants persist.ts) ; `t4` → invariant T3b « ≤ 1 bande/frame en tracé » (phase G de image-residence).
>
> **ENSUITE** (plan A) : T5 import à la main ; coupe exacte 1b → 2 (persistance) → 3-6 ; ColorDrop T5-T9 ; encre sous la pointe ; T6-T9 image ; interface ; Dégradé ; constats ; vrai Chrome (extension DÉCONNECTÉE depuis le 05/11 02:00). Dettes : fusion-bas BR1 instable, coût GPU réel (Chrome visible), export en vue dense plafonné (T7).

> # ✅ 2026-11-06 (~00:15) — CALQUE-IMAGE T3b LIVRÉ (résidence : bandes, budget/LRU, copie CPU rendue, préchauffage par contexte) — pointe vague10-theme = ce commit (dernier src = a263453) ; 4180 = a263453
>
> **Prompt de reprise** : « Reprends depuis le bandeau ✅ T3b du 06/11 en tête de `docs/prompts-reprise.md`. »
>
> **FAIT** :
> - **T3b = a263453** (agent implementeur-canvas, worktree `t3b`, branche `t3b-residence` poussée, fast-forward de vague10-theme) : vignette 256 = plancher résident (seule copie CPU) ; niveau haut = TextureSource sans ressource remplie en GL brut par bandes de 1 Mio (≤ 2 Mio et ≤ 2 ms/frame, 1 bande et AUCUNE allocation en tracé), mipmaps + bascule au repos ; budget 160 Mo + LRU vers la vignette (jamais une image vue) ; contexte restauré = vignettes re-téléversées, hauts redemandés, préchauffage par contexte ; capture : n'avance pas la résidence, montre les vignettes arrivées, demande la vignette d'une image jamais vue (sondes `captureAbsentes`) ; abandon d'une image morte différé ; survol sans bouton ≠ entrée ; HUD `d` « images N résidentes, X/160 Mo ».
> - Garde 3 passes (B1 allocation ~85 Mo sous la pointe ; m2-m5 ; puis export d'une image jamais affichée, abandon immédiat, onglet masqué) — tout fermé. Leçon 233.
> - `banc:image-residence` NEUF 50/0, 10 CP (rejoué par le lead) ; témoin bf11767 rouge (14 KO). Voisins : image-rendu 60/0, image-document 49/0, contexte 42/0, opacite-zoom 144/0, aplat-rendu 48/0.
>
> **GESTE DE REDA sur 4180** (pas encore de bouton d'import : T5) — console : `r = await __encre.images.importer(<base64 d'un JPEG>, 'p.jpg', 'image/jpeg')` puis `__encre.poserImage({ img: r.img, m: [0.24,0,-484, 0,0.24,-363, 0,0,1] })` ; zoomer vite sur la photo PUIS dessiner tout de suite : aucun accroc quand l'image devient nette ; `d` montre la ligne « images ».
>
> **NON JOUÉ** : coût GPU réel d'une bande de 1 Mio et de `generateMipmap` 4 096² en Chrome VISIBLE sur l'Air (`ENCRE_HEADED=1 npm run banc:image-residence`, ou geste en vrai Chrome sur 4190). Dette : budget 320 Mo jamais atteint (Chrome plafonne `deviceMemory` à 8).
>
> **ENSUITE** (critère § 6 bis) : **T4** (champ lointain : la photo disparaît en vue dense) → **T5** (import à la main, ✋ Reda) ; **A89b** et **A39** (MAJEURS) ; puis ColorDrop T4, encre sous la pointe, interface, Dégradé, dossier de gate. Worktrees restants : `ct2` (non poussée), `docs`.

> # ✅ 2026-11-05 (~10:30) — CALQUE-IMAGE T3a LIVRÉ (l'image s'affiche, ×1 → ×10¹²) + MÉNAGE (worktrees, bancs prose/gomme-echelle/mode-ligne verts) — pointe vague10-theme = ce commit (dernier src = 8b45812) ; 4180 = 8b45812
>
> **Prompt de reprise** : « Reprends depuis le bandeau ✅ T3a du 05/11 en tête de `docs/prompts-reprise.md`. »
>
> **FAIT depuis le bandeau précédent** :
> - **T3a = 8b45812** (agent implementeur-canvas, worktree `t3-image`) : maille à shader, régimes matériel/ancré, filtres Lisse/Net/Bicubique, résidence par niveaux, place d'ordre opaque/flux/Alpha Lock/legacy. `banc:image-rendu` 60/0, 14 CP ; voisins identiques. Garde 3 passes (B1 redemande sans fin, B2 fente au bord de la vue, B3/B3-bis gel en plein trait puis en plein zoom). Leçon 232.
> - **Ménage** : 51 worktrees retirés (archives `.git/sauvegardes-worktrees/2026-11-05/` + LISEZMOI ; restent `ct2` non poussée, `t3-image`, `docs`) ; `banc:prose` 1226/0 (cible « valeur » alignée sur le juge), `gomme-echelle` 17/0 (témoin confronté au pilote cb5d688), `mode-ligne` 32/0 (neutre à ≤ 0,25 px : le lissage v2 dépend de l'heure des événements) ; A39 rejoué en v2 (pire réduit, fautives nombreuses, à mesurer dans le moteur).
> - ⚠️ La branche annexe `t3-image-rendu` sur GitHub porte le WIP a8a741f de l'agent (poussée refusée non fast-forward, jamais de --force) ; le travail est sur vague10-theme.
>
> **GESTE DE REDA sur 4180** (pas encore de bouton d'import : c'est T5) — dans la console : `r = await __encre.images.importer(<base64 d'un JPEG>, 'p.jpg', 'image/jpeg')` puis `__encre.poserImage({ img: r.img, m: [0.24,0,-484, 0,0.24,-363, 0,0,1] })` ; la photo apparaît ; dessiner dessus, gommer, ⌘Z, zoomer loin sur un bord.
>
> **ENSUITE** (critère § 6 bis) : **T3b** (bandes de téléversement, budget/LRU — avant T5) → T4 (champ lointain) → T5 (import à la main) ; **A89b** (ordre entre champs de nœud) et **A39** (coupe qui perd de l'encre, à mesurer dans le moteur) — MAJEURS ; puis ColorDrop T4 (patch rangé `docs/atelier/en-attente/`), encre sous la pointe, interface, Dégradé, dossier de gate. L'extension Chrome est déconnectée depuis 02:00 (gestes en vrai Chrome en attente). Node refuse le port 4190 au `fetch`.

> # ✅ 2026-11-05 (~07:30) — « COUVERTS ? » REJOUÉS + A89 CORRIGÉ (gomme en régime exact) + CALQUE-IMAGE T3 EN COURS — pointe vague10-theme = ce commit (dernier src = d67c933) ; 4180 = d67c933
>
> **Prompt de reprise** : « Reprends depuis le bandeau ✅ couverts + A89 du 05/11 en tête de `docs/prompts-reprise.md`. »
>
> **FAIT** :
> - **Rejeu des « couverts ? »** (d67c933) : A6/A13, A33, A61 CLOS ; A84 tranche 1 couvert ; **A39 RESTE OUVERT (MAJEUR)** — `a39-releve.mjs` : la lame perd encore de l'encre (2 675/10 008 coupes), le lasso aussi (6 205/10 481). Banc de persistance : attente du bandeau mise à jour (forme courte depuis 9a2336c) → 118/0.
> - **A89 = d67c933** (worktree `.claude/worktrees/a89`) : `gomme-regle` cas X (×10¹⁵, encre d'un ancêtre en arête) rouge depuis de436de (A69, bissecté) — l'aperçu effaçait, le relâché rendait 14 755 px. L'arête se range au champ du nœud de son ancre ; l'ancre retient son nœud ; un champ de nœud vide ne fige plus la vignette. **Dette A89b MAJEURE** : X bis (surligneur plus récent de l'ancêtre sur l'arête) 28 → 148 de luminance — l'ordre ENTRE champs de nœud, chantier à concevoir avant les testeurs. Garde 2 passes. Leçon 231.
> - **Calque-image T3 EN COURS** : agent implémenteur (worktree `.claude/worktrees/t3-image`, branche `t3-image-rendu`), arrêté par la limite d'usage à 07:29 (reprise 08:10). Diff ~1 300 lignes (`src/images/rendu.ts`, `geometrie.ts`, main/layers), tsc vert ; `banc:image-rendu` 15 OK (fidélité ×1→×10¹², bords, Distort, bicubique) ; reste : ordre, perte de contexte, contre-preuve, garde. Copie de sûreté : `…/63b2c6a6-…/scratchpad/t3/t3-wip-0729.patch`. Ses serveurs : 4271-4273.
>
> **ENSUITE** : finir T3 (relancer l'implémenteur, garde, banc, commit) → **A89b + A39** (MAJEURS, critère § 6 bis) → ColorDrop T4 → encre sous la pointe → interface → Dégradé → dossier de gate. L'extension Chrome s'est déconnectée à 02:00 : les gestes en vrai Chrome reprennent quand elle revient.

> # ✅ 2026-11-05 (~02:00) — A4 VU DANS LE VRAI CHROME + A5 CORRIGÉ (gomme pixel sur un trait verrouillé) + CRITÈRE DE PROPRETÉ — session 63b2c6a6, pointe vague10-theme = ce commit (dernier src = 06d644f) ; 4180 = f1adfd3
>
> **Prompt de reprise** : « Reprends depuis le bandeau ✅ A5 du 05/11 en tête de `docs/prompts-reprise.md`. »
>
> **NOUVEAU (Reda, 05/11)** : (1) « Tu peux faire les tests toi-même sur un vrai Chrome » — Claude joue les gestes dans le Chrome de Reda par l'extension Claude in Chrome, onglet du groupe MCP, build figé servi sur **4190** (même dossier que 4180, autre origine : son document n'est pas touché) ; tracés à la vraie souris, touches réelles, zoom profond par WheelEvent sur le canvas ; butée de zoom = 10¹¹ × encre la plus profonde (tracer un trait à ×10¹¹ avant de plonger). Les bancs d'agents restent headless. Le pilote tire à ~68 000 px/s : ses traits finissent court (StreamLine) — artefact, pas un bug. (2) « Avant d'aller chercher des bêta-testeurs il faut que le produit soit propre » → **critère de propreté = `docs/atelier/inventaire-v1.md` § 6 bis** (f1adfd3), porte de P7.
>
> **FAIT** :
> - **A4 vérifié dans le vrai Chrome** : trait verrouillé né à ×2,6·10¹³ visible, épaisseur constante au zoom ×2,6 (le libre grossit).
> - **A5 = 06d644f** (worktree `.claude/worktrees/a5`, branche `a5-gomme-verrou` poussée) : reproduit dans le vrai Chrome (×0,5 et ×2,6·10¹³ : le libre coupé, le verrouillé entier). `verrouAuChamp(s)` : en chunké, le verrouillé prend la voie de la loupe (profondeur de l'`order` écrite, place au champ) ; en champ lointain couvert : sans test + AlphaFilter (état d'avant) ; Alpha Lock + verrou exclu ; legacy inchangé. `banc:gomme-verrou-epaisseur` NEUF 18/0, témoin 64 → 64 ; non-régression identique au témoin (verrou-profond 30/0, verrou-gomme 10/0, gomme-ordre 5/0, gomme-fusion 39/0, opacite-zoom 144/0, gomme-echelle 16/1 préexistant). Garde : 3 passes (champ lointain, AlphaFilter), RAS. Leçon 230 ; dette **A88**. Vérifié aussi dans le vrai Chrome sur le build patché.
>
> **GESTE DE REDA sur 4180** : allumer le verrou (k), tracer, passer la gomme (mode pixel) en travers : le trait verrouillé est coupé comme un trait libre, pendant le geste et après ; zoomer : le trou tient et le trait garde son épaisseur.
>
> **ENSUITE** (inventaire § 6, sous le critère § 6 bis) : rejouer les « couverts ? » (A6/A13 banc:gomme-regle, A33, A39 a39-releve.mjs, A61) — EN VRAI CHROME autant que possible ; (3) calque-image T3 ; (4) ColorDrop T4 ; (5) encre sous la pointe dès la 1re image ; (6) interface ; (7) Dégradé ; (8) dossier de gate. Ménage : worktrees anciens, banc de prose, rouges préexistants gomme-echelle/mode-ligne.
> **Technique** : 4180 et 4190 servis depuis `…/1fbef666-…/scratchpad/build-reda` (rebâti sur f1adfd3 depuis l'arbre principal).

> # ✅ 2026-11-04 (~23:30) — TRI DES CONSTATS + A35 NON REPRODUIT + A4 CORRIGÉ (trait verrouillé né en profondeur) — session 63b2c6a6, pointe vague10-theme = ce commit (dernier src = b77d789) ; 4180 = b77d789
>
> **Prompt de reprise** : « Reprends depuis le bandeau ✅ Tri + A4 du 04/11 en tête de `docs/prompts-reprise.md`. »
>
> **FAIT** :
> - **Inventaire V1 § 6, étape 1 = 78c0cc8** : tri en tête de `docs/atelier/constats.md` (le tableau n'était plus tenu depuis le 01/10) — ~40 constats clos cités par leur commit, 5 « couverts ? » à rejouer (A6/A13, A33, A39, A61), ouverts classés BLOQUANT / MAJEUR / mineur.
> - **A35 NON REPRODUIT** (Chrome 156) : `banc:export-bouton` NEUF (variantes `pw-intercepte`, `pw-refuse`, `cdp-brut`, `pw-fichier`) — 25 000 et 100 000 traits, Chrome sans Playwright, et le document RÉEL de la séance 1 (`.atelier/seance-1/atelier-seance-1-final.encre`, 24 596 traits, 25 calques) exporté 3 fois au bouton : navigateur vivant à chaque fois. Rétrogradé « à surveiller » (le plantage du 29/09 = Chrome 154 piloté après 70 min de pertes de contexte A30, cause corrigée 32b94b2).
> - **A4 = b77d789** (worktree `.claude/worktrees/a4`, branche `a4-verrou-profond` poussée) : un trait à épaisseur VERROUILLÉE tracé à ×10¹²/×10²⁰/×10⁴⁰ donnait 0 px. `echelleVerrou(s)` (zoom de la vue au nœud du trait) pour le seul facteur du verrou dans `tessOptionsFor` ; `bornesVue(nd, 32)` par nœud dans la passe `lockedStrokes` de `refreshVisible`. Garde : PASSE (1 passe). `banc:verrou-profond` NEUF : témoin 0 px → **30 OK / 0 KO, 1 CP** (chunké + legacy). NR : verrou-gomme 10/0, naissance-profonde 44/0, symetrie-profonde 521/0 ; gomme-echelle 16/1 et mode-ligne 29/3 IDENTIQUES au témoin (prémisses de témoins figés). Leçon 229. Suites : A87 (export vectoriel d'un trait profond en unités de racine), A50 élargi (NaN au-delà de 32 étages).
>
> **Décision de Claude (lead)** : A4 traité comme BLOQUANT (le verrou d'épaisseur en zoom profond est une fonction de base) ; au-dessus de son nœud, un trait verrouillé profond n'est pas rendu — comme tout trait profond (seuls le nœud de la caméra et ses ancêtres le sont).
>
> **GESTE DE REDA sur 4180** : zoomer très loin (au-delà de ×10¹², le HUD affiche un étage ≥ 1), allumer le verrou d'épaisseur (touche k), tracer : le trait se voit, de la même épaisseur qu'un trait sans verrou ; zoomer encore : il garde son épaisseur à l'écran.
>
> **ENSUITE** (inventaire § 6) : A5 (gomme pixel sur un trait verrouillé) puis rejouer les « couverts ? » ; (3) calque-image T3 ; (4) ColorDrop T4 ; (5) encre sous la pointe dès la 1re image ; (6) interface ; (7) Dégradé ; (8) dossier de gate. Nettoyer les worktrees (`a4` et les anciens, liste `git worktree list`). Serveurs de banc de la session sur 4262 (témoin 510f93f) et 4263 (A4) : à tuer par le port.
> **Technique** : 4180 servi depuis `…/1fbef666-…/scratchpad/build-reda` (worktree `scratchpad/wt-reda`, detached b77d789).

> # ✅ 2026-11-04 (~22:15) — COULEURS T11c + T11d LIVRÉES (Color Companion réduit ; pipette au maintien) — session 5d172cb2 (/goal « toute la suite »), pointe vague10-theme = ce commit ; 4180 = 510f93f
>
> **Prompt de reprise** : « Reprends depuis le bandeau ✅ T11c + T11d du 04/11 en tête de `docs/prompts-reprise.md`. »
>
> **FAIT** :
> - **T11c = 5f606ef** (§ B9, worktree `.claude/worktrees/t11c`, branche `t11c-compagnon` poussée). La fenêtre flottante Couleurs devient le Companion RÉDUIT de Procreate : 232 de large (contenu 206), barre de 28 au titre 13/600 qui suit l'onglet, ✕ de 20 ; Disque et roue Ø 196, champ Classique à 206 (géométrie de DESSIN inchangée, taille d'AFFICHAGE retaillée dans `poserDetache` — registre `surfacesCompagnon`) ; onglets en icônes 40 × 40 (nom en aria-label) ; ni ligne de titre ni paire P/S sur les vues de couleur, « + » seul sur Palettes ; Historique + pied masqués hors Palettes, qui montre l'Historique en tête ; carte Hexadécimal qui passe à la ligne à 160 %. Garde : BLOQUE (fenW codait 362 : la fenêtre collée à droite reculait au rechargement) puis PASSE ×3 sur le code exact (empreinte 0d06e226…). banc:compagnon-reduit NEUF 4cb40f3 **4 OK / 16 KO → 20 OK / 0 KO, 3 CP**. NR 0 KO : panneaux 364 (il a trouvé la carte hexa coupée à 160 %, corrigée), couleurs-360 61 (cote (F) 362 → 232 ; 1 non joué connu), couleurs-t8 50, palettes-cartes 45 (1 non joué connu), depot-palettes 20, popover-geste 12, panneaux-clavier 36, barre-etroite 65 ; prose 1226 / 2 KO **identiques sur la base** (prémisse d'une contre-preuve typographique du Studio, préexistante — à réparer dans le banc).
> - **T11d = 510f93f** (§ C, worktree `.claude/worktrees/t11d`, branche `t11d-pipette-maintien` poussée). Préférences › Gestes : « Pipette au maintien » (ÉTEINTE d'usine) + « Délai de la pipette » (500 ms, 200-1 500, libellé du délai effectif). Brosse posée qui n'a JAMAIS bougé (seuil Tremblement de QuickShape, horloge du posé + ancre) pendant le délai → point abandonné (aucun pas), loupe annulaire sous la pointe qui la suit, relâché SUR LA TOILE = prélève (chemin de ⌥clic) ; Échap, pointercancel, blur, second doigt, relâché sur l'interface : rien. Délai borné 50 ms sous QuickShape. Déclencheur dans le ticker derrière un booléen (rien par pointermove). Garde : BLOQUE (l'ancre seule ne prouvait pas « jamais bougé » : un trait revenu sur son départ aurait été détruit — leçon 228), PASSE, PASSE (empreinte 36299e0c…, contenu identique après replacement sur T11c). banc:pipette-maintien NEUF 4cb40f3 **7 OK / 6 KO → 13 OK / 0 KO, 2 CP**. NR 0 KO : pipette-anneau 26, quickshape 12 (un KO de dérive lente sous charge, rejoué seul 12/0 ×2), qs-modificateurs 69 (1 CP ratée + 2 non joués identiques sur la base), gestes-interrompus 27, panneaux-clavier 36 ; build COMBINÉ T11c+T11d rejoué vert.
>
> **Décisions de Claude (lead), à revoir au ressenti** : T11c — pas de paire P/S dans le compagnon (comme Procreate ; pastille de la barre + touche X) ; surfaces réduites par l'affichage (crénelage léger possible des réticules) ; ordre du Tab qui suit le DOM sur Palettes. T11d — brosse seulement (pas la gomme) ; seuil d'immobilité = celui de QuickShape ; 500 ms ; aucun message à l'ouverture (la loupe suffit) ; un contact d'un autre type est avalé (paume sous le stylet). Non couvert : Wacom réel, iPad, vrai blur.
>
> **GESTE DE REDA sur 4180** : (a) ouvrir Couleurs et tirer la poignée grise : la fenêtre est petite (disque réduit, onglets en icônes, pas d'historique) ; onglet Palettes : l'historique est en haut ; ✕ : le grand panneau revient. (b) Actions › Préférences › Gestes : allumer « Pipette au maintien » ; dessiner un trait bleu, prendre le rouge, puis appuyer SANS BOUGER une demi-seconde sur la toile : la loupe paraît, glisser sur le bleu, lâcher : la couleur devient le bleu, aucun point posé.
>
> **ENSUITE** : l'INVENTAIRE V1 est FAIT (`docs/atelier/inventaire-v1.md`, même soirée) — la suite est son § 6 : (1) tri de `constats.md` contre `git log`, (2) les BLOQUANTS du tri, A35 d'abord, (3) calque-image T3 (l'image s'affiche), (4) ColorDrop T4 (patch rangé + 4 points de garde), (5) encre sous la pointe dès la 1re image, (6) interface : Sélection/Transformation à deux étages → Galerie plein écran → Texte → Guides → Ajustements → Actions à icônes → QuickMenu, (7) Dégradé, (8) dossier de gate ; réparer la prémisse typographique du banc prose ; nettoyer les worktrees `t10`, `t11a`, `t11b`, `t11c`, `t11d`, `scratchpad/wt-base`, `scratchpad/wt-sans`.
> **Technique** : 4180 servi depuis `…/1fbef666-…/scratchpad/build-reda` (worktree `scratchpad/wt-reda`, detached 510f93f), http.server --directory ; tombe au redémarrage → procédure du bandeau 🎨. Hook bash : une commande de poussée git qui contient le mot de la branche principale (même dans « maintien ») est refusée — pousser par une commande séparée, sans ce mot.

> # ✅ 2026-11-04 (~17:00) — CALQUES T11b LIVRÉE (O tenu + glisser = opacité du calque ; appui long sur la pastille = couleur précédente) — session 5d172cb2, pointe vague10-theme = ce commit ; 4180 = 1a4104c
>
> **Prompt de reprise** : « Reprends depuis le bandeau ✅ T11b du 04/11 en tête de `docs/prompts-reprise.md`. »
>
> **FAIT** : **T11b = 1a4104c** (Claude, worktree `.claude/worktrees/t11b`, branche `t11b-o-pastille` poussée ; § A5 raccourci + § B10). (1) `O` tenu (sans modificateur, hors saisie) montre la barre « Opacité du calque · N % » dans la voie haute ; posé + glisser horizontal = opacité du calque actif, 400 px = 100 %, pas de 1 %, aperçu direct, relâché = 1 pas ; Échap/pointercancel/blur = rendu ; ⌘Z/⌘⇧Z refusés et dits pendant le glisser (clavier ET crochets) ; ⌘ désarme O ; second pointeur avalé ; nouveau module `src/opacite-o.ts`, aide-mémoire « O + glisser ». (2) Pastille couleur : tap = panneau AU RELÂCHÉ ; tenir 500 ms immobile = couleur précédente (plus récente de l'History ≠ courante, aller-retour retenu, oublié si la couleur change ailleurs), panneau fermé, toast ; History vide / choix ciblé = refus dit. Garde hot-path-guard : **PASSE, BLOQUE, PASSE** (3 passes ; le bloquant = ⌘Z clavier hors de `onUndo`, leçon 227 ; dernière passe sur le code exact, empreinte 773465e4…). banc:opacite-o-pastille NEUF : 54959c2 **12 OK / 9 KO** → **21 OK / 0 KO, 3 CP**. NR 0 KO sur le build du commit : popover-geste 12, couleurs-360 61 (1 non joué connu, fenêtre visible), couleurs-t8 50, palettes-cartes 45 (1 non joué connu, build saboté), opacite-calque-clavier 20, panneaux-clavier 36, calques-gestes 33, panneaux 364. Leçon 227.
>
> **Décisions de Claude (lead), à revoir au ressenti** : 400 px pour 0 → 100 % ; barre visible tant que O est tenu ; panneau couleur au relâché (Procreate) ; « précédente » = History ; le clic droit sur la pastille n'ouvre plus le panneau. Mineur laissé : Échap pendant le glisser O peut d'abord fermer un menu ouvert (un second Échap annule). Non couvert : blur réel (headless), second pointeur réel, iPad (appui long Safari).
>
> **GESTE DE REDA sur 4180** : (a) tenir la touche O : la barre « Opacité du calque » paraît ; sans lâcher O, cliquer sur la toile et glisser vers la gauche : le calque pâlit, relâcher ; ⌘Z rend l'opacité. (b) dessiner avec deux couleurs l'une après l'autre, puis TENIR la pastille de couleur (en haut à droite) une demi-seconde : la couleur d'avant revient, sans ouvrir le panneau ; la tenir encore : retour.
>
> **ENSUITE** : T11c (Companion réduit, B9 — géométrie `VUE_W` à deux tailles), puis T11d (pipette au maintien, option éteinte par défaut, C), puis l'INVENTAIRE V1 promis à Reda. Nettoyer les worktrees `t11a`, `t11b`, `t10`, `t10b`, `scratchpad/wt-base`, `scratchpad/wt-sans`.
> **Technique** : 4180 servi depuis `…/1fbef666-…/scratchpad/build-reda` (worktree `scratchpad/wt-reda`, detached 1a4104c), http.server --directory ; tombe au redémarrage → procédure du bandeau 🎨.


> # ✅ 2026-11-04 (~15:45) — CALQUES T11a LIVRÉE (gestes de la liste : mini-rangée +N, pincer-fusionner, Layer Select au clic droit) — session 5d172cb2 (/goal T11a), pointe vague10-theme = d6ad7da ; 4180 = d6ad7da
>
> **Prompt de reprise** : « Reprends depuis le bandeau ✅ T11a du 04/11 en tête de `docs/prompts-reprise.md`. »
>
> **FAIT** : **T11a = d6ad7da** (fait par Claude en worktree `.claude/worktrees/t11a`, branche `t11a-gestes` poussée ; spec § A7). (1) MINI-RANGÉE : fantôme du glisser réduit à 60 % autour du point tenu (`rowdrag` pose `--prise-x/y`, seule la feuille des Calques les lit), pastille « +N » sur un lot (`data-lot`), espace de dépôt PLEIN `--accent-voile` sans pointillé ; palettes/pellicule inchangées. (2) PINCER-FUSIONNER : `wheel` + ctrl (deltaY > 0) au-dessus de la liste, deux calques choisis ou plus → rangées tassées vers leur centre, « prêtes » au seuil 60 px, fin après 200 ms sans événement = « Fusionner » du menu de lot (un pas d'annulation) ; court / écarté / molette à crans / Échap / posé / repli / liste refaite (leçon 226) = annulé sans effet ; un seul calque = refus dit (crochet `onRefus`) ; fusion refusée pendant un geste de toile. (3) LAYER SELECT : clic droit (bouton 2, souris ou bouton latéral du stylet) sur la toile → popover 220 au point, calques VISIBLES sous le curseur du dessus vers le dessous (`pileSousPointe`, verrouillés compris via `avecVerrouilles`), vignette 44×28 + nom ; clic ou Entrée = actif (sélection multiple quittée) ; vide = message ; un posé sur la toile le referme SANS dessiner (`panel.fermeAuPose()`) ; Échap le referme et rien d'autre. Garde hot-path-guard : **PASSE en 2 passes** sur le code exact (empreinte du diff src+index.html bc69bb94…) — 1re passe PASSE avec mineurs, 1/2/4 corrigés (liste refaite pendant le pincement → annulé ; Entrée/Espace au clavier sur le popover ; conversion morte), 2e passe PASSE. banc:calques-gestes NEUF : 76c91d5 **12 OK / 16 KO** → d6ad7da **33 OK / 0 KO, 5 CP 0 ratée**. NR sur le build du commit, 0 KO : calques-balayage 52, calques-menu 73, calques-echelle 48, lot-calques 39, visee-calques 14, depot-calques 38, panneaux-clavier 36, opacite-calque-clavier 20 (pas de banc quickmenu dans le dépôt). tsc vert. Leçon 226.
>
> **Décisions de Claude (lead), à revoir au ressenti** : déclencheur de Layer Select = clic droit (⌥ = pipette, ⌘clic = trait de dessous, QuickMenu sur q) ; popover SOMBRE comme nos menus (le clair de Procreate vient de son thème clair) ; « +N » = calques EN PLUS de celui tenu ; pas de pastille sur l'entête de groupe (elle dit déjà son compte) ; le pincement fusionne la SÉLECTION et non la plage entre deux rangées (le trackpad ne dit pas quelles rangées sont pincées) ; seuil 60 px. Mineurs de la garde laissés : ctrl + défilement FLUIDE au-dessus de la liste se lit comme un pincement (même prédicat que nav.ts) ; lot entièrement dans des groupes repliés = fusion sans tassement visible ; après une annulation par liste refaite, la suite du même pincement repart comme un geste neuf ; Entrée sur le popover avec une sélection au lasso vivante valide aussi la sélection (comme les autres menus du panneau) ; le popover ne prend pas le focus à l'ouverture. Non couvert : Safari (pincement en `gesture*`, pas en `wheel`), iPad, vrai trackpad (le banc fabrique des `wheel` ctrl par CDP), clic droit PENDANT un trait au stylet réel.
>
> **GESTE DE REDA sur 4180** : (a) ouvrir Calques, tenir une rangée et la glisser : elle rapetisse sous le curseur et un espace bleu plein s'ouvre ; ⌘clic deux autres rangées puis en glisser une : pastille « +2 ». (b) ⌘clic une seconde rangée, puis PINCER (deux doigts qui se rapprochent) sur le trackpad au-dessus de la liste : les deux rangées se rejoignent, relâcher = fusionnées ; ⌘Z les rend. (c) dessiner sur deux calques qui se croisent, puis CLIC DROIT sur le croisement : la liste des deux calques s'ouvre au curseur ; cliquer celui du dessous = il devient actif.
>
> **ENSUITE** : T11b (touche O + barre d'opacité, Companion réduit, appuis longs — le reste de T11), puis l'INVENTAIRE V1 promis à Reda. Nettoyer les worktrees `t11a`, `t10`, `t10b`, `scratchpad/wt-base`, `scratchpad/wt-sans`.
> **Technique** : 4180 servi depuis `…/1fbef666-…/scratchpad/build-reda` (worktree `scratchpad/wt-reda`, detached d6ad7da), http.server --directory ; tombe au redémarrage → procédure du bandeau 🎨.


> # ✅ 2026-11-04 (~12:45) — T10 BIS : LE CAS « FENÊTRE QUITTÉE » DE COULEURS-360 JOUÉ EN CHROME RÉEL — ROUGE, CORRIGÉ — session 1fbef666 (/goal T10), pointe vague10-theme = ce commit ; 4180 = ce commit
>
> **Prompt de reprise** : « Reprends depuis le bandeau ✅ T10 bis du 04/11 en tête de `docs/prompts-reprise.md`. »
>
> **FAIT** : Reda a autorisé une fenêtre Chrome visible (04/11) pour le seul cas NON JOUÉ des non-régressions de T10, couleurs-360 (M). Deux pièges d'instrument levés dans le banc : Playwright émule le focus de chaque page (aucun blur de fenêtre, même fenêtre visible) → `Emulation.setFocusEmulationEnabled` coupé, et le départ se fait vers une AUTRE APP (Finder par osascript) puis retour (`ENCRE_HEADED=1` seulement ; headless inchangé). Joué, le cas est **ROUGE sur a0fb60f ET sur d0b6405** (défaut ANTÉRIEUR à T10) : disque cliqué, une touche frappée (Chrome passe `:focus-visible` à vrai), fenêtre reprise → → changeait la couleur (#a5453e → #a5443d) au lieu de pousser la sélection. **Correctif** `brancherClavier` (src/palette.ts) : au blur d'un départ de fenêtre (`document.hasFocus()` faux) la modalité est gardée et restituée au focus de retour, oubliée au premier geste (pointerdown/keydown en capture). Garde hot-path-guard : **PASSE** en 1 passe sur le code exact (empreinte du diff src 84d8194c…), 2 mineurs non bloquants notés (retour par clic ailleurs dans un ordre d'événements non observé sur Chrome macOS ; focus programmatique d'une surface — aucun aujourd'hui). couleurs-360 Chrome réel : a0fb60f 61/1 KO, d0b6405 61/1 KO → correctif **62 OK · 0 KO · 10 CP 0 ratée**. NR headless sur le build corrigé, 0 KO : panneaux-clavier 36, calques-balayage 52, calques-menu 73, calques-echelle 48, lot-calques 39, visee-calques 14, depot-calques 38, depot-palettes 20, couleurs-t8 50, palettes-cartes 45 (contre-preuve sur build saboté — garde ET filtre detail>1 retirés), opacite-calque-clavier 20. Leçon 225 (un NON JOUÉ cachait un vrai rouge ; émulation du focus ; boucle de bancs sous bash = 11 « exit 0 » sur journaux vides).
>
> **Rejoué sur le build DU COMMIT 140862a** (copie de 4180 servie sur 4260) : couleurs-360 Chrome réel 62 OK · 0 KO (le cas (M) joué : blur 1, focus 1, focus rendu au disque) ; les 11 NR headless identiques, 0 KO (palettes-cartes 45 avec contre-preuve sabotée). Instrument : un passage sur deux, Chrome a rendu le focus à la fenêtre mais PAS au disque (`disque: 0`, rendu NON JOUÉ, pas KO) — rejouer une fois avant de conclure.
>
> **Décision de Claude (lead)** : un retour de fenêtre rend la modalité d'AVANT le départ (au clavier si la surface avait été atteinte au Tab, à la souris sinon) — comme si la fenêtre n'avait jamais été quittée.
>
> **GESTE DE REDA sur 4180** : ouvrir Couleurs, le détacher (tirer la barre grise), cliquer une fois dans le disque, entourer un trait au lasso, passer sur une autre app puis revenir, appuyer sur → : le trait bouge, la couleur ne change pas.
>
> **ENSUITE** : inchangé (bandeau ✅ T10 ci-dessous) — T11, puis l'INVENTAIRE V1 promis à Reda. Nettoyer aussi les worktrees `t10b`, `scratchpad/wt-base`, `scratchpad/wt-sans`.


> # ✅ 2026-11-03 (~23:00) — CALQUES ET COULEURS T10 LIVRÉE (clavier et lecteur d'écran des deux panneaux) — session 1fbef666 (/goal), pointe vague10-theme = d0b6405 ; 4180 = d0b6405
>
> **Prompt de reprise** : « Reprends depuis le bandeau ✅ T10 du 03/11 en tête de `docs/prompts-reprise.md`. »
>
> **FAIT** : **T10 = d0b6405** (fait par Claude en worktree `.claude/worktrees/t10`, branche `t10-clavier` poussée). Liste des calques = UNE listbox « Calques » au Tab, option courante = calque actif (`aria-activedescendant`) ; ↑/↓ Début/Fin = actif, ⌥↑/⌥↓ = déplacer (le lot en multi-sélection), Espace = visibilité, Entrée = menu d'options focalisé (↑/↓ y circulent, Échap rend la liste), F2 = renommer ; seulement au clavier (tout posé rend les flèches à l'app ; la liste n'est pas une saisie, `data-touches-propres` dans champs.ts). Menu de lot au clavier par le chevron. ARIA des rangées (option, labelledby, describedby avec sous-libellé, « Masqué », groupe), case « Visible — <nom> », lettre « Mode …, opacité … % », fond = bouton. Au Tab, seules les commandes de l'actif. Espace coche une case œil atteinte au Tab (défaut d'avant : il allait au pan). Couleurs : tabpanel nommé par son onglet, Disque et champ Classique en `slider` qui disent la couleur entière. Garde hot-path-guard : BLOQUE, BLOQUE, PASSE (3 passes) sur le code exact (empreinte du diff src+index.html e84ac69a… = `git diff a0fb60f d0b6405`). banc:panneaux-clavier neuf (version du commit) : a0fb60f 8 OK / 28 KO → d0b6405 36/0 (build tiré du commit). NR sur le build du commit, 0 KO partout : calques-balayage 52, calques-menu 73, calques-echelle 48, lot-calques 39, visee-calques 14, depot-calques 38, depot-palettes 20, couleurs-360 61 (1 non joué : fenêtre quittée — injouable en headless, essayé : minimiser, émulation du focus, autre contexte, aucun ne rend blur/focus ; exige une fenêtre Chrome visible, interdite ; identique sur a0fb60f, et T10 n'ajoute que des lignes à palette.ts, aucune dans brancherClavier ni ses écouteurs focus/blur), couleurs-t8 50, palettes-cartes 45 (complet : contre-preuve jouée sur un build sabotage sans la garde du double-clic, ENCRE_SANS_GARDE, 8 CP 0 ratée), opacite-calque-clavier 20. Leçon 224 (modalité « au clavier » qu'aucun posé ne relâche).
>
> **Décisions de Claude (lead), à revoir au ressenti** : anneau de focus BLANC rentré de 4 px sur la rangée active (la spec disait accent décalé de 2 : invisible sur l'aplat d'accent, écrêté par la liste) ; ↑/↓ quittent la sélection multiple comme un clic ; ⌥↑/⌥↓ déplacent tout le lot ; membres d'un groupe replié sautés, entête de groupe hors des options ; Disque et champ en `slider` (pas de curseur 2D en ARIA), valeur numérique = luminosité. Non couvert : VoiceOver réel (le banc lit les attributs, pas la voix), Safari, iPad avec clavier ; menu de GROUPE jamais ouvert au clavier (pas de chemin clavier vers l'entête).
>
> **GESTE DE REDA sur 4180** : voir le message de Claude du 03/11 ~23:00 (Tab jusqu'à la liste des calques, flèches, ⌥ flèches, Espace, Entrée, F2 ; puis le panneau Couleurs au Tab).
>
> **ENSUITE** : T11 (mini-rangée, pincer-fusionner, Layer Select, touche O, Companion réduit, appuis longs) ; puis l'INVENTAIRE V1 promis à Reda (remettre à jour `docs/atelier/feuille-de-route-finalisation.md` depuis git log — non cochée depuis début octobre —, études UI n° 3 et 4 sans tranche marquée livrée, P7 vers les testeurs) ; B59-ter ; bancs instables ; arbitrages en attente (saut au lâcher du cache de scène, thèmes du papier, export/import des palettes). Nettoyer les worktrees `.claude/worktrees/a62*`, `agent-a10a129826df5bf6a`, `t10`.
> **Technique** : 4180 servi depuis `…/1fbef666-…/scratchpad/build-reda` (worktree `scratchpad/wt-reda`, detached d0b6405), http.server --directory ; tombe au redémarrage → procédure du bandeau 🎨.


> # ✅ 2026-11-03 (~15:20) — CALQUES T7 LIVRÉE (balayages ← → dans le panneau Calques) — session 1fbef666 (/goal), pointe vague10-theme = 8364553 ; 4180 = 8364553
>
> **Prompt de reprise** : « Reprends depuis le bandeau ✅ T7 du 03/11 en tête de `docs/prompts-reprise.md`. »
>
> **FAIT** : **T7 = 8364553** (implémenteur en worktree `.claude/worktrees/agent-a10a129826df5bf6a`, branche `t7-balayages` poussée). Balayer une rangée de calque → (≥ 32 px) = sélection secondaire (même chemin que ⌘clic, retour élastique 150 ms, aplat A3 bleu 0,32 sans liseré) ; ← = rangée décalée de 240 px sur Verrouiller/Déverrouiller · Dupliquer · Supprimer (mêmes fonctions que le menu), une seule ouverte, refermée sans effet par un posé ailleurs, →, Échap, le repli, un ⌘Z ; trackpad horizontal à deux doigts = idem, une fois par geste. Verrou de direction OPT-IN dans `rowdrag.ts` (8 px, axe dominant) : palettes et entêtes de groupe inchangés bit pour bit. Garde hot-path-guard : PASSE en 3 passes sur le code exact (empreinte du diff src+index.html 5b291a02…), mineurs corrigés. banc:calques-balayage db2751b 19/15 KO → 52/0 ; NR identiques avant/après (depot-calques 38, depot-palettes 20, calques-menu 73, calques-echelle 48, lot-calques 39, visee-calques 14, palettes-cartes 45). Leçon 223 (nettoyage sur `transitionend` jamais couru sous `display: none`).
>
> **Décisions de Claude (lead), à revoir au ressenti** : égalité des axes → le vertical gagne (un glisser vertical de 7 px devient un clic) ; Verrouiller depuis la case ne pousse aucun pas d'historique (comme le menu) ; → sur le calque actif = rien (comme ⌘clic) ; « Supprimer (N) » en sélection multiple ; trackpad au sens du défilement naturel de macOS. Non couvert : multi-touch simultané, mode gaucher, Safari iPad, trackpad sans défilement naturel ; mineur 3 de la garde gardé (un nouveau geste trackpad < 200 ms après l'inertie du précédent est avalé).
>
> **GESTE DE REDA sur 4180** : voir le message de Claude du 03/11 ~15:20 (balayer à droite = sélectionner, à gauche = trois cases, trackpad, Wacom, iPad).
>
> **ENSUITE** : T10 clavier/ARIA des panneaux Calques et Couleurs, T11 (mini-rangée, pincer-fusionner, Layer Select, touche O, Companion réduit, appuis longs) ; B59-ter ; bancs instables ; arbitrages en attente (saut au lâcher du cache de scène, thèmes du papier, export/import des palettes). Nettoyer les worktrees `.claude/worktrees/a62*` et `agent-a10a129826df5bf6a`.
> **Technique** : 4180 servi depuis `…/1fbef666-…/scratchpad/build-reda` (worktree `scratchpad/wt-reda`, detached 8364553), http.server --directory ; tombe au redémarrage → procédure du bandeau 🎨.


> # ✅ 2026-11-03 (~04:30) — CHANTIER A62 CLOS (Verrou alpha et écrêtage qui survivent à la fusion) — session 1fbef666 (/goal), pointe vague10-theme = de029f7 (dernier src = faa8690) ; 4180 = de029f7
>
> **Prompt de reprise** : « Reprends depuis le bandeau ✅ du 03/11 en tête de `docs/prompts-reprise.md`. »
>
> **FAIT (garde bloquante + banc rejoué par Claude, rouge avant / vert après, un commit, poussé par le hook — compte gh actif redevenu RbenAndarta)** :
> - **B3 = 10e7be5** — meshes individuels (loupe, glissement, doux, aperçu de découpe, vignettes, pipette). Garde : son bloquant de 1re passe était un faux positif (Pixi trie un parent dès un zIndex ≠ 0, leçon 218).
> - **B4 = 0726749** — tuiles du champ lointain : étiquette d'ère sur 7 bits, BIT_BASE au bit haut.
> - **B5 = 5f052e9** — export PNG (vue ET tout le dessin) et rejeu : déjà justes depuis B2, preuves au banc (rouges sur B1). Rien à corriger. Banc renforcé **a56410c** (garde : témoin positif — le trait verrouillé doit rester PEINT —, borne basse de « tout le dessin »).
> - **B6 = 01727d2** — « Fusionner vers le bas » (et le lot) de nouveau permis avec du Verrou alpha : la fusion pose le plancher de verrou. Refus au 127e plancher ; planchers FANTÔMES d'une fusion annulée recomptés sur les objets vivants (leçon 220).
> - **B4 bis = 4ae4f15** — tuiles : l'étiquette compte les SEUILS vivants (les fantômes n'usent plus rien, même intercalés).
> - **B7 = faa8690** — fusionner la BASE d'un écrêté resté hors fusion : l'écrêté reçoit un plancher d'écrêtage (masque restreint par marqueurs de couleur, tuiles, cuisson, duplication, persistance, compactage). Marqueurs inertes ignorés au rendu et au cache de tracé (corrige aussi B3). Leçon 221.
>
> **Décisions** :
> - de Reda (03/11) : brouillon IA à encre verrouillée validé « comme tracé à la main » (plancher 0) ; refus au 127e : « Fusion impossible : avec cette fusion, « X » dépasserait 126 fusions avec du Verrou alpha ou de la gomme — le dessin changerait en dézoom. Réunis-les avec « Combiner vers le bas (groupe) ». » ; refus restant de l'écrêté verrouillé : « « X » est écrêté et porte de l'encre posée sous Verrou alpha — fusionné dans sa base, ce Verrou alpha n'aurait plus d'encre sur laquelle se poser. Retire son écrêtage ou son Verrou alpha, ou réunis-les… ».
> - de Claude (Reda a donné le lead le 03/11, « prends toutes les décisions ») — **VALIDÉES PAR REDA le 03/11 (les trois « Garder »)** : B7 limité à la fusion SIMPLE (le lot et Aplatir gardent le refus de l'écrêté hors fusion) ; chaîne MÊLÉE (un écrêté neuf sans plancher posé sur une base fusionnée) approchée au dézoom ; plancher d'écrêtage DORMANT après un désécrêtage (revient au réécrêtage sur la même base) ; une passe de base de plus par frame pour ces seules chaînes (à mesurer sur l'Air).
>
> **Nommé, hors A62** : l'export VECTORIEL (PDF/SVG) ignore Verrou alpha et plancher (l'app le dit dans l'inventaire d'export) ; l'import d'un `.encre` ne plafonne pas les planchers ; B27a (loupe en zoom profond, cran 19) intermittent préexistant, sensible à la charge.
>
> **GESTE DE REDA sur 4180** (http://localhost:4180 ou http://192.168.1.11:4180) : voir le compte rendu de fin de session (même texte que le message de Claude du 03/11).
>
> **ENSUITE** : T7 balayages, T10 clavier/ARIA, T11 (`docs/ui-procreate/2-calques-couleurs.md` § D) ; B59-ter ; bancs instables (fusion-bas BR1, effets-zoom) ; arbitrages en attente : saut au lâcher du cache de scène, thèmes du papier, export/import des palettes. ⚠️ `docs/atelier/feuille-de-route-finalisation.md` n'est plus cochée depuis début octobre.
> **Technique** : 4180 servi depuis `/private/tmp/claude-501/…/1fbef666-7f61-46fc-881e-972a288a7702/scratchpad/build-reda` (worktree `wt-reda`, detached faa8690) — tombe au redémarrage → procédure du bandeau 🎨. Worktrees de la session : `.claude/worktrees/a62b|a62t|a62x|a62d|a62e` (branches poussées, à nettoyer). Piège : `env X=… node` ne transmet rien dans ce shell (leçon 219).


> # ⏸️ 2026-10-16 (~01:40) — PAUSE (Reda) — session a0019ff6 : 6 commits sur vague10-theme, pointe = aff6426 (A62 B2) ; 4180 = aff6426 ; A62 B3 en vol NON committé dans `.claude/worktrees/a62b`
>
> **Prompt de reprise** : « Reprends le mandat depuis le bandeau ⏸️ du 16/10 en tête de `docs/prompts-reprise.md`. »
>
> **FAIT cette session (garde bloquante + banc rejoué par Claude + un commit, poussés avec le helper RbenAndarta)** :
> - **Petit écran 2 = 3d78510** (banc:petit-ecran 39/0/8).
> - **A62 tranche A = 6a04911** — refus de fusion qui ferait migrer un Verrou alpha ou un écrêtage (banc:a62-refus 9/9 → 18/0). À trancher par Reda : valider un brouillon à encre verrouillée est refusé (`verrou`). Soupçon : copie au lasso d'un trait verrouillé vers un calque neuf → invisible.
> - **B59-quater = db5eff3** — devis d'export juste sur traits courbes zoomés (export-zoom 125/14 → 139/0). Dettes : refus immédiat sur borne basse (~25 s à 100 000 traits), gros trait compté d'un bloc (43 ms), « Calcul du devis… » après un échec.
> - **CACHE DE SCÈNE tranche 1 = 8a9f425** — en chemin DIRECT, le contenu rendu une fois dans le RT MSAA pendant un tracé ; frame de geste Retina 116,7 → 16,7 ms (N=250 ×1000), 1 183 → 16,7 ms (N=2500 ×1000) ; repos au bit. Garde 2 passes (B1 `ajusterRTs`, B2 retrait de la pose dans le filet). banc:cache-scene 0/3 → 45/0/5. **À ARBITRER PAR REDA au ressenti sur 4180** : liseré d'arêtes pendant le tracé + saut au lâcher (107 px ≤ 40/255 à ×1 dpr 2). Pour le voir : `?seed=1`, 250 traits en étoile, ×10/×1000, touche `d`, `__encre.cacheTrace.stats()`. Tranche 2 : composite (calque actif sommital), libération du RT, vues étrangères ; pan/zoom dense = remède (D).
> - **A62 B1 = b34b3b6** — `plancherVerrou` au document (persistance v2 seulement s'il est posé, recalages), rien de visible (banc:plancher-verrou 5/6 → 13/0).
> - **A62 B2 = aff6426** — le stencil borne le domaine d'un Verrou alpha dans les CHUNKS (src/stencilere.ts, marqueurs NEUTRE/ENCRE/TESTER, filet) ; banc:a62-stencil 5/5 KO → 10/0.
>
> **A62 B3 CODÉ ET BANQUÉ, NON GARDÉ, NON COMMITTÉ (état ~02:30, 2ᵉ pause de Reda)** : diff dans le worktree `.claude/worktrees/a62b`, branche `a62-stencil` (= aff6426 + 5 fichiers, +441/−40 : `src/stencilere.ts`, `chunkfield.ts`, `layers.ts`, `main.ts`, `bancs/banc-a62-stencil.mjs` ; `node_modules` non suivi = lien, NE PAS committer). **Copie de secours** : `docs/atelier/en-attente/a62-b3-meshes-individuels.patch` (s'applique sur aff6426). Contenu : deux marqueurs frères à ±⅛ de créneau encadrent chaque mesh individuel d'un calque verrouillé (`encadrerSiVerrou` dans rangerMesh, replacerApresOrdre doux, poserCouverture, aperçu de découpe ; nettoyés sur 'removed'), une tête par conteneur ; vignettes + pipette par une cible persistante depth+stencil (`extraireRacineVerrouillee`) ; `refairePlanchers` désarme un calque sans plancher (`desarmerVerrous`). Chiffres de calques-t2 (headless) : tsc + build verts ; banc:a62-stencil (sections V/P/G/A/L/E/D, D exige `?labo=1`) patch **21/0/3 CP**, témoin aff6426 6 KO, legacy patch 20 OK (V non jouée, legacy sans vignette), legacy témoin 11 KO ; NR vertes (stage-repos 113 R/P/L/S/X + W à part = 2 CP connues, cache-scene 45, gomme-fusion 40, a62-refus 18, plancher-verrou 13, alpha-lock-glisse 12 ×2, pipette-anneau 26, verrou-gomme 10, vignettes 13, uni-sous-loupe 13). **POINT OUVERT** : loupe-noeud **B27a intermittent** (cran mort au cran 19, ×10¹⁰) : 3/7 KO patch contre 1/6 témoin — préexistant, aggravation par le patch NON exclue. **Non couvert par le banc** : aplat verrouillé, mesh de nœud profond (nd ≠ 0), farMode. Cible d'extraction persistante = mémoire à la taille de la plus grande vignette. Serveurs 4202/4203 COUPÉS ; builds de calques-t2 dans l'ancien scratchpad `…a0019ff6…/scratchpad/b3`. **À la reprise, dans l'ordre** : (1) garde `hot-path-guard` BLOQUANTE sur le diff de a62b, prompt du § 4 + les 3 cas non couverts ; (2) rebâtir patch + témoin aff6426 sur deux ports, rejouer banc:a62-stencil SOI-MÊME + ~10 passes loupe-noeud patch ET témoin pour trancher B27a ; (3) commit, poussé avec le helper RbenAndarta ; (4) donner à Reda le geste sur 4180 : deux calques, Verrou alpha en haut, trait vert qui déborde sur un bleu, Fusionner vers le bas, glisser le vert, loupe sur le bord, pipette ⌥⇧ sur le bleu, vignette → aucun vert sur le bleu ; refaire à l'Aérographe.
> **Reste du chantier A62 B** : B4 tuiles (étiquette sur 7 bits, 127 ères), B5 legacy/export/rejeu, B6 la fusion pose les planchers (A62 guéri ; plafond 8 bits > 255 ères à refuser), B7 le symétrique. Règles : `docs/atelier/a62/regles-B2.md`, proposition `docs/atelier/a62/proposition-calques-t2.txt`.
>
> **ENSUITE** : T7 balayages, T10 clavier/ARIA, T11 (`docs/ui-procreate/2-calques-couleurs.md` § D) ; B59-ter ; bancs instables (fusion-bas BR1 instable confirmé : encre tracée par CDP 46 001/46 002 px ; effets-zoom). ⚠️ `docs/atelier/feuille-de-route-finalisation.md` n'est plus cochée depuis début octobre : la remettre à jour depuis git log avant de s'en servir comme état.
> **Décisions de Reda en attente** : saut au lâcher du cache ; brouillon à encre verrouillée ; thèmes du papier ; export/import des palettes.
> **Technique** : 4180 servi depuis `/private/tmp/claude-501/…/a0019ff6-25fa-402f-a42d-3b2471aaa63a/scratchpad/build-reda` (worktree `wt-reda`) — tombe au redémarrage → procédure du bandeau 🎨 ci-dessous. Hook post-commit KO (compte gh actif ≠ RbenAndarta) → pousser avec le helper ; commit sans hook : `git -c core.hooksPath=/dev/null commit`.

> # 🎨 2026-10-15 (~12:15) — PAUSE (Reda redémarre le Mac) — 21 tranches de la session a41bcdbb SUR vague10-theme, dernière = LOT T6 (5236fa5) ; 4180 TOMBE au redémarrage (scratchpad effacé) → le rebâtir ; PRIORITÉ À LA REPRISE = le CACHE DE SCÈNE (tracé lent en zone dense, règle n° 1)
>
> **Prompt de reprise** : « Reprends le mandat depuis le bandeau 🎨 du 12/10 en tête de `docs/prompts-reprise.md`. »
>
> **Vérifié par Claude le 12/10 (session 78be08d6)** :
> - garde `hot-path-guard` (sonnet) sur 57acd83..491d8f5 + prefs.ts/rejeu.ts depuis 74c3bd4 : **RAS** ; les 4 points de la 1re garde sont corrigés (code cité) ;
> - `banc:prose` rejoué SOI-MÊME sur 491d8f5, couverture complète, build à part sur 4199 : a **190/0/28**, b1 **356/0/86**, b **748/0/162** = chiffres de Codex ; tsc vert ;
> - captures relues : ⓘ HSB après correctif = petit et transparent. ⚠ Les captures `final-patch/` PRÉCÈDENT 491d8f5 (ⓘ encore bleu) ; les bonnes sont `ajust-info-apres/` (leçon 210) ;
> - recomposé en 2 commits (code de 491d8f5 au bit), leçons 209-211. Les ~20 Mo de preuves restent sur `t1b2-wip` (poussée) : **Reda, 12/10 : pas besoin de les reporter** — règle reconduite pour les tranches suivantes (preuves lourdes sur la branche de travail, 1-2 captures clés seulement sur vague10-theme) ;
> - 4180 rebâti : worktree `…/78be08d6-…/scratchpad/wt-reda` → `build-reda`, http.server sur 0.0.0.0 + caffeinate 4 h.
>
> **Constats pour la suite (notes de la garde + relecture)** :
> - ~~`?` ouvrait l'Aide sans la porte (Échap annulait le réglage)~~ → **CORRIGÉ : A85 555598c** (porte commune `aideRefusee`, banc:porte-aide 14/8/2 → 22/0/2, garde RAS, prose b 748/0/162) ;
> - « Voie R » affiché à l'utilisateur (ajust.ts:3505) = jargon → T5 ;
> - palette : « Modifier remplace / Export avant » trop elliptiques, sens complet seulement en `title` (inopérant au toucher, iPad) → T3 (bulle ⓘ touchable) ;
> - texte.ts:2585 : prévoir un repli générique si `alerte()` gagne une 3e cause ;
> - Galerie : boutons Ouvrir/Dupliquer/Supprimer qui débordent sur la carte voisine à 1470×800 (base ET patch) → page Galerie plein écran ;
> - toast « Touche le canevas… » qui chevauche l'en-tête du panneau Texte ;
> - les constats du bandeau 🌙 08/10 (History, Alpha Lock, chasse fixe, Aérographe caché, « Stylo 2 2 ») restent valables.
>
> **FAIT (12/10 ~23:30)** : **T5 vocabulaire = 7608964** (agent implementeur-canvas, vérifié + rebasé par Claude ; garde RAS ; oracle de vocabulaire dans banc:prose : b 868/90 → 958/0/164, b1 392/2 → 394/0 ; NR identique : panneaux, ui-studio, clamp-zoom, ui-barre, porte-aide). **4180 = 7608964.** Choix de goût laissés à Reda : `docs/ui-procreate/6-plan-t3-t5.md` § « T5 livré » (canvas/toile, noms d'effets d'Ajustements, thèmes, unité « u »…).
>
> **FAIT (13/10)** : **T3a interrupteurs + valeurs de curseur = e2bd170** (agent implementeur-canvas dans `.claude/worktrees/t3a`, retiré ; garde RAS, 4 mineurs dont le crénage « — » repris par Claude ; oracle des contrôles dans banc:prose, rejoué par Claude : b1 400/18/86 → 416/0/90, b 1012/50/168 → 1062/0/168 ; NR identique base/patch sur 12 bancs). **4180 = e2bd170.** Choix de goût : `6-plan-t3-t5.md` § « T3a livré ». Suites techniques : constat **A86** (opFrom du calque au clavier → ⌘Z faux, préexistant).
>
> **FAIT (13/10)** : **A86 = 8032568** — l'opacité d'un calque réglée au clavier s'annule au bon cran (`banc:opacite-calque-clavier` base 12/4 → 16/0, garde RAS).
>
> **FAIT (13/10)** : **T3b menus = 60eab19** (agent implementeur-canvas ; garde RAS ; banc:prose b1 416/14 → 428/0/94 rejoué par Claude, b 1062/22 → 1090/0/174 ; NR identique ; sonde : le tap qui ferme menu + panneau ne dessine pas). Choix de goût : `6-plan-t3-t5.md` § « T3b livré ».
>
> **FAIT (13/10)** : **T3c typographie 15/13/11 = 16142ea** (agent implementeur-canvas ; jetons rem sur `:root`, plus rien sous 11 dans les panneaux, champ dpi restylé ; alertes passées en taille de note par Claude pour tenir sur une ligne à 160 % ; garde : pas de bloquant, trous B/C de l'oracle corrigés ; rejoué par Claude : b1 430/22 → 450/0/100, b 1142/104 → 1246/0/180, panneaux 316/0 mêmes 20 rouges connus). Choix de goût : `6-plan-t3-t5.md` § « T3c livré ».
>
> **FAIT (14/10)** : **TS barre latérale = db73c99** (agent implementeur-canvas ; garde Sonnet RAS chemin chaud, 6 correctifs pris : flou retiré, gomme Trait entier, anneau de la gomme Pixel à taille/2, capture perdue, carte périmée, fond masqué ; rejoué par Claude : barre-laterale base 10/38 → 47/0/4, panneau-gomme 32/0, popover-allege 27/0, biblio-colonnes 64/0, b1 450/0, panneaux 344/0, ui-p0b 49/0, ui-barre 35/0, ui-studio 255/0, barre-haut 50/0, verrou-gomme 10/0, gestes-interrompus 27/0, stage-repos 91/0 (adapté), pellicule 82/0, echap-champs 9/0, bibliotheque 106/0, brosses 7/0, vignettes 11/0, couverture-geste 54/0, gomme-stylet 31/16 = mêmes KO que TG). Choix de goût : `docs/ui-procreate/1-brosses-studio-gomme.md` § TS.
>
> **FAIT (14/10)** : **TG panneau de la Gomme = 74dfed6** (agent implementeur-canvas ; garde Sonnet RAS chemin chaud, 3 défauts mineurs corrigés + 6 cas de banc ; rejoué par Claude : panneau-gomme base 19 KO → 32/0/8, popover-allege 27/0, biblio-colonnes 64/0, panneaux 344/0, b1 450/0, ui-p0b 49/0, ui-studio 255/0, pellicule-gestion 114/0, barre-haut 50/0, verrou-gomme 10/0, visee-calques 14/0, bibliotheque 106/0, brosses 7/0, vignettes 11/0, couverture-geste 54/0, gomme-stylet 31/16 = base). Choix de goût : `docs/ui-procreate/1-brosses-studio-gomme.md` § TG.
> **FAIT (14/10)** : **TL2 popover allégé + bouton carré = pipette = 62a987c** (agent implementeur-canvas ; garde Sonnet RAS chemin chaud, 6 correctifs pris : mémo de la mémoire, menu « + » fermé si l'outil change, bancs durcis ; rejoué par Claude : popover-allege base 19 KO → 27/0/6, biblio-colonnes 64/0, panneaux 344/0, b1 450/0, ui-p0b 49/0, ui-studio 255/0, pellicule-gestion 114/0, bibliotheque 106/0, brosses 7/0, vignettes 11/0, couverture-geste 54/0 (Vite de dev), gomme-stylet 31/16 = base). Poussé avec le helper. Choix de goût : `docs/ui-procreate/1-brosses-studio-gomme.md` § TL2.
> **FAIT (13/10)** : **TL bibliothèque de brosses à deux colonnes = 93ee48b** (agent implementeur-canvas ; garde Sonnet sans bloquant chemin chaud, 8 points corrigés dont restauration d'une perso pendant un geste, Dupliquer verrouillé, tap sur une autre carte menu ouvert = ferme seulement ; rejoué par Claude : biblio-colonnes base 42 KO → 64/0/4, bibliotheque 106/0 (Vite de dev, témoin = base), panneaux 344/0, b1 450/0, ui-studio 255/0). Anciens réglages rangés sous « Réglages ⌄ » pour la tranche suivante. ⚠️ POUSSÉE : le compte `gh` actif est passé à `groupe-bml-renovation` (sans accès au dépôt) → le hook post-commit échoue ; poussée faite avec `git -c credential.helper= -c 'credential.helper=!f() { echo username=RbenAndarta; echo "password=$(gh auth token --user RbenAndarta)"; }; f' push origin vague10-theme`, sans changer le compte actif (à dire à Reda). Choix de goût : `docs/ui-procreate/1-brosses-studio-gomme.md` § TL.
>
> **FAIT (13/10)** : **TP2 gestion des Repères à l'appui long = 39b5757** (agent implementeur-canvas, deux coupures réseau sans perte ; garde Sonnet sans bloquant chemin chaud, 6 points corrigés dont clic tardif Safari, tap sur une autre carte menu ouvert, Espace sur « + », couverture rowdrag rejouée sur 30 calques ; rejoué par Claude : pellicule-gestion base 101 KO → 114/0/10 (+ legacy ×2), b 1240/0, b1 450/0, panneaux 344/0, ui-p0b 49/0). Constat neuf **C1** (préexistant) : calque glissé vers le bas lâché en moitié haute d'une rangée atterrit un cran trop bas — rouge connu de drag-rangees § 15, tranche à part. Choix de goût : `docs/ui-procreate/7-barre-pellicule.md` § TP2.
>
> **FAIT (13/10)** : **TP1 pellicule des Repères = dd2013b** (agent implementeur-canvas ; garde Sonnet sans bloquant chemin chaud, 2 défauts corrigés : → → rapide en vol, vignette d'un « + » en plein vol ; banc renforcé ; rejoué par Claude : pellicule base 4/78 KO → 82/0/14, b1 450/0/100, panneaux 344/0/14). Choix de goût : `docs/ui-procreate/7-barre-pellicule.md` § TP1.
>
> **FAIT (13/10)** : **TB barre du haut = 32dbd73** (agent implementeur-canvas ; garde RAS chemin chaud, booléens grisés sous la coupe + porte stricte de corpus-maladresse repris par Claude ; rejoué par Claude : barre-haut base 10/38 KO → 50/0/3, b1 450/0/100, panneaux 316/0 + 20 connus → 344/0 sans rouge connu, deux-barres/ui-barre/selection-sortie/gestes-interrompus verts). Choix de goût : `docs/ui-procreate/7-barre-pellicule.md` § TB.
>
> **EN COURS (14/10 ~16:30, session a41bcdbb)** — la session 78be08d6 est morte à 13:51 (coupures réseau ENOTFOUND, son scratchpad EFFACÉ, 4180 tombé → rebâti sur db73c99 dans `…/a41bcdbb-…/scratchpad/wt-reda`). Deux tranches en vol, NON committées, chacune dans son worktree :
> - **FAIT : Calques T1 = 2f213bb** sur vague10-theme, poussé avec le helper. Garde passée 2× (PASSE) ; banc:calques-echelle rejoué par Claude : base 5/40 → patch 48/0/8 CP ; NR base = patch sur 12 bancs + parcours G10/G15/G28/G31/N29. A6 visuel (entête de groupe 40 px, chevron à droite), « · » jamais en tête de ligne, survol du ⌘clic qui garde son bleu : inclus. **4180 = 2f213bb.** Choix de goût : `docs/ui-procreate/2-calques-couleurs.md` § « Calques T1 livré ». Suite Calques : T2 menu d'options ancré.
> - **FAIT : Gomme comme Procreate = 7799f7a** (poussé). Étape 0 : les 16 KO de gomme-stylet = banc périmé (événements sans horodatage depuis A38), réparé 49/0 (leçon 213). Bibliothèque partagée sous la gomme, brosse + mode persistés ; bout carré ARRONDI sous la gomme (décision Claude : sinon encre qui revient au relâché, ou jamais gommée au PDF) ; refus « embout plat » = filet du seul Studio › Rectangulaire. Opacité NON faite (plusieurs tranches). banc:gomme-bibliotheque 8/19 → 32/0 + 1 rouge connu **B58** (la gomme pixel n'efface pas proprement au PDF/SVG, préexistant). Choix de goût : `docs/ui-procreate/1-brosses-studio-gomme.md` § « Gomme comme Procreate livrée ».
> - **FAIT : Calques T2 = 57e67ed** (menu d'options ancré, clic sur l'actif, Échap qui ne ferme que le menu, ouverture sur le NOM différée de 250 ms pour le double-clic). banc:calques-menu 19/48 → 73/0 ; garde 3 passes PASSE. Choix de goût : `2-calques-couleurs.md` § « Calques T2 livré ».
> - **FAIT : PDF en lentilles = 8dcf52a** — disque parcouru à l'envers des quads depuis 2e01a08 (30/07) : TOUT PDF troué (jusqu'à 84 % en geste rapide). banc:pdf-union (lecteurs réels sips/poppler/Chrome) 41/30 → 78/0 ; leçon 214. Défauts voisins NOTÉS, non faits : SVG festonné (svg.ts:102, num(r)/num(2r) arrondis à part), embout plat exporté rond, svgSensSelfTest tautologique.
> - **FAIT : B58 = cca782d** — les bouts des morceaux OPAQUES découpés (gomme, lame) sont tranchés dans le PDF et le SVG comme à l'écran ; pièces du tranchage partagées dans tessellate.ts, écran identique au bit (2 916 cas SHA-256). Rejoué par Claude : pdf-union base 100/16 → 116/0/9 CP, gomme-bibliotheque 31/2 → 33/0, pdf-union-node 7/0, plans-coupe 22/0 ; latence tessellateStroke 0,28 ms base = patch. Garde PASSE (4 réserves levées). Risques notés : dent du raccord sous un plan fourni très oblique (1/432), pot de peinture à bouts ronds, Marqueur coupé à écart de bout non mesuré.
> - **FAIT : Exports, finitions = 40ff4c0** — embout plat exporté carré (Marqueur, Surligneur), SVG sans festons (rayon et corde arrondis ensemble), svgSensSelfTest qui peut rougir. pdf-union base 116/10 → 126/0/11 CP (rejoué) ; écran au bit.
> - **FAIT : C1 = 77c838e** — le calque lâché se pose dans l'espace affiché ; 4 défauts (C1, son jumeau en montant, groupe replié qui avalait le calque, voisin qui bougeait). banc:depot-calques base 16/22 → 38/0 (rejoué) ; drag-rangees 32/1 → 33/0. Choix de goût : `7-barre-pellicule.md` § « C1 livré ».
> - **FAIT : Couleurs T3 = cb5d688** — panneau « 360 » : poignée, onglets en pied, disque Ø 296 sans recuisson au glisser (73,8 → 0 dégradé par pas), grilles jointives ; clavier du disque seulement au Tab (garde : BLOQUE puis PASSE). banc:couleurs-360 base 12/36 → 65/0 (rejoué, avec ENCRE_TEMOIN), panneaux 344/0. Choix de goût : `2-calques-couleurs.md` § « Couleurs T3 livré ».
> - **FAIT : banc:harmonie réparé = e1285fe** (cassé depuis 5472663, ancre sur le nom de table) : 92/0/19.
> - **FAIT : Palettes = f81ab2f** — le glisser de l'onglet Palettes avait le défaut de C1 ; banc:depot-palettes base 14/6 → 20/0 (rejoué).
> - **FAIT : Pipette T4 = 320f086** — anneau Ø 112 à centre évidé, réticule qui laisse le pixel libre, bandeau ⇧ « Prélèvement : calque actif » qui suit ⇧ sans mouvement ; borne T10 inchangée. banc:pipette-anneau base 14/10 → 26/0 (rejoué). Choix de goût : `2-calques-couleurs.md` § « Pipette T4 livrée ».
> - **FAIT : Exports zoomés = 91968b8** — DÉFAUT GRAVE soldé : dès k ≥ 10, `decimalesPour` inversée + `num(160, 0)` = « 16 » → PDF et SVG déchiquetés ; aussi le devis « Page 128 × 8 pt » et le lien de vue des Repères (1e11-1e12). banc:export-zoom base 10/21 → 31/0 (rejoué), au bit à k = 1 (288 cas) ; leçon 215 ; dette **B59** ouverte (Chrome/Skia float32 sur les grands translate du SVG à ×1000+).
> - Rejoué sur le build EXACT de 4180 (91968b8) : export-zoom 31/0, pipette-anneau 26/0, couleurs-360 61/0, depot-palettes 20/0.
> - **FAIT : Couleurs T8 = ea8a49f** — Classique, Harmonie, Valeur refondus (B4-B6) ; sous-titre « Complémentaire ⌄ » SANS libellé comme Procreate (exemption stricte de la règle T3b dans la prose, décision Claude) ; coût 175 → 3 et 185 → 1 dégradé par pas. banc:couleurs-t8 base 4/18 → 53/0 (rejoué). Choix de goût : `2-calques-couleurs.md` § « Couleurs T8 livré ».
> - **FAIT : B59 = 53ce3f5** — export très zoomé juste dans Chrome, Quartz, poppler, pdf.js (recalage de l'origine locale + fenêtre, deux critères). banc:export-zoom 103/0 (rejoué). Dettes ouvertes : **B59-bis** (devis surestimé jusqu'à ×84 sur un export recalé ET « Budget dépassé » BLOQUE l'export → prioritaire, en vol) ; **B59-ter** (arc de Chrome sur une pastille courte entre ×100 et ×1 280).
> - **FAIT : Couleurs T9 = 6b1fff6** — onglet Palettes en cartes, menus « + » et « … » ; suppression confirmée dans le menu, protégée du double-clic (⌘Z ne couvre pas les palettes) ; plus de redessin à la fin d'un trait. banc:palettes-cartes base 5/15 → 45/0 (rejoué). Thèmes du papier NON déplacés (§ E 3 à Reda) ; export/import de palettes absent (à trancher par Reda : maintenant ou P2).
> - **FAIT : Fusion T5 = 7950a46** — réglage de fusion déplié dans la liste, opacité 0-100 (mot « Opacité 0 % »), aperçu au survol armé au premier vrai mouvement, préchauffage du premier mode avancé à l'entrée dans la liste des modes (pas à l'ouverture : règle n° 1). banc:fusion-bloc base 17/19 → 37/0 (rejoué). Choix de goût : `2-calques-couleurs.md` § « Fusion T5 livrée ».
> - **FAIT : barre étroite = fd7c589** (3 paliers mesurés, sous-barre « Modifier » sur téléphone) ; **petit écran = 4992f25** (barre latérale, carte d'Ajustement, voie haute ; `touch-action: none` sur les curseurs) ; choix de goût : `7-barre-pellicule.md`.
> - **FAIT : B59-bis = 802f844** — plus de faux « Budget dépassé » (devis exact des traits fenêtrés + fenêtre pleine, budget de temps, compte suspendu sous un geste, panne sans boucle). ⚠️ À REVÉRIFIER machine calme : sur le build combiné, une tâche du compte a duré 26,3 ms sous charge 24 (le compte d'UN trait est indivisible) — jamais sous un geste (prouvé), panneau seulement. Reste connu : après un échec sans export en attente, le panneau garde « Calcul du devis… ».
> - **FAIT : Lot T6 = 5236fa5** — menu de lot (chevron), fusion de N calques en un ⌘Z (planFusion/fusionnerDans), Aplatir ; refus de l'écrêtage croisé. Choix de goût : `2-calques-couleurs.md` § « Calques T6 livré ».
>
> **🔴 DIAGNOSTIC DU TRACÉ LENT (agent pdf-lentilles, NON committé, `.claude/worktrees/pdf` branche `diag-trace-lent`, `docs/atelier/diag-trace-lent.md` + scripts)** : coût GPU de RECOUVREMENT, pas headless (Metal M2 réel) ni CPU (fil principal inactif 92 %). Chaque trait qui couvre l'écran = un plein écran de fragments, MSAA ×1,7-2,3 ; ~0,17 ms/trait en dpr 1, ~0,5 ms en Retina. **Frame > 16,7 ms dès ~50 traits couvrant la vue en Retina (l'Air de Reda)**, ~250 en dpr 1 ; pas besoin de zoom profond (2 500 traits superposés à ×1 Retina = 33 ms). Remède recommandé : **(A) CACHE DE SCÈNE au repos de caméra** (rendre le champ de chunks une fois dans une texture, chaque frame de dessin = un blit + le ruban vif ; 1-2 tranches dans layers.ts compose, zone minée ; invalidations : fondus, recuissons LOD, calque, opacité, grain ; ~16 Mo en Retina ; ne règle pas le pan/zoom dense). Puis (B) occultation au fond du zoom, (C) MSAA adaptatif, (D) tuiles raster du champ proche si besoin. À confirmer sur le vrai Chrome de l'Air fenêtré (accord de Reda requis).
>
> **A62 — DÉCISION DE REDA (15/10) : « refuser d'abord, puis réparer »** (agent calques-t2, `.claude/worktrees/ct2` branche `a62-diag`, notes `docs/atelier/a62/` non committées : diagnostic, règles B2, spike B0). Cause commune : le domaine d'un Verrou alpha ou d'un écrêtage est l'alpha d'UN tampon, la fusion en fond deux. Tranche **A** (à faire depuis 5236fa5) : « Fusionner vers le bas » + lot refusent (i) une source à encre verrouillée si la cible a de l'encre, (ii) un écrêté HORS fusion dont la source est la base ; toast qui propose « Combiner vers le bas ». Puis chantier **B** (domaine par le STENCIL, « plancher de verrou », B1→B7) : spike B0 CONCLUANT (marqueur RenderContainer à sa place, coût non mesurable à 100 000 traits ; B4 tuiles indispensable).
>
> **PRÊT, À GARDER : petit écran 2** (agent couleurs-t3, `.claude/worktrees/ct3` branche `petit-ecran-2` depuis 4992f25, NON committé, PAS ENCORE GARDÉ) — barre de sélection élargie sous 1200 px (320 : 160 × 272 → 250 × 173 ; identique au pixel à 1200 et plus), barre latérale posée au-dessus de la pellicule ouverte (annuler/rétablir atteignables). banc:petit-ecran base 31/8 → patch 39/0 + 8 CP ; NR base = patch (deux-barres, selection-sortie, pellicule-gestion, barre-laterale, panneaux). À la reprise : garde hot-path-guard, rejeu, rebase sur 9123e97, commit. Mesuré sans y toucher : #vue-hud et #qs-indic masquent l'outil allumé sur téléphone pendant leur geste (cosmétique, à arbitrer par Reda).
>
> **À FAIRE ENSUITE (ordre proposé)** : 1) cache de scène ; 2) B59-quater (devis SOUS le fichier sur traits courbes dès ×100) ; 3) A62 tranche A puis B1-B7 ; 4) garder et committer petit écran 2 ; 5) T7 balayages, T10 clavier/ARIA, T11 ; 6) B59-ter ; 7) bancs instables (fusion-bas BR1 compare deux scènes ; effets-zoom 22 attendus périmés). Décisions de Reda en attente : thèmes du papier (Actions › Toile ou section des Palettes), export/import des palettes (maintenant ou P2).
>
> **REPRISE APRÈS REDÉMARRAGE** : `git worktree prune` (les worktrees du scratchpad ont disparu : wt-reda, ct3/arbre-base, etc.) ; rebâtir 4180 : `git worktree add --detach <scratchpad>/wt-reda 5236fa5`, lien node_modules, `npx vite build --outDir <scratchpad>/build-reda`, puis `python3 -m http.server 4180 --bind 0.0.0.0 --directory <scratchpad>/build-reda` en arrière-plan + `caffeinate -dims -t 14400` ; les agents de la session a41bcdbb (calques-t2, couleurs-t3, pdf-lentilles, gardes garde-ct1/ct2/pdf) ne survivent pas : relancer des implementeur-canvas avec les briefs ci-dessus.
> - ⚠️ Piège noté (mémoire encre-pid-http-server) : le `$!` d'un http.server Python n'est pas son PID → tuer par le port, vérifier le cwd avant chaque banc.
>
> **SUITE** : ~~T3a~~ → ~~T3b~~ → ~~T3c~~ → ~~TB barre du haut Procreate~~ (Guides → Actions › Toile, Texte → Actions › Ajouter, Ciseaux/Cutter → barre de Sélection ; Repères reste en haut) puis **TP pellicule des Repères** — `docs/ui-procreate/5-audit-captures-reda-05-10.md` § 4-5 ; puis les pages (§ 6).

> # 🌙 2026-10-08 (~02:30) — T1b-2 FINIE PAR CODEX (491d8f5 sur `t1b2-wip`) ; REPRISE = VÉRIFIER PUIS REPORTER SUR vague10-theme
>
> **Prompt de reprise** : « Reprends T1b-2 depuis le bandeau 🌙 du 08/10 en tête de `docs/prompts-reprise.md`. »
> Reda a demandé (07/10 midi) de lancer T1b-2 chez Codex tout de suite, sans attendre le 11/10 : c'est fait. Codex a FINI ; rien ne tourne.
>
> **Où est le travail**
> - Branche `t1b2-wip` = worktree `.claude/worktrees/codex-t1`, base **74c3bd4**, HEAD **491d8f5**, poussée, distant = local.
>   18 commits : des « EN COURS » par panneau, puis `fd04fc3` (T1b-2a), `57acd83` (T1b-2b, clôture) et `491d8f5` (garde de Claude + ⓘ + bancs resserrés).
> - Compte rendu de Codex : `docs/codex-analyste/23-T1B2-LIVRE.md`, dans le worktree. On y trouve la table base → patch, les réserves et le geste de Reda. Preuves dans `docs/codex-analyste/preuves/t1b2/`.
> - Codex : thread `01a1017b-c195-78e2-bf9a-c6c092f16ddb`, rollout `~/.codex/sessions/2026/10/03/rollout-…01a1017b…jsonl`. Son hebdo s'est remis à zéro le 07/10 à 12:47 (prochain : 14/10) ; à 02:18, 38 % hebdo.
> - Consignes envoyées : `iter16` → `iter20` dans le scratchpad de la session 76133103 (`…/76133103-4040-47bc-b346-1bbcfbb5a3ac/scratchpad/codex/`), avec `suivre2.py` (le suivi, horloge sans la veille).
>
> **Ce qui est PROUVÉ (par Codex, sur 491d8f5)**
> - `banc:prose` a / b1 / b : **190/0/28 · 356/0/86 · 748/0/162**. Sur la base 74c3bd4, l'étape b est rouge (442/148). tsc et `git diff --check` verts.
> - NR base → patch identique sur 18 bancs. Table dans 23-T1B2-LIVRE.md ; KO préexistants inchangés. L'environnement de banc a été réparé : son serveur 4199 ne servait pas la police, et texte / texte-colonne tombaient sur une prémisse.
> - Réserves dites, pas masquées :
>   - empreinte du zigzag de `banc:texte` variable (1 KO de chaque côté) ;
>   - `overlays-zoom` 98/2 base ET patch (sceneA, sceneA40 au bit) — **constat nouveau, hors T1b-2** ;
>   - `images-magasin`, timings < 3 s : 3 KO avant, 2 après ;
>   - `gomme-stylet`, 1 CP ratée des deux côtés.
>
> **Ce que Claude a vérifié lui-même (07-08/10)**
> - Garde `hot-path-guard` (sonnet) sur 74c3bd4..91fb18f : **REFUSE**. 1 bloquant et 3 à corriger, chacun vérifié dans le code :
>   - Échap depuis l'Aide posait le texte ou annulait le réglage : la garde de porte ne couvrait que Couleurs (`main.ts:30763`) ;
>   - `detailBandeau` jamais remis à zéro ;
>   - « ⚠ Vue dense / ⚠ Zoom fort » affirmés en permanence (`ajust.ts:3505`) ;
>   - la cause réelle de l'alerte de police perdue (`texte.ts:2576`).
>
>   Tout est corrigé dans 491d8f5 (vu par grep). **La garde n'est PAS encore repassée.**
> - Relu les 8 bancs modifiés : aucune assertion vraiment affaiblie ; symetrie-profonde et l'oracle de prose sont même durcis. 3 petits relâchements → resserrés dans 491d8f5.
> - Régression visuelle trouvée grâce à une question de Reda : le ⓘ de la barre d'Ajustements devenait un grand bandeau bleu. Cause : `#ajust-barre button { flex:1; background:accent }` écrase `.ui-info`. Corrigée dans 491d8f5, avec un contrat « tout ⓘ visible ≤ 32 px, sans fond » + sa contre-preuve dans `banc:prose`.
> - **Incident** : le modèle de RÉSERVE de Codex (16:53-17:51 le 07/10, sa limite 5 h atteinte) a écrit 7 brouillons dans l'ARBRE PRINCIPAL (bancs, index.html, main.ts, rejeu.ts, 17:06-17:10). Ce n'étaient que des versions partielles ; leur forme finale est dans t1b2-wip. Sauvegardés : `…/76133103-…/scratchpad/arbre-principal-egare-0710-1706.patch`. Arbre principal remis propre le 08/10 vers 02:25. Leçon : le cwd du thread Codex est l'arbre principal ; sa réserve n'a pas tenu « jamais l'arbre principal ». Contrôler `git -C <arbre principal> status` à CHAQUE fin de tour de Codex.
>
> **À FAIRE à la reprise, dans l'ordre**
> 1. Relire la fin de 23-T1B2-LIVRE.md et le diff `57acd83..491d8f5`.
> 2. Garde bloquante (`hot-path-guard`, sonnet) sur `57acd83..491d8f5 -- src/ index.html`, puis un coup d'œil sur `74c3bd4..57acd83` pour les fichiers que la première garde n'avait pas vus (prefs.ts, rejeu.ts).
> 3. Rejouer SOI-MÊME `banc:prose` a / b1 / b, en couverture complète (sans `PANNEAU_SEUL` ni filtre), plus tsc. Serveur à part, jamais 5173 ni 4180 : le harnais les refuse. Recette : `npx vite build --outDir <scratchpad>/build-x` depuis le worktree, `python3 -m http.server <port libre>`, `ENCRE_URL=http://127.0.0.1:<port>/`.
> 4. Regarder les captures `preuves/t1b2/final-patch/` et `ajust-info-apres/` avec un œil Procreate.
> 5. Recomposer sur vague10-theme : **2 commits**, « T1b-2a : … » et « T1b-2b : … » (code + bancs + 23-T1B2-LIVRE.md + REJOUER.md + quelques captures clés). **Proposé à Reda, pas encore validé** : NE PAS reporter les ~20 Mo de preuves (311 fichiers), qui restent sur `t1b2-wip`. Le dépôt avait été ramené de 428 à 3 Mo en août : le lui redemander en une ligne.
> 6. Leçons dans `docs/lecons-erreurs.md` :
>    - une garde de porte écrite pour UN cas laisse les autres ouverts ;
>    - un style écrasé par spécificité passe sous des bancs qui ne lisent que le texte ;
>    - le cwd du thread Codex est l'arbre principal.
> 7. Push, rebâtir 4180 (recette dans la mémoire `reda-5173-stable-agents-worktree`), puis donner à Reda le geste et la liste de ses CHOIX DE GOÛT tranchés par Codex « comme Procreate » (date courte de la Galerie, formulations du HUD…).
>
> **État de 4180 (aperçu donné à Reda le 08/10)** : il sert **57acd83**, worktree `…/aa7b96ca-…/scratchpad/wt-reda` → `build-reda`. Défauts connus de cet aperçu : les 4 points de la garde et le ⓘ bleu, tous corrigés depuis dans 491d8f5.
>
> **Constats pour la SUITE du bloc 7** (étape T3+T5 vocabulaire/composants, puis bibliothèque de brosses)
> - « History » en anglais dans Couleurs.
> - « Alpha Lock » en anglais dans le menu de calque ; le Verrou alpha ne s'arme qu'au clic droit (Procreate : glisser à deux doigts aussi).
> - Lectures en police à chasse fixe (`#ajust-calque`, `#ajust-lecture` : « Breeze : 4/12 points »).
> - L'Aérographe caché derrière Préférences → Brosses expérimentales (chez Procreate, famille visible d'office).
> - Petit défaut hors T1b-2 : dupliquer une copie donne « Stylo 2 2 » (`tools.ts` `nomLibre` ajoute le numéro à la racine déjà numérotée). Codex l'a contourné dans la fixture au lieu de le signaler.
>
> **Questions de Reda traitées le 07/10 (rien à coder)**
> - « La courbe de dégradé ne marche pas » : la Carte de dégradé recolore chaque trait selon sa CLARTÉ. 28 traits d'une seule couleur → une seule couleur (Procreate fait pareil). Sonde verte : `…/76133103-…/scratchpad/sonde-degrade.mjs`.
> - Aérographe + Verrou alpha : ça marche. Sonde `sonde-aero-alpha.mjs` : 0 px de papier touché sous verrou, 45 771 sans ; captures envoyées à Reda.
>
> **Lasso** : rappelé à Reda le 07/10 ; il garde l'ordre (bloc 7 d'abord, coupe exacte ensuite).

> # ☁️ 2026-10-05 (~20:45) — PASSAGE SUR CLAUDE CLOUD (Reda : 5 % d'usage local) ; REPRISE = BLOC 7 (UI comme Procreate)
>
> **Prompt de reprise** : « Reprends le bloc 7 depuis le bandeau ☁️ du 05/10 en tête de `docs/prompts-reprise.md`. »
> Lis d'abord ce bandeau, puis `docs/ui-procreate/5-audit-captures-reda-05-10.md` (§ 3, 4, 5, 6 = ordre et décisions de
> Reda), `docs/protocole-modif.md`, `docs/memoire-locale/` (règles de Reda tirées de la mémoire locale de Claude, qui ne
> suit pas dans le cloud).
>
> **Décisions de Reda (04-05/10)** :
> - **L'UI d'abord** (« ça me donnera davantage envie de continuer »), le chantier de la coupe exacte du lasso ENSUITE ;
> - « je veux vraiment que ça ressemble à Procreate » : l'apparence ET le comportement ;
> - les Repères ne doivent jamais masquer le canvas → une **pellicule en bas** (audit § 5) ;
> - « Terminé » du Studio en jaune-orangé, bloc d'essai sur le papier du document ;
> - les testeurs utiliseront n'importe quel appareil.
>
> **Committé et poussé (04-05/10, vague10-theme)** :
> - 84ad10d A84 : remettre une sélection au lasso à sa place = retour exact. C'est un filet, pas la cure ;
> - db49eec + ac27d17 : conception de la coupe exacte. Variante R4-slots retenue sur la mesure de Codex (192 scènes GPU) ;
> - c1b02d8 : audit des 27 captures de Reda contre Procreate ;
> - **d1126a8 UI-2 : Studio de brosse plein écran** (leçon 206).
>
> **MISE À JOUR 06/10 ~04:00 — T2 FAIT : e688d89 sur vague10-theme** (fini par Codex, delta relu par Claude, garde RAS,
> banc:panneaux 316/0/14 CP, NR 32 bancs base = patch ; compte rendu `docs/codex-analyste/19-T2-FINI.md`). La branche
> `t2-panneaux-wip` est caduque. **T1 est confiée à CODEX** (relance programmée à 07:01 le 06/10, branche `t1-prose-wip`
> partant de e688d89, un commit T1a + un commit T1b, comptes rendus 17/18 dans `docs/codex-analyste/`) : la session qui
> reprend VÉRIFIE ces commits (diff, bancs rouges sur la base, captures, garde) puis les ramène sur vague10-theme — elle
> ne recode pas T1. KO préexistants de référence (identiques base/patch) : texte 1, harmonie 1, gomme-echelle 1,
> gomme-regle 1, effets-zoom 22, gomme-stylet 16.
> **06/10 ~08:15** — T1a (Préférences en rangées) faite par Codex, sauvée en **d1d194c sur `t1-prose-wip`** à sa limite ;
> VÉRIFIÉE par Claude (garde PASSE, captures très bonnes, NR identique) ; 5 corrections demandées à Codex pour sa reprise
> de 12:06 : `docs/codex-analyste/20-CORRECTIONS-T1A-PAR-CLAUDE.md` (dont le cas 4d de banc-ui-p0b : prémisse fausse, PAS
> une régression — sondé). Après ses corrections : T1a en UN commit sur vague10-theme, rebâtir 4180, geste de Reda.
>
> **ENSUITE — T1 « la prose part »** : le plan de Codex est `docs/codex-analyste/16-PLAN-T1-PROSE.md` (90 blocs, une décision chacun, banc rouge mesuré 66/138, harnais dans `preuves/t1-prose/`). La consigne d'implémentation est `15-BRIEF-IMPLEMENTATION-T1.md` : T1a = Préférences en rangées à la Procreate, puis T1b = le reste ; le vocabulaire part en T3+T5. Les chemins Mac du brief (worktree, port 4199, Codex) ne valent pas dans le cloud.
> Puis, dans l'ordre de l'audit § 6 :
> 1. T3+T5 : composants et vocabulaire ;
> 2. barre du haut à la Procreate et pellicule des Repères ;
> 3. bibliothèque de brosses ;
> 4. popover allégé et carré pipette ;
> 5. gomme ;
> 6. barre latérale ;
> 7. Calques ;
> 8. Couleurs ;
> 9. Actions ;
> 10. Galerie ;
> 11. Ajustements ;
> 12. Sélection/Transformation ;
> 13. Guides ;
> 14. Texte ;
> 15. QuickMenu.
>
> Petite tranche en attente : bibliothèque ouverte depuis la Gomme → la pastille `.ouvert` reste sur le bouton Brosse (`BOUTON_DE_POPOVER`).
>
> **06/10 ~22:00 — T1a 717ba87 et T1b-1 c425304 COMMITTÉS sur vague10-theme** (Préférences en rangées ; Partager,
> Information, Aide, Galerie sans prose ; les refus disent leur cause dans le panneau). Codex est à **90 % de sa limite
> HEBDO** (reset 11/10) : **Claude reprend le flambeau**. Prochaine tranche : **T1b-2** = lignes restantes du plan 16
> (Ajustements, Guides, Texte, Repères, Couleurs, Studio, QuickMenu, HUD, Sélection) ; banc `ENCRE_PROSE_ETAPE=b` à
> passer entièrement au vert. Dette : ré-annonces `role=alert` de la Galerie (à revoir en T3).
> **DÉCISION DE REDA (07/10)** : T1b-2 est gardée pour **CODEX à sa remise à zéro hebdo (11/10 vers 22:10)** ; d'ici là,
> rien ne bouge sur l'UI. Consigne prête : `docs/codex-analyste/22-GO-T1B2.md` (remplacer le SHA de base), à envoyer par
> `codex queue --thread 01a1017b-c195-78e2-bf9a-c6c092f16ddb --message "$(cat …)"` ; réponses lues dans son rollout
> (~/.codex/sessions/2026/10/03/rollout-…01a1017b…jsonl). Puis Claude vérifie comme T1a/T1b-1 (diff, garde courte, prose
> a/b1/b rejoués, NR, captures) et reporte sur vague10-theme + 4180.
>
> **iPad (06/10)** : Reda a testé le build sur iPad (Safari, Wi-Fi) — « ça fonctionne », taps 2/3 doigts OK. Une
> **batterie de tests iPad/Safari tactile est à prévoir PLUS TARD** (pas maintenant, décision de Reda) : Pencil pression/
> inclinaison/survol, appui long Safari, pincement page vs toile, Scribble, 4-5 doigts, WebGL/mémoire iPad, import d'image
> et copie de lien (exigent https).
>
> **APRÈS LE BLOC 7 — le vrai bug du lasso**. La sélection au lasso DÉFORME les traits sur sa ligne de coupe : copier une sélection partielle dans un calque + Alpha Lock le montre. Cause : la coupe transverse reconstruit les bords en rubans (aiguilles, coins perdus). Cure conçue : la coupe exacte « trait intact + pochoir », `docs/conception-coupe-exacte.md` § 13, protocole stencil R4-slots ; tranche 1 sous drapeau. Les analyses de Codex sont dans `docs/codex-analyste/` (10 → 13).
>
> **Spécificités du cloud** :
> - Pas de hook post-commit dans un clone neuf : **pousser après CHAQUE commit** (`git push origin vague10-theme`) et le dire à Reda en cas d'échec.
> - Pas de Codex : il tourne sur le Mac de Reda.
> - Pas de build figé sur 4180 : pour son ressenti, Reda fera `git pull` puis `npm run dev` chez lui. Dire OÙ regarder chaque changement.
> - Bancs Playwright en headless seulement (`npx playwright install chromium` si besoin).
>
> **Règles inchangées** :
> - garde bloquante (`hot-path-guard`) + banc rouge → vert + un commit par tranche, message en français ;
> - 3-4 agents au plus ;
> - JAMAIS de merge sur main ni de mise en ligne sans Reda ;
> - jamais « Endless Paper » dans le code ou l'UI.

> # ⏸️ 2026-10-02 (~08:00) — PAUSE DEMANDÉE PAR REDA (tokens de la semaine) ; REPRISE LA SEMAINE PROCHAINE = BLOCS 1 + 7 PUIS LE MANDAT AUTONOME
>
> **Prompt de reprise** : « Reprends le mandat autonome V1 depuis le bandeau ⏸️ du 02/10 en tête de
> `docs/prompts-reprise.md`. » Lis d'abord ce bandeau, la section ⚑ en tête de `docs/atelier/feuille-de-route-finalisation.md`
> (décision V1 puis V1.1, périmètre), `docs/atelier/constats.md` (A74 → A81), `docs/atelier/en-attente/`,
> `docs/atelier/dossier-reda.md`.
>
> **Décision de Reda (02/10)** : V1 (testeurs) puis V1.1. Périmètre de la reprise : **bloc 1 = bugs ressentis (P0)**
> puis **bloc 7 = UI page par page comme Procreate (P6)** ; ensuite le mandat autonome sur le reste de la V1 (trait P1,
> pot de peinture/dégradé P3, calque-image P4…), puis la V1.1. Estimation donnée à Reda : bloc 1 ≈ 1 jour de travail
> continu, bloc 7 (P0+P1) ≈ 2-3 jours.
>
> **Committé et poussé pendant la session du 01-02/10** (chaque tranche : garde bloquante RAS + banc rouge → vert) :
> depthMask D1 c717d75 · A75 avertissements Pixi aUV 67c8fb9 · A76 1re frame blanche a2620b4 · A69 place des traits sous
> loupe/glissés de436de · A79 lasso vidé à chaque frame 5f4fdfd · **A74 symétrie en zoom profond db1a129** (constat de
> Reda) · A81 surcouches dans un groupe de rendu 7a5c7d2 · A74c finitions de la symétrie b12bc02 · docs (A72 fermé —
> Reda : « réglé » ; vol entre repères validé — « parfait » ; décision V1/V1.1). Leçons 196 → 203.
>
> **Au moment de la pause** : trois agents terminaient — ColorDrop T4 (corrections de la contre-garde : réécriture disque
> O(document) d'un remplissage imbriqué, goutte bloquée, pioche par la pose, rejeu, `compresserOrdres`), D3′a (tuiles des
> traits doux : rebase + boucle de cuisson au repos), UI-1 (Brush Studio sans prose). Consigne de Reda : les laisser
> finir ; UNE garde chacun ; RAS → commit, sinon patch + verdict rangés dans `docs/atelier/en-attente/`. Rien d'autre
> n'a été lancé. **ÉTAT FINAL (02/10 ~09:30)** : **UI-1 Brush Studio sans prose COMMITTÉ 3336d34** (1re page du bloc 7 ;
> suites → constat A82) ; **D3′a tuiles des traits doux COMMITTÉ 602a72d** (pan d'un ciel d'Aérographe ~19 → ~9 ms, plus
> de cuisson au repos ; 4 À CORRIGER non bloquants → constat A83, à faire en premier : rebalayage à chaque frame d'un pan,
> suspension qui tue la cuisson) ; **ColorDrop T4 RANGÉ 5edbe69** : `docs/atelier/en-attente/colordrop-t4-passe2-sur-3336d34.patch`
> + verdict dans `colordrop-t4-geste.md` (0 bloquant mais 4 À CORRIGER de SÛRETÉ DU DISQUE : famine de l'écriture en
> tranches, doublons, `flushNow` qui résout sur une interruption, export pendant l'attente) — à reprendre AVANT tout commit
> de T4. Leçons 196 → 204. Aucun agent ne tourne, aucun serveur ouvert (5173 fermé).
>
> **Prochains pas (bloc 1)** : A39/A46 (lame et lasso qui tranchent le bulbe de départ), le grain qui montre le papier
> (attention : touche l'aspect des documents → dossier de Reda), A74b (perspective en zoom profond), A77 (inventaire
> « outil qui raisonne en racine » : proposer la règle qui ferme la classe), A35 (export `.encre` d'un gros document),
> lot UX séance 1 (A21, A23-A25, A29, A33, U10-U14), A47-A50, A58, A62-A67, A70, A71, A73, A78. **Bloc 7** : ordre des
> études `docs/ui-procreate/1…4` (Studio → bibliothèque → Calques → Couleurs/pipette → Gomme → Actions → Galerie →
> Ajustements → barres Sélection/Transformation → Guides → Texte → QuickMenu), défaut = Procreate, écarts au dossier.
>
> **Règles (inchangées + nouvelles)** : garde bloquante + banc rouge → vert + un commit par tranche + push (hook) ; 3-4
> agents au plus (Air 8 Go) ; TOUS les bancs en HEADLESS ; harnais et pilote refusent 5173 et 4180 ; cacheDir Vite PRIVÉ
> par agent ; **scratchpad PARTAGÉ entre agents : préfixe `scratchpad/<tranche>/` et kill par PID seulement** (incident du
> 02/10) ; rebaser chaque patch sur HEAD et rejouer son banc avant commit ; jamais de merge sur main ni de mise en ligne
> sans Reda. Le serveur de dev 5173 est FERMÉ (Reda : « fais ce que tu veux dessus » — le relancer détaché par
> `nohup npm run dev` quand il faut tester).

> # ⏸️ 2026-10-01 (~15:00) — PAUSE DEMANDÉE PAR REDA, MANDAT AUTONOME EN COURS (V1) ; REPRISE = A72 D'ABORD
>
> **Prompt de reprise** : « Reprends le mandat autonome V1 (`docs/atelier/mandat-autonome.md`, goal « V1 TERMINÉE »).
> Lis d'abord le bandeau ci-dessous, `docs/atelier/journal-seance-2.md` point 5, `docs/atelier/feuille-de-route-
> finalisation.md`, `docs/atelier/constats.md` (A55 → A73), `docs/atelier/en-attente/` et `docs/atelier/dossier-reda.md`.
> Puis : (1) A72 — demande à Reda le bug au zoom qu'il a vu sur l'aperçu (geste, zoom, outil, capture) et traite-le en
> priorité ; (2) intègre ce qui est en attente (voir ci-dessous) ; (3) reprends la feuille de route avec 3-4 agents. »
>
> **Où en est la branche** : `vague10-theme` à jour sur GitHub (dernier commit du bandeau : voir `git log -1`) ; `main`
> intact ; rien de mis en ligne. ~45 tranches livrées depuis le 30/09 (journal points 1-5), chacune garde RAS + banc
> rouge → vert + poussée.
>
> **En attente — quatre patchs NON committés, NON intégrés, tous dans `docs/atelier/en-attente/`** (chacun a son `.md` :
> ce qu'il fait, mesures, points à faire juger). Aucun agent ne tourne ; leurs worktrees restent sous `.claude/worktrees/`.
> 1. **depthMask D1** (`depthmask-d1.md`) — correctif d'un bug CONFIRMÉ et préexistant : en chemin direct, un trait
>    d'Aérographe fait disparaître l'encre opaque plus ancienne ; `banc:masque-profondeur` base 4 KO → 13/0. **Garde
>    bloquante à lancer**, puis commit. S'applique seul sur HEAD.
> 2. **A69** (`a69-flux-ordonne.md`, version `-sur-0d27d43.patch`) — un trait sous loupe ou glissé reprend sa place
>    dans le flux ordonné ; banc R/C/G 36 OK, non-régressions vertes. **Garde bloquante à lancer.** Point de couplage
>    avec ColorDrop T4 à vérifier (`decalerOrdres` décale des `order` que les coupures d'A69 indexent).
> 3. **ColorDrop T4** (`colordrop-t4-geste.md`) — le geste du pot de peinture ; 1re garde BLOQUANTE corrigée (remplissages
>    imbriqués), banc 47/0. **Contre-vérification de la garde à lancer.**
> 4. **D3′a** (`d3a-tuiles-calque.md`) — garde BLOQUANTE (boucle de cuisson au repos, plafond) ; à reprendre APRÈS
>    depthMask ; ne s'applique plus sur HEAD (conflit main.ts), à rebaser.
>
> Empilement vérifié (fusion à trois voies, copie jetable, 01/10 16:45) : depthMask → A69 → ColorDrop T4 passent sans
> conflit, dans les deux ordres pour les deux derniers. Ordre conseillé : depthMask, A69, ColorDrop T4, puis D3′a.
> Constat neuf A73 : `banc:harmonie` cassé côté banc (cherche `Record<CleDyn`, la table s'écrit `Record<CleUsine`).
>
> **Prochains chantiers** (feuille de route) : A72 ; les quatre patchs en attente (ci-dessus) ; D3′b-d ; ColorDrop
> T5-T9 ; calque-image T3 (le rendu) + A70 ; outil Dégradé G0-G9 ; A67 (importeur .encre hostile) ; A73 (banc) ;
> P5 (masque de calque, presse-papiers, texte plein…) ; P6 UI page par page ; peintures de l'atelier (critère 6).
>
> **Règles (inchangées)** : garde bloquante + banc rouge → vert + un commit par tranche + push ; 3-4 agents au plus
> (Air 8 Go) ; TOUS les bancs en HEADLESS (aucune fenêtre Chrome au premier plan, Reda travaille à côté) ; harnais et
> pilote refusent 5173 et 4180 (ENCRE_URL obligatoire) ; cacheDir Vite PRIVÉ par agent ; jamais de merge sur main ni
> de mise en ligne sans Reda ; aperçu pour Reda = build du dernier commit servi à part sur 4190, fermé à sa demande ;
> Reda teste en fin de V1 ; limite d'usage → il change de compte et dit « reprends ».


> # 🎨 2026-09-29 (23:00) — ATELIER SÉANCE 1 CLOSE (fc3f44e → a4d4d4d + décisions) ; PROCHAIN PAS = ATELIER SÉANCE 2, ORDRE VALIDÉ PAR REDA
>
> **Prompt de reprise** : « Reprends l'atelier, séance 2, dans l'ordre validé par Reda
> (`docs/plan-v1-testeurs.md` § Atelier). Lis d'abord `docs/atelier/journal-seance-1.md` (point 8, bilan, retour
> de Reda), `docs/atelier/constats.md` (A28, A30, A36) et `docs/lecons-erreurs.md` n° 164-169. Puis : (1) A28 —
> repars de `docs/atelier/a28-premier-jet.patch` et de la piste de la garde (échantillonnage de perfect-freehand,
> banc du ruban vif frame par frame), implémenteur + garde bloquante + `banc:tap` vert ; (2) rebâtis le build de
> l'atelier (`.atelier/dist`, port 4180), poste VISIBLE, gestes en rafale ; (3) charge A31/A32 + CAUSE de A30 :
> banc « peinture dense » qui reproduit la perte sur ce Mac, puis budgets GPU/mémoire ; (4) A36 + P1 vol à la
> Google Earth + précuisson + P4 bis ; (5) A34 ; (6) A35 rejoué hors pilotage ; (7) P2. »
>
> Régime inchangé : garde bloquante + banc + un commit par tranche ; peindre sur le build à part, jamais sur 5173 ;
> jamais de merge sur main ni de mise en ligne sans Reda ; 10 min de ressenti de Reda en fin d'étape seulement.

> # ✅ 2026-09-18 (01:00) — GOMME PIXEL VALIDÉE PAR REDA (« c'est bon, tout est ok ») SUR LA RÈGLE UNIQUE ; EN COURS : LES 16 GESTES (mémoire encre-liste-a-rejouer-2026-09-16), PUIS BLOC E + § 2.11, PUIS « TRAITE LE PUPITRE »
>
> # 🟢 2026-09-18 (00:15) — GOMME, 5e CORRECTIF (71296fe) : LA RÈGLE UNIQUE — TOUTE MORSURE PARTIELLE GARDE LA BANDE, LA DÉCOUPE N'EST AUTORISÉE QUE SUR UNE TRAVERSÉE PLEINE ; LE PROCHAIN PAS EST LE RETEST DE REDA (⌘⇧R) PUIS LES 16 GESTES
>
> Après 6246631, Reda a rejoué (pont sur 5174 : rouvrir le lien COMPLET avec le jeton à chaque rechargement, l'adresse le perd) : le N (petite gomme traversant la diagonale EN BIAIS → biseau ondulé), le B et le e (gomme près du bord → le HAUT du trait effacé à 130 px du geste, éclats effilés). Même famille : la RAMPE entre un point mordu en partie et son voisin libre (70 px sur un tag rapide). La quantité d'encre avait trompé (frôlement 80 px « fidèle à 92 % » = bonne quantité, mauvais endroit) ; la métrique de FORME (rongé hors bande / rebouché dans la bande, bloc 5bis-H) ne trompe pas. Reda : « pourquoi on n'arrive pas à régler ça une bonne fois pour toutes ? » → décision : UNE règle, toute section partielle refuse, cause « morsure partielle (la découpe n'est exacte que sur une traversée pleine) » ; R1 (embout) et le sous-échantillonnage restent ; R2/R2bis/sousPas retirés ; 5ter, peignes, translucide voisin, dab dense basculent en bande (pixel-identiques, arbitrage écrit au banc) ; gomme-destructive 76/0/6, garde-transverse 11/0/3, plans-coupe 22/0/3, quickshape 12/0/2, gomme-ordre 5/0/1, verrou-gomme 10/0/2, gomme-echelle 17/0/3 ; gzip 369,51 (marge 0,33) ; garde RAS. Sur un tag rapide = « bande toujours » de fait (ses `!`). Le vrai « une fois pour toutes » = un découpeur du CONTOUR (chantier, à proposer après le gate). Leçon 161 (suite), T26 (suite). **REPRISE** : Reda reteste tout (⌘⇧R) ; si bon → les 16 gestes (mémoire encre-liste-a-rejouer-2026-09-16) ; sinon → pont (lien complet) + capture + `gomme()`. Garde (à savoir) : tolérance d'1 px de dessin dans « section pleine » ; la découpe ne subsiste que sur les traversées franches (5 bilans sur 16 au banc) ; chaque refus cuit une bande pour toujours (dette 2.11.1, ordre de grandeur nouveau).
>
> # 🟢 2026-09-17 (soir) — GOMME, 4e CORRECTIF (6246631) : L'EMBOUT ROND MORDU EN PARTIE ET LA MORSURE PARTIELLE ISOLÉE À PAS LÂCHE SONT REFUSÉS (BANDE GARDÉE) ; LE PROCHAIN PAS EST LE RETEST DE REDA (⌘⇧R), PUIS SON ARBITRAGE SUR LA MORSURE INTÉRIEURE
>
> Reda est revenu avec sa console (« des `!` pour les traits qui gomment correctement, pas pour les
> autres »), une vidéo (Bureau, 20:14) et le pont MCP ouvert (il ouvre lui-même le lien d'`encre_pont_lien`).
> Sa phrase : « une pointe moins grande au début d'un trait… un arrondi avec une gomme plus petite ne
> fonctionne pas ». Lecture : **la bande gardée (`!`) est toujours juste, c'est la DÉCOUPE qui ment.**
> Deux mécanismes dans T2 : (a) l'embout rond — `rubansDepuisSections` redonne le rayon plein au cap,
> juste pour le lasso (le pris s'en va), faux pour la gomme (le pris est détruit, le survivant rebouche) ;
> une morsure dans le disque au-delà du point 0 n'est vue par personne ; (b) la morsure partielle à un
> point ISOLÉ d'un tracé lâche — spline déformée, encre AJOUTÉE (−62/−235/−71 px). Correctif :
> `morsurePartielleInfidele` (transverse.ts, pendant de `bandeInvisibleAT1`), deux causes nommées
> (« embout rond mordu en partie », « morsure partielle entre deux points trop espacés »), onze au total ;
> banc 5bis-G (24 positions : rouge 17/24 sur HEAD, vert 24/24 à 43-85 % de l'aperçu) ; gomme-destructive
> 70/0/6, garde RAS + 3 corrections, gzip 369,53 (marge 0,27). **MESURÉ ET RETIRÉ** (ne pas rejouer sans
> relire le doc-comment) : la règle R2 large casse 5ter (pas 23 > rayon 8, PAS dense) et les deux peignes ;
> le refus « morsure intérieure » casse 5ter et le translucide voisin. **RÉSERVE OUVERTE (garde, point 7,
> « le plus lourd pour le gate »)** : une pointe plus fine que le trait posée sur son AXE, sur un tracé
> DENSE (tracé lentement), rend `materialisee true · refus null · 6 px sur 466` — même ressenti que le
> constat, sans bande ni cause : tranche à venir (peser les deux composantes du complément), OU
> l'arbitrage 2.11.1 « bande toujours » qui ferme toute la classe. Second constat de la vidéo, noté non
> traité : après une découpe, les bandes ANCIENNES cessent de mordre ~2,5 s (recuisson du champ,
> 77 → 96 → 77 d'encre) puis reviennent. Le frôlement couvrant deux points (réserve de la n°160) est
> fidèle (bande 86 % / découpe 92 %). Leçon 161, T26 du fichier de run. **REPRISE** : Reda reteste (⌘⇧R,
> petite gomme sur des bouts ronds, dans la largeur, entre deux points) ; s'il tombe sur la morsure
> intérieure sur trait lent → lui poser l'arbitrage ; puis les 16 gestes (mémoire
> encre-liste-a-rejouer-2026-09-16). `document_traits` du pont rend des unités de CADRE (1 000 sur la
> largeur de la vue), la boîte de `vision_capturer` prend le MONDE (coin haut-gauche).
>
> # 🟠 2026-09-17 (01:15, avant /clear) — VERDICT DE REDA APRÈS 585737d : « ÇA FONCTIONNE MIEUX MAIS IL RESTE DES CAS DE GOMME NON TRAITÉS » — LA REPRISE COMMENCE PAR LUI DEMANDER CES CAS
>
> Ne pas re-chercher à l'aveugle (les repros synthétiques ont raté deux fois le geste réel, leçons 158/160).
> Pour CHAQUE cas restant, lui demander : le geste en une phrase (vite/lent, tenu, frôle/traverse, un ou
> plusieurs traits), `window.__encre.gomme()` collé juste après le relâché, une capture pendant et une après
> — ou le pont (`encre_pont_lien`, il ouvre lui-même le lien sur 5173, onglet devant). Lire `refus` (neuf
> causes), `materialisee`, `mordus/candidats`, `coupes`. Pistes connues non couvertes : frôlement couvrant
> DEUX points d'un tracé lâche ; geste enveloppant → refus budget → bande ; arbitrage 2.11.1 (« bande
> toujours ») qui supprimerait la classe entière. gzip 369,20/369,80 : 0,60 ko de marge. Puis les 16 gestes
> (mémoire encre-liste-a-rejouer-2026-09-16). Détail des trois correctifs : bandeau ci-dessous.
>
> # 🟢 2026-09-17 (nuit) — GOMME, 3e CORRECTIF (585737d) : LE FRÔLEMENT DE BORD ENTRE DEUX POINTS EST VU, LA COUVERTURE EST COMPLÈTE PAR SOUS-ÉCHANTILLONNAGE ; LE PROCHAIN PAS EST LE RETEST DE REDA PUIS LES 16 GESTES
>
> Après 641e316, Reda : « la gomme marche une fois sur deux ». Ses deux bilans : efface MAL = `materialisee
> true, coupes 1` (DÉCOUPE) ; efface BIEN = refus « bande plus fine » (BANDE gardée). Moteur déterministe
> (même geste → même résultat, toutes vitesses), découpe PROPRE sur trait isolé (images). Repro décisif :
> une gomme 12 courte qui frôle le BORD d'un trait à pas 70 sans toucher l'axe → 2/7 positions invisibles
> (mordus 0, refus null, entaille refermée), 5/7 réduites à une tranche (retiré 3-15 px au lieu de 400).
> Cause : T1 aux points, T2 bissecte l'AXE ; la fidélité vient de la DENSITÉ (le cas 5ter dense est bon).
> Correctif 585737d : `sectionTransverseEn` (cœur de T1 extrait, au bit) + `bandeInvisibleAT1(baked,
> sections, poly, sousPas)` : sous-échantillonne chaque segment aux deux sections vides à la finesse du
> rayon de la bande (en local du trait : `rBande × s.drawZoom / dz`, bbox élargie du rayon du trait) et
> refuse une morsure isolée sans traversée (même cause nommée). Bloc 5bis-F du banc (rouge sur
> HEAD), 5ter et traversée franche restent DÉCOUPÉS, garde (1 bloquant corrigé : coût non borné → budget de
> TRAVAIL `GOMME_TRAVAIL_MAX = 1,5e6` tests d'arête (10,8 ns/test dans Chrome ≈ 16 ms ; à 4e6 la scène
> « 64 candidats sous un U » passait à 58 ms sans refus), compteur `{reste}` passé à `bandeInvisibleAT1`,
> épuisement lu à `< 0`, refus nommé « budget de sous-échantillonnage (N sections épuisées, contour M
> sommets) », NEUVIÈME cause, bloc 5bis-B `gomme().ms < 30` ; + `l`/`sousPas` non finis → sauté/plancher),
> leçon 160, gzip 369,20 (plafond 369,80, marge 0,60). Contrepartie du budget : un geste ENVELOPPANT qui ne touche rien retombe sur la bande (dette
> pré-T7 : une bande qui ne mord rien est posée) — suite propre = pré-filtre par PROXIMITÉ à la polyligne
> de la gomme au lieu de la bbox globale (le mauvais écrémage pour un U). RÉSERVES écrites, non couvertes : un frôlement qui couvre DEUX
> points d'un tracé lâche passe encore en découpe (prises=2 ; élargir ferait refuser le 5ter dense) ; un
> dab minuscule hors axe dans un trait épais et lâche garde désormais la bande (prises=1) — conception, à
> dire à Reda. **Trois bugs de gomme en 24 h** (croisement dbb8681, QuickShape 641e316, frôlement) :
> le refus « bande gardée » est désormais FRÉQUENT sur les traits rapides — arbitrage 2.11.1 pour Reda
> (« bande toujours » ?). Reda : « j'ai choisi Fable pour régler ce problème ». **REPRISE** : il reteste
> (⌘⇧R, tag, gomme dans tous les sens : chaque entaille de l'aperçu doit rester) ; si bon → lui recoller
> la liste des 16 gestes (mémoire encre-liste-a-rejouer-2026-09-16) ; si un cas résiste → pont en direct.
>
> # 🟢 2026-09-17 — REPRISE (SUITE) : LA GOMME NE SE CRISTALLISE PLUS (641e316) ; LE PROCHAIN PAS RESTE LE RETOUR DE REDA SUR LE PUPITRE
>
> Après le correctif « refus par croisement » (dbb8681), Reda a retesté sa gomme sur un tag : « à
> l'horizontale ça marche, à la verticale non ». Diagnostic (5 captures + bilan `window.__encre.gomme()`
> collé) : ce n'était PAS l'effacement, c'était QuickShape. Un geste de gomme droit et un peu tenu se
> faisait cristalliser en « Ligne » (toast « Ligne — Échap pour annuler » sur sa capture) ; l'effacement
> suivait la forme redressée au lieu du geste, et le réflexe Échap (que le toast propose) annulait tout.
> Ses va-et-vient horizontaux rapides ne cristallisaient jamais → effaçaient. Le mode ligne excluait DÉJÀ
> la gomme (`ligneArmee = !liveIsErase && …`) mais le déclencheur QuickShape non — un oubli. Correctif :
> `!liveIsErase` ajouté au déclencheur QuickShape (main.ts ~21347), commit 641e316. banc-quickshape cas 9
> (gomme tenue ne cristallise pas : verrou true + toast « Ligne » sur HEAD → verrou false + toast masqué
> après) + cas 10 (le pinceau cristallise TOUJOURS, contrôle) ; garde RAS ; leçon 159 ; gzip 368,82. À
> rejouer par Reda : recharge FORCÉE (⌘⇧R), tag tracé vite, gomme dessus dans tous les sens — plus jamais
> de « Ligne » sur la gomme, elle suit toujours la main. Repros : scratchpad/repro-qs-gomme.mjs,
> repro-qs-edition.mjs. Si un cas résiste, le regarder en direct par le pont (lien via `encre_pont_lien`).
>
> # 🟢 2026-09-16 (après-midi) — REPRISE : GOMME PIXEL CORRIGÉE UNE SECONDE FOIS (dbb8681), LE PROCHAIN PAS RESTE LE RETOUR DE REDA SUR LE PUPITRE
>
> Reda est revenu (« on reprends ») avec 5 captures : la gomme pixel sur un tag en zigzag, l'aperçu creuse
> tout, au relâché presque tout se referme ; un trait droit de gomme disparaît entièrement. Reproduit par
> le protocole de la leçon 150 avec un geste en U qui croise le MÊME trait deux fois (gomme 12, pas 46,7) :
> 6 positions sur 8 découpaient un croisement et laissaient l'autre se refermer. Cause : le refus « bande
> plus fine que le pas du trait » (leçon 150) se décidait PAR TRAIT (aucun point pris), l'aveuglement de
> `sectionsTransverses` est PAR CROISEMENT. Correctif : `croisementAveugle(baked, sections, poly)` remplace
> `axeRencontrePoly` (transverse.ts) — un segment aux deux sections vides qui croise le bord → refus, bande
> gardée = l'aperçu. Banc gomme-destructive : cas « 5bis-U » (rouge 6/8 sur l'ancien code, vert après),
> 49/0/5 ; garde RAS + 3 remarques appliquées ; leçon 158 ; gzip 368,81. QuickShape n'était PAS en cause
> (la gomme se cristallise en ligne/polyligne au maintien et découpe aussi bien — mesuré). Pupitre 00271356
> republié : 2.2.1 « Fait depuis » complété, 2.11.1 réécrit (le refus tombe dès qu'UN croisement est
> aveugle → plus fréquent sur les traits rapides, c'est le prix d'un aperçu fidèle : à trancher par Reda),
> ajout « gomme par pixel » mis à jour en base, onglet Suivi. Réserves de la garde non codées : coût du
> pire cas (zigzag à centaines de sommets × 64 candidats) non chiffré ; fréquence réelle du refus sur une
> planche dense inconnue. **REPRISE** : identique au bandeau ci-dessous (lire les réponses par `read_db`),
> plus le geste à rejouer : tag tracé vite, gomme pixel en zigzag, relâcher — chaque entaille reste.
>
> # 🟢 2026-09-16 (03:30) — RUN « SUITE DU GATE IA » CLOS : 10 TRANCHES COMMITTÉES, PUPITRE REPUBLIÉ, LE PROCHAIN PAS EST LE RETOUR DE REDA SUR LES CARTES « FAIT DEPUIS »
>
> Reda a joué le gate IA (37/37 gestes, 11/42 arbitrages, 1 ajout, 28 captures, 06 → 14/09) puis a demandé
> le 15/09 « corrige tout ce que j'ai notifié, sans interruption ». Fait, sur `vague10-theme`
> (`main` INTACT 799d752, rien de mergé, rien de déployé) — fichier de run `docs/gate-ia-run-2026-09-15.md`
> (T1-T22, tous FAIT ou PARQUÉ avec raison) : 7240cb9 MCP serveur (invite « dessiner » en UNE phrase,
> repère par numéro ou nom, sinon la vue ; refus « onglet masqué » ; consigne « n'ouvre aucun navigateur » ;
> capture d'invite bornée 8 s) · aa90153 gomme fine (« bande plus fine que le pas du trait », leçon 150) ·
> 17b8953 badge en bas · ad05262 pont onglet (visibilité) · 26277b0 formes cristallisées parfaites
> (`brosseFermee` + option `ferme` du tessellateur, épaisseur constante, pivot ⌥, tap ⇧, ⌥ triangle ; leçons
> 151-153) · f694d26 + fe378ea outil Sélection (Échap quitte, second tap S/V, verrou de geste, Sélectionner
> le contenu ; leçons 154-155) · 575fa6d habillage (actif > survol, `.hors-outil`, copie de secours ; 156) ·
> 1640279 texte (posé au clic, compteurs vivants, « Se posera en CONTOURS » ; 157). Garde RAS à chaque tranche
> (deux passes quand elle a trouvé), bancs verts (jonction, habillage, selection-sortie neufs), gzip 368,80 ko
> (plafond du run 369,80). **Pupitre 00271356 republié** : chaque carte traitée porte un bloc vert « Fait
> depuis » avec le geste à rejouer, bloc E = 5 tests neufs (onglet masqué, invite en une phrase, sans onglet,
> mesurer pendant, preset inexistant), § 2.11 = 3 arbitrages nés du run (gomme fine geste entier ou trait
> par trait, résidu de jonction étoile/hexagone, surplus après Simplifier), ajout « gomme par pixel » marqué
> traité. **REPRISE** : lire ses réponses par `read_db` (README du pupitre) — d'abord les cartes « Fait
> depuis » qu'il re-marque KO/à revoir, puis le bloc E, puis § 2.11, puis les 31 arbitrages restants
> (§ 2.3 → § 2.10, « aujourd'hui » tant qu'il n'a rien dit). Parqués (dans « La suite ») : galerie plein
> écran (D.1.2), lettres pleines + édition d'un texte posé (C.3), polygones réguliers ⌥ (m ≥ 5), découpe de
> mcp.js, `sock === onglet`. ⚠️ Pendant le run j'ai tué par erreur le serveur MCP `encre` de sa session
> (`pkill -f serveur/mcp.js`) : il doit refaire `/mcp` — JAMAIS ce pkill (mémoire encre-jamais-pkill-mcp).
> À vérifier par Reda seul : que Claude Code transmet bien la phrase entière à l'invite (geste E.2).
>
> # 🟢 2026-09-06 (11:00) — GATE IA EN COURS SUR LE PUPITRE — GESTES RÉÉCRITS ET REPUBLIÉS (64fbe37), PLUS RIEN EN VOL
>
> La réécriture en langage courant est FAITE et republiée à la même adresse : 37 gestes en étapes
> numérotées, 36 blocs « À coller » (18 commandes console exécutées avec succès sur 5174), jargon
> expliqué, sorties avec le compte de ⌘Z. Non vérifiable : les 6 lignes en langage naturel de D.4.x
> (Claude Code) et le ressenti du bloc C. **REPRISE** : lire ses réponses par `read_db` (README) et
> traiter : bloquants → KO → arbitrages prioritaires → ajouts, une tranche par item, même régime.
> Le bandeau ci-dessous (03:50) décrit l'état d'avant ; sa marche « relancer la réécriture » est caduque.
>
> # 🟢 2026-09-06 (03:50) — GATE IA EN COURS SUR LE PUPITRE — RÉÉCRITURE DES GESTES EN LANGAGE COURANT À FINIR
>
> **Le pupitre** : https://claude.ai/code/artifact/00271356-7916-44e6-b2e8-a6978cb811b0 (capacité `db`,
> mode d'emploi `docs/pupitre-encre-README.md`). Reda a répondu A.1, A.2, B.1 = OK, puis a dit que les
> gestes étaient confus (« un preset de style ? quatre chemins d'un coup, comment concrètement ? »).
> **EN VOL au moment du /clear** : un agent réécrivait `pupitre-ia.json` (scratchpad de la session
> 79083ce3, `…/scratchpad/pupitre-ia.json`) avec, pour chaque geste, `etapes` (2-8 étapes en langage
> courant, jargon expliqué) + `coller` (`[{quoi, code}]`, commandes RÉELLES exécutées avec succès sur
> 5174 avant d'être inscrites), arbitrages en `etapes`, préalables avec `verification`. Le rendu de
> ces champs est DÉJÀ dans `docs/pupitre-encre.html` (e5d85a1).
> **REPRISE** : (1) si `…/scratchpad/pupitre-ia.json` de cette session existe avec des `etapes`,
> le copier en `docs/pupitre-encre-donnees.json` ; sinon relancer la réécriture (agent Opus, brief =
> les 7 règles ci-dessus, sources docs/api.md, src/api/schema.ts, src/api/commandes/*.ts, src/main.ts,
> docs/mcp.md, vérification Playwright sur 5174, jamais 5173) ; (2) regénérer et republier avec `url`
> (README) ; (3) lire ses réponses par `read_db` et traiter : bloquants → KO → arbitrages prioritaires
> → ajouts, une tranche par item, même régime (Opus, garde bloquante, banc, commit). Jamais de merge sur
> main. Tout le reste du chantier est clos (voir bandeau du 05/09 12:15 ci-dessous).
>
> # 🟢 2026-09-05 (12:15) — RUN AUTONOME « DESSINER AVEC L'IA » TERMINÉ — LE PROCHAIN PAS EST LE GATE MANUEL DE REDA
>
> **Tout est codé, revu, gardé, committé** : sous-projet 1 API (4683067), tas 2 UX outils
> (33c308a), sous-projet 3 MCP (T1-T5 + vague finale de branche **1e991a5**). Dernier code :
> 1e991a5 ; `main` INTACT (799d752) ; rien de déployé ; JAMAIS de merge sans son « c'est bon ».
> **Le dossier de gate est `docs/dossier-de-gate-ia.md`** (1 243 lignes : 37 gestes en 4 blocs
> A neutre / B console / C tas 2 / D MCP, 42 arbitrages, § 4 réserves, § 5 revue finale).
> Chiffres finaux : banc:mcp 89/0/25 · 42/0/13 · 118/0/29 ; banc:api 281/0 + 24/0 ; gzip 366,31
> / plafond MCP 367,79 ; chunk pont 1,70 ; `src/` intact hors T2 (+1 ligne en vague finale).
> Après le gate : découpe de `serveur/mcp.js` (config / masque / schemas-connus) et du banc
> (plan au § 5 du dossier), durcissement `sock === onglet` si « Couper » ne doit plus exiger un
> rechargement (§ 2.8.5). Registres SDD conservés (`.superpowers/sdd/*/progress.md`).
> Reprise après /clear : « Reda a joué le gate IA — traite ses constats (docs/gate-manuel-constats.md) ».
>
> # 🟣 2026-09-05 (11:30) — ÉTAT DU RUN : MCP 5/5 TRANCHES CLOSES (HEAD 2a7c2a5), REVUE FINALE DE BRANCHE EN COURS, DOSSIER DE GATE RÉDIGÉ (510ba61, § 5 à compléter)
>
> **MCP complet** : T5 close en 9d3313e + 2a7c2a5 (revue : l'invite ne promet plus une image
> absente, « Image jointe : OUI/NON » avec cause ; garde : ceinture sur repère absent) ;
> banc:mcp 88/0/24 · 37/0/11 · 114/0/28 ; src/ intact depuis T2. **Revue finale** de branche
> (revue-finale-mcp, Opus, 91c6426..2a7c2a5, 16 commits) en cours → UNE vague de correctifs →
> re-revue → compléter `docs/dossier-de-gate-ia.md` § 5 (+ étapes 6/7 du bloc D : « Image
> jointe : OUI/NON ») → gate manuel de Reda. Jamais de merge sur main. Registres CONSERVÉS.
>
> # 🟣 2026-09-05 (10:45) — ÉTAT DU RUN : MCP T1-T5 COMMITTÉES (HEAD 9d3313e), REVUE T5 EN COURS, PUIS REVUE FINALE DE BRANCHE ET DOSSIER DE GATE
>
> **MCP T5** (ressources encre://…, invites dessiner/critiquer/tester, docs/mcp.md, + I1-I3
> de la revue T4) committée 9d3313e : garde (repère NaN/Infinity dicté au modèle → estIdRepere
> forme + valeur, argumentsFautifs avant le plan), 2 rounds ; banc:mcp 88/0/24 · 37/0/11 ·
> 106/0/26 ; src/ intact. **T4 approuvée** (3eaa376). Revue T5 en cours (revue-mcp-t5) →
> revue FINALE de branche MCP (Opus, 91c6426..HEAD) → UNE vague de correctifs → re-revue →
> `docs/dossier-de-gate-ia.md` (matière extraite : 53 SIGNAL, 59 différés, 27 rulings des 3
> registres, au scratchpad) → gate manuel de Reda. Jamais de merge sur main.
>
> # 🟣 2026-09-05 (08:00) — ÉTAT DU RUN : MCP T1-T4 COMMITTÉES (HEAD 3eaa376), REVUE T4 EN COURS, PUIS T5 RESSOURCES/INVITES/DOCS
>
> **MCP T4** (image au modèle + cache de schémas) committée 3eaa376 : garde 2 violations
> (mime non-image / base64 invalide → -32602) + E1 (version du cache : servi à froid et
> nommé, remplacé à l'appairage — ruling) + 5 mineurs + 3 résiduels (liste blanche png/jpeg/
> webp/gif, svg exclu), 2 rounds ; banc:mcp 88/0/24 · 37/0/11 · 67/0/18 ; src/ intact.
> Revue Opus en cours (revue-mcp-t4). Puis T5 (serveur/ressources.js, invites.js,
> docs/mcp.md), revue finale de branche, `docs/dossier-de-gate-ia.md`, gate de Reda.
>
> # 🟣 2026-09-05 (07:05) — ÉTAT DU RUN : MCP T1-T3 CLOSES (HEAD 89b86dd), T4 « IMAGE AU MODÈLE + CACHE DE SCHÉMAS » DISPATCHÉE
>
> **MCP T3** close en 3afe310 + 89b86dd : revue Opus (ENCRE_JETON="" rendait tout processus
> local maître → jetonValide/portValide uniques dans pont.js, refus de démarrage code 1),
> re-revue 12/12, garde ciblée 6/6 ; banc:mcp T1 88/0/24 · T2 37/0/11 · T3 49/0/11 ; src/
> intact. **T4** en cours (impl-mcp-t4, BASE 89b86dd). Puis T5 (ressources/invites/
> docs/mcp.md), revue finale de branche, `docs/dossier-de-gate-ia.md`, gate de Reda.
>
> # 🟣 2026-09-05 (06:30) — ÉTAT DU RUN : MCP T1-T3 COMMITTÉES (HEAD 3afe310), REVUE T3 EN COURS, PUIS T4 IMAGE + CACHE
>
> **MCP T3** (serveur MCP stdio, outils dérivés d'api.schemas, .mcp.json) committée 3afe310 :
> garde 3 violations (jeton en clair sur stdout dans les descriptions, mode dégradé sans
> cause, ok:true sans sortie) + id strict + journaux bornés + version bornée, 3 fix rounds ;
> banc:mcp T1 77/0/22 · T2 37/0/11 · T3 41/0/9 ; src/ intact, gzip 366,31. Revue Opus en
> cours (revue-mcp-t3). Puis T4 (image au modèle + cache de schémas, greffer sur l'abonné
> surOnglet existant, versContenuMcp passe par masquer), T5 ressources/invites/docs/mcp.md,
> revue finale de branche, dossier de gate IA.
>
> # 🟣 2026-09-05 (05:40) — ÉTAT DU RUN : MCP T1 + T2 CLOSES (HEAD 305fea2), T3 « SERVEUR MCP STDIO » DISPATCHÉE
>
> **MCP T2** (pont dans l'app + badge « agent connecté ») close en a22987c + 305fea2 :
> garde (4003/4004 muets, pontPort non validé) + revue Opus (le pont répond toujours,
> trame après renoncement ignorée) + re-revue Sonnet 8/8 + garde fix3 RAS ; banc:mcp
> 70/0/20 + 37/0/11, banc:api 281/0 + 24/0, gzip 366,31 / plafond MCP 367,79. **T3** en
> cours (impl-mcp-t3, BASE 305fea2 : outils dérivés d'api.schemas, garde de prémisse SDK).
> Signaux de gate au registre (pic capture pendant pan/zoom, textes des toasts).
>
> # 🟣 2026-09-05 (03:55) — ÉTAT DU RUN : MCP T1 CLOSE (1574214 + 0795175), T2 « PONT DANS L'APP + BADGE » DISPATCHÉE
>
> **MCP T1** : serveur de pont Node livré, revue Opus (raison de fermeture non bornée,
> plafond en UTF-16, réponse non validée) + garde (client au mauvais jeton tuait le pont)
> → 2 fix rounds committés 0795175, banc:mcp 69/0/19 CP. Six durcissements différés
> listés au registre. **T2** en cours (impl-mcp-t2, BASE 0795175, Vite 5174 PID 73203).
> Puis T3 serveur MCP stdio → T4 image + cache → T5 ressources/docs → revue finale de
> branche → `docs/dossier-de-gate-ia.md` → gate manuel de Reda. Jamais de merge sur main.
>
> # 🟣 2026-09-05 (02:30) — ÉTAT DU RUN : TAS 2 CLOS (33c308a), SOUS-PROJET 3 MCP DÉMARRE (T1 SERVEUR DE PONT)
>
> **Tas 2 CLOS** : 12 tranches, revue finale de branche (1 Critical corrigé : suppression
> d'une zone nommée en un clic), vague unique de correctifs a9a7b85 (`src/metas.ts` gouverne
> le manifeste `.encre`, noms de zones uniques, écriture par la façade rechargée), re-revue
> propre, corpus de 57 bancs rejoué sur worktree isolé (54 verts, 2 préexistants attestés),
> `banc:api` 281/0 + 24/0 au repos, gzip 365,79 / 365,88, leçons 143-147. `main` intact.
> Registre conservé : `.superpowers/sdd/2026-09-04-tas2-ux-outils/progress.md` (+ rulings-tas2.txt).
> **MCP** : plan re-ancré sur l'arbre (4a1b4e2), registre `.superpowers/sdd/2026-09-04-mcp/`
> (15 rulings dont C15 : `durable` → annotations MCP), briefs 1-5 extraits, T1 dispatchée.
> Même régime (implémenteur Opus → garde bloquante → commit → revue Opus → re-revue Sonnet ;
> `serveur/` en JS ESM @ts-check avec son propre package.json ; bancs sur 5174 ; JAMAIS 5173).
> Reprise après /clear : « Reprends le run autonome du chantier IA — registre MCP ».

> # 🟣 2026-09-05 (00:30) — ÉTAT DU RUN : TAS 2 « UX DES OUTILS » 12/12 CLOSES (HEAD 0e38d6c), REVUE FINALE DE BRANCHE EN COURS, PUIS MCP
>
> **Tas 2 : les douze tranches sont committées** sur `vague10-theme` (T1 8bf2f95 →
> T12 0e38d6c, 23 commits, gzip 365,42 sous le plafond 365,88), chacune passée par
> implémenteur Opus → garde `hot-path-guard` Opus bloquante (+ re-gardes) → commit →
> revue Opus → fix rounds → re-revue Sonnet. `main` intact. Registre complet (78
> lignes Ruling / minor (deferred) / SIGNAL) : `.superpowers/sdd/2026-09-04-tas2-ux-outils/
> progress.md`. **En cours** : revue FINALE de branche (agent `revue-finale-tas2`, Opus,
> paquet `review-1fc7d02..0e38d6c.diff`) + rejeu du corpus de bancs (`corpus-tas2`, Sonnet,
> Vite 5175) → UNE vague de correctifs → re-revue scopée → tas 2 CLOS → **MCP** (plan
> `docs/superpowers/plans/2026-09-04-mcp.md`, registre `.superpowers/sdd/2026-09-04-mcp/`,
> briefs à extraire) → `docs/dossier-de-gate-ia.md`. Leçons 143-145 versées. Le rouge de
> `banc:gomme-destructive` était un instrument périmé (constat n°32) : pilote corrigé c04ea01.
> Règle de Reda : toute commande longue en arrière-plan d'office (CLAUDE.md projet + global).
> Reprise après /clear : « Reprends le run autonome du chantier IA — registre tas 2, puis MCP ».

> # 🟣 2026-09-04 (13:15) — ÉTAT DU RUN : SOUS-PROJET 1 (API) CLOS EN 4683067, TAS 2 « UX DES OUTILS » DÉMARRE PAR SDD, MCP PLANIFIÉ
>
> **Sous-projet 1 (API interne) : CLOS.** Revue finale de branche (Opus) →
> vague unique de correctifs (I1-I7, M1-M8, L27) → garde bloquante (1 défaut
> réel attrapé : l'arc adaptatif sans plafond) → correctifs → re-garde RAS →
> commit **4683067** → re-revue scopée (Sonnet) PROPRE. `main` intact. banc:api
> 281 OK · 0 KO · 100 CP + 24 OK · 0 KO ; gzip **357,88 ko** = référence du tas 2
> (plafond 365,88). Registre complet : `.superpowers/sdd/2026-09-02-api-interne/
> progress.md` (bloc « SOUS-PROJET 1 CLOS » + signaux pour le gate). Leçons
> 143-144 (un cas de banc destructeur se place EN DERNIER ; un long banc écrit
> en direct, `ENCRE_LIVE=1`). La session du matin a été COUPÉE à 08:41 en plein
> correctif : tout a été repris depuis l'arbre, sans perte.
> **Tas 2 (UX outils)** : `docs/superpowers/plans/2026-09-04-tas2-ux-outils.md`,
> 12 tâches (A7, A6, A15, A11, A12, A20, A27a/b, A18, A19, A8a/b), registre
> `.superpowers/sdd/2026-09-04-tas2-ux-outils/progress.md` (15 rulings, briefs
> 1-2 extraits) — EN COURS par `superpowers:subagent-driven-development`,
> même régime (implémenteur Opus → garde Opus bloquante → banc sur 5174 → un
> commit → revue Opus → re-revue Sonnet).
> **MCP** : plan écrit, amendé (14 rulings) et committé (6788b05) :
> `docs/superpowers/plans/2026-09-04-mcp.md`, registre `.superpowers/sdd/
> 2026-09-04-mcp/` — démarre APRÈS le tas 2.
> Pièges de banc : Vite sur **5174** à lancer soi-même (`npx vite --port 5174
> --strictPort`), Chromium ne démarre pas sous le bac à sable, un banc de 280
> cas prend 12-15 min, tuer les Chrome résiduels d'un run tué (sinon
> GL_OUT_OF_MEMORY). Reprise après /clear : « Reprends le run autonome du
> chantier IA — registre `.superpowers/sdd/2026-09-04-tas2-ux-outils/progress.md` ».

> # 🟣 2026-09-04 (~06:00) — ÉTAT DU RUN : API T1→T10 CODÉES, REVUE FINALE EN COURS, TAS 2 ET MCP PLANIFIÉS
>
> **Sous-projet 1 (API interne) : les dix tâches sont committées** sur
> `vague10-theme` (HEAD b82a5a7 côté code ; commits docs c52f695 leçon 142,
> c1eafca/c0ba7a9 plan tas 2). banc:api 267 OK · 94 contre-preuves ; gzip
> 357,25 ko = +1,57 au-dessus du plafond 355,68, ACCEPTÉ par ruling (≤ 2 ko,
> surcoût en refus nommés). `main` intact. Registre complet (rulings, mineurs
> différés, signaux gate) : `.superpowers/sdd/2026-09-02-api-interne/progress.md`
> (dernière ligne = l'étape en cours). **Revue finale de branche** (agent
> `revue-finale`, Opus, 0da15cc..b82a5a7) en cours → UNE vague de correctifs
> + une re-revue scopée → sous-projet 1 CLOS.
> **Tas 2 (UX outils)** : plan ÉCRIT et amendé après pré-scan
> (`docs/superpowers/plans/2026-09-04-tas2-ux-outils.md`, 12 tâches ;
> registre `.superpowers/sdd/2026-09-04-tas2-ux-outils/progress.md` avec ses
> 15 rulings) — démarre par SDD dès que le sous-projet 1 est clos (référence
> gzip relevée sur arbre propre, budget +8 ko).
> **MCP** : plan en cours d'écriture par `plan-mcp` (Opus) →
> `docs/superpowers/plans/2026-09-04-mcp.md` (à committer, puis pré-scan, puis SDD).
> Leçons 139-142 versées. Reprise après /clear : même prompt d'une ligne
> qu'en dessous, en remplaçant le registre par celui de la phase en cours.

> # 🟣 2026-09-02 (soir) — CHANTIER « DESSINER AVEC L'IA » : RUN AUTONOME PRÉPARÉ, DÉMARRE SUR LE « GO » DE REDA
>
> **Décision de Reda (02/09 soir)** : « je suis tes recommandations […]
> commence à préparer le terrain pour tout coder d'un trait sans mon
> intervention ». Le chantier remplace le cap précédent (bandeau vert
> ci-dessous, toujours vrai pour l'état du dépôt) ; le **gate manuel de la
> campagne reste dû**, Reda le joue EN PARALLÈLE sur le build actuel.
>
> **Ce qui est écrit (tout committé sur `vague10-theme`)** :
> - Cap : `docs/superpowers/specs/2026-09-02-ia-api-mcp-cap.md`.
> - Spec 1 (API interne, v2) : `…/2026-09-02-api-interne-design.md` — 7 tranches T1→T7.
> - Spec 2 (agent intégré + relais) : `…/2026-09-02-agent-integre-design.md` — 6 tranches.
> - Spec 3 (MCP) : `…/2026-09-02-mcp-design.md` — 3 tranches.
> - Améliorations fonctionnelles (analyse) : `…/2026-09-02-ameliorations-fonctionnalites.md`
>   — tas 1 (géométrie partagée) entre dans la T3 de l'API ; tas 2 (UX outils)
>   = tranches AVANT le sous-projet 2 ; tas 3 attend l'agent.
> - Plan d'exécution du sous-projet 1 : `docs/superpowers/plans/2026-09-02-api-interne.md`
>   (format writing-plans : une tâche par tranche, étapes cochables, code réel).
>
> **Ordre du run (RÉVISÉ 03/09 02:20 par Reda : agent intégré PARQUÉ en fin
> de projet — pas d'IA par clé API, seulement par l'abonnement de
> l'utilisateur = MCP)** : sous-projet 1 (P1-P3, T1→T7) → tranches du tas 2
> → **écrire le plan** du sous-projet 3 MCP (skill writing-plans, agent
> Opus, depuis sa spec et les interfaces RÉELLES du 1) → sous-projet 3 →
> dossier de gate global. Le sous-projet 2 ne se fait PAS maintenant.
>
> **Régime (inchangé, non négociable)** : `docs/protocole-modif.md` à chaque
> tranche (auto-checklist 6 classes → garde `hot-path-guard` en **Opus**,
> BLOQUANTE, relancée par message si elle se tait → banc chiffré avec
> contre-preuve → UN commit, message en français) ; implémentation par
> `implementeur-canvas` en **Opus**, mécanique en **Sonnet**, Fable
> orchestre et arbitre seulement ; progression en % dans chaque bloc ÉTAT ;
> `docs/lecons-erreurs.md` mis à jour à chaque bug ; jamais « Endless
> Paper » dans le code/UI ; **jamais de merge sur main, rien de déployé** ;
> les bancs sur le port **5174** (un onglet neuf sur 5173 prend la main sur le
> document de Reda : le refermer aussitôt) ; les gates ressentis sont
> **DIFFÉRÉS** : un gate global à la fin (dossier `docs/dossier-de-gate-ia.md`
> à écrire, sur le modèle de `docs/dossier-de-gate-global.md`), sauf si Reda
> intervient. Le test réel de l'agent avec une clé Anthropic se fait AU GATE
> avec Reda ; le run n'utilise que le relais factice (cassettes).
>
> **Reprise après /clear pendant le run** : (1) lire ce bandeau ; (2) invoquer
> le skill `superpowers:subagent-driven-development` (il exige la lecture du
> REGISTRE du plan : `.superpowers/sdd/2026-09-02-api-interne/progress.md` —
> git-ignoré, sur disque ; sa première ligne nomme le plan ; les tâches avec
> une ligne `Task N: complete` sont FAITES, ne pas les redispatcher ; reprendre
> à la première tâche sans cette ligne ; une tâche dont la dernière ligne est
> un fix round est au milieu de sa boucle) ; (3) `git log --oneline -20` pour
> confirmer les commits nommés par le registre ; (4) si un diff non committé
> traîne : `git status`, relire le rapport `task-N-report.md` du même dossier,
> finir la garde/le commit ou remiser (`git stash`) avec une note au registre
> — jamais l'écraser ; (5) les briefs `task-N-brief.md` sont déjà extraits
> dans le même dossier ; les rulings, minors différés et signaux pour le gate
> sont TOUS dans le registre (lignes `Ruling:` / `minor (deferred)` / `SIGNAL`).
> Régime des modèles : implémenteurs, gardes et relecteurs en Opus, re-revues
> scopées en Sonnet, Fable orchestre seulement (règle de Reda du 01/09).
> Prompt de reprise en une ligne : « Reprends le run autonome du chantier IA
> (bandeau violet de docs/prompts-reprise.md, registre
> .superpowers/sdd/2026-09-02-api-interne/progress.md) à la première tâche
> non complète, en loop, sans t'arrêter. »

> # 🟢 2026-09-02 (~11:45) — LIRE CECI D'ABORD : LA CAMPAGNE DE FINALISATION EST CLOSE, LE PROCHAIN PAS EST LE GATE MANUEL DE REDA
>
> **État.** Branche `vague10-theme` = **dd04a01** (23 commits depuis 1942df1),
> `main` INTACT à 799d752, git propre, aucun worktree, rien de mergé ni déployé.
> Le bug de l'encre fine (bandeau rouge ci-dessous) est **CORRIGÉ** (cb929ec,
> bloc 1). Les blocs 0 → 5 sont livrés : pupitre 73/73 avec preuve, 0 KO,
> 18 MAIN (artifact b04e3d0a republié) ; constats 28-33 corrigés ; deux barres
> de sélection (n°31) ; corpus 138/138 (130 OK · 3 parqués · 5 MAIN) ; dettes
> D111/V9/B54/11A-1/A3 soldées ; sortie testeurs proposée.
> **Comptes-rendus** : `docs/archives-campagnes/campagne-finalisation/`
> (`etat.md` = état vivant, `bloc0.md`, `bloc2.md`, `bloc4.md`,
> `maquette-n31.md`, `sortie-testeurs.md` = bloc 5 avec la liste EXACTE de
> ce qui reste à la main de Reda, § 3).
>
> **Après la campagne (02/09 matin)** : bug signalé par Reda « quand je me
> déplace entre repères, des fois ça ne fonctionne pas, et la couleur de fond
> a changé sur DALIA ONE » = **loupes orphelines** (la purge de
> `refreshVisible` rétrécissait la liste qu'elle parcourait), corrigé en
> **49e0670 + dd04a01**, banc `banc:loupes-orphelines`, leçon n°138. Reste
> connu, non touché : son document porte un point noir accidentel (trait 325,
> « Calque 18 », tracé au zoom 1e-9, 1,2e10 unités) invisible à DALIA ONE parce
> que le clip T3 vide la géométrie quand la fenêtre est ENTIÈREMENT dans
> l'encre — incohérence latente du clip, à traiter un jour ; la suppression du
> trait est SA décision.
>
> **Reprise après /clear** : (1) lire `etat.md` puis `sortie-testeurs.md`
> § 3 ; (2) ne rien coder tant que Reda n'a pas joué son gate (filtre « Ce qui
> reste à ta main » du pupitre, script iPad + Wacom § 4) ou demandé un
> correctif précis ; (3) tout correctif = docs/protocole-modif.md (garde
> hot-path-guard en Opus, banc rouge nu / vert patché, un commit) ; agents en
> Opus/Sonnet, jamais Fable ; (4) le canvas de Reda = port 5173, un onglet neuf
> y PREND LA MAIN sur son document (bandeau « lecture seule » dans SON onglet
> jusqu'à « Recharger ») : le refermer aussitôt ; les bancs tournent sur 5174 ;
> (5) jamais de merge sur main, rien de déployé, pas de tag sans son feu vert.

> # 🔴 2026-09-01 — LIRE CECI D'ABORD, AVANT TOUT LE RESTE
>
> **Un BUG MAJEUR a été diagnostiqué le 1er septembre 2026 : le rebasage
> d'origine flottante DÉTRUIT l'encre fine quand la caméra s'éloigne.**
> Ce n'est pas un défaut d'affichage : Reda a perdu pour de bon un tag qu'il
> avait dessiné (97 traits effondrés sur UNE seule origine, écrits écrasés
> sur disque, aucun export postérieur pour restaurer).
>
> **Dossier complet, preuve chiffrée, cause racine, correctif proposé,
> fausses pistes déjà écartées et méthode de mesure rejouable :
> `docs/bug-effondrement-encre-fine.md`.**
>
> Statut : ~~DIAGNOSTIQUÉ, NON CORRIGÉ~~ → **CORRIGÉ le 2026-09-02 (cb929ec,
> campagne bloc 1, banc `banc:origines`)** — bandeau gardé pour l'histoire. Il prime sur la file ci-dessous, gate compris — c'est le premier
> bug du projet qui détruit son travail de façon irréversible.
>
> Détecteur en une ligne (console, onglet `?ro=1`) : compter les origines
> DISTINCTES par calque dans IndexedDB ; `uniq < n` = de l'encre est déjà
> écrasée.

> ### 🧰 2026-09-01 (soir) — OUTILLAGE CLAUDE CODE INSTALLÉ (sur GO de Reda)
>
> Après lecture du dossier `CLAUDE CODE MAX` du Bureau (écosystème v4 du 29/08 :
> 181 dépôts >10k★, 8 marketplaces Anthropic, 291 plugins officiels), trois
> plugins de la **marketplace officielle Anthropic** ont été activés **en portée
> locale projet** (`.claude/settings.local.json`, non versionné — le `/plugins`
> de Reda n'y touche pas). Ils prennent effet au redémarrage de la session, que
> Reda fait juste après cette note. **Au premier tour : vérifier que les outils
> `mcp__context7__*` et `mcp__chrome-devtools__*` sont listés et que superpowers
> est en 6.3.0.**
>
> - `typescript-lsp` — diagnostics de type en direct (55 fichiers strict,
>   `main.ts` ≈ 18k lignes) ; binaire `typescript-language-server` 5.3.0
>   installé en global (nvm). Ne dispense PAS du `npm run build` avant commit.
> - `context7` — doc à jour de Pixi 8.19 / perfect-freehand par MCP distant
>   (zéro RAM) ; premier usage prévu : B54, l'attachement depth du FBO d'export.
> - `chrome-devtools-mcp` 1.7.0 — traces de perf réelles (tâches longues, GC,
>   frames) pour les accrocs ressentis ; lancé par `npx` au premier appel.
>   ⚠️ **JAMAIS sur le port 5173 de Reda** (règle inchangée) : un second serveur
>   (`npx vite --port 5174`) ou les bancs. À couper (`false` dans
>   `settings.local.json`) si les 8 Go souffrent.
>
> Aussi faits : superpowers 6.0.3 → 6.3.0 ; 40 marketplaces à jour ; marketplace
> `claude-community` (2 282 plugins scannés par Anthropic) ajoutée SANS rien
> installer — candidat pour la passe des 44 icônes : `supericons` (20k SVG par
> MCP). Écartés, motifs en mémoire `encre-outillage-claude-code` : playwright /
> browser-use (redondants avec claude-in-chrome + le playwright-core des bancs),
> feature-dev / pr-review-toolkit / code-simplifier / ralph-loop (le projet a
> sa méthode), packs généralistes (ECC, gstack, mattpocock…).
> **Compresseurs de tokens (caveman, pith, token-saver, rtk) : JAMAIS sur les
> bancs** — une sortie compressée fausse les mesures et la bit-identité.
>
> État de l'arbre au 01/09 soir : **trois docs NON COMMITTÉS**, aucun code
> touché — `docs/bug-effondrement-encre-fine.md` (nouveau), `docs/lecons-erreurs.md`
> (§ 6 précision numérique), et ce fichier (bannière rouge + ce bloc). À
> committer sur `vague10-theme` (docs seulement). `main` toujours à 799d752.
>
> **→ PLAN DE LA JOURNÉE « FINALISATION » + prompt à coller : § CAMPAGNE
> FINALISATION, en FIN de ce fichier.** Cinq constats de Reda du 26/08
> (captures dans `docs/captures-reda/2026-08-26/`) consignés en n°28-32 de
> `docs/gate-manuel-constats.md`.


> **ÉTAT au 2026-08-01 (marathon relancé par Reda le 30 juillet : « on
> continue toutes les vagues en loop ») :**
> - **VAGUES 5, 6, 7 ET 8 COMPLÈTES.** v5 : 10/10 sur `vague5-couleurs`
>   (tip `b35e900`, ~15 arbitrages). v6 : 25/25 sur `vague6-selections`
>   (tip `04f4ba4`, rotation du canvas comprise, ~30 arbitrages). v7 :
>   9/9 sur `vague7-exports` (tip `fd28ec5` — PNG/JPEG, .encre
>   écriture/lecture, Galerie multi-document, repères+dossiers+liens #hash,
>   SVG, PDF main-écrit, cadre région/DPI/sélection, image de référence ;
>   44 arbitrages, dossier tests-vague7.md ordre de passage rédigé).
> - **VAGUE 8 COMPLÈTE** sur `vague8-texte` (tip `2a59aee`) : **8 tranches
>   livrées sur 9** — socle de guides + symétrie V/H, symétrie complète
>   (quadrant/radial/rotationnel), grilles 2D/iso/points, perspective 1-3
>   points, Drawing Assist par calque, QuickShape 6 formes sur 6, texte en
>   CONTOUR (parseur TrueType maison, 5 fontes embarquées, import), grain
>   « Texturized ». **La 8.8 (glyphes PLEINS) est REPORTÉE AVEC SON CHIFFRE**
>   (14-22 h, dominées par la dispersion sur 12 sites de re-tessellation,
>   pas par l'algorithmique — commit `1dc29cd`) : c'est une question de gate
>   pour Reda, pas une dette silencieuse. **48 arbitrages** + les 5 décisions
>   de cadrage (A→E) ; dossier de gate rédigé **à la FIN** de
>   `docs/tests-vague8.md` (ordre de passage, 17 questions de gate, réserves,
>   4 défauts pré-existants mesurés). ⚠️ Défaut de numérotation dit dans le
>   dossier : les décisions de cadrage portent aussi 1→5 — les citer par
>   LETTRE, les arbitrages de tranche par numéro.
> - `main` n'a PAS bougé. Le gate global ressenti couvre les vagues **4→8** :
>   dérouler tests-vague4.md → 5 → 6 → 7 → 8, arbitrages groupés (les 53 de
>   la v8 s'ajoutent aux ~110 cumulés à la fin de la v7).
> - Bilans de garde : v5 deux familles récidivistes (transitions non
>   soldées, portée CSS) ; v6 zéro défaut chemin pointeur→pixel sur 24
>   tranches ; v7 UNE famille (« l'état qui survit à son sujet », deux
>   occurrences, une ligne chacune) ; v8 des BLOQUANTS réels et fermés (les
>   deux fontes piégées de la 8.7 ; six violations dont deux bloquantes à la
>   8.9, dont un pic de 16,8 ms à la finalisation du premier trait grainé).
>   La v8 est la première depuis la 4 à toucher l'ingestion du trait (8.5)
>   et le shader du moteur (8.9) : le neutre est resté **bit-identique dans
>   les 3 modes à chaque tranche**, avec contre-preuve — mais c'est là que le
>   gate ressenti de Reda compte le plus.
>
> **REPRISE (deux options)** :
> 1. **Gate global d'abord** (si Reda veut tester) : skill `gate-etape`,
>    dérouler les tests-vagueN.md dans l'ordre, arbitrages groupés ; merge
>    sur `main` SEULEMENT après « c'est bon ».
> 2. **Continuer le marathon** : coller le PROMPT DE MARATHON ci-dessous, en
>    pointant la **vague 9**. **Son plan est DÉJÀ ÉCRIT** :
>    `docs/vague9-tranches.md` (T1→T9 + Liquify scopé, murs chiffrés §3,
>    arbitrages d'autonomie §4 — l'arbitrage-mère : couleur = VECTORIEL,
>    effets = raster) et le squelette `docs/tests-vague9.md`. Commencer par
>    T1 (coquille non destructive + HSB, §2.1 — elle paie toute la
>    plomberie). Branche `vague9-adjustments` chaînée sur `vague8-texte`.
>    ⚠️ Le mur du « raster des calques » (`docs/plan-vagues.md` l.108) est
>    déjà décomposé dans le plan : voie V (T1-T4) sans raster du tout, voie
>    R (T5+) avec ses trois murs chiffrés à T5.
>
> (Réglages inchangés : modèle `fable` = boucle, elle ORCHESTRE et committe,
> ne code jamais src/ ; agents mécaniques = `opus` explicitement ; harnais
> Playwright dans le SCRATCHPAD de session, pas dans le dépôt — chaque
> implémenteur frais croit « ne pas piloter Chrome », le corriger d'entrée.
> L'historique du fichier vit dans git.)

## ⏭️ PROMPT DE REPRISE — APRÈS LA CAMPAGNE DE DURCISSEMENT (2026-08-18, 18 commits)

> À coller après le /clear du 18 août. La campagne autonome demandée par Reda
> (« que je trouve le moins de bugs possible ») a produit 18 commits sur
> `vague10-theme`, 12 bancs au dépôt, 135 cas verts, et les leçons 97 à 109.
> **`main` n'a jamais bougé.**

### CE QUI EST ACQUIS

**Les TROIS bugs signalés par Reda le 18 août, corrigés et mesurés :**
- **n°19, le trait qui sort du cadre** (`ccbd299`) — ce n'était pas la pression
  écrasée : **QuickShape se déclenchait tout seul**, son horloge unique
  confondant « pointe immobile » et « pointeur disparu ». A/B : 81 points /
  4 changements de cap / pression constante AU BIT → 161 / 76 / étendue 0,7.
- **n°20, la zone trop large** (`a8dc459`) — **pas un défaut** : le cadre montre
  la COLONNE de retour à la ligne (460 px figés), pas l'encre. Un repère fin
  montre désormais où finit le texte, avec un PIED qui l'empêche d'être lu
  comme un caret.
- **n°18, le texte posé qui s'arrondit** (`197e6fb`) — le lissage de la main
  levée s'appliquait aux glyphes. Écart **9,000 px → 0 EXACTEMENT** (recopie,
  donc égalité au bit). Contre-preuve : le zigzag témoin garde son empreinte
  `bebf0850` et son lissage de 2,424 px.

**SIX défauts que personne ne cherchait, trouvés par les passes adverses :**
- le lasso ne sélectionnait **RIEN dès 17° de rotation** (`4eb26fe`) — AABB
  monde construite de deux coins d'écran, inversée sous rotation. Antérieur à
  la campagne (vague 6) ;
- le garde `decoupeTransverseUtile` était **DÉSARMÉ** (`f9b7305`) — il ne
  pouvait refuser AUCUNE morsure, sa branche de repli étant du code mort ;
- la lame payait **97 % de son balayage pour rien** (`246c063`) — le garde du
  lasso lui manquait depuis le même jour ;
- un **export pris avec un aperçu armé sortait en BLEU** (`21d2f72`) ;
- la gomme **pelait le mauvais trait** (`41237dc`) — elle comparait des `id` là
  où tout le reste compare l'`order` ;
- le **clic désignait le trait CACHÉ** en multi-calques (`116c19e`).

**Et les DEUX plus graves, trouvés en dernier** (`c044a14`) : après un second
doigt, **la lame COUPAIT** (6 → 11 traits) et **la gomme EFFAÇAIT pendant le
pan** (5 → 4). `cancelStroke` était la porte du second doigt et ne connaissait
que `drawing`.

### DEUX TRANCHES ANNULÉES PAR LA MESURE — NE PAS LES ROUVRIR

- le **repli longitudinal** ne borne rien (201 et 401 tronçons y passent) ;
- un **plafond de morceaux sur la lame** bornerait l'axe le plus petit ET
  demandé par l'utilisateur (642 morceaux → 0 ms).

### RÉSULTATS NÉGATIFS ACQUIS — NE PAS RE-CHERCHER

La lame coupe identiquement sous rotation · les Ciseaux n'ont aucune exposition
(un tap = un trait = 2 morceaux) · la classe « deux coins » est FERMÉE ·
`exactCenterline` va au SVG ET au PDF · il n'existe pas de cinquième lecture de
« qui est dessus » · le facettage des O n'est PAS un point de gate (1,3 à 1,8 px
entre ×100 et ×500, rien au-delà).

### LES DOUZE BANCS

`banc:t3` 11 · `banc:rotation` 13 · `banc:cout-lasso` 6 · `banc:cout-lame` 11 ·
`banc:lame-morceaux` · `banc:texte` 12 · `banc:quickshape` 9 ·
`banc:texte-colonne` 20 · `banc:export-teinte` 7 · `banc:gomme-ordre` 5 ·
`banc:visee-calques` 7 · `banc:gestes` 23. **Tous verts, contre-preuves
tombées.** Harnais au dépôt (`bancs/harnais.mjs`, `bancs/pilote.mjs`) — il ne
meurt plus au /clear.

### CE QUI ATTEND REDA AU GATE

1. **LA SEULE CHOSE BLOQUANTE, 30 SECONDES** : touche `d`, pointe posée sur la
   Wacom, vérifier que `events/s` reste **> 10**. Tout le correctif du n°19
   repose sur cette prémisse matérielle, et **le harnais FABRIQUE le tremblement
   qu'il prétend mesurer** — aucun banc ne peut la prouver.
2. L'alpha à 35 % du repère de colonne sur fond sombre.
3. Les **550 ms** de QuickShape, non sourcées (Procreate est ressenti vers 1 s).
4. Le repère absent pendant la frappe **en mono-ligne seulement** (dès 2 lignes
   il est visible).
5. La **gomme cristallisable** (audit D5) — Procreate le fait aussi.
6. Le **texte DÉJÀ POSÉ** reste arrondi (pas de rétro-application : ce serait
   réécrire ses documents).
7. **QUESTION DE COMPORTEMENT** : un trait verrouillé individuellement est
   intouchable au clic et aux Ciseaux, **mais la gomme l'efface**. Quelle est la
   portée VOULUE du verrou par trait ?
8. Nuance du dernier correctif : un booléen armé PENDANT un tracé de lasso est
   perdu si on pane à deux doigts au milieu.

### LA FILE, PAR ORDRE

1. **La lame DROITE (⌥)** : deux sommets, une arête dont la bbox EST la grille,
   donc le garde ne rend rien. Pas une perte de correction — le gain s'évapore.
   Correctif = supercover DDA ; ⚠️ `grilleAretes` est PARTAGÉE avec le lasso,
   donc re-mesurer `banc:cout-lasso`.
2. **⌘Z ne referme pas le chemin ouvert** (cas 16 de `banc:gestes`, épinglé).
3. **`__encre.entree()`** — spec écrite. ⚠️ 6 des 13 cas exigent le VRAI
   matériel : le harnais ne coalesce JAMAIS. Premier consommateur = une session
   Wacom de Reda.
4. **T4 → T5** (y verser `main.ts:10651`) **→ T6 → T7** de la découpe.
5. Paris non mesurés : ce qui survit à un aperçu armé (⌘S, galerie, rejeu — le
   snapshot écrit le PARENT ENTIER) ; la rafale IndexedDB de 514 traits neufs ;
   l'undo d'une entrée `split` à 448 groupes ; **la réjection de paume**, qui
   n'existe nulle part.

### LES RÈGLES DE CONDUITE, TOUTES PAYÉES CETTE NUIT

- **Ne JAMAIS faire la passe d'une garde adverse à sa place** (n°97) — ça m'a
  coûté un commit à refaire. Si elle se tait, **en convoquer une NEUVE**.
- **Réduire la demande à DEUX QUESTIONS FERMÉES** : huit agents se sont tus sur
  des briefs de cinq points ; ceux qui répondent le font sur une demande courte.
- **Vérifier les implémenteurs en JOUANT LE BANC SOI-MÊME** — cinq ont rendu
  « livré » ou rien du tout sur un banc inchangé.
- **Ne JAMAIS mesurer pendant qu'un agent écrit dans `src/`** (arbre et serveur
  partagés).
- Mesures de perf : **worktree jetable + port propre + `ENCRE_URL` en vraie
  variable d'environnement** (`pilote.mjs` la lit à l'import).
- **Ni le lasso ni la lame ne lisent `getCoalescedEvents`** : un banc fait un
  `await` par sommet, sinon Chrome coalesce et les sommets disparaissent.
- **Un seuil encadre les deux colonnes de SON PROPRE A/B, à SA densité** (n°107)
  — vérification en une phrase : « si je retire le correctif, ce cas rougit-il ? »
- **Chercher la preuve d'EXACTITUDE plutôt que l'absence de contre-exemple**
  (n°108) quand la structure le permet.
- **Écrire l'assertion AVANT le titre du cas** (n°109) — test : « quel bug
  ferait tomber ce cas ? ». Deux tautologies ont été démasquées cette nuit.
- **Une perte déduite d'une LECTURE DE CODE peut être un ensemble VIDE** (n°103)
  — mesurer par ENSEMBLES, jamais par cardinaux, avant de refermer un silence.
  J'ai « corrigé » deux fois un silence inexistant, en ajoutant 674 faux positifs.
- **Corriger un motif à un endroit ne le corrige pas là où il se répète** (n°105)
  — j'ai fermé un défaut et l'ai rouvert quinze lignes après sa description.
- Messages de commit **TOUJOURS en heredoc `<< 'EOF'`** (les accents graves en
  `-m` sont interprétés par le shell).

### LE TABLEAU DE BORD

https://claude.ai/code/artifact/68758b6a-c694-493b-ae0a-6ab5b40c9070
Source : `docs/tableau-de-bord.html` — éditer le bloc `PROJET` (données pures)
puis republier. **Après un /clear, passer cette URL en paramètre `url`**, sinon
un doublon est créé.

## ⏭️ PROMPT DE REPRISE — GATE MANUEL + CHANTIER DÉCOUPE (à coller après le /clear du 2026-08-02 soir, 3ᵉ version)

> Reprise du GATE MANUEL d'Encre Infinie + du CHANTIER DÉCOUPE TRANSVERSE.
> Branche `vague10-theme`, **`main` INTACT** — rien ne merge sans mon
> « c'est bon ». Support de test : `docs/parcours-gate.md` (138 entrées,
> 12 étapes). Registre VIVANT des constats : **`docs/gate-manuel-constats.md`**
> (17 constats + arbitrages + feux verts — le lire EN PREMIER).
>
> **JOURNÉE DU 2026-08-02 — 7 constats fermés à MON ressenti** : l'arrondi ×3
> (`ae2d476`), le spectre 4 modes (`7b5454a`), le drag masqué 3 gestes
> (`8ce0ab1`). Leçons **94-95-96** au registre. Protocole CONFIRMÉ par moi :
> garde adverse BLOQUANTE avant chaque commit (dix défauts attrapés ce jour-là).
>
> **CHANTIER DÉCOUPE TRANSVERSE** (`docs/decoupe-transverse.md` — plan complet,
> arbitrage D « le morceau reste un RUBAN », 8 tranches, murs chiffrés) :
> - **T1 + T2 LIVRÉES** (`0663269`, `d3a7aac`) : `src/transverse.ts`,
>   sections → rubans, oracle au banc, garde RAS deux fois.
> - **Drag masqué LIVRÉ** (`8ce0ab1`) : porte unique `poserMeshDeTrait` (les
>   5 constructeurs de `s.mesh`), bandes de gomme en drag = meshes
>   depth-writers pré-champ, feu vert ressenti.
> - **T3 ÉTAIT EN COURS chez un implémenteur au moment du /clear** : brancher
>   le lasso sur la chaîne transverse. ⚠️ **Vérifier `git status` en arrivant**
>   — un diff T3 partiel peut traîner dans l'arbre : le LIRE ; s'il est
>   substantiel le reprendre, sinon `git checkout -- src/` et relancer un
>   implementeur-canvas frais avec le brief re-dérivable du plan (§ T3 +
>   décisions de garde : fast-path neutre bit-identique, détection candidats
>   par rayon, PREVIEW_MAX AVANT le clip, garde n<2, matérialiser avant tout
>   booléen, garde provisoire des lamelles).
> - Après T3 (gate ressenti : oblique + demi-largeur + **l'HALTÈRE du
>   surligneur à juger** — bulbes 22 px sur corps 11, repli consigné) :
>   T4 (garde d'arc transverse) → T5 (jumeaux lame/ciseaux/booléens) → T6
>   (hygiène strokeHitAt) → **T7 gomme destructive** (bande pendant le geste,
>   matérialisation au relâché ; le symptôme tracé « déposer une sélection sur
>   une zone gommée ne mord plus » = MON test).
>
> **ENSUITE, la file** : 3 petits correctifs (modal Simplifier qui ne se
> referme pas, layout Préférences coupé, pipette qui reste armée) → chantiers
> arbitrés (brosses : bibliothèque + création + Studio dans le bouton Brosse,
> AVEC points d'arrêt stylet ; pipette → panneau couleur ; vol de caméra Van
> Wijk-Nuij) → étapes du parcours NON testées : 2 (naviguer), 10 (ajustements),
> 11 (exports), rotation + Ruler Snap de la 7.
>
> **Murs OUVERTS nommés** : spectre translucide de l'APERÇU (RenderTexture sans
> depth) ; netCut translucide (= le même mur, arbitrages joints, à me poser à
> T4/T5) ; backlog : mesh de masque unique par calque (aDepth par sommet),
> depthMask sur l'encre en glissement (option 3 de la garde).
>
> Méthode inchangée : autopsie au chiffre d'abord, banc réel A/B au stash avec
> CONTRE-PREUVE (un banc vert sans elle ne prouve rien — leçon 96 : le saboter
> avant de le croire), garde adverse bloquante RELANCÉE par message (elle finit
> toujours en veille muette), un commit FR par tranche, leçons au registre.
> Fable orchestre et committe, `implementeur-canvas` (opus) code src/,
> arbitrages d'architecture → `fable-arbitre`.
>
> Bancs : serveur 5173 (le mien), harnais Playwright dans le SCRATCHPAD de
> session — à recréer (`npm i playwright-core`) ; ⚠️ le cache ms-playwright a
> DISPARU : `executablePath = /Applications/Google Chrome.app/Contents/MacOS/
> Google Chrome`, headless. Le verser au dépôt reste le point 11A-4.
>
> **Hors code, en attente** : le NOM (registre Procreate/Illustrator) ; les
> 2 arbitrages anciens (axe du guide à 4 211 %, bandeau enregistrement
> 640×48) ; l'arbitrage reporté « déplacé = devant ? » (consigné avec sa
> contradiction) ; la passe d'icônes (44 glyphes) quand j'envoie ma liste.

## ⏭️ PROMPT DE MARATHON (à coller après le /clear)

```
/loop Marathon vagues 5→10 d'Encre Infinie (décision Reda 2026-07-29,
deadline 23:59) : enchaîne les vagues DANS L'ORDRE 5 (couleurs) →
6 (sélections & transform pro) → 7 (galerie/exports) → 8 → 9 → 10,
tranche par tranche, SANS arrêt pour test manuel. Par tranche : brief
implementeur-canvas (opus) → banc réel A/B → hot-path-guard (opus,
BLOQUANT, relancer pour obtenir le verdict) → micro-deltas → commit FR
par l'orchestrateur. Une branche par vague, chaînée sur la précédente
(vague5-couleurs depuis vague4-sensation, etc.). Dossier de gate
CUMULATIF (un docs/tests-vagueN.md par vague, modèle tests-vague4.md).
JAMAIS de merge sur main. Commence par lire docs/prompts-reprise.md
§ MARATHON en entier, puis CLAUDE.md et docs/vague4-tranches.md
(le modèle de méthode).
```

## § MARATHON — mode d'emploi complet

### État au départ

- **Vague 4 COMPLÈTE : 16/16 tranches** sur `vague4-sensation` (~160
  commits, tip = dossier de gate `ae8a954`+). Vérification finale
  gate-etape 4/4 verte (8 zooms ×2,9·10⁷, point à cheval AU BIT).
  **Son gate ressenti est DIFFÉRÉ** — fusionné dans le gate global.
  Les 21 arbitrages de la 4 restent ouverts (tests-vague4.md § DOSSIER).
- `main` = audit de parité seulement. Ne bouge JAMAIS sans feu vert.
- Le comparatif (`docs/comparatif-procreate.md`) est LA feuille de parité :
  §2 donne le contenu officiel de chaque vague, §1.x les rangées
  détaillées avec preuves, §3 les arbitrages produits (A-H).

### Étape 0 du marathon (~20 min, avant la vague 5)

Verser les **leçons 75+** au registre `docs/lecons-erreurs.md` depuis les
messages de commit de la vague 4 (ils portent tout). Candidats : le champ
témoin en trois temps (contre-preuve d'abord) ; un auto-test qui ÉNUMÈRE a
l'angle mort de ce qu'il garde (dériver de la structure) ; les FRÈRES d'une
structure persistée se gardent par `Required<T>` + balayage nommé ; une
source décrit l'EFFET, pas la SÉLECTION (les règles de détection ne se
déduisent pas d'un calibrage) ; un chiffre d'UI dit TOUTES ses hypothèses
(vitesse ET cadence) ; préparer la DÉCIDABILITÉ avant l'ambiguïté (lecture
matériel posée d'avance). Commit docs, pas de garde nécessaire.

### La méthode par tranche (celle de la vague 4, INCHANGÉE — c'est elle qui a produit 19 passes de garde sans un bloquant en aval)

1. **SOURCE d'abord** : handbook + comparatif + docs EP ; dire ce qu'elle
   contredit du brief et la suivre ; ce qu'elle ne donne pas s'assume et
   s'écrit comme divergence.
2. **Périmètre honnête** : chaque mur NOMMÉ avec son chiffre (la famille
   « alpha par sommet + compositing ordonné » en compte déjà 5) ; une
   tranche peut être PETITE (la 8 et la 16 sont des modèles) ; jamais de
   remplissage.
3. **Neutre = bit-identique prouvé** (A/B au stash, empreintes) ; un trait
   posé ne bouge JAMAIS ; réglages au MODÈLE (bornes exportées, un seul
   état jusqu'au moteur — `geo` étalable, leçon 66 fermée) ; persistance
   localStorage défensive, marque de saleté, écriture aux points de REPOS ;
   tout nouveau réglage PAR BROSSE rejoint la mémoire de brosse (structure
   des 4 frères gardée par `Required<Preset>`).
4. **Banc RÉEL** (harnais Playwright du scratchpad) : états d'entrée
   AFFIRMÉS, contre-preuves, champ témoin pour toute garde, sondes de
   zone, ms réelles, A/B au stash, 3 modes (`?seed=1`, dense, legacy).
5. **Règle UX Reda** : jamais d'état sans indicateur ni sortie ; les refus
   s'ANNONCENT ; les chiffres affichés disent leurs hypothèses.
6. **Garde BLOQUANTE** (`hot-path-guard`, opus) par passes, RELANCÉE pour
   obtenir le verdict (elle finit muette sinon) ; micro-deltas jusqu'au
   « RAS commit » ; les signalements se prennent quand ils sont gratuits.
7. **Commit par l'orchestrateur SEULEMENT**, message FR détaillé (les
   commits de la vague 4 sont le modèle), plan de vague (`docs/
   vagueN-tranches.md`) et tests (`docs/tests-vagueN.md`) tenus à jour.

### Rôles et parallélisme

- **UN SEUL implémenteur à la fois dans `src/`** (un seul arbre). Le
  parallélisme d'ÉCRITURE est interdit — SAUF module strictement neuf et
  disjoint (ex. un exporteur) en worktree, intégré par l'orchestrateur.
- Parallélisme de LECTURE libre : cadrages de la tranche/vague suivante
  par agents pendant que l'implémenteur code ; la garde tourne pendant
  les cadrages. Réutiliser le MÊME implémenteur tant que le tissu est le
  sien (la 4 a tourné avec 4 implémenteurs pour 16 tranches) ; le faire
  tourner quand le sujet change ou que son contexte sature.
- Le cycle de tranche reste l'ÉQUIPE (SendMessage, contexte persistant) —
  pas de Workflow pour le cycle ; Workflows possibles pour les lectures
  massives (cadrage complet d'une vague en parallèle).

### Ordre et contenus (comparatif §2 fait foi)

- **VAGUE 5 — Couleurs avancées** (`vague5-couleurs`) : disque/roue HSB,
  Harmony, Value+hex, History, palettes multiples (Cards/noms), panneau
  détachable, **6 thèmes de canvas EP**. ⚠️ ColorDrop = remplissage de
  RÉGION = l'arbitrage B de l'audit (§3) : MUR à documenter (Clipper2,
  chantier), pas à forcer ; Reference layer pareil.
- **VAGUE 6 — Sélections & transform pro** (`vague6-selections`) — LA
  LOURDE, découper fin : clic-sélection + Select Behind (prérequis : la
  teinte de sélection VISIBLE — arbitrage en attente, le régler d'abord),
  4 modes + booléens Add/Remove/Invert, Feather, hachures, **Ciseaux**
  (coupe en un point), **Join**, **Arrange**, verrou de calque, Simplify,
  **snapping/Magnetics + Ruler Snap** (reporté de la 4, conception au
  comparatif), Compress ZIndexes, gomme multi-calques, **CUTTER démergé
  et refait** (branche `outil-cutter` en référence, leçons 65-69, dette
  chiffrée plan-vagues § vague 6), **ROTATION du canvas** (proposition
  complète : vague4-tranches ligne 12b — chantier moteur, 3-4 tranches :
  angle caméra → culling AABB → gestes/UI → tuiles).
- **VAGUE 7 — Galerie, format natif & exports** (`vague7-exports`) : LE
  manque n°1 de l'audit (aucun export d'aucun format). PNG/JPEG d'abord,
  format natif export/import (fichier), SVG, PDF vectoriel (chantier —
  scoper honnêtement), import d'images, **bookmarks + dossiers** (la
  décision d'ANCRAGE d'abord — audit §3.E, précision à zoom extrême),
  Galerie multi-document, crop/resize.
- **VAGUE 8 — Texte & guides** (`vague8-texte`) — **FAITE**, 8/9, tip
  `2a59aee`. Les murs annoncés au cadrage ont tous été NOMMÉS avec leur
  chiffre plutôt que forcés : glyphes pleins = 8.8 reportée (14-22 h) ;
  grains *Moving*/Shape Source/Dual Brush = second tessellateur, donc une
  vague (seul le grain « Texturized » était à notre portée, et il est
  livré) ; second doigt de QuickShape et mode Edit Shape = non livrés,
  raisons écrites.
- **VAGUE 9 — Adjustments** (`docs/plan-vagues.md` l.108) — **PROCHAIN
  CHANTIER, plan DÉJÀ ÉCRIT** (`docs/vague9-tranches.md`, 428 l. : T1→T9,
  murs chiffrés, Liquify scopé non promis, Clone hors vague). Voie V
  (vectoriel, T1-T4 = la promesse de la vague) : coquille non destructive +
  HSB, Color Balance+Invert, Curves+histogramme pondéré par l'aire d'encre,
  Gradient Map. Voie R (raster, T5-T9) : socle fxRT + Gaussian Blur (les 3
  murs mesurés là), Motion/Sharpen/Noise, Bloom/Chromatic, Perspective
  Blur/Halftone/Glitch, mode Pencil ; interaction « glisser = valeur % » ;
  Liquify/Clone en phase ultérieure. Chiffrer les murs de compositing
  AVANT de promettre, comme la 8.8.
- **VAGUE 10 — Polish & préférences** : mode clair, gaucher, sidebar
  configurable, Gesture Controls, Rapid Undo Delay, aide, i18n — et y
  RAPATRIER les réglages « en attendant les Préférences » (courbe
  globale 4.4, prédiction 4.14…).

### Gestion du temps (deadline 23:59)

- **La barre de qualité ne baisse JAMAIS pour la vitesse.** Le levier de
  débit, ce sont des tranches plus GROSSES (un sous-système cohérent = une
  tranche) et le pipeline cadrage/garde — pas moins de preuves.
- Une tranche committée est FINIE ; à 23:59 on s'arrête proprement où on
  est (plans et dossiers à jour en permanence — l'arrêt est gracieux par
  construction).
- Un chantier découvert > 2h (rotation, PDF vectoriel, Liquify…) se
  DÉCOUPE ou se REPORTE avec chiffre, comme la 12b — jamais bâclé.
- Prévision honnête donnée à Reda : au grain vague-4, 13h30 ≈ 12-15
  tranches ; vagues 5-7 solides prioritaires, 8-10 si le terrain le
  permet. Point d'étape à Reda environ toutes les 2 vagues (bref).

### Règle d'or (adaptée au marathon, décision Reda)

L'arrêt par tranche pour test manuel est SUSPENDU jusqu'à la fin du
marathon. Le filet technique par tranche reste ENTIER (protocole-modif,
garde bloquante, banc, un commit par tranche). **Le GATE GLOBAL final
couvrira les vagues 4 → N : rien, absolument rien, ne merge sur `main`
sans le « c'est bon » ressenti de Reda.**

## ⏭️ CAMPAGNE 20H « FINALISER » (2026-08-19, GO de Reda — loop + ultracode)

**Objectif** : à H+20 il ne reste QUE le gate manuel de Reda entre l'app et le
merge. Plan RÉVISÉ (décision Reda : « on a 20 h pour TOUT faire ») :
H0-2 Rampe (atterrir arete-v2 + clamp zoom 10^11 + lame droite ⌥ + ⌘Z referme
+ verrou complet + QuickShape 1 000 ms) → H2-5 **zoom phase 1** (ré-ancrage →
10^15, workflow 5-gardes) → H5-11 **zoom PHASE 2 + 2b DANS LE RUN** (hiérarchie
SANS PLAFOND : exposant entier composé, drawZoom composé = dessiner à profondeur
arbitraire, .encre rétro-compatible, banc > 10^308 avec téléportation) → H11-16
découpe T4→T6 puis **T7 gomme destructive** → H16-19 paris + tous bancs machine
au repos → H19-20 dossier de gate GLOBAL. Règle de sortie : un bloc qui déborde
déborde en HEURES, jamais en qualité (gardes bloquantes maintenues) ; chaque
préfixe de tranches laisse l'app SAINE. HORS RUN (exigent la Wacom ou trop
gros) : glyphes pleins, réjection de paume, __encre.entree().

**RÉVISÉ DEUX FOIS — décisions finales de Reda** (cddc4cc puis contre-ordre) :
**VERROU COMPLET** — un trait verrouillé résiste AUSSI à la gomme (code :
`eraseAt` teste `estVerrouille` dans ses DEUX branches, cas de banc à deux
moitiés ; le commentaire de `pileSousPointe` devient vrai tel quel) ;
**QuickShape 550 → 1 000 ms** (source : décision Reda 2026-08-19, ressenti
Procreate ~1 s — adapter `banc:quickshape`) ; gomme cristallisable GARDÉE.

**Règles du run** : un seul écrivain src/ · rapports d'agents EN FICHIERS ·
patchs figés + blobs avant garde · gardes bloquantes, réserves parquées ·
créneaux de mesure sérialisés · un commit par tranche · JAMAIS de merge main ·
workflows 5-gardes réservés aux tranches moteur · notifications téléphone aux
jalons · caffeinate armé.

---

## § AUDIT POST-CAMPAGNE ZOOM∞ (2026-08-20) — prompt de reprise après /clear

La campagne ZOOM∞+brosses+design est ATTERRIE : 16 commits sur `vague10-theme`
jusqu'à `e0fec4b` (T3 clip — l'encre revient à 10^15), `main` INTACT, tout
gardé en bloquant. Reda a demandé la pause-audit. Coller ceci après /clear :

> AUDIT DE LA CAMPAGNE ZOOM∞ — GO audit (décision Reda). Lis d'abord :
> (1) la mémoire `encre-campagne-zoom-infini` (index auto-chargé),
> (2) l'état qui fait foi et TOUS les rapports/verdicts des deux campagnes,
> archivés dans le dépôt : `docs/archives-campagnes/` (le scratchpad /tmp est
> mort au redémarrage du Mac — décision Reda 2026-08-20) → ETAT-PAUSE-AUDIT.md,
> rapport-t3clip.md, verdict-garde-t3clip.md, JETON-MESURE.md (protocole de
> mesure À RECRÉER au nouveau scratchpad), rapport-t2b2-table.md ; le jalon
> T2b-2 y est aussi (t2b2.patch + t2b2.patch.SHAS.txt), de même que les
> sources des artifacts (atterrissage-zoom.html, gen-pupitre.mjs, design/).
> Les worktrees /tmp ont été retirés proprement (campagne close, zéro stale).
> (3) docs/lecons-erreurs.md. Puis lance le WORKFLOW ULTRACODE d'audit sur
> les 4 dimensions validées (artifact « Atterrissage Zoom ∞ » a72ea325) :
> coutures inter-tranches de main.ts · chemin chaud pointeur→pixel (passe
> GLOBALE, 16 commits sans) · prose-vs-code (dossiers/commentaires vs
> comportement) · honnêteté des bancs PAR SABOTAGE (casser ce que chaque cas
> de garde prétend garder, vérifier qu'il rougit — méthode leçon de la nuit).
> Chaque constat adversarialement vérifié avant de remonter. Livrable :
> liste courte de constats CONFIRMÉS avec preuves, à Reda. RÈGLES : lecture
> seule sur src/ (aucun correctif sans GO de Reda), jeton matériel pour toute
> mesure, git apply -3 jamais cp, JAMAIS de merge main, port 5173 = Reda.
> APRÈS l'audit : les correctifs éventuels puis la reprise (T2b-2 : rejouer
> les bancs sur l'arbre rebasé D'ABORD — jalon 2dfa0cff jamais mesuré).


---

## § CHANTIER ZOOM SANS PLAFOND — reprise post-/clear (2026-08-22 matin, après le gate mur-f64)

Décision Reda inchangée : tout en FABLE 5 MAX (implémenteurs ET gardes).
Coller ceci après /clear :

> CHANTIER ZOOM SANS PLAFOND, reprise (GO Reda, tout en Fable max). Lis
> d'abord : (1) la mémoire auto-chargée (`encre-campagne-zoom-infini` +
> `encre-arbitrage-bascule-par-trait` + `reda-canevas-instrument-debug`),
> (2) docs/dettes-zoom-phase2.md (B20 AMENDÉE, B27, B28 = les entrées du
> gate), (3) docs/archives-campagnes/chantier-mur-f64/ (11 pièces : debug
> in-situ, enquête-repro + loi, rapports plan-t4-v2 et tranche-a, les 4
> verdicts de garde, script console), (4) docs/lecons-erreurs.md (129-130)
> et docs/protocole-modif.md. ÉTAT : vague10-theme = 3e51f7d → **485e31c**
> (plan-t4 v2, LA BORNE TOMBE — 2b exact, MAX_ZOOM retirée, garde de domaine
> sur le produit) → **453ae6f** (tranche A, LA FENÊTRE MORTE SE FERME —
> bascule loupe→arête PAR TRAIT sur zoomₐ, hystérésis ×4, banc:mur-f64 au
> dépôt). `main` INTACT. GATE REDA : la fenêtre morte est **VERTE À SON
> RESSENTI** (« test vert et concluant, c'est parfait ») ; en explorant
> 10^35→10^71 il a découvert DEUX bugs nouveaux, et l'inventaire d'instrument
> en a révélé un TROISIÈME (le plus grave).
>
> ⚠️ AVANT TOUT — LA DONNÉE EN DANGER (B28) : l'onglet d'instrument rechargé
> a lu **704 traits TOUS à nd 0** (les traits dessinés aux étages 6-7 RABATTUS
> à la racine au chargement — leurs coordonnées locales réinterprétées en
> racine, le dessin profond écrasé dans un carré microscopique). L'état
> IndexedDB est suspect (hypothèse : autosaves de DEUX onglets entrelacés —
> la table de nœuds d'un onglet périmé + les traits de l'autre → nœuds
> inconnus → rabattement par le lecteur).
> ✅ LA SAUVEGARDE EST FAITE ET VÉRIFIÉE : Reda a exporté SA session AVANT
> tout rechargement → `docs/archives-campagnes/chantier-mur-f64/
> sauvegarde-reda-2026-08-22-0437.encre` (sha 4406bd8ce896154a…, 184 Ko ;
> copies : ~/Downloads/encre-2026-08-22-0437.encre et Bureau/
> encre-sauvegarde-2026-08-02/encre-exports/). INSPECTÉE au manifeste :
> 704 traits dont **315 avec leurs nd PROFONDS INTACTS** (nds 5·6·7·16·17·
> 18·20·21·24·25·26·27·29), table de 14 nœuds présente — T5 restaure les
> étages par RÉIMPORT de ce fichier (l'import relit nd + table depuis T3).
> Seule la caméra du fichier est composée sans nd (B20, sans danger).
> RÈGLE IMMÉDIATE gravée en mémoire : UN SEUL onglet sur le document —
> l'instrument ne s'ouvre JAMAIS pendant que Reda dessine, et il faudra un
> mode lecture-seule (?ro=1) en T5. + CONSTAT N°24 au registre des constats
> (popover Partager tronqué sans affordance de scroll — audit layout/UX des
> popovers demandé par Reda, à câbler vague 10 ou tranche courte).
>
> LES DEUX BUGS DU GATE (repères « bug 3 » ×8,4e46 et « Bug 4 » ×8,56e34
> posés par Reda dans SON document, tous deux à x≈−8,52 y≈−27,32 EN RACINE —
> des poses composées sans nd, déjà illisibles au-delà du f64) :
> 1. **REPÈRES (bug n°1)** : poser puis cliquer un repère à ~10^35 → « la
>    couleur change, je perds le dessin » ; dézoom → parasites vers 10^27
>    puis PLUS AUCUN trait jusqu'à ~10^17,6. Mécanisme suspecté : allerA →
>    setters → racine() → redescente en chaîne SŒURS (B20 EN SESSION — les
>    nœuds d'encre deviennent injoignables, l'écran ne montre plus que
>    l'encre du parent) + poses de repère sans Pose.nd (précision f64 morte
>    au-delà de ~10^15). **C'EST LE CŒUR DE T5** (téléportation & repères
>    profonds : Pose.nd, allerA par la chaîne, retour racine, profondeur
>    affichée) — le plan §6.10 de docs/zoom-profond.md fait foi, et les
>    repères bug3/bug4 de son document sont le CAS RÉEL du banc de T5.
> 2. **PARASITES ZOOM-PUR (bug n°2, B27)** : protocole A/B de Reda (propre :
>    même montage, deux branches) — zoomer EN POSANT des traits à chaque
>    profondeur = sain jusqu'à 10^71,6 ; zoomer SANS poser dans un trait
>    (rouge, posé ~10^60) = parasites intermittents à 10^67,4, francs à
>    10^68,3 (bords nets = f32, famille n°22). SES HUD : **loupe 24/24
>    actives EN PERMANENCE** au-delà de ~10^58, pire écart publié 10^46-10^55
>    px sans symptôme. Mécanisme suspecté : le plafond de 24 loupes saturé
>    par des loupes d'étages hauts jamais évincées (l'ordre = la quadtree,
>    sans priorité au regard — la VIEILLE piste de l'enquête qui trouve son
>    vrai cas) → le trait sous le curseur ne peut plus se ré-ancrer → f32 nu
>    dans la bande zoomₐ ∈ [~10^5, 2^48] où ni loupe ni arête ne protège.
>    Remède pressenti : slots priorisés par distance au regard + éviction
>    hors-vue. À MESURER avant de coder (tranche courte dédiée).
>
> ORDRE PROPOSÉ (à confirmer avec Reda) : T5 d'ABORD (il contient le bug
> n°1 ET la persistance profonde — B20 caméra + B28 traits/table + Pose.nd
> + mode lecture-seule + allerA), puis la tranche B27 (loupes), puis T6
> (proxy + banc 10^400/10^1000). Dettes en route : A1-A3, B13+B16, B25, B26.
> Arbitrages Reda en attente : B21/B22 au gate global (l'uni au bord — cas
> C2 à l'image), ?pression=v1, gate global des vagues 4→N.
>
> RÈGLES INCHANGÉES : port 5173 = REDA (ne jamais y toucher ; y relancer
> `npm run dev` s'il est mort) ; UN SEUL onglet sur son document (voir B28) ;
> JAMAIS de merge main ; git apply -3 jamais cp ; un commit par tranche gardé
> en BLOQUANT (2 gardes : hot-path + adverse de banc, en Fable) ;
> JETON-MESURE.md à RECRÉER au nouveau scratchpad (copie :
> docs/archives-campagnes/JETON-MESURE.md) ; manifeste 5 empreintes + un-sha-
> par-sortie ; bancs joués AUSSI depuis le chemin à espaces (n°128) ; monde
> ordinaire bit-identique à chaque tranche ; aucun 10^N en dur ; les rouges
> connus se MARQUENT (« ⌛ ROUGE CONNU (Bxx) »), jamais ne se normalisent ;
> banc:mur-f64 = rouge de référence permanent du mur f64 (vert depuis
> 453ae6f — s'il re-rougit, une régression est née).

---

## § REPRISE — TOUT ATTEND LE GATE DE REDA (2026-08-31, rien n'a bougé depuis le 23/08)

**L'état est STABLE et le travail est À L'ARRÊT VOLONTAIRE.** Aucun code n'a
été écrit depuis le 2026-08-23 : le prochain pas n'est pas un chantier, c'est
**le gate manuel de Reda**. Ne pas ouvrir de tranche avant son retour.

Coller ceci après /clear :

> REPRISE ENCRE INFINIE — le gate attend. Lis d'abord : (1) la mémoire
> auto-chargée (`encre-campagne-zoom-infini`, `encre-garde-adverse-relance`,
> `reda-canevas-instrument-debug`, `reda-regle-ux-simple`), (2)
> `docs/pupitre-de-gate.html` = L'INSTRUMENT DE PASSAGE, (3)
> `docs/dossier-de-gate-global.md` = la PROSE (chiffres, sources, autopsies),
> (4) `docs/dettes-zoom-phase2.md` pour la suite technique.
>
> ÉTAT DU DÉPÔT : branche `vague10-theme` = **6931a34**. `main` **INTACT** à
> **799d752** — rien n'y est jamais parti sans son « c'est bon ». Arbre propre.
>
> CE QUI A ÉTÉ LIVRÉ LE 22/08 (23 commits, 65de36e → 07e01fa) : T5a `995ad6c`
> (la donnée ne se perd plus — fusion de table, préservation, verrou d'écriture
> mono-onglet, `?ro=1`) · T5b `81ccd4f` (la caméra retrouve son lieu ; solde A2)
> · T5c `d03a91b` (**bug n°1 du gate CLOS** — les repères traversent les
> étages ; + rite de rebasage rendu racine-seulement, il CORROMPAIT le profond)
> · T-B27a `57dabcb` (la loupe vit dans le nœud de son trait : 7 décades) ·
> T-B27b `6bd1aa3` (**bug n°2 CLOS** — les arêtes ont leur propre budget) ·
> 3 défauts d'interface de Reda (`edaad8f`, `eaa47f4`, `b241175`, `47276b1`).
>
> B40 → **B54**, renversé QUATRE fois : il n'y a **AUCUN bug de dessin** — Reda
> avait raison et m'a contredit à juste titre. Le vrai défaut est que **le FBO
> d'export n'a aucun attachement de profondeur** (confirmé au niveau GL en
> interceptant `drawElements`). L'export PNG perd donc les traits du champ
> qu'un mesh individuel recouvre. ✅ **Le PDF est INDEMNE et mesuré** — c'est le
> contournement sûr. Remèdes (B) et (C) MORTES par la mesure ; (A) seule, mais
> le drapeau `depth` n'est pas atteignable par l'API publique de Pixi.
> **Tranche NON ouverte volontairement**, session dédiée ; premier pas noté au
> commit `5cfcbfd`.
>
> LIVRÉ LE 23/08 (2 commits, docs/ seulement) : **LE PUPITRE DE GATE**
> `docs/pupitre-de-gate.html` (`7dec711` + `6931a34`), publié en artifact
> b04e3d0a (l'ancien pupitre du 19/08 remplacé EN PLACE, même URL).
> **73 tests + 9 arbitrages, 8 onglets**, trois états par ligne, note libre,
> filtre « ce qui reste », et un bouton qui génère un compte-rendu Markdown
> qu'il colle dans le chat. Sur-ensemble de `dossier-de-gate-global.md`
> (939 lignes, **JAMAIS jouées**) + `tests-2026-08-22.md` +
> **`tests-tablette.md`** (7 sections accumulées depuis le 27/07 par SA
> décision). Artifact « Audit ZOOM∞ » (290be1f3) mis à jour le même jour.
> ⚠️ Les veilles live des DEUX artifacts sont TOMBÉES (connexion perdue) :
> aucune notification n'arrivera si une autre session les republie.
>
> **CE QU'ON ATTEND DE LUI, ET RIEN D'AUTRE** :
> 1. **Le gate**, par le pupitre. Le seul point BLOQUANT de tout le corpus est
>    **A.2** : Wacom posée et immobile, touche `d`, `events/s` doit rester > 10
>    — aucun banc ne peut le prouver, le harnais fabrique lui-même le
>    tremblement qu'il prétend mesurer.
> 2. **Trois questions qui bloquent du code** : les **dossiers de repères**
>    (on y dépose façon Finder, ou ils englobent une plage ? — aucun geste ne
>    les remplit aujourd'hui, 41 positions essayées, et le remède diffère selon
>    la réponse) · **Échap** pendant un glisser doit-il aussi fermer le panneau ?
>    · la **restauration de sa sauvegarde** ⚠️ elle REMPLACERAIT son document
>    (734 traits aujourd'hui contre 704 dans l'archive `sha 4406bd8c`, qui reste
>    en LECTURE SEULE).
> 3. **Deux arbitrages de fond** : `?pression=v1` (rétroactif +131 %/+212 % sur
>    ses anciens traits souris) et **la coupe oblique** (le facteur 2,2 qui
>    manque au lasso ET à la lame — UN seul chantier « recouvrement exact »
>    ferme les deux).
>
> **QUAND IL AURA RENDU SON COMPTE-RENDU** : le traiter constat par constat
> AVANT d'ouvrir quoi que ce soit de neuf. Puis, dans cet ordre : **B54**
> (export sans depth — session dédiée, premier pas = rejouer les bancs d'export
> avec `depth: true` forcé) → **T6** (proxy + banc > 10^400, exposant ENTIER,
> aucun 10^N en dur). Dettes ouvertes : B55 (le filet de détection manque),
> B53, B52, B48, B46/B47, B49, B41-B45, B38-B39, A1/A3/A4, constat n°26.
>
> **RÈGLES INCHANGÉES** : port 5173 = REDA, jamais piloté ni mesuré ; UN SEUL
> onglet sur son document ; **JAMAIS de merge main sans son « c'est bon »** ;
> 2 gardes bloquantes par tranche ; JETON-MESURE ; manifeste 5 empreintes ;
> E4 (une bit-identité datée est un tirage) ; **E5 : `git stash` est PARTAGÉ
> par tout le dépôt — permuter par COPIE**, et `git worktree prune` interdit ;
> bancs joués AUSSI depuis le chemin à espaces ; neutre `?seed=100000`
> bit-identique ; aucun 10^N en dur ; rouges connus MARQUÉS, jamais normalisés.

### Les deux règles de méthode nées de la session du 23/08

- **Le pupitre n'est PLUS généré depuis le dossier de gate** — il est écrit à
  la main et le déborde. Le dossier reste la source de la PROSE, le pupitre est
  l'instrument de passage : **toute correction de fond va aux DEUX** (note
  gravée en tête de `dossier-de-gate-global.md`).
- **Sur un livrable de COUVERTURE, l'oracle est mécanique : énumérer la source,
  pas la relire.** Un `grep` des cases `- [ ]` a donné le verdict en un appel
  (100 % couvert) et a fait remonter le seul vrai manque — un renvoi rendu *en
  prose* vers un document de tests entier. Corollaire : **une relance, pas
  deux** — un agent qui renvoie une seconde notification vide est un canal mort,
  faire la vérification soi-même et ne JAMAIS bloquer un livrable dessus.

## § CAMPAGNE FINALISATION — version DÉFINITIVE (2026-09-01 soir, après trois précisions de Reda)

**La mission, dans ses mots** : « comporte-toi comme un humain », « je veux que tu
me soulages de ce pupitre de gate et de corriger tous les bugs existants, tous
ceux qui arriveront », « de A à Z pour enfin commencer à faire tester cette
application ». Les tests tablette (iPad, Wacom réelle) se font AVEC lui dans une
session dédiée. Réserve de tokens abondante (« une semaine en 26 heures »).

### 1. L'instrument : `docs/pupitre-de-gate.html`, joué par moi de bout en bout

Le pupitre (artifact b04e3d0a) = **8 onglets, 73 tests + 9 arbitrages**, un
objet par test (`id`, `ref`, `nom`, `geste`, `regarder`, drapeaux `bloquant` /
`ressenti` / `tablette`). C'est LUI que Reda voulait dire par « 180 tests ».
Ce que « le soulager » veut dire, précisément :

- **Chaque ligne reçoit un champ `joue`** : `{par:'Claude', date, verdict:
  OK | KO | MAIN, preuve, note}`. `preuve` = le chemin d'une capture regardée
  (`docs/captures-claude/<date>/<id>.png`) ou d'une sortie de banc/parcours.
  Un verdict sans preuve n'existe pas.
- **Le filtre « ce qui reste » devient « ce qui reste À TA MAIN »**, actif par
  défaut : les lignes `tablette`, les lignes `ressenti`, A.2 (le seul bloquant)
  et les cas où un banc rend deux chiffres sans tiers. Tout le reste est joué.
- **Un KO ouvre un constat** (n°33 et suivants dans
  `docs/gate-manuel-constats.md`, capture à l'appui), se corrige dans la
  journée, et la ligne est REJOUÉE avant de passer OK. Priorité absolue à ce
  qui perd des données.
- L'artifact est republié EN PLACE (même URL) à chaque compte-rendu, pour qu'il
  suive depuis son téléphone.

### 2. Comment je joue « comme un humain » — trois étages, pas un

1. **Scripté, Chrome headless** — `bancs/harnais.mjs` (gestes de confiance par
   CDP, pression portée) + `bancs/pilote.mjs` (vrais boutons, vrais curseurs,
   vrais modes) + **`bancs/parcours.mjs` à écrire** : un parcours par ligne du
   pupitre, enchaînant les gestes comme Reda les fait, **une capture PNG à
   chaque pas que je REGARDE** (Read) en plus des sondes. La masse : des
   dizaines de lignes, des centaines de cas du corpus, en minutes.
2. **Chrome RÉEL piloté** — `chrome-devtools-mcp` (fenêtre visible, GPU réel,
   traces de perf) pour ce que le headless fausse par construction
   (`docs/corpus-bancs.md` § Trous assumés 3) : perf, GPU, fenêtre occluse,
   coalescence. Claude in Chrome seulement pour le smoke final. Dix à vingt cas.
3. **Sa main, en session commune** — sensation + matériel (§ 4).

Élargir les tests (sa demande) = au-delà des 73 lignes, jouer le corpus
`docs/corpus-bancs.md` famille par famille (568 cas, 419 à oracle fort, 198
gestes maladroits), en commençant par E (sélections), G (calques), O (entrée)
et Q (maladresse transverse), là où vivent ses cinq constats du 26/08.

### 3. L'ordre de la journée

| Bloc | Contenu | Livrable |
|---|---|---|
| **0** | Parcours des 73 lignes (8 agents = 8 onglets, en parallèle), captures, premier remplissage de `joue` ; reproduction des constats n°28 et n°29 avec capture PENDANT le glisser | pupitre rempli, liste KO, table SCRIPTÉ / CHROME-RÉEL / MAIN |
| **1** | **Bug de l'encre fine** (perte irréversible) : rebasage borné par `drawZoomMax` du document, garde qui REFUSE et LE DIT, banc « N origines restent distinctes » | tranche + banc + leçon |
| **2** | Tous les KO du bloc 0 + constats n°30 (Entrée valide, désélectionne, retour à la pointe ; Échap annule), n°32 (popover fermé au premier geste, sans trait), n°29 (aperçu qui SUIT et COMPOSE comme le calque), n°28 | tranches + parcours qui les rejouent |
| **3** | n°31 : modal de sélection en DEUX barres façon Procreate — maquette d'abord (captures soumises à Reda dans le compte-rendu), code ensuite | maquette, puis tranche |
| **4** | Corpus élargi (E, G, O, Q, puis le reste) ; A3, 11A-1, B54 | KO → constats → correctifs |
| **5** | **Sortie « testeurs »** : `npm run build` vert, tag `v0.9-testeurs` sur la branche, URL de test (le plugin Vercel est installé ; GitHub Pages sinon), un chemin « Signaler » (export `.encre` + capture + console) — à ARBITRER par Reda avant de déployer | proposition chiffrée dans le compte-rendu |

Hors journée, rangé : T6, trio cutter (coupe oblique), passe des 44 icônes,
B41-B55. **Aucun merge sur `main` sans son « c'est bon »** — la version
testeurs part de la branche.

### 4. La session commune iPad + Wacom (à planifier avec lui)

Ce qui l'attend : l'onglet **Tablette** (7 sections de `tests-tablette.md`),
les lignes `ressenti`, **A.2** (Wacom posée, `events/s` > 10), les six cas
« matériel réel obligatoire » du corpus (A07, A19, O17, O18, P11, P15), et les
deux chiffres sans tiers. Durée visée : une heure. À PRÉPARER avant, par moi :
- servir sur le réseau local (`npx vite --host`, adresse + port donnés) ;
- iPad = première rencontre de l'app avec Safari iPadOS : `touch-action`,
  conflits pincer/tourner, rejet de paume, pression/inclinaison/survol de
  l'Apple Pencil, double-tap — **inventaire des risques et parcours de
  contrôle écrits avant la session** ;
- la touche `d` (overlay d'entrée) n'existe pas sur iPad : une bascule
  tactile, petite tranche ;
- `__encre.entree()` lisible pendant qu'il dessine (télémétrie, corpus
  § Limite structurelle) ; `?ro=1` prêt pour les mesures sans écriture.

### 5. Effort, modèle, ultracode — la recommandation

- **Effort `high` en session** (beaucoup de tranches courtes, cadence), monté à
  **`max` / `ultrathink` sur les trois blocs durs** : l'encre fine, l'aperçu du
  n°29, B54. `max` partout sur-réfléchit et ralentit la journée sans gain.
- **Modèle : Fable partout** (réserve abondante) — l'orchestrateur, et les
  agents `implementeur-canvas` / `hot-path-guard` appelés avec `model: fable`
  sur les tranches dures, `opus` sur le mécanique pour le débit.
- **Workflow (ultracode) : OUI sur les blocs 0 et 4, NON en global.** Question
  de Reda le 01/09 (« pourquoi pas un workflow global ? »), réponse pesée :
  un workflow est un SCRIPT déterministe qui orchestre des agents en arrière-
  plan, renvoie des résultats STRUCTURÉS et ne rend la main qu'à la fin. C'est
  exactement la forme des blocs de TEST — bloc 0 : 8 agents = 8 onglets, un
  objet `{id, verdict, preuve, note}` par ligne, puis un étage « vérifier »
  qui REJOUE chaque KO avant de le croire (motif review → verify) ; bloc 4 :
  un agent par famille du corpus, même schéma. Et c'est aussi ce qui coûte le
  MOINS de contexte : le script tourne hors de la conversation, seule la
  synthèse revient. Pour ces deux blocs, dire **« utilise un workflow »** dans
  le prompt (opt-in explicite, sans monter l'effort).
  Ce qui le disqualifie pour les blocs 1, 2, 3 et 5 : (a) **un seul écrivain
  dans `main.ts`** (18 000 lignes, E5 : permuter par COPIE, jamais `git
  stash`) — les correctifs sont SÉQUENTIELS par nature, un script n'y gagne
  rien ; (b) **le jugement en cours de route** — B40 a été renversé QUATRE fois
  par des erreurs d'instrument, la garde adverse ne rend son verdict que sur
  relance, une leçon s'écrit à chaud : ça demande l'orchestrateur attentif à
  chaque tranche, pas un script qui revient trois heures plus tard ; (c) les
  **arbitrages de Reda** (maquette, Échap, déploiement) tombent au milieu ;
  (d) un workflow qui échoue à mi-course se reprend (`resumeFromRunId`), mais
  ne se CORRIGE pas en vol. Correctifs de fichiers DISJOINTS : agents en
  worktrees (ports distincts, comme B40 et mur-f64), pas un workflow.
- **Moteur : `/goal`, pas `/loop`** (doc officielle `goal.md` : le tour suivant
  démarre dès que le précédent finit, et un petit modèle SÉPARÉ juge la
  condition à chaque tour ; `/loop` redéclenche sur un intervalle de temps et
  s'arrête quand le modèle « décide » que c'est fini — c'est le mauvais
  critère pour une mission à état final vérifiable). **UN SEUL `/goal` pour
  les six blocs** (Reda n'intervient pas), condition ordonnée, mesurable dans
  le transcript (l'évaluateur ne lit ni fichier ni commande : il juge ce que
  la session a affiché — d'où le bloc ÉTAT en fin de chaque tour), bornée
  (`24 heures ou 300 tours`).
- **Le contexte est la vraie ressource rare, pas les tokens.** Session
  `fable[1m]` (1 M) + compaction automatique, mais la discipline vient
  d'ailleurs, et elle est déjà celle du projet : **l'état vit dans les
  fichiers, jamais dans la conversation** (pupitre `joue`, constats, commits,
  compte-rendu toutes les deux heures dans
  `docs/archives-campagnes/campagne-finalisation/`) ; **les agents lisent et
  regardent, l'orchestrateur ne reçoit qu'une ligne par cas** (règle du
  harnais : `nom | attendu | mesuré | OK/KO`, aucune capture ne remonte tant
  qu'un cas ne tombe pas) ; **PAS de `/clear`** (décision de Reda : il
  n'intervient pas) — compaction automatique encadrée par la consigne
  « Compaction » du `CLAUDE.md` et par l'ÉTAT imprimé à chaque tour ; un seul
  `/goal` pour toute la journée. Workflows uniquement sur les blocs 0 et 4.

### 6. Les règles qui ne bougent pas
Port 5173 = Reda, jamais piloté ; un seul onglet sur son document ; `?seed=N≥1`
pour tout dessin de banc ; deux gardes bloquantes par tranche ; bancs joués
depuis le chemin à espaces ; rouges connus MARQUÉS, jamais normalisés ; aucun
10^N en dur ; leçon à chaud dans `docs/lecons-erreurs.md` ; un verdict sans
preuve n'existe pas ; un pilote complice ne prouve rien (corpus § Limite).

### DÉMARRAGE (après relance de la session) — DEUX collages, puis plus rien de Reda

Décision de Reda (01/09, fin de soirée) : « je ne veux pas intervenir ni
`/clear` entre les blocs, je veux que tu enchaînes tout de A à Z ». Donc :

```
<coller le prompt de contexte>        → je réponds : vérifications + plan en dix lignes
/goal <coller LA condition unique>    → tout s'enchaîne, blocs 0 → 5, sans lui
```

Pas de `/clear` : la compaction automatique fait le travail, encadrée par la
consigne « Compaction » du `CLAUDE.md` du projet (ce qu'elle doit conserver)
et par l'**ÉTAT imprimé en fin de chaque tour** (bloc en cours, lignes
jouées, KO ouverts/fermés, derniers commits) — c'est ce que l'évaluateur du
goal lit, et ce qui survit à la compaction. Le contexte tient parce que le
lourd est DÉLÉGUÉ : lecture initiale par un agent qui rend une fiche, workflows
en arrière-plan sur les blocs 0 et 4, une ligne par cas en retour d'agent,
lecture des docs par sections (grep + offset), jamais un dossier entier dans
la session principale.

### PROMPT DE CONTEXTE (premier collage)

> CAMPAGNE FINALISATION — GO de Reda, de A à Z, SANS intervention de ma part :
> je colle ce prompt puis UN SEUL /goal, et je ne reviens qu'en fin de journée.
> Jamais de /clear, jamais d'attente d'une réponse de moi. Contexte : fais
> d'abord lire par un agent Explore, qui te rend une fiche de 40 lignes, le
> § CAMPAGNE FINALISATION (version définitive) de `docs/prompts-reprise.md`,
> `docs/pupitre-de-gate.html` (l'instrument : 73 tests + 9 arbitrages, un objet
> par test), les constats n°28-32 de `docs/gate-manuel-constats.md` (captures
> dans `docs/captures-reda/`), `docs/bug-effondrement-encre-fine.md`, et
> `docs/corpus-bancs.md` § Trous assumés ; toi, tu ne lis que les sections que
> tu vas toucher. Vérifie `mcp__context7__*`, `mcp__chrome-devtools__*`,
> superpowers 6.3.0. Branche `vague10-theme`, `main` INTACT.
>
> Mission : jouer TOUT le pupitre à ma place comme un humain (parcours scriptés
> + captures regardées par l'agent qui joue ; Chrome réel pour ce que le
> headless fausse), écrire le champ `joue` de chaque ligne avec sa preuve, ne
> me laisser que l'onglet Tablette, le ressenti et A.2 pour notre session iPad
> + Wacom ; corriger tous les KO et les constats n°28-32, l'encre fine
> d'abord ; élargir au corpus des bancs ; puis me proposer la sortie testeurs.
> Enchaîne les blocs 0 → 5 du § CAMPAGNE dans l'ordre. Sur les blocs 0 et 4,
> utilise un workflow : 8 agents pour les 8 onglets du pupitre (bloc 0), un
> agent par famille E, G, O, Q du corpus (bloc 4), avec un étage qui REJOUE
> chaque KO avant de le retenir. Sur les autres blocs, jamais de workflow :
> agents en parallèle sur ce qui est disjoint, un seul écrivain dans main.ts,
> garde bloquante + banc/parcours joué + un commit par tranche, JAMAIS de merge
> sur main, rien de déployé. Les arbitrages que j'aurais dû rendre (maquette du
> n°31, Échap, restauration) : tranche-les toi-même au plus près de Procreate
> et de ma règle UX (jamais d'état sans indicateur ni sortie), rends-les
> RÉVERSIBLES (le n°31 : nouvelles barres par défaut, ancien modal accessible
> par une préférence), et note la question dans le compte-rendu. Avant la
> première republication du pupitre, lis l'artifact
> https://claude.ai/code/artifact/b04e3d0a-d458-4862-86e4-0cb8296040fd puis
> republie EN PLACE à chaque compte-rendu. Compte-rendu toutes les deux heures
> dans `docs/archives-campagnes/campagne-finalisation/` (bloc0.md, bloc1.md…,
> et etat.md tenu à jour) ; en fin de journée, la liste exacte de ce qui
> reste à ma main et la préparation de la session iPad + Wacom. Discipline de
> contexte : l'état dans les fichiers, une ligne par cas en retour d'agent,
> aucune capture dans la conversation sauf un KO, docs lus par sections.
> **Termine CHAQUE tour par un bloc ÉTAT de cinq lignes** : bloc en cours ·
> lignes jouées x/73 · KO ouverts/fermés · derniers commits · prochain pas.
> Réponds d'abord par l'état des vérifications et un plan du bloc 0 en dix
> lignes, puis attends mon /goal — c'est mon dernier message.

### LA CONDITION `/goal` UNIQUE (second collage — tout, dans l'ordre, prouvé dans le transcript, bornée)

> /goal TOUT est vrai, dans l'ordre, et prouvé dans le transcript : (0) les 73
> lignes de docs/pupitre-de-gate.html portent un champ joue {verdict OK, KO ou
> MAIN, preuve existante} — un script affiche « 73/73, 0 sans preuve » — et
> docs/archives-campagnes/campagne-finalisation/bloc0.md contient la table
> SCRIPTÉ / CHROME-RÉEL / MAIN ; (1) le banc « N origines restent distinctes »
> de docs/bug-effondrement-encre-fine.md § 5 est affiché ROUGE sur l'arbre nu
> et VERT sur le patché, la garde refuse et affiche son message, la leçon est
> écrite ; (2) chaque KO du pupitre et chaque constat n°28, 29, 30, 32 a un
> correctif committé avec sa ligne REJOUÉE OK, ou une entrée « parqué »
> motivée dans docs/gate-manuel-constats.md ; (3) le modal de sélection est
> livré en deux barres façon Procreate, l'ancien reste accessible par une
> préférence, maquette et questions dans
> docs/archives-campagnes/campagne-finalisation/maquette-n31.md ; (4) les
> familles E, G, O, Q de docs/corpus-bancs.md sont jouées, une ligne par cas
> affichée, chaque KO corrigé ou parqué, A3 et 11A-1 soldés ou parqués avec
> chiffre ; (5) docs/archives-campagnes/campagne-finalisation/sortie-testeurs.md
> propose la version testeurs et la préparation de la session iPad + Wacom,
> rien n'est déployé ni mergé ; à chaque étape npm run build sort 0,
> hot-path-guard a rendu RAS ou ses violations sont corrigées, git status est
> propre, main est intact, et chaque tour se termine par le bloc ÉTAT ; ou
> arrêt après 24 heures de goal actif ou 300 tours

### LES JALONS (ce que la condition unique enchaîne — mémo, plus de /goal par bloc)

- **Bloc 0** : pupitre 73/73 avec preuve ; constats n°28 et n°29 reproduits
  (capture PENDANT le glisser) ou déclarés non reproductibles ; table
  SCRIPTÉ / CHROME-RÉEL / MAIN dans bloc0.md.
- **Bloc 1** : encre fine — banc rouge→vert affiché, garde qui refuse et le
  dit, leçon, commits.
- **Bloc 2** : chaque KO et les constats n°28, 29, 30, 32 corrigés + rejoués,
  ou parqués avec motif.
- **Bloc 3** : deux barres Sélection / Transformation par défaut, ancien modal
  par préférence, maquette + questions dans maquette-n31.md.
- **Bloc 4** : familles E, G, O, Q du corpus ; A3 et 11A-1.
- **Bloc 5** : sortie-testeurs.md + préparation iPad + Wacom ; rien de déployé
  ni mergé.
