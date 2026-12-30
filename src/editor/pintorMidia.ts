// A pintura de uma mídia com efeitos numa tela só dela: na prévia ela fica no lugar da mídia, no MP4 é desenhada no quadro e, no projeto do Premiere e do
// DaVinci, vira um clipe.
import { doCanto, type MomentoFx } from '../core/efeitosVideo'
import { PintorFx } from './efeitosDesenho'
import type { CaixaFx } from './efeitosMidia'

type G = CanvasRenderingContext2D
/** Desenha a mídia inteira neste retângulo. */
export type DesenhaMidia = (g: G, x: number, y: number, w: number, h: number) => void

export class PintorMidia {
  readonly cv = document.createElement('canvas')
  private pintor = new PintorFx()

  pintar(cx: CaixaFx, m: MomentoFx, imagem: DesenhaMidia, alfa = false) {
    const { W, H, x, y, w, h } = cx
    if (this.cv.width !== W || this.cv.height !== H) Object.assign(this.cv, { width: W, height: H })
    const c = this.cv.getContext('2d') as G
    c.clearRect(0, 0, W, H)
    this.pintor.pintar(c, W, H, m, (g, p) => {
      g.save()
      if (p && cx.cheia) {
        const q = doCanto(p, W, H)
        g.transform(q.s, 0, 0, q.s, q.x, q.y)
      }
      // (com partes transparentes, várias vezes uma por cima da outra: a beirada macia não pega o preto de baixo)
      for (let i = alfa ? 6 : 1; i > 0; i--) imagem(g, x, y, w, h)
      g.restore()
    })
    // (e no fim volta a transparência dela)
    if (!alfa) return
    c.globalCompositeOperation = 'destination-in'
    imagem(c, x, y, w, h)
    c.globalCompositeOperation = 'source-over'
  }
}

const LADO = 64
/** A imagem tem partes transparentes. */
export function temAlfa(im: CanvasImageSource): boolean {
  const cv = Object.assign(document.createElement('canvas'), { width: LADO, height: LADO })
  const g = cv.getContext('2d', { willReadFrequently: true })
  if (!g) return false
  g.imageSmoothingQuality = 'high'
  g.drawImage(im, 0, 0, LADO, LADO)
  const { data } = g.getImageData(0, 0, LADO, LADO)
  for (let i = 3; i < data.length; i += 4) if (data[i] < 250) return true
  return false
}
