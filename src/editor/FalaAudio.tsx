// Volume de cada fala no Tratamento da Voz: a onda dela, o volume (−12 a +12 dB), o mudo e o aviso de fala destoando.
// Fica fechado: o botão com a onda, no canto do bloco, abre a edição só daquela fala (dá para abrir várias).
import { destoa, MUDO, VOL_MAX } from '../core/audio/agenda'
import { fimFala, inicioFala } from '../core/cortes'
import { fonteDe } from '../core/partes'
import { src2ed } from '../core/trechos'
import type { Fala } from '../core/tipos'
import { useTrechos } from './agora'
import { OndaVoz } from './OndaVoz'
import { useEditor } from './store'
import { ligarCadeia } from './tratamento'
import { useVoz } from './vozEstado'
import { create } from 'zustand'

/** Falas com a edição de volume aberta (pelo uid). */
export const useAudioAbertos = create<{ abertos: Set<number> }>(() => ({ abertos: new Set() }))

export function alternarAudioFala(uid: number) {
  const n = new Set(useAudioAbertos.getState().abertos)
  if (!n.delete(uid)) n.add(uid)
  useAudioAbertos.setState({ abertos: n })
}

/** A onda do ícone da etapa: no botão que abre o volume de uma fala. */
export function IconeOnda() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M2.5 6.5v3M5.25 4v8M8 2v12M10.75 5v6M13.5 6.5v3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

/** Com a edição fechada: só um aviso quando há algo a ver (volume mudado, sem som ou fala destoando); clicar abre. */
export function ResumoAudio({ it }: { it: Fala }) {
  const { fontes } = useTrechos()
  const an = useVoz((s) => s.analise)
  const iguala = useEditor((s) => (s.audio.ligado ? s.audio.falas : 0))
  if (it.uid == null || it.start == null) return null
  const vol = it.vol || 0
  const mudo = vol <= MUDO
  const dif = an && !vol ? destoa(an, fontes.length > 1 ? fonteDe(fontes, it.start) : 0, it) : null
  const resto = dif == null ? 0 : dif * (1 - iguala / 100)
  const txt = mudo ? 'sem som' : vol ? fmtDb(vol) : Math.abs(resto) >= 2 ? (dif! < 0 ? 'mais baixa que as outras' : 'mais alta que as outras') : ''
  if (!txt) return null
  return (
    <button
      type="button"
      className={'faures' + (mudo ? ' mudo' : vol ? ' mexeu' : '')}
      title="Abrir o volume desta fala"
      onMouseDown={(ev) => ev.stopPropagation()}
      onClick={(ev) => (ev.stopPropagation(), alternarAudioFala(it.uid!))}
    >
      {txt}
    </button>
  )
}

const fmtDb = (v: number) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toLocaleString('pt-BR') + ' dB'

/** O volume de uma fala (dB; 0 = o da gravação, MUDO = sem som). */
export function volumeDaFala(uid: number, vol: number) {
  const ed = useEditor.getState()
  ed.setItems(ed.items.map((it) => (it.type === 'row' && it.uid === uid ? { ...it, vol: vol || undefined } : it)))
  // mexer no volume de uma fala já liga o tratamento
  ed.set(ligarCadeia())
  useVoz.setState({ original: false })
}

export function FalaAudio({ it }: { it: Fala }) {
  const { fontes, fps, ranges, edDur } = useTrechos()
  const an = useVoz((s) => s.analise)
  const iguala = useEditor((s) => (s.audio.ligado ? s.audio.falas : 0))
  const s = inicioFala(it, fontes, ranges, fps)
  const e = fimFala(it, fontes, fps)
  if (s == null || e == null || it.uid == null) return null
  const vol = it.vol || 0
  const mudo = vol <= MUDO
  const dif = an ? destoa(an, fontes.length > 1 ? fonteDe(fontes, it.start!) : 0, it) : null
  // o que ainda sobra de diferença depois de igualar as falas
  const resto = dif == null ? 0 : dif * (1 - iguala / 100)
  return (
    <div className={'fau' + (mudo ? ' mudo' : '') + (vol ? ' mexeu' : '')} onClick={(ev) => ev.stopPropagation()} onMouseDown={(ev) => ev.stopPropagation()}>
      <button
        type="button"
        className="faumudo"
        aria-pressed={mudo}
        aria-label={mudo ? 'Devolver o som desta fala' : 'Tirar o som desta fala'}
        title={mudo ? 'Devolver o som desta fala' : 'Tirar o som desta fala'}
        onClick={() => volumeDaFala(it.uid!, mudo ? 0 : MUDO)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" />
          {mudo ? <path d="M16 9.5l5 5M21 9.5l-5 5" /> : <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" />}
        </svg>
      </button>
      <OndaVoz de={src2ed(ranges, edDur, s)} ate={src2ed(ranges, edDur, e)} />
      <input
        type="range"
        min={-VOL_MAX}
        max={VOL_MAX}
        step={1}
        value={mudo ? -VOL_MAX : vol}
        disabled={mudo}
        aria-label="Volume desta fala"
        aria-valuetext={mudo ? 'sem som' : fmtDb(vol)}
        title="Volume desta fala (dois cliques voltam ao normal)"
        style={{ '--p': ((mudo ? 0 : vol + VOL_MAX) / (2 * VOL_MAX)) * 100 + '%' } as React.CSSProperties}
        onChange={(ev) => volumeDaFala(it.uid!, +ev.target.value)}
        onDoubleClick={() => volumeDaFala(it.uid!, 0)}
      />
      <b>{mudo ? 'sem som' : fmtDb(vol)}</b>
      {dif != null && !mudo && (
        <span
          className={'faudif' + (Math.abs(resto) < 2 ? ' ok' : '')}
          title={'Esta fala foi gravada ' + Math.abs(Math.round(dif)) + ' dB mais ' + (dif < 0 ? 'baixa' : 'alta') + ' que as outras.' + (Math.abs(resto) < 2 ? ' O controle "Igualar as falas" já corrige.' : '')}
        >
          {Math.abs(resto) < 2 ? 'volume igualado' : dif < 0 ? 'mais baixa que as outras' : 'mais alta que as outras'}
        </span>
      )}
    </div>
  )
}
