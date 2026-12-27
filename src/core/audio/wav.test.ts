import { describe, expect, it } from 'vitest'
import { wavEstereo } from './wav'

describe('o WAV de um som', () => {
  it('tem o cabeçalho certo e as amostras dos dois canais, sem passar do limite', async () => {
    const b = wavEstereo(Float32Array.from([0, 0.5, 2]), Float32Array.from([0, -0.5, -2]), 48000)
    const dv = new DataView(await b.arrayBuffer())
    const txt = (p: number, n: number) => String.fromCharCode(...Array.from({ length: n }, (_, i) => dv.getUint8(p + i)))
    expect([txt(0, 4), txt(8, 8), txt(36, 4)]).toEqual(['RIFF', 'WAVEfmt ', 'data'])
    expect([dv.getUint32(4, true), dv.getUint16(22, true), dv.getUint32(24, true), dv.getUint32(28, true), dv.getUint16(34, true), dv.getUint32(40, true)]).toEqual([48, 2, 48000, 192000, 16, 12])
    expect(Array.from({ length: 6 }, (_, i) => dv.getInt16(44 + i * 2, true))).toEqual([0, 0, 16383, -16384, 32767, -32768])
    expect([b.size, b.type]).toEqual([56, 'audio/wav'])
  })
})
