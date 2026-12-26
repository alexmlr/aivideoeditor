// Linha do tempo do roteiro em Mídias e Motion Graphics: a coluna ao lado do texto recebe só os motions (as mídias ficam
// na linha do tempo de baixo). É a linha do tempo deitada na vertical, como a das mídias: cada motion começa e termina
// na altura do tempo dele. Arrastar a caixa muda o começo; as alças mudam o começo ou o fim. As caixinhas "+" das falas
// recebem um template arrastado da aba Motion graphics; clicar numa delas marca a fala inteira para virar motion.
import { useEffect, useRef, useState } from 'react'
import { ehTpl, MO_TPL, moArrastaDur, moFmt, moPedDur, moPedInfo, type Motion } from '../core/motion'
import { ed2src, src2ed } from '../core/trechos'
import { foraDaVinheta } from '../core/vinheta'
import type { Fala } from '../core/tipos'
import { trechosAgora, useTrechos } from './agora'
import { useAbaMeio } from './ColunaMeio'
import { tempoDoY, useLinhasRoteiro, yDoTempo, type Linha } from './ColunaPool'
import { imaMotion, irParaFala, largarImaMotion, largarMira, mirarFala, useImaMotion } from './irFala'
import { abrirMenuMotion, abrirMenuPedido, BotaoMaisMotion, useMotionDoMenu, usePedidoDoMenu } from './MenuMotion'
import { moDesenha, moFundo } from './motionDesenho'
import { alternarFalaMo, moIr, mudarMotion, selecionarMotion, soltarTemplate, useMotion, verRascunho } from './motionEstado'
import { useEditor } from './store'

const PAD = 6 // folga entre a caixa e a borda da linha
const MIN_H = 40 // motion muito curto ainda aparece
const MAIS_H = 84 // caixinha "+" inteira
const MAIS_MIN = 40 // menor que isso, a caixinha "+" some
const TIPO = 'text/x-motion'

type Caixa = { m: Motion; a: number; b: number; top: number; bot: number }
type Marcada = { uid: number; a: number; b: number; top: number; bot: number }

