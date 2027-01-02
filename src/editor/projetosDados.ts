// O que é um projeto salvo e como a edição vira dados que o navegador guarda (e volta a ser a edição). Só contas: quem grava é o
// projetosBanco.ts, e quem decide a hora é o projetos.ts.
//   O que é pesado (arquivos, áudio, transcrição) sai do meio da edição e vira uma referência: { $p: chave }. O que é de Minhas mídias
//   nem é copiado: { $m: id }. E o endereço (blob:) de um arquivo só vale na aba que o criou: guarda-se de qual campo ele veio, { $u }.
import type { AjustesAudio } from '../core/audio/ajustes'
import type { SomExtra } from '../core/audio/sons'
import { CAMADAS_MAX, campoCamada } from '../core/inserts'
import type { Decupagem } from '../core/montar'
import type { Motion, Pedido } from '../core/motion'
import type { Fala, ItemRoteiro } from '../core/tipos'
import type { PontoComparacao } from '../core/validacao'
import type { Vinheta } from '../core/vinheta'
import type { Insert } from './buscaInserts'
import { enqIgual, enqPadrao } from './enquadramento'
import type { Etapa } from './etapas'
import type { CfgLeg } from './legendas'
import type { Enquadramento } from './store'
import type { Idioma, Motor } from './transcricao'

/** Algo pesado, guardado à parte com esta chave. */
export interface Peso {
  $p: string
}
/** Uma mídia de Minhas mídias (que já fica guardada neste navegador). */
export interface DaPool {
  $m: string
}

/** Uma parte do vídeo gravado. O arquivo não vem para cá: fica o bastante para achá-lo de novo. */
export interface ParteSalva {
  name: string
  size: number
  /** O acesso ao arquivo que o navegador deixa guardar: com ele, reabrir é um clique. */
  cabo?: FileSystemFileHandle
  off: number
  dur?: number
  w?: number
  h?: number
  fps?: number
  thumb?: string
  assin?: string
  enq: Enquadramento
  enqT?: number
  /** O som extraído, a transcrição e a cópia leve da prévia (dos vídeos que o navegador não toca). */
  audio?: Peso
  tr?: Peso
  leve?: Peso
}

/** O que a pessoa fez, como está no estado do editor. */
export interface Edicao {
  idioma: Idioma
  falantes: number
  motor: Motor
  roteiro: string
  roteiroInfo: string
  roteiroUsado: string
  titulo: string
  comparacao: PontoComparacao[] | null
  decExemplo: boolean
  pronto: boolean
  /** (os projetos de antes dela não a têm: jaEnquadrou) */
  enqOk?: boolean
  cortesOk: boolean
  audioOk: boolean
  insertsOk: boolean
  motionOk: boolean
  custoIA: number
  decupagem: Decupagem | null
  items: ItemRoteiro[]
  motions: Motion[]
  moPeds: Pedido[]
  vinhetas: Vinheta[]
  audio: AjustesAudio
  sons: SomExtra[]
}
export const CAMPOS_ED = [
  'idioma', 'falantes', 'motor', 'roteiro', 'roteiroInfo', 'roteiroUsado', 'titulo', 'comparacao', 'decExemplo', 'pronto', 'enqOk', 'cortesOk', 'audioOk', 'insertsOk', 'motionOk', 'custoIA', 'decupagem',
  'items', 'motions', 'moPeds', 'vinhetas', 'audio', 'sons',
] as const satisfies readonly (keyof Edicao)[]

export interface DadosProjeto {
  versao: 1
  partes: ParteSalva[]
  /** A parte aberta no Upload (posição). */
  sel: number
  /** A edição, sem o que é pesado. */
  ed: unknown
  segs?: Peso
  /** O andamento, como apareceu na barra. */
  msgs: string[]
  /** O jeito das legendas e o template dos motions: fazem parte de como este vídeo está. */
  leg: CfgLeg
  kit: string
  /** O que outros módulos guardam deste vídeo (a voz da IA, as palavras corrigidas, os sons criados…), pela chave de cada um. */
  extras: Record<string, unknown>
  /** Onde a pessoa estava: a etapa (rota) e a agulha (T). */
  etapa: string
  agulha: number
}

/** O que a lista de projetos mostra. */
export interface ResumoProjeto {
  id: string
  /** A conta que criou o projeto: cada uma só vê os seus. */
  dono?: string
  nome: string
  /** O nome é o que a pessoa escolheu (senão, acompanha o título do vídeo). */
  nomeado?: boolean
  criado: number
  mudou: number
  etapa: string
  /** As etapas que já estão prontas. */
  feitas: Etapa[]
  partes: { name: string; size: number }[]
  /** Quanto dura o vídeo gravado e quanto dura o editado (s). */
  dur: number
  final?: number
  vertical: boolean
  /** Um quadro do vídeo, pequeno, com o enquadramento dele. */
  capa?: { img: string; w?: number; h?: number; enq: Enquadramento }
  /** Quanto ocupa neste navegador (bytes). */
  tamanho: number
}

