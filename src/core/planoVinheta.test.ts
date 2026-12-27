// A abertura e o encerramento no plano da exportação: a gravação e tudo o que está sobre ela andam junto com a fala, e cada vinheta
// vai para as faixas de cima, com a passagem dela. (Sem vinheta, o plano é o do protótipo: plano.test.ts.)
import { describe, expect, it } from 'vitest'
import { quadrosEmS } from './inserts'
import type { Motion } from './motion'
import { montarPlano, type ArquivoVinheta, type EntradaPlano, type FontePlano, type VinhetaPronta } from './plano'
import type { Fala, ItemRoteiro } from './tipos'
import { calcRanges } from './trechos'
import { comVinhetas, PASSA_PADRAO, type Passagem, type TempoVinheta } from './vinheta'

const FPS = 30
const fontes = [{ name: 'aula.mp4', off: 0, dur: 60, w: 1920, h: 1080 }] as unknown as FontePlano[]
const fala = (uid: number, start: number, end: number, mais: Partial<Fala> = {}) =>
  ({ type: 'row', uid, start, end, cut: false, t: 'uma fala', words: [{ t: 'uma', s: start, e: (start + end) / 2, type: 'word' }, { t: 'fala', s: (start + end) / 2, e: end, type: 'word' }], ...mais }) as unknown as ItemRoteiro
const midia = { kind: 'up', name: 'grafico.png', w: 1920, h: 1080, ini: 21, fim: 23 }
const items = [fala(1, 2, 6), fala(2, 10, 14), fala(3, 20, 25, { v: midia } as unknown as Partial<Fala>)]
const base = calcRanges(items, fontes, FPS)
const motion = { m: { tpl: 'let', srcT: 11, dur: 2, campos: {} } as unknown as Motion, arq: { nome: 'm.mov', tamanho: 1, caminho: 'motion/m.mov' } }

const arq = (nome: string, o: Partial<ArquivoVinheta> = {}): ArquivoVinheta => ({ nome, tamanho: 1, caminho: 'abertura/' + nome, largura: 1920, altura: 1080, duracao: 5, ...o })
const abre = (passa: Passagem = PASSA_PADRAO): TempoVinheta => ({ lado: 'abre', dur: 5, passa })
const fecha = (passa: Passagem = PASSA_PADRAO): TempoVinheta => ({ lado: 'fecha', dur: 4, passa })
const plano = (vs: TempoVinheta[], prontas: VinhetaPronta[], mais: Partial<EntradaPlano> = {}) => {
  const trechos = comVinhetas(base, vs)
  const { plano: p } = montarPlano({
    items, fontes, fps: FPS, caminhoDe: (n) => 'C:/v/' + n, arquivoBanco: () => null, stockHit: () => null, ytHit: () => null, ytInicio: () => 0, motions: [motion], trechos, vinhetas: prontas, ...mais,
  })
  return { p, trechos }
}
const semNada = plano([], []).p

describe('o que já estava no vídeo', () => {
  it('sem vinheta, nada muda no plano', () => {
    expect(semNada.vinhetas).toBeUndefined()
    expect(montarPlano({ items, fontes, fps: FPS, caminhoDe: (n) => 'C:/v/' + n, arquivoBanco: () => null, stockHit: () => null, ytHit: () => null, ytInicio: () => 0, motions: [motion] }).plano).toEqual(semNada)
  })
  it('com a abertura, cortes, mídias e motions andam o mesmo tanto, e a gravação é a mesma', () => {
    const { p } = plano([abre()], [{ v: abre(), camadas: [arq('abertura.mp4')] }])
    const anda = 5 - quadrosEmS(15)
    expect(p.cortes.map((c) => c.origemInicio)).toEqual(semNada.cortes.map((c) => c.origemInicio))
    p.cortes.forEach((c, i) => {
      expect(c.seqInicio).toBeCloseTo(semNada.cortes[i].seqInicio + anda, 2)
      expect(c.seqFim).toBeCloseTo(semNada.cortes[i].seqFim + anda, 2)
    })
    expect(p.broll[0].inicio).toBeCloseTo(semNada.broll[0].inicio + anda, 2)
    expect(p.motions![0].inicio).toBeCloseTo(semNada.motions![0].inicio + anda, 2)
  })
  it('o encerramento não mexe em nada antes dele', () => {
    const { p } = plano([fecha()], [{ v: fecha(), camadas: [arq('fim.mp4', { duracao: 4 })] }])
    expect(p.cortes).toEqual(semNada.cortes)
    expect(p.broll).toEqual(semNada.broll)
    expect(p.motions).toEqual(semNada.motions)
  })
})

