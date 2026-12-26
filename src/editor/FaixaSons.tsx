// A faixa roxa embaixo da onda, na linha do tempo do Tratamento de áudio: a trilha de ponta a ponta, com o desenho do volume
// dela (sobe nas pausas da fala), e cada efeito no lugar dele. Clicar abre o cartão do som; arrastar muda o efeito de lugar.
import { useMemo, useRef, useState } from 'react'
import type { EfeitoNoVideo, SomExtra } from '../core/audio/sons'
import { ed2src } from '../core/trechos'
import type { Intervalo } from '../core/tipos'
import { iniciosFalas, marcarImaAgulha } from './irFala'
import { usePainelVoz } from './painelVoz'
import { previaAtual } from './previa'
import { pontoPerto } from './snap'
import { moverEfeito, useSonsIA } from './sonsIA'
import { nivelDaTrilha, SR_SONS, useMistura } from './sonsVideo'

/** O desenho do volume da trilha, em dB a partir da voz: embaixo e em cima da faixa. */
const DE = -36
const ATE = 2
function silhueta(nivel: (t: number) => number, dur: number): { n: number; d: string } {
  const n = Math.round(Math.max(160, Math.min(600, dur * 4)))
  const y = (k: number) => 100 - 94 * Math.max(0, Math.min(1, (nivel((Math.min(k, n - 0.01) / n) * dur) - DE) / (ATE - DE)))
  return { n, d: 'M0 100' + Array.from({ length: n + 1 }, (_, k) => 'L' + k + ' ' + y(k).toFixed(1)).join('') + 'L' + n + ' 100Z' }
}
/** Abre o cartão do som em "Trilha e efeitos". */
function abrir(aba: SomExtra['tipo'], sel: string) {
  usePainelVoz.setState({ ia: true, opcao: 'trilha' })
  useSonsIA.setState({ aba, sel, outro: false })
}
const fmt = (s: number) => Math.floor(s / 60) + ':' + (s % 60).toFixed(1).padStart(4, '0').replace('.', ',')

export function FaixaSons({ ranges, edDur }: { ranges: Intervalo[]; edDur: number }) {
  const m = useMistura()
  const sel = useSonsIA((s) => s.sel)
  /** O efeito sendo arrastado: onde está agora e se grudou no começo de uma fala. */
  const [arr, setArr] = useState<{ id: string; x: number; ima: boolean } | null>(null)
  const arrastou = useRef(false)
  const onda = useMemo(() => (m?.trilha ? silhueta(nivelDaTrilha(m), m.dur) : null), [m])
  if (!m) return null
  const irPara = (x: number) => previaAtual.p?.irPara(ed2src(ranges, Math.max(0, Math.min(edDur - 0.01, x))), true)

  const pegar = (e: React.PointerEvent<HTMLButtonElement>, s: EfeitoNoVideo) => {
    e.stopPropagation()
    arrastou.current = false
    if (e.button !== 0) return
    const el = e.currentTarget
    const larg = el.parentElement!.getBoundingClientRect().width
    const x0 = e.clientX
    let x = s.t
    el.setPointerCapture(e.pointerId)
    const mover = (ev: PointerEvent) => {
      if (!arrastou.current) {
        if (Math.abs(ev.clientX - x0) < 4) return
        arrastou.current = true
        previaAtual.p?.pause()
        abrir('efeito', s.id)
      }
      const solto = Math.max(0, Math.min(edDur - 0.05, s.t + ((ev.clientX - x0) / larg) * edDur))
      // gruda no começo das falas, como a agulha (com Alt, corre solto)
      const ima = ev.altKey ? null : pontoPerto(solto, iniciosFalas(), (6 / larg) * edDur)
      marcarImaAgulha(ima)
      x = ima ?? solto
      setArr({ id: s.id, x, ima: ima != null })
      irPara(x)
    }
    const largar = (ev: PointerEvent) => {
      el.removeEventListener('pointermove', mover)
      el.removeEventListener('pointerup', largar)
      el.removeEventListener('pointercancel', largar)
      marcarImaAgulha(null)
      if (arrastou.current && ev.type === 'pointerup') moverEfeito(s.id, x)
      setArr(null)
    }
    el.addEventListener('pointermove', mover)
    el.addEventListener('pointerup', largar)
    el.addEventListener('pointercancel', largar)
  }

  return (
    <div className="tsons">
      {onda && (
        <button
          type="button"
          className={'tstrilha' + (sel === 'trilha' ? ' on' : '')}
          title="Trilha do vídeo: clique para ajustar"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            abrir('trilha', 'trilha')
            const r = e.currentTarget.getBoundingClientRect()
            if (e.detail) irPara(((e.clientX - r.left) / r.width) * edDur)
          }}
        >
          <svg viewBox={'0 0 ' + onda.n + ' 100'} preserveAspectRatio="none" aria-hidden="true">
            <path d={onda.d} />
          </svg>
          <span>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M9 18V6l10-2v11.5M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 15.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z" />
            </svg>
            {m.trilha!.nome}
          </span>
        </button>
      )}
      {m.efeitos.map((s) => {
        const pego = arr?.id === s.id ? arr : null
        const x = pego?.x ?? s.t
        return (
          <button
            key={s.id}
            type="button"
            className={'tsefeito' + (sel === s.id ? ' on' : '') + (pego ? ' arr' : '') + (pego?.ima ? ' ima' : '')}
            style={{ left: (x / edDur) * 100 + '%', width: (Math.min(s.l.length / SR_SONS, edDur - x) / edDur) * 100 + '%' }}
            title={s.nome + ' em ' + fmt(x) + ': arraste para mudar o lugar (Delete tira)'}
            onPointerDown={(e) => pegar(e, s)}
            onClick={() => {
              if (arrastou.current) return
              abrir('efeito', s.id)
              irPara(s.t)
            }}
            onKeyDown={(e) => {
              const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
              if (!d) return
              e.preventDefault()
              e.stopPropagation()
              abrir('efeito', s.id)
              moverEfeito(s.id, s.t + d * (e.shiftKey ? 1 : 0.1))
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 10v4M12 5v14M19 9v6" />
            </svg>
            <b>{s.nome}</b>
          </button>
        )
      })}
    </div>
  )
}
