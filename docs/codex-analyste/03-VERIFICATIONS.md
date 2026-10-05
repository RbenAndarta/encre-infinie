# Vérifications exécutées

Référence : commit `e34fa739e73936e5e79a6bc58410cc221d997883`. Node : `v22.22.1`. Date : 3 octobre 2026.

## Compilation

| Vérification | Commande | Résultat |
|---|---|---|
| TypeScript client, configuration stricte du projet | `node node_modules/typescript/bin/tsc --noEmit` | Succès, sortie 0 |
| TypeScript serveur JavaScript | `node node_modules/typescript/bin/tsc --noEmit --strict --allowJs --checkJs --target es2022 --module nodenext --moduleResolution nodenext serveur/*.js` | Succès, sortie 0 |
| Build de production isolé | `node node_modules/vite/bin/vite.js build --outDir /private/tmp/encre-codex-analyste-20261003/build` | Succès, 815 modules transformés, Vite 6.4.3 |

Le build prend environ 3 secondes dans cette exécution. Vite signale un morceau Pixi d'environ 500 ko et un morceau applicatif d'environ 1 019 ko non compressés. Cet avertissement n'est pas compté comme une erreur de dessin ni comme une preuve de mauvaise fluidité. Le répertoire de build est hors projet ; aucun `dist/` du projet n'a été remplacé.

## Tests de comportement sur le build

Serveur dédié : `python3 -m http.server 4193 --bind 127.0.0.1 --directory /private/tmp/encre-codex-analyste-20261003/build`.

Scripts exécutés depuis le projet :

```sh
node /private/tmp/encre-codex-analyste-20261003/repro-lasso.mjs
node /private/tmp/encre-codex-analyste-20261003/repro-lasso.mjs complement
```

Ces scripts réemploient `bancs/harnais.mjs` et `bancs/pilote.mjs`. Les gestes de tracé sont des événements CDP de confiance. Les changements de brosses et tailles passent par l'interface. Les contrôles de verrou, groupes et effets passent par l'API publique ou les hooks de banc des mêmes commandes applicatives.

Le lancement de Chrome a d'abord été bloqué par le bac à sable. Il a été relancé après autorisation dans un navigateur headless séparé. Une première version du complément a échoué sur une erreur du script de revue, `S.root` au lieu de `S.rootOf`. Elle a été corrigée puis rejouée ; le résultat final du complément sort à 0 avec aucun `pageerror`. Cette erreur du harnais temporaire n'est pas comptée comme un défaut de l'application.

Résultats finaux :

- Traversée opaque gommée : découpe réelle et morceau sélectionnable.
- Rognage opaque : refus de matérialisation partielle ; lasso large fonctionne avec aperçu de découpe.
- Rognage de surligneur : bande conservée ; lasso large fonctionne également avec aperçu.
- Cas nommé `opaque-liseret` dans le script initial : le bilan indique finalement un trait entièrement avalé. Ce cas ne prouve aucune perte de sélection d'un reste visible et a été écarté du diagnostic.
- Petit lasso entre sections : vide ; voisin élargi : aperçu présent et largeur prise 7 px. C01 confirmé.
- Bande de 0,8 px : vide, cohérente avec le seuil explicite.
- Objet sur calque verrouillé : modification et suppression réussissent ; nouveau dessin refuse le même calque. C09 confirmé.
- Groupe caché dissous : visibilité effective vraie et racine Pixi fausse, y compris après plusieurs frames. C06 confirmé.
- Noise : mode Ridges engagé, Clouds affiché à la réouverture, changement Billows seul ignoré. C07 confirmé.

Fichiers : `preuves/repro-lasso.json`, `preuves/repro-complementaire.json`, captures PNG correspondantes.

## Modules réels compilés en mémoire

Commande :

```sh
node /private/tmp/encre-codex-analyste-20261003/repro-numerique.mjs
```

Le script utilise esbuild avec `write:false` pour importer le vrai TypeScript. Aucun correctif ni réimplémentation des fonctions examinées n'est utilisé.

Résultats :

- C04 : `num(100,0)='1'`, `num(120,0)='12'`, SVG complet produit avec ruban raccourci et embout inchangé.
- C05 : erreur maximale de sortie 0,05 à facteur 1, 5 à facteur 10, 500 à facteur 1000.
- C03 : ancre de rotation initiale `(600,400)` ; après rotation, environ `(-524423,1405776)`, pose locale devenue `(0,0)`.
- C08 : écriture/relecture `.encre` réelle, rayons `0.005→0.01`, `0.00005→0.01`, `50000→10000`.
- C15 : normalisation de `Number.MIN_VALUE` et `2**-1025` donne une mantisse `Infinity` ; `2**-1024` fonctionne.

Le JSON conserve les valeurs non finies comme chaînes pour éviter que `JSON.stringify` les transforme en `null`. Voir `preuves/repro-numerique.json`.

## Pont et file de commandes

Commande :

```sh
node /private/tmp/encre-codex-analyste-20261003/repro-timeout.mjs
```

Le script importe les vrais `demarrerPont` et `FileCommandes`. Seuls le transport WebSocket et une constante de blend sans intérêt pour ce scénario sont remplacés pour éviter réseau et DOM. Le délai de banc est 30 ms, contre 60 s par défaut en production.

À expiration : `ok:false`, `code:'budget'`, mutations 0, commande encore en attente 1. Après la fin du geste : mutations 1, attente 0. Aucun message d'annulation n'est envoyé. C10 confirmé dans cette intégration simulée ; pas de session MCP réelle modifiée.

Voir `preuves/repro-timeout.json` et le script archivé.

## Intégrité et limites de validation

- `git status --short --branch` avant et après : branche propre, aucun fichier suivi modifié.
- Aucun test sur les documents personnels, aucune suppression ou écriture dans leur IndexedDB.
- Aucun serveur de Reda sur 5173/4180 ouvert.
- Les scripts npm ont été vérifiés statiquement : 119 entrées, aucun script `node` pointant vers un fichier absent.
- Les grandes campagnes existantes n'ont pas été toutes exécutées ; aucune affirmation « tous les tests passent » n'est faite.
- Les 15 constats ne sont pas tous reproduits en navigateur. Le tableau principal indique le niveau de preuve de chacun.

Les scripts sont archivés dans leur version réellement exécutée. Ils utilisent des chemins absolus de cette machine et le répertoire temporaire de cette revue ; pour les relancer après nettoyage de `/private/tmp`, recréer le build et le serveur ou adapter ces constantes. Ne pas rediriger ces reproductions vers les ports de travail protégés.
