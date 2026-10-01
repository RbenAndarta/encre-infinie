import {
  D_MAX, fiche, erreur,
  type Cadre, type CadreResolu, type Commande,
} from '../schema'
import { TOL_PRIMITIVE } from '../../primitives'
import { estApiErreur } from '../file'
import { boiteDesTraits, resoudreCadre, versCadre } from '../cadre'
import { simplifier } from '../../quickshape'
import { VERSION_API } from './meta'
import type { Kit } from '../style'
import type { RegistreObjets } from '../objets'
import type { ApiHote } from '../hote'
import type { Session } from './session'

/**
 * LA TOLÉRANCE DE SIMPLIFICATION DEMANDÉE, en unités de cadre.
 *
 * Elle est DÉLIBÉRÉMENT la moitié de la tolérance d'aller-retour que la spec
 * promet (0,5 unité, banc 5) : la simplification en consomme au plus la moitié,
 * et le ré-échantillonnage du parseur n'en ajoute pas sur un segment droit. Le
 * chiffre n'est donc pas un réglage de confort, c'est la moitié d'un budget
 * écrit ailleurs.
 *
 * ⚠️ ELLE A UN PLANCHER, et sans lui elle ne veut rien dire. « 0,25 unité de
 * cadre » est une distance MONDE qui vaut `0,25 · u` : sur un cadre mille fois
 * plus étroit que le trait, elle devient mille fois plus fine que la géométrie
 * elle-même, donc Douglas-Peucker ne simplifie plus RIEN et rend tous les
 * points. Le plancher est la précision du trait — `TOL_PRIMITIVE` px de dessin
 * du trait, ramenés en unités de cadre — parce que simplifier plus finement que
 * ça ne décrit plus une forme, seulement du bruit d'échantillonnage.
 */
const TOL_RELECTURE = 0.25


/**
 * LE PLAFOND DE POINTS D'UN `d` RENDU — et c'est LA SYMÉTRIE qui le fixe, pas
 * le confort.
 *
 * `document.trait` promet un chemin que `dessin.chemins` REJOUE. Or l'entrée de
 * `dessin.chemins` borne son `d` à `D_MAX` caractères : un trait de geste, qui
 * n'a AUCUN plafond de points (un `pointermove` par événement, rangés 1:1 à la
 * fin du geste), produirait un `d` de plusieurs centaines de milliers de
 * caractères — refusé par le schéma. La symétrie promise casserait selon la
 * forme du trait, ce qui est le pire mode d'échec : elle marche jusqu'au jour
 * où elle ne marche plus.
 *
 * 700 points font au plus ~25 caractères chacun sur des coordonnées de cadre
 * ordinaires (« L 123.45 678.9 »), soit moitié moins que `D_MAX`. Le plafond est
 * donc plus strict que `POINTS_MAX_BEZIER` (4 096) délibérément : c'est la
 * LONGUEUR de `d`, et non le nombre de points, qui borne l'aller-retour.
 */
const POINTS_RELECTURE_MAX = 700

/**
 * LE GRAIN DE REPRISE DE LA SIMPLIFICATION, en points.
 *
 * ⚠️ IL EXISTE PARCE QUE DOUGLAS-PEUCKER EST QUADRATIQUE DANS SON PIRE CAS, et
 * que ce pire cas n'est pas exotique : une quasi-droite BRUITÉE — exactement ce
 * qu'un trait de règle tremblé produit — fait dégénérer la récursion en
 * `n` niveaux d'un point. Mesuré hors navigateur sur le simplificateur du
 * dépôt, tolérance 0,25 : **700 points = 6,78 ms**, au-dessus du budget de
 * frame de la file ; **256 points = 0,785 ms**, largement dessous. La borne par
 * frame ne peut donc pas venir du seul plafond de points, elle vient d'ici.
 *
 * Le travail est découpé en TRANCHES CONTIGUËS d'au plus ce nombre de points,
 * simplifiées chacune par le simplificateur du dépôt — jamais une seconde
 * implémentation (leçon n°96). Le résultat diffère d'un Douglas-Peucker global
 * en ceci qu'il RETIENT les bornes de tranche : il est donc plus riche, jamais
 * plus grossier, et la tolérance reste tenue partout.
 */
