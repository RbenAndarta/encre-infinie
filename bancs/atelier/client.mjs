/**
 * CLIENT DU POSTE DE L'ATELIER — `cmd(op, args)` pour les scripts de peinture,
 * et une ligne de commande pour les gestes isolés :
 *
 *   node bancs/atelier/client.mjs etat
 *   node bancs/atelier/client.mjs clic '{"sel":"#btn-calques"}'
 */

const PORT = +(process.env.ATELIER_PORT ?? 7402)

export async function cmd(op, args = {}) {
  const r = await fetch(`http://127.0.0.1:${PORT}`, { method: 'POST', body: JSON.stringify({ op, ...args }) })
  const j = await r.json()
  if (!j.ok) throw new Error(`${op} : ${j.erreur}`)
  return j.r
}

if (process.argv[1] === import.meta.filename) {
  const [op, json] = process.argv.slice(2)
  cmd(op, json ? JSON.parse(json) : {})
    .then((r) => console.log(JSON.stringify(r, null, 1)))
    .catch((e) => { console.error(String(e.message)); process.exit(1) })
}
