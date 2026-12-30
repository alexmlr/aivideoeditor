// Criar a abertura a partir da arte: o que vai no pedido, o que volta dele e o que acontece quando não dá certo.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { LogoAchada } from '../core/arteAbertura'
import type { Ref } from './criacaoKit'

const guardado = vi.hoisted(() => new Map<string, string>())
vi.stubGlobal('localStorage', { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => guardado.set(k, v), removeItem: (k: string) => guardado.delete(k) })
vi.mock('../lib/supabase', () => ({
  SUPABASE_URL: 'https://exemplo.supabase.co',
  SUPABASE_CHAVE_PUBLICA: 'chave-publica',
  supabase: { auth: { getSession: async () => ({ data: { session: { access_token: 'tk' } } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } },
}))
vi.mock('./motionDesenho', async (original) => ({ ...(await original<typeof import('./motionDesenho')>()), carregarKit: async () => undefined }))
// (quem lê e pinta imagens é o navegador)
const lida = vi.hoisted(() => ({ l: null as unknown, pedidos: [] as unknown[], foto: '/9j/LOGO' as string | null }))
vi.mock('./logoArte', async (original) => ({
  ...(await original<typeof import('./logoArte')>()),
  lerLogo: async (_: Blob, o: unknown) => {
    lida.pedidos.push(o)
    if (lida.l instanceof Error) throw lida.l
    return lida.l
  },
  guardarLogo: async () => LOGO,
  fotoDaLogo: async () => lida.foto,
}))
guardado.set('edv-logos', JSON.stringify({ 'logo-1': 'data:image/webp;base64,AAAA' }))
const LOGO = { id: 'logo-1', w: 1200, h: 440, fundo: '#0c1026', cores: ['#2f6bff'], partes: 4 }
const { arteParaIA, OPCOES_ARTE, SEM_DIRECAO_ARTE } = await import('../core/arteAbertura')
const { ARTES_EXEMPLO } = await import('../core/artesExemplo')
const { useCriacao } = await import('./criacaoKit')
const { useMotion } = await import('./motionEstado')
const { useFiltroModelos } = await import('./modelosFiltro')
const { useEditor } = await import('./store')
const { useArtes } = await import('./artes')
const V = await import('./vinhetas')
const C = await import('./criacaoArte')
// (as logos guardadas são lidas uma vez só, como ao abrir a página)
;(await import('./logoArte')).srcDaLogo(LOGO)

const CAPA = 'data:image/jpeg;base64,/9j/CAPA'
const ref = (id: number): Ref => ({ id, nome: 'cartaz' + id + '.png', video: false, capa: CAPA, imagens: ['/9j/AAAA' + id], cores: ['#e4452b', '#2f7d4f'] }) as unknown as Ref
// (a IA devolve as fichas como as recebe, e às vezes repete o nome e o movimento)
const daIA = (k: number, o: object = {}) => ({ ...arteParaIA(ARTES_EXEMPLO[k]), nome: 'Feira', descricao: 'Frutas', arranjo: 'explode', cenario: 'raios', ritmo: 'rapido', ...o })
const responder = (corpo: unknown, status = 200) => vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(corpo), { status, headers: { 'content-type': 'application/json' } })))
const pedido = () => JSON.parse((vi.mocked(fetch).mock.calls[0] as unknown as [string, { body: string }])[1].body)
const E = C.useCriacaoArte.getState
const lista = () => useArtes.getState().lista
const inicial = { r: V.useRascunho.getState(), i: V.useIntro.getState() }
beforeEach(() => {
  guardado.clear()
  V.useRascunho.setState(inicial.r, true)
  V.useIntro.setState(inicial.i, true)
  useArtes.setState({ lista: [] })
  useCriacao.setState({ refs: [ref(1)] })
  C.useCriacaoArte.setState({ dir: SEM_DIRECAO_ARTE, ideia: '', quantas: 3, pedindo: 0, erro: '', vista: null, novas: [] })
  useMotion.setState({ ocupado: false, fazendo: null, barra: null })
  useFiltroModelos.setState({ filtro: 'alta', busca: 'neon' })
  useEditor.setState({ titulo: 'Como podar roseiras', vinhetas: [], items: [], fontes: [{ name: 'a.mp4', size: 1, off: 0, dur: 60, w: 1080, h: 1920, ok: true, fps: 30 }] as never })
})

