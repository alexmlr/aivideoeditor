// A faixa dos motions na linha do tempo, em rosa: um bloco por motion, com o desenho dele. Clicar abre os ajustes dele e leva a agulha até lá;
// arrastar muda o momento; no escolhido, as alças mudam a duração (a da direita) ou o começo, sem mexer no fim (a da esquerda). As falas marcadas
// (ainda sem motion) aparecem tracejadas, com a duração que o motion vai ter. Um tipo do template arrastado até aqui vai para a fala que está
// embaixo do ponteiro, como no roteiro.
import { useRef, useState } from 'react'
import { ehPeca, MO_TPL, moArrastaDur, moFmt, type Motion } from '../core/motion'
import { donoDoVao, ed2srcIni, ehVao, src2ed } from '../core/trechos'
import type { Fala, Intervalo, ItemRoteiro } from '../core/tipos'
import { foraDaVinheta } from '../core/vinheta'
import { useAbaMeio } from './abaMeio'
import { Traco } from './ControleVoz'
import { imaMotion, largarImaMotion, useImaMotion } from './irFala'
import { resolverKit, useKits } from './kits'
import { abrirMenuMotion, abrirMenuPedido, BotaoMaisMotion, useMotionDoMenu, usePedidoDoMenu } from './MenuMotion'
import { MiniDoVideo } from './MiniMotion'
import { abrirPedido, moIrEm, mudarMotion, rascunho, selecionarMotion, soltarTemplate, useMotion } from './motionEstado'
import { useEditor } from './store'

/** Rola o roteiro até a fala (a que contém o motion; num espaço em branco, a que vem depois dele). */
function mostrarFala(items: ItemRoteiro[], srcT: number) {
  const i = ehVao(srcT) ? items.findIndex((x) => x.uid === donoDoVao(srcT)) : items.findIndex((x) => x.type === 'row' && x.start != null && srcT >= x.start - 0.01 && srcT <= x.end + 0.01)
  if (i >= 0) document.querySelector('.rot [data-i="' + i + '"]')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
}

