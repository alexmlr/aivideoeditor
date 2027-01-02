// Estado do editor. Os arquivos (File) e o áudio ficam só na memória do navegador.
import { ajustesPadrao, type AjustesAudio } from '../core/audio/ajustes'
import type { SomExtra } from '../core/audio/sons'
import type { PontoComparacao } from '../core/validacao'
import { create } from 'zustand'
import type { Decupagem } from '../core/montar'
import type { Motion, Pedido } from '../core/motion'
import type { ItemRoteiro, Trecho } from '../core/tipos'
import type { Vinheta } from '../core/vinheta'
import type { Idioma, Motor, Transcricao } from './transcricao'
import { MOTORES } from './transcricao'

/** Enquadramento: z = zoom sobre o "preencher o quadro" (1 = preenche sem faixas); ox/oy = deslocamento do centro
 *  em frações do quadro final; r = giro em graus (horário), em volta do centro do vídeo. A prévia usa o mesmo cálculo (CSS) e o XML vira Escala/Posição/Rotação do Movimento. */
export interface Enquadramento {
  z: number
  ox: number
  oy: number
  r?: number
}

export interface FonteVideo {
  id: number
  file: File
  name: string
  size: number
  /** Início desta parte na linha de tempo T. */
  off: number
  url?: string
  /** O navegador toca o arquivo (senão a prévia usa a cópia leve). */
  ok?: boolean
  dur?: number
  w?: number
  h?: number
  fps?: number
  thumb?: string
  audio?: ArrayBuffer
  tr?: Transcricao | null
  assin?: string
  enq: Enquadramento
  /** Tempo do quadro de base do editor de enquadramento. */
  enqT?: number
  proxy?: boolean
  proxying?: boolean
  /** Andamento (0–1) da cópia leve. */
  pxpct?: number
  pxmsg?: string
  /** A cópia leve pronta (fica guardada com o projeto: refazer demora). */
  leve?: File
  /** O acesso ao arquivo que o navegador deixa guardar (escolherVideo.ts): com ele, o projeto salvo reabre sem pedir o vídeo de novo. */
  cabo?: FileSystemFileHandle
}

export type EstadoEtapa = '' | 'run' | 'ok' | 'err'

export interface Processo {
  estados: EstadoEtapa[]
  pct: number[]
  msgs: string[]
}

export const ETAPAS_PROC = [
  { t: 'Lendo o vídeo', d: 'duração, resolução e um frame' },
  { t: 'Extraindo o áudio no navegador', d: 'mono, 16 kHz' },
  { t: 'Transcrevendo', d: 'cada palavra, com o tempo dela' },
  { t: 'Decupando com Zivo IA', d: 'sugere cortes e blocos' },
]