describe('a direção', () => {
  it('marcar de novo a mesma devolve a escolha à IA, e tudo fica lembrado', () => {
    C.dirigirArte('arranjo', 'faixas')
    C.dirigirArte('ritmo', 'calmo')
    expect(E().dir).toEqual({ arranjo: 'faixas', revela: null, cenario: null, ritmo: 'calmo' })
    C.dirigirArte('arranjo', 'faixas')
    C.pedirArte({ ideia: 'x'.repeat(4000), quantas: 2 })
    expect(E().dir.arranjo).toBeNull()
    expect(E().ideia).toHaveLength(1500)
    expect(JSON.parse(guardado.get('edv-abertura-dir')!)).toEqual({ dir: { arranjo: null, revela: null, cenario: null, ritmo: 'calmo' }, ideia: E().ideia, quantas: 2 })
  })
  it('precisa de uma arte ou de uma ideia', () => {
    expect([C.podeCriarArte(0, '  '), C.podeCriarArte(0, 'Frutas'), C.podeCriarArte(1, '')]).toEqual([false, true, true])
  })
})

describe('o pedido', () => {
  it('leva a arte, o título, o formato e as opções da abertura junto das do template', async () => {
    responder({ kits: [daIA(0)], custo: 0.12 })
    C.dirigirArte('cenario', 'duas')
    await C.criarArtes('abre')
    const p = pedido()
    expect(p).toMatchObject({ acao: 'kit', quantos: 3, imagens: ['/9j/AAAA1'] })
    expect(p.opcoes).toMatchObject(OPCOES_ARTE)
    expect(p.opcoes.placa.length).toBeGreaterThan(3)
    expect(p.escolhas).toContain('Como podar roseiras')
    expect(p.escolhas).toMatch(/9:16|em pé|vertical/i)
    // (o que a função publicada aceita: outro tamanho seria recusado)
    expect(p.guia.length).toBeLessThanOrEqual(24000)
    expect(p.escolhas.length).toBeLessThanOrEqual(5000)
    expect(Object.keys(p.opcoes).length).toBeLessThanOrEqual(30)
    for (const [k, ops] of Object.entries<string[]>(p.opcoes)) for (const x of [k, ...ops]) expect(x).toMatch(/^[a-z]{2,16}$/)
  })
  it('sem arte e sem ideia, não chama ninguém', async () => {
    responder({})
    useCriacao.setState({ refs: [] })
    await C.criarArtes('abre')
    expect(fetch).not.toHaveBeenCalled()
  })
  it('com outra criação em andamento, também não', async () => {
    responder({})
    useMotion.setState({ ocupado: true })
    await C.criarArtes('abre')
    expect(fetch).not.toHaveBeenCalled()
  })
  it('o custo aparece antes e cresce com a quantidade', () => {
    const usd = (quantas: 1 | 2 | 3) => {
      C.pedirArte({ quantas })
      return C.custoArte('abre').usd
    }
    const [um, dois, tres] = [usd(1), usd(2), usd(3)]
    expect(um).toBeGreaterThan(0.01)
    expect(dois).toBeGreaterThan(um)
    expect(tres).toBeGreaterThan(dois)
    expect(tres).toBeLessThan(0.3)
  })
})

