// Conquistas, rivais, trilha, resumo do time inimigo, lembretes e cor do campeão. Só regras puras.
const REMIND = { calm: [180, 240], normal: [120, 180] }
// Lembretes de hábito pelo relógio da partida. Não dizem nada sobre os inimigos.
function reminder(time, mode) {
  const r = REMIND[mode], on = every => time >= every && time % every < 15
  if (!r) return null
  return on(r[1]) ? 'Falta sentinela? Compre na próxima volta' : on(r[0]) ? 'Dê uma olhada no mapa' : null
}

function foes(ids, champions) {
  const l = ids.map(id => champions[id]).filter(Boolean)
  if (l.length < 3) return null
  const magic = l.filter(c => c.magic > c.attack).length, physical = l.length - magic, has = t => l.filter(c => c.tags.includes(t)).length
  const strong = [], weak = []
  if (physical >= l.length - 1) weak.push('Quase todo o dano é físico: armadura rende muito.')
  else if (magic >= l.length - 1) weak.push('Quase todo o dano é mágico: resistência mágica rende muito.')
  else strong.push('Mistura dano físico e mágico.')
  if (!has('Tank')) weak.push('Não tem tanque: costuma ter dificuldade para começar lutas.')
  else if (has('Tank') >= 2) strong.push('Tem dois ou mais tanques: lutas longas favorecem o time.')
  if (has('Assassin') >= 2) strong.push('Tem vários assassinos: perigoso para quem anda sozinho.')
  if (has('Marksman') + has('Mage') >= 4) weak.push('Muitos campeões frágeis: sofre quando alguém chega perto.')
  if (!has('Marksman')) weak.push('Não tem atirador: demora mais para derrubar torres.')
  return { ids, physical, magic, strong, weak }
}

function nemesis(matches) {
  const by = new Map()
  for (const m of matches) if (!m.remake && m.foe) { const x = by.get(m.foe) || { id: m.foe, games: 0, wins: 0 }; x.games++; x.wins += m.win ? 1 : 0; by.set(m.foe, x) }
  const l = [...by.values()].filter(x => x.games >= 2)
  return { known: matches.filter(m => m.foe).length, hard: l.filter(x => x.wins / x.games < 0.5).sort((a, b) => a.wins / a.games - b.wins / b.games || b.games - a.games).slice(0, 6), easy: l.filter(x => x.wins / x.games > 0.5).sort((a, b) => b.wins / b.games - a.wins / a.games || b.games - a.games).slice(0, 6) }
}

function badges(matches, elo) {
  const l = matches.filter(m => !m.remake), top = f => Math.max(0, ...l.map(f).filter(Number.isFinite))
  let run = 0, streak = 0; for (const m of l) { run = m.win ? run + 1 : 0; streak = Math.max(streak, run) }
  const count = new Map(); for (const m of l) count.set(m.championId, (count.get(m.championId) || 0) + 1)
  const mean = (a, f) => a.reduce((t, m) => t + f(m), 0) / a.length
  const fresh = l.slice(0, 10), before = l.slice(10, 20), better = before.length === 10
  const climb = elo.length ? Math.max(0, ...elo.map((e, i) => e.v - Math.min(...elo.slice(0, i + 1).map(x => x.v)))) : 0
  const b = (icon, name, desc, value, goal) => ({ icon, name, desc, value: Math.min(goal, Math.max(0, Math.floor(value * 10) / 10)), goal, done: value >= goal })
  return [
    b('flame', 'Embalado', '3 vitórias seguidas', streak, 3), b('flame', 'Imparável', '6 vitórias seguidas', streak, 6),
    b('swords', 'Matador', '15 abates numa partida', top(m => m.k), 15), b('heart-handshake', 'Parceiro', '20 assistências numa partida', top(m => m.a), 20),
    b('coins', 'Fazendeiro', '8 de farm por minuto', top(m => (m.min >= 15 ? m.csMin : 0)), 8), b('eye', 'Vigia', '50 de visão numa partida', top(m => m.vision), 50),
    b('shield', 'Intocável', 'Vencer sem morrer', l.some(m => m.win && m.d === 0) ? 1 : 0, 1), b('zap', 'Demolidor', '40 mil de dano numa partida', top(m => m.dmg), 40000),
    b('star', 'Especialista', '20 partidas com o mesmo campeão', Math.max(0, ...count.values()), 20), b('users', 'Versátil', '10 campeões diferentes', count.size, 10),
    b('trending-up', 'Escalada', 'Subir 100 PdL', climb, 100), b('target', 'Melhorando', 'Morrer menos nas últimas 10 do que nas 10 anteriores', better && mean(fresh, m => m.d) < mean(before, m => m.d) ? 1 : 0, 1),
    b('trophy', 'Veterano', '100 partidas guardadas', l.length, 100)
  ].sort((x, y) => y.done - x.done || y.value / y.goal - x.value / x.goal)
}

const MANUAL = ['skills', 'combo']
function trail(id, matches, manual, csGoal) {
  const l = matches.filter(m => !m.remake && m.championId === id), n = l.length, step = (key, title, note, done) => ({ key, title, note, done: !!done, manual: MANUAL.includes(key) })
  return [
    step('skills', 'Ler as habilidades', 'Na aba Habilidades, aqui em cima.', manual.skills), step('combo', 'Praticar o combo', 'Dez minutos no modo treino do LoL.', manual.combo),
    step('first', 'Jogar a primeira partida', `${Math.min(n, 1)} de 1`, n >= 1), step('win', 'Conseguir a primeira vitória', 'Conta em qualquer fila.', l.some(m => m.win)),
    step('alive', 'Morrer 5 vezes ou menos', 'Numa partida só.', l.some(m => m.d <= 5)), step('farm', `Chegar a ${csGoal} de farm por minuto`, 'Suporte pode pular este.', l.some(m => m.csMin >= csGoal)),
    step('five', 'Jogar 5 partidas', `${Math.min(n, 5)} de 5`, n >= 5), step('ten', 'Jogar 10 e vencer metade', `${Math.min(n, 10)} de 10`, n >= 10 && l.filter(m => m.win).length / n >= 0.5)
  ]
}

