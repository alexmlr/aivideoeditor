// A legenda em arquivo de texto (.srt e .vtt), no tempo do vídeo editado: com os cortes e a abertura.
import { src2ed } from '../core/trechos'
import { trechosDoVideo } from './agora'
import { baixarArquivo, blocosLegenda, larguraLetra, limitesLegenda, textoLegendas, useLegendas } from './legendas'
import { ehVertical } from './store'

export type FormatoLegenda = 'srt' | 'vtt'

export function textoDaLegenda(formato: FormatoLegenda): string {
  const { items, fontes, ranges, edDur } = trechosDoVideo()
  const cfg = useLegendas.getState()
  const bl = blocosLegenda(items, cfg.linhas, limitesLegenda(cfg, ehVertical(fontes), larguraLetra(cfg)).bloco)
  return textoLegendas(bl, (t) => src2ed(ranges, edDur, t), formato)
}
/** Baixa a legenda num arquivo. */
export const baixarLegendas = (formato: FormatoLegenda) => baixarArquivo('legendas.' + formato, textoDaLegenda(formato))
