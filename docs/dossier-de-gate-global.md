# DOSSIER DE GATE GLOBAL — vagues 4 → 10 + les deux campagnes

> **État de ce document : fin de campagne, `vague10-theme` (2026-08-19).**
> **`main` est INTACT** — rien n'a jamais été mergé sans ton « c'est bon ».
> La campagne 20 H est **CLOSE** : ce document est **COMPLET** — les § 1.4,
> § 3.3 et § 4.4 annoncés « à compléter » l'ont été en fin de campagne.
> Chaque section porte la date et le commit de son état ; si une section n'a
> pas de date, elle n'a pas été revue depuis l'entête.
>
> **⚠️ CE FICHIER N'EST PLUS LE SEUL À LIRE POUR LE GATE (2026-08-23).** Le
> **Pupitre de gate** (`docs/pupitre-de-gate.html`, publié en artifact) est
> désormais un **SUR-ENSEMBLE** : il reprend les §§ 1, 2, 4 et 5 d'ici, y ajoute
> les six tranches du 2026-08-22 (`docs/tests-2026-08-22.md`), les trois
> constats n°25/26/27, et les trois mesures qui n'attendent que la machine de
> Reda — **63 tests et 7 arbitrages, en 7 onglets à cases cochables**, avec un
> compte-rendu copiable.
>
> Répartition des rôles : **ce fichier reste la source pour la PROSE** (les
> chiffres, les sources, les autopsies) ; le pupitre est **l'instrument de
> passage**. Le pupitre n'est PLUS généré mécaniquement d'ici — il est écrit à
> la main. **Toute correction de fond doit donc être portée aux DEUX.**
> *(L'ancien « Pupitre de gate » du 2026-08-19 était un rendu automatique de ce
> seul fichier ; il a été remplacé en place, à la même URL.)*

## À quoi sert ce document

C'est le SEUL document dont tu as besoin pour le gate. Il ne recopie rien : il
**ordonne** et **renvoie**. Les gestes détaillés vivent ailleurs et y restent.

Trois documents seulement, en descendant :

| tu veux | va dans |
|---|---|
| l'ordre, les questions, ce qui a changé, ce qui ne marche pas | **ce fichier** |
| le geste exact d'une fonctionnalité (où c'est, comment l'allumer, **comment l'éteindre**) | `docs/parcours-gate.md` — 138 entrées, 12 étapes |
| le détail chiffré d'une vague, ses réserves, ses arbitrages | `docs/tests-vague4.md` … `tests-vague10.md` |

**Avant de commencer, lis « Revenir à un canvas nu »** (`parcours-gate.md`,
§ ligne 352). C'est la section la plus utile de tout le corpus : les tests du
2026-08-01/02 se sont contaminés faute de savoir revenir à un canvas vierge.

⚠️ **Une convention à connaître avant tout** : `?seed=N` (N ≥ 1) **coupe la
persistance**. Tout ce qui est marqué « banc » ci-dessous s'y joue sans risque
pour ton document. Tout ce qui est marqué « ressenti » se joue SANS `?seed=`,
sur ton vrai canvas — et il faut alors annuler tes traits d'essai après.

## ⏱️ Combien de temps, et par où commencer

**Le déroulé COMPLET fait ~7 h** (somme des durées annoncées par les quatre
dossiers qui en donnent une, plus ~1 h pour chacun des trois qui refusent d'en
donner). Ce n'est pas ce que je te propose de faire d'un coup.

