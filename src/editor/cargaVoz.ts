// Carregamento do Tratamento da Voz: uma carga só, de 0 a 100%, para a linha do tempo e para o botão do 1 clique. Ler o
// áudio diz o quanto já andou; analisar, desenhar a onda e ajustar não dizem, então a barra avança cada vez mais devagar
// até perto do fim (como a da transcrição no Upload) e nunca volta.
import { useEffect } from 'react'
import { create } from 'zustand'
import { enchidoAgora } from './aplicaEstilo'
import { useVoz } from './vozEstado'

interface Carga {
  /** 0 a 100; null = nada carregando. */
  p: number | null
  txt: string
  /** O "Melhorar áudio com 1 clique" está ajustando. */
  umClique: boolean
}
export const useCargaVoz = create<Carga>(() => ({ p: null, txt: '', umClique: false }))

/**
 * A etapa de agora: o texto, de onde a barra parte e até onde pode ir. `exato` = a posição certa, sem avançar sozinha. `umClique` = quanto do 1
 * clique já andou (null = ele não está rodando).
 */
export function etapaCarga(v: { fase: string; pct: number; volume: unknown }, umClique: number | null): { txt: string; de: number; ate: number; exato?: boolean } | null {
  if (v.fase === 'erro') return null
  if (umClique != null && v.volume) return { txt: 'Ajustando a sua voz…', de: umClique, ate: 99, exato: true }
  if (v.volume) return null
  if (v.fase === 'analisando') return { txt: 'Analisando a gravação…', de: 50, ate: 78 }
  if (v.fase === 'pronto') return { txt: 'Desenhando a onda…', de: 78, ate: 98 }
  return { txt: 'Lendo o áudio…', de: v.pct * 50, ate: 50, exato: true }
}

/** Um passo da barra: nunca volta, e se aproxima do limite da etapa sem chegar nele. */
export function passoCarga(p: number | null, e: { de: number; ate: number; exato?: boolean }): number {
  const x = Math.max(p ?? 0, e.de)
  return e.exato ? x : x + Math.max(0, e.ate - x) * 0.045
}

const PASSO = 120
/** Move a barra enquanto a linha do tempo da etapa está na tela. */
export function useMoverCarga() {
  useEffect(() => {
    const anda = () => {
      const { p, txt, umClique } = useCargaVoz.getState()
      const e = etapaCarga(useVoz.getState(), umClique ? enchidoAgora() : null)
      if (e) useCargaVoz.setState({ p: passoCarga(p, e), txt: e.txt })
      else if (p != null || txt) useCargaVoz.setState({ p: null, txt: '' })
    }
    anda()
    const t = setInterval(anda, PASSO)
    return () => {
      clearInterval(t)
      useCargaVoz.setState({ p: null, txt: '' })
    }
  }, [])
}

/** Roda o 1 clique com a barra à vista; ela fica o bastante para não ser só uma piscada. */
export async function comCarga(f: () => Promise<void>) {
  useCargaVoz.setState({ umClique: true })
  try {
    await Promise.all([f(), new Promise((r) => setTimeout(r, 900))])
  } finally {
    useCargaVoz.setState({ umClique: false })
  }
}
