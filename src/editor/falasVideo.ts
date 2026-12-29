// As falas que ficaram, com os tempos do vídeo editado: é o que a IA lê para escrever os títulos, achar os melhores momentos e dublar.
import { falasComTempo, type FalaComTempo } from '../core/publicar'
import { trechosDaGravacao, trechosDoVideo } from './agora'

/** (guardadas enquanto o roteiro e os trechos forem os mesmos: a tela pergunta várias vezes) */
function comMemoria(trechos: typeof trechosDoVideo) {
  let ult: { de: unknown[]; falas: FalaComTempo[] } | null = null
  return () => {
    const { items, fontes, fps, ranges, edDur } = trechos()
    if (!ult || ult.de[0] !== items || ult.de[1] !== fontes || ult.de[2] !== ranges) ult = { de: [items, fontes, ranges], falas: falasComTempo(items, fontes, fps, ranges, edDur) }
    return ult.falas
  }
}
/** As do vídeo como ele sai, com a abertura e o encerramento. */
export const falasDoVideo = comMemoria(trechosDoVideo)
/** As da gravação: os clipes não levam a abertura. */
export const falasDaGravacao = comMemoria(trechosDaGravacao)
/** Como elas vão no pedido. */
export const comTempo = (falas: FalaComTempo[]) => falas.map(({ n, t, ini, fim }) => ({ n, t, ini: Math.round(ini * 10) / 10, fim: Math.round(fim * 10) / 10 }))
