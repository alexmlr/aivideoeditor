// Os rostos que aparecem em alguns instantes de um vídeo, achados no próprio computador: o arquivo não sai daqui. Os quadros são lidos
// pequenos, e a rede (rostoRede.ts) roda num processo à parte.
import type { Caixa } from '../editor/motionLugar'
import { medidasDe, quadrosEm, type ArquivoDeVideo } from './ler'
import type { Achado } from './rostoRede'
import type { PedidoRosto, RespostaRosto } from './rostoWorker'

/** O lado maior do quadro que a rede olha (px). */
const LADO = 320
/** Perto do maior rosto do quadro, um bem menor do que ele é alguém ao fundo, uma foto na parede… */
const AO_FUNDO = 0.4
/** Menor do que isto (parte da altura do quadro), ele não é de quem fala. */
const MINIMO = 0.05

let worker: Worker | null = null
let seq = 0
const espera = new Map<number, { ok: (a: Achado[]) => void; falhou: (e: Error) => void }>()
function achar(q: ImageData): Promise<Achado[]> {
  if (!worker) {
    worker = new Worker(new URL('./rostoWorker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }: MessageEvent<RespostaRosto>) => {
      const x = espera.get(data.id)
      espera.delete(data.id)
      if (data.achados) x?.ok(data.achados)
      else x?.falhou(new Error(data.erro))
    }
    worker.onerror = (e) => {
      for (const x of espera.values()) x.falhou(new Error(e.message || 'A busca de rostos parou.'))
      espera.clear()
      worker = null
    }
  }
  const p: PedidoRosto = { id: ++seq, px: q.data.buffer as ArrayBuffer, w: q.width, h: q.height }
  return new Promise((ok, falhou) => {
    espera.set(p.id, { ok, falhou })
    worker!.postMessage(p, [p.px])
  })
}

/** Os rostos de quem aparece no primeiro plano, em partes do quadro (0 a 1). */
export function dePerto(achados: Achado[], w: number, h: number): Caixa[] {
  const maior = Math.max(0, ...achados.map((a) => a.y1 - a.y0))
  return achados.filter((a) => a.y1 - a.y0 >= Math.max(maior * AO_FUNDO, h * MINIMO)).map((a) => ({ x0: a.x0 / w, y0: a.y0 / h, x1: a.x1 / w, y1: a.y1 / h }))
}

/** Os rostos de uma imagem w × h, olhada em ponto pequeno na folha cv. */
async function rostosEm(q: CanvasImageSource, w: number, h: number, cv: HTMLCanvasElement): Promise<Caixa[]> {
  const e = LADO / Math.max(w, h)
  cv.width = Math.max(1, Math.round(w * e))
  cv.height = Math.max(1, Math.round(h * e))
  const c = cv.getContext('2d', { willReadFrequently: true })!
  c.drawImage(q, 0, 0, cv.width, cv.height)
  return dePerto(await achar(c.getImageData(0, 0, cv.width, cv.height)), cv.width, cv.height)
}
export const rostosNaImagem = (im: HTMLImageElement) => rostosEm(im, im.naturalWidth, im.naturalHeight, document.createElement('canvas'))

/** Os rostos em cada um dos tempos (s do arquivo), que vêm em ordem. */
export async function* rostosNosTempos(video: ArquivoDeVideo, tempos: number[]): AsyncGenerator<Caixa[]> {
  let cv: HTMLCanvasElement | null = null
  for await (const q of quadrosEm(video, tempos, LADO)) yield q ? await rostosEm(q, ...medidasDe(q), (cv ??= document.createElement('canvas'))) : []
}
