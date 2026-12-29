// A janela "Prepare a publicação" (Finalização): em que aba ela está aberta (null = fechada).
import { create } from 'zustand'

export type AbaPublicar = 'miniatura' | 'cortes' | 'textos' | 'idiomas'
export const useAbaPublicar = create<{ aba: AbaPublicar | null }>(() => ({ aba: null }))
export const abrirPublicar = (aba: AbaPublicar) => useAbaPublicar.setState({ aba })
export const fecharPublicar = () => useAbaPublicar.setState({ aba: null })