describe('com a logo da pessoa', () => {
  const achada = (o: Partial<LogoAchada> = {}): LogoAchada => ({ logo: LOGO, area: { x: 0.2, y: 0.3, w: 0.6, h: 0.4 }, por: 'sim', solta: true, usar: true, ...o })
  const comLogo = (id: number, o?: Partial<LogoAchada>) => ({ ...ref(id), logo: achada(o) })
  beforeEach(() => {
    lida.l = null
    lida.pedidos = []
    lida.foto = '/9j/LOGO'
  })
  it('vai mais uma imagem, só com ela, e o pedido diz que ela é a estrela', async () => {
    useCriacao.setState({ refs: [ref(1), comLogo(2)] })
    responder({ kits: [daIA(0), daIA(1), daIA(2, { revela: 'traco' })], custo: 0.12 })
    await C.criarArtes('abre')
    const p = pedido()
    expect(p.imagens).toEqual(['/9j/AAAA1', '/9j/AAAA2', '/9j/LOGO'])
    expect(p.sobre).toContain('Imagem 3: só a logo da pessoa')
    expect(p.escolhas).toContain('A LOGO DA PESSOA É A ESTRELA: a imagem 2 é a arte da pessoa, com a logo dela, e a imagem 3 é só a logo')
    expect(p.opcoes.revela).toEqual([...OPCOES_ARTE.revela])
    expect([p.logo, p.procura]).toEqual([undefined, undefined])
    // todas saem com ela, cada uma aparecendo de um jeito
    expect(lista().map((a) => a.logo?.id)).toEqual(['logo-1', 'logo-1', 'logo-1'])
    expect(new Set(lista().map((a) => a.revela)).size).toBe(3)
    expect(useEditor.getState().vinhetas).toEqual([])
  })
  it('com seis artes, não cabe a imagem a mais, e ela continua sendo a estrela', async () => {
    useCriacao.setState({ refs: [1, 2, 3, 4, 5].map(ref).concat(comLogo(6)) })
    responder({ kits: [daIA(0)], custo: 0.1 })
    await C.criarArtes('abre')
    expect(pedido().imagens).toHaveLength(6)
    expect(pedido().escolhas).toContain('A LOGO DA PESSOA É A ESTRELA: a imagem 6 é a arte da pessoa, com a logo dela. Ela aparece')
    expect(lista()[0].logo!.id).toBe('logo-1')
  })
  it('sem o editor achar, a Zivo IA procura: diz onde está, e o recorte é feito aqui', async () => {
    useCriacao.setState({ refs: [ref(1), { ...ref(2), imagens: ['/9j/AAAA'], logo: null }] })
    lida.l = { ...LOGO, area: { x: 0.1, y: 0.2, w: 0.5, h: 0.3 }, certeza: null, solta: true, difusa: false, img: new Blob() }
    responder({ logo: { tem: true, imagem: 2, x0: 120, y0: 220, x1: 600, y1: 500 }, kits: [daIA(0), daIA(1)], custo: 0.12 })
    await C.criarArtes('abre')
    expect(pedido().logo).toBe(true)
    expect(pedido().escolhas).toContain('veja se alguma imagem é a logo da pessoa')
    // (com uma folga em volta do que ela apontou)
    const { area } = lida.pedidos[0] as { area: { x: number; y: number; w: number; h: number } }
    expect([area.x < 0.12, area.y < 0.22, area.x + area.w > 0.6, area.y + area.h > 0.5]).toEqual([true, true, true, true])
    expect(lista().map((a) => a.logo?.id)).toEqual(['logo-1', 'logo-1'])
    expect(useCriacao.getState().refs[1].logo).toMatchObject({ por: 'ia', usar: true })
  })
  it('se o recorte da que ela apontou falhar, as aberturas, que já foram pagas, ficam', async () => {
    const onde = { tem: true, imagem: 1, x0: 100, y0: 100, x1: 800, y1: 600 }
    for (const [imagem, l] of [['/9j/AAAA', new Error('não abriu')], ['/9j/AAAA', null], ['estragada!', null]] as const) {
      useCriacao.setState({ refs: [{ ...ref(imagem.length), imagens: [imagem] }] })
      useArtes.setState({ lista: [] })
      useMotion.setState({ ocupado: false })
      lida.l = l
      responder({ logo: onde, kits: [daIA(0), daIA(1)], custo: 0.12 })
      await C.criarArtes('abre')
      expect([lista().length, lista()[0].logo, E().erro]).toEqual([2, undefined, ''])
    }
  })
  it('sem conseguir ler a logo da pessoa, avisa antes de gastar', async () => {
    useCriacao.setState({ refs: [comLogo(1)] })
    lida.foto = null
    responder({ kits: [daIA(0)], custo: 0.1 })
    await C.criarArtes('abre')
    expect(fetch).not.toHaveBeenCalled()
    expect(E().erro).toContain('Mostre de novo onde ela está na arte')
    expect(useMotion.getState().ocupado).toBe(false)
  })
  it('uma resposta sem logo, de uma função mais antiga ou estragada, dá as aberturas de sempre', async () => {
    for (const logo of [undefined, null, { tem: false, imagem: 0, x0: 0, y0: 0, x1: 0, y1: 0 }, { tem: true, imagem: 9, x0: 0, y0: 0, x1: 500, y1: 500 }, { tem: true, imagem: 1, x0: 400, y0: 0, x1: 402, y1: 500 }, 'x']) {
      useArtes.setState({ lista: [] })
      useMotion.setState({ ocupado: false })
      responder({ ...(logo !== undefined && { logo }), kits: [daIA(0)], custo: 0.1 })
      await C.criarArtes('abre')
      expect(lista()).toHaveLength(1)
      expect(lista()[0].logo).toBeUndefined()
    }
    expect(lida.pedidos).toEqual([])
  })
  it('a pessoa disse que não quer a logo: ninguém a procura nem a usa', async () => {
    useCriacao.setState({ refs: [comLogo(1, { usar: false })] })
    responder({ kits: [daIA(0)], custo: 0.1 })
    await C.criarArtes('abre')
    const p = pedido()
    expect(p.imagens).toHaveLength(1)
    expect(p.escolhas).not.toMatch(/logo da pessoa/i)
    expect([p.logo, p.opcoes.revela, lista()[0].logo]).toEqual([undefined, undefined, undefined])
  })
  it('o jeito de ela aparecer que a pessoa escolheu vale para todas', async () => {
    useCriacao.setState({ refs: [comLogo(1)] })
    C.dirigirArte('revela', 'mergulho')
    responder({ kits: [daIA(0, { revela: 'luz' }), daIA(1)], custo: 0.1 })
    await C.criarArtes('abre')
    expect(pedido().escolhas).toContain('revela = mergulho')
    expect(lista().map((a) => a.revela)).toEqual(['mergulho', 'mergulho'])
  })
  it('o custo mostrado conta a imagem a mais', () => {
    const sem = C.custoArte('abre').usd
    useCriacao.setState({ refs: [comLogo(1)] })
    const com = C.custoArte('abre').usd
    expect(com).toBeGreaterThan(sem)
    expect(com - sem).toBeLessThan(0.02)
  })
  it('as variações de uma com a logo continuam com ela', async () => {
    const de = { ...ARTES_EXEMPLO[0], id: 'arte-1', logo: LOGO, revela: 'cortina' as const, kit: { ...ARTES_EXEMPLO[0].kit, n: 'Minha marca', capa: CAPA } }
    useArtes.setState({ lista: [de] })
    responder({ kits: [daIA(1), daIA(2)], custo: 0.1 })
    await C.variarArte('abre', { de, mudar: ['cores'], livre: '', quantas: 2 })
    expect(pedido().imagens).toEqual(['/9j/CAPA', '/9j/LOGO'])
    expect(pedido().base).toMatchObject({ revela: 'cortina' })
    expect(lista().slice(0, 2).map((a) => [a.logo!.id, a.revela])).toEqual([['logo-1', 'cortina'], ['logo-1', 'cortina']])
  })
})

