---
name: encre-lecons-avant-chantier
description: OBLIGATOIRE avant tout chantier moteur/rendu Encre Infinie — lire docs/lecons-erreurs.md (35 leçons) ; les pièges méta qui ont coûté le plus cher
metadata: 
  node_type: memory
  type: feedback
  originSessionId: 35cdb12d-8af9-4763-b63c-f84828d0d97f
---

Avant TOUT travail moteur/rendu sur Encre Infinie : lire
`docs/lecons-erreurs.md` (registre vivant, 35 leçons au 2026-07-18) et le
METTRE À JOUR à chaque bug corrigé — Reda y tient explicitement (« des
erreurs à ne plus reproduire »).

**Why:** la session tranche D a montré que les régressions viennent presque
toujours d'un piège DÉJÀ consigné (leçon n°34 = récidive de la n°9) ou d'un
pattern méta répétable.

**How to apply:** vérifier chaque conception contre ces patterns méta :
1. Jamais de fondu/transparence par alpha sous depth test (le trait
   translucide écrit sa profondeur → troue ce qui est dessous) → tramage
   Bayer + discard (leçon 35).
2. Un travail de fond ne doit jamais être annulé par un effet de bord de
   son propre déroulement → router les conflits, pas annuler (leçon 33 —
   sinon famine silencieuse, LOD figé).
3. Tout objet ajouté à la scène APRÈS le layout de la frame doit être
   positionné à la création (leçons 9/34 — sinon 1 frame au transform par
   défaut = fantômes).
4. Un chemin de rendu approximatif ne doit JAMAIS s'afficher à une échelle
   où son approximation ment (leçon 31 — tuiles bbox/sous-échantillonnées
   réservées au champ lointain).
5. Tout travail différé se budgète PAR LE TEMPS, deadline en tête
   d'itération, y compris les chemins continue/skip (revue hot-path-guard).
6. Tout ce qui est annulable/abandonnable doit libérer ses ressources GPU
   (textures de job, geometry des chunks — mesh.destroy() seul ne détruit
   pas les buffers).
7. Sous-échantillonner sans compenser la masse perçue = rupture visuelle
   (leçon 29, ×√N).
Lié : [[encre-debug-transitoires]], [[encre-tranche-d-bilan]].
