# Journal du test MCP en direct — 2026-09-06 (après-midi)

Session Claude Code (Fable 5.1) sur la branche `vague10-theme`, serveur Vite déjà lancé sur
http://localhost:5173, serveur MCP `encre` (`serveur/mcp.js`) lancé par Claude Code. Reda
pilote le test depuis le terminal et joue le gate ; ses verdicts vont dans le **pupitre du
gate IA** (artifact 00271356, base partagée, voir `docs/pupitre-encre-README.md`). Ce journal
consigne tout ce qui a été fait ici, appel par appel, pour qu'une session suivante ait le
contexte sans rejouer.

Repères de lecture : « expiration » = erreur `[budget] l'onglet n'a pas répondu en 60 s (…)`
rendue par le pont ; « cadre vue » = `cadre: {type: "vue"}`, 1000 unités = largeur de la vue,
hauteur 502,04 unités sur l'écran de Reda.

## 1. Inventaire des outils (avant tout appairage)

- Demande : « liste-moi les outils du serveur encre », puis « il y en a combien ? ».
- Source lue : `serveur/mcp.js` (`OUTILS_PONT`), `serveur/outils.js` (`nomOutil` = point → souligné,
  `MENTION_DURABLE`, annotations `readOnlyHint`/`destructiveHint`), `src/api/schema.ts` (46 commandes).
- **Constat** : au démarrage de la session, seuls `encre_pont_lien` et `encre_pont_etat` sont visibles.
  `.encre-mcp-schemas.json` n'existait pas à la racine (aucun onglet jamais appairé sur ce serveur),
  donc le cache de schémas n'a pas pu servir la liste complète avant l'appairage.
- Total : **48** = 2 outils du pont + 46 commandes (api 3, session 3, dessin 4, vision 2, camera 4,
  reperes 2, historique 4, brouillon 3, objets 4, calques 5, style 5, document 4, perf 1, fichiers 2).

## 2. Appairage — et la faute de méthode

- `encre_pont_etat` → « Aucun onglet connecté ». `encre_pont_lien` → lien complet avec jeton
  (32 hex), conforme au masque du journal (`jeton=…` masqué partout sauf par cet outil).
- **Faute** : j'ai ouvert le lien moi-même dans Claude in Chrome (onglet 35998400) au lieu de le
  donner à Reda. Reda : « je suis en train de tester le mcp dans cette session ne prend pas
  l'initiative d'ouvrir claude chrome ». Onglet refermé, règle mémorisée
  (`reda-pas-de-chrome-sur-mcp`). Entre-temps, ce premier onglet avait posé un **carré**
  (`dessin.primitive` forme `carre`, cadre vue, cx 500, cy 250, côté 200, pen 6 `#1a1a1a`,
  objet « carre », id 77, opId 2) sur le document « onelove » de Reda — annulable par ⌘Z.
- Premier appel de `dessin.primitive` refusé : `[entree-invalide] style : donne un preset (style)
  ou les trois paramètres brosse, taille et couleur`. Message clair, comportement attendu.
- Reda a ensuite ouvert le lien dans son propre onglet ; `encre_pont_etat` → « Onglet connecté —
  façade v1, 46 commandes ». Les 46 outils dérivés sont apparus dans la session à ce moment.

## 3. Vingt chemins SVG « au hasard, un par un » (cadre vue) — première salve

20 appels `dessin.chemins` distincts, un chemin par appel, objets `svg-01` à `svg-20`, brosses
variées (pen, tech, paint, marqueur, crayon, plume, bille, feutre, monoligne, calligraphie,
highlight, fusain, traceur, pinceauSouple, crayonGras, pinceauSec), commandes M L H V C S Q T A Z.

- 18 acceptés, `rythme: "instant"`, `raison: null`.
- **2 refus** : `svg-07` (plume, `pression: "crescendo"`) et `svg-16` (pinceauSouple,
  `pression: "decrescendo"`) → `[entree-invalide] chemins[0].pression : profil nommé inconnu —
  connus : fin>plein>fin, plein>fin, fin>plein`. Message qui liste les valeurs : bon.
