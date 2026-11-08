# Conception — la coupe exacte : « le trait intact + un pochoir »

> **Statut** : conception, AUCUN code. Rédigée par Claude (lead) le 05/10/2026 à
> la demande de Reda (« je veux comprendre pourquoi une sélection au lasso
> déforme certains traits là où il passe »). Contre-expertise : Codex. Décision :
> Reda. Constat d'origine : A84 (`docs/atelier/constats.md`), leçon n°205.
> Diagnostic mesuré : `encre-sauvegarde-2026-08-02/codex analyste/10-BUG-LASSO-REEL.md`.

## 1. Le problème

Un lasso qui traverse des traits les DÉFORME au bord de la sélection. Les deux
parties finissent en **aiguilles** (capture de Reda du 05/10 : copie vers un
calque, Alpha Lock en rouge). Les deux moitiés ne s'emboîtent plus : il **manque
un coin** d'encre entre elles. Les chiffres viennent du banc de Codex, 16 traits
au Pinceau 35 et un aller-retour de 100 px :

| Angle du lasso avec le trait | Encre perdue, traversée | Encre perdue, bout de trait |
|---:|---:|---:|
| 90° | 2 px | 0 (pris entier) |
| 45° | 31 px | 307 px |
| 15° | 261 px | 472 px |
| 2° | 319 px | — |

Tout ce qui découpe passe par là : déplacer, copier/couper vers un calque,
supprimer, recolorer, transformer, Alpha Lock sur le résultat. La remise en
place (tranche 1, `84ad10d`) n'est qu'un filet pour UN cas : la cause reste.

## 2. La cause : on re-fabrique les morceaux, et on ne peut pas les re-fabriquer exactement

Un trait n'est pas fait de pixels. C'est une **recette** : une ligne centrale et
un rayon par point. Elle est re-tessellée à chaque niveau de zoom, et c'est ce qui
donne le zoom infini net. Couper un trait aujourd'hui, c'est fabriquer **deux
nouvelles recettes** (option D de `docs/decoupe-transverse.md`) :

- pour chaque point, la section transverse est mesurée (T1, `transverse.ts`) :
  quelle part de la largeur `[a, b] ⊂ [−1, 1]` est dans le lasso ;
- le point devient un point de ruban de centre `c + ((a+b)/2)·r·n` et de rayon
  `((b−a)/2)·r` (T2, `rubansDepuisSections`) ;
- le tessellateur RELISSE ensuite ces nouveaux centres (`bakedRadius` ne fige pas
  la spline).

**Ce qu'une recette ronde ne sait pas faire : un bord droit et biseauté.** Là où
le lasso croise le trait en biais, la fraction prise passe progressivement de
100 % à 0 %. Le rayon du ruban tend donc vers 0, d'où l'aiguille, et la moitié
d'en face fait l'aiguille inverse. Codex a mesuré que la somme des sections est
exacte aux 576 échantillons vérifiés, mais que l'union des triangles reconstruits
perd 3 475 pixels. Sans plan net, il en perd 3 265. Sans plan net ni relissage,
3 197. **Ce n'est pas un réglage : c'est la représentation.** Les tentatives de
plans de coupe obliques ont buté sur la même limite : `planFaisable` refuse les
plans trop obliques, faute de quoi de l'encre est détruite. Leçon n°161 : « la
bande est toujours juste, c'est la découpe qui ment ».

Procreate n'a pas ce problème : il découpe des pixels. Les logiciels vectoriels
non plus : ils posent un masque sur l'objet intact.

## 3. Le principe : un morceau = la recette du parent + une région

On ne re-fabrique plus rien. Un morceau garde **les mêmes points et la même
brosse que son parent, au bit près**, plus une **région** qui dit quelle partie
montrer :

```
morceau = { …recette du parent (points, brosse, ordre, calque, nœud),
            regions: [ { forme: R, garder: 'dedans' | 'dehors' }, … ] }   // intersection
```

- **Couper au lasso** : le parent P donne deux morceaux, `P + (L, dedans)` et
  `P + (L, dehors)`. Ensemble, ils couvrent **exactement** P, au pixel et à tout
  angle. Leur bord commun est la ligne du lasso, rendue une seule fois.
- **Déplacer, copier ou coller** : la région est dans le repère LOCAL du trait. Elle
  suit l'origine sans calcul.
