// Enquadramento na etapa Upload: o quadro (arrastar = posição, roda = zoom, dois cliques = modo de foco) e os controles ao
// lado. O vídeo só toca pelo play da linha do tempo das partes.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { enqEstilo, enqIgual, enqLimpa, enqPadrao, quadroFinal, zoomMinimo } from './enquadramento'
import { useEditor, type Enquadramento, type FonteVideo } from './store'
import { pararEnq, useTocaEnq } from './tocaEnq'
import { LinhasGrade } from './BotaoGrade'
import { ligarSomUpload } from './somUpload'

interface Props {
  fonte: FonteVideo
  fontes: FonteVideo[]
  vertical: boolean
  /** Botão "Trocar vídeos", que fica dentro do editor. */
  trocar?: ReactNode
  aoPiscar?: (ids: number[]) => void
  /** As peças para a tela posicionar: o quadro ocupa a célula onde for posto (no vertical, a altura toda; no horizontal, a largura). */
  pecas: (p: { quadro: ReactNode; controles: ReactNode }) => ReactNode
  /** Grade escolhida no botão da prévia (0 = sem grade). */
  grade: number
  /** Dois cliques no quadro: abre o modo de foco. */
  aoExpandir: () => void
}

export function EnquadramentoEditor({ fonte: f, fontes, vertical, trocar, aoPiscar, pecas, grade, aoExpandir }: Props) {
  const atualizarFonte = useEditor((s) => s.atualizarFonte)
  const set = useEditor((s) => s.set)
  const Q = quadroFinal(vertical)
  const stageRef = useRef<HTMLDivElement>(null)
  const [tam, setTam] = useState<{ w: number; h: number } | null>(null)
  const [todasOk, setTodasOk] = useState(false)
  const e = f.enq
  const zMin = zoomMinimo(f.w, f.h, e.r, vertical)

  const mudar = useCallback(
    (novo: Enquadramento) => atualizarFonte(f.id, { enq: enqLimpa(novo, f.w, f.h, vertical) }),
    [atualizarFonte, f.id, f.w, f.h, vertical],
  )

  // o quadro ocupa a célula (no vertical, a altura; no horizontal, a largura, sem passar da altura)
  useLayoutEffect(() => {
    const cel = stageRef.current?.parentElement
    if (!cel) return
    const medir = () => {
      const cs = getComputedStyle(cel)
      const aw = cel.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
      let ah = cel.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)
      // tela estreita (as colunas empilham e a célula não tem altura): um tamanho fixo
      if (ah < 160) ah = Math.round(Math.min(560, Math.max(320, innerHeight * 0.6)))
      let h: number
      let w: number
      if (Q.h > Q.w) {
        h = ah
        w = (h * Q.w) / Q.h
      } else {
        w = aw
        h = (w * Q.h) / Q.w
        if (h > ah) {
          h = ah
          w = (h * Q.w) / Q.h
        }
      }
      const nw = Math.max(1, Math.round(w))
      const nh = Math.max(1, Math.round(h))
      setTam((t) => (t && Math.abs(t.w - nw) <= 1 && Math.abs(t.h - nh) <= 1 ? t : { w: nw, h: nh }))
    }
    medir()
    const ro = new ResizeObserver(medir)
    ro.observe(cel)
    return () => ro.disconnect()
  }, [Q.w, Q.h])

  // arrastar = posição; roda do mouse = zoom
  const ini = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null)
  const [arrasta, setArrasta] = useState(false)
  useEffect(() => {
    const st = stageRef.current
    if (!st) return
    const roda = (ev: WheelEvent) => {
      ev.preventDefault()
      const at = useEditor.getState().fontes.find((x) => x.id === f.id)!.enq
      mudar({ ...at, z: Math.max(zoomMinimo(f.w, f.h, at.r, vertical), Math.min(3, at.z * (ev.deltaY < 0 ? 1.04 : 1 / 1.04))) })
    }
    st.addEventListener('wheel', roda, { passive: false })
    return () => st.removeEventListener('wheel', roda)
  }, [f.id, f.w, f.h, vertical, mudar])

  const N = fontes.length
  const iguais = fontes.filter((o) => enqIgual(o.enq, e)).length
  const msg = N < 2 ? '' : iguais === N ? `✓ Mesmo enquadramento em todas as ${N} partes` : iguais > 1 ? `${iguais} de ${N} partes com este enquadramento` : 'Só esta parte está com este enquadramento'
  const aplicado = enqIgual(f.enqOk, e)

  const estilo = enqEstilo(e, f.w, f.h, Q.w, Q.h) as CSSProperties
  const quadro = (
        <div
          ref={stageRef}
          className={'enqstage' + (arrasta ? ' arrasta' : '')}
          style={{ width: tam?.w, height: tam?.h, visibility: tam ? undefined : 'hidden' }}
          onDoubleClick={aoExpandir}
          onPointerDown={(ev) => {
            if (ev.button !== 0) return
            ini.current = { x: ev.clientX, y: ev.clientY, ox: e.ox, oy: e.oy }
            ev.currentTarget.setPointerCapture(ev.pointerId)
            setArrasta(true)
          }}
          onPointerMove={(ev) => {
            const i = ini.current
            if (!i) return
            const st = ev.currentTarget
            mudar({ ...e, ox: i.ox + (ev.clientX - i.x) / st.clientWidth, oy: i.oy + (ev.clientY - i.y) / st.clientHeight })
          }}
          onPointerUp={() => {
            ini.current = null
            setArrasta(false)
          }}
          onPointerCancel={() => {
            ini.current = null
            setArrasta(false)
          }}
        >
          {f.ok && f.url ? (
            <VideoParado fonte={f} style={estilo} />
          ) : (
            <img alt="" src={f.thumb || ''} style={estilo} />
          )}
          <LinhasGrade d={grade} />
        </div>
  )
  const controles = (
      <div className="enqside">
        <div className="enqtop">
          <span className="lab">Enquadramento</span>
          <span className={'enqmsg' + (N > 1 && iguais === N ? ' ok' : '')}>{msg}</span>
        </div>
        <h3>{(N > 1 ? `Parte ${fontes.indexOf(f) + 1} · ` : '') + f.name}</h3>
        <div className="enqrow">
          Zoom
          <input type="range" min={Math.ceil(Math.round(zMin * 1e4) / 100)} max={300} step={1} value={Math.round(e.z * 100)} aria-label="Zoom" onChange={(ev) => mudar({ ...e, z: +ev.target.value / 100 })} />
          <b>{Math.round(e.z * 100)}%</b>
        </div>
        <div className="enqbtns">
          <button type="button" onClick={() => mudar({ ...e, ox: 0, oy: 0 })}>Centralizar</button>
          <button type="button" onClick={() => mudar(enqPadrao())}>Voltar ao padrão</button>
          {N > 1 && (
            <button
              type="button"
              onClick={() => {
                set({ fontes: useEditor.getState().fontes.map((o) => (o.id === f.id ? o : { ...o, enq: enqLimpa({ ...e }, o.w, o.h, vertical) })) })
                setTodasOk(true)
                setTimeout(() => setTodasOk(false), 2500)
                aoPiscar?.(fontes.map((o) => o.id))
              }}
            >
              {todasOk ? '✓ Aplicado a todas' : 'Aplicar a todas as partes'}
            </button>
          )}
        </div>
          <button
            type="button"
            className={'btnp enqaplicar' + (aplicado ? ' feito' : '')}
            onClick={() => {
              atualizarFonte(f.id, { enqOk: { ...e } })
              aoPiscar?.([f.id])
            }}
          >
            {aplicado ? '✓ Enquadramento aplicado' : 'Aplicar enquadramento'}
          </button>
        {trocar}
      </div>
  )
  return <>{pecas({ quadro, controles })}</>
}

