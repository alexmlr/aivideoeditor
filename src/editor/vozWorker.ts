// Contas pesadas do Tratamento de áudio, fora da tela: analisar a gravação, calcular o volume final e medir o vídeo
// editado antes e depois do tratamento (a nota da voz).
import { fecharVolume, medidasTratadas, soMedidas, tratarVideo, type Medidas, type PedidoVolume, type ResultadoVolume, type VideoTratado } from '../core/audio/agenda'
import type { PedacoIA, Remendo } from '../core/audio/ia'
import { analisar, type Analise, type ParteMedir } from '../core/audio/medir'
import { encaixar, type Encaixe, type PedidoEncaixe } from '../core/audio/palavra'

type Ditas = Pick<ParteMedir, 'falas' | 'palavras'>
export type PedidoVoz =
  | { tipo: 'analisar'; id: number; partes: ({ x?: Float32Array } & Ditas)[]; sr: number }
  | { tipo: 'volume'; id: number; p: Omit<PedidoVolume, 'partes' | 'sr' | 'iaPedacos' | 'iaRemendos'> }
  /** Mede o vídeo do último cálculo de volume (falas e palavras no tempo editado). */
  | ({ tipo: 'medir'; id: number } & Ditas)
  | { tipo: 'ia'; id: number; pedacos: PedacoIA[]; remendos: Remendo[] }
  /** "Corrigir palavra": encaixa cada versão da palavra nova na gravação (null = não coube). */
  | { tipo: 'encaixar'; id: number; pedidos: PedidoEncaixe[] }
export interface MedidasVideo {
  antes: Medidas
  depois: Medidas
}
export type RespostaVoz = { id: number; analise?: Analise; volume?: ResultadoVolume; medidas?: MedidasVideo; encaixes?: (Encaixe | null)[]; erro?: string }

/** O áudio das partes fica aqui: não volta a ser copiado a cada ajuste. */
let audio: Float32Array[] = []
let taxa = 16000
/** A voz da IA e as palavras regravadas (16 kHz), mandadas só quando mudam. */
let ia: PedacoIA[] = []
let remendos: Remendo[] = []
/** Muda com o áudio ou com a voz da IA: o que estava guardado não vale mais. */
let versao = 0

/** O vídeo tratado, sem o volume final: mudar só o volume ou o limitador não refaz a parte demorada. */
let base: { k: string; v: VideoTratado } | null = null
/** Até onde vale a pena guardar (20 min de vídeo editado ≈ 150 MB). */
const GUARDAR = 20 * 60 * 16000
/** O último resultado, até alguém pedir a medida. */
let ultimo: { x: Float32Array; sai: Float32Array; estouro: number; trechos: string } | null = null
let antes: { k: string; m: Medidas } | null = null

function volume(p: Omit<PedidoVolume, 'partes' | 'sr' | 'iaPedacos' | 'iaRemendos'>): ResultadoVolume {
  const { teto, ...ajustes } = p.ajustes
  const trechos = JSON.stringify(p.trechos)
  const k = JSON.stringify([versao, ajustes, p.agenda, p.extras, p.iaFaixas, p.iaForca, trechos, p.perfis.map((x) => [x.entradaDb, x.psd[10], x.psd[60]])])
  const v = base?.k === k ? base.v : tratarVideo({ ...p, partes: audio, sr: taxa, iaPedacos: ia, iaRemendos: remendos })
  base = v.z.length <= GUARDAR ? { k, v } : null
  const { sai, ...r } = fecharVolume(v, p.alvo, teto)
  ultimo = { x: v.x, sai, estouro: ajustes.estouro, trechos }
  return r
}

function medir(d: Ditas): MedidasVideo | undefined {
  if (!ultimo?.x.length || !d.palavras.length) return
  const { x, sai, estouro, trechos } = ultimo
  ultimo = null
  const conta = (y: Float32Array) => soMedidas(analisar([{ x: y, sr: taxa, ...d }]))
  const k = versao + trechos + d.palavras.length
  if (antes?.k !== k) antes = { k, m: conta(x) }
  return { antes: antes.m, depois: medidasTratadas(antes.m, conta(sai), estouro) }
}

self.onmessage = (e: MessageEvent<PedidoVoz>) => {
  const m = e.data
  const responder = (r: RespostaVoz) => (self as unknown as Worker).postMessage(r)
  try {
    if (m.tipo === 'analisar') {
      taxa = m.sr
      audio = m.partes.map((p, i) => p.x || audio[i])
      versao++
      responder({ id: m.id, analise: analisar(m.partes.map((p, i) => ({ x: audio[i], sr: taxa, falas: p.falas, palavras: p.palavras }))) })
    } else if (m.tipo === 'ia') {
      ia = m.pedacos
      remendos = m.remendos
      versao++
      responder({ id: m.id })
    } else if (m.tipo === 'encaixar') {
      const um = (p: PedidoEncaixe) => {
        try {
          return encaixar(p)
        } catch {
          return null
        }
      }
      responder({ id: m.id, encaixes: m.pedidos.map(um) })
    } else if (m.tipo === 'medir') responder({ id: m.id, medidas: medir({ falas: m.falas, palavras: m.palavras }) })
    else responder({ id: m.id, volume: volume(m.p) })
  } catch (err) {
    responder({ id: m.id, erro: (err as Error).message || String(err) })
  }
}
