// A legenda de um clipe em pé, a partir do que a pessoa escolheu para o vídeo.
import { describe, expect, it, vi } from 'vitest'

vi.mock('../lib/supabase', () => ({
  SUPABASE_URL: 'https://exemplo.supabase.co',
  SUPABASE_CHAVE_PUBLICA: 'chave-publica',
  supabase: { auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } },
}))
const { cfgDoClipe } = await import('./cenaFinal')
const { useLegendas } = await import('./legendas')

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
})
