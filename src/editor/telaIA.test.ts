// "Outros idiomas": o que está escrito na tela vai para a IA na ordem do vídeo, com o que é dito em cada hora, depois das falas; o que já foi
// traduzido não é pedido de novo, e o andamento nunca volta.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Motion } from '../core/motion'
import type { Fala } from '../core/tipos'
import { PASSA_PADRAO } from '../core/vinheta'
import type { FonteVideo } from './store'

vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined })
vi.mock('../lib/supabase', () => ({
  SUPABASE_URL: 'https://exemplo.supabase.co',
  SUPABASE_CHAVE_PUBLICA: 'chave-publica',
  supabase: { auth: { getSession: async () => ({ data: { session: { access_token: 'tk' } } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } },
}))
/** A voz é feita na ElevenLabs: aqui, `voz.fazer` diz o que aconteceu com ela. */
const voz = vi.hoisted(() => ({ parou: false, fazer: (async () => {}) as (ids: string[]) => Promise<void>, pedidas: [] as string[][] }))
vi.mock('./dublagem', async () => {
  const { create } = await import('zustand')
  return { useDublar: create(() => ({ indo: null, idiomas: {}, erro: '' })), parouDublagem: () => voz.parou, dublar: (ids: string[]) => (voz.pedidas.push(ids), voz.fazer(ids)) }
})
const { useEditor } = await import('./store')
const { alvosAgora, porDublagem, useDublagens } = await import('./dubEstado')
const { useDublar } = await import('./dublagem')
const { useTraducoes } = await import('./legendasIdiomas')
const { useLegIA } = await import('./legendasIA')
const { useGerar } = await import('./geracaoIA')
const { faltaTela, porTela, useTela } = await import('./telaTraduzida')
const { faltaFalas, faltaIdioma, fazerIdiomas, gruposDaTela, instanteDoTexto, lotesDaTela, pedidoDaTela, textosNoVideo, useTelaIA } = await import('./telaIA')

/** Uma palavra por meio segundo. */
const linha = (uid: number, s: number, t: string): Fala => {
  const ps = t.split(' ')
  return { type: 'row', uid, cut: false, start: s, end: s + ps.length * 0.5, words: ps.map((p, i) => ({ t: p, s: s + i * 0.5, e: s + i * 0.5 + 0.4, cut: false })) } as Fala
}
const fonte = { id: 7, off: 0, dur: 60, name: 'a.mp4', size: 1, w: 1920, h: 1080, fps: 30, enq: { z: 1, ox: 0, oy: 0 } } as unknown as FonteVideo
const NUMERO: Motion = { id: 'm2', tpl: 'nb', campos: { numero: '85%', legenda: 'assistem sem som' }, srcT: 9, dur: 3 }
const LISTA: Motion = { id: 'm1', tpl: 'ls', campos: { titulo: 'Antes de gravar', itens: 'Teste o áudio\nLimpe a lente' }, srcT: 1, dur: 6 }
const PALAVRA: Motion = { id: 'm3', tpl: 'let', campos: { texto: 'Foco' }, srcT: 10, dur: 2 }

type Pedido = { acao: string; falas: { n: number; t: string }[]; pedido: string }
const pedidos: Pedido[] = []
/** O que a IA de mentira responde (null = o erro). */
let responde: (p: Pedido) => { n: number; t: string }[] | null | Promise<{ n: number; t: string }[]>
const daTela = (p: Pedido) => p.pedido.startsWith('Desta vez não são legendas')
const tudo = (p: Pedido) => p.falas.map(({ n, t }) => ({ n, t: 'X ' + t }))
vi.stubGlobal('fetch', async (_: string, o: { body: string }) => {
  const p = JSON.parse(o.body) as Pedido
  pedidos.push(p)
  const legendas = await responde(p)
  return legendas ? new Response(JSON.stringify({ legendas })) : new Response(JSON.stringify({ erro: 'A Zivo IA está sobrecarregada.' }), { status: 529 })
})

const EST = useTelaIA.getState
beforeEach(() => {
  pedidos.length = 0
  responde = tudo
  Object.assign(voz, { parou: false, fazer: async () => {}, pedidas: [] })
  useEditor.getState().limpar()
  useGerar.setState({ sobre: '' })
  useEditor.setState({
    items: [linha(1, 1, 'Antes de gravar teste o áudio e limpe a lente da câmera'), linha(2, 9, 'Muita gente vai assistir sem som')],
    fontes: [fonte], fps: 30, vinhetas: [], motions: [NUMERO, LISTA],
  })
})
const abrir = () => useEditor.setState({ vinhetas: [{ lado: 'abre', dur: 4, passa: PASSA_PADRAO, trilha: { modo: 'cruza', s: 1 }, modelo: { id: 'letras', titulo: 'Antes de gravar', sub: 'Dicas da Ana', c1: '#111111', c2: '#ffffff' } }] })

describe('o que vai para a IA', () => {
  it('na ordem do vídeo, cada texto uma vez só, com o que é dito na hora dele', async () => {
    abrir()
    await fazerIdiomas(['es'], false)
    useTela.setState({ lista: {} })
    const gs = gruposDaTela('es', false)
    expect(gs.map((g) => [g.que, g.ts.map((t) => t.o)])).toEqual([
      ['Abertura', ['Antes de gravar', 'Dicas da Ana']],
      ['Lista de tópicos', ['Teste o áudio', 'Limpe a lente']],
      ['Número em destaque', ['assistem sem som']],
    ])
    // (a abertura não tem fala por baixo; os outros levam a legenda daquela hora, já traduzida)
    expect(gs[0].dito).toBe('')
    expect(gs[1].dito).toContain('X Antes de gravar teste o áudio')
    expect(gs[1].dito).not.toContain('Muita gente')
    expect(gs[2].dito).toContain('Muita gente')
  })
  it('os números do pedido são os da lista, e a palavra do lettering continua uma só', () => {
    useEditor.setState({ motions: [LISTA, NUMERO, PALAVRA] })
    const { falas, pedido } = pedidoDaTela(gruposDaTela('ja', false), 'ja')
    expect(falas).toEqual(['Antes de gravar', 'Teste o áudio', 'Limpe a lente', 'assistem sem som', 'Foco'].map((t, i) => ({ n: i + 1, t })))
    expect(pedido).toContain('Traduza para: japonês.')
    expect(pedido).toContain('1 a 3: Lista')
    expect(pedido).toContain('\n4: ')
    expect(pedido).toContain('Têm de continuar sendo uma palavra só: 5.')
  })
  it('um vídeo cheio de textos vai em lotes que cabem no pedido, sem perder nenhum', () => {
    const muitos = Array.from({ length: 60 }, (_, i): Motion => ({ id: 'k' + i, tpl: 'ls', srcT: 1 + i / 10, dur: 6, campos: { titulo: 'Título de número ' + i, itens: Array.from({ length: 5 }, (_, k) => 'Uma linha comprida da lista ' + i + ', item ' + k).join('\n') } }))
    useEditor.setState({ motions: muitos })
    useTraducoes.setState({ lista: [{ id: 'es', l: [] }], noVideo: null })
    useGerar.setState({ sobre: 'Um vídeo sobre gravação. '.repeat(400) })
    const gs = gruposDaTela('es', false).map((g) => ({ ...g, dito: 'palavra '.repeat(32) }))
    const lotes = lotesDaTela(gs)
    expect(lotes.length).toBeGreaterThan(3)
    expect(lotes.flat()).toEqual(gs)
    for (const l of lotes) {
      const { falas, pedido } = pedidoDaTela(l, 'es')
      expect(pedido.length).toBeLessThanOrEqual(6000)
      expect(falas.reduce((a, f) => a + f.t.length, 0)).toBeLessThanOrEqual(3000)
      expect(pedido).toContain('\n' + (falas.length - 5) + ' a ' + falas.length + ': Lista')
    }
  })
  it('a lista de correção tem todos, na mesma ordem, cada um com a hora dele no vídeo com a abertura', () => {
    abrir()
    const gs = textosNoVideo()
    expect(gs.map((g) => g.que)).toEqual(['Abertura', 'Lista de tópicos', 'Número em destaque'])
    expect(gs[0].x).toBe(0)
    expect(instanteDoTexto(gs[0], null)).toBeCloseTo(gs[0].dur * 0.6)
    expect(gs[1].x).toBeGreaterThan(gs[0].dur - 1)
    expect(gs[2].x).toBeGreaterThan(gs[1].x)
  })
})

describe('o pedido inteiro', () => {
  it('primeiro as falas, depois a tela; o que já está pronto não é pedido de novo', async () => {
    expect(faltaIdioma('es', false)).toBe(true)
    await fazerIdiomas(['es'], false)
    expect(pedidos.map(daTela)).toEqual([false, true])
    expect(faltaTela('es')).toEqual([])
    expect(faltaFalas('es', false)).toBe(0)
    expect(useTela.getState().lista.es['Teste o áudio']).toBe('X Teste o áudio')
    expect(EST()).toEqual({ indo: null, erro: '' })
    expect(faltaIdioma('es', false)).toBe(false)
    await fazerIdiomas(['es'], false)
    expect(pedidos).toHaveLength(2)
    // um motion novo: só o texto dele vai
    useEditor.setState(({ motions }) => ({ motions: [...motions, PALAVRA] }))
    await fazerIdiomas(['es'], false)
    expect(pedidos).toHaveLength(3)
    expect(pedidos[2].falas).toEqual([{ n: 1, t: 'Foco' }])
  })
  it('sem querer trocar os textos da tela, só as falas são pedidas', async () => {
    useTela.setState({ on: false })
    await fazerIdiomas(['es', 'en'], false)
    expect(pedidos.map(daTela)).toEqual([false, false])
    expect(useTela.getState().lista).toEqual({})
    expect(faltaIdioma('es', false)).toBe(false)
  })
  it('vários idiomas: o andamento de cada um nunca volta, e cada um fica com a tradução dele', async () => {
    const vistos: Record<string, number>[] = []
    const soltar = useTelaIA.subscribe((s) => s.indo && vistos.push(s.indo.pcts))
    responde = (p) => new Promise((ok) => setTimeout(() => ok(p.falas.map(({ n, t }) => ({ n, t: (p.pedido.includes('espanhol') ? 'ES ' : 'EN ') + t }))), 260))
    await fazerIdiomas(['es', 'en'], false)
    soltar()
    expect(vistos.length).toBeGreaterThan(4)
    for (const id of ['es', 'en']) {
      vistos.forEach((v, i) => i && expect(v[id]).toBeGreaterThanOrEqual(vistos[i - 1][id]))
      expect(vistos[vistos.length - 1][id]).toBe(1)
    }
    expect(useTela.getState().lista.es['Limpe a lente']).toBe('ES Limpe a lente')
    expect(useTela.getState().lista.en['Limpe a lente']).toBe('EN Limpe a lente')
  })
  it('a IA deixou um de fora: ele continua faltando, e a tela diz', async () => {
    responde = (p) => (daTela(p) ? tudo(p).filter((x) => x.n !== 2) : tudo(p))
    await fazerIdiomas(['es'], false)
    expect(faltaTela('es').map((t) => t.o)).toEqual(['Teste o áudio'])
    expect(EST().erro).toBe('1 texto da tela ficou sem tradução. Peça de novo.')
    responde = tudo
    await fazerIdiomas(['es'], false)
    expect(pedidos[pedidos.length - 1].falas).toHaveLength(1)
    expect(EST().erro).toBe('')
  })
  it('o pedido da tela falhou: a legenda fica, e o erro aparece', async () => {
    responde = (p) => (daTela(p) ? null : tudo(p))
    await fazerIdiomas(['es'], false)
    expect(EST()).toEqual({ indo: null, erro: 'A Zivo IA está sobrecarregada.' })
    expect(faltaFalas('es', false)).toBe(0)
    expect(faltaTela('es')).toHaveLength(4)
  })
  it('as falas falharam: a tela daquele idioma nem é pedida', async () => {
    responde = (p) => (!daTela(p) && p.pedido.includes('espanhol') ? null : tudo(p))
    await fazerIdiomas(['es', 'en'], false)
    expect(pedidos.filter(daTela).map((p) => p.pedido.includes('inglês'))).toEqual([true])
    expect(faltaTela('es')).toHaveLength(4)
    expect(faltaTela('en')).toHaveLength(0)
    expect(EST().indo).toBeNull()
  })
  it('a pessoa trocou de vídeo no meio: a resposta não cai no outro', async () => {
    responde = (p) => {
      if (daTela(p)) useEditor.getState().limpar()
      return tudo(p)
    }
    await fazerIdiomas(['es'], false)
    expect(useTela.getState().lista).toEqual({})
    expect(EST()).toEqual({ indo: null, erro: '' })
  })
})

describe('com a voz dublada', () => {
  const dublado = (ids: string[]) => {
    for (const id of ids) porDublagem({ id, lufs: -18, falas: alvosAgora().map((a) => ({ f: a.f, s: a.s, e: a.e, o: a.o, t: 'voz de ' + a.o, ws: a.o.split(' ').map((t, i) => ({ t: 'v' + t, s: i * 0.5, e: i * 0.5 + 0.4 })), mp3: new Blob(['x']), de: 0, dur: 4 })) })
  }
  it('os textos da tela levam o que a voz diz', async () => {
    voz.fazer = async (ids) => {
      useDublar.setState({ indo: { pct: 0.5, txt: 'Dublando em espanhol' }, idiomas: { es: { pct: 0.5 } } })
      expect(EST().indo).toMatchObject({ voz: true, novos: ['es'], txt: 'Dublando em espanhol', pcts: { es: 0.4 } })
      dublado(ids)
      useDublar.setState({ indo: null })
    }
    await fazerIdiomas(['es'], true)
    expect(voz.pedidas).toEqual([['es']])
    expect(pedidos.map(daTela)).toEqual([true])
    expect(pedidos[0].pedido).toContain('vAntes vde vgravar')
    expect(faltaIdioma('es', true)).toBe(false)
    // já dublado: um texto novo não chama a voz outra vez
    useEditor.setState(({ motions }) => ({ motions: [...motions, PALAVRA] }))
    await fazerIdiomas(['es'], true)
    expect(voz.pedidas).toHaveLength(1)
    expect(pedidos).toHaveLength(2)
  })
  it('parou no meio: nada mais é pedido', async () => {
    voz.fazer = async (ids) => {
      dublado(ids.slice(0, 1))
      voz.parou = true
    }
    await fazerIdiomas(['es', 'en'], true)
    expect(pedidos).toHaveLength(0)
    expect(EST()).toEqual({ indo: null, erro: '' })
    expect(useDublagens.getState().lista.map((d) => d.id)).toEqual(['es'])
  })
})

it('corrigir uma tradução à mão não pede nada', () => {
  porTela('es', { 'Teste o áudio': 'Prueba el sonido' })
  expect(faltaTela('es')).toHaveLength(3)
  expect(pedidos).toHaveLength(0)
  expect(useLegIA.getState().indo).toBeNull()
})
