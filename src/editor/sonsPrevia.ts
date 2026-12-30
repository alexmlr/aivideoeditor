// A trilha e os efeitos na prévia, de Mídias em diante (no Tratamento da Voz só se ouve a voz): tocam no relógio do áudio, por cima da
// voz já tratada, e seguem a agulha. As contas são as mesmas da exportação (core/audio/sons.ts).
import { ESTICA_MUSICA, ESTICA_VOZ, esticar } from '../core/audio/esticar'
import { dB, duraNoVideo, naVolta, type EfeitoNoVideo, type Mistura, type Volta } from '../core/audio/sons'
import { src2ed } from '../core/trechos'
import { naMontagem, trechosAgora } from './agora'
import { efeitosDaDub } from './dubEstado'
import { misturaAgora, SR_SONS as SR, tetoDosSons, volumeDaVoz } from './sonsVideo'
import { velocAgora } from './velocidade'
import { calarVoz, vozViva } from './vozViva'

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
  /** A velocidade em que está tocando. */
  v: number
  /** Onde o começo do som está no vídeo editado (s). */
  z: number
}
let trilha: Tocando | null = null
const efeitos = new Map<string, Tocando>()
let andou = { x: NaN, c: 0 }
let teto: { de: unknown; v: number } | null = null

const prontos = new WeakMap<Float32Array, AudioBuffer>()
function emBuffer(l: Float32Array, r: Float32Array): AudioBuffer {
  const b = new AudioBuffer({ numberOfChannels: 2, length: l.length, sampleRate: SR })
  b.copyToChannel(l as Float32Array<ArrayBuffer>, 0)
  b.copyToChannel(r as Float32Array<ArrayBuffer>, 1)
  return b
}
/** Os sons na velocidade da prévia, com o mesmo tom (null = ainda sendo feito). Só os da última velocidade ficam guardados. */
let esticados: { v: number; m: Map<Float32Array, AudioBuffer | null> } = { v: 1, m: new Map() }
function bufferDe({ l, r, volta }: Som, v: number): AudioBuffer | null {
  if (v === 1) {
    let b = prontos.get(l)
    if (!b) prontos.set(l, (b = emBuffer(l, r)))
    return b
  }
  if (esticados.v !== v) esticados = { v, m: new Map() }
  const { m } = esticados
  const b = m.get(l)
  if (b !== undefined) return b
  m.set(l, null)
  // (trocou a velocidade no meio: este não serve mais)
  const folga = () => new Promise<void>((ok, nao) => setTimeout(() => (esticados.m === m ? ok() : nao()), 0))
  void esticar(l, r, v, SR, volta !== undefined ? ESTICA_MUSICA : ESTICA_VOZ, folga, SR)
    .then((y) => m.set(l, emBuffer(y.l, y.r)))
    .catch(() => m.delete(l))
  return null
}
/** Um som para tocar (só a trilha tem `volta`, mesmo que seja null: uma vez basta). */
interface Som {
  l: Float32Array
  r: Float32Array
  volta?: Volta | null
}
/** Começa a tocar em `quando` (relógio do áudio), a partir do ponto `desde` do som (s). */
function tocar(saida: AudioNode, buffer: AudioBuffer, { l, volta }: Som, quando: number, desde: number, vol: number, x: number, v: number, z: number): Tocando {
  const src = new AudioBufferSourceNode(saida.context, { buffer, ...(volta ? { loop: true, loopStart: volta.x / SR / v, loopEnd: volta.n / SR / v } : {}) })
  const g = new GainNode(saida.context, { gain: 0 })
  src.connect(g).connect(saida)
  g.gain.setTargetAtTime(vol, quando, desde > 0.01 ? 0.01 : 0.0005)
  src.start(quando, desde / v)
  return { src, g, l, x, c: quando, vol, v, z }
}
/** Em outra velocidade: já vai fazendo os sons nela, para tocarem assim que a pessoa mandar. */
function preparar(m: Mistura, v: number) {
  if (v === 1) return
  if (m.trilha) bufferDe(m.trilha, v)
  for (const e of m.efeitos) bufferDe({ l: e.l, r: e.r }, v)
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

/** O que toca junto com a voz gravada ou, na Finalização, com a dublada no lugar dela. */
let comDub: { m: Mistura | null; dub: EfeitoNoVideo[]; y: Mistura } | null = null
function misturaDaVez(): Mistura | null {
  const m = naMontagem() ? misturaAgora() : null
  const dub = efeitosDaDub(volumeDaVoz())
  calarVoz(!!dub)
  if (!dub) return m
  if (comDub?.m !== m || comDub.dub !== dub) comDub = { m, dub, y: { ...(m ?? { dur: trechosAgora().edDur, trilha: null }), efeitos: [...(m?.efeitos ?? []), ...dub] } }
  return comDub.y
}

/** A prévia está no tempo T: põe a trilha e os efeitos no lugar. */
export function sonsNoTempo(T: number, tocando: boolean) {
  const v = vozViva()
  if (!v) return
  const m = misturaDaVez()
  // o limite da soma (vai uma vez, e de novo quando muda)
  const limite = m ? dB(tetoDosSons()) : SEM_TETO
  if (v.mesa && (teto?.de !== v.mesa || teto.v !== limite)) {
    teto = { de: v.mesa, v: limite }
    v.mesa.port.postMessage(limite)
  }
  const ritmo = velocAgora()
  if (m) preparar(m, ritmo)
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
  /** Quanto o som está longe de onde deveria (em outra velocidade, não serve mais). */
  const longe = (a: Tocando) => (a.v === ritmo ? Math.abs(a.x + (c - a.c) * ritmo - x) / Math.max(1, ritmo) : Infinity)

  // (o volume anda um pouco à frente: a subida e a descida levam esse tempo para chegar)
  const logo = x + 0.04 * ritmo
  // antes da primeira nota (a abertura ainda é só dela) e depois do fim dela, a trilha não toca
  const t = m.trilha && x >= m.trilha.desde && x < m.trilha.ate ? m.trilha : null
  if (trilha && (trilha.l !== t?.l || trilha.z !== t.zero || longe(trilha) > DESVIO.trilha)) {
    soltar(trilha)
    trilha = null
  }
  if (t) {
    const vol = t.ganho(logo)
    const q = naVolta(t.volta, Math.round((x - t.zero) * SR))
    const b = trilha ? null : bufferDe(t, ritmo)
    if (trilha) volume(trilha, vol)
    else if (b && q < t.l.length) trilha = tocar(v.saida, b, t, c, q / SR, vol, x, ritmo, t.zero)
  }

  const zero = (e: EfeitoNoVideo) => e.t - (e.de ?? 0)
  const fim = (e: EfeitoNoVideo) => e.t + duraNoVideo(e, SR)
  const forca = (e: EfeitoNoVideo, y: number) => e.g * (e.curva ? e.curva(y) : 1)
  for (const [id, a] of efeitos) {
    const e = m.efeitos.find((y) => y.id === id)
    if (e && e.l === a.l && zero(e) === a.z && longe(a) < DESVIO.efeito && x < fim(e)) volume(a, forca(e, Math.max(e.t, logo)))
    else {
      soltar(a)
      efeitos.delete(id)
    }
  }
  for (const e of m.efeitos) {
    if (efeitos.has(e.id) || x < e.t - ANTES * ritmo || x > fim(e) - 0.02) continue
    const b = bufferDe({ l: e.l, r: e.r }, ritmo)
    if (!b) continue
    const falta = Math.max(0, e.t - x)
    // (já com o volume de logo depois do começo: a primeira batida não pode sair abafada)
    efeitos.set(e.id, tocar(v.saida, b, { l: e.l, r: e.r }, c + falta / ritmo, x + falta - zero(e), forca(e, Math.max(e.t, x) + 0.04 * ritmo), x + falta, ritmo, zero(e)))
  }
}
import.meta.hot?.dispose(calarSons)
