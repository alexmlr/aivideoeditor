// A prévia ficou sem imagem: às vezes o Chrome para de decodificar os vídeos por um tempo (já aconteceu logo depois de o computador voltar do
// descanso). A busca do quadro nunca termina, e a prévia ficava preta, sem explicação, com o vídeo certo. Aqui ela percebe que o vídeo parou,
// abre de novo sozinha e avisa a pessoa (AvisoImagem.tsx) até a imagem chegar.
import { create } from 'zustand'

/** Procurando um quadro sem decodificar nenhum por este tempo (ms), ele parou. A cada tentativa, espera o dobro: um disco lento também demora. */
export const PAROU = 5000
const MAXIMO = 60000

interface Imagem {
  /** Quantas vezes o vídeo da frente já foi aberto de novo sem a imagem chegar (0 = está tudo certo). */
  vezes: number
  /** Tenta já, sem esperar a próxima vez. */
  tentar: () => void
}
const CERTO: Imagem = { vezes: 0, tentar: () => {} }
export const useImagem = create<Imagem>(() => CERTO)

type Video = Pick<HTMLVideoElement, 'readyState' | 'seeking' | 'error' | 'getVideoPlaybackQuality'>
/** O vídeo ainda procura o quadro que pediram. */
export const procurando = (v: Pick<Video, 'readyState' | 'seeking'>) => v.readyState < 2 || v.seeking

/** Um por prévia. */
export class VigiaImagem {
  private v: Video | null = null
  private quadros = -1
  private desde = 0
  private vezes = 0
  private reabrir: () => void

  constructor(reabrir: () => void) {
    this.reabrir = reabrir
  }

  /** Chamado sem parar, com o vídeo que está na frente (null = a agulha está onde não há gravação). */
  olhar(v: Video | null | undefined, agora = performance.now()) {
    const procura = !!v && procurando(v)
    if (!procura) this.soltar()
    // (com a aba escondida, o navegador para os vídeos de propósito)
    if (!procura || v.error || document.visibilityState !== 'visible') {
      this.v = null
      return
    }
    // (decodificando até chegar lá, ele só está devagar: abrir de novo faria começar do zero)
    const quadros = v.getVideoPlaybackQuality?.().totalVideoFrames ?? 0
    if (v !== this.v || quadros !== this.quadros) {
      this.v = v
      this.quadros = quadros
      this.desde = agora
    } else if (agora - this.desde >= Math.min(MAXIMO, PAROU * 2 ** this.vezes)) this.tentar(agora)
  }

  private tentar(agora = performance.now()) {
    this.vezes++
    this.desde = agora
    useImagem.setState({ vezes: this.vezes, tentar: () => this.tentar() })
    this.reabrir()
  }

  /** A imagem chegou, ou a prévia saiu da tela. */
  soltar() {
    if (!this.vezes) return
    this.vezes = 0
    useImagem.setState(CERTO)
  }
}

/** Abre de novo o mesmo vídeo, no mesmo ponto. (Antes de ele carregar, o ponto pedido fica valendo como o do começo.) */
export function reabrirVideo(v: HTMLVideoElement, tocando: boolean) {
  const t = v.currentTime
  v.load()
  v.currentTime = t
  if (tocando) v.play().catch(() => {})
}
