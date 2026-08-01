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

## Tranche 9.5 — Le socle raster + Flou gaussien

**Ce qui est livré** : la moitié « effets » du menu s'ouvre. La première entrée,
**Flou gaussien**, floute le calque actif — rayon réglable au glissé, **aperçu
immédiat**, `Appliquer` / `Annuler` comme les quatre corrections. Sous le capot :
la couture unique où un calque, rendu SEUL dans un render target plein écran,
peut traverser une passe de shader avant d'être blitté ; et l'axe **VOIE** dans
la déclaration d'un effet (`V` = la couleur des traits est réécrite, `R` = une
passe de rendu s'applique). Les effets 9.6→9.8 se brancheront dessus.

**Ce n'est pas le même genre d'outil que les quatre précédents, et il faut le
savoir avant de le juger.** Un flou n'a aucune expression dans notre modèle de
document (une couleur par trait) : il ne peut pas se réécrire dans les traits.
Il vit donc **sur le calque**, comme son opacité ou son mode de fusion — il est
rejoué à chaque frame, il reste modifiable, `⌘Z` le retire, et il part sur le
disque avec le calque. Rien n'est jamais cuit en raster : c'est ce qui préserve
le zoom infini, au prix des deux limites que la section suivante te demande de
chercher exprès.

### Les gestes à jouer

1. **Le neutre, d'abord — et c'est la promesse n°1 de la tranche.** Sans jamais
   ouvrir le menu, dessine deux minutes : départ lent, pression, zoom, gomme,
   calques, blend modes, ⌘Z. **Rien** ne doit avoir changé depuis la 9.4. Le
   chemin sans effet ne traverse pas une ligne de code nouvelle.
2. **Ouvre « Flou gaussien »** sur un calque qui a de l'encre. La barre nomme le
   calque et dit **« tout le calque (effet de rendu) »** — pas un compte de
   traits recolorables, parce qu'un flou ne trie pas les traits.
3. **Glisse lentement vers la droite** : le calque se dissout **sous ta pointe**.
   La lecture annonce le rayon en **unités de dessin** et rappelle, en toutes
   lettres, les deux limites (vue dense, grain au zoom).
4. **Maintiens « Aperçu »** : le calque net revient tant que tu tiens.
   **Échap** : il revient définitivement, et ⌘Z n'a rien à annuler.
5. **Applique un flou, puis regarde le panneau de calques** : une pastille
   **« ≈ »** est apparue sur la rangée, avec le rayon dans son infobulle. La
   cliquer **retire le flou** (et ⌘Z le remet). C'est le seul indicateur qui dit,
   hors du menu, que ce calque n'a plus la même physique que les autres.
6. **⌘Z / ⇧⌘Z** : le flou part et revient, avec son rayon exact.
7. **LE PREMIER PIÈGE — le flou qui disparaît au dézoom.** Floute une zone,
   puis **dézoome jusqu'à ce que la vue bascule en champ lointain** (il faut
   plus de **3 500 traits à l'écran** pour que ça arrive — sur un dessin léger,
   ça n'arrivera jamais). À cette bascule, **le flou disparaît**. C'est mesuré,
   voulu et expliqué ci-dessous : dis-moi si ça se ressent comme un bug.
8. **LE SECOND PIÈGE — le grain du flou.** Zoome dans une zone floutée, de plus
   en plus fort, jusqu'à voir la résolution à laquelle le flou a été calculé.
   La question n'est pas *si* mais *à quel zoom*, et si ce zoom est assez loin
   pour que tu ne l'atteignes jamais en travaillant. Note le zoom où ça se voit.
9. **Zoome et dézoome sur une zone floutée** (sans aller jusqu'au champ
   lointain) : le flou doit **grandir avec le dessin**, jamais rester collé à
   l'écran. C'est le sens de « rayon en unités de dessin ».
10. **Dessine SUR un calque flouté** : ton trait naît flou, comme le reste du
    calque. Voulu (le flou appartient au calque), mais c'est le point le plus
    discutable de la tranche — dis-moi si ça te gêne.
11. **Rouvre le flou sur un calque déjà flouté** : le curseur part de **sa
    valeur**, pas de zéro. « Réinitialiser » le ramène à 0, et `Appliquer`
    **retire** alors le flou (ce n'est pas « rien n'a changé »).
12. **Recharge la page** : le flou est toujours là, avec son rayon. Exporte en
    **`.encre`** et réimporte : idem.
13. **Un calque entièrement verrouillé** (traits verrouillés) accepte un flou —
    un effet de rendu ne modifie aucun trait. Un calque **masqué** ou un
    **calque de calque verrouillé** refusent en le nommant, comme en 9.1.
14. **Un flou + un mode de fusion + un écrêtage** sur le même calque : les trois
    doivent tenir ensemble, et un calque écrêté sur une base floutée doit suivre
    la **silhouette floutée**.
15. **Tous les gardes des 9.1→9.4 valent** : ⌘Z refusé pendant le mode, scrub
    trois doigts refusé, bloc de texte refusé à l'ouverture, Galerie/import qui
    ferment le mode, pincement qui arrête le glissement à sa valeur.
16. **Export PNG** d'un dessin flouté : le flou doit être dans l'image.

### Les arbitrages que j'ai pris seul

1. **« Appliquer » ne cuit RIEN — le flou reste un attribut vivant du calque.**
   C'était LA décision de conception de la tranche, et le brief laissait deux
   issues. La cuisson raster (option 2) aurait donné un Procreate exact… et
   contredit la propriété n°1 du projet : une image cuite à une échelle est
   fausse à toutes les autres, et notre zoom court sur 10¹². Le flou est donc
   une propriété de calque, comme l'opacité : rejouée à chaque frame, éditable
   après coup, annulable exactement, persistée en deux octets au lieu d'une
   image. Conséquence visible : **le flou s'applique aussi à ce que tu dessines
   ensuite sur ce calque** (geste 10).
