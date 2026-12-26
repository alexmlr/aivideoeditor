// O som da abertura e do encerramento: feito para o modelo, da biblioteca, do próprio vídeo da pessoa, de um arquivo dela ou criado
// com IA. O áudio fica na memória; qual deles toca e com que volume está na vinheta. Quem mistura (sonsVideo.ts) pergunta aqui, e o
// que ainda não existe começa a ser feito na hora.
import { create } from 'zustand'
import { prepararSom, type SomPronto, type VinhetaNaMistura } from '../core/audio/sons'
import type { LadoVinheta, MidiaVinheta, Vinheta } from '../core/vinheta'
import { partitura, tocarPartitura } from './vinhetaSintese'

const SR = 48000
/** Um som pronto e o desenho dele: a altura de cada barra (0 a 1). */
export interface FichaSom {
  som: SomPronto
  barras: number[]
}
/** `faz` = ainda sendo feito; `mudo` = não tem som (o vídeo da pessoa é mudo). */
type Ficha = FichaSom | 'faz' | 'mudo'
const fichas = new Map<string, Ficha>()
/** Quantos sons prontos ficam guardados (4 s ocupam 1,5 MB). */
const GUARDA = 14
/** Muda a cada som que fica pronto: a tela e a mistura perguntam de novo. */
export const useSomVinheta = create<{ v: number }>(() => ({ v: 0 }))

/** Um som da pessoa (do computador ou da IA): fica na lista para usar de novo. */
export interface MeuSom extends FichaSom {
  id: string
  nome: string
  /** O pedido que o criou na IA. */
  pedido?: string
  /** O arquivo de onde ele veio: escolhendo o mesmo de novo, ele já está pronto. */
  origem?: string
}
export const useMeusSons = create<{ lista: MeuSom[] }>(() => ({ lista: [] }))
export const guardarMeuSom = (s: MeuSom) => useMeusSons.setState((x) => ({ lista: [...x.lista, s] }))

/** O desenho do som: a força de cada pedaço dele. */
export function barrasDe({ l, r }: Pick<SomPronto, 'l' | 'r'>, n = 32, de = 0, ate = l.length): number[] {
  const hs = Array.from({ length: n }, (_, k) => {
    const a = Math.floor(de + (k * (ate - de)) / n)
    const b = Math.min(l.length, Math.max(a + 1, Math.floor(de + ((k + 1) * (ate - de)) / n)))
    let m = 0
    for (let i = a; i < b; i++) m += l[i] * l[i] + r[i] * r[i]
    return b > a ? Math.sqrt(m / (b - a)) : 0
  })
  const max = Math.max(1e-6, ...hs)
  return hs.map((h) => h / max)
}
const ficha = (som: SomPronto): FichaSom => ({ som, barras: barrasDe(som) })

// ---------- de onde vem ----------
/** Do vídeo da pessoa, o áudio é lido em pedaços: este tanto a cada vez, com folga para a vinheta mais longa (s). */
const PEDACO = 60
const FOLGA = 62
async function somDoVideo(m: MidiaVinheta, de: number): Promise<SomPronto | null> {
  const Mb = await import('mediabunny')
  const inp = new Mb.Input({ formats: Mb.ALL_FORMATS, source: new Mb.BlobSource(m.arquivo) })
  try {
    const faixa = await inp.getPrimaryAudioTrack()
    if (!faixa || !(await faixa.canDecode())) return null
    const dura = Math.max(0.1, Math.min(PEDACO + FOLGA, (m.dur ?? PEDACO + FOLGA) - de))
    const c = new OfflineAudioContext(2, Math.ceil(dura * SR), SR)
    for await (const b of new Mb.AudioBufferSink(faixa).buffers(de, de + dura)) {
      const src = new AudioBufferSourceNode(c, { buffer: b.buffer })
      src.connect(c.destination)
      const t = b.timestamp - de
      src.start(Math.max(0, t), Math.max(0, -t))
    }
    const b = await c.startRendering()
    return prepararSom(b.getChannelData(0), b.getChannelData(1), SR, 'efeito', true)
  } finally {
    ;(inp as unknown as { dispose?: () => void }).dispose?.()
  }
}

interface Pedido {
  chave: string
  /** Onde a vinheta começa dentro do som (s). */
  de?: number
  faz: () => Promise<SomPronto | null>
}
// (a vinheta é imutável: a mesma tem sempre o mesmo pedido, e a prévia pergunta a cada quadro)
const pedidos = new WeakMap<Vinheta, Pedido | MeuSom | null>()
function pedidoDe(v: Vinheta): Pedido | MeuSom | null {
  const ja = pedidos.get(v)
  if (ja !== undefined) return ja
  const novo = (): Pedido | MeuSom | null => {
    const id = v.som?.id
    if (!id) return null
    if (id === 'video') {
      const m = v.midia
      if (!m?.video) return null
      const mi = m.mi ?? 0
      const p = Math.floor(mi / PEDACO) * PEDACO
      return { chave: 'video|' + m.url + '|' + p, de: mi - p, faz: () => somDoVideo(m, p) }
    }
    const meu = useMeusSons.getState().lista.find((s) => s.id === id)
    if (meu) return meu
    const notas = partitura(id, v.midia ? null : v.modelo, v.dur)
    return {
      chave: JSON.stringify([v.dur, notas]),
      faz: async () => {
        const { l, r } = await tocarPartitura(notas, v.dur, SR)
        return prepararSom(l, r, SR, 'efeito', true)
      },
    }
  }
  const p = novo()
  pedidos.set(v, p)
  return p
}

