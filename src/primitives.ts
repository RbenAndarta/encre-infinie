/**
 * PRIMITIVES GÉOMÉTRIQUES — le générateur COMMUN de formes du projet.
 *
 * POURQUOI CE MODULE EXISTE. Avant lui, le dépôt produisait les mêmes formes à
 * trois endroits : les générateurs de `quickshape.ts`, son `polyPoints` privé,
 * et le `marqueePoly` de `main.ts` avec sa propre ellipse. Un quatrième
 * allait naître avec le parseur de chemins SVG de l'API. C'est exactement le
 * motif de la leçon n°66 — deux constructeurs de la même chose, un correctif
 * posé sur un seul, et la divergence est acquise sans que rien ne la signale.
 *
 * ⚠️ CE MODULE N'A PAS D'UNITÉ, et c'est sa règle de fond (leçon n°50). Ses
 * entrées et ses sorties sont des nombres dans le repère de l'APPELANT : px
 * écran pour la marquee, px de dessin pour l'API, peu importe. Il n'importe
 * ni la caméra, ni le moteur, ni un état de session, et il ne doit JAMAIS le
 * faire — un générateur qui lirait le zoom ne saurait plus servir un repère
 * profond, qui est tout l'intérêt du référentiel local.
 *
 * ⚠️ CE MODULE N'ALLOUE QUE CE QU'IL REND, ET LES VARIANTES `…Plat` N'ALLOUENT
 * RIEN DU TOUT. Les générateurs en `…Points` rendent un `number[][]` neuf, et
 * c'est tout ce qu'ils allouent. La marquee de sélection, elle, est appelée
 * jusqu'à 120 fois par seconde pendant un glisser et ne peut pas s'offrir une
 * allocation par frame : `rectPlat` et `ellipsePlat` vident puis remplissent un
 * tableau plat FOURNI par l'appelant, et rendent ce tableau-là — le tampon vit
 * chez lui, ce module ne retient rien.
 *
 * ⚠️ LES QUATRE PREMIERS CORPS SONT DÉPLACÉS DEPUIS `quickshape.ts`, PAS
 * RÉÉCRITS (leçon n°96) : pas une opération flottante, pas un parenthésage, pas
 * une constante n'a bougé. Le banc `bancs/banc-primitives.mjs` le prouve contre
 * un témoin d'empreinte relevé AVANT le déplacement, sur un `src` propre.
 *
 * ⚠️ CE QUE CE TÉMOIN NE COUVRE PAS. Les fonctions ajoutées ensuite (P2 :
 * rectangle, rectangle arrondi, polygone régulier, étoile, les deux variantes
 * plates, la boîte de geste et la rotation) n'existaient pas au relevé : aucune
 * empreinte ne peut donc dire d'elles « rien n'a bougé ». Elles sont tenues par
 * le cas 2 du même banc, qui mesure EXACTEMENT leur aire, leur périmètre et
 * leur compte de points — un oracle de géométrie, pas un oracle d'historique.
 */

/**
 * UN SEGMENT DROIT, ÉCHANTILLONNÉ EN `n` INTERVALLES (donc `n + 1` points).
 *
 * ⚠️ `n = 16` EST LE DÉFAUT, ET IL EST BIT-IDENTIQUE À CE QUE CETTE FONCTION
 * RENDAIT AVANT LE PARAMÈTRE. Les appelants historiques — QuickShape, la
 * marquee, les formes de P2 qui bâtissent leurs côtés avec — n'écrivent pas
 * `n` et retrouvent leurs octets exacts, y compris l'arithmétique : la boucle
 * divise par `n`, et `n` y vaut littéralement 16.
 *
 * ⚠️ POURQUOI IL EST DEVENU UN PARAMÈTRE. Seize intervalles quelle que soit la
 * longueur, c'est la densité que QuickShape veut : une ligne parfaite tirée à
 * la main est courte à l'écran et doit rester lisse. Mais le parseur de chemins
 * SVG bâtit des POLYLIGNES, et une polyligne de trois cents sommets — ce qu'un
 * modèle de langage écrit naturellement — y consommait 4 800 points pour trois
 * cents petits segments, c'est-à-dire le plafond du chemin entier
 * (`POINTS_MAX_BEZIER`) pour une figure que dix-huit cents points décrivent
 * amplement. Le mur n'était pas géométrique, il était arithmétique : un mur
 * d'usage, exactement ce qu'une borne ne doit jamais être (leçon n°48).
 *
 * Le paramètre déplace la décision chez l'appelant, qui SEUL connaît l'unité
 * dans laquelle il travaille et la taille de brosse qui rend un écart visible.
 * Il ne change RIEN à ce que cette fonction fait : elle interpole, elle ne
 * choisit pas.
 */
export function linePoints(
  x0: number, y0: number, x1: number, y1: number, press: number, n = 16,
): number[][] {
  const out: number[][] = []
  for (let i = 0; i <= n; i++) {
    out.push([x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, press])
  }
  return out
}

/**
 * ⚠️ `n` SUIT LA MÊME RÈGLE QUE CELUI DE `linePoints`, ET POUR LA MÊME RAISON.
 * Il vaut 64 par défaut — le chiffre que la marquee et QuickShape posaient en
 * dur, donc leur tracé reste identique au bit —, mais il est DÉSORMAIS un
 * paramètre : `ellipseSegments` vit dans ce module et calculait déjà le bon
 * nombre pour une erreur de flèche donnée, sans qu'aucun poseur d'ellipse ne
 * l'appelle. Une ellipse de cinq unités recevait donc autant de sommets qu'une
 * de cinq mille, ce qui est trop cher d'un côté et trop grossier de l'autre.
 * La fonction, elle, ne choisit toujours pas : elle interpole.
 */
export function ellipsePoints(
  ex: number,
  ey: number,
  rx: number,
  ry: number,
  a0: number,
  dir: number,
  press: number,
  rot = 0,
  n = 64,
): number[][] {
  const cr = Math.cos(rot)
  const sr = Math.sin(rot)
  const out: number[][] = []
  for (let i = 0; i <= n; i++) {
    const a = a0 + dir * (i / n) * Math.PI * 2
    const px = Math.cos(a) * rx
    const py = Math.sin(a) * ry
    out.push([ex + px * cr - py * sr, ey + px * sr + py * cr, press])
  }
  return out
}

/** Échantillonne un arc de cercle. `n` : même règle que celui d'`ellipsePoints`
 * — 48 par défaut, ce que QuickShape posait en dur. */
export function arcPoints(
  cx: number,
  cy: number,
  r: number,
  a0: number,
  a1: number,
  press: number,
  n = 48,
): number[][] {
  const out: number[][] = []
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n
    out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, press])
  }
  return out
}

