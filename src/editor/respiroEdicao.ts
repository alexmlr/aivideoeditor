// Refinamento: quais falas estão com o ajuste de frames aberto ("Cortar frames antes" e "Cortar frames depois").
// Cada fala abre e fecha pelo próprio botão de editar; o botão do cabeçalho abre ou fecha em todas.
import { create } from 'zustand'

interface EstadoRespiro {
  /** Aberto em todas as falas (botão do cabeçalho). */
  todos: boolean
  /** Falas abertas uma a uma (uid). */
  abertos: ReadonlySet<number>
}

export const useRespiroEd = create<EstadoRespiro>(() => ({ todos: false, abertos: new Set() }))

/** Abre ou fecha o ajuste de uma fala. Com "todas" ligado, fechar uma fala desliga o "todas" e deixa as outras abertas. */
export function alternarRespiroFala(uid: number, todosUids: number[]) {
  const { todos, abertos } = useRespiroEd.getState()
  if (todos) {
    useRespiroEd.setState({ todos: false, abertos: new Set(todosUids.filter((u) => u !== uid)) })
    return
  }
  const n = new Set(abertos)
  if (n.has(uid)) n.delete(uid)
  else n.add(uid)
  useRespiroEd.setState({ abertos: n })
}

/** Botão do cabeçalho: abre em todas as falas ou fecha todas. */
export function alternarRespiroTodos() {
  const { todos, abertos } = useRespiroEd.getState()
  const ligar = !(todos || abertos.size > 0)
  useRespiroEd.setState({ todos: ligar, abertos: new Set() })
}
