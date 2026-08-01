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

## Tranche 9.3 — Courbes + histogramme

**Ce qui est livré** : l'entrée **Courbes** du menu ouvre le premier effet à
**éditeur** — un graphe dans la barre du mode, avec l'**histogramme du calque en
fond**, quatre onglets (**Gamma**, **Rouge**, **Vert**, **Bleu**) et jusqu'à
**11 nœuds** par courbe. Taper la courbe ajoute un nœud, le glisser le déplace,
le relâcher **hors du graphe** le supprime. « Réinitialiser » redresse les
quatre courbes.

### Les gestes à jouer

1. **Le neutre.** Ouvre Courbes, ne touche à rien, ressors : rien n'a bougé, ⌘Z
   n'a rien à annuler. Le graphe doit montrer une **diagonale** parfaite et la
   lecture dire « courbes droites : rien ne change ».
2. **Une courbe en S** sur Gamma : tire un nœud vers le bas dans le quart
   sombre, un autre vers le haut dans le quart clair. Le contraste monte **sous
   ta pointe**. C'est le geste de base de l'outil.
3. **Un canal seul** : onglet **Rouge**, tire la courbe vers le haut — ton dessin
   se réchauffe sans que les deux autres canaux bougent. Reviens sur **Gamma** :
   ta courbe rouge est toujours là (les quatre courbes vivent en même temps,
   comme les neuf curseurs de la 9.2).
4. **Onze nœuds** : ajoute des nœuds jusqu'au refus. Le douzième doit être
   **refusé en le disant**, pas ignoré.
5. **Supprimer un nœud** : prends-en un et relâche **hors du graphe**. Les deux
   nœuds des extrémités ne se suppriment pas (ils tiennent le domaine) — vérifie
   qu'ils résistent.
5bis. **Tire un nœud AU-DELÀ DU BORD GAUCHE, sans lâcher, puis reviens.** Le
   doigt doit garder **le même nœud** du début à la fin. C'est le défaut que la
   relecture adverse a reproduit : l'index se retrouvait par la valeur, sur une
   abscisse non bornée, et le doigt se mettait à traîner le nœud d'à côté.
5ter. **Traîne un nœud SUR un autre**, dans un sens puis dans l'autre. Dans les
   deux cas c'est **le nœud que tu tiens** qui survit, avec la hauteur que tu
   viens de lui donner — pas celui qui était là. Avant correction, le survivant
   dépendait du sens du glissement.
6. **L'histogramme ne bouge pas quand tu règles**, et c'est voulu : il montre
   **l'avant**. La lecture le dit en toutes lettres. Vérifie aussi qu'il **ne
   bouge pas quand tu déplaces la caméra** — il décrit le document, pas la vue.
7. **L'histogramme correspond à ton dessin** : sur un calque à dominante sombre,
   la masse est à gauche ; ajoute un grand aplat clair, ressors, rouvre — la
   masse s'est déplacée (il est recalculé à chaque ouverture).
8. **Applique, ⌘Z, ⇧⌘Z** : au pixel, comme les tranches précédentes.
9. **Tous les gardes des 9.1/9.2 valent** : ⌘Z refusé pendant le mode, calque
   verrouillé/masqué/vide, Galerie/import, scrub trois doigts, bloc de texte,
   pincement, point à cheval. Rejoue-les sur Courbes.
10. **Le graphe ne dessine pas.** Un posé sur le graphe édite la courbe ; un
    posé sur le canvas, en mode Courbes, ne fait **rien** (il n'y a pas de canal
    à glisser) et surtout ne trace pas.

### Les arbitrages que j'ai pris seul

1. **Spline monotone (Fritsch-Carlson), pas Catmull-Rom.** Une Catmull-Rom
   dépasse entre deux nœuds proches en x et éloignés en y ; le dépassement sort
   de [0, 255] et se fait écrêter à la construction de la LUT — un **écrêtage
   caché**, c'est-à-dire une portion de courbe dessinée que le moteur ne rend
   pas, sans le dire. Mesuré sur 400 jeux de nœuds tirés déterministement :
   **289 dépassements pour Catmull-Rom, 0 pour la nôtre**.
