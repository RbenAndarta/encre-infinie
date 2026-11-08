# Dossier de Reda — questions de goût, arbitrages et gestes à jouer (versé le 01/10)

> Tout ce que les agents et les gardes ont laissé à TRANCHER PAR REDA pendant le mandat autonome (30/09 → 01/10).
> Aucune de ces questions n'a été tranchée seule : le défaut en place est indiqué entre crochets ou dans le texte.
> À présenter à Reda en fin de V1 (il fera ses tests à ce moment-là), regroupé par thème.

# À verser aux registres après le commit A28 (constats.md / feuille de route / dossier Reda)

## Constats
- A40 (30/09, implémenteur de la fusion, script scratchpad/diag-gomme.mjs) : une bande de gomme gardée dans le calque
  du DESSUS (morsure partielle) MIGRE avec « Fusionner vers le bas » et mord l'encre du DESSOUS : dessus Normal 100 %
  → 950 px changés, pixel (475,330) bleu (38,98,217) → papier. HEAD comme patch. Contredit la leçon n°53 (« la gomme
  survit à la fusion »). MAJEUR (le dessin change à la fusion). À faire.

## Dossier Reda (questions de goût / UX)
- Fusion vers le bas d'un calque NON neutre (opacité < 100 % ou mode ≠ Normal) : aujourd'hui REFUS nommé + sortie
  « Combiner vers le bas (groupe) ». Procreate fusionne toujours en gardant l'aspect (raster). Options : « Fusionner
  quand même » après avertissement (perte acceptée), ou « Aplatir en image » quand le calque-image (P4) existera.
- Dessous non neutre sous un dessus Normal 100 % : l'encre du dessus prend l'opacité / le mode du dessous (sens
  « dessiner dans ce calque ») — garder ?
- Bout gomme Wacom : anneau au survol (pas seulement au contact) ; `[` `]` pendant le geste règlent la brosse, pas la
  gomme.
- Trait doux (D3′) : couture des rubans sous le masque des tuiles de calque entre deux paliers, mise au point 100-250 ms.

## Feuille de route
- P0 : A40 (gomme qui migre à la fusion) ; fusion : visibilité (calque masqué fusionné) non mesurée ; fondu de
  naissance des copies à chaque fusion (~150 ms).
- A39 (lame : bulbe de départ des traits effilés perdu) — impl-a28 l'ajoute au registre.

## Ajouts 30/09 ~04:00
- A41 (implémenteur du bout gomme) : gomme PIXEL « tous les calques » — l'APERÇU pendant le geste ne montre que le
  calque ACTIF (encoches 289/289/0 px), le relâché efface les trois : l'aperçu ment (promet moins que le résultat).
  À faire (le relâché interrompu est aligné sur le relâché normal dans la tranche du bout gomme).
