// Qual é o próximo passo de quem acabou de enviar o vídeo: no Upload, é o botão dele que pulsa devagar (.proxpasso, em editor.css). Um de cada vez: primeiro
// o enquadramento; depois, decupar; com a decupagem pronta, ir para a etapa seguinte.
export type PassoUpload = 'enq' | 'decupar' | 'avanca'

interface Onde {
  /** O quadro do vídeo já está na tela. */
  quadro: boolean
  /** O enquadramento já foi ajustado. */
  enqOk: boolean
  /** O botão de decupar está esperando o clique. */
  podeDecupar: boolean
  /** A decupagem está pronta: dá para ir para a etapa seguinte. */
  pronto: boolean
  /** A Zivo IA está editando o vídeo todo: não há o que a pessoa fazer agora. */
  editando: boolean
}

export function passoUpload({ quadro, enqOk, podeDecupar, pronto, editando }: Onde): PassoUpload | null {
  if (!quadro || editando) return null
  if (!enqOk) return 'enq'
  if (pronto) return 'avanca'
  return podeDecupar ? 'decupar' : null
}
