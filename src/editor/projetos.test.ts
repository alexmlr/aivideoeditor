// Projetos salvos: a hora de guardar, reabrir de onde a pessoa parou e o vídeo que mudou de lugar (com o banco na memória).
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { DadosProjeto, ResumoProjeto } from './projetosDados'
import type { FonteVideo } from './store'

const banco = vi.hoisted(() => ({
  resumos: new Map<string, unknown>(),
  dados: new Map<string, unknown>(),
  arquivos: new Map<string, unknown>(),
  gravacoes: [] as { id: string; novos: string[] }[],
  falha: null as Error | null,
  /** Gravando devagar: a gravação só anda quando esta promessa acaba. */
  devagar: null as Promise<void> | null,
  /** Lendo o vídeo devagar, do mesmo jeito. */
  lendo: null as Promise<void> | null,
}))
vi.mock('./projetosBanco', () => ({
  listarResumos: async () => [...banco.resumos.values()].sort((a, b) => (b as ResumoProjeto).mudou - (a as ResumoProjeto).mudou),
  lerResumo: async (id: string) => banco.resumos.get(id),
  lerDados: async (id: string) => banco.dados.get(id),
  lerPesos: async (id: string, cs: string[]) => new Map(cs.filter((c) => banco.arquivos.has(id + '|' + c)).map((c) => [c, banco.arquivos.get(id + '|' + c)])),
  gravarProjeto: async (r: ResumoProjeto, d: DadosProjeto, novos: [string, unknown][]) => {
    if (banco.falha) throw banco.falha
    await banco.devagar
    for (const [c, v] of novos) banco.arquivos.set(r.id + '|' + c, v)
    // (o banco guarda uma cópia: o que muda depois não muda o que foi salvo)
    banco.dados.set(r.id, structuredClone(d))
    banco.resumos.set(r.id, structuredClone(r))
    banco.gravacoes.push({ id: r.id, novos: novos.map(([c]) => c) })
  },
  gravarResumo: async (r: ResumoProjeto) => void banco.resumos.set(r.id, r),
  apagarDoBanco: async (id: string) => {
    banco.resumos.delete(id)
    banco.dados.delete(id)
    for (const k of banco.arquivos.keys()) if (k.startsWith(id + '|')) banco.arquivos.delete(k)
  },
  soltarPesos: async (id: string, emUso: Set<string>) => {
    for (const k of banco.arquivos.keys()) if (k.startsWith(id + '|') && !emUso.has(k.slice(id.length + 1))) banco.arquivos.delete(k)
  },
}))
// ler o vídeo é do navegador: aqui ele fica pronto na hora
vi.mock('./processar', async (orig) => ({
  ...(await orig<typeof import('./processar')>()),
  lerComAndamento: async (fontes: FonteVideo[], t: number, aplicar: (f: FonteVideo, r: object) => void) => {
    await banco.lendo
    if (t !== (await import('./store')).useEditor.getState().token) return null
    for (const f of fontes) aplicar(f, { url: 'blob:' + f.name, ok: true })
    return true
  },
}))
vi.mock('./pool', async (orig) => ({ ...(await orig<typeof import('./pool')>()), carregarPool: async () => undefined }))

vi.stubGlobal('location', { pathname: '/cortes' })
vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: (b: File) => 'blob:' + b.name, revokeObjectURL: () => undefined }))

const { abrirProjeto, apagarProjeto, carregarProjetos, outrosLugares, projetoNovo, renomearProjeto, salvarAgora, semSalvar, useProjetos, voltarSozinho } = await import('./projetos')
const { useEditor, comIds } = await import('./store')
const { enqPadrao } = await import('./enquadramento')
const { mudarLegendas, useLegendas } = await import('./legendas')
const { novoIdFonte } = await import('./processar')

const ED = useEditor.getState
const EST = useProjetos.getState
const LEG = useLegendas.getState
const video = (nome = 'aula.mp4', n = 64) => new File([new Uint8Array(n)], nome, { type: 'video/mp4' })
const linha = (t: string) => ({ type: 'row' as const, t, d: '', cut: false, v: { kind: 'ap' }, sid: 1, parte: 1, start: 0, end: 1, spk: 0, words: [] })

