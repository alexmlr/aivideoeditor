// Enquadramento do vídeo principal (em todas as etapas, pelo botão da prévia; no Upload, também com dois cliques no quadro).
// Vale para todas as etapas: a prévia, o MP4 e o XML usam o mesmo enq. O ajuste só é gravado ao concluir.
import { useState } from 'react'
import { ordemPartes } from '../core/partes'
import { enqIgual, enqLimpa } from './enquadramento'
import { FocoEnquadramento, fotoDoVideo } from './FocoEnquadramento'
import { ehVertical, useEditor, type Enquadramento } from './store'

interface Props {
  /** A prévia (onde o foco aparece) e o vídeo dela, parado no quadro à vista. */
  alvo: Element | null
  video: HTMLVideoElement | null | undefined
  /** A parte que está na prévia. */
  id?: number
  aoFechar: () => void
}

export function JanelaEnquadramento({ alvo, video, id, aoFechar }: Props) {
  const fontes = useEditor((s) => s.fontes)
  const vertical = ehVertical(fontes)
  const [ini] = useState(() => ({ alvo, id: id ?? fontes[ordemPartes(fontes)[0] ?? 0]?.id, foto: fotoDoVideo(video) }))
  const [selId, setSelId] = useState(ini.id)
  const [enqs, setEnqs] = useState<Record<number, Enquadramento>>(() => Object.fromEntries(fontes.map((f) => [f.id, f.enq])))
  const f = fontes.find((x) => x.id === selId) || fontes[0]
  if (!f) return null
  const enq = enqs[f.id] || f.enq
  const iguais = fontes.every((o) => enqIgual(enqs[o.id] || o.enq, enqLimpa(enq, o.w, o.h, vertical)))

  const fechar = (aplicar: boolean) => {
    if (aplicar) {
      const ed = useEditor.getState()
      ed.set({
        fontes: ed.fontes.map((o) => {
          const n = enqs[o.id]
          const mudou = !!n && !enqIgual(n, o.enq)
          return mudou || o.id === f.id ? { ...o, enq: mudou ? n : o.enq, enqOk: { ...(n || o.enq) } } : o
        }),
      })
    }
    aoFechar()
  }

  return (
    <FocoEnquadramento
      titulo="Enquadramento"
      alvo={ini.alvo}
      chave={f.id}
      enq={enq}
      w={f.w}
      h={f.h}
      vertical={vertical}
      aoMudar={(n) => setEnqs((a) => ({ ...a, [f.id]: n }))}
      aoFechar={fechar}
      midia={(style) =>
        (f.id === ini.id && ini.foto) || !(f.ok && f.url) ? (
          <img alt="" src={(f.id === ini.id && ini.foto) || f.thumb || ''} style={style} />
        ) : (
          <video src={f.url + '#t=' + (f.enqT ?? (f.dur || 0) / 2).toFixed(2)} poster={f.thumb} muted playsInline preload="auto" style={style} />
        )
      }
      topo={
        fontes.length > 1 && (
          <>
            <div className="enqchips">
              {ordemPartes(fontes).map((i) => (
                <button key={fontes[i].id} type="button" className={fontes[i].id === f.id ? 'on' : ''} title={fontes[i].name} onClick={() => setSelId(fontes[i].id)}>
                  Parte {i + 1}
                </button>
              ))}
            </div>
            <button type="button" disabled={iguais} onClick={() => setEnqs(Object.fromEntries(fontes.map((o) => [o.id, enqLimpa(enq, o.w, o.h, vertical)])))}>
              {iguais ? '✓ Igual em todas' : 'Aplicar a todas'}
            </button>
          </>
        )
      }
    />
  )
}
