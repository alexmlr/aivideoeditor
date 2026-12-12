// MP4 final renderizado no navegador (WebCodecs, pela Mediabunny): o mesmo plano do XML — o vídeo decupado com o
// enquadramento de cada parte, os inserts por cima (com o dissolve de 12 quadros do XML), os motions e, no áudio, a voz
// original com os efeitos sonoros dos motions. Nada sai do computador: o arquivo é gravado direto na pasta do projeto.
import { MO_H, MO_W, type Motion } from '../core/motion'
import type { Corte } from '../xml/gerarXml'
import { moDesenha, type EstiloId } from '../editor/motionDesenho'

const FPS = 30000 / 1001
const SR = 48000
const DISSOLVE = 12 // quadros, igual ao brollDissolveQuadros do XML

export interface CameraMp4 {
  arquivo: Blob
  enq?: { z: number; ox: number; oy: number }
}
export interface InsertMp4 {
  inicio: number
  fim: number
  /** null = sem arquivo no computador (YouTube): fica de fora do MP4. */
  arquivo: Blob | null
  imagem: boolean
  /** Enquadramento da mídia (zoom e deslocamento no quadro). */
  enq?: { z: number; ox: number; oy: number }
  /** Transição na entrada e na saída (null = corte seco); sem o campo, dissolve nas duas, como no XML. */
  transicoes?: { entrada: { quadros: number } | null; saida: { quadros: number } | null }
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
  cortes: Corte[]
  cameras: CameraMp4[]
  inserts: InsertMp4[]
  motions: MotionMp4[]
  estilo: EstiloId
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
function cobrir(W: number, H: number, w: number, h: number, desenhar: (x: number, y: number, w: number, h: number) => void, enq?: { z: number; ox: number; oy: number }) {
  const e = enq || { z: 1, ox: 0, oy: 0 }
  const s = Math.max(W / w, H / h) * e.z
  const dw = w * s
  const dh = h * s
  desenhar(W / 2 + e.ox * W - dw / 2, H / 2 + e.oy * H - dh / 2, dw, dh)
}

export async function renderizarMp4(e: EntradaMp4): Promise<{ avisos: string[] }> {
  const Mb = await import('mediabunny')
  const avisos: string[] = []
  const { W, H, cortes } = e
  const dur = cortes.length ? cortes[cortes.length - 1].seqFim : 0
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
  // o corte de cada quadro (e o tempo no arquivo original)
  const corteDe: (Corte | null)[] = []
  let ci = 0
  for (let i = 0; i < N; i++) {
    const t = tq(i)
    while (ci < cortes.length - 1 && t >= cortes[ci].seqFim) ci++
    corteDe.push(cortes[ci] || null)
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

  // inserts: vídeo (leitor próprio) ou imagem (bitmap)
  const ins = await Promise.all(
    e.inserts.map(async (x) => {
      const i0 = Math.ceil(x.inicio * FPS - 1e-6)
      const i1 = Math.min(N, Math.ceil(x.fim * FPS - 1e-6))
      if (!x.arquivo) return null
      try {
        if (x.imagem) {
          const bmp = await createImageBitmap(x.arquivo)
          return { i0, i1, bmp, leitor: null as Leitor | null, w: bmp.width, h: bmp.height, enq: x.enq, tr: x.transicoes, camada: x.camada || 0 }
        }
        const v = await abrir(x.arquivo).getPrimaryVideoTrack()
        if (!v || !(await v.canDecode())) throw new Error('formato não suportado')
        const d = await v.computeDuration()
        const tempos: number[] = []
        for (let i = i0; i < i1; i++) tempos.push(Math.max(0, Math.min(tq(i) - x.inicio, d - 0.05)))
        return { i0, i1, bmp: null, leitor: new Leitor(new Mb.VideoSampleSink(v), tempos), w: v.displayWidth, h: v.displayHeight, enq: x.enq, tr: x.transicoes, camada: x.camada || 0 }
      } catch (err) {
        avisos.push('um insert ficou de fora do MP4 (' + ((err as Error).message || err) + ')')
        return null
      }
    }),
  )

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

  // ---- áudio em blocos de 10 s: a voz dos cortes + os sons dos motions ----
  const sinksAudio = cams.map((x) => (x.a ? new Mb.AudioBufferSink(x.a) : null))
  const BLOCO = 10
  let audioAte = 0
  const proximoAudio = async () => {
    const a = audioAte
    const b = Math.min(dur, a + BLOCO)
    const n = Math.max(1, Math.round((b - a) * SR))
    const ctx = new OfflineAudioContext(2, n, SR)
    for (const co of cortes) {
      if (co.seqFim <= a || co.seqInicio >= b) continue
      const sk = sinksAudio[co.camera ?? 0]
      if (!sk) continue
      const s0 = co.origemInicio + (Math.max(a, co.seqInicio) - co.seqInicio)
      const s1 = co.origemInicio + (Math.min(b, co.seqFim) - co.seqInicio)
      for await (const wb of sk.buffers(Math.max(0, s0 - 0.1), s1)) {
        const ini = co.seqInicio + (wb.timestamp - co.origemInicio) // no vídeo editado
        const v0 = Math.max(ini, co.seqInicio, a)
        const v1 = Math.min(ini + wb.duration, co.seqFim, b)
        if (v1 - v0 <= 1e-4) continue
        const src = ctx.createBufferSource()
        src.buffer = wb.buffer
        src.connect(ctx.destination)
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
    await as.add(await ctx.startRendering())
    audioAte = b
  }

  // ---- vídeo, quadro a quadro ----
  const k = Math.min(W / MO_W, H / MO_H) // motions 16:9 (no vertical, numa faixa no meio)
  const mx = (W - MO_W * k) / 2
  const my = (H - MO_H * k) / 2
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
      if (cam && co) {
        const q = await cam.proximo()
        if (q) cobrir(W, H, q.displayWidth, q.displayHeight, (x, y, w, h) => q.draw(c, x, y, w, h), cams[co.camera ?? 0].enq)
      }
      for (const x of ins) {
        if (!x || i < x.i0 || i >= x.i1) continue
        // dissolve na entrada e na saída, com a duração escolhida (quadros a 29,97, o mesmo fps deste MP4)
        const qe = !x.tr ? DISSOLVE : x.tr.entrada?.quadros || 0
        const qs = !x.tr ? DISSOLVE : x.tr.saida?.quadros || 0
        const a = Math.min(1, qe ? (i - x.i0 + 1) / qe : 1, qs ? (x.i1 - i) / qs : 1)
        c.globalAlpha = a
        // sem fundo: onde a mídia não cobre (PNG transparente, zoom abaixo de 100%) aparece o que está embaixo, como no XML
        if (x.bmp) cobrir(W, H, x.w, x.h, (px, py, w, h) => c.drawImage(x.bmp!, px, py, w, h), x.enq)
        else if (x.leitor) {
          const q = await x.leitor.proximo()
          if (q) cobrir(W, H, q.displayWidth, q.displayHeight, (px, py, w, h) => q.draw(c, px, py, w, h), x.enq)
        }
        c.globalAlpha = 1
      }
      for (const mo of e.motions) {
        const lt = t - mo.inicio
        if (lt < 0 || lt > mo.m.dur) continue
        c.setTransform(k, 0, 0, k, mx, my)
        moDesenha(c, mo.m, lt, e.estilo)
        c.setTransform(1, 0, 0, 1, 0, 0)
      }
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
    ins.forEach((x) => {
      x?.leitor?.fechar()
      x?.bmp?.close()
    })
    entradas.forEach((x) => (x as unknown as { dispose?: () => void }).dispose?.())
  }
  return { avisos }
}
