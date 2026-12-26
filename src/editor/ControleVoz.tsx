// Um controle do Tratamento de áudio: o cartão inteiro é o controle. Arrastar para os lados muda o quanto entra; com ele
// desligado, um clique liga no valor que a gravação pede. O ícone liga e desliga sem perder o valor.
import { memo, useRef, useState, type ReactNode } from 'react'
import type { Diagnostico } from '../core/audio/agenda'
import type { ControleAudio } from '../core/audio/ajustes'
import { DesenhoVoz } from './DesenhoVoz'
import { CONTROLES_VOZ, usePainelVoz } from './painelVoz'
import { mudarAudio } from './vozEstado'

export const Traco = ({ d }: { d: string }) => (
  <svg className="vztraco" viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </svg>
)

/** Pontos que o cursor anda antes de o clique virar arrasto. */
const FOLGA = 4

interface PropsCartao {
  k: ControleAudio
  v: number
  /** O valor em que um clique liga (sem ele, o do próprio controle). */
  sug?: number
  parado?: boolean
  classe?: string
  /** O quanto a gravação tem do defeito (a cor dele no desenho). */
  grau?: Diagnostico['grau']
  mudar: (v: number) => void
  aoPiscar?: () => void
  /** A linha embaixo do nome e o que mais o cartão tiver. */
  children: ReactNode
}

/** O cartão: o desenho, o ícone que liga e desliga, o valor e o nome. */
export function CartaoControle({ k, v, sug, parado, classe = '', grau, mudar, aoPiscar, children }: PropsCartao) {
  const c = CONTROLES_VOZ[k]
  // o valor de antes de desligar pelo ícone: ligar de novo volta a ele
  const [guardado, setGuardado] = useState(0)
  const aoLigar = guardado || sug || c.liga
  // desligado: o clique liga no valor sugerido, em vez de ir para onde o cursor está
  const toque = useRef<{ x: number; liga: boolean } | null>(null)
  const ligar = () => {
    mudar(aoLigar)
    setGuardado(0)
  }
  const desligar = () => {
    setGuardado(v)
    mudar(0)
  }
  const on = v > 0
  return (
    <div
      className={'vzc' + (on ? ' on' : '') + (parado ? ' parado' : '') + classe}
      style={{ '--n': v / 100, '--l': aoLigar / 100 } as React.CSSProperties}
      data-g={grau}
      title={c.d}
      onAnimationEnd={(e) => e.animationName === 'vzpisca' && aoPiscar?.()}
    >
      <DesenhoVoz k={k} />
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={v}
        disabled={parado}
        aria-label={c.n + ': ' + c.d}
        aria-valuetext={on ? v + '%' : 'desligado'}
        onPointerDown={(e) => (toque.current = { x: e.clientX, liga: !on })}
        onPointerMove={(e) => {
          if (toque.current?.liga && Math.abs(e.clientX - toque.current.x) > FOLGA) toque.current.liga = false
        }}
        onPointerUp={() => {
          if (toque.current?.liga) ligar()
          toque.current = null
        }}
        onPointerCancel={() => (toque.current = null)}
        onChange={(e) => !toque.current?.liga && mudar(+e.target.value)}
      />
      <button type="button" className="vzci" disabled={parado} aria-pressed={on} aria-label={(on ? 'Desligar: ' : 'Ligar: ') + c.n} title={on ? 'Desligar' : 'Ligar'} onClick={on ? desligar : ligar}>
        <Traco d={c.ic} />
      </button>
      <output>
        {on ? (
          <>
            {v}
            <small>%</small>
          </>
        ) : (
          <em>Ligar em {aoLigar}%</em>
        )}
      </output>
      <b>{c.n}</b>
      {children}
    </div>
  )
}

interface Props {
  k: ControleAudio
  v: number
  /** O valor que a análise da gravação sugere. */
  sug?: number
  /** Como a gravação está e como ficou com o tratamento. */
  de?: Diagnostico
  para?: Diagnostico
  parado: boolean
}

/** Só o controle arrastado é refeito: os outros não mudam a cada passo. */
export const ControleVoz = memo(function ControleVoz({ k, v, sug, de, para, parado }: Props) {
  const foco = usePainelVoz((s) => s.foco === k)
  const on = v > 0
  const agora = on && para ? para : de
  const mudou = on && de && para && de.txt !== para.txt
  const mudar = (n: number) => mudarAudio({ [k]: n })
  return (
    <CartaoControle k={k} v={v} sug={sug} parado={parado} classe={foco ? ' pisca' : ''} grau={agora?.grau} mudar={mudar} aoPiscar={() => usePainelVoz.setState({ foco: null })}>
      <span className={'g' + (agora?.grau ?? 'x')}>
        {de ? (
          <>
            <i />
            {mudou ? (
              <>
                <s>{de.txt}</s> {para!.txt}
              </>
            ) : (
              de.txt
            )}
          </>
        ) : (
          CONTROLES_VOZ[k].sub
        )}
      </span>
      {on && sug ? sug !== v && <button type="button" className="vzsug" style={{ '--s': sug / 100 } as React.CSSProperties} title={'Sugerido para a sua gravação: ' + sug + '%'} aria-label={'Usar o sugerido: ' + sug + '%'} tabIndex={-1} onClick={() => mudar(sug)} /> : null}
    </CartaoControle>
  )
})

/** Voz nos dois lados: só liga e desliga. */
export function ControleCentro({ on, parado }: { on: boolean; parado: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} className={'vzc vzliga' + (on ? ' on' : '') + (parado ? ' parado' : '')} style={{ '--n': on ? 1 : 0, '--l': 1 } as React.CSSProperties} disabled={parado} title="Para o microfone que gravou só de um lado do fone" onClick={() => mudarAudio({ centro: !on })}>
      <DesenhoVoz k="centro" />
      <i className="vzci">
        <Traco d="M4 15v-3a8 8 0 0 1 16 0v3M4 14.5h2.5v5H5a1 1 0 0 1-1-1zM20 14.5h-2.5v5H19a1 1 0 0 0 1-1z" />
      </i>
      <i className="vzchave" aria-hidden="true" />
      <b>Voz nos dois lados</b>
      <span>{on ? 'igual nos dois' : 'se sai só de um lado'}</span>
    </button>
  )
}