- **Tourner, mettre à l'échelle ou déformer** : la même affine s'applique aux points
  ET à la forme de la région.
- **Recouper** : on ajoute une région à la liste (intersection). Rien ne se dégrade
  à la n-ième coupe.
- **Zoom et LOD** : la région ne dépend pas de la tessellation. Re-tesseller au zoom
  ne coûte rien de plus.
- **L'aperçu bleu du lasso** devient la vérité : le parent est dessiné deux fois,
  avec la région dedans teintée et la région dehors normale. Plus de formes
  inventées à l'aperçu.

Une région partagée (toutes les coupes d'un même lasso) est stockée **une fois**
et référencée par id. Dix morceaux issus d'un même lasso pèsent dix références.

## 4. Comment la dessiner — les quatre options

Le moteur lisse ses bords par **MSAA ×4** (backbuffer et RT de calque,
`layers.ts:2746` : « MSAA×4 + depth + stencil »). L'empilement repose sur la
**profondeur** (`aDepth` = ordre de création, `chunks.ts`). Un pixel écarté par
`discard` n'écrit ni couleur ni profondeur. C'est à l'aune de ces trois faits que
les options se jugent.

| | R1 — `discard` au shader | R2 — alpha-to-coverage | R3 — découpe géométrique CPU | **R4 — stencil par région** |
|---|---|---|---|---|
| Principe | sommets marqués d'une région (canal libre `aGrain.y`, `chunks.ts`) ; le fragment teste sa position contre les arêtes locales de la région et s'écarte s'il est hors région | idem, mais l'alpha de bord devient une couverture d'échantillons (`SAMPLE_ALPHA_TO_COVERAGE`) | chaque primitive tessellée à cheval sur le bord est clippée contre la région (= l'ancienne option E) | la forme de la région est écrite dans le **stencil** puis tous les morceaux de cette région sont dessinés en UN lot sous test de stencil |
| Bord exact | oui | oui | oui | oui |
| Bord anticrénelé | **non** : crénelé, car WebGL2 n'offre ni `gl_SampleMask` ni le shading par échantillon | oui pour l'opaque | oui (géométrie → MSAA) | **oui** : le stencil est testé par échantillon MSAA |
| Translucide (Surligneur) | oui | **non** (l'alpha devient du tramage) | couture possible entre primitives de même profondeur (mesurée sur `netCut` : 1 264 px, creux 250 → 184) | oui |
| Doux, grain | oui (même shader) | non pour le doux | non : un doux n'a pas de primitives à clipper | **oui** : on masque les pixels finaux, quelle que soit la brosse |
| Coût CPU | faible (classement des primitives) | faible | **rédhibitoire** : 15-60 ms par trait ET par re-tessellation (zigzag de 300 points à ×100, ~7 800 disques + ~7 800 quads), contre ~4 ms disponibles ; pire cas = la coupe longitudinale, le cas d'usage | nul au zoom (tessellation inchangée) |
| Coût GPU | boucle d'arêtes par pixel des morceaux | idem | aucun | 2-3 draw calls par **région visible**, pas par morceau |
| Batching | conservé (dans les chunks) | perdu (passe à part) | conservé | par région (un lot = les morceaux d'une région) |
| Précédent dans le moteur | `discard` du tramage de naissance | aucun | `netCut`, mesuré faux sur translucide | **stencil par lot des tuiles (A44 : écrêtage, Alpha Lock, `tiles.ts:305`)** ; RT de calque déjà avec stencil |

**R3 est écarté** pour la raison qui l'avait déjà fait écarter (§ option E de
`decoupe-transverse.md`) : le coût par re-tessellation, et son pire cas est le
cas d'usage. **R2 est écarté** : il casse le translucide et le doux.

## 5. Recommandation : R4, avec R1 en repli

**R4 — le stencil par région — est la seule option exacte, anticrénelée et
indifférente à la brosse.** Elle ne touche ni la tessellation, ni le LOD, ni la
recette. Elle est crédible ICI pour deux raisons, vérifiées au code :

1. **Le stencil existe déjà là où il faut.** Le RT de calque est créé « MSAA×4 +
   depth + stencil ». Les tuiles appliquent déjà un état de stencil PAR LOT avec
   des bits réservés (`BIT_BASE`, `BIT_PROPRE`) pour l'écrêtage et l'Alpha Lock.
   Une région, c'est un bit de plus et un régime de plus.
2. **Le coût suit le nombre de lassos visibles, pas le nombre de traits coupés.**
   Un lasso sur 400 traits produit UNE région : le lot fait 3 draw calls (écrire la
   forme, dessiner les morceaux, effacer le bit), pas 1 200.

**R1 reste le repli**, si le prototype montre que les draw calls de R4 coûtent
trop sur l'Air : le batching est intact, au prix d'un bord coupé crénelé (à juger
par Reda au ressenti ; sur Retina ×2, le crénelage tombe au pixel physique).

**L'ordre translucide.** Les translucides passent par un flux ORDONNÉ (leçons
40-42). Un lot de région dessiné hors flux doit s'y insérer à l'ordre de ses
morceaux. Le précédent existe : les traits doux COUPENT le flux à leur ordre
(`couperFlux(order)`, `main.ts`, D1). Les morceaux translucides feront de même.