- Reprise des deux avec `fin>plein` / `plein>fin` : `svg-16` accepté (id 128) ; `svg-07`
  **expiration n°1** (dessin.chemins). Reda déplaçait la caméra à ce moment (la vue capturée juste
  après était vide, cadre x ≈ 33 326 au lieu de −23 909).
- `objets.lister` pour vérifier si svg-07 avait été posé : **expiration n°2**. Relance refusée par
  Reda (interruption), donc svg-07 non vérifié.
- Un `d` à deux sous-chemins (second `M`, cas des croix `svg-08` et du cercle barré `svg-15`)
  rend **deux ids** : un trait par sous-chemin.

## 4. Vingt chemins — deuxième salve (Reda a relancé la même consigne)

20 appels, objets `svg-b01` à `svg-b20`, mêmes familles de formes, profils de pression valides.
**20/20 acceptés**, ids 129 à 153, aucune expiration. Capture `vision.vue` 1000 px jpeg :
tout est dans la vue, sur un gribouillis noir manuscrit de Reda déjà présent.

## 5. « Quelques traits vert fluo »

Un appel `dessin.chemins` avec 5 chemins `#39ff14` (marqueur vague, pen zigzag, feutre cercle en
arcs, highlight ondulation opacité 0,6, bille croix), objet « vert-fluo » → **6 ids** (154-159), la
croix compte deux sous-chemins. Capture : les cinq formes visibles.

## 6. Capture à `largeurPx: 512` — série d'expirations

Demande : « regarde la vue en largeurPx 512 et dis-moi ce que tu vois ».

| Appel | Résultat |
|---|---|
| `vision.vue` 512 png | expiration n°3 |
| `vision.vue` 512 png (2ᵉ essai) | expiration n°4 |
| `vision.vue` 512 jpeg | expiration n°5 |
| `vision.vue` 1000 jpeg (qui marchait 2 min avant) | expiration n°6 |
| `encre_pont_etat` entre-temps | « Onglet connecté » |

Conclusion : ce n'est pas le paramètre 512, c'est l'onglet qui ne rend plus (masqué). Plus tard,
onglet visible, `vision.vue` 512 jpeg a répondu correctement (257 px de haut, spirale et salves
visibles).

## 7. Spirale au repère 1, capture, puis mesure « pendant 100 chemins »

