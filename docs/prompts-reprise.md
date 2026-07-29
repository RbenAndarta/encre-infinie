# Prompt de reprise — MARATHON vagues 5 → 10 (2026-07-29)

> **ARRÊT PROPRE le 2026-07-30 ~00h30, décision Reda : « on finit la vague 5
> et on s'arrête ».** État exact au moment de l'arrêt :
> - **VAGUE 5 COMPLÈTE : 10/10 tranches** sur `vague5-couleurs` (chaînée sur
>   `vague4-sensation`, tip = `b35e900`). Chaque tranche : garde bloquante
>   (verdict final « RAS commit » à chaque fois), neutre bit-identique 3
>   modes, contre-preuves, un commit. Dossier de gate :
>   `docs/tests-vague5.md` (COMPLET, ordre de passage rédigé, ~15 arbitrages).
> - **Les plans des vagues 6 et 7 sont DÉJÀ ÉCRITS et committés**
>   (`docs/vague6-tranches.md` + `docs/tests-vague6.md`,
>   `docs/vague7-tranches.md` + `docs/tests-vague7.md`, commit `158624a`).
> - `main` n'a PAS bougé. Le gate global ressenti couvre les vagues 4 ET 5
>   (dérouler `docs/tests-vague4.md` puis `docs/tests-vague5.md`).
> - Leçons 75-85 versées au registre. Bilan de garde de la vague 5 : deux
>   familles récidivistes (transitions non soldées → helper
>   `solderAvantRestructuration` ; portée CSS → règle explicite), rien dans
>   le chemin pointeur→pixel.
>
> **REPRISE (deux options)** :
> 1. **Gate global d'abord** (recommandé si Reda veut tester) : skill
>    `gate-etape`, dérouler tests-vague4.md puis tests-vague5.md, soumettre
>    les arbitrages groupés ; merge sur `main` SEULEMENT après « c'est bon ».
> 2. **Continuer le marathon (vague 6)** : coller le PROMPT DE MARATHON
>    ci-dessous en remplaçant la première consigne par « Commence par créer
>    `vague6-selections` depuis `vague5-couleurs`, puis lis
>    docs/vague6-tranches.md (le plan est prêt) » — le reste est identique.
>
> (Note d'origine, 2026-07-29 ~10h : décision Reda 13h30 de code d'affilée,
> deadline 23:59 — le marathon a couvert la vague 5 entière, l'instabilité
> API du soir ayant coûté ~2h. Réglages : modèle `fable` = boucle MODE B,
> elle ORCHESTRE, ne code pas ; effort `ultracode` ; agents mécaniques =
> `opus` explicitement. L'historique du fichier vit dans git.)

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
- **VAGUE 8 — Texte & guides** : symétrie d'abord, grilles/perspective/
  Drawing Assist, texte vectoriel ; grains/Shape/Dual Brush = murs
  probables à nommer.
- **VAGUE 9 — Adjustments** : HSB/Balance/Curves puis effets ; beaucoup
  de murs de compositing possibles — chiffrer avant de promettre ;
  Liquify = chantier.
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
