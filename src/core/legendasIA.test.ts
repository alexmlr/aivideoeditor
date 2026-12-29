import { describe, expect, it } from 'vitest'
import { acharCorrecoes, agruparPropostas, aplicarCorrecoes, aplicarDestaques, aplicarQuebras, emLotes, falasTexto, lerQuebras, marcaTexto, temDestaques, temQuebras, tirarDestaques, tirarQuebras, umEmoji } from './legendasIA'
import { refazTempos } from './cortes'
import type { Fala, ItemRoteiro } from './tipos'

/** Uma fala: "|" = pausa de 0,5 s; "-" na frente da palavra = cortada. */
let uid = 0
function fala(s: string, em = 0): Fala {
  let t = em
  const words = s.split(' ').map((x) => {
    if (x.startsWith('|')) t += 0.5
    const p = x.replace(/^\|/, '')
    const w = { t: p.replace(/^-/, ''), s: t, e: t + 0.3, cut: p.startsWith('-') }
    t += 0.35
    return w
  })
  return refazTempos({ type: 'row', uid: ++uid, cut: false, start: em, end: t, words } as Fala)
}
const textos = (items: ItemRoteiro[]) => items.map((x) => (x.type === 'row' ? x.t : ''))

describe('falas para a IA', () => {
  it('só as que ficaram, com as palavras mantidas, numeradas', () => {
    const items: ItemRoteiro[] = [{ type: 'band', name: 'Bloco' }, fala('Olá, -então pessoal.'), { ...fala('Corta isto.', 5), cut: true }, fala('Vamos lá.', 9)]
    const fs = falasTexto(items)
    expect(fs.map((f) => [f.n, f.i, f.t])).toEqual([[1, 1, 'Olá, pessoal.'], [2, 3, 'Vamos lá.']])
    expect(fs[0].ks).toEqual([0, 2])
  })
  it('com as pausas, para as quebras', () => {
    expect(falasTexto([fala('Olá, pessoal. |Hoje sim.')], true)[0].t).toBe('Olá, pessoal. ‹0,6› Hoje sim.')
  })
  it('os lotes não partem uma fala', () => {
    const l = [{ t: 'a'.repeat(60) }, { t: 'b'.repeat(60) }, { t: 'c'.repeat(200) }, { t: 'd' }]
    expect(emLotes(l, 130).map((x) => x.length)).toEqual([2, 1, 1])
    expect(emLotes([], 10)).toEqual([])
  })
})

