// A duração que o servidor cobra no "Melhorar áudio" (supabase/functions/_shared/wav.ts): vem das amostras, não do que se declara.
import { describe, expect, it } from 'vitest'
import { conferirWav } from '../../supabase/functions/_shared/wav'

/** Um WAV como o do editor (src/editor/vozIA.ts): mono, 16 bits. */
function wav(segundos: number, { taxa = 48000, canais = 1, bits = 16, formato = 1, declarado }: { taxa?: number; canais?: number; bits?: number; formato?: number; declarado?: number } = {}) {
  const bytes = Math.round(segundos * taxa) * 2
  const b = new Uint8Array(44 + bytes)
  const dv = new DataView(b.buffer)
  const s = (p: number, t: string) => [...t].forEach((c, i) => dv.setUint8(p + i, c.charCodeAt(0)))
  s(0, 'RIFF')
  dv.setUint32(4, 36 + bytes, true)
  s(8, 'WAVEfmt ')
  dv.setUint32(16, 16, true)
  dv.setUint16(20, formato, true)
  dv.setUint16(22, canais, true)
  dv.setUint32(24, taxa, true)
  dv.setUint32(28, taxa * canais * (bits / 8), true)
  dv.setUint16(32, canais * (bits / 8), true)
  dv.setUint16(34, bits, true)
  s(36, 'data')
  dv.setUint32(40, declarado ?? bytes, true)
  return b
}

describe('conferirWav', () => {
  it('mede a duração e devolve o mesmo arquivo do editor', () => {
    const original = wav(2.5)
    const r = conferirWav(original)
    expect(r?.segundos).toBe(2.5)
    expect(r?.wav).toEqual(original)
  })
  it('não acredita no tamanho declarado: conta as amostras que vieram', () => {
    const r = conferirWav(wav(60, { declarado: 96 }))
    expect(r?.segundos).toBe(60)
    expect(new DataView(r!.wav.buffer).getUint32(40, true)).toBe(60 * 48000 * 2)
  })
  it('pula os blocos que não são de som', () => {
    const base = wav(1)
    const com = new Uint8Array(base.length + 12)
    com.set(base.subarray(0, 36))
    com.set([76, 73, 83, 84, 4, 0, 0, 0, 1, 2, 3, 4], 36) // "LIST" com 4 bytes
    com.set(base.subarray(36), 48)
    expect(conferirWav(com)?.segundos).toBe(1)
  })
  it('recusa o que não é WAV PCM mono de 16 bits', () => {
    expect(conferirWav(new Uint8Array(200))).toBeNull()
    expect(conferirWav(new TextEncoder().encode('ID3'.padEnd(100, 'x')))).toBeNull()
    expect(conferirWav(wav(1, { canais: 2 }))).toBeNull()
    expect(conferirWav(wav(1, { bits: 8 }))).toBeNull()
    expect(conferirWav(wav(1, { formato: 85 }))).toBeNull()
    expect(conferirWav(wav(1, { taxa: 192000 }))).toBeNull()
    expect(conferirWav(wav(0))).toBeNull()
  })
})
