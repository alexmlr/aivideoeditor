// Tocar a partir do roteiro: só uma fala, dela até o fim do vídeo ou só a emenda de um corte fino. Guarda também se a prévia
// está tocando e quanto já andou do vídeo e da fala: é o que os botões de tocar (o da fala e o da linha do tempo) desenham no
// anel. O andamento muda a cada quadro, então quem desenha ouve direto (ouvirAndamento), fora do React.
import { create } from 'zustand'
import { inicioFala } from '../core/cortes'
import { temMontagem } from '../core/montagem'
import { fimNoVideo } from '../core/respiro'
import { ed2src, src2ed } from '../core/trechos'
import type { Fala, Intervalo, ItemRoteiro } from '../core/tipos'
import { fimDaFala, naMontagem, trechosAgora } from './agora'
import { falaNoTempo } from './falaAgora'
import { previaAtual, type Quadro } from './previa'
import type { FonteVideo } from './store'

/** fala = para no fim dela; fim = segue até o fim do vídeo; emenda = só o pedaço em volta de um corte fino; cortada = uma fala
 *  cortada, como foi gravada. */
type Modo = 'fala' | 'fim' | 'emenda' | 'cortada'
export const useToca = create<{ on: boolean; modo: Modo }>(() => ({ on: false, modo: 'fim' }))

export interface Andamento {
  /** Tempo T. */
  t: number
  /** Quanto do vídeo editado já passou (0 a 1). */
  video: number
  /** A fala sob a agulha (-1 = nenhuma) e quanto dela já passou (0 a 1). */
  fala: number
  daFala: number
}
let agora: Andamento = { t: 0, video: 0, fala: -1, daFala: 0 }
export const andamento = () => agora
const ouvintes = new Set<(a: Andamento) => void>()
export function ouvirAndamento(f: (a: Andamento) => void) {
  ouvintes.add(f)
  f(agora)
  return () => {
    ouvintes.delete(f)
  }
}

/** Onde a fala i acaba (T) no vídeo desta etapa: na montagem, a vizinha dela na gravação pode estar longe. */
function fimDela(items: ItemRoteiro[], i: number, fontes: FonteVideo[], fps: number): number {
  const it = items[i] as Fala
  return (naMontagem() && temMontagem(items) ? fimDaFala(items, fontes, fps, it.uid!) : fimNoVideo(items, i, fontes, fps)) ?? it.end
}
/** Começo e fim da fala no tempo do vídeo editado (uma fala cortada: no tempo da gravação). */
let faixa: { items: unknown; ranges: unknown; i: number; solta: boolean; gravacao: boolean; a: number; b: number } | null = null
function faixaDaFala(i: number, solta: boolean) {
  const { items, fontes, fps, ranges, edDur } = trechosAgora()
  if (faixa?.items === items && faixa.ranges === ranges && faixa.i === i && faixa.solta === solta) return faixa
  const it = items[i] as Fala
  const s = solta ? null : inicioFala(it, fontes, ranges, fps)
  const a = s == null ? it.start! : src2ed(ranges, edDur, s)
  const b = s == null ? it.end : src2ed(ranges, edDur, fimDela(items, i, fontes, fps))
  faixa = { items, ranges, i, solta, gravacao: s == null, a, b }
  return faixa
}

/** A prévia avisa a cada quadro: o tempo do vídeo editado e a fala sob a agulha. */
export function andou(q: Quadro, ed: number, edDur: number, fala: number) {
  const s = useToca.getState()
  if (s.on !== q.tocando) useToca.setState(q.tocando ? { on: true } : { on: false, modo: 'fim' })
  // tocando longe da fala pedida (a agulha foi arrastada, por exemplo): não é mais "só esta fala"
  else if (q.tocando && (s.modo === 'cortada' ? !q.trecho : s.modo === 'fala' && !naPedida(q.t))) useToca.setState({ modo: 'fim' })
  if (q.t === agora.t && fala === agora.fala && agora.video === (edDur ? ed / edDur : 0)) return
  let daFala = 0
  if (fala >= 0) {
    const f = faixaDaFala(fala, q.trecho)
    daFala = Math.min(1, Math.max(0, ((f.gravacao ? q.t : ed) - f.a) / Math.max(0.05, f.b - f.a)))
  }
  agora = { t: q.t, video: edDur ? Math.min(1, ed / edDur) : 0, fala, daFala }
  ouvintes.forEach((o) => o(agora))
}

