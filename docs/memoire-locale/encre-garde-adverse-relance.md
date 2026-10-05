---
name: encre-garde-adverse-relance
description: Le sous-agent hot-path-guard finit son analyse mais ne transmet pas son verdict — il faut le relancer par message
metadata: 
  node_type: memory
  type: feedback
  originSessionId: 47d774f7-8314-4cd4-bfd7-300dd712cb75
  modified: 2026-08-23T10:41:47.297Z
---

Le sous-agent `hot-path-guard` **termine son analyse puis se met en veille
sans transmettre son verdict** (notification « idle / available », aucun
rapport). Il faut le relancer par un message direct demandant le verdict en
entier ; il répond alors complètement. Observé trois fois de suite le
2026-07-26.

**Why** : sans relance, on croit la garde muette ou plantée, et la tentation
est de committer sans elle — or `docs/protocole-modif.md` en fait une étape
BLOQUANTE, et ses trois passes de cette session ont trouvé 6, 5 et 1 défauts
réels que ni mes bancs ni le test manuel de Reda n'atteignaient.

**How to apply** : après la notification d'inactivité, envoyer « rends ton
verdict maintenant, en entier, termine par VERDICT : … ». Ne jamais conclure
« RAS » à sa place. Et lui donner les mesures déjà faites dans le brief, pour
qu'il cherche ce que le banc ne voit pas plutôt que de les redemander.

**Piège d'adressage (2026-07-27)** : une garde lancée dans une SESSION
PRÉCÉDENTE peut survivre et répondre bien plus tard. Deux gardes coexistaient
alors — `garde-cutter` (l'ancienne) et `garde-cutter-2` (celle du jour) — et
mes relances partaient toutes à l'ancienne, qui répondait sur le code
COMMITTÉ pendant que la nouvelle attendait en silence. Vérifier le nom exact
rendu au lancement avant de relancer, et se méfier d'un verdict qui répond à
des questions qu'on n'a pas posées : c'est le signe qu'il porte sur autre
chose. Bénéfice inattendu ici : l'ancienne a trouvé 4 défauts bloquants
ANTÉRIEURS au diff du jour (multi-touch, molette, collision de raccourci,
214–675 ms de gel) — une garde en retard reste utile, à condition de savoir ce
qu'elle a lu.

**AMENDEMENT (2026-08-23) — la relance ne marche PAS toujours, et il faut une
règle d'arrêt.** Un agent `extracteur-gate` a émis **trois** notifications
« idle / available » et n'a jamais rien transmis, malgré **deux** relances
explicites (dont une offrant « CONTEXTE PERDU » comme réponse recevable). La
règle ci-dessus reste vraie pour `hot-path-guard` sur un mandat court et chaud ;
elle ne l'est pas pour un agent lancé avant une compaction, qui peut avoir perdu
son contexte d'extraction sans savoir le dire.

**How to apply** : **UNE relance, pas deux.** Si la seconde notification arrive
vide, considérer le canal comme mort et **faire la vérification soi-même**.
Surtout : ne jamais BLOQUER un livrable sur un agent silencieux — écrire le
livrable, puis se servir de l'agent en contre-vérification, jamais en source.

**Ce qui a remplacé l'agent, et qui a mieux marché** : un `grep` des cases
`- [ ]` du document source, comparé à la liste des fiches produites. Verdict en
un appel (100 % couvert), et c'est ce balayage — pas une relecture, pas l'agent —
qui a fait remonter le seul vrai manque (un renvoi rendu *en prose* vers un
document de tests entier, `docs/tests-tablette.md`). **Sur un livrable de
couverture, l'oracle est mécanique : énumérer la source, pas la relire.**

Corollaire de méthode, payé cher : **une mesure qui valide les défauts VISÉS ne
dit rien des défauts VOISINS**. Deux fois de suite, le banc a déclaré une tranche
bonne et la garde a montré qu'elle cassait autre chose.
Voir [[encre-vague3-tranche-a]] et [[encre-campagne-zoom-infini]].
