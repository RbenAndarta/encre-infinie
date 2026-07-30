# Tests manuels différés — vague 7 (Galerie, format natif & exports)

> Même régime que les vagues 4→6 (décision Reda 2026-07-29, marathon) :
> aucun arrêt de tranche pour test manuel. CHAQUE tranche committée ajoute
> ici sa section de tests ressentis. Le gate GLOBAL final couvre 4 → N ;
> rien ne merge sur `main` sans le « c'est bon » de Reda.
>
> Branche : `vague7-exports`, chaînée sur `vague6-selections`.

<!-- Chaque tranche ajoute : ## Tranche N — <nom> ; puis une liste numérotée
     de gestes à faire et de ce qui doit être ressenti/vu. -->

## Ce que cette vague change pour toi, en une phrase

Aujourd'hui **rien ne sort du navigateur** : zéro export, aucun format, ton
travail vit dans un unique document IndexedDB local. Après la vague 7, une
image sort, un fichier s'échange, et il y a plus d'un document.

## LE NEUTRE D'ABORD (à faire avant toute section)

Cette vague est presque entièrement **additive** : elle ajoute des sorties,
elle ne touche ni au trait, ni à la caméra, ni au moteur. Le neutre est donc
la promesse principale.

1. Sans rien exporter, dessine 2 minutes. Trait, pression, zoom, undo,
   calques : **RIEN** ne doit avoir bougé depuis la vague 6.
2. Recharge la page. Ton document est là, la caméra est là.
   ⚠️ Point sensible : la vague 7 **touche à la persistance** (multi-document,
   schéma de la base). Si un document se perd au rechargement, tout s'arrête
   là — c'est la leçon n°36, la plus chère du projet.
3. Ouvre un canvas déjà rempli AVANT la vague 7 (ton vrai travail, pas un
   `?seed=`). Il doit s'ouvrir **inchangé**, sans écran de choix qui
   s'interpose, sans trait perdu, sans calque renommé.

## Les ARBITRAGES de la vague (dire oui / non / plus tard suffit)

<!-- Chaque tranche qui tranche en autonomie ajoute sa ligne ici, avec le
     numéro de la section qui la détaille. -->

Quatre décisions ont été prises en autonomie au cadrage (détail et chiffres :
`docs/vague7-tranches.md` §4). Elles sont **appliquées**, pas suspendues — tu
les juges à l'usage.

1. **Un export PNG exporte QUOI ?** (décision B) Le canvas est infini, il n'a
   pas de bord : « le document » au sens Procreate n'existe pas chez nous.
   Retenu : la tranche 1 livre **deux** cadres nommés, « Vue actuelle » et
   « Tout le dessin » (la bbox de ton encre, le même rectangle que `F`). La
   région choisie à la main arrive en 7.8. **À juger** : les deux te suffisent,
   ou l'un des deux est de trop ?
2. **Le fond.** Retenu : la rangée de fond de la 3B.2 décide — cochée → la
   couleur du canvas, décochée → **transparent**. Le damier n'est jamais
   exporté (c'est un affichage, pas un pixel).
3. **Le format natif** (décision C) : un fichier **`.encre`** = manifeste JSON
   + points binaires, compressé. Pas un JSON lisible : sur un document de
   100 000 traits, la variante lisible fait 150-200 Mo de texte et son
   `JSON.parse` est un mur mémoire sur ton MacBook Air 8 Go. **À juger** :
   l'import **remplace** le document courant (une copie de sécurité est prise
   automatiquement avant) — est-ce la bonne sémantique, ou tu attends « ouvrir
   à côté » ?
4. **Bookmarks : l'ancrage** (décision A) — la décision de fond de la vague
   (audit §3.E). Le cadrage a trouvé que **la précision n'est pas le problème** :
   un bookmark absolu est fidèle à 0,0002 px à tout zoom, garanti par l'origine
   flottante. Retenu : ancrage **absolu**. La vraie question est sémantique et
   c'est la tienne : **un bookmark doit-il rester sur le LIEU, ou suivre le
   DESSIN si tu le déplaces ?** (EP suit le dessin. Nous, non — pour l'instant.)
5. **PDF vectoriel : ce qu'on livre vraiment.** Périmètre A (une page, un cadre,
   pas de gomme, blend Normal) chiffré dans le plan. Ce qui ne rentre pas est
   nommé avant d'être codé, pas après.
