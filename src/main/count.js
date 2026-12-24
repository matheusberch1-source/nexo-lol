// O LoL só atualiza o farm de 10 em 10. Entre uma dezena e outra, o Nexo conta cada tropa pelo ouro que entra
// e acerta com o número oficial quando a dezena vira.
const PASSIVE = 2.04 // ouro por segundo
const JUMP = 11 // abaixo disso é só o ouro que cai sozinho

// Quantas tropas explicam este ganho de ouro. Corpo a corpo 20 ou 21, à distância 14, canhão 50 e um pouco mais com o tempo.
function minions(gain, dt, time, jungle) {
  if (!(gain >= JUMP)) return 0
  if (jungle && gain >= 60) return 4 // um acampamento vale 4
  const cannon = 50 + Math.floor(time / 90), slack = PASSIVE * Math.min(dt, 5) + 1.7
  for (let n = 1; n <= 7; n++) {
    for (let c = 0; c <= Math.min(n, 2); c++) for (let m = 0; m <= n - c; m++) for (const v of [20, 21]) {
      const left = gain - c * cannon - m * v - (n - c - m) * 14
      if (left >= -.6 && left <= slack) return n
    }
  }
  return gain <= 34 ? 1 : gain >= 45 && gain <= 100 ? 1 : gain <= 180 ? Math.round(gain / 19) : 0
}

class Counter {
  constructor() { this.base = null; this.extra = 0; this.gold = null; this.time = 0 }
  // Número oficial do LoL.
  official(cs) {
    if (this.base === null || cs < this.base) { this.base = cs; this.extra = 0 } else if (cs > this.base) { this.extra = Math.min(3, Math.max(0, this.extra - (cs - this.base))); this.base = cs }
    return this.value
  }
  // Ouro lido agora. Devolve quantas tropas entraram; other = o ganho veio de abate, torre ou objetivo.
  coins(gold, time, jungle, other) {
    const gain = this.gold === null || time <= this.time ? 0 : gold - this.gold, dt = time - this.time
    this.gold = gold; this.time = time
    const n = other || dt > 6 ? 0 : minions(gain, dt, time, jungle)
    this.extra += n
    return n
  }
  get value() { return this.base === null ? null : this.base + Math.min(9, this.extra) }
}

const OBJECTIVE = ['TurretKilled', 'InhibKilled', 'DragonKill', 'BaronKill', 'HeraldKill', 'HordeKill', 'AtakhanKill', 'FirstBrick', 'Ace', 'FirstBlood']
// Abate seu (ou com sua ajuda), torre ou objetivo nos últimos instantes também dá ouro, e não é tropa.
const otherGold = (events, names, time) => (events || []).some(e => Math.abs(time - e.EventTime) <= 1.5 && (OBJECTIVE.includes(e.EventName) || (e.EventName === 'ChampionKill' && [e.KillerName, ...(e.Assisters || [])].some(n => names.includes(n)))))
module.exports = { Counter, minions, otherGold, JUMP }
