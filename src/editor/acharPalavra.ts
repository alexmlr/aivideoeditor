// "Corrigir palavra" (Tratamento de áudio): acha no roteiro o que o usuário digita, como um Ctrl+F. Todas as vezes ficam
// marcadas no texto, e a agulha e o roteiro vão de uma para a outra. A procura roda no navegador, sem custo.
import { create } from 'zustand'
import type { ItemRoteiro } from '../core/tipos'
import { previaAtual } from './previa'
import { useEditor } from './store'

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
/** O que fica no vídeo, pronto para comparar (guardado enquanto o roteiro for o mesmo). */
let indice: { items: ItemRoteiro[]; falas: { i: number; ps: Pedaco[] }[] } | null = null
function indexar(items: ItemRoteiro[]) {
  if (indice?.items === items) return indice.falas
  const falas: { i: number; ps: Pedaco[] }[] = []
  items.forEach((it, i) => {
    if (it.type !== 'row' || it.cut || !it.words) return
    const ps = it.words.flatMap((w, k) => (w.cut ? [] : pedacos(w.t).map((p) => ({ p, w: k, t: w.s }))))
    if (ps.length) falas.push({ i, ps })
  })
  indice = { items, falas }
  return falas
}

/**
 * Todas as vezes em que o texto aparece no que fica no vídeo. Vale o primeiro jeito que achar alguma coisa: a palavra
 * inteira; as que começam assim (ainda digitando); emendadas ("1500" acha "1.500"); e, por fim, no meio de outra palavra.
 */
export function acharNoRoteiro(items: ItemRoteiro[], texto: string): Achado[] {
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
  for (const jeito of [inteira, ...(n > 1 ? [comeco] : []), ...(n > 3 ? [emendada] : []), ...(n > 2 ? [dentro] : [])]) {
    const achados: Achado[] = []
    for (const { i, ps } of indexar(items)) {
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

interface Estado {
  /** A ferramenta está na tela: fora dela, nada fica marcado no roteiro. */
  aberto: boolean
  errada: string
  certa: string
  achados: Achado[]
  /** As marcas de cada fala ("de-ate,de-ate"). */
  porFala: Map<number, string>
  /** A vez escolhida (-1 = nenhuma). */
  n: number
  /** Cresce a cada ida até uma vez: é quando o roteiro rola até ela. */
  ida: number
}
const vazio = (): Estado => ({ aberto: false, errada: '', certa: '', achados: [], porFala: new Map(), n: -1, ida: 0 })
export const useAchar = create<Estado>(vazio)
export const achadoAtual = (s: Estado = useAchar.getState()): Achado | undefined => (s.aberto ? s.achados[s.n] : undefined)

/** As marcas da fala i como texto, com a vez escolhida no fim: só é redesenhada a fala em que ele muda. */
export function marcasDaFala(s: Estado, i: number): string {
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

/** De onde a procura parte: a primeira vez mostrada é a mais perto daqui (a palavra que ele acabou de ouvir). */
let partida = 0
export const partirDaAgulha = () => void (partida = previaAtual.p?.currentTime ?? 0)

function achar(errada: string) {
  const achados = acharNoRoteiro(useEditor.getState().items, errada)
  const porFala = new Map<number, string>()
  for (const { i, de, ate } of achados) porFala.set(i, (porFala.has(i) ? porFala.get(i) + ',' : '') + de + '-' + ate)
  return { errada, achados, porFala, n: maisPerto(achados, partida) }
}

/** A agulha já foi até a vez escolhida (senão, o próximo passo é ir até ela, e não pular para a seguinte). */
let foi = false
let espera: ReturnType<typeof setTimeout> | undefined
/** Leva a agulha (parada) e o roteiro até a vez escolhida. */
function ir() {
  clearTimeout(espera)
  const x = achadoAtual()
  if (!x) return
  foi = true
  partida = x.t
  useAchar.setState((s) => ({ ida: s.ida + 1 }))
  // (um instante depois do começo: se a fala de cima termina bem ali, é a fala desta palavra que acende, e não ela)
  previaAtual.p?.irPara(x.t + 0.01, true)
}

/** A cada letra, as marcas mudam na hora; a agulha e a rolagem esperam a digitação parar um instante. */
export function procurar(errada: string) {
  clearTimeout(espera)
  foi = false
  if (!useAchar.getState().errada) partirDaAgulha()
  useAchar.setState({ aberto: true, ...achar(errada) })
  if (achadoAtual()) espera = setTimeout(ir, 260)
}

/** A próxima vez (1) ou a anterior (-1); depois da última, volta à primeira. */
export function passar(d: 1 | -1) {
  const { achados, n } = useAchar.getState()
  if (!achados.length) return
  if (foi) useAchar.setState({ n: (n + d + achados.length) % achados.length })
  ir()
}

/** A primeira vez depois do instante t (da última, volta à primeira). */
export function passarDe(t: number) {
  const { achados } = useAchar.getState()
  if (!achados.length) return
  useAchar.setState({ n: Math.max(0, achados.findIndex((x) => x.t > t)) })
  ir()
}

/** A ferramenta entrou na tela (o que estava digitado continua valendo) ou saiu dela. */
export function abrirProcura() {
  foi = false
  partirDaAgulha()
  useAchar.setState((s) => ({ aberto: true, ...achar(s.errada) }))
}
export function fecharProcura() {
  clearTimeout(espera)
  useAchar.setState({ aberto: false })
}

// o roteiro mudou (desfazer, volume de uma fala): procura de novo, na mesma vez; outro vídeo: começa do zero
const semEd = useEditor.subscribe((s, a) => {
  if (s.token !== a.token) useAchar.setState((x) => ({ ...vazio(), aberto: x.aberto }))
  else if (s.items !== a.items && useAchar.getState().aberto && useAchar.getState().errada)
    useAchar.setState((x) => {
      const y = achar(x.errada)
      // (a vez escolhida saiu daqui, por exemplo por ter sido corrigida: o próximo passo é ir até a mais perto dela)
      if (y.achados[y.n]?.t !== x.achados[x.n]?.t) foi = false
      return y
    })
})
import.meta.hot?.dispose(semEd)
