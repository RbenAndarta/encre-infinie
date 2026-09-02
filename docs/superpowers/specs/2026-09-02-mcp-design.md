# Sous-projet 3 — Le serveur MCP d'Encre Infinie

Date : 2026-09-02. Cap : `2026-09-02-ia-api-mcp-cap.md`. Dépend des
sous-projets 1 et 2 (réutilise `serveur/` et les schémas de l'API).

## 1. But

Brancher Encre Infinie dans n'importe quel client MCP : Claude Code (Reda en
dev), Claude Desktop, Cursor. Le client voit les **mêmes outils** que l'agent
intégré, dans le même langage (chemins SVG, cadre mille, objets, styles), plus
des ressources et des invites qui rendent l'app **lisible** par un agent sans
qu'il ait à deviner.

Critère du gate : depuis une session Claude Code, Reda dit « dessine une
spirale au repère Test, à 10⁶ de zoom, capture, puis mesure les frames pendant
100 chemins » et obtient le dessin, l'image, et des chiffres.

## 2. Architecture

```
client MCP (Claude Code / Desktop)
   │ stdio (JSON-RPC)
   ▼
serveur/mcp.ts  ── @modelcontextprotocol/sdk ──┐
   │  WebSocket localhost:7331 + jeton          │
   ▼                                            │
onglet Encre Infinie (src/pont/)  → window.encre (file de l'API)
```

- **Mode `mcp`** du même process Node (`npm run mcp`, ou `npx encre-mcp`
  plus tard). Transport stdio.
- **Le pont** (`src/pont/`) : l'onglet ouvre une WebSocket vers
  `ws://localhost:7331` quand `?pont=1` ou depuis le panneau (bouton
  « Connecter un agent »), avec le jeton lu dans `.env.local` en dev ou saisi.
  Il reçoit `{ id, commande, entree }`, appelle `window.encre.appeler`, répond
  `{ id, resultat | erreur }`. Le badge « pilotage » affiche « agent connecté »
  avec « Déconnecter ».
- **Un onglet à la fois** : le serveur refuse un second onglet (message
  clair), comme le verrou d'écriture de la persistance.
- **Sécurité** : localhost uniquement, jeton obligatoire, aucune commande
  hors des schémas de l'API, taille de message bornée.

## 3. Ce que le serveur MCP expose

### Outils
Générés depuis `api.schemas` (lus une fois à la connexion de l'onglet) :
un outil MCP par commande, `inputSchema` = le schéma, description =
`api.aide`. Les images de `vision.*` sont renvoyées en contenu `image` MCP
(pas en base64 dans du texte).

### Ressources
- `encre://document` — `document.infos` en JSON.
- `encre://calques`, `encre://reperes`, `encre://objets`, `encre://style`.
- `encre://capture/vue` et `encre://capture/repere/{id}` — PNG annoté.
- `encre://api` — la documentation de l'API (`docs/api.md`).
Les ressources sont ce qu'un agent lit **avant** d'agir ; elles évitent un
outil par question.

### Invites (prompts MCP)
- `dessiner` (repère, demande, style?) — le prompt de base de l'agent
  intégré + la capture du cadre : la même discipline brouillon → critique.
- `critiquer` (repère) — regarde et décrit ce qui cloche, sans dessiner.
- `tester` (scénario) — pour Reda : un gabarit qui enchaîne `perf.mesurer`,
  captures avant/après et compare.

## 4. Mode hors onglet (sous-projet 4, préparé ici)

Le serveur charge `src/encre.ts` (`lireEncre` / `ecrireEncre`, TypeScript
pur, sans Pixi) et expose `fichier.ouvrir`, `fichier.infos`,
`fichier.exporterSvg`, `fichier.enregistrer`. Pas de rendu, pas de capture.
Hors périmètre du sous-projet 3, mais la séparation `serveur/mcp.ts` ↔
`serveur/onglet.ts` ↔ `serveur/fichier.ts` est posée dès T1.

## 5. Tests

- Tests Node du serveur : listing des outils = liste des commandes de l'API
  ; un appel aller-retour via une fausse WebSocket ; refus sans jeton ; refus
  d'un second onglet ; image renvoyée en contenu `image`.
- `bancs/banc-mcp.mjs` : lance `npm run mcp`, ouvre l'onglet avec `?pont=1`,
  parle JSON-RPC au serveur par stdio, joue « spirale + capture + perf » ;
  contre-preuve : commande inconnue ⇒ erreur MCP propre.
- `.mcp.json` à la racine (Claude Code) : `{ "encre": { "command": "npm",
  "args": ["run", "-s", "mcp"] } }`, et la doc pour Claude Desktop.

## 6. Tranches

1. **T1 pont** : `src/pont/`, WebSocket, jeton, badge « agent connecté », `serveur/onglet.ts`.
2. **T2 serveur MCP outils** : `serveur/mcp.ts`, génération des outils, images, `.mcp.json`, banc.
3. **T3 ressources + invites** ; doc `docs/mcp.md` (installation Claude Code / Desktop).
