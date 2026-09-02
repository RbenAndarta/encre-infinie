# Sous-projet 2 — L'agent intégré « Dessiner avec l'IA » et son serveur relais

Date : 2026-09-02. Cap : `2026-09-02-ia-api-mcp-cap.md`. Dépend du
sous-projet 1 (`2026-09-02-api-interne-design.md` v2) livré et gaté.

## 1. But

L'utilisateur pose un repère, écrit « dessine une maison, style encre de
Chine, toit en tuiles », joint éventuellement une image de référence, lance.
Il **regarde l'IA dessiner** sur un calque brouillon, puis garde ou refait.
Un seul ⌘Z retire tout. Le prompt système du canevas garantit la cohérence
de style d'une demande à l'autre. Même expérience sur le web et dans les
apps des stores.

Critère du gate : Reda lance trois demandes différentes sur son canvas
(objet simple, scène avec image de référence, retouche « agrandis le toit »),
et le résultat est **utile et agréable à regarder naître**. Coût affiché.

## 2. Architecture

```
navigateur / app                                  serveur relais (Node)
┌──────────────────────────────┐                  ┌──────────────────────┐
│ panneau « Dessiner avec l'IA »│                  │ POST /ia/messages     │
│   ↓                          │  HTTPS + jeton   │  ajoute la clé        │
│ boucle d'outils (src/ia/)    │ ───────────────▶ │  identifie, quota     │
│   ↓ appels d'outils          │ ◀─────────────── │  transmet le flux SSE │
│ API interne (src/api/)       │   flux           │  journalise l'usage   │
│   ↓                          │                  └──────────┬───────────┘
│ canvas                       │                             ▼
└──────────────────────────────┘                     API Claude (Anthropic)
```

- **La boucle tourne dans l'app.** Le SDK Anthropic (`@anthropic-ai/sdk`,
  chargé à la demande, `dangerouslyAllowBrowser`, `baseURL` = le relais) fait
  les appels ; les outils s'exécutent localement via `window.encre`.
- **Le relais est bête** : un endpoint qui reçoit un corps de requête
  Messages, vérifie le jeton de l'utilisateur, ajoute la clé Anthropic, relaie
  la réponse en flux, journalise `usage`. Refuse tout ce qui n'est pas
  `/v1/messages`. Quotas par utilisateur (tokens/jour) en mémoire puis
  fichier ; prêt pour une base plus tard. En dev : `npm run relais`, à côté
  de Vite, jeton unique dans `.env.local`.
- **`serveur/`** : TypeScript, Node ≥ 20, `node:http` + `@anthropic-ai/sdk`
  côté serveur pour valider la forme. Aucun framework. Le même dossier
  accueillera le mode MCP (sous-projet 3).

## 3. L'appel au modèle

- Modèle `claude-opus-5`, `thinking: { type: 'adaptive' }`, flux
  (`client.messages.stream`), `output_config.effort` = `high` (mode
  « soigné ») ou `medium` (« rapide »), `max_tokens` 32 000.
- **Ordre de rendu stable pour le cache** : `tools` (schémas de l'API,
  générés, triés) → `system` = [prompt de base fixe, `cache_control` 1 h]
  + [kit de style + prompt du canevas, `cache_control`] → `messages`.
- Outils : `strict: true` partout ; `eager_input_streaming: true` sur
  `dessin.chemins` (encre en flux) ; appels parallèles autorisés.
- Fallback serveur en cas de refus : `betas: ['server-side-fallback-2026-07-01']`,
  `fallbacks: 'default'`. `stop_reason` toujours vérifié avant lecture.
- Images : la capture initiale du cadre (PNG 1000 px, annotée grille 100)
  et l'image de référence (JPEG ≤ 1024 px, redimensionnée côté app) en blocs
  `image` base64 dans le premier message utilisateur.
- Une session = une conversation ; la retouche (« plus grand ») continue la
  même conversation tant que le brouillon est ouvert.

## 4. Le prompt de base (fixe, versionné dans `src/ia/prompt-base.md`)

