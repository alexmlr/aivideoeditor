// Os modelos de abertura que a galeria mostra: os que estão em alta, uma família deles, os feitos da arte da pessoa ou o que a busca acha.
import { create } from 'zustand'
import { simples } from '../core/kits'
import { ehArte } from '../core/arteAbertura'
import type { LadoVinheta } from '../core/vinheta'
import { useArtes } from './artes'
import { SERVE } from './modelosServe'
import { modeloDaArte } from './vinhetaArte'
import { FAMILIAS, MODELOS, type Familia, type Modelo } from './vinhetaDesenho'

/** minhas = as que a Zivo IA fez da arte dela; fim = os desenhados para o encerramento. */
export type FiltroModelo = 'minhas' | 'fim' | 'alta' | 'todos' | Familia
/** (a galeria começa pelos que mais se veem agora) */
export const FILTROS: readonly (readonly [FiltroModelo, string])[] = [['alta', 'Em alta'], ['todos', 'Todos'], ...FAMILIAS]
/** No encerramento, primeiro os que são dele; os de abertura também servem para fechar o vídeo. */
const FILTROS_FIM: typeof FILTROS = [['fim', 'Finais'], ['todos', 'Todos'], ...FAMILIAS]
export const filtrosDe = (lado: LadoVinheta) => (lado === 'abre' ? FILTROS : FILTROS_FIM)
/** O que a pessoa filtrou (na abertura e no encerramento) e a janela grande aberta (de que lado). */
export const useFiltroModelos = create<{
  filtro: FiltroModelo
  filtroFim: FiltroModelo
  busca: string
  janela: LadoVinheta | null
  /** A janela veio do Controle de Efeitos: o clique já troca a que está no vídeo. */
  troca: boolean
}>(() => ({ filtro: 'alta', filtroFim: 'fim', busca: '', janela: null, troca: false }))
export const useFiltroDe = (lado: LadoVinheta) => useFiltroModelos((s) => (lado === 'abre' ? s.filtro : s.filtroFim))
export const filtrarPor = (lado: LadoVinheta, f: FiltroModelo) => useFiltroModelos.setState(lado === 'abre' ? { filtro: f } : { filtroFim: f })

// (apagada a última feita da arte dela, o filtro delas não existe mais)
useArtes.subscribe((s) => {
  if (s.lista.length) return
  const { filtro, filtroFim } = useFiltroModelos.getState()
  if (filtro === 'minhas') filtrarPor('abre', 'alta')
  if (filtroFim === 'minhas') filtrarPor('fecha', 'fim')
})

/** O que o destaque da aba Aberturas mostra: o modelo debaixo do mouse (passa) ou, com outro no vídeo, o que a pessoa clicou para ver (fica). */
export const useEmDestaque = create<{ passa: string; fica: string }>(() => ({ passa: '', fica: '' }))
/** De um cartão para o outro o mouse passa por um vão: o destaque espera um instante antes de voltar ao escolhido (ms). */
const VAO_MS = 160
let sai: ReturnType<typeof setTimeout> | undefined
/** O mouse entrou neste modelo ('' = saiu dele). */
export function passarNoModelo(id: string) {
  clearTimeout(sai)
  if (id) useEmDestaque.setState({ passa: id })
  else sai = setTimeout(() => useEmDestaque.setState({ passa: '' }), VAO_MS)
}
export function soltarDestaque() {
  clearTimeout(sai)
  useEmDestaque.setState({ passa: '', fica: '' })
}

/** Os modelos de um filtro ou, com algo na busca, os que têm todas as palavras dela: no nome, no que se vê ou no assunto. As feitas da arte da pessoa
 *  vêm na frente e servem nos dois lados. No encerramento, depois dos que são dele, entram os de abertura. */
export function filtrarModelos(lado: LadoVinheta, filtro: FiltroModelo, busca = ''): Modelo[] {
  const minhas = useArtes.getState().lista.map(modeloDaArte)
  const [abre, fim] = [MODELOS.filter((m) => m.lado === 'abre'), MODELOS.filter((m) => m.lado === 'fecha')]
  const l = lado === 'abre' ? [...minhas, ...abre] : [...minhas, ...fim, ...abre]
  const ps = simples(busca).split(/\s+/).filter(Boolean)
  if (!ps.length)
    return filtro === 'todos' ? l : filtro === 'minhas' ? minhas : filtro === 'fim' ? [...minhas, ...fim] : l.filter((m) => (filtro === 'alta' ? m.alta : m.fam === filtro))
  return l.filter((m) => {
    const t = simples([m.n, m.dica, SERVE[m.id] ?? 'minha arte', FAMILIAS.find(([f]) => f === m.fam)?.[1] ?? '', m.alta ? 'em alta' : ''].join(' '))
    return ps.every((p) => t.includes(p))
  })
}
/** O filtro em que este modelo aparece: o de agora, se ele estiver nele; se não, a família dele. */
export function filtroCom(id: string, filtro: FiltroModelo, lado: LadoVinheta = 'abre'): FiltroModelo {
  if (filtrarModelos(lado, filtro).some((m) => m.id === id)) return filtro
  if (ehArte(id)) return 'minhas'
  const m = MODELOS.find((x) => x.id === id)
  return m?.lado === 'fecha' ? 'fim' : (m?.fam ?? filtro)
}
