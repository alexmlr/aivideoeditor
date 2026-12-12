// Compara o gerador de XML portado com o gerador original (gerar_video_ct.ps1) nos gabaritos de
// src/xml/__gabaritos__ (gerados por scripts/gerar-gabaritos-xml.mjs). O XML precisa ser idêntico,
// elemento por elemento, atributo por atributo e texto por texto.
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { DOMParser } from '@xmldom/xmldom'
import { describe, expect, it } from 'vitest'
import { caminho, filho, filhos, limparEspacos, serializarXmeml, texto } from './dom'
import { gerarXml, type PlanoXml } from './gerarXml'

const raiz = new URL('../../', import.meta.url)
const ler = (rel: string) => readFileSync(new URL(rel, raiz), 'utf8')
const parse = (xml: string): Document => {
  const d = new DOMParser().parseFromString(xml, 'text/xml') as unknown as Document
  limparEspacos(d)
  return d
}

const REFERENCIA = ler('src/xml/referencia_premiere.xml')
const LUMETRI = ler('Prototipo/Videos_CT/scripts/lumetri_padrao.xml')
const casos: { nome: string; plano: PlanoXml & { semLumetri?: boolean } }[] = JSON.parse(ler('src/xml/__gabaritos__/planos.json'))

/** Forma canônica: uma linha por elemento (caminho, atributos em ordem alfabética, texto). */
function canonico(el: Element, rota = '', out: string[] = []): string[] {
  const aqui = `${rota}/${el.tagName}`
  const attrs = Array.from(el.attributes).map((a) => `${a.name}=${a.value}`).sort().join(' ')
  const els = filhos(el)
  out.push(`${aqui} [${attrs}]${els.length ? '' : ' = ' + JSON.stringify(el.textContent ?? '')}`)
  els.forEach((c, i) => canonico(c, `${aqui}[${i}]`, out))
  return out
}

describe('gerarXml × gerar_video_ct.ps1', () => {
  it('tem gabaritos', () => expect(casos.length).toBeGreaterThan(10))
  for (const { nome, plano } of casos) {
    it(nome, () => {
      const esperado = parse(gunzipSync(readFileSync(new URL(`src/xml/__gabaritos__/${nome}.xml.gz`, raiz))).toString('utf8'))
      const uuid = texto(filho(filho(esperado.documentElement, 'sequence')!, 'uuid'))
      const lumetri = plano.semLumetri ? null : parse(LUMETRI).documentElement
      const doc = gerarXml(plano, { doc: parse(REFERENCIA), lumetri }, uuid)
      const obtido = parse(serializarXmeml(doc)) // passa também pelo serializador
      const a = canonico(obtido.documentElement)
      const b = canonico(esperado.documentElement)
      const i = a.findIndex((l, k) => l !== b[k])
      if (i >= 0 || a.length !== b.length) {
        const k = i >= 0 ? i : Math.min(a.length, b.length)
        expect({ linha: k, obtido: a.slice(k, k + 3), esperado: b.slice(k, k + 3) }).toEqual(null)
      }
    })
  }
})

describe('gerarXml no vídeo vertical', () => {
  it('sequência 1080×1920, inserts cobrindo o quadro e motions numa faixa no meio', () => {
    const base = casos.find((c) => (c.plano.motions ?? []).length && c.plano.broll.length)!.plano
    const plano: PlanoXml = { ...base, quadro: { w: 1080, h: 1920 } }
    const doc = gerarXml(plano, { doc: parse(REFERENCIA), lumetri: null }, 'teste')
    const seq = filho(doc.documentElement, 'sequence')!
    const sc = filho(filho(filho(filho(seq, 'media')!, 'video')!, 'format')!, 'samplecharacteristics')!
    expect([texto(filho(sc, 'width')), texto(filho(sc, 'height'))]).toEqual(['1080', '1920'])
    expect(seq.getAttribute('MZ.Sequence.PreviewFrameSizeWidth')).toBe('1080')
    const escala = (c: Element) =>
      Number(texto(filhos(filhos(c, 'filter')[0], 'effect').flatMap((e) => filhos(e, 'parameter')).find((p) => texto(filho(p, 'parameterid')) === 'scale')!.getElementsByTagName('value')[0] as unknown as Element))
    const trilhas = filhos(filho(filho(seq, 'media')!, 'video')!, 'track')
    const v3 = filhos(trilhas[2], 'clipitem')
    expect(v3.length).toBe(base.motions!.length)
    for (const m of v3) expect(escala(m)).toBe(56.25)
    const b = base.broll[0]
    const v2 = filhos(trilhas[1], 'clipitem')[0]
    expect(escala(v2)).toBeCloseTo(100 * Math.max(1080 / b.largura, 1920 / b.altura), 1)
  })
})

