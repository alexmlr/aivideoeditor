// "Reels e Shorts": o que vai no pedido à IA e a lista de momentos (os novos entram depois, sem repetir os que a pessoa já tem).
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { TrechoIA } from '../core/clipes'
import type { ItemRoteiro } from '../core/tipos'

vi.mock('../lib/supabase', () => ({
  SUPABASE_URL: 'https://exemplo.supabase.co',
  SUPABASE_CHAVE_PUBLICA: 'chave-publica',
  supabase: { auth: { getSession: async () => ({ data: { session: { access_token: 'tk' } } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } },
}))
const { useEditor } = await import('./store')
const C = await import('./clipes')

/** Uma fala de 5 s, com dez palavras. */
const fala = (uid: number) => {
  const start = (uid - 1) * 6
  return { type: 'row', uid, start, end: start + 5, cut: false, t: 'fala ' + uid, words: Array.from({ length: 10 }, (_, i) => ({ t: 'p' + i, s: start + i * 0.5, e: start + i * 0.5 + 0.45, type: 'word' })) } as unknown as ItemRoteiro
}
const pedidos: { acao: string; pedido: string; falas: unknown[] }[] = []
let cortes: TrechoIA[] = []
const corte = (de: number, ate: number, nota: number): TrechoIA => ({ de, ate, nota, titulo: 'T' + de, gancho: 'g', motivo: 'm' })
const daSempre = async (_: string, o: { body: string }) => (pedidos.push(JSON.parse(o.body)), new Response(JSON.stringify({ cortes }), { headers: { 'content-type': 'application/json' } }))
vi.stubGlobal('fetch', daSempre)

const EST = C.useClipes.getState
const titulos = () => EST().lista.map((c) => c.titulo)
beforeEach(() => {
  pedidos.length = 0
  C.useClipes.setState({ dur: 'curto', quantos: 5, procurar: '', lista: [], fora: [], ver: null, procurando: false, poucos: null, indo: null, erro: '' })
  useEditor.setState({ vinhetas: [], items: Array.from({ length: 20 }, (_, i) => fala(i + 1)), fontes: [{ id: 1, name: 'a.mp4', size: 1, off: 0, dur: 130, w: 1920, h: 1080, fps: 30 } as never] })
})

describe('quantos vídeos a pessoa quer', () => {
  it('o máximo é o que cabe no vídeo, sem repetir um momento', () => {
    // (20 falas de 5 s: 100 s editados)
    expect((['curto', 'medio', 'longo'] as const).map(C.quantosCabem)).toEqual([8, 3, 1])
    useEditor.setState({ items: [fala(1)] })
    expect((['curto', 'medio', 'longo'] as const).map(C.quantosCabem)).toEqual([1, 1, 1])
  })
  it('acima do que cabe, o pedido vai com o que cabe', async () => {
    cortes = [corte(1, 4, 90)]
    C.useClipes.setState({ quantos: 99 })
    await C.acharMomentos()
    expect(pedidos[0].pedido).toContain('Quantos cortes: 8.')
  })
  it('mais de vinte vão em pedidos seguidos, e cada um sabe o que já foi escolhido', async () => {
    useEditor.setState({ items: Array.from({ length: 120 }, (_, i) => fala(i + 1)), fontes: [{ id: 1, name: 'a.mp4', size: 1, off: 0, dur: 730, w: 1920, h: 1080, fps: 30 } as never] })
    C.useClipes.setState({ quantos: 25 })
    // cada pedido devolve o que foi pedido, seguindo de onde o outro parou
    let de = 1
    vi.stubGlobal('fetch', async (_: string, o: { body: string }) => {
      const p = JSON.parse(o.body)
      pedidos.push(p)
      const n = +/Quantos cortes: (\d+)/.exec(p.pedido)![1]
      const lote = Array.from({ length: n }, () => ((de += 4), corte(de - 4, de - 2, 80)))
      return new Response(JSON.stringify({ cortes: lote }), { headers: { 'content-type': 'application/json' } })
    })
    await C.acharMomentos()
    vi.stubGlobal('fetch', daSempre)
    expect(pedidos.map((p) => /Quantos cortes: (\d+)/.exec(p.pedido)![1])).toEqual(['20', '5'])
    expect(pedidos[0].pedido).not.toContain('já tem')
    expect(pedidos[1].pedido).toContain('Estes trechos o criador já tem')
    expect(EST().lista).toHaveLength(25)
    expect(new Set(titulos()).size).toBe(25)
    expect(EST()).toMatchObject({ poucos: null, erro: '', indo: null })
  })
  it('se o segundo pedido falha, os do primeiro ficam', async () => {
    useEditor.setState({ items: Array.from({ length: 120 }, (_, i) => fala(i + 1)), fontes: [{ id: 1, name: 'a.mp4', size: 1, off: 0, dur: 730, w: 1920, h: 1080, fps: 30 } as never] })
    C.useClipes.setState({ quantos: 25 })
    vi.stubGlobal('fetch', async (_: string, o: { body: string }) => {
      pedidos.push(JSON.parse(o.body))
      if (pedidos.length > 1) return new Response(JSON.stringify({ erro: 'ocupado' }), { status: 503, headers: { 'content-type': 'application/json' } })
      return new Response(JSON.stringify({ cortes: Array.from({ length: 20 }, (_, i) => corte(1 + i * 4, 3 + i * 4, 80)) }), { headers: { 'content-type': 'application/json' } })
    })
    await C.acharMomentos()
    vi.stubGlobal('fetch', daSempre)
    expect(EST().lista).toHaveLength(20)
    expect(EST()).toMatchObject({ poucos: [25, 20], erro: '' })
  })
})

describe('os gráficos de cada vídeo curto', () => {
  const um = (id: string) => EST().lista.find((c) => c.id === id)!
  beforeEach(() => C.useClipes.setState({ lista: ['a', 'b'].map((id) => ({ id, de: { f: 'a.mp4', t: 1 }, ate: { f: 'a.mp4', t: 9 }, titulo: id, gancho: 'g', motivo: 'm', nota: 80 }) as never) }))
  it('o que muda num motion vale só naquele vídeo, e mudar de novo soma', () => {
    C.ajustarMotion('a', 'm1', { xf: { x: 10, y: 20, s: 1.2 } })
    C.ajustarMotion('a', 'm1', { campos: { titulo: 'Outro' } })
    C.ajustarMotion('a', 'm2', { fora: true })
    expect(um('a').ajustes).toEqual({ motions: { m1: { xf: { x: 10, y: 20, s: 1.2 }, campos: { titulo: 'Outro' } }, m2: { fora: true } } })
    expect(um('b').ajustes).toBeUndefined()
  })
  it('sem nada mudado, ele volta a ser como no vídeo', () => {
    C.ajustarMotion('a', 'm1', { fora: true })
    C.ajustarMotion('a', 'm1', { fora: undefined })
    expect(um('a').ajustes).toBeUndefined()
    C.ajustarMotion('a', 'm1', { fora: true })
    C.ajustarMotion('a', 'm2', { fora: true })
    C.ajustarMotion('a', 'm1', null)
    expect(um('a').ajustes).toEqual({ motions: { m2: { fora: true } } })
  })
  it('a legenda e a frase do alto: o lugar de um, o mesmo em todos e de volta ao de sempre', () => {
    const l = { x: 0.5, y: 0.4, s: 1.3 }
    C.porNoLugar('a', 'legenda', l)
    expect([um('a').ajustes, um('b').ajustes]).toEqual([{ legenda: l }, undefined])
    C.lugarEmTodos('gancho', l)
    expect([um('a').ajustes, um('b').ajustes]).toEqual([{ legenda: l, gancho: l }, { gancho: l }])
    C.lugarEmTodos('gancho', null)
    C.porNoLugar('a', 'legenda', null)
    expect([um('a').ajustes, um('b').ajustes]).toEqual([undefined, undefined])
  })
})

describe('achar os momentos', () => {
  it('vieram menos do que a pessoa pediu: a lista diz isso', async () => {
    cortes = [corte(2, 5, 90), corte(10, 13, 70)]
    C.useClipes.setState({ procurar: 'as dicas do final' })
    await C.acharMomentos()
    expect(pedidos[0]).toMatchObject({ acao: 'cortes' })
    expect(pedidos[0].falas).toHaveLength(20)
    expect(pedidos[0].pedido).toContain('Quantos cortes: 5.')
    expect(pedidos[0].pedido).toContain('as dicas do final')
    expect(titulos()).toEqual(['T2', 'T10'])
    expect(EST()).toMatchObject({ poucos: [5, 2], indo: null, erro: '' })
    expect(EST().ver).toBe(EST().lista[0].id)
  })
  it('vieram todos: nenhum aviso', async () => {
    cortes = [corte(1, 4, 90), corte(6, 9, 80), corte(12, 15, 70)]
    C.useClipes.setState({ quantos: 3 })
    await C.acharMomentos()
    expect(EST().lista).toHaveLength(3)
    expect(EST().poucos).toBeNull()
  })
  it('procurar mais: a IA sabe quais já existem, os novos entram depois e o mesmo momento não se repete', async () => {
    cortes = [corte(2, 5, 90)]
    await C.acharMomentos()
    const [primeiro] = EST().lista
    cortes = [corte(2, 5, 99), corte(12, 15, 60)]
    await C.acharMomentos()
    expect(pedidos[1].pedido).toContain('Estes trechos o criador já tem')
    expect(titulos()).toEqual(['T2', 'T12'])
    expect(EST().lista[0]).toBe(primeiro)
    // só o que ela já tinha: diz que não achou outro, e a lista fica como estava
    cortes = [corte(2, 5, 99)]
    await C.acharMomentos()
    expect(EST().erro).toContain('não achou outro trecho')
    expect(EST().lista).toHaveLength(2)
  })
  it('desmarcar deixa na lista; tirar apaga e fecha a prévia dele', async () => {
    cortes = [corte(2, 5, 90), corte(12, 15, 60)]
    await C.acharMomentos()
    const [a, b] = EST().lista
    C.marcarClipe(a.id)
    expect(EST().fora).toEqual([a.id])
    C.marcarClipe(a.id)
    expect(EST().fora).toEqual([])
    C.marcarClipe(a.id)
    C.tirarClipe(a.id)
    expect(EST()).toMatchObject({ fora: [], ver: null })
    expect(EST().lista).toEqual([b])
  })
})
