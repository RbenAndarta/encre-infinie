# Prompt de reprise — MARATHON vagues 5 → 10 (2026-07-29 → …)

> **ÉTAT au 2026-08-01 (marathon relancé par Reda le 30 juillet : « on
> continue toutes les vagues en loop ») :**
> - **VAGUES 5, 6, 7 ET 8 COMPLÈTES.** v5 : 10/10 sur `vague5-couleurs`
>   (tip `b35e900`, ~15 arbitrages). v6 : 25/25 sur `vague6-selections`
>   (tip `04f4ba4`, rotation du canvas comprise, ~30 arbitrages). v7 :
>   9/9 sur `vague7-exports` (tip `fd28ec5` — PNG/JPEG, .encre
>   écriture/lecture, Galerie multi-document, repères+dossiers+liens #hash,
>   SVG, PDF main-écrit, cadre région/DPI/sélection, image de référence ;
>   44 arbitrages, dossier tests-vague7.md ordre de passage rédigé).
> - **VAGUE 8 COMPLÈTE** sur `vague8-texte` (tip `2a59aee`) : **8 tranches
>   livrées sur 9** — socle de guides + symétrie V/H, symétrie complète
>   (quadrant/radial/rotationnel), grilles 2D/iso/points, perspective 1-3
>   points, Drawing Assist par calque, QuickShape 6 formes sur 6, texte en
>   CONTOUR (parseur TrueType maison, 5 fontes embarquées, import), grain
>   « Texturized ». **La 8.8 (glyphes PLEINS) est REPORTÉE AVEC SON CHIFFRE**
>   (14-22 h, dominées par la dispersion sur 12 sites de re-tessellation,
>   pas par l'algorithmique — commit `1dc29cd`) : c'est une question de gate
>   pour Reda, pas une dette silencieuse. **48 arbitrages** + les 5 décisions
>   de cadrage (A→E) ; dossier de gate rédigé **à la FIN** de
>   `docs/tests-vague8.md` (ordre de passage, 17 questions de gate, réserves,
>   4 défauts pré-existants mesurés). ⚠️ Défaut de numérotation dit dans le
>   dossier : les décisions de cadrage portent aussi 1→5 — les citer par
>   LETTRE, les arbitrages de tranche par numéro.
> - `main` n'a PAS bougé. Le gate global ressenti couvre les vagues **4→8** :
>   dérouler tests-vague4.md → 5 → 6 → 7 → 8, arbitrages groupés (les 53 de
>   la v8 s'ajoutent aux ~110 cumulés à la fin de la v7).
> - Bilans de garde : v5 deux familles récidivistes (transitions non
>   soldées, portée CSS) ; v6 zéro défaut chemin pointeur→pixel sur 24
>   tranches ; v7 UNE famille (« l'état qui survit à son sujet », deux
>   occurrences, une ligne chacune) ; v8 des BLOQUANTS réels et fermés (les
>   deux fontes piégées de la 8.7 ; six violations dont deux bloquantes à la
>   8.9, dont un pic de 16,8 ms à la finalisation du premier trait grainé).
>   La v8 est la première depuis la 4 à toucher l'ingestion du trait (8.5)
>   et le shader du moteur (8.9) : le neutre est resté **bit-identique dans
>   les 3 modes à chaque tranche**, avec contre-preuve — mais c'est là que le
>   gate ressenti de Reda compte le plus.
>
> **REPRISE (deux options)** :
> 1. **Gate global d'abord** (si Reda veut tester) : skill `gate-etape`,
>    dérouler les tests-vagueN.md dans l'ordre, arbitrages groupés ; merge
>    sur `main` SEULEMENT après « c'est bon ».
> 2. **Continuer le marathon** : coller le PROMPT DE MARATHON ci-dessous, en
>    pointant la **vague 9**. **Son plan est DÉJÀ ÉCRIT** :
>    `docs/vague9-tranches.md` (T1→T9 + Liquify scopé, murs chiffrés §3,
>    arbitrages d'autonomie §4 — l'arbitrage-mère : couleur = VECTORIEL,
>    effets = raster) et le squelette `docs/tests-vague9.md`. Commencer par
>    T1 (coquille non destructive + HSB, §2.1 — elle paie toute la
>    plomberie). Branche `vague9-adjustments` chaînée sur `vague8-texte`.
>    ⚠️ Le mur du « raster des calques » (`docs/plan-vagues.md` l.108) est
>    déjà décomposé dans le plan : voie V (T1-T4) sans raster du tout, voie
>    R (T5+) avec ses trois murs chiffrés à T5.
>
> (Réglages inchangés : modèle `fable` = boucle, elle ORCHESTRE et committe,
> ne code jamais src/ ; agents mécaniques = `opus` explicitement ; harnais
> Playwright dans le SCRATCHPAD de session, pas dans le dépôt — chaque
> implémenteur frais croit « ne pas piloter Chrome », le corriger d'entrée.
> L'historique du fichier vit dans git.)

## ⏭️ PROMPT DE REPRISE — APRÈS LA CAMPAGNE DE DURCISSEMENT (2026-08-18, 18 commits)

> À coller après le /clear du 18 août. La campagne autonome demandée par Reda
> (« que je trouve le moins de bugs possible ») a produit 18 commits sur
> `vague10-theme`, 12 bancs au dépôt, 135 cas verts, et les leçons 97 à 109.
> **`main` n'a jamais bougé.**

### CE QUI EST ACQUIS

**Les TROIS bugs signalés par Reda le 18 août, corrigés et mesurés :**
- **n°19, le trait qui sort du cadre** (`ccbd299`) — ce n'était pas la pression
  écrasée : **QuickShape se déclenchait tout seul**, son horloge unique
  confondant « pointe immobile » et « pointeur disparu ». A/B : 81 points /
  4 changements de cap / pression constante AU BIT → 161 / 76 / étendue 0,7.
- **n°20, la zone trop large** (`a8dc459`) — **pas un défaut** : le cadre montre
  la COLONNE de retour à la ligne (460 px figés), pas l'encre. Un repère fin
  montre désormais où finit le texte, avec un PIED qui l'empêche d'être lu
  comme un caret.
- **n°18, le texte posé qui s'arrondit** (`197e6fb`) — le lissage de la main
  levée s'appliquait aux glyphes. Écart **9,000 px → 0 EXACTEMENT** (recopie,
  donc égalité au bit). Contre-preuve : le zigzag témoin garde son empreinte
  `bebf0850` et son lissage de 2,424 px.

**SIX défauts que personne ne cherchait, trouvés par les passes adverses :**
- le lasso ne sélectionnait **RIEN dès 17° de rotation** (`4eb26fe`) — AABB
  monde construite de deux coins d'écran, inversée sous rotation. Antérieur à
  la campagne (vague 6) ;
- le garde `decoupeTransverseUtile` était **DÉSARMÉ** (`f9b7305`) — il ne
  pouvait refuser AUCUNE morsure, sa branche de repli étant du code mort ;
- la lame payait **97 % de son balayage pour rien** (`246c063`) — le garde du
  lasso lui manquait depuis le même jour ;
- un **export pris avec un aperçu armé sortait en BLEU** (`21d2f72`) ;
- la gomme **pelait le mauvais trait** (`41237dc`) — elle comparait des `id` là
  où tout le reste compare l'`order` ;
- le **clic désignait le trait CACHÉ** en multi-calques (`116c19e`).

**Et les DEUX plus graves, trouvés en dernier** (`c044a14`) : après un second
doigt, **la lame COUPAIT** (6 → 11 traits) et **la gomme EFFAÇAIT pendant le
pan** (5 → 4). `cancelStroke` était la porte du second doigt et ne connaissait
que `drawing`.

### DEUX TRANCHES ANNULÉES PAR LA MESURE — NE PAS LES ROUVRIR

- le **repli longitudinal** ne borne rien (201 et 401 tronçons y passent) ;
- un **plafond de morceaux sur la lame** bornerait l'axe le plus petit ET
  demandé par l'utilisateur (642 morceaux → 0 ms).

### RÉSULTATS NÉGATIFS ACQUIS — NE PAS RE-CHERCHER

La lame coupe identiquement sous rotation · les Ciseaux n'ont aucune exposition
(un tap = un trait = 2 morceaux) · la classe « deux coins » est FERMÉE ·
`exactCenterline` va au SVG ET au PDF · il n'existe pas de cinquième lecture de
« qui est dessus » · le facettage des O n'est PAS un point de gate (1,3 à 1,8 px
entre ×100 et ×500, rien au-delà).

### LES DOUZE BANCS

`banc:t3` 11 · `banc:rotation` 13 · `banc:cout-lasso` 6 · `banc:cout-lame` 11 ·
`banc:lame-morceaux` · `banc:texte` 12 · `banc:quickshape` 9 ·
`banc:texte-colonne` 20 · `banc:export-teinte` 7 · `banc:gomme-ordre` 5 ·
`banc:visee-calques` 7 · `banc:gestes` 23. **Tous verts, contre-preuves
tombées.** Harnais au dépôt (`bancs/harnais.mjs`, `bancs/pilote.mjs`) — il ne
meurt plus au /clear.

### CE QUI ATTEND REDA AU GATE

1. **LA SEULE CHOSE BLOQUANTE, 30 SECONDES** : touche `d`, pointe posée sur la
   Wacom, vérifier que `events/s` reste **> 10**. Tout le correctif du n°19
   repose sur cette prémisse matérielle, et **le harnais FABRIQUE le tremblement
   qu'il prétend mesurer** — aucun banc ne peut la prouver.
2. L'alpha à 35 % du repère de colonne sur fond sombre.
3. Les **550 ms** de QuickShape, non sourcées (Procreate est ressenti vers 1 s).
4. Le repère absent pendant la frappe **en mono-ligne seulement** (dès 2 lignes
   il est visible).
5. La **gomme cristallisable** (audit D5) — Procreate le fait aussi.
6. Le **texte DÉJÀ POSÉ** reste arrondi (pas de rétro-application : ce serait
   réécrire ses documents).
7. **QUESTION DE COMPORTEMENT** : un trait verrouillé individuellement est
   intouchable au clic et aux Ciseaux, **mais la gomme l'efface**. Quelle est la
   portée VOULUE du verrou par trait ?
8. Nuance du dernier correctif : un booléen armé PENDANT un tracé de lasso est
   perdu si on pane à deux doigts au milieu.

### LA FILE, PAR ORDRE

1. **La lame DROITE (⌥)** : deux sommets, une arête dont la bbox EST la grille,
   donc le garde ne rend rien. Pas une perte de correction — le gain s'évapore.
   Correctif = supercover DDA ; ⚠️ `grilleAretes` est PARTAGÉE avec le lasso,
   donc re-mesurer `banc:cout-lasso`.
2. **⌘Z ne referme pas le chemin ouvert** (cas 16 de `banc:gestes`, épinglé).
3. **`__encre.entree()`** — spec écrite. ⚠️ 6 des 13 cas exigent le VRAI
   matériel : le harnais ne coalesce JAMAIS. Premier consommateur = une session
   Wacom de Reda.
4. **T4 → T5** (y verser `main.ts:10651`) **→ T6 → T7** de la découpe.
5. Paris non mesurés : ce qui survit à un aperçu armé (⌘S, galerie, rejeu — le
   snapshot écrit le PARENT ENTIER) ; la rafale IndexedDB de 514 traits neufs ;
   l'undo d'une entrée `split` à 448 groupes ; **la réjection de paume**, qui
   n'existe nulle part.

### LES RÈGLES DE CONDUITE, TOUTES PAYÉES CETTE NUIT

- **Ne JAMAIS faire la passe d'une garde adverse à sa place** (n°97) — ça m'a
  coûté un commit à refaire. Si elle se tait, **en convoquer une NEUVE**.
- **Réduire la demande à DEUX QUESTIONS FERMÉES** : huit agents se sont tus sur
  des briefs de cinq points ; ceux qui répondent le font sur une demande courte.
- **Vérifier les implémenteurs en JOUANT LE BANC SOI-MÊME** — cinq ont rendu
  « livré » ou rien du tout sur un banc inchangé.
- **Ne JAMAIS mesurer pendant qu'un agent écrit dans `src/`** (arbre et serveur
  partagés).
