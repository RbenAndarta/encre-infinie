const H = '/Users/redabenlaid/Bureau - MacBook Air de Reda/Encre infinie/.claude/worktrees/ct2/bancs/'
const { ouvrir, frame } = await import(H + 'harnais.mjs')
const { page, erreurs, fermer } = await ouvrir({ base: process.argv[2], w: 1320, h: 840, query: '?seed=1' })
try {
  await frame(page, 4)
  for (const v of ['base', 'filtre', 'recible']) console.log(JSON.stringify(await page.evaluate((x) => window.__spikeB0.test(x), v)))
  console.log('erreurs', JSON.stringify(erreurs))
} finally { await fermer() }
