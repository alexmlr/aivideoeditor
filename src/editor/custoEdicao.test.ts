import { describe, expect, it } from 'vitest'
import { ligada, ligar, planoPadrao, type OpcoesEdicao, type ParteEdicao, type PlanoEdicao } from '../core/edicaoIA'
import { cabeEm, contaDosMotions, custoDe, custoMotions, custoTotal, encaixar, midiasQueCabem, motorDoNivel, niveis, paraCima, usdMidia, type ContaVideo } from './custoEdicao'

const OP: OpcoesEdicao = {
  audio: ['auto'], climas: ['calma', 'inspiradora', 'animada'], abre: ['cinetica'], fecha: ['inscreva'], climasAbre: ['elegante'],
  estilosMidia: ['realista'], templates: ['impacto'], legendas: ['palavra', 'classica'], miniaturas: ['impacto'],
}
const V: ContaVideo = {
  dur: 240, vertical: false, letras: 3400, falas: 40, motions: 0, transcrever: 0.0167, decupar: 0.07, voz: 0.5, trilha: 0.15,
  motores: { imagem: 'nano-banana-3', video: 'kling-3-turbo', miniatura: 'nano-banana-3' },
}
const P = planoPadrao(OP, V)
const comVideos: PlanoEdicao = { ...P, midias: { ...P.midias, tipo: 'video', n: 6 } }

describe('custoDe', () => {
  it('o que está desligado e o que roda no computador não custam', () => {
    for (const k of ['encerramento', 'legendas'] as const) expect(custoDe(k, P, V).max).toBe(0)
    for (const k of ['trilha', 'midias', 'motions', 'miniatura', 'abertura', 'voz'] as const) {
      expect(custoDe(k, P, V).max).toBeGreaterThan(0)
      expect(custoDe(k, ligar(P, k, false), V)).toEqual({ usd: 0, max: 0 })
    }
  })
  it('a voz "se precisar" não entra no provável, mas fica reservada', () => {
    expect(custoDe('voz', P, V)).toEqual({ usd: 0, max: 0.5 })
    expect(custoDe('voz', { ...P, audio: { estilo: 'auto', voz: 'sempre' } }, V)).toEqual({ usd: 0.5, max: 0.5 })
  })
  it('com o título dado, a abertura é de graça', () => {
    expect(custoDe('abertura', { ...P, abertura: { ...P.abertura, titulo: 'Oi' } }, V).max).toBe(0)
  })
  it('as mídias da pessoa: só custa a IA escolher o momento das curtas', () => {
    const uma = (id: string, dur: number) => ({ id, nome: id, video: dur > 0, dur, vertical: false })
    const v: ContaVideo = { ...V, minhas: (ids) => ids.map((id) => uma(id, id.startsWith('jogo') ? 900 : 0)) }
    const com = (ids: string[], cobrir = false): PlanoEdicao => ({ ...P, minhas: { usar: true, ids, cobrir } })
    const [duas, trinta] = [com(['a', 'b']), com(Array.from({ length: 30 }, (_, i) => 'f' + i))].map((p) => custoDe('minhas', p, v).max)
    expect(duas).toBeGreaterThan(0)
    expect(trinta).toBeGreaterThan(duas)
    // (uma partida inteira cobre o vídeo sem perguntar nada a ninguém)
    expect(custoDe('minhas', com(['jogo1'], true), v).max).toBe(0)
    expect(custoDe('minhas', com([]), v).max).toBe(0)
    expect(custoDe('minhas', ligar(com(['a']), 'minhas', false), v).max).toBe(0)
  })
  it('os momentos de impacto: mais motions e um guia maior; só eles, menos que tudo', () => {
    const com = { ...P, motions: { ...P.motions, impacto: true } }
    expect([P, com].map((p) => contaDosMotions(p, V).alvo)).toEqual([12, 17])
    expect(contaDosMotions(com, { ...V, motions: 14, cenas: 2 })).toMatchObject({ alvo: 4, im: { n: 3 } })
    expect(custoDe('motions', com, V).max).toBeGreaterThan(custoDe('motions', P, V).max)
    expect(custoMotions(com, V, true).max).toBeLessThan(custoDe('motions', P, V).max)
    // (as cenas de que ela gosta deixam o pedido menor; com todas já no vídeo, não há pedido)
    expect(custoMotions(com, { ...V, gosto: ['xn'] }).max).toBeLessThan(custoMotions(com, V).max)
    expect(custoMotions(com, { ...V, motions: 5, cenas: 5 }, true).max).toBe(0)
  })
  it('já transcrito e decupado: os cortes não custam', () => {
    expect(custoDe('cortes', P, { ...V, transcrever: 0, decupar: 0 })).toEqual({ usd: 0, max: 0 })
  })
  it('o template do vídeo de referência só custa com os motions ligados', () => {
    const q = { ...P, motions: { ...P.motions, doModelo: true } }
    expect(custoDe('template', q, V).max).toBeGreaterThan(0)
    expect(custoDe('template', ligar(q, 'motions', false), V).max).toBe(0)
  })
})

