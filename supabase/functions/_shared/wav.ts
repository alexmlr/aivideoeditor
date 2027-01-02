// A duração de um WAV medida pelas próprias amostras, para cobrar o que de fato vai para a IA: nada que o navegador
// declara (o cabeçalho x-segundos, o tamanho escrito no arquivo) entra na conta.

export interface WavConferido {
  segundos: number
  /** WAV novo, montado só com as amostras que foram medidas. É ele que segue para a IA. */
  wav: Uint8Array<ArrayBuffer>
}

const letras = (b: Uint8Array, p: number) => String.fromCharCode(b[p], b[p + 1], b[p + 2], b[p + 3])

function escrever(dv: DataView, p: number, texto: string) {
  for (let i = 0; i < texto.length; i++) dv.setUint8(p + i, texto.charCodeAt(i))
}

function montar(dados: Uint8Array, taxa: number): Uint8Array<ArrayBuffer> {
  const saida = new Uint8Array(44 + dados.length)
  const dv = new DataView(saida.buffer)
  escrever(dv, 0, 'RIFF')
  dv.setUint32(4, 36 + dados.length, true)
  escrever(dv, 8, 'WAVEfmt ')
  dv.setUint32(16, 16, true)
  dv.setUint16(20, 1, true)
  dv.setUint16(22, 1, true)
  dv.setUint32(24, taxa, true)
  dv.setUint32(28, taxa * 2, true)
  dv.setUint16(32, 2, true)
  dv.setUint16(34, 16, true)
  escrever(dv, 36, 'data')
  dv.setUint32(40, dados.length, true)
  saida.set(dados, 44)
  return saida
}

/** Aceita só WAV PCM mono de 16 bits (é o que o editor manda). Devolve null para qualquer outra coisa. */
export function conferirWav(b: Uint8Array): WavConferido | null {
  if (b.length < 44 || letras(b, 0) !== 'RIFF' || letras(b, 8) !== 'WAVE') return null
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength)
  let taxa = 0
  for (let p = 12; p + 8 <= b.length; ) {
    const nome = letras(b, p)
    const tam = dv.getUint32(p + 4, true)
    if (nome === 'fmt ') {
      if (tam < 16 || p + 24 > b.length) return null
      const pcm = dv.getUint16(p + 8, true) === 1
      const canais = dv.getUint16(p + 10, true)
      const sr = dv.getUint32(p + 12, true)
      const bits = dv.getUint16(p + 22, true)
      if (!pcm || canais !== 1 || bits !== 16 || sr < 8000 || sr > 48000) return null
      taxa = sr
    } else if (nome === 'data') {
      // vale tudo o que vem depois, e não o tamanho declarado (amostras inteiras: 2 bytes cada)
      const resto = b.length - (p + 8)
      const dados = b.subarray(p + 8, b.length - (resto % 2))
      if (!taxa || !dados.length) return null
      return { segundos: dados.length / 2 / taxa, wav: montar(dados, taxa) }
    }
    p += 8 + tam + (tam % 2)
  }
  return null
}
