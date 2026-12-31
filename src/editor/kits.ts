// Os templates dos motions no editor (no código, "kits"): o que está em uso, os que a pessoa criou com a IA ("Meus templates") e as
// cores e fontes que ela mudou em cada um. Ficam neste navegador e valem para todos os projetos dela.
import { create } from 'zustand'
import { ajustarKit, filtrarKits, KIT_PADRAO, kitGuardado, KITS, type AjusteKit, type FichaKit, type GrupoKit } from '../core/kits'
import { IDS_FONTES } from './fontesMo'

const CHAVE = 'edv-mokit'
const CHAVE_MEUS = 'edv-mokits'
const CHAVE_AJ = 'edv-mokits-aj'

interface EstKits {
  /** O template dos próximos motions. */
  atual: string
  meus: FichaKit[]
  ajustes: Record<string, AjusteKit>
}
const ler = (k: string): unknown => {
  try {
    return JSON.parse(localStorage.getItem(k) || 'null')
  } catch {
    return null
  }
}
/** false = não coube no navegador (ou é navegação privada): vale até fechar a aba. */
function guardar(k: string, v: unknown): boolean {
  try {
    localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v))
    return true
  } catch {
    return false
  }
}
function inicial(): EstKits {
  const lidos = ler(CHAVE_MEUS)
  const meus = Array.isArray(lidos) ? lidos.map((j) => kitGuardado(j, IDS_FONTES)).filter((k): k is FichaKit => !!k && !KITS.some((q) => q.id === k.id)) : []
  let atual = KIT_PADRAO
  try {
    atual = localStorage.getItem(CHAVE) || KIT_PADRAO
  } catch {
    /* idem */
  }
  const aj = ler(CHAVE_AJ)
  return { meus, ajustes: aj && typeof aj === 'object' ? (aj as Record<string, AjusteKit>) : {}, atual: [...KITS, ...meus].some((k) => k.id === atual) ? atual : KIT_PADRAO }
}
export const useKits = create<EstKits>(inicial)

/** Todos: os criados pela pessoa e os prontos. */
export const todosKits = () => [...useKits.getState().meus, ...KITS]

/** A ficha como ela foi feita, sem os ajustes. */
export const kitOriginal = (id: string | undefined): FichaKit => {
  const { meus } = useKits.getState()
  return meus.find((k) => k.id === id) ?? KITS.find((k) => k.id === id) ?? KITS[0]
}
let prontos = new Map<string, FichaKit>()
useKits.subscribe((s, a) => {
  if (s.meus !== a.meus || s.ajustes !== a.ajustes) prontos = new Map()
})
/** O template com os ajustes da pessoa (sempre o mesmo objeto enquanto nada muda). Sem id, o que está em uso. */
export function resolverKit(id?: string): FichaKit {
  const { atual, ajustes } = useKits.getState()
  const q = id ?? atual
  let k = prontos.get(q)
  if (!k) {
    const o = kitOriginal(q)
    prontos.set(q, (k = ajustarKit(o, ajustes[o.id])))
  }
  return k
}

/** A galeria grande aberta: o que vem marcado, o que fazer com o escolhido, com "Criar com Zivo IA" e com "Criar do zero" (sem isto, eles não aparecem). */
export interface JanelaKits {
  atual: string | null
  escolher: (id: string) => void
  criar?: () => void
  doZero?: () => void
}
/** O que a galeria mostra: todos, só os da pessoa ou um dos estilos, e a busca (que olha em todos). */
export const useFiltroKits = create<{ grupo: GrupoKit | 'todos' | 'meus'; busca: string; janela: JanelaKits | null }>(() => ({ grupo: 'todos', busca: '', janela: null }))
/** Os templates que passam no filtro, os da pessoa e os prontos. */
export function useKitsFiltrados(): { grupo: GrupoKit | 'todos' | 'meus'; meus: FichaKit[]; prontos: FichaKit[] } {
  const { meus } = useKits()
  const { grupo: g, busca } = useFiltroKits()
  // (apagou o último dela: a galeria volta a mostrar todos)
  const grupo = g === 'meus' && !meus.length ? 'todos' : g
  if (busca.trim()) return { grupo, meus: filtrarKits(meus, null, busca), prontos: filtrarKits(KITS, null, busca) }
  return { grupo, meus: grupo === 'todos' || grupo === 'meus' ? meus : [], prontos: grupo === 'meus' ? [] : grupo === 'todos' ? KITS : filtrarKits(KITS, grupo) }
}

export function escolherKit(id: string) {
  useKits.setState({ atual: id })
  guardar(CHAVE, id)
}
/** Muda uma cor ou uma fonte do template (os motions que o usam mudam juntos). null = volta às dele. */
export function ajustar(id: string, a: AjusteKit | null) {
  const { ajustes } = useKits.getState()
  const n = { ...ajustes }
  if (!a) delete n[id]
  else n[id] = { cores: { ...ajustes[id]?.cores, ...a.cores }, fontes: { ...ajustes[id]?.fontes, ...a.fontes } }
  useKits.setState({ ajustes: n })
  guardar(CHAVE_AJ, n)
}
/** Põe um template novo em "Meus templates" (o mais novo primeiro). false = ele não coube no navegador e só vale até fechar a aba. */
export function guardarKit(k: FichaKit): boolean {
  const meus = [k, ...useKits.getState().meus.filter((x) => x.id !== k.id)]
  useKits.setState({ meus })
  return guardar(CHAVE_MEUS, meus)
}
/** Troca um template dela pelo que ela mudou, no mesmo lugar da lista. */
export function atualizarKit(k: FichaKit): boolean {
  const meus = useKits.getState().meus.map((x) => (x.id === k.id ? k : x))
  useKits.setState({ meus })
  return guardar(CHAVE_MEUS, meus)
}
export function renomearKit(id: string, n: string) {
  const meus = useKits.getState().meus.map((k) => (k.id === id ? { ...k, n: n.trim().slice(0, 28) || k.n } : k))
  useKits.setState({ meus })
  guardar(CHAVE_MEUS, meus)
}
export function apagarKit(id: string) {
  const s = useKits.getState()
  const meus = s.meus.filter((k) => k.id !== id)
  useKits.setState({ meus, atual: s.atual === id ? KIT_PADRAO : s.atual })
  guardar(CHAVE_MEUS, meus)
  if (s.atual === id) guardar(CHAVE, KIT_PADRAO)
  if (s.ajustes[id]) ajustar(id, null)
}
