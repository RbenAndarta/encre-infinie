# Le pot de peinture (ColorDrop) et l'outil dégradé — spécification

> 30/09/2026, d'après le geste voulu par Reda : « comme dans Procreate — appuyer sur la pastille, rester appuyé,
> glisser dans une zone fermée, relâcher ». Lecture seule du code (HEAD 4fb8a16), aucun banc joué. Sources :
> `procreate-handbook/colors.md` § 1 et `layers.md` (Reference), `comparatif-procreate-2026-09/4-…md`
> § Remplissage, `atelier/manques.md` (M2 : « hachures au Marqueur »), `lecons-erreurs.md`,
> `decoupe-transverse.md`, `zoom-profond.md` § 6. Ajout du 30/09 (Reda) : l'OUTIL DÉGRADÉ, qui partage l'objet
> « aplat » (§ 6). Statut : PROPOSITION, à arbitrer (§ 5 et § 6.11) avant toute ligne de code.

## 0. En bref

- **Un remplissage est un APLAT** : un nouveau genre d'objet du document — une ZONE (polygone à trous, en
  coordonnées locales de son nœud) qui porte une PEINTURE, unie ou dégradée (§ 6), rangé dans `strokes[]` comme
  un trait (même `id`, `order`, calque, nœud, undo, persistance). L'uni passe par le champ de chunks comme
  n'importe quelle encre ; le dégradé, par des chunks de peinture à shader dédié, dans la même profondeur.
- **La règle qui le rend juste à tout zoom** : sa frontière ne se voit JAMAIS contre une encre — elle passe
  SOUS l'encre qui la borne, à mi-largeur. L'encre elle-même change de forme avec le zoom (spline, LOD des
  disques) ; aucune frontière ne peut coller à son bord à tous les zooms, mais une frontière cachée à r/2 sous
  elle le reste à tous les zooms, parce que les deux grandissent ensemble.
- **La détection** se fait sur un MASQUE rastérisé depuis la géométrie vectorielle du document (pas lu à
  l'écran), dans un Worker, à une résolution réglée sur l'encre la plus fine ; le résultat est vectorisé.
- Pas de nouvelle dépendance : la triangulation est celle que PixiJS embarque déjà (`triangulateWithHoles`,
  earcut 3) — légitime ici parce qu'un aplat est un polygone SIMPLE par construction (la leçon n°1 interdit
  earcut sur un contour de TRAIT, qui s'auto-intersecte). Clipper2 n'est PAS requis en V1 (il le sera pour
  DÉCOUPER un aplat).
- **L'outil dégradé** (§ 6) pose ou repeint un aplat : linéaire, radial, angulaire, arrêts de couleur et
  d'opacité, calculé AU PIXEL (coordonnées de dégradé par sommet, LUT) donc net à tout zoom, poignées éditables,
  ré-éditable, exporté en vrais dégradés SVG/PDF ; le shader des traits n'est pas touché.

## 1. Le comportement

### 1.1 Vocabulaire

| Mot | Sens |
|---|---|
| **aplat** | l'objet posé par un remplissage (jamais « fill » dans l'UI) |
| **source** | le calque dont l'encre fait barrière : le calque de référence s'il y en a un, sinon le calque actif |
| **cible** | le calque qui reçoit l'aplat : toujours le calque actif |
| **graine** | le point visé au relâché ; sa couleur (dans la source) est ce qu'on compare |
| **seuil** | 0-100 % : au-dessus, une encre trop proche de la graine cesse de faire barrière (Procreate : Threshold) |
| **fermeture des trous** | en px écran au moment du geste : un interstice plus étroit est traité comme fermé |
| **fuite** | la zone n'est pas fermée dans ce qui est calculé : elle touche le bord du masque |

### 1.2 ColorDrop, le geste pas à pas

| Étape | Ce que fait la main | Ce que fait l'app |
|---|---|---|
| 1 | Appui sur la pastille (`#btn-couleur`, en haut à droite) | RIEN de visible encore. Le calcul anticipé démarre (§ 3.6) : le Worker reçoit l'encre de la source sur la vue |
| 2a | Relâché sur place (< 8 px, pas de glisser) | La palette s'ouvre, comme aujourd'hui — **mais au RELÂCHÉ, plus à l'appui** (§ 5, Q2) |
| 2b | Glisser au-delà de 8 px | Mode dépôt : une GOUTTE (disque de 28 px de la couleur, liseré blanc, ombre) suit la pointe ; au doigt elle se tient 44 px au-dessus pour ne pas être cachée ; le point chaud est son centre |
| 3 | Survol du canvas | APERÇU : la zone sous la goutte se teinte à 55 % de la couleur, contour pointillé animé ; en cas de fuite, hachures + badge « fuite » sur la goutte. Au-dessus de l'interface : aucun aperçu |
| 4a | Relâché sur le canvas | L'aplat est posé avec le seuil mémorisé ; la barre du haut apparaît 2 s : « Seuil 58 % · Continuer à remplir » |
| 4b | Maintien immobile ≥ 350 ms sans relâcher | L'aplat est posé EN ATTENTE (plein, pas encore dans l'historique) et la barre de seuil s'installe en haut, bleue |
| 5 | (depuis 4b) glisser horizontalement | Le seuil suit (≈ 1 % pour 4 px, borné 0-97,6 %) ; l'aplat se recalcule en direct (≤ 10 Hz, jamais sur le fil principal) |
| 6 | Relâché | Validation : UN pas d'undo, couleur versée à l'History (`paletteApi.noterUsage`), seuil mémorisé |
| — | Échap, relâché sur l'interface, relâché en fuite | Annulé, rien n'est posé ; en fuite, un toast dit pourquoi (§ 1.9) |

La goutte ne pane ni ne zoome le canvas ; un second doigt pendant le dépôt l'annule.

### 1.3 L'aperçu

L'aperçu vient d'une CARTE DES ZONES calculée une fois au début du geste (étape 1) : chaque zone fermée de la
vue porte une étiquette ; survoler ne coûte qu'une lecture d'étiquette et un uniforme de shader. Aucune lecture
de pixels ni aucun calcul par `pointermove` (discipline de la loupe de pipette, `main.ts` ~4696). Carte pas
encore prête (document dense) : anneau d'attente sur la goutte, l'aperçu vient dès qu'elle l'est.

### 1.4 Le seuil, et la fermeture des trous

