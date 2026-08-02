# Prompt de reprise — MARATHON vagues 5 → 10 (2026-07-29 → …)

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

## ⏭️ PROMPT DE REPRISE — GATE MANUEL EN COURS (à coller après le /clear du 2026-08-02, 2ᵉ version)

> Reprise du GATE MANUEL d'Encre Infinie. Tip `a4ae046` sur `vague10-theme`,
> poussé sur GitHub PRIVÉ (`RbenAndarta/encre-infinie`) ; **`main` reste
> INTACT** — rien ne merge sans mon « c'est bon ». Je teste à la main avec
> **`docs/parcours-gate.md`** (4 205 l., 138 entrées : pour chaque outil OÙ /
> ACTIVER / **DÉSACTIVER** / PERSISTE ? / QUOI JUGER / QUESTIONS / PIÈGE,
> vérifiés dans `src/`). Il ouvre sur la carte de l'interface et sur
> « Revenir à un canvas nu », puis un ordre de test en 12 étapes qui TRAVERSE
> les vagues. Je signale les accrocs par capture ; tu corriges AU FIL DE L'EAU :
> autopsie au chiffre d'abord (innocenter/accuser), banc de rendu réel, garde
> adverse BLOQUANTE si `src/` est touché — **elle finit toujours en veille sans
> transmettre, la relancer par message** —, un commit par correctif en
> français, leçon au registre si vraie leçon.
>
> **Corrigés et validés** : Calques ouvert par défaut (leçon 89), cerne de la
> pastille, icônes sidebar, Studio auto-refermé (leçon 90), et
> **« Guides → Aucun » qui n'effaçait pas l'axe** — branche d'effacement MORTE
> depuis la 8.1, feu vert de Reda (leçon 92).
>
> **DEUX ARBITRAGES M'ATTENDENT** (aucun ne bloque le parcours) : (1) l'axe du
> guide garde 2 px à l'écran quel que soit le zoom, donc au dézoom profond il
> pèse 4 211 % de l'encre — ne rien changer / l'estomper sous un seuil / le
> faire maigrir avec le dessin (autopsie complète en fin de
> `docs/tests-vague8.md`, leçon 91) ; (2) le bandeau « enregistrement
> suspendu » crée 640×48 px de canevas indessinable pour la session.
>
> **APRÈS mon feu vert global : VAGUE 11 — durcissement**, plan et triage dans
> `docs/vague11-durcissement.md` (82 constats Codex réduits à 8-10 causes
> racines ; 11A les filets, 11B la machine à états des gestes). 11A-0 est déjà
> livré. **Ne pas suivre les 82 comme une liste de courses.**
>
> Bancs : serveur 5173 (le mien), harnais Playwright dans le SCRATCHPAD de
> session (`banc/lib.mjs` + scénarios) — **à recréer à chaque session** :
> `npm i playwright-core` dans le scratchpad + Chromium déjà en cache
> (`~/Library/Caches/ms-playwright/chromium-1228/chrome-mac-arm64/…`) pointé
> par `executablePath`. Le verser au dépôt est le point 11A-4.
> Leçons `docs/lecons-erreurs.md` (**93**) à relire avant tout chantier.
>
> **Hors code, en attente** : je cherche un NOM (ni « ink », ni « infini » —
> écartés ; registre visé = Procreate/Illustrator, un mot qui se vend). Un
> prompt pour faire sortir 500 noms par Codex est dans notre historique ;
> quand j'aurai ma short-list, vérifier domaines et marques. Le dépôt
> s'appelle `encre-infinie` en attendant (`gh repo rename`).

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
