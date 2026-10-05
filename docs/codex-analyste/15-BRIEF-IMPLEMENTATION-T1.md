GO T1 — « la prose part » : tu IMPLÉMENTES ton plan 16, en deux livraisons. Je suis le lead : je relis, je fais passer la garde et je committe. Toi, tu ne committes JAMAIS.

## 0. Où travailler (règle de Reda, non négociable)

- Travaille UNIQUEMENT dans le worktree `__WT__` (détaché sur __SHA__ = T2 committé, « tout panneau tient dans l'écran »). Un lien `node_modules` y est déjà posé : ne le committe pas et ne le supprime pas.
- Ne touche JAMAIS l'arbre principal `/Users/redabenlaid/Bureau - MacBook Air de Reda/endless paper` : Reda regarde 5173, et la dernière fois le HMR lui a cassé l'interface.
- Tes serveurs tournent sur le port 4199 seulement (jamais 5173, 4180 ni 7331), lancés depuis le worktree. Chrome en headless seulement. Tue par PID, jamais de pkill large.

## 1. Périmètre

C'est ton plan 16, SAUF le vocabulaire (les 74 entrées du CSV), qui part dans la tranche suivante T3+T5 avec les composants communs.

Exception : quand une décision RACCOURCIR / LECTURE / CONVERTIR réécrit un texte, écris-le directement en français d'artiste, sans jargon. Ne renomme rien d'autre.

### Livraison T1a — Préférences en rangées à la Procreate

C'est la plus visible : fais-la d'abord et rends-la seule.

- Les 9 rangées dans l'ordre de ton plan (Apparence › … Réinitialiser), avec des sous-pages : retour ‹, focus, Échap.
- Modèles, ids, valeurs d'usine et persistance conservés.
- Aucun paragraphe dans le panneau.
- Composants minimaux, réutilisables par T3, rangés à UN endroit (CSS dans index.html, et un petit module TS si nécessaire) :
  - `rangee` : libellé à gauche, contrôle ou valeur et › à droite ;
  - interrupteur ;
  - bulle ⓘ : deux lignes au plus, accessible au clavier et au toucher (pas de `title` seul), aria correct ;
  - sous-page.
- Les détails déplacés vont dans l'Aide (section atteignable depuis la ⓘ).
- T2 fait tenir les panneaux dans l'écran (`src/placement.ts`, ResizeObserver). Un changement de sous-page change la taille : vérifie que le panneau se repose sans saut et sans boucle. N'observe jamais `style` ni `data-pointe` d'un panneau posé.

### Livraison T1b — le reste du tableau

- Lignes 8-97 hors Préférences : applique chaque décision.
- Toasts au premier geste là où tu l'as prévu.
- Les pertes actives (export SVG/PDF gomme/doux, rejeu, sauvegarde suspendue, panne graphique, palettes illisibles, glyphes manquants) restent VISIBLES avant validation.

## 2. Invariants (le protocole du projet, docs/protocole-modif.md)

- Rien dans le chemin pointeur→pixel :
  - pas de listener réinstallé au changement de sous-page ;
  - pas de lecture de layout au pointermove ;
  - pas d'observateur qui tourne pendant un trait.
- À préserver :
  - les ids et `.ouvert` ;
  - le premier geste sur le canvas consommé à la fermeture d'un panneau ;
  - rowdrag ;
  - le compagnon couleur ;
  - le placement T2 et le Studio UI-2 ;
  - l'onglet des palettes reconnu par son id (palette.ts:2817), pas par son texte ;
  - le protocole des préréglages d'ajust.ts:2900.
- Toasts de refus ou de sûreté conservés, en live/alert.
- Remplis l'auto-checklist des 6 classes (§2 du protocole) dans ton compte rendu.

## 3. Bancs

- `bancs/banc-prose.mjs` : ton harnais t1-prose porté dans le dépôt, avec `npm run banc:prose`. Il doit être ROUGE sur __SHA__ (≈66/138) et VERT sur le patch, avec les témoins de sûreté. Les contre-preuves (phrase injectée → refus) doivent tomber.
- Adapte les bancs dépendants de ta liste de risques (p0b:525,537 ; ui-studio:711,1075,1099 ; texte:801,892,903 ; symetrie-profonde:1116 ; effets-zoom:335,345) en testant le NOUVEL endroit de l'information (toast, ⓘ, Aide). N'affaiblis JAMAIS une assertion de sûreté.
- Non-régression, sur __SHA__ et sur le patch : banc:panneaux (droitier et gaucher), ui-studio, ui-p0b, drag-rangees, texte, filet-toast, contexte-perdu, et ceux que touche ton diff. Donne les chiffres des deux côtés.
- Captures AVANT/APRÈS avec `bancs/atelier/visite-ui.mjs` (port 4199), à 1320×840 et 1470×800. Pour T1a : Préférences et ses sous-pages. Pour T1b : Partager, Information, Aide, Ajustements, Repères, Guides, Texte, Galerie.

## 4. Rendu

Pour chaque livraison, écris dans `codex analyste/` un compte rendu : `17-T1A-LIVRE.md`, puis `18-T1B-LIVRE.md`. Il contient :
- les fichiers touchés et le diff --stat ;
- la checklist des 6 classes ;
- les chiffres rouge → vert et les contre-preuves ;
- les chemins des captures ;
- ce qui reste ou ce que tu as écarté, avec la raison ;
- le geste de 2 minutes pour Reda (où regarder, quoi toucher).

Quand T1a est rendue :
- fige-la dans l'INDEX du worktree : `git add -A -- . ':!node_modules'` (sans committer) ;
- écris aussi `codex analyste/preuves/t1a.patch` : `git diff --cached --binary` ;
- puis ENCHAÎNE sur T1b dans le même worktree, sans attendre ma relecture.

Ensuite, T1b est le diff non indexé (working tree contre index) : n'indexe plus rien, et je les séparerai ainsi. Si je te demande des corrections sur T1a, elles passent avant T1b et tu ré-indexes T1a corrigée.
