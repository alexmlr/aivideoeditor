// Gerar imagem e vídeo com IA: por onde vai cada motor (Google direto ou Higgsfield), o que cada erro diz sobre a cobrança e o
// motor padrão de cada tarefa.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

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

const { ErroGeracao, gerarMidia } = await import('./gerarIA')
const { duracaoDoMotor, esperaDoMotor, guardarMotor, MOTOR_PADRAO, motorGuardado, motorIA, MOTORES_IA, usdMotor } = await import('./motoresIA')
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
