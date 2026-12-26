// Cortes finos de uma fala (o lápis, na Decupagem). A fala aparece como um clipe, com as palavras no tempo delas. As setas
// devolvem ou cortam 1 frame por toque (com Shift, 5; segurando, repetem). Puxando uma ponta, o clipe vira uma lupa: cada frame
// tem 12 px e uma marca, a ponta anda de um em um, como na régua de girar, e a prévia mostra o quadro que está nela. Passar o
// mouse no clipe mostra onde a fala seria quebrada, aqui e no texto dela; o clique quebra. Juntar fica na divisa com a vizinha.
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { juntarComAbaixo, quebrarFala, RESPIRO_MAX, RESPIRO_MIN } from '../core/cortes'
import { clipeDaFala, tocarRespiro, type ClipeFala, type LadoRespiro } from '../core/respiro'
import { FPS_PADRAO } from '../core/trechos'
import type { Fala, ItemRoteiro } from '../core/tipos'
import { trechosAgora } from './agora'
import { Traco } from './ControleVoz'
import { useEditor } from './store'
import { ouvirAndamento, ouvirEmenda, verPonta } from './tocaFala'

/** Quanto do que está fora da fala aparece de cada lado (s). */
const FORA = 0.9
/** Na lupa: a largura de 1 frame e o quanto a ponta fica longe da beirada (px). */
const PX_FRAME = 12
const BEIRADA = 54
/** Segurando a seta: a espera até repetir e o intervalo entre os toques (ms). */
const SEGURA = 380
const REPETE = 75
const comSinal = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n)
const frames = (n: number) => comSinal(n) + (Math.abs(n) === 1 ? ' frame' : ' frames')

const editar = (fn: (items: ItemRoteiro[]) => ItemRoteiro[] | null): boolean => {
  const { items, setItems } = useEditor.getState()
  const n = fn(items)
  if (!n || n === items) return false
  setItems(n)
  return true
}
/** Toques numa ponta da fala. false = não havia mais frames. */
const tocar = (i: number, k: LadoRespiro, d: 1 | -1, vezes: number) => {
  const { fontes, fps } = trechosAgora()
  return editar((items) => tocarRespiro(items, i, k, d, vezes, fontes, fps))
}
/** A prévia mostra o quadro da ponta: o primeiro que entra ou o último que fica. */
const verQuadroDa = (i: number, k: LadoRespiro) => {
  const { items, fontes, fps } = trechosAgora()
  const g = clipeDaFala(items, i, fontes, fps)
  if (g) verPonta(k === 'padIniF' ? g.ini : g.fim - 1 / fps)
}

const PONTAS = {
  padIniF: {
    nome: 'Início',
    ponta: 'ini',
    // a seta anda com a ponta: para fora, entram frames; para dentro, saem
    setas: [
      { d: 1, bit: 1, diz: 'Começar antes', nao: 'Não há mais frames antes desta fala' },
      { d: -1, bit: 2, diz: 'Começar depois', nao: 'Não dá para cortar mais do começo' },
    ],
  },
  padFimF: {
    nome: 'Fim',
    ponta: 'fim',
    setas: [
      { d: -1, bit: 8, diz: 'Terminar antes', nao: 'Não dá para cortar mais do fim' },
      { d: 1, bit: 4, diz: 'Terminar depois', nao: 'Não há mais frames depois desta fala' },
    ],
  },
} as const