describe('revisar', () => {
  const items = () => [fala('O rochin canri é da |toyota hoje.'), fala('Fala o rochin canri de novo.', 6)] as ItemRoteiro[]
  it('acha, agrupa e escreve no roteiro, com o mesmo som', () => {
    const its = items()
    const ps = acharCorrecoes(its, falasTexto(its), [
      { fala: 1, de: 'rochin canri', para: 'Hoshin Kanri', tipo: 'nome' },
      { fala: 1, de: 'toyota', para: 'Toyota', tipo: 'nome' },
      { fala: 2, de: 'rochin canri', para: 'Hoshin Kanri', tipo: 'nome' },
    ])
    expect(agruparPropostas(ps).map((g) => [g.de, g.para, g.ids.length])).toEqual([['rochin canri', 'Hoshin Kanri', 2], ['toyota', 'Toyota', 1]])
    const { items: novos, mudou } = aplicarCorrecoes(its, ps)
    expect(textos(novos)).toEqual(['O Hoshin Kanri é da Toyota hoje.', 'Fala o Hoshin Kanri de novo.'])
    expect(mudou).toEqual([])
    const [a, b] = [(its[0] as Fala).words!, (novos[0] as Fala).words!]
    expect(b.map((w) => [w.s, w.e])).toEqual(a.map((w) => [w.s, w.e]))
  })
  it('mais ou menos palavras: dividem o tempo do trecho, e quem guarda posições é avisado', () => {
    const its = [{ ...fala('Use o chat gpt cinco hoje.'), sel: [2, 5] }] as ItemRoteiro[]
    const ps = acharCorrecoes(its, falasTexto(its), [{ fala: 1, de: 'chat gpt cinco', para: 'ChatGPT-5', tipo: 'termo' }])
    const r = aplicarCorrecoes(its, ps)
    const f = r.items[0] as Fala
    expect(f.t).toBe('Use o ChatGPT-5 hoje.')
    expect([f.words![2].s, f.words![2].e]).toEqual([(its[0] as Fala).words![2].s, (its[0] as Fala).words![4].e])
    expect(r.mudou).toEqual([{ uid: (its[0] as Fala).uid, de: 2, ate: 4, novas: 1 }])
    expect(f.sel).toEqual([2, 3])
  })
  it('com outra conta de palavras, as quebras e o emoji ficam no mesmo ponto da frase', () => {
    const marcada = (t: string, qs: number[], em: Record<number, string> = {}) => {
      const f = fala(t)
      return [{ ...f, words: f.words!.map((w, k) => ({ ...w, q: qs[k], ...(em[k] && { em: em[k] }) })) }] as ItemRoteiro[]
    }
    const corrige = (its: ItemRoteiro[], de: string, para: string) =>
      (aplicarCorrecoes(its, acharCorrecoes(its, falasTexto(its), [{ fala: 1, de, para, tipo: 'termo' }])).items[0] as Fala).words!.map((w) => [w.t, w.q, w.em])
    // duas viram uma: a quebra que vinha depois delas continua lá
    expect(corrige(marcada('preste a tensão em você', [0, 0, 1, 0, 2], { 2: '👀' }), 'a tensão', 'atenção')).toEqual([
      ['preste', 0, undefined], ['atenção', 1, '👀'], ['em', 0, undefined], ['você', 2, undefined],
    ])
    // uma vira duas
    expect(corrige(marcada('fala derrepente e sai', [0, 2, 0, 2]), 'derrepente', 'de repente').map((w) => w[1])).toEqual([0, 0, 2, 0, 2])
    // a do meio das três fica entre as duas novas
    expect(corrige(marcada('no rochin can ri hoje', [0, 1, 0, 0, 2]), 'rochin can ri', 'Hoshin Kanri').map((w) => w[1])).toEqual([0, 0, 0, 2])
    expect(corrige(marcada('no rochin can ri hoje', [0, 0, 1, 0, 2]), 'rochin can ri', 'Hoshin Kanri').map((w) => w[1])).toEqual([0, 1, 0, 2])
    // sem marcas (quebra automática), continua sem
    const solta = [fala('preste a tensão em você')] as ItemRoteiro[]
    expect(corrige(solta, 'a tensão', 'atenção').every((w) => w[1] === undefined)).toBe(true)
  })
  it('ignora o que a IA não copiou certo, o que não muda nada e o que caiu em cima de outra', () => {
    const its = items()
    const ps = acharCorrecoes(its, falasTexto(its), [
      { fala: 1, de: 'palavra que não existe', para: 'x', tipo: 'nome' },
      { fala: 9, de: 'toyota', para: 'Toyota', tipo: 'nome' },
      { fala: 2, de: 'novo.', para: 'novo.', tipo: 'pontuacao' },
      { fala: 2, de: 'novo', para: 'novo.', tipo: 'pontuacao' },
      { fala: 1, de: 'da toyota', para: 'da Toyota', tipo: 'nome' },
      { fala: 1, de: 'toyota hoje.', para: 'Toyota, hoje.', tipo: 'pontuacao' },
    ])
    expect(ps.map((p) => p.para)).toEqual(['Toyota'])
  })
  it('das palavras vizinhas fica só o que muda, e as iguais se juntam numa linha', () => {
    const its = [fala('Que a naike representa, bom posissionamento ajuda.'), fala('A naike, ela sabe. Isso muda tudo hoje', 6)] as ItemRoteiro[]
    const ps = acharCorrecoes(its, falasTexto(its), [
      { fala: 1, de: 'a naike representa,', para: 'a Nike representa,', tipo: 'nome' },
      { fala: 1, de: 'bom posissionamento', para: 'bom posicionamento', tipo: 'termo' },
      { fala: 2, de: 'A naike, ela', para: 'A Nike, ela', tipo: 'nome' },
      { fala: 2, de: 'sabe. Isso muda tudo hoje', para: 'sabe. Isso muda tudo, hoje', tipo: 'pontuacao' },
    ])
    expect(ps.map((p) => [p.de, p.para])).toEqual([['naike', 'Nike'], ['posissionamento', 'posicionamento'], ['naike,', 'Nike,'], ['muda tudo hoje', 'muda tudo, hoje']])
    expect(agruparPropostas(ps).map((g) => [g.de, g.para, g.ids.length])).toEqual([['naike', 'Nike', 2], ['posissionamento', 'posicionamento', 1], ['muda tudo hoje', 'muda tudo, hoje', 1]])
    expect(textos(aplicarCorrecoes(its, ps).items)).toEqual(['Que a Nike representa, bom posicionamento ajuda.', 'A Nike, ela sabe. Isso muda tudo, hoje'])
  })
  it('palavra a mais ou a menos entre vizinhas iguais', () => {
    const its = [fala('Eu fui casa dela.'), fala('O o carro novo.', 6)] as ItemRoteiro[]
    const ps = acharCorrecoes(its, falasTexto(its), [
      { fala: 1, de: 'fui casa dela.', para: 'fui à casa dela.', tipo: 'termo' },
      { fala: 2, de: 'O o carro', para: 'O carro', tipo: 'termo' },
    ])
    expect(textos(aplicarCorrecoes(its, ps).items)).toEqual(['Eu fui à casa dela.', 'O carro novo.'])
    expect(ps[0].ks).toEqual([2])
  })
  it('a fala que mudou depois do pedido fica como está', () => {
    const its = items()
    const fs = falasTexto(its)
    const ps = acharCorrecoes(its, fs, [{ fala: 1, de: 'toyota', para: 'Toyota', tipo: 'nome' }])
    const mexida = [{ ...(its[0] as Fala), words: (its[0] as Fala).words!.map((w) => (w.t === 'toyota' ? { ...w, t: 'honda' } : w)) }, its[1]] as ItemRoteiro[]
    expect(textos(aplicarCorrecoes(mexida, ps).items)[0]).toBe('O rochin canri é da honda hoje.')
    // quebrada no meio: os números das palavras já não valem
    const quebrada = [{ ...(its[0] as Fala), words: (its[0] as Fala).words!.slice(0, 3) }, its[1]] as ItemRoteiro[]
    expect(acharCorrecoes(quebrada, fs, [{ fala: 1, de: 'rochin', para: 'Hoshin', tipo: 'nome' }])).toEqual([])
  })
})

