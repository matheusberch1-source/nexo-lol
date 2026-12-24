// Resumo da partida e gráficos do progresso.
const dec = v => (Math.abs(v) >= 100 || Number.isInteger(v) ? Math.round(v).toLocaleString('pt-BR') : n1(v))
const signed = v => Math.round(v) === 0 ? '0' : (v >= 0 ? '+' : '−') + Math.abs(Math.round(v)).toLocaleString('pt-BR')
const day = t => new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
const nameOf = id => (champ(id) || {}).name || '?'

// Linha simples com marcação ao passar o mouse. pts: [{ x, y, tip }]
function lineChart(pts, { zero = false, ticks, labels, title }) {
  const W = 640, H = 200, L = zero ? 64 : 116, R = 14, T = 12, B = 26
  let lo = Math.min(...pts.map(p => p.y)), hi = Math.max(...pts.map(p => p.y))
  if (zero) { hi = Math.max(1000, Math.abs(lo), Math.abs(hi)); lo = -hi } else if (hi - lo < 50) { lo -= 25; hi += 25 }
  const x0 = pts[0].x, x1 = pts[pts.length - 1].x, X = v => L + (x1 === x0 ? .5 : (v - x0) / (x1 - x0)) * (W - L - R), Y = v => T + (1 - (v - lo) / (hi - lo)) * (H - T - B)
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)} ${Y(p.y).toFixed(1)}`).join('')
  const marks = zero ? [hi, 0, lo] : [hi, lo]
  const area = zero ? `<clipPath id="up"><rect x="0" y="0" width="${W}" height="${Y(0)}"/></clipPath><clipPath id="dn"><rect x="0" y="${Y(0)}" width="${W}" height="${H}"/></clipPath>${['up', 'dn'].map(k => `<path class="fill ${k}" clip-path="url(#${k})" d="${d}L${X(x1)} ${Y(0)}L${X(x0)} ${Y(0)}Z"/><path class="stroke ${k}" clip-path="url(#${k})" d="${d}"/>`).join('')}` : `<path class="stroke" d="${d}"/>`
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}" data-pts="${esc(JSON.stringify(pts.map(p => [Math.round(X(p.x)), Math.round(Y(p.y)), p.tip])))}">
    ${marks.map(m => `<line class="axis" x1="${L}" x2="${W - R}" y1="${Y(m)}" y2="${Y(m)}"/><text x="${L - 8}" y="${Y(m) + 4}" text-anchor="end">${esc(ticks(m))}</text>`).join('')}
    ${labels.map(([v, t], i) => `<text x="${X(v)}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === labels.length - 1 ? 'end' : 'middle'}">${esc(t)}</text>`).join('')}
    ${area}<g class="hover" visibility="hidden"><line class="cross" y1="${T}" y2="${H - B}"/><circle r="4"/></g></svg><p class="tip dim num" aria-live="polite">Passe o mouse no gráfico para ver cada ponto.</p>`
}
main.addEventListener('mousemove', e => {
  const s = e.target.closest && e.target.closest('.chart')
  if (!s) return
  const r = s.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 640
  const p = JSON.parse(s.dataset.pts).reduce((a, b) => (Math.abs(b[0] - x) < Math.abs(a[0] - x) ? b : a)), g = s.querySelector('.hover')
  g.setAttribute('visibility', 'visible'); g.querySelector('line').setAttribute('x1', p[0]); g.querySelector('line').setAttribute('x2', p[0])
  g.querySelector('circle').setAttribute('cx', p[0]); g.querySelector('circle').setAttribute('cy', p[1])
  s.nextElementSibling.textContent = p[2]
})
const bar = (v, max, cls = '') => `<svg class="bar" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true"><rect class="track" width="100" height="8" rx="2"/><rect class="${cls || 'one'}" width="${Math.max(0, Math.min(100, max ? v / max * 100 : 0)).toFixed(1)}" height="8" rx="2"/></svg>`

