# Passation Fable 5 → Opus 4.8 / agents Codex — mode d'emploi du projet

> Écrit par Fable 5 le 2026-07-19, à la demande de Reda (économie de tokens :
> le raisonnement lourd a déjà été fait et consigné ; ce document permet à un
> modèle moins coûteux de continuer avec la MÊME méthode). À lire en ENTIER
> au début de chaque session avant d'écrire la moindre ligne de code.

## 0. Lecture obligatoire, dans cet ordre

1. `CLAUDE.md` — règle n°1 (la sensation d'abord), anti-patterns interdits,
   état du projet à jour.
2. `docs/lecons-erreurs.md` — 46 leçons, TOUTES gagnées dans la douleur.
   Chaque chantier moteur/rendu commence par une relecture.
3. `docs/plan-vagues.md` — la feuille de route complète (vagues 3 → 10).
4. Le doc de conception de la vague en cours (`docs/vague3-calques.md` pour
   les calques, `docs/moteur-millions.md` pour le moteur chunké).
5. La mémoire persistante (`MEMORY.md` du dossier memory) — préférences de
   Reda et décisions de cap.

## 1. La méthode (ce qui ne doit PAS changer avec le modèle)

- **Le juge de paix est le test manuel de Reda**, jamais une CI verte ni un
  état interne. À chaque fin d'étape : skill `gate-etape` (serveur lancé,
  liste de tests manuels, attente du feu vert RESSENTI avant de continuer).
- **Boucle ressenti** : Reda regarde en direct et décrit le mécanisme avec
  ses mots (« le bleu disparaît quand je zoome ») ; itérer jusqu'au feu vert
  explicite. Un signalement répété = autopsie d'état interne AVANT toute
  explication « c'est légitime » (leçon n°45).
- **Aucun rendu ne se valide par l'état** : blend modes, écrêtage, gomme,
  ordre → toujours par MESURE DE PIXELS (`__encre.pick`, leçon n°38).
- Avant tout commit touchant `src/` : agent `hot-path-guard` sur le diff.
- Tranches courtes committées, messages de commit en FRANÇAIS.
- Toute erreur nouvelle → une ligne dans `docs/lecons-erreurs.md`, à chaud.
- Cap V1 (décision Reda 2026-07-18) : parité Procreate — outils ET
  UI/UX/présentation. Sources : `docs/procreate-handbook/` (12 sections).

## 2. Protocole de test navigateur (le banc reproductible)

