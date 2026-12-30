// O tocador do vídeo pronto (PlayerFinal.tsx) para quem está fora dele: se ele toca, e o pedido para tocar (atendido quando a voz do idioma
// escolhido fica pronta), pausar ou parar num ponto.
import { create } from 'zustand'

export const useVideoTocando = create<{ toca: boolean; pedido: 'tocar' | 'pausar' | number | null }>(() => ({ toca: false, pedido: null }))
export const tocarVideo = () => useVideoTocando.setState({ pedido: 'tocar' })
export const pausarVideo = () => useVideoTocando.setState({ pedido: 'pausar' })
/** Para o vídeo neste ponto (s do vídeo editado). */
export const pararVideoEm = (x: number) => useVideoTocando.setState({ pedido: x })
