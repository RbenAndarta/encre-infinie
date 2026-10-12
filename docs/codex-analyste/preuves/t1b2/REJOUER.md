# Rejouer T1b-2

Base : `74c3bd4`. Patch : branche `t1b2-wip`, code UI sauvegardé en `d6b116c` ; durcissement du banc en `b356998`.

Chrome headless et contexte temporaire du harnais. Port 4199, aucune requête aux ports 5173/4180/7331. Les builds sont des copies hors dépôt ; aucune écriture de document dans le profil de Reda.

Depuis le worktree, copier `outils/build.mjs` et `outils/server.mjs` dans un nouveau dossier `/private/tmp/encre-t1b2-XXXX`. Passer le chemin ABSOLU du worktree à build.mjs :

```sh
node "$DOSSIER/build.mjs" "$WORKTREE" base
node "$DOSSIER/build.mjs" "$WORKTREE" patch
node "$DOSSIER/server.mjs"
```

Le serveur redirige les répertoires `/base` et `/patch` vers leurs chemins terminés par `/`. C’est indispensable aux polices relatives à `document.baseURI`. Vérifier HTTP 200 et `font/ttf` pour `/base/polices/DejaVuSans.ttf` ; `banc:texte` doit tenir sa prémisse **DejaVuSans#0**. L’ancien serveur sans redirection produisait une fausse prémisse « aucune police ».

Dans le worktree, UNE commande après l’autre :

```sh
ENCRE_URL=http://127.0.0.1:4199/base ENCRE_HEADED=0 ENCRE_PROSE_ETAPE=a ENCRE_PROSE_SORTIE="$DOSSIER/base-a" npm run banc:prose
ENCRE_URL=http://127.0.0.1:4199/patch ENCRE_HEADED=0 ENCRE_PROSE_ETAPE=a ENCRE_PROSE_SORTIE="$DOSSIER/patch-a" npm run banc:prose
```

Rejouer avec `b1`, puis `b`, sur les deux bases. Ne pas utiliser `ONLY` ou un mode partiel pour qualifier les étapes finales. Le banc écrit `bilan.json`, `mesures.json` et les PNG aux deux tailles. Un nom de cas « livré » n’est pas un passe-droit : les mêmes oracles et les alertes actives s’appliquent.

Puis les bancs, chacun sur base et patch : `panneaux`, `ui-studio`, `ui-p0b`, `texte`, `texte-colonne`, `effets-zoom`, `overlays-zoom`, `symetrie-profonde`, `harmonie`, `filet-toast`, `contexte`, `pannes`, `ecriture-refusee`, `import-panneaux`. Rejouer seul tout écart de timing. Arrêter seulement le serveur créé pour ce rejeu, par son PID annoncé.

Les 54 paires de captures sont dans `final-base/` et `final-patch/` : mêmes noms, mêmes fenêtres 1320×840 et 1470×800. Elles couvrent Sélection/Simplifier, Ajustements, Repères, Guides, Texte normal/absences, Couleurs/détachement, Studio/refus grain, QuickMenu, Partager, Galerie normale/index refusé, Préférences et HUD lecture seule/connexion/perte graphique.

Les dossiers ciblés historiques restent archivés ; leurs compteurs ne remplacent pas les résultats finaux du compte rendu 23. La Galerie et les glyphes sont de vrais décors ; le banc exige leurs prémisses. Les 24 brosses sont 24 copies de la même source, pas des copies de copies. Une CP supprime réellement la description QuickMenu ; une autre supprime seulement les annonces de suspension de sauvegarde et doit tomber même si cause/export restent visibles.
