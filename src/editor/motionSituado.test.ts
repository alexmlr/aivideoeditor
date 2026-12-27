// Os motions no vídeo: a hora de cada palavra, guardada enquanto nada muda.
import { describe, expect, it } from 'vitest'
import { palavrasDito, type Motion } from '../core/motion'
import type { Fala } from '../core/tipos'
import { palavrasDe } from './motionEscrita'
import { situar } from './motionSituado'

const words = 'Teste o áudio e depois limpe a lente'.split(' ').map((t, i) => ({ t, s: 1 + i * 0.5, e: 1.4 + i * 0.5 }))
const fala: Fala = { type: 'row', uid: 1, cut: false, words, start: 1, end: 4.9, t: 'Teste o áudio e depois limpe a lente' } as Fala
const f = { items: [fala], fontes: [], ranges: [{ s: 0, e: 20, he: false, acc: 0 }], edDur: 20 }
const m: Motion = { id: 'a', tpl: 'ls', srcT: 1, dur: 8, campos: { titulo: 'Antes de gravar', itens: 'Teste o áudio\nLimpe a lente' } }
const lente = (x: Motion, y = f) => situar(x, y).dito?.['Limpe a lente'][0]

describe('situar', () => {
  it('dá a hora de cada palavra e só refaz a conta quando algo muda', () => {
    const a = situar(m, f)
    expect(a).toMatchObject(m)
    expect(lente(m)).toBeCloseTo(2.42, 2)
    // uma cópia com os mesmos textos (a prévia faz uma por quadro) leva a mesma conta
    expect(situar({ ...m, id: 'b', kit: 'suico' }, f).dito).toBe(a.dito)
    // outro começo, outra fala ou outros cortes: conta nova; e a de antes continua guardada
    expect(lente({ ...m, srcT: 2 })).toBeCloseTo(1.42, 2)
    expect(situar(m, { ...f, items: [] }).dito).toBeNull()
    expect(situar(m, f).dito).toBe(a.dito)
  })
  it('de uma vez, sem hora nenhuma', () => {
    expect(situar({ ...m, naFala: false }, f).dito).toBeNull()
  })
})

describe('as palavras', () => {
  it('são as mesmas para quem conta a hora e para quem desenha', () => {
    for (const s of ['Antes de *gravar* o vídeo', '*Uma* só', '5 * 3 = 15', '  dois   espaços ', 'de *duas palavras* juntas', '**dupla**', '* solto', 'fim*', 'R$ 97 à vista', '2019: Primeiro vídeo', ''])
      expect(palavrasDito(s), s).toEqual(palavrasDe(s).map((p) => p.s))
  })
})
