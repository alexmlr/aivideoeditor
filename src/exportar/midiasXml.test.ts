// As mídias com efeitos no projeto: o movimento da câmera em quadros-chave, o clipe já pintado e o som do arquivo original.
import { readFileSync } from 'node:fs'
import { DOMParser } from '@xmldom/xmldom'
import { describe, expect, it } from 'vitest'
import { poseDosEfeitos } from '../core/efeitosVideo'
import { enqComCamera, INTEIRA, momentoDaMidia } from '../editor/efeitosMidia'
import { filho, filhos, limparEspacos, serializarXmeml, texto } from '../xml/dom'
import { FPS, gerarXml, type Insert, type PlanoXml } from '../xml/gerarXml'
import { passosDaMidia } from './midiasXml'

const raiz = new URL('../../', import.meta.url)
const ler = (rel: string) => readFileSync(new URL(rel, raiz), 'utf8')
const parse = (xml: string): Document => {
  const d = new DOMParser().parseFromString(xml, 'text/xml') as unknown as Document
  limparEspacos(d)
  return d
}
const REFERENCIA = ler('src/xml/referencia_premiere.xml')
const base: PlanoXml = (JSON.parse(ler('src/xml/__gabaritos__/planos.json')) as { plano: PlanoXml }[]).find((c) => c.plano.broll.length && !(c.plano.brollCamadas ?? []).length)!.plano
const Q = { w: 1920, h: 1080 }
const s = (quadros: number) => quadros / FPS
const video: Insert = { nome: 'mar.mp4', caminho: 'C:/v/inserts/mar.mp4', largura: 1600, altura: 900, inicio: s(60), fim: s(150), duracao: 20, fps: 29.97, transicoes: { entrada: null, saida: null } }
const foto: Insert = { ...video, nome: 'foto.png', caminho: 'C:/v/inserts/foto.png', duracao: undefined, fps: undefined }

const faixas = (broll: Insert[]) => {
  const doc = parse(serializarXmeml(gerarXml({ ...base, broll, motions: [] }, { doc: parse(REFERENCIA), lumetri: null }, 'teste')))
  const midia = filho(filho(doc.documentElement, 'sequence')!, 'media')!
  return { doc, v: filhos(filho(midia, 'video')!, 'track'), a: filhos(filho(midia, 'audio')!, 'track') }
}
const n = (e: Element, k: string) => Number(texto(filho(e, k)))
/** Os quadros-chave de um parâmetro do Movimento: [quadro, valores…]. */
const chaves = (c: Element, id: 'scale' | 'center') =>
  filhos(c, 'filter')
    .flatMap((f) => filhos(filho(f, 'effect')!, 'parameter'))
    .filter((p) => texto(filho(p, 'parameterid')) === id)
    .flatMap((p) => filhos(p, 'keyframe'))
    .map((k) => [n(k, 'when'), ...(id === 'scale' ? [n(k, 'value')] : [n(filho(k, 'value')!, 'horiz'), n(filho(k, 'value')!, 'vert')])])
const linha = (ks: number[][], q: number, v: number) => {
  const i = ks.findIndex((k) => k[0] >= q)
  if (i <= 0) return ks[i < 0 ? ks.length - 1 : 0][v]
  const [a, b] = [ks[i - 1], ks[i]]
  return a[v] + ((b[v] - a[v]) * (q - a[0])) / (b[0] - a[0])
}

