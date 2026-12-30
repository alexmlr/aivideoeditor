// A velocidade da prévia, em %. Só muda como a pessoa assiste, em todas as etapas: o vídeo exportado sai sempre em 100%.
import { create } from 'zustand'

export const VELOCIDADES = [50, 75, 100, 125, 150, 175, 200, 250, 300]
export const useVeloc = create<{ v: number }>(() => ({ v: 100 }))
/** Quantos segundos do vídeo passam por segundo. */
export const velocAgora = () => useVeloc.getState().v / 100
/** Um degrau para mais (1) ou para menos (-1); 0 volta aos 100%. */
export function mudarVeloc(para: number) {
  const i = VELOCIDADES.indexOf(useVeloc.getState().v)
  const v = para ? VELOCIDADES[Math.max(0, Math.min(VELOCIDADES.length - 1, i + para))] : 100
  useVeloc.setState({ v })
}
/** O vídeo ou som passa a tocar na velocidade v (o tom fica o mesmo), até onde o navegador vai. */
export function porVeloc(el: HTMLMediaElement, v = velocAgora()) {
  v = Math.max(0.0625, Math.min(16, v))
  if (el.playbackRate === v) return
  el.defaultPlaybackRate = v
  el.playbackRate = v
}
