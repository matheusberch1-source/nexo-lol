// Procura falhas: clica em tudo, em tela grande e pequena, e derruba internet e LoL no meio. Uso: xvfb-run -a node test/falhas-e2e.js
const { _electron } = require('playwright')
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path')
const mock = require('./mock')
const BAD = /\bundefined\b|\bNaN\b|\[object|\bnull\b|HTTP \d|fetch failed|Cannot read|teve um problema/
// Derrubar a janela de propósito também derruba a conexão do Playwright com ela; só esse erro é esperado.
let crashing = false
process.on('uncaughtException', e => { if (crashing && /Target crashed/.test(e.message)) return; console.error(e); process.exit(1) })
;(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexo-')), m = await mock.start(dir), data = path.join(dir, 'data'), errors = [], found = new Set(), shots = process.argv[2]; let app, win
  const lock = path.join(dir, 'lol', 'lockfile'), key = fs.readFileSync(lock)
  const open = async () => {
    app = await _electron.launch({ args: [path.join(__dirname, '..'), '--no-sandbox'], executablePath: require('electron'), env: { ...process.env, ...m.env } })
    while (!(win = app.windows().find(p => p.url().endsWith('index.html')))) await new Promise(r => setTimeout(r, 100))
    win.setDefaultTimeout(9000); win.on('pageerror', e => errors.push(e.message)); win.on('console', c => { if (c.type() === 'error' && !/Failed to load resource/.test(c.text())) errors.push(c.text()) })
    await win.locator('#splash').waitFor({ state: 'detached' })
    await app.evaluate(({ shell, dialog }) => { shell.openExternal = async u => { global.opened = u }; dialog.showOpenDialog = async () => ({ canceled: true }) })
  }
  const size = (w, h) => app.evaluate(({ BrowserWindow }, [w, h]) => { const x = BrowserWindow.getAllWindows().find(b => b.webContents.getURL().endsWith('index.html')); x.setSize(w, h) }, [w, h])
  // Olha a tela atual: textos quebrados e coisas passando da borda.
  const look = async where => {
    const r = await win.evaluate(() => { const m = document.querySelector('#main'), d = document.querySelector('dialog[open]'); return { t: (d || m).innerText, x: m.scrollWidth - m.clientWidth, d: d ? d.scrollWidth - d.clientWidth : 0, nav: (n => n.scrollHeight - n.clientHeight)(document.querySelector('nav')) } })
    const b = r.t.match(BAD); if (b) found.add(`${where}: texto "${r.t.slice(Math.max(0, b.index - 40), b.index + 40).replace(/\n/g, ' ')}"`)
    if (r.x > 1) found.add(`${where}: passa ${r.x}px da largura`); if (r.d > 1) found.add(`${where}: janela passa ${r.d}px`); if (r.nav > 1) found.add(`${where}: menu passa ${r.nav}px da altura`)
  }
  const crawl = async name => {
    if (process.env.SO_QUEDAS) return
    for (const t of ['now', 'champs', 'skins', 'tiers', 'patch', 'learn', 'profile', 'config']) {
      await win.evaluate(() => { const d = document.querySelector('dialog[open]'); if (d) d.close() }); await win.evaluate(t => go(t), t); await win.waitForTimeout(350); await look(`${name} ${t}`)
      const seen = new Set()
      for (let i = 0; i < 70; i++) {
        // Um botão de cada tipo e valor, exceto os que fecham o app ou saem da tela.
        const next = await win.evaluate(({ seen, t }) => {
          const d = document.querySelector('dialog[open]'), root = d || document.querySelector('#main')
          for (const b of root.querySelectorAll('button,select,input[type=checkbox]')) {
            if (b.disabled || !b.offsetParent) continue
            const a = [...b.attributes].filter(x => x.name.startsWith('data-')).map(x => x.name + '=' + (/^\d{2,}$/.test(x.value) ? '#' : x.value)).join(';') || b.id || b.textContent.trim()
            if (/data-(update|key|move|link)\b/.test(a) || seen.includes(a)) continue
            if (b.tagName === 'SELECT') { b.selectedIndex = b.options.length - 1; b.dispatchEvent(new Event('change', { bubbles: true })) } else b.click()
            return a
          }
          return null
        }, { seen: [...seen], t })
        if (!next) break
        seen.add(next); await win.waitForTimeout(70); await look(`${name} ${t} > ${next}`)
        const at = await win.evaluate(() => tab); if (at !== t) { await win.evaluate(t => go(t), t); await win.waitForTimeout(70) }
      }
    }
  }
  try {
    await open(); await win.evaluate(() => { pop.close() }); await size(1280, 820)
    await win.getByText('Jogador #BR1 · LoL conectado').waitFor(); await crawl('normal')
    await size(960, 620); await win.waitForTimeout(300); await crawl('pequena'); if (shots) await win.screenshot({ path: path.join(shots, '40-pequena.png') })
    await win.evaluate(() => { const d = document.querySelector('dialog[open]'); if (d) d.close() })
    for (const [k, v] of [['font', 1.5]]) await win.evaluate(([k, v]) => call('setting', { key: k, value: v }), [k, v])
    await win.waitForTimeout(300); await crawl('letra grande'); await win.evaluate(() => { const d = document.querySelector('dialog[open]'); if (d) d.close(); return call('setting', { key: 'font', value: 1 }) })
    await win.locator('[data-site]').click(); await win.waitForTimeout(200); assert.match(await app.evaluate(() => global.opened), /^https:\/\/matheusberch1-source\.github\.io\//)

    // Seleção com a internet travada: a escolha continua respondendo e o LoL falhar uma vez não reinicia nada.
    await win.evaluate(() => Promise.all([['autoImport', true], ['tier', 'gold_plus']].map(([key, value]) => call('setting', { key, value })))); m.w.statsHang = true
    m.w.session = { localPlayerCellId: 0, myTeam: [{ cellId: 0, championId: 103, assignedPosition: 'middle', spell1Id: 4, spell2Id: 14 }], theirTeam: [], actions: [] }; m.w.phase = 'ChampSelect'
    await win.getByText('Buscando a build').first().waitFor(); m.w.session.theirTeam = [{ cellId: 5, championId: 238 }]
    await win.waitForFunction(() => S.select && S.select.enemies.includes(238), null, { timeout: 4000 }); m.w.statsHang = false; m.w.release()
    await win.waitForFunction(() => S.build && S.imported, null, { timeout: 40000 })
    const sent = () => m.w.log.filter(l => l[1].endsWith('my-selection')).length, before = sent(); m.w.dropPhase = 2
    await win.waitForTimeout(3500); assert.equal(m.w.dropPhase, 0); assert.equal(sent(), before, 'não envia de novo depois de uma falha rápida'); assert.ok(await win.evaluate(() => S.connected && !!S.select))
    m.w.phase = 'Lobby'; m.w.session = null; await win.waitForFunction(() => !S.select)

    // Janela derrubada volta sozinha.
    crashing = true
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find(b => b.webContents.getURL().endsWith('index.html')).webContents.forcefullyCrashRenderer())
    const back = async () => app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows().find(b => b.webContents.getURL().endsWith('index.html')); return w && !w.webContents.isCrashed() && w.webContents.executeJavaScript('!!C && !!S') }).catch(() => false)
    let ok = false; for (let i = 0; i < 40 && !ok; i++) { await new Promise(r => setTimeout(r, 250)); ok = await back() } assert.ok(ok, 'a janela volta sozinha')
    await app.close(); crashing = false

    // Arquivos cortados no meio: o Nexo abre, guarda a cópia estragada e segue. Sem internet e sem LoL, usa o que tem.
    fs.writeFileSync(path.join(data, 'historico.json'), '{"eu":[{"id"'); fs.writeFileSync(path.join(data, 'favoritos.json'), ''); fs.rmSync(lock); m.w.statsDown = true
    await open(); await win.getByText('Olá, Jogador').waitFor(); await size(1280, 820); await crawl('LoL fechado e sem estatísticas')
    await win.evaluate(() => { const d = document.querySelector('dialog[open]'); if (d) d.close(); go('now') }); await win.locator('.mc').first().click(); await win.waitForTimeout(600); await look('partida com LoL fechado')
    fs.writeFileSync(lock, key); await win.getByText('LoL conectado').waitFor(); await win.waitForTimeout(800); assert.ok(fs.existsSync(path.join(data, 'historico.json.ruim')))
  } catch (e) { if (shots && win) await win.screenshot({ path: path.join(shots, 'falha-falhas.png') }).catch(() => {}); console.error([...found], errors); throw e } finally { await app.close().catch(() => {}); m.close(); fs.rmSync(dir, { recursive: true, force: true }) }
  assert.deepEqual([[...found], [...new Set(errors)]], [[], []]); console.log('Falhas: OK')
})().catch(e => { console.error(e); process.exit(1) })
