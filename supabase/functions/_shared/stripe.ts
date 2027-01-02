// Stripe, o gateway principal (reais no Brasil, dólar fora). A chave e o "signing secret" do webhook vêm da conexão feita na tela
// "Chaves das APIs" (_shared/gateways.ts). A chave de teste (sk_test_…) e a de produção (sk_live_…) usam o mesmo código.
import Stripe from 'npm:stripe@17'

// fetch em vez do cliente http do Node (Deno)
export const clienteStripe = (chave: string) => new Stripe(chave, { httpClient: Stripe.createFetchHttpClient() })
export const cripto = Stripe.createSubtleCryptoProvider()

type Obj = Record<string, unknown>

// A partir da versão 2025-03-31 da API, a fatura passou a trazer a assinatura em parent.subscription_details.
// O webhook chega na versão escolhida no painel do Stripe, então as duas formas são aceitas.
export function assinaturaDaFatura(inv: Obj): { id: string | null; metadata: Obj } {
  const det = ((inv.parent as Obj | undefined)?.subscription_details ?? inv.subscription_details) as Obj | undefined
  const sub = (det?.subscription ?? inv.subscription) as string | Obj | undefined
  const id = typeof sub === 'string' ? sub : ((sub as Obj | undefined)?.id as string | undefined) ?? null
  return { id, metadata: (det?.metadata as Obj | undefined) ?? {} }
}

/** Fim do período coberto pela fatura (o maior entre as linhas), em ISO. */
export function fimDoPeriodo(inv: Obj): string | null {
  const linhas = ((inv.lines as Obj | undefined)?.data as Obj[] | undefined) ?? []
  let fim = 0
  for (const l of linhas) fim = Math.max(fim, Number((l.period as Obj | undefined)?.end ?? 0))
  if (!fim) fim = Number(inv.period_end ?? 0)
  return fim ? new Date(fim * 1000).toISOString() : null
}
