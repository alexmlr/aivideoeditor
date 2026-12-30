// Lê a arte da pessoa fora da tela: acha a logo, recorta, aumenta e grava. Numa imagem grande são quase dois segundos de conta, que não podem travar o
// editor. Quem pede é o logoArte.ts.
import { acharLogo, ampliar, partesDaLogo, pedacoDe, recortarLogo, type Area, type Pontos } from '../core/logo'
import { coresDaCara, paletaDe } from '../core/paleta'

export interface PedidoLogo {
  id: number
  arquivo: Blob
  /** Onde ela está, em frações da imagem. Sem isto, é aqui que se procura. */
  area?: Area
  /** Deixar o fundo da arte atrás dela. */
  comFundo?: boolean
}
export interface LogoLida {
  area: Area
  /** Achada aqui: sim ou talvez. Mostrada por alguém: null. */
  certeza: 'sim' | 'talvez' | null
  /** A imagem dela, pronta para a tela. */
  img: Blob
  w: number
  h: number
  /** A cor que havia atrás dela ('' = já era transparente). */
  fundo: string
  /** O fundo saiu. */
  solta: boolean
  difusa: boolean
  cores: string[]
  partes: number
}
export type RespostaLogo = { id: number; lida?: LogoLida | null; erro?: string }

/** Para procurar, bastam estes pontos. */
const PONTOS = 200_000
/** O pedaço da arte com ela não passa disto, e ela pronta fica com isto no lado maior (px). */
const MAX_PEDACO = 1500
const LADO = 1200
/** Quanto da volta dela vai junto no recorte: é de onde se mede o fundo. */
const FOLGA = 0.08
/** Acima disto, ela é gravada com um pouco de perda (bytes): fica guardada no navegador da pessoa. */
const PESADA = 90_000

const folha = (w: number, h: number) => {
  const c = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true })!
  c.imageSmoothingQuality = 'high'
  return c
}
function pontos(im: ImageBitmap, x: number, y: number, w: number, h: number, k: number): Pontos {
  const [W, H] = [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))]
  const c = folha(W, H)
  c.drawImage(im, x, y, w, h, 0, 0, W, H)
  return { d: c.getImageData(0, 0, W, H).data, w: W, h: H }
}
async function gravar(c: OffscreenCanvasRenderingContext2D): Promise<Blob> {
  const exata = await c.canvas.convertToBlob({ type: 'image/webp', quality: 1 })
  return exata.size <= PESADA ? exata : c.canvas.convertToBlob({ type: 'image/webp', quality: 0.92 })
}
/** Ela no tamanho final. Com o fundo junto, os cantos ficam arredondados. */
function naFolha({ d, w, h }: Pontos, k: number, solta: boolean): OffscreenCanvasRenderingContext2D {
  const crua = folha(w, h)
  crua.putImageData(new ImageData(new Uint8ClampedArray(d), w, h), 0, 0)
  if (solta && k > 0.99) return crua
  const c = folha(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)))
  if (!solta) {
    c.beginPath()
    c.roundRect(0, 0, c.canvas.width, c.canvas.height, Math.min(c.canvas.width, c.canvas.height) * 0.09)
    c.clip()
  }
  c.drawImage(crua.canvas, 0, 0, c.canvas.width, c.canvas.height)
  return c
}

async function ler({ arquivo, area, comFundo }: PedidoLogo): Promise<LogoLida | null> {
  const im = await createImageBitmap(arquivo)
  const { width: W, height: H } = im
  try {
    const onde = area ? { area, certeza: null } : acharLogo(pontos(im, 0, 0, W, H, Math.min(1, Math.sqrt(PONTOS / (W * H)))))
    if (!onde) return null
    const a = onde.area
    const [mx, my] = [Math.max(6, a.w * W * FOLGA, a.h * H * FOLGA), Math.max(6, a.h * H * FOLGA, a.w * W * FOLGA)]
    const [x0, y0] = [Math.max(0, Math.floor(a.x * W - mx)), Math.max(0, Math.floor(a.y * H - my))]
    const [x1, y1] = [Math.min(W, Math.ceil((a.x + a.w) * W + mx)), Math.min(H, Math.ceil((a.y + a.h) * H + my))]
    const [w, h] = [x1 - x0, y1 - y0]
    const p = pontos(im, x0, y0, w, h, Math.min(1, MAX_PEDACO / Math.max(w, h)))
    const r = recortarLogo(p, { x: (a.x * W - x0) / w, y: (a.y * H - y0) / h, w: (a.w * W) / w, h: (a.h * H) / h }, !comFundo)
    if (!r) return null
    const { solta, difusa, fundo } = r
    const k = Math.min(5, LADO / Math.max(r.w, r.h))
    const grande: Pontos = solta ? ampliar(r, k, !difusa) : pedacoDe(r, 0, 0, r.w, r.h)
    const c = naFolha(grande, solta ? Math.min(1, LADO / Math.max(grande.w, grande.h)) : k, solta)
    // (a beirada, meio transparente, tem um resto da cor do fundo: as cores dela são as dos pontos cheios)
    const alfa = new Uint8Array(r.w * r.h)
    const cheios = new Uint8ClampedArray(r.d)
    for (let i = 0; i < alfa.length; i++) {
      alfa[i] = r.d[i * 4 + 3]
      if (alfa[i] < 230) cheios[i * 4 + 3] = 0
    }
    const cores = coresDaCara(paletaDe(cheios, 8), 4)
    return {
      ...onde, img: await gravar(c), w: c.canvas.width, h: c.canvas.height, fundo, solta, difusa,
      cores: cores.length ? cores : coresDaCara(paletaDe(r.d, 8), 4), partes: solta ? Math.max(1, partesDaLogo(alfa, r.w, r.h).ps.length) : 1,
    }
  } finally {
    im.close()
  }
}

self.onmessage = async ({ data }: MessageEvent<PedidoLogo>) => {
  let r: RespostaLogo
  try {
    r = { id: data.id, lida: await ler(data) }
  } catch (e) {
    r = { id: data.id, erro: (e as Error).message || String(e) }
  }
  self.postMessage(r)
}
