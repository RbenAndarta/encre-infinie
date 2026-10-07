# 23 — T1b-2 : requalification finale en cours

07/10/2026. Base **74c3bd4**, branche **t1b2-wip**, worktree **codex-t1** uniquement. Chrome headless, profils temporaires, serveur séparé **4199**. Aucun changement de moteur, de pellicule Repères ni de branche de Reda.

## État et suite

Sélection/Simplifier, Ajustements, Repères, Guides, Texte, Couleurs, Studio, QuickMenu et HUD sont implémentés. Prose finale a/b1/b verte ; **54 paires AVANT/APRÈS** archivées aux deux tailles dans preuves/t1b2/final-base et final-patch. **Restent NR complète, requalification de la CP fatale sur la base et compte rendu final.** Les résultats interrompus ne sont pas des preuves.

## Corrections de sortie

- Galerie : date courte sur une ligne, horodatage complet dans le titre.
- Partager : dimensions/cadence du rejeu, remplacement/secours, statut de référence séparés par donnée ; aucune perte retirée.
- Préférences : conflit « Vider : 3 doigts » puis « Toucher et frotter » ; indicateur/couleur conservés, information tactile permanente ET remède dans ⓘ.
- Texte : contours et lettres non pleines séparés ; absence et import de police visibles avant le posé.
- Brosses : aucun défaut de concaténation. Les suffixes successifs venaient de copies de copies, vrais noms de brosse. Le décor crée maintenant 24 copies du même Stylo et exige 24 succès ainsi que « Stylo 25 ».
- Palettes : décor explicitement rattaché au dock et unicité exigée avant la mesure de #palette.
- HUD : motifs réels lus dans main.ts/persist.ts. ?ro → retirer ?ro puis recharger ; autre écrivain → fermer l’autre onglet puis recharger ; version récente → mettre à jour ; objets/étages illisibles → réimporter un .encre sain ; ouverture bloquée/muette → fermer les onglets puis recharger. Montée reprenant seule → fermer l’autre fenêtre.
- Fatal explicitement « Sauvegarde suspendue », distinct du refus repris en file ; connexion fermée distincte d’écriture refusée ; base revenue annoncée comme revenue. Contexte perdu : écriture coupée/en cours/échouée/enregistrée distinguées, jamais « enregistré » avant reçu. Motifs complets dans le titre.
- QuickMenu : nom accessible conservé, effet en titre et description séparée ; bulle fermée sur toutes les sorties du choix. Oracle renforcé, CP active retire la description du DOM.

## Environnement réparé

Le serveur temporaire servait /base sans redirection /base/. L’URL relative des polices demandait /polices/… : HTTP 404. Redirection des répertoires et MIME TTF/OTF ajoutés **hors dépôt**. Preuve base : **DejaVuSans#0**, 9 contours, 7 glyphes ; texte **31 OK / 1 KO / 9 CP**, seul KO connu empreinte du zigzag. ui-p0b base **48 OK / 0 KO / 5 CP**, 4d réellement débordant 698/470 px à 160 %. Les anciens arrêts sur police null et Studio encore ouvert sont invalides pour la NR.

## Checklist §2, ensemble du diff

1. **Unités** : producteurs, conversions, seuils et budgets inchangés ; valeurs/états séparés. Date raccourcie seulement à l’affichage.
2. **Transitoire** : aucun état trait/calque ajouté ; bulles fermées aux sorties, liens Aide protégés pendant composition/réglage ; fatal, transitoire et perte graphique gardent leurs transitions.
3. **TDZ** : imports DOM sans dépendance moteur ; caches déclarés avant installation, accès après montage ; typecheck vert.
4. **Fond** : aucun observer/rAF/cuisson ajouté ; pool Ajustements créé à froid ; écritures comparées ; HUD seulement aux événements d’état, jamais par frame.
5. **Fondu/geste** : fades, undo, découpe et chemin pointeur→pixel inchangés ; rowdrag/composition préservés ; aucune allocation nouvelle au mouvement.
6. **Vérité document/rendu** : comptes/exclusions/facettes/glyphes des mêmes producteurs ; état disque sur reçu de transaction. Oracles de sûreté préservés : ancien/nouveau vocabulaire exprime les mêmes états.

## Mesures déjà prises, OK / KO / CP

| Banc | Base | Patch | Portée |
|---|---|---|---|
| Prose a, final | 178/0/26 | 178/0/26 | complet, CP toutes détectées |
| Prose b1, final | 340/0/84 | 340/0/84 | complet, CP toutes détectées |
| Prose b, final | requalification CP en attente | 612/0/166 | complet, aucune CP ratée sur le patch |
| Texte, police réparée | 31/1/9 | à rejouer | base qualifiée |
| ui-p0b, police réparée | 48/0/5 | à rejouer | base qualifiée |
| Prose b, première correction | à rejouer | 606/4/162 | avant séparation du conflit, pas le patch final |

Pré-NR b après corrections : **612/0/166**. La campagne finale rejoue le sabotage réel QuickMenu. Base b initiale **442/148/100**, avec deux CP fatales ratées artificiellement parce que le sabotage laissait le motif ancien « plus rien ne sera enregistré ». Le sabotage retire désormais toutes les annonces de cet état ; base b à requalifier. Le serveur corrigé est archivé dans preuves/t1b2/outils/server.mjs.

Les bancs ciblés historiques étaient verts pour les neuf panneaux ; ils ne remplacent pas la campagne finale. Les anciens chiffres NR interrompus sont conservés dans les logs mais exclus du tableau final.

## Garde adverse

Tout le diff 74c3bd4..état courant relu : RAS moteur sur les six classes. Quatre corrections demandées puis code relu RAS : cycle de bulle QuickMenu, nom/description accessible, prédicat fatal trop large, refus ancien absent du détecteur base. Deux CP ensuite renforcées : retirer aussi l’état fatal ancien ; sabotage réel du DOM QuickMenu, même lecteur et restauration finally. Qualification des CP en cours.

## Vu, non traité

Vocabulaire global, dimensions de parité et pellicule Repères hors tranche. KO moteur connus à comparer exactement après campagne ; aucun banc non rejoué implicitement qualifié.

## Le geste de 2 minutes pour Reda

Document d’essai : sélection → Halo/Simplifier (réduction/déviation/⌘Z), Ajustements → masque (exclusions/limites), Repères/Guides (portée/rechoisir), Texte (contours/police avant pose), Couleurs/compagnon (palette/ⓘ), Studio (grain refusé/limite souris), q → maintien d’un secteur → ⓘ → fermer/réouvrir, puis Actions Partager/Galerie (une donnée par ligne). HUD : ouvrir un document d’essai avec ?ro=1, lire son motif et sa vraie sortie. Ne simuler aucune panne sur le document de travail de Reda.
