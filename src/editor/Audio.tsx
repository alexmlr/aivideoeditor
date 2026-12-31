// Etapa Tratamento da Voz: o layout da Decupagem, com os controles do som no meio, a onda na linha do tempo e o volume de
// cada fala no roteiro. O som é analisado e tratado no navegador; só o "Melhorar com Zivo IA" manda o áudio (nunca o vídeo). Aqui só a voz
// toca: a trilha e os efeitos ficam na etapa seguinte.
// "Original" e "Tratado", no alto do painel, escolhem o que sai no vídeo (e o que se ouve nas outras etapas).
import { COMO } from './cenas'
import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTrechos } from './agora'
import { desligarGrade } from './BotaoGrade'
import { BotaoProxima } from './BotaoProxima'
import { JanelaTrecho } from './JanelaTrecho'
import { PainelAudio } from './PainelAudio'
import { previaAtual } from './previa'
import { SemVideo } from './Reabrindo'
import { useEditor } from './store'
import { TelaEdicao } from './TelaEdicao'
import { agendarCalculo, calcularVoz } from './vozEstado'

/** Refaz a conta do volume a cada ajuste ou corte. Fica à parte para o arrasto de um controle não refazer a etapa inteira. */
function ContaDoVolume() {
  const audio = useEditor((s) => s.audio)
  const { items } = useTrechos()
  useEffect(() => agendarCalculo(), [items, audio])
  return null
}

export function Audio() {
  const pronto = useEditor((s) => s.pronto && s.cortesOk)
  const set = useEditor((s) => s.set)
  const nav = useNavigate()
  useEffect(() => {
    if (!pronto) return
    desligarGrade()
    void calcularVoz()
  }, [pronto])
  if (!pronto) return <SemVideo etapa="au" />
  return (
    <TelaEdicao
      etapa="au"
      modo="au"
      titulo="Tratamento da Voz"
      texto={
        <>
          {COMO.au.faz} Aperte o <b className="destaque">play</b> e ajuste enquanto ouve.
        </>
      }
      centro={
        <div className="meio">
          <div className="aumeio">
            <PainelAudio />
          </div>
          <JanelaTrecho />
          <ContaDoVolume />
        </div>
      }
      cartao={
        <div className="card cutcard">
          <div className="cutacoes">
            <BotaoProxima
              id="valida"
              zivo="ed"
              aoClicar={() => {
                previaAtual.p?.pause()
                set({ audioOk: true })
                nav('/inserts')
              }}
            >
              Ir para a Edição
            </BotaoProxima>
          </div>
        </div>
      }
    />
  )
}
