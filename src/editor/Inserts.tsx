// Etapa Inserts (igual ao protótipo): só o texto mantido nos cortes. Selecionar palavras da fala e "Buscar vídeo"
// procura no banco (Pixabay) ou no YouTube (só Creative Commons); o + envia uma imagem ou vídeo do computador.
// Os inserts aparecem por cima da prévia e têm faixa própria na linha do tempo. O cartão tem o resumo e "Ir para Motion".
import { Navigate, useNavigate } from 'react-router-dom'
import { rowKeepDur } from '../core/trechos'
import { useTrechos } from './agora'
import { previaAtual } from './previa'
import { useEditor } from './store'
import { TelaEdicao } from './TelaEdicao'

export function Inserts() {
  const pronto = useEditor((s) => s.pronto)
  const validacaoOk = useEditor((s) => s.validacaoOk)
  const set = useEditor((s) => s.set)
  const { items, fontes, fps } = useTrechos()
  const nav = useNavigate()
  if (!pronto || !validacaoOk) return <Navigate to="/" replace />

  const ins = items.filter((i) => i.type === 'row' && !i.cut && i.v && i.v.kind !== 'ap' && rowKeepDur(i, fontes, fps) > 0)
  const up = ins.filter((i) => i.type === 'row' && i.v!.kind === 'up').length
  return (
    <TelaEdicao
      etapa="ed"
      modo="ed"
      titulo="Escolha os inserts"
      texto="Só o texto mantido nos cortes aparece aqui. Selecione palavras da fala (clique ou arraste) e clique em Buscar vídeo para procurar no banco com elas, ou use o + para enviar uma imagem ou vídeo do computador."
      cartao={
        <div className="card cutcard inscard">
          <div className="lab">Resumo dos inserts</div>
          <div className="csg">
            <span><b>{ins.length}</b>inserts</span>
            <span><b>{up}</b>enviados</span>
            <span><b>{ins.length - up}</b>do banco</span>
          </div>
          <button
            type="button"
            className="export"
            id="irMotion"
            onClick={() => {
              previaAtual.p?.pause()
              set({ insertsOk: true })
              nav('/motion')
            }}
          >
            Ir para Motion
          </button>
          <div className="sub insnota">O XML para o Premiere é exportado na etapa Motion.</div>
        </div>
      }
    />
  )
}
