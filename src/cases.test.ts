import { expect, test } from 'vitest'
import { paint, shown, zones } from './cases'

const at = (t: string, turn: 'w' | 'b' = 'w') => zones(t, turn).map((z) => [t.slice(z.at, z.end), z.squares.length, z.tone])
test('une case nommée est coloriée, toujours de la même couleur ; un coup ne l’est pas', () => {
  expect(at('Regarde h8, puis c6. Oui, h8 !')).toEqual([['h8', 1, 0], ['c6', 1, 1], ['h8', 1, 0]])
  expect(at('Fc4 puis Cxe5, ou exd5.')).toEqual([]); expect(at('Ton fou en c4 : il vise f7.').map((x) => x[0])).toEqual(['c4', 'f7'])
})
test('colonne, rangée, diagonale et carré', () => {
  expect(zones('Prends la colonne d.')[0].squares).toContain('d8'); expect(zones('la diagonale b1-h7')[0].squares).toEqual(['b1', 'c2', 'd3', 'e4', 'f5', 'g6', 'h7'])
  const r = (t: string, c: 'w' | 'b') => zones(t, c)[0].squares[0]
  expect([r('la dernière rangée', 'w'), r('la dernière rangée', 'b'), r('la septième rangée', 'w'), r('la septième rangée', 'b')]).toEqual(['a8', 'a1', 'a7', 'a2'])
  expect(zones('Trace un carré de a5 à d8.')[0].squares).toHaveLength(16)
})
test('une case seule reste visible dans sa colonne', () => {
  const p = paint(zones('La colonne c est libre : place ta tour en c1.')); expect([p.get('c1'), p.get('c5'), p.size]).toEqual([1, 0, 8])
})
test('ce qui est replié ne colorie rien', () => { expect(shown('Un. Deux. Regarde e3. Quatre. Joue b3.', 'w').map((z) => z.squares[0])).toEqual(['e3']) })
