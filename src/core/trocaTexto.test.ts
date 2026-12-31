import { describe, expect, it } from 'vitest'
import { MO_IDS, MO_TPL } from './motion'
import { alvosDe, camposDaVinheta, camposDeTexto, comTexto, modeloComTexto, semLinhasVazias } from './trocaTexto'

describe('os textos de um motion, um por um', () => {
  it('cada campo e cada linha da lista, com o nome dela', () => {
    const cs = camposDeTexto('ls', { titulo: 'Antes de gravar', itens: 'Luz\n\nSom limpo' })
    expect(cs.map((c) => [c.id, c.nome, c.valor])).toEqual([['titulo', 'Título', 'Antes de gravar'], ['itens:0', 'Item 1', 'Luz'], ['itens:2', 'Item 2', 'Som limpo']])
  })
  it('todo tipo tem ao menos um texto, e o exemplo dele volta inteiro', () => {
    for (const tpl of MO_IDS) {
      const { demo } = MO_TPL[tpl]
      const cs = camposDeTexto(tpl, demo)
      expect(cs.length, tpl).toBeGreaterThan(0)
      for (const c of cs) expect(comTexto(tpl, demo, c, c.valor), tpl + ' ' + c.id).toEqual(demo)
    }
  })
  it('num motion feito do zero, os textos são os que ele tem, na ordem em que se lê', () => {
    const campos = { t2: 'Embaixo', t1: 'Em cima\nem duas linhas' }
    const cs = camposDeTexto('lv', campos)
    expect(cs.map((c) => [c.id, c.valor])).toEqual([['t1', 'Em cima\nem duas linhas'], ['t2', 'Embaixo']])
    expect(comTexto('lv', campos, cs[1], 'Outro')).toEqual({ t1: 'Em cima\nem duas linhas', t2: 'Outro' })
  })
  it('a palavra destacada e a rede não são textos soltos', () => {
    expect(camposDeTexto('hl', { texto: 'Uma frase', destaque: 'frase' }).map((c) => c.id)).toEqual(['texto'])
    expect(camposDeTexto('so', { nome: '@canal', texto: 'Siga', rotulo: 'Instagram' }).map((c) => c.id)).toEqual(['nome', 'texto'])
  })
  it('trocar uma linha não mexe nas outras; vazia, ela sai da lista no fim', () => {
    const campos = { titulo: 'T', itens: 'Um\nDois\nTrês' }
    const c = camposDeTexto('ls', campos)[2]
    expect(comTexto('ls', campos, c, 'Dois\ne meio').itens).toBe('Um\nDois e meio\nTrês')
    expect(semLinhasVazias(comTexto('ls', campos, c, '')).itens).toBe('Um\nTrês')
    expect(semLinhasVazias(campos)).toBe(campos)
  })
  it('o Lettering continua com uma palavra só', () => {
    const [c] = camposDeTexto('let', { texto: 'Foco' })
    expect(comTexto('let', { texto: 'Foco' }, c, 'Cria').texto).toBe('Cria')
    expect(comTexto('let', { texto: 'Foco' }, c, 'a criatividade de hoje').texto).not.toMatch(/\s/)
  })
  it('as palavras do desenho entram no fim: trocadas, ficam nos campos com um #; iguais à de sempre, saem deles', () => {
    const fixas = new Map([['Seguir', 'Seguir'], ['@texto', 'Palavra']])
    const campos = { nome: '@canal', texto: '' }
    const cs = camposDeTexto('so', campos, fixas)
    const seg = cs.find((c) => c.id === '#Seguir')!
    expect(seg).toMatchObject({ valor: 'Seguir', padrao: 'Seguir', doDesenho: true })
    expect(cs.find((c) => c.id === 'texto')?.padrao).toBe('Palavra')
    const novo = comTexto('so', campos, seg, 'Vem comigo')
    expect(novo['#Seguir']).toBe('Vem comigo')
    expect(camposDeTexto('so', novo, fixas).find((c) => c.id === '#Seguir')?.valor).toBe('Vem comigo')
    expect(comTexto('so', novo, seg, 'Seguir')).toEqual(campos)
    // (vazia = a pessoa a tirou)
    expect(comTexto('so', campos, seg, '')['#Seguir']).toBe('')
  })
  it('procura o que aparece: o texto, o que está no lugar do vazio e, num número, o que ele ainda conta', () => {
    const a = alvosDe(camposDeTexto('nb', { numero: '85%', legenda: '' }, new Map([['@legenda', 'algo']])))
    expect(a).toEqual([{ id: 'numero', s: '85%', sobra: true }, { id: 'legenda', s: 'algo', sobra: false }])
  })
})
describe('os textos da abertura e do encerramento', () => {
  it('o título, o menor e as palavras do modelo', () => {
    const m = { titulo: 'Meu vídeo', sub: '', trocas: { PLAY: 'VAI' } }
    const cs = camposDaVinheta(true, m, new Map([['PLAY', 'PLAY'], ['SP', 'SP']]))
    expect(cs.map((c) => [c.id, c.nome, c.valor])).toEqual([['titulo', 'Título', 'Meu vídeo'], ['sub', 'Subtítulo', ''], ['#PLAY', 'Texto do template', 'VAI'], ['#SP', 'Texto do template', 'SP']])
    expect(modeloComTexto(m, cs[0], 'Outro')).toEqual({ titulo: 'Outro' })
    expect(modeloComTexto(m, cs[3], 'LP')).toEqual({ trocas: { PLAY: 'VAI', SP: 'LP' } })
    expect(modeloComTexto(m, cs[2], 'PLAY')).toEqual({ trocas: undefined })
    expect(camposDaVinheta(false, m)[0].nome).toBe('Chamada')
  })
})
