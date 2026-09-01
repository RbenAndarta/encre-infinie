# Bloc 0 — le pupitre joué à la place de Reda

Campagne de finalisation, 2026-09-02 00:00. Branche `vague10-theme`, serveur des bancs sur
le port 5174 (le 5173 de Reda n'a jamais été piloté), tout dessin en `?seed=N`.

## Le résultat en une ligne

**73/73 lignes portent un verdict avec preuve, 0 sans preuve** (`node bancs/pupitre-joue.mjs --verif`) :
52 OK · 3 KO · 18 à la main de Reda. Les 9 arbitrages portent une proposition.

| régime | lignes |
|---|---:|
| SCRIPTÉ (harnais CDP headless, captures regardées par l'agent) | 56 |
| CHROME-RÉEL (même parcours, `ENCRE_HEADED=1` : vraie fenêtre, GPU de cette machine) | 3 |
| MAIN (réservé à Reda : Tablette, ressenti, A.2) | 14 |

## Comment ça a été joué

- **Instrument** : champ `joue` par ligne du pupitre (`docs/pupitre-de-gate.html`, table `JOUE`
  versée par `bancs/pupitre-joue.mjs`), bandeau par carte, filtre « Ce qui reste à ta main »,
  § « JOUÉ PAR LA CAMPAGNE » dans le compte-rendu copiable.
- **Runner** : `bancs/parcours.mjs` + un fichier par onglet dans `bancs/parcours/` (8 onglets +
  `constats.mjs`), verdicts dans `joue/<ID>.json`, captures dans `captures/`.
- **Workflow** : 8 agents (un par onglet) + 1 agent constats n°28/29, puis un agent de REJEU par KO
  avant de le retenir (4 rejeux : 3 confirmés, 1 réfuté). 13 agents, 63 minutes.
- **Chrome réel** : M1-M3 (les deux « risques machine de Reda » de la vague 10) rejoués dans une
  vraie fenêtre sur ce MacBook : **60 fps** stables dézoomé sur 8 000 traits (rAF 16,6 ms, tick 0,8 ms),
  rejeu vidéo **123 images / 4,2 s, écart max 50 ms** (contre 798 ms en headless), compositeur invisible
  dans la cadence (Δ 0,1 ms panneau ouvert/fermé). Les deux risques sont FERMÉS.

## Les KO retenus (chacun rejoué seul par un second agent)

| id | ce qui casse | repro | fichier soupçonné | suite |
|---|---|---|---|---|
| J9 | Export PNG de la vue : trait frais rouge 109 px à l'écran, **0 px** dans l'export (cible de rendu sans tampon de profondeur) | `bancs/parcours.mjs --onglet jour --test J9` | `src/exporter.ts` (extract sans depth) | = dette **B54**, bloc 2/4 |
| V9 | Sous un ajustement HSB, **Échap ne fait rien** si le focus est resté sur un curseur de la sidebar (`#curseur-taille`) ; la barre annonce « Échap = annuler » | `--onglet vagues --test V9` | `src/main.ts` keydown : garde INPUT sort avant la branche Escape | bloc 2 |
| D111 | Coupe d'un aplat au lasso tremblé : la **pointe effilée** (rayon 0) est classée HORS lasso → résidu de 2 points par trait | `--onglet outils --test D111` | `src/transverse.ts` rubansDepuisSections (section [0,0] écartée de `dedans`) | bloc 2 |
| N28 | Constat n°28 REPRODUIT : le **nœud JAUNE** (cadre seul) est au-dessus du vert et s'attrape en premier ; il tourne le cadre de −25°, le champ affiche −25°, l'encre reste droite et SORT du cadre — sans indicateur | `--onglet constats --test N28` | `src/main.ts` updateXform 'boxrot', handlePositions, syncAngleBox | bloc 2 |
| N29 | Constat n°29 (a) REPRODUIT : pendant le glisser, le mesh individuel du trait Alpha-Lock perd son blend → pavé plein (66 % de la fenêtre) ; (b) « en aveugle » **NON reproduit** (l'aperçu suit à +153 px) | `--onglet constats --test N29` | `src/main.ts` poserMeshDeTrait / meshFromGeo (pas de blendMode alpha-lock) | bloc 2 ; (b) à revoir avec Reda sur SON document |
| N30 | Constat n°30 : Entrée ne valide/désélectionne pas (demande) | `--test N30` | keydown global | bloc 2 |
| N32 | Constat n°32 : on dessine avec le popover brosses/couleur ouvert (demande) | `--test N32` | pointerdown de dessin + togglePopover | bloc 2 |

**Réfuté** : D31 — le bout des Ciseaux est TRANCHÉ NET (T20 netCut), c'est le texte du pupitre et
`rapport-t5.md` qui disaient « rond » ; le pupitre est corrigé.

## Ce que les agents ont relevé en jouant (à lire par Reda)

- **Pupitre périmé, corrigé** : D31 (bout net), D42 et R1 (la gomme pixel respecte le verrou depuis T7),
  R5 et R12 rendus « OK au sens ni pire » avec note (textes du dossier § 4.1-5, 4.2-5 à réécrire).
- **A1** : le trait refait par ⇧⌘Z apparaît **hachuré** 2-3 frames (~30-60 ms) après le redo, puis plein
  (captures A1-undo / A1-redo-f4). Transitoire de recuisson ; seul ton écran dit si ça clignote.
- **J3** : ouvrir Actions referme Repères (exclusion des popovers) — la fiche décrit un geste impossible
  tel quel ; l'import a été rejoué par le champ de fichier directement.
- **J8** : l'overlay `d` se dessine PAR-DESSUS le panneau Repères (badge « é1 » illisible overlay allumé).
- **Réserves** : en mode Lasso le chemin reste OUVERT après le geste ; « Ajouter » semble REMPLACER tant
  qu'on n'a pas fermé au ⏎ — question UX pour C.8.
- **Instrument** : les curseurs de la sidebar gardent le focus (raccourcis neutralisés jusqu'à un blur) —
  c'est la cause de V9 et un piège pour tout humain aussi.

## Ce qui reste à ta main (18 lignes)

Tout l'onglet **Tablette** (12, dont T2 et T6 = questions avec proposition), **A.2** (prémisse Wacom),
et les lignes de ressenti que les agents ont jouées sur le mesurable en te laissant le jugement
(notées dans leur `note`). Chaque ligne MAIN porte une **consigne prête à jouer** (URL, geste, ce qui
est « bon ») : c'est le script de la session iPad + Wacom.

## Table complète (une ligne par objet du pupitre)

| id | onglet | régime | verdict | preuve |
|---|---|---|---|---|
| A1 | depart | SCRIPTÉ | OK | 8 traits stylet + 1 semé (pression 0.12→0.90), zoom ×3.8 puis ×0,75⁶, pan 363 px, ⌘Z 9→7→8, calque neuf porteur, 0 erreur page |
| A2 | depart | MAIN | MAIN | MAIN — Prémisse MATÉRIELLE : une pointe Wacom posée et immobile doit continuer d'émettre des pointermove (> 10 events/s). Le harnais CDP FABRIQUE le t |
| J1 | jour | SCRIPTÉ | OK | panneau défilé de 171 px, 7 étapes : écart max 1 px ; « Repère 14 » déposée à l’index 0 annoncé par le pointillé ; capture glisser : fantôme sous le c |
| J2 | jour | SCRIPTÉ | OK | 4 interruptions, document inchangé et 0 fantôme/pointillé à chaque fois (Échap ok · fermeture ok · dehors ok · calques ok) ; un glisser mené à terme d |
| J3 | jour | SCRIPTÉ | OK | 4 repères puis import (.encre patché) par #exp-fichier : liste = document [KA,KB,KC,KD], 1 entête de dossier, 0 rangée périmée, rangées vivantes (glis |
| J4 | jour | SCRIPTÉ | OK | import (caméra fichier 12345/6789/×2) → caméra déplacée (12852.8, 7095.6) → 🏠 Session ramène à (12345, 6789) ×2 ; 🐣 = premier trait ; 🌍 = touche f  |
| J5 | jour | SCRIPTÉ | OK | A écrivain (verrou) ; 2e onglet : lectureSeule, bandeau « Enregistrement suspendu — ton travail n'… », geste refusé (toast Lecture seule), base au bit |
| J6 | jour | SCRIPTÉ | OK | ro : lectureSeule, verrou non pris (un onglet ouvert après devient écrivain), dessin refusé (toast Lecture seule), pan Δx 480, zoom ×1→×2, panneau ouv |
| J7 | jour | SCRIPTÉ | OK | lecteur (bandeau, 2 boutons) → A fermé → clic Recharger → enabled, verrou détenu, bandeau caché, 1 trait chargé, puis un trait écrit (2 en base) ; cap |
| J8 | jour | SCRIPTÉ | OK | overlay d « 0 (racine) ·… » → 100 crans → « 1 · zoom local ×1.14… » ; repère badge é1 (nd 1) ; f → racine ; clic = saut net (pose = cible frame 1) ; m |
| J9 | jour | SCRIPTÉ | KO | montage B54 (ancien sous loupe, zoom ×1.0e+6, papier #f7f5f0) : trait frais rouge (order 3 > 2) → ÉCRAN 109 px, EXPORT PNG 0 px (export = encre sur 20 |
| D11 | outils | SCRIPTÉ | OK | transverse armée, 3 morceaux, pris glissé de 300 px ; plans {"dS":[0.8320508314765227,-0.5546993905163653],"dE":[0.832050684986434,-0.5546996102518966 |
| D12 | outils | SCRIPTÉ | OK | Échap = parent entier ; coupe réelle ×50 : coupure 1 papier 0/autre 0, coupure 2 papier 0/autre 0 ; captures regardées |
| D13 | outils | SCRIPTÉ | OK | transverse, demi-ruban glissé, bouts droits (plans [[1,0],[1,0]]) ; capture regardée : /Users/redabenlaid/Bureau - MacBook Air de Reda/endless paper/d |
| D14 | outils | SCRIPTÉ | OK | encre 23608 → 23692 (0.36 %), 2 morceaux ; capture regardée : /Users/redabenlaid/Bureau - MacBook Air de Reda/endless paper/docs/archives-campagnes/ca |
| D15 | outils | SCRIPTÉ | OK | longitudinal, 3 morceaux sans plan, encre 0 % ; capture regardée : /Users/redabenlaid/Bureau - MacBook Air de Reda/endless paper/docs/archives-campagn |
| D16 | outils | SCRIPTÉ | OK | empreinte identique après ×50, ⌘Z/⇧⌘Z et .encre (2220 o) ; encre 2879→2879 ; capture regardée : /Users/redabenlaid/Bureau - MacBook Air de Reda/endles |
| D17 | outils | SCRIPTÉ | OK | dense (2561 traits) : lasso 9 ms (seuil 200 = 2×91) ; legacy : 3 morceaux, 0 erreur ; capture regardée : /Users/redabenlaid/Bureau - MacBook Air de Re |
| D18 | outils | SCRIPTÉ | OK | arc flèche 28 px, lasso oblique : ×50 papier 0/0, non pleins 0/0 ; captures regardées |
| D19 | outils | SCRIPTÉ | OK | 4 morceaux, encre +2.48 % (résidu de débord, pas de destruction) ; faces de coupe ×50 regardées (2 captures) + /Users/redabenlaid/Bureau - MacBook Air |
| D110 | outils | SCRIPTÉ | OK | pinceau 8, bords à 114/27° : suit le bord gauche ; repli perpendiculaire (Q4) (écarts [[0,87.7],[24.2,63.4]]) ; captures regardées : /Users/redabenlai |
| D111 | outils | SCRIPTÉ | KO | 6 découpes, 24 morceaux, encre 2.35 %, 6 résidu(s) de pointe (2 pts, x ≈ 833) + 4 copeaux légitimes ; oracle : effilé 1 ruban dehors parasite, témoin  |
| D21 | outils | SCRIPTÉ | OK | lame droite 2 sommets, 18 tranchés, garde 4.8 % (≤ 25), scan 6 ms, tâche max 0 ms ; capture : /Users/redabenlaid/Bureau - MacBook Air de Reda/endless  |
| D31 | outils | SCRIPTÉ | OK | tap → 2 morceaux sans plan fourni (cap false), coupe en place invisible (189/189 px d’encre en colonne de coupure) ; bout TRANCHÉ NET : étalement 0 px |
| D41 | outils | SCRIPTÉ | OK | verrouillé : ids inchangés ; déverrouillé : 1 disparu ; captures : /Users/redabenlaid/Bureau - MacBook Air de Reda/endless paper/docs/archives-campagn |
| D42 | outils | SCRIPTÉ | OK | la gomme pixel ne passe PLUS (R1 fermée par la gomme destructive) : 0 trait erase, encre 12135 → 12135, gomme() {"candidats":0,"refus":null} ; capture |
| D51 | outils | SCRIPTÉ | OK | non cristallisé à 450 ms, cristallisé avant 2 000 ms (forme "ellipse") ; capture : /Users/redabenlaid/Bureau - MacBook Air de Reda/endless paper/docs/ |
| D52 | outils | SCRIPTÉ | OK | 6 px/s : pas de forme ; 1 px/s : forme "line" ; capture : /Users/redabenlaid/Bureau - MacBook Air de Reda/endless paper/docs/archives-campagnes/campag |
| D61 | outils | SCRIPTÉ | OK | mur 10^11 annoncé, ré-armé après ÷3.2 ; au mur : 1024000 encre / 0 papier / 0 autre ; captures regardées : /Users/redabenlaid/Bureau - MacBook Air de  |
| D62 | outils | SCRIPTÉ | OK | f : cadré tzoom 1.8e+2, butée false, aucun toast ; capture : /Users/redabenlaid/Bureau - MacBook Air de Reda/endless paper/docs/archives-campagnes/cam |
| D71 | outils | SCRIPTÉ | OK | 3 sommets → ⌘Z → chemin null, trait annulé, toast {"visible":false,"texte":"Chemin ouvert : tape pour poser des sommets, le premier nœud ou ⏎ ferme, É |
| D72 | outils | SCRIPTÉ | OK | canUndo faux, 3 sommets → ⌘Z → 3 sommets ; capture : /Users/redabenlaid/Bureau - MacBook Air de Reda/endless paper/docs/archives-campagnes/campagne-fi |
| D81 | outils | MAIN | MAIN | MAIN — Réjection de paume = matériel tactile réel (iPad / convertible) ; le MacBook Air et la Wacom n’ont pas de contacts touch. Le câblage est joué p |
| D82 | outils | MAIN | MAIN | MAIN — Seconde paume consécutive, stylet toujours posé : matériel tactile réel. banc-paume joue la variante synthétique (le drapeau ne se ré-arme plus |
| D83 | outils | MAIN | MAIN | MAIN — Tap à deux doigts sans stylet : exige un écran tactile. banc-paume (cas D et G) prouve le câblage synthétique (2 doigts = undo, 3 doigts = redo |
| D91 | outils | SCRIPTÉ | OK | persistance vivante, 4 transactions complètes, bandeau jamais visible sur 111 lectures (~12 s, 24 traits) ; capture : /Users/redabenlaid/Bureau - MacB |
| D92 | outils | SCRIPTÉ | OK | transitoire vu puis effacé ; fatal écrase (« Enregistrement suspendu — ton travail n'est plus sauvegardé ») ; reste fatal après ; capture : /Users/red |
| C2 | durcissement | SCRIPTÉ | MAIN | Carbon (#16161a) · repère tracé à x=500 px, couverture 0.349 (≈ 1 px × 0,35, cadre 1.349) teinte accent · capture C2-sombre : « assez visible ? trop ? |
| C4 | durcissement | SCRIPTÉ | MAIN | mono : PRÉSENT en mono-ligne pendant la frappe (la prémisse « absent » est périmée : le pied a remplacé l’exclusion du caret) · Home → présent · 2 lig |
| C6 | durcissement | SCRIPTÉ | MAIN | neuf : écart 0 exact (L/E/V, 7/13/8 pts) · ancien sans drapeau : 7.29/7.29/4.666 px arrondis · .encre garde le drapeau · captures C6-ancien-arrondi /  |
| C8 | durcissement | SCRIPTÉ | MAIN | référence : Ajouter + lasso → sélection 1→2 (compo OK) · interrompu : arme add → null au 2ᵉ doigt, bouton éteint, vue déplacée de 1087 px, sélection r |
| V4 | vagues | SCRIPTÉ | OK | trait 33 pts pression 0.6 ; ⌘Z/⇧⌘Z 1→1→2 ; zoom ×3.8 ; QuickShape écart 0 px ; ⌘Z abandonne le chemin (D.7.1) et l’épargne sur pile vide (D.7.2) |
| V5 | vagues | SCRIPTÉ | OK | sélecteur ouvert/fermé ; hexa #e63946 → trait #e63946 ; pipette 2 lecture → #1c1c1e ; auto-tests 0 échec ; 3 traits posés |
| V6 | vagues | SCRIPTÉ | OK | lasso → sél 1 ; glisser dy -150 ; Échap 0 ; à cheval : 1 en attente sans mutation → 1 morceau(x) ; ⌘Z ×1 → 2 ; transport ok |
| V7 | vagues | SCRIPTÉ | OK | PNG vue 1280×800 encre/papier 29/244 ; tout 323×1024 ; .encre 1220 o aller-retour bit-identique ; galerie refusée en seed avec raison |
| V8 | vagues | SCRIPTÉ | OK | neutre ok ; symétrie V : +2 traits, écart à l’axe 0.00 u ; assist : ±40 px → résidu 0 px sur la grille ; Aucun éteint ; « ENCRE » = 6 contours posés |
| V9 | vagues | SCRIPTÉ | KO | HSB : aperçu vivant, ⌘Z refusé (« Ajustement en cours — Appliquer, Annuler »), Échap INERTE focus curseur-taille · INERTE aussi après glissé canvas (f |
| V10 | vagues | SCRIPTÉ | OK | auto-tests 0 échec (sabotages tombent) ; hub rouvre sur Partager ; clair clair ; gaucher x 8→1230→8 ; texte ×1.60 ; rejeu 5 traits 77 img 3201.1 ms |
| R1 | reserves | SCRIPTÉ | OK | réserve OBSOLÈTE (mieux qu'annoncé) : la gomme pixel respecte le verrou par trait sur l'opaque (0 coupe, toast) ET sur le translucide (0 bande, toast) |
| R2 | reserves | SCRIPTÉ | OK | limite telle qu'annoncée : vivants [0,1,2] · verrouillés [1] → [] par le menu du panneau, ⌘Z rend [0,1,2] ; scrub 3 doigts = onglet Tablette |
| R3 | reserves | SCRIPTÉ | OK | limite telle qu'annoncée : fitTo écrête à 1e+11 sans toast (buteeZoom false) ; un cran de molette au même mur → « Zoom maximal atteint pour ce dessin  |
| R4 | reserves | SCRIPTÉ | OK | état : erase posé, aperçu armé (1 en attente), Échap intact — le spectre se JUGE sur les captures trou/apercu/retour |
| R5 | reserves | SCRIPTÉ | OK | réserve à RÉDUIRE : opaque = la gomme découpe (T7, 0 bande) ; translucide = bande erase 5 qui suit le glissement (limite annoncée, morceau dentelé) —  |
| R6 | reserves | SCRIPTÉ | OK | limite telle qu'annoncée : « Ajouter » armé (arme=add), lasso au doigt interrompu par un pan à 2 doigts (/Δcam/ 419) → arme=null |
| R7 | reserves | SCRIPTÉ | OK | limite telle qu'annoncée : découpe transverse en attente → « Ajouter » → parent 1 repris ENTIER (traits 3=3, 0 en attente, sélection 2) |
| R8 | reserves | SCRIPTÉ | OK | rouge assumé, ni pire : débord 4.5 % (annoncé 4,50 %, cible 1 %), manque 2.04 %, 2400 px enfermés |
| R9 | reserves | SCRIPTÉ | OK | découpe tremblée OK (manque 3.11 %, débord 1.81 %) — les dents se JUGENT sur la capture coupure-zoom (×5) |
| R10 | reserves | SCRIPTÉ | OK | arbitrage parqué, ni pire : débord 16.05 % (annoncé 16,1 %), manque 1.05 % (annoncé 1,05 %) sur 1720 px |
| R11 | reserves | SCRIPTÉ | OK | redevenu vert confirmé : écart 1.34 pt au témoin (borne 2, annoncé 1,34) — oblique -1.34 %, témoin 0.00 % |
| R12 | reserves | SCRIPTÉ | OK | ni pire qu'annoncé : 14 px passe (obl/perp) ; frontière mesurée à zoom 1 — oblique rien refusé dès 6 px / 6 px passe, perpendiculaire rien refusé dès  |
| M1 | reserves | CHROME-RÉEL | OK | fenêtre réelle (GPU de la machine) : rAF 16.7 ms repos / 16.6 ms dézoomé, HUD fps 60→60, tick 0.79 ms, coût ticker 0.04 ms/frame dézoomé sur 8000 (bud |
| M2 | reserves | CHROME-RÉEL | OK | fenêtre réelle (GPU) : 123 images / 4212 ms, écart max 50 ms (rendu), palier 3.1 ms (borne 12, marge ×2), frame 3.5 ms — le GPU de Reda tranche |
| M3 | reserves | CHROME-RÉEL | OK | fenêtre réelle (GPU) : rAF 16.7 ms ouvert / 16.6 ms fermé ; ticker : 0.00 ms/frame ouvert / 0.00 ms fermé (Δ 0.00, annoncé 0,1) — le compositeur n’est |
| T1 | tablette | MAIN | MAIN | MAIN — Tap multi-doigts RÉEL (simultanéité, surface de contact, main qui tremble) : le headless pose des contacts parfaits au même instant. |
| T2 | tablette | arbitrage | proposition | MAIN — Question d'arbitrage au doigt (pinch multi-doigts réel) — proposition : « selection » ; aujourd'hui le code fait « zoom » (le second doigt aban |
| T3 | tablette | MAIN | MAIN | MAIN — Deux vrais doigts simultanés (l'un sur le canvas, l'autre sur un bouton DOM de la barre de sélection) : le headless ne route pas un touch DOM e |
| T4 | tablette | MAIN | MAIN | MAIN — Jugement de ressenti (« ça me bloque ou ça me protège ? ») ; en plus, un doigt posé immobile est un vrai contact tactile que le headless ne fai |
| T5 | tablette | MAIN | MAIN | MAIN — Pression RÉELLE du stylet au tout premier événement du pilote (Wacom, leçon n°18) : le harnais fabrique `force`, il ne peut pas reproduire un p |
| T6 | tablette | arbitrage | proposition | MAIN — Question d'arbitrage — proposition : « oui » (tap 4 doigts → QuickMenu, sous la main) ; déjà vérifié : 4 doigts = Rétablir aujourd'hui (gestesT |
| T7 | tablette | MAIN | MAIN | MAIN — La dérive latérale d'une vraie main est LA mesure attendue ; un geste synthétique rectiligne rend deriveVue = 0 par construction (mesuré). |
| T8 | tablette | MAIN | MAIN | MAIN — Jugement de seuil au doigt (3 demi-tours ≥ 40 px dans la même seconde) : la cadence et l'amplitude d'une vraie main ne se fabriquent pas. |
| T9 | tablette | MAIN | MAIN | MAIN — Faux positif d'une VRAIE main (paume, doigts reposés, hésitation en plein pincement) : le headless ne produit que des gestes propres. |
| T10 | tablette | MAIN | MAIN | MAIN — Lever UN doigt sur trois en plein mouvement (saut de centroïde réel) et jugement de visibilité du toast : injouable/injugeable en headless. |
| T11 | tablette | MAIN | MAIN | MAIN — Deux doigts humains ne restent jamais parallèles : la dérive d'angle d'un VRAI pan à deux doigts, et le jugement des 8°, ne se fabriquent pas. |
| T12 | tablette | MAIN | MAIN | MAIN — Centroïde sous de vrais doigts et jugement du snap au doigt ; déjà vérifié : la pastille en bas à droite apparaît et remet 0 d'un tap, MAIS le  |
| Q1 | arbitrages | arbitrage | proposition | MAIN — Option « depot » — parce que Procreate remplit une Stack en y DÉPOSANT une miniature (glisser sur la pile, elle clignote bleu, on lâche : galle |
| Q2 | arbitrages | arbitrage | proposition | MAIN — Option « glisser » — parce que l'app a déjà posé la règle « Échap quitte le mode le plus intérieur d'abord » pour l'ajustement 9.9 (src/main.ts |
| Q3 | arbitrages | arbitrage | proposition | MAIN — Option « non » — parce que 734 traits vivants > 704 archivés (le jour serait perdu), que l'archive est vérifiée intacte (sha 4406bd8c, nd prése |
| Q4 | arbitrages | arbitrage | proposition | MAIN — Option « accepter » — parce que la règle de Procreate qui compte ici est « une sélection ne touche JAMAIS aux pixels hors de son masque » (sele |
| Q5 | arbitrages | arbitrage | proposition | MAIN — Option « bouton » — parce que chez Procreate la gomme est DESTRUCTIVE au geste (même moteur que la peinture, composition destination-out : rech |
| Q6 | arbitrages | arbitrage | proposition | MAIN — Option « baker » (b) — parce que Procreate fige un trait AU POSÉ : sa dynamique de vitesse (brushes.md § Dynamics L186, § Properties L34) est r |
| Q7 | arbitrages | arbitrage | proposition | MAIN — Option « plus-tard » — parce que ColorDrop est une fonction de premier rang chez Procreate (colors.md L40 : glisser la couleur sur le canvas =  |
