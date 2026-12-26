// Thread de áudio do navegador: passa o som da prévia pela cadeia que trata a voz (src/core/audio/cadeia.ts).
import type { AjusteTrecho } from '../core/audio/agenda'
import { CadeiaVoz, Limitador, type AjustesCadeia, type PerfilParte } from '../core/audio/cadeia'
import { Esticador } from '../core/audio/esticar'
import { aplicarIA, cursorIA, ondeEsta, ondeEstaMenor, PASSO, remendar, sobraGravado, type CursorIA, type PedacoIA, type Remendo, type VozIA } from '../core/audio/ia'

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
  /** A voz da IA (48 kHz), onde ela vale e quanto dela entra (0 a 1). */
  iaPedacos?: PedacoIA[]
  iaFaixas?: [number, number][]
  iaForca?: number
  /** As palavras regravadas ("Corrigir palavra"). */
  iaRemendos?: Remendo[]
  /** O vídeo está no tempo T no instante \`c\` do relógio do áudio (sincroniza a voz da IA). */
  sinc?: [number, number]
  tocando?: boolean
  /** A velocidade da prévia (1 = 100%). */
  veloc?: number
}

declare const sampleRate: number
declare const currentTime: number
declare const registerProcessor: (nome: string, c: unknown) => void
declare class AudioWorkletProcessor {
  readonly port: MessagePort
}

