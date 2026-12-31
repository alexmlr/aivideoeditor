// O estúdio (criar um motion do zero): o desfazer, o rascunho que espera pela pessoa, o relógio, copiar e colar, os limites e para onde o desenho vai.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CamadaForma, CamadaLivre, CamadaTexto, DesenhoLivre } from '../core/motionLivre'

vi.mock('../lib/supabase', () => ({
  SUPABASE_URL: 'https://exemplo.supabase.co',
  SUPABASE_CHAVE_PUBLICA: 'chave-publica',
  supabase: { auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } },
}))
vi.mock('./motionDesenho', async (original) => ({ ...(await original<typeof import('./motionDesenho')>()), moTEstatico: () => 0.5, moBBox: () => ({ x0: 0, y0: 0, x1: 100, y1: 100 }), carregarKit: async () => undefined }))
vi.mock('./motionSom', async (original) => ({ ...(await original<typeof import('./motionSom')>()), moSomTocar: () => undefined, moSomParar: () => undefined }))
// (cada letra tem a metade da altura dela, sem quebrar linha)
vi.mock('./motionLivre', async (original) => ({
  ...(await original<typeof import('./motionLivre')>()),
  medirTexto: (c: CamadaTexto) => ({ w: Math.max(...c.s.split('\n').map((l) => l.length)) * c.px * 0.5, h: c.s.split('\n').length * c.px * c.lh }),
  pecaDo: () => ({ entram: new Map(), parado: () => undefined }),
}))
vi.mock('./fontesMo', async (original) => ({ ...(await original<typeof import('./fontesMo')>()), carregarFonte: async () => undefined }))
const disco = new Map<string, string>()
vi.stubGlobal('localStorage', { getItem: (k: string) => disco.get(k) ?? null, setItem: (k: string, v: string) => disco.set(k, v), removeItem: (k: string) => disco.delete(k) })
vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
vi.stubGlobal('window', globalThis)
const { useEditor } = await import('./store')
const { KIT_PADRAO } = await import('../core/kits')
const K = await import('./kits')
const S = await import('./estudioEstado')
const M = await import('./motionEstado')
const { previaAtual } = await import('./previa')
// (a capa do template é desenhada num canvas)
vi.stubGlobal('document', {
  createElement: () => ({
    getContext: () =>
      new Proxy(
        {},
        {
          get: (_, k) => {
            if (k === 'createLinearGradient') return () => ({ addColorStop() {} })
            if (k === 'measureText') return (s: string) => ({ width: s.length * 50, actualBoundingBoxAscent: 70, actualBoundingBoxDescent: 0, actualBoundingBoxLeft: 0, actualBoundingBoxRight: s.length * 50 })
            return () => undefined
          },
          set: () => true,
        },
      ),
    toDataURL: () => 'data:image/jpeg;base64,AAAA',
  }),
})

const texto = (id: string, campo: string, s: string, px = 80): CamadaTexto => ({
  id, tipo: 'texto', campo, s, x: 200, y: 400, w: s.length * px * 0.5, h: px * 1.1, quando: 0, fonte: 'inter', peso: 700, px, cor: '#ffffff', realce: '#ffd23f', efeito: '#0a0a0c',
  caixa: false, esp: 0, lh: 1.1, alinha: 'esq', estilo: 'liso', enf: 'cor', ent: 'sobe',
})
const forma = (id: string, o: Partial<CamadaForma> = {}): CamadaForma => ({ id, tipo: 'forma', qual: 'ret', x: 100, y: 100, w: 300, h: 200, quando: 0, cor: '#7c5cff', ent: 'mola', ...o })
const desenho = (...camadas: CamadaLivre[]): DesenhoLivre => ({ pe: false, camadas, saida: 'some', som: 'suave', dur: 5 })
const E = () => S.useEstudio.getState()
const xs = () => E().d!.camadas.map((c) => c.x)
const passa = (ms: number) => vi.advanceTimersByTime(ms)

