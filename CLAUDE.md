# Encre Infinie — clone web d'un canvas infini de dessin

Canvas infini pour dessiner à main levée avec zoom quasi illimité, inspiré des
comportements d'Endless Paper (réimplémentés, jamais copiés). Nom neutre
partout : **jamais « Endless Paper » dans le code ou l'UI**.

## RÈGLE N°1 — LA SENSATION D'ABORD

Le seul critère de succès : **dessiner doit être un plaisir immédiat**.
Trait sous la pointe en < 10 ms, zoom qui glisse, rien ne bloque jamais.
**Le juge de paix est le test manuel de Reda dans son navigateur** — jamais
une CI verte. On ne passe JAMAIS à l'étape suivante sans son feu vert ressenti.
Utiliser le skill `gate-etape` à chaque fin d'étape.

## Documents de référence (à la racine)

- `analyse-endlesspaper-app.md` — inventaire complet des fonctionnalités EP
  (brosses, gomme, calques, bookmarks, exports, thèmes…).
- `analyse-zoom-endlesspaper.md` — calibrage EXACT du zoom du viewer web EP.
  Chiffres clés : listener wheel natif `{passive:false, capture:true}` +
  `preventDefault` ; normalisation deltaMode + par périphérique ; facteur
  `1 − 0.0025 × delta` clampé [0,7 ; 1,3] par événement ; zoom vers le
  curseur ; lissage par interpolation exponentielle sur rAF (~90 ms).
- `ENDLESS_PAPER_RECHERCHE_COMPLETE_POUR_CLAUDE.md` — recherche complète de
  Reda. À retenir pour les étapes 2-3 : le viewer WebXP utilise une
  **hiérarchie de référentiels spatiaux** (nœuds `centerMost`, coordonnées
  locales petites par nœud, bascule parent/enfant quand le zoom local sort de
  sa plage stable) + tuiles raster à la demande ; pipeline d'encrage = ruban
  provisoire à faible latence → segmentation → LOD → index spatial →
  remplacement par la géométrie définitive → persistance en arrière-plan ;
  budget 120 Hz = 8,33 ms/frame ; « ne jamais retesseller le document entier
  à chaque frame ». ⚠️ Sa recommandation tldraw/Next.js est OBSOLÈTE :
  le brief final de Reda l'interdit explicitement.

## Architecture imposée (leçons d'une v1 qui a échoué sur la sensation)

- **Un seul canvas WebGL plein écran** (PixiJS v8), boucle rAF, 60 fps
  garantis / 120 opportunistes.
- **Zéro React/DOM dans le chemin pointeur→pixel.** Pointer events natifs sur
  le canvas. React (éventuel) uniquement pour la barre d'outils.
- **Données plates et mutables** pendant le dessin. Le trait en cours est
  rendu à CHAQUE frame depuis le buffer brut de points.
- **Terminer un trait = tesseller son outline (perfect-freehand) et
  l'AJOUTER à la scène.** Rien d'autre.
- **Culling spatial** (grille) dès l'étape 3 : on ne rend que le visible.

## Anti-patterns INTERDITS (ce qui a tué la v1)

- Canonicalisation / hash cryptographique du document dans la boucle de dessin.
- Reconstruction complète de la scène après un trait.
- React / framework UI entre le pointeur et le pixel.
- Des semaines d'infrastructure avant le premier trait agréable.
- Tests automatiques verts pendant que l'expérience réelle est cassée.

Avant tout commit touchant `src/` : suivre `docs/protocole-modif.md`
(OBLIGATOIRE — auto-checklist des 6 classes d'erreurs, puis agent
`hot-path-guard` EN BLOQUANT avant le commit avec le prompt-type du §4,
puis banc de mesure du §5). Avant tout chantier moteur/rendu, relire
`docs/lecons-erreurs.md` (registre vivant de toutes les erreurs du projet
— à METTRE À JOUR à chaque nouveau bug corrigé).

## Ordre de construction (une étape = test Reda = feu vert = suivante)

