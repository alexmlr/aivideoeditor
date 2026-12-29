// Etapa Mídias e Motion Graphics: na coluna do meio, Minhas mídias (com pastas), as aberturas, os motions e as legendas. As
// mídias vão para a linha do tempo (entram no ponto onde são soltas) ou para a caixa de uma fala; os motions entram
// arrastando um deles do template até a fala, marcando palavras no roteiro ou pela IA.
// Mídias e motions aparecem por cima da prévia e têm faixas próprias na linha do tempo.
import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { AvisosIA } from './AvisosIA'
import { desligarGrade } from './BotaoGrade'
import { BotaoProxima } from './BotaoProxima'
import { ColunaMeio } from './ColunaMeio'
import { previaAtual } from './previa'
import { SemVideo } from './Reabrindo'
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
  if (!pronto || !cortesOk) return <SemVideo etapa="ed" />

  return (
    <TelaEdicao
      etapa="ed"
      modo="ed"
      titulo="Mídias e Motion Graphics"
      texto="Arraste suas mídias para a linha do tempo ou para a caixa de uma fala. Para um motion, abra um dos templates e arraste até a fala ou marque as palavras no roteiro; a IA também cria os dois para você."
      centro={<ColunaMeio />}
      cartao={
        <div className="card cutcard inscard">
          <AvisosIA />
          <JanelaRegenerar />
          <BotaoProxima
            id="irExportar"
            aoClicar={() => {
              previaAtual.p?.pause()
              set({ insertsOk: true, motionOk: true })
              nav('/exportacao')
            }}
          >
            Ir para a finalização
          </BotaoProxima>
        </div>
      }
    />
  )
}
