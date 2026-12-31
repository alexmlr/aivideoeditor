// As contas do estúdio: pegar, mover, encostar, esticar, girar, alinhar, ordenar, copiar e mudar a hora de cada camada.
import { describe, expect, it } from 'vitest'
import {
  acertou, adiar, alinhar, apagar, caixaDas, camadaEm, camadasNa, campoLivre, cheio, comDuracao, comMedida, distribuir, duplicar, esticar, esticarJuntas, girar, giroAte, horaPerto, imas, incluir, LADO, linhaLivre, mover, ordenar,
  porNaOrdem, vizinhas, type Alca, type Ponto,
} from './estudio'
import { MAX_CAMADAS, type CamadaForma, type CamadaImagem, type CamadaLivre, type CamadaTexto, type DesenhoLivre } from './motionLivre'

const texto = (id: string, o: Partial<CamadaTexto> = {}): CamadaTexto => ({
  id, tipo: 'texto', campo: 't1', s: 'Uma frase', x: 200, y: 400, w: 400, h: 96, quando: 0, fonte: 'inter', peso: 700, px: 80, cor: '#ffffff', realce: '#ffd23f', efeito: '#0a0a0c',
  caixa: false, esp: 0, lh: 1.2, alinha: 'esq', estilo: 'liso', enf: 'cor', ent: 'sobe', ...o,
})
const forma = (id: string, o: Partial<CamadaForma> = {}): CamadaForma => ({ id, tipo: 'forma', qual: 'ret', x: 100, y: 100, w: 200, h: 100, quando: 0, cor: '#7c5cff', ent: 'mola', ...o })
const imagem = (id: string): CamadaImagem => ({ id, tipo: 'imagem', img: 'data:image/webp;base64,AAAA', x: 0, y: 0, w: 200, h: 200, quando: 0, ent: 'mola' })
const desenho = (...camadas: CamadaLivre[]): DesenhoLivre => ({ pe: false, camadas, saida: 'some', som: 'suave', dur: 5 })
const ids = (d: DesenhoLivre) => d.camadas.map((c) => c.id)
/** Um canto (ou o meio de um lado) da camada no quadro, já com o giro. */
function ponto(c: CamadaLivre, [hx, hy]: readonly [number, number]): Ponto {
  const [dx, dy, a] = [(hx * c.w) / 2, (hy * c.h) / 2, ((c.giro ?? 0) * Math.PI) / 180]
  return { x: c.x + c.w / 2 + dx * Math.cos(a) - dy * Math.sin(a), y: c.y + c.h / 2 + dx * Math.sin(a) + dy * Math.cos(a) }
}
const perto = (a: Ponto, b: Ponto) => expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(0.01)

describe('pegar uma camada', () => {
  it('a de cima neste ponto; a invisível não se pega', () => {
    const d = desenho(forma('a'), forma('b', { x: 200 }))
    expect(camadaEm(d, { x: 250, y: 150 }, 5)?.id).toBe('b')
    expect(camadaEm(d, { x: 150, y: 150 }, 5)?.id).toBe('a')
    expect(camadaEm(d, { x: 900, y: 150 }, 5)).toBeNull()
    expect(camadaEm(desenho(forma('a'), forma('b', { opaco: 0 })), { x: 150, y: 150 }, 5)?.id).toBe('a')
  })
  it('girada, vale onde ela aparece', () => {
    const c = forma('a', { x: 0, y: 100, w: 400, h: 20, giro: 90 })
    expect(acertou(c, { x: 200, y: 290 }, 4)).toBe(true)
    expect(acertou(c, { x: 20, y: 110 }, 4)).toBe(false)
  })
  it('só de contorno, ela se pega pela borda: pelo meio, a pessoa pega o que há atrás', () => {
    const c = forma('a', { w: 400, h: 300, cor: null, contorno: '#ffffff', traco: 6 })
    expect([acertou(c, { x: 102, y: 250 }, 8), acertou(c, { x: 300, y: 250 }, 8)]).toEqual([true, false])
    const redonda = forma('b', { qual: 'elipse', w: 400, h: 400 })
    // (o canto da caixa de um círculo não é ele)
    expect([acertou(redonda, { x: 110, y: 110 }, 8), acertou(redonda, { x: 300, y: 300 }, 8)]).toEqual([false, true])
  })
  it('uma linha fina tem uma área maior para o cursor', () => {
    const l = forma('l', { qual: 'linha', h: 4 })
    expect([acertou(l, { x: 200, y: 110 }, 10), acertou(l, { x: 200, y: 130 }, 10)]).toEqual([true, false])
  })
  it('a caixinha de seleção pega as que toca, sem levar o fundo que a contém', () => {
    const d = desenho(forma('fundo', { x: 0, y: 0, w: 1920, h: 1080 }), forma('a'), forma('b', { x: 400 }), forma('c', { x: 900 }))
    expect(camadasNa(d, { x: 450, y: 180 }, { x: 80, y: 90 })).toEqual(['a', 'b'])
  })
})

