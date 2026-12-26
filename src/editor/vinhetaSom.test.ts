// O som da abertura e do encerramento: as notas de cada modelo cabem na vinheta, e a mistura recebe o áudio certo.
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Vinheta } from '../core/vinheta'

vi.stubGlobal('OfflineAudioContext', class {})
const feitos = vi.hoisted(() => ({ n: 0 }))
vi.mock('./vinhetaSintese', async (original) => ({
  ...(await original<typeof import('./vinhetaSintese')>()),
  tocarPartitura: async (_: unknown, D: number, sr: number) => {
    feitos.n++
    const x = Float32Array.from({ length: Math.round(D * sr) }, (_, i) => 0.3 * Math.sin(i / 17))
    return { l: x, r: x }
  },
}))
vi.useFakeTimers()
afterAll(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
const { BIBLIOTECA, partitura } = await import('./vinhetaSintese')
const { MODELOS } = await import('./vinhetaDesenho')
const { barrasDe, fichaPronta, guardarMeuSom, sonsDasVinhetas, useSomVinheta, vinhetasNaMistura } = await import('./vinhetaSom')

const vinheta = (o: Partial<Vinheta> = {}): Vinheta => ({
  lado: 'abre', dur: 4, passa: { tipo: 'dissolve', quadros: 15 }, modelo: { id: 'neon', titulo: 'Meu título', sub: '', c1: '#112233', c2: '#445566' },
  som: { id: 'auto', nome: 'Do modelo', vol: -2 }, trilha: { modo: 'cruza', s: 1.2 }, ...o,
})
const passa = () => vi.advanceTimersByTimeAsync(600)
beforeEach(() => {
  feitos.n = 0
})

describe('as notas', () => {
  it('de todo modelo e de toda a biblioteca cabem na vinheta, da mais curta à mais longa', () => {
    const modelo = (id: string, titulo: string) => ({ id, titulo, sub: '', c1: '', c2: '' })
    for (const D of [1, 2, 4, 6.3, 15, 30]) {
      for (const m of MODELOS)
        for (const titulo of ['', 'Oi', 'Um título com sete palavras bem compridas']) {
          const ns = partitura('auto', modelo(m.id, titulo), D)
          expect(ns.length, m.id + ' ' + D).toBeGreaterThan(0)
          for (const [t, , forca] of ns) {
            expect(t >= 0 && t < D && Number.isFinite(forca) && forca > 0, m.id + ' ' + D + ' ' + t).toBe(true)
          }
        }
      for (const s of BIBLIOTECA) {
        const ns = partitura('lib:' + s.id, null, D)
        expect(ns.length).toBeGreaterThan(0)
        for (const [t] of ns) expect(t >= 0 && t < D).toBe(true)
      }
    }
  })
  it('numa imagem, sem modelo, o som é o Suave', () => {
    expect(partitura('auto', null, 5)).toEqual(partitura('lib:suave', null, 5))
  })
})

describe('para a mistura', () => {
  it('o som é feito uma vez e entra quando fica pronto', async () => {
    const v = vinheta()
    expect(vinhetasNaMistura([v])[0].som).toBeUndefined()
    const antes = useSomVinheta.getState().v
    await passa()
    expect(useSomVinheta.getState().v).toBe(antes + 1)
    const [m] = vinhetasNaMistura([v])
    expect(m.som).toMatchObject({ id: 'auto', nome: 'Do modelo', vol: -2 })
    expect(m.som!.audio.l.length).toBeGreaterThan(48000 * 3.9)
    // a mesma pergunta, a mesma lista
    expect(vinhetasNaMistura([v])).toBe(vinhetasNaMistura([v]))
    expect(feitos.n).toBe(1)
  })
  it('mudando só o título, o de antes toca até o novo chegar; mudando o modelo, não', async () => {
    const v = vinheta({ modelo: { ...vinheta().modelo, id: 'cinetica' } })
    vinhetasNaMistura([v])
    await passa()
    const a = vinhetasNaMistura([v])[0].som!.audio
    const outro = vinheta({ modelo: { ...v.modelo, titulo: 'Outro título bem mais longo' } })
    expect(vinhetasNaMistura([outro])[0].som!.audio).toBe(a)
    await passa()
    expect(vinhetasNaMistura([outro])[0].som!.audio).not.toBe(a)
    expect(vinhetasNaMistura([vinheta({ modelo: { ...v.modelo, id: 'aurora' } })])[0].som).toBeUndefined()
  })
  it('a imagem leva o som Suave, com esse nome', async () => {
    const v = vinheta({ midia: { nome: 'capa.png', arquivo: new Blob([]), url: 'blob:capa', w: 1, h: 1 } })
    await sonsDasVinhetas([v])
    expect(vinhetasNaMistura([v])[0].som!.nome).toBe('Suave')
    expect(fichaPronta(v)).not.toBeNull()
  })
  it('sem som, ela ainda manda na trilha', () => {
    const v = vinheta({ som: undefined, trilha: { modo: 'junto', s: 1 } })
    expect(vinhetasNaMistura([v])).toEqual([{ lado: 'abre', trilha: v.trilha }])
  })
  it('um som da pessoa entra na hora, sem ser feito de novo', () => {
    const x = new Float32Array(48000).fill(0.2)
    const som = { l: x, r: x, lufs: -14, pico: 0.2, cheia: 48000 }
    guardarMeuSom({ id: 'meu:1', nome: 'Meu som', som, barras: barrasDe(som) })
    expect(vinhetasNaMistura([vinheta({ som: { id: 'meu:1', nome: 'Meu som', vol: 0 } })])[0].som).toMatchObject({ id: 'meu:1', audio: som })
    expect(feitos.n).toBe(0)
  })
})