export function ColunaMotion() {
  const { items, ranges, edDur } = useTrechos()
  const motions = useEditor((s) => s.motions)
  const peds = useEditor((s) => s.moPeds)
  const sel = useMotion((s) => s.sel)
  const pedFoco = useMotion((s) => s.pedFoco)
  const pedMenu = usePedidoDoMenu()
  // ímã de um motion arrastado (aqui ou na faixa da linha do tempo): a linha azul no começo da fala
  const imaT = useImaMotion((s) => s.t)
  const ref = useRef<HTMLDivElement>(null)
  const geo = useLinhasRoteiro(ref)
  const [alvo, setAlvo] = useState<number | null>(null)
  if (!geo || !geo.linhas.length) return <div className="colpool colmo" ref={ref} />
  const g = geo.linhas
  const ed = (t: number) => src2ed(ranges, edDur, t)

  // os motions em ordem de tempo; um curto (com a altura mínima) não passa por cima do seguinte: o seguinte desce
  const caixas: Caixa[] = []
  for (const m of [...motions].sort((p, q) => p.srcT - q.srcT)) {
    const a = ed(m.srcT)
    const b = Math.min(edDur, a + m.dur)
    const ant = caixas[caixas.length - 1]
    const top = Math.max(yDoTempo(g, a) + PAD, ant ? ant.bot + 4 : -Infinity)
    caixas.push({ m, a, b, top, bot: Math.max(top + MIN_H, yDoTempo(g, b) - PAD) })
  }
  // as falas marcadas (ainda sem motion): tracejadas, com a duração que o motion vai ter
  const marcadas: Marcada[] = []
  for (const p of peds) {
    const it = items.find((x) => x.uid === p.uid) as Fala | undefined
    const inf = it && it.type === 'row' ? moPedInfo(it, p.sel, ranges, edDur) : null
    if (!inf) continue
    const a = ed(inf.s)
    const b = Math.min(edDur, a + moPedDur(inf, p.dur))
    const top = yDoTempo(g, a) + PAD
    marcadas.push({ uid: p.uid, a, b, top, bot: Math.max(top + MIN_H, yDoTempo(g, b) - PAD) })
  }
  // caixinha "+" de cada fala, no espaço da linha que sobra fora dos motions (em cima; senão, embaixo deles)
  const ocupadas = [...caixas, ...marcadas]
  const mais: { uid: number; i: number; top: number; h: number }[] = []
  for (const f of g) {
    const sob = ocupadas.filter((c) => c.bot > f.top && c.top < f.bot).sort((p, q) => p.top - q.top)
    let ini = f.top + 10
    let fim = f.bot - 10
    if (sob.length) {
      if (sob[0].top - 8 - ini >= MAIS_MIN) fim = sob[0].top - 8
      else ini = sob[sob.length - 1].bot + 8
    }
    const h = Math.min(MAIS_H, fim - ini)
    if (h >= MAIS_MIN) mais.push({ uid: f.uid, i: f.i, top: ini, h })
  }

  // template arrastado sobre a coluna: a fala na altura do ponteiro fica marcada como destino
  const falaNoY = (e: React.DragEvent) => {
    const rot = ref.current?.closest<HTMLElement>('.rot')
    if (!rot) return null
    const y = e.clientY - rot.getBoundingClientRect().top + rot.scrollTop
    return g.find((f) => y >= f.top && y <= f.bot) ?? null
  }
  const arrasto = {
    onDragOver: (e: React.DragEvent) => {
      if (![...e.dataTransfer.types].includes(TIPO)) return
      const f = falaNoY(e)
      if (!f) return
      e.preventDefault()
      e.stopPropagation()
      e.dataTransfer.dropEffect = 'copy'
      if (alvo !== f.uid) setAlvo(f.uid)
    },
    onDragLeave: (e: React.DragEvent) => {
      if (!(e.relatedTarget as Element | null)?.closest?.('.colmo')) setAlvo(null)
    },
    onDrop: (e: React.DragEvent) => {
      const k = e.dataTransfer.getData(TIPO)
      const f = falaNoY(e)
      setAlvo(null)
      if (!ehTpl(k) || !f) return
      e.preventDefault()
      e.stopPropagation()
      soltarTemplate(f.uid, k)
    },
  }
  const fAlvo = alvo != null ? g.find((f) => f.uid === alvo) : null

  return (
    <div className="colpool colmo" ref={ref} style={{ left: geo.x, width: geo.w }} {...arrasto}>
      {imaT != null && <i className="cxmosnapline" style={{ top: yDoTempo(g, imaT) }} />}
      {fAlvo && <div className="cxmoalvo" style={{ top: fAlvo.top + PAD, height: fAlvo.bot - fAlvo.top - PAD * 2 }} />}
      {mais.map((m) => (
        <MaisMotion key={m.uid} uid={m.uid} i={m.i} top={m.top} h={m.h} />
      ))}
      {marcadas.map((c) => (
        <div
          key={'p' + c.uid}
          className={'cxfala cxmoped' + (pedFoco === c.uid ? ' on' : '') + (pedMenu === c.uid ? ' menu' : '')}
          onContextMenu={(e) => abrirMenuPedido(e, c.uid)}
          style={{ top: c.top, height: c.bot - c.top }}
          title="Marcado para virar motion: clique para escolher o template na coluna do meio, ou peça à IA"
          onClick={() => {
            // reabre o painel da fala marcada na coluna do meio
            useMotion.setState({ sel: null })
            useAbaMeio.setState({ aba: 'motion' })
            verRascunho(c.uid)
          }}
        >
          <span>marcado</span>
          <BotaoMaisMotion ped={c.uid} />
        </div>
      ))}
      {caixas.map((c) => (
        <CaixaMotion key={c.m.id} c={c} g={g} on={c.m.id === sel} />
      ))}
    </div>
  )
}

/** Caixinha vazia da fala: recebe um template; o clique marca a fala inteira e abre a aba Motion graphics. */
function MaisMotion({ uid, i, top, h }: { uid: number; i: number; top: number; h: number }) {
  return (
    <div
      className="cxfala vazia"
      style={{ top, height: h }}
      title="Clique para marcar a fala inteira, ou arraste um template até aqui"
      onClick={() => {
        irParaFala(i)
        alternarFalaMo(uid)
        useAbaMeio.setState({ aba: 'motion' })
        useMotion.setState({ sel: null })
      }}
      onMouseMove={(e) => (e.movementX || e.movementY) && mirarFala(i)}
      onMouseLeave={largarMira}
    >
      <span className="mais" aria-hidden="true">
        +
      </span>
      <span className="cxdica">Arraste um template ou clique para marcar a fala</span>
    </div>
  )
}

