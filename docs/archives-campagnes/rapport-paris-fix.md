# Correctifs des deux ROUGES — 2ᵉ itération, après la garde adverse

Worktree jetable sur `79be8ec`. `npm run build` **vert**, patch re-figé
(`paris-fix.patch`, 1 970 l., `git apply --check` vert sur l'arbre réel).

## Les deux bloquants

### BLOQUANT 2 — la 8ᵉ variante : `styletPose()`

La garde a raison sur toute la ligne, et sa correction est la bonne. Mon
discriminant lisait la **PROPRIÉTÉ** du geste ; il fallait la **PRÉSENCE** du
stylet. Après une première paume, `abandonGeste()` remet `gesturePointer` à −1 :
le stylet est toujours sur la vitre mais ne possède plus rien, le premier doigt
de la paume suivante devient légitimement porteur, et le drapeau se ré-armait.

Ajouté dans `main.ts` : `pointeursNonTactiles`, un `Set` (et pas un booléen —
deux pointeurs non tactiles peuvent se chevaucher), alimenté en **capture** sur
le posé (un stylet refusé est quand même posé) et vidé sur ses **trois** sorties
`pointerup` / `pointercancel` (sur `window`, comme le filet du porteur) et
`blur`. Hook `styletPose()`.

La garde de `nav.ts` a maintenant **deux termes, et aucun ne couvre l'autre** :
`styletPose()` (un stylet est là) **ou** `porteurDuGeste()` hors de `touches`
(le geste abandonné est orphelin ou d'un pointeur relâché).

La prose de `nav.ts` est corrigée : elle annonçait UNE fermeture et n'en tenait
que la moitié. Elle porte les deux défauts, chacun avec son cas (A et H).

### BLOQUANT 1 — le bandeau mentait, et il était définitif

Deux niveaux, avec une règle de préséance :

| niveau | appelant | message | sortie |
|---|---|---|---|
| **transitoire** | écriture refusée mais REPRISE | « une écriture a échoué — elle a été reprise, ton travail est là » | s'efface au retour du calme |
| **fatal** | `persist.enabled` éteint | « ton travail n'est plus sauvegardé » | aucune, par contrat |

**Le fatal écrase le transitoire, jamais l'inverse.** `persist` reçoit un
troisième paramètre `onReprise`, appelé sur le `complete` d'une transaction
**seulement si un échec avait été signalé** (sans ce garde, chaque écriture
ordinaire appellerait un rappel qui n'a rien à démentir).

Le compromis est écrit **dans le doc-comment du bandeau** (`main.ts`), là où on
atterrit — pas au site d'appel.

## Les 5 parqués

| | traitement |
|---|---|
| 1 · `console.warn` muet après bascule Galerie | remonté AU-DESSUS du garde de base ; le re-marquage, lui, reste interdit. **Corrigé par lecture, non mesuré** : `changerBaseDocument` fait `flushNow()` avant `close()`, ce qui ferme l'essentiel de la fenêtre — je n'ai pas su la rouvrir de façon déterministe. |
| 2 · `traitsEcrits` non décrémenté sur ce chemin | la correction du compteur est remontée AVANT tous les gardes |
| 3 · sortie « fin de séquence » conditionnelle | sortie du `if`, inconditionnelle comme le commentaire l'annonçait |
| 4 · cas C, assertion trop lâche | assertion sur le SENS et l'ORDRE DE GRANDEUR de Δx/Δy (−20 à −200 px) **et** zoom inchangé |
| 5 · polarité manquante au repos | cas « au REPOS, sans le moindre refus, le bandeau reste CACHÉ », joué en tête |

## Le banc adverse : ADOPTÉ

`bancs/banc-paume-variantes.mjs` entre au dépôt tel quel, avec son script.
**Une seule assertion touchée** : le cas N promettait « le tick SURVIT » ;
mesuré sur `79be8ec` AVANT tout correctif, `nés []` — le tick n'est pas tracé
quand deux doigts reposent. Ce n'est pas une régression, c'est le contrat de la
navigation à deux contacts, et une assertion qui promet le contraire ferait
accuser le prochain diff (n°109). N devient deux cas : « rien n'est DÉTRUIT » et
« le tick n'est PAS tracé — limite CONNUE, antérieure ». La limite produit est
réelle et appartient à la réjection de paume, qui n'existe nulle part.

## Tout rejoué

| banc | corrigé | sabotage = le code d'avant |
|---|---|---|
| `banc:paume` (A→H) | **16 OK · 0 KO · 3 CP tombées** | 13 OK · **3 KO** (A, H, F) |
| `banc:paume-variantes` (H→N) | **10 OK · 0 KO · 1 CP tombée** | 5 OK · **5 KO** (H, I, J, L, M) |
| `banc:ecriture-refusee` | **19 OK · 0 KO · 2 CP tombées** | 9 OK · **10 KO**, 2 CP « COMPLAISANT » |
| `banc:gestes-interrompus` | **23 OK · 0 KO · 3 CP** (non-régression) | — |

Le banc adverse joué contre le code VRAIMENT non patché épingle **cinq**
défauts, pas un : la paume détruisait aussi un trait pendant un lasso (I), un
déplacement de sélection (J), un tracé souris (L) et un gommage (M). La garde ne
l'avait pas vu parce qu'elle jouait contre mon premier patch, qui les fermait
déjà.

## Ce que je n'ai pas mesuré

Le parqué n°1 (avertissement après bascule de document) : corrigé au code, pas
exercé par un banc — je n'ai pas trouvé de façon déterministe d'ouvrir la
fenêtre, `flushNow()` la refermant avant `close()`.
