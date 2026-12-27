// A etapa Motion precisa dar exatamente o mesmo resultado das funções originais do protótipo
// (gabaritos gerados por scripts/gerar-gabaritos-motion.mjs, com os textos genéricos do app novo).
import { describe, expect, it } from 'vitest'
import gab from './__gabaritos__/motion.json'
import {
  moAcharTrecho, moAparar, moAplicarAuto, moAplicarPedidos, moArrastaDur, moCalcSugs, moCamposDeTexto, moCamposPadrao, moPedDur, moPedInfo,
  moPedidosIA, moSugeridos, moTextoPedidos, moTextoRoteiro, moTplAuto, moUmaPalavra, MO_TPL, type Motion, type Pedido, type RespostaMotion, type TplId,
} from './motion'
import { calcRanges, src2ed } from './trechos'
import type { Fala, Fonte, ItemRoteiro } from './tipos'

type Lote = { lst: Motion[]; resposta: { motions: RespostaMotion[] } | null; enviado: string | null; novos: Motion[] }
type Caso = {
  fontes: Fonte[]
  items: ItemRoteiro[]
  vid: { fps: number }
  edDur: number
  padrao: { i: number; wi: number; r: Record<TplId, Record<string, string>> }[]
  novos: { i: number; txt: string; r: Record<TplId, Record<string, string>> }[]
  marcas: { i: number; sel: number[]; dur: number | null; inf: unknown; tpl: TplId | null; pedDur: number; campos: unknown }[]
  trechos: { i: number; tr: string; r: number[] }[]
  lst0: Motion[]
  sugs: unknown[]
  pedidos: (Lote & { peds: Pedido[] })[]
  autos: Lote[]
  arrastes: { m: Motion; lado: 'e' | 'd'; t: number; srcT: number; dur: number }[]
}
const casos = gab.casos as unknown as Caso[]
const TPLS = Object.keys(casos.find((c) => c.padrao.length)!.padrao[0].r) as TplId[]

/** O protótipo numera os motions novos com m1, m2… a cada ação. */
const contador = () => {
  let n = 0
  return () => 'm' + ++n
}
/** Os motions do protótipo trazem xf: undefined (o JSON não guarda). */
const semXf = (ms: Motion[]) => ms.map((m) => ({ ...m }))

it('Lettering: uma palavra só', () => {
  for (const u of gab.uma) expect(moUmaPalavra(u.s)).toBe(u.r)
})

describe.each(casos.map((c, n) => ({ n, c })))('caso $n', ({ c }) => {
  const fps = c.vid.fps
  const { ranges, edDur } = calcRanges(c.items, c.fontes, fps, true)
  const fala = (i: number) => c.items[i] as Fala

  it('campos padrão e a partir do texto', () => {
    expect(edDur).toBe(c.edDur)
    for (const x of c.padrao) for (const t of TPLS) expect(moCamposPadrao(t, c.items, fala(x.i), x.wi)).toEqual(x.r[t])
    for (const x of c.novos) for (const t of TPLS) expect(moCamposDeTexto(t, x.txt, c.items, fala(x.i))).toEqual(x.r[t])
  })

  it('palavras marcadas: duração, template automático e rascunho', () => {
    for (const x of c.marcas) {
      const inf = moPedInfo(fala(x.i), x.sel, ranges, edDur)
      expect(inf).toEqual(x.inf)
      expect(moPedDur(inf, x.dur)).toBe(x.pedDur)
      if (inf) {
        expect(moTplAuto(inf)).toBe(x.tpl)
        expect(moCamposDeTexto(x.tpl!, inf.texto, c.items, fala(x.i))).toEqual(x.campos)
      }
    }
  })

  it('trecho citado pela IA', () => {
    for (const x of c.trechos) expect(moAcharTrecho(fala(x.i), x.tr)).toEqual(x.r)
  })

  it('sugestões por regras', () => {
    expect(moCalcSugs(c.items, c.lst0)).toEqual(c.sugs)
  })

  it('IA com falas marcadas', () => {
    for (const x of c.pedidos) {
      const peds = moPedidosIA(c.items, x.peds, ranges, edDur)
      let novos: Motion[]
      if (!peds.length) {
        // sem nenhuma palavra mantida marcada, o protótipo cai no roteiro inteiro
        expect(moTextoRoteiro(c.items, x.lst, ranges, edDur)).toBe(x.enviado)
        novos = moAplicarAuto(c.items, x.lst, x.resposta ? x.resposta.motions : null, ranges, edDur, contador())
      } else {
        expect(moTextoPedidos(c.items, peds)).toBe(x.enviado)
        novos = moAplicarPedidos(c.items, peds, x.resposta ? x.resposta.motions : [], contador())
      }
      expect(semXf(novos)).toEqual(x.novos)
    }
  })

  it('IA no roteiro inteiro', () => {
    for (const x of c.autos) {
      if (x.enviado != null) expect(moTextoRoteiro(c.items, x.lst, ranges, edDur)).toBe(x.enviado)
      const novos = moAplicarAuto(c.items, x.lst, x.resposta ? x.resposta.motions : null, ranges, edDur, contador())
      expect(semXf(novos)).toEqual(x.novos)
    }
  })

  it('alças da faixa', () => {
    for (const x of c.arrastes) {
      const r = moArrastaDur(x.lado, src2ed(ranges, edDur, x.m.srcT), x.m.dur, x.t, ranges)
      expect(r.srcT ?? x.m.srcT).toBe(x.srcT)
      expect(r.dur).toBe(x.dur)
    }
  })
})

