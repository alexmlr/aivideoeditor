// Os templates que a IA cria a partir de outro e a partir do motion que a pessoa fez do zero: o que vai no pedido, o que volta e onde fica guardado.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CamadaForma, CamadaTexto, DesenhoLivre } from '../core/motionLivre'

vi.mock('../lib/supabase', () => ({
  SUPABASE_URL: 'https://exemplo.supabase.co',
  SUPABASE_CHAVE_PUBLICA: 'chave-publica',
  supabase: { auth: { getSession: async () => ({ data: { session: { access_token: 'tk' } } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } },
}))
vi.mock('./motionDesenho', async (original) => ({ ...(await original<typeof import('./motionDesenho')>()), carregarKit: async () => undefined }))
let cabem = Infinity
const disco = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => disco.get(k) ?? null,
  setItem: (k: string, v: string) => {
    if (v.length > cabem) throw new Error('QuotaExceededError')
    disco.set(k, v)
  },
  removeItem: (k: string) => disco.delete(k),
})
const { fichaParaIA } = await import('../core/pedidoKit')
const { KIT_PADRAO, KITS, kitGuardado } = await import('../core/kits')
const { IDS_FONTES } = await import('./fontesMo')
const { useMotion } = await import('./motionEstado')
const K = await import('./kits')
const C = await import('./criacaoKit')

const CAPA = 'data:image/jpeg;base64,/9j/CAPA'
const PRONTO = KITS.find((k) => k.id === KIT_PADRAO)!
const placa: CamadaForma = { id: 'p', tipo: 'forma', qual: 'ret', x: 150, y: 650, w: 900, h: 300, quando: 0, cor: '#1b1464', ent: 'mola' }
const letra: CamadaTexto = {
  id: 'a', tipo: 'texto', campo: 't1', s: 'Dica do dia', x: 200, y: 700, w: 600, h: 90, quando: 0, fonte: 'inter', peso: 700, px: 90, cor: '#ffffff', realce: '#ffd23f', efeito: '#0a0a0c',
  caixa: false, esp: 0, lh: 1.1, alinha: 'esq', estilo: 'liso', enf: 'cor', ent: 'sobe',
}
const D: DesenhoLivre = { pe: false, camadas: [placa, letra], saida: 'some', som: 'suave', dur: 4 }
/** Um template dela, com o motion que ela fez dentro. */
const dela = () => ({ ...PRONTO, id: 'kdela', n: 'Quadro', desc: 'Feito do zero', cores: { ...PRONTO.cores, fundo: '#1b1464', tinta: '#ffffff', destaque: '#ffd23f' }, fontes: { titulo: 'inter', texto: 'inter', detalhe: 'inter' }, capa: CAPA, livre: D })
type Corpo = { acao: string; base: Record<string, unknown>; imagens: string[]; sobre: string; mudar: string; quantos: number }
const pedidos: Corpo[] = []
const responder = (de: (c: Corpo) => unknown, status = 200) =>
  vi.stubGlobal('fetch', async (_: string, o: { body: string }) => {
    const c = JSON.parse(o.body) as Corpo
    pedidos.push(c)
    return new Response(JSON.stringify(de(c)), { status, headers: { 'content-type': 'application/json' } })
  })
const daIA = (c: Corpo, nome: string, cores: object = {}) => ({ ...c.base, nome, descricao: 'Da IA', cores: { ...(c.base.cores as object), ...cores } })
const E = C.useCriacao.getState

beforeEach(() => {
  cabem = Infinity
  disco.clear()
  pedidos.length = 0
  K.useKits.setState({ atual: KIT_PADRAO, meus: [], ajustes: {} })
  useMotion.setState({ ocupado: false, fazendo: null, barra: null, msg: '' })
  C.useCriacao.setState({ refs: [], pedindo: 0, erro: '', novos: [], vista: null, quantos: 2 })
})

describe('variações de um template que tem um motion dela', () => {
  it('o motion vai junto, com as cores de cada variação, e o dela não muda', async () => {
    responder((c) => ({ kits: [daIA(c, 'Quadro azul', { fundo: '#0a3cff' }), daIA(c, 'Quadro', { fundo: '#3b0a45', destaque: '#ff5fa2' })], custo: 0 }))
    const de = dela()
    await C.criarVariacoes({ de, mudar: [], livre: 'mais escuro', quantos: 2 })
    const [a, b] = E().novos
    expect([a.livre!.camadas.map((c) => 'cor' in c && c.cor), b.livre!.camadas.map((c) => 'cor' in c && c.cor)]).toEqual([['#0a3cff', '#ffffff'], ['#3b0a45', '#ffffff']])
    expect((b.livre!.camadas[1] as CamadaTexto).realce).toBe('#ff5fa2')
    expect(de.livre).toBe(D)
    expect(D.camadas[0]).toBe(placa)
    expect([a, b].map((k) => [k.de, k.capa])).toEqual([['Quadro', CAPA], ['Quadro', CAPA]])
    expect(E()).toMatchObject({ vista: a.id, pedindo: 0, erro: '' })
  })
  it('o desenho dela não sai do computador: no pedido vão a ficha, a miniatura e o que ela escreveu', async () => {
    responder((c) => ({ kits: [daIA(c, 'Outro')], custo: 0 }))
    await C.criarVariacoes({ de: dela(), mudar: [], livre: 'mais escuro', quantos: 1 })
    const [p] = pedidos
    expect(p).toMatchObject({ acao: 'kit', quantos: 1, imagens: ['/9j/CAPA'], base: { nome: 'Quadro' } })
    expect(p.base).not.toHaveProperty('livre')
    expect(p.mudar).toContain('mais escuro')
    expect(JSON.stringify(p)).not.toContain('Dica do dia')
  })
  it('a de um template pronto continua sem motion nenhum', async () => {
    responder((c) => ({ kits: [daIA(c, 'Outro')], custo: 0 }))
    await C.criarVariacoes({ de: PRONTO, mudar: [], livre: '', quantos: 1 })
    expect(E().novos[0]).not.toHaveProperty('livre')
  })
})