/** Échantillonne une suite de sommets en points de trait (16 par segment, la
 * densité de `linePoints`). */
export function polyPoints(sommets: number[][], ferme: boolean, press: number): number[][] {
  const out: number[][] = []
  const n = sommets.length
  const fin = ferme ? n : n - 1
  for (let s = 0; s < fin; s++) {
    const a = sommets[s]!
    const b = sommets[(s + 1) % n]!
    for (let i = 0; i < 16; i++) {
      out.push([a[0]! + ((b[0]! - a[0]!) * i) / 16, a[1]! + ((b[1]! - a[1]!) * i) / 16, press])
    }
  }
  const dernier = ferme ? sommets[0]! : sommets[n - 1]!
  out.push([dernier[0]!, dernier[1]!, press])
  return out
}

/**
 * LES DEUX BOUTS DU TRACÉ RETOMBENT-ILS L'UN SUR L'AUTRE ?
 *
 * ⚠️ POURQUOI CETTE QUESTION A UNE RÉPONSE ICI ET PAS DANS LE TESSELLATEUR.
 * `tessellateStroke` se la pose déjà, à sa façon (le bloc « les fuseaux
 * s'effacent quand le tracé se referme ») — mais il la pose sur un GESTE, donc
 * il exige en plus une continuité de TANGENTE pour ne pas prendre un « P » ou
 * un hachurage pour une boucle. Un coin de carré n'a pas cette continuité : une
 * forme fermée PAR CONSTRUCTION y échoue, et ses deux fuseaux se rejoignent sur
 * le coin de départ — le « coin crocheté » et la pointe d'étoile amincie du
 * gate. La question qu'il faut poser à une forme n'est pas « la main a-t-elle
 * refermé sa boucle ? » mais « ce tracé est-il fermé ? », et elle se répond sur
 * les points, pas sur l'intention.
 *
 * ⚠️ ELLE N'EST APPELÉE QUE SUR DE LA GÉOMÉTRIE DE GÉNÉRATEUR — jamais sur un
 * tracé de la main. C'est ce qui rend la tolérance sûre : aucune main ne finit
 * son geste à un milliardième de l'étendue de sa propre figure, alors que
 * `polyPoints` et `rectArrondiPoints` referment au BIT, qu'`ellipsePoints`
 * referme à ~10⁻¹⁶ près (`cos(a₀ + 2π) ≠ cos a₀` en flottant) et qu'un `Z` de
 * chemin SVG referme par `a + (b − a)`, qui ne rend pas `b`. Un seuil d'égalité
 * stricte laisserait donc dehors précisément deux des trois familles fermées.
 *
 * ⚠️ LA TOLÉRANCE EST DÉRIVÉE DES POINTS EUX-MÊMES, parce que ce module n'a pas
 * d'unité (leçon n°50) : « petit » ne veut rien dire ici, « petit devant
 * l'étendue de la figure » en veut un. D'où la passe de bbox — O(n), et aucun
 * appelant n'est sur le chemin pointeur→pixel : la cristallisation l'appelle une
 * fois par geste, l'API une fois par forme posée.
 *
 * Sous trois points il n'y a pas de tracé à refermer, et c'est le même plancher
 * que le bloc de fermeture du tessellateur. `NaN` rend faux par les
 * comparaisons : une figure dégénérée ne se déclare pas fermée.
 */
export function estFerme(pts: number[][]): boolean {
  const n = pts.length
  if (n < 3) return false
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (let i = 0; i < n; i++) {
    const p = pts[i]!
    if (p[0]! < x0) x0 = p[0]!
    if (p[0]! > x1) x1 = p[0]!
    if (p[1]! < y0) y0 = p[1]!
    if (p[1]! > y1) y1 = p[1]!
  }
  const eps = (x1 - x0 + (y1 - y0)) * 1e-9
  const a = pts[0]!
  const b = pts[n - 1]!
  return Math.abs(b[0]! - a[0]!) <= eps && Math.abs(b[1]! - a[1]!) <= eps
}

/**
 * LA BOÎTE D'UN GESTE À DEUX POINTS, EN PLAT — quatre nombres `[x0, y0, x1, y1]`
 * écrits dans `out`, sans rien allouer.
 *
 * C'est ICI que le calcul vit, et la variante allouante ci-dessous l'appelle :
 * deux corps qui calculeraient la même boîte seraient deux endroits où corriger
 * un signe, c'est-à-dire la leçon n°66 réinstallée dans le module écrit pour la
 * tuer.
 *
 * Reprise CARACTÈRE POUR CARACTÈRE du calcul de boîte de `marqueePoly`
 * (main.ts:8089-8099), dont
 * elle était la première moitié. « Reprise » et non « déplacée » : tant que la
 * tranche P4 n'a pas rebranché `marqueePoly` sur elle, les deux copies
 * coexistent — une dette NOMMÉE, pas un oubli.
 *
 * `carre` force le côté long sur les deux axes — carré parfait, cercle
 * parfait — **en gardant le SIGNE de chaque direction** : on tire vers le haut
 * à gauche comme vers le bas à droite. `centre` fait de l'ancre le CENTRE au
 * lieu du coin. Les deux se composent, dans cet ordre : on carre d'abord le
 * vecteur, on l'étale ensuite de part et d'autre.
 *
 * ⚠️ Elle rend la boîte TELLE QUELLE, sans normaliser `x0 < x1` : c'est ce que
 * `marqueePoly` faisait, et normaliser changerait l'ordre des sommets du
 * polygone de sélection — donc son sens de parcours, donc le signe des
 * croisements de la règle non nulle. Une « propreté » qui casserait la
 * sélection.
 */
export function boiteDuGestePlat(
  out: number[], x0: number, y0: number, x1: number, y1: number, carre: boolean, centre: boolean,
): number[] {
  let dx = x1 - x0
  let dy = y1 - y0
  if (carre) {
    const m = Math.max(Math.abs(dx), Math.abs(dy))
    dx = dx < 0 ? -m : m
    dy = dy < 0 ? -m : m
  }
  /**
   * ⚠️ ÉCRITURES INDEXÉES, ET LA LONGUEUR FIXÉE UNE FOIS À LA FIN — jamais
   * `length = 0` suivi de quatre `push`. Cette fonction tourne à chaque
   * `pointermove` d'un glisser de marquee, jusqu'à 120 fois par seconde, et
   * remettre la longueur à zéro fait vider le stockage du tableau pour le faire
   * regrandir aussitôt, quatre fois. Ici la taille est CONNUE : quatre nombres,
   * toujours. Les mêmes expressions dans le même ordre, donc les mêmes octets.
   *
   * `out.length = 4` reste NÉCESSAIRE, et ce n'est pas une réduction gratuite :
   * le tampon peut sortir d'un usage plus long, et sans cette ligne il
   * garderait une queue de valeurs périmées que ses lecteurs prendraient pour
   * de la géométrie. La longueur n'est jamais mise à zéro, elle est mise à la
   * bonne valeur.
   */
  out[0] = centre ? x0 - dx : x0
  out[1] = centre ? y0 - dy : y0
  out[2] = x0 + dx
  out[3] = y0 + dy
  out.length = 4
  return out
}

