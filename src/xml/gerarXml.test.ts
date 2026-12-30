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
  const clipDe = (extra: Partial<PlanoXml['broll'][0]>) => {
    const base = casos.find((c) => c.plano.broll.length)!.plano
    const b0 = { ...base.broll[0], largura: 1920, altura: 1080, ...extra }
    const doc = gerarXml({ ...base, broll: [b0], motions: [] }, { doc: parse(REFERENCIA), lumetri: null }, 'teste')
    return filhos(filhos(filho(filho(filho(doc.documentElement, 'sequence')!, 'media')!, 'video')!, 'track')[1], 'clipitem')[0]
  }
  const efeito = (n: Element, id: string) => filhos(n, 'filter').map((f) => filho(f, 'effect')!).find((e) => texto(filho(e, 'effectid')) === id)
  const param = (ef: Element, id: string) => filhos(ef, 'parameter').find((p) => texto(filho(p, 'parameterid')) === id)!
  it('insert com recorte: leftcrop/topcrop/rightcrop/bottomcrop do Movimento, em %', () => {
    const ef = efeito(clipDe({ enq: { z: 0.6, ox: 0, oy: 0, c: [0, 0.25, 0.1, 0] } }), 'basic')!
    const val = (id: string) => Number(texto(filho(param(ef, id), 'value')))
    expect([val('leftcrop'), val('topcrop'), val('rightcrop'), val('bottomcrop')]).toEqual([0, 25, 10, 0])
  })
  it('rotação: o Rotation do Movimento, em graus; sem rotação fica 0', () => {
    expect(Number(texto(filho(param(efeito(clipDe({}), 'basic')!, 'rotation'), 'value')))).toBe(0)
    const ef = efeito(clipDe({ enq: { z: 0.6, ox: 0, oy: 0, r: -55 } }), 'basic')!
    expect(Number(texto(filho(param(ef, 'rotation'), 'value')))).toBe(-55)
  })
  it('giro do vídeo principal: o Rotation do Movimento dos cortes da câmera girada', () => {
    const base = casos.find((c) => c.plano.broll.length)!.plano
    const giro = (rotacao?: number) => {
      const doc = gerarXml({ ...base, cameras: base.cameras.map((c) => ({ ...c, rotacao })) }, { doc: parse(REFERENCIA), lumetri: null }, 'teste')
      const v1 = filhos(filhos(filho(filho(filho(doc.documentElement, 'sequence')!, 'media')!, 'video')!, 'track')[0], 'clipitem')
      return new Set(v1.map((n) => Number(texto(filho(param(efeito(n, 'basic')!, 'rotation'), 'value')))))
    }
    expect([...giro()]).toEqual([0])
    expect([...giro(-2.3)]).toEqual([-2.3])
  })
  it('opacidade: efeito Opacity logo depois do Movimento; 100% não cria o efeito', () => {
    expect(efeito(clipDe({}), 'opacity')).toBeUndefined()
    const n = clipDe({ op: 0.4 })
    const ids = filhos(n, 'filter').map((f) => texto(filho(filho(f, 'effect')!, 'effectid')))
    expect(ids.indexOf('opacity')).toBe(ids.indexOf('basic') + 1)
    expect(Number(texto(filho(param(efeito(n, 'opacity')!, 'opacity'), 'value')))).toBe(40)
  })
  it('vídeo com áudio ligado: L/R num par de faixas novo, no volume escolhido, e o arquivo ganha o áudio', () => {
    const base = casos.find((c) => c.plano.broll.some((b) => b.duracao))!.plano
    const b0 = { ...base.broll.find((b) => b.duracao)!, largura: 1920, altura: 1080 }
    const contar = (extra: Partial<PlanoXml['broll'][0]>) => {
      const doc = gerarXml({ ...base, broll: [{ ...b0, ...extra }], motions: [] }, { doc: parse(REFERENCIA), lumetri: null }, 'teste')
      const tracks = filhos(filho(filho(filho(doc.documentElement, 'sequence')!, 'media')!, 'audio')!, 'track')
      const clips = tracks.flatMap((t) => filhos(t, 'clipitem')).filter((c) => texto(filho(c, 'name')) === b0.nome)
      return { doc, tracks: tracks.length, clips }
    }
    const sem = contar({})
    expect(sem.clips.length).toBe(0)
    const com = contar({ audio: true, volume: 0.5 })
    expect(com.tracks).toBe(sem.tracks + 2)
    expect(com.clips.length).toBe(2)
    expect(com.clips.map((c) => texto(caminho(c, 'sourcetrack/trackindex')))).toEqual(['1', '2'])
    const nivel = (c: Element) => texto(caminho(filhos(c, 'filter').map((x) => filho(x, 'effect')!).find((e) => texto(filho(e, 'effectid')) === 'audiolevels')!, 'parameter/value'))
    expect(com.clips.map(nivel)).toEqual(['0.5', '0.5'])
    const v = filhos(filhos(filho(filho(filho(com.doc.documentElement, 'sequence')!, 'media')!, 'video')!, 'track')[1], 'clipitem')[0]
    expect(filhos(caminho(v, 'file/media')!, 'audio').length).toBeGreaterThan(0)
  })
  it('clipe cortado (desde): o vídeo e o áudio começam no ponto da mídia, com a mesma duração', () => {
    const base = casos.find((c) => c.plano.broll.some((b) => b.duracao))!.plano
    const b0 = { ...base.broll.find((b) => b.duracao)!, largura: 1920, altura: 1080, audio: true }
    const clipes = (extra: Partial<PlanoXml['broll'][0]>) => {
      const doc = gerarXml({ ...base, broll: [{ ...b0, ...extra }], motions: [] }, { doc: parse(REFERENCIA), lumetri: null }, 'teste')
      const media = filho(filho(doc.documentElement, 'sequence')!, 'media')!
      const v = filhos(filhos(filho(media, 'video')!, 'track')[1], 'clipitem')[0]
      const au = filhos(filho(media, 'audio')!, 'track').flatMap((t) => filhos(t, 'clipitem')).filter((c) => texto(filho(c, 'name')) === b0.nome)
      return [v, ...au].map((c) => [Number(texto(filho(c, 'in'))), Number(texto(filho(c, 'out')))])
    }
    const sem = clipes({})
    const com = clipes({ desde: 2 })
    const d0 = Math.round(2 * 29.97)
    expect(sem.every(([i]) => i === 0)).toBe(true)
    for (let k = 0; k < com.length; k++) {
      expect(Math.abs(com[k][0] - d0)).toBeLessThanOrEqual(1)
      expect(com[k][1] - com[k][0]).toBe(sem[k][1] - sem[k][0])
    }
  })
  it('slide para a direita: keyframes de Posição (entra de fora pela esquerda, sai pela direita), sem Cross Dissolve', () => {
    const tr = { entrada: { tipo: 'slide' as const, quadros: 12 }, saida: { tipo: 'slide' as const, quadros: 12 } }
    const n = clipDe({ transicoes: tr })
    expect(texto(filho(n, 'start'))).not.toBe('-1')
    const ks = filhos(param(efeito(n, 'basic')!, 'center'), 'keyframe').map((k) => [Number(texto(filho(k, 'when'))), Number(texto(caminho(k, 'value/horiz')))])
    const inQ = Number(texto(filho(n, 'in')))
    const tot = Number(texto(filho(n, 'end'))) - Number(texto(filho(n, 'start')))
    // mídia 16:9 preenchendo o quadro: fica toda fora andando 1 quadro inteiro (Center −1 e +1)
    expect(ks).toEqual([[inQ, -1], [inQ + 12, 0], [inQ + tot - 12, 0], [inQ + tot, 1]])
  })
  it('zoom lento: keyframes de Escala do começo ao fim da mídia (+12%); sem efeito, nenhum keyframe', () => {
    const esc = (n: Element) => filhos(param(efeito(n, 'basic')!, 'scale'), 'keyframe').map((k) => [Number(texto(filho(k, 'when'))), Number(texto(filho(k, 'value')))])
    expect(esc(clipDe({}))).toEqual([])
    const n = clipDe({ efeito: 'zoomIn' })
    const s0 = Number(texto(filho(param(efeito(n, 'basic')!, 'scale'), 'value')))
    const ks = esc(n)
    expect(ks).toHaveLength(2)
    expect(ks[0]).toEqual([Number(texto(filho(n, 'in'))), s0])
    expect(ks[1][1]).toBeCloseTo(s0 * 1.12, 1)
    const out = esc(clipDe({ efeito: 'zoomOut' }))
    expect(out[0][1]).toBeCloseTo(s0 * 1.12, 1)
    expect(out[1][1]).toBeCloseTo(s0, 1)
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

describe('gerarXml com mídias coladas', () => {
  it('mesma faixa: Cross Dissolve entre as duas (alinhado no começo), end -1 na que sai e start -1 na que entra', () => {
    const base = casos.find((c) => c.plano.broll.length)!.plano
    const b0 = base.broll[0]
    const ini = b0.inicio
    const DIS = { tipo: 'dissolve' as const, quadros: 12 }
    const a = { ...b0, inicio: ini, fim: ini + 3, transicoes: { entrada: null, saida: null }, alem: 0.4 }
    const b = { ...b0, inicio: ini + 3, fim: ini + 6, transicoes: { entrada: DIS, saida: null }, cruzada: true }
    const doc = gerarXml({ ...base, broll: [a, b], motions: [] }, { doc: parse(REFERENCIA), lumetri: null }, 'teste')
    const v2 = filhos(filho(filho(filho(doc.documentElement, 'sequence')!, 'media')!, 'video')!, 'track')[1]
    const seq = filhos(v2).map((x) => x.tagName)
    expect(seq).toEqual(['clipitem', 'transitionitem', 'clipitem', ...seq.slice(3)])
    const [ca, cb] = filhos(v2, 'clipitem')
    const t = filhos(v2, 'transitionitem')[0]
    expect(texto(filho(ca, 'end'))).toBe('-1')
    expect(texto(filho(cb, 'start'))).toBe('-1')
    expect(texto(filho(t, 'alignment'))).toBe('start')
    expect(Number(texto(filho(t, 'end'))) - Number(texto(filho(t, 'start')))).toBe(12)
  })
})

describe('gerarXml com a trilha e os efeitos sonoros do vídeo', () => {
  const base = casos.find((c) => (c.plano.motions ?? []).some((m) => m.som))!.plano
  const som = (nome: string, inicio: number, duracao: number) => ({ nome, caminho: 'C:/MIDIA_OFFLINE/audio/' + nome, inicio, duracao })
  const gerar = (sons?: PlanoXml['sons']) => {
    const doc = gerarXml({ ...base, sons }, { doc: parse(REFERENCIA), lumetri: null }, 'teste')
    const seq = filho(doc.documentElement, 'sequence')!
    const num = (c: Element, tag: string) => Number(texto(filho(c, tag)))
    const clipes = filhos(filho(filho(seq, 'media')!, 'audio')!, 'track').map((t) => filhos(t, 'clipitem'))
    return {
      doc,
      fim: num(seq, 'duration'),
      clipes,
      faixas: clipes.map((cs) => cs.map((c) => ({ nome: texto(filho(c, 'name')), de: num(c, 'start'), ate: num(c, 'end'), dentro: num(c, 'out') - num(c, 'in'), lado: texto(caminho(c, 'sourcetrack/trackindex')) }))),
    }
  }
  const sem = gerar()
  const depois = base.inicioConteudo + base.cortes[base.cortes.length - 1].seqFim
  it('sem sons, o XML é o mesmo de antes', () => {
    const ref = canonico(sem.doc.documentElement)
    expect(canonico(gerar([]).doc.documentElement)).toEqual(ref)
    expect(canonico(gerar([[], []]).doc.documentElement)).toEqual(ref)
  })
  it('efeitos sobrepostos em pares L/R diferentes; a trilha num par só dela, depois deles', () => {
    const { faixas, clipes } = gerar([[som('pop.wav', 1, 2), som('passagem.wav', 2, 2), som('aviso.wav', 3.5, 0.5)], [som('trilha.wav', 0, depois)]])
    const novas = faixas.slice(sem.faixas.length)
    expect(novas.map((f) => f.map((c) => c.nome))).toEqual([['pop.wav', 'aviso.wav'], ['pop.wav', 'aviso.wav'], ['passagem.wav'], ['passagem.wav'], ['trilha.wav'], ['trilha.wav']])
    expect(novas.map((f) => f[0].lado)).toEqual(['1', '2', '1', '2', '1', '2'])
    // as faixas de antes não mudaram
    expect(faixas.slice(0, sem.faixas.length)).toEqual(sem.faixas)
    // no volume do arquivo: ele já foi gravado com o volume certo
    const nivel = (c: Element) => texto(caminho(filhos(c, 'filter').map((q) => filho(q, 'effect')!).find((e) => texto(filho(e, 'effectid')) === 'audiolevels')!, 'parameter/value'))
    expect(clipes.slice(sem.clipes.length).flat().map(nivel)).toEqual(Array(8).fill('1'))
  })
  it('nada passa do fim do vídeo', () => {
    const { faixas, fim } = gerar([[som('longo.wav', depois - 1, 5), som('tarde.wav', depois + 0.5, 1)], [som('trilha.wav', 0, depois + 9)]])
    expect(fim).toBe(sem.fim)
    const novas = faixas.slice(sem.faixas.length)
    expect(novas.map((f) => f.map((c) => c.nome))).toEqual([['longo.wav'], ['longo.wav'], ['trilha.wav'], ['trilha.wav']])
    for (const c of novas.flat()) {
      expect(c.ate).toBe(fim)
      expect(c.dentro).toBe(c.ate - c.de)
    }
  })
  it('o mesmo efeito duas vezes: o arquivo é descrito uma vez só', () => {
    const { clipes } = gerar([[som('pop.wav', 1, 0.5), som('pop.wav', 4, 0.5)]])
    const arqs = clipes.slice(sem.clipes.length).flat().map((c) => filho(c, 'file')!)
    expect(arqs).toHaveLength(4)
    expect(new Set(arqs.map((a) => a.getAttribute('id'))).size).toBe(1)
    expect(arqs.filter((a) => filhos(a).length)).toHaveLength(1)
  })
})

describe('gerarXml com a voz dublada', () => {
  const base = casos.find((c) => (c.plano.motions ?? []).some((m) => m.som) && c.plano.cortes.length > 1)!.plano
  const fim = Math.max(...base.cortes.map((c) => c.seqFim))
  const gerar = (voz?: PlanoXml['voz']) => {
    const seq = filho(gerarXml({ ...base, voz }, { doc: parse(REFERENCIA), lumetri: null }, 'teste').documentElement, 'sequence')!
    const de = (tipo: string) => filhos(filho(filho(seq, 'media')!, tipo)!, 'track').map((t) => filhos(t, 'clipitem'))
    return { seq, video: de('video'), audio: de('audio') }
  }
  const num = (c: Element, tag: string) => Number(texto(filho(c, tag)))
  const [sem, com] = [gerar(), gerar({ nome: 'voz_es.wav', caminho: 'C:/v/vozes/voz_es.wav', duracao: fim })]
  it('A1 e A2 têm um clipe só, do começo ao fim da fala, preso um ao outro', () => {
    expect(sem.audio[0]).toHaveLength(base.cortes.length)
    const [a, b] = [com.audio[0], com.audio[1]]
    expect([a.length, b.length]).toEqual([1, 1])
    expect([a[0], b[0]].map((c) => texto(filho(c, 'name')))).toEqual(['voz_es.wav', 'voz_es.wav'])
    expect([a[0], b[0]].map((c) => texto(caminho(c, 'sourcetrack/trackindex')))).toEqual(['1', '2'])
    expect(num(a[0], 'start')).toBe(num(sem.audio[0][0], 'start'))
    expect(num(a[0], 'end')).toBe(Math.max(...sem.audio[0].map((c) => num(c, 'end'))))
    expect(num(a[0], 'out') - num(a[0], 'in')).toBe(num(a[0], 'end') - num(a[0], 'start'))
    const ids = [a[0], b[0]].map((c) => c.getAttribute('id'))
    for (const c of [a[0], b[0]]) expect(filhos(c, 'link').map((l) => texto(filho(l, 'linkclipref')))).toEqual(ids)
  })
  it('a imagem da câmera é a mesma, sem o som dela', () => {
    const lugar = (cs: Element[]) => cs.map((c) => ['start', 'end', 'in', 'out'].map((k) => num(c, k)))
    expect(lugar(com.video[0])).toEqual(lugar(sem.video[0]))
    for (const c of com.video[0]) expect(filhos(c, 'link')).toHaveLength(0)
    expect(sem.video[0].every((c) => filhos(c, 'link').length === 3)).toBe(true)
    // os sons dos motions continuam nas faixas deles
    expect(com.audio.slice(2).map((t) => t.length)).toEqual(sem.audio.slice(2).map((t) => t.length))
    expect(num(com.seq, 'duration')).toBe(num(sem.seq, 'duration'))
  })
})

describe('gerarXml com a abertura e o encerramento', () => {
  const base = casos.find((c) => (c.plano.motions ?? []).length && c.plano.broll.length)!.plano
  const fim = Math.max(...base.cortes.map((c) => c.seqFim))
  const clipe = (nome: string, inicio: number, dur: number, o: Partial<PlanoXml['broll'][0]> = {}): PlanoXml['broll'][0] => ({
    nome, caminho: 'C:/v/abertura/' + nome, largura: 1920, altura: 1080, inicio, fim: inicio + dur, duracao: dur + 0.04, fps: 29.97, transicoes: { entrada: null, saida: null }, ...o,
  })
  const montar = (vinhetas?: PlanoXml['vinhetas'], legenda?: PlanoXml['legenda']) => {
    const seq = filho(gerarXml({ ...base, vinhetas, legenda }, { doc: parse(REFERENCIA), lumetri: null }, 'teste').documentElement, 'sequence')!
    const faixas = filhos(filho(filho(seq, 'media')!, 'video')!, 'track')
    return { seq, faixas, nomes: faixas.map((t) => filhos(t, 'clipitem').map((c) => texto(filho(c, 'name')))) }
  }
  const pontos = (n: Element, param: string) => {
    const ef = filhos(n, 'filter').map((f) => filho(f, 'effect')!).find((e) => texto(filho(e, 'effectid')) === 'basic')!
    return filhos(filhos(ef, 'parameter').find((p) => texto(filho(p, 'parameterid')) === param)!, 'keyframe')
  }
  it('ficam nas faixas acima dos motions, e o resto do vídeo não muda', () => {
    const sem = montar()
    const com = montar([[clipe('abertura.mp4', 0, 4), clipe('fim.mp4', fim, 5)], [clipe('titulo.mov', 0, 4)]])
    const motions = sem.nomes.findLastIndex((l) => l.length)
    expect(com.nomes.slice(0, motions + 1)).toEqual(sem.nomes.slice(0, motions + 1))
    const cima = com.nomes.flatMap((l, k) => l.flatMap((n) => (/^(abertura|fim|titulo)/.test(n) ? [[n, k]] : []))) as [string, number][]
    expect(cima.map(([n]) => n)).toEqual(['abertura.mp4', 'fim.mp4', 'titulo.mov'])
    expect(cima[0][1]).toBeGreaterThan(motions)
    expect(cima[1][1]).toBe(cima[0][1])
    expect(cima[2][1]).toBe(cima[0][1] + 1)
  })
  it('as legendas ficam numa faixa só delas, por cima dos motions e por baixo da abertura', () => {
    const leg = { ...clipe('legendas_x.mov', 0, fim), nota: 'Legendas animadas' }
    const [sem, com, tudo] = [montar(), montar(undefined, leg), montar([[clipe('abertura.mp4', 0, 4)]], leg)]
    const motions = sem.nomes.findLastIndex((l) => l.length)
    for (const x of [com, tudo]) {
      expect(x.nomes.slice(0, motions + 1)).toEqual(sem.nomes.slice(0, motions + 1))
      expect(x.nomes[motions + 1]).toEqual(['legendas_x.mov'])
    }
    expect(tudo.nomes[motions + 2]).toEqual(['abertura.mp4'])
    const c = filhos(com.faixas[motions + 1], 'clipitem')[0]
    const num = (t: string) => Number(texto(filho(c, t)))
    expect([num('start'), num('in')]).toEqual([0, 0])
    expect(num('end') - num('start')).toBe(num('out') - num('in'))
    expect(num('end')).toBe(Math.round(fim * 29.97))
    // do tamanho do vídeo: sem ampliar nem mover
    expect(filhos(filhos(c, 'filter').map((f) => filho(f, 'effect')!).find((e) => texto(filho(e, 'effectid')) === 'basic')!, 'parameter').find((p) => texto(filho(p, 'parameterid')) === 'scale')!.getElementsByTagName('value')[0].textContent).toBe('100')
    // o resto da sequência é o mesmo
    expect(texto(filho(com.seq, 'duration'))).toBe(texto(filho(sem.seq, 'duration')))
  })
  it('a sequência só acaba depois do encerramento', () => {
    const dura = (x: { seq: Element }) => Number(texto(filho(x.seq, 'duration')))
    expect(dura(montar([[clipe('fim.mp4', fim, 5)]])) - dura(montar())).toBeGreaterThan(4 * 29.97)
  })
  it('a passagem de slide vira keyframes de Posição, e a de zoom, de Escala, nos quadros da própria vinheta', () => {
    const anima = [{ x: 3.5, dx: 0, z: 1 }, { x: 3.75, dx: 0.4, z: 1 }, { x: 4, dx: 1, z: 1 }]
    const acha = (x: ReturnType<typeof montar>) => x.faixas.flatMap((t) => filhos(t, 'clipitem')).find((c) => texto(filho(c, 'name')) === 'abertura.mp4')!
    const slide = acha(montar([[clipe('abertura.mp4', 0, 4, { anima })]]))
    expect(pontos(slide, 'center').map((k) => [Number(texto(filho(k, 'when'))), Number(texto(caminho(k, 'value/horiz')))])).toEqual([[105, 0], [112, 0.4], [120, 1]])
    expect(pontos(slide, 'scale')).toHaveLength(0)
    const zoom = acha(montar([[clipe('abertura.mp4', 0, 4, { anima: [{ x: 0, dx: 0, z: 1 }, { x: 4, dx: 0, z: 1.08 }] })]]))
    expect(pontos(zoom, 'scale').map((k) => Number(texto(filho(k, 'value'))))).toEqual([100, 108])
    expect(pontos(zoom, 'center')).toHaveLength(0)
  })
})

describe('gerarXml com blocos em outra velocidade', () => {
  const base = casos.find((c) => c.plano.cortes.length > 2)!.plano
  const gera = (p: PlanoXml) => {
    const doc = parse(serializarXmeml(gerarXml(p, { doc: parse(REFERENCIA), lumetri: null }, 'teste')))
    const midia = filho(filho(doc.documentElement, 'sequence')!, 'media')!
    const clipes = (tipo: string, n = 0) => filhos(filhos(filho(midia, tipo)!, 'track')[n], 'clipitem')
    return { v: clipes('video'), a: clipes('audio') }
  }
  const efeito = (c: Element) => filhos(c, 'filter').map((f) => filho(f, 'effect')!).find((e) => texto(filho(e, 'effectid')) === 'timeremap')
  const n = (c: Element, k: string) => Number(texto(filho(c, k)))
  it('o clipe leva o Time Remap; o in e o out contam na velocidade dele, e os ticks, na da gravação', () => {
    const [c0, c1] = base.cortes
    const { v, a } = gera({ ...base, cortes: [c0, { ...c1, vel: 2 }, ...base.cortes.slice(2)] })
    expect(efeito(v[0])).toBeUndefined()
    const e = efeito(v[1])!
    const de = Object.fromEntries(filhos(e, 'parameter').map((p) => [texto(filho(p, 'parameterid')), texto(filho(p, 'value'))]))
    expect(de).toEqual({ variablespeed: '0', speed: '200', reverse: 'FALSE', frameblending: 'FALSE' })
    expect(n(v[1], 'out') - n(v[1], 'in')).toBe(n(v[1], 'end') - n(v[1], 'start'))
    expect(n(v[1], 'in')).toBe(Math.round((c1.origemInicio / 2) * (30000 / 1001)))
    // 254016000000 ticks por segundo
    expect(n(v[1], 'pproTicksIn') / 254016000000).toBeCloseTo(c1.origemInicio, 1)
    // sem a voz pronta, o som da câmera vai na mesma velocidade
    expect(efeito(a[1])).toBeDefined()
  })
  it('com a voz já pronta nela, o som entra sem velocidade nenhuma', () => {
    const [c0, c1] = base.cortes
    const som = { nome: 'voz.wav', caminho: 'C:\\v\\voz.wav', duracao: 60, desde: 3 }
    const { v, a } = gera({ ...base, voz: undefined, cortes: [c0, { ...c1, vel: 0.5, som }, ...base.cortes.slice(2)] } as PlanoXml)
    expect(efeito(v[1])).toBeDefined()
    expect(efeito(a[1])).toBeUndefined()
    expect(texto(filho(a[1], 'name'))).toBe('voz.wav')
    expect(n(a[1], 'in')).toBe(Math.round(3 * (30000 / 1001)))
  })
})

describe('gerarXml com os blocos de efeitos', () => {
  const base = casos.find((c) => c.plano.broll.length && (c.plano.motions ?? []).length)!.plano
  const faixas = (p: PlanoXml) => {
    const doc = parse(serializarXmeml(gerarXml(p, { doc: parse(REFERENCIA), lumetri: null }, 'teste')))
    const midia = filho(filho(doc.documentElement, 'sequence')!, 'media')!
    return { v: filhos(filho(midia, 'video')!, 'track'), a: filhos(filho(midia, 'audio')!, 'track') }
  }
  const nomes = (t: Element) => filhos(t, 'clipitem').map((c) => texto(filho(c, 'name')))
  const n = (c: Element, k: string) => Number(texto(filho(c, k)))
  const [c0, c1] = base.cortes
  const tratado = (c: typeof c0, nome: string) => ({ nome, caminho: 'C:/v/efeitos/' + nome, duracao: c.seqFim - c.seqInicio, seqInicio: c.seqInicio, seqFim: c.seqFim })
  it('ficam numa faixa logo acima da câmera, no lugar exato do bloco, e o resto sobe uma faixa', () => {
    const antes = faixas(base)
    const { v, a } = faixas({ ...base, tratados: [tratado(c0, 'efeito_vhs.mp4'), tratado(c1, 'efeito_pb.mp4')] })
    expect(v).toHaveLength(antes.v.length + 1)
    expect(nomes(v[1])).toEqual(['efeito_vhs.mp4', 'efeito_pb.mp4'])
    const [cam, ef] = [filhos(v[0], 'clipitem'), filhos(v[1], 'clipitem')]
    for (const k of [0, 1]) expect([n(ef[k], 'start'), n(ef[k], 'end'), n(ef[k], 'in')]).toEqual([n(cam[k], 'start'), n(cam[k], 'end'), 0])
    // a câmera continua inteira embaixo, e os inserts e os motions são os mesmos
    expect(nomes(v[0])).toEqual(nomes(antes.v[0]))
    antes.v.slice(1).forEach((t, k) => expect(nomes(v[k + 2])).toEqual(nomes(t)))
    // e o som não muda
    expect(a.map(nomes)).toEqual(antes.a.map(nomes))
  })
  it('num momento de impacto, o clipe com o efeito ganha os quadros-chave da moldura', () => {
    const { v } = faixas({ ...base, tratados: [{ ...tratado(c0, 'e.mp4'), anima: [{ q: 0, s: 1, x: 0, y: 0 }, { q: 12, s: 0.5, x: 480, y: 270 }] }] })
    const chaves = filhos(filhos(v[1], 'clipitem')[0], 'filter').flatMap((f) => filhos(filho(f, 'effect')!, 'parameter')).filter((p) => texto(filho(p, 'parameterid')) === 'scale').flatMap((p) => filhos(p, 'keyframe'))
    expect(chaves.map((k) => Number(texto(filho(k, 'value'))))).toEqual([100, 50])
  })
  it('sem efeitos, o XML é o mesmo de antes', () => {
    expect(serializarXmeml(gerarXml({ ...base, tratados: [] }, { doc: parse(REFERENCIA), lumetri: null }, 'teste'))).toBe(serializarXmeml(gerarXml(base, { doc: parse(REFERENCIA), lumetri: null }, 'teste')))
  })
})
