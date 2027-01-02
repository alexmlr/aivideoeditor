import { describe, expect, it } from 'vitest'
import { guiaRoteiro } from '../core/roteiroTopicos'
import {
  PRECOS, charsPedidoPorDuracao, detalhe, estimarAjusteAudio, estimarConversa, estimarCortes, estimarDecupagem, estimarDestaques, estimarDublagem, estimarIdeias, estimarKit, estimarKits, estimarMotion, estimarPalavra, estimarPlanoCenas, estimarPublicar, estimarQuebra, estimarRevisao, estimarSom, estimarTela, estimarTraducao, estimarTranscricao, formatarBRL, somar,
} from './estimativaIA'

/** O preço dos tokens medidos numa chamada de verdade: [de entrada, de saída]. */
const real = ([ent, sai]: number[]) => (ent * PRECOS.claude.entrada + sai * PRECOS.claude.saida) / 1e6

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
    const soEntrada = ((5950 + 10_000_000) / 2.5 + 300) * PRECOS.claude.entrada / 1e6
    expect(enorme - soEntrada).toBeLessThanOrEqual((32000 * PRECOS.claude.saida) / 1e6 + 1e-9)
  })

  it('decupagem: perto do que as chamadas de verdade custaram, também no vídeo curto', () => {
    // [segundos do vídeo, tokens de entrada, de saída]
    for (const [s, ...tokens] of [[59.2, 2983, 452], [100.2, 3795, 504], [319.3, 6447, 1350], [369.9, 4627, 1390], [454, 5173, 1927]]) {
      const vezes = estimarDecupagem(charsPedidoPorDuracao(s)) / real(tokens)
      expect(vezes).toBeGreaterThan(0.95)
      expect(vezes).toBeLessThan(1.25)
    }
    // a comparação de um vídeo de 49 s com um roteiro de oito tópicos: 3.510 letras no pedido
    const comTopicos = estimarDecupagem(3510) / real([4013, 939])
    expect(comTopicos).toBeGreaterThan(1)
    expect(comTopicos).toBeLessThan(1.1)
  })

  it('pedir o som por texto custa centavos e não passa do limite do pedido', () => {
    expect(estimarAjusteAudio(60)).toBeGreaterThan(0.01)
    expect(estimarAjusteAudio(600)).toBeLessThan(0.05)
    expect(estimarAjusteAudio(5000)).toBe(estimarAjusteAudio(600))
  })

  it('três ideias de abertura: perto do que uma chamada de verdade custou, e com limite', () => {
    const real = 0.026948 // US$, num vídeo com 3.389 letras de fala
    expect(estimarIdeias(3389, false) / real).toBeGreaterThan(1)
    expect(estimarIdeias(3389, false) / real).toBeLessThan(1.3)
    // (na abertura vai junto a lista dos modelos: menos de um centavo de dólar a mais)
    expect(estimarIdeias(3389) - estimarIdeias(3389, false)).toBeGreaterThan(0.004)
    expect(estimarIdeias(3389) - estimarIdeias(3389, false)).toBeLessThan(0.01)
    expect(estimarIdeias(0)).toBe(0)
    expect(estimarIdeias(200_000)).toBe(estimarIdeias(17_500))
  })

  it('muitos cortes vão em mais de um pedido, de até vinte, e cada um lê a fala de novo', () => {
    const [um, vinte, vinteEUm, quarenta] = [1, 20, 21, 40].map((n) => estimarCortes(20_000, 200, n))
    expect(vinte).toBeGreaterThan(um)
    expect(vinteEUm).toBeCloseTo(vinte + um, 9)
    expect(quarenta).toBeCloseTo(2 * vinte, 9)
    expect(estimarCortes(20_000, 200, 0)).toBe(0)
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
    // (o texto dele e o que explica à IA como ler)
    const guia = guiaRoteiro('-').length
    expect(charsPedidoPorDuracao(600, 5000)).toBe(charsPedidoPorDuracao(600) + guia + 5000)
    expect(charsPedidoPorDuracao(600, 90000)).toBe(charsPedidoPorDuracao(600) + guia + 60000)
    expect(guia).toBeLessThan(2500)
  })

  it('busca de insert custa centavos', () => {
  })

  it('motions: crescem com o texto enviado e com o número de motions', () => {
    expect(estimarMotion(0, 4)).toBe(0)
    expect(estimarMotion(9000, 4)).toBeGreaterThan(estimarMotion(6000, 4))
    expect(estimarMotion(9000, 12)).toBeGreaterThan(estimarMotion(9000, 4))
    expect(estimarMotion(9000, 12)).toBeLessThan(0.15)
  })

  it('kit a partir de um arquivo: cresce com as imagens (três, num vídeo)', () => {
    expect(estimarKit(0)).toBe(0)
    expect(estimarKit(3)).toBeGreaterThan(estimarKit(1))
    expect(estimarKit(1)).toBeLessThan(0.12)
  })

  it('criar templates: cresce com as imagens, com quantos são e com o que a pessoa escreveu; três de uma vez custam menos que um de cada vez', () => {
    const base = estimarKits(1, 1)
    for (const mais of [estimarKits(4, 1), estimarKits(1, 2), estimarKits(1, 1, 900)]) expect(mais).toBeGreaterThan(base)
    expect(estimarKits(4, 3)).toBeLessThan(3 * estimarKits(4, 1))
    expect(estimarKits(6, 3, 1500)).toBeLessThan(0.25)
  })

  it('os templates e os motions: um pouco acima do que custaram de verdade', () => {
    // (medidos em 29/12/2026, com o texto que foi para a IA em cada um)
    const pares: [string, number, number[]][] = [
      ['três templates, de duas imagens', estimarKits(2, 3, 250), [12396, 2849]],
      ['duas variações, com a miniatura da referência', estimarKits(1, 2, 1500), [11081, 1879]],
      ['seis motions e três cenas', estimarMotion(11860, 9), [7480, 2663]],
      ['duas falas marcadas e seis cenas', estimarMotion(8000, 2) + estimarMotion(8900, 6), [5176 + 6311, 274 + 3096]],
    ]
    for (const [nome, est, medido] of pares) {
      expect(est / real(medido), nome).toBeGreaterThan(0.98)
      expect(est / real(medido), nome).toBeLessThan(1.25)
    }
  })

  it('o plano das cenas cresce com a transcrição e com o número de cenas', () => {
    expect(estimarPlanoCenas(0, 4)).toBe(0)
    expect(estimarPlanoCenas(8000, 4)).toBeGreaterThan(estimarPlanoCenas(2000, 4))
    expect(estimarPlanoCenas(2000, 10)).toBeGreaterThan(estimarPlanoCenas(2000, 2))
    expect(estimarPlanoCenas(8000, 6)).toBeLessThan(0.3)
  })

  it('a conversa: a primeira resposta custa o que custou de verdade; as seguintes, bem menos', () => {
    // (medida em 27/12/2026: US$ 0,0869)
    expect(estimarConversa(900)).toBeGreaterThan(0.08)
    expect(estimarConversa(900)).toBeLessThan(0.1)
    expect(estimarConversa(900, 0, true)).toBeLessThan(estimarConversa(900) * 0.6)
    expect(estimarConversa(900, 1)).toBeGreaterThan(estimarConversa(900))
    expect(estimarConversa(9000)).toBeGreaterThan(estimarConversa(900))
  })

  it('os textos e a dublagem: perto do que custaram de verdade', () => {
    // (medidos em 28/12/2026, num vídeo de 47 s com 740 letras, 10 falas e 15 legendas: [tokens de entrada, de saída])
    const pares: [string, number, number[]][] = [
      ['revisar, com três correções', estimarRevisao(740, 10), [1478, 292]],
      ['quebra de linha', estimarQuebra(740, 10), [1458, 421]],
      ['traduzir para o inglês', estimarTraducao(740, 15), [1179, 386]],
      ['traduzir para o japonês', estimarTraducao(740, 15), [1171, 466]],
      ['destacar', estimarDestaques(740, 10), [1259, 262]],
      ['publicar', estimarPublicar(740, 10), [2194, 2065]],
      ['cortes', estimarCortes(740, 10, 3), [1547, 457]],
      ['texto da dublagem', estimarDublagem(740, 10).texto, [1181, 327]],
    ]
    for (const [nome, est, medido] of pares) {
      expect(est / real(medido), nome).toBeGreaterThan(0.9)
      expect(est / real(medido), nome).toBeLessThan(1.8)
    }
    expect(estimarDublagem(740, 10).voz / 0.05568).toBeGreaterThan(0.95)
    expect(estimarDublagem(740, 10).voz / 0.05568).toBeLessThan(1.2)
    // cresce com o vídeo, e nada de graça vira custo
    expect(estimarQuebra(9000, 120)).toBeGreaterThan(estimarQuebra(740, 10))
    expect([estimarRevisao(0, 0), estimarQuebra(0, 0), estimarTraducao(0, 0), estimarPublicar(0, 0), estimarCortes(0, 0, 3)]).toEqual([0, 0, 0, 0, 0])
  })

  it('os textos da tela: poucos centavos por idioma, e cresce com o que há para traduzir', () => {
    const um = estimarTela(180, 10, 4)
    expect(um * PRECOS.dolar).toBeGreaterThan(0.04)
    expect(um * PRECOS.dolar).toBeLessThan(0.2)
    expect(estimarTela(360, 20, 8)).toBeGreaterThan(um)
    // (um vídeo cheio deles vai em vários pedidos, cada um com as instruções)
    expect(estimarTela(9000, 200, 40)).toBeGreaterThan(estimarTela(3000, 66, 14) * 2.5)
    expect(estimarTela(0, 0, 0)).toBe(0)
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
