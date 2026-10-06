REPRISE après ta limite (07:44). J'ai VÉRIFIÉ T1a, que j'ai sauvée à ta place en d1d194c sur t1-prose-wip.
- Diff relu.
- Garde PASSE : 0 bloquant.
- Captures : très bon, ça ressemble enfin à Procreate.
- NR : identique à la base partout où les deux côtés sont joués.

Avant de committer T1a sur vague10-theme, il reste 5 corrections. Fais-les dans le même worktree (`.claude/worktrees/codex-t1`, branche `t1-prose-wip`), en UN commit « T1a : corrections de vérification », poussé.

1. **banc-ui-p0b, cas 4d** : KO sur T1a dans ta requalification (47 OK / 1 KO, `logs/a2-ui-p0b-qualifie.log:56`). Ce n'est PAS une régression du produit, je l'ai sondé sur a2-dist. À 160 %, la sous-page Gestes tient exactement : vue 698/698, et le dernier bouton `#pref-gestes-usine` finit à 805 = bas de la vue. La prémisse « décor débordant » est donc fausse sur T1a.
   - Donne au cas un décor qui déborde VRAIMENT des deux côtés : par exemple, réduire la hauteur de la fenêtre pour ce seul cas, ou prendre la sous-page la plus longue.
   - Garde l'assertion telle quelle.
   - Attendu : OK sur e688d89 ET sur T1a.
2. **Garde, À CORRIGER** : supprime les replis morts sur les anciens sélecteurs `data-main-choix`, `data-barre-choix` et `data-qs-choix`, aux endroits suivants :
   - `bancs/prefs-pilote.mjs:38` et `:46` ;
   - `bancs/banc-deux-barres.mjs:211` ;
   - `bancs/banc-qs-modificateurs.mjs:1398` et `:1406`.
   Un interrupteur absent doit faire échouer net le banc, avec « interrupteur absent ».
3. **Texte du conflit de gestes** (`prefs.ts`, `majGestes`) : « Vider : toucher/frotter (3 doigts) » ne se lit plus comme une ALERTE. Règle de Reda : jamais d'état sans indicateur. Écris par exemple « ⚠ Vider : toucher et frotter à 3 doigts », dans la couleur d'alerte existante, avec le remède dans la ⓘ.
4. **Alignement** (capture accueil 1320×840) :
   - Les interrupteurs suivis d'une ⓘ (Barre classique, Brosses expérimentales) sont décalés vers la gauche par rapport à « Interface pour gaucher ».
   - Les chevrons › ne tombent pas tous à la même abscisse (« Sombre › » contre les autres).
   - Réserve une colonne fixe pour la ⓘ (ou place-la avant le contrôle) : tous les interrupteurs et tous les chevrons doivent finir sur le même bord droit. Vérifie-le par une mesure dans banc:prose (bords droits égaux à 1 px près), pas seulement à l'œil.
5. **NR incomplète côté T1a** : `gestes`, `gomme-echelle` et `harmonie` n'ont pas de résultat a2. Rejoue-les sur le code corrigé, avec p0b, prose et panneaux, et compare-les à la base.

Puis mets `17-T1A-LIVRE.md` au propre : version finale, chiffres définitifs, plus « EN COURS ». Committe et pousse.

**Et ARRÊTE-TOI là : fin de ton tour.** Ne commence PAS T1b. Je vérifie tes corrections, je reporte T1a sur vague10-theme et je la fais juger par Reda. Ensuite je t'envoie le feu vert T1b, dans un message séparé.

## Cadre (Reda m'a demandé de te cadrer)

- **Une tranche par tour**, puis fin de tour avec un compte rendu court : ce qui est fait, chiffres base → patch, contre-preuves, ce qui reste. Pas de tranche suivante sans mon feu vert.
- **Périmètre strict** : uniquement les 5 points ci-dessus. Tout ce que tu remarques d'autre va dans une section « Vu, non traité » du compte rendu : vocabulaire (c'est T3+T5), onglets du Hub, autres panneaux. Aucune correction hors liste.
- **Jamais** :
  - l'arbre principal ;
  - `vague10-theme` / `main` ;
  - les ports 5173, 4180, 7331.
  Headless seulement, kills par PID.
- **Aucune assertion affaiblie.** Si un banc te gêne, tu me le signales, tu ne l'assouplis pas.
- **En cas de doute de goût** (alignement, couleur, libellé), prends ce que fait Procreate et note-le.

**BUDGET.** Ta limite de 5 h est partie en 40 minutes ce matin, surtout à cause des sous-agents parallèles.
- Pas plus d'UN sous-agent à la fois, et seulement pour la relecture adverse.
- Joue les bancs en séquence plutôt qu'en parallèle.
- Si tu approches de la limite : commit « EN COURS : … reste … », push, arrêt propre.
