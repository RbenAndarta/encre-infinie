/**
 * PARCOURS « tablette » — onglet RÉSERVÉ à la session iPad + Wacom de Reda
 * (docs/pupitre-de-gate.html L826-969, source docs/tests-tablette.md).
 *
 * TOUTES les lignes sont en mode MAIN : ce qui se juge ici, c'est une main
 * (pression réelle, tilt, pinch multi-doigts, paume, cadence d'un frottement).
 * Le headless ne le prouve pas — mais il prouve le CÂBLAGE, et c'est ce que
 * chaque `consigne` rapporte sous « déjà vérifié : … », mesuré le 2026-09-01
 * sur Chrome headless en contexte `hasTouch` (Input.dispatchTouchEvent, seed=7,
 * 1280×800) :
 *
 *  - tap 2 doigts au repos = annuler (8 → 7 traits), tap 3 doigts = rétablir
 *    (7 → 8) ; tap 2 doigts PENDANT un trait stylet : aucun undo (8 reste 8),
 *    et le trait en cours est ABANDONNÉ — c'est la décision consignée dans
 *    banc-paume.mjs (« abandon voulu », scénario B), pas un défaut ;
 *  - `__encre.gestesTable()` = [0,0,1,2,2,2,2,2,2,2,2] : 4 doigts → Rétablir ;
 *    `#pref-tap4` offre Aucune / Annuler / Rétablir / Vider le calque / Plein
 *    écran — PAS de « QuickMenu » ; `q` ouvre `#quickmenu` exactement au centre
 *    (640,400 sur 1280×800), Échap le ferme ;
 *  - `__encre.scrub()` rend les 7 champs documentés (deriveSeuil 0,35, passePx
 *    40, demiToursExiges 3, fenetreMs 1000) ; un frottement synthétique à trois
 *    doigts (+60/−60/+60/−30 px) vide le calque en un pas (8 → 0), toast
 *    « Calque vidé — ⌘Z pour annuler », ⌘Z rend les 8, re-frottement sur calque
 *    vide → toast « Calque déjà vide », demiToursVus passe à 3, refus 0 ;
 *  - pinch-twist : torsion de 5° → angle 0 ; 12° → 4° (le seuil de 8° est bien
 *    retranché, pas de saut) ; 40° → 32° ; pan à deux doigts quasi parallèle
 *    (bruit 1 px) → angle reste 0 ; `#pastille-rot` apparaît en bas à droite
 *    (1208,763) dès que ça penche et un clic remet l'angle à 0 exactement.
 *  - ⚠️ ÉCART DOC/CODE : le snap 90° (entrée ±3°, sortie ±5°) N'EST PAS
 *    appliqué à la torsion — brut 88° → 88°, 92° → 92°, 98° → 98°. `angleVoulu`
 *    (nav.ts ~652) n'est utilisé que par la rotation souris `R` ; la branche
 *    twist appelle `camera.setAngleAround(twistBase + twistBrut, …)` sans snap
 *    (nav.ts ~836). Le pupitre (T12) et docs/tests-tablette.md § 7 affirment
 *    le contraire : à trancher avec Reda (le veut-il ?) plutôt qu'à corriger.
 *
 * Aucune capture : rien ici n'est visuel côté headless, et le runner ignore
 * `jouer` en mode MAIN.
 */

export const ONGLET = 'tablette'

const MONTAGE = 'Montage : `npm run dev -- --host`, puis http://192.168.x.x:5173 sur la tablette (même Wi-Fi). '

