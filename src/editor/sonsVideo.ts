// A trilha e os efeitos sonoros do vídeo. O áudio de cada som criado fica na memória; quais tocam, onde e com que volume está no
// estado do editor (sons), que o desfazer acompanha. A prévia, o MP4 e o XML perguntam sempre aqui.
import { create } from 'zustand'
import { falasNoEditado } from '../core/audio/agenda'
import { TETO_PADRAO } from '../core/audio/ajustes'
import { montarMistura, type Mistura, type SomExtra, type SomPronto } from '../core/audio/sons'
import { trechosAgora } from './agora'
import { useEditor } from './store'
import { calcularVoz, useVoz } from './vozEstado'

export const SR_SONS = 48000

/** Um som que a IA criou neste vídeo: usar de novo não custa. */
export interface Criado {
  id: string
  tipo: SomExtra['tipo']
  nome: string
  /** O texto que o criou: pedindo o mesmo efeito de novo, ele já está pronto. */
  pedido: string
  som: SomPronto
  /** O desenho dele: a altura de cada barra (0 a 1). */
  barras: number[]
}
export const useCriados = create<{ lista: Criado[] }>(() => ({ lista: [] }))
export const criado = (id: string) => useCriados.getState().lista.find((c) => c.id === id)
// outro vídeo: os de antes não valem
const semEd = useEditor.subscribe((s, a) => {
  if (s.token !== a.token) useCriados.setState({ lista: [] })
})
import.meta.hot?.dispose(semEd)

/** A voz que está valendo é a tratada. */
const tratada = () => useEditor.getState().audio.ligado && !useVoz.getState().original
/** O volume da voz no vídeo (LUFS): o da trilha e o dos efeitos são contados a partir dele. */
function volumeDaVoz(): number {
  const { volume, analise } = useVoz.getState()
  const v = (tratada() ? volume?.depoisLufs : volume?.antesLufs) ?? analise?.voz ?? NaN
  return Number.isFinite(v) ? v : -16
}
/** Com a trilha e os efeitos somados à voz, nada passa disto (dB): o limite do tratamento ou, sem ele, logo antes do estouro. */
export const tetoDosSons = () => (tratada() ? (useEditor.getState().audio.teto ?? TETO_PADRAO) : -0.5)

let ult: { de: unknown[]; m: Mistura; voz: number } | null = null
/** O que toca junto com a voz agora (guardado enquanto nada muda: a prévia pergunta a cada quadro). */
export function misturaAgora(): Mistura | null {
  const { sons } = useEditor.getState()
  if (!sons.length) return null
  const { items, fontes, ranges, edDur } = trechosAgora()
  const voz = volumeDaVoz()
  const de = [sons, items, fontes, voz, useCriados.getState().lista]
  if (!ult || de.some((x, i) => x !== ult!.de[i]))
    ult = {
      de,
      voz,
      m: montarMistura({
        sons, fontes, ranges, edDur, voz, sr: SR_SONS,
        audio: (id) => criado(id)?.som,
        palavras: falasNoEditado(items, ranges).palavras,
      }),
    }
  return ult.m
}
/** A mesma mistura, para a tela: ela se redesenha quando muda alguma coisa que conta. */
export function useMistura(): Mistura | null {
  useCriados(misturaAgora)
  useVoz(misturaAgora)
  return useEditor(misturaAgora)
}
/** O volume da trilha em cada instante do vídeo, em dB a partir do da voz (para o desenho). */
export function nivelDaTrilha(m: Mistura): (t: number) => number {
  const t = m.trilha!
  const base = (criado(t.som)?.som.lufs ?? 0) - (ult?.voz ?? -16)
  return (x) => 20 * Math.log10(t.ganho(x) + 1e-9) + base
}

export interface SonsExportar {
  mix: Mistura
  /** Limite de pico da soma (dB). */
  teto: number
}
/** A trilha e os efeitos para a exportação (null = não há), com o volume da voz em dia. */
export async function sonsParaExportar(): Promise<SonsExportar | null> {
  if (!useEditor.getState().sons.length) return null
  await calcularVoz()
  const mix = misturaAgora()
  return mix && (mix.trilha || mix.efeitos.length) ? { mix, teto: tetoDosSons() } : null
}
