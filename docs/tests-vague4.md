# Tests manuels différés — vague 4 (à dérouler en fin de vague avec Reda)

> Régime spécial de la vague 4 (décision Reda 2026-07-28) : aucun arrêt de
> tranche pour test manuel. CHAQUE tranche committée ajoute ici sa section de
> tests ressentis. En fin de vague : `gate-etape` global sur cette liste,
> puis merge sur `main` après le « c'est bon ».
>
> Rappel matériel : les tests stylet (pression, tilt) se font avec la Wacom
> de Reda ; les tests tactiles restent dans `docs/tests-tablette.md`.

<!-- Chaque tranche ajoute : ## Tranche N — <nom> ; puis une liste numérotée
     de gestes à faire et de ce qui doit être ressenti/vu. -->

## Tranche 1 — sidebar latérale

1. **Curseur du HAUT (taille), à la main.** Glisser lentement de bas en haut :
   la pastille apparaît à droite du curseur, suit le pouce et annonce
   « 6 px », « 9 px »… Elle DOIT disparaître au lâcher. Tracer aussitôt :
   le trait a la nouvelle épaisseur, sans passer par le popover.
2. **Curseur du BAS (opacité).** Même geste ; la pastille annonce des « % ».
   Enchaîner directement du curseur du haut vers celui du bas sans relâcher
   entre les deux gestes : la pastille du second doit s'allumer normalement
   (c'est le cas qui a piégé le banc).
3. **Bouton du milieu.** Un tap ouvre les réglages de la brosse ; un second
   tap les referme ; le bouton reste allumé tant qu'ils sont ouverts. Ouvrir
   la palette de couleurs pendant qu'ils sont ouverts : ils se referment et
   le bouton s'éteint. **La pipette a déménagé dans ce panneau** (« ⊙ pipette »,
   à côté de « ✑ pression ») — l'armer, vérifier le message, prélever une
   couleur au clic. À dire si le déménagement gêne.
4. **Annuler en rafale.** Poser 30-40 traits, puis MAINTENIR Annuler : ça
   part au bout d'une petite pause et défile à ~13 par seconde. Lâcher :
   ça s'arrête PILE (rien ne continue de disparaître). Maintenir jusqu'au
   bout : le bouton se grise et la rafale s'arrête d'elle-même. Même chose
   sur Rétablir. Juger la CADENCE : trop lente ? trop nerveuse ?
5. **Glisser le doigt HORS du bouton sans le lâcher** pendant la rafale :
   elle doit s'arrêter net à la sortie.
6. **Deux mains (tablette).** Commencer un trait au stylet et, sans le
   lever, poser puis relâcher un doigt sur un curseur de la sidebar : le
   trait doit continuer normalement, sans se couper. Puis l'inverse :
   régler un curseur d'une main pendant qu'on trace de l'autre.
7. **Lasso actif** : les deux curseurs sont volontairement grisés (aucune
   brosse à régler). À confirmer que ce n'est pas surprenant.
8. **Alignement pastille / pouce, à l'œil, AUX DEUX EXTRÊMES** de chaque
   curseur (tout en bas, tout en haut) : la hauteur du pouce natif est une
   constante approchée dans le code (15 px, `POUCE_PX`), pas une mesure. Si
   la pastille est visiblement décalée à un bout, le dire — c'est ce nombre
   qu'il faut corriger, pas la formule.

## Tranche 1bis — le trait ne se coupe plus sur un tap d'interface

Se teste dans le même geste à deux mains que le point 6 ci-dessus. Avant cette
tranche, un tap sur N'IMPORTE QUEL bouton pendant un trait le coupait net.

1. **Un long trait au stylet et, SANS le lever, taper de l'autre main** :
   un bouton de la barre du haut (Brosses, Gomme, Calques), une rangée du
   panneau Calques, un bouton de la barre de sélection. Le trait doit
   continuer et se terminer normalement — aucune coupure, aucun bout perdu.
   C'est le geste ordinaire « je change de calque en pleine hachure ».
2. **Même chose avec la GOMME AU TRAIT** (mode « Trait ») : maintenir la
   gomme sur un trait et taper un bouton de l'autre main — la gomme continue
   et son annulation reste un seul ⌘Z.
3. **Le filet de sécurité doit toujours jouer** : si le stylet quitte la
   tablette au-dessus de l'interface (hors zone de détection) en plein trait,
   le trait doit se terminer proprement et ⌘Z doit rester vivant. Vérifier
   qu'après un tel incident tout répond encore (annuler, redessiner).

## Tranche 1ter — un geste appartient à un pointeur, sur le canvas aussi

