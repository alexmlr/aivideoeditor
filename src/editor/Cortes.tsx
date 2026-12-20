// Etapa Cortes (igual ao protótipo): prévia editada e linha do tempo à esquerda, roteiro editável à direita.
// Resumo ao lado do título, "Ordem das partes" (vídeo em várias partes), a comparação com o roteiro (opcional) e o botão
// que leva ao Tratamento de áudio.
import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { aplicarOrdem, resumoCortes } from '../core/cortes'
import { ordemPartes } from '../core/partes'
import { useTrechos } from './agora'
import { desligarGrade } from './BotaoGrade'
import { BotaoComparar, PainelComparacao, ResumoComparacao } from './ComparacaoRoteiro'
import { fmtT } from './enquadramento'
import { fmtDur } from './formato'
import { previaAtual } from './previa'
import { ehVertical, useEditor } from './store'
import { TelaEdicao } from './TelaEdicao'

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
  if (!pronto) return <Navigate to="/editor" replace />

  const r = resumoCortes(items)
  // vídeo vertical: sobra espaço no meio, e ficam ali o roteiro para comparar (no horizontal, abre numa janela) e a ordem das partes
  const vertical = ehVertical(fontes)
  return (
    <TelaEdicao
      etapa="cut"
      modo="cut"
      titulo="Revise a decupagem"
      texto={
        <>
          Aperte o <b className="destaque">play</b> para assistir ao vídeo já com os cortes aplicados.
        </>
      }
      resumo={
        <div className="hstats">
          <span><b>{r.falas}</b> falas</span>
          <span><b>{r.pausas}</b> pausas</span>
          <span><b>{r.palavras}</b> palavras</span>
          <span><b>{fmtT(edDur)}</b> final</span>
        </div>
      }
      // o resumo da comparação entra embaixo da prévia: ela diminui para os botões continuarem à vista
      ajuste={temComparacao}
      centro={
        vertical ? (
          <div className="meio">
            <PainelComparacao />
            {fontes.length > 1 && <OrdemPartes />}
          </div>
        ) : undefined
      }
      cartao={
        <div className="card cutcard">
          {!vertical && fontes.length > 1 && <OrdemPartes />}
          {!vertical && <ResumoComparacao />}
          <div className="cutacoes">
            {!vertical && <BotaoComparar />}
            <button
              type="button"
              className="export"
              id="valida"
              onClick={() => {
                previaAtual.p?.pause()
                set({ cortesOk: true })
                nav('/audio')
              }}
            >
              Ir para Tratamento de Áudio
            </button>
          </div>
        </div>
      }
    />
  )
}

/** Quadrinhos na ordem atual das partes: arrastar ou ← → reordena (offsets, tempos e roteiro acompanham). */
function OrdemPartes() {
  const fontes = useEditor((s) => s.fontes)
  const [de, setDe] = useState<number | null>(null)
  const [alvo, setAlvo] = useState<number | null>(null)
  const o = ordemPartes(fontes)
  const mover = (a: number, b: number) => {
    if (a === b || b < 0 || b >= o.length) return
    const n = o.slice()
    const [x] = n.splice(a, 1)
    n.splice(b, 0, x)
    const ed = useEditor.getState()
    const res = aplicarOrdem(ed.fontes, ed.items, n)
    // a prévia para e volta ao começo do 1º trecho
    previaAtual.p?.voltarAoInicio()
    ed.set({ fontes: res.fontes })
    ed.setItems(res.items)
  }
  return (
    <div className="partes">
      <div className="lab">Ordem das partes · arraste para reordenar</div>
      <div className="ptiles">
        {o.map((i, k) => (
          <div
            key={fontes[i].id}
            className={'ptile' + (de === k ? ' arrastando' : '') + (alvo === k && de !== k ? ' alvo' : '')}
            title={fontes[i].name}
            draggable
            onDragStart={(e) => {
              setDe(k)
              e.dataTransfer.effectAllowed = 'move'
              e.dataTransfer.setData('text/plain', String(k))
            }}
            onDragEnd={() => (setDe(null), setAlvo(null))}
            onDragOver={(e) => {
              if (de == null) return
              e.preventDefault()
              e.dataTransfer.dropEffect = 'move'
              setAlvo(k)
            }}
            onDragLeave={() => setAlvo((a) => (a === k ? null : a))}
            onDrop={(e) => {
              e.preventDefault()
              const d = de
              setDe(null)
              setAlvo(null)
              if (d != null && d !== k) mover(d, k)
            }}
          >
            <div className="pth">{fontes[i].thumb && <img alt="" src={fontes[i].thumb} />}</div>
            <b>Parte {i + 1}</b>
            <span>{fontes[i].name}</span>
            <small>{fmtDur(fontes[i].dur)}</small>
            <div className="pmv">
              <button type="button" title="Mover para antes" disabled={k === 0} onClick={(e) => (e.stopPropagation(), mover(k, k - 1))}>
                ←
              </button>
              <button type="button" title="Mover para depois" disabled={k === o.length - 1} onClick={(e) => (e.stopPropagation(), mover(k, k + 1))}>
                →
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
