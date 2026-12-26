// Troca de plano: a assinatura anterior (ou uma troca agendada antes) precisa parar de cobrar no gateway.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { clienteAsaas } from './asaas.ts'
import { credenciais } from './gateways.ts'
import { clienteStripe } from './stripe.ts'

export interface Substituida {
  gateway: 'asaas' | 'stripe'
  gateway_assinatura: string
}

/** Cancela no gateway. Falha não interrompe a troca, mas fica no log: a cobrança antiga continuaria. */
export async function encerrarNoGateway(servico: SupabaseClient, lista: Substituida[] | null | undefined) {
  for (const s of lista ?? []) {
    try {
      const c = await credenciais(servico, s.gateway)
      if (!c) throw new Error('gateway desconectado')
      if (s.gateway === 'asaas') await clienteAsaas(c)(`/subscriptions/${s.gateway_assinatura}`, 'DELETE')
      else await clienteStripe(c.chave).subscriptions.cancel(s.gateway_assinatura)
    } catch (e) {
      console.error('ASSINATURA ANTIGA NÃO CANCELADA NO GATEWAY', s.gateway, s.gateway_assinatura, String(e))
    }
  }
}
