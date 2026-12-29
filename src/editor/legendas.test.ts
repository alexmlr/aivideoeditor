import { describe, expect, it } from 'vitest'
import type { Fala, ItemRoteiro } from '../core/tipos'
import { alturaLivre, blocosLegenda, emLinhas, encaixe, fontePx, forcaCorte, gruposLetra, jeitoCorte, LEG_PADRAO, largLegenda, larguraLetra, letrasDe, letrasPorLinha, limitesLegenda, tamanhoLegenda, type CaixaPct, type CfgLeg, type EstiloLeg } from './legendas'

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

/** Uma fala do roteiro com estas palavras. */
const item = (s: string) => ({ type: 'row', uid: 1, t: s, cut: false, start: 0, end: 99, words: fala(s) }) as unknown as ItemRoteiro

describe('as quebras escolhidas pela IA', () => {
  /** "/" = outra linha e "//" = outra legenda depois da palavra; "-" na frente = cortada. */
  const com = (s: string) => {
    const it = item(s.replace(/ \/\/?/g, '').replace(/ -/g, ' '))
    const ws = (it as Fala).words!
    let k = -1
    for (const x of s.split(' ')) {
      if (x === '/') ws[k].q = 1
      else if (x === '//') ws[k].q = 2
      else {
        k++
        ws[k].q = 0
        if (x.startsWith('-')) ws[k].cut = true
      }
    }
    return it
  }
  it('as linhas e as legendas são as dela', () => {
    expect(blocosLegenda([com('Olá, pessoal, / tudo bem? // Hoje eu mostro // como editar.')], 2).map((x) => txt(x.l))).toEqual([['Olá, pessoal,', 'tudo bem?'], ['Hoje eu mostro'], ['como editar.']])
  })
  it('com 1 linha por legenda, cada linha é uma legenda', () => {
    expect(blocosLegenda([com('Olá, pessoal, / tudo bem? // Hoje eu mostro')], 1).map((x) => txt(x.l))).toEqual([['Olá, pessoal,'], ['tudo bem?'], ['Hoje eu mostro']])
  })
  it('cortar a palavra da quebra não junta as legendas', () => {
    expect(blocosLegenda([com('Olá, -pessoal, // hoje eu mostro')], 2).map((x) => txt(x.l))).toEqual([['Olá,'], ['hoje eu mostro']])
  })
  it('a que não cabe mais no espaço da legenda é dividida de novo', () => {
    const bs = blocosLegenda([com('Hoje eu vou mostrar para vocês / como editar um vídeo bem rápido // e fácil')], 2, 16).map((x) => txt(x.l))
    expect(bs.flat().every((l) => l.length <= 16 * 1.15)).toBe(true)
    expect(bs[bs.length - 1]).toEqual(['e fácil'])
  })
  it('uma pausa longa no meio fecha a legenda (o que havia ali foi cortado)', () => {
    const it = com('Olá, pessoal, tudo bem?')
    const ws = (it as Fala).words!
    ws.slice(2).forEach((w) => ((w.s += 3), (w.e += 3)))
    expect(blocosLegenda([it], 2).map((x) => txt(x.l))).toEqual([['Olá, pessoal,'], ['tudo bem?']])
  })
  it('a palavra-chave e o emoji vão na legenda, e o emoji não estraga o fim da frase', () => {
    const it = item('Isso é muito importante. Agora vamos ver como isso funciona na prática.')
    const ws = (it as Fala).words!
    ws[3].f = true
    ws[3].em = '⚠'
    const bs = blocosLegenda([it], 2)
    expect(txt(bs[0].l)).toEqual(['Isso é muito importante. ⚠'])
    expect(bs[0].l[0][3]).toMatchObject({ t: 'importante. ⚠', f: true })
  })
})

