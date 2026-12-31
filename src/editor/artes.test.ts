// As aberturas feitas da arte da pessoa: ficam guardadas no navegador, e a que está num vídeo tem a sua própria cópia.
import { terceiraCor } from '../core/kits'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ArteAbertura, LogoArte } from '../core/arteAbertura'
import type { ItemRoteiro } from '../core/tipos'

const guardado = vi.hoisted(() => ({ m: new Map<string, string>(), cheio: false }))
vi.stubGlobal('localStorage', {
  getItem: (k: string) => guardado.m.get(k) ?? null,
  setItem: (k: string, v: string) => {
    if (guardado.cheio) throw new Error('QuotaExceededError')
    guardado.m.set(k, v)
  },
  removeItem: (k: string) => guardado.m.delete(k),
})
vi.mock('../lib/supabase', () => ({
  SUPABASE_URL: 'https://exemplo.supabase.co',
  SUPABASE_CHAVE_PUBLICA: 'chave-publica',
  supabase: { auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } },
}))
const { arteGuardada } = await import('../core/arteAbertura')
const { ARTES_EXEMPLO } = await import('../core/artesExemplo')
const { contraste } = await import('../core/kits')
const { useEditor } = await import('./store')
const { IDS_FONTES } = await import('./fontesMo')
const { modeloDe } = await import('./vinhetaDesenho')
const A = await import('./artes')
const CV = await import('./coresVinheta')
const F = await import('./modelosFiltro')
const V = await import('./vinhetas')

const fala = (uid: number, start: number, end: number) => ({ type: 'row', uid, start, end, cut: false, t: 'oi', words: [{ t: 'oi', s: start, e: end, type: 'word' }] }) as unknown as ItemRoteiro
const arte = (id: string, o: Partial<ArteAbertura> = {}): ArteAbertura => ({ ...ARTES_EXEMPLO[0], id: 'arte-' + id, arranjo: 'moldura', cenario: 'liso', ritmo: 'vivo', ...o })
const [a1, a2] = [arte('1'), { ...ARTES_EXEMPLO[1], id: 'arte-2' }]
const inicial = { r: V.useRascunho.getState(), i: V.useIntro.getState() }
/** Duas logos já recortadas, guardadas neste navegador; a terceira não está mais nele. */
const logo = (id: string): LogoArte => ({ id, w: 1200, h: 440, fundo: '#0c1026', cores: ['#2f6bff', '#a040ff'], partes: 4 })
const [L1, L2, SUMIU] = ['logo-1', 'logo-2', 'logo-3'].map(logo)
guardado.m.set('edv-logos', JSON.stringify({ 'logo-1': 'data:image/webp;base64,AAAA', 'logo-2': 'data:image/webp;base64,BBBB' }))
beforeEach(() => {
  guardado.cheio = false
  V.useRascunho.setState(inicial.r, true)
  V.useIntro.setState(inicial.i, true)
  F.useFiltroModelos.setState({ filtro: 'alta', busca: '', janela: null, troca: false })
  F.soltarDestaque()
  useEditor.setState({ titulo: '', vinhetas: [], items: [fala(1, 2, 6), fala(2, 10, 14)], fontes: [{ name: 'a.mp4', size: 1, off: 0, dur: 60, ok: true, fps: 30 }] as never })
  A.useArtes.setState({ lista: [] })
  A.guardarArtes([a1, a2])
})
const abre = () => V.vinhetaAtual('abre')
const ids = () => A.useArtes.getState().lista.map((a) => a.id)

describe('as guardadas', () => {
  it('as novas entram na frente, sem repetir, até 48', () => {
    A.guardarArtes([arte('3'), { ...a2, ritmo: 'calmo' }])
    expect(ids()).toEqual(['arte-3', 'arte-2', 'arte-1'])
    expect(A.arteDe('arte-2')!.ritmo).toBe('calmo')
    A.guardarArtes(Array.from({ length: 50 }, (_, i) => arte('n' + i)))
    expect(ids()).toHaveLength(48)
    expect(ids()[0]).toBe('arte-n0')
  })
  it('voltam iguais quando a página abre de novo, e o que estiver estragado fica de fora', async () => {
    // (os exemplos são escritos à mão: conferidos, ficam como os que vêm da IA)
    const antes = [a1, a2].map((a) => arteGuardada(a, IDS_FONTES)!)
    A.guardarArtes(antes)
    guardado.m.set('edv-aberturas', JSON.stringify([...JSON.parse(guardado.m.get('edv-aberturas')!), { id: 'arte-x' }, null, 7]))
    vi.resetModules()
    const outra = await import('./artes')
    expect(outra.useArtes.getState().lista).toEqual(antes)
    for (const ruim of ['{', '"x"', 'null']) {
      guardado.m.set('edv-aberturas', ruim)
      vi.resetModules()
      expect((await import('./artes')).useArtes.getState().lista).toEqual([])
    }
  })
  it('sem espaço no navegador, valem até fechar a aba', () => {
    guardado.cheio = true
    A.guardarArtes([arte('9')])
    expect(ids()[0]).toBe('arte-9')
  })
  it('mudam de nome e de movimento; um nome vazio não vale', () => {
    A.renomearArte('arte-1', '  Feira da praça de domingo, a de sempre  ')
    expect(A.arteDe('arte-1')!.kit.n).toBe('Feira da praça de domingo, a')
    A.renomearArte('arte-1', '   ')
    expect(A.arteDe('arte-1')!.kit.n).toBe('Feira da praça de domingo, a')
    A.mudarArte('arte-1', { arranjo: 'faixas' })
    expect(A.arteDe('arte-1')).toMatchObject({ arranjo: 'faixas', cenario: 'liso', ritmo: 'vivo' })
    expect(A.arteDe('arte-2')).toEqual(a2)
    expect(A.arteDe('neon')).toBeNull()
  })
})

