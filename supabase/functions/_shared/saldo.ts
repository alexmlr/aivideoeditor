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