2. **Le gamma s'applique AVANT les canaux.** Le handbook ne le dit pas : il
   décrit les contrôles (« défaut = tous (gamma) ; taper Red/Green/Blue pour
   isoler un canal ») et jamais leur composition — c'est la leçon n°82, une
   source de rétro-ingénierie décrit l'effet, pas la règle. Le choix est donc
   nôtre : le gamma est une correction **tonale** de l'ensemble, les courbes de
   canal sont des corrections de **couleur** posées par-dessus le ton corrigé.
   C'est aussi l'ordre de Photoshop, et les deux ordres coûtent exactement pareil
   (une composition de LUT faite une fois).
3. **Supprimer un nœud = le relâcher hors du graphe.** Le handbook dit « tap →
   Delete » ; ce menu-là suppose un second niveau d'interface pour un geste qui
   doit être immédiat. « Traîner dehors pour jeter » est le geste que la main
   connaît déjà du panneau de calques. **Divergence assumée, à juger.**
4. **Taper la courbe pose le nœud SUR la courbe**, pas à la hauteur du tap : le
   tap ajoute un point de contrôle, il ne déforme pas encore. Un tap approximatif
   ne tire donc pas la courbe d'un coup.
5. **L'histogramme est calculé à l'OUVERTURE et ne suit pas l'aperçu.** Il montre
   l'avant, ce qui est ce qu'on veut quand on dessine une courbe ; le suivre
   coûterait un recalcul par cran de nœud pour une information qu'on lit
   justement comme référence.
6. **Le graphe vit DANS la barre**, pas dans un panneau flottant : la barre est
   déjà l'endroit que l'œil regarde, et un second cadre à déplacer aurait été un
   état de plus à ranger (règle UX de Reda).
7. **Le mot « plage » est devenu « onglet »** dans tout le module. Color Balance
   choisit une plage tonale, Courbes choisit une courbe : même mécanique, deux
   sens. Le renommage a été fait **seul et `tsc` vert avant** que Courbes
   n'existe — la discipline du `locked → thicknessLocked` de `types.ts`. La porte
   de banc `ajustPlage` reste vivante comme alias.

### Ce que les auto-tests mesurent

`__encre.ajustNeutre()`, étendu à Courbes (4 352 couleurs) :

- **neutre** : 0 échec sur les **trois** effets à neutre — Courbes y entre par
  son état d'usine, quatre courbes droites, que le module pose **au chargement**
  et pas seulement à l'ouverture du mode ;
- **`depassements`** : `{ monotone: 0, catmull: 289 }` sur 400 jeux de nœuds ;
- **`fixesCourbes`** — rangé HORS de `morts`, dont le succès est 0 partout, pour
  que « morts tous à 0 » redevienne une assertion écrivable : **3** — une courbe
  en S ne laisse immobiles que ses trois
  intersections avec la diagonale (les deux bouts et le croisement). 256 aurait
  voulu dire un éditeur mort ;
- LUT d'identité : **0 écart** sur les 256 entrées.

**Ce que la contre-preuve a attrapé, et c'est le fait de la tranche** : ma
première écriture de la spline « monotone » **dépassait plus que Catmull-Rom**
(492 contre 289). Il manquait la clause standard « tangente nulle aux extremums
locaux » : le limiteur de Fritsch-Carlson borne les pentes sur un intervalle où
la pente ne change pas de signe, mais à un sommet la moyenne des deux pentes
fait bosser la courbe au-delà du nœud. Sans la sonde de dépassement — écrite
AVANT de mesurer, pour comparer les deux interpolations — la tranche partait
avec une spline qui ne tenait pas la propriété au nom de laquelle elle avait été
choisie.

### Le banc, JOUÉ — les chiffres (2026-08-01)

- **L'ordre gamma → canaux prouvé AU TRAIT** : `#1c1c1e` sous gamma inversé
  + R demi → **`#72e3e1`**, la valeur théorique exacte (l'ordre inverse
  donnerait `#f1…`) ; undo/redo au bit.
- **Le graphe au RENDU** : visible, réellement peint, histogramme stable
  quand la caméra bouge (pour la bonne raison — la première sonde lisait un
  canvas jamais peint) ; tap au centre → **nœud à (128, 128) exact**.
- **Le nœud tenu, prouvé au geste dans LES DEUX SENS** : tiré hors du bord
  gauche puis revenu → le MÊME nœud est suivi, l'extrémité droite intacte ;
  traîné sur un autre nœud vers la droite (200, 230) ET vers la gauche
  (100, 30) → c'est le tenu qui survit, avec sa hauteur. Et le premier
  rouge « gauche » du banc était LA SONDE (rect périmé par l'élargissement
  de la barre après ajustCourbe — le posé ratait le nœud et en ajoutait un
  autre) : quand une sonde et le code partagent une hypothèse de layout,
  elle casse des deux côtés, et le faux rouge coûte plus cher que le vrai
  (note de la garde, versée telle quelle).