- **Seuil** — sémantique de Procreate : à gauche, moins de bavure (plus d'encres font barrière) ; à droite, plus
  agressif. Une encre fait barrière si son **contraste** avec la graine DÉPASSE le seuil ; contraste = distance
  couleur + alpha en prémultiplié, normalisée [0, 1] (la comparaison de pixels de Procreate, mais PAR TRAIT : le
  grain d'un crayon ne perce pas la barrière — divergence assumée, § 5 R10). Mémorisé (`prefs.ts`), plafonné à
  97,6 % comme Procreate. Défaut proposé : 40 % (l'encre passe, l'esquisse claire non), à régler au ressenti.
- **Fermeture des trous** — ce qui fait vraiment fuir un dessin à main levée, ce n'est pas la couleur, c'est un
  bout de trait qui n'arrive pas tout à fait (Clip Studio et Krita ≥ 4.4 ont « Close gap » pour ça). Proposition
  (dépassement de Procreate, § 5 Q3) : **pendant le maintien, glisser VERTICALEMENT règle la fermeture** (vers le
  haut = ferme des trous plus larges), affichée sur une seconde ligne de la même barre (« Fermer les trous 3 px »).
  Défaut 3 px écran (ferme les jonctions « presque », invisibles à l'œil). Elle se dit en px ÉCRAN au moment du
  geste — ce que l'artiste voit fermé — et se convertit une fois en unités du nœud (leçon n°50).

### 1.5 Continuer à remplir

Après chaque dépôt, la barre propose « Continuer à remplir » (comme la pastille « Continue filling » de la
capture 10). Un tap l'arme : **indicateur** = la pastille reste allumée + curseur pot ; chaque tap sur le canvas
remplit la zone visée (même couleur, même seuil ; un appui maintenu rouvre le réglage de 1.2 étapes 4b-6) ;
chaque tap = un pas d'undo. **Sorties** : re-tap sur la pastille, Échap, choix d'un outil. Changer de couleur
dans la palette NE sort PAS du mode (on remplit en changeant de couleur). Règle UX de Reda : jamais d'état sans
indicateur ni sortie.

### 1.6 Calque de référence

Dans le menu d'un calque : « Calque de référence » (un seul par document ; badge « Réf. » sur sa rangée ; sortie
= décocher, ou supprimer le calque). Quand il existe, la SOURCE est ce calque et la CIBLE reste le calque actif :
c'est le flux d'encrage de Procreate (traits sur « Encrage », couleurs sur « Couleurs » en dessous). Il compte
même masqué (on peut cacher ses lignes de construction) — § 5 Q6. ⚠️ Collision de vocabulaire avec l'« image de
référence » existante (`reference.ts`, image HORS document) : les deux noms doivent rester distincts partout,
code compris (même piège que `locked`/`thicknessLocked`, `types.ts`).

### 1.7 SwatchDrop

Dans l'onglet Palettes, appui sur une pastille de palette puis glisser HORS du popover : même dépôt que 1.2
avec la couleur de cette pastille ; le popover s'estompe (opacité 0,25, `pointer-events: none`) le temps du geste.
Un tap garde son sens actuel (choisir la couleur). Le glisser de RANGÉE des palettes (`rowdrag.ts`) ne doit pas
capter ce geste : il part de la rangée, SwatchDrop part d'une pastille — à vérifier au code (T6). Il ne change pas
la couleur active mais nourrit l'History (§ 5 Q5).

### 1.8 Cas particuliers

- **Graine sur un trait** (on lâche la goutte sur une ligne) : le trait est RECOLORÉ (op `recolor` existante,
  `history.ts:74`) — l'équivalent vectoriel de Procreate, qui remplirait les pixels de la ligne.
- **Graine sur un aplat** : on calcule la zone avec la couleur de l'aplat comme graine ; si elle recouvre
  ≥ 95 % de l'aplat et rien d'autre, l'aplat est RECOLORÉ au lieu d'en empiler un second ; sinon (des lignes ont
  été tracées dessus depuis) un nouvel aplat remplit la sous-zone.
- **Alpha Lock sur la cible** : graine sur du vide → refus annoncé ; sur de l'encre → recoloration. Calque cible
  verrouillé ou masqué : refus annoncé (messages existants de la brosse).
- **Un aplat de ColorDrop est opaque** (alpha 1) : l'opacité se règle au calque — la doctrine de peintre de
  Reda (« aplats opaques + opacité de calque ») ; il vit dans les cellules opaques. Seul un DÉGRADÉ peut porter
  de l'opacité (ses arrêts d'opacité, § 6) ; il passe alors par le flux ordonné, comme tout translucide.

### 1.9 Erreurs et retours

| Cas | Pendant le glisser | Au relâché |
|---|---|---|
| Fuite (zone ouverte ou plus grande que ce qui est calculé) | hachures + badge « fuite » | rien posé ; toast : « Zone non fermée : le remplissage s'échappe. Fermez le contour, montez « Fermer les trous », ou dézoomez pour voir la zone entière. » |
| Zone minuscule (< 1 px² écran) | aperçu normal | posée quand même (Procreate aussi) |
| Profondeurs mêlées (zone bordée par deux étages de nœuds, V1) | aperçu barré | refus : « Cette zone mêle deux profondeurs de dessin : zoomez un peu pour la remplir. » *(T0 § 1 : ni le rendu ni le masque ne l'exigent pour l'encre opaque d'un même calque — refus à re-décider en T4)* |
| Calcul lent (> 150 ms) | anneau d'attente sur la goutte | l'aplat apparaît dès qu'il est prêt ; Échap annule |
| Même calque, créneau d'ordre impossible (§ 3.2) | — | posé en deux morceaux ; bilan en console, aucun message |

### 1.10 Annuler

Un aplat posé = un pas `add` (un seul pour l'aplat et son éventuel morceau de § 3.2). Une recoloration = un pas
`recolor`. Le réglage de seuil pendant le maintien ne crée AUCUN pas : seul le relâché valide. « Continuer à
remplir » : un pas par tap.

## 2. Les algorithmes, évalués

### 2.1 Le critère qui départage : la frontière invisible

Le moteur n'a aucune topologie de faces : `strokes[]` est une liste de rubans indépendants. Toute solution doit
donc TROUVER la zone, puis POSER un objet. La difficulté propre à Encre n'est pas de trouver la zone, c'est que
le résultat soit juste à ×10⁹ plus tard. Or l'encre elle-même n'a pas UN bord :

- la ligne centrale est subdivisée selon le détail (`smoothCenterline(n, min(20, √detail))`,
  `tessellate.ts` ~695) : au zoom, la spline se raffine et le bord bouge d'une fraction de rayon ;
- les disques passent de 12 à 96 segments (leçon n°5), les bouts coupés ont des plans (T20) que
  `centerlineFor` ne porte pas, la loupe et le clip réécrivent la géométrie au zoom profond.

Une frontière qui COLLE au bord de l'encre (qu'elle soit calculée en pixels ou en géométrie exacte) montre donc
au zoom un liseré de papier ou mange l'encre. Une frontière placée SOUS l'encre, à mi-largeur, tolère une erreur
jusqu'à ~r/2 **à tous les zooms**, parce que l'erreur et l'encre grandissent ensemble :

```
  autre zone (O)  |▓▓▓▓▓▓ encre ▓▓▓▓▓▓|  zone remplie (F)
                  |←── r ──→|←── r ──→|
                            └─ frontière de l'aplat (ligne médiane) : cachée à ×1 comme à ×10⁹
```

Seules restent visibles les frontières qui ne longent AUCUNE encre : les fermetures de trous — des segments
nets, qui ne prétendent suivre rien. D'où la conséquence qui commande tout le § 3 : **l'aplat se dessine sous son
encre**.

### 2.2 A — Flood sur les pixels de la vue, puis vectorisation

Rendre la vue (ou le calque), `readPixels`, flood-fill au seuil, marching squares, poser le contour.
- **Pour** : ce que fait Procreate ; voit tout (grain, gomme, translucides, effets) ; infrastructure existante
  (lecture de pixels budgétée de la loupe).
- **Contre** : lit ce qui EST RENDU — tuiles floues d'une zone froide, LOD en cours, effets et modes de fusion ;
  le grain d'un crayon fait fuir ; `extract.pixels` re-rend la scène et bloque (stall GPU) ; frontière au bord
  de l'encre → non juste au zoom (§ 2.1) ; ne voit rien hors écran.
- **Verdict** : bon prototype, mauvais produit ; sa partie saine (topologie en raster) est gardée dans H.

### 2.3 B — Booléens de chemins (Clipper2) : union des capsules, face de la graine

Union exacte des capsules de chaque trait (disque par sous-point + quad par sous-segment), complément, face qui
contient la graine, trous = îlots.
- **Pour** : topologie exacte sans résolution ; gomme, trous, îlots exprimés en géométrie ; Clipper2 est robuste
  (entiers 64 bits) et libre (Boost 1.0 ; portages WASM et TypeScript).
- **Contre** : coût — l'union de centaines de traits à sous-points polygonisés fait 10⁵-10⁶ sommets, des
  centaines de ms en WASM ; troisième dépendance ; les rayons VARIABLES ne passent pas par l'offset natif (il
  faut polygoniser chaque capsule) ; et sa précision est GASPILLÉE : la frontière doit de toute façon passer
  sous l'encre (§ 2.1), et placer une frontière à mi-largeur en géométrie exacte est un axe médian — dur.
- **Verdict** : pas pour la détection. Reste le bon outil pour DÉCOUPER un aplat existant (V2, § 4).

### 2.4 C — Arrangement planaire des lignes centrales (Live Paint d'Illustrator)

Intersecter les lignes centrales, construire les faces, colorier une face ; trous comblés par « gap detection ».
- **Pour** : la frontière tombe naturellement sur la ligne centrale, donc SOUS l'encre ; exact ; élégant.
- **Contre** : fait pour la ligne claire. Un contour repassé (trois passes quasi parallèles) donne des dizaines de
  faces-lamelles ; une jonction en T « presque » (le bout d'un trait s'arrête dans l'encre de l'autre sans
  croiser sa ligne centrale) est un trou pour lui ; intersections fragiles entre segments quasi colinéaires ;
  DCEL et balayage à écrire. Le dessin de Reda est pictural (grain, recouvrements, zigzags).
- **Verdict** : écarté pour la V1 ; un mode « ligne claire » pourrait le reprendre un jour.

### 2.5 H — Hybride : masque rastérisé DEPUIS LE DOCUMENT, frontière médiane (recommandé)

1. **Masque de barrière** : on rastérise, dans un Worker, la géométrie vectorielle de la source sur le
   rectangle de la vue (+ ¼ d'écran de marge), à une résolution telle que la demi-largeur de l'encre la plus
   fine fasse ≥ 1,5 px de masque (bornée à 4 Mpx). Chaque trait vient de `centerlineFor` (`tessellate.ts:2259`,
   la forme que l'export SVG déclare déjà « le contour de l'écran ») ; chaque aplat existant, de ses anneaux.
   Seuls les objets dont le contraste dépasse le seuil sont peints. **Ordre du peintre** : on rastérise dans
   l'ordre d'empilement ; un trait de gomme pixel remet à zéro ce qu'il couvre — sur un masque binaire, c'est
   exactement la sémantique de profondeur (une gomme n'efface que plus ancien qu'elle). *(T1, à confirmer —
   Q12 : une encre OPAQUE — `a ≥ 1` strictement — sous le seuil remet aussi à zéro ce qu'elle couvre — à l'œil,
   et pour la comparaison de pixels de Procreate, il n'y a plus de barrière sous elle ; une encre TRANSLUCIDE
   sous le seuil ne change rien. **Alpha Lock** : le masque a alors un SECOND PLAN, « encre présente » (toute
   encre du calque, sous le seuil comprise, remise à zéro par la gomme) ; une encre sous verrou suit la même
   règle que les autres, mais seulement sur son emprise ∩ l'encre présente — une esquisse claire repassée en
   noir sous verrou fait barrière, un verrou sur le papier ne pose rien. Ce plan n'est calculé que si le lot
   contient de l'encre sous verrou : sans elle, la carte est celle d'un seul plan, au bit et au temps près.)*
   Le découpage d'un trait en disques et quads est celui de `emettreContour` (`vectoriel.ts`), le producteur
   que l'export SVG et le PDF partagent déjà : le masque en est une troisième syntaxe.
2. **Zone** : flood depuis la graine avec fermeture des trous — distance à la barrière (transformée de distance
   euclidienne en deux passes, la technique de Krita reprise de MyPaint), cœur = pixels à distance > g, puis
   croissance géodésique de g dans le libre (la zone retrouve le bord de l'encre partout, sauf dans les trous où
   elle s'arrête sur une frontière nette). Touche le bord du masque → fuite. *(T1 : la fermeture est une
   LARGEUR, donc g = fermeture / 2 — plus ½ px en distance de CENTRES de pixels, un centre d'encre étant en
   moyenne à ½ px à l'intérieur du vrai bord : sans lui un trou de 2 px passait pour ouvert à fermeture 3.
   Tolérance : ±1 px de MASQUE sur la largeur réellement fermée, mesurée à l'échelle 1 et à quatre phases
   sous-pixel — fermeture 3 ferme jusqu'à 3,5 px et laisse fuir dès 4 ; fermeture 8 ferme 8 et fuit dès 8,5 ;
   un trou de fermeture + 2 fuit toujours (cas négatif du banc). Les poches restées sans zone — coins aigus
   plus fins que la fermeture — reviennent à la zone qui les borde seule.)*
3. **Frontière médiane** : deux distances, à la zone F et au reste du libre O ; un pixel d'encre revient à
   l'aplat s'il est plus près de F que de O (et à ≤ 32 px CSS de F) : la frontière tombe au milieu de l'encre ;
   un îlot entouré par F est absorbé (moins de trous, et il reste dessiné par-dessus, § 3.2).
4. **Vectorisation** : marching squares sur le champ signé `d_O − d_F` (sous-pixel), simplification à ¼ px de
   masque, conversion écran → nœud par `camera.ecranVersNoeud` en f64, stockage en f32 relatif à l'origine de
   l'aplat — la précision même des points d'un trait.

- **Pour** : topologie robuste au dessin réel (repassé, zigzag, grain) ; déterministe, INDÉPENDANT de l'état du
  rendu (zones froides, tuiles, loupes, effets) ; aucun stall GPU ; testable en Node sans navigateur ; justesse
  au zoom par construction (§ 2.1) ; multi-nœuds résolu par l'écran (chaque trait est projeté par la vue de son
  nœud) ; fermeture des trous naturelle ; coût borné par la taille du masque, pas par le document.
- **Contre** : la topologie dépend du zoom AU MOMENT DU GESTE (ce qu'on voit fermé) — voulu, mais à dire ; ne
  voit que la vue + marge en V1 ; rastériser des milliers de capsules coûte (borné par la requête spatiale et le
  détail du masque) ; une copie de la forme d'encre en rastérisation logicielle — acceptable SEULEMENT si elle
  lit `centerlineFor` et n'en refait aucune (leçon n°66).

### 2.6 Comparatif

| Critère | A pixels vue | B Clipper2 | C arrangement | **H hybride** |
|---|---|---|---|---|
| Juste à ×10⁹ plus tard | non (bord collé) | non sans axe médian | oui | **oui** |
| Dessin repassé, grain, jonctions « presque » | grain fuit | oui | mal | **oui** |
| Traits translucides, gomme par bandes | oui (vus) | oui (booléens) | gomme : non | **oui (ordre du peintre)** |
| Zone qui déborde de l'écran | non | oui | oui | V1 non, V2 masque étendu |
| Indépendant de l'état du rendu | **non** | oui | oui | **oui** |
| Coût sur l'Air 8 Go | stall + O(écran) | 100 ms-1 s | O(n log n), fragile | **≤ 150 ms en Worker** |
| Nouvelle dépendance | non | Clipper2 | non | **non** |
| Effort | S | L | L | **M** |

## 3. La recommandation

### 3.1 Ce qu'est un aplat dans le document

Un **enregistrement de `strokes[]`**, pas un tableau à part : tout ce qui est indexé par `id` et `order` — index
spatial, slots de chunk, historique (`add`, `erase`, `move`, `recolor`, `arrange`, `lock`, `group`, opérations
de calque), persistance, `.encre`, sélection — le porte sans une ligne de plus. Mais un aplat n'a ni ligne
centrale ni brosse, et **73 lignes dans 50 fonctions** lisent `StrokeRec.points` en le prenant pour un tracé
(main.ts pour l'essentiel, plus `tiles.ts`, `encre.ts` et `api/commandes/document.ts` — inventaire exact et
décision par site : `t0-verifications.md` § 3 ; des 155 `.points` du grep, les 9 d'`ajust.ts` sont les
préréglages du dégradé et 8 des 9 de `transverse.ts` des rubans, pas des traits). D'où la forme :

```ts
type StrokeRec = TraitRec | AplatRec          // union DISCRIMINÉE
interface AplatRec extends ObjetCommun {      // id, order, layerId, nd, originX/Y, drawZoom, color, alpha = 1,
  forme: 'aplat'                              // alphaLocked, locked, groupId, selTint, bbox, deleted, epoch…
  anneaux: Float32Array                       // (x, y) en px de DESSIN relatifs à l'origine, anneaux enchaînés
  debutsAnneaux: Uint32Array                  // anneau 0 = contour extérieur, suivants = trous
  peinture: Peinture                          // { genre: 'unie' } (la couleur = color) ou un dégradé, § 6.2
}
```

Le champ de géométrie porte un AUTRE NOM que `points` : le compilateur rougit alors CHACUN des ~145 sites, qui
doit dire ce qu'il fait d'un aplat (le plus souvent « l'ignorer »). C'est la garde au type de `PRESET_COMPLET`
et des témoins `Record<>` (leçons n°79-80), appliquée au plus grand mur du projet — plutôt qu'un drapeau
optionnel qu'un site oublierait en silence en dessinant le polygone comme un trait. Coût : une tranche
mécanique, neutre au bit (T2).

### 3.2 Où il se glisse dans l'empilement

Conséquence du § 2.1 : l'aplat doit être SOUS l'encre qui le borne. Trois cas :

1. **Cible sous la source** (calque de référence au-dessus) : rien à faire — l'aplat prend `order` = nouveau,
   l'empilement des calques (un rendu par calque, `layers.ts` `msaaRT`) le met sous l'encre, quel que soit le
   nœud. C'est le cas idéal, celui du flux d'encrage.
2. **Même calque** : l'aplat se glisse dans le CRÉNEAU D'ORDRE entre les gommes pixel qu'il recouvre (il doit
   être plus récent qu'elles, sinon elles le trouent) et les encres qui le bordent (il doit être plus ancien) :
   `max(ordre des gommes recouvertes) < order < min(ordre des encres touchées)`, au MILIEU d'un intervalle
   unité entre deux valeurs d'`order` consécutives du calque (x,5) : 0,5 d'écart = 3,35 quanta D24 de chaque
   côté après la transformation de viewport (`order.ts`, leçon n°42 — l'ancien « ≥ 0,15 » n'en faisait qu'UN,
   sous les 4 que la leçon exige ; T0 § 2). Mesuré sur l'atelier : les `order` d'un calque sont des entiers
   consécutifs ; un créneau `]max gommes ; min encres[` non vide contient donc autant d'intervalles unité que
   d'`order` qui séparent ses deux bornes (combien, en usage réel : non mesuré, R1) ; deux aplats qui se
   RECOUVRENT sous une même encre ne doivent pas se partager un intervalle. Le moteur-ordre a été conçu pour ces
   insertions « en retard » (cellule marquée désordonnée puis recuite, `chunkfield.ts` en-tête). Si le créneau
   est vide (une gomme plus récente qu'une encre du bord, recouvrant la zone) : l'aplat se pose en DEUX morceaux
   — le corps dans le créneau des encres, et le morceau sous l'emprise de cette gomme avec un `order` au-dessus
   d'elle et SANS extension sous l'encre à cet endroit. Même couleur, opaques : leur recouvrement est invisible.
   Les traits sous le seuil laissés dans la zone et plus récents que l'aplat restent visibles par-dessus (§ 5 R10).
3. **Cible au-dessus de la source** : l'aplat ne peut pas passer sous l'encre d'un autre calque placé dessous ;
   il s'arrête au BORD de l'encre (pas d'extension médiane), juste au zoom du geste seulement. Message unique
   la première fois : « Placez le calque de couleur sous l'encrage pour des bords justes à tout zoom. »

Nœuds : l'aplat naît dans le nœud du regard (`ndNaissance()`, `main.ts:4019`) ; ses sommets viennent de l'écran
par `ecranVersNoeud`, donc petits. **Vérifié en T0 (§ 1)** : tous les champs de nœuds d'un calque sont rendus
dans la même cible et PARTAGENT sa profondeur (remise à neuf par calque) ; l'encre OPAQUE d'un autre nœud du
même calque se tranche donc par `order` — le cas 2 exige le même CALQUE, pas le même champ. Deux réserves :
une encre TRANSLUCIDE d'un champ dessiné avant celui de l'aplat le masque au lieu de le glacer (T0 § 1.3), et
le chemin DIRECT (un calque neutre) doit être prouvé ou évité par l'exigence du composite (T0 § 1.4). Une bande
de gomme d'un nœud ne mord que ce qui est dessiné après elle (leçon n°162) : `planifierGomme` devra compter les
aplats parmi l'encre mordue pour poser ses bandes sœurs.

### 3.3 Comment il se rend

- **Chunks** : le champ reçoit sa géométrie par la fonction injectée `tessellate(s, detail)` (`chunkfield.ts:184`,
  appel `:797`). Pour un aplat : `triangulateWithHoles` de PixiJS sur ses anneaux, CALCULÉE UNE FOIS et gardée
  en cache par `id` — un polygone à segments droits n'a pas de LOD. Il doit annoncer un détail « exact » pour
  que la recuisson de LOD ne le vise jamais (leçon n°50 : un détail ignoré sur une branche fait un LOD menteur).
  Sommets : position, couleur `packColor(color, 1)`, profondeur = `order`, naissance, grain 0 — le format du
  chunk tel quel. Opaque → cellules spatiales, depth. Un aplat DÉGRADÉ ne passe pas par là (§ 6.5).
- **Tuiles** du champ lointain (`tiles.ts:586` lit `rec.points` pour ses rubans simplifiés) : une branche aplat
  qui pousse ses triangles à l'échelle de la tuile, ou un quad de bbox sous 2,5 px (le raccourci existant).
- **Zoom profond** : un aplat vu de très près a des sommets de grande magnitude (erreur f32 ≈ magnitude × 2⁻²⁴,
  `zoom-profond.md` § 1.3) ; la loupe le ré-ancre comme un trait (sommets émis moins l'ancre, en f64) et le CLIP
  au visible (§ 2.5 du même document : une correction, pas une optimisation) coupe ses anneaux au rectangle de
  la vue avant triangulation.
- **Export** : PNG et vignettes passent par le rendu, donc gratuits. SVG et PDF : un chemin à anneaux,
  `fill-rule="evenodd"` / opérateur `f*`, émis dans l'ordre d'empilement avec la même matrice `translate rotate
  scale` que les traits (`vectoriel.ts`) — il sort donc sous ses lignes comme à l'écran. Les gommes pixel
  restent non exportables en vectoriel (mur n°3 existant, avertissement du devis inchangé).

### 3.4 Sélection, transformation, gomme

- **Pioche** (tap pour sélectionner) : point dans le polygone (pair-impair sur les anneaux). **Lasso** : un aplat
  est pris ENTIER si son centroïde (ou 50 % de ses sommets) est dans le lasso ; pas de découpe partielle en V1.
- **Déplacer, transformer, Distort** : les mêmes applications affines / homographie que sur les points d'un trait,
  appliquées aux anneaux ; op `transform` existante (sa `StrokeGeom` apprend les anneaux).
- **Gomme au passage** (efface l'objet touché) : oui, par test contre le polygone. **Gomme pixel** : oui, par la
  profondeur, gratuitement. **Gomme destructive (T7)** : sur un aplat, elle GARDE toujours la bande (le chemin
  « bande conservée » existe) — la découpe d'un polygone demanderait des booléens (V2).
- **Ciseaux, cutter** : ignorent les aplats, refus annoncé (n°124). Recolorer, verrouiller, grouper, arranger,
  copier vers un calque, fusionner : tels quels (champs communs).

### 3.5 Persistance

IndexedDB et `.encre` écrivent aujourd'hui des métadonnées + un tampon `Float32` de points par trait
(`encre.ts:343`) : l'aplat écrit ses anneaux dans ce même tampon et `forme`/`debutsAnneaux` dans ses
métadonnées ; l'empreinte FNV des points les couvre sans changement. Un build antérieur prendrait les aplats
pour des traits et pourrait les réécrire tels : on INCRÉMENTE la version de format (qu'un ancien lecteur la
refuse vraiment est à vérifier en T2 — § 5 R9).

### 3.6 Le pipeline de calcul

| Moment | Fil principal | Worker |
|---|---|---|
| Appui sur la pastille | requête spatiale de la source sur vue + marge ; pour chaque objet : points bruts, brosse, transformation écran de son nœud → message (tampons transférés) | — |
| Pendant le trajet | goutte + uniforme d'étiquette, ≤ 1 ms/frame | `centerlineFor` (le MÊME module, importé), masque, distances, étiquetage des zones → carte + texture d'étiquettes |
| Relâché / maintien | rien de lourd | zone de la graine, médiane, marching squares, simplification → anneaux |
| Réglage du seuil | envoi de la valeur | re-masque partiel si le jeu de barrières change, sinon ré-étiquetage |
| Réception des anneaux | triangulation (≤ 5 ms), `addStroke`-équivalent, `history.push`, `persist.markDirty` | — |

Budgets cibles, Air 8 Go : fil principal ≤ 8,33 ms/frame au p95 pendant tout le geste ; Worker ≤ 150 ms pour la
carte sur une vue dense (5 000 traits), ≤ 60 ms pour la zone ; mémoire transitoire ≤ 64 Mo ; masque ≤ 4 Mpx.

*Mesuré en T1* (`banc:remplissage-noyau`, Node sur l'Air M2, machine partagée) :
- vue RÉELLE de l'atelier (les trois calques les plus peuplés, 5 330 à 7 347 traits dans le cadre, 4 Mpx) —
  **assertion ≤ 150 ms à chaud** : 92 à 118 ms machine calme (relevé de la garde, charge 3,8-4,4) ; 86 à
  114 ms à chaud sous charge ≥ 6 (cas alors « non joué », chiffre indicatif) ;
- vue de STRESS synthétique (5 000 traits larges, encre ~4 fois recouvrante) — **mesure DÉCLARÉE, budget NON
  TENU, dette T4** : 251 à 329 ms selon la charge (310-330 ms machine calme, relevé de la garde), dont lignes
  centrales ~50-65 et rastérisation ~110-135 ;
- plan de présence (Alpha Lock, un trait sur dix) : +42 à +53 ms sur la vue de stress quand il est calculé ;
  sans encre sous verrou, coût nul au bruit près (rapport 0,986 contre la version sans plan, rondes entrelacées) ;
- zone ≤ 26 ms ; 56 Mo comptés (60 Mo avec le plan de présence) ; masque 4,00 Mpx.

Leviers pour T4 : garder les lignes centrales (et le masque d'un calque inchangé) d'un geste à l'autre dans le
Worker, une carte grossière d'abord pour l'aperçu, et l'échelle du masque (1,17 au plafond de 4 Mpx sur une vue
de 1 440 × 900 et sa marge).

### 3.7 Écarté, et pourquoi

- **L'aplat en « trait baké »** (bandes à embout plat, le truc de `fillLayer`, `main.ts:17016`) : un trait ne
  porte pas de trou, des bandes voisines laissent des coutures (leçons n°68-69) et la découpe les déforme (n°56).
  `fillLayer` reste tel quel pour « Remplir le calque ».
- **Un tableau `aplats[]` séparé** : index, slots, historique, calques, persistance redoublés — les « deux
  constructeurs » de la leçon n°66 à l'échelle du document.
- **Clipper2 maintenant** : inutile à la détection (§ 2.3) ; à décider avec la découpe d'aplats, la gomme en
  export vectoriel (mur n°3) et le texte plein (M5) — trois chantiers, un seul arbitrage.
- **Un rendu « derrière l'encre »** (stencil par calque) au lieu de la règle d'ordre : à refaire dans chaque
  chemin de rendu (chunks, tuiles, loupe, export, vignettes) — la divergence la plus chère du projet (n°95, 137).

## 4. Plan en tranches

Chaque tranche : un commit, garde `hot-path-guard` bloquante, banc rouge sur HEAD puis vert, et le ressenti de
Reda aux tranches marquées ✋. Les oracles d'image prennent le PAPIER du document pour référence, jamais un
coin d'écran (leçon n°131), et mesurent la FORME, pas une quantité (n°133). Effort : T1 M, T2 M-L (mécanique
mais large), T3 M, T4 L, T5 S-M, T6 S, T7 M, T8 S, T9 M. Le dégradé (G0-G6, § 6.10) se branche après T3 ;
au-delà, les deux suites sont indépendantes.

- **T0 — Vérifications au code (lecture, sans banc).** Ordre de dessin et partage du depth entre champs de
  nœuds d'un même calque ; créneaux d'ordre réels sur un document de l'atelier (fréquence des découpes à ε) ;
  inventaire exact des lecteurs de `.points` ; `rowdrag` des palettes ; bancs qui cliquent `#btn-couleur` par
  un `pointerdown` seul (leçon n°155). Sortie : une page, qui peut amender ce document.
- **T1 — Le noyau de détection, pur** (`src/remplissage/` : masque, zone, médiane, vectorisation ; sans DOM ni
  Pixi). `banc:remplissage-noyau` (Node) : cercle fermé ; cercle à trou de 2 px (fermeture 0 → fuite,
  fermeture 3 → fermé) ; jonction en T « presque » ; îlot ; contour repassé trois fois ; bande de gomme qui
  ouvre le contour (→ fuite) ; trait translucide sous le seuil (→ traversé). Assertions de forme : aire à ±1 %
  de l'analytique, **frontière à [0,25 ; 0,75] de la LARGEUR locale de l'encre depuis son bord intérieur (soit à
  ρ/2 près de la ligne médiane, ρ le rayon — la tolérance du § 2.1) sur 100 % de sa longueur bordée**, fuite
  détectée. Contre-preuve : sans l'étape médiane, l'assertion de frontière tombe. Rouge : module absent.
  *(Corrigé en T0 : la première rédaction disait « [0,25 r ; 0,75 r] du bord intérieur » ; avec r le rayon, la
  médiane elle-même, à 1,0 r du bord, en sortait.)*
- **T2 — Le genre « aplat » dans le document** (union discriminée, les ~145 sites, persistance, version de
  format, `.encre`) ; aucune UI. `banc:aplat-document` : un aplat posé par le crochet de banc survit au
  rechargement au bit, à l'undo/redo, au déplacement, à la duplication/fusion/suppression de calque, à la gomme
  au passage ; **tout le corpus existant reste identique au bit** sur les documents sans aplat. Rouge : l'aplat
  est perdu au rechargement.
- **T3 — Le rendu** (triangulation en cache, chunks, tuiles, loupe + clip, vignettes, PNG). `banc:aplat-rendu` :
  un aplat à trou à ×1, ×10³, ×10⁹ et à 10⁶ dans un étage, en chunks et en tuiles : couverture à ±0,5 %, trou
  présent, zéro facette ; une gomme pixel plus récente le troue ; export PNG ≡ écran. Rouge : rien n'est rendu.
- **T4 ✋ — Le geste ColorDrop** (pastille → canvas, Worker, aperçu, relâché, règle d'ordre du § 3.2, erreurs,
  graine sur trait/aplat). `banc:colordrop` (harnais de l'atelier, gestes à cadence de main) : glisser de
  `#btn-couleur` dans une forme fermée → un aplat, UN pas d'undo ; **aucun pixel de papier entre l'aplat et son
  contour, et la largeur de la ligne intacte (±0,5 % de ses pixels), à ×1, ×100 et ×10⁴** ; un tap sur la
  pastille ouvre toujours la palette ; frame p95 ≤ 8,33 ms pendant le glisser ; fuite → rien posé + toast.
  Rouge : aucun aplat.
  *Consignes de la garde de T1 (30/09), à tenir en T4 :* le LOT se construit sur le fil principal en ≤ 8,33 ms
  (brosses dédupliquées, UN `Float32Array` de points pré-dimensionné, aucun étalement `{...}` par trait) ;
  `calculerCarte` ne se replie JAMAIS sur le fil principal (pas de Worker = pas de ColorDrop, refus annoncé) ;
  les `versVue` non finis sont filtrés avant l'envoi (`vueZoom` peut valoir `Infinity` au fond d'une chaîne
  de nœuds, et un disque infini remplirait le masque — le noyau les écarte aussi et les compte,
  `Carte.objetsNonFinis`) ; le test du NŒUD PROFOND se refait sur le lot réel de T4, composé en f64 (celui de
  T1 ne prouve que le contrat du noyau, qui ne voit que des px de vue).
- **T5 ✋ — Seuil et fermeture des trous** (maintien, barre, glissers horizontal et vertical, mémoire, plafond
  97,6 %). `banc:colordrop-seuil` : ligne grise de contraste 0,3 bloque à 20 %, se traverse à 50 % ; trou de
  3 px fuit à fermeture 0, se ferme à 4 ; valeurs relues après rechargement (leçon n°80 : écrit ET relu).
- **T6 ✋ — Continuer à remplir + SwatchDrop.** Banc : n taps = n aplats = n pas d'undo ; les trois sorties
  quittent le mode et éteignent l'indicateur ; un glisser de pastille hors du popover remplit ; le glisser de
  rangée des palettes reste vert.
- **T7 ✋ — Calque de référence** (menu, badge, persistance, undo, nom distinct de l'image de référence) +
  ColorDrop qui lit la référence (cas 1 et 3 du § 3.2). Banc : lignes sur la référence, couleur sur le calque
  dessous : frontière cachée de ×1 à ×10⁴ ; référence masquée toujours prise (selon Q6).
- **T8 — Export SVG/PDF des aplats** (+ devis). Banc : un aplat à trou, SVG rastérisé par Chrome ≡ PNG à la
  tolérance du banc d'export existant ; l'aplat sort SOUS ses lignes.
- **T9 — Profondeur et étendue** : masque étendu hors écran (voisins rendus au même pas, budget 4 × la vue) pour
  distinguer « ouverte » de « plus grande que l'écran » ; zones à cheval sur deux étages ; banc à ×10⁹ et au
  passage d'étage.
- **Après (V2, un seul arbitrage Clipper2)** : découpe partielle d'un aplat (lasso, ciseaux, gomme
  destructive) ; « Remplir la sélection » (un lasso → un aplat : presque gratuit après T2-T3) ; ColorDrop au
  survol du stylet (si Chrome/macOS remonte le survol Wacom — leçon n°81) ; Recolor à curseur de bavure.

## 5. Risques et questions à trancher

### Risques

- **R1 — Créneau d'ordre** (même calque) — **OUVERT**. La règle du § 3.2 dépend de la densité réelle des `order`.
  **Mesuré en T0 (§ 2)** : les découpes ne consomment aucun créneau (les morceaux partagent l'`order` du
  parent), et les `order` d'un calque de l'atelier sont des entiers consécutifs (0 fraction sur 24 596 traits,
  dont 37 gommes — document peint par automate, peu représentatif). **Non mesuré** : la fréquence du créneau
  VIDE, qui survient quand une gomme recouvrant la zone est PLUS RÉCENTE qu'une encre du bord — le flux banal
  « encrer, nettoyer un débord dans la zone, remplir » la produit ; la parade des deux morceaux pourrait donc être
  courante. À mesurer en T4 par la GÉOMÉTRIE (gomme ∩ zone, et son `order` face aux encres du bord). Second
  risque : l'écart de profondeur exige le MILIEU d'un intervalle unité (§ 3.2), donc deux aplats qui se
  recouvrent sous une même encre (§ 1.8, sous-zone d'un aplat) ne peuvent pas partager un intervalle —
  politique d'attribution à écrire en T4.
- **R2 — Les ~145 lecteurs de `.points`**. La garde au type les rend visibles, pas corrects : chaque site
  (pioche, accrochage, QuickShape, découpe transverse, gomme destructive, simplification, jointure, texte,
  ajustements « Peindre ») doit décider. Tranche longue, à garder très mécanique.
- **R3 — Deux constructeurs de forme d'encre**. Le Worker doit importer `centerlineFor` (même module, même
  version), jamais une copie ; ses divergences connues avec l'écran (bouts coupés rendus ronds, embout plat,
  grain) sont petites et restent sous la tolérance médiane — à mesurer en T1, pas à supposer.
- **R4 — Coût et mémoire sur document dense** (24 000 traits, 19 calques, cas A30). Seule la source sur la vue
  est rastérisée ; masque + deux champs de distance + étiquettes ≈ 16 octets/px, soit 64 Mo transitoires à
  4 Mpx. Au-delà du budget : refus annoncé (« trop dense : zoomez »), jamais un gel.
- **R5 — Encre translucide en bordure** : l'aplat passe sous la moitié de la ligne, glacée sur l'aplat d'un côté
  et sur le papier de l'autre — physiquement juste, mais la ligne paraît bicolore (Q9).
- **R6 — Pastille ouverte au relâché** : nécessaire au glisser ; ~100 ms de plus à l'ouverture de la palette, et
  un contrat d'entrée que des bancs supposent peut-être (leçon n°155).
- **R7 — Lignes très fines** : sous ~1,5 px de masque de demi-largeur au moment du geste, la frontière peut
  pointer au zoom. *(Corrigé en T1 : la résolution adaptative ne couvre PAS « jusqu'à ~1 px écran ». Sur une vue
  de 1 440 × 900 et sa marge, le plafond de 4 Mpx borne l'échelle à 1,17 px de masque par px CSS : le domaine
  garanti est une encre d'au moins ~2,56 px CSS de LARGE (1,5 / 1,17 de demi-largeur) au zoom du geste ; en
  dessous, la garantie est annoncée comme telle.)* Et la topologie dépend du zoom du GESTE (une fente invisible y est fermée) — voulu : « on remplit
  ce qu'on voit fermé » ; le résultat, lui, ne dépend plus du zoom.
- **R8 — Zoom profond** : aplats immenses vus de près (loupe + clip), zones à cheval sur deux étages (refus V1).
- **R9 — Compatibilité des documents** : version de format incrémentée, un build antérieur refuse au lieu de
  corrompre.
- **R10 — Divergences assumées avec Procreate** : seuil par TRAIT et non par pixel (un crayon à grain fait
  barrière pleine, Procreate fuirait par le grain) ; traits sous le seuil laissés dans la zone couverts s'ils
  sont plus anciens que l'aplat, visibles s'ils sont plus récents (Procreate les remplace).

### Questions à trancher (Reda / lead)

- **Q1** — Même calque : l'aplat glissé SOUS l'encre par l'ordre (recommandé, parité Procreate « un calque ») ou
  création automatique d'un calque « Aplats » sous le calque courant (plus simple, mais l'app modifie la pile
  sans qu'on le demande) ?
- **Q2** — Accepter que la pastille ouvre la palette au RELÂCHÉ (condition du glisser) ?
- **Q3** — Glisser VERTICAL pendant le maintien = « Fermer les trous » (dépassement de Procreate), ou seulement
  une préférence ?
- **Q4** — Seuil par défaut (40 % proposé), plafond 97,6 % de Procreate, et métrique (écart max par canal ou Lab) ?
- **Q5** — SwatchDrop change-t-il la couleur active ? (proposé : non, mais il nourrit l'History)
- **Q6** — Un calque de référence MASQUÉ fait-il encore barrière ? (proposé : oui, badge visible)
- **Q7** — Lâcher sur un trait = le recolorer ; lâcher sur un aplat de même zone = le recolorer : d'accord ?
- **Q8** — V1 : une zone plus grande que l'écran est traitée comme une fuite (« dézoomez »), le masque étendu
  venant en T9 — acceptable pour la première livraison ?
- **Q9** — Ligne translucide en bordure : bicolore accepté (R5), ou l'aplat s'arrête au bord des lignes
  translucides (juste au zoom du geste seulement) ?
- **Q10** — Aplats toujours opaques, l'opacité se réglant au calque (conforme aux « aplats opaques + opacité de
  calque ») ?
- **Q11** — Clipper2 (Boost 1.0, WASM) : à instruire comme UN arbitrage couvrant la découpe d'aplats, la gomme en
  export vectoriel et le texte plein — pas avant la fin de T8.
- **Q12** (T1) — Une encre OPAQUE sous le seuil posée PAR-DESSUS une ligne (du blanc qui « corrige » un contour)
  ouvre-t-elle le contour ? Proposé et codé en T1 : oui — c'est ce que l'œil voit et ce que ferait la comparaison
  de pixels. L'autre lecture (seule l'encre au-dessus du seuil compte, § 2.5 d'origine) remplirait une zone
  visiblement ouverte. « Opaque » veut dire **a ≥ 1 strictement** : un blanc à 95 % sur une ligne noire laisse
  voir la ligne, donc ne l'ouvre pas. **Et le plan « encre présente » de l'Alpha Lock est BINAIRE** (garde du
  30/09) : une esquisse TRANSLUCIDE (a = 0,3) repassée en noir sous verrou donne « fermé », alors que le blend
  rend un noir à α 0,3 (contraste ≈ 0,26 < 0,4) — sur-fermeture, le sens prudent (pas de fuite) ; remède
  possible : garder l'alpha dans le plan et comparer a_verrou · α_présence · écart au seuil.

## 6. L'outil dégradé

### 6.1 La demande, et ce que Procreate n'a pas

Reda (30/09) : dégradé **linéaire, radial, angulaire** ; arrêts de **couleur ET d'opacité** ; **poignées**
éditables sur le canvas ; posé dans le calque actif, dans une **sélection**, sous **Alpha Lock** (seulement sur
l'encre existante), dans un **masque de calque** (fondus) ; avec **mode de fusion** ; vectoriel, net à tout zoom,
**éditable après coup**, exporté en PDF/SVG comme un **vrai dégradé**. Procreate n'a PAS d'outil dégradé (seulement
la Gradient Map des ajustements, `comparatif-…/4-…md` § 3) : « à la Procreate » veut donc dire ses IDIOMES — une
barre d'options en haut comme Ajustements et Transformer, la bande à points de couleur de la Gradient Map (déjà
construite : `ajust.ts:714` `DEGRADE_MAX = 12`, `:730` huit préréglages, `:819` `construireLutDegrade`), un
disque-poignée sur le canvas comme le foyer du flou de perspective.

Le principe : **un dégradé est la PEINTURE d'un aplat** — la zone dit OÙ, la peinture dit QUOI. Tout ce que le
§ 3 donne à l'aplat (empilement, sélection, transformation, gomme, persistance, export) vaut tel quel ; cette
section ne décrit que ce que la peinture ajoute.

### 6.2 La peinture

```ts
type Peinture =
  | { genre: 'unie' }                                      // la couleur = rec.color
  | { genre: 'degrade'
      forme: 'lineaire' | 'radial' | 'angulaire'
      ax: number; ay: number; bx: number; by: number        // px de DESSIN, repère local de l'aplat
      couleurs: { t: number; hex: string }[]                // 2 à 12 arrêts, t ∈ [0, 1] le long de A→B
      opacites: { t: number; a: number }[]                  // 1 à 12 arrêts (un seul à 1 = dégradé opaque)
      etendue: 'prolonger' | 'repeter' | 'miroir'
      fusion: 'normal' | 'produit' | 'ecran' | 'addition' } // § 6.6
```

- Linéaire : t = projection sur A→B (0 en A, 1 en B). Radial : centre A, t = distance / |AB|. Angulaire :
  centre A, t = angle depuis la direction A→B / 360°.
- Deux pistes d'arrêts, couleur et opacité (comme Photoshop — la demande dit « couleur ET opacité »).
  Interpolation linéaire en sRGB, couleur et opacité SÉPARÉMENT (non prémultipliée) : la règle de SVG et de PDF,
  donc l'export montre la même image (§ 6.8). La fonction t → (r, g, b, a) n'existe qu'en UN exemplaire
  (`peinture.ts`), lue par le LUT du rendu, l'aperçu de la barre et les deux exports (leçon n°66).
- `rec.color` reste renseignée (premier arrêt) : c'est la couleur de REPLI des chemins qui ne savent qu'une
  couleur (vignette, History). Un dégradé est opaque si toutes ses opacités valent 1 et sa fusion est normale ;
  sinon il est translucide.

### 6.3 Le geste et l'interface

| Étape | Main | App |
|---|---|---|
| 1 | Outil Dégradé (touche G, bouton de la barre haute — D1) | La BARRE s'ouvre en haut : Linéaire · Radial · Angulaire │ Prolonger · Répéter · Miroir │ Inverser │ Fusion │ Couleurs │ Annuler · Terminé. À sa gauche, la CIBLE en clair (« Dans la sélection », « Sur l'encre (Alpha Lock) », « Dans l'aplat », « Sur la vue ») |
| 2 | Appui + glisser sur le canvas | A = l'appui, B suit la pointe ; le dégradé apparaît EN DIRECT dans la cible ; ⇧ contraint l'angle par pas de 15° |
| 3 | Relâché | ÉDITION : poignées A et B (disques de 22 px, liseré contrasté), ligne A→B, arrêts d'opacité au-dessus de la ligne, de couleur en dessous ; radial : cercle de rayon \|AB\| ; angulaire : cercle + rayon de départ |
| 4 | Glisser une poignée ou un arrêt | la peinture suit à chaque frame (des uniformes, aucune retriangulation) ; tap sur la ligne = nouvel arrêt ; glisser un arrêt loin de la ligne = le retirer (le geste de la Gradient Map) ; tap sur un arrêt de couleur = il suit la couleur courante de la palette |
| 5 | « Couleurs » | la BANDE en bas : l'éditeur de la Gradient Map à deux pistes + ses 8 préréglages ; défaut : primaire → secondaire (`palette.ts:976-983`), opacité 100 % |
| 6 | Terminé (bouton, Entrée, autre outil) | l'aplat entre au champ ; UN pas d'undo |
| — | Annuler (bouton, Échap) | l'aplat en attente disparaît, rien dans l'historique |
| — | Appui hors des poignées pendant l'édition | termine ce dégradé et en commence un autre (D2) |

**Ré-éditer** : sélectionner un aplat → « Modifier la peinture » dans la barre de sélection → retour à l'étape
3 ; bascule uni ↔ dégradé. UN pas d'undo par séance (op `peinture`, avant/après). Règle UX : l'édition a son
indicateur (barre + poignées) et deux sorties (Terminé, Annuler).

### 6.4 La cible : où se pose le dégradé

Par priorité, annoncée dans la barre et changeable d'un tap :

1. **Sélection à frontière** (lasso, polygonal, rectangle, ellipse — `selLassoWorld`, `main.ts:3143`) → zone = la
   frontière. Le Feather n'adoucit pas le bord de l'aplat : c'est la divergence déjà écrite du Feather
   vectoriel (`main.ts:2601`, un halo de rendu, pas une appartenance). Une sélection d'OBJETS sans frontière
   (tap, Automatique) n'a pas de zone : « Entourez la zone à remplir » (D3).
2. **Alpha Lock sur le calque** → ne teinter que l'encre existante. Deux façons en vectoriel :
   (a) DÉCOUPER l'aplat par l'empreinte de l'encre du calque — l'union de toutes ses capsules, c'est-à-dire
   Clipper2 et le coût de l'option B (§ 2.3), une géométrie figée au geste, juste à la précision de la découpe ;
   (b) le MÉLANGE Alpha Lock DÉJÀ en place : l'aplat `alphaLocked` couvre l'emprise de l'encre du calque et ne se
   dépose que là où le calque a de l'alpha (`DST_ALPHA, 1−αs`, le chemin des traits sous verrou alpha, qui
   passent par le flux ordonné, `chunkfield.ts:299` ; l'emprise, celle de `fillLayer`, `main.ts:17016`).
   **Retenu : (b).** C'est l'encre elle-même qui découpe, à sa propre résolution, donc exact au pixel à TOUT zoom,
   sans une ligne de géométrie. Conséquence à dire à Reda : la teinte est VIVANTE — une encre plus ancienne
   glissée ensuite sous l'aplat est teintée, une encre plus récente ne l'est pas (profondeur), une encre gommée
   cesse de l'être. Procreate, lui, cuit la teinte dans les pixels.
3. **Appui sur un aplat du calque** → sa PEINTURE devient le dégradé, la zone ne change pas : ColorDrop puis
   dégradé, le cas « colorier une forme en dégradé ».
4. **Tout le calque** (sans sélection, sans Alpha Lock) → un calque de canvas infini n'a pas de bord : zone =
   la vue au moment du geste (le « canvas du moment », la règle de `fillLayer`), agrandissable ensuite par la
   transformation ; un aplat « illimité » couvrant tout le plan est la question D7.
5. **Masque de calque actif** → § 6.9.

### 6.5 Le rendu, net à tout zoom

- **Exact au pixel, pas en bandes.** Un linéaire serait exact en couleurs par sommet (zone découpée aux arrêts),
  pas le radial ni l'angulaire : des bandes montreraient leurs facettes au zoom (leçon n°5). Chaque sommet porte
  donc ses coordonnées de dégradé (u, v) — sa position dans le repère (A, A→B), AFFINE en la position, donc
  interpolée EXACTEMENT par le GPU — et le shader calcule t par pixel (u, √(u² + v²) ou atan2(v, u) / 2π), applique
  l'étendue (borner, `fract`, miroir) et lit un LUT.
- **LUT** : un atlas RGBA8 de 1 024 × N, une rangée par dégradé vivant (interpolée par `peinture.ts` PUIS
  prémultipliée), filtrage linéaire ; trame ordonnée 4 × 4 contre les bandes de 8 bits (la matrice de Bayer est
  déjà dans le shader des chunks, `chunks.ts` ~96, pour le fondu de naissance).
- **Des chunks de PEINTURE, pas les chunks d'encre.** Le sommet d'encre est compté au plus juste (`chunks.ts`
  en-tête) et n'a pas la place de (u, v, rangée) ; l'élargir coûterait de la mémoire à tout le document. Un
  second type de chunk (position, profondeur = `order`, u, v, rangée, naissance) avec son shader, dans le MÊME
  champ et la MÊME profondeur : opaque → cellules spatiales ; translucide, sous Alpha Lock ou avec une fusion →
  flux ordonné. **Le shader des traits ne change pas d'une instruction** : le chemin pointeur→pixel est intact.
- **Le flux ordonné** range aujourd'hui des traits aux `order` CONTIGUS dans un même chunk ; un dégradé
  translucide doit y couper la contiguïté (chunk de traits, lui, chunk de traits). C'est une retouche du moteur de
  l'ordre — le terrain des leçons n°40-42 — donc une tranche à elle seule (G1b).
- **En édition**, l'aplat vit sur un mesh individuel dont A et B sont des uniformes (la discipline de `dragging` :
  aucun fondu de naissance à son retour dans le champ, leçon n°47).
- **Zoom profond** : (u, v) recalculés en f64 aux sommets clippés par la loupe, puis f32 ; à ×10⁹ la rampe est
  localement plate et le rendu presque uni EST la vérité ; le centre d'un angulaire reste net (coordonnées
  relatives). `repeter` à t immense (dézoom extrême) perd des bits dans `fract` : repli sur la couleur moyenne
  dès qu'une période tombe sous le pixel.
- **Tuiles** : couleurs par sommet échantillonnées dans la rampe (l'aplat y est petit) — approximation assumée de
  la base raster, remplacée par le chunk dès qu'il est monté.

### 6.6 Modes de fusion

Les 26 modes existent au niveau du CALQUE (`layers.ts`, en passes). Par OBJET, seuls ceux que le mélange GPU
exprime sans relire la destination se font dans le flux ordonné — tous exacts en alpha prémultiplié :
**Normal** ; **Écran** (`ONE, ONE_MINUS_SRC_COLOR`) ; **Addition** (`ONE, ONE`) ; **Produit** en DEUX passes
(`DST_COLOR, ONE_MINUS_SRC_ALPHA` en gardant l'alpha, puis `ONE_MINUS_DST_ALPHA, ONE` qui ajoute la part posée
sur le transparent : Cs·Cd + Cd(1−αs) + Cs(1−αd), la formule complète ; la profondeur ne s'écrit qu'à la
seconde passe). Pour les 22 autres, « Fusion → sur un
nouveau calque de dégradé » crée en un tap un calque juste au-dessus, dans ce mode, avec le dégradé dedans (D4).
Pas de passe « relire la destination » par objet : elle serait à refaire dans chaque chemin de rendu.

### 6.7 Sélection, transformation, gomme, persistance

Le § 3.4-3.5, plus : déplacer ou transformer transporte A et B avec la zone (même affine), le dégradé suit
l'objet ; sous Distort (homographie) A et B sont transportés mais la rampe reste affine — divergence à écrire.
Recolorer une sélection qui contient un dégradé le rend uni (un pas, réversible) ; les ajustements de calque
(shaders) s'appliquent par-dessus sans le savoir. Gomme pixel : par la profondeur ; gomme destructive : bande
gardée. Persistance : `peinture` dans les métadonnées (quelques centaines d'octets), `.encre` idem ; nouvelle op
`peinture` dans l'union `HistoryOp` (témoin au type, leçon n°79).

### 6.8 Export : de vrais dégradés

| Forme | SVG | PDF |
|---|---|---|
| Linéaire | `<linearGradient gradientUnits="userSpaceOnUse">`, `spreadMethod` pad / repeat / reflect | shading de type 2 (axial) ; répéter / miroir par une fonction de type 4 sur le domaine |
| Radial | `<radialGradient>`, idem | shading de type 3 |
| Angulaire | SVG n'a PAS de dégradé conique : N secteurs portant chacun un linéaire (N tel que l'écart ≤ 1/255), annoncé au devis | shading de type 1 (fonction) + fonction PostScript de type 4 (`atan` existe) : EXACT |
| Opacité | `stop-opacity` | masque doux (SMask) de luminosité portant la rampe d'opacité |

Arrêts exportés = UNION des positions des deux pistes (entre deux positions consécutives, couleur et opacité
sont toutes deux linéaires : la représentation est exacte). Même matrice `translate rotate scale` que les traits
(`vectoriel.ts`) ; la zone, chemin `evenodd`, sert de découpe. Le devis (`InventaireVectoriel`) apprend à compter
les dégradés, les coniques approchés en SVG et les fusions par objet que le format n'a pas.

### 6.9 Dans un masque de calque (fondus)

Il n'existe aujourd'hui que le masque des EFFETS (`layers.ts:144` `fxMasque` : des traits BINAIRES rastérisés sur
une ardoise à l'échelle de la vue) ; le masque de calque en niveaux de gris manque (comparatif § 1, Calques ;
chantier P5 de `atelier/feuille-de-route-finalisation.md`), et le fondu en dépend. Proposition pour ce chantier-là, pour que le dégradé y entre sans code neuf : **un masque de
calque est un calque-masque attaché** — des objets du document (traits, aplats) peints en gris, dont la
luminance, rendue à l'échelle de la vue comme l'ardoise, multiplie l'alpha du calque. Un fondu = un aplat dégradé
blanc → noir dans ce calque-masque : même peinture, même rendu, même persistance. La cible 5 du § 6.4 s'allume
quand le masque est actif (« Dans le masque ») ; les couleurs y sont ramenées à leur luminance, et la barre le dit.

### 6.10 Tranches (après T3 : la zone et son rendu existent)

- **G0 — La peinture dans le document** : type, `peinture.ts`, métadonnées, op `peinture`, recolorer. Banc :
  aller-retour disque au bit ; `peinture.ts` contre une référence f64 écrite à part (sabotage joué : interpoler en
  prémultiplié doit le rougir).
- **G1a — Rendu opaque** (chunk de peinture, LUT, trois formes, trois étendues, trame, loupe + clip, tuiles).
  `banc:degrade-rendu` : export PNG contre le dégradé ANALYTIQUE calculé en f64 pixel par pixel, écart ≤ 2/255
  hors trame, à ×1, ×10³, ×10⁹ ; centre d'un angulaire à ×10⁹ ; une gomme pixel le troue ; **rendu des traits
  identique au bit** (shader d'encre intact). Rouge : rien n'est rendu.
- **G1b — Translucide, Alpha Lock et fusion par objet dans le flux ordonné.** Banc : un dégradé translucide entre
  deux surligneurs se superpose selon `order` (les cas des leçons n°40-42 rejoués) ; sous Alpha Lock, zéro pixel
  hors de l'encre ; Écran, Addition et Produit (sur fond opaque ET sur transparent) contre leurs formules.
- **G2 ✋ — L'outil** (nouveau membre de `ToolKind`, sites comptés par le compilateur ; barre ; poignées ; geste
  A→B ; cibles 1-4). Banc (harnais de l'atelier) : A et B à ±0,5 px de la pointe ; Échap = aucune trace ;
  Terminé = un pas ; frame p95 ≤ 8,33 ms en glissant une poignée.
- **G3 ✋ — Arrêts** : deux pistes sur la ligne et dans la bande (éditeur de la Gradient Map réutilisé), 12 au
  plus, préréglages, primaire → secondaire. Banc : plafond annoncé ; arrêt retiré ; une opacité 0 au milieu
  laisse voir le fond exactement là où l'analytique le dit.
- **G4 ✋ — Ré-édition** (Modifier la peinture, uni ↔ dégradé, ColorDrop puis dégradé) et transport par
  déplacer / transformer. Banc : un pas par séance ; A et B suivent une rotation de 30° au dixième de px.
- **G5 — Export SVG/PDF** (§ 6.8). Banc : SVG et PDF rastérisés ≡ PNG à la tolérance du banc d'export existant ;
  conique PDF exact, conique SVG sous l'écart annoncé.
- **G6 — Dans le masque**, après le masque de calque du chantier P5 (§ 6.9). Banc : un fondu linéaire dans le masque
  donne une rampe d'alpha du calque conforme à l'analytique.

Effort : G0 S, G1a M, G1b M-L (moteur de l'ordre), G2 M, G3 M, G4 S-M, G5 M, G6 S une fois le masque fait.

### 6.11 Risques et décisions propres au dégradé

- **R-D1 — Flux ordonné** (G1b) : il touche le moteur de l'ordre, la zone la plus chère du projet. Un dégradé
  opaque en fusion normale n'y va pas ; tout le reste, si.
- **R-D2 — Atlas de LUT** : capacité, libération à l'effacement, rangée resalie à chaque édition ; un débordement
  ne doit JAMAIS rendre la rampe d'un autre (repli compté sur la couleur unie).
- **R-D3 — Écart écran / export** : interpolation non prémultipliée partout ; si un lecteur SVG interpole en
  prémultiplié, les transitions vers l'opacité 0 différeront — le banc G5 le dira.
- **R-D4 — Cible « Alpha Lock »** : elle reprend la dette de nœud de `fillLayer` (décor de RACINE) ; à calculer
  dans le nœud du regard.
- **D1** — Où vit l'outil : bouton de la barre haute à côté de Sélection / Transformer, et touche G ?
- **D2** — Appui hors des poignées pendant l'édition : terminer et recommencer (proposé), ou déplacer le tout ?
- **D3** — Sélection d'objets sans frontière : refus « entourez la zone » (proposé) ou enveloppe des objets ?
- **D4** — Fusion : quatre modes par objet + « nouveau calque de dégradé » pour les 22 autres (proposé) ?
- **D5** — Arrêts par défaut : primaire → secondaire (proposé) ou couleur → transparent ?
- **D6** — Interpolation : sRGB (fidèle à SVG/PDF, proposé) ou perceptuelle (OKLab, plus belle, export approché) ?
- **D7** — Sans sélection : zone = la vue (proposé, comme `fillLayer`) ou aplat « illimité » couvrant tout le
  plan (plus proche de Procreate, mais un objet sans emprise pour l'index, l'export et les repères) ?

Sources web : [Krita — Fill Tool](https://docs.krita.org/en/reference_manual/tools/fill.html) (Close Gap, « Stop growing at the darkest pixel ») ;
[Krita — MR 2050](https://invent.kde.org/graphics/krita/-/merge_requests/2050) (carte de distance de MyPaint) ; [Illustrator — Live Paint, trous](https://helpx.adobe.com/illustrator/desktop/paint-and-fill/learn-painting-basics/find-and-close-gaps-in-live-paint-groups.html) ;
[Clipper2 — licence](http://www.angusj.com/clipper2/Docs/License.htm), [clipper2-wasm](https://www.npmjs.com/package/clipper2-wasm), [clipper2-ts](https://github.com/IRobot1/clipper2-ts).