function Ponta({ k, i, pad, toques, puxando }: { k: LadoRespiro; i: number; pad: number; toques: number; puxando: boolean }) {
  const { nome, ponta, setas } = PONTAS[k]
  /** Um toque ao apertar; segurando, repete. O som da emenda toca uma vez, ao soltar. */
  const apertar = (d: 1 | -1) => (e: React.PointerEvent) => {
    if (e.button !== 0) return
    const vezes = e.shiftKey ? 5 : 1
    tocar(i, k, d, vezes)
    let relogio = 0
    const soltar = () => {
      clearTimeout(relogio)
      removeEventListener('pointerup', soltar)
      removeEventListener('pointercancel', soltar)
      ouvirEmenda(i, ponta)
    }
    const repetir = () => {
      if (!tocar(i, k, d, vezes)) return soltar()
      verQuadroDa(i, k)
      relogio = window.setTimeout(repetir, REPETE)
    }
    relogio = window.setTimeout(repetir, SEGURA)
    addEventListener('pointerup', soltar)
    addEventListener('pointercancel', soltar)
  }
  const seta = ({ d, bit, diz, nao }: (typeof setas)[number], para: 'esq' | 'dir') => {
    const pode = !!(toques & bit)
    return (
      <button
        type="button"
        disabled={!pode}
        aria-label={diz}
        title={pode ? diz + ': ' + (d > 0 ? 'mais ' : 'menos ') + '1 frame (com Shift, 5; segure para repetir)' : nao}
        onPointerDown={apertar(d)}
        onClick={(e) => {
          // (o mouse já contou ao apertar: aqui é só o teclado)
          if (e.detail) return
          tocar(i, k, d, e.shiftKey ? 5 : 1)
          ouvirEmenda(i, ponta)
        }}
      >
        <Traco d={para === 'esq' ? 'M14.5 6l-6 6 6 6' : 'M9.5 6l6 6-6 6'} />
      </button>
    )
  }
  return (
    <span className={'cfponta' + (pad ? ' on' : '') + (puxando ? ' puxando' : '')} role="group" aria-label={nome + ' da fala'}>
      {seta(setas[0], 'esq')}
      <button
        type="button"
        className="cfn"
        disabled={!pad}
        title={pad ? 'Voltar ao original' : undefined}
        onClick={() => {
          editar((items) => items.map((x, n) => (n === i ? { ...(x as Fala), [k]: 0 } : x)))
          ouvirEmenda(i, ponta)
        }}
      >
        <small>{nome}</small>
        <b aria-live="polite">{frames(pad)}</b>
      </button>
      {seta(setas[1], 'dir')}
    </span>
  )
}

/** As palavras em que a fala pode ser quebrada e o instante (tempo T) de cada quebra. */
const quebras = (it: Fala) => (it.words ?? []).flatMap((w, k, ws) => (k ? [{ k, t: (ws[k - 1].e + w.s) / 2 }] : []))

