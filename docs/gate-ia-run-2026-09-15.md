# Run « suite du gate IA » — 2026-09-15

Source : les réponses de Reda dans le pupitre 00271356 (37 gestes / 37 jugés, 11 arbitrages / 42,
1 ajout, 28 captures lues) + le journal `docs/journal-test-mcp-2026-09-06.md` § 19.
Régime : une tranche par item, agents Opus pour le moteur, garde `hot-path-guard` bloquante
avant chaque commit touchant `src/`, banc joué, un commit par tranche sur `vague10-theme`,
JAMAIS de merge sur `main`, jamais de serveur sur 5173 (le canevas de Reda), bancs sur 5174.

Condition `/goal` proposée : « Tous les items de docs/gate-ia-run-2026-09-15.md sont à l'état
FAIT (commit sur vague10-theme, garde RAS, banc joué) ou PARQUÉ avec la raison écrite ; le
pupitre 00271356 est republié avec les nouveaux tests et l'ajout marqué traité ; le bandeau
vert de docs/prompts-reprise.md est à jour. »

États : À FAIRE · EN COURS · FAIT (sha) · PARQUÉ (raison).

## Poids du bundle — plafond du run

Règle du dossier (§ 3.1) : chaque budget se relève depuis la référence réellement MESURÉE, avec sa
raison écrite. Référence = 366,31 ko gzip (MCP clos, 1e991a5). Mesures du run : T1 gomme 366,47 ·
T2-T6 formes 367,77 (l'option `ferme` du tessellateur — passe de spline cyclique, amorce, disque de
jonction — pèse ~1,3 ko ; c'est le prix d'une jonction rendue comme un sommet, il n'y a pas de version
plus courte qui tienne les trois mécanismes). **Plafond du run : 369,80 ko** (référence + 3,5 : les
tranches UI restantes T7/T8/T9/T10/T11 ajoutent des sorties, des libellés et des cas d'état, ~0,4 ko
chacune). Chaque tranche note son delta ici ; un dépassement se DIT et se justifie avant le commit.

## A. Le dessin (moteur) — agents Opus, séquentiels

| # | Item | Source | État |
|---|------|--------|------|
| T1 | **Gomme pixel : la découpe au relâché rebouche/déforme** au lieu de garder la forme exacte de l'aperçu (gomme plus fine que le trait, souris à pression simulée). Reproduire, diagnostiquer, corriger — ou refuser la découpe (bande gardée) quand la géométrie ne peut pas reproduire l'aperçu, avec un refus nommé. | ajout « la gomme par pixel », arb 2.2.1 (3 captures) | FAIT — diagnostic mesuré (la bande passait ENTRE deux points du trait, `mordus 0`, rien posé : non-événement), correctif = `axeRencontrePoly` + refus nommé « bande plus fine que le pas du trait », bande gardée = l'aperçu au pixel ; banc:gomme-destructive 44/0/5 (témoin 33/0/3), garde RAS + 4 remarques appliquées, leçon 150 ; arbitrage N1 pour Reda |
| T2 | **Formes fermées sans fuseau à la jonction** : carré, rectangle, triangle, étoile cristallisés ET primitives API fermées gardent les fuseaux d'effilage aux deux bouts qui se rejoignent sur un COIN (le bloc de fermeture du tessellateur exige une tangente continue, vraie pour le cercle seulement). Attendu : jonction invisible, forme « parfaite ». | B.2, B.5, C.1, C.2 (captures : coin crocheté, pointe d'étoile effilée) | FAIT (garde en cours sur T2-bis) — `brosseFermee` (un seul producteur : QuickShape, `dessin.primitive`, `dessin.chemins` avec `Z`) : fuseaux à 0 ET jonction rendue comme un sommet ordinaire (amorce du filtre, spline cyclique, pas de caps, disque de jonction) ; 4 coins du carré à 0,0 % d'écart, cercle r=240 jonction 1,000 ; banc:jonction neuf 14/0/8 + 4 rouges CONNUS (étoile/hexagone à sommets serrés 0,90-1,12 → arbitrage N2) ; leçons 151-152 |
| T3 | **Épaisseur constante d'une forme cristallisée redimensionnée** : « le trait s'amincit quand le cercle grandit, grossit quand il rétrécit » (pression simulée par la vitesse re-jouée sur des points plus espacés). | arb 2.1.3 (remarque) | FAIT — `brosseSynthetique` : `simulatePressure: false` pour tout tracé synthétisé (formes cristallisées ET ligne ⇧/mode ligne) ; épaisseur r=60 / r=240 : 0,604 → 0,963 |
| T4 | **Pivot de ⌥ = centre exact** (décalage ~largeur ÷ 130 à chaque appui/relâché). | arb 2.1.5 « Visible, à corriger » | FAIT — `centreDeForme` sans le doublon du point de fermeture : dix appuis de ⌥ → bbox écart 3,264 px → 0,000 |
| T5 | **Un tap sous ⇧ ne pose rien.** | arb 2.1.6 | FAIT — `ligneMaxEcart2` (excursion maximale, pas la corde) < `DRAG_EPS_PX` → rien posé, aucun pas d'undo ; tap sans ⇧ pose toujours ; leçon 153 |
| T6 | **⌥ sur un triangle cristallisé → triangle équilatéral** (aujourd'hui ⌥ n'agit que sur cercle et carré). | C.2 « pas pour le triangle » | FAIT — ⌥ sur un triangle cristallisé → équilatéral inscrit (centre = celui de T4, rayon moyen, orientation du premier sommet), réversible au relâché ; côtés 389/432/371 → 397,47 ×3. Polygones m ≥ 5 : non fait (dit) |

