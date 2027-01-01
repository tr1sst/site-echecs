import { Chess, type Square } from 'chess.js'
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { act, calm, coming, EVERY, forecast, STORMS, strike, type Weather } from './tempete'

const mid = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 6 5', none = { w: [], b: [] }
const after = (k: Weather, at: string[] = [], fen = mid, lost: Parameters<typeof strike>[2] = none) => { const x = strike(fen, { k, at: at as Square[] }, lost), g = new Chess(x.fen); return { ...x, get: (q: string) => { const p = g.get(q as Square); return p && p.color + p.type } } }
test('chaque tempête fait ce qu’elle dit', () => {
  let x = after('bolt', ['c4', 'c5']); expect([x.get('c4'), x.get('c5'), x.took.length]).toEqual([undefined, undefined, 2])
  x = after('tide'); expect([x.get('a3'), x.get('a6'), x.get('e4'), x.get('e5')]).toEqual(['wp', 'bp', 'wp', 'bp'])
  x = after('ebb'); expect([x.get('e3'), x.get('e6'), x.get('a2')]).toEqual(['wp', 'bp', 'wp'])
  x = after('morph'); expect([x.get('c3'), x.get('c4')]).toEqual(['wb', 'wn'])
  x = after('spin', ['d4', 'd5', 'e5', 'e4']); expect([x.get('e4'), x.get('d4'), x.get('e5')]).toEqual(['bp', 'wp', undefined])
  x = after('west'); expect([x.get('d3'), x.get('g3'), x.get('f4'), x.get('d4')]).toEqual(['wn', 'wn', 'wp', 'wb'])
  x = after('crown'); expect([x.get('e4'), x.get('e5')]).toEqual(['wn', 'bn'])
  x = after('thrones'); expect([x.get('d1'), x.get('e1'), x.get('e8'), x.fen.split(' ')[2]]).toEqual(['wk', 'wq', 'bq', '-'])
  x = after('home'); expect([x.get('f1'), x.get('b1'), x.get('f8'), x.get('c4')]).toEqual(['wb', 'wn', 'bb', undefined])
  x = after('help', ['a2', 'a7'], mid.replace('PPPP1PPP', '1PPP1PPP'), { w: ['p'], b: [] }); expect([x.get('a2'), x.back]).toEqual(['wp', ['w']])
})
test('toutes les tempêtes passent, et la même partie les annonce dans le même ordre', () => {
  const l = Array.from({ length: 12 }, (_, i) => forecast(9, i).k); expect(new Set(l).size).toBe(Object.keys(STORMS).length); expect(l.filter((k) => k === 'bolt').length).toBe(2); expect(forecast(9, 3)).toEqual(forecast(9, 3))
})
test('jamais d’échec ni de position cassée : 60 parties au hasard', () => {
  let r = 11, hit = 0, full = 0; const rnd = (n: number) => (r = (r * 48271) % 2147483647) % n
  for (let i = 0; i < 60; i++) {
    let s = calm(i * 977)
    for (let p = 0; p < 110 && !s.over; p++) {
      const g = new Chess(s.fen), l = g.moves({ verbose: true }), m = l[rnd(l.length)], next = coming(s), t = act(s, g.turn(), { t: 'move', from: m.from, to: m.to, promotion: m.promotion })
      expect(next.left).toBe(EVERY - (p % EVERY))
      if (t.log.at(-1)?.storm) { hit++; if (t.fen !== m.after) full++; if (!new Chess(m.after).isCheck()) expect(new Chess(t.fen).isCheck()).toBe(false); expect(t.fen.split(' ')[1]).toBe(m.after.split(' ')[1]) }
      const c = new Chess(t.fen); expect(c.fen()).toBe(t.fen); const foe = c.turn() === 'w' ? 'b' : 'w'; expect(c.isAttacked(c.findPiece({ type: 'k', color: foe })[0]!, c.turn())).toBe(false); s = t
    }
  }
  console.log('tempêtes', hit, 'avec effet', full); expect(full / hit).toBeGreaterThan(.6)
}, 30_000)
test('le serveur a exactement les mêmes règles que le site', () => {
  expect(readFileSync('supabase/functions/partie/tempete.ts', 'utf8').replace('npm:chess.js@1.4.0', 'chess.js')).toBe(readFileSync('src/tempete.ts', 'utf8'))
})
