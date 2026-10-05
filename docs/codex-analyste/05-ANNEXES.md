# Cas rares, dettes et limites fonctionnelles

Ces éléments sont séparés des 15 constats principaux pour conserver leur contexte et leur niveau de preuve.

## A01 — Profondeur de tuile 16 bits et aplats ajoutés après le plafond

Gravité moyenne, cas de charge extrême, analyse statique.

`tiles.ts:1008` plafonne la collecte de traits à 60 000, puis `:1021` ajoute tous les aplats. `gommesEnTete` crée une profondeur `Uint16Array` à `:1237` et y écrit `65534-rang` à `:1273` et `:1315`. Le commentaire qui garantit `n≤60000` n'est donc plus assuré depuis les aplats.

À 65 536 ordres distincts dans une même tuile soumise à gomme, écrêtage ou Alpha Lock, le rang 65535 produit -1, stocké comme 65535. L'ordre de profondeur se retourne pour ces éléments. Exemple théorique de seuil : 60 000 traits plus 5 536 aplats distincts. Aucun rendu de cette scène massive n'a été exécuté.

Correction : borner les rangs de tous les objets collectés ou élargir la représentation avec le shader correspondant. Ne pas supprimer arbitrairement les aplats pour satisfaire la borne. Un banc doit construire réellement assez d'ordres et observer une gomme/occlusion, pas seulement compter les objets.

## A02 — Vol vers un nœud importé de profondeur 32

Gravité faible/conditionnelle, preuve sur le vrai module par l'agent de revue ; intégration import non rejouée.

`vol.ts:369` calcule `2**(E*k)`. Avec `E=32`, profondeur 32, ce facteur déborde. Une chaîne d'ancres nulles et un vol racine `(0,0,z=1)` vers nœud 32 `(0,0,z=1)`, largeur 1200, sont acceptés par le planificateur. `poserVol` à 2886 ms retourne `x=y=NaN`, nœud 32 et zoom environ 0,065015. Les profondeurs 30/31 ne donnent pas de non-fini dans la sonde ; la profondeur 34 est refusée.

La molette refuse normalement l'entrée en profondeur 32 (`camera.ts:992`). Il ne faut donc pas présenter cela comme un cas quotidien de zoom. Le scénario concerne un nœud déjà présent dans un document importé et désigné par un repère ; la validation complète de ce scénario demeure à établir. `Camera.lancerVol` n'introduit pas cette garde de domaine.

Correction : refuser le domaine avant lancement, ou composer le vol sans construire un facteur débordant. Conserver ce cas parmi les validations de format et de repères profonds.

## A03 — Tableau des nœuds marqué sale sans autre changement

`persist.ts:1919` : `rienAEcrire()` ne teste pas `noeudsDirty`. `markNoeuds` seul peut donc planifier une sauvegarde que `flush` ignore. Les appelants normaux marquent généralement aussi une autre donnée : aucun scénario utilisateur de perte autonome n'a été prouvé.

Correction de l'invariant : inclure le drapeau des nœuds dans le garde partagé et vérifier une écriture de table seule. Ne pas annoncer ici une perte de trait déjà reproduite.

## A04 — Arrondis fixes de dimensions et matrices vectorielles

Des nombres positifs très petits deviennent zéro : `num(1e-7,6)='0'`, `num(1e-9,8)='0'`. Les dimensions SVG sont écrites à deux décimales (`svg.ts:116`), ses facteurs à six (`:145`), les matrices PDF à huit (`pdf.ts:317`). Un dessin tout document produit en zoom très profond peut donc avoir dimension ou facteur arrondi à zéro.

Les conversions numériques sont établies ; un export complet de ce scénario n'a pas été joué. Cette piste s'ajoute aux constats C04/C05/C12, sans prétendre constituer une quatrième panne d'export reproduite.

## A05 — Presse-papiers et composition de texte

Limitation fonctionnelle confirmée par lecture, pas régression nouvelle établie.

Le texte est un overlay Graphics, sans textarea/contenteditable. Aucun gestionnaire `paste`, `beforeinput` ou `composition*` n'est prévu. `texte.ts:1761` laisse passer les raccourcis commande hors annulation ; `main.ts:30974` affiche pour ⌘V le message relatif au presse-papiers de dessin. Ce gestionnaire **ne fait pas `preventDefault`**, mais le navigateur ne dispose d'aucune zone native où insérer le texte.

Conséquence : une phrase copiée depuis une autre application ne se colle pas dans le bloc. Le message « copie d'abord une sélection » est trompeur en composition de texte. Le filtre `key.length===1` (`texte.ts:1823`) ne constitue pas une prise en charge générale des méthodes de saisie IME ou des caractères Unicode hors BMP.

Piste : zone native de saisie contrôlée, événements de composition et collage textuel ; isolation des raccourcis de dessin pendant la composition. L'absence de presse-papiers pour les sélections dessinées est documentée comme un choix distinct et n'est pas comptée ici comme un nouveau bug.

## A06 — Historique `mergeTop`

`history.ts:472` documente déjà une inversion possible de l'ordre d'annulation entre une matérialisation de découpe et un lot de commandes. Cette revue n'a pas apporté une reproduction supplémentaire ; conserver cette dette au registre plutôt que déclarer une nouvelle corruption démontrée.

## Conclusions par axe de revue

- **Sélection/gomme :** angle mort C01 reproduit avec son contrôle voisin ; absence d'interdiction générale des traits gommés ; masque et seuil d'un pixel expliqués séparément.
- **Données/exports :** C02 reste le point de sûreté le plus urgent ; C04/C05/C08 sont exécutés sur les vraies fonctions ; C12 est une dette A77 encore présente ; C13/C14 exigent des états de panne ou de catalogue incohérent.
- **Moteur/calques :** C03 reproduit sur la caméra réelle ; C06/C07 reproduits dans Chrome ; C11 déjà connu et encore présent ; A01/A02 concernent des domaines extrêmes qui ne doivent pas être confondus avec les gestes usuels.
- **API/interface :** C09 confirmé dans Chrome avec contrôle de refus du dessin ; C10 confirmé par intégration des vrais modules en transport simulé ; A05 consigne les limites de l'outil texte.

L'ensemble des découvertes retenues est dans le rapport principal et ces annexes ; aucune correction n'a été appliquée silencieusement au projet pendant la revue.
