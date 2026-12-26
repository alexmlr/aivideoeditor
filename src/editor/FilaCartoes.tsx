// Cartões lado a lado que não cabem na coluna: os modelos da abertura e as cenas prontas da IA.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Traco } from './ControleVoz'

/** Os cartões numa fila que anda para o lado: pela roda do mouse e pela seta que aparece na ponta em que há mais. Com altura
 *  sobrando, o CSS os põe em grade, e as setas somem. */
export function Fila({ rotulo, muitos, classe = 'intmods', children }: { rotulo: string; muitos: boolean; classe?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [pontas, setPontas] = useState([false, false])
  useEffect(() => {
    const el = ref.current!
    const mede = () => {
      const sobra = el.scrollWidth - el.clientWidth
      const p = [el.scrollLeft > 6, el.scrollLeft < sobra - 6]
      setPontas((a) => (a[0] === p[0] && a[1] === p[1] ? a : p))
    }
    const roda = (e: WheelEvent) => {
      const d = e.deltaMode ? e.deltaY * 33 : e.deltaY
      // (no fim da fila, a roda volta a rolar o painel)
      if (!d || e.shiftKey || Math.abs(e.deltaX) > Math.abs(d) || (d < 0 ? el.scrollLeft <= 0 : el.scrollLeft >= el.scrollWidth - el.clientWidth - 1)) return
      e.preventDefault()
      el.scrollBy({ left: d })
    }
    // abre com o escolhido à vista
    const on = el.querySelector('[aria-checked=true]')?.getBoundingClientRect()
    const caixa = el.getBoundingClientRect()
    if (on && on.right > caixa.right) el.scrollLeft += on.left - caixa.left - (caixa.width - on.width) / 2
    mede()
    const ro = new ResizeObserver(mede)
    ro.observe(el)
    el.addEventListener('scroll', mede, { passive: true })
    el.addEventListener('wheel', roda, { passive: false })
    return () => {
      ro.disconnect()
      el.removeEventListener('scroll', mede)
      el.removeEventListener('wheel', roda)
    }
  }, [])
  const seta = (d: -1 | 1) => (
    <button type="button" className={'intseta ' + (d < 0 ? 'e' : 'd')} tabIndex={-1} aria-hidden="true" onClick={() => ref.current!.scrollBy({ left: d * ref.current!.clientWidth * 0.75, behavior: 'smooth' })}>
      <Traco d={d < 0 ? 'M14.5 6l-6 6 6 6' : 'M9.5 6l6 6-6 6'} />
    </button>
  )
  return (
    <div className={'intfila' + (muitos ? ' muitos' : '')}>
      <div ref={ref} className={'megrade ' + classe} role="radiogroup" aria-label={rotulo}>
        {children}
      </div>
      {pontas[0] && seta(-1)}
      {pontas[1] && seta(1)}
    </div>
  )
}
