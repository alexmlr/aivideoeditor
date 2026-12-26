// Credenciais dos gateways, conectadas pela tela "Chaves das APIs" (função "gateways") e guardadas no Vault.

export type Gateway = 'asaas' | 'stripe'
export type Ambiente = 'teste' | 'producao'

export interface Credenciais {
  chave: string
  /** Asaas: o token que vem no cabeçalho dos avisos. Stripe: o "signing secret" do webhook. */
  segredo: string
  ambiente: Ambiente
  webhook_id: string | null
}

/** null = gateway não conectado. */
export async function credenciais(
  // deno-lint-ignore no-explicit-any
  servico: any,
  gateway: Gateway,
): Promise<Credenciais | null> {
  const { data, error } = await servico.rpc('gateway_credenciais', { p_gateway: gateway })
  if (error) throw new Error(error.message)
  return data?.chave ? (data as Credenciais) : null
}