describe('o que volta', () => {
  it('ficam guardadas, com nomes e movimentos diferentes, e a janela abre na primeira', async () => {
    responder({ kits: [daIA(0), daIA(1), daIA(2)], custo: 0.12 })
    await C.criarArtes('abre')
    expect(lista()).toHaveLength(3)
    expect(new Set(lista().map((a) => a.kit.n)).size).toBe(3)
    expect(new Set(lista().map((a) => a.arranjo)).size).toBe(3)
    expect(new Set(lista().map((a) => a.id)).size).toBe(3)
    expect(lista().every((a) => a.id.startsWith('arte-') && a.kit.capa === CAPA && !!a.kit.de)).toBe(true)
    expect(E()).toMatchObject({ vista: lista()[0].id, novas: lista().map((a) => a.id), pedindo: 0, erro: '' })
    // nada entra no vídeo sem ela pedir
    expect(useEditor.getState().vinhetas).toEqual([])
    expect(useMotion.getState().ocupado).toBe(false)
  })
  it('o que a pessoa escolheu vale mais do que a resposta', async () => {
    responder({ kits: [daIA(0), daIA(1)], custo: 0.1 })
    C.dirigirArte('arranjo', 'carimbo')
    C.dirigirArte('ritmo', 'calmo')
    await C.criarArtes('abre')
    expect(lista().map((a) => [a.arranjo, a.ritmo])).toEqual([['carimbo', 'calmo'], ['carimbo', 'calmo']])
  })
  it('uma ficha que não serve fica de fora; sem nenhuma, avisa e não guarda nada', async () => {
    responder({ kits: [{ nome: 'sem placa' }, daIA(1)], custo: 0.1 })
    await C.criarArtes('abre')
    expect(lista()).toHaveLength(1)
    responder({ kits: [null, { x: 1 }], custo: 0.1 })
    await C.criarArtes('fecha')
    expect(lista()).toHaveLength(1)
    expect(E().erro).toBe('Os encerramentos não foram criados: a Zivo IA não devolveu nada que dê para usar')
    expect(useMotion.getState().ocupado).toBe(false)
  })
  it('uma falha diz o motivo, sem o nome do motor, e libera o botão', async () => {
    responder({ erro: 'O serviço está ocupado.', cobrado: false }, 503)
    C.pedirArte({ quantas: 1 })
    await C.criarArtes('abre')
    expect(E().erro).toMatch(/^A abertura não foi criada: O serviço está ocupado\./)
    expect(E().erro).toContain('Não houve cobrança')
    expect([E().pedindo, useMotion.getState().ocupado, useMotion.getState().barra]).toEqual([0, false, null])
    expect(lista()).toEqual([])
  })
})

