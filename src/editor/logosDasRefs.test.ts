// A logo nas artes enviadas: o editor procura sozinho, uma arte por vez, e o que a pessoa decide vale mais.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Ref } from './criacaoKit'

const guardado = vi.hoisted(() => new Map<string, string>())
vi.stubGlobal('localStorage', { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => guardado.set(k, v), removeItem: (k: string) => guardado.delete(k) })
vi.mock('../lib/supabase', () => ({
  SUPABASE_URL: 'https://exemplo.supabase.co',
  SUPABASE_CHAVE_PUBLICA: 'chave-publica',
  supabase: { auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } },
}))
/** O que o leitor responde para cada arte, na ordem, e o que ele recebeu. */
const leitor = vi.hoisted(() => ({ respostas: [] as unknown[], antes: null as null | (() => void), n: 0 }))
vi.mock('./logoArte', () => ({
  lerLogo: async () => {
    leitor.antes?.()
    const r = leitor.respostas[leitor.n++]
    if (r instanceof Error) throw r
    return r
  },
  guardarLogo: async (l: { id: string }) => ({ id: l.id, w: 100, h: 40, fundo: '', cores: [], partes: 3 }),
  srcDaLogo: ({ id }: { id: string }) => (id === 'sumiu' ? '' : 'data:image/webp;base64,AAAA'),
  midiaDaLogo: () => null,
}))
const { useCriacao, porLogoNaRef } = await import('./criacaoKit')
const G = await import('./logosDasRefs')

const ref = (id: number, o: Partial<Ref> = {}): Ref => ({ id, nome: id + '.png', video: false, capa: '', imagens: ['/9j/AAAA'], cores: [], ...o })
const lida = (id: string, certeza: 'sim' | 'talvez' = 'sim') => ({ id, area: { x: 0.1, y: 0.1, w: 0.5, h: 0.5 }, certeza, solta: true })
const refs = () => useCriacao.getState().refs
beforeEach(() => {
  leitor.respostas = []
  leitor.antes = null
  leitor.n = 0
  useCriacao.setState({ refs: [] })
})

describe('procurar', () => {
  it('a que tem certeza já é a da pessoa; na dúvida, pergunta', async () => {
    useCriacao.setState({ refs: [ref(1), ref(2)] })
    leitor.respostas = [null, lida('a', 'talvez')]
    await G.procurarLogos()
    expect(refs().map((r) => r.logo && [r.logo.logo.id, r.logo.usar])).toEqual([null, ['a', null]])
    expect([G.refDaLogo(refs()), G.refNaDuvida(refs())?.id]).toEqual([null, 2])
    expect(G.useProcura.getState().n).toBe(0)
  })
  it('só a primeira é a estrela, e a mesma arte não é olhada de novo', async () => {
    useCriacao.setState({ refs: [ref(1), ref(2)] })
    leitor.respostas = [lida('a'), lida('b')]
    await G.procurarLogos()
    expect(refs().map((r) => r.logo!.usar)).toEqual([true, false])
    expect(G.refDaLogo(refs())!.id).toBe(1)
    await G.procurarLogos()
    expect(leitor.n).toBe(2)
  })
  it('um vídeo não é olhado, e uma leitura que falha não trava as outras', async () => {
    useCriacao.setState({ refs: [ref(1, { video: true }), ref(2), ref(3)] })
    leitor.respostas = [new Error('não abriu'), lida('c')]
    await G.procurarLogos()
    expect(refs().map((r) => r.logo && r.logo.logo.id)).toEqual([undefined, null, 'c'])
    expect(G.useProcura.getState().n).toBe(0)
  })
  it('o que a pessoa mostrou enquanto isso vale mais do que o achado', async () => {
    useCriacao.setState({ refs: [ref(1)] })
    const dela = await G.achada(lida('mao') as never, 'mao')
    leitor.respostas = [lida('a')]
    leitor.antes = () => porLogoNaRef(1, dela)
    await G.procurarLogos()
    expect(refs()[0].logo).toMatchObject({ por: 'mao', usar: true, logo: { id: 'mao' } })
  })
})

it('usar a logo de uma arte deixa a da outra de lado', () => {
  const l = (id: string, usar: boolean | null) => ({ logo: { id, w: 1, h: 1, fundo: '', cores: [], partes: 1 }, area: { x: 0, y: 0, w: 1, h: 1 }, por: 'sim' as const, solta: true, usar })
  useCriacao.setState({ refs: [ref(1, { logo: l('a', true) }), ref(2, { logo: l('b', false) }), ref(3, { logo: l('c', null) })] })
  porLogoNaRef(2, l('b', true))
  expect(refs().map((r) => r.logo!.usar)).toEqual([false, true, null])
  // (a que não está mais neste navegador não serve)
  useCriacao.setState({ refs: [ref(1, { logo: l('sumiu', true) }), ref(2, { logo: l('b', true) })] })
  expect(G.refDaLogo(refs())!.id).toBe(2)
})

it('sabe em que imagem do pedido está cada arte', () => {
  const v = ref(2, { video: true, imagens: ['x', 'y', 'z'] })
  const xs = [ref(1), v, ref(3)]
  expect(xs.map((r) => G.imagemNoPedido(xs, r))).toEqual([1, 2, 5])
  const sete = Array.from({ length: 7 }, (_, i) => ref(i + 1))
  expect(G.imagemNoPedido(sete, sete[6])).toBe(0)
})

describe('a que a Zivo IA aponta', () => {
  it('precisa ser um retângulo de verdade, numa imagem que foi no pedido', async () => {
    const xs = [ref(1), ref(2, { video: true, imagens: ['x'] })]
    useCriacao.setState({ refs: xs })
    leitor.respostas = Array.from({ length: 9 }, () => lida('ia'))
    const onde = { tem: true, imagem: 1, x0: 100, y0: 100, x1: 800, y1: 600 }
    for (const ruim of [null, 'x', {}, { ...onde, tem: false }, { ...onde, imagem: 0 }, { ...onde, imagem: 2 }, { ...onde, x1: 104 }, { ...onde, y0: 'a' }, { ...onde, x0: 800, x1: 100 }]) expect(await G.logoDaIA(refs(), ruim)).toBeNull()
    expect(leitor.n).toBe(0)
    expect(await G.logoDaIA(refs(), onde)).toMatchObject({ por: 'ia', usar: true, logo: { id: 'ia' } })
    expect(refs()[0].logo).toMatchObject({ por: 'ia' })
  })
})
