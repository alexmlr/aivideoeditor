// Finalização: o vídeo pronto para assistir, o cartão de exportar (o vídeo em MP4 e o projeto para o Premiere e o DaVinci) e, embaixo, o que a
// Zivo IA prepara para a publicação. Exportar roda todo no navegador: o vídeo bruto não sai do computador.
import { useEffect } from 'react'
import { CAMADAS_MAX, insDe } from '../core/inserts'
import { rowKeepDur } from '../core/trechos'
import { useAbaPublicar } from './abaPublicar'
import { useTrechos } from './agora'
import { BotoesHistorico } from './BotoesHistorico'
import { CartaoExportar } from './CartaoExportar'
import { EditorShell } from './EditorShell'
import { fmtDur } from './formato'
import { JanelaPublicar } from './JanelaPublicar'
import { useModoLegenda } from './modoLegenda'
import { lembrarPasta } from './ondeSalvar'
import { ParaPublicar } from './ParaPublicar'
import { PlayerFinal } from './PlayerFinal'
import { SemVideo } from './Reabrindo'
import { ehVertical, useEditor } from './store'
import './finalizacao.css'

export function Exportacao() {
  const pronto = useEditor((s) => s.pronto)
  const insertsOk = useEditor((s) => s.insertsOk)
  const motions = useEditor((s) => s.motions)
  const { items, fontes, fps, edDur } = useTrechos()
  const legendas = useModoLegenda()
  const aba = useAbaPublicar((s) => s.aba)
  useEffect(() => void lembrarPasta(), [])
  if (!pronto || !insertsOk) return <SemVideo etapa="ex" />

  // (uma fala pode ter uma mídia em cada camada)
  const midias = items
    .flatMap((i) => (i.type === 'row' && !i.cut && rowKeepDur(i, fontes, fps) > 0 ? Array.from({ length: CAMADAS_MAX }, (_, c) => insDe(i, c)) : []))
    .filter((v) => v && v.kind !== 'ap').length
  const thumb = fontes[0]?.thumb
  return (
    <EditorShell etapa="ex">
      <div className={'upv expv' + (ehVertical(fontes) ? ' em-pe' : '')}>
        <div className="mhead">
          <div className="mhrow">
            <h1>Seu vídeo está pronto</h1>
            <div className="hstats">
              {midias > 0 && (
                <span>
                  <b>{midias}</b> {midias === 1 ? 'mídia' : 'mídias'}
                </span>
              )}
              {motions.length > 0 && (
                <span>
                  <b>{motions.length}</b> {motions.length === 1 ? 'motion' : 'motions'}
                </span>
              )}
              <span className="final">
                <b>{fmtDur(edDur)}</b> final
              </span>
            </div>
          </div>
          <BotoesHistorico />
        </div>

        <div className="exvideo">
          {/* a luz do vídeo em volta dele */}
          {thumb && <i style={{ backgroundImage: `url("${thumb}")` }} aria-hidden="true" />}
          <div>
            {/* (com um vídeo curto aberto na janela, só um dos dois toca) */}
            <PlayerFinal legendas={legendas === 'video'} parado={!!aba} />
          </div>
        </div>
        <div className="excel">
          <CartaoExportar />
        </div>
        <ParaPublicar />
      </div>
      {aba && <JanelaPublicar aba={aba} />}
    </EditorShell>
  )
}
