// "Pedir por texto" (Tratamento da Voz): o usuário escreve o que quer no som da voz e o Claude, direto na API
// da Anthropic pela Edge Function "ajustar-audio" (a chave fica no servidor), devolve os ajustes. Só vai texto: o pedido, o
// que a análise mediu e os ajustes de agora. O áudio e o vídeo não saem do computador, e o tratamento roda aqui.
import { create } from 'zustand'
import { ajustesDaAnalise, diagnosticar } from '../core/audio/agenda'
import type { AjustesAudio } from '../core/audio/ajustes'
import { somarCustoIA } from './consumo'
import { andamento, chamarIA } from './funcaoIA'
import { conferirReceita, mesmaReceita, receitaDe, type MeuEstilo } from './painelVoz'
import { useEditor } from './store'
import { voltarAudio } from './tratamento'
import { useVoz } from './vozEstado'

export const MAX_PEDIDO = 600

export interface RespostaAjuste {
  /** O que mudou, em palavras. */
  explicacao: string
  /** O que foi pedido e estes controles não fazem. */
  naoDeu: string
  /** A IA acha que vale separar a voz (som pesado demais para os controles). */
  separarVoz: boolean
}
export const useAjusteIA = create<{
  fase: '' | 'pensando' | 'erro'
  /** Andamento estimado (0 a 1): a resposta vem de uma vez, então é pelo tempo esperado. */
  pct: number
  erro: string
  resposta: RespostaAjuste | null
  /** Os ajustes de antes e os que a IA deu: enquanto forem estes, dá para voltar. */
  antes: AjustesAudio | null
  dado: AjustesAudio | null
}>(() => ({ fase: '', pct: 0, erro: '', resposta: null, antes: null, dado: null }))

// outro vídeo: a resposta de antes não vale
const semEd = useEditor.subscribe((s, a) => {
  if (s.token !== a.token) useAjusteIA.setState({ fase: '', pct: 0, erro: '', resposta: null, antes: null, dado: null })
})
import.meta.hot?.dispose(semEd)

/** Confere o que voltou do servidor e separa os ajustes da explicação. */
export function lerAjuste(j: unknown): { receita: MeuEstilo; resposta: RespostaAjuste } | null {
  const o = (j ?? {}) as { ajustes?: unknown; explicacao?: unknown; nao_deu?: unknown; separar_voz?: unknown }
  const receita = conferirReceita(o.ajustes)
  if (!receita) return null
  const txt = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 400) : '')
  return { receita, resposta: { explicacao: txt(o.explicacao), naoDeu: txt(o.nao_deu), separarVoz: o.separar_voz === true } }
}

const ESPERADO = 7
export async function pedirAjuste(pedido: string): Promise<void> {
  const texto = pedido.trim().slice(0, MAX_PEDIDO)
  const { analise, volume } = useVoz.getState()
  if (!texto || !analise || useAjusteIA.getState().fase === 'pensando') return
  const tk = useEditor.getState().token
  const a = useEditor.getState().audio
  useAjusteIA.setState({ fase: 'pensando', pct: 0.03, erro: '', resposta: null, antes: null, dado: null })
  const parar = andamento(ESPERADO, (pct) => useAjusteIA.setState({ pct }))
  try {
    const lufs = volume?.antesLufs ?? analise.voz
    const r = await chamarIA('ajustar-audio', {
      pedido: texto,
      gravacao: diagnosticar(analise, lufs).map((d) => ({ n: d.n, txt: d.txt })),
      lufs: { gravacao: Math.round(lufs * 10) / 10, agora: volume && a.ligado ? Math.round(volume.depoisLufs * 10) / 10 : null },
      agora: { ...receitaDe(a), ia: a.ia },
      sugerido: { ...ajustesDaAnalise(analise) },
    })
    const j: { custo?: number } = await r.json().catch(() => ({}))
    somarCustoIA(j.custo)
    const lido = lerAjuste(j)
    if (!lido) throw new Error('A Zivo IA respondeu num formato inesperado.')
    parar()
    useAjusteIA.setState({ pct: 1 })
    await new Promise((ok) => setTimeout(ok, 350))
    if (tk !== useEditor.getState().token) return
    const antes = useEditor.getState().audio
    // nada mudou (o pedido não era sobre a voz, ou já estava assim): não há o que desfazer
    if (mesmaReceita(antes, lido.receita)) {
      useAjusteIA.setState({ fase: '', resposta: lido.resposta })
      return
    }
    const dado: AjustesAudio = { ...antes, ...lido.receita, estilo: 'meu', ligado: true }
    useEditor.setState({ audio: dado })
    useVoz.setState({ original: false })
    useAjusteIA.setState({ fase: '', resposta: lido.resposta, antes, dado })
  } catch (e) {
    useAjusteIA.setState({ fase: 'erro', erro: (e as Error).message || String(e) })
  } finally {
    parar()
    useAjusteIA.setState((s) => ({ pct: 0, fase: s.fase === 'pensando' ? '' : s.fase }))
  }
}

/** Volta aos ajustes de antes do pedido. */
export function voltarAjuste() {
  const { antes } = useAjusteIA.getState()
  if (antes) useEditor.setState(voltarAudio(antes))
  useAjusteIA.setState({ resposta: null, antes: null, dado: null })
}
