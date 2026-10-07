# 23 — T1b-2, compte rendu en cours

07/10/2026 · base **74c3bd4**, worktree **codex-t1**, branche **t1b2-wip**. Arbre principal et branches de Reda intacts. Un panneau par sauvegarde poussée.

## État et suite

- **Sélection/halo et Simplifier : terminé et vérifié.** Explications dans ⓘ et Aide ; Halo d’affichage ; réduction, déviation et aperçu partiel en lignes séparées. Limite « Sans aperçu · ⌘Z pour revenir » visible avant Appliquer.
- **Ajustements : terminé et vérifié.** Valeurs en lignes précréées à froid ; compte des exclusions, masque inversé et limites de rendu visibles. La barre active donne une bulle statique ; le lien d’Aide est dans le menu, pour éviter d’annuler un réglage avec Échap depuis l’Aide.
- **Repères : terminé et vérifié.** Prose vers ⓘ et Aide ; état vide court. Structure de liste et pellicule intactes.
- **Guides : terminé et vérifié.** Lectures courtes, alertes de portée visibles avec cause et sortie ; détails dans Aide, interrupteurs existants conservés.
- **Texte : terminé et vérifié.** Contours au futur en tête ; valeurs séparées, glyphes/police en alerte avant le posé.
- **Couleurs : terminé et vérifié.** Détails déplacés vers ⓘ/Aide, état thème/palette court, fichier illisible et remplacement annoncés avant édition.
- **Studio : terminé.** Lectures courtes, hypothèses conservées en ⓘ et Aide ; grain et limite du matériel restent signalés. Banc ciblé : **48 OK / 0 KO / 26 contre-preuves** aux deux tailles.
- **QuickMenu : terminé.** La liste affiche seulement les libellés ; la description reste accessible par le titre et la bulle ⓘ. Banc ciblé patch : **12 OK / 0 KO / 10 contre-preuves** (base : 8/4/10, contrat absent en base).
- **HUD : terminé.** Les alertes visibles portent ⚠, cause courte et sortie ; le détail complet reste dans le titre de diagnostic. Banc global `b` patch : **580 OK / 22 KO / 160 contre-preuves** ; les 22 KO sont les écarts historiques hors HUD (lignes Galerie/texte et décorations déjà rouges), à comparer sur la base avant la conclusion.
- Restent **QuickMenu et HUD**. Les préférences rafale/pression déjà livrées en T1a ne sont pas reprises.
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

## Checklist §2 — Guides

- **Unités** : pas conservé en unités du dessin et angle en degrés, calcul existant ; aucun seuil moteur changé.
- **État transitoire** : aucun drapeau du guide ; alerte DOM dit loin ou ailleurs dans le zoom (y compris branche/nœud orphelin), suit horsDePortee à chaque actualisation, rôle/couleur retirés quand il redevient joignable.
- **TDZ** : références DOM déclarées près du panneau et affectées dans installGuides, avant son premier rendu.
- **Boucle de fond** : deux lignes statiques, écritures comparées ; aucune création de nœud, boucle, observer ou rAF nouveau par déplacement du guide.
- **Fondu/geste** : moteur, handles et assistance inchangés ; consigne Perspective seulement à l’entrée sans point de fuite.
- **Vérité document/rendu** : mêmes mode, angle, nombre de points et état horsDePortee ; assistance d’une grille conservée explicitement quand le guide est invisible.

## Checklist §2 — Texte

- **Unités** : taille et contour en px de dessin existants, compte des glyphes issu de la même mise ; aucune conversion.
- **État transitoire** : aucune composition ou police ajoutée ; bulles fermées avec le panneau. Gardes de chargement et absence de police conservées.
- **TDZ** : import du helper sans dépendance moteur ; accès uniquement après installation et ouverture du panneau.
- **Boucle de fond** : lectures sur événement d’interface, sous le garde panneauOuvert ; une seule mise et le même préchauffage, aucune composition supplémentaire par frame.
- **Fondu/geste** : édition, annulation, posé et toast final inchangés ; toast d’armement et porte Aide seulement avant la saisie ; en composition, résumé statique sans lien (Échap dans Aide pourrait poser le bloc).
- **Vérité document/rendu** : ennuis garde une seule source, version courte pour le panneau et détaillée pour le toast/modèle ; avertissement de contours avant les valeurs et avant pose.

