# Verdict garde-v2-banc (2026-08-22, ~01:15 → 02:05) — tranche « plan-t4 v2 », MESURES

**BLOQUANT : NON.** Les mesures de la v2 sont vraies, reproductibles, et prouvent
ce qu'elles prétendent. Les deux verdicts v1 (B1/B2) et les neuf C sont exécutés
et je les ai contre-vérifiés pièce par pièce, y compris en reproduisant les
4 mutations de sabotage au bit sur un arbre vierge et en rejouant la sonde C3
moi-même (bit-identique). Deux réserves NON bloquantes, dont une demande un
correctif d'une ligne avant archives (le manifeste porte un sha de patch périmé).

Rien modifié au dépôt principal (relu en sortie : `git diff 3e51f7d` régénère
`50e49851…`, 12 fichiers, l'état livré). Worktrees `wt-garde-banc`/`wt-garde-v1`
créés puis retirés ; jeton pris 1 fois (idle 71,5 %), rendu après vérification
du propriétaire ; 5173 jamais approché (vérifié vivant).

## LES DEUX RÉSERVES (non bloquantes)

R1 — **Le manifeste n'a pas suivi le regel 2 du patch.** `plan-t4-v2.SHAS.txt`
§ PATCH GELÉ porte `e1d4a918…` et ne documente que le regel 1 (01:20, B23/B24) ;
le fichier réel `plan-t4-v2.patch` = `50e4985126d8…` (regel 2 : B23 raffiné +
amendement B19), que le rapport § 1/§ 11 annonce correctement. L'écart est dans
le sens NON flatteur (un contrôle au manifeste échouerait au lieu de passer,
personne ne committerait la mauvaise pièce), et j'ai prouvé l'innocuité :
delta `patch-v2-provisoire` (ac8454ff, gelé AVANT les mesures, vérifié) →
`plan-t4-v2.patch` (50e49851) = hunks de `docs/dettes-zoom-phase2.md`
UNIQUEMENT, les 11 autres fichiers hunk-identiques — aucune ligne de src/bancs
n'a bougé pendant ou après la campagne, les mesures restent adossées au code
livré. **Correctif demandé : une ligne au manifeste (le sha final + la mention
du regel 2) avant archivage.** Le sha intermédiaire e1d4a918 n'est archivé
nulle part — acceptable, les deux états encadrants le sont.

R2 — **Le mécanisme du 6ter est gravé comme fait alors qu'il est inféré.**
§ 6.b et l'amendement B19 au registre écrivent « une COURSE de repaint après
réimport ». Ce qui est MESURÉ : l'intermittence au sain (v1-nu `0 px | KO`,
v2-nu `4246 px | OK`, sorties vérifiées aux deux manifestes, même src prouvé
par `git diff 66a8039..3e51f7d -- src/` vide, même banc prouvé par diff =
en-tête commentaire seul). La « course de repaint » est l'hypothèse la plus
plausible, PAS instrumentée (le registre propose d'ailleurs lui-même le remède
non joué : « asserter/attendre le repaint avant de mesurer »). La conclusion
normative — retirer l'attribution v1 « le patch répare » — tient sur
l'intermittence seule, donc R2 ne change aucun verdict ; c'est une phrase à
adoucir si l'on veut être exact (« mécanisme le plus plausible : course de
repaint, non instrumenté »).

## CE QUE J'AI VÉRIFIÉ, ITEM PAR ITEM

