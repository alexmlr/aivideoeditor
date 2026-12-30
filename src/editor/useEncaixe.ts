// Cartões do maior tamanho que cabe no lugar deles (encaixar.ts), acompanhando a tela. O lugar tem altura própria (não depende dos cartões) e
// rola se eles forem demais; onde as colunas ficam empilhadas (sem altura e sem rolagem), vale só a largura.
import { useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { encaixarOuApertar, type Encaixe } from './encaixar'

interface Opcoes extends Omit<Encaixe, 'W' | 'H'> {
  /** A maior largura quando só a largura vale. */
  maxSolto?: number
  /** Se assim não couberem, os cartões ficam sem o pé (o nome) e podem encolher até esta largura. */
  aperto?: number
}

/**
 * O estilo para a grade dos cartões: as colunas (--larg) e o espaço entre elas, que cresce um pouco para a grade chegar à beira do bloco.
 * Escondida enquanto o lugar não foi medido.
 */
export function useEncaixe<T extends HTMLElement>({ n, razao, lado, pe, vao, max, min, maxSolto = max, aperto }: Opcoes): {
  ref: RefObject<T | null>
  estilo: CSSProperties
  cols: number
  apertado: boolean
} {
  const ref = useRef<T>(null)
  const [m, setM] = useState({ larg: 0, cols: 1, entre: vao, apertado: false })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const medir = () => {
      const W = el.clientWidth
      if (!W) return
      const solto = getComputedStyle(el).overflowY === 'visible'
      const H = solto ? 1e5 : el.clientHeight
      const { w, cols, apertado } = encaixarOuApertar({ n, W, H, razao, lado, pe, vao, max: solto ? maxSolto : max, min }, aperto)
      const entre = cols > 1 ? Math.max(vao, Math.min(vao * 2.4, (W - cols * w) / (cols - 1))) : vao
      setM((a) => (a.larg === w && a.cols === cols && a.apertado === apertado && Math.abs(a.entre - entre) < 0.5 ? a : { larg: w, cols, entre, apertado }))
    }
    medir()
    const ro = new ResizeObserver(medir)
    ro.observe(el)
    return () => ro.disconnect()
  }, [n, razao, lado, pe, vao, max, min, maxSolto, aperto])
  const estilo = {
    '--larg': m.larg + 'px',
    display: 'grid',
    gridTemplateColumns: `repeat(${m.cols},${m.larg}px)`,
    gap: `${vao}px ${m.entre}px`,
    visibility: m.larg ? undefined : 'hidden',
  } as CSSProperties
  return { ref, estilo, cols: m.cols, apertado: m.apertado }
}
