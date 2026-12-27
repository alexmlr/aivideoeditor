// O marca-texto do roteiro (Mídias e Motion Graphics): qual palavra está embaixo do mouse e o que fica marcado quando ele anda. São só
// contas: a tela está em src/editor/marcarPalavras.ts. As palavras são contadas pela posição entre as que aparecem na fala.

/** Onde a palavra está na tela. */
export interface LugarPalavra {
  p: number
  x0: number
  x1: number
  y0: number
  y1: number
}

/** A palavra embaixo do ponto ou a mais perto dele: primeiro a linha, depois o lugar nela (além do fim da linha, vale a última). */
export function palavraPerto(ws: LugarPalavra[], x: number, y: number): LugarPalavra | null {
  let achada: LugarPalavra | null = null
  let linha = Infinity
  let lado = Infinity
  for (const w of ws) {
    const dy = Math.max(w.y0 - y, y - w.y1, 0)
    const dx = Math.max(w.x0 - x, x - w.x1, 0)
    // (a mesma linha pode ter 1 px de diferença entre as palavras)
    if (dy < linha - 1 || (dy < linha + 1 && dx < lado)) {
      achada = w
      linha = dy
      lado = dx
    }
  }
  return achada
}

/**
 * De onde sai o traço ao apertar na palavra p, e o que já estava marcado e continua. Numa ponta do que está marcado, ele estica ou
 * encolhe a partir da outra; com `soma` (Ctrl), marca mais um pedaço; no resto, marca de novo.
 */
export function comecoMarca(antes: number[], p: number, soma: boolean): { ancora: number; fica: number[] } {
  if (soma) return { ancora: p, fica: antes }
  const tem = new Set(antes)
  if (tem.has(p)) {
    let [a, b] = [p, p]
    while (tem.has(a - 1)) a--
    while (tem.has(b + 1)) b++
    if (a < b && (p === a || p === b)) return { ancora: p === a ? b : a, fica: antes.filter((x) => x < a || x > b) }
  }
  return { ancora: p, fica: [] }
}

/** O que fica marcado com o traço indo da âncora até a palavra p. */
export function marcadasAte(ancora: number, p: number, fica: number[]): number[] {
  const s = new Set(fica)
  for (let k = Math.min(ancora, p); k <= Math.max(ancora, p); k++) s.add(k)
  return [...s].sort((a, b) => a - b)
}
