import { describe, expect, it } from 'vitest'
import { maiorDescontoAnual, resumoCompra, type OrgAssinatura, type PlanoVenda } from './compra'

const ind: PlanoVenda = { id: 'p1', nome: 'Solo', descricao: null, tipo: 'individual', preco_mensal: 4990, preco_anual: 47900, creditos: 1000, bonus_creditos: 100, vagas: 1, preco_vaga_extra: null }
const ind2: PlanoVenda = { ...ind, id: 'p2', nome: 'Pro', preco_mensal: 9990, preco_anual: null, creditos: 3000 }
const corp: PlanoVenda = { id: 'c1', nome: 'Studio', descricao: null, tipo: 'corporativo', preco_mensal: 29990, preco_anual: 299900, creditos: 20000, bonus_creditos: 0, vagas: 5, preco_vaga_extra: 4990 }
const eu = (o: Partial<OrgAssinatura> = {}): OrgAssinatura => ({ id: 'o', nome: null, tipo: 'individual', papel: 'gestor', usuarios: 1, tem_bonus: true, assinatura: null, pedido: null, ...o })
const ass = (plano_id: string, creditos: number, ciclo: 'mensal' | 'anual' = 'mensal') => ({ plano_id, plano: 'x', ciclo, preco: 4990, creditos, usuarios: 1, inicio: '2026-12-01',
  gateway: null, moeda: 'BRL' as const, valor_moeda: null, pago_ate: null, cancelar_em: null })

