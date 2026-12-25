import { describe, expect, it } from 'vitest'
import { creditosPorReal, margemPlano } from './CobrancaIA'

const cfg = { fator: 3, valor_credito: 0.1 }

describe('cobrança do uso de IA', () => {
  it('R$ 1 de custo vale 30 créditos com fator 3 e crédito a R$ 0,10', () => {
    expect(creditosPorReal(cfg)).toBeCloseTo(30)
    expect(0.56 * creditosPorReal(cfg)).toBeCloseTo(16.8)
  })
  it('margem real de cada plano', () => {
    expect(margemPlano({ preco_mensal: 10000, creditos: 1000 }, cfg)).toBeCloseTo(3)
    expect(margemPlano({ preco_mensal: 80000, creditos: 10000 }, cfg)).toBeCloseTo(2.4)
  })
})
