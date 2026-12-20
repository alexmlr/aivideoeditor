// Régua de girar do enquadramento, ao lado do quadro: um trecho de um disco com o centro do lado do vídeo, com marcas de meio
// em meio grau que correm em arco, no mesmo sentido do giro. Arrastar move a régua junto com o mouse; ao soltar, ela desliza e vai parando (a mesma desaceleração das listas
// do iPhone), as marcas crescem perto do centro, o ponteiro pulsa a cada grau e o 0° segura de leve.
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as PE } from 'react'
import { LIMITE_GIRO, pousoGiro, valorGiro } from './enquadramento'

/** Raio do disco, no meio da faixa, e largura da faixa (px). */
const RAIO = 620
const FAIXA = 44
/** Quanto a borda da faixa se dissolve para fora do contorno (px). */
const SUAVE = 28
/** Distância de 1 grau na régua (px, ao longo do arco). */
const PX = 16
/** Desaceleração depois de soltar (ms). */
const TAU = 325
/** Abaixo disso (graus por ms) soltar não desliza: no ajuste fino a régua fica onde foi deixada. */
const VMIN = 0.012
/** Passo das marcas (graus). */
const PASSO = 0.5

const fmtGraus = (v: number) => (v > 0.04 ? '+' : v < -0.04 ? '−' : '') + Math.abs(v).toFixed(1).replace('.', ',') + '°'

