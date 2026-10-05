# Revue complète du code — constats consolidés

Date : 3 octobre 2026. Référence : `e34fa739e73936e5e79a6bc58410cc221d997883`, branche `vague10-theme`, arbre Git propre avant et après la revue.

La revue couvre le moteur de dessin, les sélections et la gomme, les calques et effets, la caméra, la persistance et le format natif, la galerie, les exports, l'API et le pont MCP, ainsi que leurs interfaces et bancs. Elle combine lectures ciblées, revue parallèle par domaine, vérification des contrats et reproductions. Les 115 577 lignes de `src/` n'ont pas été toutes certifiées ligne par ligne ; les limites exactes figurent dans le document 04.

## Synthèse des erreurs

« Reproduit » signifie exécuté sur le vrai module ou le build courant. « Statique » signifie que le chemin fautif et les gardes ont été vérifiés dans le code, mais que le scénario complet n'a pas été joué. Ces niveaux ne sont pas interchangeables.

| ID | Gravité | Erreur | Preuve | Localisation principale |
|---|---|---|---|---|
| C02 | Haute | L'import asynchrone peut remplacer un document changé entre-temps ou perdre un trait récent | Statique | `src/main.ts:28722`, `:28749`, `:28789` |
| C03 | Haute | La rotation en profondeur perd l'ancre précise de caméra | Module réel | `src/camera.ts:1347` |
| C01 | Moyenne | Le lasso rate une partie visible entre deux sections d'un trait | Chrome, avec contrôle positif | `src/main.ts:14080`, `src/transverse.ts:398` |
| C04 | Moyenne | Les exports SVG/PDF suppriment des zéros significatifs | Module réel et SVG produit | `src/vectoriel.ts:123` |
| C05 | Moyenne | La précision des contours vectoriels diminue quand on les agrandit | Module réel et calcul de transformation | `src/vectoriel.ts:134` |
| C06 | Moyenne | Dissoudre un groupe caché laisse ses calques invisibles pour le rendu | Chrome, état après plusieurs frames | `src/layers.ts:837` |
| C07 | Moyenne | Noise, Trame et Glitch perdent leurs modes à la réouverture et au changement d'onglet | Chrome pour Noise ; code commun pour les autres | `src/ajust.ts:2411`, `:2513` |
| C08 | Moyenne | L'aller-retour `.encre` change le rayon des masques d'effets | Écriture et relecture réelles | `src/encre.ts:1107` |
| C09 | Moyenne | L'API d'objets contourne les verrous | Chrome et API réels | `src/api/commandes/objets.ts:236`, `:340` |
| C10 | Moyenne | Une commande MCP peut muter le document après un échec `budget` | Modules réels, transport simulé | `serveur/pont.js:850`, `src/api/file.ts:201` |
| C11 | Moyenne | Les masques d'effets ne suivent pas le rebasage de l'origine | Statique, dette déjà documentée | `src/layers.ts:1697`, `src/main.ts:29501` |
| C12 | Moyenne | L'export vectoriel ignore le nœud d'appartenance des traits profonds | Statique, constat A77 déjà connu | `src/main.ts:29994`, `:30003` |
| C13 | Moyenne | Supprimer une entrée d'un catalogue partageant une base peut détruire l'autre | Statique, catalogue incohérent requis | `src/galerie.ts:255`, `:1294` |
| C14 | Moyenne | Une duplication échouée laisse une base inaccessible | Statique, panne d'écriture requise | `src/galerie.ts:436`, `:1087` |
| C15 | Faible | Le calcul exact normalise certains petits dénormaux en `Infinity` | Module réel | `src/exact.ts:166` |

## C02 — Import et concurrence : protection insuffisante du document courant

**Déclencheur.** Importer un fichier suffisamment long à lire ou compresser ; pendant un des `await`, ouvrir un autre document depuis la Galerie. Autre scénario : dessiner et terminer un trait pendant la création de la copie de sécurité du document quitté.

**Cause.** `importerEncre` attend `lireEncre` à la ligne 28722, puis attend la constitution et la compression de la copie à la ligne 28749. Le remplacement à la ligne 28789 vise l'état courant. La fonction ne capture ni jeton d'identité du document, ni base cible, ni révision de ses mutations. Les trois appels à `gestureActive()` ne détectent que les gestes encore ouverts (`main.ts:10041`) : un trait déjà relâché ne les bloque plus. L'import UI n'est pas couvert par un verrou structurel partagé avec la Galerie.