1. REPRODUCTIBILITÉ (n°127) — **VERT, au-delà de l'exigence.**
   · 38/38 sorties : sha(fichier) == manifeste (vérifié exhaustivement, pas
     « 3 au hasard »), pb-sain-1/C1b comprises.
   · Arbre VIERGE 3e51f7d + patch gelé → les 7 shas sains du manifeste
     régénérés au bit (5 src + harnais + banc-profondeur).
   · **Les 4 mutations reproduites au bit** (exigence : ≥ 2) : S1
     `641a497c…` ✓, S2 `a115a3c1…` ✓, S-MAX `5c29b106…` ✓, S-produit
     `78366831…` ✓ — chacune en appliquant la mutation TELLE QU'ANNONCÉE au
     manifeste. (Au passage j'ai moi-même produit un faux « appliqué » avec un
     `\Q…\n…\E` perl inerte — rattrapé par le sha : la doctrine n°127 mord.)
   · Revert B2 tracé : `exporter.ts@3e51f7d` = `9ad3ecff…` == le « src joué »
     du manifeste, re-calculé par moi depuis git.
   · Les gels internes concordent : `.final` == `.sain` == manifeste ==
     working tree du dépôt (aucune dérive pendant la campagne).
   · Rejeu indépendant : la sonde C3 jouée PAR MOI → sortie BIT-IDENTIQUE
     (`3fc3fe01…`), exit 0 réel capturé. CWD `plan-t4-v2/`, jeton pris/rendu,
     idle 71,5 %.
   · Bonus : le patch v1 archivé appliqué sur 66a8039 vierge régénère les
     3 bancs v1 du manifeste v1 au bit — la chaîne archivistique inter-tranches
     est intègre.

