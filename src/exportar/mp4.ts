// MP4 final renderizado no navegador (WebCodecs, pela Mediabunny): o mesmo plano do XML — o vídeo decupado com o
// enquadramento de cada parte, os inserts por cima (com o dissolve de 12 quadros do XML), os motions, as legendas, a abertura e o
// encerramento por cima de tudo e, no áudio, a voz com os efeitos sonoros dos motions, a trilha e os efeitos. Nada sai do
// computador: o arquivo é gravado direto na pasta do projeto.
import { Tratador } from '../core/audio/agenda'
import { Limitador } from '../core/audio/cadeia'
import { misturar } from '../core/audio/sons'
import { slideDx, slideFora, zoomEfeito, type Efeito } from '../core/inserts'
import { MO_TPL, type Motion } from '../core/motion'
import type { Intervalo } from '../core/tipos'
import { COR_PASSA, pinturaEm, ZONA, ZOOM_IMAGEM, type Vinheta } from '../core/vinheta'
import type { Corte } from '../xml/gerarXml'
import type { Pintor } from '../editor/motionCenas'
import { cenasAntes, moDesenha, prepararFontesMo, quadroMo } from '../editor/motionDesenho'
import type { LegendaPronta } from '../editor/legendaDesenho'
import type { SonsExportar } from '../editor/sonsVideo'
import { desenharVinheta } from '../editor/vinhetaDesenho'
import type { VozExportar } from '../editor/vozEstado'
import { prepararVinheta } from './vinhetas'

const FPS = 30000 / 1001
const SR = 48000
const DISSOLVE = 12 // quadros, igual ao brollDissolveQuadros do XML

export interface CameraMp4 {
  arquivo: Blob
  enq?: { z: number; ox: number; oy: number; c?: [number, number, number, number]; r?: number }
  /** Onde a parte começa no tempo T. */
  off?: number
}
export interface InsertMp4 {
  inicio: number
  fim: number
  /** null = sem arquivo no computador (YouTube): fica de fora do MP4. */
  arquivo: Blob | null
  imagem: boolean
  /** Enquadramento da mídia (zoom e deslocamento no quadro). */
  enq?: { z: number; ox: number; oy: number; c?: [number, number, number, number]; r?: number }
  /** Transição na entrada e na saída (null = corte seco); sem o campo, dissolve nas duas, como no XML. */
  transicoes?: { entrada: { tipo?: string; quadros: number } | null; saida: { tipo?: string; quadros: number } | null }
  /** Opacidade (0 a 1). Sem ela: 100%. */
  op?: number
  /** Zoom lento do começo (inicio) ao fim da mídia (fimEfeito: sem a sobra colada na seguinte). */
  efeito?: Efeito
  fimEfeito?: number
  /** O pedaço do efeito que ela mostra (0 a 1), quando um momento de impacto a cortou. */
  efeitoEm?: [number, number]
  /** Vídeo com o áudio ligado e o volume (0 a 1). */
  audio?: boolean
  volume?: number
  /** Vídeo: de onde a mídia começa, em segundos. */
  desde?: number
  /** Camada (0 = a dos inserts; as de cima são desenhadas por cima, sem fundo preto). */
  camada?: number
}
export interface MotionMp4 {
  m: Motion
  inicio: number
  som: AudioBuffer | null
}
export interface EntradaMp4 {
  W: number
  H: number
  /** Duração do vídeo (s). Sem ela: até o fim do último corte. */
  dur?: number
  /** A abertura e o encerramento, com o lugar de cada um no vídeo. */
  vinhetas?: { v: Vinheta; r: Intervalo }[]
  cortes: Corte[]
  cameras: CameraMp4[]
  inserts: InsertMp4[]
  motions: MotionMp4[]
  /** As legendas gravadas na imagem (null = o vídeo sai sem elas). */
  legenda?: LegendaPronta | null
  /** Tratamento de áudio da voz (null = o som da câmera como está). */
  voz?: VozExportar | null
  /** A trilha e os efeitos sonoros do vídeo (num vídeo dublado, a voz vem com eles e a gravada não entra). */
  sons?: SonsExportar | null
  /** O enquadramento da câmera k no instante t (s): num vídeo curto em pé, a janela segue o rosto. Sem isto, o da câmera. */
  enqEm?: (k: number, t: number) => NonNullable<CameraMp4['enq']>
  /** Por cima de tudo, em cada instante (s). */
  porCima?: (c: CanvasRenderingContext2D, t: number) => void
  destino: WritableStream
  prog: (p: number) => void
  /** Cancelado pelo usuário. */
  parar?: () => boolean
}