/** Um vídeo já transcrito e decupado. */
function editando(file = video()) {
  const f = { id: novoIdFonte(), file, name: file.name, size: file.size, off: 0, dur: 10, w: 1920, h: 1080, enq: enqPadrao(), tr: { words: [] }, audio: Float32Array.of(0.5, -0.5).buffer } as unknown as FonteVideo
  ED().set({ fontes: [f], fonteSel: f.id, segs: [{ id: 1, start: 0, end: 1 }] as never, items: comIds([linha('olá'), linha('mundo')] as never), titulo: 'Aula 1', pronto: true, enviado: true })
  return f
}
/** Outra aba com este projeto aberto (e como fechá-la). */
const outraAba = (id: string) => new Promise<() => void>((ok) => void navigator.locks.request('zivo-projeto-' + id, () => new Promise<void>((fim) => ok(fim))))
beforeEach(async () => {
  ED().limpar()
  await salvarAgora()
  for (const m of [banco.resumos, banco.dados, banco.arquivos]) m.clear()
  banco.gravacoes = []
  banco.falha = null
  banco.devagar = null
  banco.lendo = null
  outrosLugares.clear()
  location.pathname = '/cortes'
  await carregarProjetos()
  useProjetos.setState({ falta: null, erro: '' })
})
/** Uma espera que o teste solta quando quer. */
function espera() {
  let soltar = () => undefined as void
  return { ate: new Promise<void>((ok) => (soltar = ok)), soltar }
}
/** O projeto está livre (nem esta aba nem outra o segura). */
const livre = (id: string) => navigator.locks.request('zivo-projeto-' + id, { ifAvailable: true }, (l) => !!l)
const respira = () => new Promise((ok) => setTimeout(ok, 5))

