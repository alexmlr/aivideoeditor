// As dublagens do vídeo: o que está pronto, qual toca na prévia e como cada fala entra no vídeo. Cada fala dublada fica presa ao texto
// original e aos segundos da gravação: acompanha os cortes, e quando a fala muda só ela precisa ser dublada de novo. Quem dubla é
// editor/dublagem.ts; o encaixe no tempo está em core/dublagem.ts.
import { create } from 'zustand'
import { esticar as esticarSom } from '../core/audio/palavra'
import { dB, type EfeitoNoVideo } from '../core/audio/sons'
import { alvosDub, encaixarDub, type AlvoDub, type PalavraDub } from '../core/dublagem'
import { ed2src } from '../core/trechos'
import type { FalaDublada } from '../core/motionFala'
import type { Fala } from '../core/tipos'
import { trechosDoVideo } from './agora'
import { falasDoVideo } from './falasVideo'
import { blocosLegenda, esticar, type BlocoLeg } from './legendas'
import { idiomaDe, letrasCheias, type Traducao } from './legendasIdiomas'
import { useEditor } from './store'

const SR = 48000

/** Uma fala dublada. */
export interface FalaDub {
  /** A parte do vídeo, os segundos dentro dela e o texto original. */
  f: number
  s: number
  e: number
  o: string
  /** O que a voz diz, e o tempo de cada palavra no som dela. */
  t: string
  ws: PalavraDub[]
  /** O som, e o pedaço dele que vale (s): sem o silêncio das pontas. */
  mp3: Blob
  de: number
  dur: number
}
export interface Dublagem {
  id: string
  falas: FalaDub[]
  /** O volume da voz (LUFS). */
  lufs: number
}
interface Estado {
  lista: Dublagem[]
  /** O idioma que toca na prévia da Finalização (null = a voz gravada). */
  ouvir: string | null
  /** Preparando o som dele. */
  preparando: boolean
}
export const useDublagens = create<Estado>(() => ({ lista: [], ouvir: null, preparando: false }))
const EST = useDublagens.getState
const semEd = useEditor.subscribe((s, a) => {
  if (s.token !== a.token) useDublagens.setState({ lista: [], ouvir: null, preparando: false })
})
import.meta.hot?.dispose(semEd)

export const dublagem = (id: string) => EST().lista.find((d) => d.id === id)
export function porDublagem(d: Dublagem) {
  useDublagens.setState(({ lista }) => ({ lista: lista.some((x) => x.id === d.id) ? lista.map((x) => (x.id === d.id ? d : x)) : [...lista, d] }))
}
export const tirarDublagem = (id: string) => useDublagens.setState(({ lista, ouvir }) => ({ lista: lista.filter((x) => x.id !== id), ouvir: ouvir === id ? null : ouvir }))

// ---------- cada fala do vídeo com a dublagem dela ----------

/** As falas do vídeo de agora, com o tempo que a dublagem tem em cada uma. */
export function alvosAgora(): AlvoDub[] {
  const { fontes, edDur } = trechosDoVideo()
  return alvosDub(falasDoVideo(), fontes, edDur)
}
/** A dublagem de cada fala (null = falta dublar: ela é nova ou mudou). */
export function casarDub(alvos: AlvoDub[], d: Dublagem | undefined): (FalaDub | null)[] {
  const porTexto = new Map<string, FalaDub[]>()
  for (const x of d?.falas ?? []) {
    const k = x.f + '|' + x.o
    const xs = porTexto.get(k)
    if (xs) xs.push(x)
    else porTexto.set(k, [x])
  }
  return alvos.map((a) => porTexto.get(a.f + '|' + a.o)?.reduce((m, x) => (Math.abs(x.s - a.s) < Math.abs(m.s - a.s) ? x : m)) ?? null)
}
/** As falas que ainda não têm dublagem neste idioma. */
export const faltaDublar = (id: string, alvos = alvosAgora()) => {
  const ds = casarDub(alvos, dublagem(id))
  return alvos.filter((_, i) => !ds[i])
}

