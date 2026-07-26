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