- Mesures de perf : **worktree jetable + port propre + `ENCRE_URL` en vraie
  variable d'environnement** (`pilote.mjs` la lit à l'import).
- **Ni le lasso ni la lame ne lisent `getCoalescedEvents`** : un banc fait un
  `await` par sommet, sinon Chrome coalesce et les sommets disparaissent.
- **Un seuil encadre les deux colonnes de SON PROPRE A/B, à SA densité** (n°107)
  — vérification en une phrase : « si je retire le correctif, ce cas rougit-il ? »
- **Chercher la preuve d'EXACTITUDE plutôt que l'absence de contre-exemple**
  (n°108) quand la structure le permet.
- **Écrire l'assertion AVANT le titre du cas** (n°109) — test : « quel bug
  ferait tomber ce cas ? ». Deux tautologies ont été démasquées cette nuit.
- **Une perte déduite d'une LECTURE DE CODE peut être un ensemble VIDE** (n°103)
  — mesurer par ENSEMBLES, jamais par cardinaux, avant de refermer un silence.
  J'ai « corrigé » deux fois un silence inexistant, en ajoutant 674 faux positifs.
- **Corriger un motif à un endroit ne le corrige pas là où il se répète** (n°105)
  — j'ai fermé un défaut et l'ai rouvert quinze lignes après sa description.
