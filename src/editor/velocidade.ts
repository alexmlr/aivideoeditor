// A velocidade da prévia. Só muda como a pessoa assiste, em todas as etapas: o vídeo exportado sai sempre em 1.0x.
import { create } from 'zustand'

/** Em centésimos (125 = 1.25x), de 0.25 em 0.25. */
export const VELOCIDADES = [50, 75, 100, 125, 150, 175, 200, 225, 250, 275, 300]
/** Como a pessoa a lê: "1.0x", "1.25x", "1.5x". */
export const nomeVeloc = (v: number) => (v % 100 ? String(v / 100) : v / 100 + '.0') + 'x'
export const useVeloc = create<{ v: number }>(() => ({ v: 100 }))
/** Quantos segundos do vídeo passam por segundo. */
export const velocAgora = () => useVeloc.getState().v / 100
/** Um degrau para mais (1) ou para menos (-1); 0 volta a 1.0x. */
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
