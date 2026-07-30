# Tests à faire SUR TABLETTE — groupés, à jouer en FIN DE PROJET

> Décision de Reda, 2026-07-27 : tout ce qui exige un écran tactile est
> ACCUMULÉ ici et joué en une seule session à la fin, au lieu de bloquer
> chaque tranche. Rien de ce qui est listé ici n'empêche de gater une tranche
> sur Mac (souris + Wacom) — mais rien ici n'est prouvé tant qu'on n'y est
> pas passé.
>
> Comment tester le jour venu : `npm run dev -- --host`, puis ouvrir
> l'adresse `http://192.168.x.x:5173` depuis la tablette, même Wi-Fi. Aucun
> environnement à créer, même code, même build.

## 1. Gestes à deux et trois doigts (vague 4 / 3E)

- **Tap 2 doigts = Annuler**, **tap 3 doigts = Rétablir**. Vérifier qu'ils
  sont bien IGNORÉS pendant un geste en cours (verrou de geste).
- **Pincement pour zoomer PENDANT un geste de sélection** : arbitrage
  pinch-zoom vs déplacement de sélection. Backlog 3E assumé, jamais tranché.

## 2. Multi-pointeur — le verrou de geste (tranche découpe différée, 2026-07-26)

Ces cas ont été corrigés et mesurés au banc synthétique, mais JAMAIS sous
deux vrais doigts. Ce sont les plus importants de la liste.

- **Glisser la sélection d'un doigt, taper « Annuler » de l'autre** → le
  geste doit survivre, le bouton être ignoré. (Sans le correctif, l'historique
  était dépilé en plein geste et le déplacement perdu.)
- **Idem avec les boutons de la barre de sélection** (copier, couper,
  retourner H/V, réinitialiser, supprimer) → tous doivent être ignorés
  pendant un geste.
- **Poser un second doigt pendant qu'un premier glisse la sélection** → le
  second ne doit ni piloter, ni terminer le geste, ni décaler la sélection
  après ⌘Z.
- **Tracer un lasso d'un doigt et poser l'autre** → le second ne doit pas
  allonger le tracé ni le terminer.

## 3. Point de ressenti à confirmer au doigt (garde, 2026-07-26)

- **Un geste seulement ARMÉ verrouille des contrôles** : un doigt POSÉ dans
  la boîte de sélection, sans bouger, désactive les 6 boutons de la barre de
  sélection, Annuler/Rétablir et le démarrage d'un nouveau lasso — alors que
  rien n'a muté. Invisible à la Wacom (un stylet posé sans pression n'émet
  pas d'événement), potentiellement gênant au doigt. À juger sur place.

## 4. Stylet (si tablette avec stylet)

- **Pression au premier trait** : bug signalé sur Wacom (leçon n°18),
  jamais reproduit proprement. Voir s'il existe aussi sur tablette.
- **Tilt / azimut** (vague 4.7, pas encore implémenté).

## 5. QuickMenu — le SECOND déclencheur (vague 4, tranche 10)

Le menu radial s'ouvre par la touche `q` (voir `docs/tests-vague4.md`
§ tranche 10 pour le pourquoi de ce choix). Sur une machine SANS clavier, il
lui faut un geste, et le candidat est le **tap à QUATRE doigts** :
`nav.ts` compte déjà les doigts (`tapMax`) et 4 est libre — aujourd'hui il
retombe sur « rétablir », qui appartient au tap à trois.