2. LES ROUGES — **VERT : chaque rouge est CELUI annoncé, rien d'autre.**
   · S-MAX : 3 KO = les cas nommés (« LA DESCENTE » 15 décades/étage 1, « LE
     DISQUE » 15 décades, « LA REMONTÉE » 1→1) + les 2 B20 en
     `‼ DETTE SOLDÉE (B20) — reclasser ce cas` + ligne de pied, mesure 1051 px
     · joignable true — le 4e état VU fonctionner dans le sens qui crie.
     Exit 1 au journal passe 2.
   · Sain : 2 `⌛ ROUGE CONNU (B20)` avec la cause à côté du symptôme (0 px ·
     nœud 4 · caméra 6 · joignable false · table 7), bilan
     `23 OK · 0 KO · 1 CP · 2 rouge(s) CONNU(S)`, exit 0 au journal. Reproduit
     ×3 au sha (sain-1, sain-2 post-sabotages, cr- chemin réel post-B2).
   · S1 : 5 KO = les 5 annoncés, dont la prémisse C5 qui rougit avec les
     13 zooms locaux hors bande imprimés (2,33e+10 → 1e+40).
   · S2 : 5 KO = les 5 annoncés ; les deux cas d'« accord » rougissent par
     NON-VACUITÉ (0 arête, 0 évaluation — pas par l'écart), « vide » muet 0/0,
     et B21 rougit à 200/200 colonnes (la loupe re-sert le bord) — la
     contre-preuve involontaire que l'uni vient de 2b.
   · S-produit : 1 KO chirurgical, le seul du run (`facteur 4,19e+298 fini ·
     produit Infinity · plafond Infinity`) ; au sain le même cas rend plafond
     1,80e+308 fini.
   · C1b : 3 KO (`tzoom 1,000e+15 · plafond de ratio 1,00e+17`), run 2
     bit-identique, exit réel 1 — et la chaîne est fermée par le harnais
     (`harnais.mjs:233 : process.exitCode = b.vert ? 0 : 1` — une sortie
     bit-identique IMPLIQUE l'exit).

3. § 6.a (B2/farMode) — **VERT, le renversement est fondé.** Les 6 lignes de
   la table sourcées : les 2 runs v1 relus À LA SOURCE (scratchpad v1 encore
   vivant, shas == manifeste v1 : nu `2c249684…` 54/3 KO « divergents : 10^8
   stage 399.65 / écran 400.00 » ; patché `1a89af51…` 55/2 OK) ; les 4 runs v2
   aux shas du manifeste v2, cas « instrument farMode · le STAGE et l'ÉCRAN
   voient le même bord sous 10^11 » lu dans chaque sortie. Le revert-une-chose
   est tracé (journal apres-batch : sha joué 9ad3ecff, restauré au bit).
   Lecture des données : avec B14 → 1 KO / 3 runs ; sans B14 → 1 KO / 3 runs.
   L'attribution v1 (« KO nu → OK patché = confirmation de B14 ») est réfutée
   DEUX fois : le cas a rougi AVEC B14 (run 1 v2) et verdi SANS (revert,
   nu-v2). L'alternative « B14 nécessaire-mais-pas-suffisant » ne tient pas
   non plus : deux verts sans B14. Sur 6 points on ne peut exclure un effet
   probabiliste résiduel — mais la v2 ne prétend pas l'exclure, elle dit « pas
   une confirmation » : exact. Les 2 KO stables (coût 3,4-3,8 ms ; T4-precision
   armee false) vérifiés identiques dans les 4 sorties v2. Le « principal » est
   bien le 2e des 6 bilans ; les 2 derniers portent l'estampille n°95 « AUCUNE
   CONTRE-PREUVE — ce banc ne prouve rien » — ce que la v1 citait.

4. § 6.b (6ter) — **VERT avec la réserve R2.** nu-v2 31/0 existe (sha ✓,
   ligne 6ter `4246 px | OK` lue) ; src nu ≡ 66a8039 sur src/ prouvé par git ;
   « même banc » prouvé par diff (seul l'en-tête n°10, commentaire, diffère
   entre le banc v1-joué reconstruit et le v2). L'intermittence : MESURÉE.
   La « course de repaint » : plausible, non prouvée — et le rapport la grave
   comme fait (R2). La conclusion qui compte (l'attribution v1 ne tient plus)
   est indépendante du mécanisme.

5. § 7 (l'erreur `$(date)`/`$?`) — **VERT.** Passe 1 archivée == passe 2 aux
   6 shas (vérifié fichier par fichier). La faute est VISIBLE dans l'artefact
   (`pb-batch.log.passe1` : `exit=0` sur pb-S1) et la correction réelle
   (`serie-pb.sh` : `local code=$?` AVANT toute substitution, commenté). La
   récidive dans `serie-apres.sh` est réelle (4 sites `exit=$?` après
   `$(date)`) et DÉCLARÉE. Le seul exit normatif de cette série (C1b ≠ 0) a
   été rejoué avec capture propre (manifeste), sortie bit-identique, et la
   déduction sortie→exit est structurelle (harnais:233). Aucun exit normatif
   restant ne s'appuie sur le journal faux : B2/B2bis s'argumentent sur les
   bilans internes, les cr-* sont bit-identiques à des runs à exit consigné
   (nr-batch.log les porte, lui, avec exit + sha + cwd par run).

6. C8 (n°128) — **VERT.** Les 3 sorties « chemin réel » STRICTEMENT identiques
   aux runs worktree (`ae2c588d…`, `f554b691…`, `cadbb403…` — mêmes shas,
   vérifiés). CWD consignés des deux côtés (manifeste + `cwd=` en clair dans
   apres-batch.log : « …Bureau - MacBook Air de Reda/endless paper ») ; le run
   profondeur chemin réel est AUSSI le sain post-tous-sabotages — il couvre
   trois exigences d'un coup. Idle de clôture consigné : 82,42 % (le trou C8
   de la v1 est fermé).

7. C2 et C3 — **VERT.** C2 : `0/200 colonnes · σ −1` au seuil au sain (cas
   vert qui DOCUMENTE, l'arbitrage laissé à Reda), et sous S2 il rougit à
   200/200 — l'uni vient de 2b, contre-preuve par sabotage. C3 : la garde
   « décale 7 px → il lit 7,000000000 » ×3 dans la sortie ; bundles sha'és
   jusqu'à leur src d'origine (`sonde-shas.txt`) ; la faute v1 vérifiée SUR
   PIÈCE (sonde v1, ligne 59 : `r.marge / p.zoom / 2 ** 64` — et 7 px ÷ 2²⁰
   = 6,7e-6 : le chiffre « aveugle » du rapport est exact) ; le chiffre final
   (écart 2b↔tessellateur) N'A PAS changé avec la conversion corrigée —
   `0,0e+0` aux trois tailles — et le rapport le déclare exactement ainsi
   (re-prouvé, pas changé : n°116/118 respectées). Mon rejeu : bit-identique.

8. ASSERTIONS — **VERT, aucun relâchement.** Diff complet banc v1-joué →
   v2-joué : 14 lignes supprimées = exactement les sites condamnés par le
   verdict v1 (CAS_TOTAL 22, le rang `[2]`, la CP `ko === 0` globale, les
   titres B20 inversés) ; AUCUNE assertion/seuil historique modifiée ; les
   ajouts sont des cas neufs plus stricts (CAS_TOTAL 26, dernier cas
   `joues + 1 === CAS_TOTAL` avec non-joués comptés — n°124). Harnais : `vert`
   v2 = celui de v1 ET `detteSoldee === 0` en plus — strictement plus exigeant ;
   un cas `dette` non soldé ne touche NI `ko` NI `vert` (exit 0 au sain), un
   cas soldé casse `vert` (exit 1) : les deux sens vus en sortie réelle.
   L'innocuité pour les bancs sans option est prouvée par les 8 bancs nr
   bit-identiques aux shas v1. Titres n°109 : « LE LIEU REVIENT AVEC LA
   PROFONDEUR — l'encre… se revoit » asserte `≥ 60 px` — le titre dit
   l'assertion, l'état ⌛ dit le monde ; soldée, le harnais force la
   reclassification. C4 : prémisse `strokes === 0` + `abandonner()`. C5 :
   30/30 au sain, rougit sous S1 (sortie). C9 : cas 2b épinglés nommément
   (filtre ` 2b · ` + `sab2bRouges`, « 3/3 rouges » lu au sain) ; « les TROIS
   réponses » par `find(includes(…))` — indépendant de l'ordre. Note
   d'architecture, rien à faire : la CP C9 tomberait aussi sur « 0/0 cas 2b »
   si le libellé du selfTest changeait — le trou est couvert par le cas sain
   voisin qui asserte « 3 cas 2b joués ».

9. LE MONDE ORDINAIRE — **VERT.** Bit-identique v1↔v2 partout où la v1
   l'était : loupe-vide, rotation(-selection), gestes(-interrompus), texte,
   visee, etage nu+patché, naissance-profonde patché, clamp-zoom nu+patché —
   appariement fichier par fichier contre le manifeste v1, fait. L'écart
   encre-noeuds : vérifié = UNE ligne (`48276` → `48280 car.`), la longueur du
   base64 daté, verdicts identiques — honnêtement décrit, et le risque 5
   (« bit-identique seulement à heure égale ») dit la limite sans fard.
   C7 recompté sur pièces : le diff etage nu↔patché = 3 lignes (9, 10, 45),
   toutes le compteur `bascules` (4→2, 4→2, 4→5 vs 2→3) — au caractère près.

## ÉTAT DES LIEUX ANNEXE (vérifié)

· Ports 5330/5331/5332 LIBRES, 5173 vivant (node). wt-v2-* retirés,
  `/private/tmp/wt-plan-t4` (v1) intact — conformes au § 11 du rapport.
· `garde-v2-diff-actuel.patch` (généré par la garde src) == le patch gelé :
  le working tree n'a pas bougé entre nos deux passes.
· Proses résiduelles déclarées vérifiées telles quelles : `camera.ts:139`
  cite encore MAX_ZOOM (risque 4, déclaré non corrigé — exact) ; plus aucune
  occurrence de « borne la profondeur à Δ=1 » dans bancs/ (C6 fait, l'unique
  occurrence était l'en-tête) ; `main.ts:3615` et `camera.ts:542` existent
  mot pour mot comme le § 6.c les cite.
· Mes traces : `garde-rejeu-sonde.txt` au scratchpad de session (sha
  `3fc3fe01…` == gel). Aucun autre fichier écrit hors scratchpad.

## CE QUE JE N'AI PAS REJOUÉ (et pourquoi c'est défendable)

Les bancs navigateur (nr/pb/c1b/b2/cr) : leur reproductibilité est déjà
établie par TROIS voies indépendantes internes à la campagne (pb-sain ×3
bit-identiques dont un depuis le chemin réel APRÈS tous les sabotages ;
passe 1 == passe 2 aux 6 shas ; 8 bancs == shas v1 d'une session antérieure),
plus mon rejeu de la sonde. Un 4e run navigateur aurait coûté jeton + Chrome
+ charge machine partagée pour re-mesurer une propriété déjà sur-déterminée.
Les mutations, elles — le maillon que personne d'autre ne peut certifier —
sont reproduites 4/4.
