# Protocole de modification — zéro régression en aval

> Créé le 2026-07-19 après le gate 3C : 9 problèmes attrapés APRÈS coup par
> la relecture adverse, dont 2 régressions de l'auteur. Objectif : que ces
> classes d'erreurs soient tuées AVANT le commit, pas après. Ce protocole
> est OBLIGATOIRE pour tout diff touchant `src/`. Le 100 % n'existe pas ;
> ce qui s'en approche, c'est une boucle courte : petit diff → checklist →
> garde AVANT commit → banc → commit → gate Reda.

## 1. L'ordre des opérations (non négociable)

1. **Diff petit et mono-sujet.** Un correctif = un commit. Jamais « tant
   qu'on y est ». Les 2 régressions du 3C sont nées dans des commits qui
   corrigeaient AUTRE chose.
2. **Auto-checklist (§2) sur le diff**, ligne par ligne, avant même de
   builder.
3. **Garde du chemin chaud AVANT le commit, en bloquant** — pas en
   arrière-plan pendant qu'on committe. Prompt-type au §4. Verdict « RAS »
   exigé ; chaque violation se vérifie dans le code (jamais acceptée ni
   rejetée sur parole).
4. **Banc de mesure** (§5) : les scénarios touchés par le diff, au pixel.
5. Commit (français), leçons mises à jour SI erreur nouvelle.
6. Gate Reda. Jamais d'étape suivante sans feu vert.

## 2. Auto-checklist — les 6 classes qui ont réellement mordu ici

Pour CHAQUE ligne ajoutée, se poser ces questions. Chacune a déjà coûté
une session de débogage (numéros = leçons de `docs/lecons-erreurs.md`).

- **Unités (n°50)** : toute comparaison/affectation entre deux nombres —
  sont-ils dans la MÊME unité, mesurés par rapport au MÊME référentiel ?
  Pièges connus : `detail` d'un trait (relatif à son drawZoom) vs
  `tessDetail` d'un chunk (relatif à l'échelle de cellule, arrondie en
  puissance de 2) ; px écran vs px monde vs px de dessin ; profondeur
  avant/après viewport transform (n°42).
