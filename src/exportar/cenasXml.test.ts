// O movimento da câmera nos momentos de impacto, em quadros-chave para o Premiere e o DaVinci.
import { readFileSync } from 'node:fs'
import { DOMParser } from '@xmldom/xmldom'
import { describe, expect, it } from 'vitest'
import { filho, filhos, texto } from '../xml/dom'
import { FPS, gerarXml, type Corte, type PlanoXml, type PontoCamera } from '../xml/gerarXml'
import { animarCortes, enxugar, type CenaNoXml } from './cenasXml'

const seg = (quadros: number) => quadros / FPS
const corte = (de: number, ate: number): Corte => ({ seqInicio: seg(de), seqFim: seg(ate), origemInicio: seg(de) })
/** Encolhe em 10 quadros, fica parada e volta nos últimos 10. */
const pose = (n: number) => (i: number) => {
  const u = Math.min(1, i / 10, (n - i) / 10)
  return u <= 0 ? null : { s: 1 - 0.4 * u, x: 300 * u, y: 120 * u }
}
const cena = (de: number, n: number): CenaNoXml => ({ inicio: seg(de), n, pose: pose(n) })

describe('enxugar', () => {
  const reta = (n: number): PontoCamera[] => Array.from({ length: n }, (_, q) => ({ q, s: 1 + q * 0.01, x: q * 3, y: -q }))
  it('numa reta ficam as pontas; num canto, ele também', () => {
    expect(enxugar(reta(40)).map((p) => p.q)).toEqual([0, 39])
    const dobra = [...reta(20), ...Array.from({ length: 20 }, (_, i) => ({ q: 20 + i, s: 1.19, x: 57, y: -19 }))]
    expect(enxugar(dobra).map((p) => p.q)).toEqual([0, 19, 39])
    expect(enxugar(reta(1))).toHaveLength(1)
  })
  it('numa curva, menos pontos e nenhum quadro longe do lugar', () => {
    const curva = Array.from({ length: 60 }, (_, q) => {
      const u = 1 - (1 - q / 59) ** 3
      return { q, s: 1 - 0.5 * u, x: 640 * u, y: 90 * Math.sin(u * 3) }
    })
    const ps = enxugar(curva)
    expect(ps.length).toBeLessThan(curva.length * 0.8)
    for (const c of curva) {
      const j = Math.max(1, ps.findIndex((p) => p.q >= c.q))
      const [a, b] = [ps[j - 1], ps[j]]
      const u = (c.q - a.q) / (b.q - a.q)
      for (const k of ['x', 'y'] as const) expect(Math.abs(a[k] + (b[k] - a[k]) * u - c[k])).toBeLessThan(0.36)
      expect(Math.abs(a.s + (b.s - a.s) * u - c.s) * 1920).toBeLessThan(0.36)
    }
  })
})

describe('animarCortes', () => {
  it('o corte longe das cenas não muda; o da cena leva a imagem e a traz de volta', () => {
    const [a, b] = [corte(0, 100), corte(100, 300)]
    const [x, y] = animarCortes([a, b], [cena(150, 60)])
    expect(x).toBe(a)
    expect(y.anima!.map((p) => p.q)).toEqual([50, 60, 100, 110])
    expect(y.anima![1]).toMatchObject({ s: 0.6, x: 300, y: 120 })
    expect(y.anima![3]).toEqual({ q: 110, s: 1, x: 0, y: 0 })
  })
  it('a cena que passa por um corte continua no seguinte, do mesmo ponto', () => {
    const [a, b] = animarCortes([corte(0, 105), corte(105, 300)], [cena(100, 60)])
    expect(a.anima!.map((p) => p.q)).toEqual([100, 104])
    expect(b.anima![0]).toMatchObject({ q: 0, x: 150, s: 0.8 })
    expect(b.anima!.at(-1)).toEqual({ q: 55, s: 1, x: 0, y: 0 })
  })
  it('num XML de outro tamanho, a posição acompanha; a escala é a mesma', () => {
    const p = animarCortes([corte(0, 300)], [cena(100, 60)], 0.5)[0].anima![1]
    expect([p.s, p.x, p.y]).toEqual([0.6, 150, 60])
  })
  it('depois de uma abertura, a cena anda junto com o vídeo', () => {
    const [x] = animarCortes([corte(0, 300)], [cena(100, 60)], 1, seg(48))
    expect(x.anima![0].q).toBe(100)
  })
})

it('no XML, o clipe da câmera ganha os quadros-chave de Escala e de Posição, e os outros ficam iguais', () => {
  const raiz = new URL('../../', import.meta.url)
  const ler = (rel: string) => readFileSync(new URL(rel, raiz), 'utf8')
  const planos: { plano: PlanoXml }[] = JSON.parse(ler('src/xml/__gabaritos__/planos.json'))
  const plano = planos.find((c) => c.plano.cortes.length > 2)!.plano
  const anima: PontoCamera[] = [{ q: 0, s: 1, x: 0, y: 0 }, { q: 12, s: 0.5, x: 480, y: 270 }]
  const referencia = () => ({ doc: new DOMParser().parseFromString(ler('src/xml/referencia_premiere.xml'), 'text/xml') as unknown as Document, lumetri: null })
  const doc = gerarXml({ ...plano, cortes: plano.cortes.map((c, i) => (i === 1 ? { ...c, anima } : c)) }, referencia(), 'teste')
  const v1 = filhos(filhos(filho(filho(filho(doc.documentElement, 'sequence')!, 'media')!, 'video')!, 'track')[0], 'clipitem')
  const chaves = (c: Element, id: string) =>
    filhos(filhos(c, 'filter')[0], 'effect')
      .flatMap((e) => filhos(e, 'parameter'))
      .filter((p) => texto(filho(p, 'parameterid')) === id)
      .flatMap((p) => filhos(p, 'keyframe'))
  const num = (k: Element, ...caminho: string[]) => Number(texto(caminho.reduce<Element>((e, n) => filho(e, n)!, k)))
  expect(v1.map((c) => chaves(c, 'scale').length).slice(0, 3)).toEqual([0, 2, 0])
  const [e0, e1] = chaves(v1[1], 'scale')
  expect(num(e1, 'when') - num(e0, 'when')).toBe(12)
  expect(num(e1, 'value') / num(e0, 'value')).toBeCloseTo(0.5, 2)
  // (metade do tamanho, com o canto em 480 × 270: o meio da imagem continua no meio do quadro)
  const [c0, c1] = chaves(v1[1], 'center')
  expect(num(c1, 'value', 'horiz')).toBeCloseTo(num(c0, 'value', 'horiz') * 0.5, 4)
  expect(num(c1, 'value', 'vert')).toBeCloseTo(num(c0, 'value', 'vert') * 0.5, 4)
})
