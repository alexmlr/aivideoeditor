// Custo real de uma chamada à IA, em dólares, calculado com o uso que a própria API devolve na resposta.
// Anthropic: tokens de cada tentativa (usage.iterations, quando um modelo reserva assume) × preço do modelo.
// OpenRouter: o valor cobrado vem pronto em usage.cost (pedido com usage: { include: true }).
// Por enquanto o custo só vai na resposta para administradores; para os usuários, créditos na etapa de cobrança.

/** US$ por milhão de tokens: [entrada, saída]. Leitura de cache = 5% da entrada; gravação de cache = 125%. */
const PRECO: Record<string, [number, number]> = {
  'claude-opus-5-5': [4, 20],
  'claude-opus-5': [5, 25],
  'claude-opus-4-8': [5, 25],
  'claude-opus-4-7': [5, 25],
  'claude-opus-4-6': [5, 25],
  'claude-sonnet-5-5': [2, 10],
  'claude-sonnet-5': [2, 10],
  'claude-sonnet-4-6': [3, 15],
  'claude-haiku-5-5': [0.1, 0.5],
  'claude-fable-5-2': [8, 40],
  'claude-fable-5-1': [10, 50],
  'claude-fable-5': [10, 50],
}
/** Modelo que as funções pedem; vale também quando a resposta não diz o modelo. */
const PADRAO = 'claude-opus-5-5'

export interface Uso {
  model?: string
  input_tokens?: number
  output_tokens?: number
  cache_creation_input_tokens?: number
  cache_read_input_tokens?: number
  iterations?: Uso[]
}

const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0)

/** Preço do modelo (aceita o id com data no fim, como "claude-opus-4-8-20260101"). */
function preco(modelo?: string): [number, number] {
  const m = String(modelo || '').replace(/^anthropic\//, '').replace(/\./g, '-')
  if (PRECO[m]) return PRECO[m]
  const base = Object.keys(PRECO)
    .filter((k) => m.startsWith(k + '-'))
    .sort((a, b) => b.length - a.length)[0]
  return PRECO[base || PADRAO]
}

function umaTentativa(u: Uso, modelo?: string): number {
  const [e, s] = preco(u.model || modelo)
  return (
    (n(u.input_tokens) * e + n(u.cache_creation_input_tokens) * e * 1.25 + n(u.cache_read_input_tokens) * e * 0.05 + n(u.output_tokens) * s) / 1e6
  )
}

/** Custo de uma mensagem da Anthropic (soma as tentativas quando houve modelo reserva). */
export function custoAnthropic(m: { model?: string; usage?: Uso } | null | undefined): number {
  const u = m?.usage
  if (!u) return 0
  if (Array.isArray(u.iterations) && u.iterations.length) return u.iterations.reduce((a, it) => a + umaTentativa(it, m?.model), 0)
  return umaTentativa(u, m?.model)
}

/** Custo de uma chamada pelo OpenRouter: usa o valor cobrado; sem ele, os tokens × preço do Claude Opus 5.5. */
export function custoOpenRouter(usage: { cost?: number; prompt_tokens?: number; completion_tokens?: number } | null | undefined): number {
  if (!usage) return 0
  if (typeof usage.cost === 'number' && Number.isFinite(usage.cost)) return Math.max(0, usage.cost)
  const [e, s] = PRECO[PADRAO]
  return (n(usage.prompt_tokens) * e + n(usage.completion_tokens) * s) / 1e6
}
