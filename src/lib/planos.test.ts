import { describe, expect, it } from 'vitest'
import { descontoAnual, paraCampo, paraCentavos, reais } from './planos'

describe('planos', () => {
  it('lê valores em reais', () => {
    expect(paraCentavos('49')).toBe(4900)
    expect(paraCentavos('49,9')).toBe(4990)
    expect(paraCentavos('49.90')).toBe(4990)
    expect(paraCentavos('R$ 1.234,56')).toBe(123456)
    expect(paraCentavos('1.234')).toBe(123400)
    expect(paraCentavos('0')).toBe(0)
    for (const t of ['', 'abc', '-5', '1,234', '1.2.3', '4,']) expect(paraCentavos(t), t).toBeNull()
  })

  it('vai e volta do campo sem perder centavos', () => {
    for (const c of [0, 1, 1999, 123456]) expect(paraCentavos(paraCampo(c))).toBe(c)
    expect(paraCampo(null)).toBe('')
    expect(reais(123456)).toBe('R$ 1.234,56')
  })

  it('calcula o desconto do anual', () => {
    expect(descontoAnual({ preco_mensal: 5000, preco_anual: 48000 })).toBe(20)
    expect(descontoAnual({ preco_mensal: 5000, preco_anual: 70000 })).toBe(0)
    expect(descontoAnual({ preco_mensal: 5000, preco_anual: null })).toBe(0)
    expect(descontoAnual({ preco_mensal: 0, preco_anual: 100 })).toBe(0)
  })
})