2. **Le rayon est en unités MONDE, pas en pixels d'écran.** En pixels d'écran, le
   flou serait stable à la vitre : zoomer rendrait un contour flou **net**, et
   l'effet n'appartiendrait pas au dessin. En unités monde il suit le dessin —
   au prix du mur n°3 (le rayon en pixels explose au zoom, d'où la pyramide).
3. **La borne du curseur est 60 unités**, et elle se justifie par la matière et
   non par le coût : 60 est la taille de la plus large brosse du programme (la
   gomme ; le surligneur monte à 48). Un flou dont le rayon vaut la largeur
   entière du plus gros trait dissout ce trait ; au-delà il n'y a plus de forme.
   ⚠️ Le coût, lui, **DÉCROÎT** quand le rayon grandit (voir la pyramide) : la
   borne n'est pas une protection.
4. **Le champ lointain ne porte pas le flou, et c'est écrit partout où on peut
   le lire** (la barre du mode, l'infobulle de la pastille, le menu). Issue (a)
   du mur n°2, sans l'issue (b) — voir « Ce que je n'ai PAS pu faire ».
5. **La portée d'un effet raster est le calque ENTIER**, traits verrouillés
   compris : il ne modifie aucun trait, il filtre le calque composé. La barre le
   dit (« tout le calque »), et un calque entièrement verrouillé accepte un flou.
6. **L'ouverture part de la valeur en place**, pas de zéro (geste 11), et
   l'engagement se compare à cette valeur d'entrée — pas au neutre. Sans ça,
   **retirer** un flou (le geste le plus fréquent après l'avoir posé) aurait été
   annoncé « rien n'a été appliqué » et n'aurait rien fait.
7. **σ = rayon / 2, noyau tronqué au rayon, poids renormalisés.** Avec σ = r/3
   (troncature « propre » à 3σ), un même réglage rend un flou visiblement plus
   faible — donc un curseur dont la première moitié ne fait presque rien, ce que
   la leçon n°18 appelle une réponse inexistante pour la main.
8. **Le vignette du panneau ne montre PAS le flou** (elle extrait le calque
   brut, avant la passe). Cohérent avec le fait qu'elle ne montre pas non plus
   les modes de fusion, mais c'est une divergence de plus à connaître.

### Les deux murs, en chiffres

**Mur n°3 — la pyramide, et où elle sature.** Le rayon écran vaut
`rayon_monde × zoom × resolution` texels. Le noyau descend d'un niveau de
pyramide (réduction ×2) tant qu'il dépasse **4 texels**, donc le coût de pointe
est de **9 taps × 2 passes = 18 lectures de texture par pixel**, atteint au
rayon écran de 4 texels et **décroissant ensuite** (chaque niveau divise le
nombre de pixels par 4). Le ré-étalement est **progressif** (×2 par palier,
jamais un seul étirement ×128), ce qui est ce qui empêche les facettes
bilinéaires des flous « en blocs ».

La descente s'arrête à **8 niveaux**, ou plus tôt si le niveau suivant ferait
moins de **4 px logiques** de côté — et c'est la **hauteur** de la fenêtre qui
mord, pas la largeur. **Mesuré** (Chrome réel, GPU Apple M2 via ANGLE Metal,
1440 × 900, `dpr` 1, rayon monde 20, `?seed=8000`) :

| zoom | rayon écran (texels) | niveaux | rayon au niveau | taps | passes | saturé ? |
|---|---|---|---|---|---|---|
| ×1 | 20 | 3 | 2,5 | 5 | 8 | non |
| ×8 | 160 | 6 | 2,5 | 5 | 14 | non |
| ×10 | 200 | 6 | 3,1 | 7 | 14 | non |
| ×40 | 800 | 8 | 3,1 | 7 | 18 | non |
| ×64 | 1 280 | 8 | 5,0 | 11 | 18 | non |
| ×256 | 5 120 | 8 | 20,0 | 17 | 18 | **oui** |

Le rayon au niveau reste donc **entre 2,5 et 5 texels sur tout le domaine de
travail** : c'est ce qui fait que le ré-étalement progressif n'a jamais à
reconstruire un signal qu'il ne résout pas. La saturation commence à
`rayon écran > 8 × 2⁸ = 2 048 texels`, soit **×102 pour un rayon de 20** à
`dpr` 1 (×51 à `dpr` 2) — régime où le flou couvre déjà plus que la fenêtre.

⚠️ **Ce plancher a failli être posé à 8 px** — la largeur l'aurait autorisé, la
hauteur non, et un cran perdu DIVISE PAR DEUX le rayon maximal.
`__encre.fx().derniere.sature` le dit sans ambiguïté.

**LE COÛT PAR FRAME, mesuré en A/B caméra IMMOBILE** (90 frames pilotées,
`ticker.stop()` + horloge factice, `?seed=8000`, 8 000 traits) :

| zoom | `compose` sans flou | `compose` avec r=20 | tick médian | pire tick | niveaux |
|---|---|---|---|---|---|
| ×1 | 0,0 ms | **0,2 ms** | 0,1 ms | 0,3 ms | 3 |
| ×10 | 0,0 ms | **0,2 ms** | 0,1 ms | 0,3 ms | 6 |
| ×40 | 0,0 ms | **0,2 ms** | 0,1 ms | 0,3 ms | 8 |

**Le coût est PLAT** de ×1 à ×40 alors que la pyramide passe de 3 à 8 niveaux et
de 8 à 18 passes : c'est exactement ce que la pyramide promettait, et c'est
mesuré et non déduit. **0 frame > 8,33 ms**, pire tick 0,3 ms.
⚠️ Une première version de cette mesure donnait un « sans flou » à 3,5 ms de pire
tick : elle chronométrait la transition de zoom qui précédait, pas le flou. La
mesure ci-dessus se fait caméra posée et stabilisée (10 frames) avant de
chronométrer.

**LE GRAIN DU CALCUL — cherché, et NON TROUVÉ dans le domaine observable.**
Planche à ×1 / ×8 / ×64 / ×256 / ×1024, caméra **recentrée sur un point d'encre
re-dérivé du document** à chaque palier, captures plein cadre origine (0,0) :
aucun bloc, aucune facette, aucun banding — des dégradés lisses à tous les
paliers. L'explication est structurelle : la descente s'arrête tant que le rayon
résiduel dépasse 4 texels, donc le niveau où le flou se calcule **résout
toujours** ce qu'il floute, et le ré-étalement ×2 par palier reconstruit un
signal déjà lissé. Ce qui arrive à très fort zoom n'est pas un grain mais la
**saturation** (le flou cesse de grandir), et à ce régime l'écran est déjà une
teinte unie — à ×256, la planche montre du papier uniforme.
⚠️ **La première planche mesurait du PAPIER** : le cadre écran était fixe et la
caméra sortait de l'encre dès ×64 (leçon n°57). Elle a été refaite.

**Mur n°2 — le champ lointain.** En vue dense (plus de 3 500 traits à l'écran,
`MAX_MOUNTED` dans `main.ts`), les chunks de tous les calques sont cachés et ce
sont les **tuiles** qui affichent. Un calque qui arrive à la couture est alors
presque vide, et son flou ne porte sur rien : **le flou disparaît**. C'est la
forme exacte de la leçon n°31, et c'est le défaut le plus probable du gate.

### Ce que je n'ai PAS pu faire, et pourquoi (à lire avant de juger la tranche)

Le plan retenait, pour le mur n°2, l'issue **(a) pendant l'aperçu + (b) cuire le
filtre dans les tuiles à l'engagement**. **L'issue (b) n'est pas atteignable
dans cette tranche**, et ce n'est pas une question de temps :

- les tuiles sont cuites **À PLAT**, tous calques confondus, en une seule
  texture (`tiles.ts` — `appendStroke` mêle les traits de tous les calques et
  les regroupe **par COULEUR**, pas par calque) ;
- flouter la contribution d'UN calque dans cette texture supposerait de la
  séparer par calque, donc **une pyramide de tuiles par calque** : c'est un
  chantier du champ lointain (mémoire, cuisson, ordre inter-calques), pas une
  branche à ajouter à la couture.

J'ai donc livré **(a) partout** — le flou est absent du champ lointain, en
aperçu comme après engagement — et je l'ai **écrit aux trois endroits où on peut
le lire** plutôt que de le laisser découvrir. Le chemin identifié pour plus
tard, s'il faut le fermer, est « tuiles par calque », et il mérite sa propre
tranche.

### Le banc, JOUÉ — les chiffres (2026-08-01)

Playwright pilotant le **vrai Chrome** (`channel: 'chrome'`, headless), donc un
**vrai GPU** — `ANGLE (Apple, ANGLE Metal Renderer: Apple M2)`, vérifié AVANT de
croire une milliseconde (leçon n°72). Scripts au scratchpad de session :
`banc-t5.mjs`, `banc-t5b.mjs`. **Zéro erreur de page.**

- **Le mode de composition monte ET redescend, et la sonde SÉPARE** (temps 1 de
  la n°75) : document mono-calque, `state().composite` = **faux → vrai** à
  l'ouverture du flou → **faux de nouveau** après `ajustAnnuler()`.
- **La cible d'un effet R** : `{ traits: 8000, verrouilles: 0 }`, `voie: 'R'`,
  `canal: 'rayon'`, réglage ouvert sur la valeur engagée.
- **Pyramide, coût et grain** : les trois tableaux de la section précédente.
- **Le court-circuit sous-texel MORD** : rayon 1 à ×0,2 → `rayonTexels 0,2`,
  **`passes: 0`** — aucune passe soumise, pas un flou de rayon nul calculé.
- **Undo / redo AU BIT** : empreinte de capture 800×500 —
  avec flou `1964169818` → ⌘Z `1165320167` → ⇧⌘Z **`1964169818`**, identique au
  bit. Et la sonde sépare (l'undo change bien l'empreinte).
- **L'aperçu change l'image et « Annuler » la rend AU BIT** : sans flou
  `1165320167` → aperçu r=20 `126259213` (**différent**) → après `Annuler`
  **`1165320167`** (**identique**). C'est l'arbitrage 3 de la vague prouvé au
  pixel, avec sa contre-preuve.
- **La barre, prouvée AU RENDU** (leçon n°83, pas à la classe) : portée =
  `« Calque 1 » — 8000 traits — tout le calque (effet de rendu)` ; lecture =
  `▸ Flou 0 u · rendu à l'échelle de la vue — la vue dense (tuiles) ne le porte
  pas, et un zoom fort finit par montrer son grain` ; rail visible
  (`offsetParent` non nul).
- **La pastille de rangée, posée ET retirée au geste réel** : aucune pastille
  avant → `["≈"]` après engagement, infobulle
  `Flou gaussien 15 u — effet RASTER : … (cliquer pour le retirer)` → un
  `pointerdown` DOM dessus → pastille absente et `fx().flous` **vide**.

### Le banc COMPLÉMENTAIRE, joué par la boucle (2026-08-01)

Les non-couverts du rapport, tenus (`banc-ajust-t5.mjs` + sondes de
discrimination, scratchpad de session) :

- **La persistance, aux trois étages** : le flou survit au RECHARGEMENT
  (meta relue : `[{layerId: 0, rayonMonde: 15}]`), il voyage dans le
  **`.encre`** (export → import → flous identiques — la leçon n°80 que la
  tranche avait fermée à la lecture), et l'**export PNG le PORTE** (deux
  exports, avec flou et après ⌘Z : pixels différents au même point).
- **Tracer sur un calque flouté** pose le trait normalement (la sémantique
  « l'effet reste vivant » — le trait suivant est flouté aussi, arbitrage à
  juger).
- **La limite (a) du champ lointain, PROUVÉE** : en `farMode`, la vue est
  **bit-identique avec et sans flou** (les tuiles ne le portent pas — c'est
  écrit aux trois endroits) ; au retour à l'échelle de travail, le rendu
  flouté revient **exactement à son état stable** (aller-retour ×0,06 → ×1 :
  même empreinte).
- **La stabilité du rendu flouté** : 10 captures sur 500 ticks, écran
  immobile — **toutes identiques**, et deux extractions dans la même frame
  sont égales. Aucun scintillement de passe.
- **`?legacy=1`** : le flou s'applique et s'annule au bit aussi.
- **Une leçon de banc au passage** : la PREMIÈRE extraction d'une session
  perturbe le rendu une fois (initialisation paresseuse) — toute mesure de
  stabilité commence par une capture à blanc d'amorçage ; trois fausses
  « instabilités » de la boucle venaient de là.

### Les deux correctifs de la relecture adverse, JOUÉS (2026-08-01)

Deux opérations changeaient le dessin en silence là où un flou est en jeu. Les
deux refusent désormais **en le nommant**, et chaque garde a été prouvée dans
les DEUX sens — sans la contre-preuve, « ça refuse » pourrait vouloir dire « ça
refuse tout » (leçon n°75). Script : `banc-t5c.mjs`, portes RÉELLES de
l'interface (`__encre.layerHooks`, `__encre.exporter`). Zéro erreur de page.

**FUSION** — elle casse son propre contrat « visuel préservé » : source floutée →
le flou disparaît ; destination floutée → du net devient flou.

| cas | flous | résultat | message |
|---|---|---|---|
| contre-preuve | aucun | **fusionne** (2 → 1 calques) | — |
| différents | 0 et 18 u | **refusée** (2 → 2) | « Fusion impossible : « Calque 2 » a un flou de 18 u et « Calque 1 » aucun flou — fusionner changerait le dessin. Retire le flou de l'un des deux, ou donne-leur le même. » |
| identiques | 18 et 18 u | **fusionne** (2 → 1), le résultat porte 18 u | — (une fusion réussie est visible) |
| puis ⌘Z | — | les deux calques reviennent **avec leur flou** (18 / 18) | — |

**EXPORT** — c'est la seule conséquence PERMANENTE du mur n°2 : le fichier quitte
la machine et personne ne saura qu'il lui manque un effet.

| cas | `tuiles` | résultat |
|---|---|---|
| contre-preuve : échelle de travail, flou 20 u | `false` | **exporte** |
| vue dense (×0,02), flou 20 u visible | `true` | **refusé** — « Export refusé : la vue dense (tuiles) ne porte pas le flou du calque « Calque 1 » (20 u), l'image sortirait nette. Approchez la vue à l'échelle de travail pour l'exporter. » |
| contre-preuve du refus : MÊME vue dense, flou retiré | `true` | **exporte** |

La troisième ligne est celle qui compte : elle prouve que le refus porte sur le
**flou** et non sur la vue dense.

### Ce que le banc doit ENCORE prouver (non joué)

Portes : `__encre.ajustOuvrir('blur')`, `.ajustRegler({ rayon: n })`,
`.ajustAppliquer()`, `.ajustAnnuler()`, `.ajust()` (dont `voie: 'R'`), et
**`__encre.fx()`** = `{ flous: [{layerId, rayonMonde}], apercu, derniere: {
rayonMonde, rayonEcran, rayonTexels, niveaux, rayonNiveau, sature, taps, passes,
ms } }`.
⚠️ `derniere.ms` est du temps CPU de **soumission**, pas du temps GPU : le coût
par frame se lit dans `__encre.perf().compose` et dans `tickMs`.

1. **LE NEUTRE, AU BIT — la promesse n°1.** Le trio d'empreintes des trois modes
   (`?seed=1`, `?seed=8000`, `?legacy=1`) doit être **identique aux références
   de la base**, sans jamais ouvrir le menu. Contre-preuve : la même empreinte
   **doit** changer avec un flou posé.
2. **Le mode de composition redescend.** `__encre.state().composite` sur un
   document **mono-calque neutre** : **faux** avant d'ouvrir le flou, vrai
   pendant, **faux de nouveau après `ajustAnnuler()`** — et vrai tant qu'un flou
   est engagé, y compris **après un rechargement de page** (c'est ce dernier
   point qui prouve que l'exigence est dérivée du calque et non d'un drapeau
   qu'on aurait pu oublier de lever au chargement).
   C'est la garantie que l'aperçu ne laisse pas le document dans un autre chemin
   de rendu — et c'est le temps 1 de la n°75 (l'instrument doit voir la bascule).
3. **Le coût par frame à ×1 / ×10 / ×40**, rayon 20, `?seed=8000`, caméra
   ÉPINGLÉE (leçon n°57) : `__encre.perf()` remis à zéro, 60 frames pilotées,
   lire `compose` et `tickMs`. **La pyramide doit rendre le coût décroissant ou
   plat**, jamais croissant. Et **0 frame > 8,33 ms**.
4. **Le coût PENDANT un tracé sur un calque flouté** — c'est le vrai test du
   ressenti, et il n'est dans aucun des trois points ci-dessus : dessiner 30 s
   sur un calque à flou 20, lire `tickMs` et le pire tick.
5. **Le grain, en planche-contact** : zone floutée, captures à ×1, ×4, ×16, ×64,
   ×256, cadrées sur le MÊME point monde, plein cadre origine (0,0) — leçon
   n°87. Lire à quel zoom la structure du calcul devient visible, et comparer à
   `__encre.fx().derniere.niveaux` / `.sature` à chaque palier.
6. **L'aller-retour ×0,03 → ×2 651 sur une zone floutée**, `?seed=100000`, en
   planche-contact comme la tranche D : documenter la bascule (le flou part) et
   le retour (il revient **identique**).
7. **Undo/redo au bit** : capture plein écran avant flou, après flou, après ⌘Z
   (doit être bit-identique à la première), après ⇧⌘Z (bit-identique à la
   seconde). À faire **après un aller-retour de zoom** (leçon n°66).
8. **Aller-retour disque** : flou 20 → rechargement → `__encre.fx().flous` porte
   20. Puis export `.encre` → import → idem. **Les deux moitiés**, parce que la
   lecture et l'écriture du `.encre` ne sont pas écrites au même endroit
   (leçon n°80).
9. **Point à cheval** (protocole gate-etape) et **`?legacy=1`** : en legacy tout
   passe par les meshes individuels, mais la couture est la même — le flou doit
   s'y appliquer identiquement.

### Réserves connues, dites franchement

- **Deux notes de la garde-éclair, versées telles quelles** : (1) les trois
  refus de fusion (écrêtage ×2 + flou) arrivent APRÈS `clearSelection()` —
  une fusion refusée vide la sélection au passage, pré-existant, même espèce
  que la copie partielle d'`onDuplicate` (correctif structurel d'une autre
  tranche) ; (2) le champ lointain approxime DÉJÀ les blends en Normal
  (`layers.ts:945`) et coupe l'écrêtage (`l.904`) sans le dire — un export
  en vue dense d'un document à Multiply ou à chaîne écrêtée sort faux depuis
  bien avant la T5 ; la tranche a fermé le seul mensonge qu'elle
  introduisait, les deux autres méritent leur propre arbitrage.
- **Ce que le banc N'A PAS couvert**, et qui reste ouvert : le coût **pendant un
  tracé** sur un calque flouté (il faut simuler des `pointer*`, non fait) ;
  l'aller-retour ×0,03 → ×2 651 sur `?seed=100000` ; le point à cheval ;
  `?legacy=1` ; l'aller-retour disque et `.encre` ; l'export PNG d'un calque
  flouté ; le flou combiné à un blend avancé et à un écrêtage.
- **Le banc tourne à `dpr` 1** (fenêtre headless), la machine de Reda est
  Retina : à `dpr` 2 tous les rayons en texels doublent, donc un niveau de
  pyramide de plus et la saturation deux fois plus tôt (×51 au lieu de ×102 pour
  un rayon 20). Le domaine couvert est écrit ici pour que la revue suivante
  n'hérite pas d'une certitude plus large que la mesure (leçon n°62).
- **Le champ lointain ne porte pas le flou** (mur n°2, section dédiée ci-dessus).
- **Le flou sature au-delà d'un rayon écran de ~1 024 px CSS** (tableau
  ci-dessus) — c'est-à-dire quand il couvre déjà la fenêtre entière.
