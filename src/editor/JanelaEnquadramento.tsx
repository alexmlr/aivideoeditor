// Enquadramento nas etapas depois do upload: o mesmo editor da etapa 1, numa janela aberta pelo botão da prévia.
// Vale para todas as etapas (a prévia e o XML usam o mesmo enq). A janela guarda como o enquadramento estava:
// "Aplicar enquadramento" mantém o que foi mexido; fechar no ✕, com Esc ou clicando fora desfaz.
import { useEffect, useRef, useState } from 'react'
import { ordemPartes } from '../core/partes'
import { EnquadramentoEditor } from './EnquadramentoEditor'
import { ehVertical, useEditor, type Enquadramento } from './store'

export function JanelaEnquadramento({ aoFechar }: { aoFechar: () => void }) {
  const fontes = useEditor((s) => s.fontes)
  const ref = useRef<HTMLDialogElement>(null)
  // como estava ao abrir (por id da parte)
  const antes = useRef(new Map<number, Enquadramento>(useEditor.getState().fontes.map((f) => [f.id, { ...f.enq }])))
  const [selId, setSelId] = useState(() => fontes[ordemPartes(fontes)[0] ?? 0]?.id)
  const fonte = fontes.find((f) => f.id === selId) || fontes[0]

  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
  }, [])

  const fechar = (aplicar: boolean) => {
    if (!aplicar) {
      const ed = useEditor.getState()
      ed.set({ fontes: ed.fontes.map((f) => (antes.current.has(f.id) ? { ...f, enq: { ...antes.current.get(f.id)! } } : f)) })
    }
    ref.current?.close()
    aoFechar()
  }

  if (!fonte) return null
  return (
    <dialog
      ref={ref}
      className="dlg dlgenq"
      aria-label="Enquadramento"
      onCancel={(e) => {
        e.preventDefault()
        fechar(false)
      }}
      onClick={(e) => {
        if (e.target === ref.current) fechar(false)
      }}
    >
      <div className="dlghead">
        <b>Enquadramento</b>
        <div className="enqchips">
          {fontes.length > 1 &&
            ordemPartes(fontes).map((i) => (
              <button key={fontes[i].id} type="button" className={fontes[i].id === fonte.id ? 'on' : ''} onClick={() => setSelId(fontes[i].id)}>
                Parte {i + 1}
              </button>
            ))}
        </div>
        <button type="button" className="dlgx" aria-label="Fechar" onClick={() => fechar(false)}>
          ✕
        </button>
      </div>
      <div className="dlgbody">
        <EnquadramentoEditor key={fonte.id} fonte={fonte} fontes={fontes} vertical={ehVertical(fontes)} naJanela aoAplicar={() => fechar(true)} />
      </div>
    </dialog>
  )
}
