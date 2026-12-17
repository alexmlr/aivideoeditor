// Grava cada chamada paga à IA em public.consumo_ia (base do Analytics e, depois, dos créditos).
// Uma falha aqui só vai para o log: nunca pode derrubar o pedido de quem está editando.
import type { Uso } from './custo.ts'

/** Soma das chamadas à IA de um pedido. */
export interface Gasto {
  usd: number
  modelo?: string
  entrada: number
  saida: number
}
export const semGasto = (): Gasto => ({ usd: 0, entrada: 0, saida: 0 })

const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0)

/** Soma uma mensagem da Anthropic (todas as tentativas, quando um modelo reserva assumiu). */
export function somarAnthropic(g: Gasto, m: { model?: string; usage?: Uso } | null | undefined, usd: number) {
  const u = m?.usage
  if (!u) return
  g.usd += usd
  g.modelo = m?.model ?? g.modelo
  for (const t of Array.isArray(u.iterations) && u.iterations.length ? u.iterations : [u]) {
    g.entrada += n(t.input_tokens) + n(t.cache_creation_input_tokens) + n(t.cache_read_input_tokens)
    g.saida += n(t.output_tokens)
  }
}

export function somarOpenRouter(g: Gasto, modelo: string, u: { prompt_tokens?: number; completion_tokens?: number } | null | undefined, usd: number) {
  if (!u) return
  g.usd += usd
  g.modelo = modelo
  g.entrada += n(u.prompt_tokens)
  g.saida += n(u.completion_tokens)
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** `corpo` é o pedido do navegador, que traz `projeto` e `projeto_nome` (src/editor/consumo.ts). */
export async function registrarConsumo(
  // deno-lint-ignore no-explicit-any
  servico: any,
  usuario: string,
  corpo: Record<string, unknown>,
  etapa: 'decupagem' | 'insert' | 'motion',
  g: Gasto,
  ok: boolean,
) {
  if (!(g.usd > 0)) return
  try {
    const { error } = await servico.from('consumo_ia').insert({
      usuario_id: usuario,
      projeto: UUID.test(String(corpo.projeto ?? '')) ? corpo.projeto : null,
      projeto_nome: String(corpo.projeto_nome ?? '').slice(0, 200) || null,
      etapa,
      modelo: g.modelo ?? null,
      tokens_entrada: Math.round(g.entrada),
      tokens_saida: Math.round(g.saida),
      custo_usd: g.usd,
      ok,
    })
    if (error) console.error('consumo', error.message)
  } catch (e) {
    console.error('consumo', e)
  }
}
