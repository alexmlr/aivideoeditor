// A voz da câmera nos cortes do vídeo, no tempo do vídeo editado: o MP4 usa todos, e o WAV dos blocos com outra velocidade, só eles.
// Um corte na velocidade da gravação sai como está no arquivo. Os outros são esticados (ou encolhidos) sem mudar o tom, e o que a IA põe no
// lugar do som gravado (a voz separada, as palavras regravadas) entra neles antes disso, no ponto exato da gravação.
import { Tratador } from '../core/audio/agenda'
import { Esticador } from '../core/audio/esticar'
import { aplicarIA, cursorIA, temIA, type CursorIA, type VozIA } from '../core/audio/ia'
import { ZONA } from '../core/vinheta'
import type { VozExportar } from '../editor/vozEstado'
import type { Corte } from '../xml/gerarXml'

const SR = 48000
/** A passagem que tira o estalo de um corte (s). */
const EMENDA = 0.004
/** Quando a mesma fala segue em outra velocidade, um corte entra por cima do fim do outro por este tempo (s). */
const CRUZA = 0.01
/** Quanto som é lido a mais em volta de um pedaço esticado (amostras): até onde a busca do melhor encaixe chega, com folga. */
const MARGEM = 4800

const velDo = (c: Corte) => c.vel ?? 1
const camDo = (c: Corte) => c.camera ?? 0
/** O segundo corte começa onde o primeiro parou, no vídeo e na gravação. */
const continua = (x: Corte | undefined, y: Corte | undefined): boolean =>
  !!x && !!y && camDo(x) === camDo(y) && Math.abs(x.origemInicio + (x.seqFim - x.seqInicio) * velDo(x) - y.origemInicio) < 2e-3 && y.seqInicio - x.seqFim < 2e-3

/** O som de uma câmera (o AudioBufferSink da Mediabunny). */
export interface SomDaCamera {
  buffers(de: number, ate: number): AsyncIterable<{ buffer: AudioBuffer; timestamp: number; duration: number }>
}
export interface PedidoVozCortes {
  cortes: Corte[]
  som: (camera: number) => SomDaCamera | null
  /** Onde a parte começa no tempo T. */
  off: (camera: number) => number
  ia?: VozIA | null
  /** Passagem curta em cada ponta de todo corte (menos onde o som continua igual). */
  passagens?: boolean
}

/** Liga o som de uma câmera entre a e b (s do arquivo) a `saida`, num contexto em que `a` toca no instante `em`. */
async function ligarSom(ctx: OfflineAudioContext, saida: AudioNode, som: SomDaCamera, a: number, b: number, em: number) {
  for await (const wb of som.buffers(Math.max(0, a - 0.1), b)) {
    const v0 = Math.max(wb.timestamp, a)
    const v1 = Math.min(wb.timestamp + wb.duration, b)
    if (v1 - v0 <= 1e-4) continue
    const src = ctx.createBufferSource()
    src.buffer = wb.buffer
    src.connect(saida)
    src.start(em + v0 - a, v0 - wb.timestamp, v1 - v0)
  }
}

export class VozDosCortes {
  private o: PedidoVozCortes
  private ia: VozIA | null
  private cur: CursorIA = cursorIA()
  /** O corte que está sendo esticado, e o som da gravação em volta do ponto em que ele está (a partir da amostra `base`). */
  private est: { co: Corte; e: Esticador } | null = null
  private lido = { base: 0, l: new Float32Array(0), r: new Float32Array(0) }
  private k = 0

  constructor(o: PedidoVozCortes) {
    this.o = o
    this.ia = temIA(o.ia) && o.ia.sr === SR ? o.ia : null
  }

  /** O corte que toca no instante t do vídeo (null = nenhum: abertura, encerramento ou espaço em branco). */
  private corteEm(t: number): Corte | null {
    const { cortes } = this.o
    if (cortes[this.k] && t < cortes[this.k].seqInicio) this.k = 0
    while (this.k < cortes.length - 1 && t >= cortes[this.k].seqFim) this.k++
    const co = cortes[this.k]
    return co && t >= co.seqInicio - 0.01 && t <= co.seqFim + 0.01 ? co : null
  }
  /** O tempo T de um instante do vídeo, para os ganhos de cada fala. (Onde não há gravação não vale nada do que está preso a um ponto dela.) */
  tempoT(t: number): number {
    return this.em(this.corteEm(t), t)
  }
  private em = (co: Corte | null, t: number) => (co ? this.o.off(camDo(co)) + co.origemInicio + (t - co.seqInicio) * velDo(co) : ZONA.abre)
  /** O mesmo, para o que a IA põe no lugar do som: num corte esticado ela já entrou. */
  tempoIA(t: number): number {
    const co = this.corteEm(t)
    return this.em(co && velDo(co) === 1 ? co : null, t)
  }

