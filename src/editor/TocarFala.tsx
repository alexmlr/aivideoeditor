// O botão de tocar de cada fala do roteiro, em todas as etapas: um disco só, que não cobre o texto. O anel em volta mostra quanto dela já passou, e
// o mesmo botão pausa. Se ele toca só a fala ou dali até o fim quem diz é a escolha do alto do roteiro (EscolhaPlay), a mesma para todas. Numa
// fala cortada, toca o que foi tirado.
import { memo, useEffect, useRef, type ReactNode } from 'react'
import { IconeTocar } from './IconeTocar'
import { Escolha } from './PecasMeio'
import { mudarPref, usePref, type Preferencias } from './preferencias'
import { andamento, ouvirAndamento, pausarFala, seguirAteOFim, tocarFala, useToca } from './tocaFala'

export const TocarFala = memo(function TocarFala({ i, cortada, atual }: { i: number; cortada: boolean; atual: boolean }) {
  const on = useToca((s) => atual && s.on && s.modo !== 'emenda')
  const toca = usePref((s) => s.toca)
  const ref = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!atual || !el) return
    const sair = ouvirAndamento((a) => a.fala === i && el.style.setProperty('--p', a.daFala.toFixed(3)))
    return () => {
      sair()
      el.style.removeProperty('--p')
    }
  }, [atual, i])
  // chegou ao fim da fala: o anel cheio se apaga
  useEffect(() => {
    if (atual && !on && andamento().daFala > 0.98) ref.current?.style.removeProperty('--p')
  }, [atual, on])
  const faz = on ? 'Pausar' : cortada ? 'Ouvir o que foi cortado' : toca === 'fim' ? 'Tocar daqui até o fim' : 'Tocar só esta fala'
  return (
    <button
      type="button"
      className={'fplay' + (atual ? ' atual' : '') + (on ? ' on' : '')}
      ref={ref}
      aria-label={faz}
      data-zivo="play"
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => (e.stopPropagation(), on ? pausarFala(i) : tocarFala(i, cortada ? 'fala' : toca))}
    >
      <svg className="fpanel" viewBox="0 0 40 40" aria-hidden="true">
        <circle cx="20" cy="20" r="18.4" pathLength="1" />
      </svg>
      <IconeTocar tocando={on} />
    </button>
  )
})

const OPCOES: { id: Preferencias['toca']; n: string }[] = [
  { id: 'fala', n: 'Só a fala' },
  { id: 'fim', n: 'Até o fim' },
]
/** No alto do roteiro: o que o play de cada fala toca. Fica guardado. No canto da mesma linha, a lupa (LupaRoteiro.tsx). */
export function EscolhaPlay({ children }: { children?: ReactNode }) {
  const toca = usePref((s) => s.toca)
  const mudar = (x: Preferencias['toca']) => {
    mudarPref({ toca: x })
    // (já tocando uma fala: ela não para mais no fim)
    const { on, modo } = useToca.getState()
    if (x === 'fim' && on && modo === 'fala') seguirAteOFim()
  }
  return (
    <div className="rplay">
      <span>
        <IconeTocar tocando={false} />O play de cada fala toca
      </span>
      <Escolha rotulo="O que o play de cada fala toca" atual={toca} escolher={mudar} opcoes={OPCOES} />
      {children}
    </div>
  )
}
