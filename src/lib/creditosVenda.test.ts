import { describe, expect, it } from 'vitest'
import { creditosPorValor, lerValor } from './creditosVenda'

describe('créditos avulsos', () => {
  it('converte o valor em créditos, para baixo', () => {
    expect(creditosPorValor(2000, 0.1)).toBe(200)
    expect(creditosPorValor(10000, 0.1)).toBe(1000)
    expect(creditosPorValor(2005, 0.1)).toBe(200)
    expect(creditosPorValor(1000, 0.3)).toBe(33)
    expect(creditosPorValor(1000, 0)).toBe(0)
  })
  it('lê o valor digitado em formato brasileiro', () => {
    expect(lerValor('20')).toBe(2000)
    expect(lerValor('R$ 20,50')).toBe(2050)
    expect(lerValor('1.234,5')).toBe(123450)
    expect(lerValor('20.5')).toBeNull()
    expect(lerValor('abc')).toBeNull()
    expect(lerValor('')).toBeNull()
  })
})