function Clipe({ it, i, g, arr, setArr, mirar }: { it: Fala; i: number; g: ClipeFala; arr: Arraste | null; setArr: (a: Arraste | null) => void; mirar: (k: number | null) => void }) {
  const fps = useEditor((s) => s.fontes[0]?.fps || FPS_PADRAO)
  const ref = useRef<HTMLDivElement>(null)
  const agulha = useRef<HTMLElement>(null)
  const [q, setQ] = useState<{ k: number; t: number } | null>(null)
  const w0 = Math.max(g.iniMin, g.ini - FORA)
  const w1 = Math.min(g.fimMax, g.fim + FORA)
  // o que está à vista: a fala e um pouco em volta ou, na lupa, só o que cerca a ponta
  const v0 = arr ? arr.de : w0
  const v1 = arr ? arr.ate : w1
  const pc = (t: number) => {
    const p = (t - v0) / (v1 - v0)
    return (arr ? p : Math.min(1, Math.max(0, p))) * 100
  }
  const pos = (t: number) => pc(t).toFixed(2) + '%'
  const faixa = (s: number, e: number): CSSProperties => ({ left: pos(s), right: (100 - pc(e)).toFixed(2) + '%' })
  const ini = arr?.k === 'padIniF' ? arr.t : g.ini
  const fim = arr?.k === 'padFimF' ? arr.t : g.fim
  const dentro = (x: number) => {
    const r = ref.current!.getBoundingClientRect()
    return w0 + ((x - r.left) / r.width) * (w1 - w0)
  }
  // a agulha passa pelo clipe enquanto a fala toca
  useEffect(
    () =>
      ouvirAndamento(({ t }) => {
        const el = agulha.current
        if (!el) return
        const some = t < w0 || t > w1
        if (el.hidden !== some) el.hidden = some
        if (!some) el.style.left = ((t - w0) / (w1 - w0)) * 100 + '%'
      }),
    [w0, w1],
  )
  const escolher = (x: { k: number; t: number } | null) => {
    if (x?.k === q?.k) return
    setQ(x)
    mirar(x ? x.k : null)
  }
  const sair = useRef(mirar)
  sair.current = mirar
  useEffect(() => () => sair.current(null), [])
  const quebrar = (k: number) => {
    escolher(null)
    editar((items) => quebrarFala(items, i, k))
  }
  /** O ajuste (frames) com a ponta em t e até onde ele vai. */
  const limites = (k: LadoRespiro) => {
    const antes = k === 'padIniF'
    const em = (t: number) => Math.min(RESPIRO_MAX, Math.max(RESPIRO_MIN, (it[k] || 0) + Math.round((antes ? g.ini - t : t - g.fim) * fps)))
    return antes ? { min: em(g.iniMax), max: em(g.iniMin) } : { min: em(g.fimMin), max: em(g.fimMax) }
  }
  const puxar = (k: LadoRespiro) => (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return
    e.stopPropagation()
    escolher(null)
    const alca = e.currentTarget
    alca.setPointerCapture(e.pointerId)
    const antes = k === 'padIniF'
    /** O sentido em que entram frames. */
    const fora = antes ? -1 : 1
    const { min, max } = limites(k)
    const t0 = antes ? g.ini : g.fim
    const pad0 = it[k] || 0
    const largura = ref.current!.clientWidth
    // (numa fala curtinha o clipe já pode estar mais perto que isso)
    const px = Math.max(PX_FRAME, largura / ((w1 - w0) * fps))
    const porPx = 1 / fps / px
    const nasceu = performance.now()
    const toque = e.pointerType === 'touch'
    let x = e.clientX
    let mao = pad0 // onde o mouse está, em frames (não inteiro)
    let pad = pad0
    // a ponta continua onde estava na tela: o que está em volta é que cresce
    let de = t0 - ((t0 - w0) / (w1 - w0)) * largura * porPx
    const mostrar = (dx: number, solto: boolean) => {
      mao = Math.min(max + 3, Math.max(min - 3, mao + (dx * fora) / px))
      const v = Math.min(max, Math.max(min, mao))
      // o original segura de leve (Alt solta)
      const n = !solto && min <= 0 && max >= 0 && Math.abs(v) < 0.95 ? 0 : Math.round(v)
      const t = t0 + ((n - pad0) * fora) / fps
      const noX = (t - de) / porPx
      if (noX < BEIRADA) de = t - BEIRADA * porPx
      else if (noX > largura - BEIRADA) de = t - (largura - BEIRADA) * porPx
      if (n !== pad) {
        // cada frame é sentido: a alça pulsa (no toque, o aparelho vibra)
        alca.animate([{ transform: 'scaleX(1.45)' }, { transform: 'scaleX(1)' }], { duration: 130, easing: 'ease-out' })
        if (toque) navigator.vibrate?.(4)
      }
      if (n !== pad || !dx) verPonta(antes ? t : t - 1 / fps)
      pad = n
      // depois do limite, a ponta resiste
      setArr({ k, pad, t, de, ate: de + largura * porPx, resta: (mao - v) * fora * 3, abrindo: performance.now() - nasceu < 200, min, max })
    }
    mostrar(0, false)
    const mv = (ev: PointerEvent) => {
      const dx = ev.clientX - x
      x = ev.clientX
      if (dx) mostrar(ev.shiftKey ? dx / 3 : dx, ev.altKey)
    }
    const up = (ev: PointerEvent) => {
      alca.removeEventListener('pointermove', mv)
      alca.removeEventListener('pointerup', up)
      alca.removeEventListener('pointercancel', up)
      setArr(null)
      if (ev.type !== 'pointerup' || pad === pad0) return
      editar((items) => items.map((y, n) => (n === i ? { ...(y as Fala), [k]: pad } : y)))
      ouvirEmenda(i, PONTAS[k].ponta)
    }
    alca.addEventListener('pointermove', mv)
    alca.addEventListener('pointerup', up)
    alca.addEventListener('pointercancel', up)
  }
  const alca = (k: LadoRespiro) => {
    const antes = k === 'padIniF'
    const { min, max } = limites(k)
    const pad = arr?.k === k ? arr.pad : it[k] || 0
    return (
      <b
        className={'cfalca ' + PONTAS[k].ponta + (arr?.k === k ? ' mao' : '')}
        style={{ left: pos(antes ? ini : fim), translate: arr?.k === k && arr.resta ? arr.resta.toFixed(1) + 'px' : undefined }}
        role="slider"
        tabIndex={0}
        aria-label={PONTAS[k].nome + ' da fala, em frames'}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={pad}
        aria-valuetext={frames(pad)}
        title={'Puxe para adicionar ou cortar frames no ' + (antes ? 'começo' : 'fim') + ', de 1 em 1 (Shift: mais devagar)'}
        onPointerDown={puxar(k)}
        onKeyDown={(e) => {
          const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
          if (!d) return
          e.preventDefault()
          e.stopPropagation()
          tocar(i, k, (antes ? -d : d) as 1 | -1, e.shiftKey ? 5 : 1)
          verQuadroDa(i, k)
        }}
        onKeyUp={(e) => /^Arrow(Left|Right)$/.test(e.key) && ouvirEmenda(i, PONTAS[k].ponta)}
      />
    )
  }
  const pontos = quebras(it)
  return (
    <div
      className={'cfclipe' + (arr ? ' lupa' + (arr.abrindo ? ' abrindo' : '') : '') + (pontos.length ? '' : ' so')}
      role="group"
      aria-label="A fala no tempo. Use as setas para escolher onde quebrar e Enter para quebrar"
      tabIndex={pontos.length ? 0 : -1}
      onPointerMove={(e) => {
        if (arr || !pontos.length || (e.target as HTMLElement).closest('.cfalca')) return escolher(null)
        const t = dentro(e.clientX)
        escolher(pontos.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a)))
      }}
      onPointerLeave={() => escolher(null)}
      onBlur={() => escolher(null)}
      onClick={() => q && quebrar(q.k)}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget || !pontos.length) return
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
        if (d) escolher(pontos[Math.min(pontos.length - 1, Math.max(0, q ? pontos.findIndex((x) => x.k === q.k) + d : d > 0 ? 0 : pontos.length - 1))])
        else if (e.key === 'Enter' && q) quebrar(q.k)
        else if (e.key === 'Escape' && q) escolher(null)
        else return
        e.preventDefault()
        e.stopPropagation()
      }}
    >
      <div className="cfdentro" ref={ref}>
        <span className="cffala" style={faixa(ini, fim)} />
        {g.volta.map(([s, e, t], n) => e > w0 && s < w1 && <i key={'v' + n} className="fora" style={faixa(s, e)}>{arr && <span>{t}</span>}</i>)}
        {it.words?.map((w, n) => (
          <i key={n} className={(w.cut ? 'c' : '') + (q && n >= q.k ? ' nova' : '')} style={faixa(w.s, w.e)}>
            {arr && <span>{w.t}</span>}
          </i>
        ))}
        <b className="cfagulha" ref={agulha} hidden />
        {arr && <Marcas a={arr} fps={fps} pc={pc} />}
        {alca('padIniF')}
        {alca('padFimF')}
        {q && (
          <span className={'cfquebra' + (pc(q.t) > 60 ? ' vira' : '')} style={{ left: pos(q.t) }}>
            <em>Quebrar aqui</em>
          </span>
        )}
      </div>
      {arr && (
        <output className={'cfbolha' + (arr.pad ? '' : ' zero')} style={{ '--x': pc(arr.t) / 100 } as CSSProperties}>
          <span key={arr.pad}>{arr.pad ? <><b>{comSinal(arr.pad)}</b> {Math.abs(arr.pad) === 1 ? 'frame' : 'frames'}</> : 'Original'}</span>
        </output>
      )}
    </div>
  )
}

