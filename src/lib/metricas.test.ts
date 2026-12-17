import { describe, expect, it } from 'vitest'
import { coortes, motivos, porPlano, preparar, receitaPorOrg, resumir, serieMovimentos, serieSaldo, serieVendas, situacaoEm, trocas, type Evento } from './metricas'
import type { Plano } from './planos'

let id = 0
const ev = (dia: string, org: string, antes: [string | null, number], depois: [string | null, number], extra: Partial<Evento> = {}): Evento => ({
  id: ++id, criado_em: dia + 'T15:00:00Z', tipo: 'nova', organizacao_id: org, organizacao_tipo: 'individual',
  plano_antes: antes[0], plano_antes_nome: antes[0], plano_depois: depois[0], plano_depois_nome: depois[0],
  ciclo_antes: antes[0] ? 'mensal' : null, ciclo_depois: depois[0] ? 'mensal' : null,
  mrr_antes: antes[1], mrr_depois: depois[1], motivo: null, ...extra,
})
const nada: [null, number] = [null, 0]
const ms = preparar([
  ev('2026-10-05', 'a', nada, ['p', 1000]),
  ev('2026-10-10', 'b', nada, ['p', 1000]),
  ev('2026-10-12', 'c', nada, ['g', 0]), // cortesia
  ev('2026-11-03', 'a', ['p', 1000], ['g', 3000]), // upgrade
  ev('2026-11-10', 'b', ['p', 1000], nada, { motivo: 'Preço' }),
  ev('2026-11-20', 'c', ['g', 0], ['g', 3000]), // cortesia passou a pagar
  ev('2026-11-25', 'd', nada, ['g', 2500], { ciclo_depois: 'anual' }),
  ev('2026-12-02', 'b', nada, ['p', 1000]), // voltou
  ev('2026-12-05', 'a', ['g', 3000], ['p', 1000]), // downgrade
])
const nov = { de: '2026-11-01', ate: '2026-11-30' }
const dez = { de: '2026-12-01', ate: '2026-12-31' }
const planos = [{ id: 'p', nome: 'Pro' }, { id: 'g', nome: 'Grande' }] as Plano[]

describe('métricas de assinatura', () => {
  it('classifica pelo efeito na receita', () => {
    expect(ms.map((m) => m.mov)).toEqual(['nova', 'nova', null, 'expansao', 'cancelamento', 'nova', 'nova', 'retorno', 'contracao'])
  })

  it('fecha a conta do MRR: início + movimentos = fim', () => {
    for (const int of [nov, dez, { de: '2026-10-01', ate: '2026-12-31' }]) {
      const r = resumir(ms, int)
      expect(r.mrrInicio + Object.values(r.mov).reduce((a, m) => a + m.valor, 0)).toBe(r.mrr)
    }
  })

  it('resume novembro', () => {
    const r = resumir(ms, nov)
    expect(r.mrrInicio).toBe(2000)
    expect(r.mrr).toBe(8500)
    expect([r.pagantesInicio, r.pagantes, r.cortesias]).toEqual([2, 3, 0])
    expect(r.churn).toBe(0.5)
    expect(r.retencaoLiquida).toBe(1.5) // a: 1000 → 3000; b: 1000 → 0
    expect(r.retencaoBruta).toBe(0.5)
    expect(r.media).toBeCloseTo(8500 / 3)
    expect(r.valorVida).toBeCloseTo(8500 / 3 / (0.5 * (365.25 / 12 / 30)))
  })

  it('não inventa taxas sem base', () => {
    const r = resumir(ms, { de: '2026-10-01', ate: '2026-10-31' })
    expect([r.churn, r.retencaoLiquida, r.retencaoBruta, r.valorVida]).toEqual([null, null, null, null])
    expect(r.cortesias).toBe(1)
    expect(resumir([], nov).media).toBeNull()
  })

  it('monta as séries', () => {
    const s = serieSaldo(ms, nov)
    expect(s.mrr.at(-1)!.total).toBe(8500)
    expect(s.pagantes[0].total).toBe(2)
    const ano = serieSaldo(ms, { de: '2026-01-01', ate: '2026-12-31' })
    expect(ano.mrr.map((c) => c.total).slice(-4)).toEqual([0, 2000, 8500, 7500])
    const m = serieMovimentos(ms, nov).cols
    expect(m.find((c) => c.dia === '2026-11-10')!.valores).toEqual({ cancelamento: -1000 })
    expect(serieVendas(ms, nov, (p) => p).cols.reduce((a, c) => a + c.total, 0)).toBe(2)
  })

  it('detalha por plano, trocas e motivos', () => {
    const [g, p] = porPlano(ms, nov, planos)
    expect(g).toMatchObject({ pagantes: 3, mrr: 8500, vendas: 2, entraram: 1, sairam: 0, cancelamentos: 0, mensais: 2, anuais: 1 })
    expect(p).toMatchObject({ pagantes: 0, mrr: 0, vendas: 0, sairam: 1, cancelamentos: 1 })
    expect(trocas(ms, nov)).toEqual([{ de: 'p', para: 'g', n: 1, valor: 2000 }])
    expect(motivos(ms, nov)).toEqual([{ motivo: 'Preço', n: 1 }])
  })

  it('calcula a receita proporcional aos dias', () => {
    const mes = 365.25 / 12
    const r = receitaPorOrg(ms, nov)
    expect(r.get('a')).toBeCloseTo((2 * 1000 + 28 * 3000) / mes)
    expect(r.get('b')).toBeCloseTo((9 * 1000) / mes)
    expect(r.get('d')).toBeCloseTo((6 * 2500) / mes)
    expect(receitaPorOrg(ms, { de: '2026-09-01', ate: '2026-09-30' }).size).toBe(0)
  })

  it('calcula a retenção por mês de entrada', () => {
    const c = coortes(ms, '2026-12-17')
    expect(c).toEqual([
      { mes: '2026-10-01', clientes: 2, retencao: [1, 0.5, 1] }, // b saiu em novembro e voltou em dezembro
      { mes: '2026-11-01', clientes: 2, retencao: [1, 1] },
    ])
    expect(coortes([], '2026-12-17')).toEqual([])
  })

  it('guarda a situação no fim do dia', () => {
    expect(situacaoEm(ms, '2026-11-10').has('b')).toBe(false)
    expect(situacaoEm(ms, '2026-11-09').get('b')?.mrr).toBe(1000)
  })
})
