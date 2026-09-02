# Vague 11 — durcissement

> Ouverte le 2026-08-02, après la revue statique Codex (4 rapports,
> `codex-review/`) et deux passes de garde adverse. Décision de cap de Reda le
> même jour : **le gate manuel d'abord, la vague 11 ensuite**.

## Pourquoi ce document existe

Les quatre rapports Codex annoncent **82 constats**. Ce chiffre est trompeur :
les vingt « sharp edges » reformulent en langage de contrat les quinze « high »
du premier rapport, et les « insecure defaults » recouvrent largement les mêmes
sites de persistance. **Le nombre de causes racines distinctes est de huit à
dix.** Ce document les tient, et rien d'autre.

Deuxième raison : la revue est bonne mais pas infaillible. Sur les deux constats
vérifiés à la main le jour même, **un était juste et l'autre à moitié faux** —
H2 affirmait que `flushNow()` s'acquitte avant le commit, alors qu'elle attend
bien `tx.oncomplete` ; le vrai défaut est ailleurs (cf. 11A-2). Rien n'entre en
tranche sans avoir été rouvert dans le code.

## Le découpage : 11A puis 11B

**11A — les filets.** Aucune refonte, quelques tranches, et ça éteint le risque
de perte de données. C'est ce qui doit passer en premier.

**11B — la machine à états des gestes.** Le vrai chantier : le diagnostic dit
« six drapeaux indépendants au lieu d'une machine à états », et c'est exact.
C'est de la même nature que `moteur-ordre` — une grandeur mal découpée qui
produit des bugs depuis des mois — donc **ça exige son plan écrit avant sa
première ligne**, et ça se fait APRÈS que le gate ait fini de bouger le code.
Estimation honnête : cinq à six tranches, avec un risque de régression réel sur
des comportements que Reda vient de valider.

---

## 11A — les filets

### 11A-0 — L'enregistrement suspendu se voit ✅ FAIT (2026-08-02)

Constat ID-02. Trois sites éteignaient `persist.enabled` ; **un seul est
délibéré** (le mode banc `?seed=`). Les deux autres sont des pannes, et elles
étaient muettes : un `console.warn`, un bouton Galerie grisé, un canevas
parfaitement utilisable. Livré : bandeau persistant `#sans-sauvegarde`, armé aux
deux sites de panne, avec export immédiat et rechargement. Six volets de banc,
dont deux contre-preuves.

**La garde a trouvé que mon correctif était invisible là où il comptait** —
masqué par la liste blanche du plein écran, sous le bandeau de rejeu (même
`top`, z-index supérieur) et sous la Galerie (même z-index, plus loin dans le
DOM, donc gagnante) — c'est-à-dire précisément à l'endroit où sa seconde cause
se déclenche. Corrigé : liste blanche, z-72, un occupant par voie. **Leçon
n°93.**

### 11A-1 — Les trois pannes de persistance encore MUETTES ✅ SOLDÉE (2026-09-02, campagne de finalisation)