- **12 nœuds hostiles** (NaN, hors bornes, x dupliqués et décroissants) →
  11 nœuds finis, bornés, triés, zéro throw ; le 12e refusé en le disant.
- **Auto-test propre après ouvrir-tirer-annuler** (reinitEditeurs dans la
  porte de fermeture) : 0 échec.
- **À 100 000 traits** : ouverture **18,2 ms** histogramme compris, aperçu
  5 tranches / pire tick **3,4 ms**, engagement **8,3 ms**, undo **6,7 ms**.
- Trio neutre 3 modes bit-identique ; canvas interne à 4 px de la cible CSS
  (négligeable, géométrie couverte par le rect vivant).

### Ce que le banc doit prouver (liste d'origine, tenue ci-dessus)

Portes : `__encre.ajustOuvrir('curves')`, `__encre.ajustOnglet('gamma'|'r'|'v'|'b')`,
`__encre.ajustCourbe(clef, [{x,y}, …])` (le même mutateur que le glissement de
nœud), `__encre.ajust().courbes`.

1. **Neutre bit-identique** : ouvrir, poser une courbe, la redresser
   (« Réinitialiser »), annuler — empreinte identique. Contre-preuve par une
   vraie courbe.
2. **La LUT est bien ce qui s'applique** : poser une courbe connue par
   `ajustCourbe`, lire la couleur rendue d'un trait de couleur connue, comparer
   au calcul `lut[canal][gamma[v]]`.
3. **L'ordre gamma → canaux** : poser une courbe sur Gamma ET une sur Rouge, et
   vérifier que le résultat est bien la composition dans cet ordre (l'ordre
   inverse donne un autre nombre — c'est mesurable, pas discutable).
4. **11 nœuds** : le douzième est refusé, le compte reste à 11.
5. **L'histogramme ne dépend pas de la caméra** : l'ouvrir, lire, bouger la
   caméra, rouvrir — même distribution. Et il ne fait **aucune lecture GPU**
   (le compteur de la loupe/pipette doit rester immobile).
6. **Les points 3, 4, 6 et 8 de la 9.1** rejoués sur `curves` (mur n°1 à
   100 000 traits, `disque` immobile, `?legacy=1`, sorties forcées).

### Réserves connues

- **La suppression par « relâcher dehors » n'est pas le geste du handbook**
  (arbitrage 3) — c'est la divergence la plus visible de la tranche.
- **Le graphe n'apparaissait JAMAIS, et c'est le banc de rendu qui l'a dit.**
  Le module écrivait `style.display = ''` pour le montrer — or la chaîne vide
  EFFACE l'override en ligne et retombe sur la feuille, qui posait `display:
  none` comme état de base. Corrigé par une CLASSE (`.montre`), l'idiome de
  `.ouvert` / `.actif` : les deux états vivent dans la feuille, le script ne dit
  que lequel. C'est la famille de la leçon n°83 — un état « appliqué » n'est pas
  un état « visible », et seul un rendu le prouve. La classe entière a été
  auditée : les quatre autres bascules du module (`.aj-rail`, `#ajust-reinit`,
  `.aj-canaux`, `.aj-plages`) retombent toutes sur un état de base VISIBLE, donc
  leur `''` est correct. La règle est écrite dans le code : `display = ''` n'est
  juste que si la base de la feuille est l'état visible.
- **Le graphe est en px CSS × dpr** : il se redessine au redimensionnement de la
  fenêtre, et le cadre est **relu à chaque événement** du glissement (figé, il
  faussait l'échelle ET le test « relâché dehors » après un resize en plein
  geste). Un graphe dont les nœuds tombent à côté du curseur après un resize
  serait le symptôme d'un dpr mal repris.
