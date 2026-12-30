// Da tela do estilo (ou do modelo) ao plano, em "Editar o vídeo todo com Zivo IA": o que vai no recado, o que vale do que a pessoa escolheu nos
// cartões, as trocas com o plano na tela e o que continua ali ao recomeçar. A IA é simulada.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MODELO, NAO, planoParaIA, SEM_ESCOLHAS, type PlanoEdicao } from '../core/edicaoIA'

vi.mock('../lib/supabase', () => ({
  SUPABASE_URL: 'https://exemplo.supabase.co',
  SUPABASE_CHAVE_PUBLICA: 'chave-publica',
  supabase: { auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } },
}))
vi.mock('../lib/creditosIA', async (original) => ({ ...(await original<typeof import('../lib/creditosIA')>()), recarregarCreditosIA: async () => undefined }))
interface Corpo {
  conversa: { de: string; texto: string }[]
  atual: Record<string, unknown> | null
  modelo: string
  imagens: string[]
}
const pedidos: Corpo[] = []
/** O que a IA muda no plano de antes (ou no padrão). null = ela não responde. */
let muda: ((p: ReturnType<typeof planoParaIA>) => object) | null = null
vi.mock('./funcaoIA', () => ({
  andamento: () => () => undefined,
  chamarIA: async (_: string, corpo: Corpo) => {
    pedidos.push(structuredClone(corpo))
    if (!muda) throw new Error('A IA não respondeu.')
    const base = planoParaIA(CV.useConversa.getState().plano ?? planoBase(opcoesEdicao(), contaDoVideo()))
    return new Response(JSON.stringify({ fala: 'Pronto.', perguntas: [], plano: { ...base, ...muda(base) }, custo: 0 }))
  },
}))
const { useEditor } = await import('./store')
const CV = await import('./conversaIA')
const { contaDoVideo, opcoesEdicao, planoBase } = await import('./catalogoIA')
const { useVideoModelo, tirarVideoModelo } = await import('./videoModelo')
const { TUDO_DO_MODELO } = await import('./seguirModelo')

const CO = () => CV.useConversa.getState()
const plano = () => CO().plano as PlanoEdicao
/** A IA escolheu: música inspiradora com um pedido dela, o template neon e legendas palavra a palavra. */
const daIA = (p: ReturnType<typeof planoParaIA>) => ({
  trilha: { usar: true, clima: 'inspiradora', pedido: 'soft piano' },
  motions: { ...p.motions, usar: true, template: 'neon' },
  legendas: { ...p.legendas, usar: true, estilo: 'palavra' },
})
beforeEach(() => {
  pedidos.length = 0
  muda = daIA
  useEditor.setState({ fontes: [{ id: 1, name: 'aula.mp4', size: 1, off: 0, dur: 50, ok: true, fps: 30 }] } as never)
  tirarVideoModelo()
  CV.seguirSemModelo()
  CV.limparEscolhas()
  CV.recomecar()
})

