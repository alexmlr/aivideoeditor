// Uma procura no roteiro, como um Ctrl+F: todas as vezes em que o texto aparece ficam marcadas, e a agulha e o roteiro vão de uma para a outra.
// Duas telas usam a mesma conta: a lupa do alto do roteiro (buscaRoteiro.ts), em todas as etapas, e o "Corrigir palavra" do Tratamento da Voz
// (acharPalavra.ts). A procura roda no navegador, sem custo.
import { ordemDoRoteiro } from '../core/montagem'
import type { Fala, ItemRoteiro } from '../core/tipos'
import { FPS_PADRAO } from '../core/trechos'
import { trechosAgora } from './agora'
import { previaAtual } from './previa'

export interface Achado {
  /** A fala (índice no roteiro) e as palavras dela, da primeira à última. */
  i: number
  de: number
  ate: number
  /** Onde começa (tempo T). */
  t: number
}

/** Os pedaços de um texto, sem acento, maiúscula nem pontuação: "Segunda-feira," = segunda, feira. */
const pedacos = (t: string): string[] => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []

interface Pedaco {
  p: string
  /** A palavra de onde ele veio e onde ela começa. */
  w: number
  t: number
}
/**
 * Onde procurar, que é o que a lista mostra em cada etapa: fica = só o que fica no vídeo; montado = o mesmo, na ordem do vídeo; texto = as
 * falas mantidas, também com as palavras cortadas delas; cortadas = só as falas cortadas; tudo = o roteiro inteiro.
 */
export type Vista = 'fica' | 'montado' | 'texto' | 'cortadas' | 'tudo'
/** As falas de cada vista, prontas para comparar (guardadas enquanto o roteiro for o mesmo). */
let indice: { items: ItemRoteiro[]; vistas: Map<Vista, { i: number; ps: Pedaco[] }[]> } | null = null
function indexar(items: ItemRoteiro[], vista: Vista) {
  if (indice?.items !== items) indice = { items, vistas: new Map() }
  const pronta = indice.vistas.get(vista)
  if (pronta) return pronta
  const soFica = vista === 'fica' || vista === 'montado'
  const falas: { i: number; ps: Pedaco[] }[] = []
  const por = (it: ItemRoteiro, i: number) => {
    if (it.type !== 'row' || !it.words || (vista !== 'tudo' && !!it.cut !== (vista === 'cortadas'))) return
    const ps = it.words.flatMap((w, k) => (soFica && w.cut ? [] : pedacos(w.t).map((p) => ({ p, w: k, t: w.s }))))
    if (ps.length) falas.push({ i, ps })
  }
  if (vista === 'montado') ordemDoRoteiro(items).forEach(({ i }) => por(items[i], i))
  else items.forEach(por)
  indice.vistas.set(vista, falas)
  return falas
}

/**
 * Todas as vezes em que o texto aparece. Vale o primeiro jeito que achar alguma coisa: a palavra inteira; as que começam assim (ainda
 * digitando); emendadas ("1500" acha "1.500"); e, por fim, no meio de outra palavra. Com comeco, as que começam assim já entram de
 * primeira: "preço" acha também "preços".
 */
export function acharNoRoteiro(items: ItemRoteiro[], texto: string, vista: Vista = 'fica', comecam = false): Achado[] {
  const q = pedacos(texto)
  if (!q.length) return []
  const junto = q.join('')
  const fim = q.length - 1
  /** Quantos pedaços, a partir de k, são o texto procurado (0 = não é aqui). */
  type Jeito = (ps: Pedaco[], k: number) => number
  const inteira: Jeito = (ps, k) => (q.every((x, j) => ps[k + j]?.p === x) ? q.length : 0)
  const comeco: Jeito = (ps, k) => (q.every((x, j) => (j < fim ? ps[k + j]?.p === x : ps[k + j]?.p.startsWith(x))) ? q.length : 0)
  const emendada: Jeito = (ps, k) => {
    let s = ''
    let j = k
    while (j < ps.length && s.length < junto.length) s += ps[j++].p
    return s.startsWith(junto) ? j - k : 0
  }
  const dentro: Jeito = (ps, k) => (!fim && ps[k].p.includes(junto) ? 1 : 0)
  const n = junto.length
  for (const jeito of [...(comecam && n > 1 ? [] : [inteira]), ...(n > 1 ? [comeco] : []), ...(n > 3 ? [emendada] : []), ...(n > 2 ? [dentro] : [])]) {
    const achados: Achado[] = []
    for (const { i, ps } of indexar(items, vista)) {
      let ult = -1
      for (let k = 0; k < ps.length; ) {
        const m = jeito(ps, k)
        // (uma palavra só conta uma vez, mesmo que o texto se repita dentro dela)
        if (m && ps[k].w > ult) {
          ult = ps[k + m - 1].w
          achados.push({ i, de: ps[k].w, ate: ult, t: ps[k].t })
        }
        k += m || 1
      }
    }
    if (achados.length) return achados
  }
  return []
}

/** A vez mais perto do instante t. */
export const maisPerto = (a: Achado[], t: number): number => a.reduce((m, x, k) => (Math.abs(x.t - t) < Math.abs(a[m].t - t) ? k : m), a.length ? 0 : -1)