1. **Encre vivante** — dessin plein écran, perfect-freehand + pression,
   latence imperceptible, 50 traits rapides sans accroc. ✅ (feu vert Reda
   2026-07-17 ; tessellateur maison quads+disques, spline adaptative)
2. **Caméra infinie** — pan, zoom calibré EP vers le curseur, origine
   flottante + zoom composé (~10^12), Thickness Lock. ✅ (feu vert Reda
   2026-07-17 ; + palette 6 couleurs, LOD re-tessellation adaptative au zoom)
3. **Tenue en charge** — 100 000 traits, culling + tuiles/LOD, HUD fps.
   ✅ (feu vert Reda 2026-07-17 ; quadtree loose, meshes à la demande,
   tuiles raster du champ lointain, zIndex = ordre de création, Pixi 8.19)
4. **Outils** — LIVRÉ, à valider par Reda : 4 brosses EP + réglages type
   Procreate (taille/opacité/pression/StreamLine par brosse, taper), gomme
   au passage, lasso, undo-redo illimité (⌘Z + taps 2/3 doigts), sélecteur
   couleur HSB/hex + palettes perso (localStorage), pipette alt+clic,
   QuickShape (maintien = ligne/ellipse parfaite). Suite : vague 3 de
   `docs/recherche-procreate.md` (calques, fusion) — gomme pixel unifiée
   repoussée à la vague calques (exige compositing).
5. **Persistance locale** — LIVRÉ, à valider : IndexedDB versionné, autosave
   débouncé 800 ms hors chemin chaud, caméra restaurée, purge des effacés au
   chargement, désactivée en mode ?seed=.
6. **Reste du manuel EP** — bookmarks + dossiers, export PNG, PDF vectoriel,
   calques, thèmes.

**Décisions de cap (2026-07-17, avec Reda)** :
- Feuille de route re-planifiée : voir `docs/plan-vagues.md` (moteur chunké
  → calques → sensation/entrée pro → couleurs avancées → sélections/
  transform → gallery/format natif → texte/guides → adjustments → thème
  Procreate). Sources : `docs/procreate-handbook/` (12 sections analysées).
- Chantier moteur « millions de traits vectoriels vivants » (équiv. Fractile
  web) : conception dans `docs/moteur-millions.md`. Séquencement RÉVISÉ après
  conception (à confirmer par Reda) : le moteur chunké PRÉCÈDE la vague 3
  calques, mais conçu calque-aware (seam « un render target par calque »
  stubé dès les tranches A/B) — bâtir les calques sur l'engine actuel
  multiplierait un coût déjà limitant puis imposerait la réécriture. Point
  ressenti à trancher avec Reda : retrait de l'AlphaFilter → léger
  assombrissement du surligneur sur ses auto-recouvrements.

## Stack & contraintes

- Vite + TypeScript strict, PixiJS v8, perfect-freehand. Tout MIT/gratuit.
  PAS de Next.js, PAS de tldraw, PAS de SDK canvas propriétaire.
- Machine cible : MacBook Air 8 Go = PLANCHER de conception (tester ici,
  fluide ici = fluide partout). Budgets mémoire ADAPTATIFS (accord Reda
  2026-07-17) : quotas élargis automatiquement sur 16 Go et plus.
- Reda a une tablette Wacom : la pression/robustesse stylet se testent avec
  lui. Mode debug d'entrée : touche `d` (overlay pointerType, pression,
  events/s, points/s, fps).
- Tranches courtes committées ; messages de commit en français.
- **Chaque commit est poussé sur GitHub** (`RbenAndarta/encre-infinie`, privé — règle de Reda, 29/09) :
  hook `.git/hooks/post-commit` (arrière-plan, jamais `--force`), journal `.git/push-auto.log` à relire
  après les commits ; un ÉCHEC se dit à Reda. Hook absent (clone neuf) → le réinstaller.

## Compaction (sessions longues sans /clear)

