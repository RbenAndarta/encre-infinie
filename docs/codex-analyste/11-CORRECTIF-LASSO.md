# Correctif lasso — tranche 1, retour à l’origine

État : implémentation sans commit sur `vague10-theme`, depuis `e34fa73`. Compte rendu en cours de mesures ; la garde bloquante et le commit restent à Claude, conformément au mandat.

## Comportement livré

- [code] À la matérialisation pour un déplacement/une transformation, conservation des vrais parents, de TOUS leurs enfants (intérieur et extérieur), des ids sélectionnés et d’une matrice affine cumulée. Aucun nouveau champ persistant ; `src/main.ts:4507`, `src/main.ts:17728`.
- [code] Les empreintes portent sur les parents supprimés, leurs enfants et les traits entiers sélectionnés : points/brosse/opacité/couleur/calque/ordre/nœud/verrous/groupe/canal d’opacité/plancher. Une sélection différente, une source ressuscitée ou un pas d’historique intercalé invalide le filet ; `src/main.ts:17755`, `src/main.ts:17763`.
- [code] La matrice se compose aux clôtures de gestes, y compris les salves clavier, rotations et retournements. L’identité reste une égalité stricte des six coefficients ; `src/main.ts:17874`, `src/main.ts:18541`, `src/main.ts:19710`, `src/main.ts:24589`.
- [code] La pose d’origine rejoint T19 par `insererLigne`. Cible jaune réservée, centre→centre uniquement, prioritaire dans les mêmes 6 px ; cela évite que l’axe du canvas ou un voisin gagne à 4 px de l’origine. Le réglage d’aimantation et la suspension par Alt restent ceux de T19 ; `src/main.ts:18070`, `src/main.ts:18194`.
- [code] Un guide effectivement accroché à cette cible fixe exactement la translation cumulée à zéro, sans epsilon. On ferme ainsi les résidus d’arrondi de la somme des deltas ; `src/main.ts:24590`.
- [code] Restitution des sources par retrait des enfants/restauration des parents, enregistrée avec les opérations natives `join`. Le dernier mouvement et les joins forment un pas ; undo rend les morceaux à leur position précédente, redo rend les parents. Sans mouvement net dans le dernier geste, le join est autonome ; `src/main.ts:17826`, `src/history.ts:603`.
- [code] Les parents entrent dans la sélection avant la sortie des enfants : aucun état vide intermédiaire. Montage par la porte existante avec `fade=false`, pas de nouveau toast ; le guide suffit. Les parents restaurés sont des traits entiers sélectionnés ; `src/main.ts:17850`.

## Rendu et budget

- [code] La géométrie des parents se prépare au repos, par tâches espacées de 16 ms, budget de 2,5 ms ENTRE parents. Aucun calcul de cette file pendant un geste ; les buffers du tessellateur sont copiés sur leurs plages actives ; `src/main.ts:17779`.
- [code] Le cache est vérifié contre le détail, le rayon minimal et le facteur d’épaisseur du zoom. Il n’est pas injecté sous loupe ; la porte de montage conserve son chemin existant ; `src/main.ts:4610`, `src/main.ts:17832`.
- [code] Cache prêt : join et montage immédiats au relâché. Cache incomplet : les morceaux restent visibles, puis remplacement atomique quand la préparation termine. Si Échap a désélectionné, le join ne resélectionne pas les parents ; nouvelle sélection, mutation/historique ou nouveau geste invalident le retour différé ; `src/main.ts:17779`, `src/main.ts:17826`.
- [code] Le budget borne la boucle, pas une tessellation individuelle. L’upload et le remplacement atomiques restent proportionnels à la géométrie ; aucune promesse universelle « moins de 10 ms » n’est déduite de 50 traits courts.
- [mesuré] Avant pré-cuisson, 50 parents coupés : HEAD, relâché aller 4,2 ms / retour 1,7 ms ; premier filet synchrone, aller 2,7 ms / retour 3,6 ms. Mesures du handler par listeners capture/bubble, à distinguer du délai jusqu’au join.
- Mesures finales de coût et délai : en cours, à compléter après la campagne.

