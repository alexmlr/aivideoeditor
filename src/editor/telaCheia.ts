// A tela cheia das etapas de edição: o vídeo ocupa a tela toda, e a linha do tempo fica guardada embaixo dela; sobe quando o mouse chega à beirada
// e desce quando ele sai de lá. Quem entra em tela cheia é a página inteira, e não só a prévia: os menus e as janelas, que moram fora dela,
// continuam aparecendo. O desenho está em telaCheia.css.
import { create } from 'zustand'
import './telaCheia.css'

export const useTelaCheia = create<{ on: boolean }>(() => ({ on: false }))

/** A linha do tempo sobe a esta distância da beirada, e desce quando o mouse se afasta isto dela (px). */
const BEIRA = 90
const FOLGA = 44
/** Quanto ela espera antes de descer, e depois de quanto tempo o mouse parado some (ms). */
const ESPERA = 380
const QUIETO = 2200
/** O que se abre a partir dela: enquanto está na tela, ela não desce. (A janela de cor abre pela imagem.) */
const ABERTOS = '.mmenu,.trpainel:not(.corjan),.mtxflista,.planopop'

const pagina = () => document.documentElement
export function alternarTelaCheia() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
  else pagina().requestFullscreen({ navigationUI: 'hide' }).catch(() => {})
}
export const sairTelaCheia = () => useTelaCheia.getState().on && alternarTelaCheia()

/** Vigia o mouse enquanto a tela está cheia. */
function vigiar(): () => void {
  const c = document.body.classList
  let desce = 0
  let para = 0
  const subir = () => {
    clearTimeout(desce)
    desce = 0
    c.add('tclinha')
  }
  const mexeu = (e: PointerEvent) => {
    c.remove('tcquieto')
    clearTimeout(para)
    para = window.setTimeout(() => c.add('tcquieto'), QUIETO)
    const aberta = c.contains('tclinha')
    const alto = aberta ? (document.querySelector<HTMLElement>('.edv .vstrip')?.offsetHeight ?? 0) + FOLGA : BEIRA
    if (e.clientY > innerHeight - alto) return subir()
    // (arrastando algo dela, ou com um menu dela aberto, ela espera)
    if (!aberta || desce || e.buttons || document.querySelector(ABERTOS)) return
    desce = window.setTimeout(() => {
      desce = 0
      c.remove('tclinha')
    }, ESPERA)
  }
  c.add('telacheia')
  // (antes de todos: a prévia guarda para si o mouse que mexe num gráfico)
  addEventListener('pointermove', mexeu, true)
  addEventListener('pointerdown', mexeu, true)
  return () => {
    clearTimeout(desce)
    clearTimeout(para)
    c.remove('telacheia', 'tclinha', 'tcquieto')
    removeEventListener('pointermove', mexeu, true)
    removeEventListener('pointerdown', mexeu, true)
  }
}

let parar: (() => void) | null = null
function mudou() {
  const on = document.fullscreenElement === pagina()
  if (on === !!parar) return
  if (on) parar = vigiar()
  else {
    parar?.()
    parar = null
  }
  useTelaCheia.setState({ on })
  // (a prévia e a linha do tempo medem o lugar novo)
  dispatchEvent(new Event('resize'))
}
if (typeof document !== 'undefined') {
  document.addEventListener('fullscreenchange', mudou)
  import.meta.hot?.dispose(() => {
    document.removeEventListener('fullscreenchange', mudou)
    parar?.()
  })
}