- Messages de commit **TOUJOURS en heredoc `<< 'EOF'`** (les accents graves en
  `-m` sont interprétés par le shell).

### LE TABLEAU DE BORD

https://claude.ai/code/artifact/68758b6a-c694-493b-ae0a-6ab5b40c9070
Source : `docs/tableau-de-bord.html` — éditer le bloc `PROJET` (données pures)
puis republier. **Après un /clear, passer cette URL en paramètre `url`**, sinon
un doublon est créé.

## ⏭️ PROMPT DE REPRISE — GATE MANUEL + CHANTIER DÉCOUPE (à coller après le /clear du 2026-08-02 soir, 3ᵉ version)

> Reprise du GATE MANUEL d'Encre Infinie + du CHANTIER DÉCOUPE TRANSVERSE.
> Branche `vague10-theme`, **`main` INTACT** — rien ne merge sans mon
> « c'est bon ». Support de test : `docs/parcours-gate.md` (138 entrées,
> 12 étapes). Registre VIVANT des constats : **`docs/gate-manuel-constats.md`**
> (17 constats + arbitrages + feux verts — le lire EN PREMIER).
>
> **JOURNÉE DU 2026-08-02 — 7 constats fermés à MON ressenti** : l'arrondi ×3
> (`ae2d476`), le spectre 4 modes (`7b5454a`), le drag masqué 3 gestes
> (`8ce0ab1`). Leçons **94-95-96** au registre. Protocole CONFIRMÉ par moi :
> garde adverse BLOQUANTE avant chaque commit (dix défauts attrapés ce jour-là).
>
> **CHANTIER DÉCOUPE TRANSVERSE** (`docs/decoupe-transverse.md` — plan complet,
> arbitrage D « le morceau reste un RUBAN », 8 tranches, murs chiffrés) :
> - **T1 + T2 LIVRÉES** (`0663269`, `d3a7aac`) : `src/transverse.ts`,
>   sections → rubans, oracle au banc, garde RAS deux fois.
> - **Drag masqué LIVRÉ** (`8ce0ab1`) : porte unique `poserMeshDeTrait` (les
>   5 constructeurs de `s.mesh`), bandes de gomme en drag = meshes
>   depth-writers pré-champ, feu vert ressenti.
> - **T3 ÉTAIT EN COURS chez un implémenteur au moment du /clear** : brancher
>   le lasso sur la chaîne transverse. ⚠️ **Vérifier `git status` en arrivant**
>   — un diff T3 partiel peut traîner dans l'arbre : le LIRE ; s'il est
>   substantiel le reprendre, sinon `git checkout -- src/` et relancer un
>   implementeur-canvas frais avec le brief re-dérivable du plan (§ T3 +
>   décisions de garde : fast-path neutre bit-identique, détection candidats
>   par rayon, PREVIEW_MAX AVANT le clip, garde n<2, matérialiser avant tout
>   booléen, garde provisoire des lamelles).
> - Après T3 (gate ressenti : oblique + demi-largeur + **l'HALTÈRE du
>   surligneur à juger** — bulbes 22 px sur corps 11, repli consigné) :
>   T4 (garde d'arc transverse) → T5 (jumeaux lame/ciseaux/booléens) → T6
>   (hygiène strokeHitAt) → **T7 gomme destructive** (bande pendant le geste,
>   matérialisation au relâché ; le symptôme tracé « déposer une sélection sur
>   une zone gommée ne mord plus » = MON test).
>
> **ENSUITE, la file** : 3 petits correctifs (modal Simplifier qui ne se
> referme pas, layout Préférences coupé, pipette qui reste armée) → chantiers
> arbitrés (brosses : bibliothèque + création + Studio dans le bouton Brosse,
> AVEC points d'arrêt stylet ; pipette → panneau couleur ; vol de caméra Van
> Wijk-Nuij) → étapes du parcours NON testées : 2 (naviguer), 10 (ajustements),
> 11 (exports), rotation + Ruler Snap de la 7.
>
> **Murs OUVERTS nommés** : spectre translucide de l'APERÇU (RenderTexture sans
> depth) ; netCut translucide (= le même mur, arbitrages joints, à me poser à
> T4/T5) ; backlog : mesh de masque unique par calque (aDepth par sommet),
> depthMask sur l'encre en glissement (option 3 de la garde).
>
> Méthode inchangée : autopsie au chiffre d'abord, banc réel A/B au stash avec
> CONTRE-PREUVE (un banc vert sans elle ne prouve rien — leçon 96 : le saboter
> avant de le croire), garde adverse bloquante RELANCÉE par message (elle finit
> toujours en veille muette), un commit FR par tranche, leçons au registre.
> Fable orchestre et committe, `implementeur-canvas` (opus) code src/,
> arbitrages d'architecture → `fable-arbitre`.
>
> Bancs : serveur 5173 (le mien), harnais Playwright dans le SCRATCHPAD de
> session — à recréer (`npm i playwright-core`) ; ⚠️ le cache ms-playwright a
> DISPARU : `executablePath = /Applications/Google Chrome.app/Contents/MacOS/
> Google Chrome`, headless. Le verser au dépôt reste le point 11A-4.
>
> **Hors code, en attente** : le NOM (registre Procreate/Illustrator) ; les
> 2 arbitrages anciens (axe du guide à 4 211 %, bandeau enregistrement
> 640×48) ; l'arbitrage reporté « déplacé = devant ? » (consigné avec sa
> contradiction) ; la passe d'icônes (44 glyphes) quand j'envoie ma liste.