## Banc rouge puis vert

[mesuré] Chrome headless réel via CDP, profils éphémères, `?seed=1`, DPR 1, viewport 1720×1280. HEAD figé sur 4193 ; première version corrigée figée sur 4195 ; durcissement final du cache sur 4196. Aucun accès au profil/IndexedDB de Reda ni second Vite sur 5173.

[mesuré] `bancs/lasso-retour.mjs`, script `npm run banc:lasso-retour` : 16 traits, cercle à 257 sommets, croisements 0–90° par pas de 15°, plusieurs bouts à cheval ; Pinceau/Stylo/Surligneur, 35 et 4 px. Les scènes sont réimportées entre gestes d’une même configuration. Chaque image finale est comparée à SON image initiale ; les nouveaux tracés CDP entre serveurs ne sont pas supposés identiques.

[mesuré] Mesure : encre de luminance < 230 ; différence RGB > 8 sur au moins un canal pour « hors AA ». Le succès exige zéro pixel hors cette tolérance. Quand le brut vaut zéro, aucune tolérance n’a été consommée. Les déplacements réellement différents servent de contre-preuves.

| Aller-retour exact (c) | HEAD : perdu/gagné | Final : perdu/gagné | Traits finaux |
|---|---:|---:|---:|
| Pinceau 35 | 3 617 / 10 | À compléter | À compléter |
| Pinceau 4 | 18 / 3 | À compléter | À compléter |
| Stylo 35 | 170 / 3 | À compléter | À compléter |
| Stylo 4 | 14 / 0 | À compléter | À compléter |
| Surligneur 35 | 1 352 / 2 211 | À compléter | À compléter |
| Surligneur 4 | 174 / 280 | À compléter | À compléter |

[mesuré] HEAD complet : 25 assertions vertes, 48 rouges, 6 contre-preuves correctement tombées, zéro erreur JS. Les témoins (a) désélection sans toucher et (b) saisir/reposer sans bouger sont déjà à zéro dans les six configurations. Les allers-retours c/c1 et le retour manuel à +4 px avec aimant sont rouges sur HEAD.

| Geste/contrôle | Résultat final |
|---|---|
| c : +100 puis −100, deux gestes, désélection | En cours |
| c1 : aller-retour dans un geste tenu | En cours |
| À +4 px de l’origine, aimant actif | En cours |
| Même retour, aimant coupé | Morceaux conservés, déplacement résiduel assumé |
| a / b, trois brosses, deux épaisseurs | En cours |
| Undo / redo / sauvegarde .encre puis réimport | En cours |
| Rotation +30° puis −30° | Pas de restitution si la matrice flottante n’est pas exactement identité |
| Retour après modification d’ordre | En cours |
| Zoom fractionnaire / legacy / salves clavier | En cours |

## Non-régressions

Comparaisons des scripts existants, mêmes commandes et ports distincts. Les KO préexistants sont conservés au bilan, aucun n’est masqué.

| Banc | HEAD OK/KO | Après OK/KO |
|---|---|---|
| t3 | 11 / 0 | En cours |
| garde-transverse | 8 / 3, une contre-preuve ratée | En cours |
| plan-lame | 17 / 0 | En cours |
| cout-lasso | 6 / 0 | En cours |
| cout-lame | 11 / 0 | En cours |
| lame-morceaux | 3 / 1 : tâches longues 87 et 72 ms | En cours |
| plans-coupe | 22 / 0 | En cours |
| coupe-biais | 11 / 1 | En cours |
| gomme-destructive | 77 / 0 | En cours |
| lasso-profond | 129 / 0 ; témoin dense non joué | En cours |

## Auto-checklist §2, ligne par ligne