- Première consigne « repère 3 » : `reperes.lister` → `[]` (aucun repère). Reda a corrigé en
  « repère 1 » et l'a créé : `{id 1, "Repère 1", x 43117,64, y 13582,72, zoom 0,7002, angle 0,
  etage 0}`.
- **Spirale** : `dessin.chemins` cadre `{type: "repere", id: 1}`, polyligne de 201 points (spirale
  d'Archimède 5 tours, centre 500/250, rayon 8 → 228), pen 6, `fin>plein`, objet « spirale » →
  id 160, boîte 288/27 446×424. `vision.capturer` cadre repère 1, 800 px jpeg : spirale nette sur
  fond vert/orange (surligneurs existants).
- **Mesure, tentative 1** : `perf.mesurer` 8000 ms + 2 × `dessin.chemins` de 50 chemins (objets
  `salve-perf-a` ids 161-210, `salve-perf-b` ids 211-260) envoyés dans la même réponse.
  Résultat : `frames 0, fps 0, frameMaxMs 0, framesSautees 0, commandesDrainees 0, dureeMs 8448,6`.
  Les 100 chemins acceptés. Lecture du code (`src/api/index.ts` § perf.mesurer, `src/api/perf.ts`
  : le chrono est alimenté par le ticker de drainage « file vide comprise ») ⇒ 0 frame = onglet
  masqué pendant la mesure.
- **Sonde de contrôle** : `perf.mesurer` 1000 ms seul (onglet visible) → 0 frame ; puis
  `perf.mesurer` 3000 ms + 1 chemin (« sonde-parallele », id 261) dans la même réponse →
  `frames 180, fps 60, frameMaxMs 17,5, framesSautees 0, commandesDrainees 0`. Donc : la boucle
  tourne à 60 fps onglet visible, mais **les appels d'outils partent en séquence** : le dessin est
  arrivé après la fin de la mesure. (Le 0 frame de la sonde de 1 s reste inexpliqué : soit onglet
  masqué une seconde, soit ticker au repos — à rejouer.)
- **Mesure, tentative 2** (compteurs cumulés) : `session.etat` → 2 × `dessin.chemins` de 50
  (objets `salve-perf-c`, `salve-perf-d`, graine différente) → `session.etat`. **Quatre
  expirations** (n°7 à 10), Reda était revenu au terminal. Ces 100 chemins ne sont
  probablement pas posés ; à vérifier par `objets.lister` (`salve-perf-c`/`d`).
- Reda : « tu fais quoi ça met du temps ? » — quatre minutes de silence dues aux 4 × 60 s.
  Arrêt, compte-rendu, Reda a collé les constats au pupitre et est passé à la suite.

## 8. Synthèse des constats (ce que Reda a collé au pupitre)

1. **Onglet masqué = silence de 60 s** sur toute commande qui attend une frame
   (`dessin.chemins`, `objets.lister`, `vision.vue`, `session.etat` ; 10 expirations dans la
   session) alors que `encre_pont_etat` répond « connecté ». Attendu : refus immédiat
   « onglet masqué, remets-le au premier plan ». `perf.mesurer` rend 0 frame dans ce cas.
2. **Appels en séquence** côté Claude Code : `perf.mesurer` ne chevauche jamais un dessin envoyé
   dans la même réponse. Pour mesurer « pendant N chemins » : rythme `vivant` (vitesse haute) +
   compteurs cumulés de `session.etat` avant/après, ou Reda dessine à la main pendant la fenêtre.
3. Profils de pression nommés : `fin>plein`, `plein>fin`, `fin>plein>fin` seulement ; le refus
   les liste.
4. `dessin.primitive` exige un `style` ou le trio brosse/taille/couleur ; le refus le dit.
5. Un `d` à plusieurs sous-chemins rend un id par sous-chemin (croix = 2 ids).
6. Onglet visible : 60 fps, pire frame 17,5 ms, 100 chemins en 2 salves de 50 acceptés
   instantanément.
7. Le cache `.encre-mcp-schemas.json` n'existe qu'après un premier appairage : une session neuve
   ne voit que les 2 outils du pont.
8. Méthode : ne jamais ouvrir Claude in Chrome pour appairer à la place de Reda.

## 9. État du document de Reda après la session

Objets posés par l'IA (tous annulables par ⌘Z, ou `objets.supprimer` par nom) : « carre » (77),
`svg-01`…`svg-20` sauf svg-07 non vérifié (98-128), `svg-b01`…`svg-b20` (129-153), « vert-fluo »
(154-159), « spirale » (160), `salve-perf-a` (161-210), `salve-perf-b` (211-260),
« sonde-parallele » (261), `salve-perf-c`/`d` (incertains). Repère 1 créé par Reda. Onglet de
Reda toujours appairé au serveur de cette session (jeton de session, non persistant).

## 10. À faire ensuite (hors gate, à trancher par Reda)

- Refus immédiat « onglet masqué » plutôt que budget de 60 s (constat 1) — candidat à une
  tranche après le gate, avec `document.hidden` / `visibilitychange` côté onglet.
- Rejouer la sonde `perf.mesurer` 1 s onglet visible pour trancher « ticker au repos » vs
  « masqué ».
- Vérifier `salve-perf-c`/`d` et `svg-07` par `objets.lister`.

## 11. Invite `/encre:dessiner` — deux échecs consignés à la demande de Reda

Reda a tapé deux fois `/encre:dessiner (MCP) repère 2 une maison simple au trait` et obtenu
`mcp__encre__dessiner failed (detail withheld on this connection)`, puis, en demandant pourquoi,
`The model's tool call could not be parsed (retry also failed)`.

- **Cause du refus** (journal du serveur, `~/Library/Caches/claude-cli-nodejs/…/mcp-logs-encre/`) :
  « l'invite dessiner refuse un argument : « repere » doit être l'id NUMÉRIQUE d'un repère, pas un
  nom (reçu « repère ») ». Claude Code découpe le texte tapé en mots et les distribue dans l'ordre
  aux arguments déclarés (`serveur/invites.js` : `repere` requis, `demande` requise, `style`
  optionnel). Le premier mot « repère » est devenu l'id → refus voulu par l'arbitrage § 2.8.3 du
  dossier de gate. La commande correcte : **`/encre:dessiner 2 une maison simple au trait`**.