/** O motion na coluna: a miniatura dele, o nome e a duração. Clicar abre o editor (coluna do meio); arrastar move. */
function CaixaMotion({ c, g, on }: { c: Caixa; g: Linha[]; on: boolean }) {
  const { m } = c
  const cv = useRef<HTMLCanvasElement>(null)
  const thumb = useEditor((s) => s.fontes[0]?.thumb || null)
  const estilo = useMotion((s) => s.estilo)
  const noMenu = useMotionDoMenu() === m.id
  // a miniatura: um quadro do motion (já entrou) sobre a miniatura do vídeo
  useEffect(() => {
    const el = cv.current
    if (!el) return
    const cx = el.getContext('2d')!
    cx.setTransform(el.width / 1920, 0, 0, el.width / 1920, 0, 0)
    try {
      moFundo(cx, thumb)
      moDesenha(cx, { tpl: m.tpl, campos: m.campos, dur: m.dur, xf: m.xf, tx: m.tx }, Math.min(m.dur * 0.5, 1.4), estilo)
    } catch (e) {
      console.error(e)
    }
  }, [m.tpl, m.campos, m.dur, m.xf, m.tx, thumb, estilo])

  // arrastar: o corpo muda o começo (mantém a duração); as alças mudam o começo ou o fim
  const arrastar = (e: React.PointerEvent, lado: 'e' | 'd' | null) => {
    if (e.button !== 0) return
    e.stopPropagation()
    e.preventDefault()
    const rot = (e.currentTarget as HTMLElement).closest<HTMLElement>('.rot')
    if (!rot) return
    const y = (ev: PointerEvent | React.PointerEvent) => ev.clientY - rot.getBoundingClientRect().top + rot.scrollTop
    const y0 = y(e)
    const a0 = c.a
    let mexeu = false
    const caixa = (e.currentTarget as HTMLElement).closest<HTMLElement>('.cxmo')!
    const mv = (ev: PointerEvent) => {
      const dy = y(ev) - y0
      if (!mexeu && Math.abs(dy) < 4) return
      if (!mexeu) {
        mexeu = true
        caixa.classList.add('arrastando')
      }
      const { ranges, edDur } = trechosAgora()
      // ímã: a 8 px (na escala da fala onde o ponteiro está), o começo ou o fim gruda no começo de uma fala
      const yp = y(ev)
      const tol = Math.abs(tempoDoY(g, yp + 8) - tempoDoY(g, yp))
      if (lado) {
        const x = moArrastaDur(lado, a0, m.dur, imaMotion(tempoDoY(g, yp), tol, ev.altKey), ranges)
        mudarMotion(m.id, { srcT: x.srcT ?? m.srcT, dur: x.dur })
        moIr(lado === 'd' ? (x.srcT ?? m.srcT) + Math.max(0, x.dur - 0.05) : (x.srcT ?? m.srcT) + 0.02)
      } else {
        // o começo acompanha o ponteiro (na escala da fala onde ele está)
        const t = foraDaVinheta(ranges, Math.max(0, Math.min(edDur - 0.1, imaMotion(tempoDoY(g, yDoTempo(g, a0) + dy), tol, ev.altKey))))
        const srcT = ed2src(ranges, t)
        mudarMotion(m.id, { srcT })
        moIr(srcT + 0.02)
      }
    }
    const up = () => {
      removeEventListener('pointermove', mv)
      removeEventListener('pointerup', up)
      removeEventListener('pointercancel', up)
      caixa.classList.remove('arrastando')
      largarImaMotion()
      if (!mexeu) selecionarMotion(m.id)
    }
    addEventListener('pointermove', mv)
    addEventListener('pointerup', up)
    addEventListener('pointercancel', up)
  }

  const T = MO_TPL[m.tpl]
  return (
    <div
      className={'cxfala cheia cxmo' + (on ? ' on' : '') + (noMenu ? ' menu' : '') + (m.ia ? ' ia' : '')}
      style={{ top: c.top, height: c.bot - c.top }}
      title={T.n + ' · ' + moFmt(m.dur) + ' s · clique para editar, arraste para mudar o momento, botão direito para mais opções'}
      onPointerDown={(e) => arrastar(e, null)}
      onContextMenu={(e) => abrirMenuMotion(e, m.id)}
    >
      <canvas ref={cv} width={288} height={162} aria-hidden="true" />
      <span className="cxmorot">
        <b>{T.n}</b>
        <small>{moFmt(m.dur)} s</small>
      </span>
      <i className="cxh ini" title="Arraste para mudar o começo" onPointerDown={(e) => arrastar(e, 'e')} />
      <i className="cxh fim" title="Arraste para mudar o fim" onPointerDown={(e) => arrastar(e, 'd')} />
      <BotaoMaisMotion id={m.id} />
    </div>
  )
}
