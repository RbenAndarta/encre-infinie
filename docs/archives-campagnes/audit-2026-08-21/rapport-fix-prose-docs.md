# RAPPORT v4 — tranche « prose & docs »
*(v2 = réponse au verdict BLOQUANT de la garde de prose ; v3 = le hunk n°5
autorisé par le lead ; v4 = les six changements du delta, dont trois résolus
autrement et argumentés. Lire le § 0 ter, puis 0 bis, puis 0.)*

Base : **`e72686d`** — la branche `vague10-theme` a avancé d'un commit pendant
cette v2 (« Chemin chaud — la boucle de layout lit la pose UNE fois »). Ce
commit ne touche ni `docs/` ni `src/main.ts` (`git diff --stat 1f19740 e72686d
-- docs/ src/main.ts` → vide), donc le patch est identique sur les deux bases et
`git apply --check` passe sur l'arbre courant. **Il touche en revanche
`src/camera.ts` (+6)** : c'est pourquoi le § 5.2 ne cite plus de numéro de ligne
pour `buteeEffective` (il est passé de 683 à 689) et nomme le getter à la place.
Worktree : `/tmp/wt-fix-prose-docs`, recréé détaché sur `e72686d`, retiré après
le gel.
Patch gelé : `fix-prose-docs.patch` (**v4**, SHA-256 `94f11c5b…`, empreintes
complètes dans `fix-prose-docs.SHAS.txt` — ce dernier porte l'empreinte du
rapport telle qu'elle était au gel ; la seule ligne modifiée après est celle que
vous lisez).
`git apply --check` rejoué OK sur le dépôt principal ; dépôt principal propre.
**Aucun commit, aucun merge.**

## 0 ter. LA v4 — LES SIX CHANGEMENTS DEMANDÉS, DONT TROIS RÉSOLUS AUTREMENT

⚠️ **À lire d'abord, c'est le seul point de désaccord technique de la tranche.**
Les trois « références fausses » (1, 2, 3) **ne sont fausses que dans un
référentiel** : la garde a lu l'arbre NU (`e72686d` sans ce patch), moi l'arbre
PATCHÉ. Mon hunk `M` insère 7 lignes en tête de `main.ts`, donc :

| symbole | arbre NU (ce que la garde a lu) | arbre APRÈS ce patch (ce que Reda lira une fois committé) |
|---|---|---|
| `const RATIO_MAX = 1e11` | 4584 | 4591 |
| `camera.plafondZoom = RATIO_MAX * maxDrawZoomDoc` | 4624 | 4631 |
| « `MAX_ZOOM` … domine dès ×10^4 » | 4547-4548 | 4554-4555 |

Les deux jeux sont exacts, chacun chez lui — **et poser l'un OU l'autre garantit
une phrase fausse à un moment** : les valeurs de la garde deviennent fausses au
commit, les miennes le sont pendant la revue. J'ai donc **retiré les trois
numéros** et cité les symboles, qui ne dépendent d'aucun référentiel :

- `RATIO_MAX = 1e11` → « `const RATIO_MAX` dans `src/main.ts` »
- l'application → « appliqué par sa fonction `majPlafondZoom()` » — vérifié :
  `function majPlafondZoom(): void { camera.plafondZoom = RATIO_MAX * maxDrawZoomDoc }`,
  dont le commentaire dit « Appelé à chaque trait créé (O(1)) et à chaque
  chargement/remplacement »
- la domination à ×10^4 → « comme le dit le commentaire d'en-tête de `RATIO_MAX`
  lui-même » — vérifié : le bloc `/** … */` qui précède `const RATIO_MAX` court
  de 4534 à 4583 sur l'arbre nu, et l'affirmation est dedans (4547-4548)

C'est la même parade que pour `buteeEffective` en v3, poussée d'un cran (symbole
SEUL au lieu de symbole + numéro), et elle éteint la classe entière : plus aucun
numéro de `src/main.ts` n'est introduit par ce patch (`grep -n 'src/main.ts:'`
sur le dossier patché ne rend qu'une ligne, préexistante, sur `eraseAt`).

**Les trois autres changements sont appliqués littéralement** : (4) « plus 3
commits depuis : `7754f3a` (prompt de reprise), `1f19740` (archives des
campagnes) et `e72686d` (chemin chaud, 21 août) » — `git rev-list --count
e0fec4b..e72686d` → **3** ; (5) `git merge-base --is-ancestor` ; (6) « **Source
du tableau des trois enveloppes ci-dessus** : `docs/zoom-profond.md:221-230` ».

**Les deux refs fausses de mon rapport sont corrigées** : la composition
`butée = min(…)` est à `main.ts:4552` (et non 4559 — c'était encore le décalage
de 7) ; « une comparaison par trait créé » est à `:4587-4588`, et la mise à jour
réelle de `maxDrawZoomDoc` est à `:14622` (`maxDrawZoomDoc = drawZoom`). Les
numéros de cette section-ci sont ceux de **l'arbre NU**, dit une fois pour
toutes.

## 0 bis. CE QUE LA v3 AJOUTE À LA v2 (un seul hunk, sur GO du lead)

