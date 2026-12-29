// Gerar imagem e vídeo com IA: por onde vai cada motor (Google direto ou Higgsfield), o que cada erro diz sobre a cobrança e o
// motor padrão de cada tarefa.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { marcarAdmin } from './quemVe'

// (as mensagens cruas dos serviços só o administrador lê)
marcarAdmin(true)

vi.mock('../lib/supabase', () => ({
  SUPABASE_URL: 'https://exemplo.supabase.co',
  SUPABASE_CHAVE_PUBLICA: 'chave-publica',
  supabase: { auth: { getSession: async () => ({ data: { session: { access_token: 'tk' } } }) } },
}))
const somado = vi.hoisted(() => ({ usd: 0 }))
vi.mock('./consumo', () => ({
  projetoAtual: () => ({ projeto: 'p1', projeto_nome: 'aula.mp4' }),
  somarCustoIA: (v: number) => (somado.usd += v || 0),
}))

const { comReserva, ErroGeracao, gerarMidia, noPainel } = await import('./gerarIA')
const { duracaoDoMotor, esperaDoMotor, guardarMotor, MOTOR_PADRAO, motorGuardado, motorIA, motorQueAtende, motorReserva, MOTORES_IA, usdMotor } = await import('./motoresIA')
const { SemChave } = await import('./transcricao')