beforeEach(() => {
  S.fecharEstudio(true)
  disco.clear()
  previaAtual.p = { currentTime: 2, paused: true, pause() {}, irPara() {}, tocar() {} } as unknown as typeof previaAtual.p
  K.useKits.setState({ atual: KIT_PADRAO, meus: [], ajustes: {} })
  useEditor.setState({ vinhetas: [], motions: [], moPeds: [], items: [{ type: 'row', uid: 1, start: 0, end: 20, cut: false, t: 'oi', words: [{ t: 'oi', s: 0, e: 20 }] }], fontes: [{ name: 'a.mp4', size: 1, off: 0, dur: 60, ok: true, fps: 30, w: 1920, h: 1080 }] } as never)
  S.comecar(desenho(forma('a'), forma('b', { x: 900 }), texto('t', 't1', 'Oi')))
  passa(1000)
})

describe('desfazer', () => {
  it('uma régua arrastada, um texto sendo escrito e as setas são um passo só; com uma pausa, são dois', () => {
    S.escolher(['a'])
    for (let i = 0; i < 10; i++) {
      S.moverEscolhidas(1, 0)
      passa(100)
    }
    expect([xs()[0], E().antes.length]).toEqual([110, 1])
    passa(800)
    S.moverEscolhidas(5, 0)
    expect(E().antes).toHaveLength(2)
    S.desfazer()
    expect(xs()[0]).toBe(110)
    S.desfazer()
    expect(xs()[0]).toBe(100)
    S.desfazer()
    S.refazer()
    S.refazer()
    S.refazer()
    expect(xs()[0]).toBe(115)
  })
  it('outra camada ou outro controle é outro passo, e uma mudança nova apaga o refazer', () => {
    S.escolher(['a'])
    S.mudarTodas({ opaco: 0.5 }, 'opaco')
    S.escolher(['b'])
    S.mudarTodas({ opaco: 0.4 }, 'opaco')
    expect(E().antes).toHaveLength(2)
    S.desfazer()
    expect(E().depois).toHaveLength(1)
    S.mudarFormas({ cor: '#ff0000' })
    expect(E().depois).toEqual([])
    expect(E().d!.camadas[1]).toMatchObject({ cor: '#ff0000' })
    expect(E().d!.camadas[1]).not.toHaveProperty('opaco')
  })
  it('um arrasto inteiro é um passo, a partir de como estava; o que não muda nada não conta', () => {
    const base = E().d!
    for (const dx of [5, 20, 60]) S.arrastar({ ...base, camadas: base.camadas.map((c) => ({ ...c, x: c.x + dx })) }, base, 'g1')
    expect([xs(), E().antes]).toEqual([[160, 960, 260], [base]])
    S.mudar((d) => d)
    S.escolher([])
    S.ordenarEscolhidas('frente')
    expect(E().antes).toHaveLength(1)
  })
  it('guarda até 60 passos', () => {
    S.escolher(['a'])
    for (let i = 0; i < 70; i++) {
      S.moverEscolhidas(1, 0)
      passa(800)
    }
    expect(E().antes).toHaveLength(60)
  })
  it('tirar um campo o tira mesmo: não fica um vazio no desenho', () => {
    S.escolher(['a'])
    S.mudarTodas({ sombra: true })
    expect(E().d!.camadas[0]).toHaveProperty('sombra', true)
    S.mudarTodas({ sombra: undefined })
    expect(E().d!.camadas[0]).toEqual(forma('a'))
  })
})

