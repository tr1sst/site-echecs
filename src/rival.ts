import { Chess, type Move } from 'chess.js'
import { exchange, VALUE } from './facts'
import { choose, type Level, type Line } from './levels'

/** Une façon de jouer. */
export type Taste = 'attack' | 'solid' | 'trade' | 'pawns' | 'none'
const FILES = 'abcdefgh'

/** Attrait « humain » d'un coup, avant tout calcul : on reprend, on prend ce qui est offert, on ne promène pas son roi. */
export function natural(m: Move, g: Chess, past: Move[], taste: Taste, blind: boolean) {
  const last = past.at(-1), own = past.at(-2), early = g.moveNumber() <= 12, king = m.piece === 'k', castle = /^O/.test(m.san)
  const after = new Chess(m.after), taken = m.captured ? VALUE[m.captured] : 0
  const net = taken - (king || !after.attackers(m.to, after.turn()).length ? 0 : exchange(after, m.to))
  let w = 0
  if (m.captured && net >= 0) w += (1 + Math.min(net, 9) * 0.35) * (blind ? 0.4 : 1) + (last?.captured && last.to === m.to ? 1.5 : 0)
  // Distrait, il ne remarque pas que sa case d'arrivée est attaquée.
  if (net < 0 && !(blind && !m.captured)) w -= Math.min(-net, 9) * 0.5
  if (g.isCheck()) {
    // En échec : prendre la pièce qui attaque, si c'est sans danger, passe avant fuir.
    if (last?.to === m.to && net >= 0) w += 4
    else if (king) w -= 0.5
  } else if (castle) w += 1.5
  else if (king && !m.captured && g.board().flat().filter((p) => p && p.type !== 'p' && p.type !== 'k').length > 6) w -= 3
  if (m.promotion) w += m.promotion === 'q' ? 3 : -5
  if (own && own.to === m.from && own.from === m.to && !m.captured) w -= 1.5
  if (early && !m.captured) {
    const home = m.color === 'w' ? '1' : '8', edge = 'ah'.includes(m.to[0])
    if ((m.piece === 'n' || m.piece === 'b') && m.from[1] === home && m.to[1] !== home) w += edge ? -0.3 : 0.7
    if (m.piece === 'r' || (m.piece === 'p' && (edge || m.to[0] === 'f'))) w -= 0.9
    if (m.piece === 'p' && 'de'.includes(m.to[0])) w += 0.5
  }
  const forward = (+m.to[1] - +m.from[1]) * (m.color === 'w' ? 1 : -1)
  if (taste === 'attack') {
    const k = g.findPiece({ type: 'k', color: m.color === 'w' ? 'b' : 'w' })[0]
    if (/\+/.test(m.san) && net >= 0) w += 0.9
    if (!king && k && Math.abs(FILES.indexOf(k[0]) - FILES.indexOf(m.to[0])) < 3 && Math.abs(+k[1] - +m.to[1]) < 4) w += 0.6
  } else if (taste === 'solid') w += castle ? 1 : forward < 0 || +m.to[1] * (m.color === 'w' ? 1 : -1) + (m.color === 'w' ? 0 : 9) > 4 ? -0.4 : 0.2
  else if (taste === 'trade' && m.captured && net >= 0) w += 1
  else if (taste === 'pawns' && m.piece === 'p') w += 0.7
  return w
}
/** Le coup d'un petit niveau : il calcule un peu, suit son instinct, et parfois oublie de vérifier. */
export function answer(l: Level, best: string, lines: Line[], past: Move[], taste: Taste = 'none', random = Math.random) {
  if (!l.fuzz) return best
  const blind = random() < (l.slip ?? 0), g = new Chess(past.at(-1)?.after)
  const feel = new Map(g.moves({ verbose: true }).map((m) => [m.lan, natural(m, g, past, taste, blind) * (1 - (l.numb ?? 0))]))
  return choose(blind ? { ...l, fuzz: 9 } : l, best, lines, random, feel)
}
