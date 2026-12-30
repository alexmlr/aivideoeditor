// Gerar imagem com IA: o pedido que vai para a função (direto no Google) e o que cada erro diz sobre a cobrança.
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

const { ErroGeracao, gerarMidia } = await import('./gerarIA')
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
afterEach(() => vi.unstubAllGlobals())
const cena = { tarefa: 'imagem', formato: '9:16', cena: 'A phone on a desk', estilo: 'realista' } as const

it('um pedido só, direto no Google, e o custo entra no total', async () => {
  responder(imagem('image/jpeg', '0.0576'))
  const b = await gerarMidia(cena)
  expect(b.type).toBe('image/jpeg')
  expect(pedidos).toEqual([{ rota: 'gerar-imagem', corpo: { ...cena, projeto: 'p1', projeto_nome: 'aula.mp4' } }])
  expect(somado.usd).toBe(0.0576)
})

describe('quando não sai', () => {
  const erroDe = (r: Response) => {
    responder(r)
    return gerarMidia(cena).then(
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
