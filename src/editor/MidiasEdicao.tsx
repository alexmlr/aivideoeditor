// "Editar o vídeo todo com Zivo IA", a aba Mídias: de onde elas vêm (criadas pela IA, as da pessoa ou as duas), se as criadas são imagens ou vídeos
// e em que estilo. As da pessoa são marcadas no MinhasMidias.tsx; a conta de como elas cobrem o vídeo é do src/core/cobrir.ts.
import type { CSSProperties } from 'react'
import { create } from 'zustand'
import { NAO, origemDe, type Escolhas, type PlanoEdicao } from '../core/edicaoIA'
import { AmostraEstilo, ESTILOS_MIDIA } from './AmostraEstilo'
import { Traco } from './ControleVoz'
import { usdMidia } from './custoEdicao'
import { cobreTudo, GRAVACAO, tipoVideo } from './escolhasIA'
import { useGerar } from './geracaoIA'
import { coresVidro, IconeVidro } from './IconesVidro'
import { MinhasMidias } from './MinhasMidias'
import { useMoeda } from './moeda'
import { Campo, Selo } from './PecasEscolha'
import { Escolha } from './PecasMeio'

const IC_TOCA = 'M8.5 6v12l9.5-6z'
const IC_FOTO = 'M5.5 5h13A2.5 2.5 0 0 1 21 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5v-9A2.5 2.5 0 0 1 5.5 5zM10 10a1.6 1.6 0 1 1-3.2 0A1.6 1.6 0 0 1 10 10zM21 15l-5-5-7.5 7.5'

type De = Exclude<Escolhas['origem'], ''>
const ORIGENS: { id: De; n: string; d: string }[] = [
  { id: 'ia', n: 'A IA cria', d: 'Imagens ou vídeos do que você fala' },
  { id: 'minhas', n: 'Minhas mídias', d: 'As suas fotos e gravações' },
  { id: 'duas', n: 'As duas', d: 'As suas e, no que faltar, as da IA' },
]
const TIPOS: { id: PlanoEdicao['midias']['tipo']; n: string; d: string; cada: string }[] = [
  { id: 'imagem', n: 'Imagens', d: IC_FOTO, cada: ' cada' },
  { id: 'video', n: 'Vídeos', d: IC_TOCA, cada: ' cada, com 4 s' },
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
  /** Com o plano pronto: o que a IA tinha escolhido e a qualidade das que ela cria. */
  daIA?: Escolhas
  nivel?: PlanoEdicao['midias']['nivel']
}
export function MidiasEdicao({ e, mudar, escolher, daIA, nivel = 'padrao' }: Props) {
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
            { id: 'ia', n: 'O que a IA cria', ia: true },
          ]}
        />
      )}
      {parte === 'minhas' ? (
        <MinhasMidias ids={ids} numerar={cobreTudo(e)} oque={cobre && GRAVACAO[cobre]} mudar={(minhas) => mudar({ origem: de === 'duas' ? 'duas' : 'minhas', minhas })} />
      ) : (
        <DaIA e={e} mudar={mudar} escolher={escolher} daIA={daIA} nivel={nivel} />
      )}
    </div>
  )
}

/** Imagens ou vídeos, com o preço de cada um, e o estilo. */
function DaIA({ e, mudar, escolher, daIA, nivel }: Props & { nivel: PlanoEdicao['midias']['nivel'] }) {
  const moeda = useMoeda()
  const motores = useGerar((s) => s.motores)
  const video = e.tipoMidia === 'video'
  const amostra = e.midias && e.midias !== NAO ? e.midias : ESTILOS_MIDIA[0].id
  return (
    <div className="esdaia">
      <div className="esquetipo" role="radiogroup" aria-label="O que a IA cria">
        {TIPOS.map(({ id, n, d, cada }) => (
          // (antes do plano, clicar de novo devolve a escolha à IA)
          <button key={id} type="button" role="radio" aria-checked={e.tipoMidia === id} className={'esc ' + id} data-v={id} data-campo="tipoMidia" onClick={() => mudar({ tipoMidia: e.tipoMidia === id && !daIA ? '' : id })}>
            <span>
              <AmostraEstilo id={amostra} />
              <Traco d={d} />
            </span>
            <b>
              {n}
              {moeda.porDolar > 0 && <small>~{moeda.txt(usdMidia({ tipo: id, nivel }, { motores })) + cada}</small>}
            </b>
            <Selo v={id} daIA={daIA?.tipoMidia} />
          </button>
        ))}
      </div>
      <div className={'esgrade imagens' + (video ? ' video' : '')}>
        {ESTILOS_MIDIA.map((x) => (
          <button key={x.id} type="button" className="esc" data-v={x.id} aria-pressed={e.midias === x.id} onClick={() => escolher(x.id)}>
            <span>
              <AmostraEstilo id={x.id} />
              {video && <Traco d={IC_TOCA} />}
            </span>
            <b>{x.nome}</b>
            <Selo v={x.id} daIA={daIA?.midias} />
          </button>
        ))}
      </div>
    </div>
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
            { id: 'nao', n: 'Nos momentos certos', dica: 'A IA escolhe em que fala cada uma entra' },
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
