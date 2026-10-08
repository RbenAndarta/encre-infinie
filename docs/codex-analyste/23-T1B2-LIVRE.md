# 23 — T1b-2 : compte rendu final et suite de garde

08/10/2026. Base de tranche : **74c3bd4** ; worktree isolé `codex-t1`, branche `t1b2-wip`. Le worktree principal, `vague10-theme` et `main` n’ont pas été modifiés. Bancs Chrome headless, profils temporaires, serveur distinct **4199**.

## État

Sélection/Simplifier, Ajustements, Repères, Guides, Texte, Couleurs, Studio, QuickMenu et HUD sont terminés. La suite de garde a réparé les deux collisions de style d’ⓘ, resserré les trois bancs et remis l’état enregistré en fin du bandeau. Étapes globales finales : `banc:prose` a **190/0/28**, b1 **356/0/86**, b **748/0/162** (OK/KO/contre-preuves). Avant cette suite, le snapshot T1b-2 faisait **190/0/28**, **352/4/86**, **734/14/162** : les 14 KO de `b` provenaient des 5 effets d’Ajustements et de Galerie aux deux tailles ; les 4 KO de b1 concernaient Galerie.

Les 54 paires de captures avant/après de T1b-2 couvrent les deux tailles (1320×840, 1470×800) dans `preuves/t1b2/final-base` et `final-patch`. Les quatre captures comparables du ⓘ Ajustements sont dans `preuves/t1b2/ajust-info-avant` et `ajust-info-apres`.

## Suite de garde du 08/10 : portes, bandeau, alertes et ⓘ

- **Portes Aide.** La garde d’`installerBulles` s’applique à toutes les cibles : sous texte ou ajustement actif, la porte affiche le toast et laisse l’Aide fermée avant tout `togglePopover`. `banc:prose b` couvre Guides, Repères, Sélection et Ajustements sous les deux états actifs, aux deux tailles ; composition, réglage, traits et toast restent vérifiés.
- **Bandeau et vérité d’état.** `detailBandeau` est effacé avec `ligneEnregistrement` à la reprise. Le bandeau n’ajoute pas un second « Sauvegarde suspendue » quand la ligne détaillée le dit déjà. La ligne après perte finit maintenant par « dessin enregistré », après l’action de recharge ; cas (8)/(10) ancrés à la fin : Contexte avant **40/2/6**, patch **42/0/6**. Perte ABORT : le banc vérifie le dernier état de transaction (`ABORT` ou reprise `complete`) et la vérité affichée ; ciblé **10/0/0**.
- **Ajustements et Texte.** Les limites constantes de la voie R sont des lectures neutres, sans ⚠ ni rôle d’alerte. Les deux causes de police complexe ou de table trop grande gardent leur phrase courte et le détail d’origine dans `title`.
- **Studio et Couleurs.** La ligne « pourquoi » de Studio compare texte, titre, classes et attributs avant écriture. Une seule alerte live de palette annonce la cause et la sortie ; l’activation est vérifiée après écriture réelle du format v2.
- **ⓘ.** `#ajust-barre button` étirait l’ⓘ HSB et lui donnait l’accent ; `#ajust-barre .ui-info` restaure 28×28 px, transparent et compact. Le contrat global des `.ui-info` visibles, après chaque surface ouverte aux étapes a/b1/b, impose une taille commune ≤32×32 px et un fond transparent. La contre-preuve `flex:1` + fond accent tombe. La passe a aussi trouvé `#galerie button` qui ajoutait un fond gris : `#galerie .ui-info` l’annule. Ciblé avant **42/2/26**, après **44/0/26** ; les menus Ajustements restent conformes.
- **Bancs resserrés.** Le motif de refus après 10 s est exigé dans le texte, le `title` de `#sans-sauvegarde-texte` ou l’Aide ; le cas passe sur l’avant et le patch. Le message transitoire garde aussi l’interdiction de « n’est plus sauvegardé » ; Écriture refusée **19/0/2** sur les deux côtés.
- **Magasin d’images, couverture complète.** Témoins servis : `/temoin` = 632bc71 (sans T1), `/main` = 799d752, produit avant = `/avant`, patch = `/patch`. Le cas « base muette » lit le motif complet dans le `title` sur les deux côtés. Avant **42/3/1**, patch **43/2/1** ; les KO restants sont deux seuils `<3 s` d’ouverture/montée, mesurés à **3955/8332/5050 ms** avant ; après, deux cas sont à **3622/3129 ms** et le refus muet à **1390 ms**. Les seuils `<3 s` n’ont pas été abaissés. Deux rouges connus de la spec (borne de 10 s ; refus muet de 799d752) restent signalés.
- **Visuel.** Les quatre captures Ajustements avant/après, même décor de banc, sont fournies à 1320×840 et 1470×800. La barre HSB montre avant le rectangle bleu étiré ; après, le petit ⓘ transparent. Le menu Ajustements reste compact. Dans les autres hôtes contrôlés, Galerie était l’autre fond non transparent ; le contrat après correction ne relève aucun autre écart de taille/fond.