/** As marcas da lupa, uma por frame: crescem perto da ponta, com um número de 5 em 5. O traço vai do original até a ponta. */
function Marcas({ a, fps, pc }: { a: Arraste; fps: number; pc: (t: number) => number }) {
  const fora = a.k === 'padIniF' ? -1 : 1
  /** Onde a ponta fica com o ajuste n. */
  const em = (n: number) => a.t + ((n - a.pad) * fora) / fps
  const alcance = Math.ceil((a.ate - a.de) * fps)
  const out: React.ReactNode[] = []
  for (let n = a.pad - alcance; n <= a.pad + alcance; n++) {
    const x = pc(em(n))
    if (x < 0 || x > 100) continue
    const perto = Math.exp(-(((n - a.pad) / 2.4) ** 2))
    const tipo = n === 0 ? 'zero' : n % 5 === 0 ? 'c5' : ''
    const pode = n >= a.min && n <= a.max
    out.push(
      <em key={n} className={tipo} style={{ left: x.toFixed(2) + '%', height: (tipo ? 11 : 6) + perto * 7, opacity: pode ? 0.36 + perto * 0.64 : 0.12 }}>
        {tipo && n !== a.pad && <b>{comSinal(n)}</b>}
      </em>,
    )
  }
  const [x0, x1] = [pc(em(0)), pc(a.t)].sort((p, q) => p - q)
  return (
    <span className="cfmarcas" aria-hidden="true">
      {out}
      {a.pad !== 0 && <u style={{ left: x0 + '%', right: 100 - x1 + '%' }} />}
    </span>
  )
}

