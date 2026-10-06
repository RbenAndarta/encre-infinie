# 18 — T1b-1 livré : Partager, Information, Aide et Galerie

06/10/2026 · worktree **codex-t1**, branche **t1b1-wip**, base **717ba87**. Un seul commit contenant ce rapport. Arbre principal, vague10-theme et main intacts. **T1b-2 n’est pas commencé.**

Les panneaux montrent des libellés, valeurs et lectures courtes. Six portes ⓘ réutilisent T1a ; les explications complètes rejoignent huit rubriques de l’Aide. Les pertes actives restent visibles **avant validation**, avec **⚠, --alerte et rôle live/alert** : export SVG/PDF (gomme, doux et autres pertes déjà signalées), rejeu, stockage non garanti/refusé, index indisponible, secours et exclusion des traits effacés du .encre. Le rappel « Exporte régulièrement une copie en .encre. » reste visible même avec persistance accordée.

## Diff et checklist §2

Production : **index.html**, **panneau-ui.ts**, **prefs.ts**, **exporter.ts**, **rejeu.ts**, **vectoriel.ts**, **galerie.ts**. Banc : **banc-prose.mjs**. Diff code : **8 fichiers, 401 insertions, 163 suppressions**, plus rapport et preuves. Aucune modification du moteur, du format, de l’historique, des largeurs de parité ni des autres panneaux. Lectures détaillées et conditions d’avertissement conservées ; présentation courte distincte. Tous les autres bancs restent identiques à la base, y compris banc-secours.

- **Unités** : comptes documentaires sans dimension, dates locales, px de dessin/A4 à 96 ppp et ms du calcul existant inchangés ; caractères/mots et rectangles CSS seulement dans le banc. Aucune conversion ni comparaison moteur ajoutée.
- **État transitoire** : aucun nouveau drapeau trait/calque ; montage normal/dense, queue, purge, composition, tuiles et vignettes inchangés. Les deux nouvelles portes Galerie suivent **occupe** à toutes les entrées/sorties (bascule, duplication, suppression, restauration, rejet). Les bulles se ferment au changement d’onglet, à Échap et à la fermeture du Hub/Galerie ; garde Galerie occupée conservée. Sabotages restaurés en finally.
- **TDZ** : imports de module UI sans dépendance moteur ; rien ajouté au couloir tools.install→clearSelection. Initialisation et portes d’Aide vérifiées dans Chrome.
- **Boucle de fond** : aucun observer, rAF, cuisson ni abonnement par frame ajouté. poserLectures compare le contenu avant remplacement, uniquement au rendu froid des panneaux. Panneaux au repos et vrai pointeur avec compagnon : **0 mutation/pose/écriture de placement** après stabilisation.
- **Fondu/geste** : encre, fades, mouvements et undo inchangés. Composants T1a conservés ; bulles au toucher/clavier, focus vers l’Aide et sorties éprouvés. Rien ajouté au pointermove.
- **Vérité document/rendu** : nombres tirés des modèles existants, jamais de meshes/chunks ; banc avec vrais traits, bandes, doux, aplat, image, annulé, catalogue, persistance et secours. Export natif vérifie traits vivants et octets ; rejeu vérifie le gel sans modifier le document.

## Rouge → vert et contre-preuves

Chrome **headless**, profils temporaires, builds figés servis sur **4199** ; un banc à la fois. Aux tailles **1320×840 et 1470×800**, même banc final sur les deux produits.

| Produit / étape | OK | KO | CP détectées / ratées |
|---|---:|---:|---:|
| 717ba87, structures absentes | 196 | 64 | 34 / 0 |
| Patch avant le dernier verrou Galerie | 336 | 4 | 78 / 0 |
| Patch final | 340 | 0 | 82 / 0 |
| Préférences T1a sur patch final | 178 | 0 | 24 / 0 |

À 1320×840, caractères comptabilisés par le même oracle : **Partager 1562→288**, **Information 428→211**, **Aide rapide 323→0**, **Galerie 309→124**. Les valeurs, contrôles, noms de document et la pleine Aide ne sont pas supprimés.

Les structures absentes sur la base restent rouges ; leurs vérifications dépendantes ne sont pas revendiquées. Nom de document utilisateur : seule exemption nouvelle, limitée à **#info-doc.ui-document-nom**, séparée des lectures. Aucun paragraphe d’Actions/Aide rapide exempté. La pleine Aide reste l’emplacement prévu pour les explications.

