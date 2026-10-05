---
name: reda-canevas-instrument-debug
description: "RÈGLE PERMANENTE (Reda, 2026-08-22) — son canvas 5173 + son document réel servent d'instrument de debug pour TOUS les bugs ; il laisse un repère à l'endroit exact du bug ; protocole d'hygiène in-situ à respecter"
metadata: 
  node_type: memory
  type: feedback
  originSessionId: 85ff67f9-271c-4be2-940d-969cabe05d70
  modified: 2026-10-01T20:36:16.239Z
---

Décision explicite de Reda (2026-08-22, après le debug in-situ qui a élucidé
le bug du fond dans l'encre) : « tu peux utiliser mon canevas pour tous les
bugs et les futurs debugs pour appliquer les corrections nécessaires au code,
mon canevas sert de test […] quand je signale un bug je laisse mon canevas
dispo pour toutes tes analyses afin de patcher le bug, je laisserai même
l'endroit exact où le bug se passe. »

**Why :** le debug sur SON document réel a trouvé en une session ce que cinq
montages headless synthétiques avaient raté (le facteur décisif — un trait à
drawZoom 1e-9 — n'existait dans aucun montage). Le document réel contient les
configurations vécues ; les repères qu'il pose (« bug 2 dans encoire »…)
pointent l'endroit exact.

**How to apply :**
1. Quand Reda signale un bug : ouvrir un onglet NEUF sur localhost:5173 via
   Claude in Chrome (JAMAIS piloter son onglet à lui) — l'IndexedDB partagée
   y charge son document réel. Chercher le repère qu'il a laissé (panneau
   repères ; noms type « bug… ») ou l'endroit qu'il décrit.
2. Hygiène OBLIGATOIRE : lecture seule sur le document — zoom/pan/repères
   d'accès OK, JAMAIS de trait, de gomme, de transformation ni de réglage ;
   relever la pose caméra à l'arrivée (__encre.camera x/y/zoom/node) et la
   RESTAURER avant de partir (l'autosave partagé écrit MA caméra dans SA
   base). ~~ne jamais toucher au serveur 5173~~ → **LEVÉ par Reda le 01/10
   soir** : « mon serveur de dev, tu as le droit de faire ce que tu veux
   dessus, je m'en sers seulement pour tester ». Le relancer, l'arrêter, le
   redémarrer est donc permis d'office. Il tourne DÉTACHÉ (`nohup npm run dev`,
   journal `.git/dev-server/vite-5173.log`) pour ne plus mourir au plafond de
   2 h des tâches d'arrière-plan — le vérifier (`lsof -iTCP:5173`) et le
   relancer pareil s'il est tombé. Chrome reste HEADLESS pour les agents
   ([[reda-chrome-jamais-premier-plan]]).
   ⚠️ RÈGLE DURCIE (B28, 2026-08-22) : **UN SEUL ONGLET sur le document à la
   fois** — l'instrument ne s'ouvre JAMAIS pendant que Reda dessine, et se
   FERME dès la fin du debug. Cause : deux onglets = deux autosaves
   entrelacés ; la table des nœuds d'un onglet périmé peut écraser celle qui
   porte les nœuds profonds → au chargement suivant, les traits profonds
   sont RABATTUS à la racine (704 traits nd 0 constatés — dessin profond
   écrasé). Un onglet d'instrument PÉRIMÉ (pas rechargé depuis ses derniers
   dessins) est aussi dangereux qu'un onglet actif. Tant que le mode
   lecture-seule (?ro=1, à créer en T5) n'existe pas : debug in-situ
   uniquement quand Reda ne dessine pas, onglet fermé en sortant.
2bis. ✅ **`?ro=1` EXISTE DEPUIS T5a — c'est désormais LE mode d'inspection**
   (validé en usage le 2026-09-01) : `http://localhost:5173/?ro=1` met
   `persist.enabled = false`, refuse tout posé avec un toast, affiche un
   bandeau, et ne prend PAS le verrou d'écriture. Un onglet d'instrument en
   `?ro=1` peut donc rester ouvert **pendant que Reda dessine** — la règle
   « un seul onglet » du point 2 ne vise plus que les onglets ÉCRIVAINS.
   ⚠️ **Corollaire, appris à la dure** : sa base est alors VIVANTE sous la
   lecture. Ne JAMAIS comparer deux lectures prises à des instants
   différents — un rebasage déclenché par ses tests entre deux requêtes m'a
   fait diagnostiquer un décalage repères↔traits qui n'existait pas. **Une
   seule transaction IndexedDB par mesure, ou rien.**
3. Pièges d'instrument connus : l'onglet piloté est occlus → rAF GELÉ (fps 0),
   aucun zoom molette ne s'applique → technique « frames pilotées » :
   dispatcher de vrais WheelEvent sur le canvas + pomper
   __encre.app.ticker.update() cadencé sur performance.now (busy-wait courts ;
   les setTimeout d'un onglet background sont throttlés). La ligne « build »
   du HUD est FIGÉE au démarrage du serveur Vite (HMR non reflété) — vérifier
   le code réellement servi par les symboles exposés (__encre.*). HUD par
   touche d. Sondes riches : __encre.etageCam(), reancrage(), strokes (le
   tableau), mesh d'un trait → buffer aPosition (santé de géométrie).
4. Manips destructives (gomme, découpe, fusion, traits de test…) : AUTORISÉES
   D'OFFICE, sans demande préalable (2e décision explicite de Reda,
   2026-08-22 : « tu as autorité pour faire cela, je t'en donne
   l'autorisation »). FILET AUTOMATIQUE obligatoire, qui protège son travail
   sans le solliciter : export .encre de sauvegarde AVANT la première manip
   destructive de la session, restauration de l'état après le debug (⌘Z
   jusqu'à l'état initial, ou ré-import de la sauvegarde si l'undo ne suffit
   pas), caméra restaurée, et compte-rendu à Reda de ce qui a été fait sur
   son document. Le canvas réel COMPLÈTE les bancs headless (preuve
   rejouable) et le gate ressenti — il ne les remplace pas.
5. Un correctif né d'un debug in-situ suit le protocole normal (agent
   implémenteur, garde bloquante, banc, commit) — le canvas sert à TROUVER et
   à CONFIRMER, pas à court-circuiter la chaîne.

Voir [[encre-campagne-zoom-infini]] (le debug fondateur) et
[[reda-boucle-ressenti]] (le gate ressenti reste souverain).
