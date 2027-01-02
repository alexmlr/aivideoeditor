// Barra embaixo da prévia, a mesma em todas as etapas (e no quadro do Upload): enquadrar, grade e tela cheia numa pílula e,
// ao lado dela, as legendas (ligar e desligar). Em Mídias, os botões da mídia selecionada ficam noutra pílula, à esquerda. Com
// espaço, os botões têm nome; sem espaço, ficam só os ícones (previa.css).
import type { ReactNode } from 'react'
import { BotaoGrade } from './BotaoGrade'
import { Traco } from './ControleVoz'
import type { IdDica } from './dicas'
import { IC_LEGENDA } from './legendas'
import './previa.css'

interface PropsBotao {
  /** O desenho do ícone (24 × 24, só o traço). */
  d: string
  nome?: string
  dica: string
  /** A explicação do Zivo, no lugar do title. */
  zivo?: IdDica
  classe?: string
  parado?: boolean
  apertado?: boolean
  aoClicar: () => void
}

export function BotaoBarra({ d, nome, dica, zivo, classe, parado, apertado, aoClicar }: PropsBotao) {
  return (
    <button
      type="button"
      className={'pbbt' + (classe ? ' ' + classe : '')}
      aria-label={dica}
      title={zivo ? undefined : dica}
      data-zivo={zivo}
      aria-pressed={apertado}
      disabled={parado}
      onClick={(e) => {
        e.stopPropagation()
        aoClicar()
      }}
    >
      <Traco d={d} />
      {nome && <span className="pbnome">{nome}</span>}
    </button>
  )
}

const ABRIR = 'M4 9V6.5A2.5 2.5 0 0 1 6.5 4H9M15 4h2.5A2.5 2.5 0 0 1 20 6.5V9M20 15v2.5a2.5 2.5 0 0 1-2.5 2.5H15M9 20H6.5A2.5 2.5 0 0 1 4 17.5V15'
const FECHAR = 'M9 4v2.5A2.5 2.5 0 0 1 6.5 9H4M20 9h-2.5A2.5 2.5 0 0 1 15 6.5V4M15 20v-2.5a2.5 2.5 0 0 1 2.5-2.5H20M4 15h2.5A2.5 2.5 0 0 1 9 17.5V20'

interface Props {
  rotulo: string
  /** Os botões da mídia selecionada (só em Mídias). */
  midia?: ReactNode
  /** Mostrar ou esconder a legenda (depois da transcrição). */
  legendas?: { on: boolean; mudar: () => void }
  /** Sem vídeo para enquadrar: só o último botão. */
  semVideo?: boolean
  parada?: boolean
  dicaEnq: string
  /** Enquadrar é o próximo passo: o botão pulsa devagar. */
  chamaEnq?: boolean
  aoEnquadrar: () => void
  /** O último botão: a tela cheia ou, onde ela não existe, o que aumenta a prévia. */
  tela: { nome: string; dica: string; aberta?: boolean; aoClicar: () => void }
}

export function BarraPrevia({ rotulo, midia, legendas, semVideo, parada, dicaEnq, chamaEnq, aoEnquadrar, tela }: Props) {
  return (
    <div className="prevbarra" role="toolbar" aria-label={rotulo}>
      {midia && (
        <div className="pbgrupo pbesq" role="group" aria-label="Mídia selecionada">
          <span className="pbtit">Mídia</span>
          {midia}
        </div>
      )}
      {legendas && (
        <button type="button" className="pbgrupo pbleg" role="switch" aria-checked={legendas.on} aria-label="Legendas" data-zivo="legver" onClick={legendas.mudar}>
          <Traco d={IC_LEGENDA} />
          <span>Legendas</span>
          <i aria-hidden="true" />
        </button>
      )}
      <div className="pbgrupo pbdir">
        {!semVideo && <BotaoBarra d="M7 3v11.5A2.5 2.5 0 0 0 9.5 17H21M3 7h11.5A2.5 2.5 0 0 1 17 9.5V21" nome="Enquadrar" dica={dicaEnq} zivo="enquadrar" classe={chamaEnq ? 'proxpasso' : undefined} parado={parada} aoClicar={aoEnquadrar} />}
        {!semVideo && <BotaoGrade />}
        <BotaoBarra d={tela.aberta ? FECHAR : ABRIR} nome={tela.nome} dica={tela.dica} zivo={tela.aberta ? undefined : 'tela'} apertado={tela.aberta} parado={parada} aoClicar={tela.aoClicar} />
      </div>
    </div>
  )
}
