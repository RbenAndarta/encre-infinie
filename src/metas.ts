/**
 * LA TABLE DES MÉTAS DE LA FAÇADE, ET RIEN D'AUTRE.
 *
 * ⚠️ CE MODULE EST MINUSCULE EXPRÈS, ET IL N'A AUCUN MOTEUR. Il ne contient que
 * la constante ci-dessous et son type, pour que les TROIS surfaces qui doivent
 * en dériver puissent l'importer sans s'importer l'une l'autre : `persist.ts`
 * (le disque), `encre.ts` (le format natif `.encre`, qui ne sait RIEN du moteur
 * et doit le rester) et `main.ts` (les deux chemins de remplacement de
 * document). Avant l'extraction, `encre.ts` aurait dû importer `persist.ts`
 * pour la lire — c'est-à-dire tirer IndexedDB dans un module dont toute la
 * valeur est d'être relisible par un programme qui n'est pas cette
 * application ; les six sites énuméraient donc les clefs à la main, et le
 * constat I4 de la revue de branche est né de là.
 */

/**
 * LES MÉTAS DE LA FAÇADE (API interne, sous-projet 1) — UNE TABLE, et tout ce
 * qui les lit, les écrit, les vide et les reprend en DÉRIVE.
 *
 * ⚠️ ELLE EXISTE POUR NE PAS FAIRE LA TREIZIÈME COPIE D'UN MOTIF. Chacune des
 * douze surfaces de `persist.ts` (`camera`, `layers`, `groups`, `background`,
 * `bookmarks`, `guides`, `texte`, `grain`, `noeuds`…) a payé son champ privé,
 * son `mark*`, sa lecture dans `init`, son entrée dans `Lot`, sa reprise, son
 * garde dans `rienAEcrire` et son écriture dans `flush` — sept endroits à tenir
 * d'accord, et l'histoire de ce fichier-là est celle des fois où l'un des sept a
 * été oublié (les guides et le texte y ont laissé leur drapeau `*Sale`, la
 * table des nœuds sa reprise). La façade en ajoute trois : les faire passer par
 * une table les fait passer par les sept endroits À LA FOIS, ou par aucun.
 *
 * T8 n'en posait qu'une, `objets`. T9 y ajoute `style` (le kit de presets) et
 * `promptCanevas` (le prompt système propre au canevas) EN CHANGEANT CETTE
 * LIGNE, ET RIEN D'AUTRE — la promesse de T8 tenue, et vérifiée : les sept
 * endroits (le champ privé, `markMetaApi`, la lecture d'`init`, sa remise à
 * zéro, l'entrée du `Lot`, la reprise, `rienAEcrire`, le flush) itèrent tous
 * sur cette constante ou sur la `Map` qu'elle gouverne.
 *
 * ⚠️ CLEFS PUREMENT ADDITIVES, sans bump de `DB_VERSION` : un document écrit
 * avant ce diff n'en a aucune, `init` lit `undefined` et rend `null`, et la
 * relecture est identique au bit à ce qu'elle était.
 *
 * ⚠️ `undefined` VEUT DIRE « EFFACE LA CLEF », comme pour les guides et le
 * texte — un registre vidé ne doit pas laisser sa méta derrière lui. C'est la
 * PRÉSENCE dans la `Map` qui dit « à écrire », jamais la valeur.
 */
/**
 * ⚠️ CE QUE LA QUATRIÈME CLEF DONNE À L'API, ASSUMÉ PLUTÔT QUE TACITE
 * (ruling 14). `selections` (tas 2, A19 — les zones nommées) rejoint la table
 * plutôt que de payer un quatrième couple de champs privés : c'est une donnée
 * du même genre, une liste que `persist.ts` transporte sans jamais
 * l'interpréter. Mais `CleMetaApi` est le type des métas de la FAÇADE
 * (`src/api/hote.ts`) : y entrer rend `selections` lisible ET écrivable par
 * `hote.lireMeta` / `hote.ecrireMeta`. C'est VOULU — une zone nommée est
 * précisément ce que le tas 3 veut faire désigner par un modèle (« retouche la
 * zone du toit »), et l'y cacher aujourd'hui obligerait à l'y remettre demain.
 *
 * ⚠️ ET L'ÉCRITURE EST CÂBLÉE (constat I6). `hote.ecrireMeta` (`src/main.ts`)
 * écrit la méta et le disque PUIS recharge le modèle de `src/selections.ts` et
 * redessine la liste : sans ces deux appels, le prochain `enregistrerZones()`
 * — un simple rebasage suffit — réécrirait la liste depuis un modèle périmé et
 * annulerait l'écriture de la façade en silence. Personne n'écrit encore
 * `selections` par cette porte ; elle est sûre avant de servir, parce que c'est
 * la première que le tas 3 poussera. Le prix qui, lui, était déjà payé : un
 * appel d'API mal formé peut abîmer la liste sur le disque, et c'est la
 * relecture défensive de
 * `chargerSelections` (`src/selections.ts`) qui l'absorbe au chargement
 * suivant — elle rend des avertissements, jamais une exception.
 */
export const CLES_META_API = ['objets', 'style', 'promptCanevas', 'selections'] as const
export type CleMetaApi = (typeof CLES_META_API)[number]
