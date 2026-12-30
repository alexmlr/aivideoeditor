// O desenho de um som em barras, num canvas que enche a caixa: a música na aba Trilha e Efeitos Sonoros e na linha do tempo. As cores são
// as variáveis --o1 (nas pontas da barra) e --o2 (no meio).
import { useEffect, useRef, useState } from 'react'
import { useTema } from '../lib/tema'

interface Props {
  /** A altura (0 a 1) entre dois pontos da caixa, também de 0 a 1. */
  forca: (a: number, b: number) => number
  /** Largura de cada barra e do espaço entre elas (px). */
  barra?: number
  vao?: number
  className?: string
}

export function OndaBarras({ forca, barra = 2, vao = 1.5, className = '' }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [tema] = useTema()
  const [tam, setTam] = useState('')
  useEffect(() => {
    const cv = ref.current!
    const ro = new ResizeObserver(() => setTam(cv.clientWidth + 'x' + cv.clientHeight))
    ro.observe(cv)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    const cv = ref.current!
    const c = cv.getContext('2d')
    const [w, h] = [cv.clientWidth, cv.clientHeight]
    if (!c || !w || !h) return
    // com muito zoom a faixa passa do tamanho que o navegador desenha: fica um pouco menos nítida
    const esc = Math.min(Math.min(2, devicePixelRatio || 1), 16000 / w)
    cv.width = Math.round(w * esc)
    cv.height = Math.round(h * Math.max(1, esc))
    c.setTransform(esc, 0, 0, Math.max(1, esc), 0, 0)
    const cs = getComputedStyle(cv)
    const [o1, o2] = ['--o1', '--o2'].map((n) => cs.getPropertyValue(n).trim() || cs.color)
    const g = c.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, o1)
    g.addColorStop(0.5, o2)
    g.addColorStop(1, o1)
    c.fillStyle = g
    const p = barra + vao
    const n = Math.max(1, Math.floor(w / p))
    c.beginPath()
    for (let k = 0; k < n; k++) {
      const f = forca((k * p) / w, ((k + 1) * p) / w)
      if (f <= 0) continue
      const y = Math.max(1.5, Math.min(1, f) * h)
      c.roundRect(k * p, (h - y) / 2, barra, y, barra / 2)
    }
    c.fill()
  }, [forca, tam, tema, barra, vao])
  return <canvas ref={ref} className={'asmbarras ' + className} aria-hidden="true" />
}
