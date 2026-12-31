// A velocidade da prévia. Só muda como a pessoa assiste, em todas as etapas: o vídeo exportado sai sempre em 1,0 x.
import { create } from 'zustand'

/** Em centésimos (125 = 1,25 x), de 0,25 em 0,25. */
export const VELOCIDADES = [50, 75, 100, 125, 150, 175, 200, 225, 250, 275, 300]
/** Um número de vezes como a pessoa o lê: "1,0 x", "1,25 x", "20 x". */
export function emVezes(n: number): string {
  const v = Math.round(n * 100) / 100
  return (v >= 10 ? String(Math.round(v)) : v % 1 ? String(v).replace('.', ',') : v + ',0') + '\u00a0x'
}
/** A velocidade, em centésimos: 125 = "1,25 x". */
export const nomeVeloc = (v: number) => emVezes(v / 100)
export const useVeloc = create<{ v: number }>(() => ({ v: 100 }))
/** Quantos segundos do vídeo passam por segundo. */
export const velocAgora = () => useVeloc.getState().v / 100
/** Um degrau para mais (1) ou para menos (-1); 0 volta a 1,0 x. */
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