- Numérotation : A31 a pris la leçon 171 ; la leçon du bout gomme devient 172 à l'intégration (et celle d'A28 reste 166).
- Bout gomme, effet de bord : un geste de sélection resté levé est ANNULÉ au posé suivant du même pointeur (sémantique
  d'abortGestures, comme Procreate) — à dire dans le dossier.

## Ajouts A9 (30/09 ~04:10)
- A42 : LASSO à main levée INERTE à ×10²⁰ (étage 2, décor près de x racine ≈ 460) : sélection 0, candidats 0, HEAD comme
  patch ; tap et ⌘A marchent. Cause probable : `chemin` / `cheminVersEcran` en unités de RACINE, effondré quand
  ulp(x racine)·zoom > pixel (≈ 5,7e6 px). Repro scratchpad/a9-snap-agent-a6732/debug-lasso-e20b.mjs. MAJEUR (outil
  mort en profondeur).
- A43 (observation) : un saut direct `zoomAtDirect` de ×10⁶ à ×10²⁰ laisse la caméra à l'étage 1 avec un zoom local de
  2,3e10, hors de la bande [2⁻⁴, 2³²), après 6 frames / 400 ms (une seule descente). À instruire (lien A36 vol).
- B13 (dette zoom phase 2) : cadre et poignées de sélection INVISIBLES en profondeur (drawSelectionBox, handlePositions,
  bulle d'angle, recentrerSelection projettent depuis la racine) — le volet « ouvrirSnapBoite et guides » est soldé par
  A9 ; le reste (B13 + B16 layoutStrokeXform) = tranche dédiée, P0 pour « transformations en zoom profond » du mandat.
- MÉTHODE : le scratchpad est PARTAGÉ entre agents — un build `dist-patch` a été écrasé par un autre agent (03:32).
  Chaque brief doit imposer un sous-dossier au nom de l'agent.

## Ajouts A32 (30/09 ~05:00)
- A32 (b) n'est PAS un bug distinct : le trou BOJA = 7 bandes du calque « Pluie » (visible) ; calque masqué + Lueur ne
  participe pas (mesuré 0).
- A44 (tuiles qui MENTENT, mesuré par banc:tuiles-calques, dettes déclarées dans le banc) : écrêtage hors base (197),
  Alpha Lock hors encre (219) → la tuile montre l'encre écrêtée / le débord ; opacité de calque sur encre (108) et
  Multiplier (8 / 133) approximés ; effets (flou) absents des tuiles (144). Cure = « tuiles par calque » (compose
  chaque plage dans une cible transparente) — rejoint D3′ (tuiles de calque du moteur de brosses) : à concevoir
  ENSEMBLE. Écrêtage/Alpha Lock : stencil par plage de calque (tranche possible avant).
- A45 : en ?legacy=1, la gomme pixel est inerte de près mais appliquée par les tuiles (préexistant).
- Leçon proposée (A32) : « à plat, une gomme ne peut pas peindre le fond ; et un clear de profondeur exige depthMask vrai ».

## Ajouts A44 (30/09 ~05:45)
- A47 : la TUILE rebouche une coupe plus étroite que deux rayons (`appendStroke` prolonge chaque segment d'un demi-rayon
  aux deux bouts → un morceau coupé déborde d'un rayon en carré) ; mesuré sonde-coupe.mjs (aplat 60, gomme destructive
  40, trou x 569-611 rebouché de loin, ouvert de près). La tuile ment (leçon 31). À faire.
- A48 : en vue lointaine, `compose` met `clipOn` à faux → les meshes d'un calque ÉCRÊTÉ posés par-dessus les tuiles
  (verrou d'épaisseur, glissement, loupe) s'y composent SANS écrêtage. À faire.
- A44 couverture BINAIRE : base translucide / bords AA → écrêté à pleine couleur de loin (approximation, non mesurée) ;
  soldé par les tuiles de calque (D3′).
- Ports : j'ai donné 5271+ à impl-a37 ET impl-a44 a pris 5271/5272 → attribuer des plages disjointes par agent.

## Ajouts B13 (30/09 ~06:00)
- A49 : `layoutStrokeXform` pose à `originX` avec k = vueZoom/drawZoom même un trait à LOUPE ou à ARÊTE, entre le posé
  de la poignée et le 1er mouvement (`retirerLoupe` pas encore passé), et tout le geste en ?legacy=1 → le trait SAUTE.
  Déjà vrai à la racine, atteignable pour un ancêtre non racine après B13.
- A50 : `retessPreview` : si `camera.zoom` = Infinity (≥ 32 étages), log(Inf/Inf) = NaN, le `continue` n'est jamais
  pris → un parent reconstruit à CHAQUE frame (boucle qui se ré-arme sans fin).
- B56 / B57 (au registre des dettes zoom) : flipSelection / rotationExacte pivot faux à cheval ; `F` et l'export
  « tout le dessin » mêlent les nœuds. + `tessOptionsFor(s)` compare camera.zoom (racine) à s.drawZoom (nœud) : détail
  bloqué à 1e6 pour un trait profond ? à vérifier.

## Atelier séance 2 (30/09 07:55, build 2148999 sur 4180, poste visible)
- Document de la séance 1 (24 864 traits) : vue dense affichée d'emblée (A31) ; perf tiles 22 ms, compose 8 ms.
- A36 remesuré : saut « pièce » (×38) → « rue » (×1) : image COMPLÈTE à ~270 ms (avant : par morceaux ~15 s) ;
  restent 2 images presque vides (144-222 ms, fond seul + un patch) → P4 bis (image basse résolution, jamais de trous)
  et le vol P1. Saut ×1 → ×38 (« pièce ») : transitoire de NAISSANCE tramée ~1-2 s (fond de pièce absent à 0,4 s,
  complet à ~2,6 s) → précuisson de la destination (P1).
- Saut vers « livre » (×1695) : aucune transition visible (130 ms).
- Incident : un 404 au chargement (ressource non identifiée — favicon ou police ?) à instruire.

## B13 (30/09 ~09:00) — GRAVE
- A52 (BLOQUANT, présent sur HEAD) : un lasso à main levée relâché à ×10¹² laisse son chemin OUVERT (toujours au
  relâché) ; un zoom vers ×10¹⁸ fait alors TOMBER LA PAGE (« Target crashed »). Chemin refermé par Échap → aucun crash
  jusqu'à ×10²⁰. Famille A42 (chemin rangé en unités de racine). Script scratchpad/impl-b13/debug/chemin-crash.mjs.
  → PRIORITÉ (perte de travail possible) ; à traiter AVEC A42.

## D1 (30/09 ~10:00) — questions de goût pour le dossier de Reda (Aérographe)
- Q1 : aujourd'hui Light Glaze à flux 100 % : le CŒUR plafonne à l'opacité (ne fonce pas), seuls les bords doux
  s'accumulent jusqu'au plafond. Voulu ?  Q2 : opacité = PLAFOND (aujourd'hui) ou MULTIPLICATEUR (croisement à 50 % → 75 %) ?
- Q3 : dureté d'usine 0 % ? Q4 : taille max 160, défaut 48 ? Q5 : la tête du vif se refait sur ~130 px pendant le
  tracé — acceptable ? Q6 : masse perçue dans les tuiles = aplat d'opacité (1+dureté)/2, sans bord doux au dézoom ?
- D1 : REMPLISSAGE rouge (50 gros doux à dpr 2 : 19-22 ms p95) = le SAS avant D3′ ; plafond 30 M dit, pas appliqué ;
  répliques de symétrie seulement au relâché ; pas de fondu au pan ; hit-test / pipette sur un doux non vérifiés ;
  vignette = flou 2D, pas le shader.

## UI barre (30/09 ~15:00)
- banc:effets-zoom : 22 KO IDENTIQUES sur la base (le banc attend « Flou +18 px », l'app affiche « ▸ Flou +18 px à
  l'écran (18 u) » depuis A34) → banc PÉRIMÉ à remettre à jour (petite tranche bancs).
- Panneau Repères : icônes EMOJI (🐣 🏠 🌍) contraires à la règle « aucun emoji » → P6.
- Arbitrages de goût (barre du haut) : ciseaux/cutter restent en haut ; Repères/Guides/Texte visibles ; HUD sur la barre
  (au-dessus du « ••• ») ; format du zoom (% puis ×250 puis exposant) ; délai 1 s ; libellés d'historique « Annuler : Trait »,
  lots nommés par leur 1re op (Texte/Remplissage à nommer) ; panneau Texte ancré sous son bouton (x 310-612).
- Toasts : durée 2 s + 45 ms/caractère (≤ 6 s) — vérifier les parcours qui supposent 2,4 s.
- Menu au tap sur le HUD (Ajuster / 100 % / Redresser) = pastille de vue (P2) ; carré de la barre latérale = pipette ;
  couleurs mesurées de Procreate — à faire.

## Dégradé (spec d76aa5b, § 10 : 15 questions de goût)
- Emplacement : Ajustements → Dégradé (proposé) vs 11ᵉ bouton de la barre vs onglet Couleurs + ColorDrop.
- Interpolation par défaut : Classique sRGB (proposé) vs Perceptuel OKLab.
- Arrêts par défaut, retracer vs nouveau dégradé, mode de fusion porté par le calque vs l'objet, zone = vue vs illimitée,
  geste de retrait d'un arrêt, Alpha Lock VIVANT (≠ Procreate), « Fondu » en V1 sans masque de calque, sens angulaire,
  raccourcis (G, ⇧ 15°), tramage. Détail : docs/degrade/spec.md § 10.

## A36 final (vol) — questions de goût
- Durée 0,6-3 s proportionnelle à la distance ; profil en trapèze ; Vue globale qui VOLE au lieu de sauter ; blur de
  fenêtre qui ARRÊTE le vol (ou atterrir directement ?) ; flou ×32-38 des tuiles ancêtres pendant une plongée ;
  saut plutôt que vol pour les très longs trajets profonds ; apparition sans fondu des tuiles précuites.
- Sous-couche retirée : aucune tuile sous un chunk ; trous ≤ 3,2 % (contre 81,5 % au témoin).
## A38 final — à dire à Reda
- Coût v2 : triangles +34 %, mémoire des chunks +19 à +27 % (pire cas brut +50 %) ; à vérifier par perf() sur l'Air.
- A39 lame : cas fautifs 26,7 % → 35,4 % mais pires ÷4 ; rouges connus 60 Hz (0,70 px) et ruban vif 120 Hz.
- A38 (question de conception, leçon 166) : fuseau de départ FIXE du ruban vif = de l'encre APPARAÎT au lever sur les
  traits courts à la Plume calligraphique (jusqu'à 0,42 disque sur une droite de 30 px, 0,17 sur une boucle R15) ; le
  réduire comme au trait fini supprime l'ajout mais fait naître de l'encre FANTÔME (qui disparaît au lever). Laisser
  tel quel (dette `A38-fuseau-depart`) ou l'inverse ? À faire sentir à Reda : Plume calligraphique, petits traits vifs.

## Genre « aplat » (ColorDrop T2) — à DIRE à Reda avant le premier aplat sur 5173
- IRRÉVERSIBLE par document : dès le premier aplat, la base IndexedDB de ce document passe en v2, et `main` comme toute
  branche antérieure refusent de l'ouvrir (enregistrement coupé) et refusent son `.encre` v2 (voulu, R9). Un document
  sans aplat reste v1 à l'octet.

## D2 pression → opacité (Aérographe) — 9 questions de goût
1. Armer « Pression → opacité » d'usine (ex. 60 %) ? Aujourd'hui tout est NEUTRE (l'Aérographe d'usine = D1 au bit).
2. Même courbe de pression que la taille, ou une courbe à part ?
3. Fondus à longueurs propres jusqu'à 0, ou partagés avec les fuseaux de taille (Procreate ; impossible sans « Taille 0 % »).
4. Fondu de fin EN DIRECT (la pointe s'éclaircit pendant le tracé) ?
5. Trait plus court que ses fondus : il s'assombrit au lever — accepté, ou fondu fixe (tap presque invisible) ?
6. Atténuation linéaire, extinction après 10 diamètres à 100 % : calibrage ?
7. Vitesse → opacité sans plancher, ou plancher de 8 % comme la taille ?
8. Souris/doigt : aucune réponse à la pression, ou pression simulée par la vitesse ?
9. Atténuation rangée dans « Effilage » (pas de section « Tracé ») ?
- Un trait doux à opacité variable fait passer le document au format v2 (comme un aplat) : irréversible pour main.

## L1 bibliothèque de brosses — questions de goût
- Familles : Encrage (7, dont la Plume calligraphique), Croquis, Peinture, Marqueurs (Surligneur compris), Aérographe.
- Brosses d'usine réglables directement (avec Réinitialiser) plutôt que « dupliquer pour modifier » (Procreate).
- Nom de la copie « Stylo 2 » ; la copie reprend la mémoire de la source.
- Récentes en étiquettes (pas en vignettes).
- Supprimer en deux temps, sans annulation ; Renommer par l'invite système (window.prompt) — à remplacer par un champ
  en place à la Procreate (P6) ? ; deux brosses peuvent porter le même nom ; aucun repère visuel d'une tuile perso.

## Calque-image T1 (magasin d'images) — questions de goût et mesures fenêtrées
1. Refus de place : « il faut 1,0 Mo, il en reste 2 Ko — libère de l'espace disque, puis réessaie » ?
2. HEIC dans Chrome : refus « ce navigateur ne sait pas lire ce HEIC — exporte-la en JPEG ou PNG » ?
3. Photo corrompue dans un .encre : tout le reste relu, la photo dite « manquante » ?
- À JOUER PAR REDA (fenêtre au premier plan) : `ENCRE_HEADED=1 npm run banc:t0-images` phase B (surfaces système :
  canvas ≈ 16 500, octets 0 perte, bitmap-blob → décide la source de téléversement de T3) ; glisser-déposer d'un JPEG
  du Finder, d'une photo de Photos, d'une image d'onglet, ⇧⌘4 puis ⌘V.
- Découverte : le headless de Chrome 154 rend par le VRAI GPU (ANGLE Metal Apple M2) — les mesures GPU en headless
  ne sont peut-être pas toutes invalides (à vérifier : cadence rAF headless).

## L2a partage de brosses — questions de goût
- Format maison (conteneur du .encre, gzip + signature) plutôt que le ZIP de la spec § 3.3.
- « Famille » et « Toutes » n'exportent que les perso ; une brosse d'usine s'exporte seule et revient « Fusain (2) ».
- Suffixe « (2) » plutôt que « 2 » ; l'import d'une seule brosse visible en fait la brosse courante ; dépôt sur la
  toile sans confirmation ; noms de fichiers « Brosses Encrage.encrebrosses » ; la façade désigne par nom exact.

## A40 (gomme qui migre à la fusion) — à dire / question de goût
- Dans un calque fusionné qui porte des gommes du dessus, « Arranger » refuse parfois : « Arrière-plan refusé : ce
  calque porte des gommes venues d'une fusion, et cet ordre ferait passer de l'encre de l'autre côté de leur limite…
  L'empilement est inchangé. » — faut-il proposer une sortie (ex. « Aplatir les gommes » / « Fusionner sans gommes ») ?
- Persistance : rouvrir une ancienne branche sur 5173 après A40 peut faire perdre la limite des gommes fusionnées.

## A41 — question de produit
- La gomme pixel « tous les calques » MORD un calque sous Alpha Lock (aperçu comme relâché, comme sur l'actif). Doit-elle
  plutôt l'épargner ?

## A67 (importeur .encre) — choix de format
- Un .encre dont un NOM de calque/groupe/image est démesuré (30 Mo) : tronquer à la lecture + le dire (proposé, même règle
  que le renommage dans l'interface) ou refuser le fichier entier ?

## ColorDrop T4 (geste du pot de peinture) — 7 questions de goût
1. La palette s'ouvre au RELÂCHÉ du tap (Q2).
2. Aperçu de la zone à 55 %, dessiné par-dessus la moitié intérieure de la ligne.
3. Goutte de 28 px à liseré blanc ; anneau gris pendant le calcul, rouge en cas de fuite.
4. Toast de fuite : « Zone non fermée : le remplissage s'échappe. Fermez le contour, ou dézoomez… ».
5. Goutte posée sur une ligne : la ligne est recolorée (Q7), sans rien dire si la couleur est déjà la même.
6. Une palette ouverte se ferme d'elle-même au début du glisser.
7. Le repli « créneau vide » (gomme plus récente que le contour) se fait sans message à l'écran.
- À jouer par Reda : au Wacom et au doigt (goutte 44 px au-dessus du doigt), premier dépôt de session (à-coup ?).

## ColorDrop T6b (SwatchDrop, glisser une pastille de palette sur la toile) — 3 points de goût
1. Le TAP d'une pastille de palette choisit sa couleur au RELÂCHÉ (~50-120 ms plus tard qu'avant, à l'appui) : c'est
   ce qui permet le glisser. Un relâché perdu (onglet quitté, second doigt) n'adopte rien — c'est l'annulation du geste.
2. Au DOIGT, la pastille partage le geste avec le défilement du panneau : un glisser VERTICAL fait défiler (et n'adopte
   rien), un glisser vers la toile (horizontal d'abord) devient la goutte (`touch-action: pan-y`, le motif des
   balayages de calque). À jouer sur l'iPad : avec le Companion flottant AU-DESSUS de la toile, déposer vers le BAS
   ne part pas (le geste vertical est au défilement).
3. « Continuer à remplir » après un SwatchDrop remplit de la couleur de la NUANCE déposée (pas de la couleur active) ;
   toute couleur choisie ensuite (palette, nuance tapée, pipette) la remplace.

## ColorDrop T9 (zone plus grande que l'écran) — 2 décisions prises pour Reda (08/11)
1. Une zone qui touche encore le bord après la seconde passe (quatre écrans) est refusée avec : « Zone ouverte, ou
   plus grande que quatre écrans — dézoomez » — une vraie fuite et une zone géante sont indiscernables à un cadre
   fini, la phrase le dit au lieu d'affirmer « non fermée ».
2. L'APERÇU au maintien n'est PAS étendu (il reste la zone de l'écran, trop coûteux à recalculer pendant le
   glisser) — et c'est dit : le relâché peut remplir plus loin que l'aperçu ne le montrait.
- À jouer par Reda : un grand cercle qui déborde de l'écran, goutte dedans ; puis un contour ouvert.

## ColorDrop T7 (calque de référence) — 3 points de goût
1. GOUTTE SUR UNE LIGNE DE LA RÉFÉRENCE : refusée et dite (« Goutte sur une ligne du calque de référence — posez-la
   dans une zone »). Procreate, lui, REMPLIT les pixels de la ligne dans le calque courant (une tache de la forme du
   trait, sur le calque de couleur). Garder le refus, ou poser un aplat de la forme de la ligne sur la cible ?
2. CIBLE AU-DESSUS DE LA RÉFÉRENCE (cas 3) : l'aplat s'arrête au BORD de la ligne (juste au zoom du geste seulement), et
   un message le dit une fois par session (« Placez le calque de couleur sous l'encrage… »).
3. Décisions prises pour Reda (07/11) : une seconde goutte dans la même zone RECOLORE l'aplat du calque de couleur ;
   « Dupliquer » ne copie pas le drapeau (un seul par document) ; « Fusionner vers le bas » d'un calque de référence
   passe le drapeau au fusionné.
- À jouer par Reda : encrage sur un calque, couleurs sur un calque dessous, « Calque de référence » au menu du calque
  du haut, puis remplir plusieurs zones du calque du bas, et recolorer d'une seconde goutte.

## D3′a (tuiles de calque des traits doux) — 3 questions de goût
- Q1 COUTURE (gate prévu par la spec) : sous un ciel à l'aérographe, entre deux paliers de zoom, les traits plus anciens
  sont légèrement ré-échantillonnés (moyenne ≤ 0,46/255, pire 40-55/255 sur quelques pixels de bord, à ×1,4 et ×6).
  Acceptable ? Sinon : recuisson au zoom exact au repos (D3′b).
- Q2 Mode de composition : composite exigé seulement pendant que des tuiles sont montrées → à chaque bascule (sélection,
  palier non cuit), les bords d'un opaque récent posé sur un doux changent un peu d'anticrénelage ; l'alternative
  (composite gardé dès la 1re tuile) coûte ×1,3-1,6 sur le sas.
- Q3 Délai de 250 ms après chaque lâcher avant toute cuisson : la sensation convient ?
- À jouer par Reda : un ciel de 40-50 traits d'aérographe (?labo=1), pan fluide (avant ~20 ms/frame, maintenant ~8).

## A74 (symétrie en zoom profond) — 2 questions de goût
- Q1 DÉTAIL SYMÉTRIQUE LOIN DU CENTRE (constat A80) : en zoom très profond (au-delà de ×4·10⁹), un trait dessiné à plus
  d'une « unité de zoom » du centre de l'axe est posé SANS ses copies, avec le message « Symétrie suspendue… trop loin »
  (ex. un pétale de mandala centré à ×1, retouché à ×10¹⁰). Ses copies tomberaient dans une zone que l'app n'affiche
  jamais. Acceptable tel quel, ou chantier « poser chaque copie dans la zone de zoom voisine qui la contient » ?
- Q2 TRAIT SUR L'AXE MAIS LOIN DU CENTRE (garde A74 v3, N3) : un trait près de la LIGNE miroir mais loin du point
  d'ancre (le nez d'un visage retouché en profondeur, axe vertical ancré au centre du visage) est refusé de la même
  façon, alors que sa copie verticale resterait visible. Une règle plus fine (accepter chaque copie qui reste visible)
  le lèverait, au prix de copies PARTIELLES en quadrant/radial (certaines posées, d'autres non). Préférence ?
- À jouer par Reda : symétrie V, trait hors axe à ×1 puis sur son repère « bug » ; Pan lent (l'axe suit l'encre) ;
  dézoom ×100 (l'axe reste) ; plonger ailleurs (message « hors de portée »/« trop loin », Réinitialiser recentre).

## UI-1 (Brush Studio sans prose, 02/10) — 6 questions de goût
Défaut appliqué partout : la présentation de Procreate (libellé + capsule de valeur + piste fine, interrupteurs,
segmentés, en-têtes en casse normale). Écarts et choix laissés à Reda :
- Q1 DEUX CURSEURS DANS L'APP : ceux du Studio sont maintenant ceux du Brush Studio de Procreate (piste fine remplie
  en bleu, bouton rond bleu, remplissage depuis le centre pour la vitesse) ; ceux de la barre latérale gardent la
  pilule grise sur piste vide (T9). Procreate a aussi les deux. Garder, ou unifier ?
- Q2 LA BULLE « i » SUR LES EN-TÊTES : Procreate n'a AUCUNE aide dans le Studio. La part utile des 28 paragraphes
  retirés (≈ 8 200 caractères) vit dans l'infobulle de l'en-tête (survol, signalée par un petit « i »). Garder,
  ou retirer les « i » et verser ces textes dans un futur manuel ?
- Q3 CINQ SOUS-LIBELLÉS D'UNE LIGNE gardés (Procreate n'en a aucun) : « Réglage global : vaut pour toutes les brosses »
  (Prédiction), « Pour tout le document, pas par brosse » (taille du grain), le refus du grain quand il mord, « Trait
  doux : embout toujours rond… », « Au stylet seulement · figée dans le trait au posé » (pression → opacité). Ce sont
  des avertissements qui évitent une surprise. Garder ?
- Q4 VALEURS EN CHIFFRES : les capsules disent « 0 % », « ×0,6 », « éteinte » ; Procreate écrit les extrêmes en mots
  (« Aucun », « Max »). Non changé dans cette tranche (sans effet sur le réglage). À faire ?
- Q5 LES REFUS TECHNIQUES QUITTENT L'INTERFACE : « inclinaison → opacité/grain/bavure », « jitter par tampon »,
  « opacité de gomme », « vitesse → opacité » et « effilage d'opacité » sur un ruban — ils ne sont plus écrits dans le
  Studio (leur explication est dans `docs/comparatif-procreate-2026-09/2-brosses.md`). Il n'existe pas de manuel
  utilisateur : faut-il en ouvrir un (Procreate a son Handbook) ?
- Q6 NOMS DE GROUPES À LA PROCREATE dans la colonne : « Pression » (section Apple Pencil), « Vitesse » (section
  Dynamique), « Variation par trait » + « Pression → couleur » (Dynamique de couleur), « Effilage » (au lieu de
  « Effilage (taper) »). Les NOMS DE SECTION de la colonne de gauche (dont « Apple Pencil » → « Stylet ») attendent
  la tranche 2 (nav à icônes).
- Non touchés par cette tranche : arbitrages 3 (« Terminé » bleu ou jaune-orangé) et 4 (bloc d'essai sur le papier
  ou sur fond sombre) de l'étude 1.
- À verser aux constats (préexistants, HEAD comme patché, NON corrigés ici) : la CAPSULE de « Taille du motif »
  (Grain) ne suit pas le curseur — `setGrainTaille` part à l'hôte sans repasser par `refresh` (curseur à 436, capsule
  « 64 px ») ; les cas NEUTRE au hachage de `banc:brosses` et de `banc:vignettes` sont rouges HEAD contre HEAD
  (empreinte d'un geste horodaté, résidu d'horloge A38) ; `banc:harmonie` toujours planté (A73).
