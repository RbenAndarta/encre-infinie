# Chantier « Dessiner avec l'IA » — cap d'ensemble

> **RÉVISION DU 2026-09-03 (Reda, 02:20)** : « je ne veux pas de cette
> fonctionnalité maintenant sauf si l'utilisateur peut l'utiliser avec un
> abonnement Claude, pas avec une API Claude ». Il n'existe aucun moyen
> officiel pour qu'une app tierce consomme l'abonnement Claude d'un
> utilisateur : seule une clé API le permet. **Le sous-projet 2 (agent
> intégré + serveur relais) est donc PARQUÉ en fin de projet** — structure
> et idée conservées, spec gardée telle quelle. **Le chemin « abonnement »
> est le MCP (sous-projet 3)** : l'utilisateur branche Encre Infinie dans
> SON Claude Desktop / Claude Code, et c'est son abonnement qui travaille.
> Ordre révisé : **API interne (en cours) → tas 2 UX des outils → MCP →
> hors onglet + doc**. L'API interne reste le socle des deux et des tests de
> Reda en dev. Tout ce qui suit et qui mentionne l'agent intégré comme
> prochaine étape est à lire avec cette révision.

Date : 2026-09-02. Décisions prises avec Reda en brainstorming, dans l'ordre :

1. Usage : **les deux, vivant d'abord** (piloter le canvas ouvert, puis les
   fichiers hors onglet).
2. Granularité : **les deux niveaux** (traits bruts point par point ET
   primitives sémantiques).
3. Perception : **voir + cadrer** (captures d'une zone monde, contrôle caméra).
4. Pipeline : **vectoriel natif via Claude** — Claude produit de la géométrie
   (traits, primitives, brosses, couleurs), jamais des pixels. Un modèle
   d'image tiers vectorisé en traits reste une porte pour plus tard.
5. Ordre : **API interne → agent intégré → MCP** (puis mode hors onglet et
   documentation publique).

## Le but produit

Un utilisateur pose un repère, écrit « dessine-moi une maison dans tel style »,
joint éventuellement une image de référence, et l'IA dessine sur le canvas de
façon cohérente avec un **prompt système propre à chaque canevas**. Reda veut
aussi piloter l'app par commandes pour des tests concrets en développement.

L'app sera distribuée en ligne et/ou sur l'App Store et le Play Store. Sur
mobile, un serveur MCP local n'existe pas : la fonctionnalité grand public
passe forcément par **l'agent intégré** (l'app appelle Claude via un serveur
relais que Reda héberge et refacture). Le MCP est le complément pour Reda en
dev et pour les utilisateurs équipés d'un client Claude sur ordinateur, comme
le MCP de Blender.

## Un noyau, trois clients

```
                    ┌──────────────────────────────┐
                    │  API interne  src/api/        │
                    │  commandes typées, JSON in/out│
                    │  file drainée entre 2 frames  │
                    └──────┬───────────┬───────────┘
                           │           │
        ┌──────────────────┤           ├──────────────────┐
        ▼                  ▼                              ▼
  window.encre       agent intégré                  pont WebSocket
  (console, bancs    (panneau dans l'app,           (onglet ⇄ serveur local)
   Playwright)        boucle d'outils dans l'app)          │
                           │                              ▼
                           ▼                        serveur MCP (stdio)
                    serveur relais                  → Claude Code / Desktop
                    (clé Anthropic, quotas)
```

Les **mêmes définitions d'outils** (schémas JSON) servent à Claude dans
l'agent intégré et au serveur MCP. Aucune traduction.

## Les sous-projets

