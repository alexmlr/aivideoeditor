// O movimento, o cenário e o ritmo da abertura feita da arte da pessoa, para escolher vendo: cada cartão é a própria abertura com aquela opção, e anda
// com o mouse em cima. Aparece na direção, antes de criar (JanelaDirecaoArte.tsx), e nas criadas, onde a troca não gasta nada (JanelaArtes.tsx).
import { memo, useMemo, useState } from 'react'
import { NOMES_ARTE, OPCOES_ARTE, partesDaArte, type ArteAbertura, type DirecaoArte, type ParteArte } from '../core/arteAbertura'
import type { ModeloVinheta } from '../core/vinheta'
import { IconeIA } from './IconeIA'
import { vestirArte } from './logoArte'
import { MiniVinheta } from './MiniVinheta'
import { Escolha } from './PecasMeio'
import { ehVertical, useEditor } from './store'
import { useEncaixe } from './useEncaixe'
import { momentoDaLogo } from './vinhetaLogo'
import './arteIA.css'

/** Quanto dura cada volta das amostras (s). */
export const VOLTA_ARTE = 4
export type EscolherArte = <P extends ParteArte>(parte: P, v: DirecaoArte[P]) => void
type Desenhada = Exclude<ParteArte, 'ritmo'>
export const NOME_PARTE: Record<ParteArte, string> = { arranjo: 'Movimento', revela: 'Entrada da logo', cenario: 'Cenário', ritmo: 'Ritmo' }
/** O que se vê ao passar o mouse, começando com maiúscula. */
const dicaDe = (parte: ParteArte, id: string) => {
  const [n, d] = (NOMES_ARTE[parte] as Record<string, readonly [string, string]>)[id]
  return n + ': ' + d
}

interface PropsCartao {
  id: string
  n: string
  dica: string
  modelo: ModeloVinheta
  quando?: number
  on: boolean
  escolher: (id: string) => void
}
const Cartao = memo(function Cartao({ id, n, dica, modelo, quando, on, escolher }: PropsCartao) {
  const [anda, setAnda] = useState(false)
  return (
    <button type="button" aria-pressed={on} title={dica} onPointerEnter={() => setAnda(true)} onPointerLeave={() => setAnda(false)} onClick={() => escolher(id)}>
      <MiniVinheta modelo={modelo} dur={VOLTA_ARTE} anda={anda} naGaleria quando={quando} />
      <b>{n}</b>
    </button>
  )
})

interface PropsParte {
  /** Os textos e o logo que os cartões mostram. */
  base: ModeloVinheta
  arte: ArteAbertura
  marca: DirecaoArte
  escolher: EscolherArte
  /** Cada parte pode ficar com a IA. */
  comIA?: boolean
}
function Parte({ parte, base, arte, marca, escolher, comIA }: PropsParte & { parte: Desenhada }) {
  const pe = useEditor((s) => ehVertical(s.fontes))
  const ids = OPCOES_ARTE[parte] as readonly string[]
  const { ref, estilo } = useEncaixe<HTMLDivElement>({ n: ids.length, razao: pe ? 9 / 16 : 16 / 9, pe: 21, vao: 9, max: 280, min: 46 })
  const { kit, arranjo, revela, cenario, ritmo, logo } = arte
  // (trocar o movimento não refaz os cartões do movimento: só os do cenário, que mostram ele)
  const outra = parte !== 'cenario' ? cenario : logo && revela ? revela : arranjo
  const cartoes = useMemo(() => {
    const resto = parte !== 'cenario' ? { cenario: outra } : logo && revela ? { revela: outra } : { arranjo: outra }
    return (OPCOES_ARTE[parte] as readonly string[]).map((id) => {
      const a = { id: kit.id, kit, arranjo: 'moldura', cenario: 'liso', ritmo, ...(logo && { logo }), ...resto, [parte]: id } as ArteAbertura
      return { id, modelo: vestirArte(base, a), quando: parte === 'revela' ? momentoDaLogo(a, VOLTA_ARTE) : undefined }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parte, base, kit, outra, ritmo, logo, !revela])
  const clicar = useMemo(() => (id: string) => escolher(parte, id as never), [parte, escolher])
  return (
    <section className={parte === 'cenario' ? 'jacenario' : 'jaarranjo'} aria-label={NOME_PARTE[parte]}>
      <header>
        <h3>{NOME_PARTE[parte]}</h3>
        {comIA && <Livre on={!marca[parte]} soltar={() => marca[parte] && escolher(parte, null)} />}
      </header>
      <div className="jagrade">
        <div ref={ref} className="jacartas" style={estilo}>
          {cartoes.map(({ id, modelo, quando }) => (
            <Cartao key={id} id={id} n={(NOMES_ARTE[parte] as Record<string, readonly [string, string]>)[id][0]} dica={dicaDe(parte, id)} modelo={modelo} quando={quando} on={marca[parte] === id} escolher={clicar} />
          ))}
        </div>
      </div>
    </section>
  )
}
/** Devolve esta parte à IA. */
const Livre = ({ on, soltar }: { on: boolean; soltar: () => void }) => (
  <button type="button" className="espil ia" aria-pressed={on} onClick={soltar}>
    <IconeIA />A Zivo IA decide
  </button>
)

const RITMOS = OPCOES_ARTE.ritmo.map((id) => ({ id: id as string, n: NOMES_ARTE.ritmo[id][0], dica: NOMES_ARTE.ritmo[id][1] }))
const COM_IA = [{ id: '', n: 'A Zivo IA decide', ia: true, peso: 1.7 }, ...RITMOS]
export function OpcoesArte(p: PropsParte) {
  const { arte, marca, escolher, comIA } = p
  // (com a logo dela, o movimento é o jeito de a logo aparecer)
  const [move, atras] = partesDaArte(!!arte.logo && !!arte.revela) as Desenhada[]
  return (
    <div className="jaops">
      <Parte key={move} {...p} parte={move} />
      <Parte {...p} parte={atras} />
      <section className="jaritmo" aria-label="Ritmo">
        <h3>Ritmo</h3>
        <Escolha rotulo="Ritmo" atual={marca.ritmo ?? ''} escolher={(id) => escolher('ritmo', (id || null) as DirecaoArte['ritmo'])} opcoes={comIA ? COM_IA : RITMOS} />
      </section>
    </div>
  )
}
