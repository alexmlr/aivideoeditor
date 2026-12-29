// Enquadramento em foco, o mesmo em todas as etapas: o resto da tela fica desfocado, menos a linha do tempo (dá para tocar e
// mover a agulha: o quadro à vista acompanha). No lugar da prévia aparece a mídia
// inteira, sem caixa em volta: o que passa do quadro continua por cima da tela, esmaecido. Arrastar move, os cantos dão zoom e a régua ao lado gira.
// Serve para o vídeo principal (sempre cobre o quadro) e para as mídias inseridas (livres: podem ser menores que o quadro).
// Concluir, Enter, dois cliques ou clicar fora do vídeo valem o ajuste; Cancelar e Esc descartam. Quem abre guarda o resultado.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { aoCancelar } from './aoCancelar'
import { BotaoGrade, entrarNaGrade, LinhasGrade, sairDaGrade, useGrade } from './BotaoGrade'
import {
  anguloCurto, enqEstilo, enqIgual, enqLimpa, enqLimpaMidia, enqPadrao, geoMidia, girarEnq, girarPonto, LIMITE_GIRO, posParaZoom, puxarCanto,
  quadroFinal, ZOOM_MAX, ZOOM_MIN, ZOOM_POS_100, zoomMinimo, zoomParaPos, type EnqMidia,
} from './enquadramento'
import { larguraRegua, ReguaGiro } from './ReguaGiro'

interface Props {
  titulo: string
  /** A prévia no lugar de onde o foco aparece. */
  alvo: () => Element | null
  /** O que está sendo enquadrado (muda ao trocar de parte). */
  chave: string | number
  enq: EnqMidia
  w?: number
  h?: number
  vertical: boolean
  /** Mídia inserida: pode ficar menor que o quadro e sair dele. */
  livre?: boolean
  midia: (estilo: CSSProperties) => ReactNode
  /** Imagem atrás da mídia, dentro do quadro (o vídeo principal, numa mídia inserida). */
  fundo?: ReactNode
  /** Faixa de cima (as partes do vídeo). */
  topo?: ReactNode
  aoMudar: (enq: EnqMidia) => void
  aoFechar: (aplicar: boolean) => void
}

/** Espaço guardado em volta do quadro (px): a régua à direita, as partes em cima e a barra embaixo. */
const LADO = 112
const FAIXA = 64
const FAIXA_BARRA = 80
/** Medidas da régua e da barra (px), para as alças não ficarem embaixo delas. */
const ALTURA_REGUA = 380
const BARRA = { w: 660, h: 58 }
const ALTURA_PARTES = 44

/** Altura mínima (px) acima da linha do tempo para ela ficar à vista; com menos, o foco cobre a tela toda. */
const CABE = 380

/** O quadro na tela (centro e tamanho), o espaço dos controles e o recorte da linha do tempo no desfoque. */
interface Lugar {
  cx: number
  cy: number
  w: number
  h: number
  vw: number
  /** Até onde os controles vão: o alto da linha do tempo, quando ela está à vista. */
  vh: number
  recorte: string
}
const entre = (min: number, v: number, max: number) => Math.max(min, Math.min(max, v))

/** A caixa da linha do tempo na tela: a faixa de baixo ou, sem ela, o cartão da prévia dos controles para baixo. */
function caixaLinha(): DOMRect | null {
  const tl = document.querySelector('.edv .tline')
  const caixa = tl?.closest('.vstrip,.card')
  if (!caixa) return null
  const b = caixa.getBoundingClientRect()
  if (caixa.matches('.vstrip')) return b.height > 0 ? b : null
  const topos = [...caixa.querySelectorAll(':scope>.transport,:scope>.tlhead,:scope>.tscroll')].map((x) => x.getBoundingClientRect()).filter((r) => r.height > 0)
  if (!topos.length) return null
  const t = Math.min(...topos.map((r) => r.top))
  return new DOMRect(b.left, t, b.width, b.bottom - t)
}
/** A tela inteira menos a caixa (cantos arredondados), para o clip-path. */
function recorteDa(b: DOMRect): string {
  const [l, t, r, d] = [b.left, b.top, b.right, b.bottom].map((v) => Math.round(v))
  const q = 14
  return (
    `path(evenodd,"M0 0H${innerWidth}V${innerHeight}H0Z` +
    `M${l + q} ${t}H${r - q}A${q} ${q} 0 0 1 ${r} ${t + q}V${d - q}A${q} ${q} 0 0 1 ${r - q} ${d}H${l + q}A${q} ${q} 0 0 1 ${l} ${d - q}V${t + q}A${q} ${q} 0 0 1 ${l + q} ${t}Z")`
  )
}

