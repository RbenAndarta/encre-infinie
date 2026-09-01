/**
 * PARCOURS — onglet « Arbitrages » du pupitre (Q1-Q7).
 *
 * Sept QUESTIONS, aucun geste à jouer : le mode est MAIN pour toutes. Reda a
 * délégué le tranchage (campagne de finalisation, 2026-09-01) : chaque entrée
 * porte une PROPOSITION (`raison` = « Option X — parce que … »), tranchée au
 * plus près de Procreate (docs/procreate-handbook/, docs/recherche-procreate.md,
 * docs/comparatif-procreate.md) et de la règle UX de Reda (jamais d'état sans
 * indicateur ni sortie), en RÉVERSIBLE : `consigne` dit ce qu'il doit regarder
 * pour confirmer ou renverser, et par quel chemin (préférence, bouton, porte).
 *
 * Ce fichier ne prouve rien au banc : il consigne des décisions motivées. Rien
 * dans src/ n'a été touché ; les chantiers que ces réponses ouvrent restent à
 * coder APRÈS que Reda a lu ces sept lignes.
 */

export const ONGLET = 'arbitrages'

export const PARCOURS = {
  // Q1 — dossiers de repères : DÉPÔT (modèle Procreate Stacks / Finder). Ne prouve pas que le remède marche : il n'est pas écrit.
  Q1: {
    mode: 'MAIN',
    raison: "Option « depot » — parce que Procreate remplit une Stack en y DÉPOSANT une miniature (glisser sur la pile, elle clignote bleu, on lâche : gallery.md § Organize L92-95) et que c'est le modèle Finder que Reda connaît ; le modèle « plage » laisserait un dossier sans cible visible, donc un état sans indicateur.",
    consigne: "Source : docs/procreate-handbook/gallery.md § 4 Organize → « Stacks » (créer = glisser une miniature sur une autre ; ajouter = maintenir jusqu'au clignotement bleu puis déposer). Remède = les 3 pièces du constat n°26 (docs/gate-manuel-constats.md L2123-2160) : l'entête de dossier devient une cible de dépôt (data-stack + surbrillance pendant le survol), un dépôt entre deux membres du même dossier y entre aussi, et un dossier vide SURVIT au rechargement tant qu'on ne l'a pas supprimé. À regarder pour confirmer : ouvrir Repères, créer un dossier, traîner un repère sur son entête — l'entête doit s'allumer pendant le survol et le compteur « · 0 » passer à « · 1 » ; recharger : le dossier est encore là. Pour renverser : répondre « plage » ici, le remède change de forme (englober = ouvrir le dossier autour d'une sélection contiguë) ; « plus-tard » = retirer le bouton « Dossier » (index.html L4638) jusqu'à la tranche.",
  },

  // Q2 — Échap pendant un glisser : N'ANNULER QUE LE GLISSER. Ne prouve rien au banc : c'est le précédent interne du 9.9 (Échap remonte d'un cran) étendu au panneau.
  Q2: {
    mode: 'MAIN',
    raison: "Option « glisser » — parce que l'app a déjà posé la règle « Échap quitte le mode le plus intérieur d'abord » pour l'ajustement 9.9 (src/main.ts L21568-21590 : en Peindre/Gomme, Échap rend « Régler » et le mode reste ouvert) ; un glisser est le mode le plus intérieur du panneau, et Procreate ne ferme jamais un panneau sur l'annulation d'un geste (on lâche hors cible, la liste se remet, le panneau reste : layers.md § réordonner, gallery.md § Stacks « Retirer »).",
    consigne: "Source : docs/procreate-handbook/interface-gestures.md § Gestes (aucun geste d'annulation ne referme un panneau : le glisser lâché hors cible revient en place) + précédent interne src/main.ts L21568 (« on quitte le plus intérieur d'abord »). À regarder pour confirmer : ouvrir Repères ou Calques, commencer à traîner une ligne, appuyer Échap : la ligne revient à sa place ET le panneau reste ouvert, avec le fantôme du glisser disparu (indicateur) ; un second Échap ferme le panneau (sortie). Pour renverser : préférence « Échap ferme aussi le panneau pendant un glisser » dans Préférences (index.html L4292), défaut = non ; si Reda préfère « deux », il coche et retrouve l'ancien comportement à l'identique.",
  },

  // Q3 — restauration de l'archive : NON (garder l'archive, jamais remplacer). Ne prouve rien : décision de garde sur le document de Reda, aucun geste sur ?seed=0.
  Q3: {
    mode: 'MAIN',
    raison: "Option « non » — parce que 734 traits vivants > 704 archivés (le jour serait perdu), que l'archive est vérifiée intacte (sha 4406bd8c, nd préservés) et n'a donc aucune raison d'écraser quoi que ce soit, et que Procreate ne REMPLACE jamais une œuvre : il DUPLIQUE (gallery.md § Organize L83/89, Duplicate à côté de Share et Delete) — la bonne façon de revoir l'archive est de l'ouvrir comme un SECOND document, pas de la substituer.",
    consigne: "Source : docs/procreate-handbook/gallery.md § 4 Organize (Share / Duplicate / Delete ; la seule action destructive, Delete, est annoncée « définitive, irréversible » et confirmée). À regarder pour confirmer : son document actuel à 734 traits est bien celui qu'il veut garder (compter dans le HUD `d`, ou Exporter .encre et lire le nombre de traits) ; l'archive `sauvegarde-reda-2026-08-22-0437.encre` (docs/prompts-reprise.md L566) reste au Bureau, intacte. Pour renverser : répondre « oui » = d'abord Exporter .encre le document du jour (bouton Exporter), PUIS Importer l'archive — jamais l'inverse ; la restauration est ainsi réversible par ré-import de l'export du jour. « plus-tard » ne coûte rien : l'archive ne bouge pas.",
  },

  // Q4 — coupe oblique : ACCEPTER la limite (traits fins / lassos en travers), ne pas payer « recouvrement exact » avant les testeurs. Ne prouve rien : la limite est mesurée ailleurs (§ 5.1).
  Q4: {
    mode: 'MAIN',
    raison: "Option « accepter » — parce que la règle de Procreate qui compte ici est « une sélection ne touche JAMAIS aux pixels hors de son masque » (selections.md § Overview : ajuster « n'importe quelle partie » sans effet ailleurs), et que la loi 2·r·sin θ ≤ pas·cos θ est exactement ce qui garantit ≤ 10 px détruits hors coupe ; payer le facteur 2,2 avant les testeurs ouvrirait un chantier moteur (recouvrement exact des morceaux) pour un seul geste — trait épais + lasso peu incliné — alors que le gain mesuré (−8 % de débord, 10,71 % → 4,50 %) est déjà acquis.",
    consigne: "Source : docs/procreate-handbook/selections.md § 1 Overview et § 4 Freehand (la sélection est un masque : ce qui est dehors n'est jamais modifié) ; dossier docs/dossier-de-gate-global.md § 5.1 L719-774. À regarder pour confirmer : refaire le geste de la capture n°21 (pinceau épais, lasso peu incliné) — la coupe ressort perpendiculaire, AUCUNE encre ne manque ailleurs ; refaire avec le Stylo fin ou un lasso franchement en travers — les bouts suivent le lasso. Même chose à la lame ⌥ : trait épais = face droite au-delà de ~15°, trait fin = elle suit jusqu'à 45°. Pour renverser : répondre « payer » ouvre la tranche « recouvrement exact » (un seul chantier ferme lasso ET lame) ; il n'y a pas de préférence possible, c'est une propriété du moteur de découpe, donc à rouvrir seulement si le geste de la capture n°21 lui manque au ressenti.",
  },

  // Q5 — gommes anciennes : BOUTON explicite avec undo (jamais de conversion à l'ouverture). Ne prouve rien : le bouton n'existe pas encore.
  Q5: {
    mode: 'MAIN',
    raison: "Option « bouton » — parce que chez Procreate la gomme est DESTRUCTIVE au geste (même moteur que la peinture, composition destination-out : recherche-procreate.md L162) et qu'une zone gommée n'y est jamais « piégée » ; la frontière des deux mondes doit donc pouvoir se fermer, mais uniquement par un GESTE de Reda avec son pas d'undo — convertir à l'ouverture serait un état modifié sans indicateur ni sortie, ce que sa règle UX interdit.",
    consigne: "Source : docs/recherche-procreate.md § Gomme = même moteur de brosse (L162-167, priorité #8 L218) ; dossier docs/dossier-de-gate-global.md § 2.4 L398-433. Forme proposée : une action « Assainir les gommes anciennes » dans le menu Document (à côté d'Exporter), qui annonce AVANT (« N bandes de gomme à convertir dans ce document ») et se fait en un seul pas d'undo, toast à la fin (« N bandes converties — ⌘Z pour revenir »). À regarder pour confirmer : ouvrir un dessin ancien, déposer un trait sur une zone gommée avant le bouton (+0 px : la zone mord) puis après (la zone se remplit), puis ⌘Z remet la bande. Pour renverser : « laisser » = ne jamais appuyer, rien ne change ; le bouton ne fait rien à l'ouverture et ne touche pas l'autosave tant qu'on ne l'a pas déclenché.",
  },

  // Q6 — boucle ronde : (b) BAKER LE RAYON AU POSÉ d'abord ; l'ancienne encre reste gelée, la neuve est corrigée. Ne prouve rien : la tranche est hors périmètre de d3f1064.
  Q6: {
    mode: 'MAIN',
    raison: "Option « baker » (b) — parce que Procreate fige un trait AU POSÉ : sa dynamique de vitesse (brushes.md § Dynamics L186, § Properties L34) est rasterisée dans le calque au moment du geste et n'est JAMAIS rejouée sur l'encre existante ; un trait validé par l'œil ne doit pas changer d'épaisseur au rechargement (+131 % plume, +212 % pinceau) sans geste de Reda — c'est le même principe que Q5 : la frontière se ferme par un geste, pas par un rejeu silencieux.",
    consigne: "Source : docs/procreate-handbook/brushes.md § 2 Properties (« l'effet du trait varie selon la vitesse ») et § Dynamics (réponse à la vitesse appliquée au moment du trait, rendu figé dans le calque) ; dossier docs/dossier-de-gate-global.md § 2.5 L434-493 ; `bakedRadius` existe déjà pour les morceaux découpés (src/tessellate.ts:346). À regarder pour confirmer, sur SON document : charger normalement puis avec `?pression=v1` et comparer les anciens traits souris (une boucle au Stylo, un aplat au pinceau) — si les traits épaissis lui paraissent ABÎMÉS, (b) est la bonne réponse ; s'ils lui paraissent RÉPARÉS, il peut répondre (a). Chemin réversible proposé : après la tranche « baker au posé », une action explicite « Réparer les traits souris anciens » (même forme que Q5 : annonce, un pas d'undo, toast) donne (a) à la demande, document par document. (c) = rester en v1 n'est pas conseillé : la boucle resterait plate pour tous les traits neufs. La porte `?pression=v1` est à retirer une fois tranché.",
  },

  // Q7 — remplissage de région : PLUS TARD (parité Procreate dit oui, la finalisation dit pas avant les testeurs). Ne prouve rien : c'est un cap, pas un geste.
  Q7: {
    mode: 'MAIN',
    raison: "Option « plus-tard » — parce que ColorDrop est une fonction de premier rang chez Procreate (colors.md L40 : glisser la couleur sur le canvas = remplir jusqu'à une frontière, Threshold, Continue Filling) et que le cap V1 « parité Procreate » interdit de rayer les cinq entrées ; mais le chantier est entier (détection de régions fermées + invalidation quand un trait bouge, seul vrai besoin de Clipper2 : comparatif-procreate.md § 3 arbitrage B) et ne peut pas précéder la version testeurs sans la retarder.",
    consigne: "Source : docs/procreate-handbook/colors.md § ColorDrop L40 et § adaptation L57 (« repenser en remplissage de région vectorielle plutôt qu'en flood pixel ») ; docs/procreate-handbook/layers.md L146 (Reference layer) ; docs/comparatif-procreate.md § 3 arbitrage B L377-385 et lignes 188/207/256/306/307 (les cinq entrées restent ⬜, pas rayées). À regarder pour confirmer : au prochain dessin, se demander s'il a voulu « colorier entre ses traits » sans fermer la forme à la main — si oui, répondre « oui » ouvre le chantier (régions + Clipper2, après testeurs) ; si en trois sessions il ne l'a pas cherché, répondre « non » raye les cinq entrées du comparatif. Réversible sans coût : rien n'est codé ni retiré tant que la réponse reste « plus-tard ».",
  },
}