describe('resumoCompra', () => {
  it('assinatura nova: créditos do mês mais o bônus', () => {
    const r = resumoCompra(ind, 'mensal', eu())
    expect(r).toMatchObject({ situacao: 'nova', bloqueio: null, preco: 4990, porMes: 4990, creditosAgora: 1100, bonus: 100 })
  })
  it('sem bônus se a organização já ganhou ou se o plano é gratuito', () => {
    expect(resumoCompra(ind, 'mensal', eu({ tem_bonus: false })).creditosAgora).toBe(1000)
    expect(resumoCompra({ ...ind, preco_mensal: 0 }, 'mensal', eu()).bonus).toBe(0)
  })
  it('anual: total do ano e equivalente por mês', () => {
    const r = resumoCompra(ind, 'anual', eu())
    expect(r.preco).toBe(47900)
    expect(r.porMes).toBe(3992)
  })
  it('plano atual, mais créditos e menos créditos', () => {
    expect(resumoCompra(ind, 'mensal', eu({ assinatura: ass('p1', 1000) })).situacao).toBe('atual')
    const mais = resumoCompra(ind2, 'mensal', eu({ assinatura: ass('p1', 1000) }))
    expect(mais).toMatchObject({ situacao: 'mais', creditosAgora: 2000, bonus: 0, bloqueio: null })
    expect(resumoCompra(ind, 'mensal', eu({ assinatura: ass('p2', 3000) }))).toMatchObject({ situacao: 'menos', creditosAgora: 0 })
    expect(resumoCompra(ind, 'anual', eu({ assinatura: ass('p1', 1000) }))).toMatchObject({ situacao: 'igual', creditosAgora: 0, bloqueio: null })
  })
  it('bloqueios', () => {
    expect(resumoCompra(ind, 'mensal', eu({ assinatura: ass('p1', 1000) })).bloqueio).toMatch(/atual/)
    expect(resumoCompra(corp, 'mensal', eu())).toMatchObject({ bloqueio: expect.stringMatching(/equipe/) })
    expect(resumoCompra(ind, 'mensal', eu({ tipo: 'corporativo' })).bloqueio).toMatch(/individual/)
    expect(resumoCompra(corp, 'mensal', eu({ tipo: 'corporativo', papel: 'editor' })).bloqueio).toMatch(/gestor/)
    expect(resumoCompra(ind2, 'anual', eu()).bloqueio).toMatch(/anual/)
    const semExtra = { ...corp, preco_vaga_extra: null }
    expect(resumoCompra(semExtra, 'mensal', eu({ tipo: 'corporativo', usuarios: 7 })).bloqueio).toMatch(/comporta 5/)
  })
  it('corporativo cobra os usuários além das vagas', () => {
    const r = resumoCompra(corp, 'mensal', eu({ tipo: 'corporativo', usuarios: 7 }))
    expect(r).toMatchObject({ usuarios: 7, preco: 29990 + 2 * 4990, bloqueio: null })
    expect(resumoCompra(corp, 'anual', eu({ tipo: 'corporativo', usuarios: 2 }))).toMatchObject({ usuarios: 5, preco: 299900 })
  })
  it('em dólar usa os preços em dólar e bloqueia plano sem preço em dólar', () => {
    const usd = { ...corp, preco_mensal_usd: 5900, preco_anual_usd: null, preco_vaga_extra_usd: 990 }
    expect(resumoCompra(usd, 'mensal', eu({ tipo: 'corporativo', usuarios: 7 }), 'USD')).toMatchObject({ preco: 5900 + 2 * 990, bloqueio: null })
    expect(resumoCompra(usd, 'anual', eu({ tipo: 'corporativo' }), 'USD').bloqueio).toMatch(/anual/)
    expect(resumoCompra(corp, 'mensal', eu({ tipo: 'corporativo' }), 'USD').bloqueio).toMatch(/fora do Brasil/)
  })
  describe('troca de assinatura paga online', () => {
    // mensal, pago até 1/fev, hoje no meio do período (31 dias)
    const agora = Date.parse('2027-01-16T12:00:00Z')
    const paga = (id: string, creditos: number, extra = {}) =>
      ({ ...ass(id, creditos), gateway: 'asaas' as const, valor_moeda: 9990, pago_ate: '2027-02-01T00:00:00Z', ...extra })

    it('upgrade: paga agora com o desconto dos créditos não usados', () => {
      const r = resumoCompra(ind2, 'mensal', eu({ assinatura: paga('p1', 1000, { sobra: 2997 }) }), 'BRL', agora)
      expect(r).toMatchObject({ acao: 'upgrade', bloqueio: null, inicia: null, creditosAgora: 3000, desconto: 2997, aPagar: 9990 - 2997 })
    })
    it('sem sobra de créditos não há desconto, mesmo com dias pagos pela frente', () => {
      const r = resumoCompra(ind2, 'mensal', eu({ assinatura: paga('p1', 1000, { sobra: 0 }) }), 'BRL', agora)
      expect(r).toMatchObject({ desconto: 0, aPagar: 9990 })
    })
    it('período pago já vencido não dá desconto', () => {
      const r = resumoCompra(ind2, 'mensal', eu({ assinatura: paga('p1', 1000, { sobra: 2997 }) }), 'BRL', Date.parse('2027-02-02T00:00:00Z'))
      expect(r.desconto).toBe(0)
    })
    it('o desconto deixa ao menos o mínimo do gateway', () => {
      const r = resumoCompra(ind2, 'mensal', eu({ assinatura: paga('p1', 1000, { sobra: 999999 }) }), 'BRL', agora)
      expect(r.aPagar).toBe(500)
    })
    it('plano menor vale no fim do período, sem cobrança agora', () => {
      const r = resumoCompra(ind, 'mensal', eu({ assinatura: paga('p2', 3000) }), 'BRL', agora)
      expect(r).toMatchObject({ acao: 'agendar', desconto: 0, aPagar: 0, inicia: '2027-02-01T00:00:00Z', creditosAgora: 0 })
    })
    it('anual para mensal também espera o fim do período', () => {
      const r = resumoCompra(ind2, 'mensal', eu({ assinatura: paga('p1', 1000, { ciclo: 'anual' }) }), 'BRL', agora)
      expect(r.acao).toBe('agendar')
    })
    it('cancelada: o plano atual pode ser reativado', () => {
      const r = resumoCompra(ind, 'mensal', eu({ assinatura: paga('p1', 1000, { cancelar_em: '2027-02-01T00:00:00Z' }) }), 'BRL', agora)
      expect(r).toMatchObject({ acao: 'reativar', bloqueio: null, aPagar: 0 })
    })
    it('bloqueia o plano já agendado, outra moeda e troca já paga', () => {
      const troca = { id: 't', plano_id: 'p1', plano: 'Solo', ciclo: 'mensal' as const, moeda: 'BRL' as const, valor: 4990, url: null, inicia_em: '2027-02-01', pago: false }
      const a = paga('p2', 3000)
      expect(resumoCompra(ind, 'mensal', eu({ assinatura: a, troca }), 'BRL', agora).bloqueio).toMatch(/agendada/)
      expect(resumoCompra({ ...ind, preco_mensal_usd: 900 }, 'mensal', eu({ assinatura: a }), 'USD', agora).bloqueio).toMatch(/reais/)
      expect(resumoCompra(ind, 'mensal', eu({ assinatura: a, troca: { ...troca, pago: true } }), 'BRL', agora).bloqueio).toMatch(/paga aguardando/)
    })
  })
})

describe('maiorDescontoAnual', () => {
  it('pega o maior desconto e ignora planos sem anual', () => {
    expect(maiorDescontoAnual([ind, ind2, corp])).toBe(20)
    expect(maiorDescontoAnual([ind2])).toBe(0)
  })
})
