# Atelier — propositions d'amélioration (séance 1, 29/09)

> Demandées par Reda pendant la séance : « améliorer les déplacements entre repères, un mouvement à la
> Google Earth, fluide » ; « voir le trait se dessiner en mouvement dans les timelapses, pas un trait
> complet puis un autre » ; « teste tout, consigne et propose ». Chaque proposition part d'une MESURE
> faite ce soir. Rien n'est codé ici : ce sont des tranches à arbitrer (le plan gèle les nouveaux outils
> avant les testeurs — à Reda de dire si celles-ci passent devant).
>
> **DÉCISIONS DE REDA (29/09, 23:00)** : « oui pour l'effet Google Earth » (**P1 VALIDÉ**) ; « je valide tes
> recos si cela permet de régler les problèmes » → **P4 bis VALIDÉ** (c'est le remède à ce qu'il signale : « le
> dézoom de La pièce vers Rue sous la pluie est vraiment perturbant, il faudrait le ralentir pour que
> l'affichage soit normal » — constat A36) et **P2 validé dans son principe** (rejeu où le trait se trace, après
> les correctifs). Ces tranches passent DEVANT le gel « pas de nouvel outil » : ce sont des défauts ressentis.
> Pour A36, ralentir seul ne suffit pas : le vol doit PRÉCUIRE la destination pendant qu'il glisse, et l'image
> basse résolution couvre ce qui n'est pas encore cuit — jamais de trous.

## P1 — Le vol entre repères (« à la Google Earth »)

**Mesuré aujourd'hui** (trajectoire échantillonnée image par image, repère « La pièce » ×38 → « Rue sous
la pluie » ×1) : un AMORTI EXPONENTIEL DIRECT — zoom et position partent ensemble, 90 % du chemin en
< 200 ms, arrivée à ~700 ms. Sur un grand écart (×183 839 → ×1, 17 octaves) c'est un rembobinage : on ne
voit ni d'où l'on part ni où l'on va.

**La proposition** : la trajectoire optimale de van Wijk & Nuij (« Smooth and efficient zooming and
panning », 2003 — celle de Google Earth et de `d3.interpolateZoom`) :
- on travaille dans l'espace (centre, largeur de vue `w`) ; le chemin monte en DÉZOOMANT juste assez pour
  voir le départ et l'arrivée ensemble, glisse, puis REPLONGE ; paramètre ρ ≈ √2 (compromis zoom/pan) ;
- durée ∝ longueur S du chemin dans cet espace, bornée (≈ 0,6 s à 3 s), accélération et freinage doux ;
- **zoom infini** : les formules de van Wijk sont en `log w`, ce qui tient pour 10^183 — mais la vitesse
  PERÇUE doit rester constante (d log zoom / dt borné), sinon les 17 octaves défilent en un éclair ; au-delà
  d'un seuil (≈ 12 octaves), on plafonne la durée et on accepte un « saut » au milieu, masqué par un fondu ;
- le vol pilote la MÊME caméra que la molette, image par image (pas de second chemin : les bascules de
  nœud du zoom profond restent celles de la molette, déjà éprouvées) ;
- toute entrée (pointe, molette, touche) INTERROMPT le vol là où il est ; Échap aussi ;
- bonus Endless Paper : un repère « pendant le vol » affiche son nom en surimpression au départ.

**Coût** : une tranche (camera.ts/reperes.ts + banc « la trajectoire passe par un dézoom et arrive au bit
près, interruptible »). Risque : faible, hors chemin pointeur→pixel.

## P2 — Le rejeu vidéo où l'on voit le trait se tracer

**Mesuré aujourd'hui** : le rejeu intégré (Actions → Rejeu vidéo) rebâtit 3 033 traits en 31 s, VP9,
très propre — mais **chaque trait apparaît ENTIER d'un coup** (`rejeu.ts` : on remplit un champ de chunks
neuf, trait par trait). Le code le dit : rien ne porte le TEMPS d'un dessin.