Serveur : `npm run dev` (http://localhost:5173). Deux voies :
- **Claude in Chrome** (préférée par Reda) : onglet dédié sur
  `http://localhost:5173/?seed=1` — le mode `?seed=` DÉSACTIVE la
  persistance : aucun trait de test ne touche le canvas réel de Reda
  (leçons n°24/36/37 — un trait a déjà été PERDU).
- Playwright (contexte isolé) : venv dans le scratchpad de session.

Règles de mesure (leçons n°21/22/41/44/46) :

```js
// 1) JAMAIS de rAF (onglet caché = rAF suspendu) : ticker stoppé + piloté
E.app.ticker.stop(); let clock = performance.now()
const tick = (n=1) => { for (let i=0;i<n;i++){ clock += 16.7; E.app.ticker.update(clock) } }
// 2) sonde = __encre.pick(x, y) → rgba du COMPOSITE à l'écran
// 3) attendre le FONDU de naissance avant de mesurer : tick(30) (~500 ms)
//    — les traits restaurés par undo ou montés en différé apparaissent
//    en tramage Bayer : une sonde trop tôt lit du papier (leçon n°41)
// 4) dessiner : PointerEvent synthétiques sur E.app.canvas
//    (pointerdown → pointermove×N → pointerup, pressure 0.5)
// 5) UI panneau : dispatchEvent('pointerdown'/'pointerup') sur les boutons,
//    MouseEvent('contextmenu') sur une rangée pour le menu d'options
// 6) SONDES : re-dériver les coordonnées écran depuis le MONDE à chaque
//    évaluation — innerHeight peut changer ENTRE deux appels (bandeau
//    d'automatisation Chrome) et décaler toutes les sondes (leçon n°46)
```

Suite de non-régression 3C (rejouable telle quelle) : T1 écrêtage
(hors base→papier, sur base→couleur, undo×2), T2 fill vue, T3 fill sous
Alpha Lock (recolore l'encre, papier intact), T4 copier→calque, T5
couper→calque (visuel intact, original parti), T6 ⌘clic + suppression
groupée (1 seul undo), T7 multiply/overlay mesurés au pixel près +
`?legacy=1` + `?seed=500` (composite=false, zéro erreur console).

## 3. État à la passation (2026-07-19, tranche 3C codée et testée)

Livré dans cette tranche (commit « Vague 3C ») :
- **Clipping Mask** : `LayerRec.clip` (persisté via meta layers, positionnel
  — rangée du bas jamais écrêtée, base = premier non-écrêté dessous).
  Rendu : le calque écrêté passe TOUJOURS par la passe shader
  (`SHADER_MODE` : les 4 modes natifs ont des index 22-25), qui multiplie
  la source par l'alpha de `clipTex` (copie du calque de base, RT paresseuse
  ~21 Mo). Le shader applique désormais la formule W3C COMPLÈTE (backdrop
  d'alpha quelconque, résultat prémultiplié) — bit-exact avec l'ancien code
  quand le backdrop est opaque, juste aussi sur fond masqué. Chaîne :
  calques `clip` consécutifs → même base. Solo = calque BRUT (sans masque).
  Champ lointain (tuiles) : écrêtage approximé en normal NON-écrêté, comme
  les blend modes (à montrer à Reda).
- **Primary/Secondary** : ⌘clic sur une rangée = sélection secondaire
  (Set dans layerpanel, état de vue). Chip « Sélection : N — annuler »,
  glisser une rangée du groupe = déplacement GROUPÉ (op `layer-reorder`
  avant/après), clic droit → « Supprimer la sélection (N) » (op `batch`,
  UN pas d'undo). Clic simple = Primary + sortie de sélection.
- **Cut/Copy → nouveau calque** : barre `#selection-bar` (visible quand le
  lasso a une sélection) + ⌘C/⌘X. Calque « De la sélection » au-dessus de
  l'actif, devient actif (op `layer-paste`, cutIds vide = copie).
- **Fill Layer** (menu du calque) : un TRAIT-rectangle 2 points à embout
  `flat` (= un quad exact, net à tout zoom, LOD-proof). Alpha Lock actif →
  couvre l'emprise d'encre, tracé alphaLocked = recolore l'encre ; sinon →
  remplit la VUE courante (adaptation canvas infini, à faire valider).
- Correctif au passage : TDZ `selBarShown` (récidive leçon n°11) ;
  `__encre.pick(x,y)` ajouté pour les mesures.

Fichiers touchés : `src/blendmodes.ts` (shader + SHADER_MODE + clip),
`src/layers.ts` (clip/reorder/compose), `src/history.ts` (4 ops),
`src/layerpanel.ts` (secondary + menu), `src/main.ts` (fill, paste, barre,
hooks), `index.html` (CSS + barre + hint).

## 4. Ce qui reste à faire (dans l'ordre)

1. **Gate 3C** : test manuel de Reda (liste dans le message de gate de la
   session du 2026-07-19). Points à lui faire juger explicitement :
   a) champ lointain d'un calque écrêté (approximation normal non-écrêté),
   b) « Fusionner vers le bas » d'un calque écrêté NE cuit PAS le masque
   (fusion vectorielle — le résultat se désécrête ; cuisson raster refusée
   par principe : incompatible zoom infini),
   c) Fill sans Alpha Lock = vue courante (sémantique choisie),
   d) ressenti du drag groupé et du ⌘clic.
   Itérer sur ses retours JUSQU'AU feu vert, puis mettre à jour CLAUDE.md
   (statut 3C validée) comme les tranches précédentes.
2. **Reste vague 3** (docs/vague3-calques.md §2) : « groupes de calques »
   seulement SI le besoin se confirme avec Reda (sinon les marquer
   explicitement remis à plus tard).
3. Vague suivante selon `docs/plan-vagues.md` (sensation/entrée pro), avec
   relecture des leçons AVANT d'ouvrir le chantier.
4. Backlog V2 déjà acté (ne pas rouvrir sans Reda) : ressenti du dézoom
   profond multi-calques ; récupération forensique du trait perdu ;
   Fill de la SÉLECTION (polygone) — attention leçon n°1, earcut interdit.

## 5. Pièges spécifiques à ne pas re-payer

- Le `blendMode` de la RACINE d'une passe `renderer.render` est ignoré →
  toujours envelopper (leçon n°38). Les textures de RT redimensionnables →
  `dynamic: true` (n°39). Translucide = flux ordonné par id, pas de fondu
  alpha sous depth test (n°35/40/41/42). Culling par bbox d'ENCRE (n°45).
- L'ordre d'initialisation de `main.ts` : tout ce que `tools.install` ou
  `clearSelection` touchent doit être déclaré AVANT (n°11 — deux fois déjà).
- Ne JAMAIS proposer de « cuire » quoi que ce soit en raster définitif :
  le zoom infini vectoriel est le produit.
