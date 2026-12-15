import { describe, expect, it } from 'vitest'
import { inicioPartes, parteNoTempo } from './tocaEnq'

describe('linha do tempo das partes (Upload)', () => {
  it('começo de cada parte e o total', () => {
    expect(inicioPartes([15, 10, 9])).toEqual({ ini: [0, 15, 25], total: 34 })
    expect(inicioPartes([])).toEqual({ ini: [], total: 0 })
  })

  it('acha a parte e o tempo dentro dela', () => {
    expect(parteNoTempo([15, 10, 9], 6)).toEqual({ k: 0, local: 6 })
    expect(parteNoTempo([15, 10, 9], 15)).toEqual({ k: 1, local: 0 })
    expect(parteNoTempo([15, 10, 9], 27.5)).toEqual({ k: 2, local: 2.5 })
  })

  it('fora da faixa fica nas pontas (sem passar do fim da última)', () => {
    expect(parteNoTempo([15, 10], -3)).toEqual({ k: 0, local: 0 })
    const fim = parteNoTempo([15, 10], 99)
    expect(fim.k).toBe(1)
    expect(fim.local).toBeCloseTo(9.95)
    expect(parteNoTempo([], 3).k).toBe(-1)
  })
})
