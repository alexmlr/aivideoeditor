// Saldo para o uso de IA no editor: quanto a organização que paga tem agora e quantos créditos vale US$ 1 de custo
// (função creditos_disponiveis). A estimativa dos botões vira créditos com essa taxa.
// O bloqueio de verdade é no servidor (as funções de IA conferem o saldo antes de chamar a IA); aqui é só o aviso.
import { useEffect } from 'react'
import { create } from 'zustand'
import { useAuth } from '../auth/AuthProvider'
import { supabase } from './supabase'

export interface CreditosIA {
  organizacao: string | null
  saldo: number
  /** Créditos descontados por US$ 1 de custo real da IA. */
  creditos_por_dolar: number
}

const useLoja = create<{ de: string | null; dados: CreditosIA | null; lidoEm: number; lendo: boolean }>(() => ({
  de: null,
  dados: null,
  lidoEm: 0,
  lendo: false,
}))

/** Relê o saldo (depois de um uso de IA, por exemplo). */
export async function recarregarCreditosIA() {
  const { de, lendo } = useLoja.getState()
  if (!de || lendo) return
  useLoja.setState({ lendo: true })
  try {
    const { data, error } = await supabase.rpc('creditos_disponiveis')
    if (error) throw error
    const d = data as CreditosIA
    useLoja.setState({ dados: { organizacao: d.organizacao, saldo: Number(d.saldo) || 0, creditos_por_dolar: Number(d.creditos_por_dolar) || 0 } })
  } catch {
    // sem a leitura, a estimativa em créditos só não aparece
  } finally {
    useLoja.setState({ lendo: false, lidoEm: Date.now() })
  }
}

/** Intervalo entre leituras enquanto há uma estimativa na tela (o saldo cai a cada uso). */
const INTERVALO = 20000

let montados = 0
let relogio: ReturnType<typeof setInterval> | null = null
const aoVoltar = () => {
  if (document.visibilityState === 'visible') recarregarCreditosIA()
}

/** Saldo e taxa, compartilhados entre todas as estimativas da tela; relê a cada 20 s e ao voltar para a aba. */
export function useCreditosIA(ativo = true): CreditosIA | null {
  const usuario = useAuth().session?.user.id ?? null
  const { de, dados } = useLoja()
  useEffect(() => {
    if (!ativo || !usuario) return
    if (useLoja.getState().de !== usuario) useLoja.setState({ de: usuario, dados: null, lidoEm: 0 })
    if (Date.now() - useLoja.getState().lidoEm > 5000) recarregarCreditosIA()
    montados++
    if (!relogio) {
      relogio = setInterval(recarregarCreditosIA, INTERVALO)
      document.addEventListener('visibilitychange', aoVoltar)
    }
    return () => {
      montados--
      if (montados <= 0 && relogio) {
        clearInterval(relogio)
        relogio = null
        document.removeEventListener('visibilitychange', aoVoltar)
      }
    }
  }, [ativo, usuario])
  return ativo && de === usuario ? dados : null
}

/** Créditos que um custo em dólares deve descontar, arredondado para cima (estimativa). */
export function creditosDoCusto(usd: number, porDolar: number): number {
  if (!(usd > 0) || !(porDolar > 0)) return 0
  return Math.max(1, Math.ceil(usd * porDolar))
}

/** "1 crédito", "17 créditos", "1.250 créditos". */
export function textoCreditos(n: number): string {
  return n.toLocaleString('pt-BR', { maximumFractionDigits: 0 }) + (n === 1 ? ' crédito' : ' créditos')
}
