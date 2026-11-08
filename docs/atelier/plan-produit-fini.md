# Plan « produit fini » — le fil du lead (Claude, 06/11)

> Objectif de Reda (06/11, /goal) : « fini-moi le produit complet, on ne s'arrête pas à la V1, on avance au max
> jusqu'au produit fini ; tu cadres, tu codes, tu t'organises ». Définition de « fini » = les 7 critères de
> `feuille-de-route-finalisation.md` (§ Définition) + le critère de propreté `inventaire-v1.md` § 6 bis.
> Seules limites : le merge sur `main` et la mise en ligne restent la décision de Reda ; ses 10 minutes de ressenti
> se font sur le dossier de gate à la fin (les ✋ intermédiaires deviennent des lignes du dossier).

## Régime

Une tranche = un agent `implementeur-canvas` dans SON worktree (`.claude/worktrees/<tranche>`), garde
`hot-path-guard` bloquante (relancée jusqu'à RAS), banc rejoué par le lead sur ses propres ports (4285-4289),
commit sur la branche de tranche, fast-forward ou rebase sur `vague10-theme`, poussée, 4180 rebâti, bandeau.
3 agents au plus en parallèle (Air 8 Go) ; ports par agent : 4281-4284, 4291-4294, 4295-4298. Choix de goût :
tranchés « comme Procreate », consignés dans le commit et dans § Arbitrages ci-dessous.
**Intégration** : une tranche rebasée sur une pointe qui a bougé rejoue ses juges ET ceux des tranches voisines
sur la version REBASÉE avant la fusion ; un banc ne se sert JAMAIS depuis l'arbre principal (on y fusionne en cours
de route : modules mélangés) — toujours depuis un worktree figé.

## ⚑ DÉCISION DE REDA (08/11 soir) — FOCUS V1, ON ARRÊTE LES FRAIS