| # | Sous-projet | Livrable | Spec |
|---|---|---|---|
| 1 | API interne | `src/api/`, `window.encre`, badge « pilotage », bancs | `2026-09-02-api-interne-design.md` (v2) |
| 2 | Agent intégré + relais | `serveur/` (relais), panneau « Dessiner avec l'IA », prompt système par canevas, brouillon → critique → validation | `2026-09-02-agent-integre-design.md` |
| 3 | MCP | mode `mcp` du serveur, pont WebSocket, outils + ressources + invites, `.mcp.json` | `2026-09-02-mcp-design.md` |
| 4 | Hors onglet + doc | lecture/écriture `.encre` sans navigateur, documentation publique | préparé dans la spec MCP § 4 |
| 0 | Améliorations fonctionnelles | tas 1 géométrie partagée (dans la T3 de l'API), tas 2 UX outils (avant l'agent) | `2026-09-02-ameliorations-fonctionnalites.md` |

Chaque sous-projet suit le régime du projet : `docs/protocole-modif.md`,
garde `hot-path-guard` bloquante, banc chiffré, un commit par tranche, gate
ressenti de Reda avant le suivant, jamais de merge sur `main` sans son feu vert.

## Ce qui rend ce chantier plus qu'« une API » (v2, soir du 02/09)

Le modèle **parle SVG** (un trait = un chemin `d`, 5-10× moins de tokens,
courbes natives) ; **ce qu'il voit = ce qu'il dessine** (cadre « mille » :
1000 unités = 1000 px de capture) ; **captures annotées** (grille,
graduations, noms d'objets) ; **objets nommés** retouchables sans redessiner ;
**kit de style par canevas** (presets nommés persistés) ; **encre vivante**
(flux d'arguments d'outil + rythme humain : on regarde l'IA dessiner) ;
**brouillon → critique → validation** avec un seul undo ; **`perf.mesurer`**
pour que Claude Code prouve la tenue par des chiffres. Le MCP expose en plus
des **ressources** (document, calques, captures) et des **invites** (dessiner,
critiquer, tester). Détail dans chaque spec.

## Décisions de conception transverses (validées)

- **Référentiel local à un repère.** L'API accepte des coordonnées monde OU
  locales à un repère (origine = le repère, unité = 1 px à son zoom). Claude
  dessine toujours en local : cadre petit et lisible, et l'origine flottante /
  le zoom profond restent l'affaire du moteur.
- **Chemin chaud intouché.** Les commandes entrent dans une file drainée
  entre deux frames avec un budget par frame ; un trait long est découpé ; la
  file attend la fin d'un geste réel en cours. Le module agent et le SDK
  Anthropic sont chargés à la demande dans un morceau de bundle séparé.
- **Indicateur et sortie.** Dès qu'un client externe est connecté ou qu'une
  session IA tourne, un badge visible avec un bouton pour couper (règle UX de
  Reda : jamais d'état sans indicateur ni sortie).
- **Un lot d'annulation par session IA.** ⌘Z retire toute « la maison »
  d'un coup (opération d'historique `batch`, déjà existante).
- **La boucle d'outils tourne dans l'app**, le relais est un proxy bête qui
  ajoute la clé, identifie l'utilisateur et applique les quotas. Zéro latence
  outil → canvas ; hébergement trivial ; même relais pour web et stores.
- **Modèle** : Claude Opus 5, pensée adaptative, flux, effort élevé, outils
  `strict`, fallback serveur en cas de refus, prompt système de base fixe et
  mis en cache, prompt du canevas après lui.
- **Sortie du monolithe** `main.ts` (24 500 lignes) par petits déplacements
  bit-identiques, jamais une réécriture.
- **Sonde vs API.** `__encre` (141 clés de debug) reste une sonde de banc ;
  `window.encre` est l'API publique, curée, versionnée, documentée. Les deux
  coexistent.

## Ce qui est explicitement hors périmètre

- Génération d'images par un modèle tiers et vectorisation (porte gardée,
  pas de tranche).
- MCP distant hébergé (exige comptes + synchro cloud, autre chantier).
- Packaging App Store / Play Store (autre chantier).
- Facturation des utilisateurs (le relais prévoit l'identification et les
  quotas, pas le paiement).
