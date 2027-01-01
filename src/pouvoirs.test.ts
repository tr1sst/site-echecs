import { Chess, type Color, type Square } from 'chess.js'
import { expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import { act, cast, deck, fresh, hand, mayCast, moves, offer, POWERS, turnOf, ways, type Power, type State } from './pouvoirs'

const at = (fen: string, k: Power, more: Partial<State> = {}): State => { const c = fen.split(' ')[1] as Color; return { ...fresh(1), fen, n: { w: 5, b: 5 }, picks: { w: [c === 'w' ? k : 'swap'], b: [c === 'b' ? k : 'swap'] }, ...more } }
const use = (s: State, k: Power, ...sq: string[]) => act(s, turnOf(s), { t: 'power', k, at: sq as Square[] })
const mid = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 6 5'
test('choix : les mêmes trois pour les deux, un de plus après 8 coups', () => {
  let s = fresh(42); expect(offer(s, 'w')).toEqual(offer(s, 'b')); expect(() => act(s, 'w', { t: 'move', from: 'e2', to: 'e4' })).toThrow('choisit')
  s = act(s, 'b', { t: 'pick', k: offer(s, 'b')![0] }); expect(() => act(s, 'b', { t: 'pick', k: deck(42)[4] })).toThrow('proposé'); expect(() => act(s, 'w', { t: 'pick', k: deck(42)[5] })).toThrow()
  s = act(s, 'w', { t: 'pick', k: offer(s, 'w')![1] }); expect(offer(s, 'w')).toBeUndefined(); expect(mayCast(s, 'w')).toBe(false)
  s.n.w = 8; expect(offer(s, 'w')).toEqual(deck(42).slice(3, 6)); expect(new Set(deck(7)).size).toBe(Object.keys(POWERS).length)
})
test('pas de pouvoir avant 3 coups, et une seule fois', () => {
  const s = at(mid, 'swap'); expect(() => use({ ...s, n: { w: 2, b: 2 } }, 'swap', 'c3', 'e1')).toThrow('3 coups')
  const t = use(s, 'swap', 'c1', 'c3'); expect(hand(t, 'w')).toEqual([]); expect(turnOf(t)).toBe('b'); expect(s.used.w).toEqual([])
})
test('chaque pouvoir fait ce qu’il dit', () => {
  const get = (s: State, q: string) => { const p = new Chess(s.fen, { skipValidation: true }).get(q as Square); return p && p.color + p.type }
  let s = use(at(mid, 'swap'), 'swap', 'a1', 'f3'); expect([get(s, 'a1'), get(s, 'f3')]).toEqual(['wn', 'wr']); expect(s.fen.split(' ')[2]).toBe('Kkq')
  s = use(at(mid, 'warp'), 'warp', 'd1', 'h4'); expect(get(s, 'h4')).toBe('wq'); expect(cast(at(mid, 'warp'), 'warp', ['d1', 'd5'])).toBeUndefined()
  s = use(at(mid, 'double'), 'double', 'd2', 'd3', 'c1', 'g5'); expect([get(s, 'd3'), get(s, 'g5')]).toEqual(['wp', 'wb'])
  s = use(at(mid, 'ghost'), 'ghost', 'a1', 'a3'); expect(get(s, 'a3')).toBe('wr'); expect(cast(at(mid, 'ghost'), 'ghost', ['a1', 'a2'])).toBeUndefined()
  s = use(at(mid, 'hop'), 'hop', 'e4', 'd6'); expect(get(s, 'd6')).toBe('wp')
  s = use(at(mid, 'knight'), 'knight', 'a2'); expect(get(s, 'a2')).toBe('wn'); s = use(at(mid.replace('PPPP1PPP', 'PPPP2PP'), 'turn'), 'turn', 'e5'); expect(ways(at(mid, 'turn'), 'turn')).toEqual([]); expect(get(s, 'e5')).toBe('wp')
  s = use(at(mid, 'charge'), 'charge', 'h2', 'h5'); expect(get(s, 'h5')).toBe('wp'); expect(cast(at(mid, 'charge'), 'charge', ['c2', 'c3'])).toBeUndefined(); s = use(at(mid, 'recall'), 'recall', 'c6'); expect([get(s, 'b8'), get(s, 'c6')]).toEqual(['bn', undefined]); expect(turnOf(s)).toBe('w')
  s = use(at(mid.replace('2N2N2', '2N5'), 'back', { lost: { w: ['n'], b: [] } }), 'back', 'g1'); expect(get(s, 'g1')).toBe('wn'); expect(s.lost.w).toEqual([]); expect(ways(at(mid, 'back'), 'back')).toEqual([])
})
test('gel et bouclier tiennent un coup, puis cèdent', () => {
  let s = use(at(mid, 'freeze'), 'freeze', 'f6'); expect(turnOf(s)).toBe('w'); s = act(s, 'w', { t: 'move', from: 'd2', to: 'd3' }); expect(moves(s).some((m) => m.from === 'f6')).toBe(false)
  s = act(s, 'b', { t: 'move', from: 'd7', to: 'd6' }); expect(s.ice).toBeUndefined(); s = act(s, 'w', { t: 'move', from: 'a2', to: 'a3' }); expect(moves(s).some((m) => m.from === 'f6')).toBe(true)
  s = use(at(mid, 'shield'), 'shield', 'e4'); s = act(s, 'w', { t: 'move', from: 'a2', to: 'a3' }); expect(moves(s).some((m) => m.to === 'e4')).toBe(false); s = act(s, 'b', { t: 'move', from: 'd7', to: 'd6' }); expect(s.guard).toBeUndefined()
  // Le seul coup possible est une prise : le bouclier cède, il n'y a pas de faux mat.
  const one = { ...at('k7/1Q6/8/8/8/8/8/K7 b - - 0 1', 'swap'), guard: { sq: 'b7' as Square, by: 'w' as Color } }; expect(moves(one).map((m) => m.to)).toEqual(['b7'])
})
test('les six nouveaux pouvoirs', () => {
  const get = (s: State, q: string) => { const p = new Chess(s.fen, { skipValidation: true }).get(q as Square); return p && p.color + p.type }
  let s = use(at(mid, 'mirror'), 'mirror', 'c4'); expect([get(s, 'f4'), turnOf(s)]).toEqual(['wb', 'b'])
  expect(cast(at(mid, 'push'), 'push', ['c5'])).toBeUndefined(); s = use(at(mid, 'push'), 'push', 'e5'); expect([get(s, 'e6'), turnOf(s)]).toEqual(['bp', 'w'])
  s = use(at(mid.replace('PPPP1PPP', '1PPP1PPP'), 'morph'), 'morph', 'c3'); expect([get(s, 'c3'), turnOf(s)]).toEqual(['wb', 'w'])
  s = use(at(mid, 'lure'), 'lure', 'd7'); expect([get(s, 'd6'), turnOf(s)]).toEqual(['bp', 'w'])
  s = use(at(mid, 'stride'), 'stride', 'g1'); expect([get(s, 'g1'), s.fen.split(' ')[2]]).toEqual(['wk', 'kq']); expect(cast(at(mid, 'stride'), 'stride', ['h3'])).toBeUndefined()
  const short = mid.replace('PPPP1PPP', '1PPP1PPP'); expect(ways(at(short, 'pawn'), 'pawn')).toEqual([]); s = use(at(short, 'pawn', { lost: { w: ['p'], b: [] } }), 'pawn', 'a2'); expect([get(s, 'a2'), s.lost.w]).toEqual(['wp', []])
})
test('gel et bouclier : ni roque, ni double pas, ni prise en passant pour passer à côté', () => {
  const ice = (sq: string, k: Power) => at(mid, k, { ice: { sq: sq as Square, by: 'b' } })
  expect(moves(ice('h1', 'swap')).some((m) => m.san === 'O-O')).toBe(false); expect(moves(at(mid, 'swap')).some((m) => m.san === 'O-O')).toBe(true)
  expect(cast(ice('a2', 'double'), 'double', ['d2', 'd3', 'a2', 'a3'])).toBeUndefined(); expect(ways(ice('a2', 'double'), 'double').some((w) => w.includes('a2'))).toBe(false)
  const ep = at('4k3/8/8/8/3pP3/8/8/4K3 b - e3 0 1', 'swap', { guard: { sq: 'e4', by: 'w' } }); expect(moves(ep).some((m) => m.flags.includes('e'))).toBe(false)
  let s = use(at(mid, 'shield'), 'shield', 'h1'); s = act(s, 'w', { t: 'move', from: 'e1', to: 'g1' }); expect(s.guard?.sq).toBe('f1')
  s = use(at(mid, 'recall', { guard: { sq: 'c6', by: 'b' } }), 'recall', 'c6'); expect(s.guard?.sq).toBe('b8')
})
test('jamais d’échec, de dame prise ni de position cassée : 24 parties au hasard', () => {
  let r = 5; const rnd = (n: number) => (r = (r * 48271) % 2147483647) % n, used = new Set<Power>()
  for (let i = 0; i < 24; i++) {
    let s = fresh(i)
    for (let p = 0; p < 70 && !s.over; p++) {
      for (const c of ['w', 'b'] as const) { const o = offer(s, c); if (o) s = act(s, c, { t: 'pick', k: o[rnd(3)] }) }
      const c = turnOf(s), h = mayCast(s, c) ? hand(s, c) : [], k = h[rnd(3)], w = k ? ways(s, k) : [], q = (x: State) => (x.fen.split(' ')[0].match(/[qr]/gi) ?? []).length
      if (w.length && !s.log.at(-1)?.k) { const t = act(s, c, { t: 'power', k, at: w[rnd(w.length)] }); used.add(k); expect(q(t)).toBe(q(s)); expect(new Chess(t.fen, { skipValidation: true }).isCheck() && turnOf(t) !== c).toBe(false); expect(new Chess(t.fen).fen()).toBe(t.fen); s = t; if (turnOf(s) !== c) continue }
      const l = moves(s), m = l[rnd(l.length)]; s = act(s, turnOf(s), { t: 'move', from: m.from, to: m.to, promotion: m.promotion })
    }
  }
  expect(used.size).toBe(Object.keys(POWERS).length)
}, 30_000)
test('le serveur a exactement les mêmes règles que le site', () => {
  expect(readFileSync('supabase/functions/partie/pouvoirs.ts', 'utf8').replace('npm:chess.js@1.4.0', 'chess.js')).toBe(readFileSync('src/pouvoirs.ts', 'utf8'))
})