## Corrections et preuves ciblées

- Le serveur de banc 4199 sert maintenant les polices sous `/base/` et `/patch/` avec redirection de répertoire et MIME de police correct. La prémisse Texte est tenue sur base et patch : **DejaVuSans#0, 9 contours, 7 glyphes**.
- Le cas `ui-p0b` 4d ouvre bien Gestes et mesure un vrai débordement : contenu **698 px**, vue **470 px**, défilement **0→228 px**, zoom stable. Résultat complet base et patch : **49/0/5** ; le KO « Studio encore ouvert après Échap » n’est pas reproduit.
- La date de Galerie et les données Partager tiennent sur une ligne ; les alertes gardent cause et sortie. Le nom « Stylo 2… » était une fixture qui dupliquait la copie courante : re-sélection de la tuile usine avant chaque copie, **24 duplications** validées, aucun défaut produit de nom établi.
- HUD : les motifs des appelants ont été relus. `?ro` → retirer `?ro`, puis recharger ; autre onglet/verrou → fermer l’autre onglet, puis recharger ; version plus récente → mettre à jour ; objets ou étages illisibles → réimporter un `.encre` sain ; IndexedDB indisponible → exporter puis recharger ; attente de base → fermer les onglets puis recharger ; écriture reprenant seule → fermer l’autre fenêtre. Le motif complet reste dans le titre.
- Le masque Ajustements a été vérifié sur la scène dédiée : **2 traits**, **0 faux pixel sur 640** à ×1, ×40, ×1000 et ×1 000 000. Le banc ciblé est **35/0/2** ; sa contre-preuve décalée de 60 px trouve 64 faux pixels et tombe bien.

## Résultats finaux, base → patch

| Banc | Base | Patch | Lecture |
|---|---:|---:|---|
| prose a / b1 / b, snapshot avant suite → patch final | 190/0/28 · 352/4/86 · 734/14/162 | 190/0/28 · 356/0/86 · 748/0/162 | contre-preuves identiques ; 14 styles corrigés en b |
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
| contexte-perdu | 40/2/6 | 42/0/6 | cas (8)/(10) ancrés ; 2 KO corrigés |
| pannes | 43/0/4 | 43/0/4 | identique |
| ecriture-refusee | 19/0/2 | 19/0/2 | identique |
| import-panneaux | 14/0/1 | 14/0/1 | identique |
| images-magasin, couverture avec témoins | 42/3/1 | 43/2/1 | cause 10 s OK sur les deux ; 3 puis 2 KO temporels <3 s, mêmes deux cas |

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

## Relecture et contre-preuves

La lecture finale a vérifié les sélecteurs d’hôte, les deux règles d’exception, le sélecteur du `title` dans le banc Magasin et la cohérence des états du bandeau. `tsc --noEmit` et `git diff --check` sont rejoués avant commit. Les contre-preuves du QuickMenu, des alertes de sûreté et du contrat ⓘ tombent toutes ; l’étape b compte **162 CP détectées, 0 ratée**. Les différences au bit mentionnées plus haut restent des échecs constatés, pas des CP.

## Vu, non traité

Les KO/empreintes de l’oracle du zigzag texte et les deux comparaisons bit à bit d’overlays demandent un diagnostic séparé. Le banc gomme-stylet conserve sa contre-preuve ratée préexistante des deux côtés. Magasin d’images conserve ses deux seuils temporels `<3 s` en échec avant comme après, et ses deux rouges connus de spec ; les assertions n’ont pas été abaissées. Vocabulaire global, largeur de parité et pellicule Repères restent hors périmètre T1b-2.

## Geste de 2 minutes pour Reda

Sur un document d’essai : ouvre Sélection et Simplifier, vérifie Halo puis annule ; ouvre Ajustements, pose un masque et regarde le compte des traits exclus ; ouvre Repères puis Guides, éloigne un guide et vérifie cause/remède ; ouvre Texte et vérifie l’alerte police avant de poser ; ouvre Couleurs et détache puis rattache le compagnon ; dans Studio vérifie le refus du grain et sa raison ; ouvre QuickMenu, choisis un secteur et vérifie son effet puis son ⓘ ; ouvre Actions → Partager et compare export, rejeu, référence et document ; ouvre Galerie et vérifie une carte normale puis l’état d’alerte. Enfin, sur un document jetable seulement, ajoute `?ro=1` et vérifie la sortie de lecture seule dans le HUD.
