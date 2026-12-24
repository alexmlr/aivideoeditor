// Botão "Inserir mídias com IA" (cartão da Inserção de Mídias): abre o painel das skills no centro da tela, com o resto
// desfocado (PainelSkillsIA). Embaixo do botão fica o resumo do que a IA fez na última vez.
import { useEffect } from 'react'
import { BarraViva } from './BarraViva'
import { fmtDur } from './formato'
import { IconeIA } from './IconeIA'
import { abrirInsIA, fecharInsIA, useInsIA } from './insercaoIA'
import { useMotion } from './motionEstado'
import { PainelSkillsIA } from './PainelSkillsIA'

export function BotaoInsIA() {
  const { ativo, enviando, erro, feito, lote } = useInsIA()
  // motions criados pela IA (skill Motion graphics): o andamento e o resultado ficam aqui embaixo
  const moBarra = useMotion((s) => s.barra)
  const moMsg = useMotion((s) => s.msg)
  const moOcupado = useMotion((s) => s.ocupado)
  // sair da etapa com o painel aberto
  useEffect(() => () => fecharInsIA(), [])

  const rotulo = enviando ? 'Inserindo com IA…' + (lote ? ' (parte ' + lote.i + ' de ' + lote.n + ')' : '') : 'Inserir mídias com IA'
  return (
    <div className="insia">
      <div className="iabts">
        <button
          type="button"
          className={'iabt' + (enviando ? ' indo' : '')}
          disabled={enviando || moOcupado}
          onClick={abrirInsIA}
          title="Abre as skills da IA: suas mídias, bancos de mídia, trilha, legendas e mais"
        >
          {enviando ? <span className="iagira" aria-hidden="true" /> : <IconeIA />}
          {rotulo}
        </button>
      </div>
      {!ativo && erro && <div className="iaerro">{erro}</div>}
      {!ativo && feito && (
        <div className="iafeito" title={feito.motivos.map((m) => fmtDur(m.ini) + ' · ' + m.nome + ': ' + m.motivo).join('\n')}>
          {feito.n === 1 ? '1 mídia inserida pela IA' : feito.n + ' mídias inseridas pela IA'} · Ctrl+Z desfaz
        </div>
      )}
      {moBarra && (
        <div className="iamobar" role="status">
          <div className="vbarl">
            <span>{moBarra.txt}</span>
            <b>{Math.round(moBarra.pct * 100)}%</b>
          </div>
          <BarraViva pct={moBarra.pct * 100} tipo="api" estado={moBarra.pct >= 1 ? 'ok' : 'viva'} />
        </div>
      )}
      {!ativo && !moBarra && moMsg && <div className="iafeito">{moMsg}</div>}
      {ativo && <PainelSkillsIA />}
    </div>
  )
}
