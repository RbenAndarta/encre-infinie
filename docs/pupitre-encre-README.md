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