describe('gerarXml com enquadramento da mídia', () => {
  it('insert com enq: escala = zoom × preencher o quadro; Center = deslocamento ÷ tamanho da mídia', () => {
    const base = casos.find((c) => c.plano.broll.length)!.plano
    const b0 = { ...base.broll[0], largura: 1920, altura: 1080, enq: { z: 1.5, ox: -0.5, oy: 0.1 } }
    const plano: PlanoXml = { ...base, broll: [b0], motions: [], quadro: { w: 1080, h: 1920 } }
    const doc = gerarXml(plano, { doc: parse(REFERENCIA), lumetri: null }, 'teste')
    const v2 = filhos(filhos(filho(filho(filho(doc.documentElement, 'sequence')!, 'media')!, 'video')!, 'track')[1], 'clipitem')[0]
    const ef = filhos(v2, 'filter').map((f) => filho(f, 'effect')!).find((e) => texto(filho(e, 'effectid')) === 'basic')!
    const par = (id: string) => filhos(ef, 'parameter').find((p) => texto(filho(p, 'parameterid')) === id)!
    expect(Number(texto(filho(par('scale'), 'value')))).toBeCloseTo(1.5 * Math.max(1080 / 1920, 1920 / 1080) * 100, 1)
    const c = filho(par('center'), 'value')!
    expect(Number(texto(filho(c, 'horiz')))).toBeCloseTo((-0.5 * 1080) / 1920, 5)
    expect(Number(texto(filho(c, 'vert')))).toBeCloseTo((0.1 * 1920) / 1080, 5)
  })
})

describe('gerarXml com transições por insert', () => {
  const D = { tipo: 'dissolve' as const, quadros: 12 }
  const faixaV2 = (tr: { entrada: typeof D | null; saida: typeof D | null }) => {
    const base = casos.find((c) => c.plano.broll.length)!.plano
    const plano: PlanoXml = { ...base, broll: [{ ...base.broll[0], transicoes: tr }], motions: [] }
    const doc = gerarXml(plano, { doc: parse(REFERENCIA), lumetri: null }, 'teste')
    return filhos(filho(filho(filho(doc.documentElement, 'sequence')!, 'media')!, 'video')!, 'track')[1]
  }
  it('sem transição: corte seco nas duas pontas', () => {
    const t = faixaV2({ entrada: null, saida: null })
    expect(filhos(t, 'transitionitem')).toHaveLength(0)
    const c = filhos(t, 'clipitem')[0]
    expect(texto(filho(c, 'start'))).not.toBe('-1')
    expect(texto(filho(c, 'end'))).not.toBe('-1')
  })
  it('só na entrada: um Cross Dissolve start-black, e o fim do clipe fica no lugar', () => {
    const t = faixaV2({ entrada: D, saida: null })
    const trs = filhos(t, 'transitionitem')
    expect(trs).toHaveLength(1)
    expect(texto(filho(trs[0], 'alignment'))).toBe('start-black')
    expect(texto(caminho(trs[0], 'effect/effectid'))).toBe('Cross Dissolve')
    const c = filhos(t, 'clipitem')[0]
    expect(texto(filho(c, 'start'))).toBe('-1')
    expect(texto(filho(c, 'end'))).not.toBe('-1')
  })
  it('só na saída: um Cross Dissolve end-black', () => {
    const t = faixaV2({ entrada: null, saida: D })
    const trs = filhos(t, 'transitionitem')
    expect(trs.map((x) => texto(filho(x, 'alignment')))).toEqual(['end-black'])
    expect(Number(texto(filho(trs[0], 'end'))) - Number(texto(filho(trs[0], 'start')))).toBe(12)
    expect(texto(filho(filhos(t, 'clipitem')[0], 'end'))).toBe('-1')
  })
})

