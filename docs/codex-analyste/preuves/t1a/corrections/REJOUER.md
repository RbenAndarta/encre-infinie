# Rejouer les cinq corrections T1a

Base produit e688d89 ; avant corrections d1d194c ; après = commit contenant ce dossier. Builds isolés servis successivement sur le port 4199 uniquement. Arbre principal intact ; Chrome headless, contextes temporaires. Les scripts ne lancent pas de serveur.

- Prose : `ENCRE_URL=http://127.0.0.1:4199 ENCRE_HEADED=0 ENCRE_PROSE_ETAPE=a ENCRE_PROSE_SORTIE=/private/tmp/t1a-corrections npm run banc:prose`.
- Même banc final sur les trois builds : e688d89 10 OK/24 KO/8 CP ; d1d194c 172 OK/6 KO/24 CP ; corrigé 178 OK/0 KO/24 CP. L’absence des structures est déjà un KO sur e688d89 ; contrôles dépendants non présentés comme joués.
- Sept bords droits à 1 px près ; deux sabotages par taille à −3 px ; trois interrupteurs retirés ; conflit sans symbole, sans couleur ou sans remède ; quatre injections de prose. Prédicats identiques, restauration en finally.
- P0b : `ENCRE_URL=http://127.0.0.1:4199 ENCRE_HEADED=0 npm run banc:ui-p0b`. Seul cas 4d : 1320×600 et vrai réglage 160 %, viewport/réglage restaurés. Assertion inchangée.
- Puis en séquence : `banc:panneaux`, `banc:gestes`, `banc:gomme-echelle`, `banc:harmonie`, `banc:barres`, `banc:qs-modif`. Référence e688d89 : base-nr.json, avant suppression des anciens pilotes. Garder son pilote historique pour ses anciens boutons ; pilotes actuels : interrupteur absent = échec explicite.
- Captures avant/après aux deux tailles dans corrections-*-qualifie-prose ; 24 CP finales relues par la garde.
- `node node_modules/typescript/bin/tsc --noEmit` et `git diff --check` doivent passer. Arrêter ses seuls processus, par PID.

Les journaux gardent KO et qualifications manquantes préexistants ; une sortie non nulle n’est jamais présentée comme verte.
