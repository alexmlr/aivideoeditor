// Etapa Inserção de Mídias: as mídias do usuário em Minhas mídias (com pastas), arrastadas para a linha do tempo ou
// para a caixa de uma fala. (A visão "Por fala" do protótipo, com a busca no Pixabay/YouTube, saiu da tela.)
// Os inserts aparecem por cima da prévia e têm faixa própria na linha do tempo. O cartão tem o resumo e "Ir para Motion".
import { useEffect } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { rowKeepDur } from '../core/trechos'
import { useTrechos } from './agora'
import { desligarGrade } from './BotaoGrade'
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
  // como na Decupagem e no Refinamento: a prévia abre sem a grade (o botão liga de novo, se quiser)
  useEffect(() => {
    if (pronto && validacaoOk) desligarGrade()
  }, [pronto, validacaoOk])
  if (!pronto || !validacaoOk) return <Navigate to="/editor" replace />

  const ins = items.filter((i) => i.type === 'row' && !i.cut && i.v && i.v.kind !== 'ap' && rowKeepDur(i, fontes, fps) > 0)
  const up = ins.filter((i) => i.type === 'row' && i.v!.kind === 'up').length
  return (
    <TelaEdicao
      etapa="ed"
      modo="ed"
      titulo="Inserção de Mídias"
      texto="Envie suas imagens e vídeos para Minhas mídias e arraste cada um para a linha do tempo (entra no ponto onde você soltar) ou para a caixa de uma fala (entra junto com ela). Arraste o bloco na linha do tempo para mudar o lugar."
      centro={<PoolMidias />}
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
