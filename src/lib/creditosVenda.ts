// Créditos avulsos: o gestor compra créditos a mais, por um valor digitado ou por um botão pronto. Preço, botões,
// limites e validade vêm de creditos_venda_config (admin, tela Planos). A compra passa pela Edge Function "pagamento".
import { FunctionsHttpError } from '@supabase/supabase-js'
import type { Moeda } from './planos'
import { supabase } from './supabase'

export interface ConfigVenda {
  ativo: boolean
  preco_brl: number
  preco_usd: number | null
  botoes_brl: number[]
  botoes_usd: number[]
  minimo_brl: number
  minimo_usd: number
  maximo: number
  validade_meses: number | null
}

export interface Compra {
  id: string
  criado_em: string
  moeda: Moeda
  /** Em centavos. */
  valor: number
  creditos: number
  situacao: 'aberto' | 'pago' | 'cancelado' | 'estornado'
  url: string | null
}

/** Créditos que um valor em centavos compra. Igual a creditos_compra_criar (banco). */
export function creditosPorValor(centavos: number, precoCredito: number): number {
  return precoCredito > 0 ? Math.floor(centavos / 100 / precoCredito + 1e-9) : 0
}

/** "20", "20,50" ou "1.234,5" → centavos; null se não for um valor. */
export function lerValor(texto: string): number | null {
  const t = texto.trim().replace(/\s|R\$|US\$/g, '')
  if (!/^(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$/.test(t)) return null
  return Math.round(Number(t.replace(/\./g, '').replace(',', '.')) * 100)
}

export async function lerConfigVenda(): Promise<ConfigVenda> {
  const { data, error } = await supabase.from('creditos_venda_config')
    .select('ativo, preco_brl, preco_usd, botoes_brl, botoes_usd, minimo_brl, minimo_usd, maximo, validade_meses').single()
  if (error) throw error
  return data as ConfigVenda
}

export async function lerCompras(organizacao: string): Promise<Compra[]> {
  const { data, error } = await supabase.from('creditos_compras')
    .select('id, criado_em, moeda, valor, creditos, situacao, url')
    .eq('organizacao_id', organizacao).neq('situacao', 'cancelado')
    .order('criado_em', { ascending: false }).limit(12)
  if (error) throw error
  return (data ?? []) as Compra[]
}

/** Abre o pagamento de uma compra de créditos e devolve o endereço para onde mandar o cliente. */
export async function comprarCreditos(organizacao: string, centavos: number, moeda: Moeda, documento?: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke('pagamento', {
    body: { acao: 'creditos', organizacao, valor: centavos, pais: moeda === 'BRL' ? 'BR' : 'XX', documento },
  })
  if (error) {
    let msg = 'Não foi possível falar com o pagamento. Tente de novo.'
    if (error instanceof FunctionsHttpError) {
      try {
        msg = (await error.context.json()).erro ?? msg
      } catch {
        // resposta sem JSON
      }
    }
    throw new Error(msg)
  }
  return (data as { url: string }).url
}
