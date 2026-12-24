// Testa o site em computador e celular. Uso: node test/site-e2e.js <pasta do site ou endereço> [pasta das imagens]
const { chromium } = require('playwright')
const assert = require('node:assert/strict'), fs = require('node:fs'), http = require('node:http'), path = require('node:path')
const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp', woff2: 'font/woff2' }, BAD = /\bundefined\b|\bNaN\b|\[object|\bnull\b/
;(async () => {
  const [from, shots] = process.argv.slice(2), all = [], bad = []; let url = from, server
  if (!/^https?:/.test(from)) { server = http.createServer((q, r) => { const f = path.join(from, path.normalize(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': TYPE[f.split('.').pop()] || 'text/plain' }); r.end(b) }) }); await new Promise(ok => server.listen(0, '127.0.0.1', ok)); url = `http://127.0.0.1:${server.address().port}/` }
  const b = await chromium.launch()
  try {
    await Promise.all([['pc', { viewport: { width: 1366, height: 820 } }], ['celular', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel) Mobile' }]].map(async ([name, o]) => {
      const errors = []; const c = await b.newContext(o), p = await c.newPage(); p.setDefaultTimeout(20000)
      p.on('pageerror', e => errors.push(`${name}: ${e.message}`)); p.on('console', m => { if (m.type() === 'error') errors.push(`${name}: ${m.text()} ${m.location().url}`) })
      const look = async (n, wait) => {
        await p.locator(wait).first().waitFor(); await p.waitForTimeout(500)
        const r = await p.evaluate(() => ({ t: document.querySelector('main').innerText, x: document.documentElement.scrollWidth - innerWidth })); if (BAD.test(r.t)) bad.push(`${name} ${n}: ${r.t.match(BAD)[0]}`); if (r.x > 0) bad.push(`${name} ${n}: passa ${r.x}px`); if (/Não consegui/.test(r.t)) bad.push(`${name} ${n}: sem dados`)
        if (shots) { await p.evaluate(async () => { for (let y = 0; y < Math.min(document.body.scrollHeight, 6000); y += 600) { scrollTo(0, y); await new Promise(r => setTimeout(r, 60)) } scrollTo(0, 0) }); await p.waitForTimeout(700); await p.screenshot({ path: path.join(shots, `site-${name}-${n}.png`), fullPage: n === 'inicio' || n === 'campeao' }) }
      }
      const go = async (h, n, wait) => { await p.evaluate(h => { location.hash = h }, h); await look(n, wait) }
      await p.goto(url); await look('inicio', '.five .lead'); assert.match(await p.locator('.btn.main').first().getAttribute('href'), /Nexo-instalador\.zip$/); assert.equal(await p.locator('[data-share]').count(), name === 'celular' ? 2 : 0)
      await go('#/campeoes', 'campeoes', '#grid .cc'); await p.locator('#q').fill('ahri'); assert.equal(await p.locator('#grid .cc').count(), 1); await p.locator('#grid .cc').click(); await look('campeao', '.runes .rn.on'); assert.match(p.url(), /campeao\/Ahri/)
      assert.equal(await p.locator('.runes .rn.on').count(), 6); await p.locator('[data-opt="1"]').click(); await p.locator('[data-opt="1"].on').waitFor()
      await p.locator('.it').first().click(); await p.locator('dialog[open] .desc').waitFor(); await p.keyboard.press('Escape')
      for (const [t, w] of [['habilidades', '.sp'], ['confrontos', 'tbody tr'], ['skins', '[data-skin]']]) await go('#/campeao/Ahri/mid/' + t, t, w)
      await go('#/campeao/Ahri/aram/build', 'aram', '.runes .rn.on'); await go('#/melhores/jungle', 'melhores', '.rank .badge'); const first = await p.locator('.rank tbody .champ').first().innerText(); await p.locator('#tier').selectOption('master_plus'); await p.locator('.note', { hasText: 'mestre ou mais' }).waitFor(); assert.ok(first)
      await go('#/itens', 'itens', '.ilist button'); await go('#/runas', 'runas', '.rlist button'); await go('#/patch', 'patch', '.part'); await go('#/baixar', 'baixar', '.steps'); await go('#/campeao/NaoExiste', 'nada', '.empty')
      await p.locator('#find').click(); await p.locator('#sq').fill('zed'); await p.keyboard.press('Enter'); await p.locator('.who h1', { hasText: 'Zed' }).waitFor(); await p.goBack(); await p.getByText('Campeão não encontrado').waitFor()
      // Estatísticas fora do ar: o resto continua funcionando.
      await p.route('**/lol-api-champion.op.gg/**', r => r.abort()); const n = errors.length; await p.reload(); await p.evaluate(() => { location.hash = '#/' }); await p.getByRole('button', { name: 'Tentar de novo' }).waitFor(); await p.evaluate(() => { location.hash = '#/campeoes' }); await p.locator('#grid .cc').first().waitFor(); errors.splice(n)
      all.push(...errors); await c.close()
    }))
    assert.deepEqual([all, bad], [[], []]); console.log('Site: OK')
  } finally { await b.close(); if (server) server.close() }
})().catch(e => { console.error(e); process.exit(1) })