- **Netteté du canvas au premier affichage — c'ÉTAIT un vrai défaut, corrigé.**
  Mesuré 390 px de tampon pour 585 px CSS (rapport 1,5 exact). Ce n'était pas le
  `devicePixelRatio` : `majGraphe()` mesurait la barre **avant** que la portée et
  la lecture n'y posent leur texte, or la largeur de la barre suit son contenu.
  Le canvas prenait donc un tampon à l'ancienne largeur, que la CSS étirait.
  Portée : **netteté seule** — le pointage passe par un cadre lu en direct, donc
  les nœuds tombaient juste — et c'était rattrapé au premier geste ; mais le
  premier coup d'œil était flou. Corrigé en appelant `majGraphe()` **en dernier**.
  Deux gardes de plus au passage : un canvas de largeur nulle n'est plus
  redimensionné (il resterait vide), et le compte de nœuds est cadré sur deux
  caractères pour qu'une lecture en fonte à chasse fixe n'élargisse pas la barre
  en passant de 9 à 10 nœuds.
- **L'histogramme pondère par `wSize`**, qui est le plus grand côté de la bbox
  monde d'un trait — donc un proxy de sa **longueur**, pas de son aire. À largeur
  de brosse comparable les deux sont proportionnelles ; le mot « aire » du plan
  est écrit ici pour ce qu'il est, une approximation.
- **Un histogramme par CANAL, sans luminance** : les trois courbes R/V/B sont
  superposées (comme le handbook le décrit), il n'y a pas de quatrième courbe de
  luminance. Elle serait facile à ajouter si le gate la réclame.
