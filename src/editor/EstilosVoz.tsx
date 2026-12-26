// Os estilos da voz: os prontos (cada um com a sua ilustração), o automático (o mesmo do 1 clique), o som como foi gravado e
// o "Meu estilo", que guarda os ajustes de agora para os próximos vídeos.
import { consertosDaAnalise } from '../core/audio/agenda'
import { comEstilo, ESTILOS_AUDIO, type AjustesAudio, type EstiloPronto } from '../core/audio/ajustes'
import { IlustraEstilo, type Ilustra } from './IlustraEstilo'
import { guardarMeuEstilo, mesmaReceita, useMeuEstilo } from './painelVoz'
import { useEditor } from './store'
import { semTratamentoGeral, temAjuste, tratamentoGeral } from './tratamento'
import { useVoz } from './vozEstado'

function Cartao({ n, d, on, ilu, eq, off, aoClicar, titulo }: { n: string; d: string; on: boolean; ilu: Ilustra; eq?: AjustesAudio['eq']; off?: boolean; aoClicar: () => void; titulo?: string }) {
  return (
    <button type="button" className={'vzest' + (on ? ' on' : '')} aria-pressed={on} disabled={off} title={titulo} onClick={aoClicar}>
      <IlustraEstilo k={ilu} eq={eq} />
      <b>{n}</b>
      <small>{d}</small>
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
      <Cartao n="Automático" d="O que a sua gravação pede" ilu="auto" on={geral && a.estilo === 'auto' && !noMeu} off={parado} aoClicar={umClique} />
      {(Object.keys(ESTILOS_AUDIO) as EstiloPronto[]).map((k) => (
        <Cartao
          key={k}
          n={ESTILOS_AUDIO[k].n}
          d={ESTILOS_AUDIO[k].d}
          ilu={k}
          on={geral && a.estilo === k && !noMeu}
          off={parado}
          aoClicar={() => {
            const an = useVoz.getState().analise
            usar(comEstilo(useEditor.getState().audio, k, an ? consertosDaAnalise(an) : {}))
          }}
        />
      ))}
      <div className="vzmeu">
        <Cartao
          n={meu ? 'Meu estilo' : 'Salvar meu estilo'}
          d={meu ? (noMeu ? 'Em uso neste vídeo' : 'Os ajustes que você guardou') : temAjuste(a) ? 'Guarda os ajustes de agora' : 'Ajuste do seu jeito e guarde'}
          ilu={meu ? 'meu' : 'guardar'}
          eq={meu?.eq}
          on={noMeu}
          off={parado || (!meu && !temAjuste(a))}
          titulo={meu ? undefined : 'Fica guardado neste computador, para usar nos próximos vídeos'}
          aoClicar={() => (meu ? usar({ ...useEditor.getState().audio, ...meu, estilo: 'meu', ligado: true }) : guardarMeuEstilo(a))}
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
      <Cartao n="Sem tratamento" d="Sai como foi gravado" ilu="nada" on={!geral} aoClicar={semTratamentoGeral} />
    </div>
  )
}