/**
 * LA MÊME BOÎTE, EN OBJET NOMMÉ — la variante de l'API, qui alloue.
 *
 * Elle alloue deux fois (le tampon plat, puis l'objet), et c'est assumé : elle
 * sert un appel d'API, jamais un `pointermove`. Le chemin chaud prend
 * `boiteDuGestePlat`.
 */
export function boiteDuGeste(
  x0: number, y0: number, x1: number, y1: number, carre: boolean, centre: boolean,
): { x0: number; y0: number; x1: number; y1: number } {
  const b: number[] = []
  boiteDuGestePlat(b, x0, y0, x1, y1, carre, centre)
  return { x0: b[0]!, y0: b[1]!, x1: b[2]!, y1: b[3]! }
}

/**
 * LE RECTANGLE, EN PLAT — quatre sommets, dans l'ordre de parcours du geste.
 * Écrit dans `out` et le rend ; n'alloue rien.
 */
export function rectPlat(out: number[], x0: number, y0: number, x1: number, y1: number): number[] {
  // Écritures indexées et longueur fixée une fois — même raison de chemin chaud
  // que `boiteDuGestePlat`, et même taille connue d'avance : huit nombres.
  // C'est le tampon de la marquee, réécrit jusqu'à 120 fois par seconde, et il
  // peut sortir d'une ellipse à 256 nombres — d'où la longueur, qui n'est
  // jamais mise à zéro mais toujours mise à la bonne valeur.
  out[0] = x0
  out[1] = y0
  out[2] = x1
  out[3] = y0
  out[4] = x1
  out[5] = y1
  out[6] = x0
  out[7] = y1
  out.length = 8
  return out
}

/**
 * L'ELLIPSE, EN PLAT. `n` segments, `ferme` ajoute le point de fermeture.
 *
 * ⚠️ `rot === 0` EST UN COURT-CIRCUIT, pas une machinerie réglée à zéro
 * (leçon n°76). À `rot = 0` la version tournée calculerait `px * 1 - py * 0`,
 * qui vaut `px` pour toute valeur finie — SAUF qu'elle peut retourner le SIGNE
 * d'un zéro, et ces octets-là finissent dans un `Float32Array` que les
 * empreintes de banc lisent byte à byte. Le neutre se prouve, il ne
 * s'argumente pas.
 */
export function ellipsePlat(
  out: number[], cx: number, cy: number, rx: number, ry: number, n: number,
  a0 = 0, dir = 1, rot = 0, ferme = false,
): number[] {
  out.length = 0
  const fin = ferme ? n : n - 1
  if (rot === 0) {
    for (let i = 0; i <= fin; i++) {
      const a = a0 + dir * (i / n) * Math.PI * 2
      out.push(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry)
    }
    return out
  }
  const cr = Math.cos(rot)
  const sr = Math.sin(rot)
  for (let i = 0; i <= fin; i++) {
    const a = a0 + dir * (i / n) * Math.PI * 2
    const px = Math.cos(a) * rx
    const py = Math.sin(a) * ry
    out.push(cx + px * cr - py * sr, cy + px * sr + py * cr)
  }
  return out
}

/**
 * NOMBRE DE SEGMENTS d'une ellipse pour une erreur de flèche donnée.
 *
 * Reprise d'`ellipseSegments` (main.ts:8053) — même dette de double copie que
 * `boiteDuGeste`, levée à la P4. Deux choses y deviennent des PARAMÈTRES, parce
 * que c'étaient les deux seules unités que la reprise risquait d'emporter dans
 * un module qui n'en a aucune (leçon n°50) :
 *
 *   • `errPx`, l'erreur de flèche tolérée, hier la constante `MARQUEE_ERR_PX` ;
 *   • `rayonMin`, le plancher de rayon, hier le littéral `1` — c'est-à-dire
 *     UN PIXEL ÉCRAN, une unité que ce module n'a pas le droit de connaître.
 *     L'appelant dit son plancher dans SON unité ; la marquee passera `1`, ce
 *     qui reste bit-identique à aujourd'hui.
 *
 * `nMax` PLAFONNE LE COÛT, et il MORD — contrairement à ce que la version
 * d'origine laissait croire. Il entre en jeu dès que
 * `rayon > 2 · nMax² · errPx / π²`, soit, à `nMax = 128` : 1 660 pour
 * `errPx = 0,5` ; 166 pour `errPx = 0,05` ; 33 pour `errPx = 0,01`. Autrement
 * dit, l'affirmation « le plafond ne mord jamais dans le domaine réel des
 * gestes » n'est vraie qu'à l'erreur grossière de la marquee : demander une
 * erreur fine sur une grande courbe fait rendre à cette fonction MOINS de
 * segments que l'erreur demandée n'en exige. `nMax` est donc là pour que
 * l'appelant qui veut une erreur fine assume explicitement le coût — en le
 * relevant — plutôt que de recevoir en silence une qualité qu'il n'a pas
 * demandée (leçon n°48 : un seuil qui n'est pas atteignable dans le domaine
 * réel des entrées est un refus déguisé).
 */
export function ellipseSegments(
  rayon: number, errPx: number, rayonMin: number, nMax = 128,
): number {
  const n = Math.ceil(Math.PI * Math.sqrt(Math.max(rayon, rayonMin) / (2 * errPx)))
  return Math.min(nMax, Math.max(24, n))
}

/**
 * LE RECTANGLE, par ses deux coins. Densité alignée sur `linePoints` :
 * 16 échantillons par côté, plus le point de fermeture — 65 points pour
 * quatre côtés, et les sommets tombent exactement aux indices 0, 16, 32, 48.
 * C'est ce qui permet à un consommateur de retrouver les coins sans les
 * recalculer.
 */
export function rectPoints(x0: number, y0: number, x1: number, y1: number, press: number): number[][] {
  return polyPoints(
    [[x0, y0, press], [x1, y0, press], [x1, y1, press], [x0, y1, press]],
    true,
    press,
  )
}

