# Prompt de reprise — chantier moteur-ordre (Temps 2) puis suite

> Mis à jour 2026-07-22 (après revert de 3F.1 + fondation moteur-ordre Temps 1).
> Après un `/clear` : dire « exécute docs/prompts-reprise.md » (ou coller le
> PROMPT DE REPRISE ci-dessous). CLAUDE.md + la mémoire projet se rechargent
> tout seuls ; le reste est dans les docs.

## RÈGLE D'OR (non négociable)

La boucle S'ARRÊTE à chaque tranche VISIBLE pour le **test manuel de Reda** +
son « c'est bon » (skill `gate-etape`). Rien n'est mergé sur `main` sans son feu
vert ressenti. Une tranche de PLOMBERIE invisible (ex. Temps 1) se prouve au
banc (bit-identique) — pas de ressenti à gater, mais garde + banc obligatoires.

## Modèle & délégation (économie de tokens Fable — décision Reda 2026-07-24)

La session tourne sur **Fable** (raisonnement d'orchestration). Fable ne code
PAS lui-même : il **délègue** pour préserver ses tokens (la boucle principale
repaie son contexte à chaque tour — le gros du coût est là ; les sous-agents ont
un contexte frais, facturé chez Opus). Répartition (= protocole-modif.md §6) :

- **Fable (boucle)** : décide la sous-tranche avec Reda, écrit un mini-cahier des
  charges, dispatch les sous-agents, arbitre leurs retours, gate avec Reda, et
  **committe** lui-même (français, sur `moteur-ordre`) une fois le feu vert.
- **Agent `implementeur-canvas` (Opus, auto = dernier Opus)** : lit le contexte,
  écrit LE petit diff, typecheck, remplit l'auto-checklist §2, décrit le banc.
  Il NE committe PAS, NE gate PAS, NE merge PAS. `.claude/agents/`.
- **Agent `hot-path-guard` (Opus)** : relecture adverse BLOQUANTE du diff non
  committé, avant tout commit. Verdict « RAS » exigé.
- **Reda** : le juge de paix — test manuel, « c'est bon ».

Boucle type d'une sous-tranche : Fable cadre → `implementeur-canvas` code +
typecheck + banc décrit → `hot-path-guard` relit (si violations → renvoyer à
l'implémenteur) → Fable fait jouer le banc/gate à Reda → sur « c'est bon », Fable
committe. Les alias `opus`/`fable` résolvent toujours vers le dernier modèle de
la famille — rien à changer quand une nouvelle version sort.

## Schéma git (isolation + rollback à tout moment)

- `main` = dernier état VALIDÉ par Reda = **3E propre** (sélection = trait
  ENTIER, validée). Ni découpe partielle, ni gomme 4.1 dessus.
- `moteur-ordre` = branche de travail COURANTE (depuis main) = 3E + **gomme 4.1**
  (vraie brosse, banc vert, à gater) + **moteur-ordre Temps 1** (order ≠ id,
  bit-identique, vérifié). C'est ici qu'on code Temps 2.
- `tranche-3f` (tag `tranche-3f-ok`) = code de la découpe partielle 3F.1
  REVERTÉE (référence pour le redo).
- Merge sur `main` SEULEMENT après feu vert Reda sur le résultat VISIBLE.

## ÉTAT ACTUEL (2026-07-22)

- **3F.1 (découpe partielle) REVERTÉE** de main : Reda a vu sur son canvas 2 bugs
  de fond (leçon n°56) — (a) découper un tracé à pression SIMULÉE le DÉFORME en
  pâtés (re-simulation par morceau), (b) dé-gommage + réordre (ids neufs,
  id=zIndex=profondeur). Décision Reda : refaire la découpe PROPREMENT, via une
  fondation moteur, AVEC la refonte gomme.
- **Cap acté (Reda « je suis ta reco »)** : gomme 4.1 → **chantier moteur-ordre**
  (découpler l'ordre de l'id) → **découpe partielle refaite** dessus → sélection
  diverse (booléens…). Puis reprendre la Vague 4 brosses (4.2 Pressure Graph…).
- **Fait** : gomme 4.1 (branche) ; moteur-ordre **Temps 1** (plomberie
  bit-identique, commit de368f0, garde RAS, banc opaque/translucide/gomme/dense
  OK). **PROCHAIN = Temps 2** (le VISIBLE).
- **2026-07-24 — analyse native EP 2.0.7** (Codex, dossier séparé hors dépôt
  `endless paper ` AVEC espace final ; rien déchiffré, cf. son §10). Elle
  **confirme empiriquement la conception du Temps 2** : leur diagnostic expose
  `Compress ZIndexes` + `Fix Broken ZIndexes` ⇒ ordre creux, découplé de
  l'identité, recompaction différée. Détail dans docs/moteur-ordre.md
  §« Confirmation empirique ». **Clipper2** (open source, dans leurs deps) =
  candidat pour le clip de polyligne du point 5 et la sélection booléenne.

## PROMPT DE REPRISE (à coller après le `/clear`)

```
Projet Encre Infinie (canvas infini de dessin, PixiJS v8). Reprise après clear.
Tu tournes sur FABLE : tu ORCHESTRES, tu ne codes pas src/ toi-même.

Recharge le contexte : lis docs/moteur-ordre.md (LE plan technique du chantier
en cours), CLAUDE.md, docs/lecons-erreurs.md (surtout leçon 56), docs/passation-
opus.md, docs/prompts-reprise.md (dont la section « Modèle & délégation »).
Mémoire projet déjà chargée.

Branche de travail : `moteur-ordre` (vérifie : git branch --show-current ; sinon
git checkout moteur-ordre). État : Temps 1 FAIT (order ≠ id, bit-identique). Ne
PAS re-router l'ordre — c'est fait et prouvé.

Délégation (économie Fable) : pour CHAQUE sous-tranche de code, dispatch l'agent
`implementeur-canvas` (Opus) — il lit le contexte, écrit le petit diff,
typecheck, remplit l'auto-checklist §2, décrit le banc, et s'arrête AVANT le
commit. Puis dispatch `hot-path-guard` (Opus) en relecture adverse bloquante du
diff non committé. Si violations → renvoie à l'implémenteur. Si « RAS » → fais-moi
jouer le banc et gate-moi. Sur mon « c'est bon », c'est TOI (Fable) qui committe
en français sur `moteur-ordre`. Tu ne lis/codes src/ en direct que pour un
arbitrage ponctuel, jamais pour l'implémentation.

Chantier : MOTEUR-ORDRE TEMPS 2 (docs/moteur-ordre.md §« Temps 2 »), une
sous-tranche courte à la fois, gatée :
  1) séparer tri-ordre / lookup-id aux 2 sites couplés (chunkfield recuisson
     `ids.sort` + tiles cuisson `layerOrder·2^32+id`) : trier par `order` en
     gardant `id` pour le lookup (permutation d'indices OU order point-fixe) ;
  2) persister `order` (schéma v:2 → v:3, champ optionnel, défaut = id ; NE PAS
     recompacter au chargement — récidive leçon 36, cf. moteur-ordre.md) ;
  3) pression BAKÉE par point à la découpe (rejouer la sim vitesse → largeur
     effective → simulatePressure=false sur les morceaux) — fix déformation ;
  4) morceaux à `order` hérité (parent.order + ε·i, ε ≳ 0,15 pour la profondeur
     D24, OU renormaliser) — fix dé-gommage/réordre ;
  5) réintégrer l'algo de découpe (branche tranche-3f : clip polyligne, bords
     francs, op `split`) avec order hérité + pression bakée. Évaluer Clipper2
     (WASM/JS) pour le clip robuste + la future sélection booléenne.

Méthode obligatoire (inchangée) : banc ?seed=1 (jamais mon canvas), ?seed=100000
non-régression bit-identique tant que rien n'est découpé, protocole docs/
protocole-modif.md avant tout diff src/, agent hot-path-guard BLOQUANT avant
commit (le chunkfield = leçons 40-42, zone minée), messages FR, commits sur
`moteur-ordre`. Temps 2 est VISIBLE → RIEN mergé sur main sans mon test manuel
+ « c'est bon » (gate-etape). Mon canvas réel : snapshot IndexedDB dans le
scratchpad si test d'écriture (leçon 37).
```

## Après le chantier moteur-ordre

Sélection « diverse » (multi-morceaux, lasso booléen Add/Remove/Invert) sur la
fondation ordre, puis **reprendre la Vague 4 brosses** (4.2 Pressure Graph +
Dynamics → 4.3 stabilisation → 4.4 opacité/flow par point → 4.5 Brush Studio →
4.6 bibliothèque → 4.7 tilt/azimut). Ordre validé par Reda 2026-07-22. Deux
deep-research faites (Apple Pencil ; sélection partielle+gomme) — résumées dans
la conversation, à re-sauver en docs/ si besoin pour la Vague 4.