describe('na abertura', () => {
  it('vem com as cores da arte e o texto da pessoa; num modelo pronto, elas dão lugar às dele', () => {
    V.mudarModelo('abre', { titulo: 'Meu título' })
    V.trocarModelo('abre', 'arte-1')
    expect(abre().modelo).toMatchObject({ id: 'arte-1', titulo: 'Meu título', c1: a1.kit.cores.destaque, arte: { arranjo: 'moldura' } })
    V.trocarModelo('abre', 'arte-2')
    expect(abre().modelo).toMatchObject({ id: 'arte-2', c1: a2.kit.cores.destaque })
    V.trocarModelo('abre', 'neon')
    expect(abre().modelo).toMatchObject({ id: 'neon', titulo: 'Meu título', c1: modeloDe('neon').cores[0], c2: modeloDe('neon').cores[1] })
    expect(abre().modelo.arte).toBeUndefined()
  })
  it('a terciária começa como a da arte e, trocada, vai com as outras para outro modelo', () => {
    const vagas = () => CV.vagasDe(abre()).map(([k]) => k)
    V.trocarModelo('abre', 'neon')
    expect(vagas()).toEqual(['c1', 'c2', 'c3', 'cf', 'ct'])
    A.guardarArtes([arte('d', { cenario: 'degrade' })])
    V.trocarModelo('abre', 'arte-d')
    expect(vagas()).toEqual(['c1', 'c2', 'c3', 'cf', 'ct'])
    expect(CV.asCores(abre()).c3).toBe(a1.kit.cores.extra)
    expect(V.mudouDoModelo(abre().modelo)).toBe(false)
    V.mudarModelo('abre', { c3: '#00aa88' })
    expect(CV.asCores(abre()).c3).toBe('#00aa88')
    expect(V.mudouDoModelo(abre().modelo)).toBe(true)
    V.resetarModelo('abre')
    expect(CV.asCores(abre()).c3).toBe(a1.kit.cores.extra)
    for (const [outro, fica] of [['neon', '#00aa88'], ['arte-2', undefined]]) {
      V.trocarModelo('abre', 'arte-d')
      V.mudarModelo('abre', { c3: '#00aa88' })
      V.trocarModelo('abre', outro!)
      expect(abre().modelo.c3, outro).toBe(fica)
    }
  })
  it('uma paleta leva os detalhes junto, e eles aparecem no fundo dela', () => {
    const escura = { c1: '#0a84ff', c2: '#5ce1e6', cf: '#04142e', ct: '#eaf6ff' }
    V.trocarModelo('abre', 'neon')
    expect(CV.daPaleta(abre().modelo, escura)).toEqual({ ...escura, c3: terceiraCor([escura.c1, escura.c2]) })
    expect(CV.daPaleta(abre().modelo, { ...escura, c3: '#a58bff' }).c3).toBe('#a58bff')
    V.trocarModelo('abre', 'arte-1')
    for (const p of [escura, { c1: '#ffd23f', c2: '#ff3b3b', cf: '#ffffff', ct: '#101014' }]) {
      const x = CV.daPaleta(abre().modelo, p)
      expect(x).toMatchObject(p)
      expect(contraste(x.c3!, p.cf), p.cf).toBeGreaterThan(1.7)
      expect(x.c3).not.toBe(p.c1)
    }
  })
  it('trocar o movimento muda a guardada e a deste lado, e não a do outro', () => {
    V.usarModelo('abre', 'arte-1')
    V.usarModelo('fecha', 'arte-2')
    V.ajustarArte('abre', 'arte-1', { arranjo: 'cartaz', ritmo: 'calmo' })
    expect(V.noVideo('abre')!.modelo.arte).toMatchObject({ arranjo: 'cartaz', cenario: 'liso', ritmo: 'calmo' })
    expect(A.arteDe('arte-1')).toMatchObject({ arranjo: 'cartaz', ritmo: 'calmo' })
    expect(V.noVideo('fecha')!.modelo.arte).toEqual(a2)
    // vendo na janela uma que não está no vídeo, só ela muda
    A.guardarArtes([arte('3')])
    V.ajustarArte('abre', 'arte-3', { cenario: 'raios' })
    expect(V.noVideo('abre')!.modelo.arte).toMatchObject({ id: 'arte-1', cenario: 'liso' })
    expect(V.arteAgora('abre', 'arte-3')).toMatchObject({ cenario: 'raios' })
  })
  it('a do vídeo é uma cópia: o que muda nela ali aparece na janela', () => {
    V.usarModelo('abre', 'arte-1')
    const v = V.noVideo('abre')!
    useEditor.setState({ vinhetas: [{ ...v, modelo: { ...v.modelo, arte: { ...a1, arranjo: 'lado' } } }] })
    expect(V.arteAgora('abre', 'arte-1')!.arranjo).toBe('lado')
    expect(V.arteAgora('fecha', 'arte-1')!.arranjo).toBe('moldura')
  })
  it('o nome muda nela e na lista', () => {
    V.usarModelo('abre', 'arte-1')
    V.nomearArte('arte-1', 'Feira')
    expect([V.noVideo('abre')!.modelo.arte!.kit.n, A.arteDe('arte-1')!.kit.n]).toEqual(['Feira', 'Feira'])
  })
  it('apagada, a do vídeo continua nele, e o rascunho volta ao modelo do começo', () => {
    V.usarModelo('abre', 'arte-1')
    V.trocarModelo('fecha', 'arte-1')
    V.apagarArte('arte-1')
    expect(ids()).toEqual(['arte-2'])
    expect(V.noVideo('abre')!.modelo).toMatchObject({ id: 'arte-1', arte: { id: 'arte-1' } })
    expect(modeloDe(V.noVideo('abre')!.modelo).n).toBe(a1.kit.n)
    expect(V.vinhetaAtual('fecha').modelo).toMatchObject({ id: 'inscreva' })
    expect(V.vinhetaAtual('fecha').modelo.arte).toBeUndefined()
  })
})

