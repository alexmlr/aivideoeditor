import { describe, expect, it } from 'vitest'
import {
  PRECOS, charsPedidoPorDuracao, detalhe, estimarAjusteAudio, estimarDecupagem, estimarIdeias, estimarMotion, estimarPalavra, estimarPlanoCenas, estimarSom, estimarTermoInsert, estimarTranscricao, formatarBRL, somar,
} from './estimativaIA'

describe('estimativa de custo da IA', () => {
  it('transcrição: preço por hora de áudio', () => {
    expect(estimarTranscricao(3600)).toBeCloseTo(PRECOS.scribeHora)
    expect(estimarTranscricao(0)).toBe(0)
    expect(estimarTranscricao(-5)).toBe(0)
  })

  it('decupagem cresce com o vídeo e respeita o limite de saída', () => {
    const dez = estimarDecupagem(charsPedidoPorDuracao(600))
    const trinta = estimarDecupagem(charsPedidoPorDuracao(1800))
    expect(dez).toBeGreaterThan(0.02)
    expect(dez).toBeLessThan(0.3)
    expect(trinta).toBeGreaterThan(dez)
    expect(estimarDecupagem(0)).toBe(0)
    // saída limitada a 32 mil tokens: o custo de saída não passa de 32000 × US$ 20 / 1 mi
    const enorme = estimarDecupagem(10_000_000)
    const soEntrada = ((5950 + 10_000_000) / 3.5 + 300) * PRECOS.claude.entrada / 1e6
    expect(enorme - soEntrada).toBeLessThanOrEqual((32000 * PRECOS.claude.saida) / 1e6 + 1e-9)
  })

  it('pedir o som por texto custa centavos e não passa do limite do pedido', () => {
    expect(estimarAjusteAudio(60)).toBeGreaterThan(0.01)
    expect(estimarAjusteAudio(600)).toBeLessThan(0.05)
    expect(estimarAjusteAudio(5000)).toBe(estimarAjusteAudio(600))
  })

  it('três ideias de abertura: perto do que uma chamada de verdade custou, e com limite', () => {
    const real = 0.026948 // US$, num vídeo com 3.389 letras de fala
    expect(estimarIdeias(3389) / real).toBeGreaterThan(1)
    expect(estimarIdeias(3389) / real).toBeLessThan(1.3)
    expect(estimarIdeias(0)).toBe(0)
    expect(estimarIdeias(200_000)).toBe(estimarIdeias(17_500))
  })

  it('corrigir uma palavra custa a frase inteira, uma vez por versão', () => {
    expect(estimarPalavra(100, 3)).toBeCloseTo((300 * PRECOS.falaMil) / 1000)
    expect(estimarPalavra(100, 3)).toBeLessThan(0.03)
    expect(estimarPalavra(0, 3)).toBe(0)
    expect(estimarPalavra(-4, 3)).toBe(0)
  })

  it('trilha e efeitos: preço por minuto de som criado', () => {
    expect(estimarSom('trilha', 60)).toBeCloseTo(PRECOS.somMin.trilha)
    expect(estimarSom('efeito', 30)).toBeCloseTo(PRECOS.somMin.efeito / 2)
    expect(estimarSom('efeito', -3)).toBe(0)
  })

  it('roteiro aumenta o pedido (até 60 mil caracteres)', () => {
    expect(charsPedidoPorDuracao(600, 5000)).toBe(charsPedidoPorDuracao(600) + 5000)
    expect(charsPedidoPorDuracao(600, 90000)).toBe(charsPedidoPorDuracao(600) + 60000)
  })

  it('busca de insert e motions custam centavos', () => {
    expect(estimarTermoInsert(300)).toBeLessThan(0.05)
    expect(estimarMotion(2000, 'pedidos', 2)).toBeGreaterThan(0)
    expect(estimarMotion(0, 'auto')).toBe(0)
  })

  it('o plano das cenas cresce com a transcrição e com o número de cenas', () => {
    expect(estimarPlanoCenas(0, 4)).toBe(0)
    expect(estimarPlanoCenas(8000, 4)).toBeGreaterThan(estimarPlanoCenas(2000, 4))
    expect(estimarPlanoCenas(2000, 10)).toBeGreaterThan(estimarPlanoCenas(2000, 2))
    expect(estimarPlanoCenas(8000, 6)).toBeLessThan(0.3)
  })

  it('soma ignora partes sem custo e formata em reais', () => {
    const e = somar({ nome: 'A', usd: 0.1 }, { nome: 'B', usd: 0 })
    expect(e.partes).toHaveLength(1)
    expect(formatarBRL(1)).toBe('R$ ' + PRECOS.dolar.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
    expect(formatarBRL(0.0001)).toBe('< R$ 0,01')
    expect(detalhe(e)).toContain('A: R$')
    expect(detalhe(e)).toContain('Faixa provável')
  })
})