/** A faixa curva numa altura: a largura que ela ocupa, o centro do disco, as duas pontas e o contorno. */
function medidas(altura: number) {
  const m = FAIXA / 2
  const py = altura / 2 - m // das pontas (redondas) até o meio
  const px = Math.sqrt(RAIO * RAIO - py * py)
  const w = Math.ceil(RAIO - px + FAIXA)
  const cx = w - RAIO - m
  const cy = altura / 2
  const p = (raio: number, lado: number) => `${(cx + (px * raio) / RAIO).toFixed(2)} ${(cy + (lado * py * raio) / RAIO).toFixed(2)}`
  const fora = RAIO + m
  const dentro = RAIO - m
  const contorno = `M${p(fora, -1)}A${fora} ${fora} 0 0 1 ${p(fora, 1)}A${m} ${m} 0 0 1 ${p(dentro, 1)}A${dentro} ${dentro} 0 0 0 ${p(dentro, -1)}A${m} ${m} 0 0 1 ${p(fora, -1)}Z`
  // a faixa não tem linha em volta: a máscara desfoca o contorno e enfraquece as pontas, e ela some no fundo em degradê
  const W = w + SUAVE * 2
  const H = altura + SUAVE * 2
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="${-SUAVE} ${-SUAVE} ${W} ${H}"><defs>` +
    '<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-opacity=".35"/><stop offset=".24" stop-opacity="1"/><stop offset=".76" stop-opacity="1"/><stop offset="1" stop-opacity=".35"/></linearGradient>' +
    `<filter id="b" filterUnits="userSpaceOnUse" x="${-SUAVE}" y="${-SUAVE}" width="${W}" height="${H}"><feGaussianBlur stdDeviation="8"/></filter></defs>` +
    `<path d="${contorno}" fill="url(#g)" stroke="url(#g)" stroke-width="10" filter="url(#b)"/></svg>`
  return { w, cx, cy, pontaX: cx + px, contorno, mascara: `url("data:image/svg+xml,${encodeURIComponent(svg)}")` }
}
/** Largura que a régua ocupa na tela, com a curva. */
export const larguraRegua = (altura: number) => medidas(altura).w

interface Props {
  altura: number
  /** Giro fino, em graus (de -45 a 45). */
  valor: number
  aoMudar: (graus: number) => void
  aoGirar90: () => void
}

export function ReguaGiro({ altura, valor, aoMudar, aoGirar90 }: Props) {
  const rodaRef = useRef<HTMLDivElement>(null)
  const ponteiroRef = useRef<HTMLElement>(null)
  // posição da régua enquanto ela se mexe (passa um pouco do limite, como um elástico); parada, é o valor
  const [pos, setPos] = useState<number | null>(null)
  const posRef = useRef(valor)
  const mexendo = useRef(false)
  const quadro = useRef(0)
  const espera = useRef(0)
  const pega = useRef<{ y: number; amostras: { t: number; p: number }[]; toque: boolean } | null>(null)
  const props = useRef({ valor, aoMudar })
  props.current = { valor, aoMudar }

  const comecar = useCallback(() => {
    cancelAnimationFrame(quadro.current)
    clearTimeout(espera.current)
    if (!mexendo.current) {
      mexendo.current = true
      posRef.current = props.current.valor
    }
  }, [])

  const ir = useCallback((p: number, toque = false) => {
    const antes = posRef.current
    posRef.current = p
    setPos(p)
    if (Math.round(antes) !== Math.round(p)) {
      ponteiroRef.current?.animate([{ transform: 'scaleX(1.35)' }, { transform: 'scaleX(1)' }], { duration: 130, easing: 'ease-out' })
      if (toque) navigator.vibrate?.(4)
    }
    props.current.aoMudar(valorGiro(p))
  }, [])

  const parar = useCallback((fim: number) => {
    cancelAnimationFrame(quadro.current)
    clearTimeout(espera.current)
    posRef.current = fim
    setPos(null)
    if (!mexendo.current) return
    mexendo.current = false
    props.current.aoMudar(fim)
  }, [])

  // desliza até o ponto de parada: um décimo de grau redondo (ou o 0, se passar perto dele)
  const deslizar = useCallback(
    (alvo: number, tau = TAU) => {
      comecar()
      const de = posRef.current
      const t0 = performance.now()
      const passo = (t: number) => {
        const falta = (alvo - de) * Math.exp(-Math.max(0, t - t0) / tau)
        if (Math.abs(falta) < 0.03) return parar(alvo)
        ir(alvo - falta)
        quadro.current = requestAnimationFrame(passo)
      }
      quadro.current = requestAnimationFrame(passo)
    },
    [comecar, ir, parar],
  )

  const solta = useCallback(
    (veloc: number) => {
      const fora = Math.abs(posRef.current) > LIMITE_GIRO
      const v = Math.sign(veloc) * Math.max(0, Math.abs(veloc) - VMIN)
      deslizar(pousoGiro(fora ? posRef.current : posRef.current + v * TAU), fora || !v ? 90 : TAU)
    },
    [deslizar],
  )

  // roda do mouse e trackpad em cima da régua
  useEffect(() => {
    const el = rodaRef.current
    if (!el) return
    const roda = (ev: WheelEvent) => {
      ev.preventDefault()
      ev.stopPropagation()
      if (pega.current) return
      comecar()
      // roda com dentes: meio grau por dente (Shift: um décimo); trackpad: acompanha o dedo
      const dente = Math.abs(ev.deltaY) >= 50 || ev.deltaMode !== 0 || ev.shiftKey
      const d = ev.deltaY || ev.deltaX
      const p = posRef.current - (dente ? Math.sign(d) * (ev.shiftKey ? 0.1 : 0.5) : d / PX / 2)
      ir(Math.max(-LIMITE_GIRO, Math.min(LIMITE_GIRO, p)))
      espera.current = window.setTimeout(() => solta(0), 220)
    }
    el.addEventListener('wheel', roda, { passive: false })
    return () => el.removeEventListener('wheel', roda)
  }, [comecar, ir, solta])

  // clicar em outro lugar com a régua ainda deslizando: ela para ali
  useEffect(() => {
    const clique = (ev: PointerEvent) => {
      if (mexendo.current && !pega.current && !rodaRef.current?.contains(ev.target as Node)) parar(pousoGiro(posRef.current))
    }
    addEventListener('pointerdown', clique, true)
    return () => {
      removeEventListener('pointerdown', clique, true)
      cancelAnimationFrame(quadro.current)
      clearTimeout(espera.current)
    }
  }, [parar])

  const baixa = (ev: PE<HTMLDivElement>) => {
    if (ev.button !== 0) return
    ev.currentTarget.setPointerCapture(ev.pointerId)
    comecar()
    pega.current = { y: ev.clientY, amostras: [{ t: performance.now(), p: posRef.current }], toque: ev.pointerType === 'touch' }
  }
  const move = (ev: PE<HTMLDivElement>) => {
    const g = pega.current
    if (!g) return
    // Shift: cinco vezes mais fino
    let d = (ev.clientY - g.y) / PX / (ev.shiftKey ? 5 : 1)
    g.y = ev.clientY
    // depois do limite a régua resiste
    if (Math.abs(posRef.current) > LIMITE_GIRO && Math.sign(d) === Math.sign(posRef.current)) d *= 0.25
    ir(posRef.current + d, g.toque)
    const t = performance.now()
    g.amostras = [...g.amostras.filter((a) => t - a.t < 90), { t, p: posRef.current }]
  }
  const sobe = () => {
    const g = pega.current
    if (!g) return
    pega.current = null
    const t = performance.now()
    const a = g.amostras.filter((x) => t - x.t < 90)
    const dt = a.length > 1 ? a[a.length - 1].t - a[0].t : 0
    solta(dt > 8 ? Math.max(-0.12, Math.min(0.12, (a[a.length - 1].p - a[0].p) / dt)) : 0)
  }

  const p = pos ?? valor
  // parada, mostra o valor exato (pelo teclado dá para ficar em 0,1°, dentro do ímã do 0)
  const v = pos == null ? valor : valorGiro(pos)
  const d = useMemo(() => medidas(altura), [altura])
  const marcas: React.ReactNode[] = []
  for (let k = Math.ceil(Math.max(-LIMITE_GIRO, p - 13) / PASSO); k <= Math.floor(Math.min(LIMITE_GIRO, p + 13) / PASSO); k++) {
    const g = k * PASSO
    const dist = (p - g) * PX
    const perto = Math.exp(-((dist / 26) ** 2))
    const tipo = g % 5 === 0 ? 'g5' : g % 1 === 0 ? 'g1' : ''
    marcas.push(
      <i key={k} className={tipo} style={{ transform: `rotate(${(dist / RAIO).toFixed(5)}rad) translateX(${RAIO - FAIXA / 2 + 9}px)`, width: (tipo === 'g5' ? 13 : tipo === 'g1' ? 9 : 5) + perto * (tipo === 'g5' ? 3 : 7), opacity: 0.34 + perto * 0.66 }}>
        {tipo === 'g5' && <b>{Math.abs(g)}</b>}
      </i>,
    )
  }

  // o caminho do 0 até o ponteiro, aceso na borda de dentro: mostra de relance o quanto girou
  const ate = Math.max(-13, Math.min(13, p)) * PX / RAIO
  const rt = RAIO - FAIXA / 2 + 4
  const trilho = `M${d.cx + rt} ${d.cy}A${rt} ${rt} 0 0 ${ate > 0 ? 1 : 0} ${(d.cx + rt * Math.cos(ate)).toFixed(2)} ${(d.cy + rt * Math.sin(ate)).toFixed(2)}`

  return (
    <div className="regiro" role="group" aria-label="Girar o vídeo">
      <div className="rgvidro" style={{ inset: -SUAVE, maskImage: d.mascara, WebkitMaskImage: d.mascara }} />
      <button type="button" className={'rgval' + (v ? ' on' : '')} style={{ left: d.pontaX, top: FAIXA / 2 }} title="Voltar para 0°" onClick={() => deslizar(0, 110)}>
        {fmtGraus(v)}
      </button>
      <div
        ref={rodaRef}
        className="rgroda"
        style={{ clipPath: `path("${d.contorno}")` }}
        tabIndex={0}
        role="slider"
        aria-label="Girar o vídeo"
        aria-orientation="vertical"
        aria-valuemin={-LIMITE_GIRO}
        aria-valuemax={LIMITE_GIRO}
        aria-valuenow={Math.round(v * 10) / 10}
        aria-valuetext={fmtGraus(v)}
        title="Arraste para girar (Shift: mais fino). Dois cliques voltam para 0°"
        onPointerDown={baixa}
        onPointerMove={move}
        onPointerUp={sobe}
        onPointerCancel={sobe}
        onDoubleClick={() => deslizar(0, 110)}
        onKeyDown={(ev) => {
          const d = ({ ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 } as Record<string, number>)[ev.key]
          if (!d) return
          ev.preventDefault()
          comecar()
          // sem o ímã do 0 aqui: um décimo de grau por toque precisa sair do lugar
          const n = Math.round((posRef.current + d * (ev.shiftKey ? 1 : 0.1)) * 10) / 10
          parar(Math.max(-LIMITE_GIRO, Math.min(LIMITE_GIRO, n)))
        }}
      >
        <svg className="rgtrilho" width={d.w} height={altura} aria-hidden="true">
          {v !== 0 && <path d={trilho} />}
        </svg>
        <div className="rgmarcas" style={{ left: d.cx, top: d.cy }}>{marcas}</div>
        <em ref={ponteiroRef} className={v ? '' : 'zero'} style={{ left: d.w - FAIXA + 7 }} />
      </div>
      <button type="button" className="rg90" style={{ left: d.pontaX, top: altura - FAIXA / 2 }} title="Girar 90°" aria-label="Girar 90 graus" onClick={aoGirar90}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M20 12a8 8 0 1 1-2.6-5.9M20 3v5h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        90°
      </button>
    </div>
  )
}
