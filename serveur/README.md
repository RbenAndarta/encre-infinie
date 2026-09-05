# `serveur/` — le serveur MCP d'Encre Infinie

Ce dossier est un paquet Node **séparé de l'application**. Il ne fait pas
partie du bundle, il n'est pas compilé par Vite, et ses dépendances ne sont
jamais celles de l'app.

Il contient deux choses :

- **le pont** (`pont.js`) — un serveur WebSocket local qui relaie des appels
  vers l'onglet Encre Infinie ouvert dans le navigateur ;
- **le serveur MCP** (`mcp.js`) — le processus que Claude Code ou Claude
  Desktop lance, et qui expose les commandes de l'application comme outils.
  ⚠️ **Il n'existe pas encore** : il est écrit à la tranche T3 de ce
  sous-projet. Aujourd'hui, ce dossier ne contient que le pont.

Installation : `npm --prefix serveur install` depuis la racine du dépôt.

## Le jeton d'appairage

Au premier démarrage, le serveur écrit un `.encre-mcp.json` **à la racine du
dépôt** : un secret de 128 bits, en droits `0600`, jamais versionné (il est dans
le `.gitignore`). Il PERSISTE d'une session à l'autre, exprès — c'est ce qui fait
que l'onglet appairé hier se reconnecte tout seul, sans qu'on rouvre un lien
chaque jour.

⚠️ **Le jeton voyage dans l'URL d'appairage**
(`http://localhost:5173/?pont=1&jeton=…`). Ce choix achète un geste à UN temps :
on colle le lien, la page range le jeton et nettoie son adresse. La contrepartie
est qu'il passe par l'historique du navigateur local, et par les journaux d'un
éventuel proxy local. Il ne protège que d'une page web tierce ouverte dans ce
même navigateur — ce n'est pas un secret réseau, et le pont n'écoute que sur
`127.0.0.1`. Pour le révoquer : supprimer le fichier, puis réappairer.

## Mode d'emploi

Le mode d'emploi complet ira dans `docs/mcp.md`, **écrit à la tranche T5** de ce
sous-projet : il n'existe pas encore, et le lien serait mort aujourd'hui.
