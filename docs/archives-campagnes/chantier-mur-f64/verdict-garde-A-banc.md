# Verdict garde-A-banc (2026-08-22, ~03:00 → 03:50) — TRANCHE A, MESURES

**BLOQUANT : NON.** Les mesures de la tranche A sont vraies, reproductibles au
bit par un tiers, et l'erratum d'instrument — le point le plus chaud — sort
RENFORCÉ de la contre-vérification : je l'ai reproduit moi-même par les deux
sondes ET les deux rejeux de banc. Trois réserves de forme, aucune ne change un
verdict. Ma décision sur `?legacy=1` (point 5 du brief) : j'ai MESURÉ au lieu
de trancher sur l'argument — run legacy VERT, bit-identique au run chunks —
donc ACCEPTÉ, mesure au dossier.

Rien modifié au dépôt (état livré re-vérifié au sha en sortie : camera
`f92ffa79…`, main `0c4200c4…`, banc `df55815d…`). Jeton pris une fois (idle
91,1 %), rendu (92,1 %) ; serveurs 5371/5372 rallumés pour mes rejeux puis
éteints, ports vérifiés libres ; 5173 de Reda vivant, jamais approché. Mon
worktree `wt-garde-a` créé puis retiré ; `wt-a-nu`/`wt-a-patche` LAISSÉS
(propriété d'impl-A). Mes artefacts : `<scratchpad>/garde-a/` (6 sorties +
banc legacy modifié, shas dans ce verdict).

## L'ERRATUM D'INSTRUMENT — ÉPROUVÉ ADVERSAIREMENT, CONFIRMÉ

(a) **Diff banc ligne à ligne** : j'ai diffé le banc d'enq2 (`befc11b7…`)
contre le v2 livré (`df55815d…`). Delta EXACT : l'import du harnais (chemin
absolu wt-enq2 → `./harnais.mjs`, le « versement » annoncé), la fonction
`posDe` (position re-dérivée de `originX/originY` du monde AU MOMENT de chaque
saut, avec le doc-comment n°46/126), et les 2 prémisses `vus ≥ 1` (cas
AJOUTÉS). AUCUNE assertion existante modifiée, AUCUN seuil touché — que des
ajouts stricts. Le fichier intermédiaire « v1 versé » (`a28b3ae2…`) n'est pas
archivé, mais le diff de bout en bout le rend sans objet.

(b) **La sonde « désert »** : le script (`sonde-palier-casse.mjs`) rejoue le
geste v1 fautif (xM mémorisé avant les téléportations). SA SORTIE N'ÉTAIT PAS
ARCHIVÉE — manque n°127 sur une pièce de preuve citée (réserve R2). Je l'ai
donc JOUÉE MOI-MÊME, deux fois :
- sur `wt-a-nu` (485e31c) : palier cassé → **vus=0 · actifs=0 · loupe=false ·
  mesh=false**, cam.x=−7e10 (le rite de rebasage a bien décalé le monde — la
  position mémorisée regarde un désert). Sortie : `garde-a/
  rejeu-sonde-desert-nu.txt`, sha `cf7b2355…`.
- sur `wt-a-patche` : palier cassé → **poses=1 · evals=1 · pleines=1 ·
  rendus=1** — LES QUATRE COMPTEURS EXACTS que le rapport cite — avec vus=0
  (le désert frappe les deux arbres, comme affirmé « sur l'arbre sain comme
  sur le cassé »). Au palier sain : vus=1, arête posée/évaluée/pleine. Sortie :
  `garde-a/rejeu-sonde-desert-patche.txt`, sha `fa07500c…`.
