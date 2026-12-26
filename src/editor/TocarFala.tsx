// O botão de tocar de cada fala do roteiro, em todas as etapas. Um clique toca só ela; o anel em volta mostra quanto dela já
// passou, e o mesmo botão pausa. Com o mouse em cima, ele se abre e diz as duas opções por extenso: "Só esta fala" e "Daqui
// até o fim". Numa fala cortada, toca o que foi tirado.
import { memo, useEffect, useRef } from 'react'
import { IconeTocar } from './IconeTocar'
import { andamento, ouvirAndamento, pausarFala, seguirAteOFim, tocarFala, useToca } from './tocaFala'

export const TocarFala = memo(function TocarFala({ i, cortada, atual }: { i: number; cortada: boolean; atual: boolean }) {
  const on = useToca((s) => atual && s.on && s.modo !== 'emenda')
  const ateOFim = useToca((s) => atual && s.on && s.modo === 'fim')
  const ref = useRef<HTMLSpanElement>(null)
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
  const so = on ? 'Pausar' : cortada ? 'Ouvir o que foi cortado' : 'Só esta fala'
  return (
    <span className={'fplay' + (atual ? ' atual' : '') + (on ? ' on' : '')} ref={ref} onMouseDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
      <span className="fpilula">
        <button type="button" aria-label={on ? 'Pausar' : cortada ? 'Ouvir o que foi cortado' : 'Tocar só esta fala'} onClick={() => (on ? pausarFala(i) : tocarFala(i, 'fala'))}>
          <i>
            <svg className="fpanel" viewBox="0 0 40 40" aria-hidden="true">
              <circle cx="20" cy="20" r="18.4" pathLength="1" />
            </svg>
            <IconeTocar tocando={on} />
          </i>
          <span>{so}</span>
        </button>
        {!cortada && (
          <button type="button" aria-label="Tocar desta fala até o fim do vídeo" aria-pressed={ateOFim} onClick={() => (on && !ateOFim ? seguirAteOFim() : tocarFala(i, 'fim'))}>
            <span>{on && !ateOFim ? 'Seguir até o fim' : 'Daqui até o fim'}</span>
          </button>
        )}
      </span>
    </span>
  )
})
