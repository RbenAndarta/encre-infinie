# Tests manuels différés — vague 9 (Adjustments)

> Même régime que les vagues 4→8 (décision Reda 2026-07-29, marathon) :
> aucun arrêt de tranche pour test manuel. CHAQUE tranche committée ajoute
> ici sa section de tests ressentis. Le gate GLOBAL final couvre 4 → N ;
> rien ne merge sur `main` sans le « c'est bon » de Reda.
>
> Branche : `vague9-adjustments`, chaînée sur `vague8-texte`.
> Plan et chiffres : `docs/vague9-tranches.md`.

<!-- Chaque tranche ajoute : ## Tranche N — <nom> ; puis une liste numérotée
     de gestes à faire et de ce qui doit être ressenti/vu. -->

## Ce que cette vague change pour toi, en une phrase

Le bouton **Ajustements** (`index.html:1708`, `disabled` depuis le premier
jour) s'ouvre : un calque peut être reteinté, rééquilibré, recourbé, flouté,
bruité — en **aperçu** d'abord, avec un **Appliquer** et une sortie honnêtes.

## LE NEUTRE D'ABORD (à faire avant toute section)

Cette vague ajoute un menu et des passes de rendu. Elle ne doit toucher ni au
trait, ni à la caméra, ni au composite quand **aucun ajustement n'est actif**.

1. Sans jamais ouvrir le menu Ajustements, dessine 2 minutes. Trait, pression,
   zoom, undo, calques, blend modes : **RIEN** ne doit avoir bougé depuis la
   vague 8. Si le simple fait que la vague existe change le ressenti du trait,
   c'est un échec, pas un détail.
2. Ouvre le menu, **ne touche à rien**, ressors. Le document doit être
   intact — et l'annulation (⌘Z) ne doit avoir **rien** à annuler.
3. Mets un curseur à une valeur, puis **ramène-le à 0** et applique. Les
   couleurs doivent être identiques au bit (leçon n°76 : un neutre est un
   court-circuit, pas un passage par la machinerie réglée à zéro).
4. Recharge la page : ton document est là, la caméra est là, aucun calque n'a
   pris un ajustement fantôme.
5. **Point à cheval** (protocole gate-etape) : un trait à cheval sur la
   frontière de deux cellules de chunk, zoom ×6 dessus, ajuste, annule — la
   jonction doit être identique au pixel à ce qu'elle était avant.

## Les ARBITRAGES de la vague (dire oui / non / plus tard suffit)

Six décisions prises en autonomie au cadrage. Détail et chiffres :
`docs/vague9-tranches.md` §4. Elles sont **appliquées**, tu les juges à l'usage.

1. **Deux physiques dans le même menu** (l'arbitrage-mère). Les 4 outils de
   couleur (HSB, Color Balance, Curves, Gradient Map) **réécrivent la couleur
   de tes traits** : ils restent nets à ×10 000, leur annulation est exacte,
   l'export les sortira justes. Les effets (flous, bruit, Bloom, Glitch,
   Halftone, aberration) sont **rendus à une échelle donnée** : un flou ne se
   re-tessellise pas, aucun logiciel ne sait faire ça. **À juger** : est-ce que
   la séparation se comprend à l'usage, ou est-ce que ça se ressent comme un
   bug ?
2. **Les surligneurs croisés donneront un résultat légèrement différent de
   Procreate.** Chez eux la courbe agit sur le pixel composé, chez nous sur
   chaque encre avant fusion. Sur de l'opaque : identique. L'écart sera
   **mesuré et montré en image** à la tranche 1. **À juger sur cette image.**
3. **Rien ne s'engage en silence.** Sortir sans « Appliquer » = annuler, et le
   bandeau le dit avant. Procreate, lui, engage au second tap sur l'icône. On
   s'en écarte exprès. **À juger** : est-ce que ça te gêne d'avoir à confirmer ?
4. **L'ajustement porte sur le calque ACTIF seul**, et quand il ne trouve rien
   il le dit (leçon n°69 — la portée muette du cutter).
5. **L'aperçu ne touche ni les tuiles ni la sauvegarde.** Tu dois pouvoir
   promener un curseur pendant une minute sans que rien ne soit écrit.
6. **Clone est hors vague** ; **Liquify est un chantier scopé** (4 tranches,
   dont la première est un pari) — il n'est pas promis dans cette vague.

## Les DEUX pièges que ce cadrage te demande de chercher exprès

Ils sont nommés à l'avance parce qu'ils ne se voient sur aucun banc.

- **Le flou qui disparaît quand tu dézoomes.** En vue lointaine, ce sont les
  tuiles qui affichent, pas les calques — un filtre posé sur le calque n'y est
  pas. Geste : floute une zone, dézoome à fond, rezoome. Le flou doit être là
  aux deux bouts. (`vague9-tranches.md` §3, mur n°2 — c'est la forme exacte de
  la leçon n°31.)
- **Le grain du flou à fort zoom.** Zoome dans une zone floutée jusqu'à voir la
  résolution à laquelle le flou a été calculé. Ça arrivera — la question n'est
  pas *si*, mais *à quel zoom*, et si ce zoom est assez loin pour que tu ne
  l'atteignes jamais en travaillant. (§3, mur n°3.)

