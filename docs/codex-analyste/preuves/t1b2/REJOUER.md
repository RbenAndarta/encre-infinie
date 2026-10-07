# T1b-2 — rejouer les panneaux sauvegardés

Base **74c3bd4**, patch : commit de la branche t1b2-wip correspondant au panneau. Chrome headless, contexte temporaire, builds isolés, port **4199**. Les commandes partielles ne qualifient pas la suite globale.

Depuis ce worktree, servir un build de la base et un build du patch séparément (scripts outils/build.mjs et serveur en dossier temporaire). Ne jamais servir l’arbre principal ni utiliser 5173/4180/7331. Chaque banc en séquence.

```sh
ENCRE_URL=http://127.0.0.1:4199/base ENCRE_PROSE_ETAPE=b ENCRE_PROSE_CONTROLES=panneau ONLY=selection-reglages,selection-simplifier ENCRE_PROSE_SORTIE=/private/tmp/prose-selection-base npm run banc:prose
ENCRE_URL=http://127.0.0.1:4199/patch ENCRE_PROSE_ETAPE=b ENCRE_PROSE_CONTROLES=panneau ONLY=selection-reglages,selection-simplifier ENCRE_PROSE_SORTIE=/private/tmp/prose-selection-patch npm run banc:prose
node node_modules/typescript/bin/tsc --noEmit
```

L’oracle complet est conservé. Le filtre limite les surfaces, sans modifier les assertions ; le mode panneau garde les CP de prose et les contrats propres au panneau, et marque le titre et bilan **PARTIEL**. Contre-preuves Simplifier : vraie sélection, alerte avant validation ; cacher l’alerte, ôter son rôle ou sa couleur fait tomber le même prédicat, restauration finally. Les portes d’Aide sont éprouvées par Tab puis Enter. Échap vide déjà la sélection sur la base, donc ⌘A la recrée pour le second contrat.

Ajustements : remplacer ONLY par `ajust-menu,ajust-actif-hsb,ajust-actif-curves,ajust-actif-gradient,ajust-actif-noise,ajust-actif-bloom` et les dossiers de sortie par prose-ajust-base/patch. Le décor réel mixte et le masque inversé sont inclus ; alertes, couleur, rôle et visibilité sont contrôlés avant validation.

Repères : ONLY=reperes-vide,reperes-40, mêmes commandes partielles et deux tailles. Les 40 repères sont vérifiés dans le document avant la mesure.

Guides : ONLY=guides-aucun,guides-symetrie,guides-grille,guides-iso,guides-points,guides-perspective,guides-texte160. Plongée décentrée ×10²⁰ pour produire horsDePortee=loin ; rechoisir doit retirer l’alerte.

Texte : ONLY=texte,texte-composition. Inclut U+10FFFF, signal d’alerte et CP, porte Aide avant saisie, Échap sans posé, lien inactif pendant composition.

Couleurs : ONLY=couleurs-disc,couleurs-disc-compagnon,couleurs-classic,couleurs-classic-compagnon,couleurs-harmony,couleurs-harmony-compagnon,couleurs-value,couleurs-value-compagnon,couleurs-palettes,couleurs-palettes-compagnon,couleurs-texte160. Original corrompu avec/sans v1, signal de sûreté et CP inclus ; porte protégée en composition puis rendue disponible au clic ⓘ.
