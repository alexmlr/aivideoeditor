// Enquadramento do vídeo principal (em todas as etapas, pelo botão da prévia; no Upload, também com dois cliques no quadro).
// Vale para todas as etapas: a prévia, o MP4 e o XML usam o mesmo enq. O ajuste só é gravado ao concluir.
// O quadro acompanha a linha do tempo: passando para outra parte, o ajuste passa a ser o dela.
import { useEffect, useRef, useState } from 'react'
import { ordemPartes } from '../core/partes'
import { Traco } from './ControleVoz'
import { enqIgual, enqLimpa } from './enquadramento'
import { FocoEnquadramento } from './FocoEnquadramento'
import { QuadroVivo } from './QuadroVivo'
import { ehVertical, useEditor, type Enquadramento } from './store'

interface Props {
  /** A prévia (onde o foco aparece) e o vídeo que ela mostra agora. */
  alvo: () => Element | null
  video: () => HTMLVideoElement | null | undefined
  /** A parte sob a agulha agora (id). */
  parte: () => number | undefined
  /** Leva a agulha até uma parte. */
  irParaParte: (id: number) => void
  aoFechar: () => void
}

export function JanelaEnquadramento({ alvo, video, parte, irParaParte, aoFechar }: Props) {
  const fontes = useEditor((s) => s.fontes)
  const vertical = ehVertical(fontes)
  const [selId, setSelId] = useState(() => parte() ?? fontes[ordemPartes(fontes)[0] ?? 0]?.id)
  const parteRef = useRef(parte)
  parteRef.current = parte
  useEffect(() => {
    let laco = 0
    const ver = () => {
      const id = parteRef.current()
      if (id != null) setSelId(id)
      laco = requestAnimationFrame(ver)
    }
    ver()
    return () => cancelAnimationFrame(laco)
  }, [])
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
      alvo={alvo}
      chave={f.id}
      enq={enq}
      w={f.w}
      h={f.h}
      vertical={vertical}
      aoMudar={(n) => setEnqs((a) => ({ ...a, [f.id]: n }))}
      aoFechar={fechar}
      midia={(style) => (
        <QuadroVivo
          // só o vídeo desta parte: ao trocar, o da anterior ainda pode estar na tela
          pegar={() => {
            const v = video()
            return v && f.url && (v.dataset.src || v.src) === f.url ? v : null
          }}
          style={style}
          reserva={f.thumb ? <img alt="" src={f.thumb} style={style} /> : null}
        />
      )}
      topo={
        fontes.length > 1 && (
          <>
            <div className="enqchips">
              {ordemPartes(fontes).map((i) => (
                <button key={fontes[i].id} type="button" className={fontes[i].id === f.id ? 'on' : ''} title={fontes[i].name} onClick={() => irParaParte(fontes[i].id)}>
                  Parte {i + 1}
                </button>
              ))}
            </div>
            <button type="button" disabled={iguais} onClick={() => setEnqs(Object.fromEntries(fontes.map((o) => [o.id, enqLimpa(enq, o.w, o.h, vertical)])))}>
              {iguais && <Traco d="M6 12.5l4 4 8-9" />}
              {iguais ? 'Igual em todas' : 'Aplicar a todas'}
            </button>
          </>
        )
      }
    />
  )
}
