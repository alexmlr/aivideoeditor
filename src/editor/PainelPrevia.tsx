// Cartão da prévia: vídeo editado, Tocar/Do começo com o tempo, zoom e linha do tempo (régua, trechos, marcas do
// que foi removido e agulha). Igual ao protótipo; a agulha e o tempo são pintados direto no DOM a cada quadro.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { marcasRemovidas } from '../core/cortes'
import { ed2src, keptGroups, rowKeepDur, src2ed } from '../core/trechos'
import { LEG_LIN, legendaBlocos, type BlocoLegenda } from '../core/validacao'
import type { Fala } from '../core/tipos'
import { useAgora, useTrechos } from './agora'
import { fmtAgulha, fmtT } from './enquadramento'
import { Previa, previaAtual, prontoPrevia, type Quadro } from './previa'

const PASSOS_REGUA = [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300]

interface Props {
  /** Vídeo vertical: os controles e a linha do tempo vão para esta faixa na largura toda (embaixo). */
  faixa?: HTMLElement | null
  /** Switch "Legendas" e a legenda no preview (da Validação em diante). */
  legendas?: boolean
  expandido: boolean
  aoExpandir: () => void
  aoEnquadrar: () => void
}

const CHAVE_LEGENDAS = 'edv-legendas'
/** Altura da letra da legenda, em fração da altura do preview (padrão do YouTube). */
const LEG_FONTE = 0.046

