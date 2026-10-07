# 23 — T1b-2, compte rendu en cours

07/10/2026 · base **74c3bd4**, worktree **codex-t1**, branche **t1b2-wip**. Arbre principal et branches de Reda intacts. Un panneau par sauvegarde poussée.

## État et suite

- **Sélection/halo et Simplifier : terminé et vérifié.** Explications dans ⓘ et Aide ; Halo d’affichage ; réduction, déviation et aperçu partiel en lignes séparées. Limite « Sans aperçu · ⌘Z pour revenir » visible avant Appliquer.
- **Ajustements : terminé et vérifié.** Valeurs en lignes précréées à froid ; compte des exclusions, masque inversé et limites de rendu visibles. La barre active donne une bulle statique ; le lien d’Aide est dans le menu, pour éviter d’annuler un réglage avec Échap depuis l’Aide.
- **Repères : terminé et vérifié.** Prose vers ⓘ et Aide ; état vide court. Structure de liste et pellicule intactes.
- Restent **Guides, Texte**, puis T1b-2b **Couleurs, Studio, QuickMenu et HUD**. Les préférences rafale/pression déjà livrées en T1a ne sont pas reprises.
- Banc complet `b` reste partiellement rouge, avec surfaces restantes nommées **T1b-2 à venir**. Mode `panneau` + `ONLY` : oracle identique, contre-preuves de prose et contrats propres au panneau ; il ne qualifie pas la NR globale.

## Checklist §2 — Sélection

- **Unités** : nombres et budgets existants inchangés ; % de points, px de dessin, comptes de traits séparés. Aucune conversion nouvelle.
- **État transitoire** : aucun état de trait/calque ajouté. Fermeture des bulles quand le popover se ferme ; IDs inchangés au passage clavier vers l’Aide. Échap vide déjà la sélection sur HEAD : le banc la recrée par ⌘A, sans changer ce comportement.
- **TDZ** : imports sans dépendance moteur ; callback enregistré après initialisation. Vérification navigateur obligatoire.
- **Boucle de fond** : aucun observer, rAF, cuisson ni abonnement par frame. Lectures seulement quand Simplifier est ouvert, sous le garde existant.
- **Fondu/geste** : aucune modification d’encre, de fades ou d’undo. Réutilisation des composants T1a ; aucun travail nouveau par pointermove.
- **Vérité document/rendu** : bilan existant sur traitsASimplifier conservé, budget et échantillon explicités. Aucun chiffre tiré d’un cache de rendu.

## Checklist §2 — Ajustements

- **Unités** : calculs des réglages, pixels écran/zoom, unités de dessin et jauge inchangés. N+3 compte uniquement des nœuds DOM ; images et verrouillés sont les comptes du parcours existant.
- **État transitoire** : aucun drapeau trait/calque ajouté ; pool de lignes recréé à l’ouverture/changement d’onglet, réutilisé au réglage. Bulles refermées avec menu/barre ; Aperçu reste avant jusqu’au relâché.
- **TDZ** : cache DOM déclaré avec les éléments du module avant installAjust. Aide/lecture uniquement après initialisation.
- **Boucle de fond** : pas d’observer/rAF/cuisson. Aucun createElement/replaceChildren dans majLecture ; compare avant d’écrire. Canaux et budgets moteur inchangés.
- **Fondu/geste** : gestes et annulation moteur inchangés ; consignes suivant le contrôle réel. Le toast d’images exclues n’est pas remplacé par une consigne.
- **Vérité document/rendu** : les exclusions viennent de la cible existante, jamais de meshes. La voie R inclut toujours les images/verrouillés ; le masque lit le document.

## Checklist §2 — Repères

- **Unités** : aucun calcul numérique ajouté ; centre, zoom et inclinaison sont décrits, sans conversion.
- **État transitoire** : aucun état du document ; bulles fermées avec le panneau, ancien ID rep-note conservé et masqué.
- **TDZ** : aucun nouveau callback précoce ; portes partagées installées avec les autres panneaux.
- **Boucle de fond** : pas d’observer, rAF, cuisson ou nouvelle boucle de rendu ; texte vide dans le rendu de liste existant.
- **Fondu/geste** : rowdrag, dossiers, dépôt et navigation intacts ; uniquement prose et porte d’Aide.
- **Vérité document/rendu** : état vide toujours établi sur reperes.length, aucune lecture de mesh.

## Mesures

| Panneau (mode explicitement partiel) | Base 74c3bd4 OK/KO/CP | Patch OK/KO/CP |
|---|---|---|
| Sélection + Simplifier, 1320×840 et 1470×800 | 8/10/8 | **34/0/14** |
| Ajustements, 6 surfaces + calque mixte et masque inversé, deux tailles | 6/28/8 | **34/0/28** |
| Repères vide et 40 repères, deux tailles | 4/4/8 | **8/0/8** |

CP toutes détectées, aucune ratée. Typecheck et git diff --check verts. Garde adverse : **RAS** après correction des prémisses du banc (réouverture sans bascule d’outil), de son titre/JSON partiel et de l’activation vraiment au clavier. Ajustements : garde RAS, y compris après sortie des alertes de l’en-tête flex pour éviter leur retour à la ligne. Les prémisses vérifient 1 trait verrouillé, 1 image et une encre libre ; masque réel inversé. Masquer les alertes ou retirer rôle/couleur fait tomber le banc. Aucun oracle assoupli. Les contrats de sûreté globaux a/b1/b, la NR et les autres panneaux ne sont **pas encore qualifiés** sur cette tranche.

Preuves/captures et commande dans [preuves/t1b2/REJOUER.md](preuves/t1b2/REJOUER.md).

## Vu, non traité

Dette a11y des alertes Galerie déjà notée en T1b-1 ; vocabulaire global et structure/pellicule Repères hors mandat. KO moteur historiques hors panneau inchangés, non revendiqués comme rejoués à ce stade.

## Le geste de 2 minutes pour Reda

Sur un document d’essai : sélectionner un trait, ouvrir les réglages, vérifier Halo et ⓘ. Ouvrir Simplifier : réduction et déviation restent visibles ; ⓘ mène au détail, ⌘Z reste la sortie après Appliquer. Ouvrir Ajustements : menu réduit, puis Flou pour lire ses limites et le masque. Dans un calque mixte, ouvrir Teinte : images et verrouillés exclus sont annoncés avec leur sortie. Les autres panneaux attendent leur sauvegarde.

Sauvegarde Sélection **e8f60f9**, push manuel confirmé. Ajustements : sauvegarde de ce compte rendu avec son code et ses preuves ; NR globale différée à la fin de la tranche.

Repères : garde adverse RAS, tsc vert ; compte réel de 40 repères exigé par le banc. Ajustements sauvegardés **f1a6c30**, push manuel confirmé (le journal commun du hook reste sur 74c3bd4).
