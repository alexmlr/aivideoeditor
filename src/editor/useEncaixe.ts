// Cartões do maior tamanho que cabe no lugar deles (encaixar.ts), acompanhando a tela. O lugar tem altura própria (não depende dos cartões) e
// rola se eles forem demais; onde as colunas ficam empilhadas (sem altura e sem rolagem), vale só a largura. Num painel com mais coisas, a
// altura é a que sobra com todas elas à vista (`area`).
import { useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { encaixarOuApertar, type Encaixe } from './encaixar'

interface Opcoes extends Omit<Encaixe, 'W' | 'H'> {
  /** A maior largura quando só a largura vale. */
  maxSolto?: number
  /** O seletor do bloco em volta que se estica até o fim do painel que rola: a altura é a que sobra nele. */
  area?: string
  /** Se assim não couberem, os cartões ficam sem o pé (o nome) e podem encolher até esta largura. */
  aperto?: number
}

/** O painel que rola `el`. */
function painelDe(el: HTMLElement) {
  let p = el.parentElement
  while (p && !/auto|scroll/.test(getComputedStyle(p).overflowY)) p = p.parentElement
  return p
}
/** A altura que os cartões podem ter: a de agora, mais o vazio no fim da área, menos o que passou do painel e está rolando. */
function sobra(el: HTMLElement, area: HTMLElement) {
  const vazio = area.getBoundingClientRect().bottom - parseFloat(getComputedStyle(area).paddingBottom) - area.lastElementChild!.getBoundingClientRect().bottom
  const p = painelDe(area)
  return el.getBoundingClientRect().height + vazio - (p ? p.scrollHeight - p.clientHeight : 0) - 1
}

/**
 * O estilo para a grade dos cartões: as colunas (--larg) e o espaço entre elas, que cresce um pouco para a grade chegar à beira do bloco.
 * Escondida enquanto a área não foi medida.
 */
export function useEncaixe<T extends HTMLElement>({ n, razao, lado, pe, vao, max, min, cheio, maxSolto = max, area, aperto }: Opcoes): {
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
    const bloco = area ? el.closest<HTMLElement>(area) : null
    let antes = { W: 0, H: 0 }
    const medir = () => {
      const W = el.clientWidth
      if (!W) return
      const solto = !bloco && getComputedStyle(el).overflowY === 'visible'
      const H = bloco ? sobra(el, bloco) : solto ? 1e5 : el.clientHeight
      // (a sobra é medida com os cartões já na tela: um arredondamento não pode fazê-los ir e voltar)
      if (bloco && W === antes.W && Math.abs(H - antes.H) < 3) return
      antes = { W, H }
      const { w, cols, apertado } = encaixarOuApertar({ n, W, H, razao, lado, pe, vao, max: solto ? maxSolto : max, min, cheio }, aperto)
      const entre = cols > 1 ? Math.max(vao, Math.min(vao * 2.4, (W - cols * w) / (cols - 1))) : vao
      setM((a) => (a.larg === w && a.cols === cols && a.apertado === apertado && Math.abs(a.entre - entre) < 0.5 ? a : { larg: w, cols, entre, apertado }))
    }
    medir()
    const ro = new ResizeObserver(medir)
    ro.observe(el)
    // (o que está no mesmo painel muda de altura: a sobra é outra)
    if (bloco) for (const x of [painelDe(bloco), ...bloco.parentElement!.children, ...bloco.children]) if (x) ro.observe(x)
    return () => ro.disconnect()
  }, [n, razao, lado, pe, vao, max, min, cheio, maxSolto, area, aperto])
  const estilo = {
    '--larg': m.larg + 'px',
    display: 'grid',
    gridTemplateColumns: `repeat(${m.cols},${m.larg}px)`,
    gap: `${vao}px ${m.entre}px`,
    visibility: m.larg ? undefined : 'hidden',
  } as CSSProperties
  return { ref, estilo, cols: m.cols, apertado: m.apertado }
}
