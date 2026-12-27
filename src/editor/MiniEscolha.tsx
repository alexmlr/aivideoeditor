// Um pedaço do que foi escolhido para uma parte do vídeo: a cor do clima, a capa do template, a letra da legenda, o estilo da imagem ou as
// duas cores. Aparece no plano (PlanoEdicao.tsx), nas partes do modelo (ModeloEdicao.tsx) e ao lado das galerias (PainelEscolha.tsx).
import type { CSSProperties } from 'react'
import { AmostraEstilo } from './AmostraEstilo'
import type { ItemPlano } from './catalogoIA'
import { Traco } from './ControleVoz'
import { caraClima, nasCores, type Visual } from './escolhasIA'
import { IconeIA } from './IconeIA'
import { ICONES } from './iconesEdicao'
import { DemoLeg } from './LegendasAnimadas'
import { CapaKit } from './MiniMotion'
import './escolhasEdicao.css'

export function MiniEscolha({ k, visual }: { k: ItemPlano | 'cores'; visual: Visual }) {
  if (k === 'cores') {
    if (!visual.cores) return <MiniIA />
    return (
      <span className="esmini duas" style={{ '--c1': visual.cores[0], '--c2': visual.cores[1] } as CSSProperties}>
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
/** Fica com a IA. */
export const MiniIA = () => (
  <span className="esmini ic">
    <IconeIA />
  </span>
)