**Conséquence.** Le mauvais document peut être remplacé. Un trait effectué après l'instantané de sécurité peut disparaître du document et manquer dans cette copie. Le remplacement passe ensuite par la compaction persistante (`main.ts:28534`).

**Preuve et limite.** Chaîne asynchrone et gardes vérifiées statiquement. Aucune course complète avec IndexedDB et changement de Galerie n'a été injectée. C'est un risque concret de perte, à valider par un banc avec compression artificiellement retardée, pas une perte subie sur les fichiers de Reda.

**Correction.** Sérialiser import et changement de document ; capturer identité et base dès le début ; vérifier après chaque attente. Une révision de mutations ou un verrou pendant l'instantané doit couvrir le trait dessiné pendant la copie : le seul jeton de document ne suffit pas. Refuser proprement ou refaire la copie avant toute écriture si la révision a changé.

## C03 — Rotation : passage par la racine destructeur de précision

**Déclencheur.** Dessiner ou naviguer dans un nœud profond, faire un pan local, puis tourner le canevas à la souris ou par torsion tactile.

**Cause.** `nav.ts:735` et `:885` capturent une ancre racine avec `screenToWorld`. `setAngleAround` appelle `racine()` (`camera.ts:1347`) puis reconstruit la position depuis cette ancre. Les petits écarts conservés dans le nœud local disparaissent au retour en f64 racine.

**Mesure sur le module réel.** Table à quatre niveaux, première origine `(100,50)`, pose locale `(123,345)`, zoom local 4096. Le point d'ancrage est initialement `(600,400)` à l'écran. `screenToWorld` le ramène à `(100,50)` ; une rotation de 0,7 radian suivie d'une mise à jour conserve le nœud 4 mais remet la position locale à `(0,0)`. Le point initial se retrouve à environ `(-524423,1405776)` à l'écran. Voir `preuves/repro-numerique.json`.

**Conséquence.** La vue saute et la rotation quitte le lieu visé. Les points du dessin ne sont pas directement modifiés par ce geste.

**Correction.** Capturer l'ancre et son nœud, résoudre la rotation en coordonnées locales avec le zoom local, conserver la pose locale. Éviter l'aller-retour racine. Prévoir un test pan puis rotation à plusieurs profondeurs. Le scénario ne dépend pas de l'étage 32, normalement refusé par la molette.

## C01 — Lasso : intersection visible ignorée entre sections

**Déclencheur reproduit.** Trait horizontal épais, rogné par une gomme parallèle ; sélectionner un petit rectangle de la bordure encore visible. Rectangle `[701,438,704,445]` : aucune sélection et aucune découpe différée. Rectangle voisin élargi `[698,438,711,445]` : découpe différée active et largeur prise de 7 px. Le contrôle large `[450,437,960,450]` fonctionne également.

**Cause.** La classification de `main.ts:13825` teste les points bruts de la médiane. Les sections de `transverse.ts:398` sont calculées aux sommets bakés, sans intersection continue de la surface entre eux. Sections vides et médiane dehors conduisent au rejet à `main.ts:14080`. Un reste visible peut tomber entre ces mesures. La gomme possède un garde de détection de cette famille d'angles morts (`bandeInvisibleAT1`, appelé à `main.ts:11575`) que le lasso n'emploie pas.

**Conséquence.** Un lasso refermé autour d'encre visible reste sans effet. Le défaut peut aussi se produire sans gomme ; le gommage partiel le rend plus sensible parce que le reste ne contient souvent plus la médiane.

**Correction.** Tester les segments, les embouts et la surface continue du trait avant de produire les fragments. La première classification doit également considérer les segments. Réutiliser le garde de gomme peut révéler un angle mort, mais ne suffit pas à découper précisément. Densifier naïvement les points peut changer la spline : préserver la géométrie rendue est nécessaire. Le seuil d'un pixel est un second sujet, explicité dans le diagnostic consacré au lasso.

**Détails et captures.** Voir [02-DIAGNOSTIC-LASSO.md](02-DIAGNOSTIC-LASSO.md). Aucun document fourni par Reda n'a été utilisé ; le mécanisme reproduit explique une famille de symptômes, sans identifier la géométrie exacte de son cas personnel.

## C04 — SVG/PDF : suppression des zéros des nombres entiers

**Cause.** `num(v,dec)` retire `/\.?0+$/` même lorsque `dec === 0` (`vectoriel.ts:123`). Ainsi `100` devient `1`, `120` devient `12`, `1000` devient `1` et `-10` devient `-1`. Les consommateurs utilisent cette précision pour les contours (`svg.ts:140`, `pdf.ts:267`).

