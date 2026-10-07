# 23 — T1b-2 : compte rendu final

07/10/2026. Base de comparaison : **74c3bd4** ; worktree isolé `codex-t1`, branche `t1b2-wip`. Le worktree principal, `vague10-theme` et `main` n’ont pas été modifiés. Bancs Chrome headless, profils temporaires, serveur distinct **4199**.

## État

Sélection/Simplifier, Ajustements, Repères, Guides, Texte, Couleurs, Studio, QuickMenu et HUD sont terminés. `banc:prose` est vert sur tout le patch final : étape a **178/0/26**, b1 **340/0/84**, b **612/0/166** (OK/KO/contre-preuves). Les étapes a et b1 ont les mêmes chiffres sur la base. La base b, antérieure à T1b-2, fait **442/148/100** ; ces 148 échecs correspondent aux cas de T1b-2 absents sur cette base.

Les 54 paires de captures avant/après couvrent les deux tailles (1320×840, 1470×800) dans `preuves/t1b2/final-base` et `final-patch`. Les 24 captures patch touchées par les derniers changements ont été régénérées depuis l’état final.

## Corrections et preuves ciblées

- Le serveur de banc 4199 sert maintenant les polices sous `/base/` et `/patch/` avec redirection de répertoire et MIME de police correct. La prémisse Texte est tenue sur base et patch : **DejaVuSans#0, 9 contours, 7 glyphes**.
- Le cas `ui-p0b` 4d ouvre bien Gestes et mesure un vrai débordement : contenu **698 px**, vue **470 px**, défilement **0→228 px**, zoom stable. Résultat complet base et patch : **49/0/5** ; le KO « Studio encore ouvert après Échap » n’est pas reproduit.
- La date de Galerie et les données Partager tiennent sur une ligne ; les alertes gardent cause et sortie. Le nom « Stylo 2… » était une fixture qui dupliquait la copie courante : re-sélection de la tuile usine avant chaque copie, **24 duplications** validées, aucun défaut produit de nom établi.
- HUD : les motifs des appelants ont été relus. `?ro` → retirer `?ro`, puis recharger ; autre onglet/verrou → fermer l’autre onglet, puis recharger ; version plus récente → mettre à jour ; objets ou étages illisibles → réimporter un `.encre` sain ; IndexedDB indisponible → exporter puis recharger ; attente de base → fermer les onglets puis recharger ; écriture reprenant seule → fermer l’autre fenêtre. Le motif complet reste dans le titre.
- Le masque Ajustements a été vérifié sur la scène dédiée : **2 traits**, **0 faux pixel sur 640** à ×1, ×40, ×1000 et ×1 000 000. Le banc ciblé est **35/0/2** ; sa contre-preuve décalée de 60 px trouve 64 faux pixels et tombe bien.

## Résultats finaux, base → patch

| Banc | Base | Patch | Lecture |
|---|---:|---:|---|
| prose a / b1 / b | 178/0/26 · 340/0/84 · 442/148/100 | 178/0/26 · 340/0/84 · 612/0/166 | patch vert ; b rouge sur base antérieure |
| panneaux | 316/0/14 | 316/0/14 | identique |
| ui-studio | 255/0/12 | 255/0/12 | identique |
| ui-p0b | 49/0/5 | 49/0/5 | identique, 4d déborde réellement |
| texte | 31/1/9 | 31/1/9 | même nombre de KO ; voir réserve ci-dessous |
| texte-colonne | 20/0/2 | 20/0/2 | identique |
| effets-zoom | 78/22/2 | 78/22/2 | 22 KO préexistants identiques |
| overlays-zoom, témoin fourni | 98/2/3 | 98/2/3 | les deux mêmes comparaisons au bit échouent ; voir réserve |
| symetrie-profonde | 517/4/4 | 521/0/4 | quatre cas de tranche absente sur la base ; patch vert |
| harmonie | 2/1/0 | 2/1/0 | KO préexistant identique |
| gomme-échelle | 16/1/3 | 16/1/3 | KO préexistant identique |
| gomme-règle | 51/1/1 | 51/1/1 | KO préexistant identique |
| gomme-stylet | 33/16/1, 1 CP ratée | 33/16/1, 1 CP ratée | KO et CP ratée identiques |
| filet-toast | 14/0/2 | 14/0/2 | identique |
| contexte-perdu | 42/0/6 | 42/0/6 | identique |
| pannes | 43/0/4 | 43/0/4 | identique |
| ecriture-refusee | 19/0/2 | 19/0/2 | identique |
| import-panneaux | 14/0/1 | 14/0/1 | identique |

