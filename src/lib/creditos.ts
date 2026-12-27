// Créditos: carteira de cada organização (tabelas creditos_lotes e creditos_movimentos). O banco lança as
// renovações e expirações pendentes sempre que o saldo é lido (função creditos_saldo).
// O uso de IA desconta na hora em que o consumo é gravado (consumo_ia), pelo custo real: ver cobranca_ia.sql.
// O saldo tem duas casas decimais; a tela mostra arredondado (numero) e o extrato, com as casas (numeroExato).
import { useEffect } from 'react'
import { create } from 'zustand'
import { useAuth } from '../auth/AuthProvider'
import { supabase } from './supabase'

/** Saldo de uma organização, como a função creditos_saldo devolve. */
export interface SaldoOrg {
  id: string
  tipo: 'individual' | 'corporativo'
  nome: string | null
  /** É a organização que paga o uso de IA de quem perguntou. */
  cobra?: boolean
  /** O que dá para usar agora. */
  restante: number
  /** O que entrou e ainda vale: a base do medidor. */
  total: number
  plano: number
  bonus: number
  manual: number
  /** Créditos por mês da assinatura ativa; null sem assinatura. */
  creditos_mes: number | null
  /** Quando o mês do plano termina e os créditos renovam; null sem assinatura. */
  renova_em: string | null
  manual_expira_em: string | null
}

export interface Saldo {
  restante: number
  total: number
}

export interface Movimento {
  id: number
  criado_em: string
  tipo: 'entrada' | 'uso' | 'expiracao' | 'ajuste'
  origem: 'plano' | 'bonus' | 'manual' | 'compra' | null
  quantidade: number
  descricao: string | null
  autor_id: string | null
}

export const ORIGENS = { plano: 'Plano', bonus: 'Bônus', manual: 'Lançamento do admin', compra: 'Compra avulsa' } as const

export async function lerSaldos(organizacao?: string): Promise<SaldoOrg[]> {
  const { data, error } = await supabase.rpc('creditos_saldo', organizacao ? { p_organizacao: organizacao } : {})
  if (error) throw new Error(error.message)
  return data as SaldoOrg[]
}

/** A organização que o medidor mostra: a que paga o uso de IA; sem ela, a empresa; senão, a conta individual. */
export function principal(saldos: SaldoOrg[]): SaldoOrg | null {
  return saldos.find((s) => s.cobra) ?? saldos.find((s) => s.tipo === 'corporativo') ?? saldos.find((s) => s.tipo === 'individual') ?? null
}

const useSaldos = create<{ de: string | null; saldos: SaldoOrg[] | null; lidoEm: number }>(() => ({ de: null, saldos: null, lidoEm: 0 }))

/** Relê o saldo (por exemplo, depois de um lançamento). */
export async function recarregarSaldo() {
  const de = useSaldos.getState().de
  if (!de) return
  try {
    useSaldos.setState({ saldos: await lerSaldos(), lidoEm: Date.now() })
  } catch {
    // sem saldo, o medidor só não aparece
  }
}

/** Saldos das organizações do usuário. Lê no máximo a cada 30 segundos, compartilhado entre os componentes. */
export function useSaldosOrgs(): SaldoOrg[] | null {
  const { session } = useAuth()
  const usuario = session?.user.id ?? null
  const { de, saldos, lidoEm } = useSaldos()
  useEffect(() => {
    if (!usuario) return
    if (de !== usuario) useSaldos.setState({ de: usuario, saldos: null, lidoEm: 0 })
    else if (Date.now() - lidoEm < 30000) return
    useSaldos.setState({ lidoEm: Date.now() })
    recarregarSaldo()
  }, [usuario, de, lidoEm])
  return de === usuario ? saldos : null
}

/** Saldo da organização principal; null sem créditos (sem plano e sem lançamentos). */
export function useSaldo(): (Saldo & { org: SaldoOrg }) | null {
  const org = principal(useSaldosOrgs() ?? [])
  if (!org || org.total <= 0) return null
  return { restante: org.restante, total: org.total, org }
}

/** Abaixo desta parte dos créditos do mês, o app avisa que o saldo está acabando. */
export const SALDO_BAIXO = 0.2

/** 'zero' = sem créditos para usar a IA; 'baixo' = acabando; null = sem aviso. Sem assinatura, a base é o que entrou
 *  e ainda vale. */
export function nivelSaldo(s: Pick<SaldoOrg, 'restante' | 'total' | 'creditos_mes'> | null): 'zero' | 'baixo' | null {
  if (!s) return null
  if (s.restante <= 0) return 'zero'
  const base = s.creditos_mes || s.total
  return s.restante < base * SALDO_BAIXO ? 'baixo' : null
}

/** Aviso de saldo da organização que paga o uso de IA. O admin não é bloqueado: sem plano nem créditos, não vê aviso. */
export function useAvisoSaldo() {
  const { perfil } = useAuth()
  const org = principal(useSaldosOrgs() ?? [])
  if (!org || (perfil?.role === 'admin' && !org.creditos_mes && org.total <= 0)) return null
  const nivel = nivelSaldo(org)
  return nivel ? { nivel, org } : null
}

/** Porcentagem restante de 0 a 100, ou null sem saldo. */
export function pctRestante(s: Saldo | null): number | null {
  if (!s || s.total <= 0) return null
  return Math.max(0, Math.min(100, Math.round((s.restante / s.total) * 100)))
}

/** Créditos arredondados, para o saldo e os totais. */
export const numero = (n: number) => Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 0 })
/** Créditos com até duas casas, para o extrato (um uso pequeno pode valer 1,72). */
export const numeroExato = (n: number) => Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 2 })
export const dataCurta = (d: string) => new Date(d).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