// Cor dominante de uma imagem em BGRA. Devolve o matiz de 0 a 359, ou null se for cinza.
function hue(px) {
  const bins = new Array(36).fill(0)
  for (let i = 0; i + 3 < px.length; i += 16) {
    const b = px[i] / 255, g = px[i + 1] / 255, r = px[i + 2] / 255, hi = Math.max(r, g, b), d = hi - Math.min(r, g, b)
    if (hi < 0.25 || d / hi < 0.35) continue
    const h = hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4
    // Tons de pele dominam quase todo retrato, por isso pesam menos.
    bins[Math.floor(h * 6) % 36] += (d / hi) * hi * (h < 0.75 ? 0.35 : 1)
  }
  const score = i => bins[i] + (bins[(i + 1) % 36] + bins[(i + 35) % 36]) / 2, best = bins.reduce((a, _, i) => (score(i) > score(a) ? i : a), 0)
  return score(best) > 0 ? best * 10 + 5 : null
}
// Pontos que se repetem nas últimas 10 partidas de Summoner's Rift.
const sight = m => m.min * (m.support || m.pos === 'support' ? 1.5 : m.pos === 'jungle' ? 1 : 0.7)
function patterns(matches, goal) {
  const l = matches.filter(m => m.rift && !m.remake).slice(0, 10)
  if (l.length < 5) return { games: l.length, list: [] }
  const lane = l.filter(m => !m.support && m.pos !== 'support'), n = (a, f) => a.filter(f).length
  return { games: l.length, list: [
    ['Muitas mortes', n(l, m => m.d >= 7), l.length, '7 mortes ou mais.', 'Antes de passar do rio, confira quantos inimigos aparecem no mapa.'],
    ['Farm abaixo da meta', n(lane, m => m.csMin < goal - 0.5), lane.length, `Menos de ${String(goal).replace('.', ',')} por minuto.`, 'Depois de cada luta, passe por uma onda antes de seguir.'],
    ['Pouca visão', n(l, m => m.vision < sight(m)), l.length, 'Abaixo do esperado para a sua rota.', 'Compre uma sentinela de controle a cada volta à base.'],
    ['Longe das lutas', n(l, m => m.min >= 20 && m.k + m.a < m.min / 4), l.length, 'Poucos abates e assistências.', 'Quando o time for a um objetivo, chegue junto.']
  ].filter(x => x[2] >= 5 && x[1] / x[2] >= 0.4).sort((a, b) => b[1] / b[2] - a[1] / a[2]).map(([title, times, of, note, tip]) => ({ title, times, of, note, tip })) }
}
// Uma meta pequena tirada da última partida, e se a anterior foi cumprida.
function goalFrom(m, goal) {
  const c = v => v.toFixed(1).replace('.', ',')
  if (m.d >= 7) return { key: 'd', goal: m.d - 2, text: `Morrer no máximo ${m.d - 2} vezes` }
  if (!m.support && m.pos !== 'support' && m.csMin < goal - 0.5) { const g = Math.round(Math.min(goal, m.csMin + 0.5) * 10) / 10; return { key: 'cs', goal: g, text: `Fazer ${c(g)} de farm por minuto` } }
  if (m.vision < sight(m)) { const g = Math.round(sight(m) / m.min * 10) / 10; return { key: 'v', goal: g, text: `Chegar a ${c(g)} de visão por minuto` } }
  return { key: 'd', goal: Math.max(3, m.d), text: `Morrer no máximo ${Math.max(3, m.d)} vezes` }
}
const met = (g, m) => (g.key === 'd' ? m.d <= g.goal : g.key === 'cs' ? m.csMin >= g.goal : m.vision / m.min >= g.goal)
function challenge(matches, goal) {
  const l = matches.filter(m => m.rift && !m.remake)
  if (!l.length) return null
  const old = l[1] && goalFrom(l[1], goal)
  return { ...goalFrom(l[0], goal), last: old ? { text: old.text, done: met(old, l[0]) } : null }
}
// O que você cumpriu na partida.
function followed(m, report, goal) {
  const c = v => v.toFixed(1).replace('.', ','), g = (report && report.goal) || goal, out = []
  if (m.position !== 'support') out.push({ label: 'Meta de farm', ok: m.cs / m.min >= g, note: `${c(m.cs / m.min)} por minuto, meta ${c(g)}` })
  if (report && Number.isInteger(report.cs10)) out.push({ label: 'Desafio dos 10 minutos', ok: report.cs10 >= report.need10, note: `${report.cs10} de ${report.need10} tropas` })
  if (Number.isFinite(m.vision)) { const need = Math.floor(sight({ min: m.min, pos: m.position })); out.push({ label: 'Visão', ok: m.vision >= need, note: `${m.vision} de ${need}` }) }
  out.push({ label: 'Até 5 mortes', ok: m.d <= 5, note: `${m.d} ${m.d === 1 ? 'morte' : 'mortes'}` })
  return out
}

module.exports = { patterns, challenge, followed, reminder, foes, nemesis, badges, trail, hue, MANUAL }
