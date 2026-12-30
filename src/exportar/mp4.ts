// MP4 final renderizado no navegador (WebCodecs, pela Mediabunny): o mesmo plano do XML — o vídeo decupado com o
// enquadramento de cada parte, os inserts por cima (com o dissolve de 12 quadros do XML), os motions, as legendas, a abertura e o
// encerramento por cima de tudo e, no áudio, a voz com os efeitos sonoros dos motions, a trilha e os efeitos. Nada sai do
// computador: o arquivo é gravado direto na pasta do projeto.
import { Limitador } from '../core/audio/cadeia'
import { misturar } from '../core/audio/sons'
import { doCanto, momentoFx, poseDosEfeitos, temPintura } from '../core/efeitosVideo'
import { slideDx, slideFora, zoomEfeito, type Efeito } from '../core/inserts'
import { MO_TPL, type Motion } from '../core/motion'
import type { EfeitoFala, Intervalo } from '../core/tipos'
import { COR_PASSA, pinturaEm, ZOOM_IMAGEM, type Vinheta } from '../core/vinheta'
import type { Corte } from '../xml/gerarXml'
import type { Pintor } from '../editor/motionCenas'
import { cenasAntes, moDesenha, prepararFontesMo, quadroMo } from '../editor/motionDesenho'
import type { LegendaPronta } from '../editor/legendaDesenho'
import { PintorFx } from '../editor/efeitosDesenho'
import { caixaDaPintura, enqComCamera, INTEIRA, momentoDaMidia, type CaixaFx } from '../editor/efeitosMidia'
import { cobrir } from '../editor/enquadramento'
import { PintorMidia, temAlfa } from '../editor/pintorMidia'
import type { SonsExportar } from '../editor/sonsVideo'
import { desenharVinheta } from '../editor/vinhetaDesenho'
import type { VozExportar } from '../editor/vozEstado'
import { prepararVinheta } from './vinhetas'
import { pecaDoCorte } from './efeitosCortes'
import { VozDosCortes, VozTratada } from './vozCortes'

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
  /** null = sem o arquivo no computador: fica de fora do MP4. */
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
  /** Os efeitos da mídia, no mesmo tempo do zoom lento (que nunca vem junto com eles). */
  fx?: EfeitoFala[]
  /** O pedaço dos efeitos que ela mostra (0 a 1), quando um momento de impacto a cortou. */
  efeitoEm?: [number, number]
  /** A pintura dos efeitos já medida (o clipe de uma mídia, no projeto do Premiere e do DaVinci). */
  caixa?: CaixaFx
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
  /** Tratamento da Voz da voz (null = o som da câmera como está). */
  voz?: VozExportar | null
  /** A trilha e os efeitos sonoros do vídeo (num vídeo dublado, a voz vem com eles e a gravada não entra). */
  sons?: SonsExportar | null
  /** O enquadramento da câmera k no instante t (s): num vídeo curto em pé, a janela segue o rosto. Sem isto, o da câmera. */
  enqEm?: (k: number, t: number) => NonNullable<CameraMp4['enq']>
  /** Por cima de tudo, em cada instante (s). */
  porCima?: (c: CanvasRenderingContext2D, t: number) => void
  /** Só a imagem, sem som nenhum, do quadro [0] até antes do quadro [1] deste vídeo: os clipes com os efeitos, no projeto do Premiere. */
  soQuadros?: [number, number]
  destino: WritableStream
  prog: (p: number) => void
  /** Cancelado pelo usuário. */
  parar?: () => boolean
}

type M = typeof import('mediabunny')
type Sink = InstanceType<M['VideoSampleSink']>
type Amostra = InstanceType<M['VideoSample']>

/** Puxa os quadros de um vídeo, um para cada tempo da lista. Com os tempos crescendo, cada pacote é decodificado uma vez só. */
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

