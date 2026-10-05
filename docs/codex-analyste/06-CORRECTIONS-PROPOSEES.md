# Corrections proposées — sélection au lasso après gommage

Date : 4 octobre 2026.

Code de référence : projet `endless paper`, commit `e34fa739e73936e5e79a6bc58410cc221d997883`.

**Statut : proposition technique uniquement. Aucun correctif appliqué au code.** Les reproductions citées proviennent de la revue précédente ; elles démontrent le défaut actuel, pas la réussite des corrections proposées.

Ce document développe la proposition discutée avec Reda pour le lasso. Les autres erreurs et leurs corrections proposées figurent dans la [revue complète](01-REVUE-COMPLETE.md).

## 1. Comportement attendu

Un lasso entourant un reste visible de trait doit pouvoir sélectionner cette encre, même après un gommage partiel et même si aucun point enregistré du trait ne se trouve dans la région.

Le fragment sélectionné doit conserver sa forme, sa largeur et ses zones gommées. Le déplacer, le copier ou annuler l'opération ne doit pas faire réapparaître l'encre effacée ni modifier le reste du dessin.

## 2. Causes établies

Deux mécanismes distincts ont été identifiés dans le [diagnostic détaillé](02-DIAGNOSTIC-LASSO.md) :

- **Détection discontinue :** le lasso examine des points de médiane et des sections transverses espacées. Une petite région peut contenir de l'encre entre deux sections sans rencontrer les éléments examinés. Le trait est alors ignoré.
- **Seuil minimal :** la découpe transverse exige que les largeurs prise et laissée dépassent strictement un pixel CSS. Certains restes visibles par anticrénelage peuvent être refusés.

Le gommage partiel ajoute une difficulté : il peut conserver le trait original entier sous une bande de gomme. Le reste visible n'est donc pas forcément un objet indépendant. Le lasso traite actuellement les traits et les bandes séparément, sans reconstruire toutes les composantes de l'encre visible après effacement.

Repères dans le code audité : classification dans `src/main.ts:13825` et `:13848`, sections dans `src/transverse.ts:398`, rejet dans `src/main.ts:14080`, seuil dans `src/main.ts:12836` et `:12871`.

## 3. Première étape : corriger la détection

Remplacer les rejets fondés uniquement sur les points et les sections existantes par un test couvrant la surface continue du trait : segments, largeur variable, jonctions et embouts.

Ce test doit aussi intervenir avant le premier rejet de candidat. Corriger seulement le calcul transverse ne récupérera pas un trait déjà écarté par la classification initiale.

Conserver la recherche spatiale des candidats et effectuer le calcul précis au relâché du lasso. Mesurer le coût sur de longs traits et sur une scène dense avant de retenir le budget de calcul.

La gomme possède déjà un détecteur de morsures entre sections, `bandeInvisibleAT1` (`src/transverse.ts:631`). Il peut guider la détection, mais **il ne fournit pas à lui seul une découpe fidèle**.

Si une intersection est détectée mais que le moteur ne sait pas la découper correctement, afficher un refus explicite. Une sélection du trait entier peut être proposée comme choix distinct de l'utilisateur ; elle ne doit pas remplacer silencieusement la sélection du petit fragment.

## 4. Correctif durable : découper la géométrie réellement rendue

La découpe doit s'appuyer sur la courbe et la largeur après les transformations utilisées par le rendu, avec une représentation de fragments qui préserve cette géométrie.

**Ajouter simplement des points puis reconstruire les morceaux n'est pas suffisant.** Le rayon précalculé (`bakedRadius`) ne désactive pas le lissage de la médiane. Des points supplémentaires ou de nouveaux voisins peuvent donc changer les arrondis et déplacer la courbe.

Il faut définir un chemin de découpe qui conserve la courbe déjà calculée, sans lui appliquer ensuite un nouveau lissage susceptible de la modifier. Cela peut nécessiter une évolution du format interne des fragments et une harmonisation des découpes utilisées par le lasso, la gomme et la lame.

