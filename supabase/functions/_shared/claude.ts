// O Claude das funções do editor: este é o único lugar que diz qual é o modelo e como o pedido vai. Sempre direto na API da Anthropic, com a chave do
// Vault. Trocar de modelo = mudar MODELOS (e a linha dele em custo.ts) e publicar de novo as funções que o usam.
import Anthropic from 'npm:@anthropic-ai/sdk'
import { somarAnthropic, type Gasto } from './consumo.ts'
import { custoAnthropic, type Uso } from './custo.ts'

/** O principal e o de reserva. O Opus 5.6 só atende contas em que a Anthropic guarda os dados por 30 dias: numa sem isso, ele recusa o pedido sem
 *  cobrar nada, e o 5.5 responde no lugar. Os dois custam o mesmo. */
export const MODELOS = ['claude-opus-5-6', 'claude-opus-5-5']

export interface Mensagem {
  stop_reason: string | null
  model?: string
  usage?: Uso
  content: { type: string; text?: string }[]
}
export interface Pergunta {
  system: unknown
  user: unknown
  /** O formato da resposta (JSON Schema). */
  schema: unknown
  effort: 'low' | 'medium' | 'high'
  max_tokens: number
}

/** O pedido, para o modelo `i` de MODELOS. Quando ele se recusa a responder, a Anthropic passa a pergunta a outro sozinha (fallbacks). */
export const pedidoClaude = ({ system, user, schema, effort, max_tokens }: Pergunta, i = 0) => ({
  model: MODELOS[i],
  max_tokens,
  system,
  messages: [{ role: 'user', content: user }],
  output_config: { effort, format: { type: 'json_schema', schema } },
  betas: ['server-side-fallback-2026-07-01'],
  fallbacks: 'default',
})
/** O modelo não atende esta conta, ou não aceita o pedido: vale tentar o de reserva. */
export const naoAtende = (e: unknown) => e instanceof Anthropic.APIError && !(e instanceof Anthropic.AuthenticationError) && [400, 403, 404].includes(e.status ?? 0)
/** A resposta saiu fora do formato pedido: não serve, nem em parte. */
export const foraDoFormato = (m: { stop_reason: string | null }) => m.stop_reason === 'schema_enforcement_failed'

/** O custo de uma resposta (US$). A tabela de preços (custo.ts) ainda não tem o Opus 5.6 e o cobraria como o Opus 5, 25% mais caro: aqui ele entra pelo
 *  preço do 5.5, que é o mesmo. */
export function custoClaude({ model, usage }: { model?: string; usage?: Uso }): number {
  const de = (m?: string) => (m?.startsWith(MODELOS[0]) ? MODELOS[1] : m)
  return custoAnthropic({ model: de(model), usage: usage && { ...usage, model: de(usage.model), iterations: usage.iterations?.map((u) => ({ ...u, model: de(u.model) })) } })
}

/** Pergunta ao Claude e soma o custo em `gasto`. Uma resposta fora do formato é pedida de novo, até `vezes` no total (1 = quem chama já repete). */
export async function perguntarClaude(chave: string, p: Pergunta, gasto: Gasto, vezes = 2): Promise<Mensagem> {
  const cliente = new Anthropic({ apiKey: chave })
  let [i, vez] = [0, 1]
  for (;;) {
    try {
      const m = (await cliente.beta.messages.create(pedidoClaude(p, i) as never)) as unknown as Mensagem
      somarAnthropic(gasto, m, custoClaude(m))
      if (!foraDoFormato(m) || vez >= vezes) return m
      vez++
    } catch (e) {
      if (!naoAtende(e) || i === MODELOS.length - 1) throw e
      i++
    }
  }
}
/** O texto da resposta. (se outro modelo assumiu no meio, o que veio antes não vale) */
export function textoClaude(m: Mensagem): string {
  if (foraDoFormato(m)) return ''
  return m.content
    .slice(m.content.findLastIndex((b) => b.type === 'fallback') + 1)
    .filter((b) => b.type === 'text')
    .map((b) => b.text ?? '')
    .join('')
}
