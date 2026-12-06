// ffmpeg.wasm: carregado só na primeira exportação com motions (~32 MB, fica no cache do navegador depois).
// Roda num worker, sem servidor: o vídeo e os quadros nunca saem do computador.
import { FFmpeg } from '@ffmpeg/ffmpeg'
import coreURL from '@ffmpeg/core?url'
import wasmURL from '@ffmpeg/core/wasm?url'

let carga: Promise<FFmpeg> | null = null

export function carregarFfmpeg(): Promise<FFmpeg> {
  carga ??= (async () => {
    const f = new FFmpeg()
    await f.load({ coreURL, wasmURL })
    return f
  })().catch((e) => {
    carga = null
    throw e
  })
  return carga
}
