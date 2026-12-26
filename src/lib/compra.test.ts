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
  it('assinatura paga online não muda de plano por aqui', () => {
    const online = { ...ass('p2', 3000), gateway: 'asaas' as const }
    expect(resumoCompra(ind, 'mensal', eu({ assinatura: online })).bloqueio).toMatch(/paga online/)
  })
})

describe('maiorDescontoAnual', () => {
  it('pega o maior desconto e ignora planos sem anual', () => {
    expect(maiorDescontoAnual([ind, ind2, corp])).toBe(20)
    expect(maiorDescontoAnual([ind2])).toBe(0)
  })
})
