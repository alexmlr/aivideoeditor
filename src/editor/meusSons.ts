// Os sons da pessoa para a abertura e o encerramento: os que a IA criou para ela e os arquivos que ela trouxe. Ficam guardados neste
// navegador (IndexedDB "ed-sons") e servem em qualquer projeto. A lista é leve; o áudio de cada um só é lido na hora de tocar.
import { create } from 'zustand'
import { emLaco, naVolta, prepararSom, voltaDa, type SomPronto } from '../core/audio/sons'

const SR = 48000

export interface MeuSom {
  id: string
  nome: string
  criado: number
  /** Quanto dura (s) e o desenho dele: a altura de cada barra (0 a 1). */
  dur: number
  barras: number[]
  /** O pedido que o criou na IA: é música que repete sem emenda. */
  pedido?: string
  /** O arquivo de onde ele veio: escolhendo o mesmo de novo, ele já está pronto. */
  origem?: string
}
/** No banco ele leva o áudio, do jeito que chegou (comprimido). */
type NoBanco = MeuSom & { dados: Blob }
export const useMeusSons = create<{ lista: MeuSom[] }>(() => ({ lista: [] }))

const SONS = 'sons'
let banco: Promise<IDBDatabase> | null = null
const abrir = () =>
  (banco ??= new Promise<IDBDatabase>((ok, falhou) => {
    const r = indexedDB.open('ed-sons', 1)
    r.onupgradeneeded = () => r.result.createObjectStore(SONS, { keyPath: 'id' })
    r.onsuccess = () => ok(r.result)
    r.onerror = () => {
      banco = null
      falhou(r.error)
    }
  }))
async function tx<T>(modo: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const t = (await abrir()).transaction(SONS, modo)
  const r = fn(t.objectStore(SONS))
  return new Promise((ok, falhou) => {
    t.oncomplete = () => ok(r.result)
    t.onerror = t.onabort = () => falhou(t.error)
  })
}

let lidos: Promise<void> | null = null
/** Traz a lista do que está guardado (uma vez só). */
export const carregarSons = (): Promise<void> =>
  (lidos ??= tx<NoBanco[]>('readonly', (s) => s.getAll()).then(
    (xs) => {
      const antes = xs.map(({ dados: _, ...m }): MeuSom => m).sort((a, b) => a.criado - b.criado)
      // (o que chegou enquanto o banco abria já está na lista)
      useMeusSons.setState((s) => ({ lista: [...antes.filter((x) => !s.lista.some((y) => y.id === x.id)), ...s.lista] }))
    },
    () => undefined,
  ))

/** O áudio dos que ainda não foram para o banco (ou não puderam ir: valem até a página fechar). */
const soAqui = new Map<string, SomPronto>()
/** Guarda um som novo. `dados` = o arquivo dele. */
export function guardarSom(s: Pick<MeuSom, 'nome' | 'barras' | 'pedido' | 'origem'>, som: SomPronto, dados: Blob): MeuSom {
  const m: MeuSom = { ...s, id: 'meu:' + crypto.randomUUID().slice(0, 8), criado: Date.now(), dur: som.l.length / SR }
  soAqui.set(m.id, som)
  useMeusSons.setState((x) => ({ lista: [...x.lista, m] }))
  void tx('readwrite', (t) => t.put({ ...m, dados } satisfies NoBanco)).then(
    () => soAqui.delete(m.id),
    () => undefined,
  )
  return m
}
/** O áudio de um som guardado (null = ele não existe mais). */
export async function audioDoSom(id: string): Promise<SomPronto | null> {
  const aqui = soAqui.get(id)
  if (aqui) return aqui
  const x = await tx<NoBanco | undefined>('readonly', (s) => s.get(id))
  if (!x) return null
  const b = await new OfflineAudioContext(2, 1, SR).decodeAudioData(await x.dados.arrayBuffer())
  return prepararSom(b.getChannelData(0), b.getChannelData(b.numberOfChannels > 1 ? 1 : 0), SR, 'efeito')
}
export async function renomearSom(id: string, nome: string) {
  useMeusSons.setState((s) => ({ lista: s.lista.map((x) => (x.id === id ? { ...x, nome } : x)) }))
  const x = await tx<NoBanco | undefined>('readonly', (s) => s.get(id))
  if (x) await tx('readwrite', (s) => s.put({ ...x, nome }))
}
export async function apagarSom(id: string) {
  soAqui.delete(id)
  useMeusSons.setState((s) => ({ lista: s.lista.filter((x) => x.id !== id) }))
  await tx('readwrite', (s) => s.delete(id))
}

/** A música que a IA criou, repetida sem emenda até durar `dur` segundos (o volume e o jeito dela não mudam). */
export function repetido(som: SomPronto, dur: number): SomPronto {
  const { cheia } = prepararSom(som.l, som.r, SR, 'trilha', true)
  // (a sobra faz a volta valer mesmo quando falta pouco para acabar)
  const v = voltaDa({ ...som, cheia }, SR, dur + 1.5)
  if (!v) return som
  const n = Math.round(dur * SR)
  const estica = (x: Float32Array) => {
    const y = emLaco(x, v)
    return Float32Array.from({ length: n }, (_, i) => y[naVolta(v, i)])
  }
  return { ...som, l: estica(som.l), r: estica(som.r), cheia: n }
}
