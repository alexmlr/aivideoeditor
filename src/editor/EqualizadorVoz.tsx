// Equalizador: quatro pontos para arrastar sobre o espectro da voz, que se mexe enquanto o vídeo toca. No painel fica só o
// botão (com o que foi mexido); ele abre o equalizador numa janela em foco, como a do enquadramento.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { corteRonco, EQ_MAX, FAIXAS_EQ, filtro, filtroEq, respostaDb, type PontoEq } from '../core/audio/ajustes'
import { useTema } from '../lib/tema'
import { posicionarSobreMeio } from './JanelaTrecho'
import { previaAtual } from './previa'
import { useEditor } from './store'
import { mudarAudio, useVoz } from './vozEstado'
import { vozViva } from './vozViva'

const F0 = 45
const F1 = 16000
/** Metade da altura do gráfico, em dB (sobra um pouco além do ganho máximo). */
const ALT = 15
const SR = 48000
const xDe = (f: number) => Math.log(f / F0) / Math.log(F1 / F0)
const fDe = (x: number) => F0 * Math.pow(F1 / F0, x)
const yDe = (g: number) => 0.5 - g / (2 * ALT)
const NX = 120

const fmtG = (g: number) => (g > 0 ? '+' : '') + g.toLocaleString('pt-BR')

/** Botão do equalizador no painel: mostra o que foi mexido e abre a janela. */
export function BotaoEqualizador() {
  const eq = useEditor((s) => s.audio.eq)
  const [aberto, setAberto] = useState(false)
  const [tocando, setTocando] = useState(false)
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const d = ref.current
    if (!aberto || !d) return
    posicionarSobreMeio(d)
    if (!d.open) d.showModal()
    const ajusta = () => posicionarSobreMeio(d)
    addEventListener('resize', ajusta)
    return () => removeEventListener('resize', ajusta)
  }, [aberto])
  // o botão de ouvir acompanha a prévia (ela pode parar sozinha no fim)
  useEffect(() => {
    if (!aberto) return
    const id = setInterval(() => setTocando(!!previaAtual.p && !previaAtual.p.paused), 250)
    return () => clearInterval(id)
  }, [aberto])
  const fechar = () => {
    ref.current?.close()
    setAberto(false)
  }
  const mexidos = eq.map((p, i) => (p.g ? FAIXAS_EQ[i].n + ' ' + fmtG(p.g) : '')).filter(Boolean)
  return (
    <>
      <button type="button" className={'aueqbt' + (mexidos.length ? ' mexeu' : '')} onClick={() => setAberto(true)}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 17c3 0 3-7 6-7s3 5 6 5 3-9 6-9" />
          <circle cx="9" cy="10" r="1.6" />
          <circle cx="15" cy="15" r="1.6" />
        </svg>
        <span>
          <b>Equalizador</b>
          <small>{mexidos.length ? mexidos.join(' · ') : 'Graves, corpo, presença e brilho'}</small>
        </span>
        <em>Abrir</em>
      </button>
      {aberto && (
        <dialog
          ref={ref}
          className="trfoco aueqfoco"
          aria-label="Equalizador"
          onCancel={(e) => {
            e.preventDefault()
            fechar()
          }}
          onClick={(e) => e.target === e.currentTarget && fechar()}
        >
          <div className="trjan aueqjan">
            <header className="trtopo">
              <div>
                <b>Equalizador</b>
                <span>Arraste os pontos enquanto ouve: o som muda na hora</span>
              </div>
              <button type="button" className="trouvir" onClick={() => previaAtual.p?.alternar()}>
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  {tocando ? <path d="M4 3h3v10H4zM9 3h3v10H9z" fill="currentColor" /> : <path d="M4.5 3v10l8.5-5z" fill="currentColor" />}
                </svg>
                {tocando ? 'Pausar' : 'Ouvir'}
              </button>
              <button type="button" className="trx" aria-label="Fechar" onClick={fechar}>
                ×
              </button>
            </header>
            <EqualizadorVoz />
            <footer className="trpe">
              <button type="button" className="trok" onClick={fechar}>
                Pronto
              </button>
            </footer>
          </div>
        </dialog>
      )}
    </>
  )
}

