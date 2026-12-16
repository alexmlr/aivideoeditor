// Janela por cima da tela (dialog nativo: prende o foco e fecha com Esc). Monte só enquanto estiver aberta.
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Icone } from './Icone'

export function Modal({ titulo, sub, aoFechar, children }: {
  titulo: string
  sub?: string
  aoFechar: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()

  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
    // sem isto o foco começa no X
    d?.querySelector<HTMLElement>('input, select, textarea')?.focus()
  }, [])

  return (
    <dialog ref={ref} className="modal" aria-labelledby={id} onClose={aoFechar}>
      <header className="modal-topo">
        <h2 id={id}>{titulo}</h2>
        <button type="button" className="modal-x" aria-label="Fechar" onClick={aoFechar}><Icone n="fechar" /></button>
      </header>
      {sub && <p className="nota">{sub}</p>}
      {children}
    </dialog>
  )
}
