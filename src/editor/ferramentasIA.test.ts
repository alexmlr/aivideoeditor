// O que a IA conectada pode fazer no projeto: cada ferramenta muda o vídeo do mesmo jeito que o botão do editor, num passo só do desfazer, e o
// que não dá volta escrito.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Fala, ItemRoteiro } from '../core/tipos'
import type { MidiaPool } from './pool'

vi.mock('../lib/supabase', () => ({
  SUPABASE_URL: 'https://exemplo.supabase.co',
  SUPABASE_CHAVE_PUBLICA: 'chave-publica',
  supabase: { auth: { getSession: async () => ({ data: { session: { access_token: 'tk' } } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } },
}))
// (o tamanho do texto é medido num canvas, que aqui não existe; nem o som da prévia)
vi.mock('./motionDesenho', async (original) => ({ ...(await original<typeof import('./motionDesenho')>()), moTEstatico: () => 0.5 }))
vi.mock('./motionSom', async (original) => ({ ...(await original<typeof import('./motionSom')>()), moSomTocar: () => undefined }))
vi.mock('./miniatura', async (original) => ({ ...(await original<typeof import('./miniatura')>()), capturarQuadro: async () => new Blob([new Uint8Array([1, 2, 3])]) }))
const rota = { pathname: '/inserts' }
vi.stubGlobal('location', rota)
vi.stubGlobal('requestAnimationFrame', (f: () => void) => setTimeout(f, 0))
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined })

const { useEditor } = await import('./store')
const { executar } = await import('./ferramentasIA')
const { definirIr } = await import('./editarTudo')
const { FERRAMENTAS } = await import('../core/ponte')
const { ORDEM_KITS } = await import('./kits').then((k) => ({ ORDEM_KITS: k.todosKits().map((x) => x.id) }))
const { usePool } = await import('./pool')
const { useCriados } = await import('./sonsVideo')
const { useLegendas } = await import('./legendas')
const { useTraducoes } = await import('./legendasIdiomas')
const { useTelas } = await import('./telaTraduzida').then((t) => ({ useTelas: (t as Record<string, unknown>).useTelas as { setState(x: unknown): void } | undefined }))
const { usePublicar } = await import('./publicar')
const { useExporta } = await import('./exportaEstado')
const { insDe } = await import('../core/inserts')
const { noVideo } = await import('./vinhetas')
const { falasDoVideo } = await import('./falasVideo')
const { trechosDoVideo } = await import('./agora')
const { previaAtual } = await import('./previa')
const K = await import('./kits')
const { guardarDesenho } = await import('./motionEstado')
type CamadaTexto = import('../core/motionLivre').CamadaTexto

const TEXTOS = [
  'Olá pessoal hoje eu vou falar de foco.',
  'O primeiro passo é é desligar o celular.',
  'O primeiro passo é desligar o celular.',
  'O segundo passo é escolher uma tarefa só.',
  'Cerca de 85% das pessoas fazem tudo junto.',
  'O terceiro passo é descansar de verdade.',
  'Repita isso todos os dias da semana.',
  'E se inscreva no canal do zivo.',
]
/** Cada palavra dura 0,5 s; entre as falas há 0,4 s. */
function falas(): ItemRoteiro[] {
  let t = 1
  return TEXTOS.map((txt, k) => {
    const start = t
    const words = txt.split(' ').map((p) => ({ t: p, s: t, e: (t += 0.5) - 0.02, cut: false, type: 'word' }))
    const end = t - 0.02
    t += 0.4
    return { type: 'row', uid: k + 1, start, end, cut: false, t: txt, words } as unknown as ItemRoteiro
  })
}
const midia = (id: string, o: Partial<MidiaPool> = {}): MidiaPool => ({ id, nome: id + '.mp4', tamanho: 3, video: true, thumb: null, dur: 8, w: 1920, h: 1080, pasta: null, criado: 0, arquivo: new File(['abc'], id + '.mp4'), ...o })
const ED = () => useEditor.getState()
const fala = (uid: number) => ED().items.find((x) => x.uid === uid) as Fala
const texto = (uid: number) => fala(uid).words!.filter((w) => !w.cut).map((w) => w.t.trim()).join(' ')
const ordem = () => falasDoVideo().map((f) => f.uid)
const PODE = { muda: true, imagem: true }
const pede = (nome: string, x: unknown = {}, pode = PODE) => executar(nome, x, pode)
/** Pede e exige que tenha dado certo. */
async function faz(nome: string, x: unknown = {}) {
  const r = await pede(nome, x)
  expect(r.erro, nome + ': ' + r.texto).toBeUndefined()
  return r
}
async function recusa(nome: string, x: unknown = {}, pode = PODE) {
  const r = await pede(nome, x, pode)
  expect(r.erro, nome + ': ' + r.texto).toBe(true)
  expect(r.fez).toBeUndefined()
  return r.texto
}

