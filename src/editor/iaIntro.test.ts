// A IA na abertura e no encerramento: a resposta das ideias, o pedido da cena e onde a cena pronta vai parar.
import { terceiraCor } from '../core/kits'
import { readFileSync } from 'node:fs'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ItemRoteiro } from '../core/tipos'

vi.mock('../lib/supabase', () => ({
  SUPABASE_URL: 'https://exemplo.supabase.co',
  SUPABASE_CHAVE_PUBLICA: 'chave-publica',
  supabase: { auth: { getSession: async () => ({ data: { session: { access_token: 'tk' } } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } },
}))
const gerado = vi.hoisted(() => ({ pedidos: [] as Record<string, unknown>[], fim: null as null | (() => void), erro: '' }))
vi.mock('./gerarIA', async (original) => ({
  ...(await original<typeof import('./gerarIA')>()),
  gerarMidia: async (p: Record<string, unknown>) => {
    gerado.pedidos.push(p)
    if (gerado.erro) throw new Error(gerado.erro)
    await new Promise<void>((ok) => (gerado.fim = ok))
    return new Blob(['x'], { type: p.tarefa === 'video' ? 'video/mp4' : 'image/png' })
  },
}))
vi.mock('./pool', async (original) => {
  const m = await original<typeof import('./pool')>()
  return {
    ...m,
    criarPasta: async (nome: string) => ({ id: 'p-' + nome, nome, pai: null }),
    enviarParaPool: async ([f]: File[], pasta: string, ia: import('./pool').GeradaIA) => {
      const nova = { id: 'ia-' + m.usePool.getState().midias.length, nome: f.name, tamanho: f.size, video: false, thumb: null, w: 1920, h: 1080, pasta, criado: 0, arquivo: f, ia }
      m.usePool.setState((s) => ({ midias: [...s.midias, nova] }))
      return [nova]
    },
  }
})
vi.useFakeTimers()
afterAll(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const { useEditor } = await import('./store')
const { usePool } = await import('./pool')
const { MODELOS } = await import('./vinhetaDesenho')
const { CLIMAS_INTRO, MAX_QUER, pedidoDoSom, segundosDoSom, useSomIntro } = await import('./somIntro')
const { CENAS_PRONTAS } = await import('./cenasIntro')
const { LISTA_ABERTURAS } = await import('./estimativaIA')
const { modelosPorEscrito } = await import('./modelosServe')
const V = await import('./vinhetas')
const { criarCena, ehDaIA, irParaIA, lerIdeias, olhar, pedidoDaCena, pedirIdeias, useIntroIA, usarIdeia } = await import('./iaIntro')
const { useAbaMeio } = await import('./abaMeio')

const fala = (uid: number, start: number, end: number, t: string) => ({ type: 'row', uid, start, end, cut: false, t, words: [{ t, s: start, e: end, type: 'word' }] }) as unknown as ItemRoteiro
const video = (name: string) => [{ name, size: 1, off: 0, dur: 60, w: 1920, h: 1080, ok: true, fps: 30 }] as never
const inicial = { ia: useIntroIA.getState(), r: V.useRascunho.getState() }
beforeEach(() => {
  useIntroIA.setState(inicial.ia, true)
  V.useRascunho.setState(inicial.r, true)
  usePool.setState({ midias: [], pastas: [] })
  useEditor.setState({ titulo: '', vinhetas: [], items: [fala(1, 2, 6, 'Oi, gente'), fala(2, 10, 14, 'Hoje é dia de podar')], fontes: video('a.mp4') })
  Object.assign(gerado, { pedidos: [], fim: null, erro: '' })
})
const ideia = { jeito: 'Direta', porque: 'Vai ao ponto', modelo: 'digita', titulo: 'Por que ela não floresce?', sub: '', c1: '#2255FF', c2: '#ff8800', clima: 'elegante', cena: 'Hands pruning a rose bush.', cena_pt: 'Mãos podando uma roseira' }

describe('a resposta das ideias', () => {
  it('fica com o que dá para usar', () => {
    expect(lerIdeias([ideia], 'abre')).toEqual([
      { jeito: 'Direta', porque: 'Vai ao ponto', modelo: { id: 'digita', titulo: ideia.titulo, sub: '', c1: '#2255ff', c2: '#ff8800', c3: terceiraCor(['#2255ff', '#ff8800']) }, clima: 'elegante', cena: ideia.cena, cena_pt: ideia.cena_pt },
    ])
  })
  it('conserta o que veio errado: modelo do outro lado, cor inválida, clima que não existe, texto comprido', () => {
    const [i] = lerIdeias([{ ...ideia, modelo: 'inscreva', c1: 'azul', clima: 'triste', titulo: '  Um \n título ' + 'x'.repeat(200), jeito: '', cena_pt: 5 }], 'abre')
    const m = MODELOS.find((x) => x.lado === 'abre')!
    expect(i.modelo.id).toBe(m.id)
    expect([i.modelo.c1, i.modelo.c2]).toEqual(m.cores.slice(0, 2))
    expect(i.modelo.titulo).toHaveLength(90)
    expect(i.modelo.titulo.startsWith('Um título x')).toBe(true)
    expect(i).toMatchObject({ jeito: m.n, clima: 'elegante', cena_pt: ideia.cena })
  })
  it('sem título, ou sem ser uma lista, não há ideia', () => {
    for (const x of [null, {}, 'oi', [null, 3, { ...ideia, titulo: ' ' }]]) expect(lerIdeias(x, 'abre')).toEqual([])
  })
})

describe('os nomes combinam com os da função "ideias-abertura"', () => {
  const f = readFileSync(new URL('../../supabase/functions/ideias-abertura/index.ts', import.meta.url), 'utf8')
  const bloco = (de: string, ate: string) => f.slice(f.indexOf(de), f.indexOf(ate, f.indexOf(de)))
  it('os que ela tem de reserva, para um editor antigo, existem aqui, cada um no seu lado', () => {
    const lista = bloco('const MODELOS', 'const CLIMAS')
    for (const lado of ['abre', 'fecha'] as const) {
      const dela = [...lista.slice(lista.indexOf('  ' + lado + ': {')).split('\n  },')[0].matchAll(/^ {4}(\w+): '/gm)].map((x) => x[1])
      const aqui = Object.keys(modelosPorEscrito(lado))
      expect(dela.length).toBeGreaterThan(2)
      expect(aqui).toEqual(expect.arrayContaining(dela))
    }
  })
  it('os do editor vão no pedido, dentro dos limites dela, menos os que pedem o logo da pessoa', () => {
    const limite = (nome: string) => Number(new RegExp('const ' + nome + ' = (\\d+)').exec(f)![1])
    for (const lado of ['abre', 'fecha'] as const) {
      const vao = modelosPorEscrito(lado)
      expect(Object.keys(vao)).toEqual(MODELOS.filter((m) => m.lado === lado && !m.id.startsWith('marca')).map((m) => m.id))
      expect(Object.keys(vao).length).toBeLessThanOrEqual(limite('MAX_MODELOS'))
      for (const [id, d] of Object.entries(vao)) expect(d.length, id).toBeLessThanOrEqual(limite('MAX_LINHA'))
    }
    // o custo mostrado embaixo do botão conta essa lista
    const letras = Object.entries(modelosPorEscrito('abre')).reduce((n, [id, d]) => n + id.length * 2 + d.length + 8, 0)
    const antes = bloco('  abre: {', '\n  },').length
    expect(Math.abs(letras - antes - LISTA_ABERTURAS) / LISTA_ABERTURAS).toBeLessThan(0.12)
  })
  it('os climas também', () => {
    expect([...bloco('const CLIMAS = [', '\n').matchAll(/'(\w+)'/g)].map((x) => x[1])).toEqual(Object.keys(CLIMAS_INTRO))
  })
})

describe('pedir ideias', () => {
  const responder = (corpo: unknown, status = 200) => vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(corpo), { status, headers: { 'content-type': 'application/json' } })))
  const pedir = async () => {
    const p = pedirIdeias('abre')
    await vi.advanceTimersByTimeAsync(2000)
    await p
  }
  it('manda a fala do vídeo editado e guarda as três', async () => {
    responder({ ideias: [ideia, { ...ideia, modelo: 'neon' }, { ...ideia, modelo: 'vidro' }] })
    await pedir()
    const [url, o] = vi.mocked(fetch).mock.calls[0] as unknown as [string, { body: string }]
    expect(url).toContain('/functions/v1/ideias-abertura')
    expect(JSON.parse(o.body)).toMatchObject({ lado: 'abre', roteiro: 'Oi, gente\nHoje é dia de podar', modelos: modelosPorEscrito('abre') })
    expect(useIntroIA.getState().ideias.abre.lista.map((i) => i.modelo.id)).toEqual(['digita', 'neon', 'vidro'])
    expect(useIntroIA.getState()).toMatchObject({ pensando: null, erroIdeias: '' })
  })
  it('sem nenhuma que preste, ou com erro, o motivo aparece', async () => {
    responder({ ideias: [] })
    await pedir()
    expect(useIntroIA.getState().erroIdeias).toBe('A Zivo IA não devolveu nenhuma ideia. Tente de novo.')
    responder({ erro: 'Sem saldo.' }, 402)
    await pedir()
    expect(useIntroIA.getState()).toMatchObject({ erroIdeias: 'Sem saldo.', pensando: null })
  })
  it('usar uma ideia põe a vinheta no vídeo e deixa o clima e a cena prontos', () => {
    irParaIA('ideias')
    usarIdeia('abre', lerIdeias([ideia], 'abre')[0])
    expect(V.noVideo('abre')!.modelo).toMatchObject({ id: 'digita', titulo: ideia.titulo })
    expect(useSomIntro.getState().clima).toBe('elegante')
    expect(useIntroIA.getState().cena).toBe(ideia.cena_pt)
    // (a aba continua nas ideias)
    expect(V.useIntro.getState()).toMatchObject({ aba: 'ia', fonte: null })
    expect(useAbaMeio.getState().aba).toBe('intro')
  })
})

describe('a cena', () => {
  it('a pronta e a de uma ideia vão em inglês; a da pessoa, como ela escreveu; todas com o lugar do título', () => {
    const c = CENAS_PRONTAS[0]
    expect(pedidoDaCena(c.pt, 'abre').startsWith(c.en)).toBe(true)
    expect(pedidoDaCena(ideia.cena_pt, 'abre', lerIdeias([ideia], 'abre')).startsWith(ideia.cena)).toBe(true)
    expect(pedidoDaCena('Uma praia ao pôr do sol', 'fundo')).toMatch(/^Uma praia ao pôr do sol\. It is the background/)
    for (const onde of ['abre', 'fecha', 'fundo'] as const) expect(pedidoDaCena('x'.repeat(3000), onde).length).toBeLessThanOrEqual(1500)
  })
  const criar = async (o: { fundo?: boolean; antes?: () => void } = {}) => {
    useIntroIA.setState({ cena: 'Uma praia ao pôr do sol' })
    const p = criarCena('abre', o.fundo)
    await vi.advanceTimersByTimeAsync(100)
    o.antes?.()
    gerado.fim?.()
    await vi.advanceTimersByTimeAsync(1000)
    return p
  }
  it('vira a abertura, com o título por cima', async () => {
    olhar('abre')
    expect(await criar()).toBe(true)
    expect(V.noVideo('abre')).toMatchObject({ midia: { titulo: true, w: 1920 } })
    expect(V.noVideo('abre')!.midia!.video).toBeUndefined()
    expect(gerado.pedidos).toMatchObject([{ tarefa: 'imagem', formato: '16:9' }])
    expect(ehDaIA(V.noVideo('abre')!)).toBe(true)
    expect(useIntroIA.getState()).toMatchObject({ indo: null, erro: '', aviso: '' })
  })
  it('como fundo, vai para trás do modelo, que continua sendo a vinheta', async () => {
    V.inserirVinheta('abre', false)
    expect(await criar({ fundo: true })).toBe(true)
    expect(V.noVideo('abre')!.midia).toBeUndefined()
    expect(V.noVideo('abre')!.modelo.foto).toBeTruthy()
  })
  it('com a pessoa em outro lugar, entra e avisa; com outro vídeo aberto, só fica guardada', async () => {
    expect(await criar()).toBe(true)
    expect(useIntroIA.getState().aviso).toMatch(/^Abertura criada com Zivo IA já no vídeo/)
    useEditor.setState({ vinhetas: [] })
    expect(await criar({ antes: () => useEditor.setState({ fontes: video('outro.mp4') }) })).toBe(true)
    expect(V.noVideo('abre')).toBeNull()
    expect(useIntroIA.getState().aviso).toBe('A cena criada com Zivo IA está em Minhas mídias › Geradas com IA')
    expect(usePool.getState().midias).toHaveLength(2)
  })
  it('não deu: o motivo fica no painel e some quando a pessoa sai dele', async () => {
    gerado.erro = 'O motor recusou a cena.'
    olhar('abre')
    expect(await criar()).toBe(false)
    expect(useIntroIA.getState()).toMatchObject({ erro: 'O motor recusou a cena.', indo: null })
    expect(V.noVideo('abre')).toBeNull()
    olhar(null)
    expect(useIntroIA.getState().erro).toBe('')
  })
})

describe('o som criado com IA', () => {
  it('o pedido cabe no limite da função (300 letras) em qualquer clima, com o texto da pessoa inteiro', () => {
    const quer = 'q'.repeat(MAX_QUER)
    for (const clima of Object.keys(CLIMAS_INTRO) as (keyof typeof CLIMAS_INTRO)[])
      for (const lado of ['abre', 'fecha'] as const) {
        const p = pedidoDoSom(lado, clima, quer + 'sobra')
        expect(p.length).toBeLessThanOrEqual(300)
        expect(p).toContain(quer + '.')
        expect(p).not.toContain('sobra')
      }
  })
  it('pede música que não para, e nunca um final ou um golpe só (os sons reais sumiam na metade)', () => {
    for (const clima of Object.keys(CLIMAS_INTRO) as (keyof typeof CLIMAS_INTRO)[]) {
      const p = pedidoDoSom('abre', clima, '')
      expect(p).toMatch(/^Seamless music loop .* BPM\. .*nonstop/)
      expect(p).not.toMatch(/\b(sting|logo|hit|theme|jingle|ends?|ending|final|fade)\b/i)
    }
  })
  it('os segundos ficam dentro do que a função aceita', () => {
    expect([0.4, 4.26, 60].map(segundosDoSom)).toEqual([1, 4.3, 20])
  })
})
