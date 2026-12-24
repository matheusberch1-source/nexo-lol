// Patch, duplas, página do campeão, confrontos e a área Aprender.
const more = { patch: null, perr: null, duos: null, derr: null, info: {}, vs: null, vsData: null, verr: null, cls: '', easy: false, learn: 'tip', role: 'top', quiz: null, tip: null, combo: '' }
const CLASS = { Assassin: 'Assassinos', Fighter: 'Lutadores', Mage: 'Magos', Marksman: 'Atiradores', Support: 'Suportes', Tank: 'Tanques' }

async function loadPatch() { more.patch = null; more.perr = null; draw(); try { more.patch = await call('patch') } catch (e) { more.perr = e.message } draw() }
async function loadDuos() { more.duos = null; more.derr = null; draw(); try { more.duos = await call('duos') } catch { more.derr = 'Não consegui buscar as duplas agora.' } draw() }
function patchPage() {
  const p = more.patch
  if (more.perr) return empty('Não consegui comparar', esc(more.perr), '<button class="plain" data-patchagain>Tentar de novo</button>')
  if (!p) return '<h1>Patch</h1><p class="dim">Comparando com o patch passado…</p>'
  const o = p.official, m = p.moves, short = v => v.split('.').slice(0, 2).join('.')
  const kind = g => (g > 0 ? ['good', 'Mais forte'] : g < 0 ? ['warn', 'Mais fraco'] : ['dim', 'Ajustado'])
  const move = (l, h) => `<section><h2>${h}</h2><table>${l.map(x => `<tr class="click" data-champ="${x.id}"><td><div class="champ">${img(champ(x.id), 's')}${esc(nameOf(x.id))}</div></td><td class="dim">${POSN[x.position] || ''}</td><td class="num">${pc(x.win)}</td><td class="num ${x.diff > 0 ? 'win' : 'loss'}">${x.diff > 0 ? '+' : '−'}${n1(Math.abs(x.diff * 100))}</td></tr>`).join('')}</table></section>`
  return `<div class="head"><h1 class="grow">Patch ${esc(short(o ? o.now : m.now))}</h1><button class="plain" data-notes>Notas completas da Riot</button></div>
  ${m ? (m.up.length || m.down.length ? `<div class="cols">${move(m.up, 'Quem subiu')}${move(m.down, 'Quem caiu')}</div><p class="dim">Pontos de vitória comparados ao patch ${esc(m.before)}. No começo do patch os números ainda mudam bastante.</p>` : '<p class="dim">Ainda não há partidas suficientes para comparar os dois patches.</p>') : '<p class="warn">As estatísticas não responderam. Abaixo estão só as mudanças oficiais.</p>'}
  ${o ? `<h2 class="part">Campeões que mudaram</h2>${o.champions.length ? `<div class="cols">${o.champions.map(c => `<section><div class="champ"><button class="face" data-champ="${c.id}">${img(champ(c.id), 's')}</button><b>${esc(nameOf(c.id))}</b><span class="${kind(c.good)[0]}">${kind(c.good)[1]}</span></div><ul class="changes num">${c.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul></section>`).join('')}</div>` : '<p class="dim">Nenhuma mudança de atributo, recarga ou custo.</p>'}
  <h2 class="part">Itens que mudaram</h2>${o.items.length ? `<div class="cols">${o.items.map(i => `<section class="slim"><div class="champ">${item(i.id, 's')}<b>${esc((C.items[i.id] || {}).name || '?')}</b><span class="dim num">${i.lines.map(esc).join('. ')}</span></div></section>`).join('')}</div>` : '<p class="dim">Nenhuma.</p>'}
  <p class="dim">Mudanças de dano das habilidades não vêm nos dados da Riot para apps. Para essas, veja as notas completas.</p>` : '<p class="warn">Não consegui baixar as mudanças oficiais agora.</p>'}`
}
function duosPage() {
  if (more.derr) return empty('Sem duplas agora', more.derr, '<button class="plain" data-tpos="duos">Tentar de novo</button>')
  if (!more.duos) return '<p class="dim">Buscando as duplas…</p>'
  return `<p class="dim">Atirador e suporte que mais vencem juntos, entre os 12 atiradores mais fortes do patch.</p><table><tr><th class="num">#</th><th>Atirador</th><th>Suporte</th><th class="num">Vitória</th><th class="num">Partidas</th></tr>${more.duos.map((d, i) => `<tr><td class="num dim">${i + 1}</td><td><div class="champ">${img(champ(d.adc), 's')}${esc(nameOf(d.adc))}</div></td><td><div class="champ">${img(champ(d.support), 's')}${esc(nameOf(d.support))}</div></td><td class="num">${pc(d.win)}</td><td class="num">${d.play.toLocaleString('pt-BR')}</td></tr>`).join('')}</table>`
}

async function loadInfo(id) {
  if (more.info[id]) return
  more.info[id] = {}
  try { more.info[id] = await call('champion', id) } catch { more.info[id] = { error: true } }
  draw()
}
const comboRow = l => `<div class="combo">${l.split(' ').map(k => `<kbd>${k === 'A' ? 'Ataque' : k === 'F' ? 'Flash' : esc(k)}</kbd>`).join('<span class="dim">›</span>')}</div>`
function skillsPage(id) {
  const x = more.info[id], c = champ(id)
  if (!x) { loadInfo(id); return '<p class="dim">Buscando as habilidades…</p>' }
  if (x.error) return empty('Sem conexão', 'Não consegui baixar as habilidades agora.', `<button class="plain" data-infoagain="${id}">Tentar de novo</button>`)
  if (!x.spells) return '<p class="dim">Buscando as habilidades…</p>'
  const spell = (k, s, extra = '') => `<section class="wide spell"><img class="ico" src="${esc(s.img)}" alt=""><div><h2>${k ? k + ': ' : ''}${esc(s.name)}</h2><p class="desc">${esc(s.desc)}</p>${extra}</div></section>`
  return `<div class="head">${img(c)}<div class="grow"><h1>${esc(c.name)} ${star(id)}</h1><span class="dim">${c.tags.map(t => esc((CLASS[t] || t).replace(/(d)?ores$/, '$1or').replace(/s$/, ''))).join(', ')}${c.difficulty ? ` · Dificuldade ${c.difficulty} de 10` : ''}</span></div></div>
  <div class="cols">${COMBO[c.key] ? `<section class="wide"><h2>Combo básico</h2>${comboRow(COMBO[c.key])}</section>` : ''}${spell('Passiva', x.passive)}${x.spells.map(s => spell(s.key, s, `<p class="dim num">Recarga: ${esc(s.cooldown)} s${s.cost && s.cost !== '0' ? ` · Custo: ${esc(s.cost)}` : ''}${Number(s.range.split('/')[0]) < 20000 ? ` · Alcance: ${esc(s.range)}` : ''}</p>`)).join('')}
  ${x.tips.length ? `<section><h2>Jogando com ${esc(c.name)}</h2><ul class="changes">${x.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul></section>` : ''}${x.against.length ? `<section><h2>Jogando contra</h2><ul class="changes">${x.against.map(t => `<li>${esc(t)}</li>`).join('')}</ul></section>` : ''}</div>`
}
function duelPage(id) {
  const c = champ(id), pos = ui.pos || (ui.build && ui.build.position), d = more.vsData
  const others = Object.values(C.champions).filter(y => y.id !== id).sort((p, q) => p.name.localeCompare(q.name))
  return `<div class="head">${img(c)}<h1>${esc(c.name)} contra</h1><select id="duel" aria-label="Adversário"><option value="">Escolha o adversário</option>${others.map(y => `<option value="${y.id}" ${more.vs === y.id ? 'selected' : ''}>${esc(y.name)}</option>`).join('')}</select></div>
  ${!more.vs ? '<p class="dim">Escolha um adversário para ver quem costuma vencer e o que fazer.</p>' : more.verr ? `<p class="warn">${esc(more.verr)}</p>` : !d ? '<p class="dim">Comparando…</p>' : `<div class="cols"><section class="wide"><h2>${POSN[pos] || ''}</h2>${d.win === null || d.play < 50 ? '<p>Poucas partidas entre os dois nesta rota para tirar conclusão.</p>' : `<p><b class="big num ${winClass(d.win)}">${pc(d.win)}</b> de vitória de ${esc(c.name)} em ${d.play.toLocaleString('pt-BR')} partidas.</p><p>${Math.abs(d.win - .5) < .015 ? 'Confronto equilibrado.' : d.win > .5 ? 'Confronto favorável.' : 'Confronto difícil. Jogue mais seguro no começo.'}</p>`}</section>
  ${d.tips.length ? `<section><h2>Jogando com ${esc(c.name)}</h2><ul class="changes">${d.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul></section>` : ''}${d.against.length ? `<section><h2>Contra ${esc(nameOf(d.b))}</h2><ul class="changes">${d.against.map(t => `<li>${esc(t)}</li>`).join('')}</ul></section>` : ''}</div>`}`
}
async function loadDuel(b) {
  Object.assign(more, { vs: b, vsData: null, verr: null }); draw()
  const a = ui.champ, position = ui.pos || (ui.build && ui.build.position)
  if (!b) return
  if (!position) { more.verr = 'Escolha uma rota acima para comparar.'; return draw() }
  try { const d = await call('matchup', { a, b, position }); if (more.vs === b && ui.champ === a) more.vsData = d } catch { if (more.vs === b) more.verr = 'Não consegui comparar agora.' }
  draw()
}

const TIPS_DAY = [
  'Volte para a base quando tiver ouro para um item inteiro, não só porque a vida baixou.', 'Antes de avançar na rota, conte quantos inimigos você vê no mapa.', 'Uma leva de tropas vale quase o mesmo ouro que um abate. Não troque três levas por uma tentativa.',
  'Morreu? Use o tempo morto para ver os itens do time inimigo e decidir sua próxima compra.', 'Sentinela de controle custa pouco e fica no mapa até alguém destruir. Compre uma por volta à base.', 'Chegue ao dragão ou ao Barão um minuto antes. Quem chega primeiro escolhe onde lutar.',
  'Empurre a rota antes de sair dela. Assim o inimigo perde tropas para ir atrás de você.', 'Se o adversário gastou uma habilidade importante, esse é o melhor momento para trocar dano.', 'Jogue com 2 ou 3 campeões por um tempo. Você aprende o jogo mais rápido do que trocando sempre.',
  'Está ganhando? Leve torres e objetivos em vez de correr atrás de mais abates.', 'Está perdendo? Farme seguro e lute só perto das suas torres até completar um item.', 'Olhe o minimapa a cada tropa que você abater. Vira hábito em poucos dias.',
  'Depois de vencer uma luta, pergunte: dá torre, dragão ou Barão? Se não der, volte à base.', 'Não gaste Flash para ganhar um abate se isso deixa você preso na rota inimiga.', 'Perdeu três seguidas? Pare um pouco. Jogar irritado costuma custar mais partidas.',
  'Atirador: bata no inimigo mais próximo que for seguro. Vivo e batendo você causa mais dano.', 'Suporte: ande com o caçador quando seu atirador estiver na base.', 'Caçador: passe onde a rota inimiga está avançada. O caminho até a torre dela é longo.',
  'Topo: use o Teleporte para voltar à rota ou chegar ao dragão, não só para defender uma tropa.', 'Meio: depois de empurrar, um passeio até o rio já faz as laterais recuarem.', 'Contra muita cura, compre redução de cura cedo. Um item barato já resolve.'
]
const ROLE = {
  top: ['Topo', [['Começo', 'Troque dano quando o inimigo for buscar uma tropa. Sua rota é longa: sem visão, não avance até a torre inimiga.'], ['Meio', 'Pressione uma lateral. Se três vierem em você, seu time pode pegar um objetivo do outro lado.'], ['Luta', 'Tanque abre espaço e protege. Lutador entra pelo lado, depois que os controles inimigos foram usados.']], ['Farm sem morrer', 'Controle da leva', 'Teleporte na hora do dragão']],
  jungle: ['Selva', [['Começo', 'Limpe os acampamentos sem parar e só visite rotas onde o inimigo está avançado.'], ['Meio', 'Planeje a limpeza para terminar perto do próximo objetivo, um minuto antes dele nascer.'], ['Luta', 'Guarde o Golpear para o dragão e o Barão. Perder uma luta dói menos que perder os dois.']], ['Ritmo de limpeza', 'Visão nos objetivos', 'Não forçar visita ruim']],
  mid: ['Meio', [['Começo', 'Empurre a leva antes de sair da rota. Avise quando seu adversário sumir.'], ['Meio', 'Fique perto do rio: dali você chega às duas laterais.'], ['Luta', 'Mago fica atrás da linha de frente. Assassino espera o atirador inimigo ficar sozinho.']], ['Avisar sumiços', 'Farm até o segundo item', 'Passeios curtos']],
  adc: ['Atirador', [['Começo', 'Farm primeiro. Troque dano quando seu suporte avançar, nunca sozinho.'], ['Meio', 'Pegue tropas na rota mais segura e chegue às lutas com o item pronto.'], ['Luta', 'Ataque quem estiver mais perto e ande entre um ataque e outro. Sobreviver vale mais que um abate.']], ['7 ou mais de farm por minuto', 'Posição na luta', 'Andar com o time']],
  support: ['Suporte', [['Começo', 'Ocupe os arbustos e ameace o adversário. Não divida farm com o atirador.'], ['Meio', 'Coloque visão antes dos objetivos e ande acompanhado.'], ['Luta', 'Decida cedo: ou você inicia, ou protege seu atirador. Tentar os dois costuma falhar.']], ['Visão antes do objetivo', 'Proteger quem está forte', 'Passeios com o caçador']]
}
// Sequências comuns, escritas à mão. A = ataque básico, F = Flash.
const COMBO = { Ahri: 'E Q W R', Akali: 'E Q A R Q A', Alistar: 'W Q A E', Amumu: 'Q A R E W', Annie: 'R Q W A', Ashe: 'R W Q A', Blitzcrank: 'Q E R', Brand: 'E Q W R', Braum: 'Q A A R', Caitlyn: 'W E Q A', Camille: 'E A Q W R Q', Darius: 'E A W Q R', Diana: 'Q E R W A', Ekko: 'W E A Q A R', Elise: 'E W Q R Q W A', Evelynn: 'W E Q Q R', Fiora: 'Q A E A R', Fizz: 'R Q W A E', Galio: 'E Q W R', Garen: 'Q A E R', Gragas: 'E Q W A R', Hecarim: 'E R Q W Q', Irelia: 'E E Q R Q A', JarvanIV: 'E Q A W R', Jax: 'E Q W A R', Jinx: 'E W R A', Kaisa: 'W R A Q E', Karma: 'R Q W E', Katarina: 'Q W E A R', Kennen: 'E R W Q A', Khazix: 'Q W E Q R Q', Leblanc: 'Q W R E', LeeSin: 'Q Q E A R Q', Leona: 'E Q A R W', Lissandra: 'E W R Q', Lux: 'Q E A R', Malphite: 'R E A W Q', Malzahar: 'E Q W R', MasterYi: 'Q E A A W A', MissFortune: 'E Q W R', Morgana: 'Q W R E', Nami: 'E Q W R', Nautilus: 'Q A E W R', Nidalee: 'Q R W E Q', Nocturne: 'R Q E A W', Orianna: 'Q W R E', Pantheon: 'W A Q E', Pyke: 'Q E R', Rakan: 'R W Q E', Renekton: 'E A W Q E R', Riven: 'Q A Q A Q W R', Rumble: 'Q E E W R', Sejuani: 'Q A W E R', Sett: 'E A Q A W R', Shen: 'Q E A A', Sona: 'Q A R W E', Syndra: 'Q E W R', Talon: 'W Q A R W', Thresh: 'Q E R W', Tristana: 'W E A A R', TwistedFate: 'W Q A', Urgot: 'W E A Q R', Vayne: 'Q A E A', Veigar: 'E Q W R', Vi: 'Q A E R A E', Viktor: 'E Q A R W', Warwick: 'Q E A R', MonkeyKing: 'E Q A R W', Xayah: 'Q W A E', XinZhao: 'W E Q A A A', Yasuo: 'Q Q E Q R', Yone: 'E Q W Q R', Zac: 'E Q W R', Zed: 'R E Q W E', Zoe: 'E Q R Q A', Zyra: 'E W Q R' }
const CAMP = { blue: [['Azul', 3821, 7901], ['Lobos', 3780, 6443], ['Grompe', 2090, 8427], ['Acuâminas', 6943, 5422], ['Vermelho', 7765, 4020], ['Krugues', 8394, 2641]], red: [['Azul', 11031, 6990], ['Lobos', 11008, 8387], ['Grompe', 12702, 6443], ['Acuâminas', 7852, 9562], ['Vermelho', 7101, 10900], ['Krugues', 6317, 12146]] }
const ROUTES = [['Limpeza completa começando no Vermelho', ['Vermelho', 'Krugues', 'Acuâminas', 'Lobos', 'Azul', 'Grompe'], 'Termina no lado do Azul. Boa quando a rota forte do seu time está daquele lado.'], ['Limpeza completa começando no Azul', ['Azul', 'Grompe', 'Lobos', 'Acuâminas', 'Vermelho', 'Krugues'], 'Termina no lado do Vermelho. Boa para visitar a rota daquele lado logo depois.'], ['Três acampamentos', ['Vermelho', 'Azul', 'Grompe'], 'Chega ao nível 3 cedo, mas deixa ouro para trás. Use quando seu campeão é forte no nível 3.']]
const WARDS = [['Dragão', 9866, 4414, 'Entrada do covil. Coloque um minuto antes de ele nascer.'], ['Barão', 5007, 10471, 'O covil do Barão. Essencial depois dos 20 minutos.'], ['Rio de cima', 3300, 11300, 'Avisa quando o caçador vem para o topo.'], ['Rio de baixo', 11700, 3500, 'Protege a rota de baixo contra visitas.'], ['Meio, lado de cima', 6300, 8500, 'Mostra quem sai do meio ou vem da selva.'], ['Meio, lado de baixo', 8500, 6300, 'O mesmo aviso, do outro lado do meio.']]
const WAVE = [['Congelar', 'Deixe a leva parada perto da sua torre, só dando o último golpe.', 'Quando você está na frente ou quer que o inimigo se exponha.', 'Mantenha cerca de três tropas inimigas a mais do que as suas.'], ['Empurrar devagar', 'Mate só as tropas de trás e deixe as suas acumularem.', 'Antes de um dragão, de um mergulho na torre ou de voltar à base.', 'Depois de duas ou três levas, a sua fica grande e pressiona sozinha.'], ['Empurrar rápido', 'Use as habilidades e limpe a leva inteira.', 'Quando você precisa sair da rota, voltar à base ou defender outra.', 'Só saia depois que suas tropas chegarem à torre inimiga.'], ['Segurar na torre', 'Dano da torre: tropa corpo a corpo precisa de dois tiros e um ataque seu. Tropa à distância precisa de um ataque antes e outro depois do tiro.', 'Quando a rota está empurrada contra você.', 'Com mais dano, no meio do jogo, um ataque só já basta.']]

const mapPic = marks => `<svg class="map" viewBox="0 0 512 512" role="img" aria-label="Mapa"><image href="${esc(C.map)}" width="512" height="512"/>${marks.map(([n, x, y]) => { const X = (x / 14870 * 512).toFixed(0), Y = ((1 - y / 14870) * 512).toFixed(0); return `<g><circle cx="${X}" cy="${Y}" r="15"/><text x="${X}" y="${Number(Y) + 6}" text-anchor="middle">${n}</text></g>` }).join('')}</svg>`
const learnTabs = { tip: 'Dica do dia', role: 'Guia da rota', combo: 'Combos', jungle: 'Selva', ward: 'Visão', wave: 'Levas', quiz: 'Teste' }
const learnView = {
  tip() { const n = more.tip ?? Math.floor(Date.now() / 864e5); return `<section><h2>Dica do dia</h2><p class="lead">${TIPS_DAY[n % TIPS_DAY.length]}</p><button class="plain" data-nexttip>Outra dica</button></section>` },
  role() { const [n, l, focus] = ROLE[more.role]; return `<div class="tabs">${Object.entries(POSN).map(([k, v]) => `<button class="plain ${more.role === k ? 'on' : ''}" data-role="${k}">${v}</button>`).join('')}</div><div class="cols"><section class="wide"><h2>${n}</h2><ol class="plan">${l.map(([a, b]) => `<li><b>${a}</b>${b}</li>`).join('')}</ol></section><section class="wide"><h2>Treine primeiro</h2><ul class="changes">${focus.map(f => `<li>${f}</li>`).join('')}</ul></section></div>` },
  combo() { const l = Object.values(C.champions).filter(c => COMBO[c.key] && norm(c.name).includes(norm(more.combo))).sort((a, b) => a.name.localeCompare(b.name)); return `<p class="dim">Sequências básicas para praticar no modo treino, de ${Object.keys(COMBO).length} campeões.</p><input type="search" id="comboq" placeholder="Buscar campeão" aria-label="Buscar campeão" value="${esc(more.combo)}"><div id="combos">${comboList(l)}</div>` },
  jungle() { return ROUTES.map(([t, order, d], i) => `<section class="split">${mapPic(order.map((n, k) => { const c = CAMP.blue.find(x => x[0] === n); return [k + 1, c[1], c[2]] }))}<div><h2>${t}</h2><ol class="deaths">${order.map(n => `<li>${n}</li>`).join('')}</ol><p>${d}</p>${i ? '' : '<p class="dim">Os mapas mostram o lado azul. No vermelho, a ordem é a mesma do outro lado do rio.</p>'}</div></section>`).join('') },
  ward() { return `<section class="split">${mapPic(WARDS.map((w, i) => [i + 1, w[1], w[2]]))}<div><h2>Onde a visão mais ajuda</h2><ol class="plan nums">${WARDS.map(w => `<li><b>${w[0]}</b>${w[3]}</li>`).join('')}</ol><p class="dim">Os círculos marcam a região. Use o arbusto ou a entrada mais próxima.</p></div></section>` },
  wave() { return `<div class="cols">${WAVE.map(([t, how, when, note]) => `<section><h2>${t}</h2><p>${how}</p><p><b>Quando:</b> ${when}</p><p class="dim">${note}</p></section>`).join('')}</div>` },
  quiz() {
    const q = more.quiz || (more.quiz = newQuiz())
    if (q.done) return `<section><h2>Fim do teste</h2><p class="lead">Você acertou <b class="num">${q.right}</b> de 10.</p><button class="primary" data-quiznew>Jogar de novo</button></section>`
    const a = q.list[q.n]
    return `<section><p class="dim num">Pergunta ${q.n + 1} de 10 · ${q.right} certa${q.right === 1 ? '' : 's'}</p><div class="champ">${a.pic}<h2>${esc(a.ask)}</h2></div><div class="answers">${a.options.map((o, i) => `<button class="plain ${q.pick === null ? '' : i === a.right ? 'yes' : i === q.pick ? 'no' : ''}" data-answer="${i}" ${q.pick === null ? '' : 'disabled'}>${esc(o)}${q.pick !== null && i === a.right ? ' ✓' : q.pick === i ? ' ✗' : ''}</button>`).join('')}</div>${q.pick === null ? '' : `<button class="primary" data-quiznext>${q.n === 9 ? 'Ver resultado' : 'Próxima'}</button>`}</section>`
  }
}
const comboList = l => l.map(c => `<div class="row combos"><button class="face" data-champ="${c.id}">${img(c, 's')}</button><b class="label">${esc(c.name)}</b>${comboRow(COMBO[c.key])}</div>`).join('') || '<p class="dim">Nenhum combo com esse nome.</p>'
function newQuiz() {
  const mix = l => l.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(x => x[1]), one = l => l[Math.floor(Math.random() * l.length)]
  const names = new Set(), items = Object.entries(C.items).filter(([id, i]) => Number(id) < 10000 && i.final && i.total >= 2000 && !names.has(i.name) && names.add(i.name)).map(x => x[1])
  const runes = Object.values(C.runes).filter(r => r.desc && r.desc.length < 220), champs = Object.values(C.champions), used = new Set(), list = []
  const kinds = [
    () => { const i = one(items), t = new Set([i.total]); for (let k = 0; t.size < 4 && k < 50; k++) t.add(Math.max(1000, i.total + (Math.floor(Math.random() * 9) - 4) * 100)); return { key: 'i' + i.name, pic: img(i), ask: `Quanto custa ${i.name}?`, answer: `${i.total} de ouro`, others: [...t].slice(1).map(v => `${v} de ouro`) } },
    () => { const i = one(items); return { key: 'n' + i.name, pic: img({ ...i, name: 'Item' }), ask: 'Que item é este?', answer: i.name, others: mix(items.filter(x => x.name !== i.name)).slice(0, 3).map(x => x.name) } },
    () => { const c = one(champs), t = CLASS[c.tags[0]]; return { key: 'c' + c.id, pic: img(c), ask: `Qual é a classe principal de ${c.name}?`, answer: t, others: mix(Object.entries(CLASS).filter(([k]) => !c.tags.includes(k)).map(x => x[1])).slice(0, 3) } },
    () => { const r = one(runes); const hide = r.desc.split(r.name).join('…'); return { key: 'r' + r.name, pic: '', ask: `Qual runa faz isto? ${hide}`, answer: r.name, others: mix(runes.filter(x => x.name !== r.name)).slice(0, 3).map(x => x.name) } }
  ].filter((_, k) => [items.length > 3, items.length > 3, champs.length > 0, runes.length > 3][k])
  for (let k = 0; list.length < 10 && k < 400; k++) { const q = kinds[k % kinds.length](); if (used.has(q.key) && k < 200) continue; used.add(q.key); const options = mix([q.answer, ...q.others]); list.push({ ...q, options, right: options.indexOf(q.answer) }) }
  return { list, n: 0, right: 0, pick: null, done: !list.length }
}
const learnPage = () => `<h1>Aprender</h1><div class="tabs below">${Object.entries(learnTabs).map(([k, v]) => `<button class="plain ${more.learn === k ? 'on' : ''}" data-learn="${k}">${v}</button>`).join('')}</div>${learnView[more.learn]()}`

document.addEventListener('click', e => {
  const b = e.target.closest('[data-learn],[data-role],[data-nexttip],[data-answer],[data-quiznext],[data-quiznew],[data-notes],[data-patchagain],[data-infoagain],[data-match],[data-sub],[data-cls],[data-easy]')
  if (!b) return
  const d = b.dataset
  if (d.match) return openMatch(Number(d.match))
  if ('patchagain' in d) return loadPatch()
  if ('notes' in d) return call('notes')
  if (d.infoagain) delete more.info[d.infoagain]
  if (d.learn) { more.learn = d.learn; main.scrollTop = 0 }
  if (d.role) more.role = d.role
  if ('cls' in d) more.cls = more.cls === d.cls ? '' : d.cls
  if ('easy' in d) more.easy = !more.easy
  if (d.sub) { ui.sub = d.sub; if (d.sub === 'duel' && more.vs) return loadDuel(more.vs) }
  if ('nexttip' in d) more.tip = (more.tip ?? Math.floor(Date.now() / 864e5)) + 1
  if ('quiznew' in d) more.quiz = null
  const q = more.quiz
  if (d.answer && q && q.pick === null) { q.pick = Number(d.answer); if (q.pick === q.list[q.n].right) q.right++ }
  if ('quiznext' in d && q) { q.n++; q.pick = null; q.done = q.n >= q.list.length }
  draw()
})
document.addEventListener('change', e => { if (e.target.id === 'duel') loadDuel(Number(e.target.value) || null) })
document.addEventListener('input', e => { if (e.target.id === 'comboq') { more.combo = e.target.value; $('#combos').innerHTML = comboList(Object.values(C.champions).filter(c => COMBO[c.key] && norm(c.name).includes(norm(more.combo))).sort((a, b) => a.name.localeCompare(b.name))) } })