Précision utile au lecteur : les compteurs 1/1/1/1 cités par le § 5.2 sont
ceux de l'arbre PATCHÉ (seul arbre où une arête existe au palier sain) ; sur
le nu ils valent poses=1 · evals=0 · pleines=0 · rendus=1 (la loupe, pas
l'arête). L'affirmation composite du rapport reste vraie — ses deux moitiés
parlent de deux arbres, c'est désormais explicite et archivé.
La pièce d'enq2 elle-même corrobore : le rouge-de-référence v1 rend au palier
cassé « aire undefined · undefined sommets · 0 loupe(s) » — l'instrument v1
mesurait littéralement RIEN à cet endroit.

(c) **Le rouge de référence est la signature in-situ, sur un palier PEUPLÉ** :
`AVANT-nu.v2.txt` (sha manifeste ✓) montre les 2 prémisses `vus 1` VERTES aux
deux paliers, puis le KO « aire 0.0e+0 · 4 sommets · pixel [247,245,240] » et
le KO sonde « erreurPx 5.7e-4 · 1 loupe(s) ». Confronté à
`rapport-debug-insitu.md` : « quad 4 sommets nuls, aire nulle — mesh monté,
visible, layouté, et vide », fond papier, et la ligne de la casse de Reda
×10^9,13 : sonde « 5,7e-4 — verte ». Même signature, au chiffre près (le
5,7e-4 est EXACT). L'aire verte du patché (2,7e8) recoupe l'arithmétique
annoncée ((2×⌊16·1200/(2·1,164)⌋)² ≈ 2,72e8).

(d) **Rejeux à moi, depuis le chemin à espaces** (CWD = dépôt principal) :
- nu (5371) : **6 OK · 2 KO, rc=1, sha `2c36d88f…` BIT-IDENTIQUE** au rouge
  de référence (`garde-a/rejeu-mur-nu.txt`).
- patché (5372) : **8 OK · 0 KO, rc=0, sha `8524e5d4…` BIT-IDENTIQUE** au
  vert (`garde-a/rejeu-mur-patche.txt`).

## LES AUTRES POINTS DU BRIEF

1. **Sabotage (n°127)** : les shas des fichiers vérifiés — SABOTAGE ==
   `2c36d88f…` == LE NU AU BIT, RESTAURÉ == `8524e5d4…` == le vert au bit. Et
   la mutation REPRODUITE sur l'arbre vierge : worktree jetable 485e31c +
   `tranche-a.patch` (qui régénère les 4 fichiers livrés au bit, `git apply
   --check` exit 0), puis le perl EXACT du manifeste → camera `587a8254…` ==
   le sha annoncé du saboté ; restauration au bit re-vérifiée. Le sabotage
   « = l'ancien pré-filtre » est la preuve la plus propre possible : la ligne
   `× drawZoom` est bien, à elle seule, la frontière mesurée entre les deux
   mondes.
2. **Les 3 écarts du monde ordinaire — tous vérifiés par la mesure** :
   - encre-noeuds : nu-run2 == patché == `bca00c9a…` AU BIT (fichiers
     vérifiés) — deux runs du même arbre nu rendent les deux longueurs
     (48276/48280), l'écart est la date ISO, pas le patch.
   - zoom-profond : j'ai RÉ-EXTRAIT moi-même (symbole, titre, état) des deux
     sorties BRUTES : **110/110 triplets identiques, 6/6 bilans identiques**
     (dont le principal 55 OK · 2 KO des deux côtés) — la revendication tient
     sans dépendre de l'outil `verdicts-zp` d'impl-A (dont les deux fichiers
     sont d'ailleurs identiques entre eux, sha `1753f4cc…`).
   - naissance-profonde : patché-run2 == nu == `d6cc7e50…` AU BIT = LA sortie
     de référence historique du plan-t4 (v1 ET v2) ; l'écart du run 1
     (6ter 0 px KO, exit 1 au journal) est la 3ᵉ occurrence de
     l'intermittence B19, cette fois côté patché — cohérent avec le registre.
   - Les 6 bancs restants : bit-identiques nu↔patché ET égaux aux shas de
     référence des campagnes précédentes (loupe-vide `7a5a052a…`, rotation
     `8f00c5e1…`, gestes `3b246cf2…`, etage `ae2c588d…`, clamp `cadbb403…`,
     profondeur `f554b691…` — « le monde profond 10^40 n'a pas bougé d'un
     bit » est vrai au sens fort).
3. **Chemin à espaces (n°128)** : consigné GLOBALEMENT au manifeste (« CWD de
   TOUS les runs de banc »), pas répété par ligne du journal (réserve R3, de
   forme). Mes propres rejeux depuis ce CWD rendent les shas au bit — la
   règle est tenue en pratique.
4. **Manifeste 5 empreintes** : sorties ✓ (un sha par sortie, y compris les
   archives v1 avec leur erratum), bancs ✓ (v1/v2/nr), src joué par arbre ET
   par mutation ✓, idle ✓ (par run pour la série nr : 61,75-96,7 %, tous
   ≥ 35 % ; par bloc pour mur-f64, déclaré § 7.7), CWD ✓ (global). Une
   empreinte HÉRITÉE fausse : réserve R1 ci-dessous.
5. **`?legacy=1` — MA DÉCISION : accepté, PAR LA MESURE.** Le site 3625 est
   vérifié non-gaté sur `useChunks` (lecture du code). Plutôt qu'exiger ou
   croire, j'ai joué le banc-mur sur l'arbre patché en legacy (copie du banc
   à 2 lignes — query `?seed=1&legacy=1` + import absolu — sha `def78803…`,
   diff minimal vérifié) : **8 OK · 0 KO, rc=0, et la sortie est
   BIT-IDENTIQUE au run chunks (`8524e5d4…`)** — la preuve la plus forte
   possible que le chemin loupe/arête est le même dans les deux modes sur ce
   montage. Prémisse du run vérifiée (n°101/126) : la page reçoit bien
   `?seed=1&legacy=1` et `has('legacy') = true` (donc `useChunks = false` par
   l'expression même du code). Sorties : `garde-a/rejeu-mur-patche-LEGACY.txt`
   + `garde-a/verif-legacy.mjs`. Limite honnête : cela valide le chemin DU
   BANC-MUR en legacy, pas le mode legacy en général — c'était la question.
6. **B25 non posée — l'argument TIENT, sur pièces.** Le banc lui-même fournit
   la preuve : l'aire d'une loupe SAINE au palier sain du nu vaut **1,6e-25**
   (rendu correct, 8 sommets) — « aire minuscule » n'est PAS un prédicat de
   casse, et aucun seuil d'aire ne sépare « minuscule et vivant » d'« écrasé »
   (la casse rend en plus des sommets non-tous-nuls : in-situ « nonZero 4/8,
   s0 = 2^-47 »). Un seuil arbitraire serait bien un refus déguisé (n°48).
   PISTE offerte au futur propriétaire de B25 (suggestion, pas exigence) : le
   COMPTE de sommets dégénérés est discret et sans seuil flottant — le banc
   imprime déjà « 8 sommets » (sain) vs « 4 sommets » (cassé) ; un compteur
   moteur « réponse loupe non-vide avec quad dégénéré » éviterait le seuil.

## LES TROIS RÉSERVES (non bloquantes)

R1 — **Un sha hérité recopié sans re-vérification (n°116)** : le rapport
§ 5.2 cite « la référence certifiée (rouge-de-reference.txt, sha b19c4576…) » ;
le fichier réel porte `2cea069b…`. La faute est AMONT (le rapport d'enquête,
ligne 503, cite déjà b19c4576 — fichier retouché après coup ou sha mal noté),
et le CONTENU concorde mot pour mot avec ce que les deux rapports en disent
(4 OK · 2 KO, aire 1,6e-25/8 sommets au sain, papier au cassé, rc 1). À
corriger d'une note dans le dossier d'enq2 ou au rapport de tranche avant
archives.
R2 — **La sortie de la sonde-désert absente du manifeste** : l'affirmation
centrale de l'erratum citait des compteurs sans artefact sha'é. Comblée par
mes deux rejeux, archivés et sha'és ci-dessus — à référencer depuis le dossier.
R3 — **CWD non consigné par run au journal nr** (global au manifeste
seulement) ; et le « 3 OK · 2 KO du brief » (v1 d'enq2 antérieure au
témoin-vert) reste déclaratif, sans pièce — la chaîne 4 → 6 est, elle,
vérifiée sur artefacts.

## CE QUE JE N'AI PAS REJOUÉ

La série nr complète (9 bancs × 2 arbres) : ses 6 bit-identiques recoupent
les shas de référence de DEUX campagnes antérieures (vérifiés fichier par
fichier), ses 3 écarts portent chacun une preuve au bit interne (run2), et le
journal consigne sha+exit+idle par run. Mes rejeux ont porté sur ce que
personne d'autre n'avait produit : le banc-témoin des deux côtés (bit-repro),
la sonde-désert des deux côtés (l'artefact manquant), et le run legacy (la
question ouverte). C'est la couverture qui discrimine, au coût machine près.
