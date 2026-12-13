// Enquadramento da mídia de um insert (imagem ou vídeo enviado): arrastar = posição, roda/controle = zoom 100–300%.
// Aberta pelo botão da caixa no roteiro ou do bloco na linha do tempo. "Aplicar" grava em v.enq (prévia, MP4 e XML);
// fechar no ✕, com Esc ou clicando fora descarta.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { insDe } from '../core/inserts'
import type { Fala } from '../core/tipos'
import { definirEnqInsert, type Insert } from './buscaInserts'
import { enqEstilo, enqLimpaMidia, enqPadrao, posParaZoom, quadroFinal, ZOOM_MAX, ZOOM_MIN, ZOOM_POS_100, zoomParaPos } from './enquadramento'
import { useEnqInsert } from './insercaoPool'
import { previaAtual } from './previa'
import { ehVertical, useEditor, type Enquadramento } from './store'

export function JanelaEnqInsert() {
  const uid = useEnqInsert((s) => s.uid)
  const camada = useEnqInsert((s) => s.camada)
  const it = useEditor((s) => (uid == null ? null : (s.items.find((x) => x.uid === uid) as Fala | undefined) || null))
  const v = it ? insDe(it, camada) : undefined
  if (uid == null || !v || v.kind !== 'up') return null
  return <Janela key={uid + ':' + camada} uid={uid} camada={camada} v={v as Insert} />
}

function Janela({ uid, camada, v }: { uid: number; camada: number; v: Insert }) {
  const fontes = useEditor((s) => s.fontes)
  const vertical = ehVertical(fontes)
  const Q = quadroFinal(vertical)
  const ref = useRef<HTMLDialogElement>(null)
  const stRef = useRef<HTMLDivElement>(null)
  const [e, setE] = useState<Enquadramento>(() => ({ ...(v.enq || enqPadrao()) }))
  const [tam, setTam] = useState({ w: 480, h: 270 })
  const limpa = (n: Enquadramento) => enqLimpaMidia(n, v.w, v.h, vertical)
  const estilo = enqEstilo(e, v.w, v.h, Q.w, Q.h) as React.CSSProperties

  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
  }, [])

  useLayoutEffect(() => {
    const medir = () => {
      const maxW = Math.min(innerWidth * 0.92, 1400) - 340
      const maxH = innerHeight * 0.78 - 60
      const h = Math.min(maxH, (maxW * Q.h) / Q.w)
      setTam({ w: Math.round((h * Q.w) / Q.h), h: Math.round(h) })
    }
    medir()
    addEventListener('resize', medir)
    return () => removeEventListener('resize', medir)
  }, [Q.w, Q.h])

  // roda do mouse = zoom
  useEffect(() => {
    const st = stRef.current
    if (!st) return
    const roda = (ev: WheelEvent) => {
      ev.preventDefault()
      setE((a) => {
        let z = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, a.z * (ev.deltaY < 0 ? 1.04 : 1 / 1.04)))
        if (Math.abs(z - 1) < 0.03) z = 1 // ímã no 100%
        return limpa({ ...a, z })
      })
    }
    st.addEventListener('wheel', roda, { passive: false })
    return () => st.removeEventListener('wheel', roda)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const fechar = (aplicar: boolean) => {
    if (aplicar) {
      definirEnqInsert(uid, e, camada)
      // repinta a prévia (parada) com o enquadramento novo
      const p = previaAtual.p
      if (p) p.irPara(p.currentTime, true)
    }
    ref.current?.close()
    useEnqInsert.setState({ uid: null })
  }

  const ini = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null)
  const [arrasta, setArrasta] = useState(false)
  return (
    <dialog
      ref={ref}
      className="dlg dlgenq dlgenqins"
      aria-label="Enquadramento da mídia"
      onCancel={(ev) => {
        ev.preventDefault()
        fechar(false)
      }}
      onClick={(ev) => {
        if (ev.target === ref.current) fechar(false)
      }}
    >
      <div className="dlghead">
        <b>Enquadramento da mídia</b>
        <button type="button" className="dlgx" aria-label="Fechar" onClick={() => fechar(false)}>
          ✕
        </button>
      </div>
      <div className="dlgbody">
        <div className="enq">
          <div className="enqcol" style={{ width: tam.w }}>
            <div
              ref={stRef}
              className={'enqstage' + (arrasta ? ' arrasta' : '')}
              style={{ width: tam.w, height: tam.h }}
              onPointerDown={(ev) => {
                ini.current = { x: ev.clientX, y: ev.clientY, ox: e.ox, oy: e.oy }
                ev.currentTarget.setPointerCapture(ev.pointerId)
                setArrasta(true)
              }}
              onPointerMove={(ev) => {
                const i = ini.current
                if (!i) return
                const st = ev.currentTarget
                setE(limpa({ z: e.z, ox: i.ox + (ev.clientX - i.x) / st.clientWidth, oy: i.oy + (ev.clientY - i.y) / st.clientHeight }))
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
              {v.isVideo && v.url ? (
                <video src={v.url + '#t=' + Math.min(1, (v.dur || 2) / 3).toFixed(2)} muted playsInline preload="auto" style={estilo} />
              ) : (
                <img alt="" src={v.url || v.thumb || ''} style={estilo} />
              )}
              <div className="grade" />
            </div>
          </div>
          <div className="enqside">
            <div className="enqtop">
              <span className="lab">Enquadramento</span>
            </div>
            <h3>{v.name}</h3>
            <div className="tsub">
              Arraste a mídia para posicionar e use o zoom. É como ela vai aparecer na prévia, no MP4 e no XML (quadro{' '}
              {vertical ? 'vertical 9:16' : 'horizontal 16:9'}).
            </div>
            <div className={'enqrow zoomins' + (e.z < 1 ? ' menor' : '')}>
              Zoom
              <input
                type="range"
                min={0}
                max={1000}
                step={1}
                value={zoomParaPos(e.z)}
                aria-label="Zoom"
                aria-valuetext={Math.round(e.z * 100) + '%'}
                style={{ '--p100': ZOOM_POS_100 + '%' } as React.CSSProperties}
                onChange={(ev) => setE(limpa({ ...e, z: posParaZoom(+ev.target.value) }))}
              />
              <b>{Math.round(e.z * 100)}%</b>
            </div>
            {e.z < 1 && <div className="zoomaviso">Abaixo de 100%, a mídia fica menor que o quadro e sobra borda em volta.</div>}
            <div className="enqbtns">
              <button type="button" onClick={() => setE(limpa({ ...e, ox: 0, oy: 0 }))}>
                Centralizar
              </button>
              <button type="button" onClick={() => setE(enqPadrao())}>
                Voltar ao padrão
              </button>
            </div>
            <button type="button" className="btnp enqaplicar" onClick={() => fechar(true)}>
              Aplicar enquadramento
            </button>
          </div>
        </div>
      </div>
    </dialog>
  )
}
