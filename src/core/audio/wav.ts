// WAV estéreo de 16 bits: os sons dos motions na exportação e os sons da pessoa guardados no navegador.
export function wavEstereo(l: Float32Array, r: Float32Array, sr: number): Blob {
  const n = l.length
  const dv = new DataView(new ArrayBuffer(44 + n * 4))
  const texto = (p: number, s: string) => [...s].forEach((c, i) => dv.setUint8(p + i, c.charCodeAt(0)))
  texto(0, 'RIFF')
  dv.setUint32(4, 36 + n * 4, true)
  texto(8, 'WAVEfmt ')
  dv.setUint32(16, 16, true)
  dv.setUint16(20, 1, true)
  dv.setUint16(22, 2, true)
  dv.setUint32(24, sr, true)
  dv.setUint32(28, sr * 4, true)
  dv.setUint16(32, 4, true)
  dv.setUint16(34, 16, true)
  texto(36, 'data')
  dv.setUint32(40, n * 4, true)
  const canais = [l, r]
  for (let i = 0; i < n; i++)
    for (let k = 0; k < 2; k++) {
      const v = Math.max(-1, Math.min(1, canais[k][i]))
      dv.setInt16(44 + i * 4 + k * 2, v < 0 ? v * 32768 : v * 32767, true)
    }
  return new Blob([dv.buffer], { type: 'audio/wav' })
}
