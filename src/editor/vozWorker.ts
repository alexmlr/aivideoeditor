// Contas pesadas do Tratamento de áudio, fora da tela: analisar a gravação e calcular o volume final.
import { calcularVolume, type PedidoVolume, type ResultadoVolume } from '../core/audio/agenda'
import type { PedacoIA } from '../core/audio/ia'
import { analisar, type Analise, type ParteMedir } from '../core/audio/medir'

export type PedidoVoz =
  | { tipo: 'analisar'; id: number; partes: { x?: Float32Array; falas: ParteMedir['falas']; palavras: ParteMedir['palavras'] }[]; sr: number }
  | { tipo: 'volume'; id: number; p: Omit<PedidoVolume, 'partes' | 'sr' | 'iaPedacos'> }
  | { tipo: 'ia'; id: number; pedacos: PedacoIA[] }
export type RespostaVoz = { id: number; analise?: Analise; volume?: ResultadoVolume; erro?: string }

/** O áudio das partes fica aqui: não volta a ser copiado a cada ajuste. */
let audio: Float32Array[] = []
let taxa = 16000
/** A voz da IA (16 kHz), mandada uma vez a cada pedaço novo. */
let ia: PedacoIA[] = []

self.onmessage = (e: MessageEvent<PedidoVoz>) => {
  const m = e.data
  const responder = (r: RespostaVoz) => (self as unknown as Worker).postMessage(r)
  try {
    if (m.tipo === 'analisar') {
      taxa = m.sr
      audio = m.partes.map((p, i) => p.x || audio[i])
      responder({ id: m.id, analise: analisar(m.partes.map((p, i) => ({ x: audio[i], sr: taxa, falas: p.falas, palavras: p.palavras }))) })
    } else if (m.tipo === 'ia') {
      ia = m.pedacos
      responder({ id: m.id })
    } else responder({ id: m.id, volume: calcularVolume({ ...m.p, partes: audio, sr: taxa, iaPedacos: ia }) })
  } catch (err) {
    responder({ id: m.id, erro: (err as Error).message || String(err) })
  }
}