**Preuve.** Exécution des vraies fonctions puis de `ecrireSvg`. Un trait de `(0,0)` à `(100,0)`, rayon 1, facteur 10, produit un quad `M0 1L0 -1L1 -1L1 1Z`, tandis que le disque de fin reste à 99. Le ruban est raccourci et détaché de son embout.

**Conséquence.** Contours déformés et traits fragmentés à l'export ; certains nombres des devis peuvent également être faux.

**Correction.** Conserver toute la chaîne si `dec === 0`. Pour les autres précisions, supprimer les zéros seulement après le séparateur décimal. Vérifier les valeurs positives, négatives et les coordonnées avec zéros significatifs.

## C05 — SVG/PDF : précision inverse de l'agrandissement

**Cause.** `decimalesPour(k)` calcule `ceil(log10(1/(0.1*k)))` (`vectoriel.ts:134`). Or l'erreur locale est multipliée par `k` : plus on agrandit, plus il faut de précision locale. La formule fait l'inverse.

**Mesure.** À `k=1`, la précision est 1 décimale, erreur maximale 0,05 unité de sortie. À `k=10`, elle devient 0, erreur maximale 5. À `k=1000`, elle reste 0, erreur maximale 500. Une coordonnée locale 17,5 arrondie à 18 se décale de 500 unités après la transformation.

**Conséquence.** Même une correction de C04 laisserait les contours trop grossiers aux forts agrandissements.

**Correction.** Déduire les décimales de `ceil(log10(k/toleranceSortie))`, avec une stratégie explicite lorsque la précision nécessaire dépasse le plafond. Tester des coordonnées fractionnaires qui ne sont pas concernées par C04 pour isoler cette erreur.

## C06 — Groupes cachés : visibilité effective et visibilité Pixi divergent

**Déclencheur.** Masquer un groupe, puis le dissoudre ou sortir un de ses calques du groupe.

**Cause.** `dissolveGroup`, `setLayerGroup` et `assignGroup` changent l'appartenance sans `applyVisibility()` (`layers.ts:837`, `:849`, `:819`). La dissolution UI ne vide pas non plus les tuiles ni ne marque la caméra sale (`main.ts:26121`).

**Preuve Chrome.** Groupe caché : visibilité effective faux, racine Pixi faux. Après dissolution : visibilité effective vrai, racine Pixi toujours faux. Plusieurs frames plus tard, la divergence demeure. Voir `preuves/repro-complementaire.json`, clé `groupes`.

**Conséquence.** Le modèle indique un calque visible qui ne se dessine pas. En composition, le renderer Pixi quitte sur une racine invisible avant de nettoyer la cible ; le code peut alors réutiliser une texture précédente. Cette dernière conséquence est établie par le chemin de rendu, sans capture dédiée de cette combinaison multi-calques. Les tuiles peuvent aussi conserver l'ancien état.

**Correction.** Recalculer la visibilité des racines après toute mutation d'appartenance ; invalider les tuiles et les vignettes lorsqu'elle change ; tenir cette règle dans les méthodes communes et l'historique.

## C07 — Modes Noise, Trame et Glitch non restaurés et non engagés

**Déclencheur.** Appliquer un effet dans un mode secondaire ; rouvrir et changer seulement son onglet ; appliquer sans toucher les curseurs.

**Cause.** L'ouverture restaure les canaux numériques à `ajust.ts:2405`, puis choisit systématiquement le premier onglet à `:2411`. L'engagement compare seulement les canaux numériques à `:2513`. Le champ `ongletCanal`, défini pour Noise, Trame et Glitch, manque aux deux opérations.

**Preuve Chrome.** Noise intensité 50, Ridges : `mode=2` enregistré. À la réouverture, l'éditeur affiche Clouds. Choisir Billows et appliquer donne « Réglage inchangé — rien n'a été appliqué », et le document garde `mode=2`. Voir `preuves/repro-complementaire.json`, clé `noise`.

**Conséquence.** L'aperçu ne reflète pas l'effet enregistré ; un changement de mode seul se perd. Si un curseur est changé après la réouverture, le mauvais mode peut au contraire être enregistré.

**Correction.** Restaurer l'onglet depuis `fxBase[d.ongletCanal]` et comparer le réglage effectif, mode/type inclus, à la base avant engagement. Le test doit changer uniquement l'onglet et exercer une réouverture.

## C08 — `.encre` : rayon de masque altéré à la relecture