- **Le bord de l'écran ment un peu** : le flou échantillonne en `clamp-to-edge`,
  donc près du bord il étale le pixel du bord au lieu d'aller chercher l'encre
  hors champ. Un trait flouté qui sort de la vue n'a pas exactement le même bord
  selon le cadrage.
- **Les vignettes du panneau ne montrent pas le flou** (arbitrage 8), pas plus
  que les vignettes de groupe replié.
- **Un flou coûte une passe par FRAME, même quand rien ne bouge.** C'est le prix
  de « l'effet reste vivant » : sur un écran immobile, la pyramide est recalculée
  60 fois par seconde. Une passe « seulement si quelque chose a changé » est une
  optimisation légitime, hors de cette tranche, et elle demande d'énumérer les
  écrivains du calque (leçon n°51).
- **Le rayon est arrondi à l'unité monde** (la coquille arrondit tous ses
  canaux). À fort dézoom, le plus petit flou non nul devient sous-pixel et
  n'agit donc plus visiblement — le code le court-circuite alors exactement
  (démontré : sous un texel, la boucle du shader n'émet aucun tap latéral).
- **L'export à une résolution différente de la vue** compose le flou à la
  résolution du renderer puis ré-échantillonne, comme il le fait déjà pour tout
  le composite. Pré-existant, hérité, non aggravé — mais un flou est plus
  sensible qu'un aplat.
- **Les bancs des tranches suivantes comparent `__encre.fxDoc()`, pas
  `__encre.fx()`.** `fx()` mêle trois natures — l'état du DOCUMENT
  (`calques`), un état TRANSITOIRE (`apercu`) et une MESURE D'INSTRUMENT
  (`derniere`, dont le `ms` est un chronomètre). Exiger l'égalité de `fx()`
  entre deux instants revient à exiger qu'un chronomètre rende deux fois le
  même temps : **trois faux rouges de cette vague sont venus de là**, et à
  chaque fois la sonde avait tort, pas le code. `fxDoc()` ne rend QUE les
  calques et leurs effets. Règle : **égalité de document → `fxDoc()` ; coût,
  aperçu en cours, profondeur de pyramide → `fx()`.**
- **L'avertissement d'export teste la PRÉSENCE d'une netteté, pas sa
  non-neutralité** : il lit `fxEngage(…, 'sharpen') !== null` là où
  `fxSignature` et `fxDescription` passent, eux, par `fxNeutre`. C'est juste
  aujourd'hui parce que `setFx` SUPPRIME l'entrée d'une passe dont le réglage
  est neutre — donc une entrée stockée n'est jamais neutre. L'asymétrie repose
  entièrement sur cette garantie d'ÉCRIVAIN, et elle est écrite ici pour que la
  revue suivante sache sur quoi elle s'appuie : si un jour un site écrivait une
  entrée neutre dans la carte, cet avertissement se déclencherait sur une
  netteté qui ne fait rien.
- **DUPLIQUER UN CALQUE PERD PRESQUE TOUS SES ATTRIBUTS — défaut PRÉ-EXISTANT,
  que la T5 rend seulement plus visible.** `onDuplicate` crée un calque neuf puis
  ne lui recopie que **deux** choses : son **nom** et son **groupe**. Tout le
  reste repart aux valeurs d'usine. La copie perd donc, aujourd'hui :
  l'**opacité**, le **mode de fusion**, l'**Alpha Lock**, l'**écrêtage**, le
  **verrou de calque**, le **Drawing Assist**, la **visibilité** (un calque
  masqué se duplique VISIBLE) — et depuis cette tranche le **flou**.
  Ce n'est pas un correctif de T5 : c'est un correctif **structurel** d'une autre
  tranche, et sa forme est déjà connue du code — copier l'ENREGISTREMENT ENTIER,
  comme `persist.markLayers` le fait déjà (`layers.map((l) => ({ ...l }))`), au
  lieu de réénumérer deux champs à la main. Tant qu'on réénumère, chaque
  attribut de calque à venir tombera dans le même trou (leçon n°79).
  Le flou est simplement le premier de la liste qui **se voit au premier coup
  d'œil**, ce qui est la seule raison pour laquelle il est écrit ici.
- **La lecture `.encre` énumère ses champs de calque à la main** : j'y ai ajouté
  `flou`, mais la structure reste celle que la leçon n°80 punit (l'écriture
  étale l'enregistrement entier, la lecture le réénumère). Le prochain champ de
  calque tombera dans le même trou. Un garde `Required<LayerRec>` à cet endroit
  serait le vrai correctif, et il déborde cette tranche.

## Tranche 9.6 — Multi-effets par calque + Motion, Netteté, Bruit

**Ce qui est livré** : un calque peut porter **plusieurs effets à la fois**, et
trois passes de plus — **Flou de mouvement** (le geste donne direction ET
course), **Netteté** (masque flou), **Bruit** procédural (Clouds / Billows /
Ridges, Scale / Octaves / Turbulence, Single / Multi / Additive).

**Ce qui est livré** : un calque peut désormais porter **plusieurs effets à la
fois**, et le **Flou de mouvement** — une trainée directionnelle dont le geste
donne *la direction et la course* (glisse sur le canvas dans le sens voulu).

### Les gestes à jouer

1. **Le neutre, encore** : sans ouvrir le menu, rien n'a changé depuis la 9.5.
2. **Ouvre « Flou de mouvement »** et glisse **en diagonale** sur le canvas : la
   trainée part dans la direction de ton geste, et sa longueur suit celle du
   glissé. Recommence à la verticale, à l'horizontale.
3. **Tourne le canevas** (deux doigts) sur un calque à flou de mouvement : la
   trainée doit rester sur **le même axe du DESSIN**, pas de l'écran.
4. **Pose un flou gaussien PUIS un flou de mouvement** sur le même calque : les
   deux tiennent ensemble. La pastille de la rangée affiche **« ≈2 »** et son
   infobulle les nomme tous les deux.
5. **⌘Z** : il retire **le dernier posé** et laisse l'autre. ⇧⌘Z le remet.
6. **Clique la pastille « ≈2 »** : elle retire **les deux** en UN pas d'undo —
   c'est ce que son infobulle annonce.
7. **Fusion et export** : les refus de la 9.5 valent pour toutes les passes
   (deux calques aux effets différents ne fusionnent pas ; la vue dense refuse
   d'exporter). Les messages nomment maintenant **tous** les effets.
8. **Un document de la 9.5** (un calque flouté, enregistré avant cette tranche)
   doit se rouvrir **avec son flou** — au rechargement comme à l'import `.encre`.

### Les arbitrages que j'ai pris seul

1. **Un calque porte une CARTE d'effets, pas un seul.** « Un à la fois avec
   remplacement » aurait été plus simple, mais il faut alors dire « poser
   Netteté va retirer ton flou » et le faire confirmer — un état détruit en
   silence, ou une question de plus à chaque geste. Le coût de la carte est
   **borné par construction** : un calque ne peut pas porter plus d'effets qu'il
   n'existe de passes déclarées (quatre), et chacune court-circuite sur son
   neutre. Procreate ne se pose pas la question parce qu'il **cuit** ; c'est
   justement parce que nos effets restent vivants qu'elle se pose.
2. **L'ORDRE des passes est celui du MOTEUR** (`ORDRE_FX` : flous → netteté →
   bruit), jamais l'ordre où on les a posés. Deux calques portant les mêmes
   effets rendent ainsi la même image, ce qui est la seule règle explicable. Le
   prix : on ne peut pas demander « bruite PUIS floute ».
3. **Le flou de mouvement est UNE passe orientée**, pas deux : un flou
   directionnel *est* une convolution 1D le long de son axe. La séparabilité en
   deux passes n'existe que pour la gaussienne. Mesuré : 7 passes GPU contre 8
   au gaussien à profondeur de pyramide égale.
4. **L'angle est mémorisé en unités MONDE** et le rendu y ajoute l'angle du
   canevas. Sans ce terme, tourner le canevas ferait pivoter la trainée par
   rapport au trait qu'elle floute — un flou qui « nage » sous le dessin.
5. **Le geste 2D part de zéro**, il n'incrémente pas l'angle en place : un
   glissé directionnel DÉSIGNE un vecteur. Reprendre l'ancien angle ferait
   dépendre le résultat d'un état invisible. L'angle n'est écrit qu'au-delà de
   6 px de glissé — sous ce seuil, la direction est du bruit de main.

### Le banc, JOUÉ — les chiffres (2026-08-01)

Même protocole que la 9.5 (vrai Chrome, GPU Apple M2, frames pilotées, caméra
épinglée). `banc-t6.mjs`. **Zéro erreur de page.**

- **Les quatre images SÉPARENT** (empreintes de capture 800×500) : sans effet
  `3624668345` · mouvement 0° `247983023` · mouvement 90° `2921348087` ·
  gaussien `4065818809`. La direction change donc bien l'image, et un flou de
  mouvement n'est pas un gaussien.
- **Retrait bit-identique** : après `onFxClear`, l'empreinte revient à
  `3624668345`, exactement celle d'avant.
- **DEUX effets sur un calque** : image distincte (`134319961`), signature
  `flou:rayon=12|motion:angle=30,longueur=25`, pastille **« ≈2 »** dont
  l'infobulle dit « flou gaussien 12 u + flou de mouvement 25 u à 30° ».
  **⌘Z retire le dernier et laisse l'autre** (`fx` ne porte plus que le flou),
  ⇧⌘Z rend l'image **au bit** (`134319961`).
- **Coût, caméra immobile, 90 frames** : deux effets chaînés = `compose`
  **0,4 ms**, tick médian 0,1 ms ; zéro effet = 0,0 / 0,0 ms. Un pire tick à
  **4,0 ms** a été relevé sur la série à deux effets (contre 0,2 sans) —
  sous le budget, mais c'est une pointe que je n'explique pas et qui n'a pas
  été isolée : à re-mesurer.
- **Migration 9.5 → 9.6** : un enregistrement portant `flou: 17` seul se relit
  en `fx.flou = { rayon: 17 }` par le chemin réel (`addLayer` depuis un rec).

**LE DÉFAUT QUE CE BANC A TROUVÉ, et c'est le fait de la tranche** : à la
première exécution, les **quatre images étaient identiques** — les effets
étaient dans le document et **aucune passe ne tournait**. En passant de
`flou: number` à la carte `fx`, j'avais changé le champ ÉCRIT sans changer le
champ LU par le prédicat de `syncMode` : le document restait sur le chemin
DIRECT, où il n'y a pas de render target à filtrer. **C'est la leçon n°52/63
pour la troisième fois du projet**, et par l'auteur qui venait de l'écrire en
commentaire dans ce même fichier. Le prédicat dérive désormais d'une fonction
unique (`fxPorteEffet`), lue par le seul site qui décide du mode.

### Netteté et Bruit — les décisions

- **Netteté** : *masque flou* `original + k × (original − flou)`, en
  RÉUTILISANT la passe gaussienne plutôt qu'un noyau de convolution neuf (un
  second noyau aurait sa propre pyramide, son propre plafond et sa propre
  saturation à tenir d'accord avec la première). La passe de COMBINAISON à deux
  entrées qui manquait est écrite, et elle resservira telle quelle au Bloom de
  la T7 (même motif « original ⊕ f(original) »).
  ⚠️ **Son rayon est en pixels d'ÉCRAN (1,5 texel), pas en unités monde** — la
  seule exception de la vague, et c'est un arbitrage : la netteté renforce la
  transition entre pixels VOISINS, et « voisin » se dit à l'écran. En unités
  monde, le même réglage serait un no-op sous-pixel au dézoom et un halo de
  contraste local à fort zoom. Elle appartient donc à la vitre, contrairement
  aux deux flous et au bruit.
- **Bruit** : décision sur la réutilisation de
  `src/grain.ts`, **argumentée** : son bruit est généré **en JavaScript** dans
  une texture 256×256 (`bruitBrut`), octaves et amplitudes **figées**. Or Scale
  / Octaves / Turbulence sont des curseurs qui changent **sous le doigt** :
  réutiliser ce générateur mettrait une reconstruction de texture de 1,2 à
  3,5 ms **par cran de glissement** — exactement le coût que la relecture
  adverse a tué dans la première version de la 8.9. Le bruit de la voie R doit
  donc être **calculé dans le fragment shader**. Ce n'est pas une seconde
  algèbre par confort : les deux répondent à deux questions différentes (une
  texture de papier FIXE, cuite une fois / un bruit PARAMÉTRÉ, vivant). Une
  unification supposerait de porter aussi le générateur de `grain.ts` dans un
  shader — chantier du grain, pas de la vague 9.
- **La liste du handbook, vérifiée à la ligne** (l.100-102) : Clouds / Billows /
  Ridges pour les modes ; Scale / Octaves / Turbulence pour les curseurs ;
  **Single / Multi / Additive** pour les canaux — et `Additive` y est décrit
  comme un **toggle de transparence**, pas comme un troisième mode exclusif.
  ⚠️ La source annonce « **4 boutons** de canal couleur » et n'en nomme que
  **trois** : le quatrième n'est pas déductible (leçon n°82), il est signalé
  ici comme question de gate plutôt qu'inventé.

### Réserves connues

- **La pyramide réduit ISOTROPIQUEMENT**, y compris pour le flou de mouvement :
  une trainée très longue perd donc un peu de netteté **en travers** de son axe,
  là où un vrai flou de vitesse resterait net. Le corriger demanderait des
  réductions anisotropes (une chaîne de mips par direction).
- **Le pire tick à 4,0 ms** de la série à deux effets n'est pas expliqué.
- **L'ordre des passes n'est pas réglable** (arbitrage 2).
- **Non rejoué depuis la T5** : `?seed=100000`, point à cheval, `?legacy=1`,
  aller-retour disque et `.encre` au geste réel, export PNG. Le refus de fusion
  étendu n'a **pas** été rejoué (mon script de banc posait l'effet sur un calque
  vide, qui le refuse à juste titre — le test était faux, pas le code).

### Addendum 9.6 — les trois effets JOUÉS, et la pointe isolée (2026-08-01)

Second banc (`banc-t6b.mjs`), même protocole (vrai Chrome, GPU Apple M2, frames
pilotées, caméra épinglée). **Zéro erreur de page.**

- **CINQ empreintes DISTINCTES** sur la même vue : rien `3624668345` · netteté
  80 % `1888384267` · bruit Clouds `969802052` · bruit **Ridges** `834881947` ·
  bruit **Multi** `424755322`. Chaque effet et chaque variante change donc
  réellement l'image — et le retour au neutre rend `3624668345`, **au bit**.
- **L'onglet atteint le shader** : en mode Ridges, l'état du calque porte
  `mode: 2`. C'est ce que `ongletCanal` garantit — sans lui l'onglet aurait été
  un indicateur sans effet (leçon n°83).
- **LA POINTE À 4,0 ms EST ISOLÉE, et c'est un coût d'ENTRÉE.** Trois séries de
  90 frames à la suite, deux effets chaînés :

  | série | 1re frame | 2e | médiane | pire | `compose` |
  |---|---|---|---|---|---|
  | juste après l'engagement | **1,3 ms** | 0,5 | 0,2 | 1,3 | 1,1 |
  | régime établi | 0,4 | 0,1 | 0,1 | 0,4 | 0,2 |
  | régime établi (bis) | 0,2 | 0,1 | 0,1 | 0,3 | 0,2 |
  | zéro effet | 0,2 | 0,1 | 0,0 | 0,2 | 0,0 |

  La pointe vit dans les **deux premières frames** qui suivent un engagement
  (allocation paresseuse des ardoises pleine taille + compilation des shaders),
  puis disparaît. En régime, deux effets coûtent **0,2 ms de `compose`** et
  0,1 ms de tick médian. **Coût d'entrée unique, documenté, sous le budget** —
  un préchauffage à l'ouverture du mode le supprimerait, il n'est pas fait.
- **REFUS DE FUSION, sur calques NON VIDES, les deux sens** : deux calques
  encrés, effets différents (`sharpen:intensite=70` contre rien) → **refusée**
  (2 → 2) avec « Fusion impossible : … porte netteté 70 % et … aucun effet — …
  Donne-leur les mêmes effets, ou retire-les. » ; **mêmes effets des deux
  côtés** → **fusionne** (2 → 1). Le test précédent était faux (il posait
  l'effet sur un calque vide, que l'ouverture refuse à juste titre) ; celui-ci
  prouve le code.

### Réserves ajoutées par cet addendum

- **L'ANCRAGE MONDE DU BRUIT EST PROUVÉ** (banc complémentaire de la boucle, par
  CADRE COMPENSÉ du pan — la sonde qui manquait à mon propre banc). Calibration
  encre seule : **au bit**. Bruit posé : **4 px sur 108 000 à ±2 niveaux**, soit
  de la poussière f32 aux frontières de cellules du réseau. Contre-hypothèse
  « ancré à l'ÉCRAN » : **10 786 px à 659 niveaux**. Les deux hypothèses sont
  donc séparées par trois ordres de grandeur, et c'est bien le monde qui gagne.
  Ma réserve précédente disait vrai sur MON instrument (comparer deux captures
  non compensées ne distingue rien — leçon n°85) ; elle est levée par le bon
  protocole, pas par un raisonnement.
