// Créditos: carteira de cada organização (tabelas creditos_lotes e creditos_movimentos). O banco lança as
// renovações e expirações pendentes sempre que o saldo é lido (função creditos_saldo).
// O uso no editor ainda não desconta: depende de definir o que vale 1 crédito.
import { useEffect } from 'react'
import { create } from 'zustand'
import { useAuth } from '../auth/AuthProvider'
import { supabase } from './supabase'

/** Saldo de uma organização, como a função creditos_saldo devolve. */
export interface SaldoOrg {
  id: string
  tipo: 'individual' | 'corporativo'
  nome: string | null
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
  origem: 'plano' | 'bonus' | 'manual' | null
  quantidade: number
  descricao: string | null
  autor_id: string | null
}

export const ORIGENS = { plano: 'Plano', bonus: 'Bônus', manual: 'Lançamento do admin' } as const

export async function lerSaldos(organizacao?: string): Promise<SaldoOrg[]> {
  const { data, error } = await supabase.rpc('creditos_saldo', organizacao ? { p_organizacao: organizacao } : {})
  if (error) throw new Error(error.message)
  return data as SaldoOrg[]
}

/** A organização que o medidor mostra: a empresa, se a pessoa estiver em uma; senão, a conta individual. */
export function principal(saldos: SaldoOrg[]): SaldoOrg | null {
  return saldos.find((s) => s.tipo === 'corporativo') ?? saldos.find((s) => s.tipo === 'individual') ?? null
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

/** Porcentagem restante de 0 a 100, ou null sem saldo. */
export function pctRestante(s: Saldo | null): number | null {
  if (!s || s.total <= 0) return null
  return Math.max(0, Math.min(100, Math.round((s.restante / s.total) * 100)))
}

export const numero = (n: number) => n.toLocaleString('pt-BR')
export const dataCurta = (d: string) => new Date(d).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