## ⏭️ PROMPT DE MARATHON (à coller après le /clear)

```
/loop Marathon vagues 5→10 d'Encre Infinie (décision Reda 2026-07-29,
deadline 23:59) : enchaîne les vagues DANS L'ORDRE 5 (couleurs) →
6 (sélections & transform pro) → 7 (galerie/exports) → 8 → 9 → 10,
tranche par tranche, SANS arrêt pour test manuel. Par tranche : brief
implementeur-canvas (opus) → banc réel A/B → hot-path-guard (opus,
BLOQUANT, relancer pour obtenir le verdict) → micro-deltas → commit FR
par l'orchestrateur. Une branche par vague, chaînée sur la précédente
(vague5-couleurs depuis vague4-sensation, etc.). Dossier de gate
CUMULATIF (un docs/tests-vagueN.md par vague, modèle tests-vague4.md).
JAMAIS de merge sur main. Commence par lire docs/prompts-reprise.md
§ MARATHON en entier, puis CLAUDE.md et docs/vague4-tranches.md
(le modèle de méthode).
```

## § MARATHON — mode d'emploi complet

### État au départ

- **Vague 4 COMPLÈTE : 16/16 tranches** sur `vague4-sensation` (~160
  commits, tip = dossier de gate `ae8a954`+). Vérification finale
  gate-etape 4/4 verte (8 zooms ×2,9·10⁷, point à cheval AU BIT).
  **Son gate ressenti est DIFFÉRÉ** — fusionné dans le gate global.
  Les 21 arbitrages de la 4 restent ouverts (tests-vague4.md § DOSSIER).
- `main` = audit de parité seulement. Ne bouge JAMAIS sans feu vert.
- Le comparatif (`docs/comparatif-procreate.md`) est LA feuille de parité :
  §2 donne le contenu officiel de chaque vague, §1.x les rangées
  détaillées avec preuves, §3 les arbitrages produits (A-H).

### Étape 0 du marathon (~20 min, avant la vague 5)

