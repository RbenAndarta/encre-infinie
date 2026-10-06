# 17 — T1a : Préférences en rangées (EN COURS DE VÉRIFICATION)
Base e688d89 · branche t1-prose-wip · worktree codex-t1 uniquement.
Neuf rangées et quatre sous-pages permanentes, contrôles natifs, bulles courtes et détails dans l’Aide. Aucun modèle, id ni valeur d’usine retiré.
## Auto-checklist §2
- Unités : curseur rafale en ms ; lecture premiereRepetitionMs()/1000 en s ; prédiction ms/px et tremblement px écran inchangés.
- État transitoire : pagePrefs seulement ; retour/Échap/changement d’onglet/fermeture remettent accueil, bulles fermées et focus caché quitté ; aucun état du dessin ajouté.
- TDZ : état au niveau module ; branchements après installation ; aucun ajout tools.install→clearSelection. Démarrage Chrome testé.
- Boucle de fond : aucun observer/rAF/cuisson ajouté ; listeners installés une fois ; ResizeObserver existant de la courbe et placement T2 conservés.
- Fondu/geste : aucun fondu ni déplacement d’encre touché ; le premier geste canvas reste consommé ; compagnon testé sur vrai pointeur.
- Vérité document/rendu : toutes valeurs lisent modèles existants ; reset reflète tous contrôles ; courbe/prédiction gardent leur reset existant.
## Mesures provisoires
Diagnostic historique e688d89 : 138 relevés, 66 rouges, zéro erreur, deux CP. Préférences : dix à douze phrases longues par vue.
Banc renforcé premier patch : 168 OK, zéro KO, huit CP. Repos 30 frames et vrai trait avec compagnon : zéro mutation/pose de placement.
Identifiants : aucun retiré ni dupliqué. tsc et diff --check verts.
Relecture adverse indépendante : RAS BLOQUANT ; aucun observer, rAF, état de trait ni travail moteur ajouté. Entrée native et Espace protégés localement, activation click unique.
Collisions : a1 6 OK / 4 KO → a2 10 OK / 0 KO, huit CP de chaque côté. La sélection et la caméra sont vérifiées sur leurs données réelles.
Banc renforcé final sur base : 10 OK / 22 KO / huit CP ; patch : 168 OK / 0 KO / huit CP.
Note héritée : une poignée globale tenue termine sur pointerup/pointercancel/blur, comme avant ; la fermeture d’onglet ne change pas ce mécanisme.
Campagne NR avant/après encore en cours ; ce document ne vaut pas livraison finale.
## Le geste de 2 minutes pour Reda
Ouvrir Actions→Préférences, parcourir Pression et lissage puis Contrôles gestuels ; revenir avec ‹ et Échap, changer gaucher puis classique, ouvrir ⓘ et son détail dans l’Aide. Régler le délai puis réinitialiser ; vérifier que les contrôles et leurs valeurs suivent.
