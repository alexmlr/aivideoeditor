// Os modelos de abertura que a galeria mostra: os que estão em alta, uma família deles, os feitos da arte da pessoa ou o que a busca acha.
import { create } from 'zustand'
import { simples } from '../core/kits'
import { ehArte } from '../core/arteAbertura'
import type { LadoVinheta } from '../core/vinheta'
import { useArtes } from './artes'
import { SERVE } from './modelosServe'
import { modeloDaArte } from './vinhetaArte'
import { FAMILIAS, MODELOS, type Familia, type Modelo } from './vinhetaDesenho'

/** minhas = as que a Zivo IA fez da arte dela. */
export type FiltroModelo = 'minhas' | 'alta' | 'todos' | Familia
/** (a galeria começa pelos que mais se veem agora) */
export const FILTROS: readonly (readonly [FiltroModelo, string])[] = [['alta', 'Em alta'], ['todos', 'Todos'], ...FAMILIAS]
/** O que a pessoa filtrou e a janela grande aberta (de que lado). */
export const useFiltroModelos = create<{
  filtro: FiltroModelo
  busca: string
  janela: LadoVinheta | null
  /** A janela veio do Controle de Efeitos: o clique já troca a que está no vídeo. */
  troca: boolean
}>(() => ({ filtro: 'alta', busca: '', janela: null, troca: false }))

// (apagada a última feita da arte dela, o filtro delas não existe mais)
useArtes.subscribe((s) => {
  if (!s.lista.length && useFiltroModelos.getState().filtro === 'minhas') useFiltroModelos.setState({ filtro: 'alta' })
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
 *  vêm na frente e servem nos dois lados. O encerramento tem poucos: aparecem sempre todos. */
export function filtrarModelos(lado: LadoVinheta, filtro: FiltroModelo, busca = ''): Modelo[] {
  const minhas = useArtes.getState().lista.map(modeloDaArte)
  const l = [...minhas, ...MODELOS.filter((m) => m.lado === lado)]
  if (lado === 'fecha') return l
  const ps = simples(busca).split(/\s+/).filter(Boolean)
  if (!ps.length) return filtro === 'todos' ? l : filtro === 'minhas' ? minhas : l.filter((m) => (filtro === 'alta' ? m.alta : m.fam === filtro))
  return l.filter((m) => {
    const t = simples([m.n, m.dica, SERVE[m.id] ?? 'minha arte', FAMILIAS.find(([f]) => f === m.fam)?.[1] ?? '', m.alta ? 'em alta' : ''].join(' '))
    return ps.every((p) => t.includes(p))
  })
}
/** O filtro em que este modelo aparece: o de agora, se ele estiver nele; se não, a família dele. */
export const filtroCom = (id: string, filtro: FiltroModelo): FiltroModelo =>
  filtrarModelos('abre', filtro).some((m) => m.id === id) ? filtro : ehArte(id) ? 'minhas' : (MODELOS.find((m) => m.id === id)?.fam ?? filtro)