## Réserves connues à l'entrée de la vague

- Shadows / Midtones / Highlights (Color Balance) se décident sur la luminance
  du **trait**, pas du pixel : un trait sombre est traité comme un tout.
- L'histogramme des Curves décrit **le document**, pas la vue : il ne bougera
  pas quand tu déplaces la caméra. C'est voulu (sur un canvas infini, un
  histogramme qui dépend du cadrage ne veut rien dire).
- Le mode **Pencil** (peindre l'effet localement) est la tranche 9, donc la
  plus exposée à l'arrêt du marathon.

<!-- Sections de tranche ajoutées au fil des commits. -->

## Tranche 9.1 — La coquille non destructive + HSB

**Ce qui est livré** : le bouton **Ajustements** (la baguette de la barre du
haut) s'allume. Il ouvre un menu en **deux moitiés** — les corrections
(vectorielles) en haut, les effets (raster) en bas, chacune disant ce qu'elle
est, et chaque entrée non livrée grisée **avec le numéro de sa tranche**. La
seule entrée vivante, **Teinte / saturation / luminosité**, fait entrer dans un
**mode nommé** : une barre apparaît sous la barre d'outils avec le nom de
l'effet, la **portée** (le calque et son nombre de traits), trois onglets de
canal, un rail de valeur, la lecture en direct, et quatre actions — **Aperçu**
(à maintenir : il remontre l'avant), **Réinitialiser**, **Appliquer**,
**Annuler**. Le réglage se fait en **glissant horizontalement sur le canvas**.
Tant que le mode est ouvert, **un posé règle, il ne dessine pas**.

### Les gestes à jouer

1. **Le neutre, d'abord.** Sans jamais ouvrir le menu, dessine deux minutes :
   départ lent, pression, zoom, gomme, calques, ⌘Z. Rien ne doit avoir changé
   depuis la vague 8.
2. **Ouvre le menu, ne touche à rien, ressors** (Échap, ou le bouton une
   seconde fois). Le document est intact et **⌘Z n'a rien à annuler**.
3. **Ouvre « Teinte, saturation, luminosité »** sur un calque qui a de l'encre.
   Lis la barre : elle doit nommer **ton** calque et **compter tes traits**.
   Glisse lentement vers la droite : la teinte tourne **sous ta pointe**. Le
   bouton de la barre du haut reste **allumé** tout du long.
4. **Change de canal** (Saturation), glisse **à fond à gauche** : ton dessin doit
   devenir **gris**, pas blanc. Puis **Luminosité à fond à droite** : il doit
   s'éclaircir vers le blanc — y compris tes encres les plus vives. Ces deux
   points sont ceux que la première écriture ratait (voir les mesures).
5. **Maintiens « Aperçu »** : les couleurs d'avant reviennent tant que tu tiens,
   et ton réglage revient au relâché.
6. **Échap** (ou « Annuler ») : les couleurs reviennent exactement. Refais-le en
   ayant **zoomé et dézoomé** entre-temps : elles doivent revenir pareil.
7. **Ramène les trois canaux à 0** (« Réinitialiser ») puis **Appliquer** : la
   barre doit dire que **rien n'a été appliqué**, et ⌘Z ne doit rien avoir à
   annuler.
8. **Un vrai réglage puis Appliquer** : la barre annonce le nombre de traits
   recolorés. **⌘Z** rend les couleurs d'avant, **⇧⌘Z** les remet — au pixel.
9. **Pendant que le mode est ouvert, essaie ⌘Z** : il doit **refuser en le
   disant**. Essaie de dessiner : le posé règle.
10. **Le calque qui refuse.** Verrouille le calque actif (cadenas) et ouvre
    l'ajustement : il doit refuser **en nommant le calque**. Idem sur un calque
    masqué, et sur un calque vide.
11. **Un trait verrouillé au milieu d'un calque** : ajuste, applique — le trait
    verrouillé **garde sa couleur**, et la barre le disait (« n verrouillés
    ignorés ») avant que tu appliques.
12. **Recharge la page** après un « Annuler » : tes couleurs d'origine sont là.
    Recharge après un « Appliquer » : les nouvelles sont là.
13. **Point à cheval** : un trait sur la frontière de deux cellules de chunk,
    zoom ×6 dessus, ajuste, annule — la jonction doit être identique au pixel.
14. **Dézoome à fond pendant un aperçu** (avant d'appliquer) : les **tuiles du
    champ lointain montrent encore les anciennes couleurs**. C'est voulu et
    chiffré ci-dessous — dis-moi si ça se ressent comme un bug. Puis **annule**
    et redézoome : les anciennes couleurs doivent être **revenues partout**, y
    compris dans le champ lointain (une tuile cuite pendant l'aperçu est
    réinvalidée à la sortie).
15. **Les quatre sorties forcées du mode**, à jouer une par une — ce sont les
    chemins qui, sans garde, laisseraient un ajustement pointer un document
    qu'il ne connaît plus :
    - **Galerie** : ouvre un ajustement, règle, puis **change de document sans
      appliquer**. Le document que tu quittes doit garder ses vraies couleurs,
      et celui qui arrive ne doit rien recevoir. Idem avec un **import .encre**.
    - **Scrub à trois doigts** (vider le calque) pendant un ajustement : il doit
      **refuser et le dire**, comme ⌘Z.
    - **Bloc de texte en saisie** : essaie d'ouvrir un ajustement — il doit
      refuser en te disant de terminer ton bloc (sinon « Échap = annuler »,
      qu'annonce la barre, serait faux : le texte capte Échap en premier).
    - **Pince pour zoomer** au milieu d'un glissement de réglage : la vue doit
      zoomer et le réglage **s'arrêter net à sa valeur** — jamais les deux à la
      fois, jamais un retour à la valeur de départ.

### Les arbitrages que j'ai pris seul

1. **Trois canaux, trois algèbres — et deux d'entre elles ne sont PAS du TSV.**
   La teinte tourne bien sur la roue TSV. Mais la saturation ramène vers le
   **gris de même clarté** (et non vers `s = 0` de TSV, qui rend du **blanc**
   pour toute encre vive), et la luminosité pousse vers le **noir ou le blanc**
   (et non vers `v = 1`, qui ne bouge **rien** pour une encre vive, dont `v`
   vaut déjà 1). Écrit d'abord en TSV pur, mesuré, jeté : **720 couleurs sur
   4 352 (16,5 %) étaient immobiles** à +100 % de luminosité et **les mêmes 720
   devenaient blanc pur** à −100 % de saturation. C'est le comportement de
   Procreate qui est visé, pas la lettre d'un espace colorimétrique.
2. **L'aperçu écrit la couleur du document EN MÉMOIRE**, pas seulement le tampon
   GPU. Sans ça il se déferait au premier changement de zoom (la recuisson de
   LOD relit `s.color`). Il n'écrit **rien d'autre** : ni tuile, ni disque, ni
   pas d'annulation — et la sortie rend les couleurs de base au bit.
3. **Un ajustement gèle ⌘Z / ⇧⌘Z**, et le refus se dit. L'aperçu a écrit des
   couleurs qu'aucune opération ne porte encore : dépiler entre les deux ferait
   diverger le document de son historique.
4. **La portée est figée à l'ouverture.** Changer de calque actif pendant qu'on
   règle ne déplace pas l'ajustement — c'est la seule façon que la sortie rende
   exactement ce qu'elle a pris.
5. **Un gris pur ne se sature pas.** Monter la saturation d'un gris parfait
   inventerait une teinte (du rouge) à partir de rien. Les quasi-gris, eux,
   montent normalement : ils ont une teinte, faible mais réelle.
6. **Le glissement balaie toute la plage sur la largeur de la fenêtre**
   (−180…+180° pour la teinte, −100…+100 % pour les deux autres), et la valeur
   est arrondie à l'unité pour que la lecture soit stable.

### Le banc, JOUÉ — les chiffres (2026-08-01)

Playwright headless (scratchpad de session : `banc-ajust.mjs`,
`banc-ajust-disque.mjs`, `banc-ajust2.mjs`), tous les points de la liste
ci-dessous tenus :

- **Neutre** : aller-retour à 0 **au bit** (empreinte 2 784 713 674 avant =
  après), et le réglage réel la fait bouger (l'instrument SÉPARE — n°75).
  Self-test : 0 échec sur 4 352 couleurs, **0 immobilité illégitime sur les
  trois canaux** (`morts {h:0, s:0, b:0}`). La contre-preuve sabotée rend 0
  AUSSI : l'aller-retour TSV 8 bits de `palette.ts` est réellement sans perte
  sur ce domaine — le sabotage ne peut pas mordre CETTE machinerie (il mordra
  une LUT/gamma futur), et c'est l'empreinte document qui qualifie l'instrument.
- **Mur n°1, à 100 000 traits — RE-MESURÉ après le budget en lots** (la
  première mesure de 5,9 ms chronométrait une repeinte ENTIÈRE hors budget,
  cf. « Ce que la relecture adverse a changé ») : l'aperçu converge en
  **5 tranches**, pire tick COMPLET **3,3 ms** (< 8,33, frame entière du
  harnais), pire tranche moteur **3,1 ms** ; engagement **13,9 ms** (< 100) ;
  undo **6,6 ms** — re-swap **bit-exact** dans les deux sens.
- **Les correctifs de la garde, PROUVÉS de bout en bout** : import `.encre`
  PENDANT un aperçu → le mode est fermé (`viderDocument`), l'import passe, et
  le document porte les couleurs de BASE **au bit** (empreinte 1 068 414 509
  avant = après). Tuiles cuites pendant l'aperçu (nouveau niveau atteint en
  dézoomant à ×0,03, cuites en couleurs d'aperçu) → l'ANNULATION réinvalide
  l'union : la vue ×0,03 réparée DIFFÈRE de la vue d'aperçu (la sonde sépare)
  et le retour à ×0,06 est **bit-identique** à la référence d'avant le mode —
  la reprise du LOD/maintain après la passe est dans le même aller-retour.
- **Arbitrage 5 au compteur d'écritures, avec les VRAIS délais de débounce** :
  3 traits écrits → aperçu + 1,6 s réelle → toujours 3 (l'aperçu n'écrit
  RIEN) → engagement → 6.
- **LE TROU de la file débouncée, joué pour de vrai** (hors `?seed=`, ce que
  la réserve croyait impossible) : trait posé, ajustement ouvert dans la
  fenêtre des 800 ms, la file part PENDANT le réglage (compteur : 1 — le
  disque a bien reçu la couleur d'aperçu), Annuler → la sortie du mode re-marque
  → après rechargement le disque porte la couleur de BASE (`#1c1c1e`). La
  corruption silencieuse est fermée, de bout en bout.
- **Aller-retour de zoom post-engagement** (leçon n°66) : capture plein écran
  bit-identique avant/après ×6 → ×1 (la recuisson relit `s.color`), en
  `?legacy=1` (chemin mesh) — empreinte et undo au bit là aussi.
- **Refus** : calque verrouillé → mode non ouvert, `cible: null`.
- **Mur n°4, CHIFFRÉ ET CLOS** : croix de deux surligneurs + un trait opaque,
  teinte +30°, comparaison V (rendue) contre R (la rotation appliquée en JS au
  pixel COMPOSÉ de la capture d'avant) — **opaque : 0 divergence exacte sur
  11 250 px ; surligneur simple : écart max 1 niveau (moyen 0,57) ;
  recouvrement : écart max 1 niveau de canal (moyen 0,9) sur 1 020 px**.
  Imperceptible — le plan disait « si l'écart est imperceptible, la question
  est close ». Mesuré pour la teinte (le canal que le plan exigeait) ;
  saturation/luminosité non mesurées sous cet angle, même mécanique.
- **Trio neutre 3 modes bit-identique** aux références de la base
  (`6bbc7229/da351494/3873` ; `c66f9c69/a6a8b81f/49305` ;
  `6bbc7229/e76056f3/61861`), zéro erreur console partout.

### Ce que la relecture adverse a changé APRÈS ces mesures (à rejouer)

Dix points corrigés après coup. Trois touchent des grandeurs déjà mesurées
ci-dessus — **les chiffres de la passe d'aperçu sont à reprendre** :

1. **Le budget de la passe ne bornait rien.** Le travail réel (`hote.peindre`,
   qui remplit les tampons de couleur) était fait **après** la boucle chronométrée,
   donc en un seul appel non borné : le « 5,9 ms de pire tranche » ci-dessus est
   le coût d'une repeinte ENTIÈRE de 100 000 traits en une fois, pas d'une
   tranche budgétée. La passe travaille désormais par **lots de 2 048 traits**,
   l'horloge étant lue APRÈS chaque lot. À rejouer : la pire tranche doit
   maintenant tourner autour de 2 ms + un lot, et le nombre de frames nécessaires
   à la convergence doit apparaître.
2. **La recuisson de LOD est suspendue** pendant qu'une repeinte est en vol
   (elle s'auto-annulait à chaque cran de glissement). Vérifier qu'elle
   **reprend** après le glissement — c'est la seule régression possible de ce
   correctif.
3. **Les tuiles cuites pendant l'aperçu** sont désormais réinvalidées à
   l'annulation (compteur `tiles.cuissons`, jumeau de celui du disque). Le
   scénario à jouer est celui du geste n°14 : dézoomer pendant un aperçu pour
   forcer une cuisson, annuler, redézoomer.

Les sept autres (sorties forcées du mode : Galerie/import, scrub à trois doigts,
bloc de texte, second doigt ; plus trois points d'hygiène) sont au geste n°15 et
au point 8 de la liste ci-dessous.

### Ce que le banc doit prouver (liste d'origine, tenue ci-dessus)

Les portes sont exposées et passent **par les mêmes fonctions que l'interface** :
`__encre.ajustOuvrir('hsb')`, `.ajustRegler({h,s,b})`, `.ajustFinir()`,
`.ajustAppliquer()`, `.ajustAnnuler()`, `.ajust()` (état + coût de la passe),
`.ajustEmpreinte()` (FNV-1a des couleurs de document de la cible),
`.ajustNeutre(saboter?)`.

1. **Neutre bit-identique** — `?seed=1` : empreinte, ouvrir, régler `h = +40`,
   ramener à 0, `ajustFinir()`, annuler, empreinte. **Contre-preuve
   obligatoire** : l'empreinte DOIT changer entre les deux quand `h = +40` est
   posé, sinon la sonde ne sépare rien (leçon n°75).
2. **Aller-retour Appliquer / ⌘Z / ⇧⌘Z** — empreintes et pixels aux trois
   états, `?seed=1` et `?seed=8000`, à ×1 **et** ×6, **après un aller-retour de
   zoom** (leçon n°66 : une preuve de rendu sans recuisson ne prouve que le
   montage).
3. **Le mur n°1, en chiffres** — `?seed=100000`, caméra épinglée :
   - engagement (`ajustAppliquer`) **< 100 ms**, et le nombre de chunks
     téléversés (retour de `recolorBatch`) doit être de l'ordre de 400, **pas**
     de 100 000 ;
   - pendant l'aperçu, **0 frame > 8,33 ms**. ⚠️ `__encre.ajust().passe.pireMs`
     ne mesure QUE notre part — le CPU de remplissage des tampons. `Buffer.update`
     de Pixi n'écrit rien au GPU : il marque une plage sale, et le téléversement
     a lieu à la liaison du mesh, pendant le rendu. **C'est la FRAME entière
     qu'il faut mesurer**, pas ce chiffre-là ; il sert seulement à vérifier que
     le budget de 2 ms est bien respecté côté CPU (borne réelle : budget + un
     lot de 2 048 traits) ;
   - `__encre.perf()` avant/après 30 s : le chiffre `chunks` ne doit pas dériver
     (la recoloration ne doit ré-armer aucune recuisson). Note : la recuisson de
     LOD est **suspendue** tant qu'une repeinte est en vol, et reprend à la
     convergence — vérifier qu'elle reprend bien après un glissement.
4. **La persistance ne bouge pas pendant un aperçu** — `__encre.ajust().disque`
   (enregistrements de trait écrits depuis le chargement) ne doit **pas avancer
   d'une unité** pendant qu'on promène un curseur, hors mode `?seed=` où la
   persistance est de toute façon éteinte. Contre-preuve gratuite : un
   « Appliquer » le fait bondir du nombre de traits de la cible.
5. **Le mur n°4, à CHIFFRER et non à débattre** — croix de deux surligneurs,
   `h = +30`, planche V (nous) contre R (la même teinte appliquée au pixel
   composé) : **écart en px**, à ×1 et ×6. C'est l'arbitrage 2 du dossier de
   vague, et il remonte à Reda avec l'image.
6. **`?legacy=1`** — le même aller-retour qu'au point 2 : en legacy il n'y a pas
   de chunks, tout passe par les meshes individuels (leçon n°27).
7. **Les trois refus** (verrouillé / masqué / vide) nomment le calque, et
   `__encre.ajust().cible` reste `null`. Plus les **deux refus d'OUVERTURE** :
   geste en cours, et bloc de texte en composition.
8. **Les sorties forcées du mode** (geste n°15, ajoutées après la relecture
   adverse) : bascule Galerie et import `.encre` doivent laisser
   `__encre.ajust().actif === false` **et** rendre au document quitté ses
   couleurs de base ; le scrub à trois doigts doit refuser pendant un
   ajustement ; un second pointeur doit terminer le glissement **sans changer
   la valeur** (lire `reglage` avant/après le pincement).

### Réserves connues, dites franchement

- **Le champ lointain garde les anciennes couleurs pendant l'aperçu** (issue (a)
  du mur n°2 : les tuiles ne sont invalidées qu'à l'engagement). Voulu — un
  aperçu qui recuit les tuiles à chaque cran de curseur ne serait plus un
  aperçu — mais c'est visible si on dézoome en réglant. En revanche, une tuile
  cuite PENDANT l'aperçu est bien réinvalidée à l'annulation.
- **Les vignettes du panneau ne suivent pas l'aperçu** (elles ne sont
  rafraîchies qu'à l'engagement), pour la même raison de coût — mais la sortie
  du mode les rafraîchit dans les deux cas.
- **Un export lancé pendant un aperçu sortirait les couleurs de l'aperçu** —
  c'est ce qui est à l'écran, donc ce n'est pas faux, mais ce n'est pas ce que
  le document contient.
- **La divergence sur les translucides (mur n°4) est MESURÉE ET CLOSE** pour
  la teinte : écart max 1 niveau de canal sur le recouvrement de deux
  surligneurs (cf. « Le banc, JOUÉ »). Saturation/luminosité non mesurées sous
  cet angle — même mécanique, à re-chiffrer si un gate le demande.
- **Sur un gris pur, la teinte ne fait rien** — il faut d'abord monter la
  saturation. C'est le comportement TSV, et le libellé du canal le dit.
- **Un cas où « Annuler » écrit quand même sur le disque et recuit une tuile**,
  et c'est voulu : si quelque chose d'autre a mémorisé une couleur pendant qu'on
  réglait (rebasage de l'origine flottante, sauvegarde débouncée déjà en attente
  à l'ouverture, cuisson de tuile tombée pendant l'aperçu), la sortie répare —
  sinon la correction serait silencieuse et définitive. Détecté par **deux
  compteurs** (écritures de traits, cuissons de tuiles) et non par une liste de
  causes : c'est rare, et ça ne coûte rien quand ça n'arrive pas.
- **Un cache de textures qui enfle pendant un glissement — non corrigé dans
  cette tranche, chiffré ici.** `textureFor` fabrique **un canvas 2×2 et une
  texture GPU par couleur distincte**, sans borne ni éviction. L'aperçu ne
  l'alimente que pour les traits qui vivent sur un **mesh individuel** : en mode
  chunké c'est une poignée (épaisseur verrouillée, aperçu de découpe), mais en
  **`?legacy=1` c'est tout le document**. Ordre de grandeur d'un balayage de
  teinte de bout en bout : **361 crans × le nombre d'encres distinctes du
  calque** — soit ~2 000 textures pour un calque à 6 couleurs, et elles vivent
  jusqu'à la fin de la session. Pas de correctif rapide et sûr : évincer une
  texture encore référencée par un mesh monté est exactement la leçon n°6.
  **Piste pour plus tard** : donner au chemin mesh une texture blanche PARTAGÉE
  et poser la couleur en `tint`, ce qui supprime le cache. À trancher avec une
  mesure, hors de cette tranche.

## Tranche 9.2 — Balance des couleurs + Inverser

**Ce qui est livré** : deux entrées de plus dans la moitié « corrections » du
menu. **Balance des couleurs** — trois axes appariés *Rouge ↔ Cyan*,
*Vert ↔ Magenta*, *Bleu ↔ Jaune*, chacun réglable séparément dans **trois plages
tonales** (Ombres / Tons moyens / Hautes lumières), soit neuf valeurs qui vivent
en même temps, trois sous la main à la fois. **Inverser** — la couleur de chaque
trait retournée, et c'est le premier effet **sans curseur** : la barre s'ouvre
avec l'aperçu déjà inversé, sans rail ni « Réinitialiser », et dit ce qu'il reste
à décider.

Tout le reste est celui de la 9.1, sans une ligne de plus : la passe budgétée,
la sortie qui rend les couleurs de base au bit, l'op `recolor` et son undo par
re-swap, les refus nommés, les réparations de sortie (disque, tuiles, vignette).

### Les gestes à jouer

1. **Le neutre, encore.** Ouvre « Balance des couleurs », ne touche à rien,
   ressors : le document est intact et ⌘Z n'a rien à annuler. Change de plage
   tonale sans rien régler, ressors : pareil (choisir une plage n'est pas un
   réglage).
2. **Un axe, une plage.** Sur un dessin qui contient du sombre ET du clair, pose
   *Bleu ↔ Jaune* à **+100 dans « Ombres »**. Seules tes encres sombres virent au
   bleu ; les claires ne bougent pas. Recommence dans **« Hautes lumières »** :
   c'est l'inverse. **C'est le geste qui montre la divergence** — voir ci-dessous.
3. **La partition, à l'œil.** Pose le même +100 sur les **trois** plages à la
   fois : *toutes* tes encres reçoivent la même poussée, quelle que soit leur
   clarté. Si une encre restait en arrière, la pondération serait trouée.
4. **Les neuf valeurs vivent ensemble.** Règle quelque chose dans « Ombres »,
   passe à « Tons moyens », règle autre chose, reviens à « Ombres » : ta première
   valeur est toujours là, et l'aperçu porte bien les deux.
4bis. **« Réinitialiser » remet LES NEUF à zéro**, pas seulement les trois que tu
   as sous les yeux. Vérifie-le : règle dans deux plages, réinitialise, refais le
   tour des trois plages — tout doit être à 0, et le dessin revenu à son état
   d'avant l'ajustement.
4ter. **Change d'onglet SANS lever le doigt.** Commence un glissement sur le
   canvas, et de l'autre main tape un autre canal ou une autre plage : le
   glissement doit **s'arrêter net à sa valeur**, et l'onglet basculer proprement.
   Jamais un doigt qui continue d'écrire un curseur qu'on ne voit plus.
5. **Inverser.** Ouvre-le : l'aperçu est **immédiat** — il n'y a rien à régler,
   donc pas de rail et pas de « Réinitialiser ». La barre dit ce qui reste à
   faire. Maintiens « Aperçu » : tu revois l'avant. **Échap** : tout revient.
6. **Inverser deux fois.** Applique, rouvre, applique encore : tu dois retrouver
   tes couleurs exactes. Puis **⌘Z ⌘Z** : idem, dans l'autre sens.
7. **Un posé pendant Inverser** ne dessine pas (il n'y a rien à régler non plus :
   il ne se passe simplement rien, et la barre est là pour dire pourquoi).
8. **Tous les gardes de la 9.1 valent pour ces deux effets** : rejoue les gestes
   9 à 15 de la tranche précédente (⌘Z refusé, calque verrouillé/masqué/vide,
   trait verrouillé épargné, rechargement, point à cheval, Galerie/import, scrub
   à trois doigts, bloc de texte, pincement) avec « Balance » et « Inverser » —
   ils passent par exactement le même code.

### Les arbitrages que j'ai pris seul

1. **La pondération tonale se décide sur la luminance du TRAIT**, pas du pixel —
   c'est la divergence annoncée au §2.2 du plan, et voici ce qu'elle donne, mesuré
   (réglage *Bleu +100*, luminance Rec. 709 ramenée dans [0, 1]) :

   | encre | luminance | Ombres | Tons moyens | Hautes lumières | les trois |
   |---|---|---|---|---|---|
   | `#1c1c1e` | 0,110 | `#1c1ccd` | `#1c1c50` | *inchangée* | `#1c1cff` |
   | `#8a6d3b` | 0,437 | `#8a6d54` | `#8a6de6` | *inchangée* | `#8a6dff` |
   | `#e8d9b0` | 0,852 | *inchangée* | `#e8d9c7` | `#e8d9e8` | `#e8d9ff` |

   Un trait sombre est traité **comme un tout**, y compris là où il croise du
   clair : chez Procreate, un même trait pourrait recevoir la poussée « ombres »
   d'un côté et « hautes lumières » de l'autre. Chez nous, une couleur = une
   luminance = un poids. **À juger à l'usage** — c'est plus grossier, et c'est
   exactement ce que veut dire « une couleur par trait ».
2. **Neuf valeurs, pas trois réinterprétées.** Chaque plage garde ses propres
   réglages (le modèle de Procreate et de Photoshop). Trois curseurs que le
   sélecteur relirait auraient perdu, en silence, le réglage de la plage qu'on
   quitte.
3. **Un axe agit sur UN canal RVB.** Ajouter du cyan, c'est retirer du rouge : ce
   sont deux façons de dire la même chose. D'où un curseur monotone d'un bout à
   l'autre, sans point mort au milieu.
4. **Inverser n'a pas de neutre**, et ça a demandé un changement de coquille : la
   sortie sans engagement ne remet plus « le réglage à zéro », elle lève un
   **court-circuit d'identité** porté par la coquille. Annuler une inversion rend
   donc les couleurs de base au bit exactement comme annuler un HSB à zéro — et
   le prochain effet sans neutre héritera de la garantie sans y penser.
5. **Inverser s'ouvre en mode, pas en un tap.** Procreate engagerait ; l'arbitrage
   3 de la vague dit que rien ne s'engage en silence, et une inversion de
   100 000 traits est irréparable au ressenti même si elle est annulable.
6. **« Réinitialiser » remet les NEUF valeurs à zéro**, pas les trois de la plage
   visible. C'est la parité Procreate, mais la vraie raison est ailleurs :
   « Réinitialiser » veut dire « retour au neutre de l'effet », qui est la même
   notion que le court-circuit d'identité de la coquille. Une remise partielle
   laisserait des valeurs actives dans une plage qu'on ne regarde pas — un état à
   moitié caché que le bouton prétendrait avoir effacé.
7. **Changer d'onglet termine le glissement en cours** (à sa valeur, sans retour
   en arrière). Même arbitrage que le pincement de la 9.1 : un demi-état vaut
   moins qu'un arrêt net, et un geste qui écrit un curseur devenu invisible n'a
   plus de témoin.

### Ce que les auto-tests mesurent (banc navigateur non joué de mon côté)

`__encre.ajustNeutre()` couvre désormais les trois effets. Mesuré sur le cube RVB
à pas de 17 + les 256 gris purs, **4 352 couleurs** :

- **neutre** : 0 échec (HSB *et* Balance rendent l'entier d'entrée à réglage vide) ;
- **canaux morts** : **0** sur les six canaux réglables, hors immobilités
  légitimes ;
- **partition de l'unité** : écart max à 1 sur 1 001 luminances = **0** (exact,
  pas « négligeable ») ;
- **involution d'Inverser** : 0 écart sur les 4 352 couleurs (garde
  anti-réécriture : vraie par construction d'un XOR, elle est là pour crier si
  quelqu'un remplace l'algèbre) ;
- **implication `neutre(r) ⇒ identité`** : 0 sur 13 réglages d'épreuve × 3 effets
  × 4 352 couleurs — dont des clefs INCONNUES (`{inconnu: 100}`) et des clefs
  d'un autre effet, qui sont le vrai risque d'un réglage en `Record` ouvert.
  **Sa contre-preuve est câblée** : `__encre.ajustNeutre(2)` déclare tout neutre
  et la sonde crie — **84 984** désaccords contre 0. La première écriture de
  cette sonde ne comparait que sur le réglage VIDE : elle était vraie des deux
  côtés quel que soit le code, donc elle ne mesurait rien (leçon n°75, relevée
  par la relecture adverse).

**La contre-preuve qui qualifie l'instrument** (leçon n°75), sur le même domaine
— la Color Balance **additive** (`c + t × 255`, celle qu'on écrit
spontanément) : sur 13 056 paires (couleur, canal), **6 531 ont une seconde
moitié de course entièrement morte** du côté positif et **6 528** du côté
négatif, soit **50 %** — l'écrêtage mange la fin du curseur dès que le canal est
un peu haut. Avec l'algèbre retenue (`vers`, la même qu'en 9.1) : **774**, et ce
sont exactement les paires dont le canal vaut déjà 255, c'est-à-dire les
immobilités qu'on veut.

### Le banc, JOUÉ — les chiffres (2026-08-01)

Tous les points de la liste ci-dessous tenus (Playwright headless,
`banc-ajust-t2.mjs` au scratchpad de session) :

- **Balance, neutre aller-retour au bit** (empreinte identique après
  +100 → 0 → annuler), et le réglage réel la fait bouger.
- **L'algèbre validée AU TRAIT, contre le tableau de cette section** :
  `#1c1c1e` + Bleu +100 sur Ombres → **`#1c1ccd` exactement** ; ⌘Z rend
  `#1c1c1e`.
- **Inverser** : l'aperçu est DÉJÀ inversé à l'ouverture (`#e3e3e1` sur
  l'encre d'usine), l'involution tient À TRAVERS LE PIPELINE COMPLET
  (inverser-appliquer deux fois = empreinte de départ au bit), et deux ⌘Z
  remontent les deux états exactement.
- **Changer de plage ne déclenche aucune génération** (compteur de passe
  immobile, restant nul).
- **La preuve AU RENDU (leçon n°83)** : sur Balance, rail et onglets de
  plage visibles ; sur Inverser, rail et « Réinitialiser » ABSENTS du rendu
  (offsetParent nul) — la règle « zéro canal = pas de rail » prouvée au DOM,
  pas à la classe.
- **Auto-tests étendus** : 0 échec de neutre (HSB ET Balance), 0 canal mort
  sur les 7, partition exacte, involution exacte, 0 désaccord
  neutre()/couleur().
- **À 100 000 traits (Balance, pondération comprise)** : aperçu convergé en
  5 tranches, pire tick complet **3,3 ms** (< 8,33) ; engagement **53,3 ms**
  (< 100 — la pondération coûte ~4× le HSB, dans la cible) ; undo
  **6,8 ms**, bit-exact.
- Zéro erreur de page ; trio neutre 3 modes re-vérifié au commit.
- **Les correctifs de la garde, prouvés au geste réel** : le bouton
  « Réinitialiser » DU DOM, sur Balance réglée dans DEUX plages → les
  **9 clefs à zéro** et l'empreinte de base retrouvée en mode ouvert (avant
  le correctif, les clefs HSB écrites à la main y étaient ignorées en
  silence — leçon n°79, dans la tranche qui la cite) ; un glissement en
  cours (rc_o à 25) + bascule d'onglet de plage + deux moves → la valeur
  reste **figée à 25**, le geste est mort proprement.

Portes : `__encre.ajustOuvrir('balance' | 'invert')`, `__encre.ajustPlage('o' |
'm' | 'h')`, `__encre.ajustRegler({ rc_o, vm_m, bj_h, … })` — clefs `axe_plage`.
La forme T1 `{h, s, b}` reste valide sur `'hsb'`.

1. **Neutre bit-identique** pour `balance` (empreinte avant/après, contre-preuve
   par un vrai réglage) — et pour `invert`, la garantie N'EST PAS le neutre mais
   le **court-circuit d'identité** : ouvrir, annuler, empreinte identique.
2. **Involution au document** : `invert` appliqué deux fois → empreinte égale à
   celle du départ ; et ⌘Z ⌘Z aussi.
3. **La pondération, au pixel** : trois traits de luminance connue, réglage
   « Ombres » seul, comparer les trois couleurs rendues au tableau ci-dessus.
4. **Les neuf valeurs indépendantes** : régler dans deux plages, lire
   `__encre.ajust().reglage` — les deux clefs doivent y être, et l'engagement
   doit porter les deux.
5. **Les mêmes points 3, 4, 6 et 8 de la 9.1** (mur n°1 à 100 000 traits,
   `disque` immobile pendant l'aperçu, `?legacy=1`, sorties forcées) rejoués sur
   `balance` — c'est le même code, mais c'est le genre d'affirmation que la
   leçon n°62 punit quand on la généralise sans la mesurer.
6. **La barre sans curseur** : ouvrir `invert` et vérifier au rendu que le rail
   et « Réinitialiser » sont bien absents (leçon n°83 — l'état d'un indicateur se
   prouve au rendu, pas par la présence d'une classe).

### Réserves connues

- **Tenir « Aperçu » d'une main et taper « Appliquer » de l'autre** engage le
  VRAI réglage pendant que l'écran montre l'AVANT (l'engagement repeint
  aussitôt sur la couleur appliquée). Sémantique voulue — Aperçu est une
  comparaison visuelle, pas un état d'engagement — mais c'est le seul endroit
  où ce qui est à l'écran à l'instant du tap n'est pas ce qui s'écrit
  (observation de la garde, versée telle quelle).
- **Homonymie de clefs `'h'`** : teinte côté canal (hsb), hautes lumières côté
  plage (balance). Espaces disjoints par construction aujourd'hui (les canaux
  de Balance sont des composites `axe_plage`) — signalé pour la tranche future
  où un effet aurait un canal nommé comme une plage.
- **La divergence par trait** (arbitrage 1) est la réserve principale, et elle
  est structurelle : elle ne se corrigera pas sans passer au raster.
- **Un trait à cheval sur deux plages n'existe pas** : sa luminance le range dans
  une pondération et une seule. Un dégradé de traits proches donnera donc une
  transition par PALIERS de trait, pas continue — visible surtout sur un dessin
  fait de grandes aplats de clarté voisine.
- **Inverser ignore l'opacité** (`alpha`) : il retourne la couleur, pas la
  translucidité. Un surligneur inversé reste aussi transparent qu'avant, ce qui
  est le comportement attendu mais mérite d'être dit.
- **Les canaux morts sont mesurés sur un cube à pas de 17**, pas sur les 16,7 M
  de couleurs : le domaine est écrit ici pour que la revue suivante n'hérite pas
  d'une certitude plus large que la mesure (leçon n°62).