/** O som que chegou por último (120 ms, um canal): é com ele que se acha o ponto exato da gravação. */
const ULTIMO = 5760
/** Quanto dele basta para uma palavra regravada (60 ms). */
const CURTO = 2880
/** O relógio do vídeo erra até isto (s). */
const ERRO = 0.13
/** O relógio do vídeo só muda mais que isto num salto (s). */
const SALTO = 0.07
/** Depois de um salto, o som de antes ainda chega por este tempo (amostras). */
const RESTO = 1440
/** De quanto em quanto tempo o ponto achado é conferido (s): o navegador às vezes pula uns milésimos de som. */
const CONFERE = 0.2
/** O som gravado, sem a voz separada. */
const GRAVADO: VozIA = { sr: sampleRate, pedacos: [], faixas: [] }
/** Em quantos blocos se passa do ponto estimado para o exato, quando ele só foi achado com o som novo já tocando. */
const ACERTO = 4
/** Um ponto do vídeo: o tempo T no instante `c` do relógio do áudio. */
type Relogio = [t: number, c: number]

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
  private curAntes = cursorIA()
  /** O relógio do vídeo, como a tela mandou. */
  private rel: Relogio | null = null
  private tocando = false
  private remendos: Remendo[] = []
  /** As que estão tocando agora ou quase. */
  private perto: Remendo[] = []
  private ult = new Float32Array(ULTIMO)
  /** Quantas amostras seguidas já estão em `ult` (negativo: ainda chega o som de antes de um salto). */
  private seguidas = 0
  /** O relógio em uso para pôr o som novo, e o que se sabe dele: 0 = estimado, 1 = achado, 2 = achado amostra por amostra. */
  private uso: Relogio | null = null
  private certo = 0
  /** Quando conferir de novo (relógio do áudio). */
  private rever = 0
  private tenta = 0
  /** Quanto somar ao relógio do vídeo (s): o som chega sempre um pouco depois dele, e cada vez que o ponto é achado se aprende quanto. */
  private atraso = -0.025
  /** O relógio usado antes, enquanto se passa dele para o novo, e quantos blocos faltam. */
  private antes: Relogio | null = null
  private acerta = 0
  private ol = new Float32Array(128)
  private or = new Float32Array(128)
  /** A velocidade da prévia. Fora dos 100%, o que a IA põe no lugar da gravação é esticado aqui. */
  private veloc = 1
  private separa = false
  private estica = new Esticador((l, r, p) => {
    l.fill(0)
    r.fill(0)
    this.por(l, r, p / sampleRate, this.separa, this.curAntes)
  }, sampleRate)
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
      if (m.iaForca != null) this.ia = { ...this.ia, forca: m.iaForca }
      if (m.iaRemendos) {
        this.remendos = m.iaRemendos
        this.certo = 0
      }
      if (m.sinc) {
        this.rel = m.sinc
        // talvez um salto: confere com o som que chegar daqui para a frente
        this.seguidas = this.tocando ? -RESTO : 0
        this.certo = Math.min(this.certo, 1)
        this.rever = 0
      }
      if (m.tocando != null) {
        this.tocando = m.tocando
        if (!m.tocando) {
          this.uso = null
          this.estica.zerar()
        }
      }
      if (m.veloc != null && m.veloc !== this.veloc) {
        this.veloc = m.veloc
        this.uso = null
        this.estica.zerar()
      }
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
  /** Guarda o som como ele chega (antes de qualquer troca). */
  private guardar(l: Float32Array, r: Float32Array) {
    const n = l.length
    this.ult.copyWithin(0, n)
    for (let i = 0; i < n; i++) this.ult[ULTIMO - n + i] = (l[i] + r[i]) / 2
    this.seguidas += n
  }
  /**
   * Procura no som que acabou de chegar em que ponto exato da gravação ele está. `t` = o tempo T do começo deste bloco pelo
   * relógio em uso; devolve o certo, ou null (não deu para saber, ou o relógio em uso já está certo).
   */
  private achar(t: number, n: number, separada: boolean): number | null {
    const fim = t + n / sampleRate
    const m = this.perto[this.perto.length - 1]
    if (m?.ref) {
      if (this.certo === 2 || this.seguidas < CURTO || this.tenta++ % 4) return null
      const d = ondeEsta(m.ref, this.ult.subarray(ULTIMO - CURTO), (fim - m.refS!) * sampleRate - CURTO, ERRO * sampleRate)
      if (d == null) return null
      this.certo = 2
      return Math.abs(d) < 0.5 ? null : t + d / sampleRate
    }
    if (!separada || this.seguidas < ULTIMO || (this.certo && currentTime < this.rever) || this.tenta++ % 4) return null
    const p = this.ia.pedacos.find((x) => x.ref && fim - ULTIMO / sampleRate >= x.s && t < x.s + x.x.length / sampleRate)
    const e = p && ondeEstaMenor(p.ref!, this.ult, (fim - p.s) * sampleRate - ULTIMO, this.certo ? 2 * PASSO : ERRO * sampleRate)
    if (!e) return null
    // não é mais aqui (um salto pequeno, ou o som falhou): procura de novo, mais longe
    if (e.igual < 0.8) this.certo = 0
    // (num pedaço quase mudo a comparação não é segura: fica como está)
    if (e.igual < 0.95) return null
    this.rever = currentTime + CONFERE
    this.certo = Math.max(1, this.certo)
    return Math.abs(e.d) < 4 ? null : t + e.d / sampleRate
  }
  /** A voz da IA e as palavras regravadas no lugar do som de um bloco que começa no tempo T `t` (as palavras por cima). */
  private por(l: Float32Array, r: Float32Array, t: number, separada: boolean, c: CursorIA) {
    const tempo = (i: number) => t + i / sampleRate
    if (separada) aplicarIA(this.ia, l, r, 0, l.length, tempo, c)
    for (const m of this.perto) remendar(separada ? this.ia : GRAVADO, m, l, r, 0, l.length, tempo, c)
  }
  /** Põe o som novo no lugar do gravado, no ponto exato. `t0` = o tempo T do começo deste bloco pelo relógio do vídeo. */
  private trocar(l: Float32Array, r: Float32Array, t0: number, separada: boolean) {
    const { perto, ol, or } = this
    const n = l.length
    const agora = ([t, c]: Relogio) => t + (currentTime - c)
    const quase = t0 + this.atraso
    let t = this.uso ? agora(this.uso) : quase
    // um salto do vídeo: o ponto achado antes não vale mais, assim que o som de antes dele acabar de chegar
    if (!this.uso || (Math.abs(t - quase) > SALTO && currentTime - this.rel![1] >= -this.atraso)) {
      this.uso = [quase, currentTime]
      this.certo = 0
      this.acerta = 0
      t = quase
    }
    perto.length = 0
    for (const m of this.remendos) if (t > m.s - 0.15 && t < m.s + m.x.length / sampleRate + ERRO) perto.push(m)
    if (!perto.length) {
      // (cada palavra acha o ponto dela)
      this.certo = Math.min(this.certo, 1)
      if (!separada) {
        this.uso = null
        return
      }
    }
    const novo = this.achar(t, n, separada)
    if (novo != null) {
      // o que já estava tocando passa do ponto de antes para o certo sem estalo
      const toca = separada || perto.some((x) => Math.max(t, novo) > x.s)
      this.antes = this.uso
      this.acerta = toca ? ACERTO : 0
      this.uso = [novo, currentTime]
      t = novo
    }
    if (this.certo && Math.abs(t - quase) <= SALTO) this.atraso = Math.max(-ERRO, Math.min(ERRO, t - t0))
    if (this.acerta) {
      ol.set(l)
      or.set(r)
      this.por(ol, or, agora(this.antes!), separada, this.curAntes)
    }
    this.por(l, r, t, separada, this.cur)
    if (this.acerta) {
      for (let i = 0; i < n; i++) {
        const w = (ACERTO - this.acerta + i / n) / ACERTO
        l[i] = ol[i] * (1 - w) + l[i] * w
        r[i] = or[i] * (1 - w) + r[i] * w
      }
      this.acerta--
    }
  }
  /**
   * Fora dos 100%: o navegador já manda a gravação esticada, e a voz da IA e as palavras regravadas esticam aqui. O som que chega
   * não é mais igual ao do arquivo, e o lugar delas vem só do relógio (erra uns milésimos, que nesta velocidade não se notam).
   */
  private esticadas(l: Float32Array, r: Float32Array, [t0, c0]: Relogio, separada: boolean) {
    const { perto, ol, or, veloc, curAntes } = this
    const n = l.length
    const t = t0 + (currentTime - c0 + this.atraso) * veloc
    perto.length = 0
    for (const m of this.remendos) if (t > m.s - 0.2 && t < m.s + m.x.length / sampleRate + 0.2) perto.push(m)
    if (!separada && !perto.length) return this.estica.zerar()
    this.separa = separada
    const voz = separada ? this.ia : GRAVADO
    const b0 = sobraGravado(voz, perto, t, curAntes)
    const b1 = sobraGravado(voz, perto, t + (n * veloc) / sampleRate, curAntes)
    this.estica.passar(ol, or, t * sampleRate, veloc)
    for (let i = 0; i < n; i++) {
      const b = b0 + ((b1 - b0) * i) / n
      l[i] = l[i] * b + ol[i]
      r[i] = r[i] * b + or[i]
    }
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
    // no lugar do som gravado: a voz da IA (só ouvindo o tratado) e as palavras regravadas (sempre: são o que foi dito)
    const rel = this.rel
    const separada = this.c.ligada && this.ia.pedacos.length > 0 && this.ia.faixas.length > 0
    if ((som || this.perto.length) && rel && this.tocando && (separada || this.remendos.length)) {
      this.bl.set(l)
      this.br.set(r)
      l = this.bl
      r = this.br
      if (this.veloc !== 1) this.esticadas(l, r, rel, separada)
      else {
        this.guardar(l, r)
        this.trocar(l, r, rel[0] + (currentTime - rel[1]), separada)
      }
    } else if (this.seguidas > 0) this.seguidas = 0
    if (this.quieto * 128 < sampleRate) this.c.processar(l, r, sai[0][0], sai[0][1] || sai[0][0], l.length)
    return true
  }
}
registerProcessor('voz', Voz)

/** A última parada antes da caixa de som: a voz com a trilha e os efeitos não passa do limite (sem eles, sai igual). */
class Mesa extends AudioWorkletProcessor {
  private lim = new Limitador(sampleRate)
  private mudo = new Float32Array(128)
  constructor() {
    super()
    this.lim.teto = 1e9
    this.port.onmessage = (e: MessageEvent<number>) => (this.lim.teto = e.data)
  }
  process(ent: Float32Array[][], sai: Float32Array[][]) {
    const { lim } = this
    const l = ent[0]?.[0] || this.mudo
    const r = ent[0]?.[1] || l
    const [L, R] = sai[0]
    for (let i = 0; i < L.length; i++) {
      lim.passar(l[i], r[i])
      L[i] = lim.saiL
      R[i] = lim.saiR
    }
    return true
  }
}
registerProcessor('mesa', Mesa)