« on focus sur V1, dégradé pour plus tard, je sais même pas si le produit va se vendre donc on arrête les frais ».
- **Phase B GELÉE** tant que la V1 n'est pas testée et que le produit n'a pas trouvé preneur.
- **Parqués (derrière leur drapeau, dettes nommées)** : Dégradé G4-G9 (G0-G3c-3 fusionnés, derrière Expérimental) ;
  coupe exacte 3b, 3d, 3e et tranches 4-6 (3c finie) ; A99 a2-2, a2b, a3, a2-img (a2-1 finie) ; A97c ; ColorDrop T9 ;
  image-T8d et T9 (l'ancienne référence reste) ; banc etage déterministe.
- **Restent pour la V1** : finir les tranches en vol (A100, A99 a2-1, 3c), puis A8 (interface) au plus juste,
  A10 (constats MAJEURS seulement), A11 (chaque outil en vrai Chrome, console propre, aucun bouton mort), dossier de gate.
- **Régime économe** : 2 agents au plus, bancs de rejeu réduits à l'essentiel de chaque tranche.

## Phase A — V1 propre (critère § 6 bis)

| # | Chantier | État |
|---|---|---|
| A1 | Calque-image T4 — la photo dans le champ lointain | FAIT (5c1ef12) ; T5 cd0407e, T6 e10bd01, A91, A92, T7a 5aca450 faits ; T7b en cours |
| A2 | Calque-image T5 — le geste d'insertion (Actions › Ajouter, dépôt, ⌘V) | FAIT (cd0407e) |
| A3 | A89b — ordre entre champs de nœud (régime exact) | FAIT (3206932) ; A90 FAIT (4da83ae) ; garde tuiles 21d0127 |
| A4 | A39 — mesure dans le moteur, puis remède borné OU coupe exacte (R4-slots, `conception-coupe-exacte.md` § 9, tranches 1-6) — ferme aussi A84 tranche 2 | en cours (agent a39) |
| A5 | ColorDrop T4 (patch rangé `docs/atelier/en-attente/` + 4 points de la garde) puis T5-T9 | T4 FAIT (7ea3e98), T5 (71fa102), T6a (7cacf7d) ; T6b-T6c en garde ; T7-T9 ensuite |
| A6 | P1 — encre sous la pointe dès la 1re image | FAIT (bc4feaa) |
| A7 | Calque-image T6 transformer, T7 export, T8 calquer (référence flottante), T9 aplatir | T6, T7a, T7b-1/2 faits ; T8/T9 découpés le 08/11 : image-T8a (Désaturer / Atténuer) → image-T8c (pastille, opacité) → image-T8b (ajustements exacts) → image-T8d (fenêtre de référence, retrait de `reference.ts`) → image-T9 (Aplatir, Pixelliser) ; défauts retenus en spec image § 10 |
| A8 | Interface : Sélection et Transformation à deux étages → Galerie plein écran → Texte → Guides → Ajustements → onglets d'Actions à icônes → QuickMenu → toast en pilule → Infos du canvas → Contrôles gestuels | |
| A9 | Outil Dégradé G0-G9 (`docs/degrade/spec.md`, défauts du § 10 retenus) | G0 FAIT (07/11) ; G1a-1 en garde ; G1a-2 prêt en copie. **Coût du composite exigé dès qu'un dégradé existe : NON MESURÉ en vrai Chrome (headless non fiable) — mesurer frame p95, 1 calque, avec et sans dégradé hors vue, AVANT G3.** **Condition (07/11)** : G0-G2 peuvent atteindre 4180 sans drapeau (aucun geste ne crée de dégradé avant G3) ; **G3 (le geste) n'atteint PAS 4180 avant G5** (transport du repère par les transformations, recoloration d'un aplat dégradé) |
| A10 | Constats ouverts du tri (`constats.md`) : chaque MAJEUR fermé, chaque mineur corrigé ou accepté nommément | |
| A10 bis | A90 (soupçon, 06/11) : encre invisible après un aller-retour de zoom loin de l'origine — rejouer à la molette en vrai Chrome, bissecter | |
| A11 | Tous les outils joués en vrai Chrome (×1, ≥ ×10¹², vue dense), console propre, aucun bouton mort | |

## Phase B — le produit complet (critère 3 : « tout Procreate sauf Animation et 3D »)

| # | Chantier | Source |
|---|---|---|
| B1 | Moteur de brosses D3′ (tuiles de calque, porte A44 2ᵉ moitié) → H1/H2 (doigt, Wet Mix) → D4-D6 | `moteur-brosses/spec.md` |
| B2 | Grain à toute opacité (M3), grain mobile, Shape (scatter, count, rotation) ; flow, glaze, bords humides, Dual Brush | idem |
| B3 | Bibliothèque vivante complète (épingles, recherche, réordonner, vignettes rendues) ; import `.brush`/`.brushset` ; ~20 brosses d'usine de qualité | feuille de route P2/P6 |
| B4 | Texte plein (M5), masque de calque, Warp, Liquify, Clone | P5/P6 bis |
| B5 | P6 bis : PWA hors-ligne, survol du stylet, outils à ancres, référence en mode Canvas, Local Font Access, écarts P1 puis P2 de `procreate-handbook/referentiel/ecarts-v1.md` | P6 bis |
| B6 | Robustesse : 30 min de peinture dense sans perte de contexte ; fluidité 20 calques (composite en cache) | critère 5 |
| B7 | Preuve par l'œuvre : deux peintures réalistes faites dans l'app + timelapses | critère 6 |

## Phase C — remise à Reda

Dossier de gate (arbitrages, gestes en langage courant, captures avant/après), ses 10 minutes de ressenti, puis
merge et mise en ligne SUR SON FEU VERT.

## Arbitrages du lead (au fil des tranches)

- T3b : budget 320 Mo seulement si `deviceMemory > 8` (jamais vrai dans Chrome) — 160 Mo partout en pratique.
- Coupe exacte tranche 1 (06/11) : option (B) — sous drapeau, pas de région dans un calque à plancher de verrou
  (repli nommé vers le morceau classique) ; (A) écartée car elle ramènerait le refus au 8ᵉ plancher (décision de Reda
  A62 B6 : refus au 127ᵉ) ; (A)/(C) à trancher en tranche 4 avec les tuiles.
- A39 : la cure est la coupe exacte (mesure dans le moteur, 0710083) — le plan A4 devient « coupe exacte tranches 1-6 ».
- Dette de banc (06/11) : `fusion-bas` BR1 instable par construction (deux gestes v2 indépendants, lissage dépendant
  de l'heure des événements, `PX_LISSAGE = 32` au milieu de la dispersion 6-39 px) — HEAD 3/6 rouges, patch coupe
  exacte 1/6 ; à rendre déterministe (même flux d'événements rejoué, ou seuil sur la forme).
- **Vrai Chrome (06/11 ~19:40, extension reconnectée, origine 4190, build ca9d9bd)** : photo importée (synthétique
  1200×800) et posée sur `?seed=8000` — affichée au niveau natif ; dézoom molette réelle 76 % → 43 % puis ×0,05
  (champ lointain ENGAGÉ : photo entière dans la tuile) et ×0,01 ; retour ×1 net ; ×200 sur le coin : bord net,
  filtre Lisse ; pinceau par-dessus, gomme pixel qui mord photo et trait, ⌘Z exact ; console : 0 erreur. → T3a/T3b/T4
  « joués en vrai Chrome » (critère § 6 bis-2) pour l'image. A90 NON reproduit par ce geste : mes WheelEvent
  synthétiques ont été lus comme un PAN de trackpad (24 000 px) — piège de banc noté ; A90 reste jugé par l'agent
  (molette CDP).
- Dette de banc (07/11) : `ordre-champs` V instable (un carré sur 96 à la limite de tolérance, rouge aussi sur e10bd01
  sans le diff en cause) — à rendre déterministe comme L/V l'ont été (grille), ou seuil sur la forme.
- ColorDrop T5→T9 (07/11, découpage de l'agent suivant la spec § 4, validé) — choix « comme Procreate » : Q3 le geste
  VERTICAL de la goutte règle « Fermer les trous » (dépassement de Procreate, gardé : parade à la main levée qui fuit,
  isolé, retirable) ; Q5 SwatchDrop ne change pas la couleur active ; Q6 une référence masquée compte (badge) ; Q8 une
  zone plus grande que l'écran = fuite (« dézoomez ») en V1 ; Q9 ligne translucide bicolore acceptée ; Q10 aplats opaques.
  T6c (07/11, décision du lead) : le réglage au maintien s'ouvre aussi sur un APLAT (sa couleur pour graine : le seuil
  dit quelles encres bornent la zone, le relâché recolore l'aplat ou remplit la sous-zone) ; sur une LIGNE, option (a) :
  le maintien n'ouvre pas le réglage (une recoloration n'a pas de seuil), un toast court le dit (« Ligne : recoloration,
  sans seuil »), le relâché recolore comme en T4.
- Dette ColorDrop T6c (option (b), tranche à part) : le seuil étend la recoloration aux traits CONNEXES de couleur
  proche (contraste ≤ seuil avec la ligne visée), comme Procreate sur les pixels semblables — une recoloration
  multiple, un pas d'annulation.
- Dette ColorDrop P (08/11, requalifiée par le lead) — L'OUVERTURE DE PLACE SUR 100 000 OBJETS, à MESURER en vrai
  Chrome sur l'Air ; si l'ouverture À CHAUD y dépasse 8,33 ms, on fait les TRANCHES DU HAUT ci-dessous. Aujourd'hui
  mesure déclarée au banc (`banc:colordrop` P, minimum des pires de 5 dépôts).
  - Mesures (headless, charge 12-18, profileur CDP à 20 µs, dépôts chauds) : ouverture 2,9 à 13,6 ms (bruit ×4 :
    préemption, GC), meilleure réponse entière 3,4 ms ; premier dépôt À FROID 21-24 ms (JIT + migration de la
    représentation du champ `order`) ; le ⌘Z/⇧⌘Z du même décalage 2-5 ms. Le coût est CPU, dans la boucle JS
    (`ouvrirCreneauOrdre` : balayage + 100 000 `order` écrits, 3,4-8,3 ms propres ; `decalerObjet` 2,6-4,8 ms) ;
    `ChunkField.decalerOrdres` et `markDirtyLot` < 1 ms chacun.
  - L'APPROCHE (conçue le 08/11) : décaler en tranches de ≤ 2 ms, du HAUT vers le BAS. Invariant : décaler d'abord
    les objets les plus hauts ne change l'ordre relatif d'AUCUNE paire (o → o+2 passent au-dessus de tous les non
    décalés, déjà dessous) — chaque frame intermédiaire montre l'empilement d'avant, aucune tuile à refaire.
    (a) À la réponse du Worker, O(1) : `nextOrder` remonté de 2 d'emblée, geste en phase « ouverture », job rAF.
    (b) Passe 1 en lecture, en tranches : les ids ≥ seuil rangés par bandes d'`order` (comptage par ⌊order⌋, sans
    tri). (c) Passe 2, bande par bande du haut vers le bas : `decalerObjet` (order + porte d'A69) puis les profondeurs
    des chunks de CETTE bande — `ChunkField.decalerOrdres` gagne une borne haute [a ; b[ (zone minée). (d) Dernière
    tranche : `finirCreneau`, UN `markDirtyLot` (l'atomicité disque reste une transaction), la pose de l'aplat dans
    le MÊME pas (`creneau` + `add`). Interruptions (⌘Z, autre goutte, découpe via `nextOrderAbove`, import, export,
    rejeu, fin du geste) : `terminerOuverture()` finit le job d'un bloc (rare, compté par une sonde). Banc : budget
    redevenu assertion (aucune tâche > 8,33 ms du relâché à la pose), empilement relu identique à chaque frame
    intermédiaire ; contre-preuves « job en un bloc » et « bandes du bas vers le haut ». Coût : 70-100 ms de RETARD
    de l'aplat — c'est pourquoi on ne l'écrit qu'au vu de la mesure sur l'Air (le lead, 08/11). Limite : le ⌘Z/⇧⌘Z
    du créneau resterait en un bloc (2-5 ms à 100 000).
  - ÉCARTÉS, motivés : hors du gestionnaire à la rAF suivante (déplace le bloc, ne le borne pas) ; `order`
    fractionnaire sans décalage (la borne est la PROFONDEUR, ≥ 0,6 unité = 4 quanta D24, n°42 : deux aplats
    imbriqués se battraient ; un biais de profondeur réservé aux aplats toucherait tous les chemins de rendu) ;
    décaler le côté le plus petit, vers le bas (sans effet quand le contour est l'objet le plus ancien : rien sous
    0) ; `order` creux pour les traits neufs (avance ×4 vers le plancher de profondeur ~1,2 M, ne règle ni l'existant
    ni l'imbrication profonde).
- Dette ColorDrop T6a (garde passe 2, 07/11) : accroc possible au début d'un pincement en mode armé (« Continuer à
  remplir ») sur planche dense — le premier doigt lance le calcul anticipé de la carte (`commencerLotColorDrop`) avant
  que le second ne fasse du geste une navigation ; piste : différer `commencerLotColorDrop` d'une image au doigt.
- Dette (08/11, garde image-T8a) : un build ANTÉRIEUR qui ouvre une base portant une clef facultative qu'il ne
  connaît pas (ex. `couleur` d'une photo) la réécrit absente à sa première sauvegarde — classe commune à tout champ
  facultatif ajouté. Piste : le chargeur PRÉSERVE les clefs inconnues d'un objet, en une fois pour tous les genres.
- A92 (07/11) : la barre rouverte par la pastille reste dépliée sous un glissé à la main jusqu'à la fin de la
  sélection (Échap / nouvelle sélection la referment) — décision de l'agent, validée.
