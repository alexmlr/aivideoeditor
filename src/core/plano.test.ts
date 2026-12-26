// O plano da exportação precisa sair igual ao do exportar() original do protótipo
// (gabaritos gerados por scripts/gerar-gabaritos-plano.mjs). Os cortes entram na conta do protótipo: o respiro antes de cada
// corte, que é novo, tem os testes dele em trechos.test.ts.
import { describe, expect, it, vi } from 'vitest'
import gab from './__gabaritos__/plano.json'
import type { Motion } from './motion'
import { montarPlano, type ArquivoBanco, type FontePlano } from './plano'
import type { Fala, ItemRoteiro } from './tipos'

vi.mock('./trechos', async (original) => {
  const m = await original<typeof import('./trechos')>()
  return { ...m, calcRanges: (...[items, fontes, fps]: Parameters<typeof m.calcRanges>) => m.calcRanges(items, fontes, fps, true) }
})

type V = Record<string, any>
type MotionProto = Motion & { _arq?: { nome: string; tamanho: number; caminho: string; chave: string }; _som?: { nome: string; caminho: string; tamanho: number; duracao: number } }
type Caso = {
  fontes: FontePlano[]
  items: ItemRoteiro[]
  vid: { fps: number }
  moList: MotionProto[]
  moSomOn: boolean
  mensagem: string | null
  plano: (Record<string, unknown> & { pendentes: unknown[]; creditosYoutube: unknown[] }) | null
}
const casos = gab as unknown as Caso[]

const hit = (v: V) => (v.hits && v.hits.length ? v.hits[v.idx % v.hits.length] : null)
const ytInicio = (v: V) => {
  const h = hit(v)
  return h ? (v.ini0 && v.ini0[h.id]) || 0 : 0
}
const ytChave = (v: V) => {
  const h = hit(v)
  return h ? h.id + ':' + Math.round(ytInicio(v) * 10) : ''
}
function arquivoBanco(it: Fala): ArquivoBanco | null {
  const v = it.v as V
  if (v.kind === 'yt') return v.arquivo && v.arquivo.id === ytChave(v) ? v.arquivo : null
  const h = hit(v)
  return v.arquivo && h && v.arquivo.id === h.id ? v.arquivo : null
}

describe.each(casos.map((c, n) => ({ n, c })))('caso $n', ({ c }) => {
  it('plano igual ao do protótipo', () => {
    const r = montarPlano({
      items: c.items,
      fontes: c.fontes,
      fps: c.vid.fps,
      caminhoDe: (n) => 'C:/MIDIA_OFFLINE/' + n,
      arquivoBanco,
      stockHit: (it) => {
        const h = hit(it.v as V)
        return h ? { id: h.id, pageURL: h.pageURL, video: (h.videos.large && h.videos.large.url) || h.videos.medium.url } : null
      },
      ytHit: (it) => hit(it.v as V),
      ytInicio: (it) => ytInicio(it.v as V),
      motions: c.moList.filter((m) => m._arq && m._arq.chave !== 'velha').map((m) => ({ m, arq: m._arq!, som: m._som ?? null })),
      somOn: c.moSomOn,
    })
    if (!c.plano) {
      expect(r.nFalas).toBe(0)
      return
    }
    const { pendentes, creditosYoutube, ...plano } = c.plano
    // correção intencional em relação ao protótipo: o Center do Premiere é o deslocamento em pixels do quadro
    // (ox × 1920, oy × 1080) dividido pelo tamanho original da mídia
    const corrige = (cam: V, i: number) => {
      const q = c.fontes[i]?.enq || { z: 1, ox: 0, oy: 0 }
      return { ...cam, centroX: Math.round(((q.ox * 1920) / cam.largura) * 1e6) / 1e6, centroY: Math.round(((q.oy * 1080) / cam.altura) * 1e6) / 1e6 }
    }
    const cams = (plano.cameras as V[]).map(corrige)
    // transições: agora escolhidas por insert na plataforma (o roteiro do protótipo não tem nenhuma)
    const broll = (plano.broll as V[]).map((b) => ({ ...b, transicoes: { entrada: null, saida: null } }))
    expect(r.plano).toEqual({ ...plano, broll, cameras: cams, camera: cams[0] })
    expect(r.pendentes).toEqual(pendentes)
    expect(r.creditosYoutube).toEqual(creditosYoutube)
  })
})