// ---------- tirar e pôr o que é pesado ----------
const pesado = (x: object): boolean => x instanceof Blob || x instanceof ArrayBuffer || ArrayBuffer.isView(x)
/** De quais campos do mesmo objeto pode ter saído cada endereço. */
const DE_ONDE: Record<string, string[]> = { url: ['file', 'arquivo', 'blob'], thumb: ['file', 'arquivo'], origThumb: ['orig', 'file'] }

/** A mesma coisa sem nada pesado dentro. O que não muda continua sendo o mesmo objeto (salvar de novo não copia a edição inteira). */
export function tirarPeso(x: unknown, guardar: (o: object) => Peso | DaPool): unknown {
  if (typeof x === 'function') return undefined
  if (x === null || typeof x !== 'object') return x
  if (pesado(x)) return guardar(x)
  if (Array.isArray(x)) {
    let mudou = false
    const y = x.map((v) => {
      const n = tirarPeso(v, guardar)
      if (n !== v) mudou = true
      return n
    })
    return mudou ? y : x
  }
  const o = x as Record<string, unknown>
  let y: Record<string, unknown> | null = null
  for (const [k, v] of Object.entries(o)) {
    let n: unknown
    if (typeof v === 'string' && v.startsWith('blob:')) {
      const de = DE_ONDE[k]?.find((c) => o[c] instanceof Blob)
      n = de ? { $u: de } : undefined
    } else n = tirarPeso(v, guardar)
    if (n === v) continue
    y ??= { ...o }
    if (n === undefined) delete y[k]
    else y[k] = n
  }
  return y ?? x
}

/** O caminho de volta. `achar` devolve o que estava guardado (undefined = não existe mais: o campo some). */
export function porPeso(x: unknown, achar: (r: Peso | DaPool) => object | undefined, endereco: (b: Blob) => string): unknown {
  if (x === null || typeof x !== 'object' || pesado(x)) return x
  if (Array.isArray(x)) return x.map((v) => porPeso(v, achar, endereco))
  const o = x as Record<string, unknown>
  if (typeof o.$p === 'string' || typeof o.$m === 'string') return achar(o as unknown as Peso | DaPool)
  const y: Record<string, unknown> = {}
  const enderecos: [string, string][] = []
  for (const [k, v] of Object.entries(o)) {
    const u = (v as { $u?: string } | null)?.$u
    if (typeof u === 'string') {
      enderecos.push([k, u])
      y[k] = undefined // (o lugar dele continua o mesmo)
      continue
    }
    const n = porPeso(v, achar, endereco)
    if (n !== undefined || v === undefined) y[k] = n
  }
  for (const [k, de] of enderecos) {
    if (y[de] instanceof Blob) y[k] = endereco(y[de])
    else delete y[k]
  }
  return y
}
/** As chaves de tudo o que é pesado numa edição guardada. */
export function chavesDe(x: unknown, out = new Set<string>()): Set<string> {
  if (x === null || typeof x !== 'object') return out
  const { $p } = x as Partial<Peso>
  if (typeof $p === 'string') out.add($p)
  else for (const v of Object.values(x)) chavesDe(v, out)
  return out
}

// ---------- o som, menor ----------
/** Amostras de −1 a 1 guardadas em 16 bits (metade do tamanho; a diferença não se ouve). `g` = a altura do pico. */
export interface SomGuardado {
  $som: 1
  g: number
  x: Int16Array
}
export function guardarSom(x: Float32Array): SomGuardado {
  let g = 0
  for (let i = 0; i < x.length; i++) g = Math.max(g, Math.abs(x[i]))
  const y = new Int16Array(x.length)
  if (g > 0) for (let i = 0; i < x.length; i++) y[i] = Math.round((x[i] / g) * 32767)
  return { $som: 1, g, x: y }
}
export function abrirSom({ g, x }: SomGuardado): Float32Array {
  const y = new Float32Array(x.length)
  for (let i = 0; i < x.length; i++) y[i] = (x[i] / 32767) * g
  return y
}
export const paraBanco = (o: object): object => (o instanceof Float32Array ? guardarSom(o) : o)
export const doBanco = (o: unknown): object | undefined => (o && typeof o === 'object' ? ((o as SomGuardado).$som ? abrirSom(o as SomGuardado) : o) : undefined)
/** Quanto uma coisa pesada ocupa (bytes). */
export function tamanhoDe(o: object): number {
  if (o instanceof Blob) return o.size
  if (o instanceof Float32Array) return o.length * 2
  if (o instanceof ArrayBuffer || ArrayBuffer.isView(o)) return o.byteLength
  return JSON.stringify(o).length
}

