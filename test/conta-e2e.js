// Conta: conectar uma vez e usar com o LoL fechado. Uso: xvfb-run -a node test/conta-e2e.js [pasta das imagens]
const { _electron } = require('playwright')
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path')
const mock = require('./mock')
;(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexo-')), shots = process.argv[2], m = await mock.start(dir), lock = path.join(dir, 'lol', 'lockfile'), key = fs.readFileSync(lock)
  // Programa da Riot de mentira: anota os argumentos com que foi aberto.
  const riot = path.join(dir, 'RiotClientServices.exe'), seen = path.join(dir, 'aberto'); fs.writeFileSync(riot, `#!/bin/sh\necho "$@" > ${seen}\n`, { mode: 0o755 }); fs.rmSync(lock)
  const errors = []; let app, win
  const open = async () => {
    app = await _electron.launch({ args: [path.join(__dirname, '..'), '--no-sandbox'], executablePath: require('electron'), env: { ...process.env, ...m.env, NEXO_RIOT_CLIENT: riot } })
    while (!(win = app.windows().find(p => p.url().endsWith('index.html')))) await new Promise(r => setTimeout(r, 100))
    win.setDefaultTimeout(9000); win.on('pageerror', e => errors.push(e.message)); await win.locator('#splash').waitFor({ state: 'detached' })
  }
  const shot = async n => { if (shots) { await win.waitForTimeout(700); await win.screenshot({ path: path.join(shots, n + '.png'), animations: 'disabled' }) } }
  const skins = async () => { await win.getByRole('button', { name: 'Campeões', exact: true }).click(); await win.locator('#grid [data-champ="103"]').click(); await win.getByRole('button', { name: 'Skins', exact: true }).click(); await win.locator('[data-skin="0"]').waitFor() }
  try {
    await open(); for (const b of ['Continuar', 'Continuar', 'Começar']) await win.getByRole('button', { name: b }).click()
    await win.getByRole('heading', { name: 'Conecte sua conta' }).waitFor(); await win.getByText('nunca vê sua senha').waitFor(); await shot('30-conectar')
    await skins(); await win.getByRole('heading', { name: 'Conecte sua conta' }).waitFor(); assert.equal(await win.locator('.skins .no').count(), 0, 'sem conta, não inventa o que é seu')
    await win.getByRole('button', { name: 'Entrar com a Riot' }).click(); await win.getByText('Esperando você entrar').waitFor(); for (let i = 0; i < 30 && !fs.existsSync(seen); i++) await win.waitForTimeout(100)
    assert.match(fs.readFileSync(seen, 'utf8'), /--launch-product=league_of_legends --launch-patchline=live/)
    fs.writeFileSync(lock, key); await win.locator('.skins .no').first().waitFor(); await win.getByText('Jogador #BR1 · LoL conectado').waitFor(); assert.equal(await win.locator('.link').count(), 0)
    for (let i = 0; i < 50; i++) { if (await win.evaluate(async () => !!(await call('home')))) break; await win.waitForTimeout(100) }
    await app.close(); fs.rmSync(lock)

    await open(); await win.getByText('Olá, Jogador').waitFor(); await win.getByText('Jogador #BR1 · LoL fechado').waitFor(); await win.getByRole('heading', { name: 'Últimas partidas' }).waitFor(); await win.locator('.mc').first().waitFor(); await shot('31-inicio-fechado')
    await skins(); await win.locator('.skins .no').first().waitFor(); assert.equal(await win.locator('[data-skin="1"].no').count(), 0, 'a sua fica colorida'); assert.equal(await win.locator('[data-skin="2"].no').count(), 1); await win.getByText('487 RP').waitFor()
    const grey = n => win.locator(`[data-skin="${n}"] img`).evaluate(i => getComputedStyle(i).filter); assert.match(await grey(2), /grayscale\(1\)/); assert.equal(await grey(1), 'none'); await win.mouse.move(5, 500); await shot('32-skins-fechado')
    await win.getByRole('button', { name: 'Coleção' }).click(); await win.getByText('Você tem 10 de 30 skins').waitFor(); await win.getByRole('button', { name: 'Maestria perto' }).click(); await win.getByText('faltam 2.000 pontos').waitFor()
    await win.getByRole('button', { name: 'Perfil', exact: true }).click(); await win.locator('.pcard').waitFor(); await win.getByText('Guardado hoje').waitFor(); await shot('33-perfil-fechado')
    await win.locator('#status').click(); await win.getByText('Conta conectada').waitFor(); await shot('34-conta')
    assert.deepEqual(errors, []); console.log('Conta: OK')
  } catch (e) { if (shots && win) await win.screenshot({ path: path.join(shots, 'falha-conta.png') }).catch(() => {}); console.error(errors); throw e } finally { await app.close().catch(() => {}); m.close(); fs.rmSync(dir, { recursive: true, force: true }) }
})().catch(e => { console.error(e); process.exit(1) })
