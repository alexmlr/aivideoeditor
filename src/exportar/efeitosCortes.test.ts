// Os efeitos do vídeo base no projeto do Premiere e do DaVinci: quais blocos saem já com o efeito num MP4 e como a câmera vira quadros-chave.
import { describe, expect, it } from 'vitest'
import { FPS, type Corte } from '../xml/gerarXml'
import { animarCortes, type CenaNoXml } from './cenasXml'
import { animarTratados, blocosTratados, cameraDosCortes, duracaoTratada } from './efeitosCortes'

const seg = (quadros: number) => quadros / FPS
const corte = (de: number, ate: number, mais: Partial<Corte> = {}): Corte => ({ seqInicio: seg(de), seqFim: seg(ate), origemInicio: seg(de), ...mais })

describe('blocosTratados', () => {
  it('só os que mudam ou cobrem a imagem; um zoom fica de fora', () => {
    const l = [corte(0, 100), corte(100, 200, { fx: [{ id: 'zoomin' }] }), corte(200, 300, { fx: [{ id: 'vhs' }] }), corte(300, 400, { fx: [{ id: 'mao' }, { id: 'pb' }] })]
    expect(blocosTratados(l)).toEqual([[2, 2], [3, 3]])
    expect(duracaoTratada(l)).toBeCloseTo(seg(200), 6)
  })
  it('os pedaços de uma fala cortada no meio são um clipe só; o bloco seguinte, com o mesmo efeito, é outro', () => {
    const fx = [{ id: 'filme' }]
    const l = [corte(0, 60, { fx, fxEm: [0, 0.4] }), corte(60, 100, { fx, fxEm: [0.4, 0.7] }), corte(100, 150, { fx, fxEm: [0.7, 1] }), corte(150, 220, { fx })]
    expect(blocosTratados(l)).toEqual([[0, 2], [3, 3]])
  })
  it('sem efeitos, nada', () => {
    expect(blocosTratados([corte(0, 100)])).toEqual([])
    expect(duracaoTratada([])).toBe(0)
  })
})

describe('a câmera no clipe da gravação', () => {
  const [W, H] = [1920, 1080]
  it('o zoom lento vira dois quadros-chave, com o ponto parado; os outros cortes ficam iguais', () => {
    const l = [corte(0, 100), corte(100, 250, { fx: [{ id: 'zoomin', c: [0.5, 0.5] }] })]
    const [a, b] = animarCortes(l, [], 1, 0, cameraDosCortes(l, W, H))
    expect(a).toBe(l[0])
    expect(b.anima!.map((p) => p.q)).toEqual([0, 149])
    expect(b.anima![0]).toMatchObject({ s: 1, x: 0, y: 0 })
    const u = b.anima![1]
    expect(u.s).toBeGreaterThan(1.1)
    expect(u.x + u.s * 960).toBeCloseTo(960, 3)
  })
  it('num momento de impacto, a imagem com o zoom vai inteira para a moldura', () => {
    const cena: CenaNoXml = { inicio: seg(120), n: 40, pose: () => ({ s: 0.5, x: 900, y: 200 }) }
    const l = [corte(100, 200, { fx: [{ id: 'impacto', c: [0.5, 0.5] }] })]
    const p = animarCortes(l, [cena], 1, 0, cameraDosCortes(l, W, H))[0].anima!
    const [dentro, fora] = [p.find((x) => x.q === 20)!, p.at(-1)!]
    expect(dentro.s / fora.s).toBeCloseTo(0.5, 6)
    // (o centro da imagem continua no centro da moldura)
    expect(dentro.x + dentro.s * 960).toBeCloseTo(900 + 480, 3)
  })
  it('o clipe com o efeito também vai para a moldura, sem repetir o movimento que já está nele', () => {
    const cena: CenaNoXml = { inicio: seg(120), n: 40, pose: () => ({ s: 0.5, x: 900, y: 200 }) }
    const t = { nome: 'e.mp4', caminho: 'C:/e.mp4', duracao: seg(100) }
    const [a, b] = animarTratados([{ ...t, seqInicio: seg(0), seqFim: seg(100) }, { ...t, seqInicio: seg(100), seqFim: seg(200) }], [cena], 1, 0)
    expect(a.anima).toBeUndefined()
    expect(b.anima!.map((x) => [x.q, x.s])).toEqual([[20, 0.5], [59, 0.5], [60, 1]])
  })
})
