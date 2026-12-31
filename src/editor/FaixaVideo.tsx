// A faixa do vídeo gravado na linha do tempo de Mídias: os quadros dele, com um bloco para cada fala. Arrastar um bloco muda ele de lugar (de
// onde ele sai fica um espaço em branco), o clique escolhe, e o botão direito ou os três pontinhos abrem o menu dele (MenuVideo.tsx).
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { MUDO } from '../core/audio/agenda'
import { preverMover, velDaFala, type Bloco } from '../core/montagem'
import { fonteDe } from '../core/partes'
import { ed2src } from '../core/trechos'
import type { Intervalo, ItemRoteiro } from '../core/tipos'
import { comAsVinhetas, semVinhetas } from '../core/vinheta'
import { blocosDe } from './agora'
import { Traco } from './ControleVoz'
import { fmtAgulha } from './enquadramento'
import { iniciosFalas } from './irFala'
import { abrirMenuVideo, useMenuVideo } from './MenuVideo'
import { pedirQuadros, quadroGuardado, useQuadrosDoVideo, type QuadroPedido } from './miniaturasVideo'
import { controlarBloco } from './controle'
import { levarBloco, mudarEspaco, selecionarBloco, trocarBloco, useSelVideo } from './montagemVideo'
import { previaAtual } from './previa'
import { pontoPerto } from './snap'
import { agulhaNoVideo } from './sonsIA'
import type { FonteVideo } from './store'
import { nomeVeloc } from './velocidade'
import './faixaVideo.css'

/** "1,5 x" */
export const fmtVel = (v: number) => nomeVeloc(Math.round(v * 100))
export const fmtSeg = (s: number) => s.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' s'
/** O texto mantido da fala. */
export const textoDoBloco = (b: Bloco) => (b.it.words?.length ? b.it.words.filter((w) => !w.cut).map((w) => w.t).join(' ') : b.it.t || '')

/** De quantos em quantos px a parte à vista é medida de novo. */
const PASSO = 240
/** O pedaço da faixa que está à vista (px, com folga dos dois lados), a largura e a altura dela. */
function useVista(ref: React.RefObject<HTMLElement | null>) {
  const [v, setV] = useState({ larg: 0, alto: 0, a: 0, b: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    const sc = el?.closest<HTMLElement>('.tscroll')
    if (!el || !sc) return
    const mede = () => {
      const [r, s] = [el.getBoundingClientRect(), sc.getBoundingClientRect()]
      const a = Math.floor((s.left - r.left) / PASSO) * PASSO - PASSO
      const b = Math.ceil((s.right - r.left) / PASSO) * PASSO + PASSO
      // (a altura em passos de 4 px: puxando a borda da linha do tempo, os quadros não são refeitos a cada pixel)
      const alto = Math.round(el.clientHeight / 4) * 4
      setV((x) => (x.larg === el.clientWidth && x.alto === alto && x.a === a && x.b === b ? x : { larg: el.clientWidth, alto, a, b }))
    }
    mede()
    const ro = new ResizeObserver(mede)
    ro.observe(el)
    sc.addEventListener('scroll', mede, { passive: true })
    return () => {
      ro.disconnect()
      sc.removeEventListener('scroll', mede)
    }
  }, [ref])
  return v
}

/** Um quadro do bloco: onde ele fica (px a partir do começo do bloco) e de que ponto do vídeo é. */
interface Peca {
  x: number
  w: number
  /** Quanto dele aparece, se o bloco (ou o corte dentro dele) acaba antes. */
  corta: [number, number]
  k: number
  t: number
}
/**
 * Os quadros de um bloco. A fila segue o tempo da gravação: vizinhos sem corte continuam a mesma fila, e o bloco que muda de lugar leva a parte
 * dele. O tempo de cada quadro é arredondado, para o mesmo servir em vários zooms.
 */
function pecasDe(b: Bloco, ranges: Intervalo[], fontes: FonteVideo[], px: number, larg: number, de: number, ate: number): Peca[] {
  const out: Peca[] = []
  let u = 0
  for (const r of ranges) {
    if (r.vazio || r.e <= b.s + 1e-6 || r.s >= b.e - 1e-6) continue
    const [s, e] = [Math.max(r.s, b.s), Math.min(r.e, b.e)]
    const vel = r.vel ?? 1
    const w = ((e - s) / vel) * px
    const fase = vel === 1 ? (s * px) % larg : 0
    const passo = Math.max(0.125, 2 ** Math.floor(Math.log2((larg * vel) / px)))
    for (let x = u - fase + Math.max(0, Math.floor((de - u + fase) / larg)) * larg; x < Math.min(u + w, ate); x += larg) {
      const T = Math.max(s, Math.min(e, s + ((x + larg / 2 - u) / px) * vel))
      const k = fonteDe(fontes, T)
      const f = fontes[k]
      if (!f) continue
      out.push({ x, w: larg, corta: [Math.max(0, u - x), Math.max(0, x + larg - u - w)], k, t: Math.max(0, Math.min(Math.max(0, (f.dur || 0) - 0.1), Math.round((T - f.off) / passo) * passo)) })
    }
    u += w
  }
  return out
}

