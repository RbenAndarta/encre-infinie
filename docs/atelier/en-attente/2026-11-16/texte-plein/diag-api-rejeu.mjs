import { ouvrir, frame } from '/Users/redabenlaid/Bureau - MacBook Air de Reda/Encre infinie/.claude/worktrees/texte-plein/bancs/harnais.mjs'
const { page, fermer } = await ouvrir({ query: '?seed=50' })
const dodo = (ms) => page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
try {
  const avant = await page.evaluate(() => ({ calques: window.encre.etat ? null : null, n: window.__encre.stack.layers().length, traits: window.__encre.strokes.length }))
  await page.evaluate(() => window.__encre.rejouer(4, false))
  await dodo(800)
  const r1 = await page.evaluate(async () => { try { return await window.encre.appeler('calques.creer', { nom: 'pendant' }) } catch (e) { return 'ERR ' + (e?.message ?? e) } })
  await dodo(300)
  const pendant = await page.evaluate(() => ({ actif: window.__encre.rejeuProgres()?.actif, n: window.__encre.stack.layers().length }))
  const r2 = await page.evaluate(async () => { try { return await window.encre.appeler('dessin.primitive', { forme: 'rectangle', x1: 100, y1: 100, x2: 400, y2: 300, taille: 20, brosse: 'paint', couleur: '#d02020', calqueId: 0 }) } catch (e) { return 'ERR ' + (e?.message ?? e) } })
  await dodo(5000)
  const apres = await page.evaluate(() => ({ dernier: (() => { const X = window.__encre; const s = X.strokes[X.strokes.length - 1]; const f = X.stack.champExistant(s.layerId, s.nd ?? 0); return { id: s.id, layer: s.layerId, deleted: s.deleted, dansChamp: f ? f.has(s.id) : null, mesh: !!s.mesh } })(), actif: window.__encre.rejeuProgres()?.actif, n: window.__encre.stack.layers().length, traits: window.__encre.strokes.length, bilan: window.__encre.rejeuBilan() && { ok: window.__encre.rejeuBilan().ok } }))
  console.log(JSON.stringify({ avant, r1, pendant, r2: typeof r2 === 'string' ? r2 : JSON.stringify(r2).slice(0, 300), apres }))
} finally { await fermer() }
