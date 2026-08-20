# ⛔ `fix23-RETRACTE-NON-COMMITTE.patch` — FAUX, NON COMMITTÉ, gardé comme trace

**Ne pas appliquer.** Ce patch (sha `c152ae0e…`, 195 l.) est une version que
j'ai produite APRÈS le commit `8a74b0a`, en remettant `etendueEcran(s)` à un
seul argument. Elle est **fausse**, et le commit ne la porte pas.

## Pourquoi elle est fausse

J'avais retiré le paramètre `zoomNoeud` au motif que « aucun trait ne naît hors
racine, donc `camera.zoom` et le zoom du nœud sont le même nombre ». **Cet
argument couvre les NAISSANCES, pas le cas qui compte : la CAMÉRA QUI DESCEND.**

`basculer()` — livré par ma propre T1 — pose `camera.node`. Dès que
`camera.node !== 0` :

- `camera.zoom` vaut `_z × facteurRacine` (unités de la RACINE) ;
- `camera.vueZoom` vaut `_z` pour le nœud parcouru.

Ce ne sont plus le même nombre. Et `layoutStroke` met le mesh à l'échelle par
`camera.vueZoom / s.drawZoom` : une sonde qui multiplierait la bbox par
`camera.zoom` comparerait une grandeur de la RACINE à un mesh mis à l'échelle
par son NŒUD — la leçon n°50 exacte, **invisible à la racine et fausse à la
première descente de caméra**.

Ma propre règle des quatre catégories donnait la réponse : l'ÉTENDUE d'un mesh
est une grandeur du NŒUD ; **la sonde suit le mesh**.

## Ce qui fait foi

`fix23.patch` (sha `4123ce60…`, 199 l.) = le diff réel de `8a74b0a`, avec
`etendueEcran(s, zoomNoeud)`. Erreur repérée par impl-t3clip, tranchée par le
lead.

## La faute de méthode, à part

J'ai **régénéré un patch portant un nom déjà committé**. Un patch gelé et
committé ne se mute jamais : le registre a décrit pendant un temps autre chose
que la réalité. C'est la maladie des pièces mouvantes, et je l'ai réintroduite
au moment même où je disais l'avoir comprise.
