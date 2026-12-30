// Os elementos gráficos de um template: desenhos simples que a IA tira da referência da pessoa (uma estrela, uma onda, um recorte). Cada um é
// um traçado numa caixa de 100 × 100, pintado com as cores do template: ficam atrás dos cartões e soltos nos fundos (motionFormas.ts).

export const CORES_FORMA = ['destaque', 'destaque2', 'extra', 'tinta'] as const
export interface FormaKit {
  /** Traçado SVG, só com pontos absolutos. */
  d: string
  tipo: 'cheia' | 'linha'
  cor: (typeof CORES_FORMA)[number]
}
export const MAX_FORMAS = 4
const MAX_TRACADO = 1200
const MAX_PASSOS = 90
/** Menor que isto (na caixa que a IA usou), não é um desenho. */
const MENOR = 8
/** Quantos números cada comando leva. */
const LEVA: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, Z: 0 }

/** O traçado conferido e centrado na caixa de 100 × 100 (null = não é um desenho que dê para usar). */
export function tracado(d: unknown): string | null {
  if (typeof d !== 'string' || d.length > MAX_TRACADO || !/^\s*m/i.test(d) || /[^\d\s,.\-+emlhvcsqtz]/i.test(d)) return null
  const passos: [string, number[]][] = []
  let [x, y, x0, y0] = [0, 0, 0, 0]
  const [xs, ys]: number[][] = [[], []]
  for (const [, letra, resto] of d.matchAll(/([mlhvcsqtz])([^mlhvcsqtz]*)/gi)) {
    const K = letra.toUpperCase()
    const rel = letra !== K
    const ns = (resto.match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? []).map(Number)
    const n = LEVA[K]
    if (n ? !ns.length || ns.length % n : ns.length) return null
    if (!n) {
      passos.push(['Z', []])
      ;[x, y] = [x0, y0]
      continue
    }
    for (let i = 0; i < ns.length; i += n) {
      const p = ns.slice(i, i + n)
      if (!p.every((v) => Number.isFinite(v) && Math.abs(v) <= 1000)) return null
      if (K === 'H' || K === 'V') {
        // (viram uma reta comum: assim o desenho pode ser movido)
        if (K === 'H') x = rel ? x + p[0] : p[0]
        else y = rel ? y + p[0] : p[0]
        passos.push(['L', [x, y]])
      } else {
        const a = p.map((v, j) => (rel ? v + (j % 2 ? y : x) : v))
        ;[x, y] = a.slice(-2)
        // (os pares seguintes de um "mover" são retas)
        passos.push([K === 'M' && i ? 'L' : K, a])
        if (K === 'M' && !i) [x0, y0] = [x, y]
      }
    }
    if (passos.length > MAX_PASSOS) return null
  }
  for (const [, a] of passos) a.forEach((v, j) => (j % 2 ? ys : xs).push(v))
  if (passos.length < 2) return null
  const [ax, bx, ay, by] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const maior = Math.max(bx - ax, by - ay)
  if (maior < MENOR) return null
  const k = 100 / maior
  const um = (v: number, a: number, b: number) => +((v - (a + b) / 2) * k + 50).toFixed(1)
  return passos.map(([K, a]) => K + a.map((v, j) => (j % 2 ? um(v, ay, by) : um(v, ax, bx))).join(' ')).join('')
}

/** Os elementos que a IA devolveu ou que estavam guardados: só os que dão para desenhar, sem repetir, até `max`. */
export function formasDe(x: unknown, max = MAX_FORMAS): FormaKit[] {
  if (!Array.isArray(x)) return []
  const out: FormaKit[] = []
  for (const q of x.slice(0, max * 2)) {
    const o = (q ?? {}) as Partial<FormaKit>
    const d = tracado(o.d)
    if (!d || out.length >= max || out.some((f) => f.d === d)) continue
    out.push({ d, tipo: o.tipo === 'linha' ? 'linha' : 'cheia', cor: CORES_FORMA.includes(o.cor!) ? o.cor! : 'destaque' })
  }
  return out
}
