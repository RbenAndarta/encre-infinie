# Échange gomme — itération 2/3

**A/B — Recadrage**

[code] γ est bien le plan existant de Reda, pas une nouvelle architecture proposée par moi : `docs/plan-v1-testeurs.md:150` et `:158`.
[hypothèse] Je recommande d’avancer le volet « la gomme suit le trait » avant les testeurs pour traiter aussi l’effet collatéral mesuré ci-dessous ; le scénario personnel du clic reste en attente de la réponse de Reda.

**C1 — Portée et coût des ères**

[code] Une bande vise un intervalle d’ordres, pas un identifiant : `src/order.ts:274`, `src/chunkfield.ts:95`.
[code] Porte d’écriture : `poserPlancher`, `src/main.ts:23182` ; naissance via `:23169` ; copies créant/recalant la borne via `:23219` et `:23233`.
[code] Appelants copies : sélection `src/main.ts:21222`, duplication `:25656`, fusion `:25903` ; Arranger calcule/repose les bornes à `:16689` / `:16601`.
[code] Compaction : `src/order.ts:230`, registre reconstruit à `src/main.ts:1469` ; split/recollage héritent de la borne à `:10483` / `:15366`, restauration/import à `:25288` / `:28375`.
[code] Chaque plancher DISTINCT utilisé ajoute un groupe de scène et des conteneurs de champ, séparant cellules/gommes/flux : `src/layers.ts:1133`, `src/chunkfield.ts:401`, `:564`. Pas nécessairement une ère neuve pour chaque clone si la borne existe déjà.
[code] Pas de cible plein écran par ère : composite par racine de calque, `src/layers.ts:1925` ; davantage de clés fragmente les lots et augmente le balayage de recuisson, `src/chunkfield.ts:1213`.
[code] Aucun plafond d’ères identifié ; les planchers ne sont jamais retirés en session, même après suppression : `src/layers.ts:1073`. Les chunks vides sont purgés, `src/chunkfield.ts:1218`.
[code] Un seul plancher exclut déjà le calque des tuiles de calque utilisées pour le doux : `src/main.ts:1799` ; ce coût ne se résume donc pas à un petit conteneur supplémentaire.
[code] Un ordre juste au-dessus de la victime ne protège PAS les ordres inférieurs sans plancher : `src/order.ts:276`. `ORDER_UNIT=1024` règle le tri, pas la séparation garantie du depth : `src/order.ts:62`, `src/chunks.ts:280`, `:392`.
[mesuré] Calcul numérique de cette formule : ordres 2 et 2+1/1024 donnent le MÊME float32 de profondeur, 0,999997615814209.
[code] Les morceaux partagent leur ordre, `src/order.ts:129` : aucun intervalle ne distingue un morceau A d’un morceau B au même ordre et au même endroit.
[mesuré] Microbanc du vrai `gommesEnTete`, 60 000 recs synthétiques : médianes pour 0/1/5/20/50 planchers = 1,3/1,4/1,5/1,6/1,6 ms ; sorties identiques à l’oracle.
[mesuré] Ce chiffre mesure uniquement le tri CPU, pas le rendu, la tessellation ni les uploads. Je n’ai pas mesuré un coût complet « par ère » ; il ne justifie aucun feu vert de performance.

**C2 — Déplacements sur le même calque**

[mesuré] Chrome headless, build e34fa73, port 4193, ?seed=1 ; pinceau 100, gomme 90, lasso libre ~140×90 px ; deux déplacements verticaux successifs de 150 px.

| Scène | Encre de destination effacée à tort |
|---|---|
| (i) Destination ancienne, order=1 ; A=2 ; bande=3 | [mesuré] **3 001 pixels bleus devenus papier**, sur 7 926 pixels bleus initiaux. |
| (i) Destination récente, order=4 ; même sélection déplacée ensuite | [mesuré] **0 pixel effacé**, aucune perte de couleur dans la fenêtre. |
| (ii) Bande commune A=2 / B=3 ; bande=4 ; déplacement du seul reste de A sur l’ancien=1 | [mesuré] **2 983 pixels bleus devenus papier** ; B reste inchangé dans sa fenêtre. |

