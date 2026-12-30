// O que está escrito na tela (motions, letterings, a abertura e o encerramento) no idioma do vídeo pronto. A tradução fica presa ao texto original, e
// não ao motion: mudar o lugar, o tamanho ou o template dele não pede outra, e só um texto novo falta traduzir. Nas etapas de edição nada muda de
// idioma; quem muda é o vídeo pronto (cenaFinal.ts) e a exportação. Como cada texto é recolhido e devolvido: core/telaIdiomas.ts. Quem traduz: telaIA.ts.
import { create } from 'zustand'
import type { Campos, Motion } from '../core/motion'
import { ditoTraduzido, type Dito, type FalaDublada, type Falado } from '../core/motionFala'
import { camposNo, modeloNo, semRepetir, textosDoModelo, textosDoMotion, type MapaTela, type TextoTela } from '../core/telaIdiomas'
import type { ModeloVinheta, Vinheta } from '../core/vinheta'
import { falasDubladas } from './dubEstado'
import { useTraducoes } from './legendasIdiomas'
import type { Desenhavel } from './motionDesenho'
import { situar, type NoTempo } from './motionSituado'
import type { Cena } from './rostos'
import { useEditor } from './store'
import { temDesenho } from './vinhetaDesenho'

export interface EstadoTela {
  /** Eles acompanham o idioma do vídeo. */
  on: boolean
  /** Por idioma: cada texto original e o traduzido. */
  lista: Record<string, MapaTela>
}
const COMECO: EstadoTela = { on: true, lista: {} }
export const useTela = create<EstadoTela>(() => COMECO)
const EST = useTela.getState
const semEd = useEditor.subscribe((s, a) => {
  if (s.token !== a.token) useTela.setState(COMECO)
})
import.meta.hot?.dispose(semEd)

// ---------- os textos ----------

type DoVideo = { motions: Motion[]; vinhetas: Vinheta[] }
let ultimos: (DoVideo & { ts: TextoTela[] }) | null = null
/** Tudo o que está escrito na tela e precisa de tradução, um de cada. */
export function textosDaTela({ motions, vinhetas }: DoVideo = useEditor.getState()): TextoTela[] {
  if (ultimos?.motions !== motions || ultimos.vinhetas !== vinhetas)
    ultimos = { motions, vinhetas, ts: semRepetir([...vinhetas.filter(temDesenho).flatMap((v) => textosDoModelo(v.modelo)), ...motions.flatMap((m) => textosDoMotion(m.tpl, m.campos))]) }
  return ultimos.ts
}
/** Os que ainda não têm tradução neste idioma. */
export const faltaTela = (id: string, ts = textosDaTela(), { lista } = EST()) => ts.filter((t) => lista[id]?.[t.o] == null)
/** Algum texto da tela de agora já está neste idioma? */
export const temTela = (id: string, ts = textosDaTela(), { lista } = EST()) => ts.some((t) => lista[id]?.[t.o] != null)
/** Guarda as traduções novas (ou a que a pessoa corrigiu). */
export const porTela = (id: string, novas: MapaTela) => useTela.setState(({ lista }) => ({ lista: { ...lista, [id]: { ...lista[id], ...novas } } }))
export const tirarTela = (id: string) => useTela.setState(({ lista }) => ({ lista: Object.fromEntries(Object.entries(lista).filter(([k]) => k !== id)) }))

/**
 * O idioma do que está escrito na tela: o da voz que se ouve ou, com a voz gravada, o da legenda que a pessoa pôs no vídeo. null = como ela escreveu:
 * não há outro idioma no vídeo, ela não quer trocar ou ainda não foi traduzido. (Onde não há o que traduzir, os números e as palavras do desenho mudam.)
 */
export function linguaDaTela(dub?: string | null): string | null {
  const { on } = EST()
  const id = dub ?? useTraducoes.getState().noVideo
  return on && id && (temTela(id) || !textosDaTela().length) ? id : null
}

// ---------- no vídeo ----------
// (a prévia, os sons e a exportação guardam as contas de cada motion pelos textos dele: os traduzidos também precisam ser sempre o mesmo objeto)

interface EmIdioma<T> {
  id: string
  mapa: MapaTela
  v: T
}
const NADA: MapaTela = {}
/** O que já foi posto no idioma. Os últimos: quem ouve um idioma e volta ao outro não refaz a conta. */
function noIdioma<K extends object, T>(feitos: WeakMap<K, EmIdioma<T>[]>, de: K, id: string, fazer: (mapa: MapaTela) => T): T {
  const mapa = EST().lista[id] ?? NADA
  let xs = feitos.get(de)
  if (!xs) feitos.set(de, (xs = []))
  const x = xs.find((y) => y.id === id && y.mapa === mapa)
  if (x) return x.v
  const v = fazer(mapa)
  xs.unshift({ id, mapa, v })
  xs.length = Math.min(xs.length, 4)
  return v
}
const campos = new WeakMap<Campos, EmIdioma<Campos>[]>()
const modelos = new WeakMap<ModeloVinheta, EmIdioma<ModeloVinheta>[]>()

type Hora = Pick<NoTempo, 'tpl' | 'srcT' | 'dur' | 'diz' | 'naFala'> & Pick<Falado, 'items' | 'ranges'> & { falas: FalaDublada[] | undefined; dito: Dito | null }
const horas = new WeakMap<Campos, Hora[]>()
/** Quando cada palavra traduzida entra: junto com a voz que se ouve. */
function ditoNo({ tpl, srcT, dur, diz, naFala, campos: de }: NoTempo, cs: Campos, f: Falado, id: string, falas: FalaDublada[] | undefined): Dito | null {
  let xs = horas.get(cs)
  if (!xs) horas.set(cs, (xs = []))
  const x = xs.find((y) => y.items === f.items && y.ranges === f.ranges && y.falas === falas && y.srcT === srcT && y.dur === dur && y.tpl === tpl && y.diz === diz && y.naFala === naFala)
  if (x) return x.dito
  const dito = ditoTraduzido({ tpl, campos: de, srcT, dur, diz, naFala }, cs, f, id, falas)
  xs.unshift({ tpl, srcT, dur, diz, naFala, items: f.items, ranges: f.ranges, falas, dito })
  xs.length = Math.min(xs.length, 4)
  return dito
}
/** O motion como ele aparece no vídeo pronto (situar), no idioma dele. `dub` = a voz que se ouve (null = a gravada). */
export function situarNoIdioma<M extends NoTempo>(m: M, f: Falado & Cena, dub?: string | null): M & Pick<Desenhavel, 'dito' | 'rostos'> {
  const s = situar(m, f)
  const id = linguaDaTela(dub)
  if (!id) return s
  const cs = noIdioma(campos, m.campos, id, (mapa) => camposNo(m.tpl, m.campos, mapa, id))
  return { ...s, campos: cs, dito: ditoNo(m, cs, f, id, dub ? falasDubladas(dub) : undefined) }
}
/** A abertura e o encerramento no idioma dele. O som continua o do original: a troca é só do que está escrito. */
export function vinhetasNoIdioma(dub?: string | null): Vinheta[] {
  const { vinhetas } = useEditor.getState()
  const id = linguaDaTela(dub)
  return id ? vinhetas.map((v) => (temDesenho(v) ? { ...v, modelo: noIdioma(modelos, v.modelo, id, (mapa) => modeloNo(v.modelo, mapa, id)) } : v)) : vinhetas
}
