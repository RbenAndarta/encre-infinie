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

Constat : **la boucle de session repaie son contexte à CHAQUE tour** (CLAUDE.md
+ mémoire + historique qui grossit). Donc le modèle de la BOUCLE est ce qui
coûte le plus. Les sous-agents, eux, ont un contexte frais et jetable. D'où deux
modes ; les alias `opus`/`fable` résolvent toujours vers le dernier modèle de
leur famille (rien à changer quand une version sort).

### MODE A — Opus en boucle, Fable consultant (RECOMMANDÉ, éco Fable maximale)

Le vrai zéro-Fable. La session tourne sur **Opus** ; il code en direct (il EST
déjà Opus, inutile de déléguer le code). Fable n'est **convoqué qu'à la demande**
sur une vraie décision d'archi — facturé seulement sur le brief, pas sur tout
l'historique.

- **Opus (boucle)** : cadre la sous-tranche avec Reda, code en appliquant
  `docs/protocole-modif.md` (auto-checklist §2, zones minées, typecheck),
  décrit/fait jouer le banc, gate avec Reda, committe (français, `moteur-ordre`).
- **`fable-arbitre` (sous-agent Fable)** : convoqué UNIQUEMENT sur un arbitrage
  d'architecture (choix d'algo/structure/séquencement). Reçoit une question
  CADRÉE + options + contexte, rend UN verdict. Ne code pas, ne gate pas.
- **`hot-path-guard` (sous-agent Opus)** : relecture adverse BLOQUANTE du diff
  non committé (séparation auteur ≠ relecteur préservée même si Opus code ET
  committe). Verdict « RAS » exigé.
- **Reda** : juge de paix — test manuel, « c'est bon ».
- *Option* : pour garder la boucle Opus légère sur une longue session, elle peut
  déléguer un gros diff à `implementeur-canvas` (Opus) — mais ce n'est pas requis.

⚠️ Compromis assumé : un Fable convoqué raisonne depuis le brief, PAS depuis la
session vécue (ce « vécu » est précisément le contexte qu'on refuse de payer).
Idéal pour l'arbitrage cadré ; ne pas lui demander de « se souvenir » du fil.

### MODE B — Fable en boucle, Opus code (alternative)

Fable orchestre et délègue TOUT le code à `implementeur-canvas` (Opus), fait
relire par `hot-path-guard`, gate avec Reda, committe. Fable paie son contexte à
chaque tour → à choisir seulement si Reda veut Fable « aux commandes » en continu.
Répartition détaillée : `docs/protocole-modif.md` §6.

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
opus.md, docs/prompts-reprise.md (dont la section « Modèle & délégation »).
Mémoire projet déjà chargée.

Modèle : détecte ton mode (cf. « Modèle & délégation »).
- Si tu tournes sur OPUS (MODE A, recommandé) : tu CODES en direct en appliquant
  docs/protocole-modif.md ; convoque le sous-agent `fable-arbitre` UNIQUEMENT sur
  une vraie décision d'archi ; fais relire chaque diff par `hot-path-guard`
  (Opus) AVANT commit ; committe toi-même après mon feu vert.
- Si tu tournes sur FABLE (MODE B) : tu ORCHESTRES, tu ne codes pas — délègue
  chaque diff à `implementeur-canvas` (Opus), fais relire par `hot-path-guard`,
  committe après mon feu vert.

Branche de travail : `moteur-ordre` (vérifie : git branch --show-current ; sinon
git checkout moteur-ordre). État : Temps 1 FAIT (order ≠ id, bit-identique). Ne
PAS re-router l'ordre — c'est fait et prouvé.

Chantier : MOTEUR-ORDRE TEMPS 2 (docs/moteur-ordre.md §« Temps 2 »), une
sous-tranche courte à la fois, gatée :
  1) FAIT (2026-07-25) — tri-ordre / lookup-id séparés aux 2 sites couplés :
     nouveau `src/order.ts` (contrat point-fixe d'`order`, tri par comparateur
     pour la recuisson, tri par base pour les tuiles, repli compté). Preuve de
     non-régression DANS le code : `__encre.orderSort()`. Banc + garde OK ;
  2) FAIT (2026-07-25) — `order` persisté (v:3, champ optionnel, défaut = id
     ENREGISTRÉ), compteur de document `nextOrder` (les ids se compactent au
     chargement, PAS les ordres → un trait neuf doit se poser DESSUS, pas au
     milieu), tri de `persist.init()` par `order` (3e site couplé) ;
  3) FAIT (2026-07-25) — RAYON baké par point (`bakeRadius` + drapeau
     `bakedRadius` : le chemin baké ne rappelle plus perfect-freehand du tout).
     Le plan disait « pression » : insuffisant, écrit puis rejeté — la largeur
     dépend AUSSI des fuseaux d'extrémité et du streamline (leçon n°59) ;
  4) FAIT (2026-07-25) — morceaux à `order` hérité (`allocateSplitOrders` :
     le 1er garde l'ordre du parent, les suivants sur la moitié de l'espace
     libre) + primitive `splitStroke` + op d'historique `split`. Dé-gommage
     réglé, prouvé au pixel avec contre-preuve. Défaut restant, pour le 5) :
     COUTURE plus claire aux jonctions d'un SURLIGNEUR (embout plat → le
     disque du point de coupure disparaît) ;
  5) FAIT (2026-07-25) — découpe au lasso : clip de la polyligne BAKÉE, ordre
     PARTAGÉ par les morceaux (leçon n°61), embouts de coupure, garde
     anti-redécoupe, relâché ramené de 3,5 s à 10,4 ms sur 100 000 traits.
     Découpe prouvée INVISIBLE (0 colonne différente sur 445).
     TEMPS 2 COMPLET → **en attente du test manuel de Reda** (gate-etape),
     rien n'est mergé sur `main`. Trois points à lui faire juger, listés en
     fin du §5 de docs/moteur-ordre.md. Clipper2 reste le candidat pour la
     sélection booléenne (Add/Remove/Invert), pas nécessaire à cette tranche.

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
