// "Editar mídia" em vídeo: recodifica o vídeo inteiro no navegador (Mediabunny/WebCodecs), passando cada quadro pela
// mesma edição das imagens (renderizarEdicao). O som é mantido. O arquivo novo fica só na memória do navegador, como
// as outras mídias enviadas; na exportação ele vai para a pasta do projeto como qualquer insert.
import { aosPoucos } from '../media/ler'
import { dimsPares, nomeEditadoExt, renderizarEdicao, tamanhoSaida, type EdicaoImagem } from './edicaoImagem'

/** Maior lado do vídeo final (4K): mantém o tamanho dos vídeos comuns e limita o tempo de processamento. */
export const MAX_VIDEO = 3840

/** Tamanho final (par) do vídeo de w×h com a edição. */
export function tamanhoVideo(w: number, h: number, e: EdicaoImagem) {
  const t = tamanhoSaida(w, h, e, MAX_VIDEO)
  const [pw, ph] = dimsPares(t.w, t.h)
  return { w: pw, h: ph }
}

/** Vídeo não tem transparência: sem cantos arredondados (o contorno vale). */
export const edicaoParaVideo = (e: EdicaoImagem): EdicaoImagem => (e.cantos ? { ...e, cantos: 0 } : e)

export interface Geracao {
  /** Promessa do arquivo pronto (rejeita com "cancelado" se cancelar). */
  pronto: Promise<{ file: File; w: number; h: number }>
  cancelar: () => void
}

export function gerarVideoEditado(fonte: Blob, nomeOrig: string, edicao: EdicaoImagem, aoProgredir: (p: number) => void): Geracao {
  let conv: { cancel: () => Promise<void> } | null = null
  let cancelado = false
  const pronto = (async () => {
    const M = await import('mediabunny')
    const e = edicaoParaVideo(edicao)
    const input = new M.Input({ formats: M.ALL_FORMATS, source: new M.BlobSource(fonte) })
    const trilha = await input.getPrimaryVideoTrack()
    if (!trilha) throw new Error('Não achei a imagem deste vídeo.')
    const sw = trilha.displayWidth
    const sh = trilha.displayHeight
    const { w, h } = tamanhoVideo(sw, sh, e)
    let mp4 = true
    try {
      mp4 = await M.canEncodeVideo('avc', { width: w, height: h })
    } catch {
      mp4 = false
    }
    const output = new M.Output({
      format: mp4 ? new M.Mp4OutputFormat({ fastStart: 'in-memory' }) : new M.WebMOutputFormat(),
      target: new M.BufferTarget(),
    })
    // um canvas do tamanho final (par) recebe cada quadro editado
    const final = document.createElement('canvas')
    final.width = w
    final.height = h
    const fctx = final.getContext('2d')!
    fctx.imageSmoothingQuality = 'high'
    const c = await M.Conversion.init({
      input,
      output,
      tracks: 'primary',
      video: {
        codec: mp4 ? 'avc' : 'vp9',
        quality: M.QUALITY_HIGH,
        keyFrameInterval: 1,
        // o giro do arquivo (celular) entra no quadro antes da edição, como na prévia
        allowTransformationMetadata: false,
        processedWidth: w,
        processedHeight: h,
        process: (s) => {
          const src = s.toCanvasImageSource()
          const cv = renderizarEdicao(src, s.displayWidth, s.displayHeight, e, { maxLado: MAX_VIDEO })
          fctx.clearRect(0, 0, w, h)
          fctx.drawImage(cv, 0, 0, w, h)
          return final
        },
      },
      audio: mp4 ? { codec: 'aac' } : { codec: 'opus' },
    })
    if (!c.isValid) throw new Error('Este vídeo não pôde ser convertido: ' + c.discardedTracks.map((d) => d.reason).join(', '))
    conv = c
    if (cancelado) throw new Error('cancelado')
    c.onProgress = aosPoucos(aoProgredir)
    await c.execute()
    if (cancelado) throw new Error('cancelado')
    const nome = nomeEditadoExt(nomeOrig, mp4 ? 'mp4' : 'webm')
    const file = new File([output.target.buffer!], nome, { type: mp4 ? 'video/mp4' : 'video/webm' })
    return { file, w, h }
  })()
  return {
    pronto,
    cancelar: () => {
      cancelado = true
      void conv?.cancel()
    },
  }
}

/** Miniatura (JPEG, 640 de largura) de um quadro com a edição, para o roteiro e a linha do tempo. */
export function miniaturaEditada(src: CanvasImageSource, sw: number, sh: number, e: EdicaoImagem): string {
  const cv = renderizarEdicao(src, sw, sh, edicaoParaVideo(e), { maxLado: 640 })
  return cv.toDataURL('image/jpeg', 0.85)
}
