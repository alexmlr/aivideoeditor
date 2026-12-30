// O que ainda está sendo feito no vídeo aberto e se perderia ao sair dele: outro projeto, um projeto novo ou a página sendo atualizada. A
// pessoa é avisada antes, porque refazer o que é da IA custa de novo.
import { useClipes } from './clipes'
import { useDublar } from './dublagem'
import { pararEdicao, useEdicao } from './editarTudo'
import { exportando, pararExportacao, useExporta } from './exportaEstado'
import { useGeracaoIA, useRegenerar } from './geracaoIA'
import { useIntroIA } from './iaIntro'
import { useInsIA } from './insercaoIA'
import { useLegIA } from './legendasIA'
import { useMiniaturas } from './miniatura'
import { useMotion } from './motionEstado'
import { usePalavraIA } from './palavraIA'
import { usePublicar } from './publicar'
import { useSonsIA } from './sonsIA'
import { useEditor } from './store'
import { useTelaIA } from './telaIA'
import { useVozIA } from './vozIA'

export type EmAndamento = '' | 'exportar' | 'editar' | 'decupar' | 'ia'

export function emAndamento(): EmAndamento {
  if (exportando(useExporta.getState())) return 'exportar'
  if (useEdicao.getState().rodando) return 'editar'
  const { enviado, proc } = useEditor.getState()
  if (enviado && proc?.estados.includes('run')) return 'decupar'
  const midias = useGeracaoIA.getState()
  const intro = useIntroIA.getState()
  const daIA =
    midias.ocupado || midias.planejando || Object.keys(useRegenerar.getState().indo).length > 0 || useInsIA.getState().enviando ||
    useMotion.getState().ocupado || !!intro.indo || !!intro.pensando || !!useLegIA.getState().indo || !!useDublar.getState().indo || !!useTelaIA.getState().indo ||
    useClipes.getState().indo != null || usePublicar.getState().indo != null || useMiniaturas.getState().indo != null ||
    useVozIA.getState().fase === 'enviando' || usePalavraIA.getState().fase === 'gravando' || !!useSonsIA.getState().criando
  return daIA ? 'ia' : ''
}

/** A pessoa sai assim mesmo: o que gasta (ou ocupa a máquina) não continua sozinho. */
export function largarAndamento() {
  pararExportacao()
  pararEdicao()
}