Il explique, court et précis : le cadre mille (« l'image fait 1000 unités de
large, dessine dans ces unités »), le langage des chemins SVG et le profil de
pression, les styles du kit et comment en définir, la discipline
brouillon → capture → critique → correction → fin, les objets nommés (« nomme
chaque partie »), la règle « regarde avant de retoucher », et la sobriété
(« pas de commentaire pendant le dessin, un bilan de deux lignes à la fin »).
Écrit pour Opus 5 : peu prescriptif, objectifs plutôt que procédures.

## 5. Le panneau

Ouvert depuis la barre d'outils (icône étincelle) ou ⌘⇧I. Contenu :
- **Cible** : repère actif (nom) ou « la vue » ; changer = cliquer un repère.
- **Prompt** (multiligne), **image de référence** (dépôt / coller / bouton),
  **mode** rapide / soigné, **rythme** instant / vivant (défaut vivant).
- **Lancer**. Pendant la session : fil d'état compact (« regarde le cadre »,
  « toit : 6 chemins », « se relit », « corrige la porte »), compteur de
  traits, **Arrêter**.
- À la fin : capture finale miniature, coût (tokens in/out, cache lus), deux
  actions **Garder** / **Refaire** (+ champ « et maintenant ? » pour une
  retouche dans la même session).
- **Réglages du canevas** (onglet) : prompt système du canevas, kit de
  style (liste éditable de presets, avec aperçu de trait), palette.
- Le badge « pilotage » du sous-projet 1 reste visible pendant la session.
  Échap = Arrêter. Règle UX : chaque état a son indicateur et sa sortie.

## 6. Déroulé d'une session (`src/ia/session.ts`)

1. `brouillon.ouvrir` (calque brouillon au-dessus de la cible, lot ouvert),
   `session.cadre` = cible, `session.rythme` = choix.
2. Capture initiale annotée + référence → premier message.
3. Boucle : flux → pour chaque `tool_use` complet (ou, pour `dessin.chemins`,
   chaque chemin complet dans le flux d'arguments) → `window.encre.appeler`
   → `tool_result` (erreurs `ApiErreur` renvoyées en `is_error`, jamais
   masquées). Tous les résultats d'un tour dans **un seul** message.
4. Fin (`end_turn`) : capture finale, bilan, boutons.
5. Garder → `brouillon.valider`. Refaire → `brouillon.rejeter` + relance.
   Arrêter → la file est vidée, le brouillon reste ouvert pour décision.
6. Erreurs réseau/quota : message clair dans le panneau, le brouillon reste
   décidable. Rien n'est perdu sans que l'utilisateur ait choisi.

## 7. Hors chemin chaud

`src/ia/` et le SDK sont un morceau de bundle séparé (`import()` au premier
clic). La boucle est asynchrone et ne touche le canvas que via la file de
l'API. Le décodage des images se fait dans un Worker si > 50 ms mesurés.

## 8. Tests

- `serveur/` : tests Node (relais refuse sans jeton, relaie un flux, compte
  l'usage, applique un quota ; contre-preuve : corps non Messages refusé).
- `bancs/banc-ia.mjs` : **relais factice** qui rejoue des réponses
  enregistrées (fichiers `bancs/ia-cassettes/*.json`) → une session
  complète sans dépenser un token ; assertions : brouillon créé, chemins posés
  dans le cadre, capture finale, Garder ⇒ un seul undo, Refaire ⇒ zéro trace,
  Arrêter au milieu ⇒ file vide et brouillon décidable ; contre-preuve :
  cassette avec un `d` malformé ⇒ `is_error` renvoyé et session continue.
- Un test réel avec la clé de Reda, à la main, au gate.

## 9. Tranches

1. **T1 relais** : `serveur/relais.ts`, jeton, quota, journal, `npm run relais`, tests.
2. **T2 session sans UI** : `src/ia/session.ts` + prompt de base + cassettes + banc, piloté depuis la console.
3. **T3 panneau** : UI, cible, référence, modes, fil d'état, Garder/Refaire, coût.
4. **T4 réglages du canevas** : prompt du canevas, kit de style éditable, palette.
5. **T5 encre en flux** : `eager_input_streaming`, parse incrémental des arguments, rythme vivant branché ; mesure de la latence « premier trait visible ».
6. **T6 retouche** : conversation continuée, objets, « et maintenant ? » ; passe de doc.

## 10. Hors périmètre

Paiement, comptes multi-appareils, MCP (sous-projet 3), modèle d'image tiers.
