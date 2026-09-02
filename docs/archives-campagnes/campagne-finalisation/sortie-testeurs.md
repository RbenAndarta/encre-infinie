# Bloc 5 — Proposition de sortie « testeurs » et préparation de la session iPad + Wacom

*Ouvert au bloc 2 (2026-09-02, ~03:30), clos à la fin du bloc 4 (2026-09-02, ~08:15). RIEN N'EST
DÉPLOYÉ NI MERGÉ : ce document PROPOSE.*

## 0. Les chiffres de la campagne (ce que la version testeurs contient)

| | |
|---|---|
| Branche / commit de fin | `vague10-theme` — voir « Derniers commits » de etat.md (18 commits de campagne depuis 077cb97, `main` intact à 799d752) |
| Pupitre de gate | 73/73 lignes avec preuve, 0 KO, 14 MAIN (Tablette ×10, D81-D83, A2), rejoué en entier sur l'arbre final |
| Constats du gate manuel | n°28, 29, 30, 31, 32 corrigés ; n°33 trouvé et corrigé ; dettes D111, V9, B54, 11A-1, A3 soldées |
| Corpus des bancs | 138/138 cas joués : 130 OK · 3 KO parqués (O09, Q06, Q17) · 5 MAIN (O17, O18, G34, Q19, Q29) ; 12 KO corrigés |
| Bancs neufs | origines, echap, alpha-lock, popover, pannes (41/41), a3, barres (20/20), + 4 familles de parcours corpus |
| Gardes | deux passes hot-path-guard (Opus) par tranche, 0 bloquant laissé ; build 0 à chaque tranche |

## 1. Ce que serait la version testeurs

- **Branche** : `vague10-theme` (chaînée depuis vague4 → … → vague10, jamais mergée sur `main`).
- **Tag proposé** : `v0.9-testeurs` — posé sur le commit de fin de campagne, par Reda ou avec son
  feu vert (un tag est un geste public : il n'est pas posé par la campagne).
- **Build** : `npm run build` (tsc + vite) sort 0 à chaque tranche de la campagne ; le bundle porte
  l'avertissement « chunk > 500 kB » préexistant (PixiJS), sans conséquence.
- **URL de test** : deux voies, à ARBITRER par Reda :
  1. *Vercel* (plugin installé dans Claude Code) — déploiement de `dist/` en un geste, URL de
     prévisualisation privée, HTTPS (nécessaire pour le stylet/pression sur iPad Safari) ;
  2. *GitHub Pages* sur `RbenAndarta/encre-infinie` (dépôt privé : Pages exige un plan payant pour
     un dépôt privé ; sinon rendre le dépôt public, ce qui n'est pas le cap).
  Recommandation : Vercel, préversion protégée par mot de passe, URL communiquée à 3-5 testeurs.
- **Ce qui est dans la version** : le moteur chunké, les vagues 3 → 10, les correctifs des blocs 1-2
  de cette campagne (encre fine, Alpha Lock, Entrée/Échap, popovers, export PNG, lasso), les deux
  barres de sélection (bloc 3), avec l'ancien modal accessible par préférence.
- **Ce qui n'y est pas / connu** : les rouges assumés du pupitre (spectre du surligneur D13, couture
  F16, débord du lasso 4,5 %), les vignettes de calque sans profondeur (même classe que B54), le
  Warp de transformation, le remplissage (Q7 en attente), la persistance multi-appareils.

## 2. Le chemin « Signaler » (à arbitrer avant de déployer)

Aujourd'hui l'app n'a aucun bouton « Signaler ». Proposition chiffrée, RÉVERSIBLE :
- un bouton « Signaler un problème » dans le panneau Actions (section Document) qui, en un clic,
  produit un `.zip` téléchargé : l'export `.encre` du document (sans les repères privés si Reda
  le veut), une capture PNG de la vue (via `capturerCanvas`, avec profondeur depuis B54), le
  journal console des 200 dernières lignes (un tampon en mémoire posé au démarrage, 0 coût par
  frame), la version (build + commit), le navigateur et l'état `__encre.etageCam()` ;
- coût estimé : ~120 lignes (main.ts + exporter.ts + un tampon de console), une tranche, deux gardes,
  un banc (le zip existe, contient les 4 pièces, aucune écriture pendant un trait) ;
- envoi : par mail ou dépôt dans un dossier partagé — pas de serveur à tenir pour 3-5 testeurs.

