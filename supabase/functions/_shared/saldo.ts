// Conferência de saldo antes de chamar a IA: sem créditos, a função responde 402 e a IA não é chamada.
// O desconto em si é feito pelo banco quando o uso é gravado em consumo_ia (gatilho, pelo custo real); como o custo
// só se sabe depois da resposta, aqui basta ter saldo. Se o uso custar mais do que sobrou, sai o que houver.
// O administrador não é bloqueado (testes da equipe). Se a conferência falhar, o pedido segue (vai para o log):
// uma falha do banco aqui não pode travar quem está editando.

/** Corpo do 402 que o editor mostra (as funções devolvem { erro, codigo }). */
export interface SemSaldo {
  erro: string
  codigo: 'sem_saldo'
  saldo: number
}

/** Devolve o corpo do erro quando não há saldo, ou null quando pode seguir. */
export async function conferirSaldo(
  // deno-lint-ignore no-explicit-any
  servico: any,
  usuario: string,
  papel: string | null | undefined,
): Promise<SemSaldo | null> {
  if (papel === 'admin') return null
  try {
    const { data, error } = await servico.rpc('creditos_conferir', { p_usuario: usuario, p_custo_usd: 0 })
    if (error) throw error
    if (data?.ok) return null
    const saldo = Number(data?.saldo) || 0
    return {
      erro: 'Você está sem créditos para usar a IA. Veja os planos na tela Assinatura.',
      codigo: 'sem_saldo',
      saldo,
    }
  } catch (e) {
    console.error('saldo', e)
    return null
  }
}

// ---------- pedido à IA: limite por conta e reserva de créditos (ia_pedir) ----------
// pedirIA vai antes de cada chamada paga; comPedidos, em volta do Deno.serve, libera a reserva quando a função responde.
// Resposta em fluxo, que só cobra no fim: segurarReserva antes, e o liberar que ela devolve depois de registrar.

interface Aberto {
  liberar: () => Promise<void>
  segurar: boolean
}
const abertos = new WeakMap<Request, Aberto>()

export interface Barrado {
  status: 402 | 429
  corpo: { erro: string; codigo: 'sem_saldo' | 'limite'; saldo?: number }
}

const emCreditos = (v: unknown) => (Number(v) || 0).toLocaleString('pt-BR', { maximumFractionDigits: 0 })

/** Devolve o que responder quando o pedido não pode seguir, ou null. custoUsd nulo = estimativa da tabela ia_custos. */
export async function pedirIA(
  req: Request,
  // deno-lint-ignore no-explicit-any
  servico: any,
  usuario: string,
  papel: string | null | undefined,
  funcao: string,
  custoUsd: number | null = null,
): Promise<Barrado | null> {
  if (papel === 'admin') return null
  try {
    const { data, error } = await servico.rpc('ia_pedir', { p_usuario: usuario, p_funcao: funcao, p_custo_usd: custoUsd })
    if (error) throw error
    if (data?.ok) {
      abertos.set(req, {
        segurar: false,
        liberar: async () => {
          const { error: e } = await servico.rpc('ia_concluir', { p_id: data.id })
          if (e) console.error('pedido', e.message)
        },
      })
      return null
    }
    if (data?.motivo === 'saldo') {
      const saldo = Number(data.saldo) || 0
      const erro = saldo >= 1
        ? `Seus créditos não cobrem este pedido: ele usa cerca de ${emCreditos(data.precisa)} e você tem ${emCreditos(saldo)} livres. Veja os planos na tela Assinatura.`
        : 'Você está sem créditos para usar a IA. Veja os planos na tela Assinatura.'
      return { status: 402, corpo: { erro, codigo: 'sem_saldo', saldo } }
    }
    const erro = data?.motivo === 'dia'
      ? 'Você chegou ao limite de pedidos à IA em 24 horas. Tente de novo mais tarde.'
      : 'Muitos pedidos seguidos. Espere um minuto e tente de novo.'
    return { status: 429, corpo: { erro, codigo: 'limite' } }
  } catch (e) {
    // uma falha do banco aqui não pode travar quem está editando
    console.error('pedido', e)
    return null
  }
}

/** Para a resposta em fluxo: a reserva fica até chamar a função devolvida. */
export function segurarReserva(req: Request): () => Promise<void> {
  const a = abertos.get(req)
  if (!a) return async () => {}
  a.segurar = true
  return a.liberar
}

export function comPedidos(funcao: (req: Request) => Promise<Response>) {
  return async (req: Request) => {
    try {
      return await funcao(req)
    } finally {
      const a = abertos.get(req)
      if (a && !a.segurar) await a.liberar()
    }
  }
}