/**
 * Vídeo parado no quadro escolhido na agulha (f.enqT; padrão: metade do vídeo). Um seek de cada vez. No Upload, o play
 * da linha do tempo das partes faz ele tocar (com som) e, no fim da parte, passa para a seguinte.
 */
function VideoParado({ fonte: f, style }: { fonte: FonteVideo; style: React.CSSProperties }) {
  const ref = useRef<HTMLVideoElement>(null)
  const fila = useRef<{ ocupado: boolean; pend: number | null }>({ ocupado: false, pend: null })
  const tocando = useTocaEnq((s) => s.tocando)
  const tocandoRef = useRef(tocando)
  tocandoRef.current = tocando
  useEffect(() => {
    const v = ref.current
    if (!v) return
    const alvo = f.enqT ?? (f.dur || 0) / 2
    // tocando (ou já no quadro): não volta o vídeo
    if (tocandoRef.current || (v.readyState >= 1 && Math.abs(v.currentTime - alvo) < 0.04)) return
    const q = fila.current
    const seek = (t: number) => {
      if (q.ocupado) {
        q.pend = t
        return
      }
      q.ocupado = true
      v.currentTime = t
    }
    v.onseeked = () => {
      q.ocupado = false
      if (q.pend != null) {
        const t = q.pend
        q.pend = null
        seek(t)
      }
    }
    if (v.readyState >= 1) seek(alvo)
    else v.addEventListener('loadedmetadata', () => seek(alvo), { once: true })
  }, [f.enqT, f.dur, f.url])

  useEffect(() => {
    const v = ref.current
    if (!v || !tocando) return
    let vivo = true
    let laco = 0
    const conta = () => {
      if (!vivo) return
      useTocaEnq.setState({ id: f.id, t: v.currentTime })
      laco = requestAnimationFrame(conta)
    }
    const comecar = () => {
      if (!vivo) return
      const alvo = f.enqT ?? 0
      if (Math.abs(v.currentTime - alvo) > 0.05) v.currentTime = alvo
      // o som passa pelo medidor de pico da linha do tempo
      ligarSomUpload(v)
      v.muted = false
      // se o navegador não deixar tocar com som, toca mudo
      v.play()
        .catch(() => {
          v.muted = true
          return v.play()
        })
        .then(conta, () => pararEnq())
    }
    // no fim da parte: a seguinte, do começo (na última, para)
    const fim = () => {
      const ed = useEditor.getState()
      const k = ed.fontes.findIndex((x) => x.id === f.id)
      const prox = ed.fontes[k + 1]
      ed.atualizarFonte(f.id, { enqT: Math.max(0, (f.dur || v.duration || 0) - 0.05) })
      if (!prox) return pararEnq()
      ed.atualizarFonte(prox.id, { enqT: 0 })
      ed.set({ fonteSel: prox.id })
    }
    v.addEventListener('ended', fim)
    if (v.readyState >= 1) comecar()
    else v.addEventListener('loadedmetadata', comecar, { once: true })
    return () => {
      vivo = false
      cancelAnimationFrame(laco)
      v.removeEventListener('ended', fim)
      v.removeEventListener('loadedmetadata', comecar)
      if (!v.paused) {
        v.pause()
        // parou no meio: o quadro escolhido passa a ser onde parou
        if (!v.ended) useEditor.getState().atualizarFonte(f.id, { enqT: v.currentTime })
      }
      v.muted = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tocando, f.id])
  return <video ref={ref} src={f.url} muted playsInline preload="auto" style={style} />
}
