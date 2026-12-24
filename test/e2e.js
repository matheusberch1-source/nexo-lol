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
    const shot = async (p, n) => { if (shots) { await p.waitForTimeout(700); await p.screenshot({ path: path.join(shots, n + '.png'), animations: 'disabled' }) } }
    // Mostra a página inteira, inclusive o que fica abaixo da rolagem.
    const shotAll = async (p, n) => { if (!shots) return; const h = await p.evaluate(() => document.querySelector('main').scrollHeight); const s = p.viewportSize(); await app.evaluate(({ BrowserWindow }, h) => BrowserWindow.getAllWindows().find(x => x.getTitle() === 'Nexo').setContentSize(1280, h), Math.min(h, 1050)); await shot(p, n); await p.evaluate(() => { const m = document.querySelector('main'); m.scrollTop = m.scrollHeight }); await shot(p, n + 'b'); await p.evaluate(() => { document.querySelector('main').scrollTop = 0 }) }
    const visible = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find(x => x.getTitle() === 'Nexo na partida').isVisible())
    await shot(win, '00-abertura'); await win.locator('#splash').waitFor({ state: 'detached' }); await win.getByRole('heading', { name: 'Bem-vindo ao Nexo' }).waitFor(); await shot(win, '0-inicio')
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
    w.session = { localPlayerCellId: 0, actions: [[{ id: 1, actorCellId: 0, type: 'ban', completed: false, isInProgress: true }], [{ id: 7, actorCellId: 0, type: 'pick', completed: false, isInProgress: false, championId: 0 }]], myTeam: [{ cellId: 0, championId: 0, championPickIntent: 0, assignedPosition: 'middle' }], theirTeam: [{ championId: 103 }] }
    await win.getByRole('heading', { name: 'Banir um campeão' }).waitFor(); assert.equal(await win.locator('#pgrid [data-ban="51"]').count(), 0, 'não banível não aparece')
    await win.locator('#pgrid [data-ban="122"]').click(); await win.getByText('Darius marcado para banir no LoL.').waitFor(); assert.ok(!w.session.actions[0][0].completed && w.session.actions[0][0].championId === 122); await shot(win, '1d-banir')
    await win.locator('[data-want=pick]').click(); await win.getByText('Fase de banimentos').waitFor(); await win.locator('[data-top=mid]').click(); for (const i of [22, 238, 103]) await win.locator(`#tgrid [data-topadd="${i}"]`).click(); await win.locator('#tgrid [data-topadd="99"]').click(); await win.getByText('Já são três').waitFor(); await shot(win, '1e-preferidos'); await win.getByRole('button', { name: 'Pronto' }).click(); assert.deepEqual(await win.locator('.picker .toprow [data-pick]').evaluateAll(l => l.map(x => x.dataset.pick)), ['22', '238', '103'])
    assert.equal(await win.locator('#pgrid [data-pick="11"]').count(), 0, 'indisponível não aparece')
    await win.locator('#pq').fill('ash'); await win.locator('#pgrid button').click(); await win.getByText('Ashe marcado no LoL.').waitFor(); assert.equal(w.session.actions[1][0].championId, 22); assert.ok(!w.session.actions[1][0].completed); assert.ok(await win.locator('[data-lock]').isDisabled(), 'só confirma na sua vez')
    await win.locator('[data-want=ban]').click(); await win.getByRole('button', { name: 'Banir Darius' }).click(); await win.getByText('Darius banido no LoL.').waitFor(); assert.ok(w.session.actions[0][0].completed); w.session.actions[1][0].isInProgress = true; await win.getByText('É a sua vez').waitFor(); assert.equal(await win.locator('#pq').inputValue(), 'ash'); await win.locator('#pq').fill(''); await shot(win, '1c-escolher')
    await win.locator('#pgrid [data-pick="157"]').click(); await win.getByRole('button', { name: 'Confirmar Yasuo' }).click(); await win.getByText('Yasuo confirmado no LoL.').waitFor(); assert.ok(w.session.actions[1][0].completed && w.session.myTeam[0].championId === 157); await win.locator('.picker').waitFor({ state: 'detached' }); w.log.length = 0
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
    w.live = { gameData: { gameTime: 754, gameMode: 'CLASSIC' }, activePlayer: { riotId: 'Eu#BR1', level: 8, currentGold: 1310, abilities: { Q: { abilityLevel: 4 }, W: { abilityLevel: 1 }, E: { abilityLevel: 1 }, R: { abilityLevel: 1 } } }, allPlayers: [{ riotId: 'Eu#BR1', championName: 'Ahri', rawChampionName: 'game_character_displayname_Ahri', position: 'MIDDLE', isDead: false, respawnTimer: 0, level: 8, items: [{ itemID: 1036, count: 1 }], scores: { kills: 4, deaths: 1, assists: 3, creepScore: 82, wardScore: 6 }, team: 'ORDER' }, ...[['Ahri', 'Ahri'], ['Darius', 'Darius'], ['Lux', 'Lux']].map(([k, n], i) => ({ riotId: `Rival${i}#BR1`, championName: n, rawChampionName: 'game_character_displayname_' + k, team: 'CHAOS', position: ['MIDDLE', 'TOP', 'UTILITY'][i], items: [], scores: k === 'Darius' ? { kills: 7, deaths: 1, assists: 2, creepScore: 90 } : { creepScore: 95 } }))], events: { Events: [{ EventName: 'DragonKill', EventTime: 700, KillerName: 'Eu', DragonType: 'Fire' }, { EventName: 'TurretKilled', EventTime: 720, TurretKilled: 'Turret_T2_L_03_A' }] } }
    await win.getByRole('button', { name: 'Início' }).click()
    await over.getByText('4/1/3').waitFor(); await over.locator('.flat .r .b-items').waitFor()
    const at = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find(x => x.getTitle() === 'Nexo na partida').getBounds()), tall = await over.evaluate(() => document.getElementById('o').offsetHeight); assert.ok(at.x <= 10 && at.y <= 10 && at.width <= 980 && tall <= 75, `barra baixa no canto: ${JSON.stringify(at)} ${tall}`); await shot(over, '3f-barra')
    { const side = by('#farm'); side.on('pageerror', e => errors.push(e.message)); await side.locator('.hud').waitFor(); await side.getByText('contra Ahri').waitFor(); {
        const own = w.live.allPlayers[0].scores, was = own.creepScore; own.creepScore = 70; await side.waitForTimeout(1300)
        const shown = () => side.locator('.hud').innerText(); assert.match(await shown(), /\b70\b/)
        for (let i = 1; i <= 9; i++) { w.live.gameData.gameTime += .5; w.live.activePlayer.currentGold += [21, 14, 20][i % 3] + .8; await side.locator('.hud', { hasText: new RegExp(`(?<!\\d)${70 + i}(?!\\d)`) }).waitFor({ timeout: 1500 }) }
        await shot(side, '3h-farm-1-em-1'); own.creepScore = 80; await side.locator('.hud', { hasText: /(?<!\d)80(?!\d)/ }).waitFor(); own.creepScore = was; await side.waitForTimeout(1300)
      } assert.equal(await over.locator('.b-farm').count(), 0, 'farm sai da barra')
      const f = await app.evaluate(({ BrowserWindow, screen }) => ({ ...BrowserWindow.getAllWindows().find(x => x.getTitle() === 'Nexo, farm na partida').getBounds(), all: screen.getPrimaryDisplay().bounds.width })); assert.ok(f.x + f.width >= f.all - 10 && f.y >= 50 && f.y < 90, 'farm no canto direito: ' + JSON.stringify(f)); assert.ok(await side.evaluate(() => { const h = document.querySelector('.hud > div'); return h.scrollWidth <= h.clientWidth + 1 && document.getElementById('o').offsetHeight <= innerHeight }), 'farm cabe no quadro'); await shot(side, '3h-farm')
      await win.getByRole('button', { name: 'Ajustes' }).click(); await win.getByRole('button', { name: 'Painel na partida' }).click(); await win.getByLabel('Painel encolhido').check(); await over.locator('.b-me').waitFor({ state: 'detached' }); assert.equal(await over.locator('.r > .b').count(), 1); await shot(over, '3i-encolhido'); await win.getByLabel('Painel encolhido').uncheck(); await over.locator('.b-me').waitFor() }
    { const calm = w.live; w.live = { ...calm, allPlayers: [{ ...calm.allPlayers[0], isDead: true, respawnTimer: 21 }, ...calm.allPlayers.slice(1)] }; await over.getByText('volta em 21s').waitFor(); await over.locator('.two').waitFor(); await over.waitForTimeout(300); assert.ok(await over.evaluate(() => document.getElementById('o').scrollHeight <= innerHeight)); assert.ok(await over.evaluate(() => { const [a, b] = [...document.querySelectorAll('.r')].map(x => x.getBoundingClientRect()); return b.top >= a.bottom && b.left === a.left && [...document.querySelectorAll('.r')].every(x => x.scrollWidth <= x.clientWidth + 1) }), 'segunda fileira embaixo'); await shot(over, '3g-barra-morto'); w.live = calm }
    await win.getByRole('button', { name: 'Ajustes' }).click(); await win.getByRole('button', { name: 'Painel na partida' }).click(); await win.getByLabel('Onde fica o farm').selectOption('panel'); await win.getByLabel('Formato do painel').selectOption('column'); await over.locator('.flat').waitFor({ state: 'detached' }); await win.getByRole('button', { name: 'Início' }).click()
    assert.equal(await win.getByText('Time azul').count(), 0, 'elo dos jogadores vem desligado')
    await win.getByRole('button', { name: 'Ajustes' }).click()
    await win.getByRole('button', { name: 'Funcionamento' }).click(); await win.getByLabel('Elo dos jogadores da partida').check()
    await win.getByRole('button', { name: 'Início' }).click()
    await win.getByRole('heading', { name: 'Time azul' }).waitFor()
    await win.getByText('Nome oculto').waitFor()
    await over.getByText('Opção 2').waitFor(); await over.locator('.b-me .pt img').waitFor(); await over.locator('.ring').waitFor(); await over.getByText('contra Ahri').first().waitFor(); await over.getByText('Seus dragões: Infernal').waitFor(); await over.locator('.next').waitFor()
    assert.equal(await visible(), true)
    await win.getByRole('button', { name: 'Ajustes' }).click()
    await win.getByRole('button', { name: 'Painel na partida' }).click(); await shot(win, '5b-painel')
    await win.locator('[data-key=keyCycle]').click(); await win.keyboard.press('Control+Shift+X'); await win.getByText('já é usado em outra').waitFor()
    await win.locator('[data-key=keyCycle]').click(); await win.keyboard.press('Alt+F9'); await win.locator('[data-key=keyCycle]', { hasText: 'Alt+F9' }).waitFor()
    await win.getByLabel('Estilo do painel').selectOption('min'); await over.getByText('Opção 2').waitFor({ state: 'detached' }); await shot(over, '3a-minimo')
    await win.getByLabel('Estilo do painel').selectOption('full'); await over.locator('.b-map').waitFor(); await over.waitForTimeout(300); assert.ok(await over.evaluate(() => document.getElementById('o').scrollHeight <= innerHeight), 'completo cabe na janela'); await shot(over, '3b-completo'); await win.getByLabel('Estilo do painel').selectOption('cards')
    for (const [v, n] of [['strip', '3c-faixa'], ['split', '3d-dicas']]) { await win.getByLabel('Onde ficam as dicas').selectOption(v); let side; while (!(side = by('#dicas'))) await win.waitForTimeout(100); await side.locator(v === 'strip' ? '.strip .t' : '.b-tip').waitFor(); assert.equal(await over.locator('.b-tip').count(), 0); await shot(side, n) }
    await win.getByLabel('Onde ficam as dicas').selectOption('panel'); await over.locator('.b-tip').waitFor(); while (by('#dicas')) await win.waitForTimeout(100)
    await win.getByRole('button', { name: 'Blocos e ordem' }).click(); await win.locator('[data-down=me]').click(); await over.waitForFunction(() => document.querySelector('#o .b').dataset.b === 'farm'); await win.locator('[data-block=me]').dragTo(win.locator('[data-block=farm]'), { targetPosition: { x: 40, y: 3 } }); await over.waitForFunction(() => document.querySelector('#o .b').dataset.b === 'me'); await shot(win, '5c-blocos')
    await win.getByRole('button', { name: 'Dicas e metas' }).click(); await win.getByLabel('Nível das dicas').selectOption('new'); await shot(win, '5d-dicas'); await win.getByLabel('Nível das dicas').selectOption('normal'); await win.getByRole('button', { name: 'Painel na partida' }).click()
    await win.getByRole('button', { name: 'Mover com o mouse' }).click(); await over.getByText('Arraste para mover').waitFor(); await win.getByRole('button', { name: 'Pronto, guardar' }).click()
    await win.getByLabel('Mostrar só com a tecla').check(); await win.waitForTimeout(300); assert.equal(await visible(), false); await win.getByLabel('Mostrar só com a tecla').uncheck()
    await win.getByRole('button', { name: 'Aparência' }).click(); await win.getByLabel('Tema').selectOption('light'); await shot(win, '7-claro'); await win.getByLabel('Tema').selectOption('dark'); await win.getByLabel('Cor do seu campeão').check(); await win.waitForTimeout(300); if (process.env.NEXO_REAL_DDRAGON) assert.equal(await win.evaluate(() => document.documentElement.dataset.own), 'on'); await shot(win, '7b-cor'); await win.getByLabel('Cor do seu campeão').uncheck()
    await win.getByRole('button', { name: 'Início' }).click()
    await win.getByRole('heading', { name: 'Time inimigo', exact: true }).waitFor(); await win.getByText('Cuidado com o encanto').waitFor()
    await shot(win, '2-partida'); w.live = { ...w.live, gameData: { ...w.live.gameData, gameTime: 961 } }; await over.getByText('Falta sentinela').waitFor(); await over.getByText('Darius está forte').waitFor(); await over.getByText('faltam 30').waitFor(); await over.locator('.b-tip').waitFor(); assert.ok(await over.evaluate(() => document.getElementById('o').scrollHeight <= innerHeight)); await shot(over, '3-painel')
    const calm = w.live; w.live = { ...calm, allPlayers: [{ ...calm.allPlayers[0], isDead: true, respawnTimer: 21.4 }, ...calm.allPlayers.slice(1)] }; await over.locator('.back').waitFor(); await over.locator('.b-map').waitFor(); await over.waitForTimeout(400); assert.ok(await over.evaluate(() => document.getElementById('o').scrollHeight <= innerHeight)); await shot(over, '3e-morto'); w.live = calm

    w.live = { ...w.live, gameData: { ...w.live.gameData, gameTime: 990 }, allPlayers: [{ ...w.live.allPlayers[0], items: [{ itemID: 1036, count: 1 }, { itemID: 3142, count: 1 }] }] }; await win.waitForTimeout(1500)
    w.finished = true; w.live = null; w.phase = 'EndOfGame'; w.session = null
    await win.getByText('Nota da partida').waitFor(); await win.getByRole('heading', { name: 'Você seguiu as dicas?' }).waitFor(); await win.getByRole('heading', { name: 'Vitória' }).waitFor(); assert.equal(await win.locator('#bg').getAttribute('data-result'), 'win'); await win.getByText('Vantagem de ouro do seu time').waitFor(); await win.getByRole('heading', { name: 'Onde você morreu' }).waitFor()
    await win.getByText('Você contra').waitFor(); assert.ok(await win.locator('.buys img').count() >= 2, 'linha do tempo das compras')
    await win.locator('.chart').hover(); await win.getByText(/min: .* de ouro/).waitFor(); await shotAll(win, '9-pos-jogo')
    w.phase = 'Lobby'; await win.getByRole('button', { name: 'Início' }).click()
    await win.getByText('Pronto para jogar').waitFor(); await win.getByText('Instabilidade para entrar').waitFor(); await win.getByRole('button', { name: 'Ver o resumo' }).waitFor(); await win.getByRole('heading', { name: 'Últimas partidas' }).waitFor(); await win.locator('.mc').first().waitFor(); await shot(win, '17-inicio')
    w.phase = 'Matchmaking'; await win.getByText('Na fila').waitFor(); w.phase = 'ReadyCheck'; await win.getByText('Partida encontrada!').waitFor(); await shot(win, '20-achou'); assert.ok(!w.log.some(l => /ready-check/.test(l[1])), 'não aceita a fila sozinho')
    w.mode = 'ARAM'; w.session = { localPlayerCellId: 0, benchEnabled: true, benchChampions: [{ championId: 99 }, { championId: 64 }], allowSkinSelection: true, myTeam: [{ cellId: 0, championId: 103, spell1Id: 4, spell2Id: 32, selectedSkinId: 103000 }], theirTeam: [] }; w.phase = 'ChampSelect'
    await win.getByRole('heading', { name: 'Banco do ARAM' }).waitFor(); await win.getByRole('heading', { name: 'Skin da partida' }).waitFor(); await win.locator('[data-wear="103001"]').click(); await win.getByText('colocada no LoL').waitFor(); assert.equal(w.session.myTeam[0].selectedSkinId, 103001); assert.equal(await win.locator('[data-wear="103003"]').count(), 0, 'só as suas')
    await win.locator('[data-spell="14"]').click(); await win.getByText('na tecla F').waitFor(); assert.deepEqual([w.session.myTeam[0].spell1Id, w.session.myTeam[0].spell2Id], [4, 14]); await win.locator('[data-flip]').click(); await win.getByText('Teclas invertidas').waitFor(); assert.equal(w.session.myTeam[0].spell1Id, 14); await shot(win, '21-aram')
    await win.locator('[data-bench="99"]').click(); await win.getByText('Troca por Lux').waitFor(); await win.locator('[data-wear="99000"]').waitFor(); await win.locator('[data-bench="103"]').waitFor()
    w.mode = 'CLASSIC'; w.session = null; w.phase = 'Lobby'; await win.getByText('Pronto para jogar').waitFor()
    await win.getByRole('button', { name: 'Coleção' }).click(); await win.getByText('Você tem 10 de 30 skins').waitFor(); await win.locator('#cq').fill('zed'); assert.equal(await win.locator('#cgrid > div').count(), 1); await win.locator('#cq').fill(''); await shot(win, '22-colecao')
    await win.getByRole('button', { name: 'Em promoção' }).click(); await win.getByText('487 RP').waitFor(); await win.locator('[data-wish="103003"]').click(); await win.getByText('Na lista de desejos').waitFor(); await shot(win, '23-promocao')
    await win.getByRole('button', { name: 'Lista de desejos', exact: false }).first().click(); await win.getByText('avisa com o LoL aberto').waitFor(); assert.equal(await win.locator('#cgrid > div').count(), 1); await shot(win, '24-desejos')
    await win.getByRole('button', { name: 'Maestria perto' }).click(); await win.getByText('faltam 2.000 pontos e falta 1 marca').waitFor(); await shot(win, '25-maestria'); await win.getByRole('button', { name: 'Início' }).click(); await win.getByText('Da sua lista, em promoção').waitFor(); await shot(win, '26-aviso')
    assert.equal(await visible(), false)
    await win.getByRole('button', { name: 'Melhores' }).click()
    await win.locator('tr.click').first().waitFor(); await shot(win, '4-melhores')
    await win.locator('#region').selectOption('br'); await win.locator('tr.click').first().waitFor()
    await win.getByRole('button', { name: 'Duplas' }).click(); await win.getByRole('columnheader', { name: 'Suporte' }).waitFor(); await shot(win, '10-duplas')
    await win.locator('[data-tpos=mid]').click(); await win.locator('tr.click').first().waitFor()
    await win.locator('tr.click').nth(2).click()
    await win.getByRole('heading', { name: 'Mais difíceis' }).waitFor()
    await win.getByRole('button', { name: 'Perfil', exact: true }).click()
    await win.getByRole('heading', { name: 'Seus recordes' }).waitFor(); await win.getByRole('heading', { name: 'O que se repete' }).waitFor(); await win.getByRole('heading', { name: 'Desafio da próxima' }).waitFor(); await win.locator('.pcard').waitFor(); await win.getByRole('button', { name: 'Copiar cartão' }).click(); await win.getByText('Cartão copiado').waitFor(); assert.ok(await app.evaluate(async ({ clipboard }) => clipboard.has('image/png')), 'imagem foi mesmo copiada'); await win.getByRole('heading', { name: 'Conquistas' }).waitFor(); await win.getByRole('heading', { name: 'Contra quem você sofre' }).waitFor(); await win.locator('.chart').waitFor(); await shotAll(win, '6-perfil')
    await win.getByRole('button', { name: 'Patch', exact: true }).click(); await win.getByRole('heading', { name: 'Quem subiu' }).waitFor(); await win.getByRole('heading', { name: 'Campeões que mudaram' }).waitFor(); await shotAll(win, '11-patch')
    await win.getByRole('button', { name: 'Aprender' }).click(); await win.getByRole('heading', { name: 'Dica do dia' }).waitFor()
    for (const [b, t] of [['Guia da rota', 'Treine primeiro'], ['Combos', 'Sequências básicas'], ['Selva', 'Limpeza completa começando no Azul'], ['Visão', 'Onde a visão mais ajuda'], ['Levas', 'Congelar']]) { await win.getByRole('button', { name: b }).click(); await win.getByText(t).first().waitFor(); await shot(win, '12-' + b.split(' ')[0]) }
    await win.getByRole('button', { name: 'Teste' }).click()
    for (let i = 0; i < 10; i++) { await win.locator('[data-answer]').first().click(); if (i === 1) await shot(win, '13-teste'); await win.locator('[data-quiznext]').click() }
    await win.getByRole('heading', { name: 'Fim do teste' }).waitFor()
    await win.getByRole('button', { name: 'Campeões', exact: true }).click(); await win.getByRole('searchbox').fill(''); await win.getByRole('button', { name: 'Assassinos' }).click(); assert.ok(await win.locator('#grid [data-champ="238"]').count()); await win.locator('#grid [data-champ="103"] em').waitFor({ state: 'attached' }); await win.locator('#grid [data-champ="103"]').hover(); await shot(win, '14-campeoes')
    await win.locator('[data-champ="103"]').click(); await win.getByRole('button', { name: 'Habilidades' }).click(); await win.getByText('Jogando contra').waitFor(); await shotAll(win, '15-habilidades')
    await win.getByRole('button', { name: 'Confronto' }).click(); await win.locator('#duel').selectOption('238'); await win.getByText('de vitória de Ahri').waitFor(); await shot(win, '16-confronto')
    await win.getByRole('button', { name: 'Skins' }).click(); await win.locator('.skins .no').first().waitFor(); await win.getByText('487 RP').waitFor(); assert.equal(await win.locator('[data-skin="1"].no').count(), 0, 'a sua fica colorida'); await win.locator('[data-skin="4"]', { hasText: 'Fora da loja' }).waitFor(); await win.locator('[data-skin]').nth(1).click(); await win.locator('[data-skin].on').nth(0).waitFor(); await win.waitForFunction(() => S.settings.skins[103] > 0); await shot(win, '19-skins'); await win.getByRole('button', { name: 'Trilha' }).click(); await win.getByRole('button', { name: 'Já fiz' }).first().click(); await win.getByRole('button', { name: 'Desmarcar' }).waitFor(); await shot(win, '18-trilha')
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
  } catch (e) { if (shots) for (const p of app.windows()) { const o = p.url().includes('overlay'); if (o) console.error(await p.evaluate(() => [innerHeight, document.getElementById('o').scrollHeight, ...[...document.querySelectorAll('#o > div')].map(d => d.className + ':' + d.offsetHeight)].join(' '))); await p.screenshot({ path: path.join(shots, o ? 'falha-painel.png' : 'falha.png') }) }; if (errors.length) console.error(errors); throw e } finally { await app.close().catch(() => {}); m.close(); fs.rmSync(dir, { recursive: true, force: true }) }
})().catch(e => { console.error(e); process.exit(1) })
