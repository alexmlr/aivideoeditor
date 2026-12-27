// Procura rostos fora da tela: a conta de cada quadro leva alguns centésimos de segundo e não pode travar o editor.
import { acharRostos, lerPesos, type Achado, type Pesos } from './rostoRede'

export interface PedidoRosto {
  id: number
  /** O quadro em RGBA, w × h px. */
  px: ArrayBuffer
  w: number
  h: number
}
export type RespostaRosto = { id: number; achados?: Achado[]; erro?: string }

let pesos: Promise<Pesos> | null = null
async function carregar(): Promise<Pesos> {
  const r = await fetch(new URL('./rosto.bin', import.meta.url))
  if (!r.ok) throw new Error('o arquivo da rede não veio (' + r.status + ')')
  return lerPesos(await r.arrayBuffer())
}

self.onmessage = async ({ data: { id, px, w, h } }: MessageEvent<PedidoRosto>) => {
  let r: RespostaRosto
  try {
    r = { id, achados: acharRostos(new Uint8ClampedArray(px), w, h, await (pesos ??= carregar())) }
  } catch (e) {
    pesos = null
    r = { id, erro: (e as Error).message || String(e) }
  }
  self.postMessage(r)
}