describe('as legendas animadas', () => {
  const legenda = { nome: 'legendas_x.mov', tamanho: 9, caminho: 'C:/p/legendas/legendas_x.mov', quadros: 500 }
  it('um arquivo do tamanho e da duração do vídeo; sem elas, o plano é o de antes', () => {
    const { p, trechos } = plano([], [], { legenda, quadro: { w: 1080, h: 1920 } })
    expect(p.legenda).toMatchObject({ nome: legenda.nome, caminho: legenda.caminho, largura: 1080, altura: 1920, inicio: p.inicioConteudo, fps: 29.97 })
    expect(p.legenda!.fim).toBeCloseTo(p.inicioConteudo + trechos.edDur, 3)
    // (o arquivo cobre os 500 quadros inteiros)
    expect(Math.floor((p.legenda!.duracao! * 30000) / 1001)).toBe(500)
    expect('legenda' in semNada).toBe(false)
    expect('legenda' in plano([], [], { legenda: null }).p).toBe(false)
  })
})

describe('as faixas delas', () => {
  it('dissolve: cada uma some (ou aparece) só do lado da fala', () => {
    const { p, trechos } = plano([abre(), fecha()], [{ v: abre(), camadas: [arq('abertura.mp4')] }, { v: fecha(), camadas: [arq('fim.mp4', { duracao: 4 })] }])
    expect(p.vinhetas).toHaveLength(1)
    const [a, f] = p.vinhetas![0]
    const tr = { tipo: 'dissolve', quadros: 15 }
    expect(a).toMatchObject({ nome: 'abertura.mp4', inicio: 0, fim: 5, duracao: 5, transicoes: { entrada: null, saida: tr } })
    expect(f).toMatchObject({ nome: 'fim.mp4', transicoes: { entrada: tr, saida: null } })
    expect(f.fim).toBeCloseTo(trechos.edDur, 3)
    expect(a.anima).toBeUndefined()
  })
  it('o título fica numa faixa por cima da mídia da pessoa, e o arquivo dela começa no ponto escolhido', () => {
    const { p } = plano([abre()], [{ v: abre(), camadas: [arq('minha.mp4', { duracao: 12, desde: 2.5 }), arq('titulo.mov')] }])
    expect(p.vinhetas!.map((l) => l.map((c) => c.nome))).toEqual([['minha.mp4'], ['titulo.mov']])
    expect(p.vinhetas![0][0]).toMatchObject({ desde: 2.5, duracao: 12, inicio: 0, fim: 5 })
  })
  it('preto e clarão: a cor vai na faixa mais alta, no meio da passagem; nas pontas do vídeo não há cor', () => {
    const passa: Passagem = { tipo: 'preto', quadros: 30 }
    const cor = arq('preto.png', { duracao: undefined })
    const { p, trechos } = plano([abre(passa), fecha(passa)], [{ v: abre(passa), camadas: [arq('a.mp4')], cor }, { v: fecha(passa), camadas: [arq('f.mp4', { duracao: 4 })], cor }])
    expect(p.vinhetas).toHaveLength(2)
    const cores = p.vinhetas![1]
    const meia = quadrosEmS(30) / 2
    expect(cores.map((c) => (c.inicio + c.fim) / 2)).toEqual([5, trechos.edDur - 4].map((x) => expect.closeTo(x, 2)))
    for (const c of cores) {
      expect(c.fim - c.inicio).toBeCloseTo(meia * 2, 2)
      expect(c.transicoes).toEqual({ entrada: { tipo: 'dissolve', quadros: 15 }, saida: { tipo: 'dissolve', quadros: 15 } })
    }
    expect(p.vinhetas![0].every((c) => !c.transicoes!.entrada && !c.transicoes!.saida)).toBe(true)
  })
  it('slide: anda para o lado sem dissolver, e o que passa das laterais do quadro é cortado', () => {
    const passa: Passagem = { tipo: 'slide', quadros: 15 }
    const { p } = plano([abre(passa)], [{ v: abre(passa), camadas: [arq('larga.mp4', { largura: 2560 })] }])
    const [c] = p.vinhetas![0]
    expect(c.transicoes).toEqual({ entrada: null, saida: null })
    expect(c.anima![c.anima!.length - 1].dx).toBeCloseTo(1)
    expect(c.enq!.c![0]).toBeCloseTo((1 - 1920 / 2560) / 2, 6)
    expect(plano([abre(passa)], [{ v: abre(passa), camadas: [arq('certa.mp4')] }]).p.vinhetas![0][0].enq).toBeUndefined()
  })
  it('imagem parada: sem duração de arquivo e com o zoom lento', () => {
    const { p } = plano([abre()], [{ v: abre(), camadas: [arq('capa.png', { duracao: undefined, cresce: 0.08 })] }])
    const [c] = p.vinhetas![0]
    expect(c.duracao).toBeUndefined()
    expect(c.anima).toEqual([{ x: 0, dx: 0, z: 1 }, { x: 5, dx: 0, z: 1.08 }])
  })
})
