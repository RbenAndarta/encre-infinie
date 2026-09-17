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

**CAP ACTUEL (2026-09-17 soir) — RUN CLOS + REPRISE GOMME, QUATRE CORRECTIFS (dbb8681 croisement,
641e316 QuickShape, 585737d frôlement/sous-échantillonnage, 6246631 embout rond + morsure partielle
isolée : `morsurePartielleInfidele`, onze causes nommées, leçon 161, T26). LE PROCHAIN PAS EST LE
RETEST DE REDA (⌘⇧R) PUIS SON ARBITRAGE : la morsure INTÉRIEURE (pointe plus fine que le trait, sur
l'axe, tracé lent) reste OUVERTE — tranche « peser les deux composantes » ou 2.11.1 « bande toujours ».
Bandeau vert « 17/09 (soir) » de `docs/prompts-reprise.md`.** Ses 37 gestes / 11 arbitrages / 1 ajout du gate IA sont traités en
10 commits sur `vague10-theme` (7240cb9 → 1640279 : MCP en langage naturel + onglet masqué,
gomme fine, formes cristallisées parfaites, outil Sélection, habillage, texte au clic), `main`
intact. Fichier de run : `docs/gate-ia-run-2026-09-15.md`. Pupitre 00271356 republié (cartes
« Fait depuis », bloc E, § 2.11). Reprise : bandeau vert du 16/09 en tête de
`docs/prompts-reprise.md`. Leçons 150-157. Ne JAMAIS `pkill -f serveur/mcp.js`.

**CAP PRÉCÉDENT (2026-09-05 midi) — RUN « DESSINER AVEC L'IA » TERMINÉ, LE PROCHAIN PAS
EST LE GATE MANUEL DE REDA.** API (4683067) → tas 2 UX outils (33c308a) → MCP T1-T5 +
vague finale (1e991a5) : tout codé, revu, gardé, committé sur `vague10-theme`, `main`
intact. **Dossier de gate : `docs/dossier-de-gate-ia.md`** (37 gestes, 42 arbitrages).
Reprise : bandeau vert en tête de `docs/prompts-reprise.md`. Après le gate : découpe de
`serveur/mcp.js`, `sock === onglet` selon l'arbitrage § 2.8.5.

**CAP PRÉCÉDENT (2026-09-02 soir) — CHANTIER « DESSINER AVEC L'IA », RUN AUTONOME
PRÉPARÉ, DÉMARRE SUR LE « GO » DE REDA.** Cap : `docs/superpowers/specs/
2026-09-02-ia-api-mcp-cap.md` ; specs des 3 sous-projets (API interne v2 →
agent intégré + relais → MCP) + analyse des améliorations fonctionnelles
(tas 1 géométrie partagée `src/primitives.ts` AVANT T2, tas 2 UX outils avant
l'agent) ; plan d'exécution `docs/superpowers/plans/2026-09-02-api-interne.md`
(10 tâches P1-P3, T1-T7). **Révision Reda 03/09 : l'agent intégré (IA par
clé API + relais) est PARQUÉ en fin de projet ; la seule porte IA est le MCP
(abonnement Claude de l'utilisateur) ; ordre = API → UX outils → MCP.**
Régime : bandeau violet en tête de
`docs/prompts-reprise.md` (garde bloquante en Opus, banc, un commit par
tranche, gates DIFFÉRÉS → gate global, jamais de merge sur main). Le gate
manuel de la campagne ci-dessous reste dû, Reda le joue en parallèle.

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