/** A fala pedida em "só esta fala" e o pedaço dela (tempo T). */
let pedida: { uid?: number; a: number; b: number } = { a: 0, b: Infinity }
const naPedida = (t: number) => t >= pedida.a - 0.6 && t <= pedida.b + 0.4
/** A fala cortada que está sendo ouvida (uid). */
let ouvida: number | undefined
/** Onde a agulha está, da última vez que valeu a fala pedida (ou a cortada). */
let ficou: { uid?: number; t: number; idas?: number } | null = null

/**
 * A fala acesa no roteiro. Ouvindo só uma fala, mantida ou cortada, é ela do começo ao fim, e continua sendo com a agulha
 * parada onde acabou: as pontas do que se ouve encostam nas falas vizinhas.
 */
export function falaAcesa(items: ItemRoteiro[], ranges: Intervalo[], q: Quadro, fps: number): number {
  const idas = previaAtual.p?.idas
  const so = q.trecho ? ouvida : useToca.getState().modo === 'fala' && naPedida(q.t) ? pedida.uid : undefined
  const uid = so ?? (ficou && !q.tocando && idas === ficou.idas && Math.abs(q.t - ficou.t) < 0.05 ? ficou.uid : undefined)
  const i = uid == null ? -1 : items.findIndex((x) => x.type === 'row' && x.uid === uid)
  if (i < 0) ficou = null
  else if (so != null) ficou = { uid, t: q.t, idas }
  return i < 0 ? falaNoTempo(items, ranges, q.t, fps) : i
}

/** Onde a fala foi pausada pelo botão dela: tocar de novo continua dali. */
let parada: { i: number; t: number; modo: Modo } | null = null

/** O botão da fala i: toca (só ela ou dela até o fim) ou, se ela já está tocando, pausa. */
export function tocarFala(i: number, modo: 'fala' | 'fim') {
  const p = previaAtual.p
  const { items, fontes, fps, ranges } = trechosAgora()
  const it = items[i] as Fala | undefined
  if (!p || !it || it.start == null) return
  const de = parada
  parada = null
  const s = inicioFala(it, fontes, ranges, fps)
  if (s == null) {
    // fala cortada inteira: toca o trecho da gravação, só para ouvir o que foi tirado
    ouvida = it.uid
    useToca.setState({ modo: 'cortada' })
    p.ouvirTrecho(it.start, it.end)
    return
  }
  const segue = de?.i === i && de.modo === modo && Math.abs(p.currentTime - de.t) < 0.05
  useToca.setState({ modo })
  if (modo === 'fim') return segue ? p.tocar() : p.tocarDe(s)
  pedida = { uid: it.uid, a: s, b: fimDela(items, i, fontes, fps) }
  p.tocarAte(segue ? de.t : s, pedida.b)
}

export function pausarFala(i: number) {
  const p = previaAtual.p
  if (!p) return
  const { modo } = useToca.getState()
  p.pause()
  parada = { i, t: p.currentTime, modo }
}

/** Já tocando só esta fala: não para mais no fim dela. */
export function seguirAteOFim() {
  useToca.setState({ modo: 'fim' })
  previaAtual.p?.tocar()
}

/** Cortes finos, com uma ponta na mão: a prévia mostra, parada, o quadro que está nela (a lista e o som esperam soltar). */
export function verPonta(t: number) {
  const p = previaAtual.p
  if (!p) return
  parada = null
  useToca.setState({ on: false, modo: 'emenda' })
  p.irPara(Math.max(0, t), true)
}

/** Cortes finos: toca um pouco antes e um pouco depois da ponta mexida, para ouvir como ficou a emenda. */
export function ouvirEmenda(i: number, ponta: 'ini' | 'fim') {
  const p = previaAtual.p
  const { items, fontes, fps, ranges, edDur } = trechosAgora()
  const it = items[i] as Fala | undefined
  if (!p || !it) return
  const s = ponta === 'ini' ? inicioFala(it, fontes, ranges, fps) : fimNoVideo(items, i, fontes, fps)
  if (s == null) return
  const x = src2ed(ranges, edDur, s)
  parada = null
  useToca.setState({ modo: 'emenda' })
  p.tocarAte(ed2src(ranges, Math.max(0, x - 1.1)), ed2src(ranges, Math.min(edDur, x + 1.3)))
}