describe('motorDoNivel', () => {
  it('o do meio é o da pessoa; os outros, um mais barato e um melhor', () => {
    const m = (nivel: 'economico' | 'padrao' | 'melhor') => motorDoNivel({ tipo: 'video', nivel }, V.motores)
    expect([m('economico'), m('padrao'), m('melhor')]).toEqual(['pixverse-v6', 'kling-3-turbo', 'seedance-2-5'])
  })
  it('quem já usa o mais barato (ou um mais caro) continua com o dele', () => {
    expect(motorDoNivel({ tipo: 'imagem', nivel: 'economico' }, { ...V.motores, imagem: 'muse-image' })).toBe('muse-image')
    expect(motorDoNivel({ tipo: 'imagem', nivel: 'melhor' }, { ...V.motores, imagem: 'soul-cinema' })).toBe('soul-cinema')
  })
  it('o nível mais barato nunca custa mais', () => {
    for (const tipo of ['imagem', 'video'] as const) {
      const [a, b, c] = (['economico', 'padrao', 'melhor'] as const).map((nivel) => usdMidia({ tipo, nivel }, V))
      expect(a).toBeLessThanOrEqual(b)
      expect(b).toBeLessThanOrEqual(c)
    }
  })
})

describe('midiasQueCabem', () => {
  const cabe = (usd: number) => midiasQueCabem(comVideos.midias, V, usd)
  it('com folga, fica como a IA pediu', () => expect(cabe(9)).toEqual(comVideos.midias))
  it('menos dinheiro: poucas a menos, depois um motor mais barato, depois imagens', () => {
    expect(cabe(1.6)).toMatchObject({ tipo: 'video', nivel: 'padrao', n: 5 })
    expect(cabe(0.7)).toMatchObject({ tipo: 'video', nivel: 'economico', n: 6 })
    expect(cabe(0.4)).toMatchObject({ tipo: 'imagem', nivel: 'padrao' })
    expect(cabe(0.12)).toMatchObject({ tipo: 'imagem', nivel: 'economico' })
    expect(cabe(0.01)).toBeNull()
  })
  it('nunca passa do valor', () => {
    for (let usd = 0; usd < 4; usd += 0.037) {
      const m = cabe(usd)
      if (m) expect(cabeEm(custoDe('midias', { ...comVideos, midias: m }, V), usd)).toBe(true)
    }
  })
})

