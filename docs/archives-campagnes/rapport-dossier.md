# Rapport — `docs/dossier-de-gate-global.md`

Écrit, 632 lignes, **un seul fichier touché** (vérifié : `git status` ne montre
que `?? docs/dossier-de-gate-global.md` ; les `M src/main.ts`, `M src/types.ts`
et `M bancs/banc-zoom-profond.mjs` sont l'agent de la loupe, pas moi).

Structure : entête daté/commité + § 1 parcours (A neutre → B les 7 vagues →
C les 8 points du durcissement → D les 9 outils de la campagne → E à compléter)
· § 2 arbitrages · § 3 ce qui a changé · § 4 réserves chiffrées · § 5 limites
dites d'avance · annexe des sources. Cases à cocher partout où c'est un geste.

## CE QUE JE N'AI PAS PU SOURCER, OU QUI DÉMENT LE BRIEF

### 1. `docs/parcours-gate.md` fait DÉJÀ la moitié du § 1 — je l'ai routé, pas doublé
306 Ko, **138 entrées**, 12 étapes, une colonne **DÉSACTIVER vérifiée dans
`src/`**, une carte de l'interface et un « Revenir à un canvas nu ». Né au
commit `ee52a25` (2026-08-02) — **83 commits en arrière**. Le brief demandait de
dérouler `tests-vague4.md` → 10 ; j'ai mis `parcours-gate.md` en support de
premier rang et les sept dossiers en profondeur, sinon Reda a deux ordres de
test concurrents. ⚠️ Il porte lui-même 7 entrées `❌ AUCUNE SORTIE TROUVÉE` et
un défaut connu (il envoie chercher un mot « Bibliothèque » qui n'existe pas
dans l'UI, `gate-manuel-constats.md:297`) — je ne l'ai pas corrigé, hors
périmètre.

### 2. Les comptes d'arbitrages du brief sont décalés — voici les mesurés
| | brief | mesuré | source |
|---|---|---|---|
| v4 | ~21 | **21** ✓ | `tests-vague4.md:32`, items 1→21 |
| v5 | ~15 | **0** ✗ | voir point 3 |
| v6 | ~30 | **25** | `tests-vague6.md:2387`, comptés |
| v7 | 44 | **44** ✓ | le dossier l'écrit (« série unique 1→44 ») |
| v8 | 53 | **53** ✓ | 48 numérotés + 5 lettrés A-E, le dossier écrit les deux et signale leur collision sur 1-5 |
| v9 | 17 questions | **16** (A→P) | `tests-vague9.md:2218`, et le corps de commit `fc275f9` dit « seize » |
| v10 | — | **17** | `tests-vague10.md:402`, corps de commit `82fbaf2` |
**Total 176.** Les « 17 questions » du brief sont celles de la **v10**, pas de
la v9.

### 3. ⚠️ TROU RÉEL : la vague 5 n'a JAMAIS eu de liste d'arbitrages
`tests-vague5.md:824` § « Arbitrages » est **encore le gabarit HTML-commenté du
cadrage** (« à confirmer ou remplacer au fil des tranches ») ; les tranches ne
l'ont pas fait. Idem pour ses « Réserves dites franchement » (L842). J'ai versé
les **sept candidats du gabarit** tels quels dans le § 2.2 en le disant, plutôt
que de fabriquer une liste après coup. C'est un trou du corpus, pas du dossier —
**il te revient de décider** si quelqu'un la reconstitue avant le gate.

### 4. Les « scripts de banc pour Reda » sont SIX, pas deux, et ils se contredisent
`rapport-arete-v2.md` en a un par PARTIE (§8 I, §9 II, §8 III, §8 IV, §7 V,
§7 VI), cumulatifs — et la partie V **retire le point 11** que la partie IV
venait d'ajouter, la partie VI le remplaçant par une phrase à dire. J'ai dû
**décider quel est l'état final** : 11 gestes, le point 11 rétabli avec sa
nouvelle promesse (le grand aplat, fermé par la condition de faisabilité), et le
point 1 doublé d'un renvoi obligatoire au § 5.1. Si je me suis trompé sur l'état
final, c'est là qu'il faut regarder.

`rapport-lames.md` et `rapport-t4.md` **n'ont pas** de section « banc pour
Reda » : j'ai dérivé leurs gestes de leurs mesures (D.2 la lame oblique en vue
dense, D.4/D.5/D.6/D.7). Ce sont **mes** formulations, pas des citations.

### 5. Les [PARQUÉ] : ~53 bruts, ~30 distincts, dont 7 seulement concernent Reda
Comptés : `verdict-garde-arete-final` 9 · `-arete` 6 · `-p1t1` 6 · `-paris` 5 ·
`-t4` 4 · `-lames` 4 · `wf-verdict-bancs` 9 · `-quads` 6 · `-chemin-chaud` 4.
Après dédoublonnage :
- **les 5 de `verdict-garde-paris` sont FERMÉS** (traités dans
  `rapport-paris-fix.md` § Les 5 parqués) — je ne les ai pas listés comme
  ouverts ;
- **les `wf-verdict-*` (19) sont ceux de la campagne ultracode du 18/08**, déjà
  versés dans `gate-manuel-constats.md:1740`, où **5 sur 11 sont marqués FERMÉ
  (refait)**. Je n'ai repris que les résidus vivants ;
- reste **7 points « ce que tu peux rencontrer »** (§ 4.1), **5 résidus
  chiffrés** (§ 4.2) et **~20 de dette documentaire** (§ 4.3, résumés en 5
  puces — aucun n'a d'effet visible, et les détailler noierait le lecteur).

### 6. Trois dossiers sur sept REFUSENT de donner une durée, et le disent
v8, v9, v10 : « les durées seraient une estimation d'orchestration, pas une
mesure » (`tests-vague8.md:1694`). Les quatre autres donnent 1 h à 1 h 30.
**Le déroulé complet fait donc ~7 h**, pas les 2-4 h du brief. Je n'ai pas
raboté le parcours pour tenir dans 3 h : j'ai ajouté un **routeur de temps**
(30 min / ~3 h / une journée) qui dit ce qu'on sacrifie dans chaque cas.

### 7. Quatre choses du brief : vérifiées et exactes
« QuickShape 1 s tranché » ✓ (`cddc4cc` + `14c7041`) · « verrou tranché » ✓
(`3cfb7e6` + `08e59c2`) · « gomme cristallisable tranchée » ✓ (`cddc4cc`) ·
« cas 6 rotation redevenu vert » ✓ — **−1,34 pt contre une borne de 4 %**
(`rapport-arete-v2.md` §4 final), alors que Reda l'avait expédié rouge à
−2,30 %. Le § 2.3 le lui dit.

### 8. Ce que je n'ai PAS pu établir
- **Le compte exact d'« ~30 [PARQUÉ] »** : j'ai 53 bruts et ~30 après
  dédoublonnage, mais le dédoublonnage est un **jugement**, pas une mesure — je
  n'ai pas d'identité stable entre deux verdicts qui décrivent le même symptôme
  avec des chiffres différents.
- **Les numéros de ligne de `src/main.ts`** : le fichier est en cours
  d'écriture par l'agent de la loupe. J'ai remplacé la seule référence que
  j'avais (`main.ts:4683-4688`, prise d'un verdict mesuré sur un worktree) par
  la **phrase à chercher** + la ligne du jour datée. Toutes les autres
  références de ce dossier pointent des `docs/`, stables.