## Checklist §2 — Couleurs

- **Unités** : aucun calcul couleur, thème, harmonie ou palette modifié.
- **État transitoire** : alerte toujours gouvernée par v2Illisible ; un seul sous-arbre entre panneau et compagnon ; fermeture des bulles dans les deux hôtes.
- **TDZ** : création de l’alerte à son ancien emplacement, bulle avant installerBulles ; toast intouché pendant installation.
- **Boucle de fond** : header et alerte construits une fois ; aucune lecture de layout, observer ou allocation par geste couleur ajouté.
- **Fondu/geste** : réordonnancement, porteurs, sauvegarde et détachement conservés.
- **Vérité document/rendu** : fichier original préservé avant édition, état court dit restauration et prochain remplacement ; détails dans Aide.

## Checklist §2 — Studio

- **Unités** : mesures retard/écart/inclinaison issues des mêmes producteurs ; vitesse de référence 2,5 px/ms et cadence fixe 240 Hz explicitées, maximum de session conservé.
- **État transitoire** : aucune brosse ajoutée, refus grain réversible avec sa facette ; fermeture de la bulle sur closeStudio.
- **TDZ** : bulle statique présente avant installation globale, import sans dépendance moteur.
- **Boucle de fond** : aucun observer, rAF ou composition d’essai nouveau ; lectures sur refresh existant, textes seuls raccourcis.
- **Fondu/geste** : bloc d’essai, snapshot, Annuler/Terminé, handles et courbes inchangés.
- **Vérité document/rendu** : les mêmes facettes et derniers essais gouvernent les lectures ; souris/doigt explicitement simulés, refus doux/opaque distincts.

## Mesures

| Panneau (mode explicitement partiel) | Base 74c3bd4 OK/KO/CP | Patch OK/KO/CP |
|---|---|---|
| Sélection + Simplifier, 1320×840 et 1470×800 | 8/10/8 | **34/0/14** |
| Ajustements, 6 surfaces + calque mixte et masque inversé, deux tailles | 6/28/8 | **34/0/28** |
| Repères vide et 40 repères, deux tailles | 4/4/8 | **8/0/8** |
| Guides 6 modes, texte 160 %, hors de portée réel, deux tailles | 10/18/8 | **28/0/16** |
| Texte armé, composition et glyphe réellement absent, deux tailles | 6/12/10 | **20/0/16** |
| Couleurs 5 onglets, compagnon, texte 160 %, deux replis et porte protégée | 16/26/12 | **42/0/24** |
| Studio, 12 surfaces, refus grain réel, deux tailles | 30/18/14 | **48/0/26** |
| QuickMenu radial et choix, deux tailles | 8/4/10 | **12/0/10** |
| HUD : sûreté sauvegarde, perte graphique, rejeu, deux tailles | historique à mesurer | **580/22/160** (global `b`) |

CP toutes détectées, aucune ratée. Typecheck et git diff --check verts. Garde adverse : **RAS** après correction des prémisses du banc (réouverture sans bascule d’outil), de son titre/JSON partiel et de l’activation vraiment au clavier. Ajustements : garde RAS, y compris après sortie des alertes de l’en-tête flex pour éviter leur retour à la ligne. Les prémisses vérifient 1 trait verrouillé, 1 image et une encre libre ; masque réel inversé. Masquer les alertes ou retirer rôle/couleur fait tomber le banc. Aucun oracle assoupli. Les contrats de sûreté globaux a/b1/b, la NR et les autres panneaux ne sont **pas encore qualifiés** sur cette tranche.

Preuves/captures et commande dans [preuves/t1b2/REJOUER.md](preuves/t1b2/REJOUER.md).

## Vu, non traité

Dette a11y des alertes Galerie déjà notée en T1b-1 ; vocabulaire global et structure/pellicule Repères hors mandat. KO moteur historiques hors panneau inchangés, non revendiqués comme rejoués à ce stade.

## Le geste de 2 minutes pour Reda