## B. L'UX des outils

| # | Item | Source | État |
|---|------|--------|------|
| T7 | **Outil sélection : sortie et état.** Reproduire : « reste activé quand il ne le faut pas », « cliquer un autre outil pas toujours pris en compte », « Échap ne sort pas », « lasso + mode ligne sélectionne un trait ». Corriger : Échap sans sélection rend la brosse ; l'outil se quitte au bouton ; mode ligne sans effet sur le lasso ; « Sélectionner le contenu » (panneau Calques) allume l'outil Sélection. | C.12, arb 2.2.3, C.9 (capture) | FAIT — garde RAS après un tour (verdict d'Échap qui lisait le modèle pendant que le bouton montrait le dérivé, touche `a` gardée par `demanderModeLigne`, pilote gardé, 13 bancs/parcours rejoués avec témoin sur worktree). Fait à porter au pupitre : sous S avec une sélection ET le mode ligne, UN Échap défait la sélection seulement, le SECOND quitte l'outil et le mode ligne se rallume sous la brosse (« un seul Échap fait les deux » ne vaut que sous une brosse). — reproduction d'abord : le mode ligne n'a JAMAIS dessiné sous le lasso (l'indicateur mentait), le changement d'outil était pris même pendant un geste (barre fantôme), « Annuler Échap » absent sans sélection. Cinq correctifs : (A) l'indicateur du mode ligne suit l'outil (grisé sous S) ; (B) Échap sans sélection ni geste quitte l'outil, toast « Sélection fermée » ; (C) second tap sur le bouton d'outil choisi = quitter (sortie tablette) ; (D) verrou de geste sur les six boutons d'outil, toast ; (E) « Sélectionner le contenu » allume S + barre. banc:selection-sortie neuf 12/0/3 (témoin 5/6/3), gestes/rotation/selections-nommees/visee verts, pilote de banc : vérifie l'état atteint avant de cliquer ; gzip 368,04 (+0,27) ; leçons 154-155 |
| T8 | **État actif > survol** : un bouton allumé reste allumé sous la souris (3 boutons à bascule, surtout thème clair). | arb 2.2.2 (« bouton actif qui le restait ») | FAIT (garde RAS) — deux règles CSS (`#sidebar button.actif:hover`, `#topbar button.ouvert:hover` → `--accent-appui`) : le survol avait la spécificité (1,2,1) contre (1,1,1) ; prouvé au pixel composé, deux thèmes ; banc:habillage neuf 39/0/4 |
| T9 | **Doctrine des réglages inactifs : ATTÉNUÉS (grisés)** — choix par défaut (convention la plus courante) faute de réponse lisible : rangée d'échelle de la gomme visible mais grisée sous la gomme pixel ; bouton mode ligne grisé sous la gomme. Reda peut renverser au pupitre. | arb 2.2.1 (prioritaire) | FAIT (garde RAS) — classe unique `.hors-outil` (opacité 0,45) ; après garde : le mode ligne bascule sous TOUT outil comme ses voisins (un mode armé visible sans sortie était un état sans sortie), le toast dit « armé … dès que tu reprends un pinceau » ; `#btn-ligne`/`#btn-epaisseur`/`#btn-accroche` atténués sous la gomme (le mode reste armé, pastille lisible), rangée « Cette échelle » du popover gomme visible mais atténuée + `aria-disabled` + tooltip ; un seul retrait d'opacité (les opacités se multiplient, leçon 156) |
| T10 | **Texte** : (a) le bloc se pose LÀ OÙ ON CLIQUE avec l'outil T, pas au centre de la vue ; (b) compteurs vivants pendant la frappe + phrase au présent (« Se posera en contours ») ; (c) ⌘ double-tap T n'ouvre plus un bloc au centre sans clic. | C.3, arb 2.4.1 | FAIT (garde RAS après un tour : « armé » ne survit plus au changement d'outil — `select()` referme le panneau Texte —, une seule composition par frappe, commentaire corrigé) — (A) armé = panneau ouvert sans bloc (dérivé, aucun drapeau) : un clic sur le canevas pose le bloc au point cliqué (ancre = début de la ligne de base), T n'ouvre plus de bloc au centre, « + Ajouter du texte (au centre de la vue) » reste ; (B) compteurs vivants à chaque frappe (queue commune `reveillerCaret`) + bandeau collant « 3 caractères · 1 ligne » ; (C) « Se posera en CONTOURS — … » pendant la frappe, toast « Texte posé en contours » inchangé. Prémisse de 2.5.2 FAUSSE : un clic hors du bloc POSE le texte (mesuré). banc:texte 27/0/6 (témoin 18/0/3), texte-colonne 20/0/2, echap 9/0/1, api 24/0/8 ; gzip 368,78 (+0,23) ; leçon 157 |
| T11 | **Copie de secours** : dire combien de copies existent, habillage de la carte. | C.8 | FAIT (garde RAS) — bande « Copie de secours » de la galerie : cadre, titre, nom en gras, méta, date relative (absolue au survol), phrase « La dernière suppression est gardée — une nouvelle suppression la remplace » (prouvé sur le disque : une seule copie) ; banc:secours 45/0/8 |
| T12 | **Galerie plein écran façon Procreate** (au lieu d'un popover), idem l'icône clé. | D.1.2 | PARQUÉ — chantier d'habillage à part (vague galerie), inscrit à « La suite » du pupitre |
| T13 | **Lettres PLEINES** (texte) et **modifier un texte déjà posé**. | C.3 | PARQUÉ — le moteur ne rend que des traits (aucun remplissage de polygone, pas de triangulation) : « glyphes pleins » = tranche connue qui exige un chemin de maillage plein dans le moteur chunké ; l'édition après pose exige de garder le bloc vivant (le texte devient des traits par conception, leçon n°74). Inscrits à « La suite ». |

## C. Le MCP

| # | Item | Source | État |
|---|------|--------|------|
| T14 | **Onglet masqué → refus immédiat** (`onglet-masque`) au lieu de 60 s de silence ; `encre_pont_etat` dit « connecté mais masqué » ; `docs/api.md` § 10. | D.3.2, D.4.1, D.4.2, journal § 19.2.1 | FAIT — serveur (7240cb9) + onglet : l'onglet annonce sa visibilité (`visibilite` à l'appairage et sur `visibilitychange`) et refuse localement en `verrou` « onglet masqué » ; banc:mcp 89/0/25 · 45/0/14 · 128/0/32 (cas réel : masqué → refus < 1,5 s, ceinture onglet, retour visible) ; garde RAS + 4 remarques appliquées. Couvre aussi `perf.mesurer` (voulu) |
| T15 | **Invite `dessiner` en langage naturel** : UN seul argument texte (« dessine-moi une maison au repère 2 ») ; le serveur extrait le numéro (ou le NOM du repère via `reperes.lister`) ; refus clair sinon ; capture de l'invite bornée bien sous le délai de Claude Code. | D.4.4, journal § 11-13, arb 2.8.3 | FAIT (serveur) — UN argument `demande`, numéro ou NOM (résolu par `reperes.lister`, préfixe toléré), sans repère = la vue ; capture bornée 8 s ; `critiquer` accepte un nom ; banc:mcp 128/0/32 ; à VÉRIFIER par Reda dans son terminal (découpage de Claude Code) |
| T16 | **« N'ouvre pas de navigateur toi-même »** dans les refus sans onglet, les descriptions d'outils et l'invite : donner le lien à l'utilisateur et attendre. | D.1.3 (« il ouvre Claude Chrome et dessine dans n'importe quel canevas ») | FAIT (serveur) — `CONSIGNE_LIEN` sur tous les refus, `tools/list` sans onglet, `encre_pont_etat`, description d'`encre_pont_lien` |
| T17 | **Badge de pilotage EN BAS** (il est en haut et recouvre le panneau Calques). | D.2.1 (capture) | FAIT — `#pilotage` en bas à droite (index.html), capture vérifiée sur 5174 (lot ouvert) |
| T18 | **`opId` identique sur brouillon_ouvrir / dessin / valider** : vérifier que c'est le lot (voulu) et l'écrire dans `docs/api.md` ; compteur qui repart à 1 au réappairage. | journal § 13, § 19.2.5 | FAIT (docs) — api.md § 10 : même `opId` pour tout un lot (voulu), compteur propre à la page (repart au rechargement, pas au réappairage) |
| T19 | **Mesurer PENDANT un dessin** : geste réécrit avec le rythme `vivant` (les appels sont séquentiels). | D.4.2, journal § 19.2.7 | FAIT — geste E.4 du pupitre (phrase complète : rythme vivant → spirale → mesure pendant) + l'invite `tester` le dit à Claude |

## D. Le pupitre et la clôture

| # | Item | État |
|---|------|------|
| T20 | `docs/pupitre-captures.js` cassé (`require` sous `"type": "module"`) → `.cjs`. | FAIT |
| T21 | Réécrire en clair les cartes non comprises (C.9, 2.2.1, 2.2.2, 2.2.3, 2.2.5) avec CE QUI A ÉTÉ FAIT et ce qu'il reste à vérifier ; ajouter les 8 tests du journal § 19.2 ; marquer l'ajout traité ; onglet Suivi = ce run ; republier. | FAIT — 14 gestes et 8 arbitrages portent un bloc « Fait depuis » ; C.9, 2.2.1, 2.2.3 réécrits en clair ; 2.2.5 laissé (aucun code, à trancher) ; bloc E = 5 tests neufs (les 8 du journal : 3 sont couverts par les cartes existantes ou par la doc) ; § 2.11 = N1-N3 ; ajout traité en base ; Suivi = ce run ; republié (label « Run 15-16/09 : 10 tranches faites ») |
| T22 | Journal du 06/09 committé ; bandeau vert de `docs/prompts-reprise.md` ; mémoire ; leçons si erreur nouvelle. | FAIT — journal (7240cb9), bandeau 16/09, CAP ACTUEL de CLAUDE.md, mémoire close, leçons 150-157 |

## Arbitrages sans réponse (2.3.1 → 2.10.3, 31)

Aucun changement de code tant que Reda n'a pas tranché : on garde « aujourd'hui ». Exception
déjà tranchée par ses commentaires : 2.4.1 (compteurs du texte → T10). Ils restent ouverts au
pupitre.

## Arbitrages NOUVEAUX à soumettre à Reda (nés du run)

- **N1 (T1, garde du 15/09)** : le refus « bande plus fine que le pas du trait » refuse le GESTE ENTIER
  (bande de profondeur gardée pour tous les traits mordus), y compris ceux qui auraient été découpés
  proprement. Sur une planche aux traits lâchement échantillonnés (gestes rapides, dézoom), la gomme
  destructive devient rare. Question : acceptable (l'aperçu est rendu au pixel, c'est ce que tu as
  demandé), ou découper les autres traits et ne garder la bande que pour celui qui passe entre deux
  points (deux mécanismes dans un même geste, ⌘Z reste un seul pas) ?
- **N2 (T2-bis)** : sur les polygones à sommets SERRÉS (étoile à 5 branches, hexagone), la jonction n'est pas au
  niveau du carré (couverture 0,90-0,93 sur l'étoile, 1,08-1,12 sur l'hexagone selon la brosse, 7 à 12 % sur
  une fenêtre de 40 px). Fermer ce résidu demande de ré-échantillonner le contour sur la grille du filtre de
  lissage — la passe d'entrée de la fonction la plus chaude du projet. Question : le vois-tu à l'œil sur ton
  écran (capture jointe au pupitre) ? Si non, on laisse en rouge connu au banc ; si oui, c'est une tranche
  moteur à part.
- **N3 (T2-bis, garde)** : après « Simplifier la sélection » sur une forme fermée, le tracé simplifié (baké)
  ne se referme plus au sens de la garde du tessellateur : la jonction garde un LÉGER surplus d'encre
  (1,05-1,07 contre 1,02 en rendu direct, contre 0,43 avant la tranche) — pas le retour de l'encoche. Geste
  rare, chemin chaud intact. Question : le vois-tu ? Si oui, tranche à part (relire la fermeture après bake).


## Reprise du 16/09 après-midi — retour de Reda sur la gomme pixel

| # | Quoi | Source | État |
|---|---|---|---|
| T23 | **Gomme pixel : les croisements tombés entre deux points se referment au relâché** quand le même trait est aussi touché à un point ailleurs (le refus de T1 était décidé par TRAIT, l'aveuglement est par CROISEMENT). | 5 captures de Reda du 16/09 (tag, zigzag, trait droit) | FAIT (dbb8681) — `croisementAveugle` remplace `axeRencontrePoly` (segment aux deux sections vides qui croise le bord → refus « bande plus fine que le pas du trait », bande gardée = l'aperçu) ; cas 5bis-U du banc (rouge 6/8 avant, vert après) ; leçon 158 ; pupitre 2.2.1 / 2.11.1 / ajout mis à jour |

| T24 | **La gomme se faisait cristalliser en « Ligne » par QuickShape** (constat de Reda 16/09 : « à l'horizontale la gomme marche, à la verticale non » — sa capture montrait le toast « Ligne — Échap » sur un geste de gomme). Un coup de gomme droit et tenu franchissait `quickShapeArme()` ; l'effacement suivait la forme redressée au lieu du geste. | 5 captures de Reda (tag, toast « Ligne », `gomme()` = coupes 4 sans effet visible) | FAIT (641e316) — `!liveIsErase` ajouté au déclencheur QuickShape (~21347), comme le mode ligne l'excluait déjà (17561) ; banc-quickshape cas 9 (gomme tenue ne cristallise pas, KO→OK) + cas 10 (pinceau cristallise toujours, contrôle) ; leçon 159 ; build vert, gzip 368,82 |
| T25 | **« La gomme marche une fois sur deux »** : une bande qui FRÔLE le bord d'un trait entre deux points (sans croiser l'axe) était invisible à T1 (mordus 0, l'entaille de l'aperçu se refermait) ou réduite à une tranche (mordus 1, retiré 3-15 px au lieu de ~400) — 3e trou de la famille 150/158. | bilans de Reda (efface MAL = découpe, efface BIEN = bande gardée), repro-frolement (2/7 invisibles, 5/7 tronquées) | FAIT (585737d) — `sectionTransverseEn` extrait de T1 (au bit) + `bandeInvisibleAT1` : sous-échantillonnage de chaque segment aux deux sections vides à la finesse du rayon de la bande (bbox élargie du rayon du trait) + refus d'une morsure isolée sans traversée d'axe ; bloc 5bis-F du banc (rouge sur HEAD, vert après), polarités 5ter (dense) et traversée franche restent DÉCOUPÉES ; garde : coût borné par un budget de travail 1,5e6 tests d'arête (refus « budget de sous-échantillonnage », 9e cause, bloc 5bis-B `ms < 30` ; contrepartie : un U qui ne touche rien garde une bande — suite = pré-filtre par proximité à la polyligne), `l` non fini sauté ; réserves : frôlement sur DEUX points non couvert, dab hors axe → bande ; leçon 160 : la fidélité d'une découpe par échantillonnage vient de la DENSITÉ, pas de la traversée |
| T26 | **« Une pointe moins grande au début d'un trait… un arrondi avec une gomme plus petite ne fonctionne pas »** (constat de Reda 17/09 soir, vidéo + pont MCP) : la bande gardée est toujours juste (ses `!` de console), la DÉCOUPE ment sur deux classes — l'embout rond mordu en partie (T2 redonne le rayon plein au cap, le survivant rebouche ; une morsure dans le disque au-delà du point 0 n'est vue par personne) et la morsure partielle à un point isolé d'un tracé lâche (spline déformée, encre AJOUTÉE : −62/−235/−71 px) | vidéo du 17/09 20:14 (chronologie d'encre du S), document de Reda lu par le pont (2 traits → 4 morceaux chacun, éclats de 4-6 points, « cornes »), repro-embout (14/24 positions à 0 px) | FAIT (6246631) — `morsurePartielleInfidele` (transverse.ts, pendant de `bandeInvisibleAT1`) : (R1) disque d'un bout vrai à cap rond entamé par la bande → refus « embout rond mordu en partie » (`bordCoupeDisque`, boucle extraite de `disqueTouchePoly` au bit ; participe à « mord ») ; (R2) section partielle ISOLÉE dont un segment voisin dépasse le rayon de la bande → refus « morsure partielle entre deux points trop espacés » ; onze causes nommées. Banc 5bis-G (24 positions, RED 17/24 sur HEAD → GREEN 24/24 à 43-85 % de l'aperçu, polarités : bout entièrement avalé DÉCOUPÉ (1359 px, une coupe), même dab sur 220 subdivisions DÉCOUPÉ) + contre-preuve n°6 ; gomme-destructive 70/0/6, garde-transverse 11/0/3, plans-coupe 22/0/3, quickshape 12/0/2, gomme-ordre 5/0/1, verrou-gomme 10/0/2, gomme-echelle 17/0/3 (+1 non joué préexistant) ; pire dab 0,4 ms ; build vert, gzip 369,53 (+0,33, plafond 369,80, marge 0,27). MESURÉ ET REFUSÉ : règle R2 large (65/3 : 5ter, peignes) et refus « morsure intérieure » (67/3 : 5ter, translucide voisin). RÉSERVES : morsure INTÉRIEURE sur tracé dense (6 px rendus, la bande en donnerait 242) = tranche à venir (peser les deux composantes du complément) ; transitoire de recuisson ~2,5 s après une découpe (bandes anciennes muettes puis de retour) noté, non traité ; chaque refus = une bande vivante de plus (arbitrage 2.11.1). Leçon 161 **PUIS 71296fe (18/09 00:15) — RÈGLE UNIQUE** : après le N (biais 20°, rongé hors bande 40-53 %), le B et le e (rampe : effacé à 130 px du geste), toute section PARTIELLE refuse (« morsure partielle (la découpe n'est exacte que sur une traversée pleine) ») ; R2/isolement/sousPas/R2bis retirés ; 5ter, peignes 40/70, translucide voisin, dab dense → bande (arbitrage, pixel-identique) ; bloc 5bis-H (métrique de FORME : rongé hors bande / rebouché dans la bande, RED 482/590 → GREEN 0/0, rayon visible mesuré à l'image) ; gomme-destructive 76/0/6, les six autres verts ; gzip 369,51 (en baisse) ; garde RAS. Reste : le découpeur du CONTOUR (chantier) ou rien — la bande couvre tout |
