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

Avant tout commit touchant `src/`, lancer l'agent `hot-path-guard` (ou le
skill `perf-hot-path`) sur le diff. Avant tout chantier moteur/rendu,
relire `docs/lecons-erreurs.md` (registre vivant de toutes les erreurs du
projet — à METTRE À JOUR à chaque nouveau bug corrigé).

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

**RÉVISION DE CAP (2026-07-18, fin de session)** : les parasites résiduels
sur ?seed=500000 sont des FLASHS transitoires < 1 s (invisibles sur frames
échantillonnées à 6 s — vidéo 01.27.05 analysée) = artefacts de chargement
zone froide/remplissage. Ressenti dégradé pour Reda → la **TRANCHE D
(continuum de LOD) passe AVANT la vague 3 calques**. Prochaine session :
1) tranche D (docs/moteur-millions.md §5), protocole 8 zooms + analyse
vidéo comme validation ; 2) puis vague 3. Pour un diagnostic vidéo fin :
extraire à 2-4 fps autour du timestamp indiqué par Reda.
