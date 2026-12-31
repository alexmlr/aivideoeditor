// Etapa Cortes (igual ao protótipo): prévia editada e linha do tempo à esquerda, roteiro editável à direita.
// Resumo ao lado do título, "Ordem das partes" (vídeo em várias partes), a comparação com o roteiro (opcional) e o botão
// que leva ao Tratamento da Voz.
import { COMO } from './cenas'
import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { resumoCortes } from '../core/cortes'
import { useTrechos } from './agora'
import { desligarGrade } from './BotaoGrade'
import { BotaoProxima } from './BotaoProxima'
import { BotaoComparar, FaixaComparacao, PainelComparacao, ResumoComparacao } from './ComparacaoRoteiro'
import { fmtT } from './enquadramento'
import { OrdemPartes } from './OrdemPartes'
import { previaAtual } from './previa'
import { SemVideo } from './Reabrindo'
import { ehVertical, useEditor } from './store'
import { TelaEdicao } from './TelaEdicao'
import './decupagem.css'

export function Cortes() {
  const pronto = useEditor((s) => s.pronto)
  const set = useEditor((s) => s.set)
  const temComparacao = useEditor((s) => !!s.comparacao)
  const { items, fontes, edDur } = useTrechos()
  const nav = useNavigate()
  // a grade ajuda no enquadramento (Upload); na Decupagem a prévia abre sem ela (o botão liga de novo, se quiser)
  useEffect(() => {
    if (pronto) desligarGrade()
  }, [pronto])
  if (!pronto) return <SemVideo etapa="cut" />

  const r = resumoCortes(items)
  // vídeo vertical: sobra espaço no meio. Com várias partes, elas são o centro, e o roteiro para comparar vira uma faixa; com uma só, ele fica ali
  const vertical = ehVertical(fontes)
  return (
    <TelaEdicao
      etapa="cut"
      modo="cut"
      titulo="Revise a decupagem"
      texto={
        <>
          {COMO.cut.faz} O <b className="destaque">play</b> já toca o vídeo com os cortes.
        </>
      }
      resumo={
        <div className="hstats">
          <span title="Falas cortadas"><b>{r.falas}</b> {r.falas === 1 ? 'fala' : 'falas'}</span>
          <span title="Pausas cortadas"><b>{r.pausas}</b> {r.pausas === 1 ? 'pausa' : 'pausas'}</span>
          <span title="Palavras cortadas"><b>{r.palavras}</b> {r.palavras === 1 ? 'palavra' : 'palavras'}</span>
          <span className="final"><b>{fmtT(edDur)}</b> final</span>
        </div>
      }
      // o resumo da comparação entra embaixo da prévia: ela diminui para os botões continuarem à vista
      ajuste={temComparacao}
      centro={
        vertical ? (
          <div className="meio">
            {fontes.length > 1 ? (
              <>
                <OrdemPartes grande />
                <FaixaComparacao />
              </>
            ) : (
              <PainelComparacao />
            )}
          </div>
        ) : undefined
      }
      cartao={
        <div className="card cutcard">
          {!vertical && fontes.length > 1 && <OrdemPartes />}
          {!vertical && <ResumoComparacao />}
          <div className="cutacoes">
            {!vertical && <BotaoComparar />}
            <BotaoProxima
              id="valida"
              zivo="au"
              aoClicar={() => {
                previaAtual.p?.pause()
                set({ cortesOk: true })
                nav('/audio')
              }}
            >
              Ir para Tratamento da Voz
            </BotaoProxima>
          </div>
        </div>
      }
    />
  )
}
