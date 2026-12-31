// Linha do tempo da etapa Upload, igual à da Decupagem (tempo, tocar, do começo, zoom, régua e faixa):
// as partes em sequência, um bloco por parte. Clicar ou arrastar escolhe a parte e o quadro do enquadramento; o play toca
// o vídeo no quadro e passa de uma parte para a outra.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { TituloLinha, Tocador, VelocLinha, ZoomLinha } from './ControlesLinha'
import { fmtAgulha, fmtT } from './enquadramento'
import { FaixaCarregando } from './FaixaCarregando'
import { MedidorAudio } from './MedidorAudio'
import { andamentoCopia, resumoProcesso } from './processar'
import { acaoRoda, acumuladorRoda, PASSO_ZOOM_TECLA, teclaZoom, zoomMaximo } from './rodaLinha'
import { useEditor } from './store'
import { inicioPartes, parteNoTempo, pararEnq, useTocaEnq } from './tocaEnq'
import './cortes.css'
import './linha.css'

const PASSOS_REGUA = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300]
const REGUA_PX = 80

export function LinhaPartes() {
  const fontes = useEditor((s) => s.fontes)
  const fonteSel = useEditor((s) => s.fonteSel)
  const atualizarFonte = useEditor((s) => s.atualizarFonte)
  const set = useEditor((s) => s.set)
  const toca = useTocaEnq()
  // enquanto o vídeo é processado, a faixa mostra a etapa em andamento
  const proc = useEditor((s) => s.proc)
  const { fazendo, pct, tipo } = resumoProcesso(proc, fontes.length, andamentoCopia(fontes))
  const durs = useMemo(() => fontes.map((f) => f.dur || 0), [fontes])
  const { ini, total: D } = useMemo(() => inicioPartes(durs), [durs])
  const sel = Math.max(0, fontes.findIndex((f) => f.id === fonteSel))
  const fs = fontes[sel]
  // onde a agulha está: tocando, o tempo do vídeo; parada, o quadro escolhido da parte selecionada
  const kTocando = toca.tocando ? fontes.findIndex((f) => f.id === toca.id) : -1
  const t = kTocando >= 0 ? ini[kTocando] + toca.t : fs ? ini[sel] + (fs.enqT ?? (fs.dur || 0) / 2) : 0

  const scrollRef = useRef<HTMLDivElement>(null)
  const lineRef = useRef<HTMLDivElement>(null)
  const hovRef = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState(0)
  const [largura, setLargura] = useState(800)
  const [arrastando, setArrastando] = useState(false)
  const zoomMax = zoomMaximo(D)
  const fator = Math.pow(zoomMax, zoom / 100)

  // saindo do Upload, o quadro para de tocar
  useEffect(() => pararEnq, [])

  useLayoutEffect(() => {
    const el = lineRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setLargura(el.offsetWidth || 800))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // zoom mantendo o ponto sob a âncora (a agulha, ou o mouse na roda)
  const ancoraZoom = useRef<{ frac: number; ancora: number } | null>(null)
  const aplicaZoom = (v: number, ancoraX?: number) => {
    const sc = scrollRef.current!
    const antes = lineRef.current!.offsetWidth || 1
    const ancora = ancoraX == null ? sc.clientWidth / 2 : ancoraX
    ancoraZoom.current = { frac: (sc.scrollLeft + ancora) / antes, ancora }
    setZoom(Math.min(100, Math.max(0, v)))
  }
  useLayoutEffect(() => {
    const a = ancoraZoom.current
    if (!a) return
    ancoraZoom.current = null
    scrollRef.current!.scrollLeft = a.frac * lineRef.current!.offsetWidth - a.ancora
  }, [zoom])
  const ancoraAgulha = () => (D ? (t / D) * (lineRef.current?.offsetWidth || 0) - (scrollRef.current?.scrollLeft || 0) : 0)
  // os valores de agora para a roda e as teclas (os ouvintes ficam ligados uma vez só)
  const agora = useRef({ t, D, irPara: (_x: number) => {}, zoomTecla: (_s: number) => {} })
  useEffect(() => {
    const sc = scrollRef.current!
    const soma = acumuladorRoda()
    const roda = (e: WheelEvent) => {
      // roda = anda com a agulha; Ctrl + roda (ou a pinça) = zoom no ponto do mouse; Shift + roda rola a linha
      const { t: t0, D: d0, irPara: ir } = agora.current
      const a = acaoRoda(e, d0 * (sc.clientWidth / (lineRef.current!.offsetWidth || 1)))
      if (!a) return
      e.preventDefault()
      if (a.tipo === 'zoom') {
        const r = sc.getBoundingClientRect()
        setZoom((z) => {
          const antes = lineRef.current!.offsetWidth || 1
          const ancora = e.clientX - r.left
          ancoraZoom.current = { frac: (sc.scrollLeft + ancora) / antes, ancora }
          return Math.min(100, Math.max(0, z + a.d))
        })
        return
      }
      if (d0) ir(soma(t0, a.d, d0 - 0.01))
    }
    // teclas − e =: zoom out e zoom in (a agulha fica no lugar)
    const tecla = (e: KeyboardEvent) => {
      const s = teclaZoom(e)
      if (!s || !sc.offsetParent) return
      e.preventDefault()
      agora.current.zoomTecla(s)
    }
    sc.addEventListener('wheel', roda, { passive: false })
    addEventListener('keydown', tecla)
    return () => {
      sc.removeEventListener('wheel', roda)
      removeEventListener('keydown', tecla)
    }
  }, [])

  /** Leva a agulha ao tempo x da sequência: escolhe a parte e o quadro dela. */
  const irPara = (x: number) => {
    const { k, local } = parteNoTempo(durs, x)
    if (k < 0) return
    const f = fontes[k]
    atualizarFonte(f.id, { enqT: local })
    if (f.id !== fonteSel) set({ fonteSel: f.id })
  }
  agora.current = { t, D, irPara, zoomTecla: (s) => aplicaZoom(zoom + s * PASSO_ZOOM_TECLA, ancoraAgulha()) }
  const porX = (e: React.PointerEvent) => {
    const tl = lineRef.current!.querySelector('.tl')!.getBoundingClientRect()
    irPara(Math.min(1, Math.max(0, (e.clientX - tl.left) / tl.width)) * D)
  }
  const fr = 1 / (fs?.fps || 29.97)

  const regua = useMemo(() => {
    if (!D) return []
    const step = PASSOS_REGUA.find((s) => s >= (D * REGUA_PX) / Math.max(1, largura)) || 600
    const minor = step / 5
    const rot = (x: number) => (step < 1 ? x.toFixed(1).replace('.', ',') + 's' : x < 60 ? Math.round(x) + 's' : fmtT(x))
    const out: { left: number; mj: boolean; rot: string | null }[] = []
    for (let k = 0; k <= Math.round(D / minor); k++) {
      const x = k * minor
      const mj = Math.abs(x / step - Math.round(x / step)) < 1e-6
      const left = (x / D) * 100
      out.push({ left, mj, rot: mj && (left / 100) * largura + 38 <= largura ? rot(x) : null })
    }
    return out
  }, [D, largura])

  const p = D ? Math.min(1, Math.max(0, t / D)) : 0
  const N = fontes.length
  return (
    <div className="edv uptl">
      <div className="card vstrip">
        <Tocador
          agora={fmtT(t)}
          total={'/ ' + fmtT(D)}
          p={p}
          tocando={toca.tocando}
          parado={!D || !fs?.url || !fs.ok}
          aoTocar={() => {
            if (toca.tocando) return pararEnq()
            // no fim da última parte, recomeça do começo
            if (D - t < 0.1) irPara(0)
            useTocaEnq.setState({ tocando: true })
          }}
          aoComeco={() => {
            pararEnq()
            irPara(0)
            // espera o quadro da 1ª parte montar no começo
            requestAnimationFrame(() => useTocaEnq.setState({ tocando: true }))
          }}
        />
        <div className="tlhead">
          <TituloLinha />
          <VelocLinha />
          <ZoomLinha id="uptzoom" zoom={zoom} fator={fator} aoMudar={(v) => aplicaZoom(v, ancoraAgulha())} />
        </div>
        <div className="tscroll" ref={scrollRef}>
          <div
            className={'tline' + (arrastando ? ' arrastando' : '')}
            ref={lineRef}
            style={{ width: fator * 100 + '%' }}
            role="slider"
            tabIndex={0}
            aria-label="Linha do tempo das partes: escolhe a parte e o quadro do enquadramento"
            aria-valuenow={Math.round(t)}
            aria-valuemin={0}
            aria-valuemax={Math.round(D)}
            onPointerDown={(e) => {
              if (!D || e.button !== 0) return
              pararEnq()
              setArrastando(true)
              e.currentTarget.setPointerCapture(e.pointerId)
              porX(e)
            }}
            onPointerMove={(e) => {
              if (arrastando) porX(e)
              const h = hovRef.current
              const tl = lineRef.current?.querySelector('.tl')?.getBoundingClientRect()
              if (!h || !tl || !D) return
              const q = Math.min(1, Math.max(0, (e.clientX - tl.left) / tl.width))
              h.hidden = Math.abs(q - p) * tl.width < 46
              h.style.left = q * 100 + '%'
              h.classList.toggle('borda-esq', q < 0.03)
              h.classList.toggle('borda-dir', q > 0.97)
              const { k } = parteNoTempo(durs, q * D)
              h.firstElementChild!.textContent = fmtAgulha(q * D) + (N > 1 ? ' · Parte ' + (k + 1) : '')
            }}
            onPointerLeave={() => {
              if (hovRef.current) hovRef.current.hidden = true
            }}
            onPointerUp={() => setArrastando(false)}
            onPointerCancel={() => setArrastando(false)}
            onKeyDown={(e) => {
              const d = ({ ArrowRight: e.shiftKey ? 5 : fr, ArrowLeft: e.shiftKey ? -5 : -fr, Home: -1e9, End: 1e9 } as Record<string, number>)[e.key]
              if (d == null) return
              e.preventDefault()
              pararEnq()
              irPara(t + d)
            }}
          >
            <div className="truler">
              {regua.map((r, k) => (
                <span key={k}>
                  <i className={r.mj ? 'mj' : ''} style={{ left: r.left + '%' }} />
                  {r.rot && <b style={{ left: r.left + '%' }}>{r.rot}</b>}
                </span>
              ))}
            </div>
            <div className={'tl' + (fazendo ? ' carregando' : '')}>
              {D > 0 &&
                fontes.map((f, k) => (
                  <div
                    key={f.id}
                    className={'tseg ap uppart' + (N > 1 && k === sel ? ' sel' : '')}
                    style={{ left: (ini[k] / D) * 100 + '%', width: (durs[k] / D) * 100 + '%' }}
                    title={(N > 1 ? 'Parte ' + (k + 1) + ' · ' : '') + f.name}
                  >
                    <span>{N > 1 ? 'Parte ' + (k + 1) : f.name}</span>
                  </div>
                ))}
              {fazendo && <FaixaCarregando txt={fazendo} pct={pct < 100 ? pct : null} tipo={tipo} />}
            </div>
            <div className="thover" ref={hovRef} hidden>
              <span className="thovtip" />
            </div>
            <div className={'tneedle' + (p < 0.06 ? ' borda-esq' : '') + (p > 0.94 ? ' borda-dir' : '')} style={{ left: p * 100 + '%' }}>
              <span className="thead" />
              <span className="ttip">{fmtAgulha(t)}</span>
            </div>
          </div>
        </div>
        {/* o medidor de pico do som do quadro */}
        <MedidorAudio origem="upload" />
      </div>
    </div>
  )
}
