# 19 — T2 : vérification et livraison
EN COURS : sources terminées, campagnes avant/après encore en marche ; ne pas prendre ce fichier pour une livraison finale.
Branche t2-panneaux-wip ; base ac27d17, reprise f839f50. Arbre principal jamais modifié. Chrome headless, profils temporaires, builds hors dépôt, unique port 4199.
Changements : libération explicite des satellites et du compagnon ; pose sans dérive et bornée après arrondi ; curseurs Valeur rétractables ; segments internes Actions repliés ; solde Échap/rattachement avec libération de capture. IDs conservés.
Checklist §2 :
- Unités : nombres du placement en px CSS du même viewport ; aucun px de dessin/monde. Arrondi entier borné des deux côtés.
- État transitoire : ouvert/masqué/libre ; class, display, détachement, rattachement et Échap libèrent la pose. Capture et écouteurs soldés avant disparition. Barres désobservées à la fermeture.
- TDZ : callbacks de satellites exécutés après installation ; finDragFenetre initialisé avant les appels effectifs de majFenetre. Démarrage réel sans exception.
- Boucle : écritures comparées, aucun observateur de style/data-pointe ; rAF ponctuel, RO sur tailles. 30 frames stabilisées sans mutation ; sabotage périodique détecté.
- Fondu/geste : aucun fondu ni chemin d'encre modifié ; premier geste canvas consommé préservé. Compagnon : vrai trait, 0 pose/écriture/mutation.
- Vérité document/rendu : décors prouvés sur modèles + DOM (24 copies non nulles, 30 calques, ≥40 repères, 17 documents) ; pas de vérité déduite des meshes.
Garde adverse sur tout ac27d17..diff : RAS ; derniers compléments capture, visibilité et alias RAS. TypeScript et git diff --check verts.
Les onglets principaux du Hub restent rouges connus (9 px à 100 %, 117 px à 160 %) ; leur exemption est limitée à la largeur et sabotée verticalement. Aucun autre défaut n'est exempté.
Mesures provisoires : reprise f839f50 fermeture/pose rouge ; sans garde rowdrag 30 OK/2 KO/1 CP → 32 OK/0 KO/1 CP ; capture Échap 6 OK/2 KO → 8 OK/0 KO/2 CP aux deux tailles.
Compagnon avant nettoyage : 6 OK/4 KO ; après : positions conservées, aucune position cachée réécrite. __banc.placement et __encre.placement sont le même objet (mesuré).
Campagnes détaillées et captures : preuves/t2-fini ; traces de travail /private/tmp/encre-bloc7-qpb6tnv1. Table finale à compléter après fin des processus.
Un KO d'infrastructure est conservé : banc Bibliothèque interrompu par package.json absent du serveur de build ; serveur corrigé, rejeu requis. Aucun changement d'assertion.
KO préexistants constatés : Texte (empreinte Zigzag), Harmonie (parser CleDyn/CleUsine), Gomme-échelle (témoin de pilote ancien). NON JOUÉS conservés.
Le geste de 2 minutes pour Reda : ouvrir la branche servie à part, agrandir le texte à 160 %, ouvrir Guides puis faire défiler ; ouvrir Calques/Fusion en gaucher et défiler jusqu'à masquer la rangée ; détacher Couleurs/Valeur, la déplacer, appuyer Échap avant relâché, rouvrir et dessiner dessous. Titres toujours visibles, aucune commande coupée, fenêtre à sa dernière place.
