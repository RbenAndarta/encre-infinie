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