## 3. La liste exacte de ce qui reste à la main de Reda

**a) Le matériel (14 lignes du pupitre, filtre « Ce qui reste à ta main » de l'artifact)** : A2
(prémisse Wacom), D81 / D82 / D83 (paume, iPad), T1 / T3 / T4 / T5 / T7 / T8 / T9 / T10 / T11 / T12
(onglet Tablette). Chacune porte une consigne prête à jouer ; le script du § 4 les enchaîne.

**b) Les trous assumés du corpus (5 cas MAIN)** : O17 (`getCoalescedEvents` selon le pilote),
O18 (chute d'échantillonnage à la sortie de la fenêtre), G34 (inertie du panneau calques au vrai
doigt), Q19 (sonde « trop tôt » après ⇧⌘Z — prouvée, à sentir), Q29 (30 min de fuzz continu :
aucun banc ne le joue à cette échelle ; à lancer une nuit sur le Mac, `?seed=8000` + `perf()` en console).

**c) Le ressenti des correctifs** (chaque tranche a laissé un script « pour Reda » dans son
compte-rendu) : encre fine (bloc1 — rafale de molette, butée de précision, toast de refus) ;
Alpha Lock pendant le glisser et sous opacité < 1 (n°29/n°33 : auto-assombrissement pendant le
geste, dédupliqué au lâcher) ; Entrée / Échap (n°30) ; fermeture des popovers au premier geste
(n°32) ; nœud jaune sous la boîte et cadre orienté (n°28) ; les deux barres de sélection (bloc 3,
préférence « Barre de sélection » pour revenir au modal) ; booléens après lasso à main levée,
onglet « Automatic N % », Simplifier qui se referme, ⌘V à vide, dupliquer un calque avec ses
effets et ses réglages (bloc 4, script § 4 de bloc4.md/agent).

**d) Les arbitrages à confirmer ou renverser (tous réversibles, tous notés)** : pupitre Q1-Q7,
T2, T6 (§ 4 ci-dessous, avec la proposition de la campagne) ; bloc 2 : 5 arbitrages dans bloc2.md
(plafond export 12 Mpx gardé, trait translucide sous verrou visible mais plus dense, ⏎ ferme puis
valide…) ; bloc 3 : questions de maquette-n31.md § « Questions laissées à Reda » et § « Ce que
l'implémentation a tranché en plus » ; bloc 4 : A1-A6 de bloc4.md (armement des booléens qui
survit au chemin ouvert, asymétrie ⌘V / Coller système, copie verrouillée d'un calque verrouillé,
collage-en-calque partiel) et les trois parqués O09 / Q06 / Q17 (docs/gate-manuel-constats.md).

**e) Les gestes publics** : poser le tag `v0.9-testeurs`, choisir Vercel ou Pages, merger sur
`main` — aucun n'a été fait.

## 4. Préparation de la session iPad + Wacom — script ligne par ligne

Montage : `npm run dev -- --host` sur le Mac, `http://<ip-du-mac>:5173` sur l'iPad (même Wi-Fi) ;
la Wacom sur le Mac, dans l'onglet de Reda. Un onglet neuf en `?seed=1` pour tout ce qui n'est pas
« sur ton document ». Chaque ligne ci-dessous vient du pupitre (consigne écrite par la campagne) ;
coche-la dans le pupitre (artifact) et copie ton compte-rendu à la fin.

