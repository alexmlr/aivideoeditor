// A legenda em arquivo de texto (.srt e .vtt), no tempo do vídeo editado: com os cortes e a abertura. No idioma falado ou nos traduzidos.
import { nomeExportacao } from '../core/plano'
import { src2ed } from '../core/trechos'
import { trechosDoVideo } from './agora'
import { legendaDaDub } from './dubEstado'
import { baixarArquivo } from './downloads'
import { larguraLetra, limitesLegenda, textoLegendas, useLegendas } from './legendas'
import { blocosDoVideo, useTraducoes } from './legendasIdiomas'
import { ehVertical, useEditor } from './store'
import { zipTextos } from './zip'

export type FormatoLegenda = 'srt' | 'vtt'

/** idioma = o código de uma das traduções (sem ele, o falado); dub = a legenda do que a voz dublada nele diz. */
export function textoDaLegenda(formato: FormatoLegenda, idioma?: string, dub = false): string {
  const { items, fontes, ranges, edDur } = trechosDoVideo()
  const cfg = useLegendas.getState()
  const trad = !idioma ? undefined : dub ? legendaDaDub(idioma) : useTraducoes.getState().lista.find((x) => x.id === idioma)
  const bl = blocosDoVideo(items, fontes, cfg, limitesLegenda(cfg, ehVertical(fontes), larguraLetra(cfg)).bloco, trad)
  return textoLegendas(bl, (t) => src2ed(ranges, edDur, t), formato)
}
/** O nome do arquivo, o mesmo da pasta da exportação: a da voz dublada acompanha o vídeo dublado (_editado_es). */
export const nomeLegenda = (formato: FormatoLegenda, idioma?: string, dub = false) =>
  nomeExportacao(useEditor.getState().fontes) + (dub ? '_editado' : '_legenda') + (idioma ? '_' + idioma : '') + '.' + formato
/** Baixa a legenda num arquivo (dub = a do que a voz dublada diz). */
export const baixarLegendas = (formato: FormatoLegenda, idioma?: string, dub = false) => baixarArquivo(textoDaLegenda(formato, idioma, dub), nomeLegenda(formato, idioma, dub))
/** Todas as traduções num .zip, cada uma em .srt e em .vtt. */
export const baixarTraducoes = () =>
  baixarArquivo(zipTextos(useTraducoes.getState().lista.flatMap(({ id }) => (['srt', 'vtt'] as const).map((f) => ({ nome: nomeLegenda(f, id), texto: textoDaLegenda(f, id) })))), nomeExportacao(useEditor.getState().fontes) + '_legendas.zip')
