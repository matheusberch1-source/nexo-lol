// Ajustes, apresentação inicial, explicações e busca rápida.
let displays = null, askingKey = null
const KEYNAME = { keyHide: 'Esconder ou mostrar o painel', keyCycle: 'Trocar a opção de build no painel', keyHold: 'Mostrar enquanto aperto', keySlim: 'Encolher ou abrir o painel' }
const BLOCK = { me: ['Você', 'Retrato, nível e números'], farm: ['Farm', 'Meta, ritmo e adversário'], tip: ['Dica', 'Muda conforme a partida'], strong: ['Contra o time inimigo', 'Opções de item'], gold: ['Próximo item', 'Ouro que falta'], objectives: ['Objetivos', 'Torres, dragões e barão'], items: ['Build', 'Itens da sua build'], skills: ['Habilidades', 'Ordem para subir'], map: ['Mapinha de visão', 'Onde colocar sentinela'], chart: ['Gráfico de farm', 'Você e a meta'] }
const setOrder = l => call('setting', { key: 'order', value: l }).catch(err => toast(err.message))
let dragging = null
document.addEventListener('dragstart', e => { const li = e.target.closest && e.target.closest('[data-block]'); if (li) { dragging = li; e.dataTransfer.effectAllowed = 'move'; li.classList.add('drag') } })
document.addEventListener('dragover', e => {
  const li = dragging && e.target.closest('[data-block]')
  if (!li) return
  e.preventDefault()
  if (li !== dragging) { const r = li.getBoundingClientRect(); li[e.clientY < r.top + r.height / 2 ? 'before' : 'after'](dragging) }
})
document.addEventListener('dragend', () => { if (!dragging) return; dragging.classList.remove('drag'); dragging = null; drawn = ''; setOrder([...document.querySelectorAll('[data-block]')].map(x => x.dataset.block)) })
document.addEventListener('click', e => {
  const b = e.target.closest('[data-up],[data-down]')
  if (!b) return
  const l = [...S.settings.order], id = b.dataset.up || b.dataset.down, i = l.indexOf(id), j = i + (b.dataset.up ? -1 : 1)
  if (j >= 0 && j < l.length) { [l[i], l[j]] = [l[j], l[i]]; setOrder(l) }
})
function configView() {
  const s = S.settings
  const chk = (k, t, d) => `<label class="set"><b>${t}</b><input type="checkbox" data-set="${k}" ${s[k] ? 'checked' : ''}><small>${d}</small></label>`
  const sel = (k, t, d, o) => `<label class="set"><b>${t}</b><select data-set="${k}">${o.map(([v, n]) => `<option value="${esc(v)}" ${String(s[k]) === String(v) ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select><small>${d}</small></label>`
  const key = k => `<div class="set"><b>${KEYNAME[k]}</b><button class="plain ${askingKey === k ? 'on' : ''}" data-key="${k}">${askingKey === k ? 'Aperte as teclas…' : esc(s[k])}</button><small>${S.keys[k] === false ? '<span class="warn">Outro programa já usa este atalho. Escolha outro.</span>' : 'Clique para trocar. Esc cancela.'}</small></div>`
  const goal = [4, 5, 6, 7, 8, 9, 10].map(n => [n, n])
  if (!displays) { displays = []; call('displays').then(d => { displays = d; draw() }).catch(() => {}) }
  const cats = {
    build: ['Build', 'swords', () => `  ${chk('autoImport', 'Enviar a build sozinho', 'Ao confirmar o campeão, envia runas, itens e feitiços sem precisar clicar.')}
  ${sel('flashKey', 'Flash na tecla', 'Usado ao enviar os feitiços.', [['D', 'D'], ['F', 'F']])}
  ${chk('oneClick', 'Escolher campeão com um clique', 'Na sua vez, clicar no campeão já confirma no LoL, sem volta. Desligado, o clique marca e você aperta Confirmar.')}
`],
    panel: ['Painel na partida', 'panel-top', () => `  ${chk('overlay', 'Painel durante a partida', 'O LoL precisa estar no modo Sem Bordas.')}
  <div class="set"><b>Posição do painel</b><button class="plain ${S.moving ? 'on' : ''}" data-move>${S.moving ? 'Pronto, guardar' : 'Mover com o mouse'}</button><small>${S.moving ? 'Arraste o painel para onde quiser e clique em Pronto.' : 'Também dá para voltar ao lugar padrão escolhendo um lado abaixo.'}</small></div>
  ${sel('corner', 'Lado do painel', 'Lugar padrão na tela.', s.layout === 'row' ? [['left', 'Em cima, à esquerda'], ['right', 'Em cima, à direita']] : [['left', 'Esquerda'], ['right', 'Direita']])}
  ${displays.length > 1 ? sel('display', 'Monitor', 'Em qual tela o painel aparece.', displays.map(d => [d.id, d.name])) : ''}
  ${sel('scale', 'Tamanho do painel', 'Aumente se estiver difícil de ler.', [[0.8, 'Pequeno'], [1, 'Normal'], [1.2, 'Grande'], [1.5, 'Muito grande']])}
  ${sel('opacity', 'Fundo do painel', 'Quanto o jogo aparece por trás.', [[0.3, 'Bem transparente'], [0.6, 'Transparente'], [0.84, 'Normal'], [1, 'Sólido']])}
  ${sel('layout', 'Formato do painel', 'Deitado é uma barra fina em cima. Em pé é uma coluna de cartões.', [['row', 'Barra deitada'], ['column', 'Coluna em pé']])}
  ${sel('style', 'Estilo do painel', 'O quanto aparece de uma vez.', [['min', 'Mínimo'], ['cards', 'Cartões'], ['full', 'Completo']])}
  ${sel('tipsAt', 'Onde ficam as dicas', 'Separadas, cada parte pode ser movida para um canto.', [['panel', 'Junto do painel'], ['split', 'Em outro painel'], ['strip', 'Faixa no topo da tela']])}
  ${chk('smart', 'Aparecer só na hora certa', 'Mostra com dica nova, lembrete ou enquanto você renasce. No resto do tempo, some.')}
  ${chk('bigDead', 'Painel grande ao morrer', 'Mostra tudo enquanto você espera para voltar.')}
  ${chk('byRole', 'Adaptar à sua rota', 'Suporte vê a visão primeiro, a selva vê os objetivos e as rotas veem o farm.')}
  ${chk('autoScale', 'Ajustar à tela', 'O tamanho acompanha a resolução do monitor.')}
  ${sel('farmAt', 'Onde fica o farm', 'Embaixo do farm do LoL, no canto direito de cima, ou junto do painel. Dá para mover com o mouse.', [['hud', 'Embaixo do farm do LoL'], ['panel', 'Junto do painel']])}
  ${chk('slim', 'Painel encolhido', 'Fica só o farm e a dica. O atalho abaixo liga e desliga durante a partida.')}
  ${sel('farmLook', 'Farm', 'Como o progresso aparece.', [['ring', 'Círculo'], ['bar', 'Barra']])}
  ${chk('hold', 'Mostrar só com a tecla apertada', 'O painel some quando você solta a tecla.')}
  ${key(s.hold ? 'keyHold' : 'keyHide')}${key('keyCycle')}${key('keySlim')}
`],
    blocks: ['Blocos e ordem', 'panel-top', () => `  <p class="dim">Arraste para mudar a ordem no painel, ou use as setas. O estilo escolhido decide quais entram; se faltar espaço na tela, os de baixo saem primeiro.</p>
  <ol class="order" id="order">${s.order.map((b, i) => `<li draggable="true" data-block="${b}"><span class="grip" aria-hidden="true">⠿</span><span><b>${BLOCK[b][0]}</b><small>${BLOCK[b][1]}</small></span><button class="plain" data-up="${b}" aria-label="Subir ${BLOCK[b][0]}" ${i ? '' : 'disabled'}>↑</button><button class="plain" data-down="${b}" aria-label="Descer ${BLOCK[b][0]}" ${i < s.order.length - 1 ? '' : 'disabled'}>↓</button></li>`).join('')}</ol>
  <h2 class="part">O que mostrar</h2>
  ${chk('showNumbers', 'Seus números e farm', 'KDA, farm, meta, visão e o desafio dos 10 minutos.')}${chk('showTips', 'Dicas durante a partida', 'Trocam a cada 30 segundos.')}${chk('showStrong', 'Itens contra o time inimigo', 'Quem está forte, o dano do time e o que eles compraram, sempre com opções.')}${chk('showGold', 'Próximo item', 'Quanto falta de ouro e o que já cabe.')}${chk('showItems', 'Itens principais', 'As opções de build. O que você já comprou fica aceso.')}${chk('showExtra', 'Botas e final de jogo', 'Os itens que completam a build.')}${chk('showObjectives', 'Objetivos', 'Torres, dragões e barão de cada time.')}${chk('showMap', 'Mapinha de visão', 'Bons lugares para sentinela em cada fase.')}${chk('showSkills', 'Habilidades', 'A ordem para subir.')}${chk('showChart', 'Gráfico de farm', 'Sua linha ao lado da linha da meta.')}
`],
    tips: ['Dicas e metas', 'target', () => `  ${sel('tipLevel', 'Nível das dicas', 'Iniciante explica o porquê. Experiente mostra só o essencial.', [['new', 'Iniciante'], ['normal', 'Normal'], ['pro', 'Experiente']])}
  ${chk('objRemind', 'Lembrete de objetivo', 'Avisa perto de 1 minuto antes de o dragão ou o barão voltar, depois que o jogo anunciou o abate.')}
  ${chk('follow', 'Build que acompanha você', 'A opção mais parecida com as suas compras vai para o topo.')}
  ${chk('autoGoal', 'Meta de farm pela sua média', 'Depois de 3 partidas com o campeão, a meta fica um pouco acima da sua média. Antes disso, valem as metas abaixo.')}
  ${sel('csEarly', 'Meta de farm até 10 minutos', 'Por minuto.', goal)}${sel('csGoal', 'Meta de farm de 10 a 20 minutos', 'Por minuto. É também a meta usada no seu perfil.', goal)}${sel('csLate', 'Meta de farm depois de 20 minutos', 'Por minuto.', goal)}
`],
    remind: ['Lembretes', 'bell', () => `  ${sel('remind', 'Lembretes durante a partida', 'Aviso colorido no topo do painel para olhar o mapa e comprar sentinela. Seguem só o relógio.', [['off', 'Desligados'], ['calm', 'De vez em quando'], ['normal', 'Mais vezes']])}
  ${chk('remindSound', 'Som nos lembretes', 'Um toque curto e baixo.')}
`],
    looks: ['Aparência', 'palette', () => `  ${sel('theme', 'Tema', 'Vale para a janela do app.', [['dark', 'Escuro'], ['light', 'Claro']])}
  ${sel('accent', 'Cor', 'Botões e destaques.', [['verde', 'Verde-água'], ['dourado', 'Dourado'], ['roxo', 'Roxo'], ['vermelho', 'Vermelho'], ['azul', 'Azul']])}
  ${chk('champTheme', 'Cor do seu campeão', `O app usa a cor de ${S.face ? esc(nameOf(S.face.id)) : 'um favorito'}. Vale o primeiro favorito ou, sem favoritos, o mais jogado.`)}
  ${sel('font', 'Tamanho das letras', 'Aumenta tudo na janela.', [[1, 'Normal'], [1.15, 'Maior'], [1.3, 'Bem maior']])}
  ${chk('art', 'Arte do campeão no fundo', 'Aparece atrás do topo das telas.')}
  ${chk('drift', 'Arte com movimento leve', 'A arte do fundo se mexe bem devagar.')}
  ${chk('anim', 'Animações suaves', 'Na troca de telas.')}
`],
    system: ['Funcionamento', 'settings', () => `  ${chk('popup', 'Aparecer sozinho na seleção', 'A janela vem para a frente quando a escolha de campeão começa.')}
  ${chk('foundAlert', 'Aviso de partida encontrada', 'Toca um som, traz a janela para a frente e pisca. Aceitar continua sendo no LoL.')}
  ${chk('wishAlert', 'Aviso de skin em promoção', 'Só das skins da sua lista de desejos, com o LoL aberto.')}
  ${chk('recap', 'Abrir o resumo ao fim da partida', 'Mostra a nota, os gráficos e o que melhorar.')}
  ${chk('tray', 'Ficar perto do relógio ao fechar', 'O X esconde o Nexo. Para sair de vez, clique com o botão direito no ícone.')}
  ${chk('startup', 'Abrir junto com o Windows', 'Abre escondido, perto do relógio.')}
  ${chk('light', 'Modo leve', 'Consulta o jogo menos vezes e desliga arte e animações.')}
  ${chk('playerRanks', 'Elo dos jogadores da partida', 'Mostra o elo depois que a partida começa. As regras da Riot para apps são restritas nesse ponto, por isso vem desligado. Quem está oculto continua oculto.')}
  <div class="set"><b>Sua conta</b><button class="plain" data-account>${S.account ? 'Ver conta' : 'Conectar'}</button><small>${S.account ? `${esc(S.account.name)} #${esc(S.account.tag)}, conectada` : 'Entre uma vez e ela fica guardada neste PC.'}</small></div>
  <div class="set"><b>Pasta do LoL</b><button class="plain" data-folder>Escolher</button><small>${esc(s.folder || 'Encontrada automaticamente')}</small></div>
`],
    about: ['Sobre', 'info', () => `  <div class="set"><b>Versão ${esc(S.version)}</b><button class="plain" data-find>Procurar atualização</button><small>O Nexo também procura sozinho.</small></div>
  <br><p class="dim">Estatísticas: OP.GG. Se ele falhar, o Nexo usa a QQ101, do servidor chinês. Nomes e imagens: Data Dragon, da Riot Games.</p>
  <p class="dim">Nexo isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.</p>`]
  }
  if (S.moving) ui.cfg = 'panel'
  return `<h1>Ajustes</h1><br><div class="cfg"><div>${Object.entries(cats).map(([k, [n, i]]) => `<button class="cat ${ui.cfg === k ? 'on' : ''}" data-cat="${k}">${ic(i)}${n}</button>`).join('')}</div><section>${cats[ui.cfg][2]()}</section></div>`
}

function look() {
  const s = S.settings, r = document.documentElement
  const own = s.champTheme && S.face && S.face.hue !== null
  r.dataset.own = own ? 'on' : 'off'; if (own) r.style.setProperty('--hue', S.face.hue)
  r.dataset.theme = s.theme; r.dataset.accent = s.accent; r.dataset.anim = s.anim && !s.light ? 'on' : 'off'; r.dataset.drift = s.drift && s.anim && !s.light ? 'on' : 'off'
}

document.addEventListener('click', e => { const b = e.target.closest('[data-cat]'); if (b) { ui.cfg = b.dataset.cat; draw() } })
document.addEventListener('keydown', async e => {
  if (askingKey) {
    e.preventDefault(); e.stopPropagation()
    if (e.key === 'Escape') { askingKey = null; return draw() }
    if (['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) return
    const base = /^Key[A-Z]$/.test(e.code) ? e.code.slice(3) : /^Digit\d$/.test(e.code) ? e.code.slice(5) : e.code
    const value = [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', base].filter(Boolean).join('+'), key = askingKey
    askingKey = null
    try { await call('setting', { key, value }); if (S.keys[key] !== false) toast('Atalho trocado para ' + value) } catch (err) { toast(err.message) }
    return draw()
  }
  if (e.ctrlKey && e.code === 'KeyK') { e.preventDefault(); openSearch() }
}, true)

const pop = $('#pop')
function explain(ref) {
  const [k, id] = ref.split(':'), o = k === 'i' ? C.items[id] : C.runes[id]
  if (!o) return
  pop.innerHTML = `<div class="head">${img(o, k === 'i' ? '' : 'round')}<div class="grow"><h2>${esc(o.name)}</h2>${k === 'i' ? `<span class="dim num">${o.total.toLocaleString('pt-BR')} de ouro</span>` : ''}</div></div><p class="desc">${esc(o.desc || 'Sem descrição.')}</p><button class="primary" data-close>Fechar</button>`
  if (!pop.open) pop.showModal()
}
function openSearch() {
  if (!C) return
  pop.innerHTML = '<input type="search" id="find" placeholder="Campeão, item ou runa" aria-label="Buscar"><div class="found" id="found"></div>'
  if (!pop.open) pop.showModal()
  found(''); $('#find').focus()
}
function found(q) {
  const n = norm(q), hit = o => norm(o.name).includes(n), seen = new Set()
  const l = n ? [
    ...Object.values(C.champions).filter(hit).map(c => [c, `data-champ="${c.id}"`, 'Campeão']),
    ...Object.entries(C.items).filter(([id, i]) => Number(id) < 10000 && hit(i) && !seen.has(i.name) && seen.add(i.name)).map(([id, i]) => [i, `data-info="i:${id}"`, 'Item']),
    ...Object.entries(C.runes).filter(([, r]) => r.desc && hit(r)).map(([id, r]) => [r, `data-info="r:${id}"`, 'Runa'])
  ].sort((a, b) => norm(b[0].name).startsWith(n) - norm(a[0].name).startsWith(n)).slice(0, 8) : []
  $('#found').innerHTML = l.map(([o, attr, kind]) => `<button ${attr}>${img(o, 's')}<span>${esc(o.name)}</span><small class="dim">${kind}</small></button>`).join('') || `<p class="dim">${n ? 'Nada com esse nome.' : 'Digite para buscar. Enter abre o primeiro.'}</p>`
}
document.addEventListener('input', e => { if (e.target.id === 'find') found(e.target.value) })
document.addEventListener('keydown', e => { if (e.target.id === 'find' && e.key === 'Enter') { e.preventDefault(); const b = $('#found button'); if (b) b.click() } })
pop.addEventListener('click', e => { if (e.target === pop && S.settings.welcomed) pop.close() })
pop.addEventListener('close', () => { if (!S.settings.welcomed) call('setting', { key: 'welcomed', value: true }) })

let step = 0
function welcome() {
  const s = S.settings, last = step === 2
  const chk = (k, t) => `<label class="set"><b>${t}</b><input type="checkbox" data-set="${k}" ${s[k] ? 'checked' : ''}></label>`
  pop.innerHTML = [
    `<h1>Bem-vindo ao Nexo</h1><p>Abra o LoL e jogue normalmente. Na seleção de campeão, a build aparece aqui e um botão envia tudo para o jogo.</p>${chk('autoImport', 'Enviar a build sozinho')}<label class="set"><b>Flash na tecla</b><select data-set="flashKey"><option ${s.flashKey === 'D' ? 'selected' : ''}>D</option><option ${s.flashKey === 'F' ? 'selected' : ''}>F</option></select></label>`,
    `<h1>O painel sobre o jogo</h1><p>No LoL, abra Configurações, Vídeo e escolha <b>Sem Bordas</b>. Sem isso o painel não aparece.</p><p><b>${esc(s.keyHide)}</b> esconde e mostra. <b>${esc(s.keyCycle)}</b> troca a opção de build.</p>`,
    `<h1>Sempre à mão</h1><p>Ao fechar no X, o Nexo continua perto do relógio.</p>${chk('startup', 'Abrir junto com o Windows')}<p>Use <b>Ctrl+K</b> para achar qualquer campeão, item ou runa.</p>`
  ][step] + `<div class="row end">${step ? '<button class="plain" data-step="-1">Voltar</button>' : ''}<button class="primary" data-step="1">${last ? 'Começar' : 'Continuar'}</button></div>`
  if (!pop.open) pop.showModal()
}
