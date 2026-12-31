// Decupagem: a ordem das partes do vídeo. Arrastar um cartão (ou ‹ ›) muda a ordem; os tempos, os cortes e o roteiro acompanham.
// No vídeo vertical (grande) elas são o centro da tela: o quadro, o começo do que é dito em cada uma e, com um clique, a prévia vai até ela.
import { useMemo, useState, type CSSProperties } from 'react'
import { aplicarOrdem, textoDe } from '../core/cortes'
import { ordemPartes } from '../core/partes'
import type { Fala } from '../core/tipos'
import { useAgora } from './agora'
import { Traco } from './ControleVoz'
import { fmtDur } from './formato'
import { previaAtual } from './previa'
import { IconeTocar } from './IconeTocar'
import { useEditor } from './store'
import './decupagem.css'

/** Quanto do que é dito aparece no cartão (letras). */
const LETRAS = 300

/** O que ficou no vídeo de cada parte: onde começa (T) e o começo do texto. */
function useComecos() {
  const items = useEditor((s) => s.items)
  return useMemo(() => {
    const m = new Map<number, { T: number; txt: string }>()
    for (const it of items) {
      if (it.type !== 'row') continue
      const f = it as Fala
      if (f.parte == null || f.cut || f.start == null || !f.words?.length) continue
      const ws = f.words?.filter((w) => !w.cut)
      if (ws && !ws.length) continue
      const a = m.get(f.parte)
      if (!a) m.set(f.parte, { T: ws?.[0].s ?? f.start, txt: ws ? textoDe(ws) : (f.t ?? '') })
      else if (a.txt.length < LETRAS) a.txt += ' ' + (ws ? textoDe(ws) : (f.t ?? ''))
    }
    return m
  }, [items])
}

export function OrdemPartes({ grande = false }: { grande?: boolean }) {
  const fontes = useEditor((s) => s.fontes)
  const comecos = useComecos()
  const falaAgora = useAgora((s) => s.fala)
  const agora = useEditor((s) => (s.items[falaAgora] as Fala | undefined)?.parte)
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
    <section className={'partes' + (grande ? ' grande' : '') + (o.length > 6 ? ' muitas' : '')} aria-label="Ordem das partes" style={{ '--n': o.length } as CSSProperties}>
      <header className="cpcab">
        <i className="blic">
          <Traco d="M4 7.5h11M4 12h7M4 16.5h11M17.5 9.5L20 12l-2.5 2.5" />
        </i>
        <b>{grande ? 'Partes do vídeo' : 'Ordem das partes'}</b>
        <small>{grande ? 'Clique para ver. Arraste para mudar a ordem.' : 'Arraste para reordenar'}</small>
      </header>
      <div className="ptiles">
        {o.map((i, k) => (
          <div
            key={fontes[i].id}
            // de que lado do cartão a parte arrastada vai entrar
            className={'ptile' + (grande && agora === i ? ' agora' : '') + (de === k ? ' arrastando' : '') + (de != null && alvo === k && de !== k ? (de < k ? ' alvo depois' : ' alvo antes') : '')}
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
              {grande && <em>{k + 1}</em>}
              <small>{fmtDur(fontes[i].dur)}</small>
              {grande && comecos.has(i) && (
                <button type="button" title="Ver esta parte na prévia" aria-label={'Ver a parte ' + (i + 1) + ' na prévia'} onClick={() => previaAtual.p?.irPara(comecos.get(i)!.T, true)}>
                  <IconeTocar tocando={false} />
                </button>
              )}
            </div>
            <div className="ptx">
              <b>
                Parte {i + 1}
                {grande && <i>{fmtDur(fontes[i].dur)}</i>}
              </b>
              <span>{fontes[i].name.replace(/\.[^.]+$/, '')}</span>
              {grande && <p>{comecos.get(i)?.txt || 'Toda a fala desta parte foi cortada.'}</p>}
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
