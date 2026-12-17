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
  a_venda: boolean
}

/** Centavos → "R$ 49,90". */
export const reais = (centavos: number) =>
  'R$ ' + (centavos / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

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