6. **Ce que les formats vectoriels ne savent pas dire** : ta **gomme** n'a
   d'équivalent ni en SVG ni en PDF (elle est une bande de profondeur, ces
   formats n'en ont pas), et **10 de nos 26 blend modes** n'existent dans aucun
   des deux. Retenu : on exporte quand même, mais **en te le disant, calques
   nommés**. **À juger** : l'avertissement est-il clair, ou faut-il refuser ?

Sept arbitrages de plus, pris en autonomie à la **tranche 7.1** (détail :
section « Tranche 7.1 » plus bas) :

7. **Où vit l'export** : sous le bouton **Actions** (la clé) de la barre du haut,
   comme Procreate met Partager dans Actions. « Galerie » reste éteint jusqu'à
   la 7.4.
8. **Un canevas TOURNÉ** : « Vue actuelle » exporte l'image penchée, telle que tu
   la vois ; « Tout le dessin » exporte **droit** (l'angle tourne la vue, pas le
   document). **À juger** : est-ce ce que tu attends ?
9. **Les tailles proposées** : ×1 à ×4 pour la vue (×1 = les pixels réels de ta
   dalle, densité comprise) ; 1 024 / 2 048 / 4 096 px de plus grand côté, plus
   « Natif » (1 px par unité de dessin), pour tout le dessin.
10. **Le plafond** : 12 mégapixels, plus le maximum du GPU lu au démarrage.
    Chiffre estimé, pas mesuré — **c'est le plus susceptible d'être à changer**
    (cf. Réserves).
11. **Un export pas prêt REFUSE** au lieu de sortir une image incomplète : si la
    cuisson différée n'a pas fini dans son budget, aucun fichier n'est produit et
    le message dit combien de traits manquaient.
12. **Pas de barre de progression, et l'interface fige** le temps de la capture.
    C'est le prix de « la caméra ne bouge jamais à l'écran ». **À juger** : si
    l'attente se sent, on découpera l'export en tranches avec une vraie
    progression (ce qui rendra la caméra visible pendant l'export).
13. **Le nom de fichier** : `encre-2026-07-30.png`, date locale. Pas d'heure, pas
    de nom de document (il n'y en a pas encore — c'est la 7.4).

## Réserves dites franchement

<!-- Ce qui n'a PAS été fait, ou fait à moitié, avec le chiffre. -->

**Tranche 7.1 (PNG / JPEG)** :

- **Le plafond de 12 Mpx est une ESTIMATION d'allocation, pas une mesure de pic
  réel.** Le détail du comptage (≈ 84 octets par pixel d'image au pire, ≈ 1,0 Go
  transitoire à 12 Mpx) est écrit dans `src/exporter.ts`. Je n'ai aucun moyen
  d'instrumenter la RAM du navigateur : **c'est un chiffre à rejuger sur ta
  machine**. Conséquence concrète : sur un écran Retina, « Vue actuelle ×2 »
  dépassera probablement le plafond et sera **refusé** — le refus dit alors de
  redescendre à ×1. Si ×2 doit passer, c'est ce chiffre-là qu'on monte.
- **L'export fige la frame** le temps du drain et de la capture (c'est le prix de
  la promesse « la caméra ne bouge jamais à l'écran » : tout se joue dans une
  seule tâche, donc rien n'est peint entre-temps). Il n'y a **pas de barre de
  progression** en 7.1, pour cette raison exacte. Durées à mesurer au banc.
- **Pas d'export par TUILES recousues** : au-delà du plafond, on refuse. Le plan
  range le recousage en 7.8 (`docs/vague7-tranches.md` § mur n°2).
- **Le LOD des chunks déjà cuits n'est raffiné qu'au mieux** (500 ms de
  recuisson max dans le drain). Sans effet sur les deux cas courants (la vue
  actuelle ne bouge pas la caméra ; tout le dessin DÉZOOME, donc les entrées
  existantes sont déjà trop fines) ; le cas qui pourrait en souffrir est un
  export « tout le dessin » plus ZOOMÉ que la vue de travail.
- **En vue dense (champ lointain), l'image vient des TUILES** : blend modes et
  écrêtage y sont approximés en Normal et le fond est cuit dans l'encre (donc un
  PNG transparent y garde du papier). Ce n'est pas silencieux — un message le dit
  après l'export. C'est une limite du moteur, pas de l'export.
