# Brancher Encre Infinie dans Claude Code ou Claude Desktop

*C'est **ton abonnement Claude** qui travaille : aucune clé API n'est
nécessaire, et rien n'est envoyé à un serveur tiers. Le serveur tourne sur ta
machine, il ne parle qu'à `127.0.0.1`, et il exige un jeton.*

## Ce que ça fait

Claude voit ton canevas et dessine dedans. Il pose des chemins SVG dans un
cadre de 1000 unités, capture ce qu'il a fait pour le REGARDER, corrige, et
tout son travail se retire d'un seul ⌘Z. Il peut aussi mesurer les frames,
lister les calques, nommer des objets — tout ce que la façade
(`docs/api.md`) sait faire.

## Installation, une fois

1. Installe les dépendances du serveur :
   ```bash
   npm --prefix serveur install
   ```
2. Lance l'application comme d'habitude :
   ```bash
   npm run dev
   ```

### Claude Code

Le dépôt porte déjà un `.mcp.json` de portée projet. Ouvre Claude Code à la
racine du dépôt : il propose d'approuver le serveur `encre`. Vérifie avec :

```
/mcp
```

Si tu préfères l'ajouter à la main :

```bash
claude mcp add encre -- node serveur/mcp.js
```

### Claude Desktop

Ouvre le fichier de configuration :

- macOS : `~/Library/Application Support/Claude/claude_desktop_config.json`
- Windows : `%APPDATA%\Claude\claude_desktop_config.json`

et ajoute, en remplaçant le chemin par celui de ton dépôt :

```json
{
  "mcpServers": {
    "encre": {
      "command": "node",
      "args": ["/chemin/absolu/vers/le/depot/serveur/mcp.js"]
    }
  }
}
```

Redémarre Claude Desktop.

## Appairer l'onglet, une fois

Le serveur ne dessine pas tout seul : il pilote **un onglet ouvert**. Demande
à Claude :

> donne-moi le lien d'appairage

Il appelle l'outil `encre_pont_lien` et te rend une adresse de la forme
`http://localhost:5173/?pont=1&jeton=…`. Ouvre-la. Le badge de pilotage
affiche « agent connecté », et le jeton disparaît de la barre d'adresse : il
est rangé dans le stockage local du navigateur. Les fois suivantes, `?pont=1`
suffit, et l'onglet se reconnecte tout seul quand le serveur revient.

## S'en servir

> dessine une spirale au repère 3, capture-la, puis mesure les frames
> pendant 100 chemins

Les invites toutes prêtes : `dessiner` (une seule phrase), `critiquer`
(un repère), `tester` (un scénario). Dans Claude Code, elles apparaissent comme
`/mcp__encre__dessiner` (ou `/encre:dessiner`).

**`dessiner` se demande en langage naturel, en UNE phrase** :

> /mcp__encre__dessiner une maison simple au trait au repère 2

Le repère se lit dans la phrase — par son **numéro** (« au repère 2 »,
« repère n° 2 », « #2 ») ou par son **nom** (« au repère Salon » ; le nom est
retrouvé dans `encre://reperes`, sans tenir compte de la casse ni des accents,
et « Salon avec un toit » désigne bien « Salon »). Sans repère nommé, Claude
dessine dans **la vue courante** — là où tu regardes. `critiquer` accepte de
même un numéro ou un nom. Pourquoi une seule phrase : Claude Code découpe la
ligne tapée sur les espaces et distribue les mots un par argument ; avec trois
arguments, « 2 une maison simple au trait » donnait `demande: "une"` et jetait le
reste (mesuré le 06/09). Si ton client ne transmet quand même que le premier
mot, l'invite dit à Claude de reprendre la phrase complète que tu as tapée.

Un nom de repère demande un onglet connecté (il faut lire la liste) ; un
numéro, non — l'invite reste utilisable avant l'appairage, texte seul. La
capture jointe à l'invite est bornée à 8 s : au-delà, l'invite se rend avec
« Image jointe : NON » plutôt que de laisser le client couper la liaison.