function matchPage() {
  const m = ui.match
  const back = `<div class="tabs"><button class="plain" data-tab="profile">${ic('chevron-left', 's')}Voltar ao perfil</button></div>`
  if (ui.merr) return back + empty('Não consegui abrir a partida', esc(ui.merr), `<button class="plain" data-match="${ui.matchId}">Tentar de novo</button>`)
  if (!m) return back + skel(4)
  const c = champ(m.championId), s = m.score, top = Math.max(...m.team.map(p => p.dmg)), last = m.gold[m.gold.length - 1]
  const lane = m.lane, duel = lane ? [['Abates', 'k', 1], ['Mortes', 'd', -1], ['Assistências', 'a', 1], ['Farm', 'cs', 1], ['Ouro', 'gold', 1], ['Dano em campeões', 'dmg', 1]] : []
  const buys = m.buys.filter(b => C.items[b.id]).reduce((o, b) => { (o[b.m] ||= []).push(b.id); return o }, {})
  const ring = v => `<div class="ring"><svg viewBox="0 0 116 116" aria-hidden="true"><circle cx="58" cy="58" r="52"/><circle class="val" cx="58" cy="58" r="52" stroke-dasharray="${(v / 10 * 326.7).toFixed(1)} 327"/></svg><div><b class="big num">${n1(v)}</b><small>Nota da partida</small></div></div>`
  return `${back}<div class="hero ${m.remake ? '' : 'result ' + (m.win ? 'w' : 'l')}"><div class="who">${img(c)}<div><h1>${m.remake ? 'Partida refeita' : m.win ? 'Vitória' : 'Derrota'}</h1><p class="cn">${esc(nameOf(m.championId))}</p><p class="sub">${m.position ? `<span>${roleIc(m.position)}${POSN[m.position]}</span>` : ''}<span class="num">${Math.round(m.min)} minutos</span></p></div></div><div class="tiles"><div><small>A/M/A</small><b class="big num">${m.k}/${m.d}/${m.a}</b></div><div><small>Farm</small><b class="big num">${m.cs}</b></div>${m.remake ? '' : ring(s.total)}</div></div>
  ${m.remake ? '<p class="dim">Partidas refeitas não têm análise.</p>' : `<div class="cols">
  ${(m.followed || []).length ? `<section class="wide"><h2>Você seguiu as dicas? <span class="dim num">${m.followed.filter(f => f.ok).length} de ${m.followed.length}</span></h2><div class="follow">${m.followed.map(f => `<div class="${f.ok ? 'ok' : ''}">${ic(f.ok ? 'circle-check' : 'circle')}<span><b>${f.label}</b><small class="dim num">${esc(f.note)}</small></span></div>`).join('')}</div>${m.challenge ? `<p class="nextc">${ic('target', 's')}Desafio da próxima partida: <b>${esc(m.challenge.text)}</b></p>` : ''}</section>` : ''}
  <section><h2>Como a nota foi feita</h2>${s.parts.map(p => `<div class="meter"><span>${p.label}</span><b class="num">${n1(p.value)}</b>${bar(p.value, 10)}<small class="dim num">${esc(p.note)}</small></div>`).join('')}<p class="dim">Avalia só esta partida, de 0 a 10. Não tem relação com elo.</p></section>
  <section><h2>${s.improve.length ? 'O que melhorar' : 'Boa partida'}</h2>${s.improve.length ? `<ol class="plan">${s.improve.map(i => `<li><b>${i.title}</b><span class="dim num">${esc(i.note)}</span><br>${esc(i.tip)}</li>`).join('')}</ol>` : '<p>Você foi bem em todos os pontos avaliados.</p>'}
  ${m.usual.length ? `<h2 class="sub">Comparado ao seu normal</h2>${m.usual.map(u => `<div class="line"><span>${u.label}</span><b class="num ${u.better ? 'good' : 'warn'}">${dec(u.now)}</b><small class="dim num">normal ${n1(u.usual)}</small></div>`).join('')}` : ''}</section>
  ${m.gold.length ? `<section class="wide"><h2>Vantagem de ouro do seu time</h2>${lineChart(m.gold.map(g => ({ x: g.m, y: g.diff, tip: `${g.m} min: ${signed(g.diff)} de ouro` })), { zero: true, ticks: signed, labels: [[m.gold[0].m, '0 min'], [last.m, last.m + ' min']], title: `Vantagem de ouro, terminou em ${signed(last.diff)}` })}</section>` : ''}
  ${m.rift && m.hasTimeline ? `<section><h2>Onde você morreu</h2>${m.deaths.length ? `<svg class="map" viewBox="0 0 512 512" role="img" aria-label="Mapa com ${m.deaths.length} mortes"><image href="${esc(C.map)}" width="512" height="512"/>${m.deaths.map((d, i) => `<g><circle cx="${(d.x * 512).toFixed(0)}" cy="${(d.y * 512).toFixed(0)}" r="15"/><text x="${(d.x * 512).toFixed(0)}" y="${(d.y * 512 + 6).toFixed(0)}" text-anchor="middle">${i + 1}</text></g>`).join('')}</svg><ol class="deaths">${m.deaths.map(d => `<li class="num">${d.m} min${d.by ? `, por ${esc(nameOf(d.by))}` : ''}</li>`).join('')}</ol>` : '<p class="good">Você não morreu nesta partida.</p>'}</section>` : ''}
  ${lane ? `<section><h2>Você contra ${esc(nameOf(lane.rival.championId))}</h2><table><tr><th></th><th class="num">Você</th><th class="num">Adversário</th></tr>${duel.map(([t, k, g]) => `<tr><td>${t}</td><td class="num"><b class="${lane.me[k] === lane.rival[k] ? '' : (lane.me[k] - lane.rival[k]) * g > 0 ? 'good' : 'warn'}">${dec(lane.me[k])}</b></td><td class="num">${dec(lane.rival[k])}</td></tr>`).join('')}</table></section>` : ''}
  <section class="${lane && m.rift && m.hasTimeline ? 'wide' : ''}"><h2>Dano do seu time em campeões</h2>${[...m.team].sort((a, b) => b.dmg - a.dmg).map(p => `<div class="dmg ${p.me ? 'mine' : ''}">${img(champ(p.championId), 's')}<span>${esc(nameOf(p.championId))}${p.me ? ' (você)' : ''}</span>${bar(p.dmg, top, p.me ? 'one' : 'rest')}<b class="num">${dec(p.dmg)}</b></div>`).join('')}</section>
  ${Object.keys(buys).length ? `<section class="wide"><h2>Suas compras</h2><div class="buys">${Object.entries(buys).map(([k, l]) => `<div><small class="dim num">${k} min</small><div class="row">${l.map(i => item(i, 's')).join('')}</div></div>`).join('')}</div></section>` : '<section class="wide slim"><span class="dim">As compras aparecem aqui nas partidas jogadas com o Nexo aberto.</span></section>'}
  </div>`}`
}
async function openMatch(id) {
  Object.assign(ui, { match: null, merr: null, matchId: id }); tab = 'match'; draw(); main.scrollTop = 0
  try { const m = await call('match', id); if (ui.matchId === id) ui.match = m } catch (e) { if (ui.matchId === id) ui.merr = e.message }
  draw()
}