interface Arraste {
  uid: number
  /** Onde o bloco está agora (s da montagem) e onde cada um fica se ele for solto aqui. */
  x: number
  lugar: Map<number, { a: number; b: number }>
  ima: number | null
}

export function FaixaVideo({ items, fontes, fps, ranges, edDur }: { items: ItemRoteiro[]; fontes: FonteVideo[]; fps: number; ranges: Intervalo[]; edDur: number }) {
  const sel = useSelVideo((s) => s.sel)
  const menu = useMenuVideo((s) => s)
  const ref = useRef<HTMLDivElement>(null)
  const vista = useVista(ref)
  const [arr, setArr] = useState<Arraste | null>(null)
  // mudando o tamanho de um espaço em branco: de quem ele é e quanto mudou (s)
  const [puxa, setPuxa] = useState<{ uid: number; d: number } | null>(null)
  // solto: os blocos deslizam até o lugar novo
  const [assenta, setAssenta] = useState(false)
  const blocos = blocosDe(items, fontes, fps)
  const px = vista.larg / Math.max(0.01, edDur)

  // ---- os quadros à vista ----
  const alto = vista.alto || 62
  const prop = fontes[0]?.w && fontes[0]?.h ? fontes[0].w / fontes[0].h : 16 / 9
  const largQ = Math.max(18, alto * Math.max(0.5, Math.min(2.4, prop)))
  const pecas = useMemo(() => {
    const m = new Map<number, Peca[]>()
    if (!vista.larg) return m
    for (const b of blocos) {
      const x0 = comAsVinhetas(ranges, b.a) * px
      const w = (b.b - b.a) * px
      if (x0 + w < vista.a || x0 > vista.b) continue
      m.set(b.uid, pecasDe(b, ranges, fontes, px, largQ, vista.a - x0, vista.b - x0))
    }
    return m
  }, [blocos, ranges, fontes, px, largQ, vista])
  useEffect(() => {
    const l: QuadroPedido[] = []
    for (const ps of pecas.values()) for (const p of ps) l.push({ f: fontes[p.k], t: p.t })
    pedirQuadros(l)
  }, [pecas, fontes])
  useEffect(() => () => pedirQuadros([]), [])
  useQuadrosDoVideo()

  // ---- arrastar um bloco ----
  const arrastou = useRef(false)
  const nVideo = (m: number, comeca = true) => comAsVinhetas(ranges, m, comeca)
  const total = blocos.length ? blocos[blocos.length - 1].b : 0
  const naMontagem = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect()
    const x = ((clientX - r.left) / r.width) * edDur
    return x > edDur ? total + x - edDur : semVinhetas(ranges, Math.max(0, x))
  }
  const irPara = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect()
    const x = Math.max(0, Math.min(edDur - 0.01, ((clientX - r.left) / r.width) * edDur))
    const ima = pontoPerto(x, iniciosFalas(), (6 / r.width) * edDur)
    previaAtual.p?.irPara(ed2src(ranges, ima ?? x), true)
  }
  /** Com zoom, chegar perto da beirada rola a linha do tempo; `mover` acompanha. */
  const rolagem = (mover: (ev: PointerEvent) => void) => {
    const sc = ref.current!.closest<HTMLElement>('.tscroll')!
    let q = 0
    let ult: PointerEvent | null = null
    const passo = () => {
      q = 0
      if (!ult) return
      const s = sc.getBoundingClientRect()
      const d = ult.clientX < s.left + 40 ? ult.clientX - s.left - 40 : ult.clientX > s.right - 40 ? ult.clientX - s.right + 40 : 0
      const era = sc.scrollLeft
      if (d) sc.scrollLeft += Math.max(-26, Math.min(26, d * 0.35))
      if (sc.scrollLeft === era) return
      mover(ult)
      q = requestAnimationFrame(passo)
    }
    return {
      em(ev: PointerEvent) {
        ult = ev
        q ||= requestAnimationFrame(passo)
      },
      parar() {
        ult = null
        cancelAnimationFrame(q)
      },
    }
  }
  /** Segue o ponteiro até ele soltar. `fim` recebe se foi solto (e não cancelado) e se andou. */
  const seguir = (e: React.PointerEvent<HTMLElement>, mover: (ev: PointerEvent) => void, fim: (solto: boolean, andou: boolean) => void) => {
    const el = e.currentTarget
    const x0 = e.clientX
    let quadro = 0
    let ult: PointerEvent | null = null
    const anda = () => {
      quadro = 0
      if (ult) mover(ult)
    }
    const rola = rolagem(mover)
    arrastou.current = false
    el.setPointerCapture(e.pointerId)
    const mv = (ev: PointerEvent) => {
      if (!arrastou.current) {
        if (Math.abs(ev.clientX - x0) < 5) return
        arrastou.current = true
        previaAtual.p?.pause()
        document.body.classList.add('levandobloco')
      }
      ult = ev
      quadro ||= requestAnimationFrame(anda)
      rola.em(ev)
    }
    const up = (ev: PointerEvent) => {
      el.removeEventListener('pointermove', mv)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      rola.parar()
      if (quadro) {
        cancelAnimationFrame(quadro)
        anda()
      }
      document.body.classList.remove('levandobloco')
      fim(ev.type === 'pointerup', arrastou.current)
    }
    el.addEventListener('pointermove', mv)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
  }
  const assentar = () => {
    setAssenta(true)
    window.setTimeout(() => setAssenta(false), 320)
  }
  const pegar = (e: React.PointerEvent<HTMLElement>, b: Bloco) => {
    if (e.button !== 0) return
    e.stopPropagation()
    const pega = naMontagem(e.clientX) - b.a
    const dura = b.b - b.a
    const agulha = semVinhetas(ranges, agulhaNoVideo())
    // gruda nos vizinhos do lugar em que cairia (o começo dele no fim do de antes, o fim dele no começo do de depois), na agulha e no lugar de onde
    // saiu; com Alt, corre solto
    const outros = blocos.filter((x) => x !== b)
    let alvo = b.a
    let ponto = b.a
    let escolhido = false
    seguir(
      e,
      (ev) => {
        // (o bloco levado é o escolhido desde o primeiro passo)
        if (!escolhido) selecionarBloco({ uid: b.uid })
        escolhido = true
        ponto = naMontagem(ev.clientX)
        const solto = Math.max(0, ponto - pega)
        const tol = ev.altKey ? 0 : (8 / ref.current!.getBoundingClientRect().width) * edDur
        const k = outros.findIndex((x) => (x.a + x.b) / 2 > ponto)
        const [antes, depois] = k < 0 ? [outros[outros.length - 1], undefined] : [outros[k - 1], outros[k]]
        const ini = pontoPerto(solto, [antes?.b ?? 0, b.a, agulha], tol)
        const fim = pontoPerto(solto + dura, depois ? [depois.a, agulha] : [agulha], tol)
        const peloFim = fim != null && (ini == null || Math.abs(fim - solto - dura) < Math.abs(ini - solto))
        alvo = Math.max(0, peloFim ? fim - dura : (ini ?? solto))
        const lugar = new Map(preverMover(blocos, b.uid, alvo, ponto).map((l) => [l.uid, l]))
        setArr({ uid: b.uid, x: alvo, lugar, ima: peloFim ? fim : ini })
      },
      (solto, andou) => {
        setArr(null)
        if (!andou) {
          if (solto) {
            controlarBloco({ uid: b.uid })
            irPara(e.clientX)
          }
          return
        }
        if (!solto) return
        assentar()
        levarBloco(b.uid, alvo, ponto)
      },
    )
  }
  /** Puxar a borda do espaço em branco muda o tamanho dele, e o que vem depois anda junto. */
  const puxar = (e: React.PointerEvent<HTMLElement>, b: Bloco) => {
    if (e.button !== 0) return
    e.stopPropagation()
    const x0 = naMontagem(e.clientX)
    let d = 0
    seguir(
      e,
      (ev) => {
        const s = b.vao + naMontagem(ev.clientX) - x0
        d = Math.max(0, ev.altKey ? s : Math.round(s * 10) / 10) - b.vao
        setPuxa({ uid: b.uid, d })
      },
      (solto, andou) => {
        setPuxa(null)
        if (!solto || !andou) return
        assentar()
        mudarEspaco(b.uid, b.vao + d)
      },
    )
  }

  const pc = (x: number) => (x / edDur) * 100 + '%'
  const kPuxa = puxa ? blocos.findIndex((b) => b.uid === puxa.uid) : -1
  const blocoEm = (clientX: number) => {
    const m = naMontagem(clientX)
    return blocos.find((b) => m >= b.a - b.vao && m < b.b)
  }
  const pego = arr && blocos.find((b) => b.uid === arr.uid)
  const alvo = pego && arr.lugar.get(arr.uid)
  return (
    <div
      ref={ref}
      className={'fv' + (arr || puxa ? ' levando' : '') + (assenta ? ' assenta' : '')}
      onContextMenu={(e) => {
        const b = blocoEm(e.clientX)
        if (!b || document.body.classList.contains('enq-aberto')) return
        e.preventDefault()
        e.stopPropagation()
        const alvo = { uid: b.uid, vao: naMontagem(e.clientX) < b.a }
        selecionarBloco(alvo)
        abrirMenuVideo(alvo, e.clientX, e.clientY)
      }}
    >
      {blocos.map((b, k) => {
        const l = arr?.lugar.get(b.uid) ?? (kPuxa >= 0 && k >= kPuxa ? { a: b.a + puxa!.d, b: b.b + puxa!.d } : b)
        const levado = arr?.uid === b.uid
        const a = levado ? nVideo(arr.x) : nVideo(l.a)
        const vao = puxa?.uid === b.uid ? b.vao + puxa.d : arr ? 0 : b.vao
        return [
          vao > 0.02 && (
            <Espaco
              key={'v' + b.uid}
              s={vao}
              left={pc(nVideo(l.a - vao))}
              width={pc(nVideo(l.a) - nVideo(l.a - vao))}
              px={vao * px}
              on={!!sel?.vao && sel.uid === b.uid}
              aoEscolher={(x) => {
                controlarBloco({ uid: b.uid, vao: true })
                irPara(x)
              }}
              aoPuxar={(e) => puxar(e, b)}
              aoFechar={() => {
                assentar()
                mudarEspaco(b.uid, 0)
              }}
            />
          ),
          <BlocoVideo
            key={b.uid}
            b={b}
            left={pc(a)}
            width={pc((b.b - b.a) * (1 - 1e-9))}
            px={(b.b - b.a) * px}
            on={(!sel?.vao && sel?.uid === b.uid) || (!menu?.alvo.vao && menu?.alvo.uid === b.uid)}
            levado={levado}
            pecas={pecas.get(b.uid)}
            fontes={fontes}
            aoPegar={pegar}
          />,
        ]
      })}
      {/* arrastando: o buraco que fica e o lugar em que ele cai */}
      {pego && alvo && (
        <>
          <Buracos lugar={arr.lugar} nVideo={nVideo} pc={pc} />
          <i className="fvalvo" style={{ left: pc(nVideo(alvo.a)), width: pc(alvo.b - alvo.a) }} />
          <b className={'fvrot' + (nVideo(arr.x) / edDur > 0.9 ? ' fim' : '')} style={{ left: pc(Math.min(edDur, nVideo(alvo.a))) }}>
            {fmtAgulha(nVideo(alvo.a))}
          </b>
        </>
      )}
      {arr?.ima != null && <i className="tsima" style={{ left: pc(nVideo(arr.ima)) }} />}
    </div>
  )
}
/** Os espaços em branco que vão existir se o bloco for solto aqui. */
function Buracos({ lugar, nVideo, pc }: { lugar: Arraste['lugar']; nVideo: (m: number, comeca?: boolean) => number; pc: (x: number) => string }) {
  const l = [...lugar.values()]
  return l.map((x, k) => {
    const de = k ? l[k - 1].b : 0
    return x.a - de < 0.1 ? null : <i key={k} className="fvvao prev" style={{ left: pc(nVideo(de)), width: pc(x.a - de) }} />
  })
}

