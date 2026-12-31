// Linha do tempo do roteiro em Mídias, Trilha Sonora, Efeitos e Motion: a coluna ao lado do texto recebe só os motions (as mídias ficam
// na linha do tempo de baixo). É a linha do tempo deitada na vertical, como a das mídias: cada motion começa e termina
// na altura do tempo dele. Arrastar a caixa muda o começo; as alças mudam o começo ou o fim. As caixinhas "+" das falas
// recebem um motion arrastado de um kit; clicar numa delas deixa a fala pronta para o marca-texto (marcarPalavras.ts).
import { useRef, useState } from 'react'
import { ehPeca, MO_TPL, moArrastaDur, moFmt, type Motion } from '../core/motion'
import { ed2srcIni, src2ed } from '../core/trechos'
import { foraDaVinheta } from '../core/vinheta'
import type { Fala } from '../core/tipos'
import { trechosAgora, useTrechos } from './agora'
import { useAbaMeio } from './abaMeio'
import { Traco } from './ControleVoz'
import { IC_GALERIA } from './GaleriaTemplates'
import { tempoDoY, useLinhasRoteiro, yDoTempo, type Linha } from './linhasRoteiro'
import { imaMotion, irParaFala, largarImaMotion, largarMira, mirarFala, useImaMotion } from './irFala'
import { abrirMenuMotion, abrirMenuPedido, BotaoMaisMotion, useMotionDoMenu, usePedidoDoMenu } from './MenuMotion'
import { resolverKit, useKits } from './kits'
import { MiniDoVideo } from './MiniMotion'
import { irAoBloco } from './montagemVideo'
import { abrirPedido, criarNoEspaco, esperarMarcacao, moIrEm, mudarMotion, rascunho, selecionarMotion, soltarTemplate, useMotion, type Rascunho } from './motionEstado'
import { useEditor } from './store'

const PAD = 6 // folga entre a caixa e a borda da linha
const MIN_H = 34 // motion muito curto ainda aparece
const MAIS_H = 54 // caixinha "+" inteira
const MAIS_MIN = 30 // menor que isso, a caixinha "+" some
const TIPO = 'text/x-motion'

type Caixa = { m: Motion; a: number; b: number; top: number; bot: number }
type Marcada = { r: Rascunho; top: number; bot: number }

export function ColunaMotion() {
  const { items, ranges, edDur } = useTrechos()
  const motions = useEditor((s) => s.motions)
  const peds = useEditor((s) => s.moPeds)
  const sel = useMotion((s) => s.sel)
  const pedFoco = useMotion((s) => s.pedFoco ?? s.marcando)
  const pedMenu = usePedidoDoMenu()
  useKits() // (o rascunho das falas marcadas é do template em uso)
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
  for (const { m, a } of motions.map((m) => ({ m, a: ed(m.srcT) })).sort((p, q) => p.a - q.a || p.m.srcT - q.m.srcT)) {
    const b = Math.min(edDur, a + m.dur)
    const ant = caixas[caixas.length - 1]
    const top = Math.max(yDoTempo(g, a) + PAD, ant ? ant.bot + 4 : -Infinity)
    caixas.push({ m, a, b, top, bot: Math.max(top + MIN_H, yDoTempo(g, b) - PAD) })
  }
  // as falas marcadas (ainda sem motion): o rascunho dele, tracejado, com a duração que ele vai ter
  const marcadas: Marcada[] = []
  for (const p of peds) {
    const it = items.find((x) => x.uid === p.uid) as Fala | undefined
    const r = it && it.type === 'row' ? rascunho(it, p) : null
    if (!r) continue
    const a = ed(r.srcT)
    const top = yDoTempo(g, a) + PAD
    marcadas.push({ r, top, bot: Math.max(top + MIN_H, yDoTempo(g, Math.min(edDur, a + r.dur)) - PAD) })
  }
  // caixinha "+" de cada fala, no espaço da linha que sobra fora dos motions (em cima; senão, embaixo deles)
  const ocupadas = [...caixas, ...marcadas]
  const mais: { uid: number; i: number; vao?: number; top: number; h: number }[] = []
  for (const f of g) {
    const sob = ocupadas.filter((c) => c.bot > f.top && c.top < f.bot).sort((p, q) => p.top - q.top)
    let ini = f.top + PAD
    let fim = f.bot - PAD
    if (sob.length) {
      if (sob[0].top - 8 - ini >= MAIS_MIN) fim = sob[0].top - 8
      else ini = sob[sob.length - 1].bot + 8
    }
    const h = Math.min(MAIS_H, fim - ini)
    if (h >= MAIS_MIN) mais.push({ uid: f.uid, i: f.i, vao: f.vao, top: ini, h })
  }

  // motion de um kit arrastado sobre a coluna: a fala na altura do ponteiro fica marcada como destino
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
      if (!ehPeca(k) || !f) return
      e.preventDefault()
      e.stopPropagation()
      if (f.vao != null) criarNoEspaco(f.vao, k)
      else soltarTemplate(f.uid, k)
    },
  }
  const fAlvo = alvo != null ? g.find((f) => f.uid === alvo) : null

  return (
    <div className="colpool colmo" ref={ref} style={{ left: geo.x, width: geo.w }} {...arrasto}>
      {imaT != null && <i className="cxmosnapline" style={{ top: yDoTempo(g, imaT) }} />}
      {fAlvo && <div className="cxmoalvo" style={{ top: fAlvo.top + PAD, height: fAlvo.bot - fAlvo.top - PAD * 2 }} />}
      {mais.map((m) => (m.vao != null ? <MaisNoEspaco key={m.uid} uid={m.vao} top={m.top} h={m.h} /> : <MaisMotion key={m.uid} uid={m.uid} i={m.i} top={m.top} h={m.h} />))}
      {marcadas.map((c) => (
        <CaixaRascunho key={'p' + c.r.uid} c={c} larg={geo.w} on={pedFoco === c.r.uid} menu={pedMenu === c.r.uid} />
      ))}
      {caixas.map((c) => (
        <CaixaMotion key={c.m.id} c={c} g={g} larg={geo.w} on={c.m.id === sel} />
      ))}
    </div>
  )
}