describe('blocosLegenda', () => {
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
  it('um bloco só aceita a palavra se ainda der para dividir em duas linhas que cabem', () => {
    // 66 letras cabem em 2 × 33, mas toda divisão deixa uma linha com 35 ou mais
    const s = 'Mas quer saber por que algumas marcas parecem estar em todo lugar?'
    expect(blocosLegenda([item(s)], 2, 33).map((x) => txt(x.l))).toEqual([['Mas quer saber por que algumas', 'marcas parecem estar em todo lugar?']])
    const b = blocosLegenda([item(s)], 2, 29).map((x) => txt(x.l))
    expect(b.length).toBeGreaterThan(1)
    expect(b.flat().join(' ')).toBe(s)
    for (const l of b.flat()) expect(l.length).toBeLessThanOrEqual(31)
  })
  it('a palavra que termina a ideia não vai sozinha para o bloco seguinte', () => {
    const b = blocosLegenda([item('Mas quer saber por que algumas marcas parecem estar em todo lugar, enquanto outras passam completamente despercebidas?')], 2, 32)
    expect(b.map((x) => txt(x.l))).toEqual([
      ['Mas quer saber por que algumas', 'marcas parecem estar em todo lugar,'],
      ['enquanto outras passam', 'completamente despercebidas?'],
    ])
  })
  it('uma palavra mais comprida que a linha fica sozinha num bloco', () => {
    const b = blocosLegenda([item('Que |responsabilidade! É |nossa')], 2, 9)
    expect(b.map((x) => txt(x.l))).toEqual([['Que'], ['responsabilidade!'], ['É'], ['nossa']])
    expect(txt(emLinhas(fala('importantíssimas'), 8))).toEqual(['importantíssimas'])
  })
  it('com qualquer limite, nenhuma linha passa dele mais que a folga, e nenhuma palavra se perde', () => {
    const falas = [
      'Assim, bom posicionamento começa quando você deixa claro quem você é, para quem você fala e por que alguém deveria prestar atenção em você',
      'Quanto mais genérica é a sua comunicação, mais fácil é ser ignorado',
      'Escolha um território, desenvolva uma linguagem própria e tenha consistência naquilo que você comunica',
      'Porque no digital não basta aparecer. As pessoas precisam lembrar de você',
    ]
    for (let lin = 16; lin <= 60; lin++)
      for (const s of falas) {
        const linhas = blocosLegenda([item(s)], 2, lin).flatMap((x) => txt(x.l))
        expect(linhas.join(' ')).toBe(s)
        for (const l of linhas) expect(l.length, lin + ' ' + l).toBeLessThanOrEqual(Math.max(lin * 1.15, ...s.split(' ').map((w) => w.length)))
      }
  })
})