describe('salvar', () => {
  it('sem transcrição não há o que salvar', async () => {
    const f = editando()
    ED().atualizarFonte(f.id, { tr: null } as never)
    await salvarAgora()
    expect(banco.gravacoes).toEqual([])
    expect(EST().atual).toBeNull()
  })

  it('o pesado é gravado uma vez só; sem mudança, não grava', async () => {
    editando()
    await salvarAgora()
    expect(EST()).toMatchObject({ fase: 'salvo', atual: ED().projeto })
    expect(EST().lista[0]).toMatchObject({ nome: 'Aula 1', etapa: '/cortes', feitas: ['up'], partes: [{ name: 'aula.mp4', size: 64 }], dur: 10 })
    expect(banco.gravacoes).toHaveLength(1)
    // a transcrição, o som e as falas
    expect(banco.gravacoes[0].novos).toHaveLength(3)
    await salvarAgora()
    expect(banco.gravacoes).toHaveLength(1)
    ED().set({ titulo: 'Aula 2' })
    await salvarAgora()
    expect(banco.gravacoes).toHaveLength(2)
    expect(banco.gravacoes[1].novos).toEqual([])
    expect(EST().lista[0].nome).toBe('Aula 2')
  })

  it('se o projeto some do navegador enquanto está aberto, vai tudo de novo, e não só o que mudou', async () => {
    editando()
    await salvarAgora()
    for (const m of [banco.resumos, banco.dados, banco.arquivos]) m.clear()
    ED().set({ titulo: 'Aula 2' })
    await salvarAgora()
    expect(banco.gravacoes[1].novos.sort()).toEqual(banco.gravacoes[0].novos.sort())
    expect(banco.arquivos.size).toBe(3)
  })

  it('salva sozinho um pouco depois da última mudança', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
    try {

      editando()
      await vi.advanceTimersByTimeAsync(1000)
      ED().set({ titulo: 'B' })
      await vi.advanceTimersByTimeAsync(1000)
      expect(banco.gravacoes).toHaveLength(0)
      await vi.advanceTimersByTimeAsync(600)
      expect(banco.gravacoes).toHaveLength(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('se não coube, diz por quê e tenta de novo', async () => {
    editando()
    banco.falha = new Error('Falta espaço no disco')
    await salvarAgora()
    expect(EST()).toMatchObject({ fase: 'erro', erro: 'Falta espaço no disco' })
    banco.falha = null
    await salvarAgora()
    expect(EST().fase).toBe('salvo')
    expect(banco.gravacoes).toHaveLength(1)
  })

  it('as legendas são de cada vídeo: um novo começa com elas simples e desligadas, e o salvo volta com as dele', async () => {
    editando()
    const id = ED().projeto
    expect(LEG()).toMatchObject({ on: false, estilo: 'classica' })
    mudarLegendas({ on: true, estilo: 'palavra', tam: 130 })
    projetoNovo()
    expect(LEG()).toMatchObject({ on: false, estilo: 'classica', tam: 100 })
    await salvarAgora()
    editando(video('outro.mp4'))
    await salvarAgora()
    expect(LEG().on).toBe(false)
    await abrirProjeto(id, { escolhidos: [video()] })
    expect(LEG()).toMatchObject({ on: true, estilo: 'palavra', tam: 130 })
  })

  it('um vídeo de teste só é salvo depois que a pessoa mexe nele', async () => {
    await semSalvar(async () => void editando())
    await salvarAgora()
    expect(banco.gravacoes).toHaveLength(0)
    ED().set({ titulo: 'mexi' })
    await salvarAgora()
    expect(banco.gravacoes).toHaveLength(1)
  })
})

describe('reabrir', () => {
  /** Edita, salva e sai: o que foi salvo não tem como achar o arquivo sozinho. */
  async function salvo() {
    editando()
    const id = ED().projeto
    ED().set({ cortesOk: true, items: ED().items.map((x) => (x.type === 'row' && x.t === 'mundo' ? { ...x, cut: true } : x)) as never })
    projetoNovo()
    await salvarAgora()
    expect(ED().fontes).toEqual([])
    expect(EST().atual).toBeNull()
    expect(ED().projeto).not.toBe(id)
    return id
  }

  it('sair de um projeto guarda o que faltava, e ele volta como estava', async () => {
    const id = await salvo()
    const f = video()
    expect(await abrirProjeto(id, { escolhidos: [f] })).toBe('/cortes')
    const s = ED()
    expect(s.projeto).toBe(id)
    expect(s.fontes[0]).toMatchObject({ file: f, ok: true, url: 'blob:aula.mp4', dur: 10, tr: { words: [] } })
    expect([...new Float32Array(s.fontes[0].audio as ArrayBuffer)]).toEqual([0.5, -0.5])
    expect(s).toMatchObject({ pronto: true, enviado: true, cortesOk: true, titulo: 'Aula 1' })
    expect(s.items.map((x) => (x.type === 'row' ? [x.t, x.cut] : []))).toEqual([['olá', false], ['mundo', true]])
    expect(s.segs).toHaveLength(1)
    // reabrir não é editar
    const n = banco.gravacoes.length
    await salvarAgora()
    expect(banco.gravacoes).toHaveLength(n)
    // o que já estava no banco não é gravado de novo
    ED().set({ titulo: 'Outro' })
    await salvarAgora()
    expect(banco.gravacoes.at(-1)).toEqual({ id, novos: [] })
  })

  it('sem o vídeo, pergunta onde ele está; com o arquivo errado, avisa', async () => {
    const id = await salvo()
    expect(await abrirProjeto(id)).toBeNull()
    expect(EST().falta).toMatchObject({ id, partes: [{ name: 'aula.mp4', size: 64 }], engano: false })
    expect(await abrirProjeto(id, { escolhidos: [video('aula.mp4', 65)] })).toBeNull()
    expect(EST().falta).toMatchObject({ engano: true })
    expect(ED().fontes).toEqual([])
    expect(await abrirProjeto(id, { escolhidos: [video()] })).toBe('/cortes')
    expect(EST().falta).toBeNull()
  })

  it('ao recarregar a página, sem acesso ao vídeo, não pergunta nada', async () => {
    const id = await salvo()
    expect(await abrirProjeto(id, { pedir: false })).toBeNull()
    expect(EST().falta).toBeNull()
  })

  it('reabrindo antes de a lista ser lida, o nome escolhido e a data de criação não se perdem', async () => {
    const id = await salvo()
    await renomearProjeto(id, 'Meu projeto')
    banco.resumos.set(id, { ...(banco.resumos.get(id) as ResumoProjeto), criado: 1000 })
    // (a página acabou de recarregar)
    useProjetos.setState({ carregado: false, lista: [] })
    expect(await abrirProjeto(id, { escolhidos: [video()] })).toBe('/cortes')
    expect(EST().nome).toBe('Meu projeto')
    ED().set({ titulo: 'Título novo' })
    await salvarAgora()
    expect(banco.resumos.get(id)).toMatchObject({ nome: 'Meu projeto', nomeado: true, criado: 1000 })
  })

  it('com o acesso guardado, abre direto; se o arquivo mudou, pergunta', async () => {
    const f = video()
    const cabo = { getFile: async () => f, queryPermission: async () => 'granted' }
    editando()
    // (o do navegador passa pela cópia do banco; este, de mentira, entra depois)
    const id = ED().projeto
    projetoNovo()
    await salvarAgora()
    const d = banco.dados.get(id) as DadosProjeto
    d.partes[0].cabo = cabo as never
    expect(await abrirProjeto(id, { pedir: false })).toBe('/cortes')
    projetoNovo()
    cabo.getFile = async () => video('aula.mp4', 99)
    expect(await abrirProjeto(id)).toBeNull()
    expect(EST().falta?.partes).toHaveLength(1)
  })

  it('o vídeo que está guardado em outro lugar deste navegador é achado sem perguntar', async () => {
    const id = await salvo()
    const procurados: string[] = []
    // (um lugar que falha não impede de olhar o seguinte)
    const quebrado = async () => Promise.reject(new Error('sem banco'))
    const estante = async (p: { name: string }) => (procurados.push(p.name), video(p.name))
    outrosLugares.add(quebrado).add(estante)
    try {
      expect(await abrirProjeto(id, { pedir: false })).toBe('/cortes')
      expect(procurados).toEqual(['aula.mp4'])
      expect(ED().fontes[0]).toMatchObject({ ok: true, url: 'blob:aula.mp4' })
    } finally {
      outrosLugares.delete(quebrado)
      outrosLugares.delete(estante)
    }
  })

  it('um projeto por vez: o que estava aberto é salvo antes de sair', async () => {
    const id = await salvo()
    editando(video('outro.mp4', 32))
    const outro = ED().projeto
    ED().set({ titulo: 'Outro vídeo' })
    expect(await abrirProjeto(id, { escolhidos: [video()] })).toBe('/cortes')
    await salvarAgora()
    expect((banco.resumos.get(outro) as ResumoProjeto).nome).toBe('Outro vídeo')
    expect(ED().titulo).toBe('Aula 1')
  })

  it('um projeto que não existe mais diz isso, e o aberto continua', async () => {
    editando()
    await salvarAgora()
    const id = ED().projeto
    expect(await abrirProjeto('nada')).toBeNull()
    expect(EST().erro).toContain('Não achei')
    expect(ED().projeto).toBe(id)
    expect(EST().atual).toBe(id)
  })
})

describe('a página foi atualizada', () => {
  /** Um projeto salvo na Decupagem (já confirmada), com o vídeo guardado neste navegador. */
  async function salvo() {
    editando()
    ED().set({ cortesOk: true })
    await salvarAgora()
    const id = ED().projeto
    projetoNovo()
    outrosLugares.add(async (p) => video(p.name))
    return id
  }

  it('o projeto volta na etapa em que a pessoa estava, e não na da última gravação', async () => {
    const id = await salvo()
    location.pathname = '/audio'
    useProjetos.setState({ voltando: id })
    const indo = voltarSozinho()
    // (o React monta duas vezes no desenvolvimento: a segunda não começa outra)
    expect(await voltarSozinho()).toBeNull()
    expect(EST().voltando).toBe(id)
    expect(await indo).toBeNull()
    expect(EST()).toMatchObject({ voltando: null, abrindo: null, atual: id })
    expect(ED()).toMatchObject({ projeto: id, pronto: true, cortesOk: true })
  })

  it('se ele ainda não chegou a essa etapa, vai para onde parou', async () => {
    const id = await salvo()
    location.pathname = '/exportacao'
    useProjetos.setState({ voltando: id })
    expect(await voltarSozinho()).toBe('/cortes')
    expect(EST().voltando).toBeNull()
  })

  it('quem chega pelo Upload sem ter atualizado a página ali vai para onde parou', async () => {
    const id = await salvo()
    location.pathname = '/editor'
    useProjetos.setState({ voltando: id })
    expect(await voltarSozinho()).toBe('/cortes')
  })

  it('sem acesso ao vídeo ele não volta, e a etapa deixa de esperar', async () => {
    const id = await salvo()
    outrosLugares.clear()
    useProjetos.setState({ voltando: id })
    expect(await voltarSozinho()).toBeNull()
    expect(EST()).toMatchObject({ voltando: null, abrindo: null, atual: null, erro: '' })
    expect(ED().fontes).toEqual([])
  })

  it.each([
    [
      'procurando o vídeo',
      (ate: Promise<void>) => {
        outrosLugares.clear()
        outrosLugares.add(async (p) => (await ate, video(p.name)))
      },
    ],
    [
      'lendo o vídeo',
      (ate: Promise<void>) => {
        banco.lendo = ate
      },
    ],
  ])('quem não quer esperar começa outro (%s): ele continua salvo, inteiro e livre', async (_, segurar) => {
    const id = await salvo()
    const antes = structuredClone([banco.resumos.get(id), banco.dados.get(id)])
    const { ate, soltar } = espera()
    segurar(ate)
    useProjetos.setState({ voltando: id })
    const indo = voltarSozinho()
    await respira()
    expect(EST().abrindo).toBe(id)
    projetoNovo()
    expect(EST()).toMatchObject({ voltando: null, abrindo: null, atual: null })
    soltar()
    expect(await indo).toBeNull()
    await salvarAgora()
    await respira()
    expect(ED()).toMatchObject({ fontes: [], pronto: false })
    expect(EST()).toMatchObject({ abrindo: null, atual: null, erro: '' })
    expect([banco.resumos.get(id), banco.dados.get(id)]).toEqual(antes)
    expect(await livre(id)).toBe(true)
  })

  it('se outro vídeo entra por outro caminho, a espera acaba e ele é salvo à parte', async () => {
    const id = await salvo()
    useProjetos.setState({ voltando: id })
    editando(video('outro.mp4', 32))
    expect(EST().voltando).toBeNull()
    await salvarAgora()
    expect(ED().projeto).not.toBe(id)
    expect([...banco.resumos.keys()].sort()).toEqual([id, ED().projeto].sort())
  })

  it('desistir de um e abrir outro logo em seguida: só o segundo fica, e nada é gravado por cima dos dois', async () => {
    const id = await salvo()
    editando(video('outro.mp4', 32))
    ED().set({ titulo: 'Outro vídeo' })
    await salvarAgora()
    const outro = ED().projeto
    projetoNovo()
    outrosLugares.clear()
    outrosLugares.add(async (p) => video(p.name, p.size))
    await salvarAgora()
    const n = banco.gravacoes.length
    const { ate, soltar } = espera()
    banco.lendo = ate
    useProjetos.setState({ voltando: id })
    const indo = voltarSozinho()
    await respira()
    projetoNovo()
    const segundo = abrirProjeto(outro)
    await respira()
    soltar()
    expect(await indo).toBeNull()
    expect(await segundo).toBe('/cortes')
    await salvarAgora()
    expect(ED()).toMatchObject({ projeto: outro, titulo: 'Outro vídeo', pronto: true })
    expect(EST()).toMatchObject({ atual: outro, abrindo: null })
    expect(banco.gravacoes).toHaveLength(n)
    expect([await livre(id), await livre(outro)]).toEqual([true, false])
  })
})

describe('um projeto que não abre', () => {
  it('não fica pela metade: a próxima mudança seria salva por cima dele', async () => {
    editando()
    await salvarAgora()
    const id = ED().projeto
    projetoNovo()
    const d = banco.dados.get(id) as DadosProjeto
    d.extras = { dublagens: 'estragado' }
    const n = banco.gravacoes.length
    expect(await abrirProjeto(id, { escolhidos: [video()] })).toBeNull()
    expect(EST()).toMatchObject({ atual: null, abrindo: null })
    expect(EST().erro).not.toBe('')
    expect(ED().fontes).toEqual([])
    await salvarAgora()
    await respira()
    expect(banco.gravacoes).toHaveLength(n)
    expect(await livre(id)).toBe(true)
  })
})

describe('nome e apagar', () => {
  it('o nome acompanha o título até a pessoa escolher um', async () => {
    editando()
    await salvarAgora()
    const id = ED().projeto
    await renomearProjeto(id, '  Meu   projeto ')
    ED().set({ titulo: 'Título novo' })
    await salvarAgora()
    expect(EST().lista[0]).toMatchObject({ nome: 'Meu projeto', nomeado: true })
    await renomearProjeto(id, '')
    expect(EST().lista[0]).toMatchObject({ nome: 'Título novo', nomeado: false })
    projetoNovo()
    await renomearProjeto(id, 'De fora')
    expect((banco.resumos.get(id) as ResumoProjeto).nome).toBe('De fora')
    // o nome volta com ele, e não vai para o próximo vídeo
    editando()
    await salvarAgora()
    expect(EST().lista.find((r) => r.id === ED().projeto)?.nome).toBe('Aula 1')
    await abrirProjeto(id, { escolhidos: [video()] })
    expect(EST().nome).toBe('De fora')
  })

  it('o aberto não é apagado; os outros saem do banco', async () => {
    editando()
    await salvarAgora()
    const id = ED().projeto
    await apagarProjeto(id)
    expect(banco.dados.has(id)).toBe(true)
    projetoNovo()
    await apagarProjeto(id)
    expect([banco.resumos.size, banco.dados.size, banco.arquivos.size]).toEqual([0, 0, 0])
    expect(EST().lista).toEqual([])
  })

  it('apagado logo depois de sair, ele não volta com o que ainda estava sendo gravado', async () => {
    editando()
    await salvarAgora()
    const id = ED().projeto
    ED().set({ titulo: 'Última mudança' })
    projetoNovo()
    await apagarProjeto(id)
    await salvarAgora()
    expect([banco.resumos.size, banco.dados.size, banco.arquivos.size, EST().lista.length]).toEqual([0, 0, 0, 0])
  })

  it('o que está aberto em outra aba não muda de nome nem é apagado, e a janela diz por quê', async () => {
    editando()
    await salvarAgora()
    const id = ED().projeto
    projetoNovo()
    const fechar = await outraAba(id)
    await renomearProjeto(id, 'Daqui')
    expect(EST()).toMatchObject({ erro: expect.stringContaining('aberto em outra aba'), lista: [{ nome: 'Aula 1' }] })
    expect((banco.resumos.get(id) as ResumoProjeto).nome).toBe('Aula 1')
    useProjetos.setState({ erro: '' })
    await apagarProjeto(id)
    expect([banco.dados.has(id), EST().lista.length]).toEqual([true, 1])
    expect(EST().erro).toContain('aberto em outra aba')
    fechar()
    await renomearProjeto(id, 'Daqui')
    expect(EST()).toMatchObject({ erro: '', lista: [{ nome: 'Daqui' }] })
    await apagarProjeto(id)
    expect([banco.dados.has(id), EST().lista.length, EST().erro]).toEqual([false, 0, ''])
  })

  it('o nome vai por cima do que está guardado, e não da lista velha desta aba', async () => {
    editando()
    await salvarAgora()
    const id = ED().projeto
    projetoNovo()
    await salvarAgora()
    banco.resumos.set(id, { ...(banco.resumos.get(id) as ResumoProjeto), etapa: '/audio' })
    await renomearProjeto(id, 'Daqui')
    expect(banco.resumos.get(id)).toMatchObject({ nome: 'Daqui', etapa: '/audio' })
    // (e o que outra aba apagou não volta como um projeto sem edição)
    banco.resumos.delete(id)
    await renomearProjeto(id, 'De novo')
    expect(banco.resumos.size).toBe(0)
  })

  it('ao sair, outra aba só o pega depois da última gravação', async () => {
    editando()
    await salvarAgora()
    const id = ED().projeto
    let andar = () => undefined as void
    banco.devagar = new Promise<void>((ok) => (andar = ok))
    ED().set({ titulo: 'Última mudança' })
    projetoNovo()
    await new Promise((ok) => setTimeout(ok, 20))
    expect(await livre(id)).toBe(false)
    andar()
    await salvarAgora()
    await respira()
    expect(await livre(id)).toBe(true)
    expect((banco.resumos.get(id) as ResumoProjeto).nome).toBe('Última mudança')
  })
})

describe('a Finalização no projeto salvo', () => {
  it('os textos, os momentos e as dublagens voltam presos às partes do vídeo', async () => {
    const { usePublicar } = await import('./publicar')
    const { useClipes } = await import('./clipes')
    const { useDublagens } = await import('./dubEstado')
    const { useTela } = await import('./telaTraduzida')
    editando()
    const f = ED().fontes[0].id
    usePublicar.setState({ tom: 'serio', pontos: 'o curso novo', r: { titulos: ['A', 'B'], sel: 1, descricao: 'd', capitulos: [{ f, s: 3, titulo: 'Começo' }], tags: [], hashtags: [], capas: [], posts: {} } })
    useClipes.setState({ dur: 'curto', lista: [{ id: 'c1', de: { f, s: 1 }, ate: { f, s: 9 }, titulo: 't', gancho: 'g', motivo: '', nota: 80 }], fora: ['c1'] })
    useDublagens.setState({ lista: [{ id: 'en', lufs: -18, falas: [{ f, s: 1, e: 2, o: 'oi', t: 'hi', ws: [], mp3: new Blob(['voz']), de: 0, dur: 0.5 }] }] })
    useTela.setState({ on: true, lista: { en: { Oi: 'Hi' } } })
    await salvarAgora()
    const id = EST().atual!
    projetoNovo()
    expect(useTela.getState().lista).toEqual({})
    expect(useDublagens.getState().lista).toHaveLength(0)
    expect(useClipes.getState().lista).toHaveLength(0)
    await abrirProjeto(id, { escolhidos: [video()] })
    const f2 = ED().fontes[0].id
    expect(f2).not.toBe(f)
    expect(usePublicar.getState()).toMatchObject({ tom: 'serio', pontos: 'o curso novo', r: { sel: 1, capitulos: [{ f: f2, s: 3 }] } })
    expect(useClipes.getState()).toMatchObject({ dur: 'curto', fora: ['c1'], lista: [{ de: { f: f2, s: 1 }, ate: { f: f2, s: 9 } }] })
    const [d] = useDublagens.getState().lista
    expect(d.falas[0]).toMatchObject({ f: f2, t: 'hi' })
    expect(await d.falas[0].mp3.text()).toBe('voz')
    expect(useTela.getState()).toEqual({ on: true, lista: { en: { Oi: 'Hi' } } })
    // uma correção à mão pede para salvar, como o resto
    useTela.setState({ on: false, lista: { en: { Oi: 'Hello' } } })
    await salvarAgora()
    projetoNovo()
    expect(useTela.getState().on).toBe(true)
    await abrirProjeto(id, { escolhidos: [video()] })
    expect(useTela.getState()).toEqual({ on: false, lista: { en: { Oi: 'Hello' } } })
  })
})