- **« detail withheld on this connection »** : Claude Code masque le texte des erreurs d'outils MCP
  quand la session est suivie par une connexion distante. Le refus est bien formulé côté serveur
  mais invisible dans le terminal → à noter au gate, geste D.4.2.
- **« The model's tool call could not be parsed (retry also failed) »** : erreur côté Claude Code
  (appel d'outil mal formé par le modèle, deux fois), pas côté serveur `encre`. Survenue une fois,
  en répondant à la question de Reda ; non reproduite.
- **Demande de Reda (à consigner comme évolution)** : pouvoir écrire l'invite en langage naturel,
  par ex. « dessine-moi une maison simple au trait au repère 2 » ou « dessine dans le repère 2 une
  maison simple au trait », sans devoir mettre le nombre en premier. Pistes : (a) accepter
  `repere` sous la forme « repère 2 » / « 2 » / nom de repère (résolution par `reperes.lister`) et
  laisser la demande absorber le reste ; (b) une invite à un seul argument texte où le serveur
  extrait l'id du repère lui-même (regex `rep[èe]re\s*(\d+)`), avec refus clair si aucun id ;
  (c) documenter dans la description de l'invite l'ordre « nombre d'abord ». Décision à prendre
  par Reda après le gate ; en attendant, l'ordre positionnel s'applique.

## 12. `/encre:dessiner 2 une maison simple au trait` — échec n°3, deux causes (13:27)

Journal du serveur (`mcp-logs-encre/2026-09-05T22-39-47-515Z.jsonl`) :

1. **Découpage des arguments** : la réponse du serveur porte `description: "Dessiner « une » au
   repère 2"` et `Style demandé : le preset « maison »`. Claude Code a distribué les mots un par
   argument déclaré : `repere` = « 2 », `demande` = « une », `style` = « maison », et a **jeté
   « simple au trait »**. Le dernier argument n'absorbe pas le reste de la ligne. La demande doit
   donc être entre guillemets : `/encre:dessiner 2 "une maison simple au trait"` (à vérifier au
   prochain essai ; si les guillemets ne passent pas, l'invite doit être réduite à deux arguments
   ou à un seul texte — voir § 11, souhait de Reda).
2. **Capture du cadre expirée puis requête expirée** : l'invite joint la capture du repère par
   `vision.capturer` ; l'onglet n'a pas répondu en 60 s (Reda au terminal), le serveur a construit
   la réponse avec « Image jointe : NON », mais Claude Code avait déjà abandonné la requête
   `prompts/get` (`Error running command 'dessiner': Request timed out`), puis a **coupé la
   connexion stdio** (« STDIO connection dropped after 53269s uptime ») ; la réponse tardive est
   arrivée comme « response for an unknown message ID ». Conséquence : le délai de `prompts/get`
   côté Claude Code est plus court que le budget de 60 s de la capture. L'invite doit borner sa
   capture bien en dessous (p. ex. 10 s) ou l'omettre quand l'onglet est masqué.

## 13. `/encre:dessiner 2 "une maison simple au trait"` — SUCCÈS du geste, découpage toujours faux (13:35)

- L'invite est passée (onglet au premier plan) : capture du repère 2 jointe, grille de 100 annotée.
- **Les guillemets ne protègent pas** : la demande reçue est `"une` (guillemet compris) et le style
  `maison`. Claude Code découpe sur les espaces sans tenir compte des guillemets, et jette le reste.
  Conclusion ferme : l'invite doit passer à **un seul argument texte** (le serveur en extrait l'id
  du repère), ou au minimum deux (`repere`, puis un `demande` documenté comme « un seul mot ou
  tiret »). Le style « maison » n'existe pas dans le kit ; ignoré, brosse explicite utilisée.
- Geste joué selon la marche de l'invite : `brouillon.ouvrir` (« Maison », calque 7 au-dessus du
  6, lot ouvert) → `dessin.chemins` cadre repère 2, 8 chemins pen `#1a1a1a` (murs 300-700 ×
  250-450, toit 260/250 → 500/90 → 740/250, porte 460-540, poignée, fenêtre 340-420 × 290-350 à
  croisillons, cheminée 620-660 posée sur le versant), objet « maison », ids 362-369 →
  `vision.capturer` 800 px : maison correcte sur le fond orange/rouge/vert → `brouillon.valider`
  (`fusionne: true, operations: 11, calqueCible: 6`). Un seul annuler pour toute la maison.
