// "Subir a trilha nesta mídia", no Controle de Efeitos: o que fica na mídia e o que muda no som do vídeo.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SOBE_COM } from '../core/audio/sons'
import type { Fala, ItemRoteiro } from '../core/tipos'

vi.mock('../lib/supabase', () => ({
  SUPABASE_URL: 'https://exemplo.supabase.co',
  SUPABASE_CHAVE_PUBLICA: 'chave-publica',
  supabase: { auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } },
}))
const { useEditor } = await import('./store')
const { insDe } = await import('../core/inserts')
const { definirSubida } = await import('./buscaInserts')
const { trechoDaMidia } = await import('./insercaoPool')
const { misturaAgora, useCriados } = await import('./sonsVideo')
type Insert = import('./buscaInserts').Insert

const imagem = (o: Partial<Insert> = {}) => ({ kind: 'up', nome: 'foto.png', isVideo: false, url: 'blob:x', bid: 1, ...o }) as unknown as Insert
const fala = (uid: number, start: number, end: number, o: Partial<Fala> = {}) => ({ type: 'row', uid, start, end, cut: false, t: 'oi', words: [{ t: 'oi', s: start, e: end, type: 'word' }], ...o }) as unknown as ItemRoteiro
const midia = (uid: number, camada = 0) => insDe(useEditor.getState().items.find((x) => x.uid === uid) as Fala, camada) as Insert
const r1 = { uid: 1, camada: 0 }
const r2 = { uid: 2, camada: 1 }
/** Um tom que dura o vídeo todo. */
const x = Float32Array.from({ length: 48000 * 14 }, (_, i) => 0.1 * Math.sin(i / 17))
const em = (t: number) => misturaAgora()!.trilha!.ganho(t)

describe('subir a trilha com a mídia', () => {
  beforeEach(() => {
    // (a primeira na camada de baixo, de 1 a 3 s; a segunda na de cima, de 5 a 7 s)
    useEditor.setState((s) => ({
      token: s.token + 1,
      vinhetas: [],
      items: [fala(1, 0, 4, { v: imagem({ ini: 1, fim: 3 }) } as never), fala(2, 4, 8, { v1: imagem({ ini: 5, fim: 7 }) } as never), fala(3, 8, 12)],
      fontes: [{ id: 7, name: 'a.mp4', size: 1, off: 0, dur: 60, w: 1920, h: 1080, ok: true, fps: 30 }] as never,
      sons: [{ id: 'trilha', tipo: 'trilha', som: 'm', nome: 'Calma', vol: -18, sobe: false }] as never,
    }))
    useCriados.setState({ lista: [{ id: 'm', tipo: 'trilha', nome: 'Calma', pedido: '', som: { l: x, r: x, cheia: x.length, lufs: -23, pico: 0.1 }, barras: [] }] as never })
  })
  it('ligada, começa com a força e a transição de sempre; cada régua muda só o que é dela', () => {
    definirSubida([r1], {})
    expect(midia(1).sobe).toEqual(SOBE_COM.padrao)
    definirSubida([r1], { db: 14 })
    expect(midia(1).sobe).toEqual({ ...SOBE_COM.padrao, db: 14 })
    definirSubida([r1], { s: 2 })
    expect(midia(1).sobe).toEqual({ db: 14, s: 2 })
    definirSubida([r1], null)
    expect(midia(1)).not.toHaveProperty('sobe')
  })
  it('em várias mídias de uma vez, em qualquer camada, cada uma guarda o que já tinha', () => {
    definirSubida([r2], { s: 0.3 })
    definirSubida([r1, r2], { db: 12 })
    expect([midia(1).sobe, midia(2, 1)?.sobe]).toEqual([{ db: 12, s: SOBE_COM.padrao.s }, { db: 12, s: 0.3 }])
  })
  it('a música sobe exatamente enquanto a mídia aparece, em qualquer camada, e segue a mídia que muda de tamanho', () => {
    const antes = em(2)
    expect(em(6)).toBeCloseTo(antes, 9)
    definirSubida([r1, r2], { db: 10, s: 0.2 })
    for (const r of [r1, r2]) {
      const { a, b } = trechoDaMidia(r)!
      expect(20 * Math.log10(em((a + b) / 2) / antes)).toBeCloseTo(10, 5)
      expect(em(a - 0.02)).toBeCloseTo(antes, 6)
      expect(em(b + 0.02)).toBeCloseTo(antes, 6)
    }
    definirSubida([r1], null)
    expect(em(2)).toBeCloseTo(antes, 9)
    expect(em(6)).toBeGreaterThan(antes)
  })
})