export function EqualizadorVoz() {
  const a = useEditor((s) => s.audio)
  const original = useVoz((s) => s.original)
  const ligado = a.ligado && !original
  const caixa = useRef<HTMLDivElement>(null)
  const arr = useRef<number | null>(null)

  const curva = useMemo(() => {
    const cs = a.eq.map((p, i) => filtroEq(i, p, SR))
    const hp = filtro('passa-altas', corteRonco(a.ronco / 100), 0, SR)
    return Array.from({ length: NX + 1 }, (_, k) => {
      const f = fDe(k / NX)
      const g = cs.reduce((t, c) => t + respostaDb(c, f, SR), 0) + (a.ronco > 0 ? 2 * respostaDb(hp, f, SR) : 0)
      return [(k / NX) * 100, Math.min(104, Math.max(-4, yDe(g) * 100))]
    })
  }, [a.eq, a.ronco])
  const linha = 'M' + curva.map(([x, y]) => x.toFixed(2) + ' ' + y.toFixed(2)).join('L')

  const mover = (i: number, p: Partial<PontoEq>) => {
    const eq = useEditor.getState().audio.eq.slice() as typeof a.eq
    const F = FAIXAS_EQ[i]
    const f = Math.round(Math.max(F.min, Math.min(F.max, p.f ?? eq[i].f)))
    let g = Math.max(-EQ_MAX, Math.min(EQ_MAX, p.g ?? eq[i].g))
    // perto do zero, gruda nele
    if (p.f != null && Math.abs(g) < 0.5) g = 0
    eq[i] = { f, g: Math.round(g * 10) / 10 }
    mudarAudio({ eq })
  }
  const mexeu = a.eq.some((p, i) => p.g || p.f !== FAIXAS_EQ[i].f)

  return (
    <section className="aubloco aueq">
      <div className="autit">
        <b>Equalizador</b>
        <small>arraste os pontos</small>
        <button type="button" className="aulink" disabled={!mexeu} onClick={() => mudarAudio({ eq: FAIXAS_EQ.map((x) => ({ f: x.f, g: 0 })) as typeof a.eq })}>
          Zerar
        </button>
      </div>
      <div className={'eqcaixa' + (ligado ? '' : ' off')} ref={caixa}>
        <Espectro />
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path className="eqzero" d="M0 50H100" />
          <path className="eqarea" d={linha + 'L100 50L0 50Z'} />
          <path className="eqlinha" d={linha} />
        </svg>
        {a.eq.map((p, i) => (
          <button
            key={i}
            type="button"
            role="slider"
            className={'eqp p' + i + (p.g ? ' on' : '')}
            style={{ left: xDe(p.f) * 100 + '%', top: yDe(p.g) * 100 + '%' }}
            aria-label={FAIXAS_EQ[i].n}
            aria-valuemin={-EQ_MAX}
            aria-valuemax={EQ_MAX}
            aria-valuenow={p.g}
            aria-valuetext={p.g.toLocaleString('pt-BR') + ' dB em ' + p.f + ' Hz'}
            title={FAIXAS_EQ[i].n + ': arraste para cima ou para baixo (dois cliques zeram)'}
            onPointerDown={(e) => {
              if (e.button) return
              e.currentTarget.setPointerCapture(e.pointerId)
              arr.current = i
            }}
            onPointerMove={(e) => {
              const r = caixa.current?.getBoundingClientRect()
              if (arr.current !== i || !r) return
              mover(i, { f: fDe(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))), g: (0.5 - (e.clientY - r.top) / r.height) * 2 * ALT })
            }}
            onPointerUp={() => (arr.current = null)}
            onLostPointerCapture={() => (arr.current = null)}
            onDoubleClick={() => mover(i, { f: FAIXAS_EQ[i].f, g: 0 })}
            onKeyDown={(e) => {
              const g = e.key === 'ArrowUp' ? 0.5 : e.key === 'ArrowDown' ? -0.5 : 0
              const f = e.key === 'ArrowRight' ? 1.06 : e.key === 'ArrowLeft' ? 1 / 1.06 : 0
              if (!g && !f) return
              e.preventDefault()
              e.stopPropagation()
              const at = useEditor.getState().audio.eq[i]
              mover(i, g ? { g: at.g + g } : { f: at.f * f })
            }}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <div className="eqnomes">
        {a.eq.map((p, i) => (
          <span key={i} className={'p' + i}>
            <i />
            {FAIXAS_EQ[i].n} <b>{(p.g > 0 ? '+' : '') + p.g.toLocaleString('pt-BR')}</b>
          </span>
        ))}
      </div>
    </section>
  )
}

/** O espectro tocando agora: o original em cinza e o que se ouve em destaque. */
function Espectro() {
  const ref = useRef<HTMLCanvasElement>(null)
  const [tema] = useTema()
  useEffect(() => {
    const cv = ref.current
    const c = cv?.getContext('2d')
    if (!cv || !c) return
    const cs = getComputedStyle(cv)
    const cinza = cs.getPropertyValue('--faint').trim()
    const cor1 = cs.getPropertyValue('--g1').trim()
    const cor2 = cs.getPropertyValue('--g3').trim()
    const N = 96
    const suave = [new Float32Array(N).fill(-120), new Float32Array(N).fill(-120)]
    let dados = new Float32Array(1024)
    let raf = 0
    let parado = 0
    const desenha = () => {
      raf = requestAnimationFrame(desenha)
      const v = vozViva()
      const tocando = v?.ctx.state === 'running'
      const w = cv.clientWidth
      const h = cv.clientHeight
      const dpr = Math.min(2, devicePixelRatio || 1)
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
        cv.width = Math.round(w * dpr)
        cv.height = Math.round(h * dpr)
        parado = 0
      }
      // sem som há um tempo: o desenho já zerou, não precisa refazer
      if (parado > 90) {
        if (!v) return
        v.depois.getFloatTimeDomainData(dados)
        if (!dados.some((x) => x !== 0)) return
        parado = 0
      }
      c.setTransform(dpr, 0, 0, dpr, 0, 0)
      c.clearRect(0, 0, w, h)
      if (!v || !tocando) return
      let algum = false
      ;[v.antes, v.depois].forEach((an, q) => {
        if (dados.length !== an.frequencyBinCount) dados = new Float32Array(an.frequencyBinCount)
        an.getFloatFrequencyData(dados)
        const hz = v.ctx.sampleRate / an.fftSize
        const s = suave[q]
        c.beginPath()
        c.moveTo(0, h)
        for (let k = 0; k < N; k++) {
          const a = Math.max(1, Math.floor(fDe((k - 0.5) / (N - 1)) / hz))
          const b = Math.max(a + 1, Math.ceil(fDe((k + 0.5) / (N - 1)) / hz))
          let m = -140
          for (let i = a; i < b && i < dados.length; i++) if (dados[i] > m) m = dados[i]
          // (os agudos são bem mais fracos na voz: sobem um pouco no desenho)
          m += 3 * Math.log2(Math.max(1, fDe(k / (N - 1)) / 500))
          s[k] += ((isFinite(m) ? m : -140) - s[k]) * 0.4
          const y = Math.max(0, Math.min(1, (s[k] + 95) / 72))
          if (y > 0.01) algum = true
          c.lineTo((k / (N - 1)) * w, h - y * h)
        }
        c.lineTo(w, h)
        c.closePath()
        if (q) {
          const g = c.createLinearGradient(0, 0, w, 0)
          g.addColorStop(0, cor1)
          g.addColorStop(1, cor2)
          c.globalAlpha = 0.38
          c.fillStyle = g
        } else {
          c.globalAlpha = 0.28
          c.fillStyle = cinza
        }
        c.fill()
        c.globalAlpha = 1
      })
      parado = algum ? 0 : parado + 1
    }
    raf = requestAnimationFrame(desenha)
    return () => cancelAnimationFrame(raf)
  }, [tema])
  return <canvas ref={ref} aria-hidden="true" />
}
