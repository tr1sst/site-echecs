import { Chess, type Move } from 'chess.js'
import { beforeEach, expect, test } from 'vitest'
import type { Line } from './levels'
import { together } from './merge'
import { aims, fates, offers, pickSnare, ready, scores, settle, snares, type Snare } from './pieges'

const mem = new Map<string, string>()
beforeEach(() => { mem.clear(); Object.assign(globalThis, { localStorage: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => mem.set(k, v) } }) })
const L = (pv: string[], cp: number): Line => ({ move: pv[0], pv, score: { cp }, depth: 8 })
const T = (n: number, bad = ['a2a3']) => ({ n, cause: 'fork' as const, bad })

test('il vise ma faute la plus fréquente, puis la suivante quand elle est corrigée', () => {
  const t = { flaws: [['missedTake', 9], ['fork', 5], ['unsafe', 4], ['pin', 1]] as never }
  expect(aims(t, false, {}, 100)).toEqual(['fork', 'unsafe', 'pin']); expect(aims(t, true, {}, 100)).toEqual(['fork', 'pin'])
  expect(aims(t, true, { fork: { n: 3, ok: 3, run: 3, done: 90 } }, 100)).toEqual(['pin']); expect(aims(t, true, { fork: { n: 3, ok: 3, run: 3, done: 70 } }, 100)).toEqual(['fork', 'pin'])
})
test('trois parties sans tomber : corrigé ; une rechute remet à zéro', () => {
  settle('fork', [false], 1); settle('fork', [false, false], 2); expect(settle('fork', [true, false], 3)).toEqual({ n: 5, ok: 4, run: 0 })
  settle('fork', [false], 4); settle('fork', [false], 5); expect(settle('fork', [false], 6)?.done).toBe(6)
  expect(settle('fork', [true], 30)?.done).toBeUndefined(); expect(scores().fork?.run).toBe(0); expect(settle('pin', [], 1)).toBeUndefined()
})
test('pas dans l’ouverture, pas deux pièges collés, quatre au plus', () => {
  expect([ready([], 6), ready([], 9), ready([T(10)], 13), ready([T(10)], 16), ready([T(8), T(16), T(24), T(32)], 60)]).toEqual([false, true, false, true, false])
})
test('il ne se sacrifie pas pour tendre un piège', () => {
  expect(offers([L(['a', 'b'], 30), L(['c', 'd'], 0), L(['e', 'f'], -400)]).sort()).toEqual(['a', 'c'])
})
test('une réponse tentante qui laisse une pièce en prise est reconnue, une gaffe énorme ne compte pas', () => {
  // La tour noire vient d'attaquer le cavalier a3 : tout coup qui l'oublie le perd.
  const at = (fen: string, san: string, bad: (x: Move) => string | undefined) => {
    const m = new Chess(fen).move(san) as Move, all = new Chess(m.after).moves({ verbose: true }) as Move[]
    return [m, all.map((x) => { const r = bad(x); return L(r ? [x.lan, r] : [x.lan, 'd8c8'], r ? -100 : 250) }).sort((a, b) => (b.score as { cp: number }).cp - (a.score as { cp: number }).cp)] as const
  }
  const [m, lines] = at('1r1k4/8/8/8/8/N7/5PPP/4K2R b - - 0 1', 'Ra8', (x) => (x.piece === 'n' ? undefined : 'a8a3')), k = snares(m, lines, [])
  expect(k.map((x) => x.cause)).toEqual(['hanging']); expect(k[0].bad.length).toBeGreaterThan(3); expect(k[0].bad.every((x) => !x.startsWith('a3'))).toBe(true)
  expect(snares(m, lines.map((x) => ({ ...x, score: { cp: 900 } })), [])).toEqual([])
  const [q, gross] = at('3k4/8/8/3p4/8/8/4Q3/4K3 b - - 0 1', 'Kc8', (x) => (x.lan === 'e2e4' ? 'd5e4' : undefined)); expect(snares(q, gross, [])).toEqual([])
})
test('sa cible d’abord ; une autre faute seulement après une longue attente', () => {
  const s = (cause: Snare['cause'], lure: number): Snare => ({ move: 'x', cause, bad: [], lure })
  expect(pickSnare([s('hanging', .5), s('fork', .1)], ['fork', 'hanging'], [], 20)?.cause).toBe('fork')
  expect(pickSnare([s('hanging', .5)], ['fork', 'hanging'], [T(14)], 20)).toBeUndefined(); expect(pickSnare([s('hanging', .5)], ['fork', 'hanging'], [], 20)?.cause).toBe('hanging')
})
test('évité ou non ; un piège resté sans réponse ne compte pas', () => {
  const g = new Chess(); for (const x of ['e4', 'e5', 'a3']) g.move(x)
  const moves = g.history({ verbose: true }) as Move[]
  expect(fates([T(0), T(2), T(8)], moves, () => true).map((x) => x.fell)).toEqual([false, true]); expect(fates([T(2)], moves, () => false)[0].fell).toBe(false)
})
test('les progrès suivent d’un appareil à l’autre', () => {
  expect(together('pieges', { fork: { n: 2, ok: 1, run: 1 } }, { fork: { n: 5, ok: 4, run: 2 }, pin: { n: 1, ok: 1, run: 1 } })).toEqual({ fork: { n: 5, ok: 4, run: 2 }, pin: { n: 1, ok: 1, run: 1 } })
})
