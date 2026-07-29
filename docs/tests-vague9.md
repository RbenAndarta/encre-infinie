# Tests manuels différés — vague 9 (Adjustments)

> Même régime que les vagues 4→8 (décision Reda 2026-07-29, marathon) :
> aucun arrêt de tranche pour test manuel. CHAQUE tranche committée ajoute
> ici sa section de tests ressentis. Le gate GLOBAL final couvre 4 → N ;
> rien ne merge sur `main` sans le « c'est bon » de Reda.
>
> Branche : `vague9-adjustments`, chaînée sur `vague8-texte`.
> Plan et chiffres : `docs/vague9-tranches.md`.

<!-- Chaque tranche ajoute : ## Tranche N — <nom> ; puis une liste numérotée
     de gestes à faire et de ce qui doit être ressenti/vu. -->

## Ce que cette vague change pour toi, en une phrase

Le bouton **Ajustements** (`index.html:1708`, `disabled` depuis le premier
jour) s'ouvre : un calque peut être reteinté, rééquilibré, recourbé, flouté,
bruité — en **aperçu** d'abord, avec un **Appliquer** et une sortie honnêtes.

## LE NEUTRE D'ABORD (à faire avant toute section)

Cette vague ajoute un menu et des passes de rendu. Elle ne doit toucher ni au
trait, ni à la caméra, ni au composite quand **aucun ajustement n'est actif**.

1. Sans jamais ouvrir le menu Ajustements, dessine 2 minutes. Trait, pression,
   zoom, undo, calques, blend modes : **RIEN** ne doit avoir bougé depuis la
   vague 8. Si le simple fait que la vague existe change le ressenti du trait,
   c'est un échec, pas un détail.
2. Ouvre le menu, **ne touche à rien**, ressors. Le document doit être
   intact — et l'annulation (⌘Z) ne doit avoir **rien** à annuler.
3. Mets un curseur à une valeur, puis **ramène-le à 0** et applique. Les
   couleurs doivent être identiques au bit (leçon n°76 : un neutre est un
   court-circuit, pas un passage par la machinerie réglée à zéro).
4. Recharge la page : ton document est là, la caméra est là, aucun calque n'a
   pris un ajustement fantôme.
5. **Point à cheval** (protocole gate-etape) : un trait à cheval sur la
   frontière de deux cellules de chunk, zoom ×6 dessus, ajuste, annule — la
   jonction doit être identique au pixel à ce qu'elle était avant.

## Les ARBITRAGES de la vague (dire oui / non / plus tard suffit)

Six décisions prises en autonomie au cadrage. Détail et chiffres :
`docs/vague9-tranches.md` §4. Elles sont **appliquées**, tu les juges à l'usage.

1. **Deux physiques dans le même menu** (l'arbitrage-mère). Les 4 outils de
   couleur (HSB, Color Balance, Curves, Gradient Map) **réécrivent la couleur
   de tes traits** : ils restent nets à ×10 000, leur annulation est exacte,
   l'export les sortira justes. Les effets (flous, bruit, Bloom, Glitch,
   Halftone, aberration) sont **rendus à une échelle donnée** : un flou ne se
   re-tessellise pas, aucun logiciel ne sait faire ça. **À juger** : est-ce que
   la séparation se comprend à l'usage, ou est-ce que ça se ressent comme un
   bug ?
2. **Les surligneurs croisés donneront un résultat légèrement différent de
   Procreate.** Chez eux la courbe agit sur le pixel composé, chez nous sur
   chaque encre avant fusion. Sur de l'opaque : identique. L'écart sera
   **mesuré et montré en image** à la tranche 1. **À juger sur cette image.**
3. **Rien ne s'engage en silence.** Sortir sans « Appliquer » = annuler, et le
   bandeau le dit avant. Procreate, lui, engage au second tap sur l'icône. On
   s'en écarte exprès. **À juger** : est-ce que ça te gêne d'avoir à confirmer ?
4. **L'ajustement porte sur le calque ACTIF seul**, et quand il ne trouve rien
   il le dit (leçon n°69 — la portée muette du cutter).
5. **L'aperçu ne touche ni les tuiles ni la sauvegarde.** Tu dois pouvoir
   promener un curseur pendant une minute sans que rien ne soit écrit.
6. **Clone est hors vague** ; **Liquify est un chantier scopé** (4 tranches,
   dont la première est un pari) — il n'est pas promis dans cette vague.

## Les DEUX pièges que ce cadrage te demande de chercher exprès

Ils sont nommés à l'avance parce qu'ils ne se voient sur aucun banc.

- **Le flou qui disparaît quand tu dézoomes.** En vue lointaine, ce sont les
  tuiles qui affichent, pas les calques — un filtre posé sur le calque n'y est
  pas. Geste : floute une zone, dézoome à fond, rezoome. Le flou doit être là
  aux deux bouts. (`vague9-tranches.md` §3, mur n°2 — c'est la forme exacte de
  la leçon n°31.)
- **Le grain du flou à fort zoom.** Zoome dans une zone floutée jusqu'à voir la
  résolution à laquelle le flou a été calculé. Ça arrivera — la question n'est
  pas *si*, mais *à quel zoom*, et si ce zoom est assez loin pour que tu ne
  l'atteignes jamais en travaillant. (§3, mur n°3.)

## Réserves connues à l'entrée de la vague

- Shadows / Midtones / Highlights (Color Balance) se décident sur la luminance
  du **trait**, pas du pixel : un trait sombre est traité comme un tout.
- L'histogramme des Curves décrit **le document**, pas la vue : il ne bougera
  pas quand tu déplaces la caméra. C'est voulu (sur un canvas infini, un
  histogramme qui dépend du cadrage ne veut rien dire).
- Le mode **Pencil** (peindre l'effet localement) est la tranche 9, donc la
  plus exposée à l'arrêt du marathon.

<!-- Sections de tranche ajoutées au fil des commits. -->