Verser les **leçons 75+** au registre `docs/lecons-erreurs.md` depuis les
messages de commit de la vague 4 (ils portent tout). Candidats : le champ
témoin en trois temps (contre-preuve d'abord) ; un auto-test qui ÉNUMÈRE a
l'angle mort de ce qu'il garde (dériver de la structure) ; les FRÈRES d'une
structure persistée se gardent par `Required<T>` + balayage nommé ; une
source décrit l'EFFET, pas la SÉLECTION (les règles de détection ne se
déduisent pas d'un calibrage) ; un chiffre d'UI dit TOUTES ses hypothèses
(vitesse ET cadence) ; préparer la DÉCIDABILITÉ avant l'ambiguïté (lecture
matériel posée d'avance). Commit docs, pas de garde nécessaire.

### La méthode par tranche (celle de la vague 4, INCHANGÉE — c'est elle qui a produit 19 passes de garde sans un bloquant en aval)

1. **SOURCE d'abord** : handbook + comparatif + docs EP ; dire ce qu'elle
   contredit du brief et la suivre ; ce qu'elle ne donne pas s'assume et
   s'écrit comme divergence.
2. **Périmètre honnête** : chaque mur NOMMÉ avec son chiffre (la famille
   « alpha par sommet + compositing ordonné » en compte déjà 5) ; une
   tranche peut être PETITE (la 8 et la 16 sont des modèles) ; jamais de
   remplissage.
3. **Neutre = bit-identique prouvé** (A/B au stash, empreintes) ; un trait
   posé ne bouge JAMAIS ; réglages au MODÈLE (bornes exportées, un seul
   état jusqu'au moteur — `geo` étalable, leçon 66 fermée) ; persistance
   localStorage défensive, marque de saleté, écriture aux points de REPOS ;
   tout nouveau réglage PAR BROSSE rejoint la mémoire de brosse (structure
   des 4 frères gardée par `Required<Preset>`).
4. **Banc RÉEL** (harnais Playwright du scratchpad) : états d'entrée
   AFFIRMÉS, contre-preuves, champ témoin pour toute garde, sondes de
   zone, ms réelles, A/B au stash, 3 modes (`?seed=1`, dense, legacy).
5. **Règle UX Reda** : jamais d'état sans indicateur ni sortie ; les refus
   s'ANNONCENT ; les chiffres affichés disent leurs hypothèses.
6. **Garde BLOQUANTE** (`hot-path-guard`, opus) par passes, RELANCÉE pour
   obtenir le verdict (elle finit muette sinon) ; micro-deltas jusqu'au
   « RAS commit » ; les signalements se prennent quand ils sont gratuits.
7. **Commit par l'orchestrateur SEULEMENT**, message FR détaillé (les
   commits de la vague 4 sont le modèle), plan de vague (`docs/
   vagueN-tranches.md`) et tests (`docs/tests-vagueN.md`) tenus à jour.

### Rôles et parallélisme

- **UN SEUL implémenteur à la fois dans `src/`** (un seul arbre). Le
  parallélisme d'ÉCRITURE est interdit — SAUF module strictement neuf et
  disjoint (ex. un exporteur) en worktree, intégré par l'orchestrateur.
- Parallélisme de LECTURE libre : cadrages de la tranche/vague suivante
  par agents pendant que l'implémenteur code ; la garde tourne pendant
  les cadrages. Réutiliser le MÊME implémenteur tant que le tissu est le
  sien (la 4 a tourné avec 4 implémenteurs pour 16 tranches) ; le faire
  tourner quand le sujet change ou que son contexte sature.
- Le cycle de tranche reste l'ÉQUIPE (SendMessage, contexte persistant) —
  pas de Workflow pour le cycle ; Workflows possibles pour les lectures
  massives (cadrage complet d'une vague en parallèle).

### Ordre et contenus (comparatif §2 fait foi)

- **VAGUE 5 — Couleurs avancées** (`vague5-couleurs`) : disque/roue HSB,
  Harmony, Value+hex, History, palettes multiples (Cards/noms), panneau
  détachable, **6 thèmes de canvas EP**. ⚠️ ColorDrop = remplissage de
  RÉGION = l'arbitrage B de l'audit (§3) : MUR à documenter (Clipper2,
  chantier), pas à forcer ; Reference layer pareil.
- **VAGUE 6 — Sélections & transform pro** (`vague6-selections`) — LA
  LOURDE, découper fin : clic-sélection + Select Behind (prérequis : la
  teinte de sélection VISIBLE — arbitrage en attente, le régler d'abord),
  4 modes + booléens Add/Remove/Invert, Feather, hachures, **Ciseaux**
  (coupe en un point), **Join**, **Arrange**, verrou de calque, Simplify,
  **snapping/Magnetics + Ruler Snap** (reporté de la 4, conception au
  comparatif), Compress ZIndexes, gomme multi-calques, **CUTTER démergé
  et refait** (branche `outil-cutter` en référence, leçons 65-69, dette
  chiffrée plan-vagues § vague 6), **ROTATION du canvas** (proposition
  complète : vague4-tranches ligne 12b — chantier moteur, 3-4 tranches :
  angle caméra → culling AABB → gestes/UI → tuiles).
- **VAGUE 7 — Galerie, format natif & exports** (`vague7-exports`) : LE
  manque n°1 de l'audit (aucun export d'aucun format). PNG/JPEG d'abord,
  format natif export/import (fichier), SVG, PDF vectoriel (chantier —
  scoper honnêtement), import d'images, **bookmarks + dossiers** (la
  décision d'ANCRAGE d'abord — audit §3.E, précision à zoom extrême),
  Galerie multi-document, crop/resize.
- **VAGUE 8 — Texte & guides** (`vague8-texte`) — **FAITE**, 8/9, tip
  `2a59aee`. Les murs annoncés au cadrage ont tous été NOMMÉS avec leur
  chiffre plutôt que forcés : glyphes pleins = 8.8 reportée (14-22 h) ;
  grains *Moving*/Shape Source/Dual Brush = second tessellateur, donc une
  vague (seul le grain « Texturized » était à notre portée, et il est
  livré) ; second doigt de QuickShape et mode Edit Shape = non livrés,
  raisons écrites.
- **VAGUE 9 — Adjustments** (`docs/plan-vagues.md` l.108) — **PROCHAIN
  CHANTIER, plan DÉJÀ ÉCRIT** (`docs/vague9-tranches.md`, 428 l. : T1→T9,
  murs chiffrés, Liquify scopé non promis, Clone hors vague). Voie V
  (vectoriel, T1-T4 = la promesse de la vague) : coquille non destructive +
  HSB, Color Balance+Invert, Curves+histogramme pondéré par l'aire d'encre,
  Gradient Map. Voie R (raster, T5-T9) : socle fxRT + Gaussian Blur (les 3
  murs mesurés là), Motion/Sharpen/Noise, Bloom/Chromatic, Perspective
  Blur/Halftone/Glitch, mode Pencil ; interaction « glisser = valeur % » ;
  Liquify/Clone en phase ultérieure. Chiffrer les murs de compositing
  AVANT de promettre, comme la 8.8.
- **VAGUE 10 — Polish & préférences** : mode clair, gaucher, sidebar
  configurable, Gesture Controls, Rapid Undo Delay, aide, i18n — et y
  RAPATRIER les réglages « en attendant les Préférences » (courbe
  globale 4.4, prédiction 4.14…).

### Gestion du temps (deadline 23:59)

- **La barre de qualité ne baisse JAMAIS pour la vitesse.** Le levier de
  débit, ce sont des tranches plus GROSSES (un sous-système cohérent = une
  tranche) et le pipeline cadrage/garde — pas moins de preuves.
- Une tranche committée est FINIE ; à 23:59 on s'arrête proprement où on
  est (plans et dossiers à jour en permanence — l'arrêt est gracieux par
  construction).
- Un chantier découvert > 2h (rotation, PDF vectoriel, Liquify…) se
  DÉCOUPE ou se REPORTE avec chiffre, comme la 12b — jamais bâclé.
- Prévision honnête donnée à Reda : au grain vague-4, 13h30 ≈ 12-15
  tranches ; vagues 5-7 solides prioritaires, 8-10 si le terrain le
  permet. Point d'étape à Reda environ toutes les 2 vagues (bref).

### Règle d'or (adaptée au marathon, décision Reda)

L'arrêt par tranche pour test manuel est SUSPENDU jusqu'à la fin du
marathon. Le filet technique par tranche reste ENTIER (protocole-modif,
garde bloquante, banc, un commit par tranche). **Le GATE GLOBAL final
couvrira les vagues 4 → N : rien, absolument rien, ne merge sur `main`
sans le « c'est bon » ressenti de Reda.**

## ⏭️ CAMPAGNE 20H « FINALISER » (2026-08-19, GO de Reda — loop + ultracode)

**Objectif** : à H+20 il ne reste QUE le gate manuel de Reda entre l'app et le
merge. Plan RÉVISÉ (décision Reda : « on a 20 h pour TOUT faire ») :
H0-2 Rampe (atterrir arete-v2 + clamp zoom 10^11 + lame droite ⌥ + ⌘Z referme
+ verrou complet + QuickShape 1 000 ms) → H2-5 **zoom phase 1** (ré-ancrage →
10^15, workflow 5-gardes) → H5-11 **zoom PHASE 2 + 2b DANS LE RUN** (hiérarchie
SANS PLAFOND : exposant entier composé, drawZoom composé = dessiner à profondeur
arbitraire, .encre rétro-compatible, banc > 10^308 avec téléportation) → H11-16
découpe T4→T6 puis **T7 gomme destructive** → H16-19 paris + tous bancs machine
au repos → H19-20 dossier de gate GLOBAL. Règle de sortie : un bloc qui déborde
déborde en HEURES, jamais en qualité (gardes bloquantes maintenues) ; chaque
préfixe de tranches laisse l'app SAINE. HORS RUN (exigent la Wacom ou trop
gros) : glyphes pleins, réjection de paume, __encre.entree().