/**
 * AJOUTE UN POINT, SAUF S'IL TOMBE SUR LE PRÉCÉDENT.
 *
 * Deux points confondus donnent au tessellateur un segment de direction
 * INDÉFINIE — sa normale est un `0/0` — et font piétiner la progression le long
 * du trait, donc la rampe de pression et le taper. Ils n'ont aucun droit de
 * sortir d'un générateur.
 *
 * ⚠️ `eps` EST RELATIF, ET FOURNI PAR L'APPELANT. Un module sans unité ne peut
 * pas décider qu'un micron est petit : « petit » n'a de sens que rapporté à la
 * taille de la forme qu'on construit. Les appelants passent une fraction du
 * rayon. Le seuil ne peut pas être l'égalité stricte non plus : les jonctions
 * arc/côté se ratent d'un `cos(π/2)` — 6·10⁻¹⁷, jamais zéro — et deux points
 * séparés de 10⁻¹⁵ px sont exactement aussi indéfinis que deux points égaux.
 *
 * ⚠️ CE QU'ELLE NE PROMET PAS. Elle sépare les points que la CONSTRUCTION d'une
 * forme fait se rejoindre — raccords de congés, côtés de longueur nulle au
 * rayon maximal. Elle ne rend pas non dégénérée une forme que l'APPELANT a
 * demandée dégénérée : un geste de mesure nulle (`x0 === x1`, ou les deux)
 * décrit un segment ou un point, et le rectangle qu'on en tire est fait de
 * points confondus par définition, pas par accident de calcul. Aucun
 * générateur d'ici ne le refuse — refuser casserait la marquee à la première
 * frame d'un glisser, qui commence toujours par un déplacement nul — et aucun
 * ne le corrige : c'est à l'appelant de décider ce qu'un geste nul doit donner.
 */
function pousserDistinct(out: number[][], p: number[], eps: number): void {
  const d = out[out.length - 1]
  if (d !== undefined && Math.abs(d[0]! - p[0]!) <= eps && Math.abs(d[1]! - p[1]!) <= eps) return
  out.push(p)
}

/**
 * LE RECTANGLE À COINS ARRONDIS.
 *
 * `r` est écrêté à la moitié du plus petit côté : au-delà, il ne resterait
 * aucun côté droit à raccorder et la forme se croiserait elle-même. `r === 0`
 * retombe sur `rectPoints`, au bit — c'est le court-circuit du neutre, pas un
 * cas particulier bricolé.
 *
 * ⚠️ ELLE SUIT LE SENS DU GESTE, comme `rectPoints` et pour la même raison que
 * `boiteDuGeste` refuse de normaliser sa boîte : le sens de parcours d'un
 * polygone est le SIGNE de ses croisements pour la règle non nulle, et un
 * générateur qui rendrait tantôt un sens tantôt l'autre selon le rayon ferait
 * basculer une sélection au franchissement de `r = 0`. Les congés sont donc
 * construits sur les coins signés `(x0 ± rr, y0 ± rr)` et parcourus dans le
 * sens `sx · sy`, jamais sur un `min`/`max` qui remettrait tout à l'endroit.
 *
 * ⚠️ AUCUN POINT CONFONDU N'EN SORT **TANT QUE LE GESTE A UNE ÉTENDUE**, et
 * c'est une propriété qu'il a fallu construire, pas constater. Trois pièges s'y
 * cachent : le dernier congé REFERME la forme (il n'y a pas de quatrième côté à
 * échantillonner, seulement un point de fermeture) ; chaque côté partage ses
 * DEUX extrémités avec les congés voisins (on n'en émet que l'intérieur, et les
 * congés fournissent les extrémités exactes) ; et au rayon maximal, deux côtés
 * opposés ont une longueur NULLE — le congé suivant démarre alors là où le
 * précédent finit.
 *
 * La promesse s'arrête là où le geste s'arrête. À `x0 === x1` (ou `y0 === y1`),
 * le rayon écrêté vaut 0, on retombe sur `rectPoints`, et celui-ci rend
 * 65 points dont deux paires de sommets confondus — c'est la forme demandée,
 * pas un défaut de construction. L'appelant qui trace un geste de mesure nulle
 * reçoit des points confondus, et c'est à lui de décider s'il veut un trait, un
 * point, ou rien.
 */
export function rectArrondiPoints(
  x0: number, y0: number, x1: number, y1: number, r: number, press: number,
): number[][] {
  const dx = x1 - x0
  const dy = y1 - y0
  const rr = Math.max(0, Math.min(r, Math.min(Math.abs(dx), Math.abs(dy)) / 2))
  if (rr === 0) return rectPoints(x0, y0, x1, y1, press)
  const sx = dx < 0 ? -1 : 1
  const sy = dy < 0 ? -1 : 1
  const rx = sx * rr
  const ry = sy * rr
  const eps = rr * 1e-9
  const out: number[][] = []
  // Le départ : la SORTIE du congé du coin d'ancrage, sur le premier côté.
  out.push([x0 + rx, y0, press])
  // Les quatre congés, dans l'ordre du parcours, avec l'angle de leur ENTRÉE.
  // Les angles suivent les signes du geste : à `sy < 0` le premier congé est
  // abordé par le haut et non par le bas.
  const conges: Array<[number, number, number]> = [
    [x1 - rx, y0 + ry, sy > 0 ? -Math.PI / 2 : Math.PI / 2],
    [x1 - rx, y1 - ry, sx > 0 ? 0 : Math.PI],
    [x0 + rx, y1 - ry, sy > 0 ? Math.PI / 2 : -Math.PI / 2],
    [x0 + rx, y0 + ry, sx > 0 ? Math.PI : 0],
  ]
  const sens = sx * sy
  for (let k = 0; k < 4; k++) {
    const [cx, cy, a0] = conges[k]!
    const ex = cx + Math.cos(a0) * rr
    const ey = cy + Math.sin(a0) * rr
    const c = out[out.length - 1]!
    // Le côté droit qui MÈNE à ce congé : seulement ses points INTÉRIEURS. Son
    // départ est le point courant, son arrivée est le premier point de l'arc —
    // que l'arc donne exactement, là où `linePoints` ne le rendrait qu'à un ulp
    // près (`a + (b - a)` ne vaut pas `b` en flottant).
    if (Math.abs(c[0]! - ex) > eps || Math.abs(c[1]! - ey) > eps) {
      const cote = linePoints(c[0]!, c[1]!, ex, ey, press)
      for (let i = 1; i < 16; i++) pousserDistinct(out, cote[i]!, eps)
    }
    // `arcPoints` reste le SEUL producteur d'arc du module.
    const arc = arcPoints(cx, cy, rr, a0, a0 + sens * (Math.PI / 2), press)
    // Le dernier congé se referme sur le point de DÉPART : son dernier point ne
    // vaut celui-là qu'à ~10⁻¹⁶·rr près, et le point de fermeture exact le
    // remplace juste après la boucle.
    const fin = k === 3 ? arc.length - 1 : arc.length
    for (let i = 0; i < fin; i++) pousserDistinct(out, arc[i]!, eps)
  }
  // Le point de FERMETURE, copie EXACTE du premier — la convention de
  // `polyPoints`, donc celle de `rectPoints`, `polygonePoints` et `etoilePoints`.
  const depart = out[0]!
  out.push([depart[0]!, depart[1]!, press])
  return out
}

