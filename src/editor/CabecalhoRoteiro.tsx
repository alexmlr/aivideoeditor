// Cabeçalho do roteiro (Decupagem e Tratamento de áudio): o ícone e o título, os dois botões que valem para todas as falas
// (só na Decupagem) e as dicas. Nas outras etapas o roteiro começa direto nas falas.
import type { ReactNode } from 'react'
import { alternarCortadas, useCortadas } from './cortadas'
import { Traco } from './ControleVoz'
import { IconeLapis } from './IconeLapis'
import { IconeOlho } from './IconeOlho'
import { alternarRespiroTodos, useRespiroEd } from './respiroEdicao'
import { useEditor } from './store'
import type { ModoRoteiro } from './Roteiro'

const CLIQUE = 'M9.2 9.2l10.6 4-4.6 2-2 4.6zM5.2 5.2l1.5 1.5M9.8 3v2.1M3 9.8h2.1'
const I = {
  texto: 'M4.5 6.2h11M4.5 11h7M4.5 15.8h4.5M13.4 19.6l.7-3 5.1-5.1a1.6 1.6 0 0 1 2.3 2.3l-5.1 5.1z',
  volume: 'M4 9.6v4.8h3.3l4.5 3.8V5.8L7.3 9.6zM15.4 9.2a4 4 0 0 1 0 5.6M18 6.6a7.6 7.6 0 0 1 0 10.8',
  tesoura: 'M6.6 14.9a2.7 2.7 0 1 0 0 5.4 2.7 2.7 0 0 0 0-5.4zM17.4 14.9a2.7 2.7 0 1 0 0 5.4 2.7 2.7 0 0 0 0-5.4zM8.3 15.5L16.9 3.9M15.7 15.5L7.1 3.9',
  lapis: 'M4.5 19.5l.9-4L15.9 5a1.9 1.9 0 0 1 2.7 0l.4.4a1.9 1.9 0 0 1 0 2.7L8.5 18.6zM14.2 6.7l3.1 3.1',
  onda: 'M4 10.2v3.6M8 6.8v10.4M12 3.8v16.4M16 7.8v8.4M20 10.2v3.6',
}

export function CabecalhoRoteiro({ modo }: { modo: ModoRoteiro }) {
  if (modo === 'cut')
    return (
      <Cabecalho
        ico={I.texto}
        titulo="Edição por texto da transcrição"
        dicas={[
          // (o desenho é o do botão que está em cada fala)
          [CLIQUE, 'Clique ou arraste nas palavras para cortar'],
          [I.tesoura, 'Corta a fala inteira'],
          [I.lapis, 'Abre os cortes finos'],
        ]}
      >
        <BotaoCortadas />
        <BotaoEditarTodas />
      </Cabecalho>
    )
  if (modo === 'au')
    return (
      <Cabecalho
        ico={I.volume}
        titulo="Volume de cada fala"
        dicas={[
          [CLIQUE, 'Clique numa fala para ouvir a partir dela.'],
          [I.onda, 'Aumente, abaixe ou tire o som só daquela fala.'],
        ]}
      />
    )
  return null
}

function Cabecalho({ ico, titulo, dicas, children }: { ico: string; titulo: string; dicas: [string, string][]; children?: ReactNode }) {
  return (
    <div className="rhead">
      <div className="rhgrade">
        <i className="blic">
          <Traco d={ico} />
        </i>
        <b className="rhtit">{titulo}</b>
        {children && <div className="rhbts">{children}</div>}
        <ul className="rhdicas">
          {dicas.map(([d, txt]) => (
            <li key={txt}>
              <Traco d={d} />
              {txt}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/** Liga e desliga: o roteiro inteiro ou só o que fica no vídeo. O número é o de falas (e pausas) que estão fora dele. */
function BotaoCortadas() {
  const ocultas = useCortadas((s) => s.ocultas)
  const n = useEditor((s) => s.items.reduce((a, i) => a + (i.type === 'row' && i.cut ? 1 : 0), 0))
  const titulo = n ? (ocultas ? 'Mostrar também ' : 'Esconder ') + (n > 1 ? 'os ' + n + ' trechos que estão' : 'o trecho que está') + ' fora do vídeo' : 'Nenhuma fala foi cortada'
  return (
    <button type="button" className="edtodas rhver pr-local" role="switch" aria-checked={!ocultas} disabled={!n && ocultas} title={titulo} onClick={alternarCortadas}>
      <i>
        <IconeOlho fechado={ocultas} />
      </i>
      <span>Exibir falas cortadas</span>
      <em>{n}</em>
      <i className="vzchave" aria-hidden="true" />
    </button>
  )
}

/** Abre (ou fecha) os cortes finos (frames antes e depois) em todas as falas. */
function BotaoEditarTodas() {
  const on = useRespiroEd((s) => s.todos)
  return (
    <button type="button" className={'edtodas pr-local' + (on ? ' on' : '')} aria-pressed={on} onClick={alternarRespiroTodos}>
      <i>
        <IconeLapis />
      </i>
      <span>
        {on ? 'Fechar' : 'Abrir'} <span className="edlongo">a edição de </span>cortes finos de <b>todos</b> os blocos
      </span>
    </button>
  )
}