export const PARCOURS = {
  /* ───────────── T1 · taps 2/3 doigts, verrou de geste ───────────── */
  // Prouve au headless : le dispatch des taps et le verrou (aucun undo sous un stylet posé).
  // Ne prouve pas : deux VRAIS doigts (contacts simultanés à ±quelques ms, surface, tremblement).
  T1: {
    mode: 'MAIN',
    raison: 'Tap multi-doigts RÉEL (simultanéité, surface de contact, main qui tremble) : le headless pose des contacts parfaits au même instant.',
    consigne: MONTAGE + 'Ouvre ?seed=1, pose 3 traits. Au repos : tap bref 2 doigts → le dernier disparaît ; tap 3 doigts → il revient. '
      + 'Puis commence un trait au stylet/doigt, et SANS le lâcher tape 2 doigts de l\'autre main, puis 3 doigts. '
      + 'Bon = rien ne se dépile (les traits déjà posés restent tous là) ; le trait EN COURS, lui, est abandonné dès le second contact — c\'est voulu (banc-paume, « abandon voulu »), dis si ça te gêne. '
      + 'Déjà vérifié en headless tactile : tap 2 = annuler, tap 3 = rétablir, tap 2 pendant un trait stylet = aucun undo, trait en cours abandonné.',
  },

  /* ───────────── T2 · QUESTION — pincement pendant un déplacement de sélection ───────────── */
  // Prouve au headless : ce que le code fait AUJOURD'HUI (nav.ts ~736-742 : 2 touches → abandonGeste() puis pan/pinch).
  // Ne prouve pas : le choix — il ne se juge qu'au doigt.
  T2: {
    mode: 'MAIN',
    raison: 'Question d\'arbitrage au doigt (pinch multi-doigts réel) — proposition : « selection » ; aujourd\'hui le code fait « zoom » (le second doigt abandonne le geste et lance pan/pinch, nav.ts ~736-742).',
    consigne: 'Ouvre ?seed=1, trace 2 traits, sélection (lasso) autour d\'un trait, puis glisse la sélection d\'un doigt et, en route, pose un second doigt et pince. '
      + 'Regarde : le déplacement est-il perdu (sélection revenue à sa place) et le zoom part-il ? C\'est le comportement actuel : « le pincement gagne, le geste est abandonné » (ce que fait la paume, banc-paume). '
      + 'Ma proposition argumentée = option « selection » : un déplacement de sélection est un geste d\'ÉDITION (il mute le document), et Procreate le mène au bout ; l\'abandon silencieux d\'un déplacement déjà commencé est un état sans indicateur (ta règle UX). '
      + 'Garder « zoom » exigerait au minimum un retour visuel (la sélection revient à sa place = surprise). Réponds zoom / selection / essaye.',
  },

  /* ───────────── T3 · multi-pointeur, les quatre cas ───────────── */
  // Prouve au headless : rien de neuf ici — mesuré au banc synthétique (tranche découpe différée) et banc-gestes-interrompus (cas 4, 5, 8).
  // Ne prouve pas : deux vrais doigts, dont l'un tape un bouton DOM pendant que l'autre glisse.
  T3: {
    mode: 'MAIN',
    raison: 'Deux vrais doigts simultanés (l\'un sur le canvas, l\'autre sur un bouton DOM de la barre de sélection) : le headless ne route pas un touch DOM et un pointer capturé en même temps comme un écran tactile.',
    consigne: MONTAGE + 'Ouvre ?seed=1, 3 traits, lasso autour d\'un trait. (1) Glisse la sélection d\'un doigt, tape Annuler de l\'autre → le glissé continue, rien ne se dépile. '
      + '(2) Même chose avec copier / couper / retourner H / V / réinitialiser / supprimer → tous ignorés pendant le glissé. '
      + '(3) Glisse la sélection d\'un doigt, pose un second doigt : ATTENTION, aujourd\'hui le second doigt (touch) ABANDONNE le geste et passe en pan/pinch (nav.ts ~736-742, décision paume) — la sélection revient à sa place ; note si c\'est acceptable, puis ⌘Z : la sélection ne doit pas se décaler. '
      + '(4) Trace un lasso d\'un doigt, pose l\'autre : le lasso meurt, rien n\'est sélectionné au relâché (banc-gestes-interrompus cas 8). Bon = aucune op poussée par surprise, aucun décalage après ⌘Z.',
  },

  /* ───────────── T4 · geste seulement armé = contrôles verrouillés ───────────── */
  // Prouve au headless : la propriété (gestureActive vrai dès le pointerdown dans la boîte) est celle du banc découpe différée.
  // Ne prouve pas : la gêne — c'est un jugement.
  T4: {
    mode: 'MAIN',
    raison: 'Jugement de ressenti (« ça me bloque ou ça me protège ? ») ; en plus, un doigt posé immobile est un vrai contact tactile que le headless ne fait pas « attendre ».',
    consigne: MONTAGE + 'Ouvre ?seed=1, 2 traits, lasso autour d\'un trait. Pose UN doigt dans la boîte de sélection SANS bouger, et de l\'autre main essaie les 6 boutons de la barre, Annuler, Rétablir, puis tente un nouveau lasso ailleurs. '
      + 'Attendu (comportement actuel) : tout est ignoré tant que le doigt est posé, alors que rien n\'a muté ; dès le lever, tout répond à nouveau. '
      + 'Bon = c\'est ce qui se passe ET tu le trouves acceptable ; sinon dis « bloquant » (on distinguera armé/en mouvement) ou « protège ». Invisible à la Wacom (pointe posée sans pression = aucun événement).',
  },

  /* ───────────── T5 · stylet, pression au premier trait ───────────── */
  // Prouve au headless : rien — la pression CDP est une valeur fabriquée.
  // Ne prouve pas : la première valeur de pression réellement livrée par le pilote (leçon n°18).
  T5: {
    mode: 'MAIN',
    raison: 'Pression RÉELLE du stylet au tout premier événement du pilote (Wacom, leçon n°18) : le harnais fabrique `force`, il ne peut pas reproduire un premier échantillon manquant.',
    consigne: 'Recharge ?seed=1 (page neuve), touche `d` (overlay d\'entrée). Trace un PREMIER trait en attaquant franchement (appui net dès le contact), puis un second identique juste à côté. '
      + 'Compare les attaques : le premier trait doit avoir la même épaisseur d\'entrée que le second. Regarde aussi `pression` dans l\'overlay au premier contact (doit être > 0, pas 0 ni 0,5 figé). '
      + 'Bon = attaques identiques. Si le premier démarre fin/constant puis « prend » la pression : c\'est la première reproduction franche — note l\'appareil (iPad + Pencil ou Wacom) et le navigateur. Tilt/azimut : rien à tester (4.7 non implémentée).',
  },

  /* ───────────── T6 · QUESTION — QuickMenu au tap à 4 doigts ? ───────────── */
  // Prouve au headless : 4 doigts → Rétablir aujourd'hui ; la préférence « Tap 4 doigts » existe (5 actions, pas QuickMenu) ; `q` ouvre le menu au centre.
  // Ne prouve pas : le choix.
  T6: {
    mode: 'MAIN',
    raison: 'Question d\'arbitrage — proposition : « oui » (tap 4 doigts → QuickMenu, sous la main) ; déjà vérifié : 4 doigts = Rétablir aujourd\'hui (gestesTable [0,0,1,2,2,…]), `#pref-tap4` n\'offre pas QuickMenu, `q` ouvre le menu au centre exact (640,400).',
    consigne: 'Sur la tablette (sans clavier), ouvre ?seed=1 et tape 4 doigts : aujourd\'hui ça RÉTABLIT (même action que 3 doigts, préférence « Tap 4 doigts » réglable dans Préférences › gestes, mais sans option QuickMenu). '
      + 'Ma proposition = « oui » : sans clavier le menu radial n\'a AUCUN déclencheur, ce qui viole ta règle « jamais d\'état sans entrée ni sortie » ; 4 doigts est libre (doublon de 3) et c\'est la convention Procreate. '
      + 'Sous la main plutôt qu\'au centre : le menu se pilote par « maintenir + glisser + relâcher », un centre à 30 cm du doigt tue ce geste sur 13 pouces. Le câblage passe par l\'action de geste existante (ajouter « QuickMenu » à ACTIONS de gestes.ts), pas par un chemin nouveau. '
      + 'Réponds oui / oui-centre / non, et dis si l\'appui long de réassignation te paraît confusable avec le maintien d\'ouverture.',
  },

  /* ───────────── T7 · SCRUB — la mesure sur ta main ───────────── */
  // Prouve au headless : `__encre.scrub()` existe, rend les 7 champs, et compte (demiToursVus 3 après un frottement synthétique).
  // Ne prouve pas : la dérive d'une VRAIE main.
  T7: {
    mode: 'MAIN',
    raison: 'La dérive latérale d\'une vraie main est LA mesure attendue ; un geste synthétique rectiligne rend deriveVue = 0 par construction (mesuré).',
    consigne: 'RECHARGE ?seed=1 (la sonde retient un maximum de session). Frotte cinq fois à trois doigts, naturellement, sans chercher à faire droit. '
      + 'Console (Safari iPad : Réglages › Safari › Avancé › Inspecteur web ; ou brancher au Mac) : `__encre.scrub()`. Colle la sortie brute dans ta note. '
      + 'Bon = deriveVue ≤ 0,35 et refusesParDerive = 0 ; si deriveVue > 0,35 c\'est SCRUB_DERIVE_RATIO qu\'on monte, pas ta main ; si demiToursVus reste 0, c\'est l\'amplitude (40 px) ou la cadence (1 s). '
      + 'Déjà vérifié en headless : l\'objet rend bien { deriveVue, deriveSeuil 0.35, demiToursVus, refusesParDerive, passePx 40, demiToursExiges 3, fenetreMs 1000 } et compte 3 demi-tours sur un frottement synthétique.',
  },

  /* ───────────── T8 · SCRUB — les seuils ───────────── */
  // Prouve au headless : le geste vide le calque en UN pas, ⌘Z rend tout (8 → 0 → 8).
  // Ne prouve pas : trop dur / trop facile — c'est un seuil à juger.
  T8: {
    mode: 'MAIN',
    raison: 'Jugement de seuil au doigt (3 demi-tours ≥ 40 px dans la même seconde) : la cadence et l\'amplitude d\'une vraie main ne se fabriquent pas.',
    consigne: 'Ouvre ?seed=1, pose 4-5 traits, frotte à trois doigts pour vider : lentement, vite, court (petits gestes de 2 cm), ample (10 cm). Note à chaque essai s\'il part. '
      + 'Bon = il part sur un frottement franc et naturel, jamais sur un simple posé-glissé à trois doigts. Dis « trop dur » (tu frottes et rien) ou « trop facile » (ça part tout seul) — c\'est une ligne de nav.ts (SCRUB_PASSE_PX / SCRUB_FENETRE_MS). '
      + 'Déjà vérifié en headless : un frottement +60/−60/+60/−30 px vide le calque actif en un seul pas (8 traits → 0), ⌘Z rend les 8.',
  },

  /* ───────────── T9 · SCRUB — le faux positif ───────────── */
  // Prouve au headless : rien (gestes propres par construction).
  // Ne prouve pas : une main sale — c'est tout le test.
  T9: {
    mode: 'MAIN',
    raison: 'Faux positif d\'une VRAIE main (paume, doigts reposés, hésitation en plein pincement) : le headless ne produit que des gestes propres.',
    consigne: 'Ouvre ?seed=1 et dessine normalement 5 minutes : pose la paume, repose les doigts, pince et hésite, pan à deux doigts nerveux, zoom avant/arrière rapide. Ne cherche PAS à déclencher le scrub. '
      + 'Bon = le calque ne se vide JAMAIS sans que tu l\'aies demandé (aucun toast « Calque vidé »). Si ça arrive une seule fois : bloquant — note ce que faisait ta main juste avant (nombre de doigts, paume posée ?) et fais `__encre.scrub()` tout de suite (demiToursVus / refusesParDerive).',
  },

  /* ───────────── T10 · SCRUB — transition 3 → 2 doigts, et le message ───────────── */
  // Prouve au headless : les deux toasts exacts (« Calque vidé — ⌘Z pour annuler », « Calque déjà vide »).
  // Ne prouve pas : le saut au lever d'un doigt (centroïde réel), ni « est-ce assez visible ? ».
  T10: {
    mode: 'MAIN',
    raison: 'Lever UN doigt sur trois en plein mouvement (saut de centroïde réel) et jugement de visibilité du toast : injouable/injugeable en headless.',
    consigne: 'Ouvre ?seed=1, 3 traits. (1) Frotte à trois doigts et LÈVE un doigt en plein mouvement en continuant à bouger les deux autres : le canevas doit suivre les doigts sans saut (avant : 204 px de saut). '
      + '(2) Frotte franchement : toast « Calque vidé — ⌘Z pour annuler » (≈ 3,3 s : 2 s + 45 ms par caractère). (3) Re-frotte sur le calque vide : toast « Calque déjà vide ». '
      + 'Bon = pas de saut, les deux messages lus. Dis si une action aussi destructrice mérite plus visible qu\'un toast (ex. flash du calque). '
      + 'Déjà vérifié en headless : les deux toasts sont exactement ces textes-là ; le saut à la transition n\'a pas été rejoué (le centroïde synthétique ne saute pas comme une main).',
  },

  /* ───────────── T11 · PINCH-TWIST — zone morte 8°, pan droit ───────────── */
  // Prouve au headless : zone morte 8° retranchée (5° → 0, 12° → 4°, 40° → 32°), pan 2 doigts quasi parallèle → angle 0.
  // Ne prouve pas : deux doigts humains (jamais parallèles) et « 8° est-il au bon endroit ? ».
  T11: {
    mode: 'MAIN',
    raison: 'Deux doigts humains ne restent jamais parallèles : la dérive d\'angle d\'un VRAI pan à deux doigts, et le jugement des 8°, ne se fabriquent pas.',
    consigne: 'Ouvre ?seed=1, 3 traits. (1) Deux doigts posés, tords lentement : rien ne tourne jusqu\'à ~8°, puis la rotation démarre à ZÉRO (pas de saut de 8°). (2) Fais 10 pans à deux doigts francs, dans tous les sens, sans chercher à tourner. '
      + 'Bon = après les 10 pans le canevas est encore droit (aucune pastille en bas à droite n\'est apparue). Si la pastille apparaît en panoramiquant : la zone morte est trop basse (ou exiger que la torsion domine la translation). Dis aussi si 8° paraît coincé. '
      + 'Déjà vérifié en headless tactile : torsion 5° → angle 0 ; 12° → 4° ; 40° → 32° (seuil retranché, aucun saut) ; pan à deux doigts avec 1 px de bruit → angle 0.',
  },

  /* ───────────── T12 · PINCH-TWIST — centroïde, sortie, snap 90° ───────────── */
  // Prouve au headless : la pastille apparaît dès que ça penche et un tap remet 0 ; PAS de snap 90° sur la torsion (88° → 88°).
  // Ne prouve pas : le centroïde sous de vrais doigts, ni « le snap aide-t-il ? ».
  T12: {
    mode: 'MAIN',
    raison: 'Centroïde sous de vrais doigts et jugement du snap au doigt ; déjà vérifié : la pastille en bas à droite apparaît et remet 0 d\'un tap, MAIS le snap 90° n\'est PAS appliqué à la torsion (brut 88° → 88°, 92° → 92°) contrairement à ce que dit la ligne.',
    consigne: 'Ouvre ?seed=1, 3 traits, zoome sur un détail. (1) Deux doigts autour du détail, tords : le détail reste sous tes doigts pendant toute la torsion. (2) Regarde en bas à droite : la pastille est là ; tap → canevas droit, pastille disparue. '
      + '(3) Approche d\'un quart de tour : ATTENTION, le code n\'accroche PAS à 90° au doigt (le snap ±3°/±5° n\'existe que pour `R` + souris, nav.ts ~652 vs ~836) — le pupitre se trompe ici. Bon = centroïde tenu, sortie visible et efficace. '
      + 'À trancher : veux-tu le snap 90° aussi sur la torsion (une ligne : passer par angleVoulu) ? Dis « oui snap » / « non ».',
  },
}
