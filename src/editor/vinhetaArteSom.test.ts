import { describe, expect, it } from 'vitest'
import { comALogo, modeloComArte, OPCOES_ARTE, temposDaArte, type ArteAbertura } from '../core/arteAbertura'
import { ARTES_EXEMPLO } from '../core/artesExemplo'
import { OPCOES_KIT } from '../core/kits'
import type { ModeloVinheta } from '../core/vinheta'
import { partitura } from './vinhetaSintese'

const base: ModeloVinheta = { id: '', titulo: 'Como editar vídeos com IA', sub: 'Do bruto ao final', c1: '', c2: '' }
const [arte] = ARTES_EXEMPLO
const LOGO = { id: 'logo-1', w: 1200, h: 440, fundo: '#0c1026', cores: ['#2f6bff'], partes: 4 }
/** Com a logo da pessoa no modelo. */
const comEla = (a: ArteAbertura): ModeloVinheta => ({ ...modeloComArte(base, a), logo: { nome: 'Logo.webp', arquivo: new Blob(), url: 'blob:logo', w: 1200, h: 440, daArte: 'logo-1' } })
const movimentos = [
  ...OPCOES_ARTE.arranjo.map((arranjo) => ({ n: arranjo as string, a: { ...arte, arranjo } as ArteAbertura, logo: false })),
  ...OPCOES_ARTE.revela.flatMap((revela) => [1, 4, 12].map((partes) => ({ n: revela + ' ' + partes, a: comALogo({ ...arte, revela }, { ...LOGO, partes }), logo: true }))),
]
const modeloDele = (a: ArteAbertura, logo: boolean) => (logo ? comEla(a) : modeloComArte(base, a))

describe('o som da abertura feita da arte', () => {
  it('toda combinação dá notas que cabem na duração', () => {
    let maior = 0
    // (um expect por nota deixaria o teste lento)
    const ruins: string[] = []
    for (const { n, a, logo } of movimentos)
      for (const som of OPCOES_KIT.som)
        for (const ritmo of OPCOES_ARTE.ritmo)
          for (const D of [2, 4, 10]) {
            const notas = partitura('auto', modeloDele({ ...a, ritmo, kit: { ...a.kit, som } }, logo), D)
            maior = Math.max(maior, notas.length / D)
            const numero = (v?: number) => v == null || (Number.isFinite(v) && v >= 0)
            const certas = notas.every(([t, , forca, jeito]) => t >= 0 && t < D && forca > 0 && forca <= 1 && [jeito?.d, jeito?.n, ...(jeito?.ns ?? [])].every(numero))
            if (notas.length <= 8 || !certas) ruins.push([n, som, ritmo, D].join(' '))
          }
    expect(ruins).toEqual([])
    // (sem empilhar notas demais num segundo)
    expect(maior).toBeLessThan(45)
  })
  it('a pancada cai com o título ou com a virada do desenho', () => {
    for (const { n, a, logo } of movimentos) {
      const T = temposDaArte(a, 4, logo)
      const golpe = partitura('auto', modeloDele(a, logo), 4).find(([, som]) => som === 'golpe')!
      expect(Math.min(Math.abs(golpe[0] - T.tit), Math.abs(golpe[0] - (T.vira ?? 99))), n).toBeLessThan(0.5)
      // (com a logo, no instante em que ela está inteira)
      if (logo) expect(Math.abs(golpe[0] - T.vira!), n).toBeLessThan(0.1)
    }
  })
  it('cada jeito de a logo aparecer tem o seu som; sem a logo no modelo, vale o do arranjo', () => {
    const som = (m: ModeloVinheta) => JSON.stringify(partitura('auto', m, 4))
    const a = (revela: ArteAbertura['revela']) => comALogo({ ...arte, revela }, LOGO)
    expect(new Set(OPCOES_ARTE.revela.map((r) => som(comEla(a(r))))).size).toBe(OPCOES_ARTE.revela.length)
    expect(som(modeloComArte(base, a('traco')))).toBe(som(modeloComArte(base, arte)))
  })
  it('mudar o movimento ou o ritmo muda o som; o mesmo pedido dá sempre o mesmo', () => {
    const de = (m: Partial<typeof arte>) => JSON.stringify(partitura('auto', modeloComArte(base, { ...arte, ...m }), 4))
    expect(de({})).toBe(de({}))
    expect(de({ arranjo: 'carimbo' })).not.toBe(de({}))
    expect(de({ ritmo: 'rapido' })).not.toBe(de({}))
  })
  it('sem título e sem subtítulo também toca', () => {
    expect(partitura('auto', modeloComArte({ ...base, titulo: '', sub: '' }, arte), 4).length).toBeGreaterThan(8)
  })
  it('um som da biblioteca continua valendo', () => {
    expect(partitura('lib:suave', modeloComArte(base, arte), 4)).toEqual(partitura('lib:suave', null, 4))
  })
})
