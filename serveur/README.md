# `serveur/` — le serveur MCP d'Encre Infinie

Ce dossier est un paquet Node **séparé de l'application**. Il ne fait pas
partie du bundle, il n'est pas compilé par Vite, et ses dépendances ne sont
jamais celles de l'app. C'est du JavaScript ESM annoté `// @ts-check` : il n'y
a pas d'étape de compilation, `npm run mcp:check` le typecheck en `--strict`.

Installation : `npm --prefix serveur install` depuis la racine du dépôt.
Lancement : `npm run mcp`, ou `node serveur/mcp.js`.

**Pour s'en servir, lire `docs/mcp.md`** — installation dans Claude Code et
Claude Desktop, appairage, ressources et invites, dépannage. Ce README-ci
décrit le dossier ; celui-là décrit l'usage.

## Les sept fichiers

| Fichier | Ce qu'il fait |
|---|---|
| `mcp.js` | Le processus que Claude Code ou Claude Desktop lance. Parle JSON-RPC sur **stdio** et sert sept gestionnaires : `tools/list`, `tools/call`, `resources/list`, `resources/templates/list`, `resources/read`, `prompts/list`, `prompts/get`. C'est le seul fichier qui connaisse le SDK MCP. |
| `pont.js` | Le serveur WebSocket local qui relaie les appels vers l'onglet ouvert. Il ne connaît rien de MCP. Écoute sur `127.0.0.1` seulement, exige le jeton, n'accepte **qu'un onglet à la fois**, et plafonne un message à 16 Mio dans les deux sens. |
| `outils.js` | Traduit les schémas de la façade (`src/api/schema.ts`) en JSON Schema, et une sortie de commande en contenu MCP. C'est lui qui décide qu'une image part en contenu `image` plutôt qu'en base64 dans du texte. Il **jette** sur une variante de schéma inconnue, exprès. |
| `ressources.js` | Les sept ressources `encre://…` : ce qu'un agent lit avant d'agir. Fonctions pures — elles rendent un plan de lecture, elles n'appellent rien. |
| `invites.js` | Les trois invites (`dessiner`, `critiquer`, `tester`) et la validation de leurs arguments. Aucune ne mute le document. |
| `jeton.js` | Lit ou crée `.encre-mcp.json`, et fabrique le lien d'appairage. |
| `cache.js` | Se souvient des schémas de la dernière application vue, dans `.encre-mcp-schemas.json`. C'est ce qui fait qu'un client MCP voit la liste complète des outils **avant** qu'un onglet soit ouvert. |

Le sens des flèches : `mcp.js` → `pont.js`, jamais l'inverse. Le pont ignore
MCP, et le serveur MCP ignore le WebSocket. C'est ce qui laisserait ajouter un
jour une troisième source de commandes — un mode hors onglet — sans toucher aux
deux autres.

## Branchement

Le dépôt porte un `.mcp.json` de portée projet :

```json
{ "mcpServers": { "encre": { "command": "node", "args": ["serveur/mcp.js"] } } }
```

Ouvrir Claude Code à la racine suffit donc. Pour Claude Desktop, le chemin doit
être absolu — voir `docs/mcp.md`.

## Le jeton d'appairage

Au premier démarrage, le serveur écrit un `.encre-mcp.json` **à la racine du
dépôt** : un secret de 128 bits (32 caractères hexadécimaux), en droits `0600`,
jamais versionné (il est dans le `.gitignore`). Il PERSISTE d'une session à
l'autre, exprès — c'est ce qui fait que l'onglet appairé hier se reconnecte tout
seul, sans qu'on rouvre un lien chaque jour.

⚠️ **Le jeton voyage dans l'URL d'appairage**
(`http://localhost:5173/?pont=1&jeton=…`). Ce choix achète un geste à UN temps :
on colle le lien, la page range le jeton et nettoie son adresse. La contrepartie
est qu'il passe par l'historique du navigateur local, et par les journaux d'un
éventuel proxy local. Il ne protège que d'une page web tierce ouverte dans ce
même navigateur — ce n'est pas un secret réseau, et le pont n'écoute que sur
`127.0.0.1`. Pour le révoquer : supprimer le fichier, puis réappairer.

Le serveur remplace le jeton par `…` dans tout ce qui part vers le client et
vers son journal. Le seul chemin qui rend le lien entier est l'outil
`encre_pont_lien`, sur demande explicite.

## Les variables d'environnement

Aucune n'est nécessaire en usage normal ; elles servent à faire tourner le
serveur ailleurs que là où il s'attend à trouver les choses. Le détail et les
règles de refus sont dans `docs/mcp.md`.

| Variable | Défaut | Effet |
|---|---|---|
| `ENCRE_PORT_APP` | `5173` | Le port de l'application que le lien d'appairage désigne. |
| `ENCRE_PONT_PORT` | `7331` | Le port du pont. **Quand elle est posée, elle l'emporte sur celui du fichier**, sans le réécrire. |
| `ENCRE_JETON` | *(le fichier)* | Le secret, donné à la main ; `.encre-mcp.json` n'est alors ni lu ni créé. |
| `ENCRE_CACHE_DIR` | *(la racine)* | Où vit `.encre-mcp-schemas.json`. |

`ENCRE_PORT_APP`, `ENCRE_PONT_PORT` et `ENCRE_JETON` font **refuser le
démarrage** si leur valeur est hors bornes : le serveur écrit la raison sur
`stderr` et sort en code 1, plutôt que de démarrer mal.

## Deux règles de fond

⚠️ **Rien ne s'écrit sur `stdout` à part le JSON-RPC.** Le transport stdio EST
`stdout` : un `console.log` égaré coupe la session du client sans message
lisible. Tout journal passe par `stderr`, et le banc l'assert sur les octets
bruts.

⚠️ **Aucune liste de commandes n'est écrite ici.** Les outils sont dérivés des
schémas que l'onglet envoie en se connectant. Les deux seuls outils écrits à la
main décrivent le PONT lui-même — pas l'application — et se nomment
`encre_pont_lien` et `encre_pont_etat` pour que la frontière se lise dans la
liste.

## Banc

`npm run banc:mcp` (depuis la racine) joue trois blocs : le pont seul, le pont
dans une vraie page, puis le serveur MCP complet — un vrai sous-processus, du
JSON-RPC sur stdio, des faux onglets à sortie dictée et des serveurs froids sur
des caches jetables. Il sert sa page sur **5174**, jamais 5173, et n'écrit
jamais de `.encre-mcp*.json` dans le dépôt.