**RÉVISÉ DEUX FOIS — décisions finales de Reda** (cddc4cc puis contre-ordre) :
**VERROU COMPLET** — un trait verrouillé résiste AUSSI à la gomme (code :
`eraseAt` teste `estVerrouille` dans ses DEUX branches, cas de banc à deux
moitiés ; le commentaire de `pileSousPointe` devient vrai tel quel) ;
**QuickShape 550 → 1 000 ms** (source : décision Reda 2026-08-19, ressenti
Procreate ~1 s — adapter `banc:quickshape`) ; gomme cristallisable GARDÉE.

**Règles du run** : un seul écrivain src/ · rapports d'agents EN FICHIERS ·
patchs figés + blobs avant garde · gardes bloquantes, réserves parquées ·
créneaux de mesure sérialisés · un commit par tranche · JAMAIS de merge main ·
workflows 5-gardes réservés aux tranches moteur · notifications téléphone aux
jalons · caffeinate armé.

---

## § AUDIT POST-CAMPAGNE ZOOM∞ (2026-08-20) — prompt de reprise après /clear

La campagne ZOOM∞+brosses+design est ATTERRIE : 16 commits sur `vague10-theme`
jusqu'à `e0fec4b` (T3 clip — l'encre revient à 10^15), `main` INTACT, tout
gardé en bloquant. Reda a demandé la pause-audit. Coller ceci après /clear :