- Remarque : `brouillon.ouvrir`, `dessin.chemins` et `brouillon.valider` ont rendu le même
  `opId: 332` — à vérifier si c'est voulu (lot = une seule opération) ou un compteur figé pendant
  le lot.

## 14. Ressource `@encre://document` — onglet détaché (13:36)

- Reda a tapé `@encre://document`. `ListMcpResourcesTool` : **7 ressources** (document, calques,
  reperes, objets, style, capture/vue en image/png, api en text/markdown).
- `ReadMcpResourceTool encre://document` → refus propre : « La ressource encre://document existe,
  mais aucun onglet Encre Infinie n'est connecté pour la lire. Ouvre le lien d'appairage… ».
  `encre_pont_etat` confirme « Aucun onglet connecté », `encre_pont_lien` rend le MÊME jeton
  (d50c0794…) : le serveur n'a pas redémarré, c'est l'onglet qui s'est détaché entre 13:31
  (validation de la maison, appairé) et 13:36.
- Le journal `mcp-logs-encre` de Claude Code ne trace que les appels d'outils ; la raison de la
  fermeture du socket (code, initiative) n'y figure pas. Constat de gate : il manque une trace
  « onglet parti, code de fermeture, heure » consultable après coup (le miroir des codes de
  fermeture existe côté serveur, § 10 de serveur/README.md, mais n'est pas conservé ici).
- Suite : Reda rouvre/recharge le lien, relecture de la ressource.
- Reda, 13:38 : « c'est normal je teste » — le détachement de l'onglet était VOLONTAIRE (test du
  refus de lecture sans onglet). Le refus observé est donc le comportement attendu : OK.

## 15. Ressource `@encre://api` — lue SANS onglet (13:41)

- `ReadMcpResourceTool encre://api` répond en text/markdown (~1 300 lignes de contenu, 10 §) alors
  qu'aucun onglet n'est appairé : la documentation est servie par le serveur lui-même, pas par
  l'onglet. Bon contraste avec § 14 (`encre://document` refuse sans onglet, en le disant).
- Contenu vérifié cohérent avec ce qui a été observé dans la session : profils de pression nommés
  (§ dessin), « un M en milieu de chaîne coupe : un d rend autant de traits que de sous-chemins »
  (explique les 2 ids des croix), `perf.mesurer` hors file (§ 5), plafond 64 chemins/appel (§ 8),
  « une capture coûte 4-5 frames et refuse en budget tant que la cuisson n'a pas convergé » (§ 10).
- Le doc ne dit RIEN du cas « onglet masqué ⇒ silence 60 s » (constat 1 du § 8 de ce journal) :
  à ajouter aux « surprises connues » du § 10 de `docs/api.md` quand la tranche post-gate sera
  tranchée, ou mieux, à corriger par un refus immédiat.

## 16. `/encre:dessiner 2 "un ballon de football"` sans onglet (13:44)

- Onglet toujours détaché (test volontaire de Reda, § 14). L'invite est rendue quand même, avec
  la ligne « Image jointe : NON — aucun onglet Encre Infinie n'est connecté — appelle l'outil
  encre_pont_lien, ouvre le lien qu'il rend, puis relance cette invite. N'attends aucune capture
  … et ne décris pas ce que tu n'as pas vu ». Comportement attendu : OK, le modèle sait quoi faire.
- Découpage identique à § 13 : demande `"un`, style `ballon` (preset inexistant).
- Je n'ai PAS ouvert Chrome ; lien rendu à Reda. Ballon à dessiner dès réappairage.

## 17. Maison « dessin animé » d'après une image jointe, sur la vue courante (13:50)

- Reda a joint une image (maison cartoon au trait : toit épais, cheminée à gauche, lucarne en arche,
  deux fenêtres, porte cintrée à fente sombre, buissons, herbe, fleurs, nuages) et demandé « crée
  une maison comme celle-ci sur la vue actuelle du canevas ». Onglet réappairé entre-temps (même
  jeton) : `encre_pont_etat` → connecté.
- Geste : `brouillon.ouvrir` « Maison dessin animé » (calque 7 sur 6, **opId 1** — le compteur
  d'opId est reparti de 1 après le réappairage, cf. § 13 opId 332) → `dessin.chemins` cadre vue,
  28 chemins → **40 ids** (370-409, plusieurs `d` multi-sous-chemins), boîte 196/59 608×416,
  objet « maison-cartoon » → `vision.vue` 1000 px : rendu conforme au modèle, sur le fond
  vert/rouge/violet de la vue → `brouillon.valider`.
- Observation : sur un fond de surligneurs saturés, le trait noir reste lisible ; la fente sombre
  de la porte au marqueur 14 rend bien un aplat.
- **Reda, 13:53 : « le niveau de dessin n'est pas fou ? c'est normal ? »** Réponse : oui, plafond
  actuel = schéma propre mais raide (droites/arcs parfaits, stylo à taille fixe, un seul jet sans
  correction). Leviers non exploités : brosses texturées (crayon, fusain), profils de pression,
  opacité, 2-3 passes capture→correction. Proposé : refaire en trois passes pour comparer.
  Constat de gate : la qualité dépend du nombre d'itérations et de la matière, pas de la façade.

## 18. La même maison en TROIS PASSES, à droite de la première (14:00-14:10)

- Reda : « la version en 3 passes ». Cadre = `boite` monde de la taille exacte de la vue, décalée
  d'une largeur à droite (x 43194,392, y 13731,087, w 52,4358, h 26,3249, nd 0), pour comparer
  côte à côte. Brouillon « Maison 3 passes » (calque 8 sur 6, opId 2).
- **Passe 1 — structure** (20 chemins → 20 ids 450-469) : lignes « tremblées » générées par script
  (segments Q avec jitter ±2,5 u), brosse `crayon` `#2a2420`, toit en deux traits superposés
  (taille 8 `fin>plein>fin` + taille 5 `plein>fin`), murs/cheminée/lucarne/porte/buissons/sol/nuages.
  Capture : structure juste, trait vivant, épaisseur qui varie.
- **Passe 2 — textures** (19 chemins → 84 ids 470-553) : hachures des deux versants, briques de la
  cheminée, croisillons, planches de la porte (opacité 0,7), fente au marqueur 14, poignée, ombres
  sous appui et fenêtres (opacité 0,6), pointillés des nuages (pression 0,9), tirets des murs
  (opacité 0,55), herbe `plein>fin`, fleurs à double corolle, cœur, feuilles des buissons.
  Capture : tout lisible, l'ensemble a le grain du modèle.
- **Passe 3 — finitions** (12 chemins → 31 ids 554-584) : ombre sous le débord du toit, retombées
  du toit renforcées, doublage des arches (porte, lucarne), ombre du mur gauche (opacité 0,45),
  cailloux et ombre au sol, grain des buissons, arête du faîte. Capture : OK →
  `brouillon.valider` (`operations: 140`, un seul annuler).
- Total : 51 chemins, 135 traits, 3 captures, 3 corrections d'après capture. `camera.cadrer` sur
  une boîte double (les deux maisons) pour la comparaison.
- Constats : (1) l'écart de qualité entre 1 jet (§ 17) et 3 passes est net — le levier est bien
  l'itération + la matière, pas la façade ; (2) génération des chemins par script Node au
  scratchpad = bonne pratique (jitter reproductible, aucune coordonnée calculée de tête) ;
  (3) le crayon rend plus clair que le stylo : `#2a2420` sur fond saturé reste lisible ;
  (4) un `d` multi-sous-chemins explose en autant d'ids (19 chemins → 84 ids), à garder en tête
  pour le plafond de 2 048 membres par objet.
- **Reda, 14:12 : « c'est déjà mieux mais c'est pas foufou, il faudrait créer un skill
  éventuellement ? »** Réponse : oui — proposé (1) un skill Claude Code « dessiner-encre » :
  marche en 3 passes, script de génération de chemins (jitter + bibliothèque de motifs :
  hachures, briques, pointillés, herbe, feuillage, nuages, tuiles), vocabulaire brosses/pression,
  proportions de référence, capture avant validation, onglet au premier plan ; (2) le prompt du
  canevas (`style.promptDefinir`, rangé dans le document) + un kit de presets (`style.definir`)
  pour le style propre à chaque dessin. Limite dite : le skill régularise la méthode, il ne
  change pas le plafond « géométrie imaginée en coordonnées ». À faire après les 2 tests
  restants, en passant par le brainstorming ; mesure = rejouer la même maison.

## 19. Lecture pour la prochaine session — quoi est quoi, et quoi en faire

**Précision de Reda (14:15)** : les § 17-18 (maison d'après image, version en 3 passes) et la
question du skill n'étaient PAS des tests du pupitre : c'est Reda qui voulait approfondir la
qualité de dessin. Il demande de consigner quand même « pour que Claude, avec le pupitre et ces
consignes, puisse adapter, créer de nouveaux tests ou des choses à améliorer ».

### 19.1 Classement des sections
| Sections | Nature |
|---|---|
| 1-2, 3-6, 7 (spirale, mesure), 11-13, 14-16 | tests du pupitre / du gate joués en direct (verdicts de Reda dans le pupitre) |
| 17, 18, remarque « pas foufou », proposition de skill | **explorations libres** de Reda sur la qualité de dessin, hors pupitre |

### 19.2 Nouveaux tests à proposer au pupitre (onglet « Mes ajouts » ou gestes neufs)
1. **Onglet masqué** : envoyer une commande de dessin/capture avec l'onglet en arrière-plan.
   Attendu à définir : refus immédiat nommé, pas 60 s de silence (§ 6, 7, 12).
2. **Invite `dessiner` en langage naturel** : « dessine-moi une maison au repère 2 » doit marcher
   sans ordre positionnel ni guillemets (§ 11-13). Attendu : un seul argument texte.
3. **Invite sans onglet** : vérifier le message « Image jointe : NON… relance » (§ 16) — déjà OK.
4. **Capture de l'invite bornée** : l'invite ne doit pas pouvoir dépasser le délai `prompts/get`
   de Claude Code (§ 12 : connexion stdio coupée).
5. **Compteur `opId`** : repart de 1 à chaque réappairage (§ 17) — voulu ou non ? À trancher.
6. **Trace de fermeture du socket** consultable après coup (§ 14).
7. **`perf.mesurer` pendant un dessin** : jouable seulement avec un dessin qui dure (rythme
   `vivant`) ou la main de Reda pendant la fenêtre (§ 7) — à écrire comme geste avec cette
   consigne, sinon il rend toujours 0 commande drainée.
8. **Style `maison`/`ballon` inexistant passé par l'invite** : l'invite le mentionne comme preset
   sans le vérifier — devrait-elle refuser ou ignorer en le disant ? (§ 13, 16)

### 19.3 Améliorations à proposer (hors gate, après le gate)
- Skill Claude Code « dessiner-encre » + script de motifs (voir § 18 remarque) ; mesure = rejouer
  la maison de § 17-18 et comparer.
- Kit de presets par canevas (`style.definir`) + prompt du canevas (`style.promptDefinir`) pour
  fixer la matière une fois par document.
- Ajouter « onglet masqué » aux surprises connues de `docs/api.md` § 10 tant que le refus
  immédiat n'est pas codé (§ 15).

### 19.4 Comment verser ça dans le pupitre
Suivre `docs/pupitre-encre-README.md` : lire d'abord les réponses de Reda (`read_db` sur
`gate-gestes`, `gate-arbitrages`, `suite`, `ajouts`), puis créer les nouveaux gestes/ajouts dans
les données et republier ; ne jamais lui demander de recopier ce qu'il a déjà saisi.

## 20. Test pupitre « pose cinquante chemins sur le canevas » (14:20)

- Reda précise qu'il lui reste 5 tests du pupitre ; celui-ci est le premier. Générés par script
  (graine 5050), 50 chemins L/Q/C, 8 brosses, 8 couleurs, un SEUL appel `dessin.chemins`
  (plafond 64), cadre vue, objet « cinquante ».
- Reda a d'abord interrompu l'appel pour vérifier que la pose passait bien par le MCP (le script
  Node ne génère que les coordonnées) — confirmé, relance.
- Relance → refus : « L'outil dessin_chemins existe, mais aucun onglet Encre Infinie n'est
  connecté pour l'exécuter… ». Onglet détaché entre § 18 (14:10, cadrage caméra OK) et 14:20 ;
  jeton inchangé. Le refus est immédiat et clair (bon), contrairement au cas « onglet masqué ».
- Suite : réappairage par Reda, même appel renvoyé.
- 14:25 — Reda : « le serveur est relancé, quel est le jeton ». Le serveur MCP `encre` est
  DÉCONNECTÉ de la session Claude Code (48 outils retirés, aucun `serveur/mcp.js` en vie).
  Jeton lu dans `.encre-mcp.json` (droits 600) : inchangé (d50c0794…), port 7331 — le jeton est
  persistant, un serveur relancé le relit. `.encre-mcp-schemas.json` (56 Ko) existe maintenant :
  la prochaine session verra les 48 outils avant tout appairage (§ 1 corrigé).
  Reconnexion nécessaire côté Claude Code (`/mcp`) avant de renvoyer les 50 chemins.
- 14:28 — Reda a lu le jeton par `node -p "require('./.encre-mcp.json').jeton"` puis a demandé
  `rm .encre-mcp.json` (fait) : test de la ROTATION du jeton. Attendu au prochain lancement du
  serveur : fichier recréé (droits 600), jeton neuf, ancien lien refusé, réappairage obligatoire.
- 14:32 — `/mcp` → « Reconnected to encre ». Rotation VÉRIFIÉE : `.encre-mcp.json` recréé
  (droits 600, 66 octets), jeton neuf 7ca34c5a…, port 7331 inchangé ; les 48 outils sont
  revenus dans la session AVANT tout appairage grâce au cache `.encre-mcp-schemas.json` (§ 1
  n'est plus vrai après un premier appairage). Ancien lien d50c0794… désormais invalide.
- 14:35 — Reda transmet son terminal (« pour info ») : `pkill -f "serveur/mcp.js"` →
  `npm --prefix serveur install` (à jour, 99 paquets, 0 vulnérabilité) → jeton absent tant que le
  serveur n'est pas relancé → après `/mcp` : jeton `7ca34c5a…` présent → `.encre-mcp-schemas.json`
  réécrit à 16:10 (56 432 octets) → **`grep -c <jeton> .encre-mcp-schemas.json` = 0 : le cache de
  schémas ne contient PAS le jeton** (vérification de non-fuite, OK) → `git status` : journal +
  pupitre-captures.js non suivis, 2 fichiers du pupitre modifiés.
  (Horodatages du fichier en 16:xx alors que la session est en 14:xx : horloge/fuseau du système,
  sans incidence.)
- 14:40 — Reda : « tu as créé des traits avec dégradé, tu as fait ça comment ? » (§ 18).
  Réponse : pas un dégradé de couleur mais le champ `pression` par chemin — profil nommé
  (`fin>plein>fin`, `plein>fin`, `fin>plein`), nombre constant (0,9 pour les pointillés), ou
  liste `[[t, p], …]` — plus brosse `crayon` (grain, plus clair) et `opacite` par chemin
  (0,45 / 0,55 / 0,7). `taille` = maximum à pression pleine. Même pipeline que le stylet.
  À reprendre dans le futur skill « dessiner-encre » comme vocabulaire de matière.

## 21. État au /clear (session close par Reda)

- **Test pupitre « cinquante chemins » (§ 20) NON JOUÉ** : 50 chemins générés (graine 5050,
  script dans le journal § 20), onglet réappairé sur le jeton neuf, Reda a interrompu avant l'envoi.
  À rejouer en un seul appel `dessin.chemins` cadre vue, objet « cinquante », onglet au premier plan.
- **Il reste 5 tests du pupitre** selon Reda (celui-ci compris).
- Reda a attaché à la session l'artifact **b04e3d0a** « Pupitre de gate » (celui de la campagne de
  finalisation, 73 tests) — PAS le pupitre du gate IA (00271356). Les deux existent ; vérifier
  lequel il joue avant de lire la base.
- Journal non committé, à committer avec les 5 tests (décision Reda § 10 de la conversation :
  « on les fait et on commit »).
