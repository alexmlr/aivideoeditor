// Tocar só uma passagem do vídeo na prévia (a palavra corrigida, um efeito no lugar dele) e saber quando ela para.
import { src2ed } from '../core/trechos'
import { trechosAgora } from './agora'
import { previaAtual } from './previa'

/** O vídeo está tocando. */
export const tocandoAgora = () => !!previaAtual.p && (!previaAtual.p.paused || previaAtual.p.tocando)
/** Marca a prévia de agora: depois, diz se ela ainda é a da tela (trocar de etapa cria outra). */
export function marcarPrevia(): () => boolean {
  const { p } = previaAtual
  return () => !!p && previaAtual.p === p
}

let vigia: ReturnType<typeof setInterval> | undefined
let parouAnterior: (() => void) | null = null

/**
 * Toca de `ini` a `fim` (tempo T; os cortes são pulados). `parou` é chamado uma vez, quando ela acaba ou é interrompida. Indo
 * até o fim, a agulha vai para `volta`. Sem prévia pronta, devolve false.
 */
export function tocarPassagem(ini: number, fim: number, volta: number, parou: () => void): boolean {
  const { p } = previaAtual
  if (!p) return false
  clearInterval(vigia)
  parouAnterior?.()
  parouAnterior = parou
  p.tocarAte(ini, fim)
  // com a abertura, o encerramento ou a montagem, o T salta de um lugar para outro: a conta é no tempo do vídeo editado
  const { ranges, edDur } = trechosAgora()
  const em = ranges.some((r) => r.vazio || r.uid != null) ? (t: number) => src2ed(ranges, edDur, t) : (t: number) => t
  const [a, b] = [em(ini), em(fim)]
  const desde = performance.now()
  vigia = setInterval(() => {
    if (performance.now() - desde < 400) return
    const t = em(p.currentTime)
    const viva = previaAtual.p === p
    if (viva && (!p.paused || p.tocando) && t < b + 0.4 && t > a - 0.6) return
    clearInterval(vigia)
    parouAnterior = null
    parou()
    if (viva && p.paused && !p.tocando && Math.abs(t - b) < 0.25) p.irPara(volta)
  }, 90)
  return true
}
