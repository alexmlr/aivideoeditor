// Os valores de "Editar o vídeo todo com Zivo IA" na tela: sempre em créditos. O administrador só não tem limite de saldo.
import { useMemo } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { textoCreditos, useCreditosIA } from '../lib/creditosIA'
import { CREDITOS_POR_DOLAR } from './Creditos'
import { paraCima } from './custoEdicao'

export interface Moeda {
  admin: boolean
  usuario: string
  /** Quantos créditos vale US$ 1 (0 = ainda não se sabe). */
  porDolar: number
  /** O saldo da pessoa em US$ (o administrador não tem limite). */
  saldo: number
  /** "12 créditos" */
  txt: (usd: number) => string
  /** Quantos créditos dá, para cima. */
  creditos: (usd: number) => number
  /** Para cima, num valor bom de ler. */
  redondo: (usd: number) => number
}

export function useMoeda(ativa = true): Moeda {
  const { perfil, session } = useAuth()
  const admin = perfil?.role === 'admin'
  const cred = useCreditosIA(ativa && !!perfil)
  const porDolar = cred?.creditos_por_dolar || (admin ? CREDITOS_POR_DOLAR : 0)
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
      txt: (usd) => textoCreditos(creditos(usd)),
      creditos,
      redondo: paraCima(porDolar, 10),
    }
  }, [admin, usuario, porDolar, saldo])
}