describe('variações de uma que ela gostou', () => {
  const de = { ...ARTES_EXEMPLO[0], id: 'arte-1', arranjo: 'cartaz' as const, cenario: 'grade' as const, ritmo: 'calmo' as const, kit: { ...ARTES_EXEMPLO[0].kit, n: 'Minha feira', capa: CAPA } }
  it('mudando só o visual, o movimento fica; ela vai junto como ponto de partida', async () => {
    useArtes.setState({ lista: [de] })
    responder({ kits: [daIA(1), daIA(2)], custo: 0.1 })
    await C.variarArte('abre', { de, mudar: ['cores'], livre: '', quantas: 2 })
    const p = pedido()
    expect(p.imagens).toEqual(['/9j/CAPA'])
    expect(p.base).toMatchObject({ arranjo: 'cartaz' })
    expect(p.mudar.length).toBeGreaterThan(10)
    expect(lista()).toHaveLength(3)
    expect(lista().slice(0, 2).every((a) => a.arranjo === 'cartaz' && a.cenario === 'grade' && a.ritmo === 'calmo' && a.kit.de === (de.kit.de ?? 'Minha feira'))).toBe(true)
    expect(E().vista).toBe(lista()[0].id)
  })
  it('com um pedido escrito, a IA pode mudar o movimento', async () => {
    responder({ kits: [daIA(1)], custo: 0.1 })
    await C.variarArte('abre', { de, mudar: [], livre: 'Mais agitada', quantas: 1 })
    expect(pedido().mudar).toContain('Mais agitada')
    expect(lista()[0].arranjo).toBe('explode')
  })
})

it('usar uma delas a põe no vídeo e mostra as da pessoa na galeria', () => {
  useArtes.setState({ lista: [{ ...ARTES_EXEMPLO[0], id: 'arte-1' }] })
  V.useIntro.setState({ aba: 'ia' })
  C.verArte('arte-1')
  C.usarArte('abre', 'arte-1')
  expect(V.noVideo('abre')!.modelo).toMatchObject({ id: 'arte-1', titulo: 'Como podar roseiras' })
  expect(useFiltroModelos.getState()).toMatchObject({ filtro: 'minhas', busca: '' })
  expect([E().vista, V.useIntro.getState().aba]).toEqual([null, null])
})