const LADDER = ['IRON', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'EMERALD', 'DIAMOND']
const stepName = v => { if (v >= 2800) return `Mestre+ ${Math.round(v - 2800)}`; const w = Math.max(0, Math.round(v)), t = Math.floor(w / 400); return `${ELO[LADDER[t]]} ${['IV', 'III', 'II', 'I'][Math.floor((w - t * 400) / 100)]} ${w % 100}` }
function progressView(p) {
  const g = p.progress, rate = r => `${Math.round(r.wins / r.games * 100)}%`, out = []
  if (!g) return ''
  if (g.next !== null && g.next !== undefined) out.push(`<section><h2>Próxima divisão</h2><p><b class="big num">${g.next}</b> PdL para subir${g.next === 0 ? '. Falta uma vitória.' : '.'}</p>${bar(100 - g.next, 100)}</section>`)
  if (g.streak) out.push(`<section><h2>Sequência</h2><p><b class="big num ${g.streak.win ? 'win' : 'loss'}">${g.streak.now}</b> ${g.streak.win ? (g.streak.now === 1 ? 'vitória' : 'vitórias seguidas') : (g.streak.now === 1 ? 'derrota' : 'derrotas seguidas')}</p><p class="dim num">Sua melhor sequência guardada: ${g.streak.best} vitória${g.streak.best === 1 ? '' : 's'}.</p>${!g.streak.win && g.streak.now >= 3 ? '<p class="warn">Uma pausa curta costuma ajudar.</p>' : ''}</section>`)
  out.push(`<section class="wide"><h2>Seu elo ao longo do tempo</h2>${p.elo.length >= 2 ? lineChart(p.elo.map((e, i) => ({ x: i, y: e.v, tip: `${day(e.t)}: ${rankText(e)}` })), { ticks: stepName, labels: [[0, day(p.elo[0].t)], [p.elo.length - 1, day(p.elo[p.elo.length - 1].t)]], title: 'Elo ao longo do tempo' }) : `<p class="dim">${p.rank ? 'O gráfico começa a aparecer quando seu PdL mudar. O Nexo anota sozinho a partir de agora.' : 'Aparece quando você tiver elo na fila Solo/Duo.'}</p>`}</section>`)
  if (g.champions.length) out.push(`<section><h2>Seus campeões</h2><table><tr><th>Campeão</th><th class="num">Partidas</th><th class="num">Vitória</th><th class="num">KDA</th></tr>${g.champions.map(x => `<tr class="click" data-champ="${x.key}"><td><div class="champ">${img(champ(x.key), 's')}${esc(nameOf(x.key))}</div></td><td class="num">${x.games}</td><td class="num">${rate(x)}</td><td class="num">${n1(x.kda)}</td></tr>`).join('')}</table></section>`)
  if (g.positions.length) out.push(`<section><h2>Por posição</h2><table><tr><th>Posição</th><th class="num">Partidas</th><th class="num">Vitória</th><th class="num">Farm/min</th></tr>${g.positions.map(x => `<tr><td>${POSN[x.key]}</td><td class="num">${x.games}</td><td class="num">${rate(x)}</td><td class="num">${n1(x.csMin)}</td></tr>`).join('')}</table></section>`)
  if (g.records.length) out.push(`<section class="wide"><h2>Seus recordes</h2><div class="records">${g.records.map(r => `<button data-match="${r.id}">${img(champ(r.championId), 's')}<span><b class="num">${dec(r.value)}</b><br><small class="dim">${r.label}</small></span></button>`).join('')}</div></section>`)
  return `<div class="cols">${challengeView(p.challenge)}${patternsView(p.patterns)}${out.join('')}${rivalsView(p.nemesis)}${badgesView(p.badges)}</div>`
}