interface PropsBloco {
  b: Bloco
  left: string
  width: string
  /** A largura dele (px). */
  px: number
  on: boolean
  levado: boolean
  pecas?: Peca[]
  fontes: FonteVideo[]
  aoPegar: (e: React.PointerEvent<HTMLElement>, b: Bloco) => void
}
const PONTINHOS = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="6" cy="12" r="1.9" fill="currentColor" />
    <circle cx="12" cy="12" r="1.9" fill="currentColor" />
    <circle cx="18" cy="12" r="1.9" fill="currentColor" />
  </svg>
)
function BlocoVideo({ b, left, width, px, on, levado, pecas, fontes, aoPegar }: PropsBloco) {
  const vel = velDaFala(b.it)
  const fx = b.it.fx?.length ?? 0
  const mudo = (b.it.vol ?? 0) <= MUDO
  const txt = textoDoBloco(b)
  const menu = (e: { clientX: number; clientY: number }) => {
    selecionarBloco({ uid: b.uid })
    abrirMenuVideo({ uid: b.uid }, e.clientX, e.clientY)
  }
  return (
    <div
      className={'fvb' + (on ? ' on' : '') + (levado ? ' levado' : '')}
      style={{ left, width }}
      data-uid={b.uid}
      role="button"
      tabIndex={0}
      aria-label={'Bloco: ' + txt.slice(0, 80)}
      title={'“' + (txt.length > 90 ? txt.slice(0, 90) + '…' : txt) + '” · ' + fmtSeg(b.b - b.a) + (vel !== 1 ? ' em ' + fmtVel(vel) : '') + '\nClique para ajustar. Arraste para mudar de lugar. Botão direito: mais opções'}
      onPointerDown={(e) => aoPegar(e, b)}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
        if (d && e.altKey) trocarBloco(b.uid, d)
        else if (e.key === 'Enter') {
          const r = e.currentTarget.getBoundingClientRect()
          menu({ clientX: r.left + Math.min(40, r.width / 2), clientY: r.top })
        } else return
        e.preventDefault()
        e.stopPropagation()
      }}
    >
      <span className="fvfila" aria-hidden="true">
        {pecas?.map((p, n) => {
          const q = quadroGuardado(fontes[p.k], p.t, 40)
          return <i key={n} style={{ left: p.x + p.corta[0], width: Math.max(0, p.w - p.corta[0] - p.corta[1]) + 0.5, backgroundSize: p.w + 'px 100%', backgroundPositionX: -p.corta[0] + 'px', ...(q && { backgroundImage: 'url(' + q + ')' }) }} />
        })}
      </span>
      {(vel !== 1 || fx > 0 || mudo) && px > 26 && (
        <span className="fvselos">
          {vel !== 1 && <b title={'Velocidade: ' + fmtVel(vel)}>{fmtVel(vel)}</b>}
          {fx > 0 && px > 48 && (
            <b className="fx" title={fx === 1 ? 'Com um efeito' : 'Com ' + fx + ' efeitos'}>
              <Traco d="M12 4.5l1.7 4.8 4.8 1.7-4.8 1.7L12 17.5l-1.7-4.8L5.5 11l4.8-1.7z" />
            </b>
          )}
          {mudo && px > 66 && (
            <b title="Sem som">
              <Traco d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5" />
            </b>
          )}
        </span>
      )}
      {px > 54 && (
        <span className="fvtx">
          <b>{txt}</b>
        </span>
      )}
      {px > 34 && (
        <button
          type="button"
          className="fvmais"
          aria-label="Opções do bloco"
          title="Opções do bloco"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation()
            const r = e.currentTarget.getBoundingClientRect()
            menu({ clientX: r.left, clientY: r.top })
          }}
        >
          {PONTINHOS}
        </button>
      )}
    </div>
  )
}

