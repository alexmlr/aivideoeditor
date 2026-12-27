// Faixa dos motions na linha do tempo (pintaMotionLane do protótipo): um bloco por motion; clicar abre o editor dele e
// leva a agulha até ele. O selecionado ganha alças nas pontas: a direita muda a duração, a esquerda muda o começo e
// mantém o fim. As falas marcadas (ainda sem motion) aparecem tracejadas, com a duração que o motion vai ter. Um tipo do kit
// arrastado até aqui vai para a fala que está embaixo do ponteiro, como no roteiro.
import { useRef, useState } from 'react'
import { ehTpl, MO_TPL, moArrastaDur, moFmt, type Motion } from '../core/motion'
import { src2ed } from '../core/trechos'
import type { Fala, Intervalo, ItemRoteiro } from '../core/tipos'
import { useAbaMeio } from './ColunaMeio'
import { imaMotion, largarImaMotion, useImaMotion } from './irFala'
import { abrirMenuMotion, abrirMenuPedido, useMotionDoMenu, usePedidoDoMenu } from './MenuMotion'
import { moIr, mudarMotion, rascunho, selecionarMotion, soltarTemplate, useMotion, verRascunho } from './motionEstado'
import { useEditor } from './store'

/** Rola o roteiro até a fala (a que contém o motion). */
function mostrarFala(items: ItemRoteiro[], srcT: number) {
  const i = items.findIndex((x) => x.type === 'row' && x.start != null && srcT >= x.start - 0.01 && srcT <= x.end + 0.01)
  if (i >= 0) document.querySelector('.rot [data-i="' + i + '"]')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
}

export function FaixaMotions({ items, ranges, edDur }: { items: ItemRoteiro[]; ranges: Intervalo[]; edDur: number }) {
  const motions = useEditor((s) => s.motions)
  const peds = useEditor((s) => s.moPeds)
  const sel = useMotion((s) => s.sel)
  const imaT = useImaMotion((s) => s.t)
  const noMenu = useMotionDoMenu()
  const pedMenu = usePedidoDoMenu()
  const pedFoco = useMotion((s) => s.pedFoco)
  const levando = useMotion((s) => s.levando)
  const [alvo, setAlvo] = useState<number | null>(null)
  const lnRef = useRef<HTMLDivElement>(null)
  const ed = (t: number) => src2ed(ranges, edDur, t)
  const pc = (s: number, d: number) => ({ left: (s / edDur) * 100 + '%', width: (Math.max(0, Math.min(d, edDur - s)) / edDur) * 100 + '%' })

  const alca = (e: React.PointerEvent, m: Motion, lado: 'e' | 'd') => {
    e.stopPropagation()
    e.preventDefault()
    const r = lnRef.current!.getBoundingClientRect()
    const edT = (x: number) => Math.max(0, Math.min(edDur, ((x - r.left) / r.width) * edDur))
    const s0 = ed(m.srcT)
    const dur0 = m.dur
    const b = (e.currentTarget as HTMLElement).parentElement!
    b.classList.add('arrastando')
    // ímã: a ponta arrastada gruda no começo de uma fala, a 8 px
    const tol = (8 / Math.max(1, r.width)) * edDur
    const mv = (ev: PointerEvent) => {
      const x = moArrastaDur(lado, s0, dur0, imaMotion(edT(ev.clientX), tol, ev.altKey), ranges)
      const srcT = x.srcT ?? m.srcT
      mudarMotion(m.id, { srcT, dur: x.dur })
      moIr(lado === 'd' ? srcT + Math.max(0, x.dur - 0.05) : srcT + 0.02)
    }
    const up = () => {
      removeEventListener('pointermove', mv)
      removeEventListener('pointerup', up)
      removeEventListener('pointercancel', up)
      b.classList.remove('arrastando')
      largarImaMotion()
    }
    addEventListener('pointermove', mv)
    addEventListener('pointerup', up)
    addEventListener('pointercancel', up)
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
        const f = ehTpl(k) ? falaNoX(e.clientX) : null
        setAlvo(null)
        if (!ehTpl(k) || !f) return
        e.preventDefault()
        e.stopPropagation()
        soltarTemplate(f.uid!, k)
        mostrarFala(items, f.start as number)
      }}
    >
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
            title={nome + ' · ' + moFmt(s) + ' s' + (on ? ' · ' + moFmt(m.dur) + ' s' : '')}
            onPointerDown={(e) => {
              e.stopPropagation()
              e.preventDefault()
              // botão direito: só o menu (não seleciona nem mexe na agulha)
              if (e.button !== 0) return
              selecionarMotion(m.id)
              mostrarFala(items, m.srcT)
            }}
            onContextMenu={(e) => abrirMenuMotion(e, m.id)}
          >
            <span>{on ? nome + ' · ' + moFmt(m.dur) + ' s' : nome}</span>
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
        const nome = MO_TPL[r.tpl].n
        return (
          <div
            key={'p' + p.uid}
            className={'mo ped' + (pedFoco === p.uid ? ' on' : '') + (pedMenu === p.uid ? ' menu' : '')}
            style={pc(ed(r.srcT), r.dur)}
            title={nome + ' · ' + moFmt(r.dur) + ' s · ainda não criado: clique para escolher o tipo e criar'}
            onPointerDown={(e) => {
              e.stopPropagation()
              e.preventDefault()
              if (e.button !== 0) return
              useMotion.setState({ sel: null })
              useAbaMeio.setState({ aba: 'motion' })
              verRascunho(p.uid)
              mostrarFala(items, r.srcT)
            }}
            onContextMenu={(e) => abrirMenuPedido(e, p.uid)}
          >
            <span>{nome}</span>
          </div>
        )
      })}
    </div>
  )
}
