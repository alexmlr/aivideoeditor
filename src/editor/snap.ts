// Ímã ao arrastar uma mídia (linha do tempo e roteiro): o começo ou o fim gruda na borda de outra mídia, de qualquer
// camada, quando passa perto.
import { create } from 'zustand'
import { INSERT_MIN } from '../core/inserts'
import { usePref } from './preferencias'

type Lado = 's' | 'e'
/** A borda da mídia arrastada que está grudada (s = começo, e = fim): fica azul na linha do tempo e no roteiro. */
/** t = o instante (tempo editado) onde grudou: a linha do ímã e a borda da outra mídia acendem ali. */
export const useSnap = create<{ uid: number; camada: number; lado: Lado; t: number } | null>(() => null)
export function marcarSnap(uid: number, camada: number, lado: Lado | undefined, t = 0) {
  const a = useSnap.getState()
  if (!lado) {
    if (a) useSnap.setState(null, true)
  } else if (!a || a.uid !== uid || a.camada !== camada || a.lado !== lado || Math.abs(a.t - t) > 1e-4) useSnap.setState({ uid, camada, lado, t }, true)
}

/** As bordas (começo e fim, tempo editado) das outras mídias de todas as camadas, mais o começo do vídeo. */
export function pontosSnap(camadas: { i: number; a: number; b: number }[][], camada: number, i: number): number[] {
  const p = [0]
  camadas.forEach((fs, c) => {
    for (const f of fs) if (!(c === camada && f.i === i)) p.push(f.a, f.b)
  })
  return p
}

/** O ponto mais perto de t, se estiver a até tol (o ímã da agulha); senão null. */
export function pontoPerto(t: number, pontos: number[], tol: number): number | null {
  if (!usePref.getState().ima) return null
  let m: number | null = null
  for (const p of pontos) if (Math.abs(p - t) <= tol && (m == null || Math.abs(p - t) < Math.abs(m - t))) m = p
  return m
}

/** Aplica o ímã ao trecho [s, e] arrastado (dentro de lo e hi); tol = distância (em segundos) em que ele pega. */
export function comSnap(lado: 'm' | 'e' | 'd', r: { s: number; e: number }, pontos: number[], tol: number, lo: number, hi: number): { s: number; e: number; lado?: Lado } {
  if (!usePref.getState().ima) return r
  const perto = (x: number): number | null => {
    let m: number | null = null
    for (const p of pontos) {
      const d = p - x
      if (Math.abs(d) <= tol && (m == null || Math.abs(d) < Math.abs(m))) m = d
    }
    return m
  }
  const ok = (x: number) => x >= lo - 1e-6 && x <= hi + 1e-6
  if (lado === 'm') {
    const ds = perto(r.s)
    const de = perto(r.e)
    const d = ds == null ? de : de == null ? ds : Math.abs(de) < Math.abs(ds) ? de : ds
    if (d == null || !ok(r.s + d) || !ok(r.e + d)) return r
    return { s: r.s + d, e: r.e + d, lado: d === ds ? 's' : 'e' }
  }
  if (lado === 'e') {
    const d = perto(r.s)
    if (d == null || !ok(r.s + d) || r.s + d > r.e - INSERT_MIN) return r
    return { s: r.s + d, e: r.e, lado: 's' }
  }
  const d = perto(r.e)
  if (d == null || !ok(r.e + d) || r.e + d < r.s + INSERT_MIN) return r
  return { s: r.s, e: r.e + d, lado: 'e' }
}