export function FocoEnquadramento(p: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const [lugar, setLugar] = useState<Lugar | null>(null)
  const { vertical } = p
  const alvo = useRef(p.alvo)
  alvo.current = p.alvo
  const comTopo = !!p.topo
  const fechar = useRef(p.aoFechar)
  fechar.current = p.aoFechar

  // o quadro fica exatamente onde está na prévia; só muda se ela for pequena ou se faltar espaço para a régua e a barra
  useLayoutEffect(() => {
    const medir = () => {
      const r = alvo.current()?.getBoundingClientRect()
      const b = r && r.width > 40 ? r : new DOMRect(innerWidth * 0.2, innerHeight * 0.15, innerWidth * 0.6, innerHeight * 0.7)
      const Q = quadroFinal(vertical)
      const cima = comTopo ? FAIXA : 16
      const tl = document.fullscreenElement ? null : caixaLinha()
      const comLinha = !!tl && tl.top >= CABE && tl.top < innerHeight - 40
      const alto = comLinha ? tl.top : innerHeight
      const h = Math.min(
        Math.max(b.height, vertical ? 676 : 300),
        alto - cima - FAIXA_BARRA,
        ((innerWidth - 16 - LADO) * Q.h) / Q.w,
      )
      const w = (h * Q.w) / Q.h
      const novo: Lugar = {
        w,
        h,
        cx: entre(16 + w / 2, b.left + b.width / 2, innerWidth - LADO - w / 2),
        cy: entre(cima + h / 2, b.top + b.height / 2, alto - FAIXA_BARRA - h / 2),
        vw: innerWidth,
        vh: alto,
        recorte: comLinha ? recorteDa(tl) : '',
      }
      setLugar((a) => (a && JSON.stringify(a) === JSON.stringify(novo) ? a : novo))
    }
    medir()
    const linha = document.querySelector('.edv .tline')?.closest('.vstrip,.card')
    const ro = new ResizeObserver(medir)
    if (linha) ro.observe(linha)
    addEventListener('resize', medir)
    addEventListener('scroll', medir, true)
    return () => {
      ro.disconnect()
      removeEventListener('resize', medir)
      removeEventListener('scroll', medir, true)
    }
  }, [vertical, comTopo])

  // com a linha do tempo à vista, clicar nela só move a agulha (não abre mídia nem trecho)
  const comLinha = !!lugar?.recorte
  useEffect(() => {
    if (!comLinha) return
    document.body.classList.add('enq-aberto')
    return () => document.body.classList.remove('enq-aberto')
  }, [comLinha])

  // aberto, sempre com a grade de 4 linhas; ao fechar, a grade volta a ser a da prévia
  useEffect(() => {
    const antes = entrarNaGrade()
    return () => sairDaGrade(antes)
  }, [])

  useEffect(() => {
    const d = ref.current
    if (!d) return
    // sem modal, para a linha do tempo continuar funcionando; na tela cheia da prévia, só o modal aparece por cima
    if (!d.open) {
      if (document.fullscreenElement) d.showModal()
      else d.show()
    }
    d.focus()
    const tecla = (ev: KeyboardEvent) => {
      if (ev.defaultPrevented || document.querySelector('.mmenu,.trpainel')) return
      const t = ev.target as HTMLElement
      if (ev.key === 'Escape') {
        ev.preventDefault()
        fechar.current(false)
      } else if (t.closest?.('button')) return // num botão, o Enter e o espaço são dele
      else if (ev.key === 'Enter') {
        ev.preventDefault()
        fechar.current(true)
      } else if (ev.key === ' ') {
        ev.preventDefault()
        if (!ev.repeat && document.body.classList.contains('enq-aberto')) document.querySelector<HTMLElement>('.edv .transport .tplay')?.click()
      }
    }
    // o teclado fica no foco e na linha do tempo: o que está desfocado não recebe
    const entrou = (ev: FocusEvent) => {
      const t = ev.target as HTMLElement
      if (d.contains(t) || t.closest?.('.mmenu,.trpainel')) return
      if (document.body.classList.contains('enq-aberto') && t.closest?.('.edv .vstrip,.edv .transport,.edv .tlhead,.edv .tscroll')) return
      d.focus()
    }
    addEventListener('keydown', tecla)
    document.addEventListener('focusin', entrou)
    return () => {
      removeEventListener('keydown', tecla)
      document.removeEventListener('focusin', entrou)
    }
  }, [])

  // clique no vazio (a parte desfocada): só se começou ali, para um arraste que escapou não fechar
  const baixou = useRef(false)
  const vazio = (t: EventTarget) => ['enqarea', 'enqveu'].some((c) => (t as HTMLElement).classList?.contains(c))
  return createPortal(
    <dialog
      ref={ref}
      tabIndex={-1}
      className="enqfoco"
      aria-label={p.titulo}
      onCancel={aoCancelar(() => p.aoFechar(false))}
      onPointerDown={(ev) => {
        baixou.current = ev.button === 0 && vazio(ev.target)
      }}
      onClick={(ev) => {
        if (baixou.current && vazio(ev.target)) p.aoFechar(true)
        baixou.current = false
      }}
    >
      <div className="enqveu" style={{ clipPath: lugar?.recorte || undefined }} />
      {lugar && <Palco key={p.chave} {...p} lugar={lugar} />}
    </dialog>,
    document.body,
  )
}