Le **cinquième passage faux** signalé en v2 est corrigé : le § 5.2 affirmait
« La butée n'inscrit d'ailleurs **aucune constante en dur** : elle lit une
fonction ». Diagnostic vérifié : cette phrase décrivait la **recommandation**
d'origine (`docs/zoom-profond.md:230-232`, « je recommande fortement que le
clamp n'inscrive aucune constante mais lise une fonction ») et non le code
livré. Le remplacement dit que la recommandation n'est suivie qu'à moitié.

| phrase neuve (v3) | vérification |
|---|---|
| « que le clamp n'inscrive aucune constante mais lise une fonction : la phase 1 la fait alors reculer toute seule » (`docs/zoom-profond.md:230-232`) | citation vérifiée à l'`awk` numéroté sur ces trois lignes exactement |
| « le terme de RATIO se dérive de l'encre du document (`RATIO_MAX × maxDrawZoom`) » | `src/main.ts:4559` (la composition), `:4631` (`camera.plafondZoom = RATIO_MAX * maxDrawZoomDoc`) |
| « le `maxDrawZoom` est tenu à jour à chaque trait créé » | `src/main.ts:4595` : « la seule grandeur dont la butée a besoin, et elle coûte une comparaison par trait créé » |
| « la borne `MAX_ZOOM = 1e15` (`const MAX_ZOOM`, `src/camera.ts:66`) est, elle, EN DUR » | `grep -n '^const MAX_ZOOM = 1e15' src/camera.ts` → **66 sur `e72686d`** (rejoué sur l'arbre courant comme demandé : le +6 de `e72686d` tombe vers la ligne 615, il ne décale pas cette ligne). Le SYMBOLE est cité à côté du numéro, parade de la v2 |
| « c'est elle qui domine dès que l'encre dépasse ×10^4 » | `src/main.ts:4554` |
| « Le dossier a longtemps écrit l'inverse … la phrase décrivait la RECOMMANDATION, pas le code livré. Corrigé le 2026-08-21. » | c'est le diagnostic ci-dessus, et il est daté pour que la prochaine relecture sache de quelle version elle parle (leçon n°116) |

La ligne « Source : `docs/zoom-profond.md:221-230` » qui suivait est **conservée
intacte** : elle source le tableau des trois enveloppes, pas la phrase corrigée.

## 0. CE QUE LA v2 CHANGE PAR RAPPORT À LA v1 (lecture DELTA)

| verdict | ce que j'ai fait |
|---|---|
| **A** — « aucune mesure dédiée » faux (le cas `M` mesure bien le coût) | la phrase est remplacée par la formulation robuste demandée : *couverture en COÛT par le cas `M` de `bancs/banc-zoom-profond.mjs` — la marge est achetée pour rien, et c'est le point ; en revanche **aucune mesure ne DÉPARTAGE 8 de 16 à ce jour** : le balayage ne sépare que 4 de 8*. Elle reste vraie si le cas passe de la géométrie à l'étendue |
| **B** — un chiffre de marge sans sa référence (n°119) | les deux marges portent désormais leur référence : **×3,2 sur le plancher théorique 5**, **×2 sur le premier dyadique qui le franchit, 8** |
| **C** — trois passages périmés + la butée à contextualiser | quatre passages traités : `:307` (T3 « en chantier » → committée), `:535` (« reste ~10^12 » → « était alors »), le bullet de la butée du § 5.2 (contextualisé, PAS effacé), et le paragraphe « en chantier dans la campagne en cours » (→ committée `e0fec4b`, instruments corrigés avant, `9a77d30`), suivi d'un encadré chiffré « ce que T3 a déplacé / n'a pas touché » |
| **1** — l'incise « plume » | ajoutée au § 2.5, sourcée `bancs/banc-boucle-ronde.mjs:229` |
| **2** — « seconde question neuve » + situer la tranche | titre du § 2.5 changé ; deux lignes situent `d3f1064` dans la campagne ZOOM∞, non couverte par le § 3 |
| **3** — ligne `maj` du tableau de bord | réécrite au 21 août avec la campagne ZOOM∞ et ses comptes vérifiés |
| **4** — deux erreurs de mon rapport v1 | corrigées au § 2 ci-dessous, avec l'aveu de la preuve sous-dimensionnée |

⚠️ **Un dépassement de plus, signalé et non corrigé** : en écrivant le bullet de
la butée j'ai dû lire `main.ts:4544-4560` — la butée réelle est
`min(RATIO_MAX × maxDrawZoom, MAX_ZOOM)` et **`MAX_ZOOM = 1e15` est bien une
constante en dur qui DOMINE dès que l'encre dépasse ×10^4**. Or le dossier
affirme trois lignes plus bas : « La butée n'inscrit d'ailleurs **aucune
constante en dur** : elle lit une fonction ». C'est un **cinquième passage faux**,
hors des quatre nommés. Je ne l'ai pas touché (protocole § 1 : signaler, pas
corriger dans le diff d'un autre sujet) — mais mon ajout le contredit désormais
à trois lignes d'écart, donc il faut trancher. Remplacement suggéré, vérifié :
« La butée ne fige pas le zoom absolu : son terme de RATIO se dérive de l'encre
du document — mais la borne `MAX_ZOOM = 1e15` (`src/camera.ts:66`), elle, est en
dur, et c'est elle qui domine dès que l'encre dépasse ×10^4
(`src/main.ts:4552-4559`). »

## 1. Résumé du diff (v2)

| fichier | lignes | ce que ça fait |
|---|---|---|
| `docs/dossier-de-gate-global.md` | +114 / −13 (v4) | § 2.5 neuf (la boucle ronde, `?pression=v1`) ; SHA du § 5.1 corrigé en `146b1a3` ; quatre passages « T3 en chantier / ~10^12 » remis à l'état post-T3, dont le § 5.2 (butée contextualisée + encadré chiffré) ; **v3** : la phrase « aucune constante en dur » remplacée par ce que le code fait vraiment |
| `docs/tableau-de-bord.html` | 3 lignes réécrites | ligne `maj`, compteur du zoom, carte « ZOOM PROFOND phase 1 » |
| `src/main.ts` | +11 / −4, **100 % à l'intérieur d'un bloc `/** … */`** | le commentaire de `LOUPE_FENETRE_M = 16` : plancher THÉORIQUE M > 5 et sa dérivation, les deux marges avec leur référence, couverture en coût par le cas `M`, aucun départage 8/16 |

Aucune ligne exécutable touchée (le diff `src/` est intégralement du texte de
commentaire ; aucune ligne ajoutée ne contient `*/`).

## 2. LA CONDITION DE LA TRANCHE — chaque phrase neuve et sa vérification

### § 2.5 du dossier de gate (phrases neuves)

| phrase neuve | vérification faite |
|---|---|
| « tranche committée `d3f1064` » | `git merge-base --is-ancestor d3f1064 1f19740` → vrai ; `git log -1 d3f1064` = « La boucle ronde — la plume rend enfin SA largeur… » |
| « elle y manquait alors que le commit l'y annonçait » | `grep -rn "pression=v1\|boucle ronde\|PAS_REFERENCE\|d3f1064" docs/*.md` → **zéro occurrence** sur 1f19740 ; le message de `d3f1064` dit « les trois issues sont posées au dossier » |
| « la pression simulée était normalisée par la taille de brosse… saturait » | `src/tessellate.ts:343-346` (« La ligne d'avant divisait par la TAILLE DE BROSSE… sur les petites elle SATURAIT : dès que le pas dépasse la taille, `sp` vaut 1, donc `rp` vaut 0 ») |
| « la plume rendait **41 %**… le pinceau **31 %** » | `src/tessellate.ts:349-351`, verbatim. Même chiffre 41 % au message de `d3f1064` |
| « la normalisation est désormais une constante, `PAS_REFERENCE = 34` px écran » | `src/tessellate.ts:386` (`const PAS_REFERENCE = 34`) ; unité px écran au tracé : `src/tessellate.ts:368-373` ; le dénominateur : `src/tessellate.ts:428` |
| l'invariant cité en italique | `src/tessellate.ts:355-358`, cité mot pour mot |
| « un trait rangé garde ses points bruts, pas son rayon : la récurrence est rejouée à chaque re-tessellage (LOD, cuisson, rechargement) » | `src/tessellate.ts:378-382` (« `addStroke` range les points bruts `(x, y, pression)`, pas un rayon… au prochain re-tessellage (LOD, cuisson d'un chunk, rechargement) ») |
| « **+131 % à la plume, +212 % au pinceau, +26 % au surligneur** » | `src/tessellate.ts:396-397`, verbatim ; les deux premiers sont aussi au message de `d3f1064` (« +131 %/+212 % mesurés ») — c'est pourquoi la phrase dit « les DEUX PREMIERS chiffres sont aussi au message », le +26 % n'y est pas |
| « seuls les morceaux DÉCOUPÉS y échappent : rayon déjà baké (`bakedRadius`) » | `src/tessellate.ts:384` (« Seuls les morceaux DÉCOUPÉS y échappent, parce qu'ils portent `bakedRadius` ») |
| « la porte `?pression=v1` rétablit l'ancienne normalisation par `size` » | `src/tessellate.ts:417-424` (lecture du drapeau) et `:428` (`distance / (PRESSION_V1 ? size : PAS_REFERENCE)`) |
| « le drapeau est lu UNE fois au chargement » | `src/tessellate.ts:407-408` (« un drapeau de query lu UNE fois au chargement du module ») + l'IIFE `:417-424` |
| « instrument de gate, à retirer une fois que tu auras tranché » | `src/tessellate.ts:389-390` (« INSTRUMENT DE GATE, À RETIRER APRÈS L'ARBITRAGE DE REDA ») |
| les trois issues (a)/(b)/(c) | `src/tessellate.ts:403-405`, reformulées sans rien ajouter ; « baker le rayon AU POSÉ… dans `main.ts`, hors périmètre » = `src/tessellate.ts:398-399` |
| « `PAS_REFERENCE` est lié par son invariant, pas par sa valeur » | réserve nommée telle quelle au message de `d3f1064` (« PAS_REFERENCE lié par l'invariant, pas par sa valeur (arbitrage de ressenti pour Reda) ») |
| « l'invariant impose seulement qu'il vaille DEUX fois le pas du geste de référence » | `src/tessellate.ts:358-360` (« Le pas de référence est donc DEUX FOIS le pas du geste de référence ») |
| « un O de ~220 px refermé en ~0,4 s, 14 à 17 px par point coalescé, d'où 2 × 17 ≈ 34 » | `src/tessellate.ts:362-366`, verbatim |
| « illustrée sur les quatre brosses historiques (tailles 5, 6, 12, 22) » | `src/tessellate.ts:346-348` ; les quatre `def` correspondantes : `src/tools.ts:168-171` (pen 6, paint 12, tech 5, highlight 22) |
| « le parc en compte seize » | `src/types.ts:17-33` (`BrushKind`, 16 membres) — l'entête de `types.ts:5` dit « LES SEIZE BROSSES » |
| « dont les tailles par défaut descendent à 2 px (le traceur technique) » | `src/tools.ts:179` (`traceur … def: 2`) |

### § 5.1 du dossier (SHA de la lame ⌥)

| phrase neuve | vérification |
|---|---|
| « tranche committée `146b1a3` (Découpe T5) » | `git log --oneline` → `146b1a3 Découpe T5 — la lame coupe en biais comme le lasso…` ; son message porte les chiffres du paragraphe (427 px détruits, pire à 10 px, ~15°, facteur 2,2, « au dossier § 5.1 ») ; le § 1.4 du MÊME dossier attribue déjà T5 à `146b1a3` |
| « `8455a61` … est celui de la gomme destructive » | `git log -1 --format='%h %s' 8455a61` → « Gomme destructive T7 … » |
| date « 2026-08-19 » conservée | `git log -1 --date=short 146b1a3` → 2026-08-19 |

### `docs/tableau-de-bord.html` (2 cellules)

| phrase neuve | vérification |
|---|---|
| « T3 clip-au-visible COMMITTÉE (`e0fec4b`) » | `git log -1 e0fec4b` = « T3 — le clip au visible : l'encre revient à 10^15 » ; ancêtre de HEAD |
| « 0 % → ~50 % d'encre couvrante à 10^11/13/14/15 » | message de `e0fec4b`, verbatim (« l'encre revient : 0 % → ~50 % d'encre couvrante à 10^11/13/14/15 ») |
| « là où ton constat n°23 la voyait disparaître au-delà de ~10^12 » | phrase déjà portée par la ligne 580 du même fichier, inchangée sur ce point |
| « son jalon T2b-2 est gelé à mi-chemin (6 des 12 sites « pioche ») » | `docs/archives-campagnes/ETAT-PAUSE-AUDIT.md:10` (« gèle T2b-2 à sa frontière (jalon ebda2902 = 6/12 sites P) ») et `:19` (« RESTE APRÈS AUDIT : T2b-2 fin (6 sites P…) ») ; « P » = catégorie PIOCHE, définie dans `docs/archives-campagnes/rapport-t2b2-table.md` (table des quatre catégories) |
| « archivé en patch, jamais committé ni mesuré » | `docs/archives-campagnes/t2b2.patch` existe (ajouté par `1f19740`) ; aucun commit T2b-2 dans `git log` de la campagne ; `ETAT-PAUSE-AUDIT.md:19` le range dans le RESTE, avec son test « au bit » encore à faire |
| « COMMITTÉE le 20 août » (ligne 580) | `git log -1 --date=format e0fec4b` → 2026-08-20 02:39 |
| le bloc `PROJET` reste du JS valide | rejoué : `new Function(bloc)` → « PROJET parse OK » (aucun guillemet ASCII introduit ; les guillemets ajoutés sont français) |

### `src/main.ts` — le commentaire de `M = 16` (texte v2)

| phrase neuve | vérification |
|---|---|
| « plancher THÉORIQUE … `M/2 > 1 + 0,5 + 1`, soit **M > 5** » | dérivation reprise mot pour mot de `bancs/banc-zoom-profond.mjs:3647-3649` — relue à l'`awk` numéroté, la v1 citait 3644-3649 et la note de la garde 3647-3650 ; le libellé du cas dit lui aussi « plancher théorique (M > 5) » (`:3660`) |
| « **×3,2 sur le plancher théorique 5** » | 16 / 5 = 3,2 ; le plancher 5 est celui de la dérivation ci-dessus |
| « **×2 sur le premier dyadique qui le franchit, 8** » | 16 / 8 = 2 ; `banc-zoom-profond.mjs:3650` (« Le premier dyadique au-dessus est 8, et 16 est le suivant… un facteur DEUX de marge ») et le libellé `:3659` (« le 16 du code en garde un facteur 2 »). **C'est le bloquant B** : la v1 publiait ~×3 sans dire par rapport à quoi, alors que le banc publie ×2 pour la même constante (leçon n°119 : un chiffre porte sa référence) |
| « Couverture en COÛT par le cas `M` … la marge est achetée pour rien, et c'est le point » | `banc-zoom-profond.mjs:3666` (titre du cas : « le 16 du code est le plus GRAND dont la géométrie reste négligeable ») et `:3667` (son attendu : « M=16 tient ≤ 2× la géométrie de M=4 et ≤ celle de M=32 — la marge de sécurité est achetée pour rien, ce qui est le point »). **C'est le bloquant A** : la v1 disait « aucune mesure dédiée », ce qui est faux |
| « aucune mesure ne DÉPARTAGE 8 de 16 à ce jour » | `M_CANDIDATS = [4, 8, 16, 32]` (`:3581`), mais l'assertion de ce cas ne porte que sur `t16 ≤ max(2·t4, t4+8)` et `t16 ≤ t32` (`:3674-3675`) : **M = 8 n'entre dans aucune comparaison**. Aucune autre section du banc ne les compare (six sections listées par `grep "await jouer("`) |
| « le balayage ne sépare que 4 de 8 » | assertion `:3662-3663` — `M=4 → retessFenetre > 0` ET `M ≥ 8 → 0` |
| ce qui a été RETIRÉ : « SOURCÉE au banc de coût (`banc:zoom-profond`, section du coût) » | il n'existe aucune « section du coût » dans ce banc : ses six sections sont T1 plomberie, oracle phase 1, LE MUR, contre-preuve `?fenetre=0`, LE CLIP ARMÉ, `M` SOURCÉE |

**Robustesse à la réécriture annoncée du cas `M`** (grandeur discriminante →
l'ÉTENDUE tenue) : le texte ne cite aucune assertion ni aucun chiffre du cas. Il
n'affirme que deux choses — le cas couvre le COÛT, et rien ne départage 8 de 16
— qui restent vraies si la grandeur change. Si la réécriture DÉPARTAGE un jour
8 de 16, c'est cette dernière phrase qu'il faudra retirer, et elle est isolée.

### `docs/dossier-de-gate-global.md` — les quatre passages périmés (bloquant C)

| phrase neuve | vérification |
|---|---|
| `:307` « le clip au visible (T3), **committé depuis** (`e0fec4b`, 2026-08-20 — l'encre revient, § 5.2) » | `git log -1 --date e0fec4b` → 2026-08-20 02:39, titre « T3 — le clip au visible : l'encre revient à 10^15 » ; ancêtre de `1f19740` |
| `:545` (base `:485`) « l'enveloppe réelle d'un trait long **était alors** ~10^12 — c'est T3, committée le lendemain de cette campagne (`e0fec4b`), qui l'a repoussée à 10^15 » | la ligne appartient au § 3.3, campagne 20 H datée du **2026-08-19** (entête du §) ; `e0fec4b` est du **2026-08-20** → « le lendemain » ; « repoussée à 10^15 » = titre + mesure du commit |
| § 5.2, butée : « le ×10^11 est un RATIO … `butée = min(RATIO_MAX × maxDrawZoom, MAX_ZOOM)` » | `src/main.ts:4559` écrit cette composition exacte ; `RATIO_MAX = 1e11` `:4591`, appliqué `:4631` ; `MAX_ZOOM = 1e15` `src/camera.ts:66` (stable sur les deux bases) ; composition dans le getter `buteeEffective` du même fichier — **cité sans numéro, volontairement** : `e72686d` l'a déplacé de 683 à 689 pendant cette v2, ce qui est la démonstration en direct du risque. ⚠️ Les numéros de `main.ts` sont ceux du fichier APRÈS ce patch : mon hunk ajoute 7 lignes au-dessus (`RATIO_MAX` est à 4584 sur l'arbre nu). Vérifiés par `grep -n` sur le worktree patché |
| « dès qu'elle dépasse ×10^4, c'est la borne absolue qui domine » | `src/main.ts:4554` (« `MAX_ZOOM = 1e15` reste une borne ABSOLUE, et elle domine le plafond de ratio dès que l'encre est plus profonde que ×10^4 ») |
| « et elle n'a pas bougé » (la butée) | `RATIO_MAX = 1e11` est toujours au code sur `1f19740` (`main.ts:4589`) ; `e0fec4b` ne touche pas cette constante — c'est pourquoi le § 5.2 CONTEXTUALISE au lieu d'effacer |
| « c'est cette limite-là [structurelle], pas la butée, que T3 a repoussée, **dans les termes de son banc** » | l'incise « dans les termes de son banc » est volontaire : le commit dit « structure 10^10 → 10^15 », le tableau du dossier dit « structurelle ~10^11,3 » (constat n°22) — **deux instruments différents**, que je n'ai PAS identifiés l'un à l'autre (leçon n°119) |
| encadré : « encre couvrante 0 % → ~50 % à 10^11/13/14/15, 200/200 colonnes, captures regardées par la garde » | message de `e0fec4b`, verbatim |
| encadré : « pire étendue écran 4,32e17 → 9,61e3 px » | idem, verbatim |
| encadré : « « structure » 10^10 → 10^15 ; « bord » 10^10 → 10^13 (réserve nommée) » | idem, verbatim — **les guillemets autour de « structure » et « bord » sont là parce que ce sont les termes du commit, non redéfinis par moi** |
| encadré : « banc zoom profond : 88 OK · 8 KO classés » | idem, verbatim (leçon n°119 : le chiffre porte son instrument) |
| encadré : « la contre-preuve `?fenetre=0` … retombe à 10^10 » | idem (« gain ATTRIBUÉ au clip : la contre-preuve ?fenetre=0 retombe à 10^10 ») ; le drapeau existe bien : `clipFenetreActif`, `?fenetre=0` — `src/main.ts:1668` après ce patch (1661 sur la base) |
| encadré : « le quantum de pan reste figé au-delà de 10^13 — réserve nommée au commit, du ressort de la phase 2 » | message de `e0fec4b`, § Réserves : « quantum de pan figé au-delà de 10^13 (phase 2) » |
| § 5.2 : « les deux instruments ayant bien été corrigés d'abord, dans un commit séparé et antérieur (`9a77d30`) » | `git log -1 9a77d30` = « Constat n°23, les instruments — la sonde du zoom apprend le terme qui la rendait aveugle : l'ÉTENDUE » ; `git merge-base --is-ancestor 9a77d30 e0fec4b` → vrai |

### § 2.5 — les phrases ajoutées en v2

| phrase neuve | vérification |
|---|---|
| titre « UNE SECONDE QUESTION NEUVE » | le § 2.4 s'intitule « ⚠️ UNE QUESTION NEUVE, ET ELLE PORTE SUR TES DOCUMENTS » ; il n'y a pas d'autre question ouverte au § 2 (les six du § 2.3 sont tranchées) |
| « `d3f1064` appartient à la campagne ZOOM∞, postérieure à la campagne 20 H du § 3.3 » | `git merge-base --is-ancestor 8455a61 d3f1064` → vrai ; `8455a61` est le dernier commit de la 20 H selon l'entête du § 3.3 (« `d08ef8b` → `8455a61`, 25 commits ») ; `docs/archives-campagnes/ETAT-PAUSE-AUDIT.md:3-5` liste `d3f1064` (« boucle ») dans les commits de la campagne ZOOM∞ |
| « non décrite au § 3 » | les deux sous-sections du § 3 sont § 3.2 « campagne de DURCISSEMENT » et § 3.3 « campagne 20 H » ; aucune mention de ZOOM∞ (`grep "ZOOM∞\|ZOOM ∞"` dans le fichier → aucune occurrence hors de mon ajout) |
| « « la plume » désigne le **Stylo** (`pen`, taille 6) … pas la brosse « Plume d'encrage » » | `bancs/banc-boucle-ronde.mjs:229` : `pen: { nom: 'Stylo ✒︎ (« la plume »)', size: 6, … }` ; la brosse `plume` du produit est « Plume d'encrage » (`src/tools.ts:176`). ⚠️ Réserve conservée honnêtement : le constat de Reda cité en tête du banc dit « la plume **et** le stylo ne sont pas bons » (`banc-boucle-ronde.mjs:6`) — c'est le banc, pas moi, qui a identifié « la plume » au `pen`, et c'est ce que ma phrase dit (« comme le nomme le banc qui les a produites ») |
| « `PAS_REFERENCE = 34` px écran (`src/tessellate.ts:386`) » | ligne 386 : `const PAS_REFERENCE = 34` (référence ajoutée en v2) |

### `docs/tableau-de-bord.html` — la ligne `maj` (retouche 3)

| phrase neuve | vérification |
|---|---|
| « 16 commits de `43478c8` … à `e0fec4b` … bornes incluses » | `git rev-list --count 43478c8^..e0fec4b` → **16** (le compte exclusif `43478c8..e0fec4b` vaut 15 : c'est pourquoi la phrase dit « bornes incluses ») |
| « `43478c8` (la clôture de la 20 H) » | `git log --oneline 43478c8 -1` → « Clôture de la campagne 20 H — dossier de gate complété, leçons 120-125, tableau de bord à l'état final ». ⚠️ Ce commit appartient donc à la 20 H : la phrase le nomme comme BORNE, pas comme commit de ZOOM∞ |
| « plus 2 commits de pause-audit et d'archives » | `git rev-list --count e0fec4b..1f19740` → 2 (`7754f3a` prompt de reprise post-/clear, `1f19740` archives) |
| « main toujours intact » | `git worktree list` → la seule branche est `vague10-theme` ; `git status` ahead 79 sur `origin/vague10-theme`, aucun merge vers `main` |
| le bloc `PROJET` reste du JS valide | `new Function(bloc)` rejoué après la v2 → « PROJET parse OK », `maj` relue depuis l'objet |

### Corrections des deux erreurs de mon rapport v1 (retouche 4)

- **La dérivation `M > 5`** est à `bancs/banc-zoom-profond.mjs:3647-3649`, pas
  `:3644-3649` comme l'écrivait la v1 (relue à l'`awk` numéroté : `:3646` porte
  encore « une explication qui tombe juste », `:3650` porte déjà le facteur 2).
  Corrigé ci-dessus.
- **Mon grep « aucune mention de la boucle ronde dans les docs » n'était pas
  récursif** (`docs/*.md` ne descend pas dans `docs/archives-campagnes/` ni les
  autres sous-dossiers). La conclusion tient — rejoué en `grep -rn` sur `docs/`
  entier, seules occurrences hors de mon ajout : les archives de campagne, qui
  ne sont pas le dossier de gate — mais **la preuve publiée était
  sous-dimensionnée**, et c'est exactement le défaut que la leçon n°119 nomme
  (un résultat qui ne dit pas la portée de son instrument).

⚠️ **Convention de numérotation de ce rapport** : les lignes de
`docs/dossier-de-gate-global.md` et de `src/main.ts` citées ci-dessus sont
celles du fichier **APRÈS ce patch**, sauf mention contraire — le § 2.5 pousse
le dossier de 58 lignes (la ligne « enveloppe réelle » est à `:485` sur la base
et à `:545` après le patch ; vérifié au `grep -n` sur le worktree patché) et le
hunk `M` pousse `main.ts` de 7. Les lignes de `tessellate.ts`, `tools.ts`, `types.ts`,
`camera.ts` et des bancs sont inchangées par le patch.

## 3. Auto-checklist des 6 classes (protocole § 2)

1. **Unités (n°50) — la classe la plus exercée par cette v2** : (a) la
   dérivation `M/2 > 1 + 0,5 + 1` a ses trois termes en **écrans**, comme `M`
   (`main.ts:1624` : « `M` = largeur de la fenêtre tessellée, en largeurs
   d'écran »), et elle est recopiée telle quelle du banc. (b) Les deux marges
   (×3,2 et ×2) sont des rapports **sans dimension**, et chacune nomme
   désormais son dénominateur — c'était le bloquant B. (c) Au § 5.2, l'ajout
   sépare explicitement deux grandeurs que le dossier confondait : le
   **RATIO** ×10^11 (`RATIO_MAX`, sans dimension, multiplié par le `drawZoom`
   max du document) et le **zoom ABSOLU** `MAX_ZOOM = 1e15` — c'est
   exactement le piège de la n°50, et le code lui-même porte la trace d'une
   version antérieure qui avait écrit l'une pour l'autre (`main.ts:4556-4559`,
   leçon n°116 citée sur place). (d) Côté § 2.5, `PAS_REFERENCE = 34` est
   annoncé « px écran », conformément à `tessellate.ts:368`. Aucune
   comparaison numérique nouvelle n'est introduite dans du **code**.
2. **État transitoire (n°49)** — sans objet : aucun drapeau, aucun champ, aucune
   branche de montage/démontage/cuisson n'est ajouté ni modifié. Le diff `src/`
   est intégralement du texte de commentaire.
3. **TDZ (n°11)** — sans objet : aucune variable déclarée, aucune touche au
   couloir `tools.install → clearSelection`. `LOUPE_FENETRE_M` garde sa
   déclaration, son initialiseur et sa position, au caractère près.
4. **Boucle de fond (n°33/50)** — sans objet : rien qui puisse armer ou
   ré-armer une cuisson. Aucun `append`/`remove`, aucun compteur touché ; le
   texte ne modifie pas la garde `retessFenetre` qu'il décrit.
5. **Fondu et geste (n°47/41)** — sans objet : aucun chemin d'apparition, de
   déplacement ou d'undo n'est traversé.
6. **Vérité document vs rendu (n°48/43)** — appliquée à la PROSE, qui est ici
   le sujet : chaque affirmation posée est prouvée sur la source (fichier:ligne)
   ou sur l'historique (`git log`, `git merge-base`), jamais sur un rapport de
   tranche ou un souvenir de campagne. Deux formulations du brief ont été
   REFUSÉES faute de preuve sur ce build : « le cas M était décoratif » (§ 2
   ci-dessus) et « phase 2 aux 2/3 » — remplacée par le fait vérifiable
   (« jalon T2b-2 gelé à 6 des 12 sites P, jamais committé »), aucune source du
   dépôt ne fixant une fraction d'avancement.

## 4. `npm run build`

**NON LANCÉ — sur ordre explicite du brief** (« `npx tsc` depuis le dépôt
principal ne sera PAS lancé par toi »). Ce que j'ai vérifié à la place, comme
demandé : le diff `src/main.ts` est **100 % du contenu de commentaire**, à
l'intérieur d'un bloc `/** … */` déjà ouvert avant le hunk et refermé après ;
aucune ligne ajoutée ne contient `*/` ni de caractère susceptible de fermer le
bloc ; la ligne de code qui suit (`const LOUPE_FENETRE_M = nombreDUrl('fenetreM',
16)`) est en contexte inchangé dans le diff. Le typecheck reste donc dû côté
lead avant commit — je ne prétends pas qu'il est vert.

## 5. Script de banc pour Reda

Cette tranche ne touche **aucun pixel** : rien à mesurer au navigateur. Ce qui
la valide est une **relecture**, dans cet ordre :

1. `docs/dossier-de-gate-global.md` § 2.5 — vérifier que les trois issues
   (a)/(b)/(c) sont bien celles de `src/tessellate.ts:403-405`, et que le
   caractère rétroactif est compris AVANT d'ouvrir un vieux dessin.
2. **Le seul geste réel, et il est facultatif** — l'arbitrage lui-même : ouvrir
   un dessin ancien contenant des traits à la SOURIS, noter leur épaisseur ;
   recharger la même page avec `?pression=v1` ; comparer. Sans `?seed=`, donc
   sur le vrai document : ne rien y dessiner, seulement regarder.
   ⚠️ La bascule est un rechargement, pas un réglage : elle ne modifie pas le
   document, seulement la façon dont il est re-tessellé.
3. `docs/tableau-de-bord.html` — ouvrir le fichier, vérifier que la page
   s'affiche (le bloc `PROJET` a été re-parsé OK, mais l'œil vaut mieux), que la
   ligne d'entête lit bien le 21 août et la campagne ZOOM∞, et que le compteur du
   zoom lit « 10^15 » en vert avec sa réserve.
4. **Ajouté en v2** : `docs/dossier-de-gate-global.md` § 5.2 — lire le bullet de
   la butée et l'encadré « ce que T3 a déplacé » à la suite, et vérifier qu'on
   en sort avec deux idées séparées : *la butée n'a pas bougé* (c'est un ratio,
   borné par 10^15 absolu) et *ce qu'on voit sous elle a changé* (l'encre revient
   à 10^15). Si les deux se mélangent à la lecture, c'est la prose qu'il faut
   reprendre, pas la mesure.
5. **Ajouté en v3** : à la fin du même § 5.2, le paragraphe « la recommandation
   n'est suivie qu'à moitié » — vérifier qu'on comprend en une lecture que le
   RATIO est une fonction du document (il recule tout seul) et que le 10^15
   absolu, lui, est en dur. C'est la phrase qui remplace l'ancienne affirmation
   « aucune constante en dur », qui était fausse.

## 6. Risques et questions ouvertes

- ✅ **LE CINQUIÈME PASSAGE FAUX : CORRIGÉ EN v3**, sur GO explicite du lead
  (détail et vérifications au § 0 bis). Il n'y a plus de contradiction interne
  au § 5.2.
- **Périmètre : trois hunks au-delà du brief initial, tous approuvés par le
  lead** — (1)
  `tableau-de-bord.html` ligne 580 (la même phrase fausse que la 470, corrigée
  en v1 — leçon n°105) ; (2) le § 5.2 du dossier, dont le brief ne demandait que
  la contextualisation de la butée, et où j'ai ajouté un encadré chiffré de 15
  lignes parce que « contextualiser » sans donner les chiffres de T3 revenait à
  laisser le lecteur avec deux affirmations contradictoires. Les deux hunks sont
  **isolés** dans le patch.
- **Ambiguïté du mot « plume » : levée par la garde, mais avec une réserve que
  je maintiens.** L'identification « la plume » = le Stylo (`pen`) est écrite
  dans le banc (`banc-boucle-ronde.mjs:229`) et c'est ce que le § 2.5 dit
  désormais. La réserve : le constat de Reda cité en tête du même banc (`:6`)
  parle de « la plume **et** le stylo », donc de deux brosses. Le banc a tranché
  pour son besoin de mesure ; il n'a pas prouvé que Reda ne visait qu'une brosse.
  Ma phrase attribue l'identification au banc, elle ne l'attribue pas à Reda.
- **« Phase 2 aux 2/3 »** : formulation du brief que je n'ai pas pu établir —
  aucune source du dépôt ne donne de fraction d'avancement de la phase 2. J'ai
  posé à la place le fait vérifiable (jalon T2b-2 gelé à 6/12 sites P, archivé,
  non committé). Si le lead tient à « 2/3 », il faut la source qui l'établit.
- **Non vérifiable par moi** : que le cas `M` du banc soit « en cours de
  réécriture par une autre tranche ». Le texte livré est donc formulé pour être
  vrai dans les deux états (voir la note de robustesse au § 2) ; si la
  réécriture finit par départager 8 de 16, il faudra retirer une phrase, et une
  seule.
- **Numéros de ligne dans de la prose — et le risque s'est RÉALISÉ pendant cette
  v2.** Le § 2.5 et le § 5.2 en citent une vingtaine. Ils sont exacts sur le
  fichier patché, mais `e72686d` (committé pendant que j'écrivais) a déplacé
  `buteeEffective` de `camera.ts:683` à `:689` : la référence que j'avais posée
  serait partie fausse au commit. Elle est désormais nommée sans numéro. Les
  quatre numéros de `main.ts` du § 5.2 (4554, 4559, 4591, 4631) restent exacts —
  `main.ts` n'a pas bougé — mais **ils sont à revérifier si un autre diff
  `main.ts` est committé avant celui-ci**. C'est la dette assumée de la méthode
  « chaque phrase porte sa source » ; la parade appliquée ici est de citer le
  SYMBOLE (`RATIO_MAX = 1e11`, `MAX_ZOOM = 1e15`, `buteeEffective`) à côté du
  numéro, pour qu'un `grep` retrouve la cible même quand le numéro dérive.
