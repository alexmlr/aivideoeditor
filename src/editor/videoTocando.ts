// O tocador do vídeo pronto (PlayerFinal.tsx) para quem está fora dele: se ele toca, e o pedido para tocar ou pausar. Ele atende quando a voz do
// idioma escolhido fica pronta.
import { create } from 'zustand'

export const useVideoTocando = create<{ toca: boolean; pedido: 'tocar' | 'pausar' | null }>(() => ({ toca: false, pedido: null }))
export const tocarVideo = () => useVideoTocando.setState({ pedido: 'tocar' })
export const pausarVideo = () => useVideoTocando.setState({ pedido: 'pausar' })