interface Arraste {
  k: LadoRespiro
  pad: number
  /** Onde a ponta está (tempo T). */
  t: number
  /** O que a lupa mostra (tempo T). */
  de: number
  ate: number
  /** Além do limite: quanto a alça cede (px). */
  resta: number
  /** A lupa ainda está crescendo. */
  abrindo: boolean
  /** Até onde o ajuste vai. */
  min: number
  max: number
}

export function CortesFinos({ it, i, mirar }: { it: Fala; i: number; mirar: (k: number | null) => void }) {
  const g = useEditor((s) => (s.items[i] === it ? clipeDaFala(s.items, i, s.fontes, s.fontes[0]?.fps || FPS_PADRAO) : null))
  const [arr, setArr] = useState<Arraste | null>(null)
  if (!g) return null
  const ponta = (k: LadoRespiro) => <Ponta k={k} i={i} pad={arr?.k === k ? arr.pad : it[k] || 0} toques={g.toques} puxando={arr?.k === k} />
  return (
    <div className="cfinos" onMouseDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
      {ponta('padIniF')}
      <Clipe it={it} i={i} g={g} arr={arr} setArr={setArr} mirar={mirar} />
      {ponta('padFimF')}
    </div>
  )
}

/** Na divisa entre duas falas: junta as duas numa só. `i` = a de cima. */
export function JuntarFalas({ i, onde }: { i: number; onde: 'cima' | 'baixo' }) {
  return (
    <button
      type="button"
      className={'cfjunta ' + onde}
      title={'Juntar com a fala de ' + onde + ' (viram uma fala só)'}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation()
        editar((items) => juntarComAbaixo(items, i))
      }}
    >
      <Traco d="M12 2.8v6M9.2 6.4l2.8 2.8 2.8-2.8M12 21.2v-6M9.2 17.6l2.8-2.8 2.8 2.8M5 12h14" />
      <span>
        Juntar<em> com a fala de {onde}</em>
      </span>
    </button>
  )
}