export interface Procura {
  /** Está na tela: fora dela, nada fica marcado no roteiro. */
  aberto: boolean
  texto: string
  achados: Achado[]
  /** As marcas de cada fala ("de-ate,de-ate"). */
  porFala: Map<number, string>
  /** A vez escolhida (-1 = nenhuma). */
  n: number
  /** Cresce a cada ida até uma vez: é quando o roteiro rola até ela. */
  ida: number
}
export const semProcura = (): Procura => ({ aberto: false, texto: '', achados: [], porFala: new Map(), n: -1, ida: 0 })
export const achadoDe = (s: Procura): Achado | undefined => (s.aberto ? s.achados[s.n] : undefined)

/** As marcas da fala i como texto, com a vez escolhida no fim: só é redesenhada a fala em que ele muda. */
export function marcasDaFala(s: Procura, i: number): string {
  const m = s.aberto ? s.porFala.get(i) : undefined
  if (!m) return ''
  const x = s.achados[s.n]
  return x?.i === i ? m + '|' + x.de : m
}
export function lerMarcas(m: string): { de: number; ate: number; on: boolean }[] {
  const [lista, on] = m.split('|')
  return lista.split(',').map((x) => {
    const [de, ate] = x.split('-').map(Number)
    return { de, ate, on: String(de) === on }
  })
}

/** A agulha (parada) na palavra achada. Um quadro depois do começo: o quadro que aparece já é dela, e não da palavra (ou da fala) de antes. */
export const agulhaNaPalavra = (x: Achado) => previaAtual.p?.irPara(x.t + 1 / (trechosAgora().fps || FPS_PADRAO) + 0.002, true)
/** A palavra achada está no vídeo (nem ela nem a fala foram cortadas). */
export function ficaNoVideo(items: ItemRoteiro[], x: Achado): boolean {
  const it = items[x.i] as Fala | undefined
  return !!it && !it.cut && !it.words?.[x.de]?.cut
}

interface Pecas {
  ler: () => Procura
  mudar: (x: Partial<Procura>) => void
  acha: (texto: string) => Achado[]
  /** Leva a agulha até a vez escolhida. */
  levar: (x: Achado) => void
}
/** Os passos de uma procura: digitar, ir de uma vez para a outra, abrir e fechar. */
export function criarProcura({ ler, mudar, acha, levar }: Pecas) {
  /** De onde a procura parte: a primeira vez mostrada é a mais perto daqui (a palavra que ele acabou de ouvir). */
  let partida = 0
  /** A agulha já foi até a vez escolhida (senão, o próximo passo é ir até ela, e não pular para a seguinte). */
  let foi = false
  let espera: ReturnType<typeof setTimeout> | undefined
  const partirDaAgulha = () => void (partida = previaAtual.p?.currentTime ?? 0)

  function achar(texto: string) {
    const achados = acha(texto)
    const porFala = new Map<number, string>()
    for (const { i, de, ate } of achados) porFala.set(i, (porFala.has(i) ? porFala.get(i) + ',' : '') + de + '-' + ate)
    return { texto, achados, porFala, n: maisPerto(achados, partida) }
  }
  /** Leva a agulha (parada) e o roteiro até a vez escolhida. */
  function ir() {
    clearTimeout(espera)
    const x = achadoDe(ler())
    if (!x) return
    foi = true
    partida = x.t
    mudar({ ida: ler().ida + 1 })
    levar(x)
  }

  return {
    partirDaAgulha,
    /** A cada letra, as marcas mudam na hora; a agulha e a rolagem esperam a digitação parar um instante. */
    procurar(texto: string) {
      clearTimeout(espera)
      foi = false
      if (!ler().texto) partirDaAgulha()
      mudar({ aberto: true, ...achar(texto) })
      if (achadoDe(ler())) espera = setTimeout(ir, 260)
    },
    /** A próxima vez (1) ou a anterior (-1); depois da última, volta à primeira. */
    passar(d: 1 | -1) {
      const { achados, n } = ler()
      if (!achados.length) return
      if (foi) mudar({ n: (n + d + achados.length) % achados.length })
      ir()
    },
    /** A primeira vez depois do instante t (da última, volta à primeira). */
    passarDe(t: number) {
      const { achados } = ler()
      if (!achados.length) return
      mudar({ n: Math.max(0, achados.findIndex((x) => x.t > t)) })
      ir()
    },
    /** Entrou na tela (o que estava digitado continua valendo) ou saiu dela. */
    abrir() {
      foi = false
      partirDaAgulha()
      mudar({ aberto: true, ...achar(ler().texto) })
    },
    fechar() {
      clearTimeout(espera)
      mudar({ aberto: false })
    },
    /** O roteiro mudou (desfazer, volume de uma fala): procura de novo, na mesma vez. */
    refazer() {
      const x = ler()
      if (!x.aberto || !x.texto) return
      const y = achar(x.texto)
      // (a vez escolhida saiu daqui, por exemplo por ter sido corrigida: o próximo passo é ir até a mais perto dela)
      if (y.achados[y.n]?.t !== x.achados[x.n]?.t) foi = false
      mudar(y)
    },
  }
}