- **Aucun banc navigateur joué de mon côté** : tout le geste du graphe (ajout,
  glissement, suppression, changement d'onglet sous le doigt) est du code
  d'interaction qu'un typecheck ne voit pas.

### Addendum T3 — ce que le rejeu du geste a trouvé (2026-08-01)

Le banc de rendu signalait « le nœud tenu perd vers la GAUCHE ». Rejeu du geste
au niveau des fonctions RÉELLES (harnais node, mêmes `ecrireCourbe`,
`normaliserNoeuds`, `valeurVersGraphe`, `grapheVersValeur`) : **les deux sens
passent**, en un pas comme en huit — le nœud tenu garde sa hauteur (y = 30) qu'on
le traîne vers la gauche ou vers la droite. Deux vrais défauts ont quand même été
trouvés en cherchant, et les deux sont réparés :

- **Référentiels du graphe : dessin en boîte de CONTENU, pointage en boîte de
  BORDURE.** Le tampon du canvas était dimensionné sur `clientWidth`
  (bordure exclue) et les coordonnées du doigt converties avec
  `getBoundingClientRect` (bordure incluse) : 2 px d'écart en largeur et une
  origine décalée d'un pixel — un nœud dessiné à un endroit, saisi à un autre.
  C'est la leçon n°50. Corrigé **structurellement** en passant la bordure du
  canvas en `outline`, qui ne prend aucune place : les deux boîtes deviennent
  identiques par construction, au lieu d'être égalisées par un calcul de plus.
  (C'est aussi l'explication des 4 px résiduels entre tampon et taille CSS.)
- **L'auto-test lisait l'état VIVANT des courbes.** Le correctif précédent
  (remise à l'usine à la fermeture du mode) ne couvrait que la sortie : interrogé
  pendant qu'une courbe est tirée, `ajustNeutre()` criait **4 342 faux échecs sur
  4 352**. L'instrument est désormais FROID — il mémorise les courbes, mesure sur
  l'état d'usine, puis **les rend intactes**. Sauve-restaure et non remise sèche :
  appelée pendant un ajustement ouvert, une remise détruirait la courbe que
  l'utilisateur est en train de dessiner. Une sonde ne modifie pas son sujet.

**Ce qu'il reste à séparer côté banc.** Si le rouge persiste au navigateur, ce
n'est pas la normalisation. `__encre.ajust().graphe` expose maintenant les trois
grandeurs qui séparent les causes indiscernables à l'image : `saisi` (l'index
attrapé au posé), `bord` (extrémité, donc abscisse épinglée) et `tenu` (où en est
le suivi). Un `saisi` inattendu accuse le hit-test ; un `bord` à vrai explique un
nœud qui ne bouge qu'en hauteur ; un `tenu` qui saute accuse le suivi.

## Tranche 9.4 — Carte de dégradé

**Ce qui est livré** : la dernière entrée de la moitié « corrections ». La
couleur de chaque trait est remplacée par celle d'un **dégradé, à sa clarté** —
un trait sombre prend la couleur de gauche du dégradé, un trait clair celle de
droite. **8 préréglages** (Mystic, Breeze, Instant, Venice, Blaze, Neon, Noir,
Mocha) et un **dégradé à toi** : taper la bande ajoute un point, le glisser le
déplace, relâcher **hors de la bande** le retire, taper une pastille ouvre le
**sélecteur de couleur** sur ce point-là. Douze points au maximum.

Avec elle, la promesse de la vague — les corrections couleur — est livrée.

### Les gestes à jouer

1. **Ouvre « Carte de dégradé »** : l'aperçu est **immédiat**, sur le premier
   préréglage (Mystic). Il n'y a pas de neutre : ouvrir, c'est déjà demander.
2. **Passe les huit préréglages** : chacun doit changer le dessin sous ta pointe.
   Regarde **Neon** en particulier — il monte, redescend et remonte en clarté,
   c'est ce qui en fait un néon.
3. **Ajoute un point** : tape la bande. Il prend la couleur que la rampe a déjà
   là — poser un point ne déforme pas le dégradé, il ouvre un point de contrôle.
4. **Tape une pastille** (sans la déplacer) : le sélecteur de couleur s'ouvre,
   **avec le bandeau qui dit quel point tu règles**. Glisse dedans : l'aperçu
   suit. Relâche : c'est posé.
5. **Déplace un point** : la rampe se refait sous la pointe. **Traîne-le sur un
   autre** : c'est celui que tu tiens qui survit, comme les nœuds des courbes.
6. **Relâche un point hors de la bande** : il est retiré. Descends à deux
   points : le troisième retrait doit être **refusé** (un dégradé à un point est
   un aplat dont on ne peut plus sortir).
7. **Douze points** : ajoute jusqu'au refus. Le treizième doit être **refusé en
   le disant**.
8. **« Réinitialiser »** : retour au premier préréglage — le seul repère qu'un
   effet sans neutre possède.
9. **Applique, ⌘Z, ⇧⌘Z** : au pixel, comme les tranches précédentes.
10. **Tous les gardes des 9.1→9.3 valent** : ⌘Z refusé pendant le mode, calque
    verrouillé/masqué/vide, Galerie/import, scrub trois doigts, bloc de texte,
    pincement, point à cheval, second doigt pendant un glissement de pastille.
11. **Échap PENDANT que le sélecteur de couleur est ouvert.** Tape une pastille
    pour ouvrir le sélecteur, puis appuie sur Échap : l'ajustement s'annule (tes
    couleurs reviennent) **et le sélecteur se referme avec lui**. Il ne doit
    surtout pas rester à l'écran un bandeau « Couleur du point N du dégradé »
    désignant un mode qui n'existe plus — et choisir une couleur après coup ne
    doit rien écrire.
12. **Change de préréglage PENDANT que le sélecteur est ouvert**, puis choisis
    une couleur : elle ne doit recolorer **aucune** pastille (le point que tu
    avais désigné n'existe plus). Jamais la mauvaise, jamais en silence.

### Les arbitrages que j'ai pris seul

1. **Les NOMS viennent du handbook, les COULEURS sont les miennes.** La source
   (`adjustments.md` l.61) donne la liste — Mystic, Breeze, Instant, Venice,
   Blaze, Neon, Noir, Mocha — et **aucune valeur**. Les huit rampes sont donc
   composées ici à partir de ce que chaque nom évoque. C'est une divergence, pas
   une parité (leçon n°82 : ce qu'une source tait ne se déduit pas). **À juger à
   l'œil** — et à me dire lesquelles sonnent faux.
   ⚠️ Le brief de tranche citait une autre liste (Bright, Toxic, Vintage) : c'est
   celle du handbook qui a été retenue, après vérification à la ligne.
2. **Pas de neutre, et c'est structurel** : aucun dégradé ne rend l'identité.
   C'est le second effet à identité pure après Inverser, et la sortie passe par
   le même court-circuit de coquille — donc « Annuler » rend tes couleurs au bit
   sans que l'effet ait à savoir ce qu'est un neutre.
3. **La clarté est celle de Color Balance**, la même `luma` Rec. 709. Une seconde
   formule de « quelle est la clarté de cette encre » aurait fait répondre deux
   choses à la même question.
4. **Interpolation linéaire en RVB, maintien aux deux bouts.** Prolonger la pente
   au-delà du premier et du dernier point inventerait des couleurs que personne
   n'a mises dans le dégradé.
5. **Les préréglages sont des BOUTONS, pas des onglets.** Choisir un préréglage
   **écrit** le dégradé (donc repeint) ; un onglet ne fait que changer ce qu'on a
   sous la main. Les ranger ensemble aurait confondu deux gestes que tout sépare.
6. **Le nom du préréglage s'éteint dès qu'on touche un point** : la barre annonce
   alors « Dégradé perso ». Le dégradé fait foi, le nom n'allume qu'une pastille.

### Ce que les auto-tests mesurent

`__encre.ajustNeutre()`, étendu (mêmes 4 352 couleurs) :

```
degrade : { interpolation: 0, enveloppe: 0, presetsMalFormes: 0 }
```

- **`interpolation`** : la LUT rend **exactement** la couleur de chaque point de
  contrôle à sa position — la seule promesse qu'un dégradé fait à l'œil.
- **`enveloppe`** : aucune entrée de LUT ne sort, canal par canal, de l'intervalle
  des couleurs choisies. C'est l'analogue du non-dépassement de la spline (T3).
- **`presetsMalFormes`** : chaque préréglage a ≥ 2 points, couvre 0 **et** 255, et
  n'a que des couleurs lisibles.

**La monotonie en luminance N'EST PAS une propriété gardée**, et il fallait le
trancher : un dégradé n'a aucune raison d'être monotone — Neon ne l'est pas, par
construction. La garder aurait été inventer une contrainte que l'outil ne doit
pas avoir.

Normalisation vérifiée comme celle des nœuds (T3) : 13 points → **12** ; positions
hors bornes ramenées (−5 → 0, 300 → 255) ; doublons dédupliqués, **le point tenu
gagnant**.

### Ce que le banc doit prouver

Portes : `__encre.ajustOuvrir('gradient')`, `.ajustPreset(nom)`,
`.ajustDegrade([{pos, hex}…])`, `.ajustPresets()`, et la lecture d'état
`__encre.ajust().degrade` = `{ preset, points: [{pos, hex}…], tenu }`, `null` hors
de cet effet.

⚠️ **Cette dernière manquait à la livraison** : le rapport de tranche l'annonçait,
le code ne l'exposait pas. La fonction `ajustDegradeEtat()` existait bien — mais
personne ne l'appelait, ce qui revient au même. Une porte décrite et non câblée
est un chemin que personne n'a exercé (leçon n°58), et elle a coûté au banc son
premier essai.

1. **Identité pure** : ouvrir, annuler → empreinte identique au bit (il n'y a pas
   de neutre à tester, seulement le court-circuit de la coquille).
2. **La carte est bien la LUT** : trait de couleur connue, préréglage connu,
   comparer la couleur rendue à `lutDegrade[round(luma(couleur))]`. Exemple
   calculé pour « Noir » : `#1c1c1e` (luma 28) → `#1b1c1e`, `#ff3b30` (luma 100)
   → `#616469`, `#e8d9b0` (luma 217) → `#d8d9db`.
3. **Deux encres de MÊME clarté deviennent la MÊME couleur** — c'est la
   sémantique de l'outil, et c'est le geste qui la montre : `#ff3b30` (luma 100)
   et `#2f6fed` (luma 106) atterrissent à six niveaux l'un de l'autre.
4. **Les huit préréglages changent tous quelque chose** sur un document donné
   (aucun n'est mort).
5. **Le sélecteur ciblé** : taper une pastille ouvre la palette avec le bandeau
   nommant le point, et l'aperçu suit le glissement dans le sélecteur.
6. **Les points 3, 4, 6 et 8 de la 9.1** rejoués sur `gradient`.

### Réserves connues

- **Les huit rampes sont mon invention** (arbitrage 1) : c'est la réserve n°1 de
  la tranche, et la seule qui demande un œil plutôt qu'une mesure.
- **Une carte de dégradé APLATIT la couleur** : deux encres de clartés voisines
  mais de teintes opposées deviennent presque la même couleur. C'est la
  définition de l'outil, mais sur un dessin très coloré l'effet est brutal — à
  éprouver sur un vrai dessin, pas sur un banc.
- **Recolor n'est pas livré.** Le handbook le mentionne dans l'aperçu de la
  section sans le développer (« détails non développés sur cette page ») : il n'y
  a pas de quoi en faire une parité, et l'inventer serait le contraire de ce que
  la leçon n°82 demande. À rouvrir si Reda le réclame, avec sa sémantique à
  définir.
- **Aucun banc navigateur de mon côté** : la bande, ses pastilles, le sélecteur
  ciblé et le geste « relâcher dehors » sont du code d'interaction.
