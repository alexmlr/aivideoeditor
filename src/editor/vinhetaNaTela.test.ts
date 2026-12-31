// A logo da abertura arrastada na prévia: o lugar e o tamanho dela em relação ao modelo.
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../lib/supabase', () => ({
  SUPABASE_URL: 'https://exemplo.supabase.co',
  SUPABASE_CHAVE_PUBLICA: 'chave-publica',
  supabase: { auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } },
}))
const { useEditor } = await import('./store')
const V = await import('./vinhetas')
const N = await import('./vinhetaNaTela')

const lugar = () => V.noVideo('abre')!.modelo.lugar
beforeEach(() => {
  useEditor.setState({ vinhetas: [], items: [], fontes: [{ name: 'a.mp4', size: 1, off: 0, dur: 60, ok: true, fps: 30, w: 1920, h: 1080 }] } as never)
  V.trocarModelo('abre', 'neon')
  V.mudarModelo('abre', { logo: { pool: 'logo', nome: 'logo.png', url: 'blob:logo', video: false }, lugar: undefined })
  V.inserirVinheta('abre', false)
})

describe('o lugar da logo', () => {
  it('muda só o que foi pedido, e o resto fica', () => {
    N.porLugarLogo('abre', { x: 0.12345, y: -0.2 })
    expect(lugar()).toEqual({ x: 0.1235, y: -0.2, s: 1 })
    N.porLugarLogo('abre', { s: 1.5 })
    expect(lugar()).toEqual({ x: 0.1235, y: -0.2, s: 1.5 })
  })
  it('o tamanho tem limite dos dois lados', () => {
    N.porLugarLogo('abre', { s: 99 })
    expect(lugar()!.s).toBe(N.LOGO_MAX)
    N.porLugarLogo('abre', { s: 0 })
    expect(lugar()!.s).toBe(N.LOGO_MIN)
  })
  it('de volta ao lugar do modelo, não sobra nada guardado', () => {
    N.porLugarLogo('abre', { x: 0.2, s: 1.4 })
    N.porLugarLogo('abre', null)
    expect(lugar()).toBeUndefined()
    N.porLugarLogo('abre', { x: 0.2 })
    N.porLugarLogo('abre', { x: 0, y: 0 })
    expect(lugar()).toBeUndefined()
  })
  it('tirada da abertura, o lugar dela sai junto', () => {
    N.useLogoNaTela.setState({ lado: 'abre' })
    N.porLugarLogo('abre', { x: 0.2 })
    N.tirarLogo('abre')
    expect(V.noVideo('abre')!.modelo).toMatchObject({ logo: undefined, lugar: undefined })
    expect(N.useLogoNaTela.getState().lado).toBeNull()
  })
})
