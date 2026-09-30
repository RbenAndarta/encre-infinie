# Atelier — séance 2 — 29/09 (23:10 →)

> Ordre VALIDÉ par Reda (29/09, 23:00, `docs/plan-v1-testeurs.md` § Atelier) : (1) A28 tap invisible ;
> (2) build de l'atelier refait ; (3) charge A31/A32 + CAUSE de A30 ; (4) A36 + P1 vol à la Google Earth +
> précuisson + P4 bis ; (5) A34 ; (6) A35 rejoué hors pilotage ; (7) P2 rejeu animé.

## Point 0 — 23:10 → 23:30 : A28 lancé, et la CAUSE de A30 trouvée

- **A28** confié à l'implémenteur (arbre principal) : réparer l'ÉCHANTILLONNAGE (échantillon de plateau dont le
  poids s'annule quand les points naturels le couvrent, pression rendue à 2 points), neutre au bit sur les traits
  denses ; nouveau banc du RUBAN VIF frame par frame (11 brosses × 3 vitesses × 3 formes), dont la contre-preuve
  exigée est que le premier jet refusé le fasse rougir.
- **A30 — cause établie** (Reda : « pourquoi c'est arrivé ? est-ce la puissance de mon Mac ? ») :
  - *Journal unifié de macOS, séance 1* : à 21:18:37, « Google Chrome Helper (GPU) has created 8192 IOSurfaces out
    of a limit of 16384 », 12 288 à 21:18:41 (« possible leak? »), puis dès 21:18:45 « IOSurface creation failed
    … likely per client IOSurface limit of 16384 reached », toutes les 3-4 s.
  - *Reproduction fidèle* (build de HEAD servi à part, Chrome VISIBLE, document de 20:09 + renvoi des 21 065 traits
    de la passe peintre par l'API) : contexte perdu à la seconde où l'app a créé **16 288 textures WebGL** (aucune
    détruite) ; restauré, re-téléversé, re-perdu ~8 s plus tard — six fois : le cycle de la séance 1.
  - *Micro-test de plateforme, hors app* : 20 000 textures WebGL2 envoyées depuis des canvas 2×2 → perte après
    ~16 500 ; les mêmes depuis des octets bruts → aucune perte. Chrome/macOS adosse chaque texture issue d'un
    CANVAS à une IOSurface, limitée à 16 384 par processus.
  - *Dans l'app* : `textureFor(color)` crée un canvas 2×2 + une texture PAR COULEUR DISTINCTE, en cache à vie. La
    passe peintre = une couleur par trait (40 641 couleurs / 41 457 traits). Mêmes risques en usage ordinaire :
    dynamique de couleur (une couleur par trait) et couleur à la pression du ruban vif (une texture par frame).
  - **Réponse à Reda : ce n'est pas la puissance du Mac** — c'est une limite FIXE de macOS (la même sur un Mac
    Studio), et c'est l'app qui la franchissait. Cure : une couleur n'est plus une texture (teinte sur une texture
    blanche unique) → confiée à un second implémenteur, dans un worktree isolé, avec un banc « peinture dense » au
    vrai GPU (témoin HEAD rouge exigé).
  - Au passage : 47 000 puis 188 000 tampons GPU créés et jamais détruits par l'app (un `MeshSimple` par lot de
    couleur dans la cuisson des tuiles, repris seulement par le GC de Pixi après 60 s) → tranche de charge A31 ; et
    après une restauration, « useProgram: program not valid » + `TypeError … 'location'` → à instruire.
  - Fausse alerte éliminée d'abord : ma première « perte » à 1 s venait du canvas de TEST de Pixi
    (`isWebGLSupported` fait `loseContext()` sur le sien) — l'écouteur ne doit viser que le canvas de l'app.
- Outils (scratchpad de la session, hors dépôt) : `repro-a30.mjs` (compteurs WebGL, pertes, RSS du GPU,
  `ENVOI=1` rejoue la passe peintre), `micro-iosurface.mjs`.

## Point 1 — 30/09, 00:00 → 02:10 : Reda donne le lead (mandat autonome), la carte complète, trois tranches livrées

- **Mandat** (Reda, 00:15 → 01:10) : « déroule tout sans moi, jusqu'à plus de bug », « prends le lead, finalise-moi cette
  application », « la puissance de Procreate avec du vectoriel en zoom infini », « ajoute tout, sauf l'Animation et la
  3D » ; peinture réaliste à vitesse de main ; UI/UX au plus près de Procreate ; pot de peinture (geste Procreate), outil
  dégradé, brosses à importer et créer, bord doux et opacité à la pression. Écrit dans `mandat-autonome.md` ; `/goal`
  lancé sur la « Définition de la V1 » (7 critères) de `feuille-de-route-finalisation.md`.
- **Outillage** : push GitHub à chaque commit (hook post-commit, journal `.git/push-auto.log` — la sauvegarde s'était
  arrêtée le 02/08, 306 commits) ; compaction à 400 000 tokens + hook de reprise après compaction ; worktrees d'agents
  tirés de HEAD (`worktree.baseRef: head`) ; effort xhigh ; le pilote de l'atelier dessine à la CINÉMATIQUE D'UNE MAIN
  (profil en cloche, ralenti dans les courbes, stylet 240 Hz, 900-2 200 px/s).
- **La carte** : comparatif Procreate refait au code (5 zones), relevé EXHAUSTIF des 113 pages du manuel (~870 fonctions :
  technique, usage, effet des réglages, visuel), 4 études UI/UX page par page (captures Procreate contre Encre), 71 écarts
  hors plan (`ecarts-v1.md`), specs du moteur de brosses (voie D : couverture analytique par cellules disjointes ; voie H :
  lecteurs de fond ; arbitrage : spike GPU D0′ d'abord, pas de fenêtre d'ordre dans les shaders) et du pot de peinture +
  outil dégradé (frontière sous l'encre, objet « aplat » à peinture unie ou dégradée).
- **Livré, gardé, poussé** : A30 (32b94b2, la cause et la cure), interface P0 (5952c4c), A34 (00e1ac6).
- **En cours à 02:10** : A28 (3e jet option b, filet de gomme demandé par la garde : un tap fini ne doit pas être avalé en
  entier par la gomme ; « Simplifier » ne doit plus l'effacer), A31 (cuisson des tuiles en une passe), D0′ (spike GPU du
  trait doux), bout gomme de la Wacom (P0).