const TRANCHE_RELECTURE = 256

/** Les points d'un profil de pression rendu : cinq abscisses, de 0 à 1. */
const ABSCISSES_PRESSION = [0, 0.25, 0.5, 0.75, 1] as const

/** Deux décimales : au-delà, `dessin.chemins` ne rejouerait pas plus fidèlement
 * et le `d` grossirait pour rien. */
const arr = (v: number): string => String(Math.round(v * 100) / 100)

/**
 * LE PROFIL DE PRESSION, PAR ABSCISSE CURVILIGNE — la MÊME grandeur que celle
 * sur laquelle l'ÉCRITURE l'applique (`appliquerPression`, `src/api/chemin.ts`,
 * qui parcourt le sous-chemin à la longueur).
 *
 * ⚠️ PRENDRE LE POINT D'INDICE `q · (n − 1)` AURAIT ÉTÉ UNE AUTRE GRANDEUR, et
 * l'asymétrie ne se voit pas sur un tracé régulier. Sur un geste rapide-puis-
 * lent — la moitié des points sur le dernier dixième du trajet —, « le point du
 * milieu » et « le milieu du trajet » désignent deux endroits très différents :
 * relire puis rejouer décalait le profil le long du trait, en répondant `ok`.
 * On interpole donc entre les deux sommets qui encadrent la longueur visée.
 *
 * Les abscisses sont croissantes, d'où le curseur `k` qui ne recule jamais :
 * le balayage est linéaire, pas quadratique.
 */
function profilParArc(brut: number[][], gardes: number[]): Array<[number, number]> {
  const n = gardes.length
  const pression = (i: number): number => brut[gardes[i]!]![2]!
  if (n < 2) return ABSCISSES_PRESSION.map((q) => [q, +pression(0).toFixed(3)])
  const cum = new Float64Array(n)
  for (let k = 1; k < n; k++) {
    const a = brut[gardes[k - 1]!]!
    const b = brut[gardes[k]!]!
    cum[k] = cum[k - 1]! + Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!)
  }
  const total = cum[n - 1]!
  const out: Array<[number, number]> = []
  let k = 1
  for (const q of ABSCISSES_PRESSION) {
    // Un trait de longueur nulle (tous ses points au même endroit) n'a pas
    // d'abscisse : sa pression est celle de son premier point, partout.
    if (!(total > 0)) {
      out.push([q, +pression(0).toFixed(3)])
      continue
    }
    const cible = q * total
    while (k < n - 1 && cum[k]! < cible) k++
    const l0 = cum[k - 1]!
    const t = cum[k]! > l0 ? (cible - l0) / (cum[k]! - l0) : 0
    out.push([q, +(pression(k - 1) + (pression(k) - pression(k - 1)) * t).toFixed(3)])
  }
  return out
}

/**
 * UN POINT DU TRAIT, EN UNITÉS DE CADRE — DEUX CONVERSIONS, ET CHACUNE EST
 * NOMMÉE (leçon n°50).
 *
 * Les points sont en px de DESSIN relatifs à l'origine du TRAIT et à SON
 * `drawZoom` : divisés par lui puis décalés de l'origine, ils deviennent des
 * unités MONDE du nœud du trait. `versCadre` fait la seconde, monde → unités de
 * CADRE, avec le `u` et l'angle du CADRE. Mélanger les deux zooms serait le
 * piège d'unité dans sa forme la plus coûteuse : une géométrie qui a l'air
 * juste. Le troisième canal traverse tel quel — il n'a pas d'unité de position.
 */
function pointEnCadre(
  s: { originX: number; originY: number; drawZoom: number; points: Float32Array },
  i: number, r: CadreResolu,
): number[] {
  const wx = s.originX + s.points[i * 3]! / s.drawZoom
  const wy = s.originY + s.points[i * 3 + 1]! / s.drawZoom
  const c = versCadre(r, wx, wy)
  return [c.x, c.y, s.points[i * 3 + 2]!]
}