  /** Liga a voz dos cortes entre a e b (s do vídeo) num contexto que começa em a. As chamadas seguem a ordem do vídeo. */
  async ligar(ctx: OfflineAudioContext, a: number, b: number) {
    const { cortes, som, passagens } = this.o
    for (let i = 0; i < cortes.length; i++) {
      const co = cortes[i]
      const v = velDo(co)
      const [antes, depois] = [cortes[i - 1], cortes[i + 1]]
      const [vem, vai] = [continua(antes, co), continua(co, depois)]
      const seca = passagens || v !== 1 ? EMENDA : 0
      const entra = !vem ? seca : velDo(antes) === v ? 0 : CRUZA
      const sai = !vai ? seca : velDo(depois) === v ? 0 : CRUZA
      const ini = co.seqInicio
      // (seguindo em outra velocidade, este ainda toca enquanto o outro entra)
      const fim = co.seqFim + (vai ? sai : 0)
      if (fim <= a || ini >= b) continue
      const sk = som(camDo(co))
      if (!sk) continue
      const forca = (t: number) => Math.max(0, Math.min(1, entra ? (t - ini) / entra : 1, sai ? (fim - t) / sai : 1))
      const [v0, v1] = [Math.max(a, ini), Math.min(b, fim)]
      if (v === 1) {
        let saida: AudioNode = ctx.destination
        if (entra || sai) {
          const g = ctx.createGain()
          g.gain.setValueAtTime(forca(a), 0)
          for (const p of [ini, ini + entra, fim - sai, fim]) if (p > a && p < b) g.gain.linearRampToValueAtTime(forca(p), p - a)
          g.connect(ctx.destination)
          saida = g
        }
        const s0 = co.origemInicio + (v0 - ini)
        await ligarSom(ctx, saida, sk, s0, s0 + (v1 - v0), v0 - a)
        continue
      }
      const i0 = Math.round(v0 * SR)
      const n = Math.round(v1 * SR) - i0
      if (n <= 0) continue
      const buf = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: SR })
      const [l, r] = await this.esticado(co, i0, n, vem && velDo(antes) === v ? antes : undefined)
      for (let k = 0; k < n; k++) {
        const f = forca((i0 + k) / SR)
        if (f === 1) continue
        l[k] *= f
        r[k] *= f
      }
      buf.copyToChannel(l, 0)
      buf.copyToChannel(r, 1)
      const src = ctx.createBufferSource()
      src.buffer = buf
      src.connect(ctx.destination)
      src.start(Math.max(0, Math.round(i0 - a * SR)) / SR)
    }
  }

  /** As n amostras de um corte com outra velocidade, a partir da amostra i0 do vídeo. `segue` = o corte de antes, de que este é a continuação. */
  private async esticado(co: Corte, i0: number, n: number, segue?: Corte): Promise<[Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>]> {
    const v = velDo(co)
    const p = (co.origemInicio + (i0 / SR - co.seqInicio) * v) * SR
    if (this.est?.co !== co) this.est = { co, e: this.est && segue && this.est.co === segue ? this.est.e : new Esticador(this.daqui, SR) }
    const base = Math.floor(p) - MARGEM
    await this.ler(camDo(co), base, Math.ceil(p + n * v) + MARGEM - base)
    const l = new Float32Array(n)
    const r = new Float32Array(n)
    this.est.e.passar(l, r, p, v)
    return [l, r]
  }
  private daqui = (l: Float32Array, r: Float32Array, p: number) => {
    const { base, l: L, r: R } = this.lido
    for (let i = 0; i < l.length; i++) {
      const k = p + i - base
      l[i] = L[k] ?? 0
      r[i] = R[k] ?? 0
    }
  }
  /** O som da câmera a partir da amostra `base` do arquivo, já com o que a IA põe no lugar. */
  private async ler(camera: number, base: number, n: number) {
    const ctx = new OfflineAudioContext(2, n, SR)
    const de = Math.max(0, base)
    await ligarSom(ctx, ctx.destination, this.o.som(camera)!, de / SR, (base + n) / SR, (de - base) / SR)
    const b = await ctx.startRendering()
    const [l, r] = [b.getChannelData(0), b.getChannelData(1)]
    const off = this.o.off(camera)
    if (this.ia) aplicarIA(this.ia, l, r, 0, n, (i) => off + (base + i) / SR, this.cur)
    this.lido = { base, l, r }
  }
}

/** A voz dos cortes com o tratamento da pessoa, em pedaços seguidos. A cadeia atrasa o som: ele entra nela sempre um pouco adiante. */
export class VozTratada {
  private voz: VozDosCortes
  private tr: Tratador
  /** Até onde a voz já entrou na cadeia (amostras). */
  private ja = 0
  constructor(voz: VozDosCortes, v: VozExportar) {
    this.voz = voz
    this.tr = new Tratador(SR, v.perfis, v.ajustes, v.agenda, v.extras, v.ia, v.ligada)
  }
  /** As amostras [de, ate) do vídeo. */
  async pedaco(de: number, ate: number): Promise<[Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>]> {
    const { voz, tr } = this
    const at = tr.cadeia.atraso
    const ini = this.ja
    const n = ate + at - ini
    const ctx = new OfflineAudioContext(2, n, SR)
    await voz.ligar(ctx, ini / SR, (ini + n) / SR)
    const ent = await ctx.startRendering()
    const l = new Float32Array(n)
    const r = new Float32Array(n)
    const em = (i: number) => (ini + i) / SR
    tr.processar(ent.getChannelData(0), ent.getChannelData(1), l, r, (i) => voz.tempoT(em(i)), (i) => voz.tempoIA(em(i)))
    this.ja = ate + at
    return [l.subarray(n - (ate - de)), r.subarray(n - (ate - de))]
  }
}