Les CP de sûreté utilisent la **vraie cause active** : masquer l’alerte, retirer son symbole, sa couleur ou son rôle doit faire tomber le même prédicat. Les CP de prose longue et de faux habillage de lecture restent actives. Export SVG/PDF, rejeu, refus/accord de persistance, index mort/anormal, suppression/secours et .encre annulé éprouvés avant validation. Portes ⓘ : toucher, Enter, Échap, réouverture, changement d’onglet, focus dans le détail d’Aide.

banc:prose accepte les ports sauf **5173/4180/7331**. Garde de port vérifié hors navigation sur 4199/4203/80 et les trois ports interdits ; navigation de cette campagne exclusivement sur 4199. Étape **b1** bornée à cette tranche ; étape **b** conserve et nomme **« T1b-2 à venir »** les surfaces futures, sans les annoncer vertes.

## Non-régression : base → patch

Valeurs **OK/KO/CP** ; journaux complets et codes de sortie archivés. Les bilans identiques des bancs incomplets ne constituent pas une qualification complète.

| Banc | 717ba87 | Patch | Qualification / limites |
|---|---|---|---|
| panneaux | 316/0/14 | 316/0/14 | 20 rouges Hub connus |
| ui-p0b | 6/2/1 | 6/2/1 | incomplet |
| ui-studio | 255/0/12 | 255/0/12 | qualifié |
| filet-toast | 14/0/2 | interrompu | qualifié |
| contexte | 42/0/6 | 42/0/6 | qualifié |
| surete | 6/0/1 | 6/0/1 | qualifié |
| secours | 52/0/8 | 52/0/8 | 3 non joué(s) |
| pannes | 43/0/4 | 43/0/4 | qualifié |
| ecriture-refusee | 19/0/2 | 19/0/2 | qualifié |
| export-teinte | 7/0/1 | 7/0/1 | qualifié |
| import-panneaux | 14/0/1 | 14/0/1 | qualifié |
| reference | 52/0/3 | 52/0/3 | qualifié |
| stage-repos | 91/0/6 | 91/0/6 | 2 non joué(s) |
| popover | 12/0/2 | 12/0/2 | qualifié |
| echap | 8/1/1 | 8/1/1 | 1 CP ratée(s) |
| habillage | 39/0/4 | 39/0/4 | 1 non joué(s) |
| barres | 20/0/8 | 20/0/8 | qualifié |
| ui-barre | 34/1/4 | 34/1/4 | incomplet |
| selections-nommees | 19/1/0 | 19/1/0 | incomplet |
| qs-modificateurs | 69/0/17 | 69/0/17 | 1 CP ratée(s); 2 non joué(s) |
| vignettes | 11/0/3 | 11/0/3 | qualifié |
| couverture-geste | 4/0/0 | 4/0/0 | rouge; X seulement ; aucune CP, non qualifié |
| stage-repos X | 44/0/2 | 44/0/2 | X au pixel, témoin 717ba87 |

**Limites identiques à la base :** P0b interrompt la suite sur la composition Texte à Échap ; Échap retrouve ce KO et une CP ratée ; UI/Barre retrouve la composition non terminée ; Sélections nommées s’interrompt sur un timeout de prémisse. QuickShape : une CP ratée et deux cas non joués. Secours : trois cas non joués (fidélité au bit, échec index après restauration, document multi-lots). Habillage : survol stylet non joué. Repos complet : deux témoins historiques non joués ; sa section X est comparée au pixel à 717ba87. Couverture X : quatre contrôles fonctionnels seuls, pas de CP propre, aucune qualification complète revendiquée. Les vérifications neutres des vignettes sont rejouées avec 717ba87 comme témoin.

## Relecture adverse et preuves

**Un seul sous-agent, lecture seule ; cinq passes. Verdict final : RAS.** Quatre P2 vérifiés puis corrigés : exclusion .encre invisible avant validation, assertion secours lisant une information cachée, bulles survivant à la fermeture, accès Galerie→Aide pendant occupation. Avertissement natif visible ajouté, règle secours raccourcie avec « remplace » et « dernier », banc-secours restauré intégralement ; fermetures aux sorties. Dernière passe : verrou honoré dans tous les finally ; transaction IDB concurrente réelle, arrêt des événements tardifs, CP au même prédicat ; aucune modification du chemin chaud.

