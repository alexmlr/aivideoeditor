import { describe, expect, it } from 'vitest'
import { nivelSaldo } from './creditos'

const s = (restante: number, creditos_mes: number | null = 1000, total = 1000) => ({ restante, creditos_mes, total })

describe('nivelSaldo', () => {
  it('avisa abaixo de 20% dos créditos do mês', () => {
    expect(nivelSaldo(s(200))).toBeNull()
    expect(nivelSaldo(s(199))).toBe('baixo')
  })
  it('sem créditos, mesmo sem plano', () => {
    expect(nivelSaldo(s(0))).toBe('zero')
    expect(nivelSaldo(s(0, null, 0))).toBe('zero')
  })
  it('sem assinatura, compara com o que entrou e ainda vale', () => {
    expect(nivelSaldo(s(10, null, 100))).toBe('baixo')
    expect(nivelSaldo(s(50, null, 100))).toBeNull()
  })
  it('sobra de outros créditos conta: compara o saldo todo com o mês', () => {
    expect(nivelSaldo(s(3100, 1000, 4000))).toBeNull()
  })
  it('sem saldo lido, não avisa', () => expect(nivelSaldo(null)).toBeNull())
})
