import { describe, expect, it } from 'vitest'
import { descontoAnual, descreverEvento, paraCampo, paraCentavos, precoTabela, reais, type EventoAssinatura, type Plano } from './planos'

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

  it('calcula o preço de tabela com usuários extras', () => {
    const p = { preco_mensal: 20000, preco_anual: 200000, vagas: 5, preco_vaga_extra: 3000 } as Plano
    expect(precoTabela(p, 'mensal', 3)).toBe(20000)
    expect(precoTabela(p, 'mensal', 7)).toBe(26000)
    expect(precoTabela(p, 'anual', 7)).toBe(272000)
    expect(precoTabela({ ...p, preco_vaga_extra: null }, 'mensal', 7)).toBe(20000)
  })

  it('descreve o histórico', () => {
    const e = (x: Partial<EventoAssinatura>) =>
      descreverEvento({ plano_antes: 'a', plano_antes_nome: 'Pro', plano_depois: 'a', plano_depois_nome: 'Pro', ciclo_antes: 'mensal', ciclo_depois: 'mensal', mrr_antes: 5000, mrr_depois: 5000, ...x } as EventoAssinatura)
    expect(e({ tipo: 'nova', mrr_depois: 0 })).toBe('Assinou o Pro mensal (cortesia)')
    expect(e({ tipo: 'cancelamento' })).toBe('Cancelou o Pro (R$ 50,00 por mês)')
    expect(e({ tipo: 'expansao', plano_depois: 'b', plano_depois_nome: 'Max', mrr_depois: 9000 })).toBe('Mudou do Pro para o Max mensal: de R$ 50,00 por mês para R$ 90,00 por mês')
    expect(e({ tipo: 'contracao', ciclo_depois: 'anual', mrr_depois: 4000 })).toBe('Passou do mensal para o anual: de R$ 50,00 por mês para R$ 40,00 por mês')
    expect(e({ tipo: 'troca' })).toBe('Ajuste no Pro: segue em R$ 50,00 por mês')
  })
})
