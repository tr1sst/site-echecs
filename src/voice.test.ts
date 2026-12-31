import { expect, it } from 'vitest'
import { aloud } from './voice'

it('lit les coups comme on les dit', () => {
  expect(aloud('La réponse : Cxe5+.')).toBe('La réponse : cavalier prend e 5, échec.')
  expect(aloud('Tu joues Df7#')).toBe('Tu joues dame f 7, échec et mat')
  expect(aloud('O-O puis e8=D')).toBe('petit roque puis e 8 promotion en dame')
  expect(aloud('Tbd1 et exd5')).toBe('tour b d 1 et e prend d 5')
})