export function PainelPrevia({ faixa, legendas, expandido, aoExpandir, aoEnquadrar }: Props) {
  const { items, fontes, fps, ranges, edDur } = useTrechos()
  const prevRef = useRef<HTMLDivElement>(null)
  const tlineRef = useRef<HTMLDivElement>(null)
  const tscrollRef = useRef<HTMLDivElement>(null)
  const agRef = useRef<HTMLDivElement>(null)
  const tipRef = useRef<HTMLSpanElement>(null)
  const timeRef = useRef<HTMLSpanElement>(null)
  const [tocando, setTocando] = useState(false)
  const [zoom, setZoom] = useState(0)
  const [largura, setLargura] = useState(800)
  const [legOn, setLegOn] = useState(() => {
    try {
      return localStorage.getItem(CHAVE_LEGENDAS) !== '0'
    } catch {
      return true
    }
  })
  const legRef = useRef<HTMLDivElement>(null)
  const legBlocos = useMemo(() => (legendas ? legendaBlocos(items) : []), [legendas, items])
  const pronto = prontoPrevia(fontes)
  const copiando = fontes.some((f) => f.proxying)
  // dados mais recentes para o laço da prévia (que não re-renderiza)
  const at = useRef({ items, ranges, edDur, fps, arrastando: false, posArraste: 0, ultAg: -1, fator: 1, leg: [] as BlocoLegenda[], legTxt: '' })
  at.current = { ...at.current, items, ranges, edDur, fps, leg: legBlocos }

  const zoomMax = Math.max(1, (edDur || 0) / 5)
  const fator = Math.pow(zoomMax, zoom / 100)
  at.current.fator = fator

  // legenda: o bloco do roteiro sob a agulha (palavras mantidas), até 2 linhas, branca em fundo preto
  const pintaLegenda = useCallback((t: number) => {
    const el = legRef.current
    if (!el) return
    const c = at.current
    const b = c.leg.find((x) => t >= x.s - 0.05 && t < x.e)
    const txt = b ? b.l.join('|') : ''
    if (txt !== c.legTxt) {
      c.legTxt = txt
      el.replaceChildren(
        ...(b ? b.l.flatMap((l, k) => { const sp = document.createElement('span'); sp.textContent = l; return k ? [document.createElement('br'), sp] : [sp] }) : []),
      )
    }
    // a letra segue a altura do preview; no vídeo em pé também a largura, para a linha (42 caracteres) caber inteira
    const pv = prevRef.current
    const h = (pv?.clientHeight || 300) * LEG_FONTE
    const w = ((pv?.clientWidth || 533) * 0.94) / (LEG_LIN * 0.55)
    el.style.fontSize = Math.max(10, Math.round(Math.min(h, w))) + 'px'
  }, [])

  const pintaAgulha = useCallback((x: number, seguir: boolean) => {
    const n = agRef.current
    const tln = tlineRef.current
    const { edDur: D, fator: F } = at.current
    if (!n || !tln) return
    const p = D ? Math.min(1, Math.max(0, x / D)) : 0
    n.style.left = p * 100 + '%'
    tipRef.current!.textContent = fmtAgulha(x)
    if (seguir && F > 1) {
      const sc = tscrollRef.current!
      const px = p * tln.offsetWidth
      if (px < sc.scrollLeft + 30 || px > sc.scrollLeft + sc.clientWidth - 30) sc.scrollLeft = px - sc.clientWidth * 0.15
    }
    n.classList.toggle('borda-esq', p < 0.06)
    n.classList.toggle('borda-dir', p > 0.94)
    tln.setAttribute('aria-valuenow', String(Math.round(x)))
    tln.setAttribute('aria-valuemax', String(Math.round(D)))
    tln.setAttribute('aria-valuetext', fmtAgulha(x) + ' de ' + fmtAgulha(D))
  }, [])

  const aoQuadro = useCallback(
    (q: Quadro) => {
      const c = at.current
      const t = q.t
      if (timeRef.current) timeRef.current.textContent = q.trecho ? 'trecho ' + fmtT(t) + ' · cortes não pulados' : fmtT(src2ed(c.ranges, c.edDur, t)) + ' / ' + fmtT(c.edDur)
      setTocando(q.tocando)
      const xAg = c.arrastando ? c.posArraste * c.edDur : src2ed(c.ranges, c.edDur, t)
      pintaAgulha(xAg, !c.arrastando && Math.abs(xAg - c.ultAg) > 1e-3)
      c.ultAg = xAg
      // a fala e a palavra sob a agulha ficam destacadas (o roteiro rola para mostrá-las)
      const fala = c.items.findIndex((i) => i.type === 'row' && i.start != null && t >= i.start && t <= i.end)
      let palavra = -1
      const it = c.items[fala] as Fala | undefined
      if (it && it.words && it.words.length) palavra = it.words.findIndex((w) => t >= w.s - 0.02 && t <= w.e + 0.08)
      const a = useAgora.getState()
      if (a.fala !== fala || a.palavra !== palavra) useAgora.setState({ fala, palavra })
      pintaLegenda(t)
    },
    [pintaAgulha, pintaLegenda],
  )

  // a prévia nasce quando todas as partes tocam no navegador e morre ao sair da etapa
  const chaveFontes = fontes.map((f) => f.url).join('|')
  useEffect(() => {
    if (!pronto || !prevRef.current) return
    const p = new Previa(prevRef.current, fontes, aoQuadro)
    previaAtual.p = p
    return () => {
      p.destruir()
      if (previaAtual.p === p) previaAtual.p = null
      useAgora.setState({ fala: -1, palavra: -1 })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pronto, chaveFontes, aoQuadro])

  useEffect(() => {
    previaAtual.p?.setRanges(ranges, edDur, fontes)
    previaAtual.p?.aplicarEnquadramento(fontes)
  }, [ranges, edDur, fontes, pronto])

  useLayoutEffect(() => {
    const tln = tlineRef.current
    if (!tln) return
    const ro = new ResizeObserver(() => setLargura(tln.offsetWidth || 800))
    ro.observe(tln)
    return () => ro.disconnect()
  }, [faixa])

  // ---- zoom: mantém o ponto sob a âncora (a agulha, ou o mouse na roda) ----
  const ancoraZoom = useRef<{ frac: number; ancora: number } | null>(null)
  const aplicaZoom = (v: number, ancoraX?: number) => {
    const sc = tscrollRef.current!
    const antes = tlineRef.current!.offsetWidth || 1
    const ancora = ancoraX == null ? sc.clientWidth / 2 : ancoraX
    ancoraZoom.current = { frac: (sc.scrollLeft + ancora) / antes, ancora }
    setZoom(Math.min(100, Math.max(0, v)))
  }
  useLayoutEffect(() => {
    const a = ancoraZoom.current
    if (!a) return
    ancoraZoom.current = null
    const sc = tscrollRef.current!
    sc.scrollLeft = a.frac * tlineRef.current!.offsetWidth - a.ancora
  }, [zoom])
  const ancoraAgulha = () => agRef.current!.offsetLeft - tscrollRef.current!.scrollLeft
  useEffect(() => {
    const sc = tscrollRef.current!
    const roda = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.altKey)) return // Ctrl/Alt + roda = zoom, como nos editores
      e.preventDefault()
      const r = sc.getBoundingClientRect()
      setZoom((z) => {
        const antes = tlineRef.current!.offsetWidth || 1
        const ancora = e.clientX - r.left
        ancoraZoom.current = { frac: (sc.scrollLeft + ancora) / antes, ancora }
        return Math.min(100, Math.max(0, z + (e.deltaY < 0 ? 8 : -8)))
      })
    }
    sc.addEventListener('wheel', roda, { passive: false })
    return () => sc.removeEventListener('wheel', roda)
  }, [faixa])

  // ---- arrastar a agulha e teclado ----
  const ir = (e: React.PointerEvent) => {
    const tl = tlineRef.current!.querySelector('.tl')!.getBoundingClientRect()
    const p = Math.min(1, Math.max(0, (e.clientX - tl.left) / tl.width))
    at.current.posArraste = p
    pintaAgulha(p * edDur, false)
    const v = previaAtual.p
    if (v && v.pronto) v.irPara(ed2src(ranges, p * edDur))
  }
  const teclado = (e: React.KeyboardEvent) => {
    const v = previaAtual.p
    if (!v || !edDur) return
    const fr = 1 / fps
    const d = ({ ArrowRight: e.shiftKey ? 5 : fr, ArrowLeft: e.shiftKey ? -5 : -fr, Home: -1e9, End: 1e9 } as Record<string, number>)[e.key]
    if (d == null) return
    e.preventDefault()
    v.irPara(ed2src(ranges, Math.min(edDur - 0.01, Math.max(0, src2ed(ranges, edDur, v.currentTime) + d))), true)
  }

  // ---- régua, trechos e marcas ----
  const regua = useMemo(() => {
    const D = edDur || 0
    if (!D) return []
    const vis = D / fator
    const step = PASSOS_REGUA.find((s) => s >= vis / 8) || 600
    const minor = step >= 1 ? step / 5 : 0.1
    const rot = (x: number) => (step < 1 ? x.toFixed(1).replace('.', ',') + 's' : x < 60 ? Math.round(x) + 's' : fmtT(x))
    const n = Math.round(D / minor)
    const out: { left: number; mj: boolean; rot: string | null }[] = []
    for (let k = 0; k <= n; k++) {
      const x = k * minor
      const mj = Math.abs(x / step - Math.round(x / step)) < 1e-6
      const left = (x / D) * 100
      // rótulo só se couber inteiro antes do fim da linha do tempo
      out.push({ left, mj, rot: mj && (left / 100) * largura + 38 <= largura ? rot(x) : null })
    }
    return out
  }, [edDur, fator, largura])

  const segs = useMemo(() => {
    if (!edDur) return []
    const out: { a: number; b: number }[] = []
    for (const it of items) {
      if (it.type !== 'row' || it.start == null || rowKeepDur(it, fontes, fps) <= 0) continue
      const g = keptGroups(it, fontes, fps)
      const a = src2ed(ranges, edDur, g[0].s)
      const b = src2ed(ranges, edDur, g[g.length - 1].e)
      out.push({ a, b })
    }
    return out
  }, [items, fontes, fps, ranges, edDur])

  const marcas = useMemo(() => marcasRemovidas(items, fontes, ranges, edDur, fontes[0]?.dur || 0), [items, fontes, ranges, edDur])

  // a agulha acompanha as edições mesmo com a prévia parada
  useEffect(() => {
    const v = previaAtual.p
    if (v && v.pronto) pintaAgulha(src2ed(ranges, edDur, v.currentTime), false)
  }, [ranges, edDur, fator, pintaAgulha, faixa])

  const Dv = edDur || 1
  const temVideo = fontes.some((f) => f.thumb || f.ok)
  const controles = (
    <>
      <div className="transport" role="group" aria-label="Controles da prévia">
        {legendas && (
          <button
            type="button"
            className="moleg"
            role="switch"
            aria-checked={legOn}
            title="Mostrar ou esconder a legenda no preview (texto do roteiro)"
            onClick={() => {
              const on = !legOn
              setLegOn(on)
              at.current.legTxt = ''
              try {
                localStorage.setItem(CHAVE_LEGENDAS, on ? '1' : '0')
              } catch {
                /* sem localStorage: só não lembra a escolha */
              }
            }}
          >
            <span>Legendas</span>
            <i aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          className={'tbtn tplay' + (tocando ? ' ativo' : '')}
          id="bPlay"
          aria-label={tocando ? 'Pausar' : 'Tocar'}
          title={tocando ? 'Pausar' : 'Tocar'}
          disabled={!pronto}
          onClick={() => {
            const v = previaAtual.p
            if (!v) return
            if (!v.paused || v.tocando) {
              v.pause()
              setTocando(false)
            } else v.tocar()
          }}
        >
          <svg className="ic-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" /></svg>
          <svg className="ic-pause" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="6.5" y="5.5" width="4" height="13" rx="1" fill="currentColor" />
            <rect x="13.5" y="5.5" width="4" height="13" rx="1" fill="currentColor" />
          </svg>
          <span>{tocando ? 'Pausar' : 'Tocar'}</span>
        </button>
        <button type="button" className="tbtn" id="bRestart" aria-label="Tocar do começo" title="Tocar do começo" disabled={!pronto} onClick={() => previaAtual.p?.doComeco()}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5.5 12a6.5 6.5 0 1 0 2.1-4.8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M4.5 4v4.6h4.6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>Do começo</span>
        </button>
        <span className="ttime" ref={timeRef}>
          0:00 / {fmtT(edDur)}
        </span>
      </div>
      <div className="tzoombar">
        <label htmlFor="tzoom">Zoom</label>
        <button type="button" aria-label="Diminuir zoom" onClick={() => aplicaZoom(zoom - 10, ancoraAgulha())}>
          −
        </button>
        <input id="tzoom" type="range" min="0" max="100" step="1" value={zoom} aria-label="Zoom da linha do tempo" onChange={(e) => aplicaZoom(+e.target.value, ancoraAgulha())} />
        <button type="button" aria-label="Aumentar zoom" onClick={() => aplicaZoom(zoom + 10, ancoraAgulha())}>
          +
        </button>
        <b>{(fator < 10 ? fator.toFixed(1) : Math.round(fator)) + 'x'}</b>
      </div>
      <div className="tscroll" ref={tscrollRef}>
        <div
          className="tline"
          ref={tlineRef}
          style={{ width: fator * 100 + '%' }}
          role="slider"
          tabIndex={0}
          aria-label="Linha do tempo da prévia editada"
          onPointerDown={(e) => {
            if (!edDur) return
            at.current.arrastando = true
            e.currentTarget.setPointerCapture(e.pointerId)
            e.currentTarget.classList.add('arrastando')
            ir(e)
          }}
          onPointerMove={(e) => at.current.arrastando && ir(e)}
          onPointerUp={(e) => {
            at.current.arrastando = false
            e.currentTarget.classList.remove('arrastando')
          }}
          onPointerCancel={(e) => {
            at.current.arrastando = false
            e.currentTarget.classList.remove('arrastando')
          }}
          onKeyDown={teclado}
        >
          <div className="truler">
            {regua.map((r, k) => (
              <span key={k}>
                <i className={r.mj ? 'mj' : ''} style={{ left: r.left + '%' }} />
                {r.rot && <b style={{ left: r.left + '%' }}>{r.rot}</b>}
              </span>
            ))}
          </div>
          <div className="tl">
            {segs.map((s, k) => (
              <div key={k} className="tseg ap" style={{ left: (s.a / Dv) * 100 + '%', width: (Math.max(0, s.b - s.a) / Dv) * 100 + '%' }} />
            ))}
            {marcas.map((m, k) => (
              <span
                key={'m' + k}
                className={'tmk' + (m.dur >= 3 ? ' grande' : '')}
                style={{ left: (m.x / Dv) * 100 + '%' }}
                title={'Removido: ' + fmtAgulha(m.dur) + (m.txt ? ' · "' + m.txt + '"' : ' · pausa')}
              />
            ))}
          </div>
          <div className="tneedle" ref={agRef}>
            <span className="thead" />
            <span className="ttip" ref={tipRef}>
              0,0s
            </span>
          </div>
        </div>
      </div>
      <div className="legend">
        <span style={{ ['--c' as string]: 'var(--accent)' }}>Apresentador</span>
        <span style={{ ['--c' as string]: 'var(--cortado-marca)' }}>Ponto onde algo foi removido (passe o mouse)</span>
      </div>
    </>
  )
  return (
    <div className="card">
      <div className="prev" ref={prevRef}>
        {!pronto && <span className="play" aria-hidden="true" />}
        {legendas && legOn && <div className="prevleg" aria-live="off" ref={legRef} />}
        {temVideo && (
          <button
            type="button"
            className="tbtn texp tenq"
            aria-label="Ajustar enquadramento"
            title="Ajustar enquadramento"
            onClick={(e) => {
              e.stopPropagation()
              previaAtual.p?.pause()
              aoEnquadrar()
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M7 3v14h14M3 7h14v14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        )}
        <button
          type="button"
          className="tbtn texp"
          aria-label={expandido ? 'Voltar ao layout normal' : 'Expandir o preview'}
          title={expandido ? 'Voltar ao layout normal' : 'Expandir o preview'}
          aria-pressed={expandido}
          onClick={(e) => {
            e.stopPropagation()
            aoExpandir()
          }}
        >
          <svg className="ic-max" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <svg className="ic-min" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
      {faixa ? createPortal(controles, faixa) : controles}
      {!pronto && (
        <div className="prevcap" style={{ display: 'block' }}>
          {copiando
            ? 'Preparando a cópia leve da prévia (o formato da câmera não toca no navegador). Ela aparece aqui sozinha quando terminar.'
            : 'O navegador não conseguiu tocar este vídeo.'}
        </div>
      )}
    </div>
  )
}
