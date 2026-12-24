// Atualização no app de verdade: oferece, instala, reabre na versão nova e desfaz uma versão quebrada.
const { _electron } = require('playwright')
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), http = require('node:http')
const mock = require('./mock')
;(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexo-')), m = await mock.start(dir)
  let bundle = JSON.parse(fs.readFileSync(path.join(__dirname, '../update/nexo.json'), 'utf8'))
  bundle = { ...bundle, version: '9.0.0', notes: ['Teste'] }
  const srv = http.createServer((q, r) => r.end(JSON.stringify(bundle)))
  await new Promise(r => srv.listen(0, '127.0.0.1', r))
  fs.mkdirSync(m.env.NEXO_DATA, { recursive: true }); fs.writeFileSync(path.join(m.env.NEXO_DATA, 'config.json'), JSON.stringify({ welcomed: true }))
  const env = { ...process.env, ...m.env, NEXO_UPDATE: `http://127.0.0.1:${srv.address().port}` }
  const open = async () => {
    const app = await _electron.launch({ args: [path.join(__dirname, '..'), '--no-sandbox'], executablePath: require('electron'), env })
    let win; while (!(win = app.windows().find(p => p.url().endsWith('index.html')))) await new Promise(r => setTimeout(r, 100))
    return { app, win }
  }
  const state = () => JSON.parse(fs.readFileSync(path.join(m.env.NEXO_DATA, 'versoes/estado.json'), 'utf8'))
  // Em teste, não deixa o app reabrir sozinho fora do controle do Playwright.
  const update = async ({ app, win }) => {
    await app.evaluate(({ app }) => { app.relaunch = () => { global.reabriu = true } })
    const closed = app.waitForEvent('close')
    await win.getByRole('button', { name: 'Atualizar', exact: true }).click(); await closed
  }
  const version = async win => (await win.evaluate(() => window.nexo.call('state'))).value.version
  try {
    let a = await open()
    await a.win.getByText('Versão 9.0.0 disponível').waitFor()
    await a.win.getByText('LoL conectado').waitFor()
    if (process.argv[2]) await a.win.screenshot({ path: process.argv[2] })
    m.w.phase = 'InProgress'; await a.win.getByText('Carregando a partida').waitFor()
    await a.win.getByRole('button', { name: 'Atualizar', exact: true }).click()
    await a.win.getByText('Termine a partida').waitFor()
    m.w.phase = 'Lobby'; await a.win.getByText('Pronto para jogar').waitFor()
    await update(a)
    a = await open()
    assert.equal(await version(a.win), '9.0.0'); await a.win.getByText('Pronto para jogar').waitFor()
    assert.equal(state().confirmed, true)
    bundle = { ...bundle, version: '9.1.0', files: { ...bundle.files, 'src/main/main.js': 'throw new Error("quebrada")' } }
    await a.win.getByRole('button', { name: 'Ajustes' }).click(); await a.win.getByRole('button', { name: 'Sobre' }).click(); await a.win.getByRole('button', { name: 'Procurar atualização' }).click()
    await a.win.getByText('Versão 9.1.0 disponível').waitFor(); await update(a)
    // A quebrada tenta abrir, falha e é marcada; a abertura seguinte usa a instalada.
    await open().then(x => x.app.close()).catch(() => {})
    for (let i = 0; i < 50 && state().rejected !== '9.1.0'; i++) await new Promise(r => setTimeout(r, 100))
    assert.equal(state().rejected, '9.1.0')
    console.log('Atualização: OK')
  } finally { m.close(); srv.closeAllConnections(); srv.close() }
  process.exit(0)
})().catch(e => { console.error(e); process.exit(1) })
