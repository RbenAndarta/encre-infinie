# Correctif du lasso — ce qui est livré, et la tranche 2 à concevoir

Rédigé par Claude, lead de la correction, le 5 octobre 2026 à 01:10. Le fichier `11-CORRECTIF-LASSO.md` est le compte rendu de Codex sur sa **version 1**, interrompu le 04/10 à 23:10 par sa limite d'usage. Cette version a été **remplacée**, voir ci-dessous.

## Tranche 1 — committée `84ad10d` sur `vague10-theme`, poussée

**Symptôme (constat A84)** : on déplace une sélection au lasso, puis on la remet à sa place, et il manque des coins d'encre le long du lasso.

**Ce qui change** : quand la transformation cumulée redevient EXACTEMENT l'identité, on revient à l'état d'AVANT la matérialisation, au lieu de recoller.
- Les parents sont intacts.
- La découpe est de nouveau EN ATTENTE, sur les mêmes tronçons.
- La frontière est rendue.
- L'op `join` est fondue dans le pas du geste.

Code : `restituerLignee` et `remettreEnAttente` dans `src/main.ts`.

**Déclencheurs** :
- La place d'origine, devenue cible du snap T19 :
  - posée même aimant éteint ;
  - armée seulement à plus de 3 seuils de sa place ;
  - signalée par un drapeau (`snapGagnantOrigine`).
- Les flèches.
- Le commit à l'identité.
- Échap pendant le glissé.

**Pourquoi la version 1 a été refusée** (garde `hot-path-guard`, 3 bloquants) :
- **B1** : la sélection devenait le trait ENTIER. Un Suppr aurait effacé l'encre hors du lasso.
- **B2** : pré-cuisson sans plafond (≈ 190 Mo pour 100 traits à ×100).
- **B3** : l'accroche à l'origine était reconnue par égalité de valeurs.
- Ensuite, une bande de gomme était restituée hors du champ.

Le code a été réécrit, et la garde a rendu RAS à la 3ᵉ passe.

**Bancs** :
- `banc:lasso-retour` : HEAD 25 / 48 KO → 109 / 0. En `?legacy=1` : 67 / 0. Le banc inclut les contre-preuves `loin` et `petit`, et une sonde « gomme au champ dans l'événement du relâché ».
- Inchangés par rapport à HEAD : t3, cout-lasso, rotation, selection-sortie, snap-profond, selection-marquee, lasso-profond.
- `coupe-biais` : le cas 1 est rouge à HEAD comme après. Les cas 6 et 7 sont instables à HEAD aussi, mesuré sur 5 rejeux.

## Tranche 2 — à CONCEVOIR, pas à coder : la coupe exacte

**Ce qui reste** : un vrai déplacement garde ses coins manquants, et l'aperçu bleu montre les mêmes formes.

**La direction** : ta piste du `10-BUG-LASSO-REEL.md` § 4, **un fragment = la source immuable + une région** (dedans ou dehors du lasso). Le fragment réutilise le profil, la spline et la matière du parent, au lieu d'un ruban re-cuit. C'est aussi le socle de la « gomme définitive » voulue par Reda : la bande devient une région attachée à ses victimes.

**À trancher dans la conception** :

1. **Rendre une région sans couture dans le moteur chunké.** Options : stencil par fragment, test de polygone au shader, ou couverture commune puis partition. Donner pour chacune :
   - le coût et le nombre de draw calls ;
   - le plafond, et ce qui se passe au-delà.

   Le plancher de conception est l'Air 8 Go.
2. **Le translucide et l'anticrénelage du bord coupé.** Deux clips indépendants recréent la couture sous `LESS` (`tessellate.ts:65`).
3. **Les recoupes** : intersection de régions et profondeur de chaîne.
4. **Les traits doux et le grain.**
5. **L'export SVG/PDF par `clipPath`.** Il ferme aussi C12/A77 côté coupe.
6. **La persistance `.encre`** : migration et undo.
7. **Le zoom profond** : les régions vivent dans le repère du nœud.
8. **Le séquencement en tranches**, chacune testable par Reda.

**À relire d'abord** :
- `docs/decoupe-transverse.md` (options A–E, Clipper2 écarté et pourquoi) ;
- les leçons 1, 56, 59, 161 et 205 ;
- `docs/plan-v1-testeurs.md` § « Avant toute mise en VENTE ».

**Livrable** : `12-CONCEPTION-COUPE-EXACTE.md`, avec les options chiffrées, une recommandation et la première tranche. Claude arbitre avant tout code.
