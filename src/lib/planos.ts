// Planos que a plataforma vende (tabela public.planos). Valores em centavos de real.

export interface Plano {
  id: string
  nome: string
  descricao: string | null
  tipo: 'individual' | 'corporativo'
  preco_mensal: number
  /** Total por ano; null = sem opção anual. */
  preco_anual: number | null
  /** Por mês, para a organização inteira. */
  creditos: number
  /** Só na primeira compra. */
  bonus_creditos: number
  /** Total de usuários, com o gestor (1 no individual). */
  vagas: number
  /** Por mês e por usuário além das vagas; null = não vende. */
  preco_vaga_extra: number | null
  /** Preços em centavos de dólar, para clientes de fora do Brasil; null = não vendido fora. */
  preco_mensal_usd?: number | null
  preco_anual_usd?: number | null
  preco_vaga_extra_usd?: number | null
  a_venda: boolean
}

/** BRL: clientes do Brasil. USD: clientes de fora. Os dois pagam pelo Stripe. */
export type Moeda = 'BRL' | 'USD'

/** Centavos de dólar → "US$ 9.90". */
export const dolares = (centavos: number) =>
  (centavos < 0 ? '− ' : '') + 'US$ ' + (Math.abs(centavos) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const valorEm = (moeda: Moeda, centavos: number) => (moeda === 'USD' ? dolares(centavos) : reais(centavos))

/** Os preços do plano na moeda; mensal null = o plano não é vendido nessa moeda. */
export function precosEm(p: Plano, moeda: Moeda) {
  return moeda === 'USD'
    ? { mensal: p.preco_mensal_usd ?? null, anual: p.preco_anual_usd ?? null, extra: p.preco_vaga_extra_usd ?? null }
    : { mensal: p.preco_mensal, anual: p.preco_anual, extra: p.preco_vaga_extra }
}

/** Centavos → "R$ 49,90" (ou "− R$ 49,90"). */
export const reais = (centavos: number) =>
  (centavos < 0 ? '− ' : '') + 'R$ ' + (Math.abs(centavos) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** Centavos → texto do campo ("49,90"); vazio quando não há valor. */
export const paraCampo = (centavos: number | null) => (centavos == null ? '' : (centavos / 100).toFixed(2).replace('.', ','))

/**
 * Texto digitado → centavos; null se não for um valor. Aceita "49", "49,9", "R$ 1.234,56" e "49.90"
 * (ponto seguido de 3 dígitos é separador de milhar: "1.234" = mil duzentos e trinta e quatro).
 */
export function paraCentavos(texto: string): number | null {
  let t = texto.replace(/R\$|\s/g, '')
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t)) t = t.replaceAll('.', '')
  if (!/^\d+([.,]\d{1,2})?$/.test(t)) return null
  return Math.round(Number(t.replace(',', '.')) * 100)
}

/** Desconto do anual sobre 12 mensalidades, em % inteira; 0 quando não há vantagem. */
export function descontoAnual(p: Pick<Plano, 'preco_mensal' | 'preco_anual'>): number {
  if (p.preco_anual == null || p.preco_mensal <= 0) return 0
  return Math.max(0, Math.round((1 - p.preco_anual / (p.preco_mensal * 12)) * 100))
}

export type Ciclo = 'mensal' | 'anual'

/** Assinatura ativa (tabela public.assinaturas), com o que foi contratado. */
export interface Assinatura {
  id: string
  organizacao_id: string
  plano_id: string
  ciclo: Ciclo
  /** Centavos por ciclo, com os usuários extras. Zero = cortesia. */
  preco: number
  /** Receita mensal equivalente (anual ÷ 12). */
  mrr: number
  creditos: number
  usuarios: number
  inicio: string
  plano: { nome: string }
}

export interface EventoAssinatura {
  id: number
  criado_em: string
  tipo: 'nova' | 'retorno' | 'expansao' | 'contracao' | 'troca' | 'cancelamento'
  plano_antes: string | null
  plano_antes_nome: string | null
  plano_depois: string | null
  plano_depois_nome: string | null
  ciclo_antes: Ciclo | null
  ciclo_depois: Ciclo | null
  mrr_antes: number
  mrr_depois: number
  motivo: string | null
}

/** Preço de tabela por ciclo, com os usuários além dos incluídos no plano (o banco calcula igual: checkout_criar). */
export function precoTabela(p: Plano, ciclo: Ciclo, usuarios: number, moeda: Moeda = 'BRL'): number {
  const { mensal, anual, extra } = precosEm(p, moeda)
  const m = mensal ?? 0
  const extras = Math.max(0, usuarios - p.vagas) * (extra ?? 0)
  return ciclo === 'anual' ? (anual ?? m * 12) + extras * 12 : m + extras
}

/** Uma linha do histórico, em linguagem simples. */
export function descreverEvento(e: EventoAssinatura): string {
  const porMes = (v: number) => (v ? `${reais(v)} por mês` : 'cortesia')
  if (e.tipo === 'cancelamento') return `Cancelou o ${e.plano_antes_nome} (${porMes(e.mrr_antes)})`
  const depois = `${e.plano_depois_nome} ${e.ciclo_depois}`
  if (e.tipo === 'nova') return `Assinou o ${depois} (${porMes(e.mrr_depois)})`
  if (e.tipo === 'retorno') return `Voltou a assinar, no ${depois} (${porMes(e.mrr_depois)})`
  const valores = e.mrr_antes === e.mrr_depois ? `segue em ${porMes(e.mrr_depois)}` : `de ${porMes(e.mrr_antes)} para ${porMes(e.mrr_depois)}`
  if (e.plano_antes !== e.plano_depois) return `Mudou do ${e.plano_antes_nome} para o ${depois}: ${valores}`
  if (e.ciclo_antes !== e.ciclo_depois) return `Passou do ${e.ciclo_antes} para o ${e.ciclo_depois}: ${valores}`
  return `Ajuste no ${e.plano_depois_nome}: ${valores}`
}