const PREF_BLOCOS = 'ed-blocos'
const PREF_MOTOR = 'ed-motor'
function lerPref(k: string): string | null {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
function gravarPref(k: string, v: string) {
  try {
    localStorage.setItem(k, v)
  } catch {
    /* sem localStorage */
  }
}

export interface EstadoEditor {
  fontes: FonteVideo[]
  fonteSel: number | null
  idioma: Idioma
  falantes: number
  roteiro: string
  roteiroInfo: string
  blocosAuto: boolean
  motor: Motor
  /** Mensagem embaixo do motor (ex.: trocou o motor depois de transcrever). */
  motorInfo: string
  proc: Processo | null
  /** Clicou em Enviar (áudio, transcrição e IA começaram). */
  enviado: boolean
  /** Processamento concluído: pode ir para os cortes. */
  pronto: boolean
  /** Falha que permite seguir com a transcrição de exemplo (sem chave da ElevenLabs). */
  podeExemplo: boolean
  /** Falha na IA: permite seguir só com a transcrição. */
  podeSemIA: boolean
  /** Falha que permite seguir com a decupagem de exemplo (sem chave da Anthropic). */
  podeDecExemplo: boolean
  segs: Trecho[] | null
  /** Resposta da IA do último envio (null = sem IA). */
  decupagem: Decupagem | null
  items: ItemRoteiro[]
  /** A pessoa já ajustou o enquadramento (ou conferiu e concluiu na janela dele): no Upload, quem pulsa passa a ser o botão do próximo passo. */
  enqOk: boolean
  /** Clicou em "Ir para Tratamento da Voz" na Decupagem: libera as etapas seguintes. */
  cortesOk: boolean
  /** Passou pelo Tratamento da Voz (etapa opcional: não trava as seguintes). */
  audioOk: boolean
  /** Ajustes do Tratamento da Voz. */
  audio: AjustesAudio
  /** A trilha (no máximo uma) e os efeitos sonoros do vídeo. */
  sons: SomExtra[]
  /** Clicou em "Ir para Finalização" na Edição: libera a Finalização. */
  insertsOk: boolean
  /** O mesmo, de quando o Motion era uma etapa à parte. */
  motionOk: boolean
  /** Motions do vídeo (etapa Motion). */
  motions: Motion[]
  /** A abertura e o encerramento do vídeo (aba Abertura), no máximo um de cada. */
  vinhetas: Vinheta[]
  /** Falas marcadas para virar motion, na ordem em que foram marcadas. */
  moPeds: Pedido[]
  /** A decupagem do último envio foi a de exemplo: "Comparar com a IA" também usa a comparação de exemplo. */
  decExemplo: boolean
  titulo: string
  /** Comparação com o roteiro (null = nada comparado). */
  comparacao: PontoComparacao[] | null
  roteiroUsado: string
  /** Incrementa a cada envio: processamentos antigos param ao ver que o número mudou. */
  token: number
  /** Id deste vídeo no editor (muda a cada vídeo novo): agrupa o consumo de IA em public.consumo_ia. */
  projeto: string
  /** Custo estimado da IA neste vídeo, em dólar (soma do que as funções devolvem). */
  custoIA: number

  set: (p: Partial<EstadoEditor>) => void
  atualizarFonte: (id: number, p: Partial<FonteVideo>) => void
  /** Troca o roteiro (dá um uid a cada item novo). */
  setItems: (items: ItemRoteiro[]) => void
  setBlocosAuto: (v: boolean) => void
  setMotor: (m: Motor) => void
  limpar: () => void
}

const inicial = () => ({
  fontes: [] as FonteVideo[],
  fonteSel: null,
  proc: null,
  enviado: false,
  pronto: false,
  podeExemplo: false,
  podeSemIA: false,
  podeDecExemplo: false,
  segs: null,
  decupagem: null,
  items: [] as ItemRoteiro[],
  enqOk: false,
  cortesOk: false,
  audioOk: false,
  audio: ajustesPadrao(),
  sons: [] as SomExtra[],
  insertsOk: false,
  motionOk: false,
  motions: [] as Motion[],
  vinhetas: [] as Vinheta[],
  moPeds: [] as Pedido[],
  decExemplo: false,
  titulo: '',
  comparacao: null,
  roteiroUsado: '',
  projeto: crypto.randomUUID(),
  custoIA: 0,
  motorInfo: 'ElevenLabs. Se a transcrição vier com erros, troque o motor e transcreva de novo.',
})

/** Chamadas logo antes de o editor soltar o vídeo aberto (outro vídeo, projeto novo): a última chance de guardar o que falta. */
export const antesDeLimpar = new Set<() => void>()

export const useEditor = create<EstadoEditor>((set, get) => ({
  ...inicial(),
  idioma: 'PT-BR',
  falantes: 1,
  roteiro: '',
  roteiroInfo: '',
  // desligada por padrão: só liga se a pessoa ligou antes (a escolha fica salva no navegador)
  blocosAuto: lerPref(PREF_BLOCOS) === '1',
  motor: (MOTORES as Record<string, string>)[lerPref(PREF_MOTOR) ?? ''] ? (lerPref(PREF_MOTOR) as Motor) : 'scribe_v2',
  token: 0,

  set: (p) => set(p),
  setItems: (items) => set({ items: comIds(items) }),
  atualizarFonte: (id, p) => set({ fontes: get().fontes.map((f) => (f.id === id ? { ...f, ...p } : f)) }),
  setBlocosAuto: (v) => {
    gravarPref(PREF_BLOCOS, v ? '1' : '0')
    set({ blocosAuto: v })
  },
  setMotor: (m) => {
    if (m === get().motor) return
    gravarPref(PREF_MOTOR, m)
    // trocar o motor depois de transcrever: a transcrição atual é descartada e o Enviar volta
    if (get().fontes.some((f) => f.tr)) {
      set({
        motor: m,
        fontes: get().fontes.map((f) => ({ ...f, tr: null })),
        enviado: false,
        pronto: false,
        motorInfo: `A transcrição atual foi feita com o outro motor. Clique em "Transcrever de novo" para usar o ${MOTORES[m]}.`,
      })
    } else set({ motor: m, motorInfo: 'ElevenLabs. Se a transcrição vier com erros, troque o motor e transcreva de novo.' })
  },
  limpar: () => {
    for (const fazer of antesDeLimpar) fazer()
    for (const f of get().fontes) if (f.url) URL.revokeObjectURL(f.url)
    set({ ...inicial(), token: get().token + 1 })
  },
}))

/** O 1º vídeo define o formato do quadro final: vertical (9:16) se a altura passa da largura. */
export function ehVertical(fontes: FonteVideo[]): boolean {
  const v = fontes[0]
  return !!(v && v.w && v.h && v.h > v.w * 1.05)
}

let proxUid = 1
/** Dá um uid a cada item sem uid (ou com uid repetido: a 2ª metade de uma fala quebrada). Mantém os objetos que já têm. */
export function comIds(items: ItemRoteiro[]): ItemRoteiro[] {
  const uids = items.flatMap((it) => (it.uid == null ? [] : [it.uid]))
  if (uids.length === items.length && new Set(uids).size === uids.length) return items
  // (num projeto reaberto, os itens já vêm com uid: os novos começam depois deles)
  for (const u of uids) if (u >= proxUid) proxUid = u + 1
  const vistos = new Set<number>()
  return items.map((it) => {
    if (it.uid != null && !vistos.has(it.uid)) {
      vistos.add(it.uid)
      return it
    }
    return { ...it, uid: proxUid++ }
  })
}