describe('mover e encostar', () => {
  it('move só as escolhidas', () => {
    const d = desenho(forma('a'), forma('b'))
    expect(mover(d, ['a'], 10, -5).camadas.map((c) => [c.x, c.y])).toEqual([[110, 95], [100, 100]])
    expect(mover(d, ['a'], 0, 0)).toBe(d)
  })
  it('o meio procura o meio do quadro, e os lados, a margem e as vizinhas', () => {
    const b = (x: number, y = 480) => ({ x0: x, y0: y, x1: x + 200, y1: y + 100 })
    expect(imas(b(855), [], false, 10)).toMatchObject({ dx: 5, gx: [960] })
    expect(imas(b(100, 60), [], false, 10)).toMatchObject({ dx: -4, dy: -6, gx: [96], gy: [54] })
    const viz = vizinhas(desenho(forma('a', { x: 505, y: 700 }), forma('eu')), ['eu'])
    expect(viz).toHaveLength(1)
    expect(imas(b(300), viz, false, 10)).toMatchObject({ dx: 5, gx: [505] })
    // longe de tudo, ela não anda
    expect(imas(b(700, 330), [], false, 6)).toEqual({ dx: 0, dy: 0, gx: [], gy: [] })
  })
})

describe('esticar', () => {
  const alcas = Object.keys(LADO) as Alca[]
  it('o canto ou o lado oposto fica parado, com qualquer giro', () => {
    for (const giro of [0, 30, 90, -145]) for (const a of alcas) {
      const c = forma('a', { giro })
      const [hx, hy] = LADO[a]
      const p = ponto(c, [hx, hy])
      const n = esticar(c, a, { x: p.x + 40, y: p.y + 25 })
      perto(ponto(n, [-hx, -hy]), ponto(c, [-hx, -hy]))
    }
  })
  it('pelo canto, cresce toda, com o traço e os cantos; com Shift, deforma', () => {
    const c = forma('a', { raio: 10, contorno: '#ffffff', traco: 4 })
    expect(esticar(c, 'se', { x: 500, y: 300 })).toMatchObject({ x: 100, y: 100, w: 400, h: 200, raio: 20, traco: 8 })
    expect(esticar(c, 'se', { x: 500, y: 150 }, { solto: true })).toMatchObject({ w: 400, h: 50, raio: 10 })
    expect(esticar(c, 'se', { x: 350, y: 225 }, { meio: true })).toMatchObject({ x: 50, y: 75, w: 300, h: 150 })
    expect(esticar(c, 'e', { x: 360, y: 0 })).toMatchObject({ x: 100, y: 100, w: 260, h: 100 })
  })
  it('num texto, o canto muda a letra, e o lado, a largura das linhas', () => {
    const c = texto('t', { fundo: { cor: '#000000', raio: 10, folga: 20, jeito: 'caixa' } })
    // (a caixa dele, com o fundo: de 180 a 620 e de 388 a 508)
    const n = esticar(c, 'se', { x: 1060, y: 628 }) as CamadaTexto
    expect(n.px).toBeCloseTo(160, 5)
    expect(n).toMatchObject({ x: 220, y: 412, w: 800, h: 192, fundo: { folga: 40, raio: 20 } })
    expect(n.fixa).toBeUndefined()
    const l = esticar(c, 'e', { x: 820, y: 0 }) as CamadaTexto
    expect(l).toMatchObject({ x: 200, w: 600, px: 80, fixa: true })
    expect(esticar(c, 'n', { x: 0, y: 0 })).toBe(c)
  })
  it('um texto já quebrado em linhas continua quebrando no mesmo lugar ao crescer', () => {
    const duas = texto('t', { h: 192 })
    expect(esticar(duas, 'se', { x: 1000, y: 784 })).toHaveProperty('fixa', true)
    // (se foi a pessoa que apertou Enter, não)
    expect(esticar({ ...duas, s: 'Uma\nfrase' }, 'se', { x: 1000, y: 784 })).not.toHaveProperty('fixa')
  })
  it('nunca some nem vira do avesso', () => {
    for (const a of alcas) for (const c of [forma('a'), texto('t'), forma('l', { qual: 'linha', h: 4 })]) {
      const [hx, hy] = LADO[a]
      const o = ponto(c, [-hx, -hy])
      const n = esticar(c, a, { x: o.x - hx * 900, y: o.y - hy * 900 })
      expect(n.w, a).toBeGreaterThan(0)
      expect(n.h, a).toBeGreaterThan(0)
      if (n.tipo === 'texto') expect(n.px).toBeGreaterThanOrEqual(14)
    }
  })
  it('várias juntas crescem com o espaço entre elas, presas no canto oposto', () => {
    const d = desenho(forma('a'), forma('b', { x: 400, y: 300 }), forma('c', { x: 1000 }))
    const n = esticarJuntas(d, ['a', 'b'], 'se', { x: 1100, y: 700 })
    expect(caixaDas(n, ['a', 'b'])).toEqual({ x0: 100, y0: 100, x1: 1100, y1: 700 })
    expect(n.camadas[1]).toMatchObject({ x: 700, y: 500, w: 400, h: 200 })
    expect(n.camadas[2]).toBe(d.camadas[2])
    expect(esticarJuntas(d, ['a', 'b'], 'e', { x: 1100, y: 700 })).toBe(d)
  })
  it('sem uma largura escolhida, a linha vai até a margem do lado em que o texto cresce', () => {
    expect(linhaLivre(texto('t', { x: 1000 }), false)).toBe(824)
    expect(linhaLivre(texto('t', { x: 1000, alinha: 'dir' }), false)).toBe(1304)
    expect(linhaLivre(texto('t', { x: 1200, alinha: 'centro' }), false)).toBe(848)
    // (nunca menos do que ele já ocupa, nem menos que um pedaço que se leia)
    expect(linhaLivre(texto('t', { x: 1700, w: 100 }), false)).toBe(576)
    expect(linhaLivre(texto('t', { x: 100, w: 1700 }), false)).toBe(1700)
  })
  it('com outra medida, o texto continua do lado em que se alinha', () => {
    expect(comMedida(texto('t'), 600, 96)).toMatchObject({ x: 200, y: 400, w: 600 })
    expect(comMedida(texto('t', { alinha: 'dir' }), 600, 192)).toMatchObject({ x: 0, y: 400, h: 192 })
    expect(comMedida(texto('t', { alinha: 'centro' }), 600, 96)).toMatchObject({ x: 100 })
    const c = texto('t')
    expect(comMedida(c, 400, 96)).toBe(c)
  })
})

