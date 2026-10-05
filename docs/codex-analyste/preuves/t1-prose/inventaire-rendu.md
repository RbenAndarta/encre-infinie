# 16 — T1 : la prose part (plan, lecture seule)
HEAD ac27d17 · 05/10/2026 · aucun fichier du dépôt modifié. Référence : audit 5 §1 T1 et photos Actions/Préférences 01, ouvertes et examinées.
Inventaire : un bloc DOM par ligne, variantes réunies; caractères Unicode, espaces compactés. `var.` = longueur dépendant du document; chiffres donnés = exemples, pas plafonds. Libellés, noms utilisateur, valeurs seules et toasts sont hors prose permanente.
Une décision par bloc. LECTURE = état/mesure en une ligne grise; RACCOURCIR = ≤6 mots; DÉPLACER = Aide ou ⓘ accessible sur en-tête, ≤2 lignes. Les consignes retirées indispensables deviennent un toast à l’entrée du geste.
| Panneau/bloc | Source fichier:ligne | Extrait (≤60 caractères) | Car. | Décision → destination |
|---|---|---|---:|---|
| Sélection/halo | index.html:5077 | Le Feather adoucit le BORD affiché de la frontière. En vect… | 144 | DÉPLACER → ⓘ Halo : affichage seul, sans modifier la sélection |
| Simplifier | index.html:5092; src/main.ts:20779 | Sélectionnez des traits. | 24 / var. | LECTURE → Réduction et déviation, une ligne; limites conservées |
| Simplifier | index.html:5096 | La tolérance est en px de dessin — l'unité de l'épaisseur d… | 322 | DÉPLACER → Aide › Simplifier; risque géométrique annoncé au geste |
| Partager | index.html:5211; src/exporter.ts:1069; src/svg.ts:80; src/vectoriel.ts:232,253; src/main.ts:28145 | 1 320 × 840 px — 4,2 Mo de pixels bruts (RGBA)… | 98 / var. | LECTURE → Dimensions · mémoire; lignes courtes de pertes/refus avant export (gomme, doux…) |
| Partager | index.html:5215 | « Tout le dessin » cadre la boîte de ton encre — l'image co… | 225 | DÉPLACER → ⓘ Export : cadrage, fond JPEG et transparence PNG |
| Partager | index.html:5231; src/rejeu.ts:273,731 | 1 traits rejoués en 30 s visées à 30 im/s au plus… | 253 / var. | LECTURE → Durée · dimensions · plafond; dessin suspendu annoncé |
| Partager | index.html:5235 | Le rejeu reconstruit ton dessin dans l'ordre où il a été fa… | 392 | DÉPLACER → ⓘ Rejeu : reconstruction à l’état final; Échap au lancement |
| Partager | index.html:5279 | Une référence sert à décalquer : elle vit dans le canvas, s… | 232 | RACCOURCIR → Référence temporaire, absente des exports. |
| Partager | index.html:5285 | Le .encre est le format complet : tout ce qui n'est pas dan… | 362 | RACCOURCIR → L’import remplace le document; secours téléchargé. |
| Préférences | index.html:5312; src/prefs.ts:790 | Le système demande « sombre » — l’interface suit. | var. | LECTURE → Apparence actuelle : sombre |
| Préférences | index.html:5313 | L'apparence ne touche que l'interface. La couleur du papier… | 186 | DÉPLACER → ⓘ Apparence : interface et papier indépendants |
| Préférences | index.html:5328 | La barre latérale et les panneaux se tiennent du côté oppos… | 223 | SUPPRIMER → L’interrupteur Interface pour gaucher suffit |
| Préférences | index.html:5347 | Deux barres façon Procreate : l'outil Sélection (S) montre … | 407 | DÉPLACER → ⓘ Barre de sélection classique : présentation seule |
| Préférences | index.html:5377 | Le nom est approximatif — « Bleu violet » couvre beaucoup d… | 181 | DÉPLACER → ⓘ Accessibilité : noms de couleur approximatifs |
| Préférences | index.html:5382 | Ces réglages agissent sur l'interface. Le dessin reste hors… | 159 | DÉPLACER → Aide › Accessibilité : interface, pas description du dessin |
| Préférences | index.html:5401; src/prefs.ts:900 | ⚠ « Vider le calque » est à la fois sur le TAP… | 204 / var. | RACCOURCIR → Vider : toucher/frotter à trois doigts; remède en ⓘ |
| Préférences | index.html:5405 | Ces gestes demandent un écran tactile ou un trackpad. Sans … | 363 | DÉPLACER → ⓘ Contrôles gestuels : matériel requis, capacités réelles |
| Préférences | index.html:5419 | Temps de maintien sur ↶ / ↷ avant que les coups s’enchaînen… | 350 | DÉPLACER → ⓘ Annulation rapide : délai minimal et maintien |
| Préférences | index.html:5441; src/brushstudio.ts:1580 | Aucune avance devant la pointe. | 31 / var. | LECTURE → Avance estimée : N px; hypothèse en ⓘ |
| Préférences | index.html:5463 | Tenir la pointe immobile en fin de trait remplace le tracé … | 433 | DÉPLACER → ⓘ Formes automatiques; Échap annule le trait entier |
| Préférences | index.html:5483 | L’Aérographe peint un trait doux : bord en dégradé, dureté … | 363 | DÉPLACER → ⓘ Expérimental; refus de coupe et ralentissement au geste |
| Préférences | index.html:5498 | Ces réglages valent pour tous tes documents et survivent au… | 141 | RACCOURCIR → Préférences communes à tous les documents |
| Information | index.html:5511; src/prefs.ts:655 | Document local, sans nom — la galerie n’est pas disponible… | 78 / var. | LECTURE → Nom · enregistrement; indisponibilité visible |
| Information | index.html:5513; src/prefs.ts:669 | 1 trait vivant, 0 effacé (annulables, jamais exportés)… | 65 / var. | LECTURE → N traits · N calques; corbeille dans ⓘ |
| Information | index.html:5515; src/prefs.ts:679,694 | 57 × 54 unités monde — environ 0,00 page A4… | 161 / var. | LECTURE → Dimensions du dessin; unités définies en ⓘ |
| Information | index.html:5522 | Encre Infinie — canvas infini de dessin, 100 % local : rien… | 106 | RACCOURCIR → Dessin local dans ce navigateur |
| Actions/Aide | index.html:5533 | Pincer ou ctrl + molette : zoom · espace + glisser ou deux … | 144 | DÉPLACER → Aide › Navigation; rangée « Navigation › » ici |
| Actions/Aide | index.html:5539 | ⌘Z / ⇧⌘Z, ou un tap à deux doigts pour annuler et à trois p… | 102 | DÉPLACER → Aide › Gestes; rangée « Gestes › » ici |
| Actions/Aide | index.html:5546 | La touche ? ouvre cette même liste à tout moment, sans pass… | 77 | RACCOURCIR → Raccourcis clavier (?) |
| Ajustements | index.html:5560 | Corrections — vectorielles : la couleur de tes traits est r… | 125 | SUPPRIMER → Titre de section « Couleur » |
| Ajustements | index.html:5580 | Effets — rendus à une échelle donnée : un flou ne se re-tes… | 260 | DÉPLACER → ⓘ Effets : fidélité, zoom et vue dense |
| Ajustements | index.html:5614 | Un ajustement porte sur le calque actif seul, et rien ne s'… | 112 | RACCOURCIR → Calque actif · Échap : annuler |
| Repères | index.html:5733; src/reperes.ts:919 | Un repère garde le CENTRE, le zoom et l’inclinaison… | 126 | DÉPLACER → ⓘ Repères : vue enregistrée / vues calculées |
| Guides | index.html:5767; src/guides.ts:2464 | Aucun point de fuite — touche le canevas pour en poser un. | 58 / var. | LECTURE → N points de fuite; consigne au premier geste |
| Guides | index.html:5771 | Touche le canevas pour poser un point de fuite (3 au maximu… | 197 | SUPPRIMER → Consigne à l’entrée en Perspective, puis état mesuré |
| Guides | index.html:5783 | Le pas affiché n’est pas celui-ci : il suit le zoom par déc… | 198 | DÉPLACER → ⓘ Espacement : adaptation au zoom |
| Guides | index.html:5807 | Décoché = miroir : les copies sont retournées (un « L » dev… | 337 | CONVERTIR → Libellé « Copies par rotation », interrupteur existant |
| Guides | index.html:5825 | Les tracés de ce calque se calent sur le guide : les huit p… | 239 | CONVERTIR → Libellé « Dessin assisté », interrupteur existant |
| Guides | index.html:5849; src/guides.ts:2494,2530 | GRILLE 2D, pas de 100 px monde, incliné de 0°… | 87–295 / var. | LECTURE → Mode · angle · espacement; hors de vue reste signalé |
| Texte | index.html:5858 | Clique sur le canevas pour poser le texte là où tu veux. Un… | 214 | SUPPRIMER → Toast à l’armement; lecture « Texte en contours » |
| Texte | index.html:5910 | Le crénage agit entre les deux lettres où est le curseur (l… | 153 | DÉPLACER → ⓘ Espacement : crénage local / approche globale |
| Texte | index.html:5930 | Contour est l’attribut de cette tranche : tout le texte est… | 200 | RACCOURCIR → Texte en contours uniquement |
| Texte | index.html:5946; src/texte.ts:2507,2581 | Se posera en CONTOURS — chaque lettre devient des traits… | 123–270 / var. | LECTURE → Texte en contours; chargement/police/glyphes manquants |
| Aide détaillée | index.html:6373 | Ciseaux — un clic sur un trait le coupe en deux (pas de let… | 117 | DÉPLACER → Aide détaillée, information conservée |
| Aide détaillée | index.html:6376 | Cutter — tracer une ligne tranche tous les traits OPAQUES d… | 179 | DÉPLACER → Aide détaillée, information conservée |
| Aide détaillée | index.html:6395 | Mode ligne — chaque trait est une droite (A ou Échap pour s… | 65 | DÉPLACER → Aide détaillée, information conservée |
| Aide détaillée | index.html:6398 | Ce trait-là est une droite, sans armer le mode | 46 | DÉPLACER → Aide détaillée, information conservée |
| Aide détaillée | index.html:6400 | Une ligne : crans de 15° · les autres formes : tourner | 54 | DÉPLACER → Aide détaillée, information conservée |
| Aide détaillée | index.html:6404 | Pendant un trait : annuler le trait — forme QuickShape comp… | 119 | DÉPLACER → Aide détaillée, information conservée |
| Aide détaillée | index.html:6408 | Clavier français : les crochets sont les touches ^ et $. | 56 | DÉPLACER → Aide › Clavier français, texte conservé |
| Aide détaillée | index.html:6416 | Prendre le trait visé (le dessus de la pile) | 44 | DÉPLACER → Aide détaillée, information conservée |
| Aide détaillée | index.html:6422 | Tracer depuis le CENTRE (à presser après le posé) | 49 | DÉPLACER → Aide détaillée, information conservée |
| Aide détaillée | index.html:6428 | Fermer le chemin de sélection (ou taper son premier nœud) | 57 | DÉPLACER → Aide détaillée, information conservée |
| Aide détaillée | index.html:6436 | Recoller deux morceaux d'une même coupure (le bouton « Reco… | 97 | DÉPLACER → Aide détaillée, information conservée |
| Aide détaillée | index.html:6443 | Une salve de flèches = un seul ⌘Z (les pressions espacées d… | 107 | DÉPLACER → Aide › Déplacements, texte conservé |
| Aide détaillée | index.html:6482 | Tourner le canevas autour du curseur (⇧ : crans de 15°) | 55 | DÉPLACER → Aide détaillée, information conservée |
| Galerie | index.html:6550; src/galerie.ts:903,907,912 | « Modifié » = dernière écriture sur le disque… | 146 / var. | RACCOURCIR → Exporte régulièrement une copie en .encre.; alertes distinctes |
| Préférences/rafale | src/prefs.ts:711,1046 | immédiate (1er enchaînement à 200 ms) | var. | LECTURE → Délai réellement appliqué; minimum expliqué en ⓘ |
| Préférences/pression | src/brushstudio.ts:1548 | Toutes les brosses — neutre | 27 / var. | LECTURE → Réponse neutre / personnalisée |
| Préférences/gestes | index.html:5394 | Frotter à 3 doigts vide le calque | 33 | CONVERTIR → Interrupteur « Effacer par frottement »; 3 doigts en sous-page |
| Ajustements/aide | index.html:5683; src/ajust.ts:2201,2213,2259 | Glisse horizontalement sur le canvas pour régler le canal c… | 82 / var. | SUPPRIMER → Toast d’entrée adapté au sous-mode; banc doit suivre |
| Ajustements/masque | index.html:5652; src/ajust.ts:2252 | Aucun masque — l’effet porte sur tout le calque. | 48 / var. | LECTURE → Calque entier / Masque : N traits · inversé |
| Ajustements/portée | src/ajust.ts:2439 | Calque « … » — N traits (N verrouillés ignorés)… | var. | LECTURE → Calque · compte · exclusions |
| Ajustements/valeurs | src/ajust.ts:3456,3465,3472,3515 | Mystic — 4 points sur 12 · tape la bande pour ajouter… | 41–186 / var. | LECTURE → Canal : valeur / Aperçu : avant; limites actives visibles |
| Repères/vide | src/reperes.ts:916 | Aucun repère. « ＋ Poser un repère » enregistre la vue coura… | 63 | RACCOURCIR → Aucun repère |
| Galerie/intégrité | src/galerie.ts:248,255,705 | aucune base associée — ce document ne peut pas être ouvert | var. | RACCOURCIR → Document indisponible / Données partagées; détail en ⓘ |
| Galerie/secours | src/galerie.ts:851 | La dernière suppression est gardée — une nouvelle suppressi… | 76 | RACCOURCIR → Secours remplacé à la prochaine suppression |
| Couleurs/alerte | src/palette.ts:936 | Le fichier de palettes était illisible : voici celles de l’… | 147 | LECTURE → Anciennes palettes restaurées; édition remplace l’original |
| Couleurs/harmonie | src/palette.ts:1983 | Ici la teinte tourne et la saturation s’éloigne du centre —… | 96 | SUPPRIMER → Contrôles de teinte et saturation suffisants |
| Couleurs/pied vide | src/palette.ts:2390 | Palette vide — « + palette » y range la couleur courante. | 57 | RACCOURCIR → Palette vide |
| Couleurs/palettes | src/palette.ts:2501 | La palette cochée est celle du pied, visible sur tous les o… | 99 | DÉPLACER → ⓘ Palettes; geste de liste conservé |
| Couleurs/thème | src/palette.ts:2810 | Thème : libre (aucun choisi) — le fond et les six couleurs … | 79 / var. | LECTURE → Thème : nom · modifié; comportement des traits dans ⓘ |
| Couleurs/palette vide | src/palette.ts:2831 | « … » est vide — « + palette » y range la couleur courante. | nom+58 | RACCOURCIR → Palette vide |
| Studio/filtre | src/brushstudio.ts:1740 | jusqu’à 6.4 px dans les virages — aucun retard en ligne | var. | LECTURE → Écart : N px; hypothèse de mesure dans ⓘ |
| Studio/stabilisation | src/brushstudio.ts:1745 | ~9 échantillons (~94 px à 2,5 px/ms, stylet 240 Hz) | var. | LECTURE → Retard estimé : ~N px; vitesse de référence dans ⓘ |
| Studio/embout doux | src/brushstudio.ts:1832 | Trait doux : embout toujours rond, bord réglé par la dureté | 59 | RACCOURCIR → Embout rond ; dureté réglable |
| Studio/portée grain | src/brushstudio.ts:1880 | Pour tout le document, pas par brosse | 37 | RACCOURCIR → Tout le document |
| Studio/refus grain | src/tools.ts:2872,2875; src/brushstudio.ts:1894 | Encre opaque seulement — remonte l’opacité à 100 % | 37–50 / var. | RACCOURCIR → Remonte l’opacité à 100 % / Grain indisponible avec cette brosse |
| Studio/effet couleur | src/brushstudio.ts:2003 | aucun (tous les traits prennent la couleur primaire) | 26–64 / var. | RACCOURCIR → Primaire / Secondaire identique / Variation par trait / Selon pression |
| Studio/pression essai | src/brushstudio.ts:2015,2023 | — (trace un trait dans le bloc d’essai) | var. | LECTURE → Pression : valeur · matériel · constante; Pas d’essai |
| Studio/effet vitesse | src/brushstudio.ts:2060 | les gestes rapides sont plus fins | 23–33 / var. | RACCOURCIR → Uniforme / Rapide = fin / Lent = fin |
| Studio/pression opacité | src/brushstudio.ts:2081 | Au stylet seulement · figée dans le trait au posé | 49 | RACCOURCIR → Stylet seulement |
| Studio/limite courbe | src/brushstudio.ts:2093 | Stylet seulement : souris et doigt simulent la pression | 55 | RACCOURCIR → Souris et doigt : pression simulée |
| Studio/inclinaison | src/brushstudio.ts:2191 | aucune inclinaison remontée (souris, doigt, ou stylet sans … | var. | LECTURE → Capteur absent / Inclinaison max : N° · largeur ×N |
| QuickMenu/choix | src/quickmenu.ts:357; src/main.ts:30866 | α Verrou alpha — Alpha Lock : ne dessiner que sur… | ≤67 constatés | RACCOURCIR → Verrou alpha; descriptions dans ⓘ |
| HUD/forme | src/main.ts:4159 | Rectangle — Échap pour annuler le trait | nom+30 | RACCOURCIR → Rectangle · Échap : annuler |
| HUD/erreur | src/main.ts:765 | Une erreur interne bloque l’affichage — nouvel essai chaque… | 53–68 / var. | LECTURE → État de panne et reprise; sorties conservées |
| HUD/sauvegarde | src/main.ts:9543,9574,9607,9638 | Enregistrement suspendu — ton travail n’est plus sauvegardé… | var. | LECTURE → État/motif + exporter avant recharger; panne graphique distincte |
| HUD/pilotage | src/api/badge.ts:47 | Pilotage · N · lot ouvert · agent connecté | var. | LECTURE → Indicateur et bouton Couper |
| HUD/rejeu | src/rejeu.ts:679 | Rejeu — 100 % (N traits), enregistrement en cours… | var. | LECTURE → Progression et Annuler |
