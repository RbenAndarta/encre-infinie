# Vague 4 — Sensation & entrée pro : plan de tranches

> **Régime spécial (décision Reda, 2026-07-28)** : la vague s'enchaîne en loop
> AUTONOME. Pas d'arrêt pour test manuel entre les tranches — tous les tests
> ressentis de Reda sont regroupés en FIN de vague (`gate-etape` global, liste
> tenue dans `docs/tests-vague4.md`). Le filet technique par tranche reste
> ENTIER : `docs/protocole-modif.md` (auto-checklist §2), `hot-path-guard`
> BLOQUANT (relancer pour obtenir le verdict), banc mesuré, UN commit par
> tranche sur `vague4-sensation`. **Rien ne touche `main` avant le feu vert
> ressenti de fin de vague.**

Périmètre-source : `docs/plan-vagues.md` § vague 4 + `docs/comparatif-procreate.md`
(rangée vague 4 du §2, détails §1.1/§1.2/§1.3/§1.4). Ce fichier est l'état
d'avancement VIVANT de la vague : mettre à jour la colonne Statut à chaque
tranche committée.

## Tranches, dans l'ordre

| # | Tranche | Contenu | Statut |
|---|---------|---------|--------|
| 1 | Sidebar latérale | curseurs Taille (haut) / Opacité (bas) + bouton modifier + Annuler/Rétablir, appui long = rafale (~12-15/s, undo illimité conservé) | committée |
| 1bis | Troncature de trait (bug pré-existant) | un relâché DOM hors sidebar tronque le trait en cours — filet `window.pointerup` (main.ts) qui filtre sur `gesturePointer` = −1 hors lasso ; confirmé pré-existant par la garde (passe 1, vérif b) | committée |
| 1ter | Porteur de geste côté CANVAS (fin de la famille) | F1+F3 de la garde (passe 3) + trous (a)(b)(c) de l'implémenteur : filtre de porteur étendu aux 5 drapeaux ET remonté au-dessus du bloc `erasing` dans handlePointerUp ; `surface.pointercancel` filtré par porteur ; second `pointerdown` canvas non capturé refusé pendant un geste (fin du détournement de `livePoints`/`eraseHits`) — sans casser le pincement nav 2 doigts | committée |
| 2 | Raccourcis complets | B/E/S/V/L/C, `[`/`]` paliers 1/5/10 %, flèches = nudge de sélection, panneau aide-mémoire `?` | committée |
| 2bis | Micro-correctif capture | `try/catch` sur `setPointerCapture` de `nav.ts:100` (+ `palette.ts:207`, même forme) — 2 pageerrors avant / 0 après, premier `svPick` du picker n'est plus perdu | committée |
| 2ter | Filets de sortie nav + palette | `panPointer`, `svDrag`→`svPointer` (porteur) et `spaceHeld` : filets window filtrés par id + blur forcé — pan/picker/espace ne restent plus collés pour la session ; garde de porteur au posé du carré sat/val | committée |
| 3 | Brush Studio (coquille) | panneau 3 zones (7 sections / propriétés / bloc d'essai) ; réglages existants re-logés sans second état (`tools.facets`/`setFacet` + reflets `onRefresh`) ; bloc d'essai = canvas 2D, MÊME `makeBrush` + `tessellateStroke`, rendu par LOTS sur toile opaque (l'accumulation Path2D était quadratique : 1 598 → 17,8 ms), plafond 900 points cumulés ; `btn-modify` et le re-tap sur la brosse active ouvrent le Studio, le popover `brosses` reste la BIBLIOTHÈQUE ; panneaux plein écran exclusifs (aide ↔ Studio) | committée |
| 3bis | Curseur pipette (pré-existant) | le 3e indicateur de la pipette (curseur canvas) meurt au premier pointermove — l'EventSystem de Pixi réécrit `surface.style.cursor` ; corrigé par les DEUX canaux (`cursorStyles.default` + écriture directe, mémoïsation sur le mode) | committée |
| 4 | Pressure Graph | courbe par brosse (4 poignées) + globale (6) — parité handbook ; spline monotone, LUT 256 composée globale∘brosse recuite à l'édition seule, identité COURT-CIRCUITÉE (l'identité échantillonnée ne rend pas x : mesuré), appliquée à l'INGESTION (les traits posés ne bougent jamais), localStorage `encre-pression-v1`, éditeur section Apple Pencil du Studio, pad live ; ne mord qu'au STYLET (structurel, conforme Procreate) ; 2 divergences à arbitrer (ordre de composition, emplacement de la globale) | committée |
| 4bis | ResizeObserver du pad (latent T3) | **SANS OBJET, mesuré** : le pad est immunisé (6 configurations, écart 0,0, accord en 1 frame) — il lit `getBoundingClientRect` (layout frais) et n'a pas de mémo verrouillant ; le défaut du graphe exigeait LES DEUX (`clientWidth` en cache + mémo). Pas de diff : un correctif sans sujet serait le « tant qu'on y est » du protocole §1 | sans objet |
| 5 | Dynamics | vitesse→TAILLE par brosse : curseur bipolaire ±100 % (le signe choisit le bout aminci — handbook §5.9), ingestion, composé APRÈS la courbe de pression, vitesse ÉCRAN lissée EMA τ=40 ms, réf 2,5 px/ms, plancher = choix de ressenti (chiffres par brosse au code) ; neutre bit-identique (4 gestes) ; agit aussi à la souris (remplace simulatePressure quand actif) ; effet 3× plus marqué Pinceau que Gomme (amplitude = thinning de la brosse) → question produit ; **vitesse→OPACITÉ bloquée** : alpha unique par trait + ruban auto-recouvrant (leçons 40-42) = chantier alpha-par-sommet, pas curseur → arbitrage Reda | committée |
| 6 | Stabilisation | Motion Filtering (zone morte LATÉRALE, direction tirée du chemin filtré — tremblement 4 px → 0,03, retard NUL en ligne, jusqu'à R px dans les virages) + Expression (rend la main, gain de retard décroît avec elle) + Stabilization (moyenne ∝ vitesse ÉCRÊTÉE — 3,4× moins de retard sur tracé lent — retard annoncé honnêtement : échantillons + px aux hypothèses nommées) ; par brosse, ingestion, neutre bit-identique ; StreamLine inchangé ; accroc QuickShape ATTRIBUÉ à la seule moyenne (le filtre est innocent) → question « la Stabilisation mérite-t-elle d'exister ? » posée à Reda | committée |
| 6bis | StreamLine : pointe retardée (pré-existant, arbitrage Reda) | depuis l'étape 1, `getStrokePoints` ne passe pas `last: true` (le dernier point serait pris BRUT) → ~2,7 px de retard de pointe sur le Stylo, ~14 px au réglage max (vérifié dans le paquet : l'option existe + seconde source de divergence de bout, les points abandonnés sous `size`) ; le corriger change la géométrie de TOUS les traits → gate ressenti obligatoire, point 11 des tests | à arbitrer |
| 7 | Taper réglable | longueurs début/fin par brosse (MULTIPLES de la taille) + « Lier » + « Pointe » (fraction de rayon au bout) ; FIGÉ dans le trait au posé — prouvé identique après réglage ET après recuisson LOD (empreinte tessGeo) ; bakeRadius intègre le fuseau (les morceaux découpés le portent cuit, une seule rampe, structurel) ; classe du bug « champ oublié » FERMÉE (brushParams remonte geo étalable, champs plats dérivés) ; écriture localStorage AU REPOS unifiée sur les 4 modèles (le modèle pressure lui-même divergeait) ; opacité d'effilage impossible (3e mur alpha-par-sommet → chantier à chiffrer), Touch Taper à arbitrer | committée |
| 8 | Gomme pro | forme d'embout (rond/plat) réglable PAR BROSSE, gomme comprise (le moteur savait, ce n'était pas choisissable) ; persistée avec l'effilage (format 4→5, rétrocompatible, énumération infalsifiable) ; la gomme héritait DÉJÀ de T4-T7 (sondé : tous curseurs vivants) ; **opacité de gomme impossible et chiffrée** : un depth test n'a pas de demi-rejet → N gommes entrelacées = N+1 passes de composition PAR CALQUE (dérivé du modèle) — **4e mur de la famille alpha** (T5, T7, T8 + AlphaFilter) : UN chantier commun « alpha par sommet + compositing ordonné » les lèverait tous → arbitrage Reda | committée |
| 9 | Bibliothèque de brosses | **4 emplacements de mémoire PAR BROSSE** (« Brush Size Memory », handbook § Brushes) capturant TOUT le modèle par brosse — taille, opacité, lissage, pression, courbe de pression, dynamique, stabilisation ×3, effilage ×3 + lien, forme — dans le popover `brosses` (la bibliothèque) ; geste Procreate `+` / numéro / `−` ; rappel par les MÊMES setters que l'UI (chemin d'écriture unique) et par le chemin qui RECONSTRUIT les LUT ; indicateur d'emplacement actif DÉRIVÉ par comparaison (aucun drapeau, donc rien à démonter sur une sortie de geste) ; persistance `encre-presets-v1` défensive (bornes du modèle + retour sur la grille du curseur) ; **Réinitialiser la brosse** (Reset Brush) ; **SETS écartés et argumenté** — 4 moteurs FIXES + gomme ne font pas une collection ouverte de fichiers ; auto-test d'aller-retour `__encre.presets()` (12 champs, 0 perdu) | committée |
| 9bis | CSS `actif` rangée Gomme (pré-existant 4.1) | corrigé À LA CONVENTION du popover : background retiré du cssText des 2 boutons + règles de feuille (repos/actif) — A/B au rendu : avant, Pixel et Trait actifs rendaient la MÊME couleur ; après, l actif se voit, bascule dans les deux sens, rangée Mémoire inchangée au pixel | committée |
| 10 | QuickMenu radial | menu radial à **6 secteurs** (`src/quickmenu.ts`), déclenché par **`q`** — `Espace` est pris par le pan, l'appui long à 1 doigt est indistinguable du départ lent d'un trait (leçon n°59) et le tap à 4 doigts serait intestable sur la machine du juge (versé à `docs/tests-tablette.md`) ; **double sémantique de la source** (tap = le menu reste ; maintien > 250 ms + glisser + relâcher = valide le secteur survolé) ; 6 défauts = opérations de CALQUE (ce qui est autrement enterré chez nous) + Annuler ; **catalogue de 19 actions, toutes appelées par leur chemin EXISTANT** (`layerOps` et `shellHooks` nommés pour ça — aucun second chemin) ; réassignation par appui long ~450 ms, persistance `encre-quickmenu-v1` défensive (action inconnue → « Aucune action » NOMMÉE) ; secteurs indisponibles ATTÉNUÉS et non désactivés (un bouton désactivé ne recevrait plus l'appui long — secteur sans sortie) ; 5 sorties (q, Échap, clic dehors, choix, blur) ; position FIXE au centre (assumé : notre déclencheur est une touche, suivre le pointeur aurait coûté du travail par `pointermove`) ; profils ÉCARTÉS (doctrine des sets T9) | committée |
| 11 | Inertie du pan | lâcher rapide = glisse amortie exponentielle (τ=320 ms, LA constante de ressenti pour Reda — table de comparaison au code), vitesse EMA px ÉCRAN/ms (rebasage 10¹² traversé sans accroc, suite géométrique exacte), toute entrée reprend la main (pointerdown capture/molette/Espace/blur → arrêt NET mesuré 0,000000), lâcher lent = 0 glisse, pointercancel ne lance jamais, trackpad laissé au momentum macOS (structurel), intégrale exacte par frame (plafond deltaMS 100 ms Pixi = glisse étirée après hoquet, conservateur, écrit) ; dessiner PENDANT une glisse : 0 px de dérive, encre sous la pointe | committée |
| 12 | Caméra pro | rotation du canvas (2 doigts + réinit), « fit » du contenu, indicateur Thickness Lock visible | à faire |
| 13 | Tilt/azimut | inclinaison stylet → dynamique de brosse ; banc synthétique (le ressenti Wacom = fin de vague) | à faire |
| 14 | Prédiction d'entrée | prédiction courte de la pointe + rétractation propre au vrai point (zone la plus minée : chemin chaud) | à faire |
| 15 | Gestes utilitaires | scrub-clear (frotter = vider le calque), Ruler Snap | à faire |
| 16 | Divergences EP | remettre au calibrage EP les écarts mesurés par l'audit (§1.2 du comparatif) | à faire |

> Backlog TACTILE (hors banc synthétique, à joindre à `docs/tests-tablette.md`) :
> la Map `touches` de nav n'est purgée que par `release` sur la surface — un
> `blur` en plein pincement 2 doigts la laisserait peuplée (`capturesPointer`
> vrai en permanence → un doigt seul ne dessinerait plus). Relevé 2ter.
>
> Note d'architecture (garde, passe 7 S3) : au TROISIÈME panneau plein écran,
> factoriser un gestionnaire commun (aide + Studio ont chacun leur écouteur
> capture et leur exclusion croisée — ingérable à trois).

Ordre voulu : 1-2 = gains visibles immédiats ; 3 AVANT 4-7 (le Studio héberge
leurs UI) ; 8-10 = systèmes d'UI ; 11-12 = caméra ; 13-14 = entrée avancée (le
plus risqué en chemin chaud, en dernier pour ne pas fragiliser le reste de la
vague) ; 15-16 = balayage final.

## En fin de vague (dans la MÊME conversation avec Reda)

1. `gate-etape` global : dérouler `docs/tests-vague4.md` en entier.
2. Lui soumettre les arbitrages du comparatif §3 (A–H) — trois peuvent
   rejoindre une « 4-bis » s'il les retient : A2 (largeur éditable, Width
   Tool), C (lisser après coup), D (gomme par niveau de zoom).
3. Merge de `vague4-sensation` sur `main` SEULEMENT après son « c'est bon ».
