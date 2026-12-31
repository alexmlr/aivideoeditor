// O estilo dos modelos de abertura à vista: um botão só, com o nome dele e quantos são, e a lista com todos ao clicar.
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Traco } from './ControleVoz'

export interface EstiloLista {
  id: string
  n: string
  quantos: number
}
interface Lugar {
  x: number
  y: number
  w: number
}
const MARGEM = 8
const LARG = 300

export function MenuEstilos({ estilos, atual, escolher }: { estilos: EstiloLista[]; atual: string; escolher: (id: string) => void }) {
  const bt = useRef<HTMLButtonElement>(null)
  const lista = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<Lugar | null>(null)
  useEffect(() => {
    if (!pos) return
    const fecha = () => setPos(null)
    const fora = (e: PointerEvent) => !lista.current?.contains(e.target as Node) && !bt.current?.contains(e.target as Node) && fecha()
    const rola = (e: Event) => !lista.current?.contains(e.target as Node) && fecha()
    const tecla = (e: KeyboardEvent) => {
      const passo = { ArrowDown: 2, ArrowUp: -2, ArrowRight: 1, ArrowLeft: -1 }[e.key]
      if (e.key !== 'Escape' && !passo) return
      e.preventDefault()
      e.stopPropagation()
      if (!passo) {
        fecha()
        return bt.current?.focus()
      }
      const bs = Array.from(lista.current?.querySelectorAll('button') ?? [])
      bs[Math.min(bs.length - 1, Math.max(0, bs.indexOf(document.activeElement as HTMLButtonElement) + passo))]?.focus()
    }
    addEventListener('pointerdown', fora, true)
    addEventListener('keydown', tecla, true)
    addEventListener('resize', fecha)
    addEventListener('scroll', rola, true)
    lista.current?.querySelector<HTMLElement>('[aria-selected=true]')?.focus({ preventScroll: true })
    return () => {
      removeEventListener('pointerdown', fora, true)
      removeEventListener('keydown', tecla, true)
      removeEventListener('resize', fecha)
      removeEventListener('scroll', rola, true)
    }
  }, [pos])
  const abrir = () => {
    if (pos) return setPos(null)
    const r = bt.current!.getBoundingClientRect()
    const w = Math.max(r.width, LARG)
    setPos({ x: Math.max(MARGEM, Math.min(r.left, innerWidth - w - MARGEM)), y: r.bottom + 6, w })
  }
  const e = estilos.find((x) => x.id === atual) ?? estilos[0]
  return (
    <>
      <button ref={bt} type="button" className={'mnest' + (pos ? ' on' : '')} aria-haspopup="listbox" aria-expanded={!!pos} title="Escolher o estilo dos modelos" onClick={abrir}>
        <b>{e.n}</b>
        <small>{e.quantos + (e.quantos === 1 ? ' modelo' : ' modelos')}</small>
        <Traco d="M7 10l5 5 5-5" />
      </button>
      {pos &&
        createPortal(
          <div ref={lista} className="mtxflista mnlista" role="listbox" aria-label="Estilo dos modelos" style={{ left: pos.x, top: pos.y, width: pos.w }}>
            {estilos.map((x) => (
              <button
                key={x.id}
                type="button"
                role="option"
                aria-selected={x.id === e.id}
                className={x.id === e.id ? 'on' : undefined}
                onClick={() => {
                  escolher(x.id)
                  setPos(null)
                  bt.current?.focus()
                }}
              >
                <span>{x.n}</span>
                <small>{x.quantos}</small>
              </button>
            ))}
          </div>,
          document.body,
        )}
    </>
  )
}