## Réserves sans masquage

`banc:texte` garde son KO historique du zigzag sur chaque côté. La prémisse de police est valide. L’empreinte attendue par le banc est `bebf0850`, alors que les exécutions finales produisent des empreintes différentes (base et patch), et elles varient aussi d’un rejeu à l’autre ; le compteur reste exactement **1 KO par côté**. Je ne modifie pas cet oracle ni ne présente la comparaison comme exacte.

`banc:overlays-zoom` a été rejoué avec `ENCRE_TEMOIN` explicite. Les tests fonctionnels et la couverture du masque passent ; les mêmes assertions de comparaison au bit `sceneA` et `sceneA40` échouent sur base et patch (différences dans sélection et image), `sceneB` passe. Le résultat est donc **98/2**, pas vert. Les deux erreurs ne sont pas masquées par le résultat pixel du masque.

KO de référence demandés et conservés : texte **1**, Harmonie **1**, gomme-échelle **1**, gomme-règle **1**, effets-zoom **22**, gomme-stylet **16** — mêmes comptes base et patch. Gomme-stylet garde aussi sa CP ratée sur les deux côtés, sans aggravation. Les anciens overlays sans témoin (96/0/2, sortie 3) sont invalides et remplacés par les mesures ci-dessus.

## Checklist protocole §2 — diff complet

1. **Unités** : aucun producteur, unité, seuil ni budget modifié ; textes de données abrégés seulement à l’affichage, détails conservés dans `title`/ⓘ.
2. **Transitoire** : aucun état du document ajouté ; sorties de panneaux et bulles préservées ; alertes et causes actives restent annoncées.
3. **TDZ** : imports DOM et initialisations restent dans l’ordre ; `tsc --noEmit` passe.
4. **Fond** : aucun observer, rAF ou travail de rendu ajouté ; le banc des ajustements confirme deux gestes reçus par le canevas après réduction de la barre.
5. **Fondu et geste** : chemin pointeur→pixel et historique inchangés ; aucune nouvelle allocation/branche au mouvement ; focus et gestes clavier vérifiés par les bancs UI.
6. **Vérité document/rendu** : les comptes et exclusions viennent des producteurs existants ; les alertes donnent leur cause et une sortie réelle ; aucun oracle de sûreté n’a été affaibli.

## Relecture adverse, contre-preuves

Relecture adverse du diff complet **74c3bd4..HEAD** effectuée avant clôture : **RAS**, aucun défaut produit/sûreté avéré ni assertion affaiblie. Les CP QuickMenu, arrêt réel des annonces fatales et sabotage des contrats de sûreté sont jouées ; prose b compte **166 CP détectées, 0 ratée**. Les bancs dédiés gardent leurs contre-preuves respectives. Les différences au bit mentionnées ci-dessus restent des échecs constatés, pas des CP.

## Vu, non traité

Les KO/empreintes de l’oracle du zigzag texte et les deux comparaisons bit à bit d’overlays demandent un diagnostic séparé. Le banc gomme-stylet conserve sa contre-preuve ratée préexistante des deux côtés. Vocabulaire global, largeur de parité et pellicule Repères restent hors périmètre T1b-2.

## Geste de 2 minutes pour Reda

Sur un document d’essai : ouvre Sélection et Simplifier, vérifie Halo puis annule ; ouvre Ajustements, pose un masque et regarde le compte des traits exclus ; ouvre Repères puis Guides, éloigne un guide et vérifie cause/remède ; ouvre Texte et vérifie l’alerte police avant de poser ; ouvre Couleurs et détache puis rattache le compagnon ; dans Studio vérifie le refus du grain et sa raison ; ouvre QuickMenu, choisis un secteur et vérifie son effet puis son ⓘ ; ouvre Actions → Partager et compare export, rejeu, référence et document ; ouvre Galerie et vérifie une carte normale puis l’état d’alerte. Enfin, sur un document jetable seulement, ajoute `?ro=1` et vérifie la sortie de lecture seule dans le HUD.