describe('com a logo da pessoa', () => {
  const daArte = (lado: 'abre' | 'fecha' = 'abre') => V.vinhetaAtual(lado).modelo.logo?.daArte
  it('ela entra no modelo com a arte e sai com ela', () => {
    A.guardarArtes([{ ...arte('5'), logo: L1, revela: 'traco' }])
    V.usarModelo('abre', 'arte-5')
    expect(abre().modelo).toMatchObject({ id: 'arte-5', arte: { revela: 'traco', logo: { id: 'logo-1' } }, logo: { daArte: 'logo-1', w: 1200, h: 440 } })
    // outra arte, sem logo: a da anterior não passa para ela
    V.usarModelo('abre', 'arte-1')
    expect(abre().modelo.logo).toBeUndefined()
    V.usarModelo('abre', 'arte-5')
    V.trocarModelo('abre', 'neon')
    expect([abre().modelo.id, abre().modelo.logo]).toEqual(['neon', undefined])
  })
  it('a que a pessoa pôs à mão num modelo pronto fica', () => {
    const minha = { nome: 'marca.png', arquivo: new Blob(), url: 'blob:marca', w: 300, h: 300 }
    V.mudarModelo('abre', { logo: minha })
    V.trocarModelo('abre', 'arte-1')
    expect(abre().modelo.logo).toBe(minha)
    V.trocarModelo('abre', 'neon')
    expect(abre().modelo.logo).toBe(minha)
  })
  it('entra, troca e sai de uma já criada, na lista e no vídeo, sem mexer na do outro lado', () => {
    V.usarModelo('abre', 'arte-1')
    V.usarModelo('fecha', 'arte-2')
    V.porLogoNaArte('arte-1', L1)
    expect([A.arteDe('arte-1')!.logo!.id, daArte(), daArte('fecha')]).toEqual(['logo-1', 'logo-1', undefined])
    expect(A.arteDe('arte-1')!.revela).toBeTruthy()
    V.ajustarArte('abre', 'arte-1', { revela: 'fatias' })
    V.porLogoNaArte('arte-1', L2)
    // (o jeito que ela tinha escolhido fica)
    expect([daArte(), abre().modelo.arte!.revela, A.arteDe('arte-1')!.revela]).toEqual(['logo-2', 'fatias', 'fatias'])
    V.porLogoNaArte('arte-1', null)
    expect(abre().modelo.logo).toBeUndefined()
    expect(abre().modelo.arte).toEqual(a1)
    expect(A.arteDe('arte-1')).toEqual(a1)
  })
  it('uma que não está mais neste navegador não atrapalha: a abertura aparece com os elementos', () => {
    A.guardarArtes([{ ...arte('6'), logo: SUMIU, revela: 'luz' }])
    V.usarModelo('abre', 'arte-6')
    expect(abre().modelo).toMatchObject({ id: 'arte-6', arte: { arranjo: 'moldura' } })
    expect(abre().modelo.logo).toBeUndefined()
  })
  it('a imagem dela é sempre a mesma: nada se redesenha à toa', async () => {
    const { midiaDaLogo, srcDaLogo } = await import('./logoArte')
    expect(midiaDaLogo(L1)).toBe(midiaDaLogo({ ...L1 }))
    expect([srcDaLogo(L1), srcDaLogo(SUMIU), midiaDaLogo(SUMIU)]).toEqual(['data:image/webp;base64,AAAA', '', null])
  })
})

