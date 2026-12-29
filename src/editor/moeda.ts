// O dinheiro como cada um vê: o administrador, o custo real em reais; os outros, os créditos que serão descontados.
import { useMemo } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { textoCreditos, useCreditosIA } from '../lib/creditosIA'
import { paraCima } from './custoEdicao'
import { formatarBRL, PRECOS } from './estimativaIA'

export interface Moeda {
  admin: boolean
  usuario: string
  /** Quanto dela vale US$ 1 (0 = ainda não se sabe). */
  porDolar: number
  /** O saldo da pessoa em US$ (o administrador não tem limite). */
  saldo: number
  txt: (usd: number) => string
  /** Só o número dos créditos (em reais, vai com o R$). */
  num: (usd: number) => string
  /** Para cima, num valor bom de ler. */
  redondo: (usd: number) => number
}

export function useMoeda(ativa = true): Moeda {
  const { perfil, session } = useAuth()
  const admin = perfil?.role === 'admin'
  const cred = useCreditosIA(ativa && !!perfil && !admin)
  const porDolar = admin ? PRECOS.dolar : (cred?.creditos_por_dolar ?? 0)
  const saldo = admin ? Infinity : porDolar > 0 ? Math.max(0, cred?.saldo ?? 0) / porDolar : 0
  const usuario = session?.user.id ?? ''
  return useMemo(() => {
    // (80 créditos em dólares e de volta dão 80,00000001: a folga evita um a mais)
    const creditos = (usd: number) => Math.ceil(usd * porDolar - 1e-6)
    return {
      admin,
      usuario,
      porDolar,
      saldo,
      txt: (usd) => (admin ? formatarBRL(usd) : textoCreditos(creditos(usd))),
      num: (usd) => (admin ? formatarBRL(usd) : creditos(usd).toLocaleString('pt-BR')),
      redondo: paraCima(porDolar, admin ? 0.5 : 10),
    }
  }, [admin, usuario, porDolar, saldo])
}
