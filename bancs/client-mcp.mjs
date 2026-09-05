/**
 * UN CLIENT MCP STDIO MINIMAL, pour le banc et pour lui seul.
 *
 * ⚠️ IL PARLE LE PROTOCOLE À LA MAIN, ET C'EST VOULU. Un client tiré du même
 * SDK que le serveur validerait le SDK contre lui-même : les deux
 * s'entendraient sur une convention fausse sans que rien ne le dise. Ici, le
 * banc écrit les trames et lit les réponses — si le serveur salit `stdout`
 * d'un `console.log`, ce fichier le voit tout de suite, et c'est précisément
 * la panne n°1 des serveurs MCP.
 */
import { spawn } from 'node:child_process'
import { StringDecoder } from 'node:string_decoder'

export function lancerClientMcp(commande, args, o = {}) {
  const proc = spawn(commande, args, { ...o, stdio: ['pipe', 'pipe', 'pipe'] })
  let tampon = ''
  const enAttente = new Map()
  const notifications = []
  let prochainId = 1
  const journalErreur = []
  /**
   * L'ENFANT EST-IL MORT, ET COMMENT ? Sans ce témoin, un serveur qui meurt à
   * l'`initialize` se lisait comme « il n'a pas répondu en 30 s » : trente
   * secondes d'attente pour un diagnostic faux. On le garde, et le banc peut
   * l'asserter — l'arrêt propre est un cas à lui.
   */
  let sortie = null
  proc.on('exit', (code, signal) => {
    sortie = { code, signal }
    /**
     * ⚠️ UN ENFANT MORT NE RÉPONDRA PLUS : on refuse TOUT DE SUITE ce qui
     * l'attend. Sans cela, un serveur qui meurt à l'`initialize` se lisait
     * « il n'a pas répondu en 30 s » — trente secondes pour un diagnostic
     * faux, alors que la vraie cause est déjà sur `stderr`.
     */
    for (const [id, e] of enAttente) {
      enAttente.delete(id)
      clearTimeout(e.minuteur)
      e.rejeter(new Error(
        `le serveur MCP est mort (code ${code}, signal ${signal}) sans répondre — stderr : ${journalErreur.join('')}`))
    }
  })

  /**
   * ⚠️ **TOUT `stdout`, BRUT ET NON DÉCOUPÉ.** Le découpage en lignes JSON ne
   * garde que ce qu'il a su lire ; or la question « le jeton d'appairage
   * sort-il sur stdout ? » porte sur les OCTETS, pas sur les trames. Un secret
   * recopié dans la description d'un outil est du JSON parfaitement valide :
   * aucune sonde de « ligne sale » ne le verrait passer.
   */
  const journalSortie = []
  /**
   * ⚠️ **UN `StringDecoder`, ET NON `String(morceau)`.** `stdout` arrive en
   * morceaux qui ne respectent aucune frontière de caractère : un « é » à cheval
   * sur deux `Buffer` devenait deux U+FFFD, `JSON.parse` échouait, et la trame
   * était comptée comme « ligne sale » — un FAUX ROUGE sur le cas le plus
   * important du bloc. Le serveur écrit du français accentué en quantité : ce
   * n'est pas théorique, c'est une question de taille de tampon. Le décodeur
   * garde les octets incomplets jusqu'au morceau suivant.
   *
   * `journalSortie`, lui, garde les MORCEAUX BRUTS : la sonde du jeton cherche
   * une sous-chaîne d'ASCII dans le flux entier, et `join('')` le reconstitue
   * sans dépendre du découpage.
   */
  const decodeur = new StringDecoder('utf8')

  proc.stderr.on('data', (d) => journalErreur.push(String(d)))
  proc.stdout.on('data', (d) => {
    journalSortie.push(String(d))
    tampon += decodeur.write(d)
    for (;;) {
      const saut = tampon.indexOf('\n')
      if (saut < 0) break
      const ligne = tampon.slice(0, saut).trim()
      tampon = tampon.slice(saut + 1)
      if (ligne === '') continue
      let m
      try { m = JSON.parse(ligne) } catch {
        // ⚠️ CE CAS EST LA PANNE N°1 : quelque chose a écrit sur stdout qui
        // n'est pas du JSON-RPC. On le GARDE pour que le banc puisse
        // l'asserter, au lieu de l'ignorer.
        notifications.push({ method: '__stdout_sale__', params: { ligne } })
        continue
      }
      if (m.id !== undefined && enAttente.has(m.id)) {
        const e = enAttente.get(m.id)
        enAttente.delete(m.id)
        clearTimeout(e.minuteur)
        e.resoudre(m)
      } else if (m.method !== undefined) {
        notifications.push(m)
      }
    }
  })

  const envoyer = (o) => proc.stdin.write(`${JSON.stringify(o)}\n`)

  const demander = (method, params) =>
    new Promise((resoudre, rejeter) => {
      const id = prochainId++
      const minuteur = setTimeout(() => {
        enAttente.delete(id)
        rejeter(new Error(`le serveur MCP n’a pas répondu à ${method} en 30 s — stderr : ${journalErreur.join('')}`))
      }, 30000)
      enAttente.set(id, { resoudre, rejeter, minuteur })
      envoyer({ jsonrpc: '2.0', id, method, params })
    })

  return {
    journalErreur,
    journalSortie,
    notifications,
    demander,
    /** L'état de mort de l'enfant, ou `null` s'il vit encore. */
    sortie: () => sortie,
    /**
     * Attend que l'enfant soit vraiment parti, ou rend `null`. Un `kill` rend
     * la main tout de suite : sans cette attente, « l'enfant est terminé » se
     * mesurerait sur un processus encore en train de fermer son pont.
     */
    async attendreLaFin(msMax = 8000) {
      const t0 = Date.now()
      while (sortie === null && Date.now() - t0 < msMax) {
        await new Promise((r) => setTimeout(r, 50))
      }
      return sortie
    },
    async initialiser() {
      const r = await demander('initialize', {
        protocolVersion: '2025-06-18',
        capabilities: {},
        clientInfo: { name: 'banc-encre', version: '1' },
      })
      envoyer({ jsonrpc: '2.0', method: 'notifications/initialized' })
      return r
    },
    arreter() { proc.kill('SIGTERM') },
    /**
     * LE COUPERET DU BANC. `arreter` demande poliment ; un serveur qui refuse
     * de mourir tiendrait les tuyaux stdio ouverts, et le banc rendrait son
     * bilan puis resterait pendu — ce qu'un lecteur lit comme un blocage du
     * sujet et non de l'instrument. À n'utiliser QUE là où l'arrêt n'est pas
     * lui-même ce qu'on mesure.
     */
    tuer() { if (sortie === null) proc.kill('SIGKILL') },
  }
}