describe('girar', () => {
  const c = forma('a')
  const na = (g: number, r = 200): Ponto => ({ x: 200 + r * Math.sin((g * Math.PI) / 180), y: 150 - r * Math.cos((g * Math.PI) / 180) })
  it('segue o cursor, de grau em grau, e para nos ângulos redondos', () => {
    expect([0, 20, 91.5, -47, 178.4].map((g) => giroAte(c, na(g)))).toEqual([0, 20, 90, -45, 180])
    expect([7, 23].map((g) => giroAte(c, na(g), 15))).toEqual([0, 30])
  })
  it('sem giro, a camada volta a não ter o campo', () => {
    const d = girar(desenho(forma('a', { giro: 40 })), ['a'], 0)
    expect(d.camadas[0]).not.toHaveProperty('giro')
    expect(girar(d, ['a'], 190).camadas[0].giro).toBe(-170)
  })
})

describe('alinhar e distribuir', () => {
  it('uma sozinha vai para a margem do quadro; várias, umas com as outras', () => {
    const d = desenho(forma('a'), forma('b', { x: 500, w: 300 }))
    expect(alinhar(d, ['a'], 'esq').camadas[0].x).toBe(96)
    expect(alinhar(d, ['a'], 'dir').camadas[0].x).toBe(1624)
    expect(alinhar(d, ['a'], 'base').camadas[0].y).toBe(926)
    expect(alinhar(d, ['a', 'b'], 'dir').camadas.map((c) => c.x)).toEqual([600, 500])
    expect(alinhar(d, ['a', 'b'], 'centro').camadas.map((c) => c.x + c.w / 2)).toEqual([450, 450])
  })
  it('três ou mais ficam com o mesmo espaço entre elas, e as das pontas não andam', () => {
    const d = desenho(forma('c', { x: 1000 }), forma('a', { x: 0 }), forma('b', { x: 250 }))
    const n = distribuir(d, ['a', 'b', 'c'], 'h')
    expect(n.camadas.map((c) => c.x)).toEqual([1000, 0, 500])
    expect(distribuir(d, ['a', 'b'], 'h')).toBe(d)
  })
})