const pedidos: { rota: string; corpo: Record<string, unknown> }[] = []
const imagem = (tipo = 'image/jpeg', custo?: string) => new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': tipo, ...(custo ? { 'x-custo': custo } : {}) } })
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } })
function responder(...rs: Response[]) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (u: string, o: { body: string }) => {
      pedidos.push({ rota: u.split('/functions/v1/')[1], corpo: JSON.parse(o.body) })
      return rs.shift()!
    }),
  )
}
beforeEach(() => {
  pedidos.length = 0
  somado.usd = 0
})
afterEach(() => {
  marcarAdmin(true)
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
const cena = { tarefa: 'imagem', formato: '9:16', cena: 'A phone on a desk', estilo: 'realista' } as const

describe('por onde vai o pedido', () => {
  it('Nano Banana 3: direto no Google, num pedido só, e o custo entra no total', async () => {
    responder(imagem('image/jpeg', '0.0576'))
    const b = await gerarMidia({ ...cena, motor: 'nano-banana-3' })
    expect(b.type).toBe('image/jpeg')
    expect(pedidos).toEqual([{ rota: 'gerar-imagem', corpo: { ...cena, motor: 'nano-banana-3', projeto: 'p1', projeto_nome: 'aula.mp4' } }])
    expect(somado.usd).toBe(0.0576)
  })

  it('os outros: pelo Higgsfield, que devolve uma ficha e é consultado até o arquivo sair', async () => {
    vi.useFakeTimers()
    responder(json({ ficha: 'F' }), json({ status: 'queued' }), json({ status: 'in_progress' }), imagem('video/mp4', '0.36'))
    const p = gerarMidia({ ...cena, tarefa: 'video', motor: 'kling-3-turbo', duracao: 5 })
    await vi.advanceTimersByTimeAsync(60_000)
    expect((await p).type).toBe('video/mp4')
    expect(pedidos.map((x) => [x.rota, x.corpo.acao, x.corpo.ficha])).toEqual([
      ['higgsfield', 'enviar', undefined],
      ['higgsfield', 'ver', 'F'],
      ['higgsfield', 'ver', 'F'],
      ['higgsfield', 'ver', 'F'],
    ])
    expect(somado.usd).toBe(0.36)
  })
})

describe('quando não sai', () => {
  const erroDe = (r: Response) => {
    responder(r)
    return gerarMidia({ ...cena, motor: 'nano-banana-3' }).then(
      () => null,
      (e: Error) => e,
    )
  }
  it('recusou ou falhou: a mensagem diz que não houve cobrança', async () => {
    for (const codigo of ['recusou', 'falhou']) {
      const e = await erroDe(json({ erro: 'O filtro barrou a imagem.', codigo, cobrado: false }, 422))
      expect(e).toBeInstanceOf(ErroGeracao)
      expect(e).toMatchObject({ codigo, semCobranca: true, motivo: 'O filtro barrou a imagem.', message: 'O filtro barrou a imagem. Não houve cobrança por esta mídia.' })
    }
  })
  it('o servidor avisou que foi cobrado, ou o erro é outro: a mensagem não promete nada', async () => {
    expect(await erroDe(json({ erro: 'Barrou.', codigo: 'recusou', cobrado: true }, 422))).toMatchObject({ semCobranca: false, message: 'Barrou.' })
    expect(await erroDe(json({ erro: 'Demorou demais.' }, 504))).toMatchObject({ semCobranca: false, message: 'Demorou demais.' })
  })
  it('sem a chave do Google', async () => {
    expect(await erroDe(json({ erro: 'A chave do Google ainda não foi configurada.', codigo: 'sem_chave' }, 503))).toBeInstanceOf(SemChave)
  })
})

describe('o motor reserva', () => {
  const FATURAMENTO = 'O Nano Banana 3 não tem uso grátis: ligue o faturamento do projeto desta chave no Google AI Studio.'
  const mini = { tarefa: 'miniatura', formato: '9:16', titulo: 'Marca', estilo: 'vibrante' } as const
  /** Pede a miniatura com o Nano Banana 3; o Google responde `r`. Devolve os motores usados, o que foi avisado e o erro. */
  const pedir = async (r: Response, reserva: Response[] = [json({ ficha: 'F' }), imagem('image/png', '0.03')]) => {
    vi.useFakeTimers()
    responder(r, ...reserva)
    const motores: string[] = []
    let aviso: string[] = []
    const p = comReserva('nano-banana-3', 'miniatura', (motor) => (motores.push(motor), gerarMidia({ ...mini, motor })), (...a) => (aviso = a)).then(
      (b) => ({ b, e: null }),
      (e: Error) => ({ b: null, e }),
    )
    await vi.advanceTimersByTimeAsync(30_000)
    return { ...(await p), motores, aviso }
  }

  it('nunca custa mais do que o pedido, e vídeo não tem reserva', () => {
    for (const m of MOTORES_IA)
      for (const t of ['imagem', 'miniatura', 'video'] as const) {
        const r = motorIA(motorReserva(m.id, t) ?? '')
        if (t === 'video') expect(r).toBeNull()
        else if (r) expect([r.id !== m.id, r.tipo, r.usd <= m.usd]).toEqual([true, 'imagem', true])
      }
    expect([motorReserva('nano-banana-3', 'miniatura'), motorReserva('nano-banana-3', 'imagem'), motorReserva('sumiu', 'imagem')]).toEqual(['ideogram', 'grok-image', null])
  })
  it('recusou sem cobrar: esta sai com o reserva, e o motor continua valendo para as próximas', async () => {
    const x = await pedir(json({ erro: 'O filtro barrou.', codigo: 'recusou', cobrado: false }, 422))
    expect(x.motores).toEqual(['nano-banana-3', 'ideogram'])
    expect(x.b?.type).toBe('image/png')
    expect(x.aviso).toEqual(['ideogram', 'O filtro barrou.'])
    expect(somado.usd).toBe(0.03)
    expect(motorQueAtende('nano-banana-3', 'miniatura')).toBe('nano-banana-3')
  })
  it('foi cobrado, a conta está sem créditos ou o servidor demorou: não tenta outro', async () => {
    for (const r of [json({ erro: 'Barrou.', codigo: 'recusou', cobrado: true }, 422), json({ erro: 'Sem créditos.', codigo: 'sem_saldo' }, 402), json({ erro: 'Demorou demais.' }, 504)]) {
      const x = await pedir(r, [])
      expect([x.motores.length, x.e?.message]).toEqual([1, expect.stringMatching(/Barrou|créditos|Demorou/)])
    }
    expect(motorQueAtende('nano-banana-3', 'miniatura')).toBe('nano-banana-3')
  })
  it('o reserva também não atendeu: vale o motivo do motor escolhido', async () => {
    const x = await pedir(json({ erro: 'O filtro barrou.', codigo: 'recusou', cobrado: false }, 422), [json({ erro: 'A chave do Higgsfield ainda não foi configurada.', codigo: 'sem_chave' }, 503)])
    expect(x.motores).toHaveLength(2)
    expect(x.e?.message).toBe('O filtro barrou. Não houve cobrança por esta mídia.')
  })
  it('num painel: o administrador escolheu o motor, e vale ele; para as outras pessoas entra o reserva', async () => {
    const recusa = () => json({ erro: 'O filtro barrou.', codigo: 'recusou', cobrado: false }, 422)
    for (const admin of [true, false]) {
      marcarAdmin(admin)
      vi.useFakeTimers()
      responder(recusa(), json({ ficha: 'F' }), imagem('image/png', '0.03'))
      const motores: string[] = []
      let com = ''
      const p = noPainel('nano-banana-3', 'miniatura', (motor) => (motores.push(motor), gerarMidia({ ...mini, motor })), (m) => (com = m)).then(
        (b) => b.type,
        (e: Error) => e.message,
      )
      await vi.advanceTimersByTimeAsync(30_000)
      expect([await p, motores, com]).toEqual(
        admin ? ['O filtro barrou. Não houve cobrança por esta mídia.', ['nano-banana-3'], ''] : ['image/png', ['nano-banana-3', 'ideogram'], 'ideogram'],
      )
      vi.useRealTimers()
    }
  })
  it('a chave sem faturamento: sai com o reserva, e as próximas já vão direto nele', async () => {
    const x = await pedir(json({ erro: FATURAMENTO }, 502))
    expect([x.motores, x.aviso]).toEqual([['nano-banana-3', 'ideogram'], ['ideogram', FATURAMENTO]])
    expect([motorQueAtende('nano-banana-3', 'miniatura'), motorQueAtende('nano-banana-3', 'imagem'), motorQueAtende('ideogram', 'miniatura')]).toEqual(['ideogram', 'grok-image', 'ideogram'])
    // (quem já tinha o pedido montado também vai direto, e fica sabendo por quê)
    const y = await pedir(json({ ficha: 'F' }), [imagem('image/png', '0.03')])
    expect([y.motores, y.aviso, y.b?.type]).toEqual([['ideogram'], ['ideogram', FATURAMENTO], 'image/png'])
  })
})

describe('os motores', () => {
  const guarda = (dados: Record<string, string>) =>
    vi.stubGlobal('localStorage', { getItem: (k: string) => dados[k] ?? null, setItem: (k: string, v: string) => void (dados[k] = v) })

  it('o Nano Banana 3 é o padrão das imagens, mesmo para quem já tinha escolhido outro antes dele', () => {
    guarda({ 'edv-motor-imagem': 'grok-image', 'edv-motor-miniatura': 'ideogram', 'edv-motor-video': 'seedance-2-5' })
    expect([motorGuardado('imagem'), motorGuardado('miniatura'), motorGuardado('video')]).toEqual(['nano-banana-3', 'nano-banana-3', 'seedance-2-5'])
    guardarMotor('imagem', 'grok-image')
    expect([motorGuardado('imagem'), motorGuardado('miniatura')]).toEqual(['grok-image', 'nano-banana-3'])
  })
  it('um motor de vídeo guardado para imagem (ou que não existe mais) volta ao padrão', () => {
    guarda({ 'edv-motor-imagem-2': 'kling-3-turbo', 'edv-motor-video': 'sumiu' })
    expect([motorGuardado('imagem'), motorGuardado('video')]).toEqual(['nano-banana-3', 'kling-3-turbo'])
  })
  it('quem não é administrador não vê nem escolhe o motor: vale sempre o padrão', () => {
    guarda({ 'edv-motor-imagem-2': 'grok-image', 'edv-motor-miniatura-2': 'ideogram', 'edv-motor-video': 'seedance-2-5' })
    const quais = () => (['imagem', 'miniatura', 'video'] as const).map(motorGuardado)
    expect(quais()).toEqual(['grok-image', 'ideogram', 'seedance-2-5'])
    marcarAdmin(false)
    expect(quais()).toEqual([MOTOR_PADRAO.imagem, MOTOR_PADRAO.miniatura, MOTOR_PADRAO.video])
  })
  it('a lista: ids únicos, padrões do tipo certo, e o da miniatura usa o quadro', () => {
    expect(new Set(MOTORES_IA.map((m) => m.id)).size).toBe(MOTORES_IA.length)
    expect(motorIA(MOTOR_PADRAO.miniatura)).toMatchObject({ tipo: 'imagem', edita: true })
    expect(motorIA(MOTOR_PADRAO.imagem)?.tipo).toBe('imagem')
    expect(motorIA(MOTOR_PADRAO.video)?.tipo).toBe('video')
  })
  it('duração, preço e espera', () => {
    const kling = motorIA('kling-2-6')!
    expect([3, 7, 8, 30].map((d) => duracaoDoMotor(kling, d))).toEqual([5, 5, 10, 10])
    expect(usdMotor(kling, 8)).toBeCloseTo(0.523)
    expect(usdMotor(motorIA('nano-banana-3')!, 8)).toBe(0.066)
    expect([esperaDoMotor('nano-banana-3'), esperaDoMotor('muse-image'), esperaDoMotor('kling-2-6', 5)]).toEqual([25, 15, 85])
  })
})
