import { describe, expect, it } from 'vitest'
import { colunas, diaBrasilia, diasNoIntervalo, intervaloDe, intervaloValido, marcas, variacao } from './analytics'

describe('analytics', () => {
  it('calcula os períodos', () => {
    expect(intervaloDe('d7', '2026-12-17')).toEqual({ de: '2026-12-11', ate: '2026-12-17' })
    expect(intervaloDe('mes', '2026-12-17')).toEqual({ de: '2026-12-01', ate: '2026-12-17' })
    expect(intervaloDe('mesPassado', '2027-01-05')).toEqual({ de: '2026-12-01', ate: '2026-12-31' })
    expect(intervaloDe('mesPassado', '2028-03-31')).toEqual({ de: '2028-02-01', ate: '2028-02-29' })
    expect(intervaloDe('ano', '2026-12-17')).toEqual({ de: '2026-01-01', ate: '2026-12-17' })
    expect(diasNoIntervalo(intervaloDe('d90', '2026-12-17'))).toBe(90)
    expect(intervaloValido({ de: '2026-12-02', ate: '2026-12-01' })).toBe(false)
    expect(intervaloValido({ de: '', ate: '2026-12-01' })).toBe(false)
  })

  it('usa o dia de Brasília', () => {
    expect(diaBrasilia(new Date('2026-12-18T02:30:00Z'))).toBe('2026-12-17')
  })

  it('preenche dias vazios e agrupa por mês em períodos longos', () => {
    const dias = [
      { dia: '2026-12-01', etapa: 'decupagem' as const, custo: 1 },
      { dia: '2026-12-03', etapa: 'motion' as const, custo: 2 },
      { dia: '2026-12-03', etapa: 'decupagem' as const, custo: 3 },
    ]
    const d = colunas(dias, { de: '2026-12-01', ate: '2026-12-04' })
    expect(d.porMes).toBe(false)
    expect(d.cols.map((c) => c.total)).toEqual([1, 0, 5, 0])
    const m = colunas(dias, { de: '2026-01-01', ate: '2026-12-17' })
    expect(m.porMes).toBe(true)
    expect(m.cols).toHaveLength(12)
    expect(m.cols[11].total).toBe(6)
  })

  it('faz marcas redondas que cobrem o máximo', () => {
    expect(marcas(7.3)).toEqual([0, 2, 4, 6, 8])
    expect(marcas(0.3)).toEqual([0, 0.1, 0.2, 0.3])
    expect(marcas(0)).toEqual([0, 1])
  })

  it('só compara quando o registro cobre o período anterior', () => {
    const int = { de: '2026-12-11', ate: '2026-12-17' }
    expect(variacao({ total: 15, anterior: 10, desde: '2026-12-01T12:00:00Z' }, int)).toBeCloseTo(0.5)
    expect(variacao({ total: 15, anterior: 10, desde: '2026-12-08T12:00:00Z' }, int)).toBeNull()
    expect(variacao({ total: 15, anterior: 0, desde: '2026-12-01T12:00:00Z' }, int)).toBeNull()
  })
})
