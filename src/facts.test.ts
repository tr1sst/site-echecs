import { Chess, type Move } from 'chess.js'
import { expect, it } from 'vitest'
import { clue, material, opens, reason, safer } from './facts'
import type { Line } from './levels'

const take = (color: 'w' | 'b', captured: string) => ({ color, captured }) as Move
it('un fou contre un cavalier s’annulent : il ne reste que le pion', () => {
  expect(material([take('b', 'p'), take('b', 'b'), take('w', 'n')], 'w')).toEqual({ net: -1, won: '', lost: 'un pion' })
  expect(material([take('b', 'p'), take('b', 'b'), take('w', 'b')], 'w')).toEqual({ net: -1, won: '', lost: 'un pion' })
})
it('à force presque égale, le conseil garde le roi à l’abri', () => {
  const fen = 'rnbq1rk1/pp2ppb1/3p3p/2p3pn/2PP4/2N1PNB1/PP2BPPP/R2QK2R b KQ - 0 9', l = (move: string, cp: number) => ({ move, score: { cp }, pv: [move], depth: 16 }) as Line, go = (m: string, f = fen) => new Chess(f).move(m)
  expect(safer([l('f7f5', 12), l('c8f5', 5)], fen)?.move).toBe('c8f5')
  expect(safer([l('f7f5', 90), l('c8f5', 5)], fen)?.move).toBe('f7f5')
  expect(safer([l('c8f5', 12), l('f7f5', 5)], fen)?.move).toBe('c8f5')
  expect(reason(go('f7f5'), undefined, 'b')).toMatch(/ouvre un peu ton roi/); expect(clue(go('c8f5'), 2)).toMatch(/fou/)
  expect(opens(go('e7e5'))).toBe(false); expect(opens(go('e2e4', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'))).toBe(false)
  expect(opens(go('g2g4', '6k1/5ppp/8/8/8/8/5PPP/6K1 w - - 0 1'))).toBe(false) // sans dames, rien à craindre
})