/** figura: há altura para o desenho de cada motion (senão, só o nome). */
export function FaixaMotions({ items, ranges, edDur, figura }: { items: ItemRoteiro[]; ranges: Intervalo[]; edDur: number; figura: boolean }) {
  const motions = useEditor((s) => s.motions)
  const peds = useEditor((s) => s.moPeds)
  const sel = useMotion((s) => s.sel)
  const imaT = useImaMotion((s) => s.t)
  const noMenu = useMotionDoMenu()
  const pedMenu = usePedidoDoMenu()
  const pedFoco = useMotion((s) => s.pedFoco)
  const levando = useMotion((s) => s.levando)
  useKits() // (um ajuste no template muda o desenho)
  const [alvo, setAlvo] = useState<number | null>(null)
  const lnRef = useRef<HTMLDivElement>(null)
  const ed = (t: number) => src2ed(ranges, edDur, t)
  const pc = (s: number, d: number) => ({ left: (s / edDur) * 100 + '%', width: (Math.max(0, Math.min(d, edDur - s)) / edDur) * 100 + '%' })

  /** Segue o ponteiro: `mover` recebe o tempo embaixo dele e o alcance do ímã (nenhum com Alt). Sem andar, foi um clique. */
  const seguir = (e: React.PointerEvent, mover: (x: number, ima: (x: number) => number) => void, aoClicar?: () => void) => {
    e.stopPropagation()
    e.preventDefault()
    if (e.button !== 0) return
    const bloco = (e.currentTarget as HTMLElement).closest('.mo')!
    const r = lnRef.current!.getBoundingClientRect()
    const x0 = e.clientX
    // a ponta arrastada gruda no começo de uma fala, a 8 px
    const tol = (8 / Math.max(1, r.width)) * edDur
    let andou = false
    const mv = (ev: PointerEvent) => {
      if (!andou && Math.abs(ev.clientX - x0) < 4) return
      andou = true
      bloco.classList.add('arrastando')
      mover(((ev.clientX - r.left) / r.width) * edDur, (x) => imaMotion(x, tol, ev.altKey))
    }
    const up = () => {
      removeEventListener('pointermove', mv)
      removeEventListener('pointerup', up)
      removeEventListener('pointercancel', up)
      bloco.classList.remove('arrastando')
      largarImaMotion()
      if (!andou) aoClicar?.()
    }
    addEventListener('pointermove', mv)
    addEventListener('pointerup', up)
    addEventListener('pointercancel', up)
  }
  const alca = (e: React.PointerEvent, m: Motion, lado: 'e' | 'd') => {
    const s0 = ed(m.srcT)
    seguir(e, (t, ima) => {
      const x = moArrastaDur(lado, s0, m.dur, ima(Math.max(0, Math.min(edDur, t))), ranges)
      mudarMotion(m.id, { srcT: x.srcT ?? m.srcT, dur: x.dur })
      moIrEm(lado === 'd' ? x.s + Math.max(0, x.dur - 0.05) : x.s + 0.02)
    })
  }
  const pegar = (e: React.PointerEvent, m: Motion) => {
    const r = lnRef.current!.getBoundingClientRect()
    const d = ed(m.srcT) - ((e.clientX - r.left) / r.width) * edDur
    seguir(
      e,
      (t, ima) => {
        const x = foraDaVinheta(ranges, Math.max(0, Math.min(edDur - 0.1, ima(t + d))))
        mudarMotion(m.id, { srcT: ed2srcIni(ranges, x) })
        moIrEm(x + 0.02)
      },
      () => {
        selecionarMotion(m.id)
        mostrarFala(items, m.srcT)
      },
    )
  }

  /** A fala embaixo do ponteiro (no vão da abertura ou do encerramento, a mais perto). */
  const falaNoX = (x: number): Fala | null => {
    const r = lnRef.current!.getBoundingClientRect()
    const t = ((x - r.left) / Math.max(1, r.width)) * edDur
    let perto: Fala | null = null
    let dist = Infinity
    for (const it of items) {
      if (it.type !== 'row' || it.start == null || !it.words?.some((w) => !w.cut)) continue
      const d = Math.max(ed(it.start) - t, t - ed(it.end), 0)
      if (d < dist) [perto, dist] = [it, d]
    }
    return perto
  }
  const fAlvo = levando && alvo != null ? (items.find((x) => x.uid === alvo) as Fala | undefined) : undefined

  return (
    <div
      className={'molane' + (levando ? ' espera' : '')}
      ref={lnRef}
      aria-label="Motions na linha do tempo"
      onDragOver={(e) => {
        const f = e.dataTransfer.types.includes('text/x-motion') ? falaNoX(e.clientX) : null
        if (!f) return
        e.preventDefault()
        e.stopPropagation()
        e.dataTransfer.dropEffect = 'copy'
        if (alvo !== f.uid) setAlvo(f.uid!)
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setAlvo(null)}
      onDrop={(e) => {
        const k = e.dataTransfer.getData('text/x-motion')
        const f = ehPeca(k) ? falaNoX(e.clientX) : null
        setAlvo(null)
        if (!ehPeca(k) || !f) return
        e.preventDefault()
        e.stopPropagation()
        soltarTemplate(f.uid!, k)
        mostrarFala(items, f.start as number)
      }}
    >
      {!motions.length && !peds.length && !levando && (
        <span className="tsvaga" style={{ left: 0, right: 0 }}>
          <button type="button" className="tssem" title="Escolher um template de Motion Graphics" onPointerDown={(e) => e.stopPropagation()} onClick={() => useAbaMeio.setState({ aba: 'motion', sub: 'kits' })}>
            <Traco d="M12 6v12M6 12h12" />
            Adicionar motion
          </button>
        </span>
      )}
      {fAlvo && levando && (
        <div className="mosolta" style={pc(ed(fAlvo.start as number), ed(fAlvo.end) - ed(fAlvo.start as number))}>
          <span>{MO_TPL[levando].n}</span>
        </div>
      )}
      {imaT != null && edDur > 0 && <i className="mosnapline" style={{ left: (imaT / edDur) * 100 + '%' }} />}
      {motions.map((m) => {
        const s = ed(m.srcT)
        const on = m.id === sel
        const nome = MO_TPL[m.tpl].n
        return (
          <div
            key={m.id}
            className={'mo' + (on ? ' on alcas' : '') + (noMenu === m.id ? ' menu' : '')}
            data-id={m.id}
            style={pc(s, m.dur)}
            title={nome + ' · ' + moFmt(m.dur) + ' s · clique para ajustar; arraste para mudar o momento' + (on ? '; puxe as pontas para mudar a duração' : '')}
            onPointerDown={(e) => pegar(e, m)}
            onContextMenu={(e) => abrirMenuMotion(e, m.id)}
          >
            {figura && (
              <span className="mofig">
                <MiniDoVideo m={m} kit={resolverKit(m.kit)} w={240} h={150} />
              </span>
            )}
            <span className="monome">
              <b>{nome}</b>
              {on && <small>{moFmt(m.dur)} s</small>}
            </span>
            {figura && <BotaoMaisMotion id={m.id} />}
            {on &&
              (['e', 'd'] as const).map((lado) => (
                <i key={lado} className={'mh ' + lado} title={lado === 'd' ? 'Arraste para mudar a duração' : 'Arraste para mudar o começo'} onPointerDown={(e) => alca(e, m, lado)} />
              ))}
          </div>
        )
      })}
      {peds.map((p) => {
        const it = items.find((x) => x.uid === p.uid) as Fala | undefined
        const r = it && it.type === 'row' ? rascunho(it, p) : null
        if (!r) return null
        const nome = r.espera ? 'Escolha o template' : MO_TPL[r.tpl].n
        return (
          <div
            key={'p' + p.uid}
            className={'mo ped' + (r.espera ? ' falta' : '') + (pedFoco === p.uid ? ' on' : '') + (pedMenu === p.uid ? ' menu' : '')}
            style={pc(ed(r.srcT), r.dur)}
            title={r.espera ? 'Texto marcado: clique para escolher o template' : nome + ' · ' + moFmt(r.dur) + ' s · ainda não criado: clique para escolher o tipo e criar'}
            onPointerDown={(e) => {
              e.stopPropagation()
              e.preventDefault()
              if (e.button !== 0) return
              abrirPedido(p.uid)
              mostrarFala(items, r.srcT)
            }}
            onContextMenu={(e) => abrirMenuPedido(e, p.uid)}
          >
            {figura && !r.espera && (
              <span className="mofig">
                <MiniDoVideo m={r} kit={resolverKit(r.kit)} w={240} h={150} />
              </span>
            )}
            <span className="monome">
              <b>{nome}</b>
            </span>
            {figura && <BotaoMaisMotion ped={p.uid} />}
          </div>
        )
      })}
    </div>
  )
}
