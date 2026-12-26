// Decupagem: a ordem das partes do vídeo. Arrastar um cartão (ou ‹ ›) muda a ordem; os tempos, os cortes e o roteiro acompanham.
import { useState } from 'react'
import { aplicarOrdem } from '../core/cortes'
import { ordemPartes } from '../core/partes'
import { Traco } from './ControleVoz'
import { fmtDur } from './formato'
import { previaAtual } from './previa'
import { useEditor } from './store'
import './decupagem.css'

export function OrdemPartes() {
  const fontes = useEditor((s) => s.fontes)
  const [de, setDe] = useState<number | null>(null)
  const [alvo, setAlvo] = useState<number | null>(null)
  const o = ordemPartes(fontes)
  const mover = (a: number, b: number) => {
    if (a === b || b < 0 || b >= o.length) return
    const n = o.slice()
    const [x] = n.splice(a, 1)
    n.splice(b, 0, x)
    const ed = useEditor.getState()
    const res = aplicarOrdem(ed.fontes, ed.items, n)
    // a prévia para e volta ao começo do 1º trecho
    previaAtual.p?.voltarAoInicio()
    ed.set({ fontes: res.fontes })
    ed.setItems(res.items)
  }
  return (
    <section className="partes" aria-label="Ordem das partes">
      <header className="cpcab">
        <i className="blic">
          <Traco d="M4 7.5h11M4 12h7M4 16.5h11M17.5 9.5L20 12l-2.5 2.5" />
        </i>
        <b>Ordem das partes</b>
        <small>Arraste para reordenar</small>
      </header>
      <div className="ptiles">
        {o.map((i, k) => (
          <div
            key={fontes[i].id}
            // de que lado do cartão a parte arrastada vai entrar
            className={'ptile' + (de === k ? ' arrastando' : '') + (de != null && alvo === k && de !== k ? (de < k ? ' alvo depois' : ' alvo antes') : '')}
            title={fontes[i].name}
            draggable
            onDragStart={(e) => {
              setDe(k)
              e.dataTransfer.effectAllowed = 'move'
              e.dataTransfer.setData('text/plain', String(k))
            }}
            onDragEnd={() => (setDe(null), setAlvo(null))}
            onDragOver={(e) => {
              if (de == null) return
              e.preventDefault()
              e.dataTransfer.dropEffect = 'move'
              setAlvo(k)
            }}
            onDragLeave={() => setAlvo((a) => (a === k ? null : a))}
            onDrop={(e) => {
              e.preventDefault()
              const d = de
              setDe(null)
              setAlvo(null)
              if (d != null && d !== k) mover(d, k)
            }}
          >
            <div className="pth">
              {fontes[i].thumb && <img alt="" src={fontes[i].thumb} />}
              <small>{fmtDur(fontes[i].dur)}</small>
            </div>
            <div className="ptx">
              <b>Parte {i + 1}</b>
              <span>{fontes[i].name.replace(/\.[^.]+$/, '')}</span>
            </div>
            <div className="pmv">
              <button type="button" title="Mover para antes" aria-label={'Mover a parte ' + (i + 1) + ' para antes'} disabled={k === 0} onClick={() => mover(k, k - 1)}>
                <Traco d="M14.5 6l-6 6 6 6" />
              </button>
              <button type="button" title="Mover para depois" aria-label={'Mover a parte ' + (i + 1) + ' para depois'} disabled={k === o.length - 1} onClick={() => mover(k, k + 1)}>
                <Traco d="M9.5 6l6 6-6 6" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
