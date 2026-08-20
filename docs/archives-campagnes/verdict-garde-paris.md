BLOQUANT: oui

# Garde adverse — `paris-fix.patch` sur `79be8ec`

Worktree jetable `scratchpad/wt-paris`, `npm run build` VERT, serveur Vite sur
**5217** (fermé en partant). Tout ce qui suit est mesuré sur CE build.

## Ce que je confirme (rejoué, chiffre pour chiffre)

| mesure du rapport | rejouée |
|---|---|
| `banc:paume` 14 OK · 0 KO · 3 CP tombées | **identique** |
| sabotage nav (code d'avant) 12 OK · 2 KO (A et F) | **identique** |
| `banc:ecriture-refusee` 14 OK · 0 KO · 2 CP tombées | **identique** |
| sabotage persist 7 OK · 7 KO · 2 CP « BANC COMPLAISANT » | **identique** |
| avant correctif : 65 en mémoire → **45** sur le disque | **identique** |
| 2b : 240 traits continus → 0 tx pendant, 1 tx de **241** puts, méd. 16,7 / max **18,7** ms, 0 frame > 33 ms | **identique** (et identique aussi sous sabotage : le filet ne déplace pas la frame) |
| `banc-gestes-interrompus` 23 OK · 0 KO · 3 CP | **identique** |
| `git apply --check` vert sur l'arbre réel | **vrai** (vérifié, arbre non modifié) |

**Chemin pointeur→pixel : RAS.** `tapPossible` est un booléen ; le seul appel de
`porteurDuGeste()` est sous `e.pointerType === 'touch'` **et** `touches.size === 2`
au `pointerdown` — donc jamais dans un `pointermove`, jamais pour un tracé
stylet/souris ordinaire. La closure `() => gesturePointer` est allouée une fois à
`installNavigation`. Côté `persist`, le `Lot` (13 champs + un `push` par trait sale)
est construit dans `flush()`, c'est-à-dire sur le débounce 800 ms : hors ticker,
et la mesure 2b le confirme au chiffre près.

---

## BLOQUANT n°1 — le bandeau AFFIRME une chose que le banc mesure FAUSSE

`src/main.ts:3491` (texte) appelé depuis `src/main.ts:13109` (nouveau site).

Ce que Reda lit, capturé par le banc de l'auteur lui-même :

> « Enregistrement suspendu — ton travail n'est plus sauvegardé (une écriture a
> été refusée par la base (error)). Exporte-le, puis recharge. »

Six lignes plus bas, **le même run** mesure : « AU RECHARGEMENT, le disque porte
TOUT ce que la mémoire portait — mémoire 65 (4f80fe99) → disque 65 (4f80fe99) ».
La phrase est donc fausse à l'instant où elle s'affiche, et elle reste affichée
pour la session.

Deux conséquences, pas une :

1. Elle envoie l'utilisateur exporter+recharger alors que le lot est déjà repris.
2. **Elle mange la cause suivante.** `suspendreSauvegarde` sort au premier motif
   (`src/main.ts:3475`, `if (sauvegardeSuspendue !== null) return`) — règle juste
   tant que les deux seuls appelants étaient FATALS (`persist.enabled = false`).
   Le nouvel appelant, lui, est **transitoire et récupérable** et n'éteint pas
   `persist.enabled` : un `abort` isolé de 10 h du matin masque définitivement le
   « la base du document ne s'ouvre plus » de 16 h, qui, lui, perd tout.

**Correction** : ne pas réutiliser le bandeau définitif pour un échec repris.
Soit un second niveau (toast persistant « une écriture a été refusée — reprise en
cours »), soit un texte propre au cas, soit — minimum — laisser la cause FATALE
écraser une cause transitoire déjà posée. Et le compromis doit être écrit **dans
le doc-comment de `suspendreSauvegarde` (`src/main.ts:3447-3468`)**, pas seulement
au site d'appel 9 600 lignes plus bas : ce doc-comment ne décrit aujourd'hui que
des pannes fatales, et c'est là qu'un futur lecteur atterrit. (Réponse à la
question 5 : non, le compromis n'est pas écrit là où on le trouvera.)

## BLOQUANT n°2 — la 8ᵉ variante : LA DEUXIÈME PAUME COÛTE ENCORE UN TRAIT

Banc adverse `bancs/banc-paume-variantes.mjs` (dans le worktree), cas **H**,
sonde d'état `scratchpad/sonde-H.mjs`. **De l'encre déjà posée est détruite.**

Scénario : stylet en train de tracer → la paume se pose et se relève (paume 1) →
la paume **se repose et se relève** (paume 2), le stylet toujours sur la vitre.

```
après 3 traits   ids [0,1,2,3]
après paume 1    ids [0,1,2,3]      ← le correctif tient
après paume 2    ids [0,1,2]        ← le trait 3 est ANNULÉ
```

Sonde au 2ᵉ contact de chaque paume :

```
paume 1 : {actif:true, porteur:2,  doigts:[3,4], possible:false}   ← porteur = le STYLET
paume 2 : {actif:true, porteur:5,  doigts:[5,6], possible:true}    ← porteur = SON PROPRE doigt
```

La cause est exactement le mécanisme que le correctif exploite, retourné : après
paume 1, `abandonGeste()` a mis `gesturePointer` à −1 et le stylet, **toujours
posé**, ne possède plus rien. Le premier doigt de paume 2 démarre donc un tracé,
devient le porteur, appartient à `touches` — et `tapPossible` se ré-arme. Le
discriminant « le geste abandonné est-il de cette main ? » ne peut pas voir un
stylet qui est sur la vitre mais ne dessine plus.

Ce n'est **pas une régression** (avant le patch, la paume 1 tombait déjà : le
patch reste strictement meilleur que `79be8ec`). C'est le fait que la prose
annonce une fermeture qui n'a pas eu lieu : `src/nav.ts:231` « **LE DÉFAUT
QU'ELLE FERME** », rapport §« la paume qui coûtait deux traits », et un banc de
7 variantes toutes vertes. Un lecteur futur conclura que la paume ne détruit
plus rien. Elle détruit encore, au deuxième appui.

