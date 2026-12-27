// Os rostos que aparecem em alguns instantes de um vídeo, achados no próprio computador: o arquivo não sai daqui. Os quadros são lidos
// pequenos, e a rede (rostoRede.ts) roda num processo à parte.
import type { Caixa } from '../editor/motionLugar'
import { quadrosPeloNavegador, quadrosPorPacotes } from './ler'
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

export interface ArquivoDeVideo {
  file: File
  /** O endereço que o navegador toca: o do arquivo ou o da cópia leve. */
  url?: string
  /** Dá para tocar (o arquivo ou a cópia leve). */
  toca: boolean
}
/** Os rostos em cada um dos tempos (s do arquivo), que vêm em ordem. */
export async function* rostosNosTempos({ file, url, toca }: ArquivoDeVideo, tempos: number[]): AsyncGenerator<Caixa[]> {
  const Mb = await import('mediabunny')
  const inp = new Mb.Input({ formats: Mb.ALL_FORMATS, source: new Mb.BlobSource(file) })
  try {
    const faixa = await inp.getPrimaryVideoTrack().catch(() => null)
    const abre = !!faixa && (await faixa.canDecode().catch(() => false))
    if (!abre && !(url && toca)) throw new Error('ainda não dá para ler este vídeo')
    let cv: HTMLCanvasElement | null = null
    for await (const q of abre ? quadrosPorPacotes(Mb, faixa, tempos, LADO) : quadrosPeloNavegador(url!, tempos)) {
      if (!q) {
        yield []
        continue
      }
      const [w, h] = 'videoWidth' in q ? [q.videoWidth, q.videoHeight] : [q.width, q.height]
      const e = LADO / Math.max(w, h)
      cv ??= document.createElement('canvas')
      cv.width = Math.max(1, Math.round(w * e))
      cv.height = Math.max(1, Math.round(h * e))
      const c = cv.getContext('2d', { willReadFrequently: true })!
      c.drawImage(q, 0, 0, cv.width, cv.height)
      yield dePerto(await achar(c.getImageData(0, 0, cv.width, cv.height)), cv.width, cv.height)
    }
  } finally {
    ;(inp as unknown as { dispose?: () => void }).dispose?.()
  }
}