// ---------- ao reabrir ----------
/** O enquadramento já foi ajustado? Nos projetos de antes desta marca: sim, se a pessoa mexeu no quadro de alguma parte ou já passou da Decupagem. */
export const jaEnquadrou = (ed: Pick<Edicao, 'enqOk' | 'cortesOk'>, partes: Pick<ParteSalva, 'enq'>[]): boolean =>
  ed.enqOk ?? (!!ed.cortesOk || partes.some((p) => !enqIgual(p.enq, enqPadrao())))
/**
 * As mídias que não existem mais (apagadas de Minhas mídias ou de um banco de vídeos, que o editor já não usa) saem da edição, como quando são
 * apagadas com o projeto aberto. `perdidas` = o nome de cada uma.
 */
export function arrumarItens(items: ItemRoteiro[], novoBid: () => number): { items: ItemRoteiro[]; perdidas: string[] } {
  const perdidas: string[] = []
  const out = items.map((it): ItemRoteiro => {
    if (it.type !== 'row') return it
    let n: Fala | null = null
    for (let c = 0; c < CAMADAS_MAX; c++) {
      const campo = campoCamada(c)
      const v = it[campo] as Insert | undefined
      if (!v || v.kind === 'ap') continue
      n ??= { ...it }
      if (!(v.file instanceof Blob)) {
        perdidas.push(v.name || 'mídia')
        if (c) delete n[campo]
        else n[campo] = { kind: 'ap' }
        continue
      }
      const w: Insert = { ...v, bid: novoBid() }
      // (a mídia editada continua; sem o original, só não dá para voltar a ele)
      if (v.edicao && !(v.orig instanceof Blob)) for (const k of ['orig', 'origNome', 'origThumb', 'edicao'] as const) delete w[k]
      n[campo] = w
    }
    return n ?? it
  })
  return { items: out, perdidas }
}
export function arrumarVinhetas(vs: Vinheta[]): { vinhetas: Vinheta[]; perdidas: string[] } {
  const perdidas: string[] = []
  const vinhetas = vs.flatMap((v) => {
    if (v.midia && !(v.midia.arquivo instanceof Blob)) {
      perdidas.push(v.midia.nome)
      return []
    }
    const modelo = { ...v.modelo }
    for (const k of ['logo', 'foto'] as const)
      if (modelo[k] && !(modelo[k].arquivo instanceof Blob)) {
        perdidas.push(modelo[k].nome)
        delete modelo[k]
      }
    return [{ ...v, modelo }]
  })
  return { vinhetas, perdidas }
}

/** Qual destes arquivos é a parte p: o de mesmo nome e tamanho ou, renomeado, o de mesmo conteúdo. */
export async function acharArquivo(p: Pick<ParteSalva, 'name' | 'size' | 'assin'>, arqs: File[], assinar: (f: File) => Promise<string>): Promise<File | null> {
  const mesmos = arqs.filter((f) => f.size === p.size)
  const certo = mesmos.find((f) => f.name === p.name)
  if (certo) return certo
  if (p.assin) for (const f of mesmos) if ((await assinar(f).catch(() => '')) === p.assin) return f
  return null
}

/** O projeto mexido por último entre os que foram feitos com estes mesmos arquivos (a lista vem do mais novo ao mais antigo). */
export const projetoDoVideo = (fontes: { name: string; size: number }[], lista: ResumoProjeto[]): ResumoProjeto | undefined =>
  fontes.length ? lista.find((r) => r.partes.length === fontes.length && r.partes.every((p) => fontes.some((f) => f.size === p.size && f.name === p.name))) : undefined

// ---------- o que a lista mostra ----------
/** "aula_01 final.MP4" → "aula 01 final" */
export const nomeDoArquivo = (n: string) =>
  n
    .replace(/\.[a-z0-9]{2,5}$/i, '')
    .replace(/[_\s]+/g, ' ')
    .trim() || n

/** "agora mesmo", "há 5 min", "há 3 h", "ontem", "há 4 dias", "12 de nov." */
export function haQuanto(t: number, agora = Date.now()): string {
  const min = Math.floor((agora - t) / 60000)
  if (min < 1) return 'agora mesmo'
  if (min < 60) return 'há ' + min + ' min'
  const meia = (x: number) => new Date(x).setHours(0, 0, 0, 0)
  const dias = Math.round((meia(agora) - meia(t)) / 864e5)
  if (dias < 1 || min < 360) return 'há ' + Math.floor(min / 60) + ' h'
  if (dias === 1) return 'ontem'
  if (dias < 7) return 'há ' + dias + ' dias'
  return new Date(t).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', ...(new Date(t).getFullYear() !== new Date(agora).getFullYear() && { year: 'numeric' }) })
}
