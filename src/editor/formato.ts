// Formatação de duração e tamanho (mesmo texto do protótipo).
export function fmtDur(s: number | undefined): string {
  if (!s || !isFinite(s) || s <= 0) return '--'
  s = Math.round(s)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const x = s % 60
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0')
}

/** A hora de um momento do vídeo: "0:00", "0:47", "1:03:09". */
export const relogio = (s: number) => (s >= 0.5 ? fmtDur(s) : '0:00')

/** Por extenso: "47 s", "4 min 12 s", "1 h 3 min". */
export function fmtTempo(s: number): string {
  const t = Math.max(0, Math.round(s))
  if (t < 60) return t + ' s'
  const [h, m, x] = [Math.floor(t / 3600), Math.floor((t % 3600) / 60), t % 60]
  return h ? h + ' h' + (m ? ' ' + m + ' min' : '') : m + ' min' + (x ? ' ' + x + ' s' : '')
}

/** O tamanho de um arquivo pronto: "4 KB", "38,2 MB", "1,4 GB". */
export function fmtPeso(b: number): string {
  if (b < 1e6) return Math.max(1, Math.round(b / 1e3)) + ' KB'
  return b < 1e8 ? (b / 1e6).toFixed(1).replace('.', ',') + ' MB' : fmtTamanho(b)
}

export function fmtTamanho(b: number): string {
  return b >= 1e9 ? (b / 1e9).toFixed(1).replace('.', ',') + ' GB' : Math.max(1, Math.round(b / 1e6)) + ' MB'
}
