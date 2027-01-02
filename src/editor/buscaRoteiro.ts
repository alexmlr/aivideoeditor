// A lupa do alto do roteiro: procura uma palavra no texto, em todas as etapas, como o Ctrl+F. Procura no que a lista mostra: na Decupagem,
// também as palavras cortadas e, se elas estiverem à vista, as falas cortadas; nas outras, só o que fica no vídeo.
import { create } from 'zustand'
import { useCortadas } from './cortadas'
import { irParaFala } from './irFala'
import { previaAtual } from './previa'
import { achadoDe, acharNoRoteiro, agulhaNaPalavra, criarProcura, ficaNoVideo, semProcura, type Procura, type Vista } from './procura'
import { useEditor } from './store'

interface Estado extends Procura {
  etapa: 'cut' | 'au' | 'ed' | 'mo'
  /** Quantas vezes o texto aparece nas falas cortadas que a lista não está mostrando (Decupagem). */
  escondidas: number
}
export const useBusca = create<Estado>(() => ({ ...semProcura(), etapa: 'cut', escondidas: 0 }))

const vistaDe = (etapa: Estado['etapa']): Vista => (etapa === 'cut' ? (useCortadas.getState().ocultas ? 'texto' : 'tudo') : etapa === 'au' ? 'fica' : 'montado')

const procura = criarProcura({
  ler: useBusca.getState,
  mudar: (x) => useBusca.setState(x),
  acha(texto) {
    const { items } = useEditor.getState()
    const vista = vistaDe(useBusca.getState().etapa)
    const escondidas = vista === 'texto' ? acharNoRoteiro(items, texto, 'cortadas', true).length : 0
    if (useBusca.getState().escondidas !== escondidas) useBusca.setState({ escondidas })
    return acharNoRoteiro(items, texto, vista, true)
  },
  levar(x) {
    if (ficaNoVideo(useEditor.getState().items, x)) agulhaNaPalavra(x)
    else {
      // (o que foi cortado não está no vídeo: a agulha para no começo da fala)
      previaAtual.p?.pause()
      irParaFala(x.i)
    }
    deixou = previaAtual.p?.currentTime
  },
})
/** Onde a lupa deixou a agulha (tempo T). */
let deixou: number | undefined
export const agulhaDaBusca = () => deixou
export const { partirDaAgulha, procurar: buscar, passar: passarBusca } = procura
export const fecharBusca = procura.fechar
export function abrirBusca(etapa: Estado['etapa']) {
  useBusca.setState({ etapa })
  procura.abrir()
}
/** A vez escolhida, com a busca na tela. */
export const achadoDaBusca = () => achadoDe(useBusca.getState())

// o roteiro mudou, ou as falas cortadas apareceram: procura de novo; outro vídeo: começa do zero
const semEd = useEditor.subscribe((s, a) => {
  if (s.token !== a.token) useBusca.setState((x) => ({ ...semProcura(), escondidas: 0, aberto: x.aberto }))
  else if (s.items !== a.items) procura.refazer()
})
const semCortadas = useCortadas.subscribe((s, a) => void (s.ocultas !== a.ocultas && procura.refazer()))
import.meta.hot?.dispose(() => {
  semEd()
  semCortadas()
})