**Cause.** Le lecteur force chaque rayon entre 0,01 et 10 000 unités monde (`encre.ts:1107`), alors que l'interface produit `rayonEcran/zoom` (`ajust.ts:3120`, `main.ts:29519`) et que le modèle conserve cette valeur.

**Preuve réelle d'aller-retour.** `ecrireEncre` puis `lireEncre` : `0.005 → 0.01`, `0.00005 → 0.01`, `50000 → 10000`. Aucune donnée malformée n'est nécessaire.

**Conséquence.** Un masque de rayon 50 px à zoom 10 000 se rouvre avec 100 px de rayon ; à zoom 1 000 000, un masque identique peut être élargi par un facteur 200. Au dézoom, des masques sont raccourcis. L'effet n'a plus la même zone après réimport.

**Correction.** Conserver les longueurs monde finies et positives. Une éventuelle limite utilisateur doit s'exprimer en pixels au moment de la création, puis être convertie dans le bon repère.

## C09 — Verrous contournés par l'API d'objets

**Déclencheur.** Créer un objet nommé, verrouiller son calque, appeler `objets.modifier` ou `objets.supprimer`.

**Cause.** `idsDe` conserve tous les membres vivants (`objets.ts:38`). Les gardes avant modification concernent le nœud et le glissement, pas les verrous (`:236`). La suppression passe directement à la mutation (`:340`). Les fonctions du moteur appelées doivent rester capables de muter des objets verrouillés pour l'historique ; la garde doit donc être à l'entrée de l'API.

**Preuve Chrome.** Cadenas actif ; modification de couleur `#204080 → #ff0000` et d'origine X `300 → 400` retourne `ok:true`. Suppression retourne également `ok:true`. Contrôle positif de la protection : `dessin.chemins` dans le même calque retourne `code:'verrou'`.

**Conséquence.** Les commandes d'un agent contournent une protection respectée par d'autres outils. La même absence de garde vise le verrou individuel des traits ; ce second cas n'a pas été joué dans le navigateur.

**Correction.** Vérifier les verrous de tous les membres et de leurs calques avant la première mutation ; refuser l'opération entière en `verrou`, plutôt que modifier partiellement l'objet.

## C10 — Timeout MCP : commande mutante encore pendante

**Déclencheur.** Une commande mutante arrive pendant un geste maintenu plus longtemps que le délai du pont, 60 secondes en production. Après l'erreur `budget`, relâcher le geste.

**Cause.** L'expiration supprime seulement l'appel du serveur (`pont.js:850`) ; aucun message d'annulation ne descend vers la façade. La file client, suspendue pendant le geste (`api/file.ts:201`), conserve la commande. Au relâché, elle se joue ; sa réponse tardive est ignorée côté serveur.

**Preuve exécutée.** Vrais modules `demarrerPont` et `FileCommandes`, transport WebSocket simulé et délai injectable de 30 ms. À expiration : `budget`, mutations 0, file 1. Après levée de la garde : mutations 1, file 0. Les messages restent `['accepte','appel']`, sans annulation. Ce test ne manipule pas le réseau réel.

**Conséquence.** Une réponse d'échec peut être suivie d'une modification effective. Une répétition de la commande par le demandeur peut doubler l'opération.

**Correction.** Propager identité et annulation jusqu'à la file ; distinguer attente et engagement. Si l'annulation n'est plus possible, annoncer explicitement un résultat inconnu, fournir un état consultable et un mécanisme empêchant les répétitions. Le banc actuel de réponse tardive teste une lecture (`api.version`), pas une mutation.

## C11 — Masques d'effets oubliés au rebasage

**Déclencheur.** Poser un masque d'effet, conserver celui-ci, naviguer jusqu'à un rebasage d'origine, puis revenir.

**Cause.** Le rite décale les objets, caméra, repères, références, guides et cadres ; `fxMasque` reste dans l'ancien repère. `LayerStack.shift` décale les chunks, pas les points de masque (`layers.ts:1697`). Le masque est toujours projeté depuis ses coordonnées racine (`:2473`).

**Conséquence.** La zone d'effet se déplace par rapport au dessin. Le défaut est déjà nommé dans le commentaire de `main.ts:29501` et n'est pas corrigé dans ce commit.

**Correction.** Inclure les masques vivants, les aperçus et les instantanés d'historique au rebasage et à la persistance. Vérifier aussi les foyers d'effets ancrés en racine. Preuve statique ; aucun rebasage visuel complet joué ici.

## C12 — Exports vectoriels : nœuds profonds traités comme la racine