- **État transitoire (n°49)** : tout nouveau drapeau porté par un trait ou
  un calque (`dragging`, `queued`, `deleted`…) — lister EXHAUSTIVEMENT les
  branches qui décident d'un montage/démontage/cuisson et vérifier que
  CHACUNE l'honore : refreshVisible (les DEUX branches, dense comprise),
  processMountQueue, la purge de `mounted`, compose, tuiles, vignettes.
  Et : qui remet ce drapeau à faux sur CHAQUE chemin de sortie (pointerup,
  pointercancel, Échap, Suppr, ⌘Z, changement d'outil, suppression) ?
- **TDZ (n°11, 3 récidives)** : toute variable ajoutée à `clearSelection`
  ou à un callback de `tools.install` — est-elle déclarée AVANT l'appel à
  `tools.install` dans main.ts ? Le typecheck ne le voit PAS ; seul le
  navigateur le dit. Dans le doute : déclarer en tête de module.
- **Boucle de travail de fond (n°33, n°50)** : ce diff peut-il faire
  qu'une recuisson/cuisson se ré-arme elle-même (directement ou par l'effet
  de bord d'un append/remove) ? Test mental : après convergence, UN trait
  de plus → le système se stabilise-t-il ou repart-il ? Un livelock est
  MASQUÉ par le budget de temps : aucune frame perdue, invisible aux bancs.
- **Fondu et geste (n°47, n°41)** : le fondu d'apparition est réservé à ce
  qui APPARAÎT. Rien de ce qui se DÉPLACE ou revient d'un undo ne doit
  transiter par un chemin à fade redémarrant. Et toute mesure post-fondu
  attend des millisecondes RÉELLES (le fade court sur performance.now).
- **Vérité document vs état de rendu (n°48, n°43)** : « vide », « visible »,
  « présent » se prouvent sur le DOCUMENT (strokes[], compteur d'encre),
  jamais sur une structure de rendu (chunks, meshes, cache). Un seuil de
  qualité doit être ATTEIGNABLE dans le domaine réel des entrées.

## 3. Cartographie des zones minées (où redoubler)

- `src/chunkfield.ts` — routage/recuisson : ordre par id, unités
  trait/cellule, plages contiguës, jamais d'annulation par effet de bord.
  TOUT diff ici passe par la garde avec question explicite « boucle ? ».
- `src/main.ts` (haut du fichier) — ordre d'initialisation : le couloir
  `tools.install → clearSelection` est un piège à TDZ récurrent.
- `src/layers.ts` compose() — l'ordre bas→haut fait foi, le blendMode de la
  racine d'une passe est ignoré (n°38), textures redimensionnables
  `dynamic: true` (n°39), toute règle testée dans CHAQUE mode : direct,
  composite, legacy, farMode (n°27).
- Vignettes — dépendantes de la caméra et de la résidence des chunks par
  construction (limite consignée, backlog Codex) : ne jamais leur faire
  affirmer un état ; dans le doute, garder la dernière bonne.

## 4. Prompt-type de la garde (à adapter, pas à raccourcir)

> Relis UNIQUEMENT le diff non committé (`git diff -- src/`). Contexte :
> [résumé du changement en 3 lignes]. Pour chaque état transitoire
> ajouté/modifié : liste les branches qui montent/démontent/cuisent et dis
> lesquelles l'honorent. Pour chaque comparaison numérique nouvelle : donne
> l'unité des deux membres. Pour tout travail de fond touché : peut-il se
> ré-armer en boucle (déroule le cycle après convergence + 1 trait) ?
> Vérifie les interdits du chemin pointeur→pixel (allocations, DOM,
> tessellations non budgétées, travail par pointermove). Réponds par une
> liste fichier:ligne argumentée, ou « RAS ».

Règles d'exploitation : la garde tourne en modèle économique (opus) ; si
elle est muette > 10 min, la relancer par message direct ; chaque
violation est VÉRIFIÉE dans le code avant d'être corrigée ; ses faux
positifs se réfutent par citation du code, pas par confiance.

## 5. Banc de mesure minimal par type de diff

Protocole complet : `docs/passation-opus.md` §2 (harnais sans rAF, sondes
dérivées du monde, fondu en temps réel, `?seed=1`).

- Diff outil/geste → le geste au pixel (8 étapes de drag, Échap, Suppr
  pendant geste, undo/redo), en mode normal ET dense (`?seed=8000`,
  dézoom), ET `?legacy=1`.
- Diff compose/blend → multiply + overlay mesurés vs formule, point à
  cheval ×1→×4096 si la boucle de composition a bougé.
- Diff chunks/recuisson → `__encre.perf()` avant/après sur 30 s de dessin
  continu (le chiffre `chunks` ne doit pas dériver), zoom profond après
  lâcher (facettes ?), protocole undo→blanc→redo identique au pixel (n°41).
- Diff vignettes/panneau → les 4 cas : contenu débordant, ⌘Z ×3, caméra
  loin (dernière bonne gardée), zoom profond (intérim, calque reste sale).

## 6. Répartition des rôles (décision Reda 2026-07-19, révisée 2026-07-24)

- **Fable (boucle de session)** : orchestre — cadre la sous-tranche avec Reda,
  dispatch les sous-agents, arbitre leurs retours, gate avec Reda, et committe
  (français). Ne code PAS src/ lui-même (économie de tokens : la boucle repaie
  son contexte à chaque tour). Arbitrages d'architecture + audits ponctuels.
- **Agent `implementeur-canvas` (Opus, alias = dernier Opus)** : écrit le code,
  applique CE protocole, remplit l'auto-checklist §2, typecheck, décrit le banc.
  S'arrête AVANT le commit (séparation auteur ≠ relecteur). `.claude/agents/`.
- **Garde `hot-path-guard` (sous-agent Opus)** : relecture adverse bloquante
  pré-commit du diff non committé.
- **Codex** : second avis indépendant sur les diffs moteur + écriture/
  maintenance de la suite Playwright autonome (jamais Claude in Chrome,
  qu'il ne peut pas piloter).
- **Reda** : le juge de paix — rien ne passe une étape sans son ressenti.

> Historique : jusqu'au 2026-07-24, Opus 4.8 écrivait le code DANS la session et
> Fable ne servait qu'aux arbitrages. Le code passe désormais par le sous-agent
> `implementeur-canvas` pour préserver les tokens Fable, la boucle restant sur
> Fable pour l'orchestration et les gates.
