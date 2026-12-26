// A trilha e os efeitos na prévia: tocam no relógio do áudio, por cima da voz já tratada, e seguem a agulha. As contas são as
// mesmas da exportação (core/audio/sons.ts).
import { dB, naVolta, type Volta } from '../core/audio/sons'
import { src2ed } from '../core/trechos'
import { trechosAgora } from './agora'
import { misturaAgora, SR_SONS as SR, tetoDosSons } from './sonsVideo'
import { vozViva } from './vozViva'

/** Diferença que põe o som de novo no lugar (s): a trilha segue lisa pelos cortes; o efeito precisa bater com a imagem. */
const DESVIO = { trilha: 0.6, efeito: 0.25 }
/** O efeito é marcado no relógio do áudio um pouco antes da hora dele (s). */
const ANTES = 0.1
/** O vídeo parado há mais que isto (esperando o próximo trecho): os sons esperam também (s). */
const PARADO = 0.3
/** Sem trilha nem efeitos, a saída passa igual. */
const SEM_TETO = 1e9

interface Tocando {
  src: AudioBufferSourceNode
  g: GainNode
  /** O áudio, e onde ele está preso no vídeo: tocava o ponto x (s) no instante c do relógio. */
  l: Float32Array
  x: number
  c: number
  /** O volume mandado por último. */
  vol: number
}
let trilha: Tocando | null = null
const efeitos = new Map<string, Tocando & { t: number }>()
let andou = { x: NaN, c: 0 }
let teto: { de: unknown; v: number } | null = null

const prontos = new WeakMap<Float32Array, AudioBuffer>()
function bufferDe(l: Float32Array, r: Float32Array): AudioBuffer {
  let b = prontos.get(l)
  if (!b) {
    b = new AudioBuffer({ numberOfChannels: 2, length: l.length, sampleRate: SR })
    b.copyToChannel(l as Float32Array<ArrayBuffer>, 0)
    b.copyToChannel(r as Float32Array<ArrayBuffer>, 1)
    prontos.set(l, b)
  }
  return b
}
/** Começa a tocar em `quando` (relógio do áudio), a partir do ponto `desde` do som (s). */
function tocar(saida: AudioNode, { l, r, volta }: { l: Float32Array; r: Float32Array; volta?: Volta | null }, quando: number, desde: number, vol: number, x: number): Tocando {
  const src = new AudioBufferSourceNode(saida.context, { buffer: bufferDe(l, r), ...(volta ? { loop: true, loopStart: volta.x / SR, loopEnd: volta.n / SR } : {}) })
  const g = new GainNode(saida.context, { gain: 0 })
  src.connect(g).connect(saida)
  g.gain.setTargetAtTime(vol, quando, desde > 0.01 ? 0.01 : 0.0005)
  src.start(quando, desde)
  return { src, g, l, x, c: quando, vol }
}
function soltar(a: Tocando) {
  const c = a.g.context.currentTime
  a.g.gain.setTargetAtTime(0, c, 0.012)
  a.src.stop(c + 0.08)
}
function volume(a: Tocando, vol: number) {
  if (Math.abs(vol - a.vol) < 1e-5) return
  a.vol = vol
  a.g.gain.setTargetAtTime(vol, a.g.context.currentTime, 0.03)
}
/** Para tudo (a prévia parou). */
export function calarSons() {
  if (trilha) soltar(trilha)
  trilha = null
  for (const a of efeitos.values()) soltar(a)
  efeitos.clear()
  andou.x = NaN
}

/** A prévia está no tempo T: põe a trilha e os efeitos no lugar. */
export function sonsNoTempo(T: number, tocando: boolean) {
  const v = vozViva()
  if (!v) return
  const m = misturaAgora()
  // o limite da soma (vai uma vez, e de novo quando muda)
  const limite = m ? dB(tetoDosSons()) : SEM_TETO
  if (v.mesa && (teto?.de !== v.mesa || teto.v !== limite)) {
    teto = { de: v.mesa, v: limite }
    v.mesa.port.postMessage(limite)
  }
  if (!m || !tocando || v.ctx.state !== 'running') return calarSons()
  const c = v.ctx.currentTime
  const { ranges, edDur } = trechosAgora()
  const x = src2ed(ranges, edDur, T)
  if (x !== andou.x) andou = { x, c }
  else if (c - andou.c > PARADO) {
    calarSons()
    andou = { x, c: -Infinity }
    return
  }
  /** Quanto o som está longe de onde deveria. */
  const longe = (a: Tocando) => Math.abs(a.x + (c - a.c) - x)

  const t = m.trilha
  if (trilha && (trilha.l !== t?.l || longe(trilha) > DESVIO.trilha)) {
    soltar(trilha)
    trilha = null
  }
  if (t) {
    // (o volume anda um pouco à frente: a subida e a descida levam esse tempo para chegar)
    const vol = t.ganho(x + 0.04)
    const q = naVolta(t.volta, Math.round(x * SR))
    if (trilha) volume(trilha, vol)
    else if (q < t.l.length) trilha = tocar(v.saida, t, c, q / SR, vol, x)
  }

  for (const [id, a] of efeitos) {
    const e = m.efeitos.find((y) => y.id === id)
    if (e && e.l === a.l && e.t === a.t && longe(a) < DESVIO.efeito && x < e.t + e.l.length / SR) volume(a, e.g)
    else {
      soltar(a)
      efeitos.delete(id)
    }
  }
  for (const e of m.efeitos) {
    if (efeitos.has(e.id) || x < e.t - ANTES || x > e.t + e.l.length / SR - 0.02) continue
    const falta = Math.max(0, e.t - x)
    efeitos.set(e.id, { ...tocar(v.saida, e, c + falta, Math.max(0, x - e.t), e.g, x + falta), t: e.t })
  }
}
import.meta.hot?.dispose(calarSons)