/**
 * REFUSE UN NOMBRE DE CÔTÉS QUI N'EN EST PAS UN.
 *
 * En dessous de 3, il n'y a pas de polygone : c'est une erreur d'APPEL, et la
 * laisser passer produirait un tracé dégénéré (deux sommets, une aire nulle)
 * que rien en aval ne saurait attribuer à sa cause. `NaN` est le cas qui a
 * motivé la garde : `Math.round(NaN) < 3` est FAUX, donc un écrêtage par
 * `Math.max(3, …)` le laisse filer jusqu'à `polyPoints`, qui rend alors des
 * points `NaN` sans un mot.
 *
 * Le PLAFOND, lui, ne lève pas : au-dessus de la borne il y a bien un polygone,
 * seulement plus cher. Un plafond borne un coût, un plancher garde une
 * définition — les deux ne se traitent pas pareil.
 *
 * ⚠️ MAIS IL MORD, et il faut le dire aussi clairement que pour
 * `ellipseSegments` : demander 1 000 côtés en rend 64, et le tracé qui revient
 * n'est pas « le même en moins cher », c'est un AUTRE polygone. C'est pourquoi
 * le plafond est un paramètre de l'appelant (`nMax`) et non une constante
 * cachée ici : celui qui veut ses 1 000 côtés les demande, et assume du même
 * geste les 16 001 points que ça produit.
 *
 * ⚠️ ET PARCE QU'IL EST DEVENU UN PARAMÈTRE, IL PASSE LA MÊME GARDE QUE `n`.
 * Un plafond n'est pas au-dessus du plancher : `Math.min(nMax, …)` COURT-CIRCUITE
 * l'exigence des trois côtés, si bien qu'un `nMax` de 2 rendait un « polygone »
 * à deux sommets sans que rien ne lève — le plancher gardé d'un côté, franchi
 * de l'autre. Pire, un `nMax` non fini ou négatif vidait la boucle de sommets et
 * faisait remonter un `TypeError` anglais depuis `polyPoints`, à trois fonctions
 * de la vraie cause. Les deux bornes se gardent donc ensemble, et le message
 * NOMME celle qui a fauté.
 *
 * `n` est vérifié EN PREMIER : c'est la valeur que l'appelant croit fournir, et
 * quand les deux sont invalides c'est d'elle qu'il veut entendre parler.
 */
function exigeCotes(quoi: string, n: number, plafond: number): number {
  if (!Number.isFinite(n) || n < 3) {
    throw new RangeError(`${quoi} : n doit être un entier ≥ 3, reçu ${n}`)
  }
  if (!Number.isFinite(plafond) || plafond < 3) {
    throw new RangeError(`${quoi} : nMax doit être un entier ≥ 3, reçu ${plafond}`)
  }
  return Math.min(Math.round(plafond), Math.round(n))
}

/**
 * LE POLYGONE RÉGULIER à `n` côtés, premier sommet à l'angle `rot`. Rayon
 * CIRCONSCRIT (le sommet est à `r` du centre), la convention qu'un modèle
 * emploie quand il dit « un hexagone de rayon 200 ».
 *
 * `nMax` PLAFONNE LE COÛT et vaut 64 par défaut — 1 025 points, déjà plus qu'il
 * n'en faut pour qu'un polygone se confonde avec son cercle à l'écran. Il MORD
 * en silence au-delà : l'appelant qui veut davantage le relève, et assume les
 * `16·nMax + 1` points que ça produit.
 */
export function polygonePoints(
  cx: number, cy: number, r: number, n: number, rot: number, press: number, nMax = 64,
): number[][] {
  const c = exigeCotes('polygone', n, nMax)
  const sommets: number[][] = []
  for (let i = 0; i < c; i++) {
    const a = rot + (i / c) * Math.PI * 2
    sommets.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, press])
  }
  return polyPoints(sommets, true, press)
}

/**
 * L'ÉTOILE : `n` pointes, rayons extérieur et intérieur ALTERNÉS, donc `2n`
 * sommets. Première pointe à l'angle `rot`.
 *
 * `nMax` vaut 32 et non 64 : une étoile pose DEUX sommets par pointe, donc
 * 32 pointes coûtent déjà les 64 sommets d'un polygone plafonné. Même contrat
 * que `polygonePoints` — il mord, et l'appelant le relève s'il en veut plus.
 */
export function etoilePoints(
  cx: number, cy: number, rExt: number, rInt: number, n: number, rot: number, press: number,
  nMax = 32,
): number[][] {
  const b = exigeCotes('étoile', n, nMax)
  const sommets: number[][] = []
  for (let i = 0; i < b * 2; i++) {
    const a = rot + (i / (b * 2)) * Math.PI * 2
    const r = i % 2 === 0 ? rExt : rInt
    sommets.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, press])
  }
  return polyPoints(sommets, true, press)
}

/**
 * ROTATION d'un nuage de points autour d'un centre. Elle vit ici et pas chez
 * l'appelant parce que c'est de la géométrie, et que trois appelants qui
 * écriraient chacun leur matrice de rotation seraient trois occasions
 * d'inverser un signe.
 *
 * ⚠️ ELLE REND TOUJOURS UN TABLEAU NEUF, sous-tableaux compris, y compris à
 * `theta === 0`. Rendre parfois le tableau REÇU serait un alias : l'appelant
 * qui écrirait dans le résultat modifierait sa source un jour sur deux, selon
 * un angle — le pire des contrats, puisqu'il est juste la plupart du temps.
 *
 * Le court-circuit à `theta === 0` demeure, mais il ne porte plus que sur le
 * CALCUL : il recopie au lieu de multiplier par `cos 0` et `sin 0`, ce qui
 * garde les octets intacts (à `theta = 0`, `cx + dx*1 - dy*0` retourne le signe
 * d'un zéro dès que `dy` est négatif — leçon n°76).
 *
 * Ce n'est PAS la variante en place : le jour où un appelant tournera un nuage
 * à chaque frame, il lui faudra une `tournerPlat` qui écrit dans un tampon
 * fourni. Aucun appelant de ce sous-projet n'en est là.
 */
export function tournerPoints(pts: number[][], cx: number, cy: number, theta: number): number[][] {
  if (theta === 0) return pts.map((p) => [p[0]!, p[1]!, p[2] ?? 0.5])
  const co = Math.cos(theta)
  const si = Math.sin(theta)
  return pts.map((p) => {
    const dx = p[0]! - cx
    const dy = p[1]! - cy
    return [cx + dx * co - dy * si, cy + dx * si + dy * co, p[2] ?? 0.5]
  })
}

