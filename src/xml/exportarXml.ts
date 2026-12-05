// Exporta o plano de edição como XML (xmeml) para Premiere e DaVinci, no navegador.
import { limparEspacos, serializarXmeml } from './dom'
import { gerarXml, type PlanoXml } from './gerarXml'

let referenciaTexto: Promise<string> | null = null

/** XML de referência do Premiere (reduzido, ~23 KB), carregado só na primeira exportação. */
function textoReferencia(): Promise<string> {
  referenciaTexto ??= import('./referencia_premiere.xml?raw').then((m) => m.default)
  return referenciaTexto
}

/** Gera o texto do XML. A sequência sai sem correção de cor. */
export async function exportarXml(plano: PlanoXml): Promise<string> {
  const doc = new DOMParser().parseFromString(await textoReferencia(), 'text/xml')
  limparEspacos(doc)
  return serializarXmeml(gerarXml(plano, { doc }, crypto.randomUUID()))
}
