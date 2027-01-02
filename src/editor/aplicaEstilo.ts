// O estilo de voz que está sendo aplicado: o cartão clicado se enche da esquerda para a direita (EstilosVoz.tsx) até a conta do volume e da onda
// acabar. Ela não diz o quanto já andou: a barra segue o tempo que a conta anterior levou e, se esta demora mais, anda cada vez mais devagar.
import { create } from 'zustand'
import type { EstiloPronto } from '../core/audio/ajustes'
import { calcularVoz, useVoz } from './vozEstado'

export type CartaoEstilo = EstiloPronto | 'auto' | 'meu' | 'nada'
interface Aplica {
  /** O cartão que está se enchendo (null = nenhum). */
  k: CartaoEstilo | null
  desde: number
  /** Quanto a conta deve levar (ms). */
  esperado: number
  /** Acabou: falta só completar. */
  fim: boolean
}
const PARADO: Aplica = { k: null, desde: 0, esperado: 0, fim: false }
export const useAplica = create<Aplica>(() => PARADO)

/** O mínimo à vista (ms): menos que isso seria só uma piscada. */
export const MINIMO = 900
/** Completar e sumir (ms). */
export const CHEIO = 520

/** Quanto já encheu (0 a 100), `ms` depois do clique. Nunca chega ao fim sozinho: quem completa é o fim da conta. */
export function enchido(ms: number, esperado: number): number {
  const x = Math.max(0, ms) / esperado
  return x < 1 ? 90 * (1 - (1 - x) ** 1.4) : 90 + 8 * (1 - Math.exp((1 - x) * 0.6))
}
/** O mesmo, agora (a barra do "1 clique" anda junto com o cartão Automático). */
export const enchidoAgora = (): number => {
  const { k, desde, esperado } = useAplica.getState()
  return k ? enchido(Date.now() - desde, esperado) : 0
}

const espera = (ms: number) => new Promise((ok) => setTimeout(ok, ms))
let vez = 0
let ultima = MINIMO
/** Aplica um estilo com o cartão dele se enchendo. O som muda na hora; outro clique recomeça, no cartão novo. */
export async function aplicar(k: CartaoEstilo, f: () => unknown): Promise<void> {
  const eu = ++vez
  const t0 = Date.now()
  useAplica.setState({ k, desde: t0, esperado: Math.max(MINIMO, ultima), fim: false })
  try {
    await f()
    // (sem a gravação analisada não há conta: "Sem tratamento" funciona mesmo assim)
    if (useVoz.getState().analise) await calcularVoz()
    ultima = Date.now() - t0
    await espera(MINIMO - ultima)
  } finally {
    if (eu === vez) {
      useAplica.setState({ fim: true })
      await espera(CHEIO)
      if (eu === vez) useAplica.setState(PARADO, true)
    }
  }
}
