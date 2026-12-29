// As cores de um logo ou de uma arte da pessoa, nos tons exatos dela. É tudo medido aqui: a imagem não sai do computador.
import { coresDaCara, paletaDe } from '../core/paleta'
import { converterMidia } from '../media/converter'

const LADO = 220
/** Quantas ela pode escolher. */
const MAX_CORES = 6
/** As mais marcantes primeiro, e a imagem em tamanho pequeno, para mostrar de onde vieram. */
export async function coresDaImagem(f: File): Promise<{ cores: string[]; foto: string }> {
  const { arquivo } = await converterMidia(f)
  const url = URL.createObjectURL(arquivo)
  try {
    const im = new Image()
    im.src = url
    await im.decode().catch(() => {
      throw new Error('Não deu para ler esta imagem.')
    })
    // (um SVG sem tamanho próprio chega com 0 × 0)
    const [w, h] = [im.naturalWidth || LADO, im.naturalHeight || LADO]
    const k = Math.min(1, LADO / Math.max(w, h))
    const cv = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) })
    const c = cv.getContext('2d', { willReadFrequently: true })!
    c.drawImage(im, 0, 0, cv.width, cv.height)
    const cores = coresDaCara(paletaDe(c.getImageData(0, 0, cv.width, cv.height).data, 14), MAX_CORES)
    if (!cores.length) throw new Error('Esta imagem está vazia.')
    return { cores, foto: cv.toDataURL() }
  } finally {
    URL.revokeObjectURL(url)
  }
}
