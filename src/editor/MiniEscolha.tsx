// Um pedaço do que foi escolhido para uma parte do vídeo: a cor do clima, a capa do template, a letra da legenda, uma das mídias da pessoa,
// o estilo das criadas ou as três cores. Aparece no plano (PlanoEdicao.tsx), nas partes do modelo (ModeloEdicao.tsx) e ao lado das galerias (PainelEscolha.tsx).
import { terceiraCor } from '../core/kits'
import type { CSSProperties } from 'react'
import { AmostraEstilo } from './AmostraEstilo'
import type { ItemPlano } from './catalogoIA'
import { Traco } from './ControleVoz'
import { caraClima, nasCores, type Visual } from './escolhasIA'
import { IconeIA } from './IconeIA'
import { ICONES } from './iconesEdicao'
import { DemoLeg } from './LegendasAnimadas'
import { CapaKit } from './MiniMotion'
import { usePool } from './pool'
import './escolhasEdicao.css'

export function MiniEscolha({ k, visual }: { k: ItemPlano | 'cores'; visual: Visual }) {
  if (k === 'cores') {
    if (!visual.cores) return <MiniIA />
    return (
      <span className="esmini tres" style={{ '--c1': visual.cores[0], '--c2': visual.cores[1], '--c3': terceiraCor(visual.cores) } as CSSProperties}>
        <i />
        <i />
        <i />
      </span>
    )
  }
  if (k === 'trilha' && visual.clima) {
    const { cores, d } = caraClima(visual.clima)!
    return (
      <span className="esmini clima" style={{ '--c1': cores[0], '--c2': cores[1] } as CSSProperties}>
        <Traco d={d} />
      </span>
    )
  }
  if (k === 'minhas') return <MiniMinhas ids={visual.minhas} />
  if (k === 'midias' && visual.midia)
    return (
      <span className="esmini">
        <AmostraEstilo id={visual.midia} />
      </span>
    )
  if (k === 'motions' && visual.kit)
    return (
      <span className="esmini">
        <CapaKit kit={nasCores(visual.kit, visual.cores)} parada />
      </span>
    )
  if (k === 'legendas' && visual.legenda)
    return (
      <span className="esmini leg">
        <DemoLeg estilo={visual.legenda.estilo} k={0} jeito={visual.legenda} texto="Aa" />
      </span>
    )
  return (
    <span className="esmini ic">
      <Traco d={ICONES[k]} />
    </span>
  )
}
/** A primeira que tiver uma miniatura. */
function MiniMinhas({ ids }: { ids: string[] }) {
  const thumb = usePool((s) => ids.flatMap((id) => s.midias.find((m) => m.id === id)?.thumb || [])[0])
  return <span className={'esmini' + (thumb ? '' : ' ic')}>{thumb ? <img alt="" src={thumb} draggable={false} /> : <Traco d={ICONES.minhas} />}</span>
}
/** Fica com a IA. */
export const MiniIA = () => (
  <span className="esmini ic">
    <IconeIA />
  </span>
)
