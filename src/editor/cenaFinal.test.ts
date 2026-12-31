// Um vídeo curto em pé: a legenda, a partir do que a pessoa escolheu para o vídeo, e os motions que aparecem nele.
import { describe, expect, it, vi } from 'vitest'
import type { ItemRoteiro } from '../core/tipos'

vi.mock('../lib/supabase', () => ({
  SUPABASE_URL: 'https://exemplo.supabase.co',
  SUPABASE_CHAVE_PUBLICA: 'chave-publica',
  supabase: { auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } },
}))
const { cfgDoClipe, motionsDoClipe } = await import('./cenaFinal')
const { LARG_MIN, tamanhoLegenda, useLegendas } = await import('./legendas')
const { useEditor } = await import('./store')

describe('a legenda no clipe em pé', () => {
  const cfg = { ...useLegendas.getState(), estilo: 'classica' as never, x: 20, y: 92, larg: 40, tam: 100 }
  it('num vídeo em pé, é a mesma', () => {
    expect(cfgDoClipe(cfg, false)).toBe(cfg)
  })
  it('num deitado, vai para o terço de baixo da tela em pé, no meio, e cresce', () => {
    expect(cfgDoClipe(cfg, true)).toMatchObject({ x: 50, y: 70, larg: null, tam: 135, estilo: 'classica' })
    // (a que mostra uma palavra por vez já é grande)
    expect(cfgDoClipe({ ...cfg, estilo: 'palavra' as never }, true).tam).toBe(115)
    expect(cfgDoClipe({ ...cfg, tam: 190 }, true).tam).toBe(200)
  })
  it('levada para outro lugar só neste vídeo, ela vai com o tamanho escolhido e nunca sai da tela', () => {
    const em = (x: number, y: number, s = 1) => cfgDoClipe(cfg, true, { x, y, s })
    expect(em(0.5, 0.3, 1.2)).toMatchObject({ x: 50, y: 30, tam: 162 })
    for (const [x, y] of [[0.5, 0.01], [0.5, 0.99], [0.2, 0.5], [0.85, 0.5]]) {
      const c = em(x, y)
      const { h } = tamanhoLegenda(c, true)
      expect([c.y - h / 2 >= 0, c.y + h / 2 <= 100], x + ' ' + y).toEqual([true, true])
      expect(c.x - c.larg! / 2, x + ' ' + y).toBeGreaterThanOrEqual(0)
      expect(c.x + c.larg! / 2, x + ' ' + y).toBeLessThanOrEqual(100)
    }
    // (fora do meio, a linha encurta, até o menor espaço que ela pode ter)
    expect(em(0.2, 0.5).larg).toBeLessThan(em(0.5, 0.5).larg!)
    expect(em(0.02, 0.5).larg).toBe(LARG_MIN)
  })
})

describe('os motions de um vídeo curto', () => {
  it('só os que aparecem nele, no tempo dele', () => {
    const fala = (uid: number, start: number) => ({ type: 'row', uid, start, end: start + 5, cut: false, t: 'oi', words: [{ t: 'oi', s: start, e: start + 5, type: 'word' }] }) as unknown as ItemRoteiro
    const mo = (id: string, srcT: number) => ({ id, tpl: 'hl', srcT, dur: 3, campos: { texto: 'Oi' }, kit: 'painel' })
    useEditor.setState({ vinhetas: [], items: [fala(1, 0), fala(2, 5), fala(3, 10), fala(4, 15)], motions: [mo('antes', 3), mo('noComeco', 4.9), mo('dentro', 8), mo('noFim', 14.6), mo('depois', 16)], fontes: [{ name: 'a.mp4', size: 1, off: 0, dur: 30, w: 1920, h: 1080, fps: 30, ok: true }] } as never)
    const dele = motionsDoClipe([5, 15])
    // (o que entra quase no fim não daria para ler; o que já vinha de antes entraria pela metade)
    expect(dele.map((x) => x.m.id)).toEqual(['noComeco', 'dentro'])
    expect(dele[1].inicio).toBeCloseTo(3, 1)
  })
})