**Déclencheur.** Dessiner dans un nœud profond et exporter la vue en SVG/PDF.

**Cause.** `sourceVectorielle` ignore `s.nd`, passe les origines locales aux fonctions racine (`main.ts:29994`, `:30000`) et prend `camera.zoom/s.drawZoom` (`:30003`). Le culling emploie également le cadre racine.

**Conséquence.** L'échelle et la translation du trait exporté sont fausses ; l'encre peut manquer ou apparaître ailleurs. Constat déjà enregistré A77 dans `docs/atelier/constats.md:84`.

**Correction.** Transporter culling, placement et facteur depuis le nœud du trait, comme le rendu à l'écran, sans retour destructeur vers la racine. Preuve statique, pas d'export profond complet exécuté dans cette revue.

## C13 — Galerie : suppression dangereuse d'une base partagée

**Précondition.** Catalogue déjà incohérent contenant A et B qui désignent la même base, cas traité par le validateur. C est actuellement ouvert.

**Cause.** La validation marque seulement la seconde entrée comme `alerte` (`galerie.ts:249`, `:255`). La première peut suivre la suppression destructive. La garde additionnelle protège uniquement une base partagée avec le document courant (`:1284`).

**Conséquence.** Supprimer A détruit la base de B, dont la ligne reste au catalogue. Supprimer B suit au contraire le chemin de retrait de ligne protégé. Le risque est conditionnel à un catalogue incohérent, pas un effet d'une suppression ordinaire.

**Correction.** Marquer toutes les entrées partageant une base, ou recontrôler toutes les références de cette base juste avant sa destruction. Ne détruire la base que lorsque la dernière référence est retirée. Preuve statique ; catalogue malformé non injecté.

## C14 — Galerie : base orpheline après échec de duplication

**Déclencheur.** Écriture de copie ou catalogage refusé, notamment sous quota de stockage.

**Cause.** `copierBase` crée la destination, puis la ferme sans la supprimer en cas d'échec (`galerie.ts:436`, `:471`). Si la copie réussit mais que le catalogage échoue, `dupliquerDoc` annonce l'échec sans nettoyage (`:1083`, `:1087`).

**Conséquence.** Une base vide, partielle ou complète consomme du stockage sans être accessible dans la Galerie. Les nouvelles tentatives peuvent aggraver le manque de place. Le contenu source n'est pas démontré perdu par ce chemin.

**Correction.** Conserver l'identité de la destination et nettoyer toute base créée dont le catalogage n'a pas été confirmé ; distinguer et annoncer les erreurs de nettoyage. Le chemin de restauration possède déjà un nettoyage comparable. Preuve statique ; aucune injection de quota réalisée.

## C15 — Arithmétique exacte : normalisation de dénormaux non finie

**Cause.** À `exact.ts:166`, la branche pour grands exposants découpe seulement un bit. Avec `e=-1074`, elle construit `2**1073`, qui vaut `Infinity`.

**Preuve sur le vrai module.** `terme(Number.MIN_VALUE)` retourne une mantisse `Infinity`, exposant -1074, au lieu de mantisse 1. `2**-1025` échoue également ; le contrôle `2**-1024` retourne correctement `{m:1,k:-1024}`.

**Conséquence.** La primitive exacte peut introduire des valeurs non finies pour des coordonnées extrêmes. Aucun symptôme utilisateur habituel n'a été établi : gravité faible dans cette revue.

**Correction.** Scinder réellement l'exposant en facteurs bornés, par exemple une première remontée de 1000 bits puis le facteur restant. Tester les seuils -1024/-1025, les signes et `Number.MIN_VALUE`.

## Ordre conseillé pour les corrections

1. Fermer la concurrence de l'import et préserver l'ancre de rotation profonde : ce sont les deux réserves de gravité haute.
2. Corriger C01, directement lié au problème signalé par Reda, avec un oracle d'intersection visible et le cas négatif entre sections.
3. Corriger ensemble les défauts de format/export C04, C05, C08 et C12 ; vérifier la fidélité entre écran, fichier et réouverture.
4. Corriger les divergences d'état C06, C07, C09 et C10, puis les chemins de panne C13/C14 et les dettes de repère C11/C15.

**Avis de revue : sortie générale avec conditions.** Le build est utilisable pour des tests encadrés, mais cette revue ne justifie pas de certifier la sûreté des imports concurrents ni la rotation profonde. Aucun correctif n'est fourni par ce dossier : il donne un travail concret à reproduire, corriger et valider au ressenti.
