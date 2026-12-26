// O que a abertura (ou o encerramento) faz com os tempos do vídeo, esteja ela nele ou ainda só no painel.
import { useMemo } from 'react'
import { comVinhetas, soDela, trechoVinheta, type Vinheta } from '../core/vinheta'
import { fimDaFala, trechosDaGravacao, useTrechos } from './agora'
import { useEditor } from './store'

export interface Previsao {
  /** Quando ela entra e quando a fala seguinte começa (s do vídeo editado). */
  entra: number
  fala: number
  /** Entra depois de uma fala (o gancho), e não no começo. */
  gancho: boolean
  /** A duração do vídeo com ela. */
  total: number
}
export function usePrevisao(v: Vinheta): Previsao {
  const vinhetas = useEditor((s) => s.vinhetas)
  // (as falas mudaram: a conta também)
  const { items, fontes, fps } = useTrechos()
  const { lado, dur, passa, depois } = v
  return useMemo(() => {
    const { ranges, edDur } = trechosDaGravacao()
    const t = comVinhetas({ ranges, edDur }, [...vinhetas.filter((x) => x.lado !== lado), { lado, dur, passa, depois }], (uid) => fimDaFala(items, fontes, fps, uid))
    const r = trechoVinheta(t.ranges, lado)
    return r ? { entra: r.acc, fala: soDela(r)[1], gancho: lado === 'abre' && r.acc > 0.01, total: t.edDur } : { entra: 0, fala: dur, gancho: false, total: edDur + dur }
  }, [vinhetas, items, fontes, fps, lado, dur, passa, depois])
}