describe('um template completo a partir do motion que ela fez', () => {
  const v = { d: D, nome: 'Quadro', capa: CAPA, livre: 'cantos retos', quantos: 2 as const }
  it('ele fica lá dentro como ela o fez, e os nomes não se repetem', async () => {
    responder((c) => ({ kits: [daIA(c, 'Quadro', { fundo: '#0a3cff' }), daIA(c, 'Quadro')], custo: 0 }))
    await C.criarDoDesenho(v)
    expect(E().novos.map((k) => k.livre)).toEqual([D, D])
    expect(E().novos.map((k) => k.n)).toEqual(['Quadro', 'Quadro 2'])
    expect(E().novos[0]).toMatchObject({ de: 'Quadro', capa: CAPA, cores: { fundo: '#0a3cff' } })
  })
  it('no pedido vão a imagem dele, as partes por escrito e o que ela pediu', async () => {
    responder((c) => ({ kits: [daIA(c, 'Quadro')], custo: 0 }))
    await C.criarDoDesenho({ ...v, nome: '', quantos: 1 })
    const [p] = pedidos
    expect(p.imagens).toEqual(['/9j/CAPA'])
    expect(p.sobre).toContain('montou do zero')
    expect(p.mudar).toContain('texto “Dica do dia”: letra inter 700')
    expect(p.mudar).toContain('forma ret; cor #1b1464')
    expect(p.mudar).toContain('cantos retos')
    expect(p.base).toMatchObject({ nome: 'Meu motion', cores: { fundo: '#1b1464' } })
    expect(E().novos[0].de).toBe('seu motion')
  })
  it('o custo aparece antes, e cresce com o que ela pede', () => {
    const [um, tres] = [C.custoDoDesenho({ ...v, quantos: 1 }).usd, C.custoDoDesenho({ ...v, quantos: 3 }).usd]
    expect(um).toBeGreaterThan(0.01)
    expect(tres).toBeGreaterThan(um)
    expect(tres).toBeLessThan(0.3)
    expect(C.custoVariar({ de: dela(), mudar: [], livre: '', quantos: 1 }).usd).toBeGreaterThan(0.01)
  })
})

describe('quando não dá certo', () => {
  it('a IA não respondeu: diz por quê e se houve cobrança, e nada entra na lista', async () => {
    responder(() => ({ erro: 'o serviço está ocupado', cobrado: false }), 503)
    await C.criarVariacoes({ de: dela(), mudar: [], livre: '', quantos: 2 })
    expect(E()).toMatchObject({ erro: 'Os templates não foram criados: o serviço está ocupado Não houve cobrança.', novos: [], vista: null, pedindo: 0 })
    expect(useMotion.getState()).toMatchObject({ ocupado: false, barra: null })
  })
  it('com a IA ocupada em outra coisa, não sai outro pedido', async () => {
    responder(() => ({ kits: [] }))
    useMotion.setState({ ocupado: true })
    await C.criarVariacoes({ de: dela(), mudar: [], livre: '', quantos: 1 })
    expect(pedidos).toEqual([])
  })
  it('sem espaço no navegador, o template continua entre os novos, com o aviso', async () => {
    responder((c) => ({ kits: [daIA(c, 'Quadro azul')], custo: 0 }))
    await C.criarVariacoes({ de: dela(), mudar: [], livre: '', quantos: 1 })
    const [{ id }] = E().novos
    cabem = 10
    expect(C.guardarNovo(id)).toBe(false)
    expect(E().erro).toContain('Não há espaço no navegador')
    expect([E().novos.map((k) => k.id), K.useKits.getState().meus]).toEqual([[id], []])
    // com espaço, ele passa para "Meus templates", com o motion dela
    cabem = Infinity
    expect(C.guardarNovo(id)).toBe(true)
    expect(E().novos).toEqual([])
    expect(K.useKits.getState().meus.map((k) => [k.id, k.livre?.camadas.length])).toEqual([[id, 2]])
  })
  it('os que esperam por ela sobrevivem a uma atualização da página, com o motion', async () => {
    responder((c) => ({ kits: [daIA(c, 'Quadro azul')], custo: 0 }))
    await C.criarVariacoes({ de: dela(), mudar: [], livre: '', quantos: 1 })
    const [lido] = JSON.parse(disco.get('edv-mokits-novos')!)
    expect(kitGuardado(lido, IDS_FONTES)).toEqual(E().novos[0])
  })
})

it('a ficha que vai para a IA não leva o que é só do computador dela', () => {
  expect(Object.keys(fichaParaIA(dela())).filter((k) => ['id', 'n', 'capa', 'livre', 'de', 'grupo'].includes(k))).toEqual([])
})
