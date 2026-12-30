// A mídia escolhida na linha do tempo, no Controle de Efeitos: quanto ela dura e os efeitos dela.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Fala, ItemRoteiro } from '../core/tipos'

vi.mock('../lib/supabase', () => ({
  SUPABASE_URL: 'https://exemplo.supabase.co',
  SUPABASE_CHAVE_PUBLICA: 'chave-publica',
  supabase: { auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } },
}))
const { useEditor } = await import('./store')
const { insDe } = await import('../core/inserts')
const { fxDaMidia, fxNovo, mudarEfeitosMidia } = await import('./buscaInserts')
const { durarMidia, trechoDaMidia } = await import('./insercaoPool')
type Insert = import('./buscaInserts').Insert

const imagem = (o: Partial<Insert> = {}) => ({ kind: 'up', nome: 'foto.png', isVideo: false, url: 'blob:x', bid: 1, ...o }) as unknown as Insert
const video = (o: Partial<Insert> = {}) => imagem({ nome: 'clipe.mp4', isVideo: true, dur: 6, ...o })
const fala = (uid: number, start: number, end: number, o: Partial<Fala> = {}) => ({ type: 'row', uid, start, end, cut: false, t: 'oi', words: [{ t: 'oi', s: start, e: end, type: 'word' }], ...o }) as unknown as ItemRoteiro
const por = (...items: ItemRoteiro[]) => useEditor.setState({ vinhetas: [], items, fontes: [{ name: 'a.mp4', size: 1, off: 0, dur: 60, w: 1920, h: 1080, ok: true, fps: 30 }] as never })
const midia = (uid: number, camada = 0) => insDe(useEditor.getState().items.find((x) => x.uid === uid) as Fala, camada) as Insert
const r1 = { uid: 1, camada: 0 }

describe('quanto a mídia dura', () => {
  // (fica das falas 1 a 3, seguidas: 0–4, 4–8 e 8–12 s)
  beforeEach(() => por(fala(1, 0, 4, { v: imagem({ ini: 1, fim: 3 }) } as never), fala(2, 4, 8), fala(3, 8, 12, { v: imagem({ ini: 9, fim: 11 }) } as never)))
  it('diz onde ela está e até onde pode ir: a seguinte da mesma camada', () => {
    const t = trechoDaMidia(r1)!
    expect(t.a).toBeCloseTo(1, 1)
    expect(t.b).toBeCloseTo(3, 1)
    expect(t.ate).toBeCloseTo(trechoDaMidia({ uid: 3, camada: 0 })!.a, 5)
    expect(trechoDaMidia({ uid: 2, camada: 0 })).toBeNull()
    expect(trechoDaMidia({ uid: 1, camada: 1 })).toBeNull()
  })
  it('muda a partir do começo dela, sem passar da outra nem ficar curta demais', () => {
    const { a } = trechoDaMidia(r1)!
    durarMidia(r1, 5)
    expect(trechoDaMidia(r1)!.a).toBeCloseTo(a, 5)
    expect(trechoDaMidia(r1)!.b - a).toBeCloseTo(5, 1)
    durarMidia(r1, 60)
    expect(trechoDaMidia(r1)!.b).toBeCloseTo(trechoDaMidia({ uid: 3, camada: 0 })!.a, 1)
    durarMidia(r1, 0.01)
    expect(trechoDaMidia(r1)!.b - a).toBeCloseTo(0.5, 1)
  })
  it('um vídeo não passa do fim dele, contando o que já foi tirado do começo', () => {
    por(fala(1, 0, 4, { v: video({ ini: 1, fim: 3, mi: 2 }) } as never), fala(2, 4, 8), fala(3, 8, 12))
    expect(trechoDaMidia(r1)!.ate - trechoDaMidia(r1)!.a).toBeCloseTo(4, 1)
    durarMidia(r1, 30)
    expect(trechoDaMidia(r1)!.b - trechoDaMidia(r1)!.a).toBeCloseTo(4, 1)
  })
})

describe('os efeitos da mídia', () => {
  it('o zoom lento da IA é um efeito como os outros, e vira um deles na primeira mudança', () => {
    por(fala(1, 0, 4, { v: imagem({ ef: 'zoomIn' }) } as never), fala(2, 4, 8, { v: imagem({ ef: 'zoomOut' }) } as never))
    expect([fxDaMidia(midia(1))[0].id, fxDaMidia(midia(2))[0].id]).toEqual(['zoomin', 'zoomout'])
    expect(midia(1)).toMatchObject({ ef: 'zoomIn' })
    mudarEfeitosMidia([r1], (fx) => [...fx, fxNovo('vinheta')])
    expect(midia(1).ef).toBeUndefined()
    expect(midia(1).fx!.map((f) => f.id)).toEqual(['zoomin', 'vinheta'])
    expect(midia(2)).toMatchObject({ ef: 'zoomOut' })
  })
  it('vale para todas as escolhidas; sem nenhum, a mídia volta a ficar limpa', () => {
    por(fala(1, 0, 4, { v: imagem() } as never), fala(2, 4, 8, { v: video({ fx: [fxNovo('zoomin')] }) } as never))
    const todas = [r1, { uid: 2, camada: 0 }]
    mudarEfeitosMidia(todas, (fx) => [...fx, fxNovo('glitch')])
    expect([midia(1), midia(2)].map((v) => v.fx!.map((f) => f.id))).toEqual([['glitch'], ['zoomin', 'glitch']])
    mudarEfeitosMidia(todas, () => [])
    expect([midia(1), midia(2)].some((v) => 'fx' in v || 'ef' in v)).toBe(false)
  })
})