### A2 — La prémisse matérielle Wacom — 30 secondes
**Pourquoi à ta main :** Prémisse MATÉRIELLE : une pointe Wacom posée et immobile doit continuer d'émettre des pointermove (> 10 events/s). Le harnais CDP FABRIQUE le tremblement qu'il prétend mesurer : aucun banc ne peut la prouver (gate-manuel-constats.md:837).
**Consigne :** Sur ton canvas, touche `d` (overlay d'entrée), pose la pointe de la Wacom sur la tablette et tiens-la immobile ~2 s. Regarde `events/s` : il doit rester > 10, et la ligne `quickshape` passer à VERROUILLÉ après ~550 ms. Si events/s tombe à 0 : bloquant (le correctif n°19 tuerait QuickShape au stylet).

### D81 — La paume brève ne coûte plus le trait précédent
**Pourquoi à ta main :** Réjection de paume = matériel tactile réel (iPad / convertible) ; le MacBook Air et la Wacom n’ont pas de contacts touch. Le câblage est joué par banc-paume (Input.dispatchTouchEvent, hasTouch), pas le geste de la main.
**Consigne :** Sur la tablette : un trait, le finir. Un second trait, et pendant le tracé poser la paume < 350 ms, immobile. Le trait EN COURS meurt ; le PRÉCÉDENT doit rester. KO si deux traits disparaissent.

### D82 — La seconde paume consécutive
**Pourquoi à ta main :** Seconde paume consécutive, stylet toujours posé : matériel tactile réel. banc-paume joue la variante synthétique (le drapeau ne se ré-arme plus entre deux paumes).
**Consigne :** Enchaîner immédiatement après D81 : reposer la paume une deuxième fois sans lever le stylet. Même attendu : seul le trait en cours meurt.

### D83 — Le tap à deux doigts reste vivant
**Pourquoi à ta main :** Tap à deux doigts sans stylet : exige un écran tactile. banc-paume (cas D et G) prouve le câblage synthétique (2 doigts = undo, 3 doigts = redo).
**Consigne :** Sans stylet sur la vitre, taper à deux doigts : le dernier trait doit s’annuler (undo). KO s’il ne se passe rien.

### C2 — L’alpha à 35 % du repère de colonne, sur fond sombre
**Pourquoi à ta main :** 
**Consigne :** capture : /Users/redabenlaid/Bureau - MacBook Air de Reda/endless paper/docs/archives-campagnes/campagne-finalisation/captures/C2-sombre.jpg

### C4 — Le repère de colonne absent pendant la frappe, en mono-ligne
**Pourquoi à ta main :** 
**Consigne :** captures : /Users/redabenlaid/Bureau - MacBook Air de Reda/endless paper/docs/archives-campagnes/campagne-finalisation/captures/C4-mono-frappe.jpg ; /Users/redabenlaid/Bureau - MacBook Air de Reda/endless paper/docs/archives-campagnes/campagne-finalisation/captures/C4-deux-lignes.jpg

### C6 — Le texte DÉJÀ POSÉ reste arrondi
**Pourquoi à ta main :** 
**Consigne :** captures : /Users/redabenlaid/Bureau - MacBook Air de Reda/endless paper/docs/archives-campagnes/campagne-finalisation/captures/C6-ancien-arrondi.jpg ; /Users/redabenlaid/Bureau - MacBook Air de Reda/endless paper/docs/archives-campagnes/campagne-finalisation/captures/C6-neuf-franc.jpg

### C8 — Un booléen armé pendant un tracé de lasso est perdu
**Pourquoi à ta main :** 
**Consigne :** capture : /Users/redabenlaid/Bureau - MacBook Air de Reda/endless paper/docs/archives-campagnes/campagne-finalisation/captures/C8-apres-pan.jpg

### T1 — Tap 2 et 3 doigts — ignorés pendant un geste en cours
**Pourquoi à ta main :** Tap multi-doigts RÉEL (simultanéité, surface de contact, main qui tremble) : le headless pose des contacts parfaits au même instant.
**Consigne :** Montage : `npm run dev -- --host`, puis http://192.168.x.x:5173 sur la tablette (même Wi-Fi). Ouvre ?seed=1, pose 3 traits. Au repos : tap bref 2 doigts → le dernier disparaît ; tap 3 doigts → il revient. Puis commence un trait au stylet/doigt, et SANS le lâcher tape 2 doigts de l'autre main, puis 3 doigts. Bon = rien ne se dépile (les traits déjà posés restent tous là) ; le trait EN COURS, lui, est abandonné dès le second contact — c'est voulu (banc-paume, « abandon voulu »), dis si ça te gêne. Déjà vérifié en headless tactile : tap 2 = annuler, tap 3 = rétablir, tap 2 pendant un trait stylet = aucun undo, trait en cours abandonné.

### T2 — Le pincement PENDANT un geste de sélection — jamais tranché (arbitrage)
**Proposition :** Question d'arbitrage au doigt (pinch multi-doigts réel) — proposition : « selection » ; aujourd'hui le code fait « zoom » (le second doigt abandonne le geste et lance pan/pinch, nav.ts ~736-742).
**À regarder pour confirmer ou renverser :** Ouvre ?seed=1, trace 2 traits, sélection (lasso) autour d'un trait, puis glisse la sélection d'un doigt et, en route, pose un second doigt et pince. Regarde : le déplacement est-il perdu (sélection revenue à sa place) et le zoom part-il ? C'est le comportement actuel : « le pincement gagne, le geste est abandonné » (ce que fait la paume, banc-paume). Ma proposition argumentée = option « selection » : un déplacement de sélection est un geste d'ÉDITION (il mute le document), et Procreate le mène au bout ; l'abandon silencieux d'un déplacement déjà commencé est un état sans indicateur (ta règle UX). Garder « zoom » exigerait au minimum un retour visuel (la sélection revient à sa place = surprise). Réponds zoom / selection / essaye.

### T3 — Multi-pointeur — les quatre cas, « les plus importants de la liste »
**Pourquoi à ta main :** Deux vrais doigts simultanés (l'un sur le canvas, l'autre sur un bouton DOM de la barre de sélection) : le headless ne route pas un touch DOM et un pointer capturé en même temps comme un écran tactile.
**Consigne :** Montage : `npm run dev -- --host`, puis http://192.168.x.x:5173 sur la tablette (même Wi-Fi). Ouvre ?seed=1, 3 traits, lasso autour d'un trait. (1) Glisse la sélection d'un doigt, tape Annuler de l'autre → le glissé continue, rien ne se dépile. (2) Même chose avec copier / couper / retourner H / V / réinitialiser / supprimer → tous ignorés pendant le glissé. (3) Glisse la sélection d'un doigt, pose un second doigt : ATTENTION, aujourd'hui le second doigt (touch) ABANDONNE le geste et passe en pan/pinch (nav.ts ~736-742, décision paume) — la sélection revient à sa place ; note si c'est acceptable, puis ⌘Z : la sélection ne doit pas se décaler. (4) Trace un lasso d'un doigt, pose l'autre : le lasso meurt, rien n'est sélectionné au relâché (banc-gestes-interrompus cas 8). Bon = aucune op poussée par surprise, aucun décalage après ⌘Z.

### T4 — Un geste seulement ARMÉ verrouille des contrôles
**Pourquoi à ta main :** Jugement de ressenti (« ça me bloque ou ça me protège ? ») ; en plus, un doigt posé immobile est un vrai contact tactile que le headless ne fait pas « attendre ».
**Consigne :** Montage : `npm run dev -- --host`, puis http://192.168.x.x:5173 sur la tablette (même Wi-Fi). Ouvre ?seed=1, 2 traits, lasso autour d'un trait. Pose UN doigt dans la boîte de sélection SANS bouger, et de l'autre main essaie les 6 boutons de la barre, Annuler, Rétablir, puis tente un nouveau lasso ailleurs. Attendu (comportement actuel) : tout est ignoré tant que le doigt est posé, alors que rien n'a muté ; dès le lever, tout répond à nouveau. Bon = c'est ce qui se passe ET tu le trouves acceptable ; sinon dis « bloquant » (on distinguera armé/en mouvement) ou « protège ». Invisible à la Wacom (pointe posée sans pression = aucun événement).

### T5 — Stylet — la pression au premier trait
**Pourquoi à ta main :** Pression RÉELLE du stylet au tout premier événement du pilote (Wacom, leçon n°18) : le harnais fabrique `force`, il ne peut pas reproduire un premier échantillon manquant.
**Consigne :** Recharge ?seed=1 (page neuve), touche `d` (overlay d'entrée). Trace un PREMIER trait en attaquant franchement (appui net dès le contact), puis un second identique juste à côté. Compare les attaques : le premier trait doit avoir la même épaisseur d'entrée que le second. Regarde aussi `pression` dans l'overlay au premier contact (doit être > 0, pas 0 ni 0,5 figé). Bon = attaques identiques. Si le premier démarre fin/constant puis « prend » la pression : c'est la première reproduction franche — note l'appareil (iPad + Pencil ou Wacom) et le navigateur. Tilt/azimut : rien à tester (4.7 non implémentée).

### T6 — QuickMenu — faut-il le tap à QUATRE doigts ? (arbitrage)
**Proposition :** Question d'arbitrage — proposition : « oui » (tap 4 doigts → QuickMenu, sous la main) ; déjà vérifié : 4 doigts = Rétablir aujourd'hui (gestesTable [0,0,1,2,2,…]), `#pref-tap4` n'offre pas QuickMenu, `q` ouvre le menu au centre exact (640,400).
**À regarder pour confirmer ou renverser :** Sur la tablette (sans clavier), ouvre ?seed=1 et tape 4 doigts : aujourd'hui ça RÉTABLIT (même action que 3 doigts, préférence « Tap 4 doigts » réglable dans Préférences › gestes, mais sans option QuickMenu). Ma proposition = « oui » : sans clavier le menu radial n'a AUCUN déclencheur, ce qui viole ta règle « jamais d'état sans entrée ni sortie » ; 4 doigts est libre (doublon de 3) et c'est la convention Procreate. Sous la main plutôt qu'au centre : le menu se pilote par « maintenir + glisser + relâcher », un centre à 30 cm du doigt tue ce geste sur 13 pouces. Le câblage passe par l'action de geste existante (ajouter « QuickMenu » à ACTIONS de gestes.ts), pas par un chemin nouveau. Réponds oui / oui-centre / non, et dis si l'appui long de réassignation te paraît confusable avec le maintien d'ouverture.

### T7 — SCRUB — LA MESURE sur ta main, dix secondes
**Pourquoi à ta main :** La dérive latérale d'une vraie main est LA mesure attendue ; un geste synthétique rectiligne rend deriveVue = 0 par construction (mesuré).
**Consigne :** RECHARGE ?seed=1 (la sonde retient un maximum de session). Frotte cinq fois à trois doigts, naturellement, sans chercher à faire droit. Console (Safari iPad : Réglages › Safari › Avancé › Inspecteur web ; ou brancher au Mac) : `__encre.scrub()`. Colle la sortie brute dans ta note. Bon = deriveVue ≤ 0,35 et refusesParDerive = 0 ; si deriveVue > 0,35 c'est SCRUB_DERIVE_RATIO qu'on monte, pas ta main ; si demiToursVus reste 0, c'est l'amplitude (40 px) ou la cadence (1 s). Déjà vérifié en headless : l'objet rend bien { deriveVue, deriveSeuil 0.35, demiToursVus, refusesParDerive, passePx 40, demiToursExiges 3, fenetreMs 1000 } et compte 3 demi-tours sur un frottement synthétique.

### T8 — SCRUB — les seuils sont-ils au bon endroit ?
**Pourquoi à ta main :** Jugement de seuil au doigt (3 demi-tours ≥ 40 px dans la même seconde) : la cadence et l'amplitude d'une vraie main ne se fabriquent pas.
**Consigne :** Ouvre ?seed=1, pose 4-5 traits, frotte à trois doigts pour vider : lentement, vite, court (petits gestes de 2 cm), ample (10 cm). Note à chaque essai s'il part. Bon = il part sur un frottement franc et naturel, jamais sur un simple posé-glissé à trois doigts. Dis « trop dur » (tu frottes et rien) ou « trop facile » (ça part tout seul) — c'est une ligne de nav.ts (SCRUB_PASSE_PX / SCRUB_FENETRE_MS). Déjà vérifié en headless : un frottement +60/−60/+60/−30 px vide le calque actif en un seul pas (8 traits → 0), ⌘Z rend les 8.

### T9 — SCRUB — le faux positif en conditions réelles
**Pourquoi à ta main :** Faux positif d'une VRAIE main (paume, doigts reposés, hésitation en plein pincement) : le headless ne produit que des gestes propres.
**Consigne :** Ouvre ?seed=1 et dessine normalement 5 minutes : pose la paume, repose les doigts, pince et hésite, pan à deux doigts nerveux, zoom avant/arrière rapide. Ne cherche PAS à déclencher le scrub. Bon = le calque ne se vide JAMAIS sans que tu l'aies demandé (aucun toast « Calque vidé »). Si ça arrive une seule fois : bloquant — note ce que faisait ta main juste avant (nombre de doigts, paume posée ?) et fais `__encre.scrub()` tout de suite (demiToursVus / refusesParDerive).

### T10 — SCRUB — la transition 3 → 2 doigts, et le message
**Pourquoi à ta main :** Lever UN doigt sur trois en plein mouvement (saut de centroïde réel) et jugement de visibilité du toast : injouable/injugeable en headless.
**Consigne :** Ouvre ?seed=1, 3 traits. (1) Frotte à trois doigts et LÈVE un doigt en plein mouvement en continuant à bouger les deux autres : le canevas doit suivre les doigts sans saut (avant : 204 px de saut). (2) Frotte franchement : toast « Calque vidé — ⌘Z pour annuler » (2,4 s). (3) Re-frotte sur le calque vide : toast « Calque déjà vide ». Bon = pas de saut, les deux messages lus. Dis si une action aussi destructrice mérite plus visible qu'un toast (ex. flash du calque). Déjà vérifié en headless : les deux toasts sont exactement ces textes-là ; le saut à la transition n'a pas été rejoué (le centroïde synthétique ne saute pas comme une main).

### T11 — PINCH-TWIST — les 8° de zone morte, et le pan qui doit rester droit
**Pourquoi à ta main :** Deux doigts humains ne restent jamais parallèles : la dérive d'angle d'un VRAI pan à deux doigts, et le jugement des 8°, ne se fabriquent pas.
**Consigne :** Ouvre ?seed=1, 3 traits. (1) Deux doigts posés, tords lentement : rien ne tourne jusqu'à ~8°, puis la rotation démarre à ZÉRO (pas de saut de 8°). (2) Fais 10 pans à deux doigts francs, dans tous les sens, sans chercher à tourner. Bon = après les 10 pans le canevas est encore droit (aucune pastille en bas à droite n'est apparue). Si la pastille apparaît en panoramiquant : la zone morte est trop basse (ou exiger que la torsion domine la translation). Dis aussi si 8° paraît coincé. Déjà vérifié en headless tactile : torsion 5° → angle 0 ; 12° → 4° ; 40° → 32° (seuil retranché, aucun saut) ; pan à deux doigts avec 1 px de bruit → angle 0.

### T12 — PINCH-TWIST — le centroïde, la sortie, et le snap 90°
**Pourquoi à ta main :** Centroïde sous de vrais doigts et jugement du snap au doigt ; déjà vérifié : la pastille en bas à droite apparaît et remet 0 d'un tap, MAIS le snap 90° n'est PAS appliqué à la torsion (brut 88° → 88°, 92° → 92°) contrairement à ce que dit la ligne.
**Consigne :** Ouvre ?seed=1, 3 traits, zoome sur un détail. (1) Deux doigts autour du détail, tords : le détail reste sous tes doigts pendant toute la torsion. (2) Regarde en bas à droite : la pastille est là ; tap → canevas droit, pastille disparue. (3) Approche d'un quart de tour : ATTENTION, le code n'accroche PAS à 90° au doigt (le snap ±3°/±5° n'existe que pour `R` + souris, nav.ts ~652 vs ~836) — le pupitre se trompe ici. Bon = centroïde tenu, sortie visible et efficace. À trancher : veux-tu le snap 90° aussi sur la torsion (une ligne : passer par angleVoulu) ? Dis « oui snap » / « non ».

### Q1 — Les dossiers de repères — comment devraient-ils se remplir ? (arbitrage)
**Proposition :** Option « depot » — parce que Procreate remplit une Stack en y DÉPOSANT une miniature (glisser sur la pile, elle clignote bleu, on lâche : gallery.md § Organize L92-95) et que c'est le modèle Finder que Reda connaît ; le modèle « plage » laisserait un dossier sans cible visible, donc un état sans indicateur.
**À regarder pour confirmer ou renverser :** Source : docs/procreate-handbook/gallery.md § 4 Organize → « Stacks » (créer = glisser une miniature sur une autre ; ajouter = maintenir jusqu'au clignotement bleu puis déposer). Remède = les 3 pièces du constat n°26 (docs/gate-manuel-constats.md L2123-2160) : l'entête de dossier devient une cible de dépôt (data-stack + surbrillance pendant le survol), un dépôt entre deux membres du même dossier y entre aussi, et un dossier vide SURVIT au rechargement tant qu'on ne l'a pas supprimé. À regarder pour confirmer : ouvrir Repères, créer un dossier, traîner un repère sur son entête — l'entête doit s'allumer pendant le survol et le compteur « · 0 » passer à « · 1 » ; recharger : le dossier est encore là. Pour renverser : répondre « plage » ici, le remède change de forme (englober = ouvrir le dossier autour d'une sélection contiguë) ; « plus-tard » = retirer le bouton « Dossier » (index.html L4638) jusqu'à la tranche.

### Q2 — Échap pendant un glisser — doit-il aussi fermer le panneau ? (arbitrage)
**Proposition :** Option « glisser » — parce que l'app a déjà posé la règle « Échap quitte le mode le plus intérieur d'abord » pour l'ajustement 9.9 (src/main.ts L21568-21590 : en Peindre/Gomme, Échap rend « Régler » et le mode reste ouvert) ; un glisser est le mode le plus intérieur du panneau, et Procreate ne ferme jamais un panneau sur l'annulation d'un geste (on lâche hors cible, la liste se remet, le panneau reste : layers.md § réordonner, gallery.md § Stacks « Retirer »).
**À regarder pour confirmer ou renverser :** Source : docs/procreate-handbook/interface-gestures.md § Gestes (aucun geste d'annulation ne referme un panneau : le glisser lâché hors cible revient en place) + précédent interne src/main.ts L21568 (« on quitte le plus intérieur d'abord »). À regarder pour confirmer : ouvrir Repères ou Calques, commencer à traîner une ligne, appuyer Échap : la ligne revient à sa place ET le panneau reste ouvert, avec le fantôme du glisser disparu (indicateur) ; un second Échap ferme le panneau (sortie). Pour renverser : préférence « Échap ferme aussi le panneau pendant un glisser » dans Préférences (index.html L4292), défaut = non ; si Reda préfère « deux », il coche et retrouve l'ancien comportement à l'identique.

### Q3 — La restauration de ta sauvegarde archivée (arbitrage)
**Proposition :** Option « non » — parce que 734 traits vivants > 704 archivés (le jour serait perdu), que l'archive est vérifiée intacte (sha 4406bd8c, nd préservés) et n'a donc aucune raison d'écraser quoi que ce soit, et que Procreate ne REMPLACE jamais une œuvre : il DUPLIQUE (gallery.md § Organize L83/89, Duplicate à côté de Share et Delete) — la bonne façon de revoir l'archive est de l'ouvrir comme un SECOND document, pas de la substituer.
**À regarder pour confirmer ou renverser :** Source : docs/procreate-handbook/gallery.md § 4 Organize (Share / Duplicate / Delete ; la seule action destructive, Delete, est annoncée « définitive, irréversible » et confirmée). À regarder pour confirmer : son document actuel à 734 traits est bien celui qu'il veut garder (compter dans le HUD `d`, ou Exporter .encre et lire le nombre de traits) ; l'archive `sauvegarde-reda-2026-08-22-0437.encre` (docs/prompts-reprise.md L566) reste au Bureau, intacte. Pour renverser : répondre « oui » = d'abord Exporter .encre le document du jour (bouton Exporter), PUIS Importer l'archive — jamais l'inverse ; la restauration est ainsi réversible par ré-import de l'export du jour. « plus-tard » ne coûte rien : l'archive ne bouge pas.

### Q4 — La coupe oblique — faut-il payer l’élargissement du recouvrement ? (arbitrage)
**Proposition :** Option « accepter » — parce que la règle de Procreate qui compte ici est « une sélection ne touche JAMAIS aux pixels hors de son masque » (selections.md § Overview : ajuster « n'importe quelle partie » sans effet ailleurs), et que la loi 2·r·sin θ ≤ pas·cos θ est exactement ce qui garantit ≤ 10 px détruits hors coupe ; payer le facteur 2,2 avant les testeurs ouvrirait un chantier moteur (recouvrement exact des morceaux) pour un seul geste — trait épais + lasso peu incliné — alors que le gain mesuré (−8 % de débord, 10,71 % → 4,50 %) est déjà acquis.
**À regarder pour confirmer ou renverser :** Source : docs/procreate-handbook/selections.md § 1 Overview et § 4 Freehand (la sélection est un masque : ce qui est dehors n'est jamais modifié) ; dossier docs/dossier-de-gate-global.md § 5.1 L719-774. À regarder pour confirmer : refaire le geste de la capture n°21 (pinceau épais, lasso peu incliné) — la coupe ressort perpendiculaire, AUCUNE encre ne manque ailleurs ; refaire avec le Stylo fin ou un lasso franchement en travers — les bouts suivent le lasso. Même chose à la lame ⌥ : trait épais = face droite au-delà de ~15°, trait fin = elle suit jusqu'à 45°. Pour renverser : répondre « payer » ouvre la tranche « recouvrement exact » (un seul chantier ferme lasso ET lame) ; il n'y a pas de préférence possible, c'est une propriété du moteur de découpe, donc à rouvrir seulement si le geste de la capture n°21 lui manque au ressenti.

### Q5 — Assainir les gommes anciennes ? (arbitrage)
**Proposition :** Option « bouton » — parce que chez Procreate la gomme est DESTRUCTIVE au geste (même moteur que la peinture, composition destination-out : recherche-procreate.md L162) et qu'une zone gommée n'y est jamais « piégée » ; la frontière des deux mondes doit donc pouvoir se fermer, mais uniquement par un GESTE de Reda avec son pas d'undo — convertir à l'ouverture serait un état modifié sans indicateur ni sortie, ce que sa règle UX interdit.
**À regarder pour confirmer ou renverser :** Source : docs/recherche-procreate.md § Gomme = même moteur de brosse (L162-167, priorité #8 L218) ; dossier docs/dossier-de-gate-global.md § 2.4 L398-433. Forme proposée : une action « Assainir les gommes anciennes » dans le menu Document (à côté d'Exporter), qui annonce AVANT (« N bandes de gomme à convertir dans ce document ») et se fait en un seul pas d'undo, toast à la fin (« N bandes converties — ⌘Z pour revenir »). À regarder pour confirmer : ouvrir un dessin ancien, déposer un trait sur une zone gommée avant le bouton (+0 px : la zone mord) puis après (la zone se remplit), puis ⌘Z remet la bande. Pour renverser : « laisser » = ne jamais appuyer, rien ne change ; le bouton ne fait rien à l'ouverture et ne touche pas l'autosave tant qu'on ne l'a pas déclenché.

### Q6 — La boucle ronde — le rétroactif sur tes anciens traits souris (arbitrage)
**Proposition :** Option « baker » (b) — parce que Procreate fige un trait AU POSÉ : sa dynamique de vitesse (brushes.md § Dynamics L186, § Properties L34) est rasterisée dans le calque au moment du geste et n'est JAMAIS rejouée sur l'encre existante ; un trait validé par l'œil ne doit pas changer d'épaisseur au rechargement (+131 % plume, +212 % pinceau) sans geste de Reda — c'est le même principe que Q5 : la frontière se ferme par un geste, pas par un rejeu silencieux.
**À regarder pour confirmer ou renverser :** Source : docs/procreate-handbook/brushes.md § 2 Properties (« l'effet du trait varie selon la vitesse ») et § Dynamics (réponse à la vitesse appliquée au moment du trait, rendu figé dans le calque) ; dossier docs/dossier-de-gate-global.md § 2.5 L434-493 ; `bakedRadius` existe déjà pour les morceaux découpés (src/tessellate.ts:346). À regarder pour confirmer, sur SON document : charger normalement puis avec `?pression=v1` et comparer les anciens traits souris (une boucle au Stylo, un aplat au pinceau) — si les traits épaissis lui paraissent ABÎMÉS, (b) est la bonne réponse ; s'ils lui paraissent RÉPARÉS, il peut répondre (a). Chemin réversible proposé : après la tranche « baker au posé », une action explicite « Réparer les traits souris anciens » (même forme que Q5 : annonce, un pas d'undo, toast) donne (a) à la demande, document par document. (c) = rester en v1 n'est pas conseillé : la boucle resterait plate pour tous les traits neufs. La porte `?pression=v1` est à retirer une fois tranché.

### Q7 — Veux-tu pouvoir REMPLIR la zone délimitée par tes traits ? (arbitrage)
**Proposition :** Option « plus-tard » — parce que ColorDrop est une fonction de premier rang chez Procreate (colors.md L40 : glisser la couleur sur le canvas = remplir jusqu'à une frontière, Threshold, Continue Filling) et que le cap V1 « parité Procreate » interdit de rayer les cinq entrées ; mais le chantier est entier (détection de régions fermées + invalidation quand un trait bouge, seul vrai besoin de Clipper2 : comparatif-procreate.md § 3 arbitrage B) et ne peut pas précéder la version testeurs sans la retarder.
**À regarder pour confirmer ou renverser :** Source : docs/procreate-handbook/colors.md § ColorDrop L40 et § adaptation L57 (« repenser en remplissage de région vectorielle plutôt qu'en flood pixel ») ; docs/procreate-handbook/layers.md L146 (Reference layer) ; docs/comparatif-procreate.md § 3 arbitrage B L377-385 et lignes 188/207/256/306/307 (les cinq entrées restent ⬜, pas rayées). À regarder pour confirmer : au prochain dessin, se demander s'il a voulu « colorier entre ses traits » sans fermer la forme à la main — si oui, répondre « oui » ouvre le chantier (régions + Clipper2, après testeurs) ; si en trois sessions il ne l'a pas cherché, répondre « non » raye les cinq entrées du comparatif. Réversible sans coût : rien n'est codé ni retiré tant que la réponse reste « plus-tard ».

