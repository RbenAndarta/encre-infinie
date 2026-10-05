---
name: reda-economie-tokens-passation
description: "Réserve de tokens de Reda — VARIABLE : 15 % de Fable à un moment (économie, passation Opus/Codex), puis le 2026-09-01 « très bonne, une semaine de tokens à utiliser en 26 heures » → ne jamais présumer, DEMANDER l'état de la réserve avant de brider un plan"
metadata: 
  node_type: memory
  type: feedback
  originSessionId: 058c818b-20e2-490d-b705-a2c28d59bc70
  modified: 2026-07-24T21:55:43.784Z
---

Le 2026-07-19 (pendant la tranche 3C), Reda a demandé d'économiser les
tokens : il ne lui reste ~15 % d'utilisation Fable 5. Souhaits exprimés :
Fable raisonne/arbitre, Opus 4.8 (ou des agents Codex GPT pilotés, cf.
skill /spar) code et Fable relit ; et un document déroulable qui transmet
la réflexion, la feuille de route, les tests et la méthode.

**Why :** le coût Fable est la contrainte ; la méthode du projet (leçons,
gate-etape, mesure pixel) est ce qui fait sa qualité, pas le modèle.

**How to apply :**
- `docs/passation-opus.md` = LE document de passation (méthode, protocole
  de test navigateur, état, suite). Le maintenir à jour à CHAQUE tranche,
  comme CLAUDE.md.
- En session Fable : déléguer le mécanique à des sous-agents `model: opus`
  (ex. hot-path-guard), réponses courtes, pas d'exploration redondante.
- **MàJ 2026-07-24 — DEUX modes câblés, MODE A recommandé.** Reda a compris
  que la boucle paie le contexte à chaque tour et a demandé comment garder le
  raisonnement Fable SANS Fable-en-boucle. Réponse retenue : **inverser le
  montage.** Trois agents dans `.claude/agents/` (alias `opus`/`fable` =
  dernier de la famille) :
  - **MODE A (recommandé, zéro-Fable) :** session sur **Opus**, il code en
    direct (protocole-modif.md) ; **`fable-arbitre`** (`model: fable`,
    read-only) convoqué UNIQUEMENT sur un arbitrage d'archi cadré → Fable
    facturé sur le brief seul, pas l'historique ; `hot-path-guard` (Opus)
    relit ; Opus committe après gate Reda.
  - **MODE B (alternative) :** session sur **Fable**, délègue tout le code à
    **`implementeur-canvas`** (Opus), garde, committe.
  - Compromis MODE A dit à Reda : un Fable convoqué raisonne depuis le brief,
    pas la session vécue (ce vécu = le contexte qu'on refuse de payer) — idéal
    pour l'arbitrage cadré. Détail dans docs/prompts-reprise.md §« Modèle &
    délégation » ; rôles dans protocole-modif.md §6.
- Répartition ACTÉE par Reda (2026-07-19, révisée 2026-07-24 → cf.
  protocole-modif.md §6) : l'implémentation passe par `implementeur-canvas`
  (Opus) et non plus « Opus 4.8 en session » ; Codex = second avis sur les
  diffs moteur + suite Playwright autonome (jamais Claude in Chrome) ;
  Fable = orchestre/arbitre/gate/committe. Décisions produit du 2026-07-19 :
  Échap pendant un déplacement = sélection remise à sa place ; écrêtage
  « qui efface » clos provisoirement (surligneur probable).
- Voir [[encre-vague3-tranche-a]] et [[reda-boucle-ressenti]] pour l'état
  projet et la boucle de validation.

**MISE À JOUR 2026-09-01 (soir), mots de Reda : « non la réserve fable est très bonne, j'ai une semaine de tokens à utiliser en 26 heures ».** J'avais bridé le plan de la journée FINALISATION (« Fable tranche, Opus code, effort high ») sur la foi de cette fiche : FAUX ce jour-là. Règle : la réserve est une donnée VARIABLE — la demander (ou la lire dans ses mots) avant de proposer une économie ; quand elle est abondante, Fable à fond et tranches indépendantes en parallèle par agents. La passation Opus/Codex reste une OPTION pour les périodes creuses, pas une obligation.