Sur un document d’essai : sélectionner un trait, ouvrir les réglages, vérifier Halo et ⓘ. Ouvrir Simplifier : réduction et déviation restent visibles ; ⓘ mène au détail, ⌘Z reste la sortie après Appliquer. Ouvrir Ajustements : menu réduit, puis Flou pour lire ses limites et le masque. Dans un calque mixte, ouvrir Teinte : images et verrouillés exclus sont annoncés avec leur sortie. Les autres panneaux attendent leur sauvegarde.

Sauvegarde Sélection **e8f60f9**, push manuel confirmé. Ajustements : sauvegarde de ce compte rendu avec son code et ses preuves ; NR globale différée à la fin de la tranche.

Repères : garde adverse RAS, tsc vert ; compte réel de 40 repères exigé par le banc. Ajustements sauvegardés **f1a6c30**, push manuel confirmé (le journal commun du hook reste sur 74c3bd4).

Guides : garde RAS après correction de la cause « ailleurs » et du point d’insertion du toast Perspective (tsc les a contrôlés). Le banc lit horsDePortee réel ; ancre trop loin puis rechoisie, rôle/couleur/symbole/visibilité sabotés avec le même oracle. Repères sauvegardés **8025962**, hook puis push manuel confirmés.

T1b-2a : interface des cinq panneaux terminée ; garde Texte RAS, tsc vert. Compteur caractères lu à son emplacement visible #tx-compte, CP zéro déplacée sur le même compteur. Les assertions futur/contours avant fiche et lettres non pleines sont conservées. Aide/Échap sans composition laisse le document intact ; lien caché en saisie. Guides sauvegardés **e54bf49** ; push manuel réussi, malgré collision du hook concurrent (remote déjà au bon SHA). NR complète à jouer en fin de tranche ; aucune qualification globale revendiquée.

Couleurs : garde RAS et tsc vert. Replis v1 lisible/absente réellement injectés ; original v2 gardé, prochaine modification OU activation annoncée. Alertes en lectures courtes à 160 %, aucun masquage. Porte interdite pendant composition/Ajustements, réactualisée au clic ⓘ après la fin de texte. Les décors sont rattachés/détachés explicitement ; unicité dans le bon hôte requise ; CP ferme le compagnon avant de viser Actions. T1b-2a **fd04fc3** poussée (collision hook, seconde tentative manuelle déjà à jour).

Studio : garde RAS, tsc vert et banc ciblé vert après rebuild. Chaque titre H3 est contrôlé séparément par l’oracle ; la contre-preuve d’un titre long tombe. Le refus de grain conserve cause, ⚠, couleur alerte et rôle live/alert pour Highlight et Aérographe ; la limite souris/doigt reste visible en six mots. Le panneau ajoute ses mesures fixes à l’Aide et ferme la bulle avec le Studio. **Checkpoint à committer : Studio fait ; reste QuickMenu, HUD, NR globale et captures finales.**

QuickMenu : garde de prose et tsc verts. Le contrat compte les 20 actions, refuse tout ancien libellé « action — description », vérifie les descriptions accessibles et ouvre la bulle courte. La base tombe comme attendu faute de `#qm-actions` et de bulle ; aucune action ni persistance n’a changé. **Checkpoint à committer : QuickMenu fait ; reste HUD, NR globale et captures finales.**

HUD : garde tsc et banc `b` rejoués après rebuild. QuickShape devient « Forme · Échap : annuler » ; le filet dit « ⚠ Affichage bloqué · réessai chaque seconde » ou « ⚠ Erreur interne · dessin maintenu », en couleur d’alerte. Le bandeau sauvegarde conserve une cause courte et la sortie (export/recharge), avec le motif intégral dans `title`, et compose une ligne ≤8 mots quand une perte graphique et une panne coexistent. Les transactions COMPLETE/ABORT gardent leur distinction ; le rejeu garde sa progression et son bouton Annuler. Les bancs Contexte perdu, Écriture refusée et Magasin d’images lisent ces formulations sans supprimer leurs contrôles de disque, de transaction ou de rechargement. **Checkpoint à committer : HUD fait ; reste NR base→patch, captures finales et relecture adverse.**
