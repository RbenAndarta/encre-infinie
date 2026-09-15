# Pupitre Encre Infinie — comment le regénérer et le republier

- Artifact (URL stable, capacité `db`) : https://claude.ai/code/artifact/00271356-7916-44e6-b2e8-a6978cb811b0
- Source de la page : `docs/pupitre-encre.html` (contient DÉJÀ les données intégrées : bloc
  `const PROJET = {…}` puis `const DONNEES = {…};` juste avant `</script>` du premier script).
- Données du gate : `docs/pupitre-encre-donnees.json` (préalables, blocs/gestes, arbitrages, réserves).
  Un geste peut porter `etapes` (liste d'étapes en langage courant) et `coller`
  (`[{quoi, code}]`, commandes copiables) ; un arbitrage `etapes`/`coller` ; un préalable `verification`.
- État du projet : `docs/pupitre-encre-projet.js` (chantiers, chiffres, « la suite »).

Régénérer après modification du JSON (Node) :
```js
const fs=require('fs'); const j=JSON.parse(fs.readFileSync('docs/pupitre-encre-donnees.json','utf8'));
let h=fs.readFileSync('docs/pupitre-encre.html','utf8');
h=h.replace(/const DONNEES = [\s\S]*?;\n<\/script>/, 'const DONNEES = '+JSON.stringify(j)+';\n</script>');
fs.writeFileSync('docs/pupitre-encre.html', h);
```
Puis republier avec l'outil Artifact en passant `url` = l'URL ci-dessus (sinon un second artifact
est créé). Ne pas repasser `favicon` ni `capabilities` (conservés).

Lire les réponses de Reda : outil Artifact `action: read_db`, `db_op: list`, collections
`gate-gestes` (`{v: ok|ko|revoir, c}`), `gate-arbitrages` (`{choix, c}`), `gate-prealables` (`{fait}`),
`suite` (`{prio, c}`), `ajouts` (`{titre, type, detail, traite, reponse, quand}`). Marquer un ajout
traité : `write_db` `update` sur `ajouts/<id>` avec `{traite:true, reponse:"…"}`.

## Captures d'écran jointes (06/09)

Sur chaque carte (geste, arbitrage, « la suite », ajout), Reda peut joindre des images : coller (⌘V)
dans le commentaire, glisser un fichier sur la carte, ou bouton « 📎 Image ». La page les réduit en
JPEG (≤ 220 Ko, côté long ≤ 1600 px) et les pousse dans la collection `captures`, un document par
image : `captures/<cat>-<id>-<horodatage>` avec `{cat, cible, data (data URI), w, h, octets, quand}`.
`cat` ∈ gestes | arb | apres | ajouts, `cible` = l'id de la carte (ex. `B.2`). Elles ne vont pas
dans localStorage. Le compte-rendu mentionne `[n captures jointes]` par ligne.

Les lire : `read_db` `list` sur `captures` avec `out_dir`, puis
`node docs/pupitre-captures.cjs <out_dir>/captures <scratchpad>/captures` et `Read` sur chaque `.jpg`.
Pour ne lire que celles d'une carte : `query` avec `where [["cible","==","B.2"]]`.

## Règles d'écriture des renvois (06/09 après-midi, demande de Reda)

Jamais « Fais le geste C.6 » nu dans un arbitrage ou une étape : on écrit le geste en clair et on met
le numéro entre parenthèses — « Prends la gomme et ouvre son popover (geste C.6) ». Reda ne doit pas
avoir à changer d'onglet pour comprendre ce qu'on lui demande. Les 25 arbitrages concernés et les 5
gestes qui renvoyaient à un autre geste ont été réécrits ainsi.

Le formulaire « Mes ajouts » accepte des images AVANT la création de l'ajout (zone `#captures-form`,
buffer `enAttente`) : elles sont poussées dans `captures` avec `cat: ajouts` et `cible: <id de l'ajout>`
au moment de l'envoi, comme celles jointes après coup sur la carte.

## Arbitrages en version longue (06/09 après-midi, « je ne comprends rien, sois plus détaillé »)

Chaque arbitrage porte maintenant : `contexte` (« De quoi il s'agit » : les mots expliqués, le
problème, pourquoi ça se pose), `etapes` complètes et autonomes (les étapes du geste recopiées, avec
l'endroit exact dans l'interface et le résultat attendu ; le numéro du geste entre parenthèses n'est
qu'un repère), `coller` quand il faut une ligne de console ou une phrase pour Claude, `question`,
`aujourdhui`, et `siChoix` (une phrase par option, même ordre que `options` : « ce que ça change »).
Les libellés d'`options` ne bougent JAMAIS : les choix de Reda sont stockés par libellé dans
`gate-arbitrages`. Le champ `geste` (résumé d'une ligne) a été retiré.
