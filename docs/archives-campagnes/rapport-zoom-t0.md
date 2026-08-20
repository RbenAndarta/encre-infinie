# T0 — l'oracle du zoom profond (rapport au fil de l'eau)

Branche `vague10-theme`, mesures prises contre un worktree jetable à `091a423`
(port 5211), Chrome headless 1200×800, `?seed=1` / `?seed=8000`.
Périmètre respecté : `bancs/banc-zoom-profond.mjs` (neuf) + 1 ligne de
`package.json`. **Aucune ligne de `src/`.**

## Livrable

- `bancs/banc-zoom-profond.mjs` — 40 cas OK, 0 KO, **5 contre-preuves, toutes
  tombées**. Reproduit à l'identique sur 4 exécutions consécutives.
- `package.json` — `"banc:zoom-profond": "node bancs/banc-zoom-profond.mjs"`.
- `npm run build` — VERT (tsc + vite), y compris avec les diffs en cours d'un
  autre agent dans `src/tessellate.ts` et `src/transverse.ts`.

## Les trois enveloppes mesurées AUJOURD'HUI (le mur, par régime)

| régime | E_pan1 | E_pan40 | E_bord | E_structure |
|---|---|---|---|---|
| direct | 10^4 | 10^4 | 10^5 | 10^7 |
| composite (multiply) | 10^4 | 10^5 | 10^5 | 10^7 |
| `?legacy=1` | 10^5 | 10^6 | 10^6 | 10^8 |
| farMode (`?seed=8000` dézoomé) | 10^5 | 10^6 | 10^7 | 10^7 |

## Ce que la mesure a ajouté au dossier

1. Le compositeur **en MULTIPLY** rend le même bord que le direct à 0,064 px
   près — §3 du doc ne l'avait mesuré qu'en `normal`.
2. La dérive d'un cran de zoom ×10 vaut 3,5–6,5 px **à tous les paliers de
   l'enveloppe**, stable de 2 à 190 frames : ce n'est ni du f32 (qui croîtrait
   ×10 par décade) ni un transitoire de recuisson.
3. L'enveloppe dépend de l'offset local : pan (0,0) rend UNE décade de plus.
4. E_bord > E_pan1 dans les quatre régimes : la position survit à la commande.

## Non établi

- Contre-preuves §4.2 n°2/3/4 (sabotage du ré-ancrage, du clip, du rayon baké) :
  exigent le code de T2/T3.
- Ratios > 10^15 : `MAX_ZOOM = 1e15` (`src/camera.ts:45`) les rend inatteignables
  au socle 1.
