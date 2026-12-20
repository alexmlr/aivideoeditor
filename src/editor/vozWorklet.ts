// Thread de áudio do navegador: passa o som da prévia pela cadeia que trata a voz (src/core/audio/cadeia.ts).
import type { AjusteTrecho } from '../core/audio/agenda'
import { CadeiaVoz, type AjustesCadeia, type PerfilParte } from '../core/audio/cadeia'
import { aplicarIA, cursorIA, type PedacoIA, type VozIA } from '../core/audio/ia'

/** O que a prévia manda para cá. */
export interface MsgVoz {
  perfis?: PerfilParte[]
  ajustes?: AjustesCadeia
  /** Os ajustes de cada trecho com tratamento próprio (k = 1, 2...). */
  extras?: AjusteTrecho[]
  /** Ouvindo o tratado ou o original. */
  ligada?: boolean
  /** Parte, ganhos da fala que está tocando (dB) e o trecho em que ela está (0 = nenhum). */
  alvo?: [number, number, number, number]
  /** A voz da IA (48 kHz) e onde ela vale. */
  iaPedacos?: PedacoIA[]
  iaFaixas?: [number, number][]
  /** O vídeo está no tempo T no instante \`c\` do relógio do áudio (sincroniza a voz da IA). */
  sinc?: [number, number]
  tocando?: boolean
}

declare const sampleRate: number
declare const currentTime: number
declare const registerProcessor: (nome: string, c: unknown) => void
declare class AudioWorkletProcessor {
  readonly port: MessagePort
}

class Voz extends AudioWorkletProcessor {
  private c = new CadeiaVoz(sampleRate)
  private mudo = new Float32Array(128)
  private bl = new Float32Array(128)
  private br = new Float32Array(128)
  /** Pedaços seguidos sem som nenhum: depois de 1 s parado, não gasta processador. */
  private quieto = 0
  private base: AjustesCadeia | null = null
  private extras: AjusteTrecho[] = []
  private k = 0
  private ia: VozIA = { sr: sampleRate, pedacos: [], faixas: [] }
  private cur = cursorIA()
  private rel: [number, number] | null = null
  private tocando = false
  constructor() {
    super()
    this.port.onmessage = (e: MessageEvent<MsgVoz>) => {
      const m = e.data
      if (m.perfis) this.c.definirPerfis(m.perfis)
      if (m.extras) this.extras = m.extras
      if (m.ajustes) this.base = m.ajustes
      if (m.alvo) {
        this.c.alvo(m.alvo[0], m.alvo[1], m.alvo[2])
        this.k = m.alvo[3]
      }
      if (m.ajustes || m.extras || m.alvo) this.reajustar()
      if (m.ligada != null) this.c.ligada = m.ligada
      if (m.iaPedacos) this.ia = { ...this.ia, pedacos: m.iaPedacos }
      if (m.iaFaixas) this.ia = { ...this.ia, faixas: m.iaFaixas }
      if (m.sinc) this.rel = m.sinc
      if (m.tocando != null) this.tocando = m.tocando
    }
  }
  private aplicado: unknown = null
  private reajustar() {
    if (!this.base) return
    const x = this.k && this.extras[this.k - 1] ? this.extras[this.k - 1] : null
    const chave = x ?? this.base
    if (chave === this.aplicado && !x) return
    this.aplicado = chave
    this.c.ajustar(x ? { ...this.base, ...x } : this.base)
  }
  process(ent: Float32Array[][], sai: Float32Array[][]) {
    let l = ent[0]?.[0] || this.mudo
    let r = ent[0]?.[1] || l
    let som = false
    for (let i = 0; i < l.length; i++)
      if (l[i] || r[i]) {
        som = true
        break
      }
    this.quieto = som ? 0 : this.quieto + 1
    // a voz da IA no lugar do som original (só tocando e ouvindo o tratado)
    const rel = this.rel
    if (som && rel && this.tocando && this.c.ligada && this.ia.pedacos.length && this.ia.faixas.length) {
      this.bl.set(l)
      this.br.set(r)
      l = this.bl
      r = this.br
      const t0 = rel[0] + (currentTime - rel[1])
      aplicarIA(this.ia, l, r, 0, l.length, (i) => t0 + i / sampleRate, this.cur)
    }
    if (this.quieto * 128 < sampleRate) this.c.processar(l, r, sai[0][0], sai[0][1] || sai[0][0], l.length)
    return true
  }
}
registerProcessor('voz', Voz)