describe('quebra de linha', () => {
  const ps = 'Aberto 24/7 para você e a sua equipe.'.split(' ')
  it('lê as marcas entre as palavras, coladas ou não', () => {
    expect(lerQuebras(ps, 'Aberto 24/7 | para você / e a sua equipe.')).toEqual([0, 2, 0, 1, 0, 0, 0, 2])
    expect(lerQuebras(ps, '| Aberto 24/7| para /você ‹0,8› | e a sua equipe. |')).toEqual([0, 2, 1, 2, 0, 0, 0, 2])
    expect(lerQuebras(ps, ps.join(' '))).toEqual([0, 0, 0, 0, 0, 0, 0, 2])
    // a legenda nova vale mais que a linha nova
    expect(lerQuebras(['Sim,', 'claro.'], 'Sim, / | claro.')).toEqual([2, 2])
  })
  it('a IA pulou, juntou ou corrigiu uma palavra: as marcas continuam no lugar', () => {
    expect(lerQuebras(ps, 'Aberto 24/7 | para você / e sua equipe.')).toEqual([0, 2, 0, 1, 0, 0, 0, 2])
    expect(lerQuebras(ps, 'Aberto 24 / 7 | para você | e a sua equipe.')).toEqual([2, 0, 0, 2, 0, 0, 0, 2])
    expect(lerQuebras(ps, 'Aberto 24/7 | pra você / e a sua equipe.')).toEqual([0, 2, 0, 1, 0, 0, 0, 2])
  })
  it('o que não é esta fala não vale', () => {
    expect(lerQuebras(ps, 'Outra fala | bem diferente desta aqui, viu?')).toBe(null)
    expect(lerQuebras(ps, '')).toBe(null)
    expect(lerQuebras(ps, undefined as never)).toBe(null)
  })
  it('fica nas palavras, pula as cortadas e sai toda de uma vez', () => {
    const its = [fala('Olá, -é pessoal. Hoje eu mostro.')] as ItemRoteiro[]
    const fs = falasTexto(its, true)
    const r = aplicarQuebras(its, fs, [{ n: 1, t: 'Olá, pessoal. | Hoje / eu mostro.' }, { n: 9, t: 'x' }])
    expect(r.n).toBe(1)
    expect((r.items[0] as Fala).words!.map((w) => w.q)).toEqual([0, undefined, 2, 1, 0, 2])
    expect(temQuebras(r.items)).toBe(true)
    expect(tirarQuebras(r.items)).toEqual(its)
    expect(temQuebras(its)).toBe(false)
    // sem nada para tirar, o roteiro é o mesmo (não vira um passo do desfazer)
    expect(tirarQuebras(its)[0]).toBe(its[0])
  })
  it('a fala que voltou diferente continua na quebra automática', () => {
    const its = [fala('Olá, pessoal.'), fala('Hoje eu mostro tudo.', 5)] as ItemRoteiro[]
    const r = aplicarQuebras(its, falasTexto(its, true), [{ n: 1, t: 'Nada a ver com isto' }, { n: 2, t: 'Hoje eu | mostro tudo.' }])
    expect([r.n, temQuebras([r.items[0]]), temQuebras([r.items[1]])]).toEqual([1, false, true])
  })
})