/** A prévia: só o que as ferramentas usam dela. */
const previa = { currentTime: 0, paused: true, setRanges: vi.fn(), irPara: vi.fn((t: number) => void (previa.currentTime = t)), play: vi.fn(async () => undefined), pause: vi.fn() }
beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  previaAtual.p = previa as never
  rota.pathname = '/inserts'
  definirIr((r) => void (rota.pathname = r))
  usePool.setState({ carregado: true, pastas: [], midias: [midia('clipe'), midia('foto', { nome: 'foto.png', video: false, dur: undefined, arquivo: new File(['abc'], 'foto.png') })] })
  useEditor.setState({ token: ED().token + 1, items: [], motions: [], pronto: false })
  useEditor.setState({
    pronto: true, cortesOk: true, audioOk: true, insertsOk: false, titulo: 'Foco', vinhetas: [], motions: [], moPeds: [], sons: [], items: falas(),
    fontes: [{ id: 'a', name: 'a.mp4', size: 1, off: 0, dur: 60, ok: true, fps: 30, w: 1920, h: 1080, url: 'blob:a', file: new File(['x'], 'a.mp4') }] as never,
  })
  useCriados.setState({ lista: [{ id: 'som1', tipo: 'trilha', nome: 'Calma', pedido: '', som: { dur: 30 } as never, barras: [] }] })
  useLegendas.setState({ on: false })
  usePublicar.setState({ r: null, antes: null, indo: null, voltou: false, tirado: null, erro: '' })
  useTraducoes.setState({ lista: [], noVideo: null })
})

describe('o que ela pode pedir', () => {
  it('toda ferramenta da lista tem quem a faça', async () => {
    for (const f of FERRAMENTAS) expect((await pede(f.nome, {})).texto, f.nome).not.toMatch(/não conhece a ferramenta/)
  })
  it('uma que o editor não tem, ou com dados errados, volta explicada', async () => {
    expect(await recusa('explodir')).toMatch(/atualizar a página/)
    expect(await recusa('cortar_falas', { fala: 2 })).toMatch(/^Não conheço "fala"/)
  })
  it('sem projeto aberto, só ver_projeto responde', async () => {
    useEditor.setState({ pronto: false, fontes: [] })
    expect((await faz('ver_projeto')).texto).toMatch(/Não há um projeto pronto/)
    expect(await recusa('ler_roteiro')).toMatch(/Não há um projeto pronto/)
    expect(await recusa('cortar_falas', { falas: [2] })).toMatch(/Não há um projeto pronto/)
  })
  it('só para leitura, ela olha e não muda', async () => {
    const so = { muda: false, imagem: false }
    expect((await pede('ler_roteiro', {}, so)).erro).toBeUndefined()
    expect(await recusa('cortar_falas', { falas: [2] }, so)).toMatch(/só para leitura/)
    expect(await recusa('desfazer', {}, so)).toMatch(/só para leitura/)
    expect(await recusa('ver_quadro', { fala: 1 }, so)).toMatch(/não liberou a imagem/)
    expect((await pede('ir_para', { etapa: 'midias' }, so)).erro).toBeUndefined()
    expect(fala(2).cut).toBe(false)
  })
  it('enquanto o vídeo é exportado, nada muda', async () => {
    const era = useExporta.getState()
    useExporta.setState({ prog: { pct: 0.4, txt: '' }, erro: '' } as never)
    expect(await recusa('cortar_falas', { falas: [2] })).toMatch(/exportando/)
    expect((await pede('ler_roteiro')).erro).toBeUndefined()
    useExporta.setState(era, true)
  })
})