export async function renderizarMp4(e: EntradaMp4): Promise<{ avisos: string[] }> {
  const Mb = await import('mediabunny')
  const avisos: string[] = []
  await prepararFontesMo(e.motions.map((x) => x.m))
  const { W, H, cortes } = e
  const dur = e.dur ?? (cortes.length ? cortes[cortes.length - 1].seqFim : 0)
  const [de0, N] = e.soQuadros ?? [0, Math.max(1, Math.round(dur * FPS))]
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
  const lugarDe = new Map(cortes.map((co, k) => [co, k]))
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
    for (let i = de0; i < N; i++) {
      const co = corteDe[i]
      if (co && (co.camera ?? 0) === k) tempos.push(co.origemInicio + (tq(i) - co.seqInicio) * (co.vel ?? 1))
    }
    return new Leitor(new Mb.VideoSampleSink(c.v), tempos)
  })

  // som das mídias de vídeo com o áudio ligado (o tempo da mídia começa no início do insert, como a imagem)
  const somIns: { sink: InstanceType<M['AudioBufferSink']>; ini: number; fim: number; vol: number; mi: number }[] = []
  // inserts: vídeo (leitor próprio) ou imagem (bitmap)
  /** A pintura dos efeitos que mudam ou cobrem a imagem desta mídia (null = ela não tem nenhum). */
  const pinturaDe = (x: InsertMp4, w: number, h: number, bmp: ImageBitmap | null) => {
    if (!temPintura(x.fx)) return null
    const alfa = !!bmp && temAlfa(bmp)
    const cx = x.caixa ?? caixaDaPintura(x.enq ?? INTEIRA, w, h, W, H, { alfa })
    return cx && { cx, alfa, pintor: new PintorMidia() }
  }
  const ins = await Promise.all(
    e.inserts.map(async (x) => {
      const i0 = Math.ceil(x.inicio * FPS - 1e-6)
      const i1 = Math.min(N, Math.ceil(x.fim * FPS - 1e-6))
      if (!x.arquivo) return null
      /** De onde até onde os efeitos dela vão, em quadros. */
      const iEf = Math.ceil((x.fimEfeito ?? x.fim) * FPS - 1e-6)
      const dela = { i0, i1, iEf, ini: x.inicio, fim: x.fim, fimFx: x.fimEfeito ?? x.fim, enq: x.enq, tr: x.transicoes, op: x.op ?? 1, ef: x.efeito, em: x.efeitoEm, fx: x.fx }
      try {
        if (x.imagem) {
          const bmp = await createImageBitmap(x.arquivo)
          return { ...dela, bmp, leitor: null as Leitor | null, w: bmp.width, h: bmp.height, pinta: pinturaDe(x, bmp.width, bmp.height, bmp) }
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
        return { ...dela, bmp: null, leitor: new Leitor(new Mb.VideoSampleSink(v), tempos), w: v.displayWidth, h: v.displayHeight, pinta: pinturaDe(x, v.displayWidth, v.displayHeight, null) }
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
  if (!e.soQuadros) out.addAudioTrack(as)
  await out.start()

  // ---- áudio em blocos de 10 s: a voz dos cortes + os sons dos motions + a trilha e os efeitos ----
  const sinksAudio = cams.map((x) => (x.a ? new Mb.AudioBufferSink(x.a) : null))
  const BLOCO = 10
  let audioAte = e.soQuadros ? dur : 0
  // (num vídeo dublado, a voz gravada não entra)
  const voz = e.sons?.dublado
    ? null
    : new VozDosCortes({ cortes, som: (k) => sinksAudio[k], off: (k) => e.cameras[k]?.off || 0, ia: e.voz?.ia, passagens: !!e.voz || vins.length > 0 })
  const trat = voz && e.voz ? new VozTratada(voz, e.voz) : null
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
      const [l, r] = await trat.pedaco(de, de + n)
      const buf = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: SR })
      buf.copyToChannel(l, 0)
      buf.copyToChannel(r, 1)
      const src = ctx.createBufferSource()
      src.buffer = buf
      src.connect(ctx.destination)
      src.start(0)
    } else await voz?.ligar(ctx, a, b)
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
  // os efeitos do vídeo base que mudam ou cobrem a imagem: desenhados numa tela à parte, como na prévia
  let efeitos: { cv: HTMLCanvasElement; g: CanvasRenderingContext2D; pintor: PintorFx } | null = null
  if (cortes.some((co) => temPintura(co.fx))) {
    const cv = Object.assign(document.createElement('canvas'), { width: W, height: H })
    efeitos = { cv, g: cv.getContext('2d', { alpha: false }) as CanvasRenderingContext2D, pintor: new PintorFx() }
  }
  try {
    for (let i = de0; i < N; i++) {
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
          const m = co.fx ? momentoFx(cortes, lugarDe.get(co)!, t, pecaDoCorte) : null
          /** A imagem no quadro, com a câmera dos efeitos no lugar dela. */
          const imagem = (g: CanvasRenderingContext2D, p: ReturnType<typeof poseDosEfeitos>) => {
            g.save()
            if (p) {
              const { s, x, y } = doCanto(p, W, H)
              g.transform(s, 0, 0, s, x, y)
            }
            cobrir(W, H, q.displayWidth, q.displayHeight, (x, y, w, h) => q.draw(g, x, y, w, h), enq, g)
            g.restore()
          }
          const pinta = !!m && !!efeitos && temPintura(m.fx)
          if (pinta) efeitos!.pintor.pintar(efeitos!.g, W, H, m, imagem)
          const pose = m && poseDosEfeitos(m.fx, m.t, m.dur)
          const pintar = (g: CanvasRenderingContext2D) => (pinta ? g.drawImage(efeitos!.cv, 0, 0) : imagem(g, pose))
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
        // os efeitos: os da câmera movem a mídia; os que mudam ou cobrem a imagem a trocam por uma pintura, que anda no lugar dela
        // (contados do instante em que ela começa, como na prévia, e não do primeiro quadro inteiro)
        const [de, ate] = x.em ?? [0, 1]
        const dura = (x.fimFx - x.ini) / Math.max(1e-6, ate - de)
        const m = momentoDaMidia(x.fx, de * dura + t - x.ini, dura)
        const { cx } = x.pinta ?? {}
        const [lw0, lh0] = cx ? [cx.W, cx.H] : [x.w, x.h]
        // slide para a direita: entra pela esquerda e sai pela direita (anda o centro da mídia)
        const sE = x.tr?.entrada?.tipo === 'slide' ? x.tr.entrada.quadros : 0
        const sS = x.tr?.saida?.tipo === 'slide' ? x.tr.saida.quadros : 0
        let enqX = cx?.enq ?? x.enq
        let dx = 0
        if (sE || sS) {
          const e0 = enqX || INTEIRA
          const lw = e0.z * Math.max(1, lw0 / lh0 / (W / H))
          dx = slideDx(sE ? ((t - x.ini) * FPS) / sE : null, sS ? ((x.fim - t) * FPS) / sS : null, slideFora('e', 0.5 + e0.ox, lw, e0.c), slideFora('d', 0.5 + e0.ox, lw, e0.c))
        }
        if (m && !cx?.cheia) enqX = enqComCamera(enqX || INTEIRA, lw0, lh0, W, H, poseDosEfeitos(m.fx, m.t, m.dur))
        if (dx) enqX = { ...(enqX || INTEIRA), ox: (enqX?.ox ?? 0) + dx }
        // zoom lento: o zoom do enquadramento cresce (ou diminui) do começo ao fim da mídia
        if (x.ef) {
          const e1 = enqX || INTEIRA
          const u = x.iEf > x.i0 + 1 ? (i - x.i0) / (x.iEf - 1 - x.i0) : 0
          enqX = { ...e1, z: e1.z * zoomEfeito(x.ef, x.em ? x.em[0] + (x.em[1] - x.em[0]) * u : u) }
        }
        // sem fundo: onde a mídia não cobre (PNG transparente, zoom abaixo de 100%) aparece o que está embaixo, como no XML
        const q = x.bmp ? null : await x.leitor?.proximo()
        if (x.bmp || q) {
          const imagem = (g: CanvasRenderingContext2D, px: number, py: number, w: number, h: number) => (q ? q.draw(g, px, py, w, h) : g.drawImage(x.bmp!, px, py, w, h))
          if (x.pinta && m) {
            x.pinta.pintor.pintar(x.pinta.cx, m, imagem, x.pinta.alfa)
            cobrir(W, H, lw0, lh0, (px, py, w, h) => c.drawImage(x.pinta!.pintor.cv, px, py, w, h), enqX, c)
          } else cobrir(W, H, q?.displayWidth ?? x.w, q?.displayHeight ?? x.h, (px, py, w, h) => imagem(c, px, py, w, h), enqX, c)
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
      await vs.add(tq(i - de0), 1 / FPS)
      e.prog((i + 1 - de0) / (N - de0))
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