/** Cantos da mídia: nome, lado na horizontal e na vertical. */
const CANTOS: [string, number, number][] = [
  ['nw', -1, -1],
  ['ne', 1, -1],
  ['sw', -1, 1],
  ['se', 1, 1],
]
const pct = (v: number, t: number) => (v / t) * 100 + '%'

function Palco({ enq: e, w, h, vertical, livre, midia, fundo, topo, aoMudar, aoFechar, lugar }: Props & { lugar: Lugar }) {
  const Q = quadroFinal(vertical)
  const grade = useGrade()
  const areaRef = useRef<HTMLDivElement>(null)
  const r = e.r || 0
  const zMin = livre ? ZOOM_MIN : zoomMinimo(w, h, r, vertical)
  const atual = useRef({ e, aoMudar })
  atual.current = { e, aoMudar }
  const mudar = useCallback(
    (n: EnqMidia) => {
      const l = livre ? enqLimpaMidia(n, w, h, vertical) : enqLimpa(n, w, h, vertical)
      atual.current.e = l
      atual.current.aoMudar(l)
    },
    [livre, w, h, vertical],
  )

  // o tamanho do quadro e o lugar dos controles são decididos ao abrir e não mudam no meio do ajuste, para nada sair de baixo
  // do mouse. Com muito zoom, o quadro encolhe para a mídia caber na tela; os controles ficam em volta do que aparece dela
  const [inicio] = useState(e)
  const { W, H, regua, barra, partes } = useMemo(() => {
    const { cx, cy, vw, vh } = lugar
    const cantos = (W: number, H: number) => {
      const { vis: v, cx: gx, cy: gy } = geoMidia(inicio, w, h, W, H)
      const ps = CANTOS.map(([, sx, sy]) => girarPonto(sx < 0 ? v.l : v.r, sy < 0 ? v.t : v.b, gx, gy, inicio.r || 0))
      const xs = ps.map((p) => p[0])
      const ys = ps.map((p) => p[1])
      return { l: Math.min(0, ...xs), r: Math.max(W, ...xs), t: Math.min(0, ...ys), b: Math.max(H, ...ys) }
    }
    const a = cantos(lugar.w, lugar.h)
    const cabe = (lado: number, sobra: number) => (lado > 0 ? (sobra - 16) / lado : 1)
    const s = entre(
      0.5,
      Math.min(
        a.l < 0 ? cabe(lugar.w / 2 - a.l, cx) : 1,
        a.r > lugar.w ? cabe(a.r - lugar.w / 2, vw - cx) : 1,
        a.t < 0 ? cabe(lugar.h / 2 - a.t, cy) : 1,
        a.b > lugar.h ? cabe(a.b - lugar.h / 2, vh - cy) : 1,
      ),
      1,
    )
    const W = Math.round(lugar.w * s)
    const H = Math.round(lugar.h * s)
    const c = cantos(W, H)
    const x0 = cx - W / 2
    const y0 = cy - H / 2
    const rh = Math.min(ALTURA_REGUA, vh - 20)
    const rw = larguraRegua(rh)
    return {
      W,
      H,
      regua: { left: Math.min(vw - rw - 10, x0 + c.r + 14), top: entre(10, cy - rh / 2, vh - 10 - rh), width: rw, height: rh },
      barra: Math.min(vh - BARRA.h - 10, y0 + c.b + 14),
      partes: Math.max(10, y0 + c.t - ALTURA_PARTES - 10),
    }
  }, [lugar, inicio, w, h])
  const x0 = Math.round(lugar.cx - W / 2)
  const y0 = Math.round(lugar.cy - H / 2)
  const meio = entre(BARRA.w / 2 + 8, lugar.cx, lugar.vw - BARRA.w / 2 - 8)

  // onde a alça fica: no canto da mídia, sem sair da tela nem entrar embaixo dos controles (para dar sempre para pegar)
  const lugarAlca = (px: number, py: number): [number, number] => {
    let x = entre(14, x0 + px, lugar.vw - 14)
    let y = entre(14, y0 + py, lugar.vh - 14)
    if (Math.abs(x - meio) < BARRA.w / 2 + 12) {
      if (y > barra - 12 && y < barra + BARRA.h + 12) y = barra - 12
      else if (topo && y > partes - 12 && y < partes + ALTURA_PARTES + 12) y = partes + ALTURA_PARTES + 12
    }
    if (x > regua.left - 12 && x < regua.left + regua.width + 12 && y > regua.top - 12 && y < regua.top + regua.height + 12) x = regua.left - 12
    return [x - x0, y - y0]
  }

  // roda do mouse = zoom
  useEffect(() => {
    const el = areaRef.current
    if (!el) return
    const roda = (ev: WheelEvent) => {
      ev.preventDefault()
      const a = atual.current.e
      const min = livre ? ZOOM_MIN : zoomMinimo(w, h, a.r, vertical)
      let z = Math.max(min, Math.min(ZOOM_MAX, a.z * (ev.deltaY < 0 ? 1.04 : 1 / 1.04)))
      if (livre && Math.abs(z - 1) < 0.03) z = 1 // ímã no 100%
      mudar({ ...a, z })
    }
    el.addEventListener('wheel', roda, { passive: false })
    return () => el.removeEventListener('wheel', roda)
  }, [livre, w, h, vertical, mudar])

  // ---- giro: quartos de volta (botão de 90°) + o giro fino da régua ----
  const [quarto, setQuarto] = useState(() => Math.round(r / 90) * 90)
  // mudou por fora da régua (Voltar ao padrão): o quarto de volta é o mais perto
  const q = Math.abs(anguloCurto(r - quarto)) <= LIMITE_GIRO + 0.05 ? quarto : Math.round(r / 90) * 90
  // de onde o giro partiu: ir e voltar na régua não muda o zoom nem a posição
  const giro = useRef<{ base: EnqMidia; feito: EnqMidia } | null>(null)
  const girar = (graus: number) => {
    const a = atual.current.e
    const g = anguloCurto(graus)
    if (livre) {
      const n = { ...a }
      delete n.r
      return mudar(Math.abs(g) < 1e-3 ? n : { ...n, r: Math.round(g * 1e4) / 1e4 })
    }
    if (!giro.current || !enqIgual(a, giro.current.feito)) giro.current = { base: a, feito: a }
    giro.current.feito = girarEnq(giro.current.base, g, w, h, vertical)
    mudar(giro.current.feito)
  }

  // ---- arrastar a mídia ou um canto ----
  const pega = useRef<{ x: number; y: number; e: EnqMidia; canto?: [number, number] } | null>(null)
  /** Quantas vezes o mouse desceu aqui: quem abriu com dois cliques dá o segundo já no foco, e ele não vale como concluir. */
  const cliques = useRef(0)
  const [arrasta, setArrasta] = useState(false)
  const baixa = (ev: React.PointerEvent, canto?: [number, number]) => {
    if (ev.button !== 0) return
    ev.stopPropagation()
    ev.currentTarget.setPointerCapture(ev.pointerId)
    pega.current = { x: ev.clientX, y: ev.clientY, e, canto }
    if (!canto) setArrasta(true)
  }
  const move = (ev: React.PointerEvent) => {
    const g = pega.current
    if (!g) return
    const dx = ev.clientX - g.x
    const dy = ev.clientY - g.y
    if (g.canto) mudar(puxarCanto(g.e, w, h, W, H, g.canto[0], g.canto[1], dx, dy, livre ? 0.05 : zMin))
    else mudar({ ...g.e, ox: g.e.ox + dx / W, oy: g.e.oy + dy / H })
  }
  const solta = () => {
    pega.current = null
    setArrasta(false)
  }
  const arraste = { onPointerMove: move, onPointerUp: solta, onPointerCancel: solta }

  const geo = geoMidia(e, w, h, W, H)
  const v = geo.vis
  // só a parte da mídia fora do quadro é esmaecida: a máscara tem o contorno dela
  const contorno = `polygon(${[[v.l, v.t], [v.r, v.t], [v.r, v.b], [v.l, v.b]]
    .map(([x, y]) => girarPonto(x, y, geo.cx, geo.cy, r).map((n) => n.toFixed(2) + 'px').join(' '))
    .join(',')})`
  const estilo = enqEstilo(e, w, h, Q.w, Q.h) as CSSProperties
  const concluir = () => aoFechar(true)
  return (
    <>
      <div className="enqarea" ref={areaRef} style={{ clipPath: lugar.recorte || undefined }}>
        <div
          className={'enqstage expandido' + (arrasta ? ' arrasta' : '')}
          style={{ left: x0, top: y0, width: W, height: H }}
          onPointerDown={(ev) => {
            cliques.current++
            baixa(ev)
          }}
          {...arraste}
          onDoubleClick={() => cliques.current > 1 && concluir()}
        >
          {fundo}
          {midia(estilo)}
          <div className="enqfora" style={{ clipPath: contorno }} aria-hidden="true" />
          <div className="enqquadro" aria-hidden="true" />
          <LinhasGrade d={grade} />
          <div
            className="enqmoldura"
            style={{
              left: pct(v.l, W), top: pct(v.t, H), width: pct(v.r - v.l, W), height: pct(v.b - v.t, H),
              transformOrigin: `${pct(geo.cx - v.l, v.r - v.l)} ${pct(geo.cy - v.t, v.b - v.t)}`, transform: r ? `rotate(${r}deg)` : undefined,
            }}
          />
          {CANTOS.map(([k, sx, sy]) => {
            const [px, py] = girarPonto(sx < 0 ? v.l : v.r, sy < 0 ? v.t : v.b, geo.cx, geo.cy, r)
            const [x, y] = lugarAlca(px, py)
            return (
              <i
                key={k}
                className={'enqcanto c-' + k}
                title="Puxe para dar zoom"
                style={{ left: pct(x, W), top: pct(y, H) }}
                onPointerDown={(ev) => baixa(ev, [sx, sy])}
                {...arraste}
                onDoubleClick={(ev) => ev.stopPropagation()}
              />
            )
          })}
        </div>
      </div>
      {topo && (
        <div className="enqtopo" style={{ left: meio, top: partes }}>
          {topo}
        </div>
      )}
      <div className="enqlado" style={regua}>
      <ReguaGiro
        altura={regua.height}
        valor={anguloCurto(r - q)}
        aoMudar={(g) => {
          if (q !== quarto) setQuarto(q)
          girar(q + g)
        }}
        aoGirar90={() => {
          setQuarto(anguloCurto(q + 90))
          girar(r + 90)
        }}
      />
      </div>
      <div className="enqbarra" style={{ left: meio, top: barra }} role="toolbar" aria-label="Enquadramento">
        <button
          type="button"
          className="ic"
          title="Voltar ao padrão (100%, centralizado e sem giro)"
          aria-label="Voltar ao padrão"
          onClick={() => mudar({ ...enqPadrao(), ...(e.c ? { c: e.c } : {}) })}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 12a8 8 0 1 0 2.6-5.9M4 3v5h5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <BotaoGrade />
        {livre ? (
          <input
            type="range"
            className={'zlivre' + (e.z < 1 ? ' menor' : '')}
            min={0}
            max={1000}
            value={zoomParaPos(e.z)}
            aria-label="Zoom"
            aria-valuetext={Math.round(e.z * 100) + '%'}
            style={{ '--p100': ZOOM_POS_100 + '%' } as CSSProperties}
            onChange={(ev) => mudar({ ...e, z: posParaZoom(+ev.target.value) })}
          />
        ) : (
          <input
            type="range"
            min={Math.ceil(Math.round(zMin * 1e4) / 100)}
            max={ZOOM_MAX * 100}
            value={Math.round(e.z * 100)}
            aria-label="Zoom"
            style={{ '--pos': pct(e.z - zMin, ZOOM_MAX - zMin) } as CSSProperties}
            onChange={(ev) => mudar({ ...e, z: +ev.target.value / 100 })}
          />
        )}
        <b>{Math.round(e.z * 100)}%</b>
        <button type="button" className="sair" title="Descartar o ajuste (Esc)" onClick={() => aoFechar(false)}>
          Cancelar
        </button>
        <button type="button" className="ok" title="Concluir (Enter ou dois cliques)" onClick={concluir}>
          Concluir
        </button>
      </div>
    </>
  )
}