**La proposition** :
1. **Tout de suite, sans changer les données** : pendant le rejeu, le trait COURANT se révèle
   progressivement par le RUBAN VIF — exactement le chemin que l'API emploie déjà en rythme « vivant »
   (« le trait se dessine sous les yeux, à `vitesse` unités/s ») ; il rejoint le champ de chunks une fois
   fini. Temps alloué par trait ∝ sa longueur (bornes min/max), petits traits regroupés quand le document
   est gros, durée totale respectée ; un petit disque « pointe du stylet » suit le trait (plaisir).
2. **Ensuite, pour la vraie vitesse de la main** : enregistrer un TEMPS par point (ms depuis le début du
   trait, Float32 : +33 % de stockage des points, compressible) pour les traits NOUVEAUX ; le rejeu joue
   alors la vraie cadence — pauses, accélérations — et la pression visible dans la largeur qui gonfle.
**Coût** : (1) une tranche dans `rejeu.ts` (réutilise le ruban vif, pas de nouveau rendu) ; (2) une
tranche données + migration douce (anciens traits sans temps → vitesse constante).

## P3 — Le timelapse de l'atelier (pour Reda)

**Aujourd'hui** : une capture toutes les 4 s → on voit des traits apparaître par paquets. **Proposé** :
capture VIDÉO continue (CDP `Page.startScreencast`) pendant les passages peints à la main, et les traits de
l'API en rythme « vivant » quand on veut les voir se tracer. (Fait dans cette séance si le temps le permet.)

## P4 — Charge (A30, A31, A32) : la vraie priorité technique révélée ce soir

Une peinture « réelle » (~21 000 gros traits recouvrants) a fait perdre le contexte WebGL sur la machine
cible, puis mis ~1 min 30 à réapparaître au rechargement. C'est l'étape 2 du plan (« fluidité avec beaucoup
de calques ») élargie : **banc de charge « peinture dense »** (le générateur de l'atelier en donne un,
reproductible), budget GPU de la cuisson des tuiles, et gestion de la perte de contexte (en cours, A30).

## P4 bis — Le retour d'un grand saut de zoom (question de Reda, 22:05)

**Vu par Reda** : après le retour « Vue globale » depuis ×183 839, la vue d'ensemble s'affiche d'abord
par MORCEAUX (quelques taches), puis complète ~15 s plus tard. Mécanique : la vue dense recuit ses
tuiles ; tant qu'une zone n'est pas cuite, rien ne s'y montre. **Proposé** : garder une IMAGE BASSE
RÉSOLUTION de la vue d'ensemble (dernière composition connue, ou une tuile grossière unique) et
l'afficher TOUT DE SUITE, floue, pendant que les tuiles fines cuisent — jamais de trous. C'est ce que
fait Google Earth (on ne voit jamais le vide, on voit flou puis net).

## P5 — UI/UX : voir `ux.md` (13 incohérences, 6 principes)

## P6 — Glisser une sélection SANS la sortir du dessin (garde d'A69, 02/10) — chantier à proposer à Reda

**Le constat** : aujourd'hui, glisser une sélection sort chaque trait du « champ » (le moteur qui dessine le document
par blocs) pour en faire un objet à part, puis A69 doit FENDRE les blocs autour pour garder l'ordre des
translucides. Sur un dessin travaillé, la sélection au lasso alterne presque toujours avec le reste : 500
surligneurs sélectionnés = ~500 fragments + 500 objets, un pic de 6 à 14 ms au départ du geste et autant
d'appels de dessin de plus à chaque frame pendant le glissement.
**Proposé** (piste de la garde) : ne plus sortir les traits glissés du champ. Un drapeau par sommet sur les
traits sélectionnés (canal libre du grain) et UNE transformation partagée appliquée dans le dessin des blocs ;
au départ, on écrit les drapeaux une fois ; à chaque frame, un seul nombre change ; au relâché, on applique la
transformation pour de bon. Ni fragment, ni objet par trait, ni re-tessellation grossière au départ ; l'ordre,
la transparence et la gomme restent exacts par construction. Coût : une vraie tranche moteur (shader des
blocs, culling étendu par la transformation, relâché).