| tu as | fais |
|---|---|
| **30 min** | § 1.0 (bloc A, dont **la seule chose bloquante**) puis § 1.3 blocs **D.1** et **D.8** — le lasso et la paume, les deux qui touchent ton geste |
| **~3 h** | § 1.0 · § 1.2 (les 8 points du durcissement) · § 1.3 en entier (les 9 outils de la campagne) · puis, dans les vagues **7, 8, 9 et 10 seulement**, leurs sections « Les trois choses à regarder même si tu manques de temps » (les vagues 4, 5 et 6 n'en ont pas — pour elles, prends leur point 0, LE NEUTRE) |
| **une journée** | tout, dans l'ordre des §§ 1.0 → 1.4 |

**Dans tous les cas, lis le § 5 avant de juger le lasso** : ton geste de la
capture n°21 ne gagne rien, et c'est un arbitrage chiffré, pas un oubli.

---

# § 1 — LE PARCOURS ORDONNÉ

Quatre blocs, dans cet ordre. Le bloc A est le seul qui puisse tout arrêter.

## § 1.0 — BLOC A : LE NEUTRE, ET LA SEULE CHOSE VRAIMENT BLOQUANTE (~10 min)

- [ ] **A.1 — LE NEUTRE.** Sans rien ouvrir, sans rien régler : **dessine deux
  minutes**. Trait, pression, départ lent, zoom, pan, undo, calques. Rien ne
  doit avoir bougé depuis ton dernier test. **Si quelque chose te chiffonne
  ici, tout s'arrête là** — sept vagues promettent le bit-identique tant que
  leurs fonctions ne sont pas ouvertes.
- [ ] **A.2 — LA PRÉMISSE MATÉRIELLE, 30 SECONDES, ET C'EST LA SEULE CHOSE
  BLOQUANTE DU DOSSIER.** Touche `d` (overlay d'entrée), pointe de la **Wacom
  posée et immobile** sur la tablette. **Vérifier que `events/s` reste > 10.**
  Tout le correctif du constat n°19 (le trait qui sort du cadre) repose sur
  cette prémisse, et **aucun banc ne peut la prouver** — le harnais fabrique
  lui-même le tremblement qu'il prétend mesurer.
  Source : `docs/gate-manuel-constats.md:837` § « À VÉRIFIER PAR REDA AU GATE ».

## § 1.1 — BLOC B : LES SEPT VAGUES (~7 h si tu déroules tout)

L'ordre ci-dessous est celui des vagues, parce que chaque dossier suppose le
précédent. **Chaque dossier a déjà son propre ordre de passage interne** — suis
celui-là à l'intérieur d'un bloc, il n'est pas recopié ici.

| # | vague | dossier + son ordre interne | durée annoncée | ce qui a bougé DEPUIS sa rédaction |
|---|---|---|---|---|
| B1 | **4 — sensation & entrée pro** | `tests-vague4.md:14` § DOSSIER DE GATE, puis tranches 1→16 dans l'ordre du fichier | **~1 h – 1 h 30** | QuickShape 550 → **1 000 ms** (`14c7041`) ; le trait qui sort du cadre corrigé (`ccbd299`) ; ⌘Z abandonne un lasso ouvert (`802e1e9`) ; la paume ne coûte plus de trait (`d926bcf`) |
| B2 | **5 — couleurs avancées** | `tests-vague5.md:20` § Ordre de passage conseillé | **~1 h** | rien de la campagne ne l'a touchée ⚠️ sa section « Arbitrages » (L823) est **restée un gabarit vide** — voir § 2.2 |
| B3 | **6 — sélections & transform pro** | `tests-vague6.md`, tranches 1→24 | **~1 h 30** (la plus longue, 24 tranches) | **c'est la vague la plus retouchée** : lasso en biais, plans de coupe, garde de découpe, Ciseaux, verrou par trait, clic sur le trait du dessus — toute la § 3.2 |
| B4 | **7 — galerie, format natif & exports** | `tests-vague7.md:31` (tableau à 9 blocs, du PNG au Référence) | **~1 h 30** | l'export pris pendant un aperçu de découpe ne sort plus en BLEU (`21d2f72`) ; une écriture IndexedDB refusée se reprend et s'annonce (`d926bcf`) |
| B5 | **8 — texte & guides** | `tests-vague8.md:1672` § Ordre de passage (du passif au prescriptif) | **non chiffrée** (choix assumé du dossier) | le texte posé suit son contour au bit (`197e6fb`) ; le repère de colonne (`a8dc459`) ; QuickShape à 1 000 ms touche aussi la 8.6 |
| B6 | **9 — adjustments** | `tests-vague9.md:2118` § Ordre de passage (du réversible au définitif) | **non chiffrée** | rien de la campagne ne l'a touchée |
| B7 | **10 — polish, préférences & thème** | `tests-vague10.md:285` § Ordre de passage (de l'invisible au visible) | **non chiffrée** | rien de la campagne ne l'a touchée |

**Les trois vagues sans durée annoncée l'assument** : « les durées seraient une
estimation d'orchestration, pas une mesure » (`tests-vague8.md:1694`). Compte à
la louche 1 h chacune.

**Si tu manques de temps** : les dossiers **7, 8, 9 et 10** ont chacun une
section « Les trois choses à regarder même si tu manques de temps » — les
dossiers 4, 5 et 6 n'en ont pas. Condensées :
- v7 → le **point 4 de la Galerie** : un trait posé moins d'une seconde avant de
  changer de document (`tests-vague7.md:37`) ;
- v8 → le **neutre guides éteints** (seule vague à avoir touché le shader) ;
- v9 → le **flou au dézoom** (9.5, geste 7) et **peindre le masque** (9.9) ;
- v10 → la **fluidité du rejeu en vue dense** (T8) — mesurée chez moi en rendu
  logiciel (19 images pour 5 s à 8 000 traits, 798 ms entre deux images dont
  786 de rendu) et **je ne peux pas la mesurer sur ton GPU**.

## § 1.2 — BLOC C : LES HUIT POINTS DE LA CAMPAGNE DE DURCISSEMENT (~20 min)

18 commits du 2026-08-18 (`ebef639` → `a0fee9e`), 12 bancs, 135 cas verts.
Source intégrale : `docs/prompts-reprise.md:125` § CE QUI ATTEND REDA AU GATE.

Le point 1 a été **remonté en A.2** (c'est le seul bloquant du dossier).
Les points 3, 5 et 7 ont été **TRANCHÉS depuis** — ils sont barrés ici et
reportés en § 2.3.

- [ ] **C.2 — l'alpha à 35 %** du repère de colonne de texte, sur fond sombre :
  assez visible ? trop ?
- [x] ~~C.3 — les 550 ms de QuickShape, non sourcées~~ → **TRANCHÉ par toi le
  2026-08-19 : 1 000 ms**, appliqué (`14c7041`). Reste à juger au doigt.
- [ ] **C.4 — le repère de colonne absent pendant la frappe**, mais **en
  mono-ligne seulement** (dès 2 lignes il est visible). Gênant ?
- [x] ~~C.5 — la gomme cristallisable~~ → **TRANCHÉ par toi : gardée**
  (`cddc4cc`). Procreate le fait aussi.
- [ ] **C.6 — le texte DÉJÀ POSÉ reste arrondi.** Pas de rétro-application : ce
  serait réécrire tes documents existants. Acceptable ?
- [x] ~~C.7 — quelle est la portée VOULUE du verrou par trait ?~~ → **TRANCHÉ
  par toi : VERROU COMPLET**, la gomme respecte le verrou (`3cfb7e6` décision,
  `08e59c2` code). ⚠️ Deux trous subsistent, chiffrés en § 4.1.
- [ ] **C.8 — un booléen armé PENDANT un tracé de lasso est perdu** si tu panes
  à deux doigts au milieu. Nuance du correctif `c044a14`. Acceptable ?

## § 1.3 — BLOC D : LES GESTES DE LA CAMPAGNE 20 H, PAR OUTIL (~50 min)

17 commits du 2026-08-19 (`d08ef8b` → `22b69d1`). **Ces gestes sont ceux que
les bancs ne peuvent PAS jouer** — ils sont extraits verbatim des rapports
d'implémentation, et rangés **par outil**, pas par tranche, pour que tu ne
changes d'outil qu'une fois.

Serveur : `npm run dev`, ton URL habituelle. **Sans `?seed=`** (c'est ton canvas
que tu juges) — mais alors, annule tes traits d'essai en sortant.

### D.1 — LE LASSO (11 gestes) — le gros morceau, commit `31ab1e2`

C'est le constat n°21 (« au lasso, ça ne respecte pas le lasso »). Prépare un
**pinceau taille ~32, opacité 1**.

- [ ] **D.1.1 — LE GESTE DE TON CONSTAT.** Trait diagonal ÉPAIS en appuyant
  progressivement (fuseau), bas-gauche → haut-droite. Sélection → Lasso.
  Entourer une portion avec un lasso **PEU INCLINÉ** par rapport au trait
  (quadrilatère franc, en biais, pas perpendiculaire). Relâcher, glisser le
  morceau de 300 px.
  **À REGARDER, au pixel** : les deux BOUTS du morceau déplacé.
  ⚠️ **LIS LE § 5.1 AVANT DE JUGER CE GESTE** — sur ce geste-là précisément,
  les bouts sortent **PERPENDICULAIRES, comme avant**, et c'est un arbitrage
  chiffré qui t'attend, pas un oubli.
- [ ] **D.1.2 — LES DEUX MOITIÉS SE RECOLLENT.** Même geste, **ne pas
  déplacer** : Échap. Puis zoomer à fond sur chaque coupure.
  **À REGARDER** : aucune ligne de papier entre le morceau et le reste ; les
  deux bords doivent être la MÊME droite.
- [ ] **D.1.3 — LE LASSO QUI LONGE** (non-régression). Trait épais horizontal ;
  lasso qui longe le trait pour n'en prendre qu'une demi-largeur **dans le sens
  de la longueur** ; déplacer.
  **À REGARDER** : les bouts du demi-ruban restent DROITS et perpendiculaires,
  pas rasés en biais sur toute leur longueur.
- [ ] **D.1.4 — LE COIN DANS LA LARGEUR.** Trait TRÈS épais (taille max) ;
  lasso en pointe (V franc) dont la POINTE tombe au milieu de la largeur ;
  relâcher, déplacer.
  **À REGARDER** : le reste ne doit pas être MORDU — juste s'amincir autour de
  l'encoche.
- [ ] **D.1.5 — LE LASSO PERPENDICULAIRE** (neutralité). Même trait, lasso
  franchement perpendiculaire. **Rien ne doit avoir changé** : coupe droite,
  nette, aucun arrondi.
- [ ] **D.1.6 — APRÈS COUP.** Zoom profond ×50 sur une coupure après le
  relâché (recuisson LOD), puis ⌘Z / ⌘⇧Z, puis export/import `.encre` si tu
  veux. La coupe doit rester identique. (Vert au banc — ton œil tranche.)
- [ ] **D.1.7 — DENSE + LEGACY.** `?seed=8000` dézoomé : le lasso reste
  instantané au relâché (mesuré 76-91 ms sur machine chargée). Puis
  `?legacy=1` : la coupe transverse ne doit rien y casser.
- [ ] **D.1.8 — LE TRAIT À PEINE COURBE.** Un long trait presque droit (légère
  courbe du poignet, pas un arc franc), épais ; lasso oblique qui le traverse ;
  relâcher SANS déplacer, zoomer à fond sur les DEUX coupures.
  **À REGARDER** : aucun jour de papier. C'est le régime où la revue avait
  trouvé **28° d'écart** entre les deux plans d'une même coupure — invisible à
  ×1, visible au zoom profond.
- [ ] **D.1.9 — LE LASSO À MAIN LEVÉE**, pas un rectangle. Vrai geste rond et
  un peu tremblé autour d'une portion de trait ÉPAIS ; relâcher, déplacer,
  zoomer à fond sur les deux coupures.
  **À REGARDER** : pas de petites ENCOCHES en dents de scie aux coupures. Le
  défaut est **réduit, pas annulé**.
- [ ] **D.1.10 — LE COIN DU LASSO SUR LE TRAIT.** Faire passer un SOMMET franc
  du lasso juste à côté du trait, de sorte que la coupure tombe près de l'angle.
  **À REGARDER** : le bout coupé suit UN des deux bords du lasso — jamais une
  direction intermédiaire qui n'est celle d'aucun des deux.
- [ ] **D.1.11 — LE GRAND APLAT** (⚠️ ce geste a changé de statut). Poser un
  REMPLISSAGE large et le couper en deux au lasso à main levée, bien tremblé.
  Il était le pire cas de la tranche ; la **condition de faisabilité** finale
  l'a fermé en refusant la coupe oblique quand elle détruirait de l'encre.
  **À REGARDER** : le bord de la coupe — il doit être franc, pas dentelé.

### D.2 — LA LAME DROITE ⌥ (1 geste) — commit `93418a7`

⚠️ **`⌥ + posé` est la PIPETTE.** Une lame droite se fait en tenant **⌥ pendant
le GLISSEMENT**, pas au posé.

- [ ] **D.2.1 — LA LAME OBLIQUE EN VUE DENSE.** `?seed=8000`, dézoomer,
  puis une lame droite **en DIAGONALE** à travers beaucoup de traits.
  **À REGARDER** : que ce soit instantané au relâché. Le correctif fait tomber
  les candidats testés de **64/64 (100 %) à 8/64 (12,5 %)** — c'est du temps,
  pas de la correction, donc c'est ton doigt qui le voit ou non. Une lame
  HORIZONTALE ne montre rien (sa bbox est plate, le pré-filtre faisait déjà le
  travail).

### D.3 — LES CISEAUX (1 geste) — commits `f9b7305`, T4/T5 en garde

- [ ] **D.3.1 — LE TAP QUI COUPE.** Ciseaux, un tap franc au milieu d'un trait
  épais, puis glisser un des deux morceaux.
  **À REGARDER** : le bout neuf est **ROND**, pas plat — un tap n'a pas de
  direction, il n'y a aucun plan à poser. C'est voulu et mesuré.

### D.4 — LA GOMME (2 gestes) — commit `08e59c2`, ta décision

- [ ] **D.4.1 — LE VERROU TIENT.** Verrouiller un trait (cadenas du trait),
  passer la **gomme au trait** dessus franchement.
  **À REGARDER** : il survit. Puis **déverrouiller et repasser la MÊME gomme** :
  il doit mourir. (Le second geste est la preuve que la survie est le verrou et
  pas une visée ratée.)
- [ ] **D.4.2 — LE TROU NOMMÉ.** Même trait verrouillé, mais avec la **gomme
  PIXEL** cette fois.
  **À REGARDER** : elle passe quand même. C'est écrit dans le code
  (`main.ts:4683-4688`) et c'est un chantier à part — voir § 4.1.

### D.5 — QUICKSHAPE (2 gestes) — commit `14c7041`, ta décision

- [ ] **D.5.1 — LA SECONDE ENTIÈRE.** Tracer un cercle approximatif et
  **maintenir**. La forme doit se cristalliser à **1 000 ms**, pas avant.
  **À REGARDER** : est-ce que ça se sent comme Procreate, ou est-ce trop long ?
- [ ] **D.5.2 — LA DÉRIVE LENTE.** Tracer, puis faire dériver la pointe très
  lentement sans la lever.
  **À REGARDER** : au-dessus de **3 px/s** la forme ne cristallise plus (c'était
  5,45 px/s avant). En dessous de 3 px/s, elle cristallise **encore** : le seuil
  a reculé, il n'a pas disparu.

### D.6 — LE ZOOM (2 gestes) — commit `3268eb8`, constat n°22

- [ ] **D.6.1 — LA BUTÉE S'ANNONCE.** Zoomer à fond dans un trait ordinaire.
  **À REGARDER** : au mur, un toast **« Zoom maximal atteint pour ce dessin
  (×10^11) »**, une fois. Redescendre d'un facteur 2 puis remonter : il se
  ré-arme. Et surtout : **plus aucun parasite de couleur** (les bandes et
  rectangles à bords nets de ton constat n°22).
  ⚠️ Ce chiffre-là dit où le zoom S'ARRÊTE ; il en existe un second, qui dit où
  l'encre ancienne cesse d'être fidèle. **Les deux sont vrais** — § 5.2.
- [ ] **D.6.2 — « AJUSTER » EST MUET AU MUR.** Sur un dessin minuscule, faire
  « Ajuster » : si le zoom tape le plafond, **rien n'est annoncé** (la molette,
  elle, l'annonce). Parqué, § 4.1.

### D.7 — ⌘Z (2 gestes) — commit `802e1e9`

- [ ] **D.7.1 — ⌘Z REFERME LE LASSO OUVERT.** Sélection → Lasso polygonal,
  poser quelques sommets **sans fermer**, puis ⌘Z.
  **À REGARDER** : le chemin ouvert est abandonné (plus de sommets fantômes),
  et **aucun toast « Sélection fermée »** — on abandonne, on ne ferme pas.
- [ ] **D.7.2 — ⌘Z SUR UNE PILE VIDE.** Recharger, tracer un lasso ouvert
  **sans rien avoir à annuler**, puis ⌘Z.
  **À REGARDER** : le chemin **survit**. Un dépilage qui ne dépile rien ne doit
  rien détruire. (C'était le défaut trouvé par la garde ; corrigé dans le même
  commit.)

### D.8 — LA PAUME ET LE TACTILE (3 gestes) — commit `d926bcf`

⚠️ Ces trois-là **exigent la tablette** : rien ne les remplace.

- [ ] **D.8.1 — LA PAUME BRÈVE.** Dessiner un trait, le finir. Puis en
  commencer un second et **poser la paume brièvement (< 350 ms) et immobile**
  sur la vitre pendant le tracé.
  **À REGARDER** : le trait EN COURS meurt (c'est normal), mais **le trait
  PRÉCÉDENT doit survivre**. Avant le correctif, une paume brève coûtait
  **DEUX** traits.
- [ ] **D.8.2 — LA SECONDE PAUME.** Recommencer immédiatement : poser la paume
  une deuxième fois, stylet toujours sur la vitre.
  **À REGARDER** : même chose. C'était la 8ᵉ variante, trouvée par la garde —
  le drapeau se ré-armait entre deux paumes.
- [ ] **D.8.3 — LE TAP À DEUX DOIGTS RESTE VIVANT.** Sans stylet sur la vitre,
  taper à deux doigts.
  **À REGARDER** : ça annule (undo). Le correctif de paume ne doit pas avoir
  tué ce geste.

### D.9 — LA SAUVEGARDE (2 gestes) — commit `d926bcf`

- [ ] **D.9.1 — AU REPOS, RIEN.** Dessiner normalement pendant une minute.
  **À REGARDER** : **aucun bandeau**. Un bandeau qui crie au loup à chaque
  écriture serait pire que pas de bandeau.
- [ ] **D.9.2 — LE BANDEAU A DEUX NIVEAUX** (difficile à provoquer à la main —
  à connaître plutôt qu'à tester) : « une écriture a échoué, elle a été reprise,
  ton travail est là » (transitoire, s'efface tout seul) **contre** « ton
  travail n'est plus sauvegardé » (fatal, sans sortie). Le fatal écrase le
  transitoire, jamais l'inverse.

## § 1.4 — BLOC E : LES TRANCHES DE FIN DE CAMPAGNE (toutes committées)

*(section mise à jour le 2026-08-19 en fin de campagne, `8455a61` — TOUT est
committé, plus rien n'est en garde)*

Les tranches qui étaient en garde à l'écriture de ce dossier sont **toutes
passées** (garde adverse bloquante à chaque fois, verdicts au scratchpad de
session, chiffres dans les messages de commit) :

| tranche | ce que c'est | commit |
|---|---|---|
| **Découpe T4** — le garde d'arc transverse | ⚠️ **la tranche s'est RÉFUTÉE elle-même**, voir ci-dessous — il reste son observabilité | `adbc927` |
| **Découpe T5** — le plan de la lame droite | la lame ⌥ pose une face de coupe **alignée sur elle**, des deux côtés — ⚠️ **avec la même limite d'angle que le lasso, § 5.1** | `146b1a3` |
| **Zoom phase 1, T2** — LA LOUPE | la re-tessellation locale ré-ancrée. ⚠️ **Corrigé après coup (constat n°23)** : elle ne répare que le terme de TRANSLATION — l'étendue du mesh reste entière, et l'encre DISPARAÎT au-delà de ~10^12 sur un trait long. Le vrai correctif est le clip au visible (T3), **committé depuis** (`e0fec4b`, 2026-08-20 — l'encre revient, § 5.2) | `0fa5d4e` |
| **Zoom phase 1, T4** — seuils + HUD | les seuils de la loupe sourcés à la mesure (deux propositions de changement REFUSÉES par leurs propres chiffres), ligne HUD | `aca16cf` |
| **Visée T6** | le rayon de prise du clic/gomme/lasso suit le trait RÉEL : resserré sur un morceau fin, élargi sur un trait épais | `2a51e99` |
| **Découpe T7** — la gomme DESTRUCTIVE | « effacé donc effacé » : un coup de gomme DÉCOUPE les traits au lieu de poser une bande qui les masque. ⚠️ **Une question nommée t'attend, § 2.4** ; 7 refus nommés, dont symétrie et translucide | `8455a61` |

### ⚠️ La T4 a été retirée par sa propre mesure — à connaître avant de tester le lasso

*(2026-08-19)*

La T4 devait refuser les découpes de lasso « trop minces pour se voir » et te
l'annoncer. Elle a été écrite, puis **mesurée à l'encre RENDUE** (jouer le
lasso, supprimer le morceau, compter les pixels avant/après) — et la mesure l'a
condamnée :

- sur trois des quatre formes de morceau qu'elle visait, elle **ne pouvait pas
  décider** (arc 340,4 contre un rayon de 0,00 : le test était vrai par
  construction) ;
- là où elle décidait, elle coupait un **palier** : sur un trait ordinaire, les
  fentes de 11 à 26 px retirent toutes **230 pixels** et laissent **la même
  image**, à l'empreinte près ;
- sur un trait dense, elle **refusait du visible** : une découpe qui retire
  **20 pixels rendus** était rejetée avec le message « la lamelle découpée
  aurait été invisible ».

**Elle est donc retirée, pas recalibrée**, et avec elle son message. Ce qui
tient vraiment la frontière du visible est le garde d'avant (`mordLaLargeur`),
mesuré : sous 11 px de fente rien n'est découpé et **le geste reste muet** ;
au-dessus, la découpe retire pour de bon.

**Ce que ça change pour ton test** : rien de neuf à chercher — c'est le
comportement d'avant qui est préservé.

---

# § 2 — LES ARBITRAGES QUI ATTENDENT TON RESSENTI

**Ils ne bloquent rien.** « Oui », « non » ou « plus tard » suffit pour chacun.
Ils sont **205** au total ; **ce document n'en recopie AUCUN** — il te donne leur
adresse et le compte, puis extrait **seulement** ceux que les deux campagnes ont
tranchés ou rendus caducs.

## § 2.1 — Où ils vivent, et combien

| vague | siège exact | compte |
|---|---|---|
| 4 | `tests-vague4.md:32` § Les ARBITRAGES accumulés | **21** |
| 5 | `tests-vague5.md:824` § Arbitrages — **reconstituée le 2026-08-19**, voir § 2.2 | **29** |
| 6 | `tests-vague6.md:2387` § Arbitrages qui attendent Reda | **25** |
| 7 | `tests-vague7.md:90` § Les ARBITRAGES de la vague | **44** |
| 8 | `tests-vague8.md:41` (**5 décisions de cadrage, citées par LETTRE A-E**) **+** les **48** arbitrages de tranche numérotés 1→48, orchestrés par le tableau `tests-vague8.md:1680` ⚠️ les deux séries se recouvrent sur 1-5 : la convention est écrite à `tests-vague8.md:1716` | **53** |
| 9 | `tests-vague9.md:2218` § Les questions d'arbitrage, rassemblées | **16** (A → P) |
| 10 | `tests-vague10.md:101` (9 de cadrage) **+** `tests-vague10.md:402` § Les questions rassemblées | **17** |

**Total : 205.** Les deux premières de la v9 (A, B) et les cinq premières de la
v10 (1-5) sont marquées comme **engageant une direction**, pas un réglage — ce
sont les sept à traiter en priorité si tu manques de temps.

## § 2.2 — La vague 5 : sa liste a été RECONSTITUÉE (elle manquait)

*(2026-08-19)*

`tests-vague5.md` § Arbitrages était resté le **gabarit du cadrage** — sept
candidats commentés, « à confirmer ou remplacer au fil des tranches », que les
tranches n'ont jamais remplacés. C'était un trou du corpus, pas un manque de
décisions : **les dix tranches en ont bien pris, et les ont écrites** — chacune
en encadré dans SA section, sous « Divergence assumée », « Question de gate » ou
« À juger à la main ».

Elles sont désormais rassemblées : **29 entrées, chacune avec la ligne où elle
vit en entier et le commit qui l'a posée** (`tests-vague5.md:824`). Rien n'a été
fabriqué — une tranche sans encadré n'aurait pas d'entrée ; les dix en ont au
moins une.

⚠️ **Une de ces 29 passe avant les autres, et c'est la n°A** : *veux-tu pouvoir
REMPLIR la zone délimitée par tes traits ?* (arbitrage B de
`docs/comparatif-procreate.md` §3, posé au cadrage et jamais tranché). Il
commande **ColorDrop, SwatchDrop, la Reference layer, Live Paint et Shape
Builder** — cinq entrées de parité d'un coup. C'est le seul de toute la vague
dont la réponse ouvre ou ferme un chantier entier.

## § 2.4 — ⚠️ UNE QUESTION NEUVE, ET ELLE PORTE SUR TES DOCUMENTS

*(2026-08-19 — tranche committée `8455a61`, § 1.4)*

**Ce qui change** : jusqu'ici, gommer posait une **bande invisible** qui MASQUE
l'encre sans la retirer. C'est ce qui rendait une zone gommée **piégée** — la
bande reste vivante et mange tout trait plus ancien qui passe dessous, où qu'il
aille. C'est ton constat du 2026-08-02 (« le déplacement d'une sélection se
place toujours sous la gomme »). Désormais, un coup de gomme **DÉCOUPE** : la
zone devient VIDE.

Mesuré, sur le même geste — déposer un trait sur une zone gommée :

| | l'encre dans l'encoche, après le dépôt |
|---|---|
| **avant** | **+0 px** — la bande mord exactement l'encre qui arrive |
| **après** | **+2 448 px** — la zone se remplit |

⚠️ **MAIS ÇA NE VAUT QUE POUR LES GESTES FAITS À PARTIR DE MAINTENANT.**

Tes documents existants contiennent des bandes déjà enregistrées. **Elles ne
sont pas converties**, et c'est une décision, pas un oubli : convertir un
document **à son ouverture** le modifierait sans geste de ta part, donc sans pas
d'undo naturel, avec l'autosave derrière. On ne prend pas ce risque-là sur tes
documents en fin de campagne.

**Conséquence concrète** : dans un dessin ancien, les zones que tu avais gommées
restent piégées ; celles que tu gommeras maintenant sont vides. **Les deux
mondes coexistent, et la frontière est le moment du GESTE, pas celui du
document.** C'est mesuré au banc, pas supposé.

- [ ] **LA QUESTION** : veux-tu une action **explicite** — un bouton
  « assainir les gommes anciennes », avec son pas d'undo et son budget — pour
  convertir les bandes d'un vieux document quand TU le décides ? Ou préfères-tu
  les laisser telles quelles ?

## § 2.5 — ⚠️ UNE SECONDE QUESTION NEUVE — LA BOUCLE RONDE (`?pression=v1`)

*(2026-08-19 — tranche committée `d3f1064` ; posée au dossier le 2026-08-21,
elle y manquait alors que le commit l'y annonçait)*

⚠️ **Elle ne vient d'aucune des deux campagnes que ce dossier couvre** :
`d3f1064` appartient à la campagne **ZOOM∞**, postérieure à la campagne 20 H du
§ 3.3 (`git merge-base --is-ancestor` : `8455a61`, son dernier commit, précède
`d3f1064`) et non décrite au § 3.

**Ce qui change** : à la souris et au trackpad, la largeur du trait vient de la
VITESSE de la main, pas d'un stylet. Cette pression simulée était normalisée par
la **taille de brosse** : dès que la main avançait de plus de `taille` px entre
deux points, elle saturait et ne pouvait plus que faire chuter la largeur — la
plume rendait **41 %** de sa largeur nominale et le pinceau **31 %**
(`src/tessellate.ts:349-351`). ⚠️ Dans ces mesures, « la plume » désigne le
**Stylo** (`pen`, taille 6), comme le nomme le banc qui les a produites —
`bancs/banc-boucle-ronde.mjs:229` : `nom: 'Stylo ✒︎ (« la plume »)'`. Ce n'est
donc pas la brosse « Plume d'encrage » du parc. C'est ce qui était sous ton
constat « la boucle n'est pas vraiment ronde ».

La normalisation est désormais une constante, `PAS_REFERENCE = 34` px écran
(`src/tessellate.ts:386`), posée par invariant : *un geste à la vitesse de
référence rend EXACTEMENT la taille qu'affiche le curseur, et sur toutes les
brosses* (`src/tessellate.ts:355-358`).

⚠️ **ET C'EST RÉTROACTIF SUR TES DESSINS DÉJÀ FAITS.** Un trait rangé garde ses
points bruts, pas son rayon : la récurrence est **rejouée** à chaque
re-tessellage (LOD, cuisson d'un chunk, rechargement). Tes anciens traits souris
vont donc s'**épaissir** vers la largeur que leur curseur annonçait à l'époque —
mesuré **+131 % à la plume, +212 % au pinceau, +26 % au surligneur**
(`src/tessellate.ts:396-397` ; les deux premiers chiffres sont aussi au message
de `d3f1064`). Seuls les morceaux DÉCOUPÉS y échappent : ils portent un rayon
déjà baké (`bakedRadius`).

**De quoi COMPARER, sur TES dessins** : la porte `?pression=v1` rétablit
l'ancienne normalisation par `size`, d'un simple rechargement (le drapeau est lu
UNE fois au chargement, `src/tessellate.ts:417-424`, et il ne change qu'un seul
dénominateur, `src/tessellate.ts:428`). Ce n'est pas une option de produit :
c'est un instrument de gate, à retirer une fois que tu auras tranché.

- [ ] **LA QUESTION, et elle a trois issues** :
  - **(a)** garder le rétroactif — c'est alors une **réparation** de l'existant,
    tes vieux traits deviennent ce que leur curseur promettait ;
  - **(b)** exiger d'abord la tranche **« baker le rayon AU POSÉ »** (dans
    `main.ts`, hors périmètre de `d3f1064`) — les deux mondes séparés
    proprement : l'ancienne encre gelée telle qu'elle est, la neuve corrigée ;
  - **(c)** rester en **v1** pour toujours.

**Réserve nommée par la tranche elle-même** : `PAS_REFERENCE` est **lié par son
invariant, pas par sa valeur**. L'invariant impose seulement qu'il vaille DEUX
fois le pas du geste de référence ; ce geste de référence est un choix de
RESSENTI (« un O de ~220 px refermé en ~0,4 s », soit 14 à 17 px par point
coalescé, d'où 2 × 17 ≈ 34 — `src/tessellate.ts:362-366`). À noter en le jugeant :
la saturation qui motive le chiffre est illustrée sur les **quatre** brosses
historiques (tailles 5, 6, 12 et 22 — `src/tessellate.ts:346-348`,
`src/tools.ts:168-171`), alors que le parc en compte **seize**
(`src/types.ts:17-33`) dont les tailles par défaut descendent à 2 px
(le traceur technique, `src/tools.ts:179`).

## § 2.3 — CE QUE LES CAMPAGNES ONT TRANCHÉ (ne le rejuge que si tu veux)

Six arbitrages ne t'attendent plus. Ils sont listés ici pour que tu ne les
cherches pas dans les dossiers, où ils sont encore écrits comme ouverts.

| arbitrage | où il est écrit ouvert | tranché | par quoi |
|---|---|---|---|
| **QuickShape : 550 ms non sourcées** | `prompts-reprise.md:132` pt 3 ; `gate-manuel-constats.md:878` | **1 000 ms** — ta décision du 2026-08-19, ressenti Procreate ~1 s | `cddc4cc` (décision), `14c7041` (code) |
| **Portée du verrou par trait** | `prompts-reprise.md:138` pt 7 | **VERROU COMPLET** — la gomme au trait le respecte | `3cfb7e6` (contre-ordre), `08e59c2` (code) |
| **La gomme cristallisable** | `prompts-reprise.md:135` pt 5 (audit D5) | **GARDÉE** — Procreate le fait aussi | `cddc4cc` |
| **v4 n°21 — le clamp ±120 du zoom** | `tests-vague4.md:73` | ⚠️ **PAS tranché**, mais le zoom a changé ailleurs : une butée de ratio a été posée (§ D.6) | `3268eb8` |
| **Le cas 6 de `banc:coupe-biais` (rotation)** — tu l'avais **expédié rouge** le 2026-08-19 | `gate-manuel-constats.md:1810` pt 10 | **REDEVENU VERT** : écart de **1,34 point** au témoin, contre une borne de **2** (`ROT_MAX`, `bancs/banc-coupe-biais.mjs:200`). La question est caduque | `31ab1e2` |
| **Le débord du lasso, cible 1 %** | `gate-manuel-constats.md` § réserves pt 8 | **10,71 % → 4,50 %** — toujours rouge au banc, mais 2,4× mieux ; la cible de 1 % reste hors d'atteinte et c'est dit | `31ab1e2` |

---

# § 3 — CE QUI A CHANGÉ SOUS TES PIEDS DEPUIS LES DOSSIERS DE VAGUE

Les sept dossiers de vague ont été écrits entre le 2026-07-29 et le 2026-08-01.
**Deux campagnes autonomes sont passées après** — 18 + 17 commits — et une
partie de ce qu'ils décrivent n'est plus exact. Cette section est la liste
complète, avec le geste qui vérifie chacun.

## § 3.1 — Ce qui n'a PAS changé, et c'est le plus important

Aucune des deux campagnes n'a touché : **les vagues 5, 9 et 10**. Ce que leurs
dossiers décrivent est intact. Les campagnes se sont concentrées sur le
**dessin**, la **sélection/découpe**, le **texte** et la **persistance**.

## § 3.2 — Campagne de DURCISSEMENT (2026-08-18, `ebef639` → `a0fee9e`, 18 commits)

Trois bugs que tu avais signalés + six que personne ne cherchait + deux trouvés
en dernier, qui étaient les plus graves. 12 bancs au dépôt, 135 cas verts.

| # | ce qui était cassé | commit | le geste qui le vérifie | vague touchée |
|---|---|---|---|---|
| 1 | **Le trait qui sort du cadre** (ton constat n°19) — ce n'était pas la pression écrasée : **QuickShape se déclenchait tout seul**, son horloge confondant « pointe immobile » et « pointeur disparu ». A/B : 81 pts / 4 changements de cap / pression constante **au bit** → 161 / 76 / étendue 0,7 | `ccbd299` | tracer un trait qui SORT de la fenêtre et revient : la pression doit rester la tienne | 4, 8 |
| 2 | **La zone trop large** (ton constat n°20) — **pas un défaut** : le cadre montre la COLONNE de retour à la ligne (460 px figés), pas l'encre. Un repère fin montre maintenant où finit le texte, avec un PIED pour ne pas le lire comme un caret | `a8dc459` | outil Texte, taper une ligne : le repère fin doit être lisible (voir C.2 et C.4) | 8 |
| 3 | **Le texte posé qui s'arrondit** (ton constat n°18) — le lissage de la main levée s'appliquait aux glyphes. Écart **9,000 px → 0 EXACTEMENT** | `197e6fb` | poser un texte : ses angles (E, L, V) doivent être francs. ⚠️ Le texte **déjà posé** reste arrondi (§ C.6) | 8 |
| 4 | **Le lasso ne sélectionnait RIEN dès 17° de rotation** — AABB monde construite de deux coins d'écran, inversée sous rotation. Bug antérieur, de la vague 6 | `4eb26fe` | tourner le canevas, puis lasso : il doit prendre | 6 |
| 5 | **Le garde de découpe transverse était DÉSARMÉ** — il ne pouvait refuser AUCUNE morsure, sa branche de repli étant du code mort | `f9b7305` | (durci par T4, § 1.4) | 6 |
| 6 | **La lame payait 97 % de son balayage pour rien** — le garde du lasso lui manquait depuis le même jour | `246c063` | lame en vue dense (§ D.2) | 6 |
| 7 | **Un export pris avec un aperçu de découpe armé sortait en BLEU** | `21d2f72` | armer un lasso, puis exporter en PNG sans relâcher | 7 |
| 8 | **La gomme pelait le MAUVAIS trait** — elle comparait des `id` là où tout le reste compare l'`order` | `41237dc` | superposer deux traits, gommer le point de croisement : c'est celui du DESSUS qui doit partir | 4, 6 |
| 9 | **Le clic désignait le trait CACHÉ** en multi-calques | `116c19e` | deux calques, deux traits superposés, cliquer : c'est le visible qui doit être pris | 3, 6 |
| 10 | **⚠️ LES DEUX PLUS GRAVES** — après un second doigt, **la lame COUPAIT** (6 → 11 traits) et **la gomme EFFAÇAIT pendant le pan** (5 → 4). `cancelStroke` était la porte du second doigt et ne connaissait que `drawing` | `c044a14` | lame ou gomme en cours, poser un second doigt et paner : **rien ne doit être détruit** | 4, 6 |

## § 3.3 — Campagne 20 H (2026-08-19, `d08ef8b` → `8455a61`, 25 commits)

*(section complétée en fin de campagne — plus rien en garde, § 1.4)*

| # | ce que ça change | commit | le geste | § du parcours |
|---|---|---|---|---|
| 1 | **Le plan de coupe est l'arête du lasso** — un morceau pris en biais est coupé PARALLÈLEMENT aux bords du lasso, apparié par coupure, borné par une loi de faisabilité | `31ab1e2` | les 11 gestes du lasso | **D.1** |
| 2 | **La butée de zoom porte sur le RATIO**, et elle s'annonce — les parasites de couleur de ton constat n°22 sont morts | `3268eb8` | zoomer à fond | **D.6** |
| 3 | **Le verrou par trait résiste à la gomme** — ta décision | `08e59c2` | verrouiller, gommer | **D.4** |
| 4 | **QuickShape à 1 000 ms** — ta décision, avec sa source écrite dans le code | `14c7041` | maintenir une forme | **D.5** |
| 5 | **⌘Z abandonne le chemin ouvert** — mais seulement si quelque chose se dépile vraiment | `802e1e9` | lasso ouvert + ⌘Z | **D.7** |
| 6 | **La lame droite ⌥ paie son garde** — supercover DDA, 100 % → 12,5 % de candidats testés | `93418a7` | lame diagonale en vue dense | **D.2** |
| 7 | **La paume ne coûte plus aucun trait**, et une écriture refusée se reprend toute seule et le DIT | `d926bcf` | paume, tap 2 doigts, bandeau | **D.8**, **D.9** |
| 8 | **Zoom phase 1, T1** — l'ancre du tessellateur en un seul site. Invisible : c'est de la plomberie, neutre au bit sur 20 régimes | `22b69d1` | (rien à voir — c'est le § A.1 qui le garde) | A.1 |
| 9 | *Travaux de mesure sans effet visible* : l'oracle du zoom profond (`051cbb2`), les quatre paris (`5f1a6a6`), la représentation sans plafond (`79be8ec`) | — | — | — |
| 10 | **LA LOUPE** — re-tessellation locale ancrée près de la caméra (plafond 24, hystérésis). ⚠️ le « mur reculé à 10^10 » annoncé était mesuré par un instrument aveugle à l'ÉTENDUE — voir § 5.2 et le constat n°23 : l'enveloppe réelle d'un trait long **était alors** ~10^12 — c'est T3, committée le lendemain de cette campagne (`e0fec4b`), qui l'a repoussée à 10^15 (§ 5.2) | `0fa5d4e` | plonger au cœur d'un trait | **D.6**, § 5.2 |
| 11 | **Découpe T4 retirée par sa propre mesure** — il reste l'observabilité du garde | `adbc927` | (rien — voir § 1.4) | § 1.4 |
| 12 | **La lame ⌥ coupe en biais comme le lasso** — même loi, même code partagé | `146b1a3` | lame en biais sur un trait épais | **D.2**, § 5.1 |
| 13 | **Seuils de la loupe sourcés à la mesure** + ligne HUD (touche `d`) — deux changements de seuil proposés puis REFUSÉS par leurs propres chiffres | `aca16cf` | (HUD debug seulement) | § 5.2 |
| 14 | **La visée suit le trait réel** — le clic prend un morceau fin sans fantôme à 8 px, et un trait épais n'a plus d'anneau incliquable au cœur | `2a51e99` | cliquer un cheveu, cliquer un trait épais | D.1, D.4 |
| 15 | **LA GOMME DEVIENT DESTRUCTIVE** — elle découpe au lieu de masquer ; 7 refus nommés (elle POSE une bande, comme avant, sur : legacy, épaisseur verrouillée, translucide, symétrie, budget, tronçons, dégénérée). ⚠️ ta question au § 2.4 | `8455a61` | gommer, ⌘Z, gommer sous symétrie | **D.4**, § 2.4 |

---

# § 4 — LES RÉSERVES OUVERTES, AVEC LEURS CHIFFRES

Compilation dédoublonnée des `[PARQUÉ]` des huit verdicts de garde adverse de la
campagne, des réserves des rapports d'implémentation, et de
`docs/gate-manuel-constats.md` § RÉSERVES PARQUÉES (L1740).

**Rien ici ne détruit d'encre.** Ce qui détruisait a été corrigé et mesuré (§ 3).

## § 4.1 — Ce que tu peux RENCONTRER en dessinant (7 points)

- [ ] **1. La gomme PIXEL ignore le verrou par trait.** Ta décision « verrou
  complet » couvre la gomme AU TRAIT ; la gomme pixel ne passe pas par la même
  porte — elle pose un trait `erase` qui écrit une profondeur, et rien dans ce
  mécanisme ne sait lire un verrou d'objet (leçon n°52). Le verrou de **calque**,
  lui, la couvre. Écrit dans le code au-dessus d'`eraseAt` (`src/main.ts:5000-5005` au
  2026-08-19 — `main.ts` bouge, cherche « La gomme PIXEL, elle, ne passe pas par
  ici »).
  **Chantier séparé**, pas un oubli. Geste : § D.4.2.
- [ ] **2. « Vider le calque » emporte un trait VERROUILLÉ.** Mesuré :
  `vivants [0,1] · verrouillés [1]` → `vivants []`. Atteignable par le panneau
  de calques ET par le scrub à trois doigts. **Antérieur** à la décision du
  verrou, et **annulable par ⌘Z**. Source : `verdict-garde-lames.md` § PARQUÉ 2.a.
- [ ] **3. « Ajuster » tape le mur de zoom en silence.** `fitTo` applique le
  plafond mais ne lève pas l'annonce, alors que la molette l'annonce. Source :
  `verdict-garde-lames.md` § PARQUÉ 1.a. Geste : § D.6.2.
- [ ] **4. Le spectre du surligneur.** L'aperçu de découpe ne récupère PAS le
  trou de la gomme pixel sur une encre **translucide**. Mécanisme exact : un
  filtre d'alpha rend le conteneur dans une RenderTexture, et
  `RenderTarget.defaultOptions` vaut `{ depth: false }` — sans tampon de
  profondeur, le test de profondeur **réussit toujours** (GL ES 3.0 §4.1.5).
  **Ce n'est pas une régression** : le spectre existait déjà. Trois sorties,
  toutes coûteuses, aucune promise. Source : `gate-manuel-constats.md:252`
  § MURS NOMMÉS, NON FRANCHIS n°1.
- [ ] **5. La gomme MASQUE au lieu d'effacer, et c'est la racine commune.** La
  gomme pixel pose une bande invisible : l'encre reste dessous (c'est ce qui la
  rend nette à tout zoom), donc la gomme est un OBJET du document et participe
  aux sélections. **Les deux comportements possibles sont mauvais** : si la
  gomme suit la sélection, le morceau déplacé arrive **dentelé** ; si elle ne
  suit pas, il arrive **rebouché** — et c'est le bug que tu avais toi-même
  signalé (leçon n°53). Mesuré : le déplacement est **identique** avec et sans
  le correctif du spectre (3 522 px, 415 colonnes, 28 créneaux) — ce que tu vois
  est **préexistant**. La seule sortie qui supprime la question au lieu de
  l'arbitrer est un **booléen sur contours**, et c'est **la même brique** que
  « le lasso doit être respecté ». Tes deux plus gros constats convergent donc
  sur UN chantier. Source : `gate-manuel-constats.md:272` n°2.
- [ ] **6. Un booléen armé pendant un tracé de lasso est perdu** si tu panes à
  deux doigts au milieu (§ C.8).
- [ ] **7. Les booléens de sélection reprennent le PARENT ENTIER** quand
  l'aperçu est une découpe transverse (en biais). Autrement dit : Ajouter /
  Retirer / Intersecter sur un morceau coupé en biais reprend le trait complet
  plutôt qu'un morceau. C'est le choix SÛR (jamais une coupe fausse écrite dans
  le document) ; le point de matérialisation juste serait le POSÉ du geste, où
  l'opération n'est pas encore connue — c'est une tranche à part.

## § 4.2 — Résidus CHIFFRÉS de la découpe (5 points, mesurés, aucun ne détruit)

| # | résidu | chiffre | statut |
|---|---|---|---|
| 1 | **Débord du morceau pris au lasso** (le morceau n'est pas exactement le complément de son trou) | cible **1 %**, mesuré **4,50 %** — il valait 15,13 % avant les deux campagnes, puis 10,71 % | **rouge assumé au banc**, 3,4× mieux qu'au départ |
| 2 | **Encoches en dents de scie** sur un lasso à main levée bien tremblé | **réduit, pas annulé** (résidu imprimé à chaque exécution du banc) | ouvert, geste § D.1.9 |
| 3 | **Débord du geste « bout rond »** — le plancher plafonne la fenêtre sur un morceau plus court que la laisse | 10,52 % → **16,1 %**, mais le **MANQUE est identique** (18 px, 1,05 %) sous les trois fenêtres : aucune encre détruite | **arbitrage parqué** ; le nominal, lui, gagne 4,4 points |
| 4 | **La rotation d'un morceau coupé** perd un peu d'encre au re-tessellage | écart de **1,34 point** au témoin, contre une borne de **2** (`ROT_MAX`) — il était monté à 2,30, que tu avais expédié rouge | **redevenu VERT** |
| 5 | **La fenêtre où le garde T4 décide est étroite à zoom 1** : sous ~11 px de fente c'est un autre garde qui refuse d'abord, parce que les sections transverses sont calculées PAR POINT de la médiane | seuil décisif mesuré entre **12 px** (refusé, marge 0,60) et **14 px** (passe, marge 1,48) | signalé, pas un défaut du garde |

## § 4.3 — Dette interne (ne te concerne pas — listée pour ne rien lisser)

*~20 constats parqués par les gardes, tous documentaires ou méthodologiques.
Aucun n'a d'effet visible. Sièges : `verdict-garde-*.md` et `wf-verdict-*.md`
au scratchpad de session.* En résumé :

- **Prose périmée dans le code** : `sectionSegmentAu` et `tessellate.ts`
  décrivent encore le mécanisme d'une itération remplacée ; la table θ ne dit
  pas de quelle version elle parle ; `QUAD_LAISSE = 1.4` n'est défendu par aucun
  cas à sa valeur.
- **Trous de banc nommés** : le sabotage `R` ne tombe que parce que toutes les
  géométries partagent le même pas ; le cas 17 n'asserte que les découpages à
  3 rubans, soit **41 lassos sur 156 (26 %)** ; les sabotages `E`, `O` et `K`
  ne sont pas attrapés par le banc et l'auteur les déclare.
- **Filet mort** : le repli du DDA n'a été emprunté **0 fois sur 728 arêtes** et
  il est inatteignable par construction ; il est correct quand on le force, mais
  **muet** s'il se déclenchait.
- **Un chiffre non reproductible** : `banc:cout-lame` annonce « scan 5,8 ms », la
  garde mesure 11,7 et 12,1 ms sur sa machine (seuil ≤ 22 ms largement tenu).
- **Une dépendance à venir** : `grain.ts:408` dérive sa coordonnée monde de la
  position brute — à la tranche suivante du zoom, le grain glisserait de
  `ancre / zoom` si personne ne s'en occupe. Noté avant qu'il n'arrive.

## § 4.4 — Réserves des tranches de fin de campagne (toutes closes, § 1.4)

*(section complétée en fin de campagne — chaque réserve est sourcée aux
verdicts de garde et aux rapports, avec son chiffre)*

**Réserves de la GOMME DESTRUCTIVE (T7, `8455a61`)** :

- **Sur une sortie anormale** (perte de focus, `pointercancel` — PAS Échap ni
  le second doigt, qui annulent), le geste de gomme est **FINALISÉ**, pas
  annulé : la découpe tourne — et avec la portée « calque actif » même si tu
  avais choisi « tous » (l'ordre interne d'`abortGestures` vide la portée avant
  de finaliser). Pré-existant à l'identique en régime bande, UN ⌘Z répare tout ;
  0 cas de banc ne le couvre. Et c'est l'inverse de la LAME, qui REFUSE de
  trancher sur interruption — contradiction de doctrine à arbitrer un jour.
- **La doctrine translucide n'est PAS celle de la lame, et c'est dit** : la
  gomme refuse le **geste ENTIER** dès qu'un surligneur est réellement mordu
  (elle a un repli visuellement équivalent : la bande) ; la lame épargne le
  translucide **par trait** et coupe quand même les opaques du même geste
  (elle n'a pas de repli). Les deux tombent ensemble le jour où le mur n°4
  (netCut sous alpha < 1) tombe.
- **Une bande ne mord PAS visuellement un trait à épaisseur verrouillée**
  (0 px retirés sur 4 386 mesurés) : sur ce trait, « refus ⇒ bande » signifie
  « la gomme ne fait rien de visible ». Ton verrou COMPLET (décision T15) est
  en revanche pleinement tenu par la découpe, qui l'épargne.
- **L'oracle de mesure de la bande est approché à rayon VARIABLE** (pression) :
  exact à rayon constant, il peut sous-couvrir les flancs coniques — un faux
  « plus-manger » d'instrument y resterait possible alors que le vrai est
  impossible par construction (démonstration par enroulement au code). 2 cas
  d'auto-test manquants notés (rayon variable, gribouillis en X).
- **Le virage serré à la gomme mange MOINS que la vérité, jamais plus** —
  borné à l'auto-test du contour ; si tu gommes en boucle très serrée, il peut
  rester un liséré d'encre qu'un second passage enlève.

**Réserves du ZOOM (loupe T2/T4, `0fa5d4e`/`aca16cf`)** :

- **`A_HAUT` reste à 8,4·10⁵ par choix conservateur** : quatre valeurs sur
  trois décades rendent le même pixel aux instruments ; desserrer n'achèterait
  que 3 ré-ancrages de moins sur huit décades. La mesure qui manquerait pour
  rouvrir : où le bord d'un trait COURT cède réellement (seule sa borne est
  mesurée — elle crie 2-3 décades avant le pixel).
- **La ligne HUD de la loupe n'a pas été jugée au RESSENTI** (elle est exacte
  aux trois régimes mesurés) — c'est ton œil qui dira si elle aide.

- **Le garde transverse n'a pas été vu refuser.** Sur ~60 lassos (4 familles de
  géométrie, 3 densités d'échantillonnage, 7 tailles de brosse), la largeur qu'il
  mesure n'est jamais descendue sous **1,85 px écran** contre un seuil de 1 : il
  ne peut trancher que sur un trait dont le rayon à l'écran est sous ~2,8 px,
  c'est-à-dire au **dézoom** — et ce cas-là n'a pas su être fabriqué au banc. Le
  garde est aujourd'hui *interrogeable* (`__encre.decoupeGardeTransverse()`), ce
  qui est la seule chose qu'on puisse en garantir.
- **Les bandes de gomme ANCIENNES restent vivantes** (§ 2.4) — mesuré : dans un
  document qui en porte une, déposer un trait dessus rend **+0 px** dans
  l'encoche, contre **+2 448 px** sur une zone gommée après la tranche. Les deux
  mondes coexistent et la frontière est le geste ; c'est une question qui
  t'attend, pas un défaut.
- **Non mesuré : l'effet du retrait de la T4 en vue DENSE** (`?seed=8000`).
  Laisser passer des découpes que la T4 refusait peut fabriquer plus de morceaux
  qu'hier sur une planche chargée ; les deux bancs de coût tiennent leurs bornes
  mais ne mesurent pas ce régime.

---

# § 5 — LES LIMITES CONNUES, DITES D'AVANCE

Pour que tu ne les **découvres** pas. Chacune est mesurée, chacune a une raison,
et aucune n'est un oubli.

## § 5.1 — ⚠️ TON GESTE DE LA CAPTURE N°21 NE GAGNE RIEN. C'est l'arbitrage.

**À lire avant le geste § D.1.1.**

> Ton geste exact — trait épais au pinceau, lasso peu incliné — ressort
> **PERPENDICULAIRE**, comme avant. Ce n'est pas un oubli : la coupe oblique
> n'est gratuite que si la largeur du trait tient dans le recouvrement des deux
> morceaux, et sur ce geste-là **il manque un facteur 2,2** — au-delà, la coupe
> commence à **DÉTRUIRE de l'encre ailleurs**. Refais le même geste avec une
> brosse plus fine, ou un lasso plus franchement en travers : les bouts suivent
> le lasso. Si tu veux ton geste tel quel, il faut élargir le recouvrement des
> morceaux, et c'est un chantier à part.

La bande intermédiaire a été **balayée** : elle est vide. Il faudrait accorder
~2,2 pas à la coupure franche d'un trait épais **sans** en accorder autant au
régime du remplissage, ce qu'un facteur global ne peut pas faire. **Le gain
existe ailleurs** et il est mesuré : débord des lassos à main levée **−8 %** à
petit rayon, cas nominal 10,71 % → 4,50 %.

**L'arbitrage, en une question** : acceptes-tu que la coupe oblique ne
s'applique qu'aux traits **fins** (ou aux lassos franchement en travers), ou
faut-il payer l'élargissement du recouvrement ?

### Et la LAME ⌥ vient de rejoindre exactement le même arbitrage

*(2026-08-19 — tranche committée `146b1a3` (Découpe T5), § 1.4 — le SHA écrit
ici jusqu'au 2026-08-21 était `8455a61`, qui est celui de la gomme destructive)*

Ce qui précède parle du lasso. **La lame droite ⌥ tombe sous la même loi, pour
la même raison, et elle sera fermée par le même chantier.**

La tranche qui fait suivre à la face de coupe l'arête de la LAME l'a d'abord
fait **sans cette loi**. Mesuré au pixel par la relecture adverse : jusqu'à
**427 px d'encre détruits** (1,5 % d'un trait de 28 064 px, sous la forme d'une
encoche à la coupure) sur une lame rasante, là où l'état d'avant n'en détruisait
**aucun, à tous les angles et toutes les tailles**. La loi du lasso prédisait
chaque case : tout ce que `2·r·sin θ ≤ pas·cos θ` accepte détruit ≤ 3 px, tout
ce qu'elle refuse détruit de 7 à 427.

La loi lui a donc été branchée — **le pire cas tombe à 10 px** — et elle a la
même conséquence visible que côté lasso :

> **Sur un trait ÉPAIS, la face de coupe ne suit la lame que jusqu'à ~15° de la
> perpendiculaire.** Au-delà, elle retombe droite. Sur un trait fin, elle suit
> jusqu'à 45° et au-delà.

C'est **le même facteur qui manque** : la coupe oblique n'est gratuite que si la
largeur du trait tient dans le recouvrement des deux morceaux — il manque 2,2
au lasso sur ton geste de la capture, et l'équivalent à la lame sur un trait
épais.

**LES DEUX SE FERMENT ENSEMBLE, ET PAR UN SEUL CHANTIER** : élargir le
recouvrement des morceaux (la tranche nommée « recouvrement exact »). Ce n'est
donc pas deux arbitrages à rendre, c'est **un seul** — et ta réponse à la
question ci-dessus vaut pour le lasso ET pour la lame.

## § 5.2 — LE ZOOM : deux grandeurs, et il faut les deux

Tu vas lire deux chiffres qui n'ont pas l'air d'accord. **Ils le sont : ils ne
mesurent pas la même chose.**

- **LA BUTÉE — ×10^11 — est un FAIT**, et elle n'a pas bougé : c'est là que le
  zoom s'ARRÊTE, et c'est le chiffre que l'app t'annonce (§ D.6.1). ⚠️ **Le
  ×10^11 est un RATIO, pas un zoom absolu** : `butée = RATIO_MAX ×
  maxDrawZoom`, avec `RATIO_MAX = 1e11` (`const RATIO_MAX` dans `src/main.ts`,
  appliqué par sa fonction `majPlafondZoom()`). *(Mise à jour T4, 2026-08-21 :
  la borne absolue `MAX_ZOOM = 1e15` qui se composait ici en `min(…)` a été
  RETIRÉE — elle bornait la profondeur ; la butée SUIT désormais l'encre, sans
  plafond arithmétique, écrêtée au seul domaine du f64.)* De l'encre posée
  profond ouvre donc le ratio — sans plus aucune borne absolue pour le
  dominer, comme le dit le commentaire d'en-tête de `RATIO_MAX` lui-même.
  La butée a été posée à la limite **structurelle** d'alors, celle au-delà de
  laquelle l'image se cassait en bandes — ton constat n°22 — et c'est cette
  limite-là, pas la butée, que T3 a repoussée, dans les termes de son banc
  (encadré sous le tableau).
- **LA FIDÉLITÉ DE BORD — ~10^4 à 10^5 — est une QUALITÉ** : c'est là où l'encre
  ANCIENNE commence à dériver sous le pixel, et où la main cesse de commander
  franchement le pan.

| enveloppe | ratio | ce qui se passe au-delà |
|---|---|---|
| **fidèle** (le bord de l'encre est sous le pixel) | **~10^4** (garanti ~10^3 au pire cas d'ancre) | l'encre est déplacée en bloc, sans référence visible pour t'en apercevoir |
| **habitable** (la main commande encore) | **~10^5** | le pan avance par sauts (**25 px** à 10^6), puis se fige (10^7) |
| **structurelle** (l'image tient) | **~10^11,3** | bandes et fragments à bords droits |

**Ce que ça veut dire en dessinant** : entre 10^5 et 10^11 tu peux zoomer, et
l'image tient — mais le bord d'un trait ancien n'est plus exactement là où le
document le dit, et le pan devient grossier.

**La loupe a atterri (`0fa5d4e`), et ton constat n°23 (2026-08-19, parasites à
10^14,9 malgré elle) a forcé la mise à jour honnête de ce paragraphe.** Ce que
l'enquête a mesuré : la loupe ne répare que le terme de TRANSLATION (où le mesh
est posé — exact au bit sur le trait vif) mais PAS le terme d'ÉTENDUE : le mesh
couvre toujours le trait ENTIER, et quand son étendue à l'écran dépasse
**~10^15 px** (soit ~10^12 de zoom pour un trait de 660 px — plus court, le mur
recule d'autant), le rastériseur f32 du GPU cesse de couvrir l'écran :
**l'encre DISPARAÎT par plaques à bords nets** — le fond que tu vois n'est pas
« ce qui perce », c'est « ce qui reste ». Deux instruments certifiaient le faux
pendant que tu voyais le vrai : la sonde de la loupe (aveugle à l'étendue) et
l'extract du banc (qui ne lit pas le même rendu que ton écran). **Le correctif
est la tranche T3 « clip au visible »** (ne tesseller que la portion du trait
dans la fenêtre, ré-ancrée) — **elle est COMMITTÉE depuis** (`e0fec4b`,
2026-08-20), les deux instruments ayant bien été corrigés d'abord, dans un
commit séparé et antérieur (`9a77d30`).

⚠️ **CE QUE T3 A DÉPLACÉ, ET CE QU'ELLE N'A PAS TOUCHÉ**

*(2026-08-21 — les trois lignes du tableau ci-dessus sont d'AVANT T3. Chiffres et
libellés repris du message de `e0fec4b`, mesurés par son banc zoom profond :
88 OK · 8 KO classés.)*

| ce qui est mesuré | avant T3 | après T3 |
|---|---|---|
| encre couvrante à 10^11, 10^13, 10^14 et 10^15 | **0 %** | **~50 %** (200/200 colonnes à chaque décade, captures regardées par la garde) |
| pire étendue écran d'un trait | 4,32e17 px | **9,61e3 px** |
| « structure » | 10^10 | **10^15** |
| « bord » | 10^10 | **10^13** (réserve nommée au commit) |

Le gain est **ATTRIBUÉ** au clip, et pas seulement constaté : la contre-preuve
`?fenetre=0` — même loupe, même ancre, aucun clip — retombe à 10^10.

**Ce que T3 ne touche pas** : la butée de ratio ci-dessus (elle est intacte), et
le **quantum de pan, qui reste figé au-delà de 10^13** — réserve nommée au
commit, du ressort de la phase 2, qui n'est pas finie.

✅ **LE COMPOSITEUR EST BLANCHI (2026-08-21, commit `a3a1ebd`)** — le verdict de
la campagne portait « `composite : bord 10^-1, structure 10^-1` contre `direct :
bord 10^13, structure 10^15` » et le rangeait en « chantier nommé »
(`docs/archives-campagnes/verdict-garde-t3clip.md`, réserve composite du § 6).
C'était un défaut de l'INSTRUMENT, pas du moteur : la section MUR du banc
restaurait une pose d'ouverture sans ré-appliquer son pan de (777, 333) px — la
fenêtre mesurait à 333 px du trait (0/200 colonnes vivantes, l'instrument était
mort). Fenêtre remise sur le trait : le composite mesure **bord 10^13 ·
structure 10^15, identique au chemin direct**, accord stage/écran **0,0000 px
sur les 12 paliers jugés**, 200/200 colonnes partout. Le cas de verdict reste
KO, mais pour une raison qui n'incrimine PAS le compositeur : son prédicat exige
un bord tenu à 10^15 alors qu'**aucun des deux chemins** ne le tient au-delà de
10^13 (résidu +5,332 px écran à 10^14) — c'est le défaut de la phase 2 déjà
compté ci-dessus, vu une seconde fois. Ne plus citer le § 6 du verdict archivé
sans cet errata : `docs/archives-campagnes/ERRATA-t3clip-composite.md`.

⚠️ **La recommandation d'origine est désormais suivie EN ENTIER (T4,
2026-08-21)** — « que le clamp n'inscrive aucune constante mais lise une
fonction : la phase 1 la fait alors reculer toute seule »
(`docs/zoom-profond.md:230-232`). Le terme de RATIO se dérive de l'encre du
document (`RATIO_MAX × maxDrawZoom`, où le `maxDrawZoom` est tenu à jour à
chaque trait créé), donc la loupe le fait bien reculer sans qu'on réécrive
rien. Et la borne `MAX_ZOOM = 1e15` qui restait **EN DUR** — celle qui dominait
dès que l'encre dépassait ×10^4 — a été RETIRÉE par la tranche T4 : plus
aucune constante de profondeur, le seul mur restant est le domaine du f64.
*(Chronique gardée telle quelle : le dossier a longtemps écrit « la butée
n'inscrit aucune constante en dur » alors que `MAX_ZOOM` vivait encore — la
phrase décrivait la RECOMMANDATION, pas le code livré ; relevé le 2026-08-21,
soldé par T4 le même jour.)*

**Source du tableau des trois enveloppes ci-dessus** :
`docs/zoom-profond.md:221-230`.

## § 5.3 — Le texte est en CONTOUR, pas en PLEIN

Les lettres sont **creuses** : on voit le contour de chaque forme,
contre-poinçons compris (le « o » a deux cercles). C'est l'attribut *Outline* de
Procreate — une vraie fonction, très utilisée en lettering — mais c'est
**l'inverse du défaut** attendu d'un outil de texte. La tranche des glyphes
pleins (8.8) a été **reportée AVEC son chiffre**, pas bâclée.
Sa question de gate est à `tests-vague8.md:1245`.

**Contrainte de plateforme, dite d'avance** : **aucun navigateur ne donne les
contours d'une police système** (protection anti-fingerprinting). Seules les
polices dont on a le fichier — celles qu'on embarque, plus celles que tu
importes — sont disponibles en texte vectoriel. La liste sera donc **courte**,
et ce n'est pas un oubli.

## § 5.4 — La réjection de paume est PARTIELLE, et voici sa carte

Avant la campagne, elle **n'existait pas** : une paume brève coûtait **deux
traits** (celui en cours ET le précédent). Ce qui est couvert maintenant :

| variante | avant | après |
|---|---|---|
| **paume brève et immobile (< 350 ms)** | le trait en cours **+ le trait PRÉCÉDENT** | seul le trait en cours meurt |
| paume posée > 350 ms, immobile | seul le trait en cours | inchangé, conforme |
| paume qui glisse | seul le trait en cours (et ça pane) | inchangé, conforme |
| **deuxième paume consécutive** | coûtait encore un trait | corrigé (8ᵉ variante, trouvée par la garde) |

**Ce qui n'est PAS fait** : il n'y a **aucune réjection de paume à
l'ingestion** — le contact tactile n'est jamais ignoré *a priori* sur sa taille
ou sa forme. Ce qui existe est un filet : le geste en cours est abandonné, mais
plus rien d'autre. Une vraie réjection demanderait de la surface de contact que
le navigateur ne donne pas de façon fiable.
**Et ces trois gestes exigent ta tablette** : § D.8.

## § 5.5 — Ce que la vue LOINTAINE ne porte pas

- **Aucun effet d'ajustement** (flou, bruit, lueur, trame…) : en vue dense ce
  sont les **tuiles** qui affichent, et elles sont cuites sans les passes. La
  limite est bornée, écrite partout où on peut la rencontrer, et l'**export
  d'une vue dense REFUSE** plutôt que de sortir une image que le document
  dément. Source : `tests-vague9.md` § réserves techniques.
- **Un flou ne se re-tessellise pas.** Aucun logiciel ne sait faire ça : les
  effets de la voie R sont des effets de RENDU vivants, attachés au calque.

## § 5.6 — Ce qui n'a jamais pu être mesuré, et attend TA machine

1. **Tous les fps** ont été mesurés sous **SwiftShader** (rasterisation
   logicielle). Le 60/120 réel, c'est ta machine qui le dira.
2. **La fluidité du rejeu vidéo en vue dense** (v10, T8) : 19 images pour 5 s à
   8 000 traits, jusqu'à **798 ms** entre deux images — dont **786 sont le rendu
   de la scène**, pas la reconstruction (le palier est borné à 12 ms, mesuré).
   Sur ton GPU ce devrait être tout autre chose, **mais je ne peux pas le
   mesurer et je ne l'affirme pas**.
3. **Le coût du compositeur** de la passe design (flou d'arrière-plan doublé,
   douze surfaces) : 0,1 ms médian par trame de tracé chez moi, panneau ouvert
   comme fermé — mais c'est le compositeur qui le paie, pas le ticker.
4. **Tout le tactile** (scrub à 3 doigts, tap 4 doigts, pincements fins) est
   **hors banc** : `docs/tests-tablette.md` les regroupe.
5. **La prémisse Wacom `events/s` > 10** — c'est le § A.2, le seul bloquant.

---

# ANNEXE — la carte des sources

| ce que tu cherches | où |
|---|---|
| le geste d'une fonctionnalité, et **comment l'éteindre** | `docs/parcours-gate.md` (138 entrées) |
| le détail chiffré d'une vague | `docs/tests-vague4.md` … `tests-vague10.md` |
| tes constats et leurs autopsies | `docs/gate-manuel-constats.md` (22 constats) |
| ce qui attend depuis la campagne de durcissement | `docs/prompts-reprise.md:125` |
| pourquoi une erreur ne se reproduira pas | `docs/lecons-erreurs.md` (119 leçons) |
| les bancs rejouables | `package.json` → `npm run banc:*` |

**`main` est intact. Rien ne part sur `main` sans ton « c'est bon » global.**