- **Le bruit grandit avec le zoom**, comme le grain de la 8.9 et pour la même
  raison (échelle en unités monde). Procreate régénère le sien à l'échelle de
  l'écran. Cohérence interne choisie contre la parité.
- **Précision du bruit à très fort zoom** : les coordonnées monde varient très
  peu d'un pixel à l'autre, et le hachage travaille en f32 — le motif peut se
  quantifier en marches à zoom extrême. Non mesuré.
- **Le message de refus de fusion peut nommer DEUX FOIS le même nom** quand le
  calque vient d'une duplication (la copie garde le nom de l'original). Le
  message reste juste, mais il se lit mal — c'est la copie partielle de
  `onDuplicate` déjà en réserve qui se voit ici par un autre bout.
- **Single/Multi/Additive sont exposés en CANAUX 0/1** (curseurs à deux crans)
  plutôt qu'en boutons : la coquille n'a pas de contrôle booléen, et en
  fabriquer un pour cette tranche aurait été un chantier d'interface. À juger —
  c'est la divergence d'habillage la plus visible de la tranche.

### Addendum 9.6 bis — le banc complémentaire de la boucle (2026-08-01)

Chiffres joués par la boucle, versés ici parce qu'ils couvrent ce que mes
propres bancs n'atteignaient pas.

- **Ancrage MONDE du bruit : PROUVÉ** par cadre compensé du pan — calibration
  encre seule au bit ; bruit **4 px / 108 000 à ±2** (poussière f32 aux
  frontières de cellules) contre **10 786 px à 659** pour la contre-hypothèse
  « ancré à l'écran ». Trois ordres de grandeur entre les deux.
- **Trio neutre, A/B au bit** contre les références de la T5. Un rouge unique au
  premier RUN, identifié comme **transitoire d'amorçage de serveur froid** et
  rejoué stable 2 × 2 : la règle de la capture à blanc vaut aussi pour la
  première exécution d'une série.
- **Carte à deux effets** : persistance rechargement **et** `.encre` ; chaîne
  d'undo exacte ; la pastille retire les deux en **UN** pas.
- **Refus d'export étendu, prouvé à 100 000 traits**, avec contre-preuve, et le
  message nomme bien la carte entière : « flou gaussien 10 u + bruit 50 % ».
- **`?legacy=1`** : la netteté est visible et s'annule **au bit**.
- **Budgets à 100 000 traits** : engagement flou **31,7 ms**, bruit **15,9 ms** ;
  régime **0,1 / 0,2 ms** ; **coût d'entrée unique de 7,5 ms** à la première
  `compose`. ⚠️ Sémantique vérifiée au passage : `perf().compose` est un
  **pire-depuis-la-dernière-lecture**, pas une moyenne — tout chiffre qu'on en
  tire doit se lire comme un maximum.

### Ce que la relecture adverse a changé APRÈS ces mesures

1. **Une seule vérité sur « ce calque porte-t-il des effets »** (le point
   sérieux). Il y avait quatre lecteurs, dont **un seul** (`fxPorteEffet`)
   repliait le champ hérité `rec.flou`. Aucun bug vivant — la migration est
   complète et vérifiée site par site — mais l'accord des quatre reposait sur un
   invariant tenu AILLEURS pendant qu'un commentaire affirmait une unité qui
   n'existait pas : le mécanisme **exact** de la récidive 52/63, pas son
   symptôme. Le repli est retiré ; les quatre lisent `rec.fx` seul ; l'invariant
   (« tout `LayerRec` qui entre dans la pile a sa carte à jour ») est porté par
   `migrerFx` SEUL, écrit à son site, avec la liste de ses trois chemins
   d'entrée et la consigne : un quatrième chemin appelle `migrerFx`, il ne se
   défend pas dans un lecteur.
2. **La revendication « vignette » retirée** d'un commentaire du bruit : une
   vignette extrait `sc.root` directement, donc sans compositing ni passe
   d'effet — elle n'atteint jamais ce code. (Que les vignettes ne montrent aucun
   effet reste la réserve T5, inchangée.)
