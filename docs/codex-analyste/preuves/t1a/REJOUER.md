# Rejouer T1a
Base : e688d89. Patch : commit contenant 17-T1A-LIVRE.md. Worktree de test isolé, lien node_modules exclu des commits.
Servir des builds séparés sur http://127.0.0.1:4199 (Chrome headless, profils temporaires), jamais les ports de Reda. Les scripts de banque ne lancent pas le serveur.
- `ENCRE_URL=http://127.0.0.1:4199/base ENCRE_HEADED=0 ENCRE_PROSE_ETAPE=a ENCRE_PROSE_SORTIE=/private/tmp/t1a-base npm run banc:prose`
- Même commande avec URL et sortie du patch. Phrase >8mots, DIV inconnu, fausse lecture et faux conteneur sont des contre-preuves attendues au rouge.
- `ENCRE_URL=… ENCRE_PROSE_ETAPE=a ENCRE_PROSE_CONTROLES=collisions ENCRE_PROSE_CAPTURES=0 npm run banc:prose` : Entrée avec sélection active et Espace sur switch natif ; a1 est le témoin avant protections locales, a2 leur correction.
- `ENCRE_URL=… node bancs/atelier/visite-ui.mjs /private/tmp/visite-t1a --t1a` : accueil et quatre sous-pages aux deux tailles ; bas du panneau capturé s’il défile.
- Non-régression : `ENCRE_URL=… ENCRE_HEADED=0 npm run banc:NOM` ; résultats JSON et journaux avant/après archivés à la livraison.
Les captures et profils n’accèdent jamais au document de 5173. Arrêter ses propres processus par PID seulement.