describe('gerarXml com a duração da transição', () => {
  it('curta (6 quadros) na entrada e longa (24) na saída', () => {
    const base = casos.find((c) => c.plano.broll.length)!.plano
    const b0 = { ...base.broll[0], transicoes: { entrada: { tipo: 'dissolve' as const, quadros: 6 }, saida: { tipo: 'dissolve' as const, quadros: 24 } } }
    const plano: PlanoXml = { ...base, broll: [b0], motions: [] }
    const doc = gerarXml(plano, { doc: parse(REFERENCIA), lumetri: null }, 'teste')
    const t = filhos(filho(filho(filho(doc.documentElement, 'sequence')!, 'media')!, 'video')!, 'track')[1]
    const dur = filhos(t, 'transitionitem').map((x) => Number(texto(filho(x, 'end'))) - Number(texto(filho(x, 'start'))))
    expect(dur).toEqual([6, 24])
  })
})

describe('gerarXml com camadas de mídia', () => {
  it('camada 2 na V3, camada 3 na V4, e os motions sobem para a V5', () => {
    const base = casos.find((c) => c.plano.broll.length && (c.plano.motions ?? []).length)?.plano ?? casos.find((c) => c.plano.broll.length)!.plano
    const b0 = base.broll[0]
    const c2 = { ...b0, nome: 'camada2.png', caminho: 'C:/MIDIA_OFFLINE/camada2.png', transicoes: { entrada: null, saida: null } }
    const c3 = { ...b0, nome: 'camada3.png', caminho: 'C:/MIDIA_OFFLINE/camada3.png', transicoes: { entrada: null, saida: null } }
    const plano: PlanoXml = { ...base, brollCamadas: [[c2], [c3]] }
    const doc = gerarXml(plano, { doc: parse(REFERENCIA), lumetri: null }, 'teste')
    const vt = filhos(filho(filho(filho(doc.documentElement, 'sequence')!, 'media')!, 'video')!, 'track')
    const nomes = (k: number) => filhos(vt[k], 'clipitem').map((c) => texto(filho(c, 'name')))
    expect(nomes(2)).toEqual(['camada2.png'])
    expect(nomes(3)).toEqual(['camada3.png'])
    expect(nomes(1)).not.toContain('camada2.png')
    if ((base.motions ?? []).length) expect(nomes(4)).toHaveLength(base.motions!.length)
  })

  it('10 camadas: cria as faixas que faltam (V2 a V11) e os motions vão para a V12', () => {
    const base = casos.find((c) => c.plano.broll.length && (c.plano.motions ?? []).length)?.plano ?? casos.find((c) => c.plano.broll.length)!.plano
    const b0 = base.broll[0]
    const cam = Array.from({ length: 9 }, (_, k) => [{ ...b0, nome: 'c' + (k + 2) + '.png', caminho: 'C:/MIDIA_OFFLINE/c' + (k + 2) + '.png', transicoes: { entrada: null, saida: null } }])
    const doc = gerarXml({ ...base, brollCamadas: cam }, { doc: parse(REFERENCIA), lumetri: null }, 'teste')
    const vt = filhos(filho(filho(filho(doc.documentElement, 'sequence')!, 'media')!, 'video')!, 'track')
    expect(vt.length).toBeGreaterThanOrEqual(12)
    const nomes = (k: number) => filhos(vt[k], 'clipitem').map((c) => texto(filho(c, 'name')))
    for (let k = 0; k < 9; k++) expect(nomes(2 + k)).toEqual(['c' + (k + 2) + '.png'])
    if ((base.motions ?? []).length) expect(nomes(11)).toHaveLength(base.motions!.length)
  })
})
