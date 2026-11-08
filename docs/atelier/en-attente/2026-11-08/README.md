# Travaux EN VOL au 08/11 ~18:10 — arrêt sur la limite HEBDOMADAIRE du compte (reprise le 14/11 à 8 h)

Tout ce qui suit est HORS de vague10-theme (pointe = 6cf1c19 au moment de l'arrêt ; src = bfd3736).
Les `*.diff` sont les COPIES DE TRAVAIL des agents à l'instant de l'arrêt, comparées à leur base nommée
(appliquer avec `git apply -p1` sur une archive de cette base). Les `*.patch` sont les derniers patchs
RENDUS par les agents (base dans le nom).

| Chantier | Où on en est | Fichiers |
|---|---|---|
| a89b — correctif G3a « le rite d'origine translate la séance » (défaut MAJEUR hérité) | garde RAS + 1 mineur (frontière selLassoWorld : retrace garde la zone tenue, reciblage Sélection après rite = refus nommé) + trou de banc (cas Sélection/Aplat à travers un rite, sabotage ox/oy) → l'agent intégrait. Delta exact sur la tête : `lead-rite-sur-tete.patch` | `lead-rite-sur-tete.patch`, `a89b-rite2-sur-6e286c7.diff` (WIP) |
| a89b — G3c-3 v2 (chevrons + vol de cadrage, aperçu sans camera.dirty, vouvoiement, garde du 2ᵉ pointeur) | garde RAS + 1 mineur (la garde du 2ᵉ pointeur devient captante si le relâché est perdu → blur = degradeAbandonnerSaisie, posé souris = abandon de l'ancienne saisie souris) | `a89b-g3c3-v2.patch` (sur rite), `a89b-g3c3b-sur-6e286c7.diff` (WIP) |
| t4 — image-T8b-2 (le menu Ajustements sur les photos) | passe 2 de garde RAS + 1 mineur : en vue DENSE une capture pendant un aperçu lit la tuile de l'aperçu → niveauImageTuile doit prendre entreeEngagee(s) sous capture, cas X-dense + contre-preuve | `t4-image-t8b2-passe2-sur-6cf1c19.patch`, `t4-t8b2-v-sur-6cf1c19.diff` (WIP, peut contenir le mineur) |
| t4 — A100 (vue proche vide après téléport, CPU ×6) | traque commencée (banc rouge d'abord) | `t4-a100-sur-6cf1c19.diff` (WIP) |
| colordrop — A99 a1 (tuiles du champ lointain PAR NŒUD, plomberie inerte, invalidate(nd,…) obligatoire, clear(0) au rite) | codé, tsc vert, banc a99-invalidation vert direct+legacy, etage neutre, banc:api sans régression ; boucle R3 10/10 OK (arc partiel non reproduit) ; rebase sur 6cf1c19 fait → à envoyer en GARDE (garde-colordrop) | `colordrop-a99a1-sur-6cf1c19.patch`, `colordrop-a99a1c-sur-6cf1c19.diff`, `colordrop-a99-conception.md` (décisions R1 § 5-6) |
| a39 — coupe exacte 3c (boîte = encre visible) | coût mesuré +30 à +45 % (objectif ≤ +20 %) → budget par relâché à étendre aux coûts fixes (points axiaux, grille), 3 000 / 1 500 par appel, repli compté ; à rebaser sur la tête | `a39-t3c-v3-sur-6463f31.patch`, `a39-c3-sur-6463f31.diff` |

Ordre de reprise conseillé : (1) A99 a1 en garde ; (2) a89b finit rite + G3c-3 v2 → commit sans nouvelle passe ;
(3) t4 finit le mineur T8b-2 → commit ; (4) a39 3c coût ; (5) t4 A100 ; puis G4…G9, T8d/T9 image, A99 a2.
