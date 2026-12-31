// A trilha e os efeitos sonoros do vídeo. O áudio de cada som criado fica na memória; quais tocam, onde e com que volume está no
// estado do editor (sons), que o desfazer acompanha. A prévia, o MP4 e o XML perguntam sempre aqui.
import { create } from 'zustand'
import { falasNoEditado } from '../core/audio/agenda'
import { TETO_PADRAO } from '../core/audio/ajustes'
import { montarMistura, type Mistura, type SomExtra, type SomPronto, type Subida } from '../core/audio/sons'
import { CAMADAS_MAX, insDe, insFaixas } from '../core/inserts'
import type { Fala } from '../core/tipos'
import { trechosAgora, trechosDaGravacao, trechosDoVideo } from './agora'
import type { Insert } from './buscaInserts'
import { dubParaExportar, type Dublagem } from './dubEstado'
import { useEditor } from './store'
import { sonsDasVinhetas, useSomVinheta, vinhetasNaMistura } from './vinhetaSom'
import { calcularVoz, useVoz } from './vozEstado'

export const SR_SONS = 48000

/** Um som deste vídeo: criado pela IA (usar de novo não custa) ou uma música do computador do usuário. */
export interface Criado {
  id: string
  tipo: SomExtra['tipo']
  nome: string
  /** O texto que o criou: pedindo o mesmo efeito de novo, ele já está pronto. */
  pedido: string
  /** Veio de um arquivo do usuário, e não da IA. */
  meu?: boolean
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
export function volumeDaVoz(): number {
  const { volume, analise } = useVoz.getState()
  const v = (tratada() ? volume?.depoisLufs : volume?.antesLufs) ?? analise?.voz ?? NaN
  return Number.isFinite(v) ? v : -16
}
/** Com a trilha e os efeitos somados à voz, nada passa disto (dB): o limite do tratamento ou, sem ele, logo antes do estouro. */
export const tetoDosSons = () => (tratada() ? (useEditor.getState().audio.teto ?? TETO_PADRAO) : -0.5)

/** As mídias que sobem a trilha, onde cada uma aparece no vídeo editado. */
function subidasDasMidias({ items, fontes, ranges, edDur, fps }: ReturnType<typeof trechosAgora>): Subida[] {
  const sobe = (i: number, camada: number) => (items[i].type === 'row' ? (insDe(items[i] as Fala, camada) as Insert | undefined)?.sobe : undefined)
  return Array.from({ length: CAMADAS_MAX }, (_, camada) =>
    items.some((_, i) => sobe(i, camada)) ? insFaixas(items, fontes, ranges, edDur, fps, camada).flatMap(({ i, a, b }) => (sobe(i, camada) ? [{ a, b, ...sobe(i, camada)! }] : [])) : [],
  ).flat()
}

let ult: { de: unknown[]; m: Mistura; voz: number } | null = null
/** O que toca junto com a voz agora (guardado enquanto nada muda: a prévia pergunta a cada quadro). */
export const misturaAgora = () => misturar(trechosAgora)
function misturar(trechos: typeof trechosAgora): Mistura | null {
  const { sons, vinhetas } = useEditor.getState()
  if (!sons.length && !vinhetas.some((v) => v.som)) return null
  const agora = trechos()
  const { items, fontes, ranges, edDur } = agora
  // (nas etapas de antes de Mídias, a abertura e o encerramento ainda não estão no vídeo)
  const vin = vinhetasNaMistura(vinhetas.filter((v) => ranges.some((r) => r.vazio === v.lado)))
  if (!sons.length && !vin.some((v) => v.som)) return null
  const voz = volumeDaVoz()
  const de = [sons, items, ranges, voz, useCriados.getState().lista, vin]
  if (!ult || de.some((x, i) => x !== ult!.de[i]))
    ult = {
      de,
      voz,
      m: montarMistura({
        sons, fontes, ranges, edDur, voz, sr: SR_SONS, vinhetas: vin,
        audio: (id) => criado(id)?.som,
        subidas: subidasDasMidias(agora),
        palavras: falasNoEditado(items, ranges).palavras,
      }),
    }
  return ult.m
}
/** A mesma mistura, para a tela: ela se redesenha quando muda alguma coisa que conta. */
export function useMistura(): Mistura | null {
  useCriados(misturaAgora)
  useVoz(misturaAgora)
  useSomVinheta(misturaAgora)
  return useEditor(misturaAgora)
}
/** O volume da trilha em cada instante do vídeo, em dB a partir do da voz (para o desenho). */
export function nivelDaTrilha(m: Mistura): (t: number) => number {
  const t = m.trilha!
  const base = (criado(t.som)?.som.lufs ?? 0) - (ult?.voz ?? -16)
  return (x) => 20 * Math.log10(t.ganho(x) + 1e-9) + base
}

export interface SonsExportar {
  /** A voz é a dublada, que vem com os sons: a gravada não toca. */
  dublado?: boolean
  mix: Mistura
  /** Limite de pico da soma (dB). */
  teto: number
}
/**
 * A trilha e os efeitos para a exportação (null = não há), com o volume da voz em dia. dub = o vídeo sai dublado neste idioma; clipe = só a
 * gravação, sem a abertura e o encerramento.
 */
export async function sonsParaExportar({ dub, clipe }: { dub?: Dublagem; clipe?: boolean } = {}): Promise<SonsExportar | null> {
  const { sons } = useEditor.getState()
  const vinhetas = clipe ? [] : useEditor.getState().vinhetas
  if (!dub && !sons.length && !vinhetas.some((v) => v.som)) return null
  await Promise.all([calcularVoz(), sonsDasVinhetas(vinhetas)])
  const trechos = clipe ? trechosDaGravacao : trechosDoVideo
  const mix = misturar(trechos)
  if (dub) {
    const falas = await dubParaExportar(dub, volumeDaVoz())
    return { dublado: true, mix: { ...(mix ?? { dur: trechos().edDur, trilha: null }), efeitos: [...(mix?.efeitos ?? []), ...falas] }, teto: tetoDosSons() }
  }
  return mix && (mix.trilha || mix.efeitos.length) ? { mix, teto: tetoDosSons() } : null
}