3. **La netteté s'annonce à l'export.** Elle est en texels de la CIBLE : un
   export ×4 sort une netteté quatre fois plus fine que l'aperçu. Le panneau le
   dit maintenant AVANT le clic (« la netteté de « X » s'applique aux pixels du
   FICHIER : à ×4, elle sortira plus fine que dans l'aperçu »), dans la ligne
   des avertissements. Ni bug ni refus : l'image est juste, elle n'est
   simplement pas celle qu'on regardait.
4. **Le cas neutre n'alloue plus rien** : `fxActifs` est appelée par calque et
   par frame dans la boucle de composition, et fabriquait un tableau vide même
   sans le moindre effet. Sortie sur constante partagée en tête.
5. **L'invariant d'aliasing est écrit au point de capture** : l'op `layer-fx`
   garde la référence VIVANTE du réglage, ce qui n'est sûr que parce que
   `setFx`/`setFxApercu` REMPLACENT toujours l'objet. « Jamais de mutation en
   place d'un `Record` de passe — l'historique aliase. »

## Tranche 9.7 — Lueur (Bloom) + Aberration chromatique + le disque manipulable

**Ce qui est livré** : deux effets de plus sur le socle de la 9.6, et le
**disque manipulable** — un point du monde qu'on pose au doigt sur le canvas,
déclaré comme capacité réutilisable (la 9.8 le reprendra pour le flou de
perspective).

### Les gestes à jouer

1. **Lueur** : ouvre-la sur un dessin qui a des zones claires. « Burn » monte
   l'intensité, « Size » l'étalement, « Seuil » choisit **quels tons rayonnent**
   (bas = les clairs seuls ; haut = la lueur gagne les sombres).
2. **Zoome sur une zone qui rayonne** : la lueur grandit avec le dessin — elle
   en émane, donc elle lui appartient (contrairement à la Netteté, qui
   appartient à la vitre).
3. **Aberration chromatique** : à l'ouverture, un **disque blanc** apparaît au
   centre. Glisse-le : il se POSE là où tu le mets. Les franges rouge et bleue
   s'écartent en s'éloignant de lui.
4. **Pan/zoom avec le disque posé** : il reste **sur le dessin**, pas sur
   l'écran. C'est ce qui fait qu'un point focal veut dire quelque chose.
5. **Règle l'intensité juste à côté du disque** : un posé à plus de 28 px du
   disque règle la valeur, un posé plus près déplace le disque. Aucun mode à
   armer — c'est la distance qui tranche.
6. **Échap** : le disque disparaît avec le mode.
7. **Lueur + Bruit ensemble** : la lueur est calculée AVANT le bruit (sinon
   chaque grain clair allumerait son propre halo et l'image scintillerait).

### Les arbitrages, et deux constats de source

1. **« Burn » n'assombrit RIEN.** Le handbook est explicite : *« Burn :
   intensité du Bloom »*. Le nom suggère le contraire ; on suit la source
   (leçon n°82) et le libellé de l'infobulle le dit, pour que personne n'aille
   chercher un assombrissement qui n'existe pas.
2. **⚠️ AMBIGUÏTÉ DE SOURCE, laissée ouverte comme question de gate.** Le
   handbook décrit DEUX réglages qui parlent tous deux des tons touchés : le
   curseur principal (« % bas = seules les zones claires ; % élevé = la lueur
   s'étend aux tons sombres ») **et** Transition (« 0 % = tous les tons ; vers
   la droite = réduit le Bloom sur les tons sombres/moyens »). Les deux disent
   presque la même chose, en sens inverse, et la source ne dit pas comment ils
   se composent. Retenu ici : **un seul seuil**, dont le curseur principal règle
   la POSITION et Transition la DURETÉ du bord. Ce n'est pas de la parité, c'est
   un choix — à confirmer ou corriger au gate.
3. **La lueur est en unités MONDE** (elle émane de l'encre), la **netteté en
   pixels d'écran** (elle traite des voisins). Les deux exceptions sont nommées
   là où elles naissent, pas déduites d'une règle générale.
4. **Le disque POSE, il n'incrémente pas** : désigner un point n'est pas
   l'ajouter à un point précédent. Reprendre le geste repart donc de là où le
   disque est.
5. **Rayon de prise : 28 px.** Assez pour une cible tactile confortable (le
   disque fait 22 px), assez petit pour régler l'intensité juste à côté sans
   déplacer le foyer. Le conflit de gestes est tranché par la DISTANCE, jamais
   par un mode — rien à armer, rien à désarmer.
6. **Place dans l'ordre moteur** : `… netteté → bloom → chroma → bruit`. La
   lueur après la netteté (sinon on affûterait un halo) et **avant le bruit**
   (sinon le seuil verrait des grains clairs isolés et allumerait une lueur
   autour de chacun — une image qui scintille). L'aberration après la lueur :
   c'est un défaut d'OBJECTIF, il s'applique à l'image formée, halo compris.

### Le banc, JOUÉ (vrai Chrome, GPU Apple M2, frames pilotées)

- **Empreintes distinctes** : rien `3624668345` · lueur `2398464432` ·
  aberration `1237442710` · lueur+bruit chaînés `3307727172`. **Retrait au bit**
  dans les deux cas (`3624668345`). Bloom = **6 passes GPU**.
- **LE DISQUE, au geste souris réel** : visible à l'ouverture, centré
  (`translate(720px, 450px)`) ; un glissé écrit **les DEUX canaux**
  (`foyerX 0 → 260`, `foyerY 0 → 140`) et le disque suit **exactement**
  (`translate(980px, 590px)` = 720+260, 450+140) — il POSE, il n'incrémente pas.
- **ANCRAGE MONDE DU FOYER, prouvé par une sonde qui SÉPARE** : après un pan de
  +120 unités monde, le disque passe de `980px` à `860px`, soit −120 px écran.
  Un disque ancré à l'écran n'aurait pas bougé. (C'est la sonde séparante que la
  9.6 avait manquée sur le bruit, appliquée du premier coup ici.)
- **Sortie** : à la fermeture du mode, le disque n'a plus la classe `montre`.
- **Carte à deux effets** : `fxDoc()` porte la lueur ET l'aberration avec son
  foyer — donc `layer-fx` les rend, la persistance et le `.encre` les
  transportent, sans une ligne écrite pour ça.
- **Zéro erreur de page.** Les égalités de document passent par `fxDoc()`.

### Réserves

- **PROMESSE À MOITIÉ TENUE, et c'est moi qui l'avais faite.** J'avais annoncé
  en T6 que `PasseCombine` resservirait « telle quelle » au Bloom. `PasseFlou`,
  oui. `PasseCombine`, **non** : la netteté ajoute une DIFFÉRENCE (`o − f`), la
  lueur ajoute la transformée elle-même (`f`). Il a fallu un uniforme de mode.
  La structure resservait, la formule non — l'annonce était un uniforme trop
  optimiste.
- **La lueur ne déborde pas de la silhouette du calque.** Son alpha est celui de
  l'original, donc le halo s'arrête au bord de l'encre au lieu de rayonner dans
  le vide. Le corriger demanderait de laisser le bloom ÉCRIRE de l'alpha, donc
  d'agrandir la silhouette du calque — ce qui change ce que les calques écrêtés
  du dessus voient. Même chose pour l'aberration. À arbitrer, pas décidé ici.
- **Le régime Displace est exposé par un canal 0/1** comme Single/Multi du
  bruit — même divergence d'habillage, même raison (la coquille n'a pas de
  bouton).
- **Le foyer est borné à ±100 000 unités par les bornes de canal, et l'écrêtage
  est MUET en plein glissé.** Il est acceptable parce que le rebasage d'origine
  flottante garde les coordonnées monde petites — on n'atteint pas cette borne
  en travaillant. Mais c'est la même famille que l'arrondi qu'on vient de
  retirer : **une porte de CURSEURS réutilisée pour une POSITION**. Un curseur a
  des bornes qui veulent dire quelque chose ; une position du monde n'en a pas,
  et quand elle en reçoit, elle se tait en les touchant. À rouvrir si un jour un
  disque doit se poser loin.
- **Non joués** : budgets à 100 000 traits, aller-retour disque/`.encre` au geste
  réel, `?legacy=1`, point à cheval, export. La 9.6 les avait ; la 9.7 hérite du
  socle mais ne les a pas rejoués.

## Tranche 9.8 — Flou de perspective + Trame + Glitch

**Ce qui est livré** : le **flou de perspective** (radial autour d'un disque
déplaçable, régimes Positional et Directional), la **trame d'imprimerie**
(Full Color / Screen Print / Newspaper) et le **Glitch** (Artifact / Wave /
Signal / Diverge, plus un Zoom commun).

### Les gestes à jouer

1. **Flou de perspective** : ouvre-le, un **disque** apparaît. Glisse-le pour
   poser l'origine du rayonnement, puis monte « Amount » : la trainée part du
   disque et s'allonge en s'en éloignant.
2. **Bascule « Directional »** : la trainée suit un axe unique au lieu de
   rayonner. La direction se règle à part.
3. **Trame** : les trois modes changent vraiment l'image — **Full Color** garde
   les couleurs du fond, **Screen Print** laisse passer le blanc entre les
   points (l'encre cède), **Newspaper** est en niveaux de gris.
4. **Zoome sur une trame** : les points GROSSISSENT, comme quand on approche le
   nez d'une affiche imprimée. C'est le prix de l'ancrage au dessin — voir
   l'arbitrage 2.
5. **Trois effets ensemble** (flou + lueur + trame) : ⌘Z les retire **un par
   un**, dans l'ordre inverse de la pose.

### Les arbitrages

1. **Le pari du disque de la T7 est GAGNÉ.** Le flou de perspective déclare
   `disque: { x: 'foyerX', y: 'foyerY' }` et **rien d'autre n'a été écrit pour
   lui** : overlay, saisie, rayon de prise, canal continu, resynchronisation à
   l'ouverture, undo, persistance, `.encre` — tout a suivi. Vérifié au diff :
   les seules lignes de la tranche qui mentionnent le disque sont les lignes de
   DÉCLARATION du nouvel effet ; aucun site de lecture n'a bougé.
2. **La trame est en unités MONDE**, et la question s'est posée dans les deux
   sens. Une trame d'imprimerie est une propriété du TIRAGE, donc de la vitre —
   c'est l'argument pour l'ancrer à l'écran, comme la netteté. Mais chez nous le
   tirage n'a pas de taille unique : le même document sort en PNG à ×1 comme à
   ×4, et une trame ancrée à l'écran donnerait **deux images différentes** — des
   points quatre fois plus fins à ×4, c'est-à-dire une autre œuvre, pas la même
   en plus grand. La netteté a déjà dû s'annoncer au panneau d'export pour bien
   moins que ça. Ancrée au monde, la trame ne nage pas au pan et sort identique
   à toutes les tailles. **Prix : zoomer grossit les points.**
3. **Pas de pyramide sur le flou de perspective** : son noyau n'est pas
   séparable (chaque pixel a sa direction et sa longueur), donc 12 taps fixes le
   long du rayon. Coût constant ; qualité qui se dégrade quand la trainée
   devient très longue — les taps espacés finissent par se lire comme des
   copies fantômes.
4. **Place dans l'ordre moteur** : `persp` **avec les flous** (il étale la
   matière, et tout ce qui réagit au contenu doit la voir déjà étalée) ; `trame`
   **en dernier, après le bruit** (une trame IMPRIME l'image finie ; la poser
   avant le bruit ferait bruiter les points eux-mêmes et casserait la régularité
   qui la fait lire comme une trame).

### Le banc, JOUÉ

- **SIX empreintes distinctes sur six** : rien `3624668345` · perspective
  Positional `3171430652` · Directional `1846196678` · trame Full Color
  `3406059770` · Screen Print `3981858296` · Newspaper `2933106890`.
  **Retrait au bit** (`3624668345`).
- **Le disque sur la NOUVELLE passe**, séquence de la T7 rejouée : ouverture au
  centre `translate(720px, 450px)` → pose `translate(700px, 360px)` (foyer
  `−20,−90`) → Appliquer → **réouverture `translate(700px, 360px)`** → zoom ×2 →
  `translate(680px, 270px)` (exact) → **caché à la fermeture**.
- **Chaîne à trois étages** (flou T5 + lueur T7 + trame T8) : description
  « flou gaussien 8 u + lueur 50 % (taille 10 u) + trame 6 u », et ⌘Z retire
  **un étage à la fois** — `["flou","bloom"]` → `["flou"]` → `[]` — avec retour
  **au bit** à l'image sans effet.
- **Zéro erreur de page.** Les égalités passent par `fxDoc()`.

**LE DÉFAUT QUE CE BANC A TROUVÉ** : à la première mesure, **Full Color et
Screen Print rendaient la MÊME empreinte**. Ma branche Screen Print était un
maximum entre la sortie et zéro sur des valeurs déjà positives — une branche
MORTE. Deux modes sous deux noms, une seule image : l'onglet annonçait un état
que le rendu ne produisait pas (leçon n°83), et le succès était indiscernable de
l'échec (n°64). La différence entre les deux modes est portée par l'**ALPHA**
(hors des points l'encre CÈDE), pas par le RGB — elle ne pouvait pas exister
sans y toucher.

### Réserves

- **LA PROMESSE « `PasseSeuil` RESSERVIRA AU GLITCH » N'EST PAS TENUE**, et
  c'est la seconde fois que j'annonce une réutilisation qui ne vient pas. En T7
  j'avais prédit « isole une bande de TONS » ; le glitch, lui, sélectionne par
  **POSITION** — des bandes, des blocs, une ondulation — jamais par luminance.
  `PasseSeuil` n'a donc rien à y faire, pas même sous un uniforme de mode. La
  leçon est sur moi : une brique ne se déclare réutilisable qu'après l'avoir
  réutilisée, et deux prédictions sur trois se sont révélées optimistes
  (`PasseCombine` à moitié, `PasseSeuil` pas du tout ; seule `PasseFlou` a
  tenu, trois fois).
- **Ce qui A été partagé, en revanche** : le **hachage**, extrait en une
  constante GLSL unique (`HASH_GLSL`) désormais lue par le bruit de la T6 et par
  le glitch. Deux hachages auraient été deux champs aléatoires divergeant au
  premier ajustement de constante, sans que rien à l'écran le dise. **Extraction
  prouvée NEUTRE** : le bruit rend `969802052`, exactement son empreinte de la
  T6.
- **La trame grossit au zoom** (arbitrage 2), divergence assumée avec Procreate.
- **Le flou de perspective n'a pas de pyramide** (arbitrage 3) : trainée très
  longue = copies fantômes.
- **Non joués** : budgets à 100 000 traits, `?legacy=1`, point à cheval, export,
  aller-retour disque/`.encre` au geste réel.
- **Mon banc s'est trompé une fois de plus, et c'est instructif** : il appelait
  `ajustOuvrir('flou')` — le nom de la PASSE — là où la clef d'EFFET est
  `'blur'`. L'assertion de portée exigée par le protocole (« `fxDoc` porte bien
  la passe ») a échoué bruyamment au lieu de mesurer une image fausse. C'est le
  quatrième faux rouge de la vague venu de l'instrument, et le premier que le
  protocole attrape tout seul.

### Addendum 9.8 — le Glitch, joué

- **QUATRE TYPES DISTINCTS, plus le Zoom commun** : Artifact `1199700711` ·
  Wave `37399572` · Signal `3852983188` · Diverge `3927134527` · Artifact au
  Zoom 30 `8426476` — **6 empreintes distinctes sur 6** avec l'image nue.
  **Retrait au bit.**
- **ALÉA DÉTERMINISTE, prouvé** : deux captures du même état, à six frames
  d'écart, rendent la même empreinte (`1199700711`). Aucun générateur de hasard
  n'est appelé dans une passe — le champ vient du hachage partagé, évalué en
  coordonnées monde. Sans cette propriété, ni l'export ni la moindre mesure ne
  voudraient dire quoi que ce soit.
- **`?legacy=1`** : le glitch est visible (`3624668345` → `1199700711`) et
  s'annule **au bit**.
- **Budgets à 100 000 traits** : tick médian **0,1 ms**, pire **0,3 ms**,
  `compose` **0,2 ms** — avec le glitch seul comme avec glitch + trame
  chaînés. **Plat**, et très en deçà de 8,33 ms.
- **Zéro erreur de page.** Assertion `fxDoc` après chaque pose.

**⚠️ UNE MESURE QUI MÉRITE D'ÊTRE NOMMÉE** : la séquence complète de pose sur
100 000 traits (ouvrir + régler + appliquer) prend **124 ms** vue depuis le
banc. Ce n'est pas la passe — elle coûte 0,2 ms — c'est `cible()`, qui parcourt
les 100 000 traits pour construire la liste d'ids et le tableau des couleurs de
base. **La voie R n'a besoin d'aucun des deux** : un effet de rendu ne touche
aucun trait, il lui faut seulement l'identité du calque et de quoi refuser
proprement. Elle paie donc un coût de la voie V qu'elle n'utilise pas. Ni un
bug ni un blocage (c'est une fois, à l'ouverture, hors chemin de frame), mais
c'est du gaspillage mesuré, et il grandira avec les documents. Le chiffre inclut
aussi les allers-retours du harnais, donc c'est une borne HAUTE.

### Addendum 9.8 ter — l'onglet qui ne régénérait pas (défaut de la T6, fermé)

**Basculer un onglet de MODE en cours d'aperçu ne changeait pas un pixel.** On
cliquait « Ridges », l'onglet disait Ridges, et l'image montrait Clouds —
jusqu'à ce qu'on touche un curseur sans rapport, qui rattrapait le mode au
passage. Présent depuis la T6, relevé par la relecture adverse.

La cause est un commentaire devenu faux : `ajustOnglet` portait « changer
d'onglet ne modifie AUCUNE valeur, d'où l'absence de `generation()` ici ».
C'était vrai jusqu'à la T5 (une plage de Balance et une courbe choisissent ce
qu'on a SOUS LA MAIN), et la T6 l'a rendu faux en introduisant `ongletCanal` :
le mode du bruit, le type du glitch et le mode de la trame descendent, eux, dans
le réglage. **Leçon n°83 au produit** : l'état était appliqué, il n'était pas
visible.

**Fermé par la DÉCLARATION, pas par une liste d'effets** : un effet qui déclare
`ongletCanal` régénère au changement d'onglet ; les autres n'ont rien à
re-rendre. Un effet futur hérite du bon comportement en déclarant — ou non.

**Mesuré** (octets pleins différents, fenêtre de mesure **hors de la barre**) :

| bascule d'onglet, sans toucher un curseur | octets changés | attendu |
|---|---|---|
| Bruit : Clouds → Ridges | **17 595** | ≫ 0 |
| Glitch : Artifact → Wave | **6 495** | ≫ 0 |
| Courbes : Gamma → Rouge | **0** | 0 |
| Balance : Ombres → Hautes lumières | **0** | 0 |

Les deux dernières lignes sont la contre-preuve : la distinction est au bon
endroit, un onglet d'éditeur pur ne re-rend toujours rien.

⚠️ **Ma première mesure des contre-preuves était FAUSSE** : ma fenêtre de
capture englobait la **barre du mode**, donc je mesurais le graphe des courbes
qui se redessine (29 790 octets) et j'aurais conclu à une régression. La fenêtre
est désormais dérivée du rect vivant de la barre, sous elle. Une sonde qui
inclut l'interface mesure l'interface.

## Tranche 9.9 — Le masque d'effets (mode Pencil)

> ⚠️ **Le titre de cette section a changé, et la phrase qui suivait aussi.** Elle
> disait « cœur livré, geste NON » — c'était vrai à l'heure où le cœur a été
> écrit, et faux depuis que le geste l'a rejoint dans le même commit de tranche.
> Une section qui annonce un manque comblé est un indicateur qui ment ; le
> détail du geste est en **addendum 9.9 bis**, à la fin de cette section.

**Ce que le cœur livre** (première moitié de la tranche, écrite en premier) : la
matière du masque et sa mécanique. **Ce que le geste livre** (seconde moitié,
autre implémenteur) : les quatre boutons et le pinceau qui la rendent
atteignable à la main. Les deux sont dans la tranche.

**Ce qui est livré** : un calque porte un **masque d'effets** fait de TRAITS
(polylignes + rayon, en unités monde — la même matière que l'encre), rasterisé
en couverture à l'échelle de la vue, qui module **toute la chaîne d'effets** du
calque. Persisté (meta + `.encre`), comparé par la fusion, inversable.

### Les arbitrages

1. **Des traits, jamais un raster persisté.** Sur un zoom de 10¹², une image
   cuite est fausse partout ailleurs. L'ardoise de couverture vit à l'échelle de
   la vue et ne quitte jamais la mémoire.
2. **UN masque par CALQUE**, pas par passe : une ardoise au lieu de quatre, un
   seul geste, une phrase explicable. **Prix : flouter une zone et bruiter
   l'autre demande deux calques.** → question de gate.
3. **Le masque module la chaîne UNE FOIS, en fin de parcours** (`mix(original,
   chaîne, couverture)`) et non passe par passe : pour un masque de calque, le
   résultat est identique et le coût divisé par le nombre d'effets.
4. **Le neutre du masque est « pas de masque », et il vaut EFFET PLEIN** —
   surtout pas « rien ne passe ». Un masque vide qui éteindrait les effets
   ferait disparaître le travail au premier trait de gomme de masque.
5. **Voie R seulement.** La voie V sous masque demanderait de recolorer une
   PARTIE d'un trait, donc de le découper (leçon n°56, chantier reverté une
   fois) ; par recouvrement de trait entier, elle donnerait un bord dur sous une
   brosse douce — un mensonge d'outil. → question de gate.
6. **Mini-tessellateur dédié** : `tessellateStroke` produit un ruban destiné à
   être VU (fuseaux, streamline, LOD, pression) ; une couverture n'a besoin
   d'aucun des quatre, et le critère de qualité y est tout autre.

### Le banc, JOUÉ

| | empreinte | |
|---|---|---|
| sans effet | `3624668345` | |
| effet plein, sans masque | `4065818809` | |
| **masque VIDE** | **`4065818809`** | **= effet plein — le neutre tient** |
| masque partiel | `2193669412` | ≠ plein et ≠ rien |
| masque inversé | `2041449287` | ≠ partiel |
| **masque retiré** | **`4065818809`** | **= effet plein AU BIT** |

**BUDGET PENDANT UN PAN VIVANT** (90 frames de caméra en mouvement continu,
masque de **40 traits**, re-rasterisation à chaque frame) : médiane **0,5 ms**,
p90 **1,0 ms**, pire **2,4 ms**. **0 frame > 8,33 ms.** C'est cette mesure qui
tranche le point 8 de ma note : **l'ardoise en espace ÉCRAN suffit**, le repli
« ardoise ancrée monde » n'est pas nécessaire.

**Un défaut trouvé au banc, corrigé** : retirer le masque laissait le drapeau
« Inverser » armé — reposer un masque plus tard l'aurait rendu inversé sans que
personne l'ait demandé, avec un bouton allumé sur un état qu'on croyait effacé.
Le retrait efface l'inversion.

### Ce qui N'EST PAS livré

- ~~Le geste de peinture~~ — **LIVRÉ depuis, addendum 9.9 bis.** La ligne est
  barrée plutôt que retirée : elle date de l'heure où le cœur seul existait, et
  la garder montre l'ordre dans lequel la tranche s'est écrite.
- Voie V sous masque ; masque par passe ; masque partagé entre calques.

### Addendum 9.9 — le masque est ANNULABLE

L'op `layer-fx-masque` est écrite : les deux états, avant et après, **undo par
RE-SWAP** — jamais une opération inverse rejouée (doctrine de `transform` et de
`recolor`). Op SÉPARÉE de `layer-fx` et non un élargissement : le masque a un
autre cycle de vie (il se peint trait par trait, là où un réglage se glisse), et
un engagement qui doit rendre les deux ensemble les réunira dans un `batch` — le
type existe déjà pour « un pas d'annulation, deux écritures ».

L'écrivain capture l'état d'avant **par COPIE** et non par référence : invariant
jumeau de celui écrit à `fxEngager` (« l'historique aliase »), et quelques
dizaines de points copiés ferment la question définitivement.

**Mesuré** — deux masques posés l'un après l'autre, puis ⌘Z ⌘Z ⇧⌘Z ⇧⌘Z :

| étape | empreinte | traits |
|---|---|---|
| effet plein | `4065818809` | 0 |
| masque 1 | `2193669412` | 1 |
| masque 2 | `3703314904` | 2 |
| ⌘Z | **`2193669412`** | 1 |
| ⌘Z | **`4065818809`** (au bit) | 0 |
| ⇧⌘Z | **`2193669412`** | 1 |
| ⇧⌘Z | **`3703314904`** | 2 |

Chaque pas rend exactement l'image et le compte de son étage. Zéro erreur.

### Addendum 9.9 bis — LE GESTE, livré (seconde moitié de la tranche)

Quatre boutons dans la barre du mode, **pour les effets de rendu seulement** :
**Régler** (le défaut, comportement intégral d'avant), **Peindre** (icône
sparkle, SVG original), **Gomme**, **Inverser**. Un effet de couleur n'affiche
aucun des quatre — il n'a pas de masque.

**Les gestes à jouer**

1. **Ouvre un flou** (~15) sur un dessin, puis clique **Peindre**. Le bouton
   s'allume, la ligne d'aide de la barre change de phrase. Peins sur la moitié
   gauche : **la netteté doit revenir sous ta pointe pendant le trait**, pas au
   relâché. C'est le point de ressenti de la tranche.
2. **Appuie fort, puis léger, dans le même trait** : la bande doit grossir et
   maigrir visiblement (2,3× entre l'effleuré et l'appuyé — leçon n°18, une
   réponse subtile n'existe pas pour la main).
3. **Gomme** : reprends une partie de ce que tu viens de peindre, le flou revient
   là. **Inverser** : tout bascule, le bouton s'allume ; re-clic, ça revient.
4. **Échap une fois** : tu restes dans le mode, en Régler, ta peinture est là.
   **Échap deux fois** : le mode s'annule et **le masque d'ouverture revient** —
   ce que tu as peint pendant la session disparaît (il était transitoire).
5. **Recommence, Appliquer, puis UN SEUL ⌘Z** : le flou et le masque doivent
   partir **ensemble**. ⇧⌘Z les remet.
6. **Deux gestes tordus** : peindre de la main droite et taper **Annuler** de la
   gauche sans lever le stylet ; et **zoomer à la molette pendant** qu'on peint
   (le trait doit rester sous la pointe, son épaisseur suivre l'échelle du
   dessin). Puis : **peins, applique, et fais tourner le canevas** — la zone
   masquée doit tourner avec le dessin.
7. **Ouvre un effet de COULEUR** (Teinte/Saturation) : aucun des quatre boutons.

**Les arbitrages du geste**

7. **Le sous-mode décide, jamais la distance.** Le pinceau est testé avant le
   disque : en Peindre, le posé peint où qu'il tombe. Le disque reste **dessiné**
   (il dit toujours où est le foyer) mais n'est plus **saisissable**. Deux
   arbitres pour un même posé auraient fait une zone de 28 px où le pinceau ne
   peint pas, sans que rien ne le dise.
8. **Rayon fixe de 26 px écran × pression** (40 % → 100 %), converti en unités
   MONDE au posé : le masque zoome donc avec le dessin, comme un rayon de flou.
   Pas de curseur de taille. → question de gate.
9. **La pression DÉCOUPE le trait** : un `MasqueTrait` ne porte qu'un rayon,
   donc suivre la pression impose de commencer un morceau neuf quand elle
   change. Quantifié par pas de 12 % (le bruit de main ne le déclenche plus),
   chaque morceau repart du dernier point posé — sinon la bande se romprait.
10. **Échap remonte d'un cran** (Peindre → Régler, mode ouvert), puis annule au
    second appui. C'est l'ordre des modes empilés, et la ligne d'aide l'annonce.
11. **Deux refus annoncés** : la **gomme sur masque vide** (elle éteindrait
    l'effet PARTOUT au lieu d'en retirer une zone — la couverture part d'une
    ardoise noire dès qu'un trait existe) et l'**inversion d'un masque vide**.

**Le banc du geste, JOUÉ** — 12 sections Playwright, **0 erreur de page**.

| ce qui est mesuré | le chiffre |
|---|---|
| 3 traits au pointeur | masque **1→2→3 traits, 19→38→57 points**, image différente après chacun |
| bouton actif | fond calculé **`rgb(47,110,224)`** contre `rgb(42,42,46)` au repos (état prouvé AU RENDU, leçon n°83) |
| Appliquer puis **un seul ⌘Z** | image + carte + masque rendus **au bit** ; ⇧⌘Z les rend |
| gomme au pointeur | 4 traits (76 pts) → 6 traits (114 pts), image dans l'autre sens |
| annulation du mode | masque d'ouverture rendu **au bit** (3 traits de session disparus) |
| pression 0,05 → 1 | **9 morceaux**, rayons 11,18 → 25,38 (**2,27×**), monotones et **continus** |
| pression constante | **1 seul trait** (le découpage ne part pas sur du bruit) |
| coût d'un tick en peignant | médiane **0,5 ms**, pire **1,1 ms** (30 segments) |
| `?legacy=1` et `?seed=8000` | cycle complet vert des deux côtés |

**Six contre-preuves**, chacune remise ensuite (leçon n°75) : sans la
restauration à l'annulation → `{image:false, masque:false}` ; sans le pas
autonome → `{false,false}` ; sans la garde « le mode a pu se refermer sous le
doigt » → masque et image faux dès la fermeture ; sans le solde du trait avant
« Inverser » → l'inversion s'éteint au segment suivant ; mémo de l'ardoise à un
seul point → la rotation n'invalide pas ; filtre du `.encre` valeur par valeur →
`n:5, pair:false`.

**Les quatre correctifs de la garde sur le cœur, tous fermés dans la tranche** :
(1) le masque peint puis **ANNULÉ** restait sur le calque — aucune op poussée
(transitoire, voulu) et `ferme` ne restaurait pas : un état engagé en silence,
sur la vague dont l'arbitrage est « rien ne s'engage en silence » ; la quatrième
réparation d'annulation rejoint ses trois sœurs (disque, tuiles, vignette). Le
geste a trouvé son **symétrique** en chemin : « Appliquer » quand SEUL le masque
a changé sortait par « réglage inchangé » en laissant la peinture au document,
sans undo. (2) le mémo de l'ardoise déclarait l'angle sans jamais l'écrire ni le
lire — à `camera.x = y = 0` (l'état courant), tourner le canevas laissait le
masque dans son orientation d'avant : fermé par un **second point projeté**.
(3) `memeMasque` **recopiait** la formule de `masqueSignature` sous un
commentaire qui invoquait la leçon n°66 en la commettant : extraite en une
fonction, appelée des deux côtés. (4) le filtre de points du `.encre` n'écarte
plus des NOMBRES mais des **POINTS entiers** — filtrer valeur par valeur
décalait la phase (l'abscisse du point suivant devenait son ordonnée) là où la
parité seule n'aurait fermé que le symptôme. Plus un mineur de delta :
`masqueVersion` ne connaissait pas la **bascule de document** (`restoreAll`).

---

## DOSSIER DE GATE — vague 9 (2026-08-01) — la vague est complète, à toi

**Neuf tranches sur neuf**, tip `73a8456` sur `vague9-adjustments`, `main`
intact. Aucun arrêt pour test manuel, filet technique entier à chaque tranche
(garde adverse bloquante, banc réel, un commit par tranche). **Le gate global
couvre les vagues 4 → 9** ; rien ne merge sans ton « c'est bon ».

Ce que la vague livre, en une ligne : le bouton **Ajustements**, verrouillé
depuis le premier jour, s'ouvre sur **deux familles d'outils qui ne sont pas de
la même nature** — et c'est l'arbitrage-mère que tu juges à l'usage.

- **Voie V, tranches 1 → 4** (Teinte/Saturation/Luminosité, Balance des
  couleurs, Inverser, Courbes, Carte de dégradé) : elles **réécrivent la couleur
  de tes traits**. Nettes à ×10 000, annulation exacte au bit, export juste.
- **Voie R, tranches 5 → 9** (Flou, Flou de mouvement, Netteté, Bruit, Lueur,
  Aberration, Flou de perspective, Trame, Glitch, + le **masque**) : ce sont des
  **effets de rendu vivants**, attachés au calque, recalculés à chaque échelle.
  Un flou ne se re-tessellise pas — aucun logiciel ne sait faire ça.

### Le bilan de la garde adverse, sur les neuf tranches

**Deux formes de défauts ont couvert toute la vague.** Aucune n'est une faute de
calcul ; les deux sont des fautes de *portée*, et les nommer vaut mieux que les
compter.

1. **« Un état capturé qui survit à son sujet »** — index de nœud (T3), rect
   périmé côté produit ET côté sonde (T3), index de pastille (T4), mémo de
   l'ardoise aveugle à la rotation (T9), `masqueVersion` aveugle à la bascule de
   document (T9). À chaque fois : quelque chose a été mémorisé, puis le sujet a
   changé sans que le mémo l'apprenne.
2. **« Une dérivation qui rate une porte d'entrée »** — `fxPorteEffet` (T6),
   `ajustEmpreinte` (T8), `masqueVersion` encore (T9, qui appartient aux deux
   familles). À chaque fois : une règle juste, appliquée à tous les chemins
   connus, et un chemin d'entrée oublié.

**Zéro défaut dans le chemin pointeur→pixel du dessin** sur les neuf tranches :
tout ce que la vague ajoute sort sur une comparaison de booléen tant qu'aucun
ajustement n'est ouvert.

### Ordre de passage conseillé

L'ordre du fichier n'est pas l'ordre de test. Celui-ci va du **réversible au
définitif**, et de la **couleur** (que tu peux juger sur un trait) au **rendu**
(qu'il faut juger en zoomant et en dézoomant).

| # | Bloc | Gestes | Pourquoi ici |
|---|---|---|---|
| **0** | **LE NEUTRE** (en tête de fichier) | ses **5** points | Menu jamais ouvert : le trait doit être celui de la vague 8. Si l'existence de la vague change le ressenti du trait, **tout s'arrête là** |
| 1 | **9.1 — Coquille + HSB** | 15 gestes | Le socle de tout : le mode nommé, l'aperçu, les quatre sorties, le refus de ⌘Z. Les huit tranches suivantes héritent de ces gardes — si la coquille te gêne ici, elle te gênera partout |
| 2 | **9.2 — Balance + Inverser** | 8 gestes | Même coquille, deux formes qu'elle ne portait pas : neuf canaux en trois plages, et un effet **sans neutre** (ouvrir Inverser, c'est déjà demander l'inversion) |
| 3 | **9.3 — Courbes** | 10 gestes | Premier éditeur (graphe, 11 nœuds, histogramme). Le geste **6** porte une question de confiance : l'histogramme **ne bouge pas** pendant qu'on règle, et c'est voulu |
| 4 | **9.4 — Carte de dégradé** | 12 gestes | Second éditeur, et le seul qui ouvre un **sélecteur de couleur par-dessus le mode** (gestes 11-12 : Échap et changement de préréglage pendant qu'il est ouvert) |
| 5 | **9.5 — Flou** | 16 gestes | **La bascule de la vague** : à partir d'ici, l'effet vit sur le calque et se recalcule. Les gestes **7** et **8** sont les deux pièges nommés au cadrage (le flou au dézoom, le grain à fort zoom) |
| 6 | **9.6 — Motion / Netteté / Bruit** | 8 gestes | Le multi-effets : plusieurs passes sur un calque, ⌘Z qui en retire **une**, la pastille qui les retire **toutes en un pas** |
| 7 | **9.7 — Lueur + Aberration + le disque** | 7 gestes | Le disque manipulable : un **point du monde**, pas un curseur. Gestes **3-6** = le pose, il reste sur le dessin en panant, et il meurt avec le mode |
| 8 | **9.8 — Perspective / Trame / Glitch** | 5 gestes | Les trois plus spectaculaires, et le geste **4** porte l'arbitrage assumé de la vague : la trame **grossit au zoom** |
| 9 | **9.9 — Pencil (le masque)** | 7 gestes (addendum 9.9 bis) | En dernier parce qu'il se juge sur des effets déjà familiers : peindre OÙ l'effet s'applique |

Chaque bloc est autonome et peut s'étaler sur plusieurs sessions — à condition
de refaire **le point 0** à chaque reprise.

### Les trois choses à regarder même si tu manques de temps

1. **Le neutre** (5 points). La vague touche le composite ; le banc dit
   bit-identique, ton doigt tranche.
2. **Le flou au dézoom** (9.5, geste 7). En vue lointaine ce sont les **tuiles**
   qui affichent, et elles ne portent pas les effets : la limite est bornée,
   écrite, et l'export la refuse plutôt que de mentir. C'est la réserve la plus
   structurante de la vague — à voir de tes yeux avant de dire oui.
3. **Peindre le masque** (9.9, gestes 1-3). C'est le seul endroit de la vague où
   ta main entre dans le rendu ; la couverture doit se poser **sous la pointe**.

### Le parcours, tranche par tranche

Neutre, sans jugement : ce que tu fais, ce que tu dois voir. Le détail complet
est dans chaque section ci-dessus ; ceci est le chemin court.

**9.1 — Coquille + HSB.** Ouvre le menu et ressors sans rien toucher (le
document est intact, ⌘Z n'a rien à annuler). Ouvre HSB, glisse la saturation à
fond à gauche (ton dessin se désature **sous la pointe**). Maintiens
« Aperçu » (l'avant revient tant que tu tiens). Échap (les couleurs reviennent
exactement). Essaie ⌘Z pendant que le mode est ouvert (il doit **refuser en le
disant**). Verrouille le calque et rouvre (le refus se nomme).

**9.2 — Balance + Inverser.** Pose +100 sur « Ombres » d'un dessin qui a du
sombre et du clair (seules les zones sombres bougent). Pose le même +100 sur les
trois plages (le résultat doit différer d'un +100 unique). Ouvre Inverser
(l'aperçu est **immédiat**, il n'y a rien à régler). Applique, rouvre, applique
encore (tu retrouves ton dessin de départ).

**9.3 — Courbes.** Tire une courbe en S sur Gamma (contraste). Passe à l'onglet
Rouge et tire vers le haut (dominante chaude). Ajoute des nœuds jusqu'au refus
(le douzième est **refusé en le disant**). Prends un nœud et relâche-le **hors du
graphe** (il est supprimé). Regarde l'histogramme pendant que tu règles : **il
ne bouge pas**, il montre l'avant. Applique, ⌘Z, ⇧⌘Z.

**9.4 — Carte de dégradé.** Passe les huit préréglages (chacun change le dessin).
Tape la bande pour ajouter un point, tape une pastille pour ouvrir le sélecteur
de couleur. Traîne un point sur un autre, relâche un point hors de la bande (il
est retiré). Descends à deux points (le troisième retrait est refusé).
**Échap pendant que le sélecteur est ouvert** : les deux doivent se fermer
proprement.

**9.5 — Flou.** Ouvre-le, glisse lentement (le calque se dissout sous la
pointe). Regarde la pastille dans le panneau de calques. ⌘Z / ⇧⌘Z (le flou part
et revient **avec son rayon**). **Dézoome jusqu'au champ lointain puis rezoome**
(le flou n'est pas dans les tuiles — limite écrite, et l'export d'une vue dense
**refuse** plutôt que de sortir une image fausse). **Zoome à fond dans une zone
floutée** (à quel zoom vois-tu le grain ?). Dessine **sur** un calque flouté (ton
trait naît flou). Essaie de **fusionner** deux calques aux effets différents (le
refus doit nommer les deux).

**9.6 — Motion / Netteté / Bruit.** Glisse **en diagonale** pour le flou de
mouvement (le geste donne direction **et** course). Tourne le canevas
(la trainée reste ancrée au dessin). Pose un flou gaussien **puis** un flou de
mouvement sur le même calque, puis ⌘Z (il retire **le dernier** et laisse
l'autre). Clique la pastille « ≈2 » (elle retire **les deux en un seul pas**).
Passe les onglets du bruit (Clouds / Billows / Ridges : les trois doivent
vraiment changer l'image).

**9.7 — Lueur + Aberration + le disque.** Monte « Burn » sur un dessin qui a des
zones claires. Zoome (la lueur grandit **avec le dessin**). Ouvre l'aberration :
un **disque blanc** apparaît — glisse-le, il se pose là où tu le mets ; pan et
zoom, **il reste sur le dessin** ; règle l'intensité en glissant **à côté** du
disque ; Échap, il disparaît avec le mode. Rouvre : il est **là où tu l'avais
laissé**.

**9.8 — Perspective / Trame / Glitch.** Pose le disque du flou de perspective et
bascule « Directional ». Passe les trois modes de trame (Full Color, Screen
Print, Newspaper). **Zoome sur une trame** : les points grossissent — c'est
l'arbitrage assumé. Pose trois effets ensemble et ⌘Z (ils partent **un par un**,
dans l'ordre inverse).

**9.9 — Pencil.** Voir l'addendum 9.9 bis ci-dessus, gestes 1 à 7 : Peindre au
stylet (la netteté revient sous la pointe **pendant** le trait), pression forte
puis légère, Gomme, Inverser, Échap une fois puis deux, Appliquer + **un seul
⌘Z**, et un effet de couleur pour vérifier que les quatre boutons **n'y sont
pas**.

### Les questions d'arbitrage, rassemblées

Dire « oui », « non » ou « plus tard » suffit ; aucune ne bloque le reste. Les
deux premières engagent une direction, pas un réglage.

| # | La question | Siège |
|---|---|---|
| **A** | **Le masque vit par CALQUE, pas par passe.** Une ardoise au lieu de quatre, un seul geste, une phrase explicable — mais **flouter une zone et bruiter l'autre demande deux calques**. Est-ce le bon compromis, ou veux-tu un masque par effet ? | 9.9, arbitrage 2 |
| **B** | **La voie V n'a pas de masque** (on ne peut pas peindre « la teinte seulement ici »). Le faire exigerait de **découper** les traits (leçon n°56, chantier reverté une fois) ; par trait entier, ça donnerait un bord dur sous une brosse douce — un mensonge d'outil. Tu confirmes le refus ? | 9.9, arbitrage 5 |
| C | **Bruit** : le handbook nomme un **quatrième** type ; trois sont livrés (Clouds / Billows / Ridges). Le quatrième, plus tard, ou jamais ? | 9.6 |
| D | **Lueur** : la source est ambiguë entre un « seuil » et une « Transition » ; **un seul seuil** a été retenu. À juger à l'usage — deux curseurs pour la même idée en font un de trop | 9.7 |
| E | **La lueur est bornée à l'ENCRE** : elle ne rayonne pas dans le vide autour du trait. Corriger exigerait d'écrire de l'alpha là où il n'y en a pas — un autre modèle de composition | 9.7 |
| F | **Écrêter (clipping) sur une base tramée en Screen Print** : le masque suit la **silhouette rendue**, points de trame compris. Conservé tel quel : c'est cohérent (« ce que tu vois est ce qui masque »), mais ça surprend | 9.8 |
| G | **Vignettes du panneau sans effets** : la vignette extrait le calque **avant** ses passes, donc la pastille dit « flou » et l'image ne le montre pas. L'indicateur et l'image se contredisent — à corriger, ou à assumer ? | 9.5, arbitrage 8 |
| H | **Dupliquer un calque perd presque tous ses attributs** (défaut **pré-existant**, que la vague rend seulement plus visible) : seuls le **nom** et le **groupe** sont copiés ; opacité, fusion, Alpha Lock, écrêtage, verrou, Drawing Assist, visibilité — et maintenant les effets et le masque — repartent aux valeurs d'usine. Correctif structurel (copier l'enregistrement entier), pas un correctif de vague | 9.5, réserves |
| I | **L'ordre des passes est figé par le moteur** (`ORDRE_FX`) : on ne peut pas demander « bruite PUIS floute ». Un ordre libre serait une vague à lui seul | 9.6 |
| J | **Bruit, trame et glitch grandissent au zoom** : ils appartiennent au **dessin**, pas à l'écran. Procreate fait l'inverse. Cohérence interne contre parité — les deux sont défendables | 9.8, arbitrage 2 |
| K | **La netteté est en pixels d'ÉCRAN**, seule exception de la vague, et à l'export elle devient des **texels du FICHIER** : la même valeur ne rend donc pas la même image selon la taille d'export. Averti au panneau | 9.6 |
| L | **Tracer sur un calque à effets : le trait les reçoit** (l'effet est vivant, il porte tout le calque). Attendu, ou surprenant ? | 9.5, geste 10 |
| M | **Single / Multi / Additive** (bruit) et **Displace** (aberration) sont des **curseurs 0/1** au lieu de boutons : une porte de curseurs réutilisée pour un choix. Ça marche, mais ce n'est pas la grammaire Procreate | 9.6, 9.7 |
| N | **Le flou de perspective n'a pas de pyramide** : sur une trainée très longue, on voit des **copies fantômes** au lieu d'un continuum | 9.8, arbitrage 3 |
| O | **Le foyer d'un disque est borné à ±100 000 unités** et **écrêté sans le dire** : poser un point focal très loin du dessin le ramène en silence à la borne | 9.7 |
| P | **Le masque : pas de curseur de taille de pinceau** (26 px écran × pression). Suffisant, ou veux-tu viser ? | 9.9 bis, arbitrage 8 |

### Les réserves techniques

- **Le champ lointain ne porte aucun effet.** En vue dense, ce sont les tuiles
  qui affichent ; elles sont cuites sans les passes. Limite **bornée, écrite
  partout où on peut la rencontrer**, et l'**export d'une vue dense refuse**
  plutôt que de sortir une image que le document dément. Fermer ça est un
  chantier de champ lointain (mémoire, cuisson, ordre inter-calques), pas une
  tranche.
- **`cible()` coûte encore à la voie V.** L'ouverture d'un ajustement de couleur
  sur 100 000 traits parcourt le document pour bâtir la liste d'ids et les
  couleurs de base : **16,8 ms**, une fois, hors chemin de frame. La **voie R**,
  elle, ne récolte plus rien depuis la T8 (elle n'en a pas besoin) — c'est ce
  qui a fait tomber l'ouverture d'un effet raster de dizaines de millisecondes à
  zéro. Inchangé pour la voie V, mesuré, non bloquant.
- **`PasseSeuil` : le bilan des promesses de réutilisation.** Trois briques ont
  été déclarées réutilisables en cours de vague ; le bilan honnête est
  **3 / ½ / 0** — `PasseFlou` a tenu (réutilisée trois fois), `PasseCombine` à
  moitié (uniforme de mode), `PasseSeuil` **pas du tout** (le glitch sélectionne
  par POSITION, jamais par luminance). La règle qui en sort : une brique ne se
  déclare réutilisable **qu'après** l'avoir réutilisée.
- **Aucun test au stylet réel ni au tactile** : toute la vague est jouée en
  événements synthétiques. La pression du pinceau de masque, le disque posé du
  doigt pendant qu'un autre doigt navigue, la rotation à deux doigts sous un
  effet : trois cas que seul ton matériel exercera.

### L'outillage, pour les vagues suivantes

Les bancs sont **rejouables** depuis le scratchpad de session
(`banc-ajust-t5` → `t9`, plus `banc-r-morts` — le « morts » de la voie R, qui
balaie **31 canaux + le masque** et vérifie qu'aucun ne rend une image
identique à son neutre). À reconstruire depuis les sections ci-dessus si le
scratchpad a tourné.

**La doctrine de sonde, durcie par six faux rouges** — et sur les six, le
produit était **innocent six fois** :

1. **Une sonde d'interface émet des `PointerEvent`, jamais `.click()`.** Les
   contrôles de ce projet écoutent `pointerdown` **par doctrine** (leçon n°70 :
   un tap d'interface ne doit jamais atteindre les filets `window`). Une sonde
   qui clique mesure un bouton mort et accuse le produit.
2. **Égalités de document par `fxDoc()`, jamais `fx()`** — ce dernier mêle
   l'état du document, un état transitoire et un **chronomètre**, qui ne rend
   jamais deux fois le même nombre.
3. **Tout état construit s'AFFIRME côté produit avant d'être mesuré** (« le
   calque porte-t-il bien cette passe ? »). C'est ce qui a attrapé, tout seul,
   une sonde qui ouvrait `'flou'` — le nom de la PASSE — là où la clef d'EFFET
   est `'blur'`.
4. **Capture et run à blanc d'amorçage** : le premier run après toute
   re-transformation de vite est un transitoire (vu deux fois).
5. **La fenêtre de mesure se dérive du rect VIVANT**, jamais d'un rect figé
   avant un changement de contenu de barre.