Les ressources, qu'un agent lit avant d'agir : `encre://document`,
`encre://calques`, `encre://reperes`, `encre://objets`, `encre://style`,
`encre://capture/vue`, `encre://capture/repere/{id}`, et `encre://api` — la
documentation complète de la façade. Les six premières passent par une
commande de lecture ; `encre://api` se lit sur le disque, et reste donc
lisible **avant** tout appairage.

## Le jeton, et où il vit

Le jeton est un secret **local à ta machine**. Il vit à trois endroits, et
c'est à savoir :

- le fichier `.encre-mcp.json` à la racine du dépôt, en `0600`, jamais
  committé ;
- le stockage local de ton navigateur, une fois l'appairage fait ;
- **l'historique et l'autocomplétion de ton navigateur**, parce que le lien
  d'appairage le porte dans son adresse. La page l'efface de la barre
  d'adresse dès qu'elle l'a rangé, mais l'entrée d'historique, elle, est déjà
  écrite. C'est assumé : ce jeton ne protège que de ce qui tourne dans ce même
  navigateur, et n'ouvre rien à distance.

Le serveur ne le recopie nulle part ailleurs : il le remplace par `…` dans
tout ce qui part vers le client et vers son journal. Le seul chemin qui rend
le lien entier est l'outil `encre_pont_lien`, sur demande explicite.

Pour en changer : supprime `.encre-mcp.json`, redémarre le serveur, et rouvre
le lien qu'il te donne.

## Couper

Le bouton « Couper » du badge de pilotage déconnecte l'agent, vide la file des
commandes en attente et rejette le brouillon en cours. Un seul geste, et il
coupe vraiment la source. Il est **définitif** : l'onglet ne se rebranche pas
tout seul après un « Couper », il faut recharger la page — le toast le dit.

## Les variables d'environnement

Aucune n'est nécessaire en usage normal. Elles servent à faire tourner le
serveur ailleurs que là où il s'attend à trouver les choses.

| Variable | Défaut | Ce qu'elle fait |
|---|---|---|
| `ENCRE_PORT_APP` | `5173` | Le port de **l'application** que le lien d'appairage désignera. Si ton Vite tourne ailleurs, sans elle le lien pointe sur un 5173 vide et l'onglet ne s'appaire jamais. Elle ne change rien d'autre. |
| `ENCRE_PONT_PORT` | `7331` | Le port du **pont** WebSocket. **Quand elle est posée, elle l'emporte sur le port inscrit dans `.encre-mcp.json`**, sans réécrire le fichier : c'est ce qui permet de lancer un second serveur sur le même dépôt. Le lien d'appairage porte alors ce port-là. |
| `ENCRE_JETON` | *(le fichier)* | Le secret, donné à la main. Quand elle est présente, `.encre-mcp.json` n'est ni lu ni créé — c'est ce qui permet de lancer deux serveurs sans qu'ils se marchent dessus. |
| `ENCRE_CACHE_DIR` | *(la racine du dépôt)* | Où vit le cache des schémas, `.encre-mcp-schemas.json`. |

Deux d'entre elles font **refuser le démarrage** plutôt que démarrer mal — le
serveur écrit la raison sur `stderr` et sort en code 1 :

- `ENCRE_PORT_APP` et `ENCRE_PONT_PORT` doivent être des entiers de 1024 à
  65535. `0` est refusé aussi : il veut dire « un port au hasard », et un pont
  dont personne ne connaît le port n'appaire rien.
- `ENCRE_JETON` doit être de 32 à 128 caractères hexadécimaux minuscules
  (`^[0-9a-f]{32,128}$`) ; celui que le serveur fabrique en fait 32, soit
  128 bits. Une valeur vide est refusée en premier lieu : elle
  donnerait un pont où n'importe quel processus local devient l'onglet maître
  du document.

`ENCRE_CACHE_DIR`, elle, n'est pas validée : un dossier absent ou en lecture
seule dégrade en « pas de cache », ce qui est le comportement voulu — le cache
est une commodité, jamais une source de vérité. L'échec d'**écriture** est
journalisé à chaque appairage ; l'absence du fichier à la **lecture**, non,
parce que c'est l'état normal d'un serveur qui n'a encore jamais vu d'onglet.