1. **Poser un doigt SUR LE CANVAS pendant un trait au stylet** (le geste le
   plus courant sur tablette : la main qui s'appuie). Le trait doit continuer
   sans broncher — ni saut vers le doigt, ni redémarrage, ni bout perdu — et
   le doigt ne doit RIEN dessiner. Avant cette tranche, un trait de 17 points
   tombait à 2, ses huit premiers points jetés.
2. **Gomme au trait** : maintenir la gomme et effacer plusieurs traits d'affilée
   en posant/levant un doigt sur le canvas au milieu. Au lâcher, **un seul ⌘Z
   doit tout rendre** (avant : un des effacements était perdu de l'historique).
3. **Deux doigts = navigation, INCHANGÉ** : commencer à tracer au doigt puis
   poser un second doigt — le pan/pincement doit se comporter exactement comme
   avant (le trait commencé est abandonné, c'est voulu). Vérifier aussi les
   taps 2 doigts (annuler) et 3 doigts (rétablir).
4. **Question ouverte pour Reda** : aujourd'hui c'est « premier posé, premier
   servi ». Si un doigt touche le canvas AVANT que le stylet ne se pose, c'est
   le doigt qui tient le geste et le stylet est ignoré. Procreate donne la
   priorité au stylet. À dire si ça se ressent à l'usage.

## Tranche 2 — raccourcis clavier complets

> Le tableau complet est dans l'app : **touche `?`**. Il fait foi.

1. **Les paliers AU VOL, en dessinant.** Poser un trait, puis marteler `]`
   pendant qu'on continue de dessiner (ou entre deux traits) : le message en
   haut annonce « Taille 7 px », « 8,5 px »… et le curseur du HAUT de la
   sidebar monte en même temps. Le trait EN COURS ne change pas d'épaisseur —
   c'est voulu (il a figé ses réglages au posé) ; le SUIVANT, oui. Puis `[`
   pour redescendre. **Sur clavier français, les crochets sont les touches
   `^` et `$`** (elles portent `[` et `]` sur un clavier US).
   Juger la CADENCE des paliers : trop fin ? trop gros ? Les trois existent :
   `⌘[` (1 %), `[` (5 %), `⇧[` (10 %) — sur certaines brosses aux crans larges
   (technique surtout) les trois donnent le même saut, c'est une limite connue
   de nos curseurs, à dire si ça gêne.
2. **Opacité au clavier** : `⇧⌘[` / `⇧⌘]` — le curseur du BAS bouge, le message
   annonce des « % ». Sur la GOMME et le LASSO, rien ne se passe (leur curseur
   d'opacité est grisé) : à confirmer que ce silence n'est pas surprenant.
3. **Nudge d'une sélection.** Lasso autour d'un trait, puis flèche droite ×5
   rapidement : le trait avance de 5 px à l'écran, la boîte de sélection le
   suit, **l'encre reste visible pendant tout le trajet** (pas de
   clignotement — c'est le piège n°47). Puis **UN SEUL ⌘Z doit tout rendre**.
   Recommencer en marquant une pause d'une seconde entre deux flèches : là,
   il faut DEUX ⌘Z (une salve = un pas). Maintenir la flèche enfoncée : ça
   défile, et ça reste un seul ⌘Z.
4. **Flèche MAINTENUE sur une GROSSE sélection** (lasso large, plusieurs
   dizaines de traits) : l'auto-répétition du clavier tire ~30 fois par seconde
   et c'est le SEUL chemin de cette tranche dont le coût est en O(nombre de
   traits sélectionnés) par événement. Il emprunte exactement le chemin du
   glissement à la main, déjà validé à 120 Hz — donc strictement plus léger que
   ce qui passe déjà — mais ça se juge à la main : dire si ça patine, si le
   déplacement décroche du rythme des touches, ou si l'encre scintille.
5. **Nudge zoomé.** Se rapprocher (zoom ×4-×8) et refaire une flèche : le pas
   doit rester de 1 pixel À L'ÉCRAN, pas 1 pixel du dessin (donc un tout petit
   pas dans le dessin). Maj+flèche = 10 px écran. Dire si le pas paraît juste.
6. **Sans sélection, les flèches ne font RIEN** (et surtout la page ne bouge
   pas). Pendant un trait au stylet non plus.
7. **Changement d'outil pendant un geste.** Commencer un trait et, sans lever,
   appuyer sur `e` : rien ne change d'outil et un message le dit (« Terminez
   le geste… »). C'est NOUVEAU — avant, la touche basculait sous la main.
   À confirmer que c'est bien le comportement voulu (les BOUTONS de la barre
   du haut, eux, basculent toujours pendant un trait : divergence assumée à
   trancher).
8. **L'aide-mémoire.** `?` l'ouvre, `?` le referme ; Échap aussi ; un clic
   n'importe où dehors aussi — et ce clic-là ne doit PAS déposer de trait.
   Lire la liste en entier : est-ce qu'il manque un raccourci ? Est-ce que la
   croix se voit ? Est-ce lisible sur un écran de MacBook Air ?
9. **Rien n'a bougé pour le reste** : `d` (overlay), `k` (verrou d'épaisseur),
   `p/b/t/h/e/s/v`, `1`-`6` (couleurs), `L`, `C`, ⌘Z/⇧⌘Z, taps 2/3 doigts,
   Échap, Suppr, espace+glisser, ⌘C/⌘X sur une sélection.
10. **Le bandeau du bas a maigri** (il renvoie maintenant à `?`) : dire s'il
   manque quelque chose d'utile au quotidien.
