# 17 — T1a livré : Préférences en rangées, version finale

06/10/2026 · branche **t1-prose-wip**, worktree **codex-t1** uniquement. Base produit **e688d89**, T1a sauvée **d1d194c**, puis les cinq corrections dans le commit contenant ce rapport. Arbre principal et branches vague10-theme/main intacts. **T1b attend le feu vert séparé.**

Neuf rangées, quatre sous-pages permanentes, contrôles natifs et Aide accessibles ; modèles, ids et valeurs d’usine conservés. Composants réutilisables : rangée, interrupteur, sous-page, bulle de deux lignes. Les informations longues restent dans l’Aide.

## Les cinq corrections

1. P0b/4d : vraie fenêtre **1320×600**, texte **160 %**, vrais contrôles ; viewport/préférence restaurés en `finally`. Oracle défilement + zoom inchangé conservé.
2. Anciens sélecteurs retirés des cinq sites demandés ; contrôle absent ou invalide → **« interrupteur absent »**. Trois sabotages de contrôles qualifient ce refus.
3. Conflit : **« ⚠ Vider : toucher et frotter à 3 doigts »**, couleur existante **--alerte**, remède direct dans ⓘ. Matériel requis et détails restent dans l’Aide.
4. Choix proche de Procreate : emplacement d’aide avant les valeurs/contrôles, bord droit commun. Aux deux tailles : interrupteurs **291/263/263 → 299/299/299 px**, chevrons **299/291/291/291 → 299/299/299/299 px**. Écart maximal **36 → 0 px** ; seuil inchangé **1 px**.
5. NR manquante rejouée sur le produit corrigé, en séquence. Chaque bilan est identique à la base, qualifications et KO préexistants compris.

## Diff et auto-checklist §2

Delta d1d194c → correction : **7 fichiers de code, 118 insertions, 27 suppressions**, plus ce rapport et ses preuves. Production : **index.html** (grille accueil, couleur, résumé ⓘ), **src/prefs.ts** (libellé). Bancs : **prefs-pilote**, **ui-p0b**, **prose**, **deux-barres**, **qs-modificateurs**. Aucun moteur, autre panneau, largeur de parité ni vocabulaire général modifié.

- **Unités** : bords et seuil 1 en px CSS du viewport ; hauteur 600 en px CSS ; comptes 3/4 sans dimension. ms/s et coordonnées du dessin inchangés.
- **État transitoire** : aucun nouvel état de trait/calque ; montage normal/dense, queue, purge, composition, tuiles et vignettes inchangés. Viewport, réglage, id, texte et style des sabotages restaurés en `finally`.
- **TDZ** : aucun ajout au couloir tools.install→clearSelection ; aucun nouveau callback d’initialisation en production. Démarrage Chrome vérifié.
- **Boucle de fond** : aucun observer, rAF, cuisson ou abonnement ajouté ; après convergence + un trait, mêmes chemins. Repos 30 frames : zéro mutation/pose/écriture de placement.
- **Fondu/geste** : aucun fondu ou déplacement d’encre modifié ; premier geste canvas consommé, compagnon et interruptions vérifiés. Aucun travail ajouté par pointermove.
- **Vérité document/rendu** : modèles, stockage, sélection et comptes d’encre lus via leurs données existantes. Alignement prouvé sur rectangles rendus, aucun état du document déduit d’un cache.

## Mesures définitives

Chrome headless, profils temporaires, port **4199**, **un banc à la fois**, un seul sous-agent pour la garde. Prose aux tailles **1320×840 et 1470×800**. Banc final :

| Produit | OK | KO | CP détectées / ratées |
|---|---:|---:|---:|
| e688d89, structures T1a absentes | 10 | 24 | 8 / 0 |
| d1d194c, avant les cinq corrections | 172 | 6 | 24 / 0 |
| T1a corrigé | **178** | **0** | **24 / 0** |

