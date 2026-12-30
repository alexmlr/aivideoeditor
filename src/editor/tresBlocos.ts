// Em Mídias, Trilha Sonora, Efeitos e Motion (vídeo horizontal), a prévia, a coluna do meio e o roteiro começam do mesmo tamanho. Cada borda
// tira de um bloco e dá ao outro: o que o roteiro ganha sai do meio, até o mínimo dele, e depois da prévia; o meio, já no mínimo dele,
// empurra o roteiro. Perto do tamanho igual, a borda gruda.

/** As larguras dos três blocos (px). */
export interface Blocos {
  previa: number
  meio: number
  roteiro: number
}
/** Perto disto (px) da largura de sempre, a borda gruda nela. */
export const IMA = 16

/** Os blocos com uma borda levada d px para a direita, a partir de como estavam (`b`). `igual` = como eles começam. */
export function repartir(b: Blocos, min: Blocos, igual: Blocos, borda: 'meio' | 'roteiro', d: number): Blocos & { ima: boolean } {
  const total = b.previa + b.meio + b.roteiro
  let ima = false
  const gruda = (x: number, alvo: number) => {
    if (Math.abs(x - alvo) > IMA) return x
    ima = true
    return alvo
  }
  let { meio, roteiro } = b
  if (borda === 'roteiro') {
    roteiro = gruda(Math.max(min.roteiro, Math.min(total - min.meio - min.previa, b.roteiro - d)), igual.roteiro)
    meio = Math.max(min.meio, b.meio + b.roteiro - roteiro)
  } else {
    const previa = Math.max(min.previa, Math.min(total - min.meio - min.roteiro, b.previa + d))
    meio = total - previa - b.roteiro
    if (meio >= min.meio) meio = gruda(meio, igual.meio)
    else {
      meio = min.meio
      roteiro = gruda(total - previa - meio, igual.roteiro)
    }
  }
  meio = Math.round(meio)
  roteiro = Math.round(roteiro)
  return { previa: total - meio - roteiro, meio, roteiro, ima }
}
