---
name: reda-atelier-claude-teste
description: "Depuis le 29/09 Reda ne teste plus l'appli — Claude teste EN ARTISTE (« l'atelier ») en peignant une scène de référence avec tous les outils ; Reda garde 10 min de ressenti par étape"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 4deade44-04f8-4303-9218-cb93c7b8d584
  modified: 2026-09-29T18:46:18.057Z
---

Reda (29/09) : « je préférerais que tu fasses tous les tests à ma place, je n'ai pas le temps… imagine un
artiste… reproduis ce dessin… à chaque bug tu corriges puis tu repars… cela te permettra de développer le
skill ou l'agent MCP pour dessiner plus tard ». Accepté avec 3 ajustements (qu'il a validés : « ok ça me va »).

**Why:** il n'a plus le temps de jouer les gestes du pupitre ; un usage réel d'artiste trouve des bugs que
les bancs synthétiques ratent (la gomme : trois repros de labo ont raté le geste réel).

**How to apply:**
- Modèle n°1 : `.atelier/modele-1-rue-pluie-neons.webp` (hors dépôt ; œuvre d'un tiers signée « NIKKO » —
  exercice interne, jamais publié). Journal + captures : `docs/atelier/`.
- Peindre dans MON Chrome (Playwright), jamais dans le sien ; stylet simulé par CDP pour tester l'UI
  (outils, gestes) + API/MCP pour le volume (pluie, textures).
- Bug BLOQUANT → corriger aussitôt (banc rouge→vert, garde, commit), puis reprendre la peinture ; mineurs
  → notés, corrigés par lots ; infaisable → liste des manques Procreate.
- Ne PAS lui redemander de jouer des gestes ; SEULEMENT 10 min de ressenti libre à la fin de chaque étape
  (la règle n°1 reste son jugement).
- Séances ~2 h, point écrit à chaque fin → lui dire quand faire /clear ([[reda-prevenir-avant-clear]]).
- Livrables : « parcours artiste » rejouable comme banc + skill « peindre une scène » pour l'agent MCP.
Voir [[encre-revue-equipe-2026-09-28]], [[encre-chantier-ia-api-mcp]].

**Voir Claude peindre (Reda, 29/09)** : (1) TIMELAPSE d'office à chaque séance — une capture toutes les quelques secondes, ffmpeg → `~/Bureau - MacBook Air de Reda/atelier-seance-N.mp4` ; (2) fenêtre Chrome de l'atelier VISIBLE (Playwright headless:false) quand Reda dit « je veux regarder » — le prévenir de ne pas cliquer dedans.

**Séance 1 = PREMIER JET, 4 h (Reda, 29/09)** : pas 2 h. Point d'étape écrit au journal toutes les ~heure (survie à une compaction), timelapse à la fin, puis point final + « tu peux faire /clear ».

**Technique (29/09)** : peindre sur un BUILD servi à part (`vite build` + `vite preview`, autre port), JAMAIS sur le serveur de dev — chaque édition de `src/` recharge par HMR toute page ouverte (la peinture en cours serait coupée). Rebâtir après chaque correctif. Registre des constats : `docs/atelier/constats.md` (A1-A28 au 29/09 soir).

**L'établi (séance 1, 29/09)** : `npx vite build --outDir .atelier/dist` + `npx vite preview --outDir .atelier/dist --port 4180` (en fond) ; `node bancs/atelier/poste.mjs` (en fond) = Chrome headless à profil PERSISTANT `.atelier/profil-chrome` (la toile « Mon canvas » y vit, reprise en séance 2), commandes HTTP sur 7402 via `bancs/atelier/client.mjs` (ops : geste/gestes avec `pts [x,y,p]`, `dt`, `tilt` ; brosse par titre ; taille ; opacite ; couleur hex ; outil ; clic ; touche ; molette ; api ; pw = Playwright libre ; capture ; recharger ; incidents ; fin), timelapse auto `.atelier/timelapse-s1/`, journal rejouable `.atelier/journal-s1.jsonl`. Après (re)démarrage : `.atelier/outils/reprise.sh` (réimporte la référence, qui ne survit pas). Boîte à outils du peintre (hors dépôt) : `.atelier/outils/peintre.mjs` — `R()` modèle→écran, `CADRE`/`U()` pour l'API, `hachures()`, `humain()` (geste d'artiste : attaque, appui, relâché, cadence, inclinaison), `tenu()` (QuickShape, lit la VISIBILITÉ de l'indicateur — un texte masqué périmé m'a trompé), `ref()` couleurs du modèle ; scripts `calque.mjs`, `actif.mjs`, `fusion.mjs`, `flou.mjs`, `menu-calque.mjs`, `alock.mjs`, `px.mjs`.

**Leçons de peintre (29/09)** : (1) Reda : « pourquoi tu n'utilises pas la pression et l'opacité ? » — peindre avec `humain()` (pression variable) sur des brosses qui y répondent (PAS le Marqueur, sans pression), et construire la lumière en GLACIS translucides ; l'opacité est une par trait (M6). (2) Toujours des gestes DENSES (points tous les 2-4 px) : peu de points + brosse effilée = trait invisible (A28). (3) Vérifier le calque actif avant de peindre (texte posé sur « Brume » en Écran = invisible). (4) Mes heures estimées dérivent : lire `date` avant chaque point du journal. (5) Toute « anomalie » se vérifie au pixel / à la sonde avant d'être un constat (4 fausses alertes éliminées ainsi en S1).

**Fin de séance 1 (29/09, 22:55)** : (6) gestes en RAFALE (`rafale: true`, défaut de `main()`) — sans elle le pilote attend chaque accusé = 1 point/image, traits de 10 s (Reda : « pourquoi tes traits sont lents ? ») ; dt 1-2 pour la vitesse de main. (7) Poste VISIBLE par défaut pendant une séance. (8) Le build de 4180 date de 21:14 (sans A30) : le REFAIRE en début de séance 2. (9) Nom exact des brosses : « Pinceau (b) », « Pinceau souple », « Plume d'encrage » (un titre faux = timeout de 3 s, pas un bug). (10) Le phare de la séance est au repère « Le phare (×2·10⁹) ». (11) `client.mjs fin` ferme bien Chrome mais le processus node du poste peut rester bloqué (vu le 29/09 à 23:05) : vérifier `pgrep -f "node bancs/atelier/poste.mjs"` et tuer SON pid.