export function commandesDocument(
  hote: ApiHote,
  session: Session,
  registre: () => RegistreObjets,
  kit: () => Kit,
): Commande<never, unknown>[] {
  /**
   * LA TABLE GROUPE → NOM, CONSTRUITE UNE FOIS PAR APPEL.
   *
   * Chercher le nom d'un trait dans la liste des objets coûterait O(objets) PAR
   * TRAIT : sur un document à cinq cents objets et cinq mille traits décrits,
   * c'est deux millions et demi de comparaisons pour une simple LECTURE, dans
   * le ticker de drainage. C'est la même raison qui a donné sa forme plurielle
   * à `idsParGroupe` (`hote.ts`).
   */
  const tableDesNoms = (): Map<number, string> => registre().nomsParGroupe()
  /**
   * LE NOM D'UN SEUL GROUPE — une recherche directe, et non la table ci-dessus.
   *
   * `tableDesNoms` existe parce que `document.traits` pose la question des
   * milliers de fois ; la construire pour UN `get` allouerait une `Map` de tous
   * les objets du document à chaque `document.trait`. Le bon choix dépend du
   * nombre de questions, pas du goût : une fois, on cherche ; mille fois, on
   * indexe.
   */
  const nomDuGroupe = (groupId: number | undefined): string | null =>
    groupId === undefined ? null : registre().nomDuGroupe(groupId)

  /** Un trait VIVANT au sens du document : ni annulé, ni gomme. */
  const vivant = (s: { deleted: boolean; erase: boolean }): boolean => !s.deleted && !s.erase

  /**
   * ⚠️ LA BROSSE NE SE RELIT PAS, ET LES DEUX DESCRIPTIONS LE DISENT.
   *
   * La spec la liste dans les résumés, mais la donnée N'EXISTE PAS : un
   * `StrokeRec` porte un `BrushOptions` — une géométrie (taille, amincissement,
   * fuseaux) — et non le NOM de la brosse qui l'a produite. Aucun `BrushKind`
   * n'est rangé sur le trait ni dans le format d'enregistrement, et l'y ajouter
   * serait un changement de moteur ET de format, hors de cette tranche.
   *
   * On l'ÉCRIT donc dans la description que `api.schemas` et `api.aide` servent au
   * modèle, plutôt que de la deviner à sa place : rendre `brosse: "pen"` par
   * défaut aurait fait rejouer à la plume ce qui avait été tracé au fusain, en
   * répondant « ok » (leçon n°78). Le coût, annoncé, est que le rejeu demande de
   * redonner la brosse ; le banc 5 le dit dans son libellé.
   */
  return [
    {
      ...fiche('document.infos'),
      executer: () => {
        /**
         * ⚠️ LE CADRE DE SESSION PEUT ÊTRE DEVENU INVALIDE — un repère supprimé
         * depuis le `session.cadre` qui le désigne. Laisser passer le refus
         * ferait échouer la commande de CONTEXTE tout entière : le modèle
         * perdrait les calques, les objets et le kit pour une borne qu'il n'a
         * pas demandée. On rend donc le reste, et on NOMME ce qui manque plutôt
         * que de rendre une boîte silencieusement nulle (leçon n°64).
         */
        let r: CadreResolu | null = null
        let cadreRefus: string | null = null
        try {
          r = resoudreCadre(session.cadre, hote)
        } catch (err) {
          cadreRefus = estApiErreur(err) ? err.message : String(err)
        }
        /**
         * UNE SEULE PASSE POUR LES DEUX GRANDEURS — le compte des traits vivants
         * et l'enveloppe de leur encre. Sans allocation : un `filter` sur cent
         * mille traits construirait un tableau de cent mille entrées pour en
         * lire la longueur.
         *
         * ⚠️ LE FILTRE DE NŒUD EST CE QUI REND LES BORNES LISIBLES. Additionner
         * les coordonnées de deux nœuds différents donnerait une boîte qui a
         * l'air juste et désigne un endroit qui n'existe pas (leçon n°50) :
         * l'enveloppe ne compte donc QUE les traits du nœud du cadre, comme
         * `boiteDesTraits`. `nbTraits`, lui, compte tout le document — c'est la
         * question « combien y a-t-il de traits », pas « combien ici ».
         */
        let nbTraits = 0
        /** Les APLATS (pot de peinture, T2) — comptés À PART, jamais pris pour des
         * traits ; la clef n'est rendue que s'il y en a (un document de traits
         * répond exactement comme avant). Leur emprise entre dans les bornes :
         * ce sont des objets du document, comme l'encre. */
        let nbAplats = 0
        /** Les IMAGES (calque-image T2) — même règle que les aplats : comptées à
         * part, clef rendue seulement s'il y en a, emprise dans les bornes. */
        let nbImages = 0
        let wx0 = Infinity, wy0 = Infinity, wx1 = -Infinity, wy1 = -Infinity
        for (const s of hote.strokes) {
          if (!vivant(s)) continue
          if (s.forme === undefined) nbTraits++
          else if (s.forme === 'aplat') nbAplats++
          else nbImages++
          if (r === null || (s.nd ?? 0) !== r.nd) continue
          if (s.wx0 < wx0) wx0 = s.wx0
          if (s.wy0 < wy0) wy0 = s.wy0
          if (s.wx1 > wx1) wx1 = s.wx1
          if (s.wy1 > wy1) wy1 = s.wy1
        }
        /**
         * ⚠️ UNE BORNE, ET ELLE S'ANNONCE COMME TELLE. Sur un cadre PENCHÉ, les
         * quatre coins de l'enveloppe monde tournent : la boîte rendue contient
         * toute l'encre mais peut être plus large que son enveloppe stricte.
         * C'est le seul écart, il va toujours dans le sens sûr, et l'alternative
         * — quatre `versCadre` par trait — coûterait un demi-million d'appels
         * trigonométriques sur un gros document, pour une commande de contexte.
         */
        let bornes: { x: number; y: number; w: number; h: number } | null = null
        if (r !== null && wx1 > wx0) {
          let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
          for (const [wx, wy] of [[wx0, wy0], [wx1, wy0], [wx1, wy1], [wx0, wy1]] as const) {
            const c = versCadre(r, wx, wy)
            if (c.x < x0) x0 = c.x
            if (c.x > x1) x1 = c.x
            if (c.y < y0) y0 = c.y
            if (c.y > y1) y1 = c.y
          }
          bornes = { x: +x0.toFixed(3), y: +y0.toFixed(3), w: +(x1 - x0).toFixed(3), h: +(y1 - y0).toFixed(3) }
        }
        return {
          nom: hote.nomDocument(),
          build: hote.build,
          versionApi: VERSION_API,
          nbTraits,
          ...(nbAplats > 0 ? { nbAplats } : {}),
          ...(nbImages > 0 ? { nbImages } : {}),
          bornes,
          cadre: r === null ? null : { nd: r.nd, hUnites: +r.hUnites.toFixed(3) },
          cadreRefus,
          calques: hote.calques(),
          reperes: hote.reperes(),
          objets: registre().lister().map((o) => o.nom),
          kit: { presets: { ...kit().presets } },
          promptCanevas: kit().prompt,
        }
      },
    },
    {
      ...fiche('document.traits'),
      /**
       * DÉCOUPABLE, PARCE QUE LE COÛT SUIT LE DOCUMENT ET NON L'ENTRÉE.
       *
       * `max` plafonne ce qui SORT, jamais ce qui est PARCOURU : un document de
       * cent mille traits dont deux tiennent dans le cadre demande cent mille
       * tests avant de rendre deux résumés. `executer` est réservé à ce qui est
       * borné par son schéma (contrat de `file.ts`) ; ici, seul un pas repris
       * frame après frame tient le budget de 3 ms. Le grain est le TRAIT, et il
       * n'écrit rien : une reprise coupée ne laisse aucune trace au document,
       * d'où l'absence d'`annule()`.
       */
      demarrer: (e: { cadre?: Cadre; boite?: { x: number; y: number; w: number; h: number }; calqueId?: number; objet?: string; max?: number }) => {
        const r = resoudreCadre(e.cadre ?? session.cadre, hote)
        const max = e.max ?? 200
        const filtreObjet = e.objet === undefined ? null : registre().parNom(e.objet)
        if (e.objet !== undefined && filtreObjet === null) {
          throw erreur('inconnu', `objet « ${e.objet} » inconnu`)
        }
        // LA FENÊTRE DE LECTURE : la boîte demandée, ou le cadre entier.
        const fx0 = e.boite?.x ?? 0
        const fy0 = e.boite?.y ?? 0
        const fx1 = e.boite === undefined ? 1000 : e.boite.x + e.boite.w
        const fy1 = e.boite === undefined ? r.hUnites : e.boite.y + e.boite.h
        const noms = tableDesNoms()
        const out: unknown[] = []
        // Un tableau d'UN élément, réutilisé : `boiteDesTraits` prend une liste,
        // et en allouer une par trait ferait cent mille tableaux jetables.
        const un: number[] = [0]
        let i = 0
        let tronque = false
        return {
          pas(finMs: number): boolean {
            while (i < hote.strokes.length) {
              // Le temps se lit tous les 256 traits : `performance.now()` à
              // chaque tour coûterait plus que le test qu'il garde.
              if ((i & 255) === 0 && performance.now() >= finMs) return false
              const s = hote.strokes[i]!
              i++
              // Un APLAT n'est pas un trait (T2) : ni points, ni brosse, ni taille.
              // Sa relecture par la façade (genre « aplat », sommets d'anneaux)
              // est une commande à venir ; ici il n'est ni décrit, ni travesti.
              if (s.forme !== undefined) continue
              if (!vivant(s) || (s.nd ?? 0) !== r.nd) continue
              if (e.calqueId !== undefined && s.layerId !== e.calqueId) continue
              if (filtreObjet !== null && s.groupId !== filtreObjet.groupId) continue
              un[0] = s.id
              const b = boiteDesTraits(hote, un, r)
              if (b === null) continue
              // Hors de la fenêtre : on ne le décrit pas — le cadre EST la
              // question posée.
              if (b.x + b.w < fx0 || b.x > fx1 || b.y + b.h < fy0 || b.y > fy1) continue
              out.push({
                id: s.id,
                calqueId: s.layerId,
                objet: s.groupId === undefined ? null : noms.get(s.groupId) ?? null,
                couleur: s.color,
                opacite: s.alpha,
                // EN UNITÉS DE CADRE, comme la boîte — voir la note de
                // `document.trait` : `s.brush.size` est en px de dessin du
                // TRAIT, et les deux ne coïncident que dans son cadre de pose.
                taille: +(s.brush.size / (s.drawZoom * r.u)).toFixed(4),
                boite: b,
                nbPoints: s.points.length / 3,
              })
              if (out.length >= max) {
                // TRONQUÉ VEUT DIRE « il en restait », pas « on s'est arrêté
                // pile ». Le drapeau se pose ici, où l'on sait qu'on abandonne
                // un balayage inachevé — le déduire de `out.length === max`
                // aurait menti sur un document qui a exactement `max` traits.
                tronque = i < hote.strokes.length
                return true
              }
            }
            return true
          },
          sortie() {
            return { traits: out, tronque, cadre: { nd: r.nd, hUnites: +r.hUnites.toFixed(3) } }
          },
        }
      },
    },
    {
      ...fiche('document.trait'),
      /**
       * DÉCOUPABLE, PARCE QUE LE COÛT SUIT LE TRAIT ET NON L'ENTRÉE.
       *
       * L'entrée est un seul entier, mais le trait qu'il désigne n'a aucun
       * plafond de points : c'est le geste de l'utilisateur qui le fixe. Deux
       * bornes sont posées ici, et il faut les deux — la DÉCIMATION plafonne le
       * travail total (et la longueur du `d`), la TRANCHE plafonne le travail
       * d'UNE frame, parce que même 700 points font 6,78 ms dans le pire cas de
       * Douglas-Peucker. Le grain de reprise est la tranche ; la commande
       * n'écrit rien, donc une reprise coupée ne laisse aucune trace et il n'y a
       * pas d'`annule()`.
       */
      demarrer: (e: { id: number; cadre?: Cadre }) => {
        const r = resoudreCadre(e.cadre ?? session.cadre, hote)
        const s = hote.strokes[e.id]
        if (s === undefined || s.deleted) throw erreur('inconnu', `aucun trait ${e.id}`)
        // UN APLAT N'EST PAS UN TRACÉ (T2) : le re-exprimer en chemin le ferait
        // rejouer comme une ligne. Refus NOMMÉ plutôt qu'un `d` qui mentirait.
        if (s.forme !== undefined) {
          throw erreur('entree-invalide', `l’objet ${e.id} est ${s.forme === 'image' ? 'une image' : 'un aplat'}, pas un trait — il n’a ni points ni brosse à relire`)
        }
        const nd = s.nd ?? 0
        if (nd !== r.nd) {
          throw erreur('entree-invalide',
            `le trait ${e.id} vit dans le nœud ${nd}, le cadre est dans le nœud ${r.nd} — les unités des deux ne se comparent pas ; donne un cadre de ce nœud-là (cadre.nd)`)
        }
        const n = s.points.length / 3
        if (n === 0) throw erreur('interne', `le trait ${e.id} n’a aucun point`)
        /**
         * LA DÉCIMATION EST UN PAS RÉGULIER, ET ELLE VIENT AVANT LA CONVERSION.
         * D'abord parce qu'elle borne le `d` (voir `POINTS_RELECTURE_MAX`), mais
         * aussi parce que `versCadre` calcule un sinus et un cosinus par point :
         * convertir cinquante mille points pour en garder sept cents serait
         * payer cent mille appels trigonométriques pour rien. Le DERNIER point
         * est toujours retenu — un trait dont la fin manque n'est pas le même
         * trait.
         */
        const pasDecim = Math.max(1, Math.ceil(n / POINTS_RELECTURE_MAX))
        const brut: number[][] = []
        for (let i = 0; i < n; i += pasDecim) brut.push(pointEnCadre(s, i, r))
        if ((n - 1) % pasDecim !== 0) brut.push(pointEnCadre(s, n - 1, r))
        /**
         * LE PLANCHER DE TOLÉRANCE, en unités de cadre : `TOL_PRIMITIVE` px de
         * dessin du TRAIT valent `TOL_PRIMITIVE / s.drawZoom` unités monde, donc
         * `TOL_PRIMITIVE / (s.drawZoom · u)` unités de cadre. Sur un trait posé
         * dans ce cadre-là, `s.drawZoom · u` vaut 1 et le plancher vaut 0,02 :
         * il ne joue pas, et la relecture ordinaire est inchangée au bit.
         */
        const tol = Math.max(TOL_RELECTURE, TOL_PRIMITIVE / (s.drawZoom * r.u))
        const gardes: number[] = []
        let t = 0
        return {
          pas(finMs: number): boolean {
            while (t * TRANCHE_RELECTURE < brut.length) {
              const i0 = t * TRANCHE_RELECTURE
              // `+ 1` : la tranche INCLUT le premier point de la suivante, sinon
              // le raccord entre deux tranches ne serait simplifié par personne.
              const i1 = Math.min(brut.length, i0 + TRANCHE_RELECTURE + 1)
              for (const k of simplifier(brut.slice(i0, i1), tol)) {
                const g = i0 + k
                if (gardes[gardes.length - 1] !== g) gardes.push(g)
              }
              t++
              if (performance.now() >= finMs) break
            }
            return t * TRANCHE_RELECTURE >= brut.length
          },
          sortie() {
            let d = `M ${arr(brut[gardes[0]!]![0]!)} ${arr(brut[gardes[0]!]![1]!)}`
            for (let k = 1; k < gardes.length; k++) {
              d += ` L ${arr(brut[gardes[k]!]![0]!)} ${arr(brut[gardes[k]!]![1]!)}`
            }
            /**
             * LA DERNIÈRE GARDE DE LA SYMÉTRIE, et elle mesure au lieu
             * d'estimer. Le plafond de points suppose des coordonnées de cadre
             * ordinaires ; un trait à un million de largeurs de cadre en a de
             * treize chiffres, et son `d` déborderait. On REFUSE alors, en
             * disant le geste — plutôt que de rendre un chemin que
             * `dessin.chemins` rejetterait sans que l'appelant sache pourquoi.
             */
            if (d.length > D_MAX) {
              throw erreur('budget',
                `le trait ${e.id} est trop loin de ce cadre pour y être décrit (${d.length} caractères, plafond ${D_MAX}) — donne un cadre qui le contient`)
            }
            /**
             * ⚠️ LE TROISIÈME CANAL N'EST PAS TOUJOURS UNE PRESSION, et le dire
             * est tout l'intérêt de ce `null`. Sur un trait à rayon BAKÉ (le
             * texte, les morceaux d'une découpe — leçon n°59), ce canal porte
             * une LARGEUR en px de dessin, pas une pression dans [0, 1]. La
             * rendre sous le nom « pression » ferait relire au modèle un profil
             * qui, rejoué, multiplierait la largeur par vingt : un chiffre faux
             * présenté comme un résultat (leçon n°78).
             */
            const pression = s.brush.bakedRadius === true ? null : profilParArc(brut, gardes)
            return {
              id: e.id,
              calqueId: s.layerId,
              objet: nomDuGroupe(s.groupId),
              couleur: s.color,
              opacite: s.alpha,
              /**
               * ⚠️ LA TAILLE EST CONVERTIE, comme la boîte et le `d`.
               *
               * `s.brush.size` est en px de DESSIN au `drawZoom` DU TRAIT ;
               * `taille` de `dessin.chemins`, lui, est en unités du cadre de
               * l'appel. Les deux ne coïncident que si `s.drawZoom · u = 1`,
               * c'est-à-dire quand le trait a été posé ET relu dans le MÊME
               * cadre. Rendre la valeur brute donnait donc 8 pour une vérité de
               * 10,2 sur un trait tracé à la main relu par un cadre de vue :
               * un rejeu 28 % trop fin, et d'un facteur arbitraire dès que le
               * zoom a changé (leçon n°78). La normalisation est la même que
               * celle du plancher de tolérance, plus haut.
               */
              taille: +(s.brush.size / (s.drawZoom * r.u)).toFixed(4),
              erase: s.erase,
              boite: boiteDesTraits(hote, [e.id], r),
              d,
              pression,
              nbPoints: gardes.length,
              /** Ce que le trait porte VRAIMENT, et le drapeau qui dit que le
               * `d` n'est pas sa copie exacte : sans eux, la décimation serait
               * une perte silencieuse (leçon n°64). */
              nbPointsOrigine: n,
              decime: pasDecim > 1,
              /**
               * CE `d` NE SE REJOUE PAS, ET IL LE DIT.
               *
               * Une TAPE — un point unique — ou un trait dont toute l'étendue
               * tient sous les deux décimales du `d` rend un chemin d'un seul
               * sommet. `dessin.chemins` le REFUSE (« il faut au moins deux
               * points distincts dans un sous-chemin ») : rendu sans ce
               * drapeau, il aurait envoyé le modèle contre un refus qu'il ne
               * pouvait pas prévoir, sur un trait pourtant bien lu. Le trait
               * est décrit quand même — sa couleur, sa taille, sa boîte sont
               * vraies — mais le `d` est celui d'un point, et on ne fabrique
               * pas un second sommet fictif pour sauver les apparences
               * (leçon n°78 : un chiffre faux est pire qu'un chiffre absent).
               */
              degenere: gardes.length < 2,
            }
          },
        }
      },
    },
    {
      ...fiche('document.selection'),
      executer: () => ({ ids: hote.selection() }),
    },
  ] as Commande<never, unknown>[]
}