describe('pôr, copiar e apagar', () => {
  it('o texto novo tem a cara do último, cai no meio do quadro e já fica pronto para escrever', () => {
    S.porTexto()
    const n = E().d!.camadas.at(-1) as CamadaTexto
    expect(n).toMatchObject({ campo: 't2', fonte: 'inter', peso: 700, cor: '#ffffff', alinha: 'centro' })
    expect(n.x + n.w / 2).toBeCloseTo(960, 0)
    expect([E().sel, E().escrever]).toEqual([[n.id], 1])
    // outro no mesmo lugar vai um pouco para o lado
    S.porTexto()
    expect((E().d!.camadas.at(-1) as CamadaTexto).x).toBeGreaterThan(n.x)
  })
  it('cada peça nova entra um pouco depois da última, sem passar do começo do vídeo', () => {
    S.porForma('elipse')
    S.porForma('estrela')
    expect(E().d!.camadas.slice(-2).map((c) => c.quando)).toEqual([0.15, 0.3])
    for (let i = 0; i < 12; i++) S.porForma('ret')
    expect(E().d!.camadas.at(-1)!.quando).toBe(1.5)
  })
  it('colar várias vezes não empilha; a de outro desenho também cola', () => {
    S.escolher(['a', 't'])
    S.copiarEscolhidas()
    S.colar()
    S.colar()
    expect(E().d!.camadas.filter((c) => c.tipo === 'forma').map((c) => c.x)).toEqual([100, 900, 132, 164])
    expect(E().d!.camadas.filter((c): c is CamadaTexto => c.tipo === 'texto').map((c) => c.campo)).toEqual(['t1', 't2', 't3'])
    S.comecar(desenho(forma('z')))
    S.colar()
    expect(E().d!.camadas).toHaveLength(3)
  })
  it('no limite, diz o que falta e não põe', () => {
    for (let i = 0; i < 9; i++) S.porTexto()
    expect(E().d!.camadas.filter((c) => c.tipo === 'texto')).toHaveLength(8)
    expect(E().aviso).toEqual({ txt: 'Um motion tem até 8 textos.', erro: true })
  })
  it('apagar tira da escolha; desfeito, a camada volta', () => {
    S.escolher(['a', 'b'])
    S.apagarEscolhidas()
    expect([E().sel, E().d!.camadas.map((c) => c.id)]).toEqual([[], ['t']])
    S.desfazer()
    expect(E().d!.camadas).toHaveLength(3)
  })
  it('um texto volta a ter o tamanho que pede quando muda de letra ou de frase', () => {
    S.escolher(['t'])
    S.mudarTextos({ s: 'Uma frase maior' }, 's')
    expect(E().d!.camadas[2]).toMatchObject({ s: 'Uma frase maior', w: 600, x: 200 })
    S.mudarTextos({ px: 40 }, 'px')
    expect(E().d!.camadas[2]).toMatchObject({ w: 300, h: 44 })
  })
})

describe('o rascunho', () => {
  it('sair sem usar deixa o desenho esperando por ela; jogar fora o apaga', () => {
    expect(S.rascunhoEstudio()).toBeNull()
    S.escolher(['a'])
    S.moverEscolhidas(7, 0)
    S.nomear('Minha abertura do quadro da semana inteira')
    const { d } = E()
    S.fecharEstudio()
    expect(S.rascunhoEstudio()).toEqual({ d, nome: 'Minha abertura do quadro da ', kit: null })
    S.comecar(d!, { mudou: true })
    S.fecharEstudio(true)
    expect(S.rascunhoEstudio()).toBeNull()
  })
  it('é guardado sozinho pouco depois de cada mudança; abrir e fechar sem mudar não guarda nada', () => {
    S.fecharEstudio()
    expect(disco.size).toBe(0)
    S.comecar(desenho(forma('a')))
    S.escolher(['a'])
    S.moverEscolhidas(7, 0)
    expect(disco.size).toBe(0)
    passa(700)
    expect(S.rascunhoEstudio()!.d.camadas[0].x).toBe(107)
  })
  it('um rascunho estragado, ou de um template que ela excluiu, não quebra nada', () => {
    disco.set('edv-estudio', '{"d":{"camadas":[{"tipo":"forma"')
    expect(S.rascunhoEstudio()).toBeNull()
    disco.set('edv-estudio', JSON.stringify({ d: desenho(forma('a')), nome: 3, kit: 'meu:sumiu' }))
    expect(S.rascunhoEstudio()).toMatchObject({ nome: '', kit: null })
  })
})