## 6. Ce que ça ferme, et ce que ça ouvre

**Ferme** (même mécanisme, aucun cas particulier) :
- les aiguilles et coins perdus au lasso, quel que soit le geste (déplacer,
  copier/couper vers un calque, supprimer, recolorer, transformer, Alpha Lock) ;
- l'aperçu bleu, qui devient exact ;
- la remise en place, exacte par construction (le filet de la tranche 1 devient un
  simple nettoyage) ;
- la lame et les ciseaux, qui sont une région demi-plan ou une bande fine ;
- l'export SVG/PDF : une région = un `clipPath` (SVG) ou un chemin de découpe
  `W n` (PDF), exact et vectoriel.

**Ouvre la gomme définitive**, voulue par Reda le 04/10. Le stencil s'écrit en
dessinant N'IMPORTE quel maillage, y compris le ruban tessellé d'une bande de
gomme. Une bande peut donc devenir une région « dehors(bande) » **attachée aux
traits qu'elle mord** : exacte, anticrénelée, qui suit le trait quand on le
déplace, sans plancher ni ère (le mur mesuré par Codex à l'itération 2, C1/C2).
C'est le modèle β du plan « avant vente », enfin rendable.

**Ne ferme pas** : les morceaux T2 déjà présents dans les documents existants
(leur parent n'existe plus, rien à restituer) ; ils restent tels quels.

## 7. Les inconnues — à MESURER avant de construire

Le prototype de mesure est la première tranche de code, sous feu vert de Reda.
Il est isolé, jetable, et ne modifie pas le chemin de dessin. Chaque inconnue a
son critère de sortie :

| # | Inconnue | Mesure | Critère |
|---|---|---|---|
| I1 | Coût des lots de régions sur l'Air 8 Go | 10, 50, 200 régions visibles × 400 morceaux, ms/frame au pan et au zoom | 50 régions sous 2 ms par frame ; sinon R1 ou plafond |
| I2 | Stencil MSAA et Pixi 8.19 | une région posée en RT « depth + stencil » MSAA, puis lue | bord anticrénelé identique à un bord de trait (comparaison au pixel avec un trait non coupé) |
| I3 | Bits de stencil | régions + écrêtage + Alpha Lock + recoupes imbriquées dans 8 bits | un schéma de bits sans collision, prouvé au banc des tuiles (`banc:tuiles-calques`) |
| I4 | Translucide ordonné | un Surligneur coupé sous et sur d'autres translucides | identique au pixel au parent non coupé (somme des deux morceaux) |
| I5 | Tuiles du champ lointain | même lot cuit dans une tuile | tuile identique au rendu proche, au demi-pixel près |
| I6 | Mémoire | formes de régions par document (lasso de 1 200 sommets) | ≤ 1 % de la mémoire de la géométrie des traits |

## 8. Les consommateurs à rendre « région-aware »

C'est la classe qu'on ne doit pas oublier (leçon n°105, la classe des oublis).
L'inventaire exact, avec fichier:ligne, est la première tâche de la tranche 2 :

- le **test d'appartenance** : clic, lasso (classement T1), gomme
  (`sommetDansEncre`, `planifierGomme`), lame et ciseaux ;
- les **boîtes** : cadrage, boîte de sélection, snap T19 (bords des voisins),
  index spatial ;
- la **persistance** (`persist.ts`, `encre.ts`, format versionné) et l'**historique**
  (`split` / `join` portent des régions) ;
- le **rendu** : chunks, tuiles, mesh individuel (legacy, glissement, loupe),
  aperçu, vignettes, export PNG ;
- l'**export vectoriel** (`vectoriel.ts`, `svg.ts`, `pdf.ts`) ;
- l'**API et le MCP** (`document.trait`, `objets`) ;
- le **rebasage d'origine** (les régions sont locales au trait : rien à faire, à
  prouver).

## 9. Découpage en tranches (chacune testée par Reda)

0. **Prototype de mesure** (I1-I6). Sortie : R4 confirmé, ou R1, ou plafond. Aucun
   changement de comportement.
1. **Rendu des régions** dans les chunks et le RT de calque, plus le modèle de
   données, derrière un drapeau. Le lasso, déplacer, copier, couper vers un
   calque et supprimer produisent des morceaux à région. L'aperçu est exact. Geste
   Reda : son tag, lasso en biais, copier vers un calque + Alpha Lock, déplacer ;
   aucune aiguille.
2. **Persistance + historique + recoupe** (format `.encre` versionné, migration à
   l'identique des anciens documents, undo/redo).
3. **Consommateurs** (§ 8) : clic, lasso sur un morceau, gomme sur un morceau,
   boîtes, snap.
4. **Tuiles + vignettes + export PNG**, puis **export SVG/PDF** (`clipPath`).
5. **Lame et ciseaux** sur le même modèle.
6. **La gomme définitive** : bande = région attachée, migration des bandes libres.

Après chaque tranche : garde bloquante, banc rouge→vert, un commit, le geste de
Reda. Le filet A84 (tranche 1) reste en place jusqu'à la tranche 2.

## 10. Questions pour Reda

1. **Feu vert pour le prototype de mesure (tranche 0)** ? C'est du code jetable,
   isolé, sans changement de comportement.
2. **Si R4 coûte trop sur l'Air**, préfères-tu un bord coupé légèrement crénelé
   (R1, rapide) ou un plafond de lassos « vivants » au-delà duquel les plus anciens
   se figent ?
3. **Priorité confirmée** : ce chantier avant le bloc 7 (UI page par page) ?

## 11. Mission de Codex (contre-expertise)

Démolir cette conception, preuves au code à l'appui :
- les faits du § 4 (MSAA, stencil du RT, régime des tuiles, `discard`) ;
- le coût réel de R4 dans Pixi 8.19 (pipe de masques, `RenderTarget` MSAA +
  stencil, résolution du MSAA) ;
- les angles morts (bits de stencil, translucide ordonné, tuiles, loupe, legacy,
  zoom profond, doux) ;
- une option que j'aurais manquée.

Il ne code pas. Il peut écrire un banc de mesure HORS `src/` s'il y gagne une
certitude, en Chrome sans fenêtre et sur son propre port.

## 12. Contre-expertise de Codex (05/10) et arbitrage du lead

Source : `codex analyste/12-CONTRE-EXPERTISE-COUPE-EXACTE.md`. Banc HORS `src/`
sur l'Air M2 8 Go, Chrome headless, minuteries GPU réelles. Preuves dans
`codex analyste/preuves/coupe-exacte/`.

**Confirmé**
- Le modèle « source immuable + région » répond à la cause des aiguilles.
- Bord d'une région stencil contre un bord géométrique, sous MSAA : **0 pixel
  différent** (498 pixels de couverture partielle identiques).
- Dedans + dehors d'un parent translucide, sur la MÊME cible MSAA avant
  résolution : **0 pixel différent** (R4 et R1-S).

**Réfuté ou corrigé dans cette conception**
1. **« 3 draws par lasso » est faux.** Le coût réel est de 2 × draws du masque +
   draws du contenu, PAR PLAGE COMPATIBLE. S'ajoutent les chunks plafonnés à 256
   traits, un mesh par trait doux et le flux ordonné des translucides. Trois
   translucides A(R), B(Q), C(R) imposent R/Q/R, pas un lot R.
2. **Le coût peut exploser.** 200 grandes régions superposées en résolution ×2 :
   **77,5 ms GPU** (10,7 sans masque). 50 grandes : 10,5 / p95 15,5 (témoin
   10,7). 50 petites : ~2 ms. Le critère I1 (« 50 régions sous 2 ms ») ne passe
   que pour de petites surfaces.
3. **Le stencil natif de Pixi est un compteur INCR/DECR sur l'octet entier.**
   A44 (tuiles) utilise des bits en REPLACE. Les imbriquer tels quels fait passer
   du contenu hors région (35 099 px). Il faut **notre propre protocole de bits**,
   pas les masques Pixi.
4. **`gl_SampleMask` existe sur l'Air** (`OES_sample_variables`), ce qui ouvre une
   variante **R1-S** : test de région au shader PAR ÉCHANTILLON, bord à 4 px près
   du bord géométrique. Elle garde le batching ET l'ordre du flux, mais elle n'est
   pas portable à tous les GPU. R1 de base reste crénelé.
5. **Composer deux moitiés résolues séparément** (deux calques) crée une couture
   (498 px, 63/255). Le contrat exact n'existe qu'à l'intérieur d'une même cible
   avant résolution. Entre calques, c'est un contrat distinct, à dire.
6. **Modèle** :
   - la forme d'une région se stocke avec son nœud et son ancre, plus une
     transformation par référence ;
   - Distort est une homographie, donc la pose peut être projective ;
   - la géométrie et le LOD doivent être PARTAGÉS entre les morceaux d'un même
     parent, sinon le coût au zoom et la mémoire ne sont pas « nuls » ;
   - remplissage pair-impair pour un lasso auto-croisé.
7. **Ordre de livraison.** La persistance, l'historique, l'appartenance et TOUS
   les rendus (deux cuissons de tuiles, vignettes, PNG, loupe, legacy) doivent
   précéder le premier essai sur le document réel. Avant ça : documents jetables,
   sous drapeau.
8. Le stencil binaire décrit une gomme DURE attachée. Une future gomme à opacité
   continue demanderait un masque de couverture.

**Arbitrage (Claude, lead)**
- **Le modèle est retenu**, avec les corrections 6 à 8.
- **La méthode de rendu n'est PAS encore choisie.** Deux candidats restent :
  - **R4-slots** : stencil avec notre propre protocole de bits et des slots de
    régions réutilisés en parcourant le flux dans l'ordre (proposition de Codex) ;
  - **R1-S** : test par échantillon dans les chunks, avec une table de slots
    bornée (`aGrain.y` n'est qu'un unorm8) et un index spatial des arêtes.

  R1 de base n'est qu'un repli pour les appareils sans `OES_sample_variables`.
  **On n'impose pas d'emblée un bord crénelé à Reda.**
- **La tranche 0 devient décisive.** C'est un banc RÉALISTE hors `src/` :
  - vrais Pinceau, Surligneur, Aérographe D1 et grain ;
  - flux R/Q/R ;
  - recoupes auto-croisées ;
  - A44 et Alpha Lock ;
  - copie vers un autre calque ;
  - zoom profond ;
  - bascule proche ↔ tuile.

  Elle mesure R4-slots CONTRE R1-S (GPU, mémoire, création des régions) et en
  sort LA méthode, avec ses plafonds explicites (surface, plages, régions
  vivantes).
- **Taille du chantier** : comparable au moteur chunké, une dizaine de tranches,
  chacune gardée, mesurée et testée par Reda. Rien ne change pour l'utilisateur
  avant que persistance, historique et rendus soient complets.

## 13. Tranche 0 — la mesure réaliste (Codex, 05/10) : R4-slots retenu

Source : `codex analyste/13-MESURE-REALISTE-COUPE-EXACTE.md` ; banc rejouable
`codex analyste/preuves/coupe-exacte-realiste/REJOUER.md`. Vrais modules (esbuild), 50 parents des 5 brosses
d'usine (Stylo, Pinceau, Surligneur 0,45, Pinceau sec grainé, Aérographe D1), lassos de 300 et 1 200 sommets
(auto-croisés pair-impair), flux R/Q/R ; 192 scènes GPU sur l'Air M2 (minuteries GPU réelles).

- **Exactitude** : dedans ∪ dehors = parent, **0 pixel** sur les 5 brosses, jusqu'à 6 recoupes, avec les bits A44
  posés et l'Alpha Lock réel ; ordre R/Q/R conservé (un contre-témoin trié par région fait 146 px). Le bord contre un
  oracle CPU indépendant donne 0 à 2 pixels selon l'angle (un échantillon MSAA).
- **Protocole de bits R4** : BASE=1 et PROPRE=2 (A44 seul) ; 4, 8, 16, 32 = quatre slots LRU ; 64 = scratch de
  parité ; 128 = accumulateur d'intersection ; aucun INCR/DECR natif.
- **Coût R4** (médiane / p95, ms, 1 200 sommets) :

  | | DIRECT ×1 | DIRECT ×2 |
  |---|---|---|
  | 1 petite | 1,07 / 1,19 | 2,84 / 3,63 |
  | 50 petites | 2,60 / 3,09 | 6,46 / 9,11 |
  | 10 grandes | 7,88 / 9,06 | 12,53 / 18,34 |
  | 200 grandes (119 actives) | 20,25 / 28,90 | 39,07 / 41,19 |
  | Témoin sans région | 1,46 / 3,53 | 2,73 / 6,22 |

  Le budget de 4 ms p95 n'est pas garanti, même sans région en RT ×2.
- **R1-S est écarté sur l'Air** : 8 ms minimum de p95, jusqu'à plusieurs secondes.
- **Portabilité** : R4 n'exige qu'un stencil, présent sur Chrome et WebKit (UA Safari 26.5).
- **Mémoire R4** : 0 octet GPU de géométrie par morceau (source et LOD partagés), 2,4 à 9,6 Ko par contour de région.

**Décision (Claude, lead)** : **R4-slots est la base WebGL2.** La charge se tient par :
- des régions DORMANTES : seules celles rencontrées par le viewport se réveillent ;
- une cuisson budgétée dans les tuiles ;
- la fusion des feuilles complémentaires de même pose et même matière.

Le bord n'est JAMAIS simplifié approximativement, et R/Q/R n'est jamais regroupé globalement. Le plafond de départ
(50 petites ×1) sert de garde de banc, pas de quota utilisateur.

**Calendrier** : décision de Reda du 05/10, l'UI (bloc 7) passe AVANT ce chantier. La tranche 1 (rendu des régions
sous drapeau) attend la fin du bloc 7.

## 14. Mesure dans le moteur (A39, 06/11)

Source : `bancs/banc-a39-moteur.mjs` (`npm run banc:a39-moteur`, headless, `ENCRE_URL` d'un Vite de banc à part). Il
remplace la réplique hors navigateur `docs/atelier/a39-releve.mjs` comme juge de la coupe. Base : c95eeff.

### Le banc

- **Le geste réel** : trait TRACÉ par CDP (stylet horodaté à 240 Hz, départ lent sur 60 ms puis 1 000 px/s, 360 px,
  droite ou courbe), géométrie v2 prouvée sur le document ; coupe à l'outil Lame, ou lasso puis déplacement aux flèches
  (⇧↓ × 32). Brosses d'usine : Stylo 6/12, Pinceau 12/32, Surligneur 22, Pinceau sec 16/44, Fusain 20/60 ; gestes stylet
  à pression constante, souris (pression simulée), stylet à pression variable.
- **La mesure** : deux captures d'écran ; couverture par pixel = noirceur rapportée au PAPIER DU DOCUMENT (n°131) et à
  la noirceur d'une encre pleine lue sur le document (n°48). Perdu = chute de couverture > 0,5 (tolérance
  d'anticrénelage nommée) ; rien n'est compté à moins de 2 px du bord de coupe ; l'aire perdue continue est rendue à
  côté.
- **Les morceaux sont SÉPARÉS avant d'être lus** (D = 320 px vers le bas, multiple du motif de grain) : chaque pixel est
  lu dans le seul morceau qui le possède, et l'encre trouvée dans l'autre est comptée à part (« emportée du mauvais
  côté »). La réunion des morceaux est aveugle au défaut principal : lame à 45°, Pinceau 12, s = 50 → 0 px perdu EN
  PLACE, 23 perdus + 39 emportés une fois séparés.
- **Forme (n°133)** : chaque perte est classée départ / coupe / bord / fin selon sa position sur le trait.
- **Gardes** : témoin (trait pris entier, déplacé : 0/0/0 sur toutes les brosses, grain compris) ; contre-preuve (lecture
  à D + 1 px : 357 px perdus) ; prémisse sur le document (le déplacement est une translation exacte des traits pris) ;
  destination libre de toute interface au moment de la capture.

### Les chiffres (stylet, sauf mention)

| Coupe | Brosses de 6 et 12 | Pinceau 32 / Pinceau sec 44 / Fusain 60 |
|---|---|---|
| Lame 90°, s = 8 → milieu, droite et courbe | 0 perdu / 0 emporté | 0 / 0 (refus à s = 8) |
| Lame 90°, s = 2 | refus (aucune coupe) | refus |
| **Lame 45°, s = 50 comme s = 8** | **20-24 perdus + 28-42 emportés** | **306 / 428 / 516 perdus + 379 / 483 / 582 emportés** |
| Lasso en travers (90°, chemin longitudinal), s ≥ 50 | 0 / 0 | 0 / 0 |
| Lasso en travers, s = 8 | 5-7 perdus (départ) | **pris entier** : 107 / 263 / 631 px emportés hors du lasso |
| **Lasso transverse 45°, s = 50 et milieu** | 0 / 0-3 | 0-4 perdus, **211 / 280-306 / 453 emportés** |
| Lasso le long du trait (0°, moitié haute) | 1-2 perdus, 0-8 emportés | **378 / 562 / 911 emportés** |
| Lasso transverse, s = 8 (45° et 15°) | 3-7 perdus | 96-132 perdus (départ) |
| Pression variable, milieu | — | lame 90° : 4-7 perdus ; lasso 15° : 10-36 perdus (aire ≤ 170 px²) |

Surligneur 22 (translucide) : la lame l'épargne par conception (`performCut`, couture claire du tranchage net) ; le
lasso le coupe sans tranchage net (`netCut` réservé à l'opaque), ses bouts ronds emportent 275-294 px même à 90°.

### Conclusions

- **(a) Le défaut est RÉEL dans le moteur, pour la lame ET pour le lasso.** Seules la lame à 90° et le lasso en travers
  loin du départ, à pression constante, sont exacts.
- **(b) Deux causes, d'importance inégale.**
  1. **Le bulbe (famille A38)** : là où le rayon CROÎT vers la coupure (la rampe de départ, une pression qui monte),
     les disques des points d'après la coupure débordent en arrière du plan ; ce débord n'appartient plus à aucun
     morceau. 3 à 7 px aux brosses de 12, 96 à 132 px au départ des grosses brosses, 4 à 36 px à l'intérieur sous
     pression variable. Un remède borné a été MESURÉ puis écarté : garder, rabattu, le disque d'un bout tranché à plan
     deviné (`disqueDeBoutSaute`, tessellate.ts:2586). Il ferme le lasso en travers à s = 8 aux brosses de 12 (5-7 → 0)
     et un tiers de la perte de départ de la lame à 45° (19-22 → 14-15), rien aux grosses brosses ni au transverse — et
     il change le rendu des morceaux existants et des survivants de la gomme. Patch conservé hors dépôt.
  2. **La reconstruction des faces de coupe (famille A84), DOMINANTE et à TOUTE abscisse** : la lame oblique voit son
     plan refusé (`planFaisable`, transverse.ts:1737, via `planDeLame`, main.ts:14122) et tranche à ANGLE DROIT — un
     triangle manque d'un côté, un autre est emporté de l'autre ; les rubans du lasso transverse débordent du contour du
     lasso (coins arrondis, encre gardée dedans et emportée dehors) ; près du départ, la garde d'arc prend le trait
     ENTIER, encre hors du lasso comprise.
- **(c) Le soupçon « transverse perd partout » est un ARTEFACT de la réplique pour les PERTES** : dans le moteur, loin
  du départ et à pression constante, le transverse perd ≤ 4 px (aire ≤ 2 px²). Mais un défaut réel existe bien partout
  sur ce chemin : de l'encre EMPORTÉE hors du lasso (200 à 900 px), qu'une mesure de réunion ne peut pas voir.

**Cure : la coupe exacte (R4-slots).** Aucun filet ne ferme la cause 2. Le banc est rouge sur c95eeff et devient le juge
des tranches : attendu 0 perdu / 0 emporté hors bande pour toute coupe exacte.

### Inventaire de la tranche 1 (§ 9-1), fichier:ligne à c95eeff

**Modèle de données**
- `TraitRec` (types.ts:356) : champ de région ABSENT par défaut (un document de traits reste identique au bit, comme
  `forme?`).
- `SplitPiece` (main.ts:11325) et `ClipRun` (main.ts:13623) : l'unité produite par une coupe.
- `splitStroke` (main.ts:11387 ; branche de glissement 11480) et `addStroke` (main.ts:24327) : naissance des morceaux.
- Op `split` de l'historique (history.ts:83, 565, 761).

**Producteurs (lasso, déplacer, copier, couper vers un calque, supprimer)**
- `selectByLasso` (main.ts:14577) ; polygone mémorisé `selLassoWorld` (14629) ; découpe longitudinale `clipBakedByPoly`
  (13647) ; chemin transverse (`sectionsTransverses`/`rubansDepuisSections`, ~15037).
- Découpe en attente `pendingSplits` (main.ts:4973) ; aperçu `beginPreviewSplit` (18486), `buildPreviewHost` (18563),
  `endPreviewSplit` (18629), `restorePreviewParent` (18654), `cancelPendingSplits` (18683), teinte `tintSelected`
  (18427).
- Matérialisation `materializeSelection` (main.ts:18704) ; filet A84 `restituerLignee` (18821).
- `deleteSelection` (main.ts:22377), `copySelectionToNewLayer(cut)` (main.ts:22398).

**Rendu**
- Attribut `aGrain` (canal `y` libre, unorm8) et `append` (chunks.ts:28, 374).
- `ChunkField.add` (chunkfield.ts:656, zone minée : plages contiguës par lot de région) ; flux ordonné des translucides
  `couperFlux` (chunkfield.ts:181).
- Meshes individuels (legacy, glissement, verrou, loupe) : `mountStroke` (main.ts:5336), `layoutStroke` (3613),
  `layoutStrokeXform` (20357).
- Cible de calque `msaaRT` (layers.ts:3531, MSAA×4 + depth + stencil) ; passes de composition (layers.ts:2285-2289).
- Drapeau : sur le modèle de `useChunks` (main.ts:1749).

**⚠️ BLOQUANT AVANT LE CODE : le protocole de bits du § 13 est PÉRIMÉ depuis A62 B4.**
- Tuiles : `BIT_BASE` = 0x80 et étiquettes d'ère sur les 7 bits bas `MASQUE_ERE` = 0x7f (tiles.ts:334-364) — l'octet
  est plein. BASE=1 / PROPRE=2 n'existent plus.
- Cible de calque : les marqueurs d'ère écrivent le RANG d'ère sous masque plein (`marqueurStencil`, `sousFilet`,
  stencilere.ts:58, 101), dans les calques qui portent un plancher de verrou.
- Il ne reste aucun bit libre pour les slots 4-32, la parité 64 et l'accumulateur 128. Il faut d'abord décider le budget
  de l'octet (réduire les étiquettes d'ère — aujourd'hui jusqu'à 127 planchers, refus au 127e, B6 — ou une passe/une
  cible séparée pour les régions).

Hors tranche 1 : lame `performCut`/`cutBakedByLine` (main.ts:15774/14163) et Ciseaux (15447), tranche 5 ; gomme
`planifierGomme` (12247), tranche 6.

## 15. Tranche 3c — la boîte d'un morceau = son encre visible (08/11) : dettes nommées

La boîte d'un morceau à région (`boiteVisible`, `recomputeBounds`) est le majorant des traits classiques
(capsules de rayon `brush.size` le long des points bruts) coupé par la région, élargi de la marge M3, dans la boîte
du parent. Un échantillon d'arête compte dès qu'il est DANS L'ENCRE (garde 3c, n°236 : le doute part vers le sûr).
Pendant un geste, ou pour une coupe matérialisée par un geste, le morceau garde la boîte du parent ; le
rétrécissement se fait après, par tranches de 4 ms. La suite de la coupe exacte (3b, 3d, 3e, tranches 4 à 6) est
PARQUÉE (décision de Reda, focus V1, 08/11).

**Dettes**
- **Complétude exacte** (le remède (a) de la garde, non retenu en V1) : un éclat visible de moins de r/4, délimité
  par une arête LONGUE qui effleure l'encre entre deux échantillons (brosses à thinning extrême), peut encore échapper
  à la boîte — export rogné, pioche et lasso aveugles sur cet éclat. Remède : un échantillonnage qui ne manque rien
  (intersection exacte arête ∩ capsules).
- **Budgets** : au-delà de 1 500 unités par boîte d'attente, de 3 000 par relâché ou de 30 000 par naissance, le repli
  (boîte d'intersection, ou boîte du parent) est compté dans `regions().boitesPlafond`.