type M = typeof import('mediabunny')
type Sink = InstanceType<M['VideoSampleSink']>
type Amostra = InstanceType<M['VideoSample']>

/** Puxa os quadros de um vídeo em ordem (os tempos pedidos crescem): decodifica cada pacote uma vez só. */
class Leitor {
  private gen: AsyncGenerator<Amostra | null> | null = null
  private ult: Amostra | null = null
  constructor(sink: Sink, tempos: number[]) {
    if (tempos.length) this.gen = sink.samplesAtTimestamps(tempos)
  }
  /** O quadro do próximo tempo da lista (null = o vídeo não tem quadro ali: repete o último). */
  async proximo(): Promise<Amostra | null> {
    if (!this.gen) return this.ult
    const r = await this.gen.next()
    if (r.done) return this.ult
    if (r.value) {
      if (this.ult && this.ult !== r.value) this.ult.close()
      this.ult = r.value
    }
    return this.ult
  }
  fechar() {
    this.ult?.close()
    this.ult = null
    this.gen?.return(undefined)
  }
}

/** Desenha cobrindo o quadro (object-fit: cover), com o zoom e o deslocamento do enquadramento. */
function cobrir(
  W: number,
  H: number,
  w: number,
  h: number,
  desenhar: (x: number, y: number, w: number, h: number) => void,
  enq?: { z: number; ox: number; oy: number; c?: [number, number, number, number]; r?: number },
  ctx?: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D,
) {
  const e = enq || { z: 1, ox: 0, oy: 0 }
  const s = Math.max(W / w, H / h) * e.z
  const dw = w * s
  const dh = h * s
  const cx = W / 2 + e.ox * W
  const cy = H / 2 + e.oy * H
  const x = cx - dw / 2
  const y = cy - dh / 2
  // recorte (esquerda, cima, direita, baixo em frações da mídia): só desenha a parte que sobra; rotação em volta do centro
  const c = e.c
  const temC = !!c && c.some((v) => v > 1e-4)
  const rot = e.r ? (e.r * Math.PI) / 180 : 0
  if (ctx && (temC || rot)) {
    ctx.save()
    if (rot) {
      ctx.translate(cx, cy)
      ctx.rotate(rot)
      ctx.translate(-cx, -cy)
    }
    if (temC) {
      ctx.beginPath()
      ctx.rect(x + dw * c![0], y + dh * c![1], dw * (1 - c![0] - c![2]), dh * (1 - c![1] - c![3]))
      ctx.clip()
    }
    desenhar(x, y, dw, dh)
    ctx.restore()
  } else desenhar(x, y, dw, dh)
}

