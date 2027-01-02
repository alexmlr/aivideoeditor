// Os estilos da voz: os prontos (cada um com a sua ilustração), o automático (o mesmo do 1 clique), o som como foi gravado e
// o "Meu estilo", que guarda os ajustes de agora para os próximos vídeos. O cartão clicado se enche enquanto o estilo dele é aplicado.
import { useLayoutEffect, useRef } from 'react'
import { ESTILOS_AUDIO, type AjustesAudio, type EstiloPronto } from '../core/audio/ajustes'
import { aplicar, CHEIO, enchido, useAplica, type CartaoEstilo } from './aplicaEstilo'
import { IlustraEstilo, type Ilustra } from './IlustraEstilo'
import { guardarMeuEstilo, mesmaReceita, useMeuEstilo } from './painelVoz'
import { useEditor } from './store'
import { semTratamentoGeral, temAjuste, tratamentoGeral, usarEstilo } from './tratamento'
import { useVoz } from './vozEstado'

const em = (p: number) => 'translateX(' + (p - 100) + '%)'
/**
 * O enchimento do cartão: entra pela esquerda e completa quando a conta acaba. O caminho inteiro já vai pronto para o navegador, que o anima por
 * fora da página: ela está redesenhando a onda nessa hora, e uma barra movida por ela engasgaria.
 */
function Enche() {
  const ref = useRef<HTMLElement>(null)
  const { desde, esperado, fim } = useAplica()
  useLayoutEffect(() => {
    const ms = Date.now() - desde
    const passos = Array.from({ length: 41 }, (_, i) => i / 40)
    const total = esperado + 15_000
    const a = fim
      ? ref.current!.animate([{ transform: em(enchido(ms, esperado)) }, { transform: em(100), offset: 0.45 }, { transform: em(100), opacity: 0 }], { duration: CHEIO, easing: 'ease-out', fill: 'forwards' })
      : // (mais pontos no começo, que é onde a curva muda depressa)
        ref.current!.animate(
          passos.map((x) => ({ transform: em(enchido(x * x * total, esperado)), offset: x * x })),
          { duration: total, fill: 'forwards' },
        )
    if (!fim) a.currentTime = ms
    return () => a.cancel()
  }, [desde, esperado, fim])
  return <i ref={ref} className="vzaplica" aria-hidden="true" />
}

interface PropsCartao {
  k: CartaoEstilo
  n: string
  d: string
  on: boolean
  ilu: Ilustra
  eq?: AjustesAudio['eq']
  off?: boolean
  aoClicar: () => void
  titulo?: string
}
function Cartao({ k, n, d, on, ilu, eq, off, aoClicar, titulo }: PropsCartao) {
  const indo = useAplica((s) => s.k === k)
  return (
    <button type="button" className={'vzest' + (on ? ' on' : '') + (indo ? ' indo' : '')} aria-pressed={on} aria-busy={indo} disabled={off} title={titulo} onClick={aoClicar}>
      {indo && <Enche />}
      <IlustraEstilo k={ilu} eq={eq} />
      <b>{n}</b>
      <small>{indo ? 'Aplicando…' : d}</small>
    </button>
  )
}

export function EstilosVoz({ parado, umClique }: { parado: boolean; umClique: () => void }) {
  const a = useEditor((s) => s.audio)
  const meu = useMeuEstilo((s) => s.r)
  const geral = tratamentoGeral(a)
  const noMeu = !!meu && geral && mesmaReceita(a, meu)
  const usar = (audio: AjustesAudio) => {
    useEditor.setState({ audio })
    useVoz.setState({ original: false })
  }
  const podeSalvar = temAjuste(a) && !noMeu
  return (
    <div className="vzestilos" role="group" aria-label="Estilo da voz">
      <Cartao k="auto" n="Automático" d="O que a sua gravação pede" ilu="auto" on={geral && a.estilo === 'auto' && !noMeu} off={parado} aoClicar={umClique} />
      {(Object.keys(ESTILOS_AUDIO) as EstiloPronto[]).map((k) => (
        <Cartao
          key={k}
          k={k}
          n={ESTILOS_AUDIO[k].n}
          d={ESTILOS_AUDIO[k].d}
          ilu={k}
          on={geral && a.estilo === k && !noMeu}
          off={parado}
          aoClicar={() => void aplicar(k, () => usarEstilo(k))}
        />
      ))}
      <div className="vzmeu">
        <Cartao
          k="meu"
          n={meu ? 'Meu estilo' : 'Salvar meu estilo'}
          d={meu ? (noMeu ? 'Em uso neste vídeo' : 'Os ajustes que você guardou') : temAjuste(a) ? 'Guarda os ajustes de agora' : 'Ajuste do seu jeito e guarde'}
          ilu={meu ? 'meu' : 'guardar'}
          eq={meu?.eq}
          on={noMeu}
          off={parado || (!meu && !temAjuste(a))}
          titulo={meu ? undefined : 'Fica guardado neste computador, para usar nos próximos vídeos'}
          aoClicar={() => (meu ? void aplicar('meu', () => usar({ ...useEditor.getState().audio, ...meu, estilo: 'meu', ligado: true })) : guardarMeuEstilo(a))}
        />
        {meu && (
          <span className="vzmeuacoes">
            {podeSalvar && (
              <button type="button" title="Trocar pelos ajustes de agora" aria-label="Trocar o meu estilo pelos ajustes de agora" onClick={() => guardarMeuEstilo(a)}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14" />
                </svg>
              </button>
            )}
            <button type="button" title="Esquecer este estilo" aria-label="Esquecer o meu estilo" onClick={() => guardarMeuEstilo(null)}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M7 7l10 10M17 7L7 17" />
              </svg>
            </button>
          </span>
        )}
      </div>
      <Cartao k="nada" n="Sem tratamento" d="Sai como foi gravado" ilu="nada" on={!geral} aoClicar={() => void aplicar('nada', semTratamentoGeral)} />
    </div>
  )
}