> AUDIT DE LA CAMPAGNE ZOOM∞ — GO audit (décision Reda). Lis d'abord :
> (1) la mémoire `encre-campagne-zoom-infini` (index auto-chargé),
> (2) l'état qui fait foi et TOUS les rapports/verdicts des deux campagnes,
> archivés dans le dépôt : `docs/archives-campagnes/` (le scratchpad /tmp est
> mort au redémarrage du Mac — décision Reda 2026-08-20) → ETAT-PAUSE-AUDIT.md,
> rapport-t3clip.md, verdict-garde-t3clip.md, JETON-MESURE.md (protocole de
> mesure À RECRÉER au nouveau scratchpad), rapport-t2b2-table.md ; le jalon
> T2b-2 y est aussi (t2b2.patch + t2b2.patch.SHAS.txt), de même que les
> sources des artifacts (atterrissage-zoom.html, gen-pupitre.mjs, design/).
> Les worktrees /tmp ont été retirés proprement (campagne close, zéro stale).
> (3) docs/lecons-erreurs.md. Puis lance le WORKFLOW ULTRACODE d'audit sur
> les 4 dimensions validées (artifact « Atterrissage Zoom ∞ » a72ea325) :
> coutures inter-tranches de main.ts · chemin chaud pointeur→pixel (passe
> GLOBALE, 16 commits sans) · prose-vs-code (dossiers/commentaires vs
> comportement) · honnêteté des bancs PAR SABOTAGE (casser ce que chaque cas
> de garde prétend garder, vérifier qu'il rougit — méthode leçon de la nuit).
> Chaque constat adversarialement vérifié avant de remonter. Livrable :
> liste courte de constats CONFIRMÉS avec preuves, à Reda. RÈGLES : lecture
> seule sur src/ (aucun correctif sans GO de Reda), jeton matériel pour toute
> mesure, git apply -3 jamais cp, JAMAIS de merge main, port 5173 = Reda.
> APRÈS l'audit : les correctifs éventuels puis la reprise (T2b-2 : rejouer
> les bancs sur l'arbre rebasé D'ABORD — jalon 2dfa0cff jamais mesuré).


---

## § CHANTIER ZOOM SANS PLAFOND — reprise post-/clear (2026-08-21 soir, PASSAGE À FABLE 5 MAX)

