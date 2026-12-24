// Ajustes, apresentação inicial, explicações e busca rápida.
let displays = null, askingKey = null
const KEYNAME = { keyHide: 'Esconder ou mostrar o painel', keyCycle: 'Trocar a opção de build no painel', keyHold: 'Mostrar enquanto aperto' }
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
`],
    panel: ['Painel na partida', 'panel-top', () => `  ${chk('overlay', 'Painel durante a partida', 'O LoL precisa estar no modo Sem Bordas.')}
  <div class="set"><b>Posição do painel</b><button class="plain ${S.moving ? 'on' : ''}" data-move>${S.moving ? 'Pronto, guardar' : 'Mover com o mouse'}</button><small>${S.moving ? 'Arraste o painel para onde quiser e clique em Pronto.' : 'Também dá para voltar ao lugar padrão escolhendo um lado abaixo.'}</small></div>
  ${sel('corner', 'Lado do painel', 'Lugar padrão na tela.', [['left', 'Esquerda'], ['right', 'Direita']])}
  ${displays.length > 1 ? sel('display', 'Monitor', 'Em qual tela o painel aparece.', displays.map(d => [d.id, d.name])) : ''}
  ${sel('scale', 'Tamanho do painel', 'Aumente se estiver difícil de ler.', [[0.8, 'Pequeno'], [1, 'Normal'], [1.2, 'Grande'], [1.5, 'Muito grande']])}
  ${sel('opacity', 'Fundo do painel', 'Quanto o jogo aparece por trás.', [[0.3, 'Bem transparente'], [0.6, 'Transparente'], [0.84, 'Normal'], [1, 'Sólido']])}
  ${chk('mini', 'Painel mini', 'Só uma faixa com KDA e farm.')}
  ${s.mini ? '' : chk('showTips', 'Dicas durante a partida', 'Onda, visão, volta à base e o que dá para fazer. Trocam a cada 30 segundos.') + chk('showStrong', 'Inimigo forte e itens contra ele', 'Mostra quem está melhor no placar, com opções de item.') + chk('showItems', 'Mostrar itens principais', 'As opções de build.') + chk('showExtra', 'Mostrar botas e final de jogo', 'Os itens que completam a build.') + chk('showSkills', 'Mostrar habilidades', 'A ordem para subir.') + chk('showNumbers', 'Mostrar KDA e farm', 'Seus números na partida.')}
  ${chk('hold', 'Mostrar só com a tecla apertada', 'O painel some quando você solta a tecla.')}
  ${key(s.hold ? 'keyHold' : 'keyHide')}${key('keyCycle')}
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
  ${chk('anim', 'Animações suaves', 'Na troca de telas.')}
`],
    system: ['Funcionamento', 'settings', () => `  ${chk('popup', 'Aparecer sozinho na seleção', 'A janela vem para a frente quando a escolha de campeão começa.')}
  ${chk('recap', 'Abrir o resumo ao fim da partida', 'Mostra a nota, os gráficos e o que melhorar.')}
  ${chk('tray', 'Ficar perto do relógio ao fechar', 'O X esconde o Nexo. Para sair de vez, clique com o botão direito no ícone.')}
  ${chk('startup', 'Abrir junto com o Windows', 'Abre escondido, perto do relógio.')}
  ${chk('light', 'Modo leve', 'Consulta o jogo menos vezes e desliga arte e animações.')}
  ${chk('playerRanks', 'Elo dos jogadores da partida', 'Mostra o elo depois que a partida começa. As regras da Riot para apps são restritas nesse ponto, por isso vem desligado. Quem está oculto continua oculto.')}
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
  r.dataset.theme = s.theme; r.dataset.accent = s.accent; r.dataset.anim = s.anim && !s.light ? 'on' : 'off'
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