/** Um espaço em branco: a borda direita muda o tamanho, e o × fecha. */
const Espaco = memo(function Espaco({ s, left, width, px, on, aoEscolher, aoPuxar, aoFechar }: { s: number; left: string; width: string; px: number; on: boolean; aoEscolher: (clientX: number) => void; aoPuxar: (e: React.PointerEvent<HTMLElement>) => void; aoFechar: () => void }) {
  return (
    <div
      className={'fvvao' + (on ? ' on' : '')}
      style={{ left, width }}
      title={'Espaço em branco de ' + fmtSeg(s) + ': a tela fica preta. Ponha uma mídia ou um motion aqui, puxe a borda para mudar o tamanho ou feche'}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.stopPropagation()
        aoEscolher(e.clientX)
      }}
    >
      {px > 44 && (
        <span className="fvtx">
          {px > 92 && 'Espaço'}
          <small>{fmtSeg(s)}</small>
        </span>
      )}
      {/* (num espaço estreito o × tomaria o lugar do clique que o escolhe: aí ele se fecha pelo Controle de Efeitos ou com Delete) */}
      {px > 76 && (
        <button type="button" className="fvx" aria-label="Fechar o espaço em branco" title="Fechar o espaço" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => (e.stopPropagation(), aoFechar())}>
          <Traco d="M7 7l10 10M17 7L7 17" />
        </button>
      )}
      <i className="fvpuxa" title="Puxe para mudar o tamanho" onPointerDown={aoPuxar} />
    </div>
  )
})
