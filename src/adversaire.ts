import { Chess, type Move, type Square } from 'chess.js'
import { exchange, VALUE } from './facts'
import { level, options, type Level, type Line, type Score } from './levels'
import { act, cast, hand, mayCast, moves, turnOf, ways, type Action, type Power, type State } from './pouvoirs'
import { answer } from './rival'
import { act as blow, EVERY, type Storm } from './tempete'

/** L'adversaire du jeu des pouvoirs. Après un pouvoir, l'échiquier reste une vraie position : Stockfish sait donc la juger. */
export type Ask = (fen: string, go: string, options: string[]) => Promise<Line[]>
const FULL = ['setoption name UCI_LimitStrength value false'], many = (n: number) => [...FULL, `setoption name MultiPV value ${n}`]
/** Du point de vue du joueur au trait, en centièmes de pion, plafonné : un gain déjà acquis ne compte plus. */
const cp = (s?: Score) => (!s ? 0 : 'mate' in s ? Math.sign(s.mate) * 2500 : Math.max(-2000, Math.min(2000, s.cp)))
const shuffle = <T,>(l: T[], r: () => number) => l.map((x) => [r(), x] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1])
const lan = (m: Move) => m.from + m.to + (m.promotion ?? '')

/** Les pièces qu'il vaut la peine de geler ou de protéger pour que ce coup passe. */
function covers(s: State, k: 'freeze' | 'shield', m: Move): Square[] {
  const g = new Chess(m.after), foe = g.turn()
  return (k === 'shield' ? [m.from] : g.attackers(m.to, foe).filter((q) => !!cast(s, 'freeze', [q]))).filter(() => exchange(g, m.to) > 0)
}
/** Le meilleur usage d'un pouvoir, et ce qu'il rapporte par rapport au meilleur coup normal. */
export async function best(s: State, ask: Ask, r = Math.random): Promise<{ gain: number; a: Action & { t: 'power' } } | undefined> {
  const by = turnOf(s), own = moves(s), lines = await ask(s.fen, `depth 8 searchmoves ${own.map(lan).join(' ')}`, many(6)), now = cp(lines[0]?.score), found: { gain: number; a: Action & { t: 'power' } }[] = []
  if (Math.abs(now) >= 2000) return
  for (const k of hand(s, by)) {
    if (k === 'freeze' || k === 'shield') {
      const seen = new Map<string, { at: Square; m: Move }>()
      for (const m of own) for (const at of covers(s, k, m)) if (m.captured || lines.some((l) => l.move === lan(m))) seen.set(at + lan(m), { at, m })
      const list = [...seen.values()].sort((a, b) => (b.m.captured ? VALUE[b.m.captured] : 0) - (a.m.captured ? VALUE[a.m.captured] : 0)).slice(0, 5)
      for (const { at, m } of list) {
        if (!cast(s, k, [at])) continue
        const t = act(act(s, by, { t: 'power', k, at: [at] }), by, { t: 'move', from: m.from, to: m.to, promotion: m.promotion }), left = moves(t)
        if (!left.length) continue
        const l = await ask(t.fen, `depth 8 searchmoves ${left.map(lan).join(' ')}`, many(1)); found.push({ gain: -cp(l[0]?.score) - now, a: { t: 'power', k, at: [at] } })
      }
      continue
    }
    const sign = ['recall', 'push', 'lure', 'morph'].includes(k) ? 1 : -1, all = shuffle(ways(s, k), r).slice(0, 36).map((at) => ({ at, fen: cast(s, k, at)?.fen })), quick: { at: Square[]; fen: string; v: number }[] = []
    for (const { at, fen } of all) if (fen) quick.push({ at, fen, v: sign * cp((await ask(fen, 'depth 3', many(1)))[0]?.score) })
    for (const x of quick.sort((a, b) => b.v - a.v).slice(0, 3)) found.push({ gain: sign * cp((await ask(x.fen, 'depth 8', many(1)))[0]?.score) - now, a: { t: 'power', k, at: x.at } })
  }
  return found.sort((a, b) => b.gain - a.gain)[0]
}
/** Il garde un pouvoir pour une vraie occasion, puis devient moins exigeant au fil de la partie. Plus il est faible, plus il se trompe. */
export async function decide(s: State, elo: number, ask: Ask, r = Math.random): Promise<Action> {
  const by = turnOf(s), l: Level = level(elo)
  if (mayCast(s, by) && hand(s, by).length) {
    const b = await best(s, ask, r), blur = Math.max(0, 1800 - elo) / 8, need = Math.max(50, 220 - s.n[by] * 6)
    if (b && b.gain + (r() - .5) * 2 * blur > need) return b.a
  }
  return plain(s.fen, moves(s), s.log.at(-1)?.to, l, ask, r)
}
/** Un coup normal, à son niveau. */
async function plain(fen: string, own: Move[], to: Square | undefined, l: Level, ask: Ask, r: () => number): Promise<{ t: 'move'; from: Square; to: Square; promotion?: string }> {
  const lines = await ask(fen, `${l.go} searchmoves ${own.map(lan).join(' ')}`, options(l))
  // Le dernier coup, réduit à ce que son instinct regarde : où l'on vient de prendre, et la position.
  const last = { after: new Chess(fen).fen(), to } as Move, pick = answer(l, lines[0]?.move ?? lan(own[0]), lines, [last], 'none', r), m = own.find((x) => lan(x) === pick) ?? own[0]
  return { t: 'move', from: m.from, to: m.to, promotion: m.promotion }
}
/** Son choix entre trois pouvoirs : au hasard, pour que les parties changent. */
export const choice = (o: Power[], r = Math.random) => o[Math.floor(r() * o.length)]

/** L'adversaire de la Tempête. Quand elle va tomber, il juge l'échiquier tel qu'il sera après elle. Plus il est faible, plus il l'oublie. */
export async function weather(s: Storm, elo: number, ask: Ask, r = Math.random) {
  const l = level(elo), by = s.fen.split(' ')[1] as 'w' | 'b', own = new Chess(s.fen).moves({ verbose: true }), left = EVERY - (s.n % EVERY), go = (m: Move) => ({ t: 'move' as const, from: m.from, to: m.to, promotion: m.promotion })
  if (left > 2 || own.length < 2 || r() > .35 + elo / 2400) return plain(s.fen, own, s.log.at(-1)?.to, l, ask, r)
  const lines = await ask(s.fen, 'depth 7', many(left === 1 ? 24 : 10)), blur = Math.max(0, 1800 - elo) / 6, scored: { m: Move; v: number }[] = []
  for (const line of lines) {
    const m = own.find((x) => lan(x) === line.move); if (!m) continue
    let t = blow(s, by, go(m)), sign = -1
    if (!t.over && left === 2) { const his = (await ask(t.fen, 'depth 5', many(1)))[0]?.move; if (his) { t = blow(t, by === 'w' ? 'b' : 'w', { t: 'move', from: his.slice(0, 2) as Square, to: his.slice(2, 4) as Square, promotion: his[4] }); sign = 1 } }
    const v = t.over ? (t.over.winner === by ? 3000 : t.over.winner ? -3000 : 0) : sign * cp((await ask(t.fen, 'depth 6', many(1)))[0]?.score)
    scored.push({ m, v: v + (r() - .5) * 2 * blur })
  }
  const b = scored.sort((a, b) => b.v - a.v)[0]
  return go(b?.m ?? own[0])
}