/** O que cada lado quer agora: digitando o título, só o último pedido é feito. */
const quer: Partial<Record<LadoVinheta, { chave: string; h: ReturnType<typeof setTimeout> }>> = {}
const ESPERA = 220
const esperando = new Map<string, Promise<void>>()
function fazer({ chave, faz }: Pedido): Promise<void> {
  let p = esperando.get(chave)
  if (p) return p
  p = faz()
    .catch((e) => (console.error('som da vinheta', e), null))
    .then((som) => {
      fichas.delete(chave)
      fichas.set(chave, som ? ficha(som) : 'mudo')
      const emUso = Object.values(quer).map((q) => q.chave)
      for (const k of fichas.keys()) if (fichas.size > GUARDA && !emUso.includes(k)) fichas.delete(k)
    })
    .finally(() => {
      esperando.delete(chave)
      useSomVinheta.setState((s) => ({ v: s.v + 1 }))
    })
  esperando.set(chave, p)
  return p
}
/** O som de uma vinheta: pronto, sendo feito ou mudo (null = ela não tem som). */
export function somDaVinheta(v: Vinheta): Ficha | null {
  const p = pedidoDe(v)
  if (!p) return null
  if ('som' in p) return p
  const f = fichas.get(p.chave)
  const q = quer[v.lado]
  if (f !== undefined && f !== 'faz') {
    if (q?.chave !== p.chave) {
      clearTimeout(q?.h)
      quer[v.lado] = { chave: p.chave, h: 0 as never }
    }
    return f
  }
  if (q?.chave !== p.chave) {
    clearTimeout(q?.h)
    quer[v.lado] = { chave: p.chave, h: setTimeout(() => void fazer(p), q ? ESPERA : 0) }
  }
  return 'faz'
}

/** O som desta vinheta, se ele já está pronto (perguntar não manda fazer). */
export function fichaPronta(v: Vinheta): FichaSom | null {
  const p = pedidoDe(v)
  const f = !p || 'som' in p ? p : fichas.get(p.chave)
  return f && f !== 'faz' && f !== 'mudo' ? f : null
}

// ---------- para a mistura ----------
/** O último som pronto de cada lado: mudou só o título ou a duração, ele continua tocando enquanto o novo não chega. */
const ultimos: Partial<Record<LadoVinheta, { id: string; audio: SomPronto }>> = {}
const qual = (v: Vinheta) => v.som!.id + '|' + (v.midia?.url ?? v.modelo.id)
let ult: VinhetaNaMistura[] = []
const mesma = (a: VinhetaNaMistura, b: VinhetaNaMistura) => a.lado === b.lado && a.trilha === b.trilha && a.som?.audio === b.som?.audio && a.som?.vol === b.som?.vol && a.som?.de === b.som?.de
/** As vinhetas do vídeo com o áudio de cada uma (a mesma lista, enquanto nada que conta muda). */
export function vinhetasNaMistura(vs: Vinheta[]): VinhetaNaMistura[] {
  const lista = vs.map((v): VinhetaNaMistura => {
    const f = somDaVinheta(v)
    if (!v.som || !f || f === 'mudo') return { lado: v.lado, trilha: v.trilha }
    const { id, vol } = v.som
    // (numa imagem não há modelo: o som que vem com ela é o Suave)
    const nome = id === 'auto' && v.midia ? 'Suave' : v.som.nome
    const p = pedidoDe(v)!
    if (f !== 'faz') ultimos[v.lado] = { id: qual(v), audio: f.som }
    const u = ultimos[v.lado]
    return { lado: v.lado, trilha: v.trilha, som: u?.id === qual(v) ? { id, nome, vol, audio: u.audio, de: 'faz' in p ? p.de : undefined } : undefined }
  })
  if (lista.length === ult.length && lista.every((x, i) => mesma(x, ult[i]))) return ult
  return (ult = lista)
}
/** Espera os sons das vinhetas ficarem prontos (a exportação e quem vai tocar a vinheta do começo). */
export async function sonsDasVinhetas(vs: Vinheta[]): Promise<void> {
  await Promise.all(
    vs.map(async (v) => {
      const p = pedidoDe(v)
      if (p && 'faz' in p && (fichas.get(p.chave) ?? 'faz') === 'faz') await fazer(p)
    }),
  )
}
