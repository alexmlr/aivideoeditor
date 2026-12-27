// O custo de "Decupar vídeo com IA": a transcrição das partes ainda sem texto e a decupagem.
import { montarPedido } from './decupagem'
import { charsPedidoPorDuracao, estimarDecupagem, estimarTranscricao, somar, type Estimativa } from './estimativaIA'
import type { EstadoEditor } from './store'

/** US$ de cada uma (null = ainda falta a duração de alguma parte). `tudo` = o vídeo inteiro, mesmo o que já foi transcrito. */
export function custosDoEnvio(ed: EstadoEditor, tudo = false): { transcrever: number; decupar: number } | null {
  if (!ed.fontes.length || ed.fontes.some((f) => !(f.dur && f.dur > 0))) return null
  const semTexto = ed.fontes.filter((f) => tudo || !f.tr).reduce((a, f) => a + (f.dur || 0), 0)
  const total = ed.fontes.reduce((a, f) => a + (f.dur || 0), 0)
  const chars =
    !semTexto && ed.segs?.length
      ? montarPedido(ed.segs, { fontes: ed.fontes, idioma: ed.idioma, falantes: ed.falantes, roteiro: ed.roteiro }).length
      : charsPedidoPorDuracao(total, ed.roteiro.trim().length)
  return { transcrever: estimarTranscricao(semTexto), decupar: estimarDecupagem(chars) }
}
export function estimativaEnvio(ed: EstadoEditor, tudo = false): Estimativa | null {
  const c = custosDoEnvio(ed, tudo)
  return c && somar({ nome: 'Transcrição (ElevenLabs)', usd: c.transcrever }, { nome: 'Decupagem (Claude)', usd: c.decupar })
}