describe('"Montar o plano"', () => {
  it('manda as escolhas e o texto num recado só, e as escolhas valem mais que o plano da IA', async () => {
    CV.escolher({ tipo: 'aula', trilha: 'calma', template: 'caderno' })
    CV.escolher({ legendas: NAO })
    CV.useConversa.setState({ rascunho: ' Para quem está começando. ' })
    await CV.montarPlano()
    const [{ conversa, atual }] = pedidos
    expect(atual).toBeNull()
    expect(conversa).toHaveLength(1)
    expect(conversa[0].texto).toMatch(/^É uma aula[^]*trilha\.clima: calma[^]*motions\.template: caderno[^]*legendas\.usar: false[^]*Para quem está começando\.$/)
    expect(CO().msgs[0]).toMatchObject({ de: 'pessoa', texto: 'Para quem está começando.' })
    expect(CO().msgs[0].marcas!.map((m) => m.txt)).toEqual(['Aula', 'Trilha calma', expect.stringContaining('Template '), 'Sem legendas'])
    expect([plano().trilha.clima, plano().motions.template, plano().legendas.usar]).toEqual(['calma', 'caderno', false])
    expect([CO().planoIA!.trilha.clima, CO().planoIA!.motions.template, CO().planoIA!.legendas.usar]).toEqual(['inspiradora', 'neon', true])
  })
  it('as mídias da pessoa entram no plano como ela marcou; a IA só fica sabendo quantas são', async () => {
    CV.escolher({ tipo: 'gameplay', origem: 'duas', minhas: ['m1', 'm2'], midias: '3d' })
    await CV.montarPlano()
    const [{ conversa }] = pedidos
    expect(conversa[0].texto).toMatch(/midias\.usar: true, midias\.estilo: 3d\n- 2 mídias minhas entram cobrindo quase o vídeo todo/)
    expect(conversa[0].texto).not.toMatch(/m1|m2/)
    expect(CO().msgs[0].marcas!.map((m) => m.txt)).toEqual(['Gameplay', 'Minhas mídias: 2', 'Imagens: 3D'])
    expect(plano()).toMatchObject({ minhas: { usar: true, ids: ['m1', 'm2'], cobrir: true }, midias: { usar: true, estilo: '3d' } })
    expect(CV.minhasAgora()).toEqual(['m1', 'm2'])
  })
  it('num vlog, as mídias dela entram nos momentos certos, e a IA não cria outras', async () => {
    CV.escolher({ tipo: 'vlog', minhas: ['m1'] })
    await CV.montarPlano()
    expect(pedidos[0].conversa[0].texto).toMatch(/midias\.usar: false\n- uma mídia minha entra nos momentos certos/)
    expect(plano()).toMatchObject({ minhas: { usar: true, ids: ['m1'], cobrir: false }, midias: { usar: false } })
  })
  it('sem escolher nem escrever nada, pede o que ficar melhor', async () => {
    await CV.montarPlano()
    expect(pedidos[0].conversa[0].texto).toMatch(/^Faça o que ficar melhor/)
    expect(CO().msgs[0].marcas).toBeUndefined()
    expect(plano()).toEqual(CO().planoIA)
  })
  it('se a IA não responde, o plano padrão também segue as escolhas', async () => {
    muda = null
    CV.escolher({ trilha: 'epica', template: MODELO })
    await CV.montarPlano()
    expect(CO()).toMatchObject({ plano: null, erro: 'A IA não respondeu.', pensando: false })
    CV.usarPlanoPadrao()
    expect(plano()).toMatchObject({ trilha: { usar: true, clima: 'epica' }, motions: { usar: true, doModelo: true } })
    expect(CO().erro).toBe('')
  })
  it('"Recomeçar" volta com o que ela tinha escolhido e escrito', async () => {
    CV.escolher({ tipo: 'vendas', cores: ['#e11d74', '#14b8a6'] })
    CV.useConversa.setState({ rascunho: 'Oferta até sexta.' })
    await CV.montarPlano()
    expect(CO().rascunho).toBe('')
    CV.recomecar()
    expect(CO()).toMatchObject({ plano: null, msgs: [], rascunho: 'Oferta até sexta.', escolhas: { tipo: 'vendas', cores: ['#e11d74', '#14b8a6'] } })
    CV.limparEscolhas()
    expect(CO()).toMatchObject({ rascunho: '', escolhas: SEM_ESCOLHAS })
  })
})

