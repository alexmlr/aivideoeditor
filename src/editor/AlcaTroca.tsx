// A alça da troca entre o som da abertura (ou do encerramento) e a trilha: puxar muda quanto ela dura, e ao soltar ela toca. Está na
// faixa da trilha da linha do tempo e no desenho da parte Som da aba Abertura.
import type { Intervalo } from '../core/tipos'
import { trocaDe } from '../core/audio/sons'
import type { Vinheta } from '../core/vinheta'
import { mudarTroca, ouvirTroca, TROCA_MAX } from './vinhetas'

export const emS1 = (s: number) => s.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' s'

// a curva de um som que sai e a de um que entra, de 0 a 100
const PASSOS = Array.from({ length: 17 }, (_, i) => i / 16)
const SAINDO = 'M' + PASSOS.map((p) => p * 100 + ' ' + (100 - 96 * Math.cos((p * Math.PI) / 2)).toFixed(1)).join('L')
const ENTRANDO = 'M' + PASSOS.map((p) => p * 100 + ' ' + (100 - 96 * Math.sin((p * Math.PI) / 2)).toFixed(1)).join('L')
/** Os dois sons se cruzando. */
export const CurvasTroca = () => (
  <svg className="tsx" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <path d={SAINDO} vectorEffect="non-scaling-stroke" />
    <path d={ENTRANDO} vectorEffect="non-scaling-stroke" />
  </svg>
)

/** `faixa` = o desenho em que ela corre, que mostra o vídeo editado de `de` até `ate` (s). */
export function AlcaTroca({ v, r, faixa, de, ate, aoPuxar, aoClicar }: { v: Vinheta; r: Intervalo; faixa: string; de: number; ate: number; aoPuxar: (sim: boolean) => void; aoClicar?: () => void }) {
  const { lado, trilha } = v
  const abre = lado === 'abre'
  const muda = (s: number) => {
    const n = Math.round(Math.max(0, Math.min(TROCA_MAX, r.e - r.s, s)) * 10) / 10
    if (n !== trilha.s) mudarTroca(lado, { s: n })
  }
  const puxar = (e: React.PointerEvent<HTMLElement>) => {
    e.stopPropagation()
    if (e.button !== 0) return
    e.preventDefault()
    const el = e.currentTarget
    const { left, width } = el.closest(faixa)!.getBoundingClientRect()
    // (a ponta que encosta na fala não anda)
    const [a, b] = trocaDe(r, trilha.s)
    const x0 = e.clientX
    let mexeu = false
    el.setPointerCapture(e.pointerId)
    const mover = (ev: PointerEvent) => {
      if (!mexeu && Math.abs(ev.clientX - x0) < 3) return
      if (!mexeu) aoPuxar(true)
      mexeu = true
      const t = de + ((ev.clientX - left) / width) * (ate - de)
      muda(abre ? b - t : t - a)
    }
    const largar = () => {
      el.removeEventListener('pointermove', mover)
      el.removeEventListener('pointerup', largar)
      el.removeEventListener('pointercancel', largar)
      if (!mexeu) return aoClicar?.()
      aoPuxar(false)
      ouvirTroca(lado)
    }
    el.addEventListener('pointermove', mover)
    el.addEventListener('pointerup', largar)
    el.addEventListener('pointercancel', largar)
  }
  return (
    <i
      role="slider"
      tabIndex={0}
      aria-label="Quanto dura a troca com a trilha"
      aria-valuemin={0}
      aria-valuemax={TROCA_MAX}
      aria-valuenow={trilha.s}
      aria-valuetext={emS1(trilha.s)}
      title={'Troca com a trilha: ' + emS1(trilha.s) + '. Puxe para mudar'}
      onPointerDown={puxar}
      onKeyDown={(e) => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
        if (!d) return
        e.preventDefault()
        e.stopPropagation()
        muda(trilha.s + (abre ? -d : d) * 0.1)
      }}
    />
  )
}
