// Saldo de créditos do usuário, para o mostrador no avatar e no painel.
// A cobrança e o controle de uso ainda não existem: por enquanto não há saldo (null).
// Quando existirem, este hook passa a ler o saldo do Supabase e o resto do app não muda.

export interface Saldo {
  restante: number
  total: number
}

export function useSaldo(): Saldo | null {
  return null
}

/** Porcentagem restante de 0 a 100, ou null sem saldo. */
export function pctRestante(s: Saldo | null): number | null {
  if (!s || s.total <= 0) return null
  return Math.max(0, Math.min(100, Math.round((s.restante / s.total) * 100)))
}