| Classe du protocole | Vérification du diff |
|---|---|
| **Unités, n°50** | Matrice, boîte et ancre dans le nœud homogène des traits. Boîte rangée comme offsets du parent : le rebasage des parents supprimés recale automatiquement la cible. Tolérance T19 en px écran divisée par le zoom du même nœud. Détail et rayon du cache proviennent des mêmes options que le montage. Aucun monde racine reconstruit pour une sélection profonde. |
| **État transitoire, n°49** | Lignée/cache/file/demande de retour sont des objets de session, aucun nouveau drapeau sur un trait/calque. `clearSelection` coupe la lignée avant `endNudge`. Cache abandonné après invalidation ; demande différée revalide sources/enfants/historique/sélection avant join. Aucun nouveau lecteur dans refreshVisible, file de montage, purge, compose, tuiles ou vignettes. `removeStroke` remet déjà dragging=false. |
| **TDZ, n°11** | Déclarations avant tools.install ; clearSelection ne lit que la lignée déclarée en tête. Snap-origin remis à faux dans finSnapBoite. Démarrage navigateur et erreurs JS vérifiés au banc. |
| **Fond/livelock, n°33/n°50** | Une seule tâche de préparation pendante par lignée. Chaque parent cuit une fois, sauf invalidation explicite de la qualité après changement de zoom. Aucun append/remove ne réarme la file. Fin quand caches complets ; changement de document/historique ou lignée abandonnée termine le travail. Pendant geste, seulement report du timer, aucun calcul de géométrie. |
| **Fondu/geste, n°47/n°41** | Source montée explicitement avec false ; enfants visibles jusqu’au remplacement, une seule tâche JS pour les retraits/restaurations. Parent sélectionné avant retrait des enfants. Mesures après attente en millisecondes réelles, séparées des frames forcées. Comparaisons undo sans overlays par export natif. |
| **Document/rendu, n°48/n°43** | Counts et ids proviennent des recs vivants, jamais des chunks. Le semis est exclu des 16/50 traits puis explicitement compté à l’import. Aucun succès sur scène vide : le banc exige une découpe en attente et le nombre réel d’entrées. Les images avant/après prouvent la restitution ; les captures d’un déplacement différent doivent faire tomber le comparateur. |

[code] Boucle ordinaire pointermove : aucune nouvelle accumulation affine, requête d’index ou allocation ajoutée. Initialisation O(lignée) une fois à la matérialisation ; seule évolution du scan T19 existant : cible supplémentaire et priorité. Pas de nouvelle allocation dans la boucle de rendu.

## Ce qui reste ouvert et geste de Reda

- [mesuré/code] La coupe physique d’un déplacement réel reste inexacte. Oracle indépendant : partition des pixels initiaux par le polygone du lasso, dedans décalé de 100 px, dehors fixe ; halo AA de 2 px exclu. Les pertes/débordements sont mesurés, pas déclarés verts. Le contrat « sinon comportement actuel inchangé » est respecté ; rendre cette partition exacte relève de la tranche 2.
- [code] Aucun changement à T1/T2/netCut, à la gomme, à la lame, au format disque ni à la sérialisation de l’historique. La lignée est limitée à la session et à une sélection de nœud homogène. Une opération intercalée peut invalider conservativement le filet même si elle ne modifie pas ces enfants.
- [code] Retour sous loupe/arête et brosses à couverture gardent leur porte de rendu existante ; le budget du cache n’est pas une preuve universelle pour ces chemins. Les chiffres de 50 traits doivent être lus dans leur domaine mesuré.
- Geste ressenti : gros traits en biais, lasso qui les traverse, déplacer franchement, relâcher ; ramener à 3–5 px de la place d’origine avec aimant actif, suivre le guide, relâcher puis désélectionner. Le dessin initial doit rester identique. Refaire aimant coupé : les morceaux subsistent. Undo doit montrer les morceaux au précédent déplacement ; redo le dessin d’origine.
- La garde bloquante officielle n’est pas effectuée par l’auteur ; elle reste à Claude avant tout commit. Une relecture indépendante ciblée a aidé à fermer la concurrence des cibles de snap et la réentrée de la file, sans remplacer cette garde.

Diff et preuves : à archiver après fin des mesures, sans staging ni commit.
