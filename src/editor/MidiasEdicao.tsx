// "Editar o vídeo todo com Zivo IA", a aba Mídias: de onde elas vêm (criadas pela IA, as da pessoa ou as duas) e em que estilo são as imagens
// criadas (vídeos ainda não têm motor, e o cartão diz isso). As da pessoa são marcadas no MinhasMidias.tsx; a conta de como elas cobrem o vídeo
// é do src/core/cobrir.ts.
import type { CSSProperties } from 'react'
import { create } from 'zustand'
import { NAO, origemDe, type Escolhas } from '../core/edicaoIA'
import { AmostraEstilo, ESTILOS_MIDIA } from './AmostraEstilo'
import { Traco } from './ControleVoz'
import { cobreTudo, GRAVACAO, tipoVideo } from './escolhasIA'
import { IconeIA } from './IconeIA'
import { coresVidro, IconeVidro } from './IconesVidro'
import { MinhasMidias } from './MinhasMidias'
import { Moedas } from './Creditos'
import { useMoeda } from './moeda'
import { MOTOR_IMAGEM, VIDEO_EM_BREVE } from './motoresIA'
import { Campo, Selo } from './PecasEscolha'
import { Escolha } from './PecasMeio'

const IC_TOCA = 'M8.5 6v12l9.5-6z'
const IC_FOTO = 'M5.5 5h13A2.5 2.5 0 0 1 21 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5v-9A2.5 2.5 0 0 1 5.5 5zM10 10a1.6 1.6 0 1 1-3.2 0A1.6 1.6 0 0 1 10 10zM21 15l-5-5-7.5 7.5'

type De = Exclude<Escolhas['origem'], ''>
const ORIGENS: { id: De; n: string; d: string }[] = [
  { id: 'ia', n: 'Gerar com Zivo IA', d: 'Ela cria as imagens do que você fala' },
  { id: 'minhas', n: 'Minhas mídias', d: 'Usar as suas fotos e gravações' },
  { id: 'duas', n: 'As duas', d: 'As suas e, onde faltar, geradas com Zivo IA' },
]

type Parte = 'minhas' | 'ia'
/** Com as duas: a que está sendo escolhida agora. */
const useParte = create<{ v: Parte }>(() => ({ v: 'minhas' }))
export const verParte = (v: Parte) => useParte.setState({ v })
export function useParteMidias(e: Escolhas): Parte {
  const v = useParte((s) => s.v)
  const de = origemDe(e)
  return de === 'duas' ? v : de === 'minhas' ? 'minhas' : 'ia'
}

interface Props {
  e: Escolhas
  mudar: (x: Partial<Escolhas>) => void
  /** Clicar num estilo. */
  escolher: (v: string) => void
  /** Com o plano pronto: o que a IA tinha escolhido. */
  daIA?: Escolhas
}
export function MidiasEdicao({ e, mudar, escolher, daIA }: Props) {
  const de = origemDe(e)
  const parte = useParteMidias(e)
  const ids = e.minhas ?? []
  const cobre = tipoVideo(e.tipo)?.cobre
  // (escolher de onde elas vêm desfaz o "Sem mídias")
  const deOnde = (origem: De) => mudar({ origem, ...(e.midias === NAO ? { midias: '' } : {}) })
  return (
    <div className="esmid">
      <div className="esorigem" role="radiogroup" aria-label="De onde vêm as mídias">
        {ORIGENS.map(({ id, n, d }) => {
          const [c1, c2] = coresVidro(id)
          return (
            <button key={id} type="button" role="radio" aria-checked={de === id} className="esc" data-v={id} data-campo="origem" style={{ '--c1': c1, '--c2': c2 } as CSSProperties} onClick={() => deOnde(id)}>
              <IconeVidro k={id} />
              <span>
                <b>{n}</b>
                <small>{id === 'minhas' && cobre ? 'Use ' + GRAVACAO[cobre] : d}</small>
              </span>
              <Selo v={id} />
            </button>
          )
        })}
      </div>
      {de === 'duas' && (
        <Escolha
          rotulo="Quais você está escolhendo"
          atual={parte}
          escolher={verParte}
          opcoes={[
            { id: 'minhas', n: ids.length ? 'As minhas (' + ids.length + ')' : 'Escolher as minhas' },
            { id: 'ia', n: 'Gerar com Zivo IA', ia: true },
          ]}
        />
      )}
      {parte === 'minhas' ? (
        <MinhasMidias ids={ids} numerar={cobreTudo(e)} oque={cobre && GRAVACAO[cobre]} mudar={(minhas) => mudar({ origem: de === 'duas' ? 'duas' : 'minhas', minhas })} />
      ) : (
        <DaIA e={e} escolher={escolher} daIA={daIA} />
      )}
    </div>
  )
}