## Dépannage

| Symptôme | Cause | Geste |
|---|---|---|
| Claude ne voit que `encre_pont_lien` et `encre_pont_etat` | Aucun onglet ne s'est jamais connecté à ce serveur, et aucun cache de schémas n'a encore été écrit | Ouvre le lien d'appairage, puis relance la session Claude si la liste ne se met pas à jour |
| « Aucun onglet Encre Infinie n'est connecté » | L'onglet est fermé, ou `npm run dev` ne tourne pas | Relance `npm run dev`, rouvre l'onglet |
| « Un autre onglet pilote déjà ce document » | Deux onglets sont ouverts sur `?pont=1` | Ferme celui de trop, ou coupe son pilotage par le badge |
| « Jeton refusé par le serveur — rouvre le lien d'appairage » | Le fichier `.encre-mcp.json` a été supprimé ou régénéré | Redemande le lien d'appairage et rouvre-le |
| « Le pont n'écoute pas » sur chaque appel, et `encre_pont_lien` refuse de donner un lien | Un autre serveur MCP d'Encre Infinie tient déjà le port du pont (mode dégradé) | Ferme la session Claude de trop, ou relance celle-ci avec `ENCRE_PONT_PORT=7332` (elle l'emporte sur le fichier, et le lien d'appairage portera ce port) |
| Le serveur ne démarre pas dans Claude Desktop | Chemin absolu faux, ou dépendances non installées | Vérifie le chemin, lance `npm --prefix serveur install` |
| « entrée trop grosse pour le pont » | Ce que Claude ENVOIE dépasse 16 Mio — un `.encre` passé à `fichiers_importer`, par exemple | Importe le fichier depuis l'application plutôt que par l'agent |
| « réponse trop grosse pour le pont » | Ce que l'onglet RENVOIE dépasse 16 Mio — une capture trop lourde, un export | Demande une capture plus petite (`largeurPx`), ou exporte depuis l'application |
| « l'onglet Encre Infinie est connecté mais MASQUÉ » | L'onglet est en arrière-plan (tu es revenu au terminal, ou sa fenêtre est entièrement recouverte) : le navigateur gèle son rendu et la file de commandes ne bouge plus | Remets l'onglet au premier plan (il suffit qu'il soit visible, même à côté du terminal), puis relance |
| Claude ouvre un navigateur tout seul et dessine dans n'importe quel canevas | Le modèle a lu le lien d'appairage comme une invitation à l'ouvrir lui-même | Chaque refus et chaque description d'outil portent maintenant la consigne « donne ce lien à l'utilisateur, n'ouvre aucun navigateur toi-même » ; si ça se reproduit, dis-le-lui en clair et signale-le |

Le serveur écrit tout son journal sur `stderr`, jamais sur `stdout` (qui est le
transport). Claude Code et Claude Desktop conservent ce journal : c'est là que
se lisent les refus — un cache ignoré, une image écartée, un onglet dont les
schémas ne se traduisent plus.

## Ce que ça ne fait pas

- **Pas de pilotage sans onglet ouvert.** La liste des outils, elle, survit à
  la fermeture de l'onglet — elle est relue dans un cache local
  (`.encre-mcp-schemas.json`, jamais committé) — mais tout appel refuse en
  donnant le lien à rouvrir. Le mode « hors onglet » (lire et écrire un
  `.encre` sans navigateur) est un autre chantier.
- **Pas d'accès à distance.** Le serveur écoute sur `127.0.0.1` seulement, et
  il refuse toute page dont l'origine n'est pas locale. Une origine absente
  est acceptée — c'est le cas d'un client hors navigateur, et c'est le jeton
  qui garde cette porte-là. Un MCP hébergé serait un autre chantier.
- **Un seul onglet à la fois.** C'est le même principe que le verrou
  d'écriture de la sauvegarde : deux pilotes sur un document, c'est une
  fourche.
