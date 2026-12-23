// Fluxo completo no app de verdade. Uso: xvfb-run -a node test/e2e.js [pasta das imagens]
const { _electron } = require('playwright')
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path')
const mock = require('./mock')
;(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexo-')), shots = process.argv[2]
  const m = await mock.start(dir), { w } = m
  const app = await _electron.launch({ args: [path.join(__dirname, '..'), '--no-sandbox'], executablePath: require('electron'), env: { ...process.env, ...m.env } })
  const errors = []
  try {
    while (app.windows().length < 2) await new Promise(r => setTimeout(r, 100))
    const by = f => app.windows().find(p => p.url().endsWith(f))
    const win = by('index.html'), over = by('overlay.html')
    for (const p of [win, over]) { p.on('pageerror', e => errors.push(e.message)); p.on('console', c => c.type() === 'error' && errors.push(c.text())) }
    const shot = async (p, n) => { if (shots) { await p.waitForTimeout(700); await p.screenshot({ path: path.join(shots, n + '.png') }) } }
    const visible = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find(x => x.getTitle() === 'Nexo na partida').isVisible())
    await win.getByRole('heading', { name: 'Bem-vindo ao Nexo' }).waitFor(); await shot(win, '0-inicio')
    for (const b of ['Continuar', 'Continuar', 'Começar']) await win.getByRole('button', { name: b }).click()
    await win.getByText('Pronto para jogar').waitFor()
    assert.equal(await visible(), false)

    await win.getByRole('button', { name: 'Campeões', exact: true }).click()
    await win.getByRole('searchbox').fill('yasuo'); await win.locator('.grid div').hover(); await win.locator('.grid .star').click()
    await win.getByRole('button', { name: 'Agora' }).click()

    w.session = { localPlayerCellId: 0, myTeam: [{ cellId: 0, championId: 0, championPickIntent: 0, assignedPosition: 'middle' }, { cellId: 1, championId: 64, assignedPosition: 'jungle' }], theirTeam: [{ championId: 103 }], bans: { myTeamBans: [22], theirTeamBans: [] } }
    w.phase = 'ChampSelect'
    await win.getByRole('heading', { name: 'Seus favoritos nesta rota' }).waitFor()
    await win.getByRole('heading', { name: 'Opções de banimento' }).waitFor()
    await win.getByRole('heading', { name: 'Combinam com Lee Sin' }).waitFor()
    assert.equal(await win.locator('.advice section', { hasText: 'Opções de banimento' }).locator('img[alt=Yasuo]').count(), 0, 'não sugere banir favorito')
    await shot(win, '1a-sugestoes')
    w.session = { localPlayerCellId: 0, myTeam: [{ cellId: 0, championId: 0, championPickIntent: 238, assignedPosition: 'middle' }], theirTeam: [{ championId: 103 }] }
    await win.getByRole('heading', { name: 'Zed' }).waitFor()
    await win.getByText('Você com Zed:').waitFor(); await win.getByText('Faz 50 dias').waitFor(); await win.getByText('Vence mais em partidas longas').waitFor()
    assert.equal(w.log.length, 0, 'nada é enviado sem pedir')
    await shot(win, '1-selecao')
    await win.locator('section', { hasText: 'Toque num item' }).locator('[data-info="i:3031"]').first().click()
    await win.locator('.desc', { hasText: /Penetração de Armadura|Dano de Ataque/ }).waitFor(); await win.getByRole('button', { name: 'Fechar' }).click()
    await win.getByRole('button', { name: 'Comparar com o patch' }).click(); await win.getByText('Itens que entraram').waitFor()
    await win.locator('#vs').selectOption('103'); await win.getByText('Buscando a build desse').waitFor({ state: 'detached' })
    await win.locator('#vs').selectOption('')
    await win.getByRole('radio', { name: 'Opção 2' }).check()
    await win.getByRole('button', { name: 'Guardar como minha' }).click(); await win.getByText('Sua build').waitFor()
    await win.getByRole('button', { name: 'Enviar para o LoL' }).click()
    await win.getByText('Feitiços: enviado').waitFor()
    assert.equal(w.sets.itemSets[0].blocks[1].items[0].id, '6701', 'envia a opção escolhida')
    assert.ok(w.pages.some(p => p.name === 'Minha página') && w.pages.some(p => p.name === 'Nexo: Zed'))
    assert.deepEqual(w.sets.itemSets.map(s => s.title), ['Nexo: Zed', 'Minha lista'])
    assert.deepEqual(w.log.find(l => l[0] === 'PATCH')[2], { spell1Id: 14, spell2Id: 4 })

    await win.getByRole('button', { name: 'Ajustes' }).click()
    await win.getByLabel('Enviar a build sozinho').check()
    await shot(win, '5-ajustes')
    w.log.length = 0
    w.session = { ...w.session, myTeam: [{ cellId: 0, championId: 103, assignedPosition: 'middle' }] }
    await win.waitForTimeout(3500)
    assert.equal(w.log.filter(l => l[0] === 'PATCH').length, 1, 'envio automático acontece uma vez')
    assert.equal(w.pages.filter(p => p.name.startsWith('Nexo')).length, 1, 'reaproveita a própria página')

    w.phase = 'InProgress'
    w.live = { gameData: { gameTime: 754, gameMode: 'CLASSIC' }, activePlayer: { riotId: 'Eu#BR1', level: 8, currentGold: 1310, abilities: { Q: { abilityLevel: 4 }, W: { abilityLevel: 1 }, E: { abilityLevel: 1 }, R: { abilityLevel: 1 } } }, allPlayers: [{ riotId: 'Eu#BR1', championName: 'Ahri', rawChampionName: 'game_character_displayname_Ahri', position: 'MIDDLE', level: 8, items: [{ itemID: 1036, count: 1 }], scores: { kills: 4, deaths: 1, assists: 3, creepScore: 82 } }] }
    await win.getByRole('button', { name: 'Agora' }).click()
    await over.getByText('4/1/3').waitFor()
    assert.equal(await win.getByText('Time azul').count(), 0, 'elo dos jogadores vem desligado')
    await win.getByRole('button', { name: 'Ajustes' }).click()
    await win.getByLabel('Elo dos jogadores da partida').check()
    await win.getByRole('button', { name: 'Agora' }).click()
    await win.getByRole('heading', { name: 'Time azul' }).waitFor()
    await win.getByText('Nome oculto').waitFor()
    await over.getByText('Opção 2').waitFor()
    assert.equal(await visible(), true)
    await win.getByRole('button', { name: 'Ajustes' }).click()
    await win.locator('[data-key=keyCycle]').click(); await win.keyboard.press('Control+Shift+X'); await win.getByText('já é usado em outra').waitFor()
    await win.locator('[data-key=keyCycle]').click(); await win.keyboard.press('Alt+F9'); await win.locator('[data-key=keyCycle]', { hasText: 'Alt+F9' }).waitFor()
    await win.getByLabel('Painel mini').check(); await over.getByText('Opção 2').waitFor({ state: 'detached' }); await win.getByLabel('Painel mini').uncheck()
    await win.getByRole('button', { name: 'Mover com o mouse' }).click(); await over.getByText('Arraste para mover').waitFor(); await win.getByRole('button', { name: 'Pronto, guardar' }).click()
    await win.getByLabel('Mostrar só com a tecla').check(); await win.waitForTimeout(300); assert.equal(await visible(), false); await win.getByLabel('Mostrar só com a tecla').uncheck()
    await win.getByLabel('Tema').selectOption('light'); await win.getByLabel('Cor', { exact: false }).first().waitFor(); await shot(win, '7-claro')
    await win.getByRole('button', { name: 'Agora' }).click()
    await shot(win, '2-partida'); await shot(over, '3-painel')

    w.live = null; w.phase = 'Lobby'; w.session = null
    await win.getByText('Pronto para jogar').waitFor()
    assert.equal(await visible(), false)
    await win.getByRole('button', { name: 'Melhores do patch' }).click()
    await win.locator('tr.click').first().waitFor(); await shot(win, '4-melhores')
    await win.locator('tr.click').nth(2).click()
    await win.getByRole('heading', { name: 'Mais difíceis' }).waitFor()
    await win.getByRole('button', { name: 'Meu perfil' }).click()
    await win.getByText('Vitória').first().waitFor(); await shot(win, '6-perfil')

    await win.keyboard.press('Control+k'); await win.locator('#find').fill('ahri'); await win.keyboard.press('Enter'); await win.getByRole('heading', { name: 'Ahri' }).waitFor(); await shot(win, '8-ahri-claro')
    w.statsDown = true
    await win.getByRole('button', { name: 'Campeões', exact: true }).click()
    await win.getByRole('searchbox').fill('lux')
    await win.locator('#grid [data-champ]').click()
    await win.getByText('runas recomendadas pelo próprio LoL').waitFor()
    fs.rmSync(path.join(dir, 'lol', 'lockfile'))
    await win.getByText('LoL fechado').waitFor()
    assert.deepEqual(errors.filter(e => !/500/.test(e)), [])
    console.log('Fluxo completo: OK')
  } finally { await app.close().catch(() => {}); m.close(); fs.rmSync(dir, { recursive: true, force: true }) }
})().catch(e => { console.error(e); process.exit(1) })