Cette étape doit préserver les extrémités de coupe et les variations de largeur, puis vérifier par comparaison du rendu que les portions conservées restent identiques dans la tolérance choisie.

## 5. Préserver les effacements

Pour sélectionner exactement les restes visibles, tenir compte des bandes de gomme applicables à chaque trait et de leur ordre dans le dessin. Une soustraction géométrique indifférente à l'ordre d'empilement pourrait effacer une encre que la gomme ne masque pas à l'écran.

Le fragment et les effets de gomme nécessaires à son apparence doivent rester cohérents lors de la découpe, du déplacement, de la copie, de l'annulation et du rétablissement.

Prévoir aussi la sauvegarde et le rechargement des anciens documents, où les bandes de gomme persistent sans avoir été converties en morceaux. Les traits doux et les bords anticrénelés demandent une politique de visibilité explicite ; une simple frontière vectorielle ne décrit pas forcément toute leur apparence.

La sélection exacte des composantes visibles après masquage constitue un travail supplémentaire par rapport à la seule correction des intersections entre sections. La première étape ne doit pas être présentée comme résolvant ce second problème.

## 6. Revoir la règle des fragments très fins

Évaluer le seuil en fonction de la visibilité à l'écran, du zoom et de la densité de pixels. Un fragment de moins d'un pixel CSS peut rester visible, notamment par anticrénelage ; un écran Retina ne le rend pas automatiquement invisible.

Ne pas supprimer le seuil arbitrairement : choisir une tolérance compatible avec le rendu et la précision de découpe, puis mesurer ses effets. Si un fragment visible reste trop petit pour être découpé fidèlement, indiquer cette limite à l'utilisateur au lieu de laisser une sélection vide sans explication.

La valeur de remplacement et les tolérances restent à déterminer pendant l'implémentation. Elles ne sont pas validées dans cette proposition.

## 7. Vérifications à prévoir

| Cas | Critère d'acceptation |
|---|---|
| Petit lasso `[701,438,704,445]` de la reproduction existante | L'encre visible est détectée ; la découpe fidèle fonctionne une fois le correctif durable réalisé. |
| Lasso voisin élargi `[698,438,711,445]` | Le comportement actuellement fonctionnel est conservé. |
| Reste visible inférieur ou égal à un pixel CSS | La règle de sélection est cohérente avec la tolérance retenue et les refus sont explicites. |
| Trait courbe, largeur variable, embout ou bord oblique | La découpe ne déforme pas les portions conservées. |
| Traversée complète de gomme ayant déjà produit des morceaux | Les morceaux restent sélectionnables. |
| Gommage partiel avec bande persistante | Le déplacement ne fait pas réapparaître l'encre gommée. |
| Plusieurs bandes de gomme et traits à différents niveaux | L'apparence et l'ordre d'effacement sont conservés. |
| Zooms variés, écran Retina et zoom profond | La détection et les tolérances restent cohérentes. |
| Copier, déplacer, annuler puis rétablir | La géométrie, les masques et l'historique restent cohérents. |
| Sauvegarder puis recharger, y compris un ancien document masqué | Le résultat visible et la sélection restent identiques. |
| Scène dense et long trait | Le temps de calcul au relâché est mesuré et reste compatible avec une interaction fluide. |

Ces vérifications sont un plan de validation futur. Aucun test d'un correctif nouveau n'a été exécuté pour ce document.

## 8. Ordre recommandé

1. Définir les tolérances de visibilité et les critères de conservation du rendu.
2. Corriger la détection continue et les refus silencieux.
3. Mettre en place une découpe préservant la courbe rendue.
4. Gérer fidèlement les restes visibles et leurs bandes de gomme.
5. Valider les interactions, l'historique, la persistance et les performances.

**Recommandation : corriger ensemble la détection et la fidélité de découpe avant de considérer le problème comme résolu.** Le déplacement d'un reste gommé doit également conserver son apparence. La modification du seul seuil ou l'ajout de points ne constituent pas un correctif complet.