- **Les fondus de tuiles sont forcés à leur cible** par la capture : juste après
  un export en vue dense, une tuile qui était en train d'apparaître apparaît d'un
  coup au lieu de fondre. Une fois, sans conséquence sur l'état.
- **`?legacy=1`** : le repli par meshes individuels plafonne à 4 200 meshes
  montés. Mesuré : ce plafond ne mord sur aucune configuration du banc (à
  100 000 traits, « tout le dessin » passe en champ lointain avant de
  l'atteindre, et l'export sort en 272 ms). Le refus existe donc, il n'est pas
  atteignable dans le domaine testé.
- **UN PNG TRANSPARENT D'UN CALQUE EN « MULTIPLY » SORT NOIR.** Mesuré, et c'est
  **fidèle au moteur** : un multiply a besoin d'un fond pour multiplier, et sans
  fond il multiplie par zéro. Preuve que ce n'est pas un défaut de l'export :
  masque le fond du canvas (rangée Background, l'œil) et **l'écran montre
  exactement le même noir** — 0 écart sur 24 canaux entre l'image et l'écran,
  dans les deux réglages de fond. Fidèle, mais surprenant à l'usage :
  **à juger au gate** — faut-il l'avertir quand tu décoches le fond alors qu'un
  calque utilise un mode qui a besoin d'un backdrop ?
- **Le refus de drain n'est plus atteignable** au banc depuis le correctif du
  champ lointain : le pire cas mesuré (100 000 traits, « tout le dessin » à
  3 400 px, la plus grande taille que le plafond de pixels laisse passer) draine
  en 272 ms contre un plafond de 1 500 ms. La garde existe et son message est
  juste, mais son taux de fuite est inconnu faute de pouvoir la déclencher
  (leçon n°58 : une garde jamais atteinte n'est pas une protection prouvée).
- **Résidu relevé par la garde sur la boucle de tuiles de l'export** : si la
  grille de tuiles RENONCE (leçon n°30 — au-delà de 64 tuiles elle le signale
  au lieu de prétendre couvrir), la boucle de drain tourne à vide jusqu'à son
  échéance : **1,5 s de CPU bornées** avant un refus qui, lui, est juste. Le
  jour où `tiles.update` gagnera une sortie « je renonce », la lire économiserait
  cette attente. Aucune conséquence sur l'image, seulement sur le temps.

**Tranche 7.2 / 7.3 (format natif `.encre`)** :

- **Le thème n'est PAS appliqué à l'import** — seulement écrit dans le fichier,
  pour information. Un thème change la couleur d'encre COURANTE et la palette
  par défaut, c'est-à-dire l'état de ton outil et non le dessin : hériter du
  thème de quelqu'un d'autre te changerait la couleur sous la main. Le FOND du
  canvas, lui, appartient au document et il est bien restauré. **À juger.**
- **Pas de fusion, pas d'« ouvrir à côté »** : l'import REMPLACE (décision C).
  C'est ce qui évite tout remappage d'ids, de `layerId` et d'`order` — les
  leçons n°36 et n°38 réunies dans une seule opération sur tes données.
- **La corbeille n'est pas exportée** : un trait effacé ne survit pas au
  fichier. L'undo ne survit déjà pas à un rechargement (leçon n°37), donc
  l'emporter ne rendrait rien de récupérable.
- **La copie de sécurité se TÉLÉCHARGE** avant chaque remplacement. Deux
  fichiers arrivent donc dans le dossier de téléchargements quand tu importes.
  C'est voulu — un filet qu'il faut réclamer n'en est pas un — mais **à juger** :
  si c'est pénible, l'autre forme serait de la garder en mémoire et d'offrir un
  bouton « rendez-la-moi ».
- **Un fichier corrompu mais recompressé est refusé** grâce à une empreinte des
  points inscrite dans le manifeste. Sans elle, il passait en silence (mesuré) —
  le pire échec possible pour un filet, qui doit rendre exactement ce qu'on lui
  a confié.

---

<!-- SECTIONS DE TRANCHES — ajoutées au fil des commits -->

## Tranche 7.1 — Export PNG / JPEG

**Ce que ça ajoute.** Le bouton **Actions** de la barre du haut (la clé, à côté
de « Galerie ») s'allume enfin et ouvre **Partager**. Quatre réglages : le
**cadre** (Vue actuelle / Tout le dessin), le **format** (PNG / JPEG), la
**taille**, et le **fond** (coché = la couleur du canvas, décoché = transparent).
Une ligne de lecture dit toujours les pixels exacts, la mémoire, et **d'où
viennent ces chiffres**.

**La promesse principale, à vérifier en premier : ta caméra ne bouge JAMAIS.**
Même en exportant tout le dessin — donc en cadrant une vue complètement
différente — tu ne dois voir aucun mouvement, aucun clignotement, aucune vue
intermédiaire. Si tu vois la vue sauter puis revenir, c'est un bug et il est
grave (c'est toute la conception de la tranche qui repose là-dessus).

1. **Le neutre d'abord.** Sans ouvrir Partager, dessine deux minutes. Trait,
   pression, zoom, undo, calques : rien ne doit avoir changé.
2. **Vue actuelle, PNG, fond coché, ×1.** Ouvre Partager, Exporter. Un fichier
   `encre-<date>.png` se télécharge. Ouvre-le : **il doit être exactement ce que
   l'écran montrait** — même cadrage, même couleurs, même fond. Regarde surtout
   qu'il n'y a **ni cadre de sélection, ni pointillés de lasso, ni curseur de
   gomme** dedans.
3. **La caméra, au geste.** Refais l'export en regardant l'écran pendant le clic.
   Rien ne doit bouger. Puis vérifie que le zoom continue de « glisser »
   normalement à la molette juste après — si la vue dérive toute seule après un
   export, c'est la restauration du lissage qui est en cause.
4. **Fond décoché (PNG transparent).** Exporte, ouvre le fichier dans un
   visionneur qui montre la transparence. Le papier doit avoir disparu, l'encre
   rester. **Le damier ne doit jamais apparaître dans l'image** (ni celui du mode
   « fond masqué », ni un autre).
5. **Tout le dessin.** Dézoome pour voir des traits, puis **zoome fort sur un
   coin** de ton dessin, de façon qu'une grande partie soit hors écran. Exporte
   « Tout le dessin » en 2 048 px. L'image doit contenir **tout** ton dessin, y
   compris ce que tu ne voyais pas — et **commencer et finir sur le trait**, sans
   marge blanche autour.
6. **Le refus qui s'annonce.** Cadre « Tout le dessin », taille « Natif ». Si ton
   dessin est grand, la ligne de lecture doit **virer à l'orange** et dire les
   pixels demandés, le maximum, et la taille qui passerait. Clique Exporter quand
   même : un message doit répéter le refus et **aucun fichier ne doit se
   télécharger**. Même chose avec « Vue actuelle ×4 ».
7. **Une zone froide.** Va dessiner très loin (pan long), reviens, puis dézoome
   pour tout voir, et exporte « Tout le dessin » immédiatement, sans attendre.
   L'image ne doit pas avoir de traits pâles, à moitié apparus, ou manquants —
   soit elle est complète, soit l'export **refuse en disant combien de traits
   n'étaient pas prêts**. Ce qu'on ne veut à aucun prix, c'est une image
   incomplète qui a l'air bonne.
8. **JPEG.** Passe en JPEG : la case Fond doit se **cocher toute seule et se
   griser** (le JPEG ne sait pas faire de transparence), et un curseur Qualité
   doit apparaître. Exporte à 92 % puis à 50 % : le second doit être visiblement
   plus petit et plus sale.
9. **Pendant un geste.** Commence un trait, garde la pointe posée, et fais
   ouvrir/cliquer Partager de l'autre main. L'export doit **refuser** en disant
   de terminer le geste — et surtout, **ton trait ne doit pas être coupé**.
10. **Avec une sélection vivante.** Sélectionne des traits au lasso (ils
    deviennent bleus) et exporte. L'image doit montrer **les vraies couleurs**,
    pas la teinte bleue de sélection ; et après l'export, la sélection doit être
    **toujours là, toujours bleue**.
11. **Sur un canvas à plusieurs calques**, avec un mode de fusion et un calque
    écrêté : l'export doit être identique à l'écran, sans exception.

## Tranches 7.2 / 7.3 — Le format natif `.encre` (écrire, puis relire)

**Ce que ça ajoute.** Deux boutons de plus dans **Actions ▸ Partager**, sous une
séparation : **« Exporter le document (.encre) »** et **« Importer un .encre… »**.
Le `.encre` est le format complet — tout ce qu'une image ne peut pas porter :
calques, groupes, verrous, ordre d'empilement, fond, caméra. Tu peux aussi
**déposer** un fichier sur le panneau (jamais sur le canvas : le canvas est à
l'encre).

**Pourquoi maintenant, avant la Galerie.** Parce que c'est le filet. La Galerie
(7.4) va changer le schéma de la base — exactement la zone où la leçon n°36 t'a
déjà coûté un trait. On ne migre pas une base dont on ne sait pas sortir une
copie, et une copie jamais rechargée est une croyance : d'où écrire, puis
relire, puis migrer.

1. **Le neutre d'abord.** Sans rien exporter ni importer, dessine deux minutes.
   Rien ne doit avoir changé.
2. **Exporter.** Actions ▸ Partager ▸ « Exporter le document (.encre) ». Un
   fichier `encre-<date>-<heure>.encre` se télécharge. Un message dit le nombre
   de traits et la taille.
3. **L'aller-retour, sur TON canvas.** Fais un document que tu reconnaîtras :
   plusieurs calques, un mode de fusion, un groupe replié, un calque masqué, un
   trait verrouillé, une couleur de fond. Exporte. Puis **importe le fichier que
   tu viens d'écrire**. Tout doit revenir : mêmes traits, même empilement, mêmes
   noms de calques, même groupe replié, même fond, même position de caméra.
   Regarde en particulier **l'ordre des traits qui se recouvrent** — c'est ce
   que le format doit préserver et qu'une image ne dit pas.
4. **La copie de sécurité.** À l'import, un **second** fichier se télécharge :
   `encre-sauvegarde-<date>.encre`. C'est ton document d'avant. Vérifie qu'il
   est là, et **ré-importe-le** : tu dois retrouver exactement ce que tu avais
   avant l'import précédent.
5. **Un fichier qui n'en est pas un.** Renomme n'importe quelle image en
   `.encre` et importe-la. Elle doit être **refusée avec un message qui dit
   pourquoi**, et **ton document ne doit pas avoir bougé d'un pixel**. C'est le
   point le plus important de la tranche : un refus ne doit jamais coûter le
   document courant.
6. **Recharge la page après un import.** Le document importé doit être là — il
   a bien remplacé le contenu de la base, pas seulement l'affichage.
7. **Pendant un geste.** Pointe posée, essaie d'importer ou d'exporter : les
   deux doivent refuser en te disant de terminer le geste, et **ton trait ne
   doit pas être coupé**.
8. **Sur un gros document.** Ouvre un canvas bien rempli, exporte, ré-importe.
   Mesuré au banc sur 8 004 traits : fichier de **1,36 Mo**, écriture **59 ms**,
   import **93 ms**. Si ça se sent chez toi, dis-le.
