// O som da abertura e o do encerramento na faixa da trilha sonora, em Mídias: o desenho de cada um no lugar dele e a troca com a
// trilha, com a alça que muda quanto ela dura. Clicar abre a parte Som da aba Aberturas.
import { useMemo, useState } from 'react'
import { trocaDe, type EfeitoNoVideo, type Mistura } from '../core/audio/sons'
import type { Intervalo } from '../core/tipos'
import { trechoVinheta, type LadoVinheta, type Vinheta } from '../core/vinheta'
import { AlcaTroca, CurvasTroca, emS1 } from './AlcaTroca'
import { useLugar } from './arrasteAbertura'
import { useMeusSons } from './meusSons'
import { SR_SONS } from './sonsVideo'
import { useEditor } from './store'
import { abrirIntro } from './VinhetaNaLinha'
import { barrasDe } from './vinhetaSom'
import { useSelVinheta } from './vinhetas'

const LADOS: LadoVinheta[] = ['abre', 'fecha']

export function SonsDasVinhetas({ m, ranges, edDur }: { m: Mistura; ranges: Intervalo[]; edDur: number }) {
  const vs = useEditor((s) => s.vinhetas)
  const trocas = LADOS.flatMap((lado) => {
    const v = m.trilha && vs.find((x) => x.lado === lado)
    const r = trechoVinheta(ranges, lado)
    return v && v.trilha.modo === 'cruza' && r ? [{ lado, v, r, onde: trocaDe(r, v.trilha.s) }] : []
  })
  return (
    <>
      {m.efeitos.map((e) => e.vinheta && <Som key={e.id} e={e} edDur={edDur} troca={trocas.find((t) => t.lado === e.vinheta)?.onde} />)}
      {trocas.map((t) => (
        <Troca key={t.lado} v={t.v} r={t.r} onde={t.onde} edDur={edDur} />
      ))}
    </>
  )
}

/** Barras do desenho, dos dois lados da linha do meio. */
const N = 110
/** `troca` = de quando a quando ele se cruza com a trilha: o nome fica fora dela (e some se não couber). */
function Som({ e, edDur, troca }: { e: EfeitoNoVideo; edDur: number; troca?: [number, number] }) {
  const lado = e.vinheta!
  const on = useSelVinheta((s) => s.lado === lado)
  // (um som arrastado também pode cair aqui, em cima do som dela)
  const lugar = useLugar(lado, () => abrirIntro(lado, 'som'))
  const vem = lugar.x?.o === 'som'
  const ia = useMeusSons((s) => !!s.lista.find((x) => x.id === e.som)?.pedido)
  const dur = e.ate! - e.t
  const d = useMemo(() => {
    const de = (e.de ?? 0) * SR_SONS
    const hs = barrasDe(e, N, de, de + dur * SR_SONS).map((h, k) => 46 * Math.sqrt(h) * e.curva!(e.t + ((k + 0.5) / N) * dur))
    const linha = (lado: number) => hs.map((h, k) => 'L' + (k + 0.5) + ' ' + (50 + lado * h).toFixed(1))
    return 'M0 50' + linha(-1).join('') + 'L' + N + ' 50' + linha(1).reverse().join('') + 'Z'
  }, [e, dur])
  const sem = (s: number) => 'calc(' + (Math.max(0, s) / dur) * 100 + '% + 7px)'
  return (
    <button
      type="button"
      className={'tsvin' + (on ? ' on' : '') + (ia ? ' ia' : '') + (vem ? ' alvo' : '') + (vem && lugar.em ? ' em' : '')}
      {...(vem && lugar.alvo)}
      style={{ left: (e.t / edDur) * 100 + '%', width: (dur / edDur) * 100 + '%' }}
      title={(lado === 'abre' ? 'Som da abertura' : 'Som do encerramento') + ': clique para ajustar'}
      onPointerDown={(ev) => ev.stopPropagation()}
      onClick={() => abrirIntro(lado, 'som')}
      onContextMenu={(ev) => {
        ev.preventDefault()
        abrirIntro(lado, 'som')
      }}
    >
      <svg viewBox={'0 0 ' + N + ' 100'} preserveAspectRatio="none" aria-hidden="true">
        <path d={d} />
      </svg>
      <span style={troca && (lado === 'abre' ? { right: sem(e.ate! - troca[0]) } : { left: sem(troca[1] - e.t) })}>
        <b>{e.nome}</b>
      </span>
    </button>
  )
}

/** Onde os dois sons se cruzam. */
function Troca({ v, r, onde, edDur }: { v: Vinheta; r: Intervalo; onde: [number, number]; edDur: number }) {
  const { lado, trilha } = v
  const [a, b] = onde
  const [puxando, setPuxando] = useState(false)
  const pc = (x: number) => (x / edDur) * 100 + '%'
  return (
    <span className={'tstroca ' + lado + (puxando ? ' puxando' : '')} style={{ left: pc(a), width: pc(b - a) }}>
      <CurvasTroca />
      <AlcaTroca v={v} r={r} faixa=".tsons" de={0} ate={edDur} aoPuxar={setPuxando} aoClicar={() => abrirIntro(lado, 'som')} />
      {puxando && <b>{emS1(trilha.s)}</b>}
    </span>
  )
}
