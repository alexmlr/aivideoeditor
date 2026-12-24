// Etapa Mídias e Motion Graphics: na coluna do meio, Minhas mídias (com pastas) e os templates de motion graphics. As
// mídias vão para a linha do tempo (entram no ponto onde são soltas) ou para a caixa de uma fala; os motions entram
// arrastando um template até a fala, marcando palavras no roteiro ou pela IA (painel "Inserir mídias com IA").
// Mídias e motions aparecem por cima da prévia e têm faixas próprias na linha do tempo.
import { useEffect } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { desligarGrade } from './BotaoGrade'
import { BotaoInsIA } from './BotaoInsercaoIA'
import { ColunaMeio } from './ColunaMeio'
import { previaAtual } from './previa'
import { JanelaRegenerar } from './RegenerarIA'
import { useEditor } from './store'
import { TelaEdicao } from './TelaEdicao'

export function Inserts() {
  const pronto = useEditor((s) => s.pronto)
  const cortesOk = useEditor((s) => s.cortesOk)
  const set = useEditor((s) => s.set)
  const nav = useNavigate()
  // como na Decupagem: a prévia abre sem a grade (o botão liga de novo, se quiser)
  useEffect(() => {
    if (pronto && cortesOk) desligarGrade()
  }, [pronto, cortesOk])
  if (!pronto || !cortesOk) return <Navigate to="/editor" replace />

  return (
    <TelaEdicao
      etapa="ed"
      modo="ed"
      titulo="Mídias e Motion Graphics"
      texto="Arraste suas mídias para a linha do tempo ou para a caixa de uma fala. Para um motion, arraste um template até a fala ou marque as palavras no roteiro; a IA também cria os dois para você."
      centro={<ColunaMeio />}
      cartao={
        <div className="card cutcard inscard">
          <BotaoInsIA />
          <JanelaRegenerar />
          <button
            type="button"
            className="export"
            id="irExportar"
            onClick={() => {
              previaAtual.p?.pause()
              set({ insertsOk: true, motionOk: true })
              nav('/exportacao')
            }}
          >
            Ir para a finalização
          </button>
        </div>
      }
    />
  )
}