it('antes de ficar sem motions, o vídeo fica sem os momentos de impacto', () => {
  const com: PlanoEdicao = { ...P, prioridade: ['motions', ...P.prioridade.filter((k) => k !== 'motions')], motions: { ...P.motions, impacto: true } }
  const [cortes, sem] = [custoDe('cortes', P, V).max, custoDe('motions', P, V).max]
  const e = encaixar(com, V, cortes + sem + 0.001)
  expect(e.plano.motions).toMatchObject({ usar: true, impacto: false })
  expect(e.ajustes).toContainEqual({ k: 'motions', txt: 'sem os momentos de impacto' })
  expect(encaixar(com, V, cortes + sem - 0.001).plano.motions.usar).toBe(false)
  expect(encaixar(com, V, 9).plano.motions).toMatchObject({ usar: true, impacto: true })
})

describe('encaixar', () => {
  it('com o valor do plano inteiro, nada muda', () => {
    const e = encaixar(comVideos, V, custoTotal(comVideos, V).max)
    expect(e).toMatchObject({ plano: comVideos, ajustes: [], cabe: true })
  })
  it('nunca passa do valor autorizado, com qualquer valor e qualquer ordem', () => {
    const ordens: ParteEdicao[][] = [P.prioridade, [...P.prioridade].reverse(), ['midias', 'voz', 'trilha', 'miniatura', 'abertura', 'motions', 'legendas', 'encerramento']]
    const cortes = custoDe('cortes', P, V).max
    for (const prioridade of ordens)
      for (let usd = cortes; usd < 5; usd += 0.043) {
        const e = encaixar({ ...comVideos, prioridade, motions: { ...P.motions, doModelo: true } }, V, usd)
        expect(e.cabe).toBe(true)
        expect(e.conta.max).toBeLessThanOrEqual(usd + 1e-6)
      }
  })
  it('sem lugar para o título escrito pela IA, a abertura fica, de graça', () => {
    const e = encaixar({ ...P, prioridade: ['motions', 'midias', 'trilha', 'voz', 'miniatura', 'legendas', 'encerramento', 'abertura'] }, V, custoDe('cortes', P, V).max)
    expect(ligada(e.plano, 'abertura')).toBe(true)
    expect(e.escreveTitulo).toBe(false)
    expect(e.conta).toEqual(custoDe('cortes', P, V))
    expect(encaixar(P, V, 99).escreveTitulo).toBe(true)
  })
  it('nem os cortes cabem', () => {
    const e = encaixar(P, V, 0.05)
    expect(e.cabe).toBe(false)
    for (const k of ['voz', 'trilha', 'midias', 'motions', 'miniatura'] as const) expect(ligada(e.plano, k)).toBe(false)
  })
  it('sem nada autorizado, o que é de graça continua', () => {
    const e = encaixar(P, { ...V, transcrever: 0, decupar: 0 }, 0)
    expect(e.cabe).toBe(true)
    expect(ligada(e.plano, 'abertura') && ligada(e.plano, 'encerramento')).toBe(true)
    expect(ligada(e.plano, 'motions') || ligada(e.plano, 'midias')).toBe(false)
  })
  it('o que mais importa fica; o que vem no fim da ordem sai primeiro', () => {
    const so = (prioridade: ParteEdicao[]) => encaixar({ ...P, prioridade: [...prioridade, ...P.prioridade.filter((k) => !prioridade.includes(k))] }, V, 0.45).plano
    expect(ligada(so(['trilha']), 'trilha')).toBe(true)
    expect(ligada(so(['motions', 'midias', 'abertura', 'miniatura']), 'trilha')).toBe(false)
  })
  it('a voz "se precisar" não tira do vídeo o que vai entrar com certeza, mesmo no alto da ordem', () => {
    const prioridade: ParteEdicao[] = ['voz', 'legendas', 'motions', 'midias', 'encerramento', 'trilha', 'miniatura', 'abertura']
    const usd = custoDe('cortes', P, V).max + custoDe('motions', P, V).max + 0.45
    const so = (voz: PlanoEdicao['audio']['voz']) => encaixar({ ...P, prioridade, audio: { estilo: 'auto', voz } }, V, usd).plano
    expect([ligada(so('precisa'), 'voz'), ligada(so('precisa'), 'motions'), so('precisa').midias.usar]).toEqual([false, true, true])
    // (a pessoa contou que há barulho: aí ela vem na ordem que a IA deu)
    expect([ligada(so('sempre'), 'voz'), ligada(so('sempre'), 'motions')]).toEqual([true, false])
    // com folga, ela também fica reservada
    expect(ligada(encaixar({ ...P, prioridade }, V, 9).plano, 'voz')).toBe(true)
  })
  it('as mídias que vêm antes guardam o mínimo delas', () => {
    const e = encaixar({ ...P, prioridade: ['midias', 'voz', 'trilha', 'motions', 'miniatura', 'abertura', 'legendas', 'encerramento'] }, V, custoDe('cortes', P, V).max + 0.5)
    expect(e.plano.midias.usar).toBe(true)
    expect(ligada(e.plano, 'voz')).toBe(false)
  })
  it('o que já está no vídeo não guarda valor nem muda: o resto usa tudo', () => {
    const v: ContaVideo = { ...V, transcrever: 0, decupar: 0, feito: ['midias', 'trilha', 'voz', 'abertura'] }
    const doModelo: PlanoEdicao = { ...comVideos, motions: { ...P.motions, doModelo: true } }
    const usd = custoTotal(doModelo, v).max
    expect(usd).toBeCloseTo(custoDe('motions', doModelo, V).max + custoDe('template', doModelo, V).max + custoDe('miniatura', doModelo, V).max)
    expect(encaixar(doModelo, v, usd)).toMatchObject({ plano: doModelo, ajustes: [] })
    // (os motions já feitos: o template também não é criado de novo)
    expect(custoTotal(doModelo, { ...v, feito: [...v.feito!, 'motions', 'miniatura'] }).max).toBe(0)
  })
  it('conta o que mudou', () => {
    const e = encaixar(comVideos, V, 1)
    expect(e.ajustes.find((a) => a.k === 'midias')?.txt).toMatch(/ no lugar de 6 vídeos$/)
  })
})

