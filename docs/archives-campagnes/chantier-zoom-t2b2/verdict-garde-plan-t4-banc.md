# Verdict garde-plan-t4-banc (2026-08-21 soir) — patch plan-t4 NON committé

BLOQUANT: OUI — deux items ; le reste solide (V1-V9 : patch reproduit au bit,
attribution de l'écart etage prouvée par revert-une-chose, cœur 2b exact au
bit avec sabotage vrai, 5 attendus réécrits TOUS resserrés, n°121/123
respectées, état rangé).

## LES DEUX BLOQUANTS
B1 — Les 2 rouges B20 ne sont marqués par RIEN que le harnais compte : KO
ordinaires, exitCode 1 permanent → banc:profondeur ne peut JAMAIS servir de
garde (le banc-brosses d'avant l'audit, reconstruit le jour où l'audit le
nomme). n°104 : « une règle non comptée par le harnais est une intention ».
+ inversion n°109 : le titre AFFIRME le défaut, l'assertion l'inverse — soldée,
le cas deviendra vert avec un titre qui ment. CORRECTIF : un 4e état dans
journal() — cas(..., {dette:'B20'}) → « ⌛ ROUGE CONNU (B20) », compté à part,
hors ko, qui CRIE quand il passe (« DETTE SOLDÉE — reclasser »).
B2 — banc:zoom-profond : « 5 OK · 0 KO, mêmes verdicts » cite le DERNIER des
six bilans concaténés — celui que le harnais estampille « ne prouve rien »
(n°95). Le principal : 54/3 nu contre 55/2 patché, ET UN CAS CHANGE DE VERDICT
(instrument farMode stage/écran : KO nu → OK patché) = très probablement une
3e CONFIRMATION du correctif d'export (B14), rapportée comme « aucun
changement ». Le banc de la n°126 (le faux mur composite). CORRECTIF :
revert-une-chose ou déclaration/attribution honnête au § 6.a.

## À FAIRE (C1-C9, résumé)
C1 — le retrait de MAX_ZOOM n'a jamais vu SON rouge sur banc:profondeur
(2 runs ferment le trou : profondeur avec MAX_ZOOM restaurée ; clamp-zoom
modifié contre l'arbre NU).
C2 — la conséquence VISIBLE de B21 (l'uni) n'est mesurée en pixels nulle part
(un cas « au seuil, cols < 198 » la met à l'image).
C3 — la sonde hors navigateur SANS empreinte ni garde de non-vacuité (bundles
non sha'és — n°127 ; « décale la source de 7 px, l'oracle voit-il 7 ? »).
AVANT archives.
C4 — le décor du temps 2 repose sur une NON-persistance non assertée
(prémisse traits === 0 après recharger).
C5 — stabiliser() échoue en silence (asserter zoomLocal ∈ bande aux paliers).
C6 — prose n°116 dans le diff : l'oracle n°10 de l'en-tête dit encore
« borne à Δ=1 » ; main.ts:5020-5029 décrit MAX_ZOOM disparue (= le constat 1
de la garde src). AVANT archives.
C7 — 3 chiffres du rapport à recompter (2 lignes→3, 25 fichiers→38,
« sondes cumulées »→dernières valeurs).
C8 — n°128 règle 1 non honorée (CWD /tmp partout ; banc:etage lui-même non
rejoué depuis le chemin réel) ; l'idle de clôture absent (nr-batch.log vide).
C9 — arete-naive asserte ko===0 sur TOUT etage.ts sans épingler les cas 2b ;
« les TROIS réponses existent » dépend de l'ORDRE de etageSelfTest (n°120).
