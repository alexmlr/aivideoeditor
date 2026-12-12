// Etapa Inserção de Mídias. Duas visões (botão no topo): "Pool de mídias" (padrão) — as mídias do usuário num pool
// com pastas, arrastadas para a linha do tempo ou para a caixa de uma fala — e "Por fala", a do protótipo:
// só o texto mantido nos cortes. Selecionar palavras da fala e "Buscar vídeo"
// procura no banco (Pixabay) ou no YouTube (só Creative Commons); o + envia uma imagem ou vídeo do computador.
// Os inserts aparecem por cima da prévia e têm faixa própria na linha do tempo. O cartão tem o resumo e "Ir para Motion".
import { Navigate, useNavigate } from 'react-router-dom'
import { rowKeepDur } from '../core/trechos'
import { useTrechos } from './agora'
import { definirVisao, usePool } from './pool'
import { PoolMidias } from './PoolMidias'
import { previaAtual } from './previa'
import { useEditor } from './store'
import { TelaEdicao } from './TelaEdicao'

export function Inserts() {
  const pronto = useEditor((s) => s.pronto)
  const validacaoOk = useEditor((s) => s.validacaoOk)
  const set = useEditor((s) => s.set)
  const { items, fontes, fps } = useTrechos()
  const nav = useNavigate()
  const visao = usePool((s) => s.visao)
  if (!pronto || !validacaoOk) return <Navigate to="/editor" replace />

  const ins = items.filter((i) => i.type === 'row' && !i.cut && i.v && i.v.kind !== 'ap' && rowKeepDur(i, fontes, fps) > 0)
  const up = ins.filter((i) => i.type === 'row' && i.v!.kind === 'up').length
  return (
    <TelaEdicao
      etapa="ed"
      modo="ed"
      titulo="Inserção de Mídias"
      texto={
        visao === 'pool'
          ? 'Envie suas imagens e vídeos para Minhas mídias e arraste cada um para a linha do tempo (entra no ponto onde você soltar) ou para a caixa de uma fala (entra junto com ela). Arraste o bloco na linha do tempo para mudar o lugar.'
          : 'Só o texto mantido nos cortes aparece aqui. Selecione palavras da fala (clique ou arraste) e clique em Buscar vídeo para procurar no banco com elas, ou use o + para enviar uma imagem ou vídeo do computador.'
      }
      resumo={
        <div className="visaoseg" role="radiogroup" aria-label="Modo de visualização">
          <button type="button" role="radio" aria-checked={visao === 'fala'} className={visao === 'fala' ? 'on' : ''} onClick={() => definirVisao('fala')}>
            ☰ Por fala
          </button>
          <button type="button" role="radio" aria-checked={visao === 'pool'} className={visao === 'pool' ? 'on' : ''} onClick={() => definirVisao('pool')}>
            ▦ Minhas mídias
          </button>
        </div>
      }
      centro={visao === 'pool' ? <PoolMidias /> : undefined}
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