**Correction** : le discriminant doit être « un pointeur NON tactile est-il posé
sur la surface ? » et non « qui possède le geste ». Un `styletPose` dans
`main.ts` (armé au `pointerdown` d'un `pen`/`mouse`, désarmé au `pointerup`/
`pointercancel`/`blur` — leçon n°49) exposé comme second crochet : au 2ᵉ contact,
`if (styletPose()) tapPossible = false`. Le cas D (tap 2 doigts seul) reste vrai,
puisqu'aucun stylet n'y est posé. À défaut de correctif, la clause de fermeture
doit disparaître de `nav.ts` et le cas H entrer dans `banc-paume.mjs` comme cas
ÉPINGLÉ.

---

## Ce que j'ai attaqué et qui a TENU (mesuré)

`bancs/banc-paume-variantes.mjs`, 7 OK · 2 KO · 1 contre-preuve tombée :

- **I** — paume pendant un **lasso** stylet en cours : rien ne disparaît.
- **J** — paume pendant le **déplacement d'une sélection** (3 traits sélectionnés,
  déplacement en cours) : rien ne disparaît.
- **K** — **torsion pure à deux doigts** (centroïde et écart constants au pixel)
  finissant en tap : n'annule pas.
- **L** — paume pendant un tracé **souris** : rien ne disparaît (`porteurDuGeste`
  rend bien le pointeur souris ; `main.ts` le renseigne pour les six drapeaux).
- **M** — paume pendant un **gommage** stylet : n'annule rien en plus.
- **N** — paume DÉJÀ posée puis tick au stylet : rien de détruit (le tick n'est
  simplement pas tracé — `capturesPointer` refuse dès `touches.size >= 2`).

**Question 3 (`porteurDuGeste`)** : rend `gesturePointer`, donc l'id du stylet ou
de la souris pendant leur geste, et **−1** au repos (`touches.has(-1)` est faux →
le tap meurt, comme annoncé). Un id de stylet **ne peut pas** entrer dans
`touches` : `touches.set` est gardé par `e.pointerType === 'touch'`
(`src/nav.ts:695`), et deux pointeurs simultanés ont par spec des ids distincts.
La comparaison est saine.

**Question 4 (`persist`)** : le drapeau `repris` vit dans le `Lot`, et un `Lot`
neuf est construit à **chaque** `flush()` — un troisième refus après une reprise
réussie fonctionne donc (mesuré : le banc enchaîne 2 refus, 40/40 sur le disque,
empreinte identique ; le 3ᵉ suit la même structure). L'ordre des gestionnaires est
sain : `addEventListener` posé dans `flush()` précède le `tx.onabort` de
`flushNow()`, donc `reprendre()` re-marque **avant** que la bascule ne soit
autorisée à continuer. Banc 2b rejoué : intact.

---

## [PARQUÉ] — 5 constats, aucun ne détruit rien

1. **`persist.ts:238`** — quand `lot.base !== this.base`, `reprendre` sort AVANT le
   `console.warn` et le `onEchec`. Un refus qui arrive après une bascule de
   Galerie est donc de nouveau **totalement muet** : c'est la classe de défaut
   qu'on ferme, laissée ouverte sur une fenêtre étroite. Remonter l'avertissement
   au-dessus du garde de base (le re-marquage, lui, doit bien rester interdit).
2. **`persist.ts:249`** — `traitsEcrits` n'est pas décrémenté sur ce même chemin :
   le compteur sur-annonce d'un lot. Diagnostic seulement.
3. **`nav.ts:916`** — la sortie « fin de séquence » de `tapPossible` est à
   l'intérieur de `if (retire && touches.size === 0 && tapMax >= 2)`. Une séquence
   à **un seul doigt** laisse donc `tapPossible` à `true` en sortant. Sans
   conséquence mesurable (le posé suivant ré-arme, le `blur` désarme, et un doigt
   fantôme bloque de toute façon le dispatch), mais le commentaire des « quatre
   sorties » (`nav.ts:278-283`) annonce une sortie inconditionnelle qu'il n'a pas.
   Corriger la phrase ou sortir la ligne du `if`.
4. **`banc-paume.mjs`, cas C** — titre « la vue **PANE** », assertion
   `JSON.stringify(avant.pose) !== JSON.stringify(apres.pose)` : n'importe quel
   changement de pose passe, y compris un zoom parasite (n°109). Mesuré : x/y
   −98/−48,8. Assertion sur le signe et l'ordre de grandeur de `x`.
5. **`banc-ecriture-refusee.mjs`** — **0 cas** n'affirme qu'au repos, sans refus,
   le bandeau reste CACHÉ. Un build qui crierait au loup à chaque écriture
   passerait les 14 cas. Vu que ce bandeau est précisément le point de compromis
   (bloquant n°1), la polarité manque (n°117).

## Prose (n°116/118)

Toutes les phrases à chiffre du rapport et des commentaires ont été re-mesurées :
**exactes**, sauf les deux affirmations des bloquants ci-dessus. En particulier
« Trois sites éteignent `persist.enabled` » (`main.ts:3449`) reste **vrai** — le
nouvel appelant n'éteint rien —, mais c'est justement pourquoi le doc-comment
décrit maintenant un contrat qui n'est plus celui de tous ses appelants.
