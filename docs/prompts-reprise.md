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

Recharge le contexte : lis docs/moteur-ordre.md (LE plan technique du chantier
en cours), CLAUDE.md, docs/lecons-erreurs.md (surtout leçon 56), docs/passation-
opus.md, docs/prompts-reprise.md. Mémoire projet déjà chargée.

Branche de travail : `moteur-ordre` (vérifie : git branch --show-current ; sinon
git checkout moteur-ordre). État : Temps 1 FAIT (order ≠ id, bit-identique). Ne
PAS re-router l'ordre — c'est fait et prouvé.

Chantier : coder MOTEUR-ORDRE TEMPS 2 (docs/moteur-ordre.md §« Temps 2 »), une
sous-tranche courte à la fois, gatée :
  1) séparer tri-ordre / lookup-id aux 2 sites couplés (chunkfield recuisson
     `ids.sort` + tiles cuisson `layerOrder·2^32+id`) : trier par `order` en
     gardant `id` pour le lookup (permutation d'indices OU order point-fixe) ;
  2) persister `order` (schéma v:2 → v:3, champ optionnel, défaut = id) ;
  3) pression BAKÉE par point à la découpe (rejouer la sim vitesse → largeur
     effective → simulatePressure=false sur les morceaux) — fix déformation ;
  4) morceaux à `order` hérité (parent.order + ε·i, ε ≳ 0,15 pour la profondeur
     D24, OU renormaliser) — fix dé-gommage/réordre ;
  5) réintégrer l'algo de découpe (branche tranche-3f : clip polyligne, bords
     francs, op `split`) avec order hérité + pression bakée.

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