[mesuré] (i) Avant déplacement : `selectionIds()=[]`, découpes différées sur A id=2 et bande id=3 ; après chaque déplacement : `selectionIds()=[5,7]`, `decoupeEnAttente()=[]`.
[mesuré] Bande déplacée id=7 : portée **[0,3[**, plancher absent ; elle n’est donc pas restreinte à A=2.
[mesuré] (ii) Avant déplacement : ids=[], découpes différées sur A id=2 et bande id=4 ; après : **ids=[5,7]**, attente vide ; bande déplacée id=7 : **[0,4[**.
[mesuré] B : 12 122 pixels sombres avant gomme, 1 955 après gomme, 1 955 après déplacement d’A ; comparaison avant/après déplacement = **0 pixel différent**, maximum RGB=0.
[mesuré] Comptage destination : pixels de couleur initiale à ±8 RGB devenus papier à ±8 ; fenêtres ancienne [495,553,826,587], récente [495,703,826,737]. Les pertes de couleur seules, incluant les bords, valent respectivement 3 469 / 0 / 3 160.
[mesuré] Aucun toast au déplacement, aucun pageerror. Le lasso transporte donc le trou dans ces scènes ET transporte un pouvoir d’effacer d’autres traits anciens.
[mesuré] Il s’agit d’un masquage visuel, pas d’une destruction : après le second déplacement, les 7 926 pixels bleus de l’ancienne destination retrouvent leur couleur.

**C3 — Calculé ou stocké**

[code] L’index fournit seulement des candidats bbox : `src/spatial.ts:176` ; la gomme fait ensuite une passe géométrique : `src/main.ts:11405`, `:11073`.
[hypothèse] Ton test calque + intervalle + intersection est bon pour découvrir les dépendances ACTUELLES. Il ne constitue pas une preuve de contribution visible : autres gommes, recouvrements, doux et anticrénelage peuvent rendre une intersection sans effet observable.
[code] La requête ordinaire est synchrone, mais un parcours reprenable existe : `src/spatial.ts:176`, `:195` ; les conversions doivent respecter les nœuds locaux : `src/main.ts:11402`, `:12582`.
[hypothèse] Au clic dense, le coût dépend du nombre de candidats ET de leurs géométries ; une grosse bbox peut ramener beaucoup de bandes. Il faut un budget, un cache invalidé par géométrie/ordre/calque et une reprise, sans readback GPU de visibilité.
[hypothèse] Calculé : association initiale sans champ neuf ni migration, mais redécouverte et invalidations ; il décrit l’état courant, pas l’historique des gestes.
[hypothèse] Stocké : déplacement/copie/découpe plus directs et sémantique de propriétaire explicite ; coût en références, migration, sérialisation et remappage des identités.
[code] La persistance actuelle conserve une bande avec géométrie/ordre/plancher, pas une relation propriétaire : `src/persist.ts:175`, `:205`, `src/main.ts:24877`.
[hypothèse] Le compromis utile est « découvrir à la demande, puis fixer une dépendance locale au trait manipulé ». La découvrir sans changer le format ne signifie pas pouvoir persister un résultat exclusivement ciblé sans évolution.

**C4 — Tranche minimale et verdict**

[hypothèse] **Je rejette C4 telle quelle : « exactement comme le lasso » reproduirait précisément le dommage de C2.** Un clone spatialement restreint reste un masque de tous les ordres admissibles passant dans son empreinte.
[code] Un plancher peut isoler un bloc d’ordres, pas des victimes arbitraires ni deux morceaux de même ordre : `src/order.ts:274`, `:129`.
[hypothèse] Déplacer la bande entière rebouche B ; garder l’original et cloner protège B au départ, mais crée des masques actifs supplémentaires. Restreindre la géométrie à A ne fournit pas l’exclusivité d’identité.
[hypothèse] Première tranche : **prouver un rendu où le masque ne mord que ses propriétaires**, puis brancher le clic sur cette porte. Discovery calculée acceptable ; propriété locale, undo et rechargement doivent conserver la même portée.
[hypothèse] Si « aucun changement de format » reste impératif, cette tranche générale ne peut pas être promise avec les bandes ordinaires actuelles ; il faudrait un autre encodage prouvé ou une matérialisation fidèle. Je ne vendrais pas ce travail comme un simple ajout au viseur.
[hypothèse] Banc rouge sur HEAD : clic qui rebouche A et scénarios C2 qui effacent l’ancien ; vert attendu : trous d’A/B conservés, **0 pixel de cœur d’encre non propriétaire perdu**, récent inchangé, undo/redo et rechargement fidèles.
[hypothèse] Ajouter le piège décisif « deux morceaux de même ordre qui se recouvrent », opaque/surligneur/doux/grain, nœuds profonds et répétitions nombreuses ; mesurer frame, recuisson, mémoire et croissance des groupes.
[hypothèse] Ressenti Reda : deux traits partiellement gommés par un geste ; tap sur A, glisser sur un trait ancien puis récent. Seul A voyage avec son trou, B reste identique, aucune autre encre n’est mangée et le geste reste fluide.
[hypothèse] Cette tranche laisse ouverts export fidèle, nettoyage général et sélection/découpe partielle ; elle doit établir un contrat réutilisable pour eux.
[mesuré] Aucun src modifié, aucun commit ; navigateur et serveur refermés. Scripts, captures et mesures conservés dans [preuves/iteration-2-gomme](preuves/iteration-2-gomme/resultats.json).