describe('olhar', () => {
  it('o roteiro vem com o número, o tempo e o texto de cada fala', async () => {
    const { texto } = await faz('ler_roteiro')
    const linhas = texto.split('\n')
    expect(linhas).toHaveLength(8)
    expect(linhas[0]).toMatch(/^\[1\] 0:00–0:04 Olá pessoal/)
    expect(linhas[7]).toMatch(/^\[8\] /)
  })
  it('com as cortadas: a fala inteira com ✂ e as palavras entre ~tis~', async () => {
    await faz('cortar_falas', { falas: [2] })
    await faz('cortar_palavras', { trechos: [{ fala: 1, palavras: 'hoje eu' }] })
    expect((await faz('ler_roteiro')).texto).not.toMatch(/\[2\]|hoje/)
    const { texto } = await faz('ler_roteiro', { cortadas: true })
    expect(texto).toMatch(/\[2\] ✂ O primeiro passo é é/)
    expect(texto).toMatch(/Olá pessoal ~hoje eu~ vou falar/)
  })
  it('o projeto conta o que já está no vídeo', async () => {
    const { texto } = await faz('ver_projeto')
    expect(texto).toMatch(/^Projeto: Foco/)
    expect(texto).toMatch(/deitado \(16:9\)/)
    expect(texto).toMatch(/Roteiro: 8 falas no vídeo/)
    expect(texto).toMatch(/Motions: nenhum/)
  })
  it('as opções trazem os ids que as outras ferramentas pedem', async () => {
    for (const tema of ['motions', 'templates', 'legendas', 'aberturas', 'encerramentos', 'efeitos', 'sons', 'idiomas']) expect((await faz('ver_opcoes', { tema })).texto.length, tema).toBeGreaterThan(40)
    expect((await faz('ver_opcoes', { tema: 'sons' })).texto).toMatch(/- som1: Calma/)
  })
  it('a imagem da gravação vai em base64', async () => {
    expect((await faz('ver_quadro', { fala: 3 })).imagem).toBe(btoa('\x01\x02\x03'))
    expect((await faz('ver_quadro', { segundos: 5 })).imagem).toBeTruthy()
    expect(await recusa('ver_quadro')).toMatch(/Diga a fala/)
    expect(await recusa('ver_quadro', { segundos: 900 })).toMatch(/tem /)
  })
})