/**
 * TOLÉRANCE D'APLATISSEMENT PAR DÉFAUT, en px de DESSIN.
 *
 * Même doctrine que `TOL_DESSIN` de `src/texte.ts` (0,004 px de dessin, la
 * finesse à laquelle les contours de fonte sont aplatis) : une tolérance se dit
 * en unités de LONGUEUR, jamais en profondeur de subdivision. Une profondeur
 * est un réglage sans signification — on ne sait pas ce qu'elle garantit ; une
 * longueur se mesure au banc, et c'est exactement ce que fait le cas 3 de
 * `bancs/banc-primitives.mjs`.
 *
 * 0,02 et non 0,004 : un contour de glyphe est agrandi jusqu'à des corps de
 * 800 px, une courbe de dessin vit à sa taille. Le facteur cinq se paie en
 * points, et le banc mesure les deux — flèche ET compte.
 *
 * ⚠️ CETTE CONSTANTE N'A DE SENS QUE DANS L'UNITÉ DE L'APPELANT, comme tout ce
 * module. Elle dit « deux centièmes de l'unité dans laquelle tu m'as passé tes
 * points », et un appelant qui travaille en coordonnées locales d'un repère
 * profond doit passer SA tolérance plutôt que d'hériter de celle-ci.
 */
export const TOL_PRIMITIVE = 0.02

/**
 * PROFONDEUR DE GARDE DE LA SUBDIVISION — et elle MORD, à une échelle qu'on
 * peut nommer.
 *
 * Elle n'est PAS là pour arbitrer une qualité : le critère de platitude s'en
 * charge, et une borne qui trancherait la qualité serait un refus déguisé
 * (leçon n°48). Elle est là pour que la pile ne déborde jamais, quelle que soit
 * l'entrée.
 *
 * OÙ ELLE MORD, mesuré et non supposé (arc en cloche d'étendue L, tolérance
 * 0,02) : profondeur 8 à L = 1 000 px, 13 à 10⁶, 18 à 10⁹, 23 à 10¹². La borne
 * commence à couper à L ≈ 10¹³ px de dessin, et à 10¹⁴ elle coupe partout. Dans
 * le domaine réel d'un chemin dessiné ou importé, elle ne mord pas ; hors de ce
 * domaine, elle rend une polyligne DÉGRADÉE et silencieuse, et c'est le prix
 * assumé pour qu'aucune entrée ne fasse tomber la page.
 *
 * ⚠️ ELLE NE BORNE QUE LA PILE — c'est `POINTS_MAX_BEZIER` qui borne la SORTIE,
 * et les deux ne font pas double emploi. À profondeur 24, la récursion peut
 * VOULOIR émettre ses 2²⁴ = 16 777 216 feuilles ; elle cesse d'émettre à 4 096,
 * et la sortie ne dépasse jamais 4 097 points. Autrement dit, la mémoire et le
 * temps de la frame sont tenus par le plafond de points, pas par celle-ci, qui
 * ne garde que la profondeur d'appels.
 */
const PROFONDEUR_MAX = 24

/**
 * PLAFOND DE POINTS RENDUS — et celui-là mord DANS LE DOMAINE RÉEL, pas au
 * bout du monde flottant.
 *
 * `PROFONDEUR_MAX` borne la PILE, pas la SORTIE : à profondeur 24 la récursion
 * peut rendre 16 777 217 points, et une tolérance fine y arrive sans aller nulle
 * part d'exotique — `tol = 10⁻⁶` sur une courbe ordinaire rendait 26 985 points
 * avant ce plafond. Or `bezierPoints` n'est pas préemptible : un appel qui part
 * ne rend la main qu'une fois fini, et l'appelant qui l'aurait mise en file
 * n'aurait rien à préempter. Une borne de pile ne protège donc de rien du côté
 * qui compte — celui de la mémoire et du temps de la frame.
 *
 * 4 096 EST LA BORNE DE L'API, pas un chiffre choisi ici : la spec de l'API
 * interne (§ 3.4) borne un chemin à 4 096 points d'échantillonnage, et le
 * parseur de la tranche suivante l'applique. La poser ICI plutôt que là-bas
 * évite que les deux divergent le jour où l'une bouge — c'est le motif même de
 * la leçon n°66, et la raison d'être de ce module.
 *
 * ⚠️ COMMENT L'APPELANT VOIT QU'IL A MORDU, car un plafond muet serait une
 * qualité perdue en silence (leçon n°48) : **la sortie compte alors
 * exactement `POINTS_MAX_BEZIER + 1` points**, jamais moins par ce chemin-là.
 * La récursion cesse d'émettre dès que `out` atteint le plafond, puis
 * `bezierPoints` ajoute le point d'ARRIVÉE — qui reste donc présent et exact,
 * même tronqué. **Le seul test valable est `sortie.length === POINTS_MAX_BEZIER
 * + 1`**, et surtout pas `≥ POINTS_MAX_BEZIER`, qui se tromperait : une
 * récursion qui se termine d'elle-même en émettant sa 4 096ᵉ feuille rend
 * 4 096 points sans qu'on ait rien tronqué, et le `≥` la déclarerait plafonnée.
 *
 * AUCUN FAUX POSITIF avec le `+ 1` : la récursion cesse d'émettre à 4 096, donc
 * la sortie ne peut valoir 4 097 qu'après l'ajout de l'arrivée — et cet ajout
 * n'a lieu que si le dernier point émis n'est PAS déjà l'arrivée, ce qui
 * n'arrive jamais sur un tracé complet, dont la dernière feuille est l'arrivée.
 *
 * UN FAUX NÉGATIF EST POSSIBLE, et il est inoffensif : si la feuille émise en
 * 4 096ᵉ position tombe exactement sur le point d'arrivée — une courbe qui
 * repasse par sa fin — l'ajout n'a pas lieu et la sortie compte 4 096 alors que
 * le plafond a bel et bien mordu. Elle se termine tout de même à l'arrivée
 * exacte, donc le contrat des extrémités tient ; ce qui manque est la géométrie
 * que la troncature a coupée. L'appelant qui veut la certitude relève sa
 * tolérance plutôt que d'interroger le compte.
 *
 * Pas de drapeau ni de second retour : la signature est un contrat déjà signé
 * par la tranche suivante.
 *
 * ⚠️ CE QU'IL COÛTE quand il mord : la fin de la courbe est rendue par UN
 * segment droit, du dernier point échantillonné à l'arrivée. La flèche n'est
 * plus tenue là — c'est le prix, et il est préféré à un appel qui alloue
 * 1,5 Go. L'appelant qui veut mieux relève sa tolérance, ce qui répartit ses
 * points au lieu de les épuiser au début.
 *
 * ⚠️ ELLE EST EXPORTÉE, et pas par confort : le parseur de chemins de la
 * tranche suivante porte aujourd'hui son propre `MAX_POINTS = 4096`. Deux
 * écritures du même plafond, c'est deux endroits où le relever — donc un jour
 * un seul des deux relevé. Qu'il lise celle-ci.
 */
