// Cortes finos de uma fala (o lápis, na Decupagem). A fala aparece como um clipe, com as palavras no tempo delas: puxar uma
// ponta devolve ou corta frames ali, e as setas fazem o mesmo de 3 em 3 (com Shift, de 15 em 15). Passar o mouse no clipe
// mostra onde a fala seria quebrada, aqui e no texto dela; o clique quebra. Juntar fica na divisa com a fala vizinha.
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { juntarComAbaixo, quebrarFala, RESPIRO_MAX, RESPIRO_MIN } from '../core/cortes'
import { clipeDaFala, PASSO_RESPIRO, tocarRespiro, type ClipeFala, type LadoRespiro } from '../core/respiro'
import { FPS_PADRAO } from '../core/trechos'
import type { Fala, ItemRoteiro } from '../core/tipos'
import { trechosAgora } from './agora'
import { Traco } from './ControleVoz'
import { useEditor } from './store'
import { ouvirAndamento, ouvirEmenda } from './tocaFala'

/** Quanto do que está fora da fala aparece de cada lado (s). */
const FORA = 0.9
const frames = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n) + (Math.abs(n) === 1 ? ' frame' : ' frames')

const editar = (fn: (items: ItemRoteiro[]) => ItemRoteiro[] | null) => {
  const { items, setItems } = useEditor.getState()
  const n = fn(items)
  if (n && n !== items) setItems(n)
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

function Ponta({ k, i, pad, toques }: { k: LadoRespiro; i: number; pad: number; toques: number }) {
  const { nome, ponta, setas } = PONTAS[k]
  const seta = ({ d, bit, diz, nao }: (typeof setas)[number], para: 'esq' | 'dir') => {
    const pode = !!(toques & bit)
    return (
      <button
        type="button"
        disabled={!pode}
        aria-label={diz}
        title={pode ? diz + ': ' + (d > 0 ? 'mais ' : 'menos ') + PASSO_RESPIRO + ' frames (com Shift, 15)' : nao}
        onClick={(e) => {
          const { fontes, fps } = trechosAgora()
          editar((items) => tocarRespiro(items, i, k, d, e.shiftKey ? 5 : 1, fontes, fps))
          ouvirEmenda(i, ponta)
        }}
      >
        <Traco d={para === 'esq' ? 'M14.5 6l-6 6 6 6' : 'M9.5 6l6 6-6 6'} />
      </button>
    )
  }
  return (
    <span className={'cfponta' + (pad ? ' on' : '')} role="group" aria-label={nome + ' da fala'}>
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
  const pos = (t: number) => (Math.min(1, Math.max(0, (t - w0) / (w1 - w0))) * 100).toFixed(2) + '%'
  const faixa = (s: number, e: number): CSSProperties => ({ left: pos(s), right: 100 - parseFloat(pos(e)) + '%' })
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
  const puxar = (k: LadoRespiro) => (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    escolher(null)
    const el = e.currentTarget
    el.setPointerCapture(e.pointerId)
    const porPx = (w1 - w0) / ref.current!.clientWidth
    const antes = k === 'padIniF'
    const t0 = antes ? g.ini : g.fim
    const pad0 = it[k] || 0
    const x0 = e.clientX
    let pad = pad0
    const mv = (ev: PointerEvent) => {
      const alvo = Math.min(antes ? g.iniMax : g.fimMax, Math.max(antes ? g.iniMin : g.fimMin, t0 + (ev.clientX - x0) * porPx))
      const d = Math.round((alvo - t0) * fps)
      pad = Math.min(RESPIRO_MAX, Math.max(RESPIRO_MIN, pad0 + (antes ? -d : d)))
      // perto do original, gruda nele (Alt solta)
      if (!ev.altKey && pad0 && Math.abs(pad) / fps / porPx < 5) pad = 0
      setArr({ k, pad, t: t0 + ((antes ? pad0 - pad : pad - pad0) / fps) })
    }
    const up = (ev: PointerEvent) => {
      el.removeEventListener('pointermove', mv)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      setArr(null)
      if (ev.type !== 'pointerup' || pad === pad0) return
      editar((items) => items.map((x, n) => (n === i ? { ...(x as Fala), [k]: pad } : x)))
      ouvirEmenda(i, antes ? 'ini' : 'fim')
    }
    el.addEventListener('pointermove', mv)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
  }
  const pontos = quebras(it)
  return (
    <div
      className={'cfclipe' + (arr ? ' puxando' : '') + (pontos.length ? '' : ' so')}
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
        {g.volta.map(([s, e], n) => e > w0 && s < w1 && <i key={'v' + n} className="fora" style={faixa(s, e)} />)}
        {it.words?.map((w, n) => <i key={n} className={(w.cut ? 'c' : '') + (q && n >= q.k ? ' nova' : '')} style={faixa(w.s, w.e)} />)}
        <b className="cfagulha" ref={agulha} hidden />
        <b className="cfalca ini" style={{ left: pos(ini) }} title="Puxe para adicionar ou cortar frames no começo" onPointerDown={puxar('padIniF')} />
        <b className="cfalca fim" style={{ left: pos(fim) }} title="Puxe para adicionar ou cortar frames no fim" onPointerDown={puxar('padFimF')} />
        {q && (
          <span className={'cfquebra' + (parseFloat(pos(q.t)) > 60 ? ' vira' : '')} style={{ left: pos(q.t) }}>
            <em>Quebrar aqui</em>
          </span>
        )}
      </div>
    </div>
  )
}

interface Arraste {
  k: LadoRespiro
  pad: number
  /** Onde a ponta está (tempo T). */
  t: number
}

export function CortesFinos({ it, i, mirar }: { it: Fala; i: number; mirar: (k: number | null) => void }) {
  const g = useEditor((s) => (s.items[i] === it ? clipeDaFala(s.items, i, s.fontes, s.fontes[0]?.fps || FPS_PADRAO) : null))
  const [arr, setArr] = useState<Arraste | null>(null)
  if (!g) return null
  const pad = (k: LadoRespiro) => (arr?.k === k ? arr.pad : it[k] || 0)
  return (
    <div className="cfinos" onMouseDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
      <Ponta k="padIniF" i={i} pad={pad('padIniF')} toques={g.toques} />
      <Clipe it={it} i={i} g={g} arr={arr} setArr={setArr} mirar={mirar} />
      <Ponta k="padFimF" i={i} pad={pad('padFimF')} toques={g.toques} />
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