Typecheck `node node_modules/typescript/bin/tsc --noEmit`, syntaxe du banc et `git diff --check` : **verts**. Les sept fichiers de production sont identiques au build mesuré (SHA256 archivés).

[Rejouer et provenance](preuves/t1b1/REJOUER.md), sources, journaux, JSON, garde et captures dans **preuves/t1b1/**. Captures AVANT/APRÈS aux deux tailles : Partager/export/rejeu/référence/.encre, Information, Aide, Galerie normale et en alerte. Les rubriques détaillées et leurs portes sont également capturées.

## Vu, non traité

- **T1b-2** : Ajustements, Guides, Texte, Repères, Couleurs, Studio, QuickMenu, HUD ; prose et vocabulaire global T3+T5 réservés au prochain mandat.
- **Hub** : 20 débordements horizontaux connus, identiques aux deux côtés ; aucun changement de largeur ni d’onglets.
- **Information** : bouton « Copier les diagnostics » sans gestionnaire déjà sur la base ; aucun ajout hors mandat.
- **Préexistant** : la touche ? peut encore ouvrir l’Aide pendant une occupation de Galerie ; seule notre nouvelle porte tactile/cliquable est corrigée. Ouverture générale dans main.ts/aide.ts hors tranche.
- Les KO, CP ratées et cas non joués du tableau restent présents et sont nommés ; aucun oracle assoupli pour les effacer. Les KO moteur antérieurs hors surfaces touchées ne sont pas revendiqués comme rejoués ici.

## Le geste de 2 minutes pour Reda

Après report validé par Claude : ouvrir **Actions→Partager**, comparer les lectures export/rejeu/.encre/référence, ouvrir ⓘ puis le détail d’Aide, revenir et presser Échap. Sur un dessin avec gomme et Aérographe, choisir SVG puis PDF : les **⚠** doivent rester visibles avant Exporter. Annuler un trait : l’exclusion .encre reste annoncée. Visiter **Information**, puis **Aide**. Dans **Galerie**, voir le rappel de sauvegarde ; sur un document d’essai, supprimer puis constater le secours et son avertissement de remplacement. Ne supprimer aucun document de travail pour ce test. Juger l’encombrement et la lisibilité aux deux tailles, sans commencer T1b-2.

## Reprise par Claude (06/10 soir, Codex à sa limite)

- Le travail de Codex a été sauvé en 9779c65 (t1b1-wip), puis vérifié.
- Garde PASSE AVEC RÉSERVES : 0 bloquant, 3 À CORRIGER. Deux sont corrigés ici :
  1. Les refus disent leur CAUSE et leur sortie DANS le panneau. Avant, on lisait « ⚠ … voir l'Aide » et la raison était cachée.
     - Export : « Aucune région choisie », « Aucune sélection », « Aucune encre visible », « Trop grand · redescends à ×N », « Trop grand · maximum N px de côté ».
     - Rejeu : « Termine le geste en cours », « Aucun trait à rejouer », « Trop de traits · maximum N », « Moteur de repli · recharge sans ?legacy=1 », « Safari n'encode pas la vidéo »…
     - Un seul jeu de conditions fournit les deux longueurs de texte (`refuserBref`).
     - Le « 0 × 0 px » d'un refus n'est plus affiché.
  2. La carte de Galerie dit sa cause en clair : « ⚠ Illisible · aucune base associée », « ⚠ Base partagée avec « X » ». Avant, la cause n'était que dans un `title`, invisible au toucher et au clavier.
- DETTE notée (3ᵉ À CORRIGER) : `role=alert` est recréé à chaque `rendre()` de la Galerie, et le conteneur `aria-live` s'y ajoute. Les lecteurs d'écran ré-annoncent donc ces alertes. Le banc exige `role=alert` sur chaque ligne de sûreté : la corriger demande de revoir aussi cette exigence (role=status pour les états permanents). À traiter avec les composants communs (T3).
- Bancs sur l'arbre corrigé :
  - prose b1 : 340 OK / 0 KO / 82 CP ;
  - prose a : 178 / 0 / 24 ;
  - secours : 52 / 0 / 8 CP (3 non joués, comme la base) ;
  - export-teinte : 7 / 0.
- NR de Codex : identique à la base partout, sauf ecriture-refusee (1 image à 33,3 ms pendant le flush, machine chargée), rejoué seul.
