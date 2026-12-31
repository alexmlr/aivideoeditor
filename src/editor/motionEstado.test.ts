// Os motions no editor: quantos a IA cria, o kit de cada um e soltar um tipo numa fala.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Motion } from '../core/motion'
import type { ItemRoteiro } from '../core/tipos'

vi.mock('../lib/supabase', () => ({
  SUPABASE_URL: 'https://exemplo.supabase.co',
  SUPABASE_CHAVE_PUBLICA: 'chave-publica',
  supabase: { auth: { getSession: async () => ({ data: { session: { access_token: 'tk' } } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } },
}))
// (o tamanho do texto é medido num canvas, que aqui não existe)
vi.mock('./motionDesenho', async (original) => ({ ...(await original<typeof import('./motionDesenho')>()), moTEstatico: () => 0.5 }))
// (nem o som da prévia)
vi.mock('./motionSom', async (original) => ({ ...(await original<typeof import('./motionSom')>()), moSomTocar: () => undefined }))
const { useEditor } = await import('./store')
const { KITS, KIT_PADRAO } = await import('../core/kits')
const K = await import('./kits')
const M = await import('./motionEstado')
const { IDS_FONTES } = await import('./fontesMo')
const { MO_DUR_MIN } = await import('../core/motion')
const { previaAtual } = await import('./previa')
const { useGerar } = await import('./geracaoIA')

const fala = (uid: number, start: number, t: string) => {
  const ps = t.split(' ')
  return { type: 'row', uid, start, end: start + ps.length * 0.5, cut: false, t, words: ps.map((p, i) => ({ t: p, s: start + i * 0.5, e: start + i * 0.5 + 0.45, type: 'word' })) } as unknown as ItemRoteiro
}
const mo = (id: string, o: Partial<Motion> = {}): Motion => ({ id, tpl: 'hl', srcT: 1, dur: 3, campos: { texto: 'Oi' }, kit: 'painel', ...o }) as Motion
const ED = () => useEditor.getState()
beforeEach(() => {
  K.useKits.setState({ atual: KIT_PADRAO, meus: [], ajustes: {} })
  M.useMotion.setState({ marcando: null, pedFoco: null, sel: null, entra: null })
  useEditor.setState({ vinhetas: [], motions: [], moPeds: [], items: [fala(1, 1, 'primeira fala do vídeo'), fala(2, 6, 'aqui são 85% das pessoas')], fontes: [{ name: 'a.mp4', size: 1, off: 0, dur: 60, ok: true, fps: 30 }] } as never)
})

describe('quantos motions a IA cria', () => {
  it('vão com a duração do vídeo; em pé, ele leva mais', () => {
    expect((['poucos', 'medida', 'muitos'] as const).map((q) => M.quantosMotions(120, 99, q))).toEqual([3, 6, 12])
    expect((['poucos', 'medida', 'muitos'] as const).map((q) => M.quantosMotions(120, 99, q, true))).toEqual([8, 15, 24])
  })
  it('nunca mais de um por fala nem mais de 40; os que o vídeo já tem são descontados', () => {
    expect(M.quantosMotions(120, 4, 'muitos')).toBe(4)
    expect(M.quantosMotions(3600, 900, 'muitos')).toBe(40)
    expect(M.quantosMotions(120, 99, 'medida', false, 4)).toBe(2)
    expect(M.quantosMotions(120, 99, 'medida', false, 50)).toBe(1)
    expect(M.quantosMotions(3, 1, 'poucos')).toBe(1)
  })
})

describe('os kits no vídeo', () => {
  it('as fontes de todos os kits prontos existem', () => {
    for (const k of KITS) for (const f of Object.values(k.fontes)) expect(IDS_FONTES.has(f), k.n + ' ' + f).toBe(true)
  })
  it('usar um kit em todos troca o de cada motion', () => {
    useEditor.setState({ motions: [mo('a'), mo('b', { kit: 'bloco' }), mo('c', { kit: undefined })] })
    M.usarKitNosMotions('cinema')
    expect(ED().motions.map((m) => m.kit)).toEqual(['cinema', 'cinema', 'cinema'])
  })
  it('apagar um kit da pessoa passa os motions dele para o que está em uso', () => {
    K.guardarKit({ ...KITS[0], id: 'ia:1', n: 'Meu' })
    useEditor.setState({ motions: [mo('a', { kit: 'ia:1' }), mo('b')] })
    M.removerKit('ia:1')
    expect(K.useKits.getState().meus).toEqual([])
    const emUso = K.useKits.getState().atual
    expect(KITS.some((k) => k.id === emUso)).toBe(true)
    expect(ED().motions.map((m) => m.kit)).toEqual([emUso, 'painel'])
  })
  it('um kit que não existe mais é desenhado com um dos prontos', () => {
    expect(KITS.map((k) => k.id)).toContain(K.resolverKit('ia:sumiu').id)
  })
})

describe('as cores da marca nos motions', () => {
  const marca = ['#e11d74', '#14b8a6'] as [string, string]
  const tx = (id: string) => ED().motions.find((m) => m.id === id)!.tx
  it('pinta só os motions dados, sem perder o que a pessoa ajustou no texto', () => {
    useEditor.setState({ motions: [mo('a'), mo('b', { tx: { tam: 120 } as never }), mo('c')] })
    M.pintarMotions(['a', 'b'], marca)
    expect([tx('a'), tx('b'), tx('c')]).toEqual([{ marca }, { tam: 120, marca }, undefined])
    M.pintarMotions(['a', 'b'], null)
    expect([tx('a'), tx('b')]).toEqual([undefined, { tam: 120 }])
  })
  it('não contam como ajuste, e "Restaurar" volta às do template pintado com elas', () => {
    expect([mo('a'), mo('a', { tx: { marca } })].map(M.temAjustes)).toEqual([false, false])
    const mexidos = [mo('a', { tx: { marca, tam: 120 } as never }), mo('b', { xf: { x: 10, y: 0, s: 1 } }), mo('c', { tx: { tam: 80 } as never })]
    expect(mexidos.map(M.temAjustes)).toEqual([true, true, true])
    useEditor.setState({ motions: mexidos })
    for (const id of ['a', 'b', 'c']) M.restaurarVisual(id)
    expect(ED().motions.map((m) => [m.tx, m.xf])).toEqual([[{ marca }, undefined], [undefined, undefined], [undefined, undefined]])
    expect(ED().motions.some(M.temAjustes)).toBe(false)
  })
})

describe('soltar um tipo numa fala', () => {
  it('marca a fala com aquele tipo; criado, ele entra no começo dela e no kit em uso', () => {
    K.escolherKit('bloco')
    M.soltarTemplate(2, 'nb')
    expect(M.pedDe(2)).toMatchObject({ tpl: 'nb' })
    M.criarDoRascunho(2)
    const [m] = ED().motions
    expect(m).toMatchObject({ tpl: 'nb', kit: 'bloco' })
    expect(m.srcT).toBeGreaterThanOrEqual(5.5)
    expect(m.srcT).toBeLessThan(9)
    expect(m.campos.numero).toContain('85')
    expect(M.pedDe(2)).toBeFalsy()
  })
})

describe('marcar as palavras arrastando', () => {
  const marcadas = (uid: number) => M.pedDe(uid)?.sel
  it('marca exatamente as palavras dadas, sem as cortadas; nenhuma desmarca', () => {
    M.marcarPalavras(1, [0, 1])
    expect(marcadas(1)).toEqual([0, 1])
    ;(ED().items[1] as { words: { cut?: boolean }[] }).words[1].cut = true
    M.marcarPalavras(2, [0, 1, 2])
    expect(marcadas(2)).toEqual([0, 2])
    M.marcarPalavras(1, [])
    expect(marcadas(1)).toBeUndefined()
  })
  it('mudar as palavras não perde o tipo nem a duração já escolhidos', () => {
    M.marcarPalavras(1, [0, 1])
    M.mudarPedido(1, { tpl: 'nc', dur: 7 })
    M.marcarPalavras(1, [1, 2, 3])
    expect(M.pedDe(1)).toMatchObject({ sel: [1, 2, 3], tpl: 'nc', dur: 7 })
  })
  it('clicar na caixinha espera o arraste; soltar abre o rascunho, e desistir não deixa nada', () => {
    M.esperarMarcacao(1)
    expect(M.useMotion.getState()).toMatchObject({ marcando: 1, pedFoco: null })
    M.marcarPalavras(1, [0, 1])
    M.soltarMarcacao(1)
    // (falta o template: o trecho está marcado, e nada aparece no vídeo ainda)
    expect(M.useMotion.getState()).toMatchObject({ marcando: null, pedFoco: 1, entra: null })
    expect(M.rascunhos()).toEqual([])
    M.desmarcar(1)
    expect(M.useMotion.getState().pedFoco).toBeNull()
    M.esperarMarcacao(2)
    M.esperarMarcacao(null)
    M.soltarMarcacao(2)
    expect(M.useMotion.getState()).toMatchObject({ marcando: null, pedFoco: null })
    expect(ED().moPeds).toEqual([])
  })
  it('a fala inteira num clique', () => {
    M.marcarFalaInteira(1)
    expect(marcadas(1)).toEqual([0, 1, 2, 3])
    expect(M.useMotion.getState().pedFoco).toBe(1)
  })
})

describe('criar um motion das palavras marcadas', () => {
  it('poucas palavras: fica o tempo de ler o tipo', () => {
    M.marcarPalavras(1, [0])
    M.mudarPedido(1, { tpl: 'hl' })
    M.criarDoRascunho(1)
    expect(ED().motions[0].dur).toBeCloseTo(MO_DUR_MIN.hl, 2)
  })
  it('a última palavra, que só entra quando é dita, ainda fica na tela para ser lida', () => {
    const longa = fala(3, 20, 'esta aqui é uma fala bem mais longa do que as outras duas')
    useEditor.setState({ items: [...ED().items, longa, fala(4, 40, 'e mais uma')] })
    M.marcarFalaInteira(3)
    const dur = (tpl: 'hl' | 'bt') => {
      M.mudarPedido(3, { tpl })
      return M.rascunho(longa as never, M.pedDe(3)!)!.dur
    }
    // (o botão entra inteiro)
    expect(dur('hl') - dur('bt')).toBeCloseTo(1.2, 1)
  })
  it('o Lettering espera a palavra dele ser dita, e não aparece antes', () => {
    const longa = fala(3, 20, 'hoje eu vou mostrar a inteligência que existe por trás disso')
    useEditor.setState({ items: [...ED().items, longa, fala(4, 40, 'e mais uma')] })
    M.marcarFalaInteira(3)
    M.mudarPedido(3, { tpl: 'let' })
    M.criarDoRascunho(3)
    const [m] = ED().motions
    expect(m.campos.texto).toBe('inteligência')
    // (a sexta palavra, a meio segundo cada uma) e fica até o fim do que foi marcado
    expect(m.srcT).toBeCloseTo(22.5, 5)
    expect(m.dur).toBeGreaterThanOrEqual(2.5)
    expect(m.srcT + m.dur).toBeLessThan(27)
    // outro tipo mostra o texto todo: ele volta para o começo, e o fim fica
    M.trocarTemplate(m.id, 'cx')
    const [n] = ED().motions
    expect(n.srcT).toBeCloseTo(20, 5)
    expect(n.srcT + n.dur).toBeCloseTo(m.srcT + m.dur, 2)
    M.trocarTemplate(m.id, 'let')
    expect(ED().motions[0].srcT).toBeCloseTo(22.5, 5)
  })
  it('o que a pessoa levou para outro lugar não muda de lugar ao trocar o tipo', () => {
    const longa = fala(3, 20, 'hoje eu vou mostrar a inteligência que existe por trás disso')
    useEditor.setState({ items: [...ED().items, longa, fala(4, 40, 'e mais uma')] })
    M.marcarFalaInteira(3)
    M.mudarPedido(3, { tpl: 'let' })
    M.criarDoRascunho(3)
    const [m] = ED().motions
    M.mudarMotion(m.id, { srcT: 21 })
    M.trocarTemplate(m.id, 'cx')
    expect(ED().motions[0]).toMatchObject({ srcT: 21, dur: m.dur })
  })
  it('sem passar do próximo motion, e com a duração que a pessoa escolheu', () => {
    useEditor.setState({ motions: [mo('b', { srcT: 2.6 })] })
    M.marcarPalavras(1, [0])
    M.mudarPedido(1, { tpl: 'hl' })
    const it1 = ED().items[0] as never
    expect(M.rascunho(it1, M.pedDe(1)!)!.dur).toBeLessThan(1.7)
    M.mudarPedido(1, { dur: 4.5 })
    expect(M.rascunho(it1, M.pedDe(1)!)!.dur).toBe(4.5)
  })
  it('trocar o tipo refaz os textos com as palavras marcadas, e a duração delas fica', () => {
    M.marcarPalavras(2, [2, 3, 4])
    M.mudarPedido(2, { tpl: 'hl' })
    M.criarDoRascunho(2)
    const [m] = ED().motions
    expect(m.de).toBe('85% das pessoas')
    M.trocarTemplate(m.id, 'nb')
    const [n] = ED().motions
    expect(n).toMatchObject({ id: m.id, tpl: 'nb', kit: m.kit, dur: m.dur, srcT: m.srcT })
    expect(n.campos.numero).toContain('85')
    // (o mesmo tipo de novo não refaz o que a pessoa já escreveu)
    M.mudarMotion(m.id, { campos: { numero: '90%', legenda: 'meu texto' } })
    M.trocarTemplate(m.id, 'nb')
    expect(ED().motions[0].campos.legenda).toBe('meu texto')
  })
})

describe('usar um tipo na agulha', () => {
  const na = (t: number) => {
    previaAtual.p = { currentTime: t, pause: () => undefined, irPara: () => undefined } as never
    M.usarNaAgulha('nb')
    const uid = [1, 2].find((u) => M.pedDe(u))
    if (uid) M.desmarcar(uid)
    previaAtual.p = null
    return uid
  }
  it('marca a fala que está sendo dita; numa pausa, a de antes', () => {
    expect(na(1.5)).toBe(1)
    expect(na(6.5)).toBe(2)
    expect(na(4.6)).toBe(1)
  })
})

describe('o que a IA lê antes de escolher os motions', () => {
  it('leva o que a pessoa contou sobre o vídeo; sem nada escrito, só as regras', () => {
    useGerar.setState({ sobre: '' })
    const so = M.guiaDaIA()
    expect(so).not.toContain('SOBRE O VÍDEO')
    useGerar.setState({ sobre: '  É para quem está começando.  ' })
    expect(M.guiaDaIA().startsWith(so)).toBe(true)
    expect(M.guiaDaIA()).toMatch(/SOBRE O VÍDEO[^]*É para quem está começando\.$/)
    useGerar.setState({ sobre: '' })
  })
})