describe('as letras de uma palavra, como se veem', () => {
  it('em português, uma por uma; um emoji e uma letra com sinais contam uma vez', () => {
    expect(letrasDe('Ação!')).toEqual(['A', 'ç', 'ã', 'o', '!'])
    expect(letrasDe('já ⚠\uFE0F')).toEqual(['j', 'á', ' ', '⚠\uFE0F'])
    expect(letrasDe('नमस्ते').join('')).toBe('नमस्ते')
    expect(letrasDe('नमस्ते').every((l) => /\p{L}/u.test(l))).toBe(true)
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
  it('numa fonte mais larga cabem menos letras; sem a medida dela, vale a comum', () => {
    expect(larguraLetra(cfg({ fonte: 'montserrat' }))).toBe(0.55)
    for (const v of [false, true]) {
      expect(letrasPorLinha(cfg({}), v, 0.6)).toBe(38)
      expect(limitesLegenda(cfg({}), v, 0.66).bloco).toBe(35)
      expect(limitesLegenda(cfg({ estilo: 'letra' }), v, 0.66).letra).toBe(20)
      // (uma palavra por vez: a largura não muda os blocos)
      expect(limitesLegenda(cfg({ estilo: 'palavra' }), v, 0.66).bloco).toBe(42)
    }
  })
  it('o tamanho da letra: a altura manda no vídeo deitado, e a largura no vídeo em pé', () => {
    expect(fontePx(cfg({}), 1920, 1080)).toBeCloseTo(1080 * 0.046, 3)
    expect(fontePx(cfg({}), 1080, 1920) * 42 * 0.55).toBeCloseTo(1080 * 0.94, 3)
    expect(fontePx(cfg({ tam: 150 }), 540, 960)).toBeCloseTo((fontePx(cfg({}), 1080, 1920) * 1.5) / 2, 3)
  })
  it('a linha que passaria da borda encolhe só até caber', () => {
    const el = (...ls: number[]) => ({ querySelectorAll: () => ls.map((offsetWidth) => ({ offsetWidth })) }) as unknown as HTMLElement
    expect(encaixe(el(300, 370), cfg({}), 400)).toBe(1)
    expect(encaixe(el(300, 470), cfg({}), 400)).toBeCloseTo(376 / 470, 5)
    expect(encaixe(el(390), cfg({ larg: 100 }), 400)).toBe(1)
    expect(encaixe(el(), cfg({}), 400)).toBe(1)
  })
  it('a Letra a letra põe mais palavras numa linha mais larga', () => {
    expect(gruposLetra(ws('a b c d e f'), 40)).toEqual([[[0, 1, 2, 3, 4, 5]]])
    expect(gruposLetra(ws('governança controle sobre'), 14)).toEqual([[[0], [1, 2]]])
  })
})

describe('a legenda sai de cima dos motions', () => {
  const cfg = (p: Partial<CfgLeg> = {}): CfgLeg => ({ ...LEG_PADRAO, on: true, estilo: 'palavra', y: 50, tam: 125, ...p })
  const caixa = (y0: number, y1: number, x0 = 5, x1 = 95): CaixaPct => ({ x0, y0, x1, y1 })
  /** O quanto da legenda, nesta altura, fica em cima de algum deles (% do quadro). */
  const sobra = (y: number, c: CfgLeg, v: boolean, ms: CaixaPct[]) => {
    const { h } = tamanhoLegenda(c, v)
    return Math.max(0, ...ms.map((m) => Math.min(y + h / 2, m.y1) - Math.max(y - h / 2, m.y0)))
  }

  it('sem motion, ou com ele longe, ela fica onde a pessoa pôs', () => {
    expect(alturaLivre(cfg(), true, [])).toBe(50)
    expect(alturaLivre(cfg(), true, [caixa(70, 85)])).toBe(50)
    // (um motion de lado, que não chega na coluna dela)
    expect(alturaLivre(cfg(), false, [caixa(40, 60, 0, 12)])).toBe(50)
  })
  it('vai para logo acima ou logo abaixo dele, o que for mais perto', () => {
    const { h } = tamanhoLegenda(cfg(), true)
    const abaixo = alturaLivre(cfg(), true, [caixa(40, 55)])
    expect(abaixo - h / 2).toBeGreaterThan(55)
    expect(abaixo - h / 2).toBeLessThan(58)
    const acima = alturaLivre(cfg({ y: 70 }), true, [caixa(66, 90)])
    expect(acima + h / 2).toBeLessThan(66)
    expect(acima + h / 2).toBeGreaterThan(63)
  })
  it('não vai para cima do rosto se houver lugar do outro lado, mesmo mais longe', () => {
    // logo acima do motion (41%) ela cairia no rosto: vai para baixo
    expect(alturaLivre(cfg(), true, [caixa(45, 70)])).toBeGreaterThan(70)
    expect(alturaLivre(cfg(), false, [caixa(45, 70)])).toBeGreaterThan(70)
    // (sem lugar embaixo, o rosto ainda é melhor do que o motion)
    expect(alturaLivre(cfg(), true, [caixa(45, 88)])).toBeLessThan(45)
  })
  it('com o rosto achado no vídeo, vale ele, e não o lugar de costume: a legenda inteira fica fora dele', () => {
    const c = cfg()
    const { h } = tamanhoLegenda(c, true)
    const motion = caixa(50, 66)
    // o rosto vai até 47%: acima do motion ela encostaria no queixo
    const comRosto = alturaLivre(c, true, [{ ...motion, rostos: [caixa(11, 47, 25, 75)] }])
    expect(comRosto - h / 2).toBeGreaterThan(66)
    // (o rosto pequeno, no alto, não atrapalha: ela fica no lugar mais perto)
    const longe = alturaLivre(c, true, [{ ...motion, rostos: [caixa(5, 20, 40, 60)] }])
    expect(longe + h / 2).toBeLessThan(50)
    // (e um rosto de lado, fora da coluna dela, também não)
    expect(alturaLivre(cfg({ estilo: 'palavra' }), false, [{ ...motion, rostos: [caixa(11, 47, 0, 12)] }])).toBeLessThan(50)
  })
  it('sem lugar encostado no motion, ela passa para o outro lado do rosto', () => {
    const c = cfg({ y: 80 })
    const { h } = tamanhoLegenda(c, true)
    const fica = alturaLivre(c, true, [{ ...caixa(72, 90), rostos: [caixa(38, 70, 25, 75)] }])
    expect(fica + h / 2).toBeLessThan(38)
    expect(fica - h / 2).toBeGreaterThan(9)
  })
  it('dois motions juntos: ela passa pelos dois', () => {
    const ms = [caixa(44, 58), caixa(60, 72)]
    expect(alturaLivre(cfg(), true, ms)).toBeGreaterThan(72)
  })
  it('sem lugar livre, ela não sai do lugar', () => {
    expect(alturaLivre(cfg(), true, [caixa(0, 100)])).toBe(50)
  })
  it('em qualquer estilo, tamanho e lugar: ou fica livre, ou fica onde estava; e nunca sai do quadro', () => {
    const estilos: EstiloLeg[] = ['palavra', 'letra', 'karaoke', 'classica']
    for (const estilo of estilos)
      for (const v of [true, false])
        for (const tam of [85, 100, 125])
          for (const y of [14, 50, 72, 86])
            for (let y0 = 2; y0 < 90; y0 += 7) {
              const c = cfg({ estilo, tam, y })
              const ms = [caixa(y0, y0 + 18)]
              const fica = alturaLivre(c, v, ms)
              const { h } = tamanhoLegenda(c, v)
              if (fica !== y) {
                expect(sobra(fica, c, v, ms)).toBe(0)
                expect(fica - h / 2).toBeGreaterThan(0)
                expect(fica + h / 2).toBeLessThan(100)
              }
            }
  })
})