describe('cortar', () => {
  it('corta falas num passo só, e o desfazer as traz de volta', async () => {
    const r = await faz('cortar_falas', { falas: [2, 7, 2] })
    expect(r.fez).toBe('cortou 2 falas')
    expect(r.ver?.uid).toBeGreaterThan(0)
    expect(ordem()).toEqual([1, 3, 4, 5, 6, 8])
    expect((await faz('desfazer')).fez).toBe('desfez 1 mudança')
    expect(ordem()).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    await faz('desfazer', { refazer: true })
    expect(ordem()).toEqual([1, 3, 4, 5, 6, 8])
  })
  it('faz o que dá e diz o que ficou de fora', async () => {
    const r = await faz('cortar_falas', { falas: [2, 99] })
    expect(r.texto).toMatch(/Cortadas: 2\./)
    expect(r.texto).toMatch(/Não entrou:\n- Não existe a fala 99/)
    expect(await recusa('cortar_falas', { falas: [2] })).toMatch(/já está cortada/)
    expect((await faz('cortar_falas', { falas: [2], devolver: true })).fez).toBe('devolveu 1 fala')
    expect(fala(2).cut).toBe(false)
  })
  it('não deixa o vídeo sem nada', async () => {
    expect(await recusa('cortar_falas', { falas: [1, 2, 3, 4, 5, 6, 7, 8] })).toMatch(/Não sobraria nada/)
    expect(ordem()).toHaveLength(8)
  })
  it('cada pedido é um passo do desfazer, mesmo um logo depois do outro', async () => {
    await faz('cortar_falas', { falas: [2] })
    await faz('cortar_falas', { falas: [7] })
    await faz('desfazer')
    expect(ordem()).toEqual([1, 3, 4, 5, 6, 7, 8])
  })
  it('corta palavras sem ligar para acento, maiúscula e pontuação', async () => {
    const r = await faz('cortar_palavras', { trechos: [{ fala: 1, palavras: 'OLA Pessoal' }, { fala: 2, palavras: 'é', vez: 2 }] })
    expect(r.fez).toBe('cortou 3 palavras')
    expect(texto(1)).toBe('hoje eu vou falar de foco.')
    expect(texto(2)).toBe('O primeiro passo é desligar o celular.')
    expect(fala(2).words!.findIndex((w) => w.cut)).toBe(4)
    await faz('cortar_palavras', { trechos: [{ fala: 1, palavras: 'olá pessoal' }], devolver: true })
    expect(texto(1)).toBe(TEXTOS[0])
  })
  it('palavras que não estão na fala voltam explicadas', async () => {
    expect(await recusa('cortar_palavras', { trechos: [{ fala: 1, palavras: 'bom dia' }] })).toMatch(/Na fala 1 não achei “bom dia”/)
    expect(await recusa('cortar_palavras', { trechos: [{ fala: 2, palavras: 'é', vez: 3 }] })).toMatch(/pela 3ª vez/)
    await faz('cortar_falas', { falas: [2] })
    expect(await recusa('cortar_palavras', { trechos: [{ fala: 2, palavras: 'é' }] })).toMatch(/está cortada inteira/)
  })
  it('corrige o que a transcrição escreveu', async () => {
    const r = await faz('corrigir_texto', { correcoes: [{ fala: 8, de: 'zivo', para: 'Zivo' }, { fala: 1, de: 'xadrez', para: 'damas' }] })
    expect(r.fez).toBe('corrigiu 1 trecho do texto')
    expect(r.texto).toMatch(/Na fala 1 não achei “xadrez”/)
    expect(texto(8)).toMatch(/Zivo/)
    expect(await recusa('corrigir_texto', { correcoes: [{ fala: 8, de: 'canal', para: ' ' }] })).toMatch(/use cortar_palavras/)
  })
})

describe('o vídeo base', () => {
  it('muda a ordem e volta', async () => {
    await faz('mover_fala', { fala: 5, antes_de: 1 })
    expect(ordem()).toEqual([5, 1, 2, 3, 4, 6, 7, 8])
    await faz('mover_fala', { fala: 1 })
    expect(ordem()).toEqual([5, 2, 3, 4, 6, 7, 8, 1])
    await faz('mover_fala', { fala: 5, voltar: true })
    expect(ordem().indexOf(5)).toBe(ordem().indexOf(4) + 1)
    expect(await recusa('mover_fala', { fala: 5, antes_de: 5 })).toMatch(/outra fala/)
  })
  it('muda a velocidade de algumas ou de todas', async () => {
    const antes = trechosDoVideo().edDur
    expect((await faz('mudar_velocidade', { falas: [2, 3], velocidade: 2 })).fez).toBe('pôs a velocidade em 2,0\u00a0x em 2 falas')
    expect(fala(2).vel).toBe(2)
    expect(trechosDoVideo().edDur).toBeLessThan(antes)
    expect((await faz('mudar_velocidade', { velocidade: 1 })).fez).toMatch(/no vídeo todo/)
    expect(trechosDoVideo().edDur).toBeCloseTo(antes, 3)
  })
  it('põe e tira efeitos', async () => {
    const { EFEITOS_VIDEO, usaPonto } = await import('../core/efeitosVideo')
    const e = EFEITOS_VIDEO.find((x) => !usaPonto(x.id))!
    await faz('mudar_efeitos', { falas: [3], efeito: e.id, forca: 40 })
    expect(fala(3).fx).toEqual([{ id: e.id, f: 0.4 }])
    await faz('mudar_efeitos', { falas: [3], tirar: true })
    expect(fala(3).fx ?? []).toEqual([])
    expect(await recusa('mudar_efeitos', { efeito: 'explosao' })).toMatch(/Não existe o efeito/)
    expect(await recusa('mudar_efeitos', {})).toMatch(/Diga o efeito/)
  })
  it('da Decupagem, leva a pessoa até a etapa em que a mudança aparece', async () => {
    rota.pathname = '/cortes'
    useEditor.setState({ cortesOk: false })
    await faz('mudar_velocidade', { velocidade: 1.5 })
    expect(rota.pathname).toBe('/inserts')
    expect(ED().cortesOk).toBe(true)
    // (cortar também existe na Decupagem: ela fica onde está)
    rota.pathname = '/cortes'
    await faz('cortar_falas', { falas: [7] })
    expect(rota.pathname).toBe('/cortes')
  })
})

