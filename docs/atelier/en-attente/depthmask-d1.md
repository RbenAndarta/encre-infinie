# Correctif « depthMask » (bug préexistant de D1) : EN ATTENTE DE GARDE (01/10, pause)

Patch : `depthmask-d1.patch` (sha256 6b323bad…dd8e, base 580c735, s'applique sur 9a3b22f avec un décalage de 4 lignes ;
fichier neuf `bancs/banc-masque-profondeur.mjs` ; leçon n°196 dans le patch — renuméroter si besoin). Implémenteur :
impl-d3 (worktree `.claude/worktrees/agent-a76a6d3bd48773c87`). **Pas encore relu par une garde** (pause).

## Le défaut (confirmé par garde-d1 lors de la garde de D3′a)
Quand le DERNIER draw d'une frame laisse `depthMask` faux (trait doux D1, chunk sous Alpha Lock, glissement), le clear
de profondeur de la passe suivante ne porte pas (n°173) : toute l'encre du champ échoue contre sa profondeur périmée
et passe au papier. Une frame ordinaire n'est pas touchée (le navigateur re-vide après chaque composition), mais :
toute frame PILOTÉE (bancs), la frame qui suit un EXPORT PNG lancé d'un clic, et la capture de l'API
(`repeindreApresCapture`) perdent l'encre. Avec D3′a, la bascule direct ↔ composite la ferait clignoter.

## Le correctif
Un runner `prerender` de Pixi pose `r.state.set(ETAT_PASSE)` (`depthMask` vrai, un `new State()` créé une fois) à
CHAQUE `renderer.render` : le clear de profondeur porte toujours, quelle que soit la passe. Ferme la classe (3ᵉ site
de la n°173) ; `ETAT_CAPTURE` et `ETAT_CLEAR_PROFONDEUR` deviennent redondantes (laissées).

## Mesures de l'implémenteur
banc:masque-profondeur : base 9 OK · 4 KO (papier 240 en frames pilotées, après export, seconde passe) ; patché
13 OK · 0 KO · 7 contre-preuves. Non-régression : couverture-pixi 15/0 (+ composite), couverture-geste 54/0, ruban-vif
A 5/0, opacite-zoom 60/0, couverture-temoin identique au pixel. Coût de frame : pas d'écart mesurable.

## Pour reprendre
Garde bloquante (garde-d1 a le contexte), puis commit ; ENSUITE seulement D3′a (`d3a-tuiles-calque.md`).
