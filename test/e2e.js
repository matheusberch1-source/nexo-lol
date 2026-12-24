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
    await win.route('https://raw.communitydragon.org/**', x => shots ? x.fulfill({ path: path.join(shots, '../pk/emblem-gold.png') }) : x.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg"/>' }))
    for (const p of [win, over]) { p.on('pageerror', e => errors.push(e.message)); p.on('console', c => c.type() === 'error' && errors.push(c.text())) }
    win.setDefaultTimeout(9000); over.setDefaultTimeout(9000)
    const shot = async (p, n) => { if (shots) { await p.waitForTimeout(700); await p.screenshot({ path: path.join(shots, n + '.png') }) } }
    // Mostra a página inteira, inclusive o que fica abaixo da rolagem.
    const shotAll = async (p, n) => { if (!shots) return; const h = await p.evaluate(() => document.querySelector('main').scrollHeight); const s = p.viewportSize(); await app.evaluate(({ BrowserWindow }, h) => BrowserWindow.getAllWindows().find(x => x.getTitle() === 'Nexo').setContentSize(1280, h), Math.min(h, 1050)); await shot(p, n); await p.evaluate(() => { const m = document.querySelector('main'); m.scrollTop = m.scrollHeight }); await shot(p, n + 'b'); await p.evaluate(() => { document.querySelector('main').scrollTop = 0 }) }
    const visible = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find(x => x.getTitle() === 'Nexo na partida').isVisible())
    await win.getByRole('heading', { name: 'Bem-vindo ao Nexo' }).waitFor(); await shot(win, '0-inicio')
    for (const b of ['Continuar', 'Continuar', 'Começar']) await win.getByRole('button', { name: b }).click()
    await win.getByText('Pronto para jogar').waitFor()
    assert.equal(await visible(), false)

    await win.getByRole('button', { name: 'Campeões', exact: true }).click()
    await win.getByRole('searchbox').fill('yasuo'); await win.locator('.grid div').hover(); await win.locator('.grid .star').click()
    await win.getByRole('button', { name: 'Início' }).click()

    w.session = { localPlayerCellId: 0, myTeam: [{ cellId: 0, championId: 0, championPickIntent: 0, assignedPosition: 'middle' }, { cellId: 1, championId: 64, assignedPosition: 'jungle' }], theirTeam: [{ championId: 103 }, { championId: 122 }, { championId: 51 }], bans: { myTeamBans: [22], theirTeamBans: [] } }
    w.phase = 'ChampSelect'
    await win.getByRole('heading', { name: 'Seus favoritos nesta rota' }).waitFor()
    await win.getByRole('heading', { name: 'Opções de banimento' }).waitFor()
    await win.getByRole('heading', { name: 'Combinam com Lee Sin' }).waitFor()
    assert.equal(await win.locator('.advice section', { hasText: 'Opções de banimento' }).locator('img[alt=Yasuo]').count(), 0, 'não sugere banir favorito')
    await win.getByRole('heading', { name: 'Time inimigo', exact: true }).waitFor(); assert.equal(await win.locator('.side.foe .pickc img').count(), 3)
    await shot(win, '1a-sugestoes')
    w.session = { localPlayerCellId: 0, myTeam: [{ cellId: 0, championId: 0, championPickIntent: 238, assignedPosition: 'middle' }], theirTeam: [{ championId: 103 }, { championId: 122 }, { championId: 51 }] }
    await win.getByRole('heading', { name: 'Zed' }).waitFor()
    await win.getByText('Você com Zed:').waitFor(); await win.getByText('Faz 50 dias').waitFor(); await win.getByText('Vence mais em partidas longas').waitFor()
    assert.equal(w.log.length, 0, 'nada é enviado sem pedir')
    await shot(win, '1-selecao')
    await win.locator('.path [data-info="i:3031"]').first().hover(); await win.locator('#hint.on').waitFor(); await win.locator('.path [data-info="i:3031"]').first().click()
    await win.locator('.desc', { hasText: /Penetração de Armadura|Dano de Ataque/ }).waitFor(); await win.getByRole('button', { name: 'Fechar' }).click()
    await win.getByRole('button', { name: 'Comparar com o patch' }).click(); await win.getByText('Itens que entraram').waitFor()
    await win.locator('#vs').selectOption('103'); await win.getByText('Buscando a build desse').waitFor({ state: 'detached' })
    await win.locator('textarea').fill('Cuidado com o encanto'); await win.getByRole('button', { name: 'Montar minhas runas' }).click(); await win.getByText('Anotação guardada').waitFor()
    await win.locator('[data-perk="8112"]').click(); await win.locator('[data-shard="0:5005"]').click(); await win.locator('[data-shard="0:5005"].on').waitFor(); await shotAll(win, '1b-runas')
    await win.getByRole('button', { name: 'Guardar contra Ahri' }).click(); await win.getByText('Sua build contra Ahri').waitFor(); await win.getByText('Suas anotações para esta partida').waitFor()
    await win.locator('#vs').selectOption(''); await win.getByRole('button', { name: 'Suas runas contra Ahri' }).waitFor()
    await win.getByRole('radio', { name: 'Opção 2' }).check()
    await win.getByRole('button', { name: 'Guardar como minha' }).click(); await win.getByText('Sua build, guardada').waitFor()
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
    w.live = { gameData: { gameTime: 754, gameMode: 'CLASSIC' }, activePlayer: { riotId: 'Eu#BR1', level: 8, currentGold: 1310, abilities: { Q: { abilityLevel: 4 }, W: { abilityLevel: 1 }, E: { abilityLevel: 1 }, R: { abilityLevel: 1 } } }, allPlayers: [{ riotId: 'Eu#BR1', championName: 'Ahri', rawChampionName: 'game_character_displayname_Ahri', position: 'MIDDLE', level: 8, items: [{ itemID: 1036, count: 1 }], scores: { kills: 4, deaths: 1, assists: 3, creepScore: 82, wardScore: 6 }, team: 'ORDER' }, ...[['Ahri', 'Ahri'], ['Darius', 'Darius'], ['Lux', 'Lux']].map(([k, n], i) => ({ riotId: `Rival${i}#BR1`, championName: n, rawChampionName: 'game_character_displayname_' + k, team: 'CHAOS', items: [], scores: k === 'Darius' ? { kills: 7, deaths: 1, assists: 2, creepScore: 90 } : {} }))] }
    await win.getByRole('button', { name: 'Início' }).click()
    await over.getByText('4/1/3').waitFor()
    assert.equal(await win.getByText('Time azul').count(), 0, 'elo dos jogadores vem desligado')
    await win.getByRole('button', { name: 'Ajustes' }).click()
    await win.getByRole('button', { name: 'Funcionamento' }).click(); await win.getByLabel('Elo dos jogadores da partida').check()
    await win.getByRole('button', { name: 'Início' }).click()
    await win.getByRole('heading', { name: 'Time azul' }).waitFor()
    await win.getByText('Nome oculto').waitFor()
    await over.getByText('Opção 2').waitFor()
    assert.equal(await visible(), true)
    await win.getByRole('button', { name: 'Ajustes' }).click()
    await win.getByRole('button', { name: 'Painel na partida' }).click(); await shot(win, '5b-painel')
    await win.locator('[data-key=keyCycle]').click(); await win.keyboard.press('Control+Shift+X'); await win.getByText('já é usado em outra').waitFor()
    await win.locator('[data-key=keyCycle]').click(); await win.keyboard.press('Alt+F9'); await win.locator('[data-key=keyCycle]', { hasText: 'Alt+F9' }).waitFor()
    await win.getByLabel('Painel mini').check(); await over.getByText('Opção 2').waitFor({ state: 'detached' }); await win.getByLabel('Painel mini').uncheck()
    await win.getByRole('button', { name: 'Mover com o mouse' }).click(); await over.getByText('Arraste para mover').waitFor(); await win.getByRole('button', { name: 'Pronto, guardar' }).click()
    await win.getByLabel('Mostrar só com a tecla').check(); await win.waitForTimeout(300); assert.equal(await visible(), false); await win.getByLabel('Mostrar só com a tecla').uncheck()
    await win.getByRole('button', { name: 'Aparência' }).click(); await win.getByLabel('Tema').selectOption('light'); await shot(win, '7-claro'); await win.getByLabel('Tema').selectOption('dark'); await win.getByLabel('Cor do seu campeão').check(); await win.waitForTimeout(300); if (process.env.NEXO_REAL_DDRAGON) assert.equal(await win.evaluate(() => document.documentElement.dataset.own), 'on'); await shot(win, '7b-cor'); await win.getByLabel('Cor do seu campeão').uncheck()
    await win.getByRole('button', { name: 'Início' }).click()
    await win.getByRole('heading', { name: 'Time inimigo', exact: true }).waitFor(); await win.getByText('Cuidado com o encanto').waitFor()
    await shot(win, '2-partida'); w.live = { ...w.live, gameData: { ...w.live.gameData, gameTime: 961 } }; await over.getByText('Falta sentinela').waitFor(); await over.getByText('Darius está forte').waitFor(); await over.getByText('faltam 30').waitFor(); await over.locator('.tip').waitFor(); assert.ok(await over.evaluate(() => document.getElementById('o').offsetHeight) <= 660); await shot(over, '3-painel')

    w.live = { ...w.live, gameData: { ...w.live.gameData, gameTime: 990 }, allPlayers: [{ ...w.live.allPlayers[0], items: [{ itemID: 1036, count: 1 }, { itemID: 3142, count: 1 }] }] }; await win.waitForTimeout(1500)
    w.finished = true; w.live = null; w.phase = 'EndOfGame'; w.session = null
    await win.getByText('Nota da partida').waitFor(); await win.getByText('Vantagem de ouro do seu time').waitFor(); await win.getByRole('heading', { name: 'Onde você morreu' }).waitFor()
    await win.getByText('Você contra').waitFor(); assert.ok(await win.locator('.buys img').count() >= 2, 'linha do tempo das compras')
    await win.locator('.chart').hover(); await win.getByText(/min: .* de ouro/).waitFor(); await shotAll(win, '9-pos-jogo')
    w.phase = 'Lobby'; await win.getByRole('button', { name: 'Início' }).click()
    await win.getByText('Pronto para jogar').waitFor(); await win.getByText('Instabilidade para entrar').waitFor(); await win.getByRole('button', { name: 'Ver o resumo' }).waitFor(); await win.getByRole('heading', { name: 'Últimas partidas' }).waitFor(); await win.locator('.mc').first().waitFor(); await shot(win, '17-inicio')
    assert.equal(await visible(), false)
    await win.getByRole('button', { name: 'Melhores' }).click()
    await win.locator('tr.click').first().waitFor(); await shot(win, '4-melhores')
    await win.locator('#region').selectOption('br'); await win.locator('tr.click').first().waitFor()
    await win.getByRole('button', { name: 'Duplas' }).click(); await win.getByRole('columnheader', { name: 'Suporte' }).waitFor(); await shot(win, '10-duplas')
    await win.locator('[data-tpos=mid]').click(); await win.locator('tr.click').first().waitFor()
    await win.locator('tr.click').nth(2).click()
    await win.getByRole('heading', { name: 'Mais difíceis' }).waitFor()
    await win.getByRole('button', { name: 'Perfil', exact: true }).click()
    await win.getByRole('heading', { name: 'Seus recordes' }).waitFor(); await win.getByRole('heading', { name: 'Conquistas' }).waitFor(); await win.getByRole('heading', { name: 'Contra quem você sofre' }).waitFor(); await win.locator('.chart').waitFor(); await shotAll(win, '6-perfil')
    await win.getByRole('button', { name: 'Patch', exact: true }).click(); await win.getByRole('heading', { name: 'Quem subiu' }).waitFor(); await win.getByRole('heading', { name: 'Campeões que mudaram' }).waitFor(); await shotAll(win, '11-patch')
    await win.getByRole('button', { name: 'Aprender' }).click(); await win.getByRole('heading', { name: 'Dica do dia' }).waitFor()
    for (const [b, t] of [['Guia da rota', 'Treine primeiro'], ['Combos', 'Sequências básicas'], ['Selva', 'Limpeza completa começando no Azul'], ['Visão', 'Onde a visão mais ajuda'], ['Levas', 'Congelar']]) { await win.getByRole('button', { name: b }).click(); await win.getByText(t).first().waitFor(); await shot(win, '12-' + b.split(' ')[0]) }
    await win.getByRole('button', { name: 'Teste' }).click()
    for (let i = 0; i < 10; i++) { await win.locator('[data-answer]').first().click(); if (i === 1) await shot(win, '13-teste'); await win.locator('[data-quiznext]').click() }
    await win.getByRole('heading', { name: 'Fim do teste' }).waitFor()
    await win.getByRole('button', { name: 'Campeões', exact: true }).click(); await win.getByRole('searchbox').fill(''); await win.getByRole('button', { name: 'Assassinos' }).click(); assert.ok(await win.locator('#grid [data-champ="238"]').count()); await shot(win, '14-campeoes')
    await win.locator('[data-champ="103"]').click(); await win.getByRole('button', { name: 'Habilidades' }).click(); await win.getByText('Jogando contra').waitFor(); await shotAll(win, '15-habilidades')
    await win.getByRole('button', { name: 'Confronto' }).click(); await win.locator('#duel').selectOption('238'); await win.getByText('de vitória de Ahri').waitFor(); await shot(win, '16-confronto')
    await win.getByRole('button', { name: 'Trilha' }).click(); await win.getByRole('button', { name: 'Já fiz' }).first().click(); await win.getByRole('button', { name: 'Desmarcar' }).waitFor(); await shot(win, '18-trilha')
    await win.getByRole('button', { name: 'Campeões', exact: true }).click(); await win.getByRole('button', { name: 'Assassinos' }).click()

    await win.keyboard.press('Control+k'); await win.locator('#find').fill('ahri'); await win.keyboard.press('Enter'); await win.getByRole('heading', { name: 'Ahri' }).waitFor(); await shot(win, '8-ahri-claro')
    w.statsDown = true
    await win.getByRole('button', { name: 'Campeões', exact: true }).click()
    await win.getByRole('searchbox').fill('lux')
    await win.locator('#grid [data-champ]').click()
    await win.getByText('runas recomendadas pelo próprio LoL').waitFor()
    w.secondUp = true
    await win.getByRole('button', { name: 'Topo' }).click(); await win.getByText('números são da QQ101').waitFor()
    fs.rmSync(path.join(dir, 'lol', 'lockfile'))
    await win.getByText('LoL fechado').waitFor()
    assert.deepEqual(errors.filter(e => !/500/.test(e)), [])
    console.log('Fluxo completo: OK')
  } catch (e) { if (shots) for (const p of app.windows()) if (p.url().endsWith('index.html')) await p.screenshot({ path: path.join(shots, 'falha.png') }); if (errors.length) console.error(errors); throw e } finally { await app.close().catch(() => {}); m.close(); fs.rmSync(dir, { recursive: true, force: true }) }
})().catch(e => { console.error(e); process.exit(1) })