Ce n'est PAS implémenté, et volontairement : un tap à quatre doigts n'existe
pas sur la machine qui sert de juge (MacBook + Wacom — un tap de trackpad
n'est pas un événement tactile sur le canvas). Le livrer aurait été livrer
une fonctionnalité que personne ne pouvait juger.

À tester le jour où une tablette tactile est de la partie :
- le tap à 4 doigts ouvre le menu ; le tap à 3 doigts continue de rétablir ;
- le menu s'ouvre-t-il au bon endroit ? (il est au CENTRE de l'écran — au
  doigt, faut-il qu'il vienne sous la main comme chez Procreate ?) ;
- « maintenir + glisser + relâcher » au doigt : le secteur sous le doigt
  s'allume-t-il, et le relâché le valide-t-il ?
- l'appui long sur un secteur (réassignation) ne se confond-il pas avec le
  maintien d'ouverture ?

## 6. SCRUB à trois doigts = vider le calque (vague 4, tranche 15)

Le geste de la source est explicitement multi-touch — « **Three-Finger Scrub**
(va-et-vient latéral) = vider le calque » (`docs/procreate-handbook/
interface-gestures.md:87`, glossaire `actions.md:218`). Il est **implémenté et
mesuré au banc** (événements tactiles synthétiques à trois `pointerId`), mais
il est **injouable sur le MacBook** : un trackpad n'envoie pas d'événements
tactiles au canvas. Aucune ligne de cette tranche n'a donc été jugée par une
main — c'est le seul point de la vague 4 dans ce cas, et il faut le savoir.

Ce que le banc prouve déjà (donc inutile de le re-vérifier) : le geste vide le
calque actif en UN pas d'undo, un ⌘Z rend tout, et sept gestes voisins ne le
déclenchent pas (hachures à un doigt, va-et-vient à deux doigts, tap à trois,
pincement à trois, **cercle à trois**, va-et-vient de faible amplitude,
va-et-vient trop lent).

Ce qui ne se juge QUE sous la main :

- **Les seuils sont-ils au bon endroit ?** Il faut aujourd'hui **trois
  demi-tours** d'au moins **40 px** chacun, tous dans la **même seconde**, à
  trois doigts. Trop dur (on frotte et rien ne vient) ? Trop facile (ça part
  tout seul) ? C'est LE chiffre que j'attends — il est à une ligne près dans
  `nav.ts` (`SCRUB_DEMI_TOURS`, `SCRUB_PASSE_PX`, `SCRUB_FENETRE_MS`).
- **LA MESURE À FAIRE SUR TA MAIN, et elle prend dix secondes.** **Recharge
  d'abord la page** — la sonde retient un MAXIMUM de session, et un geste
  circulaire fait plus tôt (même par curiosité) le laisserait au-dessus de 1,0
  et fausserait ta lecture. Puis frotte **naturellement cinq fois**, comme si
  tu effaçais un tableau, sans chercher à faire droit. Enfin, dans la
  console : **`__encre.scrub()`**. Il rend un objet lisible :

  ```
  { deriveVue: 0.18, deriveSeuil: 0.35, demiToursVus: 14,
    refusesParDerive: 0, passePx: 40, demiToursExiges: 3, fenetreMs: 1000 }
  ```

  `deriveVue` est la plus grande **dérive latérale relative** de tes
  demi-tours : à quel point ta main s'écarte de l'axe au lieu de revenir sur
  ses pas. C'est ce chiffre qui sépare un frottement d'un cercle (un cercle
  vaut 1,0).

  **Si `deriveVue` dépasse 0,35** (ou si `refusesParDerive` n'est pas à zéro
  alors que tu frottais franchement) : **c'est `SCRUB_DERIVE_RATIO` qu'il faut
  monter, pas ta main qu'il faut redresser.** Donne-moi le nombre, je remonte
  le seuil juste au-dessus. Le seuil actuel vient de mon idée de ce qu'est un
  frottement, mesurée sur des gestes synthétiques parfaitement rectilignes —
  ta main est le seul étalon qui compte.

  Inversement, si `demiToursVus` reste à 0 pendant que tu frottes, ce n'est pas
  la dérive : c'est l'amplitude (`passePx`) ou la cadence (`fenetreMs`).
- **Le geste est-il naturel à la main ?** Frotter à trois doigts sur un canvas
  infini, ça ressemble à effacer un tableau — ou à un pan raté ?
- **Le message suffit-il ?** Un toast « Calque vidé — ⌘Z pour annuler »
  s'affiche 2,4 s. Sur un calque déjà vide : « Calque déjà vide » (sans lui, un
  geste reconnu sur un calque vide serait indiscernable d'un geste non reconnu
  — leçon n°64). Faut-il quelque chose de plus visible pour une action aussi
  destructrice ?
- **Le faux positif en conditions réelles** : poser la paume, reposer les
  doigts, hésiter en plein pincement. Le banc joue des gestes propres ; une
  vraie main est plus sale. Si le calque se vide une seule fois sans que tu
  l'aies demandé, dis-le : c'est le seul verdict qui compte pour ce geste.
- **La transition 3 → 2 doigts** : lever un doigt en plein frottement doit
  rendre le pincement/pan, sans saut. (Mesuré au banc : 4 px de pan pour 4 px
  de doigt, contre 204 px de saut avant cette tranche — c'est un défaut de pan
  qui existait avant et que cette tranche ferme au passage.)
- **Le Drawing Pad du Brush Studio** s'efface aussi au scrub chez Procreate
  (`brushes.md:157`). Pas fait : c'est un autre canvas, avec sa propre saisie —
  à décider si ça te manque.

## 7. PINCH-TWIST = tourner le canevas (vague 6, tranche 24)

Câblé, **jamais mesuré**, et il ne PEUT pas l'être sur le Mac : macOS envoie des
`wheel` pour un trackpad, jamais des `pointer` tactiles. La branche à deux doigts
de `nav.ts` ne s'exécute que sur un vrai écran tactile — c'est la même situation
que le scrub de la 4.15, avec une différence qui compte : le scrub, lui, avait au
moins un banc à événements synthétiques.

Ce que le code fait, pour que le test ait une attente précise :

- deux doigts posés, la **torsion** du segment qui les relie s'accumule ;
- **rien ne bouge tant qu'elle n'a pas dépassé 8°** (`TWIST_ZONE_MORTE`). Sans
  cette zone morte, un simple pan à deux doigts ferait dériver l'angle à chaque
  geste — deux doigts humains ne restent jamais parallèles ;
- au franchissement, le seuil est RETRANCHÉ, donc la rotation démarre à zéro et
  pas par un saut de 8° ;
- l'ancre est le **centroïde** des deux contacts : le point du dessin qui s'y
  trouve doit y rester pendant toute la torsion ;
- pan, pincement et torsion cohabitent dans le même geste (les trois s'appliquent
  au même mouvement).

À juger à la main :

- **Les 8° de zone morte sont-ils au bon endroit ?** Trop bas, un pincement pur
  ferait tourner le canevas sans qu'on l'ait demandé ; trop haut, la torsion
  paraît coincée. C'est le seul nombre de cette rangée qui demande un avis.
- **Un pan à deux doigts laisse-t-il le canevas droit ?** C'est la question qui
  décide : si l'angle dérive en panoramiquant, la zone morte est trop basse — ou
  il faut exiger que la torsion DOMINE la translation avant de mordre.
- **Le centroïde tient-il ?** Le détail sous les doigts doit rester sous les
  doigts pendant la torsion, comme il le fait à la souris (mesuré 0 px d'écart
  en `R` + glisser).
- **La sortie existe-t-elle au doigt ?** La pastille en bas à droite doit
  apparaître dès que ça penche et la remettre droite d'un tap. C'est le seul
  moyen de sortir d'un canevas tourné par accident.
- **Le snap 90°** (entrée ±3°, sortie ±5°) s'applique aussi à la torsion : est-ce
  qu'il aide, ou est-ce qu'il colle trop au doigt ?
