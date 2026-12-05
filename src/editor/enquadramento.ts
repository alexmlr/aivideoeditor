import type { Enquadramento } from './store'

/** Quadro final da sequência: 1920×1080, ou 1080×1920 se o 1º vídeo for vertical. */
export function quadroFinal(vertical: boolean) {
  return vertical ? { w: 1080, h: 1920 } : { w: 1920, h: 1080 }
}

/** Padrão: sempre 100% e centralizado, em qualquer resolução. */
export const enqPadrao = (): Enquadramento => ({ z: 1, ox: 0, oy: 0 })

/** Quanto o centro pode andar (em frações do quadro) sem aparecer borda, com o zoom z. */
export function enqLimites(w: number | undefined, h: number | undefined, z: number, vertical: boolean) {
  const Q = quadroFinal(vertical)
  const ar = (w || 16) / (h || 9)
  const qa = Q.w / Q.h
  const rw = z * Math.max(1, ar / qa)
  const rh = z * Math.max(1, qa / ar)
  return { x: Math.max(0, (rw - 1) / 2), y: Math.max(0, (rh - 1) / 2) }
}

export function enqLimpa(e: Enquadramento, w: number | undefined, h: number | undefined, vertical: boolean): Enquadramento {
  const l = enqLimites(w, h, e.z, vertical)
  return { z: e.z, ox: Math.max(-l.x, Math.min(l.x, e.ox)), oy: Math.max(-l.y, Math.min(l.y, e.oy)) }
}

/** O mesmo enquadramento na prévia: object-fit cover + translate/scale. */
export function enqCSS(e: Enquadramento): string {
  return `translate(${(e.ox * 100).toFixed(3)}%,${(e.oy * 100).toFixed(3)}%) scale(${e.z.toFixed(4)})`
}

export const enqIgual = (a: Enquadramento | undefined, b: Enquadramento) =>
  !!a && Math.abs(a.z - b.z) < 1e-3 && Math.abs(a.ox - b.ox) < 1e-3 && Math.abs(a.oy - b.oy) < 1e-3

/** Tempo na agulha: "12,3s" ou "1:05,2". */
export function fmtAgulha(x: number): string {
  x = Math.max(0, x || 0)
  if (x < 60) return x.toFixed(1).replace('.', ',') + 's'
  const m = Math.floor(x / 60)
  return m + ':' + (x - m * 60).toFixed(1).replace('.', ',').padStart(4, '0')
}

export function fmtT(s: number): string {
  s = Math.max(0, Math.round(s || 0))
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
}
