// Decupagem: as falas cortadas começam ocultas (a lista mostra só o texto que fica no vídeo) e o botão do cabeçalho as
// exibe. É só a vista: os cortes não mudam.
import { flushSync } from 'react-dom'
import { create } from 'zustand'
import { useEditor } from './store'

export const useCortadas = create<{ ocultas: boolean }>(() => ({ ocultas: true }))

// vídeo novo: volta ao padrão
useEditor.subscribe((s, antes) => {
  if (s.token !== antes.token) useCortadas.setState({ ocultas: true })
})

/** Mostra ou esconde as falas cortadas, com a fala do topo da lista parada no mesmo lugar da tela. */
export function alternarCortadas() {
  const box = document.querySelector<HTMLElement>('.edv .rot')
  const topo = box?.getBoundingClientRect().top ?? 0
  const ref = box && [...box.querySelectorAll<HTMLElement>('.row:not(.cut)')].find((r) => r.getBoundingClientRect().bottom > topo + 8)
  const antes = ref?.getBoundingClientRect().top
  // redesenha já: a posição nova é medida logo abaixo
  flushSync(() => useCortadas.setState((s) => ({ ocultas: !s.ocultas })))
  if (box && ref && antes != null) box.scrollTop += ref.getBoundingClientRect().top - antes
}