describe('os textos montados por regras', () => {
  const fala = 'É porque você bate o olho e sabe exatamente o que aquela marca representa.'
  it('cortados no meio, não terminam numa palavra que pede continuação', () => {
    expect(moAparar({ numero: '100%', legenda: 'É porque você bate o' }, fala)).toEqual({ numero: '100%', legenda: 'É porque você bate' })
    expect(moAparar({ texto: 'é porque você bate o olho e' }, fala).texto).toBe('é porque você bate o olho')
    expect(moAparar({ itens: 'sabe exatamente o que\nmarca representa' }, fala).itens).toBe('sabe exatamente\nmarca representa')
    expect(moAparar({ texto: 'Assim, e' }, 'Assim, e só assim, funciona').texto).toBe('Assim')
  })
  it('o fim da fala, o que continua no outro campo e o que não veio dela ficam como estão', () => {
    expect(moAparar({ texto: 'você não sabe como' }, 'Isso você não sabe como.').texto).toBe('você não sabe como')
    expect(moAparar({ rotulo: 'É porque', texto: 'você bate o olho' }, fala)).toEqual({ rotulo: 'É porque', texto: 'você bate o olho' })
    expect(moAparar({ legenda: 'e ative o' }, fala).legenda).toBe('e ative o')
    expect(moAparar({ texto: 'o' }, fala).texto).toBe('o')
    expect(moAparar({ texto: 'escolha o plano A' }, 'escolha o plano A agora').texto).toBe('escolha o plano A')
  })
  it('a palavra em destaque continua na frase', () => {
    expect(moAparar({ texto: 'ele vai para', destaque: 'para' }, 'ele vai para a rua')).toEqual({ texto: 'ele vai', destaque: 'ele' })
    expect(moAparar({ texto: 'você bate o', destaque: 'bate' }, fala)).toEqual({ texto: 'você bate', destaque: 'bate' })
  })
})

describe('os tipos sugeridos para o texto marcado', () => {
  const sug = (texto: string) => moSugeridos({ texto, ix: texto.split(' ').map((_, i) => i) })
  it('começam pelo automático, sem repetir, e são no máximo oito', () => {
    for (const t of ['Criatividade', 'mais de 80% das pessoas', 'planejar, gravar, editar e publicar o vídeo', 'uma frase bem longa que explica com calma o que a pessoa quer dizer no vídeo dela']) {
      const ks = sug(t)
      expect(ks[0]).toBe(moTplAuto({ texto: t, ix: t.split(' ').map((_, i) => i) }))
      expect(new Set(ks).size).toBe(ks.length)
      expect(ks.length).toBeLessThanOrEqual(8)
      expect(ks.length).toBeGreaterThanOrEqual(6)
      for (const k of ks) expect(MO_TPL[k]).toBeTruthy()
    }
  })
  it('seguem o assunto', () => {
    expect(sug('custa só R$ 97 hoje')).toContain('pr')
    expect(sug('mais de 80% das pessoas')).toEqual(expect.arrayContaining(['an', 'nb']))
    expect(sug('me segue no instagram')).toEqual(expect.arrayContaining(['so', 'bt']))
    expect(sug('eu sou a Ana')).toContain('nc')
    expect(sug('antes era difícil')).toContain('vs')
    expect(sug('Você sabia disso?')).toContain('qz')
  })
})
