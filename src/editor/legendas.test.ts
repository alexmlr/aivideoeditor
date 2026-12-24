import { describe, expect, it } from 'vitest'
import type { ItemRoteiro } from '../core/tipos'
import { blocosLegenda, emLinhas, forcaCorte, gruposLetra, jeitoCorte, LEG_PADRAO, largLegenda, letrasPorLinha, type CfgLeg } from './legendas'

/** Palavras com tempo: cada uma dura 0,3 s; "|" antes de uma palavra = pausa de 0,8 s antes dela. */
const fala = (s: string) => {
  let t = 0
  return s.split(' ').map((x) => {
    if (x.startsWith('|')) {
      t += 0.8
      x = x.slice(1)
    }
    const w = { t: x, s: t, e: t + 0.3 }
    t += 0.35
    return w
  })
}
const ws = (s: string) => s.split(' ').map((t) => ({ t }))
const txt = (ls: { t: string }[][]) => ls.map((l) => l.map((w) => w.t).join(' '))

describe('forcaCorte', () => {
  it('fim de frase 2, vírgula 1, nada 0, pausa longa soma', () => {
    const f = fala('Olá, tudo bem? Vamos |lá agora')
    expect(forcaCorte(f, 0)).toBe(1)
    expect(forcaCorte(f, 1)).toBe(0)
    expect(forcaCorte(f, 2)).toBe(2)
    expect(forcaCorte(f, 3)).toBe(2.5)
    expect(forcaCorte(f, 5)).toBe(3)
  })
})

describe('jeitoCorte', () => {
  it('+1 antes de conjunção, −1 depois de palavra presa', () => {
    const f = ws('metas audaciosas se essas de casa')
    expect(jeitoCorte(f, 1)).toBe(1)
    expect(jeitoCorte(f, 2)).toBe(-1)
    expect(jeitoCorte(f, 0)).toBe(0)
    expect(jeitoCorte(f, 4)).toBe(-1)
  })
})

describe('emLinhas', () => {
  it('prefere quebrar depois da vírgula a ficar só equilibrado', () => {
    const l = emLinhas(fala('Quanto mais genérica é a sua comunicação, mais fácil é ser ignorado'), 42)
    expect(txt(l)).toEqual(['Quanto mais genérica é a sua comunicação,', 'mais fácil é ser ignorado'])
  })
  it('sem pontuação, fica a mais equilibrada', () => {
    expect(txt(emLinhas(fala('um dois três quatro cinco seis sete oito nove dez onze doze treze'), 42))).toEqual([
      'um dois três quatro cinco seis',
      'sete oito nove dez onze doze treze',
    ])
  })
})

describe('blocosLegenda', () => {
  const item = (s: string) => ({ type: 'row', uid: 1, t: s, cut: false, start: 0, end: 99, words: fala(s) }) as unknown as ItemRoteiro
  it('fecha o bloco numa pausa longa, mesmo curto', () => {
    const b = blocosLegenda([item('Olha só |isso aqui que eu trouxe')], 2)
    expect(b.map((x) => txt(x.l).join(' / '))).toEqual(['Olha só', 'isso aqui que eu trouxe'])
  })
  it('ao passar do tamanho, sem pontuação, quebra antes do "se" (não termina nele)', () => {
    const b = blocosLegenda([item('Na rotina de uma indústria, não adianta a alta gestão traçar metas audaciosas se essas diretrizes ficarem trancadas')], 2)
    expect(txt(b[0].l).join(' ')).toMatch(/audaciosas$/)
    expect(txt(b[1].l).join(' ')).toMatch(/^se essas/)
    expect(b.length).toBe(2)
  })
})

describe('gruposLetra (Letra a letra)', () => {
  it('até 4 palavras por linha e 2 linhas por grupo', () => {
    expect(gruposLetra(ws('a b c d e f g h i'))).toEqual([
      [
        [0, 1, 2, 3],
        [4, 5, 6, 7],
      ],
      [[8]],
    ])
  })
  it('passou de 25 caracteres, a palavra vai para a linha de baixo', () => {
    // "governança controle" = 19; + " sobre" = 25 (cabe); + " ações" passa
    expect(gruposLetra(ws('governança controle sobre ações melhoria'))).toEqual([
      [
        [0, 1, 2],
        [3, 4],
      ],
    ])
  })
  it('palavra maior que a linha fica sozinha', () => {
    expect(gruposLetra(ws('inconstitucionalissimamente sim'))).toEqual([[[0], [1]]])
  })
  it('fim de frase fecha o grupo; vírgula quebra a linha', () => {
    expect(gruposLetra(fala('Isso é muito importante. Quando você pensa, lembra de mim'))).toEqual([
      [[0, 1, 2, 3]],
      [
        [4, 5, 6],
        [7, 8, 9],
      ],
    ])
  })
  it('a linha não termina em palavra presa: ela desce junto', () => {
    // 'transformar eficiência em' = 25 (cabe), mas 'em' desce com 'resultado'
    expect(gruposLetra(ws('transformar eficiência em resultado real'))).toEqual([
      [
        [0, 1],
        [2, 3, 4],
      ],
    ])
  })
  it('pausa longa fecha o grupo', () => {
    expect(gruposLetra(fala('Muda Muri |Mura exige'))).toEqual([[[0, 1]], [[2, 3]]])
  })
})

describe('espaço da legenda', () => {
  const cfg = (p: Partial<CfgLeg>): CfgLeg => ({ ...LEG_PADRAO, on: true, ...p })
  it('no padrão, as mesmas letras por linha de antes, em pé ou deitado', () => {
    for (const v of [false, true]) {
      expect(letrasPorLinha(cfg({}), v)).toBe(42)
      expect(letrasPorLinha(cfg({ linhas: 1 }), v)).toBe(32)
      expect(letrasPorLinha(cfg({ estilo: 'letra' }), v)).toBe(25)
    }
    expect(largLegenda(cfg({}), true)).toBe(94)
  })
  it('mais estreito, menos letras; mais largo, mais; letra maior, menos', () => {
    const base = letrasPorLinha(cfg({ larg: 60 }), false)
    expect(letrasPorLinha(cfg({ larg: 40 }), false)).toBeLessThan(base)
    expect(letrasPorLinha(cfg({ larg: 90 }), false)).toBeGreaterThan(base)
    expect(letrasPorLinha(cfg({ larg: 60, tam: 150 }), false)).toBeLessThan(base)
  })
  it('a Letra a letra põe mais palavras numa linha mais larga', () => {
    expect(gruposLetra(ws('a b c d e f'), 40)).toEqual([[[0, 1, 2, 3, 4, 5]]])
    expect(gruposLetra(ws('governança controle sobre'), 14)).toEqual([[[0], [1, 2]]])
  })
})
