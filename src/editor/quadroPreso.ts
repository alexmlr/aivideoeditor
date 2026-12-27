// Trocar de etapa não pisca: cada etapa cria a prévia de novo, e até o vídeo ter imagem (uns décimos de segundo; mais num
// arquivo pesado) a caixa ficava vazia. O último quadro da etapa que saiu fica na frente até a nova ter o dela.
import { enqEstilo, quadroFinal } from './enquadramento'
import { ehVertical, type FonteVideo } from './store'

/** Lado maior da cópia (px): é só uma passagem. */
const MAX = 1280
/** Um quadro mais velho que isto (ms) não é mais o da etapa anterior. */
const VALE = 2500
/** A passagem de um quadro para o outro (ms), igual à do previa.css. */
const SOME = 160

interface QuadroPreso {
  tela: HTMLCanvasElement
  /** De que arquivo ele é: só entra numa prévia que tenha esse vídeo. */
  url: string
  em: number
}

let ultimo: QuadroPreso | null = null

const temImagem = (v: HTMLVideoElement) => v.readyState >= 2 && !v.seeking

/** Guarda o quadro que o vídeo mostra agora. Chamado quando a etapa sai da tela, antes de o vídeo ser solto. */
export function guardarQuadro(v: HTMLVideoElement | null | undefined, url: string | null | undefined) {
  if (!v || !url || v.readyState < 2 || !v.videoWidth) return
  const k = Math.min(1, MAX / Math.max(v.videoWidth, v.videoHeight))
  const tela = document.createElement('canvas')
  tela.width = Math.round(v.videoWidth * k)
  tela.height = Math.round(v.videoHeight * k)
  tela.className = 'pvpreso'
  tela.setAttribute('aria-hidden', 'true')
  tela.getContext('2d')?.drawImage(v, 0, 0, tela.width, tela.height)
  ultimo = { tela, url, em: performance.now() }
}

/**
 * Põe o quadro guardado na caixa da prévia nova, no enquadramento da parte dele, e o tira quando o vídeo de dentro da caixa
 * tiver imagem. Devolve o que chamar ao sair da etapa: se ela sair antes disso, o quadro segue para a próxima.
 */
export function segurarQuadro(caixa: HTMLElement, fontes: FonteVideo[], video: () => HTMLVideoElement | null | undefined): () => void {
  const q = ultimo && performance.now() - ultimo.em < VALE ? ultimo : null
  ultimo = null
  const f = q && fontes.find((x) => x.url === q.url)
  if (!q || !f) return () => {}
  const Q = quadroFinal(ehVertical(fontes))
  Object.assign(q.tela.style, enqEstilo(f.enq, f.w, f.h, Q.w, Q.h))
  q.tela.classList.remove('some')
  caixa.appendChild(q.tela)
  let laco = 0
  let preso = true
  let visto: HTMLVideoElement | null = null
  let mostrou = 0
  const contar = () => {
    mostrou++
    if (preso) visto?.requestVideoFrameCallback?.(contar)
  }
  const parar = () => {
    preso = false
    cancelAnimationFrame(laco)
    clearInterval(reserva)
  }
  const olhar = () => {
    if (!preso) return
    const v = video()
    // (na troca, a prévia que saiu ainda responde por um instante: só vale o vídeo desta caixa)
    if (!v || !caixa.contains(v)) return
    if (v !== visto) {
      visto = v
      mostrou = 0
      v.requestVideoFrameCallback?.(contar)
    }
    // (arrastando a agulha sem parar, o vídeo está sempre a caminho de um ponto: o 2º quadro que ele mostra já é o de lá)
    if (!temImagem(v) && mostrou < 2) return
    parar()
    q.tela.classList.add('some')
    setTimeout(() => q.tela.remove(), SOME + 40)
  }
  const passo = () => {
    olhar()
    if (preso) laco = requestAnimationFrame(passo)
  }
  laco = requestAnimationFrame(passo)
  // (com a janela escondida o navegador não chama os quadros)
  const reserva = setInterval(olhar, 100)
  return () => {
    if (!preso) return
    parar()
    q.tela.remove()
    ultimo ??= { ...q, em: performance.now() }
  }
}