export const IC_MARCA = 'M9.5 15.5l-3.2-3.2 9.4-9a1.6 1.6 0 0 1 2.2 0l1.2 1.2a1.6 1.6 0 0 1 0 2.2zM6.3 12.3L5 15.6l1.4 1.4 3.1-1.5M5.7 16.3L4 18h3.4M11 20.5h9'
/** Caixinha vazia da fala: recebe um motion de um kit. O clique deixa a fala esperando a pessoa passar o marca-texto nas palavras. */
function MaisMotion({ uid, i, top, h }: { uid: number; i: number; top: number; h: number }) {
  const espera = useMotion((s) => s.marcando === uid)
  if (espera)
    return (
      <button type="button" className="cxfala cxespera" style={{ top, height: h }} title="Arraste nas palavras do roteiro para marcar. Clique aqui para desistir" onClick={() => esperarMarcacao(null)}>
        <Traco d={IC_MARCA} />
        Arraste
      </button>
    )
  const marcar = () => {
    irParaFala(i)
    esperarMarcacao(uid)
    useAbaMeio.setState({ aba: 'motion' })
  }
  return (
    <div
      className="cxfala vazia"
      role="button"
      tabIndex={0}
      aria-label="Marcar o texto que vira motion"
      style={{ top, height: h }}
      title="Clique e marque no texto o que vira motion, ou arraste um motion até aqui"
      onClick={marcar}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return
        e.preventDefault()
        marcar()
      }}
      onMouseMove={(e) => (e.movementX || e.movementY) && mirarFala(i)}
      onMouseLeave={largarMira}
    >
      <span className="mais" aria-hidden="true">
        +
      </span>
      <span className="cxdica">
        <Traco d={IC_MARCA} />
      </span>
    </div>
  )
}

/** A caixinha de um espaço em branco: não há fala para marcar, então o clique leva aos templates, com a agulha já no espaço. */
function MaisNoEspaco({ uid, top, h }: { uid: number; top: number; h: number }) {
  return (
    <button
      type="button"
      className="cxfala vazia"
      aria-label="Pôr um motion no espaço em branco"
      style={{ top, height: h }}
      title="Escolha um template para este espaço, ou arraste um motion até aqui"
      onClick={() => {
        irAoBloco(uid, true)
        useAbaMeio.setState({ aba: 'motion' })
      }}
    >
      <span className="mais" aria-hidden="true">
        +
      </span>
    </button>
  )
}

/** O trecho marcado: até a pessoa escolher o template, só o lugar dele; depois, já com a cara do motion que ele vai virar. Clicar abre os ajustes. */
function CaixaRascunho({ c, larg, on, menu }: { c: Marcada; larg: number; on: boolean; menu: boolean }) {
  const { r } = c
  useKits() // (um ajuste no kit muda a miniatura)
  return (
    <div
      className={'cxfala cxmoped' + (r.espera ? ' falta' : '') + (on ? ' on' : '') + (menu ? ' menu' : '')}
      onContextMenu={(e) => abrirMenuPedido(e, r.uid)}
      style={{ top: c.top, height: c.bot - c.top }}
      title={r.espera ? 'Texto marcado: clique para escolher o template' : MO_TPL[r.tpl].n + ' · ' + moFmt(r.dur) + ' s · ainda não criado: clique para escolher o tipo e criar'}
      onClick={() => abrirPedido(r.uid)}
    >
      {r.espera ? (
        <span className="cxqual">
          <Traco d={IC_GALERIA} />
          Escolha o template
        </span>
      ) : (
        <>
          <MiniDoVideo m={r} kit={resolverKit(r.kit)} w={288} h={altoDaMini(c.bot - c.top, larg)} />
          <span className="cxmorot">
            <b>{MO_TPL[r.tpl].n}</b>
            <small>{moFmt(r.dur)} s</small>
          </span>
        </>
      )}
      <BotaoMaisMotion ped={r.uid} />
    </div>
  )
}
/** A miniatura tem a proporção da caixa (em passos de 16 px, para não redesenhar a cada pixel do arrasto). */
const altoDaMini = (alto: number, larg: number) => Math.round(Math.max(0.3, Math.min(2.2, alto / Math.max(40, larg))) * 18) * 16

/** O motion na coluna: a miniatura dele, o nome e a duração. Clicar abre o editor (coluna do meio); arrastar move. */
function CaixaMotion({ c, g, larg, on }: { c: Caixa; g: Linha[]; larg: number; on: boolean }) {
  const { m } = c
  const noMenu = useMotionDoMenu() === m.id
  useKits() // (um ajuste no kit muda a miniatura)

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
        moIrEm(lado === 'd' ? x.s + Math.max(0, x.dur - 0.05) : x.s + 0.02)
      } else {
        // o começo acompanha o ponteiro (na escala da fala onde ele está)
        const t = foraDaVinheta(ranges, Math.max(0, Math.min(edDur - 0.1, imaMotion(tempoDoY(g, yDoTempo(g, a0) + dy), tol, ev.altKey))))
        mudarMotion(m.id, { srcT: ed2srcIni(ranges, t) })
        moIrEm(t + 0.02)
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
      <MiniDoVideo m={m} kit={resolverKit(m.kit)} w={288} h={altoDaMini(c.bot - c.top, larg)} />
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