describe('motions', () => {
  it('cria na fala certa e recusa o que não cabe', async () => {
    const r = await faz('criar_motions', {
      motions: [
        { fala: 5, tipo: 'nb', trecho: '85% das pessoas', textos: { numero: '85%', legenda: 'fazem tudo junto' } },
        { fala: 5, tipo: 'hl', textos: { texto: 'De novo' } },
        { fala: 7, tipo: 'foguete', textos: { texto: 'x' } },
        { fala: 4, tipo: 'hl', textos: { banana: 'x' } },
      ],
    })
    expect(r.fez).toBe('criou 1 motion')
    expect(ED().motions).toHaveLength(1)
    expect(ED().motions[0]).toMatchObject({ tpl: 'nb', campos: { numero: '85%', legenda: 'fazem tudo junto' } })
    expect(r.ver?.motion).toBe(ED().motions[0].id)
    expect(r.texto).toMatch(/A fala 5 aparece duas vezes/)
    expect(r.texto).toMatch(/Não existe o tipo de motion "foguete"/)
    expect(r.texto).toMatch(/O tipo hl .* e não banana/)
    expect(await recusa('criar_motions', { motions: [{ fala: 5, tipo: 'hl', textos: { texto: 'x' } }] })).toMatch(/já tem o motion/)
  })
  it('muda os textos, o tipo, o tempo e o template; e tira', async () => {
    await faz('criar_motions', { motions: [{ fala: 4, tipo: 'hl', textos: { texto: 'Uma tarefa só' } }] })
    const { id } = ED().motions[0]
    const m = () => ED().motions[0]
    const outro = ORDEM_KITS.find((k) => k !== m().kit)!
    await faz('mudar_motion', { id, textos: { texto: 'Uma só' }, segundos: 2, template: outro })
    expect(m()).toMatchObject({ campos: { texto: 'Uma só' }, dur: 2, kit: outro })
    await faz('mudar_motion', { id, tipo: 'nb', textos: { numero: '1' } })
    expect(m()).toMatchObject({ tpl: 'nb', campos: { numero: '1' } })
    expect(await recusa('mudar_motion', { id })).toMatch(/Diga o que muda/)
    expect(await recusa('mudar_motion', { id: 'x', segundos: 2 })).toMatch(/Não existe o motion/)
    expect((await faz('tirar_motions', { ids: [id, 'x'] })).texto).toMatch(/Não existe o motion "x"/)
    expect(ED().motions).toEqual([])
  })
  describe('o que a pessoa fez do zero', () => {
    const t = (id: string, campo: string, s: string, px: number): CamadaTexto => ({
      id, tipo: 'texto', campo, s, x: 200, y: 900 - px, w: 600, h: px, quando: 0, fonte: 'inter', peso: 700, px, cor: '#ffffff', realce: '#ffd23f', efeito: '#0a0a0c',
      caixa: false, esp: 0, lh: 1.1, alinha: 'esq', estilo: 'liso', enf: 'cor', ent: 'sobe',
    })
    const guardar = (nome: string, ...camadas: CamadaTexto[]) => guardarDesenho({ pe: false, camadas, saida: 'some', som: 'suave', dur: 4 }, nome)!
    const m = () => ED().motions[0]
    beforeEach(() => K.useKits.setState({ meus: [], ajustes: {}, atual: ORDEM_KITS[0] }))
    it('só existe com o template dele em uso, e as opções dizem os textos que ele tem', async () => {
      expect((await faz('ver_opcoes', { tema: 'motions' })).texto).not.toContain('- lv = ')
      expect(await recusa('criar_motions', { motions: [{ fala: 4, tipo: 'lv', textos: { t1: 'x' } }] })).toMatch(/Não existe o tipo de motion "lv"/)
      const kit = guardar('Quadro', t('a', 't1', 'Dica do dia', 40), t('b', 't2', 'Escreva aqui', 110))
      K.escolherKit(kit)
      expect((await faz('ver_opcoes', { tema: 'motions' })).texto).toMatch(/- lv = "Quadro".*\(t1, t2\)/)
      expect(await recusa('criar_motions', { motions: [{ fala: 4, tipo: 'lv', textos: { titulo: 'x' } }] })).toMatch(/usa t1, t2, e não titulo/)
      await faz('criar_motions', { motions: [{ fala: 4, tipo: 'lv', textos: { t2: 'Uma tarefa só' } }] })
      expect(m()).toMatchObject({ tpl: 'lv', kit, campos: { t1: 'Dica do dia', t2: 'Uma tarefa só' } })
      expect(m().livre).toBe(K.resolverKit(kit).livre)
    })
    it('num template pronto, vira o tipo que combina com o texto; noutro feito do zero, usa os textos do novo', async () => {
      const [um, dois] = [guardar('Um', t('a', 't1', 'Dica do dia', 40), t('b', 't2', 'Escreva aqui', 110)), guardar('Dois', t('x', 't1', 'Grande', 120), t('y', 't2', 'Médio', 60), t('z', 't3', 'Menor', 30))]
      await faz('criar_motions', { template: um, motions: [{ fala: 4, tipo: 'lv', textos: { t2: 'Uma tarefa só' } }] })
      const { id } = m()
      await faz('mudar_motion', { id, template: dois, textos: { t3: 'Fim' } })
      expect(m()).toMatchObject({ tpl: 'lv', kit: dois, campos: { t1: 'Uma tarefa só', t3: 'Fim' } })
      expect(await recusa('mudar_motion', { id, template: ORDEM_KITS[2], textos: { t1: 'x' } })).toMatch(/diga também o tipo/)
      await faz('mudar_motion', { id, template: ORDEM_KITS[2] })
      expect(m()).toMatchObject({ kit: ORDEM_KITS[2], livre: undefined })
      expect(m().tpl).not.toBe('lv')
      expect(Object.values(m().campos)).toContain('Uma tarefa só')
      // (e de volta, com o tipo pedido)
      await faz('mudar_motion', { id, tipo: 'lv', template: um })
      expect(m()).toMatchObject({ tpl: 'lv', kit: um, campos: { t2: 'Uma tarefa só' } })
      await faz('mudar_motion', { id, tipo: 'nb', template: ORDEM_KITS[2], textos: { numero: '1' } })
      expect(m()).toMatchObject({ tpl: 'nb', kit: ORDEM_KITS[2], campos: { numero: '1' }, livre: undefined })
    })
  })
  it('as cores pedidas valem para os que existem e para os próximos', async () => {
    const kit = ORDEM_KITS[3]
    await faz('usar_template', { template: kit, cores: ['#F00', '00ff00'] })
    await faz('criar_motions', { motions: [{ fala: 4, tipo: 'hl', textos: { texto: 'Uma tarefa só' } }] })
    expect(ED().motions[0]).toMatchObject({ kit, tx: { marca: ['#ff0000', '#00ff00', expect.stringMatching(/^#/)] } })
    await faz('criar_motions', { motions: [{ fala: 6, tipo: 'hl', textos: { texto: 'Descanse' } }] })
    expect(ED().motions.map((m) => m.tx?.marca?.[0])).toEqual(['#ff0000', '#ff0000'])
    await faz('usar_template', { template: kit, cores: [] })
    expect(ED().motions.map((m) => m.tx?.marca)).toEqual([undefined, undefined])
    expect(await recusa('usar_template', { template: 'nenhum' })).toMatch(/Não existe o template/)
    expect(await recusa('usar_template', { template: kit, cores: ['vermelho', '#fff'] })).toMatch(/hexadecimal/)
  })
})

describe('legendas, abertura, mídias e trilha', () => {
  it('escolher um estilo de legenda também a liga', async () => {
    const { ESTILOS_LEG } = await import('./legendas')
    await faz('mudar_legendas', { estilo: ESTILOS_LEG[2].id, cor: '#fff', lugar: 'alto', linhas: 1 })
    expect(useLegendas.getState()).toMatchObject({ on: true, estilo: ESTILOS_LEG[2].id, cor: '#ffffff', y: 14, x: 50, linhas: 1 })
    expect((await faz('mudar_legendas', { ligadas: false })).fez).toBe('desligou as legendas')
    expect(await recusa('mudar_legendas', {})).toMatch(/Diga o que muda/)
    expect(await recusa('mudar_legendas', { estilo: 'x' })).toMatch(/Não existe o estilo/)
    expect(await recusa('mudar_legendas', { linhas: 3 })).toMatch(/1 ou 2/)
  })
  it('a abertura entra com o título, muda e sai', async () => {
    expect(await recusa('mudar_abertura', { modelo: 'neon' })).toMatch(/titulo/)
    expect(noVideo('abre')).toBeNull()
    const antes = trechosDoVideo().edDur
    await faz('mudar_abertura', { modelo: 'neon', titulo: 'Foco', segundos: 5, cores: ['#112233', '#445566'] })
    expect(noVideo('abre')).toMatchObject({ dur: 5, modelo: { id: 'neon', titulo: 'Foco', c1: '#112233', c2: '#445566' } })
    expect(trechosDoVideo().edDur).toBeGreaterThan(antes + 3)
    await faz('mudar_abertura', { texto: 'em 3 passos' })
    expect(noVideo('abre')).toMatchObject({ dur: 5, modelo: { titulo: 'Foco', sub: 'em 3 passos' } })
    expect((await faz('mudar_abertura', { tirar: true })).fez).toBe('tirou a abertura')
    expect(await recusa('mudar_abertura', { tirar: true })).toMatch(/não tem abertura/)
    expect((await faz('mudar_abertura', { lado: 'encerramento' })).fez).toBe('pôs o encerramento')
    expect(await recusa('mudar_abertura', { modelo: 'inscreva', titulo: 'x' })).toMatch(/Não existe o modelo/)
  })
  it('as mídias entram sobre a fala, sem o som delas, e nunca no começo do vídeo', async () => {
    const r = await faz('inserir_midias', { midias: [{ midia: 'foto', fala: 5 }, { midia: 'clipe', fala: 1 }, { midia: 'nada', fala: 4 }] })
    expect(r.fez).toBe('pôs 1 mídia no vídeo')
    expect(r.texto).toMatch(/clipe\.mp4: no começo do vídeo precisa aparecer quem fala/)
    expect(r.texto).toMatch(/Não existe a mídia "nada"/)
    const { texto } = await faz('ver_midias')
    const [, uid, camada] = texto.match(/- fala (\d+), camada (\d) · .* · foto\.png/)!
    expect(insDe(fala(+uid), +camada - 1)?.name).toBe('foto.png')
    expect((await faz('tirar_midias', { midias: [{ fala: +uid, camada: +camada }] })).fez).toBe('tirou 1 mídia do vídeo')
    expect((await faz('ver_midias')).texto).toMatch(/No vídeo: nenhuma/)
    expect(await recusa('tirar_midias', { midias: [{ fala: 5, camada: 1 }] })).toMatch(/não tem mídia/)
  })
  it('usa a música do projeto, muda o volume e tira', async () => {
    expect(await recusa('mudar_trilha', { volume: -20 })).toMatch(/não tem trilha/)
    expect((await faz('mudar_trilha', { som: 'som1', volume: -24 })).fez).toBe('pôs a música “Calma”')
    expect(ED().sons[0]).toMatchObject({ tipo: 'trilha', som: 'som1', vol: -24 })
    expect((await faz('mudar_trilha', { sobe_nas_pausas: false })).fez).toBe('mudou a trilha')
    expect(ED().sons[0]).toMatchObject({ vol: -24, sobe: false })
    await faz('mudar_trilha', { tirar: true })
    expect(ED().sons).toEqual([])
    expect(await recusa('mudar_trilha', { som: 'x' })).toMatch(/Não existe a música/)
  })
})

describe('textos', () => {
  it('guarda títulos e capítulos, e o que já havia fica', async () => {
    const r = await faz('guardar_textos', { titulos: ['Como ter foco', ' '], capitulos: [{ fala: 1, titulo: 'Início' }, { fala: 4, titulo: 'Uma tarefa' }], hashtags: ['foco no dia'] })
    expect(r.fez).toBe('escreveu 1 título, 2 capítulos e hashtags')
    expect(r.texto).toMatch(/o YouTube pede pelo menos 3/)
    await faz('guardar_textos', { descricao: 'Um vídeo sobre foco.' })
    expect(usePublicar.getState().r).toMatchObject({ titulos: ['Como ter foco'], descricao: 'Um vídeo sobre foco.' })
    expect(usePublicar.getState().r!.capitulos).toHaveLength(2)
    await faz('guardar_textos', { posts: [{ rede: 'tiktok', texto: 'Foco!' }] })
    expect(usePublicar.getState().r!.posts).toEqual({ tiktok: 'Foco!' })
    expect(await recusa('guardar_textos', {})).toMatch(/Mande o que você escreveu/)
  })
  it('traduz com os números de ler_para_traduzir, e só enquanto o roteiro é o mesmo', async () => {
    useTelas?.setState({ mapas: {} })
    const { texto } = await faz('ler_para_traduzir', { idioma: 'en' })
    const codigo = texto.match(/Código: (\S+)/)![1]
    const ns = [...texto.matchAll(/^(\d+): /gm)].map((m) => +m[1])
    expect(ns.length).toBeGreaterThan(3)
    const r = await faz('guardar_traducao', { idioma: 'inglês', codigo, legendas: ns.map((n) => ({ n, t: 'Line ' + n })), mostrar: true })
    expect(r.texto).toMatch(/Está tudo em inglês/)
    expect(useTraducoes.getState().noVideo).toBe('en')
    expect(useLegendas.getState().on).toBe(true)
    expect((await faz('ler_para_traduzir', { idioma: 'en' })).texto).toMatch(/Já está tudo em inglês/)
    await faz('cortar_falas', { falas: [7] })
    expect(await recusa('guardar_traducao', { idioma: 'en', codigo, legendas: [{ n: 1, t: 'x' }] })).toMatch(/Leia de novo/)
    expect(await recusa('ler_para_traduzir', { idioma: 'klingon' })).toMatch(/Não conheço o idioma/)
  })
})

describe('andar pelo editor', () => {
  it('leva à etapa, com as de antes liberadas', async () => {
    useEditor.setState({ cortesOk: false, insertsOk: false })
    await faz('ir_para', { etapa: 'finalizacao' })
    expect(rota.pathname).toBe('/exportacao')
    expect(ED()).toMatchObject({ cortesOk: true, insertsOk: true })
    expect(await recusa('ir_para', {})).toMatch(/Diga a etapa/)
  })
  it('sem nada para desfazer, diz', async () => {
    expect(await recusa('desfazer')).toMatch(/Não há o que desfazer/)
  })
})