Les 6 KO avant correction sont alignement, signal d’alerte et remède, aux deux tailles. Huit CP de prose, quatre de bords déplacés, six de contrôles absents, six de conflits privés de symbole/couleur/remède. Aucun nouveau masque/exemption, aucun oracle assoupli. Les contrôles dépendant des structures absentes sur e688d89 ne sont pas revendiqués comme joués.

| NR | Base e688d89 : OK/KO/CP | Corrigé : OK/KO/CP | Qualification |
|---|---|---|---|
| P0b | 48/0/5 | **48/0/5** | 4d réellement joué des deux côtés |
| Panneaux | 316/0/14 | **316/0/14** | droitier/gaucher, deux tailles ; 20 rouges Hub connus identiques |
| Gestes | 27/0/6 | **27/0/6** | interruptions réelles |
| Gomme/Échelle | 16/1/3 | **16/1/3** | KO antérieur ; 1 non joué identique |
| Harmonie | 2/1/0 | **2/1/0** | parsing USINE introuvable, antérieur ; suite non qualifiée |
| Deux barres | 20/0/8 | **20/0/8** | pilotes natifs obligatoires |
| QuickShape | 69/0/17 | **69/0/17** | 1 CP ratée + 2 non joués, identiques ; banc non qualifié |

P0b/4d : hauteur interne **470 px** ; contenu base **4351 px**, corrigé **698 px** ; scrollTop **0→480 / 0→228** ; zoom identique avant/après chaque geste. Le précédent faux décor 698/698 est remplacé, pas toléré.

**Garde indépendante : PASSE, 0 bloquant.** Première passe : production RAS, CP couleur/remède manquantes ; ajout de sabotages indépendants repassés au même prédicat, restauration en finally, puis RAS. Dernier rouge/vert rejoué avec ces **24 CP**. `node node_modules/typescript/bin/tsc --noEmit` : **vert** ; `git diff --check` et syntaxe des bancs : **verts**.

## Preuves et « Vu, non traité »

[Rejouer et provenance](preuves/t1a/corrections/REJOUER.md) · JSON et journaux complets, SHA256 des sources, garde et captures dans **preuves/t1a/corrections/**. [Accueil avant](preuves/t1a/corrections/corrections-avant-qualifie-prose/1320x840-prefs-accueil.png) → [accueil après](preuves/t1a/corrections/corrections-final-qualifie-prose/1320x840-prefs-accueil.png) ; mêmes captures à 1470×800. [Conflit visible](preuves/t1a/corrections/corrections-final-qualifie-prose/1320x840-prefs-variantes.png). Captures initiales des cinq vues également conservées dans preuves/t1a/.

- Onglets du Hub : 20 cas rouges connus, hors mandat ; vocabulaire et autres panneaux réservés à T3+T5/T1b.
- Gomme/Échelle et Harmonie restent rouges. CP magnétisme de QuickShape non détectée : défaut du banc antérieur, assertion conservée.
- Campagne complète précédente e688d89/a2 archivée : mêmes KO Texte 1, Harmonie 1, Gomme/Échelle 1, Gomme/Règle 1, Effets/Zoom 22, Gomme/Stylet 16. Les bancs hors delta ne sont pas revendiqués comme rejoués sur la correction présente.
- Prémisse des sélections nommées déjà en échec avant T1a ; banc T1b/Couleurs à qualifier à son futur feu vert. Aucun traitement hors des cinq points.

## Le geste de 2 minutes pour Reda

Ouvrir Actions→Préférences. Comparer les trois interrupteurs et les quatre chevrons : même bord droit. Basculer gaucher et barre classique, visiter Pression puis Gestes, revenir avec ‹ et Échap. Choisir **Vider** pour trois doigts avec frottement actif : voir **⚠** en jaune et ouvrir ⓘ pour son remède ; consulter l’Aide. Réinitialiser, vérifier les valeurs et dessiner après fermeture. Jugement sur le worktree/build isolé après report par Claude, sans toucher au document de 5173.