export const POINTS_MAX_BEZIER = 4096

/**
 * VRAI SI LE POINT `(px, py)` S'ÉCARTE DE PLUS DE `tol` DU SEGMENT `[a, a + v]`.
 *
 * ⚠️ DU SEGMENT, ET NON DE LA DROITE QUI LE PORTE — c'est toute la question, et
 * c'est le point sur lequel ce module s'écarte du critère de platitude
 * classique (celui d'AGG, repris partout : somme des distances des deux
 * contrôles à la droite (A, D), par produits croisés). Ce critère-là a deux
 * trous, tous deux mesurés au banc, tous deux courants dans un chemin SVG :
 *
 *   • LA CORDE NULLE. Un segment cubique qui revient à son point de départ —
 *     une boucle, un pétale, une goutte — a `A = D`. Les deux produits croisés
 *     valent alors zéro parce que le vecteur corde est nul, pas parce que la
 *     courbe est droite : le critère déclare « plat » et rend DEUX points pour
 *     une boucle de 500 px. Mesuré : flèche de 375 px pour une tolérance de
 *     0,02, soit dix-huit mille fois la promesse.
 *   • LE COLINÉAIRE DÉBORDANT. Quatre points alignés, mais les contrôles au
 *     loin de part et d'autre : toutes les distances à la DROITE sont nulles,
 *     et la courbe part pourtant à 288 px au-delà de son arrivée avant de
 *     revenir. Colinéaire ne veut pas dire court.
 *
 * La distance au SEGMENT ferme les deux, et elle donne en prime une garantie
 * qu'on peut écrire au lieu de l'espérer : la cubique vit dans l'ENVELOPPE
 * CONVEXE de ses quatre points ; la distance à un convexe est une fonction
 * convexe, donc son maximum sur cette enveloppe est atteint sur un sommet ; A
 * et D sont sur le segment (distance nulle) et B, C y sont à `tol` au plus —
 * donc TOUTE la courbe est à `tol` au plus de son segment. La flèche est bornée
 * par construction, pas par constatation. Le banc le vérifie tout de même, sur
 * 200 courbes tirées au hasard : 1,50·10⁻² mesuré pour 2·10⁻² promis.
 *
 * ⚠️ AUCUNE DIVISION, et ce n'est pas de l'optimisation. La distance d'un point
 * au segment passe d'ordinaire par la projection `t / |v|²` ; sur une corde
 * nulle, ce quotient est un `0/0`, donc `NaN`, donc une comparaison toujours
 * fausse, donc une subdivision qui ne s'arrête jamais. Les trois branches
 * ci-dessous comparent des CARRÉS multipliés — `|w|²·|v|² − t² > tol²·|v|²`
 * plutôt que `|w|² − t²/|v|² > tol²` — et la branche `t ≤ 0` avale la corde
 * nulle sans jamais toucher au quotient.
 *
 * `l2` et `v` sont passés par l'appelant : ils ne dépendent que du segment, et
 * les recalculer pour chacun des deux contrôles doublerait le travail du test
 * le plus chaud de la récursion.
 */
function loinDuSegment(
  px: number, py: number, ax: number, ay: number,
  vx: number, vy: number, l2: number, t2: number,
): boolean {
  const wx = px - ax
  const wy = py - ay
  const t = wx * vx + wy * vy
  // Avant le départ du segment — y compris quand le segment est un POINT
  // (`v = 0`, donc `t = 0`) : la distance est celle au départ.
  if (t <= 0) return wx * wx + wy * wy > t2
  // Après l'arrivée : la distance est celle à l'arrivée.
  if (t >= l2) {
    const ex = px - (ax + vx)
    const ey = py - (ay + vy)
    return ex * ex + ey * ey > t2
  }
  // Entre les deux : la distance perpendiculaire, en carrés multipliés.
  return (wx * wx + wy * wy) * l2 - t * t > t2 * l2
}

/**
 * APLATISSEMENT D'UNE CUBIQUE PAR SUBDIVISION ADAPTATIVE À LA PLATITUDE.
 *
 * Tant que l'un des deux points de contrôle s'écarte de plus de `tol` du
 * segment qui joint les extrémités, on coupe en deux par de Casteljau — des
 * moyennes, donc exactes en binaire à l'arrondi près — et on recommence. Là où
 * la courbe est droite, un seul segment ; là où elle tourne, autant qu'il faut.
 * C'est ce que « adaptatif à la courbure » veut dire, et c'est ce qui rend le
 * nombre de points proportionnel à ce qu'on VOIT plutôt qu'à la longueur
 * parcourue.
 *
 * LE PREMIER POINT EST INCLUS. Un appelant qui enchaîne des segments jette le
 * premier point de chaque suivant (`.slice(1)`) — c'est explicite chez lui, là
 * où une omission ici serait un piège silencieux pour le premier segment d'un
 * chemin.
 *
 * LE PREMIER ET LE DERNIER POINT SONT LES ARGUMENTS EUX-MÊMES, aux octets près
 * (`Object.is`, donc `-0` compris — leçon n°76) : le départ est copié sans
 * calcul, et l'arrivée est propagée telle quelle de récursion en récursion
 * jusqu'à la dernière feuille. Deux segments consécutifs d'un chemin se
 * raccordent donc exactement, sans le demi-ulp qui obligerait l'appelant à
 * recoller ses bouts.
 *
 * ⚠️ SAUF SUR UNE COURBE DE MESURE NULLE, et l'exception est réelle, pas
 * théorique. Quand les quatre points sont confondus, la sortie se réduit au
 * DÉPART : le refus de pousser un point confondu (juste en dessous) mange
 * l'arrivée, et c'est bien ce qu'on veut — un segment de direction indéfinie
 * n'a rien à faire dans un tracé. Conséquence à connaître : une arrivée à `-0`
 * face à un départ à `+0` DISPARAÎT, puisque `-0 !== 0` est faux. Le `-0` est
 * donc garanti sur le DÉPART, qui est copié ; sur l'arrivée, il l'est tant que
 * la courbe a une étendue. La promesse s'arrête où la courbe s'arrête — comme
 * celle de `rectArrondiPoints` sur un geste de mesure nulle.
 *
 * ⚠️ AUCUN POINT CONFONDU AVEC SON PRÉCÉDENT N'EN SORT. Deux points égaux
 * donnent au tessellateur un segment de direction indéfinie — sa normale est un
 * `0/0` — et font piétiner la progression le long du trait, donc la rampe de
 * pression et le taper : la même raison qui a fait naître `pousserDistinct`
 * plus haut. Le refus est ici une ÉGALITÉ STRICTE, et pas l'`eps` relatif de
 * `pousserDistinct`, parce que le critère de platitude interdit déjà de
 * subdiviser une région dont l'étendue est sous la tolérance : deux points
 * voisins sont donc soit exactement égaux (dégénérescence exacte : quatre
 * points confondus, une moyenne de points identiques), soit franchement
 * séparés. Mesuré sur les ~35 000 points des 200 courbes du banc : le plus
 * petit écart vaut 4,4·10⁻³ px de dessin, cinq ordres de grandeur au-dessus du
 * seuil que le banc exige.
 *
 * ⚠️ CE QU'ELLE NE FILTRE PAS : un `NaN` ou un `Infinity` en entrée. Les
 * comparaisons deviennent fausses, la subdivision s'arrête aussitôt, et la
 * sortie contient ce que l'appelant a fourni — elle TERMINE, elle ne corrige
 * pas. Le nettoyage des entrées appartient au parseur, qui seul sait quoi
 * répondre à un chemin invalide.
 */