describe('"+ Usar"', () => {
  it('põe no vídeo; com outra lá, toma o lugar dela, e a duração e o som ficam', () => {
    V.useIntro.setState({ aba: 'ia' })
    V.usarModelo('abre', 'neon')
    expect(useEditor.getState().vinhetas).toHaveLength(1)
    expect(V.useIntro.getState().aba).toBeNull()
    V.mudarVinheta('abre', { dur: 6 })
    V.usarModelo('abre', 'arte-2')
    expect(useEditor.getState().vinhetas).toHaveLength(1)
    expect(V.noVideo('abre')).toMatchObject({ dur: 6, modelo: { id: 'arte-2' } })
    expect(V.useSelVinheta.getState().lado).toBe('abre')
  })
})

describe('a galeria', () => {
  it('as da pessoa vêm na frente, dos dois lados, e têm um filtro só delas', () => {
    expect(F.filtrarModelos('abre', 'minhas').map((m) => m.id)).toEqual(['arte-1', 'arte-2'])
    expect(F.filtrarModelos('abre', 'todos').slice(0, 3).map((m) => m.id.slice(0, 5))).toEqual(['arte-', 'arte-', expect.not.stringMatching('arte-')])
    expect(F.filtrarModelos('fecha', 'fim').slice(0, 2).map((m) => m.id)).toEqual(['arte-1', 'arte-2'])
    expect(F.filtrarModelos('abre', 'alta').some((m) => m.id === 'arte-1')).toBe(false)
  })
  it('a busca as acha pelo nome e por "minha arte"', () => {
    expect(F.filtrarModelos('abre', 'alta', a2.kit.n.toUpperCase()).map((m) => m.id)).toContain('arte-2')
    expect(F.filtrarModelos('abre', 'alta', 'minha arte').map((m) => m.id)).toEqual(['arte-1', 'arte-2'])
  })
  it('apagada a última, o filtro delas some', () => {
    F.useFiltroModelos.setState({ filtro: 'minhas' })
    A.tirarArte('arte-1')
    expect(F.useFiltroModelos.getState().filtro).toBe('minhas')
    A.tirarArte('arte-2')
    expect(F.useFiltroModelos.getState().filtro).toBe('alta')
  })
  it('sabe em que filtro um modelo aparece', () => {
    expect(F.filtroCom('arte-1', 'alta')).toBe('minhas')
    expect(F.filtroCom('arte-1', 'todos')).toBe('todos')
    const fora = F.filtrarModelos('abre', 'todos').find((m) => !m.alta && !m.id.startsWith('arte-'))!
    expect(F.filtroCom(fora.id, 'alta')).toBe(fora.fam)
  })
})

describe('o destaque', () => {
  it('mostra o modelo debaixo do mouse e volta ao escolhido um instante depois de o mouse sair', () => {
    vi.useFakeTimers()
    const passa = () => F.useEmDestaque.getState().passa
    F.passarNoModelo('neon')
    expect(passa()).toBe('neon')
    // de um cartão para o outro, sem piscar
    F.passarNoModelo('')
    vi.advanceTimersByTime(80)
    F.passarNoModelo('vidro')
    vi.advanceTimersByTime(400)
    expect(passa()).toBe('vidro')
    F.passarNoModelo('')
    expect(passa()).toBe('vidro')
    vi.advanceTimersByTime(200)
    expect(passa()).toBe('')
    F.useEmDestaque.setState({ passa: 'neon', fica: 'vidro' })
    F.soltarDestaque()
    expect(F.useEmDestaque.getState()).toEqual({ passa: '', fica: '' })
    vi.useRealTimers()
  })
})