describe('a ordem', () => {
  const d = desenho(forma('a'), forma('b'), forma('c'), forma('d'))
  it('para a frente, para trás e um degrau por vez', () => {
    expect(ids(ordenar(d, ['b'], 'frente'))).toEqual(['a', 'c', 'd', 'b'])
    expect(ids(ordenar(d, ['c'], 'tras'))).toEqual(['c', 'a', 'b', 'd'])
    expect(ids(ordenar(d, ['b'], 'sobe'))).toEqual(['a', 'c', 'b', 'd'])
    expect(ids(ordenar(d, ['b'], 'desce'))).toEqual(['b', 'a', 'c', 'd'])
    // (já na ponta, nada muda: não vira um passo do desfazer)
    expect(ordenar(d, ['d'], 'sobe')).toBe(d)
    expect(ordenar(d, ['a'], 'tras')).toBe(d)
    expect(ordenar(d, ['a', 'b', 'c', 'd'], 'frente')).toBe(d)
  })
  it('duas separadas andam juntas', () => {
    expect(ids(ordenar(d, ['a', 'c'], 'sobe'))).toEqual(['b', 'd', 'a', 'c'])
    expect(ids(ordenar(d, ['b', 'd'], 'desce'))).toEqual(['b', 'd', 'a', 'c'])
  })
  it('arrastada na lista, ela para na altura em que foi solta', () => {
    expect(ids(porNaOrdem(d, 'a', 2))).toEqual(['b', 'c', 'a', 'd'])
    expect(ids(porNaOrdem(d, 'd', 0))).toEqual(['d', 'a', 'b', 'c'])
    expect(porNaOrdem(d, 'b', 1)).toBe(d)
  })
})

describe('pôr, copiar e tirar', () => {
  it('cada texto novo ganha o primeiro número livre', () => {
    const d = desenho(texto('a', { campo: 't1' }), texto('b', { campo: 't3' }))
    expect(campoLivre(d)).toBe('t2')
    const r = duplicar(d, ['a', 'b'])
    expect(r.nao).toBeNull()
    expect(r.d.camadas.map((c) => (c as CamadaTexto).campo)).toEqual(['t1', 't3', 't2', 't4'])
    expect(new Set(ids(r.d)).size).toBe(4)
    expect(r.ids).toEqual(ids(r.d).slice(2))
    expect(r.d.camadas[2]).toMatchObject({ x: 232, y: 432 })
  })
  it('a cópia fica logo acima da original', () => {
    const r = duplicar(desenho(forma('a'), forma('b'), forma('c')), ['a'])
    expect(ids(r.d)).toEqual(['a', r.ids[0], 'b', 'c'])
    expect(ids(incluir(desenho(forma('a')), [forma('z')]).d)[0]).toBe('a')
  })
  it('diz o que não coube, e põe o que coube', () => {
    const oito = desenho(...Array.from({ length: 8 }, (_, i) => texto('t' + i, { campo: 't' + (i + 1) })))
    expect(cheio(oito, 'texto')).toBe('textos')
    expect(cheio(oito, 'forma')).toBeNull()
    const r = incluir(oito, [texto('n'), forma('f')])
    expect([r.nao, r.d.camadas.length, r.ids.length]).toEqual(['textos', 9, 1])
    expect(cheio(desenho(...'abcd'.split('').map(imagem)), 'imagem')).toBe('imagens')
    expect(cheio(desenho(...Array.from({ length: MAX_CAMADAS }, (_, i) => forma('f' + i))), 'forma')).toBe('camadas')
  })
  it('apaga as escolhidas', () => {
    expect(ids(apagar(desenho(forma('a'), forma('b'), forma('c')), ['a', 'c']))).toEqual(['b'])
  })
})

describe('o tempo', () => {
  it('com menos tempo, quem entraria depois do fim passa a entrar antes dele', () => {
    const d = desenho(forma('a', { quando: 0.2 }), forma('b', { quando: 4 }))
    expect(comDuracao(d, 3)).toMatchObject({ dur: 3, camadas: [{ quando: 0.2 }, { quando: 2.5 }] })
    expect(comDuracao(d, 5)).toBe(d)
    expect([comDuracao(d, 0.2).dur, comDuracao(d, 99).dur]).toEqual([1.5, 15])
  })
  it('várias mudam de hora juntas, sem passar do começo nem do fim', () => {
    const d = desenho(forma('a', { quando: 0.5 }), forma('b', { quando: 1.5 }), forma('c', { quando: 3 }))
    const horas = (x: DesenhoLivre) => x.camadas.map((c) => c.quando)
    expect(horas(adiar(d, ['a', 'b'], 1))).toEqual([1.5, 2.5, 3])
    expect(horas(adiar(d, ['a', 'b'], -2))).toEqual([0, 1, 3])
    expect(horas(adiar(d, ['b', 'c'], 9))).toEqual([0.5, 3, 4.5])
    expect(adiar(d, [], 1)).toBe(d)
    expect(adiar(d, ['a'], 0)).toBe(d)
  })
  it('encosta na hora de outra camada ou num décimo redondo', () => {
    const d = desenho(forma('a', { quando: 0.5 }), forma('b', { quando: 1.53 }))
    expect([horaPerto(d, ['a'], 1.5, 0.06), horaPerto(d, ['a'], 1.31, 0.06), horaPerto(d, ['b'], 0.52, 0.06)]).toEqual([1.53, 1.3, 0.5])
  })
})