- **Les 8 gestes de la v10 T8 et de la v9 9.5** — je les cite depuis leurs
  dossiers, je ne les ai pas rejoués.
- **Toutes les références `fichier:ligne` ont été vérifiées une par une**
  (30 vérifications, 9 corrigées d'un décalage de 1 à 10 lignes). Elles sont
  justes au `22b69d1` ; elles bougeront si quelqu'un édite les `docs/`.

### 9. Deux choses que j'ai ÉCRITES ET QU'IL FAUT PEUT-ÊTRE ARBITRER
1. **J'ai remonté « la prémisse Wacom `events/s` > 10 » en § A.2**, avant tout
   le reste, parce que c'est le seul point réellement bloquant du corpus. Il
   était noyé au point 1 d'une liste de 8.
2. **J'ai écrit en § 5.2 que la butée de zoom annonce 10^11 alors que la
   fidélité honnête est 10^4-10^5.** C'est la recommandation explicite de
   `zoom-profond.md:228-230` (« son chiffre honnête AUJOURD'HUI est ~10^5, pas
   10^11 »), et la lame 1 a posé 10^11. **Reda va donc lire un chiffre annoncé
   par l'app et un autre dans le dossier.** Je l'ai dit franchement plutôt que
   de choisir — mais c'est peut-être une décision à prendre avant qu'il ne le
   lise.
