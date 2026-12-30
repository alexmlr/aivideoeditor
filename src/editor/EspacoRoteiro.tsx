// Um espaço em branco no roteiro de Mídias: a pessoa mudou um bloco do vídeo de lugar (ou abriu um espaço) e ali
// a tela fica preta. Clicar nele leva a agulha para lá; a coluna ao lado recebe um motion, e o × fecha o espaço.
import { memo } from 'react'
import { useAgora } from './agora'
import { Traco } from './ControleVoz'
import { fmtSeg } from './FaixaVideo'
import { controlarBloco } from './controle'
import { irAoBloco, mudarEspaco, useSelVideo } from './montagemVideo'
import './espacoRoteiro.css'

export const EspacoRoteiro = memo(function EspacoRoteiro({ uid, s }: { uid: number; s: number }) {
  const on = useSelVideo((v) => !!v.sel?.vao && v.sel.uid === uid)
  const agora = useAgora((a) => a.vao === uid)
  const vai = () => {
    irAoBloco(uid, true)
    controlarBloco({ uid, vao: true })
  }
  return (
    <div className={'row esprot' + (agora ? ' playing' : '') + (on ? ' on' : '')} data-vao={uid}>
      <div className="gut" />
      <div className="vc" />
      <div
        className="ac"
        role="button"
        tabIndex={0}
        title="Aqui a tela fica preta. Ponha uma mídia ou um motion, ou feche o espaço"
        onClick={vai}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return
          e.preventDefault()
          vai()
        }}
      >
        <span className="esptx">
          Espaço em branco<small>{fmtSeg(s)}</small>
        </span>
        <button type="button" className="espx" title="Fechar o espaço" aria-label={'Fechar o espaço em branco de ' + fmtSeg(s)} onClick={(e) => (e.stopPropagation(), mudarEspaco(uid, 0))}>
          <Traco d="M7 7l10 10M17 7L7 17" />
        </button>
      </div>
    </div>
  )
})
