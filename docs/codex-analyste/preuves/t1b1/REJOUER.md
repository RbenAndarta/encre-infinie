# T1b-1 — rejouer les mesures

Base produit : **717ba87**. Patch : le commit contenant `18-T1B1-LIVRE.md`, branche **t1b1-wip**. Les deux builds proviennent de sources figées ; `sources.json` donne les SHA256 de la production mesurée. Le banc final est le même sur les deux produits. Chrome headless, profils temporaires, tests séquentiels ; aucun accès au document de 5173.

Depuis un worktree isolé du commit livré, avec le lien `node_modules` existant :

```sh
T1_WT="$PWD"
T1_MESURES=$(mktemp -d /private/tmp/encre-t1b1-rejeu-XXXXXX)
cp docs/codex-analyste/preuves/t1b1/outils/*.mjs "$T1_MESURES/"
node "$T1_MESURES/build.mjs" "$T1_WT" base
node "$T1_MESURES/build.mjs" "$T1_WT" patch
node "$T1_MESURES/server.mjs" > "$T1_MESURES/serveur.log" 2>&1 &
T1_SERVEUR_PID=$!
export ENCRE_PROSE_ETAPE=b1
ENCRE_URL=http://127.0.0.1:4199/base ENCRE_PROSE_SORTIE="$T1_MESURES/prose-base" npm run banc:prose
ENCRE_URL=http://127.0.0.1:4199/patch ENCRE_PROSE_SORTIE="$T1_MESURES/prose-patch" npm run banc:prose
ENCRE_URL=http://127.0.0.1:4199/patch ENCRE_PROSE_ETAPE=a ENCRE_PROSE_SORTIE="$T1_MESURES/prose-a" npm run banc:prose
mkdir -p "$T1_MESURES/logs"
unset ENCRE_PROSE_ETAPE
node "$T1_MESURES/nr.mjs" "$T1_WT"
node "$T1_MESURES/nr-complement.mjs" "$T1_WT"
kill "$T1_SERVEUR_PID"
```

Ne lancer qu'un banc à la fois. Si 4199 est occupé, arrêter seulement son propre serveur précédent ou attendre : ne tuer aucun processus trouvé par port. Ne jamais utiliser 5173, 4180 ou 7331. `banc:prose` accepte les autres ports ; la sonde du garde URL a été jouée sans navigation (`logs/ports.log`). Notre campagne a exclusivement navigué sur 4199.

`prose-base-final/` et `prose-patch-final/` contiennent les captures aux tailles **1320×840 et 1470×800**, `mesures.json` et `bilan.json`. `prose-a-final/` qualifie la Préférence déjà livrée. `logs/` contient les journaux complets ; `nr.json`, `nr-complement.json` et `prose-finale.json` les bilans. Les éventuels KO, cas non joués et contre-preuves ratées restent explicitement signalés dans le rapport ; un bilan identique ne suffit pas à qualifier un banc interrompu.

Les contre-preuves de prose injectent une phrase longue, puis un faux habillage de lecture. Les contre-preuves de sûreté masquent la vraie alerte ou retirent séparément son ⚠, sa couleur et son rôle. Le même prédicat doit alors tomber ; chaque sabotage restaure le DOM en `finally`. Les cas actifs utilisent de vrais traits, bandes, images et aplats, une vraie suppression avec secours, une vraie erreur de catalogue et un vrai refus de persistance. Les portes ⓘ sont éprouvées au clic, au clavier, à Échap, à la réouverture et au changement d'onglet.

Le verrou Galerie est éprouvé avec une vraie transaction IndexedDB concurrente qui retarde la duplication. La prémisse exige des requêtes natives actives et une duplication en attente ; les deux contre-preuves retirent séparément `disabled` puis le restaurent. La transaction est relâchée dans `finally`, et la duplication doit terminer sans modifier sa source. `prose-avant-verrou.log` conserve le rouge avant cette dernière correction ; les captures finales sont dans `prose-patch-final/`.

Les comparaisons au pixel des vignettes et de la section X du repos prennent **717ba87** comme témoin, via les variables prévues par ces bancs. Le repos complet conserve les cas historiques non joués : un témoin actuel ne peut pas remplacer une version historiquement défectueuse. Couverture-geste X seul ne qualifie pas le banc complet, faute de contre-preuve propre.

La passe `b1` ne juge que Partager, Information, Aide et Galerie. La passe `b` conserve le plan complet et nomme explicitement les autres surfaces **« T1b-2 à venir »** ; elle n'est pas annoncée verte. Les assertions des autres bancs n'ont pas été modifiées. `garde.txt` consigne les cinq passes de relecture adverse et les corrections vérifiées.