Décision Reda : tout le reste du chantier en FABLE 5 MAX, agents Fable compris
(implémenteurs ET gardes — sur un bug de précision, la garde est du niveau de
l'auteur). Coller ceci après /clear :

> CHANTIER ZOOM SANS PLAFOND, reprise (GO Reda, tout en Fable max). Lis
> d'abord : (1) la mémoire auto-chargée (`encre-campagne-zoom-infini` +
> `encre-zoom-profond`), (2) docs/dettes-zoom-phase2.md (LE registre — A/B/C,
> B13-B22), (3) docs/archives-campagnes/chantier-zoom-t2b2/ : les rapports
> T1→T4, plan-t4 (+ son patch NON COMMITTÉ), rejeu, enquête parasites, et LES
> TROIS VERDICTS (verdict-garde-plan-t4-src.md / verdict-garde-plan-t4-banc.md /
> rapport-enquete-parasites.md), (4) docs/lecons-erreurs.md (126-128) et
> docs/protocole-modif.md. ÉTAT : LA LEVÉE EST COMMITTÉE (66a8039, T2b-2
> COMPLET — l'encre naît dans le nœud du regard) ; `main` INTACT ; tout sur
> vague10-theme.
>
> CHANTIER 1 — LE BUG DE REDA (priorité, ressenti souverain) : zoomer dans de
> l'encre noire PLEINE fait apparaître le FOND dès ×4,2e9. Ses repères dans
> SON document (IndexedDB, port 5173) : « encre noir normal ca » ×4,7e8 sain ·
> « bug 2 dans encoire » ×4,2e9 le fond apparaît · « bug » ×7,1e12. L'ENQUÊTE
> A TRANCHÉ (rapport archivé) : PAS de régression — le constat n°22 est réparé
> (100 % de structure à tous les paliers 10^3→10^15, bord d'un trait isolé
> parfait à 10^15). LA PISTE SÉRIEUSE = LE PLAFOND LOUPE_MAX = 24 : sur un
> faisceau dense (41 traits au même point — un pâté noir EST ce cas),
> plafondAtteint dès ×10^6, 17 traits jamais ré-ancrés, erreurPx 2,5e8 px à
> 7,1e12 (contre 5,7e-4 quand 6 traits suffisent) ; l'ordre des candidats est
> celui de la quadtree, sans préférence pour le centre du regard. NON PROUVÉ
> visuellement (la mesure suivante est courte : prouver que les 17 non-loupés
> produisent SES bandes, sur un pâté dense, par export). Découverte annexe :
> un REPÈRE téléporte AU-DELÀ de la butée (allerA → setters sans plafond) —
> son ×7,1e12 sur un document borné à ~1e11 vient probablement de là ; le
> 1er cran de molette après ramène brutalement à la butée (à vérifier).
> A/B FINAL (addendum au rapport archivé) : 5 montages × 2 arbres (près/
> loin de l'origine avec rebasage réel/dense 60 traits plafond saturé/
> multi-échelles drawZoom 1·71·1e4/téléportation sur SES repères frame par
> frame) = 10 tables à 100 % d'encre — LE SYMPTÔME NE SE REPRODUIT PAS EN
> HEADLESS. Cinq hypothèses écartées ; T2b-2 a AMÉLIORÉ la précision de
> 8 ordres. PISTE RESTANTE : le RASTÉRISEUR/GPU de la machine de Reda
> (famille du constat n°23 : l'écran montre ce que l'extract ne rend pas) ;
> non couverts aussi : document chargé d'IndexedDB, calques opacité/fusion/
> masque, gomme, ?legacy=1, épaisseur verrouillée. CE QUI TRANCHE (demande
> À REDA, pas une mesure de plus) : depuis SON navigateur au repère
> « bug 2 » — (a) une capture d'écran, (b) la ligne loupe du HUD (touche d),
> (c) `__encre.reancrage().precision` en console ; ou son export .encre pour
> rejouer son cas exact. Avec (a)+(b)+(c) : une minute pour dire si c'est le
> plafond, la fenêtre de clip (dette A3, confirmée bénigne au registre) ou
> le rastériseur. Les 4 chemins où le n°22 pur revient (rapport volet 1) :
> thicknessLocked sans loupe, plafond 24, farMode, fenêtre 16 écrans.
>
> CHANTIER 2 — plan-t4 (T4 du plan : 2b exact + la borne tombe, 10^40 mesuré,
> 2 constantes retirées dont MAX_ZOOM) : GELÉ NON COMMITTÉ — patch =
> chantier-zoom-t2b2/plan-t4-NON-COMMITTE.patch (sha dbc20487…, base 66a8039,
> apply --check vert), rapport + SHAS à côté. LES DEUX GARDES ONT RENDU :
> v2 À FAIRE (agent Fable) avec, DANS L'ORDRE DES VERDICTS ARCHIVÉS —
> src (3) : prose RATIO_MAX/dossier de gate qui décrit MAX_ZOOM disparue ·
> LE GARDE DE DOMAINE SUR LE PRODUIT dans majPlafondZoom (RATIO_MAX ×
> maxDrawZoomDoc déborde à l'étage ~30 → plafondZoom Infinity → butée n°22
> désarmée en silence, UNE ligne) · le toast du mur de domaine qui formate
> buteeEffective (récidive du 19/08) ; banc (2 BLOQUANTS) : l'état « ⌛ ROUGE
> CONNU (B20) » dans le harnais (4e état, compté à part, qui CRIE quand il
> passe — sans lui banc:profondeur naît rouge-normalisé) · le verdict qui
> BASCULE sur banc:zoom-profond (KO→OK instrument farMode = 3e confirmation
> du correctif d'export, à déclarer/attribuer, pas « aucun changement ») ;
> + C1 (2 runs : MAX_ZOOM restaurée sur banc:profondeur, clamp-zoom modifié
> sur l'arbre NU), C3/C6 avant archives (sonde hors navigateur sans empreinte
> ni « décale de 7 px » ; l'oracle n°10 de l'en-tête du banc), C2/C4/C5/C7/C8/
> C9 et les 4 mineurs src au fil de la v2. PUIS commit.
>
> L'ARBITRAGE B21 — À PRÉSENTER À REDA AVANT LE COMMIT de plan-t4 (décision
> de ressenti) : à la bascule, l'encre ANCIENNE devient de l'UNI exact au
> lieu d'un bord navigable. CHIFFRE RAFFINÉ PAR LA GARDE SRC (change
> l'arbitrage) : flanc = r×2,88e-8 mais CALOTTE = r×5,35e-4 — 4,3 ordres
> d'écart ; le remède (a) du rapport (seuil 2^22) ne règle QUE le flanc, le
> saut resterait visible en plongeant sur un BOUT de trait (~2 200 px par
> unité de rayon) ; un seuil tenant les calottes ≈ 200 pour r=9 px (autre
> régime). (a) et (b) ne sont PAS indépendants. Partir de ces chiffres.
>
> PUIS : T5 du plan (téléportation & repères profonds — Pose.nd, allerA,
> profondeur affichée, retour racine ; la seule voie vers >10^308 ; NOTE :
> la découverte « les repères franchissent la butée » ci-dessus appartient à
> ce chantier) et T6 (proxy de nœud + 4 modes + garde + banc 10^400/10^1000).
> docs/zoom-profond.md § 6.10 fait foi. Dettes à solder en route : A1 (rite
> de rebasage — 3 détenteurs manquants), A2 (vider() laisse node orphelin),
> B13 (cadre de sélection profond) + B16 (aperçu de découpe +
> layoutStrokeXform — 3 équilibres par accident), B20 (rechargement à 10^40 :
> caméra recrée sa propre chaîne — changer le SENS de 3 champs du format).
>
> RÈGLES INCHANGÉES : port 5173 = REDA (ne jamais y toucher ; y relancer
> `npm run dev` s'il est mort) ; JAMAIS de merge main ; git apply -3 jamais
> cp ; un commit par tranche gardé en BLOQUANT (2 gardes pour les tranches
> moteur : hot-path + adverse de banc) ; JETON-MESURE.md à RECRÉER au nouveau
> scratchpad (copie : docs/archives-campagnes/JETON-MESURE.md) ; manifeste
> 5 empreintes (sortie, banc, src joué, idle, CWD) + un-sha-par-sortie ;
> bancs joués AUSSI depuis le chemin à espaces (n°128) ; monde ordinaire
> bit-identique à chaque tranche ; aucun 10^N en dur ; les rouges connus
> se MARQUENT (« ⌛ ROUGE CONNU (Bxx) »), jamais ne se normalisent.
