import { beforeEach, expect, test, vi } from 'vitest'
import { left, may, period, quotas, spend } from './limites'
import { save } from './settings'
beforeEach(() => { const m = new Map<string, string>(); vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }) })
test('éteintes : rien ne compte', () => { for (let i = 0; i < 9; i++) spend('probleme', 'p' + i, false); expect(left('probleme', false)).toBe(Infinity); expect(left('probleme', true)).toBe(5) })
test('allumées : cinq problèmes, puis plus rien, sauf ceux déjà ouverts', () => {
  for (let i = 0; i < 5; i++) { expect(may('probleme', 'p' + i, true)).toBe(true); spend('probleme', 'p' + i, true); spend('probleme', 'p' + i, true); expect(left('probleme', true)).toBe(4 - i) }
  expect(may('probleme', 'neuf', true)).toBe(false); expect(may('probleme', 'p2', true)).toBe(true); expect(left('explication', true)).toBe(3)
  save('plus', Date.now() + 1e6); expect(may('probleme', 'neuf', true)).toBe(true)
})
test('hier est oublié, et la semaine commence lundi', () => {
  save('quota', { probleme: { at: period('probleme') - 1, ids: ['a', 'b', 'c', 'd', 'e'] } }); expect(left('probleme', true)).toBe(5)
  const monday = Date.UTC(2027, 0, 4) / 864e5; expect(period('double', monday)).toBe(period('double', monday + 6)); expect(period('double', monday - 1)).toBe(period('double', monday) - 1)
})
test('deux appareils s’additionnent', () => { expect(quotas({ enquete: { at: 5, ids: ['x'] }, double: { at: 2, ids: ['n'] } }, { enquete: { at: 5, ids: ['y'] }, double: { at: 1, ids: ['o'] } })).toEqual({ enquete: { at: 5, ids: ['y', 'x'] }, double: { at: 2, ids: ['n'] } }) })