Lors d'une compaction automatique, conserver INTÉGRALEMENT : le bloc en cours
et la condition `/goal` active ; la liste des KO ouverts avec leur numéro de
constat ; les fichiers modifiés non committés ; les commandes de banc en cours
et leur dernier résultat ; le chemin du dernier compte-rendu dans
`docs/archives-campagnes/campagne-finalisation/`. Après compaction : relire ce
compte-rendu avant tout geste.

## Commandes longues (règle de Reda, 2026-09-04)

Toute commande qui peut dépasser ~30 s (banc, build, attente sur un fichier,
serveur) se lance EN ARRIÈRE-PLAN d'office (`run_in_background`) — Reda ne
doit jamais avoir à faire ctrl+B. On n'attend jamais un sous-agent par une
boucle d'attente : sa fin réveille la session toute seule.

## Commandes

- `npm run dev` — serveur local (http://localhost:5173)
- `npm run build` — typecheck (tsc) + build

## État moteur (2026-07-18, décisions Reda)

- **Moteur chunké = DÉFAUT** (depth buffer, LOD, tuiles). Repli de secours :
  `?legacy=1` = ancien moteur par mesh individuel (validé à 100k).
- Artefact restant CONNU : transitoire de « zone froide » (première cuisson
  d'une zone jamais visitée) — sera traité par la **tranche D** (continuum
  de LOD, docs/moteur-millions.md). Validé chaud par Reda (test croix
  violette : émergence naturelle, position exacte).
- PROCHAIN CHANTIER : **vague 3 — calques** (docs/plan-vagues.md) sur la
  fondation chunkée : FBO par calque, panneau calques, opacité/calque,
  blend modes (Normal→Multiply→Screen→Add→Overlay), Alpha Lock, gomme pixel.
- Analyse de vidéos de Reda : `.mov` sur le Bureau → ffmpeg extrait des
  frames vers le scratchpad → Read. Dire « vidéo sur le Bureau » suffit.

**Décision de cap V1 (Reda, 2026-07-18)** : « implémenter les mêmes
outils que Procreate avec la même gestion UI/UX, les mêmes présentations,
fonctionnalités ». La parité Procreate (outils ET habillage/interactions)
devient le fil conducteur des tranches suivantes — l'habillage n'attend
plus la vague 10. Sources : docs/procreate-handbook/ +
docs/recherche-procreate.md.

BACKLOG V2 (mis de côté avec l'accord de Reda) : ressenti du dézoom
profond multi-calques (coût composite — non perçu sur planche peu dense,
pistes : passe allégée quand rien ne change, MSAA adaptatif) ;
récupération forensique du trait perdu (sauvegarde LevelDB au scratchpad
de la session du 2026-07-18).


**HISTORIQUE DES TRANCHES VALIDÉES** (Tranche D → vague 3 complète 3A→3F.1 →
moteur-ordre → chantier sélection → cutter parqué) : déplacé verbatim dans
`docs/historique-vagues.md` (2026-08-02, /doctor).

**CAP AU 16/11 (01:10) — « AUCUN KO », suite : livrés A107, A108, A117, A116-0, f64-a (pointe af14fec ; 4180 = 2088cca) ; en vol : b1 coupe sous loupe (worktree `coupe-v1`, mineurs de garde en correction) et A116-0b cadrage de l'encre au fond (worktree `texte-plein`) ; constats neufs A118-A120 ; REPRISE = bandeau ⚑ 16/11 01:10 de tête de `docs/prompts-reprise.md`.**

**CAP PRÉCÉDENT AU 15/11 (18:00) — « AUCUN KO » (règle de Reda) + V1 RÉVISÉE : lasso exact à allumer PAR DÉFAUT, lame parfaite, A99 a2-2, texte plein ; livrés ce jour : A109 (042a303), A112 petit lasso dans l'épaisseur (493a376), export SVG/PDF des morceaux (f18d4c6), A113 (2301387), texte en lettres pleines (e3bc660) ; 4180 = e3bc660 ; en vol : zoom profond des morceaux f64-a (worktree `coupe-v1`), A107/A108 (worktree `texte-plein`) ; la FILE de correction est dans le bandeau ; le compte gh actif est RbenAndarta ; REPRISE = bandeau ⚑ 15/11 18:00 de tête de `docs/prompts-reprise.md`.**

**CAP PRÉCÉDENT AU 15/11 (matin) — FOCUS V1, régime économe (décision de Reda du 08/11) : Texte en création immédiate (3fb282b) et écran Guides (83f7dad) committés ; SUITE = passage de chaque outil en vrai Chrome puis dossier de gate.**

**CAP PRÉCÉDENT AU 14/10 — T1b-2 (f416f07 + 9a2336c), A85 (555598c), T5 vocabulaire (7608964) T3a interrupteurs + valeurs (e2bd170) A86 opacité clavier (8032568), T3b menus (60eab19) T3c typographie (16142ea), TB barre du haut (32dbd73), TP1 pellicule des Repères (dd2013b), TP2 gestion à l'appui long (39b5757) TL bibliothèque de brosses (93ee48b) TL2 popover allégé + carré pipette (62a987c) TG panneau de la Gomme (74dfed6) et TS barre latérale (db73c99) committés ; 4180 = db73c99 ; SUITE = Calques (docs/ui-procreate/2-calques-couleurs.md § D ; C1 calques à part) ; compte gh actif ≠ RbenAndarta → pousser avec le helper du bandeau 🎨 ; REPRISE = bandeau 🎨 de tête de `docs/prompts-reprise.md`.**

**CAP PRÉCÉDENT AU 08/10 (~02:30) — T1b-2 FINIE PAR CODEX (491d8f5 sur `t1b2-wip`), À VÉRIFIER PUIS REPORTER ; REPRISE = bandeau 🌙 08/10 de `docs/prompts-reprise.md`.**

**CAP PRÉCÉDENT AU 05/10 (~20:45) — PASSAGE SUR CLAUDE CLOUD ; REPRISE = bandeau ☁️ 05/10 de `docs/prompts-reprise.md`.**
Bloc 7 (UI comme Procreate) AVANT la coupe exacte du lasso (décision de Reda). T2 en cours sur la branche
`t2-panneaux-wip` ; puis T1 (plan `docs/codex-analyste/16-PLAN-T1-PROSE.md`). Règles de Reda issues de la mémoire
locale : `docs/memoire-locale/`. Dans le cloud, pas de hook : pousser après chaque commit.

**CAP PRÉCÉDENT AU 02/10 (~08:00) — PAUSE (Reda, tokens de la semaine) ; REPRISE = bandeau ⏸️ 02/10 de `docs/prompts-reprise.md`.**
Décision de Reda : V1 (testeurs) puis V1.1 ; à la reprise, bloc 1 (bugs ressentis) puis bloc 7 (UI page par page),
puis le mandat autonome sur le reste (section ⚑ de `docs/atelier/feuille-de-route-finalisation.md`). Session du 01-02/10 :
8 tranches committées (dont A74, la symétrie en zoom profond signalée par Reda), leçons 196-203.

**CAP PRÉCÉDENT (01/10 ~15:00) — MANDAT AUTONOME V1 EN PAUSE (demandée par Reda).** ~45 tranches livrées depuis le 30/09
(journal séance 2, points 1-5). Reprise = bandeau ⏸️ 01/10 de `docs/prompts-reprise.md` ; premier point A72 (bug au zoom
vu par Reda, à lui faire décrire) ; patchs en attente dans `docs/atelier/en-attente/` ; questions de goût dans
`docs/atelier/dossier-reda.md`. Tous les bancs en HEADLESS (Reda travaille à côté) ; 3-4 agents au plus.

**CAP PRÉCÉDENT (2026-09-29) — ÉTAPE 1 « SÛRETÉ DU DISQUE » FAITE (4ec05a3 → 7e807ac, dont la gomme pixel en
zoom profond et la règle « au relâché, jamais moins effacé que l'aperçu »). ATELIER SÉANCE 1 FAITE le 29/09 (bilan
dans `docs/plan-v1-testeurs.md` § Atelier, journal `docs/atelier/journal-seance-1.md`, constats A20-A35) : 4 correctifs
committés (build de prod, harnais, référence A22, perte de contexte WebGL A30 c50a22a). PROCHAIN PAS = ATELIER SÉANCE 2, ordre VALIDÉ par Reda (29/09 23:00, `docs/plan-v1-testeurs.md`) : (1) A28 tap
invisible — premier jet REFUSÉ par la garde (pulsation du ruban vif), patch `docs/atelier/a28-premier-jet.patch`,
banc rouge `banc:tap`, piste dans `docs/atelier/constats.md` ; (2) rebâtir le build de l'atelier ; (3) charge A31/A32
+ CAUSE de A30 (le bandeau est le filet, pas la cure) ; (4) A36 + P1 vol entre repères à la Google Earth (VALIDÉ) +
P4 bis image basse résolution au retour ; (5) A34 ; (6) A35 rejoué hors pilotage ; (7) P2 rejeu animé. Claude teste EN ARTISTE (mémoire `reda-atelier-claude-teste`, établi
`bancs/atelier/poste.mjs`, build servi à part sur 4180, jamais le serveur de dev). Pas de refactor ni de nouvel outil
avant les testeurs, SAUF P1/P4 bis/P2 validés par Reda le 29/09 (défauts ressentis).
Pupitre : https://claude.ai/artifact/126QZtY7BYEB5ku7U6G6JT.**
Régime : garde bloquante + banc + un commit par tranche ; FEU VERT RESSENTI de Reda à la fin de
CHAQUE étape du plan (fin des gates différés) ; jamais de merge sur main ni de mise en ligne sans lui.

**CAP PRÉCÉDENT (2026-09-02 matin) — CAMPAGNE DE FINALISATION CLOSE, LE PROCHAIN PAS EST
LE GATE MANUEL DE REDA.** `vague10-theme` = dd04a01, `main` intact 799d752.
Pupitre 73/73 0 KO (artifact b04e3d0a), corpus 138/138, constats 28-33 et
bug de l'encre fine corrigés, deux barres de sélection livrées, sortie
testeurs proposée. État vivant : `docs/archives-campagnes/campagne-finalisation/etat.md` ;
ce qui reste à Reda : `sortie-testeurs.md` § 3 ; reprise : bandeau vert en
tête de `docs/prompts-reprise.md`. Règles inchangées : garde bloquante +
banc + un commit par tranche, agents en Opus/Sonnet, JAMAIS de merge sur
main sans son feu vert, rien de déployé. Un onglet neuf sur 5173 prend la
main sur son document : le refermer aussitôt.

**CAP PRÉCÉDENT (Reda 2026-07-29) — MARATHON VAGUES 5→10 EN LOOP, jusqu'à 23:59** (historique).
La **VAGUE 4 est COMPLÈTE** (16/16 tranches, ~160 commits sur
`vague4-sensation`, vérif finale gate-etape 4/4 verte, dossier + 21
arbitrages dans docs/tests-vague4.md § DOSSIER DE GATE). Son gate ressenti
est **DIFFÉRÉ** — décision explicite de Reda (« je ferai les tests après
tout ça ») : UN gate global couvrira les vagues 4→N à la fin du marathon.
Régime inchangé : aucun arrêt pour test manuel ; garde bloquante + banc
réel + un commit par tranche ; une branche par vague chaînée sur la
précédente ; **JAMAIS de merge sur main sans son feu vert**. Ordre :
5 couleurs → 6 sélections/transform pro (rotation + cutter refait dedans)
→ 7 exports/galerie → 8 → 9 → 10. Mode d'emploi + prompt de reprise
post-/clear : `docs/prompts-reprise.md`.


**PASSATION** : `docs/passation-opus.md` — mode d'emploi complet du projet
(méthode, protocole de test, état, suite) pour continuer sur Opus 4.8 ou
via agents Codex pilotés, à la demande de Reda (économie de tokens Fable).
