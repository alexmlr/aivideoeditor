import { expect, it } from 'vitest'
import { fmtDur, relogio } from './formato'

it('a hora de um momento arredonda como a duração do vídeo', () => {
  expect([0, 0.4, 0.6, 7, 46.8, 59.7, 3789].map(relogio)).toEqual(['0:00', '0:00', '0:01', '0:07', '0:47', '1:00', '1:03:09'])
  expect(relogio(46.8)).toBe(fmtDur(46.8))
  expect(relogio(-1)).toBe('0:00')
})
