// "Corrigir palavra" (Tratamento da Voz): acha no roteiro o que o usuário digita. Como ela acha e vai de uma vez para a outra está em procura.ts.
import { create } from 'zustand'
import { achadoDe, acharNoRoteiro, agulhaNaPalavra, criarProcura, semProcura, type Achado, type Procura } from './procura'
import { useEditor } from './store'

/** texto = a palavra errada, que é a procurada. */
interface Estado extends Procura {
  certa: string
}
const vazio = (): Estado => ({ ...semProcura(), certa: '' })
export const useAchar = create<Estado>(vazio)
export const achadoAtual = (s: Procura = useAchar.getState()): Achado | undefined => achadoDe(s)

const procura = criarProcura({
  ler: useAchar.getState,
  mudar: (x) => useAchar.setState(x),
  acha: (texto) => acharNoRoteiro(useEditor.getState().items, texto),
  levar: agulhaNaPalavra,
})
export const { partirDaAgulha, procurar, passar, passarDe } = procura
export const abrirProcura = procura.abrir
export const fecharProcura = procura.fechar

// o roteiro mudou: procura de novo; outro vídeo: começa do zero
const semEd = useEditor.subscribe((s, a) => {
  if (s.token !== a.token) useAchar.setState((x) => ({ ...vazio(), aberto: x.aberto }))
  else if (s.items !== a.items) procura.refazer()
})
import.meta.hot?.dispose(semEd)