describe('com base num vídeo já editado', () => {
  const gravacao = new File(['bruto'], 'aula.mp4', { lastModified: 1 })
  const editado = new File(['editado'], 'ja-editado.mp4', { lastModified: 2 })
  /** O modelo já foi lido e medido. */
  const comModelo = (arquivo = editado) =>
    useVideoModelo.setState({
      arq: { arquivo, dur: 48, vertical: false, capa: 'data:,', trocas: 10, noComeco: 3, musica: true, cores: [], mosaico: 'QUADROS', tempos: [0, 24] },
      arquivo, nome: arquivo.name, capa: 'data:,', lendo: false, pct: 1, erro: '',
    })
  const noUpload = (file: File) => useEditor.setState({ fontes: [{ id: 1, name: file.name, size: file.size, off: 0, dur: 50, ok: true, fps: 30, file }] } as never)
  beforeEach(() => {
    noUpload(gravacao)
    CV.abrirConversa(true)
    muda = (p) => ({ motions: { ...p.motions, usar: true, do_modelo: true } })
  })

  it('o pedido diz o que seguir, com os quadros e as medidas dele; o texto da pessoa vem depois', async () => {
    comModelo()
    expect(CO()).toMatchObject({ pedeModelo: true, noModelo: true, segue: TUDO_DO_MODELO })
    CV.useConversa.setState({ rascunho: 'Mais curto que ele.' })
    await CV.montarPlano()
    const [{ conversa, modelo, imagens }] = pedidos
    expect(conversa[0].texto).toMatch(/^Edite o meu vídeo no estilo do vídeo de modelo\.\nSiga dele: [^]*\nMais curto que ele\.$/)
    expect(imagens).toEqual(['QUADROS'])
    expect(modelo).not.toBe('')
    expect(CO().msgs[0]).toMatchObject({ texto: 'Mais curto que ele.', marcas: [{ k: 'modelo', txt: 'No estilo do modelo' }] })
    expect(CO().noModelo).toBe(false)
    expect(plano().motions).toMatchObject({ usar: true, doModelo: true })
  })
  it('sem os motions dele, o plano não cria um template (pago), mesmo que a IA peça', async () => {
    comModelo()
    CV.useConversa.setState({ segue: ['ritmo', 'cores', 'legendas'] })
    await CV.montarPlano()
    expect(pedidos[0].conversa[0].texto).toMatch(/Não siga dele: os motions \(motions\.do_modelo: false\); a música\./)
    expect(CO().planoIA!.motions.doModelo).toBe(true)
    expect(plano().motions.doModelo).toBe(false)
  })
  it('"Recomeçar" volta ao modelo, com o que ela desligou e escreveu', async () => {
    comModelo()
    CV.useConversa.setState({ segue: ['ritmo', 'cores'], rascunho: 'Sem gírias.' })
    await CV.montarPlano()
    CV.recomecar()
    expect(CO()).toMatchObject({ pedeModelo: true, noModelo: true, msgs: [], plano: null, segue: ['ritmo', 'cores'], rascunho: 'Sem gírias.' })
    expect(useVideoModelo.getState().nome).toBe('ja-editado.mp4')
  })
  it('fechar e abrir de novo volta ao plano; "sem modelo" leva às galerias', async () => {
    comModelo()
    await CV.montarPlano()
    CV.fecharConversa()
    for (const porta of [true, false]) {
      CV.abrirConversa(porta)
      expect(CO(), String(porta)).toMatchObject({ aberta: true, pedeModelo: true, noModelo: false })
    }
    CV.recomecar()
    CV.seguirSemModelo()
    expect(CO()).toMatchObject({ pedeModelo: false, noModelo: false })
    CV.recomecar()
    expect(CO().noModelo).toBe(false)
  })
  it('numa conversa que já começou, o recado pede só o estilo do modelo: as escolhas do começo já foram', async () => {
    CV.seguirSemModelo()
    muda = daIA
    CV.escolher({ trilha: 'epica' })
    await CV.montarPlano()
    CV.trocarNoPlano({ trilha: 'calma' })
    CV.abrirConversa(true)
    expect(CO()).toMatchObject({ noModelo: true, msgs: { length: 2 } })
    comModelo()
    await CV.montarPlano()
    const u = pedidos[1].conversa.at(-1)!.texto
    expect(u).toMatch(/^Edite o meu vídeo no estilo/)
    expect(u).not.toContain('epica')
    expect(pedidos[1].atual).toMatchObject({ trilha: { clima: 'calma' } })
  })
  it('o que ela define no passo do modelo vai com as escolhas e vale mais do que a resposta da IA', async () => {
    comModelo()
    CV.escolher({ template: 'caderno', cores: ['#2f6bff', '#ff8a1f'], legendas: NAO })
    CV.useConversa.setState({ parte: 'legendas' })
    await CV.montarPlano()
    const { texto } = pedidos[0].conversa[0]
    expect(texto).toMatch(/^Edite o meu vídeo[^\n]*\nSiga dele: o ritmo [^\n]*; a música [^\n]*\.\nJá escolhi, /)
    expect(texto).toMatch(/cor1: #2f6bff, cor2: #ff8a1f[^]*motions\.template: caderno, motions\.do_modelo: false[^]*legendas\.usar: false/)
    expect(texto).not.toMatch(/não siga|do_modelo: true/i)
    expect(CO().msgs[0].marcas!.map((m) => m.txt)).toEqual(['Do modelo: ritmo e música', 'Azul e laranja', 'Template Caderno', 'Sem legendas'])
    expect(CO().planoIA!.motions.doModelo).toBe(true)
    expect(plano()).toMatchObject({ cores: ['#2f6bff', '#ff8a1f'], motions: { usar: true, template: 'caderno', doModelo: false }, legendas: { usar: false } })
    expect(CO().parte).toBe('')
  })
  it('se a IA falha, tentar de novo ainda respeita o que ela definiu; depois disso, vale o que ela pedir', async () => {
    comModelo()
    CV.escolher({ template: 'jornal' })
    muda = null
    await CV.montarPlano()
    expect(CO()).toMatchObject({ plano: null, erro: 'A IA não respondeu.' })
    muda = daIA
    await CV.perguntar()
    expect(plano().motions).toMatchObject({ template: 'jornal', doModelo: false })
    muda = (p) => ({ motions: { ...p.motions, template: 'neon' } })
    await CV.mandar('Prefiro letras de neon')
    expect(plano().motions.template).toBe('neon')
  })
  it('no meio da conversa valem só as escolhas feitas ali; voltar sem modelo traz as do começo', async () => {
    CV.seguirSemModelo()
    muda = daIA
    CV.escolher({ tipo: 'aula', trilha: 'epica', template: 'jornal' })
    await CV.montarPlano()
    CV.abrirConversa(true)
    expect(CO().escolhas).toEqual({ ...SEM_ESCOLHAS, tipo: 'aula' })
    CV.escolher({ legendas: 'pop' })
    CV.fecharConversa()
    CV.abrirConversa(true)
    expect(CO().escolhas).toEqual({ ...SEM_ESCOLHAS, tipo: 'aula', legendas: 'pop' })
    CV.seguirSemModelo()
    expect(CO()).toMatchObject({ noModelo: false, escolhas: { ...SEM_ESCOLHAS, tipo: 'aula', trilha: 'epica', template: 'jornal' } })
    CV.abrirConversa(true)
    comModelo()
    CV.escolher({ legendas: 'pop' })
    await CV.montarPlano()
    const { texto } = pedidos[1].conversa.at(-1)!
    expect(texto).toContain('legendas.estilo: pop')
    expect(texto).not.toMatch(/epica|jornal|É uma aula/)
    expect(CO().msgs.at(-2)!.marcas!.map((m) => m.txt)).toEqual(['Do modelo: ritmo, cores, motions e música', 'Legendas: Pop'])
    expect(plano().legendas).toMatchObject({ usar: true, estilo: 'pop' })
  })
  it('os motions "com a cara do modelo", marcados na tela do estilo, são os copiados dele', () => {
    CV.seguirSemModelo()
    CV.escolher({ template: MODELO, trilha: 'calma' })
    CV.abrirConversa(true)
    expect(CO()).toMatchObject({ segue: TUDO_DO_MODELO, escolhas: { template: '', trilha: 'calma' } })
  })
  it('"Limpar escolhas" devolve tudo ao modelo', () => {
    CV.useConversa.setState({ segue: ['ritmo'] })
    CV.escolher({ template: 'neon', lugar: 'alto' })
    CV.limparEscolhas()
    expect(CO()).toMatchObject({ noModelo: true, segue: TUDO_DO_MODELO, escolhas: SEM_ESCOLHAS })
  })
  it('se o vídeo do Upload é o próprio modelo, falta a gravação; pela outra porta, ele volta a ser o que vai ser editado', () => {
    noUpload(editado)
    comModelo()
    CV.fecharConversa()
    CV.abrirConversa(true)
    expect(useVideoModelo.getState().nome).toBe('ja-editado.mp4')
    CV.fecharConversa()
    CV.abrirConversa()
    expect(useVideoModelo.getState()).toMatchObject({ nome: '', arq: null })
    expect(CO()).toMatchObject({ pedeModelo: false, noModelo: false })
  })
})

describe('com o plano na tela', () => {
  it('o que a pessoa pede depois vale mais do que os cartões do começo', async () => {
    CV.escolher({ trilha: 'calma' })
    await CV.montarPlano()
    muda = (p) => ({ trilha: { ...p.trilha, usar: false } })
    await CV.mandar('Tire a música')
    expect((pedidos[1].atual as { trilha: object }).trilha).toMatchObject({ usar: true, clima: 'calma' })
    expect(plano().trilha.usar).toBe(false)
    expect(plano().motions.template).toBe('neon')
  })
  it('outro clima deixa de fora o que a IA pediu para a música dela; de volta a ele, o pedido volta', async () => {
    await CV.montarPlano()
    CV.trocarNoPlano({ trilha: 'epica' })
    expect(plano().trilha).toEqual({ usar: true, clima: 'epica', pedido: '' })
    CV.trocarNoPlano({ trilha: 'inspiradora' })
    expect(plano().trilha).toEqual({ usar: true, clima: 'inspiradora', pedido: 'soft piano' })
    // (o que a pessoa escreveu fica em qualquer clima)
    CV.trocarNoPlano({ pedido: 'sem bateria' })
    CV.trocarNoPlano({ trilha: 'lofi' })
    expect(plano().trilha).toEqual({ usar: true, clima: 'lofi', pedido: 'sem bateria' })
  })
  it('troca só o que ela mexeu; as cores também podem sair', async () => {
    await CV.montarPlano()
    const antes = plano()
    CV.trocarNoPlano({ cores: ['#e11d74', '#14b8a6'] })
    CV.trocarNoPlano({ template: 'jornal' })
    expect(plano()).toMatchObject({ cores: ['#e11d74', '#14b8a6'], motions: { template: 'jornal' }, legendas: antes.legendas, trilha: antes.trilha })
    CV.trocarNoPlano({ cores: null })
    expect(plano().cores).toBeNull()
    CV.trocarNoPlano({ legendas: NAO })
    expect(plano().legendas).toEqual({ ...antes.legendas, usar: false })
  })
  it('mexer nas mídias de um lugar não tira as do outro', async () => {
    CV.escolher({ tipo: 'tutorial' })
    muda = (p) => ({ ...daIA(p), midias: { ...p.midias, usar: true } })
    await CV.montarPlano()
    expect(plano()).toMatchObject({ minhas: { usar: false }, midias: { usar: true } })
    // (a primeira gravação dela num tutorial já cobre o vídeo; as da IA continuam)
    CV.trocarNoPlano({ minhas: ['tela'] })
    expect(plano()).toMatchObject({ minhas: { usar: true, ids: ['tela'], cobrir: true }, midias: { usar: true } })
    CV.trocarNoPlano({ cobrir: 'nao' })
    CV.trocarNoPlano({ minhas: ['tela', 'outra'] })
    expect(plano().minhas).toEqual({ usar: true, ids: ['tela', 'outra'], cobrir: false })
    CV.trocarNoPlano({ midias: 'aquarela' })
    expect(plano()).toMatchObject({ minhas: { usar: true, ids: ['tela', 'outra'] }, midias: { usar: true, estilo: 'aquarela' } })
    CV.trocarNoPlano({ origem: 'minhas' })
    expect(plano()).toMatchObject({ minhas: { usar: true }, midias: { usar: false, estilo: 'aquarela' } })
    CV.trocarNoPlano({ midias: NAO })
    expect(plano()).toMatchObject({ minhas: { usar: false, ids: ['tela', 'outra'] }, midias: { usar: false } })
  })
  it('os cartões dizem o que foi a IA que escolheu, menos o que a pessoa já tinha marcado', async () => {
    CV.escolher({ template: 'caderno' })
    await CV.montarPlano()
    expect(CV.escolhasDaIA(CO().planoIA, CO().escolhas)).toMatchObject({ trilha: 'inspiradora', template: '', legendas: 'palavra' })
    CV.trocarNoPlano({ trilha: 'epica' })
    expect(CV.escolhasDaIA(CO().planoIA, CO().escolhas).trilha).toBe('inspiradora')
    expect(CV.escolhasDaIA(null, SEM_ESCOLHAS)).toEqual(SEM_ESCOLHAS)
  })
})