describe('os valores sugeridos', () => {
  const reais = paraCima(5.74, 0.5)
  it('sobem, e o maior paga o plano inteiro', () => {
    const n = niveis(comVideos, V, reais)
    expect(n.map((x) => x.id)).toEqual(['essencial', 'equilibrado', 'completo'])
    expect(n[0].usd).toBeLessThan(n[1].usd)
    expect(n[1].usd).toBeLessThan(n[2].usd)
    // (o menor valor paga os cortes e os motions, qualquer que seja a ordem)
    const vozAntes: PlanoEdicao = { ...comVideos, prioridade: ['voz', ...comVideos.prioridade.filter((k) => k !== 'voz')] }
    expect(ligada(encaixar(vozAntes, V, n[0].usd).plano, 'motions')).toBe(true)
    expect(encaixar(comVideos, V, n[2].usd).ajustes).toEqual([])
    expect(encaixar(comVideos, V, n[0].usd).cabe).toBe(true)
  })
  it('um plano barato não vira três valores iguais', () => {
    const p = (['voz', 'trilha', 'midias', 'miniatura', 'abertura'] as const).reduce((a, k) => ligar(a, k, false), P)
    expect(niveis(p, V, reais).map((x) => x.id)).toEqual(['completo'])
  })
  it('arredonda para cima, na moeda de quem vê', () => {
    expect([0, 0.1, 0.5, 1, 1.5, 3, 5, 9, 20].map((usd) => +(reais(usd) * 5.74).toFixed(2))).toEqual([0, 1, 3, 6, 9, 18, 30, 60, 120])
    const creditos = paraCima(172, 10)
    expect([0.01, 0.4, 1, 3].map((usd) => Math.round(creditos(usd) * 172))).toEqual([10, 70, 180, 600])
  })
})
