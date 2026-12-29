// "Corrigir palavra" (Tratamento de áudio): o que vai para a IA, a palavra nova no roteiro e a volta para como era. O encaixe do
// som na gravação tem o teste dele (core/audio/palavra.test.ts): aqui ele é simulado.
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Encaixe, PedidoEncaixe } from '../core/audio/palavra'
import type { Fala, ItemRoteiro, PalavraFala } from '../core/tipos'
import { marcarAdmin } from './quemVe'

// (as mensagens cruas dos serviços só o administrador lê)
marcarAdmin(true)

vi.mock('../lib/supabase', () => ({
  SUPABASE_URL: 'https://exemplo.supabase.co',
  SUPABASE_CHAVE_PUBLICA: 'chave-publica',
  supabase: { auth: { getSession: async () => ({ data: { session: { access_token: 'tk' } } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } },
}))
const { cabe } = vi.hoisted(() => ({ cabe: { sim: true } }))
vi.mock('./vozIA', async (real) => {
  const som = (a: number, b: number) => new Float32Array(Math.round((b - a) * 48000)).fill(0.2)
  return {
    ...(await real<typeof import('./vozIA')>()),
    lerCanais: async (a: number, b: number) => ({ getChannelData: () => som(a, b) }),
    lerOriginal: async (a: number, b: number) => som(a, b),
    para16: async (x: Float32Array) => new Float32Array(Math.ceil(x.length / 3)),
  }
})
vi.mock('./vozEstado', async (real) => {
  /** A palavra nova no lugar exato da velha; as versões seguintes são um pouco piores. */
  const encaixar = (p: PedidoEncaixe, k: number): Encaixe => {
    const [s, e] = [p.palavras[p.de].s, p.palavras[p.ate].e]
    const n = Math.round((e - s) * p.sr)
    return {
      ini: Math.round(s * p.sr), voz: new Float32Array(n).fill(0.1 * (k + 1)), fundo: new Float32Array(n), entra: 480, sai: 480, de: p.de, ate: p.ate,
      palavras: Array.from({ length: p.novas }, (_, j) => ({ s: s + ((e - s) * j) / p.novas, e: s + ((e - s) * (j + 1)) / p.novas })),
      custo: k, conta: { estica: 1, tom: 1, ganho: 1, juntas: [1, 1], pausas: [false, false] },
    }
  }
  return {
    ...(await real<typeof import('./vozEstado')>()),
    pedir: async (m: { pedidos: PedidoEncaixe[] }) => ({ encaixes: m.pedidos.map((p, k) => (cabe.sim ? encaixar(p, k) : null)) }),
  }
})
vi.stubGlobal('localStorage', { getItem: () => null, setItem() {}, removeItem() {} })
vi.useFakeTimers()
afterAll(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const { useEditor } = await import('./store')
const { acharNoRoteiro } = await import('./acharPalavra')
const { alvoDe, autorizar, escolherVersao, regravar, usePalavraIA } = await import('./palavraIA')
const { remendosDe } = await import('./remendos')

const fala = (uid: number, s0: number, t: string) => {
  const words: PalavraFala[] = t.split(' ').map((p, k) => ({ t: p, s: s0 + k * 0.5, e: s0 + k * 0.5 + 0.4, cut: false }))
  return { type: 'row', uid, start: s0, end: words[words.length - 1].e, cut: false, t, words } as unknown as ItemRoteiro
}
const ROTEIRO = [fala(1, 0, 'O preço da casa subiu muito este ano.'), fala(2, 5, 'Quem compra uma casa pensa no futuro da família.'), fala(3, 11, 'Fale com a gente.')]
const pedidos: { url: string; dados: Record<string, unknown>; amostra: Blob }[] = []
/** O servidor: três versões da frase pedida, com o tempo de cada letra, ou o erro. */
const responder = (erro = '') =>
  vi.stubGlobal('fetch', async (url: string, o: { body: FormData }) => {
    const dados = JSON.parse(String(o.body.get('dados')))
    pedidos.push({ url, dados, amostra: o.body.get('amostra') as Blob })
    if (erro) return new Response(JSON.stringify({ erro }), { status: 502 })
    const c = [...(dados.texto as string)]
    const letras = { c, s: c.map((_, k) => k * 0.05), e: c.map((_, k) => (k + 1) * 0.05) }
    return new Response(JSON.stringify({ versoes: Array(3).fill({ audio: btoa('\0'.repeat(960)), letras }), custo: 0.02 }))
  })
/** Regrava a vez n de `errada`, com o relógio andando. */
const corrigir = async (errada: string, certa: string, n = 0) => {
  const p = regravar(acharNoRoteiro(useEditor.getState().items, errada)[n], certa)
  await vi.advanceTimersByTimeAsync(1000)
  await p
}
const palavras = (uid: number) => (useEditor.getState().items.find((it) => it.type === 'row' && it.uid === uid) as Fala).words!
const texto = (uid: number) => palavras(uid).map((w) => w.t).join(' ')

beforeEach(() => {
  pedidos.length = 0
  cabe.sim = true
  responder()
  autorizar(true)
  useEditor.setState((s) => ({ token: s.token + 1, items: ROTEIRO, custoIA: 0, idioma: 'PT-BR', fontes: [{ id: 1, name: 'a.mp4', size: 1, off: 0, dur: 14 }] as unknown as typeof s.fontes }))
})

describe('corrigir uma palavra', () => {
  it('manda a frase certa e a amostra da voz, e só a palavra muda no roteiro', async () => {
    await corrigir('casa', 'terra', 1)
    expect(pedidos).toHaveLength(1)
    expect(pedidos[0].url).toBe('https://exemplo.supabase.co/functions/v1/regravar-palavra')
    expect(pedidos[0].dados).toMatchObject({ texto: 'Quem compra uma terra pensa no futuro da família.', idioma: 'pt', versoes: 3, autorizo: true })
    // a amostra é um WAV só das falas (uns 11 s), e não o vídeo
    expect(pedidos[0].amostra.size / 2 / 48000).toBeGreaterThan(5)
    expect(pedidos[0].amostra.size / 2 / 48000).toBeLessThan(14)
    expect(texto(2)).toBe('Quem compra uma terra pensa no futuro da família.')
    expect(palavras(2)[3]).toMatchObject({ nova: true, s: 6.5, e: 6.9 })
    expect(palavras(2).filter((w) => w.nova)).toHaveLength(1)
    expect(texto(1)).toBe('O preço da casa subiu muito este ano.')
    expect(useEditor.getState().custoIA).toBeCloseTo(0.02)
    expect(usePalavraIA.getState()).toMatchObject({ fase: '', pct: 0, erro: '', onde: null })
    const [m] = remendosDe(useEditor.getState(), 48000)
    expect(m.s).toBeCloseTo(6.5, 4)
    expect(m.x[0]).toBeCloseTo(0.1)
  })
  it('troca de versão e volta para como era, sem outro pedido', async () => {
    await corrigir('casa', 'terra', 1)
    const { feita } = usePalavraIA.getState()
    escolherVersao(feita, 2)
    expect(remendosDe(useEditor.getState(), 48000)[0].x[0]).toBeCloseTo(0.3)
    escolherVersao(feita, -1)
    expect(remendosDe(useEditor.getState(), 48000)).toEqual([])
    expect(palavras(2).map(({ t, s, e }) => ({ t, s, e }))).toEqual((ROTEIRO[1] as Fala).words!.map(({ t, s, e }) => ({ t, s, e })))
    escolherVersao(feita, 0)
    expect(texto(2)).toContain('uma terra pensa')
    expect(pedidos).toHaveLength(1)
  })
  it('duas palavras no lugar de uma', async () => {
    await corrigir('futuro', 'dia seguinte')
    expect(texto(2)).toBe('Quem compra uma casa pensa no dia seguinte da família.')
    expect(palavras(2).filter((w) => w.nova).map((w) => w.t)).toEqual(['dia', 'seguinte'])
  })
  it('corrigida de novo: vale a nova, e "como era" traz a da gravação', async () => {
    await corrigir('casa', 'terra', 1)
    await corrigir('terra', 'fazenda')
    expect(pedidos[1].dados.texto).toBe('Quem compra uma fazenda pensa no futuro da família.')
    expect(texto(2)).toContain('uma fazenda pensa')
    expect(remendosDe(useEditor.getState(), 48000)).toHaveLength(1)
    escolherVersao(usePalavraIA.getState().feita, -1)
    expect(texto(2)).toBe((ROTEIRO[1] as Fala).t)
  })
  it('sem a autorização da voz ou sem a palavra certa, não chama a IA', async () => {
    autorizar(false)
    await corrigir('casa', 'terra')
    autorizar(true)
    await corrigir('casa', '  ')
    expect(pedidos).toHaveLength(0)
    expect(alvoDe(undefined, 'terra')).toBeNull()
  })
  it('com erro, o roteiro fica como estava', async () => {
    responder('A ElevenLabs está ocupada.')
    await corrigir('casa', 'terra')
    expect(usePalavraIA.getState()).toMatchObject({ fase: 'erro', erro: 'A ElevenLabs está ocupada.', feita: '', onde: null })
    expect(useEditor.getState().items).toBe(ROTEIRO)
    expect(useEditor.getState().custoIA).toBe(0)
    // a IA falou, mas nenhuma versão coube no lugar: o pedido foi cobrado
    responder()
    cabe.sim = false
    await corrigir('casa', 'terra')
    expect(usePalavraIA.getState().erro).toMatch(/Não deu para encaixar/)
    expect(useEditor.getState().items).toBe(ROTEIRO)
    expect(useEditor.getState().custoIA).toBeCloseTo(0.02)
  })
  it('abriu outro vídeo no meio: a palavra não entra nele', async () => {
    const p = regravar(acharNoRoteiro(ROTEIRO, 'casa')[0], 'terra')
    await vi.advanceTimersByTimeAsync(20)
    useEditor.setState((s) => ({ token: s.token + 1 }))
    await vi.advanceTimersByTimeAsync(1000)
    await p
    expect(useEditor.getState().items).toBe(ROTEIRO)
    expect(usePalavraIA.getState().feita).toBe('')
  })
})
