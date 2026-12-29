// "Trilha e efeitos" (Tratamento de áudio): o pedido à IA, o som que volta e o que muda no vídeo.
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ItemRoteiro } from '../core/tipos'
import { marcarAdmin } from './quemVe'

// (as mensagens cruas dos serviços só o administrador lê)
marcarAdmin(true)

vi.mock('../lib/supabase', () => ({
  SUPABASE_URL: 'https://exemplo.supabase.co',
  SUPABASE_CHAVE_PUBLICA: 'chave-publica',
  supabase: { auth: { getSession: async () => ({ data: { session: { access_token: 'tk' } } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } },
}))
/** A resposta simulada traz a duração do som; "decodificar" faz um tom dela. */
vi.stubGlobal('OfflineAudioContext', class {
  async decodeAudioData(b: ArrayBuffer) {
    const x = Float32Array.from({ length: 48000 * Number(new TextDecoder().decode(b)) }, (_, i) => 0.3 * Math.sin(i / 17))
    return { numberOfChannels: 2, getChannelData: () => x }
  }
})
vi.useFakeTimers()
afterAll(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const { useEditor } = await import('./store')
const { trechosAgora } = await import('./agora')
const { previaAtual } = await import('./previa')
const { misturaAgora, useCriados } = await import('./sonsVideo')
const { CLIMAS, criarEfeito, criarTrilha, MAX_TEXTO, moverEfeito, mudarSom, pedidoDeEfeito, porEfeito, segundosDaTrilha, textoDaTrilha, tirarSom, trilhaDe, usarTrilha, useSonsIA } = await import('./sonsIA')

const fala = (uid: number, start: number, end: number) => ({ type: 'row', uid, start, end, cut: false, t: 'oi', words: [{ t: 'oi', s: start, e: end, type: 'word' }] }) as unknown as ItemRoteiro
let agulha = 0
const pedidos: { url: string; corpo: Record<string, unknown> }[] = []
/** O servidor: um som da duração pedida ou o erro. */
const responder = (erro = '') =>
  vi.stubGlobal('fetch', async (url: string, o: RequestInit) => {
    const corpo = JSON.parse(String(o.body))
    pedidos.push({ url, corpo })
    return erro ? new Response(JSON.stringify({ erro }), { status: 502 }) : new Response(String(corpo.segundos), { headers: { 'x-custo': '0.05' } })
  })
/** Espera a criação, com o relógio andando. */
const criar = async (p: Promise<void>) => {
  await vi.advanceTimersByTimeAsync(1000)
  await p
}
const sons = () => useEditor.getState().sons
const estado = () => useSonsIA.getState()

beforeEach(() => {
  agulha = 0
  pedidos.length = 0
  responder()
  previaAtual.p = { get currentTime() { return agulha }, paused: true, tocando: false, pause() {}, irPara() {}, tocarAte: vi.fn() } as unknown as typeof previaAtual.p
  // duas partes; o fim da primeira e o começo da segunda ficam de fora
  useEditor.setState((s) => ({
    token: s.token + 1,
    items: [fala(1, 1, 6), fala(2, 23, 28)],
    fontes: [{ id: 7, name: 'a.mp4', size: 1, off: 0, dur: 20 }, { id: 9, name: 'b.mp4', size: 1, off: 22, dur: 10 }] as unknown as typeof s.fontes,
    sons: [],
    custoIA: 0,
  }))
})

describe('trilha', () => {
  it('pede a música do tamanho do vídeo e a põe nele', async () => {
    useSonsIA.setState({ clima: 'inspiradora', quer: '  só piano ' })
    await criar(criarTrilha())
    const { edDur } = trechosAgora()
    expect(pedidos).toHaveLength(1)
    expect(pedidos[0].url).toBe('https://exemplo.supabase.co/functions/v1/gerar-som')
    expect(pedidos[0].corpo).toMatchObject({ tipo: 'trilha', clima: 'inspiradora', texto: 'só piano', segundos: segundosDaTrilha(edDur) })
    expect(sons()).toMatchObject([{ id: 'trilha', nome: 'Inspiradora', vol: -18 }])
    expect(useEditor.getState().custoIA).toBeCloseTo(0.05)
    expect(estado()).toMatchObject({ criando: '', pct: 0, erro: '', outro: false })
    expect(misturaAgora()!.trilha).not.toBeNull()
    expect(misturaAgora()!.dur).toBe(edDur)
    // sem mudança nenhuma, a conta não é refeita
    expect(misturaAgora()).toBe(misturaAgora())
  })
  it('a duração pedida fica entre 10 s e 1 min', () => {
    expect([3, 30, 400].map(segundosDaTrilha)).toEqual([10, 32, 60])
  })
  it('tirar e voltar mantém o volume e não chama a IA de novo', async () => {
    await criar(criarTrilha())
    mudarSom('trilha', { vol: -12, sobe: false })
    const { som } = trilhaDe(sons())!
    usarTrilha(null)
    expect(sons()).toEqual([])
    expect(misturaAgora()).toBeNull()
    usarTrilha(som)
    expect(sons()).toMatchObject([{ som, vol: -12, sobe: false }])
    expect(pedidos).toHaveLength(1)
  })
  it('outra do mesmo clima troca a que estava, com o nome numerado; as duas ficam à mão', async () => {
    await criar(criarTrilha())
    await criar(criarTrilha())
    expect(sons()).toMatchObject([{ nome: 'Calma 2' }])
    expect(useCriados.getState().lista.map((c) => c.nome)).toEqual(['Calma', 'Calma 2'])
  })
  it('com erro do servidor, o vídeo e o custo ficam como estavam', async () => {
    responder('A ElevenLabs está ocupada.')
    await criar(criarTrilha())
    expect(estado()).toMatchObject({ criando: '', erro: 'A ElevenLabs está ocupada.' })
    expect(sons()).toEqual([])
    expect(useEditor.getState().custoIA).toBe(0)
  })
  it('abriu outro vídeo no meio: a música não entra nele', async () => {
    const p = criarTrilha()
    await vi.advanceTimersByTimeAsync(50)
    useEditor.setState((s) => ({ token: s.token + 1, sons: [] }))
    await criar(p)
    expect(sons()).toEqual([])
    expect(useCriados.getState().lista).toEqual([])
  })
})

describe('efeitos', () => {
  it('entra onde a agulha estava no clique, preso à parte do vídeo', async () => {
    agulha = 24.5
    useSonsIA.setState({ efeito: 'impacto' })
    const p = criarEfeito()
    agulha = 2
    await criar(p)
    expect(pedidos[0].corpo).toMatchObject({ tipo: 'efeito', segundos: 2 })
    expect(sons()).toHaveLength(1)
    expect(sons()[0]).toMatchObject({ nome: 'Impacto', fonte: 9, vol: -6 })
    expect(sons()[0].t).toBeCloseTo(2.5, 6)
    expect(estado().sel).toBe(sons()[0].id)
  })
  it('descrito com as palavras do usuário: o texto e a duração dele', async () => {
    useSonsIA.setState({ efeito: '', descreve: ' porta rangendo ', seg: 8 })
    await criar(criarEfeito())
    expect(pedidos[0].corpo).toMatchObject({ texto: 'porta rangendo', segundos: 8 })
    expect(sons()[0].nome).toBe('Porta rangendo')
    // nada escolhido nem descrito: não chama
    useSonsIA.setState({ efeito: '', descreve: '  ' })
    await criar(criarEfeito())
    expect(pedidos).toHaveLength(1)
  })
  it('já criado: entra de novo sem chamar a IA, com o último volume dele', async () => {
    await criar(criarEfeito())
    mudarSom(sons()[0].id, { vol: -14 })
    const { ja } = pedidoDeEfeito(estado(), useCriados.getState().lista)!
    agulha = 3
    porEfeito(ja!.id)
    expect(pedidos).toHaveLength(1)
    expect(sons()).toHaveLength(2)
    expect(sons()[1]).toMatchObject({ som: sons()[0].som, vol: -14, fonte: 7, t: 3 })
    expect(pedidoDeEfeito({ efeito: 'pop', descreve: '', seg: 3 }, useCriados.getState().lista)!.ja).toBeUndefined()
  })
  it('arrastar leva para outra parte e não passa das pontas; tirar limpa a escolha', async () => {
    await criar(criarEfeito())
    const { id } = sons()[0]
    const onde = () => misturaAgora()!.efeitos[0].t
    const { edDur } = trechosAgora()
    moverEfeito(id, edDur - 2)
    expect(sons()[0].fonte).toBe(9)
    expect(onde()).toBeCloseTo(edDur - 2, 6)
    moverEfeito(id, -4)
    expect(onde()).toBeCloseTo(0, 6)
    moverEfeito(id, 999)
    expect(onde()).toBeCloseTo(edDur - 0.05, 6)
    tirarSom(id)
    expect(sons()).toEqual([])
    expect(estado().sel).toBe('')
  })
})

describe('os climas da trilha', () => {
  const ids = Object.keys(CLIMAS) as (keyof typeof CLIMAS)[]
  it('são doze, cada um com o nome e como soa', () => {
    expect(ids).toHaveLength(12)
    for (const c of Object.values(CLIMAS)) expect(c.n.length > 2 && c.d.length <= 40).toBe(true)
  })
  it('os que o servidor não conhece pelo nome levam a descrição junto, sempre inteira', () => {
    const descreve = ids.filter((c) => textoDaTrilha(c, '') !== '')
    expect(descreve).toEqual(['epica', 'urbana', 'lofi', 'elegante', 'divertida', 'suspense'])
    for (const c of ids) {
      const longo = textoDaTrilha(c, ' ' + 'a'.repeat(900))
      expect(longo.length).toBeLessThanOrEqual(MAX_TEXTO)
      if (descreve.includes(c)) expect(longo.endsWith('. ' + textoDaTrilha(c, ''))).toBe(true)
    }
    expect(textoDaTrilha('calma', ' só piano ')).toBe('só piano')
    expect(textoDaTrilha('lofi', 'só piano')).toMatch(/^só piano\. lo-fi/)
  })
})