export function bezierPoints(
  x0: number, y0: number, c1x: number, c1y: number, c2x: number, c2y: number,
  x1: number, y1: number, press: number, tol = TOL_PRIMITIVE,
): number[][] {
  const out: number[][] = [[x0, y0, press]]
  /**
   * LA TOLÉRANCE SE GARDE AVANT LA RÉCURSION, PAS DEDANS.
   *
   * Un `tol` nul, négatif ou `NaN` rend le test de platitude toujours faux, et
   * la récursion descend alors systématiquement à `PROFONDEUR_MAX` : mesuré sur
   * une cubique en S de 500 px à `tol = 0` — 16 513 048 points, 1 924 ms,
   * 1 512 Mo de tas. Et un `tol` positif ne suffit pas : sous 1,6·10⁻¹⁶², son
   * CARRÉ sous-déborde à zéro et produit exactement le même effondrement. Ce
   * dépôt calcule des tolérances depuis un zoom qui dépasse 10³⁰⁸ ; un `tol`
   * issu d'une division est un scénario réel, pas une entrée adverse.
   *
   * ⚠️ UN REPLI, PAS UNE LEVÉE — contrairement à `exigeCotes` plus haut, et la
   * différence est de nature. Un nombre de côtés invalide n'a AUCUN sens
   * géométrique : il n'y a rien à rendre, donc on lève. Une tolérance invalide
   * en a un, « aussi fin que possible », seulement il est ruineux : la bonne
   * réponse est une géométrie utilisable, pas un chemin entier perdu pour un
   * réglage. Le repli est silencieux, et c'est assumé.
   */
  const carre = tol > 0 ? tol * tol : 0
  const t2 = carre > 0 ? carre : TOL_PRIMITIVE * TOL_PRIMITIVE
  const sub = (
    ax: number, ay: number, bx: number, by: number,
    cx: number, cy: number, dx: number, dy: number, prof: number,
  ): void => {
    // LE PLAFOND. On cesse d'ÉMETTRE, on ne se contente pas de cesser de
    // subdiviser : les feuilles encore en attente sur la pile pousseraient
    // chacune un point de plus, et le compte final ne serait plus le signal
    // exact que le doc-comment de `POINTS_MAX_BEZIER` promet.
    if (out.length >= POINTS_MAX_BEZIER) return
    const vx = dx - ax
    const vy = dy - ay
    const l2 = vx * vx + vy * vy
    const plat =
      !loinDuSegment(bx, by, ax, ay, vx, vy, l2, t2) &&
      !loinDuSegment(cx, cy, ax, ay, vx, vy, l2, t2)
    if (plat || prof >= PROFONDEUR_MAX) {
      const d = out[out.length - 1]!
      if (d[0] !== dx || d[1] !== dy) out.push([dx, dy, press])
      return
    }
    const abx = (ax + bx) / 2, aby = (ay + by) / 2
    const bcx = (bx + cx) / 2, bcy = (by + cy) / 2
    const cdx = (cx + dx) / 2, cdy = (cy + dy) / 2
    const mx = (abx + bcx) / 2, my = (aby + bcy) / 2
    const nx = (bcx + cdx) / 2, ny = (bcy + cdy) / 2
    const ox = (mx + nx) / 2, oy = (my + ny) / 2
    sub(ax, ay, abx, aby, mx, my, ox, oy, prof + 1)
    sub(ox, oy, nx, ny, cdx, cdy, dx, dy, prof + 1)
  }
  sub(x0, y0, c1x, c1y, c2x, c2y, x1, y1, 0)
  // L'ARRIVÉE, GARANTIE PRÉSENTE. Sans plafond, elle est déjà le dernier point
  // (la récursion la propage telle quelle) et ce test ne fait rien ; sous
  // plafond, elle est ce qui manque. Le même test préserve le cas de mesure
  // nulle, où l'arrivée EST le départ et ne doit pas être redoublée.
  const fin = out[out.length - 1]!
  if (fin[0] !== x1 || fin[1] !== y1) out.push([x1, y1, press])
  return out
}

/**
 * APLATISSEMENT D'UNE QUADRATIQUE — par ÉLÉVATION DE DEGRÉ, jamais par un
 * second aplatisseur.
 *
 * Une quadratique EST une cubique, exactement et sans approximation :
 * `c1 = (p0 + 2q)/3`, `c2 = (p1 + 2q)/3`. Lui écrire son propre critère de
 * platitude aurait été un second producteur de la même chose — le défaut que ce
 * module entier existe pour fermer (leçon n°66). Le banc le prouve : les deux
 * chemins rendent les MÊMES octets.
 *
 * ⚠️ `(p0 + 2q)/3` ET NON `p0 + ⅔·(q − p0)`, qui est pourtant la forme qu'on
 * lit partout. Les deux sont la même algèbre et n'ont pas la même arithmétique :
 * la seconde arrondit `2/3` d'abord, puis multiplie, puis ajoute — trois
 * arrondis — et rend 199,999 999 999 999 97 là où la première rend 200 tout
 * rond, d'une seule division correctement arrondie. La différence est d'un ulp,
 * et un ulp suffit à faire diverger deux tracés qu'on annonce identiques.
 */
export function bezierQuadPoints(
  x0: number, y0: number, qx: number, qy: number, x1: number, y1: number,
  press: number, tol = TOL_PRIMITIVE,
): number[][] {
  return bezierPoints(
    x0, y0,
    (x0 + 2 * qx) / 3, (y0 + 2 * qy) / 3,
    (x1 + 2 * qx) / 3, (y1 + 2 * qy) / 3,
    x1, y1, press, tol,
  )
}