describe('o relógio', () => {
  it('toca do começo ao fim e volta a ficar parado', () => {
    S.tocarEstudio()
    expect(E().tocando).toBe(true)
    passa(1000)
    expect(S.instanteAgora()).toBeCloseTo(1, 2)
    S.pausarEstudio()
    passa(500)
    expect(S.instanteAgora()).toBeCloseTo(1, 2)
    // de onde parou
    S.tocarEstudio()
    passa(3900)
    expect(S.instanteAgora()).toBeCloseTo(4.9, 2)
    passa(200)
    S.instanteAgora()
    expect([S.instanteAgora(), E().tocando]).toEqual([null, false])
  })
  it('a agulha fica dentro do motion, e mudar uma coisa volta a mostrar tudo na tela', () => {
    S.irParaInstante(99)
    expect(S.relogio.t).toBeCloseTo(4.999, 3)
    S.irParaInstante(-3)
    expect(S.relogio.t).toBe(0)
    S.irParaInstante(2)
    S.escolher(['a'])
    // (mudando a hora ou a duração, ela fica onde está: é no tempo que a pessoa mexe)
    S.adiarEscolhidas(0.5)
    expect(S.relogio.t).toBe(2)
    S.moverEscolhidas(1, 0)
    expect(S.relogio.t).toBeNull()
  })
  it('mostra só a entrada da camada escolhida', () => {
    S.escolher(['b'])
    S.adiarEscolhidas(1)
    S.mostrarEntrada()
    expect(S.relogio.so).toBe('b')
    expect(S.relogio.t).toBeCloseTo(0.88, 2)
    passa(500)
    expect(S.instanteAgora()).toBeNull()
  })
})

describe('para onde ele vai', () => {
  it('para o vídeo, onde a agulha está, e o rascunho não fica para trás', () => {
    S.escolher(['a'])
    S.moverEscolhidas(7, 0)
    passa(700)
    S.usarNoVideo()
    expect(E().aberto).toBe(false)
    expect(S.rascunhoEstudio()).toBeNull()
    expect(useEditor.getState().motions).toMatchObject([{ tpl: 'lv', campos: { t1: 'Oi' } }])
  })
  it('para "Meus templates", e a segunda vez atualiza o mesmo', () => {
    S.nomear('Quadro')
    expect(S.guardarComoTemplate()).toBe(true)
    const { kit } = E()
    expect(K.useKits.getState().meus.map((k) => k.n)).toEqual(['Quadro'])
    expect(S.guardadoComoEsta(E())).toBe(true)
    S.escolher(['a'])
    S.mudarFormas({ cor: '#ff0000' })
    expect(S.guardadoComoEsta(E())).toBe(false)
    S.guardarComoTemplate()
    expect(E().kit).toBe(kit)
    expect(K.useKits.getState().meus).toHaveLength(1)
    expect(K.resolverKit(kit!).livre!.camadas[0]).toMatchObject({ cor: '#ff0000' })
    S.guardarComoTemplate(true)
    expect(K.useKits.getState().meus.map((k) => k.n)).toEqual(['Quadro 2', 'Quadro'])
  })
  it('aberto a partir de um motion, volta para ele com o que mudou', async () => {
    const id = M.porDesenho(desenho(forma('a'), texto('t', 't1', 'Oi')))
    M.mudarMotion(id, { campos: { t1: 'Outra frase' } })
    await S.abrirEstudio({ k: 'motion', id })
    expect((E().d!.camadas[1] as CamadaTexto).s).toBe('Outra frase')
    S.escolher(['a'])
    S.mudarFormas({ cor: '#ff0000' })
    S.usarNoVideo()
    const ms = useEditor.getState().motions
    expect(ms).toHaveLength(1)
    expect(ms[0]).toMatchObject({ id, campos: { t1: 'Outra frase' }, livre: { camadas: [{ cor: '#ff0000' }, { s: 'Outra frase' }] } })
  })
})
