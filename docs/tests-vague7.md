# Tests manuels différés — vague 7 (Galerie, format natif & exports)

> Même régime que les vagues 4→6 (décision Reda 2026-07-29, marathon) :
> aucun arrêt de tranche pour test manuel. CHAQUE tranche committée ajoute
> ici sa section de tests ressentis. Le gate GLOBAL final couvre 4 → N ;
> rien ne merge sur `main` sans le « c'est bon » de Reda.
>
> Branche : `vague7-exports`, chaînée sur `vague6-selections`.

<!-- Chaque tranche ajoute : ## Tranche N — <nom> ; puis une liste numérotée
     de gestes à faire et de ce qui doit être ressenti/vu. -->

## Ce que cette vague change pour toi, en une phrase

Aujourd'hui **rien ne sort du navigateur** : zéro export, aucun format, ton
travail vit dans un unique document IndexedDB local. Après la vague 7, une
image sort, un fichier s'échange, et il y a plus d'un document.

## LE NEUTRE D'ABORD (à faire avant toute section)

Cette vague est presque entièrement **additive** : elle ajoute des sorties,
elle ne touche ni au trait, ni à la caméra, ni au moteur. Le neutre est donc
la promesse principale.

1. Sans rien exporter, dessine 2 minutes. Trait, pression, zoom, undo,
   calques : **RIEN** ne doit avoir bougé depuis la vague 6.
2. Recharge la page. Ton document est là, la caméra est là.
   ⚠️ Point sensible : la vague 7 **touche à la persistance** (multi-document,
   schéma de la base). Si un document se perd au rechargement, tout s'arrête
   là — c'est la leçon n°36, la plus chère du projet.
3. Ouvre un canvas déjà rempli AVANT la vague 7 (ton vrai travail, pas un
   `?seed=`). Il doit s'ouvrir **inchangé**, sans écran de choix qui
   s'interpose, sans trait perdu, sans calque renommé.

## Les ARBITRAGES de la vague (dire oui / non / plus tard suffit)

<!-- Chaque tranche qui tranche en autonomie ajoute sa ligne ici, avec le
     numéro de la section qui la détaille. -->

Quatre décisions ont été prises en autonomie au cadrage (détail et chiffres :
`docs/vague7-tranches.md` §4). Elles sont **appliquées**, pas suspendues — tu
les juges à l'usage.

1. **Un export PNG exporte QUOI ?** (décision B) Le canvas est infini, il n'a
   pas de bord : « le document » au sens Procreate n'existe pas chez nous.
   Retenu : la tranche 1 livre **deux** cadres nommés, « Vue actuelle » et
   « Tout le dessin » (la bbox de ton encre, le même rectangle que `F`). La
   région choisie à la main arrive en 7.8. **À juger** : les deux te suffisent,
   ou l'un des deux est de trop ?
2. **Le fond.** Retenu : la rangée de fond de la 3B.2 décide — cochée → la
   couleur du canvas, décochée → **transparent**. Le damier n'est jamais
   exporté (c'est un affichage, pas un pixel).
3. **Le format natif** (décision C) : un fichier **`.encre`** = manifeste JSON
   + points binaires, compressé. Pas un JSON lisible : sur un document de
   100 000 traits, la variante lisible fait 150-200 Mo de texte et son
   `JSON.parse` est un mur mémoire sur ton MacBook Air 8 Go. **À juger** :
   l'import **remplace** le document courant (une copie de sécurité est prise
   automatiquement avant) — est-ce la bonne sémantique, ou tu attends « ouvrir
   à côté » ?
4. **Bookmarks : l'ancrage** (décision A) — la décision de fond de la vague
   (audit §3.E). Le cadrage a trouvé que **la précision n'est pas le problème** :
   un bookmark absolu est fidèle à 0,0002 px à tout zoom, garanti par l'origine
   flottante. Retenu : ancrage **absolu**. La vraie question est sémantique et
   c'est la tienne : **un bookmark doit-il rester sur le LIEU, ou suivre le
   DESSIN si tu le déplaces ?** (EP suit le dessin. Nous, non — pour l'instant.)
5. **PDF vectoriel : ce qu'on livre vraiment.** Périmètre A (une page, un cadre,
   pas de gomme, blend Normal) chiffré dans le plan. Ce qui ne rentre pas est
   nommé avant d'être codé, pas après.
6. **Ce que les formats vectoriels ne savent pas dire** : ta **gomme** n'a
   d'équivalent ni en SVG ni en PDF (elle est une bande de profondeur, ces
   formats n'en ont pas), et **10 de nos 26 blend modes** n'existent dans aucun
   des deux. Retenu : on exporte quand même, mais **en te le disant, calques
   nommés**. **À juger** : l'avertissement est-il clair, ou faut-il refuser ?

## Réserves dites franchement

<!-- Ce qui n'a PAS été fait, ou fait à moitié, avec le chiffre. -->

- (à remplir tranche par tranche)

---

<!-- SECTIONS DE TRANCHES — ajoutées au fil des commits -->
