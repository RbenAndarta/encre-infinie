# Rejouer T2
Chrome headless uniquement, profil temporaire Playwright, port 4199. Arbre principal exclu.
Depuis un dossier temporaire, copier build.mjs/server.mjs/nr.mjs et créer logs/ ; appeler `node build.mjs <worktree> base`, puis `node build.mjs <worktree> patch`.
Chaque build est figé hors du dépôt. Servir base-dist puis patch-dist par server.mjs, avec leur chemin dans served.txt ; arrêter uniquement son PID entre deux serveurs.
Dans le worktree, `ENCRE_URL=http://127.0.0.1:4199 ENCRE_HEADED=0 npm run banc:panneaux` joue les deux tailles et les deux mains.
`ASCENSEURS_VISIBLES=1` retire --hide-scrollbars et impose une vraie gouttière de 15 px ; le banc vérifie sa présence.
`ENCRE_CAPTURES=<dossier>` archive les deux vues de chaque surface. `ONLY=trait-compagnon` vérifie le vrai trait et la fermeture pendant le drag.
Le banc garde explicitement les rouges connus des onglets principaux du Hub, dette T3 ; aucun autre débord n'est exempté.
Pour les bancs généraux sur un build, servir aussi package.json et les sources nécessaires : Harmonie lit main.ts, Bibliothèque importe bibliotheque.ts (compiler ce module type-only en ESM avec esbuild). Le serveur fourni sert .ts en JavaScript.
Les relevés de la campagne indiquent leur snapshot ; les derniers nettoyages de visibilité/capture sont vérifiés séparément. Les traces complètes conservent tous les KO et NON JOUÉS.