describe('palavras-chave e emojis', () => {
  const its = [fala('A pior coisa é perder o vídeo.'), fala('Salve sempre, salve cedo.', 5)] as ItemRoteiro[]
  const lista = [
    { fala: 1, palavras: ['perder o vídeo'], emoji: '⚠️', depois: 'vídeo' },
    { fala: 2, palavras: ['Salve', 'salve'], emoji: 'texto', depois: '' },
  ]
  it('acende as palavras e põe o emoji depois da certa', () => {
    const r = aplicarDestaques(its, falasTexto(its), lista, { chave: true, emojis: true })
    expect((r.items[0] as Fala).words!.map((w) => !!w.f)).toEqual([false, false, false, false, true, true, true])
    expect((r.items[0] as Fala).words![6].em).toBe('⚠\uFE0F')
    expect((r.items[1] as Fala).words!.map((w) => !!w.f)).toEqual([true, false, true, false])
    expect([r.n, r.emojis]).toEqual([3, 1])
    expect(tirarDestaques(r.items)).toEqual(its)
    expect(temDestaques(r.items)).toBe(true)
  })
  it('só o que a pessoa pediu', () => {
    const r = aplicarDestaques(its, falasTexto(its), lista, { chave: false, emojis: true })
    expect((r.items[0] as Fala).words!.some((w) => w.f)).toBe(false)
    expect(r.emojis).toBe(1)
  })
  it('um emoji só', () => {
    expect([umEmoji('🚀🚀'), umEmoji('ideia 💡'), umEmoji('oi'), umEmoji('7')]).toEqual(['🚀', '💡', '', ''])
  })
  it('sempre o colorido: os que também existem como letra ganham a marca', () => {
    expect([umEmoji('⚠'), umEmoji('⚠\uFE0F'), umEmoji('❤'), umEmoji('✅'), umEmoji('⏰')]).toEqual(['⚠\uFE0F', '⚠\uFE0F', '❤\uFE0F', '✅', '⏰'])
  })
})

it('a marca do texto muda quando ele muda', () => {
  expect(marcaTexto('abc')).toBe(marcaTexto('abc'))
  expect(marcaTexto('abc')).not.toBe(marcaTexto('abd'))
})
