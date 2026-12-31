// O motion que a pessoa fez do zero, no vídeo e em "Meus templates": pôr, trocar, voltar ao que era, virar o padrão e os textos em cada mudança.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Motion } from '../core/motion'
import type { CamadaForma, CamadaLivre, CamadaTexto, DesenhoLivre } from '../core/motionLivre'
import type { ItemRoteiro } from '../core/tipos'

vi.mock('../lib/supabase', () => ({
  SUPABASE_URL: 'https://exemplo.supabase.co',
  SUPABASE_CHAVE_PUBLICA: 'chave-publica',
  supabase: { auth: { getSession: async () => ({ data: { session: { access_token: 'tk' } } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } },
}))
// (o tamanho do texto é medido num canvas, que aqui não existe; o som da prévia também não)
vi.mock('./motionDesenho', async (original) => ({ ...(await original<typeof import('./motionDesenho')>()), moTEstatico: () => 0.5, moBBox: () => ({ x0: 100, y0: 700, x1: 700, y1: 900 }) }))
vi.mock('./motionSom', async (original) => ({ ...(await original<typeof import('./motionSom')>()), moSomTocar: () => undefined }))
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
const { useEditor } = await import('./store')
const { kitGuardado, KITS, KIT_PADRAO } = await import('../core/kits')
const K = await import('./kits')
const M = await import('./motionEstado')
const { IDS_FONTES } = await import('./fontesMo')
const { previaAtual } = await import('./previa')

const texto = (id: string, campo: string, s: string, px: number, o: Partial<CamadaTexto> = {}): CamadaTexto => ({
  id, tipo: 'texto', campo, s, x: 200, y: 800 - px, w: 600, h: px, quando: 0, fonte: 'inter', peso: 700, px, cor: '#ffffff', realce: '#ffd23f', efeito: '#0a0a0c',
  caixa: false, esp: 0, lh: 1.1, alinha: 'esq', estilo: 'liso', enf: 'cor', ent: 'sobe', ...o,
})
const placa: CamadaForma = { id: 'p', tipo: 'forma', qual: 'ret', x: 150, y: 650, w: 900, h: 300, quando: 0, cor: '#1b1464', ent: 'mola' }
const desenho = (...camadas: CamadaLivre[]): DesenhoLivre => ({ pe: false, camadas, saida: 'some', som: 'suave', dur: 4 })
const D = desenho(placa, texto('a', 't1', 'Dica do dia', 40), texto('b', 't2', 'Escreva aqui', 110))
const fala = (uid: number, start: number, t: string) => {
  const ps = t.split(' ')
  return { type: 'row', uid, start, end: start + ps.length * 0.5, cut: false, t, words: ps.map((p, i) => ({ t: p, s: start + i * 0.5, e: start + i * 0.5 + 0.45, type: 'word' })) } as unknown as ItemRoteiro
}
const ED = () => useEditor.getState()
const m = (id = ED().motions[0].id) => ED().motions.find((x) => x.id === id)!
const mo = (id: string, o: Partial<Motion> = {}): Motion => ({ id, tpl: 'hl', srcT: 1, dur: 3, campos: { texto: 'Grave na luz', destaque: 'luz' }, kit: 'painel', ...o }) as Motion
/** A página foi atualizada: os templates são lidos de novo do navegador. */
const recarregar = () => K.useKits.setState({ meus: K.useKits.getState().meus.map((k) => kitGuardado(JSON.parse(JSON.stringify(k)), IDS_FONTES)!) })
let agulha = 2

beforeEach(() => {
  cabem = Infinity
  disco.clear()
  agulha = 2
  previaAtual.p = { get currentTime() { return agulha }, paused: true, pause() {}, irPara() {}, tocar() {} } as unknown as typeof previaAtual.p
  K.useKits.setState({ atual: KIT_PADRAO, meus: [], ajustes: {} })
  M.useMotion.setState({ marcando: null, pedFoco: null, sel: null, entra: null, xfTpl: {} })
  useEditor.setState({ vinhetas: [], motions: [], moPeds: [], items: [fala(1, 1, 'grave perto da janela'), fala(2, 6, 'aqui são 85% das pessoas que gravam')], fontes: [{ name: 'a.mp4', size: 1, off: 0, dur: 60, ok: true, fps: 30, w: 1920, h: 1080 }] } as never)
})

describe('pôr no vídeo', () => {
  it('entra onde a agulha está, no lugar e no tamanho em que foi feito, já escolhido', () => {
    const id = M.porDesenho(D)
    expect(m()).toMatchObject({ id, tpl: 'lv', campos: { t1: 'Dica do dia', t2: 'Escreva aqui' }, xf: { x: 150, y: 650, s: 1 }, naFala: false })
    expect(m()).not.toHaveProperty('kit')
    expect(m().livre).toBe(D)
    expect(m().srcT).toBeCloseTo(2, 1)
    expect(M.useMotion.getState().sel).toBe(id)
  })
  it('no fim do vídeo, ele recua para caber', () => {
    agulha = 9.4
    M.porDesenho(D)
    // (o vídeo editado acaba no fim da segunda fala)
    expect(m().dur).toBe(4)
    expect(m().srcT).toBeLessThan(7)
  })
  it('no trecho marcado, o texto maior recebe as palavras, e ele acompanha a fala', () => {
    M.marcarPalavras(2, [2, 3, 4])
    const id = M.porDesenhoNaFala(2, D)!
    expect(m(id)).toMatchObject({ srcT: 7, de: '85% das pessoas' })
    expect(m(id)).not.toHaveProperty('naFala')
    expect(ED().moPeds).toEqual([])
    expect(M.porDesenhoNaFala(2, D)).toBeNull()
  })
})

describe('guardado em "Meus templates"', () => {
  it('vira um template com a cara dele e um nome que ainda não existe', () => {
    const a = M.guardarDesenho(D, 'Quadro', 'data:image/jpeg;base64,AA')!
    const b = M.guardarDesenho(D, 'Quadro')!
    expect(K.useKits.getState().meus.map((k) => [k.id, k.n])).toEqual([[b, 'Quadro 2'], [a, 'Quadro']])
    expect(K.resolverKit(a)).toMatchObject({ cores: { fundo: '#1b1464', tinta: '#ffffff' }, capa: 'data:image/jpeg;base64,AA' })
    expect(M.motionDela(a)).toEqual({ n: 'Quadro', d: K.resolverKit(a).livre })
    expect(M.motionDela('painel')).toBeNull()
  })
  it('sem espaço no navegador, ele não fica pela metade', () => {
    cabem = 100
    expect(M.guardarDesenho(D, 'Quadro')).toBeNull()
    expect(K.useKits.getState().meus).toEqual([])
  })
  it('mudado no estúdio, os motions do vídeo que ainda são iguais a ele mudam junto, com os textos deles', () => {
    const kit = M.guardarDesenho(D, 'Quadro')!
    const [igual, mexido, outro] = [M.porDesenho(D, kit), M.porDesenho(D, kit), M.porDesenho(D)]
    M.mudarMotion(igual, { campos: { t1: 'Dica do dia', t2: 'Meu título' } })
    M.mudarMotion(mexido, { livre: desenho(placa, texto('b', 't2', 'Escreva aqui', 60)) })
    recarregar()
    const novo = desenho({ ...placa, cor: '#7a0019' }, texto('a', 't1', 'Só hoje', 40), texto('b', 't2', 'Escreva aqui', 110))
    expect(M.atualizarDesenho(kit, novo)).toBe(true)
    expect(m(igual)).toMatchObject({ livre: { camadas: [{ cor: '#7a0019' }, {}, {}] }, campos: { t1: 'Só hoje', t2: 'Meu título' } })
    expect((m(mexido).livre!.camadas[0] as CamadaForma).cor).toBe('#1b1464')
    expect(m(outro).livre).toBe(D)
    // (sem nenhum igual a ele, os motions nem são tocados: não vira um passo do desfazer)
    const { motions } = ED()
    M.atualizarDesenho(M.guardarDesenho(D, 'Outro')!, novo)
    expect(ED().motions).toBe(motions)
  })
  it('se a mudança não couber no navegador, o template fica como estava', () => {
    const kit = M.guardarDesenho(D, 'Quadro')!
    const era = K.kitOriginal(kit)
    M.porDesenho(D, kit)
    cabem = 100
    expect(M.atualizarDesenho(kit, desenho({ ...placa, cor: '#7a0019' }))).toBe(false)
    expect(K.kitOriginal(kit)).toEqual(era)
    expect(m().livre).toBe(D)
  })
  it('excluído, os motions feitos com ele continuam no vídeo, e as falas marcadas passam para o que está em uso', () => {
    const kit = M.guardarDesenho(D, 'Quadro')!
    M.porDesenho(D, kit)
    M.marcarPalavras(1, [0, 1])
    M.escolherTemplate(1, kit)
    expect(M.pedDe(1)).toMatchObject({ kit, tpl: 'lv' })
    M.removerKit(kit)
    expect(m()).toMatchObject({ tpl: 'lv', kit: undefined })
    expect(m().livre).toBe(D)
    expect(M.pedDe(1)).toMatchObject({ kit: KIT_PADRAO, tpl: 'auto' })
  })
})

describe('restaurar e virar o padrão', () => {
  it('nada mudado, nada a restaurar, mesmo depois de atualizar a página', () => {
    const kit = M.guardarDesenho(D, 'Quadro')!
    M.porDesenho(D, kit)
    expect(M.temAjustes(m())).toBe(false)
    recarregar()
    expect(M.temAjustes(m())).toBe(false)
    K.escolherKit(kit)
    expect(M.ehPadrao(m())).toBe(true)
  })
  it('restaurar volta ao desenho e ao lugar do template, sem apagar o que ela escreveu', () => {
    const kit = M.guardarDesenho(D, 'Quadro')!
    const id = M.porDesenho(D, kit)
    M.mudarMotion(id, { livre: desenho({ ...placa, cor: '#00ff00' }, D.camadas[1], D.camadas[2]), xf: { x: 10, y: 20, s: 2 }, campos: { t1: 'Dica do dia', t2: 'Meu título' } })
    expect(M.temAjustes(m())).toBe(true)
    M.restaurarVisual(id)
    expect(M.temAjustes(m())).toBe(false)
    expect((m().livre!.camadas[0] as CamadaForma).cor).toBe('#1b1464')
    expect(m().campos).toEqual({ t1: 'Dica do dia', t2: 'Meu título' })
    // sem template, volta só ao lugar em que foi desenhado
    const solto = M.porDesenho(D)
    M.mudarMotion(solto, { xf: { x: 1, y: 2, s: 3 } })
    M.restaurarVisual(solto)
    expect(m(solto).xf).toEqual({ x: 150, y: 650, s: 1 })
  })
  it('salvo como padrão, o que estava só no vídeo vira um template; o que já era um, não se repete', () => {
    const id = M.porDesenho(D)
    M.salvarComoPadrao(id)
    const [k] = K.useKits.getState().meus
    expect(k.n).toBe('Meu padrão')
    expect(K.useKits.getState().atual).toBe(k.id)
    expect(m().kit).toBe(k.id)
    expect(M.ehPadrao(m())).toBe(true)
    recarregar()
    M.salvarComoPadrao(id)
    expect(K.useKits.getState().meus).toHaveLength(1)
    // num lugar e num tamanho dela, o padrão é outro desenho, já com tudo ali
    M.mudarMotion(id, { xf: { x: 0, y: 0, s: 0.5 } })
    M.salvarComoPadrao(id)
    expect(K.useKits.getState().meus).toHaveLength(2)
    expect(K.resolverKit().livre!.camadas[0]).toMatchObject({ x: 0, y: 0, w: 450, h: 150 })
    expect(M.ehPadrao(m())).toBe(true)
  })
  it('num motion dos templates prontos, a letra e as cores dele viram o template dos próximos, no mesmo lugar', () => {
    useEditor.setState({ motions: [mo('a', { tx: { cor: '#ff0000', fonte: 'anton' } as never, xf: { x: 40, y: 50, s: 1.2 } }), mo('b')] })
    expect(M.ehPadrao(m('a'))).toBe(false)
    M.salvarComoPadrao('a')
    const [k] = K.useKits.getState().meus
    expect(k).toMatchObject({ n: 'Meu padrão', cores: { tinta: '#ff0000' }, fontes: { titulo: 'anton' } })
    expect(m('a')).toMatchObject({ kit: k.id, tx: undefined, xf: { x: 40, y: 50, s: 1.2 } })
    expect(M.xfDe('hl')).toEqual({ x: 40, y: 50, s: 1.2 })
    expect(M.ehPadrao(m('a'))).toBe(true)
    expect(m('b').kit).toBe('painel')
    // "Aplicar em todos" veste os outros, e não mexe nos feitos do zero
    const lv = M.porDesenho(D)
    M.vestirTodos()
    expect([m('b').kit, m(lv).livre]).toEqual([k.id, D])
  })
  it('as palavras trocadas do desenho contam como ajuste, e restaurar as devolve', () => {
    useEditor.setState({ motions: [mo('a', { campos: { texto: 'Oi', '#PLAY': 'TOCA' } })] })
    expect(M.temAjustes(m('a'))).toBe(true)
    M.restaurarVisual('a')
    expect(m('a').campos).toEqual({ texto: 'Oi' })
    expect(M.temAjustes(m('a'))).toBe(false)
  })
  it('resetar um template tira as cores, as fontes e os lugares que ela mudou nele, e só nele', () => {
    K.ajustar('painel', { cores: { fundo: '#123456' } })
    M.useMotion.setState({ xfTpl: { 'painel:hl': { x: 1, y: 2, s: 1 }, 'pe:painel:ls': { x: 1, y: 2, s: 1 }, 'bloco:hl': { x: 3, y: 4, s: 1 } } })
    expect([M.kitMudado('painel'), M.kitMudado('bloco'), M.kitMudado('cinema')]).toEqual([true, true, false])
    M.resetarKit('painel')
    expect([M.kitMudado('painel'), M.kitMudado('bloco')]).toEqual([false, true])
    expect(K.resolverKit('painel')).toEqual(KITS.find((k) => k.id === 'painel'))
  })
})

describe('trocar de template e de tipo', () => {
  it('uma frase num template feito do zero vira o motion dele; uma lista só veste as cores', () => {
    const kit = M.guardarDesenho(D, 'Quadro')!
    useEditor.setState({ motions: [mo('a'), mo('b', { tpl: 'ls', campos: { titulo: 'Três passos', itens: 'Um\nDois' } })] })
    M.trocarKit('a', kit)
    M.trocarKit('b', kit)
    expect(m('a')).toMatchObject({ tpl: 'lv', kit, campos: { t2: 'Grave na luz' }, xf: undefined })
    expect(m('a').livre).toBe(K.resolverKit(kit).livre)
    expect(m('b')).toMatchObject({ tpl: 'ls', kit, campos: { titulo: 'Três passos', itens: 'Um\nDois' } })
    expect(m('b').livre).toBeUndefined()
  })
  it('de volta a um template pronto, ele vira o tipo que combina com o texto', () => {
    const id = M.porDesenho(D)
    M.mudarMotion(id, { campos: { t1: 'Dica do dia', t2: 'Grave perto da janela' } })
    M.trocarKit(id, 'bloco')
    expect(m()).toMatchObject({ kit: 'bloco', livre: undefined })
    expect(m().tpl).not.toBe('lv')
    expect(Object.values(m().campos).join(' ')).toContain('perto da janela')
  })
  it('de um desenho para outro, cada texto vai para o lugar dele', () => {
    const kit = M.guardarDesenho(desenho(texto('x', 't1', 'Grande', 150), texto('y', 't2', 'Menor', 40)), 'Outro')!
    const id = M.porDesenho(D)
    M.mudarMotion(id, { campos: { t1: 'Dica do dia', t2: 'Meu título' } })
    M.trocarKit(id, kit)
    expect(m().campos).toEqual({ t1: 'Meu título', t2: 'Menor' })
  })
  it('vestir o vídeo todo e pintar com a marca não mexem nos feitos do zero', () => {
    const id = M.porDesenho(D)
    useEditor.setState({ motions: [...ED().motions, mo('a')] })
    M.usarKitNosMotions('cinema')
    M.pintarMotions([id, 'a'], ['#e11d74', '#14b8a6'])
    expect(m(id)).toMatchObject({ tpl: 'lv' })
    expect(m(id)).not.toHaveProperty('tx.marca')
    expect(m('a')).toMatchObject({ kit: 'cinema', tx: { marca: ['#e11d74', '#14b8a6'] } })
  })
})

describe('a IA no vídeo todo, com um template que tem o motion dela', () => {
  const pedidos: { acao: string; tipos: string[]; guia: string }[] = []
  let motions: object[] = []
  beforeEach(() => {
    pedidos.length = 0
    vi.stubGlobal('fetch', async (_: string, o: { body: string }) => (pedidos.push(JSON.parse(o.body)), new Response(JSON.stringify({ motions, custo: 0 }), { headers: { 'content-type': 'application/json' } })))
    useEditor.setState({ items: Array.from({ length: 8 }, (_, i) => fala(i + 1, 1 + i * 6, 'grave sempre perto da janela com luz boa')) } as never)
  })
  it('ele vai no pedido como um tipo a mais, e volta como o desenho dela', async () => {
    const kit = M.guardarDesenho(D, 'Quadro')!
    K.escolherKit(kit)
    motions = [
      { fala: 1, trecho: 'grave sempre perto da janela', template: 'lv', t1: '', t2: 'Perto da janela @ perto da janela' },
      { fala: 5, trecho: 'luz boa', template: 'nb', numero: '2x', legenda: 'mais luz' },
    ]
    await M.gerarAuto()
    expect(pedidos[0].acao).toBe('auto')
    expect(pedidos[0].tipos.at(-1)).toBe('lv')
    expect(pedidos[0].guia).toContain('"Quadro", o motion que a própria pessoa desenhou')
    const [a, b] = ED().motions
    expect(a).toMatchObject({ tpl: 'lv', kit })
    expect(a.livre).toBe(K.resolverKit(kit).livre)
    expect(b).toMatchObject({ kit })
    expect(b.livre).toBeUndefined()
  })
  it('se ela troca de template enquanto a IA trabalha, o desenho dela continua no dele', async () => {
    const kit = M.guardarDesenho(D, 'Quadro')!
    K.escolherKit(kit)
    motions = [{ fala: 1, trecho: 'grave sempre perto da janela', template: 'lv', t2: 'Perto da janela' }, { fala: 5, trecho: 'luz boa', template: 'nb', numero: '2x', legenda: 'mais luz' }]
    const indo = M.gerarAuto()
    K.escolherKit('bloco')
    await indo
    expect(ED().motions.map((x) => [x.tpl, x.kit])).toEqual([['lv', kit], [ED().motions[1].tpl, 'bloco']])
  })
  it('num template sem motion dela, a IA nem fica sabendo que esse tipo existe', async () => {
    motions = []
    await M.gerarAuto()
    expect(pedidos[0].tipos).not.toContain('lv')
    expect(pedidos[0].guia).not.toContain('desenhou')
  })
})

describe('o trecho marcado espera a pessoa escolher o template', () => {
  it('marcar não põe nada no vídeo; escolhido, o rascunho aparece no template dela', () => {
    M.marcarFalaInteira(2)
    const it = ED().items[1] as never
    expect(M.rascunho(it, M.pedDe(2)!)).toMatchObject({ espera: true })
    expect(M.rascunhos()).toEqual([])
    M.escolherTemplate(2, 'bloco')
    expect(M.rascunhos()).toMatchObject([{ uid: 2, kit: 'bloco' }])
    expect(M.rascunhos()[0]).not.toHaveProperty('espera')
    expect(K.useKits.getState().atual).toBe('bloco')
  })
  it('num feito do zero, o rascunho é o motion dele, com a frase no texto maior', () => {
    const kit = M.guardarDesenho(D, 'Quadro')!
    M.marcarPalavras(1, [0, 1, 2, 3])
    M.escolherTemplate(1, kit)
    const [r] = M.rascunhos()
    expect(r).toMatchObject({ tpl: 'lv', kit, campos: { t1: 'Dica do dia', t2: 'grave perto da janela' } })
    expect(r.livre).toBe(K.resolverKit(kit).livre)
    // (de novo num pronto, ele volta a ser escolhido pelo texto)
    M.escolherTemplate(1, 'bloco')
    expect(M.pedDe(1)).toMatchObject({ kit: 'bloco', tpl: 'auto' })
    // criado, leva o desenho junto
    M.escolherTemplate(1, kit)
    M.criarDoRascunho(1)
    expect(m()).toMatchObject({ tpl: 'lv', kit, de: 'grave perto da janela' })
    expect(m().livre).toBe(K.resolverKit(kit).livre)
  })
  it('arrastado da galeria para uma fala, ele já vem no template em uso; o que estava escolhido na fala fica', () => {
    const kit = M.guardarDesenho(D, 'Quadro')!
    K.escolherKit(kit)
    M.soltarTemplate(1, 'lv')
    expect(M.pedDe(1)).toMatchObject({ tpl: 'lv', kit })
    K.escolherKit('bloco')
    M.soltarTemplate(1, 'nb')
    expect(M.pedDe(1)).toMatchObject({ tpl: 'nb', kit })
  })
})
