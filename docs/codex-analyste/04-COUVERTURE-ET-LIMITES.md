# Couverture et méthode de revue

## Périmètre mesuré

Inventaire des fichiers `.ts`, `.js` et `.mjs` au commit examiné :

| Ensemble | Fichiers | Lignes physiques |
|---|---:|---:|
| `src/` | 105 | 115 577 |
| `serveur/` | 7 | 3 070 |
| `bancs/` | 135 | 115 598 |

Les lignes comprennent les commentaires. `main.ts` compte 34 491 lignes et rassemble une grande partie des intégrations. L'inventaire `preuves/inventaire-source.tsv` donne chemins, nombres de lignes et SHA-256 pour identifier exactement la version examinée. `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `CLAUDE.md` et plusieurs registres de bugs ont aussi été consultés.

La revue est complète **par domaines fonctionnels examinés**, pas une démonstration exhaustive de chaque combinaison et de chaque ligne. Cette taille de code impose de distinguer lecture approfondie, inspection ciblée et preuve exécutée.

## Répartition et examens

| Axe | Lecture approfondie | Inspection complémentaire |
|---|---|---|
| Sélection et gomme, analyse principale | `main.ts` : plan de gomme, matérialisation, sélection, clips, prévisualisation, transport ; `transverse.ts` ; bancs lasso/gomme | `tools.ts`, types des objets, cadres de sélection, seuils, ancêtres et nœuds |
| Données et historique | `persist.ts`, `encre.ts`, `galerie.ts`, `history.ts`, `exporter.ts`, `vectoriel.ts`, `svg.ts`, `pdf.ts`, magasin d'images | zones nommées, repères, décodeur d'images, liens avec imports et changement de document |
| Moteur, calques et caméra | `camera.ts`, `exact.ts`, `etage.ts`, `layers.ts`, `chunkfield.ts`, `tiles.ts`, `ajust.ts`, aplats | tessellateur et couverture par chemins pertinents, chunks/index spatial, remplissage, guides, effets, pression/dynamique/prédiction/stabilisation/inclinaison |
| API, serveur et interface | file de commandes et validation, commandes objets/calques/caméra/fichiers, pont client/serveur, texte, vol, rejeu, brosses et rowdrag | schémas/cadres, MCP/cache/jeton, préférences, palette, Brush Studio, thèmes et gestes, bancs correspondants |

Trois agents de revue ont travaillé en parallèle et en lecture seule. Le rôle spécialisé `team-reviewer` n'exposait pas d'outil de lecture locale utilisable ; il a été remplacé par des agents `explorer` avec consigne de lecture seule. Le regroupement par critère, la gravité, les localisations, les impacts et les corrections suivent le skill `team-review`. Les tests temporaires et la rédaction ont été réalisés par l'agent principal.

Les rapports individuels ont été consolidés pour éviter les doublons : les deux axes moteur et persistance avaient trouvé le même masque oublié au rebasage ; ce défaut est C11. Les deux erreurs numériques du vectoriel restent distinctes, car corriger les zéros ne corrige pas la précision.

## Recherches et validations

Les lectures ont privilégié les chemins où l'état change de propriétaire ou de repère : aperçu → document, parent → fragment, caméra locale → racine, calque → groupe, document → copie, file → pont, modèle → fichier. Les gardes ont été vérifiées avant les écritures effectives et autour des `await`.

Les reproductions ont recherché une différence observable et un contrôle positif : petit lasso raté/voisin élargi, modification verrouillée/nouveau dessin refusé, masque écrit/masque relu, mode engagé/éditeur rouvert, mutation absente au timeout/mutation après relâché. Les comptes de sélection n'ont pas été confondus avec les découpes encore en aperçu.

Les registres `docs/atelier/constats.md`, `docs/lecons-erreurs.md` et les commentaires d'architecture ont été consultés pour distinguer erreurs déjà connues et nouvelles observations. Un commentaire n'a pas été pris comme preuve suffisante lorsque le comportement courant pouvait avoir changé.

## Ce qui n'est pas certifié

- Pas de lecture exhaustive ligne par ligne des 115 577 lignes applicatives et des 115 598 lignes de bancs.
- Pas d'exécution de toutes les campagnes ni de validation de toutes les branches des shaders et du tessellateur.
- Pas de mesure de fluidité ressentie, de latence stylet Wacom ou de compatibilité multi-navigateurs ; Chrome headless ne remplace pas ces validations.
- Pas de test de charge complet de millions de traits, de quota réel saturé ou de panne de disque/IndexedDB dans le document de travail.
- Pas de preuve générale d'absence de vulnérabilités : les frontières API et serveur ont été examinées localement, sans audit externe de toutes les dépendances.
- Pas de comparaison du projet courant avec le bundle Git sauvegardé en août ; ce dossier est une revue du commit actuel.

## Pistes examinées sans être transformées en défaut certain

- `rienAEcrire()` oublie `noeudsDirty` (`persist.ts:1919`). Un marquage isolé de nœuds serait ignoré ; les appelants courants écrivent généralement aussi caméra, trait ou repère. Aucun scénario autonome de perte n'a été établi : invariant incomplet en annexe.
- La dette historique de `mergeTop` et de l'ordre d'annulation des lots API est décrite à `history.ts:472`. Aucun nouveau scénario réel n'a été prouvé dans cette revue.
- Le commentaire près de `selLassoWorld` évoque une ancienne absence au rebasage. Le rite contient désormais un traitement de la frontière : ce commentaire seul n'a pas été retenu comme nouveau bug.
- Le cas `opaque-liseret` du premier script de gomme a avalé le trait complet. Il n'est pas une preuve qu'un reste visible serait perdu par le lasso.
- La simple valeur `selection=0` d'une sonde n'est pas un défaut quand `decoupeEnAttente()` est non vide.
- Les omissions des exports vectoriels qui sont explicitement inventoriées et averties — gomme pixel, aplats, images, effets — ne sont pas ajoutées comme nouvelles erreurs.
- Le noyau de remplissage `calculerCarte` / `zoneDeLaGraine` n'est pas appelé par `main.ts` à ce commit. Aucun défaut de ce module préparatoire n'est présenté comme une panne d'un geste intégré.
- Le volume de `main.ts`, la taille des morceaux Vite et les nombreuses tables de réglages rendent les audits difficiles ; ce sont des facteurs de maintenance, pas des preuves à eux seuls de bugs ou de lenteur.

Les corrections proposées sont des pistes concrètes de travail. Elles doivent encore être implémentées et éprouvées ; cette revue ne certifie pas leur coût dans le chemin pointeur → pixel.
