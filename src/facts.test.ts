import type { Move } from 'chess.js'
import { expect, it } from 'vitest'
import { material } from './facts'

const take = (color: 'w' | 'b', captured: string) => ({ color, captured }) as Move
it('un fou contre un cavalier s’annulent : il ne reste que le pion', () => {
  expect(material([take('b', 'p'), take('b', 'b'), take('w', 'n')], 'w')).toEqual({ net: -1, won: '', lost: 'un pion' })
  expect(material([take('b', 'p'), take('b', 'b'), take('w', 'b')], 'w')).toEqual({ net: -1, won: '', lost: 'un pion' })
})