interface NoVideo {
  /** A fala gravada. */
  a: AlvoDub
  fala: FalaDub
  /** Quando a voz começa no vídeo editado (s) e em que velocidade ela toca. */
  t: number
  v: number
}
/** Onde cada fala dublada entra no vídeo de agora. */
export function encaixesDub(d: Dublagem): NoVideo[] {
  const alvos = alvosAgora()
  const { edDur } = trechosDoVideo()
  const com = casarDub(alvos, d).flatMap((fala, i) => (fala ? [{ fala, a: alvos[i] }] : []))
  const es = encaixarDub(com.map(({ a, fala }) => ({ ini: a.ini, fim: a.fim, ate: a.ate, dur: fala.dur })), edDur)
  return com.map((x, i) => ({ ...x, ...es[i] }))
}

// ---------- o som ----------

export const lerMp3 = async (b: Blob) => (await new OfflineAudioContext(1, 1, SR).decodeAudioData(await b.arrayBuffer())).getChannelData(0)
/** O pedaço que vale de uma fala, com as pontas sem estalo. */
export function aparar(x: Float32Array, de: number, dur: number): Float32Array {
  const y = x.slice(Math.max(0, Math.round(de * SR)), Math.max(0, Math.round((de + dur) * SR)))
  const borda = Math.min(Math.round(0.006 * SR), y.length >> 1)
  for (let i = 0; i < borda; i++) {
    y[i] *= i / borda
    y[y.length - 1 - i] *= i / borda
  }
  return y
}
const folga = () => new Promise((ok) => setTimeout(ok, 0))
/** Os sons de uma dublagem no lugar deles. voz = o volume da voz do vídeo (LUFS): a dublada sai igual. */
async function montar(d: Dublagem, voz: number, crus: Map<FalaDub, Float32Array>, vale: () => boolean): Promise<EfeitoNoVideo[]> {
  const out: EfeitoNoVideo[] = []
  const nome = 'Voz em ' + idiomaDe(d.id).n.toLowerCase()
  for (const { fala, t, v } of encaixesDub(d)) {
    let x = crus.get(fala)
    if (!x) crus.set(fala, (x = aparar(await lerMp3(fala.mp3), fala.de, fala.dur)))
    if (!vale()) return []
    const y = Math.abs(v - 1) < 0.004 ? x : esticarSom(x, Math.round(x.length / v), SR)
    let pico = 1e-4
    for (let i = 0; i < y.length; i += 3) pico = Math.max(pico, Math.abs(y[i]))
    out.push({ id: 'dub-' + out.length, som: 'dub', nome, l: y, r: y, t, g: Math.min(0.95 / pico, dB(voz - d.lufs)) })
    // (a tela não trava: uma fala de cada vez)
    await folga()
  }
  return out
}

/** A que está pronta para tocar, e para que vídeo ela foi feita. */
let pronta: { d: Dublagem; de: unknown[]; voz: number; efeitos: EfeitoNoVideo[] | null; crus: Map<FalaDub, Float32Array> } | null = null
const deAgora = () => {
  const { items, ranges, fontes } = trechosDoVideo()
  return [items, ranges, fontes]
}
/** Os sons da dublagem que toca na prévia (null = toca a voz gravada). Enquanto eles não ficam prontos, a lista vem vazia. */
export function efeitosDaDub(voz: number): EfeitoNoVideo[] | null {
  const { ouvir } = EST()
  const d = ouvir ? dublagem(ouvir) : undefined
  if (!d) return null
  const de = deAgora()
  if (pronta?.d === d && Math.abs(pronta.voz - voz) < 0.3 && pronta.de.every((x, i) => x === de[i])) return pronta.efeitos ?? []
  const esta = (pronta = { d, de, voz, efeitos: null, crus: pronta?.d.id === d.id ? pronta.crus : new Map() } as NonNullable<typeof pronta>)
  const vale = () => pronta === esta
  // (fora da vez de quem perguntou: a prévia pergunta no meio de um desenho)
  void folga()
    .then(() => useDublagens.setState({ preparando: true }))
    .then(() => montar(d, voz, esta.crus, vale))
    .then((efeitos) => {
      if (!vale()) return
      esta.efeitos = efeitos
      useDublagens.setState({ preparando: false })
    })
    .catch((e) => {
      console.error('dublagem', e)
      if (vale()) useDublagens.setState({ preparando: false, ouvir: null })
    })
  return []
}
/** Os mesmos sons para a exportação. */
export const dubParaExportar = (d: Dublagem, voz: number) => montar(d, voz, new Map(), () => true)