/** O que a IA gera, num bloco só dela: imagens, com o preço de cada uma, e o estilo. Os cartões são exemplos, e dizem isso. Os vídeos, quando
 *  houver motor. */
function DaIA({ e, escolher, daIA }: Pick<Props, 'e' | 'escolher' | 'daIA'>) {
  const moeda = useMoeda()
  return (
    <section className="esdaia pr-api" aria-label="Gerar com Zivo IA">
      <header>
        <span className="blic" aria-hidden="true">
          <IconeIA />
        </span>
        <div>
          <b>Gerar com Zivo IA</b>
          <small>Imagens novas, feitas para o que você fala. Os cartões são só exemplos de estilo.</small>
        </div>
        <ul aria-label="O que ela gera">
          <li className="vale">
            <Traco d={IC_FOTO} />
            <span>
              Gerar imagens
              {moeda.porDolar > 0 && (
                <small>
                  <Moedas n={moeda.creditos(MOTOR_IMAGEM.usd)} /> cada
                </small>
              )}
            </span>
          </li>
          <li aria-disabled="true">
            <Traco d={IC_TOCA} />
            <span>
              Gerar vídeos
              <small>{VIDEO_EM_BREVE}</small>
            </span>
          </li>
        </ul>
      </header>
      <div className="esgrade imagens">
        {ESTILOS_MIDIA.map((x) => (
          <button key={x.id} type="button" className="esc" data-v={x.id} aria-pressed={e.midias === x.id} onClick={() => escolher(x.id)}>
            <span>
              <AmostraEstilo id={x.id} />
              <em>Exemplo</em>
            </span>
            <b>
              {x.nome}
              <small>
                <IconeIA />
                {e.midias === x.id ? 'Vai gerar assim' : 'Gerar assim'}
              </small>
            </b>
            <Selo v={x.id} daIA={daIA?.midias} />
          </button>
        ))}
      </div>
    </section>
  )
}

/** Na barra de baixo: quanto do vídeo as mídias dela ocupam e quantas estão marcadas. */
export function BarraMinhas({ e, mudar }: Pick<Props, 'e' | 'mudar'>) {
  const n = e.minhas?.length ?? 0
  return (
    <>
      <Campo nome="Aparecem">
        <Escolha
          rotulo="Quanto as suas mídias aparecem"
          atual={cobreTudo(e) ? 'sim' : 'nao'}
          escolher={(cobrir) => mudar({ cobrir })}
          opcoes={[
            { id: 'nao', n: 'Nos momentos certos', dica: 'A Zivo IA escolhe em que fala cada uma entra' },
            { id: 'sim', n: 'Quase o vídeo todo', dica: 'Elas ocupam a tela enquanto você fala; você aparece no começo e no fim' },
          ]}
        />
      </Campo>
      {n > 0 && (
        <span className="esmarcadas">
          <b>{n}</b> {n > 1 ? 'escolhidas' : 'escolhida'}
          <button type="button" onClick={() => mudar({ origem: e.origem || 'minhas', minhas: [] })}>
            Limpar
          </button>
        </span>
      )}
    </>
  )
}