**Bilan chiffré** (banc `npm run banc:pannes`, 26/26, joué ROUGE sur l'arbre nu : 8 OK · 17 KO) :
- **(a)** était DÉJÀ fermée avant cette tranche par 11A-0/11A-2 (`Lot`, `abort`/`error` écoutés,
  `reprendre()` réinjecte dans `dirty`) — la ligne ci-dessous est périmée ; rejouée par
  `banc:ecriture-refusee` 19/19 (65/65 traits sur le disque, bandeau vu puis retiré).
- **(b)** `transaction()` qui jette : avant 1 `pageerror` non rattrapé, bandeau jamais vu, aucune
  reprise ; après 0 `pageerror`, bandeau vu puis effacé, 1 réouverture, 30/30 sur le disque.
  Connexion morte pour de bon : avant 2 `pageerror` par cycle et `lastWriteAt` qui avançait de
  4 431 ms sur des écritures inexistantes ; après 0 `pageerror`, bandeau FATAL « Enregistrement
  suspendu — … Exporte-le, puis recharge », `lastWriteAt` figé au bit, réouverture bornée à UNE.
- **(c)** ouverture bloquée : avant promesse pendue (> 8 s) et `galerie().occupe = true` à vie, ou
  application qui ne démarre pas ; après promesse réglée (`OuvertureBloquee`), `occupe` retombe,
  bandeau fatal nommé, l'app démarre et dessine sans persistance.
Reste nommé : `flushNow()` sous connexion perdue résout en silence puis `init(autre)` vide `dirty`
(≤ 800 ms de traits perdus si une bascule de document tombe sur une connexion morte) ; 11A-2 :
`lastWriteAt` non restauré par `reprendre()` sur abort.

*(texte d'origine conservé ci-dessous)*

Le bandeau ne couvre que les deux sites qui posent `persist.enabled = false`.
La garde en a trouvé **trois autres par lesquelles l'écriture cesse sans que
rien ne s'éteigne ni ne parle**. Toutes vérifiables dans `src/persist.ts`.

| # | Où | Ce qui se passe |
|---|---|---|
| **a** | `persist.ts:463-492` + `schedule()` | L'écriture **débouncée** — celle qui tourne toutes les 800 ms pendant qu'on dessine — n'attache **ni `onerror` ni `onabort`**. `flushNow()` en attache, pas elle. Et `flush()` vide `dirty` **immédiatement**, avant le commit. Une transaction refusée (quota — risque réel : le disque de Reda était à 97 % ce jour-là) perd ses écritures, les ids ont déjà quitté la file de reprise, rien n'est réessayé, rien n'est journalisé, `enabled` reste vrai. |
| **b** | `persist.ts:483` | `db.transaction()` lève `InvalidStateError` en synchrone si le navigateur a fermé la connexion — et **aucun `onversionchange`/`onclose` n'est posé** (`persist.ts:88-99`). Le jet part d'un `setTimeout` : exception non rattrapée, et le trait suivant reprogramme et rejette à nouveau. Boucle. |
| **c** | `persist.ts:88-99` | `openDb` n'a **pas de `onblocked`**. Un second onglet tenant une version antérieure → ni `success` ni `error` : la promesse ne se règle **jamais**. Au démarrage c'est un `await` de top-level : l'évaluation du module se suspend pour toujours, le `catch` ne s'exécute pas, `suspendreSauvegarde` non plus, et les ~5 000 lignes suivantes non plus. **La variante la plus vicieuse : elle touche le cas que le bandeau NOMME.** À la bascule, elle laisse en plus `occupe = true` pour toujours → Galerie ouverte et non refermable. |

C'est ce trio qui doit passer en premier : il vide de sa substance la promesse
« désormais une panne se voit ».

### 11A-2 — La persistance s'acquitte avant le commit

Constat ID-01, **vérifié et nuancé**. `flushNow()` attend bien `tx.oncomplete`
(le commentaire du code l'explique) et résout **identiquement** sur `error` et
`abort` — choix délibéré et documenté, avec la copie `.encre` comme contrôle
compensatoire. Le vrai défaut est dans `flush()` : `dirty.clear()`,
`lastWriteAt` et `traitsEcrits++` sont écrits **synchronement**, avant que la
transaction aboutisse. Correction : ne retirer de la file et ne compter qu'après
`oncomplete` ; réinjecter sur `abort`.

### 11A-3 — Les entrées ne sont pas bornées

H5, H6, H7, VA-06, VA-07, ID-06. `.encre`, liens par hash, valeurs IndexedDB :
validés en **forme**, pas en **magnitude**. Un repère à `1e308` accepté au
chargement déclenche un rebasage O(nombre de traits) sur un simple clic. Une
ancre de guide extrême produit une bbox non finie qui empoisonne l'index
spatial. Correction commune : une validation de **domaine** au sink, pas
seulement `Number.isFinite`.

### 11A-4 — Verser le harnais de banc au dépôt

Contre-proposition au constat H15. Codex lit `package.json`, n'y trouve pas de
runner, et conclut à l'absence de filet. C'est passer à côté de la méthode : ce
projet a produit 92 leçons et attrapé des défauts qu'aucune suite unitaire
n'aurait vus. **Le vrai manque est plus étroit : les bancs ne sont pas
commités.** Ils vivent dans des scratchpads de session et meurent avec elles —
le harnais Playwright a été reconstruit de zéro le 2026-08-02. Le correctif
n'est pas « ajouter Vitest », c'est **verser `banc/lib.mjs` et les scénarios au
dépôt** pour qu'ils se rejouent contre un diff futur.

### 11A-5 — Les trois contradictions documentaires

Ni du code ni de la sécurité : de la **vérité**. La méthode entière repose sur
le fait que ce qui est écrit est vrai.

| `CLAUDE.md` affirme | Le code fait |
|---|---|
| « chunks limités au visible, mémoire bornée » | les chunks historiques restent dans la map et sont parcourus à chaque layout |
| « rebase O(1) » | parcourt et modifie **tous** les traits, dans le ticker |
| « Échap = sortie universelle » | ne termine ni le dessin ni l'effacement |

Soit le code rejoint la promesse, soit la promesse rejoint le code. Les deux se
corrigent vite, et laisser l'écart est ce qui coûte le plus cher.

---

## 11B — la machine à états des gestes

H1, VA-04, VA-08 à VA-11, SH-01, M1. **La seule famille qui coûte des données
pendant qu'on dessine.**

Le cas prouvé au code : l'opération de gomme n'est poussée dans l'historique
qu'à **un seul endroit**, `handlePointerUp` (`main.ts:11160`). `abortGestures()`
— le chemin des sorties anormales, `pointercancel`, `blur`, relâché hors canvas
— pose `erasing = false` **sans pousser l'op**, puis appelle `endStroke()` qui
sort immédiatement sur `if (!drawing) return`. Les traits sont déjà supprimés et
persistés. Rattrapage partiel : `eraseHits` n'est pas vidé, donc la gomme
suivante les emporterait dans son op — mais un rechargement ou un changement de
document entre les deux les perd définitivement.

Même famille, autres sites : l'opacité de calque est mutée en direct et
historisée sur une seule sortie ; le registre tactile survit au `blur` ; le
glisser de rangée n'a pas de sortie globale ; le passage à deux doigts n'annule
que le dessin et laisse `erasing` actif avec une portée perdue.

**Cause racine unique** : six drapeaux indépendants, un propriétaire sentinelle,
et un prédicat `gestureActive()` qui omet le texte, les ajustements, l'opacité
et les gestes DOM. La correction est une union discriminée avec `canStart`,
`finish(reason)` et `canMutateDocument` — pas une rustine par site.

---

## Ce qui est écarté, et pourquoi

- **`window.__encre` livré en production** (M7, SH-07). Vrai en principe. Mais
  l'application est locale, sans compte ni serveur : l'« attaquant » est
  quelqu'un qui exécute déjà du code dans la page. Coût réel du correctif : un
  drapeau de build. À faire, sans urgence.
- **Accessibilité** (H14, M8). Genuinement importante **si le produit sort**.
  À faire **tôt** malgré tout : elle coûtera dix fois plus après cinquante
  tranches d'UI de plus. Tout nouvel élément livré depuis le 2026-08-02 est
  opérable au clavier par construction.
- **CSP** (L1). Dépend d'une configuration d'hébergement qui n'existe pas
  encore.

## Défauts PRÉ-EXISTANTS relevés en chemin, non introduits, non corrigés

- **`#toast` et `#rejeu-bandeau` se superposent** au pixel près. Ils étaient
  tous deux à `top: 56px` avant le 2026-08-02 ; ils sont désormais tous deux à
  `104px` quand le bandeau d'alerte occupe la voie haute. Le défaut est déplacé,
  pas élargi.
- **Le pincement trackpad zoome la PAGE sous Chrome** dès que la cible n'est pas
  le canevas (`nav.ts:92` sort avant `preventDefault`). Safari est couvert par
  le `gesturestart` global, pas Chrome. Vrai pour tous les popovers ; nouveau
  seulement en ce qu'une surface permanente existe maintenant.
- **Zone morte de dessin.** Le bandeau capte les pointeurs (il a des boutons) et
  ne se ferme jamais par décision : 640×48 px de canevas deviennent
  indessinables pour la session. **Arbitrage pour Reda**, pas défaut — mais il
  lui appartient.