// ---------- o que ela diz, e quando ----------

const NENHUMA: FalaDublada[] = []
const ditas = new WeakMap<Dublagem, { de: unknown[]; l: FalaDublada[] }>()
/** Cada fala dublada no tempo do vídeo editado, palavra por palavra: o que está escrito na tela entra junto com ela. */
export function falasDubladas(id: string): FalaDublada[] {
  const d = dublagem(id)
  if (!d) return NENHUMA
  const de = deAgora()
  let x = ditas.get(d)
  if (!x?.de.every((y, i) => y === de[i]))
    ditas.set(d, (x = { de, l: encaixesDub(d).map(({ a, fala, t, v }) => ({ ini: a.ini, fim: a.fim, t, ate: t + fala.dur / v, ws: fala.ws.map((w) => ({ t: w.t, a: t + w.s / v })) })) }))
  return x.l
}

const legendas = new WeakMap<Dublagem, { de: unknown[]; t: Traducao }>()
/** A legenda do que a voz dublada diz, na hora em que ela diz. */
export function legendaDaDub(id: string): Traducao | undefined {
  const d = dublagem(id)
  if (!d) return undefined
  const de = deAgora()
  const antes = legendas.get(d)
  if (antes?.de.every((x, i) => x === de[i])) return antes.t
  const { ranges } = trechosDoVideo()
  // (as linhas são montadas no tempo do vídeo editado, com as pausas da voz dublada, e só depois passam para o da gravação)
  const falas = encaixesDub(d).map(({ fala, t, v }): Fala => {
    const words = fala.ws.map((w) => ({ t: w.t, s: t + w.s / v, e: t + w.e / v, cut: false }))
    return { type: 'row', cut: false, start: t, end: t + fala.dur / v, words }
  })
  const letras = idiomaDe(id).tipo === 'letras'
  const naGravacao = (x: number) => ed2src(ranges, x)
  const blocos = (linhas: 1 | 2, lin?: number): BlocoLeg[] =>
    (letras ? porLetras(falas, linhas, letrasCheias(lin ?? (linhas === 1 ? 32 : 42))) : blocosLegenda(falas, linhas, lin)).map((b) => ({
      s: naGravacao(b.s), e: naGravacao(b.e), l: b.l.map((ln) => ln.map((w) => ({ ...w, s: naGravacao(w.s), e: naGravacao(w.e) }))),
    }))
  const t: Traducao = { id, l: [], blocos }
  legendas.set(d, { de, t })
  return t
}
/** Nos idiomas escritos sem espaço, cada linha anda inteira. */
function porLetras(falas: Fala[], linhas: 1 | 2, max: number): BlocoLeg[] {
  const out: BlocoLeg[] = []
  for (const f of falas) {
    const ls: { t: string; s: number; e: number }[] = []
    for (const w of f.words ?? []) {
      const u = ls[ls.length - 1]
      if (u && [...u.t].length + [...w.t].length <= max) Object.assign(u, { t: u.t + w.t, e: w.e })
      else ls.push({ t: w.t, s: w.s, e: w.e })
    }
    for (let i = 0; i < ls.length; i += linhas) out.push({ s: ls[i].s, e: ls[Math.min(ls.length, i + linhas) - 1].e, l: ls.slice(i, i + linhas).map((w) => [w]) })
  }
  return esticar(out)
}
