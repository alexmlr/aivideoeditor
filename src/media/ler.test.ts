import { afterEach, expect, it, vi } from 'vitest'
import { aosPoucos } from './ler'

afterEach(() => vi.restoreAllMocks())

it('o andamento passa até dez vezes por segundo, e o do fim sempre', () => {
  let agora = 0
  vi.spyOn(performance, 'now').mockImplementation(() => agora)
  const vistos: number[] = []
  const avisar = aosPoucos((p) => vistos.push(p))
  // 2.000 avisos em 1 segundo
  for (let i = 0; i < 2000; i++) {
    agora = i / 2
    avisar(i / 2000)
  }
  expect(vistos.length).toBe(10)
  expect(vistos[0]).toBe(0)
  avisar(1)
  expect(vistos.at(-1)).toBe(1)
})
