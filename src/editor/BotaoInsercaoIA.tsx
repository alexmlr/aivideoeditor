// O andamento das funções de IA da etapa Mídias e Motion Graphics (no cartão, acima de "Ir para a finalização"): a
// inserção das suas mídias, os motions e as mídias geradas pelo Higgsfield. As funções em si ficam em cada aba (o
// painel abre pelo botão de IA de Minhas mídias e de Motion graphics); o antigo botão "Inserir mídias com IA" saiu.
import { useEffect } from 'react'
import { BarraViva } from './BarraViva'
import { fmtDur } from './formato'
import { useGeracaoIA } from './geracaoIA'
import { useInsIA } from './insercaoIA'
import { useMotion } from './motionEstado'
import { PainelSkillsIA } from './PainelSkillsIA'
import { fecharPainelIA, useSkills } from './skillsIA'

/** O painel das funções de IA da etapa (abre por abrirPainelIA); some ao sair da etapa. */
export function PainelIA() {
  const aberto = useSkills((s) => !!s.aberto)
  useEffect(() => () => fecharPainelIA(), [])
  return aberto ? <PainelSkillsIA /> : null
}

export function BotaoInsIA() {
  const { ativo, enviando, erro, feito, lote } = useInsIA()
  // motions criados pela IA (skill Motion graphics): o andamento e o resultado ficam aqui embaixo
  const moBarra = useMotion((s) => s.barra)
  const moMsg = useMotion((s) => s.msg)
  // mídias geradas (Gerar com IA)
  const ge = useGeracaoIA()

  return (
    <div className="insia">
      {enviando && (
        <div className="iamobar" role="status">
          <div className="vbarl">
            <span>Inserindo suas mídias com IA…{lote ? ' (parte ' + lote.i + ' de ' + lote.n + ')' : ''}</span>
          </div>
          <BarraViva pct={60} tipo="api" estado="viva" />
        </div>
      )}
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
      {!moBarra && moMsg && <div className="iafeito">{moMsg}</div>}
      {ge.barra && (
        <div className="iamobar" role="status">
          <div className="vbarl">
            <span>{ge.barra.txt}</span>
            <b>{Math.round(ge.barra.pct * 100)}%</b>
          </div>
          <BarraViva pct={ge.barra.pct * 100} tipo="api" estado="viva" />
        </div>
      )}
      {!ge.barra && ge.erro && <div className="iaerro">{ge.erro}</div>}
      {!ge.barra && ge.msg && <div className="iafeito">{ge.msg}</div>}
      <PainelIA />
    </div>
  )
}