export async function renderizarMp4(e: EntradaMp4): Promise<{ avisos: string[] }> {
  const Mb = await import('mediabunny')
  const avisos: string[] = []
  await prepararFontesMo(e.motions.map((x) => x.m))
  const { W, H, cortes } = e
  const dur = e.dur ?? (cortes.length ? cortes[cortes.length - 1].seqFim : 0)
  const N = Math.max(1, Math.round(dur * FPS))
  const tq = (i: number) => i / FPS

  // ---- entradas ----
  const entradas: InstanceType<M['Input']>[] = []
  const abrir = (b: Blob) => {
    const x = new Mb.Input({ formats: Mb.ALL_FORMATS, source: new Mb.BlobSource(b) })
    entradas.push(x)
    return x
  }
  const cams = await Promise.all(
    e.cameras.map(async (c) => {
      const inp = abrir(c.arquivo)
      const v = await inp.getPrimaryVideoTrack()
      const a = await inp.getPrimaryAudioTrack()
      if (v && !(await v.canDecode())) throw new Error('o navegador não decodifica o vídeo original (' + (await v.getCodecParameterString()) + ')')
      return { v, a: a && (await a.canDecode()) ? a : null, enq: c.enq }
    }),
  )
  // o corte de cada quadro (e o tempo no arquivo original); na abertura e no encerramento não há gravação
  const noVao = (co: Corte, t: number) => t < co.seqInicio - 0.01 || t > co.seqFim + 0.01
  const corteDe: (Corte | null)[] = []
  let ci = 0
  for (let i = 0; i < N; i++) {
    const t = tq(i)
    while (ci < cortes.length - 1 && t >= cortes[ci].seqFim) ci++
    const co = cortes[ci]
    corteDe.push(co && !noVao(co, t) ? co : null)
  }
  const leitoresCam = cams.map((c, k) => {
    if (!c.v) return null
    const tempos: number[] = []
    for (let i = 0; i < N; i++) {
      const co = corteDe[i]
      if (co && (co.camera ?? 0) === k) tempos.push(co.origemInicio + (tq(i) - co.seqInicio))
    }
    return new Leitor(new Mb.VideoSampleSink(c.v), tempos)
  })

  // som das mídias de vídeo com o áudio ligado (o tempo da mídia começa no início do insert, como a imagem)
  const somIns: { sink: InstanceType<M['AudioBufferSink']>; ini: number; fim: number; vol: number; mi: number }[] = []
  // inserts: vídeo (leitor próprio) ou imagem (bitmap)
  const ins = await Promise.all(
    e.inserts.map(async (x) => {
      const i0 = Math.ceil(x.inicio * FPS - 1e-6)
      const i1 = Math.min(N, Math.ceil(x.fim * FPS - 1e-6))
      if (!x.arquivo) return null
      try {
        if (x.imagem) {
          const bmp = await createImageBitmap(x.arquivo)
          return { i0, i1, bmp, leitor: null as Leitor | null, w: bmp.width, h: bmp.height, enq: x.enq, tr: x.transicoes, camada: x.camada || 0, op: x.op ?? 1, ef: x.efeito, em: x.efeitoEm, iEf: Math.ceil((x.fimEfeito ?? x.fim) * FPS - 1e-6) }
        }
        const inp = abrir(x.arquivo)
        const v = await inp.getPrimaryVideoTrack()
        if (!v || !(await v.canDecode())) throw new Error('formato não suportado')
        const d = await v.computeDuration()
        const mi = x.desde || 0
        if (x.audio) {
          const a = await inp.getPrimaryAudioTrack()
          if (a && (await a.canDecode())) somIns.push({ sink: new Mb.AudioBufferSink(a), ini: x.inicio, fim: Math.min(x.fim, x.inicio + d - mi), vol: x.volume ?? 1, mi })
        }
        const tempos: number[] = []
        // (num pedaço do vídeo, a mídia pode ter entrado antes dele)
        for (let i = Math.max(0, i0); i < i1; i++) tempos.push(Math.max(0, Math.min(mi + tq(i) - x.inicio, d - 0.05)))
        return { i0, i1, bmp: null, leitor: new Leitor(new Mb.VideoSampleSink(v), tempos), w: v.displayWidth, h: v.displayHeight, enq: x.enq, tr: x.transicoes, camada: x.camada || 0, op: x.op ?? 1, ef: x.efeito, em: x.efeitoEm, iEf: Math.ceil((x.fimEfeito ?? x.fim) * FPS - 1e-6) }
      } catch (err) {
        avisos.push('um insert ficou de fora do MP4 (' + ((err as Error).message || err) + ')')
        return null
      }
    }),
  )

  // a abertura e o encerramento: cada um é montado numa tela à parte e posto por cima de tudo, como na prévia
  const vins = await Promise.all(
    (e.vinhetas ?? []).map(async ({ v, r }) => {
      const i0 = Math.max(0, Math.ceil(r.acc * FPS - 1e-6))
      const i1 = Math.min(N, Math.ceil((r.acc + (r.e - r.s)) * FPS - 1e-6))
      const img = await prepararVinheta(v)
      const m = v.midia
      let bmp: ImageBitmap | null = null
      let leitor: Leitor | null = null
      try {
        if (m?.video) {
          const faixa = await abrir(m.arquivo).getPrimaryVideoTrack()
          if (!faixa || !(await faixa.canDecode())) throw new Error('formato não suportado')
          const d = await faixa.computeDuration()
          const tempos: number[] = []
          for (let i = i0; i < i1; i++) tempos.push(Math.max(0, Math.min((m.mi ?? 0) + tq(i) - r.acc, d - 0.05)))
          leitor = new Leitor(new Mb.VideoSampleSink(faixa), tempos)
        } else if (m) bmp = await createImageBitmap(m.arquivo)
      } catch (err) {
        avisos.push('a imagem ' + (v.lado === 'abre' ? 'da abertura' : 'do encerramento') + ' ficou de fora do MP4 (' + ((err as Error).message || err) + ')')
      }
      return { v, r, i0, i1, img, bmp, leitor }
    }),
  )
  const tela = document.createElement('canvas')
  tela.width = vins.length ? W : 1
  tela.height = vins.length ? H : 1
  const tc = tela.getContext('2d')!

  // ---- saída ----
  const temAvc = await Mb.canEncodeVideo('avc', { width: W, height: H })
  if (!temAvc) throw new Error('este navegador não codifica H.264 (use o Chrome ou o Edge atualizados)')
  const codecAudio = (await Mb.canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: SR })) ? 'aac' : 'opus'
  if (codecAudio !== 'aac') avisos.push('o áudio saiu em Opus (este navegador não codifica AAC)')
  const out = new Mb.Output({ format: new Mb.Mp4OutputFormat(), target: new Mb.StreamTarget(e.destino as WritableStream<import('mediabunny').StreamTargetChunk>, { chunked: true }) })
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const c = cv.getContext('2d', { alpha: false })!
  const vs = new Mb.CanvasSource(cv, { codec: 'avc', bitrate: Mb.QUALITY_HIGH })
  out.addVideoTrack(vs, { frameRate: FPS })
  const as = new Mb.AudioBufferSource({ codec: codecAudio, bitrate: Mb.QUALITY_HIGH })
  out.addAudioTrack(as)
  await out.start()

  // ---- áudio em blocos de 10 s: a voz dos cortes + os sons dos motions + a trilha e os efeitos ----
  const sinksAudio = cams.map((x) => (x.a ? new Mb.AudioBufferSink(x.a) : null))
  const BLOCO = 10
  let audioAte = 0
  const trat = e.voz && !e.sons?.dublado ? new Tratador(SR, e.voz.perfis, e.voz.ajustes, e.voz.agenda, e.voz.extras, e.voz.ia, e.voz.ligada) : null
  /** Voz tratada: até onde a câmera já entrou na cadeia (amostras). A cadeia atrasa o som: entra sempre um pouco adiante. */
  let vozAte = 0
  /** Liga a voz dos cortes entre a e b (s) num contexto que começa em a. */
  const vozDosCortes = async (ctx: OfflineAudioContext, a: number, b: number) => {
    if (e.sons?.dublado) return
    for (let i = 0; i < cortes.length; i++) {
      const co = cortes[i]
      if (co.seqFim <= a || co.seqInicio >= b) continue
      const sk = sinksAudio[co.camera ?? 0]
      if (!sk) continue
      let saida: AudioNode = ctx.destination
      if (trat || vins.length) {
        // emenda: 4 ms de passagem em cada ponta tiram o estalo do corte (menos onde o som continua igual)
        const segue = (x?: Corte, y?: Corte) => !!x && !!y && (x.camera ?? 0) === (y.camera ?? 0) && Math.abs(x.origemInicio + (x.seqFim - x.seqInicio) - y.origemInicio) < 2e-3 && y.seqInicio - x.seqFim < 2e-3
        const g = ctx.createGain()
        const P = 0.004
        if (co.seqInicio >= a && !segue(cortes[i - 1], co)) {
          g.gain.setValueAtTime(0, co.seqInicio - a)
          g.gain.linearRampToValueAtTime(1, co.seqInicio - a + P)
        }
        if (co.seqFim <= b && !segue(co, cortes[i + 1])) {
          g.gain.setValueAtTime(1, Math.max(0, co.seqFim - a - P))
          g.gain.linearRampToValueAtTime(0, co.seqFim - a)
        }
        g.connect(ctx.destination)
        saida = g
      }
      const s0 = co.origemInicio + (Math.max(a, co.seqInicio) - co.seqInicio)
      const s1 = co.origemInicio + (Math.min(b, co.seqFim) - co.seqInicio)
      for await (const wb of sk.buffers(Math.max(0, s0 - 0.1), s1)) {
        const ini = co.seqInicio + (wb.timestamp - co.origemInicio) // no vídeo editado
        const v0 = Math.max(ini, co.seqInicio, a)
        const v1 = Math.min(ini + wb.duration, co.seqFim, b)
        if (v1 - v0 <= 1e-4) continue
        const src = ctx.createBufferSource()
        src.buffer = wb.buffer
        src.connect(saida)
        src.start(v0 - a, v0 - ini, v1 - v0)
      }
    }
  }
  /** Tempo T de um ponto do vídeo editado (para os ganhos de cada fala). */
  let ct = 0
  const tempoT = (t: number) => {
    if (cortes[ct] && t < cortes[ct].seqInicio) ct = 0
    while (ct < cortes.length - 1 && t >= cortes[ct].seqFim) ct++
    const co = cortes[ct]
    // (na abertura e no encerramento não vale nada do que está preso a um ponto da gravação: palavra regravada, voz separada)
    if (co && noVao(co, t)) return ZONA.abre
    return co ? (e.cameras[co.camera ?? 0]?.off || 0) + co.origemInicio + (t - co.seqInicio) : t
  }
  /** A voz tratada das amostras [de, ate) do vídeo editado. */
  const vozTratada = async (tr: Tratador, de: number, ate: number) => {
    const at = tr.cadeia.atraso
    const ini = vozAte
    const n = ate + at - ini
    const ctx = new OfflineAudioContext(2, n, SR)
    await vozDosCortes(ctx, ini / SR, (ini + n) / SR)
    const ent = await ctx.startRendering()
    const l = new Float32Array(n)
    const r = new Float32Array(n)
    tr.processar(ent.getChannelData(0), ent.getChannelData(1), l, r, (i) => tempoT((ini + i) / SR))
    vozAte = ate + at
    const buf = new AudioBuffer({ numberOfChannels: 2, length: ate - de, sampleRate: SR })
    buf.copyToChannel(l.subarray(n - (ate - de)), 0)
    buf.copyToChannel(r.subarray(n - (ate - de)), 1)
    return buf
  }
  const { sons } = e
  const lim = sons ? new Limitador(SR, sons.teto) : null
  /** Soma a trilha e os efeitos ao bloco que começa na amostra `de` e segura os picos (o atraso do limitador sai da conta). */
  const comSons = (b: AudioBuffer, de: number, acabou: boolean) => {
    if (!sons || !lim) return b
    const l = b.getChannelData(0)
    const r = b.getChannelData(1)
    misturar(sons.mix, SR, de, l, r)
    const pula = de ? 0 : lim.atraso
    const n = b.length + (acabou ? lim.atraso : 0)
    const L = new Float32Array(n)
    const R = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      lim.passar(l[i] ?? 0, r[i] ?? 0)
      L[i] = lim.saiL
      R[i] = lim.saiR
    }
    const y = new AudioBuffer({ numberOfChannels: 2, length: n - pula, sampleRate: SR })
    y.copyToChannel(L.subarray(pula), 0)
    y.copyToChannel(R.subarray(pula), 1)
    return y
  }
  const proximoAudio = async () => {
    const a = audioAte
    const b = Math.min(dur, a + BLOCO)
    const n = Math.max(1, Math.round((b - a) * SR))
    const ctx = new OfflineAudioContext(2, n, SR)
    if (trat) {
      const de = Math.round(a * SR)
      const src = ctx.createBufferSource()
      src.buffer = await vozTratada(trat, de, de + n)
      src.connect(ctx.destination)
      src.start(0)
    } else await vozDosCortes(ctx, a, b)
    for (const si of somIns) {
      if (si.fim <= a || si.ini >= b || si.vol <= 0) continue
      const g = ctx.createGain()
      g.gain.value = si.vol
      g.connect(ctx.destination)
      const m0 = Math.max(a, si.ini) - si.ini
      const m1 = Math.min(b, si.fim) - si.ini
      for await (const wb of si.sink.buffers(Math.max(0, si.mi + m0 - 0.1), si.mi + m1)) {
        const ini = si.ini + wb.timestamp - si.mi // no vídeo editado
        const v0 = Math.max(ini, si.ini, a)
        const v1 = Math.min(ini + wb.duration, si.fim, b)
        if (v1 - v0 <= 1e-4) continue
        const src = ctx.createBufferSource()
        src.buffer = wb.buffer
        src.connect(g)
        src.start(v0 - a, v0 - ini, v1 - v0)
      }
    }
    for (const mo of e.motions) {
      if (!mo.som || mo.inicio >= b || mo.inicio + mo.som.duration <= a) continue
      const src = ctx.createBufferSource()
      src.buffer = mo.som
      src.connect(ctx.destination)
      if (mo.inicio >= a) src.start(mo.inicio - a)
      else src.start(0, a - mo.inicio)
    }
    await as.add(comSons(await ctx.startRendering(), Math.round(a * SR), b >= dur))
    audioAte = b
  }

  // ---- vídeo, quadro a quadro ----
  // os motions têm o formato do vídeo
  const QM = quadroMo(H > W)
  const k = Math.min(W / QM.w, H / QM.h)
  const mx = (W - QM.w * k) / 2
  const my = (H - QM.h * k) / 2
  // (os momentos de impacto primeiro: o fundo deles cobre a tela, e os outros motions ficam por cima)
  const motions = cenasAntes(e.motions, (x) => x.m.tpl)
  try {
    for (let i = 0; i < N; i++) {
      if (e.parar?.()) throw new Error('Cancelado.')
      const t = tq(i)
      while (audioAte < dur && audioAte < t + 1) await proximoAudio()
      c.setTransform(1, 0, 0, 1, 0, 0)
      c.globalAlpha = 1
      c.fillStyle = '#000'
      c.fillRect(0, 0, W, H)
      const co = corteDe[i]
      const cam = co ? leitoresCam[co.camera ?? 0] : null
      /** O quadro da câmera, no lugar em que o momento de impacto o põe. */
      let video: Pintor | undefined
      if (cam && co) {
        const q = await cam.proximo()
        if (q) {
          const enq = e.enqEm?.(co.camera ?? 0, t) ?? cams[co.camera ?? 0].enq
          const pintar = (g: CanvasRenderingContext2D) => cobrir(W, H, q.displayWidth, q.displayHeight, (x, y, w, h) => q.draw(g, x, y, w, h), enq, g)
          pintar(c)
          video = (g, p) => {
            g.setTransform(p.s, 0, 0, p.s, (1 - p.s) * mx + k * p.x, (1 - p.s) * my + k * p.y)
            pintar(g)
          }
        }
      }
      const impacto = motions.some(({ m, inicio }) => MO_TPL[m.tpl].cena && t >= inicio && t < inicio + m.dur)
      for (const x of ins) {
        if (!x || i < x.i0 || i >= x.i1) continue
        // dissolve na entrada e na saída, com a duração escolhida (quadros a 29,97, o mesmo fps deste MP4)
        const dis = (t: { tipo?: string; quadros: number } | null | undefined) => (!t || t.tipo === 'slide' ? 0 : t.quadros || 0)
        const qe = !x.tr ? DISSOLVE : dis(x.tr.entrada)
        const qs = !x.tr ? DISSOLVE : dis(x.tr.saida)
        const a = Math.min(1, qe ? (i - x.i0 + 1) / qe : 1, qs ? (x.i1 - i) / qs : 1)
        // (num momento de impacto quem aparece é a pessoa: a mídia só anda, sem ser desenhada)
        if (impacto) {
          await x.leitor?.proximo()
          continue
        }
        c.globalAlpha = a * x.op
        // slide para a direita: entra pela esquerda e sai pela direita (anda o centro da mídia)
        const sE = x.tr?.entrada?.tipo === 'slide' ? x.tr.entrada.quadros : 0
        const sS = x.tr?.saida?.tipo === 'slide' ? x.tr.saida.quadros : 0
        let enqX = x.enq
        if (sE || sS) {
          const e0 = x.enq || { z: 1, ox: 0, oy: 0 }
          const lw = e0.z * Math.max(1, x.w / x.h / (W / H))
          const dx = slideDx(sE ? (i - x.i0) / sE : null, sS ? (x.i1 - 1 - i) / sS : null, slideFora('e', 0.5 + e0.ox, lw, e0.c), slideFora('d', 0.5 + e0.ox, lw, e0.c))
          enqX = { ...e0, ox: e0.ox + dx }
        }
        // zoom lento: o zoom do enquadramento cresce (ou diminui) do começo ao fim da mídia
        if (x.ef) {
          const e1 = enqX || { z: 1, ox: 0, oy: 0 }
          const u = x.iEf > x.i0 + 1 ? (i - x.i0) / (x.iEf - 1 - x.i0) : 0
          enqX = { ...e1, z: e1.z * zoomEfeito(x.ef, x.em ? x.em[0] + (x.em[1] - x.em[0]) * u : u) }
        }
        // sem fundo: onde a mídia não cobre (PNG transparente, zoom abaixo de 100%) aparece o que está embaixo, como no XML
        if (x.bmp) cobrir(W, H, x.w, x.h, (px, py, w, h) => c.drawImage(x.bmp!, px, py, w, h), enqX, c)
        else if (x.leitor) {
          const q = await x.leitor.proximo()
          if (q) cobrir(W, H, q.displayWidth, q.displayHeight, (px, py, w, h) => q.draw(c, px, py, w, h), enqX, c)
        }
        c.globalAlpha = 1
      }
      for (const mo of motions) {
        const lt = t - mo.inicio
        if (lt < 0 || lt > mo.m.dur) continue
        c.setTransform(k, 0, 0, k, mx, my)
        moDesenha(c, mo.m, lt, QM, false, video)
        c.setTransform(1, 0, 0, 1, 0, 0)
      }
      e.legenda?.pintar(c, i)
      for (const x of vins) {
        const m = x.v.midia
        const dentro = i >= x.i0 && i < x.i1
        const q = dentro ? await x.leitor?.proximo() : null
        const p = pinturaEm(x.r, dur, x.v.passa, t)
        if (!p) continue
        if (dentro && p.op > 0) {
          const xs = t - x.r.acc
          tc.setTransform(1, 0, 0, 1, 0, 0)
          tc.globalAlpha = 1
          tc.clearRect(0, 0, W, H)
          if (x.bmp) cobrir(W, H, x.bmp.width, x.bmp.height, (px, py, w, h) => tc.drawImage(x.bmp!, px, py, w, h), { z: m?.zoom === false ? 1 : 1 + ZOOM_IMAGEM * Math.min(1, xs / x.v.dur), ox: 0, oy: 0 })
          else if (q) cobrir(W, H, q.displayWidth, q.displayHeight, (px, py, w, h) => q.draw(tc, px, py, w, h))
          desenharVinheta(tc, W, H, xs, x.v, x.img)
          c.globalAlpha = p.op
          c.drawImage(tela, W * ((1 - p.z) / 2 + p.dx), (H * (1 - p.z)) / 2, W * p.z, H * p.z)
        }
        if (p.capa > 0) {
          c.globalAlpha = p.capa
          c.fillStyle = COR_PASSA[x.v.passa.tipo]!
          c.fillRect(0, 0, W, H)
        }
        c.globalAlpha = 1
      }
      e.porCima?.(c, t)
      await vs.add(t, 1 / FPS)
      e.prog((i + 1) / N)
    }
    while (audioAte < dur) await proximoAudio()
    await out.finalize()
  } catch (err) {
    await out.cancel().catch(() => undefined)
    throw err
  } finally {
    leitoresCam.forEach((l) => l?.fechar())
    vins.forEach((x) => {
      x.leitor?.fechar()
      x.bmp?.close()
    })
    ins.forEach((x) => {
      x?.leitor?.fechar()
      x?.bmp?.close()
    })
    entradas.forEach((x) => (x as unknown as { dispose?: () => void }).dispose?.())
  }
  return { avisos }
}