describe('os efeitos de câmera de uma mídia no XML', () => {
  const fx = [{ id: 'zoomin', f: 0.5 }, { id: 'mao', f: 0.7 }]
  for (const [nome, b] of [['vídeo', { ...video, enq: { z: 0.5, ox: 0.2, oy: -0.1 } }], ['imagem', { ...foto, enq: { z: 0.4, ox: -0.25, oy: 0.2, r: 10 } }], ['vídeo na tela toda, sem enquadramento', video]] as [string, Insert][])
    it(nome + ': em cada quadro ela está onde a prévia a põe', () => {
      const m = { ...b, fx }
      const { v } = faixas([{ ...m, passos: passosDaMidia(m, Q) }])
      const c = filhos(v[1], 'clipitem')[0]
      const [zs, ps] = [chaves(c, 'scale'), chaves(c, 'center')]
      const taxa = b.duracao ? 1 : 24 / FPS
      const dur = b.fim - b.inicio
      for (let i = 0; i < 90; i += 3) {
        // (a imagem parada anda a 24 por segundo: o instante é o do quadro dela)
        const q = Math.round(i * taxa)
        const t = momentoDaMidia(fx, q / taxa / FPS, dur)!
        const e = enqComCamera(b.enq ?? INTEIRA, b.largura, b.altura, Q.w, Q.h, poseDosEfeitos(t.fx, t.t, t.dur))
        const escala = 100 * e.z * Math.max(Q.w / b.largura, Q.h / b.altura)
        const quando = n(c, 'in') + q
        expect(Math.abs(linha(zs, quando, 1) - escala)).toBeLessThan(0.03)
        expect(Math.abs(linha(ps, quando, 1) * b.largura - e.ox * Q.w), 'x em ' + i).toBeLessThan(0.5)
        expect(Math.abs(linha(ps, quando, 2) * b.altura - e.oy * Q.h), 'y em ' + i).toBeLessThan(0.5)
      }
    })
  it('um zoom reto pede só as duas pontas', () => {
    expect(passosDaMidia({ ...video, fx: [{ id: 'zoomin', c: [0.5, 0.5] }] }, Q)).toHaveLength(2)
  })
  it('o slide vai somado: ela entra e sai de fora do quadro', () => {
    const slide = { tipo: 'slide' as const, quadros: 6 }
    const m = { ...video, enq: { z: 0.5, ox: 0.2, oy: 0 }, fx: [{ id: 'zoomin', c: [0.5, 0.5] as [number, number] }], transicoes: { entrada: slide, saida: slide } }
    const c = filhos(faixas([{ ...m, passos: passosDaMidia(m, Q) }]).v[1], 'clipitem')[0]
    const ps = chaves(c, 'center').map(([q, x]) => [q - n(c, 'in'), (x * video.largura) / Q.w])
    expect(ps.map((p) => p[0])).toEqual([0, 6, 84, 90])
    // (largura da mídia no quadro: 0,5; o centro começa meia largura à esquerda dele e termina meia largura à direita)
    expect(ps[0][1] + 0.5).toBeCloseTo(-0.25, 3)
    expect(ps[1][1]).toBeCloseTo(0.2, 3)
    expect(ps[2][1]).toBeCloseTo(0.2, 3)
    expect(ps[3][1] + 0.5).toBeCloseTo(1.25, 3)
  })
  it('cortada por um momento de impacto, cada pedaço segue do ponto em que estava', () => {
    const fx1 = [{ id: 'zoomin', f: 1, c: [0.5, 0.5] as [number, number] }]
    const [a, b] = [{ ...video, fim: s(90), fx: fx1, efeitoEm: [0, 1 / 3] as [number, number] }, { ...video, inicio: s(120), fx: fx1, efeitoEm: [2 / 3, 1] as [number, number] }]
    const [pa, pb] = [passosDaMidia(a, Q), passosDaMidia(b, Q)]
    const inteira = passosDaMidia({ ...video, fx: fx1 }, Q)
    expect(pa[0].z).toBeCloseTo(1, 6)
    expect(pb[pb.length - 1].z).toBeCloseTo(inteira[inteira.length - 1].z, 2)
    expect(pb[0].z).toBeCloseTo(1 + 0.35 * (2 / 3), 2)
  })
})

describe('o clipe já pintado de uma mídia no XML', () => {
  const original = { nome: video.nome, caminho: video.caminho, largura: 1600, altura: 900, duracao: 20, fps: 29.97, desde: 2 }
  const clipe: Insert = { ...video, nome: 'midia_pb_x.mp4', caminho: 'C:/v/efeitos/midia_pb_x.mp4', largura: 640, altura: 360, duracao: 3.01, enq: { z: 1 / 3, ox: 0.2, oy: 0.1 }, audio: true, volume: 0.5, original }
  it('ele fica no lugar da mídia, e o som vem do arquivo dela, no ponto certo', () => {
    const { v, a, doc } = faixas([clipe])
    const c = filhos(v[1], 'clipitem')[0]
    expect([texto(filho(c, 'name')), n(c, 'start'), n(c, 'end'), n(c, 'in')]).toEqual(['midia_pb_x.mp4', 60, 150, 0])
    const sons = a.flatMap((t) => filhos(t, 'clipitem')).filter((x) => texto(filho(x, 'name')) === 'mar.mp4')
    expect(sons.map((x) => [n(x, 'start'), n(x, 'end'), n(x, 'in'), n(x, 'duration')])).toEqual([[60, 150, 60, 599], [60, 150, 60, 599]])
    // o arquivo original entra uma vez só, com as medidas e as faixas de som dele
    const arq = Array.from(doc.getElementsByTagName('file')).filter((f) => texto(filho(f, 'pathurl')).includes('inserts/mar.mp4'))
    expect(arq).toHaveLength(1)
    const midia = filho(arq[0], 'media')!
    expect(filhos(midia, 'audio').length).toBeGreaterThan(0)
    expect(texto(filho(filho(filho(midia, 'video')!, 'samplecharacteristics')!, 'width'))).toBe('1600')
    expect(texto(filho(arq[0], 'duration'))).toBe('599')
    // e o clipe pintado é só imagem
    const pintado = Array.from(doc.getElementsByTagName('file')).find((f) => texto(filho(f, 'pathurl')).includes('midia_pb_x.mp4'))!
    expect(filhos(filho(pintado, 'media')!, 'audio')).toHaveLength(0)
  })
  it('um vídeo que já entrou mudo ganha as faixas de som quando aparece de novo com ele', () => {
    const { doc, a } = faixas([video, { ...video, inicio: s(200), fim: s(260), audio: true }])
    const arq = Array.from(doc.getElementsByTagName('file')).filter((f) => texto(filho(f, 'pathurl')).includes('inserts/mar.mp4'))
    expect(arq).toHaveLength(1)
    expect(filhos(filho(arq[0], 'media')!, 'audio').length).toBeGreaterThan(0)
    expect(a.flatMap((t) => filhos(t, 'clipitem')).filter((x) => texto(filho(x, 'name')) === 'mar.mp4')).toHaveLength(2)
  })
})
